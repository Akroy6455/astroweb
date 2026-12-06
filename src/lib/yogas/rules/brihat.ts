// Varahamihira's yogas. Brihat Jataka (BJ) gives his birth-chart yogas: Raja (ch. 11),
// Nabhasa (12), Moon (13), two-planet (14) and ascetic (15). Brihat Samhita (BS) is
// mostly mundane; its one birth-chart yoga chapter is the Pancha Mahapurusha (ch. 69).
//
// New rules live here. Where BJ or BS repeats a rule the engine already has from BPHS,
// Saravali or Phaladeepika, VARAHAMIHIRA_CITATIONS adds the citation (and any
// difference) to that card instead of a duplicate.

import { SEVEN, listNames, ordinal, signName, type Seven, type YogaChart } from '../chart';
import type { SourceRef, YogaDef, YogaHit } from '../types';

// ---------------------------------------------------------------------------
// Dvigraha: two planets in one sign (BJ ch. 14)

const PAIRS: [Seven, Seven, string][] = [
  ['Sun', 'Moon', 'Skilled with machines and stonework (the commentator reads engines of war).'],
  ['Sun', 'Mars', 'Drawn into wrongdoing; bold but given to reckless or sinful acts.'],
  ['Sun', 'Mercury', 'Able and intelligent at work; well known and comfortable.'],
  ['Sun', 'Jupiter', 'Harsh in manner; works under or for others.'],
  ['Sun', 'Venus', 'Earns through the stage, public shows or weapons.'],
  ['Sun', 'Saturn', 'Skilled in metalwork and pottery.'],
  ['Moon', 'Mars', 'Trades in crafts, liquor and wares; causes the mother trouble.'],
  ['Moon', 'Mercury', 'Sweet-spoken, a skilled interpreter of texts; liked and known.'],
  ['Moon', 'Jupiter', 'Overcomes rivals, a leading figure in the family; wealthy, though changeable in views.'],
  ['Moon', 'Venus', 'Works with cloth: weaving, tailoring, dyeing or the cloth trade.'],
  ['Moon', 'Saturn', 'The text reads it as the mother having married more than once; burdens around the mother and early home.'],
  ['Mars', 'Mercury', 'Deals in roots, fruit and oils, or in crafts; skilled at contests and duels.'],
  ['Mars', 'Jupiter', 'Head of a town, a ruler, or a wealthy and learned priest.'],
  ['Mars', 'Venus', 'Herds cattle or wrestles; clever, but given to affairs and gambling.'],
  ['Mars', 'Saturn', 'Sorrow, untruthfulness and low regard from others.'],
  ['Mercury', 'Jupiter', 'Fond of music and dance; skilled in contests.'],
  ['Mercury', 'Venus', 'Eloquent; holds authority over lands and people.'],
  ['Mercury', 'Saturn', 'Clever at deceiving; ignores the advice of teachers.'],
  ['Jupiter', 'Venus', 'Learned and wealthy, with a good spouse and many virtues.'],
  ['Jupiter', 'Saturn', 'A barber, potter or cook: trades of service.'],
  ['Venus', 'Saturn', 'Weak-sighted; gains through a friendship with a young woman; skilled in writing and painting.'],
];

const DVIGRAHA: YogaDef[] = PAIRS.map(([a, b, result]) => ({
  id: `bj-dvigraha-${a.toLowerCase()}-${b.toLowerCase()}`,
  name: `${a} and ${b} together`,
  category: 'Dvigraha',
  rule: `${a} and ${b} in the same sign.`,
  result,
  sources: [{ src: 'BJ', ref: '14.1-5' }],
  variant: 'BJ 14.5: when three or more planets share a sign, read every pair among them. Jataka Parijata gives separate results for groups of three to six, which are not used here.',
  detect: (c: YogaChart): YogaHit | null => {
    if (!c.together(a, b)) return null;
    const s = c.p[a].sign;
    const others = c.occupants(s).filter(n => n !== a && n !== b);
    return {
      why: `${a} and ${b} are together in ${signName(s)} (${ordinal(c.p[a].house)} house)${others.length ? `, with ${listNames(others)} also there, so each pair is read (BJ 14.5)` : ''}.`,
    };
  },
}));

