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
import { calculateTimingOfEvents, type CustomQuestion, type TimingOptions } from '@/lib/timing_engine';
import { evaluateCustomQuestion } from '@/lib/customTiming';
import { marriageMethodSummary } from '@/lib/marriage/engine';
import type { Sex } from '@/lib/marriage/natal';
import { isDayBirth } from '@/lib/sahamas';
import { scoreTransitPoint, type TransitDataPoint } from '@/lib/transitScore';
import { resolvePlace, similarPlaces, type Place } from '@/lib/places';
import { buildChartLink, type ChartTab, type TimingQuestion } from '@/lib/chartLink';
import { encodeQuestion } from '@/lib/questionLink';
import { bucketActivation, calculateHouseActivation, DEFAULT_HOUSE_ACTIVATION_OPTIONS, SAHAMA_HOUSE, type ActivationPoint } from '@/lib/house_activation';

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

export type Location = { lat: number; lon: number; tz: string; label: string };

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
  const near = similarPlaces(b.place);
  throw new UserFacingError(
    `No city named "${b.place}" was found. ` +
      (near.length
        ? `Similar names: ${near.map(placeText).join('; ')}. Ask which one the person means, then call again with that place or its lat/lon.`
        : 'Try a nearby larger city, write it as "City, State, Country", or pass lat and lon.'),
  );
}

export const placeText = (p: Place) => `${p.label} (${p.lat}, ${p.lon}, ${p.tz})`;

// ---------------------------------------------------------------------------
// Chart and Tara Nirnay, with a small in-memory cache: an assistant usually
// asks several questions about the same birth details in a row.

type Chart = any; // engine output, as the website receives it (JSON)
type TaraNirnay = { dashaTimeSeries: any[]; transitTimeSeries: TransitDataPoint[] };
type Computed = { chart: Chart; location: Location; taraNirnay?: TaraNirnay; activation?: ActivationPoint[] };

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
export function computeChartRaw(b: BirthInput, loc: Location): Chart {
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

/** House activation per 15-day point (the chart under Net Dasha Flow on the website), with the site's default weights. */
export function getActivation(b: BirthInput): ActivationPoint[] {
  return getActivationFor(getTaraNirnay(b));
}

function getActivationFor(c: Computed & { taraNirnay: TaraNirnay }): ActivationPoint[] {
  if (!c.activation) {
    const { chart } = c;
    c.activation = chart.bhavaBala && chart.lagna
      ? calculateHouseActivation(c.taraNirnay.transitTimeSeries, {
          jd: chart.jd, lagna: chart.lagna, positions: chart.positions, bhavaBala: chart.bhavaBala, ashtakavarga: chart.ashtakavarga,
        }, DEFAULT_HOUSE_ACTIVATION_OPTIONS)
      : [];
  }
  return c.activation;
}

// ---------------------------------------------------------------------------
// Summaries

export const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const deg = (x: number) => {
  const d = Math.floor(x);
  const m = Math.floor((x - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}'`;
};
const day = (iso: string) => iso.slice(0, 10);
const round = (x: number) => Math.round(x);

export function chartLinkFor(b: BirthInput, loc: Location, tab?: ChartTab, q?: TimingQuestion, cq?: string) {
  return buildChartLink({
    name: b.name, date: b.date, time: b.time,
    lat: Number(loc.lat.toFixed(4)), lon: Number(loc.lon.toFixed(4)), tz: loc.tz,
    place: b.place ? loc.label : undefined, tab, q, cq,
  });
}

// ---------------------------------------------------------------------------
// Bhava Bala and house activation

/** Short classical significations, so an answer can name what a house stands for. */
export const HOUSE_MEANING = [
  'self, body, health', 'wealth, family, speech', 'courage, siblings, effort', 'home, mother, property, vehicles',
  'children, education, intellect', 'service, debts, illness, rivals', 'marriage, partners, business', 'longevity, sudden change, inheritance',
  'fortune, father, dharma, long journeys', 'career, status, action', 'gains, income, wishes fulfilled', 'losses, expenses, foreign lands, moksha',
];

/** Houses each built-in timing question is about (BPHS / common practice). goodTime has none: every house is reported. */
export const QUESTION_HOUSES: Record<(typeof TIMING_QUESTIONS)[number], number[]> = {
  job: [10, 6, 2, 11],
  wealth: [2, 11],
  marriage: [7, 2, 11],
  goodTime: [],
};

export const ACTIVATION_EXPLANATION =
  'House activation, as on the website chart under Net Dasha Flow: each house starts from its Bhava Bala (rupas) and is multiplied by what triggers it at that time ' +
  '(transits of Jupiter, Saturn, Rahu/Ketu and Mars by sign and aspect, scaled by the planet’s Ashtakavarga bindus and the sign’s Sarvashtakavarga; the Jupiter+Saturn double transit; houses ruled and occupied by the MD/AD/PD lords; ' +
  'the MD lord\'s natal associations; slow planets on sahamas; transits over house lords\' natal nakshatras and SBC vedha; annual and monthly profections). ' +
  'Bonuses add within a group and the groups multiply; share is that house\'s percent of the 12 (8.3% is an even share), rank 1 = most active. ' +
  'Active means the house\'s matters are in focus, not that they go well: read it with the timing score. natalShare is the share from Bhava Bala alone, so share above natalShare means the period lifts that house. ' +
  'The texts name these triggers but give no weights; the weights are Tara Nirnay\'s model. Full method: get_timing_method (houseActivation).';

const pct = (x: number) => Math.round(x * 10) / 10;

/** Shares from Bhava Bala alone (no triggers). */
function natalShares(chart: Chart): number[] {
  const base = (chart.bhavaBala?.houses ?? []).map((h: any) => Math.max(0.1, h.total / 60));
  const sum = base.reduce((a: number, v: number) => a + v, 0) || 1;
  return base.map((v: number) => (v / sum) * 100);
}

const rankOf = (shares: number[]) => {
  const order = shares.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]);
  const rank = new Array(12).fill(0);
  order.forEach(([, i], k) => { rank[i] = k + 1; });
  return rank;
};

