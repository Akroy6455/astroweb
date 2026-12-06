import sweph from 'sweph';
import { drishtiVirupas, norm, SHADBALA_PLANETS } from './shadbala';
import type { PlanetName } from './shadbala';
import { sunRiseSet } from './sunrise';

// Bhava Bala (house strength), in virupas (shashtiamsas); 60 virupas = 1 rupa.
//
// Sources:
//   Raman = B.V. Raman, "Graha and Bhava Balas", ch. IX (arts. 124-134) and Example 59 (the book's
//           Standard Horoscope: 16 Oct 1918, 14:22:16 IST, 13°N 77°35'E), checked in
//           tests/bhavabala.test.ts. Bhava madhyas: art. 29 / Example 8.
//   BPHS  = Brihat Parashara Hora Shastra, tr. R. Santhanam, ch. 27 (Bhava bala, after the
//           Shadbala rules); sign rising types from ch. 4.
//
// The three parts both texts share (Raman's whole method):
//   1. Bhavadhipati bala: the Shadbala pinda of the lord of the sign the bhava madhya falls in.
//   2. Bhava digbala: by the type of sign the bhava madhya falls in (Raman's rule, art. 131).
//   3. Bhava drishti bala: the aspects of the seven planets on the bhava madhya (art. 132).
// Two more that BPHS ch. 27 adds and Raman's chapter leaves out, kept in their own columns:
//   4. Occupation: +60 for each of Jupiter and Mercury in the bhava, −60 for each of the Sun, Mars, Saturn.
//   5. Day/night: +15 for a bhava in a sign that rises with its head (seershodaya) in a day birth,
//      with its back (prishtodaya) in a night birth, or both ways (ubhayodaya) at twilight.
//
// Variants between the texts (Raman is followed in 1-3, as for Shadbala; see shadbala.ts):
//   - Digbala steps: Raman counts whole bhavas, 10 virupas per bhava. BPHS takes the arc in
//     degrees from the reference bhava madhya and divides by 3, so it varies continuously.
//   - Sign groups for digbala: Raman puts Cancer with the watery signs (strongest in the 4th);
//     BPHS (Santhanam) puts Cancer with Scorpio (strongest in the 7th).
//   - Drishti: Raman takes Jupiter's and Mercury's aspect in full instead of a quarter; BPHS
//     reads as a quarter for every planet plus Jupiter's and Mercury's full aspect on top.
//   - BPHS does not define twilight; here it is one ghati (24 minutes) either side of sunrise and sunset.

export type BirthPeriod = 'day' | 'night' | 'twilight';

const SIGN_LORD: PlanetName[] = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];

// Rising types (BPHS ch. 4): Gemini, Leo, Virgo, Libra, Scorpio, Aquarius rise with the head;
// Aries, Taurus, Cancer, Sagittarius, Capricorn with the back; Pisces both ways.
const SEERSHODAYA = [2, 4, 5, 6, 7, 10];
const PRISHTODAYA = [0, 1, 3, 8, 9];
const UBHAYODAYA = [11];

/** One ghati, in days: the twilight on either side of sunrise and sunset (see the note above). */
const TWILIGHT_DAYS = 24 / (24 * 60);

export const SIGN_TYPE_NAMES = ['Nara (human)', 'Jalachara (watery)', 'Chathushpada (quadruped)', 'Keeta (insect)'] as const;
export type SignType = typeof SIGN_TYPE_NAMES[number];

const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * Raman's sign type of a bhava madhya (arts. 127-130) and the bhava it is strongest in.
 * Human: Gemini, Virgo, Libra, Aquarius, first half of Sagittarius (strongest in the 1st).
 * Watery: Cancer, second half of Capricorn, Pisces (4th). Quadruped: Aries, Taurus, Leo, second
 * half of Sagittarius, first half of Capricorn (10th). Insect: Scorpio (7th).
 */
export function signType(longitude: number): { type: SignType; strongestIn: number } {
  const l = norm(longitude);
  const sign = Math.floor(l / 30);
  const firstHalf = l - sign * 30 < 15;
  if (sign === 7) return { type: 'Keeta (insect)', strongestIn: 7 };
  if (sign === 3 || sign === 11 || (sign === 9 && !firstHalf)) return { type: 'Jalachara (watery)', strongestIn: 4 };
  if ([0, 1, 4].includes(sign) || (sign === 9 && firstHalf) || (sign === 8 && !firstHalf)) return { type: 'Chathushpada (quadruped)', strongestIn: 10 };
  return { type: 'Nara (human)', strongestIn: 1 };
}

