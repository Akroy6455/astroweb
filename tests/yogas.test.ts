// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { ALL_YOGAS, CATEGORY_ORDER, detectYogas, sourceUrl, type YogaResult } from '../src/lib/yogas';
import { YogaChart, type ChartInput, type Graha } from '../src/lib/yogas/chart';
import { calculateChart } from '../src/lib/astrology';

sweph.set_ephe_path(path.resolve('ephe') + '/');

const [AR, TA, GE, CN, LE, VI, LI, SC, SG, CP, AQ, PI] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/** A chart from sign placements: each planet at 15° of its sign unless a degree is given. */
function chart(lagna: number, pl: Record<Graha, number | [number, number]>, extra: Partial<ChartInput> = {}): ChartInput {
  const positions = (Object.entries(pl) as [Graha, number | [number, number]][]).map(([name, v]) => {
    const [sign, deg] = Array.isArray(v) ? v : [v, 15];
    return { name, longitude: sign * 30 + deg, speed: 1 };
  });
  return { lagna: { longitude: lagna * 30 + 10, rasi: { index: lagna } }, positions, ...extra };
}

const run = (c: ChartInput) => detectYogas(c);
const find = (rs: YogaResult[], id: string) => rs.filter(r => r.def.id === id);
const one = (rs: YogaResult[], id: string) => {
  const hits = find(rs, id);
  assert.equal(hits.length, 1, `expected one ${id}, got ${hits.length}: ${rs.map(r => r.def.id).join(', ')}`);
  return hits[0].hit;
};
const none = (rs: YogaResult[], id: string) => assert.equal(find(rs, id).length, 0, `${id} should not form`);

test('rule table is well formed', () => {
  const ids = new Set<string>();
  for (const d of ALL_YOGAS) {
    assert.ok(!ids.has(d.id), `duplicate id ${d.id}`);
    ids.add(d.id);
    assert.ok(d.sources.length > 0, `${d.id} has no source`);
    assert.ok(d.rule && d.result, `${d.id} needs rule and result text`);
    assert.ok(CATEGORY_ORDER.includes(d.category), `${d.id} has unknown category`);
  }
  assert.ok(ALL_YOGAS.length > 150);
  assert.match(sourceUrl('PD', '6.1-4')!, /wisdomlib\.org/);
  assert.equal(sourceUrl('BPHS', '34.13'), undefined);
});

test('incomplete charts give no yogas instead of throwing', () => {
  assert.deepEqual(detectYogas(null), []);
  assert.deepEqual(detectYogas({ lagna: { rasi: { index: 0 } }, positions: [{ name: 'Sun', longitude: 10 }] }), []);
});

test('chart helpers: lords, aspects, arudha', () => {
  const c = new YogaChart(chart(AR, { Sun: LE, Moon: TA, Mars: GE, Mercury: VI, Jupiter: SG, Venus: PI, Saturn: CP, Rahu: LE, Ketu: AQ }));
  assert.equal(c.lordOf(10), 'Saturn');
  assert.deepEqual(c.housesRuled('Mercury'), [3, 6]);
  assert.ok(c.aspectsSign('Jupiter', AR), 'Jupiter in Sagittarius aspects the 5th from it, Aries');
  assert.ok(!c.aspectsSign('Rahu', AQ), 'nodes have no aspect');
  // Mars (Lagna lord) is in the 3rd, so the Arudha Lagna is the 3rd from Gemini: Leo.
  assert.equal(c.arudha(1), LE);
  // Lord in the 7th: the pada falls on the house itself and moves to the 10th from it (Capricorn).
  const d = new YogaChart(chart(AR, { Sun: LE, Moon: TA, Mars: LI, Mercury: VI, Jupiter: SG, Venus: PI, Saturn: CP, Rahu: LE, Ketu: AQ }));
  assert.equal(d.arudha(1), CP);
  // Lord in the 4th: the pada falls in the 7th from the house (Libra) and moves to the 10th from there (Cancer).
  const e = new YogaChart(chart(AR, { Sun: LE, Moon: TA, Mars: CN, Mercury: VI, Jupiter: SG, Venus: PI, Saturn: CP, Rahu: LE, Ketu: AQ }));
  assert.equal(e.arudha(1), CN);
});

test('Mahapurusha: Hamsa from the Lagna, partial from the Moon only', () => {
  const base = { Sun: SG, Moon: AR, Mars: GE, Mercury: SG, Jupiter: CN, Venus: CP, Saturn: LE, Rahu: VI, Ketu: PI } as const;
  assert.equal(one(run(chart(AR, base)), 'hamsa').strength, 'full');
  // Taurus rising: Cancer is the 3rd house, but the 4th from the Moon in Aries.
  const fromMoon = one(run(chart(TA, base)), 'hamsa');
  assert.equal(fromMoon.strength, 'partial');
  assert.match(fromMoon.caveat!, /Phaladeepika 6\.4/);
  none(run(chart(TA, { ...base, Moon: GE })), 'hamsa');
});

