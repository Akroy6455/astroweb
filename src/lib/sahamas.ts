// The 36 Tajika Sahamas of a chart. Moved here from TransitTab so the
// Transit tab and the custom timing rules (src/lib/customTiming.ts) use the
// same values.

export type Sahama = {
  /** Short name used in rules, e.g. "Karma", "Vivaha" */
  name: string;
  /** Label shown in the Transit tab, e.g. "15. Karma (Action/Work)" */
  label: string;
  /** Sidereal longitude, 0-360 */
  longitude: number;
};

/**
 * Day birth: the Sun is above the horizon, i.e. less than 180 degrees behind the
 * Ascendant (in houses 7-12). Used for Sahamas and the Uttar (Timing of Events) rules.
 */
export function isDayBirth(sunLong: number, lagnaLong: number): boolean {
  return ((lagnaLong - sunLong + 360) % 360) < 180;
}

const RULER = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];

/** `positions` are natal planets ({ name, longitude }); `lagnaLong` is the ascendant longitude. */
export function computeSahamas(positions: { name: string; longitude: number }[], lagnaLong: number): Sahama[] {
  const getLong = (name: string) => positions.find((p) => p.name === name)?.longitude || 0;
  const lSun = getLong('Sun');
  const lMoon = getLong('Moon');
  const lMars = getLong('Mars');
  const lMerc = getLong('Mercury');
  const lJup = getLong('Jupiter');
  const lVen = getLong('Venus');
  const lSat = getLong('Saturn');

  const isDay = isDayBirth(lSun, lagnaLong);

  const calcSahama = (A: number, B: number, C: number, reverseForNight: boolean = true) => {
    let pA = A, pB = B;
    if (!isDay && reverseForNight) { pA = B; pB = A; }
    let sahama = (pA - pB + C + 360) % 360;
    const arcBA = (pA - pB + 360) % 360;
    const arcBL = (lagnaLong - pB + 360) % 360;
    if (arcBL > arcBA) sahama = (sahama + 30) % 360;
    return sahama;
  };

  const getLord = (deg: number) => getLong(RULER[Math.floor(deg / 30)]);

  const h2 = (lagnaLong + 30) % 360;
  const h6 = (lagnaLong + 150) % 360;
  const h8 = (lagnaLong + 210) % 360;
  const h9 = (lagnaLong + 240) % 360;
  const h11 = (lagnaLong + 300) % 360;

  const lagnaLord = getLord(lagnaLong);
  const lord2 = getLord(h2);
  const lord9 = getLord(h9);
  const lord11 = getLord(h11);
  const sunLord = getLord(lSun);
  const moonLord = getLord(lMoon);

  const punya = calcSahama(lMoon, lSun, lagnaLong);
  const sastra = calcSahama(lJup, lSat, lMerc);

  let samarthaA = lMars;
  let samarthaB = lagnaLord;
  if (RULER[Math.floor(lagnaLong / 30)] === 'Mars') {
    samarthaA = lJup;
    samarthaB = lMars;
  }

  let karyaA = lSat, karyaB = lSun, karyaC = sunLord;
  if (!isDay) {
    karyaA = lSat;
    karyaB = lMoon;
    karyaC = moonLord;
  }
  const karyasiddhi = calcSahama(karyaA, karyaB, karyaC, false);

  const list: [string, string, number][] = [
    ['Punya', '1. Punya (Fortune/Good Deeds)', punya],
    ['Vidya', '2. Vidya (Education)', calcSahama(lSun, lMoon, lagnaLong)],
    ['Yashas', '3. Yasas (Fame)', calcSahama(lJup, punya, lagnaLong)],
    ['Mitra', '4. Mitra (Friend)', calcSahama(lJup, punya, lVen)],
    ['Mahatmya', '5. Mahatmya (Greatness)', calcSahama(punya, lMars, lagnaLong)],
    ['Asha', '6. Asha (Desires)', calcSahama(lSat, lMars, lagnaLong)],
    ['Samartha', '7. Samartha (Enterprise/Ability)', calcSahama(samarthaA, samarthaB, lagnaLong)],
    ['Bhratri', '8. Bhratri (Brothers)', calcSahama(lJup, lSat, lagnaLong, false)],
    ['Gaurava', '9. Gaurava (Respect/Regard)', calcSahama(lJup, lMoon, lSun)],
    ['Pitri', '10. Pitri (Father)', calcSahama(lSat, lSun, lagnaLong)],
    ['Rajya', '11. Rajya (Kingdom)', calcSahama(lSat, lSun, lagnaLong)],
    ['Matri', '12. Matri (Mother)', calcSahama(lMoon, lVen, lagnaLong)],
    ['Putra', '13. Putra (Children)', calcSahama(lJup, lMoon, lagnaLong)],
    ['Jivita', '14. Jeeva (Life)', calcSahama(lSat, lJup, lagnaLong)],
    ['Karma', '15. Karma (Action/Work)', calcSahama(lMars, lMerc, lagnaLong)],
    ['Roga', '16. Roga (Disease)', calcSahama(lagnaLong, lMoon, lagnaLong, false)],
    ['Kala', '17. Kali (Great Misfortune)', calcSahama(lJup, lMars, lagnaLong)],
    ['Shastra', '18. Sastra (Sciences)', sastra],
    ['Bandhu', '19. Bandhu (Relatives)', calcSahama(lMerc, lMoon, lagnaLong)],
    ['Mrityu', '20. Mrityu (Death)', calcSahama(h8, lMoon, lagnaLong, false)],
    ['Paradesha', '21. Paradesa (Foreign)', calcSahama(h9, lord9, lagnaLong, false)],
    ['Artha', '22. Artha (Money)', calcSahama(h2, lord2, lagnaLong, false)],
    ['Paradara', '23. Paradara (Adultery)', calcSahama(lVen, lSun, lagnaLong)],
    ['Vyapar', '24. Vanik (Commerce)', calcSahama(lMoon, lMerc, lagnaLong)],
    ['Karyasiddhi', '25. Karyasiddhi (Success)', karyasiddhi],
    ['Vivaha', '26. Vivaha (Marriage)', calcSahama(lVen, lSat, lagnaLong)],
    ['Santapa', '27. Santapa (Sadness)', calcSahama(lSat, lMoon, h6)],
    ['Shraddha', '28. Sraddha (Devotion/Sincerity)', calcSahama(lVen, lMars, lagnaLong)],
    ['Preeti', '29. Preeti (Love/Attachment)', calcSahama(sastra, punya, lagnaLong)],
    ['Jadya', '30. Jadya (Chronic Disease)', calcSahama(lMars, lSat, lMerc)],
    ['Vyapara', '31. Vyapara (Business)', calcSahama(lMars, lSat, lagnaLong, false)],
    ['Shatru', '32. Satru (Enemy)', calcSahama(lMars, lSat, lagnaLong)],
    ['Jalapatana', '33. Jalapatana (Ocean Crossing)', calcSahama(105, lSat, lagnaLong)],
    ['Bandhana', '34. Bandhana (Imprisonment)', calcSahama(punya, lSat, lagnaLong)],
    ['Apamrityu', '35. Apamrityu (Bad Death)', calcSahama(h8, lMars, lagnaLong)],
    ['Labha', '36. Labha (Material Gains)', calcSahama(h11, lord11, lagnaLong, false)],
  ];
  return list.map(([name, label, longitude]) => ({ name, label, longitude }));
}

/** Names accepted in custom timing rules (and offered by the Custom Question Builder). */
export const SAHAMA_RULE_NAMES = computeSahamas([], 0).map((s) => s.name);
