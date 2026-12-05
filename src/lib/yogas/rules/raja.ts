import { DIG_BALA_HOUSE, DUSTHANA, EXALT, KENDRA, NINE, SEVEN, SIGN_LORD, TRIKONA, countFrom, isSeven, listNames, ordinal, signName, type Graha, type Seven, type YogaChart } from '../chart';
import type { YogaDef, YogaHit } from '../types';

/** How two planets are linked, strongest first: exchange, conjunction, mutual aspect. */
export function link(c: YogaChart, a: Graha, b: Graha): string | null {
  if (a === b) return null;
  if (c.exchanged(a, b)) return 'exchange signs';
  if (c.together(a, b)) return `are together in the ${ordinal(c.p[a].house)} house`;
  if (c.mutualAspect(a, b)) return 'aspect each other';
  return null;
}

const MOOLA_SIGN: Record<Seven, number> = { Sun: 4, Moon: 1, Mars: 0, Mercury: 5, Jupiter: 8, Venus: 6, Saturn: 10 };
/** BPHS 34.15: a kendra/trikona lord that also rules the 6th, 8th or 12th spoils the yoga, unless its moolatrikona sign is the good house. The Lagna lord is exempt. */
export function spoiled(c: YogaChart, planet: Graha, goodHouses: number[]): string | null {
  if (!isSeven(planet) || planet === c.lordOf(1)) return null;
  const owns = c.housesRuled(planet);
  const bad = owns.filter(h => DUSTHANA.includes(h));
  if (!bad.length) return null;
  const mtHouse = countFrom(c.lagnaSign, MOOLA_SIGN[planet]);
  if (goodHouses.includes(mtHouse)) return null;
  return `${planet} also rules the ${listNames(bad.map(ordinal))}`;
}

const goodPlace = (c: YogaChart, n: Graha) => !DUSTHANA.includes(c.p[n].house);

