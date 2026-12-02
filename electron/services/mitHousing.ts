import {
  ApartmentListing,
  BuildingMetadata,
  CostcoWarehouse,
  FeeItem,
  FloorPlanUnit,
  GeoPoint,
  PetPolicyItem,
  Supermarket,
} from '../../shared/types';
import {
  fetchWithTimeout,
  findNearbySupermarkets,
  findNearestCostco,
  haversineKm,
} from './geo';
import { scoreFamilyFriendliness } from './familyScore';

const SQFT_TO_SQM = 0.092903;

interface MitResidenceSpec {
  slug: string;
  name: string;
  buildingCode: string;
  address: string;
  zipCode: string;
  lat: number;
  lng: number;
  familyFocused: boolean;
  couplesAllowed: boolean;
  childrenAllowed: boolean;
  highlights: string[];
  summaryDe: string;
}

const MIT_CAMPUS_RESIDENCES: MitResidenceSpec[] = [
  {
    slug: 'westgate',
    name: 'MIT Westgate (Campus Family Housing)',
    buildingCode: 'W85',
    address: '540 Memorial Dr',
    zipCode: '02139',
    lat: 42.3554,
    lng: -71.1046,
    familyFocused: true,
    couplesAllowed: true,
    childrenAllowed: true,
    highlights: [
      'MIT Familien-Wohnanlage (Paare & Kinder)',
      'Eigener Spielplatz & Kinder-Spielzimmer',
      'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)',
      'MIT High-Speed Internet inklusive',
      'Gemeinschaftsgarten & Grillplatz',
      'Balkon (bei 2-Zimmer-Wohnungen)',
      'On-Site Laundry',
      'Fitnessraum',
      'Keine Maklergebühr',
    ],
    summaryDe:
      'Direkt auf dem MIT West Campus am Charles River: Westgate ist das wichtigste MIT-Familienwohnheim speziell für Paare und Familien mit Kindern — mit eigenem Outdoor-Spielplatz, Indoor-Spielzimmer, Gemeinschaftsgärten und allen Nebenkosten inklusive.',
  },
  {
    slug: 'graduate-tower-at-site-4',
    name: 'MIT Graduate Tower at Site 4 (Kendall Square)',
    buildingCode: 'E37',
    address: '45 Hayward St',
    zipCode: '02142',
    lat: 42.3622,
    lng: -71.0846,
    familyFocused: true,
    couplesAllowed: true,
    childrenAllowed: true,
    highlights: [
      'Neubau direkt am MIT / Kendall Square',
      'Eigene Kita / Childcare Center im Gebäude',
      'Familien-Lounge, Spielzimmer & Spielplatz',
      'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)',
      'MIT High-Speed Internet inklusive',
      'Klimaanlage (A/C)',
      'Fitness- & Yoga-Raum mit Dachterrasse',
      'On-Site Laundry',
      'Aufzug / Barrierefrei',
      'Keine Maklergebühr',
    ],
    summaryDe:
      'Modernstes MIT-Campus-Hochhaus direkt am Kendall Square für Familien, Paare und Einzelpersonen — mit eigener Kita (Childcare Center) direkt im Gebäude, Familien-Lounge, Kinderspielzimmer, Spielplatz und allen Nebenkosten inklusive.',
  },
  {
    slug: 'edgerton-house',
    name: 'MIT Edgerton House (Campus)',
    buildingCode: 'NW10',
    address: '143 Albany St',
    zipCode: '02139',
    lat: 42.3604,
    lng: -71.0968,
    familyFocused: true,
    couplesAllowed: true,
    childrenAllowed: true,
    highlights: [
      'Historisches MIT-Campus-Gebäude (1–4 Zimmer)',
      'Paare & Familien willkommen (1BR/2BR)',
      'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)',
      'MIT High-Speed Internet inklusive',
      'Direkt am MIT Zesiger Sportzentrum',
      'Schallisolierter Musikraum',
      'On-Site Laundry',
      'Keine Maklergebühr',
    ],
    summaryDe:
      'Direkt auf dem MIT-Campus an der Albany Street: Umbau eines historischen Backstein-Gebäudes mit einzigartigen Grundrissen (1–4 Schlafzimmer), direkt neben dem MIT Sportzentrum — Strom, Heizung, Wasser & Internet inklusive.',
  },
  {
    slug: '70-amherst',
    name: 'MIT 70 Amherst Street (East Campus)',
    buildingCode: 'E2',
    address: '70 Amherst St',
    zipCode: '02142',
    lat: 42.3611,
    lng: -71.0860,
    familyFocused: false,
    couplesAllowed: true,
    childrenAllowed: false,
    highlights: [
      'Direkt am MIT East Campus / Kendall Square',
      '1-Zimmer-Apartments & Einzelzimmer',
      'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)',
      'MIT High-Speed Internet inklusive',
      'Innenhof & Gemeinschaftsküchen',
      'On-Site Laundry',
      'Keine Maklergebühr',
    ],
    summaryDe:
      'Direkt auf dem MIT East Campus nahe Kendall Square und Charles River — inklusive 1-Zimmer-Apartments, Strom, Heizung, Wasser & MIT-Internet.',
  },
  {
    slug: 'tang-hall',
    name: 'MIT Tang Hall (Charles River Campus)',
    buildingCode: 'W84',
    address: '550 Memorial Dr',
    zipCode: '02139',
    lat: 42.3547,
    lng: -71.1066,
    familyFocused: false,
    couplesAllowed: false,
    childrenAllowed: false,
    highlights: [
      'MIT West Campus mit Charles-River-Blick',
      'Direkt neben Westgate & Spielplätzen',
      'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)',
      'MIT High-Speed Internet inklusive',
      'On-Site Laundry & Fitness',
      'Keine Maklergebühr',
    ],
    summaryDe:
      '24-stöckiges MIT-Hochhaus direkt am Charles River neben Westgate mit Panorama-Blick über Boston (hauptsächlich für Singles / WGs) — alle Nebenkosten inklusive.',
  },
  {
    slug: 'sidney-pacific',
    name: 'MIT Sidney-Pacific (Campus)',
    buildingCode: 'NW86',
    address: '70 Pacific St',
    zipCode: '02139',
    lat: 42.3555,
    lng: -71.0997,
    familyFocused: false,
    couplesAllowed: true,
    childrenAllowed: false,
    highlights: [
      'Größte MIT Graduate Residence',
      'Effizienz- & 1–2-Zimmer-Apartments',
      'Klimaanlage (A/C)',
      'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)',
      'MIT High-Speed Internet inklusive',
      'Innenhof, Fitness & Lernräume',
      'Keine Maklergebühr',
    ],
    summaryDe:
      'Moderne MIT-Campus-Wohnanlage mit Klimaanlage, Innenhof, Fitnessraum und direkter Nähe zu Trader Joe’s, Whole Foods und MIT-Gebäuden.',
  },
  {
    slug: 'ashdown-house',
    name: 'MIT Ashdown House (Campus)',
    buildingCode: 'NW35',
    address: '235 Albany St',
    zipCode: '02139',
    lat: 42.3552,
    lng: -71.1030,
    familyFocused: false,
    couplesAllowed: true,
    childrenAllowed: false,
    highlights: [
      'MIT West Campus (Albany St)',
      'Effizienz-Apartments & Suiten',
      'Klimaanlage (A/C)',
      'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)',
      'MIT High-Speed Internet inklusive',
      'Innenhof, Fitness & Kaffeehaus',
      'Keine Maklergebühr',
    ],
    summaryDe:
      'Beliebte MIT-Campus-Wohnanlage an der Albany Street mit Innenhof, Klimaanlage, eigenen Apartments und allen Nebenkosten im Preis enthalten.',
  },
  {
    slug: 'the-warehouse',
    name: 'MIT The Warehouse (Campus)',
    buildingCode: 'NW30',
    address: '224 Albany St',
    zipCode: '02139',
    lat: 42.3563,
    lng: -71.1016,
    familyFocused: false,
    couplesAllowed: true,
    childrenAllowed: false,
    highlights: [
      'MIT Loft-Apartments (Albany St)',
      'Hohe Decken & Lichthof-Atrium',
      'Klimaanlage (A/C)',
      'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)',
      'MIT High-Speed Internet inklusive',
      'Keine Maklergebühr',
    ],
    summaryDe:
      'Stilvoll umgebautes MIT-Loftgebäude mit zentralem Atrium direkt auf dem Campus — Strom, Heizung, Wasser & Internet im Mietpreis enthalten.',
  },
];

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#8217;|&#039;/g, "'")
    .replace(/&#8211;|&#8212;/g, '–')
    .replace(/&quot;/g, '"')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBedsFromUnitName(name: string): number {
  const lower = name.toLowerCase();
  if (/efficiency|studio|single/i.test(lower)) return 0;
  if (/4[- ]?bed|four[- ]?bed/i.test(lower)) return 4;
  if (/3[- ]?bed|three[- ]?bed/i.test(lower)) return 3;
  if (/2[- ]?bed|two[- ]?bed/i.test(lower)) return 2;
  if (/1[- ]?bed|one[- ]?bed/i.test(lower)) return 1;
  return 1;
}

function pickBestFloorplanImage(unitName: string, fpImages: string[]): string | null {
  if (!fpImages.length) return null;
  const lower = unitName.toLowerCase();
  const isFurnished = lower.includes('furnished') && !lower.includes('unfurnished');
  const tokens: string[] = [];
  if (/4[- ]?bed|four/i.test(lower)) tokens.push('four', '4-bed', '4br');
  else if (/3[- ]?bed|three/i.test(lower)) tokens.push('three', '3-bed', '3br');
  else if (/2[- ]?bed|two/i.test(lower)) tokens.push('two-bed', '2-bed', '2br');
  else if (/1[- ]?bed|one/i.test(lower)) tokens.push('one-bed', '1-bed', '1br');
  else if (/efficiency|studio/i.test(lower)) tokens.push('efficiency', 'studio');
  else if (/single/i.test(lower)) tokens.push('single');

  const candidates = fpImages.filter((u) => tokens.some((t) => u.toLowerCase().includes(t)));
  if (candidates.length > 0) {
    if (isFurnished) {
      const furn = candidates.find((u) => u.toLowerCase().includes('furnished'));
      if (furn) return furn;
    }
    const unfurn = candidates.find((u) => !u.toLowerCase().includes('furnished'));
    return unfurn || candidates[0];
  }
  return null;
}

function parseMitResidenceHtml(
  spec: MitResidenceSpec,
  html: string
): { units: FloorPlanUnit[]; photos: string[]; floorplanImgs: string[] } {
  const clean = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');

  // Extract official MIT photos vs 2D floorplans
  const imgMatches = [
    ...clean.matchAll(/<img[^>]+src="(https:\/\/graduatehousing\.mit\.edu\/wp-content\/uploads\/[^"]+)"[^>]*>/gi),
  ];
  const photos: string[] = [];
  const floorplanImgs: string[] = [];
  const seenImg = new Set<string>();

  for (const m of imgMatches) {
    const baseUrl = m[1].replace(/-\d+x\d+(?=\.[a-z]+$)/i, '');
    const low = baseUrl.toLowerCase();
    if (seenImg.has(baseUrl)) continue;
    if (
      low.endsWith('.svg') ||
      /logo|icon|arrow|star|twitter|facebook|instagram|staticmap|bubbles|ashdown-3-bed-suite/i.test(low)
    ) {
      // Skip unrelated shared icons/nav images (note Ashdown-3-bed-suite appears in site nav on other pages unless slug is ashdown)
      if (!(spec.slug === 'ashdown-house' && low.includes('ashdown-3-bed-suite'))) {
        continue;
      }
    }
    seenImg.add(baseUrl);

    if (
      /two-bed|one-bed|efficiency|four-bed|three-bed|single-room|quad|suite|floor|plan/i.test(low) &&
      low.endsWith('.png')
    ) {
      floorplanImgs.push(baseUrl);
    } else if (!/image\.png$/i.test(low)) {
      photos.push(baseUrl);
    }
  }

  // Parse unit rows from stripped lines
  // Format on MIT pages:
  //   "2-Bedroom Apt. ~660 sf $2,570*"  OR separate lines:
  //   "2-Bedroom Apt." | "~660 sf" | "$2,570*" | "60" | "Private apartment for one family..."
  const textLines = clean
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|td|th|h[1-6])>/gi, '\n')
    .split('\n')
    .map((l) => decodeHtml(l))
    .filter((l) => l.length > 0);

  const units: FloorPlanUnit[] = [];
  const seenUnits = new Set<string>();

  for (let i = 0; i < textLines.length; i++) {
    const line = textLines[i];
    // Pattern A: compact header line like "2-Bedroom Apt. ~660 sf $2,570*"
    const mCompact = line.match(
      /^([A-Za-z0-9\-\s()./]+?)\s+~?([\d,]{3,4})\s*sf\s+\$([\d,]{3,5})\*?/i
    );
    if (mCompact) {
      const name = mCompact[1].trim();
      const sqft = parseInt(mCompact[2].replace(/,/g, ''), 10);
      const price = parseInt(mCompact[3].replace(/,/g, ''), 10);
      const descLine =
        textLines[i + 1] && textLines[i + 1].length > 25 && !textLines[i + 1].startsWith('$')
          ? textLines[i + 1]
          : '';
      let qty: number | null = null;
      for (let j = i + 1; j <= Math.min(textLines.length - 1, i + 4); j++) {
        const qm = textLines[j].match(/^QTY:?\s*(\d+)$/i);
        if (qm) {
          qty = parseInt(qm[1], 10);
          break;
        }
        if (textLines[j] === 'QTY:' && /^\d+$/.test(textLines[j + 1] || '')) {
          qty = parseInt(textLines[j + 1], 10);
          break;
        }
      }
      const key = `${name.toLowerCase()}-${price}`;
      if (!seenUnits.has(key) && price >= 800 && price <= 10000) {
        seenUnits.add(key);
        const beds = parseBedsFromUnitName(name);
        const halfBaths = /half bathroom/i.test(descLine) ? 1 : 0;
        const unitAmenities = [
          'Strom, Heizung & Warmwasser inkl.',
          'MIT High-Speed Internet inkl.',
          'Keine Maklergebühr',
        ];
        if (/furnished/i.test(name) && !/unfurnished/i.test(name)) unitAmenities.push('Möbliert');
        else if (/unfurnished/i.test(name)) unitAmenities.push('Unmöbliert');
        if (/balcony/i.test(descLine)) unitAmenities.push('Balkon');
        if (/family/i.test(descLine)) unitAmenities.push('Für Familien geeignet');
        if (/couple/i.test(descLine)) unitAmenities.push('Für Paare geeignet');
        if (/kitchen/i.test(descLine)) unitAmenities.push('Eigene Küche');

        units.push({
          name,
          beds,
          baths: 1,
          halfBaths,
          sqft: sqft > 100 ? sqft : null,
          sqm: sqft > 100 ? Math.round(sqft * SQFT_TO_SQM) : null,
          price,
          availableDate: 'MIT Housing Portal (Zyklen / Self-Selection)',
          floorPlanImage: pickBestFloorplanImage(name, floorplanImgs),
          activeUnitCount: qty,
          leaseTermRange: 'Akademisches Jahr (verlängerbar)',
          amenities: unitAmenities,
          description: descLine || null,
          isWaitlist: false,
        });
      }
      continue;
    }

    // Pattern B: multi-line table row: line=name, next="~660 sf", next="$2,570*"
    if (
      i + 2 < textLines.length &&
      /^~?[\d,]{3,4}\s*sf$/i.test(textLines[i + 1]) &&
      /^\$[\d,]{3,5}\*?$/.test(textLines[i + 2])
    ) {
      const name = line;
      const sqft = parseInt(textLines[i + 1].replace(/[^0-9]/g, ''), 10);
      const price = parseInt(textLines[i + 2].replace(/[^0-9]/g, ''), 10);
      const qtyLine = /^\d+$/.test(textLines[i + 3] || '') ? parseInt(textLines[i + 3], 10) : null;
      const descLine =
        qtyLine !== null
          ? textLines[i + 4] && textLines[i + 4].length > 25
            ? textLines[i + 4]
            : ''
          : textLines[i + 3] && textLines[i + 3].length > 25
            ? textLines[i + 3]
            : '';

      const key = `${name.toLowerCase()}-${price}`;
      if (!seenUnits.has(key) && price >= 800 && price <= 10000 && name.length < 70) {
        seenUnits.add(key);
        const beds = parseBedsFromUnitName(name);
        const halfBaths = /half bathroom/i.test(descLine) ? 1 : 0;
        const unitAmenities = [
          'Strom, Heizung & Warmwasser inkl.',
          'MIT High-Speed Internet inkl.',
          'Keine Maklergebühr',
        ];
        if (/furnished/i.test(name) && !/unfurnished/i.test(name)) unitAmenities.push('Möbliert');
        else if (/unfurnished/i.test(name)) unitAmenities.push('Unmöbliert');
        if (/balcony/i.test(descLine)) unitAmenities.push('Balkon');
        if (/family/i.test(descLine)) unitAmenities.push('Für Familien geeignet');
        if (/couple/i.test(descLine)) unitAmenities.push('Für Paare geeignet');
        if (/kitchen/i.test(descLine)) unitAmenities.push('Eigene Küche');

        units.push({
          name,
          beds,
          baths: 1,
          halfBaths,
          sqft: sqft > 100 ? sqft : null,
          sqm: sqft > 100 ? Math.round(sqft * SQFT_TO_SQM) : null,
          price,
          availableDate: 'MIT Housing Portal (Zyklen / Self-Selection)',
          floorPlanImage: pickBestFloorplanImage(name, floorplanImgs),
          activeUnitCount: qtyLine,
          leaseTermRange: 'Akademisches Jahr (verlängerbar)',
          amenities: unitAmenities,
          description: descLine || null,
          isWaitlist: false,
        });
      }
    }
  }

  // Sort family-largest/2BR first or by beds asc
  units.sort((a, b) => a.beds - b.beds || a.price - b.price);

  return { units, photos, floorplanImgs };
}

