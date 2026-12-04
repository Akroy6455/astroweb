// The slower grahas for the Muhurta rules: their signs and nakshatras, the setting
// of Jupiter and Venus by the Surya Siddhanta's rule, and eclipses at the place.

import sweph from 'sweph';
import { equatorialOf, grahaPosition, jdToMs, moonLongitude, semiDiurnalArc, wrap180, type Graha } from './astro';
import type { Segment } from './timeline';

export interface Span {
  start: number;
  end: number;
}

/**
 * Sign (size 30) or nakshatra (size 13°20′) segments of a graha. The planets turn
 * retrograde, so this samples every half day and bisects each change to about a second.
 */
export function sampledSegments(g: Graha, size: number, count: number, jdStart: number, jdEnd: number, step = 0.5): Segment[] {
  const idx = (jd: number) => Math.floor(grahaPosition(jd, g).lon / size) % count;
  const out: Segment[] = [];
  let t0 = jdStart;
  let k0 = idx(t0);
  let segStart = jdStart;
  while (t0 < jdEnd) {
    const t1 = Math.min(t0 + step, jdEnd);
    if (idx(t1) !== k0) {
      let lo = t0;
      let hi = t1;
      for (let i = 0; i < 16; i++) {
        const mid = (lo + hi) / 2;
        if (idx(mid) === k0) lo = mid;
        else hi = mid;
      }
      out.push({ start: jdToMs(segStart), end: jdToMs(hi), index: k0 });
      segStart = hi;
      k0 = idx(hi);
      t0 = hi;
      continue;
    }
    t0 = t1;
  }
  out.push({ start: jdToMs(segStart), end: jdToMs(jdEnd), index: k0 });
  return out;
}

// ---------------------------------------------------------------- Jupiter and Venus setting

/**
 * Arcs of visibility in degrees of (sidereal) time, Surya Siddhanta 9.6-9.7:
 * Jupiter 11; Venus 8 when it sets in the west and rises in the east (near its
 * retrograde conjunction) and 10 when it sets in the east and rises in the west.
 */
export const VISIBILITY_ARC = { Jupiter: 11, VenusRetrograde: 8, VenusDirect: 10 };

/** Days of infancy after rising and of old age before setting (NP 56.34.419). */
export const YOUTH_AGE_DAYS = { Jupiter: { infancy: 15, oldAge: 15 }, Venus: { infancy: 13, oldAge: 5 } };

/**
 * Degrees of sidereal time between the planet and the Sun on the horizon where the
 * planet would be seen (SS 9.5, 9.9): east of the Sun it is an evening star, so the
 * gap is between their settings; west of the Sun, between their risings.
 */
export function visibilityGap(jd: number, g: 'Jupiter' | 'Venus', lat: number): { gap: number; retrograde: boolean } {
  const sun = equatorialOf(jd, 'Sun');
  const planet = equatorialOf(jd, g);
  const p = grahaPosition(jd, g);
  const east = wrap180(p.lon - grahaPosition(jd, 'Sun').lon) > 0;
  const hSun = semiDiurnalArc(sun.dec, lat);
  const hPlanet = semiDiurnalArc(planet.dec, lat);
  const gap = east ? wrap180(planet.ra + hPlanet - (sun.ra + hSun)) : wrap180(sun.ra - hSun - (planet.ra - hPlanet));
  return { gap, retrograde: p.speed < 0 };
}

export function isSet(jd: number, g: 'Jupiter' | 'Venus', lat: number): boolean {
  // Far from the Sun the planet is plainly visible (the arcs are at most 17°); near opposition
  // the horizon gap would wrap past 180° and look small.
  if (Math.abs(wrap180(grahaPosition(jd, g).lon - grahaPosition(jd, 'Sun').lon)) > 40) return false;
  const v = visibilityGap(jd, g, lat);
  const arc = g === 'Jupiter' ? VISIBILITY_ARC.Jupiter : v.retrograde ? VISIBILITY_ARC.VenusRetrograde : VISIBILITY_ARC.VenusDirect;
  return v.gap < arc;
}

/** Spans in which the planet is set (invisible near the Sun), found by sampling every half day and bisecting. */
export function setSpans(g: 'Jupiter' | 'Venus', jdFrom: number, jdTo: number, lat: number): Span[] {
  const la = Math.max(-65, Math.min(65, lat));
  const out: Span[] = [];
  const edge = (lo: number, hi: number, wasSet: boolean) => {
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (isSet(mid, g, la) === wasSet) lo = mid;
      else hi = mid;
    }
    return hi;
  };
  let t = jdFrom;
  let set = isSet(t, g, la);
  let start = set ? jdFrom : 0;
  while (t < jdTo) {
    const next = Math.min(t + 0.5, jdTo);
    const now = isSet(next, g, la);
    if (now !== set) {
      const at = edge(t, next, set);
      if (now) start = at;
      else out.push({ start: jdToMs(start), end: jdToMs(at) });
      set = now;
    }
    t = next;
  }
  if (set) out.push({ start: jdToMs(start), end: jdToMs(jdTo) });
  return out;
}

/** Infancy (after rising) and old age (before setting) around each set span. */
export function youthAndAge(spans: Span[], g: 'Jupiter' | 'Venus') {
  const d = YOUTH_AGE_DAYS[g];
  const DAY = 86400000;
  return {
    infancy: spans.map((s) => ({ start: s.end, end: s.end + d.infancy * DAY })),
    oldAge: spans.map((s) => ({ start: s.start - d.oldAge * DAY, end: s.start })),
  };
}

// ---------------------------------------------------------------- eclipses

export interface Eclipse {
  kind: 'solar' | 'lunar';
  total: boolean;
  start: number;
  max: number;
  end: number;
  /** The Moon's nakshatra at the greatest eclipse */
  nakshatra: number;
}

/** Solar and lunar eclipses visible at the place (penumbral lunar eclipses left out). */
export function localEclipses(jdFrom: number, jdTo: number, lat: number, lon: number): Eclipse[] {
  const geopos: [number, number, number] = [lon, lat, 0];
  const C = sweph.constants;
  const out: Eclipse[] = [];
  const nak = (jd: number) => Math.floor(moonLongitude(jd).a / (360 / 27)) % 27;

  let t = jdFrom;
  for (let i = 0; i < 40; i++) {
    const r = sweph.sol_eclipse_when_loc(t, C.SEFLG_SWIEPH, geopos, false) as { flag: number; data: number[] };
    if (r.flag < 0 || !(r.data?.[0] > 0)) break;
    const max = r.data[0];
    if (max > jdTo) break;
    out.push({ kind: 'solar', total: (r.flag & C.SE_ECL_TOTAL) !== 0, start: jdToMs(r.data[1] || max), max: jdToMs(max), end: jdToMs(r.data[4] || max), nakshatra: nak(max) });
    t = max + 1;
  }
  t = jdFrom;
  for (let i = 0; i < 40; i++) {
    const r = sweph.lun_eclipse_when_loc(t, C.SEFLG_SWIEPH, geopos, false) as { flag: number; data: number[] };
    if (r.flag < 0 || !(r.data?.[0] > 0)) break;
    const max = r.data[0];
    if (max > jdTo) break;
    if ((r.flag & (C.SE_ECL_TOTAL | C.SE_ECL_PARTIAL)) !== 0) {
      out.push({ kind: 'lunar', total: (r.flag & C.SE_ECL_TOTAL) !== 0, start: jdToMs(r.data[2] || max), max: jdToMs(max), end: jdToMs(r.data[3] || max), nakshatra: nak(max) });
    }
    t = max + 1;
  }
  return out.sort((a, b) => a.max - b.max);
}
