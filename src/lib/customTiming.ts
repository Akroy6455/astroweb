// Evaluates a Custom Question (the format saved by CustomQuestionBuilder)
// over the Tara Nirnay transit time series, the same way the built-in
// job / wealth / good-time questions work:
//
//   timing multiplier = (1 + Σ(dasha rule multiplier − 1)) × max(0.1, 1 + Σ(transit rule multiplier − 1))
//   (floored at 0.1), then applied by scoreTransitPoint like any timing question.
//
// Nakshatra numbers in rules count from the birth star (natal Moon's
// nakshatra = 1), like the built-in Karma / Aadhana nakshatras.

import type { CustomQuestion, CustomTransitRule } from '@/lib/timing_engine';
import { NAKSHATRAS_28, getLatta, getNak28Index, getVedhaNakshatras } from '@/lib/sbc_engine';
import { isAspecting } from '@/lib/awasthas';
import { computeSahamas, type Sahama } from '@/lib/sahamas';

export const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const RULER = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
// Same groups as the built-in timing rules (timing_engine.ts)
const BENEFICS = ['Jupiter', 'Venus', 'Mercury', 'Moon'];
const MALEFICS = ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'];
// Same dignity tables as awasthas.ts
const OWN_SIGNS: Record<string, number[]> = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };
const EXALTATION: Record<string, number> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const MOOLATRIKONA: Record<string, number> = { Sun: 4, Moon: 1, Mars: 0, Mercury: 5, Jupiter: 8, Venus: 6, Saturn: 10 };
const NATURAL_FRIENDS: Record<string, string[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'], Moon: ['Sun', 'Mercury'], Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'], Jupiter: ['Sun', 'Moon', 'Mars'], Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'], Rahu: ['Jupiter', 'Venus', 'Saturn'], Ketu: ['Mars', 'Venus', 'Saturn'],
};
const NATURAL_ENEMIES: Record<string, string[]> = {
  Sun: ['Venus', 'Saturn'], Moon: [], Mars: ['Mercury'], Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'], Venus: ['Sun', 'Moon'], Saturn: ['Sun', 'Moon', 'Mars'],
  Rahu: ['Sun', 'Moon', 'Mars'], Ketu: ['Sun', 'Moon'],
};

const KARAKAS = ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK'];
const DIVISIONS = ['2', '2_US', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '16', '20', '24', '27', '30', '40', '45', '60'];
const ORDINAL = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

export const REFERENCE_TYPES = ['House in ascendant chart', 'House in moon chart', 'Nakshatra (SBC 28)', 'Nakshatra (27)', 'Rasi', 'Sahama'] as const;
export const RELATIONS = ['Occupying', 'House aspect', 'Vedha', 'Latta'] as const;
/** 'Any' = MD, AD or PD (how the built-in questions check dasha lords); 'Both' = MD or AD. */
export const DASHA_LEVELS = ['MD', 'AD', 'PD', 'Both', 'Any', 'SD', 'PrD'] as const;
export const RASI_VALUES = [
  ...SIGNS.map((s, i) => `${i + 1} (${s})`),
  'Exalted', 'Debilitated', 'Own', 'Moolatrikona', 'Benefic', 'Malefic', 'Friendly', 'Enemy',
];

/** Every target the builder offers. */
export const TARGETS = [
  ...PLANETS,
  ...Array.from({ length: 12 }, (_, i) => `Lord of ${ORDINAL(i + 1)}`),
  ...Array.from({ length: 12 }, (_, i) => `Lord of ${ORDINAL(i + 1)} from Moon`),
  ...KARAKAS,
  'MD Lord', 'AD Lord', 'PD Lord',
  'Benefic planets only', 'Malefic planets only',
  ...DIVISIONS.flatMap((d) => [`D${d} Lagna Lord`, `D${d} Lagna Occupier`]),
];

type Chart = {
  positions: { name: string; longitude: number; rasi: { index: number; degreesInSign: number } }[];
  lagna: { longitude: number; rasi: { index: number } };
  divisionalCharts?: Record<string, { lagna: { rasi: { index: number } } | null; houses: { house: number; planets: { name: string }[] }[] }>;
};

// Transit points from the engine are untyped (tSun, tSunSpeed, ...)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Point = Record<string, any> & { mdPlanet?: string; adPlanet?: string; pdPlanet?: string };

type Ctx = {
  lagnaRasi: number;
  moonRasi: number;
  moon27: number;
  moon28: number;
  karakas: Record<string, string>;
  chart: Chart;
  sahamas: Sahama[];
};

