// Tables from the Muhurta Chintamani (Rama Daivajna, 1600), checked verse by verse against
// Kedar Datt Joshi's edition, with Govinda's Piyushadhara commentary (archive.org:
// muhurta-chintamani-kedar-datt-joshi). Verse numbers ("MC 1.8") follow that edition.
// Indices: nakshatras 0 = Ashvini ... 26 = Revati; weekdays 0 = Sunday; signs 0 = Aries;
// tithis as the number within the fortnight, 1-15; months 0 = Chaitra.

/** MC 1.8: the dagdha, visha and hutashana tithi for each weekday. */
export const DAGDHA_TITHI = [12, 11, 5, 3, 6, 8, 9];
export const VISHA_TITHI = [4, 6, 7, 2, 8, 9, 7];
export const HUTASHANA_TITHI = [12, 6, 7, 8, 9, 10, 11];

/** MC 1.6: krakacha, where the tithi and the weekday (Sunday = 1) add up to 13. */
export const isKrakacha = (n15: number, vara: number) => n15 + vara + 1 === 13;
/** MC 1.6: samvartaka, the 1st tithi on a Wednesday or the 7th on a Sunday. */
export const isSamvartaka = (n15: number, vara: number) => (vara === 3 && n15 === 1) || (vara === 0 && n15 === 7);

/** MC 1.5: the nakshatra each weekday makes bad (Bharani, Chitra, U. Ashadha, Dhanishtha, U. Phalguni, Jyeshtha, Revati). */
export const VARA_BAD_NAKSHATRA = [1, 13, 20, 22, 11, 17, 26];
/** MC 1.9: yamaghanta (Magha, Vishakha, Ardra, Mula, Krittika, Rohini, Hasta). */
export const YAMAGHANTA_NAKSHATRA = [9, 15, 5, 18, 2, 3, 12];

/** MC 1.28-29: sarvartha siddhi, the nakshatras that make each weekday succeed in everything. */
export const SARVARTHA_SIDDHI: number[][] = [
  [12, 18, 11, 20, 25, 7, 0], // Sunday: Hasta, Mula, the three Uttaras, Pushya, Ashvini
  [21, 3, 4, 7, 16], // Monday: Shravana, Rohini, Mrigashira, Pushya, Anuradha
  [0, 25, 2, 8], // Tuesday: Ashvini, U. Bhadrapada, Krittika, Ashlesha
  [3, 16, 12, 2, 4], // Wednesday: Rohini, Anuradha, Hasta, Krittika, Mrigashira
  [26, 16, 0, 6, 7], // Thursday: Revati, Anuradha, Ashvini, Punarvasu, Pushya
  [26, 16, 0, 6, 21], // Friday: Revati, Anuradha, Ashvini, Punarvasu, Shravana
  [21, 3, 14], // Saturday: Shravana, Rohini, Swati
];
/** MC 1.22: siddhi yogas still barred for one event each. */
export const SIDDHI_EXCEPTIONS: { vara: number; nakshatra: number; event: 'grihaPravesha' | 'travel' | 'marriage'; text: string }[] = [
  { vara: 2, nakshatra: 0, event: 'grihaPravesha', text: 'Tuesday with Ashvini' },
  { vara: 6, nakshatra: 3, event: 'travel', text: 'Saturday with Rohini' },
  { vara: 4, nakshatra: 7, event: 'marriage', text: 'Thursday with Pushya' },
];

/** MC 1.27: Ravi yoga, the Moon's nakshatra counted from the Sun's (inclusive). */
export const RAVI_YOGA_COUNTS = [4, 6, 9, 10, 13, 20];
export const raviYogaCount = (sunNak: number, moonNak: number) => ((moonNak - sunNak + 27) % 27) + 1;

/** MC 1.11-13: tithi and nakshatra together, to avoid in auspicious work. */
export const TITHI_NAKSHATRA_BAD: Record<number, number[]> = {
  1: [20], 2: [16], 3: [11, 20, 25], 5: [9], 6: [3], 7: [12, 18], 8: [24], 9: [2], 11: [3], 12: [8], 13: [14, 13],
};