export async function fetchMitCampusListings(
  center: GeoPoint,
  costcos: CostcoWarehouse[],
  supermarkets: Supermarket[],
  usdToEurRate = 0.92
): Promise<ApartmentListing[]> {
  // Only load MIT Campus Housing when searching Boston / Cambridge metro area
  if (haversineKm(center.lat, center.lng, 42.3601, -71.0920) > 45) {
    return [];
  }

  const results = await Promise.all(
    MIT_CAMPUS_RESIDENCES.map(async (spec) => {
      const url = `https://graduatehousing.mit.edu/${spec.slug}/`;
      try {
        const res = await fetchWithTimeout(url, {}, 12000);
        if (!res.ok) return null;
        const html = await res.text();
        const { units, photos, floorplanImgs } = parseMitResidenceHtml(spec, html);
        if (!units.length) return null;

        const prices = units.map((u) => u.price);
        const beds = units.map((u) => u.beds);
        const sqfts = units.map((u) => u.sqft).filter((s): s is number => !!s && s > 100);
        const sqftMin = sqfts.length ? Math.min(...sqfts) : null;
        const sqftMax = sqfts.length ? Math.max(...sqfts) : null;

        const costco = findNearestCostco(spec.lat, spec.lng, costcos);
        const nearMarkets = findNearbySupermarkets(spec.lat, spec.lng, supermarkets, 8);
        const images = [...photos, ...floorplanImgs].slice(0, 12);

        const base = {
          id: `mit-${spec.slug}`,
          provider: 'mit_campus' as const,
          providerLabel: 'MIT Campus',
          title: spec.name,
          buildingName: `${spec.name} (${spec.buildingCode})`,
          address: `${spec.address} (${spec.buildingCode})`,
          neighborhood: 'MIT Campus · Cambridge',
          city: 'Cambridge',
          state: 'MA',
          countryCode: 'US',
          zipCode: spec.zipCode,
          lat: spec.lat,
          lng: spec.lng,
          currency: 'USD' as const,
          priceMin: Math.min(...prices),
          priceMax: Math.max(...prices),
          priceEurMin: Math.round(Math.min(...prices) * usdToEurRate),
          bedroomsMin: Math.min(...beds),
          bedroomsMax: Math.max(...beds),
          bathroomsMin: 1,
          bathroomsMax: 1,
          sqftMin,
          sqftMax,
          sqmMin: sqftMin ? Math.round(sqftMin * SQFT_TO_SQM) : null,
          sqmMax: sqftMax ? Math.round(sqftMax * SQFT_TO_SQM) : null,
          images,
          url,
          description: `${spec.summaryDe}\n\nHinweis: Offizielles MIT On-Campus Graduate & Family Housing (Strom, Heizung, Warmwasser & MIT High-Speed Internet in der Miete enthalten; Berechtigung für MIT-Studierende / Familien über graduatehousing.mit.edu).`,
          amenities: spec.highlights,
          petsAllowed: false,
          noBrokerFee: true,
          inUnitLaundry: false,
          parkingAvailable: true,
          airConditioning: spec.highlights.some((h) => /klima|a\/c/i.test(h)),
          dishwasher: spec.slug === 'graduate-tower-at-site-4',
          outdoorSpace:
            spec.slug === 'westgate' ||
            spec.slug === 'graduate-tower-at-site-4' ||
            spec.slug === 'sidney-pacific' ||
            spec.slug === 'ashdown-house',
          smokeFree: true,
          availableDate: 'Über MIT Housing Portal',
          listedAt: Date.now(),
          phone: '(617) 253-2811',
          rating: null,
          units,
          costcoDistanceKm: costco.roadKm,
          costcoStraightKm: costco.straightKm,
          nearestCostco: costco.warehouse,
          supermarketDistanceKm: nearMarkets[0]?.distanceKm ?? null,
          nearestSupermarket: nearMarkets[0] ?? null,
          nearbySupermarkets: nearMarkets,
        };

        const fam = scoreFamilyFriendliness(base);
        // Boost genuine MIT dedicated family residences (Westgate & Site 4) so they shine for families with a child!
        let familyScore = fam.familyScore;
        const familyReasons = [...fam.familyReasons];
        if (spec.childrenAllowed) {
          familyScore = Math.min(100, Math.max(familyScore, spec.slug === 'westgate' || spec.slug === 'graduate-tower-at-site-4' ? 94 : 84));
          if (spec.slug === 'graduate-tower-at-site-4') {
            familyReasons.unshift('Kita (Childcare Center) & Spielplatz direkt im Haus');
          } else if (spec.slug === 'westgate') {
            familyReasons.unshift('Offizielles MIT-Familienwohnheim mit Spielplatz & Spielzimmer');
          }
          familyReasons.unshift('Alle Nebenkosten (Strom, Heizung, Wasser, Internet) inklusive');
        } else {
          familyScore = Math.min(familyScore, 45);
        }

        const listing: ApartmentListing = {
          ...base,
          familyScore,
          familyReasons: [...new Set(familyReasons)].slice(0, 5),
          verificationTier: 'landlord_direct',
          verificationLabel: 'Verifiziert · Offiziell MIT Campus',
        };
        return listing;
      } catch {
        return null;
      }
    })
  );

  return results.filter((x): x is ApartmentListing => x !== null);
}

