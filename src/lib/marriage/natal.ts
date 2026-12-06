// The birth-chart side of marriage timing: the planets, signs and exact degrees
// that the classical timing rules watch. Pure functions, safe in the browser.
import { computeSahamas, isDayBirth } from '../sahamas';
import { isAspecting } from '../aspects';
import { cite } from './sources';

export type Sex = 'male' | 'female';
export const SEVEN = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const;
export const NINE = [...SEVEN, 'Rahu', 'Ketu'] as const;
export const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const SIGN_LORD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const EXALT: Record<string, number> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const OWN: Record<string, number[]> = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };
const MOOLA: Record<string, number> = { Sun: 4, Moon: 1, Mars: 0, Mercury: 5, Jupiter: 8, Venus: 6, Saturn: 10 };
const FRIENDS: Record<string, string[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'], Moon: ['Sun', 'Mercury'], Mars: ['Sun', 'Moon', 'Jupiter'], Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'], Venus: ['Mercury', 'Saturn'], Saturn: ['Mercury', 'Venus'],
};
/** Vimshottari order and years, for nakshatra and KP sub lords. */
export const VIM_LORDS = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
const VIM_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
const BENEFIC_SIGN_LORDS = ['Jupiter', 'Venus', 'Mercury', 'Moon'];
const NAK = 360 / 27;

export const norm = (a: number) => ((a % 360) + 360) % 360;
export const signOfLon = (lon: number) => Math.floor(norm(lon) / 30);
export const navamsaOfLon = (lon: number) => Math.floor(norm(lon) / (30 / 9)) % 12;
export const nakLordOf = (lon: number) => VIM_LORDS[Math.floor(norm(lon) / NAK) % 9];
/** House of `sign` counted from `from` (1-12). */
export const houseFrom = (from: number, sign: number) => ((sign - from + 12) % 12) + 1;
/** Shortest angular distance between two longitudes. */
export const sep = (a: number, b: number) => { const d = norm(a - b); return d > 180 ? 360 - d : d; };
export const fmtDeg = (lon: number) => {
  const l = norm(lon); const s = Math.floor(l / 30); const d = l - s * 30;
  return `${Math.floor(d)}°${String(Math.floor((d % 1) * 60)).padStart(2, '0')}′ ${SIGN_NAMES[s]}`;
};

/** KP sub lord of a longitude: the nakshatra divided in Vimshottari proportions, starting from its lord. */
export function kpSubLord(lon: number): string {
  const l = norm(lon);
  const nak = Math.floor(l / NAK);
  const start = nak % 9;
  let into = l - nak * NAK;
  for (let i = 0; i < 9; i++) {
    const idx = (start + i) % 9;
    const span = NAK * VIM_YEARS[idx] / 120;
    if (into < span) return VIM_LORDS[idx];
    into -= span;
  }
  // Rounding at the very end of a nakshatra: the last sub
  return VIM_LORDS[(start + 8) % 9];
}

export interface MarriageChartInput {
  jd?: number;
  lagna: { longitude: number };
  positions: { name: string; longitude: number; speed?: number }[];
  cusps?: number[];
  bhavaBala?: { houses?: { house: number; madhya: number }[] } | null;
  specialLagnas?: { upapadaLagna?: { rasi?: { index: number } } | null; arudhaPadas?: { house: number; rasi: { index: number } | null }[] | null } | null;
  ashtakavarga?: { bav?: Record<string, number[]>; sav337?: number[] } | null;
  shadbala?: Record<string, { totalRupas?: number; requiredRupas?: number }> | null;
}

export interface SensitivePoint { id: string; label: string; longitude: number; ref: string }
export interface AgeIndication { year: number; ref: string; why: string }
export interface NatalNote { text: string; ref: string }

