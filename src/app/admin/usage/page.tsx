'use client';

// Admin > Usage: requests from AI assistants (MCP connector, REST API, report pages), website
// calculations, visitors and signed-in people, per day. Counters are written by the server
// (src/lib/usage.ts) into stats/usage_YYYY-MM-DD; visitors come from stats/visitors_YYYY-MM-DD.

import { useEffect, useMemo, useState } from 'react';
import { collection, documentId, getDocs, query, where } from 'firebase/firestore';
import { Activity, Bot, Globe, LogIn, MousePointerClick, UserPlus, Users } from 'lucide-react';
import { DateTime } from 'luxon';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '@/lib/firebaseClient';
import { CHANNELS, SOURCES, USAGE_ZONE, usageDay, type UsageDoc } from '@/lib/usageStats';
import styles from '../admin.module.css';

// Categorical slots in fixed order, as CSS variables (globals.css --viz-1..8) so each theme gets its
// own validated steps. Four light-theme slots sit below 3:1 on the light surface, so every chart has
// a legend, a hover tooltip and the daily table.
const SERIES = Array.from({ length: 8 }, (_, i) => `var(--viz-${i + 1})`);
const SURFACE = 'var(--background)';
const GRID = 'var(--viz-grid)';
const AXIS = { fontSize: 12, fill: 'var(--text-muted)' };

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];

type Day = {
  day: string;
  label: string;
  usage: UsageDoc;
  visitors: number;
  newAccounts: number;
};

type Series = { key: string; label: string; color: string };

const CHANNEL_SERIES: Series[] = CHANNELS.map((c, i) => ({ key: c.key, label: c.label, color: SERIES[i] }));
const SOURCE_SERIES: Series[] = SOURCES.map((s, i) => ({ key: s.key, label: s.label, color: SERIES[i] }));
const PEOPLE_SERIES: Series[] = [
  { key: 'active', label: 'Signed-in people', color: SERIES[0] },
  { key: 'signIns', label: 'Sign-ins', color: SERIES[1] },
  { key: 'newAccounts', label: 'New accounts', color: SERIES[2] },
];
const VISITOR_SERIES: Series[] = [{ key: 'visitors', label: 'Visitors', color: SERIES[0] }];

const fmt = (n: number) => n.toLocaleString('en-IN');
const sumMap = (m: Record<string, number> | undefined) => Object.values(m ?? {}).reduce((a, b) => a + (b || 0), 0);

function addMaps(into: Record<string, number>, m: Record<string, number> | undefined) {
  for (const [k, v] of Object.entries(m ?? {})) into[k] = (into[k] ?? 0) + (v || 0);
}

function Legend({ series }: { series: Series[] }) {
  return (
    <div className={styles.legend} aria-hidden="true">
      {series.map((s) => (
        <span key={s.key}><i className={styles.swatch} style={{ background: s.color }} />{s.label}</span>
      ))}
    </div>
  );
}

type TipBase = { active?: boolean; label?: string | number; payload?: readonly { dataKey?: unknown; value?: unknown }[] };
type TipProps = TipBase & { series: Series[]; showTotal?: boolean };

function ChartTooltip({ active, label, payload, series, showTotal }: TipProps) {
  if (!active || !payload?.length) return null;
  const values = new Map(payload.map((p) => [String(p.dataKey), Number(p.value) || 0]));
  const total = series.reduce((a, s) => a + (values.get(s.key) ?? 0), 0);
  return (
    <div className={styles.tooltip}>
      <div className={styles.tooltipTitle}>{label}</div>
      {[...series].reverse().map((s) => (
        <div key={s.key} className={styles.tooltipRow}>
          <span><i className={styles.swatch} style={{ background: s.color }} />{s.label}</span>
          <span>{fmt(values.get(s.key) ?? 0)}</span>
        </div>
      ))}
      {showTotal && (
        <div className={styles.tooltipRow} style={{ marginTop: 4, fontWeight: 700 }}>
          <span>Total</span><span>{fmt(total)}</span>
        </div>
      )}
    </div>
  );
}

