'use client';

// The Muhurta tab: pick an event and a date range; windows are graded by the
// classical rules (Brihat Samhita, Narada Purana, Grihya Sutras, Brahmanas) and
// every reason shows the text it comes from.

import React, { useEffect, useMemo, useState } from 'react';
import { findMuhurtaAction, getMuhurtaDayAction, getNatalMoonAction, type MuhurtaRequest } from '@/app/actions';
import LocationAutocomplete from './LocationAutocomplete';
import PanchangTimeline from './PanchangTimeline';
import { NAKSHATRAS, TITHIS, YOGAS } from '@/lib/panchang';
import { SIGN_NAMES, TARA_NAMES } from '@/lib/muhurta/tables';
import { DIRECTIONS, EVENTS, EVENT_IDS, isEventId, type Direction, type EventId } from '@/lib/muhurta/events';
import type { MuhurtaLink } from '@/lib/chartLink';
import { LAYER_LABEL, SOURCES } from '@/lib/muhurta/sources';
import { REGIONS, REGION_LABEL, type Region } from '@/lib/muhurta/handbook';
import type { DayBand, DayOut, Grade, HitOut, MuhurtaResult, WindowOut } from '@/lib/muhurta/engine';

interface Props {
  data: { positions?: { name: string; longitude: number }[]; lagna?: { longitude: number } | null } | null;
  lat: number;
  lon: number;
  ayanamsha: string;
  /** A search opened from a chart link */
  initial?: MuhurtaLink;
}

const GRADES: Record<Grade, { label: string; color: string; note: string }> = {
  clean: { label: 'Clean', color: '#16a34a', note: 'passes every rule for this event' },
  cautions: { label: 'With cautions', color: '#0ea5e9', note: 'no fault the texts reject, but a weaker one is present' },
  remedy: { label: 'With remedy', color: '#f59e0b', note: 'a tara the texts call unhelpful, with the remedy they give' },
  rejected: { label: 'Avoid', color: '#94a3b8', note: 'a fault the texts reject for this event' },
};
const DAY_LENGTHS = [30, 90, 180, 365];
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const GROUPS = ['General', 'Marriage', 'Samskaras', 'Home', 'Travel', 'Work and health'] as const;

const pad2 = (n: number) => String(n).padStart(2, '0');
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatters(tz: string) {
  const time = new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true });
  const date = new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return { time: (ms: number) => time.format(ms), date: (ms: number) => date.format(ms) };
}
const dayLabel = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const duration = (ms: number) => {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() : `${m} min`;
};

/** A calendar file for one window (RFC 5545), built in the browser. */
function downloadIcs(w: WindowOut, res: MuhurtaResult) {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
  // Fold long lines at 73 characters, as the format asks
  const fold = (line: string) => line.match(/.{1,73}/g)?.join('\r\n ') ?? line;
  const cite = (h: HitOut) => `${h.text} (${h.refs.map((r) => r.ref).join(', ')})`;
  const description = [
    `${GRADES[w.grade].label}. Strongest stretch ${new Date(w.best.start).toLocaleTimeString('en-IN', { timeZone: res.tz, hour: 'numeric', minute: '2-digit' })} to ${new Date(w.best.end).toLocaleTimeString('en-IN', { timeZone: res.tz, hour: 'numeric', minute: '2-digit' })}.`,
    ...w.best.reasons.map((h) => `+ ${cite(h)}`),
    ...w.best.cautions.map((h) => `! ${cite(h)}`),
    'From the Muhurta tab of Tara Nirnay.',
  ].join('\n');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tara Nirnay//Muhurta//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${w.start}-${res.event}@taranirnay.com`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(w.start)}`, `DTEND:${stamp(w.end)}`,
    `SUMMARY:${esc(`Muhurta: ${res.label}`)}`, `DESCRIPTION:${esc(description)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].map(fold);
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `muhurta-${res.event}-${w.dayDate}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Refs({ hit }: { hit: HitOut }) {
  return (
    <span style={{ whiteSpace: 'nowrap' }}>
      {hit.refs.map((r, i) => (
        <React.Fragment key={r.ref}>
          {i > 0 && ', '}
          {r.url ? (
            <a href={r.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>
              {r.ref}
            </a>
          ) : (
            r.ref
          )}
        </React.Fragment>
      ))}
      {!hit.checked && <em style={{ color: 'var(--text-muted)' }}> (not yet checked)</em>}
    </span>
  );
}

function HitList({ hits, icon, color }: { hits: HitOut[]; icon: string; color: string }) {
  if (!hits.length) return null;
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: '0.4rem 0 0 0', display: 'grid', gap: '0.3rem' }}>
      {hits.map((h, i) => (
        <li key={`${h.id}-${i}`} style={{ fontSize: '0.82rem', lineHeight: 1.35 }}>
          <span aria-hidden style={{ color, marginRight: '0.35rem' }}>{icon}</span>
          {h.text} <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>· {LAYER_LABEL[h.layer]} · <Refs hit={h} /></span>
        </li>
      ))}
    </ul>
  );
}

