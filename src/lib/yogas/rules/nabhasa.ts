// The 32 Nabhasa yogas (BPHS ch. 35, Saravali ch. 21), formed by the seven planets
// Sun..Saturn only. Conventions used here, stated once:
// - A shape yoga that names houses needs every one of those houses occupied
//   (seven planets in seven consecutive houses, one per house, etc.).
// - Asraya yogas give way when any other Nabhasa yoga is present (Saravali 21.7),
//   and Sankhya yogas only count when no Asraya, Dala or Akriti yoga is present
//   (BPHS 35.16-17, Phaladeepika 6.39).
import { SEVEN, KENDRA, PANAPHARA, APOKLIMA, listNames, ordinal, type YogaChart } from '../chart';
import type { YogaDef, YogaHit } from '../types';

type Kind = 'Asraya' | 'Dala' | 'Akriti' | 'Sankhya';
interface Nab { id: string; name: string; aka?: string; kind: Kind; rule: string; result: string; bphs: string; sar: string; test: (c: YogaChart) => string | null }

const houses = (c: YogaChart) => SEVEN.map(n => c.p[n].house);
const occupiedHouses = (c: YogaChart) => [...new Set(houses(c))].sort((a, b) => a - b);
/** All seven planets in exactly these houses, each of them occupied. */
const exactly = (c: YogaChart, set: number[]) => {
  const occ = occupiedHouses(c);
  return occ.length === set.length && set.every(h => occ.includes(h));
};
const span = (start: number, len: number) => Array.from({ length: len }, (_, i) => ((start - 1 + i) % 12) + 1);
const alt = (start: number) => span(start, 12).filter((_, i) => i % 2 === 0);
const hl = (hs: number[]) => listNames(hs.map(ordinal));

