// Brihat Jataka ch. 16-21: what each placement means (the Moon's nakshatra and sign,
// the planets in signs and houses, the aspects on the Moon and the vargas).
// Paraphrased and shortened from N. Chidambaram Aiyar's 1905 translation; harsh wording
// is softened. "Ruler" stands for the text's "king": today, high rank and authority.
import {
  SEVEN, SIGN_LORD, YogaChart, drekkanaOf, listNames, naturalRelation, ordinal, signName,
  type ChartInput, type Graha, type Seven,
} from './chart';

export type ReadingGroup = 'moon' | 'signs' | 'aspects' | 'houses' | 'vargas';

export const READING_GROUPS: { id: ReadingGroup; title: string; blurb: string }[] = [
  { id: 'moon', title: 'The Moon’s nakshatra and sign', blurb: 'Brihat Jataka ch. 16-17' },
  { id: 'signs', title: 'Planets in signs', blurb: 'Brihat Jataka ch. 18' },
  { id: 'aspects', title: 'Aspects on the Moon', blurb: 'Brihat Jataka ch. 19' },
  { id: 'houses', title: 'Planets in houses', blurb: 'Brihat Jataka ch. 20' },
  { id: 'vargas', title: 'Vargas: dignity counts, hora, drekkana, navamsa, trimsamsa', blurb: 'Brihat Jataka ch. 21' },
];

export interface Reading {
  id: string;
  group: ReadingGroup;
  /** Chapter.verse in Brihat Jataka. */
  ref: string;
  /** The placement, e.g. "Venus in Aries". */
  title: string;
  /** What the text says it gives, paraphrased. */
  text: string;
  /** How fully it applies in this chart, by the text's own rule. */
  note?: string;
}

// ---------- ch. 16: the Moon in the 27 nakshatras ----------
const NAKSHATRAS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha',
  'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha',
  'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
const NAK_VERSE = [1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14];
const NAK_TEXT = [
  'Good-looking, liked, clever and capable at work; fond of ornaments.',
  'Truthful, healthy, able and free of sorrow; carries work through.',
  'Bright in looks and widely known; a large appetite and a roving eye.',
  'Truthful, clean in habits, steady in views, sweet-spoken and handsome; does not covet what is others’.',
  'Capable and well-spoken, active and well off, but timid, changeable and pleasure-seeking.',
  'Quick-tempered and not always sincere or grateful; the text warns of a harsh streak.',
  'Patient, devout, good-natured and content with little; lives in comfort, though prone to illness and odd views.',
  'Self-controlled, well liked, learned and rich; fond of giving.',
  'Careless of others’ work and not always straight in dealings; the text is unfavourable here.',
  'Rich, with many in service; devoted to the gods and ancestors and engaged in important work.',
  'Generous, sweet-spoken and good-looking; travels, and serves those in power.',
  'Well liked, lives in comfort and earns by learning.',
  'Active and resourceful, though the text warns of a lack of scruple and of drink.',
  'Fond of colourful clothes and flowers; fine eyes and figure.',
  'Gentle, self-controlled, kind and sweet-spoken; good at trade and fond of charity.',
  'Clear in speech, good at earning and bright in looks, but envious, close-fisted and quarrel-prone.',
  'Rich and living abroad; cannot bear hunger and moves from place to place.',
  'Cheerful and virtuous with few friends; quick to anger.',
  'Proud, rich, happy, steady and harmless to others; lives well.',
  'A pleasing spouse; proud and loyal to friends.',
  'Modest, versed in duty, grateful, with many friends; well liked.',
  'Prosperous, learned and rich, with a generous spouse and wide fame.',
  'Rich, brave, fond of music and generous, yet careful with money.',
  'Truthful and independent, overcomes rivals; but harsh in speech, rash in work and prone to sorrow.',
  'Clear in speech or good at earning, but careful with money, prone to sorrow and led by the spouse in money matters.',
  'A good speaker, happy and virtuous, with children and grandchildren; overcomes rivals.',
  'Well-formed, liked by all, brave and rich; does not covet what is others’.',
];

