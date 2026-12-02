import React from 'react';
import {
  Baby,
  Briefcase,
  Car,
  Check,
  FilterX,
  PawPrint,
  Ruler,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trees,
  Wind,
  DollarSign,
} from 'lucide-react';
import { CurrencyCode, FilterState, GeoPoint, ProviderId, ProviderStatus } from '../../shared/types';
import { formatMoney } from '../utils/format';

interface FilterSidebarProps {
  filters: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
  onReset: () => void;
  workplace: GeoPoint | null;
  primaryCurrency: CurrencyCode;
  fxRatesToEur: Record<string, number>;
  providerStatuses: ProviderStatus[];
  blockedFakeCount: number;
  showCostco: boolean;
  onToggleShowCostco: () => void;
  onToggleVerifiedOnly: () => void;
  totalFiltered: number;
  totalLoaded: number;
}

const BED_OPTIONS = [
  { value: -1, label: 'Alle' },
  { value: 0, label: 'Studio+' },
  { value: 1, label: '1+' },
  { value: 2, label: '2+ ★' },
  { value: 3, label: '3+' },
];

export const FilterSidebar: React.FC<FilterSidebarProps> = ({
  filters,
  onChange,
  onReset,
  workplace,
  primaryCurrency,
  fxRatesToEur,
  providerStatuses,
  blockedFakeCount,
  showCostco,
  onToggleShowCostco,
  onToggleVerifiedOnly,
  totalFiltered,
  totalLoaded,
}) => {
  const toggleAmenity = (key: keyof FilterState['amenities']) => {
    onChange({
      amenities: {
        ...filters.amenities,
        [key]: !filters.amenities[key],
      },
    });
  };

  const toggleProvider = (id: ProviderId) => {
    onChange({
      providers: {
        ...filters.providers,
        [id]: !filters.providers[id],
      },
    });
  };

  const minSqftApprox = Math.round(filters.minSqm / 0.092903);

  return (
    <aside className="w-[288px] shrink-0 h-full overflow-y-auto border-r border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-[#0A1020]/80 backdrop-blur-xl p-4 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Filter & Kriterien
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {totalFiltered} von {totalLoaded} Wohnungen
          </p>
        </div>
        <button
          onClick={onReset}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-teal-500 hover:bg-teal-500/10 transition-colors"
        >
          <FilterX className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Text Search */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={filters.searchText}
          onChange={(e) => onChange({ searchText: e.target.value })}
          placeholder="Stadtteil, Straße, Stichwort…"
          className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-400"
        />
      </div>

      {/* Family Mode Card */}
      <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500/12 via-teal-500/10 to-sky-500/10 border border-emerald-500/25 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Baby className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-slate-800 dark:text-emerald-200">
              Familie (Frau & Kind)
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                familyFriendlyOnly: !filters.familyFriendlyOnly,
                minBeds: !filters.familyFriendlyOnly ? Math.max(2, filters.minBeds) : -1,
                minFamilyScore: !filters.familyFriendlyOnly ? Math.max(55, filters.minFamilyScore) : 0,
              })
            }
            className={`w-9 h-5 rounded-full transition-colors p-0.5 ${
              filters.familyFriendlyOnly ? 'bg-emerald-400' : 'bg-slate-400/50 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                filters.familyFriendlyOnly ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-600 dark:text-slate-400">Min. Familien-Score</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-300">
              {filters.minFamilyScore === 0 ? 'Alle' : `≥ ${filters.minFamilyScore} / 100`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={85}
            step={5}
            value={filters.minFamilyScore}
            onChange={(e) => onChange({ minFamilyScore: Number(e.target.value) })}
            className="w-full"
          />
        </div>
      </div>

      {/* Anti-Fake & Verification Shield Card */}
      <div className="p-3 rounded-2xl bg-teal-500/8 border border-teal-500/25 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="text-xs font-bold text-slate-800 dark:text-teal-200">
              Fake-Anbieter ausblenden
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleVerifiedOnly}
            className={`w-9 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
              filters.verifiedOnly ? 'bg-teal-400' : 'bg-slate-400/50 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                filters.verifiedOnly ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
        <p className="text-[10.5px] leading-snug text-slate-500 dark:text-slate-400">
          {filters.verifiedOnly
            ? `Standardmäßig aktiv: Zeigt nur verifizierte Anbieter & Portale (${blockedFakeCount} verdächtige/Fake-Inserate geblockt, Kleinanzeigen ausgeblendet).`
            : `Alle Anbieter inkl. vorgeprüfter Kleinanzeigen aktiv (${blockedFakeCount} Fake-/Scam-Inserate automatisch geblockt).`}
        </p>
      </div>

      {/* Bedrooms */}
      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Schlafzimmer
        </label>
        <div className="grid grid-cols-5 gap-1">
          {BED_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ minBeds: opt.value })}
              className={`py-1.5 rounded-lg text-[11px] font-bold transition-all border ${
                filters.minBeds === opt.value
                  ? 'bg-teal-500 text-slate-950 border-teal-400 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-teal-500/40'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Min Area (m²) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <Ruler className="w-3.5 h-3.5 text-teal-400" />
            Mindestgröße
          </span>
          <span className="font-bold text-teal-600 dark:text-teal-300">
            {filters.minSqm === 0 ? 'Egal' : `≥ ${filters.minSqm} m²`}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={180}
          step={5}
          value={filters.minSqm}
          onChange={(e) => onChange({ minSqm: Number(e.target.value) })}
          className="w-full"
        />
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>0 m²</span>
          {filters.minSqm > 0 && <span>≈ {minSqftApprox.toLocaleString('de-DE')} sq ft</span>}
          <span>180 m²</span>
        </div>
      </div>

      {/* Max Monthly Rent (unified EUR + local currency equivalent) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <DollarSign className="w-3.5 h-3.5 text-sky-400" />
            Max. Miete / Monat
          </span>
          <span className="font-bold text-sky-600 dark:text-sky-300">
            {filters.maxPriceEur >= 10000 ? 'Alle' : formatMoney(filters.maxPriceEur, 'EUR')}
          </span>
        </div>
        <input
          type="range"
          min={600}
          max={10000}
          step={100}
          value={filters.maxPriceEur}
          onChange={(e) => onChange({ maxPriceEur: Number(e.target.value) })}
          className="w-full"
        />
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>600 €</span>
          {filters.maxPriceEur < 10000 && primaryCurrency !== 'EUR' && (
            <span className="text-sky-400 font-medium">
              ≈ {formatMoney(filters.maxPriceEur / (fxRatesToEur[primaryCurrency] || 1), primaryCurrency)}
            </span>
          )}
          <span>Unbegrenzt</span>
        </div>
      </div>

      {/* Distance to Work (km) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <Briefcase className="w-3.5 h-3.5 text-amber-400" />
            Max. zur Arbeit
          </span>
          <span className="font-bold text-amber-600 dark:text-amber-300">
            {!workplace
              ? '–'
              : filters.maxWorkKm === 0
                ? 'Egal'
                : `≤ ${filters.maxWorkKm} km`}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={40}
          step={1}
          disabled={!workplace}
          value={filters.maxWorkKm}
          onChange={(e) => onChange({ maxWorkKm: Number(e.target.value) })}
          className={`w-full ${!workplace ? 'opacity-40 cursor-not-allowed' : ''}`}
        />
        <div className="text-[10px] text-slate-400">
          {workplace
            ? `Ab ${workplace.label}`
            : 'Oben optional Arbeitsstelle eingeben'}
        </div>
      </div>

      {/* Distance to Nearest Supermarket (km) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <ShoppingCart className="w-3.5 h-3.5 text-emerald-400" />
            Max. zum Supermarkt
          </span>
          <span className="font-bold text-emerald-600 dark:text-emerald-300">
            {filters.maxSupermarketKm === 0 ? 'Egal' : `≤ ${filters.maxSupermarketKm} km`}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={10}
          step={0.5}
          value={filters.maxSupermarketKm}
          onChange={(e) => onChange({ maxSupermarketKm: Number(e.target.value) })}
          className="w-full"
        />
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>Egal</span>
          <span>Trader Joe’s · Whole Foods · Star · H Mart</span>
          <span>10 km</span>
        </div>
      </div>

      {/* Optional Distance to Costco (km) */}
      <div className="p-2.5 rounded-xl bg-rose-500/6 border border-rose-500/20 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <ShoppingCart className="w-3.5 h-3.5 text-rose-400" />
            Costco (optional)
          </span>
          <button
            type="button"
            onClick={onToggleShowCostco}
            className={`w-9 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
              showCostco ? 'bg-rose-500' : 'bg-slate-400/50 dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                showCostco ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {showCostco && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">Max. zu Costco</span>
              <span className="font-bold text-rose-500 dark:text-rose-300">
                {filters.maxCostcoKm === 0 ? 'Egal' : `≤ ${filters.maxCostcoKm} km`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={35}
              step={1}
              value={filters.maxCostcoKm}
              onChange={(e) => onChange({ maxCostcoKm: Number(e.target.value) })}
              className="w-full"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Egal</span>
              <span>Everett · Dedham · Waltham</span>
              <span>35 km</span>
            </div>
          </div>
        )}
      </div>

      {/* Amenities */}
      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Ausstattung
        </label>
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'inUnitLaundry' as const, label: 'Waschmaschine', icon: Sparkles },
            { key: 'parking' as const, label: 'Parkplatz / Garage', icon: Car },
            { key: 'outdoorSpace' as const, label: 'Balkon / Garten', icon: Trees },
            { key: 'airConditioning' as const, label: 'Klimaanlage', icon: Wind },
            { key: 'dishwasher' as const, label: 'Spülmaschine', icon: Check },
            { key: 'petsAllowed' as const, label: 'Haustiere', icon: PawPrint },
            { key: 'noBrokerFee' as const, label: 'Ohne Maklergebühr', icon: DollarSign },
            { key: 'smokeFree' as const, label: 'Rauchfrei', icon: Check },
          ].map(({ key, label, icon: Icon }) => {
            const active = filters.amenities[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleAmenity(key)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                  active
                    ? 'bg-teal-500/20 text-teal-700 dark:text-teal-200 border-teal-400/50'
                    : 'bg-slate-100/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400/50'
                }`}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Providers (dynamically showing providers for active region USA / Europe) */}
      <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Aktive Wohnungsanbieter
        </label>
        <div className="space-y-1.5">
          {providerStatuses
            .filter((s) => s.status !== 'not_applicable')
            .map((st) => {
              const checked = filters.providers[st.id];
              const hiddenByVerified = st.id === 'craigslist' && filters.verifiedOnly;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleProvider(st.id)}
                  title={
                    hiddenByVerified
                      ? 'Kleinanzeigen sind ausgeblendet, solange "Fake-Anbieter ausblenden" aktiv ist.'
                      : st.error || st.name
                  }
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs border transition-all ${
                    checked && !hiddenByVerified
                      ? 'bg-slate-100/90 dark:bg-slate-900/90 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                      : 'opacity-45 bg-transparent border-slate-200/50 dark:border-slate-800/60 text-slate-500'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        hiddenByVerified
                          ? 'bg-amber-400/70'
                          : st.status === 'ok' && st.count > 0
                            ? 'bg-emerald-400'
                            : st.status === 'error'
                              ? 'bg-rose-400'
                              : 'bg-slate-500'
                      }`}
                    />
                    <span className="truncate font-medium">
                      {st.name}
                      {hiddenByVerified ? ' (ausgeblendet)' : ''}
                    </span>
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 ml-1">
                    {st.count}
                  </span>
                </button>
              );
            })}
        </div>
      </div>

      {/* Copyright & Publisher Footer */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/70 text-[10.5px] text-slate-400 dark:text-slate-500 space-y-0.5">
        <div className="font-semibold text-slate-500 dark:text-slate-400">
          © 2026 OfficialMelock
        </div>
        <div>Publisher: OfficialMelock · Apartmos v1.1</div>
      </div>
    </aside>
  );
};