/** Activation averaged over the points in [from, to): every house's share, rank and main triggers. */
function activationOver(points: ActivationPoint[], from: Date, to: Date) {
  const ps = points.filter((p) => { const t = new Date(p.date); return t >= from && t < to; });
  if (!ps.length) return null;
  const shares = Array.from({ length: 12 }, (_, i) => ps.reduce((s, p) => s + p.shares[i], 0) / ps.length);
  const triggers = Array.from({ length: 12 }, (_, i) => {
    const count = new Map<string, { m: number; n: number }>();
    for (const p of ps) for (const t of p.triggers[i]) {
      const c = count.get(t.text) ?? { m: t.multiplier, n: 0 };
      c.n++; c.m = Math.max(c.m, t.multiplier);
      count.set(t.text, c);
    }
    return [...count.entries()]
      .sort((a, b) => b[1].n - a[1].n || b[1].m - a[1].m)
      .slice(0, 4)
      .map(([text, c]) => `${text} (x${round2(c.m)}${c.n < ps.length ? `, ${Math.round((c.n / ps.length) * 100)}% of the time` : ''})`);
  });
  return { shares, rank: rankOf(shares), triggers };
}

type Activation = NonNullable<ReturnType<typeof activationOver>>;

const houseRow = (a: Activation, natal: number[], h: number) => ({
  house: h,
  meaning: HOUSE_MEANING[h - 1],
  share: pct(a.shares[h - 1]),
  natalShare: pct(natal[h - 1]),
  rank: a.rank[h - 1],
  triggers: a.triggers[h - 1],
});

/** The question's houses over a stretch of time; with no houses, the three most active. */
function questionActivation(a: Activation | null, natal: number[], houses: number[]) {
  if (!a) return undefined;
  const list = houses.length ? houses : a.rank.map((r, i) => [r, i + 1]).sort((x, y) => x[0] - y[0]).slice(0, 3).map(([, h]) => h);
  return {
    ...(houses.length
      ? { combinedShare: pct(houses.reduce((s, h) => s + a.shares[h - 1], 0)), combinedNatalShare: pct(houses.reduce((s, h) => s + natal[h - 1], 0)) }
      : { note: 'No houses were given, so these are the three most active houses.' }),
    houses: list.map((h) => houseRow(a, natal, h)),
  };
}

