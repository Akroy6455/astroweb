// Server-side calculations for the AI tools (/mcp). Uses the same engine
// functions as the website, with the site's default settings, and returns
// compact summaries an AI assistant can read.
//
// The engine's chart output is untyped (the website treats it as `any` too).
/* eslint-disable @typescript-eslint/no-explicit-any */

import 'server-only';
import { DateTime } from 'luxon';
import tzlookup from 'tz-lookup';
import { calculateChart, calculateTaraNirnayData } from '@/lib/astrology';
import { DEFAULT_NDS_WEIGHTS } from '@/lib/nds_engine';
import { calculateTimingOfEvents } from '@/lib/timing_engine';
import { scoreTransitPoint, type TransitDataPoint } from '@/lib/transitScore';
import { resolvePlace, type Place } from '@/lib/places';
import { buildChartLink, type ChartTab, type TimingQuestion } from '@/lib/chartLink';

export const AYANAMSHAS = [
  'Raman', 'Lahiri', 'TrueCitra', 'KP', 'Pushya', 'SuryaSiddhanta', 'UshaShashi', 'Yukteshwar',
  'JNBhasin', 'Fagan', 'Deluce', 'DjwhalKhul', 'Aldebaran15', 'GalCenter0', 'Hipparchos', 'Sassanian', 'Tropical',
] as const;
export type Ayanamsha = (typeof AYANAMSHAS)[number];

export type BirthInput = {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM[:SS], local time at the place
  place?: string;
  lat?: number;
  lon?: number;
  tz?: string;
  name?: string;
  ayanamsha?: Ayanamsha;
};

export class UserFacingError extends Error {}

type Location = { lat: number; lon: number; tz: string; label: string };

/** Works out coordinates and timezone, from lat/lon or a place name. */
export function resolveLocation(b: BirthInput): Location {
  if (b.lat !== undefined && b.lon !== undefined) {
    let tz = b.tz;
    if (tz && !DateTime.local().setZone(tz).isValid) throw new UserFacingError(`Unknown timezone "${tz}". Use an IANA name such as Asia/Kolkata.`);
    if (!tz) tz = tzlookup(b.lat, b.lon);
    return { lat: b.lat, lon: b.lon, tz, label: b.place || `${b.lat}, ${b.lon}` };
  }
  if (!b.place) throw new UserFacingError('Give the birth place (place) or its coordinates (lat and lon).');
  const found = resolvePlace(b.place);
  if (found.ok) return { lat: found.place.lat, lon: found.place.lon, tz: found.place.tz, label: found.place.label };
  if (found.reason === 'ambiguous') {
    throw new UserFacingError(
      `"${b.place}" matches places in several countries: ${found.candidates.map(placeText).join('; ')}. ` +
        'Ask which one, then call again with the country added (e.g. "London, GB") or with lat/lon.',
    );
  }
  throw new UserFacingError(`No city named "${b.place}" was found. Try a nearby larger city, or pass lat and lon.`);
}

export const placeText = (p: Place) => `${p.label} (${p.lat}, ${p.lon}, ${p.tz})`;

// ---------------------------------------------------------------------------
// Chart and Tara Nirnay, with a small in-memory cache: an assistant usually
// asks several questions about the same birth details in a row.

type Chart = any; // engine output, as the website receives it (JSON)
type TaraNirnay = { dashaTimeSeries: any[]; transitTimeSeries: TransitDataPoint[] };
type Computed = { chart: Chart; location: Location; taraNirnay?: TaraNirnay };

const CACHE_SIZE = 30;
const cache = new Map<string, Computed>();
const cacheKey = (b: BirthInput, loc: Location) =>
  [b.date, b.time, loc.lat.toFixed(4), loc.lon.toFixed(4), loc.tz, b.ayanamsha ?? 'Raman'].join('|');

function remember(key: string, value: Computed) {
  cache.delete(key);
  cache.set(key, value);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string);
}

