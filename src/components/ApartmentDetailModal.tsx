import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Baby,
  Bath,
  BedDouble,
  Briefcase,
  Building2,
  Calendar,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  DollarSign,
  ExternalLink,
  Gift,
  Globe,
  GraduationCap,
  Heart,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  PawPrint,
  Phone,
  Receipt,
  Ruler,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  StickyNote,
  Train,
  Trees,
  X,
} from 'lucide-react';
import {
  ApartmentDetailsEnrichment,
  ApartmentListing,
  FloorPlanUnit,
  GeoPoint,
  NearbyPOI,
  PoiCategory,
} from '../../shared/types';
import {
  formatBaths,
  formatBeds,
  formatEurFromCurrency,
  formatKm,
  formatMoney,
  formatPriceRange,
  formatRelativeDate,
  formatSqft,
  formatSqm,
  getFamilyScoreMeta,
} from '../utils/format';
import {
  enable3DBuildingsLayer,
  ensureMapLibreWorker,
  LngLatBounds,
  MapLibreMap,
  Marker,
  OPENFREEMAP_STYLES,
} from '../map/apartmosMapEngine';

interface ApartmentDetailModalProps {
  listing: ApartmentListing;
  workplace: GeoPoint | null;
  fxRatesToEur: Record<string, number>;
  showCostco: boolean;
  onToggleShowCostco: () => void;
  isFavorite: boolean;
  isCompared: boolean;
  note: string;
  theme: 'dark' | 'light';
  onClose: () => void;
  onToggleFavorite: () => void;
  onToggleCompare: () => void;
  onChangeNote: (val: string) => void;
}

const POI_META: Record<
  PoiCategory,
  { label: string; color: string; icon: React.ComponentType<{ className?: string }> }
> = {
  playground: { label: 'Spielplätze', color: 'text-emerald-400', icon: Baby },
  park: { label: 'Parks & Grünflächen', color: 'text-green-400', icon: Trees },
  school: { label: 'Schulen', color: 'text-sky-400', icon: GraduationCap },
  kindergarten: { label: 'Kitas / Preschools', color: 'text-amber-400', icon: Baby },
  supermarket: { label: 'Supermärkte', color: 'text-rose-400', icon: ShoppingCart },
  transit: { label: 'ÖPNV / T-Stationen', color: 'text-indigo-400', icon: Train },
};

function formatUnitBaths(u: FloorPlanUnit): string {
  if (u.baths === null || u.baths === undefined) return '–';
  const total = u.baths + (u.halfBaths ? u.halfBaths * 0.5 : 0);
  return `${String(total).replace('.', ',')} ${total === 1 ? 'Bad' : 'Bäder'}`;
}

