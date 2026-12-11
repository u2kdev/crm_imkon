// ISO 3166-1 alpha-3 → alpha-2 mapping (flagcdn & flag-icons use alpha-2).
const ALPHA3_TO_ALPHA2: Record<string, string> = {
  AFG: 'af', ALB: 'al', DZA: 'dz', AND: 'ad', AGO: 'ao', ARG: 'ar', ARM: 'am',
  AUS: 'au', AUT: 'at', AZE: 'az', BHR: 'bh', BGD: 'bd', BLR: 'by', BEL: 'be',
  BIH: 'ba', BRA: 'br', BGR: 'bg', CAN: 'ca', CHL: 'cl', CHN: 'cn', COL: 'co',
  HRV: 'hr', CUB: 'cu', CYP: 'cy', CZE: 'cz', DNK: 'dk', EGY: 'eg', EST: 'ee',
  FIN: 'fi', FRA: 'fr', GEO: 'ge', DEU: 'de', GRC: 'gr', HUN: 'hu', ISL: 'is',
  IND: 'in', IDN: 'id', IRN: 'ir', IRQ: 'iq', IRL: 'ie', ISR: 'il', ITA: 'it',
  JPN: 'jp', JOR: 'jo', KAZ: 'kz', KEN: 'ke', KWT: 'kw', KGZ: 'kg', LVA: 'lv',
  LBN: 'lb', LBY: 'ly', LTU: 'lt', LUX: 'lu', MYS: 'my', MLT: 'mt', MEX: 'mx',
  MDA: 'md', MNG: 'mn', MNE: 'me', MAR: 'ma', NLD: 'nl', NZL: 'nz', NGA: 'ng',
  MKD: 'mk', NOR: 'no', OMN: 'om', PAK: 'pk', PAN: 'pa', PRY: 'py', PER: 'pe',
  PHL: 'ph', POL: 'pl', PRT: 'pt', QAT: 'qa', ROU: 'ro', RUS: 'ru', SAU: 'sa',
  SRB: 'rs', SGP: 'sg', SVK: 'sk', SVN: 'si', ZAF: 'za', KOR: 'kr', ESP: 'es',
  LKA: 'lk', SWE: 'se', CHE: 'ch', SYR: 'sy', TWN: 'tw', TJK: 'tj', THA: 'th',
  TUR: 'tr', TKM: 'tm', UKR: 'ua', ARE: 'ae', GBR: 'gb', USA: 'us', UZB: 'uz',
  VNM: 'vn', YEM: 'ye',
  // Non-standard aliases used historically in this DB
  ENG: 'gb', GER: 'de', SUI: 'ch', NED: 'nl', CRO: 'hr', SLO: 'si', BUL: 'bg',
  RUM: 'ro', LAT: 'lv', LIT: 'lt', SWI: 'ch', TRR: 'tr',
  BAA: 'ae', // Birlashgan Arab Amirliklari (UAE) — local Uzbek abbreviation
};

