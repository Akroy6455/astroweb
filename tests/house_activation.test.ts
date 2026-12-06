// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bucketActivation, calculateHouseActivation, DEFAULT_HOUSE_ACTIVATION_OPTIONS, SAHAMA_HOUSE } from '../src/lib/house_activation';
import type { ActivationChart, HouseActivationOptions, TransitPoint } from '../src/lib/house_activation';
import type { BhavaBalaResult } from '../src/lib/bhavabala';
import { SAHAMA_RULE_NAMES } from '../src/lib/sahamas';

function near(label: string, actual: number, expected: number, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected}`);
}

// Aries Lagna at 0°, so house n is sign n-1. Every house's Bhava Bala is 6 rupas.
const BIRTH_JD = 2451545.0; // 1 Jan 2000, 12:00 UT
const chart = (positions: { name: string; longitude: number }[] = []): ActivationChart => ({
  jd: BIRTH_JD,
  lagna: { longitude: 0.5 },
  positions,
  bhavaBala: { period: 'day', houses: Array.from({ length: 12 }, (_, i) => ({ house: i + 1, total: 360 })) } as unknown as BhavaBalaResult,
});
// Only one group switched on at a time, so each test sees one rule
const only = (o: Partial<HouseActivationOptions>): HouseActivationOptions => ({
  transitJupiter: 1, transitSaturn: 1, transitRahuKetu: 1, transitMars: 1, doubleTransit: 1, ashtakavargaScaling: false, sarvashtakavargaScaling: false,
  dashaMD: 1, dashaAD: 1, dashaPD: 1, dashaOccupied: 1, sambandha: 1, sahama: 1, nakshatraTransit: 1, sbcVedha: 1,
  profectionYear: 1, profectionMonth: 1, ...o,
});
const point = (p: Partial<TransitPoint> = {}): TransitPoint => ({ date: '2000-06-01T00:00:00.000Z', ...p });
const housesWith = (triggers: { text: string }[][], fragment: string) =>
  triggers.map((t, i) => (t.some(x => x.text.includes(fragment)) ? i + 1 : 0)).filter(Boolean);

test('Jupiter in the 11th activates the 11th and the 3rd, 5th and 7th it aspects, ×1.5', () => {
  const [r] = calculateHouseActivation([point({ tJupiter: 305 })], chart(), only({ transitJupiter: 1.5 }));
  assert.deepEqual(housesWith(r.triggers, 'Jupiter'), [3, 5, 7, 11]);
  for (const h of [3, 5, 7, 11]) near(`house ${h}`, r.scores[h - 1], 6 * 1.5);
  near('house 1', r.scores[0], 6);
  near('shares add to 100', r.shares.reduce((s, v) => s + v, 0), 100, 1e-9);
});

test('Saturn aspects the 3rd, 7th and 10th from itself; Mars the 4th, 7th and 8th', () => {
  const [r] = calculateHouseActivation([point({ tSaturn: 15, tMars: 45 })], chart(), only({ transitSaturn: 1.5, transitMars: 1.1 }));
  assert.deepEqual(housesWith(r.triggers, 'Saturn'), [1, 3, 7, 10]);
  assert.deepEqual(housesWith(r.triggers, 'Mars'), [2, 5, 8, 9]);
});

test('dasha lords of the 2nd and 5th activate those houses ×1.5, and where they sit ×1.25', () => {
  // Venus rules Taurus (2nd) and Libra (7th); the Sun rules Leo (5th)
  const c = chart([{ name: 'Venus', longitude: 100 }, { name: 'Sun', longitude: 200 }]);
  const [r] = calculateHouseActivation([point({ mdPlanet: 'Venus', adPlanet: 'Sun' })], c, only({ dashaMD: 1.5, dashaAD: 1.5, dashaOccupied: 1.25 }));
  near('2nd (MD lord rules)', r.scores[1], 6 * 1.5);
  near('5th (AD lord rules)', r.scores[4], 6 * 1.5);
  near('4th (Venus sits)', r.scores[3], 6 * 1.25);
  // The Sun at 200° sits in Libra, the 7th, which Venus rules: same group, so 1 + 0.5 + 0.25
  near('7th (MD lord rules, AD lord sits)', r.scores[6], 6 * 1.75);
});

test('within a group bonuses add; groups multiply', () => {
  // Jupiter in the 1st and Saturn aspecting the 1st (from the 11th: 3rd aspect), plus MD lord Mars rules the 1st
  const c = chart([{ name: 'Mars', longitude: 10 }]);
  const [r] = calculateHouseActivation([point({ tJupiter: 5, tSaturn: 305, mdPlanet: 'Mars' })], c, only({ transitJupiter: 1.5, transitSaturn: 1.5, dashaMD: 1.5 }));
  // transit 1 + 0.5 + 0.5 = 2.0; dasha (Mars rules Aries and Scorpio) 1.5 → 6 × 2.0 × 1.5
  near('house 1', r.scores[0], 6 * 2.0 * 1.5);
});

test('double transit: Jupiter and Saturn both on a house', () => {
  const [r] = calculateHouseActivation([point({ tJupiter: 5, tSaturn: 185 })], chart(), only({ doubleTransit: 1.5 }));
  // Jupiter in the 1st (5th, 7th, 9th aspects) and Saturn in the 7th (3rd = the 9th house, 7th, 10th = the 4th) meet on the 1st, 7th and 9th
  assert.deepEqual(housesWith(r.triggers, 'Double transit'), [1, 7, 9]);
});

test('Ashtakavarga bindus scale a transit: 6 bindus give 1 + 0.5 × 6/4, 0 bindus nothing', () => {
  const c = chart();
  c.ashtakavarga = { bav: { Jupiter: [6, 0, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4] } };
  const [r] = calculateHouseActivation([point({ tJupiter: 5 })], c, only({ transitJupiter: 1.5, ashtakavargaScaling: true }));
  near('6 bindus', r.scores[0], 6 * 1.75);
  const [r0] = calculateHouseActivation([point({ tJupiter: 35 })], c, only({ transitJupiter: 1.5, ashtakavargaScaling: true }));
  near('0 bindus', r0.scores[1], 6);
});

test('Rahu as a dasha lord gives the house it sits in and its dispositor\'s houses', () => {
  // Rahu in Cancer (4th): its dispositor the Moon rules the 4th
  const c = chart([{ name: 'Rahu', longitude: 100 }, { name: 'Moon', longitude: 250 }]);
  const [r] = calculateHouseActivation([point({ mdPlanet: 'Rahu' })], c, only({ dashaMD: 1.5, dashaOccupied: 1.25 }));
  near('4th: dispositor rules + Rahu sits', r.scores[3], 6 * (1 + 0.5 + 0.25));
});

test('yoga: the MD lord\'s natal associates (same sign, exchange) activate their houses', () => {
  // Jupiter and Venus together in Aries; Mars in Taurus and Venus... exchange Mars(Taurus)–Venus(Aries)
  const c = chart([{ name: 'Jupiter', longitude: 10 }, { name: 'Venus', longitude: 12 }, { name: 'Mars', longitude: 40 }]);
  const [r] = calculateHouseActivation([point({ mdPlanet: 'Jupiter' })], c, only({ sambandha: 1.2 }));
  // Venus (with Jupiter) rules the 2nd and 7th
  assert.deepEqual(housesWith(r.triggers, 'joined to Venus'), [2, 7]);
  const [r2] = calculateHouseActivation([point({ mdPlanet: 'Mars' })], c, only({ sambandha: 1.2 }));
  // Mars in Taurus and Venus in Aries exchange signs
  assert.deepEqual(housesWith(r2.triggers, 'joined to Venus'), [2, 7]);
});

test('profections: one house a year from the Ascendant, one a month within it', () => {
  const opts = only({ profectionYear: 1.5, profectionMonth: 1.2 });
  const at = (iso: string) => calculateHouseActivation([point({ date: iso })], chart(), opts)[0];
  assert.deepEqual(housesWith(at('2000-03-01T00:00:00Z').triggers, 'Annual'), [1]);  // age 0
  assert.deepEqual(housesWith(at('2013-03-01T00:00:00Z').triggers, 'Annual'), [2]);  // age 13
  assert.deepEqual(housesWith(at('2005-03-15T00:00:00Z').triggers, 'Monthly'), [8]); // age 5 (6th), 2 whole months on
});

test('every sahama has a house, and a slow planet on it activates that house', () => {
  for (const n of SAHAMA_RULE_NAMES) assert.ok(SAHAMA_HOUSE[n] >= 1 && SAHAMA_HOUSE[n] <= 12, n);
  const c = chart([{ name: 'Sun', longitude: 20 }, { name: 'Moon', longitude: 80 }, { name: 'Mars', longitude: 150 }, { name: 'Mercury', longitude: 30 }, { name: 'Jupiter', longitude: 200 }, { name: 'Venus', longitude: 50 }, { name: 'Saturn', longitude: 290 }]);
  const pts = Array.from({ length: 12 }, (_, s) => point({ tSaturn: s * 30 + 15 }));
  const rs = calculateHouseActivation(pts, c, only({ sahama: 1.2 }));
  assert.ok(rs.some(r => r.triggers.some(t => t.some(x => x.group === 'sahama'))));
});

test('defaults: shares add to 100 and every score is positive; buckets average by year', () => {
  const c = chart([{ name: 'Sun', longitude: 20 }, { name: 'Moon', longitude: 80 }, { name: 'Mars', longitude: 150 }, { name: 'Mercury', longitude: 30 }, { name: 'Jupiter', longitude: 200 }, { name: 'Venus', longitude: 50 }, { name: 'Saturn', longitude: 290 }, { name: 'Rahu', longitude: 70 }, { name: 'Ketu', longitude: 250 }]);
  const pts = Array.from({ length: 48 }, (_, k) => point({
    date: new Date(Date.UTC(2010, 0, 1 + k * 15)).toISOString(),
    tJupiter: (k * 2.5) % 360, tSaturn: (k * 1) % 360, tRahu: (360 - k) % 360, tKetu: (180 - k + 360) % 360, tMars: (k * 15) % 360,
    tJupiterSpeed: 0.1, tSaturnSpeed: 0.05, tRahuSpeed: -0.05, tKetuSpeed: -0.05, tMarsSpeed: 0.5,
    mdPlanet: 'Venus', adPlanet: 'Saturn', pdPlanet: 'Mercury',
  }));
  const rs = calculateHouseActivation(pts, c, DEFAULT_HOUSE_ACTIVATION_OPTIONS);
  for (const r of rs) {
    near('sum', r.shares.reduce((s, v) => s + v, 0), 100, 1e-6);
    assert.ok(r.scores.every(v => v > 0));
  }
  const years = bucketActivation(rs, 'year');
  assert.deepEqual(years.map(b => b.label), ['2010', '2011']);
  for (const b of years) near(`${b.label} sum`, b.shares.reduce((s, v) => s + v, 0), 100, 1e-6);
  const months = bucketActivation(rs.filter(r => r.date.startsWith('2010')), 'month');
  assert.equal(months.length, 12);
});

test('Phaladeepika 23.20: the sign’s Sarvashtakavarga ÷ 28 also scales a transit', () => {
  const c = chart();
  c.ashtakavarga = { bav: { Jupiter: Array(12).fill(4) }, sav337: [35, 21, ...Array(10).fill(28)] };
  const [strong] = calculateHouseActivation([point({ tJupiter: 5 })], c, only({ transitJupiter: 1.5, ashtakavargaScaling: true, sarvashtakavargaScaling: true }));
  near('35 SAV', strong.scores[0], 6 * (1 + 0.5 * 35 / 28));
  assert.ok(strong.triggers[0].some(t => t.text.includes('35 SAV')));
  const [weak] = calculateHouseActivation([point({ tJupiter: 35 })], c, only({ transitJupiter: 1.5, ashtakavargaScaling: true, sarvashtakavargaScaling: true }));
  near('21 SAV', weak.scores[1], 6 * (1 + 0.5 * 21 / 28));
});
