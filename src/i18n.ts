/* ==========================================================================
   Apartmos 1.1 — Complete Bilingual i18n Engine (DE <-> EN)
   - Auto-detects OS / browser locale on first start (DE for de-*, EN else)
   - Lossless WeakMap + MutationObserver engine preserving original DE sources
   - Translates static & dynamic React text nodes, attributes, document title,
     map markers/popups, provider badges/messages & native confirm/alert dialogs
   ========================================================================== */

export type Lang = 'de' | 'en';
export type LangChangeListener = (lang: Lang) => void;

type PatternReplacer = string | ((substring: string, ...args: string[]) => string);

const STORAGE_KEY = 'apartmos_lang';
const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'] as const;

const WEEKDAY_DE_TO_EN: Record<string, string> = {
  Mo: 'Mon',
  Di: 'Tue',
  Mi: 'Wed',
  Do: 'Thu',
  Fr: 'Fri',
  Sa: 'Sat',
  So: 'Sun',
};

const CITY_COUNTRY_DE_TO_EN: Array<[RegExp, string]> = [
  [/(?<!\p{L})München(?!\p{L})/gu, 'Munich'],
  [/(?<!\p{L})Wien(?!\p{L})/gu, 'Vienna'],
  [/(?<!\p{L})Zürich(?!\p{L})/gu, 'Zurich'],
  [/(?<!\p{L})Köln(?!\p{L})/gu, 'Cologne'],
  [/(?<!\p{L})Nürnberg(?!\p{L})/gu, 'Nuremberg'],
  [/(?<!\p{L})Genf(?!\p{L})/gu, 'Geneva'],
  [/(?<!\p{L})Rom(?!\p{L})/gu, 'Rome'],
  [/(?<!\p{L})Mailand(?!\p{L})/gu, 'Milan'],
  [/(?<!\p{L})Florenz(?!\p{L})/gu, 'Florence'],
  [/(?<!\p{L})Neapel(?!\p{L})/gu, 'Naples'],
  [/(?<!\p{L})Venedig(?!\p{L})/gu, 'Venice'],
  [/(?<!\p{L})Lissabon(?!\p{L})/gu, 'Lisbon'],
  [/(?<!\p{L})Prag(?!\p{L})/gu, 'Prague'],
  [/(?<!\p{L})Warschau(?!\p{L})/gu, 'Warsaw'],
  [/(?<!\p{L})Brüssel(?!\p{L})/gu, 'Brussels'],
  [/(?<!\p{L})Kopenhagen(?!\p{L})/gu, 'Copenhagen'],
  [/(?<!\p{L})Athen(?!\p{L})/gu, 'Athens'],
  [/(?<!\p{L})Deutschland(?!\p{L})/gu, 'Germany'],
  [/(?<!\p{L})Österreich(?!\p{L})/gu, 'Austria'],
  [/(?<!\p{L})Schweiz(?!\p{L})/gu, 'Switzerland'],
  [/(?<!\p{L})Frankreich(?!\p{L})/gu, 'France'],
  [/(?<!\p{L})Niederlande(?!\p{L})/gu, 'Netherlands'],
  [/(?<!\p{L})Spanien(?!\p{L})/gu, 'Spain'],
  [/(?<!\p{L})Italien(?!\p{L})/gu, 'Italy'],
  [/(?<!\p{L})Tschechien(?!\p{L})/gu, 'Czechia'],
  [/(?<!\p{L})Irland(?!\p{L})/gu, 'Ireland'],
  [/(?<!\p{L})Schweden(?!\p{L})/gu, 'Sweden'],
  [/(?<!\p{L})Norwegen(?!\p{L})/gu, 'Norway'],
  [/(?<!\p{L})Dänemark(?!\p{L})/gu, 'Denmark'],
  [/(?<!\p{L})Polen(?!\p{L})/gu, 'Poland'],
  [/(?<!\p{L})Belgien(?!\p{L})/gu, 'Belgium'],
];

function translateCityLabel(label: string): string {
  let out = label;
  for (const [rx, rep] of CITY_COUNTRY_DE_TO_EN) {
    out = out.replace(rx, rep);
  }
  return out;
}

