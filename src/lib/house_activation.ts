// House activation over time: which bhava is most active at a given time.
//
// Each house starts from its Bhava Bala (src/lib/bhavabala.ts), and the time triggers below
// multiply it. Within a group the bonuses add (two 1.5× transits on one house make 2.0×), and the
// groups multiply, as in timing_engine.ts. The chart shows each house's share of the 12 scores.
// The share says how active a house is, not whether the results are good or bad.
//
// Groups and sources:
//   Transit (gochara, BPHS ch. 26 graha drishti; whole signs from the Lagna):
//     a slow planet in a house, and the houses it aspects (all 7th; Mars 4th/8th; Jupiter, Rahu and
//     Ketu 5th/9th; Saturn 3rd/10th, as aspects.ts). Each transit's bonus is scaled by the planet's
//     own Ashtakavarga bindus in the sign it transits, ÷ 4 (4 of 8 is the neutral mark, BPHS
//     Ashtakavarga chapters; Phaladeepika 23.11 grades 0-8 bindus from loss to kingdom), and by
//     the sign's Sarvashtakavarga ÷ 28 (Phaladeepika 23.20: transits over a sign with more than
//     28 bindus give good results, fewer give trouble "proportionately"). Rahu and Ketu have no
//     Ashtakavarga of their own and count as 4; the sign's Sarvashtakavarga still applies.
//     Double transit: Jupiter and Saturn both on a house, by occupation or aspect (K.N. Rao's rule).
//   Dasha (BPHS: a dasha gives the results of the houses its lord rules and occupies):
//     the MD, AD and PD lords' houses by lordship and by natal occupation. Rahu and Ketu rule
//     no sign; they give the house they occupy and their dispositor's houses.
//   Yoga (sambandha): the houses ruled by planets the running MD or AD lord is natally joined to.
//     That means conjunction in a sign, mutual aspect, or exchange of signs (parivartana).
//   Sahama (Tajika): a slow planet transiting the sign of a sahama activates that sahama's house.
//   Nakshatra: a slow planet transiting the natal nakshatra of a house lord activates that house.
//   SBC (Sarvatobhadra chakra, Narapati Jayacharya): a slow planet whose vedha falls on the natal
//     nakshatra of a house lord activates that house (vedha lines from sbc_engine.ts).
//   Profection (Hellenistic, Vettius Valens, Anthology IV): the annual profection moves one sign a
//     year from the Ascendant (age 0 = 1st house); the monthly one moves one sign a month from it.

import { isAspecting } from './aspects';
import { computeSahamas } from './sahamas';
import { NAKSHATRAS_28, getNak28Index, getVedhaNakshatras } from './sbc_engine';
import type { BhavaBalaResult } from './bhavabala';

export interface HouseActivationOptions {
  transitJupiter: number;
  transitSaturn: number;
  transitRahuKetu: number;
  transitMars: number;
  doubleTransit: number;
  /** Scale transit bonuses by the planet's Ashtakavarga bindus ÷ 4. */
  ashtakavargaScaling: boolean;
  /** Also scale them by the transited sign's Sarvashtakavarga ÷ 28 (Phaladeepika 23.20). */
  sarvashtakavargaScaling: boolean;
  dashaMD: number;
  dashaAD: number;
  dashaPD: number;
  /** For the house a dasha lord occupies (lordship uses the MD/AD/PD values). */
  dashaOccupied: number;
  sambandha: number;
  sahama: number;
  nakshatraTransit: number;
  sbcVedha: number;
  profectionYear: number;
  profectionMonth: number;
}

export const DEFAULT_HOUSE_ACTIVATION_OPTIONS: HouseActivationOptions = {
  transitJupiter: 1.5,
  transitSaturn: 1.5,
  transitRahuKetu: 1.25,
  transitMars: 1.1,
  doubleTransit: 1.5,
  ashtakavargaScaling: true,
  sarvashtakavargaScaling: true,
  dashaMD: 1.5,
  dashaAD: 1.5,
  dashaPD: 1.5,
  dashaOccupied: 1.25,
  sambandha: 1.2,
  sahama: 1.2,
  nakshatraTransit: 1.2,
  sbcVedha: 1.1,
  profectionYear: 1.5,
  profectionMonth: 1.2,
};

