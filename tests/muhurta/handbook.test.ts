// The Muhurta Chintamani tables (checked against Kedar Datt Joshi's edition) and the regional rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { getKaranaName } from '../../src/lib/panchang';
import { evaluate, rulesFor, type MomentState, type RuleContext } from '../../src/lib/muhurta/rules';
import {
  ANANDADI, ANANDADI_BAD, anandadiIndex, choghadiya, isShunyaTithi, nak28, purnimantaMonth, pushkara, raviYogaCount, weekdayMuhurtaFaults,
} from '../../src/lib/muhurta/handbook';
import { abhijitSpans, muhurtaStretches, type MuhurtaInput } from '../../src/lib/muhurta/engine';
import { moonLongitude, msToJd } from '../../src/lib/muhurta/astro';
import { segments } from '../../src/lib/muhurta/timeline';
import type { EventId } from '../../src/lib/muhurta/events';
import type { MuhurtaSlot } from '../../src/lib/muhurta/muhurtas';

sweph.set_ephe_path(path.resolve('ephe') + '/');
const lahiri = () => sweph.set_sid_mode(sweph.constants.SE_SIDM_LAHIRI, 0, 0);

const slot = (over: Partial<MuhurtaSlot> = {}): MuhurtaSlot => ({ n: 3, part: 'day', start: 0, end: 1, deity: 'Mitra', nakshatra: 16, cls: 'soft', ...over });

/** A Thursday forenoon in Magha: Shukla Tritiya, Rohini; the Sun in Shravana. */
function state(over: Partial<MomentState> = {}): MomentState {
  const s: MomentState = {
    start: 0, end: 1, tithi: 2, tithiSunrises: 1, karana: 1, karanaName: getKaranaName(1), nakshatra: 3, nak28: 3, yoga: 3, yogaBad: false,
    moonSign: 1, vara: 4, dayDate: '2027-02-11', isDay: true, dayFraction: 0.25, muhurta: slot(), eighth: { part: 'day', n: 3 },
    month: { start: 0, end: 1, index: 10, name: 'Magha', adhika: false, kshayaAfter: false, ritu: 5 }, solarMonth: 10,
    sunNakshatra: 21, sunSign: 9, ayana: 0, visha: false, gandanta: '', sankranti: false, jupiterSign: 3, people: [],
    lagna: 5, lagnaGandanta: false, godhuli: false,
    signs: [9, 1, 7, 9, 3, 8, 2, 10, 4], naks: [21, 3, 17, 21, 7, 19, 5, 23, 9],
    set: { Jupiter: false, Venus: false }, infancy: { Jupiter: false, Venus: false }, oldAge: { Jupiter: false, Venus: false },
    eclipseAfter: '', eclipseNakshatra: false,
    ...over,
  };
  return { ...s, nak28: over.nak28 ?? nak28(s.nakshatra, false) };
}
function hits(event: EventId, s: MomentState, ctx: Partial<RuleContext> = {}) {
  return evaluate(s, { event, strict: false, ...ctx }, rulesFor(event));
}
const ids = (event: EventId, s: MomentState, ctx: Partial<RuleContext> = {}) => hits(event, s, ctx).map((h) => h.id);
/** The Sun's nakshatra that makes no Ravi yoga with the Moon's (count 1). */
const noRavi = (moonNak: number) => ({ sunNakshatra: moonNak });

