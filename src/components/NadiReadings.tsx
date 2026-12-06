'use client';

// Nadi readings on the Yog (Results) tab: worked out only when asked for.
import React from 'react';
import type { NadiChartInput, NadiReadings as Result } from '@/lib/nadi';

const card: React.CSSProperties = { padding: '1.5rem', background: 'var(--card-bg)', display: 'flex', flexDirection: 'column', gap: '1.25rem' };
const title: React.CSSProperties = { fontSize: '1.3rem', margin: 0, color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' };
const h4: React.CSSProperties = { margin: 0, fontSize: '1.1rem', color: 'var(--primary)' };
const body: React.CSSProperties = { fontSize: '0.95rem', lineHeight: 1.6, color: 'var(--foreground)', margin: 0 };
const muted: React.CSSProperties = { fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5, margin: 0 };
const tile: React.CSSProperties = { border: '1px solid var(--border)', borderRadius: '10px', padding: '0.8rem 0.95rem', background: 'rgba(var(--tint-rgb), 0.35)', display: 'flex', flexDirection: 'column', gap: '0.4rem' };
const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: '0.7rem' };
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];

export default function NadiReadings({ data }: { data: NadiChartInput }) {
  const [done, setDone] = React.useState<{ data: NadiChartInput; r: Result; urls: { bs: string; bnn: string; dk: string } } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [female, setFemale] = React.useState(false);

  const generate = async (asFemale = female) => {
    setBusy(true);
    setError(null);
    try {
      const { nadiReadings, BHRIGU_SUTRAS_SOURCE, BNN_SOURCE, DEVA_KERALAM_SOURCE } = await import('@/lib/nadi');
      setDone({ data, r: nadiReadings(data, asFemale ? 'female' : 'male'), urls: { bs: BHRIGU_SUTRAS_SOURCE.url, bnn: BNN_SOURCE.url, dk: DEVA_KERALAM_SOURCE.url } });
    } catch {
      setError('The Nadi readings could not be worked out for this chart. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const toggle = (
    <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.88rem', color: 'var(--foreground)', cursor: 'pointer' }}>
      <input type="checkbox" checked={female} onChange={e => { setFemale(e.target.checked); if (done) void generate(e.target.checked); }} />
      Woman&apos;s chart (Venus stands for her, Mars for the husband)
    </label>
  );

  if (!done || done.data !== data) {
    return (
      <section className="glass-card" style={card}>
        <div>
          <h3 style={title}>Nadi readings</h3>
          <p style={{ ...body, marginTop: '0.75rem' }}>
            The Bhrigu Sutras&apos; result for each planet&apos;s house, with the variations this chart meets, and the Bhrigu Nandi Nadi way of reading a chart:
            each karaka with the planets beside and opposite it, and the ages at which transiting Jupiter reaches each natal planet. Then the verses of Deva Keralam (Chandra Kala Nadi) that this chart meets.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <button type="button" className="submit-btn" onClick={() => generate()} disabled={busy} style={{ width: 'auto', padding: '0.7rem 1.5rem', margin: 0 }}>
            {busy ? 'Reading…' : 'Show Nadi readings'}
          </button>
          {toggle}
          {error && <span role="alert" style={{ fontSize: '0.9rem', color: 'var(--c-red)' }}>{error}</span>}
        </div>
      </section>
    );
  }

  const { r, urls } = done;
  return (
    <section className="glass-card" style={card}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.75rem' }}>
        <h3 style={{ ...title, flex: '1 1 auto' }}>Nadi readings</h3>
        {toggle}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: '0.35rem' }}>
          <h4 style={h4}>Bhrigu Sutras: planets in houses</h4>
          <span style={muted}>{r.sutras.length} readings · <a href={urls.bs} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text-muted)', textDecoration: 'underline' }}>source</a></span>
        </div>
        <div style={grid}>
          {r.sutras.map(s => (
            <article key={s.id} style={tile}>
              <header style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h5 style={{ margin: 0, fontSize: '0.98rem', color: 'var(--foreground)', fontWeight: 700 }}>{s.planet} in the {ORD[s.house]} ({s.sign})</h5>
                <span style={{ marginLeft: 'auto', fontSize: '0.8rem', fontStyle: 'italic', color: 'var(--text-muted)' }}>{s.ref === '—' ? 'Bhrigu Sutras' : `Sutras ${s.ref}`}</span>
              </header>
              <p style={{ ...body, fontSize: '0.92rem' }}>{s.text}</p>
              {s.applies.map((a, i) => <p key={i} style={{ ...body, fontSize: '0.88rem', color: 'var(--primary)' }}>{a}</p>)}
            </article>
          ))}
        </div>
        <p style={muted}>
          Each reading is the placement on its own; the coloured lines are the sutras&apos; variations that this chart meets (dignity, company, aspect, the house lord&apos;s strength).
          Rahu and Ketu share one set of sutras. Wording is paraphrased and softened, and the text&apos;s years of life are its own.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: '0.35rem' }}>
          <h4 style={h4}>Bhrigu Nandi Nadi: the karakas</h4>
          <span style={muted}>R.G. Rao&apos;s method · <a href={urls.bnn} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text-muted)', textDecoration: 'underline' }}>source</a></span>
        </div>
        <div style={grid}>
          {r.karakas.map(k => (
            <article key={k.karaka} style={tile}>
              <h5 style={{ margin: 0, fontSize: '0.98rem', color: 'var(--foreground)', fontWeight: 700 }}>{k.karaka}: {k.role}</h5>
              <p style={{ ...body, fontSize: '0.92rem' }}>{k.text}</p>
            </article>
          ))}
        </div>
        <p style={muted}>
          The book&apos;s rule: take the karaka of the matter, then read the planets in its sign, in the signs next to it (the one before stands for what came earlier, the one after for what comes next) and opposite it.
          This is a later teacher&apos;s method (R.G. Rao, 20th century), not a verse of the Nadi itself.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: '0.35rem' }}>
          <h4 style={h4}>Deva Keralam (Chandra Kala Nadi)</h4>
          <span style={muted}>{r.devaKeralam.rules.length} verses met · <a href={urls.dk} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text-muted)', textDecoration: 'underline' }}>source</a></span>
        </div>
        {r.devaKeralam.rules.length > 0 ? (
          <div style={grid}>
            {r.devaKeralam.rules.map((d, i) => (
              <article key={`${d.vol}-${d.ref}-${i}`} style={tile}>
                <header style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h5 style={{ margin: 0, fontSize: '0.98rem', color: 'var(--foreground)', fontWeight: 700 }}>{d.title}</h5>
                  <span style={{ marginLeft: 'auto', fontSize: '0.8rem', fontStyle: 'italic', color: 'var(--text-muted)' }}>vol. {d.vol}, v. {d.ref}</span>
                </header>
                <p style={{ ...body, fontSize: '0.92rem' }}>{d.text}</p>
                {d.applies.map((a, j) => <p key={j} style={{ ...body, fontSize: '0.88rem', color: 'var(--primary)' }}>{a}</p>)}
              </article>
            ))}
          </div>
        ) : <p style={muted}>None of the encoded standalone verses is formed in this chart.</p>}

        <h5 style={{ margin: '0.4rem 0 0', fontSize: '0.98rem', color: 'var(--foreground)' }}>Points made by adding the house lords&apos; longitudes</h5>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', color: 'var(--foreground)' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '0.4rem' }}>Lords added</th>
                <th style={{ padding: '0.4rem' }}>Point</th>
                <th style={{ padding: '0.4rem' }}>When</th>
                <th style={{ padding: '0.4rem' }}>Brings</th>
                <th style={{ padding: '0.4rem' }}>Verse</th>
              </tr>
            </thead>
            <tbody>
              {r.devaKeralam.points.map(pt => (
                <tr key={`${pt.vol}-${pt.ref}`} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.4rem' }}>{pt.lords}</td>
                  <td style={{ padding: '0.4rem', fontWeight: 600, whiteSpace: 'nowrap' }}>{pt.position}</td>
                  <td style={{ padding: '0.4rem' }}>{pt.planets.join(' or ')} transits it{pt.trines ? ' or a trine to it' : ''}</td>
                  <td style={{ padding: '0.4rem' }}>{pt.text}</td>
                  <td style={{ padding: '0.4rem', color: 'var(--text-muted)' }}>vol. {pt.vol}, {pt.ref}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {r.devaKeralam.dashas.length > 0 && (
          <>
            <h5 style={{ margin: '0.4rem 0 0', fontSize: '0.98rem', color: 'var(--foreground)' }}>Dashas that begin with their lord in its natal sign (vol. 3, v. 2512)</h5>
            <p style={{ ...body, fontSize: '0.9rem' }}>
              {r.devaKeralam.dashas.filter(d => d.good).length
                ? r.devaKeralam.dashas.filter(d => d.good).map(d => `${d.planet} (from ${d.start.slice(0, 4)})`).join(', ')
                : 'None of the mahadashas after birth begins this way.'}
            </p>
            <p style={muted}>The verse: a dasha whose lord, when it begins, transits the sign it held at birth turns out well. Checked for each mahadasha after birth.</p>
          </>
        )}
        <p style={muted}>
          Most of Deva Keralam reads particular charts by Lagna and nadiamsa (1/150 of a sign, about a minute of birth time); those verses are not used here.
          Volume 3 is read from its text online; volumes 1 and 2 were re-read (OCR) from the scans. From all three only the verses that stand on their own are encoded, and each volume numbers its verses separately. Wording is paraphrased and softened; verses that predict death are left out.
        </p>
      </div>

      {r.jupiter.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.35rem' }}>
            <h4 style={h4}>Bhrigu Nandi Nadi: Jupiter&apos;s contacts</h4>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem', color: 'var(--foreground)' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
                  <th style={{ padding: '0.4rem' }}>Natal planet</th>
                  <th style={{ padding: '0.4rem' }}>Stands for</th>
                  <th style={{ padding: '0.4rem' }}>Sign</th>
                  <th style={{ padding: '0.4rem' }}>Ages when Jupiter reaches it</th>
                </tr>
              </thead>
              <tbody>
                {r.jupiter.map(j => (
                  <tr key={j.planet} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '0.4rem', fontWeight: 600 }}>{j.planet}</td>
                    <td style={{ padding: '0.4rem', color: 'var(--text-muted)' }}>{j.role}</td>
                    <td style={{ padding: '0.4rem' }}>{j.sign}</td>
                    <td style={{ padding: '0.4rem' }}>{j.ages.join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={muted}>
            In the book&apos;s worked chart the native&apos;s life is read from Jupiter&apos;s 12-year rounds: as transiting Jupiter enters the sign of a natal planet, that planet&apos;s matters come up
            (marriage talks as it reaches Venus, a rise as it returns to its own place). Ages are completed years at Jupiter&apos;s first entry into the sign each round.
          </p>
        </div>
      )}
    </section>
  );
}