/** Each Tajika sahama's house (the bhava whose matters it signifies). */
export const SAHAMA_HOUSE: Record<string, number> = {
  Punya: 9, Vidya: 4, Yashas: 10, Mitra: 11, Mahatmya: 1, Asha: 11, Samartha: 3, Bhratri: 3,
  Gaurava: 10, Pitri: 9, Rajya: 10, Matri: 4, Putra: 5, Jivita: 1, Karma: 10, Roga: 6, Kala: 8,
  Shastra: 5, Bandhu: 4, Mrityu: 8, Paradesha: 12, Artha: 2, Paradara: 7, Vyapar: 7,
  Karyasiddhi: 11, Vivaha: 7, Santapa: 12, Shraddha: 9, Preeti: 5, Jadya: 6, Vyapara: 10,
  Shatru: 6, Jalapatana: 12, Bandhana: 12, Apamrityu: 8, Labha: 11,
};

const RULER = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const SLOW = ['Jupiter', 'Saturn', 'Rahu', 'Ketu', 'Mars'] as const;
type Slow = typeof SLOW[number];
const GROUPS = ['transit', 'dasha', 'yoga', 'sahama', 'nakshatra', 'profection'] as const;
type Group = typeof GROUPS[number];

/** The fields of a Tara Nirnay transit point this needs (see generateMonthlyTransitTimeSeries). */
export interface TransitPoint {
  date: string;
  mdPlanet?: string; adPlanet?: string; pdPlanet?: string;
  tJupiter?: number; tJupiterSpeed?: number;
  tSaturn?: number; tSaturnSpeed?: number;
  tRahu?: number; tRahuSpeed?: number;
  tKetu?: number; tKetuSpeed?: number;
  tMars?: number; tMarsSpeed?: number;
}

export interface ActivationChart {
  jd: number;
  lagna: { longitude: number };
  positions: { name: string; longitude: number }[];
  bhavaBala: BhavaBalaResult;
  ashtakavarga?: { bav?: Record<string, number[]>; sav337?: number[] };
}

export interface HouseTrigger { group: Group; text: string; multiplier: number }

export interface ActivationPoint {
  date: string;
  /** Bhava Bala (rupas) × triggers, house 1 first. */
  scores: number[];
  /** Share of the 12 scores, 0-100. */
  shares: number[];
  triggers: HouseTrigger[][];
}

const sign = (l: number) => Math.floor((((l % 360) + 360) % 360) / 30);

