import {
  CostcoWarehouse,
  CurrencyCode,
  GeoPoint,
  NearbyPOI,
  NearbySupermarket,
  PoiCategory,
  RegionScope,
  RouteInfo,
  Supermarket,
} from '../../shared/types';

export const BOSTON_CENTER: GeoPoint = {
  lat: 42.3601,
  lng: -71.0589,
  label: 'Boston, MA',
  displayName: 'Boston, Massachusetts, USA',
  countryCode: 'US',
  countryName: 'United States',
  stateCode: 'MA',
  region: 'usa',
};

export const GREATER_BOSTON_COSTCOS: CostcoWarehouse[] = [
  {
    id: 'costco-everett',
    name: 'Costco Everett',
    address: '2 Mystic View Rd, Everett, MA 02149',
    city: 'Everett, MA',
    lat: 42.3970,
    lng: -71.0720,
  },
  {
    id: 'costco-dedham',
    name: 'Costco Dedham',
    address: '200 Legacy Blvd, Dedham, MA 02026',
    city: 'Dedham, MA',
    lat: 42.2320,
    lng: -71.1730,
  },
  {
    id: 'costco-waltham',
    name: 'Costco Waltham',
    address: '71 2nd Ave, Waltham, MA 02451',
    city: 'Waltham, MA',
    lat: 42.3950,
    lng: -71.2650,
  },
  {
    id: 'costco-danvers',
    name: 'Costco Danvers',
    address: '11 Newbury St, Danvers, MA 01923',
    city: 'Danvers, MA',
    lat: 42.5570,
    lng: -70.9770,
  },
  {
    id: 'costco-avon',
    name: 'Costco Avon',
    address: '120 Stockwell Dr, Avon, MA 02322',
    city: 'Avon, MA',
    lat: 42.1268,
    lng: -71.0668,
  },
  {
    id: 'costco-sharon',
    name: 'Costco Sharon',
    address: '160 Old Post Rd, Sharon, MA 02067',
    city: 'Sharon, MA',
    lat: 42.1292,
    lng: -71.1840,
  },
];

