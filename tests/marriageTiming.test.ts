// Marriage timing: the chart's marriage factors, the scoring groups, and the
// wiring into Timing of Events and the AI tools. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { computeMarriageNatal, kpSubLord, type MarriageChartInput } from '../src/lib/marriage/natal';
import { marriageOptions, scoreMarriageTiming, BPHS_MARRIAGE_ANTARDASHAS } from '../src/lib/marriage/engine';
import { MARRIAGE_SOURCES } from '../src/lib/marriage/sources';
import { computeCharaDasha, charaAt, countSigns } from '../src/lib/marriage/charaDasha';
import { calculateChart, calculateTaraNirnayData } from '../src/lib/astrology';
import { calculateTimingOfEvents, DEFAULT_TIMING_OPTIONS } from '../src/lib/timing_engine';
import { AI_TOOLS, runTool } from '../src/lib/aiTools';
import { OUTPUT_SCHEMAS } from '../src/lib/aiOutputSchemas';
import { describeTimingMethod } from '../src/lib/timingMethod';

sweph.set_ephe_path(path.resolve('ephe') + '/');

const [AR, TA, GE, CN, LE, VI, LI, SC, SG, CP, AQ, PI] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
void TA; void GE; void CN; void LE; void VI; void SC; void SG; void AQ; void PI;
const at = (sign: number, deg = 15) => sign * 30 + deg;

// Aries rising at 10°; Venus in Aries (in the Lagna), Mars (7th lord of Libra) in Libra: BPHS 18.34
function chartOf(lagna: number, pl: Record<string, number>, extra: Partial<MarriageChartInput> = {}): MarriageChartInput {
  return { lagna: { longitude: lagna }, positions: Object.entries(pl).map(([name, longitude]) => ({ name, longitude })), ...extra };
}
const BASE = chartOf(at(AR, 10), {
  Sun: at(PI, 20), Moon: at(CN, 4), Mars: at(LI, 12), Mercury: at(AQ, 28), Jupiter: at(SG, 6),
  Venus: at(AR, 22), Saturn: at(CP, 18), Rahu: at(GE, 9), Ketu: at(SG, 9),
});

test('KP sub lords follow the Vimshottari proportions inside each nakshatra', () => {
  assert.equal(kpSubLord(0.5), 'Ketu');              // Ashwini starts with its own lord, 0°46′40″ long
  assert.equal(kpSubLord(1), 'Venus');
  assert.equal(kpSubLord(360 / 27 + 0.1), 'Venus');  // Bharani (Venus) starts with Venus
  assert.equal(kpSubLord(360 / 27 - 0.01), 'Mercury'); // the last sub of Ashwini
});

test('the chart’s marriage factors: lords, karakas, sum points, Lot of Wedding, ages', () => {
  const m = computeMarriageNatal(BASE, 'male');
  assert.equal(m.lord(7), 'Venus');
  assert.deepEqual(m.karakas, ['Venus']);
  assert.equal(m.nadiKaraka, 'Venus');
  const f = computeMarriageNatal(BASE, 'female');
  assert.deepEqual(f.karakas, ['Venus', 'Jupiter']);
  assert.equal(f.nadiKaraka, 'Mars');

  // Jataka Parijata 14.27: Lagna lord Mars + 7th lord Venus
  const sum = m.points.find(p => p.id === 'sum-lagna-7')!;
  assert.ok(Math.abs(sum.longitude - ((at(LI, 12) + at(AR, 22)) % 360)) < 1e-9);

  // The Sun at 20° Pisces is in the 12th, above the horizon: a day birth
  assert.equal(m.dayBirth, true);
  const lotM = m.points.find(p => p.id === 'lot-wedding')!;
  const lotF = f.points.find(p => p.id === 'lot-wedding')!;
  assert.ok(Math.abs(lotM.longitude - ((at(AR, 10) + at(AR, 22) - at(CP, 18) + 720) % 360)) < 1e-9, 'man by day: Saturn to Venus');
  assert.ok(Math.abs(lotF.longitude - ((at(AR, 10) + at(CP, 18) - at(AR, 22) + 720) % 360)) < 1e-9, 'woman by day: Venus to Saturn');

  // Bhrigu Bindu: the midpoint from Rahu forward to the Moon
  const bb = m.points.find(p => p.id === 'bhrigu-bindu')!;
  assert.ok(Math.abs(bb.longitude - (at(GE, 9) + (at(CN, 4) - at(GE, 9)) / 2)) < 1e-9);

  // BPHS 18.34 needs the 7th lord in the 7th; here the 7th lord is Venus, in the 1st
  assert.ok(!m.ages.some(a => a.ref.includes('18.34')));
  // Jataka Parijata 14.32: 8 + Libra (7)
  assert.ok(m.ages.some(a => a.year === 15 && a.ref.includes('14.32')));
});

