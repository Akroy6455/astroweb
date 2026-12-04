// Resolves a place name ("Delhi", "Purnia, Bihar", "London, GB", "Springfield, IL, US") to
// coordinates and a timezone using src/lib/cities.json. Server-only.
//
// People and AI assistants write places in many ways, so matching is forgiving: accents are
// ignored ("Ambala" finds "Ambāla"), old names map to the current ones ("Bangalore", "Calcutta"),
// and the parts after the city (state, country, district) are hints. A city that matches more
// hints wins; a hint nothing matches is ignored, except a country name, which must match.

import 'server-only';
import fs from 'fs';
import path from 'path';

type CityRow = [name: string, admin1: string, countryCode: string, lat: number, lon: number, tz: string];

export type Place = { name: string; region: string; countryCode: string; lat: number; lon: number; tz: string; label: string };
export type PlaceResult =
  | { ok: true; place: Place }
  | { ok: false; reason: 'not_found' | 'ambiguous'; candidates: Place[] };

/** Lower case, no accents, punctuation as spaces: "Arāria" and "araria" compare equal. */
export const normPlace = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

let cities: CityRow[] | null = null;
let byName: Map<string, CityRow[]> | null = null;
function loadCities(): { all: CityRow[]; byName: Map<string, CityRow[]> } {
  if (!cities || !byName) {
    const file = path.join(process.cwd(), 'src', 'lib', 'cities.json');
    cities = JSON.parse(fs.readFileSync(file, 'utf8')) as CityRow[];
    byName = new Map();
    for (const c of cities) {
      const k = normPlace(c[0]);
      const list = byName.get(k);
      if (list) list.push(c);
      else byName.set(k, [c]);
    }
  }
  return { all: cities, byName };
}

// Common country names people type, mapped to ISO codes used in cities.json
const COUNTRY_NAMES: Record<string, string> = {
  india: 'IN', bharat: 'IN', usa: 'US', 'united states': 'US', 'united states of america': 'US', america: 'US', us: 'US',
  uk: 'GB', 'united kingdom': 'GB', england: 'GB', britain: 'GB', 'great britain': 'GB', scotland: 'GB', wales: 'GB',
  canada: 'CA', australia: 'AU', 'new zealand': 'NZ', nepal: 'NP', pakistan: 'PK',
  bangladesh: 'BD', 'sri lanka': 'LK', singapore: 'SG', malaysia: 'MY', uae: 'AE',
  'united arab emirates': 'AE', dubai: 'AE', germany: 'DE', france: 'FR', 'south africa': 'ZA',
};

/** Indian states and union territories by their GeoNames admin1 code: the name shown, then other names people use. */
const INDIA_STATES: Record<string, string[]> = {
  '01': ['Andaman and Nicobar Islands', 'andaman and nicobar', 'andaman'],
  '02': ['Andhra Pradesh', 'ap'],
  '03': ['Assam'],
  '05': ['Chandigarh'],
  '07': ['Delhi', 'new delhi', 'nct of delhi', 'national capital territory of delhi', 'delhi ncr', 'ncr'],
  '09': ['Gujarat'],
  '10': ['Haryana'],
  '11': ['Himachal Pradesh', 'hp'],
  '12': ['Jammu and Kashmir', 'jammu kashmir', 'j and k', 'jk'],
  '13': ['Kerala'],
  '14': ['Lakshadweep'],
  '16': ['Maharashtra'],
  '17': ['Manipur'],
  '18': ['Meghalaya'],
  '19': ['Karnataka'],
  '20': ['Nagaland'],
  '21': ['Odisha', 'orissa'],
  '22': ['Puducherry', 'pondicherry'],
  '23': ['Punjab'],
  '24': ['Rajasthan'],
  '25': ['Tamil Nadu', 'tn'],
  '26': ['Tripura'],
  '28': ['West Bengal', 'bengal', 'wb'],
  '29': ['Sikkim'],
  '30': ['Arunachal Pradesh'],
  '31': ['Mizoram'],
  '33': ['Goa'],
  '34': ['Bihar'],
  '35': ['Madhya Pradesh', 'mp'],
  '36': ['Uttar Pradesh', 'up'],
  '37': ['Chhattisgarh', 'chattisgarh'],
  '38': ['Jharkhand'],
  '39': ['Uttarakhand', 'uttaranchal'],
  '40': ['Telangana'],
  '41': ['Ladakh'],
  '52': ['Dadra and Nagar Haveli and Daman and Diu', 'daman and diu', 'dadra and nagar haveli'],
};

/** US states by their code (cities.json stores the code). */
const US_STATES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
  DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
  PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

const GB_NATIONS: Record<string, string[]> = { ENG: ['england'], SCT: ['scotland'], WLS: ['wales'], NIR: ['northern ireland'] };

/** The names a row's region goes by, normalized. */
function regionNames(country: string, admin1: string): string[] {
  const names = [admin1];
  if (country === 'IN') names.push(...(INDIA_STATES[admin1] ?? []));
  if (country === 'US' && US_STATES[admin1]) names.push(US_STATES[admin1]);
  if (country === 'GB') names.push(...(GB_NATIONS[admin1] ?? []));
  return names.map(normPlace);
}