/** Verifizierte Basisliste wichtiger Supermärkte rund um MIT, Cambridge, Boston & Vororte */
export const GREATER_BOSTON_SUPERMARKETS_BASE: Supermarket[] = [
  { id: 'sm-tj-memorial', name: "Trader Joe's (Memorial Dr)", brand: "Trader Joe's", address: '748 Memorial Dr, Cambridge, MA', lat: 42.3578, lng: -71.1149, isCostco: false },
  { id: 'sm-wf-river', name: 'Whole Foods Market (River St)', brand: 'Whole Foods', address: '340 River St, Cambridge, MA', lat: 42.3612, lng: -71.1137, isCostco: false },
  { id: 'sm-hmart-central', name: 'H Mart (Central Square)', brand: 'H Mart', address: '581 Massachusetts Ave, Cambridge, MA', lat: 42.3647, lng: -71.1027, isCostco: false },
  { id: 'sm-target-central', name: 'Target (Central Square)', brand: 'Target', address: '564 Massachusetts Ave, Cambridge, MA', lat: 42.3649, lng: -71.1016, isCostco: false },
  { id: 'sm-wf-prospect', name: 'Whole Foods Market (Prospect St)', brand: 'Whole Foods', address: '115 Prospect St, Cambridge, MA', lat: 42.3693, lng: -71.1011, isCostco: false },
  { id: 'sm-star-twin', name: 'Star Market (Twin City Plaza)', brand: 'Star Market', address: '14 McGrath Hwy, Somerville, MA', lat: 42.3718, lng: -71.0772, isCostco: false },
  { id: 'sm-mb-somerville', name: 'Market Basket (Somerville)', brand: 'Market Basket', address: '400 Somerville Ave, Somerville, MA', lat: 42.3812, lng: -71.1010, isCostco: false },
  { id: 'sm-star-porter', name: 'Star Market (Porter Square)', brand: 'Star Market', address: '49 White St, Cambridge, MA', lat: 42.3885, lng: -71.1180, isCostco: false },
  { id: 'sm-tj-boylston', name: "Trader Joe's (Back Bay)", brand: "Trader Joe's", address: '899 Boylston St, Boston, MA', lat: 42.3484, lng: -71.0846, isCostco: false },
  { id: 'sm-star-pru', name: 'Star Market (Prudential / Back Bay)', brand: 'Star Market', address: '53 Huntington Ave, Boston, MA', lat: 42.3471, lng: -71.0803, isCostco: false },
  { id: 'sm-wf-westend', name: 'Whole Foods Market (Charles River Plaza)', brand: 'Whole Foods', address: '181 Cambridge St, Boston, MA', lat: 42.3611, lng: -71.0663, isCostco: false },
  { id: 'sm-wf-inkblock', name: 'Whole Foods Market (South End / Ink Block)', brand: 'Whole Foods', address: '348 Harrison Ave, Boston, MA', lat: 42.3437, lng: -71.0637, isCostco: false },
  { id: 'sm-wf-symphony', name: 'Whole Foods Market (Symphony)', brand: 'Whole Foods', address: '15 Westland Ave, Boston, MA', lat: 42.3436, lng: -71.0876, isCostco: false },
  { id: 'sm-star-fenway', name: 'Star Market (Fenway)', brand: 'Star Market', address: '1330 Boylston St, Boston, MA', lat: 42.3442, lng: -71.0977, isCostco: false },
  { id: 'sm-tj-seaport', name: "Trader Joe's (Seaport)", brand: "Trader Joe's", address: '44 Thomson Pl, Boston, MA', lat: 42.3504, lng: -71.0457, isCostco: false },
  { id: 'sm-tj-coolidge', name: "Trader Joe's (Brookline / Coolidge Corner)", brand: "Trader Joe's", address: '1317 Beacon St, Brookline, MA', lat: 42.3422, lng: -71.1211, isCostco: false },
  { id: 'sm-wf-brookline', name: 'Whole Foods Market (Brookline)', brand: 'Whole Foods', address: '1028 Beacon St, Brookline, MA', lat: 42.3461, lng: -71.1088, isCostco: false },
  { id: 'sm-wegmans-chestnut', name: 'Wegmans (Chestnut Hill)', brand: 'Wegmans', address: '200 Boylston St, Chestnut Hill, MA', lat: 42.3216, lng: -71.1731, isCostco: false },
  { id: 'sm-wegmans-medford', name: 'Wegmans (Medford)', brand: 'Wegmans', address: '3850 Mystic Valley Pkwy, Medford, MA', lat: 42.4044, lng: -71.0827, isCostco: false },
  { id: 'sm-aldi-medford', name: 'Aldi (Medford)', brand: 'Aldi', address: '630 Fellsway, Medford, MA', lat: 42.4119, lng: -71.0807, isCostco: false },
  { id: 'sm-wf-jp', name: 'Whole Foods Market (Jamaica Plain)', brand: 'Whole Foods', address: '413 Centre St, Jamaica Plain, MA', lat: 42.3208, lng: -71.1105, isCostco: false },
  { id: 'sm-wf-charlestown', name: 'Whole Foods Market (Charlestown)', brand: 'Whole Foods', address: '51 Austin St, Charlestown, MA', lat: 42.3738, lng: -71.0672, isCostco: false },
  { id: 'sm-mb-chelsea', name: 'Market Basket (Chelsea)', brand: 'Market Basket', address: '170 Everett Ave, Chelsea, MA', lat: 42.3948, lng: -71.0419, isCostco: false },
  { id: 'sm-stop-allston', name: 'Stop & Shop (Allston)', brand: 'Stop & Shop', address: '60 Everett St, Allston, MA', lat: 42.3568, lng: -71.1370, isCostco: false },
  { id: 'sm-tj-allston', name: "Trader Joe's (Allston)", brand: "Trader Joe's", address: '1427 Western Ave, Allston, MA', lat: 42.3627, lng: -71.1342, isCostco: false },
  { id: 'sm-star-quincy', name: 'Star Market (Quincy)', brand: 'Star Market', address: '130 Granite St, Quincy, MA', lat: 42.2489, lng: -71.0030, isCostco: false },
  { id: 'sm-mb-waltham', name: 'Market Basket (Waltham)', brand: 'Market Basket', address: '110 Market Place Dr, Waltham, MA', lat: 42.3964, lng: -71.2587, isCostco: false },
  { id: 'sm-wf-dedham', name: 'Whole Foods Market (Dedham)', brand: 'Whole Foods', address: '300 Legacy Pl, Dedham, MA', lat: 42.2300, lng: -71.1753, isCostco: false },
];