export default function MuhurtaTab({ data, lat, lon, ayanamsha, initial }: Props) {
  const [event, setEvent] = useState<EventId>(() => (isEventId(initial?.event) ? initial.event : 'general'));
  const [date, setDate] = useState<string>(() => initial?.from ?? localToday());
  // The range choices are 30, 90, 180 and 365 days: a linked range takes the next one up
  const [days, setDays] = useState(() => (initial?.days ? [30, 90, 180, 365].find((d) => d >= initial.days!) ?? 365 : 90));
  const [picked, setPicked] = useState<{ lat: number; lon: number; forLat: number; forLon: number } | null>(null);
  const place = picked && picked.forLat === lat && picked.forLon === lon ? picked : { lat, lon };
  const [useChart, setUseChart] = useState(true);
  const [direction, setDirection] = useState<Direction | ''>('');
  const [strict, setStrict] = useState(false);
  const [months, setMonths] = useState<'solar' | 'lunar'>(initial?.months ?? 'solar');
  const [profile, setProfile] = useState<'classical' | 'common'>(initial?.rules ?? 'classical');
  const [region, setRegion] = useState<Region>(initial?.region ?? 'none');
  const [partner, setPartner] = useState<{ who: string; moonLon: number; lagnaLon: number; nakshatra: string; sign: string; lagnaSign: string } | null>(null);
  const [form, setForm] = useState({ name: '', date: '', time: '', lat: NaN, lon: NaN });
  const [partnerError, setPartnerError] = useState('');
  const [result, setResult] = useState<{ key: string; data: MuhurtaResult | null } | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayResult, setDayResult] = useState<{ key: string; bands: DayBand[] | null } | null>(null);

  const ev = EVENTS[event];
  const natalMoonLon = data?.positions?.find((p) => p.name === 'Moon')?.longitude;
  const natalLagnaLon = data?.lagna?.longitude;
  const people = useMemo(() => {
    const list: { who: string; moonLon: number; lagnaLon?: number }[] = [];
    if (useChart && Number.isFinite(natalMoonLon)) list.push({ who: 'you', moonLon: natalMoonLon as number, lagnaLon: Number.isFinite(natalLagnaLon) ? natalLagnaLon : undefined });
    if (ev.partner && partner) list.push({ who: partner.who, moonLon: partner.moonLon, lagnaLon: partner.lagnaLon });
    return list;
  }, [useChart, natalMoonLon, natalLagnaLon, ev.partner, partner]);

  const request: MuhurtaRequest = useMemo(
    () => ({ event, date, days, lat: place.lat, lon: place.lon, ayanamsha, direction: ev.direction && direction ? direction : undefined, strict, months, profile, region, people }),
    [event, date, days, place.lat, place.lon, ayanamsha, ev.direction, direction, strict, months, profile, region, people],
  );
  const requestKey = JSON.stringify(request);
  const res = result?.data ?? null;
  const loading = result?.key !== requestKey;
  const failed = !loading && !res;

  useEffect(() => {
    if (!Number.isFinite(request.lat) || !Number.isFinite(request.lon) || (request.lat === 0 && request.lon === 0)) return;
    let cancelled = false;
    findMuhurtaAction(request)
      .then((r) => !cancelled && setResult({ key: requestKey, data: r }))
      .catch(() => !cancelled && setResult({ key: requestKey, data: null }));
    return () => {
      cancelled = true;
    };
    // requestKey stands for the request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const dayKey = selectedDay ? `${requestKey}|${selectedDay}` : '';
  useEffect(() => {
    if (!selectedDay) return;
    let cancelled = false;
    getMuhurtaDayAction({ ...request, date: selectedDay })
      .then((bands) => !cancelled && setDayResult({ key: dayKey, bands }))
      .catch(() => !cancelled && setDayResult({ key: dayKey, bands: null }));
    return () => {
      cancelled = true;
    };
    // dayKey stands for the request and the day
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey]);
  const dayBands = dayResult?.key === dayKey ? dayResult.bands : null;
  const gradeRow = useMemo(
    () =>
      dayBands
        ? {
            label: 'Muhurta grade',
            bands: dayBands.map((b) => ({
              start: b.start,
              end: b.end,
              title: b.title,
              fill: b.grade === 'rejected' ? '#ef4444' : GRADES[b.grade].color,
              label: b.grade === 'rejected' ? undefined : GRADES[b.grade].label,
            })),
          }
        : undefined,
    [dayBands],
  );

  const f = useMemo(() => (res ? formatters(res.tz) : null), [res]);
  const selectedDayInfo: DayOut | undefined = res?.days.find((d) => d.date === selectedDay);
  const usableDays = res ? res.days.filter((d) => d.usableMinutes > 0).length : 0;

  const addPartner = async () => {
    setPartnerError('');
    if (!form.date || !form.time || !Number.isFinite(form.lat)) {
      setPartnerError('Enter the date, time and place of birth.');
      return;
    }
    const moon = await getNatalMoonAction(form.date, form.time, form.lat, form.lon, ayanamsha);
    if (!moon) {
      setPartnerError('Couldn’t compute the birth Moon for these details.');
      return;
    }
    setPartner({ who: form.name.trim() || 'your partner', ...moon });
  };

  const input: React.CSSProperties = { padding: '0.45rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--foreground)' };
  const label: React.CSSProperties = { display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.25rem' };
  const card: React.CSSProperties = { background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem' };

  const renderWindow = (w: WindowOut) => {
    if (!f) return null;
    const g = GRADES[w.grade];
    const b = w.best;
    return (
      <div key={`${w.start}`} style={{ ...card, borderLeft: `4px solid ${g.color}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
          <strong style={{ color: 'var(--primary)' }}>{dayLabel(w.dayDate)}</strong>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#fff', background: g.color, borderRadius: '999px', padding: '0.1rem 0.55rem' }}>{g.label}</span>
        </div>
        <div style={{ fontSize: '1.05rem', fontWeight: 600, margin: '0.35rem 0 0.15rem' }}>
          {f.time(w.start)} – {f.time(w.end)} <span style={{ fontSize: '0.8rem', fontWeight: 400, color: 'var(--text-muted)' }}>({duration(w.end - w.start)})</span>
        </div>
        {/* The card is headed by the Vedic day, which runs to the next sunrise: name the calendar date of a window after midnight */}
        {f.date(w.start) !== dayLabel(w.dayDate) && (
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#b45309' }}>After midnight: on the calendar this is {f.date(w.start)}</div>
        )}
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Strongest {f.time(b.start)} – {f.time(b.end)} · strength {b.score}
          {b.people.length > 0 && <> · Tara Nirnay weight {b.taraWeight}</>}
        </div>
        <div style={{ fontSize: '0.82rem', margin: '0.45rem 0 0.1rem' }}>
          {TITHIS[b.tithi]} · {NAKSHATRAS[b.nakshatra]} · {YOGAS[b.yoga]} · {b.karanaName} · {b.muhurta.part === 'day' ? 'day' : 'night'} muhurta {b.muhurta.n} ({b.muhurta.deity}) · {SIGN_NAMES[b.lagna]} rising · {b.month} (lunar), {b.solarMonth} (solar)
        </div>
        {b.people.length > 0 && (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {b.people.map((p) => `${p.who}: ${TARA_NAMES[p.tara]} tara, Moon in house ${p.house}`).join(' · ')}
          </div>
        )}
        <HitList hits={b.reasons} icon="✓" color="#16a34a" />
        <HitList hits={b.cautions} icon="!" color="#f59e0b" />
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.6rem' }}>
          <button type="button" onClick={() => setSelectedDay(w.dayDate)} style={{ ...input, cursor: 'pointer', fontSize: '0.8rem' }}>
            See this day on the timeline
          </button>
          <button type="button" onClick={() => res && downloadIcs(w, res)} style={{ ...input, cursor: 'pointer', fontSize: '0.8rem' }}>
            Add to calendar (.ics)
          </button>
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: '1rem' }}>
      <h3 style={{ color: 'var(--primary)', marginBottom: '0.35rem' }}>🪔 Muhurta</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: 0 }}>
        Pick an event and a date range. Each window is checked against the classical rules (the Brihat Samhita, the Narada Purana, the Grihya Sutras,
        the Brahmanas and the Muhurta Chintamani), and every reason shows the text it comes from. Ranking follows the Narada Purana’s order of strength, then your Tara Nirnay
        weights.
      </p>

      <div style={{ ...card, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}>
        <div>
          <label htmlFor="muhurta-event" style={label}>Event</label>
          <select id="muhurta-event" value={event} onChange={(e) => setEvent(e.target.value as EventId)} style={{ ...input, width: '100%' }}>
            {GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {EVENT_IDS.filter((id) => EVENTS[id].group === g).map((id) => (
                  <option key={id} value={id}>{EVENTS[id].label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="muhurta-from" style={label}>From</label>
          <input id="muhurta-from" type="date" min="1900-01-01" max="2099-12-31" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ ...input, width: '100%' }} />
        </div>
        <div>
          <label htmlFor="muhurta-days" style={label}>Search</label>
          <select id="muhurta-days" value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ ...input, width: '100%' }}>
            {DAY_LENGTHS.map((d) => (
              <option key={d} value={d}>{d === 365 ? '1 year' : `${d} days`}</option>
            ))}
          </select>
        </div>
        {ev.direction && (
          <div>
            <label htmlFor="muhurta-direction" style={label}>Direction of travel</label>
            <select id="muhurta-direction" value={direction} onChange={(e) => setDirection(e.target.value as Direction | '')} style={{ ...input, width: '100%' }}>
              <option value="">Not set</option>
              {DIRECTIONS.map((d) => (
                <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>
              ))}
            </select>
          </div>
        )}
        <div style={{ gridColumn: '1 / -1' }}>
          <LocationAutocomplete label="Place of the event" inputId="muhurta-place" defaultLabel="Chart Location" onSelect={(la, lo) => setPicked({ lat: la, lon: lo, forLat: lat, forLon: lon })} />
        </div>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.85rem' }}>
          <input type="checkbox" checked={useChart && Number.isFinite(natalMoonLon)} disabled={!Number.isFinite(natalMoonLon)} onChange={(e) => setUseChart(e.target.checked)} />
          Check tara and chandra bala for this chart
        </label>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.85rem' }}>
          <input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} />
          Strict: treat an unhelpful tara as a fault, not as “with remedy”
        </label>
        <div>
          <label htmlFor="muhurta-months" style={label}>Months for the month rules</label>
          <select id="muhurta-months" value={months} onChange={(e) => setMonths(e.target.value as 'solar' | 'lunar')} style={{ ...input, width: '100%' }}>
            <option value="solar">Solar: by the Sun’s sign, as most panchangs read them</option>
            <option value="lunar">Lunar: the amanta month (Narada Purana 56.11)</option>
          </select>
        </div>
        <div>
          <label htmlFor="muhurta-profile" style={label}>Rules</label>
          <select id="muhurta-profile" value={profile} onChange={(e) => setProfile(e.target.value as 'classical' | 'common')} style={{ ...input, width: '100%' }}>
            <option value="classical">Classical: the texts as written</option>
            <option value="common">Common practice: as published panchangs apply them</option>
          </select>
        </div>
        <div>
          <label htmlFor="muhurta-region" style={label}>Regional rules</label>
          <select id="muhurta-region" value={region} onChange={(e) => setRegion(e.target.value as Region)} style={{ ...input, width: '100%' }}>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r === 'none' ? 'None: only the rules every region shares' : r === 'north' ? `${REGION_LABEL.north}: shunya tithis, Holashtaka, Kharmas` : r === 'south' ? `${REGION_LABEL.south}: Rahu kalam, Yamaganda, Gulika` : `${REGION_LABEL.west}: Choghadiya`}
              </option>
            ))}
          </select>
        </div>

        {ev.partner && (
          <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
            <span style={{ ...label, marginBottom: '0.5rem' }}>Partner (for both people’s tara and chandra bala)</span>
            {partner ? (
              <div style={{ fontSize: '0.88rem' }}>
                {partner.who}: Moon in {partner.nakshatra} ({partner.sign}), {partner.lagnaSign} rising{' '}
                <button type="button" onClick={() => setPartner(null)} style={{ ...input, cursor: 'pointer', fontSize: '0.78rem', marginLeft: '0.5rem' }}>Remove</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.6rem', alignItems: 'end' }}>
                <div>
                  <label htmlFor="partner-name" style={label}>Name</label>
                  <input id="partner-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="optional" style={{ ...input, width: '100%' }} />
                </div>
                <div>
                  <label htmlFor="partner-date" style={label}>Birth date</label>
                  <input id="partner-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} style={{ ...input, width: '100%' }} />
                </div>
                <div>
                  <label htmlFor="partner-time" style={label}>Birth time</label>
                  <input id="partner-time" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} style={{ ...input, width: '100%' }} />
                </div>
                <div style={{ minWidth: '220px' }}>
                  <LocationAutocomplete label="Birth place" inputId="partner-place" onSelect={(la, lo) => setForm((x) => ({ ...x, lat: la, lon: lo }))} />
                </div>
                <button type="button" onClick={addPartner} style={{ ...input, cursor: 'pointer', background: 'var(--primary)', color: 'var(--bg)', fontWeight: 600 }}>
                  Add partner
                </button>
                {partnerError && <div style={{ gridColumn: '1 / -1', color: '#ef4444', fontSize: '0.8rem' }}>{partnerError}</div>}
              </div>
            )}
          </div>
        )}
        {ev.note && <p style={{ gridColumn: '1 / -1', margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>ℹ {ev.note}</p>}
      </div>

      {!res && <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{failed ? 'Couldn’t search this place and range.' : 'Searching…'}</p>}

      {res && f && (
        <div style={{ opacity: loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
          <p style={{ margin: '0 0 0.6rem', fontSize: '0.9rem' }}>
            <strong>{res.label}</strong>: {res.windows.length ? `${res.windows.length} best windows shown` : 'no usable window'} · {usableDays} of {res.days.length} days have usable time
            {res.people.length > 0 && <> · checking {res.people.map((p) => `${p.who} (Moon in ${p.nakshatra})`).join(' and ')}</>}
          </p>

          {/* One cell per day, coloured by its best grade */}
          <div role="list" aria-label="Days by best grade" style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', marginBottom: '0.5rem' }}>
            {res.days.map((d) => {
              const g = GRADES[d.grade];
              const title = `${dayLabel(d.date)}: ${d.usableMinutes > 0 ? `${g.label}, ${duration(d.usableMinutes * 60000)} usable` : `nothing usable — ${d.reasons.join('; ') || 'faults all day'}`}`;
              return (
                <button
                  key={d.date}
                  type="button"
                  role="listitem"
                  title={title}
                  aria-label={title}
                  onClick={() => setSelectedDay(d.date)}
                  style={{
                    width: 16, height: 16, padding: 0, borderRadius: 3, cursor: 'pointer',
                    background: g.color, opacity: d.grade === 'rejected' ? 0.3 : 0.9,
                    border: selectedDay === d.date ? '2px solid var(--foreground)' : '1px solid rgba(0,0,0,0.1)',
                  }}
                />
              );
            })}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem 1rem', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            {(Object.keys(GRADES) as Grade[]).map((k) => (
              <span key={k} title={GRADES[k].note} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: GRADES[k].color, opacity: k === 'rejected' ? 0.4 : 0.9 }} />
                {GRADES[k].label}: {GRADES[k].note}
              </span>
            ))}
          </div>

          {res.windows.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '0.9rem', marginBottom: '1.5rem' }}>
              {res.windows.map(renderWindow)}
            </div>
          )}

          {selectedDay && (
            <div style={{ marginBottom: '1.5rem' }}>
              {selectedDayInfo && selectedDayInfo.usableMinutes === 0 && (
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Nothing usable on {dayLabel(selectedDay)}: {selectedDayInfo.reasons.join('; ') || 'faults cover the whole day'}.
                </p>
              )}
              <PanchangTimeline
                key={selectedDay}
                lat={place.lat}
                lon={place.lon}
                ayanamsha={ayanamsha}
                natalMoonLon={useChart ? natalMoonLon : undefined}
                initialDate={selectedDay}
                initialRange="day"
                showPlace={false}
                heading={`📅 ${dayLabel(selectedDay)} for ${res.label.toLowerCase()}`}
                extraRow={gradeRow}
              />
            </div>
          )}

          {res.notes.length > 0 && (
            <ul style={{ fontSize: '0.8rem', color: 'var(--text-muted)', paddingLeft: '1.1rem' }}>
              {res.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}

          <details style={{ ...card, marginTop: '0.5rem' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--primary)', fontWeight: 600 }}>Sources and method</summary>
            <ul style={{ fontSize: '0.83rem', paddingLeft: '1.1rem' }}>
              {SOURCES.map((s) => (
                <li key={s.key} style={{ marginBottom: '0.3rem' }}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>{s.title}</a>{' '}
                  <span style={{ color: 'var(--text-muted)' }}>({LAYER_LABEL[s.layer]}): {s.detail}</span>
                </li>
              ))}
            </ul>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              The engine checks each stretch of time in which nothing changes: the five angas, the 30 muhurtas, the lagna, the planets, visha ghati, gandanta, sankranti and eclipses.
              Faults the texts reject remove a window. Favourable features add strength by the Narada Purana’s order (tithi 1, weekday 2,
              nakshatra 3, yoga 4, karana 5, muhurta 6; Narada Purana 56.34.429-432). The later handbook, the Muhurta Chintamani, is checked verse by verse against
              Kedar Datt Joshi’s edition: its bad tithi-weekday and nakshatra-weekday yogas, the Anandadi yogas, Kulika and the other weekday muhurtas are cautions, which
              a Ravi yoga, a siddhi yoga or a strong Moon lifts, as the text itself allows (MC 1.27, 1.41-42); sarvartha siddhi and Ravi yoga add strength.
              Its Madhyadesha rules and the regional customs apply only when you choose a region. The lagna comes from the horizon geometry, Jupiter and Venus count as set by the Surya Siddhanta’s arcs of visibility, and eclipses are the ones seen at the place. Not checked yet: the lagna’s six divisions (shadvarga), the navamsha fault, and the vedha and ekargala diagrams.
            </p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Common practice (marriage): compared with Drik Panchang’s 2027 marriage dates for New Delhi, the classical rules accept only 4 of its 80 date blocks.
              Published lists don’t apply several classical bans, so this profile shows them as cautions instead: Tuesday and Saturday, Rikta tithis, Ashtami, the
              last five days of the month, kshaya and vriddhi tithis, the Sun near Ardra, Simha Guru, the barred night muhurtas, Jupiter’s and Venus’s infancy and old age, the Moon
              with a planet, latta, a malefic in the Moon’s nakshatra and an eclipse’s nakshatra. It also allows Ashadha until chaturmasya. With these changes the
              panchanga checks accept 79 of the 80 blocks. With the lagna checked too, 54 of 80 have a usable window; in nearly all of the rest every lagna of the block has a planet in the 7th or 8th house, a check a published list leaves to the priest.
            </p>
            <p style={{ fontSize: '0.8rem' }}>
              <a href="/learn/muhurta" style={{ color: 'var(--primary)' }}>How muhurta works: the texts, the grades, and classical versus common practice</a>
            </p>
          </details>

          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
            Ayanamsha as set for the site ({res.ayanamshaDeg.toFixed(3)}°) · times in {res.tz} · {f.date(res.start)} to {f.date(res.end)} · computed in {res.computeMs} ms
            {res.days.length > 0 && <> · weekdays run sunrise to sunrise ({WEEKDAY[res.days[0].vara]} first)</>}
          </p>
        </div>
      )}
    </div>
  );
}