/** Same steps as the website's getKundliData server action. */
function computeChartRaw(b: BirthInput, loc: Location): Chart {
  const [year, month, day] = b.date.split('-').map(Number);
  const [hour, minute, second = 0] = b.time.split(':').map(Number);
  const local = DateTime.fromObject({ year, month, day, hour, minute, second }, { zone: loc.tz });
  if (!local.isValid) throw new UserFacingError(`Invalid date or time: ${b.date} ${b.time}.`);
  const tzOffset = local.offset / 60;

  const utDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  utDate.setMinutes(utDate.getMinutes() - tzOffset * 60);
  const localDayOfWeek = new Date(year, month - 1, day).getDay();

  const ayanamsha = JSON.stringify({ id: b.ayanamsha ?? 'Raman', offset: 0, sign: 1, deg: 0, min: 0, sec: 0 });
  const res: any = calculateChart(
    utDate.getUTCFullYear(), utDate.getUTCMonth() + 1, utDate.getUTCDate(),
    utDate.getUTCHours() + utDate.getUTCMinutes() / 60 + utDate.getUTCSeconds() / 3600,
    loc.lat, loc.lon, localDayOfWeek, ayanamsha,
  );
  res.birthDate = utDate.toISOString();
  // The website passes the chart through JSON; do the same so results match.
  return JSON.parse(JSON.stringify(res));
}

export function getChart(b: BirthInput): Computed {
  const location = resolveLocation(b);
  const key = cacheKey(b, location);
  const hit = cache.get(key);
  if (hit) return hit;
  const computed: Computed = { chart: computeChartRaw(b, location), location };
  remember(key, computed);
  return computed;
}

export function getTaraNirnay(b: BirthInput): Computed & { taraNirnay: TaraNirnay } {
  const computed = getChart(b);
  if (!computed.taraNirnay) {
    computed.taraNirnay = calculateTaraNirnayData(computed.chart, DEFAULT_NDS_WEIGHTS) as TaraNirnay;
  }
  return computed as Computed & { taraNirnay: TaraNirnay };
}

// ---------------------------------------------------------------------------
// Summaries

