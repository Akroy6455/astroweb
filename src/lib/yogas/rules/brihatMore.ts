// Brihat Jataka ch. 22 (miscellaneous yogas), ch. 23 (malefic yogas) and ch. 24
// (women's charts), after N. Chidambaram Aiyar's translation (2nd ed. 1905).
//
// Malefic yogas are worded as tendencies, as the classical results are blunt. Where
// a verse depends on something the chart doesn't carry (an eclipse at birth, a halo
// round the Moon), it is left out and the file says so. Verses that judge a woman's
// sexual conduct (24.3-5, 24.7, parts of 24.9, 24.10) and those about social status
// at birth (23.6, son of a serving woman; 23.14 for three or four planets) are not shown.

import {
  EXALT, KENDRA, SEVEN, SIGN_LORD, countFrom, listNames, naturalRelation, navamsaOf, ordinal, signAt, signName,
  type Graha, type Seven, type YogaChart,
} from '../chart';
import type { YogaCategory, YogaDef, YogaHit } from '../types';

/** Brihat Jataka's malefics and benefics, as its notes define them for these chapters. */
const NM: Seven[] = ['Sun', 'Mars', 'Saturn'];
const NB: Seven[] = ['Mercury', 'Jupiter', 'Venus'];

const house = (c: YogaChart, n: Graha) => c.p[n].house;
const inHouse = (c: YogaChart, n: Graha, hs: number[]) => hs.includes(c.p[n].house);
/** Planets among `among` in `sign` or aspecting it. */
const onSign = (c: YogaChart, sign: number, among: readonly Seven[]) => among.filter(n => c.p[n].sign === sign || c.aspectsSign(n, sign));
const isEven = (sign: number) => sign % 2 === 1;
const WATER = [3, 7, 11];

function rule(
  id: string, category: YogaCategory, name: string, ref: string, ruleText: string, result: string,
  detect: (c: YogaChart) => YogaHit | YogaHit[] | null, variant?: string,
): YogaDef {
  return { id: `bj-${id}`, name, category, rule: ruleText, result, sources: [{ src: 'BJ', ref }], variant, detect };
}

// ---------------------------------------------------------------------------
// Ch. 22: Karaka planets and happiness

/** Planets in own, exaltation or moolatrikona signs in kendras from the Lagna (BJ 22.1). */
const karakas = (c: YogaChart) => SEVEN.filter(n => KENDRA.includes(house(c, n)) && c.isDignified(n));

const CH22: YogaDef[] = [
  rule('karaka', 'Named', 'Karaka planets (mutual helpers)', '22.1-4',
    'Two or more planets in their own, exaltation or moolatrikona signs, in kendras from the Lagna. They help one another; the one 10th from another is its special helper.',
    'Happiness and prosperity (22.4). Varahamihira’s Yoga Yatra adds that lost position is regained in a karaka planet’s sub-period.',
    c => {
      const k = karakas(c);
      if (k.length < 2) return null;
      const special = k.flatMap(a => k.filter(b => countFrom(c.p[a].sign, c.p[b].sign) === 10).map(b => `${b} for ${a}`));
      return { why: `${listNames(k.map(n => `${n} (${c.dignity(n)}, ${ordinal(house(c, n))})`))} are dignified in kendras.${special.length ? ` Special helper (10th from the other): ${listNames(special)}.` : ''}` };
    },
    'BJ 22.2-3 also count planets in the 4th or 10th from a planet in the Lagna as its helpers, whatever their dignity (as the commentator reads it). That wider form is not shown, as it fits most charts.'),
  rule('vargottama-happy', 'Named', 'Vargottama Lagna or Moon (happiness)', '22.4',
    'The rising navamsa or the Moon is vargottama (same sign in the rasi and navamsa).',
    'Happy and prosperous.',
    c => {
      const parts = [c.lagnaNavamsa === c.lagnaSign ? `the Lagna (${signName(c.lagnaSign)})` : '', c.p.Moon.navamsa === c.p.Moon.sign ? `the Moon (${signName(c.p.Moon.sign)})` : ''].filter(Boolean);
      return parts.length ? { why: `${listNames(parts)} ${parts.length === 1 ? 'is' : 'are'} vargottama.` } : null;
    },
    'For the stronger form with four planets aspecting, see the vargottama Raja yoga (BJ 11.3).'),
  rule('empty-kendras', 'Named', 'All kendras empty', '22.4',
    'No planet in the 1st, 4th, 7th or 10th.',
    'Happy and prosperous, as the verse reads.',
    c => KENDRA.every(h => !c.occupantsOfHouse(h).length) ? { why: 'None of the seven planets is in a kendra.', strength: 'partial', caveat: 'The translator’s note reads it the other way: each occupied kendra adds to happiness, more so with benefics. Treat this one with care.' } : null),
  rule('kendra-happy-adult', 'Named', 'Jupiter, the Moon-sign lord or the Lagna lord in a kendra', '22.5',
    'Jupiter, the lord of the Moon’s sign or the Lagna lord in a kendra from the Lagna.',
    'Happiness in adult life.',
    c => {
      const list = [...new Set<Seven>(['Jupiter', SIGN_LORD[c.p.Moon.sign], SIGN_LORD[c.lagnaSign]])].filter(n => KENDRA.includes(house(c, n)));
      return list.length ? { why: `${listNames(list.map(n => `${n} (${ordinal(house(c, n))})`))} in a kendra.` } : null;
    },
    'BJ 22.5-6 also time results within a dasha: a lord in a back-rising sign gives them late in its period, a head-rising one early, Pisces in the middle.'),
];

