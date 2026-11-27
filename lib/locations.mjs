// Recognizes countries and regions in the location strings that job sources use.
// Only what eligibility needs: is Argentina included, is the scope Latin America, is it worldwide.

const COUNTRIES = {
  AR: ['argentina', 'ar'],
  BO: ['bolivia'], BR: ['brazil', 'brasil', 'br'], CL: ['chile', 'cl'], CO: ['colombia', 'co'],
  CR: ['costa rica'], CU: ['cuba'], DO: ['dominican republic', 'república dominicana', 'republica dominicana'],
  EC: ['ecuador'], SV: ['el salvador'], GT: ['guatemala'], HN: ['honduras'], MX: ['mexico', 'méxico', 'mx'],
  NI: ['nicaragua'], PA: ['panama', 'panamá'], PY: ['paraguay'], PE: ['peru', 'perú', 'pe'], PR: ['puerto rico'],
  UY: ['uruguay', 'uy'], VE: ['venezuela'],
  US: ['united states', 'united states of america', 'usa', 'us', 'u.s.', 'u.s.a.', 'california', 'federal'],
  CA: ['canada', 'ca'], GB: ['united kingdom', 'uk', 'great britain', 'england', 'united kingdom of great britain and northern ireland'],
  IE: ['ireland'], FR: ['france'], DE: ['germany'], NL: ['netherlands'], ES: ['spain'], PT: ['portugal'],
  PL: ['poland'], RO: ['romania'], BG: ['bulgaria'], CY: ['cyprus'], LT: ['lithuania'], LV: ['latvia'],
  EE: ['estonia'], SE: ['sweden'], CH: ['switzerland'], CZ: ['czech republic', 'czechia'], HU: ['hungary'],
  IT: ['italy'], AT: ['austria'], BE: ['belgium'], DK: ['denmark'], NO: ['norway'], FI: ['finland'],
  GR: ['greece'], UA: ['ukraine'], RS: ['serbia'], HR: ['croatia'], TR: ['turkey', 'türkiye', 'turkiye'],
  IL: ['israel'], AE: ['united arab emirates', 'uae'], ZA: ['south africa'], EG: ['egypt'], NG: ['nigeria'],
  KE: ['kenya'], IN: ['india'], PK: ['pakistan'], PH: ['philippines'], ID: ['indonesia'], SG: ['singapore'],
  MY: ['malaysia'], TH: ['thailand'], VN: ['vietnam'], HK: ['hong kong'], TW: ['taiwan'], JP: ['japan'],
  KR: ['south korea', 'korea'], CN: ['china'], AU: ['australia'], NZ: ['new zealand'],
};
export const LATAM = new Set(['AR', 'BO', 'BR', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'SV', 'GT', 'HN', 'MX', 'NI', 'PA', 'PY', 'PE', 'PR', 'UY', 'VE']);

// Two-letter US state codes, as in "San Francisco, CA" or "Atlanta, GA - Hybrid". CA is read as California
// only after a comma, because alone it is Canada's code.
const US_STATES = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '));

const NAME_TO_CODE = new Map();
for (const [code, names] of Object.entries(COUNTRIES)) for (const n of names) NAME_TO_CODE.set(n, code);
const LONG_NAMES = [...NAME_TO_CODE.keys()].filter((n) => n.length > 3).sort((a, b) => b.length - a.length);

const REGION_LATAM = /\b(latin america|latam|latinoam[ée]rica|south america|am[ée]ricas|the americas|americas only)\b/i;
const REGION_GLOBAL = /\b(anywhere|worldwide|world ?wide|global|cualquier (lugar|pa[íi]s))\b/i;
const REGION_OTHER = /\b(north america|emea|europe|apac|asia|africa|oceania|middle east)\b/i;

const strip = (s) => String(s ?? '').normalize('NFC').replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}/gu, ' ').toLowerCase();

/**
 * Reads one location string. Returns the ISO codes found and the region hints.
 * Unknown tokens (cities, company names) are ignored, so a string with no known country returns no codes.
 */
export function parseLocation(text) {
  const raw = String(text ?? '');
  const s = ` ${strip(raw)} `;
  const codes = new Set();
  for (const name of LONG_NAMES) {
    const re = new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u');
    if (re.test(s)) codes.add(NAME_TO_CODE.get(name));
  }
  // Short codes and US states: only as separate uppercase tokens in the original text ("Remote, US", "CA - Remote").
  for (const m of raw.matchAll(/(^|[^A-Za-z])([A-Z]{2,3}|U\.S\.A?\.?)(?=[^A-Za-z]|$)/g)) {
    const tok = m[2];
    const lower = tok.toLowerCase();
    const before = raw.slice(0, m.index + m[1].length);
    if (US_STATES.has(tok) && /,\s*$/.test(before)) codes.add('US');
    else if (NAME_TO_CODE.has(lower)) codes.add(NAME_TO_CODE.get(lower));
  }
  return {
    codes: [...codes],
    latamRegion: REGION_LATAM.test(s),
    globalRegion: REGION_GLOBAL.test(s),
    otherRegion: REGION_OTHER.test(s) && !REGION_LATAM.test(s),
  };
}

/** An ISO 3166-1 alpha-2 code from a structured field (Lever's `country`), or null. */
export function isoCode(value) {
  const v = String(value ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(v) ? v : null;
}

/** Merges several location strings into one view. */
export function parseLocations(list) {
  const parts = list.filter((x) => x != null && String(x).trim() !== '').map(parseLocation);
  return {
    codes: [...new Set(parts.flatMap((p) => p.codes))],
    latamRegion: parts.some((p) => p.latamRegion),
    globalRegion: parts.some((p) => p.globalRegion),
    otherRegion: parts.some((p) => p.otherRegion),
  };
}
