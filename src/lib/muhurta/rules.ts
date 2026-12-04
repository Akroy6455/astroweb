// The Muhurta rules. Each rule is a small test on the panchanga state of a moment,
// with the texts it comes from. Effects:
//   reject  the text forbids it for this event (the window is avoided)
//   remedy  unfavourable, but the text gives a remedy (a bad tara): avoided in strict mode
//   avoid   a weaker fault: the window stays usable but is marked
//   prefer  a favourable feature: adds to the window's strength
//   cancel  an exception that lifts some faults (Abhijit for travel)
// Strength follows NP 56.34.429-432: tithi 1 < vara 2 < nakshatra 3 < yoga 4 < karana 5 < muhurta 6.

import { NAKSHATRAS, TITHIS, YOGAS } from '../panchang';
import { CHANDRA_BALA_GOOD, MONTH_NAMES, NAKSHATRA_CLASS, NAKSHATRA_FACING, NAK_CLASS_LABEL, NAK_CLASS_USE, SIGN_NAMES, TARA_NAMES, YOGA_AVOID } from './tables';
import { EVENTS, EVENT_IDS, type Direction, type EventId } from './events';
import type { Layer } from './sources';
import type { LunarMonth } from './calendar';
import type { MuhurtaSlot } from './muhurtas';
import {
  ANANDADI, ANANDADI_BAD, CHOGHADIYA_BAD, DAGDHA_LAGNA, DAGDHA_TITHI, GULIKA_KALAM, HUTASHANA_TITHI, RAHU_KALAM, RAVI_YOGA_COUNTS, SARVARTHA_SIDDHI,
  SHUNYA_NAKSHATRA, SHUNYA_RASHI, SIDDHI_EXCEPTIONS, TITHI_NAKSHATRA_BAD, VARA_BAD_NAKSHATRA, VISHA_TITHI, YAMAGANDA, YAMAGHANTA_NAKSHATRA,
  anandadiIndex, choghadiya, isHolashtaka, isKrakacha, isSamvartaka, isShunyaTithi, purnimantaMonth, pushkara, raviYogaCount, weekdayMuhurtaFaults,
  type Region,
} from './handbook';

export type Effect = 'reject' | 'remedy' | 'avoid' | 'prefer' | 'cancel';
export type Factor = 'vedic' | 'tithi' | 'vara' | 'nakshatra' | 'yoga' | 'karana' | 'muhurta' | 'lagna' | 'month' | 'sun' | 'planet' | 'time' | 'personal';

export const FACTOR_WEIGHT: Record<Factor, number> = {
  vedic: 1, tithi: 1, vara: 2, nakshatra: 3, yoga: 4, karana: 5, muhurta: 6, lagna: 7, month: 2, sun: 2, planet: 2, time: 1, personal: 2,
};

/** One person whose birth Moon is checked (tara and chandra bala). */
export interface PersonState {
  who: string;
  /** 0-8: Janma, Sampat, Vipat, Kshema, Pratyari, Sadhaka, Vadha, Mitra, Ati-mitra */
  tara: number;
  /** House of the Moon counted from the natal Moon sign, 1-12 */
  house: number;
  /** The Moon's nakshatra counted from the birth nakshatra, 1-27 */
  fromBirth: number;
  /** The rising sign counted from the natal Moon sign, 1-12 */
  lagnaFromMoon: number;
  /** The rising sign counted from the birth lagna, 1-12 (when the birth lagna is known) */
  lagnaFromLagna?: number;
}

/** Everything the rules look at, for one stretch of time in which none of it changes. */
export interface MomentState {
  start: number;
  end: number;
  tithi: number;
  /** Sunrises inside the tithi: 0 = kshaya, 2 = vriddhi */
  tithiSunrises: number;
  karana: number;
  karanaName: string;
  nakshatra: number;
  /** The nakshatra in the 28-fold count with Abhijit (Abhijit = 21, Shravana = 22 ... Revati = 27) */
  nak28: number;
  yoga: number;
  /** Inside the part of the yoga to avoid (NP 56.15) */
  yogaBad: boolean;
  moonSign: number;
  /** Weekday of the Vedic day (sunrise to sunrise), 0 = Sunday */
  vara: number;
  dayDate: string;
  isDay: boolean;
  /** 0 at sunrise, 1 at sunset */
  dayFraction: number;
  muhurta: MuhurtaSlot;
  /** Which eighth of the day or the night (sunrise to sunset, sunset to sunrise), 1-8 */
  eighth: { part: 'day' | 'night'; n: number };
  month: LunarMonth;
  /** Solar month from the Sun's sign (Aries = Vaishakha ... Pisces = Chaitra), 0 = Chaitra */
  solarMonth: number;
  sunNakshatra: number;
  sunSign: number;
  /** 0 = Uttarayana, 1 = Dakshinayana */
  ayana: number;
  visha: boolean;
  gandanta: '' | 'tithi' | 'nakshatra';
  sankranti: boolean;
  jupiterSign: number;
  /** Rising sign, 0 = Aries */
  lagna: number;
  lagnaGandanta: boolean;
  /** Inside the Godhuli lagna of the evening */
  godhuli: boolean;
  /** Signs of the nine grahas, in the order Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu */
  signs: number[];
  /** Nakshatras of the nine grahas, same order */
  naks: number[];
  /** Jupiter or Venus set (invisible near the Sun), in its infancy or in its old age */
  set: { Jupiter: boolean; Venus: boolean };
  infancy: { Jupiter: boolean; Venus: boolean };
  oldAge: { Jupiter: boolean; Venus: boolean };
  /** Within a week of a total eclipse, or three days of a partial one, seen at the place */
  eclipseAfter: '' | 'total' | 'partial';
  /** The Moon's nakshatra was an eclipse's nakshatra in the last six months */
  eclipseNakshatra: boolean;
  people: PersonState[];
}

export interface RuleContext {
  event: EventId;
  direction?: Direction;
  strict: boolean;
  /** How the month rules name the month: by the Sun's sign (solar, the default) or by the amanta lunar month */
  months?: 'solar' | 'lunar';
  /** Classical (the texts as written, the default) or common practice (as published panchangs apply them) */
  profile?: Profile;
  /** Regional rules to add: MC's Madhyadesha rules and Kharmas (north), Rahu kalam (south), Choghadiya (west) */
  region?: Region;
}

export type Profile = 'classical' | 'common';

/**
 * Common practice: classical marriage bans that published panchangs don't apply (checked against Drik
 * Panchang's 2027 list) are shown as cautions instead. The rules every published list keeps stay bans.
 */
export const COMMON_CAUTIONS: Partial<Record<EventId, readonly string[]>> = {
  marriage: [
    'marriage.weekday', 'tithi.rikta', 'marriage.ashtami', 'marriage.lastFive', 'major.sunInArdra', 'marriage.jupiterLeo',
    'muhurta.nightRejected', 'planet.youthAge', 'lagna.moonWithPlanet', 'marriage.latta', 'marriage.kruraSamyuta', 'eclipse.nakshatra', 'tithi.kshayaVriddhiMajor',
  ],
};

export interface Hit {
  id: string;
  effect: Effect;
  factor: Factor;
  text: string;
  refs: string[];
  layer: Layer;
  weight: number;
  checked: boolean;
}

type Fired = string | { text: string; refs?: string[] } | null | false | undefined;

export interface Rule {
  id: string;
  events: readonly EventId[] | 'all';
  effect: Effect;
  factor: Factor;
  layer: Layer;
  refs: string[];
  /** false while the rule isn't checked against a printed edition */
  checked?: boolean;
  weight?: number;
  when: (s: MomentState, c: RuleContext) => Fired | Fired[];
  /** For cancel rules: the hits this exception lifts */
  cancels?: (h: Hit) => boolean;
}

// ---------------------------------------------------------------- helpers

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Tithi number within its fortnight, 1-15 (15 = Purnima or Amavasya). */
const n15 = (tithi: number) => (tithi % 15) + 1;
const nak = (i: number) => NAKSHATRAS[i];
/** 'your' for the chart's own person, otherwise the name with a possessive. */
const poss = (who: string) => (who === 'you' ? 'your' : `${who}’s`);
const cls = (i: number) => NAK_CLASS_LABEL[NAKSHATRA_CLASS[i]].split(' ')[0].toLowerCase();
const part = (m: MuhurtaSlot) => (m.part === 'day' ? 'Day' : 'Night');
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

