// Deva Keralam (Chandra Kala Nadi) in R. Santhanam's translation (Sagar, 1992-94). Vol. 3 is
// read from archive.org's text ("j-90370-r-santhanam-deva-keralam-chandra-kala-nadi-2004-vol-3");
// vols. 1 and 2 were re-OCRed in English from archive.org's scans ("deva-keralam-1-chandrakala-nadi",
// "deva-keralam-2-chandrakala-nadi"), whose own text layers are unreadable. Each volume numbers
// its verses separately, so every reference names its volume.
// Most of the volume reads specific charts by Lagna and nadiamsa (1/150 of a sign, about a
// minute of birth time) and is not encoded. These are the verses that stand on their own:
// natal combinations, the longitude-sum transit points (2625-2635) and a rule for judging a
// dasha by where its lord transits when it begins (2512). Paraphrased and softened.

export const DEVA_KERALAM_SOURCE = {
  title: 'Deva Keralam (Chandra Kala Nadi)',
  edition: 'R. Santhanam, vols. 1-3, Sagar Publications 1992-94',
  url: 'https://archive.org/details/j-90370-r-santhanam-deva-keralam-chandra-kala-nadi-2004-vol-3',
  volumes: {
    1: 'https://archive.org/details/deva-keralam-1-chandrakala-nadi',
    2: 'https://archive.org/details/deva-keralam-2-chandrakala-nadi',
    3: 'https://archive.org/details/j-90370-r-santhanam-deva-keralam-chandra-kala-nadi-2004-vol-3',
  } as Record<number, string>,
};

export interface DkCtx {
  lagna: number;
  sign: (p: string) => number;
  nav: (p: string) => number;
  house: (p: string) => number;
  lord: (h: number) => string;
  has: (p: string) => boolean;
  with: (p: string) => string[];
  aspectedBy: (p: string) => string[];
  isMalefic: (p: string) => boolean;
  isBenefic: (p: string) => boolean;
  exalted: (p: string) => boolean;
  debilitated: (p: string) => boolean;
  strong: (p: string) => boolean;
  arudhaLagna: number | null;
  signLord: (s: number) => string;
  nak: (p: string) => number;
  navLagna: number;
  aspectsSign: (p: string, s: number) => boolean;
}

export interface DkRule { vol: 1 | 2 | 3; ref: string; title: string; test: (c: DkCtx) => boolean; text: string; extra?: { test: (c: DkCtx) => boolean; text: string }[] }

const SIGN = { Ar: 0, Ta: 1, Ge: 2, Cn: 3, Le: 4, Vi: 5, Li: 6, Sc: 7, Sg: 8, Cp: 9, Aq: 10, Pi: 11 };
const KENDRA = [1, 4, 7, 10];
const fromTo = (a: number, b: number) => ((b - a + 12) % 12) + 1;
const related = (c: DkCtx, a: string, b: string) => c.with(a).includes(b) || c.aspectedBy(a).includes(b) || c.aspectedBy(b).includes(a);
const vargottama = (c: DkCtx, p: string) => c.sign(p) === c.nav(p);

