'use client';

// Panchang timeline: the angas, muhurtas and calendar as bands over time.
// A day, week or month shows exact boundaries; a year or three years shows the
// lunar months, fortnights, seasons, ayana and the Sun's signs (the server
// doesn't compute every anga for long ranges). Hover a band for details.

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getPanchangTimelineAction } from '@/app/actions';
import LocationAutocomplete from './LocationAutocomplete';
import { NAKSHATRAS, TITHIS, YOGAS, VAARS, getKaranaName } from '@/lib/panchang';
import {
  AYANA_NAMES, CHANDRA_BALA_GOOD, KARANA_INFO, NAKSHATRA_CLASS, NAKSHATRA_DEITY, NAK_CLASS_LABEL, NAK_CLASS_USE,
  RITU_NAMES, SIGN_NAMES, TARA_NAMES, TARA_WEIGHTS, YOGA_AVOID, signModality, tithiGroup, tithiLord, type NakClass,
} from '@/lib/muhurta/tables';
import type { PanchangTimeline as Timeline, TimelineRange } from '@/lib/muhurta/panchangTimeline';

interface Props {
  lat: number;
  lon: number;
  ayanamsha: string;
  /** Sidereal longitude of the natal Moon: adds the personal rows (tara, chandra bala) */
  natalMoonLon?: number;
  /** Start here instead of today, in this range (the Muhurta tab opens a chosen day) */
  initialDate?: string;
  initialRange?: TimelineRange;
  /** A row drawn first, e.g. the muhurta grades of a day */
  extraRow?: { label: string; bands: { start: number; end: number; title: string; fill: string; label?: string }[] };
  /** Hide the place picker when the parent decides the place */
  showPlace?: boolean;
  heading?: string;
}

type Band = {
  start: number;
  end: number;
  label?: string;
  short?: string;
  title: string;
  fill: string;
  stroke?: string;
  faded?: boolean;
  /** A stretch of the band shown as unfavourable (e.g. the first nadikas of Vishkambha) */
  overlay?: { start: number; end: number };
};
type BandRow = { key: string; label: string; bands: Band[] };
type LineRow = { key: string; label: string; points: { start: number; end: number; value: number; title: string }[]; max: number; baseline: number };
type Row = BandRow | LineRow;

const RANGES: { id: TimelineRange; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: '3y', label: '3 Years' },
];

const CLASS_COLOR: Record<NakClass | 'abhijit', string> = {
  fixed: '#c9a86a', movable: '#38bdf8', soft: '#a78bfa', light: '#34d399', mixed: '#94a3b8', sharp: '#f97316', fierce: '#ef4444', abhijit: '#facc15',
};
const GROUP_COLOR: Record<string, string> = { Nanda: '#34d399', Bhadra: '#38bdf8', Jaya: '#c9a86a', Rikta: '#ef4444', Purna: '#a78bfa' };
const MODALITY_COLOR = { movable: '#38bdf8', fixed: '#c9a86a', dual: '#a78bfa' };
const RITU_COLOR = ['#34d399', '#f59e0b', '#38bdf8', '#a78bfa', '#94a3b8', '#cbd5e1'];
const AYANA_COLOR = ['#f59e0b', '#38bdf8'];
const MUTED = ['#94a3b8', '#64748b'];
const BAD = '#ef4444';
const GOOD = '#34d399';
// Bright and dark fortnights; visible on both the light and the dark theme
const SHUKLA = '#fcd34d';
const KRISHNA = '#475569';
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const LABEL_W = 116;
const ROW_H = 24;
const LINE_H = 48;
const GAP = 5;
const TOP = 20;
const AXIS_H = 26;
const MIN_W = 760;

