// Bhrigu Sutras: the result of each planet in each house, with the variations the
// sutras give (dignity, company, aspect). Paraphrased and softened from the English
// translation with commentary on archive.org (identifier "BhriguSutras"); sutra numbers
// are that edition's. Rahu and Ketu share one set of sutras, as in the text.

export type Cond =
  | 'exalted' | 'own' | 'ownOrExalted' | 'debilitated'
  | 'withMalefic' | 'withBenefic' | 'aspectedByBenefic' | 'aspectedByMalefic'
  | 'maleficInfluence' | 'beneficInfluence' | 'inMaleficSign'
  | 'waxing' | 'waning' | 'lordStrong' | 'lordWeak' | 'twoBenefics'
  | `with:${string}` | `aspectedBy:${string}` | `sign:${string}`;

export interface SutraVariant { when: Cond[]; text: string }
export interface SutraEntry { planet: string; house: number; ref: string; text: string; variants?: SutraVariant[] }

const E = (planet: string, house: number, ref: string, text: string, variants: SutraVariant[] = []): SutraEntry => ({ planet, house, ref, text, variants });
const V = (when: Cond | Cond[], text: string): SutraVariant => ({ when: Array.isArray(when) ? when : [when], text });

export const BHRIGU_SUTRAS: SutraEntry[] = [
  // ── Sun (ch. II) ─────────────────────────────────────────────────────────
  E('Sun', 1, '1-21', 'Good health with a bilious constitution and some eye trouble; wise, intelligent, of few words and good conduct, and likely to live away from the birthplace.', [
    V('exalted', 'Exalted in Aries: name and fame; with benefic aspect, great learning.'),
    V('debilitated', 'Debilitated in Libra: dignified but short of learning and power, unless Jupiter or Venus aspect the Sun.'),
  ]),
  E('Sun', 2, '22-32', 'Trouble with the mouth, and a loss through the authorities around the 25th year.', [
    V('ownOrExalted', 'In Aries or Leo the loss through the authorities does not come.'),
    V('withMalefic', 'With a malefic: eye trouble, poor health and little learning.'),
    V('aspectedByBenefic', 'Aspected by benefics: protected from these and wealthy.'),
    V('with:Mercury', 'With Mercury: hesitant speech.'),
  ]),
  E('Sun', 3, '33-42', 'Few or no younger brothers; bodily troubles in the 4th, 5th, 8th and 12th years; brave and well regarded.', [
    V('withMalefic', 'With a malefic: harsh deeds, but a bold fighter.'),
    V('withBenefic', 'With a benefic: the brothers prosper.'),
    V('lordStrong', 'The 3rd lord strong: long-lived brothers.'),
  ]),
  E('Sun', 4, '43-50', 'Proud and at odds with the public early on; settled, respected and successful from the 32nd year, though money stays modest.', [
    V('lordStrong', 'The 4th lord strong: fine vehicles.'),
    V('lordWeak', 'The 4th lord weak or afflicted: modest vehicles and living in others\' houses.'),
  ]),
  E('Sun', 5, '51-58', 'Wise and brilliant but with few children; a hard time for the father around the 7th year; devoted to the Sun.', [
    V('lordStrong', 'The 5th lord strong: the children are spared.'),
    V(['with:Rahu'], 'With Rahu: trouble over children, eased if a benefic aspects.'),
    V(['with:Ketu'], 'With Ketu: trouble over children, eased if a benefic aspects.'),
    V(['with:Mars'], 'With Mars: trouble over children from opponents, eased if a benefic aspects.'),
  ]),
  E('Sun', 6, '59-68', 'Many opponents but well off; eye trouble around the 20th year unless a benefic aspects; a good name with some mental strain.', [
    V('aspectedByBenefic', 'A benefic aspect protects the eyes.'),
    V('lordWeak', 'The 6th lord weak: opponents are overcome.'),
  ]),
  E('Sun', 7, '69-74', 'Late marriage, a restless mind and an uneasy relationship with the spouse; a long journey around the 25th year.', [
    V('own', 'In Leo: one steady marriage.'),
    V('maleficInfluence', 'Afflicted by malefics: more than one relationship.'),
  ]),
  E('Sun', 8, '75-82', 'Few children, eye trouble and modest wealth, with chronic ailments, yet known in the world; an injury risk around the 10th year unless a benefic aspects.', [
    V('ownOrExalted', 'In Aries or Leo: long life.'),
    V('lordStrong', 'The 8th lord with strong planets: land of one\'s choice.'),
  ]),
  E('Sun', 9, '83-87', 'Religious and devoted, but not very fortunate and at odds with the father.', [
    V('ownOrExalted', 'In Aries or Leo: blessed with spouse and children, wealthy, and the father long-lived.'),
    V('maleficInfluence', 'Afflicted: hard on the father\'s longevity.'),
    V('beneficInfluence', 'With benefic influence: the father lives long.'),
  ]),
  E('Sun', 10, '88-95', 'Distinction in studies by the 18th year, fame and a capacity to learn well.', [
    V('ownOrExalted', 'In Aries or Leo: power and fame through merit; builds public works.'),
    V('maleficInfluence', 'Afflicted: obstacles in career and lapses in conduct.'),
  ]),
  E('Sun', 11, '96-102', 'Good income, vehicles around the 25th year, and wealth grown through tact.', [
    V('withMalefic', 'With a malefic: heavy spending.'),
    V('ownOrExalted', 'In Aries or Leo: great wealth.'),
  ]),
  E('Sun', 12, '103-110', 'Money spent on poor causes, losses and life away from the birthplace; a health episode around the 36th year.', [
    V('withBenefic', 'With strong benefics: divine grace and comforts.'),
    V('withMalefic', 'With malefics: wasteful spending and few comforts.'),
  ]),

  // ── Moon (ch. III) ───────────────────────────────────────────────────────
  E('Moon', 1, '1-8', 'Good looks with an unsteady mind; happy near water; much travel around the 15th year.', [
    V('sign:Aries,Taurus,Cancer', 'In Aries, Taurus or Cancer: learned, wealthy, happy and soft-spoken.'),
    V('aspectedByBenefic', 'Aspected by benefics: strong, wise, healthy and wealthy.'),
  ]),
  E('Moon', 2, '9-14', 'Handsome, wealthy and easily content; a distinguished appointment around the 18th year.', [
    V('withMalefic', 'With a malefic: little education.'),
    V('withBenefic', 'With benefics: highly educated and wealthy.'),
    V('waxing', 'A full Moon: very wealthy and learned.'),
  ]),
  E('Moon', 3, '15-18', 'Several siblings, intelligence and some rheumatic trouble; a fine or loss through the authorities around the 24th year.'),
  E('Moon', 4, '19-24', 'High status, vehicles and prosperity, but the mother\'s health is delicate.', [
    V(['waxing'], 'A strong (waxing) Moon: the mother lives long and comforts come.'),
    V(['waning'], 'A weak (waning) Moon: fewer comforts and worry for the mother.'),
    V('lordStrong', 'The 4th lord exalted: many vehicles.'),
  ]),
  E('Moon', 5, '25-32', 'Devout and hard-working, with a good-looking but quick-tempered spouse; more daughters than sons.', [
    V('beneficInfluence', 'With benefic influence: does good to others.'),
    V('waxing', 'A full Moon: generous, powerful and blessed by the learned.'),
  ]),
  E('Moon', 6, '33-40', 'Health and money are under strain.', [
    V('withMalefic', 'With a malefic: poor health and missteps.'),
    V(['with:Rahu'], 'With Rahu: opponents, quarrels and stomach trouble; care near water.'),
    V(['with:Ketu'], 'With Ketu: opponents, quarrels and stomach trouble; care near water.'),
    V('withBenefic', 'With a benefic: a strong constitution.'),
  ]),
  E('Moon', 7, '41-46', 'Soft-spoken, marriage around the 32nd year and favour from the authorities.', [
    V('waning', 'A waning Moon: strain in marriage.'),
    V('waxing', 'A full or strong Moon: one devoted marriage and comforts.'),
  ]),
  E('Moon', 8, '—', 'Few comforts from vehicles, care needed near water, and distance from relatives on account of the spouse.', [
    V('ownOrExalted', 'In Cancer or Taurus: long life.'),
  ]),
  E('Moon', 9, '47-53', 'Learned and charitable, builds for others, and the children prosper.', [
    V('waxing', 'A full Moon: very fortunate, and the father lives long.'),
    V('maleficInfluence', 'Afflicted: less fortune and early worry over the parents.'),
  ]),
  E('Moon', 10, '54-60', 'High learning, brilliance, good deeds, fame and kindness.', [
    V('lordStrong', 'The 10th lord strong: very virtuous.'),
    V('maleficInfluence', 'Afflicted: scandal around the 27th year and obstacles.'),
  ]),
  E('Moon', 11, '61-69', 'Learned and helpful, with sons, and wealth that comes without much effort.', [
    V('lordStrong', 'The 11th lord strong: gains.'),
    V(['with:Venus'], 'With Venus: vehicles, land and good fortune.'),
  ]),
  E('Moon', 12, '70-71', 'Wasteful spending, quick temper and money from doubtful sources.', [
    V('withBenefic', 'With a benefic: learned, kind and with good friends.'),
  ]),

  // ── Mars (ch. IV) ────────────────────────────────────────────────────────
  E('Mars', 1, '1-9', 'A strong, bold, quick-tempered person with scars or marks on the body, and some unusual ailments.', [
    V('ownOrExalted', 'In Aries, Scorpio or Capricorn: healthy, long-lived and honoured by the authorities.'),
    V('withMalefic', 'With a malefic: weaker health and few children.'),
  ]),
  E('Mars', 2, '10-15', 'Gains wealth though education suffers.', [
    V('ownOrExalted', 'In Aries, Scorpio or Capricorn: well educated with good eyesight.'),
    V('maleficInfluence', 'Afflicted: eye trouble.'),
  ]),
  E('Mars', 3, '16-25', 'Few younger siblings and friction with them, but gains and courage.', [
    V('aspectedByBenefic', 'A benefic aspect softens the strain at home.'),
    V('ownOrExalted', 'In Aries, Scorpio or Capricorn: long-lived siblings; patient and brave.'),
    V('maleficInfluence', 'Afflicted: loss of siblings.'),
  ]),
  E('Mars', 4, '26-33', 'Domestic disturbance, the mother\'s health delicate, and little property of one\'s own; life away from home.', [
    V('ownOrExalted', 'In Aries, Scorpio or Capricorn with good company: vehicles, land and a long-lived mother.'),
    V(['with:Mercury'], 'With Mercury: living in another\'s house.'),
  ]),
  E('Mars', 5, '34-45', 'Few children, money strain and friction with the authorities; shrewd.', [
    V('ownOrExalted', 'In Aries, Scorpio or Capricorn: several children and high office, with some opponents.'),
    V('maleficInfluence', 'Afflicted: trouble over children.'),
  ]),
  E('Mars', 6, '46-53', 'Famous and successful, overcomes opponents; children, marriage and vehicles around the 27th year.', [
    V('maleficInfluence', 'Afflicted: the same, with aches and pains.'),
    V('sign:Gemini,Virgo', 'In Gemini or Virgo: a skin complaint, eased by benefic aspect.'),
  ]),
  E('Mars', 7, '54-65', 'Health suffers and marriage is under strain; the text warns of separation from the spouse in most variations.', [
    V('withBenefic', 'With a benefic the strain is softer but still present.'),
  ]),
  E('Mars', 8, '66-71', 'Eye and urinary trouble, few children and an early loss of the father, yet a happy married life.', [
    V('withBenefic', 'With a benefic: good health and long life.'),
    V('lordStrong', 'The 8th lord strong: full longevity.'),
  ]),
  E('Mars', 9, '72-74', 'An early loss of the father and limited fortune.'),
  E('Mars', 10, '75-85', 'Acclaimed by people, fortunate and prosperous, earning from the 18th year.', [
    V('beneficInfluence', 'With benefic influence: success and respect.'),
    V('maleficInfluence', 'Afflicted: obstacles in career.'),
    V('lordStrong', 'The 10th lord strong: long-lived siblings.'),
  ]),
  E('Mars', 11, '86-89', 'Prosperity through dexterity and many activities.', [
    V('twoBenefics', 'With two benefics: high authority, and the siblings prosper.'),
  ]),
  E('Mars', 12, '90-91', 'Money is short, with rheumatic and bilious complaints.', [
    V('withMalefic', 'With a malefic: false pride.'),
  ]),

  // ── Mercury (ch. V) ──────────────────────────────────────────────────────
  E('Mercury', 1, '1-17', 'Educated, soft-spoken, kind and fond of travel; early marriage; pilgrimage and gains around the 27th year.', [
    V('maleficInfluence', 'Afflicted: skin and bilious trouble.'),
    V('beneficInfluence', 'With benefic influence: radiant health.'),
  ]),
  E('Mercury', 2, '18-24', 'Talkative, learned, content and wealthy, with several children; distinction in studies around the 15th year.', [
    V(['debilitated'], 'Debilitated in Pisces: education suffers.'),
    V('withMalefic', 'With a malefic: education suffers.'),
    V(['with:Jupiter'], 'With Jupiter: a gift for mathematics.'),
  ]),
  E('Mercury', 3, '25-31', 'Several siblings, happiness, land and a son around the 15th year; wealth and good character.', [
    V('lordStrong', 'The 3rd lord strong: long life and long-lived siblings.'),
    V('lordWeak', 'The 3rd lord weak: the siblings struggle.'),
  ]),
  E('Mercury', 4, '32-37', 'Patient, learned and happy, with parental affection; vehicles and wealth around the 16th year.', [
    V(['with:Saturn'], 'With Saturn: fewer comforts and strained relations.'),
    V(['with:Rahu'], 'With Rahu: fewer comforts and strained relations.'),
    V(['with:Ketu'], 'With Ketu: fewer comforts and strained relations.'),
  ]),
  E('Mercury', 5, '38-40', 'Highly intelligent, soft-spoken and wise, with happiness from the mother but difficulty over children.', [
    V('lordWeak', 'The 5th lord weak: children may come by adoption.'),
  ]),
  E('Mercury', 6, '41-47', 'Favoured by the authorities, a writer, argumentative; studies meet obstacles; great favour around the 30th year.', [
    V('sign:Aries,Scorpio', 'In a sign of Mars: a skin complaint.'),
  ]),
  E('Mercury', 7, '48-56', 'Wide reputation, religious and broad-minded, with happiness from the mother and respect from the authorities.', [
    V('beneficInfluence', 'With benefics: a good spouse and comforts.'),
    V('lordWeak', 'The 7th lord weak or afflicted: strain on the marriage.'),
  ]),
  E('Mercury', 8, '57-63', 'A good span of life and much land; honour and fame around the 25th year.', [
    V('lordStrong', 'The 8th lord strong: a full span of life.'),
  ]),
  E('Mercury', 9, '64-66', 'Many children, learned in scripture, fond of music, patient, wealthy and fortunate, and the father lives long.'),
  E('Mercury', 10, '67-70', 'Success through virtuous work, patience and reputation; a thinker; eye trouble around the 28th year.', [
    V('ownOrExalted', 'In Gemini or Virgo: many religious rites.'),
    V(['with:Jupiter'], 'With Jupiter: many religious rites.'),
    V('maleficInfluence', 'Afflicted: poor judgement and conduct.'),
  ]),
  E('Mercury', 11, '71-75', 'Many auspicious ceremonies and income from many sources; children and wealth after 21.', [
    V('ownOrExalted', 'In Gemini or Virgo: wealth through good deeds.'),
    V('maleficInfluence', 'Afflicted: losses.'),
  ]),
  E('Mercury', 12, '76-81', 'Learned and generous.', [
    V('withMalefic', 'With malefics: an unsteady mind.'),
    V('withBenefic', 'With benefics: spending on charity.'),
  ]),

  // ── Jupiter (ch. VI) ─────────────────────────────────────────────────────
  E('Jupiter', 1, '1-6', 'Learned and a good speaker.', [
    V('own', 'In Sagittarius or Pisces: learned, happy, long-lived, with good children.'),
    V('exalted', 'Exalted in Cancer: all of that in full, with a great rise around the 16th year.'),
    V('debilitated', 'Debilitated in Capricorn: restlessness, missteps and a medium span.'),
  ]),
  E('Jupiter', 2, '7-12', 'Rich and intelligent, and what is said comes true; gains around the 16th year.', [
    V('ownOrExalted', 'In Sagittarius, Pisces or Cancer: very prosperous.'),
    V('withMalefic', 'With a malefic: studies meet obstacles and speech turns careless.'),
  ]),
  E('Jupiter', 3, '13-18', 'Thrifty, clever and determined, with several siblings; travel around the 38th year.', [
    V('lordStrong', 'The 3rd lord strong: long-lived siblings.'),
    V('lordWeak', 'The 3rd lord afflicted: loss of siblings and impatience.'),
  ]),
  E('Jupiter', 4, '19-23', 'Happy, wise, of good conduct, with land and plenty.', [
    V('lordStrong', 'The 4th lord strong: much land and a spacious house.'),
    V('maleficInfluence', 'Afflicted: little property and worry over the mother.'),
  ]),
  E('Jupiter', 5, '24-31', 'Highly intelligent and eloquent, with prosperous children; a high post around the 18th year.', [
    V(['with:Rahu'], 'With Rahu: trouble over children unless a benefic aspects.'),
    V(['with:Ketu'], 'With Ketu: trouble over children unless a benefic aspects.'),
  ]),
  E('Jupiter', 6, '32-34', 'Overcomes opponents; the family grows, with grandchildren.', [
    V('withBenefic', 'With a benefic: free from illness.'),
    V('maleficInfluence', 'Afflicted: complaints from cold.'),
  ]),
  E('Jupiter', 7, '35-37', 'Highly educated, with gains and a learned, devoted spouse; respect around the 34th year.', [
    V(['ownOrExalted'], 'In Sagittarius, Pisces or Cancer: one devoted marriage and gain through the spouse.'),
    V('lordWeak', 'The 7th lord weak or afflicted: wandering affections.'),
  ]),
  E('Jupiter', 8, '38-43', 'The text calls this weak for longevity and conduct.', [
    V('ownOrExalted', 'In Sagittarius, Pisces or Cancer: long life, health, learning and a saintly nature.'),
    V('lordStrong', 'The 8th lord well placed: long life.'),
  ]),
  E('Jupiter', 9, '44-45', 'Religious, charitable and wealthy; rites around the 35th year; the father lives long; protects many.'),
  E('Jupiter', 10, '46-49', 'Religious and able, with a wide reputation and public respect.', [
    V('lordStrong', 'The 10th lord strong: great religious works.'),
    V('lordWeak', 'The 10th lord afflicted: obstacles in career and money.'),
  ]),
  E('Jupiter', 11, '50-53', 'Learned and wealthy with many gains; vehicles and fame around the 32nd year.', [
    V(['with:Moon'], 'With the Moon: gains without effort.'),
  ]),
  E('Jupiter', 12, '54-58', 'Money is tight but studies interest; few children; good at mathematics; spends on religion.', [
    V(['withBenefic'], 'With a benefic: a spiritual end.'),
    V(['ownOrExalted'], 'In Sagittarius, Pisces or Cancer: a spiritual end.'),
  ]),

  // ── Venus (ch. VII) ──────────────────────────────────────────────────────
  E('Venus', 1, '1-13', 'Good at mathematics, long-lived, loved by the spouse, fond of beauty and fine things; wealthy and learned.', [
    V('withBenefic', 'With a benefic: radiant looks and many ornaments.'),
    V('own', 'In Taurus or Libra: great name, fame and wealth.'),
    V(['debilitated'], 'Debilitated in Virgo: dishonesty and phlegmatic complaints.'),
  ]),
  E('Venus', 2, '14-19', 'Wealthy, a family, good food, attractive eyes, humble and helpful; a beautiful spouse around the 32nd year.', [
    V('lordWeak', 'The 2nd lord weak: eye trouble.'),
  ]),
  E('Venus', 3, '20-22', 'Thrifty, tolerant and determined, with several siblings whose number later lessens.', [
    V('lordStrong', 'The 3rd lord strong: more siblings.'),
    V('lordWeak', 'The 3rd lord afflicted: loss of siblings.'),
  ]),
  E('Venus', 4, '23-28', 'Handsome, intelligent and happy, with good siblings; vehicles around the 30th year.', [
    V('lordStrong', 'The 4th lord strong: vehicles and gold.'),
    V('lordWeak', 'The 4th lord afflicted: little property and worry over the mother.'),
  ]),
  E('Venus', 5, '29-33', 'Wise, a minister or commander, honoured by the authorities, with a young spouse and children.', [
    V('maleficInfluence', 'Afflicted: dullness and few children.'),
    V('ownOrExalted', 'In Taurus, Libra or Pisces: very wise, with children and vehicles.'),
  ]),
  E('Venus', 6, '34-36', 'Many relatives, opponents overcome; but wasteful spending and some ill health.'),
  E('Venus', 7, '37-44', 'Passionate and wealthy, with vehicles and a family, and a roving eye.', [
    V('maleficInfluence', 'Afflicted: loss of spouse and remarriage.'),
    V('ownOrExalted', 'In Taurus, Libra or Pisces: great wealth through the in-laws.'),
  ]),
  E('Venus', 8, '45-48', 'Happy with a devoted spouse but discontented and sickly; the mother has throat trouble around the 4th year.', [
    V('beneficInfluence', 'With benefic influence: a full span of life.'),
  ]),
  E('Venus', 9, '49-58', 'Religious and devoted, with comforts and children; the father lives long.', [
    V('maleficInfluence', 'Afflicted: early worry over the father and losses.'),
    V('beneficInfluence', 'With benefic influence or in its own or exaltation sign: high prosperity.'),
  ]),
  E('Venus', 10, '59-61', 'Full of glory.', [
    V('maleficInfluence', 'Afflicted: obstacles in undertakings.'),
    V(['with:Mercury', 'with:Jupiter'], 'With Mercury and Jupiter: vehicles, religious rites, wide fame and wealth.'),
  ]),
  E('Venus', 11, '62-64', 'Learned, very wealthy, with land and a kind heart.', [
    V('beneficInfluence', 'With a benefic: vehicles, and gains by fair means.'),
    V('withMalefic', 'With a malefic: gains by doubtful means.'),
  ]),
  E('Venus', 12, '65-68', 'Money is scarce.', [
    V('withBenefic', 'With a benefic: very wealthy, with comforts.'),
    V('withMalefic', 'With a malefic: indulgence.'),
  ]),

  // ── Saturn (ch. VIII) ────────────────────────────────────────────────────
  E('Saturn', 1, '1-7', 'Rheumatic and bilious complaints.', [
    V('exalted', 'Exalted in Libra: authority over a town and prosperity.'),
    V('own', 'In Capricorn or Aquarius: a wealthy father.'),
    V(['aspectedBy:Moon'], 'Aspected by the Moon: hardship, unless Jupiter or Venus also aspect.'),
  ]),
  E('Saturn', 2, '8-9', 'Money is tight, and the text mentions a second marriage.', [
    V('withMalefic', 'With a malefic: little property and eye trouble.'),
  ]),
  E('Saturn', 3, '10-13', 'Few or no younger siblings; earns by unglamorous work.', [
    V('ownOrExalted', 'In Capricorn, Aquarius or Libra: several siblings.'),
  ]),
  E('Saturn', 4, '14-21', 'Worry over the mother.', [
    V('ownOrExalted', 'In its own or exaltation sign: no such harm, and fine vehicles.'),
  ]),
  E('Saturn', 5, '22-26', 'Few children and modest means; daughters more than sons.', [
    V(['aspectedBy:Jupiter'], 'Aspected by Jupiter: daughters come.'),
  ]),
  E('Saturn', 6, '27-31', 'Little learning but opponents overcome; financial and farming prosperity.', [
    V(['with:Mars'], 'With Mars: far travel and moderate high status.'),
  ]),
  E('Saturn', 7, '32-36', 'A slender spouse, physical strain and sorrow in relationships.', [
    V('ownOrExalted', 'In its own or exaltation sign: many relationships.'),
  ]),
  E('Saturn', 8, '37-40', 'A long span (the text says 75 years) but modest means, earning by serving others.', [
    V('ownOrExalted', 'In its own or exaltation sign: a still longer life.'),
  ]),
  E('Saturn', 9, '41-43', 'Restores religious buildings and builds for the public around the 39th year.', [
    V('ownOrExalted', 'In its own or exaltation sign: the father lives long.'),
    V('maleficInfluence', 'Weak or afflicted: worry over the father.'),
  ]),
  E('Saturn', 10, '44-45', 'Thrifty and bilious; a pilgrimage around the 25th year.', [
    V('withMalefic', 'With a malefic: obstacles in career.'),
    V('withBenefic', 'With a benefic: success.'),
  ]),
  E('Saturn', 11, '46-48', 'Very wealthy after obstacles, with land and favour from the authorities.', [
    V('ownOrExalted', 'In its own or exaltation sign: learned, with great prosperity and vehicles.'),
  ]),
  E('Saturn', 12, '49-53', 'Some bodily affliction.', [
    V('withMalefic', 'With a malefic: weak eyesight, waste and poverty.'),
    V('withBenefic', 'With a benefic: happiness and good eyesight.'),
  ]),

  // ── Rahu and Ketu (ch. IX) ──────────────────────────────────────────────
  E('Rahu', 1, '1-4', 'Worry over a pregnancy.', [
    V('sign:Aries,Taurus,Cancer', 'In Aries, Taurus or Cancer: kind-hearted and fond of enjoyment.'),
    V('aspectedByMalefic', 'Aspected by a malefic: marks on the face.'),
  ]),
  E('Rahu', 2, '5-6', 'Money strain, ill health and worry over children.', [V('withMalefic', 'With a malefic: a mark on the lips.')]),
  E('Rahu', 3, '7-8', 'Plenty of produce.', [V('withBenefic', 'With a benefic: a mark on the neck.')]),
  E('Rahu', 4, '9-10', 'Many ornaments; serves others; the text mentions two marriages.', [
    V('withMalefic', 'With a malefic: worry for the mother, unless a benefic joins.'),
  ]),
  E('Rahu', 5, '11-13', 'Difficulty over children, eased by worship; friction with the authorities.'),
  E('Rahu', 6, '14-16', 'Tolerant and very happy.', [V(['with:Moon'], 'With the Moon: money strain and doubtful company.')]),
  E('Rahu', 7, '17-21', 'Strain in marriage; the text speaks of two marriages.', [V('withBenefic', 'With a benefic: one marriage.')]),
  E('Rahu', 8, '22-23', 'Weak health; the text gives a short span, longer with a benefic or a strong 8th lord.'),
  E('Rahu', 9, '24', 'Difficulty over children, dependence on others and little religious inclination.'),
  E('Rahu', 10, '25-28', 'Humble surroundings and doubtful company; interest in poetry.', [V('withBenefic', 'With a benefic: good surroundings.')]),
  E('Rahu', 11, '29-30', 'Children and wealth.'),
  E('Rahu', 12, '31-32', 'Few children and eye trouble.'),
];

export const BHRIGU_SUTRAS_SOURCE = {
  title: 'Bhrigu Sutras',
  edition: 'English translation with commentary (archive.org, "BhriguSutras"), Part II chapters II-IX',
  url: 'https://archive.org/details/BhriguSutras',
};