/** The region as shown in a label: the state's name for India, otherwise the stored code. */
const regionLabel = (country: string, admin1: string) => (country === 'IN' && INDIA_STATES[admin1] ? INDIA_STATES[admin1][0] : admin1);

/** Old and alternative names, mapped to the name in cities.json. */
const ALIASES: Record<string, string> = {
  bangalore: 'Bengaluru', bombay: 'Mumbai', calcutta: 'Kolkata', kolkatta: 'Kolkata', madras: 'Chennai', gurgaon: 'Gurugram',
  allahabad: 'Prayagraj', banaras: 'Varanasi', benares: 'Varanasi', benaras: 'Varanasi', kashi: 'Varanasi',
  trivandrum: 'Thiruvananthapuram', pondicherry: 'Puducherry', vizag: 'Visakhapatnam', baroda: 'Vadodara', mysore: 'Mysuru',
  cochin: 'Kochi', poona: 'Pune', purnea: 'Purnia', simla: 'Shimla', mangalore: 'Mangaluru', belgaum: 'Belagavi', hubli: 'Hubballi',
  cawnpore: 'Kanpur', gauhati: 'Guwahati', calicut: 'Kozhikode', trichur: 'Thrissur', trichy: 'Tiruchirappalli',
  trichinopoly: 'Tiruchirappalli', bezwada: 'Vijayawada', panaji: 'Panjim', hardwar: 'Haridwar', darjeeling: 'Darjiling',
  nasik: 'Nashik', faizabad: 'Ayodhya',
};

const toPlace = (c: CityRow): Place => ({
  name: c[0], region: c[1], countryCode: c[2], lat: c[3], lon: c[4], tz: c[5],
  label: [c[0], regionLabel(c[2], c[1]), c[2]].filter(Boolean).join(', '),
});

/** Does this hint (a state, region, country or code) describe the row? */
function hintMatches(c: CityRow, hint: string): boolean {
  if (COUNTRY_NAMES[hint] === c[2]) return true;
  if (hint.length === 2 && hint.toUpperCase() === c[2]) return true;
  return regionNames(c[2], c[1]).includes(hint);
}

export function resolvePlace(query: string): PlaceResult {
  const parts = query.split(',').map(normPlace).filter(Boolean);
  if (parts.length === 0) return { ok: false, reason: 'not_found', candidates: [] };
  const [name, ...hints] = parts;

  // A full country name ("India", "United Kingdom") must match; other hints only rank.
  const countries = hints.filter((h) => h.length > 2 && COUNTRY_NAMES[h]).map((h) => COUNTRY_NAMES[h]);
  const inCountry = (c: CityRow) => countries.every((cc) => c[2] === cc);

  const { all, byName: index } = loadCities();
  const alias = ALIASES[name];
  let pool: CityRow[] = [];
  for (const n of alias ? [normPlace(alias), name] : [name]) {
    pool = (index.get(n) ?? []).filter(inCountry);
    if (pool.length) break;
  }
  if (!pool.length) pool = all.filter((c) => inCountry(c) && normPlace(c[0]).startsWith(name));
  if (!pool.length) return { ok: false, reason: 'not_found', candidates: [] };

  // Keep the cities that match the most hints
  if (hints.length) {
    const score = (c: CityRow) => hints.filter((h) => hintMatches(c, h)).length;
    const best = Math.max(...pool.map(score));
    pool = pool.filter((c) => score(c) === best);
  }

  const codes = new Set(pool.map((c) => c[2]));
  if (pool.length === 1 || codes.size === 1) return { ok: true, place: toPlace(pool[0]) };

  // Same name in several countries and none given: India first (most users),
  // otherwise ask rather than guess.
  const indian = pool.filter((c) => c[2] === 'IN');
  if (indian.length > 0) return { ok: true, place: toPlace(indian[0]) };
  return { ok: false, reason: 'ambiguous', candidates: pool.slice(0, 8).map(toPlace) };
}

/** Edit distance, stopping early once it passes max. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      low = Math.min(low, cur[j]);
    }
    if (low > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** For a name that wasn't found: cities spelled within two letters of it (in the hinted country if one was given), closest first. */
export function similarPlaces(query: string, limit = 5): Place[] {
  const parts = query.split(',').map(normPlace).filter(Boolean);
  if (!parts.length || parts[0].length < 4) return [];
  const [name, ...hints] = parts;
  const countries = new Set(hints.flatMap((h) => (COUNTRY_NAMES[h] ? [COUNTRY_NAMES[h]] : h.length === 2 ? [h.toUpperCase()] : [])));
  const { byName: index } = loadCities();
  const near: { d: number; hints: number; c: CityRow }[] = [];
  for (const [n, rows] of index) {
    if (n[0] !== name[0]) continue;
    const d = distance(name, n, 2);
    if (d > 2) continue;
    for (const c of rows) {
      if (countries.size && !countries.has(c[2])) continue;
      near.push({ d, hints: hints.filter((h) => hintMatches(c, h)).length, c });
    }
  }
  near.sort((x, y) => y.hints - x.hints || x.d - y.d || (x.c[2] === 'IN' ? -1 : 0) - (y.c[2] === 'IN' ? -1 : 0));
  return near.slice(0, limit).map((x) => toPlace(x.c));
}
