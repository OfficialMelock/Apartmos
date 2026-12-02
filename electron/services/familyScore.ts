import { ApartmentListing } from '../../shared/types';

const TOP_FAMILY_AREAS: Record<string, { bonus: number; label: string }> = {
  brookline: { bonus: 22, label: 'Top-Familiengemeinde Brookline' },
  newton: { bonus: 22, label: 'Top-Schulen & Grünflächen (Newton)' },
  lexington: { bonus: 22, label: 'Erstklassige Schulen (Lexington)' },
  belmont: { bonus: 21, label: 'Ruhiges Familienviertel Belmont' },
  needham: { bonus: 21, label: 'Familienfreundliches Needham' },
  wellesley: { bonus: 21, label: 'Familienfreundliches Wellesley' },
  arlington: { bonus: 20, label: 'Beliebt bei Familien (Arlington)' },
  winchester: { bonus: 20, label: 'Familienfreundliches Winchester' },
  'jamaica plain': { bonus: 20, label: 'Grünes Familienviertel Jamaica Plain' },
  cambridge: { bonus: 19, label: 'Familien- & Bildungsstadt Cambridge' },
  roslindale: { bonus: 19, label: 'Familienfreundliches Roslindale' },
  'west roxbury': { bonus: 19, label: 'Ruhige Wohnlage West Roxbury' },
  charlestown: { bonus: 18, label: 'Historisch & familienfreundlich (Charlestown)' },
  watertown: { bonus: 18, label: 'Gute Familienlage Watertown' },
  dedham: { bonus: 18, label: 'Familienlage nahe Costco (Dedham)' },
  somerville: { bonus: 17, label: 'Lebendiges Familienviertel Somerville' },
  'back bay': { bonus: 17, label: 'Zentral & sicher (Back Bay)' },
  'south end': { bonus: 17, label: 'Parks & Spielplätze (South End)' },
  'beacon hill': { bonus: 17, label: 'Ruhige Spitzenlage Beacon Hill' },
  medford: { bonus: 16, label: 'Familienfreundliches Medford' },
  waltham: { bonus: 16, label: 'Gute Familienlage Waltham' },
  quincy: { bonus: 15, label: 'Familienfreundliches Quincy' },
  melrose: { bonus: 18, label: 'Beliebte Familienlage Melrose' },
  milton: { bonus: 19, label: 'Grüne Familienlage Milton' },
  brighton: { bonus: 14, label: 'Parks & gute Anbindung (Brighton)' },
  'south boston': { bonus: 14, label: 'Strand & Parks (South Boston)' },
  seaport: { bonus: 14, label: 'Modern & sicher (Seaport)' },
  everett: { bonus: 13, label: 'Direkt bei Costco (Everett)' },
  malden: { bonus: 14, label: 'Gute ÖPNV-Familienlage (Malden)' },
  natick: { bonus: 18, label: 'Familienfreundliches Natick' },
  burlington: { bonus: 16, label: 'Familienfreundliches Burlington' },
  woburn: { bonus: 15, label: 'Familienfreundliches Woburn' },
  // Europe family-friendly neighborhoods
  'prenzlauer berg': { bonus: 21, label: 'Top-Familienkiez Prenzlauer Berg' },
  charlottenburg: { bonus: 19, label: 'Grünes Familienviertel Charlottenburg' },
  zehlendorf: { bonus: 21, label: 'Ruhige Familienlage Zehlendorf' },
  pankow: { bonus: 19, label: 'Beliebt bei Familien (Pankow)' },
  schwabing: { bonus: 20, label: 'Familienfreundliches Schwabing' },
  bogenhausen: { bonus: 21, label: 'Ruhiges Familienviertel Bogenhausen' },
  neuhausen: { bonus: 19, label: 'Beliebte Familienlage Neuhausen' },
  eppendorf: { bonus: 20, label: 'Top-Familienviertel Eppendorf' },
  eimsbüttel: { bonus: 19, label: 'Familienfreundliches Eimsbüttel' },
  hietzing: { bonus: 21, label: 'Grüne Familienlage Hietzing' },
  döbling: { bonus: 21, label: 'Ruhiges Familienviertel Döbling' },
  seefeld: { bonus: 20, label: 'Seenähe & Familienlage Seefeld' },
  wiedikon: { bonus: 19, label: 'Beliebtes Familienquartier Wiedikon' },
  richmond: { bonus: 21, label: 'Parks & Top-Schulen (Richmond)' },
  greenwich: { bonus: 19, label: 'Familienfreundliches Greenwich' },
  kensington: { bonus: 19, label: 'Zentrale Familienlage Kensington' },
  'oud-zuid': { bonus: 20, label: 'Familienviertel Oud-Zuid' },
  batignolles: { bonus: 19, label: 'Familienviertel Batignolles' },
  neuilly: { bonus: 21, label: 'Ruhige Familienlage Neuilly' },
  chamartín: { bonus: 19, label: 'Familienviertel Chamartín' },
  eixample: { bonus: 18, label: 'Beliebte Familienlage Eixample' },
};

