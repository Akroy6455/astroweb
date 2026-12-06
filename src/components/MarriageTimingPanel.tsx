'use client';

// Marriage timing on the Uttar tab: how the chart is read (period lords, the
// signs and degrees Jupiter is watched on, the years the texts name), the
// strongest windows ranked by M, and where every rule comes from.
import React from 'react';
import type { NDSWeights } from '@/lib/nds_engine';
import { scoreTransitPoint, type TransitDataPoint } from '@/lib/transitScore';
import { computeMarriageNatal, type MarriageChartInput, type Sex } from '@/lib/marriage/natal';
import { describeMarriageNatal, GROUP_NAMES, marriageOptions, type MarriageBreakdownItem, type MarriageGroup } from '@/lib/marriage/engine';
import { MARRIAGE_SOURCES } from '@/lib/marriage/sources';

type Point = Omit<TransitDataPoint, 'timingBreakdown'> & {
  timingBreakdown?: MarriageBreakdownItem[];
  marriageGroups?: Record<MarriageGroup, number>;
};

interface Props {
  /** The chart as the page holds it; the panel draws nothing without an Ascendant. */
  chart: Omit<MarriageChartInput, 'lagna'> & { lagna: { longitude: number } | null };
  data: Point[];
  weights: NDSWeights;
  onWeightsChange: (w: NDSWeights) => void;
}

