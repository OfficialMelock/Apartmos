import { ApartmentListing, CurrencyCode, GeoPoint } from '../../shared/types';

export const BOSTON_WORKPLACE_PRESETS: GeoPoint[] = [
  { lat: 42.3519, lng: -71.0453, label: 'Seaport District, Boston' },
  { lat: 42.3629, lng: -71.0839, label: 'Kendall Square / MIT, Cambridge' },
  { lat: 42.3554, lng: -71.0558, label: 'Financial District / Downtown Boston' },
  { lat: 42.3493, lng: -71.0772, label: 'Back Bay / Copley Square, Boston' },
  { lat: 42.3379, lng: -71.1054, label: 'Longwood Medical Area, Boston' },
  { lat: 42.3736, lng: -71.1190, label: 'Harvard Square, Cambridge' },
];

export const USA_CITY_PRESETS = [
  'Boston, MA',
  'Cambridge, MA',
  'New York, NY',
  'San Francisco, CA',
  'Los Angeles, CA',
  'Austin, TX',
  'Seattle, WA',
  'Chicago, IL',
  'Miami, FL',
  'Washington, DC',
];

export const EUROPE_CITY_PRESETS = [
  'Berlin, Deutschland',
  'München, Deutschland',
  'Hamburg, Deutschland',
  'Frankfurt, Deutschland',
  'Wien, Österreich',
  'Zürich, Schweiz',
  'London, UK',
  'Paris, Frankreich',
  'Amsterdam, Niederlande',
  'Madrid, Spanien',
  'Barcelona, Spanien',
  'Rom, Italien',
  'Lissabon, Portugal',
  'Prag, Tschechien',
  'Dublin, Irland',
  'Stockholm, Schweden',
];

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

export function formatMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  const rounded = Math.round(amount).toLocaleString('de-DE');
  switch (currency) {
    case 'EUR':
      return `${rounded} €`;
    case 'USD':
      return `$${rounded}`;
    case 'GBP':
      return `£${rounded}`;
    case 'CHF':
      return `CHF ${rounded}`;
    case 'SEK':
    case 'DKK':
    case 'NOK':
      return `${rounded} kr`;
    case 'PLN':
      return `${rounded} zł`;
    case 'CZK':
      return `${rounded} Kč`;
    default:
      return `${rounded} ${currency}`;
  }
}

export function formatUsd(amount: number): string {
  return formatMoney(amount, 'USD');
}

export function formatEur(amountEur: number): string {
  return `~${Math.round(amountEur).toLocaleString('de-DE')} €`;
}

export function formatEurFromCurrency(
  amount: number,
  currency: CurrencyCode,
  fxRatesToEur: Record<string, number>
): string {
  if (currency === 'EUR') return '';
  const rate = fxRatesToEur[currency] ?? (currency === 'USD' ? 0.92 : 1);
  return `~${Math.round(amount * rate).toLocaleString('de-DE')} €`;
}

export function formatPriceRange(listing: ApartmentListing): string {
  const cur = listing.currency || 'USD';
  if (listing.priceMax && listing.priceMax > listing.priceMin + 25) {
    return `${formatMoney(listing.priceMin, cur)} – ${formatMoney(listing.priceMax, cur)}`;
  }
  return formatMoney(listing.priceMin, cur);
}

export function formatKm(km: number | null | undefined): string {
  if (km === null || km === undefined || !Number.isFinite(km)) return '–';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function formatBeds(min: number, max: number): string {
  if (min === 0 && max === 0) return 'Studio';
  if (min === max) return `${min} Schlafzi.`;
  if (min === 0) return `Studio–${max} Zi.`;
  return `${min}–${max} Schlafzi.`;
}

export function formatBaths(min: number | null, max: number | null): string {
  if (!min && !max) return '–';
  const a = min ?? max!;
  const b = max ?? min!;
  if (a === b) return `${a} ${a === 1 ? 'Bad' : 'Bäder'}`;
  return `${a}–${b} Bäder`;
}

export function formatSqm(min: number | null, max: number | null): string {
  if (!min && !max) return 'k. A.';
  const a = min ?? max!;
  const b = max ?? min!;
  if (Math.abs(a - b) <= 2) return `${a} m²`;
  return `${a}–${b} m²`;
}

export function formatSqft(min: number | null, max: number | null): string {
  if (!min && !max) return '';
  const a = min ?? max!;
  const b = max ?? min!;
  if (Math.abs(a - b) <= 15) return `${a.toLocaleString('de-DE')} ft²`;
  return `${a.toLocaleString('de-DE')}–${b.toLocaleString('de-DE')} ft²`;
}

export function formatRelativeDate(ts: number | null | undefined): string {
  if (!ts) return 'Aktuell';
  const diffMs = Date.now() - ts;
  if (diffMs < 0) return 'Gerade eben';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return mins <= 2 ? 'Gerade eben' : `vor ${mins} Min.`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `vor ${hours} Std.`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Gestern';
  if (days < 30) return `vor ${days} Tagen`;
  return new Date(ts).toLocaleDateString('de-DE');
}

export function getFamilyScoreMeta(score: number): {
  label: string;
  badgeClass: string;
  ringColor: string;
} {
  if (score >= 75) {
    return {
      label: 'Top Familie',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
      ringColor: '#34d399',
    };
  }
  if (score >= 55) {
    return {
      label: 'Familienfreundlich',
      badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-400/40',
      ringColor: '#2dd4bf',
    };
  }
  if (score >= 35) {
    return {
      label: 'Mittel',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
      ringColor: '#fbbf24',
    };
  }
  return {
    label: 'Klein / Single',
    badgeClass: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
    ringColor: '#94a3b8',
  };
}