export interface MarriageNatal {
  sex: Sex;
  lon: Record<string, number>;
  lagnaLon: number;
  lagnaSign: number;
  house7Sign: number;
  lord: (h: number) => string;
  signOf: (p: string) => number;
  navOf: (p: string) => number;
  houseOf: (p: string) => number;
  /** Venus, plus Jupiter for a woman's chart. */
  karakas: string[];
  /** Bhrigu Nandi Nadi: Venus for men, Mars for women. */
  nadiKaraka: string;
  occupants7: string[];
  aspecters7: string[];
  darakaraka: string | null;
  upapada: number | null;
  /** Jataka Parijata 14.29: the lord of the sign the 2nd lord occupies. */
  lord2Dispositor: string;
  /** Phaladeepika 10.14: the stronger of each pair. */
  pd1014: { planets: string[]; lord7Sign: number; lord7Nav: number; why: string };
  /** Phaladeepika 10.12: the signs trine to the Lagna lord's sign and navamsa. */
  lagnaLordTrines: number[];
  /** Jataka Parijata 14.31: 2nd from the lord of the navamsa the Lagna lord occupies. */
  jpNavLord2nd: number;
  points: SensitivePoint[];
  madhya7: number;
  asc: number;
  mc: number | null;
  venusBav: number[] | null;
  kp: { significators: Record<string, number[]>; sub7: string; sub7Houses: number[]; promise: 'promised' | 'mixed' | 'not shown' } | null;
  ages: AgeIndication[];
  notes: NatalNote[];
  birthMs: number | null;
  dayBirth: boolean;
  /** Jataka Parijata 14.30: which part of a period the planet gives marriage in. */
  portion: Record<string, 'start' | 'middle' | 'end' | 'whole' | null>;
  /** Shadbala ratio, or a dignity score without Shadbala. */
  strength: (p: string) => number;
  isStrong: (p: string) => boolean;
  dignified: (p: string) => boolean;
  isFriendlySign: (p: string) => boolean;
}