export function calculateHouseActivation(points: TransitPoint[], chart: ActivationChart, opts: HouseActivationOptions = DEFAULT_HOUSE_ACTIVATION_OPTIONS): ActivationPoint[] {
  const asc = sign(chart.lagna.longitude);
  const houseOfSign = (s: number) => ((s - asc + 12) % 12) + 1;
  const natal = Object.fromEntries(chart.positions.map(p => [p.name, p.longitude]));
  const natalSign = (n: string) => sign(natal[n] ?? 0);
  const ruledHouses = (planet: string) => RULER.map((r, s) => (r === planet ? houseOfSign(s) : 0)).filter(Boolean);
  const occupiedHouse = (planet: string) => houseOfSign(natalSign(planet));
  const base = chart.bhavaBala.houses.map(h => Math.max(0.1, h.total / 60));

  // Houses a dasha lord gives: ruled and occupied (nodes: occupied + dispositor's ruled).
  const dashaHouses = (planet: string) => {
    const ruled = planet === 'Rahu' || planet === 'Ketu' ? ruledHouses(RULER[natalSign(planet)]) : ruledHouses(planet);
    return { ruled, occupied: natal[planet] !== undefined ? occupiedHouse(planet) : 0 };
  };

  // Natal sambandha: same sign, mutual aspect or exchange of signs.
  const grahas = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const associates = (planet: string) => grahas.filter(o => {
    if (o === planet || natal[o] === undefined || natal[planet] === undefined) return false;
    const a = natalSign(planet), b = natalSign(o);
    if (a === b) return true;
    if (isAspecting(planet, a, b) && isAspecting(o, b, a)) return true;
    return RULER[a] === o && RULER[b] === planet;
  });

  // House lords' natal nakshatras (28-nakshatra names, as the SBC uses)
  const lordNak = Array.from({ length: 12 }, (_, i) => {
    const lord = RULER[(asc + i) % 12];
    return { lord, nak: natal[lord] !== undefined ? NAKSHATRAS_28[getNak28Index(natal[lord])] : null };
  });

  const sahamas = computeSahamas(chart.positions, chart.lagna.longitude).map(s => ({ ...s, sign: sign(s.longitude) }));
  const birthMs = (chart.jd - 2440587.5) * 86400000;
  const transitMult: Record<Slow, number> = { Jupiter: opts.transitJupiter, Saturn: opts.transitSaturn, Rahu: opts.transitRahuKetu, Ketu: opts.transitRahuKetu, Mars: opts.transitMars };

  return points.map(pt => {
    const triggers: HouseTrigger[][] = Array.from({ length: 12 }, () => []);
    const add = (house: number, group: Group, text: string, multiplier: number) => {
      if (multiplier !== 1 && house >= 1 && house <= 12) triggers[house - 1].push({ group, text, multiplier });
    };
    const slow = SLOW.map(name => ({ name, long: pt[`t${name}` as keyof TransitPoint] as number | undefined, speed: (pt[`t${name}Speed` as keyof TransitPoint] as number | undefined) ?? 0 }))
      .filter((p): p is { name: Slow; long: number; speed: number } => p.long !== undefined);

    // Transit: occupation and aspects, scaled by Ashtakavarga bindus
    const touchedBy: Record<string, Set<number>> = {};
    for (const p of slow) {
      const s = sign(p.long);
      const bindus = chart.ashtakavarga?.bav?.[p.name]?.[s];
      const sav = opts.sarvashtakavargaScaling ? chart.ashtakavarga?.sav337?.[s] : undefined;
      const scale = (opts.ashtakavargaScaling && bindus !== undefined ? bindus / 4 : 1) * (sav !== undefined ? sav / 28 : 1);
      const m = 1 + (transitMult[p.name] - 1) * scale;
      const avNote = (opts.ashtakavargaScaling && bindus !== undefined ? `, ${bindus} bindus` : '') + (sav !== undefined ? `, sign ${sav} SAV` : '');
      const houses = new Set<number>([houseOfSign(s)]);
      add(houseOfSign(s), 'transit', `${p.name} transits${avNote}`, m);
      for (let t = 0; t < 12; t++) {
        if (isAspecting(p.name, s, t)) { houses.add(houseOfSign(t)); add(houseOfSign(t), 'transit', `${p.name} aspects${avNote}`, m); }
      }
      touchedBy[p.name] = houses;
    }
    if (touchedBy.Jupiter && touchedBy.Saturn) {
      for (const h of touchedBy.Jupiter) if (touchedBy.Saturn.has(h)) add(h, 'transit', 'Double transit (Jupiter and Saturn)', opts.doubleTransit);
    }

    // Dasha lords
    const levels: [string | undefined, string, number][] = [[pt.mdPlanet, 'MD', opts.dashaMD], [pt.adPlanet, 'AD', opts.dashaAD], [pt.pdPlanet, 'PD', opts.dashaPD]];
    for (const [lord, level, mult] of levels) {
      if (!lord) continue;
      const { ruled, occupied } = dashaHouses(lord);
      for (const h of ruled) add(h, 'dasha', `${level} lord ${lord} rules${lord === 'Rahu' || lord === 'Ketu' ? ' (via its dispositor)' : ''}`, mult);
      if (occupied) add(occupied, 'dasha', `${level} lord ${lord} sits here`, opts.dashaOccupied);
    }

    // Yoga: houses ruled by the MD and AD lords' natal associates
    for (const [lord, level] of [[pt.mdPlanet, 'MD'], [pt.adPlanet, 'AD']] as const) {
      if (!lord) continue;
      for (const o of associates(lord)) for (const h of ruledHouses(o)) add(h, 'yoga', `${level} lord ${lord} joined to ${o}`, opts.sambandha);
    }

    for (const p of slow) {
      if (p.name === 'Mars') continue; // fast: sahamas, nakshatras and SBC use the slow four
      const s = sign(p.long);
      for (const sa of sahamas) if (sa.sign === s && SAHAMA_HOUSE[sa.name]) add(SAHAMA_HOUSE[sa.name], 'sahama', `${p.name} on ${sa.name} sahama`, opts.sahama);
      const nak = NAKSHATRAS_28[getNak28Index(((p.long % 360) + 360) % 360)];
      const vedhas = getVedhaNakshatras(p.name, p.long, p.speed, p.speed < 0).flat();
      lordNak.forEach(({ lord, nak: ln }, i) => {
        if (!ln) return;
        if (ln === nak) add(i + 1, 'nakshatra', `${p.name} in ${lord}'s nakshatra (${ln})`, opts.nakshatraTransit);
        else if (vedhas.includes(ln)) add(i + 1, 'nakshatra', `${p.name} SBC vedha on ${lord}'s nakshatra (${ln})`, opts.sbcVedha);
      });
    }

    // Profections from the Ascendant
    const t = new Date(pt.date).getTime();
    const years = (t - birthMs) / (365.2425 * 86400000);
    if (years >= 0) {
      const age = Math.floor(years);
      const yearHouse = (age % 12) + 1;
      const monthsIn = Math.floor((years - age) * 12);
      add(yearHouse, 'profection', `Annual profection (age ${age})`, opts.profectionYear);
      add(((yearHouse - 1 + monthsIn) % 12) + 1, 'profection', 'Monthly profection', opts.profectionMonth);
    }

    const scores = base.map((b, i) => {
      let m = 1;
      for (const g of GROUPS) {
        const inGroup = triggers[i].filter(x => x.group === g);
        if (inGroup.length) m *= Math.max(0.1, 1 + inGroup.reduce((s, x) => s + (x.multiplier - 1), 0));
      }
      return b * m;
    });
    const sum = scores.reduce((s, v) => s + v, 0) || 1;
    return { date: pt.date, scores, shares: scores.map(v => (v / sum) * 100), triggers };
  });
}

