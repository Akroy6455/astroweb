import { DUSTHANA, KENDRA, SEVEN, SIGN_LORD, TRIKONA, countFrom, listNames, ordinal, signName, type Graha, type Seven, type YogaChart } from '../chart';
import type { YogaDef, YogaHit } from '../types';

const kt = (c: YogaChart, n: Graha) => KENDRA.includes(c.p[n].house) || TRIKONA.includes(c.p[n].house);
/** Every occupant of the house is benefic, and there is at least one. */
const onlyBenefics = (c: YogaChart, h: number) => { const o = c.occupantsOfHouse(h); return o.length > 0 && o.every(n => c.isBenefic(n)); };
const onlyMalefics = (c: YogaChart, h: number) => { const o = c.occupantsOfHouse(h); return o.length > 0 && o.every(n => c.isMalefic(n)); };
const strongNote = (c: YogaChart, n: Graha, role: string): YogaHit | null => c.isStrong(n) ? null : { why: '', strength: 'partial', caveat: `The text asks for a strong ${role}; ${n} is ${c.strengthNote(n)}.` };

/** Merge a strength note into a hit. */
function withStrength(c: YogaChart, hit: YogaHit, checks: [Graha, string][]): YogaHit {
  const weak = checks.map(([n, role]) => strongNote(c, n, role)).filter((x): x is YogaHit => !!x);
  if (!weak.length) return hit;
  return { ...hit, strength: 'partial', caveat: [hit.caveat, ...weak.map(w => w.caveat)].filter(Boolean).join(' ') };
}