// ---------- ch. 17: the Moon in the 12 signs ----------
const MOON_SIGN = [
  'Round, reddish eyes; quick to anger and quick to forgive; fond of travel, the opposite sex and a fight; eldest among siblings; restless, with weak knees and no lasting hoard of wealth.',
  'Handsome with a fine gait; generous, patient and influential; liked by all, a good eater and loyal to friends; may be parted from kin or children; happier in middle and later life than in youth.',
  'Sharp-witted, learned and good at reading others; witty, sweet-spoken and fond of music and dance; good-looking with curly hair and a raised nose.',
  'Walks quickly; short with a thick neck; learned in astrology, with several houses and a fine friend; wealth waxes and wanes like the Moon; won over by kind words; loves water and woods.',
  'Broad face and brown eyes; generous, brave and firm; proud and attached to the mother; slow to let go of anger; few children; prone to hunger, stomach and tooth troubles and worry.',
  'Lovely eyes and a modest gait; soft in body and speech, truthful, virtuous and learned; skilled in music, dance, painting or writing; may live abroad; more daughters than sons.',
  'Respects the gods, the learned and holy people; very intelligent, learned and honest about money; tall with a raised nose; travels and trades and becomes rich; earns an honoured title; protects the family though not always valued by kin.',
  'Broad eyes and chest; brown complexion; respected by those in power; parted from parents or teachers; sickly when young; not always straightforward and tends to hide faults.',
  'Long face and neck; inherits from the father; generous, eloquent, powerful and inventive; a writer and skilled in the arts; independent: yields to kindness, never to force.',
  'Devoted to spouse and children; quick to understand, liked by all; good eyes, thin waist and weak legs; dislikes cold; wanders; a writer; careful with money; the text warns of a show of virtue.',
  'Tall and sturdy with large features; tireless on foot and fond of flowers and scents; loyal to friends; fortunes rise and fall by turns; the text warns of hearing trouble and of straying in conduct.',
  'Deals in sea goods; fair, well-formed and bright with fine eyes; learned and rich, finds hidden wealth; devoted to the spouse; gets the better of rivals.',
];