// ---------------------------------------------------------------------------
// Ch. 23: malefic yogas, worded as tendencies

/** 23.1: the 5th or 7th from the Lagna or the Moon has neither a benefic nor its own lord in it or aspecting it. */
function bareHouse(c: YogaChart, n: number): string | null {
  const helped = (base: number) => {
    const s = signAt(base, n);
    return onSign(c, s, NB).length > 0 || onSign(c, s, [SIGN_LORD[s]]).length > 0;
  };
  if (helped(c.lagnaSign) || helped(c.p.Moon.sign)) return null;
  return `Neither the ${ordinal(n)} from the Lagna (${signName(signAt(c.lagnaSign, n))}) nor the ${ordinal(n)} from the Moon (${signName(signAt(c.p.Moon.sign, n))}) holds or receives the aspect of a benefic or of its own lord.`;
}

/** The four planets fill exactly these four houses, one each. */
const fillsHouses = (c: YogaChart, pls: Seven[], hs: number[]) => {
  const got = pls.map(n => house(c, n));
  return new Set(got).size === pls.length && got.every(h => hs.includes(h));
};
const strongest = (c: YogaChart, pls: Seven[]) => [...pls].sort((a, b) => (c.shadbalaRatio(b) ?? 0) - (c.shadbalaRatio(a) ?? 0))[0];

const SARPA_DREKKANA: [number, number][] = [[3, 0], [7, 0], [7, 1], [11, 2]];
const NIGALA_DREKKANA: [number, number][] = [[9, 0]];