export const DK_RULES: DkRule[] = [
  { vol: 3, ref: '2143-2144', title: 'Saturn in the 2nd', test: c => c.house('Saturn') === 2,
    text: 'A mixed nature: fond of every kind of food and apt to bend the truth, yet fortunate.',
    extra: [{ test: c => c.isMalefic(c.signLord(c.nav('Saturn'))) && c.aspectedBy('Saturn').some(c.isMalefic), text: 'In a malefic\'s navamsa with a malefic aspect, the text warns of a wrong path.' }] },
  { vol: 3, ref: '2145-2146', title: 'Saturn and Jupiter in the 2nd in Sagittarius', test: c => c.house('Saturn') === 2 && c.sign('Saturn') === SIGN.Sg && c.with('Saturn').includes('Jupiter') && c.nav('Saturn') === SIGN.Ta,
    text: 'With Saturn in Taurus navamsa: learned in astrology and well known, though inclined to ease.' },
  { vol: 3, ref: '2149', title: 'Saturn and Jupiter in the 3rd in Capricorn, Ketu in the 2nd', test: c => c.house('Saturn') === 3 && c.sign('Saturn') === SIGN.Cp && c.with('Saturn').includes('Jupiter') && c.house('Ketu') === 2,
    text: 'Speech of a purifying, holy kind.' },
  { vol: 3, ref: '2157-2158', title: 'Scorpio rising: Venus in a trine, Jupiter in the 2nd or 6th', test: c => c.lagna === SIGN.Sc && [1, 5, 9].includes(c.house('Venus')) && [2, 6].includes(c.house('Jupiter')) && !c.with('Moon').some(c.isMalefic),
    text: 'With the Moon free of malefics: a clean record, considerate and helpful, warm-hearted and widely known.' },
  { vol: 3, ref: '2164-2165', title: 'Scorpio rising: Mars on the Lagna, a malefic in the 10th', test: c => c.lagna === SIGN.Sc && (c.house('Mars') === 1 || c.aspectsSign('Mars', c.lagna)) && ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'].some(p => c.has(p) && c.house(p) === 10),
    text: 'Digestive trouble early in life, or later in youth.' },
  { vol: 3, ref: '2166-2167', title: 'A Kemadruma of the Arudha Lagna', test: c => c.arudhaLagna !== null && c.sign('Moon') === c.arudhaLagna && (c.with('Moon').includes('Rahu') || c.aspectedBy('Moon').includes('Rahu')) && ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'].some(p => c.has(p) && c.sign(p) === (c.arudhaLagna! + 7) % 12),
    text: 'The Moon in the Arudha Lagna with Rahu, and a malefic 8th from it: hardship and much wandering.' },
  { vol: 3, ref: '2816', title: 'Ketu in the 3rd', test: c => c.house('Ketu') === 3,
    text: 'An intelligent younger sibling.',
    extra: [{ test: c => c.strong(c.lord(3)), text: 'The 3rd lord strong: a love of music.' }] },
  { vol: 3, ref: '2821-2822', title: 'The Moon as 8th lord in an angle', test: c => c.lord(8) === 'Moon' && KENDRA.includes(c.house('Moon')),
    text: 'A full span of life and prosperity, with some grief over children and friction with one\'s people.',
    extra: [{ test: c => { const d = c.signLord(c.sign(c.lord(5))); return c.house(d) === 10 && c.aspectedBy(d).some(c.isBenefic); }, text: 'The 5th lord\'s dispositor in the 10th with a benefic aspect removes these blemishes.' }] },
  { vol: 3, ref: '2826-2829', title: 'Sri Gauri Yoga', test: c => ([SIGN.Le, SIGN.Sg].includes(c.sign('Moon')) && c.sign('Venus') === SIGN.Pi && c.house('Venus') === 4) || (c.house('Venus') === 4 && c.with('Venus').includes('Moon')),
    text: 'Equal to a ruler in standing: enjoys life, overcomes rivals, just, generous and protective, attached to spouse and children.' },
  { vol: 3, ref: '3178', title: 'The Moon in Pisces in Libra navamsa', test: c => c.sign('Moon') === SIGN.Pi && c.nav('Moon') === SIGN.Li,
    text: 'Trouble from bile and wind.' },
  { vol: 3, ref: '3195-3199', title: 'Saturn as 10th lord with the 9th lord', test: c => c.lord(10) === 'Saturn' && c.with('Saturn').includes(c.lord(9)),
    text: 'Abundant fortune and wealth.',
    extra: [{ test: c => c.with('Saturn').includes(c.lord(8)), text: 'Joined by the 8th lord as well, the yoga loses pace.' }] },
  { vol: 3, ref: '3195-3199', title: 'The 10th lord with the 6th lord', test: c => c.lord(10) !== c.lord(6) && c.with(c.lord(10)).includes(c.lord(6)),
    text: 'Serves those in power, and prospers by it.' },
  { vol: 3, ref: '3201-3205', title: 'Jupiter as 10th lord', test: c => c.lord(10) === 'Jupiter',
    text: 'For Gemini and Pisces rising, the text reads Jupiter\'s place:',
    extra: [
      { test: c => [1, 4, 5, 7, 9, 10, 11].includes(c.house('Jupiter')) && c.house('Jupiter') !== 7 && c.with('Jupiter').some(c.isMalefic), text: 'In an angle, trine or the 11th with a malefic: fame.' },
      { test: c => c.exalted('Jupiter'), text: 'Exalted: patronage from the powerful, happiness and family wealth.' },
      { test: c => c.debilitated('Jupiter'), text: 'Debilitated: liked by those in power.' },
      { test: c => c.house('Jupiter') === 7, text: 'In the 7th: a hard struggle to earn.' },
      { test: c => c.with('Jupiter').includes(c.lord(11)), text: 'With the 11th lord: some happiness.' },
    ] },
  { vol: 3, ref: '4121-4123', title: 'The 7th lord Mercury in Leo navamsa', test: c => c.lord(7) === 'Mercury' && c.nav('Mercury') === SIGN.Le && [SIGN.Aq, SIGN.Le].includes(c.nav('Sun')),
    text: 'With the Sun in Aquarius or Leo navamsa: wandering affections for a time, then a settled, honest path; the spouse\'s health needs care.' },
  { vol: 3, ref: '4850-4852', title: 'Rahu in the 2nd in Scorpio', test: c => c.house('Rahu') === 2 && c.sign('Rahu') === SIGN.Sc,
    text: 'Childhood ailments, good prosperity in mid-life and some debt in old age; known in the family.',
    extra: [
      { test: c => vargottama(c, 'Rahu'), text: 'Vargottama: pleasures, honour from the great and respect from scholars.' },
      { test: c => !vargottama(c, 'Rahu'), text: 'Not vargottama: debts fall on the son.' },
      { test: c => c.with('Rahu').some(c.isBenefic), text: 'With a benefic: fame.' },
    ] },
  { vol: 3, ref: '4874-4888', title: 'Saturn and Ketu together in a movable sign', test: c => c.with('Saturn').includes('Ketu') && c.sign('Saturn') % 3 === 0,
    text: 'Read for the father: worry thins him in the native\'s childhood; his prosperity comes abroad and by his own effort.' },
  { vol: 3, ref: '5374-5376', title: 'Amsavatara Yoga', test: c => KENDRA.includes(fromTo(c.sign('Sun'), c.sign('Mars'))) && KENDRA.includes(fromTo(c.sign('Moon'), c.sign('Mars'))) && KENDRA.includes(c.house('Mercury')),
    text: 'Illustrious and famous, charitable, kind to all, eloquent, keeps religious vows and is drawn to astrology. (Given for movable signs rising, Libra above all.)' },
  { vol: 3, ref: '5639-5642', title: 'Mars or Venus vargottama in a fire sign', test: c => ['Mars', 'Venus'].some(p => vargottama(c, p) && [SIGN.Ar, SIGN.Le, SIGN.Sg].includes(c.sign(p))),
    text: 'Abundant wealth and courage, and a firm disposition.',
    extra: [{ test: c => related(c, c.lord(4), 'Jupiter') && related(c, c.lord(9), 'Jupiter'), text: 'The 4th and 9th lords both tied to Jupiter: honour from the powerful and generosity.' }] },
  { vol: 3, ref: '5655-5657', title: 'Venus in the 5th aspected by Jupiter', test: c => c.house('Venus') === 5 && c.aspectedBy('Venus').includes('Jupiter'),
    text: 'A son is promised (Venus alone in the 5th leans to daughters, the notes add).' },
  { vol: 3, ref: '5655-5657', title: 'A benefic in the 5th', test: c => ['Jupiter', 'Venus', 'Mercury'].some(p => c.house(p) === 5),
    text: 'Inclined to feed the poor.' },
  { vol: 3, ref: '5683', title: 'Yoga for two marriages', test: c => c.house(c.lord(7)) === 5 && (c.house(c.lord(5)) === 11 || c.aspectedBy(c.lord(7)).includes(c.lord(5))),
    text: 'The 7th lord in the 5th with the 5th lord in the 11th or aspecting it: two marriages.' },
  { vol: 3, ref: '5691-5692', title: 'Rahu in the 4th in Virgo', test: c => c.house('Rahu') === 4 && c.sign('Rahu') === SIGN.Vi,
    text: 'Unconventional attachments.',
    extra: [{ test: c => c.aspectedBy('Rahu').includes('Jupiter'), text: 'Aspected by Jupiter: a great person, pure at heart.' }] },
  // ── Vol. 1 ──
  { vol: 1, ref: '1064', title: 'Ketu in the 8th from the Lagna or the navamsa Lagna', test: c => c.house('Ketu') === 8 || ((c.nav('Ketu') - c.navLagna + 12) % 12) + 1 === 8,
    text: 'Ket’ dasha and sub-periods bring worry about theft.' },
  { vol: 1, ref: '1387', title: 'Rahu in the 2nd', test: c => c.house('Rahu') === 2,
    text: 'Rah’ dasha and sub-periods bring physical strain and fevers.' },
  { vol: 1, ref: '1405', title: 'The 7th lord with the Sun', test: c => c.lord(7) !== 'Sun' && c.with(c.lord(7)).includes('Sun'),
    text: 'Passionate, with children; the text speaks of two marriages.' },
  { vol: 1, ref: '1406', title: 'Amala Yoga by Jupiter in Virgo', test: c => c.sign('Jupiter') === SIGN.Vi && c.house('Jupiter') === 10,
    text: 'Honours the divine and the learned, devoted to Siva and foremost in charity.' },
  { vol: 1, ref: '1771-1772', title: 'Saturn in the 3rd with a benefic rising', test: c => c.house('Saturn') === 3 && ['Jupiter', 'Venus', 'Mercury'].some(p => c.house(p) === 1),
    text: 'Highly intelligent, with some risk to the ears.',
    extra: [{ test: c => c.nav('Saturn') === SIGN.Sg, text: 'Saturn in Sagittarius navamsa: the bad effects do not come.' }] },
  { vol: 1, ref: '1790-1792', title: 'The Moon as Lagna lord in the 2nd', test: c => c.lagna === SIGN.Cn && c.house('Moon') === 2 && c.aspectedBy('Moon').includes(c.lord(11)),
    text: 'Aspected by the 11th lord: prospers after 30, with a healthy, strong body.' },
  { vol: 1, ref: '2007-2012', title: 'The Moon as 9th lord with the 4th lord in an angle', test: c => c.lord(9) === 'Moon' && c.with('Moon').includes(c.lord(4)) && KENDRA.includes(c.house('Moon')),
    text: 'Devoted to Vishnu and Siva, fond of sacred recitation, gifted in literature and drama, learned in philosophy; marries a beautiful spouse. (Given for Scorpio rising.)' },
  { vol: 1, ref: '2305', title: 'Rahu in Ashlesha', test: c => c.nak('Rahu') === 8,
    text: 'Wealthy, brave and grateful.' },
  { vol: 1, ref: '2652', title: 'The Lagna lord debilitated in rasi and navamsa', test: c => c.debilitated(c.lord(1)) && c.nav(c.lord(1)) === c.sign(c.lord(1)) && c.aspectedBy(c.lord(1)).some(c.isMalefic),
    text: 'Aspected by a malefic: an inward temper under a pleasant manner, and some thrift.' },
  // ── Vol. 2 ──
  { vol: 2, ref: '122', title: 'Cancer rising with exalted Jupiter', test: c => c.lagna === SIGN.Cn && c.house('Jupiter') === 1 && ['Venus', 'Mercury', 'Moon'].some(p => c.has(p) && c.house(p) === 5),
    text: 'With a benefic in the 5th: authority under a seal of office, high standing, and skill in service.' },
  { vol: 2, ref: '516-517', title: 'A fixed sign rising, the 7th lord vargottama', test: c => c.lagna % 3 === 1 && vargottama(c, c.lord(7)),
    text: 'A virtuous spouse and a happy home; gains abroad in the dasha of the 11th lord.' },
  { vol: 2, ref: '1354', title: 'Jupiter vargottama', test: c => vargottama(c, 'Jupiter'),
    text: 'Expert in the sciences, wealthy, eloquent, happy, righteous and fond of the saintly.' },
  { vol: 2, ref: '1464', title: 'The 7th lord’s dispositor debilitated', test: c => c.debilitated(c.signLord(c.sign(c.lord(7)))),
    text: 'The text gives a son through a second marriage, and strain for an older sibling.' },
  { vol: 2, ref: '3034', title: 'A malefic on the Lagna without benefic aspect', test: c => ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'].some(p => c.has(p) && (c.house(p) === 1 || c.aspectsSign(p, c.lagna))) && !['Jupiter', 'Venus', 'Mercury'].some(p => c.has(p) && (c.house(p) === 1 || c.aspectsSign(p, c.lagna))),
    text: 'In the periods of that malefic, disputes.' },
];