/** Month "YYYY-MM" to the first instant of that month, or of the month after when `after`. */
const monthStart = (m: string, after = false) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + (after ? 1 : 0), 1));

/** The houses a custom question is about: "Lord of Nth" targets, house references and sahamas, in rules that help (multiplier above 1). */
export function housesOfCustomQuestion(q: CustomQuestion): number[] {
  const found = new Set<number>();
  const fromTarget = (t: string) => {
    for (const part of t.split(/\s+or\s+/i)) {
      const m = part.trim().match(/^Lord of (\d{1,2})(st|nd|rd|th)$/);
      if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) found.add(Number(m[1]));
    }
  };
  for (const r of q.dashaRules) if (r.multiplier > 1) fromTarget(r.target);
  for (const r of q.transitRules) {
    if (!(r.multiplier > 1)) continue;
    fromTarget(r.target);
    const n = Number(r.referenceValue);
    if (r.referenceType === 'House in ascendant chart' && n >= 1 && n <= 12) found.add(n);
    if (r.referenceType === 'Sahama') {
      const key = Object.keys(SAHAMA_HOUSE).find((k) => k.toLowerCase() === String(r.referenceValue).toLowerCase());
      if (key) found.add(SAHAMA_HOUSE[key]);
    }
  }
  return [...found].sort((a, b) => a - b);
}

/** The 12 houses' Bhava Bala, strongest first (for get_birth_chart). */
export function summarizeBhavaBala(chart: Chart) {
  const bb = chart.bhavaBala;
  if (!bb?.houses?.length) return undefined;
  return {
    method: 'Raman (Graha and Bhava Balas, ch. IX): lord\'s Shadbala + digbala + drishti, plus the BPHS ch. 27 occupation (+60 Jupiter/Mercury, -60 Sun/Mars/Saturn) and day/night (+15) parts. Bhava madhyas by Sripati (Asc = 1st, MC = 10th). Rank 1 = strongest.',
    birthPeriod: bb.period,
    houses: [...bb.houses].sort((a: any, b: any) => a.rank - b.rank).map((h: any) => ({
      rank: h.rank,
      house: h.house,
      meaning: HOUSE_MEANING[h.house - 1],
      sign: SIGNS[h.signIndex],
      lord: h.lord,
      rupas: round2(h.totalRupas),
      virupas: round2(h.total),
      parts: { lordStrength: round2(h.lordBala), digBala: round2(h.digBala), drishti: round2(h.drishtiBala), occupation: h.occupationBala, dayNight: h.dayNightBala },
      ramanRank: h.ramanRank,
    })),
  };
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
    ...(chart.bhavaBala ? { bhavaBala: summarizeBhavaBala(chart) } : {}),
    houseSystem: 'Whole sign houses counted from the ascendant',
    ...(chart.notes ? { notes: chart.notes } : {}),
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
  /** As plotted on the graph. Not limited to ±100. */
  score: number;
  /** Same as score (kept for older clients; scores are no longer clipped) */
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

export const SCORE_FORMULA =
  'score = baseDashaScore x multipliers.total (or baseDashaScore / multipliers.total when the dasha score is negative), not limited to -100..+100 (strong transits can push it to +150 or beyond, so very good months stay distinguishable; uncappedScore equals score). ' +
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

/** Stretches of consecutive strong months, ranked by score. */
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

/** How much per-month detail a result carries. */
export type Detail = 'summary' | 'full';
/** Optional window end and level of detail for the month-by-month tools. */
export type WindowOptions = { to?: string; detail?: Detail; houses?: number[] };

const MAX_WINDOW_MONTHS = 120;

/** Calendar months [from, to). `toIso` (a date in the last month to include) overrides `months`. */
function monthWindow(fromIso: string | undefined, months: number, toIso?: string) {
  const from = fromIso ? new Date(fromIso) : new Date();
  from.setUTCDate(1);
  from.setUTCHours(0, 0, 0, 0);
  let to: Date;
  if (toIso) {
    const t = new Date(toIso);
    to = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1));
    if (to <= from) throw new UserFacingError('"to" must be after "from".');
  } else {
    to = new Date(from);
    to.setUTCMonth(to.getUTCMonth() + months);
  }
  const count = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  if (count > MAX_WINDOW_MONTHS) {
    throw new UserFacingError(`The window is limited to ${MAX_WINDOW_MONTHS} months (10 years); this one is ${count}. Use a later "from" or an earlier "to", or call again for the next stretch.`);
  }
  return { from, to, months: count };
}

