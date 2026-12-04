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
    start: 0, end: 1, tithi: 2, tithiSunrises: 1, karana: 1, karanaName: getKaranaName(1), nakshatra: 3, nak28: 3, yoga: 3, yogaBad: false,
    moonSign: 1, vara: 4, dayDate: '2027-02-11', isDay: true, dayFraction: 0.25, muhurta: slot(), eighth: { part: 'day', n: 3 },
    month: { start: 0, end: 1, index: 10, name: 'Magha', adhika: false, kshayaAfter: false, ritu: 5 }, solarMonth: 10,
    sunNakshatra: 21, sunSign: 9, ayana: 0, visha: false, gandanta: '', sankranti: false, jupiterSign: 3, people: [],
    // Virgo rising; Sun and Mercury in Capricorn, Moon in Taurus, Mars in Scorpio, Jupiter in Cancer, Venus in Sagittarius,
    // Saturn in Gemini, Rahu in Aquarius, Ketu in Leo: the 7th and 8th are empty, no kartari, the Moon is alone, no latta
    lagna: 5, lagnaGandanta: false, godhuli: false,
    signs: [9, 1, 7, 9, 3, 8, 2, 10, 4],
    naks: [21, 3, 17, 21, 7, 19, 5, 23, 9],
    set: { Jupiter: false, Venus: false }, infancy: { Jupiter: false, Venus: false }, oldAge: { Jupiter: false, Venus: false },
    eclipseAfter: '', eclipseNakshatra: false,
    ...over,
  };
}
const withSign = (g: number, sign: number) => state().signs.map((x, i) => (i === g ? sign : x));
const withNak = (g: number, n: number) => state().naks.map((x, i) => (i === g ? n : x));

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
  const r = (over: Partial<MomentState>) => check('marriage', state(over), { months: 'lunar' }).rejected;
  assert.ok(r({ nakshatra: 5 }).includes('marriage.nakshatra'), 'Ardra is not a marriage nakshatra');
  // Solar months (the default): the Sun in Sagittarius is Pausha, barred; the Sun in Aries is Vaishakha, allowed
  assert.ok(check('marriage', state({ solarMonth: 9, sunSign: 8 })).rejected.includes('marriage.month'));
  assert.ok(!check('marriage', state({ solarMonth: 1, sunSign: 0 })).rejected.includes('marriage.month'));
  assert.ok(check('marriage', state({ solarMonth: 9, sunSign: 8 })).hits.find((h) => h.id === 'marriage.month')?.text.includes('solar month'));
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

test('common practice: the classical-only marriage bans become cautions; the core bans stay', () => {
  const common = (over: Partial<MomentState>, event: EventId = 'marriage') => check(event, state(over), { profile: 'common' });
  // Classical-only bans: a caution, with the reason given
  for (const [over, id] of [
    [{ vara: 2 }, 'marriage.weekday'], [{ tithi: 3 }, 'tithi.rikta'], [{ tithi: 7 }, 'marriage.ashtami'], [{ tithi: 26 }, 'marriage.lastFive'],
    [{ jupiterSign: 4 }, 'marriage.jupiterLeo'], [{ sunNakshatra: 7 }, 'major.sunInArdra'], [{ tithiSunrises: 0 }, 'tithi.kshayaVriddhiMajor'],
    [{ signs: withSign(2, 1) }, 'lagna.moonWithPlanet'],
  ] as [Partial<MomentState>, string][]) {
    assert.ok(check('marriage', state(over)).rejected.includes(id), `classical rejects ${id}`);
    const r = common(over);
    assert.ok(!r.rejected.includes(id), `common doesn't reject ${id}`);
    const hit = r.hits.find((h) => h.id === id);
    assert.equal(hit?.effect, 'avoid', id);
    assert.ok(hit?.text.includes('a caution in common practice'), id);
  }
  // Ashadha is allowed until chaturmasya
  assert.ok(check('marriage', state({ solarMonth: 3, sunSign: 2 })).rejected.includes('marriage.month'));
  assert.ok(!common({ solarMonth: 3, sunSign: 2 }).rejected.includes('marriage.month'));
  assert.ok(common({ month: { ...state().month, index: 3, name: 'Ashadha' }, tithi: 10 }).rejected.includes('marriage.chaturmasya'));
  // The bans published lists keep
  assert.ok(common({ nakshatra: 5 }).rejected.includes('marriage.nakshatra'));
  assert.ok(common({ solarMonth: 9, sunSign: 8 }).rejected.includes('marriage.month'), 'Pausha');
  assert.ok(common({ karana: 7, karanaName: getKaranaName(7) }).rejected.includes('karana.vishti'));
  assert.ok(common({ signs: withSign(2, 11) }).rejected.includes('lagna.jamitra'), 'a planet in the 7th');
  assert.ok(common({ set: { Jupiter: true, Venus: false } }).rejected.includes('planet.set'));
  // Other events are unchanged
  assert.ok(common({ tithi: 3 }, 'grihaArambha').rejected.includes('tithi.rikta'));
});