// ---------------------------------------------------------------------------
// Raja yogas (BJ ch. 11)

const [AR, TA, GE, CN, LE, VI, LI, SC, SG, CP, AQ, PI] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

interface Combo {
  ref: string;
  /** Allowed Lagna signs (any when absent). */
  lagna?: number[];
  signs?: Partial<Record<Seven, number>>;
  houses?: Partial<Record<Seven, number>>;
  /** The remaining planets, each in one of these houses. */
  others?: { planets: Seven[]; houses: number[] };
  /** Only for one born to a royal family; otherwise wealth (BJ 11.13). */
  royal: boolean;
  note?: string;
}

const COMBOS: Combo[] = [
  { ref: '11.4', lagna: [AQ, AR, TA], signs: { Saturn: AQ, Sun: AR, Moon: TA, Mercury: GE, Jupiter: LE, Mars: SC }, royal: false },
  { ref: '11.4', lagna: [LI, TA], signs: { Saturn: LI, Moon: TA, Sun: VI, Mercury: VI, Venus: LI, Mars: AR, Jupiter: CN }, royal: false },
  { ref: '11.5', lagna: [CP], signs: { Mars: CP, Saturn: CP, Sun: SG, Moon: SG }, royal: false },
  { ref: '11.5', lagna: [CP], signs: { Mars: CP, Moon: CP, Sun: SG }, royal: false },
  { ref: '11.5', lagna: [AR], signs: { Sun: AR, Saturn: LI, Moon: LI, Jupiter: SG }, royal: false },
  { ref: '11.6', lagna: [TA], signs: { Moon: TA, Sun: LE, Jupiter: SC, Saturn: AQ }, royal: false },
  { ref: '11.6', lagna: [CP], houses: { Saturn: 1, Moon: 3, Mars: 6, Mercury: 9, Jupiter: 12 }, royal: false },
  { ref: '11.7', lagna: [PI], signs: { Venus: PI, Moon: SG, Jupiter: SG, Mars: CP }, royal: false },
  { ref: '11.7', lagna: [VI], signs: { Mercury: VI, Moon: SG, Jupiter: SG, Mars: CP }, royal: false },
  { ref: '11.7', lagna: [VI], houses: { Mercury: 1, Mars: 5, Saturn: 5, Moon: 4, Jupiter: 4, Venus: 4 }, royal: false },
  { ref: '11.8', lagna: [PI], signs: { Moon: PI, Saturn: AQ, Mars: CP, Sun: LE }, royal: false },
  { ref: '11.8', lagna: [AR, CN], signs: { Mars: AR, Jupiter: CN }, royal: false },
  { ref: '11.9', lagna: [CN], signs: { Jupiter: CN, Moon: TA, Venus: TA, Mercury: TA, Sun: AR }, royal: false },
  { ref: '11.10', lagna: [CP], signs: { Saturn: CP, Mars: AR, Moon: CN, Sun: LE, Mercury: GE, Venus: LI }, royal: false, note: 'The verse says Aries, Cancer and Leo hold their own lords; read here as Mars, the Moon and the Sun there.' },
  { ref: '11.11', lagna: [VI], signs: { Mercury: VI, Venus: GE, Moon: PI, Jupiter: PI, Mars: CP, Saturn: CP }, royal: false },
  { ref: '11.14', lagna: [AR], signs: { Sun: AR, Moon: AR, Mars: CP, Saturn: AQ, Jupiter: SG }, royal: true },
  { ref: '11.15', lagna: [AQ], houses: { Venus: 4, Moon: 9 }, others: { planets: ['Sun', 'Mars', 'Mercury', 'Jupiter', 'Saturn'], houses: [3, 1, 11] }, royal: true, note: 'One of two readings: Aquarius rising, Venus in its own Taurus.' },
  { ref: '11.15', lagna: [CN], houses: { Venus: 4, Moon: 9 }, others: { planets: ['Sun', 'Mars', 'Mercury', 'Jupiter', 'Saturn'], houses: [3, 1, 11] }, royal: true, note: 'One of two readings: Cancer rising, Venus in its own Libra.' },
  { ref: '11.16', houses: { Mercury: 1, Jupiter: 9 }, royal: true, note: 'The other planets may be anywhere, as the commentator reads it. Mercury must be strong (not combust).' },
  { ref: '11.16', houses: { Mercury: 1, Venus: 9 }, royal: true, note: 'The other planets may be anywhere, as the commentator reads it. Mercury must be strong (not combust).' },
  { ref: '11.17', lagna: [TA], signs: { Moon: TA }, houses: { Jupiter: 2, Saturn: 6 }, others: { planets: ['Sun', 'Mars', 'Mercury', 'Venus'], houses: [11] }, royal: true },
  { ref: '11.17', houses: { Jupiter: 4, Sun: 10, Moon: 10, Saturn: 1 }, others: { planets: ['Mars', 'Mercury', 'Venus'], houses: [11] }, royal: true },
  { ref: '11.18', houses: { Moon: 10, Saturn: 11, Jupiter: 1, Mercury: 2, Mars: 2, Sun: 4, Venus: 4 }, royal: true },
  { ref: '11.18', houses: { Mars: 1, Saturn: 1, Moon: 4, Jupiter: 7, Venus: 9, Sun: 10, Mercury: 11 }, royal: true },
];