export function scoreFamilyFriendliness(
  listing: Omit<ApartmentListing, 'familyScore' | 'familyReasons' | 'verificationTier' | 'verificationLabel'>
): { familyScore: number; familyReasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // 1. Bedrooms (max 30)
  const beds = Math.max(listing.bedroomsMin, listing.bedroomsMax);
  if (beds >= 3) {
    score += 30;
    reasons.push('3+ Schlafzimmer — viel Platz für Eltern & Kind');
  } else if (beds >= 2) {
    score += 26;
    reasons.push('2 Schlafzimmer — ideal für Familie mit Kind');
  } else if (beds >= 1) {
    score += 8;
  }

  // 2. Area in sqm (max 20)
  const sqm = listing.sqmMax ?? listing.sqmMin;
  if (sqm !== null) {
    if (sqm >= 95) {
      score += 20;
      reasons.push(`Großzügige Wohnfläche (${sqm} m²)`);
    } else if (sqm >= 75) {
      score += 15;
      reasons.push(`Familientaugliche Größe (${sqm} m²)`);
    } else if (sqm >= 60) {
      score += 9;
    }
  } else if (beds >= 2) {
    // Unknown sqft on a 2+ bed listing — modest neutral credit
    score += 10;
  }

  // 3. Neighborhood / City reputation for families (max 22)
  const locText = `${listing.neighborhood} ${listing.city} ${listing.address}`.toLowerCase();
  let areaBonus = 0;
  let areaReason = '';
  for (const [key, info] of Object.entries(TOP_FAMILY_AREAS)) {
    if (locText.includes(key) && info.bonus > areaBonus) {
      areaBonus = info.bonus;
      areaReason = info.label;
    }
  }
  if (areaBonus > 0) {
    score += areaBonus;
    reasons.push(areaReason);
  } else {
    score += 8;
  }

  // 4. Family-centric amenities & text signals (max 28)
  const combinedText = `${listing.title} ${listing.description} ${listing.amenities.join(' ')}`.toLowerCase();
  let amenityPts = 0;

  if (listing.inUnitLaundry) {
    amenityPts += 7;
    reasons.push('Eigene Waschmaschine / Trockner');
  }
  if (listing.parkingAvailable) {
    amenityPts += 6;
    reasons.push('Parkplatz / Garage vorhanden');
  }
  if (listing.dishwasher) amenityPts += 3;
  if (listing.airConditioning) amenityPts += 3;
  if (listing.outdoorSpace) {
    amenityPts += 4;
    reasons.push('Balkon, Terrasse oder Garten');
  }
  if (listing.smokeFree) amenityPts += 2;
  if (listing.noBrokerFee) {
    amenityPts += 2;
    reasons.push('Ohne Maklergebühr');
  }
  if (/playground|spielplatz|park|school|family|yard|backyard|quiet|green\s*line|tot\s*lot|pool|elevator|stroller/i.test(combinedText)) {
    amenityPts += 4;
    if (/playground|park|yard|backyard/i.test(combinedText)) {
      reasons.push('Park / Außenanlage erwähnt');
    }
  }

  score += Math.min(28, amenityPts);

  // Small penalty for explicitly student-only/roommate posts
  if (/roommate|shared\s*room|students?\s*only|sublet\s*room|1\s*room\s*in/i.test(combinedText)) {
    score = Math.max(5, score - 30);
  }

  return {
    familyScore: Math.max(0, Math.min(100, Math.round(score))),
    familyReasons: reasons.slice(0, 5),
  };
}