// Exact normalized German -> English dictionary (covers 100% of static UI, React segments,
// provider labels, authenticity badges, family score reasons & MIT Campus housing copy)
export const DE_TO_EN: Record<string, string> = {
  // Document / window title
  'Apartmos — Wohnungsfinder für USA & Europa': 'Apartmos — Apartment Finder for USA & Europe',

  // TitleBar
  Anbieter: 'providers',
  'Wohnungen & Karte': 'Listings & Map',
  'Vollbild-Karte': 'Full-Screen Map',
  Favoriten: 'Favorites',
  'Ausgewählte Wohnungen vergleichen': 'Compare selected apartments',
  Vergleich: 'Compare',
  'Live-Angebote neu laden': 'Reload live listings',
  'Helles Design': 'Light Theme',
  'Dunkles Design': 'Dark Theme',
  'Sprache wechseln (Deutsch / Englisch)': 'Switch language (German / English)',
  'Projekt freiwillig auf Ko-fi unterstützen': 'Voluntarily support this project on Ko-fi',
  'Einstellungen & API-Keys': 'Settings & API Keys',
  Minimieren: 'Minimize',
  Verkleinern: 'Restore',
  Maximieren: 'Maximize',
  Schließen: 'Close',

  // SearchBar
  Filter: 'Filters',
  'Stadt in USA oder Europa (z. B. Boston, Berlin, London…)':
    'City in USA or Europe (e.g. Boston, Berlin, London…)',
  '🇺🇸 USA — Alle 50 Bundesstaaten': '🇺🇸 USA — All 50 States',
  '🇪🇺 Europa — Alle Länder': '🇪🇺 Europe — All Countries',
  'Tipp: Du kannst jede beliebige Stadt in den USA oder Europa eintippen & Enter drücken.':
    'Tip: Type any city in the USA or Europe and press Enter.',
  'Inkl. Brookline, Cambridge, Somerville, Newton, Quincy, Waltham, Everett, Medford, Dedham':
    'Incl. Brookline, Cambridge, Somerville, Newton, Quincy, Waltham, Everett, Medford, Dedham',
  '+ Großraum': '+ Metro Area',
  'Arbeitsstelle (optional) → zeigt km an': 'Workplace (optional) → shows distance in km',
  'Arbeitsstelle entfernen': 'Remove workplace',
  'Gefundene Adressen (klicken zum Übernehmen)': 'Matching addresses (click to select)',
  'Beliebte Boston Arbeitsstandorte (oder Adresse tippen)':
    'Popular Boston work locations (or type an address)',
  'Tippe deine genaue Arbeitsadresse oder Firma in': 'Type your exact work address or company in',
  'der Stadt': 'the city',
  'ein (mind. 3 Zeichen) — weltweit in USA & Europa.':
    '(min. 3 chars) — anywhere in the USA & Europe.',
  'Optimiert für Familie mit Frau & Kind (2+ Schlafzimmer, familienfreundliche Lage)':
    'Optimized for families (2+ bedrooms, family-friendly neighborhood)',
  Familie: 'Family',
  'Aktiv: Zeigt ausschließlich verifizierte Vermieter & Gebäude (AvalonBay, Zumper, MLS) — keine Kleinanzeigen':
    'Active: Shows only verified landlords & buildings (AvalonBay, Zumper, MLS) — no classifieds',
  'Nur Verifizierte': 'Verified Only',
  Supermärkte: 'Supermarkets',
  'Lädt…': 'Loading…',
  Suchen: 'Search',

  // European city/country names in presets & metadata
  München: 'Munich',
  Wien: 'Vienna',
  Zürich: 'Zurich',
  Rom: 'Rome',
  Lissabon: 'Lisbon',
  Prag: 'Prague',
  Deutschland: 'Germany',
  Österreich: 'Austria',
  Schweiz: 'Switzerland',

  // App workspace header, sort & empty/loading states
  'Starte Live-Wohnungssuche (USA & Europa)…': 'Starting live apartment search (USA & Europe)…',
  'Gespeicherte Favoriten': 'Saved Favorites',
  'Wohnungen in': 'apartments in',
  'Arbeit:': 'Work:',
  'Familien-Filter aktiv': 'Family Filter Active',
  'Beste für Familien': 'Best for Families',
  'Preis: Günstigste zuerst': 'Price: Lowest First',
  'Preis: Höchste zuerst': 'Price: Highest First',
  'Größte Wohnfläche (m²)': 'Largest Living Area (m²)',
  'Nächste zur Arbeit (km)': 'Closest to Work (km)',
  'Nächste zum Supermarkt (km)': 'Closest to Supermarket (km)',
  'Nächste zu Costco (km)': 'Closest to Costco (km)',
  'Neueste zuerst': 'Newest First',
  Karte: 'Map',
  'Durchsuche verifizierte Wohnungsanbieter…': 'Searching verified apartment providers…',
  'Noch keine Favoriten gespeichert': 'No favorites saved yet',
  'Keine Wohnungen passen zu den aktuellen Filtern': 'No apartments match the current filters',
  'Klicke auf das Herz-Symbol bei jeder Wohnung, die dir und deiner Frau gefällt.':
    'Click the heart icon on any apartment you and your partner like.',
  'Versuche z. B. die Mindestgröße (m²) oder den Preis-/Distanz-Filter etwas lockerer einzustellen.':
    'Try loosening the minimum size (m²), price cap, or distance filters.',
  'Filter zurücksetzen': 'Reset Filters',
  'Mehr laden (': 'Load more (',
  'weitere Wohnungen)': 'more apartments)',
  Netzwerkfehler: 'Network error',
  Verbindungsfehler: 'Connection error',

  // FilterSidebar
  'Filter & Kriterien': 'Filters & Criteria',
  von: 'of',
  Wohnungen: 'apartments',
  'Stadtteil, Straße, Stichwort…': 'Neighborhood, street, keyword…',
  'Familie (Frau & Kind)': 'Family (Partner & Child)',
  'Min. Familien-Score': 'Min. Family Score',
  Alle: 'All',
  'Fake-Anbieter ausblenden': 'Hide Unverified Sources',
  Schlafzimmer: 'Bedrooms',
  Mindestgröße: 'Minimum Area',
  Egal: 'Any',
  'Max. Miete / Monat': 'Max. Rent / Month',
  Unbegrenzt: 'Unlimited',
  'Max. zur Arbeit': 'Max. to Work',
  'Oben optional Arbeitsstelle eingeben': 'Enter optional workplace above',
  'Max. zum Supermarkt': 'Max. to Supermarket',
  'Max. zu Costco': 'Max. to Costco',
  Ausstattung: 'Amenities',
  Waschmaschine: 'In-Unit Laundry',
  'Parkplatz / Garage': 'Parking / Garage',
  'Balkon / Garten': 'Balcony / Garden',
  Klimaanlage: 'Air Conditioning',
  Spülmaschine: 'Dishwasher',
  Haustiere: 'Pets Allowed',
  'Ohne Maklergebühr': 'No Broker Fee',
  Rauchfrei: 'Smoke-Free',
  'Aktive Wohnungsanbieter': 'Active Providers',
  'Kleinanzeigen sind ausgeblendet, solange "Fake-Anbieter ausblenden" aktiv ist.':
    'Classifieds are hidden while "Hide Unverified Sources" is enabled.',
  '(ausgeblendet)': '(hidden)',

  // ApartmentCard
  'Keine Maklergebühr': 'No Broker Fee',
  Parkplatz: 'Parking',
  'Balkon/Garten': 'Balcony/Garden',
  'Haustiere OK': 'Pets OK',
  Vermieter: 'Landlord',
  Verifiziert: 'Verified',
  Geprüft: 'Screened',
  'Aus Vergleich entfernen': 'Remove from comparison',
  'Zum Vergleich hinzufügen': 'Add to comparison',
  'Aus Favoriten entfernen': 'Remove from favorites',
  'Als Favorit speichern': 'Save to favorites',
  '/Mo.': '/mo',

  // Format helpers (format.ts)
  'k. A.': 'N/A',
  Aktuell: 'Current',
  'Gerade eben': 'Just now',
  Gestern: 'Yesterday',
  'Top Familie': 'Top Family',
  Familienfreundlich: 'Family-Friendly',
  Mittel: 'Moderate',
  'Klein / Single': 'Compact / Single',

  // MapView & Mini-Map
  '🏠 Wohnung': '🏠 Apartment',
  '💼 Arbeit': '💼 Work',
  'Deine Arbeitsstelle': 'Your Workplace',
  'Wohnungen (': 'Apartments (',
  Arbeit: 'Work',
  'Zwischen 3D-Gebäudeansicht und 2D-Karte wechseln': 'Switch between 3D building view and 2D map',
  'Auf Stadtzentrum zentrieren': 'Center on city center',
  Zentrieren: 'Recenter',

  // ApartmentDetailModal
  Spielplätze: 'Playgrounds',
  'Parks & Grünflächen': 'Parks & Green Spaces',
  Schulen: 'Schools',
  'Kitas / Preschools': 'Daycare / Preschools',
  'ÖPNV / T-Stationen': 'Transit / Subway Stations',
  'Familien-Score': 'Family Score',
  'Aktualisiert:': 'Updated:',
  Kopiert: 'Copied',
  Kopieren: 'Copy',
  Vergleichen: 'Compare',
  Favorit: 'Favorite',
  'Original-Anzeige': 'Original Listing',
  'Keine Fotos vom Anbieter hinterlegt': 'No photos provided by the listing source',
  'Vollbild-Galerie': 'Fullscreen Gallery',
  Monatsmiete: 'Monthly Rent',
  '(Gesamtspanne im Gebäude)': '(building range)',
  '/ Monat': '/ month',
  ab: 'from',
  'ca. EUR-Wert': 'approx. EUR value',
  Fläche: 'Area',
  Zimmer: 'Rooms',
  Bäder: 'Baths',
  'Verfügbar ab:': 'Available from:',
  Arbeitsstelle: 'Workplace',
  'Min.': 'min',
  'Oben in der Suchleiste Arbeitsstelle eingeben für exakte km & Fahrzeit.':
    'Enter your workplace in the search bar above for exact distance & drive time.',
  'Supermärkte (': 'Supermarkets (',
  'Optional: Costco-Distanz & Route ein-/ausblenden': 'Optional: Toggle Costco distance & route',
  'Costco AN': 'Costco ON',
  'Keine Supermärkte geladen.': 'No supermarkets loaded.',
  'OpenFreeMap 3D · Supermärkte': 'OpenFreeMap 3D · Supermarkets',
  '& Arbeitsweg': '& Commute',
  'Einzelne Wohnungen & Grundrisse im Detail': 'Individual Units & Floor Plans',
  'Jede konkrete Wohnungs-Option einzeln mit genauem Preis, exakten m², Verfügbarkeit, Grundriss-Zeichnung und inbegriffener Ausstattung.':
    'Every concrete unit option with exact rent, m²/sq ft, availability, floor plan drawing, and included amenities.',
  'Alle (': 'All (',
  'Warteliste ausblenden': 'Hide waitlist',
  'Lade alle einzelnen Wohnungen, exakten Preise, Grundrisse & Nebenkosten live vom Anbieter…':
    'Loading individual units, exact prices, floor plans & fees live from provider…',
  'Dies ist eine Einzelwohnung (kein Mehrfamilien-Komplex mit mehreren Grundrissen) — der genaue Preis und die exakte Größe stehen oben im Steckbrief.':
    'This is an individual apartment (not a multi-unit complex with multiple floor plans) — exact rent and size are shown in the overview above.',
  'Keine Wohnungen für diese Zimmer-Auswahl frei — wähle oben „Alle“ oder blende die Warteliste ein.':
    'No units available for this bedroom filter — select "All" above or show the waitlist.',
  '2D-Grundriss groß anzeigen': 'View full-size 2D floor plan',
  Warteliste: 'Waitlist',
  Verfügbar: 'Available',
  '/ Mo.': '/ mo',
  'Auf Anfrage': 'Upon request',
  'Frei ab:': 'Available:',
  'Sofort / auf Anfrage': 'Immediately / upon request',
  'Laufzeit:': 'Lease term:',
  'Grundriss ansehen': 'View floor plan',
  'Wohnungs-Details ausblenden': 'Hide unit details',
  'Details & Beschreibung zu dieser Wohnung': 'Unit details & description',
  'Kosten, Kaution & Inklusivleistungen': 'Costs, Deposit & Included Utilities',
  'Im Mietpreis inbegriffen / Nebenkosten:': 'Included in rent / utilities:',
  'Aktuelle Angebote / Specials': 'Current Offers / Specials',
  'Kaution (Security Deposit)': 'Security Deposit',
  Pflicht: 'Required',
  einmalig: 'one-time',
  monatlich: 'monthly',
  jährlich: 'yearly',
  'Ohne Maklergebühr (No Broker Fee). Weitere optionale Gebühren direkt beim Anbieter einsehbar.':
    'No Broker Fee. Any optional fees are listed directly on the provider page.',
  'Keine separaten Zusatzgebühren vom Anbieter gemeldet.':
    'No separate additional fees reported by provider.',
  'Gebäude-Steckbrief, Haustiere & Verwaltung': 'Building Profile, Pets & Management',
  Baujahr: 'Year Built',
  Stockwerke: 'Floors',
  Etagen: 'floors',
  Wohneinheiten: 'Total Units',
  Hausverwaltung: 'Property Management',
  'Anbieter öffnen ↗': 'Open Provider ↗',
  'Haustier-Regeln': 'Pet Policy',
  '🐱 Katzen': '🐱 Cats',
  '🐶 Hunde': '🐶 Dogs',
  '🐾 Haustiere': '🐾 Pets',
  Erlaubt: 'Allowed',
  'Nicht erlaubt': 'Not allowed',
  'Büro- & Besichtigungszeiten': 'Office & Viewing Hours',
  'Lage- & Gebäude-Bewertungen (Zumper Score)': 'Location & Building Ratings (Zumper Score)',
  'Familien-Check (Frau & Kind)': 'Family Check (Partner & Child)',
  'Eher kompakte Wohnung — für eine 3-köpfige Familie ggf. 2+ Schlafzimmer filtern.':
    'Fairly compact apartment — for a family of 3, consider filtering for 2+ bedrooms.',
  'Umgebung für Familien (Live OpenStreetMap)': 'Family Surroundings (Live OpenStreetMap)',
  'Suche Spielplätze, Parks & Schulen…': 'Searching for playgrounds, parks & schools…',
  'Keine Umgebungsdaten verfügbar oder Overpass kurz ausgelastet.':
    'No neighborhood data available or Overpass is temporarily busy.',
  'Ausführliche Beschreibung': 'Detailed Description',
  'Komplette Ausstattung nach Kategorie': 'All Amenities by Category',
  'Ausstattung & Merkmale': 'Amenities & Features',
  'Eure Notizen zu dieser Wohnung': 'Your Notes on This Apartment',
  'Wird automatisch lokal gespeichert — ideal für Besichtigungstermine, Pro/Contra oder Gespräche mit deiner Frau.':
    'Saved automatically locally — ideal for viewing appointments, pros/cons, or discussing with your partner.',
  'z. B. Tolle Lage nahe Spielplatz, Besichtigung anfragen, Grundriss 2B besonders schön…':
    'e.g. Great location near playground, request a tour, 2B floor plan looks great…',
  'Zurück zur Wohnung': 'Back to apartment',
  'Zurück zur Wohnung (ESC)': 'Back to apartment (ESC)',
  Grundriss: 'Floor plan',

  // CompareModal
  'Wohnungs-Vergleich (': 'Apartment Comparison (',
  'Alle leeren': 'Clear All',
  'Wähle bis zu 4 Wohnungen über das Waage-Symbol aus, um sie direkt nebeneinander zu vergleichen.':
    'Select up to 4 apartments using the scale icon to compare them side by side.',
  Kriterium: 'Criterion',
  'Wohnfläche (m²)': 'Living Area (m²)',
  'Zimmer / Bäder': 'Bedrooms / Baths',
  'Entfernung Arbeit': 'Distance to Work',
  'Nächster Supermarkt': 'Nearest Supermarket',
  'Entfernung Costco': 'Distance to Costco',
  'Waschmaschine (In-Unit)': 'In-Unit Laundry',
  'Balkon / Außenbereich': 'Balcony / Outdoor Space',
  'Haustiere erlaubt': 'Pets Allowed',
  Ja: 'Yes',
  Anzeige: 'Listing',
  Öffnen: 'Open',

  // SettingsModal
  'Apartmos Einstellungen': 'Apartmos Settings',
  'Optional: RentCast MLS API-Key': 'Optional: RentCast MLS API Key',
  'Kostenloser Key': 'Free Key',
  'Apartmos lädt standardmäßig echte Live-Wohnungen quer durch die':
    'Apartmos automatically loads real live apartments across the',
  'gesamte USA': 'entire USA',
  und: 'and',
  'komplett Europa': 'all of Europe',
  'ohne API-Key (': 'with no API key (',
  '). Optional kannst du für zusätzliche US-MLS-Daten deinen kostenlosen RentCast API-Key hinterlegen:':
    '). Optionally, you can add your free RentCast API key for additional US MLS data:',
  'Live-Datenquellen & Dienste': 'Live Data Sources & Services',
  'Europa:': 'Europe:',
  "Immowelt (DE), Willhaben (AT), Flatfox API (CH), Rightmove (UK), Bien'ici API (FR), HousingAnywhere (400+ EU-Städte), Flatio (EU)":
    "Immowelt (DE), Willhaben (AT), Flatfox API (CH), Rightmove (UK), Bien'ici API (FR), HousingAnywhere (400+ EU cities), Flatio (EU)",
  'Karten-Engine:': 'Map Engine:',
  'OpenFreeMap + MapLibre GL 3D (100 % Open Source, kein API-Key)':
    'OpenFreeMap + MapLibre GL 3D (100% Open Source, no API key)',
  '• Routen & Familien-POIs: OpenStreetMap, Nominatim, Overpass & OSRM':
    '• Routes & Family POIs: OpenStreetMap, Nominatim, Overpass & OSRM',
  '• Aktueller Wechselkurs:': '• Current exchange rate:',
  'Alle Rechte vorbehalten': 'All rights reserved',
  '☕ Freiwillig auf Ko-fi unterstützen (ko-fi.com/officialmelock)':
    '☕ Voluntarily support on Ko-fi (ko-fi.com/officialmelock)',
  Abbrechen: 'Cancel',
  'Gespeichert!': 'Saved!',
  'Speichern & Neu laden': 'Save & Reload',

  // Authenticity badges & rejection reasons (electron/services/authenticity.ts)
  'Verifiziert · Offiziell MIT Campus': 'Verified · Official MIT Campus',
  'Verifiziert · Direkt vom Vermieter': 'Verified · Direct from Landlord',
  'MLS Verifiziert': 'MLS Verified',
  'Geprüfte Privatanzeige': 'Screened Private Listing',
  'Verifiziertes Gebäude': 'Verified Building',
  'Verifiziertes Portal': 'Verified Portal',
  'Immowelt · Gewerblich verifiziert': 'Immowelt · Verified Agency',
  'Willhaben · Gewerblich verifiziert': 'Willhaben · Verified Agency',
  'Flatfox · Schweiz verifiziert': 'Flatfox · Verified (Switzerland)',
  'Rightmove · UK Makler verifiziert': 'Rightmove · Verified UK Agent',
  "Bien'ici · Frankreich verifiziert": "Bien'ici · Verified (France)",
  'HousingAnywhere · Verifiziert': 'HousingAnywhere · Verified',
  'HousingAnywhere · Zero-Risk verifiziert': 'HousingAnywhere · Zero-Risk Verified',
  'HousingAnywhere · Top-Vermieter': 'HousingAnywhere · Top Landlord',
  'Flatio · Verifiziert': 'Flatio · Verified',
  'Anti-Fake geprüft (Kleinanzeige)': 'Anti-Fake Screened (Classified)',
  Blockiert: 'Blocked',
  'Unvollständige Daten': 'Incomplete data',
  'Unvollständige MLS-Daten': 'Incomplete MLS data',
  'Kein ganzes Apartment / verdächtiges Inserat': 'Not a whole apartment / suspicious listing',
  'Ungültige Koordinaten oder Preis': 'Invalid coordinates or price',
  'Keine echten Fotos vorhanden': 'No real photos available',
  'Unrealistischer Lockpreis': 'Unrealistic bait price',
  'Unrealistisches Preis-/Flächen-Verhältnis': 'Unrealistic price-to-area ratio',
  'Privatanzeige mit < 2 Fotos': 'Private listing with < 2 photos',
  'Zu wenige Fotos (< 2)': 'Too few photos (< 2)',
  'Spam-Muster erkannt': 'Spam pattern detected',
  'Unvollständiger Titel': 'Incomplete title',

  // Geo fallback names (electron/services/geo.ts)
  Supermarkt: 'Supermarket',
  Spielplatz: 'Playground',

  // Zumper amenity group names & ratings (electron/services/providers.ts)
  'Wohnungs-Ausstattung': 'Unit Features',
  'Küche & Technik': 'Kitchen & Appliances',
  'Gebäude & Gemeinschaft': 'Building & Community',
  'Parken, Lager & Außenbereich': 'Parking, Storage & Outdoor',
  'Sicherheit & Service': 'Security & Services',
  Gesamteindruck: 'Overall',
  'Lage & Nachbarschaft': 'Location & Neighborhood',
  'ÖPNV & Anbindung': 'Transit & Connectivity',
  'Einkaufen & Alltag': 'Shopping & Daily Life',
  'Preis-Leistung': 'Value for Money',

  // AvalonBay fees & pet notes (electron/services/providers.ts)
  'Maklercourtage (Broker Fee)': 'Broker Fee',
  'Keine Maklergebühr — direkt vom Vermieter AvalonBay':
    'No broker fee — direct from landlord AvalonBay',
  'Haustierfreundliche AvalonBay-Community': 'Pet-friendly AvalonBay community',
  'Hunde erlaubt (ggf. Rassen-/Gewichtsgrenzen)': 'Dogs allowed (breed/weight limits may apply)',

  // European provider amenities (electron/services/europeProviders.ts)
  'Nebenkosten inklusive (Utilities Included)': 'Utilities Included',
  'Anmeldung möglich': 'Registration Possible',
  Möbliert: 'Furnished',
  Unmöbliert: 'Unfurnished',
  'Zero-Risk Schutz': 'Zero-Risk Protection',
  'Top-Vermieter': 'Top Landlord',
  Provisionsfrei: 'No Commission',
  'Neubau / Erstbezug': 'New Build / First Occupancy',
  Trockner: 'Dryer',
  Geschirrspüler: 'Dishwasher',
  'Lift / Aufzug': 'Elevator',
  Kinderfreundlich: 'Child-Friendly',
  Rollstuhlgerecht: 'Wheelchair Accessible',
  Aussicht: 'Scenic View',
  Parkett: 'Parquet Flooring',
  Cheminée: 'Fireplace',
  Balkon: 'Balcony',
  Terrasse: 'Terrace',
  'Aufzug (Ascenseur)': 'Elevator',
  'Nebenkosten oft inkl.': 'Utilities often included',

  // Family Score reasons & Top Family Areas (electron/services/familyScore.ts)
  '3+ Schlafzimmer — viel Platz für Eltern & Kind':
    '3+ bedrooms — plenty of space for parents & child',
  '2 Schlafzimmer — ideal für Familie mit Kind': '2 bedrooms — ideal for a family with a child',
  'Eigene Waschmaschine / Trockner': 'In-unit washer / dryer',
  'Parkplatz / Garage vorhanden': 'Parking / garage available',
  'Balkon, Terrasse oder Garten': 'Balcony, terrace, or garden',
  'Park / Außenanlage erwähnt': 'Park / outdoor space mentioned',
  'Top-Familiengemeinde Brookline': 'Top family community (Brookline)',
  'Top-Schulen & Grünflächen (Newton)': 'Top schools & green spaces (Newton)',
  'Erstklassige Schulen (Lexington)': 'Top-rated schools (Lexington)',
  'Ruhiges Familienviertel Belmont': 'Quiet family neighborhood (Belmont)',
  'Familienfreundliches Needham': 'Family-friendly Needham',
  'Familienfreundliches Wellesley': 'Family-friendly Wellesley',
  'Beliebt bei Familien (Arlington)': 'Popular with families (Arlington)',
  'Familienfreundliches Winchester': 'Family-friendly Winchester',
  'Grünes Familienviertel Jamaica Plain': 'Green family neighborhood (Jamaica Plain)',
  'Familien- & Bildungsstadt Cambridge': 'Family & university city (Cambridge)',
  'Familienfreundliches Roslindale': 'Family-friendly Roslindale',
  'Ruhige Wohnlage West Roxbury': 'Quiet residential area (West Roxbury)',
  'Historisch & familienfreundlich (Charlestown)': 'Historic & family-friendly (Charlestown)',
  'Gute Familienlage Watertown': 'Good family location (Watertown)',
  'Familienlage nahe Costco (Dedham)': 'Family area near Costco (Dedham)',
  'Lebendiges Familienviertel Somerville': 'Vibrant family neighborhood (Somerville)',
  'Zentral & sicher (Back Bay)': 'Central & safe (Back Bay)',
  'Parks & Spielplätze (South End)': 'Parks & playgrounds (South End)',
  'Ruhige Spitzenlage Beacon Hill': 'Quiet prime area (Beacon Hill)',
  'Familienfreundliches Medford': 'Family-friendly Medford',
  'Gute Familienlage Waltham': 'Good family location (Waltham)',
  'Familienfreundliches Quincy': 'Family-friendly Quincy',
  'Beliebte Familienlage Melrose': 'Popular family location (Melrose)',
  'Grüne Familienlage Milton': 'Green family area (Milton)',
  'Parks & gute Anbindung (Brighton)': 'Parks & good transit access (Brighton)',
  'Strand & Parks (South Boston)': 'Beach & parks (South Boston)',
  'Modern & sicher (Seaport)': 'Modern & safe (Seaport)',
  'Direkt bei Costco (Everett)': 'Right near Costco (Everett)',
  'Gute ÖPNV-Familienlage (Malden)': 'Good transit family area (Malden)',
  'Familienfreundliches Natick': 'Family-friendly Natick',
  'Familienfreundliches Burlington': 'Family-friendly Burlington',
  'Familienfreundliches Woburn': 'Family-friendly Woburn',
  'Top-Familienkiez Prenzlauer Berg': 'Top family neighborhood (Prenzlauer Berg)',
  'Grünes Familienviertel Charlottenburg': 'Green family neighborhood (Charlottenburg)',
  'Ruhige Familienlage Zehlendorf': 'Quiet family area (Zehlendorf)',
  'Beliebt bei Familien (Pankow)': 'Popular with families (Pankow)',
  'Familienfreundliches Schwabing': 'Family-friendly Schwabing',
  'Ruhiges Familienviertel Bogenhausen': 'Quiet family neighborhood (Bogenhausen)',
  'Beliebte Familienlage Neuhausen': 'Popular family location (Neuhausen)',
  'Top-Familienviertel Eppendorf': 'Top family neighborhood (Eppendorf)',
  'Familienfreundliches Eimsbüttel': 'Family-friendly Eimsbüttel',
  'Grüne Familienlage Hietzing': 'Green family area (Hietzing)',
  'Ruhiges Familienviertel Döbling': 'Quiet family neighborhood (Döbling)',
  'Seenähe & Familienlage Seefeld': 'Lakeside family area (Seefeld)',
  'Beliebtes Familienquartier Wiedikon': 'Popular family quarter (Wiedikon)',
  'Parks & Top-Schulen (Richmond)': 'Parks & top schools (Richmond)',
  'Familienfreundliches Greenwich': 'Family-friendly Greenwich',
  'Zentrale Familienlage Kensington': 'Central family area (Kensington)',
  'Familienviertel Oud-Zuid': 'Family neighborhood (Oud-Zuid)',
  'Familienviertel Batignolles': 'Family neighborhood (Batignolles)',
  'Ruhige Familienlage Neuilly': 'Quiet family area (Neuilly)',
  'Familienviertel Chamartín': 'Family neighborhood (Chamartín)',
  'Beliebte Familienlage Eixample': 'Popular family area (Eixample)',

  // MIT Campus Housing (electron/services/mitHousing.ts)
  'MIT Familien-Wohnanlage (Paare & Kinder)': 'MIT Family Residence (Couples & Children)',
  'Eigener Spielplatz & Kinder-Spielzimmer': 'Private Playground & Kids Playroom',
  'Alle Nebenkosten inkl. (Strom, Heizung, Wasser)':
    'All Utilities Included (Electric, Heat, Water)',
  'MIT High-Speed Internet inklusive': 'MIT High-Speed Internet Included',
  'Gemeinschaftsgarten & Grillplatz': 'Community Garden & BBQ Area',
  'Balkon (bei 2-Zimmer-Wohnungen)': 'Balcony (in 2-Bedroom Units)',
  Fitnessraum: 'Fitness Room',
  'Neubau direkt am MIT / Kendall Square': 'New Construction at MIT / Kendall Square',
  'Eigene Kita / Childcare Center im Gebäude': 'On-Site Daycare / Childcare Center',
  'Familien-Lounge, Spielzimmer & Spielplatz': 'Family Lounge, Playroom & Playground',
  'Klimaanlage (A/C)': 'Air Conditioning (A/C)',
  'Fitness- & Yoga-Raum mit Dachterrasse': 'Fitness & Yoga Room with Roof Deck',
  'Aufzug / Barrierefrei': 'Elevator / Accessible',
  'Historisches MIT-Campus-Gebäude (1–4 Zimmer)': 'Historic MIT Campus Building (1–4 BR)',
  'Paare & Familien willkommen (1BR/2BR)': 'Couples & Families Welcome (1BR/2BR)',
  'Direkt am MIT Zesiger Sportzentrum': 'Right Next to MIT Zesiger Sports Center',
  'Schallisolierter Musikraum': 'Soundproof Music Room',
  'Direkt am MIT East Campus / Kendall Square': 'Right on MIT East Campus / Kendall Square',
  '1-Zimmer-Apartments & Einzelzimmer': '1-Bedroom Apartments & Single Rooms',
  'Innenhof & Gemeinschaftsküchen': 'Courtyard & Shared Kitchens',
  'MIT West Campus mit Charles-River-Blick': 'MIT West Campus with Charles River Views',
  'Direkt neben Westgate & Spielplätzen': 'Right Next to Westgate & Playgrounds',
  'Größte MIT Graduate Residence': 'Largest MIT Graduate Residence',
  'Effizienz- & 1–2-Zimmer-Apartments': 'Efficiency & 1–2 Bedroom Apartments',
  'Innenhof, Fitness & Lernräume': 'Courtyard, Fitness & Study Rooms',
  'Effizienz-Apartments & Suiten': 'Efficiency Apartments & Suites',
  'Innenhof, Fitness & Kaffeehaus': 'Courtyard, Fitness & Coffeehouse',
  'MIT Loft-Apartments (Albany St)': 'MIT Loft Apartments (Albany St)',
  'Hohe Decken & Lichthof-Atrium': 'High Ceilings & Skylight Atrium',
  'Strom, Heizung & Warmwasser inkl.': 'Electric, Heat & Hot Water Incl.',
  'MIT High-Speed Internet inkl.': 'MIT High-Speed Internet Incl.',
  'Für Familien geeignet': 'Suitable for Families',
  'Für Paare geeignet': 'Suitable for Couples',
  'Eigene Küche': 'Private Kitchen',
  'MIT Housing Portal (Zyklen / Self-Selection)': 'MIT Housing Portal (Cycles / Self-Selection)',
  'Akademisches Jahr (verlängerbar)': 'Academic Year (Renewable)',
  'Über MIT Housing Portal': 'Via MIT Housing Portal',
  'Kita (Childcare Center) & Spielplatz direkt im Haus':
    'Daycare (Childcare Center) & playground on site',
  'Offizielles MIT-Familienwohnheim mit Spielplatz & Spielzimmer':
    'Official MIT family residence with playground & playroom',
  'Alle Nebenkosten (Strom, Heizung, Wasser, Internet) inklusive':
    'All utilities (electric, heat, water, internet) included',
  'Nebenkosten (Strom, Heizung, Warmwasser, MIT-Internet)':
    'Utilities (Electric, Heat, Hot Water, MIT Internet)',
  'Im Mietpreis voll inbegriffen': 'Fully included in rent',
  'Alle Standard-Nebenkosten sind in den MIT-Mieten bereits enthalten.':
    'All standard utilities are already included in MIT rent.',
  'MIT House Tax (Gemeinschaftsbeitrag)': 'MIT House Tax (Community Fee)',
  'Monatlicher Hausbeitrag für Community-Events & Ausstattung.':
    'Monthly house fee for community events & amenities.',
  'Keine Maklergebühr — direkt über MIT Housing': 'No broker fee — directly via MIT Housing',
  'Auf dem MIT-Campus sind Haustiere grundsätzlich nicht gestattet (Ausnahme: anerkannte Assistenztiere).':
    'Pets are generally not permitted on the MIT campus (except approved assistance animals).',
  'Strom (Electricity)': 'Electricity',
  'Heizung (Heat)': 'Heat',
  'Warmwasser (Hot Water)': 'Hot Water',
  'Eigene Kita (Childcare Center), Familien-Lounge & Spielplatz direkt im Gebäude':
    'On-site Childcare Center, family lounge & playground in the building',
  'Offizielle MIT-Familienanlage mit Spielplatz, Indoor-Spielzimmer & Gemeinschaftsgärten':
    'Official MIT family residence with playground, indoor playroom & community gardens',
  'Direkt auf dem MIT-Campus · Automatische Lizenzverlängerung während des Programms':
    'Directly on MIT campus · Automatic license renewal during program',
  'Direkt auf dem MIT West Campus am Charles River: Westgate ist das wichtigste MIT-Familienwohnheim speziell für Paare und Familien mit Kindern — mit eigenem Outdoor-Spielplatz, Indoor-Spielzimmer, Gemeinschaftsgärten und allen Nebenkosten inklusive.':
    'Right on MIT West Campus along the Charles River: Westgate is MIT’s flagship family residence designed for couples and families with children — featuring a private outdoor playground, indoor playroom, community gardens, and all utilities included.',
  'Modernstes MIT-Campus-Hochhaus direkt am Kendall Square für Familien, Paare und Einzelpersonen — mit eigener Kita (Childcare Center) direkt im Gebäude, Familien-Lounge, Kinderspielzimmer, Spielplatz und allen Nebenkosten inklusive.':
    'Modern MIT campus high-rise right at Kendall Square for families, couples, and individuals — with an on-site Childcare Center in the building, family lounge, kids playroom, playground, and all utilities included.',
  'Direkt auf dem MIT-Campus an der Albany Street: Umbau eines historischen Backstein-Gebäudes mit einzigartigen Grundrissen (1–4 Schlafzimmer), direkt neben dem MIT Sportzentrum — Strom, Heizung, Wasser & Internet inklusive.':
    'Right on MIT campus on Albany Street: converted historic brick building with unique floor plans (1–4 bedrooms) right next to the MIT Sports Center — electricity, heat, water & internet included.',
  'Direkt auf dem MIT East Campus nahe Kendall Square und Charles River — inklusive 1-Zimmer-Apartments, Strom, Heizung, Wasser & MIT-Internet.':
    'Right on MIT East Campus near Kendall Square and the Charles River — including 1-bedroom apartments, electricity, heat, water & MIT internet.',
  '24-stöckiges MIT-Hochhaus direkt am Charles River neben Westgate mit Panorama-Blick über Boston (hauptsächlich für Singles / WGs) — alle Nebenkosten inklusive.':
    '24-story MIT high-rise right on the Charles River next to Westgate with panoramic views of Boston (primarily for singles / shared suites) — all utilities included.',
  'Moderne MIT-Campus-Wohnanlage mit Klimaanlage, Innenhof, Fitnessraum und direkter Nähe zu Trader Joe’s, Whole Foods und MIT-Gebäuden.':
    'Modern MIT campus residence with air conditioning, courtyard, fitness room, and immediate proximity to Trader Joe’s, Whole Foods, and MIT buildings.',
  'Beliebte MIT-Campus-Wohnanlage an der Albany Street mit Innenhof, Klimaanlage, eigenen Apartments und allen Nebenkosten im Preis enthalten.':
    'Popular MIT campus residence on Albany Street with courtyard, air conditioning, private apartments, and all utilities included in rent.',
  'Stilvoll umgebautes MIT-Loftgebäude mit zentralem Atrium direkt auf dem Campus — Strom, Heizung, Wasser & Internet im Mietpreis enthalten.':
    'Stylishly converted MIT loft building with central atrium right on campus — electricity, heat, water & internet included in rent.',
  'Hinweis: Offizielles MIT On-Campus Graduate & Family Housing (Strom, Heizung, Warmwasser & MIT High-Speed Internet in der Miete enthalten; Berechtigung für MIT-Studierende / Familien über graduatehousing.mit.edu).':
    'Note: Official MIT On-Campus Graduate & Family Housing (electricity, heat, hot water & MIT high-speed internet included in rent; eligibility for MIT students / families via graduatehousing.mit.edu).',
};

