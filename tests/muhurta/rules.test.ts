// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { getKaranaName } from '../../src/lib/panchang';
import { NAKSHATRA_CLASS } from '../../src/lib/muhurta/tables';
import { RULES, evaluate, rulesFor, type MomentState, type RuleContext } from '../../src/lib/muhurta/rules';
import { citationUrl } from '../../src/lib/muhurta/sources';
import { findMuhurta, muhurtaDayBands, muhurtaStretches, natalMoon, type MuhurtaInput } from '../../src/lib/muhurta/engine';
import type { EventId } from '../../src/lib/muhurta/events';
import type { MuhurtaSlot } from '../../src/lib/muhurta/muhurtas';

sweph.set_ephe_path(path.resolve('ephe') + '/');
const lahiri = () => sweph.set_sid_mode(sweph.constants.SE_SIDM_LAHIRI, 0, 0);

const slot = (over: Partial<MuhurtaSlot> = {}): MuhurtaSlot => ({ n: 3, part: 'day', start: 0, end: 1, deity: 'Mitra', nakshatra: 16, cls: 'soft', ...over });

/** A clean Thursday forenoon in Magha: Shukla Tritiya, Rohini, Saubhagya, Bava, muhurta 3. */
function state(over: Partial<MomentState> = {}): MomentState {
  return {
    start: 0, end: 1, tithi: 2, tithiSunrises: 1, karana: 1, karanaName: getKaranaName(1), nakshatra: 3, yoga: 3, yogaBad: false,
    moonSign: 1, vara: 4, dayDate: '2027-02-11', isDay: true, dayFraction: 0.25, muhurta: slot(),
    month: { start: 0, end: 1, index: 10, name: 'Magha', adhika: false, kshayaAfter: false, ritu: 5 },
    sunNakshatra: 21, sunSign: 9, ayana: 0, visha: false, gandanta: '', sankranti: false, jupiterSign: 2, people: [],
    ...over,
  };
}

function check(event: EventId, s: MomentState, ctx: Partial<RuleContext> = {}) {
  const c: RuleContext = { event, strict: false, ...ctx };
  const hits = evaluate(s, c, rulesFor(event));
  const rejected = hits.filter((h) => h.effect === 'reject' || (h.effect === 'remedy' && c.strict));
  return { hits, ids: hits.map((h) => h.id), rejected: rejected.map((h) => h.id), remedy: hits.some((h) => h.effect === 'remedy'), avoid: hits.some((h) => h.effect === 'avoid') };
}

test('a clean moment has no faults, and every hit cites its source', () => {
  for (const event of ['general', 'marriage', 'upanayana', 'grihaArambha', 'travel', 'business'] as EventId[]) {
    const r = check(event, state());
    assert.deepEqual(r.rejected, [], `${event}: ${r.rejected.join(', ')}`);
    for (const h of r.hits) assert.ok(h.refs.length > 0, `${h.id} has no reference`);
  }
});

test('every citation links to its text', () => {
  for (const r of RULES) for (const ref of r.refs) assert.ok(citationUrl(ref), `${r.id}: no link for "${ref}"`);
  const required = check('annaprashana', state({ nakshatra: 5 })).hits.find((h) => h.id === 'nakshatra.classRequired');
  assert.ok(required && required.refs.every((ref) => citationUrl(ref)));
});

test('panchanga faults reject a moment for every event', () => {
  const cases: [string, Partial<MomentState>][] = [
    ['karana.vishti', { karana: 7, karanaName: getKaranaName(7) }],
    ['yoga.whole', { yoga: 16 }],
    ['yoga.whole', { yoga: 26 }],
    ['yoga.part', { yoga: 0, yogaBad: true }],
    ['yoga.part', { yoga: 18, yogaBad: true }],
    ['tithi.rikta', { tithi: 3 }],
    ['tithi.rikta', { tithi: 23 }],
    ['tithi.amavasya', { tithi: 29 }],
    ['muhurta.durmuhurta', { muhurta: slot({ durmuhurta: true }) }],
    ['muhurta.nightRejected', { isDay: false, muhurta: slot({ part: 'night', n: 2, rejected: true }) }],
    ['nakshatra.visha', { visha: true }],
  ];
  for (const [id, over] of cases) {
    for (const event of ['general', 'marriage', 'medical'] as EventId[]) {
      assert.ok(check(event, state(over)).rejected.includes(id), `${event}: expected ${id}`);
    }
  }
});

