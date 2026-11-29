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
import { calculateTimingOfEvents, type CustomQuestion } from '@/lib/timing_engine';
import { evaluateCustomQuestion } from '@/lib/customTiming';
import { isDayBirth } from '@/lib/sahamas';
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

type Multipliers = {
  /** Total multiplier applied to the dasha score: 1 + sum of (each enabled multiplier - 1) */
  total: number;
  /** Ashtakavarga strength of all transiting planets (average) */
  ashtakavargaTransitAvg: number;
  /** Ashtakavarga strength of the Mahadasha lord's transit */
  mdLordAshtakavarga: number;
  /** Ashtakavarga strength of the Antardasha lord's transit */
  adLordAshtakavarga: number;
  /** Navtara (Tara) of all transiting planets (average) */
  navtaraTransitAvg: number;
  /** Navtara of the Mahadasha lord's transit */
  mdLordNavtara: number;
  /** Navtara of the Antardasha lord's transit */
  adLordNavtara: number;
  /** Benefic/malefic lordship transits over Ascendant and Moon (average of all planets) */
  lordshipTransitAvg: number;
  /** Same for the Mahadasha and Antardasha lords (combined) */
  lordshipMdAd: number;
  /** Question-specific rules (Uttar only) */
  timing?: number;
};

type Monthly = {
  month: string;
  dasha: string;
  /** As plotted on the graph: clipped to ±100 */
  score: number;
  /** Before clipping; above 100 means the indicators stack up beyond the graph's limit */
  uncappedScore: number;
  /** Net Dasha Score of the running dasha before transits and question rules */
  baseDashaScore: number;
  multipliers: Multipliers;
  /** Question-specific factors seen this month (Uttar only), with how many of the month's samples they applied to */
  factors?: { factor: string; multiplier: number; samples: string }[];
};

type ScoredPoint = {
  date: string; finalScore: number; rawScore: number; baseNds: number; M: number;
  avgMultiplier: number; mdLordMultiplier: number; adLordMultiplier: number;
  avgNavtaraMultiplier?: number; mdLordNavtaraMultiplier?: number; adLordNavtaraMultiplier?: number;
  advAvgM: number; advMdAdM: number;
  timingMultiplier?: number; timingBreakdown?: { name: string; value: number }[];
  mdPlanet?: string; adPlanet?: string;
};

const round2 = (x: number) => Math.round(x * 100) / 100;
const factorName = (name: string) => name.replace(/^(Job|Wealth|GoodTime): /, '');

/** Which multipliers the default method settings actually include in the score. */
export const MULTIPLIERS_IN_SCORE = {
  ashtakavargaTransitAvg: !!DEFAULT_NDS_WEIGHTS.enableTransitMultiplier,
  mdAdLordAshtakavarga: !!DEFAULT_NDS_WEIGHTS.enableMdAdTransitMultiplier,
  navtaraTransitAvg: !!DEFAULT_NDS_WEIGHTS.enableNavtaraTransit,
  mdAdLordNavtara: !!DEFAULT_NDS_WEIGHTS.enableNavtaraMdAd,
  lordshipTransitAvg: !!DEFAULT_NDS_WEIGHTS.enableLordshipTransit,
  lordshipMdAd: !!DEFAULT_NDS_WEIGHTS.enableLordshipMdAdTransit,
  baseDashaScore: DEFAULT_NDS_WEIGHTS.enableBaseNdsInTransit ?? true,
};

const SCORE_FORMULA =
  'score = baseDashaScore x multipliers.total (or baseDashaScore / multipliers.total when the dasha score is negative), then clipped to -100..+100 for the graph; uncappedScore is before clipping. ' +
  'multipliers.total = 1 + the sum of (each multiplier marked true in multipliersInScore - 1), plus (timing - 1) for Uttar. A multiplier above 1 helps, below 1 hinders.';

