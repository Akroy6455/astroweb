// A machine-readable description of how Tara Nirnay builds its scores and
// multipliers, served to AI assistants by the get_timing_method tool so they
// can explain results and design new Timing of Events questions.
// Values are read from DEFAULT_NDS_WEIGHTS so they stay in step with the engine.

import { DEFAULT_NDS_WEIGHTS } from '@/lib/nds_engine';
import { DASHA_LEVELS, RASI_VALUES, REFERENCE_TYPES, TARGETS } from '@/lib/customTiming';
import { SAHAMA_RULE_NAMES } from '@/lib/sahamas';
import { DEFAULT_HOUSE_ACTIVATION_OPTIONS as A } from '@/lib/house_activation';

const w = DEFAULT_NDS_WEIGHTS;
const t = w.timingOptions!;
const SAHAMA_NAMES = SAHAMA_RULE_NAMES;

export function describeTimingMethod() {
  return {
    overview:
      'Each 15-day point gets: score = baseDashaScore x M (or baseDashaScore / M when the dasha score is negative), not clipped: scores can go beyond ±100 when multipliers stack up. ' +
      'M = 1 + the sum of (each enabled transit multiplier - 1) + (timing multiplier - 1). A multiplier above 1 strengthens, below 1 weakens. Monthly results average two points.',

    baseDashaScore: {
      description:
        'Net Dasha Score of the running dasha: each dasha lord is scored from lordship, dignity, mutual placement of MD and AD lords, Arudha Lagna relation, Navamsha, awasthas, the dasha pravesh chart and advanced rules (combustion, Kendradhipati, Badhaka, Navtara...). ' +
        `Shadbala: an MD or AD lord whose Shadbala is below 100% of its required rupas loses ${w.shadbalaPoints} points, above 100% gains ${w.shadbalaPoints} (Rahu and Ketu follow their dispositor). ` +
        'The lords are combined by weight, then expressed as a percentage of the maximum possible.',
      lordWeights: { mahadasha: `${w.mdWeightPercentage}%`, antardasha: `${w.adWeightPercentage}%`, pratyantardasha: `${w.pdWeightPercentage}%` },
    },

    houseActivation: {
      description:
        'Shown with every timing answer (houseActivation) and by get_house_activation. Each house starts from its Bhava Bala in rupas and is multiplied by the triggers of the moment; ' +
        'bonuses add within a group (1 + the sum of (m - 1)) and the groups multiply. share = the house\'s percent of the 12 (8.3% is even); rank 1 = most active. ' +
        'Activation says which houses are in focus, not whether they go well: judge that from the score. The classical texts name the triggers but give no weights, so the weights are Tara Nirnay\'s model.',
      bhavaBala:
        'Raman, Graha and Bhava Balas ch. IX: the Shadbala of the house lord + bhava digbala (by the sign type of the bhava madhya) + bhava drishti (aspects on the madhya; Jupiter and Mercury in full, others a quarter, + benefic / - malefic), ' +
        'plus BPHS ch. 27: +60 for each Jupiter or Mercury in the house, -60 for each Sun, Mars or Saturn, and +15 when the sign rises the way that suits a day or night birth. Madhyas by Sripati (Asc = 1st, MC = 10th).',
      groups: {
        transit: `Jupiter x${A.transitJupiter}, Saturn x${A.transitSaturn}, Rahu/Ketu x${A.transitRahuKetu}, Mars x${A.transitMars} on the house they occupy and the houses they aspect (sign aspects), the bonus scaled by Bhinna Ashtakavarga bindus / 4 in that sign; Jupiter and Saturn both on a house (double transit) x${A.doubleTransit}.`,
        dasha: `Houses ruled by the Mahadasha, Antardasha and Pratyantardasha lords x${A.dashaMD} / x${A.dashaAD} / x${A.dashaPD}; the house each lord sits in x${A.dashaOccupied}. Rahu and Ketu use their dispositor.`,
        yoga: `Natal sambandha of the Mahadasha lord (same sign, mutual aspect, sign exchange): the associate's houses x${A.sambandha}.`,
        sahama: `A slow planet on a sahama activates the house that sahama signifies x${A.sahama} (e.g. Vivaha 7, Karma 10, Artha 2, Putra 5).`,
        nakshatra: `A slow planet transiting a house lord's natal nakshatra x${A.nakshatraTransit}; SBC vedha on it x${A.sbcVedha}.`,
        profection: `Hellenistic annual profection (one house a year from the Ascendant) x${A.profectionYear}; monthly profection within it x${A.profectionMonth}.`,
      },
      questionHouses: 'job 10, 6, 2, 11; wealth 2, 11; marriage 7, 2, 11; goodTime: the most active houses. Custom questions: the houses the helping rules name ("Lord of Nth", house references, sahamas), or the houses passed in.',
      howToRead: 'Prefer windows where the timing score is high and the question\'s houses rank high (share above natalShare means the period lifts them). A high score with the houses quiet, or the houses active with a low score, is a weaker answer.',
    },

    transitMultipliers: [
      {
        key: 'ashtakavargaTransitAvg', inScore: !!w.enableTransitMultiplier,
        formula: 'Average over Sun..Saturn of 0.6 + 0.1 x (Bhinna Ashtakavarga bindus of that planet in the sign it transits). The Moon counts as 1.0. 4 bindus = 1.0, 8 bindus = 1.4, 0 bindus = 0.6.',
      },
      {
        key: 'mdLordAshtakavarga / adLordAshtakavarga', inScore: !!w.enableMdAdTransitMultiplier,
        formula: 'The same 0.6 + 0.1 x bindus for the Mahadasha and Antardasha lords\' transit signs. If the lord is the Moon: 1.2 for a Shukla paksha birth, 0.9 for Krishna paksha. Rahu/Ketu: 1.0.',
      },
      {
        key: 'navtaraTransitAvg', inScore: !!w.enableNavtaraTransit,
        formula: 'Average over all 9 planets of the Navtara weight of the nakshatra each transits, counted from the birth star: Janma 1.0, Sampat 1.3, Vipat 0.8, Kshema 1.2, Pratyari 0.8, Sadhaka 1.3, Vadha 0.7, Mitra 1.2, Parama Mitra 1.4. The Moon counts as 1.0.',
      },
      {
        key: 'mdLordNavtara / adLordNavtara', inScore: !!w.enableNavtaraMdAd,
        formula: 'The Navtara weight for the Mahadasha and Antardasha lords\' transit nakshatras (Moon as lord: 1.2 Shukla / 0.9 Krishna paksha).',
      },
      {
        key: 'lordshipTransitAvg', inScore: !!w.enableLordshipTransit,
        formula:
          'For each of Sun..Saturn, from the Ascendant and from the Moon: a lord of 1/5/9 transiting exalted, own sign or houses 1/5/9 is a benefic trigger; a lord of 6/8/12 transiting exalted or houses 1/5/9 is a malefic trigger; ' +
          'debilitation or houses 6/8/12 swap these. Each planet\'s multiplier is the average of its triggers: ' +
          `malefic from Ascendant ${w.advancedMaleficAsc}, malefic from Moon ${w.advancedMaleficMoon}, benefic from Ascendant ${w.advancedBeneficAsc}, benefic from Moon ${w.advancedBeneficMoon} (1.0 if none). Then averaged over the 7 planets.`,
      },
      {
        key: 'lordshipMdAd', inScore: !!w.enableLordshipMdAdTransit,
        formula: 'The same lordship triggers for the Mahadasha and Antardasha lords only.',
      },
    ],

    builtInQuestions: {
      combination: 'Timing multiplier = (1 + sum of dasha-rule bonuses) x max(0.1, 1 + sum of transit-rule bonuses), where a bonus is (multiplier - 1). Transit rules count once per transiting planet that meets them. Good time uses 1 + the sum of all its bonuses.',
      sbcNakshatras: 'SBC (Sarvatobhadra Chakra, 28 nakshatras incl. Abhijit) counted from the birth star: Janma 1, Sampat 2, Naidhana 7, Karma 10, Aadhana 19, Vainasika 23, Abhisheka 28. Vedha and Latta follow the Sarvatobhadra Chakra.',
      job: [
        { rule: 'MD, AD or PD lord is the lord of the 6th or 10th house', multiplier: t.job.lord6_10_multiplier },
        { rule: 'MD, AD or PD lord is the lord of the 2nd, 7th or 11th house', multiplier: t.job.lord2_7_11_multiplier },
        { rule: 'A planet transits the Karma nakshatra (10th from the birth star)', multiplier: t.job.karmaNakshatra_multiplier },
        { rule: '...and that planet is the Amatyakaraka (extra)', multiplier: t.job.amk_karma_multiplier },
        { rule: 'A planet\'s Latta falls on the Karma nakshatra', multiplier: t.job.latta_multiplier },
        { rule: 'A benefic / malefic casts Vedha on the Karma nakshatra', multiplier: `${t.job.vedha_benefic_multiplier} / ${t.job.vedha_malefic_multiplier}` },
        { rule: 'The 6th or 10th lord transits its own or exaltation sign', multiplier: t.job.exalted_own_multiplier },
        { rule: 'Jupiter, Saturn, Rahu or Ketu transits the sign of the Karma Sahama', multiplier: t.job.sahama_multiplier },
      ],
      wealth: [
        { rule: 'MD, AD or PD lord is the lord of the 2nd or 11th house', multiplier: t.wealth!.lord2_11_multiplier },
        { rule: 'MD, AD or PD lord is the lord of the 9th, 4th or 5th house', multiplier: t.wealth!.lord9_4_5_multiplier },
        { rule: 'A planet transits the Sampat (2nd) or Aadhana (19th) nakshatra', multiplier: t.wealth!.nakshatra_2_19_multiplier },
        { rule: 'A planet\'s Latta falls on the Aadhana nakshatra', multiplier: t.wealth!.latta_aadhana_multiplier },
        { rule: 'A benefic / malefic casts Vedha on the Aadhana nakshatra', multiplier: `${t.wealth!.vedha_aadhana_benefic_multiplier} / ${t.wealth!.vedha_aadhana_malefic_multiplier}` },
        { rule: 'The 2nd or 11th lord transits its own or exaltation sign', multiplier: t.wealth!.exalted_own_2_11_multiplier },
        { rule: 'Jupiter, Saturn, Rahu or Ketu transits the sign of the Artha or Labha Sahama', multiplier: t.wealth!.sahama_artha_labha_multiplier },
      ],
      goodTime: [
        { rule: 'A planet transits the Karma / Aadhana / Abhisheka nakshatra', multiplier: `${t.goodTime!.transit_karma_multiplier} / ${t.goodTime!.transit_aadhana_multiplier} / ${t.goodTime!.transit_abhisheka_multiplier}` },
        { rule: 'A planet transits the Naidhana / Vainasika nakshatra', multiplier: `${t.goodTime!.transit_naidhana_multiplier} / ${t.goodTime!.transit_vainasika_multiplier}` },
        { rule: 'Latta on Karma / Aadhana / Abhisheka', multiplier: `${t.goodTime!.latta_karma_multiplier} / ${t.goodTime!.latta_aadhana_multiplier} / ${t.goodTime!.latta_abhisheka_multiplier}` },
        { rule: 'Latta on Naidhana / Vainasika', multiplier: `${t.goodTime!.latta_naidhana_multiplier} / ${t.goodTime!.latta_vainasika_multiplier}` },
        { rule: 'A benefic / malefic casts Vedha on any of these five nakshatras', multiplier: `${t.goodTime!.vedha_benefic_multiplier} / ${t.goodTime!.vedha_malefic_multiplier}` },
      ],
      marriage: [
        { rule: 'MD, AD or PD lord is the lord of the 7th house or Venus', multiplier: t.marriage!.lord7_venus_multiplier },
        { rule: 'MD, AD or PD lord occupies the natal 7th house or is the Darakaraka (DK)', multiplier: t.marriage!.occupant7_dk_multiplier },
        { rule: 'MD, AD or PD lord is the lord of the 2nd, 5th or 11th house', multiplier: t.marriage!.lord2_5_11_multiplier },
        { rule: 'Transiting Jupiter occupies or aspects the 7th house', multiplier: t.marriage!.jupiter_7th_multiplier },
        { rule: 'Transiting Jupiter occupies or aspects the sign of the natal 7th lord', multiplier: t.marriage!.jupiter_7th_lord_multiplier },
        { rule: 'Double transit: Jupiter and Saturn both occupy or aspect the 7th house, or both the 7th lord\'s sign', multiplier: t.marriage!.double_transit_multiplier },
        { rule: 'Transiting Venus is in the 7th house or in the sign of the Vivaha Sahama', multiplier: t.marriage!.venus_vivaha_multiplier },
        { rule: 'Transiting Mars is in the 7th house', multiplier: t.marriage!.mars_7th_multiplier },
      ],
    },

    customQuestions: {
      purpose: 'For any other "when" question (travel abroad, property, children, education, health...), design rules in this format and call get_timing_of_custom_question. It is the same format as the Custom Question Builder on taranirnay.com.',
      combination: 'Same as the built-in questions: (1 + sum of dasha-rule bonuses) x max(0.1, 1 + sum of transit-rule bonuses), bonus = multiplier - 1. Each transit rule counts once per transiting planet that matches.',
      alternatives: 'A target or Rasi value can list alternatives with "or", e.g. target "Lord of 6th or Lord of 10th", Rasi value "Own or Exalted". The rule then counts once if any alternative matches (for transit rules: once per matching planet). This is how the built-in questions group lords; separate rules would count each one.',
      dashaRule: {
        fields: { target: 'see targets', level: DASHA_LEVELS.filter((l) => l !== 'SD' && l !== 'PrD'), multiplier: 'number > 0' },
        levels: 'MD, AD, PD: that lord; Both: MD or AD; Any: MD, AD or PD (like the built-in questions). SD and PrD are not available in the monthly series.',
      },
      transitRule: {
        fields: { target: 'see targets', relation: 'see referenceTypes', referenceType: REFERENCE_TYPES, referenceValue: 'see referenceTypes', multiplier: 'number > 0' },
        referenceTypes: {
          'House in ascendant chart': { relations: ['Occupying', 'House aspect'], value: 'house number 1-12 from the Lagna (whole sign). House aspect uses Parashari drishti: all planets 7th; Mars also 4th/8th; Jupiter, Rahu, Ketu 5th/9th; Saturn 3rd/10th.' },
          'House in moon chart': { relations: ['Occupying', 'House aspect'], value: 'house number 1-12 from the natal Moon sign' },
          'Nakshatra (SBC 28)': { relations: ['Occupying', 'Vedha', 'Latta'], value: 'number 1-28 counted from the birth star (Janma = 1, Karma = 10, Aadhana = 19)' },
          'Nakshatra (27)': { relations: ['Occupying', 'Vedha', 'Latta'], value: 'number 1-27 counted from the birth star (Janma = 1)' },
          Rasi: { relations: ['Occupying'], value: RASI_VALUES },
          Sahama: { relations: ['Occupying', 'Vedha', 'Latta'], value: SAHAMA_NAMES, note: 'Occupying = transiting the Sahama\'s sign; Vedha/Latta = to the Sahama\'s SBC nakshatra.' },
        },
      },
      targets: {
        list: TARGETS,
        notes: 'Planets; "Lord of Nth" (from Lagna) or "Lord of Nth from Moon"; Chara karakas AK..DK (7-karaka scheme by degrees); "MD Lord"/"AD Lord"/"PD Lord" (the running lords at each point); "Benefic planets only" (Jupiter, Venus, Mercury, Moon); "Malefic planets only" (Sun, Mars, Saturn, Rahu, Ketu); "D9 Lagna Lord", "D10 Lagna Occupier" etc. for divisional charts (D2_US is not available).',
      },
      builtInJobAsCustomRules: {
        note: 'The built-in job question written in this format; it gives the same results as get_timing_of_events with question=job. Use it as a model.',
        dashaRules: [
          { level: 'Any', target: 'Lord of 6th or Lord of 10th', multiplier: t.job.lord6_10_multiplier },
          { level: 'Any', target: 'Lord of 2nd or Lord of 7th or Lord of 11th', multiplier: t.job.lord2_7_11_multiplier },
        ],
        transitRules: [
          { target: 'Benefic planets only or Malefic planets only', relation: 'Occupying', referenceType: 'Nakshatra (SBC 28)', referenceValue: 10, multiplier: t.job.karmaNakshatra_multiplier },
          { target: 'AmK', relation: 'Occupying', referenceType: 'Nakshatra (SBC 28)', referenceValue: 10, multiplier: t.job.amk_karma_multiplier },
          { target: 'Benefic planets only or Malefic planets only', relation: 'Latta', referenceType: 'Nakshatra (SBC 28)', referenceValue: 10, multiplier: t.job.latta_multiplier },
          { target: 'Benefic planets only', relation: 'Vedha', referenceType: 'Nakshatra (SBC 28)', referenceValue: 10, multiplier: t.job.vedha_benefic_multiplier },
          { target: 'Malefic planets only', relation: 'Vedha', referenceType: 'Nakshatra (SBC 28)', referenceValue: 10, multiplier: t.job.vedha_malefic_multiplier },
          { target: 'Lord of 6th or Lord of 10th', relation: 'Occupying', referenceType: 'Rasi', referenceValue: 'Own or Exalted', multiplier: t.job.exalted_own_multiplier },
          { target: 'Jupiter or Saturn or Rahu or Ketu', relation: 'Occupying', referenceType: 'Sahama', referenceValue: 'Karma', multiplier: t.job.sahama_multiplier },
        ],
      },
      designGuide: {
        note: 'How to design a question. These are the classical significations (bhava and karaka) as a starting point, not built-in Tara Nirnay methods: choose and weigh the rules yourself, keep them few (about 5-12), and tell the person which rules you used.',
        steps: [
          'Dasha rules first: the lord of the main house (about 1.4-1.5), the lords of the supporting houses (about 1.2-1.3, joined with "or" so they count once), and the natural and chara karakas (about 1.2-1.3). Level "Any" checks MD, AD and PD, as the built-in questions do.',
          'Transit rules: Jupiter (and Saturn, for the classical double transit) occupying or aspecting the main house, from the lagna and from the Moon; the house lord in Own or Exalted signs; slow planets occupying the matching sahama, or making vedha or latta to it.',
          'SBC: benefic vedha to the birth star (sbc 1), the Karma nakshatra (10) or the Aadhana nakshatra (19) supports; malefic vedha weakens. The built-in job question shows the pattern.',
          'Afflictions: use multipliers below 1 (about 0.8-0.9), e.g. Saturn, Rahu or Ketu occupying the main house, or malefic vedha to the sahama.',
          'Check the result\'s warnings, and that the best windows fall in dashas connected to the question. If every month is near 1, the rules are too weak or never match.',
        ],
        areas: [
          { question: 'Children (conception, birth)', houses: '5th (main), 9th (the 5th from the 5th), and the 5th from the Moon', karakas: 'Jupiter (putra karaka), PK (chara putra karaka)', sahamas: 'Putra', divisional: 'D7 Lagna Lord' },
          { question: 'Education, passing an exam', houses: '4th (schooling), 5th (intelligence, exams), 9th (higher learning), 2nd (learning); for competitive exams also 6th (defeating rivals) and 11th (success)', karakas: 'Mercury, Jupiter', sahamas: 'Vidya; Karyasiddhi for success in an undertaking', divisional: 'D24 Lagna Lord' },
          { question: 'Moving or settling abroad', houses: '12th (main), 9th (long journeys), 3rd (short journeys), 7th', karakas: 'Rahu, Moon', sahamas: 'Paradesha, Jalapatana', divisional: '' },
          { question: 'Property, house or land', houses: '4th (main), 2nd and 11th (the means)', karakas: 'Mars (land), Venus (comforts), Moon', sahamas: '', divisional: 'D4 Lagna Lord' },
          { question: 'Vehicle', houses: '4th (main), 11th', karakas: 'Venus', sahamas: '', divisional: 'D16 Lagna Lord' },
          { question: 'Business, trade', houses: '7th (partners, trade), 10th, 11th (gains), 2nd', karakas: 'Mercury', sahamas: 'Vyapar, Vyapara, Labha', divisional: 'D10 Lagna Lord' },
          { question: 'Fame, recognition, promotion', houses: '10th (main), 11th, 1st', karakas: 'Sun, AmK', sahamas: 'Yashas, Rajya, Gaurava', divisional: 'D10 Lagna Lord' },
          { question: 'Winning a dispute or competition', houses: '6th (main), 11th, 3rd (courage)', karakas: 'Mars, Sun', sahamas: 'Shatru (malefics there weaken the opponent: use carefully), Karyasiddhi', divisional: '' },
          { question: 'Spiritual progress, pilgrimage', houses: '9th, 12th, 5th', karakas: 'Jupiter, Ketu', sahamas: 'Punya, Shraddha', divisional: 'D20 Lagna Lord' },
        ],
        avoid: 'Don\'t design questions that time death, serious illness, accidents or disasters, and don\'t present results as medical, legal or financial advice.',
      },
      examExample: {
        note: 'An illustration, not an established Tara Nirnay method: a competitive exam.',
        question: {
          name: 'Passing a competitive exam',
          dashaRules: [
            { level: 'Any', target: 'Lord of 5th', multiplier: 1.4 },
            { level: 'Any', target: 'Lord of 4th or Lord of 9th', multiplier: 1.25 },
            { level: 'Any', target: 'Lord of 6th or Lord of 11th', multiplier: 1.25 },
            { level: 'Any', target: 'Mercury or Jupiter', multiplier: 1.2 },
          ],
          transitRules: [
            { target: 'Jupiter', relation: 'Occupying', referenceType: 'House in ascendant chart', referenceValue: 5, multiplier: 1.3 },
            { target: 'Jupiter', relation: 'House aspect', referenceType: 'House in ascendant chart', referenceValue: 5, multiplier: 1.2 },
            { target: 'Jupiter or Mercury', relation: 'Occupying', referenceType: 'Sahama', referenceValue: 'Vidya', multiplier: 1.2 },
            { target: 'Benefic planets only', relation: 'Vedha', referenceType: 'Sahama', referenceValue: 'Vidya', multiplier: 1.15 },
            { target: 'Malefic planets only', relation: 'Vedha', referenceType: 'Sahama', referenceValue: 'Vidya', multiplier: 0.9 },
            { target: 'Lord of 5th', relation: 'Occupying', referenceType: 'Rasi', referenceValue: 'Own or Exalted', multiplier: 1.15 },
          ],
        },
      },
      example: {
        note: 'An illustration of the format only, not an established Tara Nirnay method. Choose rules from your own tradition and explain them to the user.',
        question: {
          name: 'Buying property',
          dashaRules: [
            { level: 'Any', target: 'Lord of 4th', multiplier: 1.5 },
            { level: 'Any', target: 'Mars', multiplier: 1.2 },
            { level: 'Any', target: 'Venus', multiplier: 1.2 },
          ],
          transitRules: [
            { target: 'Jupiter', relation: 'House aspect', referenceType: 'House in ascendant chart', referenceValue: 4, multiplier: 1.3 },
            { target: 'Jupiter', relation: 'Occupying', referenceType: 'House in ascendant chart', referenceValue: 4, multiplier: 1.3 },
            { target: 'Lord of 4th', relation: 'Occupying', referenceType: 'Rasi', referenceValue: 'Own or Exalted', multiplier: 1.2 },
            { target: 'Saturn', relation: 'Occupying', referenceType: 'House in ascendant chart', referenceValue: 4, multiplier: 0.8 },
          ],
        },
      },
    },
  };
}
