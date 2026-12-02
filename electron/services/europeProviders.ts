import LZString from 'lz-string';
import {
  ApartmentListing,
  CostcoWarehouse,
  CurrencyCode,
  GeoPoint,
  Supermarket,
} from '../../shared/types';
import {
  deterministicOffsetCoords,
  fetchWithTimeout,
  findNearbySupermarkets,
  findNearestCostco,
  haversineKm,
  toEur,
} from './geo';
import { scoreFamilyFriendliness } from './familyScore';
import { evaluateAuthenticity } from './authenticity';

export interface ProviderFetchBatch {
  listings: ApartmentListing[];
  blockedCount: number;
}

type RawListingBase = Omit<
  ApartmentListing,
  'familyScore' | 'familyReasons' | 'verificationTier' | 'verificationLabel'
>;

function detectEuroFlags(text: string, amenities: string[]) {
  const joined = `${text} ${amenities.join(' ')}`.toLowerCase();
  return {
    inUnitLaundry:
      /waschmaschine|washing\s*machine|washer|in[- ]?unit laundry|lave[- ]?linge|lavatrice|lavadora|tumbler/.test(
        joined
      ),
    parkingAvailable:
      /parkplatz|tiefgarage|garage|stellplatz|parking|carport|parking\s*space/.test(joined),
    airConditioning:
      /klimaanlage|air\s*condition|climatisation|aria\s*condizionata|aire\s*acondicionado|\ba\/c\b/.test(
        joined
      ),
    dishwasher: /sp[üu]lmaschine|geschirrsp[üu]ler|dishwasher|lave[- ]?vaisselle|lavastoviglie/.test(
      joined
    ),
    outdoorSpace:
      /balkon|terrasse|garten|loggia|balcony|terrace|garden|patio|balcon|terrazza|terraza/.test(
        joined
      ),
    smokeFree: /nichtraucher|smoke[- ]?free|no\s*smoking|non[- ]?fumeur/.test(joined),
  };
}

/** Extracts a JSON.parse("...") string literal safely from HTML */
function extractJsonParseString(html: string, marker: string): unknown | null {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf('"', idx + marker.length);
  if (start === -1) return null;
  let end = start + 1;
  let esc = false;
  while (end < html.length) {
    if (esc) {
      esc = false;
    } else if (html[end] === '\\') {
      esc = true;
    } else if (html[end] === '"') {
      break;
    }
    end++;
  }
  try {
    const unescaped = JSON.parse(html.slice(start, end + 1)) as string;
    return JSON.parse(unescaped);
  } catch {
    return null;
  }
}