export function computeMarriageNatal(chart: MarriageChartInput, sex: Sex = 'male'): MarriageNatal {
  const lon: Record<string, number> = {};
  for (const p of chart.positions) lon[p.name] = norm(p.longitude);
  const asc = norm(chart.lagna.longitude);
  const lagnaSign = signOfLon(asc);
  const house7Sign = (lagnaSign + 6) % 12;
  const signOf = (p: string) => signOfLon(lon[p] ?? 0);
  const navOf = (p: string) => navamsaOfLon(lon[p] ?? 0);
  const houseOf = (p: string) => houseFrom(lagnaSign, signOf(p));
  const lord = (h: number) => SIGN_LORD[(lagnaSign + h - 1) % 12];
  const lord1 = lord(1), lord2 = lord(2), lord7 = lord(7);

  const dignified = (p: string) => EXALT[p] === signOf(p) || (OWN[p] ?? []).includes(signOf(p)) || MOOLA[p] === signOf(p);
  const isFriendlySign = (p: string) => (FRIENDS[p] ?? []).includes(SIGN_LORD[signOf(p)]);
  const strength = (p: string) => {
    const s = chart.shadbala?.[p];
    if (s?.totalRupas && s.requiredRupas) return s.totalRupas / s.requiredRupas;
    if (EXALT[p] === signOf(p)) return 1.5;
    if (dignified(p)) return 1.25;
    if (EXALT[p] !== undefined && (EXALT[p] + 6) % 12 === signOf(p)) return 0.6;
    return isFriendlySign(p) ? 1.05 : 0.9;
  };
  const isStrong = (p: string) => strength(p) >= 1;

  const occupants7 = NINE.filter(p => lon[p] !== undefined && signOf(p) === house7Sign);
  const aspecters7 = SEVEN.filter(p => lon[p] !== undefined && isAspecting(p, signOf(p), house7Sign));
  const dkCandidates = SEVEN.filter(p => lon[p] !== undefined);
  const darakaraka = dkCandidates.length === 7 ? [...dkCandidates].sort((a, b) => (lon[a] % 30) - (lon[b] % 30))[0] : null;
  const upapada = chart.specialLagnas?.upapadaLagna?.rasi?.index ?? null;

  // Phaladeepika 10.14: stronger of (lords of the 7th lord's rasi and navamsa) and of (Venus, the Moon)
  const lord7Sign = signOf(lord7), lord7Nav = navOf(lord7);
  const pairA = [SIGN_LORD[lord7Sign], SIGN_LORD[lord7Nav]];
  const pickA = strength(pairA[0]) >= strength(pairA[1]) ? pairA[0] : pairA[1];
  const pickB = strength('Venus') >= strength('Moon') ? 'Venus' : 'Moon';
  const pd1014 = {
    planets: [...new Set([pickA, pickB])], lord7Sign, lord7Nav,
    why: `${pickA} (${pairA[0] === pairA[1] ? 'lord of both the 7th lord’s sign and its navamsa' : `stronger of ${pairA.join(' and ')}, lords of the 7th lord’s sign and navamsa`}) and ${pickB} (stronger of Venus and the Moon)`,
  };

  const llSign = signOf(lord1), llNav = navOf(lord1);
  const trines = (s: number) => [s, (s + 4) % 12, (s + 8) % 12];
  const lagnaLordTrines = [...new Set([...trines(llSign), ...trines(llNav)])];
  const navLordOfLL = SIGN_LORD[llNav];
  const jpNavLord2nd = (signOf(navLordOfLL) + 1) % 12;

  // Sensitive points
  const dayBirth = lon.Sun !== undefined ? isDayBirth(lon.Sun, asc) : true;
  const points: SensitivePoint[] = [];
  points.push({ id: 'sum-lagna-7', label: `Lagna lord ${lord1} + 7th lord ${lord7}`, longitude: norm((lon[lord1] ?? 0) + (lon[lord7] ?? 0)), ref: cite('JP', '14.27') });
  const moonStarLord = nakLordOf(lon.Moon ?? 0);
  if (lon[moonStarLord] !== undefined) {
    points.push({ id: 'sum-moonstar-7', label: `Moon’s nakshatra lord ${moonStarLord} + 7th lord ${lord7}`, longitude: norm(lon[moonStarLord] + (lon[lord7] ?? 0)), ref: cite('JP', '14.27') });
  }
  if (lon.Venus !== undefined && lon.Saturn !== undefined) {
    const venusFirst = (sex === 'male') === dayBirth; // men by day and women by night count from Saturn to Venus
    const lot = venusFirst ? asc + lon.Venus - lon.Saturn : asc + lon.Saturn - lon.Venus;
    points.push({ id: 'lot-wedding', label: `Lot of Wedding (${sex === 'male' ? 'man' : 'woman'}, ${dayBirth ? 'day' : 'night'} birth)`, longitude: norm(lot), ref: cite('DOR', sex === 'male' ? 'II.2' : 'II.3') });
  }
  const vivaha = computeSahamas(chart.positions, asc).find(s => s.name === 'Vivaha');
  if (vivaha) points.push({ id: 'vivaha', label: 'Vivaha (marriage) Saham', longitude: norm(vivaha.longitude), ref: cite('TAJ') });
  if (lon.Moon !== undefined && lon.Rahu !== undefined) {
    points.push({ id: 'bhrigu-bindu', label: 'Bhrigu Bindu (Rahu–Moon midpoint)', longitude: norm(lon.Rahu + norm(lon.Moon - lon.Rahu) / 2), ref: cite('NADI') });
  }

  const madhya7 = chart.bhavaBala?.houses?.find(h => h.house === 7)?.madhya ?? norm(asc + 180);
  const mc = chart.cusps?.length === 12 ? norm(chart.cusps[9]) : null;

  // KP significators (Placidus cusps)
  let kp: MarriageNatal['kp'] = null;
  if (chart.cusps?.length === 12) {
    const cusps = chart.cusps.map(norm);
    const kpHouse = (l: number) => {
      for (let h = 0; h < 12; h++) {
        const a = cusps[h], b = cusps[(h + 1) % 12];
        if (norm(l - a) < norm(b - a)) return h + 1;
      }
      return 1;
    };
    const owned = (p: string) => cusps.map((c, i) => (SIGN_LORD[signOfLon(c)] === p ? i + 1 : 0)).filter(Boolean);
    const own = (p: string): number[] => {
      if (lon[p] === undefined) return [];
      const base = [kpHouse(lon[p]), ...owned(p)];
      // The nodes also act for the lord of the sign they occupy
      if (p === 'Rahu' || p === 'Ketu') { const sl = SIGN_LORD[signOf(p)]; base.push(kpHouse(lon[sl] ?? 0), ...owned(sl)); }
      return base;
    };
    const significators: Record<string, number[]> = {};
    for (const p of NINE) {
      if (lon[p] === undefined) continue;
      const star = nakLordOf(lon[p]);
      significators[p] = [...new Set([...own(star), ...own(p)])].sort((a, b) => a - b);
    }
    const sub7 = kpSubLord(cusps[6]);
    const sub7Houses = significators[sub7] ?? [];
    const good = sub7Houses.some(h => [2, 7, 11].includes(h));
    const bad = sub7Houses.some(h => [1, 6, 10].includes(h));
    kp = { significators, sub7, sub7Houses, promise: good && !bad ? 'promised' : good ? 'mixed' : 'not shown' };
  }

  // BPHS ch. 18.22-34 and Jataka Parijata 14.32: years of marriage shown by the chart
  const ages: AgeIndication[] = [];
  const add = (years: number[], ref: string, why: string) => { for (const y of years) ages.push({ year: y, ref, why }); };
  const h = houseOf;
  const kendraFromLagna = (p: string) => [1, 4, 7, 10].includes(h(p));
  const venusSign = signOf('Venus');
  if (BENEFIC_SIGN_LORDS.includes(SIGN_LORD[signOf(lord7)]) && (EXALT.Venus === venusSign || OWN.Venus.includes(venusSign))) add([5, 9], cite('BPHS', '18.22'), `7th lord ${lord7} in a benefic’s sign and Venus exalted or in its own sign`);
  if (h('Sun') === 7 && signOf(SIGN_LORD[signOf('Sun')]) === venusSign) add([7, 11], cite('BPHS', '18.23'), 'the Sun in the 7th, its dispositor with Venus');
  if (h('Venus') === 2 && h(lord7) === 11) add([10, 16], cite('BPHS', '18.24'), `Venus in the 2nd, 7th lord ${lord7} in the 11th`);
  if (kendraFromLagna('Venus') && [9, 10].includes(signOf(lord1))) add([11], cite('BPHS', '18.25'), `Venus in a kendra, Lagna lord ${lord1} in Capricorn or Aquarius`);
  if (kendraFromLagna('Venus') && houseFrom(venusSign, signOf('Saturn')) === 7) add([12, 19], cite('BPHS', '18.26'), 'Venus in a kendra, Saturn 7th from Venus');
  if (houseFrom(signOf('Moon'), venusSign) === 7 && houseFrom(venusSign, signOf('Saturn')) === 7) add([18], cite('BPHS', '18.27'), 'Venus 7th from the Moon, Saturn 7th from Venus');
  if (h(lord2) === 11 && h(lord1) === 10) add([15], cite('BPHS', '18.28'), `2nd lord ${lord2} in the 11th, Lagna lord ${lord1} in the 10th`);
  const lord11 = lord(11);
  if (lord2 !== lord11 && signOf(lord2) === (lagnaSign + 10) % 12 && signOf(lord11) === (lagnaSign + 1) % 12) add([13], cite('BPHS', '18.29'), `2nd lord ${lord2} and 11th lord ${lord11} exchange signs`);
  if (h('Venus') === 2 && signOf(SIGN_LORD[venusSign]) === signOf('Mars')) add([22], cite('BPHS', '18.30'), 'Venus in the 2nd, its dispositor with Mars (the second year in this verse is unreadable in the scan)');
  const navLagna = navamsaOfLon(asc);
  if (h(lord7) === 12 && houseFrom(navLagna, navOf(lord1)) === 7) add([23, 26], cite('BPHS', '18.31'), `7th lord ${lord7} in the 12th, Lagna lord ${lord1} in the 7th of the navamsa chart`);
  if (h(lord(8)) === 7 && navOf('Venus') === navLagna) add([25, 33], cite('BPHS', '18.32'), `8th lord ${lord(8)} in the 7th, Venus in the navamsa Lagna`);
  if (h('Venus') === 5 && [5, 9].includes(h('Rahu'))) add([31, 33], cite('BPHS', '18.33'), 'Venus in the 5th, Rahu in the 5th or 9th');
  if (h('Venus') === 1 && h(lord7) === 7) add([27, 30], cite('BPHS', '18.34'), `Venus in the Lagna, 7th lord ${lord7} in the 7th`);
  add([8 + house7Sign + 1], cite('JP', '14.32'), `8 plus the number of the 7th sign, ${SIGN_NAMES[house7Sign]} (${house7Sign + 1}), counted from Aries`);

  // Ptolemy IV.5: the Moon for men, the Sun for women
  const notes: NatalNote[] = [];
  const lum = sex === 'male' ? 'Moon' : 'Sun';
  if (lon[lum] !== undefined) {
    const fromAsc = norm(asc - lon[lum]); // 0-180: above the horizon
    const eastern = (fromAsc >= 0 && fromAsc < 90) || (fromAsc >= 180 && fromAsc < 270);
    notes.push({ text: `${lum} in an ${eastern ? 'eastern' : 'western'} quadrant: ${eastern ? 'an earlier marriage, or to a younger partner' : 'a later marriage, or to an older partner'}.`, ref: cite('PTOL', 'IV.5') });
    if (lum === 'Moon' && lon.Sun !== undefined && sep(lon.Moon, lon.Sun) < 15 && lon.Saturn !== undefined && isAspecting('Saturn', signOf('Saturn'), signOf('Moon'))) {
      notes.push({ text: 'The Moon under the Sun’s rays and aspected by Saturn: Ptolemy reads this as marriage denied or much delayed.', ref: cite('PTOL', 'IV.5') });
    }
  }
  if (kp) notes.push({ text: `KP 7th cusp sub lord ${kp.sub7} signifies houses ${kp.sub7Houses.join(', ') || 'none'}: marriage ${kp.promise === 'promised' ? 'promised' : kp.promise === 'mixed' ? 'promised with obstacles (it also signifies 1, 6 or 10)' : 'not shown by this test'}.`, ref: cite('KP') });

  // Jataka Parijata 14.30: benefic in a benefic house: start; benefic in a malefic house: middle; malefic in malefic: end
  const portion: MarriageNatal['portion'] = {};
  for (const p of NINE) {
    if (lon[p] === undefined) continue;
    const ben = ['Jupiter', 'Venus', 'Mercury', 'Moon'].includes(p);
    const benHouse = BENEFIC_SIGN_LORDS.includes(SIGN_LORD[signOf(p)]);
    const withBenefic = ['Jupiter', 'Venus'].some(b => b !== p && signOf(b) === signOf(p));
    portion[p] = ben && benHouse && withBenefic ? 'whole' : ben && benHouse ? 'start' : ben ? 'middle' : !benHouse ? 'end' : null;
  }

  const birthMs = chart.jd ? (chart.jd - 2440587.5) * 86400000 : null;

  return {
    sex, lon, lagnaLon: asc, lagnaSign, house7Sign, lord, signOf, navOf, houseOf,
    karakas: sex === 'female' ? ['Venus', 'Jupiter'] : ['Venus'],
    nadiKaraka: sex === 'female' ? 'Mars' : 'Venus',
    occupants7, aspecters7, darakaraka, upapada,
    lord2Dispositor: SIGN_LORD[signOf(lord2)],
    pd1014, lagnaLordTrines, jpNavLord2nd, points, madhya7, asc, mc,
    venusBav: chart.ashtakavarga?.bav?.Venus ?? null,
    kp, ages, notes, birthMs, dayBirth, portion, strength, isStrong, dignified, isFriendlySign,
  };
}