// ---------- ch. 18: the other planets in the 12 signs ----------
type SignTable = string[];
const pairs = (t: Partial<Record<number, string>>, same: [number, number][]): SignTable => {
  const out: string[] = [];
  for (let s = 0; s < 12; s++) out[s] = t[s] ?? '';
  for (const [a, b] of same) out[b] = out[a];
  return out;
};
const SUN_SIGN: SignTable = [
  'Widely known and able; travels; modest wealth; bears arms. (At the exact exaltation degree: very rich, settled, famous, with armed retinue.)',
  'Trades in cloth and perfumes; skilled in music; not drawn to the opposite sex.',
  'Learned in grammar and astrology; rich.',
  'Independent and fierce but poor; works for others and travels hard on foot.',
  'Powerful; loves forests, hills and pastures; the text calls this unwise.',
  'Skilled in writing, painting, poetry, mathematics and worldly knowledge; a gentle, delicate build.',
  'Wanders; the text links it with alcohol or chemistry and with wrongdoing.',
  'Fierce and rash; expert with arms; earns through poisons or medicines.',
  'Respected by the wise, rich and independent; learned in medicine and sculpture.',
  'Works below one’s station, deals in cheap goods, little wealth, greedy.',
  'Works below one’s station; poor, with few children or possessions.',
  'Grows rich from water and its produce; respected by women.',
];
const MARS_SIGN = pairs({
  0: 'Honoured by those in power; travels; leads troops or trades; rich, scarred and pleasure-loving; the text warns of dishonest gain.',
  1: 'Under the influence of the opposite sex; ignores friends’ advice; fond of adornment and of tricks and magic; timid with a rough body.',
  2: 'Bright in looks; has children but few friends; helpful, skilled in music and in combat; fearless yet careful with money and given to asking favours.',
  3: 'Rich from voyages overseas; intelligent; the text warns of a bodily defect and a hard character.',
  4: 'Poor but patient and fearless; roams the woods; few spouses or children.',
  8: 'Many rivals; a minister of state; famous and fearless; few children.',
  9: 'Very rich with many sons; a ruler or the equal of one.',
  10: 'Prone to sorrow and poverty; wanders; independent; the text warns of untruthfulness.',
}, [[0, 7], [1, 6], [2, 5], [8, 11]]);
const MERCURY_SIGN = pairs({
  0: 'Drawn to gambling, debt and drink; argues against tradition; the text warns of poverty and dishonesty.',
  1: 'A teacher or preacher; many children; always earning; generous; respects teachers and parents.',
  2: 'Learned in the sciences, music, dance and painting; sweet-spoken and comfortable; boastful.',
  3: 'Earns from water-borne trade (or from feats of strength); not liked by kin.',
  4: 'Poor, wandering and without comfort or children; little learning; not well regarded.',
  5: 'Generous, learned, patient, ingenious and fearless; many virtues and a comfortable life.',
  8: 'Honoured by rulers; learned in the sciences and the law.',
  9: 'Works for others, often unpaid; poor and in debt; a craftsman.',
  11: 'Good at making friends and reading others; skilled in crafts.',
}, [[0, 7], [1, 6], [9, 10]]);
const JUPITER_SIGN = pairs({
  0: 'Leads troops; very rich, generous and famous; good servants, many children and a happy marriage; patient and bright.',
  1: 'Healthy, rich and comfortable; generous, with friends and children; liked by all.',
  2: 'Many clothes, houses, servants, children and friends; a minister; comfortable.',
  3: 'Gems, children, wealth, a spouse, influence, intelligence and comfort.',
  4: 'All that Jupiter gives in Cancer, and command of troops as well.',
  8: 'Governs a province, serves as minister, commands troops, or is very rich.',
  9: 'Acts below one’s station; little wealth; prone to sorrow.',
  10: 'As for the Moon in Cancer: learned, prosperous, with houses and a fine friend.',
}, [[0, 7], [1, 6], [2, 5], [8, 11]]);
const VENUS_SIGN = pairs({
  0: 'Drawn to others’ partners; may lose wealth that way and bring the family disrepute.',
  1: 'Wealth by own ability; favoured by those in power; prominent among kin; famous and fearless.',
  2: 'Works for the state; rich and skilled in music.',
  3: 'Two spouses; timid and proud; prone to want and sorrow.',
  4: 'Gains through women; a fine spouse; few children.',
  5: 'Labours hard.',
  8: 'Of fine qualities and rich.',
  9: 'Liked by all; under the influence of the opposite sex, not always of good company.',
  11: 'Learned, rich, honoured by rulers and liked by all.',
}, [[0, 7], [1, 6], [9, 10]]);
const SATURN_SIGN = pairs({
  0: 'Unwise, wandering and friendless; overly fond of dress.',
  1: 'Small wealth; several marriages; drawn to low company.',
  2: 'Prone to poverty and sorrow, few children; a poor writer or painter; may yet hold an officer’s post.',
  3: 'Poor, few teeth, separated from the mother, few children.',
  4: 'Little respect, sorrow, few children; carries heavy loads.',
  6: 'Famous and rich; heads a town, a village or a body of troops.',
  7: 'Risk of confinement and blows; indifferent to work; hard-hearted.',
  8: 'A faithful officer of state; a good spouse, good children and wealth; heads a town or troops; a good end to life.',
  9: 'Heads a town, village or troops; lasting wealth and authority; enjoys own earnings; weak eyes and careless of cleanliness; the text warns of straying in conduct.',
}, [[2, 5], [8, 11], [9, 10]]);
const PLANET_SIGN: Partial<Record<Seven, SignTable>> = { Sun: SUN_SIGN, Mars: MARS_SIGN, Mercury: MERCURY_SIGN, Jupiter: JUPITER_SIGN, Venus: VENUS_SIGN, Saturn: SATURN_SIGN };
const SIGN_VERSE: Record<Seven, (s: number) => string> = {
  Sun: s => (s < 2 ? '18.1' : s < 6 ? '18.2' : s < 10 ? '18.3' : '18.4'),
  Moon: s => `17.${s + 1}`,
  Mars: s => ([0, 7, 1, 6].includes(s) ? '18.5' : [2, 5, 3].includes(s) ? '18.6' : '18.7'),
  Mercury: s => ([0, 7, 1, 6].includes(s) ? '18.8' : [2, 3].includes(s) ? '18.9' : [4, 5].includes(s) ? '18.10' : '18.11'),
  Jupiter: s => ([0, 7, 1, 6, 2, 5].includes(s) ? '18.12' : '18.13'),
  Venus: s => ([0, 7, 1, 6].includes(s) ? '18.14' : [2, 5, 9, 10].includes(s) ? '18.15' : '18.16'),
  Saturn: s => ([0, 7].includes(s) ? '18.17' : [2, 5].includes(s) ? '18.17' : [8, 11, 9, 10].includes(s) ? '18.19' : '18.18'),
};