function buildContext(chart: Chart): Ctx {
  const moon = chart.positions.find((p) => p.name === 'Moon');
  const moonLong = moon?.longitude ?? 0;
  const seven = chart.positions
    .filter((p) => PLANETS.slice(0, 7).includes(p.name))
    .sort((a, b) => b.rasi.degreesInSign - a.rasi.degreesInSign);
  return {
    lagnaRasi: chart.lagna.rasi.index,
    moonRasi: Math.floor(moonLong / 30),
    moon27: Math.floor(moonLong / (360 / 27)),
    moon28: getNak28Index(moonLong),
    karakas: Object.fromEntries(seven.map((p, i) => [KARAKAS[i], p.name])),
    chart,
    sahamas: computeSahamas(chart.positions, chart.lagna.longitude),
  };
}

/** Planets a target stands for at this point in time. Null if the target isn't recognised. */
/** Splits "A or B or C" into its parts. */
const alternatives = (value: string) => value.split(/\s+or\s+/i).map((v) => v.trim()).filter(Boolean);

/**
 * Planets a target stands for at this point in time. "A or B" means any of
 * them (the rule still counts once). Null if any part isn't recognised.
 */
function resolveTarget(target: string, point: Point, ctx: Ctx): string[] | null {
  const parts = alternatives(target);
  if (parts.length > 1) {
    const all = new Set<string>();
    for (const part of parts) {
      const planets = resolveSingleTarget(part, point, ctx);
      if (!planets) return null;
      planets.forEach((p) => all.add(p));
    }
    return [...all];
  }
  return resolveSingleTarget(target, point, ctx);
}

function resolveSingleTarget(target: string, point: Point, ctx: Ctx): string[] | null {
  if (PLANETS.includes(target)) return [target];
  const lord = target.match(/^Lord of (\d{1,2})(st|nd|rd|th)( from Moon)?$/);
  if (lord) {
    const n = Number(lord[1]);
    if (n < 1 || n > 12) return null;
    const base = lord[3] ? ctx.moonRasi : ctx.lagnaRasi;
    return [RULER[(base + n - 1) % 12]];
  }
  if (KARAKAS.includes(target)) return ctx.karakas[target] ? [ctx.karakas[target]] : [];
  if (target === 'MD Lord') return point.mdPlanet ? [point.mdPlanet] : [];
  if (target === 'AD Lord') return point.adPlanet ? [point.adPlanet] : [];
  if (target === 'PD Lord') return point.pdPlanet ? [point.pdPlanet] : [];
  if (target === 'Benefic planets only') return BENEFICS;
  if (target === 'Malefic planets only') return MALEFICS;
  const div = target.match(/^D(\d+|2_US) Lagna (Lord|Occupier)$/);
  if (div) {
    const chart = ctx.chart.divisionalCharts?.[`D${div[1]}`];
    if (!chart?.lagna) return null;
    if (div[2] === 'Lord') return [RULER[chart.lagna.rasi.index]];
    return chart.houses[0]?.planets.map((p) => p.name).filter((n) => PLANETS.includes(n)) ?? [];
  }
  return null;
}

const nak28FromIndex27 = (i27: number) => NAKSHATRAS_28[i27 <= 20 ? i27 : i27 + 1]; // Abhijit sits after Uttara Ashadha

function findSahama(value: string, ctx: Ctx): Sahama | undefined {
  const v = value.trim().toLowerCase();
  return ctx.sahamas.find((s) => s.name.toLowerCase() === v)
    ?? ctx.sahamas.find((s) => s.label.toLowerCase().replace(/^\d+\.\s*/, '').startsWith(v));
}

/** Checks a rule once; returns a problem description, or null if it's usable. */
function checkTransitRule(r: CustomTransitRule, ctx: Ctx): string | null {
  if (!TARGETS.includes(r.target) && !resolveTarget(r.target, {}, ctx)) return `unknown target "${r.target}"`;
  if (!(REFERENCE_TYPES as readonly string[]).includes(r.referenceType)) return `unknown referenceType "${r.referenceType}"`;
  const allowed = r.referenceType === 'Rasi' ? ['Occupying'] : r.referenceType.startsWith('House') ? ['Occupying', 'House aspect'] : ['Occupying', 'Vedha', 'Latta'];
  if (!allowed.includes(r.relation)) return `relation "${r.relation}" is not used with ${r.referenceType} (use ${allowed.join(' or ')})`;
  const n = Number(r.referenceValue);
  if (r.referenceType.startsWith('House') && !(n >= 1 && n <= 12)) return 'house number must be 1-12';
  if (r.referenceType === 'Nakshatra (SBC 28)' && !(n >= 1 && n <= 28)) return 'SBC nakshatra number must be 1-28 (counted from the birth star)';
  if (r.referenceType === 'Nakshatra (27)' && !(n >= 1 && n <= 27)) return 'nakshatra number must be 1-27 (counted from the birth star)';
  if (r.referenceType === 'Rasi' && !rasiTest(String(r.referenceValue))) return `rasi value must be one of: ${RASI_VALUES.join(', ')}`;
  if (r.referenceType === 'Sahama' && !findSahama(String(r.referenceValue), ctx)) return `unknown Sahama "${r.referenceValue}" (calculated: ${ctx.sahamas.map((s) => s.name).join(', ')})`;
  if (!(r.multiplier > 0)) return 'multiplier must be above 0';
  return null;
}

