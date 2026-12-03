// The 30 muhurtas of a Vedic day: 15 from sunrise to sunset and 15 from sunset to
// the next sunrise, so they lengthen and shorten with the seasons (NP 56.17.226b-227a).
// Deities: NP 56.17.224b-226a and Iyer's Appendix 9 to Brihat Samhita ch. 99.
// Each muhurta is paired with the nakshatra of the same deity (NP 56.17.229 lets a
// nakshatra's rite be done in its deity's muhurta), and takes that nakshatra's class.

import type { DayFrame } from './timeline';
import { NAKSHATRA_CLASS, type NakClass } from './tables';

export interface MuhurtaSlot {
  /** 1-15 within the day or the night */
  n: number;
  part: 'day' | 'night';
  start: number;
  end: number;
  deity: string;
  /** Nakshatra index of the same deity; -1 for Abhijit */
  nakshatra: number;
  cls: NakClass | 'abhijit';
  /** The 8th day muhurta, around local noon (NP 56.34.513b-514) */
  abhijit?: boolean;
  /** Barred on this weekday (NP 56.17.227b-228) */
  durmuhurta?: boolean;
  /** Night muhurtas 1, 2, 6 and 7 are rejected for auspicious work (BS Appendix 9) */
  rejected?: boolean;
}

/** [deity, nakshatra index] for day muhurtas 1-15. */
const DAY: [string, number][] = [
  ['Rudra', 5], ['Sarpa', 8], ['Mitra', 16], ['Pitaras', 9], ['Vasus', 22],
  ['Apah', 19], ['Vishvedevas', 20], ['Vidhi (Abhijit)', -1], ['Brahma', 3], ['Indra', 17],
  ['Indragni', 15], ['Nirriti', 18], ['Varuna', 23], ['Aryaman', 11], ['Bhaga', 10],
];

/** [deity, nakshatra index] for night muhurtas 1-15. */
const NIGHT: [string, number][] = [
  ['Shiva', 5], ['Aja Ekapad', 24], ['Ahirbudhnya', 25], ['Pushan', 26], ['Ashvins', 0],
  ['Yama', 1], ['Agni', 2], ['Dhatri', 3], ['Soma', 4], ['Aditi', 6],
  ['Brihaspati', 7], ['Vishnu', 21], ['Arka', 12], ['Tvashtr', 13], ['Vayu', 14],
];

/**
 * Muhurtas barred on each weekday (0 = Sunday), NP 56.17.227b-228. The text names
 * them by nakshatra; here they're mapped to the muhurta of the same deity.
 * Rohini could also be night 8 (Dhatri); day 9 is used, as almanacs do.
 */
export const DURMUHURTA: Record<number, { part: 'day' | 'night'; n: number }[]> = {
  0: [{ part: 'day', n: 14 }],                           // Uttara Phalguni (Aryaman)
  1: [{ part: 'day', n: 9 }, { part: 'day', n: 12 }],    // Rohini, Mula
  2: [{ part: 'day', n: 4 }, { part: 'night', n: 7 }],   // Magha, Krittika
  3: [{ part: 'day', n: 8 }],                            // Abhijit
  4: [{ part: 'day', n: 12 }],                           // Mula
  5: [{ part: 'day', n: 4 }, { part: 'day', n: 9 }],     // Magha, Rohini
  6: [{ part: 'day', n: 2 }],                            // Ashlesha
};

const NIGHT_REJECTED = [1, 2, 6, 7];

export function muhurtasForDay(frame: DayFrame): MuhurtaSlot[] {
  const slots: MuhurtaSlot[] = [];
  const barred = DURMUHURTA[frame.vara] ?? [];
  const add = (part: 'day' | 'night', from: number, to: number, table: [string, number][]) => {
    const len = (to - from) / 15;
    table.forEach(([deity, nak], i) => {
      const n = i + 1;
      const slot: MuhurtaSlot = {
        n,
        part,
        start: Math.round(from + i * len),
        end: Math.round(from + (i + 1) * len),
        deity,
        nakshatra: nak,
        cls: nak < 0 ? 'abhijit' : NAKSHATRA_CLASS[nak],
      };
      if (part === 'day' && n === 8) slot.abhijit = true;
      if (barred.some((b) => b.part === part && b.n === n)) slot.durmuhurta = true;
      if (part === 'night' && NIGHT_REJECTED.includes(n)) slot.rejected = true;
      slots.push(slot);
    });
  };
  add('day', frame.sunrise, frame.sunset, DAY);
  add('night', frame.sunset, frame.nextSunrise, NIGHT);
  return slots;
}