// Parameterized regex patterns for dynamic German strings -> English
export const PATTERNS: Array<[RegExp, PatternReplacer]> = [
  // Region badge & counts
  [/^EUROPA · (.+)$/, 'EUROPE · $1'],
  [
    /^(\d+)\/(\d+) · (\d+) Anbieter$/,
    (_, a, b, c) => `${a}/${b} · ${c} ${c === '1' ? 'provider' : 'providers'}`,
  ],
  [
    /^(\d+) Wohnungen in (.+)$/,
    (_, n, city) => `${n} ${n === '1' ? 'apartment' : 'apartments'} in ${city}`,
  ],
  [/^(\d+) von (\d+) Wohnungen$/, '$1 of $2 apartments'],
  [/^Wohnungen \((\d+)\)$/, 'Apartments ($1)'],
  [/^Wohnungs-Vergleich \((\d+)\)$/, 'Apartment Comparison ($1)'],
  [/^Supermärkte \((\d+)\)$/, 'Supermarkets ($1)'],
  [/^Alle \((\d+)\)$/, 'All ($1)'],
  [
    /^Mehr laden \((\d+) weitere Wohnungen\)$/,
    (_, n) => `Load more (${n} more ${n === '1' ? 'apartment' : 'apartments'})`,
  ],

  // Search progress, status & error messages
  [
    /^Lade aktuelle Wohnungen für (.+)…$/,
    (_, city) => `Loading live apartments for ${translateCityLabel(city)}…`,
  ],
  [
    /^Fehler beim Laden: (.+)$/,
    (_, msg) => `Loading error: ${translateSingleLine(msg)}`,
  ],
  [
    /^Suche "(.+)", Supermärkte & regionale Anbieter…$/,
    (_, city) => `Searching "${translateCityLabel(city)}", supermarkets & regional providers…`,
  ],
  [/^Lade & prüfe Wohnungen von (.+)…$/, 'Loading & verifying apartments from $1…'],
  [
    /^(.+): (\d+) echte Wohnungen$/,
    (_, name, n) => `${name}: ${n} verified ${n === '1' ? 'apartment' : 'apartments'}`,
  ],
  [/^RentCast HTTP (\d+) — bitte API-Key prüfen$/, 'RentCast HTTP $1 — please check your API key'],

  // SearchBar & FilterSidebar dynamic tooltips & descriptions
  [
    /^Anti-Fake-Schutz aktiv \((\d+) verdächtige Inserate automatisch blockiert\)\. Klicke für "Nur verifizierte Vermieter"\.$/,
    'Anti-Fake protection active ($1 suspicious listings automatically blocked). Click for "Verified Landlords Only".',
  ],
  [
    /^Alle Supermärkte in der Nähe auf Karte & Karten-Pins anzeigen \((\d+) Märkte gefunden: (.+) u\. v\. m\.\)$/,
    'Show nearby supermarkets on map & pins ($1 stores found: $2 and more)',
  ],
  [
    /^Optional: Costco-Distanz, Costco-Filter & (\d+) Costco-Märkte auf der Karte ein-\/ausblenden$/,
    'Optional: Toggle Costco distance, Costco filter & $1 Costco warehouses on the map',
  ],
  [
    /^Standardmäßig aktiv: Zeigt nur verifizierte Anbieter & Portale \((\d+) verdächtige\/Fake-Inserate geblockt, Kleinanzeigen ausgeblendet\)\.$/,
    'Active by default: Shows only verified landlords & portals ($1 suspicious/fake listings blocked, classifieds hidden).',
  ],
  [
    /^Alle Anbieter inkl\. vorgeprüfter Kleinanzeigen aktiv \((\d+) Fake-\/Scam-Inserate automatisch geblockt\)\.$/,
    'All providers incl. pre-screened classifieds active ($1 fake/scam listings automatically blocked).',
  ],
  [/^Ab (.+)$/, 'From $1'],
  [/^(.+) \(ausgeblendet\)$/, '$1 (hidden)'],

  // Rooms, baths, distances, relative dates & scores
  [/^Familien-Score: (\d+)\/100$/, 'Family Score: $1/100'],
  [
    /^Familien-Score (\d+)\/100 · (.+)$/,
    (_, score, label) => `Family Score ${score}/100 · ${translateSingleLine(label)}`,
  ],
  [/^Arbeit: (.+)$/, (_, rest) => `Work: ${translateSingleLine(rest)}`],
  [/^Aktualisiert: (.+)$/, (_, rest) => `Updated: ${translateSingleLine(rest)}`],
  [/^(\d+) Schlafzi\.$/, (_, n) => `${n} ${n === '1' ? 'Bed' : 'Beds'}`],
  [/^(\d+)–(\d+) Schlafzi\.$/, '$1–$2 Beds'],
  [/^Studio–(\d+) Zi\.$/, 'Studio–$1 Beds'],
  [/^(\d+)(\+)? Zi\.( ★)?$/, (_, n, plus, star) => `${n}${plus || ''} BR${star || ''}`],
  [/^([\d,]+) Bad$/, (_, n) => `${n.replace(',', '.')} Bath`],
  [/^([\d,]+) Bäder$/, (_, n) => `${n.replace(',', '.')} Baths`],
  [/^([\d,]+)–([\d,]+) Bäder$/, (_, a, b) => `${a.replace(',', '.')}–${b.replace(',', '.')} Baths`],
  [/^(\d+),(\d+) km$/, '$1.$2 km'],
  [/^vor (\d+) Min\.$/, '$1m ago'],
  [/^vor (\d+) Std\.$/, '$1h ago'],
  [/^vor (\d+) Tagen$/, '$1d ago'],

  // Detail modal units, lease terms, building facts, office hours & mini-map
  [/^(\d+) aktiv verfügbar$/, '$1 actively available'],
  [/^(\d+) Grundrisse$/, (_, n) => `${n} ${n === '1' ? 'floor plan' : 'floor plans'}`],
  [/^\+ (\d+) Warteliste$/, '+ $1 waitlist'],
  [/^Grundriss (.+)$/, 'Floor plan $1'],
  [/^(.+) Grundriss$/, '$1 Floor Plan'],
  [/^· Einheit #(.+)$/, '· Unit #$1'],
  [/^(.+) · Einheit #(.+)$/, '$1 · Unit #$2'],
  [/^(\d+) frei$/, '$1 available'],
  [/^(\d+) Monate$/, (_, n) => `${n} ${n === '1' ? 'month' : 'months'}`],
  [/^(\d+)–(\d+) Monate$/, '$1–$2 months'],
  [/^ab (\d+) Monate$/, (_, n) => `from ${n} ${n === '1' ? 'month' : 'months'}`],
  [/^\(Ren\. (\d+)\)$/, '(Remodeled $1)'],
  [/^(\d+) Etagen$/, (_, n) => `${n} ${n === '1' ? 'floor' : 'floors'}`],
  [/^(\d+) Wohnungen$/, (_, n) => `${n} ${n === '1' ? 'unit' : 'units'}`],
  [
    /^(Mo|Di|Mi|Do|Fr|Sa|So): (.+)$/,
    (_, day, hours) => `${WEEKDAY_DE_TO_EN[day] || day}: ${hours}`,
  ],
  [
    /^OpenFreeMap 3D · Supermärkte( & Arbeitsweg)?( & Costco)?$/,
    (_, wp, c) => `OpenFreeMap 3D · Supermarkets${wp ? ' & Commute' : ''}${c ? ' & Costco' : ''}`,
  ],

  // Family Score dynamic reasons
  [/^Großzügige Wohnfläche \((\d+) m²\)$/, 'Spacious living area ($1 m²)'],
  [/^Familientaugliche Größe \((\d+) m²\)$/, 'Family-sized layout ($1 m²)'],

  // Dynamic provider descriptions, titles & amenities
  [
    /^(.+) in (.+), ([A-Z]{2}) — (\d+) aktuell freie Wohnungen direkt vom Vermieter ohne Maklercourtage\.$/,
    (_, name, city, st, n) =>
      `${name} in ${city}, ${st} — ${n} currently available ${n === '1' ? 'apartment' : 'apartments'} directly from the landlord with no broker fee.`,
  ],
  [
    /^(.+) in (.+), ([A-Z]{2}) — Moderne Apartment-Community direkt vom Vermieter\.$/,
    '$1 in $2, $3 — Modern apartment community directly from the landlord.',
  ],
  [
    /^(.+) — (.+)\. Klicke für vollständige Beschreibung & Details direkt von der Anzeige\.$/,
    '$1 — $2. Click to view the full description & details directly from the listing.',
  ],
  [
    /^MLS Mietangebot \((.+)\) über RentCast API\.$/,
    (_, typ) => `MLS rental listing (${typ === 'Wohnung' ? 'Apartment' : typ}) via RentCast API.`,
  ],
  [/^Kaution: (.+)$/, 'Deposit: $1'],
  [/^Mindestmietdauer: (\d+) Mo\.$/, 'Min. stay: $1 mo.'],
  [
    /^(.+) in ([^,.]+), ([^.]+)\. (Nebenkosten im Mietpreis enthalten\. )?(Wohnsitz-Anmeldung möglich\. )?(Verifiziertes HousingAnywhere Zero-Risk Angebot\.|Geprüftes HousingAnywhere-Angebot\.)$/,
    (_, title, city, country, util, reg, tail) => {
      const enTitle = translateSingleLine(title);
      const enUtil = util ? 'Utilities included in rent. ' : '';
      const enReg = reg ? 'Address registration possible. ' : '';
      const enTail = tail.includes('Zero-Risk')
        ? 'Verified HousingAnywhere Zero-Risk listing.'
        : 'Verified HousingAnywhere listing.';
      return `${enTitle} in ${translateCityLabel(city)}, ${translateCityLabel(country)}. ${enUtil}${enReg}${enTail}`;
    },
  ],
  [/^Studio-Apartment · (.+)$/, 'Studio Apartment · $1'],
  [/^(\d+)-Zimmer-Wohnung · (.+)$/, '$1-Bedroom Apartment · $2'],
  [/^Mietwohnung in (.+)$/, 'Rental Apartment in $1'],
  [/^Energieklasse (.+)$/, 'Energy Class $1'],
  [/^Etage: (.+)$/, 'Floor: $1'],
  [/^(.+) \(Anbieter: (.+)\)\.$/, '$1 (Provider: $2).'],
  [/^([\d.,]+)-Zimmer-Wohnung in (.+)$/, '$1-Room Apartment in $2'],
  [/^Nebenkosten: ~(\d+) €$/, 'Utilities: ~€$1'],
];

function detectDefaultLang(): Lang {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (saved === 'de' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  const nav = (
    typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en'
  ).toLowerCase();
  return nav.startsWith('de') ? 'de' : 'en';
}

let currentLang: Lang = detectDefaultLang();
const listeners = new Set<LangChangeListener>();
const origTextMap = new WeakMap<Text, string>();
const origAttrMap = new WeakMap<Element, Partial<Record<(typeof ATTRS)[number], string>>>();
let origDocumentTitle: string | null = null;
let initialized = false;
let observing = false;
let observer: MutationObserver | null = null;

function translateSingleLine(deRaw: string): string {
  if (!deRaw) return deRaw;
  const trimmed = deRaw.replace(/\s+/g, ' ').trim();
  if (!trimmed) return deRaw;

  const lead = /^\s/.test(deRaw) ? ' ' : '';
  const trail = /\s$/.test(deRaw) ? ' ' : '';

  if (Object.prototype.hasOwnProperty.call(DE_TO_EN, trimmed)) {
    return `${lead}${DE_TO_EN[trimmed]}${trail}`;
  }

  for (const [rx, rep] of PATTERNS) {
    if (rx.test(trimmed)) {
      const en =
        typeof rep === 'function'
          ? trimmed.replace(rx, rep as (...args: string[]) => string)
          : trimmed.replace(rx, rep);
      return `${lead}${en}${trail}`;
    }
  }

  // Handle dot/bullet-prefixed dynamic segments (e.g. " · Haustierfreundliche AvalonBay-Community")
  if (trimmed.startsWith('· ') || trimmed.startsWith('• ')) {
    const prefix = trimmed.slice(0, 2);
    const inner = trimmed.slice(2);
    if (inner) {
      const innerEn = translateSingleLine(inner);
      if (innerEn !== inner) {
        return `${lead}${prefix}${innerEn}${trail}`;
      }
    }
  }

  return deRaw;
}

export function translateToEn(deRaw: string): string {
  if (!deRaw) return deRaw;
  const direct = translateSingleLine(deRaw);
  if (direct !== deRaw) return direct;

  // Multi-paragraph strings (e.g., MIT Housing descriptions separated by \n\n)
  if (deRaw.includes('\n')) {
    const parts = deRaw.split(/(\r?\n+)/);
    let changed = false;
    const translated = parts.map((part) => {
      if (!part || /^[\r\n]+$/.test(part)) return part;
      const en = translateSingleLine(part);
      if (en !== part) changed = true;
      return en;
    });
    if (changed) return translated.join('');
  }

  return deRaw;
}

export function t(de: string): string {
  if (currentLang === 'de' || !de) return de;
  return translateToEn(de);
}

export function getLang(): Lang {
  return currentLang;
}

export function onLangChange(cb: LangChangeListener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function processTextNode(node: Text, isLangSwitch = false): void {
  const parent = node.parentElement;
  if (!parent) return;
  const tag = parent.tagName;
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'TEXTAREA' ||
    parent.closest('[data-i18n-skip]')
  ) {
    return;
  }

  const current = node.nodeValue || '';
  if (!origTextMap.has(node)) {
    origTextMap.set(node, current);
  } else if (!isLangSwitch) {
    // Only update stored German source on genuine app mutations (never during DE <-> EN switch!)
    const storedDe = origTextMap.get(node) || '';
    if (currentLang === 'de') {
      origTextMap.set(node, current);
    } else {
      const expectedEn = translateToEn(storedDe);
      if (current !== expectedEn && current !== storedDe) {
        origTextMap.set(node, current);
      }
    }
  }

  const srcDe = origTextMap.get(node) || '';
  const nextVal = currentLang === 'en' ? translateToEn(srcDe) : srcDe;
  if (node.nodeValue !== nextVal) {
    node.nodeValue = nextVal;
  }
}

function processElementAttrs(el: Element, isLangSwitch = false): void {
  if (el.closest('[data-i18n-skip]')) return;
  let store = origAttrMap.get(el);
  if (!store) {
    store = {};
    origAttrMap.set(el, store);
  }

  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    const cur = el.getAttribute(attr) || '';
    if (!(attr in store)) {
      store[attr] = cur;
    } else if (!isLangSwitch) {
      const storedDe = store[attr] || '';
      if (currentLang === 'de') {
        store[attr] = cur;
      } else {
        const expectedEn = translateToEn(storedDe);
        if (cur !== expectedEn && cur !== storedDe) {
          store[attr] = cur;
        }
      }
    }

    const srcDe = store[attr] || '';
    const next = currentLang === 'en' ? translateToEn(srcDe) : srcDe;
    if (cur !== next) {
      el.setAttribute(attr, next);
    }
  }
}

function translateSubtree(root: Node | null, isLangSwitch = false): void {
  if (!root || typeof document === 'undefined') return;
  const wasObserving = observing;
  observing = false;
  try {
    if (root.nodeType === Node.TEXT_NODE) {
      processTextNode(root as Text, isLangSwitch);
      return;
    }
    if (root.nodeType === Node.ELEMENT_NODE) {
      processElementAttrs(root as Element, isLangSwitch);
    }
    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
    );
    let cur: Node | null;
    while ((cur = walker.nextNode())) {
      if (cur.nodeType === Node.TEXT_NODE) processTextNode(cur as Text, isLangSwitch);
      else if (cur.nodeType === Node.ELEMENT_NODE) processElementAttrs(cur as Element, isLangSwitch);
    }
  } finally {
    observer?.takeRecords();
    observing = wasObserving;
  }
}

function syncDocumentMeta(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = currentLang;
  if (origDocumentTitle === null) {
    origDocumentTitle = document.title;
  }
  const nextTitle =
    currentLang === 'en' ? translateToEn(origDocumentTitle) : origDocumentTitle;
  if (document.title !== nextTitle) {
    document.title = nextTitle;
  }
}

export function setLang(lang: Lang, persist = true): void {
  const clean: Lang = lang === 'de' ? 'de' : 'en';
  currentLang = clean;
  if (persist) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, clean);
      }
    } catch {
      // ignore storage errors
    }
  }
  syncDocumentMeta();
  if (typeof document !== 'undefined' && document.body) {
    translateSubtree(document.body, true);
  }
  listeners.forEach((cb) => {
    try {
      cb(clean);
    } catch {
      // ignore listener errors
    }
  });
}

export function initI18n(): void {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') return;
  initialized = true;

  // Wrap native confirm/alert so dynamic confirmations translate cleanly in EN
  const origConfirm = window.confirm.bind(window);
  window.confirm = (msg?: string) => origConfirm(t(String(msg ?? '')));
  const origAlert = window.alert.bind(window);
  window.alert = (msg?: unknown) => origAlert(t(String(msg ?? '')));

  const start = () => {
    syncDocumentMeta();
    if (!document.body) return;
    translateSubtree(document.body, true);

    observer = new MutationObserver((mutations) => {
      if (!observing) return;
      observing = false;
      try {
        for (const m of mutations) {
          if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
            processTextNode(m.target as Text, false);
          } else if (m.type === 'attributes' && m.target.nodeType === Node.ELEMENT_NODE) {
            processElementAttrs(m.target as Element, false);
          } else if (m.type === 'childList') {
            m.addedNodes.forEach((node) => translateSubtree(node, false));
          }
        }
      } finally {
        observer?.takeRecords();
        observing = true;
      }
    });

    observing = true;
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });
  };

  if (document.body) {
    start();
  } else {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  }
}
