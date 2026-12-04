import sweph from 'sweph';
import { sunRiseSet } from './sunrise';

// Shadbala (six-fold planetary strength), in shashtiamsas (virupas); 60 virupas = 1 rupa.
//
// Sources cited below:
//   BPHS  = Brihat Parashara Hora Shastra, tr. R. Santhanam, vol. 1:
//           ch. 3 (exaltation, moolatrikona, friendships), ch. 6 (vargas),
//           ch. 26 (graha drishti), ch. 27 (shadbala), ch. 28 (Ishta/Kashta phala).
//   Raman = B.V. Raman, "Graha and Bhava Balas", including its worked example
//           (born 16 Oct 1918, 14:22:16 IST, 13°N 77°35'E), which tests/shadbala.test.ts checks.
// Where BPHS and Raman differ, this follows Raman (the site's default ayanamsha is his) and says so.

export type PlanetName = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn';

export const SHADBALA_PLANETS: readonly PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

// Deep debilitation points (180° from deep exaltation), BPHS ch. 3: Sun 10° Ar, Moon 3° Ta,
// Mars 28° Cp, Mercury 15° Vi, Jupiter 5° Cn, Venus 27° Pi, Saturn 20° Li.
const DEBILITATION: Record<PlanetName, number> = {
  Sun: 190, Moon: 213, Mars: 118, Mercury: 345, Jupiter: 275, Venus: 177, Saturn: 20,
};

// Moolatrikona signs (BPHS ch. 3). Saptavargaja bala scores the whole sign, as V.P. Jain's worked
// example does (the Sun at 26° Leo and Mercury at 21° Virgo get 45), not the degree portions of ch. 3.
const MOOLATRIKONA_SIGN: Record<PlanetName, number> = {
  Sun: 4, Moon: 1, Mars: 0, Mercury: 5, Jupiter: 8, Venus: 6, Saturn: 10,
};

// Naisargika bala, BPHS ch. 27: 60/7 virupas apart, Saturn 1/7 of a rupa up to the Sun 7/7.
const NAISARGIKA: Record<PlanetName, number> = {
  Sun: 60, Moon: 60 * 6 / 7, Venus: 60 * 5 / 7, Jupiter: 60 * 4 / 7, Mercury: 60 * 3 / 7, Mars: 60 * 2 / 7, Saturn: 60 / 7,
};

// Minimum shadbala in rupas, BPHS ch. 27: Sun 390, Moon 360, Mars 300, Mercury 420, Jupiter 390,
// Venus 330, Saturn 300 shashtiamsas.
const REQUIRED_RUPAS: Record<PlanetName, number> = {
  Sun: 6.5, Moon: 6.0, Mars: 5.0, Mercury: 7.0, Jupiter: 6.5, Venus: 5.5, Saturn: 5.0,
};

// Planetary disc diameters (bimba) used for Yuddha bala, BPHS ch. 27 / Raman (Kala bala, Yuddha).
const DISC_DIAMETER: Partial<Record<PlanetName, number>> = {
  Mars: 9.4, Mercury: 6.6, Jupiter: 190.4, Venus: 16.6, Saturn: 158.0,
};

const RULER: Record<number, PlanetName> = {
  0: 'Mars', 1: 'Venus', 2: 'Mercury', 3: 'Moon', 4: 'Sun', 5: 'Mercury',
  6: 'Venus', 7: 'Mars', 8: 'Jupiter', 9: 'Saturn', 10: 'Saturn', 11: 'Jupiter',
};

// Natural friendships, BPHS ch. 3 (anyone not listed is neutral).
const NATURAL_FRIENDS: Record<PlanetName, PlanetName[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
};

const NATURAL_ENEMIES: Record<PlanetName, PlanetName[]> = {
  Sun: ['Venus', 'Saturn'],
  Moon: [],
  Mars: ['Mercury'],
  Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'],
  Venus: ['Sun', 'Moon'],
  Saturn: ['Sun', 'Moon', 'Mars'],
};

