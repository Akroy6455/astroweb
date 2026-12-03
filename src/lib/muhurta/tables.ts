// Classical reference tables for the Panchang timeline and, later, the Muhurta rules.
// The source digest is docs/muhurta-tab-plan.md (Appendix A).
// BS = Brihat Samhita (Iyer 1884); NP = Narada Purana ch. 56 (wisdomlib numbering).

export type NakClass = 'fixed' | 'movable' | 'soft' | 'light' | 'sharp' | 'fierce' | 'mixed';

/** Nakshatra classes, BS 98.6-11 and NP 56.14.177-179 (Punarvasu movable, as in NP). Index 0 = Ashvini. */
export const NAKSHATRA_CLASS: NakClass[] = [
  'light', 'fierce', 'mixed', 'fixed', 'soft', 'sharp', 'movable', 'light', 'sharp',
  'fierce', 'fierce', 'fixed', 'light', 'soft', 'movable', 'mixed', 'soft', 'sharp',
  'sharp', 'fierce', 'fixed', 'movable', 'movable', 'movable', 'fierce', 'fixed', 'soft',
];

export const NAK_CLASS_LABEL: Record<NakClass, string> = {
  fixed: 'Fixed (dhruva)',
  movable: 'Movable (chara)',
  soft: 'Soft (mridu)',
  light: 'Light (laghu)',
  sharp: 'Sharp (tikshna)',
  fierce: 'Fierce (ugra)',
  mixed: 'Mixed (mishra)',
};

/** What each class suits, BS 98.6-11 (the sharp and fierce acts are hostile; the tab doesn't offer them). */
export const NAK_CLASS_USE: Record<NakClass, string> = {
  fixed: 'lasting works: coronation, planting, founding, sowing',
  movable: 'works of a moving kind: travel, vehicles',
  soft: 'friendship, love, clothes, ornaments, music, auspicious deeds',
  light: 'trade, learning, ornaments, arts, medicine, buying a vehicle',
  sharp: 'harsh acts only',
  fierce: 'destructive acts only',
  mixed: 'mixed results',
};

/** Presiding deities as in the later texts (the muhurta names depend on these). */
export const NAKSHATRA_DEITY = [
  'Ashvins', 'Yama', 'Agni', 'Prajapati', 'Soma', 'Rudra', 'Aditi', 'Brihaspati', 'Sarpas',
  'Pitaras', 'Bhaga', 'Aryaman', 'Savitr', 'Tvashtr', 'Vayu', 'Indragni', 'Mitra', 'Indra',
  'Nirriti', 'Apah', 'Vishvedevas', 'Vishnu', 'Vasus', 'Varuna', 'Aja Ekapad', 'Ahirbudhnya', 'Pushan',
];

export type Facing = 'up' | 'down' | 'sideways';

/** Downward-, sideways- and upward-looking nakshatras, NP 56.14.171-176. */
export const NAKSHATRA_FACING: Facing[] = [
  'sideways', 'down', 'down', 'up', 'sideways', 'up', 'sideways', 'up', 'down',
  'down', 'down', 'up', 'sideways', 'sideways', 'sideways', 'down', 'sideways', 'sideways',
  'down', 'down', 'up', 'up', 'up', 'up', 'down', 'up', 'sideways',
];

/** Deva nakshatras are Krittika to Vishakha, the rest are yama (TB 1.5.2.7). Information only. */
export const isDevaNakshatra = (index: number) => index >= 2 && index <= 15;

/** Start ghatika of the 4-ghatika visha span in each nakshatra, NP 56.34.464b-468. */
export const VISHA_GHATI = [50, 24, 30, 40, 13, 21, 30, 20, 32, 30, 20, 18, 20, 20, 14, 14, 10, 14, 56, 24, 20, 10, 10, 18, 16, 24, 30];

export type TithiGroup = 'Nanda' | 'Bhadra' | 'Jaya' | 'Rikta' | 'Purna';
const TITHI_GROUPS: TithiGroup[] = ['Nanda', 'Bhadra', 'Jaya', 'Rikta', 'Purna'];

