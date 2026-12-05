import { DUSTHANA, EXALT, KENDRA, SEVEN, SIGN_LORD, countFrom, listNames, ordinal, signName, type Seven, type YogaChart } from '../chart';
import type { YogaDef, YogaHit } from '../types';

// ---- Parivartana (Phaladeepika 6.32-33) --------------------------------------

/** Every exchange of signs between two of the seven planets, with the houses involved. */
export function exchanges(c: YogaChart): { a: Seven; b: Seven; houses: [number, number] }[] {
  const out: { a: Seven; b: Seven; houses: [number, number] }[] = [];
  for (let i = 0; i < SEVEN.length; i++) for (let j = i + 1; j < SEVEN.length; j++) {
    const a = SEVEN[i], b = SEVEN[j];
    if (!c.exchanged(a, b)) continue;
    const ha = c.p[a].house, hb = c.p[b].house;
    out.push({ a, b, houses: ha < hb ? [ha, hb] : [hb, ha] });
  }
  return out;
}

const parivartana = (kind: 'Maha' | 'Khala' | 'Dainya'): YogaDef => ({
  id: `parivartana-${kind.toLowerCase()}`,
  name: `${kind} Parivartana Yoga`,
  category: 'Parivartana',
  rule: {
    Maha: 'Two house lords exchange signs, neither house being the 3rd, 6th, 8th or 12th (28 of the 66 possible exchanges).',
    Khala: 'Two house lords exchange signs and one of the houses is the 3rd, with no 6th, 8th or 12th involved (8 exchanges).',
    Dainya: 'Two house lords exchange signs and one of the houses is the 6th, 8th or 12th (30 exchanges).',
  }[kind],
  result: {
    Maha: 'The two houses support each other fully: wealth, status, good clothes and vehicles, and the favour of those in power. Each lord acts as if in its own sign.',
    Khala: 'Fortunes swing: periods of boldness and gain alternate with rash speech or setbacks; success comes through effort and courage.',
    Dainya: 'The good house is drawn into the trouble of the dusthana: obstacles, enemies or losses in the matters of the other house, unless other factors protect it.',
  }[kind],
  sources: [{ src: 'PD', ref: '6.32-33' }],
  variant: kind === 'Dainya' ? 'When both houses are dusthanas (for example the 6th and 8th lords exchanging) the effect behaves more like Viparita Raja yoga: one trouble cancels another.' : undefined,
  detect: c => {
    const hits: YogaHit[] = [];
    for (const x of exchanges(c)) {
      const [h1, h2] = x.houses;
      const dus = [h1, h2].some(h => DUSTHANA.includes(h));
      const third = [h1, h2].includes(3);
      const k = dus ? 'Dainya' : third ? 'Khala' : 'Maha';
      if (k !== kind) continue;
      const bothDus = DUSTHANA.includes(h1) && DUSTHANA.includes(h2);
      hits.push({
        why: `${x.a} sits in ${signName(c.p[x.a].sign)} (${ordinal(c.p[x.a].house)}), ruled by ${x.b}; ${x.b} sits in ${signName(c.p[x.b].sign)} (${ordinal(c.p[x.b].house)}), ruled by ${x.a}. Houses exchanged: ${ordinal(h1)} and ${ordinal(h2)}.`,
        label: `${ordinal(h1)} ↔ ${ordinal(h2)}`,
        caveat: bothDus ? 'Both houses are dusthanas; see the note on Viparita-like results.' : undefined,
      });
    }
    return hits.length ? hits : null;
  },
});

export const PARIVARTANA: YogaDef[] = [parivartana('Maha'), parivartana('Khala'), parivartana('Dainya')];

// ---- Viparita Raja yogas (Phaladeepika 6.57-69) ----------------------------------

const viparita = (id: string, name: string, house: 6 | 8 | 12, verse: string, result: string): YogaDef => ({
  id, name: `${name} Yoga`, aka: 'Viparita Raja Yoga', category: 'Viparita',
  rule: `The ${ordinal(house)} lord in the 6th, 8th or 12th house.`,
  result,
  sources: [{ src: 'PD', ref: verse }],
  variant: 'Marked partial here when the same planet also rules a kendra or trikona, or sits with the Lagna lord, because its fall into a dusthana then hurts those matters too.',
  detect: c => {
    const lord = c.lordOf(house);
    const h = c.p[lord].house;
    if (!DUSTHANA.includes(h)) return null;
    const why = `${ordinal(house)} lord ${c.describe(lord)}.`;
    const good = c.housesRuled(lord).filter(x => x !== house && (KENDRA.includes(x) || x === 5 || x === 9));
    const ll = c.lordOf(1);
    const withLagnaLord = ll !== lord && c.together(lord, ll);
    if (good.length) return { why, strength: 'partial', caveat: `${lord} also rules the ${listNames(good.map(ordinal))}, so the matters of ${good.length > 1 ? 'those houses' : 'that house'} suffer along with the gain.` };
    if (withLagnaLord) return { why, strength: 'partial', caveat: `Lagna lord ${ll} sits with it in the dusthana, which weakens the native as well.` };
    return { why };
  },
});

