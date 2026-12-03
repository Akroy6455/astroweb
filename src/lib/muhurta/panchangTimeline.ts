// The Panchang timeline: what is computed depends on how long the range is, so
// even the longest view stays cheap.
//
//   day    one Vedic day (sunrise to sunrise): every anga, the lagna, the 30 muhurtas
//   week   7 days:   every anga (exact boundaries), sunrise and sunset, vara by sunrise
//   month  30 days:  the same
//   year   12 months: lunar months (adhika marked), fortnights, ritu, ayana, Sun signs
//   3y     36 months: the same. This is the longest range.
//
// Nothing samples every few minutes: anga boundaries come from Newton steps on the
// Sun and Moon (timeline.ts), the long views only need new moons and sankrantis
// (a few hundred position calls for three years), and results are cached.

import tzlookup from 'tz-lookup';
import { DateTime } from 'luxon';
import { usesPolarFallback, POLAR_NOTE } from '../sunrise';
import { ayanamshaAt, elongation, moonLongitude, msToJd, sunLongitude, yogaAngle } from './astro';
import { dayFrames, lagnaSegments, segmentAt, segments, LAGNA_MAX_LATITUDE, type DayFrame, type Segment } from './timeline';
import { ayanaSegments, lunarMonths, monthAt, pakshaSegments, purnimantaName, rituSegments, sunSignSegments, type LunarMonth } from './calendar';
import { muhurtasForDay, type MuhurtaSlot } from './muhurtas';
import { ayanaOfSunSign } from './tables';

export const TIMELINE_RANGES = ['day', 'week', 'month', 'year', '3y'] as const;
export type TimelineRange = (typeof TIMELINE_RANGES)[number];
export type TimelineTier = 'day' | 'span' | 'years';

const RANGE_PLAN: Record<TimelineRange, { tier: TimelineTier; days?: number; months?: number }> = {
  day: { tier: 'day' },
  week: { tier: 'span', days: 7 },
  month: { tier: 'span', days: 30 },
  year: { tier: 'years', months: 12 },
  '3y': { tier: 'years', months: 36 },
};

export interface AngaSet {
  tithi: Segment[];
  karana: Segment[];
  nakshatra: Segment[];
  yoga: Segment[];
  moonSign: Segment[];
}

export interface PanchangTimeline {
  range: TimelineRange;
  tier: TimelineTier;
  date: string;
  tz: string;
  start: number;
  end: number;
  ayanamshaDeg: number;
  /** Vedic days in the range (day and span views) */
  days?: DayFrame[];
  angas?: AngaSet;
  /** Sunrises inside each tithi, aligned with angas.tithi: 0 = kshaya (lost) tithi, 2 = vriddhi (extra) tithi */
  tithiSunrises?: number[];
  lagna?: Segment[];
  muhurtas?: MuhurtaSlot[];
  months: LunarMonth[];
  /** 0 = Shukla, 1 = Krishna */
  paksha: Segment[];
  sunSign: Segment[];
  /** 0 = Uttarayana, 1 = Dakshinayana */
  ayana: Segment[];
  ritu: Segment[];
  notes: string[];
  computeMs: number;
}

export interface TimelineInput {
  /** YYYY-MM-DD at the place */
  date: string;
  range: TimelineRange;
  lat: number;
  lon: number;
  /** Identifies the ayanamsha setting in the cache key */
  ayanamshaKey: string;
  /** Sets the sidereal mode for a moment (the site passes setAyanamshaMode) */
  setAyanamsha: (jd: number) => void;
  /** IANA time zone; looked up from the coordinates when absent */
  tz?: string;
}

const cache = new Map<string, PanchangTimeline>();
const CACHE_SIZE = 48;

function validate(input: TimelineInput) {
  if (!TIMELINE_RANGES.includes(input.range)) throw new Error(`Unknown range "${input.range}"`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !DateTime.fromISO(input.date).isValid) throw new Error('date must be YYYY-MM-DD');
  if (input.date < '1900-01-01' || input.date > '2099-12-31') throw new Error('date must be between 1900 and 2099');
  if (!Number.isFinite(input.lat) || Math.abs(input.lat) > 90) throw new Error('lat must be between -90 and 90');
  if (!Number.isFinite(input.lon) || Math.abs(input.lon) > 180) throw new Error('lon must be between -180 and 180');
}

