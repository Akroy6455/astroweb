// Marriage timing: scores every 15-day point of a life against the rules the
// texts give. Five groups, each 1 + the sum of its bonuses; the groups multiply.
//   A. Dasha rules          B. Sign transits          C. Exact-degree contacts
//   D. Western directions   E. Year of life (profection, ages the texts name)
import { cite, MARRIAGE_SOURCES } from './sources';
import {
  computeMarriageNatal, houseFrom, navamsaOfLon, norm, sep, signOfLon, fmtDeg, SIGN_NAMES, SIGN_LORD,
  type MarriageChartInput, type MarriageNatal, type Sex,
} from './natal';
import { isAspecting } from '../aspects';
import { computeCharaDasha, charaAt } from './charaDasha';

export interface MarriageOptions {
  enabled: boolean;
  // A. Dasha
  lord7_venus_multiplier: number;
  occupant7_dk_multiplier: number;
  lord2_5_11_multiplier: number;
  phaladeepika_dasha_transit_multiplier: number;
  bphs_antardasha_multiplier: number;
  jupiter_venus_dasha_multiplier: number;
  kp_significator_multiplier: number;
  dasha_portion_multiplier: number;
  chara_dasha_multiplier: number;
  // B. Sign transits
  jupiter_7th_multiplier: number;
  jupiter_7th_lord_multiplier: number;
  double_transit_multiplier: number;
  venus_vivaha_multiplier: number;
  mars_7th_multiplier: number;
  sum_point_jupiter_multiplier: number;
  navamsa_lord_2nd_jupiter_multiplier: number;
  venus_trine_lagna_lord_multiplier: number;
  lagna_lord_in_7th_multiplier: number;
  venus_ashtakavarga_multiplier: number;
  lot_of_wedding_multiplier: number;
  saturn_on_lot_multiplier: number;
  nadi_jupiter_karaka_multiplier: number;
  // C. Exact degree
  exact_jupiter_multiplier: number;
  exact_saturn_multiplier: number;
  exact_nodes_multiplier: number;
  exact_orb_degrees: number;
  // D. Western
  progression_multiplier: number;
  solar_arc_multiplier: number;
  western_orb_degrees: number;
  // E. Year of life
  profection_multiplier: number;
  age_yoga_multiplier: number;
  /** 1 scales the Jupiter and Saturn sign transits by their Ashtakavarga bindus ÷ 4 and the sign's Sarvashtakavarga ÷ 28 (Phaladeepika 23.11, 23.20); 0 turns it off. */
  ashtakavarga_transit_scaling: number;
  /** Whose chart it is: the karakas and the Lot of Wedding differ. */
  chartSex?: Sex;
}

export const DEFAULT_MARRIAGE_OPTIONS: MarriageOptions = {
  enabled: true,
  lord7_venus_multiplier: 1.5,
  occupant7_dk_multiplier: 1.2,
  lord2_5_11_multiplier: 1.2,
  phaladeepika_dasha_transit_multiplier: 1.4,
  bphs_antardasha_multiplier: 1.3,
  jupiter_venus_dasha_multiplier: 1.2,
  kp_significator_multiplier: 1.3,
  dasha_portion_multiplier: 1.15,
  chara_dasha_multiplier: 1.3,
  jupiter_7th_multiplier: 1.3,
  jupiter_7th_lord_multiplier: 1.2,
  double_transit_multiplier: 1.5,
  venus_vivaha_multiplier: 1.2,
  mars_7th_multiplier: 0.8,
  sum_point_jupiter_multiplier: 1.3,
  navamsa_lord_2nd_jupiter_multiplier: 1.15,
  venus_trine_lagna_lord_multiplier: 1.15,
  lagna_lord_in_7th_multiplier: 1.1,
  venus_ashtakavarga_multiplier: 1.1,
  lot_of_wedding_multiplier: 1.15,
  saturn_on_lot_multiplier: 0.9,
  nadi_jupiter_karaka_multiplier: 1.2,
  exact_jupiter_multiplier: 1.25,
  exact_saturn_multiplier: 1.1,
  exact_nodes_multiplier: 1.1,
  exact_orb_degrees: 3,
  progression_multiplier: 1.2,
  solar_arc_multiplier: 1.2,
  western_orb_degrees: 1,
  profection_multiplier: 1.2,
  age_yoga_multiplier: 1.15,
  ashtakavarga_transit_scaling: 1,
  chartSex: 'male',
};

/** Saved settings from before a key existed fall back to its default. */
export function marriageOptions(saved?: Partial<MarriageOptions> | null): MarriageOptions {
  const merged = { ...DEFAULT_MARRIAGE_OPTIONS, ...(saved ?? {}) } as MarriageOptions;
  for (const [k, v] of Object.entries(DEFAULT_MARRIAGE_OPTIONS)) {
    if (typeof v === 'number' && typeof (merged as unknown as Record<string, unknown>)[k] !== 'number') {
      (merged as unknown as Record<string, unknown>)[k] = v;
    }
  }
  if (merged.chartSex !== 'female') merged.chartSex = 'male';
  return merged;
}

