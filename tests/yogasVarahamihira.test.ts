// Varahamihira's yogas: Brihat Jataka (BJ) and Brihat Samhita (BS).
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_YOGAS, CATEGORY_ORDER, detectYogas, sourceUrl, type YogaResult } from '../src/lib/yogas';
import type { ChartInput, Graha } from '../src/lib/yogas/chart';

const [AR, TA, GE, CN, LE, VI, LI, SC, SG, CP, AQ, PI] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
void LI; void AQ;

/** A chart from sign placements: each planet at 15° of its sign unless a degree is given. */
function chart(lagna: number, pl: Partial<Record<Graha, number | [number, number]>>): ChartInput {
  const positions = (Object.entries(pl) as [Graha, number | [number, number]][]).map(([name, v]) => {
    const [sign, deg] = Array.isArray(v) ? v : [v, 15];
    return { name, longitude: sign * 30 + deg, speed: 1 };
  });
  return { lagna: { longitude: lagna * 30 + 10, rasi: { index: lagna } }, positions };
}
const find = (rs: YogaResult[], id: string) => rs.filter(r => r.def.id === id);
const def = (id: string) => ALL_YOGAS.find(d => d.id === id)!;

test('BJ 11.5: Capricorn rising with Mars and Saturn there, the Sun and Moon in Sagittarius', () => {
  const rs = detectYogas(chart(CP, { Mars: CP, Saturn: CP, Sun: SG, Moon: [SG, 20], Mercury: [SG, 5], Jupiter: PI, Venus: SC, Rahu: GE, Ketu: SG }));
  const hits = find(rs, 'bj-royal-combinations');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].hit.label, 'BJ 11.5');
  assert.equal(hits[0].hit.strength, 'full');
  assert.equal(find(rs, 'bj-four-exalted').length, 0, 'only Mars of the four is exalted and the Moon is not in Cancer');
});

test('BJ 11.17 needs royal birth: shown as partial with the 11.13 caveat', () => {
  // Taurus rising with the Moon; Jupiter 2nd, Saturn 6th, the rest in the 11th (Pisces)
  const rs = detectYogas(chart(TA, { Moon: TA, Jupiter: GE, Saturn: LI, Sun: PI, Mars: PI, Mercury: [PI, 20], Venus: [PI, 25], Rahu: CN, Ketu: CP }));
  const hit = find(rs, 'bj-royal-combinations').find(r => r.hit.label === 'BJ 11.17')!;
  assert.ok(hit);
  assert.equal(hit.hit.strength, 'partial');
  assert.match(hit.hit.caveat!, /11\.13/);
});

test('BJ 11.2 and 11.13: three of the Sun, Mars, Jupiter and Saturn exalted, the Sun rising', () => {
  const rs = detectYogas(chart(AR, { Sun: AR, Mars: CP, Jupiter: CN, Saturn: PI, Moon: TA, Mercury: [AR, 25], Venus: [TA, 5], Rahu: LE, Ketu: AQ }));
  assert.equal(find(rs, 'bj-four-exalted').length, 1);
  const ex = find(rs, 'bj-exalted-moolatrikona');
  assert.equal(ex.length, 1);
  assert.equal(ex[0].hit.strength, 'partial', 'four such planets: royal rank only for royal birth');
  assert.match(ex[0].hit.why, /Sun, Moon, Mars and Jupiter/);
});

test('Dvigraha: three planets in one sign give every pair (BJ 14.5)', () => {
  const rs = detectYogas(chart(AR, { Sun: [LE, 10], Mercury: [LE, 20], Venus: [LE, 25], Moon: SC, Mars: AQ, Jupiter: SG, Saturn: TA, Rahu: GE, Ketu: SG }));
  const pairs = rs.filter(r => r.def.category === 'Dvigraha').map(r => r.def.id).sort();
  assert.deepEqual(pairs, ['bj-dvigraha-mercury-venus', 'bj-dvigraha-sun-mercury', 'bj-dvigraha-sun-venus']);
  assert.match(find(rs, 'bj-dvigraha-sun-mercury')[0].hit.why, /Venus also there/);
  assert.equal(ALL_YOGAS.filter(d => d.category === 'Dvigraha').length, 21);
  assert.ok(CATEGORY_ORDER.includes('Dvigraha'));
});

test('BS 69.6: a Mahapurusha planet aspected by a malefic is the mixed type', () => {
  const base = { Jupiter: CN, Sun: TA, Mercury: GE, Venus: TA, Mars: LE, Moon: VI, Rahu: GE, Ketu: SG } as const;
  const clean = detectYogas(chart(CN, { ...base, Saturn: PI }));
  assert.equal(find(clean, 'hamsa')[0].hit.strength, 'full');
  const mixed = detectYogas(chart(CN, { ...base, Saturn: CP }));
  const hit = find(mixed, 'hamsa')[0].hit;
  assert.equal(hit.strength, 'partial');
  assert.match(hit.caveat!, /Saturn aspects Jupiter: Brihat Samhita 69\.6/);
});

test('Varahamihira citations are added to the rules he shares, with links', () => {
  assert.ok(def('hamsa').sources.some(s => s.src === 'BS' && s.ref.startsWith('69')));
  assert.match(def('hamsa').variant!, /^BPHS counts the kendra[^]*Brihat Samhita 69\.6/);
  assert.ok(def('nabhasa-rajju').sources.some(s => s.src === 'BJ'));
  assert.ok(def('nabhasa-gola').sources.some(s => s.src === 'BJ'));
  for (const id of ['sunapha', 'anapha', 'durudhara', 'kemadruma', 'adhi', 'vasumati', 'pravrajya-four', 'vargottama-raja']) {
    assert.ok(def(id).sources.some(s => s.src === 'BJ'), id);
  }
  assert.match(sourceUrl('BJ', '14.1-5')!, /Chapter-XIV/);
  assert.match(sourceUrl('BJ', '11.4-11, 11.14-18')!, /Chapter-XI-On-Raja/);
  assert.match(sourceUrl('BS', '69.1-2')!, /doc229331/);
});