/**
 * Bhava digbala, Raman art. 131: subtract the bhava's number from 1 (Scorpio), 4 (quadruped),
 * 7 (human) or 10 (watery); past 6 take it from 12; × 10. In effect 60 minus 10 for each bhava
 * between this one and the one its sign type is strongest in.
 */
export function bhavaDigBala(house: number, madhya: number): number {
  const weakIn = { 1: 7, 4: 10, 10: 4, 7: 1 }[signType(madhya).strongestIn]!;
  let diff = mod(weakIn - house, 12);
  if (diff > 6) diff = 12 - diff;
  return diff * 10;
}

/**
 * Bhava madhyas 1-12 (Raman art. 29, Sripati's method): the Ascendant is the 1st, the MC the
 * 10th; each quadrant between them is divided in three equal arcs, and the 4th-9th are opposite
 * the 10th-3rd. (These are the house cusps of the Porphyry system.)
 */
export function bhavaMadhyas(asc: number, mc: number): number[] {
  const a = norm(asc), m = norm(mc);
  const q10to1 = norm(a - m) / 3;
  const q1to4 = norm(m + 180 - a) / 3;
  const first = [a, a + q1to4, a + 2 * q1to4, m + 180, 0, 0, a + 180, 0, 0, m, m + q10to1, m + 2 * q10to1].map(norm);
  first[4] = norm(first[10] + 180); first[5] = norm(first[11] + 180);
  first[7] = norm(first[1] + 180); first[8] = norm(first[2] + 180);
  return first;
}

/** Sandhi (start) of each bhava: the midpoint of the arc from the previous madhya to its own. */
export function bhavaSandhis(madhyas: number[]): number[] {
  return madhyas.map((m, i) => {
    const prev = madhyas[(i + 11) % 12];
    return norm(prev + norm(m - prev) / 2);
  });
}

type Position = { name: string; longitude: number };

/**
 * Drishti of each planet on a bhava madhya, signed, in virupas (Raman art. 132): drishti kendra =
 * madhya − planet, the BPHS ch. 26 curve with the special aspects of Mars, Jupiter and Saturn
 * (drishtiVirupas in shadbala.ts). Jupiter's and Mercury's are counted in full, the others' a
 * quarter; positive from benefics (Jupiter, Mercury, Venus, the waxing Moon), negative from malefics
 * (the Sun, Mars, Saturn, the waning Moon). Mercury counts as a full benefic here whatever its
 * company (Raman's footnote to Example 59).
 */
export function bhavaDrishti(madhya: number, positions: Position[]): Partial<Record<PlanetName, number>> {
  const sun = positions.find(p => p.name === 'Sun')?.longitude ?? 0;
  const moon = positions.find(p => p.name === 'Moon')?.longitude ?? 0;
  const moonWaxing = norm(moon - sun) < 180;
  const out: Partial<Record<PlanetName, number>> = {};
  for (const p of positions) {
    const name = p.name as PlanetName;
    if (!SHADBALA_PLANETS.includes(name)) continue;
    const v = drishtiVirupas(name, madhya - norm(p.longitude));
    if (name === 'Jupiter' || name === 'Mercury') out[name] = v;
    else {
      const benefic = name === 'Venus' || (name === 'Moon' && moonWaxing);
      out[name] = benefic ? v / 4 : -v / 4;
    }
  }
  return out;
}

/** One house's Bhava Bala, in virupas except the rupa totals. */
export interface HouseBhavaBala {
  house: number;
  /** Sidereal longitude of the bhava madhya. */
  madhya: number;
  signIndex: number;
  signType: SignType;
  lord: PlanetName;
  /** 1. Bhavadhipati bala: the lord's Shadbala pinda. */
  lordBala: number;
  /** 2. Bhava digbala (Raman). */
  digBala: number;
  /** 3. Bhava drishti bala, the sum of drishtiByPlanet. */
  drishtiBala: number;
  drishtiByPlanet: Partial<Record<PlanetName, number>>;
  /** Raman's Bhava Bala: parts 1-3. */
  ramanTotal: number;
  /** 4. BPHS: +60 per Jupiter/Mercury in the bhava, −60 per Sun/Mars/Saturn. */
  occupationBala: number;
  occupants: string[];
  /** 5. BPHS: +15 when the sign's rising type matches the time of birth. */
  dayNightBala: number;
  /** Parts 1-5. */
  total: number;
  totalRupas: number;
  ramanTotalRupas: number;
  /** 1 = strongest, by total (BPHS adjustments included). */
  rank: number;
  /** 1 = strongest, by Raman's three-part total. */
  ramanRank: number;
}

export interface BhavaBalaResult {
  period: BirthPeriod;
  houses: HouseBhavaBala[];
}