const pad2 = (n: number) => String(n).padStart(2, '0');
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function shiftDate(date: string, range: TimelineRange, dir: number) {
  const d = new Date(`${date}T00:00:00Z`);
  if (range === 'day') d.setUTCDate(d.getUTCDate() + dir);
  else if (range === 'week') d.setUTCDate(d.getUTCDate() + 7 * dir);
  else if (range === 'month') d.setUTCDate(d.getUTCDate() + 30 * dir);
  else d.setUTCMonth(d.getUTCMonth() + (range === 'year' ? 12 : 36) * dir);
  const iso = d.toISOString().slice(0, 10);
  return iso < '1900-01-01' ? '1900-01-01' : iso > '2099-12-31' ? '2099-12-31' : iso;
}

function makeFormatters(tz: string) {
  const when = new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  const date = new Intl.DateTimeFormat('en-IN', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' });
  const hour = new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true });
  const day = new Intl.DateTimeFormat('en-IN', { timeZone: tz, day: 'numeric', month: 'short' });
  const month = new Intl.DateTimeFormat('en-IN', { timeZone: tz, month: 'short', year: '2-digit' });
  const minute = new Intl.DateTimeFormat('en-GB', { timeZone: tz, minute: '2-digit' });
  return {
    when: (ms: number) => when.format(ms),
    date: (ms: number) => date.format(ms),
    hour: (ms: number) => hour.format(ms),
    day: (ms: number) => day.format(ms),
    month: (ms: number) => month.format(ms),
    localMinute: (ms: number) => Number(minute.format(ms)),
  };
}
type Formatters = ReturnType<typeof makeFormatters>;