const MAJOR = EVENT_IDS.filter((e) => EVENTS[e].major);
const MINOR = EVENT_IDS.filter((e) => !EVENTS[e].major);

/**
 * The month the month rules use. Solar (default): named from the Sun's sign, Aries = Vaishakha, as most
 * panchangs read the marriage months. Lunar: the amanta month (NP 56.11 counts marriage by the lunar measure).
 */
function monthOf(s: MomentState, c: RuleContext): { index: number; name: string; adhika: boolean } {
  if (c.months === 'lunar') return { index: s.month.index, name: s.month.name, adhika: s.month.adhika };
  return { index: s.solarMonth, name: `${MONTH_NAMES[s.solarMonth]} (solar month: the Sun in ${SIGN_NAMES[s.sunSign]})`, adhika: false };
}

/** Chaturmasya, Vishnu's sleep: from Ashadha shukla 11 to Kartika shukla 11 (amanta months). */
function inChaturmasya(s: MomentState) {
  const m = s.month.index;
  const t = s.tithi;
  return (m === 3 && !s.month.adhika && t >= 10) || (m >= 4 && m <= 6) || (m === 7 && (s.month.adhika || t < 10));
}

const MARRIAGE_NAK = [3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26];
function marriageRefs(i: number) {
  const refs = ['BS 100'];
  if (i !== 3) refs.push('NP 56.34.426');
  if ([3, 4, 11, 12, 14, 20, 25, 26].includes(i)) refs.push('PGS 1.4.6-7');
  if (i === 11) refs.push('RV 10.85.13', 'ApGS 1.3.2');
  if (i === 14) refs.push('ApGS 1.3.3');
  return refs;
}
const UPANAYANA_NAK = [12, 13, 14, 26, 7, 5, 6, 11, 20, 25, 21, 22, 23, 0, 16, 3];
const CHUDA_NAK = [0, 6, 7, 4, 17, 26, 12, 13, 14, 21, 22, 23];
const TRAVEL_NAK = [16, 6, 4, 12, 26, 21, 7, 22];
const ANY_DIRECTION_NAK = [16, 12, 7, 0];
/** The direction each weekday bars (NP 56.37.624). */
const VARA_BARS: Record<number, Direction> = { 0: 'west', 1: 'east', 2: 'north', 3: 'north', 4: 'south', 5: 'west', 6: 'east' };
/** The nakshatra that bars each direction (NP 56.37.625a). */
const NAK_BARS: Record<Direction, number> = { east: 17, south: 24, west: 3, north: 11 };
/** Remedies for the taras that don't help (NP 56.21.285-287a). */
const TARA_REMEDY: Record<number, string> = { 0: 'vegetables', 2: 'jaggery', 4: 'salt', 6: 'gold with sesame' };

// Grahas by index in MomentState.signs and .naks
const GRAHA_NAMES = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const ALL_GRAHAS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const MALEFICS = [0, 2, 6, 7, 8]; // Sun, Mars, Saturn, Rahu, Ketu
const BENEFICS = [3, 4, 5]; // Mercury, Jupiter, Venus
const houseOf = (s: MomentState, g: number) => ((s.signs[g] - s.lagna + 12) % 12) + 1;
const inHouse = (s: MomentState, house: number, pool = ALL_GRAHAS) => pool.filter((g) => houseOf(s, g) === house);
const names = (gs: number[]) => gs.map((g) => GRAHA_NAMES[g]).join(', ');
/** Latta (NP 56.34.484b-485a): [graha, the nakshatra it kicks counted inclusively: + ahead, - behind]. */
const LATTA: [number, number][] = [[0, 11], [2, 2], [4, 5], [6, 7], [3, -6], [5, -4], [7, -8]];
/** Where each event's texts ask for the 8th house to be empty. */
const EIGHTH_REFS: Partial<Record<EventId, string[]>> = {
  marriage: ['NP 56.34.434b-478a', 'BS 100'],
  namakarana: ['NP 56.26.328-330a'],
  annaprashana: ['NP 56.27.332b-334'],
  chudakarana: ['NP 56.28.339-340'],
  grihaArambha: ['NP 56.36.576-578'],
};
/** Where each event's texts ask for Jupiter and Venus to be visible. */
const SET_REFS: Partial<Record<EventId, string>> = {
  marriage: 'NP 56.34.418-419',
  upanayana: 'NP 56.30.351',
  chudakarana: 'NP 56.28.336',
  namakarana: 'NP 56.26.328-330a',
};

const CLASS_REQUIRED_REF: Partial<Record<EventId, string>> = {
  namakarana: 'NP 56.26.328-330a',
  annaprashana: 'NP 56.27.332b-334',
  grihaArambha: 'NP 56.36.576-578',
};

// ---------------------------------------------------------------- rules

