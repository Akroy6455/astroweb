// More AI tools built on the website's engine (Phase B of the MCP plan):
//   - auspicious hours (the Transit tab's Auspicious Time graph)
//   - when a planet enters a sign / nakshatra / degree, returns, or Sade Sati
//   - transits on a date, read against the birth chart
//
// The engine's chart output is untyped (the website treats it as `any` too).
/* eslint-disable @typescript-eslint/no-explicit-any */

import 'server-only';
import sweph from 'sweph';
import { DateTime } from 'luxon';
import { generateAuspiciousTimeSeries, setAyanamshaMode } from '@/lib/astrology';
import {
  SIGNS, UserFacingError, chartLinkFor, computeChartRaw, deg, getChart, runningDasha,
  type BirthInput, type Location,
} from '@/lib/astroService';
import { findNextTransit } from '@/lib/transit_finder';

export const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'] as const;
export type Planet = (typeof PLANETS)[number];

export const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
] as const;

/** The nine Taras, counted from the birth star (Janma = 1). */
export const TARAS = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhaka', 'Naidhana', 'Mitra', 'Parama Mitra'] as const;
const taraOf = (nakIndex: number, birthNakIndex: number) => TARAS[((nakIndex - birthNakIndex + 27) % 27) % 9];

const round1 = (x: number) => Math.round(x * 10) / 10;
const ayanamshaSetting = (b: { ayanamsha?: string }) =>
  JSON.stringify({ id: b.ayanamsha ?? 'Raman', offset: 0, sign: 1, deg: 0, min: 0, sec: 0 });
const signDeg = (lon: number) => `${SIGNS[Math.floor(lon / 30) % 12]} ${deg(lon % 30)}`;
const localTime = (isoUtc: string, tz: string, fmt = 'yyyy-MM-dd HH:mm') => DateTime.fromISO(isoUtc, { zone: 'utc' }).setZone(tz).toFormat(fmt);

// ---------------------------------------------------------------------------
// Auspicious time (hour by hour), with the Transit tab's default settings

