// Lunar months, adhika masa, fortnights, ayana and ritu, all from a handful of
// exact crossings (new moons and the Sun's sign changes), never from sampling.

import { elongation, jdToMs, msToJd, sunLongitude } from './astro';
import { nextCrossing, prevCrossing, segments, type Segment } from './timeline';
import { MONTH_NAMES, ayanaOfSunSign, rituOfMonth } from './tables';

export interface LunarMonth {
  start: number;
  end: number;
  /** 0 = Chaitra ... 11 = Phalguna */
  index: number;
  name: string;
  /** No sankranti inside: an intercalary month, named after the month that follows */
  adhika: boolean;
  /** Two sankrantis inside: the next month's name is skipped (kshaya masa) */
  kshayaAfter: boolean;
  ritu: number;
}

const sunSignAt = (jd: number) => Math.floor(sunLongitude(jd).a / 30);

/** New moons from the last one at or before jdStart to the first one after jdEnd. */
export function newMoons(jdStart: number, jdEnd: number): number[] {
  const list = [prevCrossing(elongation, jdStart, 0)];
  while (list[list.length - 1] <= jdEnd) list.push(nextCrossing(elongation, list[list.length - 1] + 1, 0));
  return list;
}

/**
 * Amanta lunar months overlapping [jdStart, jdEnd]. A month runs from new moon to
 * new moon and takes its name from the Sun's sign at the new moon that starts it
 * (Sun in Pisces → Chaitra). If both of its new moons fall in the same sign there
 * was no sankranti inside, so it's adhika.
 */
export function lunarMonths(jdStart: number, jdEnd: number): LunarMonth[] {
  const nm = newMoons(jdStart, jdEnd);
  const signs = nm.map(sunSignAt);
  const months: LunarMonth[] = [];
  for (let i = 0; i < nm.length - 1; i++) {
    const index = (signs[i] + 1) % 12;
    const adhika = signs[i] === signs[i + 1];
    months.push({
      start: jdToMs(nm[i]),
      end: jdToMs(nm[i + 1]),
      index,
      name: adhika ? `Adhika ${MONTH_NAMES[index]}` : MONTH_NAMES[index],
      adhika,
      kshayaAfter: (signs[i + 1] - signs[i] + 12) % 12 === 2,
      ritu: rituOfMonth(index),
    });
  }
  return months;
}

/** Purnimanta name for a moment: in the dark fortnight the month is already named after the next amanta month. */
export function purnimantaName(month: LunarMonth, krishnaPaksha: boolean): string {
  if (!krishnaPaksha || month.adhika) return month.name;
  return MONTH_NAMES[(month.index + 1) % 12];
}

/** Bright (index 0) and dark (index 1) fortnights. */
export const pakshaSegments = (jdStart: number, jdEnd: number) => segments(elongation, 180, 2, jdStart, jdEnd);

/** Sidereal Sun signs; each boundary is a sankranti. */
export const sunSignSegments = (jdStart: number, jdEnd: number) => segments(sunLongitude, 30, 12, jdStart, jdEnd);

/** Merge neighbours that map to the same value. */
function mergeBy(list: Segment[], map: (s: Segment) => number): Segment[] {
  const out: Segment[] = [];
  for (const s of list) {
    const index = map(s);
    const last = out[out.length - 1];
    if (last && last.index === index) last.end = s.end;
    else out.push({ start: s.start, end: s.end, index });
  }
  return out;
}

/** Uttarayana (0) from the Sun's entry into Capricorn, Dakshinayana (1) from its entry into Cancer. */
export const ayanaSegments = (sunSigns: Segment[]) => mergeBy(sunSigns, (s) => ayanaOfSunSign(s.index));

/** Seasons from the lunar months (an adhika month shares its season with the month it precedes). */
export const rituSegments = (months: LunarMonth[]) =>
  mergeBy(months.map((m) => ({ start: m.start, end: m.end, index: m.index })), (s) => rituOfMonth(s.index));

/** The amanta month containing a moment. */
export function monthAt(ms: number): LunarMonth {
  const jd = msToJd(ms);
  return lunarMonths(jd, jd)[0];
}
