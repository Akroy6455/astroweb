'use client';
import React, { useState } from 'react';
import type { BhavaBalaResult, HouseBhavaBala } from '@/lib/bhavabala';

const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'];
const PLANET_SHORT: Record<string, string> = { Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa' };
const PERIOD_LABEL = { day: 'day', night: 'night', twilight: 'twilight' } as const;

const fmtDeg = (l: number) => {
  const sign = Math.floor(l / 30);
  const d = l - sign * 30;
  const deg = Math.floor(d);
  const min = Math.floor((d - deg) * 60);
  return `${deg}° ${SIGNS[sign]} ${String(min).padStart(2, '0')}'`;
};
const fmt = (v: number) => v.toFixed(2);
const signed = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);

const th: React.CSSProperties = { padding: '0.4rem 0.5rem', textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap', background: 'var(--thead-bg)', color: 'var(--thead-fg)' };
const td: React.CSSProperties = { padding: '0.35rem 0.5rem', textAlign: 'right', borderTop: '1px solid var(--border)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };

/** `sav` is the Sarvashtakavarga by sign (Aries = 0), shown for the sign of each bhava madhya. */
export default function BhavaBalaTable({ data, sav }: { data?: BhavaBalaResult | null; sav?: number[] | null }) {
  const [withBphs, setWithBphs] = useState(true);
  const [order, setOrder] = useState<'rank' | 'house'>('rank');
  if (!data?.houses?.length) return null;

  const totalOf = (h: HouseBhavaBala) => (withBphs ? h.total : h.ramanTotal);
  const rankOf = (h: HouseBhavaBala) => (withBphs ? h.rank : h.ramanRank);
  const rows = [...data.houses].sort((a, b) => (order === 'rank' ? rankOf(a) - rankOf(b) : a.house - b.house));
  const max = Math.max(...data.houses.map(totalOf), 1);

  return (
    <section style={{ marginTop: '1.5rem', border: '1px solid var(--border)', background: 'var(--card-bg)', padding: '0.75rem', borderRadius: 6 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
        <h3 style={{ margin: 0, color: 'var(--primary)', fontSize: '1.1rem' }}>Bhava Bala (house strength)</h3>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={withBphs} onChange={e => setWithBphs(e.target.checked)} />
            Include BPHS occupation and day/night parts
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            Order
            <select value={order} onChange={e => setOrder(e.target.value as 'rank' | 'house')} style={{ background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', borderRadius: 4 }}>
              <option value="rank">Strongest first</option>
              <option value="house">By house</option>
            </select>
          </label>
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', color: 'var(--foreground)' }}>
          <thead>
            <tr>
              <th style={{ ...th, textAlign: 'center' }}>Rank</th>
              <th style={{ ...th, textAlign: 'left' }}>House</th>
              <th style={{ ...th, textAlign: 'left' }}>Bhava madhya</th>
              <th style={{ ...th, textAlign: 'left' }}>Sign type</th>
              <th style={{ ...th, textAlign: 'left' }}>Lord</th>
              <th style={th} title="1. Bhavadhipati bala: the lord's Shadbala">Lord&apos;s strength</th>
              <th style={th} title="2. Bhava digbala, by the sign type of the bhava madhya">Digbala</th>
              <th style={th} title="3. Bhava drishti bala: aspects on the bhava madhya">Drishti</th>
              {withBphs && <th style={th} title="BPHS: +60 per Jupiter/Mercury in the bhava, −60 per Sun/Mars/Saturn">Occupants</th>}
              {withBphs && <th style={th} title={`BPHS: +15 when the sign rises the way that suits a ${PERIOD_LABEL[data.period]} birth`}>Day/night</th>}
              <th style={th}>Total (virupas)</th>
              <th style={th}>Rupas</th>
              {sav?.length === 12 && <th style={th} title="Sarvashtakavarga bindus of the madhya's sign. Phaladeepika 23.20: transits over a sign with more than 28 give good results, fewer give trouble">SAV</th>}
              <th style={{ ...th, textAlign: 'left', minWidth: 110 }} aria-label="Relative strength"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(h => {
              const total = totalOf(h);
              const drishtiDetail = Object.entries(h.drishtiByPlanet)
                .filter(([, v]) => v !== 0)
                .map(([p, v]) => `${p} ${signed(v!)}`).join(', ');
              return (
                <tr key={h.house}>
                  <td style={{ ...td, textAlign: 'center', fontWeight: 700, color: 'var(--primary)' }}>{rankOf(h)}</td>
                  <td style={{ ...td, textAlign: 'left' }}>{h.house}</td>
                  <td style={{ ...td, textAlign: 'left' }}>{fmtDeg(h.madhya)}</td>
                  <td style={{ ...td, textAlign: 'left', color: 'var(--text-muted)' }}>{h.signType}</td>
                  <td style={{ ...td, textAlign: 'left' }}>{h.lord}</td>
                  <td style={td}>{fmt(h.lordBala)}</td>
                  <td style={td}>{h.digBala}</td>
                  <td style={td} title={drishtiDetail || 'No aspects'}>{signed(h.drishtiBala)}</td>
                  {withBphs && (
                    <td style={td} title={h.occupants.length ? h.occupants.join(', ') : 'No planets'}>
                      {signed(h.occupationBala)}
                      {h.occupants.length > 0 && <span style={{ color: 'var(--text-muted)', marginLeft: 4 }}>({h.occupants.map(o => PLANET_SHORT[o] ?? o).join(' ')})</span>}
                    </td>
                  )}
                  {withBphs && <td style={td}>{h.dayNightBala ? '+15' : '0'}</td>}
                  <td style={{ ...td, fontWeight: 600 }}>{fmt(total)}</td>
                  <td style={{ ...td, fontWeight: 600 }}>{fmt(total / 60)}</td>
                  {sav?.length === 12 && (
                    <td style={{ ...td, fontWeight: 600, color: sav[h.signIndex] > 28 ? 'var(--primary)' : sav[h.signIndex] < 28 ? 'var(--text-muted)' : 'var(--foreground)' }}>{sav[h.signIndex]}</td>
                  )}
                  <td style={{ ...td, textAlign: 'left' }}>
                    <div style={{ height: 8, background: 'var(--viz-grid)', borderRadius: 4 }}>
                      <div style={{ height: 8, width: `${Math.max(0, total / max) * 100}%`, background: 'var(--viz-1)', borderRadius: 4 }} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.6, marginTop: '0.75rem' }}>
        <p style={{ margin: '0 0 0.4rem' }}>
          <strong>How it is worked out.</strong> Each house is measured at its bhava madhya (mid-point). The 1st is the Ascendant and the 10th the MC, and each quadrant between them is split into three equal parts (Sripati&apos;s method).
          {' '}<em>Lord&apos;s strength</em> is the Shadbala of the planet that rules the madhya&apos;s sign.
          {' '}<em>Digbala</em> depends on the madhya&apos;s sign type. Human signs are strongest in the 1st, watery signs in the 4th, quadrupeds in the 10th and Scorpio in the 7th. It is 60 there and 10 less for each house further away.
          {' '}<em>Drishti</em> adds the aspects on the madhya. Jupiter&apos;s and Mercury&apos;s count in full; the others count a quarter, plus from benefics and minus from malefics. Hover a value to see each planet&apos;s share.
        </p>
        {withBphs && (
          <p style={{ margin: '0 0 0.4rem' }}>
            BPHS adds two more parts. A house gets +60 for each of Jupiter and Mercury in it and −60 for each of the Sun, Mars and Saturn. It also gets +15 when its sign suits the time of birth: head-rising signs (Ge, Le, Vi, Li, Sc, Aq) by day, back-rising signs (Ar, Ta, Cn, Sg, Cp) by night, and Pisces at twilight.
            {' '}This birth counts as <strong>{PERIOD_LABEL[data.period]}</strong>. Twilight is taken as 24 minutes either side of sunrise and sunset, because BPHS does not define it.
            {' '}Untick the box to see Raman&apos;s three-part total.
          </p>
        )}
        {sav?.length === 12 && (
          <p style={{ margin: '0 0 0.4rem' }}>
            <em>SAV</em> is the Sarvashtakavarga of the madhya&apos;s sign: the bindus of the seven planets&apos; Ashtakavargas added up (337 in all, 28 on average). It is not part of Bhava Bala.
            {' '}Phaladeepika 23.20 says transits over a sign with more than 28 give good results and fewer give trouble in proportion; the house activation chart scales transits by it.
            {' '}The 30+ / 25-29 / under 25 bands often quoted are later practice (B.V. Raman), not the text.
          </p>
        )}
        <p style={{ margin: 0 }}>
          <strong>Sources:</strong> B.V. Raman, <em>Graha and Bhava Balas</em>, ch. IX and Example 59 (this site matches his worked example within 0.07 virupas in 10 of 12 houses; the other two are slips in the book&apos;s own sums). BPHS (tr. R. Santhanam), ch. 27, for the occupation and day/night parts.
          {' '}The two texts differ in places, and Raman is followed here. BPHS measures digbala in degrees (arc ÷ 3) rather than whole houses, and it groups Cancer with Scorpio.
        </p>
      </div>
    </section>
  );
}