/** Longitude sums whose transit the text names (2625-2635); death verses are left out. */
export const DK_POINTS: { vol: 1 | 2 | 3; ref: string; lords: number[]; planets: string[]; text: string; trines?: boolean }[] = [
  { vol: 3, ref: '2629(a)', lords: [1, 10, 11], planets: ['Jupiter', 'Moon', 'Mercury'], text: 'a pilgrimage' },
  { vol: 3, ref: '2629(e)', lords: [1, 2, 11], planets: ['Saturn'], text: 'financial gains (with the Moon, Jupiter or Venus aspected by a benefic)', trines: true },
  { vol: 3, ref: '2625(a)', lords: [1, 3, 12], planets: ['Saturn'], text: 'trouble for siblings' },
  { vol: 3, ref: '2625(c)', lords: [12, 7, 2], planets: ['Saturn'], text: 'loss of wealth and grief' },
  { vol: 3, ref: '2625(d)', lords: [1, 5, 12], planets: ['Saturn'], text: 'worry over children' },
  { vol: 3, ref: '2629(d)', lords: [12, 5, 11], planets: ['Mars'], text: 'worry over children' },
  { vol: 1, ref: '1956-1957', lords: [2, 9, 11], planets: ['Jupiter'], text: 'religious progress and Raja Yoga results (also if natal Jupiter is on it or aspects it)' },
  { vol: 3, ref: '2629(f)', lords: [3, 8], planets: ['Ketu'], text: 'career obstacles and a change of place' },
];