export const VIPARITA: YogaDef[] = [
  viparita('harsha', 'Harsha', 6, '6.57, 6.63', 'Happy, healthy and strong; overcomes enemies, avoids wrongdoing, and enjoys fame, friends and wealth.'),
  viparita('sarala', 'Sarala', 8, '6.57, 6.65', 'Long-lived, fearless and learned; prosperous, successful against opposition and well known.'),
  viparita('vimala', 'Vimala', 12, '6.57, 6.69', 'Spends little and saves, independent, of good conduct and respected; happy in a quiet way.'),
];

// ---- Neecha Bhanga (Phaladeepika 7.26-30) -------------------------------------------

/** The planet exalted in a sign, if any of the seven is. */
const exaltedIn = (sign: number): Seven | undefined => SEVEN.find(n => EXALT[n][0] === sign);

export function neechaBhangaReasons(c: YogaChart, n: Seven): string[] {
  const deb = c.p[n].sign;
  const depLord = SIGN_LORD[deb];
  const exLord = SIGN_LORD[EXALT[n][0]];
  const exPlanet = exaltedIn(deb);
  const kFrom = (x: Seven) => {
    const fromL = KENDRA.includes(c.p[x].house), fromM = KENDRA.includes(countFrom(c.p.Moon.sign, c.p[x].sign));
    return fromL ? 'from the Lagna' : fromM && x !== 'Moon' ? 'from the Moon' : null;
  };
  const out: string[] = [];
  for (const [label, x] of [['lord of the debilitation sign', depLord], ['lord of its exaltation sign', exLord]] as const) {
    if (x === n) continue;
    const k = kFrom(x);
    if (k) out.push(`${x}, ${label}, is in a kendra ${k} (7.26)`);
  }
  if (depLord !== exLord && depLord !== n && exLord !== n && c.mutualKendra(c.p[depLord].sign, c.p[exLord].sign)) out.push(`${depLord} and ${exLord} (lords of its debilitation and exaltation signs) are in mutual kendras (7.27)`);
  if (depLord !== n && c.aspects(depLord, n)) out.push(`its dispositor ${depLord} aspects it (7.28)`);
  if (exPlanet && exPlanet !== n && exPlanet !== depLord) {
    const k = KENDRA.includes(c.p[exPlanet].house);
    if (k) out.push(`${exPlanet}, which is exalted in ${signName(deb)}, is in a kendra from the Lagna (7.30)`);
  }
  return out;
}

export const NEECHA_BHANGA: YogaDef[] = [{
  id: 'neecha-bhanga', name: 'Neecha Bhanga Raja Yoga', category: 'Neecha Bhanga',
  rule: 'A debilitated planet whose fall is cancelled: the lord of its debilitation sign or of its exaltation sign in a kendra from the Lagna or Moon; those two lords in mutual kendras; its dispositor aspecting it; or the planet exalted in that sign in a kendra.',
  result: 'The weakness turns into strength: early struggle in the planet’s matters, then a marked rise, often to a high position. The more cancellations, the stronger the rise.',
  sources: [{ src: 'PD', ref: '7.26-30' }],
  variant: 'Phaladeepika 7.28 adds that the result is best when the debilitated planet is not in the 6th, 8th or 12th. The common modern rule "debilitated planet in a kendra" is not in these verses and is not used.',
  detect: c => {
    const hits: YogaHit[] = [];
    for (const n of SEVEN) {
      if (!c.isDebilitated(n)) continue;
      const r = neechaBhangaReasons(c, n);
      if (!r.length) continue;
      const dus = DUSTHANA.includes(c.p[n].house);
      const comb = c.isCombust(n);
      const weak = dus || comb || r.length < 2;
      hits.push({
        why: `${c.describe(n)}: ${r.join('; ')}.`,
        label: `${n} (${r.length} cancellation${r.length > 1 ? 's' : ''})`,
        strength: weak ? 'partial' : 'full',
        caveat: [r.length < 2 ? 'Only one cancelling condition.' : '', dus ? `${n} is in the ${ordinal(c.p[n].house)}, a dusthana (7.28).` : '', comb ? `${n} is also combust.` : ''].filter(Boolean).join(' ') || undefined,
      });
    }
    return hits.length ? hits : null;
  },
}];
