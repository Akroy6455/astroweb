// Exact panchanga boundaries without sampling every few minutes.
//
// Each anga is a steadily increasing angle (Moon − Sun for tithi, sidereal Moon
// for nakshatra, Sun + Moon for yoga ...). Instead of stepping through time we
// jump straight to the next boundary with Newton's method, using the speed that
// Swiss Ephemeris returns with every position: about 3-4 position calls per
// boundary, accurate to a fraction of a second. A month of every anga costs a few
// thousand calls; a year of months and fortnights a few hundred.

import { DateTime } from 'luxon';
import sweph from 'sweph';
import { sunRiseSet } from '../sunrise';
import { type AngleFn, jdToMs, msToJd, norm360, wrap180, siderealAscendant } from './astro';

/** One anga (or sign, fortnight ...) from start to end, in epoch milliseconds. */
export interface Segment {
  start: number;
  end: number;
  index: number;
}

function refine(f: AngleFn, jd: number, target: number): number {
  for (let i = 0; i < 12; i++) {
    const { a, v } = f(jd);
    const step = wrap180(target - a) / v;
    jd += step;
    if (Math.abs(step) < 1e-6) break; // about 0.1 s
  }
  return jd;
}

/** First moment after jd0 when the angle reaches target (degrees, mod 360). */
export function nextCrossing(f: AngleFn, jd0: number, target: number): number {
  const { a, v } = f(jd0);
  return refine(f, jd0 + norm360(target - a) / v, target);
}

/** Last moment at or before jd0 when the angle reached target. */
export function prevCrossing(f: AngleFn, jd0: number, target: number): number {
  const { a, v } = f(jd0);
  return refine(f, jd0 - norm360(a - target) / v, target);
}

/**
 * Consecutive segments of size `size` degrees (count × size = 360) covering
 * [jdStart, jdEnd]. The first one starts at or before jdStart, the last ends at or after jdEnd.
 */
export function segments(f: AngleFn, size: number, count: number, jdStart: number, jdEnd: number, maxSegments = 5000): Segment[] {
  const out: Segment[] = [];
  let k = Math.floor(f(jdStart).a / size) % count;
  let start = prevCrossing(f, jdStart, k * size);
  let cursor = jdStart;
  while (out.length < maxSegments) {
    const next = (k + 1) % count;
    const end = nextCrossing(f, cursor, next * size);
    out.push({ start: jdToMs(start), end: jdToMs(end), index: k });
    if (end >= jdEnd) break;
    start = end;
    cursor = end;
    k = next;
  }
  return out;
}

/** The anga in force at one moment, with when it began and when it ends. */
export function segmentAt(f: AngleFn, size: number, count: number, jd: number): Segment {
  return segments(f, size, count, jd, jd, 1)[0];
}

// ---------------------------------------------------------------- Vedic days

export interface DayFrame {
  /** Civil date (at the place) whose sunrise starts this Vedic day */
  date: string;
  sunrise: number;
  sunset: number;
  nextSunrise: number;
  /** Weekday of the Vedic day, 0 = Sunday. It changes at sunrise, not at midnight. */
  vara: number;
}

// Same convention as the Panchang tab: centre of the disc, with refraction.
const RISE = sweph.constants.SE_CALC_RISE | sweph.constants.SE_BIT_DISC_CENTER;
const SET = sweph.constants.SE_CALC_SET | sweph.constants.SE_BIT_DISC_CENTER;

/** Sunrise, sunset and next sunrise for `days` civil dates from `firstDate` (YYYY-MM-DD) in time zone `tz`. */
export function dayFrames(firstDate: string, days: number, lat: number, lon: number, tz: string): DayFrame[] {
  const geopos = [lon, lat, 0];
  const day0 = DateTime.fromISO(firstDate, { zone: tz }).startOf('day');
  const sunrises: number[] = [];
  for (let i = 0; i <= days; i++) {
    sunrises.push(sunRiseSet(msToJd(day0.plus({ days: i }).toMillis()), RISE, geopos));
  }
  const frames: DayFrame[] = [];
  for (let i = 0; i < days; i++) {
    const date = day0.plus({ days: i });
    frames.push({
      date: date.toISODate() as string,
      sunrise: jdToMs(sunrises[i]),
      sunset: jdToMs(sunRiseSet(sunrises[i], SET, geopos)),
      nextSunrise: jdToMs(sunrises[i + 1]),
      vara: date.weekday % 7,
    });
  }
  return frames;
}

// ---------------------------------------------------------------- Lagna

/** Latitude used for the ascendant: beyond 65° some signs rise in minutes or not at all. */
export const LAGNA_MAX_LATITUDE = 65;

/**
 * Rising-sign segments in [jdStart, jdEnd] (clipped to the range). The ascendant
 * isn't smooth enough for Newton everywhere, so this samples every 5 minutes and
 * bisects each crossing to a fraction of a second: about 300 house calls a day.
 * Only used for short ranges (one day).
 */
export function lagnaSegments(jdStart: number, jdEnd: number, lat: number, lon: number): Segment[] {
  const la = Math.max(-LAGNA_MAX_LATITUDE, Math.min(LAGNA_MAX_LATITUDE, lat));
  const asc = (jd: number) => siderealAscendant(jd, la, lon);
  const STEP = 5 / 1440;
  const out: Segment[] = [];
  let t0 = jdStart;
  let a0 = asc(t0);
  let k = Math.floor(a0 / 30);
  let segStart = jdStart;
  while (t0 < jdEnd) {
    const t1 = Math.min(t0 + STEP, jdEnd);
    const a1 = asc(t1);
    const moved = norm360(a1 - a0);
    let toBoundary = norm360((k + 1) * 30 - a0) || 30;
    while (toBoundary <= moved) {
      // Bisect for the moment the ascendant has moved `toBoundary` degrees past a0
      let lo = t0;
      let hi = t1;
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        if (norm360(asc(mid) - a0) < toBoundary) lo = mid;
        else hi = mid;
      }
      out.push({ start: jdToMs(segStart), end: jdToMs(hi), index: k });
      segStart = hi;
      k = (k + 1) % 12;
      toBoundary += 30;
    }
    t0 = t1;
    a0 = a1;
  }
  out.push({ start: jdToMs(segStart), end: jdToMs(jdEnd), index: k });
  return out;
}