function buildRows(t: Timeline, natalMoonLon: number | undefined, f: Formatters): Row[] {
  const span = (s: number, e: number) => `${f.when(s)} → ${f.when(e)}`;
  const rows: Row[] = [];
  const monthAt = (ms: number) => t.months.find((m) => ms >= m.start && ms < m.end);

  if (t.muhurtas) {
    rows.push({
      key: 'muhurta',
      label: 'Muhurta',
      bands: t.muhurtas.map((m) => {
        const nak = m.nakshatra >= 0 ? NAKSHATRAS[m.nakshatra] : 'Abhijit';
        const cls = m.cls === 'abhijit' ? 'Abhijit' : NAK_CLASS_LABEL[m.cls];
        const flags = [
          m.abhijit && 'Abhijit, the noon muhurta (NP 56.34.513b-514)',
          m.durmuhurta && 'Barred on this weekday (durmuhurta, NP 56.17.227b-228)',
          m.rejected && 'Rejected for auspicious work (Brihat Samhita, Appendix 9)',
        ].filter(Boolean);
        return {
          start: m.start,
          end: m.end,
          label: m.abhijit ? 'Abhijit' : String(m.n),
          short: String(m.n),
          title: `${m.part === 'day' ? 'Day' : 'Night'} muhurta ${m.n}: ${m.deity} (${nak}, ${cls})\n${flags.length ? flags.join('\n') + '\n' : ''}${span(m.start, m.end)}`,
          fill: m.durmuhurta ? BAD : CLASS_COLOR[m.cls],
          stroke: m.abhijit ? '#facc15' : m.durmuhurta ? BAD : undefined,
          faded: m.rejected,
        };
      }),
    });
  }

  if (t.lagna) {
    rows.push({
      key: 'lagna',
      label: 'Lagna',
      bands: t.lagna.map((s) => {
        const mod = signModality(s.index);
        return { start: s.start, end: s.end, label: SIGN_NAMES[s.index], short: SIGN_NAMES[s.index].slice(0, 3), title: `${SIGN_NAMES[s.index]} rising (${mod} sign)\n${span(s.start, s.end)}`, fill: MODALITY_COLOR[mod] };
      }),
    });
  }

  if (t.days) {
    rows.push({
      key: 'vara',
      label: 'Vara',
      bands: t.days.map((d, i) => ({
        start: d.sunrise,
        end: d.nextSunrise,
        label: `${WEEKDAY[d.vara]} ${Number(d.date.slice(8))}`,
        short: WEEKDAY[d.vara].slice(0, 2),
        title: `${VAARS[d.vara].name}: the Vedic day runs from sunrise to sunrise\n${span(d.sunrise, d.nextSunrise)}`,
        fill: MUTED[i % 2],
      })),
    });
  }

  if (t.angas) {
    const a = t.angas;
    rows.push({
      key: 'tithi',
      label: 'Tithi',
      bands: a.tithi.map((s, i) => {
        const group = tithiGroup(s.index);
        const n = (s.index % 15) + 1;
        const short = s.index === 14 ? 'Pur' : s.index === 29 ? 'Ama' : `${s.index < 15 ? 'S' : 'K'}${n}`;
        const sunrises = t.tithiSunrises?.[i];
        const flag = sunrises === 0 ? '\nKshaya tithi: no sunrise falls in it' : sunrises === 2 ? '\nVriddhi tithi: it holds two sunrises' : '';
        return {
          start: s.start,
          end: s.end,
          label: TITHIS[s.index],
          short,
          title: `${TITHIS[s.index]} (${group}; lord ${tithiLord(s.index)})${flag}\n${span(s.start, s.end)}`,
          fill: s.index === 29 ? BAD : GROUP_COLOR[group],
          stroke: sunrises === 0 || sunrises === 2 ? '#facc15' : undefined,
        };
      }),
    });
    rows.push({
      key: 'nakshatra',
      label: 'Nakshatra',
      bands: a.nakshatra.map((s) => {
        const cls = NAKSHATRA_CLASS[s.index];
        return {
          start: s.start,
          end: s.end,
          label: NAKSHATRAS[s.index],
          short: NAKSHATRAS[s.index].slice(0, 4),
          title: `${NAKSHATRAS[s.index]}: ${NAK_CLASS_LABEL[cls]}, deity ${NAKSHATRA_DEITY[s.index]}\nSuits ${NAK_CLASS_USE[cls]} (Brihat Samhita 98)\n${span(s.start, s.end)}`,
          fill: CLASS_COLOR[cls],
        };
      }),
    });
    rows.push({
      key: 'yoga',
      label: 'Yoga',
      bands: a.yoga.map((s, i) => {
        const avoid = YOGA_AVOID[s.index];
        let overlay: Band['overlay'];
        let note = '';
        if (avoid?.whole) note = '\nAvoided throughout (NP 56.15)';
        else if (avoid?.half) {
          overlay = { start: s.start, end: (s.start + s.end) / 2 };
          note = '\nFirst half avoided (NP 56.15)';
        } else if (avoid?.firstNadikas) {
          overlay = { start: s.start, end: Math.min(s.end, s.start + avoid.firstNadikas * 24 * 60000) };
          note = `\nFirst ${avoid.firstNadikas} nadikas (${avoid.firstNadikas * 24} min) avoided (NP 56.15)`;
        }
        return {
          start: s.start,
          end: s.end,
          label: YOGAS[s.index],
          short: YOGAS[s.index].slice(0, 4),
          title: `Yoga ${YOGAS[s.index]}${note}\n${span(s.start, s.end)}`,
          fill: avoid?.whole ? BAD : MUTED[i % 2],
          overlay,
        };
      }),
    });
    rows.push({
      key: 'karana',
      label: 'Karana',
      bands: a.karana.map((s, i) => {
        const name = getKaranaName(s.index);
        const info = KARANA_INFO[name.split(' ')[0]];
        const vishti = name.startsWith('Vishti');
        return {
          start: s.start,
          end: s.end,
          label: name,
          short: name.slice(0, 3),
          title: `${name} karana${info ? ` (lord ${info.lord}): ${info.use}` : ''}\n${span(s.start, s.end)}`,
          fill: vishti ? BAD : MUTED[i % 2],
        };
      }),
    });
    rows.push({
      key: 'moonSign',
      label: 'Moon sign',
      bands: a.moonSign.map((s, i) => ({ start: s.start, end: s.end, label: SIGN_NAMES[s.index], short: SIGN_NAMES[s.index].slice(0, 3), title: `Moon in ${SIGN_NAMES[s.index]}\n${span(s.start, s.end)}`, fill: MUTED[i % 2] })),
    });

    if (natalMoonLon !== undefined && Number.isFinite(natalMoonLon)) {
      const natalNak = Math.floor((((natalMoonLon % 360) + 360) % 360) / (360 / 27));
      const natalSign = Math.floor((((natalMoonLon % 360) + 360) % 360) / 30);
      const taraOf = (nak: number) => ((nak - natalNak + 27) % 27) % 9;
      rows.push({
        key: 'tara',
        label: 'Tara (yours)',
        bands: a.nakshatra.map((s) => {
          const tara = taraOf(s.index);
          const w = TARA_WEIGHTS[tara];
          return {
            start: s.start,
            end: s.end,
            label: TARA_NAMES[tara],
            short: TARA_NAMES[tara].slice(0, 3),
            title: `${TARA_NAMES[tara]} tara (${tara + 1} from your birth nakshatra ${NAKSHATRAS[natalNak]}), weight ${w}\nThe birth, 3rd, 5th and 7th taras don't help (NP 56.21)\n${span(s.start, s.end)}`,
            fill: w >= 1.4 ? GOOD : w >= 1 ? MUTED[0] : BAD,
            faded: w >= 1 && w < 1.4,
          };
        }),
      });
      rows.push({
        key: 'taraLine',
        label: 'Tara strength',
        max: 2.2,
        baseline: 1,
        points: a.nakshatra.map((s) => {
          const tara = taraOf(s.index);
          return { start: s.start, end: s.end, value: TARA_WEIGHTS[tara], title: `${TARA_NAMES[tara]}: weight ${TARA_WEIGHTS[tara]} (the site's Tara Nirnay weights)\n${span(s.start, s.end)}` };
        }),
      });
      rows.push({
        key: 'chandra',
        label: 'Chandra bala',
        bands: a.moonSign.map((s) => {
          const house = ((s.index - natalSign + 12) % 12) + 1;
          const good = CHANDRA_BALA_GOOD.includes(house);
          return {
            start: s.start,
            end: s.end,
            label: house === 8 ? 'Chandrashtama' : `House ${house}`,
            short: `H${house}`,
            title: `Moon in house ${house} from your Moon sign (${SIGN_NAMES[natalSign]}): ${good ? 'favourable' : house === 8 ? 'Chandrashtama, the least favourable' : 'unfavourable'}\nGood houses 1, 3, 6, 7, 10, 11 (Brihat Samhita 104.4)\n${span(s.start, s.end)}`,
            fill: good ? GOOD : BAD,
            faded: !good && house !== 8,
          };
        }),
      });
    }

    rows.push({
      key: 'paksha',
      label: 'Paksha · month',
      bands: t.paksha.map((s) => {
        const m = monthAt((s.start + s.end) / 2);
        const p = s.index === 0 ? 'Shukla' : 'Krishna';
        return {
          start: s.start,
          end: s.end,
          label: m ? `${p} · ${m.name}` : p,
          short: p,
          title: `${p} paksha${m ? ` of ${m.name} (amanta)` : ''}\nEnds at the ${s.index === 0 ? 'full' : 'new'} moon, ${f.when(s.end)}`,
          fill: s.index === 0 ? SHUKLA : KRISHNA,
        };
      }),
    });
  }

  if (t.tier === 'years') {
    rows.push({
      key: 'month',
      label: 'Lunar month',
      bands: t.months.map((m, i) => ({
        start: m.start,
        end: m.end,
        label: m.name,
        short: m.adhika ? 'Adh' : m.name.slice(0, 3),
        title: `${m.name} (amanta: new moon to new moon), ${RITU_NAMES[m.ritu]}${m.adhika ? '\nAdhika: no sankranti falls in it, so it repeats the next month’s name' : ''}${m.kshayaAfter ? '\nTwo sankrantis fall in it, so the next month’s name is skipped (kshaya masa)' : ''}\n${f.date(m.start)} → ${f.date(m.end)}`,
        fill: m.adhika ? '#facc15' : MUTED[i % 2],
        stroke: m.adhika ? '#facc15' : undefined,
      })),
    });
    rows.push({
      key: 'paksha',
      label: 'Paksha',
      bands: t.paksha.map((s) => ({
        start: s.start,
        end: s.end,
        short: s.index === 0 ? 'S' : 'K',
        label: s.index === 0 ? 'Shukla' : 'Krishna',
        title: `${s.index === 0 ? 'Shukla paksha, ends at the full moon' : 'Krishna paksha, ends at the new moon'} on ${f.when(s.end)}`,
        fill: s.index === 0 ? SHUKLA : KRISHNA,
      })),
    });
    rows.push({
      key: 'ritu',
      label: 'Ritu',
      bands: t.ritu.map((s) => ({ start: s.start, end: s.end, label: RITU_NAMES[s.index], short: RITU_NAMES[s.index].slice(0, 3), title: `${RITU_NAMES[s.index]} (two lunar months each, counted from Magha: NP 56.11)\n${f.date(s.start)} → ${f.date(s.end)}`, fill: RITU_COLOR[s.index] })),
    });
    rows.push({
      key: 'ayana',
      label: 'Ayana',
      bands: t.ayana.map((s) => ({ start: s.start, end: s.end, label: AYANA_NAMES[s.index], short: AYANA_NAMES[s.index].slice(0, 5), title: `${AYANA_NAMES[s.index]}${s.index === 0 ? ' (from the Sun’s entry into Capricorn): the gods’ half of the year, for auspicious rites' : ' (from the Sun’s entry into Cancer)'}\n${f.date(s.start)} → ${f.date(s.end)}`, fill: AYANA_COLOR[s.index] })),
    });
    rows.push({
      key: 'sunSign',
      label: 'Sun sign',
      bands: t.sunSign.map((s, i) => ({ start: s.start, end: s.end, label: SIGN_NAMES[s.index], short: SIGN_NAMES[s.index].slice(0, 3), title: `Sun in ${SIGN_NAMES[s.index]}: sankranti ${f.when(s.start)}`, fill: MUTED[i % 2] })),
    });
  }
  return rows;
}

