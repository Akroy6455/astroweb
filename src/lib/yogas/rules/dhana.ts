import { KENDRA, NINE, TRIKONA, YogaChart, listNames, ordinal, signName, type Graha, type Seven } from '../chart';
import type { YogaDef, YogaHit } from '../types';
import { link } from './raja';

/** BPHS 41.2-8: a planet in its own sign in the 5th with named planets in the 11th, by ascendant. */
const BPHS41: { lagnas: number[]; fifth: Seven; eleventh: Seven[]; verse: string }[] = [
  { lagnas: [9, 2], fifth: 'Venus', eleventh: ['Mars'], verse: '41.2' },
  { lagnas: [1, 10], fifth: 'Mercury', eleventh: ['Moon', 'Mars', 'Jupiter'], verse: '41.3' },
  { lagnas: [0], fifth: 'Sun', eleventh: ['Saturn', 'Moon', 'Jupiter'], verse: '41.4' },
  { lagnas: [5, 6], fifth: 'Saturn', eleventh: ['Sun', 'Moon'], verse: '41.5' },
  { lagnas: [4, 7], fifth: 'Jupiter', eleventh: ['Mercury'], verse: '41.6' },
  { lagnas: [3, 8], fifth: 'Mars', eleventh: ['Venus'], verse: '41.7' },
  { lagnas: [11], fifth: 'Moon', eleventh: ['Saturn'], verse: '41.8' },
];

/** BPHS 41.9-15: Lagna lord in its own sign in the Lagna, joined or aspected by these planets. */
const LAGNA_OWN: Record<Seven, { need: Seven[][]; verse: string }> = {
  Sun: { need: [['Mars', 'Jupiter']], verse: '41.9' },
  Moon: { need: [['Mercury', 'Jupiter']], verse: '41.10' },
  Mars: { need: [['Mercury', 'Venus', 'Saturn']], verse: '41.11' },
  Mercury: { need: [['Saturn', 'Jupiter']], verse: '41.12' },
  Jupiter: { need: [['Mercury', 'Mars']], verse: '41.13' },
  Venus: { need: [['Saturn', 'Mercury']], verse: '41.14' },
  Saturn: { need: [['Mars', 'Jupiter']], verse: '41.15' },
};

const touches = (c: YogaChart, n: Graha, target: Graha) => c.together(n, target) || c.aspects(n, target);