test('BPHS 18.34: Venus in the Lagna and the 7th lord in the 7th give years 27 and 30', () => {
  // Taurus rising: 7th lord Mars in Scorpio, Venus in Taurus
  const c = chartOf(at(TA, 10), { Sun: at(GE, 1), Moon: at(LE, 4), Mars: at(SC, 12), Mercury: at(GE, 20), Jupiter: at(SG, 6), Venus: at(TA, 22), Saturn: at(CP, 18), Rahu: at(GE, 9), Ketu: at(SG, 9) });
  const years = computeMarriageNatal(c).ages.filter(a => a.ref.includes('18.34')).map(a => a.year);
  assert.deepEqual(years, [27, 30]);
});

test('Phaladeepika 10.14 picks the stronger planet of each pair by Shadbala', () => {
  // 7th lord Venus at 22° Aries: Libra navamsa. The pair is Mars (sign lord) and Venus (navamsa lord)
  const strong = { ...BASE, shadbala: { Mars: { totalRupas: 4, requiredRupas: 5 }, Venus: { totalRupas: 7, requiredRupas: 5.5 }, Moon: { totalRupas: 9, requiredRupas: 6 } } };
  const m = computeMarriageNatal(strong);
  assert.equal(m.pd1014.lord7Nav, LI);
  assert.deepEqual(m.pd1014.planets, ['Venus', 'Moon'], m.pd1014.why);
});

// Synthetic 15-day points: only the fields the engine reads
const point = (date: string, md: string, ad: string, pd: string, t: Record<string, number>) => ({
  date, mdPlanet: md, adPlanet: ad, pdPlanet: pd, netScore: 50, percentage: 50,
  ...Object.fromEntries(Object.entries(t).map(([k, v]) => [`t${k}`, v])),
});
const quietSky = { Sun: at(CN, 1), Moon: at(CN, 1), Mars: at(VI, 1), Mercury: at(CN, 1), Jupiter: at(CP, 25), Venus: at(LE, 1), Saturn: at(TA, 25), Rahu: at(TA, 1), Ketu: at(SC, 1) };

test('scoring: groups add inside and multiply across; a pratyantar lord alone counts 0.6', () => {
  const pts = [
    point('2020-01-01T00:00:00Z', 'Sun', 'Mercury', 'Saturn', quietSky),
    point('2020-01-16T00:00:00Z', 'Sun', 'Mercury', 'Venus', quietSky),
    point('2020-02-01T00:00:00Z', 'Venus', 'Venus', 'Venus', { ...quietSky, Jupiter: at(LI, 25) }),
  ];
  const [quiet, pdOnly, strong] = scoreMarriageTiming(pts, BASE, null);
  const lord7 = (p: typeof quiet) => p.timingBreakdown.find(b => b.key === 'Marriage: Dasha 7th Lord/Venus');
  assert.equal(lord7(quiet), undefined);
  assert.ok(Math.abs(lord7(pdOnly)!.value - (1 + 0.5 * 0.6)) < 1e-9, 'Venus as pratyantar only: 1 + 0.5 x 0.6');
  assert.equal(lord7(strong)!.value, 1.5);
  assert.ok(strong.timingBreakdown.some(b => b.key === 'Marriage: Jupiter on 7th'));
  // The total is the product of the five groups
  const product = Object.values(strong.marriageGroups).reduce((a, b) => a * b, 1);
  assert.ok(Math.abs(strong.timingMultiplier - product) < 1e-9);
  assert.ok(strong.timingMultiplier > pdOnly.timingMultiplier && pdOnly.timingMultiplier >= quiet.timingMultiplier);
  // Every trigger names its source
  for (const b of strong.timingBreakdown) assert.ok(b.ref && b.name.includes(b.ref), b.name);
});

test('scoring: Saturn aspecting the Lot of Wedding weakens; exact Jupiter on a point scales with distance', () => {
  const m = computeMarriageNatal(BASE);
  const lot = m.points.find(p => p.id === 'lot-wedding')!.longitude;
  const lotSign = Math.floor(lot / 30);
  const pts = [
    point('2021-01-01T00:00:00Z', 'Sun', 'Sun', 'Sun', { ...quietSky, Saturn: ((lotSign + 3) % 12) * 30 + 10 }),
    point('2021-01-16T00:00:00Z', 'Sun', 'Sun', 'Sun', { ...quietSky, Jupiter: lot + 0.3 }),
    point('2021-02-01T00:00:00Z', 'Sun', 'Sun', 'Sun', { ...quietSky, Jupiter: lot + 2.7 }),
  ];
  const [sat, near, far] = scoreMarriageTiming(pts, BASE, null);
  assert.ok(sat.timingBreakdown.some(b => b.key === 'Marriage: Saturn on Lot' && b.value < 1));
  const exact = (p: typeof near) => p.timingBreakdown.find(b => b.key === 'Marriage: Exact Jupiter')!;
  assert.ok(exact(near).value > exact(far).value && exact(far).value > 1, `${exact(near).value} vs ${exact(far).value}`);
});

