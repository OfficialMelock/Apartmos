import React from 'react';
import { Check, ExternalLink, Scale, Trash2, X } from 'lucide-react';
import { ApartmentListing } from '../../shared/types';
import {
  formatBaths,
  formatBeds,
  formatEurFromCurrency,
  formatKm,
  formatPriceRange,
  formatSqm,
} from '../utils/format';

interface CompareModalProps {
  listings: ApartmentListing[];
  fxRatesToEur: Record<string, number>;
  hasWorkplace: boolean;
  showCostco: boolean;
  onRemove: (id: string) => void;
  onClear: () => void;
  onSelect: (listing: ApartmentListing) => void;
  onClose: () => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  listings,
  fxRatesToEur,
  hasWorkplace,
  showCostco,
  onRemove,
  onClear,
  onSelect,
  onClose,
}) => {
  const bestPriceEur = Math.min(...listings.map((l) => l.priceEurMin));
  const bestSqm = Math.max(...listings.map((l) => l.sqmMax ?? l.sqmMin ?? 0));
  const bestFamily = Math.max(...listings.map((l) => l.familyScore));
  const bestWork = Math.min(
    ...listings.map((l) => (l.workDistanceKm !== null && l.workDistanceKm !== undefined ? l.workDistanceKm : Infinity))
  );
  const bestMarket = Math.min(
    ...listings.map((l) => (l.supermarketDistanceKm !== null ? l.supermarketDistanceKm : Infinity))
  );
  const bestCostco = Math.min(
    ...listings.map((l) => (l.costcoDistanceKm !== null ? l.costcoDistanceKm : Infinity))
  );

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1120px] max-h-[88vh] flex flex-col rounded-3xl overflow-hidden bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-700 shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-indigo-400" />
            <h2 className="font-display font-extrabold text-lg text-slate-900 dark:text-white">
              Wohnungs-Vergleich ({listings.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClear}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Alle leeren
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {listings.length === 0 ? (
            <div className="text-center py-16 text-sm text-slate-400">
              Wähle bis zu 4 Wohnungen über das Waage-Symbol aus, um sie direkt nebeneinander zu vergleichen.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr>
                  <th className="w-40 py-2 pr-4 text-slate-400 uppercase text-[10.5px] font-bold">
                    Kriterium
                  </th>
                  {listings.map((apt) => (
                    <th key={apt.id} className="min-w-[210px] p-2 align-top">
                      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
                        <div className="relative h-28 bg-slate-800">
                          {apt.images[0] && (
                            <img src={apt.images[0]} alt="" className="w-full h-full object-cover" />
                          )}
                          <button
                            type="button"
                            onClick={() => onRemove(apt.id)}
                            className="absolute top-2 right-2 p-1 rounded-lg bg-slate-950/75 text-white hover:bg-rose-500"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="p-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelect(apt);
                            }}
                            className="font-bold text-slate-900 dark:text-white hover:text-teal-400 text-left line-clamp-1"
                          >
                            {apt.title}
                          </button>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {apt.neighborhood}, {apt.city}
                          </div>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                <tr>
                  <td className="py-3 pr-4 font-bold text-slate-500">Monatsmiete</td>
                  {listings.map((apt) => (
                    <td
                      key={apt.id}
                      className={`p-3 font-extrabold ${
                        apt.priceEurMin === bestPriceEur
                          ? 'text-emerald-500 dark:text-emerald-300'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {formatPriceRange(apt)}
                      {apt.currency !== 'EUR' && (
                        <div className="text-[10.5px] font-normal text-slate-400">
                          {formatEurFromCurrency(apt.priceMin, apt.currency, fxRatesToEur)}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-slate-500">Wohnfläche (m²)</td>
                  {listings.map((apt) => {
                    const v = apt.sqmMax ?? apt.sqmMin ?? 0;
                    return (
                      <td
                        key={apt.id}
                        className={`p-3 font-bold ${
                          bestSqm > 0 && v === bestSqm
                            ? 'text-emerald-500 dark:text-emerald-300'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {formatSqm(apt.sqmMin, apt.sqmMax)}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-slate-500">Zimmer / Bäder</td>
                  {listings.map((apt) => (
                    <td key={apt.id} className="p-3 text-slate-700 dark:text-slate-200">
                      {formatBeds(apt.bedroomsMin, apt.bedroomsMax)} · {formatBaths(apt.bathroomsMin, apt.bathroomsMax)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-bold text-slate-500">Familien-Score</td>
                  {listings.map((apt) => (
                    <td
                      key={apt.id}
                      className={`p-3 font-extrabold ${
                        apt.familyScore === bestFamily
                          ? 'text-emerald-500 dark:text-emerald-300'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {apt.familyScore} / 100
                    </td>
                  ))}
                </tr>
                {hasWorkplace && (
                  <tr>
                    <td className="py-3 pr-4 font-bold text-amber-500">Entfernung Arbeit</td>
                    {listings.map((apt) => (
                      <td
                        key={apt.id}
                        className={`p-3 font-bold ${
                          apt.workDistanceKm === bestWork
                            ? 'text-emerald-500 dark:text-emerald-300'
                            : 'text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {formatKm(apt.workDistanceKm)}
                      </td>
                    ))}
                  </tr>
                )}
                <tr>
                  <td className="py-3 pr-4 font-bold text-emerald-500">Nächster Supermarkt</td>
                  {listings.map((apt) => (
                    <td
                      key={apt.id}
                      className={`p-3 font-bold ${
                        apt.supermarketDistanceKm === bestMarket
                          ? 'text-emerald-500 dark:text-emerald-300'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {formatKm(apt.supermarketDistanceKm)}
                      <div className="text-[10px] font-normal text-slate-400">
                        {apt.nearestSupermarket?.brand || '–'}
                      </div>
                    </td>
                  ))}
                </tr>
                {showCostco && (
                  <tr>
                    <td className="py-3 pr-4 font-bold text-rose-500">Entfernung Costco</td>
                    {listings.map((apt) => (
                      <td
                        key={apt.id}
                        className={`p-3 font-bold ${
                          apt.costcoDistanceKm === bestCostco
                            ? 'text-emerald-500 dark:text-emerald-300'
                            : 'text-rose-500 dark:text-rose-300'
                        }`}
                      >
                        {formatKm(apt.costcoDistanceKm)}
                        <div className="text-[10px] font-normal text-slate-400">
                          {apt.nearestCostco?.name || '–'}
                        </div>
                      </td>
                    ))}
                  </tr>
                )}
                {(
                  [
                    ['Waschmaschine (In-Unit)', (a: ApartmentListing) => a.inUnitLaundry],
                    ['Parkplatz / Garage', (a: ApartmentListing) => a.parkingAvailable],
                    ['Balkon / Außenbereich', (a: ApartmentListing) => a.outdoorSpace],
                    ['Ohne Maklergebühr', (a: ApartmentListing) => !!a.noBrokerFee],
                    ['Haustiere erlaubt', (a: ApartmentListing) => !!a.petsAllowed],
                  ] as Array<[string, (a: ApartmentListing) => boolean]>
                ).map(([label, fn]) => (
                  <tr key={label}>
                    <td className="py-2.5 pr-4 font-bold text-slate-500">{label}</td>
                    {listings.map((apt) => (
                      <td key={apt.id} className="p-2.5">
                        {fn(apt) ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                            <Check className="w-4 h-4" /> Ja
                          </span>
                        ) : (
                          <span className="text-slate-500">–</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="py-3 pr-4 font-bold text-slate-500">Anzeige</td>
                  {listings.map((apt) => (
                    <td key={apt.id} className="p-3">
                      <button
                        type="button"
                        onClick={() => window.apartmos.openExternal(apt.url)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-500/20 text-teal-600 dark:text-teal-300 hover:bg-teal-500/30 font-bold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Öffnen
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
