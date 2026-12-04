// Run with: npm test
// The Shadbala tuner in Tara Dasha Nirnay (Net Dasha Score): an MD/AD lord below 100% of its
// required rupas loses `shadbalaPoints` (default 100), above 100% gains them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { DEFAULT_NDS_WEIGHTS, generateDashaTimeSeries, getShadbalaModifier } from '../src/lib/nds_engine';
import type { DashaTimePoint, NDSWeights, ShadbalaStrengths } from '../src/lib/nds_engine';
import { calculateChart, calculateTaraNirnayData } from '../src/lib/astrology';

sweph.set_ephe_path(path.resolve('ephe') + '/');

const W = DEFAULT_NDS_WEIGHTS;
const SB: ShadbalaStrengths = {
  Sun: { totalRupas: 5.2, requiredRupas: 6.5 },     // 80%
  Jupiter: { totalRupas: 7.8, requiredRupas: 6.5 }, // 120%
  Mars: { totalRupas: 5, requiredRupas: 5 },        // exactly 100%
};
const score = (planet: 'Sun' | 'Jupiter' | 'Mars' | 'Rahu', w: NDSWeights, level: 'MD' | 'AD' | 'PD' | undefined = 'MD') =>
  getShadbalaModifier(planet, SB, w, level).score;

test('Shadbala tuner: below 100% loses 100, above gains 100, in the MD and AD only', () => {
  assert.equal(W.shadbalaPoints, 100);
  assert.equal(score('Sun', W, 'MD'), -100);
  assert.equal(score('Sun', W, 'AD'), -100);
  assert.equal(score('Jupiter', W, 'MD'), 100);
  assert.equal(score('Jupiter', W, 'AD'), 100);
  assert.equal(score('Mars', W, 'MD'), 0, 'exactly 100% changes nothing');
  assert.equal(score('Sun', W, 'PD'), 0);
  assert.equal(getShadbalaModifier('Sun', SB, W, undefined).score, 0, 'no dasha level (natal use), no change');
  assert.equal(score('Rahu', W, 'MD'), 0, 'Rahu and Ketu have no Shadbala of their own');
  assert.equal(getShadbalaModifier('Sun', undefined, W, 'MD').score, 0, 'no Shadbala data, no change');
  const [c] = getShadbalaModifier('Sun', SB, W, 'AD').conditions;
  assert.equal(c.key, 'shadbalaPoints');
  assert.match(c.name, /80% \(below 100%\) as AD lord/);
});

test('Shadbala tuner: its value is adjustable, 0 turns it off, saved settings without it get 100', () => {
  assert.equal(score('Sun', { ...W, shadbalaPoints: 40 }), -40);
  assert.equal(score('Jupiter', { ...W, shadbalaPoints: 40 }), 40);
  assert.equal(score('Sun', { ...W, shadbalaPoints: 0 }), 0);
  const saved: NDSWeights = { ...W };
  delete saved.shadbalaPoints;
  assert.equal(score('Sun', saved), -100);
  assert.equal(score('Jupiter', saved), 100);
  assert.equal(score('Sun', { ...W, disabledParams: { shadbalaPoints: true } }), 0);
});

// 10 Jan 1985, 06:00 UT, Delhi (a Thursday): the Moon (79%) and Mars (86%) are below 100%, the rest above
const sampleChart = () => calculateChart(1985, 1, 10, 6, 28.6139, 77.209, 4, 'Raman');

test("Tara Dasha Nirnay: every MD and AD lord's score moves by the tuner", () => {
  const chart = sampleChart();
  const al = chart.specialLagnas?.arudhaLagna?.rasi?.index ?? 0;
  const series = (w: NDSWeights) => generateDashaTimeSeries(chart.dasha, chart.yogaState, chart.positions, al, chart.awasthas, w, chart.shadbala);
  const on = series(W);
  const off = series({ ...W, shadbalaPoints: 0 });
  assert.ok(on.length > 100 && on.length === off.length);

  // The points expected for one lord: ±100 for Sun..Saturn; Rahu/Ketu take half of their dispositor's
  const planets = chart.yogaState.planets as Record<string, { house: number }>;
  const houses = chart.yogaState.houses as Record<number, { lord: string }>;
  const expected = (planet: string): number => {
    const sb = chart.shadbala[planet];
    if (sb) return sb.totalRupas > sb.requiredRupas ? 100 : sb.totalRupas < sb.requiredRupas ? -100 : 0;
    return expected(houses[planets[planet].house].lord) / 2;
  };
  const seen = new Set<string>();
  on.forEach((p: DashaTimePoint, i: number) => {
    const q = off[i];
    for (const [lord, a, b] of [[p.mdPlanet, p.mdResult, q.mdResult], [p.adPlanet, p.adResult, q.adResult]] as const) {
      const diff = a.netScore - b.netScore;
      assert.ok(Math.abs(diff - expected(lord)) <= 1, `${lord} at ${p.date}: ${diff} vs ${expected(lord)}`);
      seen.add(lord);
    }
  });
  assert.equal(seen.size, 9, 'all nine dasha lords checked');
  // A weak and a strong planet both exist in this chart, so both directions are exercised
  const pct = Object.values(chart.shadbala).map(s => s.totalRupas / s.requiredRupas);
  assert.ok(pct.some(x => x < 1) && pct.some(x => x > 1), `strengths ${pct.map(x => x.toFixed(2))}`);
});

test('Tara Nirnay from the server path passes the chart\'s Shadbala to the scoring', () => {
  const chart = sampleChart();
  const tn = calculateTaraNirnayData({ ...chart, birthDate: '1985-01-10T06:00:00.000Z' });
  const keys = tn.dashaTimeSeries.flatMap((p: DashaTimePoint) => [...p.mdResult.conditions, ...p.adResult.conditions].map(c => c.key));
  assert.ok(keys.includes('shadbalaPoints'));
});