function comboHolds(c: YogaChart, k: Combo): boolean {
  if (k.lagna && !k.lagna.includes(c.lagnaSign)) return false;
  for (const [pl, s] of Object.entries(k.signs ?? {}) as [Seven, number][]) if (c.p[pl].sign !== s) return false;
  for (const [pl, h] of Object.entries(k.houses ?? {}) as [Seven, number][]) if (c.p[pl].house !== h) return false;
  if (k.others && !k.others.planets.every(pl => k.others!.houses.includes(c.p[pl].house))) return false;
  if (k.ref === '11.16' && c.isCombust('Mercury')) return false;
  return true;
}

function comboText(c: YogaChart, k: Combo): string {
  const parts: string[] = [];
  for (const pl of Object.keys({ ...k.signs, ...k.houses }) as Seven[]) parts.push(`${pl} in ${signName(c.p[pl].sign)} (${ordinal(c.p[pl].house)})`);
  if (k.others) parts.push(`${listNames(k.others.planets)} in the ${listNames(k.others.houses.map(ordinal))}`);
  return `${signName(c.lagnaSign)} rising; ${parts.join(', ')}.`;
}

const FOUR: Seven[] = ['Sun', 'Mars', 'Jupiter', 'Saturn'];
const EXALT_SIGN: Record<Seven, number> = { Sun: AR, Moon: TA, Mars: CP, Mercury: VI, Jupiter: CN, Venus: PI, Saturn: LI };

