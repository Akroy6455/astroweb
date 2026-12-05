import { KENDRA, NINE, SEVEN, SIGN_LORD, TRIKONA, YogaChart, countFrom, listNames, ordinal, signName, type Graha } from '../chart';
import type { YogaDef, YogaHit } from '../types';

// Jaimini rules use the seven chara karakas (degrees within sign, highest = Atmakaraka),
// Arudha padas, and sign aspects (rasi drishti). The Karakamsa is the Atmakaraka's navamsa;
// planets are placed from it by their navamsa signs, as in Suryanarain Rao's translation.

const rasiAsp = (from: number, to: number) => YogaChart.rasiAspect(from, to);
const at = (from: number, n: number) => (from + n - 1) % 12;

export const JAIMINI: YogaDef[] = [
  {
    id: 'jaimini-lagna-hl-gl', name: 'One planet aspects Lagna, Hora Lagna and Ghati Lagna', category: 'Jaimini',
    rule: 'A single planet aspects (sign aspect) the Lagna, the Hora Lagna and the Ghati Lagna.',
    result: 'Raja yoga: authority and high position.',
    sources: [{ src: 'BPHS', ref: '39.12' }, { src: 'JS', ref: '1.3.24' }],
    variant: 'Sign aspect (rasi drishti) is used, as in the Jaimini Sutra.',
    detect: c => {
      if (c.horaLagnaSign === null || c.ghatiLagnaSign === null) return null;
      const signs = [c.lagnaSign, c.horaLagnaSign, c.ghatiLagnaSign];
      const who = NINE.filter(n => signs.every(s => rasiAsp(c.p[n].sign, s)));
      return who.length ? { why: `${listNames(who)} aspect${who.length === 1 ? 's' : ''} the Lagna (${signName(signs[0])}), Hora Lagna (${signName(signs[1])}) and Ghati Lagna (${signName(signs[2])}).` } : null;
    },
  },
  {
    id: 'jaimini-ak-benefics', name: 'Benefics in the 2nd, 4th and 5th from the Atmakaraka', category: 'Jaimini',
    rule: 'Benefics in the 2nd, 4th and 5th, and malefics in the 3rd and 6th, from the Atmakaraka or the Lagna lord.',
    result: 'Raja yoga: support, comfort and good counsel on one side, and the courage to defeat rivals on the other.',
    sources: [{ src: 'BPHS', ref: '39.9-10' }, { src: 'JS', ref: '1.3.30-31' }],
    detect: c => {
      const hits: YogaHit[] = [];
      for (const [label, ref] of [['Atmakaraka', c.atmakaraka], ['Lagna lord', c.lordOf(1)]] as const) {
        const from = c.p[ref].sign;
        const occ = (h: number) => c.occupants(at(from, h)).filter(n => n !== ref);
        const benOk = [2, 4, 5].every(h => occ(h).length && occ(h).every(n => c.isBenefic(n)));
        const malOk = [3, 6].every(h => occ(h).length && occ(h).every(n => c.isMalefic(n)));
        if (benOk && malOk) hits.push({ why: `From the ${label} ${ref} in ${signName(from)}: benefics in the 2nd, 4th and 5th, malefics in the 3rd and 6th.`, label });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'jaimini-ak-lagnalord-trine', name: 'Lagna lord and Atmakaraka with a benefic', category: 'Jaimini',
    rule: 'The Lagna lord and the Atmakaraka together in the Lagna, 5th or 7th, joined or aspected by a benefic.',
    result: 'Raja yoga: the self and the soul’s significator act together in a strong house.',
    sources: [{ src: 'BPHS', ref: '39.8' }],
    detect: c => {
      const ll = c.lordOf(1), ak = c.atmakaraka;
      if (ll === ak || !c.together(ll, ak) || ![1, 5, 7].includes(c.p[ll].house)) return null;
      const ben = SEVEN.filter(n => n !== ll && n !== ak && c.isBenefic(n) && (c.together(n, ll) || c.aspects(n, ll)));
      return ben.length ? { why: `Lagna lord ${ll} and Atmakaraka ${ak} are together in the ${ordinal(c.p[ll].house)}, with ${listNames(ben)}.` } : null;
    },
  },
  {
    id: 'jaimini-ak-pk', name: 'Atmakaraka with Putrakaraka', category: 'Jaimini',
    rule: 'The Atmakaraka and the Putrakaraka together, or in mutual aspect; likewise the Lagna lord with the 5th lord.',
    result: 'Raja yoga: authority that grows through intelligence, followers and children.',
    sources: [{ src: 'BPHS', ref: '39.3-5' }],
    variant: 'Uses the seven-karaka scheme; with eight karakas (Rahu included) the Putrakaraka can differ.',
    detect: c => {
      const hits: YogaHit[] = [];
      const ak = c.atmakaraka, pk = c.putrakaraka;
      if (c.together(ak, pk)) hits.push({ why: `Atmakaraka ${ak} and Putrakaraka ${pk} are together in ${signName(c.p[ak].sign)}.`, label: 'AK + PK' });
      else if (c.mutualAspect(ak, pk)) hits.push({ why: `Atmakaraka ${ak} and Putrakaraka ${pk} aspect each other.`, label: 'AK + PK' });
      const ll = c.lordOf(1), f = c.lordOf(5);
      if (ll !== f && (c.together(ll, f) || c.mutualAspect(ll, f))) hits.push({ why: `Lagna lord ${ll} and 5th lord ${f} ${c.together(ll, f) ? `are together in the ${ordinal(c.p[ll].house)}` : 'aspect each other'}.`, label: 'Lagna and 5th lords' });
      return hits.length ? hits : null;
    },
  },
  {
    id: 'jaimini-amk', name: 'Strong Amatyakaraka', category: 'Jaimini',
    rule: 'The Amatyakaraka joined with the Atmakaraka’s dispositor; or strong in its own or exaltation sign or with a benefic; or in the Lagna, 5th or 9th.',
    result: 'Ministerial or advisory status: trusted with power on behalf of others; a senior executive.',
    sources: [{ src: 'BPHS', ref: '40.3-5' }],
    detect: c => {
      const amk = c.amatyakaraka, ak = c.atmakaraka;
      const disp = SIGN_LORD[c.p[ak].sign];
      const why: string[] = [];
      if (disp !== amk && c.together(amk, disp)) why.push(`Amatyakaraka ${amk} is with ${disp}, the Atmakaraka’s dispositor`);
      if (c.isOwn(amk) || c.isExalted(amk)) why.push(`Amatyakaraka ${c.describe(amk)}`);
      const ben = SEVEN.filter(n => n !== amk && c.isBenefic(n) && c.together(n, amk));
      if (ben.length && c.isStrong(amk)) why.push(`Amatyakaraka ${amk} is strong and joined by ${listNames(ben)}`);
      if (TRIKONA.includes(c.p[amk].house)) why.push(`Amatyakaraka ${amk} is in the ${ordinal(c.p[amk].house)}`);
      return why.length ? { why: why.join('; ') + '.' } : null;
    },
  },
  {
    id: 'jaimini-commander', name: 'Malefics in the 3rd and 6th (commander)', category: 'Jaimini',
    rule: 'Malefics in both the 3rd and 6th from the Atmakaraka, the Arudha Lagna or the Lagna; Jaimini adds the Lagna lord and 7th lord as reference points.',
    result: 'Command and courage: leads forces, teams or campaigns and wins against opposition.',
    sources: [{ src: 'BPHS', ref: '40.7' }, { src: 'JS', ref: '1.3.36' }],
    detect: c => {
      const hits: YogaHit[] = [];
      const refs: [string, number][] = [['Lagna', c.lagnaSign], ['Arudha Lagna', c.arudha(1)], [`Atmakaraka ${c.atmakaraka}`, c.p[c.atmakaraka].sign], [`Lagna lord ${c.lordOf(1)}`, c.p[c.lordOf(1)].sign], [`7th lord ${c.lordOf(7)}`, c.p[c.lordOf(7)].sign]];
      const seen = new Set<number>();
      for (const [label, from] of refs) {
        if (seen.has(from)) continue;
        const m3 = c.occupants(at(from, 3), NINE), m6 = c.occupants(at(from, 6), NINE);
        if (m3.length && m6.length && [...m3, ...m6].every(n => c.isMalefic(n))) {
          seen.add(from);
          hits.push({ why: `From the ${label} (${signName(from)}): ${listNames(m3)} in the 3rd and ${listNames(m6)} in the 6th.`, label });
        }
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'jaimini-official', name: 'Benefic in the 5th from the Lagna lord or 7th lord', category: 'Jaimini',
    rule: 'Jupiter, Venus or the Moon in the 5th from the Lagna lord or from the 7th lord.',
    result: 'An official or administrator; earns through position and good judgement.',
    sources: [{ src: 'JS', ref: '1.3.35' }],
    detect: c => {
      const hits: YogaHit[] = [];
      for (const [label, lord] of [['Lagna lord', c.lordOf(1)], ['7th lord', c.lordOf(7)]] as const) {
        const s5 = at(c.p[lord].sign, 5);
        const b = (['Jupiter', 'Venus', 'Moon'] as Graha[]).filter(n => n !== lord && c.p[n].sign === s5);
        if (b.length) hits.push({ why: `${listNames(b)} in ${signName(s5)}, the 5th from the ${label} ${lord}.`, label });
      }
      return hits.length ? hits : null;
    },
  },
  {
    id: 'jaimini-al-place', name: 'Arudha Lagna in a kendra or trikona', category: 'Jaimini',
    rule: 'The Arudha Lagna in a kendra, trikona or the 7th from the Lagna (not the 6th, 8th or 12th).',
    result: 'Wealth and a strong public image; how the world sees the person supports their aims.',
    sources: [{ src: 'JS', ref: '1.3.18-19' }],
    variant: 'The same sutras warn that an Arudha Lagna in the 6th, 8th or 12th from the Lagna weakens worldly standing.',
    detect: c => {
      const al = c.arudha(1);
      const h = countFrom(c.lagnaSign, al);
      return KENDRA.includes(h) || TRIKONA.includes(h) ? { why: `The Arudha Lagna is ${signName(al)}, the ${ordinal(h)} from the Lagna.` } : null;
    },
  },
  {
    id: 'jaimini-al-a7', name: 'Arudha Lagna and Dara pada well related', category: 'Jaimini',
    rule: 'The Arudha Lagna (A1) and the Dara pada (A7) in mutual kendras, in the 3rd and 11th from each other, or in mutual trikonas.',
    result: 'Raja yoga: the image and the partnerships of the person support each other; fame and gains through associates.',
    sources: [{ src: 'BPHS', ref: '39.23' }],
    detect: c => {
      const a1 = c.arudha(1), a7 = c.arudha(7);
      const d = countFrom(a1, a7);
      if (![1, 4, 7, 10, 3, 11, 5, 9].includes(d)) return null;
      return { why: `A1 is ${signName(a1)} and A7 is ${signName(a7)}: the ${ordinal(d)} from it.` };
    },
  },
  {
    id: 'jaimini-al-governor', name: 'Benefics in the 2nd and 6th from the Arudha Lagna', category: 'Jaimini',
    rule: 'Benefics occupy both the 2nd and the 6th from the Arudha Lagna.',
    result: 'A governor or person in charge; resources and service both support their position.',
    sources: [{ src: 'JS', ref: '1.3.14' }],
    detect: c => {
      const al = c.arudha(1);
      const b2 = c.occupants(at(al, 2)).filter(n => c.isBenefic(n)), b6 = c.occupants(at(al, 6)).filter(n => c.isBenefic(n));
      return b2.length && b6.length ? { why: `From the Arudha Lagna (${signName(al)}): ${listNames(b2)} in the 2nd and ${listNames(b6)} in the 6th.` } : null;
    },
  },
  {
    id: 'jaimini-karakamsa-benefics', name: 'Benefics in kendras from the Karakamsa', category: 'Jaimini',
    rule: 'Benefics in kendras from the Karakamsa (the Atmakaraka’s navamsa), placed by navamsa.',
    result: 'Raja yoga: the soul’s direction is supported by good influences; dignity and fortune.',
    sources: [{ src: 'BPHS', ref: '39.22' }],
    variant: 'Some schools place the planets from the Karakamsa sign in the rasi chart instead of the navamsa chart.',
    detect: c => {
      const ka = c.p[c.atmakaraka].navamsa;
      const ben = SEVEN.filter(n => c.isBenefic(n) && KENDRA.includes(countFrom(ka, c.p[n].navamsa)));
      return ben.length >= 2 ? { why: `Karakamsa is ${signName(ka)} (Atmakaraka ${c.atmakaraka}); ${ben.map(n => `${n} in the ${ordinal(countFrom(ka, c.p[n].navamsa))} by navamsa`).join(', ')}.`, strength: ben.length >= 3 ? 'full' : 'partial' } : null;
    },
  },
  {
    id: 'jaimini-moksha', name: 'Ketu in the 12th from the Karakamsa', category: 'Pravrajya',
    rule: 'Ketu in the 12th from the Karakamsa (by navamsa), especially when that sign is Aries or Sagittarius.',
    result: 'A strong pull toward liberation (moksha): spiritual practice, detachment and inner freedom grow with age.',
    sources: [{ src: 'JS', ref: '1.2.69-70' }],
    detect: c => {
      const ka = c.p[c.atmakaraka].navamsa;
      const s12 = at(ka, 12);
      if (c.p.Ketu.navamsa !== s12) return null;
      const special = s12 === 0 || s12 === 8;
      return { why: `Karakamsa is ${signName(ka)}; Ketu is in the ${signName(s12)} navamsa, the 12th from it.`, strength: special ? 'full' : 'partial', caveat: special ? undefined : 'The sutra stresses Aries and Sagittarius; elsewhere the indication is milder.' };
    },
  },
];