test('the BPHS antardasha table and the sources are labelled', () => {
  assert.ok(BPHS_MARRIAGE_ANTARDASHAS.Saturn.some(e => e.ad === 'Venus'));
  assert.equal(Object.values(BPHS_MARRIAGE_ANTARDASHAS).flat().length, 17);
  assert.equal(MARRIAGE_SOURCES.PD.checked, true);
  assert.equal(MARRIAGE_SOURCES.KP.checked, false);
});

test('settings saved before this engine keep working: new keys fall back to defaults', () => {
  const old = { enabled: true, lord7_venus_multiplier: 2, occupant7_dk_multiplier: 1.2, lord2_5_11_multiplier: 1.2, jupiter_7th_multiplier: 1.3, jupiter_7th_lord_multiplier: 1.2, double_transit_multiplier: 1.5, venus_vivaha_multiplier: 1.2, mars_7th_multiplier: 0.8 };
  const o = marriageOptions(old);
  assert.equal(o.lord7_venus_multiplier, 2);
  assert.equal(o.exact_orb_degrees, 3);
  assert.equal(o.chartSex, 'male');
  assert.equal(DEFAULT_TIMING_OPTIONS.marriage!.progression_multiplier, 1.2);
});

// 10 Jan 1985, 06:00 UT, Delhi
test('a real chart: Placidus cusps, progressions in every point, all five groups fire somewhere', () => {
  const chart = calculateChart(1985, 1, 10, 6, 28.6139, 77.209, 4, 'Raman');
  assert.equal(chart.cusps?.length, 12);
  const tn = calculateTaraNirnayData({ ...chart, birthDate: '1985-01-10T06:00:00.000Z' });
  const series = tn.transitTimeSeries;
  assert.ok(series.length > 2000);
  assert.equal(typeof series[100].pSun, 'number');
  assert.equal(typeof series[100].pVenus, 'number');

  const timed = calculateTimingOfEvents(series, chart.positions, chart.lagna as Parameters<typeof calculateTimingOfEvents>[2], true, DEFAULT_TIMING_OPTIONS, 'marriage',
    { jd: chart.jd, cusps: chart.cusps, bhavaBala: chart.bhavaBala, specialLagnas: chart.specialLagnas, ashtakavarga: chart.ashtakavarga, shadbala: chart.shadbala });
  assert.equal(timed.length, series.length);
  const groups = new Set(timed.flatMap((p: { timingBreakdown: { group: string }[] }) => p.timingBreakdown.map(b => b.group)));
  assert.deepEqual([...groups].sort(), ['A', 'B', 'C', 'D', 'E']);
  const keys = new Set(timed.flatMap((p: { timingBreakdown: { key: string }[] }) => p.timingBreakdown.map(b => b.key)));
  for (const k of ['Marriage: KP significators', 'Marriage: Progression', 'Marriage: Solar arc', 'Marriage: Profection', 'Marriage: Dasha portion']) {
    assert.ok(keys.has(k), `${k} never fires`);
  }
  // Progressed Sun moves about a degree a year: the solar arc at 30 is near 30°
  const at30 = series.find((p: { date: string }) => p.date.startsWith('2015-01'));
  const arc = ((at30.pSun - chart.positions.find((p: { name: string }) => p.name === 'Sun').longitude) + 360) % 360;
  assert.ok(arc > 28 && arc < 32, `solar arc ${arc}`);
});

