import { SEVEN, SIGN_LORD, listNames, ordinal, signName, type Seven } from '../chart';
import type { YogaDef, YogaHit } from '../types';

/** The classical texts tie the kind of order to the leading planet; this is a plain-language paraphrase of each planet's nature, not the old sect names. */
const ORDER: Record<Seven, string> = {
  Sun: 'austere, disciplined practice, often devoted to a solar or fire tradition',
  Moon: 'devotional, nurturing service (pilgrimage, temple or ashram life)',
  Mars: 'a strict, vigorous discipline, sometimes in a militant or reformist order',
  Mercury: 'a learned or philosophical path, teaching and debate',
  Jupiter: 'orthodox monastic life, scriptural learning and teaching',
  Venus: 'a devotional path rich in music, ritual or art',
  Saturn: 'renunciation in the strict sense: solitude, simplicity and endurance',
};

export const PRAVRAJYA: YogaDef[] = [
  {
    id: 'pravrajya-four', name: 'Pravrajya Yoga (four planets in one sign)', aka: 'Sannyasa yoga', category: 'Pravrajya',
    rule: 'Four or more strong planets together in one sign. The strongest of them decides the kind of renunciation.',
    result: 'A strong pull toward renunciation or a life given to a spiritual order; with a concurrent Raja yoga, a person of power who later turns away from it.',
    sources: [{ src: 'BPHS', ref: '79.2-4' }, { src: 'SAR', ref: '20.20-21, 20.37' }],
    variant: 'BPHS 79.4 and Saravali 20.20-21: if the leading planet is combust or overpowered, the person only longs for renunciation, or takes it up and leaves it.',
    detect: c => {
      const hits: YogaHit[] = [];
      for (let s = 0; s < 12; s++) {
        const occ = SEVEN.filter(n => c.p[n].sign === s);
        if (occ.length < 4) continue;
        const strong = occ.filter(n => c.isStrong(n));
        const rank = (n: Seven) => c.shadbalaRatio(n) ?? (c.isExalted(n) ? 3 : c.isOwn(n) ? 2 : c.isStrong(n) ? 1 : 0);
        const lead = [...occ].sort((a, b) => rank(b) - rank(a))[0];
        const combust = c.isCombust(lead);
        const why = `${listNames(occ)} are together in ${signName(s)} (${ordinal(c.p[occ[0]].house)} house); the strongest is ${lead}, pointing to ${ORDER[lead]}.`;
        if (strong.length < 4 || combust) {
          hits.push({ why, strength: 'partial', caveat: [strong.length < 4 ? `Only ${strong.length} of them ${strong.length === 1 ? 'is' : 'are'} strong (${occ.map(n => `${n}: ${c.strengthNote(n)}`).join('; ')}).` : '', combust ? `${lead} is combust, so the urge may stay a wish (BPHS 79.4).` : ''].filter(Boolean).join(' ') });
        } else hits.push({ why });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'pravrajya-moon-lord-saturn', name: 'Moon-sign lord aspected only by Saturn', category: 'Pravrajya',
    rule: 'The lord of the Moon’s sign receives no aspect except Saturn’s.',
    result: 'Renunciation of Saturn’s kind: simplicity, solitude and endurance; detachment from family ties later in life.',
    sources: [{ src: 'BPHS', ref: '79.6-7' }, { src: 'SAR', ref: '20.23' }],
    detect: c => {
      const lord = SIGN_LORD[c.p.Moon.sign];
      if (lord === 'Saturn') return null;
      const asp = c.aspectersOf(lord);
      return asp.length === 1 && asp[0] === 'Saturn' ? { why: `${lord}, lord of the Moon’s sign ${signName(c.p.Moon.sign)}, is aspected by Saturn and by no other planet.`, strength: 'partial', caveat: 'A single-factor indicator. Read it with the rest of the chart: on its own it usually shows inner detachment or a disciplined spiritual side rather than formal renunciation.' } : null;
    },
  },
  {
    id: 'pravrajya-moon-saturn-varga', name: 'Moon in a Saturn or Mars division aspected by Saturn', category: 'Pravrajya',
    rule: 'The Moon in a drekkana or navamsa of Saturn, or a navamsa of Mars, aspected by Saturn.',
    result: 'Inclination to an ascetic or detached life; seriousness and inner discipline.',
    sources: [{ src: 'BPHS', ref: '79.8' }, { src: 'SAR', ref: '20.22' }],
    variant: 'Saravali 20.22 asks, for the Saturn drekkana form, that Mars also aspect the Moon.',
    detect: c => {
      if (!c.aspects('Saturn', 'Moon')) return null;
      const where: string[] = [];
      const sat = (s: number) => s === 9 || s === 10;
      if (sat(c.p.Moon.drekkana)) where.push(`a Saturn drekkana (${signName(c.p.Moon.drekkana)})`);
      if (sat(c.p.Moon.navamsa)) where.push(`a Saturn navamsa (${signName(c.p.Moon.navamsa)})`);
      if (c.p.Moon.navamsa === 0 || c.p.Moon.navamsa === 7) where.push(`a Mars navamsa (${signName(c.p.Moon.navamsa)})`);
      if (!where.length) return null;
      return { why: `The Moon is in ${listNames(where)} and is aspected by Saturn${c.aspects('Mars', 'Moon') ? ' (and by Mars)' : ''}.`, strength: 'partial', caveat: 'A single-factor indicator. Read it with the rest of the chart: on its own it usually shows inner detachment or a disciplined spiritual side rather than formal renunciation.' };
    },
  },
  {
    id: 'pravrajya-saturn-aspects', name: 'Saturn aspects Jupiter, the Moon and the Lagna, Jupiter in the 9th', category: 'Pravrajya',
    rule: 'Jupiter in the 9th, and Saturn aspecting Jupiter, the Moon and the Lagna.',
    result: 'A renunciate of high standing: learned and revered, perhaps the founder or head of a spiritual community.',
    sources: [{ src: 'BPHS', ref: '79.14' }],
    detect: c => c.p.Jupiter.house === 9 && c.aspects('Saturn', 'Jupiter') && c.aspects('Saturn', 'Moon') && c.aspectsSign('Saturn', c.lagnaSign)
      ? { why: 'Jupiter is in the 9th, and Saturn aspects Jupiter, the Moon and the Lagna.' } : null,
  },
  {
    id: 'pravrajya-saturn-ninth', name: 'Unaspected Saturn in the 9th', category: 'Pravrajya',
    rule: 'Saturn in the 9th house with no planet aspecting it.',
    result: 'Power or wealth first, then a turn to renunciation: a person who enters a spiritual life after worldly success.',
    sources: [{ src: 'BPHS', ref: '79.15' }],
    detect: c => c.p.Saturn.house === 9 && !c.aspectersOf('Saturn').length ? { why: `Saturn is in the 9th (${signName(c.p.Saturn.sign)}) and no planet aspects it.` } : null,
  },
];