// ---------------------------------------------------------------- Anandadi (MC 1.23-26)

export const ANANDADI = [
  'Ananda', 'Kaladanda', 'Dhumra', 'Dhata', 'Saumya', 'Dhvanksha', 'Ketu', 'Shrivatsa', 'Vajra', 'Mudgara', 'Chhatra', 'Mitra', 'Manasa', 'Padma',
  'Lumba', 'Utpata', 'Mrityu', 'Kana', 'Siddhi', 'Shubha', 'Amrita', 'Mushala', 'Gada', 'Matanga', 'Rakshasa', 'Chara', 'Sthira', 'Pravardhamana',
];
/** MC 1.25: the nakshatra (of 28, with Abhijit) each weekday counts from: Ashvini, Mrigashira, Ashlesha, Hasta, Anuradha, U. Ashadha, Shatabhisha. */
const ANANDADI_START_28 = [0, 4, 8, 12, 16, 20, 24];
/** MC 1.26: the bad yogas and the ghatis to avoid from their start when the work can't wait (60 = all of it). */
export const ANANDADI_BAD: Record<number, number> = { 1: 60, 2: 1, 5: 5, 8: 5, 9: 5, 13: 4, 14: 4, 15: 60, 16: 60, 17: 2, 21: 2, 22: 7, 24: 60 };

/** Abhijit as the 28th nakshatra: the last quarter of Uttara Ashadha and the first fifteenth of Shravana. */
export const ABHIJIT_FROM = 276 + 2 / 3;
export const ABHIJIT_TO = 280 + 8 / 9;
/** The nakshatra in the 28-fold count (Abhijit = 21, Shravana = 22 ... Revati = 27). */
export const nak28 = (nak27: number, abhijit: boolean) => (abhijit ? 21 : nak27 <= 20 ? nak27 : nak27 + 1);
export const anandadiIndex = (vara: number, n28: number) => (n28 - ANANDADI_START_28[vara] + 28) % 28;

// ---------------------------------------------------------------- muhurta faults by weekday (MC 1.37)

/**
 * Kulika, Kalavela, Yamaghanta and Kantaka: count from the weekday to Saturday, Wednesday, Thursday and
 * Tuesday (inclusive) and double it: that day muhurta (of 15) is the fault. Not at night.
 */
export function weekdayMuhurtaFaults(vara: number): { name: string; n: number }[] {
  const to = (target: number) => 2 * (((target - vara + 7) % 7) + 1);
  return [
    { name: 'Kulika', n: to(6) },
    { name: 'Kalavela', n: to(3) },
    { name: 'Yamaghanta', n: to(4) },
    { name: 'Kantaka', n: to(2) },
  ];
}

// ---------------------------------------------------------------- Tripushkara and Dvipushkara (MC 2.50)

/** A Bhadra tithi (2, 7, 12) on a Saturday, Tuesday or Sunday, with one of these nakshatras. */
const PUSHKAR_TITHI = [2, 7, 12];
const PUSHKAR_VARA = [6, 2, 0];
const TRIPUSHKARA_NAK = [15, 11, 24, 6, 2, 20]; // Vishakha, U. Phalguni, P. Bhadrapada, Punarvasu, Krittika, U. Ashadha
const DVIPUSHKARA_NAK = [22, 13, 4]; // Dhanishtha, Chitra, Mrigashira
export function pushkara(n15: number, vara: number, nak: number): 3 | 2 | 0 {
  if (!PUSHKAR_TITHI.includes(n15) || !PUSHKAR_VARA.includes(vara)) return 0;
  return TRIPUSHKARA_NAK.includes(nak) ? 3 : DVIPUSHKARA_NAK.includes(nak) ? 2 : 0;
}

// ---------------------------------------------------------------- the regional rules of MC 1.10-18 and 1.40

/**
 * The month for MC's month tables. They come from Madhyadesha, where months run from full moon to full
 * moon (purnimanta): a tithi of the dark fortnight belongs to the next month of the amanta count.
 */
export const purnimantaMonth = (amantaIndex: number, tithi: number) => (tithi >= 15 ? (amantaIndex + 1) % 12 : amantaIndex);