const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const deg = (x: number) => {
  const d = Math.floor(x);
  const m = Math.floor((x - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}'`;
};
const day = (iso: string) => iso.slice(0, 10);
const round = (x: number) => Math.round(x);

export function chartLinkFor(b: BirthInput, loc: Location, tab?: ChartTab, q?: TimingQuestion) {
  return buildChartLink({
    name: b.name, date: b.date, time: b.time,
    lat: Number(loc.lat.toFixed(4)), lon: Number(loc.lon.toFixed(4)), tz: loc.tz,
    place: b.place ? loc.label : undefined, tab, q,
  });
}

/** Mahadasha / Antardasha / Pratyantardasha running on a date. */
export function runningDasha(chart: Chart, at: Date) {
  const t = at.getTime();
  const within = (p: any) => new Date(p.start).getTime() <= t && t < new Date(p.end).getTime();
  const md = (chart.dasha || []).find(within);
  const ad = md?.subPeriods?.find(within);
  const pd = ad?.subPeriods?.find(within);
  const span = (p: any) => (p ? { planet: p.planet, start: day(p.start), end: day(p.end) } : null);
  return { mahadasha: span(md), antardasha: span(ad), pratyantardasha: span(pd) };
}

export function summarizeChart(b: BirthInput, c: Computed) {
  const { chart, location } = c;
  const lagnaIdx = chart.lagna.rasi.index;
  const house = (signIdx: number) => ((signIdx - lagnaIdx + 12) % 12) + 1;
  const body = (p: any) => ({
    sign: p.rasi.name,
    degree: deg(p.rasi.degreesInSign),
    nakshatra: `${p.nakshatra.name} pada ${p.nakshatra.pada}`,
    nakshatraLord: p.nakshatra.lord,
    navamsha: p.navamsha?.name,
  });
  return {
    birth: { name: b.name, date: b.date, time: b.time, place: location.label, lat: location.lat, lon: location.lon, timezone: location.tz, ayanamsha: b.ayanamsha ?? 'Raman' },
    ascendant: body(chart.lagna),
    planets: chart.positions.map((p: any) => ({
      planet: p.name,
      ...body(p),
      house: house(p.rasi.index),
      retrograde: !!p.retrograde,
    })),
    birthPanchang: chart.panchang && {
      weekday: chart.panchang.vaar?.name,
      tithi: chart.panchang.tithi?.name,
      nakshatra: chart.panchang.nakshatra?.name,
      yoga: chart.panchang.yoga?.name,
      karana: chart.panchang.karana?.name,
    },
    currentDasha: runningDasha(chart, new Date()),
    houseSystem: 'Whole sign houses counted from the ascendant',
    chartLink: chartLinkFor(b, location),
  };
}

export function summarizeDasha(b: BirthInput, c: Computed, fromIso?: string, years = 20) {
  const from = fromIso ? new Date(fromIso) : new Date();
  const to = new Date(from.getTime() + years * 365.25 * 864e5);
  const overlaps = (p: any) => new Date(p.end) > from && new Date(p.start) < to;
  const periods = (c.chart.dasha || []).filter(overlaps).map((md: any) => ({
    mahadasha: md.planet,
    start: day(md.start),
    end: day(md.end),
    antardashas: (md.subPeriods || []).filter(overlaps).map((ad: any) => ({ planet: ad.planet, start: day(ad.start), end: day(ad.end) })),
  }));
  return {
    system: 'Vimshottari (from the Moon)',
    window: { from: day(from.toISOString()), to: day(to.toISOString()) },
    running: runningDasha(c.chart, new Date()),
    periods,
    chartLink: chartLinkFor(b, c.location, 'Dasha'),
  };
}

type Monthly = { month: string; score: number; dasha: string };

/** Averages 15-day points into calendar months within [from, to). */
function monthly(points: { date: string; finalScore: number; mdPlanet?: string; adPlanet?: string }[], from: Date, to: Date): Monthly[] {
  const buckets = new Map<string, { sum: number; n: number; dasha: string }>();
  for (const p of points) {
    const t = new Date(p.date);
    if (t < from || t >= to) continue;
    const key = p.date.slice(0, 7);
    const b = buckets.get(key) ?? { sum: 0, n: 0, dasha: `${p.mdPlanet}/${p.adPlanet}` };
    b.sum += p.finalScore;
    b.n++;
    buckets.set(key, b);
  }
  return [...buckets.entries()].map(([month, b]) => ({ month, score: round(b.sum / b.n), dasha: b.dasha }));
}

/** Stretches of consecutive months at or above a threshold, best first. */
function bestWindows(months: Monthly[], limit = 5) {
  if (months.length === 0) return [];
  const sorted = [...months].map((m) => m.score).sort((a, b) => b - a);
  const threshold = Math.max(10, sorted[Math.floor(sorted.length * 0.25)] ?? 0);
  const windows: { from: string; to: string; averageScore: number; peakScore: number; dasha: string }[] = [];
  let run: Monthly[] = [];
  const flush = () => {
    if (run.length) {
      windows.push({
        from: run[0].month,
        to: run[run.length - 1].month,
        averageScore: round(run.reduce((s, m) => s + m.score, 0) / run.length),
        peakScore: Math.max(...run.map((m) => m.score)),
        dasha: [...new Set(run.map((m) => m.dasha))].join(', '),
      });
    }
    run = [];
  };
  for (const m of months) {
    if (m.score >= threshold) run.push(m);
    else flush();
  }
  flush();
  return windows.sort((a, b) => b.averageScore - a.averageScore).slice(0, limit);
}

function monthWindow(fromIso: string | undefined, months: number) {
  const from = fromIso ? new Date(fromIso) : new Date();
  from.setUTCDate(1);
  from.setUTCHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + months);
  return { from, to };
}