function ticksFor(t: Timeline, f: Formatters, plotW: number): { at: number; label: string }[] {
  const ticks: { at: number; label: string }[] = [];
  if (t.tier === 'day') {
    const hours = (t.end - t.start) / 3600000;
    const step = [1, 2, 3, 4, 6].find((h) => (plotW / hours) * h >= 56) ?? 6;
    let at = Math.ceil(t.start / 60000) * 60000;
    at += ((60 - f.localMinute(at)) % 60) * 60000;
    for (; at < t.end; at += step * 3600000) ticks.push({ at, label: f.hour(at) });
  } else if (t.tier === 'span' && t.days) {
    const every = Math.max(1, Math.ceil(64 / (plotW / t.days.length)));
    t.days.forEach((d, i) => {
      if (i % every === 0) ticks.push({ at: d.sunrise, label: f.day(d.sunrise) });
    });
  } else {
    const inRange = t.months.filter((m) => m.start >= t.start && m.start < t.end);
    const every = Math.max(1, Math.ceil(56 / (plotW / Math.max(1, inRange.length))));
    inRange.forEach((m, i) => {
      if (i % every === 0) ticks.push({ at: m.start, label: f.month(m.start) });
    });
  }
  return ticks;
}

export default function PanchangTimeline({ lat, lon, ayanamsha, natalMoonLon, initialDate, initialRange, extraRow, showPlace = true, heading }: Props) {
  const uid = useId();
  const [range, setRange] = useState<TimelineRange>(initialRange ?? 'day');
  const [date, setDate] = useState<string>(initialDate ?? localToday);
  // A place picked here applies until the chart's own place changes
  const [picked, setPicked] = useState<{ lat: number; lon: number; forLat: number; forLon: number } | null>(null);
  const place = picked && picked.forLat === lat && picked.forLon === lon ? picked : { lat, lon };
  const [result, setResult] = useState<{ key: string; data: Timeline | null } | null>(null);
  const [width, setWidth] = useState(MIN_W);
  const [now, setNow] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const requestKey = JSON.stringify([date, range, place.lat, place.lon, ayanamsha]);
  const data = result?.data ?? null; // the last result stays on screen while the next one loads
  const loading = result?.key !== requestKey;
  const failed = !loading && !data;

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(MIN_W, Math.floor(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The "Now" line moves once a minute
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 60000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!Number.isFinite(place.lat) || !Number.isFinite(place.lon) || (place.lat === 0 && place.lon === 0)) return;
    let cancelled = false;
    getPanchangTimelineAction(date, range, place.lat, place.lon, ayanamsha)
      .then((res) => !cancelled && setResult({ key: requestKey, data: res }))
      .catch(() => !cancelled && setResult({ key: requestKey, data: null }));
    return () => {
      cancelled = true;
    };
    // requestKey stands for these inputs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const f = useMemo(() => (data ? makeFormatters(data.tz) : null), [data]);
  const rows = useMemo(() => {
    if (!data || !f) return [];
    const built = buildRows(data, natalMoonLon, f);
    if (extraRow) {
      built.unshift({
        key: 'extra',
        label: extraRow.label,
        bands: extraRow.bands.map((b) => ({ start: b.start, end: b.end, label: b.label, short: b.label?.slice(0, 3), title: b.title, fill: b.fill })),
      });
    }
    return built;
  }, [data, f, natalMoonLon, extraRow]);

  const plotW = width - LABEL_W - 12;
  const x = (ms: number) => (data ? LABEL_W + ((ms - data.start) / (data.end - data.start)) * plotW : 0);
  const rowTop: number[] = [];
  let yCursor = TOP;
  for (const row of rows) {
    rowTop.push(yCursor);
    yCursor += ('points' in row ? LINE_H : ROW_H) + GAP;
  }
  const plotBottom = yCursor - GAP;
  const height = plotBottom + AXIS_H;
  const ticks = data && f ? ticksFor(data, f, plotW) : [];

  const btn = (active: boolean): React.CSSProperties => ({
    padding: '0.4rem 0.8rem',
    borderRadius: '8px',
    border: '1px solid var(--border)',
    background: active ? 'var(--primary)' : 'var(--bg)',
    color: active ? 'var(--bg)' : 'var(--foreground)',
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontWeight: active ? 600 : 400,
  });

  const renderBand = (b: Band, y: number, i: number) => {
    if (!data) return null;
    const x1 = x(Math.max(b.start, data.start));
    const x2 = x(Math.min(b.end, data.end));
    const w = x2 - x1;
    if (w < 0.5) return null;
    const fits = (s?: string) => !!s && s.length * 6 + 4 <= w;
    const text = fits(b.label) ? b.label : fits(b.short) ? b.short : '';
    const light = b.fill === SHUKLA || b.fill === '#facc15' || b.fill === '#cbd5e1';
    return (
      <g key={i}>
        <rect x={x1 + 0.5} y={y} width={Math.max(0.5, w - 1)} height={ROW_H} rx={3} fill={b.fill} fillOpacity={b.faded ? 0.18 : 0.5} stroke={b.stroke} strokeWidth={b.stroke ? 1.5 : 0}>
          <title>{b.title}</title>
        </rect>
        {b.overlay && (
          <rect x={x(Math.max(b.overlay.start, data.start)) + 0.5} y={y + ROW_H - 6} width={Math.max(0, x(Math.min(b.overlay.end, data.end)) - x(Math.max(b.overlay.start, data.start)) - 1)} height={6} rx={2} fill={BAD} fillOpacity={0.85} pointerEvents="none" />
        )}
        {text && (
          <text x={x1 + w / 2} y={y + ROW_H / 2 + 0.5} textAnchor="middle" dominantBaseline="middle" fontSize={10.5} fill={light && !b.faded ? '#0f172a' : 'var(--foreground)'} pointerEvents="none">
            {text}
          </text>
        )}
      </g>
    );
  };

  const renderLine = (row: LineRow, y: number) => {
    if (!data) return null;
    const yv = (v: number) => y + LINE_H - 3 - (v / row.max) * (LINE_H - 8);
    let d = '';
    row.points.forEach((p, i) => {
      const x1 = x(Math.max(p.start, data.start));
      const x2 = x(Math.min(p.end, data.end));
      d += `${i === 0 ? 'M' : 'L'}${x1.toFixed(1)},${yv(p.value).toFixed(1)} L${x2.toFixed(1)},${yv(p.value).toFixed(1)} `;
    });
    const area = `${d} L${x(Math.min(row.points[row.points.length - 1]?.end ?? data.end, data.end)).toFixed(1)},${y + LINE_H - 3} L${x(Math.max(row.points[0]?.start ?? data.start, data.start)).toFixed(1)},${y + LINE_H - 3} Z`;
    return (
      <g>
        <rect x={LABEL_W} y={y} width={plotW} height={LINE_H} rx={4} fill="var(--card-bg)" fillOpacity={0.4} />
        <line x1={LABEL_W} x2={LABEL_W + plotW} y1={yv(row.baseline)} y2={yv(row.baseline)} stroke="var(--text-muted)" strokeDasharray="3 3" strokeOpacity={0.6} />
        <path d={area} fill="var(--primary)" fillOpacity={0.15} />
        <path d={d} fill="none" stroke="var(--primary)" strokeWidth={1.8} />
        {row.points.map((p, i) => {
          const x1 = x(Math.max(p.start, data.start));
          const x2 = x(Math.min(p.end, data.end));
          return x2 - x1 < 0.5 ? null : (
            <rect key={i} x={x1} y={y} width={x2 - x1} height={LINE_H} fill="transparent">
              <title>{p.title}</title>
            </rect>
          );
        })}
      </g>
    );
  };

  const markers: { at: number; label: string; color: string }[] = [];
  if (data?.tier === 'day' && data.days?.[0]) {
    markers.push({ at: data.days[0].sunset, label: 'Sunset', color: '#f59e0b' });
  }
  if (data && now && now >= data.start && now <= data.end) markers.push({ at: now, label: 'Now', color: 'var(--primary)' });

  const tierNote = !data
    ? ''
    : data.tier === 'day'
      ? 'One Vedic day, sunrise to sunrise: exact boundaries, the lagna and the 30 muhurtas.'
      : data.tier === 'span'
        ? 'Exact boundaries of every anga; days run from sunrise to sunrise.'
        : 'Long view: lunar months, fortnights, seasons, ayana and the Sun’s signs. Pick Day, Week or Month to see each tithi and nakshatra.';

  return (
    <div>
      <h3 style={{ color: 'var(--primary)', marginBottom: '0.5rem' }}>{heading ?? '📈 Panchang Timeline'}</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '0 0 1rem 0' }}>{tierNote} Hover a band for details.</p>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
        <div role="group" aria-label="Range" style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {RANGES.map((r) => (
            <button key={r.id} type="button" style={btn(range === r.id)} aria-pressed={range === r.id} onClick={() => setRange(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <button type="button" style={btn(false)} aria-label="Earlier" onClick={() => setDate((d) => shiftDate(d, range, -1))}>
            <ChevronLeft size={16} />
          </button>
          <label htmlFor={`${uid}-date`} style={{ position: 'absolute', left: '-9999px' }}>
            Start date
          </label>
          <input
            id={`${uid}-date`}
            type="date"
            min="1900-01-01"
            max="2099-12-31"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="form-input"
            style={{ padding: '0.4rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--foreground)' }}
          />
          <button type="button" style={btn(false)} aria-label="Later" onClick={() => setDate((d) => shiftDate(d, range, 1))}>
            <ChevronRight size={16} />
          </button>
          <button type="button" style={btn(false)} onClick={() => setDate(localToday())}>
            Today
          </button>
        </div>
        {showPlace && (
          <div style={{ minWidth: '260px', flex: '1 1 260px' }}>
            <LocationAutocomplete label="Place" inputId={`${uid}-place`} defaultLabel="Chart Location" onSelect={(la, lo) => setPicked({ lat: la, lon: lo, forLat: lat, forLon: lon })} />
          </div>
        )}
      </div>

      <div ref={boxRef} style={{ width: '100%', overflowX: 'auto', border: '1px solid var(--border)', borderRadius: '12px', background: 'var(--card-bg)', opacity: loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
        {!data && (
          <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', margin: 0 }}>
            {failed ? 'Couldn’t compute the timeline for this place and date.' : 'Calculating the timeline…'}
          </p>
        )}
        {data && f && (
          <svg width={width} height={height} role="img" aria-label={`Panchang timeline from ${f.when(data.start)} to ${f.when(data.end)}`} style={{ display: 'block' }}>
            {data.tier === 'day' && data.days?.[0] && (
              <rect x={x(data.days[0].sunset)} y={TOP - 4} width={Math.max(0, x(data.days[0].nextSunrise) - x(data.days[0].sunset))} height={plotBottom - TOP + 8} fill="#0f172a" fillOpacity={0.22} />
            )}
            {ticks.map((tk, i) => (
              <g key={i}>
                <line x1={x(tk.at)} x2={x(tk.at)} y1={TOP - 4} y2={plotBottom + 4} stroke="var(--border)" strokeOpacity={0.7} />
                <text x={x(tk.at)} y={plotBottom + 17} textAnchor="middle" fontSize={10.5} fill="var(--text-muted)">
                  {tk.label}
                </text>
              </g>
            ))}
            {rows.map((row, i) => (
              <g key={row.key}>
                <text x={8} y={rowTop[i] + ('points' in row ? LINE_H : ROW_H) / 2 + 1} dominantBaseline="middle" fontSize={11.5} fill="var(--text-muted)">
                  {row.label}
                </text>
                {'points' in row ? renderLine(row, rowTop[i]) : row.bands.map((b, j) => renderBand(b, rowTop[i], j))}
              </g>
            ))}
            {markers.map((m, i) => (
              <g key={i} pointerEvents="none">
                <line x1={x(m.at)} x2={x(m.at)} y1={TOP - 6} y2={plotBottom + 4} stroke={m.color} strokeWidth={1.5} />
                <text x={x(m.at) + 4} y={TOP - 8} fontSize={10.5} fill={m.color}>
                  {m.label}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>

      {data && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem', marginTop: '0.75rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {data.tier !== 'years' ? (
            <>
              {(Object.keys(NAK_CLASS_LABEL) as NakClass[]).map((c) => (
                <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: CLASS_COLOR[c], opacity: 0.8 }} />
                  {NAK_CLASS_LABEL[c]}
                </span>
              ))}
              <span>· Tithi colours: Nanda, Bhadra, Jaya, Rikta (red), Purna</span>
              <span>· Red: Vishti karana, Vyatipata/Vaidhriti, barred muhurtas; red strip: part of a yoga to avoid</span>
              {data.tier === 'day' && <span>· Gold outline: Abhijit · Faded: night muhurtas 1, 2, 6, 7</span>}
              <span>· Gold outline on a tithi: kshaya or vriddhi</span>
            </>
          ) : (
            <span>Gold: adhika (intercalary) month. Months are amanta, named from the Sun’s sign at the new moon.</span>
          )}
        </div>
      )}
      {data && (
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
          Ayanamsha as set for the site ({data.ayanamshaDeg.toFixed(3)}°) · times in {data.tz} · computed in {data.computeMs} ms
          {data.notes.map((n) => ` · ${n}`).join('')}
        </p>
      )}
    </div>
  );
}