export const DHANA: YogaDef[] = [
  {
    id: 'dhana-bphs41', name: 'Dhana Yoga (5th and 11th, by ascendant)', category: 'Dhana',
    rule: 'For each ascendant, a set planet in its own sign in the 5th and named planets in the 11th (for example Aries: the Sun in Leo in the 5th with Saturn, the Moon and Jupiter in the 11th).',
    result: 'Great wealth, earned through intelligence and gains.',
    sources: [{ src: 'BPHS', ref: '41.2-8' }],
    variant: 'BPHS lists the full set of 11th-house planets; here all must be present for full strength, any one gives partial.',
    detect: c => {
      const row = BPHS41.find(r => r.lagnas.includes(c.lagnaSign));
      if (!row) return null;
      if (c.p[row.fifth].house !== 5 || !c.isOwn(row.fifth)) return null;
      const there = row.eleventh.filter(n => c.p[n].house === 11);
      if (!there.length) return null;
      const all = there.length === row.eleventh.length;
      return {
        why: `${signName(c.lagnaSign)} ascendant: ${row.fifth} in its own sign in the 5th; ${listNames(there)} in the 11th.`,
        strength: all ? 'full' : 'partial',
        caveat: all ? undefined : `BPHS ${row.verse} names ${listNames(row.eleventh)} for the 11th; only ${listNames(there)} are there.`,
      };
    },
  },
  {
    id: 'dhana-lagna-own', name: 'Dhana Yoga (Lagna lord in its own Lagna)', category: 'Dhana',
    rule: 'The Lagna lord in its own sign in the Lagna, joined or aspected by the planets BPHS names for that lord (for example Jupiter by Mercury and Mars).',
    result: 'Wealth through one’s own effort and personality.',
    sources: [{ src: 'BPHS', ref: '41.9-15' }],
    detect: c => {
      const ll = c.lordOf(1);
      if (c.p[ll].house !== 1 || !c.isOwn(ll)) return null;
      const spec = LAGNA_OWN[ll];
      const need = spec.need[0];
      const got = need.filter(n => touches(c, n, ll));
      if (!got.length) return null;
      const all = got.length === need.length;
      return { why: `Lagna lord ${c.describe(ll)}, joined or aspected by ${listNames(got)}.`, strength: all ? 'full' : 'partial', caveat: all ? undefined : `BPHS ${spec.verse} names ${listNames(need)}.` };
    },
  },
  {
    id: 'dhana-2-11', name: 'Dhana Yoga (wealth lords linked)', category: 'Dhana',
    rule: 'The 2nd and 11th lords, or either of them with the 5th or 9th lord, exchange signs, join or aspect each other.',
    result: 'Wealth and steady income; savings grow, especially in the periods of the planets involved.',
    sources: [{ src: 'BR', ref: '2.1-2' }],
    variant: 'Bhavartha Ratnakara 2.1 names the exchanges of the 2nd lord with the 5th or 11th lord; the conjunction and aspect forms follow the Parashari principle of sambandha.',
    detect: c => {
      const hits: YogaHit[] = [];
      const pairs: [number, number][] = [[2, 11], [2, 5], [2, 9], [11, 5], [11, 9]];
      const seen = new Set<string>();
      for (const [x, y] of pairs) {
        const a = c.lordOf(x), b = c.lordOf(y);
        if (a === b) continue;
        const key = [a, b].sort().join('-');
        if (seen.has(key)) continue;
        const l = link(c, a, b);
        if (!l) continue;
        seen.add(key);
        const where = c.together(a, b) ? c.p[a].house : null;
        const bad = where !== null && [6, 8, 12].includes(where);
        hits.push({ why: `${ordinal(x)} lord ${a} and ${ordinal(y)} lord ${b} ${l}.`, label: `${ordinal(x)} + ${ordinal(y)} lords`, strength: bad ? 'partial' : 'full', caveat: bad ? `Joined in the ${ordinal(where!)}, a dusthana, which drains part of the wealth.` : undefined });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'dhana-lords-own', name: 'Wealth lords in their own houses', category: 'Dhana',
    rule: 'The 1st, 2nd and 11th lords each in its own house; or the 5th and 9th lords each in its own house.',
    result: 'Lasting prosperity: the houses of self, savings and gains (or merit and fortune) are each held by their own lord.',
    sources: [{ src: 'BR', ref: '2.1, 2.6' }],
    detect: c => {
      const hits: YogaHit[] = [];
      const inOwn = (h: number) => c.p[c.lordOf(h)].house === h;
      if ([1, 2, 11].every(inOwn) && new Set([1, 2, 11].map(h => c.lordOf(h))).size === 3) hits.push({ why: `${c.lordOf(1)}, ${c.lordOf(2)} and ${c.lordOf(11)} each sit in the house they rule (1st, 2nd, 11th).`, label: '1st, 2nd, 11th' });
      if ([5, 9].every(inOwn) && c.lordOf(5) !== c.lordOf(9)) hits.push({ why: `${c.lordOf(5)} is in the 5th and ${c.lordOf(9)} in the 9th, each its own house.`, label: '5th and 9th' });
      return hits.length ? hits : null;
    },
  },
  {
    id: 'dhana-2-11-lagna', name: '2nd and 11th lords in the Lagna', category: 'Dhana',
    rule: 'The 2nd and 11th lords both in the Lagna.',
    result: 'Wealth comes to the native directly; earnings attach to the person.',
    sources: [{ src: 'BR', ref: '2.7' }],
    detect: c => c.lordOf(2) !== c.lordOf(11) && c.p[c.lordOf(2)].house === 1 && c.p[c.lordOf(11)].house === 1 ? { why: `2nd lord ${c.lordOf(2)} and 11th lord ${c.lordOf(11)} are both in the Lagna.` } : null,
  },
  {
    id: 'dhana-exalted-second', name: 'Exalted benefic in the 2nd', category: 'Dhana',
    rule: 'The Moon, Jupiter, Venus or Mercury exalted in the 2nd house.',
    result: 'Wealth and a pleasant, persuasive speech.',
    sources: [{ src: 'BPHS', ref: '39.18' }],
    detect: c => {
      const list = (['Moon', 'Jupiter', 'Venus', 'Mercury'] as Graha[]).filter(n => c.p[n].house === 2 && c.isExalted(n));
      return list.length ? { why: `${list.map(n => c.describe(n)).join('; ')}.` } : null;
    },
  },
  {
    id: 'kalanidhi', name: 'Kalanidhi Yoga', category: 'Dhana',
    rule: 'Jupiter in the 2nd or 5th, joined or aspected by Mercury and Venus.',
    result: 'Learned, wealthy and honoured; enjoys comforts and the regard of rulers.',
    sources: [{ src: 'BPHS', ref: '36.31-32' }],
    detect: c => {
      if (![2, 5].includes(c.p.Jupiter.house)) return null;
      const got = (['Mercury', 'Venus'] as Graha[]).filter(n => touches(c, n, 'Jupiter'));
      if (got.length === 2) return { why: `Jupiter in the ${ordinal(c.p.Jupiter.house)} is joined or aspected by Mercury and Venus.` };
      return null;
    },
  },
  {
    id: 'lakshmi', name: 'Lakshmi Yoga', category: 'Dhana',
    rule: 'The 9th lord in a kendra in its moolatrikona, own or exaltation sign, with a strong Lagna lord.',
    result: 'Wealthy, virtuous, attractive and well-known; a life of comfort and generosity.',
    sources: [{ src: 'BPHS', ref: '36.27-28' }, { src: 'PD', ref: '6.21' }],
    variant: 'Phaladeepika 6.21: the 9th lord and Venus in own or exaltation signs in kendras or trikonas.',
    detect: c => {
      const hits: YogaHit[] = [];
      const nl = c.lordOf(9), ll = c.lordOf(1);
      if (KENDRA.includes(c.p[nl].house) && c.isDignified(nl)) {
        const strong = c.isStrong(ll);
        hits.push({ why: `9th lord ${c.describe(nl)} is in a kendra; Lagna lord ${ll} is ${c.strengthNote(ll)}.`, label: 'BPHS', strength: strong ? 'full' : 'partial', caveat: strong ? undefined : 'BPHS asks for a strong Lagna lord.' });
      } else {
        const good = (n: Graha) => (KENDRA.includes(c.p[n].house) || TRIKONA.includes(c.p[n].house)) && (c.isOwn(n) || c.isExalted(n));
        if (good(nl) && good('Venus')) hits.push({ why: `9th lord ${c.describe(nl)} and ${c.describe('Venus')} are both dignified in kendras or trikonas.`, label: 'Phaladeepika' });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'jaimini-al-11', name: 'Gains from the 11th of the Arudha Lagna', category: 'Dhana',
    rule: 'Planets in or aspecting (Jaimini sign aspect) the 11th from the Arudha Lagna; benefics there make the gains lawful.',
    result: 'Steady gains and a good income; with benefics, earned by fair means.',
    sources: [{ src: 'JS', ref: '1.3.2-5' }],
    variant: 'Suryanarain Rao notes that the 12th from the Arudha Lagna should then be free of aspects, so that gains are not lost.',
    detect: c => {
      const al = c.arudha(1);
      const s11 = (al + 10) % 12, s12 = (al + 11) % 12;
      const inIt = c.occupants(s11, NINE);
      const asp = NINE.filter(n => !inIt.includes(n) && YogaChart.rasiAspect(c.p[n].sign, s11));
      if (!inIt.length && !asp.length) return null;
      const ben = inIt.filter(n => c.isBenefic(n));
      const loss = NINE.filter(n => c.p[n].sign === s12 || YogaChart.rasiAspect(c.p[n].sign, s12));
      const why = `Arudha Lagna is ${signName(al)}; the 11th from it (${signName(s11)}) ${inIt.length ? `holds ${listNames(inIt)}` : ''}${inIt.length && asp.length ? ' and ' : ''}${asp.length ? `is aspected by ${listNames(asp)}` : ''}.`;
      return {
        why: why + (ben.length ? ` Benefics there: ${listNames(ben)}.` : ''),
        strength: loss.length ? 'partial' : 'full',
        caveat: loss.length ? `The 12th from the Arudha Lagna (${signName(s12)}) is occupied or aspected by ${listNames(loss)}, so expenses take a share.` : undefined,
      };
    },
  },
  {
    id: 'jaimini-al-2', name: 'Benefic or exalted planet in the 2nd from the Arudha Lagna', category: 'Dhana',
    rule: 'The Moon, Jupiter or Venus in the 2nd from the Arudha Lagna, or any exalted planet there.',
    result: 'Rich; wealth is visible to others.',
    sources: [{ src: 'JS', ref: '1.3.15-16' }],
    detect: c => {
      const s2 = (c.arudha(1) + 1) % 12;
      const list = NINE.filter(n => c.p[n].sign === s2 && (['Moon', 'Jupiter', 'Venus'].includes(n) || c.isExalted(n)));
      return list.length ? { why: `${listNames(list.map(n => `${n}${c.isExalted(n) ? ' (exalted)' : ''}`))} in ${signName(s2)}, the 2nd from the Arudha Lagna (${signName(c.arudha(1))}).` } : null;
    },
  },
];