export function summarizeTaraNirnay(b: BirthInput, c: Computed & { taraNirnay: TaraNirnay }, fromIso?: string, months = 24) {
  const { from, to } = monthWindow(fromIso, months);
  const scored = c.taraNirnay.transitTimeSeries.map((p) => scoreTransitPoint(p, DEFAULT_NDS_WEIGHTS));
  const series = monthly(scored, from, to);

  // Dasha-only Net Dasha Score, averaged per Mahadasha/Antardasha
  const groups: { dasha: string; start: string; sum: number; n: number }[] = [];
  for (const p of c.taraNirnay.dashaTimeSeries) {
    const label = `${p.mdPlanet}/${p.adPlanet}`;
    const last = groups[groups.length - 1];
    if (last && last.dasha === label) { last.sum += p.percentage; last.n++; }
    else groups.push({ dasha: label, start: p.date, sum: p.percentage, n: 1 });
  }
  const inWindow = groups
    .map((g, i) => ({ g, end: groups[i + 1]?.start }))
    .filter(({ g, end }) => new Date(g.start) < to && (!end || new Date(end) > from))
    .map(({ g, end }) => ({ dasha: g.dasha, from: day(g.start), to: end ? day(end) : undefined, averageNds: round(g.sum / g.n) }));

  const now = Date.now();
  const current = scored.reduce((best: any, p) => (Math.abs(new Date(p.date).getTime() - now) < Math.abs(new Date(best.date).getTime() - now) ? p : best), scored[0]);

  return {
    explanation:
      'Net Dasha Flow (NDF) scores how favourable the running dasha is, from -100 (very difficult) to +100 (very favourable). ' +
      'transitWeightedScore also weights it by the live transits of the dasha lords, as on the Tara Nirnay graph. Default method settings.',
    now: current && {
      dasha: `${current.mdPlanet}/${current.adPlanet}/${current.pdPlanet}`,
      transitWeightedScore: round(current.finalScore),
      baseDashaScore: round(current.baseNds),
    },
    window: { from: day(from.toISOString()), to: day(to.toISOString()) },
    dashaPeriods: inWindow,
    monthlyTransitWeightedScore: series,
    bestWindows: bestWindows(series),
    hardestMonths: [...series].sort((a, b) => a.score - b.score).slice(0, 3),
    chartLink: chartLinkFor(b, c.location, 'TaraNirnay'),
  };
}

export const TIMING_QUESTIONS = ['job', 'wealth', 'goodTime'] as const;

export function summarizeTiming(
  b: BirthInput,
  c: Computed & { taraNirnay: TaraNirnay },
  question: (typeof TIMING_QUESTIONS)[number],
  fromIso?: string,
  months = 36,
) {
  const { chart } = c;
  // Same day/night test as the website's Uttar tab
  let isDay = true;
  if (chart?.panchang?.sunrise && chart?.panchang?.sunset && chart?.date) {
    const bd = new Date(chart.date).getTime();
    isDay = bd > new Date(chart.panchang.sunrise).getTime() && bd < new Date(chart.panchang.sunset).getTime();
  }
  const timed = calculateTimingOfEvents(
    c.taraNirnay.transitTimeSeries,
    chart.positions || [],
    chart.lagna || { longitude: 0 },
    isDay,
    (DEFAULT_NDS_WEIGHTS.timingOptions ?? {}) as any,
    question,
  ) as TransitDataPoint[];

  const { from, to } = monthWindow(fromIso, months);
  const scored = timed.map((p) => scoreTransitPoint(p, DEFAULT_NDS_WEIGHTS));
  const series = monthly(scored, from, to);
  const labels = { job: 'getting a job or career progress', wealth: 'gaining wealth', goodTime: 'a generally good period' };

  return {
    question: labels[question],
    explanation:
      'Score per month from -100 to +100, as on the Uttar (Timing of Events) graph: Net Dasha Flow weighted by transits and by the rules for this question. ' +
      'Higher means more supportive. bestWindows are the strongest stretches of consecutive months.',
    window: { from: day(from.toISOString()), to: day(to.toISOString()) },
    bestWindows: bestWindows(series),
    monthlyScore: series,
    chartLink: chartLinkFor(b, c.location, 'Uttar', question),
  };
}

export function summarizePanchang(dateIso: string, time: string, loc: Location) {
  const chart = computeChartRaw({ date: dateIso, time }, loc);
  const p = chart.panchang || {};
  const moon = chart.positions.find((x: any) => x.name === 'Moon');
  const sun = chart.positions.find((x: any) => x.name === 'Sun');
  return {
    date: dateIso,
    time,
    place: loc.label,
    timezone: loc.tz,
    weekday: p.vaar?.name,
    tithi: p.tithi && { name: p.tithi.name, percentCompleted: round(p.tithi.percentCompleted) },
    nakshatra: p.nakshatra && { name: p.nakshatra.name, pada: p.nakshatra.pada, percentCompleted: round(p.nakshatra.percentCompleted) },
    yoga: p.yoga && { name: p.yoga.name, percentCompleted: round(p.yoga.percentCompleted) },
    karana: p.karana?.name,
    sunSign: sun && SIGNS[sun.rasi.index],
    moonSign: moon && SIGNS[moon.rasi.index],
    ascendant: chart.lagna && `${chart.lagna.rasi.name} ${deg(chart.lagna.rasi.degreesInSign)}`,
  };
}