/** MC 1.10-11: the month's shunya (empty) tithis: [both fortnights] or {krishna, shukla}. */
export const SHUNYA_TITHI: { both?: number[]; krishna?: number; shukla?: number }[] = [
  { both: [8, 9] }, // Chaitra
  { both: [12] }, // Vaishakha
  { krishna: 14, shukla: 13 }, // Jyeshtha
  { krishna: 6, shukla: 7 }, // Ashadha
  { both: [2, 3] }, // Shravana
  { both: [1, 2] }, // Bhadrapada
  { both: [10, 11] }, // Ashvina
  { krishna: 5, shukla: 14 }, // Kartika
  { both: [7, 8] }, // Margashirsha
  { both: [4, 5] }, // Pausha
  { krishna: 5, shukla: 6 }, // Magha
  { krishna: 4, shukla: 3 }, // Phalguna
];
export function isShunyaTithi(month: number, tithi: number): boolean {
  const n = (tithi % 15) + 1;
  const t = SHUNYA_TITHI[month];
  if (t.both) return t.both.includes(n);
  return tithi >= 15 ? t.krishna === n : t.shukla === n;
}
/** MC 1.14-15: the month's shunya nakshatras. */
export const SHUNYA_NAKSHATRA = [[3, 0], [13, 14], [20, 7], [10, 22], [20, 21], [23, 26], [24], [2, 9], [13, 15], [5, 0, 12], [21, 18], [1, 17]];
/** MC 1.16: the month's shunya sign (applied to the lagna). */
export const SHUNYA_RASHI = [10, 11, 1, 2, 0, 5, 7, 6, 8, 3, 9, 4];
/** MC 1.17: the dagdha lagnas of the odd tithis. */
export const DAGDHA_LAGNA: Record<number, number[]> = { 1: [6, 9], 3: [4, 9], 5: [2, 5], 7: [8, 3], 9: [3, 4], 11: [8, 11], 13: [1, 11] };
/** MC 1.40: Holashtaka, Phalguna shukla 8 to the full moon (tithi indices 7-14 of amanta Phalguna). */
export const isHolashtaka = (amantaIndex: number, adhika: boolean, tithi: number) => amantaIndex === 11 && !adhika && tithi >= 7 && tithi <= 14;

// ---------------------------------------------------------------- regional customs (not from the texts)

export type Region = 'none' | 'north' | 'south' | 'west';
export const REGIONS: Region[] = ['none', 'north', 'south', 'west'];
export const REGION_LABEL: Record<Region, string> = {
  none: 'None',
  north: 'North India (Madhyadesha)',
  south: 'South India',
  west: 'West India',
};

/** The day (sunrise to sunset) in eighths: Rahu kalam, Yamaganda and Gulika kalam by weekday. */
export const RAHU_KALAM = [8, 2, 7, 5, 6, 4, 3];
export const YAMAGANDA = [5, 4, 3, 2, 1, 7, 6];
export const GULIKA_KALAM = [7, 6, 5, 4, 3, 2, 1];

/** Choghadiya: eight parts of the day and of the night, each ruled by a graha in the hora order. */
const HORA_ORDER = [0, 5, 3, 1, 6, 4, 2]; // Sun, Venus, Mercury, Moon, Saturn, Jupiter, Mars (by weekday index)
const CHOGHADIYA_OF_LORD: Record<number, string> = { 0: 'Udveg', 1: 'Amrit', 2: 'Rog', 3: 'Labh', 4: 'Shubh', 5: 'Char', 6: 'Kaal' };
export const CHOGHADIYA_BAD = ['Udveg', 'Rog', 'Kaal'];
export function choghadiya(vara: number, part: 'day' | 'night', n: number): string {
  const pos = (v: number) => HORA_ORDER.indexOf(v);
  const k = n - 1;
  const lord = part === 'day' ? HORA_ORDER[(pos(vara) + k) % 7] : HORA_ORDER[(((pos((vara + 4) % 7) - 2 * k) % 7) + 7) % 7];
  return CHOGHADIYA_OF_LORD[lord];
}