const NAB: Nab[] = [
  // Asraya
  { id: 'rajju', name: 'Rajju', kind: 'Asraya', rule: 'All seven planets in movable signs.', result: 'Fond of travel, attractive, earns abroad; can be harsh.', bphs: '35.7, 35.18', sar: '21.18, 21.43', test: c => SEVEN.every(n => c.p[n].sign % 3 === 0) ? 'All seven planets are in movable signs.' : null },
  { id: 'musala', name: 'Musala', kind: 'Asraya', rule: 'All seven planets in fixed signs.', result: 'Honour, wealth and learning; steady, dutiful and well known.', bphs: '35.7, 35.19', sar: '21.18, 21.44', test: c => SEVEN.every(n => c.p[n].sign % 3 === 1) ? 'All seven planets are in fixed signs.' : null },
  { id: 'nala', name: 'Nala', kind: 'Asraya', rule: 'All seven planets in dual signs.', result: 'Skilful, helpful to relatives, gathers money; uneven build.', bphs: '35.7, 35.20', sar: '21.18, 21.45', test: c => SEVEN.every(n => c.p[n].sign % 3 === 2) ? 'All seven planets are in dual signs.' : null },
  // Dala
  {
    id: 'mala', name: 'Mala', aka: 'Srik', kind: 'Dala', rule: 'Three kendras occupied by benefics only.', result: 'Happy, with vehicles, clothes, wealth and pleasures.', bphs: '35.8, 35.21', sar: '21.18, 21.41',
    test: c => { const k = KENDRA.filter(h => { const o = c.occupantsOfHouse(h); return o.length && o.every(n => c.isBenefic(n)); }); const bad = KENDRA.some(h => c.occupantsOfHouse(h).some(n => c.isMalefic(n))); return k.length >= 3 && !bad ? `Benefics alone occupy the ${hl(k)} houses.` : null; },
  },
  {
    id: 'sarpa', name: 'Sarpa', aka: 'Bhujanga', kind: 'Dala', rule: 'Three kendras occupied by malefics only.', result: 'Crooked or unkind, troubled and dependent on others.', bphs: '35.8, 35.22', sar: '21.18, 21.42',
    test: c => { const k = KENDRA.filter(h => { const o = c.occupantsOfHouse(h); return o.length && o.every(n => c.isMalefic(n)); }); const good = KENDRA.some(h => c.occupantsOfHouse(h).some(n => c.isBenefic(n))); return k.length >= 3 && !good ? `Malefics alone occupy the ${hl(k)} houses.` : null; },
  },
  // Akriti
  { id: 'gada', name: 'Gada', kind: 'Akriti', rule: 'All planets in two successive kendras.', result: 'Strives for wealth and honour; performs rites; gold and gems.', bphs: '35.9, 35.23', sar: '21.13, 21.32', test: c => { for (const [a, b] of [[1, 4], [4, 7], [7, 10], [10, 1]]) if (exactly(c, [a, b].sort((x, y) => x - y))) return `All planets are in the ${hl([a, b])} houses.`; return null; } },
  { id: 'sakata', name: 'Sakata', kind: 'Akriti', rule: 'All planets in the 1st and 7th.', result: 'Ups and downs, illness and hardship; a laborious living.', bphs: '35.9, 35.24', sar: '21.15, 21.30', test: c => exactly(c, [1, 7]) ? 'All planets are in the 1st and 7th houses.' : null },
  { id: 'vihaga', name: 'Vihaga', aka: 'Pakshi', kind: 'Akriti', rule: 'All planets in the 4th and 10th.', result: 'Roaming, works as a messenger or go-between; quarrelsome.', bphs: '35.9, 35.25', sar: '21.15, 21.31', test: c => exactly(c, [4, 10]) ? 'All planets are in the 4th and 10th houses.' : null },
  { id: 'sringataka', name: 'Sringataka', kind: 'Akriti', rule: 'All planets in the 1st, 5th and 9th.', result: 'Prosperous and favoured by those in power; combative; a good spouse.', bphs: '35.9, 35.26', sar: '21.15, 21.33', test: c => exactly(c, [1, 5, 9]) ? 'All planets are in the 1st, 5th and 9th houses.' : null },
  { id: 'hala', name: 'Hala', kind: 'Akriti', rule: 'All planets in the 2nd, 6th, 10th, or 3rd, 7th, 11th, or 4th, 8th, 12th.', result: 'Lives by agriculture or service; eats well but is short of money.', bphs: '35.10, 35.27', sar: '21.15, 21.34', test: c => { for (const t of [[2, 6, 10], [3, 7, 11], [4, 8, 12]]) if (exactly(c, t)) return `All planets are in the ${hl(t)} houses.`; return null; } },
  {
    id: 'vajra', name: 'Vajra', kind: 'Akriti', rule: 'Benefics in the 1st and 7th, malefics in the 4th and 10th.', result: 'Happy at the start and end of life; brave and good-looking.', bphs: '35.10, 35.28', sar: '21.14, 21.26',
    test: c => { const o = (h: number) => c.occupantsOfHouse(h); if (!exactly(c, [1, 4, 7, 10])) return null; return [1, 7].every(h => o(h).every(n => c.isBenefic(n))) && [4, 10].every(h => o(h).every(n => c.isMalefic(n))) ? 'Benefics hold the 1st and 7th, malefics the 4th and 10th.' : null; },
  },
  {
    id: 'yava', name: 'Yava', kind: 'Akriti', rule: 'Malefics in the 1st and 7th, benefics in the 4th and 10th.', result: 'Keeps religious observances; happiest and richest in middle life; generous.', bphs: '35.10, 35.29', sar: '21.14, 21.27',
    test: c => { const o = (h: number) => c.occupantsOfHouse(h); if (!exactly(c, [1, 4, 7, 10])) return null; return [1, 7].every(h => o(h).every(n => c.isMalefic(n))) && [4, 10].every(h => o(h).every(n => c.isBenefic(n))) ? 'Malefics hold the 1st and 7th, benefics the 4th and 10th.' : null; },
  },
  { id: 'kamala', name: 'Kamala', aka: 'Padma', kind: 'Akriti', rule: 'All planets in the four kendras.', result: 'Famous, virtuous, long-lived and rich; a person of high rank.', bphs: '35.11, 35.30', sar: '21.14, 21.28', test: c => exactly(c, [1, 4, 7, 10]) ? 'All planets are in the four kendras.' : null },
  { id: 'vapi', name: 'Vapi', kind: 'Akriti', rule: 'All planets in the panapharas (2, 5, 8, 11) or all in the apoklimas (3, 6, 9, 12).', result: 'Good at saving; lasting wealth and happiness from children.', bphs: '35.11, 35.31', sar: '21.14, 21.29', test: c => { const occ = occupiedHouses(c); if (occ.length < 2) return null; if (occ.every(h => PANAPHARA.includes(h))) return `All planets are in panaphara houses (${hl(occ)}).`; if (occ.every(h => APOKLIMA.includes(h))) return `All planets are in apoklima houses (${hl(occ)}).`; return null; } },
  ...([['yupa', 'Yupa', 1, 'Charitable, self-reliant and religious; observes vows; comfortable.', '35.13, 35.32', '21.12, 21.37'],
    ['ishu', 'Ishu', 4, 'Works with weapons or enforcement; hunting, prisons; harsh.', '35.13, 35.33', '21.12, 21.38'],
    ['shakti', 'Shakti', 7, 'Short of money and unlucky in effort, but able in conflict.', '35.13, 35.34', '21.12, 21.39'],
    ['danda', 'Danda', 10, 'Separation from family, poverty and service under others.', '35.13, 35.35', '21.12, 21.40']] as const).map(([id, name, s, result, bphs, sar]): Nab => ({
    id, name, aka: id === 'ishu' ? 'Sara' : undefined, kind: 'Akriti', rule: `All planets in the four consecutive houses from the ${ordinal(s)}.`, result, bphs, sar,
    test: (c: YogaChart) => exactly(c, span(s, 4).sort((a, b) => a - b)) ? `All planets fill the ${hl(span(s, 4))} houses.` : null,
  })),
  ...([['nauka', 'Nauka', 1, 'Lives by water or trade; wealthy and famous, but tight-fisted.', '35.14, 35.36', '21.11, 21.21'],
    ['kuta', 'Kuta', 4, 'Deceitful, poor, works in prisons or forts.', '35.14, 35.37', '21.11, 21.22'],
    ['chhatra', 'Chhatra', 7, 'Kind and helpful to his own people; happy in youth and old age.', '35.14, 35.38', '21.11, 21.23'],
    ['chapa', 'Chapa', 10, 'Restless and untruthful; short of money in middle life.', '35.14, 35.39', '21.11, 21.24']] as const).map(([id, name, s, result, bphs, sar]): Nab => ({
    id, name, aka: id === 'chapa' ? 'Karmuka' : id === 'nauka' ? 'Nau' : undefined, kind: 'Akriti', rule: `All planets in the seven consecutive houses from the ${ordinal(s)}.`, result, bphs, sar,
    test: (c: YogaChart) => exactly(c, span(s, 7).sort((a, b) => a - b)) ? `The planets fill the seven houses from the ${ordinal(s)} to the ${ordinal(span(s, 7)[6])}.` : null,
  })),
  {
    id: 'ardhachandra', name: 'Ardha Chandra', kind: 'Akriti', rule: 'All planets in seven consecutive houses starting from a house that is not a kendra.', result: 'Fortunate, a leader of forces, favoured by rulers; gold and jewels.', bphs: '35.40', sar: '21.13, 21.25',
    test: c => { for (const s of [2, 3, 5, 6, 8, 9, 11, 12]) if (exactly(c, span(s, 7).sort((a, b) => a - b))) return `The planets fill the seven houses from the ${ordinal(s)} to the ${ordinal(span(s, 7)[6])}.`; return null; },
  },
  { id: 'chakra', name: 'Chakra', kind: 'Akriti', rule: 'All planets in the six alternate houses from the Lagna (1, 3, 5, 7, 9, 11).', result: 'A ruler honoured by other rulers.', bphs: '35.15, 35.41', sar: '21.16, 21.35', test: c => exactly(c, alt(1)) ? 'The planets fill the 1st, 3rd, 5th, 7th, 9th and 11th houses.' : null },
  { id: 'samudra', name: 'Samudra', kind: 'Akriti', rule: 'All planets in the six alternate houses from the 2nd (2, 4, 6, 8, 10, 12).', result: 'Great wealth and jewels; steady, truthful and liked.', bphs: '35.15, 35.42', sar: '21.16, 21.36', test: c => exactly(c, alt(2)) ? 'The planets fill the 2nd, 4th, 6th, 8th, 10th and 12th houses.' : null },
  // Sankhya, by the number of signs occupied
  ...([[7, 'vallaki', 'Vallaki', 'Veena', 'Fond of music and the arts, skilled, a leader; wealthy.', '35.16-17, 35.43'],
    [6, 'dama', 'Dama', 'Damini', 'Wealthy, famous, generous; many children.', '35.16-17, 35.44'],
    [5, 'pasa', 'Pasa', undefined, 'Earns well with many dependants, but risks entanglement or confinement.', '35.16-17, 35.45'],
    [4, 'kedara', 'Kedara', undefined, 'Lives by land and farming; truthful and helpful; wealthy.', '35.16-17, 35.46'],
    [3, 'shula', 'Shula', 'Soola', 'Sharp, brave and combative; fame through struggle, little money.', '35.16-17, 35.47'],
    [2, 'yuga', 'Yuga', undefined, 'Unorthodox views, short of money and support.', '35.16-17, 35.48'],
    [1, 'gola', 'Gola', undefined, 'Poor, unlearned and unhappy; low energy.', '35.16-17, 35.49']] as const).map(([n, id, name, aka, result, bphs]): Nab => ({
    id, name, aka, kind: 'Sankhya', rule: `The seven planets occupy exactly ${n} sign${n === 1 ? '' : 's'}.`, result, bphs, sar: '21.19',
    test: (c: YogaChart) => new Set(SEVEN.map(p => c.p[p].sign)).size === n ? `The seven planets occupy ${n} sign${n === 1 ? '' : 's'}.` : null,
  })),
];

