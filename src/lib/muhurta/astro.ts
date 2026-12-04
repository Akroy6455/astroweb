// Small Swiss Ephemeris helpers for the timeline engine. Sidereal positions use
// whatever ayanamsha the caller set (setAyanamshaMode on the site), so the whole
// engine follows the site's ayanamsha setting. Keep callers synchronous between
// setting the ayanamsha and the last calculation: the sid mode is process-wide.

import sweph from 'sweph';

const UNIX_EPOCH_JD = 2440587.5;
export const msToJd = (ms: number) => ms / 86400000 + UNIX_EPOCH_JD;
export const jdToMs = (jd: number) => Math.round((jd - UNIX_EPOCH_JD) * 86400000);

export const norm360 = (x: number) => ((x % 360) + 360) % 360;
export const wrap180 = (x: number) => {
  const y = norm360(x);
  return y > 180 ? y - 360 : y;
};

const SIDEREAL = sweph.constants.SEFLG_SWIEPH | sweph.constants.SEFLG_SIDEREAL | sweph.constants.SEFLG_SPEED;

/** An angle that always increases, and its speed in degrees per day. */
export type AngleFn = (jd: number) => { a: number; v: number };

function body(jd: number, planet: number) {
  const r = sweph.calc_ut(jd, planet, SIDEREAL) as { data: number[] };
  return { lon: r.data[0], speed: r.data[3] };
}

export function sunMoon(jd: number) {
  const sun = body(jd, sweph.constants.SE_SUN);
  const moon = body(jd, sweph.constants.SE_MOON);
  return { sun: sun.lon, sunSpeed: sun.speed, moon: moon.lon, moonSpeed: moon.speed };
}

/** Moon minus Sun: tithi (12°), karana (6°), paksha (180°). Independent of the ayanamsha. */
export const elongation: AngleFn = (jd) => {
  const p = sunMoon(jd);
  return { a: norm360(p.moon - p.sun), v: p.moonSpeed - p.sunSpeed };
};

/** Sidereal Moon: nakshatra (13°20′) and Moon sign (30°). */
export const moonLongitude: AngleFn = (jd) => {
  const m = body(jd, sweph.constants.SE_MOON);
  return { a: norm360(m.lon), v: m.speed };
};

/** Sidereal Sun plus Moon: yoga (13°20′). */
export const yogaAngle: AngleFn = (jd) => {
  const p = sunMoon(jd);
  return { a: norm360(p.moon + p.sun), v: p.moonSpeed + p.sunSpeed };
};

/** Sidereal Sun: sankranti (30°) and the Sun's nakshatra. */
export const sunLongitude: AngleFn = (jd) => {
  const s = body(jd, sweph.constants.SE_SUN);
  return { a: norm360(s.lon), v: s.speed };
};

/** Sidereal ascendant (house system doesn't matter for the ascendant). */
export function siderealAscendant(jd: number, lat: number, lon: number): number {
  const h = sweph.houses_ex(jd, sweph.constants.SEFLG_SIDEREAL, lat, lon, 'E') as { points?: number[]; data?: { points: number[] } };
  const points = h.points ?? h.data?.points ?? [0];
  return norm360(points[0]);
}

export const ayanamshaAt = (jd: number) => sweph.get_ayanamsa_ut(jd) as number;

/** Sidereal sign (0 = Aries) of Jupiter. Jupiter turns retrograde, so callers sample it rather than solve for crossings. */
export const jupiterSignAt = (jd: number) => Math.floor(norm360(body(jd, sweph.constants.SE_JUPITER).lon) / 30);
