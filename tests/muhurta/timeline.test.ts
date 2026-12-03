// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sweph from 'sweph';
import { elongation, moonLongitude, msToJd, sunLongitude, yogaAngle } from '../../src/lib/muhurta/astro';
import { dayFrames, nextCrossing, prevCrossing, segments, lagnaSegments } from '../../src/lib/muhurta/timeline';
import { lunarMonths } from '../../src/lib/muhurta/calendar';
import { muhurtasForDay } from '../../src/lib/muhurta/muhurtas';
import { buildPanchangTimeline, buildTodayPanchang } from '../../src/lib/muhurta/panchangTimeline';

sweph.set_ephe_path(path.resolve('ephe') + '/');
const lahiri = () => sweph.set_sid_mode(sweph.constants.SE_SIDM_LAHIRI, 0, 0);
const raman = () => sweph.set_sid_mode(sweph.constants.SE_SIDM_RAMAN, 0, 0);
const utc = (iso: string) => Date.parse(iso);
const minutes = (ms: number) => Math.abs(ms) / 60000;
const DELHI = { lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata' };

test('new and full moons match published times (NASA, to the minute)', () => {
  // New moon 2024-04-08 18:21 UT (the total solar eclipse), full moon 2024-04-23 23:49 UT
  const nm = nextCrossing(elongation, msToJd(utc('2024-04-05T00:00Z')), 0);
  const fm = nextCrossing(elongation, msToJd(utc('2024-04-20T00:00Z')), 180);
  const toMs = (jd: number) => (jd - 2440587.5) * 86400000;
  assert.ok(minutes(toMs(nm) - utc('2024-04-08T18:21Z')) < 1.5, `new moon off by ${minutes(toMs(nm) - utc('2024-04-08T18:21Z')).toFixed(2)} min`);
  assert.ok(minutes(toMs(fm) - utc('2024-04-23T23:49Z')) < 1.5, `full moon off by ${minutes(toMs(fm) - utc('2024-04-23T23:49Z')).toFixed(2)} min`);
});

test('every boundary lands on its angle, segments are contiguous and in order', () => {
  lahiri();
  const a = msToJd(utc('2026-12-01T00:00Z'));
  const b = a + 30;
  const cases = [
    { name: 'tithi', f: elongation, size: 12, count: 30 },
    { name: 'karana', f: elongation, size: 6, count: 60 },
    { name: 'nakshatra', f: moonLongitude, size: 360 / 27, count: 27 },
    { name: 'yoga', f: yogaAngle, size: 360 / 27, count: 27 },
    { name: 'sun sign', f: sunLongitude, size: 30, count: 12 },
  ];
  for (const c of cases) {
    const segs = segments(c.f, c.size, c.count, a, b);
    assert.ok(segs[0].start <= (a - 2440587.5) * 86400000 + 1, `${c.name}: first segment starts after the range`);
    assert.ok(segs[segs.length - 1].end >= (b - 2440587.5) * 86400000 - 1, `${c.name}: last segment ends before the range`);
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      assert.ok(s.end > s.start, `${c.name}: empty segment`);
      if (i > 0) {
        assert.equal(s.start, segs[i - 1].end, `${c.name}: gap between segments`);
        assert.equal(s.index, (segs[i - 1].index + 1) % c.count, `${c.name}: index skipped`);
      }
      // The angle at the end is the next multiple of size, to well under an arcsecond
      const at = c.f(msToJd(s.end)).a;
      const target = ((s.index + 1) % c.count) * c.size;
      const err = Math.abs(((at - target + 540) % 360) - 180);
      assert.ok(err < 2e-4, `${c.name}: boundary ${i} misses by ${err}°`);
    }
  }
  const tithis = segments(elongation, 12, 30, a, b);
  assert.ok(tithis.length >= 30 && tithis.length <= 33, `30 days should hold about 31 tithis, got ${tithis.length}`);
});

test('prevCrossing and nextCrossing bracket the moment', () => {
  const jd = msToJd(utc('2026-12-04T06:00Z'));
  const a = elongation(jd).a;
  const k = Math.floor(a / 12);
  assert.ok(prevCrossing(elongation, jd, k * 12) <= jd);
  assert.ok(nextCrossing(elongation, jd, ((k + 1) % 30) * 12) > jd);
});

test('Vedic days: vara changes at sunrise; Delhi on 4 December 2026 is a Friday', () => {
  const [day] = dayFrames('2026-12-04', 1, DELHI.lat, DELHI.lon, DELHI.tz);
  assert.equal(day.vara, 5);
  const ist = new Date(day.sunrise + 5.5 * 3600000);
  const sunriseMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  assert.ok(sunriseMinutes > 6 * 60 + 45 && sunriseMinutes < 7 * 60 + 15, `Delhi sunrise at ${ist.toISOString()} IST?`);
  assert.ok(day.sunrise < day.sunset && day.sunset < day.nextSunrise);
});