export function buildPanchangTimeline(input: TimelineInput): PanchangTimeline {
  validate(input);
  const { lat, lon } = input;
  const tz = input.tz || tzlookup(lat, lon);
  const key = [input.range, input.date, lat.toFixed(3), lon.toFixed(3), tz, input.ayanamshaKey].join('|');
  const hit = cache.get(key);
  if (hit) return hit;

  const t0 = Date.now();
  const plan = RANGE_PLAN[input.range];
  const day0 = DateTime.fromISO(input.date, { zone: tz }).startOf('day');
  const jdDay0 = msToJd(day0.toMillis());
  // Everything from here to the end is synchronous, so no other request can change the sid mode meanwhile.
  input.setAyanamsha(jdDay0);
  const notes: string[] = [];

  let jdStart = jdDay0;
  let jdEnd: number;
  let frames: DayFrame[] | undefined;
  if (plan.tier === 'day') {
    // Yesterday, today and tomorrow: today is the range, the others classify the tithis at its edges
    frames = dayFrames(day0.minus({ days: 1 }).toISODate() as string, 3, lat, lon, tz);
    jdStart = msToJd(frames[1].sunrise);
    jdEnd = msToJd(frames[1].nextSunrise);
  } else if (plan.tier === 'span') {
    frames = dayFrames(day0.minus({ days: 1 }).toISODate() as string, (plan.days as number) + 2, lat, lon, tz);
    jdEnd = msToJd(day0.plus({ days: plan.days }).toMillis());
  } else {
    jdEnd = msToJd(day0.plus({ months: plan.months }).toMillis());
  }

  const result: PanchangTimeline = {
    range: input.range,
    tier: plan.tier,
    date: input.date,
    tz,
    start: Math.round((jdStart - 2440587.5) * 86400000),
    end: Math.round((jdEnd - 2440587.5) * 86400000),
    ayanamshaDeg: ayanamshaAt(jdDay0),
    months: [],
    paksha: [],
    sunSign: [],
    ayana: [],
    ritu: [],
    notes,
    computeMs: 0,
  };

  if (frames) {
    const angas: AngaSet = {
      tithi: segments(elongation, 12, 30, jdStart, jdEnd),
      karana: segments(elongation, 6, 60, jdStart, jdEnd),
      nakshatra: segments(moonLongitude, 360 / 27, 27, jdStart, jdEnd),
      yoga: segments(yogaAngle, 360 / 27, 27, jdStart, jdEnd),
      moonSign: segments(moonLongitude, 30, 12, jdStart, jdEnd),
    };
    const sunrises = [...frames.map((f) => f.sunrise), frames[frames.length - 1].nextSunrise];
    result.angas = angas;
    result.tithiSunrises = angas.tithi.map((t) => sunrises.filter((s) => s >= t.start && s < t.end).length);
    if (plan.tier === 'day') {
      result.days = [frames[1]];
      result.lagna = lagnaSegments(jdStart, jdEnd, lat, lon);
      result.muhurtas = muhurtasForDay(frames[1]);
      if (Math.abs(lat) > LAGNA_MAX_LATITUDE) notes.push(`The lagna is computed at ${LAGNA_MAX_LATITUDE}° latitude on the same longitude.`);
    } else {
      result.days = frames.slice(1, 1 + (plan.days as number));
    }
    if (Math.abs(lat) > 65 && usesPolarFallback(jdStart, lon, lat)) notes.push(POLAR_NOTE);
  }

  result.months = lunarMonths(jdStart, jdEnd);
  result.paksha = pakshaSegments(jdStart, jdEnd);
  result.sunSign = sunSignSegments(jdStart, jdEnd);
  result.ayana = ayanaSegments(result.sunSign);
  result.ritu = rituSegments(result.months);
  result.computeMs = Date.now() - t0;

  cache.set(key, result);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string);
  return result;
}

// ---------------------------------------------------------------- Now

export interface TodayPanchangDetails {
  tz: string;
  vedicDay: DayFrame;
  /** Indices of the angas in force now */
  current: { tithi: number; nakshatra: number; yoga: number; karana: number; moonSign: number };
  /** When each anga in force now ends */
  ends: { tithi: number; nakshatra: number; yoga: number; karana: number; moonSign: number };
  month: LunarMonth;
  purnimanta: string;
  krishnaPaksha: boolean;
  sunSign: number;
  ayana: number;
  muhurtas: MuhurtaSlot[];
  currentMuhurta?: MuhurtaSlot;
}

/** The panchang in force at a moment, with end times, the Vedic day it belongs to and that day's muhurtas. */
export function buildTodayPanchang(nowMs: number, lat: number, lon: number, setAyanamsha: (jd: number) => void, tz?: string): TodayPanchangDetails {
  const zone = tz || tzlookup(lat, lon);
  const jd = msToJd(nowMs);
  setAyanamsha(jd);
  const today = DateTime.fromMillis(nowMs, { zone }).startOf('day');
  // Yesterday's and today's Vedic days: before sunrise it is still yesterday's
  const frames = dayFrames(today.minus({ days: 1 }).toISODate() as string, 2, lat, lon, zone);
  const vedicDay = nowMs >= frames[1].sunrise ? frames[1] : frames[0];

  const tithi = segmentAt(elongation, 12, 30, jd);
  const karana = segmentAt(elongation, 6, 60, jd);
  const nakshatra = segmentAt(moonLongitude, 360 / 27, 27, jd);
  const yoga = segmentAt(yogaAngle, 360 / 27, 27, jd);
  const moonSign = segmentAt(moonLongitude, 30, 12, jd);
  const month = monthAt(nowMs);
  const krishnaPaksha = tithi.index >= 15;
  const sunSign = Math.floor(sunLongitude(jd).a / 30);
  const muhurtas = muhurtasForDay(vedicDay);

  return {
    tz: zone,
    vedicDay,
    current: { tithi: tithi.index, nakshatra: nakshatra.index, yoga: yoga.index, karana: karana.index, moonSign: moonSign.index },
    ends: { tithi: tithi.end, nakshatra: nakshatra.end, yoga: yoga.end, karana: karana.end, moonSign: moonSign.end },
    month,
    purnimanta: purnimantaName(month, krishnaPaksha),
    krishnaPaksha,
    sunSign,
    ayana: ayanaOfSunSign(sunSign),
    muhurtas,
    currentMuhurta: muhurtas.find((m) => nowMs >= m.start && nowMs < m.end),
  };
}