function StackedBars({ data, series }: { data: Record<string, number | string>[]; series: Series[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barCategoryGap="18%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={16} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={44} />
        <Tooltip cursor={{ fill: 'var(--viz-grid)' }} content={(p) => <ChartTooltip {...(p as TipBase)} series={series} showTotal />} />
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} stackId="a" fill={s.color} stroke={SURFACE} strokeWidth={1}
            radius={i === series.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

function Lines({ data, series }: { data: Record<string, number | string>[]; series: Series[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={16} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={44} />
        <Tooltip cursor={{ stroke: 'var(--text-muted)' }} content={(p) => <ChartTooltip {...(p as TipBase)} series={series} />} />
        {series.map((s) => (
          <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} type="linear"
            dot={data.length <= 31 ? { r: 3, strokeWidth: 2, stroke: SURFACE, fill: s.color } : false}
            activeDot={{ r: 5, strokeWidth: 2, stroke: SURFACE }} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

function TopTable({ title, rows, unit }: { title: string; rows: [string, number][]; unit: string }) {
  return (
    <section className={styles.card} aria-label={title}>
      <div className={styles.cardHeader}><h2 className={styles.cardTitle}>{title}</h2></div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr><th>Name</th><th className={styles.num}>{unit}</th></tr></thead>
          <tbody>
            {rows.map(([name, n]) => (
              <tr key={name}><td>{name}</td><td className={styles.num}>{fmt(n)}</td></tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={2} className={styles.empty}>Nothing yet in this range.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function UsagePage() {
  const [range, setRange] = useState<Range>(30);
  const [days, setDays] = useState<Day[] | null>(null);
  const [error, setError] = useState('');
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setError('');
      const today = DateTime.now().setZone(USAGE_ZONE).startOf('day');
      const first = today.minus({ days: range - 1 });
      const keys = Array.from({ length: range }, (_, i) => first.plus({ days: i }).toFormat('yyyy-MM-dd'));
      const from = keys[0];
      const to = keys[keys.length - 1];
      const byId = (prefix: string) =>
        getDocs(query(collection(db, 'stats'), where(documentId(), '>=', `${prefix}${from}`), where(documentId(), '<=', `${prefix}${to}`)));
      try {
        const [usageSnap, visitorSnap, usersSnap] = await Promise.all([byId('usage_'), byId('visitors_'), getDocs(collection(db, 'users'))]);
        const usage = new Map(usageSnap.docs.map((d) => [d.id.slice('usage_'.length), d.data() as UsageDoc]));
        const visitors = new Map(visitorSnap.docs.map((d) => [d.id.slice('visitors_'.length), Number(d.data().count) || 0]));
        const accounts = new Map<string, number>();
        for (const u of usersSnap.docs) {
          const created = u.data().createdAt;
          if (typeof created !== 'string') continue;
          const day = usageDay(new Date(created));
          accounts.set(day, (accounts.get(day) ?? 0) + 1);
        }
        if (cancelled) return;
        setDays(keys.map((day) => ({
          day,
          label: DateTime.fromISO(day).toFormat('d MMM'),
          usage: usage.get(day) ?? {},
          visitors: visitors.get(day) ?? 0,
          newAccounts: accounts.get(day) ?? 0,
        })));
      } catch (err) {
        console.error('Error loading usage:', err);
        if (!cancelled) setError('Could not load the usage data. Try reloading the page.');
      }
    };
    load();
    return () => { cancelled = true; };
  }, [range]);

  const view = useMemo(() => {
    if (!days) return null;
    const channelRows = days.map((d) => ({ label: d.label, ...Object.fromEntries(CHANNELS.map((c) => [c.key, d.usage.channel?.[c.key] ?? 0])) }));
    const sourceRows = days.map((d) => ({ label: d.label, ...Object.fromEntries(SOURCES.map((s) => [s.key, d.usage.source?.[s.key] ?? 0])) }));
    const peopleRows = days.map((d) => ({ label: d.label, active: d.usage.humans?.active ?? 0, signIns: d.usage.humans?.signIns ?? 0, newAccounts: d.newAccounts }));
    const visitorRows = days.map((d) => ({ label: d.label, visitors: d.visitors }));
    const tools: Record<string, number> = {};
    const clients: Record<string, number> = {};
    const agents: Record<string, number> = {};
    let ai = 0, web = 0, visitors = 0, active = 0, signIns = 0, newAccounts = 0;
    for (const d of days) {
      addMaps(tools, d.usage.tool);
      addMaps(clients, d.usage.mcpClient);
      addMaps(agents, d.usage.agent);
      web += d.usage.channel?.web ?? 0;
      ai += sumMap(d.usage.channel) - (d.usage.channel?.web ?? 0);
      visitors += d.visitors;
      active += d.usage.humans?.active ?? 0;
      signIns += d.usage.humans?.signIns ?? 0;
      newAccounts += d.newAccounts;
    }
    const top = (m: Record<string, number>, n = 15) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
    const firstCounted = days.find((d) => d.usage.date)?.day;
    return { channelRows, sourceRows, peopleRows, visitorRows, tools: top(tools), clients: top(clients), agents: top(agents), total: ai + web, ai, web, visitors, active, signIns, newAccounts, firstCounted };
  }, [days]);

  const tiles = view ? [
    { label: 'All requests', value: view.total, icon: Activity },
    { label: 'AI requests', value: view.ai, icon: Bot },
    { label: 'Website calculations', value: view.web, icon: MousePointerClick },
    { label: 'Visitors', value: view.visitors, icon: Globe },
    { label: 'Signed-in people (daily, summed)', value: view.active, icon: Users },
    { label: 'Sign-ins', value: view.signIns, icon: LogIn },
    { label: 'New accounts', value: view.newAccounts, icon: UserPlus },
  ] : [];

  return (
    <>
      <div className={styles.usageToolbar}>
        <p className={styles.muted} style={{ margin: 0 }}>
          Days in India time. {view?.firstCounted ? `Request counting has data from ${DateTime.fromISO(view.firstCounted).toFormat('d MMM yyyy')}.` : 'Request counts start with the first request after this release.'}
        </p>
        <div className={styles.segmented} role="group" aria-label="Date range">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>Last {r} days</button>
          ))}
        </div>
      </div>

      {error && <p className={`${styles.message} ${styles.messageError}`} role="alert">{error}</p>}
      {!view && !error && <div className={styles.centered}>Loading usage…</div>}

      {view && (
        <>
          <div className={styles.stats}>
            {tiles.map(({ label, value, icon: Icon }) => (
              <div key={label} className={styles.stat}>
                <div className={styles.statLabel}>{label}</div>
                <div className={styles.statValue}>{fmt(value)}</div>
                <Icon size={36} className={styles.statIcon} aria-hidden="true" />
              </div>
            ))}
          </div>

          <div className={styles.chartGrid}>
            <section className={styles.card} aria-labelledby="by-channel">
              <div className={styles.cardHeader}><h2 id="by-channel" className={styles.cardTitle}>Requests per day, by channel</h2></div>
              <div className={styles.chartPanel}><StackedBars data={view.channelRows} series={CHANNEL_SERIES} /></div>
              <Legend series={CHANNEL_SERIES} />
              <p className={styles.chartNote}>MCP counts tool calls. Report pages are /report and /report.txt with birth details; repeats of the same address within an hour are served from the CDN cache and aren&apos;t counted. Website counts charts, Tara Nirnay, muhurta, transit and auspicious-time calculations.</p>
            </section>

            <section className={styles.card} aria-labelledby="by-source">
              <div className={styles.cardHeader}><h2 id="by-source" className={styles.cardTitle}>AI requests per day, by who sent them</h2></div>
              <div className={styles.chartPanel}><StackedBars data={view.sourceRows} series={SOURCE_SERIES} /></div>
              <Legend series={SOURCE_SERIES} />
              <p className={styles.chartNote}>Read from each request&apos;s user agent (and the MCP client name). Assistants that fetch pages like a browser show up under Browsers and unknown; the User agents table below shows the raw names.</p>
            </section>

            <section className={styles.card} aria-labelledby="people">
              <div className={styles.cardHeader}><h2 id="people" className={styles.cardTitle}>Signed-in people per day</h2></div>
              <div className={styles.chartPanel}><Lines data={view.peopleRows} series={PEOPLE_SERIES} /></div>
              <Legend series={PEOPLE_SERIES} />
              <p className={styles.chartNote}>Signed-in people: each account counted once a day. Sign-ins: each time someone signs in with Google. New accounts: from each account&apos;s creation date.</p>
            </section>

            <section className={styles.card} aria-labelledby="visitors">
              <div className={styles.cardHeader}><h2 id="visitors" className={styles.cardTitle}>Visitors per day</h2></div>
              <div className={styles.chartPanel}><Lines data={view.visitorRows} series={VISITOR_SERIES} /></div>
              <p className={styles.chartNote}>Browser sessions on the site, counted once per session (from before this page existed).</p>
            </section>
          </div>

          <div className={styles.splitTables}>
            <TopTable title="Tools and features" rows={view.tools} unit="Calls" />
            <TopTable title="MCP clients that connected" rows={view.clients} unit="Connections" />
            <TopTable title="User agents" rows={view.agents} unit="Requests" />
          </div>

          <section className={styles.card} aria-labelledby="daily-table">
            <div className={styles.cardHeader}>
              <h2 id="daily-table" className={styles.cardTitle}>Daily figures</h2>
              <button type="button" className={styles.btn} onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
                {showTable ? 'Hide table' : 'Show table'}
              </button>
            </div>
            {showTable && (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Day</th>
                      {CHANNELS.map((c) => <th key={c.key} className={styles.num}>{c.label}</th>)}
                      {SOURCES.map((s) => <th key={s.key} className={styles.num}>{s.label}</th>)}
                      <th className={styles.num}>Visitors</th>
                      <th className={styles.num}>Signed-in people</th>
                      <th className={styles.num}>Sign-ins</th>
                      <th className={styles.num}>New accounts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...days!].reverse().map((d) => (
                      <tr key={d.day}>
                        <td>{DateTime.fromISO(d.day).toFormat('d MMM yyyy')}</td>
                        {CHANNELS.map((c) => <td key={c.key} className={styles.num}>{fmt(d.usage.channel?.[c.key] ?? 0)}</td>)}
                        {SOURCES.map((s) => <td key={s.key} className={styles.num}>{fmt(d.usage.source?.[s.key] ?? 0)}</td>)}
                        <td className={styles.num}>{fmt(d.visitors)}</td>
                        <td className={styles.num}>{fmt(d.usage.humans?.active ?? 0)}</td>
                        <td className={styles.num}>{fmt(d.usage.humans?.signIns ?? 0)}</td>
                        <td className={styles.num}>{fmt(d.newAccounts)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
