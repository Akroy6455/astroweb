// Resolves a place name ("Delhi", "London, GB", "Springfield, IL, US") to
// coordinates and a timezone using src/lib/cities.json. Server-only.

import 'server-only';
import fs from 'fs';
import path from 'path';

type CityRow = [name: string, admin1: string, countryCode: string, lat: number, lon: number, tz: string];

export type Place = { name: string; region: string; countryCode: string; lat: number; lon: number; tz: string; label: string };
export type PlaceResult =
  | { ok: true; place: Place }
  | { ok: false; reason: 'not_found' | 'ambiguous'; candidates: Place[] };

let cities: CityRow[] | null = null;
function loadCities(): CityRow[] {
  if (!cities) {
    const file = path.join(process.cwd(), 'src', 'lib', 'cities.json');
    cities = JSON.parse(fs.readFileSync(file, 'utf8')) as CityRow[];
  }
  return cities;
}

// Common country names people type, mapped to ISO codes used in cities.json
const COUNTRY_NAMES: Record<string, string> = {
  india: 'IN', bharat: 'IN', usa: 'US', 'united states': 'US', america: 'US', us: 'US',
  uk: 'GB', 'united kingdom': 'GB', england: 'GB', britain: 'GB', 'great britain': 'GB',
  canada: 'CA', australia: 'AU', 'new zealand': 'NZ', nepal: 'NP', pakistan: 'PK',
  bangladesh: 'BD', 'sri lanka': 'LK', singapore: 'SG', malaysia: 'MY', uae: 'AE',
  'united arab emirates': 'AE', dubai: 'AE', germany: 'DE', france: 'FR', 'south africa': 'ZA',
};

const toPlace = (c: CityRow): Place => ({
  name: c[0], region: c[1], countryCode: c[2], lat: c[3], lon: c[4], tz: c[5],
  label: [c[0], c[1], c[2]].filter(Boolean).join(', '),
});

export function resolvePlace(query: string): PlaceResult {
  const parts = query.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return { ok: false, reason: 'not_found', candidates: [] };

  const name = parts[0].toLowerCase();
  let country: string | undefined;
  let region: string | undefined;
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    country = COUNTRY_NAMES[last.toLowerCase()] ?? (last.length === 2 ? last.toUpperCase() : undefined);
    if (parts.length > 2) region = parts[1].toLowerCase();
    else if (!country) region = last.toLowerCase(); // "Springfield, IL"
  }

  const all = loadCities();
  const inScope = (c: CityRow) =>
    (!country || c[2] === country) && (!region || c[1].toLowerCase() === region);

  const exact = all.filter((c) => c[0].toLowerCase() === name && inScope(c));
  const pool = exact.length > 0 ? exact : all.filter((c) => c[0].toLowerCase().startsWith(name) && inScope(c));
  if (pool.length === 0) return { ok: false, reason: 'not_found', candidates: [] };

  const countries = new Set(pool.map((c) => c[2]));
  if (pool.length === 1 || countries.size === 1) return { ok: true, place: toPlace(pool[0]) };

  // Same name in several countries and none given: India first (most users),
  // otherwise ask rather than guess.
  const indian = pool.filter((c) => c[2] === 'IN');
  if (indian.length > 0) return { ok: true, place: toPlace(indian[0]) };
  return { ok: false, reason: 'ambiguous', candidates: pool.slice(0, 8).map(toPlace) };
}
