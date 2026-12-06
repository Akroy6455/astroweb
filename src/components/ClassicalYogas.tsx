'use client';

import React from 'react';
// The rule engine is imported only when the user asks for the yogas, so it costs
// nothing on page load; these imports are just labels and citations.
import { CATEGORY_INFO, CATEGORY_ORDER } from '@/lib/yogas/categories';
import { formatRef, sourceUrl, SOURCES } from '@/lib/yogas/sources';
import type { Strength, YogaResult } from '@/lib/yogas/types';
import type { ChartInput } from '@/lib/yogas/chart';
import type { Reading } from '@/lib/yogas/bjReadings';

const STRENGTH_LABEL: Record<Strength, string> = { full: 'Full', partial: 'Partial', cancelled: 'Cancelled' };
const STRENGTH_COLOR: Record<Strength, string> = { full: 'var(--viz-3)', partial: 'var(--viz-4)', cancelled: 'var(--c-red)' };
const STRENGTH_HELP: Record<Strength, string> = {
  full: 'Every condition of the classical rule is met.',
  partial: 'The yoga forms but is weakened, or only the lighter form of the rule is met.',
  cancelled: 'The combination is present but a classical rule cancels it.',
};
const RANK: Record<Strength, number> = { full: 0, partial: 1, cancelled: 2 };

/** All hits of one rule shown together on one card. */
interface Card { id: string; def: YogaResult['def']; hits: YogaResult['hit'][]; best: Strength }

function toCards(results: YogaResult[]): Card[] {
  const byId = new Map<string, Card>();
  for (const r of results) {
    const card = byId.get(r.def.id) ?? { id: r.def.id, def: r.def, hits: [], best: 'cancelled' as Strength };
    card.hits.push(r.hit);
    if (RANK[r.hit.strength] < RANK[card.best]) card.best = r.hit.strength;
    byId.set(r.def.id, card);
  }
  return [...byId.values()].map(c => ({ ...c, hits: [...c.hits].sort((a, b) => RANK[a.strength] - RANK[b.strength]) }));
}

function Badge({ strength }: { strength: Strength }) {
  const color = STRENGTH_COLOR[strength];
  return (
    <span title={STRENGTH_HELP[strength]} style={{
      display: 'inline-block', padding: '0.15rem 0.6rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600,
      letterSpacing: '0.02em', color: 'var(--foreground)', border: `1px solid ${color}`,
      background: `color-mix(in srgb, ${color} 22%, transparent)`, whiteSpace: 'nowrap',
    }}>{STRENGTH_LABEL[strength]}</span>
  );
}

const label: React.CSSProperties = { fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: '0.2rem' };
const body: React.CSSProperties = { fontSize: '0.95rem', lineHeight: 1.6, color: 'var(--foreground)', margin: 0 };