export type MarriageGroup = 'A' | 'B' | 'C' | 'D' | 'E';
export const GROUP_NAMES: Record<MarriageGroup, string> = {
  A: 'Dasha', B: 'Sign transits', C: 'Exact degrees', D: 'Western directions', E: 'Year of life',
};
export interface MarriageBreakdownItem { key: string; name: string; value: number; group: MarriageGroup; ref: string }

type Point = {
  date?: string;
  netScore?: number;
  percentage?: number;
  breakdown?: { key: string; name: string; value: number }[];
  mdPlanet?: string;
  adPlanet?: string;
  pdPlanet?: string;
  [field: string]: unknown;
};

/**
 * BPHS ch. 52-60: antardashas whose results include marriage, by mahadasha.
 * Each verse adds a condition on the antardasha lord (a kendra, trikona or the
 * 11th, its own or exaltation sign, or a good house from the dasha lord).
 */
export const BPHS_MARRIAGE_ANTARDASHAS: Record<string, { ad: string; ref: string }[]> = {
  Sun: [
    { ad: 'Moon', ref: '52.4-6' }, { ad: 'Mars', ref: '52 (Mars bhukti)' }, { ad: 'Jupiter', ref: '52.32-33' },
    { ad: 'Saturn', ref: '52 (Saturn bhukti)' }, { ad: 'Mercury', ref: '52.52-53' }, { ad: 'Venus', ref: '52.65-68' },
  ],
  Moon: [{ ad: 'Jupiter', ref: '53.25-28' }, { ad: 'Mercury', ref: '53.42-43' }],
  Mars: [{ ad: 'Moon', ref: '54 (Moon bhukti)' }],
  Rahu: [{ ad: 'Saturn', ref: '55 (Saturn bhukti)' }, { ad: 'Mercury', ref: '55.30-35' }],
  Jupiter: [{ ad: 'Mars', ref: '56.65-66' }],
  Saturn: [{ ad: 'Venus', ref: '57.24-27' }],
  Mercury: [{ ad: 'Moon', ref: '58.26-27' }, { ad: 'Jupiter', ref: '58 (Jupiter bhukti)' }],
  Ketu: [{ ad: 'Mercury', ref: '59 (Mercury bhukti)' }],
  Venus: [{ ad: 'Sun', ref: '60.13-15' }],
};

const KENDRA_TRIKONA_11 = [1, 4, 5, 7, 9, 10, 11];
const YEAR_MS = 365.2422 * 86400000;

function transitLongitudes(point: Point): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
    const v = point[`t${p}`];
    if (typeof v === 'number') out[p] = norm(v);
  }
  return out;
}

/** Index ranges of each run of the same mahadasha and the same antardasha, for "start, middle or end of the period". */
function periodRuns(points: Point[]) {
  const md: { start: number; end: number }[] = new Array(points.length);
  const ad: { start: number; end: number }[] = new Array(points.length);
  const fill = (same: (a: Point, b: Point) => boolean, out: { start: number; end: number }[]) => {
    let s = 0;
    for (let i = 1; i <= points.length; i++) {
      if (i === points.length || !same(points[i], points[i - 1])) {
        for (let j = s; j < i; j++) out[j] = { start: s, end: i - 1 };
        s = i;
      }
    }
  };
  fill((a, b) => a.mdPlanet === b.mdPlanet, md);
  fill((a, b) => a.mdPlanet === b.mdPlanet && a.adPlanet === b.adPlanet, ad);
  return { md, ad };
}

/** Rules that depend only on the birth chart, worked out once. */
export function marriagePlan(natal: MarriageNatal) {
  const lord7 = natal.lord(7);
  const lord1 = natal.lord(1);
  const withLord7 = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']
    .filter(p => p !== lord7 && natal.lon[p] !== undefined && natal.signOf(p) === natal.signOf(lord7));
  const dk = natal.darakaraka;
  const sig7 = [...new Set([...natal.occupants7, ...natal.aspecters7, ...(dk ? [dk] : []), natal.lord2Dispositor, ...withLord7])]
    .filter(p => p !== lord7 && !natal.karakas.includes(p));
  const primary = [...new Set([lord7, ...natal.karakas])];
  const lords2511 = [...new Set([natal.lord(2), natal.lord(5), natal.lord(11)])];
  const jupiterTrines = (s: number) => [s, (s + 4) % 12, (s + 8) % 12];
  const pdJupiterSigns = [...new Set([...jupiterTrines(natal.pd1014.lord7Sign), ...jupiterTrines(natal.pd1014.lord7Nav)])];
  const allSignificators = new Set([...primary, ...sig7, ...lords2511, ...natal.pd1014.planets]);
  const lot = natal.points.find(p => p.id === 'lot-wedding');
  const vivaha = natal.points.find(p => p.id === 'vivaha');
  const sumPoints = natal.points.filter(p => p.id.startsWith('sum-'));
  const desc = norm(natal.asc + 180);
  return {
    lord1, lord7, primary, sig7, lords2511, pdJupiterSigns, allSignificators, lot, vivaha, sumPoints, desc,
    lot7Sign: natal.house7Sign,
    venusSign: natal.signOf('Venus'),
    lord7Sign: natal.signOf(lord7),
    karakaSign: natal.signOf(natal.nadiKaraka),
    /** Targets for exact-degree contacts by slow planets. */
    exactTargets: [
      ...natal.points.map(p => ({ id: p.id, label: p.label, lon: p.longitude, ref: p.ref })),
      { id: 'madhya7', label: '7th bhava madhya', lon: natal.madhya7, ref: cite('BPHS', 'ch. 18') },
      { id: 'venus', label: 'natal Venus', lon: natal.lon.Venus, ref: cite('PD', '10.12') },
      { id: 'lord7', label: `natal 7th lord ${lord7}`, lon: natal.lon[lord7], ref: cite('JP', '14.31') },
      ...(dk && dk !== lord7 && dk !== 'Venus' ? [{ id: 'dk', label: `natal Darakaraka ${dk}`, lon: natal.lon[dk], ref: 'Jaimini (Darakaraka)' }] : []),
    ].filter(t => typeof t.lon === 'number'),
  };
}

