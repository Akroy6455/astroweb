// Sunrise and sunset that always have an answer.
//
// Beyond about 66.5° latitude the Sun doesn't rise (polar night) or set
// (midnight sun) on some days. Swiss Ephemeris then returns flag -2 with time 0,
// and code that searched forward for "the next sunrise" from that 0 looped for
// ever, hanging the server (Panchang, charts, Tara Nirnay and the AI tools for
// e.g. Tromsø in December).
//
// On those days these functions use the same longitude at 65° latitude, the
// nearest latitude where the Sun rises and sets every day of the year, so the
// sunrise-based values (Vedic day, Hora, Gulika/Mandi, Ghatis, Ishta Kaal,
// Awasthas) still follow the place's day and night as closely as possible.

import sweph from 'sweph';

/** Nearest latitude (north or south) where the Sun rises and sets every day. */
export const POLAR_FALLBACK_LATITUDE = 65;

/**
 * The Sun's next rise or set after `jd` (SE_CALC_RISE / SE_CALC_SET in `rsmi`),
 * like sweph.rise_trans(...).data, but never 0: falls back to 65° latitude.
 */
export function sunRiseSet(jd: number, rsmi: number, geopos: number[]): number {
  const [lon, lat, alt = 0] = geopos;
  const res = sweph.rise_trans(jd, sweph.constants.SE_SUN, '', sweph.constants.SEFLG_SWIEPH, rsmi, [lon, lat, alt], 0, 0);
  if (res.flag >= 0 && res.data > 0) return res.data;

  const fallbackLat = (lat < 0 ? -1 : 1) * Math.min(Math.abs(lat), POLAR_FALLBACK_LATITUDE);
  const fallback = sweph.rise_trans(jd, sweph.constants.SE_SUN, '', sweph.constants.SEFLG_SWIEPH, rsmi, [lon, fallbackLat, alt], 0, 0);
  if (fallback.flag >= 0 && fallback.data > 0) return fallback.data;

  // Shouldn't happen (65° always has a sunrise); fail loudly rather than loop.
  throw new Error(`No sunrise or sunset found near latitude ${lat.toFixed(2)}.`);
}

/** True when the Sun doesn't rise or set at this place around `jd`, so sunRiseSet used 65° latitude. */
export function usesPolarFallback(jd: number, lon: number, lat: number): boolean {
  if (Math.abs(lat) <= POLAR_FALLBACK_LATITUDE) return false;
  for (const rsmi of [sweph.constants.SE_CALC_RISE, sweph.constants.SE_CALC_SET]) {
    const res = sweph.rise_trans(jd - 1, sweph.constants.SE_SUN, '', sweph.constants.SEFLG_SWIEPH, rsmi, [lon, lat, 0], 0, 0);
    if (res.flag < 0 || !(res.data > 0)) return true;
  }
  return false;
}

export const POLAR_NOTE =
  `The Sun doesn't rise or set at this place on this date, so sunrise-based values (Vedic day, Hora, Gulika/Mandi, Ghatis, Ishta Kaal, Awasthas) use sunrise and sunset at ${POLAR_FALLBACK_LATITUDE}° latitude on the same longitude.`;