export const NAMED: YogaDef[] = [
  {
    id: 'parvata', name: 'Parvata Yoga', category: 'Named',
    rule: 'Benefics in kendras with no malefic in any kendra, and the 7th and 8th houses either empty or holding benefics only.',
    result: 'Prosperous, generous and eloquent; a leader of the town or community, fond of learning and humour, and well regarded.',
    sources: [{ src: 'BPHS', ref: '36.7-8' }, { src: 'PD', ref: '6.34-36' }],
    variant: 'Some later manuals read the 6th and 8th instead of the 7th and 8th.',
    detect: c => {
      const ben = KENDRA.flatMap(h => c.occupantsOfHouse(h)).filter(n => c.isBenefic(n));
      const mal = KENDRA.flatMap(h => c.occupantsOfHouse(h)).filter(n => c.isMalefic(n));
      if (!ben.length || mal.length) return null;
      const okHouse = (h: number) => c.occupantsOfHouse(h).every(n => c.isBenefic(n));
      if (!okHouse(7) || !okHouse(8)) return null;
      return { why: `${listNames(ben)} in kendras, no malefic in a kendra; the 7th and 8th hold ${[...c.occupantsOfHouse(7), ...c.occupantsOfHouse(8)].length ? 'only benefics' : 'no planets'}.` };
    },
  },
  {
    id: 'kahala', name: 'Kahala Yoga', category: 'Named',
    rule: 'The 4th lord and Jupiter in mutual kendras with a strong Lagna lord; or the 4th lord in its own or exaltation sign joined with the 10th lord.',
    result: 'Bold, energetic and stubborn; heads a group or a small territory, with vehicles and followers.',
    sources: [{ src: 'BPHS', ref: '36.9-10' }, { src: 'PD', ref: '6.34-36' }],
    detect: c => {
      const hits: YogaHit[] = [];
      const f = c.lordOf(4), ll = c.lordOf(1), t = c.lordOf(10);
      if (f !== 'Jupiter' && c.mutualKendra(c.p[f].sign, c.p.Jupiter.sign)) hits.push(withStrength(c, { why: c.together(f, 'Jupiter') ? `4th lord ${f} and Jupiter are together in ${signName(c.p[f].sign)} (the same kendra counts as mutual).` : `4th lord ${f} and Jupiter are in mutual kendras (${signName(c.p[f].sign)}, ${signName(c.p.Jupiter.sign)}).`, label: 'first form' }, [[ll, 'Lagna lord']]));
      if (f !== t && (c.isOwn(f) || c.isExalted(f)) && c.together(f, t)) hits.push({ why: `4th lord ${c.describe(f)} is joined by 10th lord ${t}.`, label: 'second form' });
      return hits.length ? hits : null;
    },
  },
  {
    id: 'chamara', name: 'Chamara Yoga', category: 'Named',
    rule: 'The Lagna lord exalted in a kendra and aspected by Jupiter; or two benefics together in the Lagna, 7th, 9th or 10th.',
    result: 'Honoured by rulers, learned and eloquent, long-lived and famous.',
    sources: [{ src: 'BPHS', ref: '36.11-12' }],
    detect: c => {
      const hits: YogaHit[] = [];
      const ll = c.lordOf(1);
      if (c.isExalted(ll) && KENDRA.includes(c.p[ll].house) && c.aspects('Jupiter', ll)) hits.push({ why: `Lagna lord ${c.describe(ll)} is in a kendra and aspected by Jupiter.`, label: 'first form' });
      for (const h of [1, 7, 9, 10]) {
        const b = c.occupantsOfHouse(h).filter(n => c.isBenefic(n));
        if (b.length >= 2) hits.push({ why: `${listNames(b)}, benefics, are together in the ${ordinal(h)}.`, label: 'second form' });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'sankha', name: 'Sankha Yoga', category: 'Named',
    rule: 'The 5th and 6th lords in mutual kendras with a strong Lagna lord; or the Lagna lord with the 10th lord in a movable sign and the 9th lord strong.',
    result: 'Kind, righteous and long-lived; enjoys a good family, land and comforts.',
    sources: [{ src: 'BPHS', ref: '36.13-14' }],
    variant: 'Phaladeepika 6.37 uses the name Sankha for a kendra lord and a trikona lord together in a good house.',
    detect: c => {
      const hits: YogaHit[] = [];
      const a = c.lordOf(5), b = c.lordOf(6), ll = c.lordOf(1), t = c.lordOf(10), n = c.lordOf(9);
      if (a !== b && c.mutualKendra(c.p[a].sign, c.p[b].sign)) hits.push(withStrength(c, { why: `5th lord ${a} and 6th lord ${b} are in mutual kendras.`, label: 'first form' }, [[ll, 'Lagna lord']]));
      if (ll !== t && c.together(ll, t) && c.p[ll].sign % 3 === 0) hits.push(withStrength(c, { why: `Lagna lord ${ll} and 10th lord ${t} are together in ${signName(c.p[ll].sign)}, a movable sign.`, label: 'second form' }, [[n, '9th lord']]));
      return hits.length ? hits : null;
    },
  },
  {
    id: 'bheri', name: 'Bheri Yoga', category: 'Named',
    rule: 'Planets in the 1st, 2nd, 7th and 12th with a strong 9th lord; or Venus, Jupiter and the Lagna lord in kendras with a strong 9th lord.',
    result: 'Long-lived, wealthy and free of illness; respected, with a good family and a name for righteous conduct.',
    sources: [{ src: 'BPHS', ref: '36.15-16' }],
    detect: c => {
      const hits: YogaHit[] = [];
      const n = c.lordOf(9);
      if ([1, 2, 7, 12].every(h => c.occupantsOfHouse(h).length)) hits.push(withStrength(c, { why: 'The 1st, 2nd, 7th and 12th are all occupied.', label: 'first form' }, [[n, '9th lord']]));
      const trio = [...new Set<Graha>(['Venus', 'Jupiter', c.lordOf(1)])];
      if (trio.every(x => KENDRA.includes(c.p[x].house))) hits.push(withStrength(c, { why: `${listNames(trio)} are in kendras.`, label: 'second form' }, [[n, '9th lord']]));
      return hits.length ? hits : null;
    },
  },
  {
    id: 'srinatha', name: 'Srinatha Yoga', category: 'Named',
    rule: 'The 7th lord in the 10th, and the 10th lord exalted and joined with the 9th lord.',
    result: 'Wealthy, eloquent and devoted; honoured by those in power, with good children.',
    sources: [{ src: 'BPHS', ref: '36.18' }],
    detect: c => {
      const s = c.lordOf(7), t = c.lordOf(10), n = c.lordOf(9);
      if (c.p[s].house !== 10 || !c.isExalted(t) || t === n || !c.together(t, n)) return null;
      return { why: `7th lord ${s} is in the 10th; 10th lord ${c.describe(t)} is with 9th lord ${n}.` };
    },
  },
  {
    id: 'sarada', name: 'Sarada Yoga', category: 'Named',
    rule: 'The 10th lord in the 5th, Mercury in a kendra and the Sun strong in Leo; or Jupiter or Mercury in a trine from the Moon with Mars in the 11th.',
    result: 'Learned and wealthy, with good children and the favour of rulers; a scholar or administrator.',
    sources: [{ src: 'BPHS', ref: '36.19-20' }],
    detect: c => {
      const hits: YogaHit[] = [];
      const t = c.lordOf(10);
      if (c.p[t].house === 5 && KENDRA.includes(c.p.Mercury.house) && c.p.Sun.sign === 4) hits.push(withStrength(c, { why: `10th lord ${t} is in the 5th, Mercury in the ${ordinal(c.p.Mercury.house)} and the Sun in Leo.`, label: 'first form' }, [['Sun', 'Sun']]));
      const tr = (['Jupiter', 'Mercury'] as Graha[]).filter(n => [5, 9].includes(countFrom(c.p.Moon.sign, c.p[n].sign)));
      if (tr.length && c.p.Mars.house === 11) hits.push({ why: `${listNames(tr)} in a trine from the Moon; Mars in the 11th.`, label: 'second form' });
      return hits.length ? hits : null;
    },
  },
  {
    id: 'matsya', name: 'Matsya Yoga', category: 'Named',
    rule: 'Benefics in the Lagna and 9th, both benefics and malefics in the 5th, and malefics in the 4th and 8th.',
    result: 'Kind, learned and religious; well known, with a strong sense of right and wrong; skilled as an astrologer or adviser.',
    sources: [{ src: 'BPHS', ref: '36.21-22' }],
    detect: c => {
      const five = c.occupantsOfHouse(5);
      const mixed = five.some(n => c.isBenefic(n)) && five.some(n => c.isMalefic(n));
      if (!onlyBenefics(c, 1) || !onlyBenefics(c, 9) || !mixed || !onlyMalefics(c, 4) || !onlyMalefics(c, 8)) return null;
      return { why: `Benefics alone in the 1st and 9th, a mix in the 5th (${listNames(five)}), malefics alone in the 4th and 8th.` };
    },
  },
  {
    id: 'kurma', name: 'Kurma Yoga', category: 'Named',
    rule: 'All benefics in the 5th, 6th and 7th in their own, exaltation or friendly signs, and all malefics in the 1st, 3rd and 11th in their own or exaltation signs.',
    result: 'Fame, a calm and virtuous nature, comforts and the regard of others; a leader.',
    sources: [{ src: 'BPHS', ref: '36.23-24' }],
    detect: c => {
      const ben = c.benefics(), mal = c.malefics();
      if (!ben.length || !mal.length) return null;
      if (!ben.every(n => [5, 6, 7].includes(c.p[n].house) && c.isWellPlacedBySign(n))) return null;
      if (!mal.every(n => [1, 3, 11].includes(c.p[n].house) && (c.isOwn(n) || c.isExalted(n)))) return null;
      return { why: `${listNames(ben)} in the 5th–7th, well placed by sign; ${listNames(mal)} in the 1st, 3rd or 11th in own or exaltation signs.` };
    },
  },
  {
    id: 'khadga', name: 'Khadga Yoga', category: 'Named',
    rule: 'The 2nd and 9th lords exchange signs, and the Lagna lord is in a kendra or trikona.',
    result: 'Wealth, learning and good fortune; intelligent, capable and grateful.',
    sources: [{ src: 'BPHS', ref: '36.25-26' }],
    detect: c => {
      const a = c.lordOf(2), b = c.lordOf(9), ll = c.lordOf(1);
      return c.exchanged(a, b) && kt(c, ll) ? { why: `2nd lord ${a} and 9th lord ${b} exchange signs; Lagna lord ${ll} is in the ${ordinal(c.p[ll].house)}.` } : null;
    },
  },
  {
    id: 'kusuma', name: 'Kusuma Yoga', category: 'Named',
    rule: 'A fixed sign rising, Venus in a kendra, the Moon in a trikona with a benefic, and Saturn in the 10th.',
    result: 'A ruler or leader, generous and famous, at the head of family and community.',
    sources: [{ src: 'BPHS', ref: '36.29-30' }],
    detect: c => {
      if (c.lagnaSign % 3 !== 1 || !KENDRA.includes(c.p.Venus.house) || !TRIKONA.includes(c.p.Moon.house) || c.p.Saturn.house !== 10) return null;
      const b = SEVEN.filter(n => n !== 'Moon' && c.together('Moon', n) && c.isBenefic(n));
      return b.length ? { why: `${signName(c.lagnaSign)} (fixed) rising; Venus in the ${ordinal(c.p.Venus.house)}; the Moon in the ${ordinal(c.p.Moon.house)} with ${listNames(b)}; Saturn in the 10th.` } : null;
    },
  },
  {
    id: 'kalpadruma', name: 'Kalpadruma Yoga', aka: 'Parijata', category: 'Named',
    rule: 'The Lagna lord, its dispositor, that planet’s dispositor, and the navamsa dispositor of the last, all in kendras or trikonas or exalted.',
    result: 'Prosperous, principled and powerful; rises steadily and keeps what is gained; generous.',
    sources: [{ src: 'BPHS', ref: '36.33-34' }],
    detect: c => {
      const a = c.lordOf(1);
      const b = SIGN_LORD[c.p[a].sign];
      const d = SIGN_LORD[c.p[b].sign];
      const e = SIGN_LORD[c.p[d].navamsa];
      const chain = [...new Set<Seven>([a, b, d, e])];
      const ok = (n: Seven) => kt(c, n) || c.isExalted(n);
      if (!chain.every(ok)) return null;
      return { why: `Chain: Lagna lord ${a} → its dispositor ${b} → ${b}’s dispositor ${d} → ${d}’s navamsa dispositor ${e}; each is in a kendra or trikona or exalted (${chain.map(n => `${n} ${ordinal(c.p[n].house)}`).join(', ')}).` };
    },
  },
  {
    id: 'hari-hara-brahma', name: 'Hari, Hara and Brahma Yogas', category: 'Named',
    rule: 'Hari: benefics in the 2nd, 12th and 8th from the 2nd lord. Hara: benefics in the 4th, 9th and 8th from the 7th lord. Brahma: benefics in the 4th, 10th and 11th from the Lagna lord.',
    result: 'Comfort, learning and wealth; respected, truthful and long-lived.',
    sources: [{ src: 'BPHS', ref: '36.35-36' }],
    variant: 'B.V. Raman gives a different Brahma yoga (Jupiter and Venus in kendras from the 9th and 11th lords, Mercury in a kendra from the Lagna or 10th lord); the BPHS form is used here.',
    detect: c => {
      const hits: YogaHit[] = [];
      const forms: [string, number, number[]][] = [['Hari', 2, [2, 12, 8]], ['Hara', 7, [4, 9, 8]], ['Brahma', 1, [4, 10, 11]]];
      for (const [label, lordHouse, offs] of forms) {
        const lord = c.lordOf(lordHouse);
        const from = c.p[lord].sign;
        const holders = offs.map(o => c.occupants((from + o - 1) % 12).filter(n => c.isBenefic(n)));
        if (holders.every(h => h.length)) hits.push({ why: `${label}: from ${ordinal(lordHouse)} lord ${lord} in ${signName(from)}, benefics sit in the ${offs.map((o, i) => `${ordinal(o)} (${listNames(holders[i])})`).join(', ')}.`, label });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'lagnadhi', name: 'Lagnadhi Yoga', category: 'Named',
    rule: 'Benefics in the 7th and 8th from the Lagna, with no malefic joining or aspecting them.',
    result: 'A learned, gentle and happy person; a leader, wealthy and of good character.',
    sources: [{ src: 'BPHS', ref: '36.37' }],
    detect: c => {
      const ben = [7, 8].map(h => c.occupantsOfHouse(h).filter(n => c.isBenefic(n)));
      if (!ben[0].length && !ben[1].length) return null;
      if (![7, 8].every(h => c.occupantsOfHouse(h).every(n => c.isBenefic(n)))) return null;
      const all = [...ben[0], ...ben[1]];
      const hurt = all.filter(n => c.aspectersOf(n).some(m => c.isMalefic(m)));
      if (hurt.length) return null;
      const both = ben[0].length && ben[1].length;
      return { why: `Benefics in the ${both ? '7th and 8th' : ben[0].length ? '7th' : '8th'} (${listNames(all)}), with no malefic joining or aspecting them.`, strength: both ? 'full' : 'partial', caveat: both ? undefined : 'Only one of the two houses holds a benefic.' };
    },
  },
  // ---- Phaladeepika ch. 6 -------------------------------------------------------
  {
    id: 'subhamala', name: 'Subhamala Yoga', category: 'Named',
    rule: 'Benefics in the 5th, 6th and 7th houses, with no malefic there.',
    result: 'A leader honoured by many; comfort, good conduct and fame.',
    sources: [{ src: 'PD', ref: '6.21' }],
    detect: c => [5, 6, 7].every(h => onlyBenefics(c, h)) ? { why: `Benefics alone hold the 5th (${listNames(c.occupantsOfHouse(5))}), 6th (${listNames(c.occupantsOfHouse(6))}) and 7th (${listNames(c.occupantsOfHouse(7))}).` } : null,
  },
  {
    id: 'gauri', name: 'Gauri Yoga', category: 'Named',
    rule: 'The Moon in its own or exaltation sign in a kendra or trikona, aspected by Jupiter.',
    result: 'From a respected family; praised, devout and prosperous, with good children.',
    sources: [{ src: 'PD', ref: '6.21' }],
    detect: c => (c.isOwn('Moon') || c.isExalted('Moon')) && kt(c, 'Moon') && c.aspects('Jupiter', 'Moon') ? { why: `${c.describe('Moon')}, aspected by Jupiter.` } : null,
  },
  {
    id: 'saraswati', name: 'Saraswati Yoga', category: 'Named',
    rule: 'Venus, Jupiter and Mercury in kendras, trikonas or the 2nd, with Jupiter strong in its own, exaltation or a friend’s sign.',
    result: 'Highly learned and articulate: skill in writing, poetry, mathematics and the arts; praised everywhere, with wealth and a good family.',
    sources: [{ src: 'PD', ref: '6.26' }],
    detect: c => {
      const trio: Graha[] = ['Venus', 'Jupiter', 'Mercury'];
      if (!trio.every(n => kt(c, n) || c.p[n].house === 2)) return null;
      if (!c.isWellPlacedBySign('Jupiter')) return null;
      return withStrength(c, { why: `${trio.map(n => `${n} in the ${ordinal(c.p[n].house)}`).join(', ')}; ${c.describe('Jupiter')} is ${c.dignity('Jupiter') === 'friend' ? 'in a friend’s sign' : 'dignified'}.` }, [['Jupiter', 'Jupiter']]);
    },
  },
  ...([
    ['srikantha', 'Srikantha Yoga', (c: YogaChart) => [c.lordOf(1), 'Sun', 'Moon'] as Graha[], 'the Lagna lord, the Sun and the Moon', 'Devoted to Shiva, of steady faith and good conduct; respected, with a calm and spiritual life.'],
    ['srinatha-pd', 'Srinatha Yoga (Phaladeepika)', (c: YogaChart) => ['Venus', c.lordOf(9), 'Mercury'] as Graha[], 'Venus, the 9th lord and Mercury', 'Devoted to Vishnu, sweet-spoken and wealthy; enjoys comfort and the regard of good people.'],
    ['virinchi', 'Virinchi Yoga', (c: YogaChart) => ['Jupiter', c.lordOf(5), 'Saturn'] as Graha[], 'Jupiter, the 5th lord and Saturn', 'Learned in sacred knowledge, of good conduct and steady mind; long-lived and respected.'],
  ] as const).map(([id, name, who, label, result]): YogaDef => ({
    id, name, category: 'Named',
    rule: `${label[0].toUpperCase()}${label.slice(1)} all in kendras or trikonas, each in its own, exaltation or a friend’s sign.`,
    result,
    sources: [{ src: 'PD', ref: '6.28' }],
    detect: c => {
      const list = [...new Set(who(c))];
      if (!list.every(n => kt(c, n) && c.isWellPlacedBySign(n))) return null;
      return { why: list.map(n => `${c.describe(n)}${c.dignity(n) === 'friend' ? ' in a friend’s sign' : ''}`).join('; ') + '.' };
    },
  })),
  {
    id: 'reverse-duryoga', name: 'Strong good lords, weak evil lords', category: 'Raja',
    rule: 'The lords of the 1st, 4th, 9th and 10th strong in kendras or trikonas, while the lords of the 6th, 8th and 12th are weak in dusthanas.',
    result: 'A ruler or person of great authority: everything that supports life is strong and everything that harms it is weak.',
    sources: [{ src: 'PD', ref: '6.70' }],
    detect: c => {
      const good = [...new Set([1, 4, 9, 10].map(h => c.lordOf(h)))], bad = [...new Set([6, 8, 12].map(h => c.lordOf(h)))];
      if (good.some(n => bad.includes(n))) return null;
      if (!good.every(n => kt(c, n) && c.isStrong(n))) return null;
      if (!bad.every(n => DUSTHANA.includes(c.p[n].house) && !c.isStrong(n))) return null;
      return { why: `${listNames(good)} are strong in kendras or trikonas; ${listNames(bad)} are weak in dusthanas.` };
    },
  },
  {
    id: 'duryoga', name: 'Duryoga', category: 'Arishta',
    rule: 'The lords of the 6th, 8th and 12th strong in kendras or trikonas, while the lords of the 1st, 4th, 9th and 10th are weak in dusthanas.',
    result: 'Struggle and dependence: effort brings little reward, and others gain from one’s work. Read it as a pattern to work against, not a verdict.',
    sources: [{ src: 'PD', ref: '6.70' }],
    detect: c => {
      const good = [...new Set([1, 4, 9, 10].map(h => c.lordOf(h)))], bad = [...new Set([6, 8, 12].map(h => c.lordOf(h)))];
      if (good.some(n => bad.includes(n))) return null;
      if (!bad.every(n => kt(c, n) && c.isStrong(n))) return null;
      if (!good.every(n => DUSTHANA.includes(c.p[n].house) && !c.isStrong(n))) return null;
      return { why: `${listNames(bad)} are strong in kendras or trikonas; ${listNames(good)} are weak in dusthanas.` };
    },
  },
];