test('Kemadruma forms bare, and is cancelled by a planet in a kendra', () => {
  // Moon in Taurus (2nd); the five planets avoid the Moon's 2nd/12th and every kendra.
  const bare = { Sun: PI, Moon: TA, Mars: VI, Mercury: [PI, 25], Jupiter: SG, Venus: PI, Saturn: VI, Rahu: LE, Ketu: AQ } as Record<Graha, number | [number, number]>;
  const k = one(run(chart(AR, bare)), 'kemadruma');
  assert.equal(k.strength, 'full');
  const c = one(run(chart(AR, { ...bare, Jupiter: CN })), 'kemadruma');
  assert.equal(c.strength, 'cancelled');
  assert.match(c.caveat!, /Jupiter in a kendra from the Lagna/);
  // A planet in the 2nd from the Moon removes the yoga altogether.
  none(run(chart(AR, { ...bare, Mars: GE })), 'kemadruma');
});

test('Gajakesari: full with benefic contact, absent when Jupiter is not in a kendra', () => {
  const g = { Sun: SG, Moon: AR, Mars: AQ, Mercury: SG, Jupiter: CN, Venus: CN, Saturn: LE, Rahu: VI, Ketu: PI } as const;
  assert.equal(one(run(chart(AR, g)), 'gajakesari').strength, 'full');
  none(run(chart(AR, { ...g, Jupiter: TA, Venus: TA })), 'gajakesari');
});

test('Nabhasa precedence: Sakata beats Rajju and the Sankhya yoga', () => {
  // All seven planets in Aries and Libra (1st and 7th): Sakata (shape), Rajju (all movable), Yuga (two signs).
  const rs = run(chart(AR, { Sun: AR, Moon: LI, Mars: AR, Mercury: [AR, 20], Jupiter: LI, Venus: LI, Saturn: AR, Rahu: GE, Ketu: SG }));
  one(rs, 'nabhasa-sakata');
  none(rs, 'nabhasa-rajju');
  none(rs, 'nabhasa-yuga');
});

test('Kendra–trikona Raja yoga, and its BPHS 34.15 cancellation', () => {
  // Aries: Sun (5th lord) with Saturn (10th and 11th lord) in Leo, the 5th.
  const rs = run(chart(AR, { Sun: [LE, 5], Moon: TA, Mars: GE, Mercury: VI, Jupiter: PI, Venus: LI, Saturn: [LE, 25], Rahu: CP, Ketu: CN }));
  const kt = find(rs, 'kendra-trikona').find(r => r.hit.label === 'Saturn + Sun' || r.hit.label === 'Sun + Saturn');
  assert.ok(kt, 'Sun–Saturn link should form');
  assert.equal(kt!.hit.strength, 'full');
  // Cancer: Moon (Lagna lord) and Jupiter (6th and 9th lord, moolatrikona Sagittarius = 6th) aspect each other.
  const c = run(chart(CN, { Sun: AR, Moon: CN, Mars: LE, Mercury: AR, Jupiter: CP, Venus: TA, Saturn: VI, Rahu: GE, Ketu: SG }));
  const mj = find(c, 'kendra-trikona').find(r => r.hit.label?.includes('Jupiter') && r.hit.label?.includes('Moon'));
  assert.ok(mj);
  assert.equal(mj!.hit.strength, 'cancelled');
  assert.match(mj!.hit.caveat!, /34\.15/);
});

test('Dharma-Karmadhipati from a 9th–10th exchange', () => {
  // Aries: Jupiter (9th lord) in Capricorn, Saturn (10th lord) in Sagittarius.
  const rs = run(chart(AR, { Sun: LE, Moon: TA, Mars: GE, Mercury: VI, Jupiter: CP, Venus: LI, Saturn: SG, Rahu: CN, Ketu: CP }));
  assert.match(one(rs, 'dharma-karmadhipati').why, /exchange signs/);
  one(rs, 'parivartana-maha');
});

test('Parivartana classes: Khala with the 3rd, Dainya with a dusthana', () => {
  // Aries: Mercury (3rd lord) in Cancer, Moon (4th lord) in Gemini -> 3rd and 4th houses: Khala.
  const khala = run(chart(AR, { Sun: LE, Moon: GE, Mars: TA, Mercury: CN, Jupiter: PI, Venus: LI, Saturn: AQ, Rahu: SG, Ketu: GE }));
  assert.equal(one(khala, 'parivartana-khala').label, '3rd ↔ 4th');
  none(khala, 'parivartana-maha');
  // Mars (Lagna lord) in Virgo, Mercury in Aries -> 1st and 6th: Dainya.
  const dainya = run(chart(AR, { Sun: LE, Moon: TA, Mars: VI, Mercury: AR, Jupiter: PI, Venus: LI, Saturn: AQ, Rahu: SG, Ketu: GE }));
  assert.equal(one(dainya, 'parivartana-dainya').label, '1st ↔ 6th');
});

