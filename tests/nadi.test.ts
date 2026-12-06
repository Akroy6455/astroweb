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
void TA; void GE; void SC; void AQ; void SG;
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

test('Deva Keralam: Sri Gauri Yoga, two-marriage yoga and Ketu in the 3rd', () => {
  // Sagittarius rising: Moon in Leo, Venus exalted in Pisces (4th); Ketu in Aquarius (3rd)
  const r = nadiReadings(chart(at(SG, 5), { Sun: at(AR), Moon: at(LE), Mars: at(GE), Mercury: at(AR, 20), Jupiter: at(TA), Venus: at(PI, 10), Saturn: at(LI), Rahu: at(LE, 2), Ketu: at(AQ, 2) }));
  const refs = r.devaKeralam.rules.map(d => d.ref);
  assert.ok(refs.includes('2826-2829'), refs.join(','));
  assert.ok(refs.includes('2816'));
  assert.ok(!refs.includes('5683'));
  // Aries rising: 7th lord Venus in the 5th (Leo), 5th lord Sun in the 11th (Aquarius)
  const two = nadiReadings(chart(at(AR, 5), { Sun: at(AQ), Moon: at(CN), Mars: at(GE), Mercury: at(AQ, 20), Jupiter: at(SG), Venus: at(LE), Saturn: at(LI), Rahu: at(VI), Ketu: at(PI) }));
  assert.ok(two.devaKeralam.rules.some(d => d.ref === '5683'));
});

test('Deva Keralam: the longitude-sum points add the house lords', () => {
  // Aries rising: lords of 1, 10, 11 are Mars, Saturn, Saturn
  const r = nadiReadings(chart(at(AR, 5), { Sun: at(AR), Moon: at(CN), Mars: at(GE, 10), Mercury: at(AR, 20), Jupiter: at(SG), Venus: at(LE), Saturn: at(LI, 4), Rahu: at(VI), Ketu: at(PI) }));
  const p = r.devaKeralam.points.find(x => x.ref === '2629(a)')!;
  assert.equal(p.lords, '1st (Mars) + 10th (Saturn) + 11th (Saturn)');
  // 70 + 184 + 184 = 438 = 78 = 18°00' Gemini
  assert.equal(p.position, '18°00′ Gemini');
});

test('Deva Keralam on real charts: only some verses fire, and the dasha check runs', () => {
  for (const [y, m, d, h] of [[1985, 1, 10, 6], [1990, 5, 15, 5], [1978, 9, 2, 14]]) {
    const c = calculateChart(y, m, d, h, 28.6139, 77.209, 4, 'Raman') as Parameters<typeof nadiReadings>[0];
    const r = nadiReadings(c);
    assert.ok(r.devaKeralam.rules.length < 12, `${y}: ${r.devaKeralam.rules.length} verses`);
    assert.equal(r.devaKeralam.points.length, 8);
    assert.ok(r.devaKeralam.dashas.length >= 6, `${y}: ${r.devaKeralam.dashas.length} dashas`);
  }
});

test('Deva Keralam vol. 1: Rahu in Ashlesha, the 7th lord with the Sun, and each verse names its volume', () => {
  // Aries rising: Rahu at 20° Cancer (Ashlesha); 7th lord Venus with the Sun in Aquarius
  const r = nadiReadings(chart(at(AR, 5), { Sun: at(AQ, 5), Moon: at(TA), Mars: at(GE), Mercury: at(PI), Jupiter: at(SG), Venus: at(AQ, 20), Saturn: at(LI), Rahu: at(CN, 20), Ketu: at(CP, 20) }));
  const v1 = r.devaKeralam.rules.filter(d => d.vol === 1).map(d => d.ref);
  assert.ok(v1.includes('2305'), v1.join(','));
  assert.ok(v1.includes('1405'));
  assert.ok(r.devaKeralam.rules.every(d => [1, 2, 3].includes(d.vol)));
  assert.ok(r.devaKeralam.points.some(p => p.vol === 1 && p.ref === '1956-1957'));
});

test('Deva Keralam vol. 2: Jupiter vargottama and Cancer rising with exalted Jupiter', () => {
  // Cancer rising, Jupiter at 5° Cancer (Cancer navamsa: vargottama), Venus in Scorpio (5th)
  const r = nadiReadings(chart(at(CN, 2), { Sun: at(AR), Moon: at(TA), Mars: at(GE), Mercury: at(PI), Jupiter: at(CN, 2), Venus: at(SC), Saturn: at(LI), Rahu: at(VI), Ketu: at(PI, 2) }));
  const v2 = r.devaKeralam.rules.filter(d => d.vol === 2).map(d => d.ref);
  assert.ok(v2.includes('1354') && v2.includes('122'), v2.join(','));
});
