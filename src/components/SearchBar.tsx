import React, { useEffect, useRef, useState } from 'react';
import {
  Baby,
  Briefcase,
  Building2,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { GeoPoint } from '../../shared/types';
import {
  BOSTON_WORKPLACE_PRESETS,
  EUROPE_CITY_PRESETS,
  haversineKm,
  USA_CITY_PRESETS,
} from '../utils/format';

interface SearchBarProps {
  city: string;
  onCityChange: (city: string) => void;
  includeMetroSuburbs: boolean;
  onToggleSuburbs: () => void;
  onRunSearch: (cityOverride?: string, suburbsOverride?: boolean) => void;
  isLoading: boolean;
  workplace: GeoPoint | null;
  onSelectWorkplace: (wp: GeoPoint | null) => void;
  cityCenter: GeoPoint | null;
  familyFriendlyOnly: boolean;
  onToggleFamilyPreset: () => void;
  verifiedOnly: boolean;
  onToggleVerifiedOnly: () => void;
  blockedFakeCount: number;
  showSidebar: boolean;
  onToggleSidebar: () => void;
  showSupermarketsOnMap: boolean;
  onToggleSupermarketsOnMap: () => void;
  supermarketCount: number;
  showCostco: boolean;
  onToggleShowCostco: () => void;
  costcoCount: number;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  city,
  onCityChange,
  includeMetroSuburbs,
  onToggleSuburbs,
  onRunSearch,
  isLoading,
  workplace,
  onSelectWorkplace,
  cityCenter,
  familyFriendlyOnly,
  onToggleFamilyPreset,
  verifiedOnly,
  onToggleVerifiedOnly,
  blockedFakeCount,
  showSidebar,
  onToggleSidebar,
  showSupermarketsOnMap,
  onToggleSupermarketsOnMap,
  supermarketCount,
  showCostco,
  onToggleShowCostco,
  costcoCount,
}) => {
  const [cityFocused, setCityFocused] = useState(false);
  const [workQuery, setWorkQuery] = useState(workplace?.label || '');
  const [workFocused, setWorkFocused] = useState(false);
  const [workResults, setWorkResults] = useState<GeoPoint[]>([]);
  const [geocoding, setGeocoding] = useState(false);
  const workRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setWorkQuery(workplace?.label || '');
  }, [workplace]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (workRef.current && !workRef.current.contains(e.target as Node)) setWorkFocused(false);
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) setCityFocused(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (!workFocused) return;
    const trimmed = workQuery.trim();
    if (trimmed.length < 3 || trimmed === workplace?.label) {
      setWorkResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setGeocoding(true);
      try {
        const hits = await window.apartmos.geocodeAddress(trimmed, cityCenter);
        setWorkResults(hits);
      } catch {
        setWorkResults([]);
      } finally {
        setGeocoding(false);
      }
    }, 360);
    return () => clearTimeout(timer);
  }, [workQuery, workFocused, cityCenter, workplace?.label]);

  const handleWorkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = workQuery.trim();
    if (!trimmed) {
      onSelectWorkplace(null);
      setWorkFocused(false);
      return;
    }
    setGeocoding(true);
    try {
      const hits = await window.apartmos.geocodeAddress(trimmed, cityCenter);
      if (hits.length > 0) {
        onSelectWorkplace(hits[0]);
        setWorkQuery(hits[0].label);
        setWorkFocused(false);
      }
    } finally {
      setGeocoding(false);
    }
  };

  return (
    <div className="shrink-0 px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/75 dark:bg-[#0B1222]/85 backdrop-blur-xl z-30">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Filter Toggle */}
        <button
          onClick={onToggleSidebar}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
            showSidebar
              ? 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-500/35'
              : 'bg-slate-100 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:border-teal-500/40'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Filter
        </button>

        {/* City Search Input */}
        <div ref={cityRef} className="relative flex-1 min-w-[200px] max-w-[290px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setCityFocused(false);
              onRunSearch();
            }}
            className="flex items-center bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 focus-within:border-teal-400/80 focus-within:ring-2 focus-within:ring-teal-400/20 rounded-xl px-3 py-1.5 transition-all"
          >
            <MapPin className="w-4 h-4 text-teal-500 dark:text-teal-400 shrink-0 mr-2" />
            <input
              type="text"
              value={city}
              onFocus={() => setCityFocused(true)}
              onChange={(e) => onCityChange(e.target.value)}
              placeholder="Stadt in USA oder Europa (z. B. Boston, Berlin, London…)"
              className="w-full bg-transparent text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </form>

          {cityFocused && (
            <div className="absolute left-0 mt-1.5 w-[340px] max-h-[380px] overflow-y-auto p-2 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-2xl z-50 space-y-2">
              <div>
                <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-500 dark:text-teal-400">
                  🇺🇸 USA — Alle 50 Bundesstaaten
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {USA_CITY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        onCityChange(preset);
                        setCityFocused(false);
                        onRunSearch(preset);
                      }}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-teal-500/15 hover:text-teal-600 dark:hover:text-teal-300 transition-colors text-left truncate"
                    >
                      <Building2 className="w-3 h-3 text-teal-400 shrink-0" />
                      <span className="truncate">{preset}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800">
                <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-sky-500 dark:text-sky-400">
                  🇪🇺 Europa — Alle Länder
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {EUROPE_CITY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        onCityChange(preset);
                        setCityFocused(false);
                        onRunSearch(preset);
                      }}
                      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-500/15 hover:text-sky-600 dark:hover:text-sky-300 transition-colors text-left truncate"
                    >
                      <Building2 className="w-3 h-3 text-sky-400 shrink-0" />
                      <span className="truncate">{preset.split(',')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="px-2 pt-1 text-[10px] text-slate-400">
                Tipp: Du kannst jede beliebige Stadt in den USA oder Europa eintippen & Enter drücken.
              </div>
            </div>
          )}
        </div>

        {/* Metro Suburbs Toggle */}
        <button
          type="button"
          onClick={() => {
            onToggleSuburbs();
            onRunSearch(undefined, !includeMetroSuburbs);
          }}
          title="Inkl. Brookline, Cambridge, Somerville, Newton, Quincy, Waltham, Everett, Medford, Dedham"
          className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
            includeMetroSuburbs
              ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-400/40'
              : 'bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          + Großraum
        </button>

        {/* Optional Workplace Input */}
        <div ref={workRef} className="relative flex-1 min-w-[240px] max-w-[360px]">
          <form
            onSubmit={handleWorkSubmit}
            className={`flex items-center bg-slate-100/90 dark:bg-slate-900/90 border rounded-xl px-3 py-1.5 transition-all ${
              workplace
                ? 'border-amber-400/60 ring-1 ring-amber-400/20'
                : 'border-slate-200 dark:border-slate-700/80 focus-within:border-amber-400/70 focus-within:ring-2 focus-within:ring-amber-400/20'
            }`}
          >
            <Briefcase className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mr-2" />
            <input
              type="text"
              value={workQuery}
              onFocus={() => setWorkFocused(true)}
              onChange={(e) => setWorkQuery(e.target.value)}
              placeholder="Arbeitsstelle (optional) → zeigt km an"
              className="w-full bg-transparent text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {geocoding && <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin ml-1" />}
            {(workQuery || workplace) && !geocoding && (
              <button
                type="button"
                onClick={() => {
                  setWorkQuery('');
                  onSelectWorkplace(null);
                  setWorkResults([]);
                }}
                title="Arbeitsstelle entfernen"
                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          {workFocused && (
            <div className="absolute left-0 right-0 mt-1.5 p-1.5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-2xl z-50 max-h-72 overflow-y-auto">
              {workResults.length > 0 ? (
                <>
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Gefundene Adressen (klicken zum Übernehmen)
                  </div>
                  {workResults.map((hit, i) => (
                    <button
                      key={`${hit.lat}-${hit.lng}-${i}`}
                      type="button"
                      onClick={() => {
                        onSelectWorkplace(hit);
                        setWorkQuery(hit.label);
                        setWorkFocused(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left hover:bg-amber-500/15 transition-colors"
                    >
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {hit.label}
                      </div>
                      {hit.displayName && (
                        <div className="text-[10px] text-slate-400 truncate">{hit.displayName}</div>
                      )}
                    </button>
                  ))}
                </>
              ) : cityCenter && haversineKm(cityCenter.lat, cityCenter.lng, 42.3601, -71.0589) < 45 ? (
                <>
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Beliebte Boston Arbeitsstandorte (oder Adresse tippen)
                  </div>
                  {BOSTON_WORKPLACE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        onSelectWorkplace(preset);
                        setWorkQuery(preset.label);
                        setWorkFocused(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-amber-500/15 hover:text-amber-600 dark:hover:text-amber-300 transition-colors text-left"
                    >
                      <Briefcase className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      {preset.label}
                    </button>
                  ))}
                </>
              ) : (
                <div className="px-2.5 py-2 text-xs text-slate-400">
                  Tippe deine genaue Arbeitsadresse oder Firma in {cityCenter?.label || 'der Stadt'} ein (mind. 3 Zeichen) — weltweit in USA & Europa.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Family Mode One-Click Button */}
        <button
          type="button"
          onClick={onToggleFamilyPreset}
          title="Optimiert für Familie mit Frau & Kind (2+ Schlafzimmer, familienfreundliche Lage)"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
            familyFriendlyOnly
              ? 'bg-gradient-to-r from-emerald-500/25 to-teal-500/25 text-emerald-700 dark:text-emerald-300 border-emerald-400/60 shadow-glow'
              : 'bg-slate-100 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:border-emerald-400/50'
          }`}
        >
          <Baby className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
          Familie
        </button>

        {/* Anti-Fake / Verified Landlords Only Toggle */}
        <button
          type="button"
          onClick={onToggleVerifiedOnly}
          title={
            verifiedOnly
              ? 'Aktiv: Zeigt ausschließlich verifizierte Vermieter & Gebäude (AvalonBay, Zumper, MLS) — keine Kleinanzeigen'
              : `Anti-Fake-Schutz aktiv (${blockedFakeCount} verdächtige Inserate automatisch blockiert). Klicke für "Nur verifizierte Vermieter".`
          }
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
            verifiedOnly
              ? 'bg-teal-500/20 text-teal-700 dark:text-teal-200 border-teal-400/60 shadow-glow'
              : 'bg-slate-100 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:border-teal-400/50'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-teal-500 dark:text-teal-400" />
          {verifiedOnly ? 'Nur Verifizierte' : 'Anti-Fake'}
          {blockedFakeCount > 0 && !verifiedOnly && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-600 dark:text-teal-300">
              -{blockedFakeCount}
            </span>
          )}
        </button>

        {/* Supermarkets Toggle */}
        <button
          type="button"
          onClick={onToggleSupermarketsOnMap}
          title={`Alle Supermärkte in der Nähe auf Karte & Karten-Pins anzeigen (${supermarketCount} Märkte gefunden: Trader Joe's, Whole Foods, Star Market, H Mart, Market Basket u. v. m.)`}
          className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            showSupermarketsOnMap
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/45'
              : 'bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-emerald-400/40'
          }`}
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          Supermärkte
        </button>

        {/* Optional Costco Toggle Button */}
        <button
          type="button"
          onClick={onToggleShowCostco}
          title={`Optional: Costco-Distanz, Costco-Filter & ${costcoCount} Costco-Märkte auf der Karte ein-/ausblenden`}
          className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold border transition-all ${
            showCostco
              ? 'bg-rose-500/20 text-rose-700 dark:text-rose-200 border-rose-400/55'
              : 'bg-slate-100 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-rose-400/40'
          }`}
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          Costco
        </button>

        {/* Search Button */}
        <button
          type="button"
          onClick={() => onRunSearch()}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 via-cyan-400 to-sky-400 hover:brightness-110 text-slate-950 shadow-lg shadow-teal-500/20 disabled:opacity-60 transition-all"
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
          {isLoading ? 'Lädt…' : 'Suchen'}
        </button>
      </div>
    </div>
  );
};
