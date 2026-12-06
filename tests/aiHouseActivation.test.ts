// Bhava Bala and house activation in the AI tools (MCP and REST).
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { AI_TOOLS, runTool } from '../src/lib/aiTools';
import { OUTPUT_SCHEMAS } from '../src/lib/aiOutputSchemas';
import { housesOfCustomQuestion, QUESTION_HOUSES } from '../src/lib/astroService';
import { describeTimingMethod } from '../src/lib/timingMethod';

sweph.set_ephe_path(path.resolve('ephe') + '/');

const BIRTH = { date: '1990-05-15', time: '10:30', lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata' };
const tool = (name: string) => AI_TOOLS.find((t) => t.name === name)!;
type Row = { house: number; share: number; natalShare: number; rank: number; triggers: string[] };

test('get_birth_chart includes the 12 houses\' Bhava Bala, strongest first', async () => {
  const out = await runTool(tool('get_birth_chart'), BIRTH);
  assert.ok(out.ok, out.ok ? '' : out.message);
  const r = out.result as { bhavaBala: { houses: { rank: number; house: number; rupas: number }[] } };
  OUTPUT_SCHEMAS.get_birth_chart.parse(r);
  assert.equal(r.bhavaBala.houses.length, 12);
  assert.deepEqual(r.bhavaBala.houses.map((h) => h.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual([...r.bhavaBala.houses.map((h) => h.house)].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (let i = 1; i < 12; i++) assert.ok(r.bhavaBala.houses[i - 1].rupas >= r.bhavaBala.houses[i].rupas);
});

test('get_timing_of_events: every best window and month carries the marriage houses\' activation', async () => {
  const out = await runTool(tool('get_timing_of_events'), { ...BIRTH, question: 'marriage', from: '2027-01-01', months: 24 });
  assert.ok(out.ok, out.ok ? '' : out.message);
  const r = out.result as {
    houseActivation: { questionHouses: number[]; wholeWindow: { combinedShare: number; houses: Row[] } };
    bestWindows: { houseActivation: { combinedShare: number; houses: Row[] } }[];
    monthlyScore: { questionHousesShare: number; bestHouseRank: number }[];
  };
  OUTPUT_SCHEMAS.get_timing_of_events.parse(r);
  assert.deepEqual(r.houseActivation.questionHouses, QUESTION_HOUSES.marriage);
  assert.deepEqual(r.houseActivation.wholeWindow.houses.map((h) => h.house), [7, 2, 11]);
  assert.ok(r.bestWindows.length > 0);
  for (const w of r.bestWindows) {
    const sum = w.houseActivation.houses.reduce((s, h) => s + h.share, 0);
    assert.ok(Math.abs(sum - w.houseActivation.combinedShare) < 0.3, `${sum} vs ${w.houseActivation.combinedShare}`);
    for (const h of w.houseActivation.houses) assert.ok(h.rank >= 1 && h.rank <= 12);
  }
  assert.equal(r.monthlyScore.length, 24);
  for (const m of r.monthlyScore) {
    assert.ok(m.questionHousesShare > 0 && m.questionHousesShare < 100);
    assert.ok(m.bestHouseRank >= 1 && m.bestHouseRank <= 10);
  }
});

test('goodTime has no houses of its own: the most active houses are shown; houses can be passed in', async () => {
  const out = await runTool(tool('get_timing_of_events'), { ...BIRTH, question: 'goodTime', from: '2027-01-01', months: 12 });
  assert.ok(out.ok, out.ok ? '' : out.message);
  const r = out.result as { bestWindows: { houseActivation: { houses: Row[]; note?: string } }[]; monthlyScore: { mostActiveHouse: number }[] };
  assert.ok(r.bestWindows.every((w) => w.houseActivation.houses.length === 3 && w.houseActivation.houses[0].rank === 1));
  assert.ok(r.monthlyScore.every((m) => m.mostActiveHouse >= 1 && m.mostActiveHouse <= 12));

  const out2 = await runTool(tool('get_timing_of_events'), { ...BIRTH, question: 'job', from: '2027-01-01', months: 12, houses: [5] });
  assert.ok(out2.ok, out2.ok ? '' : out2.message);
  assert.deepEqual((out2.result as { houseActivation: { questionHouses: number[] } }).houseActivation.questionHouses, [5]);
});

test('custom questions: the houses come from the rules that help', async () => {
  const q = {
    id: 'q', name: 'Child',
    dashaRules: [{ id: 'd1', target: 'Lord of 5th', level: 'Both', multiplier: 1.5 }, { id: 'd2', target: 'Lord of 6th', level: 'AD', multiplier: 0.8 }],
    transitRules: [
      { id: 't1', target: 'Jupiter', relation: 'Occupying', referenceType: 'House in ascendant chart', referenceValue: 9, multiplier: 1.3 },
      { id: 't2', target: 'Saturn', relation: 'Occupying', referenceType: 'Sahama', referenceValue: 'Putra', multiplier: 1.2 },
    ],
  };
  assert.deepEqual(housesOfCustomQuestion(q), [5, 9]);
  const out = await runTool(tool('get_timing_of_custom_question'), { ...BIRTH, question: q, from: '2027-01-01', months: 12 });
  assert.ok(out.ok, out.ok ? '' : out.message);
  const r = out.result as { houseActivation: { questionHouses: number[] } };
  OUTPUT_SCHEMAS.get_timing_of_custom_question.parse(r);
  assert.deepEqual(r.houseActivation.questionHouses, [5, 9]);
});

test('get_house_activation ranks the 12 houses per month and per year, with triggers and focus peaks', async () => {
  const out = await runTool(tool('get_house_activation'), { ...BIRTH, from: '2027-01-01', to: '2027-12-31', houses: [7, 10] });
  assert.ok(out.ok, out.ok ? '' : out.message);
  const r = out.result as {
    wholeRange: Row[]; periods: { period: string; mostActive: Row[]; focus: Row[] }[];
    peakPeriodForEachFocusHouse: { house: number; period: string }[];
  };
  OUTPUT_SCHEMAS.get_house_activation.parse(r);
  assert.equal(r.periods.length, 12);
  assert.equal(r.periods[0].period, '2027-01');
  assert.deepEqual(r.wholeRange.map((h) => h.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.ok(Math.abs(r.wholeRange.reduce((s, h) => s + h.share, 0) - 100) < 0.5);
  assert.ok(r.periods.every((p) => p.mostActive.length === 4 && p.mostActive[0].rank === 1 && p.focus.length === 2));
  assert.ok(r.wholeRange.some((h) => h.triggers.length > 0));
  assert.deepEqual(r.peakPeriodForEachFocusHouse.map((p) => p.house), [7, 10]);

  const years = await runTool(tool('get_house_activation'), { ...BIRTH, by: 'year', from: '2025-01-01', to: '2034-12-31' });
  assert.ok(years.ok, years.ok ? '' : years.message);
  assert.deepEqual((years.result as { periods: { period: string }[] }).periods.map((p) => p.period), Array.from({ length: 10 }, (_, i) => String(2025 + i)));

  const tooLong = await runTool(tool('get_house_activation'), { ...BIRTH, by: 'year', from: '2000-01-01', to: '2150-01-01' });
  assert.ok(!tooLong.ok);
});

test('get_timing_method explains house activation with the default weights', () => {
  const m = describeTimingMethod() as { houseActivation: { groups: Record<string, string>; questionHouses: string } };
  assert.match(m.houseActivation.groups.transit, /Jupiter x1\.5/);
  assert.match(m.houseActivation.questionHouses, /marriage 7, 2, 11/);
});