export const RAJA: YogaDef[] = [
  {
    id: 'yogakaraka', name: 'Yogakaraka planet', category: 'Raja',
    rule: 'One planet rules both a kendra (4th, 7th, 10th) and a trikona (5th, 9th).',
    result: 'That planet alone produces Raja yoga: its periods bring status, authority and gains, the more so when it is well placed and strong.',
    sources: [{ src: 'BPHS', ref: '34.13' }, { src: 'LP', ref: 'Yoga adhyaya' }],
    detect: c => {
      const hits: YogaHit[] = [];
      for (const n of SEVEN) {
        const owns = c.housesRuled(n);
        const k = owns.filter(h => [4, 7, 10].includes(h)), t = owns.filter(h => [5, 9].includes(h));
        if (!k.length || !t.length) continue;
        const weak = c.isDebilitated(n) || c.isCombust(n) || DUSTHANA.includes(c.p[n].house);
        hits.push({
          why: `${n} rules the ${listNames([...k, ...t].sort((a, b) => a - b).map(ordinal))}; ${c.describe(n)}.`,
          label: n, strength: weak ? 'partial' : 'full',
          caveat: weak ? `${n} is ${listNames([c.isDebilitated(n) ? 'debilitated' : '', c.isCombust(n) ? 'combust' : '', DUSTHANA.includes(c.p[n].house) ? `in the ${ordinal(c.p[n].house)} house` : ''].filter(Boolean))}, which limits what it can deliver.` : undefined,
        });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'dharma-karmadhipati', name: 'Dharma-Karmadhipati Raja Yoga', category: 'Raja',
    rule: 'The lords of the 9th and 10th exchange signs, sit together in a good house, or aspect each other.',
    result: 'The strongest Parashari Raja yoga: rise in career and standing through right action; fortune and authority in the periods of the two lords.',
    sources: [{ src: 'BPHS', ref: '34.11-12' }, { src: 'PD', ref: '6.37-38' }, { src: 'BR', ref: '9.14' }, { src: 'LP', ref: 'Yoga adhyaya' }],
    variant: 'Laghu Parashari: if the 9th lord also rules the 8th, or the 10th lord the 11th, their link does not count unless they are joined in the 9th or 10th.',
    detect: c => {
      const a = c.lordOf(9), b = c.lordOf(10);
      const l = link(c, a, b);
      if (!l) return null;
      const why = `9th lord ${a} and 10th lord ${b} ${l}.`;
      if (c.together(a, b) && !goodPlace(c, a)) return { why, strength: 'partial', caveat: `Joined in the ${ordinal(c.p[a].house)}, a dusthana; Phaladeepika 6.37 asks for a good house.` };
      const lp: string[] = [];
      if (c.housesRuled(a).includes(8)) lp.push(`${a} also rules the 8th`);
      if (c.housesRuled(b).includes(11)) lp.push(`${b} also rules the 11th`);
      if (lp.length && !(c.together(a, b) && [9, 10].includes(c.p[a].house))) return { why, strength: 'cancelled', caveat: `Laghu Parashari: ${lp.join(' and ')}, and they are not joined in the 9th or 10th.` };
      return { why };
    },
  },
  {
    id: 'kendra-trikona', name: 'Kendra–Trikona Raja Yoga', aka: 'Parashari Raja yoga', category: 'Raja',
    rule: 'A kendra lord (1, 4, 7, 10) and a trikona lord (1, 5, 9) exchange signs, join, or aspect each other.',
    result: 'Raja yoga: power, recognition and prosperity, felt most in the periods of the two lords; stronger when the link falls in a kendra or trikona.',
    sources: [{ src: 'BPHS', ref: '34.11-12, 34.15' }, { src: 'BPHS', ref: '39.37, 41.28' }, { src: 'LP', ref: 'Yoga adhyaya' }],
    variant: 'Phaladeepika 6.37 calls the conjunction of a kendra lord and a trikona lord in a good house Sankha yoga. The 9th–10th link is shown separately as Dharma-Karmadhipati Raja Yoga.',
    detect: c => {
      const hits: YogaHit[] = [];
      const seen = new Set<string>();
      const nine = c.lordOf(9), ten = c.lordOf(10);
      for (const kh of KENDRA) for (const th of TRIKONA) {
        if (kh === 1 && th === 1) continue;
        const a = c.lordOf(kh), b = c.lordOf(th);
        if (a === b) continue;
        const key = [a, b].sort().join('-');
        if (seen.has(key)) continue;
        if ((a === nine && b === ten) || (a === ten && b === nine)) { seen.add(key); continue; }
        const l = link(c, a, b);
        if (!l) continue;
        seen.add(key);
        const roleA = c.housesRuled(a).map(ordinal), roleB = c.housesRuled(b).map(ordinal);
        const why = `${a} (lord of ${listNames(roleA)}) and ${b} (lord of ${listNames(roleB)}) ${l}.`;
        const sp = [spoiled(c, a, [kh, th]), spoiled(c, b, [kh, th])].filter(Boolean);
        if (sp.length) { hits.push({ why, label: `${a} + ${b}`, strength: 'cancelled', caveat: `BPHS 34.15: ${sp.join('; ')}.` }); continue; }
        const inGood = c.together(a, b) ? (KENDRA.includes(c.p[a].house) || TRIKONA.includes(c.p[a].house)) : true;
        hits.push({ why, label: `${a} + ${b}`, strength: inGood ? 'full' : 'partial', caveat: inGood ? undefined : `Joined in the ${ordinal(c.p[a].house)} house, outside the kendras and trikonas.` });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'trikona-lords', name: 'Trikona lords’ Raja Yoga', category: 'Raja',
    rule: 'The 5th and 9th lords join, aspect each other or exchange signs.',
    result: 'Kingdom-giving combination: fortune, merit and the support of superiors; a person of good family rises to the top.',
    sources: [{ src: 'BPHS', ref: '39.33-34' }],
    detect: c => {
      const a = c.lordOf(5), b = c.lordOf(9);
      const l = link(c, a, b);
      return l ? { why: `5th lord ${a} and 9th lord ${b} ${l}.` } : null;
    },
  },
  {
    id: 'maha-raja', name: 'Maha Raja Yoga (Lagna and 5th lords)', category: 'Raja',
    rule: 'The Lagna lord and the 5th lord exchange signs.',
    result: 'A great Raja yoga: fame, authority and the fruit of past merit.',
    sources: [{ src: 'BPHS', ref: '39.6-7' }],
    detect: c => {
      const a = c.lordOf(1), b = c.lordOf(5);
      return c.exchanged(a, b) ? { why: `Lagna lord ${a} is in the 5th lord’s sign and 5th lord ${b} in the Lagna lord’s sign.` } : null;
    },
  },
  {
    id: 'lagna-tenth-exchange', name: 'Lagna and 10th lords exchange', category: 'Raja',
    rule: 'The Lagna lord and the 10th lord exchange signs.',
    result: 'Close association with rulers and government; a prominent public role.',
    sources: [{ src: 'BPHS', ref: '40.13' }],
    detect: c => {
      const a = c.lordOf(1), b = c.lordOf(10);
      return c.exchanged(a, b) ? { why: `Lagna lord ${a} and 10th lord ${b} exchange signs.` } : null;
    },
  },
  {
    id: 'fourth-tenth-exchange', name: '4th and 10th lords exchange, linked to the trikona lords', category: 'Raja',
    rule: 'The 4th lord in the 10th and the 10th lord in the 4th, both joined with or aspecting the 5th and 9th lords.',
    result: 'Gains a kingdom-like position: authority, property and public standing.',
    sources: [{ src: 'BPHS', ref: '39.35' }],
    detect: c => {
      const a = c.lordOf(4), b = c.lordOf(10), f = c.lordOf(5), n = c.lordOf(9);
      if (!c.exchanged(a, b)) return null;
      const touch = (x: Graha, y: Graha) => x === y || c.associated(y, x) || c.aspects(x, y);
      if (![a, b].every(x => touch(x, f) && touch(x, n))) return null;
      return { why: `4th lord ${a} and 10th lord ${b} exchange signs and both connect with 5th lord ${f} and 9th lord ${n}.` };
    },
  },
  {
    id: 'four-lords-ninth', name: 'Four lords in the 9th', category: 'Raja',
    rule: 'The lords of the Lagna, 4th, 5th and 10th all in the 9th house.',
    result: 'A ruler with wide fame.',
    sources: [{ src: 'BPHS', ref: '39.36' }],
    detect: c => {
      const lords = [...new Set([1, 4, 5, 10].map(h => c.lordOf(h)))];
      return lords.every(n => c.p[n].house === 9) ? { why: `${listNames(lords)} (lords of the 1st, 4th, 5th and 10th) are all in the 9th.` } : null;
    },
  },
  {
    id: 'jupiter-ninth-own', name: 'Jupiter in its own 9th with Venus or the 5th lord', category: 'Raja',
    rule: 'Jupiter in its own sign as the 9th house, joined by Venus or the 5th lord.',
    result: 'Kingship-giving: fortune, high office and the grace of elders.',
    sources: [{ src: 'BPHS', ref: '39.39' }],
    detect: c => {
      if (c.p.Jupiter.house !== 9 || !c.isOwn('Jupiter')) return null;
      const w = (['Venus', c.lordOf(5)] as Graha[]).filter((n, i, a) => n !== 'Jupiter' && a.indexOf(n) === i && c.together('Jupiter', n));
      return w.length ? { why: `Jupiter is in its own sign ${signName(c.p.Jupiter.sign)} in the 9th, with ${listNames(w)}.` } : null;
    },
  },
  {
    id: 'benefics-1-2-4', name: 'Benefics in the 1st, 2nd and 4th', category: 'Raja',
    rule: 'Benefics in the Lagna, 2nd and 4th, and a malefic in the 3rd.',
    result: 'A ruler or equal to one; comfort, family wealth and courage.',
    sources: [{ src: 'BPHS', ref: '39.17' }],
    detect: c => {
      const ok = [1, 2, 4].every(h => { const o = c.occupantsOfHouse(h, NINE); return o.length && o.every(n => c.isBenefic(n)); });
      const third = c.occupantsOfHouse(3, NINE);
      if (!ok || !third.length || !third.every(n => c.isMalefic(n))) return null;
      return { why: `Benefics alone hold the 1st (${listNames(c.occupantsOfHouse(1, NINE))}), 2nd (${listNames(c.occupantsOfHouse(2, NINE))}) and 4th (${listNames(c.occupantsOfHouse(4, NINE))}); ${listNames(third)} in the 3rd.` };
    },
  },
  {
    id: 'dusthana-lords-weak', name: 'Weak dusthana lords, strong Lagna lord', category: 'Raja',
    rule: 'The 6th, 8th and 12th lords debilitated, in enemy signs or combust, while the Lagna lord is in its own or exaltation sign and occupies or aspects the Lagna.',
    result: 'Raja yoga: enemies, debts and losses lose their power while the self rises.',
    sources: [{ src: 'BPHS', ref: '39.20' }],
    detect: c => {
      const ll = c.lordOf(1);
      const dl = [...new Set([6, 8, 12].map(h => c.lordOf(h)))].filter(n => n !== ll);
      if (!dl.length) return null;
      const weak = (n: Graha) => c.isDebilitated(n) || c.dignity(n) === 'enemy' || c.isCombust(n);
      if (!dl.every(weak)) return null;
      if (!(c.isOwn(ll) || c.isExalted(ll))) return null;
      if (!(c.p[ll].house === 1 || c.aspectsSign(ll, c.lagnaSign))) return null;
      return { why: `${listNames(dl)} (lords of the 6th, 8th, 12th) are weak; Lagna lord ${c.describe(ll)} ${c.p[ll].house === 1 ? 'occupies' : 'aspects'} the Lagna.` };
    },
  },
  {
    id: 'debilitated-dusthana-lord', name: 'Debilitated dusthana lord aspecting the Lagna', category: 'Raja',
    rule: 'One of the 6th, 8th or 12th lords is debilitated and aspects the Lagna.',
    result: 'Raja yoga: the house of trouble is crippled and its lord serves the self.',
    sources: [{ src: 'BPHS', ref: '39.28' }],
    detect: c => {
      const ll = c.lordOf(1);
      const hits = [6, 8, 12].map(h => ({ h, n: c.lordOf(h) })).filter(({ n }) => n !== ll && c.isDebilitated(n) && c.aspectsSign(n, c.lagnaSign));
      return hits.length ? hits.map(({ h, n }) => ({ why: `${ordinal(h)} lord ${n} is debilitated in ${signName(c.p[n].sign)} and aspects the Lagna.` })) : null;
    },
  },
  {
    id: 'tenth-lord-dignified', name: '10th lord dignified, aspecting the Lagna', category: 'Raja',
    rule: 'The 10th lord in its own or exaltation sign aspects the Lagna.',
    result: 'Raja yoga through career: authority and recognition for one’s work.',
    sources: [{ src: 'BPHS', ref: '39.21' }],
    detect: c => {
      const t = c.lordOf(10);
      return (c.isOwn(t) || c.isExalted(t)) && c.aspectsSign(t, c.lagnaSign) ? { why: `10th lord ${c.describe(t)} aspects the Lagna.` } : null;
    },
  },
  {
    id: 'moon-venus', name: 'Moon and Venus in mutual 3rd/11th', category: 'Raja',
    rule: 'The Moon and Venus in the 3rd and 11th from each other, or aspecting each other.',
    result: 'Raja yoga; Jaimini adds plenty of vehicles and comforts.',
    sources: [{ src: 'BPHS', ref: '39.41' }, { src: 'JS', ref: '1.3.28' }],
    detect: c => {
      const d = countFrom(c.p.Moon.sign, c.p.Venus.sign);
      if (d === 3 || d === 11) return { why: `Venus is in the ${ordinal(d)} from the Moon.` };
      if (c.mutualAspect('Moon', 'Venus')) return { why: 'The Moon and Venus aspect each other.' };
      return null;
    },
  },
  {
    id: 'vargottama-raja', name: 'Vargottama Lagna or Moon aspected by four planets', category: 'Raja',
    rule: 'The Lagna in a vargottama navamsa aspected by four or more planets other than the Moon, or a strong vargottama Moon aspected by four or more planets.',
    result: 'Rises to a ruler’s position even from humble beginnings.',
    sources: [{ src: 'BPHS', ref: '39.42-43' }, { src: 'PD', ref: '7.5' }],
    detect: c => {
      const hits: YogaHit[] = [];
      if (c.lagnaNavamsa === c.lagnaSign) {
        const asp = SEVEN.filter(n => n !== 'Moon' && c.aspectsSign(n, c.lagnaSign));
        if (asp.length >= 4) hits.push({ why: `The Lagna is vargottama (${signName(c.lagnaSign)} in rasi and navamsa) and ${listNames(asp)} aspect it.` });
      }
      if (c.p.Moon.navamsa === c.p.Moon.sign) {
        const asp = c.aspectersOf('Moon');
        if (asp.length >= 4) hits.push({ why: `The Moon is vargottama in ${signName(c.p.Moon.sign)} and aspected by ${listNames(asp)}.`, strength: c.isStrong('Moon') ? 'full' : 'partial', caveat: c.isStrong('Moon') ? undefined : `BPHS asks for a strong Moon (${c.strengthNote('Moon')}).` });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'exalted-planets', name: 'Several exalted planets', category: 'Raja',
    rule: 'Three exalted planets; or four or five in exaltation or moolatrikona; six exalted make an emperor.',
    result: 'Royal status rising with the number: wealth and rank, kingship with four or five, an emperor with six.',
    sources: [{ src: 'BPHS', ref: '39.44-46' }],
    detect: c => {
      const ex = SEVEN.filter(n => c.isExalted(n));
      const mt = SEVEN.filter(n => c.isExalted(n) || c.isMoolatrikona(n));
      if (ex.length >= 6) return { why: `${listNames(ex)} are exalted.`, label: 'six exalted' };
      if (mt.length >= 4) return { why: `${listNames(mt)} are exalted or in moolatrikona.`, label: `${mt.length} exalted or moolatrikona` };
      if (ex.length === 3) return { why: `${listNames(ex)} are exalted.`, label: 'three exalted', strength: 'partial', caveat: 'BPHS 39.44: royal rank for one of royal birth, wealth or equal standing for others.' };
      return null;
    },
  },
  {
    id: 'three-benefics-exalted', name: 'Jupiter, Venus and Mercury exalted', category: 'Raja',
    rule: 'Jupiter, Venus and Mercury all exalted, with a benefic in a kendra.',
    result: 'A ruler or equal to one.',
    sources: [{ src: 'BPHS', ref: '39.47' }],
    detect: c => (['Jupiter', 'Venus', 'Mercury'] as Graha[]).every(n => c.isExalted(n)) && c.benefics().some(n => KENDRA.includes(c.p[n].house)) ? { why: 'Jupiter, Venus and Mercury are exalted and a benefic occupies a kendra.' } : null,
  },
  {
    id: 'benefics-kendra-malefics-upachaya', name: 'Benefics in kendras, malefics in 3, 6, 11', category: 'Raja',
    rule: 'All benefics in kendras and all malefics in the 3rd, 6th and 11th.',
    result: 'Attains a throne even from modest birth: lasting power and prosperity.',
    sources: [{ src: 'BPHS', ref: '39.48' }],
    detect: c => {
      const ben = c.benefics(), mal = c.malefics();
      if (!ben.length || !mal.length) return null;
      return ben.every(n => KENDRA.includes(c.p[n].house)) && mal.every(n => [3, 6, 11].includes(c.p[n].house))
        ? { why: `${listNames(ben)} are in kendras; ${listNames(mal)} are in the 3rd, 6th or 11th.` } : null;
    },
  },
  {
    id: 'noon-midnight', name: 'Birth near local noon or midnight', category: 'Raja',
    rule: 'Birth within about an hour (2½ ghatis) of local midday or midnight.',
    result: 'A ruler or equal to one: noon (Abhijit) and midnight births are held especially auspicious.',
    sources: [{ src: 'BPHS', ref: '39.40' }],
    detect: c => {
      const meta = c.input.yogaState?.meta;
      if (!meta?.sunrise || !meta?.sunset || !c.input.jd) return null;
      const jdOf = (s: string) => { const m = s.match(/(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)/); if (!m) return null; const [y, mo, d, h, mi, se] = m.slice(1).map(Number); return Date.UTC(y, mo - 1, d, h, mi, se) / 86400000 + 2440587.5; };
      const sr = jdOf(meta.sunrise), ss = jdOf(meta.sunset);
      if (sr === null || ss === null || ss <= sr) return null;
      const noon = (sr + ss) / 2;
      const jd = c.input.jd;
      const toNoon = Math.abs(jd - noon) * 24;
      const toMidnight = Math.min(Math.abs(jd - (noon + 0.5)), Math.abs(jd - (noon - 0.5))) * 24;
      if (toNoon <= 1) return { why: `Born ${Math.round(toNoon * 60)} minutes from local apparent noon (midpoint of sunrise and sunset).`, label: 'midday' };
      if (toMidnight <= 1) return { why: `Born ${Math.round(toMidnight * 60)} minutes from local midnight.`, label: 'midnight' };
      return null;
    },
  },
  // ---- Phaladeepika ch. 7 -------------------------------------------------
  {
    id: 'pd-dignified-kendras', name: 'Three or more dignified planets in kendras', category: 'Raja',
    rule: 'Three or more planets in their exaltation or own signs in kendras; five or more make a ruler of one born in an ordinary family.',
    result: 'Widely renowned leader; with five or more, a ruler even from ordinary birth.',
    sources: [{ src: 'PD', ref: '7.1-2' }],
    variant: 'Phaladeepika 7.2: for those of royal birth these make kings; for others, their equals. The yoga fails if the planets are combust.',
    detect: c => {
      const list = SEVEN.filter(n => (c.isExalted(n) || c.isOwn(n)) && KENDRA.includes(c.p[n].house));
      if (list.length < 3) return null;
      const comb = list.filter(n => c.isCombust(n));
      return { why: `${list.map(n => c.describe(n)).join('; ')}.`, label: `${list.length} planets`, strength: comb.length ? 'partial' : 'full', caveat: comb.length ? `${listNames(comb)} combust (Phaladeepika 7.2 says eclipsed planets spoil it).` : undefined };
    },
  },
  {
    id: 'pd-digbala', name: 'Planets with directional strength', category: 'Raja',
    rule: 'Two or three planets with full directional strength (Dig bala) make a ruler of one of royal birth; four or more, of anyone.',
    result: 'Victory and leadership; with four or more such planets, rises to high rank from ordinary birth.',
    sources: [{ src: 'PD', ref: '7.4' }],
    variant: 'Full Dig bala: Jupiter and Mercury in the 1st, Moon and Venus in the 4th, Saturn in the 7th, Sun and Mars in the 10th.',
    detect: c => {
      const list = SEVEN.filter(n => c.p[n].house === DIG_BALA_HOUSE[n]);
      if (list.length < 2) return null;
      return { why: `${list.map(n => `${n} in the ${ordinal(c.p[n].house)}`).join(', ')}.`, label: `${list.length} planets`, strength: list.length >= 4 ? 'full' : 'partial', caveat: list.length < 4 ? 'Two or three: for one born into a ruling family (Phaladeepika 7.4).' : undefined };
    },
  },
  {
    id: 'pd-lagna-lord-vargottama', name: 'Vargottama Lagna lord and dignified 9th lord', category: 'Raja',
    rule: 'The Lagna lord vargottama in a kendra or the 9th, and the 9th lord vargottama in its own or exaltation sign.',
    result: 'Great comfort and royal honours.',
    sources: [{ src: 'PD', ref: '7.6' }],
    detect: c => {
      const ll = c.lordOf(1), nl = c.lordOf(9);
      const vg = (n: Graha) => c.p[n].navamsa === c.p[n].sign;
      if (!vg(ll) || !([...KENDRA, 9].includes(c.p[ll].house))) return null;
      if (!vg(nl) || !(c.isOwn(nl) || c.isExalted(nl))) return null;
      return { why: `Lagna lord ${c.describe(ll)} is vargottama; 9th lord ${c.describe(nl)} is vargottama.` };
    },
  },
  {
    id: 'pd-bright-moon', name: 'Bright Moon aspected by a dignified planet', category: 'Raja',
    rule: 'A bright Moon aspected by a planet in its exaltation or own sign; or a full Moon in a kendra other than the Lagna.',
    result: 'Rises to high status even from humble birth.',
    sources: [{ src: 'PD', ref: '7.7' }],
    variant: 'Bright = Moon 120°–240° from the Sun; full = within two tithis of Purnima.',
    detect: c => {
      const hits: YogaHit[] = [];
      if (c.elongation >= 120 && c.elongation <= 240) {
        const asp = c.aspectersOf('Moon').filter(n => c.isExalted(n) || c.isOwn(n));
        if (asp.length) hits.push({ why: `The bright Moon is aspected by ${asp.map(n => c.describe(n)).join('; ')}.` });
      }
      if (c.moonFull && [4, 7, 10].includes(c.p.Moon.house)) hits.push({ why: `The full Moon is in the ${ordinal(c.p.Moon.house)} house.` });
      return hits.length ? hits : null;
    },
  },
  {
    id: 'pd-vargottama-moon', name: 'Vargottama Moon (Phaladeepika)', category: 'Raja',
    rule: 'A vargottama Moon aspected by a strong planet with no malefic in the Lagna; or a full Moon in vargottama.',
    result: 'An influential ruler with a fine appearance and great fame.',
    sources: [{ src: 'PD', ref: '7.13, 7.17' }],
    detect: c => {
      if (c.p.Moon.navamsa !== c.p.Moon.sign) return null;
      if (c.moonFull) return { why: `The full Moon is vargottama in ${signName(c.p.Moon.sign)}.` };
      const strong = c.aspectersOf('Moon').filter(n => c.isStrong(n));
      const malInLagna = c.occupantsOfHouse(1, NINE).filter(n => c.isMalefic(n));
      if (strong.length && !malInLagna.length) return { why: `The Moon is vargottama in ${signName(c.p.Moon.sign)}, aspected by strong ${listNames(strong)}; no malefic in the Lagna.` };
      return null;
    },
  },
  {
    id: 'pd-benefic-ninth', name: 'Bright benefic in the 9th', category: 'Raja',
    rule: 'Jupiter, Mercury, Venus or the Moon in the 9th, not combust, joined or aspected by friendly planets.',
    result: 'A respected leader, honoured by the people like a deity.',
    sources: [{ src: 'PD', ref: '7.14' }],
    detect: c => {
      const hits: YogaHit[] = [];
      for (const n of ['Jupiter', 'Mercury', 'Venus', 'Moon'] as Graha[]) {
        if (c.p[n].house !== 9 || c.isCombust(n)) continue;
        const friends = SEVEN.filter(f => f !== n && c.associated(n, f) && c.relation(n, f) > 0);
        if (friends.length) hits.push({ why: `${c.describe(n)}, not combust, with friendly contact from ${listNames(friends)}.` });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'pd-jupiter-moon-kendra', name: 'Jupiter and Moon in kendras aspected by Venus', category: 'Raja',
    rule: 'Jupiter and the Moon in kendras, aspected by Venus, and no planet debilitated.',
    result: 'Unparalleled fame and high position.',
    sources: [{ src: 'PD', ref: '7.18' }],
    detect: c => {
      if (!KENDRA.includes(c.p.Jupiter.house) || !KENDRA.includes(c.p.Moon.house)) return null;
      if (!c.aspects('Venus', 'Jupiter') || !c.aspects('Venus', 'Moon')) return null;
      if (SEVEN.some(n => c.isDebilitated(n))) return null;
      return { why: `Jupiter (${ordinal(c.p.Jupiter.house)}) and the Moon (${ordinal(c.p.Moon.house)}) are in kendras and both aspected by Venus; no planet is debilitated.` };
    },
  },
  {
    id: 'pd-jupiter-lagna', name: 'Jupiter in the Lagna, Mercury aspected by Jupiter, or a strong Lagna lord in a kendra', category: 'Raja',
    rule: 'Jupiter in the Lagna in any sign but Capricorn; or Mercury in a kendra aspected by Jupiter; or the Lagna lord in a kendra with full strength (read here as Shadbala at least 125% of the required, or exalted or own sign when Shadbala is missing).',
    result: 'Authority whose word is obeyed; command over people and resources.',
    sources: [{ src: 'PD', ref: '7.20' }],
    detect: c => {
      const hits: YogaHit[] = [];
      if (c.p.Jupiter.house === 1 && c.p.Jupiter.sign !== 9) hits.push({ why: `Jupiter is in the Lagna (${signName(c.p.Jupiter.sign)}).` });
      if (KENDRA.includes(c.p.Mercury.house) && c.aspects('Jupiter', 'Mercury')) hits.push({ why: `Mercury in the ${ordinal(c.p.Mercury.house)} (a kendra) is aspected by Jupiter.` });
      const ll = c.lordOf(1);
      const r = c.shadbalaRatio(ll);
      if (KENDRA.includes(c.p[ll].house) && (r !== null ? r >= 1.25 : c.isDignified(ll))) hits.push({ why: `Lagna lord ${c.describe(ll)} is in a kendra with full strength (${c.strengthNote(ll)}).` });
      return hits.length ? hits : null;
    },
  },
  {
    id: 'pd-deep-exaltation', name: 'Planet at its exaltation point aspected by a friend', category: 'Raja',
    rule: 'A planet within a degree of its deepest exaltation, aspected by a friendly planet; or the Sun in its own navamsa with the Moon in its own sign.',
    result: 'A ruler; very wealthy if a friend also joins the exalted planet.',
    sources: [{ src: 'PD', ref: '7.21' }],
    detect: c => {
      const hits: YogaHit[] = [];
      for (const n of SEVEN) {
        if (!c.isExalted(n) || Math.abs(c.p[n].deg - EXALT[n][1]) > 1) continue;
        const fr = c.aspectersOf(n).filter(f => c.relation(n, f) > 0);
        if (fr.length) hits.push({ why: `${n} at ${c.p[n].deg.toFixed(1)}° ${signName(c.p[n].sign)}, its deepest exaltation, aspected by friendly ${listNames(fr)}.` });
      }
      if (c.p.Sun.navamsa === 4 && c.p.Moon.sign === 3) hits.push({ why: 'The Sun is in a Leo navamsa and the Moon in Cancer.' });
      return hits.length ? hits : null;
    },
  },
  {
    id: 'pd-full-moon-sign', name: 'Full Moon exalted or in Pisces', category: 'Raja',
    rule: 'A full Moon in Taurus (exalted), or in Pisces aspected by a friendly planet.',
    result: 'A generous, praised and pre-eminent leader.',
    sources: [{ src: 'PD', ref: '7.22' }],
    detect: c => {
      if (!c.moonFull) return null;
      if (c.p.Moon.sign === 1) return { why: 'The full Moon is exalted in Taurus.' };
      if (c.p.Moon.sign === 11) { const fr = c.aspectersOf('Moon').filter(f => c.relation('Moon', f) > 0); if (fr.length) return { why: `The full Moon is in Pisces, aspected by friendly ${listNames(fr)}.` }; }
      return null;
    },
  },
  {
    id: 'pd-four-rajayogas', name: 'The four Raja yogas of Phaladeepika 7.24', category: 'Raja',
    rule: 'Malefics in the 3rd, 6th and 11th from the Lagna lord or the Moon-sign lord; Mars and Mercury in the 2nd; the Sun and Venus in the 4th; or Mars, Saturn and Jupiter in the 10th, 11th and Lagna.',
    result: 'Each is a Raja yoga: status, authority and success over rivals.',
    sources: [{ src: 'PD', ref: '7.24' }],
    detect: c => {
      const hits: YogaHit[] = [];
      for (const [label, lord] of [['Lagna lord', c.lordOf(1)], ['Moon-sign lord', SIGN_LORD[c.p.Moon.sign]]] as const) {
        const from = c.p[lord].sign;
        const ok = [3, 6, 11].every(h => { const o = c.occupants((from + h - 1) % 12, NINE); return o.length && o.every(n => c.isMalefic(n)); });
        if (ok) hits.push({ why: `Malefics alone occupy the 3rd, 6th and 11th from the ${label} ${lord}.`, label: `malefics around the ${label}` });
      }
      if (c.p.Mars.house === 2 && c.p.Mercury.house === 2) hits.push({ why: 'Mars and Mercury are in the 2nd.', label: 'Mars–Mercury in the 2nd' });
      if (c.p.Sun.house === 4 && c.p.Venus.house === 4) hits.push({ why: 'The Sun and Venus are in the 4th.', label: 'Sun–Venus in the 4th' });
      if (c.p.Mars.house === 10 && c.p.Saturn.house === 11 && c.p.Jupiter.house === 1) hits.push({ why: 'Mars in the 10th, Saturn in the 11th and Jupiter in the Lagna.', label: 'Mars, Saturn, Jupiter' });
      return hits.length ? hits : null;
    },
  },
  {
    id: 'pd-lords-kendra-moon', name: '2nd, 9th or 11th lord in a kendra from the Moon, Jupiter ruling 2/5/11', category: 'Raja',
    rule: 'One of the lords of the 11th, 9th and 2nd in a kendra from the Moon, while Jupiter rules the 2nd, 5th or 11th.',
    result: 'Rules over a large domain: a big organisation or estate.',
    sources: [{ src: 'PD', ref: '7.25' }],
    detect: c => {
      const jr = c.housesRuled('Jupiter').filter(h => [2, 5, 11].includes(h));
      if (!jr.length) return null;
      const lords = [...new Set([11, 9, 2].map(h => c.lordOf(h)))].filter(n => n !== 'Moon' && KENDRA.includes(countFrom(c.p.Moon.sign, c.p[n].sign)));
      return lords.length ? { why: `${listNames(lords)} in a kendra from the Moon; Jupiter rules the ${listNames(jr.map(ordinal))}.` } : null;
    },
  },
  // ---- Bhavartha Ratnakara ch. 9 (any ascendant) -------------------------------
  {
    id: 'br-9th-10th-own', name: '9th and 10th lords each in its own house', category: 'Raja',
    rule: 'The 9th lord in the 9th and the 10th lord in the 10th.',
    result: 'Very fortunate: dharma and karma both strong, giving lasting status.',
    sources: [{ src: 'BR', ref: '9.15' }],
    detect: c => c.lordOf(9) !== c.lordOf(10) && c.p[c.lordOf(9)].house === 9 && c.p[c.lordOf(10)].house === 10 ? { why: `9th lord ${c.lordOf(9)} is in the 9th and 10th lord ${c.lordOf(10)} in the 10th.` } : null,
  },
  {
    id: 'br-9-in-7-10-in-1', name: '9th lord in the 7th, 10th lord in the Lagna', category: 'Raja',
    rule: 'The 9th lord in the 7th house and the 10th lord in the Lagna.',
    result: 'Auspicious: fortune through partnerships and a strong public identity.',
    sources: [{ src: 'BR', ref: '9.16' }],
    detect: c => c.p[c.lordOf(9)].house === 7 && c.p[c.lordOf(10)].house === 1 ? { why: `9th lord ${c.lordOf(9)} is in the 7th and 10th lord ${c.lordOf(10)} in the Lagna.` } : null,
  },
  {
    id: 'br-5-7-10-good', name: '5th, 7th and 10th lords in kendras or trikonas', category: 'Raja',
    rule: 'The lords of the 5th, 7th and 10th all in kendras or trikonas.',
    result: 'Power and fame.',
    sources: [{ src: 'BR', ref: '9.17' }],
    detect: c => {
      const lords = [5, 7, 10].map(h => c.lordOf(h));
      return lords.every(n => KENDRA.includes(c.p[n].house) || TRIKONA.includes(c.p[n].house)) ? { why: lords.map((n, i) => `${ordinal([5, 7, 10][i])} lord ${n} in the ${ordinal(c.p[n].house)}`).join(', ') + '.' } : null;
    },
  },
  {
    id: 'br-2-11-in-10', name: '2nd and 11th lords in the 10th', category: 'Raja',
    rule: 'The 2nd and 11th lords in the 10th house, free of affliction.',
    result: 'Raja yoga through earnings: income rises with career and status.',
    sources: [{ src: 'BR', ref: '9.2' }],
    detect: c => {
      const a = c.lordOf(2), b = c.lordOf(11);
      if (c.p[a].house !== 10 || c.p[b].house !== 10) return null;
      const mal = c.malefics(NINE).filter(n => n !== a && n !== b && (c.p[n].house === 10 || c.aspectsSign(n, c.signOfHouse(10))));
      return { why: `2nd lord ${a} and 11th lord ${b} are in the 10th.`, strength: mal.length ? 'partial' : 'full', caveat: mal.length ? `Afflicted by ${listNames(mal)}.` : undefined };
    },
  },
  {
    id: 'br-four-exalted', name: 'Sun, Jupiter, Mars and Saturn exalted', category: 'Raja',
    rule: 'The Sun, Jupiter, Mars and Saturn all exalted.',
    result: 'Raja yoga of a high order.',
    sources: [{ src: 'BR', ref: '9.18' }],
    detect: c => (['Sun', 'Jupiter', 'Mars', 'Saturn'] as Graha[]).every(n => c.isExalted(n)) ? { why: 'The Sun, Jupiter, Mars and Saturn are all exalted.' } : null,
  },
  {
    id: 'node-yogakaraka', name: 'Rahu or Ketu as yogakaraka', category: 'Raja',
    rule: 'A node in a kendra joined or aspected by a trikona lord, or in a trikona joined or aspected by a kendra lord.',
    result: 'The node gives Raja yoga results in its own dasa: sudden rise, status and gains.',
    sources: [{ src: 'BPHS', ref: '34.17' }, { src: 'BR', ref: '9.3, 12.15' }],
    variant: 'Bhavartha Ratnakara 9.3 adds that Rahu in the 4th, 5th, 10th or 11th gives Raja yoga in its dasa.',
    detect: c => {
      const hits: YogaHit[] = [];
      for (const node of ['Rahu', 'Ketu'] as Graha[]) {
        const h = c.p[node].house;
        const pick = (houses: number[]) => [...new Set(houses.map(x => c.lordOf(x)))].filter(l => c.together(node, l) || c.aspects(l, node));
        if (KENDRA.includes(h)) { const l = pick([5, 9]); if (l.length) hits.push({ why: `${node} in the ${ordinal(h)} (a kendra) is joined or aspected by trikona lord${l.length > 1 ? 's' : ''} ${listNames(l)}.`, label: node }); continue; }
        if (TRIKONA.includes(h)) { const l = pick([4, 7, 10]); if (l.length) hits.push({ why: `${node} in the ${ordinal(h)} (a trikona) is joined or aspected by kendra lord${l.length > 1 ? 's' : ''} ${listNames(l)}.`, label: node }); }
      }
      return hits.length ? hits : null;
    },
  },
];
