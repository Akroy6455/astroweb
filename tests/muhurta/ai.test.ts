// find_muhurta (MCP and REST), its method resource and Muhurta chart links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { MUHURTA_METHOD_URI, muhurtaMethodDoc, summarizeMuhurta } from '../../src/lib/aiMuhurta';
import { AI_TOOLS, runTool } from '../../src/lib/aiTools';
import { AI_PROMPTS, AI_RESOURCES } from '../../src/lib/aiPrompts';
import { OUTPUT_SCHEMAS } from '../../src/lib/aiOutputSchemas';
import { buildChartLink, parseChartLink } from '../../src/lib/chartLink';
import { RULES } from '../../src/lib/muhurta/rules';

sweph.set_ephe_path(path.resolve('ephe') + '/');

const DELHI = { eventLat: 28.6139, eventLon: 77.209 };
const tool = AI_TOOLS.find((t) => t.name === 'find_muhurta')!;

test('find_muhurta: a year of marriage dates for a couple, valid against the output schema, with a chart link', async () => {
  const t0 = Date.now();
  const out = await runTool(tool, {
    event: 'marriage', from: '2027-01-01', days: 365, ...DELHI, rules: 'common', count: 5,
    date: '2000-06-11', time: '17:52', lat: 25.7771, lon: 87.4753, name: 'Asha',
    partnerDate: '1998-02-03', partnerTime: '7:15', partnerLat: 18.5204, partnerLon: 73.8567, partnerName: 'Ravi',
  });
  assert.ok(out.ok, out.ok ? '' : out.message);
  const r = out.result as ReturnType<typeof summarizeMuhurta>;
  assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms`);
  OUTPUT_SCHEMAS.find_muhurta.parse(r);
  assert.equal(r.rules, 'common');
  assert.equal(r.timezone, 'Asia/Kolkata');
  assert.deepEqual(r.people.map((p) => p.who), ['Asha', 'Ravi']);
  assert.equal(r.windows.length, 5);
  assert.ok(r.usableDays > 20, `${r.usableDays} usable days`);
  for (const w of r.windows) {
    assert.match(w.start, /^2027-\d{2}-\d{2} \d{2}:\d{2}$/);
    assert.equal(w.people.length, 2);
    assert.ok(w.reasons.every((h) => h.sources.length > 0 || h.rule === 'nakshatra.classRequired'));
  }
  assert.ok(r.chartLink?.includes('tab=muhurta') && r.chartLink.includes('mev=marriage') && r.chartLink.includes('mrules=common'), r.chartLink);
  assert.equal(r.method, MUHURTA_METHOD_URI);
});

test('find_muhurta: without birth details it needs the event place, and says what blocks the days', async () => {
  const general = await runTool(tool, { event: 'general', from: '2027-03-01', days: 10, eventPlace: 'Purnia' });
  assert.ok(general.ok, general.ok ? '' : general.message);
  const g = general.result as ReturnType<typeof summarizeMuhurta>;
  OUTPUT_SCHEMAS.find_muhurta.parse(g);
  assert.equal(g.people.length, 0);
  assert.ok(g.siteLink && !g.chartLink);
  assert.ok(g.notes.some((n) => n.includes('No birth Moon')));

  // Classical marriage in a month of Pausha: nothing usable, and the reasons are given
  const pausha = (await runTool(tool, { event: 'marriage', from: '2026-12-20', days: 7, ...DELHI })) as { ok: true; result: ReturnType<typeof summarizeMuhurta> };
  assert.ok(pausha.ok);
  assert.equal(pausha.result.windows.length, 0);
  assert.equal(pausha.result.blockedDays.length, 7);
  assert.ok(pausha.result.blockedDays.every((d) => d.reasons.length > 0));

  const noPlace = await runTool(tool, { event: 'general' });
  assert.ok(!noPlace.ok && noPlace.status === 422 && /place of the event/.test(noPlace.message));
  const half = await runTool(tool, { event: 'general', ...DELHI, partnerDate: '1998-02-03' });
  assert.ok(!half.ok && /partnerTime/.test(half.message));
  const travel = await runTool(tool, { event: 'marriage', ...DELHI, direction: 'east' });
  assert.ok(!travel.ok && /travel/.test(travel.message));
  const badEvent = await runTool(tool, { event: 'picnic', ...DELHI });
  assert.ok(!badEvent.ok && badEvent.status === 400);
});

test('the method resource lists every rule and the common practice cautions; the prompt names the tool', () => {
  const doc = muhurtaMethodDoc();
  for (const r of RULES) assert.ok(doc.includes(`| ${r.id} |`), r.id);
  assert.ok(doc.includes('a caution in common practice'));
  assert.ok(AI_RESOURCES.some((r) => r.uri === MUHURTA_METHOD_URI));
  const prompt = AI_PROMPTS.find((p) => p.name === 'muhurta_for_event')!;
  assert.ok(prompt.text({ event: 'marriage', eventPlace: 'Pune' }).includes('find_muhurta'));
});

test('chart links carry a Muhurta search both ways', () => {
  const url = buildChartLink({ date: '1990-05-15', time: '14:30', place: 'Delhi', tab: 'Muhurta', muhurta: { event: 'marriage', from: '2027-01-01', days: 365, rules: 'common', months: 'lunar', region: 'north' } });
  const back = parseChartLink(new URL(url).search)!;
  assert.deepEqual(back.muhurta, { event: 'marriage', from: '2027-01-01', days: 365, rules: 'common', months: 'lunar', region: 'north' });
  assert.ok(url.includes('mreg=north'));
  assert.equal(back.tab, 'Muhurta');
  // mev alone opens the Muhurta tab; bad values are dropped
  const loose = parseChartLink('?date=1990-05-15&time=14:30&mev=general&mfrom=2027-13&mdays=9999&mrules=x&mreg=east')!;
  assert.deepEqual(loose.muhurta, { event: 'general', from: undefined, days: undefined, rules: undefined, months: undefined, region: undefined });
  assert.equal(loose.tab, 'Muhurta');
});
