import { SIGN_NAMES, listNames, ordinal, signName, type Graha, type YogaChart } from '../chart';
import type { YogaDef, YogaHit } from '../types';

// Bhavartha Ratnakara, chapter 1: combinations that work only for a given ascendant.
// "Associated" in the text is read as conjunction (same sign). Rule numbers follow
// the chapter's own numbering for each ascendant.

type Cond = { text: string; test: (c: YogaChart) => boolean };

const S = (sign: number, ...pl: Graha[]): Cond => ({ text: `${listNames(pl)} in ${signName(sign)}`, test: c => pl.every(n => c.p[n].sign === sign) });
const H = (h: number, ...pl: Graha[]): Cond => ({ text: `${listNames(pl)} in the ${h === 1 ? 'Lagna' : ordinal(h)}`, test: c => pl.every(n => c.p[n].house === h) });
const J = (...pl: Graha[]): Cond => ({ text: `${listNames(pl)} together`, test: c => pl.every(n => c.p[n].sign === c.p[pl[0]].sign) });
const notAsp = (by: Graha, target: Graha): Cond => ({ text: `${target} not aspected by ${by}`, test: c => !c.aspects(by, target) });
const asp = (by: Graha, target: Graha): Cond => ({ text: `${target} aspected by ${by}`, test: c => c.aspects(by, target) });
const anyOf = (...cs: Cond[]): Cond => ({ text: cs.map(x => x.text).join(', or '), test: c => cs.some(x => x.test(c)) });

const [AR, TA, GE, CN, LE, VI, LI, SC, SG, CP, AQ, PI] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

interface BrRule { lagna: number | null; ref: string; kind: 'Raja' | 'Dhana'; conds: Cond[]; result: string; spoil?: Cond; note?: string }

