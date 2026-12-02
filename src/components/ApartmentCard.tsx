import React, { useState } from 'react';
import {
  Baby,
  Bath,
  BedDouble,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Ruler,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { ApartmentListing } from '../../shared/types';
import {
  formatBaths,
  formatBeds,
  formatEurFromCurrency,
  formatKm,
  formatPriceRange,
  formatSqft,
  formatSqm,
  getFamilyScoreMeta,
} from '../utils/format';

interface ApartmentCardProps {
  listing: ApartmentListing;
  fxRatesToEur: Record<string, number>;
  isFavorite: boolean;
  isCompared: boolean;
  isHovered: boolean;
  hasWorkplace: boolean;
  showCostco: boolean;
  onSelect: () => void;
  onToggleFavorite: (e: React.MouseEvent) => void;
  onToggleCompare: (e: React.MouseEvent) => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

const PROVIDER_BADGE: Record<string, string> = {
  mit_campus: 'bg-red-700/95 text-white',
  zumper: 'bg-sky-500/85 text-white',
  avalon: 'bg-indigo-500/85 text-white',
  immowelt: 'bg-amber-500/95 text-slate-950',
  willhaben: 'bg-cyan-600/90 text-white',
  flatfox: 'bg-rose-600/90 text-white',
  rightmove: 'bg-emerald-600/90 text-white',
  bienici: 'bg-blue-600/90 text-white',
  housinganywhere: 'bg-orange-500/90 text-white',
  flatio: 'bg-teal-600/90 text-white',
  craigslist: 'bg-violet-500/85 text-white',
  rentcast: 'bg-amber-500/90 text-slate-950',
};

export const ApartmentCard: React.FC<ApartmentCardProps> = ({
  listing,
  fxRatesToEur,
  isFavorite,
  isCompared,
  isHovered,
  hasWorkplace,
  showCostco,
  onSelect,
  onToggleFavorite,
  onToggleCompare,
  onMouseEnter,
  onMouseLeave,
}) => {
  const [imgIdx, setImgIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const images = listing.images;
  const activeImg = !imgFailed && images.length > 0 ? images[imgIdx % images.length] : null;
  const famMeta = getFamilyScoreMeta(listing.familyScore);

  const nextImg = (e: React.MouseEvent) => {
    e.stopPropagation();
    setImgFailed(false);
    setImgIdx((prev) => (prev + 1) % images.length);
  };
  const prevImg = (e: React.MouseEvent) => {
    e.stopPropagation();
    setImgFailed(false);
    setImgIdx((prev) => (prev - 1 + images.length) % images.length);
  };

  const highlightTags: string[] = [];
  if (listing.noBrokerFee) highlightTags.push('Keine Maklergebühr');
  if (listing.inUnitLaundry) highlightTags.push('Waschmaschine');
  if (listing.parkingAvailable) highlightTags.push('Parkplatz');
  if (listing.outdoorSpace) highlightTags.push('Balkon/Garten');
  if (listing.petsAllowed) highlightTags.push('Haustiere OK');
  if (listing.airConditioning && highlightTags.length < 3) highlightTags.push('A/C');

  return (
    <article
      onClick={onSelect}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`group cursor-pointer rounded-2xl overflow-hidden border transition-all duration-200 flex flex-col bg-white/90 dark:bg-[#0E162B]/90 backdrop-blur-md ${
        isHovered
          ? 'border-teal-400/80 shadow-glow -translate-y-0.5'
          : 'border-slate-200/90 dark:border-slate-800/90 hover:border-teal-400/60 hover:shadow-xl hover:-translate-y-0.5'
      }`}
    >
      {/* Photo Area */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950">
        {activeImg ? (
          <img
            src={activeImg}
            alt={listing.title}
            loading="lazy"
            onError={() => {
              if (imgIdx + 1 < images.length) {
                setImgIdx((p) => p + 1);
              } else {
                setImgFailed(true);
              }
            }}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2 p-4">
            <Building2 className="w-10 h-10 text-teal-400/50" />
            <span className="text-[11px] font-medium text-slate-400 text-center">
              {listing.neighborhood || listing.city}
            </span>
          </div>
        )}

        {/* Gradient scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/35 pointer-events-none" />

        {/* Top Left Badges */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap max-w-[75%]">
          <span
            className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide shadow ${
              PROVIDER_BADGE[listing.provider] || 'bg-slate-800 text-white'
            }`}
          >
            {listing.providerLabel}
          </span>
          <span
            title={listing.verificationLabel}
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg text-[10px] font-bold backdrop-blur-md border ${
              listing.verificationTier === 'landlord_direct'
                ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                : listing.verificationTier === 'verified_portal'
                  ? 'bg-teal-500/25 text-teal-200 border-teal-400/45'
                  : 'bg-slate-900/70 text-slate-200 border-slate-500/40'
            }`}
          >
            <ShieldCheck className="w-3 h-3" />
            {listing.verificationTier === 'landlord_direct'
              ? 'Vermieter'
              : listing.verificationTier === 'verified_portal'
                ? 'Verifiziert'
                : 'Geprüft'}
          </span>
          <span
            title={`Familien-Score: ${listing.familyScore}/100`}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border backdrop-blur-md ${famMeta.badgeClass}`}
          >
            <Baby className="w-3 h-3" />
            {listing.familyScore}
          </span>
        </div>

        {/* Top Right Actions */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleCompare}
            title={isCompared ? 'Aus Vergleich entfernen' : 'Zum Vergleich hinzufügen'}
            className={`p-1.5 rounded-xl backdrop-blur-md border transition-all ${
              isCompared
                ? 'bg-indigo-500 text-white border-indigo-300 shadow-md'
                : 'bg-slate-950/55 text-white/90 border-white/15 hover:bg-indigo-500/80'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleFavorite}
            title={isFavorite ? 'Aus Favoriten entfernen' : 'Als Favorit speichern'}
            className={`p-1.5 rounded-xl backdrop-blur-md border transition-all ${
              isFavorite
                ? 'bg-rose-500 text-white border-rose-300 shadow-md'
                : 'bg-slate-950/55 text-white/90 border-white/15 hover:bg-rose-500/80'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Photo Carousel Controls */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImg}
              className="opacity-0 group-hover:opacity-100 absolute left-2 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-950/65 text-white hover:bg-slate-900 transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextImg}
              className="opacity-0 group-hover:opacity-100 absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-950/65 text-white hover:bg-slate-900 transition-all"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="absolute bottom-2 right-2.5 px-2 py-0.5 rounded-full bg-slate-950/70 backdrop-blur-md text-[10px] font-semibold text-slate-200">
              {(imgIdx % images.length) + 1} / {images.length}
            </div>
          </>
        )}

        {/* Bottom Left Price Overlay */}
        <div className="absolute bottom-2 left-2.5 right-16">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-[17px] font-extrabold text-white drop-shadow">
              {formatPriceRange(listing)}
              <span className="text-[11px] font-medium text-slate-300"> /Mo.</span>
            </span>
            {listing.currency !== 'EUR' && (
              <span className="text-[11px] font-semibold text-teal-300 drop-shadow">
                {formatEurFromCurrency(listing.priceMin, listing.currency, fxRatesToEur)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-3.5 flex-1 flex flex-col gap-2.5">
        {/* Title & Address */}
        <div>
          <h3 className="font-display font-bold text-[14px] leading-snug text-slate-900 dark:text-slate-100 line-clamp-1 group-hover:text-teal-500 dark:group-hover:text-teal-300 transition-colors">
            {listing.title}
          </h3>
          <div className="flex items-center gap-1 text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            <MapPin className="w-3 h-3 text-teal-500 dark:text-teal-400 shrink-0" />
            <span className="truncate">
              {listing.address}
              {listing.neighborhood &&
              !listing.address.toLowerCase().includes(listing.neighborhood.toLowerCase())
                ? ` · ${listing.neighborhood}`
                : ''}
            </span>
          </div>
        </div>

        {/* Key Metrics: Size (m²), Beds, Baths */}
        <div className="grid grid-cols-3 gap-1.5 py-2 px-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 min-w-0">
            <Ruler className="w-3.5 h-3.5 text-teal-500 dark:text-teal-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                {formatSqm(listing.sqmMin, listing.sqmMax)}
              </div>
              {listing.sqftMin && (
                <div className="text-[9.5px] text-slate-400 truncate">
                  {formatSqft(listing.sqftMin, listing.sqftMax)}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <BedDouble className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
            <div className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
              {formatBeds(listing.bedroomsMin, listing.bedroomsMax)}
            </div>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <Bath className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <div className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
              {formatBaths(listing.bathroomsMin, listing.bathroomsMax)}
            </div>
          </div>
        </div>

        {/* Distances: Workplace + Nearest Supermarket + Optional Costco */}
        <div className="flex flex-wrap gap-1.5">
          {hasWorkplace && listing.workDistanceKm !== null && listing.workDistanceKm !== undefined && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/35">
              <Briefcase className="w-3 h-3 shrink-0" />
              <span>Arbeit: {formatKm(listing.workDistanceKm)}</span>
            </div>
          )}

          {listing.nearestSupermarket && listing.supermarketDistanceKm !== null && (
            <div
              title={`${listing.nearestSupermarket.name} — ${listing.nearestSupermarket.address}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
            >
              <ShoppingCart className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[185px]">
                {listing.nearestSupermarket.brand}: {formatKm(listing.supermarketDistanceKm)}
              </span>
            </div>
          )}

          {showCostco && listing.nearestCostco && listing.costcoDistanceKm !== null && (
            <div
              title={`${listing.nearestCostco.name} — ${listing.nearestCostco.address}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/30"
            >
              <ShoppingCart className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[175px]">
                {listing.nearestCostco.name}: {formatKm(listing.costcoDistanceKm)}
              </span>
            </div>
          )}
        </div>

        {/* Amenity Pills */}
        {highlightTags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-auto pt-1">
            {highlightTags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800/85 text-slate-600 dark:text-slate-300"
              >
                <Sparkles className="w-2.5 h-2.5 text-teal-400" />
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
};
