// The rising sign (lagna) from the horizon itself instead of sampling.
//
// A sidereal sign boundary sits at tropical longitude λ = k·30° + ayanamsha. That
// point of the ecliptic rises when the local sidereal time equals its right
// ascension minus its semi-diurnal arc, so each lagna change is one formula and
// one or two sidereal-time calls: a year is about 4,400 changes, computed in
// milliseconds. The ayanamsha and the obliquity barely move over a year and are
// interpolated between the ends of the range.

import { ayanamshaAt, eclipticToEquatorial, jdToMs, localSiderealDeg, norm360, semiDiurnalArc, trueObliquity, wrap180 } from './astro';
import { LAGNA_MAX_LATITUDE, type DayFrame, type Segment } from './timeline';

const SIDEREAL_DAY = 0.99726957;
const LST_PER_DAY = 360.98564736629;
const NADIKA_MS = 24 * 60000;

/** Lagna segments covering [jdStart, jdEnd], each starting when its sign begins to rise. */
export function risingSignSegments(jdStart: number, jdEnd: number, lat: number, lon: number): Segment[] {
  const la = Math.max(-LAGNA_MAX_LATITUDE, Math.min(LAGNA_MAX_LATITUDE, lat));
  const span = Math.max(jdEnd - jdStart, 1e-6);
  const a0 = ayanamshaAt(jdStart);
  const a1 = ayanamshaAt(jdEnd);
  const e0 = trueObliquity(jdStart);
  const e1 = trueObliquity(jdEnd);
  const at = (t: number) => {
    const f = (t - jdStart) / span;
    return { aya: a0 + (a1 - a0) * f, eps: e0 + (e1 - e0) * f };
  };

  /** The next moment at or after `from` when sign boundary k is on the eastern horizon. */
  const rising = (k: number, from: number) => {
    let t = from;
    for (let i = 0; i < 4; i++) {
      const { aya, eps } = at(t);
      const { ra, dec } = eclipticToEquatorial(norm360(k * 30 + aya), eps);
      const target = norm360(ra - semiDiurnalArc(dec, la));
      const lst = localSiderealDeg(t, lon);
      const step = (i === 0 ? norm360(target - lst) : wrap180(target - lst)) / LST_PER_DAY;
      t += step;
      if (Math.abs(step) < 1e-7) break;
    }
    return t;
  };

  const marks: { t: number; k: number }[] = [];
  for (let k = 0; k < 12; k++) {
    // From one sidereal day early to one late, so the segments at both ends are closed
    let t = rising(k, jdStart - SIDEREAL_DAY);
    while (t <= jdEnd + SIDEREAL_DAY) {
      marks.push({ t, k });
      t = rising(k, t + SIDEREAL_DAY - 0.01);
    }
  }
  marks.sort((x, y) => x.t - y.t);

  const out: Segment[] = [];
  for (let i = 0; i < marks.length - 1; i++) {
    const a = marks[i];
    const b = marks[i + 1];
    if (b.t <= jdStart) continue;
    if (a.t >= jdEnd) break;
    out.push({ start: jdToMs(a.t), end: jdToMs(b.t), index: a.k });
  }
  return out;
}

/** Lagna gandanta: half a nadika at the Cancer-Leo, Scorpio-Sagittarius and Pisces-Aries junctions (NP 56.34.448), one quarter of a nadika on each side. */
export function lagnaGandantaSpans(lagna: Segment[]): { start: number; end: number }[] {
  return lagna.filter((s) => s.index === 4 || s.index === 8 || s.index === 0).map((s) => ({ start: s.start - NADIKA_MS / 4, end: s.start + NADIKA_MS / 4 }));
}

/**
 * Godhuli: the 7th lagna counted from the one rising at sunrise (NP 56.34.512-513a),
 * which rises around sunset; the occurrence nearest to sunset is taken.
 */
export function godhuliSpans(frames: DayFrame[], lagna: Segment[]): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (const f of frames) {
    const atSunrise = lagna.find((s) => s.start <= f.sunrise && f.sunrise < s.end);
    if (!atSunrise) continue;
    const sign = (atSunrise.index + 6) % 12;
    let best: Segment | undefined;
    for (const s of lagna) {
      if (s.index !== sign || s.end <= f.sunrise || s.start >= f.nextSunrise) continue;
      const distance = Math.min(Math.abs(s.start - f.sunset), Math.abs(s.end - f.sunset), s.start <= f.sunset && f.sunset < s.end ? 0 : Infinity);
      const bestDistance = best ? Math.min(Math.abs(best.start - f.sunset), Math.abs(best.end - f.sunset), best.start <= f.sunset && f.sunset < best.end ? 0 : Infinity) : Infinity;
      if (distance < bestDistance) best = s;
    }
    if (best) out.push({ start: best.start, end: best.end });
  }
  return out;
}
