'use client';
import React, { useMemo, useState } from 'react';
import {
  bucketActivation, calculateHouseActivation, DEFAULT_HOUSE_ACTIVATION_OPTIONS,
  type ActivationChart, type HouseActivationOptions, type TransitPoint,
} from '@/lib/house_activation';

const STORAGE_KEY = 'houseActivationOptions';
const YEARS_SHOWN = 12;

// Twelve house colours from the theme's chart palette (8 colours + 4 mixes of two of them)
const HOUSE_COLORS = [
  'var(--viz-1)', 'var(--viz-2)', 'var(--viz-3)', 'var(--viz-4)', 'var(--viz-5)', 'var(--viz-6)',
  'var(--viz-7)', 'var(--viz-8)',
  'color-mix(in srgb, var(--viz-1) 50%, var(--viz-3))', 'color-mix(in srgb, var(--viz-2) 50%, var(--viz-7))',
  'color-mix(in srgb, var(--viz-4) 50%, var(--viz-8))', 'color-mix(in srgb, var(--viz-5) 45%, var(--viz-6))',
];

const OPTION_LABELS: [keyof HouseActivationOptions, string][] = [
  ['transitJupiter', 'Jupiter transit / aspect'], ['transitSaturn', 'Saturn transit / aspect'],
  ['transitRahuKetu', 'Rahu / Ketu transit / aspect'], ['transitMars', 'Mars transit / aspect'],
  ['doubleTransit', 'Double transit (Jupiter + Saturn)'], ['dashaMD', 'MD lord’s houses'],
  ['dashaAD', 'AD lord’s houses'], ['dashaPD', 'PD lord’s houses'], ['dashaOccupied', 'House a dasha lord sits in'],
  ['sambandha', 'Yoga: MD/AD lord’s associates'], ['sahama', 'Sahama transited'],
  ['nakshatraTransit', 'Transit in a house lord’s nakshatra'], ['sbcVedha', 'SBC vedha on a house lord’s nakshatra'],
  ['profectionYear', 'Annual profection'], ['profectionMonth', 'Monthly profection'],
];

function loadOptions(): HouseActivationOptions {
  if (typeof window === 'undefined') return DEFAULT_HOUSE_ACTIVATION_OPTIONS;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return saved ? { ...DEFAULT_HOUSE_ACTIVATION_OPTIONS, ...saved } : DEFAULT_HOUSE_ACTIVATION_OPTIONS;
  } catch { return DEFAULT_HOUSE_ACTIVATION_OPTIONS; }
}