test('upanayana: first third of the day, study days, and the nakshatras counted from birth', () => {
  const r = (over: Partial<MomentState>) => check('upanayana', state(over)).rejected;
  assert.ok(r({ dayFraction: 0.5 }).includes('upanayana.firstThird'));
  assert.ok(r({ tithi: 0 }).includes('upanayana.anadhyaya'), 'Pratipada is a non-study day');
  assert.ok(r({ tithi: 5 }).includes('upanayana.anadhyaya'), 'the 6th');
  assert.ok(r({ people: [{ who: 'the child', tara: 0, house: 3, fromBirth: 10, lagnaFromMoon: 1 }] }).includes('upanayana.fromBirth'));
  assert.ok(check('upanayana', state({ month: { ...state().month, index: 6, name: 'Ashvina' } }), { months: 'lunar' }).rejected.includes('upanayana.month'));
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
  const p = (tara: number, house: number) => [{ who: 'you', tara, house, fromBirth: tara + 1, lagnaFromMoon: 1 }];
  assert.ok(check('general', state({ people: p(1, 8) })).rejected.includes('personal.chandrashtama'));
  const vipat = check('general', state({ people: p(2, 3) }));
  assert.equal(vipat.rejected.length, 0);
  assert.ok(vipat.remedy);
  assert.ok(check('general', state({ people: p(2, 3) }), { strict: true }).rejected.includes('personal.tara'));
  assert.equal(check('chudakarana', state({ nakshatra: 4, vara: 5, people: p(0, 1) })).remedy, false, 'Janma tara is acceptable for tonsure');
  assert.ok(check('general', state({ people: p(0, 1) })).remedy, 'but not for other work');
});

test('marriage lagna faults: jamitra, Kujashtama, Venus in the 6th, the Moon in 6/8/12, kartari, the Moon with a planet', () => {
  const r = (over: Partial<MomentState>) => check('marriage', state(over));
  assert.ok(r({ signs: withSign(6, 11) }).rejected.includes('lagna.jamitra'), 'Saturn in Pisces is the 7th from Virgo');
  const kuja = r({ signs: withSign(2, 0) });
  assert.ok(kuja.rejected.includes('lagna.eighth'), 'Mars in Aries is the 8th from Virgo');
  assert.ok(kuja.hits.find((h) => h.id === 'lagna.eighth')?.text.includes('Kujashtama'));
  assert.ok(r({ signs: withSign(5, 10) }).rejected.includes('lagna.venusSixth'), 'Venus in Aquarius is the 6th');
  assert.ok(r({ signs: withSign(1, 0), moonSign: 0 }).rejected.includes('lagna.moonDusthana'), 'the Moon in Aries is the 8th');
  const hemmed = state().signs.map((x, i) => (i === 6 ? 4 : i === 2 ? 6 : x)); // Saturn in Leo (12th), Mars in Libra (2nd)
  assert.ok(r({ signs: hemmed }).rejected.includes('lagna.kartari'));
  assert.ok(r({ signs: withSign(3, 1) }).rejected.includes('lagna.moonWithPlanet'), 'Mercury with the Moon in Taurus');
  assert.ok(r({}).hits.some((h) => h.id === 'lagna.marriageSign'), 'Virgo is a marriage lagna');
});

test('the 8th house: rejected for major rites, a caution for the rest; lagna gandanta likewise', () => {
  assert.ok(check('grihaPravesha', state({ signs: withSign(4, 0) })).rejected.includes('lagna.eighth'), 'Jupiter in the 8th');
  const minor = check('business', state({ signs: withSign(4, 0) }));
  assert.equal(minor.rejected.length, 0);
  assert.ok(minor.avoid);
  assert.ok(check('marriage', state({ lagnaGandanta: true })).rejected.includes('lagna.gandanta'));
  assert.ok(check('vehicle', state({ lagnaGandanta: true })).avoid);
});

test('Jupiter and Venus: set, infancy and old age bar marriage', () => {
  assert.ok(check('marriage', state({ set: { Jupiter: true, Venus: false } })).rejected.includes('planet.set'));
  assert.ok(check('chudakarana', state({ nakshatra: 4, vara: 5, set: { Jupiter: false, Venus: true } })).rejected.includes('planet.set'));
  assert.ok(check('marriage', state({ infancy: { Jupiter: false, Venus: true } })).rejected.includes('planet.youthAge'));
  assert.ok(check('marriage', state({ oldAge: { Jupiter: true, Venus: false } })).rejected.includes('planet.youthAge'));
  assert.equal(check('business', state({ set: { Jupiter: true, Venus: true } })).rejected.length, 0, 'not a rule for business');
});