export interface ActivationBucket {
  label: string;
  start: string;
  /** Average share per house over the bucket's points, 0-100. */
  shares: number[];
  /** Trigger texts per house with the fraction of the bucket's points they held in (0-1). */
  reasons: { text: string; multiplier: number; fraction: number }[][];
}

/** Averages points by calendar year ('year') or month ('month'). */
export function bucketActivation(points: ActivationPoint[], by: 'year' | 'month'): ActivationBucket[] {
  const groups = new Map<string, ActivationPoint[]>();
  for (const p of points) {
    const key = by === 'year' ? p.date.slice(0, 4) : p.date.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }
  return [...groups.entries()].map(([label, ps]) => {
    const shares = Array.from({ length: 12 }, (_, i) => ps.reduce((s, p) => s + p.shares[i], 0) / ps.length);
    const reasons = Array.from({ length: 12 }, (_, i) => {
      const count = new Map<string, { multiplier: number; n: number }>();
      for (const p of ps) for (const tr of p.triggers[i]) {
        const key = tr.text;
        const c = count.get(key) ?? { multiplier: tr.multiplier, n: 0 };
        c.n++; c.multiplier = Math.max(c.multiplier, tr.multiplier);
        count.set(key, c);
      }
      return [...count.entries()].map(([text, c]) => ({ text, multiplier: c.multiplier, fraction: c.n / ps.length }))
        .sort((a, b) => b.fraction - a.fraction || b.multiplier - a.multiplier);
    });
    return { label, start: ps[0].date, shares, reasons };
  });
}