/** Tithi group by index 0-29 (0 = Shukla Pratipada), BS 99.2: Nanda 1-6-11, Bhadra 2-7-12, Jaya 3-8-13, Rikta 4-9-14, Purna 5-10-15. */
export const tithiGroup = (index: number): TithiGroup => TITHI_GROUPS[index % 5];

/** Tithi lords 1-15, BS 99.1. The new moon belongs to the Pitrs (99.2). */
export const TITHI_LORD = ['Brahma', 'Vidhata', 'Hari', 'Yama', 'Moon', 'Skanda', 'Indra', 'Vasus', 'Sarpas', 'Dharma', 'Shiva', 'Savitr', 'Kama', 'Kali', 'Vishvedevas'];
export const tithiLord = (index: number) => (index === 29 ? 'Pitrs' : TITHI_LORD[index % 15]);

/** Karana lords and uses, BS 99.4-8. Keyed by the first word of getKaranaName(). */
export const KARANA_INFO: Record<string, { lord: string; use: string }> = {
  Bava: { lord: 'Indra', use: 'auspicious works, movable or fixed; health' },
  Balava: { lord: 'Brahma', use: 'charity, helping Brahmins' },
  Kaulava: { lord: 'Mitra', use: 'joyful works, making friends' },
  Taitila: { lord: 'Aryaman', use: 'popular works, house building' },
  Gara: { lord: 'Bhu', use: 'tilling, sowing, house building' },
  Vanija: { lord: 'Shri', use: 'fixed works, trade' },
  Vishti: { lord: 'Yama', use: 'no auspicious work (BS 99.7)' },
  Shakuni: { lord: 'Kali', use: 'medicine, health, mantras' },
  Chatushpada: { lord: 'Vrisha', use: 'cattle, Brahmins, ancestors, the king' },
  Naga: { lord: 'Sarpa', use: 'fixed works' },
  Kimstughna: { lord: 'Vayu', use: 'health, auspicious works' },
};

/** Yogas to avoid, NP 56.15.212b-215a. Index 0 = Vishkambha. firstNadikas: avoid this many nadikas (24 min each) from the start. */
export const YOGA_AVOID: Record<number, { whole?: true; half?: true; firstNadikas?: number }> = {
  0: { firstNadikas: 3 },  // Vishkambha
  5: { firstNadikas: 6 },  // Atiganda
  8: { firstNadikas: 5 },  // Shula
  9: { firstNadikas: 6 },  // Ganda
  12: { firstNadikas: 9 }, // Vyaghata
  14: { firstNadikas: 3 }, // Vajra
  16: { whole: true },     // Vyatipata
  18: { half: true },      // Parigha
  26: { whole: true },     // Vaidhriti
};

/** Weekday natures, NP 56.13.156b-157a (Sunday first). */
export const VARA_NATURE = ['fixed', 'moving', 'cruel', 'mixed', 'light', 'soft', 'sharp'];

export const MONTH_NAMES = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashvina', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'];

/** Six seasons counted from Magha (NP 56.11.127b-128): Chaitra and Vaishakha are Vasanta, and so on. */
export const RITU_NAMES = ['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'];
export const rituOfMonth = (monthIndex: number) => Math.floor(monthIndex / 2);

export const AYANA_NAMES = ['Uttarayana', 'Dakshinayana'];
/** Uttarayana while the Sun goes from Capricorn to the end of Gemini (NP 56.11.125-127a). */
export const ayanaOfSunSign = (sign: number) => ([9, 10, 11, 0, 1, 2].includes(sign) ? 0 : 1);

export const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export type SignModality = 'movable' | 'fixed' | 'dual';
export const signModality = (sign: number): SignModality => (['movable', 'fixed', 'dual'] as const)[sign % 3];

/** The site's default Navtara weights (Auspicious Time and the AI tools). */
export const TARA_NAMES = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhaka', 'Vadha', 'Mitra', 'Ati Mitra'];
export const TARA_WEIGHTS = [1, 1.8, 0.8, 1.4, 0.6, 1.6, 0.1, 1.8, 2.2];

/** Benefic houses of the Moon counted from the natal Moon sign (chandra bala), BS 104.4 plus the 11th. */
export const CHANDRA_BALA_GOOD = [1, 3, 6, 7, 10, 11];
