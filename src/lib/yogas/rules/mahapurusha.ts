import { KENDRA, countFrom, listNames, ordinal, type Graha, type YogaChart } from '../chart';
import type { YogaDef } from '../types';

const MP: { id: string; name: string; planet: Graha; result: string; verses: string }[] = [
  { id: 'ruchaka', name: 'Ruchaka', planet: 'Mars', verses: '75.1-2, 75.3-7', result: 'Courage and drive; wins over rivals, leads men (army, police, command roles), earns through bold undertakings; can be headstrong.' },
  { id: 'bhadra', name: 'Bhadra', planet: 'Mercury', verses: '75.1-2, 75.8-12', result: 'Sharp intellect and fine speech; learned, long-lived, respected by scholars, skilled in commerce and assemblies; wealthy.' },
  { id: 'hamsa', name: 'Hamsa', planet: 'Jupiter', verses: '75.1-2, 75.13-16', result: 'Righteous and wise, honoured by good people and rulers; comfort, good food and a handsome presence; spiritual inclinations.' },
  { id: 'malavya', name: 'Malavya', planet: 'Venus', verses: '75.1-2, 75.17-19', result: 'Comforts, vehicles, a good spouse and children; artistic taste, steady mind and lasting prosperity; famous and learned.' },
  { id: 'sasa', name: 'Sasa', planet: 'Saturn', verses: '75.1-2, 75.20-22', result: 'Authority over people (head of a village, organisation or state), many servants and staff; persistent; can be unscrupulous in dealings.' },
];

export const MAHAPURUSHA: YogaDef[] = MP.map(m => ({
  id: m.id,
  name: `${m.name} Yoga`,
  category: 'Mahapurusha',
  rule: `${m.planet} in its own or exaltation sign, in a kendra (1st, 4th, 7th or 10th).`,
  result: m.result,
  sources: [{ src: 'BPHS', ref: m.verses }, { src: 'PD', ref: '6.1-4' }],
  variant: 'BPHS counts the kendra from the Lagna only. Phaladeepika 6.4 also allows it from the Moon, and grades one to five such yogas from fortunate person up to emperor.',
  detect: (c: YogaChart) => {
    const pl = m.planet;
    const sign = c.isExalted(pl) ? 'exaltation' : c.isOwn(pl) ? 'own sign' : null;
    if (!sign) return null;
    const fromLagna = c.p[pl].house;
    const fromMoon = countFrom(c.p.Moon.sign, c.p[pl].sign);
    if (KENDRA.includes(fromLagna)) {
      // Brihat Samhita 69.6: a malefic aspect makes the "mixed" type
      const maleficAspects = c.aspectersOf(pl, c.malefics());
      const caveats = [
        c.isCombust(pl) ? `${pl} is combust, which dims the yoga.` : '',
        maleficAspects.length ? `${listNames(maleficAspects)} aspect${maleficAspects.length === 1 ? 's' : ''} ${pl}: Brihat Samhita 69.6 calls this the mixed type, happy in ${pl}’s dasha rather than a ruler.` : '',
      ].filter(Boolean);
      return {
        why: `${c.describe(pl, { dignity: false })} is in its ${sign} and in a kendra from the Lagna.`,
        strength: caveats.length ? 'partial' : 'full',
        caveat: caveats.join(' ') || undefined,
      };
    }
    if (KENDRA.includes(fromMoon)) {
      return {
        why: `${c.describe(pl, { dignity: false })} is in its ${sign}, in the ${ordinal(fromMoon)} from the Moon (a kendra from the Moon, not from the Lagna).`,
        strength: 'partial',
        caveat: 'Counted from the Moon, as Phaladeepika 6.4 allows; BPHS requires a kendra from the Lagna.',
      };
    }
    return null;
  },
}));