const USER_AGENT = 'Apartmos/1.0 (Windows Desktop Apartment Finder; OfficialMelock)';

const EUROPEAN_COUNTRY_CODES = new Set([
  'AL', 'AD', 'AT', 'BE', 'BA', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'XK', 'LV', 'LI', 'LT', 'LU', 'MT', 'MD',
  'MC', 'ME', 'NL', 'MK', 'NO', 'PL', 'PT', 'RO', 'SM', 'RS', 'SK', 'SI', 'ES',
  'SE', 'CH', 'UA', 'GB', 'UK', 'VA',
]);

const COUNTRY_CODE_TO_ENGLISH: Record<string, string> = {
  US: 'United States',
  DE: 'Germany',
  AT: 'Austria',
  CH: 'Switzerland',
  GB: 'United Kingdom',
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
  SK: 'Slovakia',
  SI: 'Slovenia',
  RO: 'Romania',
  BG: 'Bulgaria',
  EE: 'Estonia',
  LV: 'Latvia',
  LT: 'Lithuania',
  MT: 'Malta',
  CY: 'Cyprus',
  IS: 'Iceland',
};

export function currencyForCountry(countryCode: string): CurrencyCode {
  switch (countryCode.toUpperCase()) {
    case 'US':
      return 'USD';
    case 'GB':
    case 'UK':
      return 'GBP';
    case 'CH':
    case 'LI':
      return 'CHF';
    case 'SE':
      return 'SEK';
    case 'DK':
      return 'DKK';
    case 'NO':
      return 'NOK';
    case 'PL':
      return 'PLN';
    case 'CZ':
      return 'CZK';
    default:
      return 'EUR';
  }
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateRoadKm(straightKm: number): number {
  return Math.round(straightKm * 1.24 * 10) / 10;
}

export function findNearestCostco(
  lat: number,
  lng: number,
  costcos: CostcoWarehouse[]
): { warehouse: CostcoWarehouse | null; straightKm: number | null; roadKm: number | null } {
  if (!costcos.length || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { warehouse: null, straightKm: null, roadKm: null };
  }
  let best: CostcoWarehouse | null = null;
  let bestDist = Infinity;
  for (const c of costcos) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return {
    warehouse: best,
    straightKm: Math.round(bestDist * 10) / 10,
    roadKm: estimateRoadKm(bestDist),
  };
}

export function findNearbySupermarkets(
  lat: number,
  lng: number,
  supermarkets: Supermarket[],
  limit = 8
): NearbySupermarket[] {
  if (!supermarkets.length || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
  return supermarkets
    .filter((s) => !s.isCostco)
    .map((s) => ({
      ...s,
      distanceKm: estimateRoadKm(haversineKm(lat, lng, s.lat, s.lng)),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 12000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json, text/html, */*',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function geocodeAddress(query: string, biasCity?: GeoPoint | null): Promise<GeoPoint[]> {
  const q = query.trim();
  if (!q) return [];

  const params = new URLSearchParams({
    q,
    format: 'json',
    addressdetails: '1',
    limit: '6',
  });

  if (biasCity) {
    const dLat = 0.35;
    const dLng = 0.45;
    params.set(
      'viewbox',
      `${biasCity.lng - dLng},${biasCity.lat + dLat},${biasCity.lng + dLng},${biasCity.lat - dLat}`
    );
  }

  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      { headers: { 'Accept-Language': 'en-US,de;q=0.8' } },
      9000
    );
    if (!res.ok) return [];
    const data = (await res.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
      name?: string;
      address?: Record<string, string>;
    }>;
    return data
      .map((item) => {
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        const addr = item.address || {};
        const cc = (addr.country_code || '').toUpperCase();
        const region: RegionScope = EUROPEAN_COUNTRY_CODES.has(cc) ? 'europe' : 'usa';
        const stateCode = cc === 'US' ? extractUsStateCode(addr.state || item.display_name) || '' : '';
        const cityPart =
          addr.city || addr.town || addr.village || addr.municipality || item.name || '';
        const shortParts = [
          item.name || addr.road || addr.neighbourhood || addr.suburb,
          cityPart,
          cc === 'US' ? stateCode || addr.state : addr.country || COUNTRY_CODE_TO_ENGLISH[cc],
        ].filter(Boolean);
        const uniqueShort = [...new Set(shortParts)];
        return {
          lat,
          lng,
          label: uniqueShort.length
            ? uniqueShort.join(', ')
            : item.display_name.split(',').slice(0, 2).join(','),
          displayName: item.display_name,
          countryCode: cc || 'US',
          countryName: COUNTRY_CODE_TO_ENGLISH[cc] || addr.country || 'United States',
          stateCode,
          region,
        };
      })
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  } catch {
    return [];
  }
}

export interface ResolvedCity {
  center: GeoPoint;
  countryCode: string;
  countryName: string;
  stateCode: string;
  cityName: string;
  cityNameEnglish: string;
  region: RegionScope;
  primaryCurrency: CurrencyCode;
}

const GERMAN_TO_ENGLISH_CITY: Record<string, string> = {
  münchen: 'Munich',
  muenchen: 'Munich',
  köln: 'Cologne',
  koeln: 'Cologne',
  nürnberg: 'Nuremberg',
  nuernberg: 'Nuremberg',
  wien: 'Vienna',
  zürich: 'Zurich',
  zuerich: 'Zurich',
  genf: 'Geneva',
  rom: 'Rome',
  mailand: 'Milan',
  florenz: 'Florence',
  neapel: 'Naples',
  venedig: 'Venice',
  lissabon: 'Lisbon',
  prag: 'Prague',
  warschau: 'Warsaw',
  krakau: 'Krakow',
  brüssel: 'Brussels',
  bruessel: 'Brussels',
  antwerpen: 'Antwerp',
  gent: 'Ghent',
  kopenhagen: 'Copenhagen',
  athen: 'Athens',
  bukarest: 'Bucharest',
  denhaag: 'The Hague',
  'den haag': 'The Hague',
};

export async function resolveCityCenter(cityQuery: string): Promise<ResolvedCity> {
  const clean = cityQuery.trim();
  if (!clean || /^boston(\s*,?\s*(ma|massachusetts|usa?))?$/i.test(clean)) {
    return {
      center: BOSTON_CENTER,
      countryCode: 'US',
      countryName: 'United States',
      stateCode: 'MA',
      cityName: 'Boston',
      cityNameEnglish: 'Boston',
      region: 'usa',
      primaryCurrency: 'USD',
    };
  }

  // Ask Nominatim in English so city names & country codes resolve cleanly for both US & EU providers
  const params = new URLSearchParams({
    q: clean,
    format: 'json',
    addressdetails: '1',
    limit: '3',
  });
  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      { headers: { 'Accept-Language': 'en-US,en;q=0.9' } },
      9000
    );
    if (res.ok) {
      const hits = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
        name?: string;
        address?: Record<string, string>;
      }>;
      if (hits.length > 0) {
        // Prefer hits in USA or Europe
        const best =
          hits.find((h) => {
            const cc = (h.address?.country_code || '').toUpperCase();
            return cc === 'US' || EUROPEAN_COUNTRY_CODES.has(cc);
          }) || hits[0];
        const lat = parseFloat(best.lat);
        const lng = parseFloat(best.lon);
        const addr = best.address || {};
        const cc = (addr.country_code || 'US').toUpperCase();
        const region: RegionScope = EUROPEAN_COUNTRY_CODES.has(cc) ? 'europe' : 'usa';
        const countryName = COUNTRY_CODE_TO_ENGLISH[cc] || addr.country || (region === 'usa' ? 'United States' : 'Europe');
        const stateCode =
          cc === 'US'
            ? extractUsStateCode(clean) || extractUsStateCode(addr.state || best.display_name) || 'NY'
            : (addr['ISO3166-2-lvl4'] || '').split('-')[1] || addr.state || '';

        const rawCity =
          addr.city ||
          addr.town ||
          addr.municipality ||
          best.name ||
          clean.split(',')[0].trim();
        const engCity = GERMAN_TO_ENGLISH_CITY[rawCity.toLowerCase()] || rawCity;
        const label =
          cc === 'US' && stateCode
            ? `${rawCity}, ${stateCode}`
            : `${rawCity}, ${countryName}`;

        return {
          center: {
            lat,
            lng,
            label,
            displayName: best.display_name,
            countryCode: cc,
            countryName,
            stateCode,
            region,
          },
          countryCode: cc,
          countryName,
          stateCode,
          cityName: rawCity,
          cityNameEnglish: engCity,
          region,
          primaryCurrency: currencyForCountry(cc),
        };
      }
    }
  } catch {
    // fallback below
  }

  return {
    center: BOSTON_CENTER,
    countryCode: 'US',
    countryName: 'United States',
    stateCode: 'MA',
    cityName: 'Boston',
    cityNameEnglish: 'Boston',
    region: 'usa',
    primaryCurrency: 'USD',
  };
}

const US_STATE_NAME_TO_CODE: Record<string, string> = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA',
  colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA',
  hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA',
  kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
  massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO',
  montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
  'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH',
  oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC',
  'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT',
  virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
  'district of columbia': 'DC',
};

export function extractUsStateCode(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [name, code] of Object.entries(US_STATE_NAME_TO_CODE)) {
    if (lower.includes(name)) return code;
  }
  const m = text.match(/(?:,\s*|\s+)([A-Z]{2})(?:\b|$)/);
  if (m && Object.values(US_STATE_NAME_TO_CODE).includes(m[1])) return m[1];
  return null;
}

const OVERPASS_ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function queryOverpass(query: string): Promise<
  Array<{
    id: number;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
    tags?: Record<string, string>;
  }>
> {
  const body = new URLSearchParams({ data: query }).toString();
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
        },
        7500
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        elements?: Array<{
          id: number;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      // Valid HTTP 200 JSON response from Overpass — return immediately even if 0 elements!
      if (Array.isArray(json.elements)) return json.elements;
    } catch {
      // try next mirror
    }
  }
  return [];
}

const COSTCO_COUNTRIES = new Set(['US', 'CA', 'GB', 'UK', 'FR', 'ES', 'SE', 'IS']);
const costcoCache = new Map<string, CostcoWarehouse[]>();

export async function findCostcosNearCity(center: GeoPoint, countryCode = 'US'): Promise<CostcoWarehouse[]> {
  if (haversineKm(center.lat, center.lng, BOSTON_CENTER.lat, BOSTON_CENTER.lng) < 55) {
    return GREATER_BOSTON_COSTCOS;
  }
  // Skip Overpass query completely in countries where Costco does not operate (DE, AT, CH, NL, IT, etc.)
  if (!COSTCO_COUNTRIES.has(countryCode.toUpperCase())) {
    return [];
  }
  const key = `${center.lat.toFixed(1)},${center.lng.toFixed(1)}`;
  const cached = costcoCache.get(key);
  if (cached) return cached;

  const query = `[out:json][timeout:8];(node["name"~"Costco",i](around:65000,${center.lat},${center.lng});way["name"~"Costco",i]["shop"](around:65000,${center.lat},${center.lng}););out center 15;`;
  const elements = await queryOverpass(query);
  const seen = new Set<string>();
  const out: CostcoWarehouse[] = [];
  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!lat || !lng) continue;
    const tags = el.tags || {};
    if ((tags.amenity === 'fuel' || /gas|tire|optical|pharmacy/i.test(tags.name || '')) && out.length > 0) continue;
    const gridKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    if (seen.has(gridKey)) continue;
    seen.add(gridKey);
    const city = tags['addr:city'] || '';
    const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
    out.push({
      id: `costco-osm-${el.id}`,
      name: city ? `Costco ${city}` : tags.name || 'Costco Wholesale',
      address: [street, city, tags['addr:state']].filter(Boolean).join(', ') || 'Costco Warehouse',
      city: city || center.label,
      lat,
      lng,
    });
  }
  if (out.length > 0) costcoCache.set(key, out);
  return out;
}

const supermarketCache = new Map<string, Supermarket[]>();

export async function findSupermarketsNearCity(center: GeoPoint): Promise<Supermarket[]> {
  const isBoston = haversineKm(center.lat, center.lng, BOSTON_CENTER.lat, BOSTON_CENTER.lng) < 55;
  const key = `${center.lat.toFixed(1)},${center.lng.toFixed(1)}`;
  const cached = supermarketCache.get(key);
  if (cached) return cached;

  const base: Supermarket[] = isBoston ? [...GREATER_BOSTON_SUPERMARKETS_BASE] : [];
  const dLat = 0.14;
  const dLng = 0.19;
  const bbox = `${(center.lat - dLat).toFixed(3)},${(center.lng - dLng).toFixed(3)},${(center.lat + dLat).toFixed(3)},${(center.lng + dLng).toFixed(3)}`;
  const query = `[out:json][timeout:9][bbox:${bbox}];(node["shop"="supermarket"]["name"];way["shop"="supermarket"]["name"];);out center 250;`;

  const elements = await queryOverpass(query);
  const merged: Supermarket[] = [...base];
  const seenCoords = new Set<string>(base.map((b) => `${b.lat.toFixed(3)},${b.lng.toFixed(3)}`));

  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const tags = el.tags || {};
    const name = (tags.name || '').trim();
    if (!lat || !lng || !name) continue;

    const coordKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;
    if (seenCoords.has(coordKey)) continue;
    seenCoords.add(coordKey);

    const isCostco = /costco/i.test(name) || /costco/i.test(tags.brand || '');
    const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
    const address = [street, tags['addr:city'], tags['addr:postcode']].filter(Boolean).join(', ') || 'Supermarkt';
    merged.push({
      id: `sm-osm-${el.id}`,
      name,
      brand: (tags.brand || name).trim(),
      address,
      lat,
      lng,
      isCostco,
    });
  }

  if (merged.length > 0) supermarketCache.set(key, merged);
  return merged;
}

export async function fetchOsrmRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<RouteInfo> {
  const straight = haversineKm(fromLat, fromLng, toLat, toLng);
  const fallbackDist = estimateRoadKm(straight);
  const fallback: RouteInfo = {
    distanceKm: fallbackDist,
    durationMin: Math.max(3, Math.round((fallbackDist / 34) * 60)),
    geometry: [
      [fromLat, fromLng],
      [toLat, toLng],
    ],
    isExact: false,
  };

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=simplified&geometries=geojson`;
    const res = await fetchWithTimeout(url, {}, 7000);
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates: [number, number][] };
      }>;
    };
    const route = data.routes?.[0];
    if (!route) return fallback;
    return {
      distanceKm: Math.round((route.distance / 1000) * 10) / 10,
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      geometry: route.geometry?.coordinates
        ? route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
        : fallback.geometry,
      isExact: true,
    };
  } catch {
    return fallback;
  }
}

const poiCache = new Map<string, NearbyPOI[]>();

export async function fetchNearbyFamilyPois(lat: number, lng: number): Promise<NearbyPOI[]> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = poiCache.get(key);
  if (cached) return cached;

  const dLat = 0.011;
  const dLng = 0.015;
  const bbox = `${(lat - dLat).toFixed(4)},${(lng - dLng).toFixed(4)},${(lat + dLat).toFixed(4)},${(lng + dLng).toFixed(4)}`;

  const query = `[out:json][timeout:9][bbox:${bbox}];(
    node["leisure"="playground"];
    way["leisure"="playground"];
    way["leisure"="park"]["name"];
    node["amenity"="school"]["name"];
    way["amenity"="school"]["name"];
    node["amenity"="kindergarten"]["name"];
    node["shop"="supermarket"]["name"];
    node["railway"="station"]["name"];
  );out center 45;`;

  const elements = await queryOverpass(query);
  const seen = new Set<string>();
  const pois: NearbyPOI[] = [];
  for (const el of elements) {
    const pLat = el.lat ?? el.center?.lat;
    const pLng = el.lon ?? el.center?.lon;
    const tags = el.tags || {};
    if (!pLat || !pLng) continue;

    let type: PoiCategory | null = null;
    if (tags.leisure === 'playground') type = 'playground';
    else if (tags.leisure === 'park') type = 'park';
    else if (tags.amenity === 'kindergarten') type = 'kindergarten';
    else if (tags.amenity === 'school') type = 'school';
    else if (tags.shop === 'supermarket') type = 'supermarket';
    else if (tags.railway === 'subway_entrance' || tags.railway === 'station') type = 'transit';
    if (!type) continue;

    const name = tags.name || (type === 'playground' ? 'Spielplatz' : 'Park');
    const dedupeKey = `${type}:${name.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    pois.push({
      type,
      name,
      distanceKm: Math.round(haversineKm(lat, lng, pLat, pLng) * 100) / 100,
      lat: pLat,
      lng: pLng,
    });
  }
  pois.sort((a, b) => a.distanceKm - b.distanceKm);
  const counts: Record<string, number> = {};
  const balanced = pois.filter((p) => {
    counts[p.type] = (counts[p.type] || 0) + 1;
    return counts[p.type] <= 4;
  });
  if (balanced.length > 0) poiCache.set(key, balanced);
  return balanced;
}

/** Deterministic small offset around a center point when a European listing only provides district/postcode */
export function deterministicOffsetCoords(
  centerLat: number,
  centerLng: number,
  seedStr: string,
  maxRadiusDeg = 0.025
): { lat: number; lng: number } {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const u1 = ((h >>> 0) % 10000) / 10000;
  const u2 = (((h >>> 11) ^ (h << 5)) >>> 0) % 10000 / 10000;
  const angle = u1 * Math.PI * 2;
  const radius = Math.sqrt(u2) * maxRadiusDeg;
  return {
    lat: centerLat + Math.sin(angle) * radius,
    lng: centerLng + Math.cos(angle) * radius * 1.35,
  };
}

const DEFAULT_FX_TO_EUR: Record<string, number> = {
  EUR: 1,
  USD: 0.92,
  GBP: 1.18,
  CHF: 1.06,
  SEK: 0.088,
  DKK: 0.134,
  PLN: 0.233,
  CZK: 0.04,
  NOK: 0.086,
};

let cachedFx: { ratesToEur: Record<string, number>; ts: number } | null = null;

export async function fetchFxRatesToEur(): Promise<Record<string, number>> {
  if (cachedFx && Date.now() - cachedFx.ts < 6 * 3600 * 1000) {
    return cachedFx.ratesToEur;
  }
  try {
    const res = await fetchWithTimeout('https://open.er-api.com/v6/latest/EUR', {}, 5000);
    if (res.ok) {
      const data = (await res.json()) as { rates?: Record<string, number> };
      const r = data.rates;
      if (r && r.USD && r.USD > 0.5) {
        const ratesToEur: Record<string, number> = { EUR: 1 };
        for (const code of ['USD', 'GBP', 'CHF', 'SEK', 'DKK', 'PLN', 'CZK', 'NOK']) {
          const perEur = r[code];
          if (perEur && perEur > 0) {
            ratesToEur[code] = Math.round((1 / perEur) * 100000) / 100000;
          } else {
            ratesToEur[code] = DEFAULT_FX_TO_EUR[code];
          }
        }
        cachedFx = { ratesToEur, ts: Date.now() };
        return ratesToEur;
      }
    }
  } catch {
    // use fallback
  }
  return { ...DEFAULT_FX_TO_EUR };
}

export function toEur(amount: number, currency: CurrencyCode, fxRatesToEur: Record<string, number>): number {
  const rate = fxRatesToEur[currency] ?? DEFAULT_FX_TO_EUR[currency] ?? 1;
  return Math.round(amount * rate);
}
