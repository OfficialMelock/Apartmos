export type ProviderId =
  | 'mit_campus'
  | 'zumper'
  | 'avalon'
  | 'immowelt'
  | 'willhaben'
  | 'flatfox'
  | 'rightmove'
  | 'bienici'
  | 'housinganywhere'
  | 'flatio'
  | 'craigslist'
  | 'rentcast';

export type RegionScope = 'usa' | 'europe';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CHF' | 'SEK' | 'DKK' | 'PLN' | 'CZK' | 'NOK';

export interface CostcoWarehouse {
  id: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
}

export interface Supermarket {
  id: string;
  name: string;
  brand: string;
  address: string;
  lat: number;
  lng: number;
  isCostco: boolean;
}

export interface NearbySupermarket extends Supermarket {
  distanceKm: number;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
  displayName?: string;
  countryCode?: string; // ISO 2-letter uppercase, e.g. 'US', 'DE', 'AT', 'CH', 'GB', 'FR'
  countryName?: string;
  stateCode?: string; // US 2-letter state code if US
  region?: RegionScope;
}

export interface FloorPlanUnit {
  name: string;
  beds: number;
  baths: number | null;
  halfBaths?: number | null;
  sqft: number | null;
  sqftMax?: number | null;
  sqm: number | null;
  sqmMax?: number | null;
  price: number;
  priceMax?: number | null;
  currency?: CurrencyCode;
  availableDate?: string | null;
  floorPlanImage?: string | null;
  unitNumber?: string | null;
  activeUnitCount?: number | null;
  leaseTermMonths?: number | null;
  leaseTermRange?: string | null;
  amenities?: string[];
  description?: string | null;
  isWaitlist?: boolean;
}

export interface FeeItem {
  name: string;
  amountMin: number | null;
  amountMax: number | null;
  currency?: CurrencyCode;
  cadence: 'einmalig' | 'monatlich' | 'jährlich' | 'info';
  refundable?: string | null;
  required?: boolean;
  description?: string | null;
}

export interface PetPolicyItem {
  type: 'cat' | 'dog' | 'other';
  allowed: boolean;
  limit?: number | null;
  maxWeightLbs?: number | null;
  notes?: string | null;
}

export interface BuildingMetadata {
  yearBuilt?: number | null;
  yearRemodeled?: number | null;
  floors?: number | null;
  totalUnits?: number | null;
  managementCompany?: string | null;
  homepage?: string | null;
  phone?: string | null;
  officeHours?: string[];
  specials?: string[];
  depositMin?: number | null;
  depositMax?: number | null;
  parkingInfo?: string | null;
  leaseTerms?: string | null;
  utilitiesIncluded?: string[];
  ratings?: { label: string; score: number }[];
}

export interface ApartmentListing {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  title: string;
  buildingName?: string;
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  countryCode: string; // e.g. 'US', 'DE', 'AT', 'CH', 'GB', 'FR', 'NL', 'ES', 'IT', ...
  zipCode?: string;
  lat: number;
  lng: number;
  currency: CurrencyCode;
  priceMin: number; // in listing.currency / month
  priceMax: number;
  priceEurMin: number; // normalized EUR / month for unified cross-currency filtering & comparison
  bedroomsMin: number;
  bedroomsMax: number;
  bathroomsMin: number | null;
  bathroomsMax: number | null;
  sqftMin: number | null;
  sqftMax: number | null;
  sqmMin: number | null;
  sqmMax: number | null;
  images: string[];
  url: string;
  description: string;
  amenities: string[];
  petsAllowed: boolean | null;
  noBrokerFee: boolean | null;
  inUnitLaundry: boolean;
  parkingAvailable: boolean;
  airConditioning: boolean;
  dishwasher: boolean;
  outdoorSpace: boolean;
  smokeFree: boolean;
  availableDate?: string | null;
  listedAt?: number | null;
  phone?: string | null;
  rating?: number | null;
  units?: FloorPlanUnit[];
  familyScore: number;
  familyReasons: string[];
  verificationTier: 'landlord_direct' | 'verified_portal' | 'screened_classified';
  verificationLabel: string;
  costcoDistanceKm: number | null;
  costcoStraightKm: number | null;
  nearestCostco: CostcoWarehouse | null;
  supermarketDistanceKm: number | null;
  nearestSupermarket: Supermarket | null;
  nearbySupermarkets: NearbySupermarket[];
  workDistanceKm?: number | null;
  workStraightKm?: number | null;
}