const MONTH_KEYS = ['finalScore', 'rawScore', 'baseNds', 'M', 'avgMultiplier', 'mdLordMultiplier', 'adLordMultiplier',
  'avgNavtaraMultiplier', 'mdLordNavtaraMultiplier', 'adLordNavtaraMultiplier', 'advAvgM', 'advMdAdM', 'timingMultiplier'] as const;
type MonthKey = (typeof MONTH_KEYS)[number];

/** Averages 15-day points into calendar months within [from, to). */
function monthly(points: ScoredPoint[], from: Date, to: Date, withTiming = false): Monthly[] {
  type Bucket = { n: number; sums: Record<MonthKey, number>; dasha: string; factors: Map<string, { n: number; value: number }> };
  const buckets = new Map<string, Bucket>();
  for (const p of points) {
    const t = new Date(p.date);
    if (t < from || t >= to) continue;
    const key = p.date.slice(0, 7);
    let b = buckets.get(key);
    if (!b) {
      b = { n: 0, sums: Object.fromEntries(MONTH_KEYS.map((k) => [k, 0])) as Record<MonthKey, number>, dasha: `${p.mdPlanet}/${p.adPlanet}`, factors: new Map() };
      buckets.set(key, b);
    }
    b.n++;
    for (const k of MONTH_KEYS) b.sums[k] += (p[k] as number | undefined) ?? 1;
    for (const r of p.timingBreakdown ?? []) {
      const prev = b.factors.get(r.name);
      b.factors.set(r.name, { n: (prev?.n ?? 0) + 1, value: r.value });
    }
  }
  return [...buckets.entries()].map(([month, b]) => {
    const avg = (k: MonthKey) => b.sums[k] / b.n;
    return {
      month,
      dasha: b.dasha,
      score: round(avg('finalScore')),
      uncappedScore: round(avg('rawScore')),
      baseDashaScore: round(avg('baseNds')),
      multipliers: {
        total: round2(avg('M')),
        ashtakavargaTransitAvg: round2(avg('avgMultiplier')),
        mdLordAshtakavarga: round2(avg('mdLordMultiplier')),
        adLordAshtakavarga: round2(avg('adLordMultiplier')),
        navtaraTransitAvg: round2(avg('avgNavtaraMultiplier')),
        mdLordNavtara: round2(avg('mdLordNavtaraMultiplier')),
        adLordNavtara: round2(avg('adLordNavtaraMultiplier')),
        lordshipTransitAvg: round2(avg('advAvgM')),
        lordshipMdAd: round2(avg('advMdAdM')),
        ...(withTiming ? { timing: round2(avg('timingMultiplier')) } : {}),
      },
      ...(withTiming
        ? {
            factors: [...b.factors.entries()]
              .sort((x, y) => y[1].n - x[1].n || Math.abs(y[1].value - 1) - Math.abs(x[1].value - 1))
              .map(([name, f]) => ({ factor: factorName(name), multiplier: round2(f.value), samples: `${f.n}/${b.n}` })),
          }
        : {}),
    };
  });
}