const CH23: YogaDef[] = [
  rule('no-children-sign', 'Arishta', 'The 5th unsupported (children)', '23.1',
    'The 5th from the Lagna and from the Moon has neither a benefic nor its own lord in or aspecting it.',
    'Children may come late or with difficulty.',
    c => { const w = bareHouse(c, 5); return w ? { why: w } : null; }),
  rule('no-spouse-sign', 'Arishta', 'The 7th unsupported (marriage)', '23.1',
    'The 7th from the Lagna and from the Moon has neither a benefic nor its own lord in or aspecting it.',
    'Marriage may come late or with difficulty.',
    c => { const w = bareHouse(c, 7); return w ? { why: w } : null; }),
  rule('virgo-sun', 'Arishta', 'Virgo rising with the Sun', '23.1',
    'Virgo rising with the Sun in it, and Saturn in Pisces (for the spouse) or Mars in Capricorn (for children).',
    'Grief through the spouse (Saturn in Pisces) or through children (Mars in Capricorn).',
    c => {
      if (c.lagnaSign !== 5 || house(c, 'Sun') !== 1) return null;
      const hits: YogaHit[] = [];
      if (c.p.Saturn.sign === 11) hits.push({ why: 'Virgo rises with the Sun, and Saturn is in Pisces.', label: 'spouse' });
      if (c.p.Mars.sign === 9) hits.push({ why: 'Virgo rises with the Sun, and Mars is in Capricorn.', label: 'children' });
      return hits.length ? hits : null;
    }),
  rule('venus-hemmed', 'Arishta', 'Venus hemmed or flanked by malefics', '23.2',
    'Malefics on both sides of Venus (in the signs before and after it), or the Sun, Mars and Saturn in the 4th and 8th from Venus.',
    'Health risks to the spouse.',
    c => {
      const s = c.p.Venus.sign;
      const before = c.occupants(signAt(s, 12), NM), after = c.occupants(signAt(s, 2), NM);
      if (before.length && after.length) return { why: `${listNames(before)} in the sign before Venus and ${listNames(after)} in the sign after.`, strength: 'partial', caveat: 'BJ also asks for Venus in a particular kind of drekkana for each form; that is not checked here.' };
      const four8 = NM.filter(n => [4, 8].includes(countFrom(s, c.p[n].sign)));
      if (four8.length === 3) return { why: 'The Sun, Mars and Saturn are in the 4th and 8th from Venus.', strength: 'partial', caveat: 'BJ also asks for Venus in a particular kind of drekkana; that is not checked here.' };
      return null;
    }),
  rule('sun-moon-6-12', 'Arishta', 'The Sun and Moon in the 6th and 12th', '23.3',
    'One of the Sun and Moon in the 6th, the other in the 12th.',
    'Eye trouble, for the person and the spouse.',
    c => [6, 12].includes(house(c, 'Sun')) && [6, 12].includes(house(c, 'Moon')) && house(c, 'Sun') !== house(c, 'Moon') ? { why: `The Sun is in the ${ordinal(house(c, 'Sun'))} and the Moon in the ${ordinal(house(c, 'Moon'))}.` } : null),
  rule('venus-sun-trine-7', 'Arishta', 'Venus with the Sun in the 5th, 7th or 9th', '23.3',
    'Venus and the Sun together in the 5th, 7th or 9th.',
    'The spouse may have a physical weakness or defect.',
    c => c.together('Venus', 'Sun') && inHouse(c, 'Venus', [5, 7, 9]) ? { why: `Venus and the Sun are together in the ${ordinal(house(c, 'Venus'))}.` } : null,
    'Some read Venus or the Sun alone; the commentator, after Garga, asks for both.'),
  rule('saturn-lagna-venus-sandhi', 'Arishta', 'Saturn rising, Venus in the 7th at a sign junction', '23.4',
    'Saturn in the Lagna and Venus in the 7th in the last navamsa of a water sign (a chakra-sandhi), with no benefic in the 5th.',
    'Difficulty having children with the spouse.',
    c => house(c, 'Saturn') === 1 && house(c, 'Venus') === 7 && WATER.includes(c.p.Venus.sign) && c.p.Venus.deg >= 30 - 10 / 3 && !c.occupantsOfHouse(5, NB).length
      ? { why: `Saturn rises and Venus is in the 7th at ${c.p.Venus.deg.toFixed(1)}° ${signName(c.p.Venus.sign)}, the last navamsa of the sign; no benefic is in the 5th.` } : null),
  rule('malefics-1-7-12', 'Arishta', 'Malefics in the 1st, 7th and 12th, waning Moon in the 5th', '23.4',
    'Malefics in the Lagna, the 7th and the 12th, and the waning Moon in the 5th.',
    'Difficulty with both marriage and children.',
    c => {
      if (c.moonWaxing || house(c, 'Moon') !== 5) return null;
      const where = [1, 7, 12].filter(h => c.occupantsOfHouse(h, NM).length);
      if (!where.length) return null;
      return where.length === 3
        ? { why: 'Malefics occupy the 1st, 7th and 12th, and the waning Moon is in the 5th.' }
        : { why: `Malefics occupy the ${listNames(where.map(ordinal))}, and the waning Moon is in the 5th.`, strength: 'partial', caveat: 'The verse names all three houses; the commentator accepts one or two.' };
    }),
  rule('moon-venus-saturn-mars-7', 'Arishta', 'Moon with Venus, Saturn and Mars in the 7th', '23.5',
    'The Moon and Venus in one sign, and Saturn and Mars in the 7th.',
    'Difficulty with marriage and children.',
    c => c.together('Moon', 'Venus') && house(c, 'Saturn') === 7 && house(c, 'Mars') === 7 ? { why: `The Moon and Venus are together in ${signName(c.p.Moon.sign)}; Saturn and Mars are in the 7th.` } : null),
  rule('late-marriage', 'Arishta', 'Saturn and Mars in the 7th aspected by benefics', '23.5',
    'Saturn and Mars in the 7th, aspected by benefics, with male and female planets sharing a sign.',
    'Late marriage, perhaps to an older spouse.',
    c => {
      if (!(house(c, 'Saturn') === 7 && house(c, 'Mars') === 7)) return null;
      const asp = c.aspectersOf('Saturn', NB);
      if (!asp.length) return null;
      const male: Seven[] = ['Sun', 'Mars', 'Jupiter'], female: Seven[] = ['Moon', 'Venus'];
      const mixed = male.some(m => female.some(f => c.together(m, f)));
      return mixed ? { why: `Saturn and Mars are in the 7th, aspected by ${listNames(asp)}, and a male and a female planet share a sign.` } : null;
    }),
  rule('family-line', 'Arishta', 'Moon in the 10th, Venus in the 7th, malefics in the 4th', '23.6',
    'The Moon in the 10th, Venus in the 7th and malefics in the 4th.',
    'The family line may not continue after the person.',
    c => {
      const m4 = c.occupantsOfHouse(4, NM);
      return house(c, 'Moon') === 10 && house(c, 'Venus') === 7 && m4.length ? { why: `The Moon is in the 10th, Venus in the 7th and ${listNames(m4)} in the 4th.` } : null;
    },
    'The verse says malefics in the plural; one is accepted here.'),
  rule('painter', 'Named', 'Saturn in a kendra aspecting Mercury’s drekkana lord', '23.6',
    'Saturn in a kendra aspecting the sign held by the lord of the drekkana Mercury is in.',
    'Gifted in painting and the visual arts.',
    c => {
      const lord = SIGN_LORD[c.p.Mercury.drekkana];
      if (!KENDRA.includes(house(c, 'Saturn')) || lord === 'Saturn') return null;
      return c.aspectsSign('Saturn', c.p[lord].sign) ? { why: `Saturn is in the ${ordinal(house(c, 'Saturn'))} and aspects ${lord}, lord of Mercury’s drekkana (${signName(c.p.Mercury.drekkana)}).` } : null;
    }),
  rule('sun-moon-7-saturn', 'Arishta', 'Sun and Moon in the 7th aspected by Saturn', '23.6',
    'The Sun and Moon in the 7th, aspected by Saturn.',
    'Work below one’s station in life.',
    c => house(c, 'Sun') === 7 && house(c, 'Moon') === 7 && c.aspects('Saturn', 'Sun') ? { why: 'The Sun and Moon are in the 7th and Saturn aspects them.' } : null),
  rule('venus-mars-7', 'Arishta', 'Venus and Mars in the 7th aspected by malefics', '23.7',
    'Venus and Mars in the 7th, aspected by malefics.',
    'Ailments involving swelling.',
    c => {
      if (!(house(c, 'Venus') === 7 && house(c, 'Mars') === 7)) return null;
      const asp = c.aspectersOf('Venus', NM.filter(n => n !== 'Mars'));
      return asp.length ? { why: `Venus and Mars are in the 7th, aspected by ${listNames(asp)}.` } : null;
    }),
  rule('moon-water-navamsa', 'Arishta', 'Moon in a Cancer or Scorpio navamsa with malefics', '23.7',
    'The Moon in a navamsa of Cancer or Scorpio, sharing its sign with malefics.',
    'Ailments of the reproductive organs.',
    c => {
      const w = c.occupants(c.p.Moon.sign, NM);
      return [3, 7].includes(c.p.Moon.navamsa) && w.length ? { why: `The Moon is in a ${signName(c.p.Moon.navamsa)} navamsa with ${listNames(w)}.` } : null;
    }),
  rule('skin-1', 'Arishta', 'Moon rising, Saturn and Mars on either side, Sun in the 7th', '23.7',
    'The Moon in the Lagna, Saturn and Mars in the 12th and 2nd, and the Sun in the 7th.',
    'A skin condition (the text names white leprosy, i.e. loss of skin colour).',
    c => house(c, 'Moon') === 1 && [2, 12].includes(house(c, 'Saturn')) && [2, 12].includes(house(c, 'Mars')) && house(c, 'Saturn') !== house(c, 'Mars') && house(c, 'Sun') === 7
      ? { why: `The Moon rises, Saturn is in the ${ordinal(house(c, 'Saturn'))}, Mars in the ${ordinal(house(c, 'Mars'))} and the Sun in the 7th.` } : null),
  rule('limbs-1', 'Arishta', 'Moon in the 10th, Mars in the 7th, Saturn 2nd from the Sun', '23.7',
    'The Moon in the 10th, Mars in the 7th and Saturn in the 2nd from the Sun.',
    'A weakness or defect of the limbs.',
    c => house(c, 'Moon') === 10 && house(c, 'Mars') === 7 && countFrom(c.p.Sun.sign, c.p.Saturn.sign) === 2 ? { why: 'The Moon is in the 10th, Mars in the 7th and Saturn in the 2nd from the Sun.' } : null),
  rule('moon-between-sat-mars', 'Arishta', 'Moon between Saturn and Mars, Sun in Capricorn', '23.8',
    'Saturn and Mars on either side of the Moon (2nd and 12th from it), with the Sun in Capricorn.',
    'Chest, lung or spleen ailments.',
    c => {
      const a = countFrom(c.p.Moon.sign, c.p.Saturn.sign), b = countFrom(c.p.Moon.sign, c.p.Mars.sign);
      return c.p.Sun.sign === 9 && [2, 12].includes(a) && [2, 12].includes(b) && a !== b ? { why: 'Saturn and Mars flank the Moon, and the Sun is in Capricorn.' } : null;
    }),
  rule('sun-moon-exchange', 'Arishta', 'Sun and Moon in each other’s sign or navamsa', '23.8',
    'The Sun in Cancer and the Moon in Leo, or each in the other’s navamsa.',
    'A tendency to lung trouble.',
    c => {
      if (c.p.Sun.sign === 3 && c.p.Moon.sign === 4) return { why: 'The Sun is in Cancer and the Moon in Leo.' };
      if (c.p.Sun.navamsa === 3 && c.p.Moon.navamsa === 4) return { why: 'The Sun is in a Cancer navamsa and the Moon in a Leo navamsa.' };
      return null;
    }),
  rule('sun-moon-cn-le', 'Arishta', 'Sun and Moon together in Cancer or Leo', '23.8',
    'The Sun and Moon together in Cancer or Leo.',
    'A thin or wasting constitution.',
    c => c.together('Sun', 'Moon') && [3, 4].includes(c.p.Sun.sign) ? { why: `The Sun and Moon are together in ${signName(c.p.Sun.sign)}.` } : null),
  rule('skin-2', 'Arishta', 'Moon in certain navamsas with Saturn or Mars', '23.9',
    'The Moon in the 5th navamsa of Sagittarius or in a navamsa of Aries, Cancer, Capricorn or Pisces, joined or aspected by Saturn or Mars; or the 5th or 9th house in Taurus, Cancer, Scorpio or Capricorn, joined or aspected by both Saturn and Mars.',
    'A skin condition (the text names leprosy).',
    c => {
      const hits: YogaHit[] = [];
      const nav = c.p.Moon.navamsa;
      const fifthOfSg = c.p.Moon.sign === 8 && nav === 4;
      if (fifthOfSg || [0, 3, 9, 11].includes(nav)) {
        const w = (['Saturn', 'Mars'] as Seven[]).filter(n => c.together(n, 'Moon') || c.aspects(n, 'Moon'));
        if (w.length) hits.push({ why: `The Moon is in a ${signName(nav)} navamsa${fifthOfSg ? ' (the 5th of Sagittarius)' : ''}, with ${listNames(w)} joining or aspecting it.` });
      }
      for (const h of [5, 9]) {
        const s = c.signOfHouse(h);
        if ([1, 3, 7, 9].includes(s) && onSign(c, s, ['Saturn']).length && onSign(c, s, ['Mars']).length) hits.push({ why: `The ${ordinal(h)} house (${signName(s)}) is joined or aspected by both Saturn and Mars.` });
      }
      return hits.length ? hits.map(h => ({ ...h, caveat: 'Yavanacharya: with benefics also aspecting the Moon, only marks from scratching.' })) : null;
    }),
  rule('eyes-2-6-8-12', 'Arishta', 'Sun, Moon, Mars and Saturn in the 2nd, 6th, 8th and 12th', '23.10',
    'The Sun, Moon, Mars and Saturn in the 2nd, 6th, 8th and 12th, one in each.',
    'Risk to eyesight; the strongest of the four shows the cause (Moon: phlegm, Mars: bile, Sun: heat, Saturn: wind).',
    c => {
      const pls: Seven[] = ['Sun', 'Moon', 'Mars', 'Saturn'];
      return fillsHouses(c, pls, [2, 6, 8, 12]) ? { why: `${pls.map(n => `${n} ${ordinal(house(c, n))}`).join(', ')}; the strongest is ${strongest(c, pls)}.` } : null;
    }),
  rule('hearing', 'Arishta', 'Sun, Moon, Mars and Saturn in the 3rd, 5th, 9th and 11th', '23.11',
    'The Sun, Moon, Mars and Saturn in the 3rd, 5th, 9th and 11th, one in each, with no benefic aspect.',
    'Risk to hearing; the strongest of the four shows the cause.',
    c => {
      const pls: Seven[] = ['Sun', 'Moon', 'Mars', 'Saturn'];
      if (!fillsHouses(c, pls, [3, 5, 9, 11]) || pls.some(n => c.aspectersOf(n, NB).length)) return null;
      return { why: `${pls.map(n => `${n} ${ordinal(house(c, n))}`).join(', ')}, none aspected by a benefic; the strongest is ${strongest(c, pls)}.` };
    }),
  rule('teeth-7', 'Arishta', 'Malefics in the 7th without benefic aspect', '23.11',
    'Two or more of the Sun, Mars and Saturn in the 7th, not aspected by benefics.',
    'Dental trouble.',
    c => {
      const m = c.occupantsOfHouse(7, NM);
      return m.length >= 2 && !c.aspectersOf(m[0], NB).length ? { why: `${listNames(m)} are in the 7th with no benefic aspect.` } : null;
    },
    'The verse says "such malefics"; two or more are asked for here.'),
  rule('wind', 'Arishta', 'Saturn in the 7th, Jupiter rising', '23.13',
    'Saturn in the 7th and Jupiter in the Lagna.',
    'Wind (vata) ailments.',
    c => house(c, 'Saturn') === 7 && house(c, 'Jupiter') === 1 ? { why: 'Saturn is in the 7th and Jupiter in the Lagna.' } : null),
  rule('mind', 'Arishta', 'Combinations for mental strain', '23.13',
    'Mars in the 7th with Jupiter rising; or Saturn rising with Mars in the 5th, 7th or 9th; or the waning Moon with Saturn in the 12th.',
    'A risk of mental disturbance or instability.',
    c => {
      const hits: YogaHit[] = [];
      if (house(c, 'Mars') === 7 && house(c, 'Jupiter') === 1) hits.push({ why: 'Mars is in the 7th and Jupiter in the Lagna.' });
      if (house(c, 'Saturn') === 1 && inHouse(c, 'Mars', [5, 7, 9])) hits.push({ why: `Saturn rises and Mars is in the ${ordinal(house(c, 'Mars'))}.` });
      if (!c.moonWaxing && house(c, 'Moon') === 12 && house(c, 'Saturn') === 12) hits.push({ why: 'The waning Moon and Saturn are in the 12th.' });
      return hits.length ? hits : null;
    }),
  rule('service', 'Arishta', 'Key planets in debilitation-lord or enemy navamsas', '23.14',
    'Of the Sun, the Moon, Jupiter and the lord of the Moon’s navamsa, one or two in the navamsa of the lord of their debilitation sign or of an enemy.',
    'One: earns a living working for others. Two: work under heavy constraint.',
    c => {
      const pls = [...new Set<Seven>(['Sun', 'Moon', 'Jupiter', SIGN_LORD[c.p.Moon.navamsa]])];
      const bad = pls.filter(n => {
        const navLord = SIGN_LORD[c.p[n].navamsa];
        return navLord === SIGN_LORD[(EXALT[n][0] + 6) % 12] || (navLord !== n && naturalRelation(n, navLord) < 0);
      });
      if (!bad.length || bad.length > 2) return null;
      return { why: `${listNames(bad.map(n => `${n} (navamsa ${signName(c.p[n].navamsa)})`))}.`, label: bad.length === 1 ? 'one planet' : 'two planets', strength: 'partial' };
    },
    'BJ gives a harsher reading when three or four of them are so placed; it is not shown.'),
  rule('lagna-teeth-hair', 'Arishta', 'Malefic aspect on certain rising signs', '23.15',
    'Aries, Taurus or Sagittarius rising aspected by malefics (teeth); a malefic sign (Aries, Leo, Scorpio, Capricorn, Aquarius), Taurus or Sagittarius rising aspected by malefics (hair).',
    'Uneven teeth, or early loss of hair.',
    c => {
      const asp = NM.filter(n => c.aspectsSign(n, c.lagnaSign));
      if (!asp.length) return null;
      const s = c.lagnaSign;
      const out: string[] = [];
      if ([0, 1, 8].includes(s)) out.push('teeth');
      if ([0, 4, 7, 9, 10, 1, 8].includes(s)) out.push('hair');
      return out.length ? { why: `${signName(s)} rises, aspected by ${listNames(asp)}.`, label: out.join(' and ') } : null;
    }),
  rule('trine-malefic-aspect', 'Arishta', 'Sun, Saturn or Mars in the 5th or 9th aspected by malefics', '23.15',
    'The Sun (weak sight), Saturn (illnesses) or Mars (limbs) in the 5th or 9th, aspected by malefics.',
    'Weak sight (Sun), a tendency to illness (Saturn) or weakness of the limbs (Mars).',
    c => {
      const what: Record<string, string> = { Sun: 'weak sight', Saturn: 'a tendency to illness', Mars: 'weakness of the limbs' };
      const hits = NM.filter(n => inHouse(c, n, [5, 9])).map(n => ({ n, asp: c.aspectersOf(n, NM) })).filter(x => x.asp.length)
        .map(x => ({ why: `${x.n} is in the ${ordinal(house(c, x.n))}, aspected by ${listNames(x.asp)}.`, label: what[x.n] }));
      return hits.length ? hits : null;
    }),
  rule('confinement', 'Arishta', 'Malefics in the 2nd, 5th, 9th and 12th, or a serpent drekkana rising', '23.16',
    'Malefics in all of the 2nd, 5th, 9th and 12th; or a serpent (1st of Cancer, 1st and 2nd of Scorpio, 3rd of Pisces) or fetter (1st of Capricorn) drekkana rising, its sign aspected by a malefic.',
    'A risk of confinement or restraint; the rising sign shows its kind.',
    c => {
      const hits: YogaHit[] = [];
      const mal = c.malefics();
      if ([2, 5, 9, 12].every(h => c.occupantsOfHouse(h, mal).length)) hits.push({ why: 'Malefics occupy the 2nd, 5th, 9th and 12th.' });
      const part = Math.floor((c.lagnaLon % 30) / 10);
      const isDrek = (list: [number, number][]) => list.some(([s, p]) => s === c.lagnaSign && p === part);
      if (isDrek(SARPA_DREKKANA) || isDrek(NIGALA_DREKKANA)) {
        const dSign = (c.lagnaSign + 4 * part) % 12;
        const asp = NM.filter(n => c.aspectsSign(n, dSign) || c.p[n].sign === dSign);
        if (asp.length) hits.push({ why: `The rising drekkana is a ${isDrek(SARPA_DREKKANA) ? 'serpent' : 'fetter'} drekkana; its sign ${signName(dSign)} is aspected or held by ${listNames(asp)}.`, strength: 'partial', caveat: 'BJ also asks that sign to be strong; that is not checked here.' });
      }
      return hits.length ? hits : null;
    }),
  rule('tenth-malefics', 'Arishta', 'Sun, Saturn or Mars in the 10th without benefic aspect', '23.17',
    'The Sun, Saturn or Mars in the 10th, not aspected by benefics.',
    'Works in another’s service: one of them, a senior post; two, a middle one; three, a junior one.',
    c => {
      const m = c.occupantsOfHouse(10, NM);
      if (!m.length || m.some(n => c.aspectersOf(n, NB).length)) return null;
      return { why: `${listNames(m)} in the 10th, with no benefic aspect.`, label: ['senior', 'middle', 'junior'][m.length - 1] + ' post', strength: m.length === 1 ? 'partial' : 'full' };
    },
    'Not shown: BJ 23.12 (an eclipse at birth) and the first part of 23.17 (a halo round the Moon), which need what the chart does not record.'),
];