test('MC 1.6 and 1.8: krakacha, samvartaka and the dagdha, visha and hutashana tithis', () => {
  // Sunday Dvadashi: dagdha and hutashana (MC 1.8), and krakacha (12 + Sunday 1 = 13, MC 1.6)
  const sun12 = hits('general', state({ vara: 0, tithi: 11, nakshatra: 4, ...noRavi(4) }));
  const texts = sun12.filter((h) => h.id === 'mc.dagdhaTithi' || h.id === 'mc.krakacha').map((h) => h.text);
  assert.ok(texts.some((t) => t.includes('dagdha')) && texts.some((t) => t.includes('hutashana')) && texts.some((t) => t.startsWith('Krakacha')), texts.join(' | '));
  assert.ok(sun12.every((h) => h.effect !== 'reject'), 'the handbook faults are cautions');
  // Wednesday Dvitiya (krishna): visha; Wednesday Pratipada: samvartaka (in Punarvasu, which is no siddhi yoga on a Wednesday)
  assert.ok(hits('general', state({ vara: 3, tithi: 16, nakshatra: 6, ...noRavi(6) })).some((h) => h.text.includes('visha (poison)')));
  assert.ok(hits('general', state({ vara: 3, tithi: 0, nakshatra: 6, ...noRavi(6) })).some((h) => h.text.startsWith('Samvartaka')));
  // Saturday Shashthi: krakacha (6 + 7 = 13)
  assert.ok(ids('general', state({ vara: 6, tithi: 5, nakshatra: 4, ...noRavi(4) })).includes('mc.krakacha'));
});

test('MC 1.23-26: the Anandadi yogas, counted with Abhijit, as the commentary’s examples give them', () => {
  // Piyushadhara: on a Sunday, Shravana is the 23rd counted from Ashvini with Abhijit: Gada
  assert.equal(ANANDADI[anandadiIndex(0, nak28(21, false))], 'Gada');
  // Pitambara: a Friday in Purva Bhadrapada is the 6th from Uttara Ashadha: Dhvanksha
  assert.equal(ANANDADI[anandadiIndex(5, nak28(24, false))], 'Dhvanksha');
  // MC 1.30: utpata, mrityu, kana and siddhi start from Vishakha, P. Ashadha, Dhanishtha, Revati, Rohini, Pushya, U. Phalguni
  const starts = [15, 19, 22, 26, 3, 7, 11];
  starts.forEach((n, vara) => assert.deepEqual([0, 1, 2, 3].map((k) => ANANDADI[(anandadiIndex(vara, nak28(n, false)) + k) % 28]), ['Utpata', 'Mrityu', 'Kana', 'Siddhi']));
  // 13 bad yogas (MC 1.26); Rakshasa, Mrityu, Utpata and Kaladanda are avoided throughout
  assert.equal(Object.keys(ANANDADI_BAD).length, 13);
  assert.deepEqual(Object.entries(ANANDADI_BAD).filter(([, g]) => g === 60).map(([y]) => ANANDADI[+y]).sort(), ['Kaladanda', 'Mrityu', 'Rakshasa', 'Utpata']);
  // Abhijit shifts the count from Shravana on
  assert.equal(nak28(21, true), 21);
  assert.equal(nak28(21, false), 22);
  assert.equal(nak28(26, false), 27);
  const m = hits('general', state({ vara: 0, nakshatra: 16, ...noRavi(16) })).find((h) => h.id === 'mc.anandadi');
  assert.ok(m && m.text.startsWith('Mrityu') && m.text.includes('throughout'), m?.text);
});

test('MC 1.27: Ravi yoga at 4, 6, 9, 10, 13 and 20 from the Sun, and it lifts the handbook faults', () => {
  // Pitambara: the Sun in Krittika, the Moon in Ardra
  assert.equal(raviYogaCount(2, 5), 4);
  const bad = state({ vara: 0, tithi: 11, nakshatra: 4, ...noRavi(4) });
  assert.ok(ids('general', bad).includes('mc.dagdhaTithi'));
  const ravi = { ...bad, sunNakshatra: 1 }; // Bharani to Mrigashira: 4th
  const h = hits('general', ravi);
  assert.ok(h.some((x) => x.id === 'mc.raviYoga' && x.effect === 'prefer'));
  assert.ok(!h.some((x) => x.layer === 'handbook' && x.effect === 'avoid'), 'Ravi yoga lifts the handbook cautions');
  // ...but not the bans of the older texts: a Rikta tithi stays rejected
  assert.ok(ids('general', { ...ravi, tithi: 3 }).includes('tithi.rikta'));
});