/** Test for a Rasi value; "Own or Exalted" matches either. */
function rasiTest(value: string): ((planet: string, sign: number) => boolean) | null {
  const parts = alternatives(value);
  if (parts.length > 1) {
    const tests = parts.map(singleRasiTest);
    if (tests.some((t) => !t)) return null;
    return (p, s) => tests.some((t) => t!(p, s));
  }
  return singleRasiTest(value);
}

function singleRasiTest(value: string): ((planet: string, sign: number) => boolean) | null {
  const num = Number(value.match(/^\s*(\d{1,2})/)?.[1]);
  if (num >= 1 && num <= 12) return (_p, sign) => sign === num - 1;
  const v = value.trim().toLowerCase();
  const tests: Record<string, (p: string, s: number) => boolean> = {
    exalted: (p, s) => EXALTATION[p] === s,
    debilitated: (p, s) => EXALTATION[p] !== undefined && (EXALTATION[p] + 6) % 12 === s,
    own: (p, s) => !!OWN_SIGNS[p]?.includes(s),
    moolatrikona: (p, s) => MOOLATRIKONA[p] === s,
    benefic: (_p, s) => BENEFICS.includes(RULER[s]),
    malefic: (_p, s) => MALEFICS.includes(RULER[s]),
    friendly: (p, s) => !!NATURAL_FRIENDS[p]?.includes(RULER[s]),
    enemy: (p, s) => !!NATURAL_ENEMIES[p]?.includes(RULER[s]),
  };
  return tests[v] ?? null;
}

function describeReference(r: CustomTransitRule, ctx: Ctx): string {
  const n = Number(r.referenceValue);
  switch (r.referenceType) {
    case 'House in ascendant chart': return `house ${n} from Lagna (${SIGNS[(ctx.lagnaRasi + n - 1) % 12]})`;
    case 'House in moon chart': return `house ${n} from Moon (${SIGNS[(ctx.moonRasi + n - 1) % 12]})`;
    case 'Nakshatra (SBC 28)': return `nakshatra ${n} from birth star (${NAKSHATRAS_28[(ctx.moon28 + n - 1) % 28]})`;
    case 'Nakshatra (27)': return `nakshatra ${n} from birth star (${nak28FromIndex27((ctx.moon27 + n - 1) % 27)})`;
    case 'Rasi': return alternatives(String(r.referenceValue)).map((v) => { const num = Number(v.match(/^\s*(\d+)/)?.[1]); return num >= 1 && num <= 12 ? SIGNS[num - 1] : `${v.toLowerCase()} sign`; }).join(' or ');
    case 'Sahama': return `${findSahama(String(r.referenceValue), ctx)?.name} Sahama`;
    default: return String(r.referenceValue);
  }
}

type TransitPlanet = { name: string; long: number; speed: number };
function transitPlanets(point: Point): TransitPlanet[] {
  return PLANETS
    .map((name) => ({ name, long: point[`t${name}`], speed: point[`t${name}Speed`] ?? (name === 'Rahu' || name === 'Ketu' ? -0.05 : 1) }))
    .filter((p) => typeof p.long === 'number');
}