const RAJA: YogaDef[] = [
  {
    id: 'bj-royal-combinations', name: 'Varahamihira’s royal combinations', category: 'Raja',
    rule: 'One of the specific placements Brihat Jataka 11.4-11 and 11.14-18 lists (a given rising sign with given planets in given signs or houses).',
    result: 'Kingship or high authority. The combinations of 11.4-11 raise even one of humble birth; those of 11.14-18 give rule to one of royal birth and wealth to others.',
    sources: [{ src: 'BJ', ref: '11.4-11, 11.14-18' }],
    variant: 'BJ 11.19: the results come in the dasha of planets in the 10th or the Lagna (else the strongest planet). Rule may be lost in the dasha of a planet in an enemy or debilitation sign and regained if that planet is weak. BJ 11.20 is left out: the translator notes its placement is impossible as written.',
    detect: c => {
      const hits: YogaHit[] = [];
      for (const k of COMBOS) {
        if (!comboHolds(c, k)) continue;
        hits.push({
          label: `BJ ${k.ref}`,
          why: comboText(c, k),
          strength: k.royal ? 'partial' : 'full',
          caveat: [k.royal ? 'BJ 11.13: royal rank for one born to it; for others, wealth.' : '', k.note ?? ''].filter(Boolean).join(' ') || undefined,
        });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'bj-exalted-moolatrikona', name: 'Strong planets exalted or in moolatrikona (Varahamihira)', category: 'Raja',
    rule: 'Three or more strong planets in exaltation or moolatrikona signs; five or more for one not of royal birth.',
    result: 'Three or four such planets: royal rank for one born to it, wealth for others. Five or more: a ruler whatever the family.',
    sources: [{ src: 'BJ', ref: '11.1, 11.13' }],
    variant: 'BJ 11.1 records the Yavanas’ view that three exalted malefics make a harsh king, and Jeevasarma’s that they never do. Strength is taken here as not combust; BJ does not define it in this chapter.',
    detect: c => {
      const list = SEVEN.filter(n => (c.isExalted(n) || c.isMoolatrikona(n)) && !c.isCombust(n));
      if (list.length < 3) return null;
      const why = `${listNames(list)} ${list.length === 1 ? 'is' : 'are'} exalted or in moolatrikona and not combust.`;
      return list.length >= 5 ? { why } : { why, strength: 'partial', caveat: 'BJ 11.13: with fewer than five, royal rank only for one of royal birth; others gain wealth.' };
    },
  },
  {
    id: 'bj-four-exalted', name: 'Sun, Mars, Jupiter or Saturn exalted and rising', category: 'Raja',
    rule: 'Three or four of the Sun, Mars, Jupiter and Saturn exalted, one of them in the Lagna; or the Moon in Cancer with one of these four exalted in the Lagna.',
    result: 'A ruler. Brihat Jataka counts 32 such royal births.',
    sources: [{ src: 'BJ', ref: '11.2' }],
    variant: 'The verse does not say whether "three" means at least three; it is read here as at least three.',
    detect: c => {
      const ex = FOUR.filter(n => c.isExalted(n));
      const rising = ex.filter(n => EXALT_SIGN[n] === c.lagnaSign);
      if (!rising.length) return null;
      if (ex.length >= 3) return { why: `${listNames(ex)} are exalted, and ${rising[0]} is exalted in the Lagna (${signName(c.lagnaSign)}).` };
      if (c.p.Moon.sign === CN) return { why: `The Moon is in Cancer and ${rising[0]} is exalted in the Lagna (${signName(c.lagnaSign)}).` };
      return null;
    },
  },
];

export const BRIHAT: YogaDef[] = [...RAJA, ...DVIGRAHA];

// ---------------------------------------------------------------------------
// Citations and differences added to rules the engine already has

const NAB_ASRAYA = ['rajju', 'musala', 'nala'];
const NAB_DALA = ['mala', 'sarpa'];
const NAB_AKRITI = ['gada', 'sakata', 'vihaga', 'sringataka', 'hala', 'vajra', 'yava', 'kamala', 'vapi', 'yupa', 'ishu', 'shakti', 'danda', 'nauka', 'kuta', 'chhatra', 'chapa', 'ardhachandra', 'chakra', 'samudra'];
const NAB_SANKHYA = ['vallaki', 'dama', 'pasa', 'kedara', 'shula', 'yuga', 'gola'];

const MP_VARIANT = 'Brihat Samhita 69.6: when the yoga planet is weak or aspected by malefics, the person is of the "mixed" type: not a ruler, but happy in that planet’s dasha. BS 69 also gives each type a bodily portrait (height, build and marks on hands and feet).';

export const VARAHAMIHIRA_CITATIONS: Record<string, { sources: SourceRef[]; variant?: string }> = {
  ruchaka: { sources: [{ src: 'BS', ref: '69.1-2, 69.27-30' }], variant: MP_VARIANT },
  bhadra: { sources: [{ src: 'BS', ref: '69.1-2, 69.13-19' }], variant: MP_VARIANT },
  hamsa: { sources: [{ src: 'BS', ref: '69.1-2, 69.24-26' }], variant: MP_VARIANT },
  malavya: { sources: [{ src: 'BS', ref: '69.1-2, 69.10-12' }], variant: MP_VARIANT },
  sasa: { sources: [{ src: 'BS', ref: '69.1-2, 69.20-23' }], variant: MP_VARIANT },
  'vargottama-raja': { sources: [{ src: 'BJ', ref: '11.3' }] },
  sunapha: { sources: [{ src: 'BJ', ref: '13.3-5, 13.7' }], variant: 'BJ 13.3 also leaves out the Sun. BJ 13.7 gives a result for each planet forming it.' },
  anapha: { sources: [{ src: 'BJ', ref: '13.3-5, 13.7' }] },
  durudhara: { sources: [{ src: 'BJ', ref: '13.3-4, 13.6' }] },
  kemadruma: { sources: [{ src: 'BJ', ref: '13.3, 13.6' }], variant: 'BJ 13.9: benefics in upachaya houses override Kemadruma.' },
  adhi: { sources: [{ src: 'BJ', ref: '13.2' }] },
  'sun-moon-angle': { sources: [{ src: 'BJ', ref: '13.1' }] },
  vasumati: { sources: [{ src: 'BJ', ref: '13.9' }], variant: 'BJ 13.9: all three benefics in upachaya from the Lagna make one very rich, from the Moon moderately rich; in upachaya from both, exceedingly rich.' },
  'pravrajya-four': { sources: [{ src: 'BJ', ref: '15.1-2' }], variant: 'BJ 15.1 names the order by the strongest planet: Mars Shakya, Mercury Ajivika, Jupiter Bhikshu, the Moon Vriddhashravaka, Venus Chakradhara, Saturn Nirgrantha, the Sun a forest ascetic. BJ 15.2: if that planet is combust, no ordination but closeness to ascetics.' },
  'pravrajya-moon-lord-saturn': { sources: [{ src: 'BJ', ref: '15.3' }] },
  'pravrajya-moon-saturn-varga': { sources: [{ src: 'BJ', ref: '15.3' }], variant: 'BJ 15.3 asks for both: the Moon in a Saturn drekkana and in a navamsa of Saturn or Mars, aspected by Saturn alone.' },
  'pravrajya-saturn-aspects': { sources: [{ src: 'BJ', ref: '15.4' }], variant: 'BJ 15.4: with a Raja yoga present this gives an author of learned works rather than an ascetic.' },
  'pravrajya-saturn-ninth': { sources: [{ src: 'BJ', ref: '15.4' }], variant: 'BJ 15.4: with a Raja yoga, an emperor who turns ascetic; without one, an ascetic.' },
  ...Object.fromEntries(NAB_ASRAYA.map(id => [`nabhasa-${id}`, { sources: [{ src: 'BJ', ref: '12.2, 12.11' }] }])),
  ...Object.fromEntries(NAB_DALA.map(id => [`nabhasa-${id}`, { sources: [{ src: 'BJ', ref: '12.2, 12.11' }], variant: 'BJ 12.2 asks only for the kendras to hold benefics (Mala) or malefics (Sarpa); Badarayana adds that none of the other kind may be in a kendra.' }])),
  ...Object.fromEntries(NAB_AKRITI.map(id => [`nabhasa-${id}`, { sources: [{ src: 'BJ', ref: '12.4-9, 12.13-17' }] }])),
  ...Object.fromEntries(NAB_SANKHYA.map(id => [`nabhasa-${id}`, { sources: [{ src: 'BJ', ref: '12.10, 12.17-18' }] }])),
};

/** A rule with Varahamihira's citation and differences added, when he has the same rule. */
export function withVarahamihira(def: YogaDef): YogaDef {
  const extra = VARAHAMIHIRA_CITATIONS[def.id];
  if (!extra) return def;
  return { ...def, sources: [...def.sources, ...extra.sources], variant: [def.variant, extra.variant].filter(Boolean).join(' ') || undefined };
}
