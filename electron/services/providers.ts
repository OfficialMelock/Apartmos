import {
  ApartmentDetailsEnrichment,
  ApartmentListing,
  BuildingMetadata,
  CostcoWarehouse,
  CurrencyCode,
  FeeItem,
  FloorPlanUnit,
  GeoPoint,
  PetPolicyItem,
  ProviderId,
  ProviderStatus,
  SearchParams,
  SearchResult,
  Supermarket,
} from '../../shared/types';
import {
  fetchFxRatesToEur,
  fetchNearbyFamilyPois,
  fetchOsrmRoute,
  fetchWithTimeout,
  findCostcosNearCity,
  findNearbySupermarkets,
  findNearestCostco,
  findSupermarketsNearCity,
  haversineKm,
  resolveCityCenter,
  toEur,
} from './geo';
import { scoreFamilyFriendliness } from './familyScore';
import { evaluateAuthenticity } from './authenticity';
import { fetchMitCampusListings, getMitBuildingExtraDetails } from './mitHousing';
import {
  fetchBienIciListings,
  fetchFlatfoxListings,
  fetchFlatioListings,
  fetchHousingAnywhereListings,
  fetchImmoweltListings,
  fetchRightmoveListings,
  fetchWillhabenListings,
} from './europeProviders';

type RawListingBase = Omit<
  ApartmentListing,
  'familyScore' | 'familyReasons' | 'verificationTier' | 'verificationLabel'
>;

interface ProviderFetchBatch {
  listings: ApartmentListing[];
  blockedCount: number;
}

const SQFT_TO_SQM = 0.092903;

function sqftToSqm(sqft: number | null | undefined): number | null {
  if (!sqft || sqft <= 50 || sqft > 15000) return null;
  return Math.round(sqft * SQFT_TO_SQM);
}

function detectFlags(text: string, amenities: string[]) {
  const joined = `${text} ${amenities.join(' ')}`.toLowerCase();
  return {
    inUnitLaundry:
      /in[- ]?unit laundry|washer\s*(&|and|\/)?\s*dryer\s*(in[- ]?unit)?|full size washer|w\/d in unit|laundry in unit/.test(
        joined
      ),
    parkingAvailable:
      /parking|garage|driveway|off[- ]?street|carport|ev charging/.test(joined),
    airConditioning: /air condition|central a\/?c|a\/c|climate control|cooling/.test(joined),
    dishwasher: /dishwasher|stainless steel/.test(joined),
    outdoorSpace: /balcony|patio|yard|terrace|outdoor|garden|deck|courtyard|rooftop/.test(joined),
    smokeFree: /smoke[- ]?free|no smoking|non[- ]?smoking/.test(joined),
  };
}

