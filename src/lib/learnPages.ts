// Explainer pages under /learn. Written from how the calculations in
// src/lib/nds_engine.ts and src/lib/timing_engine.ts work; review the wording
// with the method's author before changing the method.

export type LearnSection = { heading: string; paragraphs: string[]; bullets?: string[] };
export type LearnFaq = { q: string; a: string };
export type LearnPage = {
  slug: string;
  title: string;
  description: string;
  intro: string;
  sections: LearnSection[];
  faqs: LearnFaq[];
  /** Example chart link shown at the end */
  tryIt: { label: string; href: string };
};

export const LEARN_PAGES: LearnPage[] = [
  {
    slug: 'tara-nirnay',
    title: 'Tara Dasha Nirnay and Net Dasha Flow Explained',
    description:
      'How Tara Nirnay scores each Vimshottari dasha period (Net Dasha Flow) from the dasha lords’ lordship, dignity, awasthas and relationships, then weights it by live transits.',
    intro:
      'Tara Dasha Nirnay is the method Tara Nirnay uses to judge how favourable each dasha period is. It turns the classical rules for reading dasha lords into a single score, the Net Dasha Flow, and plots it over time so you can see good and difficult periods at a glance.',
    sections: [
      {
        heading: 'What is Net Dasha Flow?',
        paragraphs: [
          'Net Dasha Flow (NDF) is a score for the running Mahadasha, Antardasha and Pratyantardasha lords together. Positive values mean the period is supportive; negative values mean it is challenging. The dasha score itself runs from -100% to +100%; on the transit-weighted graph, strong transits can push it beyond that (for example +150%), so very good periods stand apart from merely good ones.',
        ],
      },
      {
        heading: 'What goes into the score',
        paragraphs: ['Each dasha lord is assessed on several classical factors, and each factor adds to or subtracts from its score:'],
        bullets: [
          'House lordship: which houses the planet rules from the Ascendant, such as trine and angle lords versus lords of the 6th, 8th and 12th.',
          'Dignity: exaltation, own sign, friendly or enemy sign, debilitation.',
          'Mutual placement of the Mahadasha and Antardasha lords from each other.',
          'Relationship to the Arudha Lagna, and placement in the Navamsha (D9).',
          'Awasthas (planetary states) and conditions such as combustion.',
          'Further rules such as Kendradhipati Dosha, Badhaka lords and the Navtara (Tara) of the lords from the Moon.',
        ],
      },
      {
        heading: 'Transit weighting',
        paragraphs: [
          'A strong dasha can still feel weak while its lord is badly placed in transit. Tara Nirnay therefore scores the live transit of the dasha lords through your chart and multiplies the base score by this transit factor, giving the Transit Weighted Net Dasha Flow shown as a day-by-day graph.',
        ],
      },
      {
        heading: 'Adjusting the method',
        paragraphs: [
          'Every factor has a weight that can be changed in the Tara Nirnay settings, so astrologers can tune the method to their own tradition and save their settings.',
        ],
      },
    ],
    faqs: [
      {
        q: 'What is Tara Dasha Nirnay?',
        a: 'Tara Dasha Nirnay is Tara Nirnay’s method for judging dasha periods. It scores the Mahadasha, Antardasha and Pratyantardasha lords on lordship, dignity, mutual placement, Arudha, Navamsha, awasthas and other classical rules, and combines them into a Net Dasha Flow score.',
      },
      {
        q: 'What does a positive or negative Net Dasha Flow mean?',
        a: 'A positive Net Dasha Flow means the running dasha period is supportive for that chart; a negative value means it is challenging. The further from zero, the stronger the effect. The dasha score runs from -100% to +100%, and the transit-weighted score can go beyond that when strong transits stack up.',
      },
      {
        q: 'Why does Tara Nirnay weight dashas by transits?',
        a: 'Because a dasha lord’s results also depend on where it is transiting. The base dasha score is multiplied by a transit score for the dasha lords, so the graph reflects both the dasha promise and the current sky.',
      },
      {
        q: 'Is Tara Nirnay free to use?',
        a: 'Yes. Charts, dashas, Tara Nirnay and Timing of Events can all be calculated for free at taranirnay.com.',
      },
    ],
    tryIt: { label: 'Open an example Tara Nirnay graph', href: '/?date=1990-05-15&time=14:30&place=Delhi&tab=taranirnay' },
  },
  {
    slug: 'timing-of-events',
    title: 'Timing of Events (Uttar): When Will It Happen?',
    description:
      'How Tara Nirnay’s Uttar tab times events such as getting a job, gaining wealth or the start of a good period, using Net Dasha Flow, Sarvatobhadra Chakra nakshatras, Vedha and Latta.',
    intro:
      'The Uttar tab answers “when” questions. It starts from the transit-weighted Net Dasha Flow and then applies rules specific to the question, so the graph peaks in the periods most likely to bring that result.',
    sections: [
      {
        heading: 'Questions you can ask',
        paragraphs: ['Four questions are available today, with more in development:'],
        bullets: [
          'When will I get a job? Weighs the 6th and 10th lords and the 2nd, 7th and 11th lords, transits over the Karma nakshatra, Latta and Vedha in the Sarvatobhadra Chakra, exalted or own-sign transits, the relevant Sahama and the Amatyakaraka.',
          'When will I get wealthy? Weighs the 2nd and 11th lords and the 9th, 4th and 5th lords, transits over the 2nd and 19th nakshatras, Latta and Vedha on the Aadhana nakshatra, and the Artha and Labha Sahamas.',
          'When will be my good time? Looks for transits and Latta on the favourable Karma, Aadhana and Abhisheka nakshatras, and against the difficult Naidhana and Vainasika nakshatras, adjusted for benefic and malefic Vedha.',
          'When will I find a partner or get married? Weighs dashas of the 7th lord and Venus, of planets in the 7th house and the Darakaraka, and of the 2nd, 5th and 11th lords, with the Jupiter–Saturn double transit on the 7th house or the 7th lord, Jupiter\'s transit over them, Venus in the 7th or the Vivaha Sahama, and Mars in the 7th as a source of friction.',
          'Moving abroad and health are being developed.',
        ],
      },
      {
        heading: 'How to read the result',
        paragraphs: [
          'The Uttar chart is a time series. Rising, high stretches mark the most promising windows for the question; the breakdown table shows which rule raised or lowered each point, so you can see why a period scores well.',
        ],
      },
    ],
    faqs: [
      {
        q: 'How does Tara Nirnay predict when I will get a job?',
        a: 'It starts from the transit-weighted Net Dasha Flow and boosts periods connected to the 6th and 10th lords and the 2nd, 7th and 11th lords, transits over the Karma nakshatra, favourable Latta and Vedha in the Sarvatobhadra Chakra, strong transits, the relevant Sahama and the Amatyakaraka.',
      },
      {
        q: 'How does Tara Nirnay time wealth?',
        a: 'It emphasises the 2nd and 11th lords (with the 9th, 4th and 5th), transits over the 2nd and 19th nakshatras, Latta and Vedha on the Aadhana nakshatra, and the Artha and Labha Sahamas.',
      },
      {
        q: 'Can Tara Nirnay time marriage or travel abroad?',
        a: 'Marriage, yes: the Uttar tab has a built-in relationship and marriage question. Moving abroad and health are in development; until then you can time them with a custom question.',
      },
      {
        q: 'Can I link directly to a Timing of Events result?',
        a: 'Yes. Open https://taranirnay.com/ with date, time, place, tab=uttar and q=job, wealth, marriage or goodtime, for example https://taranirnay.com/?date=1990-05-15&time=14:30&place=Delhi&tab=uttar&q=job.',
      },
    ],
    tryIt: { label: 'Open an example job timing', href: '/?date=1990-05-15&time=14:30&place=Delhi&tab=uttar&q=job' },
  },
  {
    slug: 'muhurta',
    title: 'Muhurta: Finding an Auspicious Time from the Classical Texts',
    description:
      'How Tara Nirnay’s Muhurta tab finds an auspicious time for a wedding, griha pravesha, a samskara, travel or a business start: the panchanga, the 30 muhurtas, the lagna, Jupiter and Venus, eclipses, and tara and chandra bala, with every rule cited.',
    intro:
      'A muhurta is a moment chosen to begin something. The Muhurta tab searches a date range at the place of the event and grades every stretch of time against the rules of the classical texts, showing the source of each reason. Where Tara Nirnay’s other tools predict when things happen, the Muhurta tab helps choose when to start them.',
    sections: [
      {
        heading: 'What is checked',
        paragraphs: ['For each event, the engine finds the exact moment every factor changes, then checks each stretch in between once:'],
        bullets: [
          'The five angas of the panchanga: tithi (including Rikta and Amavasya, and kshaya or vriddhi tithis), weekday, nakshatra and its class, yoga and karana (Bhadra, or Vishti, is always avoided).',
          'The 30 muhurtas of the day and night, with the barred ones (durmuhurta), and visha ghati, sankranti and gandanta.',
          'The rising sign (lagna) from the horizon at the place: the 7th and 8th houses, kartari, the Moon’s house, lagna gandanta and Godhuli for weddings.',
          'The planets: Jupiter and Venus set near the Sun (by the Surya Siddhanta’s arcs of visibility) and their infancy and old age, Jupiter in Leo, latta, and eclipses seen at the place.',
          'For up to two people: tara from the birth star and chandra bala from the Moon sign, and the 8th sign from each person’s lagna or Moon.',
          'Event rules: the months, nakshatras, weekdays and times the texts give for marriage, upanayana, tonsure, naming, first food, ear piercing, learning, building, entering a house, travel by direction, vehicles, business and medicine.',
        ],
      },
      {
        heading: 'The texts behind the rules',
        paragraphs: [
          'Every rule cites its source, grouped by layer: the Vedic texts (Rigveda, Shatapatha Brahmana), the Grihya Sutras (Asvalayana, Paraskara, Apastamba), the Surya Siddhanta, the Brihat Samhita of Varahamihira and the muhurta chapter of the Narada Purana (chapter 56). Rules from the later handbook, the Muhurta Chintamani of Rama Daivajna (1600), are checked verse by verse against Kedar Datt Joshi’s edition with Govinda’s Piyushadhara commentary.',
        ],
      },
      {
        heading: 'The Muhurta Chintamani’s yogas',
        paragraphs: [
          'The Muhurta Chintamani adds combinations of weekday, tithi and nakshatra. Its faults are shown as cautions, not bans, because the text itself lifts them: a Ravi yoga (the Moon’s nakshatra 4, 6, 9, 10, 13 or 20 from the Sun’s), a sarvartha siddhi yoga, or a strong Moon for everyone involved. Two stay bans: yamaghanta for travel, and Panchaka for a journey south.',
        ],
        bullets: [
          'Faults: the dagdha, visha and hutashana tithis of each weekday, krakacha and samvartaka, the nakshatra each weekday makes bad, yamaghanta, the bad tithi and nakshatra pairs, the bad Anandadi yogas, and the Kulika, Kalavela, Yamaghanta and Kantaka muhurtas of the day.',
          'Strengths: sarvartha siddhi and Ravi yoga. Tripushkara and Dvipushkara multiply what is begun, good for business, a caution for medicine.',
        ],
      },
      {
        heading: 'Regional rules',
        paragraphs: [
          'Regional rules are off by default. North India adds the month’s shunya tithis, nakshatras and signs and Holashtaka, which the Muhurta Chintamani gives for Madhyadesha and Punjab only, and kharmas. South India adds Rahu kalam, Yamaganda and Gulika kalam; West India adds the Udveg, Rog and Kaal choghadiyas. These customs are not in the texts and show only as cautions.',
        ],
      },
      {
        heading: 'How windows are graded',
        paragraphs: ['A fault the texts reject for the event removes the time. What remains is graded and ranked:'],
        bullets: [
          'Clean: passes every rule.',
          'With cautions: nothing the texts reject, but a weaker fault is present.',
          'With remedy: a tara the texts call unhelpful, with the remedy they give (a fault in strict mode).',
          'Within a grade, windows rank by strength in the Narada Purana’s order (tithi, weekday, nakshatra, yoga, karana, muhurta, lagna), then by the Tara Nirnay weight of the people’s taras.',
        ],
      },
      {
        heading: 'Classical or common practice',
        paragraphs: [
          'The classical rules, read as written, are much stricter than the lists published in panchangs: compared with Drik Panchang’s 2027 marriage dates for New Delhi, they accept only 4 of 80 date blocks. The common practice setting keeps the bans every published list applies (the marriage nakshatras and months, chaturmasya, Bhadra, Jupiter or Venus set, the lagna’s 7th and 8th houses) and shows the rest, such as Tuesday and Saturday, Rikta tithis and Simha Guru, as cautions. With it, 54 of the 80 blocks have a usable window, and 79 pass the panchanga checks.',
        ],
      },
      {
        heading: 'Days run from sunrise to sunrise',
        paragraphs: [
          'As in the texts, a day runs from one sunrise to the next, so its weekday and muhurtas change at sunrise, not midnight. A window after midnight belongs to the previous day; the tab also gives its calendar date, and the calendar file (.ics) uses the exact time.',
        ],
      },
    ],
    faqs: [
      {
        q: 'What is a muhurta?',
        a: 'A muhurta is an auspicious moment chosen to begin an important act, such as a wedding, entering a new house or a samskara. The word also names one of the 30 equal parts of a day, each about 48 minutes, which the classical texts rate individually.',
      },
      {
        q: 'How does Tara Nirnay choose a marriage muhurta?',
        a: 'It checks the marriage nakshatras and months, the barred weekdays and tithis, chaturmasya, Jupiter in Leo, Jupiter and Venus set or in their infancy and old age, eclipses, the lagna (the 7th and 8th houses, kartari, the Moon, Godhuli), latta, and both partners’ tara and chandra bala, citing the Brihat Samhita and the Narada Purana for each.',
      },
      {
        q: 'Why are there so few marriage dates under the classical rules?',
        a: 'Because the texts combine many bans that published panchangs relax. Switch the Rules setting to common practice to follow the published lists; the relaxed rules still show as cautions so you can see them.',
      },
      {
        q: 'Which ayanamsha does the Muhurta tab use?',
        a: 'The one set for the site (Raman by default). Nakshatra and sign boundaries, and so some windows, shift slightly with the ayanamsha.',
      },
      {
        q: 'Can an AI assistant find a muhurta with Tara Nirnay?',
        a: 'Yes. The free MCP server at taranirnay.com/mcp has a find_muhurta tool, and the same search is a JSON API at /api/v1/muhurta. See taranirnay.com/ai for setup.',
      },
    ],
    tryIt: { label: 'Open example marriage dates for a year', href: '/?date=1990-05-15&time=14:30&place=Delhi&tab=muhurta&mev=marriage&mdays=365&mrules=common' },
  },
];

export const getLearnPage = (slug: string) => LEARN_PAGES.find((p) => p.slug === slug);
