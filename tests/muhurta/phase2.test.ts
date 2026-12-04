// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { grahaPosition, msToJd, wrap180 } from '../../src/lib/muhurta/astro';
import { lagnaSegments } from '../../src/lib/muhurta/timeline';
import { risingSignSegments } from '../../src/lib/muhurta/lagna';
import { isSet, localEclipses, sampledSegments, setSpans } from '../../src/lib/muhurta/planets';

sweph.set_ephe_path(path.resolve('ephe') + '/');
const lahiri = () => sweph.set_sid_mode(sweph.constants.SE_SIDM_LAHIRI, 0, 0);
const utc = (iso: string) => Date.parse(iso);

test('the analytical lagna matches the sampled ascendant to within seconds (Delhi, 60°N, Sydney)', () => {
  lahiri();
  for (const [lat, lon] of [[28.6139, 77.209], [60, 10.75], [-33.87, 151.21]]) {
    const a = msToJd(utc('2026-12-04T00:00Z'));
    const fast = risingSignSegments(a, a + 2, lat, lon);
    const slow = lagnaSegments(a, a + 2, lat, lon);
    // Compare the boundaries both methods find inside the range
    const fb = fast.slice(1).map((s) => s.start);
    const sb = slow.slice(1).map((s) => s.start);
    assert.equal(fb.length, sb.length, `${lat}: ${fb.length} vs ${sb.length} lagna changes`);
    for (let i = 0; i < fb.length; i++) assert.ok(Math.abs(fb[i] - sb[i]) < 10000, `${lat}: boundary ${i} differs by ${(fb[i] - sb[i]) / 1000} s`);
    for (let i = 1; i < fast.length; i++) assert.equal(fast[i].index, (fast[i - 1].index + 1) % 12);
  }
});

test('a year of lagna changes is quick', () => {
  lahiri();
  const a = msToJd(utc('2027-01-01T00:00Z'));
  const t0 = Date.now();
  const segs = risingSignSegments(a, a + 365, 28.6139, 77.209);
  const ms = Date.now() - t0;
  assert.ok(segs.length > 4300 && segs.length < 4500, `${segs.length} lagnas`);
  assert.ok(ms < 1000, `${ms} ms`);
});

test('Jupiter and Venus are set at their conjunctions with the Sun and visible well away from them', () => {
  lahiri();
  for (const g of ['Jupiter', 'Venus'] as const) {
    // The closest approach to the Sun in 2026-2027, by daily sampling
    let best = 0;
    let bestGap = Infinity;
    const a = msToJd(utc('2026-01-01T00:00Z'));
    for (let d = 0; d < 730; d++) {
      const gap = Math.abs(wrap180(grahaPosition(a + d, g).lon - grahaPosition(a + d, 'Sun').lon));
      if (gap < bestGap) {
        bestGap = gap;
        best = a + d;
      }
    }
    assert.ok(isSet(best, g, 28.6), `${g} is set at its conjunction`);
    const spans = setSpans(g, best - 60, best + 60, 28.6);
    assert.equal(spans.length, 1, `${g}: one set span around the conjunction`);
    const days = (spans[0].end - spans[0].start) / 86400000;
    assert.ok(days > 5 && days < 90, `${g} set for ${days.toFixed(1)} days`);
  }
});

test('planet sign segments are contiguous and change by one sign at a time', () => {
  lahiri();
  const a = msToJd(utc('2027-01-01T00:00Z'));
  for (const g of ['Mars', 'Mercury', 'Venus', 'Saturn', 'Rahu'] as const) {
    const segs = sampledSegments(g, 30, 12, a, a + 365);
    for (let i = 1; i < segs.length; i++) {
      assert.equal(segs[i].start, segs[i - 1].end);
      const step = (segs[i].index - segs[i - 1].index + 12) % 12;
      assert.ok(step === 1 || step === 11, `${g}: jumped ${step} signs`);
    }
  }
});

test('eclipses at the place: the total solar eclipse of 2 August 2027 is total at Luxor', () => {
  lahiri();
  const luxor = localEclipses(msToJd(utc('2027-07-01T00:00Z')), msToJd(utc('2027-09-01T00:00Z')), 25.6872, 32.6396);
  const solar = luxor.find((e) => e.kind === 'solar');
  assert.ok(solar, 'found the solar eclipse');
  assert.equal(new Date(solar!.max).toISOString().slice(0, 10), '2027-08-02');
  assert.equal(solar!.total, true);
  assert.ok(solar!.start < solar!.max && solar!.max < solar!.end);
  const delhi = localEclipses(msToJd(utc('2026-01-01T00:00Z')), msToJd(utc('2028-01-01T00:00Z')), 28.6139, 77.209);
  assert.ok(delhi.length >= 2, `${delhi.length} eclipses seen from Delhi in 2026-2027`);
  assert.ok(delhi.every((e) => e.nakshatra >= 0 && e.nakshatra < 27));
});

test('Jupiter is not set at its opposition (the horizon gap must not wrap past 180°)', () => {
  lahiri();
  // Jupiter is opposite the Sun in early February 2027; it is set only around its conjunction (August-September)
  const feb = msToJd(utc('2027-02-10T00:00Z'));
  assert.equal(isSet(feb, 'Jupiter', 28.6), false);
  const spans = setSpans('Jupiter', msToJd(utc('2027-01-01T00:00Z')), msToJd(utc('2028-01-01T00:00Z')), 28.6);
  assert.equal(spans.length, 1);
  assert.equal(new Date(spans[0].end).toISOString().slice(0, 7), '2027-09');
});