/** Extract a balanced JSON object starting after a marker in HTML */
function extractJsonObjectAfter(html: string, marker: string): unknown | null {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf('{', idx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function slugifyCity(city: string, state: string): string {
  const c = city
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return `${c}-${state.toLowerCase()}`;
}

/* ============================================================================
   PROVIDER 1: ZUMPER (Verified Boston & Greater Boston Buildings + Apartments)
   ============================================================================ */
const BOSTON_ZUMPER_SLUGS = [
  { slug: 'boston-ma', pages: [1, 2, 3] },
  { slug: 'near-massachusetts-institute-of-technology-ma', pages: [1, 2] },
  { slug: 'cambridge-ma', pages: [1, 2, 3] },
  { slug: 'brookline-ma', pages: [1, 2] },
  { slug: 'somerville-ma', pages: [1] },
  { slug: 'newton-ma', pages: [1] },
  { slug: 'quincy-ma', pages: [1] },
  { slug: 'waltham-ma', pages: [1] },
  { slug: 'everett-ma', pages: [1] },
  { slug: 'medford-ma', pages: [1] },
  { slug: 'watertown-ma', pages: [1] },
  { slug: 'dedham-ma', pages: [1] },
  { slug: 'brighton-ma', pages: [1] },
];

interface ZumperRawItem {
  listing_id?: number;
  group_id?: number;
  building_id?: number;
  title?: string;
  building_name?: string;
  address?: string;
  city?: string;
  state?: string;
  zipcode?: string;
  neighborhood_name?: string;
  lat?: number;
  lng?: number;
  min_price?: number;
  max_price?: number;
  min_bedrooms?: number;
  max_bedrooms?: number;
  min_bathrooms?: number;
  max_bathrooms?: number;
  min_square_feet?: number;
  max_square_feet?: number;
  image_ids?: number[];
  amenity_tags?: string[];
  building_amenity_tags?: string[];
  pets?: number[];
  leasing_fee?: number;
  has_fees?: boolean;
  date_available?: string;
  listed_on?: number;
  modified_on?: number;
  phone?: string;
  rating?: number;
  short_description?: string;
  url?: string;
  pl_url?: string;
}

async function fetchZumperPage(url: string): Promise<ZumperRawItem[]> {
  try {
    const res = await fetchWithTimeout(url, {}, 12000);
    if (!res.ok) return [];
    const html = await res.text();
    const state = extractJsonObjectAfter(html, 'window.__PRELOADED_STATE__') as {
      currentSearch?: {
        listables?: {
          listables?: ZumperRawItem[];
          featured?: ZumperRawItem[];
          spotlight?: ZumperRawItem[];
        };
      };
    } | null;
    const bag = state?.currentSearch?.listables;
    if (!bag) return [];
    return [...(bag.featured || []), ...(bag.spotlight || []), ...(bag.listables || [])];
  } catch {
    return [];
  }
}

async function fetchZumperListings(
  cityName: string,
  stateCode: string,
  includeSuburbs: boolean,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  const isBoston = /^boston$/i.test(cityName) && stateCode === 'MA';
  const urls: string[] = [];

  if (isBoston) {
    const targets = includeSuburbs ? BOSTON_ZUMPER_SLUGS : [{ slug: 'boston-ma', pages: [1, 2, 3, 4] }];
    for (const t of targets) {
      for (const p of t.pages) {
        urls.push(
          p === 1
            ? `https://www.zumper.com/apartments-for-rent/${t.slug}`
            : `https://www.zumper.com/apartments-for-rent/${t.slug}?page=${p}`
        );
      }
    }
  } else {
    const slug = slugifyCity(cityName, stateCode);
    urls.push(
      `https://www.zumper.com/apartments-for-rent/${slug}`,
      `https://www.zumper.com/apartments-for-rent/${slug}?page=2`,
      `https://www.zumper.com/apartments-for-rent/${slug}?page=3`
    );
  }

  // Fetch with bounded concurrency (6 at a time)
  const allRaw: ZumperRawItem[] = [];
  for (let i = 0; i < urls.length; i += 6) {
    const batch = urls.slice(i, i + 6);
    const results = await Promise.all(batch.map((u) => fetchZumperPage(u)));
    for (const r of results) allRaw.push(...r);
  }

  const seen = new Set<string>();
  const out: ApartmentListing[] = [];
  let blockedCount = 0;

  for (const item of allRaw) {
    const lat = Number(item.lat);
    const lng = Number(item.lng);
    const priceMin = Number(item.min_price || item.max_price || 0);
    const priceMax = Number(item.max_price || priceMin);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || priceMin < 500 || priceMin > 30000) {
      blockedCount++;
      continue;
    }

    const uid = `zumper-${item.building_id || item.listing_id || item.group_id}`;
    if (seen.has(uid)) continue;
    seen.add(uid);

    const amenities = [...new Set([...(item.amenity_tags || []), ...(item.building_amenity_tags || [])])];
    const title = item.building_name || item.title || item.address || 'Boston Apartment';
    const desc = (item.short_description || '').trim();
    const flags = detectFlags(`${title} ${desc}`, amenities);

    const sqftMin = item.min_square_feet && item.min_square_feet > 100 ? item.min_square_feet : null;
    const sqftMax = item.max_square_feet && item.max_square_feet > 100 ? item.max_square_feet : sqftMin;
    const images = (item.image_ids || [])
      .slice(0, 12)
      .map((id) => `https://img.zumpercdn.com/${id}/1280x960`);

    const relUrl = item.url || item.pl_url || '';
    const fullUrl = relUrl.startsWith('http')
      ? relUrl
      : relUrl
        ? `https://www.zumper.com${relUrl}`
        : `https://www.zumper.com/apartments-for-rent/boston-ma`;

    const costco = findNearestCostco(lat, lng, costcos);
    const nearMarkets = findNearbySupermarkets(lat, lng, supermarkets, 8);
    const base: RawListingBase = {
      id: uid,
      provider: 'zumper',
      providerLabel: 'Zumper',
      title,
      buildingName: item.building_name || undefined,
      address: item.address || `${item.neighborhood_name || item.city || cityName}`,
      neighborhood: item.neighborhood_name || item.city || cityName,
      city: item.city || cityName,
      state: item.state || stateCode,
      countryCode: 'US',
      zipCode: item.zipcode || undefined,
      lat,
      lng,
      currency: 'USD',
      priceMin,
      priceMax,
      priceEurMin: toEur(priceMin, 'USD', fxRatesToEur),
      bedroomsMin: Math.max(0, Number(item.min_bedrooms ?? 0)),
      bedroomsMax: Math.max(0, Number(item.max_bedrooms ?? item.min_bedrooms ?? 0)),
      bathroomsMin: item.min_bathrooms ? Number(item.min_bathrooms) : null,
      bathroomsMax: item.max_bathrooms ? Number(item.max_bathrooms) : null,
      sqftMin,
      sqftMax,
      sqmMin: sqftToSqm(sqftMin),
      sqmMax: sqftToSqm(sqftMax),
      images,
      url: fullUrl,
      description: desc || `${title} in ${item.neighborhood_name || item.city || cityName}, ${item.state || stateCode}.`,
      amenities,
      petsAllowed: Array.isArray(item.pets) ? item.pets.length > 0 : null,
      noBrokerFee: item.leasing_fee === 0 ? true : item.has_fees ? false : null,
      ...flags,
      availableDate: item.date_available || null,
      listedAt: item.modified_on ? item.modified_on * 1000 : item.listed_on ? item.listed_on * 1000 : Date.now(),
      phone: item.phone || null,
      rating: item.rating || null,
      costcoDistanceKm: costco.roadKm,
      costcoStraightKm: costco.straightKm,
      nearestCostco: costco.warehouse,
      supermarketDistanceKm: nearMarkets[0]?.distanceKm ?? null,
      nearestSupermarket: nearMarkets[0] ?? null,
      nearbySupermarkets: nearMarkets,
    };

    const auth = evaluateAuthenticity(base);
    if (!auth.accepted) {
      blockedCount++;
      continue;
    }

    const fam = scoreFamilyFriendliness(base);
    out.push({
      ...base,
      ...fam,
      verificationTier: auth.tier,
      verificationLabel: auth.badgeLabel,
    });
  }

  return { listings: out, blockedCount };
}

/* ============================================================================
   PROVIDER 2: AVALONBAY COMMUNITIES (Official JSON API — Live Units & Floorplans)
   ============================================================================ */
interface AvalonCommunity {
  communityCode: string;
  communityName: string;
  brand?: string;
  isActive?: boolean;
  communityAddress?: {
    address1?: string;
    city?: string;
    state?: string;
    zip?: string;
  };
  map?: { latitude?: number; longitude?: number };
  communityPhones?: { officePhone?: string };
  pricing?: { effectiveRent?: number; showAsAvailable?: boolean };
  floorPlanTypes?: Array<{
    floorPlanTypeCode?: string;
    display?: string;
    effectiveRent?: number;
    maxEffectiveRent?: number;
    showAsAvailable?: boolean;
  }>;
}

interface AvalonApartmentSearchResp {
  results?: {
    availableFloorPlanTypes?: Array<{
      availableFloorPlans?: Array<{
        floorPlanName?: string;
        floorPlanType?: string;
        floorPlanBathType?: string;
        estimatedSize?: number;
        floorPlanImage?: string;
        image?: string;
        features?: string[];
        floorPlanFeatures?: string[];
        finishPackages?: Array<{
          apartments?: Array<{
            apartmentNumber?: string;
            apartmentAddress?: string;
            apartmentSize?: number;
            beds?: string;
            baths?: string;
            pricing?: {
              effectiveRent?: number;
              netEffectiveRent?: number;
              amenitizedRent?: number;
              term?: number;
              availableDate?: string;
              showAsAvailable?: boolean;
            };
          }>;
        }>;
      }>;
    }>;
  };
}

function parseBedsFromCode(code?: string): number {
  if (!code) return 1;
  if (/studio|0bd/i.test(code)) return 0;
  const m = code.match(/(\d)/);
  return m ? parseInt(m[1], 10) : 1;
}

const US_STATE_SLUG: Record<string, string> = {
  CA: 'california', CO: 'colorado', CT: 'connecticut', DC: 'washington-dc',
  FL: 'florida', MA: 'massachusetts', MD: 'maryland', NC: 'north-carolina',
  NJ: 'new-jersey', NY: 'new-york', PA: 'pennsylvania', TX: 'texas',
  VA: 'virginia', WA: 'washington',
};

function buildAvalonSlug(city: string, name: string, stateCode: string): string {
  const sSlug = US_STATE_SLUG[stateCode] || 'massachusetts';
  const cSlug = city.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const nSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `https://www.avaloncommunities.com/${sSlug}/${cSlug}-apartments/${nSlug}/`;
}

async function fetchAvalonCommunityUnits(communityCode: string): Promise<{
  units: FloorPlanUnit[];
  images: string[];
  features: string[];
}> {
  try {
    const res = await fetchWithTimeout(
      `https://api.avalonbay.com/json/reply/ApartmentSearch?communityCode=${encodeURIComponent(communityCode)}`,
      {},
      10000
    );
    if (!res.ok) return { units: [], images: [], features: [] };
    const data = (await res.json()) as AvalonApartmentSearchResp;
    const units: FloorPlanUnit[] = [];
    const images = new Set<string>();
    const features = new Set<string>();

    for (const fpt of data.results?.availableFloorPlanTypes || []) {
      for (const fp of fpt.availableFloorPlans || []) {
        const beds = parseBedsFromCode(fp.floorPlanType);
        const bathsMatch = (fp.floorPlanBathType || '').match(/([\d.]+)/);
        const baths = bathsMatch ? parseFloat(bathsMatch[1]) : 1;
        const fpImg = fp.floorPlanImage || fp.image || null;
        if (fpImg && fpImg.startsWith('http')) images.add(fpImg);
        for (const f of [...(fp.features || []), ...(fp.floorPlanFeatures || [])]) {
          if (f && typeof f === 'string') features.add(f.trim());
        }

        for (const pkg of fp.finishPackages || []) {
          for (const apt of pkg.apartments || []) {
            const rent =
              apt.pricing?.effectiveRent ||
              apt.pricing?.amenitizedRent ||
              apt.pricing?.netEffectiveRent ||
              0;
            if (rent < 500) continue;
            const sqft = apt.apartmentSize || fp.estimatedSize || null;
            units.push({
              name: fp.floorPlanName || `${beds === 0 ? 'Studio' : `${beds} BR`} Plan`,
              beds,
              baths,
              sqft,
              sqm: sqftToSqm(sqft),
              price: Math.round(rent),
              availableDate: apt.pricing?.availableDate || null,
              floorPlanImage: fpImg,
              unitNumber: apt.apartmentNumber || null,
              leaseTermMonths: apt.pricing?.term || null,
            });
          }
        }
      }
    }

    return {
      units: units.sort((a, b) => a.price - b.price),
      images: [...images].slice(0, 10),
      features: [...features].slice(0, 18),
    };
  } catch {
    return { units: [], images: [], features: [] };
  }
}

async function fetchAvalonCommunityHeroImages(pageUrl: string): Promise<string[]> {
  try {
    const res = await fetchWithTimeout(pageUrl, {}, 7000);
    if (!res.ok) return [];
    const html = await res.text();
    const imgs = new Set<string>();
    // Grab og:image & avalonbay CDN high-res apartment photography
    const og = html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
    if (og?.[1] && og[1].startsWith('http')) imgs.add(og[1]);
    const matches = html.match(/https:\/\/(?:cdn\.avalonbay\.com|s3\.amazonaws\.com\/avalon|[^"'\s]*avalonbay[^"'\s]*)\/[^"'\s]+\.(?:jpg|jpeg|webp)/gi) || [];
    for (const m of matches) {
      if (!/logo|icon|favicon|sprite/i.test(m)) imgs.add(m);
      if (imgs.size >= 8) break;
    }
    return [...imgs];
  } catch {
    return [];
  }
}

async function fetchAvalonListings(
  center: GeoPoint,
  stateCode: string,
  includeSuburbs: boolean,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  if (!US_STATE_SLUG[stateCode]) return { listings: [], blockedCount: 0 };
  const res = await fetchWithTimeout(
    `https://api.avalonbay.com/json/reply/CommunitySearch?state=${encodeURIComponent(stateCode)}`,
    {},
    12000
  );
  if (!res.ok) return { listings: [], blockedCount: 0 };
  const json = (await res.json()) as { results?: AvalonCommunity[] };
  const maxDistKm = includeSuburbs ? 35 : 14;

  const nearby = (json.results || [])
    .filter((c) => {
      if (!c.isActive || !c.map?.latitude || !c.map?.longitude) return false;
      const hasPricing = (c.pricing?.effectiveRent || 0) > 0 || (c.floorPlanTypes?.length || 0) > 0;
      if (!hasPricing) return false;
      return haversineKm(center.lat, center.lng, c.map.latitude, c.map.longitude) <= maxDistKm;
    })
    .sort(
      (a, b) =>
        haversineKm(center.lat, center.lng, a.map!.latitude!, a.map!.longitude!) -
        haversineKm(center.lat, center.lng, b.map!.latitude!, b.map!.longitude!)
    )
    .slice(0, 26);

  const out: ApartmentListing[] = [];

  for (let i = 0; i < nearby.length; i += 5) {
    const slice = nearby.slice(i, i + 5);
    const enriched = await Promise.all(
      slice.map(async (c) => {
        const city = c.communityAddress?.city || 'Boston';
        const url = buildAvalonSlug(city, c.communityName, stateCode);
        const [unitData, heroImgs] = await Promise.all([
          fetchAvalonCommunityUnits(c.communityCode),
          fetchAvalonCommunityHeroImages(url),
        ]);
        return { c, url, unitData, heroImgs };
      })
    );

    for (const { c, url, unitData, heroImgs } of enriched) {
      const lat = c.map!.latitude!;
      const lng = c.map!.longitude!;
      const units = unitData.units;
      const fpTypes = (c.floorPlanTypes || []).filter((f) => f.showAsAvailable && (f.effectiveRent || 0) > 0);

      const prices = units.length
        ? units.map((u) => u.price)
        : fpTypes.map((f) => Math.round(f.effectiveRent || 0)).filter((p) => p > 0);
      if (!prices.length && c.pricing?.effectiveRent) prices.push(Math.round(c.pricing.effectiveRent));
      if (!prices.length) continue;

      const bedsList = units.length
        ? units.map((u) => u.beds)
        : fpTypes.map((f) => parseBedsFromCode(f.floorPlanTypeCode));
      const sqfts = units.map((u) => u.sqft).filter((s): s is number => !!s && s > 100);
      const bathsList = units.map((u) => u.baths).filter((b): b is number => !!b);

      const amenities = [
        ...new Set([
          'In-Unit Washer & Dryer',
          'Air Conditioning',
          'Dishwasher',
          'Smoke-Free Living',
          'Online Leasing (No Broker Fee)',
          'Fitness Center',
          ...unitData.features,
        ]),
      ];

      const images = [...new Set([...heroImgs, ...unitData.images])].slice(0, 12);
      const flags = detectFlags(c.communityName, amenities);
      const costco = findNearestCostco(lat, lng, costcos);
      const nearMarkets = findNearbySupermarkets(lat, lng, supermarkets, 8);
      const city = c.communityAddress?.city || 'Boston';
      const sqftMin = sqfts.length ? Math.min(...sqfts) : null;
      const sqftMax = sqfts.length ? Math.max(...sqfts) : null;

      const base: RawListingBase = {
        id: `avalon-${c.communityCode}`,
        provider: 'avalon',
        providerLabel: 'AvalonBay',
        title: c.communityName,
        buildingName: c.communityName,
        address: c.communityAddress?.address1 || `${city}, ${stateCode}`,
        neighborhood: city,
        city,
        state: c.communityAddress?.state || stateCode,
        countryCode: 'US',
        zipCode: c.communityAddress?.zip || undefined,
        lat,
        lng,
        currency: 'USD',
        priceMin: Math.min(...prices),
        priceMax: Math.max(...prices),
        priceEurMin: toEur(Math.min(...prices), 'USD', fxRatesToEur),
        bedroomsMin: bedsList.length ? Math.min(...bedsList) : 1,
        bedroomsMax: bedsList.length ? Math.max(...bedsList) : 2,
        bathroomsMin: bathsList.length ? Math.min(...bathsList) : 1,
        bathroomsMax: bathsList.length ? Math.max(...bathsList) : 2,
        sqftMin,
        sqftMax,
        sqmMin: sqftToSqm(sqftMin),
        sqmMax: sqftToSqm(sqftMax),
        images,
        url,
        description: `${c.communityName} (${c.brand || 'AvalonBay'}) in ${city}, ${stateCode} — ${
          units.length > 0
            ? `${units.length} aktuell freie Wohnungen direkt vom Vermieter ohne Maklercourtage.`
            : 'Moderne Apartment-Community direkt vom Vermieter.'
        }`,
        amenities,
        petsAllowed: true,
        noBrokerFee: true,
        ...flags,
        inUnitLaundry: true,
        parkingAvailable: true,
        airConditioning: true,
        dishwasher: true,
        smokeFree: true,
        availableDate: units[0]?.availableDate || null,
        listedAt: Date.now(),
        phone: c.communityPhones?.officePhone || null,
        rating: null,
        units: units.slice(0, 25),
        costcoDistanceKm: costco.roadKm,
        costcoStraightKm: costco.straightKm,
        nearestCostco: costco.warehouse,
        supermarketDistanceKm: nearMarkets[0]?.distanceKm ?? null,
        nearestSupermarket: nearMarkets[0] ?? null,
        nearbySupermarkets: nearMarkets,
      };

      const auth = evaluateAuthenticity(base);
      if (!auth.accepted) continue;
      const fam = scoreFamilyFriendliness(base);
      out.push({
        ...base,
        ...fam,
        verificationTier: auth.tier,
        verificationLabel: auth.badgeLabel,
      });
    }
  }

  return { listings: out, blockedCount: 0 };
}

/* ============================================================================
   PROVIDER 3: CRAIGSLIST SAPI (Hundreds of Live Local Landlord & Broker Units)
   ============================================================================ */
interface CraigslistArea {
  AreaID: number;
  Hostname: string;
  Description: string;
  Region?: string;
  Country?: string;
  Latitude: number;
  Longitude: number;
  SubAreas?: Array<{ SubAreaID: number; Abbreviation: string; Description: string }>;
}

let cachedClAreas: CraigslistArea[] | null = null;

async function resolveCraigslistArea(center: GeoPoint): Promise<CraigslistArea> {
  const bostonFallback: CraigslistArea = {
    AreaID: 4,
    Hostname: 'boston',
    Description: 'boston',
    Region: 'MA',
    Country: 'US',
    Latitude: 42.3583,
    Longitude: -71.0603,
    SubAreas: [
      { SubAreaID: 1, Abbreviation: 'gbs', Description: 'boston/cambridge/brookline' },
      { SubAreaID: 2, Abbreviation: 'nwb', Description: 'northwest/merrimack' },
      { SubAreaID: 3, Abbreviation: 'bmw', Description: 'metro west' },
      { SubAreaID: 4, Abbreviation: 'nos', Description: 'north shore' },
      { SubAreaID: 5, Abbreviation: 'sob', Description: 'south shore' },
    ],
  };

  if (haversineKm(center.lat, center.lng, 42.3601, -71.0589) < 40) {
    return bostonFallback;
  }

  try {
    if (!cachedClAreas) {
      const res = await fetchWithTimeout('https://reference.craigslist.org/Areas', {}, 10000);
      if (res.ok) cachedClAreas = (await res.json()) as CraigslistArea[];
    }
    if (cachedClAreas?.length) {
      let best = bostonFallback;
      let bestD = Infinity;
      for (const a of cachedClAreas) {
        if (!a.Latitude || !a.Longitude) continue;
        const d = haversineKm(center.lat, center.lng, a.Latitude, a.Longitude);
        if (d < bestD) {
          bestD = d;
          best = a;
        }
      }
      return best;
    }
  } catch {
    // fallback
  }
  return bostonFallback;
}

async function fetchCraigslistListings(
  center: GeoPoint,
  cityName: string,
  stateCode: string,
  countryCode: string,
  primaryCurrency: CurrencyCode,
  includeSuburbs: boolean,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  const area = await resolveCraigslistArea(center);
  // Only use Craigslist if the closest Craigslist area is actually within 85 km of the target city!
  if (haversineKm(center.lat, center.lng, area.Latitude, area.Longitude) > 85) {
    return { listings: [], blockedCount: 0 };
  }
  const subMap = new Map<number, string>();
  for (const s of area.SubAreas || []) subMap.set(s.SubAreaID, s.Abbreviation);

  const pages = [0, 1, 2];
  const rawResponses = await Promise.all(
    pages.map(async (page) => {
      const url = `https://sapi.craigslist.org/web/v8/postings/search/full?batch=${area.AreaID}-${page}-360-0-0&cc=US&lang=en&searchPath=apa`;
      try {
        const res = await fetchWithTimeout(url, {}, 13000);
        if (!res.ok) return null;
        return (await res.json()) as {
          data?: {
            decode?: {
              minPostingId: number;
              minPostedDate: number;
              locationDescriptions?: Array<string | number>;
            };
            items?: unknown[][];
          };
        };
      } catch {
        return null;
      }
    })
  );

  const maxRadiusKm = includeSuburbs ? 34 : 13;
  const seen = new Set<string>();
  const out: ApartmentListing[] = [];
  let blockedCount = 0;

  for (const resp of rawResponses) {
    const d = resp?.data;
    if (!d?.items || !d.decode) continue;
    const minPid = d.decode.minPostingId;
    const minDate = d.decode.minPostedDate;
    const locDescs = d.decode.locationDescriptions || [];

    for (const item of d.items) {
      if (!Array.isArray(item) || item.length < 6) continue;
      const pidOffset = Number(item[0]);
      const dateOffset = Number(item[1]);
      const price = Number(item[3]);
      const locStr = String(item[4] || '');

      if (!Number.isFinite(price) || price < 750 || price > 22000) {
        blockedCount++;
        continue;
      }

      const locParts = locStr.split('~');
      if (locParts.length < 3) continue;
      const lat = parseFloat(locParts[1]);
      const lng = parseFloat(locParts[2]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      if (haversineKm(center.lat, center.lng, lat, lng) > maxRadiusKm) continue;

      const [subIdxStr, locDescIdxStr] = locParts[0].split(':');
      const subId = parseInt(subIdxStr, 10);
      const locDescIdx = parseInt(locDescIdxStr, 10);
      const neighborhoodRaw =
        typeof locDescs[locDescIdx] === 'string' ? (locDescs[locDescIdx] as string) : cityName;

      let slug = '';
      let imgs: string[] = [];
      let beds = 1;
      let sqft: number | null = null;
      let title = '';

      for (let i = 5; i < item.length; i++) {
        const el = item[i];
        if (Array.isArray(el) && el.length >= 2) {
          if (el[0] === 4) {
            imgs = el
              .slice(1)
              .filter((x): x is string => typeof x === 'string' && x.includes(':'))
              .slice(0, 10)
              .map((tok) => `https://images.craigslist.org/${tok.split(':')[1]}_600x450.jpg`);
          } else if (el[0] === 5) {
            const bVal = Number(el[1]);
            const sVal = Number(el[2]);
            if (Number.isFinite(bVal) && bVal >= 0 && bVal <= 10) beds = bVal;
            if (Number.isFinite(sVal) && sVal > 120 && sVal < 12000) sqft = sVal;
          } else if (el[0] === 6 && typeof el[1] === 'string') {
            slug = el[1];
          }
        } else if (typeof el === 'string' && el.length > 6 && el !== locStr && !/^[0-9a-zA-Z]{6}$/.test(el)) {
          title = el.trim();
        }
      }

      if (!title) title = `${beds === 0 ? 'Studio' : `${beds} BR`} Apartment in ${neighborhoodRaw}`;

      // Deduplicate identical spam postings from brokers
      const dedupeKey = `${title.toLowerCase().slice(0, 42)}-${price}-${lat.toFixed(3)}-${lng.toFixed(3)}`;
      if (seen.has(dedupeKey)) {
        blockedCount++;
        continue;
      }
      seen.add(dedupeKey);

      const pid = minPid + pidOffset;
      const subAbbr = subMap.get(subId);
      const postUrl = subAbbr && slug
        ? `https://${area.Hostname}.craigslist.org/${subAbbr}/apa/d/${slug}/${pid}.html`
        : slug
          ? `https://${area.Hostname}.craigslist.org/apa/d/${slug}/${pid}.html`
          : `https://${area.Hostname}.craigslist.org/apa/${pid}.html`;

      const flags = detectFlags(`${title} ${neighborhoodRaw}`, []);
      const amenities: string[] = [];
      if (flags.inUnitLaundry) amenities.push('In-Unit Laundry');
      if (flags.parkingAvailable) amenities.push('Parking');
      if (flags.airConditioning) amenities.push('Air Conditioning');
      if (flags.dishwasher) amenities.push('Dishwasher');
      if (flags.outdoorSpace) amenities.push('Balcony / Outdoor Space');
      if (/no\s*(broker\s*)?fee|fee\s*free/i.test(title)) amenities.push('No Broker Fee');
      if (/pet|dog|cat/i.test(title)) amenities.push('Pet Friendly');

      const costco = findNearestCostco(lat, lng, costcos);
      const nearMarkets = findNearbySupermarkets(lat, lng, supermarkets, 8);
      const clCurrency: CurrencyCode =
        area.Country === 'US' ? 'USD' : primaryCurrency;
      const base: RawListingBase = {
        id: `cl-${pid}`,
        provider: 'craigslist',
        providerLabel: 'Craigslist',
        title,
        address: neighborhoodRaw,
        neighborhood: neighborhoodRaw,
        city: neighborhoodRaw.split(',')[0].trim() || cityName,
        state: area.Region || stateCode,
        countryCode: area.Country || countryCode,
        lat,
        lng,
        currency: clCurrency,
        priceMin: price,
        priceMax: price,
        priceEurMin: toEur(price, clCurrency, fxRatesToEur),
        bedroomsMin: beds,
        bedroomsMax: beds,
        bathroomsMin: null,
        bathroomsMax: null,
        sqftMin: sqft,
        sqftMax: sqft,
        sqmMin: sqftToSqm(sqft),
        sqmMax: sqftToSqm(sqft),
        images: imgs,
        url: postUrl,
        description: `${title} — ${neighborhoodRaw}. Klicke für vollständige Beschreibung & Details direkt von der Anzeige.`,
        amenities,
        petsAllowed: /pet|dog|cat/i.test(title) ? true : null,
        noBrokerFee: /no\s*(broker\s*)?fee|fee\s*free/i.test(title) ? true : null,
        ...flags,
        listedAt: (minDate + dateOffset) * 1000,
        costcoDistanceKm: costco.roadKm,
        costcoStraightKm: costco.straightKm,
        nearestCostco: costco.warehouse,
        supermarketDistanceKm: nearMarkets[0]?.distanceKm ?? null,
        nearestSupermarket: nearMarkets[0] ?? null,
        nearbySupermarkets: nearMarkets,
      };

      const auth = evaluateAuthenticity(base);
      if (!auth.accepted) {
        blockedCount++;
        continue;
      }

      const fam = scoreFamilyFriendliness(base);
      out.push({
        ...base,
        ...fam,
        verificationTier: auth.tier,
        verificationLabel: auth.badgeLabel,
      });
    }
  }

  return { listings: out, blockedCount };
}

/* ============================================================================
   PROVIDER 4: RENTCAST API (Optional User API Key for MLS Nationwide Data)
   ============================================================================ */
interface RentCastItem {
  id?: string;
  formattedAddress?: string;
  addressLine1?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  latitude?: number;
  longitude?: number;
  bedrooms?: number;
  bathrooms?: number;
  squareFootage?: number;
  price?: number;
  listedDate?: string;
  propertyType?: string;
}

async function fetchRentCastListings(
  cityName: string,
  stateCode: string,
  apiKey: string,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  if (!apiKey.trim()) return { listings: [], blockedCount: 0 };
  const url = `https://api.rentcast.io/v1/listings/rental/long-term?city=${encodeURIComponent(
    cityName
  )}&state=${encodeURIComponent(stateCode)}&status=Active&limit=100`;
  const res = await fetchWithTimeout(
    url,
    { headers: { 'X-Api-Key': apiKey.trim(), accept: 'application/json' } },
    12000
  );
  if (!res.ok) {
    throw new Error(`RentCast HTTP ${res.status} — bitte API-Key prüfen`);
  }
  const items = (await res.json()) as RentCastItem[];
  const out: ApartmentListing[] = [];
  let blockedCount = 0;

  for (const it of items) {
    if (!it.latitude || !it.longitude || !it.price) {
      blockedCount++;
      continue;
    }
    const costco = findNearestCostco(it.latitude, it.longitude, costcos);
    const nearMarkets = findNearbySupermarkets(it.latitude, it.longitude, supermarkets, 8);
    const beds = Number(it.bedrooms ?? 1);
    const sqft = it.squareFootage || null;
    const title = `${it.propertyType || 'Apartment'} · ${it.addressLine1 || it.formattedAddress || cityName}`;
    const base: RawListingBase = {
      id: `rc-${it.id || `${it.latitude}-${it.longitude}-${it.price}`}`,
      provider: 'rentcast',
      providerLabel: 'RentCast MLS',
      title,
      address: it.formattedAddress || it.addressLine1 || cityName,
      neighborhood: it.city || cityName,
      city: it.city || cityName,
      state: it.state || stateCode,
      countryCode: 'US',
      zipCode: it.zipCode,
      lat: it.latitude,
      lng: it.longitude,
      currency: 'USD',
      priceMin: Math.round(it.price),
      priceMax: Math.round(it.price),
      priceEurMin: toEur(Math.round(it.price), 'USD', fxRatesToEur),
      bedroomsMin: beds,
      bedroomsMax: beds,
      bathroomsMin: it.bathrooms ?? null,
      bathroomsMax: it.bathrooms ?? null,
      sqftMin: sqft,
      sqftMax: sqft,
      sqmMin: sqftToSqm(sqft),
      sqmMax: sqftToSqm(sqft),
      images: [],
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        it.formattedAddress || `${it.latitude},${it.longitude}`
      )}`,
      description: `MLS Mietangebot (${it.propertyType || 'Wohnung'}) über RentCast API.`,
      amenities: it.propertyType ? [it.propertyType] : [],
      petsAllowed: null,
      noBrokerFee: null,
      inUnitLaundry: false,
      parkingAvailable: false,
      airConditioning: false,
      dishwasher: false,
      outdoorSpace: false,
      smokeFree: false,
      listedAt: it.listedDate ? Date.parse(it.listedDate) : Date.now(),
      costcoDistanceKm: costco.roadKm,
      costcoStraightKm: costco.straightKm,
      nearestCostco: costco.warehouse,
      supermarketDistanceKm: nearMarkets[0]?.distanceKm ?? null,
      nearestSupermarket: nearMarkets[0] ?? null,
      nearbySupermarkets: nearMarkets,
    };
    const auth = evaluateAuthenticity(base);
    if (!auth.accepted) {
      blockedCount++;
      continue;
    }
    const fam = scoreFamilyFriendliness(base);
    out.push({
      ...base,
      ...fam,
      verificationTier: auth.tier,
      verificationLabel: auth.badgeLabel,
    });
  }
  return { listings: out, blockedCount };
}

/* ============================================================================
   MASTER GLOBAL AGGREGATOR (ALL USA + ALL EUROPE) & DETAIL ENRICHER
   ============================================================================ */
export async function searchAllProviders(
  params: SearchParams,
  onProgress?: (msg: { provider: ProviderId | 'system'; text: string }) => void
): Promise<SearchResult> {
  onProgress?.({ provider: 'system', text: `Suche "${params.city}", Supermärkte & regionale Anbieter…` });
  const [resolved, fxRatesToEur] = await Promise.all([
    resolveCityCenter(params.city),
    fetchFxRatesToEur(),
  ]);
  const { center, countryCode, countryName, stateCode, cityName, cityNameEnglish, region, primaryCurrency } =
    resolved;
  const usdToEurRate = fxRatesToEur.USD ?? 0.92;

  const [costcos, supermarkets] = await Promise.all([
    findCostcosNearCity(center, countryCode),
    findSupermarketsNearCity(center),
  ]);

  const isBostonArea = countryCode === 'US' && haversineKm(center.lat, center.lng, 42.3601, -71.0589) < 45;
  const enabled = new Set(params.providers);
  const statuses: ProviderStatus[] = [];
  const allListings: ApartmentListing[] = [];
  let blockedFakeCount = 0;

  const runProvider = async (
    id: ProviderId,
    name: string,
    provRegion: 'usa' | 'europe' | 'both',
    applicable: boolean,
    fn: () => Promise<ProviderFetchBatch>
  ): Promise<void> => {
    if (!applicable) {
      statuses.push({ id, name, region: provRegion, count: 0, status: 'not_applicable' });
      return;
    }
    if (!enabled.has(id) || (id === 'rentcast' && !params.rentCastApiKey?.trim())) {
      statuses.push({ id, name, region: provRegion, count: 0, status: 'disabled' });
      return;
    }
    onProgress?.({ provider: id, text: `Lade & prüfe Wohnungen von ${name}…` });
    try {
      const batch = await fn();
      allListings.push(...batch.listings);
      blockedFakeCount += batch.blockedCount;
      statuses.push({ id, name, region: provRegion, count: batch.listings.length, status: 'ok' });
      onProgress?.({ provider: id, text: `${name}: ${batch.listings.length} echte Wohnungen` });
    } catch (err) {
      statuses.push({
        id,
        name,
        region: provRegion,
        count: 0,
        status: 'error',
        error: err instanceof Error ? err.message : 'Verbindungsfehler',
      });
    }
  };

  await Promise.all([
    // --- USA PROVIDERS ---
    runProvider('mit_campus', 'MIT Campus Housing', 'usa', isBostonArea, async () => ({
      listings: await fetchMitCampusListings(center, costcos, supermarkets, usdToEurRate),
      blockedCount: 0,
    })),
    runProvider('zumper', 'Zumper USA', 'usa', region === 'usa', () =>
      fetchZumperListings(cityName, stateCode, params.includeMetroSuburbs, costcos, supermarkets, fxRatesToEur)
    ),
    runProvider('avalon', 'AvalonBay USA', 'usa', region === 'usa' && Boolean(US_STATE_SLUG[stateCode]), () =>
      fetchAvalonListings(center, stateCode, params.includeMetroSuburbs, costcos, supermarkets, fxRatesToEur)
    ),
    runProvider('rentcast', 'RentCast MLS', 'usa', region === 'usa', () =>
      fetchRentCastListings(cityName, stateCode, params.rentCastApiKey || '', costcos, supermarkets, fxRatesToEur)
    ),

    // --- EUROPE PROVIDERS ---
    runProvider('immowelt', 'Immowelt (DE)', 'europe', countryCode === 'DE', () =>
      fetchImmoweltListings(cityName, center, costcos, supermarkets, fxRatesToEur)
    ),
    runProvider('willhaben', 'Willhaben (AT)', 'europe', countryCode === 'AT', () =>
      fetchWillhabenListings(cityName, center, costcos, supermarkets, fxRatesToEur)
    ),
    runProvider('flatfox', 'Flatfox (CH)', 'europe', countryCode === 'CH', () =>
      fetchFlatfoxListings(center, costcos, supermarkets, fxRatesToEur)
    ),
    runProvider('rightmove', 'Rightmove (UK)', 'europe', countryCode === 'GB' || countryCode === 'UK', () =>
      fetchRightmoveListings(cityNameEnglish, costcos, supermarkets, fxRatesToEur)
    ),
    runProvider('bienici', "Bien'ici (FR)", 'europe', countryCode === 'FR', () =>
      fetchBienIciListings(cityName, costcos, supermarkets, fxRatesToEur)
    ),
    runProvider('housinganywhere', 'HousingAnywhere (EU)', 'europe', region === 'europe', () =>
      fetchHousingAnywhereListings(cityNameEnglish, countryCode, countryName, costcos, supermarkets, fxRatesToEur)
    ),
    runProvider('flatio', 'Flatio (EU)', 'europe', region === 'europe', () =>
      fetchFlatioListings(cityNameEnglish, countryCode, countryName, center, costcos, supermarkets, fxRatesToEur)
    ),

    // --- GLOBAL CLASSIFIEDS (hidden by default when verifiedOnly = true) ---
    runProvider('craigslist', 'Craigslist', 'both', true, () =>
      fetchCraigslistListings(
        center,
        cityName,
        stateCode,
        countryCode,
        primaryCurrency,
        params.includeMetroSuburbs,
        costcos,
        supermarkets,
        fxRatesToEur
      )
    ),
  ]);

  // Sort default by family score desc, preferring verified direct landlords & rich photos
  allListings.sort((a, b) => {
    const scoreDiff = b.familyScore - a.familyScore;
    if (scoreDiff !== 0) return scoreDiff;
    const tierRank = { landlord_direct: 2, verified_portal: 1, screened_classified: 0 };
    const tDiff = tierRank[b.verificationTier] - tierRank[a.verificationTier];
    if (tDiff !== 0) return tDiff;
    return b.images.length - a.images.length;
  });

  return {
    cityCenter: center,
    region,
    countryCode,
    primaryCurrency,
    fxRatesToEur,
    costcos,
    supermarkets,
    listings: allListings,
    providerStatuses: statuses,
    blockedFakeCount,
    fetchedAt: Date.now(),
    usdToEurRate,
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/QR Code Link to This Post/gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function enrichApartmentDetails(
  listing: ApartmentListing,
  workplace: GeoPoint | null
): Promise<ApartmentDetailsEnrichment> {
  const [workRoute, costcoRoute, nearbyPois, clDetail, zumperDetail] = await Promise.all([
    workplace
      ? fetchOsrmRoute(listing.lat, listing.lng, workplace.lat, workplace.lng)
      : Promise.resolve(null),
    listing.nearestCostco
      ? fetchOsrmRoute(
          listing.lat,
          listing.lng,
          listing.nearestCostco.lat,
          listing.nearestCostco.lng
        )
      : Promise.resolve(null),
    fetchNearbyFamilyPois(listing.lat, listing.lng),
    listing.provider === 'craigslist' ? fetchCraigslistDetailPage(listing.url) : Promise.resolve(null),
    listing.provider === 'zumper' ? fetchZumperDetailPage(listing.url) : Promise.resolve(null),
  ]);

  if (zumperDetail) {
    return {
      fullDescription: zumperDetail.fullDescription || listing.description,
      extraAttributes: zumperDetail.extraAttributes,
      extraImages: zumperDetail.extraImages,
      workRoute,
      costcoRoute,
      nearbyPois,
      units: zumperDetail.units.length > 0 ? zumperDetail.units : listing.units,
      fees: zumperDetail.fees,
      petPolicy: zumperDetail.petPolicy,
      buildingMeta: zumperDetail.buildingMeta,
      amenityGroups: zumperDetail.amenityGroups,
    };
  }

  if (listing.provider === 'mit_campus') {
    const mitExtra = getMitBuildingExtraDetails(listing);
    return {
      fullDescription: listing.description,
      extraAttributes: listing.amenities,
      extraImages: [],
      workRoute,
      costcoRoute,
      nearbyPois,
      units: listing.units,
      fees: mitExtra.fees,
      petPolicy: mitExtra.petPolicy,
      buildingMeta: mitExtra.buildingMeta,
    };
  }

  return {
    fullDescription: clDetail?.description || listing.description,
    extraAttributes: clDetail?.attributes || [],
    extraImages: clDetail?.images || [],
    workRoute,
    costcoRoute,
    nearbyPois,
    units: listing.units,
    fees: listing.provider === 'avalon'
      ? [
          {
            name: 'Maklercourtage (Broker Fee)',
            amountMin: 0,
            amountMax: 0,
            cadence: 'einmalig',
            refundable: 'Keine Maklergebühr — direkt vom Vermieter AvalonBay',
            required: false,
          },
        ]
      : [],
    petPolicy:
      listing.provider === 'avalon'
        ? [
            { type: 'cat', allowed: true, notes: 'Haustierfreundliche AvalonBay-Community' },
            { type: 'dog', allowed: true, notes: 'Hunde erlaubt (ggf. Rassen-/Gewichtsgrenzen)' },
          ]
        : [],
    buildingMeta:
      listing.provider === 'avalon'
        ? {
            managementCompany: 'AvalonBay Communities',
            phone: listing.phone || null,
            homepage: listing.url,
          }
        : null,
  };
}

interface ZumperFloorplanRaw {
  title?: string;
  description?: string;
  short_description?: string;
  price?: number;
  min_price?: number;
  max_price?: number;
  bedrooms?: number;
  bathrooms?: number;
  half_bathrooms?: number;
  square_feet?: number;
  date_available?: string;
  active_units?: number;
  listing_status?: number;
  min_lease_days?: number;
  max_lease_days?: number;
  amenity_tags?: string[];
  unit_data?: {
    active?: number;
    min_price?: number;
    max_price?: number;
    min_square_feet?: number;
    max_square_feet?: number;
  };
  media?: Array<{ media_id?: number; media_type?: number }>;
}

interface ZumperFeeRaw {
  name?: string;
  description?: string;
  cadence?: number;
  amount_in_cents?: number | null;
  min_in_cents?: number | null;
  max_in_cents?: number | null;
  refundable?: string | null;
  is_required?: boolean;
}

interface ZumperPetRaw {
  type?: string;
  ok?: boolean;
  limit?: number | null;
  max_wt_in_lbs?: number | null;
  description?: string | null;
}

const DAY_DE: Record<string, string> = {
  mon: 'Mo',
  tue: 'Di',
  wed: 'Mi',
  thu: 'Do',
  fri: 'Fr',
  sat: 'Sa',
  sun: 'So',
};

const ZUMPER_AMENITY_GROUP_NAMES: Record<number, string> = {
  1: 'Wohnungs-Ausstattung',
  2: 'Küche & Technik',
  3: 'Gebäude & Gemeinschaft',
  4: 'Parken, Lager & Außenbereich',
  5: 'Sicherheit & Service',
};

async function fetchZumperDetailPage(url: string): Promise<{
  fullDescription?: string;
  extraAttributes: string[];
  extraImages: string[];
  units: FloorPlanUnit[];
  fees: FeeItem[];
  petPolicy: PetPolicyItem[];
  buildingMeta: BuildingMetadata;
  amenityGroups: Record<string, string[]>;
} | null> {
  try {
    const res = await fetchWithTimeout(url, {}, 12000);
    if (!res.ok) return null;
    const html = await res.text();
    const state = extractJsonObjectAfter(html, 'window.__PRELOADED_STATE__') as {
      detail?: {
        entity?: { data?: Record<string, unknown> };
        ratings?: { data?: Record<string, unknown> };
      };
    } | null;

    const ent = state?.detail?.entity?.data;
    if (!ent || typeof ent !== 'object') return null;

    const fullDescription =
      typeof ent.description === 'string' && ent.description.trim().length > 20
        ? ent.description.trim()
        : typeof ent.short_description === 'string'
          ? ent.short_description.trim()
          : undefined;

    const rawImages = Array.isArray(ent.image_ids)
      ? (ent.image_ids as number[]).slice(0, 16).map((id) => `https://img.zumpercdn.com/${id}/1280x960`)
      : [];

    // 1. Extract EVERY individual floorplan / apartment option
    const rawFpls = Array.isArray(ent.floorplan_listings)
      ? (ent.floorplan_listings as ZumperFloorplanRaw[])
      : [];
    const units: FloorPlanUnit[] = [];

    for (const fp of rawFpls) {
      const ud = fp.unit_data;
      const pMin = Number(fp.min_price || fp.price || ud?.min_price || 0);
      const pMax = Number(fp.max_price || ud?.max_price || pMin);
      const isWaitlist = pMin <= 0 || fp.listing_status === 6;

      const sqftMinRaw = Number(ud?.min_square_feet || fp.square_feet || 0);
      const sqftMaxRaw = Number(ud?.max_square_feet || sqftMinRaw);
      const sqft = sqftMinRaw > 100 ? sqftMinRaw : null;
      const sqftMax = sqftMaxRaw > 100 && sqftMaxRaw > (sqft || 0) ? sqftMaxRaw : null;

      let leaseTermRange: string | null = null;
      if (fp.min_lease_days && fp.max_lease_days) {
        const m1 = Math.max(1, Math.round(fp.min_lease_days / 30));
        const m2 = Math.max(m1, Math.round(fp.max_lease_days / 30));
        leaseTermRange = m1 === m2 ? `${m1} Monate` : `${m1}–${m2} Monate`;
      } else if (fp.min_lease_days) {
        leaseTermRange = `ab ${Math.max(1, Math.round(fp.min_lease_days / 30))} Monate`;
      }

      const fpMedia = (fp.media || []).find((m) => m.media_id);
      const fpImg = fpMedia?.media_id ? `https://img.zumpercdn.com/${fpMedia.media_id}/1280x960` : null;

      units.push({
        name: (fp.title || `${fp.bedrooms === 0 ? 'Studio' : `${fp.bedrooms ?? 1} BR`} Grundriss`).trim(),
        beds: Math.max(0, Number(fp.bedrooms ?? 0)),
        baths: fp.bathrooms !== undefined && fp.bathrooms !== null ? Number(fp.bathrooms) : null,
        halfBaths: fp.half_bathrooms ? Number(fp.half_bathrooms) : null,
        sqft,
        sqftMax,
        sqm: sqftToSqm(sqft),
        sqmMax: sqftToSqm(sqftMax),
        price: pMin > 0 ? Math.round(pMin) : 0,
        priceMax: pMax > pMin ? Math.round(pMax) : null,
        availableDate: fp.date_available || null,
        floorPlanImage: fpImg,
        activeUnitCount: typeof fp.active_units === 'number' ? fp.active_units : ud?.active ?? null,
        leaseTermRange,
        amenities: Array.isArray(fp.amenity_tags) ? fp.amenity_tags : [],
        description: (fp.description || fp.short_description || '').trim() || null,
        isWaitlist,
      });
    }

    // Active units first sorted by bedrooms & price, waitlist units after
    units.sort((a, b) => {
      if (Boolean(a.isWaitlist) !== Boolean(b.isWaitlist)) return a.isWaitlist ? 1 : -1;
      if (a.beds !== b.beds) return a.beds - b.beds;
      return a.price - b.price;
    });

    // 2. Fees & Deposits
    const fees: FeeItem[] = [];
    const seenFees = new Set<string>();
    const rawFees = Array.isArray(ent.fees) ? (ent.fees as ZumperFeeRaw[]) : [];
    for (const f of rawFees) {
      const name = (f.name || f.description || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seenFees.has(key)) continue;
      seenFees.add(key);

      const centsMin = f.min_in_cents ?? f.amount_in_cents ?? null;
      const centsMax = f.max_in_cents ?? centsMin;
      const amountMin = centsMin !== null && centsMin > 0 ? Math.round(centsMin / 100) : null;
      const amountMax = centsMax !== null && centsMax > 0 ? Math.round(centsMax / 100) : null;

      let cadence: FeeItem['cadence'] = 'einmalig';
      if (f.cadence === 30) cadence = 'monatlich';
      else if (f.cadence === 365) cadence = 'jährlich';
      else if (amountMin === null && amountMax === null) cadence = 'info';

      fees.push({
        name,
        amountMin,
        amountMax,
        cadence,
        refundable: f.refundable || null,
        required: Boolean(f.is_required),
        description: f.description && f.description !== name ? f.description : null,
      });
    }

    // Deposits
    let depositMin: number | null = null;
    let depositMax: number | null = null;
    if (Array.isArray(ent.deposits) && ent.deposits.length > 0) {
      const dep = ent.deposits[0] as { min?: number; max?: number };
      if (typeof dep.min === 'number' && dep.min > 0) depositMin = dep.min;
      if (typeof dep.max === 'number' && dep.max > 0) depositMax = dep.max;
    }

    // 3. Pet Policy
    const petPolicy: PetPolicyItem[] = [];
    if (Array.isArray(ent.pet_policy)) {
      for (const p of ent.pet_policy as ZumperPetRaw[]) {
        const t = (p.type || '').toLowerCase();
        const type: PetPolicyItem['type'] = t.includes('cat') ? 'cat' : t.includes('dog') ? 'dog' : 'other';
        petPolicy.push({
          type,
          allowed: p.ok !== false,
          limit: p.limit ?? null,
          maxWeightLbs: p.max_wt_in_lbs && p.max_wt_in_lbs > 0 ? p.max_wt_in_lbs : null,
          notes: p.description ? p.description.replace(/^\|\s*/, '').trim() : null,
        });
      }
    }

    // 4. Office Hours
    const officeHours: string[] = [];
    if (Array.isArray(ent.hours)) {
      for (const row of ent.hours as unknown[]) {
        if (Array.isArray(row) && row.length >= 3) {
          const day = DAY_DE[String(row[0]).toLowerCase()] || String(row[0]);
          officeHours.push(`${day}: ${row[1]} – ${row[2]}`);
        }
      }
    }

    // 5. Specials / Promotions
    const specials: string[] = [];
    if (Array.isArray(ent.specials)) {
      for (const sp of ent.specials as Array<string | { description?: string; title?: string }>) {
        if (typeof sp === 'string' && sp.trim()) specials.push(sp.trim());
        else if (sp && typeof sp === 'object') {
          const s = (sp.title || sp.description || '').trim();
          if (s) specials.push(s);
        }
      }
    }

    // 6. Categorized Amenity Groups + Included Utilities
    const amenityGroups: Record<string, string[]> = {};
    const extraAttributes: string[] = [];
    const utilitiesIncluded: string[] = [];

    if (ent.amenity_groups && typeof ent.amenity_groups === 'object') {
      for (const [label, meta] of Object.entries(ent.amenity_groups as Record<string, { group?: number }>)) {
        const grpName = ZUMPER_AMENITY_GROUP_NAMES[meta?.group || 3] || 'Ausstattung';
        amenityGroups[grpName] = [...(amenityGroups[grpName] || []), label];
        extraAttributes.push(label);
        if (/utilit|heat|water|gas|electric|trash|sewer|internet|wifi|cable/i.test(label)) {
          utilitiesIncluded.push(label);
        }
      }
    }
    if (Array.isArray(ent.amenity_tags)) {
      for (const tag of ent.amenity_tags as string[]) {
        if (!extraAttributes.includes(tag)) extraAttributes.push(tag);
        if (/utilit|heat|water|gas|electric|trash|sewer|internet|wifi|cable/i.test(tag) && !utilitiesIncluded.includes(tag)) {
          utilitiesIncluded.push(tag);
        }
      }
    }

    // Also pull unique amenities from floorplans
    for (const u of units) {
      for (const a of u.amenities || []) {
        if (/utilit|heat|water|gas|electric|trash|sewer|internet|wifi/i.test(a) && !utilitiesIncluded.includes(a)) {
          utilitiesIncluded.push(a);
        }
      }
    }

    // 7. Ratings (0-10)
    const ratings: { label: string; score: number }[] = [];
    const rData = state?.detail?.ratings?.data;
    if (rData && typeof rData === 'object') {
      const ratingLabels: Record<string, string> = {
        category_0: 'Gesamteindruck',
        category_1: 'Lage & Nachbarschaft',
        category_2: 'ÖPNV & Anbindung',
        category_3: 'Einkaufen & Alltag',
        category_4: 'Ausstattung',
        category_5: 'Preis-Leistung',
      };
      for (const [k, label] of Object.entries(ratingLabels)) {
        const v = Number(rData[k]);
        if (Number.isFinite(v) && v > 0 && v <= 10) {
          ratings.push({ label, score: Math.round(v * 10) / 10 });
        }
      }
    }

    const buildingMeta: BuildingMetadata = {
      yearBuilt: typeof ent.year_built === 'number' && ent.year_built > 1800 ? ent.year_built : null,
      yearRemodeled:
        typeof ent.year_remodeled === 'number' && ent.year_remodeled > 1800 ? ent.year_remodeled : null,
      floors: typeof ent.floors === 'number' && ent.floors > 0 ? ent.floors : null,
      totalUnits: typeof ent.units === 'number' && ent.units > 0 ? ent.units : null,
      managementCompany: typeof ent.brokerage_name === 'string' ? ent.brokerage_name : null,
      homepage: typeof ent.homepage === 'string' && ent.homepage.startsWith('http') ? ent.homepage : null,
      phone: typeof ent.phone === 'string' ? ent.phone : null,
      officeHours,
      specials,
      depositMin,
      depositMax,
      parkingInfo: typeof ent.parking === 'string' ? ent.parking : null,
      leaseTerms: typeof ent.lease_terms === 'string' ? ent.lease_terms : null,
      utilitiesIncluded,
      ratings,
    };

    return {
      fullDescription,
      extraAttributes,
      extraImages: rawImages,
      units,
      fees,
      petPolicy,
      buildingMeta,
      amenityGroups,
    };
  } catch {
    return null;
  }
}

async function fetchCraigslistDetailPage(
  url: string
): Promise<{ description?: string; attributes: string[]; images: string[] } | null> {
  try {
    const res = await fetchWithTimeout(url, {}, 8000);
    if (!res.ok) return null;
    const html = await res.text();
    const bodyMatch = html.match(/<section id="postingbody"[^>]*>([\s\S]*?)<\/section>/i);
    const description = bodyMatch ? decodeHtmlEntities(bodyMatch[1]) : undefined;
    const attrMatches = [...html.matchAll(/<span class="attr[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)];
    const attributes = [
      ...new Set(
        attrMatches
          .map((m) => decodeHtmlEntities(m[1]))
          .filter((s) => s.length > 1 && s.length < 70)
      ),
    ];
    const imgMatches = [...html.matchAll(/https:\/\/images\.craigslist\.org\/[A-Za-z0-9_]+_1200x900\.jpg/g)];
    const images = [...new Set(imgMatches.map((m) => m[0]))].slice(0, 14);
    return { description, attributes, images };
  } catch {
    return null;
  }
}