// ---------- ch. 19: the Moon in a sign aspected by each planet ----------
type By = Partial<Record<Seven, string>>;
const RULER = 'rises to a ruler’s rank';
const LIKE_RULER = 'gains a standing like a ruler’s';
const mal3 = (t: string): By => ({ Saturn: t, Sun: t, Mars: t });
const MOON_ASPECT: By[] = [
  { Mars: RULER, Mercury: 'learned', Jupiter: LIKE_RULER, Venus: 'of good conduct (or a trader)', Saturn: 'the text warns of dishonest gain', Sun: 'poor' },
  { Mars: 'poor', Mercury: 'the text warns of dishonest gain', Jupiter: 'respected by the people (or a rich ruler)', Venus: RULER, Saturn: 'rich', Sun: 'works in service' },
  { Mars: 'deals in arms', Mercury: RULER, Jupiter: 'learned', Venus: 'fearless', Saturn: 'a weaver or craftsman', Sun: 'poor' },
  { Mars: 'a brave soldier', Mercury: 'a writer', Jupiter: 'learned', Venus: RULER, Saturn: 'lives by arms', Sun: 'eye trouble' },
  { Mercury: 'an astrologer', Jupiter: 'rich', Venus: RULER, Saturn: 'a humble trade such as barbering', Sun: RULER, Mars: RULER },
  { Mercury: RULER, Jupiter: 'commands troops', Venus: 'watchful and capable', ...mal3('lives by serving women') },
  { Mercury: RULER, Jupiter: 'works in gold', Venus: 'a trader', ...mal3('not always straight in dealings') },
  { Mercury: 'has twins (or, some say, two fathers)', Jupiter: 'obedient', Venus: 'a launderer', Saturn: 'a bodily defect', Sun: 'poor', Mars: RULER },
  { Mercury: 'protects kin', Jupiter: RULER, Venus: 'protects many people', ...mal3('a show of virtue, little help to others') },
  { Mercury: 'a ruler among rulers', Jupiter: RULER, Venus: 'learned', Saturn: 'rich', Sun: 'poor', Mars: RULER },
  { Mercury: RULER, Jupiter: LIKE_RULER, Venus: 'the text warns of straying in relationships', ...mal3('the text warns of straying in relationships') },
  { Mercury: 'witty', Jupiter: RULER, Venus: 'learned', ...mal3('the text warns of wrongdoing') },
];
const MOON_ASPECT_VERSE = (s: number) => (s < 4 ? '19.1' : s < 8 ? '19.2' : '19.3');

// The Moon (or the Sun) in a navamsa, aspected (19.5-8). Keys: the navamsa's lord, with Cancer and Leo apart.
type NavKey = 'Mars' | 'Venus' | 'Mercury' | 'Cancer' | 'Leo' | 'Jupiter' | 'Saturn';
const navKey = (nav: number): NavKey => (nav === 3 ? 'Cancer' : nav === 4 ? 'Leo' : SIGN_LORD[nav] as NavKey);
const NAV_ASPECT: Record<NavKey, { verse: string; by: By }> = {
  Mars: { verse: '19.5', by: { Sun: 'guards a city', Mars: 'a cruel streak', Mercury: 'skilled in combat', Jupiter: RULER, Venus: 'rich', Saturn: 'quarrel-prone' } },
  Venus: { verse: '19.5', by: { Sun: 'unwise', Mars: 'the text warns of straying in relationships', Mercury: 'a good poet', Jupiter: 'writes good books', Venus: 'loves comfort', Saturn: 'the text warns of straying in relationships' } },
  Mercury: { verse: '19.6', by: { Sun: 'a fighter or a dancer', Mars: 'the text warns of dishonest gain', Mercury: 'a great poet', Jupiter: 'a minister', Venus: 'skilled in music', Saturn: 'skilled in mechanical arts' } },
  Cancer: { verse: '19.6', by: { Sun: 'slight in build', Mars: 'small wealth or close-fisted', Mercury: 'given to austerities', Jupiter: 'a chief', Venus: 'prospers through women', Saturn: 'fond of work' } },
  Leo: { verse: '19.7', by: { Sun: 'quick-tempered', Mars: 'favoured by those in power', Mercury: 'rich from hidden wealth', Jupiter: 'influential', Venus: 'few children', Saturn: 'the text warns of wrongdoing' } },
  Jupiter: { verse: '19.7', by: { Sun: 'of known strength', Mars: 'learned in warfare', Mercury: 'a wit', Jupiter: 'a minister', Venus: 'low vitality', Saturn: 'charitable' } },
  Saturn: { verse: '19.8', by: { Sun: 'few children', Mars: 'rich but unhappy', Mercury: 'proud', Jupiter: 'acts as befits one’s station', Venus: 'drawn to bad company', Saturn: 'close-fisted' } },
};