test('MC 1.28-29, 1.22, 1.41-42: sarvartha siddhi adds strength and overrides the bad yogas; a strong Moon lifts them too', () => {
  // Sunday Hasta is sarvartha siddhi; on Dvadashi it overrides dagdha and krakacha
  const h = hits('general', state({ vara: 0, tithi: 11, nakshatra: 12, ...noRavi(12) }));
  assert.ok(h.some((x) => x.id === 'mc.sarvarthaSiddhi'));
  assert.ok(!h.some((x) => x.id === 'mc.dagdhaTithi' || x.id === 'mc.krakacha'));
  // Thursday Pushya is a siddhi yoga, but barred for marriage (MC 1.22)
  const thuPushya = state({ vara: 4, nakshatra: 7, ...noRavi(7) });
  assert.ok(ids('general', thuPushya).includes('mc.sarvarthaSiddhi'));
  assert.ok(!ids('marriage', thuPushya).includes('mc.sarvarthaSiddhi'));
  assert.ok(ids('marriage', thuPushya).includes('mc.siddhiException'));
  // A strong Moon for everyone lifts dagdha (MC 1.41); a weak one doesn't
  const sun12 = state({ vara: 0, tithi: 11, nakshatra: 4, ...noRavi(4) });
  const person = (house: number) => ({ who: 'you', tara: 1, house, fromBirth: 2, lagnaFromMoon: 1 });
  assert.ok(!ids('general', { ...sun12, people: [person(3)] }).includes('mc.dagdhaTithi'));
  assert.ok(ids('general', { ...sun12, people: [person(4)] }).includes('mc.dagdhaTithi'));
});

test('MC 1.5, 1.9, 1.11-13, 1.37: weekday nakshatras, yamaghanta (a ban for travel), tithi-nakshatra pairs and Kulika', () => {
  assert.ok(ids('general', state({ vara: 0, nakshatra: 1, ...noRavi(1) })).includes('mc.varaNakshatra')); // Sunday Bharani
  const yama = state({ vara: 0, nakshatra: 9, ...noRavi(9) }); // Sunday Magha
  assert.ok(hits('general', yama).some((h) => h.id === 'mc.yamaghanta' && h.effect === 'avoid'));
  assert.ok(hits('travel', yama).some((h) => h.id === 'mc.yamaghantaTravel' && h.effect === 'reject'));
  assert.ok(ids('general', state({ vara: 1, tithi: 11, nakshatra: 8, ...noRavi(8) })).includes('mc.tithiNakshatra')); // Dvadashi Ashlesha
  // Piyushadhara: on a Sunday Kulika is the 14th muhurta, Kalavela the 8th, Yamaghanta the 10th, Kantaka the 6th
  assert.deepEqual(weekdayMuhurtaFaults(0).map((f) => f.n), [14, 8, 10, 6]);
  assert.equal(weekdayMuhurtaFaults(6)[0].n, 2); // Saturday: Kulika is the 2nd
  const kulika = state({ vara: 0, nakshatra: 4, ...noRavi(4), muhurta: slot({ n: 14 }) });
  assert.ok(hits('general', kulika).some((h) => h.id === 'mc.weekdayMuhurta' && h.text.startsWith('Kulika')));
  assert.ok(!ids('general', { ...kulika, muhurta: slot({ n: 14, part: 'night' }) }).includes('mc.weekdayMuhurta'), 'not at night');
});

test('MC 2.48 and 2.50: Panchaka bars travel south; Tripushkara multiplies gains and losses', () => {
  const panchaka = state({ moonSign: 10, nakshatra: 23, ...noRavi(23) });
  assert.ok(ids('travel', panchaka, { direction: 'south' }).includes('mc.panchakaSouth'));
  assert.ok(!ids('travel', panchaka, { direction: 'north' }).includes('mc.panchakaSouth'));
  assert.equal(pushkara(7, 0, 15), 3); // Saptami, Sunday, Vishakha
  assert.equal(pushkara(2, 6, 13), 2); // Dvitiya, Saturday, Chitra
  assert.equal(pushkara(3, 6, 13), 0);
  const tri = state({ vara: 0, tithi: 6, nakshatra: 15, ...noRavi(15) });
  assert.ok(hits('business', tri).some((h) => h.id === 'mc.pushkaraGain' && h.effect === 'prefer'));
  assert.ok(hits('medical', tri).some((h) => h.id === 'mc.pushkaraLoss'));
});