export default function HouseActivationChart({ chart, transitSeries }: { chart: ActivationChart | null | undefined; transitSeries: TransitPoint[] | null | undefined }) {
  const [shown, setShown] = useState(false);
  // Rendered only in the browser, after a chart and its Tara Nirnay data are loaded
  const [opts, setOpts] = useState<HouseActivationOptions>(loadOptions);
  const [mode, setMode] = useState<'year' | 'month'>('year');
  const thisYear = new Date().getFullYear();
  const [startYear, setStartYear] = useState(thisYear - 2);
  const [monthYear, setMonthYear] = useState(thisYear);
  const [selected, setSelected] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const saveOpts = (next: HouseActivationOptions) => {
    setOpts(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  };

  const points = useMemo(() => {
    if (!shown || !chart?.bhavaBala || !transitSeries?.length) return null;
    return calculateHouseActivation(transitSeries, chart, opts);
  }, [shown, chart, transitSeries, opts]);

  const buckets = useMemo(() => {
    if (!points) return [];
    if (mode === 'year') {
      return bucketActivation(points, 'year').filter(b => +b.label >= startYear && +b.label < startYear + YEARS_SHOWN);
    }
    return bucketActivation(points.filter(p => p.date.startsWith(String(monthYear))), 'month');
  }, [points, mode, startYear, monthYear]);

  if (!chart?.bhavaBala || !transitSeries?.length) return null;

  const selectedBucket = buckets.find(b => b.label === selected) ?? null;
  const firstYear = points ? +points[0].date.slice(0, 4) : thisYear - 50;
  const lastYear = points ? +points[points.length - 1].date.slice(0, 4) : thisYear + 50;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const barLabel = (label: string) => (mode === 'year' ? label : MONTHS[+label.slice(5, 7) - 1]);
  const btn: React.CSSProperties = { background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', borderRadius: 4, padding: '0.25rem 0.6rem', cursor: 'pointer', fontSize: '0.85rem' };

  return (
    <section style={{ margin: '1.5rem 0 2rem', border: '1px solid var(--border)', background: 'var(--card-bg)', padding: '0.75rem', borderRadius: 6 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <h3 style={{ margin: 0, color: 'var(--primary)', fontSize: '1.1rem' }}>House activation (Bhava Bala × transits, dashas and triggers)</h3>
        {!shown ? (
          <button type="button" style={{ ...btn, borderColor: 'var(--primary)', color: 'var(--primary)', fontWeight: 600 }} onClick={() => setShown(true)}>Show house activation</button>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', fontSize: '0.85rem' }}>
            <select value={mode} onChange={e => { setMode(e.target.value as 'year' | 'month'); setSelected(null); }} style={btn} aria-label="Bars by">
              <option value="year">By year</option>
              <option value="month">Months of a year</option>
            </select>
            {mode === 'year' ? (
              <>
                <button type="button" style={btn} onClick={() => setStartYear(y => Math.max(firstYear, y - YEARS_SHOWN))} aria-label="Earlier years">◀</button>
                <span style={{ color: 'var(--text-muted)' }}>{startYear}–{startYear + YEARS_SHOWN - 1}</span>
                <button type="button" style={btn} onClick={() => setStartYear(y => Math.min(lastYear - YEARS_SHOWN + 1, y + YEARS_SHOWN))} aria-label="Later years">▶</button>
              </>
            ) : (
              <>
                <button type="button" style={btn} onClick={() => setMonthYear(y => Math.max(firstYear, y - 1))} aria-label="Previous year">◀</button>
                <span style={{ color: 'var(--text-muted)' }}>{monthYear}</span>
                <button type="button" style={btn} onClick={() => setMonthYear(y => Math.min(lastYear, y + 1))} aria-label="Next year">▶</button>
              </>
            )}
            <button type="button" style={btn} onClick={() => setShowSettings(s => !s)}>{showSettings ? 'Hide multipliers' : 'Multipliers'}</button>
          </div>
        )}
      </div>

      {!shown && (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0.5rem 0 0' }}>
          Shows each house&apos;s share of activity over time. Each house starts from its Bhava Bala, and the running transits, dashas, sahamas, nakshatras, SBC vedhas and profections multiply it.
        </p>
      )}

      {shown && showSettings && (
        <div style={{ marginTop: '0.75rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.4rem 1rem', fontSize: '0.82rem', borderTop: '1px solid var(--border)', paddingTop: '0.6rem' }}>
          {OPTION_LABELS.map(([key, label]) => (
            <label key={key} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center', color: 'var(--foreground)' }}>
              {label}
              <input type="number" step={0.05} min={0} max={5} value={opts[key] as number}
                onChange={e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) saveOpts({ ...opts, [key]: v }); }}
                style={{ width: 70, background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', borderRadius: 4, padding: '0.1rem 0.3rem' }} />
            </label>
          ))}
          <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', color: 'var(--foreground)' }}>
            <input type="checkbox" checked={opts.ashtakavargaScaling} onChange={e => saveOpts({ ...opts, ashtakavargaScaling: e.target.checked })} />
            Scale transits by Ashtakavarga bindus ÷ 4
          </label>
          <button type="button" style={{ ...btn, justifySelf: 'start' }} onClick={() => saveOpts(DEFAULT_HOUSE_ACTIVATION_OPTIONS)}>Reset to defaults</button>
        </div>
      )}

      {shown && (
        <>
          {buckets.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No Tara Nirnay points in this range.</p>
          ) : (
            <div style={{ display: 'flex', gap: '0.4rem', marginTop: '1rem' }}>
              {/* Y axis */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: 320, fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'right', paddingBottom: 0 }}>
                {[100, 80, 60, 40, 20, 0].map(v => <span key={v}>{v}%</span>)}
              </div>
              <div style={{ flex: 1, overflowX: 'auto' }}>
                <div style={{ display: 'flex', gap: mode === 'year' ? '0.6rem' : '0.4rem', alignItems: 'flex-end', minWidth: buckets.length * 46 }}>
                  {buckets.map(b => (
                    <button type="button" key={b.label} onClick={() => setSelected(s => (s === b.label ? null : b.label))}
                      title={`${b.label}: click for the ranking and reasons`}
                      style={{ flex: 1, minWidth: 40, background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                      <div style={{ height: 320, display: 'flex', flexDirection: 'column-reverse', outline: selected === b.label ? '2px solid var(--primary)' : 'none', outlineOffset: 2 }}>
                        {b.shares.map((s, i) => (
                          <div key={i} style={{ height: `${s}%`, background: HOUSE_COLORS[i], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 700, color: 'var(--background)', overflow: 'hidden', lineHeight: 1 }}>
                            {s >= 7 ? `${i + 1}·${Math.round(s)}%` : ''}
                          </div>
                        ))}
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--foreground)', marginTop: 4, textAlign: 'center' }}>{barLabel(b.label)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Legend */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem 0.8rem', justifyContent: 'center', marginTop: '0.6rem', fontSize: '0.78rem', color: 'var(--foreground)' }}>
            {HOUSE_COLORS.map((c, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 11, height: 11, background: c, borderRadius: 2, display: 'inline-block' }} /> House {i + 1}
              </span>
            ))}
          </div>

          {selectedBucket && (
            <div style={{ marginTop: '0.9rem', borderTop: '1px solid var(--border)', paddingTop: '0.6rem' }}>
              <h4 style={{ margin: '0 0 0.4rem', color: 'var(--primary)', fontSize: '0.95rem' }}>
                {mode === 'year' ? selectedBucket.label : `${barLabel(selectedBucket.label)} ${selectedBucket.label.slice(0, 4)}`}: houses ranked by activity
              </h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', color: 'var(--foreground)' }}>
                <thead>
                  <tr>
                    {['Rank', 'House', 'Share', 'Bhava Bala', 'Main triggers (share of the period they held)'].map(h => (
                      <th key={h} style={{ textAlign: h === 'Main triggers (share of the period they held)' ? 'left' : 'right', padding: '0.3rem 0.5rem', background: 'var(--thead-bg)', color: 'var(--thead-fg)', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selectedBucket.shares.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s).map(({ s, i }, rank) => (
                    <tr key={i}>
                      <td style={{ textAlign: 'right', padding: '0.3rem 0.5rem', borderTop: '1px solid var(--border)', fontWeight: 700, color: 'var(--primary)' }}>{rank + 1}</td>
                      <td style={{ textAlign: 'right', padding: '0.3rem 0.5rem', borderTop: '1px solid var(--border)', whiteSpace: 'nowrap' }}>
                        <span style={{ width: 10, height: 10, background: HOUSE_COLORS[i], display: 'inline-block', borderRadius: 2, marginRight: 4 }} />{i + 1}
                      </td>
                      <td style={{ textAlign: 'right', padding: '0.3rem 0.5rem', borderTop: '1px solid var(--border)', fontVariantNumeric: 'tabular-nums' }}>{s.toFixed(1)}%</td>
                      <td style={{ textAlign: 'right', padding: '0.3rem 0.5rem', borderTop: '1px solid var(--border)', fontVariantNumeric: 'tabular-nums' }}>{(chart.bhavaBala.houses[i].total / 60).toFixed(2)}</td>
                      <td style={{ padding: '0.3rem 0.5rem', borderTop: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                        {selectedBucket.reasons[i].slice(0, 6).map(r => `${r.text} ×${r.multiplier.toFixed(2)}${r.fraction < 0.995 ? ` (${Math.round(r.fraction * 100)}%)` : ''}`).join('; ') || 'Bhava Bala only'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6, marginTop: '0.75rem' }}>
            <p style={{ margin: '0 0 0.4rem' }}>
              <strong>How it is worked out.</strong> Each house starts from its Bhava Bala in rupas (Strength tab), and every running trigger multiplies it. Within a group the bonuses add, so two 1.5× transits make 2.0×; the groups then multiply. A bar shows each house&apos;s share of the 12 results, averaged over the year or month. A large share means the house is <em>active</em>, not that its results are good.
            </p>
            <p style={{ margin: '0 0 0.4rem' }}>
              <strong>Triggers.</strong> <em>Transit:</em> Jupiter, Saturn, Rahu, Ketu and Mars activate the house they are in and the houses they aspect (whole signs from the Lagna; BPHS graha drishti). Each one is scaled by its Ashtakavarga bindus in that sign ÷ 4. Jupiter and Saturn on the same house is a double transit.
              {' '}<em>Dasha:</em> the MD, AD and PD lords activate the houses they rule and the house they sit in; Rahu and Ketu use their dispositor&apos;s houses.
              {' '}<em>Yoga:</em> the MD and AD lords also activate the houses of planets they are natally joined to (same sign, mutual aspect or sign exchange).
              {' '}<em>Sahama:</em> a slow planet on a Tajika sahama&apos;s sign activates the house that sahama signifies.
              {' '}<em>Nakshatra and SBC:</em> a slow planet in a house lord&apos;s natal nakshatra, or casting Sarvatobhadra vedha on it, activates that house.
              {' '}<em>Profection</em> (Hellenistic, Vettius Valens): one house a year from the Ascendant, and one house a month within the year.
            </p>
            <p style={{ margin: 0 }}>
              The multipliers are a model, not classical numbers. The texts say which factors activate a house but give no weights, so tune them with <em>Multipliers</em> (saved in this browser).
            </p>
          </div>
        </>
      )}
    </section>
  );
}