export const RULES: Rule[] = [
  // Panchanga purity: every event
  {
    id: 'karana.vishti', events: 'all', effect: 'reject', factor: 'karana', layer: 'samhita', refs: ['BS 99.7', 'NP 56.16.220b-221a'],
    when: (s) => s.karanaName.startsWith('Vishti') && 'Vishti (Bhadra) karana: no auspicious work',
  },
  {
    id: 'yoga.whole', events: 'all', effect: 'reject', factor: 'yoga', layer: 'purana', refs: ['NP 56.15.212b'],
    when: (s) => YOGA_AVOID[s.yoga]?.whole && `${YOGAS[s.yoga]} yoga is avoided throughout`,
  },
  {
    id: 'yoga.part', events: 'all', effect: 'reject', factor: 'yoga', layer: 'purana', refs: ['NP 56.15.213-215a'],
    when: (s) => {
      const a = YOGA_AVOID[s.yoga];
      if (!s.yogaBad || !a || a.whole) return null;
      return a.half ? `The first half of ${YOGAS[s.yoga]} yoga is avoided` : `The first ${a.firstNadikas} nadikas of ${YOGAS[s.yoga]} yoga are avoided`;
    },
  },
  {
    id: 'tithi.rikta', events: 'all', effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['BS 99.2', 'NP 56.34.425', 'NP 56.36.576-578', 'NP 56.37.622'],
    when: (s) => [4, 9, 14].includes(n15(s.tithi)) && `${TITHIS[s.tithi]} is a Rikta (empty) tithi`,
  },
  {
    id: 'tithi.amavasya', events: 'all', effect: 'reject', factor: 'tithi', layer: 'samhita', refs: ['BS 99.2', 'SB 2.1.3.1'],
    when: (s) => s.tithi === 29 && 'Amavasya: the new moon belongs to the Pitrs',
  },
  {
    id: 'tithi.kshayaVriddhi', events: MINOR, effect: 'avoid', factor: 'tithi', layer: 'purana', refs: ['NP 56.12.153b-154a'],
    when: (s) => (s.tithiSunrises === 0 ? `${TITHIS[s.tithi]} is a kshaya (lost) tithi: no sunrise falls in it` : s.tithiSunrises === 2 ? `${TITHIS[s.tithi]} is a vriddhi tithi: it touches three days` : null),
  },
  {
    id: 'tithi.kshayaVriddhiMajor', events: MAJOR, effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['NP 56.12.153b-154a', 'NP 56.34.423'],
    when: (s) => (s.tithiSunrises === 0 ? `${TITHIS[s.tithi]} is a kshaya (lost) tithi: no sunrise falls in it` : s.tithiSunrises === 2 ? `${TITHIS[s.tithi]} is a vriddhi tithi: it touches three days` : null),
  },
  {
    id: 'muhurta.durmuhurta', events: 'all', effect: 'reject', factor: 'muhurta', layer: 'purana', refs: ['NP 56.17.227b-228'],
    when: (s) => s.muhurta.durmuhurta && `${part(s.muhurta)} muhurta ${s.muhurta.n} (${s.muhurta.deity}) is barred on ${WEEKDAY[s.vara]}`,
  },
  {
    id: 'muhurta.nightRejected', events: 'all', effect: 'reject', factor: 'muhurta', layer: 'samhita', refs: ['BS App. 9'],
    when: (s) => s.muhurta.rejected && `Night muhurta ${s.muhurta.n} (${s.muhurta.deity}) is rejected for auspicious work`,
  },
  {
    id: 'nakshatra.visha', events: 'all', effect: 'reject', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.34.464b-468'],
    when: (s) => s.visha && `The visha ghati of ${nak(s.nakshatra)}`,
  },
  {
    id: 'sun.sankranti', events: MAJOR, effect: 'reject', factor: 'sun', layer: 'purana', refs: ['NP 56.34.443b-444a'],
    when: (s) => s.sankranti && 'Within 16 nadikas of the Sun’s entry into a sign (sankranti)',
  },
  {
    id: 'sun.sankrantiMinor', events: MINOR, effect: 'avoid', factor: 'sun', layer: 'purana', refs: ['NP 56.34.443b-444a'],
    when: (s) => s.sankranti && 'Within 16 nadikas of the Sun’s entry into a sign (sankranti)',
  },
  {
    id: 'gandanta', events: MAJOR, effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['NP 56.34.447-449'],
    when: (s) => (s.gandanta === 'tithi' ? 'Tithi gandanta: the junction of a Purna and a Nanda tithi' : s.gandanta === 'nakshatra' ? 'Nakshatra gandanta: the junction of Ashlesha-Magha, Jyeshtha-Mula or Revati-Ashvini' : null),
  },
  {
    id: 'gandantaMinor', events: MINOR, effect: 'avoid', factor: 'tithi', layer: 'purana', refs: ['NP 56.34.447-449'],
    when: (s) => (s.gandanta === 'tithi' ? 'Tithi gandanta: the junction of a Purna and a Nanda tithi' : s.gandanta === 'nakshatra' ? 'Nakshatra gandanta: the junction of Ashlesha-Magha, Jyeshtha-Mula or Revati-Ashvini' : null),
  },

  // The Vedic core: the gods' time
  {
    id: 'vedic.uttarayana', events: MAJOR, effect: 'prefer', factor: 'vedic', layer: 'vedic', refs: ['SB 2.1.3.3', 'AGS 1.4.1'],
    when: (s) => s.ayana === 0 && 'Uttarayana, the gods’ half of the year',
  },
  {
    id: 'vedic.shukla', events: MAJOR, effect: 'prefer', factor: 'vedic', layer: 'vedic', refs: ['SB 2.1.3.1', 'AGS 1.4.1', 'PGS 1.4.5'],
    when: (s) => s.tithi < 15 && 'Shukla paksha, the waxing moon',
  },
  {
    id: 'vedic.day', events: 'all', effect: 'prefer', factor: 'vedic', layer: 'vedic', refs: ['SB 2.1.3.1'],
    when: (s) => s.isDay && (s.dayFraction < 0.5 ? 'The forenoon, the gods’ part of the day' : 'Daytime, which belongs to the gods'),
  },

  // General preferences
  {
    id: 'vara.good', events: 'all', effect: 'prefer', factor: 'vara', layer: 'purana', refs: ['NP 56.13.161'],
    when: (s) => [1, 3, 4, 5].includes(s.vara) && `${WEEKDAY[s.vara]} suits every act`,
  },
  {
    id: 'tithi.odd', events: 'all', effect: 'prefer', factor: 'tithi', layer: 'purana', refs: ['NP 56.12.139b-140a'],
    when: (s) => {
      const n = n15(s.tithi);
      return n % 2 === 1 && n !== 9 && s.tithi !== 29 && `${TITHIS[s.tithi]}: odd tithis are favoured`;
    },
  },
  {
    id: 'nakshatra.class', events: 'all', effect: 'prefer', factor: 'nakshatra', layer: 'samhita', refs: ['BS 98.6-11'],
    when: (s, c) => EVENTS[c.event].classes.includes(NAKSHATRA_CLASS[s.nakshatra]) && `${nak(s.nakshatra)} is ${cls(s.nakshatra)}: ${NAK_CLASS_USE[NAKSHATRA_CLASS[s.nakshatra]]}`,
  },
  {
    id: 'muhurta.class', events: 'all', effect: 'prefer', factor: 'muhurta', layer: 'purana', refs: ['NP 56.17.229', 'BS 98.6-11'],
    when: (s, c) => {
      const m = s.muhurta;
      if (m.cls === 'abhijit' || m.durmuhurta || m.rejected || !EVENTS[c.event].classes.includes(m.cls)) return null;
      return `${part(m)} muhurta ${m.n} (${m.deity}) shares ${nak(m.nakshatra)}’s ${cls(m.nakshatra)} nature`;
    },
  },
  {
    id: 'nakshatra.harsh', events: ['general', 'vidyarambha', 'vehicle', 'business', 'medical', 'travel', 'karnavedha', 'grihaPravesha'], effect: 'avoid', factor: 'nakshatra', layer: 'samhita', refs: ['BS 98.7-8'],
    when: (s) => ['sharp', 'fierce'].includes(NAKSHATRA_CLASS[s.nakshatra]) && `${nak(s.nakshatra)} is ${cls(s.nakshatra)}: the texts give it to harsh acts`,
  },
  {
    id: 'nakshatra.classRequired', events: ['namakarana', 'annaprashana', 'grihaArambha'], effect: 'reject', factor: 'nakshatra', layer: 'purana', refs: [],
    when: (s, c) =>
      !EVENTS[c.event].classes.includes(NAKSHATRA_CLASS[s.nakshatra]) && {
        text: `${nak(s.nakshatra)} is ${cls(s.nakshatra)}; this rite needs a ${EVENTS[c.event].classes.join(', ')} nakshatra`,
        refs: [CLASS_REQUIRED_REF[c.event] ?? 'BS 98.6-11'],
      },
  },

  // Marriage
  {
    id: 'marriage.nakshatra', events: ['marriage'], effect: 'reject', factor: 'nakshatra', layer: 'samhita', refs: ['BS 100', 'NP 56.34.426', 'PGS 1.4.6-7'],
    when: (s) => !MARRIAGE_NAK.includes(s.nakshatra) && `${nak(s.nakshatra)} is not one of the marriage nakshatras`,
  },
  {
    id: 'marriage.nakshatraGood', events: ['marriage'], effect: 'prefer', factor: 'nakshatra', layer: 'samhita', refs: ['BS 100'],
    when: (s) =>
      MARRIAGE_NAK.includes(s.nakshatra) && {
        text: s.nakshatra === 11 ? 'Uttara Phalguni: the Rigveda weds Surya under the Phalgunis' : `${nak(s.nakshatra)} is a marriage nakshatra`,
        refs: marriageRefs(s.nakshatra),
      },
  },
  {
    id: 'marriage.month', events: ['marriage'], effect: 'reject', factor: 'month', layer: 'purana', refs: ['NP 56.34.416'],
    when: (s, c) => {
      const m = monthOf(s, c);
      // Common practice also allows Ashadha, up to chaturmasya (which has its own rule)
      const allowed = c.profile === 'common' ? [10, 11, 1, 2, 3, 7, 8] : [10, 11, 1, 2, 7, 8];
      return !allowed.includes(m.index) && `${m.name} is not a month for marriage`;
    },
  },
  {
    id: 'marriage.monthBest', events: ['marriage'], effect: 'prefer', factor: 'month', layer: 'purana', refs: ['NP 56.34.416'],
    when: (s, c) => {
      const m = monthOf(s, c);
      return !m.adhika && [10, 11, 1, 2].includes(m.index) && `${m.name}: one of the best months for marriage`;
    },
  },
  {
    id: 'major.adhika', events: ['marriage', 'upanayana', 'grihaArambha', 'grihaPravesha'], effect: 'reject', factor: 'month', layer: 'handbook', refs: ['MC 1.46-47'],
    when: (s) => s.month.adhika && `${s.month.name}: the Muhurta Chintamani bars major rites in an adhika (intercalary) month`,
  },
  {
    id: 'major.sunInArdra', events: ['marriage', 'upanayana'], effect: 'reject', factor: 'sun', layer: 'purana', refs: ['NP 56.34.417'],
    when: (s) => s.sunNakshatra >= 5 && s.sunNakshatra <= 14 && `The Sun is in ${nak(s.sunNakshatra)}, within ten nakshatras of its entry into Ardra`,
  },
  {
    id: 'marriage.chaturmasya', events: ['marriage'], effect: 'reject', factor: 'month', layer: 'purana', refs: ['NP 56.34.420'],
    when: (s) => inChaturmasya(s) && 'Vishnu’s sleep (chaturmasya), from Ashadha shukla 11 to Kartika shukla 11',
  },
  {
    id: 'marriage.ashtami', events: ['marriage'], effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['NP 56.34.425'],
    when: (s) => n15(s.tithi) === 8 && `${TITHIS[s.tithi]}: the 8th tithi is avoided for marriage`,
  },
  {
    id: 'marriage.lastFive', events: ['marriage'], effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['NP 56.34.425'],
    when: (s) => s.tithi >= 25 && s.tithi < 29 && `${TITHIS[s.tithi]}: one of the last five days of the lunar month`,
  },
  {
    id: 'marriage.weekday', events: ['marriage'], effect: 'reject', factor: 'vara', layer: 'purana', refs: ['NP 56.34.470'],
    when: (s) => (s.vara === 2 || s.vara === 6) && `${WEEKDAY[s.vara]} is avoided for marriage`,
  },
  {
    id: 'marriage.jupiterLeo', events: ['marriage'], effect: 'reject', factor: 'planet', layer: 'purana', refs: ['NP 56.34.418'],
    when: (s) => s.jupiterSign === 4 && 'Jupiter in Leo (Simha Guru)',
  },
  {
    id: 'marriage.abhijit', events: ['marriage'], effect: 'prefer', factor: 'muhurta', layer: 'purana', refs: ['NP 56.34.512-514'],
    when: (s) => s.muhurta.abhijit && !s.muhurta.durmuhurta && 'Abhijit, the noon muhurta: auspicious for marriage',
  },

  // Upanayana
  {
    id: 'upanayana.nakshatra', events: ['upanayana'], effect: 'reject', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.30.356-357', 'BS 98.16'],
    when: (s) => !UPANAYANA_NAK.includes(s.nakshatra) && `${nak(s.nakshatra)} is not one of the upanayana nakshatras`,
  },
  {
    id: 'upanayana.nakshatraGood', events: ['upanayana'], effect: 'prefer', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.30.356-357', 'BS 98.16'],
    when: (s) => UPANAYANA_NAK.includes(s.nakshatra) && `${nak(s.nakshatra)} suits upanayana`,
  },
  {
    id: 'upanayana.month', events: ['upanayana'], effect: 'reject', factor: 'month', layer: 'purana', refs: ['NP 56.30.352-354'],
    when: (s, c) => {
      const m = monthOf(s, c);
      return ![10, 11, 0, 1, 2].includes(m.index) && `${m.name} is outside the five months from Magha`;
    },
  },
  {
    id: 'upanayana.anadhyaya', events: ['upanayana'], effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['NP 56.30.378-379'],
    when: (s) => {
      const n = n15(s.tithi);
      if ([1, 8, 14, 15].includes(n)) return `${TITHIS[s.tithi]}: a non-study day (anadhyaya)`;
      return n === 6 && `${TITHIS[s.tithi]}: the 6th tithi is avoided for upanayana`;
    },
  },
  {
    id: 'upanayana.weekday', events: ['upanayana'], effect: 'reject', factor: 'vara', layer: 'purana', refs: ['NP 56.30.359b-360a'],
    when: (s) => (s.vara === 2 || s.vara === 6) && `${WEEKDAY[s.vara]} is avoided for upanayana`,
  },
  {
    id: 'upanayana.firstThird', events: ['upanayana'], effect: 'reject', factor: 'time', layer: 'purana', refs: ['NP 56.30.360b-361a'],
    when: (s) => !(s.isDay && s.dayFraction < 1 / 3) && 'Upanayana belongs in the first third of the day',
  },
  {
    id: 'upanayana.fromBirth', events: ['upanayana'], effect: 'reject', factor: 'personal', layer: 'purana', refs: ['NP 56.30.358-359a'],
    when: (s) => s.people.map((p) => [10, 16, 18, 23, 25].includes(p.fromBirth) && `${nak(s.nakshatra)} is the ${ordinal(p.fromBirth)} nakshatra from ${poss(p.who)} birth star`),
  },

  // Chudakarana
  {
    id: 'chudakarana.nakshatra', events: ['chudakarana'], effect: 'reject', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.28.337', 'BS 98.12'],
    when: (s) => !CHUDA_NAK.includes(s.nakshatra) && `${nak(s.nakshatra)} is not one of the tonsure nakshatras`,
  },
  {
    id: 'chudakarana.nakshatraGood', events: ['chudakarana'], effect: 'prefer', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.28.337', 'BS 98.12'],
    when: (s) => CHUDA_NAK.includes(s.nakshatra) && `${nak(s.nakshatra)} suits tonsure`,
  },
  {
    id: 'chudakarana.uttarayana', events: ['chudakarana'], effect: 'reject', factor: 'vedic', layer: 'purana', refs: ['NP 56.28.336', 'AGS 1.4.1'],
    when: (s) => s.ayana !== 0 && 'Dakshinayana: tonsure belongs to the sun’s northern course',
  },
  {
    id: 'chudakarana.purnima', events: ['chudakarana'], effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['NP 56.28.336'],
    when: (s) => s.tithi === 14 && 'Purnima is avoided for tonsure',
  },
  {
    id: 'chudakarana.weekday', events: ['chudakarana'], effect: 'reject', factor: 'vara', layer: 'samhita', refs: ['BS 98.13', 'NP 56.28.336'],
    when: (s) => [0, 2, 6].includes(s.vara) && `${WEEKDAY[s.vara]} is avoided for tonsure`,
  },
  {
    id: 'chudakarana.daytime', events: ['chudakarana'], effect: 'reject', factor: 'time', layer: 'samhita', refs: ['BS 98.13', 'NP 56.28.340b-341a'],
    when: (s) => (!s.isDay || s.muhurta.n === 1 || s.muhurta.n === 15) && 'Not at night, dawn or dusk',
  },

  // Annaprashana
  {
    id: 'annaprashana.tithi', events: ['annaprashana'], effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['NP 56.27.331b-332a'],
    when: (s) => {
      const n = n15(s.tithi);
      if ([1, 6, 11].includes(n)) return `${TITHIS[s.tithi]}: a Nanda tithi`;
      return (n === 8 || n === 12) && `${TITHIS[s.tithi]} is avoided for the first feeding`;
    },
  },
  {
    id: 'annaprashana.forenoon', events: ['annaprashana'], effect: 'reject', factor: 'time', layer: 'purana', refs: ['NP 56.27.332b-334'],
    when: (s) => !(s.isDay && s.dayFraction < 0.5) && 'The first feeding belongs in the forenoon',
  },

  // Karnavedha and vidyarambha
  {
    id: 'karnavedha.nakshatra', events: ['karnavedha'], effect: 'prefer', factor: 'nakshatra', layer: 'samhita', refs: ['BS 98.17'],
    when: (s) => [7, 3, 13, 21, 26].includes(s.nakshatra) && `${nak(s.nakshatra)}: named for ear-boring`,
  },
  {
    id: 'vidyarambha.weekday', events: ['vidyarambha'], effect: 'prefer', factor: 'vara', layer: 'samhita', refs: ['BS 104.62'], weight: 1,
    when: (s) => s.vara === 3 && 'Wednesday: the day for learning',
  },

  // House
  {
    id: 'grihaArambha.month', events: ['grihaArambha'], effect: 'reject', factor: 'month', layer: 'purana', refs: ['NP 56.36.558b-559a'],
    when: (s, c) => {
      const m = monthOf(s, c);
      return ![8, 11, 1, 10, 4, 7].includes(m.index) && `${m.name} is not a month for starting construction`;
    },
  },
  {
    id: 'grihaArambha.weekday', events: ['grihaArambha'], effect: 'reject', factor: 'vara', layer: 'purana', refs: ['NP 56.36.576-578'],
    when: (s) => (s.vara === 0 || s.vara === 2) && `${WEEKDAY[s.vara]} is avoided for starting construction`,
  },
  {
    id: 'grihaArambha.karana', events: ['grihaArambha'], effect: 'prefer', factor: 'karana', layer: 'samhita', refs: ['BS 99.6-8'],
    when: (s) => /^(Taitila|Gara)/.test(s.karanaName) && `${s.karanaName} karana: house building`,
  },
  {
    id: 'grihaPravesha.month', events: ['grihaPravesha'], effect: 'prefer', factor: 'month', layer: 'handbook', refs: ['MC 13.1'],
    when: (s, c) => {
      const m = monthOf(s, c);
      return !m.adhika && [10, 11, 1, 2].includes(m.index) && `${m.name}: a month the Muhurta Chintamani gives for entering a new house`;
    },
  },

  // Travel
  {
    id: 'travel.tithi', events: ['travel'], effect: 'reject', factor: 'tithi', layer: 'purana', refs: ['NP 56.37.622'],
    when: (s) => ([6, 8, 12].includes(n15(s.tithi)) || s.tithi === 14 || s.tithi === 0) && `${TITHIS[s.tithi]} is avoided for travel`,
  },
  {
    id: 'travel.weekdayDirection', events: ['travel'], effect: 'reject', factor: 'vara', layer: 'purana', refs: ['NP 56.37.624'],
    when: (s, c) => !!c.direction && VARA_BARS[s.vara] === c.direction && `${WEEKDAY[s.vara]} bars travel to the ${c.direction}`,
  },
  {
    id: 'travel.nakshatraDirection', events: ['travel'], effect: 'reject', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.37.625a'],
    when: (s, c) => !!c.direction && NAK_BARS[c.direction] === s.nakshatra && `${nak(s.nakshatra)} bars travel to the ${c.direction}`,
  },
  {
    id: 'travel.nakshatra', events: ['travel'], effect: 'prefer', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.37.623'],
    when: (s) => TRAVEL_NAK.includes(s.nakshatra) && `${nak(s.nakshatra)}: a travel nakshatra`,
  },
  {
    id: 'travel.anyDirection', events: ['travel'], effect: 'prefer', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.37.625b'], weight: 1,
    when: (s) => ANY_DIRECTION_NAK.includes(s.nakshatra) && `${nak(s.nakshatra)}: good for travel in any direction`,
  },
  {
    id: 'travel.sideways', events: ['travel', 'vehicle'], effect: 'prefer', factor: 'nakshatra', layer: 'purana', refs: ['NP 56.14.173-174'], weight: 1,
    when: (s) => NAKSHATRA_FACING[s.nakshatra] === 'sideways' && `${nak(s.nakshatra)} looks sideways: travel and vehicles`,
  },
  {
    id: 'travel.abhijit', events: ['travel'], effect: 'cancel', factor: 'muhurta', layer: 'purana', refs: ['NP 56.37.650b-651'],
    when: (s, c) => s.muhurta.abhijit && c.direction !== 'south' && 'Abhijit muhurta: good for travel in any direction but south, even when the panchanga is impure',
    cancels: (h) => h.effect !== 'prefer' && ['tithi', 'nakshatra', 'yoga', 'karana', 'vara'].includes(h.factor),
  },

  // Vehicle, business, medicine, general
  {
    id: 'vehicle.friday', events: ['vehicle'], effect: 'prefer', factor: 'vara', layer: 'samhita', refs: ['BS 104.62'], weight: 1,
    when: (s) => s.vara === 5 && 'Friday: conveyances',
  },
  {
    id: 'business.wednesday', events: ['business'], effect: 'prefer', factor: 'vara', layer: 'samhita', refs: ['BS 104.62'], weight: 1,
    when: (s) => s.vara === 3 && 'Wednesday: trade',
  },
  {
    id: 'business.vanija', events: ['business'], effect: 'prefer', factor: 'karana', layer: 'samhita', refs: ['BS 99.6-8'],
    when: (s) => s.karanaName.startsWith('Vanija') && 'Vanija karana: trade',
  },
  {
    id: 'medical.weekday', events: ['medical'], effect: 'prefer', factor: 'vara', layer: 'samhita', refs: ['BS 104.61-62'], weight: 1,
    when: (s) => (s.vara === 0 || s.vara === 5) && `${WEEKDAY[s.vara]}: medicine`,
  },
  {
    id: 'medical.shakuni', events: ['medical'], effect: 'prefer', factor: 'karana', layer: 'samhita', refs: ['BS 99.6-8'],
    when: (s) => s.karanaName.startsWith('Shakuni') && 'Shakuni karana: medicine',
  },
  {
    id: 'general.bava', events: ['general'], effect: 'prefer', factor: 'karana', layer: 'samhita', refs: ['BS 99.6-8'],
    when: (s) => s.karanaName.startsWith('Bava') && 'Bava karana: auspicious works',
  },

  // The lagna (rising sign) and the houses counted from it
  {
    id: 'lagna.marriageSign', events: ['marriage'], effect: 'prefer', factor: 'lagna', layer: 'samhita', refs: ['BS 100'],
    when: (s) => [2, 5, 6].includes(s.lagna) && `${SIGN_NAMES[s.lagna]} rising: one of the marriage lagnas`,
  },
  {
    id: 'lagna.jamitra', events: ['marriage'], effect: 'reject', factor: 'lagna', layer: 'purana', refs: ['NP 56.34.433-434a', 'BS 100'],
    when: (s) => {
      const g = inHouse(s, 7);
      return g.length > 0 && `${names(g)} in the 7th house from the lagna (jamitra)`;
    },
  },
  {
    id: 'lagna.eighth', events: MAJOR, effect: 'reject', factor: 'lagna', layer: 'samhita', refs: ['BS 98.18'],
    when: (s, c) => {
      const g = inHouse(s, 8);
      if (!g.length) return null;
      const kuja = c.event === 'marriage' && g.includes(2);
      const others = g.filter((x) => !(kuja && x === 2));
      const text = kuja ? `Mars in the 8th house from the lagna (Kujashtama)${others.length ? `, with ${names(others)}` : ''}` : `${names(g)} in the 8th house from the lagna`;
      return { text, refs: ['BS 98.18', ...(EIGHTH_REFS[c.event] ?? [])] };
    },
  },
  {
    id: 'lagna.eighthMinor', events: MINOR, effect: 'avoid', factor: 'lagna', layer: 'samhita', refs: ['BS 98.18'],
    when: (s) => {
      const g = inHouse(s, 8);
      return g.length > 0 && `${names(g)} in the 8th house from the lagna`;
    },
  },
  {
    id: 'lagna.twelfth', events: 'all', effect: 'avoid', factor: 'lagna', layer: 'samhita', refs: ['BS 98.18'], weight: 2,
    when: (s) => {
      const g = inHouse(s, 12);
      return g.length > 0 && `${names(g)} in the 12th house from the lagna`;
    },
  },
  {
    id: 'lagna.venusSixth', events: ['marriage'], effect: 'reject', factor: 'lagna', layer: 'purana', refs: ['NP 56.34.434b-478a', 'BS 100'],
    when: (s) => houseOf(s, 5) === 6 && 'Venus in the 6th house from the lagna (Bhrigu-shashtha)',
  },
  {
    id: 'lagna.moonDusthana', events: ['marriage', 'upanayana'], effect: 'reject', factor: 'lagna', layer: 'purana', refs: [],
    when: (s, c) =>
      [6, 8, 12].includes(houseOf(s, 1)) && {
        text: `The Moon in the ${ordinal(houseOf(s, 1))} house from the lagna`,
        refs: c.event === 'upanayana' ? ['NP 56.30.375-377'] : ['NP 56.34.434b-478a', 'BS 100'],
      },
  },
  {
    id: 'lagna.moonGood', events: ['marriage'], effect: 'prefer', factor: 'lagna', layer: 'samhita', refs: ['BS 100'], weight: 3,
    when: (s) => [2, 3, 11].includes(houseOf(s, 1)) && `The Moon in the ${ordinal(houseOf(s, 1))} house from the lagna`,
  },
  {
    id: 'lagna.kartari', events: ['marriage'], effect: 'reject', factor: 'lagna', layer: 'purana', refs: ['NP 56.34.450b-451a'],
    when: (s) => {
      const before = inHouse(s, 12, MALEFICS);
      const after = inHouse(s, 2, MALEFICS);
      return before.length > 0 && after.length > 0 && `The lagna is hemmed in by malefics (kartari): ${names(before)} in the 12th, ${names(after)} in the 2nd`;
    },
  },
  {
    id: 'lagna.moonWithPlanet', events: ['marriage'], effect: 'reject', factor: 'planet', layer: 'purana', refs: ['NP 56.34.454b-460a'],
    when: (s) => {
      const g = ALL_GRAHAS.filter((x) => x !== 1 && s.signs[x] === s.signs[1]);
      return g.length > 0 && `The Moon is in one sign with ${names(g)}`;
    },
  },
  {
    id: 'lagna.malefics3611', events: 'all', effect: 'prefer', factor: 'lagna', layer: 'samhita', refs: ['BS 98.18'], weight: 2,
    when: (s) => {
      const g = MALEFICS.filter((x) => [3, 6, 11].includes(houseOf(s, x)));
      return g.length > 0 && `${names(g)} in the 3rd, 6th or 11th house, where malefics help`;
    },
  },
  {
    id: 'lagna.beneficKendra', events: 'all', effect: 'prefer', factor: 'lagna', layer: 'samhita', refs: ['BS 98.18'], weight: 3,
    when: (s) => {
      const g = [4, 5].filter((x) => [1, 4, 7, 10].includes(houseOf(s, x)));
      return g.length > 0 && `${names(g)} in the lagna or a kendra`;
    },
  },
  {
    id: 'lagna.fixedForHouse', events: ['grihaArambha', 'grihaPravesha'], effect: 'prefer', factor: 'lagna', layer: 'samhita', refs: ['BS 98.18'],
    when: (s) => s.lagna % 3 === 1 && `${SIGN_NAMES[s.lagna]} rising: a fixed sign, for building or entering a house`,
  },
  {
    id: 'lagna.gandanta', events: MAJOR, effect: 'reject', factor: 'lagna', layer: 'purana', refs: ['NP 56.34.448'],
    when: (s) => s.lagnaGandanta && 'Lagna gandanta: the junction of Cancer-Leo, Scorpio-Sagittarius or Pisces-Aries',
  },
  {
    id: 'lagna.gandantaMinor', events: MINOR, effect: 'avoid', factor: 'lagna', layer: 'purana', refs: ['NP 56.34.448'],
    when: (s) => s.lagnaGandanta && 'Lagna gandanta: the junction of Cancer-Leo, Scorpio-Sagittarius or Pisces-Aries',
  },
  {
    id: 'lagna.ashtama', events: MAJOR, effect: 'reject', factor: 'personal', layer: 'purana', refs: ['NP 56.34.460b-463a'],
    when: (s) =>
      s.people.flatMap((p) => [
        p.lagnaFromLagna === 8 && `${SIGN_NAMES[s.lagna]} rising is the 8th sign from ${poss(p.who)} birth lagna`,
        p.lagnaFromMoon === 8 && `${SIGN_NAMES[s.lagna]} rising is the 8th sign from ${poss(p.who)} Moon sign`,
      ]),
  },
  {
    id: 'annaprashana.tenth', events: ['annaprashana'], effect: 'reject', factor: 'lagna', layer: 'purana', refs: ['NP 56.27.332b-334'],
    when: (s) => {
      const g = inHouse(s, 10);
      return g.length > 0 && `${names(g)} in the 10th house: the first feeding wants it empty`;
    },
  },
  {
    id: 'upanayana.beneficsDusthana', events: ['upanayana'], effect: 'avoid', factor: 'lagna', layer: 'purana', refs: ['NP 56.30.375-377'],
    when: (s) => {
      const g = BENEFICS.filter((x) => [6, 8, 12].includes(houseOf(s, x)));
      return g.length > 0 && `${names(g)} in the 6th, 8th or 12th house`;
    },
  },
  {
    id: 'grihaArambha.maleficLagna', events: ['grihaArambha'], effect: 'reject', factor: 'lagna', layer: 'purana', refs: ['NP 56.36.576-578'],
    when: (s) => {
      const g = inHouse(s, 1, MALEFICS);
      return g.length > 0 && `${names(g)} in the lagna: construction wants it free of malefics`;
    },
  },
  {
    id: 'karnavedha.jupiterRising', events: ['karnavedha'], effect: 'prefer', factor: 'lagna', layer: 'samhita', refs: ['BS 98.17'],
    when: (s) => houseOf(s, 4) === 1 && 'Jupiter rising: named for ear-boring',
  },
  {
    id: 'karnavedha.benefics311', events: ['karnavedha'], effect: 'prefer', factor: 'lagna', layer: 'samhita', refs: ['BS 98.17'], weight: 2,
    when: (s) => {
      const g = BENEFICS.filter((x) => [3, 11].includes(houseOf(s, x)));
      return g.length > 0 && `${names(g)} in the 3rd or 11th house`;
    },
  },

  // Godhuli: the evening lagna
  {
    id: 'marriage.godhuli', events: ['marriage'], effect: 'cancel', factor: 'lagna', layer: 'samhita', refs: ['BS 103.13', 'NP 56.34.512-513a'],
    when: (s) => s.godhuli && 'Godhuli, the evening lagna: the tithi, nakshatra, yoga and karana need not be checked',
    cancels: (h) => (h.effect === 'reject' || h.effect === 'avoid') && ['tithi', 'nakshatra', 'yoga', 'karana'].includes(h.factor),
  },
  {
    id: 'marriage.godhuliGood', events: ['marriage'], effect: 'prefer', factor: 'lagna', layer: 'samhita', refs: ['BS 103.13'],
    when: (s) => s.godhuli && 'Godhuli: the best hour for marriage',
  },

  // Jupiter and Venus
  {
    id: 'planet.set', events: ['marriage', 'upanayana', 'chudakarana', 'namakarana'], effect: 'reject', factor: 'planet', layer: 'purana', refs: ['NP 56.34.418-419', 'SS 9.6-9'],
    when: (s, c) =>
      (['Jupiter', 'Venus'] as const).map((g) => s.set[g] && { text: `${g} is set: too close to the Sun to be seen`, refs: [SET_REFS[c.event] ?? 'NP 56.34.418-419', 'SS 9.6-9'] }),
  },
  {
    id: 'planet.youthAge', events: ['marriage'], effect: 'reject', factor: 'planet', layer: 'purana', refs: ['NP 56.34.418-419'],
    when: (s) =>
      (['Jupiter', 'Venus'] as const).flatMap((g) => [
        s.infancy[g] && !s.set[g] && `${g} is in its infancy, just risen after setting`,
        s.oldAge[g] && !s.set[g] && `${g} is in its old age, about to set`,
      ]),
  },

  // Eclipses
  {
    id: 'eclipse.after', events: ['marriage'], effect: 'reject', factor: 'planet', layer: 'purana', refs: ['NP 56.34.423'],
    when: (s) => (s.eclipseAfter === 'total' ? 'Within a week of a total eclipse seen here' : s.eclipseAfter === 'partial' ? 'Within three days of a partial eclipse seen here' : null),
  },
  {
    id: 'eclipse.nakshatra', events: ['marriage'], effect: 'reject', factor: 'planet', layer: 'purana', refs: ['NP 56.34.472'],
    when: (s) => s.eclipseNakshatra && `${nak(s.nakshatra)} was the nakshatra of an eclipse in the last six months`,
  },

  // Nakshatra faults caused by planets (marriage)
  {
    id: 'marriage.latta', events: ['marriage'], effect: 'reject', factor: 'planet', layer: 'purana', refs: ['NP 56.34.484b-485a'],
    when: (s) =>
      LATTA.filter(([g, kick]) => (s.naks[g] + kick + 27) % 27 === s.nakshatra).map(
        ([g, kick]) => `${GRAHA_NAMES[g]} kicks ${nak(s.nakshatra)}, the ${ordinal(Math.abs(kick) + 1)} nakshatra ${kick > 0 ? 'ahead of' : 'behind'} it (latta)`,
      ),
  },
  {
    id: 'marriage.kruraSamyuta', events: ['marriage'], effect: 'reject', factor: 'planet', layer: 'purana', refs: ['NP 56.34.473-474'],
    when: (s) => {
      const g = MALEFICS.filter((x) => s.naks[x] === s.nakshatra);
      return g.length > 0 && `${nak(s.nakshatra)} holds ${names(g)}: a nakshatra joined by a malefic`;
    },
  },

  // ---------------------------------------------------------------- the Muhurta Chintamani (Joshi ed.)
  // Faults of the later handbook are cautions: MC itself lifts them with a siddhi or Ravi yoga, a strong
  // Moon or lagna (MC 1.27, 1.41-42), and some teachers count them only for travel (MC 1.41).
  {
    id: 'mc.dagdhaTithi', events: 'all', effect: 'avoid', factor: 'vara', layer: 'handbook', refs: ['MC 1.8'],
    when: (s) => {
      const n = n15(s.tithi);
      return [
        DAGDHA_TITHI[s.vara] === n && `${TITHIS[s.tithi]} on a ${WEEKDAY[s.vara]} is a dagdha (burnt) tithi`,
        VISHA_TITHI[s.vara] === n && `${TITHIS[s.tithi]} on a ${WEEKDAY[s.vara]} is a visha (poison) tithi`,
        HUTASHANA_TITHI[s.vara] === n && `${TITHIS[s.tithi]} on a ${WEEKDAY[s.vara]} is a hutashana (fire) tithi`,
      ];
    },
  },
  {
    id: 'mc.krakacha', events: 'all', effect: 'avoid', factor: 'vara', layer: 'handbook', refs: ['MC 1.6'],
    when: (s) => {
      const n = n15(s.tithi);
      if (isKrakacha(n, s.vara)) return `Krakacha: ${TITHIS[s.tithi]} on a ${WEEKDAY[s.vara]} (tithi and weekday make 13)`;
      return isSamvartaka(n, s.vara) && `Samvartaka: ${TITHIS[s.tithi]} on a ${WEEKDAY[s.vara]}`;
    },
  },
  {
    id: 'mc.varaNakshatra', events: 'all', effect: 'avoid', factor: 'vara', layer: 'handbook', refs: ['MC 1.5'],
    when: (s) => VARA_BAD_NAKSHATRA[s.vara] === s.nakshatra && `${nak(s.nakshatra)} on a ${WEEKDAY[s.vara]} is a bad weekday-nakshatra pair`,
  },
  {
    id: 'mc.yamaghanta', events: 'all', effect: 'avoid', factor: 'vara', layer: 'handbook', refs: ['MC 1.9'],
    when: (s, c) => c.event !== 'travel' && YAMAGHANTA_NAKSHATRA[s.vara] === s.nakshatra && `Yamaghanta: ${nak(s.nakshatra)} on a ${WEEKDAY[s.vara]}`,
  },
  {
    id: 'mc.yamaghantaTravel', events: ['travel'], effect: 'reject', factor: 'vara', layer: 'handbook', refs: ['MC 1.9'],
    when: (s) => YAMAGHANTA_NAKSHATRA[s.vara] === s.nakshatra && `Yamaghanta: ${nak(s.nakshatra)} on a ${WEEKDAY[s.vara]}, always avoided for travel`,
  },
  {
    id: 'mc.tithiNakshatra', events: 'all', effect: 'avoid', factor: 'nakshatra', layer: 'handbook', refs: ['MC 1.11-13'],
    when: (s) => TITHI_NAKSHATRA_BAD[n15(s.tithi)]?.includes(s.nakshatra) && `${nak(s.nakshatra)} on ${TITHIS[s.tithi]}: a tithi-nakshatra pair to avoid`,
  },
  {
    id: 'mc.anandadi', events: 'all', effect: 'avoid', factor: 'yoga', layer: 'handbook', refs: ['MC 1.23-26'],
    when: (s) => {
      const y = anandadiIndex(s.vara, s.nak28);
      const g = ANANDADI_BAD[y];
      if (g === undefined) return null;
      const name = `${ANANDADI[y]} yoga (Anandadi ${y + 1}: ${s.nak28 === 21 ? 'Abhijit' : nak(s.nakshatra)} on a ${WEEKDAY[s.vara]})`;
      return g === 60 ? `${name}: avoided throughout` : `${name}: if the work can’t wait, MC avoids only its first ${g} ghati${g > 1 ? 's' : ''}`;
    },
  },
  {
    id: 'mc.weekdayMuhurta', events: 'all', effect: 'avoid', factor: 'muhurta', layer: 'handbook', refs: ['MC 1.37'],
    when: (s) =>
      s.muhurta.part === 'day' &&
      weekdayMuhurtaFaults(s.vara).filter((f) => f.n === s.muhurta.n).map((f) => `${f.name}: day muhurta ${f.n} on a ${WEEKDAY[s.vara]}`),
  },
  {
    id: 'mc.siddhiException', events: ['grihaPravesha', 'travel', 'marriage'], effect: 'avoid', factor: 'vara', layer: 'handbook', refs: ['MC 1.22'],
    when: (s, c) =>
      SIDDHI_EXCEPTIONS.filter((x) => x.event === c.event && x.vara === s.vara && x.nakshatra === s.nakshatra).map(
        (x) => `${x.text}: a siddhi yoga, but barred for this event`,
      ),
  },
  {
    id: 'mc.sarvarthaSiddhi', events: 'all', effect: 'prefer', factor: 'nakshatra', layer: 'handbook', refs: ['MC 1.28-29'],
    when: (s, c) =>
      SARVARTHA_SIDDHI[s.vara].includes(s.nakshatra) &&
      !SIDDHI_EXCEPTIONS.some((x) => x.event === c.event && x.vara === s.vara && x.nakshatra === s.nakshatra) &&
      `Sarvartha siddhi yoga: ${nak(s.nakshatra)} on a ${WEEKDAY[s.vara]}`,
  },
  {
    id: 'mc.raviYoga', events: 'all', effect: 'prefer', factor: 'sun', layer: 'handbook', refs: ['MC 1.27'],
    when: (s) => {
      const k = raviYogaCount(s.sunNakshatra, s.nakshatra);
      return RAVI_YOGA_COUNTS.includes(k) && `Ravi yoga: the Moon’s nakshatra is ${ordinal(k)} from the Sun’s`;
    },
  },
  {
    id: 'mc.pushkaraGain', events: ['business', 'vehicle'], effect: 'prefer', factor: 'nakshatra', layer: 'handbook', refs: ['MC 2.50'],
    when: (s) => {
      const p = pushkara(n15(s.tithi), s.vara, s.nakshatra);
      return p > 0 && `${p === 3 ? 'Tripushkara' : 'Dvipushkara'} yoga: what is gained comes ${p === 3 ? 'threefold' : 'twofold'}`;
    },
  },
  {
    id: 'mc.pushkaraLoss', events: ['medical'], effect: 'avoid', factor: 'nakshatra', layer: 'handbook', refs: ['MC 2.50'],
    when: (s) => {
      const p = pushkara(n15(s.tithi), s.vara, s.nakshatra);
      return p > 0 && `${p === 3 ? 'Tripushkara' : 'Dvipushkara'} yoga: a loss repeats ${p === 3 ? 'three times' : 'twice'}`;
    },
  },
  {
    id: 'mc.panchakaSouth', events: ['travel'], effect: 'reject', factor: 'nakshatra', layer: 'handbook', refs: ['MC 2.48'],
    when: (s, c) => c.direction === 'south' && [10, 11].includes(s.moonSign) && `Panchaka (the Moon in ${SIGN_NAMES[s.moonSign]}): no journey to the south`,
  },
  {
    id: 'mc.panchakaHouse', events: ['grihaArambha'], effect: 'avoid', factor: 'nakshatra', layer: 'handbook', refs: ['MC 2.48'],
    when: (s) => [10, 11].includes(s.moonSign) && `Panchaka (the Moon in ${SIGN_NAMES[s.moonSign]}): the text bars roofing a house and gathering wood`,
  },
  // Exceptions (MC 1.27, 1.41, 1.42)
  {
    id: 'mc.raviYogaLifts', events: 'all', effect: 'cancel', factor: 'sun', layer: 'handbook', refs: ['MC 1.27'],
    when: (s) => RAVI_YOGA_COUNTS.includes(raviYogaCount(s.sunNakshatra, s.nakshatra)) && 'Ravi yoga lifts the faults of the later handbook',
    cancels: (h) => h.layer === 'handbook' && h.effect === 'avoid',
  },
  {
    id: 'mc.siddhiLifts', events: 'all', effect: 'cancel', factor: 'nakshatra', layer: 'handbook', refs: ['MC 1.42'],
    when: (s, c) =>
      SARVARTHA_SIDDHI[s.vara].includes(s.nakshatra) &&
      !SIDDHI_EXCEPTIONS.some((x) => x.event === c.event && x.vara === s.vara && x.nakshatra === s.nakshatra) &&
      'A siddhi yoga overrides the bad tithi and weekday yogas',
    cancels: (h) => ['mc.dagdhaTithi', 'mc.krakacha', 'mc.varaNakshatra', 'mc.yamaghanta', 'mc.tithiNakshatra', 'mc.anandadi'].includes(h.id),
  },
  {
    id: 'mc.moonLifts', events: 'all', effect: 'cancel', factor: 'personal', layer: 'handbook', refs: ['MC 1.41'],
    when: (s) => s.people.length > 0 && s.people.every((p) => CHANDRA_BALA_GOOD.includes(p.house)) && 'A strong Moon (chandra bala) lifts the mrityu, krakacha, dagdha and visha yogas',
    cancels: (h) => ['mc.dagdhaTithi', 'mc.krakacha'].includes(h.id) || (h.id === 'mc.anandadi' && h.text.startsWith('Mrityu')),
  },

  // ---------------------------------------------------------------- regional rules (only when a region is chosen)
  // MC 1.18: the month's shunya tithis and lagnas are faults in Madhyadesha only; MC 1.40: Holashtaka by the
  // Beas, Ravi and Sutlej and at Pushkar. The month tables are read in Madhyadesha's full-moon months.
  {
    id: 'region.shunya', events: 'all', effect: 'avoid', factor: 'month', layer: 'handbook', refs: ['MC 1.10-18'],
    when: (s, c) => {
      if (c.region !== 'north') return null;
      const m = purnimantaMonth(s.month.index, s.tithi);
      const name = `${MONTH_NAMES[m]} (full-moon month)`;
      return [
        isShunyaTithi(m, s.tithi) && { text: `${TITHIS[s.tithi]} is a shunya (empty) tithi of ${name}`, refs: ['MC 1.10-11', 'MC 1.18'] },
        SHUNYA_NAKSHATRA[m].includes(s.nakshatra) && { text: `${nak(s.nakshatra)} is a shunya nakshatra of ${name}`, refs: ['MC 1.14-15', 'MC 1.18'] },
        SHUNYA_RASHI[m] === s.lagna && { text: `${SIGN_NAMES[s.lagna]} rising is a shunya sign of ${name}`, refs: ['MC 1.16', 'MC 1.18'] },
        DAGDHA_LAGNA[n15(s.tithi)]?.includes(s.lagna) && { text: `${SIGN_NAMES[s.lagna]} rising is a dagdha lagna on ${TITHIS[s.tithi]}`, refs: ['MC 1.17', 'MC 1.18'] },
      ];
    },
  },
  {
    id: 'region.holashtaka', events: 'all', effect: 'avoid', factor: 'month', layer: 'handbook', refs: ['MC 1.40'],
    when: (s, c) => c.region === 'north' && isHolashtaka(s.month.index, s.month.adhika, s.tithi) && 'Holashtaka, the eight days before Holi (kept in the Punjab and at Pushkar)',
  },
  {
    id: 'region.kharmas', events: 'all', effect: 'avoid', factor: 'sun', layer: 'regional', refs: ['Regional'],
    when: (s, c) => c.region === 'north' && [8, 11].includes(s.sunSign) && `Kharmas: the Sun in ${SIGN_NAMES[s.sunSign]} (North Indian custom)`,
  },
  {
    id: 'region.rahuKalam', events: 'all', effect: 'avoid', factor: 'time', layer: 'regional', refs: ['Regional'],
    when: (s, c) =>
      c.region === 'south' &&
      s.eighth.part === 'day' && [
        RAHU_KALAM[s.vara] === s.eighth.n && 'Rahu kalam (South Indian custom)',
        YAMAGANDA[s.vara] === s.eighth.n && 'Yamaganda (South Indian custom)',
        GULIKA_KALAM[s.vara] === s.eighth.n && 'Gulika kalam (South Indian custom)',
      ],
  },
  {
    id: 'region.choghadiya', events: 'all', effect: 'avoid', factor: 'time', layer: 'regional', refs: ['Regional'],
    when: (s, c) => {
      if (c.region !== 'west') return null;
      const ch = choghadiya(s.vara, s.eighth.part, s.eighth.n);
      return CHOGHADIYA_BAD.includes(ch) && `${ch} choghadiya (West Indian custom)`;
    },
  },

  // Personal: each person's birth Moon
  {
    id: 'personal.chandrashtama', events: 'all', effect: 'reject', factor: 'personal', layer: 'samhita', refs: ['BS 104.4', 'NP 56.34.460b-463a'],
    when: (s) => s.people.map((p) => p.house === 8 && `The Moon is in the 8th from ${poss(p.who)} Moon sign (chandrashtama)`),
  },
  {
    id: 'personal.chandraBala', events: 'all', effect: 'prefer', factor: 'personal', layer: 'samhita', refs: ['BS 104.4'],
    when: (s) => s.people.map((p) => CHANDRA_BALA_GOOD.includes(p.house) && `Chandra bala for ${p.who}: the Moon in house ${p.house}`),
  },
  {
    id: 'personal.chandraWeak', events: 'all', effect: 'avoid', factor: 'personal', layer: 'samhita', refs: ['BS 104.4'],
    when: (s) => s.people.map((p) => !CHANDRA_BALA_GOOD.includes(p.house) && p.house !== 8 && `Weak chandra bala for ${p.who}: the Moon in house ${p.house}`),
  },
  {
    id: 'personal.tara', events: 'all', effect: 'remedy', factor: 'personal', layer: 'purana', refs: ['NP 56.21.285-287a'],
    when: (s, c) =>
      s.people.map(
        (p) => p.tara in TARA_REMEDY && !(p.tara === 0 && EVENTS[c.event].birthTaraOk) && `${TARA_NAMES[p.tara]} tara for ${p.who}: the remedy is a gift of ${TARA_REMEDY[p.tara]} to Brahmins`,
      ),
  },
];