const RULES: BrRule[] = [
  // Aries
  { lagna: AR, ref: '1.1', kind: 'Raja', conds: [J('Sun', 'Moon')], result: 'Raja yoga: the 5th and 4th lords together lift status and comfort.' },
  { lagna: AR, ref: '1.18', kind: 'Raja', conds: [H(1, 'Venus', 'Sun'), notAsp('Jupiter', 'Venus')], result: 'Raja yoga: a strong, attractive personality that wins position.' },
  { lagna: AR, ref: '1.21', kind: 'Raja', conds: [H(1, 'Sun'), S(CN, 'Moon')], result: 'Raja yoga: the exalted Sun in the Lagna with the Moon in its own sign gives authority and public standing.' },
  { lagna: AR, ref: '1.11', kind: 'Raja', conds: [S(CN, 'Mars', 'Jupiter')], result: 'Mars becomes a yogakaraka: drive and good fortune combine in its periods.' },
  { lagna: AR, ref: '1.15', kind: 'Dhana', conds: [S(LI, 'Mars', 'Venus')], result: 'Self-earned wealth.' },
  { lagna: AR, ref: '1.20', kind: 'Dhana', conds: [S(AQ, 'Sun', 'Mercury', 'Venus')], result: 'Riches in the periods and sub-periods of these planets.' },
  // Taurus
  { lagna: TA, ref: '1.5-6', kind: 'Dhana', conds: [J('Jupiter', 'Mercury')], spoil: anyOf(asp('Mars', 'Jupiter'), asp('Mars', 'Mercury')), result: 'Dhana yoga: Jupiter with Mercury gives wealth.', note: 'Destroyed if Mars aspects either planet (1.6).' },
  { lagna: TA, ref: '1.9', kind: 'Dhana', conds: [H(1, 'Mercury', 'Venus'), S(SC, 'Jupiter')], result: 'The Mercury period is fortunate.' },
  { lagna: TA, ref: '1.10', kind: 'Dhana', conds: [H(1, 'Mars', 'Venus'), S(CP, 'Jupiter')], result: 'The periods of Mercury and Jupiter are fortunate.' },
  { lagna: TA, ref: '1.12', kind: 'Dhana', conds: [S(LI, 'Moon', 'Venus'), S(PI, 'Jupiter', 'Mercury')], result: 'Dhana yoga, felt in the Jupiter period.' },
  // Gemini
  { lagna: GE, ref: '1.1', kind: 'Dhana', conds: [S(LE, 'Sun', 'Mercury')], result: 'Fortunate in the Mercury period.' },
  { lagna: GE, ref: '1.2', kind: 'Dhana', conds: [S(CN, 'Venus', 'Moon', 'Mars')], result: 'Wealth in the Venus period.' },
  { lagna: GE, ref: '1.3', kind: 'Dhana', conds: [S(CN, 'Mars'), S(CP, 'Moon', 'Saturn')], result: 'The Mars period brings wealth; the Saturn period is mixed.' },
  { lagna: GE, ref: '1.7', kind: 'Dhana', conds: [S(AQ, 'Saturn'), S(AR, 'Mars', 'Moon')], result: 'A powerful dhana yoga.' },
  // Cancer
  { lagna: CN, ref: '1.6', kind: 'Raja', conds: [S(GE, 'Mercury', 'Venus', 'Moon'), S(CN, 'Jupiter'), S(AR, 'Sun')], result: 'Maha Raja yoga: rise to a ruler’s position.' },
  { lagna: CN, ref: '1.10', kind: 'Raja', conds: [H(1, 'Moon'), anyOf(S(CP, 'Mars'), S(LI, 'Saturn'), S(AR, 'Sun'))], result: 'Raja yoga: the Moon in its own Lagna with an exalted planet gives position and popularity.' },
  { lagna: CN, ref: '1.4', kind: 'Dhana', conds: [S(LE, 'Mars', 'Jupiter', 'Moon'), S(SC, 'Sun', 'Venus')], result: 'Wealthy and fortunate.' },
  { lagna: CN, ref: '1.5', kind: 'Dhana', conds: [S(SC, 'Mercury', 'Venus')], result: 'The Mercury period brings fortune.' },
  { lagna: CN, ref: '1.8', kind: 'Dhana', conds: [S(GE, 'Mercury', 'Venus')], result: 'A fortunate Venus period.' },
  // Leo
  { lagna: LE, ref: '1.1', kind: 'Dhana', conds: [anyOf(J('Sun', 'Mercury', 'Mars'), J('Sun', 'Jupiter', 'Mercury'))], result: 'Wealth.', note: 'The Sun with Mercury alone gives moderate fortune.' },
  { lagna: LE, ref: '1.4', kind: 'Dhana', conds: [H(1, 'Sun', 'Mercury', 'Mars')], result: 'The Mercury period brings much wealth.' },
  // Virgo
  { lagna: VI, ref: '1.1', kind: 'Dhana', conds: [J('Sun', 'Moon', 'Venus')], result: 'Much wealth in the Sun period.' },
  { lagna: VI, ref: '1.4', kind: 'Dhana', conds: [S(SG, 'Jupiter', 'Venus')], result: 'Fortune in the periods and sub-periods of Jupiter and Venus.' },
  // Libra
  { lagna: LI, ref: '1.6', kind: 'Raja', conds: [J('Sun', 'Mercury', 'Saturn'), anyOf({ text: 'joined by the Moon', test: c => c.together('Moon', 'Saturn') }, { text: 'joined by Mars', test: c => c.together('Mars', 'Saturn') })], result: 'Raja yoga.' },
  { lagna: LI, ref: '1.9', kind: 'Raja', conds: [S(LE, 'Mars', 'Mercury'), S(TA, 'Jupiter'), S(GE, 'Saturn')], result: 'Raja yoga.' },
  { lagna: LI, ref: '1.12', kind: 'Raja', conds: [H(1, 'Saturn'), S(CN, 'Moon')], result: 'Raja yoga: the exalted yogakaraka Saturn in the Lagna with the Moon in the 10th.' },
  { lagna: LI, ref: '1.7', kind: 'Dhana', conds: [H(1, 'Sun', 'Venus', 'Mercury')], result: 'Very fortunate and wealthy.' },
  { lagna: LI, ref: '1.8', kind: 'Dhana', conds: [anyOf(H(1, 'Mercury', 'Saturn', 'Venus'), S(AR, 'Moon', 'Mars'))], result: 'A fruitful Mercury period.' },
  { lagna: LI, ref: '1.10', kind: 'Dhana', conds: [H(1, 'Moon'), anyOf(S(VI, 'Jupiter'), S(PI, 'Jupiter'))], result: 'Wealth in the Saturn period.' },
  // Scorpio
  { lagna: SC, ref: '1.1', kind: 'Dhana', conds: [J('Jupiter', 'Mercury')], result: 'Wealth.' },
  { lagna: SC, ref: '1.3', kind: 'Raja', conds: [S(TA, 'Sun', 'Mercury', 'Venus')], result: 'The Mercury period gives fame and power.' },
  { lagna: SC, ref: '1.4', kind: 'Dhana', conds: [S(PI, 'Jupiter', 'Mercury'), S(VI, 'Moon')], result: 'Fortunate.' },
  // Sagittarius
  { lagna: SG, ref: '1.1', kind: 'Dhana', conds: [S(AR, 'Saturn')], result: 'Prosperity in the Saturn period.' },
  { lagna: SG, ref: '1.3', kind: 'Dhana', conds: [S(LE, 'Sun', 'Venus'), S(AQ, 'Saturn')], result: 'Wealth in the Saturn period.' },
  // Capricorn
  { lagna: CP, ref: '1.3', kind: 'Raja', conds: [H(1, 'Venus', 'Mercury'), S(TA, 'Moon'), asp('Jupiter', 'Moon')], result: 'Maharaja yoga: a person of the highest rank.' },
  { lagna: CP, ref: '1.7', kind: 'Raja', conds: [S(CN, 'Moon'), H(1, 'Mars')], result: 'Raja yoga: exalted Mars in the Lagna opposite the Moon in its own sign.' },
  { lagna: CP, ref: '1.5', kind: 'Dhana', conds: [H(1, 'Sun', 'Moon', 'Mercury'), S(SG, 'Mars', 'Venus')], result: 'Replete with wealth.' },
  { lagna: CP, ref: '1.4', kind: 'Dhana', conds: [H(1, 'Jupiter'), S(SC, 'Venus', 'Mars')], result: 'Riches through brothers or associates in the Jupiter period.' },
  { lagna: CP, ref: '1.6', kind: 'Dhana', conds: [S(VI, 'Saturn', 'Mercury')], result: 'Fortune.' },
  // Aquarius
  { lagna: AQ, ref: '1.5', kind: 'Dhana', conds: [S(SG, 'Saturn', 'Venus')], result: 'A fortunate Venus period.' },
  { lagna: AQ, ref: '1.6', kind: 'Dhana', conds: [S(AR, 'Sun', 'Mercury', 'Jupiter')], result: 'Good results, especially in the Sun period.' },
  // Pisces
  { lagna: PI, ref: '1.9', kind: 'Raja', conds: [S(SG, 'Jupiter')], result: 'Raja yoga, which the text calls certain: the Lagna lord in its own sign in the 10th.' },
  { lagna: PI, ref: '1.8', kind: 'Raja', conds: [H(1, 'Mercury', 'Jupiter', 'Moon', 'Mars')], result: 'Fame, power and prosperity in the periods of these planets.' },
  { lagna: PI, ref: '1.4', kind: 'Dhana', conds: [S(AR, 'Moon'), S(CN, 'Mars')], result: 'Wealth in the Moon period.' },
  { lagna: PI, ref: '1.6', kind: 'Dhana', conds: [S(CP, 'Moon', 'Mercury', 'Mars')], result: 'Wealth and vehicles.' },
  { lagna: PI, ref: '1.7', kind: 'Dhana', conds: [H(1, 'Saturn', 'Moon'), S(CP, 'Mars'), S(LE, 'Venus')], result: 'Fortune.' },
  // Any ascendant
  { lagna: null, ref: '12.10', kind: 'Raja', conds: [S(SC, 'Venus', 'Jupiter')], result: 'Raja yoga in the Venus period.' },
  { lagna: null, ref: '2.5', kind: 'Dhana', conds: [{ text: 'Jupiter with the 2nd lord and Mercury', test: c => c.lordOf(2) !== 'Jupiter' && c.lordOf(2) !== 'Mercury' && c.together('Jupiter', c.lordOf(2)) && c.together('Jupiter', 'Mercury') }], result: 'Always fortunate in money matters.' },
];