function YogaCard({ card }: { card: Card }) {
  const { def, hits, best } = card;
  const dim = best === 'cancelled';
  return (
    <article id={`yoga-${card.id}`} style={{
      border: '1px solid var(--border)', borderLeft: `4px solid ${STRENGTH_COLOR[best]}`, borderRadius: '10px',
      padding: '1rem 1.1rem', background: 'rgba(var(--tint-rgb), 0.35)', opacity: dim ? 0.82 : 1,
      display: 'flex', flexDirection: 'column', gap: '0.75rem', scrollMarginTop: '5rem',
    }}>
      <header style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h4 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--foreground)', fontWeight: 700 }}>{def.name}</h4>
        {def.aka && <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>({def.aka})</span>}
        <span style={{ marginLeft: 'auto' }}><Badge strength={best} /></span>
      </header>

      <div>
        <div style={label}>Why it applies here</div>
        {hits.length === 1 ? (
          <HitLine hit={hits[0]} showBadge={false} />
        ) : (
          <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {hits.map((h, i) => <li key={i} style={{ color: 'var(--foreground)' }}><HitLine hit={h} showBadge /></li>)}
          </ul>
        )}
      </div>

      <div>
        <div style={label}>Results</div>
        <p style={body}>{def.result}</p>
      </div>

      <div>
        <div style={label}>Classical rule</div>
        <p style={{ ...body, fontSize: '0.9rem', color: 'var(--text-muted)' }}>{def.rule}</p>
      </div>

      {def.variant && (
        <p style={{ ...body, fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
          <strong style={{ fontStyle: 'normal' }}>Variant:</strong> {def.variant}
        </p>
      )}

      <footer style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
        Source{def.sources.length > 1 ? 's' : ''}:{' '}
        {def.sources.map((s, i) => {
          const url = sourceUrl(s.src, s.ref);
          const text = formatRef(s.src, s.ref);
          return (
            <React.Fragment key={i}>
              {i > 0 && '; '}
              {url
                ? <a href={url} target="_blank" rel="noopener noreferrer" title={`${SOURCES[s.src].title}, ${SOURCES[s.src].edition}`} style={{ color: 'var(--text-muted)', textDecoration: 'underline' }}>{text}</a>
                : <span title={`${SOURCES[s.src].title}, ${SOURCES[s.src].edition}`}>{text}</span>}
            </React.Fragment>
          );
        })}
      </footer>
    </article>
  );
}

function HitLine({ hit, showBadge }: { hit: YogaResult['hit']; showBadge: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      <p style={body}>
        {showBadge && <><Badge strength={hit.strength} />{' '}</>}
        {hit.label && <strong>{hit.label}: </strong>}
        {hit.why}
      </p>
      {hit.caveat && (
        <p style={{ ...body, fontSize: '0.88rem', paddingLeft: '0.6rem', borderLeft: `2px solid ${STRENGTH_COLOR[hit.strength]}`, color: 'var(--text-muted)' }}>
          {hit.caveat}
        </p>
      )}
    </div>
  );
}

const cardStyle: React.CSSProperties = { padding: '1.5rem', background: 'var(--card-bg)', display: 'flex', flexDirection: 'column', gap: '1.25rem' };
const titleStyle: React.CSSProperties = { fontSize: '1.3rem', margin: 0, color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' };

/** Shows a button first; the yogas are worked out only when it is pressed, and again for each new chart. */
export default function ClassicalYogas({ data }: { data: ChartInput }) {
  const [done, setDone] = React.useState<{ data: ChartInput; results: YogaResult[]; readings: Reading[]; female: boolean } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [female, setFemale] = React.useState(false);

  const generate = async (asFemale = female) => {
    setBusy(true);
    setError(null);
    try {
      const { detectYogas, bjReadings } = await import('@/lib/yogas');
      const input: ChartInput = asFemale ? { ...data, sex: 'female' } : data;
      setDone({ data, results: detectYogas(input), readings: bjReadings(input), female: asFemale });
    } catch {
      setError('The yogas could not be worked out for this chart. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (!done || done.data !== data) {
    return (
      <section className="glass-card" style={cardStyle}>
        <div>
          <h3 style={titleStyle}>Classical Yogas</h3>
          <p style={{ ...body, marginTop: '0.75rem' }}>
            Check this chart against about 260 classical yoga rules from BPHS, Phaladeepika, Saravali, the Jaimini Sutras,
            Bhavartha Ratnakara, Laghu Parashari, and Varahamihira&apos;s Brihat Jataka and Brihat Samhita. Each yoga found shows why it qualifies, how strong it is and the verse to look up. Brihat Jataka&apos;s readings of each placement (the Moon&apos;s nakshatra, planets in signs and houses, aspects and vargas) are listed after the yogas.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <button type="button" className="submit-btn" onClick={() => generate()} disabled={busy} style={{ width: 'auto', padding: '0.7rem 1.5rem', margin: 0 }}>
            {busy ? 'Checking…' : 'Find classical yogas'}
          </button>
          <FemaleToggle checked={female} onChange={setFemale} />
          {error && <span role="alert" style={{ fontSize: '0.9rem', color: 'var(--c-red)' }}>{error}</span>}
        </div>
      </section>
    );
  }
  return (
    <>
      <YogaList results={done.results} female={done.female} onFemale={f => { setFemale(f); void generate(f); }} />
      <BjReadings readings={done.readings} />
    </>
  );
}

function FemaleToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label title="Adds Brihat Jataka ch. 24, the rules for a woman's chart" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.88rem', color: 'var(--foreground)', cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      Woman&apos;s chart (Stri Jataka rules)
    </label>
  );
}

function YogaList({ results, female, onFemale }: { results: YogaResult[]; female: boolean; onFemale: (v: boolean) => void }) {
  const [showCancelled, setShowCancelled] = React.useState(true);
  const cards = React.useMemo(() => toCards(results), [results]);
  // Counted per yoga (card), by its best formation.
  const counts = { full: cards.filter(c => c.best === 'full').length, partial: cards.filter(c => c.best === 'partial').length, cancelled: cards.filter(c => c.best === 'cancelled').length };
  const groups = CATEGORY_ORDER
    .map(cat => ({ cat, cards: cards.filter(c => c.def.category === cat && (showCancelled || c.best !== 'cancelled')) }))
    .filter(g => g.cards.length);
  const strongest = cards.filter(c => c.best === 'full');

  const jump = (id: string) => document.getElementById(`yoga-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <section className="glass-card" style={cardStyle}>
      <div>
        <h3 style={titleStyle}>Classical Yogas</h3>
        <p style={{ ...body, marginTop: '0.75rem' }}>
          {results.length === 0
            ? 'No classical yoga could be checked for this chart.'
            : <>
                <strong>{cards.length}</strong> yoga{cards.length === 1 ? '' : 's'} found in this chart:{' '}
                <strong>{counts.full}</strong> at full strength, <strong>{counts.partial}</strong> partial,{' '}
                <strong>{counts.cancelled}</strong> cancelled{cards.length !== results.length ? ` (${results.length} formations in all)` : ''}.
                Each one shows why it qualifies, the rule it comes from and the verse to look up.
              </>}
        </p>
      </div>

      {strongest.length > 0 && (
        <div>
          <div style={label}>Full strength</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {strongest.map(c => (
              <button key={c.id} type="button" onClick={() => jump(c.id)} style={{
                cursor: 'pointer', padding: '0.3rem 0.7rem', borderRadius: '999px', fontSize: '0.85rem',
                border: '1px solid var(--viz-3)', background: 'color-mix(in srgb, var(--viz-3) 14%, transparent)', color: 'var(--foreground)',
              }}>{c.def.name}</button>
            ))}
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <FemaleToggle checked={female} onChange={onFemale} />
          <details style={{ flex: '1 1 320px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--foreground)' }}>How these are worked out</summary>
            <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem', lineHeight: 1.6 }}>
              <li>Houses are whole signs counted from the Lagna. Kendras are the 1st, 4th, 7th and 10th; trikonas the 1st, 5th and 9th; dusthanas the 6th, 8th and 12th.</li>
              <li>Benefics: Jupiter, Venus, the waxing Moon, and Mercury unless it shares a sign with a malefic. Malefics: the Sun, Mars, Saturn, the waning Moon, Rahu and Ketu.</li>
              <li>Aspects are Parashari: every planet aspects the 7th; Mars also the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th. Rahu and Ketu are not given aspects. Jaimini rules use sign aspects.</li>
              <li>Nabhasa yogas count only the seven planets, and a pattern needs every house in its span occupied.</li>
              <li>A planet is strong when its Shadbala meets the required amount; without Shadbala, when it is dignified or in a kendra or trikona and neither debilitated nor combust.</li>
              <li>Varahamihira: Brihat Jataka gives the royal combinations, the two-planet yogas and his versions of the Nabhasa, Moon and ascetic yogas. Brihat Samhita is mostly about mundane omens; its one birth-chart yoga chapter (ch. 69) is the Pancha Mahapurusha, and its rule for the weaker, &quot;mixed&quot; type is applied to those cards. Brihat Jataka ch. 22 (karakas and happiness), ch. 23 (challenging yogas, worded gently) and, for a woman&apos;s chart, ch. 24 are included; verses that judge conduct are left out.</li>
              <li>Results are paraphrased from the texts. Where the texts differ, the most widely followed form is used and the other is shown as a variant.</li>
            </ul>
          </details>
          {counts.cancelled > 0 && (
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.88rem', color: 'var(--foreground)', cursor: 'pointer' }}>
              <input type="checkbox" checked={showCancelled} onChange={e => setShowCancelled(e.target.checked)} />
              Show cancelled yogas
            </label>
          )}
        </div>
      )}

      {groups.map(g => (
        <div key={g.cat} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: '0.35rem' }}>
            <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--primary)' }}>{CATEGORY_INFO[g.cat].title}</h4>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{g.cards.length} · {CATEGORY_INFO[g.cat].blurb}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 420px), 1fr))', gap: '0.9rem' }}>
            {g.cards.map(c => <YogaCard key={c.id} card={c} />)}
          </div>
        </div>
      ))}
    </section>
  );
}

const GROUP_ORDER = ['moon', 'signs', 'aspects', 'houses', 'vargas'] as const;
const GROUP_INFO: Record<Reading['group'], { title: string; blurb: string }> = {
  moon: { title: 'The Moon\u2019s nakshatra and sign', blurb: 'ch. 16-17' },
  signs: { title: 'Planets in signs', blurb: 'ch. 18' },
  aspects: { title: 'Aspects on the Moon (and the Sun\u2019s navamsa)', blurb: 'ch. 19' },
  houses: { title: 'Planets in houses', blurb: 'ch. 20' },
  vargas: { title: 'Vargas', blurb: 'ch. 21: dignity counts, hora, drekkana, navamsa, trimsamsa' },
};

/** Brihat Jataka ch. 16-21: what each placement in this chart means, apart from the yogas. */
function BjReadings({ readings }: { readings: Reading[] }) {
  if (!readings.length) return null;
  return (
    <section className="glass-card" style={cardStyle}>
      <div>
        <h3 style={titleStyle}>Brihat Jataka readings</h3>
        <p style={{ ...body, marginTop: '0.75rem' }}>
          <strong>{readings.length}</strong> readings from Varahamihira&apos;s Brihat Jataka, ch. 16-21, for the placements in this chart. These describe each
          placement on its own; the text says to weigh them by the planet&apos;s strength, shown under each one. &quot;Ruler&apos;s rank&quot; stands for the text&apos;s &quot;king&quot;: high rank and authority.
          Wording is paraphrased and softened.
        </p>
      </div>
      {GROUP_ORDER.map(g => {
        const rows = readings.filter(r => r.group === g);
        if (!rows.length) return null;
        return (
          <div key={g} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: '0.35rem' }}>
              <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--primary)' }}>{GROUP_INFO[g].title}</h4>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{rows.length} · {GROUP_INFO[g].blurb}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 360px), 1fr))', gap: '0.7rem' }}>
              {rows.map(r => {
                const url = sourceUrl('BJ', r.ref);
                return (
                  <article key={r.id} style={{ border: '1px solid var(--border)', borderRadius: '10px', padding: '0.8rem 0.95rem', background: 'rgba(var(--tint-rgb), 0.35)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <header style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <h5 style={{ margin: 0, fontSize: '0.98rem', color: 'var(--foreground)', fontWeight: 700 }}>{r.title}</h5>
                      <span style={{ marginLeft: 'auto', fontSize: '0.8rem', fontStyle: 'italic', color: 'var(--text-muted)' }}>
                        {url
                          ? <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text-muted)', textDecoration: 'underline' }}>BJ {r.ref}</a>
                          : <>BJ {r.ref}</>}
                      </span>
                    </header>
                    <p style={{ ...body, fontSize: '0.92rem' }}>{r.text}</p>
                    {r.note && <p style={{ ...body, fontSize: '0.84rem', color: 'var(--text-muted)' }}>{r.note}</p>}
                  </article>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