/** Stretches of consecutive strong months, ranked by the uncapped score so capped months can still be told apart. */
function bestWindows(months: Monthly[], limit = 5) {
  if (months.length === 0) return [];
  const sorted = months.map((m) => m.uncappedScore).sort((a, b) => b - a);
  const threshold = Math.max(10, sorted[Math.floor(sorted.length * 0.25)] ?? 0);
  const windows: {
    from: string; to: string; averageScore: number; averageUncappedScore: number; peakUncappedScore: number;
    averageMultiplier: number; dasha: string; mainFactors?: string[];
  }[] = [];
  let run: Monthly[] = [];
  const flush = () => {
    if (run.length) {
      const counts = new Map<string, number>();
      for (const m of run) {
        for (const f of m.factors ?? []) {
          const label = `${f.factor} (x${f.multiplier})`;
          counts.set(label, (counts.get(label) ?? 0) + 1);
        }
      }
      const mainFactors = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([f]) => f);
      windows.push({
        from: run[0].month,
        to: run[run.length - 1].month,
        averageScore: round(run.reduce((s, m) => s + m.score, 0) / run.length),
        averageUncappedScore: round(run.reduce((s, m) => s + m.uncappedScore, 0) / run.length),
        peakUncappedScore: Math.max(...run.map((m) => m.uncappedScore)),
        averageMultiplier: round2(run.reduce((s, m) => s + m.multipliers.total, 0) / run.length),
        dasha: [...new Set(run.map((m) => m.dasha))].join(', '),
        ...(mainFactors.length ? { mainFactors } : {}),
      });
    }
    run = [];
  };
  for (const m of months) {
    if (m.uncappedScore >= threshold) run.push(m);
    else flush();
  }
  flush();
  return windows.sort((a, b) => b.averageUncappedScore - a.averageUncappedScore).slice(0, limit);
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

  // Dasha-only Net Dasha Score per Mahadasha/Antardasha, with how each
  // lord's score is made up (the same components as the Tara Nirnay table)
  const groups: { dasha: string; start: string; sum: number; n: number; first: any }[] = [];
  for (const p of c.taraNirnay.dashaTimeSeries) {
    const label = `${p.mdPlanet}/${p.adPlanet}`;
    const last = groups[groups.length - 1];
    if (last && last.dasha === label) { last.sum += p.percentage; last.n++; }
    else groups.push({ dasha: label, start: p.date, sum: p.percentage, n: 1, first: p });
  }
  const lordScore = (r: any) =>
    r && {
      percentage: round(r.percentage),
      netScore: round(r.netScore),
      maxPossible: round(r.maxPossible),
      components: Object.fromEntries(Object.entries(r.breakdown ?? {}).map(([k, v]) => [k, round(v as number)])),
    };
  const inWindow = groups
    .map((g, i) => ({ g, end: groups[i + 1]?.start }))
    .filter(({ g, end }) => new Date(g.start) < to && (!end || new Date(end) > from))
    .map(({ g, end }) => ({
      dasha: g.dasha,
      from: day(g.start),
      to: end ? day(end) : undefined,
      averageNds: round(g.sum / g.n),
      mahadashaLord: lordScore(g.first.mdResult),
      antardashaLord: lordScore(g.first.adResult),
    }));

  const now = Date.now();
  const current = scored.reduce((best: any, p) => (Math.abs(new Date(p.date).getTime() - now) < Math.abs(new Date(best.date).getTime() - now) ? p : best), scored[0]);

  return {
    explanation:
      'Net Dasha Flow (NDF) scores how favourable the running dasha is, from -100 (very difficult) to +100 (very favourable), weighted by the live transits as on the Tara Nirnay graph. ' +
      SCORE_FORMULA + ' Default method settings.',
    multipliersInScore: MULTIPLIERS_IN_SCORE,
    now: current && {
      dasha: `${current.mdPlanet}/${current.adPlanet}/${current.pdPlanet}`,
      transitWeightedScore: round(current.finalScore),
      uncappedScore: round(current.rawScore),
      baseDashaScore: round(current.baseNds),
      multiplierTotal: round2(current.M),
    },
    window: { from: day(from.toISOString()), to: day(to.toISOString()) },
    dashaPeriods: inWindow,
    monthlyTransitWeightedScore: series,
    bestWindows: bestWindows(series),
    hardestMonths: [...series].sort((a, b) => a.uncappedScore - b.uncappedScore).slice(0, 3),
    chartLink: chartLinkFor(b, c.location, 'TaraNirnay'),
  };
}

type YearRow = {
  year: number;
  /** Age reached during the year (year minus birth year) */
  age: number;
  /** Months of data in the year (the birth year is partial) */
  months: number;
  dasha: string;
  averageScore: number;
  averageUncappedScore: number;
  averageBaseDashaScore: number;
  /** Average of multipliers.total over the year's months */
  averageMultiplier: number;
  bestMonth: { month: string; uncappedScore: number; multiplier: number };
  hardestMonth: { month: string; uncappedScore: number; multiplier: number };
};