/** Jaimini Chara dasha (sign periods), and why a sign gives marriage in it (K.N. Rao). */
export function charaForNatal(natal: MarriageNatal) {
  const chara = natal.birthMs !== null ? computeCharaDasha(natal.lagnaSign, p => (natal.lon[p] !== undefined ? natal.signOf(p) : undefined), natal.birthMs) : null;
  const charaReasons = (s: number) => {
    const why: string[] = [];
    const dk = natal.darakaraka;
    // Occupation only: with Jaimini sign aspects as well, nearly every sign would qualify
    if (dk && natal.signOf(dk) === s) why.push(`holds the Darakaraka ${dk}`);
    for (const k of natal.karakas) if (k !== dk && natal.signOf(k) === s) why.push(`holds ${k}`);
    if (natal.upapada !== null) {
      if (s === natal.upapada) why.push('is the Upapada');
      else if (s === (natal.upapada + 6) % 12) why.push('is 7th from the Upapada');
    }
    return why;
  };
  return { chara, charaReasons };
}

export function scoreMarriageTiming<T extends Point>(
  transitData: T[],
  chart: MarriageChartInput,
  saved?: Partial<MarriageOptions> | null,
): (T & { timingMultiplier: number; timingBreakdown: MarriageBreakdownItem[]; marriageGroups: Record<MarriageGroup, number> })[] {
  const o = marriageOptions(saved);
  const natal = computeMarriageNatal(chart, o.chartSex);
  const plan = marriagePlan(natal);
  const runs = periodRuns(transitData);
  const { chara, charaReasons } = charaForNatal(natal);
  const orbC = Math.max(0.1, o.exact_orb_degrees);
  const orbD = Math.max(0.05, o.western_orb_degrees);
  const touches = (planet: string, from: number, to: number) => from === to || isAspecting(planet, from, to);
  const goodPlace = (p: string, md: string) => {
    const h = natal.houseOf(p);
    const fromMd = houseFrom(natal.signOf(md), natal.signOf(p));
    return KENDRA_TRIKONA_11.includes(h) || natal.dignified(p) || [1, 3, 4, 5, 7, 9, 10, 11].includes(fromMd);
  };

  return transitData.map((point, idx) => {
    const items: MarriageBreakdownItem[] = [];
    const add = (group: MarriageGroup, key: string, name: string, value: number, ref: string) => {
      items.push({ key: `Marriage: ${key}`, name: `${name} (${ref})`, value, group, ref });
    };
    const md = point.mdPlanet, ad = point.adPlanet, pd = point.pdPlanet;
    // The mahadasha or antardasha lord counts in full; the pratyantardasha lord alone counts 0.6
    const dashaWeight = (set: Iterable<string>) => {
      const s = new Set(set);
      if ((md && s.has(md)) || (ad && s.has(ad))) return 1;
      if (pd && s.has(pd)) return 0.6;
      return 0;
    };
    const which = (set: Iterable<string>) => {
      const s = new Set(set);
      return [md, ad, pd].filter((l): l is string => !!l && s.has(l));
    };
    const scaled = (m: number, w: number) => 1 + (m - 1) * w;
    const levelNote = (w: number) => (w < 1 ? ', pratyantar only' : '');

    // ── A. Dasha ───────────────────────────────────────────────────────────
    let w = dashaWeight(plan.primary);
    if (w) add('A', 'Dasha 7th Lord/Venus', `${which(plan.primary).join('/')} period: 7th lord ${plan.lord7}${natal.karakas.length > 1 ? ', Venus or Jupiter (karakas for a woman)' : ' or Venus'}${levelNote(w)}`, scaled(o.lord7_venus_multiplier, w), `${cite('PD', '10.13')}, ${cite('JP', '14.29')}`);
    w = dashaWeight(plan.sig7);
    if (w) add('A', 'Dasha 7th Occupant/DK', `${which(plan.sig7).join('/')} period: in or aspecting the 7th, with the 7th lord, the Darakaraka or the 2nd lord’s dispositor${levelNote(w)}`, scaled(o.occupant7_dk_multiplier, w), `${cite('PD', '10.13')}, ${cite('JP', '14.29')}`);
    w = dashaWeight(plan.lords2511);
    if (w) add('A', 'Dasha Lord (2/5/11)', `${which(plan.lords2511).join('/')} period: lords of the 2nd, 5th and 11th${levelNote(w)}`, scaled(o.lord2_5_11_multiplier, w), 'common practice');

    const tl = transitLongitudes(point);
    const jupSign = tl.Jupiter !== undefined ? signOfLon(tl.Jupiter) : null;
    w = dashaWeight(natal.pd1014.planets);
    if (w && jupSign !== null && plan.pdJupiterSigns.includes(jupSign)) {
      add('A', 'Phaladeepika 10.14', `${which(natal.pd1014.planets).join('/')} period with Jupiter in ${SIGN_NAMES[jupSign]}, trine to the 7th lord’s sign or navamsa${levelNote(w)}`, scaled(o.phaladeepika_dasha_transit_multiplier, w), cite('PD', '10.14'));
    }
    const bphs = md && ad ? BPHS_MARRIAGE_ANTARDASHAS[md]?.find(e => e.ad === ad) : undefined;
    if (bphs && goodPlace(ad!, md!)) {
      add('A', 'BPHS antardasha', `${md}–${ad}: marriage among the results of this antardasha, ${ad} well placed`, o.bphs_antardasha_multiplier, cite('BPHS', bphs.ref));
    }
    const pair = new Set([md, ad]);
    const pairOk = (a: string, b: string) => pair.has(a) && pair.has(b) && a !== b
      && ![6, 8, 12].includes(natal.houseOf(a)) && ![6, 8, 12].includes(natal.houseOf(b))
      && natal.isStrong(a) && natal.isStrong(b);
    if (pairOk('Jupiter', 'Venus')) add('A', 'Jupiter–Venus periods', 'Jupiter and Venus in each other’s periods, both strong and well placed', o.jupiter_venus_dasha_multiplier, cite('UK', 'v. 26-27'));
    else if (pairOk('Mars', 'Jupiter')) add('A', 'Mars–Jupiter periods', 'Mars and Jupiter in each other’s periods, both strong and well placed', o.jupiter_venus_dasha_multiplier, cite('UK', 'v. 31-32'));

    if (natal.kp) {
      const sigOf = (l?: string) => (l ? natal.kp!.significators[l] ?? [] : []);
      const forMarriage = (l?: string) => {
        const h = sigOf(l);
        const good = h.filter(x => [2, 7, 11].includes(x)).length;
        const bad = h.filter(x => [1, 6, 10].includes(x)).length;
        return good > 0 && good > bad;
      };
      const mdOk = forMarriage(md), adOk = forMarriage(ad);
      if (mdOk || adOk) {
        const kw = mdOk && adOk ? 1 : 0.6;
        const names = [mdOk ? md : null, adOk ? ad : null].filter(Boolean).join(' and ');
        add('A', 'KP significators', `${names} signif${mdOk && adOk ? 'y' : 'ies'} houses 2, 7 or 11 more than 1, 6 or 10${kw < 1 ? ' (one of the two period lords)' : ''}`, scaled(o.kp_significator_multiplier, kw), cite('KP'));
      }
    }

    // Jaimini Chara dasha: the sign period, or else its sub-period, connected to the spouse
    if (chara) {
      const ms = point.date ? Date.parse(point.date) : NaN;
      const at = Number.isNaN(ms) ? null : charaAt(chara, ms);
      if (at) {
        const mdWhy = charaReasons(at.md), adWhy = charaReasons(at.ad);
        const w = mdWhy.length ? 1 : adWhy.length ? 0.6 : 0;
        if (w) {
          const [s, why, level] = mdWhy.length ? [at.md, mdWhy, 'period'] as const : [at.ad, adWhy, 'sub-period'] as const;
          add('A', 'Chara dasha', `Chara dasha ${SIGN_NAMES[at.md]}/${SIGN_NAMES[at.ad]}: the ${level} sign ${SIGN_NAMES[s]} ${why.join(', ')}`, scaled(o.chara_dasha_multiplier, w), `${cite('KNRC')}; dasha by ${cite('JAI', '1.1.27-28')}`);
        }
      }
    }

    // Jataka Parijata 14.30: the part of the period that gives the result
    for (const [lord, run] of [[ad, runs.ad[idx]], [md, runs.md[idx]]] as const) {
      if (!lord || !run || !plan.allSignificators.has(lord)) continue;
      const portion = natal.portion[lord];
      if (!portion) continue;
      const len = run.end - run.start + 1;
      const frac = len > 1 ? (idx - run.start) / (len - 1) : 0.5;
      const part = frac < 1 / 3 ? 'start' : frac <= 2 / 3 ? 'middle' : 'end';
      if (portion === 'whole' || portion === part) {
        add('A', 'Dasha portion', `${part} of ${lord}’s ${lord === ad ? 'antardasha' : 'mahadasha'}, the part Jataka Parijata gives a ${portion === 'whole' ? 'benefic with a benefic (the whole period)' : portion === 'start' ? 'benefic in a benefic’s sign' : portion === 'middle' ? 'benefic in a malefic’s sign' : 'malefic in a malefic’s sign'}`, o.dasha_portion_multiplier, cite('JP', '14.30'));
        break;
      }
    }

    // ── B. Sign transits ───────────────────────────────────────────────────
    const satSign = tl.Saturn !== undefined ? signOfLon(tl.Saturn) : null;
    // Phaladeepika 23.11 and 23.20: a transit gives more where the planet has more bindus of its own
    // (4 of 8 is neutral) and the sign more Sarvashtakavarga bindus (28 is the line)
    const avFactor = (planet: string, sign: number | null) => {
      if (!o.ashtakavarga_transit_scaling || sign === null) return { f: 1, note: '' };
      const b = chart.ashtakavarga?.bav?.[planet]?.[sign];
      const sv = chart.ashtakavarga?.sav337?.[sign];
      if (b === undefined && sv === undefined) return { f: 1, note: '' };
      const f = Math.min(2, Math.max(0.25, (b !== undefined ? b / 4 : 1) * (sv !== undefined ? sv / 28 : 1)));
      return { f, note: `; ${[b !== undefined ? `${planet} ${b} bindus` : '', sv !== undefined ? `sign ${sv} SAV` : ''].filter(Boolean).join(', ')}, x${f.toFixed(2)} (${cite('PD', '23.11, 23.20')})` };
    };
    const jAv = avFactor('Jupiter', jupSign);
    const jv = (m: number) => scaled(m, jAv.f);
    if (jupSign !== null) {
      if (touches('Jupiter', jupSign, natal.house7Sign)) add('B', 'Jupiter on 7th', `Jupiter in or aspecting the 7th house, ${SIGN_NAMES[natal.house7Sign]}${jAv.note}`, jv(o.jupiter_7th_multiplier), 'common practice');
      const onLord = touches('Jupiter', jupSign, plan.lord7Sign);
      const onVenus = jupSign === plan.venusSign;
      if (onLord || onVenus) {
        add('B', 'Jupiter on 7th Lord', (onLord
          ? `Jupiter in or aspecting the 7th lord ${plan.lord7}’s sign, ${SIGN_NAMES[plan.lord7Sign]}`
          : `Jupiter in natal Venus’s sign, ${SIGN_NAMES[plan.venusSign]}`) + jAv.note, jv(o.jupiter_7th_lord_multiplier), onVenus ? `${cite('JP', '14.31')}, ${cite('DOR', 'II.5')}` : cite('JP', '14.31'));
      }
      if (satSign !== null) {
        const onHouse = touches('Jupiter', jupSign, natal.house7Sign) && touches('Saturn', satSign, natal.house7Sign);
        const onL = touches('Jupiter', jupSign, plan.lord7Sign) && touches('Saturn', satSign, plan.lord7Sign);
        if (onHouse || onL) {
          const sAv = avFactor('Saturn', satSign);
          const f = (jAv.f + sAv.f) / 2;
          add('B', 'Double Transit', `Jupiter and Saturn both on the ${onHouse ? '7th house' : `7th lord ${plan.lord7}`}${jAv.note ? `; Ashtakavarga x${f.toFixed(2)}, the average of the two (${cite('PD', '23.11, 23.20')})` : ''}`, scaled(o.double_transit_multiplier, f), cite('KNR'));
        }
      }
      const sums = plan.sumPoints.filter(p => signOfLon(p.longitude) === jupSign);
      if (sums.length) {
        const nav = sums.some(p => tl.Jupiter !== undefined && navamsaOfLon(p.longitude) === navamsaOfLon(tl.Jupiter));
        add('B', 'Jupiter on sum point', `Jupiter in ${SIGN_NAMES[jupSign]}, the sign of ${sums.map(s => s.label).join(' and of ')}${nav ? ', in its navamsa too' : ''}${jAv.note}`, jv(o.sum_point_jupiter_multiplier), cite('JP', '14.27'));
      }
      if (jupSign === natal.jpNavLord2nd) add('B', 'Jupiter 2nd from navamsa lord', `Jupiter in ${SIGN_NAMES[jupSign]}, 2nd from where the lord of the Lagna lord’s navamsa sits (the Moon there too picks the day)${jAv.note}`, jv(o.navamsa_lord_2nd_jupiter_multiplier), cite('JP', '14.31'));
      if (touches('Jupiter', jupSign, plan.karakaSign)) add('B', 'Nadi Jupiter on karaka', `Jupiter in or aspecting natal ${natal.nadiKaraka}, the ${o.chartSex === 'female' ? 'husband' : 'wife'} karaka of the Nadi school${jAv.note}`, jv(o.nadi_jupiter_karaka_multiplier), cite('NADI'));
    }
    if (tl.Venus !== undefined) {
      const vSign = signOfLon(tl.Venus);
      const vivahaSign = plan.vivaha ? signOfLon(plan.vivaha.longitude) : null;
      if (vSign === natal.house7Sign || vSign === vivahaSign) add('B', 'Venus Transit', `Venus in the ${vSign === natal.house7Sign ? '7th house' : 'Vivaha Saham’s sign'}`, o.venus_vivaha_multiplier, vSign === natal.house7Sign ? 'common practice' : cite('TAJ'));
      if (natal.venusBav && natal.venusBav[vSign] >= 5) add('B', 'Venus Ashtakavarga', `Venus in ${SIGN_NAMES[vSign]}, ${natal.venusBav[vSign]} bindus in its own Ashtakavarga`, o.venus_ashtakavarga_multiplier, cite('BPHS', '70.34'));
    }
    const trineMover = (['Venus', plan.lord7] as const).find(p => tl[p] !== undefined && natal.lagnaLordTrines.includes(signOfLon(tl[p])));
    if (trineMover) add('B', 'Venus/7th lord trine Lagna lord', `${trineMover} in ${SIGN_NAMES[signOfLon(tl[trineMover])]}, trine to the Lagna lord’s sign or navamsa`, o.venus_trine_lagna_lord_multiplier, `${cite('PD', '10.12')}, ${cite('JP', '14.28')}`);
    if (tl[plan.lord1] !== undefined && signOfLon(tl[plan.lord1]) === natal.house7Sign) add('B', 'Lagna lord in 7th', `Lagna lord ${plan.lord1} passing through the 7th house`, o.lagna_lord_in_7th_multiplier, cite('PD', '10.13'));
    if (tl.Mars !== undefined && signOfLon(tl.Mars) === natal.house7Sign) add('B', 'Mars in 7th', 'Mars passing through the 7th house', o.mars_7th_multiplier, 'common practice');
    if (plan.lot) {
      const lotSign = signOfLon(plan.lot.longitude);
      const aspectsLot = (lon: number) => [4, 5, 7, 9, 10].includes(houseFrom(lotSign, signOfLon(lon)));
      const mover = (['Venus', 'Mars'] as const).find(p => tl[p] !== undefined && aspectsLot(tl[p]));
      const saturnOn = tl.Saturn !== undefined && [4, 5, 9, 10].includes(houseFrom(lotSign, signOfLon(tl.Saturn)));
      if (mover && !saturnOn) add('B', 'Lot of Wedding', `${mover} square, opposite or trine the Lot of Wedding (${SIGN_NAMES[lotSign]})`, o.lot_of_wedding_multiplier, cite('DOR', 'II.5'));
      if (saturnOn) add('B', 'Saturn on Lot', `Saturn square or trine the Lot of Wedding: Dorotheus says the marriage is blocked or short-lived`, o.saturn_on_lot_multiplier, cite('DOR', 'II.5'));
    }

    // ── C. Exact degrees (slow planets on the chart’s marriage points) ──────
    const exact = (planet: string, aspects: number[], m: number, key: string, ref: string, skip: string[] = []) => {
      const t = tl[planet];
      if (t === undefined) return;
      let best: { d: number; label: string; asp: number; ref: string } | null = null;
      for (const target of plan.exactTargets) {
        if (skip.includes(target.id)) continue;
        for (const a of aspects) {
          const d = sep(t, target.lon + a);
          if (d <= orbC && (!best || d < best.d)) best = { d, label: target.label, asp: a, ref: target.ref };
        }
      }
      if (best) {
        const aspName = best.asp === 0 ? 'on' : best.asp === 180 ? 'opposite' : 'trine';
        add('C', key, `${planet} ${aspName} ${best.label}, ${best.d.toFixed(1)}° away`, scaled(m, 1 - best.d / orbC), `${best.ref}; exact degree: ${ref}`);
      }
    };
    exact('Jupiter', [0, 120, 180, 240], o.exact_jupiter_multiplier, 'Exact Jupiter', 'later practice');
    // Dorotheus counts Saturn on the Lot of Wedding against the marriage (group B), so it earns no bonus here
    exact('Saturn', [0, 180], o.exact_saturn_multiplier, 'Exact Saturn', 'later practice', ['lot-wedding']);
    const nodeOn = ['Rahu', 'Ketu'].map(n => ({ n, t: tl[n] })).filter(x => x.t !== undefined);
    let bestNode: { d: number; label: string; n: string; ref: string } | null = null;
    for (const { n, t } of nodeOn) for (const target of plan.exactTargets) {
      const d = sep(t!, target.lon);
      if (d <= orbC && (!bestNode || d < bestNode.d)) bestNode = { d, label: target.label, n, ref: target.ref };
    }
    if (bestNode) add('C', 'Exact nodes', `${bestNode.n} on ${bestNode.label}, ${bestNode.d.toFixed(1)}° away`, scaled(o.exact_nodes_multiplier, 1 - bestNode.d / orbC), `${bestNode.ref}; exact degree: later practice`);

    // ── D. Western: secondary progressions and solar arc ────────────────────
    const natalTargets: Record<string, number | undefined> = {
      Ascendant: natal.asc, Descendant: plan.desc, Midheaven: natal.mc ?? undefined,
      Sun: natal.lon.Sun, Moon: natal.lon.Moon, Venus: natal.lon.Venus, Mars: natal.lon.Mars, Jupiter: natal.lon.Jupiter,
    };
    const progRules: [string, string[]][] = [
      ['Venus', ['Descendant', 'Ascendant', 'Sun', 'Moon', 'Mars', 'Jupiter']],
      ['Moon', ['Venus', 'Descendant']],
      ['Sun', ['Venus', 'Descendant', 'Moon']],
      ['Mars', ['Venus']],
    ];
    let bestProg: { d: number; text: string } | null = null;
    for (const [p, targets] of progRules) {
      const pl = point[`p${p}`];
      if (typeof pl !== 'number') continue;
      for (const tName of targets) {
        const t = natalTargets[tName];
        if (t === undefined) continue;
        const d = sep(pl, t);
        if (d <= orbD && (!bestProg || d < bestProg.d)) bestProg = { d, text: `progressed ${p} on natal ${tName}, ${d.toFixed(2)}° away` };
      }
    }
    if (bestProg) add('D', 'Progression', bestProg.text, scaled(o.progression_multiplier, 1 - bestProg.d / orbD), cite('WEST', 'secondary progressions'));
    const pSun = point.pSun;
    if (typeof pSun === 'number' && natal.lon.Sun !== undefined) {
      const arc = norm(pSun - natal.lon.Sun);
      const directed: [string, number | undefined, string[]][] = [
        ['Venus', natal.lon.Venus, ['Ascendant', 'Descendant', 'Midheaven', 'Sun', 'Moon']],
        ['Ascendant', natal.asc, ['Venus', 'Jupiter']],
        ['Descendant', plan.desc, ['Venus', 'Jupiter']],
        ['Midheaven', natal.mc ?? undefined, ['Venus']],
        ['Sun', natal.lon.Sun, ['Venus']],
      ];
      let bestArc: { d: number; text: string } | null = null;
      for (const [name, base, targets] of directed) {
        if (base === undefined) continue;
        for (const tName of targets) {
          const t = natalTargets[tName];
          if (t === undefined) continue;
          const d = sep(base + arc, t);
          if (d <= orbD && (!bestArc || d < bestArc.d)) bestArc = { d, text: `solar-arc ${name} on natal ${tName}, ${d.toFixed(2)}° away (arc ${arc.toFixed(1)}°)` };
        }
      }
      if (bestArc) add('D', 'Solar arc', bestArc.text, scaled(o.solar_arc_multiplier, 1 - bestArc.d / orbD), cite('WEST', 'solar arc directions'));
    }

    // ── E. Year of life ─────────────────────────────────────────────────────
    const dateMs = point.date ? Date.parse(point.date) : NaN;
    if (natal.birthMs !== null && !Number.isNaN(dateMs) && dateMs >= natal.birthMs) {
      const age = (dateMs - natal.birthMs) / YEAR_MS;
      const completed = Math.floor(age);
      const profSign = (natal.lagnaSign + completed) % 12;
      const hits = [
        profSign === natal.house7Sign ? '7th house' : null,
        profSign === plan.venusSign ? 'natal Venus' : null,
        profSign === plan.lord7Sign && plan.lord7Sign !== natal.house7Sign ? `the 7th lord ${plan.lord7}` : null,
      ].filter(Boolean);
      if (hits.length) add('E', 'Profection', `age ${completed}: the year’s sign (profection / Muntha) is ${SIGN_NAMES[profSign]}, holding the ${hits.join(' and ')}`, o.profection_multiplier, `${cite('WEST', 'annual profections')}, ${cite('TAJ', 'Muntha')}`);
      const yearOfLife = completed + 1;
      const ages = natal.ages.filter(a => a.year === yearOfLife);
      if (ages.length) add('E', 'Age yoga', `year ${yearOfLife} of life (age ${completed}-${yearOfLife}): ${ages.map(a => a.why).join('; ')}`, o.age_yoga_multiplier, [...new Set(ages.map(a => a.ref))].join(', '));
    }

    // ── Combine ─────────────────────────────────────────────────────────────
    const groups: Record<MarriageGroup, number> = { A: 1, B: 1, C: 1, D: 1, E: 1 };
    for (const it of items) groups[it.group] += it.value - 1;
    let total = 1;
    for (const g of Object.keys(groups) as MarriageGroup[]) {
      groups[g] = Math.max(0.1, groups[g]);
      total *= groups[g];
    }
    total = Math.max(0.1, total);
    const percentage = Math.min(100, (point.percentage || 0) * total);
    return {
      ...point,
      netScore: (point.netScore || 0) * total,
      percentage,
      breakdown: [...(point.breakdown || []), ...items.map(({ key, name, value }) => ({ key, name, value }))],
      timingMultiplier: total,
      timingBreakdown: items,
      marriageGroups: groups,
    };
  });
}