test('regional rules: only when the region is chosen', () => {
  // Chaitra (full-moon month) Ashtami is shunya; the dark fortnight belongs to the next full-moon month
  assert.equal(purnimantaMonth(11, 20), 0);
  assert.ok(isShunyaTithi(0, 7) && isShunyaTithi(0, 22));
  assert.ok(isShunyaTithi(2, 12) && isShunyaTithi(2, 28) && !isShunyaTithi(2, 13)); // Jyeshtha: shukla 13 and krishna 14
  const chaitra8 = state({ tithi: 7, nakshatra: 4, ...noRavi(4), month: { start: 0, end: 1, index: 0, name: 'Chaitra', adhika: false, kshayaAfter: false, ritu: 0 } });
  assert.ok(!ids('general', chaitra8).includes('region.shunya'));
  assert.ok(ids('general', chaitra8, { region: 'north' }).includes('region.shunya'));
  // Holashtaka: Phalguna shukla 8 to the full moon
  const holi = state({ tithi: 10, nakshatra: 4, ...noRavi(4), month: { start: 0, end: 1, index: 11, name: 'Phalguna', adhika: false, kshayaAfter: false, ritu: 5 } });
  assert.ok(ids('marriage', holi, { region: 'north' }).includes('region.holashtaka'));
  assert.ok(!ids('marriage', holi, { region: 'south' }).includes('region.holashtaka'));
  // Rahu kalam: the 8th eighth of a Sunday, the 2nd of a Monday
  assert.ok(hits('general', state({ vara: 0, nakshatra: 4, ...noRavi(4), eighth: { part: 'day', n: 8 } }), { region: 'south' }).some((h) => h.text.startsWith('Rahu kalam')));
  assert.ok(hits('general', state({ vara: 1, nakshatra: 4, ...noRavi(4), eighth: { part: 'day', n: 2 } }), { region: 'south' }).some((h) => h.text.startsWith('Rahu kalam')));
  assert.ok(!ids('general', state({ vara: 1, nakshatra: 4, ...noRavi(4), eighth: { part: 'day', n: 2 } })).includes('region.rahuKalam'));
});

test('Choghadiya follows the hora order by day and by night', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => choghadiya(0, 'day', n)), ['Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg']);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => choghadiya(0, 'night', n)), ['Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh']);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => choghadiya(1, 'night', n)), ['Char', 'Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit', 'Char']);
  assert.equal(choghadiya(6, 'day', 1), 'Kaal');
});

test('the engine: Abhijit spans, and the regional rules in a real search', () => {
  lahiri();
  const jd0 = msToJd(Date.UTC(2027, 0, 1));
  const naks = segments(moonLongitude, 360 / 27, 27, jd0, jd0 + 60);
  const spans = abhijitSpans(naks);
  assert.ok(spans.length >= 2 && spans.length <= 3, `${spans.length} spans`);
  for (const sp of spans) {
    const hours = (sp.end - sp.start) / 3600000;
    assert.ok(hours > 6 && hours < 10, `${hours} h`);
    const mid = moonLongitude(msToJd((sp.start + sp.end) / 2)).a;
    assert.ok(mid > 276.6 && mid < 280.9, `${mid}`);
  }
  const input = (region?: 'south'): MuhurtaInput => ({
    event: 'general', date: '2027-03-01', days: 7, lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata', ayanamshaKey: 'lahiri', setAyanamsha: lahiri, region,
  });
  const south = muhurtaStretches(input('south'));
  assert.ok(south.some((s) => s.ids.includes('region.rahuKalam')));
  assert.ok(!muhurtaStretches(input()).some((s) => s.ids.includes('region.rahuKalam')));
  // Rahu kalam, Yamaganda and Gulika kalam are three eighths of the day: about 4.4 hours at Delhi in March
  const rahuMs = south.filter((s) => s.ids.includes('region.rahuKalam')).reduce((t, s) => t + s.end - s.start, 0);
  assert.ok(Math.abs(rahuMs / 7 / 3600000 - 4.4) < 0.25, `${rahuMs / 7 / 3600000} h a day`);
});