/** Long windows default to the summary so answers stay small; short ones keep every multiplier. */
const detailFor = (opts: WindowOptions, months: number): Detail => opts.detail ?? (months > 24 ? 'summary' : 'full');

const SUMMARY_NOTE =
  'detail is "summary": each month has its score and running dasha only. Call again with detail "full" (best for 24 months or fewer) to get every multiplier and factor per month.';

/** Average, best and hardest month per calendar year: answers "best and worst years" directly. */
function byYear(series: { month: string; score: number; multipliers: { total: number } }[]) {
  const years = new Map<string, { month: string; score: number; multipliers: { total: number } }[]>();
  for (const m of series) {
    const y = m.month.slice(0, 4);
    if (!years.has(y)) years.set(y, []);
    years.get(y)!.push(m);
  }
  const rows = [...years.entries()].map(([year, ms]) => {
    const best = ms.reduce((a, b) => (b.score > a.score ? b : a));
    const hardest = ms.reduce((a, b) => (b.score < a.score ? b : a));
    return {
      year: Number(year),
      monthsInWindow: ms.length,
      averageScore: round(ms.reduce((s, m) => s + m.score, 0) / ms.length),
      /** Average transit multiplier: the ranking the site owner trusts most for good and hard years */
      averageMultiplier: round2(ms.reduce((s, m) => s + m.multipliers.total, 0) / ms.length),
      bestMonth: { month: best.month, score: best.score },
      hardestMonth: { month: hardest.month, score: hardest.score },
    };
  });
  // Only whole-ish years are fair to rank against each other
  const rankable = rows.filter((r) => r.monthsInWindow >= 6);
  const pick = (key: 'averageScore' | 'averageMultiplier', cmp: (a: number, b: number) => boolean) =>
    rankable.length ? rankable.reduce((a, b) => (cmp(b[key], a[key]) ? b : a)) : undefined;
  const short = (r: (typeof rows)[number] | undefined) => r && { year: r.year, averageScore: r.averageScore, averageMultiplier: r.averageMultiplier };
  const best = short(pick('averageScore', (x, y) => x > y));
  const hardest = short(pick('averageScore', (x, y) => x < y));
  const bestM = short(pick('averageMultiplier', (x, y) => x > y));
  const hardestM = short(pick('averageMultiplier', (x, y) => x < y));
  return {
    byYear: rows,
    ...(best ? { bestYear: best } : {}),
    ...(hardest ? { hardestYear: hardest } : {}),
    ...(bestM ? { bestYearByMultiplier: bestM } : {}),
    ...(hardestM ? { hardestYearByMultiplier: hardestM } : {}),
  };
}

