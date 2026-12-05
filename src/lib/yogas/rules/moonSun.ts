import { KENDRA, PANAPHARA, UPACHAYA, NINE, SIGN_LORD, countFrom, listNames, norm360, ordinal, signAt, signName, type Graha, type YogaChart } from '../chart';
import type { YogaDef, YogaHit } from '../types';

/** The five star-planets: the planets that make the Moon- and Sun-flanking yogas (no luminaries, no nodes). */
const FIVE: Graha[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const inHouseFrom = (c: YogaChart, from: number, h: number, among: Graha[] = FIVE) => among.filter(n => countFrom(from, c.p[n].sign) === h);

export function isDayBirth(c: YogaChart): boolean {
  const meta = (c.input as { yogaState?: { meta?: { isDayBirth?: boolean } } }).yogaState?.meta;
  if (typeof meta?.isDayBirth === 'boolean') return meta.isDayBirth;
  // Sun above the horizon: between the descendant and the ascendant through the midheaven
  const d = norm360(c.p.Sun.longitude - c.lagnaLon);
  return d > 180;
}

const MOON_NOTE = 'Rahu and Ketu are not counted, following Saravali 14.1 and common practice; BPHS excludes only the Sun.';

export const MOON_SUN: YogaDef[] = [
  {
    id: 'sunapha', name: 'Sunapha Yoga', category: 'Chandra',
    rule: 'A planet other than the Sun in the 2nd from the Moon.',
    result: 'Self-made wealth and standing, intelligence and good reputation; may rise to a ruler’s or minister’s rank. The planet colours it: Mars bold, Mercury learned, Jupiter scholarly and honoured, Venus property and comforts, Saturn hard-working and rich.',
    sources: [{ src: 'BPHS', ref: '37.7-10' }, { src: 'SAR', ref: '13.1, 13.4, 13.10-14' }, { src: 'PD', ref: '6.5-6' }],
    variant: MOON_NOTE,
    detect: c => {
      const second = inHouseFrom(c, c.p.Moon.sign, 2), twelfth = inHouseFrom(c, c.p.Moon.sign, 12);
      if (!second.length || twelfth.length) return null;
      return { why: `${listNames(second)} in the 2nd from the Moon (${signName(signAt(c.p.Moon.sign, 2))}); the 12th from the Moon is empty.` };
    },
  },
  {
    id: 'anapha', name: 'Anapha Yoga', category: 'Chandra',
    rule: 'A planet other than the Sun in the 12th from the Moon.',
    result: 'Healthy, well-mannered and famous; good food, dress and comforts; contented. By planet: Mars daring, Mercury artistic and eloquent, Jupiter dignified, Venus pleasure-loving and wealthy, Saturn a leader of people.',
    sources: [{ src: 'BPHS', ref: '37.7-10' }, { src: 'SAR', ref: '13.1, 13.5, 13.15-19' }, { src: 'PD', ref: '6.5-6' }],
    variant: MOON_NOTE,
    detect: c => {
      const second = inHouseFrom(c, c.p.Moon.sign, 2), twelfth = inHouseFrom(c, c.p.Moon.sign, 12);
      if (!twelfth.length || second.length) return null;
      return { why: `${listNames(twelfth)} in the 12th from the Moon (${signName(signAt(c.p.Moon.sign, 12))}); the 2nd from the Moon is empty.` };
    },
  },
  {
    id: 'durudhara', name: 'Durudhara Yoga', category: 'Chandra',
    rule: 'Planets other than the Sun in both the 2nd and the 12th from the Moon.',
    result: 'Enjoys wealth, vehicles and comforts; generous, known for speech and ability; supports a large circle of family and dependants.',
    sources: [{ src: 'BPHS', ref: '37.7-10' }, { src: 'SAR', ref: '13.1, 13.6, 13.20-29' }, { src: 'PD', ref: '6.5, 6.7' }],
    variant: MOON_NOTE,
    detect: c => {
      const second = inHouseFrom(c, c.p.Moon.sign, 2), twelfth = inHouseFrom(c, c.p.Moon.sign, 12);
      if (!second.length || !twelfth.length) return null;
      return { why: `${listNames(second)} in the 2nd and ${listNames(twelfth)} in the 12th from the Moon.` };
    },
  },
  {
    id: 'kemadruma', name: 'Kemadruma Yoga', category: 'Arishta',
    rule: 'No planet (other than the Sun) in the 2nd or the 12th from the Moon; cancelled when a planet is with the Moon or in a kendra from the Lagna or the Moon, or the Moon is in a kendra.',
    result: 'Struggles with money, support and peace of mind; may have to work hard for little, whatever the family background. Only the uncancelled form is held to act.',
    sources: [{ src: 'BPHS', ref: '37.11-13' }, { src: 'SAR', ref: '13.2, 13.7' }, { src: 'PD', ref: '6.5, 6.7' }],
    variant: 'BPHS builds two of the cancellations into the definition (a planet with the Moon or in a kendra from the Lagna); Phaladeepika 6.5 adds the Moon in a kendra and planets in a kendra from the Moon.',
    detect: c => {
      const moon = c.p.Moon.sign;
      if (inHouseFrom(c, moon, 2).length || inHouseFrom(c, moon, 12).length) return null;
      const why = 'The 2nd and 12th from the Moon hold no planet (Sun and nodes not counted).';
      const cancels: string[] = [];
      const withMoon = FIVE.filter(n => c.p[n].sign === moon);
      if (withMoon.length) cancels.push(`${listNames(withMoon)} with the Moon`);
      const kendraLagna = FIVE.filter(n => KENDRA.includes(c.p[n].house));
      if (kendraLagna.length) cancels.push(`${listNames(kendraLagna)} in a kendra from the Lagna`);
      const kendraMoon = FIVE.filter(n => [4, 7, 10].includes(countFrom(moon, c.p[n].sign)));
      if (kendraMoon.length) cancels.push(`${listNames(kendraMoon)} in a kendra from the Moon`);
      if (KENDRA.includes(c.p.Moon.house)) cancels.push(`the Moon itself in the ${ordinal(c.p.Moon.house)} house (a kendra)`);
      if (cancels.length) return { why, strength: 'cancelled', caveat: `Cancelled: ${cancels.join('; ')}.` };
      return { why: `${why} No planet joins the Moon or occupies a kendra from the Lagna or the Moon.` };
    },
  },
  {
    id: 'gajakesari', name: 'Gajakesari Yoga', aka: 'Kesari', category: 'Chandra',
    rule: 'Jupiter in a kendra from the Moon (or the Lagna), joined or aspected by a benefic, and not debilitated, combust or in an enemy’s sign.',
    result: 'Wealth, intelligence and lasting reputation; favour of those in authority; defeats opponents and speaks with confidence in assemblies.',
    sources: [{ src: 'BPHS', ref: '36.3-4' }, { src: 'PD', ref: '6.14, 6.16' }],
    variant: 'Phaladeepika 6.14 asks only that the Moon be in a kendra from Jupiter; the BPHS conditions (benefic contact, Jupiter unafflicted) decide whether it is full.',
    detect: c => {
      const fromMoon = countFrom(c.p.Moon.sign, c.p.Jupiter.sign);
      const kMoon = KENDRA.includes(fromMoon), kLagna = KENDRA.includes(c.p.Jupiter.house);
      if (!kMoon && !kLagna) return null;
      const helpers = (['Moon', 'Mercury', 'Venus'] as Graha[]).filter(n => c.isBenefic(n) && c.associated('Jupiter', n));
      const flaws: string[] = [];
      if (c.isDebilitated('Jupiter')) flaws.push('debilitated');
      if (c.isCombust('Jupiter')) flaws.push('combust');
      if (c.dignity('Jupiter') === 'enemy') flaws.push('in an enemy’s sign');
      const where = kMoon ? `Jupiter is ${fromMoon === 1 ? 'with' : `in the ${ordinal(fromMoon)} from`} the Moon` : `Jupiter is in the ${ordinal(c.p.Jupiter.house)} house, a kendra from the Lagna`;
      const missing: string[] = [];
      if (!helpers.length) missing.push('no benefic joins or aspects Jupiter');
      if (flaws.length) missing.push(`Jupiter is ${flaws.join(' and ')}`);
      const why = `${where}${helpers.length ? `, with benefic contact from ${listNames(helpers)}` : ''}.`;
      if (missing.length) return { why, strength: 'partial', caveat: `Short of the full BPHS form: ${missing.join('; ')}.` };
      return { why };
    },
  },
  {
    id: 'sakata-moon', name: 'Sakata Yoga (Moon from Jupiter)', category: 'Arishta',
    rule: 'The Moon in the 6th, 8th or 12th from Jupiter; no Sakata if the Moon is in a kendra from the Lagna.',
    result: 'Fortune rises and falls like a cart wheel: losses followed by recovery; an ordinary standing and periods of worry.',
    sources: [{ src: 'PD', ref: '6.14, 6.17' }],
    variant: 'Not the Nabhasa Sakata yoga (all planets in the 1st and 7th), which is listed separately.',
    detect: c => {
      const d = countFrom(c.p.Jupiter.sign, c.p.Moon.sign);
      if (![6, 8, 12].includes(d)) return null;
      const why = `The Moon is in the ${ordinal(d)} from Jupiter.`;
      if (KENDRA.includes(c.p.Moon.house)) return { why, strength: 'cancelled', caveat: `Cancelled: the Moon is in the ${ordinal(c.p.Moon.house)} house, a kendra from the Lagna.` };
      return { why };
    },
  },
  {
    id: 'adhi', name: 'Adhi Yoga (Chandradhi)', category: 'Chandra',
    rule: 'The benefics Mercury, Jupiter and Venus in the 6th, 7th and 8th from the Moon.',
    result: 'Leadership: a commander, minister or ruler according to the strength of the benefics; lasting wealth, long life, victory over opponents.',
    sources: [{ src: 'BPHS', ref: '37.5' }, { src: 'PD', ref: '6.42-43' }],
    variant: 'Full with all three benefics there; two benefics give the medium form. Saravali 13.33 defers it to its Raja yoga chapter.',
    detect: c => {
      const ben = c.gentle.filter(n => [6, 7, 8].includes(countFrom(c.p.Moon.sign, c.p[n].sign)));
      if (ben.length < 2) return null;
      const why = `${ben.map(n => `${n} in the ${ordinal(countFrom(c.p.Moon.sign, c.p[n].sign))} from the Moon`).join(', ')}.`;
      return ben.length === 3 && c.gentle.length === 3 ? { why } : { why, strength: 'partial', caveat: 'Two benefics: the medium form.' };
    },
  },
  {
    id: 'vasumati', name: 'Vasumati Yoga', aka: 'Dhana yoga from the Moon', category: 'Dhana',
    rule: 'All benefics in the upachaya houses (3rd, 6th, 10th, 11th) from the Lagna or the Moon.',
    result: 'Plenty of money that stays; comfortable and independent. Two benefics give moderate wealth.',
    sources: [{ src: 'PD', ref: '6.19-20' }, { src: 'BPHS', ref: '37.6' }, { src: 'SAR', ref: '13.32' }],
    variant: 'BPHS and Saravali grade it: all benefics great wealth, two moderate, one little (one is not shown).',
    detect: c => {
      const count = (from: number) => c.gentle.filter(n => UPACHAYA.includes(countFrom(from, c.p[n].sign)));
      const m = count(c.p.Moon.sign), l = count(c.lagnaSign);
      const best = m.length >= l.length ? { list: m, from: 'Moon' } : { list: l, from: 'Lagna' };
      if (best.list.length < 2) return null;
      const why = `${listNames(best.list)} in upachaya houses from the ${best.from}.`;
      return best.list.length === 3 ? { why } : { why, strength: 'partial', caveat: 'Two benefics: moderate wealth.' };
    },
  },
  {
    id: 'amala', name: 'Amala Yoga', category: 'Chandra',
    rule: 'Only benefics in the 10th from the Lagna or the Moon.',
    result: 'Spotless reputation that lasts; honoured by rulers; prosperous, virtuous and prudent.',
    sources: [{ src: 'BPHS', ref: '36.5-6' }, { src: 'PD', ref: '6.12, 6.19-20' }],
    detect: c => {
      const hits: YogaHit[] = [];
      for (const [label, from] of [['Lagna', c.lagnaSign], ['Moon', c.p.Moon.sign]] as const) {
        const occ = c.occupants(signAt(from, 10), NINE).filter(n => n !== 'Moon' || label === 'Lagna');
        if (occ.length && occ.every(n => c.isBenefic(n))) hits.push({ why: `${listNames(occ)} alone in the 10th from the ${label} (${signName(signAt(from, 10))}).` });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'sun-moon-angle', name: 'Moon’s position from the Sun', aka: 'Adhama / Sama / Varishtha', category: 'Chandra',
    rule: 'The Moon in a kendra from the Sun is Adhama (low), in a panaphara Sama (middling), in an apoklima Varishtha (best).',
    result: 'Sets the general level of wealth, learning, comforts and skill: Varishtha best, Sama middling, Adhama least.',
    sources: [{ src: 'PD', ref: '6.14, 6.18' }, { src: 'BPHS', ref: '37.1' }, { src: 'SAR', ref: '13.30' }],
    detect: c => {
      const d = countFrom(c.p.Sun.sign, c.p.Moon.sign);
      const grade = KENDRA.includes(d) ? 'Adhama (low)' : PANAPHARA.includes(d) ? 'Sama (middling)' : 'Varishtha (best)';
      return { why: `The Moon is in the ${ordinal(d)} from the Sun.`, label: grade, strength: grade.startsWith('Varishtha') ? 'full' : 'partial' };
    },
  },
  {
    id: 'pushkala', name: 'Pushkala Yoga', category: 'Chandra',
    rule: 'The lord of the Moon’s sign joins the Lagna lord in a kendra or a great friend’s sign, and a strong benefic aspects the Lagna.',
    result: 'Wealthy, honoured by rulers and famous; well dressed and well spoken.',
    sources: [{ src: 'PD', ref: '6.19-20' }],
    detect: c => {
      const ml = SIGN_LORD[c.p.Moon.sign], ll = c.lordOf(1);
      if (ml === ll || !c.together(ml, ll)) return null;
      const place = KENDRA.includes(c.p[ml].house) ? `in the ${ordinal(c.p[ml].house)} house (a kendra)` : c.relation(ml, SIGN_LORD[c.p[ml].sign]) === 2 ? 'in a great friend’s sign' : null;
      if (!place) return null;
      const asp = c.benefics().filter(n => c.aspectsSign(n, c.lagnaSign) && c.isStrong(n));
      if (!asp.length) return null;
      return { why: `Moon-sign lord ${ml} is with Lagna lord ${ll} ${place}; strong ${listNames(asp)} aspect${asp.length === 1 ? 's' : ''} the Lagna.` };
    },
  },
  {
    id: 'mahabhagya', name: 'Mahabhagya Yoga', category: 'Chandra',
    rule: 'For a man: day birth with the Sun, Moon and Lagna in odd signs. For a woman: night birth with all three in even signs.',
    result: 'Very fortunate, generous and widely liked; long-lived with a good name. For a woman: wealth, a long-lived husband and children.',
    sources: [{ src: 'PD', ref: '6.14-15' }],
    variant: 'The chart does not record sex, so the form that fits is shown.',
    detect: c => {
      const odd = (s: number) => s % 2 === 0; // Aries (index 0) is the first, odd sign
      const signs = [c.p.Sun.sign, c.p.Moon.sign, c.lagnaSign];
      const day = isDayBirth(c);
      if (day && signs.every(odd)) return { why: 'Day birth with the Sun, Moon and Lagna all in odd signs.', label: 'male form' };
      if (!day && signs.every(s => !odd(s))) return { why: 'Night birth with the Sun, Moon and Lagna all in even signs.', label: 'female form' };
      return null;
    },
  },
  ...(['Vesi', 'Vasi', 'Ubhayachari'] as const).map((name): YogaDef => ({
    id: name.toLowerCase(), name: `${name} Yoga`, category: 'Surya',
    rule: name === 'Vesi' ? 'A planet other than the Moon in the 2nd from the Sun.' : name === 'Vasi' ? 'A planet other than the Moon in the 12th from the Sun.' : 'Planets other than the Moon in both the 2nd and 12th from the Sun.',
    result: name === 'Vesi' ? 'Truthful, steady and hard-working, of modest means; benefics make it fortunate, malefics harsh.'
      : name === 'Vasi' ? 'Skilled, charitable, well spoken and learned; benefics give fame, malefics a scheming nature.'
        : 'Equal to a ruler: fortunate, resilient, well supported and happy; with malefics the reverse.',
    sources: [{ src: 'BPHS', ref: '38.1-4' }, { src: 'SAR', ref: name === 'Vesi' ? '14.1-5' : name === 'Vasi' ? '14.1, 14.6-9' : '14.1, 14.11' }, { src: 'PD', ref: '6.8-10, 6.13' }],
    variant: 'Rahu and Ketu are excluded (Saravali 14.1). Phaladeepika names the benefic forms Shubha-vesi etc. and the malefic forms Papa-vesi etc.; malefic forms give contrary results.',
    detect: c => {
      const second = inHouseFrom(c, c.p.Sun.sign, 2), twelfth = inHouseFrom(c, c.p.Sun.sign, 12);
      const set = name === 'Vesi' ? (second.length && !twelfth.length ? second : null) : name === 'Vasi' ? (twelfth.length && !second.length ? twelfth : null) : (second.length && twelfth.length ? [...second, ...twelfth] : null);
      if (!set) return null;
      const ben = set.every(n => c.isBenefic(n)), mal = set.every(n => c.isMalefic(n));
      const label = ben ? `Shubha ${name}` : mal ? `Papa ${name}` : `${name}, mixed`;
      const where = name === 'Ubhayachari' ? `${listNames(second)} in the 2nd and ${listNames(twelfth)} in the 12th from the Sun` : `${listNames(set)} in the ${name === 'Vesi' ? '2nd' : '12th'} from the Sun`;
      return { why: `${where}.`, label, strength: ben ? 'full' : 'partial', caveat: mal ? 'Formed by malefics: the texts give contrary (unfavourable) results.' : !ben ? 'Formed by benefics and malefics together: mixed results.' : undefined };
    },
  })),
  {
    id: 'subha-asubha', name: 'Subha / Asubha Yoga', category: 'Named',
    rule: 'A benefic in the Lagna gives Subha yoga; a malefic there gives Asubha yoga.',
    result: 'Subha: a pleasant, fortunate disposition and good health. Asubha: a harsher temperament, more effort and obstacles.',
    sources: [{ src: 'BPHS', ref: '36.1-2' }],
    detect: c => {
      const occ = c.occupantsOfHouse(1, NINE);
      if (!occ.length) return null;
      const ben = occ.filter(n => c.isBenefic(n)), mal = occ.filter(n => c.isMalefic(n));
      if (ben.length && !mal.length) return { why: `${listNames(ben)} in the Lagna.`, label: 'Subha' };
      if (mal.length && !ben.length) return { why: `${listNames(mal)} in the Lagna.`, label: 'Asubha', strength: 'partial', caveat: 'The unfavourable form.' };
      return null;
    },
  },
  {
    id: 'kartari', name: 'Shubha / Papa Kartari Yoga', category: 'Named',
    rule: 'Benefics in both the 2nd and 12th from the Lagna hem it in for good (Shubha Kartari); malefics there hem it in for ill (Papa Kartari).',
    result: 'Shubha Kartari: long life, fearlessness, health and wealth. Papa Kartari: hardship, health worries and setbacks to family life.',
    sources: [{ src: 'PD', ref: '6.8, 6.11' }, { src: 'BPHS', ref: '36.1-2' }],
    variant: 'Rahu and Ketu count as malefics here.',
    detect: c => {
      const s = c.occupantsOfHouse(2, NINE), t = c.occupantsOfHouse(12, NINE);
      if (!s.length || !t.length) return null;
      const all = [...s, ...t];
      if (all.every(n => c.isBenefic(n))) return { why: `${listNames(s)} in the 2nd and ${listNames(t)} in the 12th, all benefics.`, label: 'Shubha Kartari' };
      if (all.every(n => c.isMalefic(n))) return { why: `${listNames(s)} in the 2nd and ${listNames(t)} in the 12th, all malefics.`, label: 'Papa Kartari', strength: 'partial', caveat: 'The unfavourable form.' };
      return null;
    },
  },
];