// ---------------------------------------------------------------------------
// Ch. 24: women's charts (shown only when the chart is marked female)

const HUSBAND: Record<Seven, string> = {
  Saturn: 'older and slow-witted',
  Mars: 'quick-tempered but devoted',
  Venus: 'handsome and loving',
  Mercury: 'learned and clever',
  Moon: 'gentle and passionate',
  Jupiter: 'virtuous, brave and self-controlled',
  Sun: 'very gentle and hard-working',
};

const female = (c: YogaChart) => c.input.sex === 'female';
const stri = (id: string, name: string, ref: string, ruleText: string, result: string, detect: (c: YogaChart) => YogaHit | YogaHit[] | null, variant?: string): YogaDef =>
  rule(`stri-${id}`, 'Stri', name, ref, ruleText, result, c => (female(c) ? detect(c) : null), variant);

const CH24: YogaDef[] = [
  stri('temperament', 'Nature from the Lagna and Moon signs', '24.2',
    'Both the Lagna and the Moon in even signs, or both in odd signs; benefic or malefic influence on them.',
    'Even signs: a gentle, traditionally feminine nature, refined and modest with benefic aspect. Odd signs: an assertive, masculine temperament. One of each: a blend.',
    c => {
      const l = isEven(c.lagnaSign), m = isEven(c.p.Moon.sign);
      const ben = onSign(c, c.lagnaSign, NB).length + onSign(c, c.p.Moon.sign, NB).length;
      const mal = onSign(c, c.lagnaSign, NM).length + onSign(c, c.p.Moon.sign, NM).length;
      const kind = l && m ? 'both even: gentle and traditionally feminine' : !l && !m ? 'both odd: assertive, masculine temperament' : 'one even, one odd: a blend of both';
      return { why: `The Lagna (${signName(c.lagnaSign)}) and the Moon (${signName(c.p.Moon.sign)}) are ${kind}; benefic influences ${ben}, malefic ${mal}.`, label: l && m ? 'even' : !l && !m ? 'odd' : 'mixed' };
    }),
  stri('seventh', 'The 7th house and the husband', '24.8-9',
    'The 7th from the Lagna or the Moon: empty and unaspected by benefics; holding Mercury, Saturn, the Sun, or Mars; in a movable, fixed or dual sign; or holding several malefics.',
    'Each placement describes the husband or the marriage (see the reasons).',
    c => {
      const hits: YogaHit[] = [];
      const s7 = c.signOfHouse(7);
      const occ = c.occupantsOfHouse(7);
      if (!occ.length && !onSign(c, s7, NB).length) hits.push({ why: 'The 7th is empty and no benefic aspects it.', label: 'husband of poor character' });
      if (occ.includes('Mercury') || occ.includes('Saturn')) hits.push({ why: `${listNames(occ.filter(n => n === 'Mercury' || n === 'Saturn'))} in the 7th.`, label: 'husband of low vitality' });
      hits.push({ why: `The 7th is ${signName(s7)}, a ${['movable', 'fixed', 'dual'][s7 % 3]} sign.`, label: ['husband who travels abroad', 'husband who stays at home', 'husband who travels and returns'][s7 % 3] });
      if (occ.includes('Sun')) hits.push({ why: 'The Sun is in the 7th.', label: 'risk of separation from the husband' });
      if (occ.includes('Mars') && c.aspectersOf('Mars', NM).length) hits.push({ why: `Mars in the 7th, aspected by ${listNames(c.aspectersOf('Mars', NM))}.`, label: 'risk of losing the husband early' });
      if (occ.includes('Saturn') && c.aspectersOf('Saturn', NM).length) hits.push({ why: `Saturn in the 7th, aspected by ${listNames(c.aspectersOf('Saturn', NM))}.`, label: 'late marriage' });
      const mal7 = occ.filter(n => NM.includes(n as Seven)), ben7 = occ.filter(n => NB.includes(n as Seven));
      if (mal7.length >= 2 && !ben7.length) hits.push({ why: `${listNames(mal7)} in the 7th.`, label: 'risk of widowhood' });
      if (mal7.length && ben7.length) hits.push({ why: `${listNames(mal7)} and ${listNames(ben7)} share the 7th.`, label: 'a second marriage' });
      return hits;
    },
    'BJ reads the 7th from both the Lagna and the Moon; the Lagna is used here. Parts of 24.9 and all of 24.10 about conduct are not shown.'),
  stri('husband-nature', 'The husband’s nature from the 7th sign and navamsa', '24.11-12',
    'With the 7th empty: the lord of the 7th sign and of the setting navamsa.',
    'Saturn: older and slow; Mars: quick-tempered but devoted; Venus: handsome and loving; Mercury: learned; the Moon: gentle and passionate; Jupiter: virtuous and self-controlled; the Sun: gentle and hard-working.',
    c => {
      if (c.occupantsOfHouse(7).length) return null;
      const signLord = SIGN_LORD[c.signOfHouse(7)];
      const navLord = SIGN_LORD[navamsaOf(c.lagnaLon + 180)];
      const why = signLord === navLord ? `The 7th sign and the setting navamsa are both ruled by ${signLord}: ${HUSBAND[signLord]}.`
        : `The 7th sign is ruled by ${signLord} (${HUSBAND[signLord]}) and the setting navamsa by ${navLord} (${HUSBAND[navLord]}); the stronger of the two prevails.`;
      return { why };
    }),
  stri('lagna-pairs', 'Benefics together in the Lagna', '24.13',
    'Two or three of the Moon, Mercury, Venus and Jupiter together in the Lagna.',
    'Moon and Venus: fond of comfort; Moon and Mercury: skilled in the arts, comfortable and good-natured; Venus and Mercury: beautiful, loved and musical; Moon, Mercury and Venus, or Mercury, Jupiter and Venus: great wealth and many virtues.',
    c => {
      const r = c.occupantsOfHouse(1);
      const has = (...n: Graha[]) => n.every(x => r.includes(x));
      if (has('Moon', 'Mercury', 'Venus') || has('Mercury', 'Jupiter', 'Venus')) return { why: `${listNames(r)} in the Lagna.`, label: 'wealth and virtues' };
      if (has('Venus', 'Mercury')) return { why: 'Venus and Mercury in the Lagna.', label: 'beauty and music' };
      if (has('Moon', 'Mercury')) return { why: 'The Moon and Mercury in the Lagna.', label: 'arts and comfort' };
      if (has('Moon', 'Venus')) return { why: 'The Moon and Venus in the Lagna.', label: 'fond of comfort' };
      return null;
    }),
  stri('eighth', 'A malefic in the 8th', '24.14',
    'A malefic in the 8th; with a benefic in the 2nd as well.',
    'A risk to the husband, timed to the sub-period of the planet whose navamsa the 8th lord occupies. With a benefic in the 2nd as well, she may pass away before her husband.',
    c => {
      const m = c.occupantsOfHouse(8, NM);
      if (!m.length) return null;
      const navLord = SIGN_LORD[c.p[c.lordOf(8)].navamsa];
      const b2 = c.occupantsOfHouse(2, NB);
      return b2.length
        ? { why: `${listNames(m)} in the 8th and ${listNames(b2)} in the 2nd.`, label: 'may predecease her husband' }
        : { why: `${listNames(m)} in the 8th. The 8th lord ${c.lordOf(8)} is in a ${navLord} navamsa, which times it.`, label: 'risk to the husband' };
    }),
  stri('few-sons', 'Moon in Taurus, Leo, Virgo or Scorpio', '24.14',
    'The Moon in Taurus, Leo, Virgo or Scorpio.',
    'Few children (the text says sons).',
    c => [1, 4, 5, 7].includes(c.p.Moon.sign) ? { why: `The Moon is in ${signName(c.p.Moon.sign)}.` } : null),
  stri('learned', 'Jupiter, Mars, Venus and Mercury strong, even sign rising', '24.15',
    'Jupiter, Mars, Venus and Mercury all strong, with an even sign rising.',
    'Widely known and deeply learned, including in spiritual knowledge.',
    c => isEven(c.lagnaSign) && (['Jupiter', 'Mars', 'Venus', 'Mercury'] as Seven[]).every(n => c.isStrong(n)) ? { why: `Jupiter, Mars, Venus and Mercury are strong and ${signName(c.lagnaSign)} (even) rises.` } : null,
    'BJ 24.15 also gives a masculine-temperament combination (Sun, Mars and Jupiter strong, the Moon, Venus and Mercury weak, an odd sign rising).'),
  stri('ascetic', 'A malefic in the 7th, a planet in the 9th', '24.16',
    'A malefic in the 7th and any planet in the 9th.',
    'A turn to an ascetic or spiritual order, of the kind shown by the planet in the 9th; the 7th-house results then fail.',
    c => {
      const m = c.occupantsOfHouse(7, NM), n9 = c.occupantsOfHouse(9);
      return m.length && n9.length ? { why: `${listNames(m)} in the 7th and ${listNames(n9)} in the 9th.` } : null;
    }),
];

export const BRIHAT_MORE: YogaDef[] = [...CH22, ...CH23, ...CH24];