// ---------- ch. 20: planets in houses ----------
const SUN_HOUSE = ['', // 1 handled apart
  'Very rich, though the state may take wealth; ailments of the face.',
  'Intelligent and strong.',
  'Sorrow and worry of mind.',
  'Few children and little wealth.',
  'Strong; the text has one held down by rivals (another reading: rivals are ruined).',
  'Slighted by women.',
  'Few children; weak eyesight.',
  'Children, wealth and comfort (another reading denies them).',
  'Comfort and power.',
  'Very rich.',
  'Turns from the family faith.',
];
const MOON_HOUSE = ['',
  'A large family.',
  'A harsh streak.',
  'Happy, with kin, houses and learning.',
  'Intelligence and children.',
  'Many rivals; delicate body and appetite; slow and harsh at times.',
  'Envious and passionate.',
  'Changeable mind; prone to illness.',
  'Liked by all, with children, friends, kin and wealth.',
  'Succeeds everywhere; virtuous, rich, intelligent and brave.',
  'Famous, and gains wealth.',
  'The text warns of faults of conduct and a bodily defect.',
];
const JUPITER_HOUSE = ['', 'Learned.', 'A good speaker.', 'Close-fisted.', 'Lives in comfort.', 'Intelligent.', 'Free of enemies.',
  'Better qualities than the father.', 'Acts below one’s station.', 'Devout.', 'Wealthy.', 'Many gains.', 'The text warns of faults of conduct.'];
const MERCURY_HOUSE: Record<number, string> = { 1: 'Learned.', 2: 'Wealthy.', 3: 'The text warns of a harsh character.', 4: 'Learned.', 5: 'A minister.', 6: 'Free of enemies.', 7: 'Knows the law.', 8: 'Known for virtues.' };

function houseText(c: YogaChart, n: Seven, h: number): { text: string; verse: string } | null {
  const s = c.p[n].sign;
  const sunLike = () => (h === 1 ? null : { text: SUN_HOUSE[h - 1] ?? '', verse: h <= 2 ? '20.1' : h <= 6 ? '20.2' : '20.3' });
  switch (n) {
    case 'Sun': {
      if (h !== 1) return sunLike();
      const extra = s === 0 ? ' In Aries: rich, with eye trouble.' : s === 4 ? ' In Leo: poor sight at night.' : s === 6 ? ' In Libra: weak sight and poverty.' : s === 3 ? ' In Cancer: a blemish in the eye.' : '';
      return { text: `Fond of a fight, slow at work, weak in sight and hard-hearted.${extra}`, verse: '20.1' };
    }
    case 'Moon': {
      if (h === 1) {
        const good = s === 3 ? 'In Cancer: rich.' : s === 0 ? 'In Aries: many children.' : s === 1 ? 'In Taurus: wealthy.' : null;
        return { text: good ?? 'The text warns of weakness of a sense or of the mind, or of a lowly position.', verse: '20.4' };
      }
      return { text: MOON_HOUSE[h - 1], verse: h <= 6 ? '20.4' : '20.5' };
    }
    case 'Mars':
      if (h === 1) return { text: 'Scars or wounds on the body.', verse: '20.6' };
      if (h === 2) return { text: 'Eats poor food.', verse: '20.6' };
      if (h === 9) return { text: 'The text warns of wrongdoing.', verse: '20.6' };
      return { ...sunLike()!, verse: '20.6' };
    case 'Mercury':
      return MERCURY_HOUSE[h] ? { text: MERCURY_HOUSE[h], verse: '20.6' } : { ...sunLike()!, verse: '20.6' };
    case 'Jupiter':
      return { text: JUPITER_HOUSE[h], verse: '20.7' };
    case 'Venus': {
      const base = h === 1 ? 'Skilled in love and lives in great comfort.' : h === 7 ? 'Quarrel-prone and passionate.' : h === 5 ? 'Lives in comfort.' : JUPITER_HOUSE[h];
      return { text: base + (s === 11 ? ' In Pisces: rich.' : ''), verse: '20.8' };
    }
    case 'Saturn':
      if (h === 1) {
        return [6, 8, 9, 10, 11].includes(s)
          ? { text: 'Happy as a ruler; heads a village or town; learned and well-formed.', verse: '20.9' }
          : { text: 'Poverty, illness and a sickly youth; careless of cleanliness; unclear speech.', verse: '20.9' };
      }
      return { ...sunLike()!, verse: '20.9' };
  }
}

/** BJ 20.11: how much of a placement's good and bad results come to pass, by dignity. */
function dignityShare(c: YogaChart, n: Seven): string {
  if (c.isCombust(n)) return 'Combust: the good results fail and the bad ones come in full (20.11).';
  const d = c.dignity(n);
  const share: Record<string, [string, string]> = {
    exalted: ['in full', 'not at all'], moolatrikona: ['three-quarters', 'less than a quarter'], own: ['half', 'a quarter'],
    friend: ['a quarter', 'half'], neutral: ['about a quarter', 'about half'], enemy: ['less than a quarter', 'three-quarters'], debilitated: ['not at all', 'in full'],
  };
  const [good, bad] = share[d];
  const label = d === 'moolatrikona' ? 'In its moolatrikona' : d === 'own' ? 'In its own sign' : d === 'friend' ? 'In a friend’s sign' : d === 'enemy' ? 'In an enemy’s sign' : d === 'neutral' ? 'In a neutral sign' : d === 'exalted' ? 'Exalted' : 'Debilitated';
  return `${label}: good results come ${good}, bad ones ${bad} (20.11).`;
}

