// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { abdaMasaLords, calculateShadbala, drishtiVirupas, krantiFromTable, norm, SHADBALA_PLANETS } from '../src/lib/shadbala';
import type { PlanetName, PlanetShadbala } from '../src/lib/shadbala';
import { calculateChart } from '../src/lib/astrology';
import { sunRiseSet } from '../src/lib/sunrise';

sweph.set_ephe_path(path.resolve('ephe') + '/');
const C = sweph.constants;
const PLANETS = SHADBALA_PLANETS as PlanetName[];
const dms = (d: number, m: number, s = 0) => d + m / 60 + s / 3600;
const dayNumber = (y: number, m: number, d: number) => Math.floor(sweph.julday(y, m, d, 12, C.SE_GREG_CAL) + 0.5);

function near(label: string, actual: number, expected: number, tolerance: number) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected} (±${tolerance})`);
}
function each(label: string, sb: Record<string, PlanetShadbala>, pick: (p: PlanetShadbala) => number, expected: (number | null)[], tolerance: number) {
  PLANETS.forEach((p, i) => { if (expected[i] !== null) near(`${label} ${p}`, pick(sb[p]), expected[i]!, tolerance); });
}

/** Shadbala for a book chart: the book's longitudes, Asc and MC from Swiss Ephemeris in the book's ayanamsa. */
function bookChart(jd: number, lat: number, lon: number, sidMode: number, longitudes: Record<string, number>, asc?: number) {
  sweph.set_sid_mode(sidMode, 0, 0);
  const flag = C.SEFLG_SIDEREAL | C.SEFLG_SPEED;
  const houses = sweph.houses_ex(jd, flag, lat, lon, 'P') as { points?: number[]; data?: { points: number[] } };
  const points = (houses.points || houses.data?.points)!;
  const ids: Record<string, number> = { Sun: C.SE_SUN, Moon: C.SE_MOON, Mars: C.SE_MARS, Mercury: C.SE_MERCURY, Jupiter: C.SE_JUPITER, Venus: C.SE_VENUS, Saturn: C.SE_SATURN };
  const positions = Object.entries(longitudes).map(([name, longitude]) => ({
    name, longitude, latitude: ids[name] !== undefined ? sweph.calc_ut(jd, ids[name], flag).data[1] : 0,
  }));
  return calculateShadbala(positions, { longitude: asc ?? points[0] }, jd, lat, lon, { mc: points[1], ayanamsa: sweph.get_ayanamsa_ut(jd) });
}

// B.V. Raman, "Graha and Bhava Balas", worked example: 16 Oct 1918, 14:22:16 IST, 13°N 77°35'E,
// Raman ayanamsa. Longitudes and expected values are the book's (as PyJHora's test suite records them).
const raman = () => bookChart(
  sweph.julday(1918, 10, 16, dms(8, 52, 16), C.SE_GREG_CAL), 13, dms(77, 35), C.SE_SIDM_RAMAN,
  { Sun: dms(180, 53, 55), Moon: dms(311, 17, 19), Mars: dms(229, 30, 34), Mercury: dms(181, 31, 34), Jupiter: dms(84, 0, 49), Venus: dms(171, 9, 56), Saturn: dms(124, 22, 41) },
);

test("Raman's worked example: Sthana bala", () => {
  const sb = raman();
  each('saptavargaja', sb, p => p.saptavargajaBala, [90, 48.75, 90, 135, 71.25, 116.25, 97.5], 0.001);
  each('ojayugma', sb, p => p.ojayugmaBala, [30, 15, 15, 30, 15, 30, 15], 0);
  each('kendradi', sb, p => p.kendradiBala, [60, 30, 30, 60, 15, 15, 30], 0);
  each('drekkana', sb, p => p.drekkanaBala, [15, 0, 0, 0, 0, 15, 0], 0);
  // The book's Uchcha bala for Saturn (34.08) disagrees with its own longitude and Sthana total; the totals agree.
  each('sthana', sb, p => p.sthanaBala, [198, 126.5, 172.06, 279.5, 157.58, 178.2, 177.3], 0.2);
});

test("Raman's worked example: Dig bala from the MC/IC, never above 60", () => {
  const sb = raman();
  // Our MC (Swiss Ephemeris) is ~0.9° from the book's, hence 0.4. The book prints 64.30 for Mars,
  // more than the 60 maximum: it skipped "subtract from 360 if over 180". Mars, 13° from the MC, has 55.4.
  each('dig', sb, p => p.digBala, [48.10, 31.56, null, 21.09, 11.50, 15.15, 58.02], 0.4);
  near('dig Mars', sb.Mars.digBala, 55.4, 0.2);
  for (const p of PLANETS) assert.ok(sb[p].digBala >= 0 && sb[p].digBala <= 60, `${p} dig ${sb[p].digBala}`);
});

test("Raman's worked example: Kala bala", () => {
  const sb = raman();
  const k = (p: PlanetShadbala) => p.kalaBreakdown;
  each('nathonnata', sb, p => k(p).nathonathaBala, [48.32, 11.68, 11.68, 60, 48.32, 48.32, 11.68], 0.35);
  // The book prints the Moon's Paksha and the Sun's Ayana doubled (86.92, 38.12); here the second
  // copy is their Cheshta bala, so Kala bala holds one copy and the book's Kala = our Kala + Cheshta.
  each('paksha', sb, p => k(p).pakshaBala, [16.54, 86.92 / 2, 16.54, 16.54, 43.46, 43.46, 16.54], 0.05);
  each('tribhaga', sb, p => k(p).tribhagaBala, [0, 0, 0, 0, 60, 0, 60], 0);
  each('abda (Saturn)', sb, p => k(p).abdaBala, [0, 0, 0, 0, 0, 0, 15], 0);
  each('masa (Mercury)', sb, p => k(p).masaBala, [0, 0, 0, 30, 0, 0, 0], 0);
  each('vara (Wednesday)', sb, p => k(p).varaBala, [0, 0, 0, 45, 0, 0, 0], 0);
  each('hora (9th hora of Wednesday: Moon)', sb, p => k(p).horaBala, [0, 60, 0, 0, 0, 0, 0], 0);
  // Kranti table, linear between its rows; the book's Jupiter is half a virupa higher.
  each('ayana', sb, p => k(p).ayanaBala, [38.12 / 2, 43.44, 1.84, 41.25, 59.4, 23.75, 13.75], 0.6);
  each('yuddha (no war)', sb, p => k(p).yuddhaBala, [0, 0, 0, 0, 0, 0, 0], 0);
  each('kala (book layout)', sb, p => p.kalaBala + (p === sb.Sun || p === sb.Moon ? p.chestaBala : 0), [102.98, 202.04, 30.06, 192.79, 211.18, 115.53, 116.97], 0.6);
});

test("Raman's worked example: Cheshta, Naisargika and Drik bala", () => {
  const sb = raman();
  // Mean longitudes from modern mean elements. Raman's tables put Mercury's seeghrochcha ~12° from
  // its mean heliocentric longitude, so his Mercury (2.3) is not expected; the rest agree within 0.75.
  // Sun and Moon: the second copy of their Ayana and Paksha bala, which the book keeps in Kala bala.
  each('cheshta', sb, p => p.chestaBala, [38.12 / 2, 86.92 / 2, 22.23, null, 35.26, 5.95, 21.14], 0.75);
  near('cheshta Mercury (modern mean elements)', sb.Mercury.chestaBala, 6.6, 0.3);
  each('naisargika', sb, p => p.naisargikaBala, [60, 51.43, 17.14, 25.71, 34.29, 42.86, 8.57], 0.005);
  // A quarter of benefic minus malefic drishti; Mercury (with the Sun) counts as a malefic.
  each('drik', sb, p => p.drikBala, [15.86, -21.73, 0.95, 15.64, -16.04, 18.47, 7.21], 0.05);
  // Totals, except Mars (the book's Dig bala error) and Mercury (Cheshta, above)
  each('total', sb, p => p.totalViras, [424.24, 389.80, null, null, 433.71, 376.15, 389.21], 1.5);
});

// V.P. Jain, "Shadbala and Bhavabala", worked example: 13 Sep 1981, 01:30 IST, 28°39'N 77°13'E, Lahiri.
const jain = () => bookChart(
  sweph.julday(1981, 9, 12, 20, C.SE_GREG_CAL), dms(28, 39), dms(77, 13), C.SE_SIDM_LAHIRI,
  { Sun: dms(146, 37, 19), Moon: dms(309, 50), Mars: dms(103, 18), Mercury: dms(170, 53), Jupiter: dms(170, 45), Venus: dms(186, 27), Saturn: dms(166, 43), Rahu: dms(97, 17), Ketu: dms(277, 17) },
  dms(86, 43),
);

test("Jain's worked example: Moolatrikona by sign, sunrise-based day, Mercury's company", () => {
  const sb = jain();
  const k = (p: PlanetShadbala) => p.kalaBreakdown;
  near('saptavargaja Sun (26° Leo counts as moolatrikona)', sb.Sun.saptavargajaBala, 127.5, 0.001);
  near('saptavargaja Mercury (21° Virgo counts as moolatrikona)', sb.Mercury.saptavargajaBala, 120, 0.001);
  each('sthana', sb, p => p.sthanaBala, [172.04, 77.17, 184.94, 238.16, 152.98, 198.08, 206.31], 0.2);
  each('dig', sb, p => p.digBala, [6.59, 12.22, 20.99, 31.97, 31.99, 53.29, 26.67], 0.15);
  each('nathonnata', sb, p => k(p).nathonathaBala, [6.1, 53.9, 53.9, 60, 6.1, 6.1, 53.9], 0.1);
  // Mercury with Jupiter and Saturn, Jupiter nearer: benefic, so it gets the benefic share
  each('paksha', sb, p => k(p).pakshaBala, [5.62, 108.76 / 2, 5.62, 54.38, 54.38, 54.38, 5.62], 0.1);
  each('tribhaga', sb, p => k(p).tribhagaBala, [0, 0, 0, 0, 60, 60, 0], 0);
  // 01:30 on Sunday is before sunrise: the Vedic day is Saturday, its 20th hora Mercury's
  each('abda (Mars)', sb, p => k(p).abdaBala, [0, 0, 15, 0, 0, 0, 0], 0);
  each('masa (Mars)', sb, p => k(p).masaBala, [0, 0, 30, 0, 0, 0, 0], 0);
  each('vara (Saturday)', sb, p => k(p).varaBala, [0, 0, 0, 0, 0, 0, 45], 0);
  each('hora (Mercury)', sb, p => k(p).horaBala, [0, 0, 0, 60, 0, 0, 0], 0);
  each('ayana', sb, p => k(p).ayanaBala, [70.08 / 2, 43.19, 53.56, 37.10, 22.94, 15.41, 35.04], 0.3);
  near('cheshta Sun (= its Ayana bala)', sb.Sun.chestaBala, 70.08 / 2, 0.3);
  near('cheshta Moon (= its Paksha bala)', sb.Moon.chestaBala, 108.76 / 2, 0.1);
  each('drik', sb, p => p.drikBala, [11.24, -0.32, -5.10, 4.29, 4.32, -2.86, 5.82], 0.1);
});

test("Jain's worked example: Mercury and Jupiter at war, Jupiter (further north) wins", () => {
  const sb = jain();
  const y = (p: PlanetName) => sb[p].kalaBreakdown.yuddhaBala;
  // The book's Kala bala totals carry Jupiter +0.80 and Mercury -0.80
  near('yuddha Jupiter', y('Jupiter'), 0.80, 0.2);
  near('yuddha Mercury', y('Mercury'), -0.80, 0.2);
  assert.equal(y('Jupiter'), -y('Mercury'));
  for (const p of ['Sun', 'Moon', 'Mars', 'Venus', 'Saturn'] as PlanetName[]) assert.equal(y(p), 0);
  // As the book prints Kala bala: with the Sun's and Moon's Cheshta (second Ayana / Paksha copy) inside
  each('kala (book layout)', sb, p => p.kalaBala + (p === sb.Sun || p === sb.Moon ? p.chestaBala : 0), [81.80, 205.85, 158.08, 210.68, 144.22, 135.89, 139.56], 0.5);
});

test('drishti: BPHS curve, Raman special aspects, never above 60', () => {
  const base: [number, number][] = [[0, 0], [29, 0], [45, 7.5], [60, 15], [90, 45], [120, 30], [150, 0], [165, 30], [180, 60], [210, 45], [240, 30], [270, 15], [300, 0], [330, 0]];
  for (const [a, v] of base) near(`Sun at ${a}°`, drishtiVirupas('Sun', a), v, 1e-9);
  near('Mars 4th', drishtiVirupas('Mars', 90), 60, 1e-9);
  near('Mars 8th', drishtiVirupas('Mars', 210), 60, 1e-9);
  near('Jupiter 5th', drishtiVirupas('Jupiter', 120), 60, 1e-9);
  near('Jupiter 9th', drishtiVirupas('Jupiter', 240), 60, 1e-9);
  near('Saturn 3rd', drishtiVirupas('Saturn', 60), 60, 1e-9);
  near('Saturn 10th', drishtiVirupas('Saturn', 270), 60, 1e-9);
  near('Saturn at 80° capped', drishtiVirupas('Saturn', 80), 60, 1e-9);
  near('negative angles wrap', drishtiVirupas('Sun', -180), 60, 1e-9);
  for (let a = 0; a < 360; a += 0.5) for (const p of PLANETS) {
    const v = drishtiVirupas(p, a);
    assert.ok(v >= 0 && v <= 60, `${p} at ${a}°: ${v}`);
  }
});

test('kranti table: 24° at the solstices, signed by hemisphere', () => {
  near('0°', krantiFromTable(0), 0, 1e-9);
  near('30°', krantiFromTable(30), 703 / 60, 1e-9);
  near('90°', krantiFromTable(90), 24, 1e-9);
  near('150°', krantiFromTable(150), 703 / 60, 1e-9);
  near('270°', krantiFromTable(270), -24, 1e-9);
  near('-30° wraps to 330°', krantiFromTable(-30), -703 / 60, 1e-9);
  // Linear between 15° rows: within 0.25° of the exact declination for an obliquity of 24°
  for (let l = 0; l < 360; l += 1) near(`${l}°`, krantiFromTable(l), Math.asin(Math.sin(24 * Math.PI / 180) * Math.sin(l * Math.PI / 180)) * 180 / Math.PI, 0.25);
});

test('year and month lords are defined for any date and step by 360 and 30 days', () => {
  // The old code counted 365 days for each year before 1951 and indexed with a negative remainder,
  // so births before 1952 got no Abda or Masa bala at all.
  for (const [y, m, d] of [[1800, 3, 1], [1900, 1, 1], [1918, 10, 16], [1950, 12, 31], [1951, 6, 1], [1952, 1, 1], [2026, 12, 4]]) {
    const { abda, masa } = abdaMasaLords(dayNumber(y, m, d));
    assert.ok(PLANETS.includes(abda) && PLANETS.includes(masa), `${y}-${m}-${d}: ${abda} ${masa}`);
  }
  assert.deepEqual(abdaMasaLords(dayNumber(1918, 10, 16)), { abda: 'Saturn', masa: 'Mercury' });
  // The weekday a 360-day year starts on moves 3 days on each time (360 = 51×7 + 3), a month's 2 days
  const wd = (p: PlanetName) => ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].indexOf(p);
  for (let n = dayNumber(1890, 1, 1); n < dayNumber(1890, 1, 1) + 2000; n += 37) {
    assert.equal((wd(abdaMasaLords(n + 360).abda) - wd(abdaMasaLords(n).abda) + 7) % 7, 3);
    assert.equal((wd(abdaMasaLords(n + 30).masa) - wd(abdaMasaLords(n).masa) + 7) % 7, 2);
  }
});

test('retrograde planets get high Cheshta bala, planets behind the Sun low', () => {
  const chart = (iso: string) => {
    const d = new Date(iso);
    return calculateChart(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours() + d.getUTCMinutes() / 60, 28.6139, 77.209, 0, 'Lahiri').shadbala;
  };
  const high: [string, PlanetName][] = [
    ['2020-10-13T23:00Z', 'Mars'],     // opposition
    ['2020-07-14T08:00Z', 'Jupiter'],  // opposition
    ['2020-07-20T22:00Z', 'Saturn'],   // opposition
    ['2020-06-03T18:00Z', 'Venus'],    // inferior conjunction (the old code gave about 0 here)
    ['2020-10-25T18:00Z', 'Mercury'],  // inferior conjunction
  ];
  for (const [iso, p] of high) assert.ok(chart(iso)[p].chestaBala > 45, `${p} retrograde ${iso}: ${chart(iso)[p].chestaBala}`);
  const low: [string, PlanetName][] = [
    ['2019-09-02T10:00Z', 'Mars'],     // conjunction
    ['2021-03-26T07:00Z', 'Venus'],    // superior conjunction
    ['2021-01-29T00:00Z', 'Jupiter'],  // conjunction
  ];
  for (const [iso, p] of low) assert.ok(chart(iso)[p].chestaBala < 15, `${p} behind the Sun ${iso}: ${chart(iso)[p].chestaBala}`);
});

test("the Sun's Cheshta bala is its Ayana bala, the Moon's its Paksha bala; Ishta phala uses them", () => {
  const sb = raman();
  assert.equal(sb.Sun.chestaBala, sb.Sun.kalaBreakdown.ayanaBala);
  assert.equal(sb.Moon.chestaBala, sb.Moon.kalaBreakdown.pakshaBala);
  assert.ok(sb.Sun.chestaBala > 0 && sb.Moon.chestaBala > 0);
  for (const p of ['Sun', 'Moon', 'Mars'] as PlanetName[]) {
    near(`${p} ishta`, sb[p].ishtaPhala, Math.sqrt(sb[p].uchchaBala * sb[p].chestaBala), 0.02);
    near(`${p} kashta`, sb[p].kashtaPhala, Math.sqrt((60 - sb[p].uchchaBala) * (60 - sb[p].chestaBala)), 0.02);
  }
});

test('units: rupas are virupas / 60 and the six balas add up', () => {
  const sb = calculateChart(2026, 12, 4, 6.5, 28.6139, 77.209, 5, 'Raman').shadbala;
  for (const p of PLANETS) {
    const s = sb[p];
    const k = s.kalaBreakdown;
    near(`${p} kala`, s.kalaBala, k.nathonathaBala + k.pakshaBala + k.tribhagaBala + k.abdaBala + k.masaBala + k.varaBala + k.horaBala + k.ayanaBala + k.yuddhaBala, 0.06);
    near(`${p} total`, s.totalViras, s.sthanaBala + s.digBala + s.kalaBala + s.chestaBala + s.naisargikaBala + s.drikBala, 0.06);
    near(`${p} rupas`, s.totalRupas, s.totalViras / 60, 0.006);
  }
  const year = PLANETS.filter(p => sb[p].kalaBreakdown.abdaBala === 15);
  const month = PLANETS.filter(p => sb[p].kalaBreakdown.masaBala === 30);
  const day = PLANETS.filter(p => sb[p].kalaBreakdown.varaBala === 45);
  const hour = PLANETS.filter(p => sb[p].kalaBreakdown.horaBala === 60);
  assert.deepEqual([year.length, month.length, day.length, hour.length], [1, 1, 1, 1]);
});

test('the Vedic day starts at local sunrise, also west of Greenwich', () => {
  // Tuesday 2 Jan 2024, 20:00 in New York is already Wednesday in UT; the Vedic day is Tuesday (Mars)
  const sb = calculateChart(2024, 1, 3, 1, 40.7128, -74.006, 2, 'Lahiri').shadbala;
  assert.equal(sb.Mars.kalaBreakdown.varaBala, 45);
  assert.equal(sb.Mercury.kalaBreakdown.varaBala, 0);
});

test("the first hora after sunrise belongs to the day's lord", () => {
  // Friday 4 Dec 2026, Delhi: 30 minutes after sunrise is Venus's hora
  const lat = 28.6139, lon = 77.209;
  const rise = sunRiseSet(sweph.julday(2026, 12, 3, 18, C.SE_GREG_CAL), C.SE_CALC_RISE, [lon, lat, 0]);
  const t = sweph.revjul(rise + 0.5 / 24, C.SE_GREG_CAL);
  const sb = calculateChart(t.year, t.month, t.day, t.hour, lat, lon, 5, 'Lahiri').shadbala;
  assert.equal(sb.Venus.kalaBreakdown.horaBala, 60);
  assert.equal(sb.Venus.kalaBreakdown.varaBala, 45);
});

test('Ayana and Cheshta bala do not depend on the ayanamsha chosen', () => {
  const a = calculateChart(1990, 4, 12, 3.25, 19.076, 72.8777, 4, 'Raman').shadbala;
  const b = calculateChart(1990, 4, 12, 3.25, 19.076, 72.8777, 4, 'Lahiri').shadbala;
  for (const p of PLANETS) {
    near(`${p} ayana`, a[p].kalaBreakdown.ayanaBala, b[p].kalaBreakdown.ayanaBala, 0.02);
    near(`${p} cheshta`, a[p].chestaBala, b[p].chestaBala, 0.02);
  }
});

test('Shadbala works where the Sun does not rise (Tromsø, December)', () => {
  const sb = calculateChart(2026, 12, 21, 11, 69.6492, 18.9553, 1, 'Lahiri').shadbala;
  for (const p of PLANETS) {
    assert.ok(Number.isFinite(sb[p].totalViras), `${p} total ${sb[p].totalViras}`);
    const n = sb[p].kalaBreakdown.nathonathaBala;
    assert.ok(n >= 0 && n <= 60, `${p} nathonnata ${n}`);
  }
  assert.ok(norm(-1) === 359);
});
