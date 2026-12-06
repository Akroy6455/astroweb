// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { bhavaDigBala, bhavaDrishti, bhavaMadhyas, birthPeriod, calculateBhavaBala, signType } from '../src/lib/bhavabala';
import { calculateShadbala } from '../src/lib/shadbala';
import { calculateChart } from '../src/lib/astrology';

sweph.set_ephe_path(path.resolve('ephe') + '/');
const C = sweph.constants;
const dms = (d: number, m: number, s = 0) => d + m / 60 + s / 3600;
function near(label: string, actual: number, expected: number, tolerance: number) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected} (±${tolerance})`);
}

// B.V. Raman, "Graha and Bhava Balas": the Standard Horoscope (16 Oct 1918, 14:22:16 IST, 13°N 77°35'E, Raman ayanamsa).
const RAMAN_POSITIONS = [
  { name: 'Sun', longitude: dms(180, 53, 55) }, { name: 'Moon', longitude: dms(311, 17, 19) },
  { name: 'Mars', longitude: dms(229, 30, 34) }, { name: 'Mercury', longitude: dms(181, 31, 34) },
  { name: 'Jupiter', longitude: dms(84, 0, 49) }, { name: 'Venus', longitude: dms(171, 9, 56) },
  { name: 'Saturn', longitude: dms(124, 22, 41) },
];
// Example 59 works with the longitudes rounded to arc-minutes, as its header prints them
const RAMAN_TABLE_POSITIONS = ([['Sun', 180, 54], ['Moon', 311, 17], ['Mars', 229, 31], ['Mercury', 181, 32], ['Jupiter', 84, 1], ['Venus', 171, 10], ['Saturn', 124, 23]] as const)
  .map(([name, d, m]) => ({ name, longitude: dms(d, m) }));
// Bhava madhyas, Example 8 (art. 29)
const RAMAN_MADHYAS = [[298, 27], [331, 10], [3, 53], [36, 36], [63, 53], [91, 10], [118, 27], [151, 10], [183, 53], [216, 36], [243, 53], [271, 10]].map(([d, m]) => dms(d, m));
// Lords' Shadbala pindas as Example 59 uses them (virupas)
const RAMAN_SHADBALA = { Saturn: 389.21, Jupiter: 433.77, Mars: 298.14, Venus: 376.15, Mercury: 537.02, Moon: 389.80, Sun: 424.24 };
// Example 59, per bhava I-XII
const BOOK_DIG = [30, 40, 10, 0, 20, 40, 30, 10, 20, 30, 40, 40];
const BOOK_DRISHTI = [54.18, 36.44, 58.99, 28.00, 11.57, 2.92, 5.70, 32.51, 44.80, 44.51, 33.12, 97.55];
const BOOK_LORD = [389.21, 433.77, 298.14, 376.15, 537.02, 389.80, 389.80, 537.02, 376.15, 298.14, 433.77, 389.21];
// Totals as printed, except the 12th: the book prints 426.76, but its own parts (389.21 + 40 + 97.55) give 526.76.
const BOOK_TOTAL = [473.39, 510.21, 367.13, 404.15, 568.59, 432.72, 425.50, 579.53, 440.95, 372.65, 506.89, 526.76];

const ramanBook = () => calculateBhavaBala({ asc: RAMAN_MADHYAS[0], mc: RAMAN_MADHYAS[9], positions: RAMAN_TABLE_POSITIONS, shadbalaViras: RAMAN_SHADBALA, period: 'day', madhyas: RAMAN_MADHYAS });

test("bhava madhyas: Sripati's trisection reproduces Raman's Example 8 from the Asc and MC", () => {
  const m = bhavaMadhyas(RAMAN_MADHYAS[0], RAMAN_MADHYAS[9]);
  // The book prints whole arc-minutes
  m.forEach((v, i) => near(`madhya ${i + 1}`, v, RAMAN_MADHYAS[i], 1 / 60 + 1e-9));
});

test("Raman's Example 59 from the book's madhyas and lords' strengths: every part and total", () => {
  const r = ramanBook();
  r.houses.forEach((h, i) => {
    assert.equal(h.lordBala, BOOK_LORD[i], `lord ${h.house}`);
    assert.equal(h.digBala, BOOK_DIG[i], `dig ${h.house}`);
    // Within 0.07 except two houses where the book's own sums slip: on the 8th it prints 12.66 for
    // the Moon, whose kendra (199°53') gives 12.51; on the 11th its benefic sum is 0.25 above its parts.
    const tol = h.house === 8 || h.house === 11 ? 0.25 : 0.07;
    near(`drishti ${h.house}`, h.drishtiBala, BOOK_DRISHTI[i], tol);
    near(`total ${h.house}`, h.ramanTotal, BOOK_TOTAL[i], tol);
  });
  // Art. 134: the 8th is the strongest bhava and the 3rd the weakest
  const byRank = [...r.houses].sort((a, b) => a.ramanRank - b.ramanRank);
  assert.equal(byRank[0].house, 8);
  assert.equal(byRank[11].house, 3);
});

test("Raman's Example 59: single aspects the book prints", () => {
  const d = (house: number) => bhavaDrishti(RAMAN_MADHYAS[house - 1], RAMAN_TABLE_POSITIONS);
  // 12th: Jupiter 56.42 and Mercury 44.62 in full, Venus a quarter (10.00); malefics Sun 11.22, Mars 1.46, Saturn 0.81
  near('XII Jupiter', d(12).Jupiter!, 56.42, 0.02);
  near('XII Mercury', d(12).Mercury!, 44.62, 0.02);
  near('XII Venus', d(12).Venus!, 10.00, 0.02);
  near('XII Sun', d(12).Sun!, -11.22, 0.02);
  near('XII Mars', d(12).Mars!, -1.46, 0.02);
  near('XII Saturn', d(12).Saturn!, -0.81, 0.02);
  // 4th: Saturn 3.47 plus its special aspect 45/4 = 11.25
  near('IV Saturn', d(4).Saturn!, -(3.47 + 11.25), 0.02);
  // 1st: Sun 7.81, Mars 6.00
  near('I Sun', d(1).Sun!, -7.81, 0.02);
  near('I Mars', d(1).Mars!, -6.00, 0.03);
});

test("Raman's Example 59 from this site's own Shadbala and Swiss Ephemeris houses", () => {
  const jd = sweph.julday(1918, 10, 16, dms(8, 52, 16), C.SE_GREG_CAL);
  sweph.set_sid_mode(C.SE_SIDM_RAMAN, 0, 0);
  const flag = C.SEFLG_SIDEREAL | C.SEFLG_SPEED;
  const houses = sweph.houses_ex(jd, flag, 13, dms(77, 35), 'P') as { points?: number[]; data?: { points: number[] } };
  const points = (houses.points || houses.data?.points)!;
  const sb = calculateShadbala(RAMAN_POSITIONS, { longitude: points[0] }, jd, 13, dms(77, 35), { mc: points[1], ayanamsa: sweph.get_ayanamsa_ut(jd) });
  const shadbalaViras = Object.fromEntries(Object.entries(sb).map(([k, v]) => [k, v.totalViras]));
  assert.equal(birthPeriod(jd, 13, dms(77, 35)), 'day');

  // Swiss Ephemeris puts the Asc 1.05° and the MC 0.87° before the book's (298°27', 216°36'), so
  // every madhya is about 1° earlier; the digbalas (whole bhavas) are the same.
  const swiss = calculateBhavaBala({ asc: points[0], mc: points[1], positions: RAMAN_POSITIONS, period: 'day', shadbalaViras });
  swiss.houses.forEach((h, i) => {
    near(`madhya ${h.house}`, h.madhya, RAMAN_MADHYAS[i], 1.1);
    assert.equal(h.digBala, BOOK_DIG[i], `dig ${h.house}`);
    // A degree moves an aspect by up to 2 virupas (the 150-180° part of the curve), and Jupiter's
    // and Mercury's count in full: on the 11th Jupiter's kendra (~160°) moves it by 2 virupas alone.
    near(`drishti ${h.house}`, h.drishtiBala, BOOK_DRISHTI[i], 3.5);
  });

  // With the book's Asc and MC, only this site's Shadbala of the lords differs from the book. It
  // differs most for Mars (the book's Dig bala slip) and Mercury (Cheshta); see tests/shadbala.test.ts.
  // The other houses stay within 1.5 virupas of the book's totals.
  const own = calculateBhavaBala({ asc: RAMAN_MADHYAS[0], mc: RAMAN_MADHYAS[9], positions: RAMAN_TABLE_POSITIONS, period: 'day', shadbalaViras });
  for (const h of own.houses) if (!['Mars', 'Mercury'].includes(h.lord)) near(`total ${h.house}`, h.ramanTotal, BOOK_TOTAL[h.house - 1], 1.5);
  // The ranking of the strongest and weakest houses is the book's
  const byRank = [...own.houses].sort((a, b) => a.ramanRank - b.ramanRank);
  assert.equal(byRank[0].house, 8);
});

test("sign types and Raman's digbala rule (art. 131)", () => {
  assert.equal(signType(15 + 240).type, 'Chathushpada (quadruped)'); // second half of Sagittarius
  assert.equal(signType(5 + 240).type, 'Nara (human)');
  assert.equal(signType(5 + 270).type, 'Chathushpada (quadruped)'); // first half of Capricorn
  assert.equal(signType(20 + 270).type, 'Jalachara (watery)');
  assert.equal(signType(95).type, 'Jalachara (watery)');
  assert.equal(signType(215).type, 'Keeta (insect)');
  // The book's own case: the 8th madhya in Virgo gets 10
  assert.equal(bhavaDigBala(8, 151), 10);
  // 60 where each type is strongest, 0 opposite
  assert.equal(bhavaDigBala(1, 65), 60); assert.equal(bhavaDigBala(7, 65), 0);
  assert.equal(bhavaDigBala(4, 95), 60); assert.equal(bhavaDigBala(10, 95), 0);
  assert.equal(bhavaDigBala(10, 5), 60); assert.equal(bhavaDigBala(4, 5), 0);
  assert.equal(bhavaDigBala(7, 215), 60); assert.equal(bhavaDigBala(1, 215), 0);
  for (let h = 1; h <= 12; h++) for (let l = 0; l < 360; l += 7.5) {
    const v = bhavaDigBala(h, l);
    assert.ok(v >= 0 && v <= 60 && v % 10 === 0, `${h} ${l}: ${v}`);
  }
});

test('BPHS adjustments: occupation ±60 and the day/night 15, kept out of Raman\'s total', () => {
  const day = ramanBook();
  // Bhavas by sandhi: Jupiter (84°) in the 6th, Mercury, Sun, Venus in the 9th, Mars in the 10th, Saturn in the 7th, Moon in the 1st
  const occ = Object.fromEntries(day.houses.map(h => [h.house, h.occupationBala]));
  assert.equal(occ[6], 60);          // Jupiter
  assert.equal(occ[7], -60);         // Saturn
  assert.equal(occ[9], 60 - 60 + 0); // Mercury +60, Sun −60, Venus 0
  assert.equal(occ[10], -60);        // Mars
  assert.equal(occ[1], 0);           // Moon
  // Day birth: +15 to bhavas in Gemini, Leo, Virgo, Libra, Scorpio, Aquarius
  for (const h of day.houses) {
    assert.equal(h.dayNightBala, [2, 4, 5, 6, 7, 10].includes(h.signIndex) ? 15 : 0, `day ${h.house}`);
    near(`total ${h.house}`, h.total, h.ramanTotal + h.occupationBala + h.dayNightBala, 0.011);
  }
  const night = calculateBhavaBala({ asc: RAMAN_MADHYAS[0], mc: RAMAN_MADHYAS[9], positions: RAMAN_POSITIONS, shadbalaViras: RAMAN_SHADBALA, period: 'night', madhyas: RAMAN_MADHYAS });
  for (const h of night.houses) assert.equal(h.dayNightBala, [0, 1, 3, 8, 9].includes(h.signIndex) ? 15 : 0, `night ${h.house}`);
  const twilight = calculateBhavaBala({ asc: RAMAN_MADHYAS[0], mc: RAMAN_MADHYAS[9], positions: RAMAN_POSITIONS, shadbalaViras: RAMAN_SHADBALA, period: 'twilight', madhyas: RAMAN_MADHYAS });
  for (const h of twilight.houses) assert.equal(h.dayNightBala, h.signIndex === 11 ? 15 : 0, `twilight ${h.house}`);
  // Ranks are 1-12, each once
  assert.deepEqual([...day.houses.map(h => h.rank)].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('birth period: day, night and twilight around Delhi sunrise', () => {
  const lat = 28.6139, lon = 77.209;
  const rise = sweph.rise_trans(sweph.julday(2026, 12, 3, 18, C.SE_GREG_CAL), C.SE_SUN, '', C.SEFLG_SWIEPH, C.SE_CALC_RISE, [lon, lat, 0], 0, 0).data;
  assert.equal(birthPeriod(rise + 10 / 1440, lat, lon), 'twilight');
  assert.equal(birthPeriod(rise - 20 / 1440, lat, lon), 'twilight');
  assert.equal(birthPeriod(rise + 3 / 24, lat, lon), 'day');
  assert.equal(birthPeriod(rise - 3 / 24, lat, lon), 'night');
});

test('calculateChart returns Bhava Bala for 12 houses, also where the Sun does not rise', () => {
  for (const [lat, lon] of [[28.6139, 77.209], [69.6492, 18.9553], [-33.87, 151.21]]) {
    const bb = calculateChart(2026, 12, 21, 11, lat, lon, 1, 'Lahiri').bhavaBala!;
    assert.equal(bb.houses.length, 12);
    for (const h of bb.houses) assert.ok(Number.isFinite(h.total) && h.lordBala > 0, `${lat} house ${h.house}: ${h.total}`);
    // Every planet occupies exactly one bhava
    const occupants = bb.houses.flatMap(h => h.occupants);
    assert.equal(occupants.length, 7, `${lat}: ${occupants}`);
  }
});