/** BJ 17.13: a sign reading comes to pass fully when the planet, its sign and the sign's lord are all strong. */
function signStrength(c: YogaChart, n: Seven): string {
  const lord = SIGN_LORD[c.p[n].sign];
  const strong = [c.isStrong(n), lord === n ? c.isStrong(n) : c.isStrong(lord)].filter(Boolean).length;
  return strong === 2 ? `${n} and its sign lord ${lord} are strong: the reading applies fully (17.13).`
    : strong === 1 ? `Only one of ${n} and its sign lord ${lord} is strong: the reading applies in part (17.13).`
    : `Neither ${n} nor its sign lord ${lord} is strong: the reading is weak (17.13).`;
}

// ---------- ch. 21: vargas ----------
const COUNT_OWN = ['', 'the usual standing of the family', 'a leading member of the family', 'respected by kin', 'rich', 'comfortable', 'lives in ease like a ruler', RULER];
const COUNT_FRIEND = ['', 'depends on others', 'helped by friends', 'helped by kin', 'helped by brothers and cousins', 'leads many people', 'commands troops', RULER];
const COUNT_BAD = ['', 'poor', 'sorrowful', 'unwise', 'sickly', 'confinement', 'much sorrow', 'harsh to others'];
const RISING_NAV = ['the text warns of dishonest gain', 'spends earnings on pleasure', 'learned', 'wealthy', RULER, '', 'bold in a fight', 'earns by carrying loads', 'works in service', 'the text warns of wrongdoing', 'the text warns of wrongdoing', 'fearless'];
const VYALA = new Set(['3-1', '7-0', '11-2']);
const AYUDHA = new Set(['0-0', '0-2', '2-1', '4-0', '6-1', '10-0']);
const PAKSHI = new Set(['0-1', '2-1', '4-0', '6-1']);
type TrimLord = 'Mars' | 'Saturn' | 'Jupiter' | 'Mercury' | 'Venus';
function trimsamsaLord(sign: number, deg: number): TrimLord {
  if (sign % 2 === 0) return deg < 5 ? 'Mars' : deg < 10 ? 'Saturn' : deg < 18 ? 'Jupiter' : deg < 25 ? 'Mercury' : 'Venus';
  return deg < 5 ? 'Venus' : deg < 12 ? 'Mercury' : deg < 20 ? 'Jupiter' : deg < 25 ? 'Saturn' : 'Mars';
}
const OWN_TRIM: Record<TrimLord, { verse: string; text: string }> = {
  Mars: { verse: '21.8', text: 'married, strong, generous and bright; fond of ornaments; rash in work' },
  Saturn: { verse: '21.8', text: 'has a house, clothes and attendants, but the text warns of illness, sorrow, early loss of the spouse and lapses of conduct' },
  Jupiter: { verse: '21.9', text: 'rich, famous, happy, intelligent, healthy and respected; active and lives in luxury' },
  Mercury: { verse: '21.9', text: 'intelligent, a writer and skilled in the arts and crafts; clear in speech; bold in projects and much respected' },
  Venus: { verse: '21.10', text: 'many children, great comfort, good health, wealth and good looks; liked by all; pleasure-loving' },
};
const LUMINARY_TRIM: Record<TrimLord, { Sun: string; Moon: string }> = {
  Mars: { Sun: 'bold in a fight', Moon: 'slow at work' },
  Saturn: { Sun: 'the text warns of wrongdoing', Moon: 'a harsh streak' },
  Jupiter: { Sun: 'good-natured', Moon: 'rich' },
  Mercury: { Sun: 'comfortable', Moon: 'learned' },
  Venus: { Sun: 'handsome', Moon: 'liked by people' },
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Every Brihat Jataka ch. 16-21 reading that applies to this chart. */
export function bjReadings(data: ChartInput | null | undefined): Reading[] {
  if (!data) return [];
  let c: YogaChart;
  try { c = new YogaChart(data); } catch { return []; }
  const out: Reading[] = [];
  const moon = c.p.Moon;

  // ch. 16
  const nak = Math.floor(moon.longitude / (360 / 27)) % 27;
  out.push({
    id: 'bj-nak', group: 'moon', ref: `16.${NAK_VERSE[nak]}`, title: `Moon in ${NAKSHATRAS[nak]}`, text: NAK_TEXT[nak],
    note: c.isStrong('Moon') ? 'The Moon is strong: the reading applies fully (ch. 16, note).' : 'The Moon is not strong: the reading applies only in part (ch. 16, note).',
  });
  // ch. 17
  out.push({ id: 'bj-moon-sign', group: 'moon', ref: `17.${moon.sign + 1}`, title: `Moon in ${signName(moon.sign)}`, text: MOON_SIGN[moon.sign], note: signStrength(c, 'Moon') });

  // ch. 18
  for (const n of ['Sun', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as Seven[]) {
    const s = c.p[n].sign;
    const text = PLANET_SIGN[n]![s];
    if (text) out.push({ id: `bj-sign-${n.toLowerCase()}`, group: 'signs', ref: SIGN_VERSE[n](s), title: `${n} in ${signName(s)}`, text, note: signStrength(c, n) });
  }

  // ch. 19: the Moon's sign, then her navamsa (and the Sun's)
  const aspecters = (target: Seven) => (SEVEN as readonly Seven[]).filter(n => n !== target && c.aspects(n, target));
  const moonBy = aspecters('Moon');
  for (const n of moonBy) {
    const t = MOON_ASPECT[moon.sign][n];
    if (t) out.push({ id: `bj-asp-${n.toLowerCase()}`, group: 'aspects', ref: MOON_ASPECT_VERSE(moon.sign), title: `Moon in ${signName(moon.sign)} aspected by ${n}`, text: `${cap(t)}.` });
  }
  const navShare = (n: Seven) => {
    const p = c.p[n];
    const kind = p.navamsa === p.sign ? 'vargottama' : (n === 'Moon' ? p.navamsa === 3 : p.navamsa === 4) ? 'own' : 'other';
    return kind === 'vargottama' ? `${n} is vargottama: good results in full, bad ones slight (19.9).`
      : kind === 'own' ? `${n} is in its own navamsa: good and bad results in part (19.9).`
      : `${n} is in another’s navamsa: good results slight, bad ones in full (19.9).`;
  };
  for (const lum of ['Moon', 'Sun'] as Seven[]) {
    const key = navKey(c.p[lum].navamsa);
    const entry = NAV_ASPECT[key];
    for (const n of aspecters(lum)) {
      // For the Sun, the text reads the Moon's aspect where the table says the Sun's (19.8).
      const t = entry.by[lum === 'Sun' && n === 'Moon' ? 'Sun' : n];
      if (!t) continue;
      out.push({
        id: `bj-nav-${lum.toLowerCase()}-${n.toLowerCase()}`, group: 'aspects', ref: lum === 'Sun' ? `${entry.verse}, 19.8` : entry.verse,
        title: `${lum} in ${signName(c.p[lum].navamsa)} navamsa aspected by ${n}`, text: `${cap(t)}.`, note: navShare(lum),
      });
    }
  }

  // ch. 20
  for (const n of SEVEN) {
    const h = c.p[n].house;
    const r = houseText(c, n, h);
    if (r?.text) out.push({ id: `bj-house-${n.toLowerCase()}`, group: 'houses', ref: r.verse, title: `${n} in the ${ordinal(h)} house`, text: r.text, note: dignityShare(c, n) });
  }

  // ch. 21.1-2: counts
  const own = SEVEN.filter(n => c.ownsSign(n, c.p[n].sign));
  if (own.length) out.push({ id: 'bj-count-own', group: 'vargas', ref: '21.1', title: `${own.length} planet${own.length > 1 ? 's' : ''} in own sign`, text: `${cap(COUNT_OWN[own.length])} (${listNames(own)}).` });
  const friend = SEVEN.filter(n => c.dignity(n) === 'friend');
  if (friend.length) out.push({ id: 'bj-count-friend', group: 'vargas', ref: '21.1', title: `${friend.length} planet${friend.length > 1 ? 's' : ''} in a friend’s sign`, text: `${cap(COUNT_FRIEND[friend.length])} (${listNames(friend)}).` });
  for (const n of SEVEN.filter(x => c.isExalted(x))) {
    const friends = (SEVEN as readonly Seven[]).filter(f => f !== n && naturalRelation(n, f) === 1);
    const by = friends.filter(f => c.aspects(f, n));
    const withF = friends.filter(f => c.together(f, n));
    if (by.length) out.push({ id: `bj-exalt-asp-${n.toLowerCase()}`, group: 'vargas', ref: '21.2', title: `${n} exalted, aspected by a friend`, text: `${cap(RULER)} (${listNames(by)} aspect${by.length > 1 ? '' : 's'} it).` });
    if (withF.length) out.push({ id: `bj-exalt-with-${n.toLowerCase()}`, group: 'vargas', ref: '21.2', title: `${n} exalted, with a friend`, text: `Very rich and widely respected (${listNames(withF)} with it).` });
  }
  const bad = SEVEN.filter(n => c.dignity(n) === 'enemy' || c.isDebilitated(n));
  if (bad.length) out.push({ id: 'bj-count-bad', group: 'vargas', ref: '21.2', title: `${bad.length} planet${bad.length > 1 ? 's' : ''} in an enemy’s or debilitation sign`, text: `${cap(COUNT_BAD[bad.length])} (${listNames(bad)}).` });

  // 21.4-5: horas
  const solarHora = (n: Graha) => (c.p[n].sign % 2 === 0) === (c.p[n].deg < 15);
  const mal = c.malefics(SEVEN), ben = c.benefics(SEVEN);
  if (mal.length && mal.every(solarHora)) {
    const allOdd = mal.every(n => c.p[n].sign % 2 === 0);
    out.push({ id: 'bj-hora-malefic', group: 'vargas', ref: '21.4-5', title: 'Malefics in the Sun’s hora', text: 'Famous, powerful, wealthy and bright; does important work.', note: allOdd ? `All in odd signs (${listNames(mal)}): in full.` : `Not all in odd signs (${listNames(mal)}): in moderate measure.` });
  }
  if (ben.length && ben.every(n => !solarHora(n))) {
    const allEven = ben.every(n => c.p[n].sign % 2 === 1);
    out.push({ id: 'bj-hora-benefic', group: 'vargas', ref: '21.4-5', title: 'Benefics in the Moon’s hora', text: 'Gentle, bright, comfortable, intelligent and sweet-spoken; liked by all.', note: allEven ? `All in even signs (${listNames(ben)}): in full.` : `Not all in even signs (${listNames(ben)}): in moderate measure.` });
  }

  // 21.6: the Moon's drekkana
  const dIdx = Math.floor(moon.deg / 10);
  const dLord = SIGN_LORD[drekkanaOf(moon.longitude)];
  const rel = dLord === 'Moon' ? 1 : naturalRelation('Moon', dLord);
  out.push({
    id: 'bj-moon-drekkana', group: 'vargas', ref: '21.6', title: `Moon in the ${ordinal(dIdx + 1)} drekkana of ${signName(moon.sign)} (lord ${dLord})`,
    text: rel > 0 ? `Very handsome and of known virtues (${dLord === 'Moon' ? 'her own drekkana' : 'a friend’s drekkana'}).` : rel === 0 ? 'Good looks and virtues in moderate measure (a neutral’s drekkana).' : 'The good results fail (an enemy’s drekkana).',
  });
  const key = `${moon.sign}-${dIdx}`;
  if (VYALA.has(key)) out.push({ id: 'bj-moon-vyala', group: 'vargas', ref: '21.6', title: 'Moon in a serpent (vyala) drekkana', text: 'The text warns of a harsh character.' });
  if (AYUDHA.has(key)) out.push({ id: 'bj-moon-ayudha', group: 'vargas', ref: '21.6', title: 'Moon in a weapon (ayudha) drekkana', text: 'The text warns of a cruel streak.' });
  if (PAKSHI.has(key)) out.push({ id: 'bj-moon-pakshi', group: 'vargas', ref: '21.6', title: 'Moon in a bird (pakshi) drekkana', text: 'Fond of roaming.' });

  // 21.7: the rising navamsa
  const ln = c.lagnaNavamsa;
  const vargottama = ln === c.lagnaSign;
  if (RISING_NAV[ln]) {
    out.push({
      id: 'bj-rising-navamsa', group: 'vargas', ref: '21.7', title: `${signName(ln)} navamsa rising${vargottama ? ' (vargottama)' : ''}`,
      text: vargottama ? `${cap(RISING_NAV[ln])}, and foremost among such people.` : `${cap(RISING_NAV[ln])}.`,
    });
  }

  // 21.8-10: trimsamsa
  for (const n of ['Mars', 'Saturn', 'Jupiter', 'Mercury', 'Venus'] as TrimLord[]) {
    if (trimsamsaLord(c.p[n].sign, c.p[n].deg) === n) out.push({ id: `bj-trim-${n.toLowerCase()}`, group: 'vargas', ref: OWN_TRIM[n].verse, title: `${n} in its own trimsamsa`, text: `${cap(OWN_TRIM[n].text)}.` });
  }
  for (const lum of ['Sun', 'Moon'] as const) {
    const lord = trimsamsaLord(c.p[lum].sign, c.p[lum].deg);
    out.push({ id: `bj-trim-${lum.toLowerCase()}`, group: 'vargas', ref: '21.10', title: `${lum} in ${lord}’s trimsamsa`, text: `${cap(LUMINARY_TRIM[lord][lum])}.` });
  }

  return out;
}