/**
 * Year-by-year Net Dasha Flow over a lifetime: each year is the average of
 * its monthly transit-weighted scores (the same months as summarizeTaraNirnay).
 */
export function summarizeTaraNirnayYears(b: BirthInput, c: Computed & { taraNirnay: TaraNirnay }, fromYear?: number, toYear?: number) {
  const birthYear = Number(b.date.slice(0, 4));
  const scored = c.taraNirnay.transitTimeSeries.map((p) => scoreTransitPoint(p, DEFAULT_NDS_WEIGHTS));
  const lastYear = scored.length ? new Date(scored[scored.length - 1].date).getUTCFullYear() : birthYear;
  const start = Math.max(fromYear ?? birthYear, birthYear);
  const end = Math.min(toYear ?? birthYear + 100, lastYear);
  if (end < start) throw new UserFacingError(`No Tara Nirnay data between ${fromYear} and ${toYear}; the series runs from ${birthYear} to ${lastYear}.`);

  const series = monthly(scored, new Date(Date.UTC(start, 0, 1)), new Date(Date.UTC(end + 1, 0, 1)));
  const byYear = new Map<number, Monthly[]>();
  for (const m of series) {
    const y = Number(m.month.slice(0, 4));
    byYear.set(y, [...(byYear.get(y) ?? []), m]);
  }
  const avg = (ms: Monthly[], f: (m: Monthly) => number) => ms.reduce((s, m) => s + f(m), 0) / ms.length;
  const pick = (m: Monthly) => ({ month: m.month, uncappedScore: m.uncappedScore, multiplier: m.multipliers.total });
  const years: YearRow[] = [...byYear.entries()].map(([year, ms]) => ({
    year,
    age: year - birthYear,
    months: ms.length,
    dasha: [...new Set(ms.map((m) => m.dasha))].join(', '),
    averageScore: round(avg(ms, (m) => m.score)),
    averageUncappedScore: round(avg(ms, (m) => m.uncappedScore)),
    averageBaseDashaScore: round(avg(ms, (m) => m.baseDashaScore)),
    averageMultiplier: round2(avg(ms, (m) => m.multipliers.total)),
    bestMonth: pick(ms.reduce((x, y) => (y.uncappedScore > x.uncappedScore ? y : x))),
    hardestMonth: pick(ms.reduce((x, y) => (y.uncappedScore < x.uncappedScore ? y : x))),
  }));

  // Rank only years with most of their months (the birth year is partial)
  const full = years.filter((y) => y.months >= 6);
  const thisYear = new Date().getUTCFullYear();
  const ahead = full.filter((y) => y.year >= thisYear);
  const top = (rows: YearRow[], key: 'averageMultiplier' | 'averageUncappedScore', dir: 1 | -1, n = 5) =>
    [...rows].sort((x, y) => dir * (y[key] - x[key]) || x.year - y.year).slice(0, n).map((y) => ({
      year: y.year, age: y.age, averageMultiplier: y.averageMultiplier, averageUncappedScore: y.averageUncappedScore, averageScore: y.averageScore, dasha: y.dasha,
    }));

  return {
    explanation:
      'Year-by-year Tara Dasha Nirnay (Net Dasha Flow) with the default method settings: each year averages its monthly transit-weighted scores. ' +
      'averageMultiplier is the average transit multiplier (multipliers.total): above 1 the transits support the dasha, below 1 they hold it back. ' +
      'Rankings use averageMultiplier first and are also given by averageUncappedScore; years with fewer than 6 months of data are not ranked. ' +
      SCORE_FORMULA,
    birthYear,
    range: { fromYear: start, toYear: end },
    bestYearsByMultiplier: top(full, 'averageMultiplier', 1),
    hardestYearsByMultiplier: top(full, 'averageMultiplier', -1),
    bestYearsByUncappedScore: top(full, 'averageUncappedScore', 1),
    hardestYearsByUncappedScore: top(full, 'averageUncappedScore', -1),
    bestYearsAhead: top(ahead, 'averageMultiplier', 1, 3),
    hardestYearsAhead: top(ahead, 'averageMultiplier', -1, 3),
    years,
    chartLink: chartLinkFor(b, c.location, 'TaraNirnay'),
  };
}