export const ApartmentDetailModal: React.FC<ApartmentDetailModalProps> = ({
  listing,
  workplace,
  fxRatesToEur,
  showCostco,
  onToggleShowCostco,
  isFavorite,
  isCompared,
  note,
  theme,
  onClose,
  onToggleFavorite,
  onToggleCompare,
  onChangeNote,
}) => {
  const [imgIdx, setImgIdx] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [lightboxGallery, setLightboxGallery] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [details, setDetails] = useState<ApartmentDetailsEnrichment | null>(null);
  const [unitBedFilter, setUnitBedFilter] = useState<number>(-1);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [expandedUnitIdx, setExpandedUnitIdx] = useState<number | null>(null);

  const miniMapRef = useRef<HTMLDivElement>(null);
  const maplibreMiniRef = useRef<MapLibreMap | null>(null);

  const allImages = details?.extraImages?.length
    ? [...new Set([...details.extraImages, ...listing.images])]
    : listing.images;

  const allUnits = useMemo(
    () => (details?.units?.length ? details.units : listing.units || []),
    [details?.units, listing.units]
  );

  const activeUnitsCount = useMemo(
    () => allUnits.filter((u) => !u.isWaitlist && u.price > 0).length,
    [allUnits]
  );

  const waitlistCount = useMemo(
    () => allUnits.filter((u) => u.isWaitlist || u.price <= 0).length,
    [allUnits]
  );

  const availableBedTabs = useMemo(() => {
    const beds = new Set<number>();
    for (const u of allUnits) {
      if (!showWaitlist && activeUnitsCount > 0 && (u.isWaitlist || u.price <= 0)) continue;
      beds.add(Math.min(3, u.beds));
    }
    return [...beds].sort((a, b) => a - b);
  }, [allUnits, showWaitlist, activeUnitsCount]);

  const filteredUnits = useMemo(() => {
    return allUnits.filter((u) => {
      if (!showWaitlist && activeUnitsCount > 0 && (u.isWaitlist || u.price <= 0)) return false;
      if (unitBedFilter >= 0) {
        if (unitBedFilter === 3) return u.beds >= 3;
        return u.beds === unitBedFilter;
      }
      return true;
    });
  }, [allUnits, showWaitlist, activeUnitsCount, unitBedFilter]);

  // Fetch live OSRM routes, Zumper per-unit floorplans/fees/building details, Craigslist detail, & Overpass family POIs
  useEffect(() => {
    let active = true;
    setLoadingDetails(true);
    setDetails(null);
    setImgIdx(0);
    setUnitBedFilter(-1);
    setExpandedUnitIdx(null);
    window.apartmos
      .getApartmentDetails({ listing, workplace })
      .then((res) => {
        if (active) setDetails(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDetails(false);
      });
    return () => {
      active = false;
    };
  }, [listing.id, workplace?.lat, workplace?.lng]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImage) setLightboxImage(null);
        else if (lightboxGallery) setLightboxGallery(false);
        else onClose();
      } else if (lightboxGallery && e.key === 'ArrowRight' && allImages.length > 1) {
        setImgIdx((p) => (p + 1) % allImages.length);
      } else if (lightboxGallery && e.key === 'ArrowLeft' && allImages.length > 1) {
        setImgIdx((p) => (p - 1 + allImages.length) % allImages.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage, lightboxGallery, allImages.length, onClose]);

  // OpenFreeMap + MapLibre GL 3D Route Mini-Map (ZERO API KEY!)
  useEffect(() => {
    if (!miniMapRef.current) return;
    ensureMapLibreWorker();

    if (maplibreMiniRef.current) {
      maplibreMiniRef.current.remove();
      maplibreMiniRef.current = null;
    }

    const map = new MapLibreMap({
      container: miniMapRef.current,
      style: OPENFREEMAP_STYLES[theme],
      center: [listing.lng, listing.lat],
      zoom: 13,
      pitch: 28,
      attributionControl: false,
    });
    maplibreMiniRef.current = map;

    const markers: Marker[] = [];
    const bounds = new LngLatBounds([listing.lng, listing.lat], [listing.lng, listing.lat]);

    // Apartment Pin
    const aptEl = document.createElement('div');
    aptEl.className = 'apartmos-price-pin is-hovered';
    aptEl.textContent = '🏠 Wohnung';
    markers.push(
      new Marker({ element: aptEl, anchor: 'center' })
        .setLngLat([listing.lng, listing.lat])
        .addTo(map)
    );

    // Nearby Supermarkets on Mini-Map (top 4 closest)
    for (const sm of (listing.nearbySupermarkets || []).slice(0, 4)) {
      bounds.extend([sm.lng, sm.lat]);
      const smEl = document.createElement('div');
      smEl.className = 'apartmos-market-pin';
      smEl.textContent = `🛒 ${sm.brand.slice(0, 14)}`;
      markers.push(
        new Marker({ element: smEl, anchor: 'center' }).setLngLat([sm.lng, sm.lat]).addTo(map)
      );
    }

    if (showCostco && listing.nearestCostco) {
      const c = listing.nearestCostco;
      bounds.extend([c.lng, c.lat]);
      const cEl = document.createElement('div');
      cEl.className = 'apartmos-costco-pin';
      cEl.textContent = `🛒 ${c.name}`;
      markers.push(
        new Marker({ element: cEl, anchor: 'center' }).setLngLat([c.lng, c.lat]).addTo(map)
      );
    }

    if (workplace) {
      bounds.extend([workplace.lng, workplace.lat]);
      const wEl = document.createElement('div');
      wEl.className = 'apartmos-work-pin';
      wEl.textContent = '💼 Arbeit';
      markers.push(
        new Marker({ element: wEl, anchor: 'center' })
          .setLngLat([workplace.lng, workplace.lat])
          .addTo(map)
      );
    }

    map.on('style.load', () => {
      enable3DBuildingsLayer(map, theme);

      if (showCostco && details?.costcoRoute?.geometry?.length) {
        const coords = details.costcoRoute.geometry.map(([lat, lng]) => [lng, lat]);
        map.addSource('costco-route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: coords },
          },
        });
        map.addLayer({
          id: 'costco-route-line',
          type: 'line',
          source: 'costco-route',
          paint: {
            'line-color': '#fb7185',
            'line-width': 3.5,
            'line-opacity': 0.9,
            ...(details.costcoRoute.isExact ? {} : { 'line-dasharray': [3, 3] }),
          },
        });
      }

      if (details?.workRoute?.geometry?.length) {
        const coords = details.workRoute.geometry.map(([lat, lng]) => [lng, lat]);
        map.addSource('work-route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: coords },
          },
        });
        map.addLayer({
          id: 'work-route-line',
          type: 'line',
          source: 'work-route',
          paint: {
            'line-color': '#fbbf24',
            'line-width': 4,
            'line-opacity': 0.95,
            ...(details.workRoute.isExact ? {} : { 'line-dasharray': [3, 3] }),
          },
        });
      }

      if (workplace || (showCostco && listing.nearestCostco) || (listing.nearbySupermarkets?.length || 0) > 0) {
        map.fitBounds(bounds, { padding: 42, maxZoom: 14.5, duration: 0 });
      }
    });

    return () => {
      markers.forEach((m) => m.remove());
      map.remove();
      maplibreMiniRef.current = null;
    };
  }, [listing.id, details?.workRoute, details?.costcoRoute, workplace, theme, showCostco]);

  const famMeta = getFamilyScoreMeta(listing.familyScore);
  const fullAddress = `${listing.address}, ${listing.city}, ${listing.state}${listing.zipCode ? ` ${listing.zipCode}` : ''}`;

  const copyAddress = () => {
    navigator.clipboard.writeText(fullAddress).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const workKmDisplay = details?.workRoute?.distanceKm ?? listing.workDistanceKm ?? null;
  const workMinDisplay = details?.workRoute?.durationMin ?? null;
  const costcoKmDisplay = details?.costcoRoute?.distanceKm ?? listing.costcoDistanceKm ?? null;
  const costcoMinDisplay = details?.costcoRoute?.durationMin ?? null;

  const groupedPois = (details?.nearbyPois || []).reduce<Partial<Record<PoiCategory, NearbyPOI[]>>>(
    (acc, poi) => {
      acc[poi.type] = [...(acc[poi.type] || []), poi];
      return acc;
    },
    {}
  );

  const meta = details?.buildingMeta;
  const fees = details?.fees || [];
  const petPolicy = details?.petPolicy || [];
  const amenityGroups = details?.amenityGroups;
  const hasAmenityGroups = amenityGroups && Object.keys(amenityGroups).length > 0;

  return (
    <>
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1220px] max-h-[92vh] flex flex-col rounded-3xl overflow-hidden bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-700/80 shadow-2xl"
      >
        {/* Top Modal Bar */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0D162C]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-teal-500/20 text-teal-600 dark:text-teal-300 border border-teal-400/35">
                {listing.providerLabel}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-400/35">
                <ShieldCheck className="w-3.5 h-3.5" />
                {listing.verificationLabel}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border ${famMeta.badgeClass}`}
              >
                <Baby className="w-3.5 h-3.5" />
                Familien-Score {listing.familyScore}/100 · {famMeta.label}
              </span>
              {listing.noBrokerFee && (
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-400/30">
                  Ohne Maklergebühr
                </span>
              )}
              <span className="text-[11px] text-slate-400">
                Aktualisiert: {formatRelativeDate(listing.listedAt)}
              </span>
            </div>
            <h2 className="font-display font-extrabold text-lg sm:text-xl text-slate-900 dark:text-white truncate mt-1">
              {listing.title}
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span className="truncate">{fullAddress}</span>
              <button
                type="button"
                onClick={copyAddress}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[10px] font-semibold hover:text-teal-400 transition-colors"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Kopiert' : 'Kopieren'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleCompare}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                isCompared
                  ? 'bg-indigo-500 text-white border-indigo-400'
                  : 'bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              Vergleichen
            </button>
            <button
              type="button"
              onClick={onToggleFavorite}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                isFavorite
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-400'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
              Favorit
            </button>
            <button
              type="button"
              onClick={() => window.apartmos.openExternal(listing.url)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-teal-400 to-sky-400 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Original-Anzeige
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Gallery + KPI Bento Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Photo Gallery */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 group">
                {allImages.length > 0 ? (
                  <img
                    src={allImages[imgIdx % allImages.length]}
                    alt={listing.title}
                    onClick={() => setLightboxGallery(true)}
                    className="w-full h-full object-cover cursor-zoom-in"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 gap-2">
                    <Building2 className="w-12 h-12 text-teal-400/40" />
                    <span className="text-xs">Keine Fotos vom Anbieter hinterlegt</span>
                  </div>
                )}

                {allImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setImgIdx((p) => (p - 1 + allImages.length) % allImages.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/70 hover:bg-slate-900 text-white backdrop-blur-md transition-all"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setImgIdx((p) => (p + 1) % allImages.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/70 hover:bg-slate-900 text-white backdrop-blur-md transition-all"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}

                {allImages.length > 0 && (
                  <div className="absolute bottom-3 right-3 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-slate-950/75 text-xs font-bold text-white backdrop-blur-md">
                      {(imgIdx % allImages.length) + 1} / {allImages.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLightboxGallery(true)}
                      className="p-1.5 rounded-full bg-slate-950/75 hover:bg-teal-500 hover:text-slate-950 text-white backdrop-blur-md transition-colors"
                      title="Vollbild-Galerie"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Thumbnail Strip */}
              {allImages.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {allImages.map((src, i) => (
                    <button
                      key={`${src}-${i}`}
                      type="button"
                      onClick={() => setImgIdx(i)}
                      className={`relative shrink-0 w-20 h-14 rounded-xl overflow-hidden border-2 transition-all ${
                        i === imgIdx % allImages.length
                          ? 'border-teal-400 ring-2 ring-teal-400/30 scale-[1.02]'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right KPI + Live Routes + OpenFreeMap 3D Mini-Map Column */}
            <div className="lg:col-span-5 flex flex-col gap-3.5">
              {/* Price & Core Specs */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 dark:from-[#121D36] dark:to-[#0E172B] border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Monatsmiete {allUnits.length > 1 ? '(Gesamtspanne im Gebäude)' : ''}
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {formatPriceRange(listing)}
                      <span className="text-xs font-medium text-slate-400"> / Monat</span>
                    </div>
                  </div>
                  {listing.currency !== 'EUR' && (
                    <div className="text-right">
                      <div className="text-sm font-bold text-teal-600 dark:text-teal-300">
                        ab {formatEurFromCurrency(listing.priceMin, listing.currency, fxRatesToEur)}
                      </div>
                      <div className="text-[10px] text-slate-400">ca. EUR-Wert</div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 font-semibold">
                      <Ruler className="w-3 h-3 text-teal-400" />
                      Fläche
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {formatSqm(listing.sqmMin, listing.sqmMax)}
                    </div>
                    {listing.sqftMin && (
                      <div className="text-[10px] text-slate-400">
                        {formatSqft(listing.sqftMin, listing.sqftMax)}
                      </div>
                    )}
                  </div>
                  <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 font-semibold">
                      <BedDouble className="w-3 h-3 text-sky-400" />
                      Zimmer
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {formatBeds(listing.bedroomsMin, listing.bedroomsMax)}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 font-semibold">
                      <Bath className="w-3 h-3 text-indigo-400" />
                      Bäder
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {formatBaths(listing.bathroomsMin, listing.bathroomsMax)}
                    </div>
                  </div>
                </div>

                {(listing.availableDate || listing.phone || meta?.phone) && (
                  <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-600 dark:text-slate-300">
                    {listing.availableDate && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-teal-400" />
                        Verfügbar ab: <b>{listing.availableDate}</b>
                      </span>
                    )}
                    {(meta?.phone || listing.phone) && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-sky-400" />
                        {meta?.phone || listing.phone}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Live Distance Cards: Work + All Nearby Supermarkets (+ Optional Costco) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                      <Briefcase className="w-3.5 h-3.5" />
                      Arbeitsstelle
                    </span>
                    {loadingDetails && workplace && (
                      <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                    )}
                  </div>
                  {workplace ? (
                    <>
                      <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                        {formatKm(workKmDisplay)}
                        {workMinDisplay && (
                          <span className="text-xs font-semibold text-amber-600 dark:text-amber-300 ml-1.5">
                            · ~{workMinDisplay} Min.
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        <Car className="w-3 h-3 inline mr-1" />
                        {workplace.label}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                      Oben in der Suchleiste Arbeitsstelle eingeben für exakte km & Fahrzeit.
                    </div>
                  )}
                </div>

                {/* All Nearby Supermarkets Card (with optional Costco toggle) */}
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Supermärkte ({listing.nearbySupermarkets?.length || 0})
                      </span>
                      <button
                        type="button"
                        onClick={onToggleShowCostco}
                        className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold border transition-colors ${
                          showCostco
                            ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                            : 'bg-slate-900/40 text-slate-400 border-slate-700 hover:text-rose-300'
                        }`}
                        title="Optional: Costco-Distanz & Route ein-/ausblenden"
                      >
                        {showCostco ? 'Costco AN' : '+ Costco'}
                      </button>
                    </div>
                    {listing.nearbySupermarkets && listing.nearbySupermarkets.length > 0 ? (
                      <ul className="mt-1.5 space-y-1">
                        {listing.nearbySupermarkets.slice(0, 4).map((sm) => (
                          <li
                            key={sm.id}
                            className="flex items-center justify-between gap-2 text-[11px]"
                            title={sm.address}
                          >
                            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                              {sm.name}
                            </span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-300 shrink-0">
                              {formatKm(sm.distanceKm)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="text-xs text-slate-400 mt-1">Keine Supermärkte geladen.</div>
                    )}
                  </div>

                  {showCostco && listing.nearestCostco && (
                    <div className="pt-1.5 border-t border-emerald-500/20 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-rose-500 dark:text-rose-300 truncate">
                        🛒 {listing.nearestCostco.name}
                      </span>
                      <span className="font-extrabold text-rose-500 dark:text-rose-300 shrink-0">
                        {formatKm(costcoKmDisplay)}
                        {costcoMinDisplay ? ` (~${costcoMinDisplay}m)` : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* OpenFreeMap 3D Mini Route Map */}
              <div className="relative isolate z-0 h-48 w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                <div ref={miniMapRef} className="w-full h-full" />
                <div className="absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded-md bg-slate-950/75 text-[10px] font-semibold text-slate-300 backdrop-blur-sm pointer-events-none">
                  OpenFreeMap 3D · Supermärkte{workplace ? ' & Arbeitsweg' : ''}{showCostco ? ' & Costco' : ''}
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================
              INDIVIDUAL UNITS / FLOORPLANS BREAKDOWN (Genau welche Wohnung was kostet!)
              ======================================================================== */}
          <section className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-teal-500/8 via-sky-500/6 to-indigo-500/8 border border-teal-500/25 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 font-display font-extrabold text-base text-slate-900 dark:text-white">
                  <Layers className="w-4 h-4 text-teal-400" />
                  Einzelne Wohnungen & Grundrisse im Detail
                  {allUnits.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-teal-500/20 text-teal-600 dark:text-teal-300">
                      {activeUnitsCount > 0 ? `${activeUnitsCount} aktiv verfügbar` : `${allUnits.length} Grundrisse`}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Jede konkrete Wohnungs-Option einzeln mit genauem Preis, exakten m², Verfügbarkeit,
                  Grundriss-Zeichnung und inbegriffener Ausstattung.
                </p>
              </div>

              {/* Bedroom Filter Tabs for Units */}
              {allUnits.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUnitBedFilter(-1)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                      unitBedFilter === -1
                        ? 'bg-teal-500 text-slate-950 border-teal-400'
                        : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Alle ({activeUnitsCount > 0 && !showWaitlist ? activeUnitsCount : allUnits.length})
                  </button>
                  {availableBedTabs.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setUnitBedFilter(b)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                        unitBedFilter === b
                          ? 'bg-teal-500 text-slate-950 border-teal-400'
                          : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400/50'
                      }`}
                    >
                      {b === 0 ? 'Studio' : b === 3 ? '3+ Zi.' : `${b} Zi.${b === 2 ? ' ★' : ''}`}
                    </button>
                  ))}
                  {waitlistCount > 0 && activeUnitsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowWaitlist((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                        showWaitlist
                          ? 'bg-slate-700 text-white border-slate-500'
                          : 'bg-transparent text-slate-400 border-slate-700/60 hover:text-slate-200'
                      }`}
                    >
                      {showWaitlist ? 'Warteliste ausblenden' : `+ ${waitlistCount} Warteliste`}
                    </button>
                  )}
                </div>
              )}
            </div>

            {loadingDetails && allUnits.length === 0 ? (
              <div className="flex items-center gap-2.5 py-6 justify-center text-xs text-teal-400 font-medium">
                <Loader2 className="w-4 h-4 animate-spin" />
                Lade alle einzelnen Wohnungen, exakten Preise, Grundrisse & Nebenkosten live vom Anbieter…
              </div>
            ) : filteredUnits.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-white/70 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                {allUnits.length === 0
                  ? 'Dies ist eine Einzelwohnung (kein Mehrfamilien-Komplex mit mehreren Grundrissen) — der genaue Preis und die exakte Größe stehen oben im Steckbrief.'
                  : 'Keine Wohnungen für diese Zimmer-Auswahl frei — wähle oben „Alle“ oder blende die Warteliste ein.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredUnits.map((u, idx) => {
                  const isExpanded = expandedUnitIdx === idx;
                  const pricePerSqm =
                    u.price > 0 && u.sqm && u.sqm > 0 ? Math.round(u.price / u.sqm) : null;
                  const hasPriceRange = u.priceMax && u.priceMax > u.price + 10;

                  return (
                    <div
                      key={`${u.unitNumber || u.name}-${idx}`}
                      className={`rounded-2xl p-3.5 border transition-all flex flex-col gap-2.5 ${
                        u.isWaitlist || u.price <= 0
                          ? 'bg-slate-100/50 dark:bg-slate-900/45 border-slate-200/70 dark:border-slate-800/70 opacity-75'
                          : 'bg-white/95 dark:bg-[#0D162C]/95 border-slate-200 dark:border-slate-700/80 hover:border-teal-400/60 shadow-sm'
                      }`}
                    >
                      {/* Top row: Unit Name + Floorplan thumb + Exact Price */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {u.floorPlanImage && (
                            <button
                              type="button"
                              onClick={() => setLightboxImage(u.floorPlanImage!)}
                              title="2D-Grundriss groß anzeigen"
                              className="shrink-0 w-16 h-16 rounded-xl overflow-hidden bg-white border border-slate-300 dark:border-slate-700 hover:ring-2 hover:ring-teal-400 transition-all group relative"
                            >
                              <img
                                src={u.floorPlanImage}
                                alt={`Grundriss ${u.name}`}
                                className="w-full h-full object-contain p-0.5"
                                loading="lazy"
                              />
                              <span className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/45 flex items-center justify-center transition-all">
                                <Maximize2 className="w-4 h-4 text-white opacity-0 group-hover:opacity-100" />
                              </span>
                            </button>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-display font-extrabold text-sm text-slate-900 dark:text-white truncate">
                                {u.name}
                                {u.unitNumber ? ` · Einheit #${u.unitNumber}` : ''}
                              </span>
                              {u.isWaitlist || u.price <= 0 ? (
                                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/20 text-slate-400">
                                  Warteliste
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-500 dark:text-emerald-300">
                                  {u.activeUnitCount && u.activeUnitCount > 1
                                    ? `${u.activeUnitCount} frei`
                                    : 'Verfügbar'}
                                </span>
                              )}
                            </div>

                            {/* Exact Size + Beds + Baths */}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">
                              <span className="inline-flex items-center gap-1">
                                <BedDouble className="w-3.5 h-3.5 text-sky-400" />
                                {u.beds === 0 ? 'Studio' : `${u.beds} Schlafzi.`}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Bath className="w-3.5 h-3.5 text-indigo-400" />
                                {formatUnitBaths(u)}
                              </span>
                              <span className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-300">
                                <Ruler className="w-3.5 h-3.5" />
                                {u.sqm
                                  ? u.sqmMax && u.sqmMax > u.sqm
                                    ? `${u.sqm}–${u.sqmMax} m²`
                                    : `${u.sqm} m²`
                                  : 'k. A.'}
                                {u.sqft ? (
                                  <span className="text-[10.5px] font-normal text-slate-400">
                                    ({u.sqft.toLocaleString('de-DE')} ft²)
                                  </span>
                                ) : null}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Exact Unit Price */}
                        <div className="text-right shrink-0">
                          {u.price > 0 ? (
                            <>
                              <div className="text-base font-extrabold text-slate-900 dark:text-white">
                                {formatMoney(u.price, u.currency || listing.currency)}
                                {hasPriceRange ? (
                                  <span className="text-xs font-semibold text-slate-400">
                                    {' '}
                                    – {formatMoney(u.priceMax!, u.currency || listing.currency)}
                                  </span>
                                ) : null}
                              </div>
                              {(u.currency || listing.currency) !== 'EUR' && (
                                <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-300">
                                  {formatEurFromCurrency(u.price, u.currency || listing.currency, fxRatesToEur)} / Mo.
                                </div>
                              )}
                              {pricePerSqm && (
                                <div className="text-[10px] text-slate-400">
                                  {formatMoney(pricePerSqm, u.currency || listing.currency)}/m²
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="text-xs font-bold text-slate-400">Auf Anfrage</div>
                          )}
                        </div>
                      </div>

                      {/* Availability & Lease Term */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-teal-400" />
                          Frei ab: <b className="text-slate-700 dark:text-slate-200">{u.availableDate || 'Sofort / auf Anfrage'}</b>
                        </span>
                        {(u.leaseTermRange || u.leaseTermMonths) && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-sky-400" />
                            Laufzeit:{' '}
                            <b className="text-slate-700 dark:text-slate-200">
                              {u.leaseTermRange || `${u.leaseTermMonths} Monate`}
                            </b>
                          </span>
                        )}
                        {u.floorPlanImage && (
                          <button
                            type="button"
                            onClick={() => setLightboxImage(u.floorPlanImage!)}
                            className="inline-flex items-center gap-1 text-teal-500 hover:underline font-semibold"
                          >
                            <Maximize2 className="w-3 h-3" />
                            Grundriss ansehen
                          </button>
                        )}
                      </div>

                      {/* Included Amenities for THIS specific unit */}
                      {u.amenities && u.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {u.amenities.slice(0, isExpanded ? 30 : 6).map((tag) => (
                            <span
                              key={tag}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                                /utilit|heat|water|laundry|balcony|parking/i.test(tag)
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700/70'
                              }`}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Expandable per-unit description */}
                      {u.description && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setExpandedUnitIdx(isExpanded ? null : idx)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-500 dark:text-sky-400 hover:underline"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" />
                                Wohnungs-Details ausblenden
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" />
                                Details & Beschreibung zu dieser Wohnung
                              </>
                            )}
                          </button>
                          {isExpanded && (
                            <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
                              {u.description}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* ========================================================================
              TRANSPARENT COSTS, FEES, INCLUDED UTILITIES, PETS & BUILDING PROFILE
              ======================================================================== */}
          {(fees.length > 0 || petPolicy.length > 0 || meta) && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Fees, Deposits & Included Utilities */}
              <div className="lg:col-span-6 p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="flex items-center gap-2 font-display font-bold text-sm text-slate-900 dark:text-white">
                  <Receipt className="w-4 h-4 text-amber-400" />
                  Kosten, Kaution & Inklusivleistungen
                </h3>

                {/* Included Utilities Badges */}
                {meta?.utilitiesIncluded && meta.utilitiesIncluded.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/25 space-y-1.5">
                    <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300 flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      Im Mietpreis inbegriffen / Nebenkosten:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {meta.utilitiesIncluded.map((u) => (
                        <span
                          key={u}
                          className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-200"
                        >
                          {u}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Specials / Promotions */}
                {meta?.specials && meta.specials.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-500/12 border border-amber-400/30 space-y-1">
                    <div className="text-[11px] font-bold text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5" />
                      Aktuelle Angebote / Specials
                    </div>
                    {meta.specials.map((sp, i) => (
                      <div key={i} className="text-xs text-slate-700 dark:text-slate-200">
                        • {sp}
                      </div>
                    ))}
                  </div>
                )}

                {/* Deposits */}
                {(meta?.depositMin || meta?.depositMax) && (
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Kaution (Security Deposit)
                    </span>
                    <span className="font-extrabold text-amber-600 dark:text-amber-300">
                      {meta.depositMin ? formatMoney(meta.depositMin, listing.currency) : ''}
                      {meta.depositMax && meta.depositMax > (meta.depositMin || 0)
                        ? ` – ${formatMoney(meta.depositMax, listing.currency)}`
                        : ''}
                    </span>
                  </div>
                )}

                {/* Fee Rows */}
                {fees.length > 0 ? (
                  <div className="space-y-1.5">
                    {fees.map((f, i) => (
                      <div
                        key={`${f.name}-${i}`}
                        className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                            <span>{f.name}</span>
                            {f.required && (
                              <span className="px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-amber-500/15 text-amber-500">
                                Pflicht
                              </span>
                            )}
                            {f.refundable && (
                              <span className="px-1.5 py-0.2 rounded text-[9.5px] font-semibold bg-emerald-500/15 text-emerald-400">
                                {f.refundable}
                              </span>
                            )}
                          </div>
                          {f.description && (
                            <div className="text-[10.5px] text-slate-400 mt-0.5">{f.description}</div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {f.amountMin !== null
                              ? f.amountMax && f.amountMax > f.amountMin
                                ? `${formatMoney(f.amountMin, f.currency || listing.currency)} – ${formatMoney(f.amountMax, f.currency || listing.currency)}`
                                : formatMoney(f.amountMin, f.currency || listing.currency)
                              : 'Info'}
                          </div>
                          <div className="text-[10px] text-slate-400">{f.cadence}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">
                    {listing.noBrokerFee
                      ? 'Ohne Maklergebühr (No Broker Fee). Weitere optionale Gebühren direkt beim Anbieter einsehbar.'
                      : 'Keine separaten Zusatzgebühren vom Anbieter gemeldet.'}
                  </div>
                )}
              </div>

              {/* Building Profile, Pet Policy, Office Hours & Ratings */}
              <div className="lg:col-span-6 p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-800 space-y-3.5">
                <h3 className="flex items-center gap-2 font-display font-bold text-sm text-slate-900 dark:text-white">
                  <Building2 className="w-4 h-4 text-sky-400" />
                  Gebäude-Steckbrief, Haustiere & Verwaltung
                </h3>

                {/* Key Building Facts Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {meta?.yearBuilt && (
                    <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                      <div className="text-[10px] text-slate-400">Baujahr</div>
                      <div className="font-bold text-slate-800 dark:text-slate-100">
                        {meta.yearBuilt}
                        {meta.yearRemodeled ? ` (Ren. ${meta.yearRemodeled})` : ''}
                      </div>
                    </div>
                  )}
                  {meta?.floors && (
                    <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                      <div className="text-[10px] text-slate-400">Stockwerke</div>
                      <div className="font-bold text-slate-800 dark:text-slate-100">{meta.floors} Etagen</div>
                    </div>
                  )}
                  {meta?.totalUnits && (
                    <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                      <div className="text-[10px] text-slate-400">Wohneinheiten</div>
                      <div className="font-bold text-slate-800 dark:text-slate-100">{meta.totalUnits} Wohnungen</div>
                    </div>
                  )}
                  {meta?.managementCompany && (
                    <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 col-span-2">
                      <div className="text-[10px] text-slate-400">Hausverwaltung</div>
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {meta.managementCompany}
                      </div>
                    </div>
                  )}
                  {meta?.homepage && (
                    <button
                      type="button"
                      onClick={() => window.apartmos.openExternal(meta.homepage!)}
                      className="p-2.5 rounded-xl bg-teal-500/12 hover:bg-teal-500/20 border border-teal-500/30 text-left transition-colors"
                    >
                      <div className="text-[10px] text-teal-500 dark:text-teal-300 flex items-center gap-1">
                        <Globe className="w-3 h-3" /> Website
                      </div>
                      <div className="font-bold text-teal-600 dark:text-teal-200 truncate">
                        Anbieter öffnen ↗
                      </div>
                    </button>
                  )}
                </div>

                {/* Pet Policy */}
                {petPolicy.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <PawPrint className="w-3.5 h-3.5 text-teal-400" />
                      Haustier-Regeln
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {petPolicy.map((p, i) => (
                        <div
                          key={i}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border ${
                            p.allowed
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                              : 'bg-rose-500/10 text-rose-500 border-rose-500/25'
                          }`}
                        >
                          {p.type === 'cat' ? '🐱 Katzen' : p.type === 'dog' ? '🐶 Hunde' : '🐾 Haustiere'}:{' '}
                          <b>{p.allowed ? 'Erlaubt' : 'Nicht erlaubt'}</b>
                          {p.limit ? ` (max. ${p.limit})` : ''}
                          {p.maxWeightLbs
                            ? ` · max. ${Math.round(p.maxWeightLbs * 0.4536)} kg (${p.maxWeightLbs} lbs)`
                            : ''}
                          {p.notes ? ` · ${p.notes}` : ''}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Office Hours */}
                {meta?.officeHours && meta.officeHours.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-400" />
                      Büro- & Besichtigungszeiten
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {meta.officeHours.map((h) => (
                        <span
                          key={h}
                          className="px-2 py-0.5 rounded-lg text-[10.5px] bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Ratings (0-10) */}
                {meta?.ratings && meta.ratings.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-amber-400" />
                      Lage- & Gebäude-Bewertungen (Zumper Score)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {meta.ratings.map((r) => (
                        <div
                          key={r.label}
                          className="p-2 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800"
                        >
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-slate-500 dark:text-slate-400 truncate">{r.label}</span>
                            <span className="font-extrabold text-teal-500 dark:text-teal-300">
                              {r.score.toFixed(1)}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-1 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-teal-400 to-sky-400"
                              style={{ width: `${Math.min(100, r.score * 10)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Family Score Breakdown + Nearby Parks/Playgrounds/Schools */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 p-4 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display font-bold text-sm text-emerald-700 dark:text-emerald-300">
                  <Baby className="w-4 h-4" />
                  Familien-Check (Frau & Kind)
                </h3>
                <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-300">
                  {listing.familyScore} / 100
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all"
                  style={{ width: `${listing.familyScore}%` }}
                />
              </div>
              {listing.familyReasons.length > 0 ? (
                <ul className="space-y-1.5">
                  {listing.familyReasons.map((r) => (
                    <li
                      key={r}
                      className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      {r}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">
                  Eher kompakte Wohnung — für eine 3-köpfige Familie ggf. 2+ Schlafzimmer filtern.
                </p>
              )}
            </div>

            <div className="lg:col-span-7 p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display font-bold text-sm text-slate-800 dark:text-slate-100">
                  <Trees className="w-4 h-4 text-teal-400" />
                  Umgebung für Familien (Live OpenStreetMap)
                </h3>
                {loadingDetails && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-teal-400">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Suche Spielplätze, Parks & Schulen…
                  </span>
                )}
              </div>

              {!loadingDetails && (!details?.nearbyPois || details.nearbyPois.length === 0) ? (
                <p className="text-xs text-slate-400">
                  Keine Umgebungsdaten verfügbar oder Overpass kurz ausgelastet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(Object.keys(POI_META) as PoiCategory[]).map((cat) => {
                    const list = groupedPois[cat];
                    if (!list?.length) return null;
                    const pMeta = POI_META[cat];
                    const Icon = pMeta.icon;
                    return (
                      <div
                        key={cat}
                        className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-950/55 border border-slate-200/70 dark:border-slate-800/80"
                      >
                        <div className={`flex items-center gap-1.5 text-[11px] font-bold ${pMeta.color} mb-1.5`}>
                          <Icon className="w-3.5 h-3.5" />
                          {pMeta.label}
                        </div>
                        <ul className="space-y-1">
                          {list.slice(0, 3).map((p, i) => (
                            <li
                              key={`${p.name}-${i}`}
                              className="flex items-center justify-between gap-2 text-[11.5px] text-slate-700 dark:text-slate-300"
                            >
                              <span className="truncate">{p.name}</span>
                              <span className="text-[10.5px] font-bold text-slate-400 shrink-0">
                                {formatKm(p.distanceKm)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Description + Categorized Amenities + Personal Family Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-4">
              <div className="p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="font-display font-bold text-sm text-slate-800 dark:text-slate-100">
                  Ausführliche Beschreibung
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line max-h-72 overflow-y-auto pr-1">
                  {details?.fullDescription || listing.description}
                </p>
              </div>

              {hasAmenityGroups ? (
                <div className="p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="flex items-center gap-1.5 font-display font-bold text-sm text-slate-800 dark:text-slate-100">
                    <Sparkles className="w-4 h-4 text-teal-400" />
                    Komplette Ausstattung nach Kategorie
                  </h3>
                  <div className="space-y-3">
                    {Object.entries(amenityGroups).map(([groupName, tags]) => (
                      <div key={groupName} className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                          {groupName}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[...new Set(tags)].map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                (listing.amenities.length > 0 || (details?.extraAttributes?.length ?? 0) > 0) && (
                  <div className="p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <h3 className="flex items-center gap-1.5 font-display font-bold text-sm text-slate-800 dark:text-slate-100">
                      <Sparkles className="w-4 h-4 text-teal-400" />
                      Ausstattung & Merkmale
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {[...new Set([...listing.amenities, ...(details?.extraAttributes || [])])].map(
                        (tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200"
                          >
                            {tag}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Personal Notes */}
            <div className="lg:col-span-5">
              <div className="p-4 rounded-2xl bg-amber-500/8 border border-amber-400/25 space-y-2.5 h-full flex flex-col">
                <h3 className="flex items-center gap-2 font-display font-bold text-sm text-amber-700 dark:text-amber-300">
                  <StickyNote className="w-4 h-4" />
                  Eure Notizen zu dieser Wohnung
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Wird automatisch lokal gespeichert — ideal für Besichtigungstermine, Pro/Contra oder
                  Gespräche mit deiner Frau.
                </p>
                <textarea
                  value={note}
                  onChange={(e) => onChangeNote(e.target.value)}
                  placeholder="z. B. Tolle Lage nahe Spielplatz, Besichtigung anfragen, Grundriss 2B besonders schön…"
                  className="flex-1 min-h-[160px] w-full p-3 rounded-xl text-xs bg-white/90 dark:bg-slate-950/70 border border-amber-400/30 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-400 resize-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

      {/* Fullscreen Photo Gallery Lightbox (Sibling outside modal backdrop — closing NEVER closes the apartment modal!) */}
      {lightboxGallery && allImages.length > 0 && (
        <div
          className="fixed inset-0 z-[2500] bg-black/95 flex items-center justify-center p-6"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxGallery(false);
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxGallery(false);
            }}
            className="absolute top-5 right-5 flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold backdrop-blur-md transition-colors"
          >
            <X className="w-4 h-4" />
            Zurück zur Wohnung
          </button>
          {allImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setImgIdx((p) => (p - 1 + allImages.length) % allImages.length);
                }}
                className="absolute left-5 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white"
              >
                <ChevronLeft className="w-7 h-7" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setImgIdx((p) => (p + 1) % allImages.length);
                }}
                className="absolute right-5 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white"
              >
                <ChevronRight className="w-7 h-7" />
              </button>
            </>
          )}
          <img
            src={allImages[imgIdx % allImages.length]}
            alt={listing.title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] object-contain rounded-xl shadow-2xl"
          />
          <div className="absolute bottom-5 px-4 py-1.5 rounded-full bg-white/10 text-white text-xs font-bold">
            {(imgIdx % allImages.length) + 1} / {allImages.length}
          </div>
        </div>
      )}

      {/* Fullscreen 2D Floorplan Blueprint Lightbox (Sibling outside modal backdrop — closing NEVER closes the apartment modal!) */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[2500] bg-black/95 flex items-center justify-center p-6"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxImage(null);
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxImage(null);
            }}
            className="absolute top-5 right-5 flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold backdrop-blur-md transition-colors"
          >
            <X className="w-4 h-4" />
            Zurück zur Wohnung (ESC)
          </button>
          <img
            src={lightboxImage}
            alt="Grundriss"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] object-contain rounded-2xl bg-white p-3 shadow-2xl"
          />
        </div>
      )}
    </>
  );
};