test('eclipses, latta and a malefic in the Moon’s nakshatra bar marriage', () => {
  assert.ok(check('marriage', state({ eclipseAfter: 'total' })).rejected.includes('eclipse.after'));
  assert.ok(check('marriage', state({ eclipseAfter: 'partial' })).rejected.includes('eclipse.after'));
  assert.ok(check('marriage', state({ eclipseNakshatra: true })).rejected.includes('eclipse.nakshatra'));
  // The Sun kicks the 12th nakshatra ahead: the Sun in P. Ashadha (19) kicks Rohini (3)
  const latta = check('marriage', state({ naks: withNak(0, 19) }));
  assert.ok(latta.rejected.includes('marriage.latta'));
  assert.ok(latta.hits.find((h) => h.id === 'marriage.latta')?.text.includes('12th'));
  assert.ok(check('marriage', state({ naks: withNak(6, 3) })).rejected.includes('marriage.kruraSamyuta'), 'Saturn in Rohini with the Moon');
});

test('Godhuli lifts the tithi, nakshatra, yoga and karana faults for marriage, but not the weekday or the planets', () => {
  const ardra = { nakshatra: 5, godhuli: true };
  assert.ok(!check('marriage', state(ardra)).rejected.includes('marriage.nakshatra'), 'Ardra is lifted at Godhuli');
  assert.ok(!check('marriage', state({ ...ardra, karana: 7, karanaName: getKaranaName(7) })).rejected.includes('karana.vishti'), 'Vishti is lifted');
  assert.ok(check('marriage', state({ ...ardra, vara: 2 })).rejected.includes('marriage.weekday'), 'Tuesday stays barred');
  assert.ok(check('marriage', state({ ...ardra, set: { Jupiter: true, Venus: false } })).rejected.includes('planet.set'), 'a set Jupiter stays barred');
  assert.ok(check('marriage', state({ nakshatra: 5 })).rejected.includes('marriage.nakshatra'), 'without Godhuli Ardra is barred');
});

test('the 8th sign from a partner’s birth lagna or Moon sign is barred for major rites', () => {
  const person = (lagnaFromLagna?: number, lagnaFromMoon = 1) => [{ who: 'Asha', tara: 1, house: 3, fromBirth: 2, lagnaFromMoon, lagnaFromLagna }];
  const a = check('marriage', state({ people: person(8) }));
  assert.ok(a.rejected.includes('lagna.ashtama'));
  assert.ok(a.hits.find((h) => h.id === 'lagna.ashtama')?.text.includes('Asha’s birth lagna'));
  assert.ok(check('upanayana', state({ people: person(undefined, 8) })).rejected.includes('lagna.ashtama'));
  assert.ok(check('general', state({ people: [{ who: 'you', tara: 1, house: 8, fromBirth: 2, lagnaFromMoon: 1 }] })).hits.find((h) => h.id === 'personal.chandrashtama')?.text.includes('your Moon sign'));
});

test('house construction needs a soft, fixed or light nakshatra and the right month', () => {
  assert.ok(check('grihaArambha', state({ nakshatra: 5 })).rejected.includes('nakshatra.classRequired'));
  assert.equal(NAKSHATRA_CLASS[3], 'fixed');
  assert.ok(check('grihaArambha', state({ month: { ...state().month, index: 3, name: 'Ashadha' } }), { months: 'lunar' }).rejected.includes('grihaArambha.month'));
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
    assert.ok(/^(Magha|Phalguna|Vaishakha|Jyeshtha|Kartika|Margashirsha)$/.test(w.best.solarMonth), `solar month ${w.best.solarMonth}`);
    assert.ok([3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26].includes(w.best.nakshatra));
  }
  // Common practice finds more days, says so, and still keeps the nakshatra and month bans
  const common = findMuhurta(base({ event: 'marriage', date: '2027-01-01', days: 365, profile: 'common' }));
  const usableDays = (r: typeof res) => r.days.filter((d) => d.usableMinutes > 0).length;
  assert.equal(common.profile, 'common');
  assert.ok(usableDays(common) > 3 * usableDays(res), `${usableDays(common)} vs ${usableDays(res)} days`);
  assert.ok(common.notes.some((n) => n.startsWith('Common practice')));
  for (const w of common.windows) {
    assert.ok(/^(Magha|Phalguna|Vaishakha|Jyeshtha|Ashadha|Kartika|Margashirsha)$/.test(w.best.solarMonth), `solar month ${w.best.solarMonth}`);
    assert.ok([3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26].includes(w.best.nakshatra));
  }
  assert.throws(() => findMuhurta(base({ profile: 'loose' as never })), /profile/);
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