export const TIMING_QUESTIONS = ['job', 'wealth', 'goodTime'] as const;

const TIMING_EXPLANATION =
  'Per month, as on the Uttar (Timing of Events) graph. ' + SCORE_FORMULA +
  ' multipliers.timing is the part from the question rules; factors lists each rule that applied, with its multiplier and in how many of the month samples it applied. ' +
  'bestWindows are the strongest stretches of consecutive months, ranked by uncappedScore. get_timing_method explains every multiplier.';

/** Month-by-month summary of transit points that already carry a timing multiplier. */
function timingSummary(points: TransitDataPoint[], fromIso: string | undefined, months: number) {
  const { from, to } = monthWindow(fromIso, months);
  const scored = points.map((p) => scoreTransitPoint(p, DEFAULT_NDS_WEIGHTS));
  const series = monthly(scored, from, to, true);
  return {
    explanation: TIMING_EXPLANATION,
    multipliersInScore: { ...MULTIPLIERS_IN_SCORE, timing: true },
    window: { from: day(from.toISOString()), to: day(to.toISOString()) },
    bestWindows: bestWindows(series),
    monthlyScore: series,
  };
}

export function summarizeTiming(
  b: BirthInput,
  c: Computed & { taraNirnay: TaraNirnay },
  question: (typeof TIMING_QUESTIONS)[number],
  fromIso?: string,
  months = 36,
) {
  const { chart } = c;
  // Same day/night test as the website's Uttar tab and Sahamas
  const sunLong = chart.positions?.find((p: any) => p.name === 'Sun')?.longitude;
  const isDay = chart.lagna && sunLong !== undefined ? isDayBirth(sunLong, chart.lagna.longitude) : true;
  const timed = calculateTimingOfEvents(
    c.taraNirnay.transitTimeSeries,
    chart.positions || [],
    chart.lagna || { longitude: 0 },
    isDay,
    (DEFAULT_NDS_WEIGHTS.timingOptions ?? {}) as any,
    question,
  ) as TransitDataPoint[];
  const labels = { job: 'getting a job or career progress', wealth: 'gaining wealth', goodTime: 'a generally good period' };

  return {
    question: labels[question],
    ...timingSummary(timed, fromIso, months),
    chartLink: chartLinkFor(b, c.location, 'Uttar', question),
  };
}

/** Timing of Events for a question defined in the Custom Question Builder format. */
export function summarizeCustomTiming(
  b: BirthInput,
  c: Computed & { taraNirnay: TaraNirnay },
  question: CustomQuestion,
  fromIso?: string,
  months = 36,
) {
  const { points, warnings } = evaluateCustomQuestion(c.taraNirnay.transitTimeSeries, c.chart, question);
  const usable = question.dashaRules.length + question.transitRules.length - warnings.length;
  if (usable <= 0) {
    throw new UserFacingError(`None of the rules could be used. ${warnings.join(' ')} Call get_timing_method for the rule format.`);
  }
  return {
    question: question.name,
    rules: { dashaRules: question.dashaRules, transitRules: question.transitRules },
    ...(warnings.length ? { warnings } : {}),
    ...timingSummary(points as TransitDataPoint[], fromIso, months),
    chartLink: chartLinkFor(b, c.location, 'TaraNirnay'),
    note: 'Custom questions are calculated by Tara Nirnay\'s engine; the website can\'t show them on the Uttar tab yet, so the link opens the Tara Nirnay graph.',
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
