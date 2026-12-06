// Brihat Jataka ch. 16-24: the placement readings, ch. 22-23 yogas and the women's-chart rules.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_YOGAS, CATEGORY_ORDER, bjReadings, detectYogas, sourceUrl, type Reading, type YogaResult } from '../src/lib/yogas';
import type { ChartInput, Graha } from '../src/lib/yogas/chart';

const [AR, TA, GE, CN, LE, VI, LI, SC, SG, CP, AQ, PI] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
void TA; void CN; void VI; void SC; void AQ; void PI;

function chart(lagna: number | [number, number], pl: Partial<Record<Graha, number | [number, number]>>, sex?: 'female'): ChartInput {
  const [ls, ld] = Array.isArray(lagna) ? lagna : [lagna, 10];
  const positions = (Object.entries(pl) as [Graha, number | [number, number]][]).map(([name, v]) => {
    const [sign, deg] = Array.isArray(v) ? v : [v, 15];
    return { name, longitude: sign * 30 + deg, speed: 1 };
  });
  return { lagna: { longitude: ls * 30 + ld, rasi: { index: ls } }, positions, sex };
}
const find = (rs: YogaResult[], id: string) => rs.filter(r => r.def.id === id);
const reading = (rs: Reading[], id: string) => rs.find(r => r.id === id);

// Aries rising; the Moon at 1° Aries (Ashwini, vargottama) with Mars opposite in Libra; Venus in Aries.
const BASE = chart(AR, { Moon: [AR, 1], Venus: [AR, 20], Mars: LI, Sun: [PI, 10], Mercury: [PI, 25], Jupiter: [SG, 12], Saturn: CP, Rahu: GE, Ketu: SG });

test('ch. 16-18: the Moon’s nakshatra and sign, and Venus in Aries', () => {
  const rs = bjReadings(BASE);
  const nak = reading(rs, 'bj-nak')!;
  assert.equal(nak.title, 'Moon in Ashwini');
  assert.equal(nak.ref, '16.1');
  assert.equal(reading(rs, 'bj-moon-sign')!.ref, '17.1');
  const venus = reading(rs, 'bj-sign-venus')!;
  assert.equal(venus.title, 'Venus in Aries');
  assert.equal(venus.ref, '18.14');
  assert.match(venus.note!, /17\.13/);
  assert.match(sourceUrl('BJ', venus.ref)!, /Chapter-XVIII/);
});

test('ch. 19: the Moon in Aries aspected by Mars gives a ruler’s rank; navamsa weight from 19.9', () => {
  const rs = bjReadings(BASE);
  assert.match(reading(rs, 'bj-asp-mars')!.text, /ruler/);
  const nav = reading(rs, 'bj-nav-moon-mars')!;
  assert.equal(nav.ref, '19.5');
  assert.match(nav.note!, /vargottama: good results in full/);
});

test('ch. 20: every planet has a house reading weighed by dignity (20.11)', () => {
  const rs = bjReadings(BASE).filter(r => r.group === 'houses');
  assert.equal(rs.length, 7);
  assert.ok(rs.every(r => /20\.11/.test(r.note!)));
  assert.match(reading(rs, 'bj-house-saturn')!.note!, /^In its own sign/);
  // Saturn rising in Libra: the exception in 20.9
  const sat = bjReadings(chart(LI, { Saturn: LI, Sun: AR, Moon: CN, Mars: GE, Mercury: AR, Jupiter: SG, Venus: TA, Rahu: GE, Ketu: SG }));
  assert.match(reading(sat, 'bj-house-saturn')!.text, /Happy as a ruler/);
});

test('ch. 21: own-sign count, vargottama rising navamsa and own trimsamsa', () => {
  const rs = bjReadings(chart([LE, 15], { Sun: LE, Moon: CN, Mars: GE, Mercury: VI, Jupiter: [AR, 12], Venus: TA, Saturn: SG, Rahu: GE, Ketu: SG }));
  assert.match(reading(rs, 'bj-count-own')!.title, /^4 planets in own sign/, 'Sun (moolatrikona part of Leo), Moon, Mercury, Venus');
  const nav = reading(rs, 'bj-rising-navamsa')!;
  assert.match(nav.title, /Leo navamsa rising \(vargottama\)/);
  assert.match(nav.text, /foremost/);
  assert.ok(reading(rs, 'bj-trim-jupiter'));
});

test('ch. 22-23: vargottama happiness and the Sun and Moon in the 6th and 12th', () => {
  assert.equal(find(detectYogas(BASE), 'bj-vargottama-happy').length, 1);
  const rs = detectYogas(chart(AR, { Sun: VI, Moon: PI, Mars: CP, Mercury: VI, Jupiter: CN, Venus: LE, Saturn: AQ, Rahu: GE, Ketu: SG }));
  const hit = find(rs, 'bj-sun-moon-6-12');
  assert.equal(hit.length, 1);
  assert.equal(hit[0].def.category, 'Arishta');
});

test('ch. 24: the women’s-chart rules apply only when the chart is marked female', () => {
  const pl = { Saturn: LI, Jupiter: SG, Sun: AR, Moon: CN, Mars: GE, Mercury: AR, Venus: TA, Rahu: GE, Ketu: SG } as const;
  assert.equal(detectYogas(chart(AR, pl)).filter(r => r.def.category === 'Stri').length, 0);
  const rs = detectYogas(chart(AR, pl, 'female'));
  assert.equal(find(rs, 'bj-stri-ascetic').length, 1);
  assert.ok(CATEGORY_ORDER.includes('Stri'));
  assert.ok(ALL_YOGAS.length > 250, `${ALL_YOGAS.length} rules`);
});