export function getMitBuildingExtraDetails(listing: ApartmentListing): {
  fees: FeeItem[];
  petPolicy: PetPolicyItem[];
  buildingMeta: BuildingMetadata;
} {
  const isSite4 = listing.id.includes('site-4');
  const isWestgate = listing.id.includes('westgate');
  return {
    fees: [
      {
        name: 'Nebenkosten (Strom, Heizung, Warmwasser, MIT-Internet)',
        amountMin: 0,
        amountMax: 0,
        cadence: 'monatlich',
        refundable: 'Im Mietpreis voll inbegriffen',
        required: true,
        description: 'Alle Standard-Nebenkosten sind in den MIT-Mieten bereits enthalten.',
      },
      {
        name: 'MIT House Tax (Gemeinschaftsbeitrag)',
        amountMin: 5,
        amountMax: 5,
        cadence: 'monatlich',
        required: true,
        description: 'Monatlicher Hausbeitrag für Community-Events & Ausstattung.',
      },
      {
        name: 'Maklercourtage (Broker Fee)',
        amountMin: 0,
        amountMax: 0,
        cadence: 'einmalig',
        refundable: 'Keine Maklergebühr — direkt über MIT Housing',
        required: false,
      },
    ],
    petPolicy: [
      {
        type: 'cat',
        allowed: false,
        notes: 'Auf dem MIT-Campus sind Haustiere grundsätzlich nicht gestattet (Ausnahme: anerkannte Assistenztiere).',
      },
    ],
    buildingMeta: {
      managementCompany: 'MIT Housing & Residential Services',
      phone: '(617) 253-2811',
      homepage: listing.url,
      utilitiesIncluded: [
        'Strom (Electricity)',
        'Heizung (Heat)',
        'Warmwasser (Hot Water)',
        'MIT High-Speed Internet',
      ],
      specials: isSite4
        ? ['Eigene Kita (Childcare Center), Familien-Lounge & Spielplatz direkt im Gebäude']
        : isWestgate
          ? ['Offizielle MIT-Familienanlage mit Spielplatz, Indoor-Spielzimmer & Gemeinschaftsgärten']
          : ['Direkt auf dem MIT-Campus · Automatische Lizenzverlängerung während des Programms'],
    },
  };
}