const KIND_NOTE: Record<Kind, string> = {
  Asraya: 'Asraya (sign-based) Nabhasa yoga.',
  Dala: 'Dala (petal) Nabhasa yoga.',
  Akriti: 'Akriti (shape) Nabhasa yoga.',
  Sankhya: 'Sankhya (number) Nabhasa yoga: counts only when no other Nabhasa yoga is present.',
};

/** Which Nabhasa yogas hold, after the precedence rules. */
export function nabhasaPresent(c: YogaChart): Set<string> {
  const raw = new Set(NAB.filter(n => n.test(c)).map(n => n.id));
  const kinds = (k: Kind) => NAB.filter(n => n.kind === k && raw.has(n.id));
  const out = new Set<string>();
  const others = [...kinds('Dala'), ...kinds('Akriti')];
  for (const n of others) out.add(n.id);
  if (!others.length) for (const n of kinds('Asraya')) out.add(n.id);
  if (!others.length && !kinds('Asraya').length) for (const n of kinds('Sankhya')) out.add(n.id);
  return out;
}

export const NABHASA: YogaDef[] = NAB.map(n => ({
  id: `nabhasa-${n.id}`,
  name: `${n.name} Yoga`,
  aka: n.aka,
  category: 'Nabhasa' as const,
  rule: n.rule,
  result: n.result,
  sources: [{ src: 'BPHS' as const, ref: n.bphs }, { src: 'SAR' as const, ref: n.sar }, ...(n.kind === 'Sankhya' ? [{ src: 'PD' as const, ref: '6.39-41' }] : [])],
  variant: `${KIND_NOTE[n.kind]} Nabhasa results act throughout life, not only in a dasa (BPHS 35.50).`,
  detect: (c: YogaChart): YogaHit | null => {
    const why = n.test(c);
    if (!why) return null;
    if (!nabhasaPresent(c).has(n.id)) return null;
    return { why };
  },
}));
