// Nadi readings for the Yog (Results) tab: the Bhrigu Sutras' planet-in-house results,
// and the Bhrigu Nandi Nadi method as R.G. Rao states it ("take the karaka of the matter,
// consider the houses next to it and the seventh from it", and time events by Jupiter's
// transit over the natal planets). Pure functions, loaded only when asked for.
import { isAspecting } from '../aspects';
import { BHRIGU_SUTRAS, type Cond, type SutraEntry } from './bhriguSutras';
import { DK_POINTS, DK_RULES, type DkCtx } from './devaKeralam';

export { BHRIGU_SUTRAS_SOURCE } from './bhriguSutras';
export { DEVA_KERALAM_SOURCE } from './devaKeralam';

export const BNN_SOURCE = {
  title: 'Bhrigu Nandi Nadi',
  edition: 'R.G. Rao (archive.org, "bhrigu-nandi-nadi"): the karaka method of the introduction and its worked chart',
  url: 'https://archive.org/details/bhrigu-nandi-nadi',
};

export interface NadiChartInput {
  lagna?: { longitude?: number } | null;
  positions?: { name: string; longitude: number }[];
  jd?: number;
  jupiterIngresses?: { jd: number; sign: number }[];
  specialLagnas?: { arudhaLagna?: { rasi?: { index: number } } | null } | null;
  dasha?: { planet: string; start: string; pravesh?: { rasi?: { index: number } } }[];
}

const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const LORD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const EXALT: Record<string, number> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const OWN: Record<string, number[]> = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };
const NINE = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];

export interface SutraReading { id: string; planet: string; house: number; sign: string; ref: string; text: string; applies: string[] }

export interface KarakaLink { karaka: string; role: string; sign: string; with: string[]; second: string[]; twelfth: string[]; seventh: string[]; text: string }
export interface JupiterContact { planet: string; role: string; sign: string; ages: number[] }
export interface DkReading { vol: number; ref: string; title: string; text: string; applies: string[] }
export interface DkPoint { vol: number; ref: string; lords: string; position: string; planets: string[]; text: string; trines: boolean }
export interface DkDasha { planet: string; start: string; natalSign: string; transitSign: string; good: boolean }
export interface NadiReadings {
  sutras: SutraReading[]; karakas: KarakaLink[]; jupiter: JupiterContact[]; sex: 'male' | 'female';
  devaKeralam: { rules: DkReading[]; points: DkPoint[]; dashas: DkDasha[] };
}

/** What each planet stands for in the Bhrigu Nandi Nadi readings of R.G. Rao's book. */
export function nadiRoles(sex: 'male' | 'female'): Record<string, string> {
  return {
    Sun: 'father, authority',
    Moon: 'mother, mind',
    Mars: sex === 'female' ? 'husband, energy, siblings' : 'brothers, energy, land',
    Mercury: 'education, speech, trade',
    Jupiter: sex === 'female' ? 'children, wisdom' : 'the native himself, wisdom',
    Venus: sex === 'female' ? 'the native herself, comforts, money' : 'wife, money, comforts',
    Saturn: 'work, livelihood, duty',
    Rahu: 'obstacles, the foreign, the sudden',
    Ketu: 'detachment, spirituality, obstruction',
  };
}

