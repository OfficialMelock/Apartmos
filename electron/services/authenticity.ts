import { ApartmentListing } from '../../shared/types';

export type VerificationTier = 'landlord_direct' | 'verified_portal' | 'screened_classified';

export interface AuthenticityCheck {
  accepted: boolean;
  reason?: string;
  tier: VerificationTier;
  badgeLabel: string;
}

/**
 * Multi-language scam, advance-fee fraud, room-share, swap, and non-apartment patterns
 * covering ALL of the USA and ALL of Europe (EN, DE, FR, ES, IT, NL, PT, PL).
 */
const SCAM_AND_NON_APARTMENT_PATTERNS: RegExp[] = [
  // Payment / advance-fee scams (multi-language)
  /wire\s*transfer|western\s*union|money\s*gram|gift\s*card|crypto|bitcoin/i,
  /zelle\s*(me|deposit)|cash\s*app|venmo\s*(deposit|before)|key\s*by\s*mail/i,
  /out\s*of\s*(the\s*)?country|missionary|send\s*(a\s*)?deposit\s*first/i,
  /vorkasse|kaution\s*vorab|schl[üu]ssel\s*per\s*post|überweisung\s*vor\s*besichtigung/i,
  /mandat\s*cash|transcash|pcs\s*card|bonifico\s*anticipato|transferencia\s*previa/i,

  // Not a real whole apartment: roommates, WG-Zimmer, colocation, apartment swaps, parking, commercial
  /\broommate(s)?\b|\bshared\s*(room|bath|kitchen|house|apt|apartment)\b/i,
  /\b(private|single|furnished|master)\s*room\s*(for\s*rent|available|in\s*a)\b/i,
  /\broom\s*(for\s*rent|in\s*\d\s*br|in\s*shared|available\s*in)\b/i,
  /\b(housing|apt|apartment)\s*wanted\b|\biso\s*(apartment|room|studio)\b/i,
  /\b(wg[- ]?zimmer|mitbewohner(in)?|tauschwohnung|wohnungstausch|nur\s*tausch|sucht\s*wohnung)\b/i,
  /\b(colocation|chambre\s*(à\s*louer|chez)|habitaci[óo]n\s*(compartida|en\s*piso)|stanza\s*(singola|doppia)|kamer\s*te\s*huur)\b/i,
  /\b(parking\s*(spot|space)|garage\s*space|stellplatz|tiefgaragenstellplatz|storage\s*unit|lagerraum|office\s*space|b[üu]rofl[äa]che|ladenfl[äa]che|gewerbefl[äa]che|retail\s*space|commercial\s*space)\b/i,
  /\b(nightly|per\s*night|per\s*week|weekly\s*rate|vacation\s*rental|ferienwohnung|airbnb|short[- ]?term\s*room)\b/i,
  /\b(students?\s*only|female\s*only|male\s*only|girls?\s*only|guys?\s*only|nur\s*an\s*studenten|nur\s*f[üu]r\s*studenten)\b/i,
  /\bbed\s*space\b|\bsublet\s*(my\s*)?room\b|\bbettplatz\b/i,
];

const HIGH_COST_METROS = new Set([
  'boston', 'cambridge', 'brookline', 'new york', 'manhattan', 'brooklyn',
  'san francisco', 'los angeles', 'seattle', 'washington', 'san jose', 'miami', 'san diego',
  'london', 'zurich', 'zürich', 'geneva', 'genf', 'basel', 'zug',
  'munich', 'münchen', 'paris', 'amsterdam', 'dublin', 'luxembourg',
]);

const LOWER_COST_EUROPE_COUNTRIES = new Set([
  'PL', 'CZ', 'HU', 'PT', 'GR', 'HR', 'RO', 'BG', 'SK', 'SI', 'LT', 'LV', 'EE',
]);

/**
 * Realistic minimum monthly rent floor (in EUR) calibrated by region & bedroom count.
 * Catches "$1 / €99 / €250" bait-and-switch scams & mislabeled single rooms without false positives
 * on genuine affordable apartments in Eastern/Southern Europe or Midwest USA.
 */