// Saptavargaja points, Raman (Sthana bala): moolatrikona 45, own 30, great friend 22.5, friend 15,
// neutral 7.5, enemy 3.75, great enemy 1.875. (BPHS ch. 27 gives 45/30/20/15/10/4/2.)
const SAPTAVARGAJA_BY_RELATION: Record<number, number> = { 2: 22.5, 1: 15, 0: 7.5, [-1]: 3.75, [-2]: 1.875 };

const WEEKDAY_LORDS: PlanetName[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
// Hora lords follow the planets' order of speed, slowest first: each hour's lord is the next one.
const HORA_ORDER: PlanetName[] = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon'];
// Weekdays from Tuesday, the order the year and month lord formulas count in.
const WEEKDAYS_FROM_TUESDAY: PlanetName[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Sun', 'Moon'];

export function norm(a: number) { return ((a % 360) + 360) % 360; }
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Angular distance 0..180. */
const arc = (a: number, b: number) => { const d = norm(a - b); return d > 180 ? 360 - d : d; };

/**
 * Sputa drishti of `aspecting` on a point `dk` degrees ahead of it (aspected − aspecting), in virupas.
 * Base curve: BPHS ch. 26. Special aspects, Raman (Drik bala): add 15 for Mars at 90-120° and
 * 210-240°, 30 for Jupiter at 120-150° and 240-270°, 45 for Saturn at 60-90° and 270-300°.
 * Capped at 60 (full drishti, BPHS ch. 26): Raman's Saturn rule would otherwise reach 90 at 60-90°.
 */
export function drishtiVirupas(aspecting: PlanetName, dk: number): number {
  const a = norm(dk);
  let v = 0;
  if (a >= 30 && a < 60) v = (a - 30) / 2;
  else if (a >= 60 && a < 90) v = a - 60 + 15;
  else if (a >= 90 && a < 120) v = (120 - a) / 2 + 30;
  else if (a >= 120 && a < 150) v = 150 - a;
  else if (a >= 150 && a < 180) v = (a - 150) * 2;
  else if (a >= 180 && a < 300) v = (300 - a) / 2;

  if (aspecting === 'Mars' && ((a >= 90 && a < 120) || (a >= 210 && a < 240))) v += 15;
  else if (aspecting === 'Jupiter' && ((a >= 120 && a < 150) || (a >= 240 && a < 270))) v += 30;
  else if (aspecting === 'Saturn' && ((a >= 60 && a < 90) || (a >= 270 && a < 300))) v += 45;
  return Math.min(60, v);
}

// Kranti (declination) of an ecliptic point by bhuja in 15° steps, in arc-minutes (obliquity 24°):
// the table Raman uses for Ayana bala.
const KRANTI_BHUJA = [0, 15, 30, 45, 60, 75, 90];
const KRANTI_MINUTES = [0, 362, 703, 1002, 1238, 1388, 1440];

/** Declination in degrees of the ecliptic point at tropical longitude `sayana`, from the kranti table (linear between rows). */
export function krantiFromTable(sayana: number): number {
  const l = norm(sayana);
  const bhuja = l <= 90 ? l : l <= 180 ? 180 - l : l <= 270 ? l - 180 : 360 - l;
  const i = Math.min(5, Math.floor(bhuja / 15));
  const minutes = KRANTI_MINUTES[i] + (KRANTI_MINUTES[i + 1] - KRANTI_MINUTES[i]) * (bhuja - KRANTI_BHUJA[i]) / 15;
  return (l < 180 ? 1 : -1) * minutes / 60; // north for 0-180° sayana
}

/**
 * Mean longitudes (tropical, mean equinox of date) from the mean elements in Meeus,
 * "Astronomical Algorithms", ch. 31, table 31.A. For Mercury and Venus these are their
 * heliocentric mean longitudes (the seeghrochcha of Cheshta bala); `Sun` is the mean Sun.
 */
export function meanLongitudesTropical(jd: number): Record<'Sun' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn', number> {
  const T = (jd - 2451545.0) / 36525;
  return {
    Sun: norm(280.46646 + 36000.76983 * T + 0.0003032 * T * T),
    Mercury: norm(252.250906 + 149474.0722491 * T + 0.0003035 * T * T),
    Venus: norm(181.979801 + 58519.2130302 * T + 0.00031014 * T * T),
    Mars: norm(355.433 + 19141.6964471 * T + 0.00031052 * T * T),
    Jupiter: norm(34.351519 + 3036.3027748 * T + 0.0002233 * T * T),
    Saturn: norm(50.077444 + 1223.5110686 * T + 0.00051908 * T * T),
  };
}

/**
 * Cheshta bala of Mars to Saturn, BPHS ch. 27 / Raman (Cheshta bala):
 * cheshta kendra = seeghrochcha − (mean longitude + true longitude) / 2, taken as 0-180°, ÷ 3.
 * For Mars, Jupiter and Saturn the seeghrochcha is the mean Sun and the mean longitude is the
 * planet's; for Mercury and Venus the seeghrochcha is the planet's (heliocentric) mean longitude
 * and their mean longitude is the mean Sun's. A retrograde planet is near 180° and gets close to 60.
 */
export function cheshtaBala(name: Exclude<PlanetName, 'Sun' | 'Moon'>, trueSidereal: number, jd: number, ayanamsa: number): number {
  const mean = meanLongitudesTropical(jd);
  const meanSun = norm(mean.Sun - ayanamsa);
  const meanPlanet = norm(mean[name] - ayanamsa);
  const inner = name === 'Mercury' || name === 'Venus';
  const seeghrochcha = inner ? meanPlanet : meanSun;
  const madhya = inner ? meanSun : meanPlanet;
  // Average of the mean and true longitudes along the shorter arc between them
  let half = norm(trueSidereal - madhya);
  if (half > 180) half -= 360;
  const average = norm(madhya + half / 2);
  return arc(seeghrochcha, average) / 3;
}

// Days counted for the year and month lords. Raman's table gives 174 for the end of 1951, so
// 1 Jan 1952 is day 175; counting civil days from there gives his result for any date (the
// earlier code counted 365 days for every year before 1951 and broke on negative counts).
const DAY_NUMBER_1952_01_01 = 2434013; // floor(JD + 0.5) of 1 Jan 1952
const ramanAhargana = (dayNumber: number) => dayNumber - DAY_NUMBER_1952_01_01 + 175;

/** Lord of the 360-day year and of the 30-day month in force on a civil day (Raman, Kala bala: Abda and Masa bala). */
export function abdaMasaLords(dayNumber: number): { abda: PlanetName; masa: PlanetName } {
  const a = ramanAhargana(dayNumber);
  return {
    abda: WEEKDAYS_FROM_TUESDAY[mod(Math.floor(a / 360) * 3 + 1, 7)],
    masa: WEEKDAYS_FROM_TUESDAY[mod(Math.floor(a / 30) * 2 + 1, 7)],
  };
}

/** Weekday (0 = Sunday) of a civil day number floor(JD + 0.5). */
const weekdayOf = (dayNumber: number) => mod(dayNumber + 1, 7);

/** Sidereal longitude; latitude (ecliptic, degrees) decides who wins a planetary war. */
type Position = { name: string; longitude: number; latitude?: number; speed?: number };

export interface ShadbalaOptions {
  /** Sidereal MC (10th bhava madhya). Without it the 4th/10th points fall back to Asc + 90°/270°. */
  mc?: number;
  /** Ayanamsa in degrees, to turn the sidereal longitudes back into sayana ones for Ayana bala and Cheshta bala. */
  ayanamsa?: number;
}

/** Kala bala parts, in virupas ("nathonathaBala" keeps the field name the UI and API already use). */
export interface KalaBreakdown {
  nathonathaBala: number; pakshaBala: number; tribhagaBala: number; varaBala: number; horaBala: number;
  masaBala: number; abdaBala: number; ayanaBala: number; yuddhaBala: number;
}

/** One planet's Shadbala, in virupas except totalRupas and requiredRupas. */
export interface PlanetShadbala {
  uchchaBala: number; saptavargajaBala: number; ojayugmaBala: number; kendradiBala: number; drekkanaBala: number;
  sthanaBala: number; digBala: number; kalaBala: number; kalaBreakdown: KalaBreakdown; chestaBala: number;
  naisargikaBala: number; drikBala: number; totalViras: number; totalRupas: number; requiredRupas: number;
  ishtaPhala: number; kashtaPhala: number;
}

export function calculateShadbala(positions: Position[], lagna: { longitude: number; [key: string]: unknown } | null | undefined, jd: number, lat: number, lon: number, options: ShadbalaOptions = {}): Record<string, PlanetShadbala> {
  const result: Record<string, PlanetShadbala> = {};
  const planets = positions.filter(p => (SHADBALA_PLANETS as readonly string[]).includes(p.name));
  const longOf = (n: string) => positions.find(p => p.name === n)?.longitude;

  const sunLong = longOf('Sun') ?? 0;
  const moonLong = longOf('Moon') ?? 0;
  const ascLong = lagna?.longitude || 0;
  const mc = options.mc ?? norm(ascLong + 270);
  const ic = norm(mc + 180);
  const ayanamsa = options.ayanamsa ?? norm(sweph.calc_ut(jd, sweph.constants.SE_SUN, sweph.constants.SEFLG_SWIEPH).data[0] - sunLong);

  // --- Benefic / malefic, used by Paksha bala and Drik bala (BPHS ch. 3): Jupiter and Venus are
  // benefic; the Sun, Mars, Saturn, Rahu and Ketu malefic; the Moon benefic while waxing (Shukla
  // paksha) and malefic while waning. Mercury takes the nature of the planets in its sign: benefic
  // alone or with more benefics, malefic with more malefics, and on a tie the nearest one decides
  // (Raman, "Hindu Predictive Astrology"; V.P. Jain, "Shadbala and Bhavabala"). Both worked
  // examples depend on this: Mercury with the Sun alone is malefic (Raman), Mercury with Jupiter
  // and Saturn, Jupiter nearer, is benefic (Jain).
  const moonWaxing = norm(moonLong - sunLong) < 180;
  const signOf = (l: number) => Math.floor(norm(l) / 30);
  const naturalBenefic = (n: string) => n === 'Jupiter' || n === 'Venus' || (n === 'Moon' && moonWaxing);
  const naturalMalefic = (n: string) => ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'].includes(n) || (n === 'Moon' && !moonWaxing);
  const mercury = longOf('Mercury');
  let mercuryMalefic = false;
  if (mercury !== undefined) {
    const company = positions.filter(p => p.name !== 'Mercury' && signOf(p.longitude) === signOf(mercury)
      && (naturalBenefic(p.name) || naturalMalefic(p.name)));
    const benefics = company.filter(p => naturalBenefic(p.name)).length;
    const malefics = company.length - benefics;
    if (malefics !== benefics) mercuryMalefic = malefics > benefics;
    else if (company.length > 0) {
      const nearest = company.reduce((a, b) => arc(a.longitude, mercury) <= arc(b.longitude, mercury) ? a : b);
      mercuryMalefic = naturalMalefic(nearest.name);
    }
  }
  const isBenefic = (n: PlanetName) => n === 'Mercury' ? !mercuryMalefic : naturalBenefic(n);

  // --- Vargas for Saptavargaja bala (BPHS ch. 6): D1, D2, D3, D7, D9, D12, D30.
  const vargas: Record<string, Record<string, number>> = {};
  for (const pos of planets) {
    const l = norm(pos.longitude);
    const sign = Math.floor(l / 30);
    const deg = l - sign * 30;
    const odd = sign % 2 === 0; // Aries (0) is odd
    const d2 = odd ? (deg < 15 ? 4 : 3) : (deg < 15 ? 3 : 4); // Sun's hora (Leo) or Moon's (Cancer)
    const d3 = (sign + Math.floor(deg / 10) * 4) % 12;
    const d7 = (sign + (odd ? 0 : 6) + Math.floor(deg / (30 / 7))) % 12;
    const d9 = Math.floor(l / (30 / 9)) % 12;
    const d12 = (sign + Math.floor(deg / 2.5)) % 12;
    let d30: number;
    if (odd) d30 = deg < 5 ? 0 : deg < 10 ? 10 : deg < 18 ? 8 : deg < 25 ? 2 : 6;
    else d30 = deg < 5 ? 1 : deg < 12 ? 5 : deg < 20 ? 11 : deg < 25 ? 9 : 7;
    vargas[pos.name] = { d1: sign, d2, d3, d7, d9, d12, d30 };
  }

  // Temporary friendship (BPHS ch. 3): planets in the 2nd, 3rd, 4th, 10th, 11th or 12th from it.
  const tatkalika = (a: PlanetName, b: PlanetName) => {
    const dist = mod(vargas[b].d1 - vargas[a].d1, 12) + 1;
    return [2, 3, 4, 10, 11, 12].includes(dist) ? 1 : -1;
  };

  // --- Sunrise, sunset and the Vedic day
  const geopos: [number, number, number] = [lon, lat, 0];
  const s1 = sunRiseSet(jd - 1.5, sweph.constants.SE_CALC_RISE, geopos);
  const s2 = sunRiseSet(s1 + 0.1, sweph.constants.SE_CALC_RISE, geopos);
  const sunrise = (s2 < jd) ? s2 : s1;
  const nextSunrise = (s2 < jd) ? sunRiseSet(s2 + 0.1, sweph.constants.SE_CALC_RISE, geopos) : s2;
  const ss1 = sunRiseSet(sunrise, sweph.constants.SE_CALC_SET, geopos);
  const sunset = (ss1 > sunrise && ss1 < nextSunrise) ? ss1 : sunRiseSet(sunrise + 0.5, sweph.constants.SE_CALC_SET, geopos);

  // The Vedic day runs from sunrise to sunrise: its civil date is the local date of the sunrise.
  const vedicDayNumber = Math.floor(sunrise + lon / 360 + 0.5);
  const vedicWeekday = weekdayOf(vedicDayNumber);
  const varaLord = WEEKDAY_LORDS[vedicWeekday];

  // Hora lord (Raman, Hora bala): hours of 60 minutes from sunrise, the first ruled by the day's lord.
  const hoursSinceSunrise = Math.max(0, (jd - sunrise) * 24);
  const horaLord = HORA_ORDER[(HORA_ORDER.indexOf(varaLord) + Math.floor(hoursSinceSunrise)) % 7];

  const { abda: abdaLord, masa: masaLord } = abdaMasaLords(vedicDayNumber);

  // Nathonnata (BPHS ch. 27): the time from (apparent) midnight in ghatis, doubled, is the day
  // strength of the Sun, Jupiter and Venus; 60 minus it is the night strength of the Moon, Mars and Saturn.
  const hoursFromMidnight = hoursFromApparentMidnight(jd, lon, lat);
  const divaBala = Math.min(60, Math.max(0, hoursFromMidnight * 2.5 * 2)); // 1 hour = 2.5 ghatis

  // Paksha (BPHS ch. 27 / Raman): (Moon − Sun) taken as 0-180°, ÷ 3, for benefics; 60 minus it for malefics.
  const pakshaBenefic = arc(moonLong, sunLong) / 3;

  // ---- First pass: everything except Yuddha bala, which needs the others.
  type Partial = Record<string, number>;
  const parts: Record<string, Partial> = {};
  for (const pos of planets) {
    const name = pos.name as PlanetName;
    const long = norm(pos.longitude);
    const v = vargas[name];

    // I. STHANA BALA
    // Uchcha (BPHS ch. 27): distance from the debilitation point (0-180°) ÷ 3.
    const uchchaBala = arc(long, DEBILITATION[name]) / 3;

    // Saptavargaja (BPHS ch. 27, points per Raman), by the compound (natural + temporary) friendship
    // with the varga's lord. Moolatrikona counts only in the rasi chart (Raman).
    let saptavargajaBala = 0;
    for (const [vName, vSign] of Object.entries(v)) {
      const ruler = RULER[vSign];
      if (vName === 'd1' && vSign === MOOLATRIKONA_SIGN[name]) saptavargajaBala += 45;
      else if (ruler === name) saptavargajaBala += 30;
      else {
        const natural = NATURAL_FRIENDS[name].includes(ruler) ? 1 : NATURAL_ENEMIES[name].includes(ruler) ? -1 : 0;
        saptavargajaBala += SAPTAVARGAJA_BY_RELATION[natural + tatkalika(name, ruler)];
      }
    }

    // Ojayugma (BPHS ch. 27): Moon and Venus 15 each in an even rasi and an even navamsa; the others in odd.
    const oddRasi = v.d1 % 2 === 0;
    const oddNavamsa = v.d9 % 2 === 0;
    const wantsOdd = name !== 'Moon' && name !== 'Venus';
    const ojayugmaBala = (oddRasi === wantsOdd ? 15 : 0) + (oddNavamsa === wantsOdd ? 15 : 0);

    // Kendradi (BPHS ch. 27): kendra 60, panaphara 30, apoklima 15.
    const house = mod(v.d1 - signOf(ascLong), 12) + 1;
    const kendradiBala = [1, 4, 7, 10].includes(house) ? 60 : [2, 5, 8, 11].includes(house) ? 30 : 15;

    // Drekkana (BPHS ch. 27): male planets (Sun, Mars, Jupiter) in the first decanate, neuters
    // (Mercury, Saturn) in the second, females (Moon, Venus) in the third: 15.
    const dec = Math.floor((long % 30) / 10);
    const drekkanaBala = (dec === 0 && ['Sun', 'Mars', 'Jupiter'].includes(name))
      || (dec === 1 && ['Mercury', 'Saturn'].includes(name))
      || (dec === 2 && ['Moon', 'Venus'].includes(name)) ? 15 : 0;

    const sthanaBala = uchchaBala + saptavargajaBala + ojayugmaBala + kendradiBala + drekkanaBala;

    // II. DIG BALA (BPHS ch. 27): distance (0-180°) from the bhava madhya where the planet has no
    // directional strength, ÷ 3. Sun, Mars: 4th (IC); Moon, Venus: 10th (MC); Mercury, Jupiter: 7th;
    // Saturn: 1st. Raman takes the 10th and 4th madhyas as the MC and IC, not Asc + 270°/90°.
    const zeroPoint = { Sun: ic, Mars: ic, Moon: mc, Venus: mc, Mercury: norm(ascLong + 180), Jupiter: norm(ascLong + 180), Saturn: ascLong }[name];
    const digBala = arc(long, zeroPoint) / 3;

    // III. KALA BALA
    const nathonnataBala = name === 'Mercury' ? 60 : ['Sun', 'Jupiter', 'Venus'].includes(name) ? divaBala : 60 - divaBala;

    // Paksha (BPHS ch. 27): the Moon's light, the benefic share for benefics and the rest for malefics.
    // The Moon's is counted once here and once more as its Cheshta bala (below).
    const pakshaBala = name === 'Moon' ? pakshaBenefic : isBenefic(name) ? pakshaBenefic : 60 - pakshaBenefic;

    // Tribhaga (BPHS ch. 27): day thirds Mercury, Sun, Saturn; night thirds Moon, Venus, Mars; Jupiter always 60.
    let tribhagaBala = 0;
    if (name === 'Jupiter') tribhagaBala = 60;
    else if (jd < sunset) {
      const part = Math.min(2, Math.floor(3 * (jd - sunrise) / (sunset - sunrise)));
      if (['Mercury', 'Sun', 'Saturn'][part] === name) tribhagaBala = 60;
    } else {
      const part = Math.min(2, Math.floor(3 * (jd - sunset) / (nextSunrise - sunset)));
      if (['Moon', 'Venus', 'Mars'][part] === name) tribhagaBala = 60;
    }

    // Abda 15, Masa 30, Vara 45, Hora 60 for the lord of the year, month, day and hour (BPHS ch. 27).
    const abdaBala = abdaLord === name ? 15 : 0;
    const masaBala = masaLord === name ? 30 : 0;
    const varaBala = varaLord === name ? 45 : 0;
    const horaBala = horaLord === name ? 60 : 0;

    // Ayana (BPHS ch. 27 / Raman): (24° ± kranti) × 60/48 from the sayana longitude. North kranti
    // adds for the Sun, Mars, Jupiter and Venus, south kranti for the Moon and Saturn; Mercury adds
    // either. The Sun's is counted once here and once more as its Cheshta bala (below).
    const kranti = krantiFromTable(long + ayanamsa);
    const signed = name === 'Mercury' ? Math.abs(kranti) : (name === 'Moon' || name === 'Saturn') ? -kranti : kranti;
    const ayanaBala = (24 + signed) * 1.25;

    // IV. CHESHTA BALA (BPHS ch. 27): the Sun's Cheshta bala is its Ayana bala and the Moon's is its
    // Paksha bala. Raman's and Jain's tables print them doubled inside Kala bala with Cheshta 0
    // (Raman's example: Sun Ayana 38.12 = 2 × 19.06, Moon Paksha 86.92 = 2 × 43.46); here the second
    // copy is shown as Cheshta bala, so the Shadbala totals are the same as the books'.
    const chestaBala = name === 'Sun' ? ayanaBala : name === 'Moon' ? pakshaBala : cheshtaBala(name, long, jd, ayanamsa);

    // VI. DRIK BALA (Raman, Drik bala): a quarter of the drishti from benefics minus a quarter of the
    // drishti from malefics. (The full Mercury and Jupiter drishti is a Bhava bala rule, not this one.)
    let drikBala = 0;
    for (const other of planets) {
      if (other.name === name) continue;
      const aspecting = other.name as PlanetName;
      const d = drishtiVirupas(aspecting, long - norm(other.longitude)) / 4;
      drikBala += isBenefic(aspecting) ? d : -d;
    }

    parts[name] = {
      uchchaBala, saptavargajaBala, ojayugmaBala, kendradiBala, drekkanaBala, sthanaBala, digBala,
      nathonnataBala, pakshaBala, tribhagaBala, abdaBala, masaBala, varaBala, horaBala, ayanaBala,
      chestaBala, naisargikaBala: NAISARGIKA[name], drikBala,
    };
  }

  // ---- Yuddha bala (BPHS ch. 27 / Raman): two of Mars, Mercury, Jupiter, Venus and Saturn within
  // 1° are at war. Add each one's Sthana bala, Dig bala and Kala bala up to Hora bala; the difference
  // of the two sums divided by the difference of their disc diameters is added to the winner and
  // taken from the loser. The winner is the planet further north in ecliptic latitude (Surya
  // Siddhanta ch. 7, graha yuti); Jain's example (Jupiter north of Mercury, Jupiter +0.80) agrees.
  // Without latitudes the larger sum wins.
  const yuddha: Record<string, number> = {};
  const warriors = planets.filter(p => DISC_DIAMETER[p.name as PlanetName] !== undefined);
  const uptoHora = (p: Partial) => p.sthanaBala + p.digBala + p.nathonnataBala + p.pakshaBala + p.tribhagaBala + p.abdaBala + p.masaBala + p.varaBala + p.horaBala;
  for (let i = 0; i < warriors.length; i++) {
    for (let j = i + 1; j < warriors.length; j++) {
      const a = warriors[i].name as PlanetName, b = warriors[j].name as PlanetName;
      if (arc(warriors[i].longitude, warriors[j].longitude) >= 1) continue;
      const diameterDiff = Math.abs(DISC_DIAMETER[a]! - DISC_DIAMETER[b]!);
      const sa = uptoHora(parts[a]), sb = uptoHora(parts[b]);
      const bala = Math.abs(sa - sb) / diameterDiff;
      const la = warriors[i].latitude, lb = warriors[j].latitude;
      const aWins = la !== undefined && lb !== undefined && la !== lb ? la > lb : sa >= sb;
      const [winner, loser] = aWins ? [a, b] : [b, a];
      yuddha[winner] = (yuddha[winner] ?? 0) + bala;
      yuddha[loser] = (yuddha[loser] ?? 0) - bala;
    }
  }

  const r2 = (x: number) => +x.toFixed(2);
  for (const pos of planets) {
    const name = pos.name as PlanetName;
    const p = parts[name];
    const yuddhaBala = yuddha[name] ?? 0;
    const kalaBala = p.nathonnataBala + p.pakshaBala + p.tribhagaBala + p.abdaBala + p.masaBala + p.varaBala + p.horaBala + p.ayanaBala + yuddhaBala;
    const totalViras = p.sthanaBala + p.digBala + kalaBala + p.chestaBala + p.naisargikaBala + p.drikBala;

    // Ishta and Kashta phala (BPHS ch. 28): √(Uchcha × Cheshta) and √((60 − Uchcha)(60 − Cheshta)).
    const ishtaPhala = Math.sqrt(p.uchchaBala * p.chestaBala);
    const kashtaPhala = Math.sqrt(Math.max(0, 60 - p.uchchaBala) * Math.max(0, 60 - p.chestaBala));

    result[name] = {
      uchchaBala: r2(p.uchchaBala),
      saptavargajaBala: r2(p.saptavargajaBala),
      ojayugmaBala: r2(p.ojayugmaBala),
      kendradiBala: r2(p.kendradiBala),
      drekkanaBala: r2(p.drekkanaBala),
      sthanaBala: r2(p.sthanaBala),
      digBala: r2(p.digBala),
      kalaBala: r2(kalaBala),
      kalaBreakdown: {
        nathonathaBala: r2(p.nathonnataBala),
        pakshaBala: r2(p.pakshaBala),
        tribhagaBala: r2(p.tribhagaBala),
        varaBala: p.varaBala,
        horaBala: p.horaBala,
        masaBala: p.masaBala,
        abdaBala: p.abdaBala,
        ayanaBala: r2(p.ayanaBala),
        yuddhaBala: r2(yuddhaBala),
      },
      chestaBala: r2(p.chestaBala),
      naisargikaBala: r2(p.naisargikaBala),
      drikBala: r2(p.drikBala),
      totalViras: r2(totalViras),
      totalRupas: r2(totalViras / 60),
      requiredRupas: REQUIRED_RUPAS[name],
      ishtaPhala: r2(ishtaPhala),
      kashtaPhala: r2(kashtaPhala),
    };
  }

  return result;
}

/**
 * Hours (0-12) between `jd` and the nearer apparent (true solar) midnight, from the Sun's lower
 * meridian transit. Falls back to local mean time if Swiss Ephemeris finds no transit.
 */
function hoursFromApparentMidnight(jd: number, lon: number, lat: number): number {
  const transits: number[] = [];
  let t = jd - 1.5;
  for (let k = 0; k < 3; k++) {
    const res = sweph.rise_trans(t, sweph.constants.SE_SUN, '', sweph.constants.SEFLG_SWIEPH, sweph.constants.SE_CALC_ITRANSIT, [lon, lat, 0], 0, 0);
    if (res.flag < 0 || !(res.data > 0)) break;
    transits.push(res.data);
    t = res.data + 0.5;
  }
  const before = transits.filter(x => x <= jd).pop();
  const after = transits.find(x => x > jd);
  if (before !== undefined && after !== undefined) return Math.min(jd - before, after - jd) * 24;
  const lmtHour = mod((jd + 0.5 + lon / 360) * 24, 24);
  return lmtHour <= 12 ? lmtHour : 24 - lmtHour;
}