export function nadiReadings(chart: NadiChartInput, sex: 'male' | 'female' = 'male'): NadiReadings {
  const lon: Record<string, number> = {};
  for (const p of chart.positions ?? []) lon[p.name] = ((p.longitude % 360) + 360) % 360;
  const empty = { sutras: [], karakas: [], jupiter: [], sex, devaKeralam: { rules: [], points: [], dashas: [] } };
  if (chart.lagna?.longitude === undefined || lon.Sun === undefined) return empty;
  const lagna = Math.floor((((chart.lagna.longitude % 360) + 360) % 360) / 30);
  const signOf = (p: string) => Math.floor(lon[p] / 30);
  const houseOf = (p: string) => ((signOf(p) - lagna + 12) % 12) + 1;
  const waxing = lon.Moon !== undefined && ((lon.Moon - lon.Sun + 360) % 360) < 180;
  const malefics = ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'];
  const benefics = ['Jupiter', 'Venus', 'Mercury', ...(waxing ? ['Moon'] : [])];
  const others = (p: string) => NINE.filter(q => q !== p && lon[q] !== undefined && !(p === 'Rahu' && q === 'Ketu') && !(p === 'Ketu' && q === 'Rahu'));
  const withP = (p: string) => others(p).filter(q => signOf(q) === signOf(p));
  const aspectsP = (p: string) => others(p).filter(q => signOf(q) !== signOf(p) && isAspecting(q, signOf(q), signOf(p)));
  const dignity = (p: string) => (EXALT[p] === signOf(p) ? 'exalted' : (OWN[p] ?? []).includes(signOf(p)) ? 'own' : EXALT[p] !== undefined && (EXALT[p] + 6) % 12 === signOf(p) ? 'debilitated' : null);
  const lordOf = (h: number) => LORD[(lagna + h - 1) % 12];
  const lordStrong = (h: number) => { const l = lordOf(h); return dignity(l) === 'exalted' || dignity(l) === 'own'; };
  const lordWeak = (h: number) => { const l = lordOf(h); return dignity(l) === 'debilitated' || [6, 8, 12].includes(houseOf(l)); };

  const test = (c: Cond, p: string, h: number): boolean => {
    const d = dignity(p);
    if (c === 'exalted') return d === 'exalted';
    if (c === 'own') return d === 'own';
    if (c === 'ownOrExalted') return d === 'own' || d === 'exalted';
    if (c === 'debilitated') return d === 'debilitated';
    if (c === 'withMalefic') return withP(p).some(q => malefics.includes(q));
    if (c === 'withBenefic') return withP(p).some(q => benefics.includes(q));
    if (c === 'twoBenefics') return withP(p).filter(q => benefics.includes(q)).length >= 2;
    if (c === 'aspectedByBenefic') return aspectsP(p).some(q => benefics.includes(q));
    if (c === 'aspectedByMalefic') return aspectsP(p).some(q => malefics.includes(q));
    if (c === 'maleficInfluence') return [...withP(p), ...aspectsP(p)].some(q => malefics.includes(q)) || malefics.slice(0, 3).includes(LORD[signOf(p)]);
    if (c === 'beneficInfluence') return [...withP(p), ...aspectsP(p)].some(q => benefics.includes(q));
    if (c === 'inMaleficSign') return ['Sun', 'Mars', 'Saturn'].includes(LORD[signOf(p)]);
    if (c === 'waxing') return waxing;
    if (c === 'waning') return !waxing;
    if (c === 'lordStrong') return lordStrong(h);
    if (c === 'lordWeak') return lordWeak(h);
    if (c.startsWith('with:')) return withP(p).includes(c.slice(5));
    if (c.startsWith('aspectedBy:')) return aspectsP(p).includes(c.slice(11));
    if (c.startsWith('sign:')) return c.slice(5).split(',').includes(SIGNS[signOf(p)]);
    return false;
  };

  // Bhrigu Sutras
  const sutras: SutraReading[] = [];
  for (const p of NINE) {
    if (lon[p] === undefined) continue;
    const h = houseOf(p);
    const entry: SutraEntry | undefined = BHRIGU_SUTRAS.find(e => e.planet === (p === 'Ketu' ? 'Rahu' : p) && e.house === h);
    if (!entry) continue;
    const applies = (entry.variants ?? []).filter(v => v.when.every(c => test(c, p, h))).map(v => v.text);
    sutras.push({ id: `bs-${p}-${h}`, planet: p, house: h, sign: SIGNS[signOf(p)], ref: entry.ref, text: entry.text, applies });
  }

  // Bhrigu Nandi Nadi: each karaka with the planets in its sign, next to it and opposite it
  const roles = nadiRoles(sex);
  const order = sex === 'female' ? ['Venus', 'Mars', 'Jupiter', 'Saturn', 'Sun', 'Moon', 'Mercury'] : ['Jupiter', 'Venus', 'Saturn', 'Sun', 'Moon', 'Mars', 'Mercury'];
  const at = (k: string, off: number) => NINE.filter(q => q !== k && lon[q] !== undefined && signOf(q) === (signOf(k) + off) % 12);
  const label = (qs: string[]) => qs.map(q => `${q} (${roles[q]})`).join(', ');
  const karakas: KarakaLink[] = order.filter(k => lon[k] !== undefined).map(k => {
    const w = at(k, 0), s2 = at(k, 1), s12 = at(k, 11), s7 = at(k, 6);
    const parts = [
      w.length ? `joined by ${label(w)}` : '',
      s2.length ? `with ${label(s2)} in the next sign` : '',
      s12.length ? `${label(s12)} in the sign before` : '',
      s7.length ? `${label(s7)} opposite` : '',
    ].filter(Boolean);
    return {
      karaka: k, role: roles[k], sign: SIGNS[signOf(k)], with: w, second: s2, twelfth: s12, seventh: s7,
      text: parts.length
        ? `${k} (${roles[k]}) in ${SIGNS[signOf(k)]}: ${parts.join('; ')}. The Nadi reads these matters together.`
        : `${k} (${roles[k]}) in ${SIGNS[signOf(k)]} stands alone: no planet in its sign, next to it or opposite it.`,
    };
  });

  // Jupiter's contacts with the natal planets (the ages it enters each planet's sign)
  const jupiter: JupiterContact[] = [];
  if (chart.jd && chart.jupiterIngresses?.length) {
    for (const p of NINE) {
      if (lon[p] === undefined) continue;
      const ages: number[] = [];
      let lastJd = -Infinity;
      for (const ing of chart.jupiterIngresses) {
        if (ing.sign !== signOf(p) || ing.jd - lastJd < 400) { if (ing.sign === signOf(p)) lastJd = ing.jd; continue; }
        lastJd = ing.jd;
        const age = Math.floor((ing.jd - chart.jd) / 365.25);
        if (age <= 84) ages.push(age);
      }
      // Born with Jupiter already in that sign
      if (signOf('Jupiter') === signOf(p) && !ages.includes(0)) ages.unshift(0);
      jupiter.push({ planet: p, role: p === 'Jupiter' ? 'its own natal place' : roles[p], sign: SIGNS[signOf(p)], ages });
    }
  }
  // Deva Keralam
  const nav = (p: string) => Math.floor(lon[p] / (30 / 9)) % 12;
  const ctx: DkCtx = {
    lagna, sign: signOf, nav, house: houseOf, lord: lordOf, has: p => lon[p] !== undefined,
    with: withP, aspectedBy: aspectsP,
    isMalefic: p => malefics.includes(p), isBenefic: p => benefics.includes(p),
    exalted: p => dignity(p) === 'exalted', debilitated: p => dignity(p) === 'debilitated',
    strong: p => dignity(p) === 'exalted' || dignity(p) === 'own',
    arudhaLagna: chart.specialLagnas?.arudhaLagna?.rasi?.index ?? null,
    signLord: x => LORD[x], aspectsSign: (p, x) => lon[p] !== undefined && isAspecting(p, signOf(p), x),
    nak: p => Math.floor(lon[p] / (360 / 27)),
    navLagna: Math.floor((((chart.lagna!.longitude! % 360) + 360) % 360) / (30 / 9)) % 12,
  };
  const rules: DkReading[] = [];
  for (const rule of DK_RULES) {
    let ok = false;
    try { ok = rule.test(ctx); } catch { ok = false; }
    if (!ok) continue;
    const applies = (rule.extra ?? []).filter(e => { try { return e.test(ctx); } catch { return false; } }).map(e => e.text);
    rules.push({ vol: rule.vol, ref: rule.ref, title: rule.title, text: rule.text, applies });
  }
  const fmt = (l: number) => { const x = ((l % 360) + 360) % 360; const d = x % 30; return `${Math.floor(d)}°${String(Math.floor((d % 1) * 60)).padStart(2, '0')}′ ${SIGNS[Math.floor(x / 30)]}`; };
  const points: DkPoint[] = DK_POINTS.map(pt => ({
    vol: pt.vol, ref: pt.ref, lords: pt.lords.map(h => `${ORD[h]} (${lordOf(h)})`).join(' + '),
    position: fmt(pt.lords.reduce((a, h) => a + (lon[lordOf(h)] ?? 0), 0)),
    planets: pt.planets, text: pt.text, trines: !!pt.trines,
  }));
  const birthMs = chart.jd ? (chart.jd - 2440587.5) * 86400000 : null;
  const dashas: DkDasha[] = (chart.dasha ?? [])
    .filter(md => md.pravesh?.rasi && lon[md.planet] !== undefined && (birthMs === null || Date.parse(md.start) > birthMs + 86400000))
    .map(md => ({ planet: md.planet, start: md.start, natalSign: SIGNS[signOf(md.planet)], transitSign: SIGNS[md.pravesh!.rasi!.index], good: md.pravesh!.rasi!.index === signOf(md.planet) }));

  return { sutras, karakas, jupiter, sex, devaKeralam: { rules, points, dashas } };
}

export const houseOrdinal = (h: number) => ORD[h];