const card: React.CSSProperties = { padding: '1.5rem', background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '2rem' };
const title: React.CSSProperties = { fontSize: '1.3rem', margin: 0, color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' };
const h4: React.CSSProperties = { margin: '0 0 0.5rem', fontSize: '1rem', color: 'var(--foreground)' };
const body: React.CSSProperties = { fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--foreground)', margin: 0 };
const muted: React.CSSProperties = { fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 };
const tile: React.CSSProperties = { background: 'rgba(var(--tint-rgb), 0.05)', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.9rem 1rem' };
const GROUPS: MarriageGroup[] = ['A', 'B', 'C', 'D', 'E'];
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export default function MarriageTimingPanel({ chart, data, weights, onWeightsChange }: Props) {
  const opts = marriageOptions(weights.timingOptions?.marriage);
  const sex: Sex = opts.chartSex ?? 'male';
  const [scope, setScope] = React.useState<'ahead' | 'life'>('ahead');
  const [shown, setShown] = React.useState(10);

  // Cheap: a few dozen sign and degree lookups
  const factors = chart.lagna ? describeMarriageNatal(computeMarriageNatal({ ...chart, lagna: chart.lagna }, sex)) : null;
  // "From today" is fixed when the panel opens, and looks 30 years ahead
  const [now] = React.useState(() => Date.now());

  const ranked = React.useMemo(() => {
    return data
      .filter(p => { const t = Date.parse(p.date); return scope === 'life' || (t >= now && t < now + 30 * 365.25 * 86400000); })
      .map(p => scoreTransitPoint(p, weights))
      .sort((a, b) => b.M - a.M);
  }, [data, weights, scope, now]);

  const setSex = (s: Sex) => {
    const timingOptions = weights.timingOptions;
    if (!timingOptions) return;
    onWeightsChange({ ...weights, timingOptions: { ...timingOptions, marriage: { ...opts, chartSex: s } } });
  };

  if (!factors) return null;
  const ages = [...factors.ages].sort((a, b) => a.year - b.year);

  return (
    <section style={card} aria-labelledby="marriage-timing-title">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
        <h3 id="marriage-timing-title" style={{ ...title, border: 'none', padding: 0 }}>Marriage timing: how this chart is read</h3>
        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', gap: '0.9rem', alignItems: 'center', fontSize: '0.9rem', color: 'var(--foreground)' }}>
          <legend style={{ ...muted, float: 'left', marginRight: '0.5rem', padding: 0 }}>Whose chart</legend>
          {(['male', 'female'] as const).map(s => (
            <label key={s} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
              <input type="radio" name="marriage-chart-sex" checked={sex === s} onChange={() => setSex(s)} />
              {s === 'male' ? 'A man’s' : 'A woman’s'}
            </label>
          ))}
        </fieldset>
      </div>
      <p style={muted}>
        A woman’s chart adds Jupiter as a karaka for the husband, uses Mars as the Nadi karaka and reverses the Lot of Wedding.
        Every trigger in the table and the graph names its source; rules the texts give are kept apart from later practice in the list of sources below.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.9rem' }}>
        <div style={tile}>
          <h4 style={h4}>Period lords that give marriage</h4>
          <p style={body}><strong>{factors.periodLords.main.join(', ')}</strong>: 7th lord {factors.seventhLord} and the karaka{factors.karakas.length > 1 ? 's' : ''}.</p>
          {factors.periodLords.seventh.length > 0 && <p style={body}><strong>{factors.periodLords.seventh.join(', ')}</strong>: in, aspecting or with the 7th lord, the Darakaraka{factors.darakaraka ? ` (${factors.darakaraka})` : ''}, the 2nd lord’s dispositor.</p>}
          <p style={body}><strong>{factors.periodLords.phaladeepika1014.planets.join(', ')}</strong>: Phaladeepika 10.14: {factors.periodLords.phaladeepika1014.why}.</p>
          <p style={muted}>Lords of 2, 5 and 11: {factors.periodLords.lords2511.join(', ')}.</p>
        </div>
        <div style={tile}>
          <h4 style={h4}>Where Jupiter is watched</h4>
          <p style={body}>7th house: <strong>{factors.seventhSign}</strong>; with the period lords of 10.14: <strong>{factors.jupiterSigns.phaladeepika1014.join(', ')}</strong> (Phaladeepika 10.14).</p>
          <p style={body}>2nd from the Lagna lord’s navamsa lord: <strong>{factors.jupiterSigns.jataka1431}</strong> (Jataka Parijata 14.31).</p>
          <p style={muted}>Venus or the 7th lord trine the Lagna lord: {factors.venusOr7thLordSigns.join(', ')} (Phaladeepika 10.12).</p>
          {factors.upapada && <p style={muted}>Upapada Lagna: {factors.upapada}.</p>}
        </div>
        <div style={tile}>
          <h4 style={h4}>Exact points (degree contacts)</h4>
          <ul style={{ margin: 0, paddingLeft: '1.1rem', ...body }}>
            {factors.points.map(p => (
              <li key={p.label}>{p.label}: <strong>{p.position}</strong> <span style={muted}>({p.ref})</span></li>
            ))}
            <li>7th bhava madhya: <strong>{factors.madhya7}</strong></li>
          </ul>
        </div>
        <div style={tile}>
          <h4 style={h4}>Years of life the texts name</h4>
          {ages.length ? (
            <ul style={{ margin: 0, paddingLeft: '1.1rem', ...body }}>
              {ages.map((a, i) => (
                <li key={`${a.year}-${i}`}>Year <strong>{a.year}</strong> (age {a.year - 1}-{a.year}): {a.why} <span style={muted}>({a.ref})</span></li>
              ))}
            </ul>
          ) : <p style={muted}>No age yoga of BPHS ch. 18 is formed.</p>}
          <p style={{ ...muted, marginTop: '0.4rem' }}>BPHS counts “the Nth year”: year N is taken as age N-1 to N.</p>
        </div>
      </div>

      {factors.chara && (
        <div>
          <h4 style={h4}>Chara dasha (Jaimini sign periods), running {factors.chara.direction}</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {factors.chara.periods.map((p, i) => (
              <span key={i} title={p.marriage.length ? `Gives marriage (K.N. Rao): it ${p.marriage.join(', ')}` : `Lord used: ${p.lord}`}
                style={{ fontSize: '0.82rem', padding: '0.2rem 0.5rem', borderRadius: '6px', border: '1px solid var(--border)', color: p.marriage.length ? 'var(--primary)' : 'var(--text-muted)', fontWeight: p.marriage.length ? 700 : 400 }}>
                {p.sign} {p.from}-{p.to}
              </span>
            ))}
          </div>
          <p style={{ ...muted, marginTop: '0.4rem' }}>
            Highlighted periods hold the Darakaraka or {factors.karakas.join(' or ')}, or are the Upapada or its 7th (K.N. Rao, later practice); hover one for the reason.
            Years by Jaimini Sutras 1.1.27-28. A sub-period alone counts 0.6.
          </p>
        </div>
      )}

      {(factors.notes.length > 0) && (
        <div>
          <h4 style={h4}>Notes</h4>
          <ul style={{ margin: 0, paddingLeft: '1.1rem', ...body }}>
            {factors.notes.map((n, i) => <li key={i}>{n.text} <span style={muted}>({n.ref})</span></li>)}
          </ul>
        </div>
      )}

      <div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <h4 style={{ ...h4, margin: 0 }}>Strongest windows, ranked by M</h4>
          <div role="group" aria-label="Which dates to rank" style={{ display: 'flex', gap: '0.4rem' }}>
            {(['ahead', 'life'] as const).map(s => (
              <button key={s} type="button" aria-pressed={scope === s} onClick={() => { setScope(s); setShown(10); }}
                style={{ padding: '0.35rem 0.8rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem', border: '1px solid var(--border)', background: scope === s ? 'var(--primary)' : 'transparent', color: scope === s ? 'var(--card-bg)' : 'var(--foreground)' }}>
                {s === 'ahead' ? 'Next 30 years' : 'Whole life (check a known date)'}
              </button>
            ))}
          </div>
        </div>
        <p style={{ ...muted, marginBottom: '0.6rem' }}>
          Each 15-day point. The timing multiplier is the product of the five groups ({GROUPS.map(g => `${g} ${GROUP_NAMES[g]}`).join(', ')}); M adds it to the transit multipliers.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', color: 'var(--foreground)' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '0.4rem' }}>#</th>
                <th style={{ padding: '0.4rem' }}>Date</th>
                <th style={{ padding: '0.4rem' }}>Dasha</th>
                <th style={{ padding: '0.4rem' }}>M</th>
                {GROUPS.map(g => <th key={g} style={{ padding: '0.4rem' }} title={GROUP_NAMES[g]}>{g}</th>)}
                <th style={{ padding: '0.4rem' }}>Triggers</th>
              </tr>
            </thead>
            <tbody>
              {ranked.slice(0, shown).map((p, i) => (
                <tr key={p.date} style={{ borderBottom: '1px solid var(--border)', verticalAlign: 'top' }}>
                  <td style={{ padding: '0.4rem' }}>{i + 1}</td>
                  <td style={{ padding: '0.4rem', whiteSpace: 'nowrap' }}>{fmtDate(p.date)}</td>
                  <td style={{ padding: '0.4rem', whiteSpace: 'nowrap' }}>{[p.mdPlanet, p.adPlanet, p.pdPlanet].filter(Boolean).join('/')}</td>
                  <td style={{ padding: '0.4rem', fontWeight: 700, color: 'var(--primary)' }}>{p.M.toFixed(2)}</td>
                  {GROUPS.map(g => <td key={g} style={{ padding: '0.4rem', color: (p.marriageGroups?.[g] ?? 1) === 1 ? 'var(--text-muted)' : 'var(--foreground)' }}>{(p.marriageGroups?.[g] ?? 1).toFixed(2)}</td>)}
                  <td style={{ padding: '0.4rem' }}>
                    <details>
                      <summary style={{ cursor: 'pointer' }}>{p.timingBreakdown?.length ?? 0} trigger{p.timingBreakdown?.length === 1 ? '' : 's'}</summary>
                      <ul style={{ margin: '0.3rem 0 0', paddingLeft: '1rem', color: 'var(--text-muted)' }}>
                        {(p.timingBreakdown ?? []).map((b, j) => (
                          <li key={j}><strong style={{ color: 'var(--foreground)' }}>{b.group}</strong> {b.name} <span style={{ color: 'var(--foreground)' }}>({b.value >= 1 ? '+' : ''}{(b.value - 1).toFixed(2)})</span></li>
                        ))}
                      </ul>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ranked.length > shown && (
          <button type="button" onClick={() => setShown(n => n + 20)} style={{ marginTop: '0.6rem', padding: '0.4rem 0.9rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'transparent', color: 'var(--foreground)', cursor: 'pointer' }}>
            Show more
          </button>
        )}
      </div>

      <details>
        <summary style={{ cursor: 'pointer', color: 'var(--foreground)', fontWeight: 600 }}>Sources: read in the text, or later practice</summary>
        <ul style={{ margin: '0.6rem 0 0', paddingLeft: '1.1rem', ...body }}>
          {Object.values(MARRIAGE_SOURCES).map(s => (
            <li key={s.id} style={{ marginBottom: '0.3rem' }}>
              {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>{s.title}</a> : <strong>{s.title}</strong>}
              {' '}<span style={muted}>{s.edition}.</span>{' '}
              <span style={{ fontSize: '0.78rem', padding: '0.05rem 0.4rem', borderRadius: '4px', border: '1px solid var(--border)', color: s.checked ? 'var(--primary)' : 'var(--text-muted)' }}>
                {s.checked ? 'read in the text' : 'later practice'}
              </span>
            </li>
          ))}
        </ul>
        <p style={{ ...muted, marginTop: '0.5rem' }}>
          Rules marked “common practice” in the triggers (the lords of 2, 5 and 11, Jupiter on the 7th, Venus through the 7th, Mars through the 7th) were in this engine before and are widely used, but were not found in these texts.
          Exact-degree contacts read the texts’ points by degree, which is later practice. The weights are Tara Nirnay’s model: the texts name the triggers, not their sizes.
        </p>
      </details>
    </section>
  );
}