/** Tara weights used by the Transit tab by default (Janma ... Parama Mitra). */
const TARA_WEIGHTS = [1, 1.8, 0.8, 1.4, 0.6, 1.6, 0.1, 1.8, 2.2];
const MATRIX_BODIES = ['Sun', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Lagna'];

const AUSPICIOUS_DEFAULTS = {
  navtaraMoon: { enabled: true, weights: TARA_WEIGHTS, taraEnabled: Array(9).fill(true) as boolean[] },
  matrices: {
    moonMatrixEnabled: true,
    moonMatrix: Object.fromEntries(MATRIX_BODIES.map((p) => [p, TARA_WEIGHTS])),
    moonMatrixPlanetsEnabled: Object.fromEntries(MATRIX_BODIES.map((p) => [p, true])),
    moonMatrixTaraEnabled: Array(9).fill(true) as boolean[],
    ownMatrixEnabled: false,
    lagnaMatrixEnabled: false,
  },
  navtaraPoints: { enabled: false, matrix: [0, 1, 0, 1, 0, 1, 0, 1, 2] },
};

export const AUSPICIOUS_EXPLANATION =
  'Hour-by-hour score, as on the website\'s Transit tab (Auspicious Time graph) with its default settings. ' +
  'For each transiting planet and the rising sign: the natal Ashtakavarga points (bindus) of the sign it is in, ' +
  `multiplied by its Tara counted from the birth star (${TARAS.map((t, i) => `${t} x${TARA_WEIGHTS[i]}`).join(', ')}). ` +
  'The hour\'s score is the sum. Higher is better. Scores compare hours for this one person; they are not on the Net Dasha Flow scale. ' +
  'The rising sign changes about every 2 hours, so the time of day matters; the Moon changes nakshatra about daily.';

export function summarizeAuspiciousTime(b: BirthInput, eventLoc: Location, fromIso: string | undefined, days: number) {
  const natal = getChart(b);
  const startLocal = (fromIso ? DateTime.fromISO(fromIso, { zone: eventLoc.tz }) : DateTime.now().setZone(eventLoc.tz)).startOf('day');
  if (!startLocal.isValid) throw new UserFacingError(`Invalid start date: ${fromIso}.`);
  const startUtc = startLocal.toUTC().toISO()!;

  // The engine reads the sidereal mode set globally in Swiss Ephemeris: set it for this person
  setAyanamshaMode(ayanamshaSetting(b), sweph.julday(startLocal.year, startLocal.month, startLocal.day, 0, sweph.constants.SE_GREG_CAL));
  const d = AUSPICIOUS_DEFAULTS;
  const hours: { time: string; score: number; breakdown: Record<string, { bav: number; mult: number; score: number; rasiIndex: number; nakIndex: number }> }[] =
    generateAuspiciousTimeSeries(startUtc, eventLoc.lat, eventLoc.lon, natal.chart, d.navtaraMoon, d.matrices, days, d.navtaraPoints);
  // The series includes the hour at the very end of the last day; keep whole days only
  const endUtc = startLocal.plus({ days }).toUTC().toMillis();
  const series = hours.filter((h) => new Date(h.time).getTime() < endUtc);
  if (series.length === 0) throw new UserFacingError('Could not calculate auspicious times for this chart.');

  const birthNak = natal.chart.positions.find((p: any) => p.name === 'Moon')?.nakshatra?.index ?? 0;
  const contributors = (h: (typeof series)[number]) =>
    Object.entries(h.breakdown)
      .sort((x, y) => y[1].score - x[1].score)
      .slice(0, 3)
      .map(([body, v]) => ({
        body,
        sign: SIGNS[v.rasiIndex],
        bindus: v.bav,
        tara: taraOf(v.nakIndex, birthNak),
        multiplier: round1(v.mult),
        score: round1(v.score),
      }));

  const scores = series.map((h) => h.score).sort((a, b2) => a - b2);
  const pct = (q: number) => scores[Math.min(scores.length - 1, Math.floor(q * scores.length))];
  const threshold = pct(0.8);

  // Windows: runs of consecutive hours in the top 20%
  type Run = (typeof series)[number][];
  const runs: Run[] = [];
  let run: Run = [];
  for (const h of series) {
    if (h.score >= threshold) run.push(h);
    else if (run.length) { runs.push(run); run = []; }
  }
  if (run.length) runs.push(run);
  const windows = runs
    .map((r) => {
      const peak = r.reduce((a, x) => (x.score > a.score ? x : a));
      return {
        start: localTime(r[0].time, eventLoc.tz),
        end: localTime(DateTime.fromISO(r[r.length - 1].time).plus({ hours: 1 }).toISO()!, eventLoc.tz),
        hours: r.length,
        averageScore: round1(r.reduce((s, x) => s + x.score, 0) / r.length),
        peakScore: round1(peak.score),
        peakAt: localTime(peak.time, eventLoc.tz),
        strongestAtPeak: contributors(peak),
      };
    })
    .sort((x, y) => y.averageScore - x.averageScore || y.hours - x.hours)
    .slice(0, 6);

  const byDayMap = new Map<string, (typeof series)[number][]>();
  for (const h of series) {
    const key = localTime(h.time, eventLoc.tz, 'yyyy-MM-dd');
    if (!byDayMap.has(key)) byDayMap.set(key, []);
    byDayMap.get(key)!.push(h);
  }
  const byDay = [...byDayMap.entries()].map(([date, hs]) => {
    const best = hs.reduce((a, x) => (x.score > a.score ? x : a));
    const worst = hs.reduce((a, x) => (x.score < a.score ? x : a));
    return {
      date,
      averageScore: round1(hs.reduce((s, x) => s + x.score, 0) / hs.length),
      bestHour: { time: localTime(best.time, eventLoc.tz, 'HH:mm'), score: round1(best.score) },
      // Long searches keep the list compact
      ...(days <= 31 ? { worstHour: { time: localTime(worst.time, eventLoc.tz, 'HH:mm'), score: round1(worst.score) } } : {}),
    };
  });

  return {
    explanation:
      'Hourly score: the natal Ashtakavarga points of each transiting planet and of the rising sign, times its Tara weight from the birth star, summed. Higher is better; compare hours for this person only. ' +
      'Details: resource taranirnay://method/taras.',
    eventPlace: eventLoc.label,
    timezone: eventLoc.tz,
    window: { from: startLocal.toFormat('yyyy-MM-dd'), days, hours: series.length },
    scoreRange: { min: round1(scores[0]), median: round1(pct(0.5)), top20Percent: round1(threshold), max: round1(scores[scores.length - 1]) },
    bestWindows: windows,
    byDay,
    chartLink: chartLinkFor(b, natal.location, 'Transit'),
  };
}

// ---------------------------------------------------------------------------
// When does a planet enter a sign / nakshatra / degree, return, or Sade Sati

export const TRANSIT_EVENTS = ['enters_sign', 'enters_nakshatra', 'reaches_degree', 'returns_to_natal', 'sade_sati'] as const;
export type TransitEvent = (typeof TRANSIT_EVENTS)[number];

type FoundEvent = { jd: number; dateUTC: string; longitude: number };

const jdOf = (dt: DateTime) => {
  const u = dt.toUTC();
  return sweph.julday(u.year, u.month, u.day, u.hour + u.minute / 60, sweph.constants.SE_GREG_CAL);
};

async function findEvents(planet: Planet, ranges: [number, number][], isPoint: boolean, startJd: number, direction: 1 | -1, count: number, ayanamsha: string) {
  const out: FoundEvent[] = [];
  let jd = startJd;
  for (let i = 0; i < count; i++) {
    const hit = await findNextTransit(planet, 0, ranges, jd, isPoint, direction, ayanamsha);
    if (!hit) break;
    out.push(hit);
    // Step past this crossing before looking for the next one
    jd = hit.jd + direction * (planet === 'Moon' ? 0.5 : 2);
  }
  return out;
}

export type TransitEventInput = {
  planet: Planet;
  event: TransitEvent;
  sign?: string;
  nakshatra?: string;
  degree?: number;
  natalPoint?: string;
  from?: string;
  direction?: 'next' | 'previous';
  count?: number;
  birth?: BirthInput;
  tz?: string;
  ayanamsha?: string;
};

export async function summarizeTransitEvents(input: TransitEventInput) {
  const { planet, event } = input;
  const ayanamsha = ayanamshaSetting({ ayanamsha: input.ayanamsha ?? input.birth?.ayanamsha });
  const natal = input.birth ? getChart(input.birth) : undefined;
  const tz = natal?.location.tz ?? input.tz ?? 'UTC';
  const from = input.from ? DateTime.fromISO(input.from, { zone: tz }) : DateTime.now().setZone(tz);
  if (!from.isValid) throw new UserFacingError(`Invalid date: ${input.from}.`);
  const direction: 1 | -1 = input.direction === 'previous' ? -1 : 1;
  const count = Math.min(6, Math.max(1, input.count ?? 1));
  const fmt = (e: FoundEvent) => ({
    date: localTime(e.dateUTC, tz),
    dateUTC: e.dateUTC.slice(0, 16).replace('T', ' '),
    position: signDeg(e.longitude),
  });
  const needNatal = () => {
    if (!natal) throw new UserFacingError(`"${event}" needs the birth date, time and place.`);
    return natal.chart;
  };
  const indexOf = (list: readonly string[], value: string | undefined, what: string) => {
    const i = list.findIndex((x) => x.toLowerCase() === (value ?? '').trim().toLowerCase());
    if (i < 0) throw new UserFacingError(`Unknown ${what} "${value ?? ''}". Use one of: ${list.join(', ')}.`);
    return i;
  };

  const base = {
    planet,
    event,
    searchFrom: from.toFormat('yyyy-MM-dd'),
    direction: direction === 1 ? 'next' : 'previous',
    timezone: tz,
    ayanamsha: input.ayanamsha ?? input.birth?.ayanamsha ?? 'Raman',
    note: 'Sidereal positions. A planet can retrograde back over a boundary, so it may enter the same sign or nakshatra more than once; each entry is listed.',
  };
  const startJd = jdOf(from);

  if (event === 'sade_sati') {
    if (planet !== 'Saturn') throw new UserFacingError('Sade Sati is about Saturn: use planet "Saturn".');
    const chart = needNatal();
    const moonSign = chart.positions.find((p: any) => p.name === 'Moon').rasi.index as number;
    const signRange = (s: number): [number, number][] => [[((s + 12) % 12) * 30, ((s + 12) % 12) * 30 + 30]];
    // Where Saturn is at the start of the search
    setAyanamshaMode(ayanamsha, startJd);
    const satNow = sweph.calc_ut(startJd, sweph.constants.SE_SATURN, sweph.constants.SEFLG_SIDEREAL).data[0];
    const dist = (Math.floor(satNow / 30) - moonSign + 12) % 12; // 11 = 12th from Moon
    const phaseNow = dist === 11 ? 'rising (Saturn in the 12th from the Moon)' : dist === 0 ? 'peak (Saturn over the Moon sign)' : dist === 1 ? 'setting (Saturn in the 2nd from the Moon)' : null;
    // Phases in order: enters 12th, 1st, 2nd, then 3rd (end). Skip the ones already begun.
    const phases = [
      { name: 'starts (rising phase: Saturn enters the 12th from the Moon)', sign: moonSign - 1 },
      { name: 'peak phase (Saturn enters the Moon sign)', sign: moonSign },
      { name: 'setting phase (Saturn enters the 2nd from the Moon)', sign: moonSign + 1 },
      { name: 'ends (Saturn enters the 3rd from the Moon)', sign: moonSign + 2 },
    ];
    const firstPhase = phaseNow ? { 11: 1, 0: 2, 1: 3 }[dist as 11 | 0 | 1]! : 0;
    const events: { phase: string; date: string; dateUTC: string; position: string }[] = [];
    let jd = startJd;
    for (const ph of phases.slice(firstPhase)) {
      const [hit] = await findEvents('Saturn', signRange(ph.sign), false, jd, 1, 1, ayanamsha);
      if (!hit) break;
      events.push({ phase: ph.name, ...fmt(hit) });
      jd = hit.jd + 2;
    }
    return {
      ...base,
      moonSign: SIGNS[moonSign],
      saturnAtStart: signDeg(satNow),
      inSadeSatiAtStart: !!phaseNow,
      ...(phaseNow ? { currentPhase: phaseNow } : {}),
      events,
      explanation: 'Sade Sati is the roughly 7.5 years Saturn spends in the 12th, 1st and 2nd signs from the natal Moon sign. Dates are Saturn\'s first entry into each sign; retrograde motion can briefly take it back.',
      chartLink: chartLinkFor(input.birth!, natal!.location, 'Transit'),
    };
  }

  let ranges: [number, number][];
  let isPoint = false;
  let target: string;
  if (event === 'enters_sign') {
    const i = indexOf(SIGNS, input.sign, 'sign');
    ranges = [[i * 30, i * 30 + 30]];
    target = `enters ${SIGNS[i]}`;
  } else if (event === 'enters_nakshatra') {
    const i = indexOf(NAKSHATRAS, input.nakshatra, 'nakshatra');
    ranges = [[(i * 360) / 27, ((i + 1) * 360) / 27]];
    target = `enters ${NAKSHATRAS[i]} nakshatra`;
  } else if (event === 'reaches_degree') {
    if (input.degree === undefined) throw new UserFacingError('Give "degree": the sidereal longitude 0-360 (e.g. 345.5 = Pisces 15°30\').');
    ranges = [[input.degree, input.degree]];
    isPoint = true;
    target = `reaches ${signDeg(input.degree)}`;
  } else {
    const chart = needNatal();
    const name = (input.natalPoint ?? planet).trim();
    const point = name.toLowerCase() === 'lagna' || name.toLowerCase() === 'ascendant'
      ? chart.lagna
      : chart.positions.find((p: any) => p.name.toLowerCase() === name.toLowerCase());
    if (!point) throw new UserFacingError(`Unknown natal point "${name}". Use a planet name or "Lagna".`);
    ranges = [[point.longitude, point.longitude]];
    isPoint = true;
    target = `returns to natal ${point.name ?? 'Lagna'} (${signDeg(point.longitude)})`;
  }
  const found = await findEvents(planet, ranges, isPoint, startJd, direction, count, ayanamsha);
  return {
    ...base,
    target,
    events: found.map(fmt),
    ...(found.length === 0 ? { notFound: `No such event within 30 years of ${from.toFormat('yyyy-MM-dd')}.` } : {}),
    ...(input.birth && natal ? { chartLink: chartLinkFor(input.birth, natal.location, 'Transit') } : {}),
  };
}

// ---------------------------------------------------------------------------
// Transits on a date, read against the birth chart

export function summarizeTransitsForDate(b: BirthInput, dateIso?: string, time?: string) {
  const natal = getChart(b);
  const { chart, location } = natal;
  const now = DateTime.now().setZone(location.tz);
  const date = dateIso ?? now.toFormat('yyyy-MM-dd');
  const at = time ?? (dateIso ? '12:00' : now.toFormat('HH:mm'));
  const transit = computeChartRaw({ date, time: at, ayanamsha: b.ayanamsha }, location);

  const lagnaSign = chart.lagna.rasi.index as number;
  const moon = chart.positions.find((p: any) => p.name === 'Moon');
  const moonSign = moon.rasi.index as number;
  const birthNak = moon.nakshatra.index as number;
  const bav = chart.ashtakavarga?.bav ?? {};
  const sav: number[] = chart.ashtakavarga?.sav337 ?? [];
  const houseFrom = (sign: number, from: number) => ((sign - from + 12) % 12) + 1;

  const planets = (PLANETS as readonly string[]).map((name) => {
    const p = transit.positions.find((x: any) => x.name === name);
    const sign = p.rasi.index as number;
    return {
      planet: name,
      sign: SIGNS[sign],
      degree: deg(p.rasi.degreesInSign),
      nakshatra: `${p.nakshatra.name} pada ${p.nakshatra.pada}`,
      retrograde: !!p.retrograde,
      houseFromLagna: houseFrom(sign, lagnaSign),
      houseFromMoon: houseFrom(sign, moonSign),
      tara: taraOf(p.nakshatra.index, birthNak),
      ...(bav[name] ? { bindus: bav[name][sign] as number } : {}),
      signSav: sav[sign],
    };
  });

  const sat = planets.find((p) => p.planet === 'Saturn')!;
  const satFromMoon = sat.houseFromMoon;
  const highlights: string[] = [];
  if (satFromMoon === 12 || satFromMoon === 1 || satFromMoon === 2) {
    highlights.push(`Sade Sati: Saturn is in the ${ordinal(satFromMoon)} from the Moon (${satFromMoon === 12 ? 'rising' : satFromMoon === 1 ? 'peak' : 'setting'} phase).`);
  }
  if (satFromMoon === 4) highlights.push('Ardhashtama (Kantaka) Shani: Saturn in the 4th from the Moon.');
  if (satFromMoon === 8) highlights.push('Ashtama Shani: Saturn in the 8th from the Moon.');
  const jup = planets.find((p) => p.planet === 'Jupiter')!;
  highlights.push(`Jupiter is in the ${ordinal(jup.houseFromMoon)} from the Moon and the ${ordinal(jup.houseFromLagna)} from the Lagna.`);
  const rahu = planets.find((p) => p.planet === 'Rahu')!;
  highlights.push(`The Rahu-Ketu axis falls on the ${ordinal(rahu.houseFromLagna)}/${ordinal(((rahu.houseFromLagna + 5) % 12) + 1)} houses from the Lagna.`);

  return {
    at: { date, time: at, timezone: location.tz },
    natal: { lagna: SIGNS[lagnaSign], moonSign: SIGNS[moonSign], birthStar: moon.nakshatra.name },
    runningDasha: runningDasha(chart, DateTime.fromISO(`${date}T${at}`, { zone: location.tz }).toJSDate()),
    planets,
    highlights,
    explanation:
      'Transiting planets counted from the natal Lagna and Moon (whole signs). tara is the Tara of the transit nakshatra counted from the birth star; ' +
      'bindus are the planet\'s own natal Ashtakavarga points in that sign (0-8, 4+ is supportive); signSav is the sign\'s total (28+ is strong).',
    chartLink: chartLinkFor(b, location, 'Transit'),
  };
}

function ordinal(n: number) {
  return `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
}