function slugifyGerman(city: string): string {
  return city
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function sqmToSqft(sqm: number | null): number | null {
  if (!sqm || sqm <= 8) return null;
  return Math.round(sqm / 0.092903);
}

/* ============================================================================
   1. HOUSINGANYWHERE — PAN-EUROPEAN (400+ Cities across ALL of Europe!)
   ============================================================================ */
interface HaListingRaw {
  id?: number;
  propertyType?: string;
  price?: number;
  priceEUR?: number;
  currency?: string;
  street?: string;
  city?: string;
  country?: string;
  countryCode?: string;
  _geoloc?: { lat?: number; lng?: number };
  photos?: string[];
  previewImage?: string;
  facility_total_size?: string | number;
  facility_bedroom_count?: string | number;
  facility_bedroom_furnished?: string;
  facility_registration_possible?: string;
  utilities?: string;
  depositPolicy?: string;
  minimalRentalPeriod?: number;
  listingPath?: string;
  unitTypePath?: string;
  isZeroRisk?: boolean;
  isExcellentAdvertiser?: boolean;
  isPartner?: boolean;
  advertiserMoveInAllOverallRating?: number;
}

const HA_COUNTRY_NAME_FIX: Record<string, string> = {
  DE: 'Germany',
  AT: 'Austria',
  CH: 'Switzerland',
  GB: 'United-Kingdom',
  FR: 'France',
  NL: 'Netherlands',
  ES: 'Spain',
  IT: 'Italy',
  PT: 'Portugal',
  BE: 'Belgium',
  IE: 'Ireland',
  CZ: 'Czechia',
  PL: 'Poland',
  SE: 'Sweden',
  DK: 'Denmark',
  NO: 'Norway',
  FI: 'Finland',
  HU: 'Hungary',
  GR: 'Greece',
  HR: 'Croatia',
  LU: 'Luxembourg',
};

export async function fetchHousingAnywhereListings(
  cityNameEnglish: string,
  countryCode: string,
  countryName: string,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  const cSlug = cityNameEnglish
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  const coSlug =
    HA_COUNTRY_NAME_FIX[countryCode] ||
    countryName.trim().replace(/\s+/g, '-');

  const urls = [
    `https://housinganywhere.com/s/${cSlug}--${coSlug}?categories=apartment-for-rent`,
    `https://housinganywhere.com/s/${cSlug}--${coSlug}?categories=apartment-for-rent&page=2`,
    `https://housinganywhere.com/s/${cSlug}--${coSlug}?categories=apartment-for-rent&page=3`,
  ];

  const pages = await Promise.all(
    urls.map(async (u) => {
      try {
        const res = await fetchWithTimeout(u, {}, 12000);
        if (!res.ok) return [] as HaListingRaw[];
        const html = await res.text();
        const hd = extractJsonParseString(html, 'window.__staticRouterHydrationData = JSON.parse(') as {
          loaderData?: Record<string, { listings?: HaListingRaw[] }>;
        } | null;
        if (!hd?.loaderData) return [];
        for (const v of Object.values(hd.loaderData)) {
          if (v && Array.isArray(v.listings) && v.listings.length > 0) {
            return v.listings;
          }
        }
        return [];
      } catch {
        return [];
      }
    })
  );

  const seen = new Set<string>();
  const out: ApartmentListing[] = [];
  let blockedCount = 0;

  for (const list of pages) {
    for (const item of list) {
      if (!item.id) continue;
      const uid = `ha-${item.id}`;
      if (seen.has(uid)) continue;
      seen.add(uid);

      // Strictly keep whole apartments / studios (reject single rooms / shared rooms)
      const pType = (item.propertyType || '').toUpperCase();
      if (pType && !['APARTMENT', 'STUDIO', 'HOUSE'].includes(pType)) {
        blockedCount++;
        continue;
      }

      const lat = Number(item._geoloc?.lat);
      const lng = Number(item._geoloc?.lng);
      const eurPrice = Number(item.priceEUR || 0);
      const cur = ((item.currency || 'EUR').toUpperCase() as CurrencyCode);
      const nativePrice =
        item.price && item.price > 10000
          ? Math.round(item.price / 100)
          : eurPrice;

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || eurPrice < 200) {
        blockedCount++;
        continue;
      }

      const sqmNum = Number(item.facility_total_size || 0);
      const sqm = Number.isFinite(sqmNum) && sqmNum >= 14 && sqmNum <= 600 ? Math.round(sqmNum) : null;
      const bedsRaw = Number(item.facility_bedroom_count ?? (pType === 'STUDIO' ? 0 : 1));
      const beds = Number.isFinite(bedsRaw) ? Math.max(0, Math.min(8, Math.round(bedsRaw))) : 1;

      const imgs = [
        ...(Array.isArray(item.photos) ? item.photos : []),
        ...(item.previewImage ? [item.previewImage] : []),
      ]
        .filter((x): x is string => typeof x === 'string' && x.startsWith('http'))
        .slice(0, 12);

      const amenities: string[] = [];
      if (item.utilities === 'I') amenities.push('Nebenkosten inklusive (Utilities Included)');
      if (item.facility_registration_possible === 'yes') amenities.push('Anmeldung möglich');
      if (item.facility_bedroom_furnished === 'yes') amenities.push('Möbliert');
      if (item.depositPolicy) amenities.push(`Kaution: ${item.depositPolicy}`);
      if (item.minimalRentalPeriod) amenities.push(`Mindestmietdauer: ${item.minimalRentalPeriod} Mo.`);
      if (item.isZeroRisk) amenities.push('Zero-Risk Schutz');
      if (item.isExcellentAdvertiser) amenities.push('Top-Vermieter');

      const street = item.street || item.city || cityNameEnglish;
      const title =
        pType === 'STUDIO'
          ? `Studio-Apartment · ${street}`
          : `${beds}-Zimmer-Wohnung · ${street}`;
      const relPath = item.listingPath || item.unitTypePath || '';
      const fullUrl = relPath.startsWith('http')
        ? relPath
        : relPath
          ? `https://housinganywhere.com${relPath}`
          : urls[0];

      const flags = detectEuroFlags(`${title} ${amenities.join(' ')}`, amenities);
      const costco = findNearestCostco(lat, lng, costcos);
      const nearMarkets = findNearbySupermarkets(lat, lng, supermarkets, 8);
      const cc = (item.countryCode || countryCode).toUpperCase();

      const base: RawListingBase = {
        id: uid,
        provider: 'housinganywhere',
        providerLabel: 'HousingAnywhere',
        title,
        address: street,
        neighborhood: item.city || cityNameEnglish,
        city: item.city || cityNameEnglish,
        state: item.country || countryName,
        countryCode: cc,
        lat,
        lng,
        currency: ['USD', 'EUR', 'GBP', 'CHF', 'SEK', 'DKK', 'PLN', 'CZK', 'NOK'].includes(cur)
          ? cur
          : 'EUR',
        priceMin: nativePrice > 0 ? nativePrice : eurPrice,
        priceMax: nativePrice > 0 ? nativePrice : eurPrice,
        priceEurMin: eurPrice > 0 ? Math.round(eurPrice) : toEur(nativePrice, cur, fxRatesToEur),
        bedroomsMin: beds,
        bedroomsMax: beds,
        bathroomsMin: 1,
        bathroomsMax: 1,
        sqftMin: sqmToSqft(sqm),
        sqftMax: sqmToSqft(sqm),
        sqmMin: sqm,
        sqmMax: sqm,
        images: [...new Set(imgs)],
        url: fullUrl,
        description: `${title} in ${item.city || cityNameEnglish}, ${item.country || countryName}. ${
          item.utilities === 'I' ? 'Nebenkosten im Mietpreis enthalten. ' : ''
        }${
          item.facility_registration_possible === 'yes'
            ? 'Wohnsitz-Anmeldung möglich. '
            : ''
        }${item.isZeroRisk ? 'Verifiziertes HousingAnywhere Zero-Risk Angebot.' : 'Geprüftes HousingAnywhere-Angebot.'}`,
        amenities,
        petsAllowed: null,
        noBrokerFee: true,
        ...flags,
        listedAt: Date.now(),
        rating: item.advertiserMoveInAllOverallRating
          ? Math.round(item.advertiserMoveInAllOverallRating * 10) / 10
          : null,
        costcoDistanceKm: costco.roadKm,
        costcoStraightKm: costco.straightKm,
        nearestCostco: costco.warehouse,
        supermarketDistanceKm: nearMarkets[0]?.distanceKm ?? null,
        nearestSupermarket: nearMarkets[0] ?? null,
        nearbySupermarkets: nearMarkets,
      };

      const trustHint = item.isZeroRisk
        ? 'HousingAnywhere · Zero-Risk verifiziert'
        : item.isExcellentAdvertiser || item.isPartner
          ? 'HousingAnywhere · Top-Vermieter'
          : 'HousingAnywhere · Verifiziert';

      const auth = evaluateAuthenticity(base, { trustHint });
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
   2. IMMOWELT — ALL OF GERMANY (DE)
   ============================================================================ */
interface ImmoweltItem {
  id?: string;
  url?: string;
  location?: {
    address?: {
      city?: string;
      zipCode?: string;
      street?: string;
      district?: string;
    };
    coordinates?: { latitude?: number; longitude?: number };
  };
  hardFacts?: {
    title?: string;
    keyfacts?: string[];
    facts?: Array<{ type?: string; value?: string; splitValue?: string }>;
    price?: { value?: string; additionalInformation?: string };
  };
  gallery?: { images?: Array<{ url?: string }> };
  mainDescription?: { headline?: string; description?: string };
  provider?: {
    intermediaryCard?: { title?: string; subtitle?: string };
    isPrivateOwner?: boolean;
  };
  tracking?: { price?: number; city?: string; zip_code?: string };
  energyClass?: string;
  tags?: { hasBrokerageFee?: boolean; isNew?: boolean; hasFloorPlan?: boolean };
  metadata?: { updateDate?: string };
}

export async function fetchImmoweltListings(
  cityName: string,
  center: GeoPoint,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  const slug = slugifyGerman(cityName);
  const urls = [
    `https://www.immowelt.de/suche/${slug}/wohnungen/mieten`,
    `https://www.immowelt.de/suche/${slug}/wohnungen/mieten?page=2`,
  ];

  const items: ImmoweltItem[] = [];
  for (const url of urls) {
    try {
      const res = await fetchWithTimeout(url, {}, 12000);
      if (!res.ok) continue;
      const html = await res.text();
      const outer = extractJsonParseString(html, 'window["__UFRN_FETCHER__"]=JSON.parse(') as {
        data?: Record<string, unknown>;
      } | null;
      const compressed = outer?.data?.['classified-serp-init-data'];
      if (typeof compressed !== 'string') continue;
      const raw = LZString.decompressFromBase64(compressed);
      if (!raw) continue;
      const cs = JSON.parse(raw) as {
        pageProps?: {
          classifieds?: string[];
          classifiedsData?: Record<string, ImmoweltItem>;
        };
      };
      const pp = cs.pageProps;
      if (!pp?.classifiedsData) continue;
      const ids = pp.classifieds || Object.keys(pp.classifiedsData);
      for (const id of ids) {
        const it = pp.classifiedsData[id];
        if (it) items.push(it);
      }
    } catch {
      // continue
    }
  }

  const seen = new Set<string>();
  const out: ApartmentListing[] = [];
  let blockedCount = 0;

  for (const it of items) {
    const id = it.id || it.url;
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const priceNum =
      Number(it.tracking?.price || 0) ||
      parseInt((it.hardFacts?.price?.value || '').replace(/[^0-9]/g, ''), 10);
    if (!Number.isFinite(priceNum) || priceNum < 250) {
      blockedCount++;
      continue;
    }

    const facts = it.hardFacts?.facts || [];
    const roomsStr = facts.find((f) => f.type === 'numberOfRooms')?.splitValue || '';
    const sqmStr = facts.find((f) => f.type === 'livingSpace')?.splitValue || '';
    const availStr = facts.find((f) => f.type === 'availability')?.value || null;
    const rooms = parseFloat(roomsStr.replace(',', '.'));
    // In Germany "3 Zimmer" = living room + 2 bedrooms; "1 Zimmer" = Studio/1BR
    const beds = Number.isFinite(rooms) ? Math.max(0, Math.round(rooms) - 1) : 1;
    const sqmVal = parseFloat(sqmStr.replace(',', '.'));
    const sqm = Number.isFinite(sqmVal) && sqmVal > 12 ? Math.round(sqmVal) : null;

    const addr = it.location?.address || {};
    const district = addr.district || addr.city || cityName;
    const street = addr.street || `${addr.zipCode || ''} ${district}`.trim();

    const coords =
      it.location?.coordinates?.latitude && it.location?.coordinates?.longitude
        ? { lat: it.location.coordinates.latitude, lng: it.location.coordinates.longitude }
        : deterministicOffsetCoords(center.lat, center.lng, `${id}-${addr.zipCode || district}`, 0.032);

    const imgs = (it.gallery?.images || [])
      .map((im) => im.url)
      .filter((u): u is string => !!u && u.startsWith('http'))
      .slice(0, 12);

    const headline = it.mainDescription?.headline || it.hardFacts?.title || `Mietwohnung in ${district}`;
    const desc = it.mainDescription?.description || headline;
    const keyfacts = it.hardFacts?.keyfacts || [];
    const amenities = [...keyfacts];
    if (it.hardFacts?.price?.additionalInformation) {
      amenities.push(it.hardFacts.price.additionalInformation);
    }
    if (it.energyClass) amenities.push(`Energieklasse ${it.energyClass}`);
    if (it.tags?.hasBrokerageFee === false) amenities.push('Provisionsfrei');
    if (it.tags?.isNew) amenities.push('Neubau / Erstbezug');
    if (it.provider?.intermediaryCard?.title) {
      amenities.push(it.provider.intermediaryCard.title);
    }

    const flags = detectEuroFlags(`${headline} ${desc}`, amenities);
    const costco = findNearestCostco(coords.lat, coords.lng, costcos);
    const nearMarkets = findNearbySupermarkets(coords.lat, coords.lng, supermarkets, 8);

    const base: RawListingBase = {
      id: `iw-${id}`,
      provider: 'immowelt',
      providerLabel: 'Immowelt',
      title: headline,
      buildingName: it.provider?.intermediaryCard?.title || undefined,
      address: street,
      neighborhood: district,
      city: addr.city || cityName,
      state: 'Deutschland',
      countryCode: 'DE',
      zipCode: addr.zipCode,
      lat: coords.lat,
      lng: coords.lng,
      currency: 'EUR',
      priceMin: Math.round(priceNum),
      priceMax: Math.round(priceNum),
      priceEurMin: toEur(priceNum, 'EUR', fxRatesToEur),
      bedroomsMin: beds,
      bedroomsMax: beds,
      bathroomsMin: 1,
      bathroomsMax: 1,
      sqftMin: sqmToSqft(sqm),
      sqftMax: sqmToSqft(sqm),
      sqmMin: sqm,
      sqmMax: sqm,
      images: imgs,
      url: it.url || `https://www.immowelt.de/suche/${slug}/wohnungen/mieten`,
      description: desc,
      amenities: [...new Set(amenities)],
      petsAllowed: /haustiere\s*(erlaubt|nach\s*vereinbarung)/i.test(desc) ? true : null,
      noBrokerFee: it.tags?.hasBrokerageFee === false ? true : null,
      ...flags,
      availableDate: availStr,
      listedAt: it.metadata?.updateDate ? Date.parse(it.metadata.updateDate) : Date.now(),
      costcoDistanceKm: costco.roadKm,
      costcoStraightKm: costco.straightKm,
      nearestCostco: costco.warehouse,
      supermarketDistanceKm: nearMarkets[0]?.distanceKm ?? null,
      nearestSupermarket: nearMarkets[0] ?? null,
      nearbySupermarkets: nearMarkets,
    };

    const auth = evaluateAuthenticity(base, {
      isPrivateOwner: Boolean(it.provider?.isPrivateOwner),
    });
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
   3. WILLHABEN — ALL OF AUSTRIA (AT)
   ============================================================================ */
const WILLHABEN_CITY_SLUGS: Record<string, string> = {
  wien: 'wien',
  vienna: 'wien',
  graz: 'steiermark/graz',
  linz: 'oberoesterreich/linz',
  salzburg: 'salzburg/salzburg-stadt',
  innsbruck: 'tirol/innsbruck',
  klagenfurt: 'kaernten/klagenfurt',
  villach: 'kaernten/villach',
  wels: 'oberoesterreich/wels',
  bregenz: 'vorarlberg/bregenz',
  dornbirn: 'vorarlberg/dornbirn',
  'st. pölten': 'niederoesterreich/sankt-poelten',
  eisenstadt: 'burgenland/eisenstadt',
};

export async function fetchWillhabenListings(
  cityName: string,
  center: GeoPoint,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  const pathSlug = WILLHABEN_CITY_SLUGS[cityName.toLowerCase()] || slugifyGerman(cityName);
  const urls = [
    `https://www.willhaben.at/iad/immobilien/mietwohnungen/${pathSlug}`,
    `https://www.willhaben.at/iad/immobilien/mietwohnungen/${pathSlug}?page=2`,
  ];

  const out: ApartmentListing[] = [];
  const seen = new Set<string>();
  let blockedCount = 0;

  for (const url of urls) {
    try {
      const res = await fetchWithTimeout(url, {}, 12000);
      if (!res.ok) continue;
      const html = await res.text();
      const m = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (!m) continue;
      const nd = JSON.parse(m[1]) as {
        props?: {
          pageProps?: {
            searchResult?: {
              advertSummaryList?: {
                advertSummary?: Array<{
                  id?: string;
                  description?: string;
                  attributes?: { attribute?: Array<{ name: string; values: string[] }> };
                  advertImageList?: {
                    advertImage?: Array<{ mainImageUrl?: string; referenceImageUrl?: string }>;
                  };
                }>;
              };
            };
          };
        };
      };
      const ads = nd.props?.pageProps?.searchResult?.advertSummaryList?.advertSummary || [];
      for (const ad of ads) {
        if (!ad.id || seen.has(ad.id)) continue;
        seen.add(ad.id);

        const attrMap = new Map<string, string[]>();
        for (const a of ad.attributes?.attribute || []) attrMap.set(a.name, a.values || []);
        const firstVal = (k: string) => attrMap.get(k)?.[0] || '';

        const price = parseFloat(firstVal('PRICE/AMOUNT') || firstVal('PRICE'));
        if (!Number.isFinite(price) || price < 250) {
          blockedCount++;
          continue;
        }

        const sqmRaw = parseFloat(firstVal('ESTATE_SIZE/LIVING_AREA') || firstVal('ESTATE_SIZE'));
        const sqm = Number.isFinite(sqmRaw) && sqmRaw > 12 ? Math.round(sqmRaw) : null;
        const roomsRaw = parseFloat(firstVal('NUMBER_OF_ROOMS'));
        const beds = Number.isFinite(roomsRaw) ? Math.max(0, Math.round(roomsRaw) - 1) : 1;

        const location = firstVal('LOCATION') || cityName;
        const postcode = firstVal('POSTCODE');
        const seoUrl = firstVal('SEO_URL');
        const orgName = firstVal('ORGNAME');
        const isPrivate = firstVal('ISPRIVATE') === '1';
        const publishedStr = firstVal('PUBLISHED');
        const coordRaw = firstVal('COORDINATES');

        let lat = center.lat;
        let lng = center.lng;
        if (coordRaw && coordRaw.includes(',')) {
          const [cLat, cLng] = coordRaw.split(',').map(Number);
          if (Number.isFinite(cLat) && Number.isFinite(cLng)) {
            lat = cLat;
            lng = cLng;
          }
        } else {
          const off = deterministicOffsetCoords(center.lat, center.lng, `${ad.id}-${postcode}-${location}`, 0.032);
          lat = off.lat;
          lng = off.lng;
        }

        const imgs = (ad.advertImageList?.advertImage || [])
          .map((im) => im.mainImageUrl || im.referenceImageUrl)
          .filter((u): u is string => !!u && u.startsWith('http'))
          .slice(0, 12);

        const title = firstVal('HEADING') || ad.description || `Mietwohnung in ${location}`;
        const amenities: string[] = [];
        if (firstVal('FLOOR')) amenities.push(`Etage: ${firstVal('FLOOR')}`);
        if (firstVal('PRICE/SQUARE_METER_FOR_DISPLAY_WITH_UNIT')) {
          amenities.push(firstVal('PRICE/SQUARE_METER_FOR_DISPLAY_WITH_UNIT'));
        }
        if (orgName) amenities.push(orgName);

        const flags = detectEuroFlags(title, amenities);
        const costco = findNearestCostco(lat, lng, costcos);
        const nearMarkets = findNearbySupermarkets(lat, lng, supermarkets, 8);

        const base: RawListingBase = {
          id: `wh-${ad.id}`,
          provider: 'willhaben',
          providerLabel: 'Willhaben',
          title,
          buildingName: orgName || undefined,
          address: postcode ? `${postcode} ${location}` : location,
          neighborhood: location,
          city: cityName,
          state: 'Österreich',
          countryCode: 'AT',
          zipCode: postcode || undefined,
          lat,
          lng,
          currency: 'EUR',
          priceMin: Math.round(price),
          priceMax: Math.round(price),
          priceEurMin: toEur(price, 'EUR', fxRatesToEur),
          bedroomsMin: beds,
          bedroomsMax: beds,
          bathroomsMin: 1,
          bathroomsMax: 1,
          sqftMin: sqmToSqft(sqm),
          sqftMax: sqmToSqft(sqm),
          sqmMin: sqm,
          sqmMax: sqm,
          images: imgs,
          url: seoUrl ? `https://www.willhaben.at/iad/${seoUrl.replace(/^\//, '')}` : url,
          description: `${title} — ${location}${orgName ? ` (Anbieter: ${orgName})` : ''}.`,
          amenities,
          petsAllowed: null,
          noBrokerFee: /provisionsfrei/i.test(title) ? true : null,
          ...flags,
          listedAt: publishedStr ? Number(publishedStr) : Date.now(),
          costcoDistanceKm: costco.roadKm,
          costcoStraightKm: costco.straightKm,
          nearestCostco: costco.warehouse,
          supermarketDistanceKm: nearMarkets[0]?.distanceKm ?? null,
          nearestSupermarket: nearMarkets[0] ?? null,
          nearbySupermarkets: nearMarkets,
        };

        const auth = evaluateAuthenticity(base, { isPrivateOwner: isPrivate });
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
    } catch {
      // continue
    }
  }

  return { listings: out, blockedCount };
}

/* ============================================================================
   4. FLATFOX OFFICIAL PUBLIC API — ALL OF SWITZERLAND (CH)
   ============================================================================ */
interface FlatfoxListingRaw {
  pk: number;
  url?: string;
  short_title?: string;
  public_title?: string;
  rent_gross?: number | null;
  rent_net?: number | null;
  price_display?: number | null;
  number_of_rooms?: string | null;
  surface_living?: number | null;
  street?: string | null;
  zipcode?: number | string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  images?: Array<{ url?: string; url_listing_search?: string } | number>;
  attributes?: Array<{ name?: string }>;
  description?: string | null;
  moving_date?: string | null;
  published?: string | null;
}

export async function fetchFlatfoxListings(
  center: GeoPoint,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  const dLat = 0.08;
  const dLng = 0.12;
  const pinUrl = `https://flatfox.ch/api/v1/pin/?offer_type=RENT&object_category=APARTMENT&north=${(
    center.lat + dLat
  ).toFixed(4)}&south=${(center.lat - dLat).toFixed(4)}&east=${(center.lng + dLng).toFixed(
    4
  )}&west=${(center.lng - dLng).toFixed(4)}`;

  const res = await fetchWithTimeout(pinUrl, {}, 12000);
  if (!res.ok) return { listings: [], blockedCount: 0 };
  const pins = (await res.json()) as Array<{ pk: number; latitude: number; longitude: number; price_display?: number }>;

  // Pick closest 60 valid pins around city center and fetch rich details in 2 parallel batches
  const validPins = pins
    .filter((p) => p.pk && p.latitude && p.longitude && (p.price_display || 0) >= 600)
    .sort(
      (a, b) =>
        haversineKm(center.lat, center.lng, a.latitude, a.longitude) -
        haversineKm(center.lat, center.lng, b.latitude, b.longitude)
    )
    .slice(0, 60);

  const rawDetails: FlatfoxListingRaw[] = [];
  for (let i = 0; i < validPins.length; i += 30) {
    const chunk = validPins.slice(i, i + 30);
    const qs = chunk.map((p) => `pk=${p.pk}`).join('&');
    try {
      const r = await fetchWithTimeout(
        `https://flatfox.ch/api/v1/public-listing/?${qs}&expand=images`,
        {},
        12000
      );
      if (r.ok) {
        const j = (await r.json()) as { results?: FlatfoxListingRaw[] };
        if (j.results) rawDetails.push(...j.results);
      }
    } catch {
      // continue
    }
  }

  const out: ApartmentListing[] = [];
  let blockedCount = 0;

  for (const r of rawDetails) {
    const price = Number(r.rent_gross || r.price_display || r.rent_net || 0);
    const lat = Number(r.latitude);
    const lng = Number(r.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || price < 600) {
      blockedCount++;
      continue;
    }

    const rooms = parseFloat(r.number_of_rooms || '2');
    const beds = Number.isFinite(rooms) ? Math.max(0, Math.round(rooms) - 1) : 1;
    const sqm = r.surface_living && r.surface_living > 12 ? Math.round(r.surface_living) : null;

    const imgs = (r.images || [])
      .map((im) => {
        if (typeof im === 'object' && im?.url) {
          return im.url.startsWith('http') ? im.url : `https://flatfox.ch${im.url}`;
        }
        return null;
      })
      .filter((u): u is string => !!u)
      .slice(0, 12);

    const attrLabels: Record<string, string> = {
      balconygarden: 'Balkon / Garten',
      parkingspace: 'Parkplatz',
      garage: 'Garage',
      washingmachine: 'Waschmaschine',
      tumbler: 'Trockner',
      dishwasher: 'Geschirrspüler',
      petsallowed: 'Haustiere erlaubt',
      lift: 'Lift / Aufzug',
      childfriendly: 'Kinderfreundlich',
      wheelchair: 'Rollstuhlgerecht',
      view: 'Aussicht',
      parquetflooring: 'Parkett',
      fireplace: 'Cheminée',
    };
    const amenities = (r.attributes || [])
      .map((a) => (a.name ? attrLabels[a.name] || a.name : ''))
      .filter(Boolean);

    const title = r.short_title || r.public_title || `${rooms}-Zimmer-Wohnung in ${r.city || 'Schweiz'}`;
    const desc = (r.description || title).trim();
    const flags = detectEuroFlags(`${title} ${desc}`, amenities);
    const costco = findNearestCostco(lat, lng, costcos);
    const nearMarkets = findNearbySupermarkets(lat, lng, supermarkets, 8);

    const base: RawListingBase = {
      id: `ff-${r.pk}`,
      provider: 'flatfox',
      providerLabel: 'Flatfox CH',
      title,
      address: r.street || `${r.zipcode || ''} ${r.city || ''}`.trim(),
      neighborhood: r.city || 'Schweiz',
      city: r.city || 'Schweiz',
      state: 'Schweiz',
      countryCode: 'CH',
      zipCode: r.zipcode ? String(r.zipcode) : undefined,
      lat,
      lng,
      currency: 'CHF',
      priceMin: Math.round(price),
      priceMax: Math.round(price),
      priceEurMin: toEur(price, 'CHF', fxRatesToEur),
      bedroomsMin: beds,
      bedroomsMax: beds,
      bathroomsMin: 1,
      bathroomsMax: 1,
      sqftMin: sqmToSqft(sqm),
      sqftMax: sqmToSqft(sqm),
      sqmMin: sqm,
      sqmMax: sqm,
      images: imgs,
      url: r.url ? `https://flatfox.ch${r.url}` : `https://flatfox.ch/de/flat/${r.pk}/`,
      description: desc,
      amenities,
      petsAllowed: (r.attributes || []).some((a) => a.name === 'petsallowed') ? true : null,
      noBrokerFee: true,
      ...flags,
      availableDate: r.moving_date || null,
      listedAt: r.published ? Date.parse(r.published) : Date.now(),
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
   5. RIGHTMOVE — ALL OF THE UNITED KINGDOM (UK / GB)
   ============================================================================ */
interface RightmoveProp {
  id: number;
  bedrooms?: number;
  bathrooms?: number;
  summary?: string;
  displayAddress?: string;
  location?: { latitude?: number; longitude?: number };
  price?: { amount?: number; frequency?: string };
  images?: Array<{ srcUrl?: string }>;
  propertyImages?: { images?: Array<{ srcUrl?: string }>; mainImageSrc?: string };
  propertyUrl?: string;
  propertySubType?: string;
  customer?: { branchDisplayName?: string; contactTelephone?: string };
  firstVisibleDate?: string;
}

export async function fetchRightmoveListings(
  cityNameEnglish: string,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  // 1. Resolve Rightmove REGION^id via official typeahead (Greater London directly uses REGION^87490)
  let locationId = 'REGION^87490';
  if (cityNameEnglish.toLowerCase() !== 'london') {
    try {
      const taRes = await fetchWithTimeout(
        `https://los.rightmove.co.uk/typeahead?query=${encodeURIComponent(cityNameEnglish)}&limit=6&exclude=STREET`,
        {},
        8000
      );
      if (taRes.ok) {
        const ta = (await taRes.json()) as {
          matches?: Array<{ id: string; type: string; displayName?: string }>;
        };
        const lower = cityNameEnglish.toLowerCase();
        const match =
          ta.matches?.find(
            (m) => m.type === 'REGION' && (m.displayName || '').toLowerCase().startsWith(lower)
          ) ||
          ta.matches?.find((m) => m.type === 'REGION') ||
          ta.matches?.[0];
        if (match) locationId = `${match.type}^${match.id}`;
      }
    } catch {
      // keep fallback
    }
  }

  const urls = [
    `https://www.rightmove.co.uk/property-to-rent/find.html?locationIdentifier=${encodeURIComponent(
      locationId
    )}&propertyTypes=flat&includeLetAgreed=false`,
    `https://www.rightmove.co.uk/property-to-rent/find.html?locationIdentifier=${encodeURIComponent(
      locationId
    )}&propertyTypes=flat&includeLetAgreed=false&index=24`,
  ];

  const out: ApartmentListing[] = [];
  const seen = new Set<number>();
  let blockedCount = 0;

  for (const url of urls) {
    try {
      const res = await fetchWithTimeout(url, {}, 12000);
      if (!res.ok) continue;
      const html = await res.text();
      const m = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (!m) continue;
      const nd = JSON.parse(m[1]) as {
        props?: { pageProps?: { searchResults?: { properties?: RightmoveProp[] } } };
      };
      const props = nd.props?.pageProps?.searchResults?.properties || [];

      for (const p of props) {
        if (!p.id || seen.has(p.id)) continue;
        seen.add(p.id);

        const lat = Number(p.location?.latitude);
        const lng = Number(p.location?.longitude);
        let gbpMonthly = Number(p.price?.amount || 0);
        if (p.price?.frequency === 'weekly') gbpMonthly = Math.round((gbpMonthly * 52) / 12);

        if (!Number.isFinite(lat) || !Number.isFinite(lng) || gbpMonthly < 400) {
          blockedCount++;
          continue;
        }

        const imgs = [
          ...(p.images || p.propertyImages?.images || []).map((im) => im.srcUrl),
          p.propertyImages?.mainImageSrc,
        ]
          .filter((u): u is string => !!u && u.startsWith('http'))
          .slice(0, 12);

        const beds = Math.max(0, Number(p.bedrooms ?? 1));
        const baths = p.bathrooms ? Number(p.bathrooms) : 1;
        const summary = (p.summary || '').trim();
        const addr = p.displayAddress || cityNameEnglish;
        const title = `${beds === 0 ? 'Studio' : `${beds}-Bed`} ${p.propertySubType || 'Flat'} · ${addr.split(',')[0]}`;

        // Try extracting sq ft / sq m from summary text if present
        let sqm: number | null = null;
        const mSqm = summary.match(/(\d{2,3})\s*(?:sq\.?\s*m|m2|m²)/i);
        const mSqft = summary.match(/([\d,]{3,4})\s*(?:sq\.?\s*ft|ft2|sqft)/i);
        if (mSqm) sqm = parseInt(mSqm[1], 10);
        else if (mSqft) sqm = Math.round(parseInt(mSqft[1].replace(/,/g, ''), 10) * 0.092903);

        const amenities: string[] = [];
        if (p.propertySubType) amenities.push(p.propertySubType);
        if (p.customer?.branchDisplayName) amenities.push(p.customer.branchDisplayName);

        const flags = detectEuroFlags(`${title} ${summary}`, amenities);
        if (flags.outdoorSpace) amenities.push('Balcony / Garden');
        if (flags.parkingAvailable) amenities.push('Parking');

        const costco = findNearestCostco(lat, lng, costcos);
        const nearMarkets = findNearbySupermarkets(lat, lng, supermarkets, 8);

        const base: RawListingBase = {
          id: `rm-${p.id}`,
          provider: 'rightmove',
          providerLabel: 'Rightmove UK',
          title,
          buildingName: p.customer?.branchDisplayName || undefined,
          address: addr,
          neighborhood: addr.split(',')[1]?.trim() || cityNameEnglish,
          city: cityNameEnglish,
          state: 'United Kingdom',
          countryCode: 'GB',
          lat,
          lng,
          currency: 'GBP',
          priceMin: Math.round(gbpMonthly),
          priceMax: Math.round(gbpMonthly),
          priceEurMin: toEur(gbpMonthly, 'GBP', fxRatesToEur),
          bedroomsMin: beds,
          bedroomsMax: beds,
          bathroomsMin: baths,
          bathroomsMax: baths,
          sqftMin: sqmToSqft(sqm),
          sqftMax: sqmToSqft(sqm),
          sqmMin: sqm,
          sqmMax: sqm,
          images: imgs,
          url: p.propertyUrl
            ? `https://www.rightmove.co.uk${p.propertyUrl}`
            : `https://www.rightmove.co.uk/properties/${p.id}`,
          description: summary || title,
          amenities,
          petsAllowed: /pets?\s*(considered|allowed|friendly)/i.test(summary) ? true : null,
          noBrokerFee: true, // UK Tenant Fees Act 2019 bans tenant agency fees
          ...flags,
          phone: p.customer?.contactTelephone || null,
          listedAt: p.firstVisibleDate ? Date.parse(p.firstVisibleDate) : Date.now(),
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
    } catch {
      // continue
    }
  }

  return { listings: out, blockedCount };
}

/* ============================================================================
   6. BIEN'ICI OFFICIAL JSON API — ALL OF FRANCE (FR)
   ============================================================================ */
interface BienIciAd {
  id: string;
  title?: string;
  city?: string;
  postalCode?: string;
  district?: { name?: string };
  price?: number;
  charges?: number | null;
  surfaceArea?: number | null;
  roomsQuantity?: number | null;
  bedroomsQuantity?: number | null;
  bathroomsQuantity?: number | null;
  blurInfo?: { position?: { lat?: number; lon?: number }; centroid?: { lat?: number; lon?: number } };
  photos?: Array<{ url?: string; photo_url?: string }>;
  description?: string;
  hasElevator?: boolean;
  hasTerrace?: boolean;
  hasBalcony?: boolean;
  hasParking?: boolean;
  isFurnished?: boolean;
  modificationDate?: string;
}

export async function fetchBienIciListings(
  cityName: string,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  // 1. Lookup official Bien'ici zoneId for the searched French city
  let zoneIds: string[] = [];
  try {
    const sRes = await fetchWithTimeout(
      `https://res.bienici.com/suggest.json?q=${encodeURIComponent(cityName)}`,
      {},
      8000
    );
    if (sRes.ok) {
      const sug = (await sRes.json()) as Array<{ zoneIds?: string[] }>;
      if (sug?.[0]?.zoneIds?.length) zoneIds = sug[0].zoneIds;
    }
  } catch {
    // ignore
  }
  if (!zoneIds.length) return { listings: [], blockedCount: 0 };

  const filterObj = {
    size: 48,
    from: 0,
    filterType: 'rent',
    propertyType: ['flat'],
    zoneIdsByTypes: { zoneIds },
    minPrice: 400,
    sortBy: 'relevance',
    sortOrder: 'desc',
  };

  const res = await fetchWithTimeout(
    `https://www.bienici.com/realEstateAds.json?filters=${encodeURIComponent(JSON.stringify(filterObj))}`,
    {},
    12000
  );
  if (!res.ok) return { listings: [], blockedCount: 0 };
  const data = (await res.json()) as { realEstateAds?: BienIciAd[] };

  const out: ApartmentListing[] = [];
  let blockedCount = 0;

  for (const ad of data.realEstateAds || []) {
    const pos = ad.blurInfo?.position || ad.blurInfo?.centroid;
    const lat = Number(pos?.lat);
    const lng = Number(pos?.lon);
    const price = Number(ad.price || 0);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || price < 350) {
      blockedCount++;
      continue;
    }

    const sqm = ad.surfaceArea && ad.surfaceArea > 12 ? Math.round(ad.surfaceArea) : null;
    const beds =
      ad.bedroomsQuantity !== undefined && ad.bedroomsQuantity !== null
        ? Math.max(0, Number(ad.bedroomsQuantity))
        : ad.roomsQuantity
          ? Math.max(0, Number(ad.roomsQuantity) - 1)
          : 1;
    const baths = ad.bathroomsQuantity ? Number(ad.bathroomsQuantity) : 1;

    const imgs = (ad.photos || [])
      .map((p) => p.url || p.photo_url)
      .filter((u): u is string => !!u && u.startsWith('http'))
      .slice(0, 12);

    const amenities: string[] = [];
    if (ad.hasBalcony) amenities.push('Balkon');
    if (ad.hasTerrace) amenities.push('Terrasse');
    if (ad.hasElevator) amenities.push('Aufzug (Ascenseur)');
    if (ad.hasParking) amenities.push('Parkplatz / Garage');
    if (ad.isFurnished) amenities.push('Möbliert');
    if (ad.charges) amenities.push(`Nebenkosten: ~${ad.charges} €`);

    const district = ad.district?.name || ad.city || cityName;
    const title =
      ad.title && ad.title.trim().length > 4
        ? ad.title.trim()
        : `Appartement ${ad.roomsQuantity ? `${ad.roomsQuantity} pièces` : ''} · ${district}`;
    const desc = (ad.description || title).trim();
    const flags = detectEuroFlags(`${title} ${desc}`, amenities);
    const costco = findNearestCostco(lat, lng, costcos);
    const nearMarkets = findNearbySupermarkets(lat, lng, supermarkets, 8);

    const base: RawListingBase = {
      id: `bi-${ad.id}`,
      provider: 'bienici',
      providerLabel: "Bien'ici FR",
      title,
      address: `${ad.postalCode || ''} ${ad.city || cityName}${ad.district?.name ? ` · ${ad.district.name}` : ''}`.trim(),
      neighborhood: district,
      city: ad.city || cityName,
      state: 'France',
      countryCode: 'FR',
      zipCode: ad.postalCode,
      lat,
      lng,
      currency: 'EUR',
      priceMin: Math.round(price),
      priceMax: Math.round(price),
      priceEurMin: toEur(price, 'EUR', fxRatesToEur),
      bedroomsMin: beds,
      bedroomsMax: beds,
      bathroomsMin: baths,
      bathroomsMax: baths,
      sqftMin: sqmToSqft(sqm),
      sqftMax: sqmToSqft(sqm),
      sqmMin: sqm,
      sqmMax: sqm,
      images: imgs,
      url: `https://www.bienici.com/annonce/location/${ad.id}`,
      description: desc,
      amenities,
      petsAllowed: null,
      noBrokerFee: null,
      ...flags,
      parkingAvailable: Boolean(ad.hasParking || flags.parkingAvailable),
      outdoorSpace: Boolean(ad.hasBalcony || ad.hasTerrace || flags.outdoorSpace),
      listedAt: ad.modificationDate ? Date.parse(ad.modificationDate) : Date.now(),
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
   7. FLATIO — PAN-EUROPEAN (Central, Western & Southern Europe JSON-LD)
   ============================================================================ */
export async function fetchFlatioListings(
  cityNameEnglish: string,
  countryCode: string,
  countryName: string,
  center: GeoPoint,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  fxRatesToEur: Record<string, number>
): Promise<ProviderFetchBatch> {
  const cSlug = cityNameEnglish.trim().replace(/\s+/g, '-');
  const coSlug =
    countryCode === 'CZ'
      ? 'Czech-Republic'
      : countryName.trim().replace(/\s+/g, '-');
  const url = `https://www.flatio.com/s/${encodeURIComponent(cSlug)}--${encodeURIComponent(coSlug)}`;

  try {
    const res = await fetchWithTimeout(url, {}, 10000);
    if (!res.ok) return { listings: [], blockedCount: 0 };
    const html = await res.text();
    const lds = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];

    const out: ApartmentListing[] = [];
    let blockedCount = 0;

    for (const m of lds) {
      if (!m[1].includes('ItemList')) continue;
      const obj = JSON.parse(m[1]) as {
        '@graph'?: Array<{
          '@type'?: string;
          itemListElement?: Array<{
            item?: {
              url?: string;
              name?: string;
              description?: string;
              image?: string | string[];
              address?: { addressLocality?: string; addressCountry?: string };
              offers?: { price?: number | string; priceCurrency?: string };
              numberOfRooms?: number;
              floorSize?: { value?: number };
            };
          }>;
        }>;
      };
      const listNode = obj['@graph']?.find((g) => g['@type'] === 'ItemList');
      for (const el of listNode?.itemListElement || []) {
        const it = el.item;
        if (!it?.url || !it.name) continue;
        // Skip unrelated cities (Flatio sometimes recommends other cities when results are sparse)
        const locCity = (it.address?.addressLocality || '').toLowerCase();
        if (locCity && !locCity.includes(cityNameEnglish.toLowerCase().slice(0, 4))) continue;

        const price = Number(it.offers?.price || 0);
        if (!Number.isFinite(price) || price < 300) {
          blockedCount++;
          continue;
        }
        const cur = ((it.offers?.priceCurrency || 'EUR').toUpperCase() as CurrencyCode);
        const imgs = Array.isArray(it.image) ? it.image : it.image ? [it.image] : [];
        const sqm = it.floorSize?.value ? Math.round(Number(it.floorSize.value)) : null;
        const bedsMatch = it.name.match(/(\d)\s*bed/i);
        const beds = bedsMatch ? parseInt(bedsMatch[1], 10) : it.numberOfRooms ? Math.max(0, it.numberOfRooms - 1) : 1;
        const coords = deterministicOffsetCoords(center.lat, center.lng, it.url, 0.025);
        const flags = detectEuroFlags(`${it.name} ${it.description || ''}`, []);
        const costco = findNearestCostco(coords.lat, coords.lng, costcos);
        const nearMarkets = findNearbySupermarkets(coords.lat, coords.lng, supermarkets, 8);

        const base: RawListingBase = {
          id: `flatio-${it.url.split('/').pop()}`,
          provider: 'flatio',
          providerLabel: 'Flatio EU',
          title: it.name,
          address: it.address?.addressLocality || cityNameEnglish,
          neighborhood: it.address?.addressLocality || cityNameEnglish,
          city: it.address?.addressLocality || cityNameEnglish,
          state: countryName,
          countryCode,
          lat: coords.lat,
          lng: coords.lng,
          currency: ['USD', 'EUR', 'GBP', 'CHF', 'SEK', 'DKK', 'PLN', 'CZK', 'NOK'].includes(cur) ? cur : 'EUR',
          priceMin: Math.round(price),
          priceMax: Math.round(price),
          priceEurMin: toEur(price, cur, fxRatesToEur),
          bedroomsMin: beds,
          bedroomsMax: beds,
          bathroomsMin: 1,
          bathroomsMax: 1,
          sqftMin: sqmToSqft(sqm),
          sqftMax: sqmToSqft(sqm),
          sqmMin: sqm,
          sqmMax: sqm,
          images: imgs.filter((u) => u.startsWith('http')),
          url: it.url,
          description: it.description || it.name,
          amenities: ['Möbliert', 'Keine Maklergebühr', 'Nebenkosten oft inkl.'],
          petsAllowed: null,
          noBrokerFee: true,
          ...flags,
          listedAt: Date.now(),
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
  } catch {
    return { listings: [], blockedCount: 0 };
  }
}