test('30 muhurtas tile the Vedic day; Abhijit holds local noon; weekday bans follow NP 56.17', () => {
  const [day] = dayFrames('2026-12-02', 1, DELHI.lat, DELHI.lon, DELHI.tz); // a Wednesday
  const slots = muhurtasForDay(day);
  assert.equal(slots.length, 30);
  assert.equal(slots[0].start, day.sunrise);
  assert.equal(slots[29].end, day.nextSunrise);
  for (let i = 1; i < 30; i++) assert.ok(Math.abs(slots[i].start - slots[i - 1].end) <= 1);
  const abhijit = slots.find((s) => s.abhijit)!;
  const noon = (day.sunrise + day.sunset) / 2;
  assert.ok(abhijit.start < noon && noon < abhijit.end);
  assert.equal(abhijit.durmuhurta, true, 'Abhijit is barred on Wednesday');
  assert.deepEqual(slots.filter((s) => s.rejected).map((s) => s.n), [1, 2, 6, 7]);
});

test('lagna segments are contiguous and cover the day', () => {
  lahiri();
  const a = msToJd(utc('2026-12-04T01:30Z'));
  const segs = lagnaSegments(a, a + 1, DELHI.lat, DELHI.lon);
  assert.ok(segs.length >= 12 && segs.length <= 14, `about 13 lagnas a day, got ${segs.length}`);
  for (let i = 1; i < segs.length; i++) {
    assert.equal(segs[i].start, segs[i - 1].end);
    assert.equal(segs[i].index, (segs[i - 1].index + 1) % 12);
  }
});

const adhikaMonths = (from: string, to: string) =>
  lunarMonths(msToJd(utc(from)), msToJd(utc(to)))
    .filter((m) => m.adhika)
    .map((m) => `${m.name} ${new Date(m.start).toISOString().slice(0, 10)}`);

test('lunar months match the almanacs under Lahiri: Chaitra 2024, Adhika Shravana 2023, Adhika Jyeshtha 2026', () => {
  lahiri();
  const months2024 = lunarMonths(msToJd(utc('2024-04-15T00:00Z')), msToJd(utc('2024-04-16T00:00Z')));
  assert.equal(months2024[0].name, 'Chaitra');
  assert.deepEqual(adhikaMonths('2023-01-01T00:00Z', '2027-01-01T00:00Z'), ['Adhika Shravana 2023-07-17', 'Adhika Jyeshtha 2026-05-16']);
});

test('the ayanamsha moves the adhika month: under Raman it is Bhadrapada in 2023 and Ashadha in 2026', () => {
  raman();
  assert.deepEqual(adhikaMonths('2023-01-01T00:00Z', '2027-01-01T00:00Z'), ['Adhika Bhadrapada 2023-08-16', 'Adhika Ashadha 2026-06-15']);
});

test('timeline tiers: what each range computes, the 3-year cap, speed, and the cache', () => {
  const base = { lat: DELHI.lat, lon: DELHI.lon, ayanamshaKey: 'test-lahiri', setAyanamsha: lahiri };
  const day = buildPanchangTimeline({ ...base, date: '2026-12-04', range: 'day' });
  assert.equal(day.tier, 'day');
  assert.equal(day.tz, 'Asia/Kolkata');
  assert.equal(day.muhurtas?.length, 30);
  assert.ok((day.lagna?.length ?? 0) >= 12);
  assert.ok((day.angas?.tithi.length ?? 0) >= 1);

  const month = buildPanchangTimeline({ ...base, date: '2026-12-01', range: 'month' });
  assert.equal(month.tier, 'span');
  assert.equal(month.days?.length, 30);
  assert.equal(month.lagna, undefined);
  assert.equal(month.tithiSunrises?.length, month.angas?.tithi.length);
  assert.ok(month.tithiSunrises!.every((n) => n >= 0 && n <= 2));

  const t0 = Date.now();
  const years = buildPanchangTimeline({ ...base, date: '2026-01-01', range: '3y' });
  const elapsed = Date.now() - t0;
  assert.equal(years.tier, 'years');
  assert.equal(years.angas, undefined, 'long views do not compute every anga');
  assert.ok(years.months.length >= 36 && years.months.length <= 40, `about 37 months in 3 years, got ${years.months.length}`);
  assert.ok(years.sunSign.length >= 36 && years.sunSign.length <= 38);
  assert.ok(elapsed < 1000, `3 years took ${elapsed} ms`);

  const again = buildPanchangTimeline({ ...base, date: '2026-01-01', range: '3y' });
  assert.equal(again, years, 'second call comes from the cache');

  assert.throws(() => buildPanchangTimeline({ ...base, date: '2026-01-01', range: '100y' as never }));
  assert.throws(() => buildPanchangTimeline({ ...base, date: '2300-01-01', range: 'day' }));
});

test('now: the Vedic day before sunrise is still the previous one', () => {
  // 03:00 IST on Friday 4 December 2026 is before sunrise: still Thursday's Vedic day
  const now = utc('2026-12-03T21:30Z');
  const t = buildTodayPanchang(now, DELHI.lat, DELHI.lon, lahiri);
  assert.equal(t.vedicDay.vara, 4);
  assert.equal(t.vedicDay.date, '2026-12-03');
  assert.ok(t.ends.tithi > now && t.ends.nakshatra > now);
  assert.ok(t.currentMuhurta && t.currentMuhurta.part === 'night');
});