/** One-line descriptions of the chart's marriage factors, for the panel and the AI tools. */
export function describeMarriageNatal(natal: MarriageNatal) {
  const plan = marriagePlan(natal);
  return {
    sex: natal.sex,
    lagnaLord: plan.lord1,
    seventhLord: plan.lord7,
    seventhSign: SIGN_NAMES[natal.house7Sign],
    karakas: natal.karakas,
    nadiKaraka: natal.nadiKaraka,
    darakaraka: natal.darakaraka,
    upapada: natal.upapada !== null ? SIGN_NAMES[natal.upapada] : null,
    periodLords: { main: plan.primary, seventh: plan.sig7, lords2511: plan.lords2511, phaladeepika1014: natal.pd1014 },
    jupiterSigns: {
      phaladeepika1014: plan.pdJupiterSigns.map(s => SIGN_NAMES[s]),
      jataka1431: SIGN_NAMES[natal.jpNavLord2nd],
    },
    venusOr7thLordSigns: natal.lagnaLordTrines.map(s => SIGN_NAMES[s]),
    points: natal.points.map(p => ({ label: p.label, position: fmtDeg(p.longitude), ref: p.ref })),
    madhya7: fmtDeg(natal.madhya7),
    kp: natal.kp ? { subLord7: natal.kp.sub7, houses: natal.kp.sub7Houses, promise: natal.kp.promise } : null,
    ages: natal.ages,
    notes: natal.notes,
    signLordOf7: SIGN_LORD[natal.house7Sign],
    chara: (() => {
      const { chara: c, charaReasons } = charaForNatal(natal);
      if (!c || natal.birthMs === null) return null;
      const yearOf = (ms: number) => new Date(ms).getUTCFullYear();
      return {
        direction: c.forward ? 'forward' : 'backward',
        periods: c.periods.filter(p => p.start < natal.birthMs! + 100 * 365.2422 * 86400000).map(p => ({
          sign: SIGN_NAMES[p.sign], from: yearOf(p.start), to: yearOf(p.end), years: p.years, lord: c.lordUsed[p.sign], marriage: charaReasons(p.sign),
        })),
      };
    })(),
  };
}