test('the part of Vishkambha after its first 3 nadikas is fine', () => {
  assert.deepEqual(check('general', state({ yoga: 0, yogaBad: false })).rejected, []);
});

test('kshaya, vriddhi, sankranti and gandanta: rejected for major rites, a caution otherwise', () => {
  for (const over of [{ tithiSunrises: 0 }, { tithiSunrises: 2 }, { sankranti: true }, { gandanta: 'tithi' as const }, { gandanta: 'nakshatra' as const }]) {
    assert.ok(check('marriage', state(over)).rejected.length > 0, JSON.stringify(over));
    const minor = check('business', state(over));
    assert.equal(minor.rejected.length, 0, JSON.stringify(over));
    assert.ok(minor.avoid, JSON.stringify(over));
  }
});

test('marriage: nakshatras, months, weekdays and the seasons of the texts', () => {
  const r = (over: Partial<MomentState>) => check('marriage', state(over)).rejected;
  assert.ok(r({ nakshatra: 5 }).includes('marriage.nakshatra'), 'Ardra is not a marriage nakshatra');
  assert.ok(r({ vara: 2 }).includes('marriage.weekday'), 'Tuesday');
  assert.ok(r({ vara: 6 }).includes('marriage.weekday'), 'Saturday');
  assert.ok(r({ month: { ...state().month, index: 9, name: 'Pausha' } }).includes('marriage.month'), 'Pausha');
  assert.equal(r({ month: { ...state().month, index: 8, name: 'Margashirsha' } }).length, 0, 'Margashirsha is middling but allowed');
  assert.ok(r({ month: { ...state().month, index: 1, name: 'Adhika Vaishakha', adhika: true } }).includes('major.adhika'));
  assert.ok(r({ tithi: 7 }).includes('marriage.ashtami'));
  assert.ok(r({ tithi: 26 }).includes('marriage.lastFive'));
  assert.ok(r({ jupiterSign: 4 }).includes('marriage.jupiterLeo'));
  assert.ok(r({ sunNakshatra: 7 }).includes('major.sunInArdra'));
  // Chaturmasya: Ashadha shukla 11 to Kartika shukla 11
  const month = (index: number, adhika = false) => ({ ...state().month, index, adhika, name: 'x' });
  assert.ok(r({ month: month(4), tithi: 2 }).includes('marriage.chaturmasya'), 'Shravana');
  assert.ok(r({ month: month(7), tithi: 9 }).includes('marriage.chaturmasya'), 'Kartika shukla 10');
  assert.ok(!r({ month: month(7), tithi: 10 }).includes('marriage.chaturmasya'), 'Kartika shukla 11 ends it');
  assert.ok(!r({ month: month(3), tithi: 9 }).includes('marriage.chaturmasya'), 'Ashadha shukla 10 is before it');
  assert.ok(r({ month: month(3), tithi: 10 }).includes('marriage.chaturmasya'), 'Ashadha shukla 11 starts it');
  // Uttara Phalguni carries the Rigveda
  const good = check('marriage', state({ nakshatra: 11 })).hits.find((h) => h.id === 'marriage.nakshatraGood');
  assert.ok(good?.refs.includes('RV 10.85.13'));
  assert.equal(check('marriage', state()).hits.find((h) => h.id === 'major.adhika'), undefined);
});