export interface RouteInfo {
  distanceKm: number;
  durationMin: number;
  geometry: [number, number][] | null;
  isExact: boolean;
}

export type PoiCategory = 'playground' | 'park' | 'school' | 'kindergarten' | 'supermarket' | 'transit';

export interface NearbyPOI {
  type: PoiCategory;
  name: string;
  distanceKm: number;
  lat: number;
  lng: number;
}

export interface ApartmentDetailsEnrichment {
  fullDescription?: string;
  extraAttributes?: string[];
  extraImages?: string[];
  workRoute?: RouteInfo | null;
  costcoRoute?: RouteInfo | null;
  nearbyPois: NearbyPOI[];
  units?: FloorPlanUnit[];
  fees?: FeeItem[];
  petPolicy?: PetPolicyItem[];
  buildingMeta?: BuildingMetadata | null;
  amenityGroups?: Record<string, string[]>;
}

export interface SearchParams {
  city: string;
  includeMetroSuburbs: boolean;
  providers: ProviderId[];
  rentCastApiKey?: string;
}

export interface ProviderStatus {
  id: ProviderId;
  name: string;
  region: 'usa' | 'europe' | 'both';
  count: number;
  status: 'ok' | 'loading' | 'error' | 'disabled' | 'not_applicable';
  error?: string;
}

export interface SearchResult {
  cityCenter: GeoPoint;
  region: RegionScope;
  countryCode: string;
  primaryCurrency: CurrencyCode;
  fxRatesToEur: Record<string, number>; // e.g. { USD: 0.91, EUR: 1, GBP: 1.19, CHF: 1.06 }
  costcos: CostcoWarehouse[];
  supermarkets: Supermarket[];
  listings: ApartmentListing[];
  providerStatuses: ProviderStatus[];
  blockedFakeCount: number;
  fetchedAt: number;
  usdToEurRate: number;
}

export interface UserState {
  favorites: string[];
  notes: Record<string, string>;
  workplace: GeoPoint | null;
  rentCastApiKey: string;
  theme: 'dark' | 'light';
  showCostco: boolean;
  showSupermarketsOnMap: boolean;
  verifiedOnly: boolean;
}

export interface FilterState {
  searchText: string;
  minSqm: number;
  maxPriceEur: number; // unified EUR budget cap (displayed in local currency + EUR!)
  minBeds: number; // -1 = all, 0 = studio+, 1 = 1+, 2 = 2+, 3 = 3+
  maxWorkKm: number; // 0 = unlimited
  maxSupermarketKm: number; // 0 = unlimited
  maxCostcoKm: number; // 0 = unlimited
  familyFriendlyOnly: boolean;
  verifiedOnly: boolean;
  minFamilyScore: number;
  providers: Record<ProviderId, boolean>;
  amenities: {
    inUnitLaundry: boolean;
    parking: boolean;
    dishwasher: boolean;
    airConditioning: boolean;
    outdoorSpace: boolean;
    petsAllowed: boolean;
    noBrokerFee: boolean;
    smokeFree: boolean;
  };
  onlyFavorites: boolean;
  sortBy:
    | 'family'
    | 'price_asc'
    | 'price_desc'
    | 'sqm_desc'
    | 'work_asc'
    | 'supermarket_asc'
    | 'costco_asc'
    | 'newest';
}

export interface ApartmosAPI {
  searchApartments: (params: SearchParams) => Promise<SearchResult>;
  geocodeAddress: (query: string, biasCity?: GeoPoint | null) => Promise<GeoPoint[]>;
  getApartmentDetails: (payload: {
    listing: ApartmentListing;
    workplace: GeoPoint | null;
  }) => Promise<ApartmentDetailsEnrichment>;
  loadUserState: () => Promise<UserState>;
  saveUserState: (state: Partial<UserState>) => Promise<UserState>;
  openExternal: (url: string) => Promise<void>;
  windowControl: (action: 'minimize' | 'maximize' | 'close') => Promise<void>;
  isWindowMaximized: () => Promise<boolean>;
  onWindowStateChange: (cb: (maximized: boolean) => void) => () => void;
  onSearchProgress: (cb: (msg: { provider: ProviderId | 'system'; text: string }) => void) => () => void;
}

declare global {
  interface Window {
    apartmos: ApartmosAPI;
  }
}