/** The rules that apply to an event. */
export const rulesFor = (event: EventId) => RULES.filter((r) => r.events === 'all' || r.events.includes(event));

/** Evaluate every rule for one moment. Cancellations are applied. */
export function evaluate(s: MomentState, c: RuleContext, rules: Rule[]): Hit[] {
  let hits: Hit[] = [];
  const cancelling: Rule[] = [];
  const relaxed = (c.profile === 'common' && COMMON_CAUTIONS[c.event]) || [];
  for (const r of rules) {
    const out = r.when(s, c);
    const soften = r.effect === 'reject' && relaxed.includes(r.id);
    for (const f of Array.isArray(out) ? out : [out]) {
      if (!f) continue;
      let text = typeof f === 'string' ? f : f.text;
      if (soften) text += ' (a ban in the classical texts; a caution in common practice)';
      const refs = typeof f === 'string' ? r.refs : f.refs ?? r.refs;
      hits.push({ id: r.id, effect: soften ? 'avoid' : r.effect, factor: r.factor, text, refs, layer: r.layer, weight: r.weight ?? FACTOR_WEIGHT[r.factor], checked: r.checked ?? true });
      if (r.effect === 'cancel') cancelling.push(r);
    }
  }
  for (const r of cancelling) if (r.cancels) hits = hits.filter((h) => !r.cancels!(h));
  return hits;
}