test('get_timing_of_events for marriage: sex changes the reading and the answer carries the factors and sources', async () => {
  const tool = AI_TOOLS.find(t => t.name === 'get_timing_of_events')!;
  const birth = { date: '1990-05-15', time: '10:30', lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata', question: 'marriage', from: '2015-01-01', months: 24 };
  const man = await runTool(tool, birth);
  const woman = await runTool(tool, { ...birth, sex: 'female' });
  assert.ok(man.ok && woman.ok);
  type R = { marriage: { sex: string; sexNote?: string; factors: { karakas: string[] }; sources: { status: string }[] } };
  const m = man.result as R, w = woman.result as R;
  OUTPUT_SCHEMAS.get_timing_of_events.parse(w);
  assert.equal(m.marriage.sex, 'male');
  assert.ok(m.marriage.sexNote);
  assert.equal(w.marriage.sex, 'female');
  assert.equal(w.marriage.sexNote, undefined);
  assert.deepEqual(w.marriage.factors.karakas, ['Venus', 'Jupiter']);
  assert.ok(w.marriage.sources.some(s => s.status === 'later practice') && w.marriage.sources.some(s => s.status === 'read in the text'));
  const method = describeTimingMethod() as unknown as { builtInQuestions: { marriage: { groups: Record<string, string> } } };
  assert.deepEqual(Object.keys(method.builtInQuestions.marriage.groups), ['A', 'B', 'C', 'D', 'E']);
});

test('Phaladeepika 23.11 and 23.20: Jupiter’s transit bonus follows its bindus and the sign’s SAV', () => {
  const sky = { ...quietSky, Jupiter: at(LI, 25) };
  const withAv = (bav: number, sav: number) => ({ ...BASE, ashtakavarga: { bav: { Jupiter: Array(12).fill(bav) }, sav337: Array(12).fill(sav) } });
  const jup = (c: MarriageChartInput) => scoreMarriageTiming([point('2020-02-01T00:00:00Z', 'Sun', 'Sun', 'Sun', sky)], c, null)[0].timingBreakdown.find(b => b.key === 'Marriage: Jupiter on 7th')!;
  assert.equal(jup(BASE).value, 1.3);
  assert.ok(Math.abs(jup(withAv(4, 28)).value - 1.3) < 1e-9, 'neutral: 4 bindus, 28 SAV');
  assert.ok(Math.abs(jup(withAv(6, 35)).value - (1 + 0.3 * 1.5 * 1.25)) < 1e-9);
  assert.ok(Math.abs(jup(withAv(0, 20)).value - (1 + 0.3 * 0.25)) < 1e-9, 'floor at 0.25');
  assert.match(jup(withAv(6, 35)).name, /6 bindus, sign 35 SAV/);
  const off = scoreMarriageTiming([point('2020-02-01T00:00:00Z', 'Sun', 'Sun', 'Sun', sky)], withAv(6, 35), { ashtakavarga_transit_scaling: 0 })[0];
  assert.equal(off.timingBreakdown.find(b => b.key === 'Marriage: Jupiter on 7th')!.value, 1.3);
});

test('Chara dasha: counting direction, years, dual lords and sub-periods', () => {
  assert.equal(countSigns(AR, LE), 5);
  assert.equal(countSigns(CN, VI), 11, 'Cancer counts backward');
  const ms = Date.UTC(1990, 0, 1);
  const pos: Record<string, number> = { Sun: PI, Moon: VI, Mars: LE, Mercury: AQ, Jupiter: GE, Venus: TA, Saturn: LI, Rahu: AR, Ketu: LI };
  const d = computeCharaDasha(AR, p => pos[p], ms);
  const yrs = (s: number) => d.periods.find(p => p.sign === s)!.years;
  assert.equal(yrs(AR), 4, 'Mars 5th from Aries: 5 - 1');
  assert.equal(yrs(TA), 12, 'Venus in its own sign');
  assert.equal(yrs(CP), 4, 'Saturn exalted in Libra, 4th counting back: 3 + 1');
  // Aquarius: Saturn and Rahu outside it, neither in a sign it owns, no companions but Ketu with Saturn: Saturn
  assert.equal(d.lordUsed[AQ], 'Saturn');
  // The 9th from Aries is Sagittarius, a forward sign: Aries, Taurus, Gemini...
  assert.equal(d.forward, true);
  assert.deepEqual(d.periods.slice(0, 3).map(p => p.sign), [AR, TA, GE]);
  const at = charaAt(d, ms + 1)!;
  assert.equal(at.md, AR);
  assert.equal(at.ad, TA, 'the first sub-period is the next sign');
  // Second cycle: 12 minus the first
  assert.equal(d.periods.filter(p => p.sign === AR)[1].years, 8);
});

test('Chara dasha in marriage scoring: a period sign holding the Darakaraka scores, with its reason', () => {
  const c = { ...BASE, jd: 2447892.5 }; // 1990-01-01
  const m = computeMarriageNatal(c);
  const d = computeCharaDasha(m.lagnaSign, p => m.signOf(p), m.birthMs!);
  const dkSign = m.signOf(m.darakaraka!);
  const period = d.periods.find(p => p.sign === dkSign)!;
  const mid = new Date((period.start + period.end) / 2).toISOString();
  const [pt] = scoreMarriageTiming([point(mid, 'Sun', 'Sun', 'Sun', quietSky)], c, null);
  const hit = pt.timingBreakdown.find(b => b.key === 'Marriage: Chara dasha')!;
  assert.ok(hit, 'fires');
  assert.equal(hit.value, 1.3);
  assert.match(hit.name, new RegExp(`holds the Darakaraka ${m.darakaraka}`));
  assert.match(hit.ref, /K\.N\. Rao/);
});