test('upanayana: first third of the day, study days, and the nakshatras counted from birth', () => {
  const r = (over: Partial<MomentState>) => check('upanayana', state(over)).rejected;
  assert.ok(r({ dayFraction: 0.5 }).includes('upanayana.firstThird'));
  assert.ok(r({ tithi: 0 }).includes('upanayana.anadhyaya'), 'Pratipada is a non-study day');
  assert.ok(r({ tithi: 5 }).includes('upanayana.anadhyaya'), 'the 6th');
  assert.ok(r({ people: [{ who: 'the child', tara: 0, house: 3, fromBirth: 10 }] }).includes('upanayana.fromBirth'));
  assert.ok(r({ month: { ...state().month, index: 6, name: 'Ashvina' } }).includes('upanayana.month'));
});

test('travel: weekday and nakshatra direction bans; Abhijit lifts panchanga faults except going south', () => {
  assert.ok(check('travel', state({ vara: 1 }), { direction: 'east' }).rejected.includes('travel.weekdayDirection'), 'Monday bars the east');
  assert.equal(check('travel', state({ vara: 1 }), { direction: 'north' }).rejected.length, 0);
  assert.ok(check('travel', state({ nakshatra: 3 }), { direction: 'west' }).rejected.includes('travel.nakshatraDirection'), 'Rohini bars the west');
  const abhijit = slot({ n: 8, deity: 'Vidhi (Abhijit)', nakshatra: -1, cls: 'abhijit', abhijit: true });
  const sixth = { tithi: 5, muhurta: abhijit };
  assert.equal(check('travel', state(sixth), { direction: 'west' }).rejected.length, 0, 'Abhijit lifts the 6th tithi');
  assert.ok(check('travel', state(sixth), { direction: 'south' }).rejected.includes('travel.tithi'), 'but not when going south');
  assert.ok(check('travel', state({ ...sixth, muhurta: { ...abhijit, durmuhurta: true } }), { direction: 'west' }).rejected.includes('muhurta.durmuhurta'), 'a barred Abhijit stays barred');
});

test('personal: chandrashtama rejects; a bad tara needs a remedy (rejected in strict mode); birth tara is fine for tonsure', () => {
  const p = (tara: number, house: number) => [{ who: 'you', tara, house, fromBirth: tara + 1 }];
  assert.ok(check('general', state({ people: p(1, 8) })).rejected.includes('personal.chandrashtama'));
  const vipat = check('general', state({ people: p(2, 3) }));
  assert.equal(vipat.rejected.length, 0);
  assert.ok(vipat.remedy);
  assert.ok(check('general', state({ people: p(2, 3) }), { strict: true }).rejected.includes('personal.tara'));
  assert.equal(check('chudakarana', state({ nakshatra: 4, vara: 5, people: p(0, 1) })).remedy, false, 'Janma tara is acceptable for tonsure');
  assert.ok(check('general', state({ people: p(0, 1) })).remedy, 'but not for other work');
});

test('house construction needs a soft, fixed or light nakshatra and the right month', () => {
  assert.ok(check('grihaArambha', state({ nakshatra: 5 })).rejected.includes('nakshatra.classRequired'));
  assert.equal(NAKSHATRA_CLASS[3], 'fixed');
  assert.ok(check('grihaArambha', state({ month: { ...state().month, index: 3, name: 'Ashadha' } })).rejected.includes('grihaArambha.month'));
  assert.ok(check('grihaArambha', state({ vara: 0 })).rejected.includes('grihaArambha.weekday'));
});

const DELHI = { lat: 28.6139, lon: 77.209 };
const base = (over: Partial<MuhurtaInput>): MuhurtaInput => ({ event: 'general', date: '2027-01-01', days: 90, ...DELHI, ayanamshaKey: 'test-lahiri', setAyanamsha: lahiri, ...over });

