// Nadi readings: Bhrigu Sutras planet-in-house results and the Bhrigu Nandi Nadi karaka
// method. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { nadiReadings } from '../src/lib/nadi';
import { BHRIGU_SUTRAS } from '../src/lib/nadi/bhriguSutras';
import { calculateChart } from '../src/lib/astrology';

sweph.set_ephe_path(path.resolve('ephe') + '/');

const [AR, TA, GE, CN, LE, VI, LI, SC, SG, CP, AQ, PI] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
void TA; void GE; void SC; void AQ;
const at = (s: number, d = 15) => s * 30 + d;
const chart = (lagna: number, pl: Record<string, number>) => ({ lagna: { longitude: lagna }, positions: Object.entries(pl).map(([name, longitude]) => ({ name, longitude })) });

test('Bhrigu Sutras: every planet has a reading for each of the 12 houses', () => {
  for (const p of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu']) {
    const houses = BHRIGU_SUTRAS.filter(e => e.planet === p).map(e => e.house).sort((a, b) => a - b);
    assert.deepEqual(houses, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], p);
  }
});

test('Bhrigu Sutras: the variations follow dignity and company', () => {
  // Aries rising: Sun exalted in the 1st; Jupiter in Cancer (4th, exalted); Mars with Saturn in Libra (7th)
  const r = nadiReadings(chart(at(AR, 5), { Sun: at(AR, 10), Moon: at(LE), Mars: at(LI, 5), Mercury: at(PI), Jupiter: at(CN), Venus: at(PI, 20), Saturn: at(LI, 20), Rahu: at(VI), Ketu: at(PI, 1) }));
  const sun = r.sutras.find(s => s.planet === 'Sun')!;
  assert.equal(sun.house, 1);
  assert.equal(sun.ref, '1-21');
  assert.ok(sun.applies.some(a => a.startsWith('Exalted in Aries')));
  assert.ok(!sun.applies.some(a => a.startsWith('Debilitated')));
  const ketu = r.sutras.find(s => s.planet === 'Ketu')!;
  assert.equal(ketu.house, 12, 'Ketu uses the shared Rahu/Ketu sutras');
  const saturn = r.sutras.find(s => s.planet === 'Saturn')!;
  assert.equal(saturn.house, 7);
  assert.ok(saturn.applies.some(a => a.startsWith('In its own or exaltation sign')), 'Saturn exalted in Libra');
});

test('Bhrigu Nandi Nadi: karaka links read the signs next to and opposite the karaka', () => {
  const r = nadiReadings(chart(at(AR, 5), { Sun: at(VI), Moon: at(SG), Mars: at(AR), Mercury: at(LI), Jupiter: at(CP), Venus: at(VI, 20), Saturn: at(LI, 10), Rahu: at(GE), Ketu: at(SG, 1) }));
  const venus = r.karakas.find(k => k.karaka === 'Venus')!;
  assert.deepEqual(venus.with, ['Sun']);
  assert.deepEqual(venus.second.sort(), ['Mercury', 'Saturn']);
  assert.deepEqual(venus.seventh, []);
  const jupiter = r.karakas.find(k => k.karaka === 'Jupiter')!;
  assert.deepEqual(jupiter.twelfth.sort(), ['Ketu', 'Moon'], 'the planets in the sign before Jupiter');
  assert.equal(r.karakas[0].karaka, 'Jupiter', 'a man\'s chart starts from Jupiter');
  assert.equal(nadiReadings(chart(at(AR, 5), { Sun: at(VI), Venus: at(VI, 20), Mars: at(AR) }), 'female').karakas[0].karaka, 'Venus');
});

test('a real chart: nine readings, and Jupiter returns to its own place about every 12 years', () => {
  const c = calculateChart(1985, 1, 10, 6, 28.6139, 77.209, 4, 'Raman') as Parameters<typeof nadiReadings>[0];
  assert.ok((c.jupiterIngresses?.length ?? 0) > 90);
  const r = nadiReadings(c);
  assert.equal(r.sutras.length, 9);
  const own = r.jupiter.find(j => j.planet === 'Jupiter')!;
  assert.equal(own.ages[0], 0);
  for (let i = 1; i < own.ages.length; i++) {
    const gap = own.ages[i] - own.ages[i - 1];
    assert.ok(gap >= 11 && gap <= 12, `gap ${gap} in ${own.ages}`);
  }
});