export function summarizeTaraNirnay(b: BirthInput, c: Computed & { taraNirnay: TaraNirnay }, fromIso?: string, months = 24, opts: WindowOptions = {}) {
  const win = monthWindow(fromIso, months, opts.to);
  const { from, to } = win;
  const detail = detailFor(opts, win.months);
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
      ...(detail === 'full'
        ? { mahadashaLord: lordScore(g.first.mdResult), antardashaLord: lordScore(g.first.adResult) }
        : {}),
    }));

  const now = Date.now();
  const current = scored.reduce((best: any, p) => (Math.abs(new Date(p.date).getTime() - now) < Math.abs(new Date(best.date).getTime() - now) ? p : best), scored[0]);

  return {
    // One line here; the full method is a resource and a tool, so it isn't repeated in every answer
    explanation:
      'Net Dasha Flow per month, as on the Tara Nirnay graph: the dasha score (about -100 to +100) weighted by transits, not capped (+150 beats +110; higher is better). ' +
      'Full method: resource taranirnay://method/score, or the get_timing_method tool.',
    multipliersInScore: MULTIPLIERS_IN_SCORE,
    now: current && {
      dasha: `${current.mdPlanet}/${current.adPlanet}/${current.pdPlanet}`,
      transitWeightedScore: round(current.finalScore),
      uncappedScore: round(current.rawScore),
      baseDashaScore: round(current.baseNds),
      multiplierTotal: round2(current.M),
    },
    window: { from: day(from.toISOString()), to: day(to.toISOString()), months: win.months },
    detail,
    ...(detail === 'summary' ? { detailNote: SUMMARY_NOTE } : {}),
    ...byYear(series),
    dashaPeriods: inWindow,
    monthlyTransitWeightedScore: detail === 'full' ? series : series.map(compactMonth),
    bestWindows: bestWindows(series),
    hardestMonths: (() => {
      const hardest = [...series].sort((a, b) => a.uncappedScore - b.uncappedScore).slice(0, 3);
      return detail === 'full' ? hardest : hardest.map(compactMonth);
    })(),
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
  const monthsByYear = new Map<number, Monthly[]>();
  for (const m of series) {
    const y = Number(m.month.slice(0, 4));
    monthsByYear.set(y, [...(monthsByYear.get(y) ?? []), m]);
  }
  const avg = (ms: Monthly[], f: (m: Monthly) => number) => ms.reduce((s, m) => s + f(m), 0) / ms.length;
  const pick = (m: Monthly) => ({ month: m.month, uncappedScore: m.uncappedScore, multiplier: m.multipliers.total });
  const years: YearRow[] = [...monthsByYear.entries()].map(([year, ms]) => ({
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
      'Tara Nirnay (Net Dasha Flow) per calendar year: each year averages its monthly transit-weighted scores. averageMultiplier is the average transit multiplier (above 1 the transits support the dasha). ' +
      'Rankings use averageMultiplier first, then averageUncappedScore; years with under 6 months of data are not ranked. Full method: resource taranirnay://method/score.',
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

/** A month without its multipliers and factors (detail: "summary"). */
const compactMonth = (m: Monthly) => ({ month: m.month, dasha: m.dasha, score: m.score, multiplierTotal: m.multipliers.total });

export const TIMING_QUESTIONS = ['job', 'wealth', 'goodTime', 'marriage'] as const;

const TIMING_EXPLANATION =
  'Score per month for this question, as on the Uttar graph: Net Dasha Flow x the transit and question multipliers (timing), not capped; higher is better. ' +
  'factors are the question rules that applied. Full method: resource taranirnay://method/timing, or the get_timing_method tool.';

/** Month-by-month summary of transit points that already carry a timing multiplier. */
type ActivationInput = { points: ActivationPoint[]; natal: number[]; houses: number[]; source: string };

function timingSummary(points: TransitDataPoint[], fromIso: string | undefined, months: number, opts: WindowOptions = {}, act?: ActivationInput) {
  const win = monthWindow(fromIso, months, opts.to);
  const { from, to } = win;
  const detail = detailFor(opts, win.months);
  const scored = points.map((p) => scoreTransitPoint(p, DEFAULT_NDS_WEIGHTS));
  const series = monthly(scored, from, to, true);
  const useAct = act && act.points.length > 0;
  // Share of the question's houses (or the most active house) per month
  const monthActivation = (m: string) => {
    if (!useAct) return {};
    const a = activationOver(act.points, monthStart(m), monthStart(m, true));
    if (!a) return {};
    if (!act.houses.length) {
      const top = a.rank.indexOf(1) + 1;
      return { mostActiveHouse: top, mostActiveShare: pct(a.shares[top - 1]) };
    }
    return {
      questionHousesShare: pct(act.houses.reduce((sum, h) => sum + a.shares[h - 1], 0)),
      bestHouseRank: Math.min(...act.houses.map((h) => a.rank[h - 1])),
    };
  };
  const windows = bestWindows(series).map((w) => (useAct
    ? { ...w, houseActivation: questionActivation(activationOver(act.points, monthStart(w.from), monthStart(w.to, true)), act.natal, act.houses) }
    : w));
  return {
    explanation: TIMING_EXPLANATION,
    multipliersInScore: { ...MULTIPLIERS_IN_SCORE, timing: true },
    window: { from: day(from.toISOString()), to: day(to.toISOString()), months: win.months },
    detail,
    ...(detail === 'summary' ? { detailNote: SUMMARY_NOTE } : {}),
    ...byYear(series),
    bestWindows: windows,
    monthlyScore: detail === 'full'
      ? series.map((m) => ({ ...m, ...monthActivation(m.month) }))
      : series.map((m) => ({ ...compactMonth(m), timingMultiplier: m.multipliers.timing ?? 1, ...monthActivation(m.month) })),
    ...(useAct
      ? {
          houseActivation: {
            explanation: ACTIVATION_EXPLANATION,
            questionHouses: act.houses,
            housesFrom: act.source,
            wholeWindow: questionActivation(activationOver(act.points, from, to), act.natal, act.houses),
            perMonth: act.houses.length
              ? 'monthlyScore[].questionHousesShare is the combined share of these houses that month and bestHouseRank the best rank among them (1 = most active of the 12).'
              : 'monthlyScore[].mostActiveHouse is the most active house that month, with its share.',
          },
        }
      : {}),
  };
}

export function summarizeTiming(
  b: BirthInput,
  c: Computed & { taraNirnay: TaraNirnay },
  question: (typeof TIMING_QUESTIONS)[number],
  fromIso?: string,
  months = 36,
  opts: WindowOptions & { sex?: Sex } = {},
) {
  const { chart } = c;
  const baseOptions: Partial<TimingOptions> = DEFAULT_NDS_WEIGHTS.timingOptions ?? {};
  // Marriage reads the chart differently for a man and a woman (karakas, the Lot of Wedding)
  const timingOptions = question === 'marriage'
    ? { ...baseOptions, marriage: { ...baseOptions.marriage, chartSex: opts.sex ?? 'male' } }
    : baseOptions;
  // Same day/night test as the website's Uttar tab and Sahamas
  const sunLong = chart.positions?.find((p: any) => p.name === 'Sun')?.longitude;
  const isDay = chart.lagna && sunLong !== undefined ? isDayBirth(sunLong, chart.lagna.longitude) : true;
  const timed = calculateTimingOfEvents(
    c.taraNirnay.transitTimeSeries,
    chart.positions || [],
    chart.lagna || { longitude: 0 },
    isDay,
    timingOptions as any,
    question,
    { jd: chart.jd, cusps: chart.cusps, bhavaBala: chart.bhavaBala, specialLagnas: chart.specialLagnas, ashtakavarga: chart.ashtakavarga, shadbala: chart.shadbala },
  ) as TransitDataPoint[];
  const labels = { job: 'getting a job or career progress', wealth: 'gaining wealth', goodTime: 'a generally good period', marriage: 'a committed relationship or marriage' };

  const houses = opts.houses?.length ? opts.houses : QUESTION_HOUSES[question];
  return {
    question: labels[question],
    ...timingSummary(timed, fromIso, months, opts, {
      points: getActivationFor(c), natal: natalShares(chart), houses,
      source: opts.houses?.length ? 'the houses passed in' : question === 'goodTime' ? 'none for goodTime: the most active houses are shown' : `the classical houses for ${question}`,
    }),
    ...(question === 'marriage' && chart.lagna ? { marriage: marriageMethodSummary(chart, opts.sex ?? 'male', !opts.sex) } : {}),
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
  opts: WindowOptions = {},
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
    ...(() => {
      const derived = housesOfCustomQuestion(question);
      const houses = opts.houses?.length ? opts.houses : derived;
      return timingSummary(points as TransitDataPoint[], fromIso, months, opts, {
        points: getActivationFor(c), natal: natalShares(c.chart), houses,
        source: opts.houses?.length ? 'the houses passed in' : derived.length ? 'the rules (house lords, house references and sahamas in rules that help)' : 'none found in the rules: the most active houses are shown; pass houses to choose them',
      });
    })(),
    // Opens the Uttar tab with this question loaded, ready to save in one click
    chartLink: chartLinkFor(b, c.location, 'Uttar', undefined, encodeQuestion(question)),
    note: 'chartLink opens this question on the website\'s Uttar (Timing of Events) tab with the graph drawn; the person can edit it there or save it to their own questions with one click. Share it with them.',
  };
}

/**
 * Which houses are most active, month by month (up to 120 months) or year by
 * year (up to 100 years), ranked with the triggers behind them.
 */
export function summarizeHouseActivation(
  b: BirthInput, by: 'month' | 'year', fromIso?: string, toIso?: string, houses: number[] = [], top = 4,
) {
  const c = getTaraNirnay(b);
  const points = getActivationFor(c);
  if (!points.length) throw new UserFacingError('House activation needs the Ascendant and Bhava Bala, which this chart does not have (for example a birth near the poles).');
  const natal = natalShares(c.chart);
  const now = new Date();
  let from: Date; let to: Date;
  if (by === 'year') {
    const y0 = fromIso ? Number(fromIso.slice(0, 4)) : now.getUTCFullYear();
    const y1 = toIso ? Number(toIso.slice(0, 4)) : y0 + 9;
    if (y1 < y0) throw new UserFacingError('"to" must be after "from".');
    if (y1 - y0 + 1 > 100) throw new UserFacingError('Year by year is limited to 100 years; use a shorter range.');
    from = new Date(Date.UTC(y0, 0, 1)); to = new Date(Date.UTC(y1 + 1, 0, 1));
  } else {
    ({ from, to } = monthWindow(fromIso, 12, toIso));
  }
  const inRange = points.filter((p) => { const t = new Date(p.date); return t >= from && t < to; });
  if (!inRange.length) throw new UserFacingError(`No house activation data between ${day(from.toISOString())} and ${day(to.toISOString())}; the data covers about 120 years from birth.`);

  const periods = bucketActivation(inRange, by).map((bk) => {
    const end = by === 'year' ? new Date(Date.UTC(Number(bk.label) + 1, 0, 1)) : monthStart(bk.label, true);
    const a = activationOver(inRange, new Date(by === 'year' ? Date.UTC(Number(bk.label), 0, 1) : monthStart(bk.label).getTime()), end)!;
    const ranked = a.rank.map((r, i) => [r, i + 1]).sort((x, y) => x[0] - y[0]).map(([, h]) => h);
    return {
      period: bk.label,
      ...(c.chart.dasha ? { dasha: (() => { const d = runningDasha(c.chart, new Date(bk.start)); return [d.mahadasha?.planet, d.antardasha?.planet].filter(Boolean).join('/'); })() } : {}),
      mostActive: ranked.slice(0, top).map((h) => houseRow(a, natal, h)),
      ...(houses.length ? { focus: houses.map((h) => houseRow(a, natal, h)), focusCombinedShare: pct(houses.reduce((s, h) => s + a.shares[h - 1], 0)) } : {}),
    };
  });
  const whole = activationOver(inRange, from, to)!;
  const peak = (h: number) => {
    let best = periods[0];
    for (const p of periods) {
      const share = (p.focus ?? p.mostActive).find((r) => r.house === h)?.share ?? -1;
      const bestShare = (best.focus ?? best.mostActive).find((r) => r.house === h)?.share ?? -1;
      if (share > bestShare) best = p;
    }
    return best;
  };
  return {
    explanation: ACTIVATION_EXPLANATION,
    by,
    range: { from: day(from.toISOString()), to: day(to.toISOString()) },
    natalBhavaBalaRanking: rankOf(natal).map((r, i) => [r, i + 1]).sort((x, y) => x[0] - y[0]).map(([, h]) => ({ house: h, natalShare: pct(natal[h - 1]) })),
    wholeRange: rankOf(whole.shares).map((r, i) => [r, i + 1]).sort((x, y) => x[0] - y[0]).map(([, h]) => houseRow(whole, natal, h)),
    ...(houses.length
      ? { focusHouses: houses, peakPeriodForEachFocusHouse: houses.map((h) => { const p = peak(h); return { house: h, period: p.period, share: p.focus!.find((r) => r.house === h)!.share }; }) }
      : {}),
    periods,
    chartLink: chartLinkFor(b, c.location, 'TaraNirnay'),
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
    ...(chart.notes ? { notes: chart.notes } : {}),
  };
}
