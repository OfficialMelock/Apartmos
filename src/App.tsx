import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Baby,
  Briefcase,
  Building2,
  Heart,
  Loader2,
  Map as MapIcon,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  ApartmentListing,
  CostcoWarehouse,
  CurrencyCode,
  FilterState,
  GeoPoint,
  ProviderId,
  ProviderStatus,
  RegionScope,
  Supermarket,
} from '../shared/types';
import { ActiveView, TitleBar } from './components/TitleBar';
import { SearchBar } from './components/SearchBar';
import { FilterSidebar } from './components/FilterSidebar';
import { ApartmentCard } from './components/ApartmentCard';
import { MapView } from './components/MapView';
import { ApartmentDetailModal } from './components/ApartmentDetailModal';
import { CompareModal } from './components/CompareModal';
import { SettingsModal } from './components/SettingsModal';
import { estimateRoadKm, haversineKm } from './utils/format';

const DEFAULT_CITY_CENTER: GeoPoint = {
  lat: 42.3601,
  lng: -71.0589,
  label: 'Boston, MA',
  countryCode: 'US',
  stateCode: 'MA',
  region: 'usa',
};

const ALL_PROVIDER_IDS: ProviderId[] = [
  'mit_campus',
  'zumper',
  'avalon',
  'immowelt',
  'willhaben',
  'flatfox',
  'rightmove',
  'bienici',
  'housinganywhere',
  'flatio',
  'craigslist',
];

const DEFAULT_FILTERS: FilterState = {
  searchText: '',
  minSqm: 0,
  maxPriceEur: 10000,
  minBeds: -1,
  maxWorkKm: 0,
  maxSupermarketKm: 0,
  maxCostcoKm: 0,
  familyFriendlyOnly: false,
  verifiedOnly: true, // Standardmäßig aktiviert: Fake-/Kleinanzeigen-Anbieter ausblenden!
  minFamilyScore: 0,
  providers: {
    mit_campus: true,
    zumper: true,
    avalon: true,
    immowelt: true,
    willhaben: true,
    flatfox: true,
    rightmove: true,
    bienici: true,
    housinganywhere: true,
    flatio: true,
    craigslist: true,
    rentcast: true,
  },
  amenities: {
    inUnitLaundry: false,
    parking: false,
    dishwasher: false,
    airConditioning: false,
    outdoorSpace: false,
    petsAllowed: false,
    noBrokerFee: false,
    smokeFree: false,
  },
  onlyFavorites: false,
  sortBy: 'family',
};