test('a 90-day search: windows inside the range, ranked, at most two a day, and fast', () => {
  const t0 = Date.now();
  const res = findMuhurta(base({ people: [{ who: 'you', moonLon: 180 }] }));
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 1500, `90 days took ${elapsed} ms`);
  assert.equal(res.days.length, 90);
  assert.ok(res.windows.length > 0);
  const rank = { clean: 0, cautions: 1, remedy: 2, rejected: 3 };
  const perDay = new Map<string, number>();
  for (let i = 0; i < res.windows.length; i++) {
    const w = res.windows[i];
    assert.ok(w.start >= res.start && w.end <= res.end, 'inside the range');
    assert.ok(w.end - w.start >= 12 * 60000, 'at least 12 minutes');
    assert.ok(w.best.start >= w.start && w.best.end <= w.end, 'the best stretch lies inside');
    assert.notEqual(w.grade, 'rejected');
    if (i > 0) {
      const p = res.windows[i - 1];
      assert.ok(rank[p.grade] < rank[w.grade] || (p.grade === w.grade && p.best.score >= w.best.score), 'ranked');
    }
    perDay.set(w.dayDate, (perDay.get(w.dayDate) ?? 0) + 1);
    for (const h of [...w.best.reasons, ...w.best.cautions]) assert.ok(h.refs.length && h.refs.every((r) => r.url), `${h.id} cites a linked source`);
  }
  assert.ok([...perDay.values()].every((n) => n <= 2));
  assert.ok(res.days.every((d) => d.usableMinutes > 0 || d.reasons.length > 0), 'a day with nothing usable says why');
});

test('a year of marriage dates: only the allowed months and weekdays, in under 3 seconds', () => {
  const t0 = Date.now();
  const res = findMuhurta(base({ event: 'marriage', date: '2027-01-01', days: 365 }));
  assert.ok(Date.now() - t0 < 3000, `took ${Date.now() - t0} ms`);
  assert.ok(res.windows.length > 0);
  for (const w of res.windows) {
    assert.ok(![2, 6].includes(w.vara), 'no Tuesday or Saturday');
    assert.ok(/^(Magha|Phalguna|Vaishakha|Jyeshtha|Kartika|Margashirsha)$/.test(w.best.month), `month ${w.best.month}`);
    assert.ok([3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26].includes(w.best.nakshatra));
  }
});

test('a second person’s birth Moon: the test chart’s Moon is in Chitra (Raman), and bad input is refused', () => {
  const raman = () => sweph.set_sid_mode(sweph.constants.SE_SIDM_RAMAN, 0, 0);
  const moon = natalMoon('2000-06-11', '17:52', 25.7771, 87.4753, raman);
  assert.equal(moon?.nakshatra, 'Chitra');
  assert.equal(natalMoon('2000-6-11', '17:52', 25.7771, 87.4753, raman), null);
  assert.equal(natalMoon('2000-06-11', '5pm', 25.7771, 87.4753, raman), null);
  assert.equal(natalMoon('2000-06-11', '17:52', 95, 87.4753, raman), null);
});

test('the visha ghati of Chitra on 4 December 2026 matches Drik Panchang’s Varjyam (6:51-8:33 pm IST)', () => {
  const bands = muhurtaDayBands(base({ date: '2026-12-04', days: 1 }));
  for (let i = 1; i < bands.length; i++) assert.equal(bands[i].start, bands[i - 1].end, 'contiguous');
  assert.ok(bands.some((b) => b.title.includes('visha ghati of Chitra')));
  const visha = muhurtaStretches(base({ date: '2026-12-04', days: 1 })).filter((s) => s.ids.includes('nakshatra.visha'));
  assert.ok(visha.length > 0);
  const from = Math.min(...visha.map((b) => b.start));
  const to = Math.max(...visha.map((b) => b.end));
  const ist = (iso: string) => Date.parse(iso);
  assert.ok(Math.abs(from - ist('2026-12-04T18:51:00+05:30')) < 3 * 60000, `starts ${new Date(from).toISOString()}`);
  assert.ok(Math.abs(to - ist('2026-12-04T20:33:00+05:30')) < 3 * 60000, `ends ${new Date(to).toISOString()}`);
});