/** Pisces 1.10: the seven planets each in a set sign; the yoga holds with one or two missing. */
const PISCES_SEVEN: [Graha, number][] = [['Moon', TA], ['Sun', LE], ['Mercury', VI], ['Venus', LI], ['Jupiter', SG], ['Saturn', AQ], ['Mars', CP]];

export const LAGNA: YogaDef[] = [
  ...RULES.map((r): YogaDef => ({
    id: `br-${r.lagna === null ? 'any' : SIGN_NAMES[r.lagna].toLowerCase()}-${r.ref.replace(/[^0-9]+/g, '-')}`,
    name: `${r.lagna === null ? 'Any ascendant' : `${SIGN_NAMES[r.lagna]} ascendant`}: ${r.conds.map(x => x.text).join('; ')}`,
    category: 'Lagna',
    rule: `${r.lagna === null ? '' : `${SIGN_NAMES[r.lagna]} rising. `}${r.conds.map(x => x.text).join('; ')}.`,
    result: /^(Raja|Dhana|Maha)/.test(r.result) ? r.result : `${r.kind} yoga: ${r.result[0].toLowerCase()}${r.result.slice(1)}`,
    sources: [{ src: 'BR', ref: r.ref }],
    variant: r.note,
    detect: (c): YogaHit | null => {
      if (r.lagna !== null && c.lagnaSign !== r.lagna) return null;
      if (!r.conds.every(x => x.test(c))) return null;
      const why = `${r.lagna !== null ? `${signName(c.lagnaSign)} rising; ` : ''}${r.conds.map(x => x.text).join('; ')}.`;
      if (r.spoil?.test(c)) return { why, strength: 'cancelled', caveat: r.note };
      return { why, label: r.kind };
    },
  })),
  {
    id: 'br-pisces-1-10', name: 'Pisces ascendant: the seven planets in their set signs', category: 'Lagna',
    rule: 'Pisces rising, with the Moon in Taurus, Sun in Leo, Mercury in Virgo, Venus in Libra, Jupiter in Sagittarius, Saturn in Aquarius and Mars in Capricorn. The text keeps the result when one or two are missing.',
    result: 'Raja yoga. Much fortune and lasting prosperity.',
    sources: [{ src: 'BR', ref: '1.10' }],
    detect: c => {
      if (c.lagnaSign !== PI) return null;
      const ok = PISCES_SEVEN.filter(([n, s]) => c.p[n].sign === s);
      if (ok.length < 5) return null;
      const miss = PISCES_SEVEN.filter(x => !ok.includes(x)).map(([n]) => n);
      return { why: `Pisces rising; ${ok.map(([n, s]) => `${n} in ${signName(s)}`).join(', ')}.`, strength: ok.length === 7 ? 'full' : 'partial', caveat: miss.length ? `${listNames(miss)} not in place.` : undefined };
    },
  },
];
