// The events the Muhurta tab can time, with the notes the texts attach to them.

import type { NakClass } from './tables';

export const EVENT_IDS = [
  'general', 'marriage', 'upanayana', 'chudakarana', 'namakarana', 'annaprashana', 'karnavedha',
  'vidyarambha', 'grihaArambha', 'grihaPravesha', 'travel', 'vehicle', 'business', 'medical',
] as const;
export type EventId = (typeof EVENT_IDS)[number];

export type Direction = 'east' | 'south' | 'west' | 'north';
export const DIRECTIONS: Direction[] = ['east', 'south', 'west', 'north'];

export interface EventDef {
  id: EventId;
  label: string;
  group: 'General' | 'Marriage' | 'Samskaras' | 'Home' | 'Travel' | 'Work and health';
  /** A major rite: the Vedic core preferences apply and sankranti and gandanta are rejected outright */
  major: boolean;
  /** Nakshatra classes whose nakshatras (and muhurtas) suit the event */
  classes: NakClass[];
  /** Asks for a second person (the couple) */
  partner?: boolean;
  /** Asks for the direction of travel */
  direction?: boolean;
  /** The birth nakshatra is acceptable (NP 56.28.338) */
  birthTaraOk?: boolean;
  note?: string;
}

const AUSPICIOUS: NakClass[] = ['fixed', 'soft', 'light', 'movable'];

export const EVENTS: Record<EventId, EventDef> = {
  general: { id: 'general', label: 'General auspicious work', group: 'General', major: false, classes: AUSPICIOUS },
  marriage: {
    id: 'marriage', label: 'Marriage (vivaha)', group: 'Marriage', major: true, classes: ['fixed', 'soft', 'light'], partner: true,
    note: 'Checked: the lagna (7th and 8th houses, Mars in the 8th, Venus in the 6th, the Moon, kartari, Godhuli), Jupiter and Venus setting with their infancy and old age, eclipses, latta. Not yet: the lagna’s six divisions, the navamsha fault, and the vedha and ekargala diagrams. The classical rules are stricter than most published lists; set Rules to Common practice to follow those.',
  },
  upanayana: {
    id: 'upanayana', label: 'Upanayana (sacred thread)', group: 'Samskaras', major: true, classes: AUSPICIOUS,
    note: 'Age: a Brahmin boy in his 8th year (or the 8th from conception), a Kshatriya in his 11th, a Vaishya in his 12th (Asvalayana Grihya Sutra 1.19). Check the age yourself.',
  },
  chudakarana: {
    id: 'chudakarana', label: 'Chudakarana (first haircut, mundan)', group: 'Samskaras', major: true, classes: ['light', 'soft', 'movable'], birthTaraOk: true,
    note: 'Age: in the 1st year or before the end of the 3rd (Paraskara Grihya Sutra 2.1), or in the 3rd or 5th year by family custom (Narada Purana 56.28).',
  },
  namakarana: {
    id: 'namakarana', label: 'Namakarana (naming)', group: 'Samskaras', major: true, classes: AUSPICIOUS,
    note: 'Usually done when the birth impurity ends, by family custom (Narada Purana 56.26). These rules are for when it is held later.',
  },
  annaprashana: {
    id: 'annaprashana', label: 'Annaprashana (first solid food)', group: 'Samskaras', major: true, classes: AUSPICIOUS, birthTaraOk: true,
    note: 'Boys in the 6th or 8th month, girls in the 5th or 7th (Narada Purana 56.27).',
  },
  karnavedha: { id: 'karnavedha', label: 'Karnavedha (ear piercing)', group: 'Samskaras', major: true, classes: ['light', 'soft', 'fixed'] },
  vidyarambha: { id: 'vidyarambha', label: 'Vidyarambha (start of learning)', group: 'Samskaras', major: false, classes: ['light', 'soft'], birthTaraOk: true },
  grihaArambha: { id: 'grihaArambha', label: 'Start of house construction', group: 'Home', major: true, classes: ['soft', 'fixed', 'light'] },
  grihaPravesha: {
    id: 'grihaPravesha', label: 'Griha pravesha (entering a new house)', group: 'Home', major: true, classes: ['fixed', 'soft'],
    note: 'The Narada Purana gives no panchanga rules for the entry itself: enter a finished house, with the rites (56.36.619). The months and nakshatras come from the Muhurta Chintamani (13.1): Magha, Phalguna, Vaishakha or Jyeshtha, with a fixed or soft nakshatra.',
  },
  travel: {
    id: 'travel', label: 'Travel (yatra)', group: 'Travel', major: false, classes: ['movable', 'light'], direction: true,
    note: 'Pick the direction of travel to apply the weekday and nakshatra direction rules. Not checked yet: Venus facing the direction of travel.',
  },
  vehicle: { id: 'vehicle', label: 'Buying a vehicle', group: 'Work and health', major: false, classes: ['light', 'movable'] },
  business: { id: 'business', label: 'Business start, trade, contracts', group: 'Work and health', major: false, classes: ['light', 'fixed'] },
  medical: { id: 'medical', label: 'Starting medical treatment', group: 'Work and health', major: false, classes: ['light'] },
};

export const isEventId = (id: unknown): id is EventId => typeof id === 'string' && (EVENT_IDS as readonly string[]).includes(id);