function transitMatches(r: CustomTransitRule, tp: TransitPlanet, ctx: Ctx): boolean {
  const sign = Math.floor(tp.long / 30);
  const n = Number(r.referenceValue);
  const vedhaTo = (nak: string) => getVedhaNakshatras(tp.name, tp.long, tp.speed, tp.speed < 0).some((line) => line.includes(nak));
  const nakRelation = (nakName: string, occupies: boolean) =>
    r.relation === 'Occupying' ? occupies : r.relation === 'Vedha' ? vedhaTo(nakName) : r.relation === 'Latta' ? getLatta(tp.name, tp.long) === nakName : false;

  switch (r.referenceType) {
    case 'House in ascendant chart':
    case 'House in moon chart': {
      const base = r.referenceType === 'House in ascendant chart' ? ctx.lagnaRasi : ctx.moonRasi;
      const houseSign = (base + n - 1) % 12;
      return r.relation === 'Occupying' ? sign === houseSign : r.relation === 'House aspect' ? isAspecting(tp.name, sign, houseSign) : false;
    }
    case 'Nakshatra (SBC 28)': {
      const idx = (ctx.moon28 + n - 1) % 28;
      return nakRelation(NAKSHATRAS_28[idx], getNak28Index(tp.long) === idx);
    }
    case 'Nakshatra (27)': {
      const idx = (ctx.moon27 + n - 1) % 27;
      return nakRelation(nak28FromIndex27(idx), Math.floor(tp.long / (360 / 27)) === idx);
    }
    case 'Rasi':
      return r.relation === 'Occupying' && !!rasiTest(String(r.referenceValue))?.(tp.name, sign);
    case 'Sahama': {
      const s = findSahama(String(r.referenceValue), ctx);
      if (!s) return false;
      return nakRelation(NAKSHATRAS_28[getNak28Index(s.longitude)], sign === Math.floor(s.longitude / 30));
    }
    default:
      return false;
  }
}

function dashaLordsFor(level: string, point: Point): string[] | null {
  switch (level) {
    case 'MD': return [point.mdPlanet].filter(Boolean) as string[];
    case 'AD': return [point.adPlanet].filter(Boolean) as string[];
    case 'PD': return [point.pdPlanet].filter(Boolean) as string[];
    case 'Both': return [point.mdPlanet, point.adPlanet].filter(Boolean) as string[];
    case 'Any': return [point.mdPlanet, point.adPlanet, point.pdPlanet].filter(Boolean) as string[];
    default: return null; // SD / PrD aren't in the monthly series
  }
}

export type CustomTimingResult<T> = { points: (T & { timingMultiplier: number; timingBreakdown: { key: string; name: string; value: number }[] })[]; warnings: string[] };

export function evaluateCustomQuestion<T extends Point>(transitData: T[], chart: Chart, question: CustomQuestion): CustomTimingResult<T> {
  const ctx = buildContext(chart);
  const warnings: string[] = [];

  const transitRules = question.transitRules.filter((r, i) => {
    const problem = checkTransitRule(r, ctx);
    if (problem) warnings.push(`Transit rule ${i + 1} skipped: ${problem}.`);
    return !problem;
  });
  const dashaRules = question.dashaRules.filter((r, i) => {
    let problem: string | null = null;
    if (!(DASHA_LEVELS as readonly string[]).includes(r.level)) problem = `unknown level "${r.level}"`;
    else if (r.level === 'SD' || r.level === 'PrD') problem = `${r.level} is finer than the monthly series (use MD, AD, PD, Both or Any)`;
    else if (!TARGETS.includes(r.target) && !resolveTarget(r.target, {}, ctx)) problem = `unknown target "${r.target}"`;
    else if (!(r.multiplier > 0)) problem = 'multiplier must be above 0';
    if (problem) warnings.push(`Dasha rule ${i + 1} skipped: ${problem}.`);
    return !problem;
  });

  const points = transitData.map((point) => {
    const breakdown: { key: string; name: string; value: number }[] = [];
    let dashaBonus = 0;
    for (const r of dashaRules) {
      const planets = resolveTarget(r.target, point, ctx) ?? [];
      const lords = dashaLordsFor(r.level, point) ?? [];
      const hit = lords.find((l) => planets.includes(l));
      if (hit) {
        dashaBonus += r.multiplier - 1;
        const who = r.target === hit ? hit : `${r.target} = ${hit}`;
        breakdown.push({ key: `Custom: dasha ${r.level}`, name: `${r.level === 'Both' ? 'MD/AD' : r.level === 'Any' ? 'MD/AD/PD' : r.level} lord is ${who}`, value: r.multiplier });
      }
    }
    let transitBonus = 0;
    const tps = transitPlanets(point);
    for (const r of transitRules) {
      const planets = resolveTarget(r.target, point, ctx) ?? [];
      for (const tp of tps) {
        if (!planets.includes(tp.name) || !transitMatches(r, tp, ctx)) continue;
        transitBonus += r.multiplier - 1;
        const who = r.target === tp.name ? tp.name : `${tp.name} (${r.target})`;
        breakdown.push({ key: `Custom: ${r.referenceType}`, name: `${who} ${r.relation.toLowerCase()} ${describeReference(r, ctx)}`, value: r.multiplier });
      }
    }
    const dashaMultiplier = 1 + dashaBonus;
    const transitMultiplier = Math.max(0.1, 1 + transitBonus);
    const timingMultiplier = Math.max(0.1, dashaMultiplier * transitMultiplier);
    return { ...point, timingMultiplier, timingBreakdown: breakdown };
  });

  return { points, warnings: [...new Set(warnings)] };
}