function getMinRealisticEurPrice(
  beds: number,
  cityName: string,
  countryCode: string
): number {
  const cLower = cityName.toLowerCase();
  const isHighCost = HIGH_COST_METROS.has(cLower) || countryCode === 'CH';
  const isLowerCostEu = LOWER_COST_EUROPE_COUNTRIES.has(countryCode);

  if (isHighCost) {
    if (beds <= 0) return 850;
    if (beds === 1) return 1000;
    if (beds === 2) return 1300;
    if (beds === 3) return 1650;
    return 1900;
  }

  if (isLowerCostEu) {
    if (beds <= 0) return 320;
    if (beds === 1) return 380;
    if (beds === 2) return 480;
    return 600;
  }

  // Standard US & Western/Central European metros (Berlin, Vienna, Hamburg, Chicago, Austin, Madrid, Rome, etc.)
  if (beds <= 0) return 450;
  if (beds === 1) return 550;
  if (beds === 2) return 720;
  if (beds === 3) return 900;
  return 1050;
}

export function evaluateAuthenticity(
  listing: Omit<ApartmentListing, 'familyScore' | 'familyReasons' | 'verificationTier' | 'verificationLabel'>,
  opts: { isPrivateOwner?: boolean; trustHint?: string } = {}
): AuthenticityCheck {
  // 1. Direct from official MIT Campus Housing or corporate landlord API (AvalonBay)
  if (listing.provider === 'mit_campus') {
    return {
      accepted: true,
      tier: 'landlord_direct',
      badgeLabel: 'Verifiziert · Offiziell MIT Campus',
    };
  }

  if (listing.provider === 'avalon') {
    if (listing.priceMin < 900 || !Number.isFinite(listing.lat) || !Number.isFinite(listing.lng)) {
      return { accepted: false, reason: 'Unvollständige Daten', tier: 'landlord_direct', badgeLabel: 'Blockiert' };
    }
    return {
      accepted: true,
      tier: 'landlord_direct',
      badgeLabel: 'Verifiziert · Direkt vom Vermieter',
    };
  }

  // 2. RentCast MLS feed
  if (listing.provider === 'rentcast') {
    if (listing.priceMin < 700 || !Number.isFinite(listing.lat) || !Number.isFinite(listing.lng)) {
      return { accepted: false, reason: 'Unvollständige MLS-Daten', tier: 'verified_portal', badgeLabel: 'Blockiert' };
    }
    return {
      accepted: true,
      tier: 'verified_portal',
      badgeLabel: 'MLS Verifiziert',
    };
  }

  const combinedText = `${listing.title} ${listing.description} ${listing.address}`.trim();

  // Universal multi-language scam, room-share, swap & commercial filter
  for (const rx of SCAM_AND_NON_APARTMENT_PATTERNS) {
    if (rx.test(combinedText)) {
      return {
        accepted: false,
        reason: 'Kein ganzes Apartment / verdächtiges Inserat',
        tier: 'screened_classified',
        badgeLabel: 'Blockiert',
      };
    }
  }

  // Validate coordinates & basic price bounds
  if (
    !Number.isFinite(listing.lat) ||
    !Number.isFinite(listing.lng) ||
    (Math.abs(listing.lat) < 0.1 && Math.abs(listing.lng) < 0.1) ||
    listing.priceEurMin <= 0 ||
    listing.priceEurMin > 35000
  ) {
    return {
      accepted: false,
      reason: 'Ungültige Koordinaten oder Preis',
      tier: 'screened_classified',
      badgeLabel: 'Blockiert',
    };
  }

  const minEur = getMinRealisticEurPrice(listing.bedroomsMin, listing.city, listing.countryCode);

  // 3. Regulated / Verified Portals (USA & Europe)
  const VERIFIED_PORTALS = new Set([
    'zumper',
    'immowelt',
    'flatfox',
    'rightmove',
    'bienici',
    'housinganywhere',
    'flatio',
    'willhaben',
  ]);

  if (VERIFIED_PORTALS.has(listing.provider)) {
    // Reject listings with 0 photos on portals
    if (listing.images.length === 0) {
      return {
        accepted: false,
        reason: 'Keine echten Fotos vorhanden',
        tier: 'verified_portal',
        badgeLabel: 'Blockiert',
      };
    }

    // Strict realistic regional floor
    if (listing.priceEurMin < minEur) {
      return {
        accepted: false,
        reason: 'Unrealistischer Lockpreis',
        tier: 'verified_portal',
        badgeLabel: 'Blockiert',
      };
    }

    // Sanity check EUR/m² ratio if living area is known
    if (listing.sqmMin && listing.sqmMin > 12) {
      const eurPerSqm = listing.priceEurMin / listing.sqmMin;
      if (eurPerSqm < 4.5 || eurPerSqm > 220) {
        return {
          accepted: false,
          reason: 'Unrealistisches Preis-/Flächen-Verhältnis',
          tier: 'verified_portal',
          badgeLabel: 'Blockiert',
        };
      }
    }

    // Private listings on open portals (Willhaben private / Immowelt private) are classified as screened_classified
    // so "Fake-Anbieter ausblenden / Nur verifizierte Anbieter" shows ONLY commercial/regulated agencies & verified portals!
    if (opts.isPrivateOwner) {
      if (listing.images.length < 2) {
        return {
          accepted: false,
          reason: 'Privatanzeige mit < 2 Fotos',
          tier: 'screened_classified',
          badgeLabel: 'Blockiert',
        };
      }
      return {
        accepted: true,
        tier: 'screened_classified',
        badgeLabel: 'Geprüfte Privatanzeige',
      };
    }

    const portalBadge =
      opts.trustHint ||
      (listing.provider === 'zumper'
        ? listing.buildingName
          ? 'Verifiziertes Gebäude'
          : 'Verifiziertes Portal'
        : listing.provider === 'immowelt'
          ? 'Immowelt · Gewerblich verifiziert'
          : listing.provider === 'willhaben'
            ? 'Willhaben · Gewerblich verifiziert'
            : listing.provider === 'flatfox'
              ? 'Flatfox · Schweiz verifiziert'
              : listing.provider === 'rightmove'
                ? 'Rightmove · UK Makler verifiziert'
                : listing.provider === 'bienici'
                  ? "Bien'ici · Frankreich verifiziert"
                  : listing.provider === 'housinganywhere'
                    ? 'HousingAnywhere · Verifiziert'
                    : 'Flatio · Verifiziert');

    return {
      accepted: true,
      tier: 'verified_portal',
      badgeLabel: portalBadge,
    };
  }

  // 4. Craigslist (Strictest Anti-Fake / Anti-Scam screening; hidden by default when verifiedOnly = true)
  if (listing.images.length < 2) {
    return {
      accepted: false,
      reason: 'Zu wenige Fotos (< 2)',
      tier: 'screened_classified',
      badgeLabel: 'Blockiert',
    };
  }

  if (listing.priceEurMin < minEur * 1.1) {
    return {
      accepted: false,
      reason: 'Unrealistischer Lockpreis',
      tier: 'screened_classified',
      badgeLabel: 'Blockiert',
    };
  }

  // Reject spammy ALL-CAPS shouting
  const letters = listing.title.replace(/[^a-zA-ZäöüÄÖÜ]/g, '');
  const upperLetters = listing.title.replace(/[^A-ZÄÖÜ]/g, '');
  if (letters.length >= 16 && upperLetters.length / letters.length > 0.72 && /[★☆$€!]{3,}/.test(listing.title)) {
    return {
      accepted: false,
      reason: 'Spam-Muster erkannt',
      tier: 'screened_classified',
      badgeLabel: 'Blockiert',
    };
  }

  if (listing.sqmMin && listing.sqmMin > 12) {
    const eurPerSqm = listing.priceEurMin / listing.sqmMin;
    if (eurPerSqm < 6 || eurPerSqm > 220) {
      return {
        accepted: false,
        reason: 'Unrealistisches Preis-/Flächen-Verhältnis',
        tier: 'screened_classified',
        badgeLabel: 'Blockiert',
      };
    }
  }

  if (listing.title.trim().length < 10) {
    return {
      accepted: false,
      reason: 'Unvollständiger Titel',
      tier: 'screened_classified',
      badgeLabel: 'Blockiert',
    };
  }

  return {
    accepted: true,
    tier: 'screened_classified',
    badgeLabel: 'Anti-Fake geprüft (Kleinanzeige)',
  };
}