test('Viparita: Harsha full, Vimala partial when the lord also rules a trikona', () => {
  // Aries: Mercury (6th lord) in Scorpio, the 8th; Jupiter (9th and 12th lord) in Virgo, the 6th.
  const rs = run(chart(AR, { Sun: LE, Moon: TA, Mars: GE, Mercury: SC, Jupiter: VI, Venus: LI, Saturn: AQ, Rahu: SG, Ketu: GE }));
  assert.equal(one(rs, 'harsha').strength, 'full');
  const v = one(rs, 'vimala');
  assert.equal(v.strength, 'partial');
  assert.match(v.caveat!, /9th/);
});

test('Neecha Bhanga: the dispositor of a debilitated Sun in a kendra', () => {
  // Aries: Sun debilitated in Libra; Venus (lord of Libra) in Cancer, the 4th.
  const rs = run(chart(AR, { Sun: LI, Moon: VI, Mars: LE, Mercury: SC, Jupiter: SG, Venus: CN, Saturn: GE, Rahu: AQ, Ketu: LE }));
  const nb = one(rs, 'neecha-bhanga');
  assert.match(nb.why, /Venus, lord of the debilitation sign, is in a kendra from the Lagna/);
  assert.equal(nb.strength, 'partial', 'one cancellation only');
  none(run(chart(AR, { Sun: LE, Moon: VI, Mars: LE, Mercury: SC, Jupiter: SG, Venus: CN, Saturn: GE, Rahu: AQ, Ketu: LE })), 'neecha-bhanga');
});

test('Jaimini: Arudha Lagna placement uses the chart’s own padas when given', () => {
  const pl = { Sun: LE, Moon: TA, Mars: GE, Mercury: VI, Jupiter: SG, Venus: PI, Saturn: CP, Rahu: LE, Ketu: AQ } as const;
  // Computed Arudha Lagna is Leo, the 5th.
  assert.match(one(run(chart(AR, pl)), 'jaimini-al-place').why, /Leo, the 5th/);
  // A chart that says the Arudha Lagna is Scorpio (8th) gets no yoga.
  none(run(chart(AR, pl, { specialLagnas: { arudhaPadas: [{ house: 1, rasi: { index: SC } }] } })), 'jaimini-al-place');
});

test('Pravrajya: four strong planets in one sign, led by the strongest', () => {
  const rs = run(chart(AR, { Sun: AQ, Moon: GE, Mars: LI, Mercury: PI, Jupiter: LI, Venus: LI, Saturn: [LI, 20], Rahu: CN, Ketu: CP }));
  const p = one(rs, 'pravrajya-four');
  assert.equal(p.strength, 'full');
  assert.match(p.why, /strongest is Saturn/);
});

test('Bhavartha Ratnakara rules apply only to their ascendant', () => {
  const pl = { Sun: LE, Moon: TA, Mars: GE, Mercury: VI, Jupiter: SG, Venus: LI, Saturn: CP, Rahu: CN, Ketu: CP } as const;
  one(run(chart(PI, pl)), 'br-pisces-1-9');
  none(run(chart(AR, pl)), 'br-pisces-1-9');
});

test('results are sorted by category, then strength', () => {
  const rs = run(chart(AR, { Sun: LI, Moon: VI, Mars: LE, Mercury: SC, Jupiter: SG, Venus: CN, Saturn: GE, Rahu: AQ, Ketu: LE }));
  const rank = { full: 0, partial: 1, cancelled: 2 };
  for (let i = 1; i < rs.length; i++) {
    const a = CATEGORY_ORDER.indexOf(rs[i - 1].def.category), b = CATEGORY_ORDER.indexOf(rs[i].def.category);
    assert.ok(a < b || (a === b && rank[rs[i - 1].hit.strength] <= rank[rs[i].hit.strength]), `order broken at ${rs[i].def.id}`);
  }
});

test('real charts from calculateChart produce explained yogas', () => {
  for (const [y, m, d, h, lat, lon] of [[1918, 10, 16, 8.87, 13, 77.58], [1990, 5, 15, 4.5, 28.6139, 77.209], [2001, 1, 20, 22, 12.97, 77.59]]) {
    const rs = detectYogas(calculateChart(y, m, d, h, lat, lon, 0, 'Lahiri') as unknown as ChartInput);
    assert.ok(rs.length >= 5, `${y}: only ${rs.length} yogas`);
    for (const r of rs) {
      assert.ok(r.hit.why.length > 10, `${r.def.id} has no explanation`);
      assert.ok(!/undefined|NaN/.test(r.hit.why + (r.hit.caveat ?? '')), `${r.def.id}: ${r.hit.why}`);
    }
  }
  // B.V. Raman's chart (16 Oct 1918): Mercury (9th lord) and Venus (10th lord) exchange signs.
  const raman = detectYogas(calculateChart(1918, 10, 16, 8.87, 13, 77.58, 0, 'Lahiri') as unknown as ChartInput);
  assert.ok(raman.some(r => r.def.id === 'dharma-karmadhipati'));
});