export const MARRIAGE_METHOD = {
  combination: 'Five groups: A dasha, B sign transits, C exact degrees, D Western directions, E year of life. Within a group the bonuses add (1 + the sum of (multiplier - 1)); the groups multiply into the timing multiplier, which joins the transit multipliers in M.',
  groups: {
    A: 'Periods of the 7th lord and the spouse karakas, of planets in, aspecting or with the 7th lord, the Darakaraka, the 2nd lor’ dispositor, the lords of 2, 5 and 11; Phaladeepika 10.14 (the stronger lords, with Jupiter trine the 7th lord); the BPHS antardashas that name marriage; Uttara Kalamrit’ Jupiter-Venus and Mars-Jupiter periods; KP significators of 2, 7, 11; the part of the period Jataka Parijata 14.30 names; Jaimini Chara dasha periods of signs holding the Darakaraka or a karaka, or of the Upapada or its 7th (K.N. Rao). A pratyantardasha lord alone counts 0.6.',
    B: 'Jupiter on the 7th, the 7th lord, natal Venus, the Jataka Parijata sum points (Lagna lord + 7th lord; Moo’ star lord + 7th lord) and the sign 2nd from the Lagna lor’ navamsa lord; Jupiter and Saturn together (double transit); Venus or the 7th lord trine the Lagna lord; the Lagna lord through the 7th; Venus in signs with 5+ bindus of its Ashtakavarga; Venus or Mars aspecting the Lot of Wedding; Saturn aspecting the Lot (weakens); Mars through the 7th (weakens); Jupiter on the Nadi karaka. The Jupiter and double-transit bonuses are scaled by the planet’s Ashtakavarga bindus ÷ 4 and the sign’s Sarvashtakavarga ÷ 28 (Phaladeepika 23.11, 23.20).',
    C: 'Jupiter, Saturn and the nodes within the orb of the char’ marriage points (sum points, Lot of Wedding, Vivaha Saham, Bhrigu Bindu, 7th bhava madhya, natal Venus, the 7th lord, the Darakaraka); the bonus shrinks with distance.',
    D: 'Secondary progressions (progressed Venus, Moon, Sun, Mars on natal Venus, the angles, the luminaries) and solar arc directions, orb 1 degree by default.',
    E: 'Annual profection (the Tajika Muntha moves the same way) onto the 7th, natal Venus or the 7th lord; the years of life BPHS ch. 18 and Jataka Parijata 14.32 name.',
  },
};

/** The char’ marriage factors, how they are scored and where each rule comes from. */
export function marriageMethodSummary(chart: MarriageChartInput, sex: Sex = 'male', sexAssumed = false) {
  const natal = computeMarriageNatal(chart, sex);
  return {
    sex,
    ...(sexAssumed ? { sexNote: 'No sex was given, so the chart was read as a ma’. Pass sex: "female" for a woman: her karakas are Venus and Jupiter, the Nadi karaka is Mars and the Lot of Wedding is reversed.' } : {}),
    method: MARRIAGE_METHOD,
    factors: describeMarriageNatal(natal),
    sources: Object.values(MARRIAGE_SOURCES).map(s => ({ title: s.title, edition: s.edition, ...(s.url ? { url: s.url } : {}), status: s.checked ? 'read in the text' : 'later practice' })),
  };
}