const DEFAULT_FX: Record<string, number> = {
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

const PAGE_SIZE = 36;

export default function App() {
  const [city, setCity] = useState('Boston, MA');
  const [includeMetroSuburbs, setIncludeMetroSuburbs] = useState(true);
  const [cityCenter, setCityCenter] = useState<GeoPoint>(DEFAULT_CITY_CENTER);
  const [region, setRegion] = useState<RegionScope>('usa');
  const [countryCode, setCountryCode] = useState<string>('US');
  const [primaryCurrency, setPrimaryCurrency] = useState<CurrencyCode>('USD');
  const [fxRatesToEur, setFxRatesToEur] = useState<Record<string, number>>(DEFAULT_FX);
  const [costcos, setCostcos] = useState<CostcoWarehouse[]>([]);
  const [supermarkets, setSupermarkets] = useState<Supermarket[]>([]);
  const [rawListings, setRawListings] = useState<ApartmentListing[]>([]);
  const [providerStatuses, setProviderStatuses] = useState<ProviderStatus[]>([]);
  const [blockedFakeCount, setBlockedFakeCount] = useState(0);
  const [usdToEurRate, setUsdToEurRate] = useState(0.92);
  const [isLoading, setIsLoading] = useState(true);
  const [progressText, setProgressText] = useState('Starte Live-Wohnungssuche (USA & Europa)…');

  const [workplace, setWorkplace] = useState<GeoPoint | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [rentCastApiKey, setRentCastApiKey] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showCostco, setShowCostco] = useState(false);
  const [showSupermarketsOnMap, setShowSupermarketsOnMap] = useState(true);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [activeView, setActiveView] = useState<ActiveView>('split');
  const [showSidebar, setShowSidebar] = useState(true);
  const [showSplitMap, setShowSplitMap] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedListing, setSelectedListing] = useState<ApartmentListing | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  // Sync Tailwind dark class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Listen to search progress events from main process
  useEffect(() => {
    const unsub = window.apartmos?.onSearchProgress((msg) => {
      setProgressText(msg.text);
    });
    return () => unsub?.();
  }, []);

  const runSearch = useCallback(
    async (cityOverride?: string, suburbsOverride?: boolean, keyOverride?: string) => {
      const targetCity = (cityOverride ?? city).trim() || 'Boston, MA';
      const targetSuburbs = suburbsOverride ?? includeMetroSuburbs;
      const apiKey = keyOverride ?? rentCastApiKey;
      setIsLoading(true);
      setSelectedListing(null);
      setProgressText(`Lade aktuelle Wohnungen für ${targetCity}…`);
      setVisibleLimit(PAGE_SIZE);
      try {
        const providers: ProviderId[] = [...ALL_PROVIDER_IDS];
        if (apiKey.trim()) providers.push('rentcast');
        const res = await window.apartmos.searchApartments({
          city: targetCity,
          includeMetroSuburbs: targetSuburbs,
          providers,
          rentCastApiKey: apiKey,
        });
        setCityCenter(res.cityCenter);
        setRegion(res.region);
        setCountryCode(res.countryCode);
        setPrimaryCurrency(res.primaryCurrency);
        setFxRatesToEur(res.fxRatesToEur || DEFAULT_FX);
        setCostcos(res.costcos);
        setSupermarkets(res.supermarkets || []);
        setRawListings(res.listings);
        setProviderStatuses(res.providerStatuses);
        setBlockedFakeCount(res.blockedFakeCount || 0);
        setUsdToEurRate(res.usdToEurRate);

        // If user switched to a city > 120 km away from saved workplace, clear workplace so filters don't hide results
        setWorkplace((prevWp) => {
          if (!prevWp) return null;
          if (haversineKm(prevWp.lat, prevWp.lng, res.cityCenter.lat, res.cityCenter.lng) > 120) {
            window.apartmos?.saveUserState({ workplace: null });
            setFilters((f) => ({ ...f, maxWorkKm: 0 }));
            return null;
          }
          return prevWp;
        });
      } catch (err) {
        setProgressText(
          `Fehler beim Laden: ${err instanceof Error ? err.message : 'Netzwerkfehler'}`
        );
      } finally {
        setIsLoading(false);
      }
    },
    [city, includeMetroSuburbs, rentCastApiKey]
  );

  // Boot: load saved user preferences & immediately fetch live Boston listings
  useEffect(() => {
    let mounted = true;
    window.apartmos
      .loadUserState()
      .then((st) => {
        if (!mounted) return;
        setFavorites(st.favorites);
        setNotes(st.notes);
        setWorkplace(st.workplace);
        setRentCastApiKey(st.rentCastApiKey);
        setTheme(st.theme);
        setShowCostco(Boolean(st.showCostco));
        setShowSupermarketsOnMap(st.showSupermarketsOnMap !== false);
        setFilters((f) => ({ ...f, verifiedOnly: st.verifiedOnly !== false }));
        runSearch('Boston, MA', true, st.rentCastApiKey);
      })
      .catch(() => {
        if (mounted) runSearch('Boston, MA', true, '');
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Recompute work distance dynamically whenever workplace changes
  const enrichedListings = useMemo<ApartmentListing[]>(() => {
    if (!workplace) {
      return rawListings.map((l) => ({
        ...l,
        workDistanceKm: null,
        workStraightKm: null,
      }));
    }
    return rawListings.map((l) => {
      const straight = haversineKm(l.lat, l.lng, workplace.lat, workplace.lng);
      return {
        ...l,
        workStraightKm: Math.round(straight * 10) / 10,
        workDistanceKm: estimateRoadKm(straight),
      };
    });
  }, [rawListings, workplace]);

  const favSet = useMemo(() => new Set(favorites), [favorites]);

  // Apply all filters + sorting
  const filteredListings = useMemo(() => {
    const q = filters.searchText.trim().toLowerCase();

    const list = enrichedListings.filter((apt) => {
      if (activeView === 'favorites' && !favSet.has(apt.id)) return false;
      if (!filters.providers[apt.provider]) return false;

      // Default ON: hide unverified classifieds / private unscreened ads
      if (filters.verifiedOnly && apt.verificationTier === 'screened_classified') {
        return false;
      }

      if (q) {
        const hay = `${apt.title} ${apt.address} ${apt.neighborhood} ${apt.city} ${apt.state} ${apt.description} ${apt.amenities.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (filters.maxPriceEur < 10000 && apt.priceEurMin > filters.maxPriceEur) return false;

      if (filters.minBeds >= 0) {
        const maxB = Math.max(apt.bedroomsMin, apt.bedroomsMax);
        if (maxB < filters.minBeds) return false;
      }

      if (filters.minSqm > 0) {
        const area = apt.sqmMax ?? apt.sqmMin;
        if (area === null || area < filters.minSqm) return false;
      }

      if (workplace && filters.maxWorkKm > 0) {
        if (apt.workDistanceKm === null || apt.workDistanceKm === undefined) return false;
        if (apt.workDistanceKm > filters.maxWorkKm) return false;
      }

      if (filters.maxSupermarketKm > 0) {
        if (apt.supermarketDistanceKm === null || apt.supermarketDistanceKm > filters.maxSupermarketKm) {
          return false;
        }
      }

      if (showCostco && filters.maxCostcoKm > 0) {
        if (apt.costcoDistanceKm === null || apt.costcoDistanceKm > filters.maxCostcoKm) return false;
      }

      if (filters.familyFriendlyOnly) {
        if (apt.familyScore < 50 || Math.max(apt.bedroomsMin, apt.bedroomsMax) < 2) return false;
      }

      if (filters.minFamilyScore > 0 && apt.familyScore < filters.minFamilyScore) return false;

      const am = filters.amenities;
      if (am.inUnitLaundry && !apt.inUnitLaundry) return false;
      if (am.parking && !apt.parkingAvailable) return false;
      if (am.dishwasher && !apt.dishwasher) return false;
      if (am.airConditioning && !apt.airConditioning) return false;
      if (am.outdoorSpace && !apt.outdoorSpace) return false;
      if (am.petsAllowed && apt.petsAllowed !== true) return false;
      if (am.noBrokerFee && apt.noBrokerFee !== true) return false;
      if (am.smokeFree && !apt.smokeFree) return false;

      return true;
    });

    list.sort((a, b) => {
      switch (filters.sortBy) {
        case 'price_asc':
          return a.priceEurMin - b.priceEurMin;
        case 'price_desc':
          return b.priceEurMin - a.priceEurMin;
        case 'sqm_desc':
          return (b.sqmMax ?? b.sqmMin ?? -1) - (a.sqmMax ?? a.sqmMin ?? -1);
        case 'work_asc':
          return (a.workDistanceKm ?? 9999) - (b.workDistanceKm ?? 9999);
        case 'supermarket_asc':
          return (a.supermarketDistanceKm ?? 9999) - (b.supermarketDistanceKm ?? 9999);
        case 'costco_asc':
          return (a.costcoDistanceKm ?? 9999) - (b.costcoDistanceKm ?? 9999);
        case 'newest':
          return (b.listedAt ?? 0) - (a.listedAt ?? 0);
        case 'family':
        default: {
          const diff = b.familyScore - a.familyScore;
          if (diff !== 0) return diff;
          return b.images.length - a.images.length;
        }
      }
    });

    return list;
  }, [enrichedListings, filters, workplace, activeView, favSet, showCostco]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [filters, activeView]);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      window.apartmos?.saveUserState({ favorites: next });
      return next;
    });
  }, []);

  const handleToggleCompare = useCallback((id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }, []);

  const handleSelectWorkplace = useCallback((wp: GeoPoint | null) => {
    setWorkplace(wp);
    window.apartmos?.saveUserState({ workplace: wp });
    if (!wp) {
      setFilters((f) => ({ ...f, maxWorkKm: 0 }));
    }
  }, []);

  const handleToggleFamilyPreset = useCallback(() => {
    setFilters((prev) => {
      const nextActive = !prev.familyFriendlyOnly;
      return {
        ...prev,
        familyFriendlyOnly: nextActive,
        minBeds: nextActive ? Math.max(2, prev.minBeds) : -1,
        minFamilyScore: nextActive ? Math.max(55, prev.minFamilyScore) : 0,
        sortBy: nextActive ? 'family' : prev.sortBy,
      };
    });
  }, []);

  const handleToggleVerifiedOnly = useCallback(() => {
    setFilters((prev) => {
      const next = !prev.verifiedOnly;
      window.apartmos?.saveUserState({ verifiedOnly: next });
      return { ...prev, verifiedOnly: next };
    });
  }, []);

  const handleChangeNote = useCallback((id: string, value: string) => {
    setNotes((prev) => {
      const next = { ...prev, [id]: value };
      window.apartmos?.saveUserState({ notes: next });
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      window.apartmos?.saveUserState({ theme: next });
      return next;
    });
  }, []);

  const handleToggleShowCostco = useCallback(() => {
    setShowCostco((prev) => {
      const next = !prev;
      window.apartmos?.saveUserState({ showCostco: next });
      if (!next) {
        setFilters((f) => ({
          ...f,
          maxCostcoKm: 0,
          sortBy: f.sortBy === 'costco_asc' ? 'family' : f.sortBy,
        }));
      }
      return next;
    });
  }, []);

  const handleToggleSupermarketsOnMap = useCallback(() => {
    setShowSupermarketsOnMap((prev) => {
      const next = !prev;
      window.apartmos?.saveUserState({ showSupermarketsOnMap: next });
      return next;
    });
  }, []);

  const handleSaveApiKey = useCallback(
    (newKey: string) => {
      setRentCastApiKey(newKey);
      window.apartmos?.saveUserState({ rentCastApiKey: newKey });
      runSearch(undefined, undefined, newKey);
    },
    [runSearch]
  );

  const comparedListings = useMemo(
    () =>
      compareIds
        .map((id) => enrichedListings.find((l) => l.id === id))
        .filter((x): x is ApartmentListing => !!x),
    [compareIds, enrichedListings]
  );

  const activeSelectedListing = useMemo(() => {
    if (!selectedListing) return null;
    return enrichedListings.find((l) => l.id === selectedListing.id) || selectedListing;
  }, [selectedListing, enrichedListings]);

  const visibleListings = filteredListings.slice(0, visibleLimit);
  const regionBadge = region === 'europe' ? `EUROPA · ${countryCode}` : `USA · ${cityCenter.stateCode || 'US'}`;

  return (
    <div
      className={`h-screen w-screen flex flex-col overflow-hidden ${
        theme === 'dark' ? 'apartmos-bg-dark text-slate-100' : 'apartmos-bg-light text-slate-900'
      }`}
    >
      {/* Custom Frameless Windows Title Bar */}
      <TitleBar
        activeView={activeView}
        onChangeView={setActiveView}
        totalFiltered={filteredListings.length}
        totalLoaded={rawListings.length}
        favoritesCount={favorites.length}
        compareCount={comparedListings.length}
        onOpenCompare={() => setCompareOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onRefresh={() => runSearch()}
        isLoading={isLoading}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        providerStatuses={providerStatuses}
        regionBadge={regionBadge}
      />

      {/* Global USA & Europe City + Optional Workplace + Family + Anti-Fake Search Bar */}
      <SearchBar
        city={city}
        onCityChange={setCity}
        includeMetroSuburbs={includeMetroSuburbs}
        onToggleSuburbs={() => setIncludeMetroSuburbs((s) => !s)}
        onRunSearch={(c, s) => runSearch(c, s)}
        isLoading={isLoading}
        workplace={workplace}
        onSelectWorkplace={handleSelectWorkplace}
        cityCenter={cityCenter}
        familyFriendlyOnly={filters.familyFriendlyOnly}
        onToggleFamilyPreset={handleToggleFamilyPreset}
        verifiedOnly={filters.verifiedOnly}
        onToggleVerifiedOnly={handleToggleVerifiedOnly}
        blockedFakeCount={blockedFakeCount}
        showSidebar={showSidebar}
        onToggleSidebar={() => setShowSidebar((v) => !v)}
        showSupermarketsOnMap={showSupermarketsOnMap}
        onToggleSupermarketsOnMap={handleToggleSupermarketsOnMap}
        supermarketCount={supermarkets.filter((s) => !s.isCostco).length}
        showCostco={showCostco}
        onToggleShowCostco={handleToggleShowCostco}
        costcoCount={costcos.length}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Filter Sidebar */}
        {showSidebar && (
          <FilterSidebar
            filters={filters}
            onChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
            onReset={() => setFilters({ ...DEFAULT_FILTERS, verifiedOnly: true })}
            workplace={workplace}
            primaryCurrency={primaryCurrency}
            fxRatesToEur={fxRatesToEur}
            providerStatuses={providerStatuses}
            blockedFakeCount={blockedFakeCount}
            showCostco={showCostco}
            onToggleShowCostco={handleToggleShowCostco}
            onToggleVerifiedOnly={handleToggleVerifiedOnly}
            totalFiltered={filteredListings.length}
            totalLoaded={rawListings.length}
          />
        )}

        {/* Content Area */}
        {activeView === 'map' ? (
          <div className="flex-1 min-w-0 h-full relative isolate z-0 overflow-hidden">
            <MapView
              listings={filteredListings}
              cityCenter={cityCenter}
              workplace={workplace}
              costcos={costcos}
              supermarkets={supermarkets}
              showCostco={showCostco}
              showSupermarketsOnMap={showSupermarketsOnMap}
              favorites={favSet}
              hoveredId={hoveredId}
              maxWorkKm={filters.maxWorkKm}
              theme={theme}
              onSelectListing={setSelectedListing}
              onHoverListing={setHoveredId}
            />
          </div>
        ) : (
          <div className="flex-1 flex min-w-0 h-full overflow-hidden">
            {/* Listings Grid Pane */}
            <main className="flex-1 min-w-0 h-full overflow-y-auto px-4 py-3.5">
              {/* Sub-header */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                    {activeView === 'favorites' ? (
                      <>
                        <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
                        Gespeicherte Favoriten
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-teal-400" />
                        {filteredListings.length} Wohnungen in {cityCenter.label}
                      </>
                    )}
                  </h1>

                  {filters.verifiedOnly && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-teal-500/15 text-teal-600 dark:text-teal-300 border border-teal-400/30">
                      <ShieldCheck className="w-3 h-3" />
                      Nur Verifizierte
                    </span>
                  )}

                  {workplace && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-400/30">
                      <Briefcase className="w-3 h-3" />
                      Arbeit: {workplace.label}
                    </span>
                  )}

                  {filters.familyFriendlyOnly && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-400/30">
                      <Baby className="w-3 h-3" />
                      Familien-Filter aktiv
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Sort Selector */}
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs">
                    <ArrowUpDown className="w-3.5 h-3.5 text-teal-400" />
                    <select
                      value={filters.sortBy}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          sortBy: e.target.value as FilterState['sortBy'],
                        }))
                      }
                      className="bg-transparent font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                    >
                      <option value="family" className="bg-slate-900 text-white">
                        Beste für Familien
                      </option>
                      <option value="price_asc" className="bg-slate-900 text-white">
                        Preis: Günstigste zuerst
                      </option>
                      <option value="price_desc" className="bg-slate-900 text-white">
                        Preis: Höchste zuerst
                      </option>
                      <option value="sqm_desc" className="bg-slate-900 text-white">
                        Größte Wohnfläche (m²)
                      </option>
                      {workplace && (
                        <option value="work_asc" className="bg-slate-900 text-white">
                          Nächste zur Arbeit (km)
                        </option>
                      )}
                      <option value="supermarket_asc" className="bg-slate-900 text-white">
                        Nächste zum Supermarkt (km)
                      </option>
                      {showCostco && (
                        <option value="costco_asc" className="bg-slate-900 text-white">
                          Nächste zu Costco (km)
                        </option>
                      )}
                      <option value="newest" className="bg-slate-900 text-white">
                        Neueste zuerst
                      </option>
                    </select>
                  </div>

                  {/* Toggle Split Map */}
                  <button
                    type="button"
                    onClick={() => setShowSplitMap((v) => !v)}
                    className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      showSplitMap
                        ? 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-400/40'
                        : 'bg-white/80 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    Karte
                  </button>
                </div>
              </div>

              {/* Loading State */}
              {isLoading && rawListings.length === 0 ? (
                <div className="h-[68vh] flex flex-col items-center justify-center gap-4 text-center">
                  <div className="relative">
                    <img
                      src="./apartmos-icon.png"
                      alt="Apartmos"
                      className="w-16 h-16 rounded-2xl shadow-2xl animate-pulse"
                    />
                    <Loader2 className="w-6 h-6 text-teal-400 animate-spin absolute -bottom-2 -right-2 bg-slate-950 rounded-full p-0.5" />
                  </div>
                  <div>
                    <div className="font-display font-bold text-base text-slate-900 dark:text-white">
                      Durchsuche verifizierte Wohnungsanbieter…
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {progressText}
                    </div>
                  </div>
                </div>
              ) : filteredListings.length === 0 ? (
                <div className="h-[60vh] flex flex-col items-center justify-center gap-3 text-center px-6">
                  <Building2 className="w-12 h-12 text-slate-500/60" />
                  <h3 className="font-display font-bold text-base text-slate-800 dark:text-slate-200">
                    {activeView === 'favorites'
                      ? 'Noch keine Favoriten gespeichert'
                      : 'Keine Wohnungen passen zu den aktuellen Filtern'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                    {activeView === 'favorites'
                      ? 'Klicke auf das Herz-Symbol bei jeder Wohnung, die dir und deiner Frau gefällt.'
                      : 'Versuche z. B. die Mindestgröße (m²) oder den Preis-/Distanz-Filter etwas lockerer einzustellen.'}
                  </p>
                  {activeView !== 'favorites' && (
                    <button
                      type="button"
                      onClick={() => setFilters({ ...DEFAULT_FILTERS, verifiedOnly: filters.verifiedOnly })}
                      className="mt-1 px-4 py-2 rounded-xl text-xs font-bold bg-teal-500 text-slate-950 hover:brightness-110"
                    >
                      Filter zurücksetzen
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {isLoading && (
                    <div className="mb-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-teal-500/12 border border-teal-400/30 text-xs font-medium text-teal-600 dark:text-teal-300">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {progressText}
                    </div>
                  )}

                  <div
                    className={`grid gap-4 ${
                      showSplitMap
                        ? 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-3'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
                    }`}
                  >
                    {visibleListings.map((apt) => (
                      <ApartmentCard
                        key={apt.id}
                        listing={apt}
                        fxRatesToEur={fxRatesToEur}
                        isFavorite={favSet.has(apt.id)}
                        isCompared={compareIds.includes(apt.id)}
                        isHovered={hoveredId === apt.id}
                        hasWorkplace={!!workplace}
                        showCostco={showCostco}
                        onSelect={() => setSelectedListing(apt)}
                        onToggleFavorite={(e) => {
                          e.stopPropagation();
                          handleToggleFavorite(apt.id);
                        }}
                        onToggleCompare={(e) => {
                          e.stopPropagation();
                          handleToggleCompare(apt.id);
                        }}
                        onMouseEnter={() => setHoveredId(apt.id)}
                        onMouseLeave={() => setHoveredId(null)}
                      />
                    ))}
                  </div>

                  {visibleLimit < filteredListings.length && (
                    <div className="flex justify-center pt-6 pb-8">
                      <button
                        type="button"
                        onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                        className="px-6 py-2.5 rounded-xl text-xs font-bold bg-slate-200/80 dark:bg-slate-800/90 hover:bg-teal-500 hover:text-slate-950 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 transition-all"
                      >
                        Mehr laden ({filteredListings.length - visibleLimit} weitere Wohnungen)
                      </button>
                    </div>
                  )}
                </>
              )}
            </main>

            {/* Right Split Interactive Map */}
            {showSplitMap && (
              <div className="hidden xl:block relative isolate z-0 w-[40%] max-w-[560px] min-w-[360px] h-full border-l border-slate-200/80 dark:border-slate-800/80 overflow-hidden">
                <MapView
                  listings={filteredListings}
                  cityCenter={cityCenter}
                  workplace={workplace}
                  costcos={costcos}
                  supermarkets={supermarkets}
                  showCostco={showCostco}
                  showSupermarketsOnMap={showSupermarketsOnMap}
                  favorites={favSet}
                  hoveredId={hoveredId}
                  maxWorkKm={filters.maxWorkKm}
                  theme={theme}
                  onSelectListing={setSelectedListing}
                  onHoverListing={setHoveredId}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {activeSelectedListing && (
        <ApartmentDetailModal
          listing={activeSelectedListing}
          workplace={workplace}
          fxRatesToEur={fxRatesToEur}
          showCostco={showCostco}
          onToggleShowCostco={handleToggleShowCostco}
          isFavorite={favSet.has(activeSelectedListing.id)}
          isCompared={compareIds.includes(activeSelectedListing.id)}
          note={notes[activeSelectedListing.id] || ''}
          theme={theme}
          onClose={() => setSelectedListing(null)}
          onToggleFavorite={() => handleToggleFavorite(activeSelectedListing.id)}
          onToggleCompare={() => handleToggleCompare(activeSelectedListing.id)}
          onChangeNote={(val) => handleChangeNote(activeSelectedListing.id, val)}
        />
      )}

      {compareOpen && (
        <CompareModal
          listings={comparedListings}
          fxRatesToEur={fxRatesToEur}
          hasWorkplace={!!workplace}
          showCostco={showCostco}
          onRemove={(id) => setCompareIds((p) => p.filter((x) => x !== id))}
          onClear={() => setCompareIds([])}
          onSelect={(apt) => setSelectedListing(apt)}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          rentCastApiKey={rentCastApiKey}
          usdToEurRate={usdToEurRate}
          onSaveKey={handleSaveApiKey}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
