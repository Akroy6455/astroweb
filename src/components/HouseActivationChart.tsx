'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  bucketActivation, calculateHouseActivation, DEFAULT_HOUSE_ACTIVATION_OPTIONS,
  type ActivationBucket, type ActivationChart, type ActivationPoint, type HouseActivationOptions, type TransitPoint,
} from '@/lib/house_activation';

const STORAGE_KEY = 'houseActivationOptions';
const H = 400;
const PAD = { top: 40, right: 20, bottom: 44, left: 48 };
const MONTH_MS = 30.436875 * 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// House colours: the theme's 8 chart colours, then 4 mixes of two of them (resolved at draw time)
const BASE_VARS = ['--viz-1', '--viz-2', '--viz-3', '--viz-4', '--viz-5', '--viz-6', '--viz-7', '--viz-8'];
const MIXES: [number, number, number][] = [[0, 2, 0.5], [1, 6, 0.5], [3, 7, 0.5], [4, 5, 0.45]];
const CSS_COLORS = [
  ...BASE_VARS.map(v => `var(${v})`),
  ...MIXES.map(([a, b, w]) => `color-mix(in srgb, var(${BASE_VARS[a]}) ${w * 100}%, var(${BASE_VARS[b]}))`),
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

/** A theme colour as [r, g, b], read through a probe element so CSS variables resolve. */
function resolveRgb(probe: HTMLElement, css: string): [number, number, number] {
  probe.style.color = css;
  const m = getComputedStyle(probe).color.match(/[\d.]+/g);
  return m ? [+m[0], +m[1], +m[2]] : [128, 128, 128];
}

function themeColors(probe: HTMLElement) {
  const base = BASE_VARS.map(v => resolveRgb(probe, `var(${v})`));
  const mixed = MIXES.map(([a, b, w]) => base[a].map((c, i) => Math.round(c * w + base[b][i] * (1 - w))) as [number, number, number]);
  const rgb = (c: number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  const [r, g, b] = resolveRgb(probe, 'var(--text-muted)');
  return {
    houses: [...base, ...mixed].map(rgb),
    muted: rgb([r, g, b]),
    faint: `rgba(${r}, ${g}, ${b}, 0.25)`,
    grid: `rgba(${r}, ${g}, ${b}, 0.12)`,
    primary: rgb(resolveRgb(probe, 'var(--primary)')),
    foreground: rgb(resolveRgb(probe, 'var(--foreground)')),
    background: rgb(resolveRgb(probe, 'var(--background)')),
  };
}

type Marker = { t: number; md: string; ad: string; newMd: boolean };

export default function HouseActivationChart({ chart, transitSeries }: { chart: ActivationChart | null | undefined; transitSeries: TransitPoint[] | null | undefined }) {
  // Rendered only in the browser, after a chart and its Tara Nirnay data are loaded
  const [opts, setOpts] = useState<HouseActivationOptions>(loadOptions);
  const [points, setPoints] = useState<ActivationPoint[] | null>(null);
  const [zoom, setZoom] = useState(5);
  const [hover, setHover] = useState<{ i: number; x: number; flip: boolean } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [detailBy, setDetailBy] = useState<'month' | 'year'>('month');
  const [showSettings, setShowSettings] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const widthRef = useRef(800);
  const scrolledFor = useRef<unknown>(null);

  // Computed automatically with the Tara Nirnay data, off the render path (≈0.2 s for a life)
  useEffect(() => {
    if (!chart?.bhavaBala || !transitSeries?.length) return;
    const id = setTimeout(() => setPoints(calculateHouseActivation(transitSeries, chart, opts)), 0);
    return () => clearTimeout(id);
  }, [chart, transitSeries, opts]);

  const months = useMemo(() => (points ? bucketActivation(points, 'month') : []), [points]);
  const years = useMemo(() => (points ? bucketActivation(points, 'year') : []), [points]);
  const monthTimes = useMemo(() => months.map(m => Date.UTC(+m.label.slice(0, 4), +m.label.slice(5, 7) - 1, 1)), [months]);
  const markers = useMemo(() => {
    const out: Marker[] = [];
    let md = '', ad = '';
    for (const p of transitSeries ?? []) {
      if (!p.mdPlanet) continue;
      if (p.mdPlanet !== md || p.adPlanet !== ad) {
        out.push({ t: new Date(p.date).getTime(), md: p.mdPlanet, ad: p.adPlanet ?? '', newMd: p.mdPlanet !== md });
        md = p.mdPlanet; ad = p.adPlanet ?? '';
      }
    }
    return out;
  }, [transitSeries]);

  const minT = monthTimes[0] ?? 0;
  const maxT = (monthTimes[monthTimes.length - 1] ?? 0) + MONTH_MS;

  const draw = useCallback(() => {
    const canvas = canvasRef.current, box = boxRef.current, scroller = scrollRef.current, probe = probeRef.current;
    if (!canvas || !box || !scroller || !probe || months.length === 0) return;
    const colors = themeColors(probe);
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(800, scroller.getBoundingClientRect().width * zoom);
    widthRef.current = W;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    box.style.width = `${W}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);
    const cw = W - PAD.left - PAD.right, ch = H - PAD.top - PAD.bottom;
    const toX = (t: number) => PAD.left + ((t - minT) / (maxT - minT)) * cw;
    const toY = (pct: number) => PAD.top + ch - (pct / 100) * ch;

    // Stacked bars, house 1 at the bottom
    const barW = Math.max(1, cw / months.length);
    months.forEach((m, k) => {
      const x = toX(monthTimes[k]);
      let acc = 0;
      m.shares.forEach((s, h) => {
        const y0 = toY(acc), y1 = toY(acc + s);
        ctx.fillStyle = colors.houses[h];
        ctx.globalAlpha = picked !== null && picked !== k ? 0.55 : 1;
        ctx.fillRect(x, y1, barW + 0.5, y0 - y1);
        if (barW >= 22 && y0 - y1 >= 13) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = colors.background;
          ctx.font = 'bold 10px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(h + 1), x + barW / 2, (y0 + y1) / 2 + 3.5);
        }
        acc += s;
      });
    });
    ctx.globalAlpha = 1;

    // Y grid and labels
    ctx.strokeStyle = colors.grid; ctx.lineWidth = 1;
    ctx.fillStyle = colors.muted; ctx.font = '11px Inter, system-ui, sans-serif'; ctx.textAlign = 'right';
    for (let p = 0; p <= 100; p += 25) {
      const y = toY(p);
      ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(W - PAD.right, y); ctx.stroke();
      ctx.fillText(`${p}%`, PAD.left - 8, y + 4);
    }

    // Year labels
    const spanYears = (maxT - minT) / (12 * MONTH_MS);
    const pxPerYear = cw / spanYears;
    const step = pxPerYear > 40 ? 1 : pxPerYear > 18 ? 2 : pxPerYear > 8 ? 5 : 10;
    ctx.textAlign = 'center'; ctx.font = '10px Inter, system-ui, sans-serif'; ctx.fillStyle = colors.muted;
    const y0 = new Date(minT).getUTCFullYear(), y1 = new Date(maxT).getUTCFullYear();
    for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) {
      const x = toX(Date.UTC(y, 0, 1));
      if (x < PAD.left || x > W - PAD.right) continue;
      ctx.fillText(String(y), x, H - PAD.bottom + 16);
      ctx.strokeStyle = colors.faint;
      ctx.beginPath(); ctx.moveTo(x, H - PAD.bottom); ctx.lineTo(x, H - PAD.bottom + 5); ctx.stroke();
    }

    // MD / AD boundaries
    let lastLabel = -100;
    for (const mk of markers) {
      const x = toX(mk.t);
      if (x < PAD.left || x > W - PAD.right) continue;
      ctx.strokeStyle = mk.newMd ? colors.foreground : colors.faint;
      ctx.lineWidth = mk.newMd ? 1.5 : 1;
      ctx.setLineDash(mk.newMd ? [4, 3] : [2, 4]);
      ctx.beginPath(); ctx.moveTo(x, PAD.top - 4); ctx.lineTo(x, H - PAD.bottom); ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'left';
      if (mk.newMd) {
        ctx.fillStyle = colors.primary; ctx.font = 'bold 11px Inter, system-ui, sans-serif';
        ctx.fillText(`${mk.md} MD`, x + 3, PAD.top - 24);
        ctx.fillStyle = colors.muted; ctx.font = '10px Inter, system-ui, sans-serif';
        ctx.fillText(`${mk.ad} AD`, x + 3, PAD.top - 10);
        lastLabel = x;
      } else if (x - lastLabel > 45) {
        ctx.fillStyle = colors.muted; ctx.font = '10px Inter, system-ui, sans-serif';
        ctx.fillText(`${mk.ad} AD`, x + 3, PAD.top - 10);
        lastLabel = x;
      }
    }

    // Today
    const now = toX(Date.now());
    if (now > PAD.left && now < W - PAD.right) {
      ctx.strokeStyle = colors.primary; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(now, PAD.top); ctx.lineTo(now, H - PAD.bottom); ctx.stroke();
      ctx.fillStyle = colors.primary; ctx.textAlign = 'center'; ctx.font = 'bold 10px Inter, system-ui, sans-serif';
      ctx.fillText('Today', now, H - PAD.bottom + 30);
    }

    // Picked month
    if (picked !== null && monthTimes[picked] !== undefined) {
      const x = toX(monthTimes[picked]);
      ctx.strokeStyle = colors.primary; ctx.lineWidth = 2;
      ctx.strokeRect(x - 1, PAD.top - 1, barW + 2, ch + 2);
    }
  }, [months, monthTimes, markers, zoom, minT, maxT, picked]);

  useEffect(() => {
    draw();
    window.addEventListener('resize', draw);
    // Redraw when the light/dark theme changes
    const mo = new MutationObserver(draw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
    return () => { window.removeEventListener('resize', draw); mo.disconnect(); };
  }, [draw]);

  // Open centred on this year, like the NDF chart (once per new data)
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || months.length === 0 || scrolledFor.current === transitSeries) return;
    scrolledFor.current = transitSeries;
    const cw = widthRef.current - PAD.left - PAD.right;
    const x = PAD.left + ((Date.now() - minT) / (maxT - minT)) * cw;
    scroller.scrollLeft = Math.max(0, x - scroller.getBoundingClientRect().width / 2);
  }, [months, minT, maxT, transitSeries]);

  const indexAt = (clientX: number) => {
    const box = boxRef.current;
    if (!box || months.length === 0) return null;
    const x = clientX - box.getBoundingClientRect().left;
    const cw = widthRef.current - PAD.left - PAD.right;
    if (x < PAD.left || x > PAD.left + cw) return null;
    const t = minT + ((x - PAD.left) / cw) * (maxT - minT);
    let k = monthTimes.findIndex(mt => mt > t) - 1;
    if (k < 0) k = t >= monthTimes[monthTimes.length - 1] ? monthTimes.length - 1 : 0;
    return { i: k, x, flip: x + 14 + 190 > widthRef.current };
  };

  if (!chart?.bhavaBala || !transitSeries?.length) return null;

  const saveOpts = (next: HouseActivationOptions) => {
    setOpts(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
  };
  const monthLabel = (b: ActivationBucket) => `${MONTHS[+b.label.slice(5, 7) - 1]} ${b.label.slice(0, 4)}`;
  const hoverBucket = hover ? months[hover.i] : null;
  const pickedMonth = picked !== null ? months[picked] : null;
  const detail = pickedMonth ? (detailBy === 'month' ? pickedMonth : years.find(y => y.label === pickedMonth.label.slice(0, 4)) ?? pickedMonth) : null;
  const ranked = (b: ActivationBucket) => b.shares.map((s, i) => ({ s, i })).sort((a, z) => z.s - a.s);
  const ctrl: React.CSSProperties = { padding: '0.2rem 0.5rem', borderRadius: 4, background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', fontSize: '0.8rem', cursor: 'pointer' };

  return (
    <div style={{ marginTop: '2rem' }}>
      <span ref={probeRef} style={{ display: 'none' }} />
      <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ padding: '1.5rem 1.5rem 0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 380px' }}>
            <h3 style={{ margin: 0, color: 'var(--foreground)' }}>House Activation (Bhava Bala × triggers)</h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Each month&apos;s bar splits 100% among the 12 houses. Scroll sideways to move across the years, hover to see the leading houses, and <strong>click a month</strong> for the full ranking and the reasons.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Zoom:</span>
            <select aria-label="Zoom" value={zoom} onChange={e => setZoom(parseFloat(e.target.value))} style={ctrl}>
              <option value={1}>Fit Screen</option>
              <option value={2}>200% Zoom</option>
              <option value={5}>500% Default</option>
              <option value={10}>1000% Zoom</option>
              <option value={20}>2000% (labels)</option>
            </select>
            <button type="button" style={ctrl} onClick={() => setShowSettings(s => !s)}>{showSettings ? 'Hide multipliers' : 'Multipliers'}</button>
          </div>
        </div>

        {showSettings && (
          <div style={{ margin: '0 1.5rem 0.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '0.4rem 1.2rem', fontSize: '0.82rem', borderTop: '1px solid var(--border)', paddingTop: '0.6rem' }}>
            {OPTION_LABELS.map(([key, label]) => (
              <label key={key} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center', color: 'var(--foreground)' }}>
                {label}
                <input type="number" step={0.05} min={0} max={5} value={opts[key] as number}
                  onChange={e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) saveOpts({ ...opts, [key]: v }); }}
                  style={{ ...ctrl, width: 70, cursor: 'text' }} />
              </label>
            ))}
            <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', color: 'var(--foreground)' }}>
              <input type="checkbox" checked={opts.ashtakavargaScaling} onChange={e => saveOpts({ ...opts, ashtakavargaScaling: e.target.checked })} />
              Scale transits by Ashtakavarga bindus ÷ 4
            </label>
            <button type="button" style={{ ...ctrl, justifySelf: 'start' }} onClick={() => saveOpts(DEFAULT_HOUSE_ACTIVATION_OPTIONS)}>Reset to defaults</button>
          </div>
        )}

        {/* Legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem 0.9rem', padding: '0 1.5rem 0.5rem', fontSize: '0.78rem', color: 'var(--foreground)' }}>
          {CSS_COLORS.map((c, i) => (
            <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 11, height: 11, background: c, borderRadius: 2, display: 'inline-block' }} /> H{i + 1}
            </span>
          ))}
        </div>

        <div ref={scrollRef} style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: '0.75rem' }}>
          {!points ? (
            <div style={{ height: H, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>Working out house activation…</div>
          ) : (
            <div ref={boxRef} style={{ position: 'relative', minWidth: 800, height: H, cursor: 'crosshair', userSelect: 'none' }}
              onMouseMove={e => setHover(indexAt(e.clientX))}
              onMouseLeave={() => setHover(null)}
              onClick={e => { const at = indexAt(e.clientX); if (at) setPicked(p => (p === at.i ? null : at.i)); }}>
              <canvas ref={canvasRef} style={{ display: 'block' }} />
              {hoverBucket && hover && (
                <div style={{
                  position: 'absolute', top: PAD.top + 6, left: hover.flip ? hover.x - 204 : hover.x + 14,
                  width: 190, pointerEvents: 'none', background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 8,
                  padding: '0.5rem 0.6rem', fontSize: '0.78rem', color: 'var(--foreground)', boxShadow: '0 4px 14px var(--viz-grid)',
                }}>
                  <div style={{ fontWeight: 700, color: 'var(--primary)', marginBottom: 4 }}>{monthLabel(hoverBucket)}</div>
                  {ranked(hoverBucket).slice(0, 5).map(({ s, i }, r) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, lineHeight: 1.6 }}>
                      <span style={{ width: 14, color: 'var(--text-muted)' }}>{r + 1}.</span>
                      <span style={{ width: 10, height: 10, background: CSS_COLORS[i], borderRadius: 2 }} />
                      <span style={{ flex: 1 }}>House {i + 1}</span>
                      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{s.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {detail && pickedMonth && (
        <div style={{ marginTop: '1.25rem', background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: 12, padding: '1rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <h4 style={{ margin: 0, color: 'var(--primary)' }}>
              {detailBy === 'month' ? monthLabel(pickedMonth) : `Year ${detail.label}`}: houses ranked by activity
            </h4>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {(['month', 'year'] as const).map(b => (
                <button key={b} type="button" onClick={() => setDetailBy(b)}
                  style={{ ...ctrl, borderColor: detailBy === b ? 'var(--primary)' : 'var(--border)', color: detailBy === b ? 'var(--primary)' : 'var(--foreground)', fontWeight: detailBy === b ? 700 : 400 }}>
                  {b === 'month' ? 'This month' : 'Whole year'}
                </button>
              ))}
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem', color: 'var(--foreground)' }}>
              <thead>
                <tr>
                  {['Rank', 'House', 'Share', 'Bhava Bala', 'Triggers (multiplier; part of the period they held)'].map((h, k) => (
                    <th key={h} style={{ textAlign: k === 4 ? 'left' : 'right', padding: '0.4rem 0.5rem', background: 'var(--thead-bg)', color: 'var(--thead-fg)', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ranked(detail).map(({ s, i }, r) => (
                  <tr key={i}>
                    <td style={{ textAlign: 'right', padding: '0.35rem 0.5rem', borderTop: '1px solid var(--border)', fontWeight: 700, color: 'var(--primary)' }}>{r + 1}</td>
                    <td style={{ textAlign: 'right', padding: '0.35rem 0.5rem', borderTop: '1px solid var(--border)', whiteSpace: 'nowrap' }}>
                      <span style={{ width: 10, height: 10, background: CSS_COLORS[i], display: 'inline-block', borderRadius: 2, marginRight: 6 }} />{i + 1}
                    </td>
                    <td style={{ textAlign: 'right', padding: '0.35rem 0.5rem', borderTop: '1px solid var(--border)', fontVariantNumeric: 'tabular-nums' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                        <span style={{ width: 70, height: 6, background: 'var(--viz-grid)', borderRadius: 3, display: 'inline-block' }}>
                          <span style={{ width: `${Math.min(100, s * 4)}%`, height: 6, background: CSS_COLORS[i], borderRadius: 3, display: 'block' }} />
                        </span>
                        {s.toFixed(1)}%
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', padding: '0.35rem 0.5rem', borderTop: '1px solid var(--border)', fontVariantNumeric: 'tabular-nums' }}>{(chart.bhavaBala.houses[i].total / 60).toFixed(2)}</td>
                    <td style={{ padding: '0.35rem 0.5rem', borderTop: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                      {detail.reasons[i].length === 0 ? 'Bhava Bala only' : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {detail.reasons[i].slice(0, 8).map(rs => (
                            <span key={rs.text} style={{ fontSize: '0.74rem', padding: '1px 6px', border: '1px solid var(--border)', borderRadius: 4, whiteSpace: 'nowrap', color: 'var(--foreground)' }}>
                              {rs.text} ×{rs.multiplier.toFixed(2)}{rs.fraction < 0.995 ? ` · ${Math.round(rs.fraction * 100)}%` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <details style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
        <summary style={{ cursor: 'pointer', color: 'var(--foreground)' }}>How house activation is worked out</summary>
        <p style={{ margin: '0.4rem 0' }}>
          Each house starts from its Bhava Bala in rupas (Strength tab), and every running trigger multiplies it. Within a group the bonuses add, so two 1.5× transits make 2.0×; the groups then multiply. A bar shows each house&apos;s share of the 12 results for that month. A large share means the house is <em>active</em>, not that its results are good.
        </p>
        <p style={{ margin: '0.4rem 0' }}>
          <em>Transit:</em> Jupiter, Saturn, Rahu, Ketu and Mars activate the house they are in and the houses they aspect (whole signs from the Lagna; BPHS graha drishti). Each one is scaled by its Ashtakavarga bindus in that sign ÷ 4. Jupiter and Saturn on the same house is a double transit.
          {' '}<em>Dasha:</em> the MD, AD and PD lords activate the houses they rule and the house they sit in; Rahu and Ketu use their dispositor&apos;s houses.
          {' '}<em>Yoga:</em> the MD and AD lords also activate the houses of planets they are natally joined to (same sign, mutual aspect or sign exchange).
          {' '}<em>Sahama:</em> a slow planet on a Tajika sahama&apos;s sign activates the house that sahama signifies.
          {' '}<em>Nakshatra and SBC:</em> a slow planet in a house lord&apos;s natal nakshatra, or casting Sarvatobhadra vedha on it, activates that house.
          {' '}<em>Profection</em> (Hellenistic, Vettius Valens): one house a year from the Ascendant, and one house a month within the year.
        </p>
        <p style={{ margin: 0 }}>
          The multipliers are a model, not classical numbers. The texts say which factors activate a house but give no weights, so tune them with <em>Multipliers</em> (saved in this browser).
        </p>
      </details>
    </div>
  );
}