// Country name (uz + en + variants) → ISO alpha-2.
const NAME_TO_ALPHA2: Record<string, string> = {
  // Uzbek
  afgoniston: 'af', albaniya: 'al', aljir: 'dz', angliya: 'gb', argentina: 'ar',
  armaniston: 'am', avstraliya: 'au', avstriya: 'at', ozarbayjon: 'az',
  bahrayn: 'bh', bangladesh: 'bd', belarusiya: 'by', belorussiya: 'by',
  belgiya: 'be', bolgariya: 'bg', boliviya: 'bo', braziliya: 'br',
  'buyuk britaniya': 'gb', chekhiya: 'cz', chexiya: 'cz', chili: 'cl',
  daniya: 'dk', estoniya: 'ee', filippin: 'ph', finlandiya: 'fi',
  finlyandiya: 'fi', fransiya: 'fr', germaniya: 'de', gollandiya: 'nl',
  gretsiya: 'gr', gruziya: 'ge', hindiston: 'in', indoneziya: 'id',
  irlandiya: 'ie', ispaniya: 'es', isroil: 'il', italiya: 'it',
  janubiy_koreya: 'kr', 'janubiy koreya': 'kr', kanada: 'ca', kipr: 'cy',
  kolumbiya: 'co', koreya: 'kr', 'koreya respublikasi': 'kr', latviya: 'lv',
  litva: 'lt', luxemburg: 'lu', lyuksemburg: 'lu', malayziya: 'my',
  malta: 'mt', maltiya: 'mt', marokash: 'ma', meksika: 'mx', misr: 'eg',
  moldaviya: 'md', mongoliya: 'mn', niderlandiya: 'nl', norvegiya: 'no',
  ozbekiston: 'uz', "o'zbekiston": 'uz', uzbekiston: 'uz',
  pokiston: 'pk', polsha: 'pl', portugaliya: 'pt', qirghiziston: 'kg',
  qirgiziston: 'kg', qozogiston: 'kz', rossiya: 'ru', ruminiya: 'ro',
  rumuniya: 'ro', saudiya: 'sa', "saudiya arabistoni": 'sa', serbiya: 'rs',
  shvetsiya: 'se', shveytsariya: 'ch', singapur: 'sg', slovakiya: 'sk',
  sloveniya: 'si', tailand: 'th', tojikiston: 'tj', turkiya: 'tr',
  turkmaniston: 'tm', ukraina: 'ua', vengriya: 'hu', vyetnam: 'vn',
  xitoy: 'cn', xorvatiya: 'hr', yaponiya: 'jp',
  // English
  afghanistan: 'af', albania: 'al', algeria: 'dz', argentina_en: 'ar',
  armenia: 'am', australia: 'au', austria: 'at', azerbaijan: 'az',
  bahrain: 'bh', bangladesh_en: 'bd', belarus: 'by', belgium: 'be',
  bolivia: 'bo', brazil: 'br', bulgaria: 'bg', canada: 'ca',
  chile: 'cl', china: 'cn', colombia: 'co', croatia: 'hr', cyprus: 'cy',
  czech: 'cz', 'czech republic': 'cz', czechia: 'cz', denmark: 'dk',
  egypt: 'eg', england: 'gb', estonia: 'ee', finland: 'fi', france: 'fr',
  georgia: 'ge', germany: 'de', greece: 'gr', hungary: 'hu', iceland: 'is',
  india: 'in', indonesia: 'id', iran: 'ir', iraq: 'iq', ireland: 'ie',
  israel: 'il', italy: 'it', japan: 'jp', jordan: 'jo', kazakhstan: 'kz',
  kenya: 'ke', kuwait: 'kw', kyrgyzstan: 'kg', latvia: 'lv',
  lebanon: 'lb', libya: 'ly', lithuania: 'lt', luxembourg: 'lu',
  malaysia: 'my', mexico: 'mx', moldova: 'md', mongolia: 'mn',
  montenegro: 'me', morocco: 'ma', netherlands: 'nl', 'new zealand': 'nz',
  nigeria: 'ng', 'north macedonia': 'mk', norway: 'no', oman: 'om',
  pakistan: 'pk', panama: 'pa', paraguay: 'py', peru: 'pe',
  philippines: 'ph', poland: 'pl', portugal: 'pt', qatar: 'qa',
  romania: 'ro', russia: 'ru', 'saudi arabia': 'sa', saudi: 'sa',
  serbia: 'rs', singapore: 'sg', slovakia: 'sk', slovenia: 'si',
  'south africa': 'za', 'south korea': 'kr', spain: 'es', 'sri lanka': 'lk',
  sweden: 'se', switzerland: 'ch', syria: 'sy', taiwan: 'tw',
  tajikistan: 'tj', thailand: 'th', turkey: 'tr', turkmenistan: 'tm',
  uae: 'ae', 'united arab emirates': 'ae',
  baa: 'ae', 'birlashgan arab amirliklari': 'ae', 'birlashgan arab amirligi': 'ae',
  ukraine: 'ua', uk: 'gb',
  'united kingdom': 'gb', usa: 'us', 'united states': 'us', amerika: 'us',
  uzbekistan: 'uz', vietnam: 'vn', yemen: 'ye',
};

/** Normalize a 2- or 3-letter country code to the 2-letter form flagcdn expects. */
export function getFlag2Code(code: string | null | undefined): string {
  if (!code) return 'xx';
  const upper = code.toUpperCase().trim();
  if (upper.length === 2) return upper.toLowerCase();
  return ALPHA3_TO_ALPHA2[upper] || upper.slice(0, 2).toLowerCase();
}

/**
 * Resolve an ISO alpha-2 code from a country name and/or code.
 * Tries code (2-letter passthrough, then alpha-3 map), then name (exact, then substring).
 * Returns null if nothing matches — caller should render a placeholder.
 */
export function getCountryIso(
  name?: string | null,
  code?: string | null,
): string | null {
  if (code) {
    const c = code.trim().toLowerCase();
    if (c.length === 2) return c;
    const fromAlpha3 = ALPHA3_TO_ALPHA2[code.toUpperCase().trim()];
    if (fromAlpha3) return fromAlpha3;
  }
  if (name) {
    const n = name.trim().toLowerCase();
    if (NAME_TO_ALPHA2[n]) return NAME_TO_ALPHA2[n];
    for (const [key, iso] of Object.entries(NAME_TO_ALPHA2)) {
      if (n.includes(key) || key.includes(n)) return iso;
    }
  }
  return null;
}

/**
 * Build a proxied flagcdn URL from a stored flagUrl or a country code.
 * If the stored flagUrl points to a non-2-letter slug, falls back to the code-based path.
 */
export function flagUrlFromCountry(
  flagUrl: string | null | undefined,
  code: string | null | undefined,
  width: 20 | 40 | 80 = 40,
): string {
  if (flagUrl) {
    const proxied = flagUrl.replace('https://flagcdn.com/', '/proxy/flags/');
    const badAlpha3 = proxied.match(/\/proxy\/flags\/w\d+\/([a-z]{3})\.(png|svg)/i);
    if (!badAlpha3) return proxied;
  }
  return `/proxy/flags/w${width}/${getFlag2Code(code)}.png`;
}
