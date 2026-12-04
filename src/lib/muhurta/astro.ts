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

// ---------------------------------------------------------------- the nine grahas

export const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'] as const;
export type Graha = (typeof GRAHAS)[number];
const GRAHA_ID: Record<Exclude<Graha, 'Ketu'>, number> = {
  Sun: sweph.constants.SE_SUN,
  Moon: sweph.constants.SE_MOON,
  Mars: sweph.constants.SE_MARS,
  Mercury: sweph.constants.SE_MERCURY,
  Jupiter: sweph.constants.SE_JUPITER,
  Venus: sweph.constants.SE_VENUS,
  Saturn: sweph.constants.SE_SATURN,
  Rahu: sweph.constants.SE_MEAN_NODE, // the site's Rahu is the mean node
};

/** Sidereal longitude and daily speed of a graha (Ketu opposite Rahu). */
export function grahaPosition(jd: number, g: Graha): { lon: number; speed: number } {
  if (g === 'Ketu') {
    const r = body(jd, GRAHA_ID.Rahu);
    return { lon: norm360(r.lon + 180), speed: r.speed };
  }
  const p = body(jd, GRAHA_ID[g]);
  return { lon: norm360(p.lon), speed: p.speed };
}

// ---------------------------------------------------------------- the horizon

const RAD = Math.PI / 180;
const EQUATORIAL = sweph.constants.SEFLG_SWIEPH | sweph.constants.SEFLG_EQUATORIAL;

/** True obliquity of the ecliptic, degrees. */
export const trueObliquity = (jd: number) => (sweph.calc_ut(jd, sweph.constants.SE_ECL_NUT, 0) as { data: number[] }).data[0];

/** Local apparent sidereal time in degrees at east longitude lon. */
export const localSiderealDeg = (jd: number, lon: number) => norm360((sweph.sidtime(jd) as number) * 15 + lon);

/** Right ascension and declination (degrees, of date) of the Sun or a planet. */
export function equatorialOf(jd: number, g: 'Sun' | 'Jupiter' | 'Venus'): { ra: number; dec: number } {
  const d = (sweph.calc_ut(jd, GRAHA_ID[g], EQUATORIAL) as { data: number[] }).data;
  return { ra: d[0], dec: d[1] };
}

/** Semi-diurnal arc (degrees) of a point at declination dec seen from latitude lat; clamped for circumpolar cases. */
export function semiDiurnalArc(dec: number, lat: number): number {
  const c = -Math.tan(lat * RAD) * Math.tan(dec * RAD);
  return Math.acos(Math.max(-1, Math.min(1, c))) / RAD;
}

/** RA and declination of an ecliptic point (latitude 0) at tropical longitude lambda. */
export function eclipticToEquatorial(lambda: number, eps: number): { ra: number; dec: number } {
  const l = lambda * RAD;
  const e = eps * RAD;
  return { ra: norm360(Math.atan2(Math.sin(l) * Math.cos(e), Math.cos(l)) / RAD), dec: Math.asin(Math.sin(e) * Math.sin(l)) / RAD };
}
