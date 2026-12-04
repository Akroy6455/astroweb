// Custom Timing of Events questions written as URL rules (d= and t=), and the design guide's examples.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRuleText } from '../src/lib/ruleText';
import { buildReport, readParams, reportText, CUSTOM_QUESTION_HELP } from '../src/lib/report';
import { describeTimingMethod } from '../src/lib/timingMethod';
import { AI_TOOLS, runTool } from '../src/lib/aiTools';

const tool = (n: string) => AI_TOOLS.find((t) => t.name === n)!;

test('rules parse from short aliases into the builder format', () => {
  const r = parseRuleText('Having a child', ['Lord of 5th|any|1.5', 'PK|MD|1.2'], ['Jupiter|occupy|moonhouse|5|1.3', 'Saturn|vedha|sahama|Putra|0.85', 'Lord of 5th|in|rasi|Own or Exalted|1.2']);
  assert.ok(r.ok);
  assert.deepEqual(r.question.dashaRules[0], { target: 'Lord of 5th', level: 'Any', multiplier: 1.5 });
  assert.deepEqual(r.question.transitRules[0], { target: 'Jupiter', relation: 'Occupying', referenceType: 'House in moon chart', referenceValue: 5, multiplier: 1.3 });
  assert.deepEqual(r.question.transitRules[1], { target: 'Saturn', relation: 'Vedha', referenceType: 'Sahama', referenceValue: 'Putra', multiplier: 0.85 });
  assert.equal(r.question.transitRules[2].referenceValue, 'Own or Exalted');
  // the builder's own names work too
  const full = parseRuleText('x', [], ['Jupiter|House aspect|House in ascendant chart|5|1.2']);
  assert.ok(full.ok && full.question.transitRules[0].relation === 'House aspect');
});

test('every mistake is reported at once', () => {
  const r = parseRuleText('x', ['Lord of 5th|sometimes|1.5', 'Jupiter|any'], ['Jupiter|near|house|5|1.3', 'Venus|occupy|planet|5|9']);
  assert.ok(!r.ok);
  assert.equal(r.errors.length, 5, r.errors.join('\n'));
  assert.ok(!parseRuleText('x', [], []).ok);
});

test('the report runs a custom question from URL rules', async () => {
  const qs = new URLSearchParams('date=1990-05-15&time=14:30&place=Delhi&ask=Having a child&months=36');
  for (const d of ['Lord of 5th|any|1.5', 'Jupiter|any|1.3']) qs.append('d', d);
  for (const t of ['Jupiter|occupy|house|5|1.3', 'Jupiter|occupy|sahama|Putra|1.3', 'Nobody|occupy|house|5|1.3']) qs.append('t', t);
  const out = await buildReport(readParams(qs));
  assert.equal(out.kind, 'report');
  const text = reportText(out);
  assert.match(text, /Your question: Having a child \(custom rules\)/);
  assert.match(text, /Transit rule: Jupiter\|Occupying\|Sahama\|Putra\|1\.3/);
  assert.match(text, /could not be used/); // "Nobody" is not a target
  assert.match(text, /Best window #1 for "Having a child"/);
  assert.doesNotMatch(text, /Timing of Events \(Uttar\): Job/); // built-ins left out unless timing=all
  assert.match(text, /cq=/); // the chart link carries the question to the builder
});

test('bad rules come back as a readable message', async () => {
  const qs = new URLSearchParams('date=1990-05-15&time=14:30&place=Delhi&d=Lord of 5th|often|1.5');
  const out = await buildReport(readParams(qs));
  assert.equal(out.kind, 'error');
  assert.match(reportText(out), /level must be md, ad, pd, both/);
});

test('the design guide and its examples are usable as written', async () => {
  const m = describeTimingMethod().customQuestions;
  assert.ok(m.designGuide.areas.some((a) => a.question.startsWith('Children')));
  const r = await runTool(tool('get_timing_of_custom_question'), { date: '1990-05-15', time: '14:30', place: 'Delhi', question: m.examExample.question, months: 24 });
  assert.ok(r.ok, !r.ok ? r.message : '');
  assert.equal((r.result as { warnings?: string[] }).warnings, undefined, JSON.stringify((r.result as { warnings?: string[] }).warnings));
  // the usage page's example URL parses
  const example = CUSTOM_QUESTION_HELP.find((l) => l.startsWith('Example'))!;
  const sp = new URL(example.slice(example.indexOf('http'))).searchParams;
  assert.ok(parseRuleText(sp.get('ask') ?? '', sp.getAll('d'), sp.getAll('t')).ok);
});