export interface BhavaBalaInput {
  /** Sidereal Ascendant (1st bhava madhya). */
  asc: number;
  /** Sidereal MC (10th bhava madhya). */
  mc: number;
  /** Sidereal positions; the seven planets aspect and occupy, Rahu and Ketu are ignored. */
  positions: Position[];
  /** Shadbala pinda of each planet in virupas (Shadbala's totalViras). */
  shadbalaViras: Partial<Record<PlanetName, number>>;
  /** Day, night or twilight birth, for the BPHS day/night part. */
  period: BirthPeriod;
  /** Bhava madhyas 1-12, if given (e.g. a book's table); otherwise from asc and mc. */
  madhyas?: number[];
}

const r2 = (x: number) => +x.toFixed(2);

function rankBy(values: number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v || a.i - b.i);
  const ranks = new Array<number>(values.length);
  order.forEach((o, k) => { ranks[o.i] = k + 1; });
  return ranks;
}

export function calculateBhavaBala(input: BhavaBalaInput): BhavaBalaResult {
  const madhyas = input.madhyas ?? bhavaMadhyas(input.asc, input.mc);
  const sandhis = bhavaSandhis(madhyas);
  const occupantsOf = (i: number) => input.positions.filter(p => {
    if (!SHADBALA_PLANETS.includes(p.name as PlanetName)) return false;
    const start = sandhis[i], end = sandhis[(i + 1) % 12];
    return norm(p.longitude - start) < norm(end - start);
  }).map(p => p.name);

  const rows = madhyas.map((madhya, i) => {
    const house = i + 1;
    const signIndex = Math.floor(norm(madhya) / 30);
    const lord = SIGN_LORD[signIndex];
    const lordBala = input.shadbalaViras[lord] ?? 0;
    const digBala = bhavaDigBala(house, madhya);
    const drishtiByPlanet = bhavaDrishti(madhya, input.positions);
    const drishtiBala = Object.values(drishtiByPlanet).reduce((s, v) => s + (v ?? 0), 0);
    const occupants = occupantsOf(i);
    const occupationBala = occupants.reduce((s, n) => s + (n === 'Jupiter' || n === 'Mercury' ? 60 : ['Sun', 'Mars', 'Saturn'].includes(n) ? -60 : 0), 0);
    const risesRight = input.period === 'day' ? SEERSHODAYA : input.period === 'night' ? PRISHTODAYA : UBHAYODAYA;
    const dayNightBala = risesRight.includes(signIndex) ? 15 : 0;
    const ramanTotal = lordBala + digBala + drishtiBala;
    const total = ramanTotal + occupationBala + dayNightBala;
    const rounded: Partial<Record<PlanetName, number>> = {};
    for (const [k, v] of Object.entries(drishtiByPlanet)) rounded[k as PlanetName] = r2(v!);
    return {
      house, madhya: r2(madhya), signIndex, signType: signType(madhya).type, lord,
      lordBala: r2(lordBala), digBala, drishtiBala: r2(drishtiBala), drishtiByPlanet: rounded,
      ramanTotal: r2(ramanTotal), occupationBala, occupants, dayNightBala,
      total: r2(total), totalRupas: r2(total / 60), ramanTotalRupas: r2(ramanTotal / 60),
      rank: 0, ramanRank: 0,
    };
  });
  const ranks = rankBy(rows.map(r => r.total));
  const ramanRanks = rankBy(rows.map(r => r.ramanTotal));
  rows.forEach((r, i) => { r.rank = ranks[i]; r.ramanRank = ramanRanks[i]; });
  return { period: input.period, houses: rows };
}

/**
 * Day, night or twilight at `jd` (UT) for the BPHS day/night part: twilight within one ghati
 * (24 minutes) of a sunrise or sunset, day between sunrise and sunset, night otherwise.
 */
export function birthPeriod(jd: number, lat: number, lon: number): BirthPeriod {
  const geopos = [lon, lat, 0];
  const events: { t: number; rise: boolean }[] = [];
  for (const [rsmi, rise] of [[sweph.constants.SE_CALC_RISE, true], [sweph.constants.SE_CALC_SET, false]] as const) {
    let t = jd - 1.2;
    for (let k = 0; k < 3; k++) {
      t = sunRiseSet(t, rsmi, geopos);
      events.push({ t, rise });
      t += 0.1;
    }
  }
  events.sort((a, b) => a.t - b.t);
  if (events.some(e => Math.abs(e.t - jd) <= TWILIGHT_DAYS)) return 'twilight';
  const last = events.filter(e => e.t <= jd).pop();
  return last?.rise ? 'day' : 'night';
}
