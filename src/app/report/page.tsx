// /report?date=YYYY-MM-DD&time=HH:MM&place=City: Tara Nirnay results as
// server-rendered HTML text and tables, readable by AI chat apps and other
// fetchers that don't run JavaScript. The data comes from src/lib/report.ts.
// Personal birth data, so reports are noindex; the usage page (no birth
// details) can be indexed so AI search can find the URL format.

import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  AI_RULES, REPORT_EXAMPLE, REPORT_EXAMPLE_TEXT, REPORT_TEMPLATE, REPORT_TEXT_TEMPLATE,
  buildReport, readParams, reportUrl, type Table,
} from '@/lib/report';
import { clientIp, rateLimited } from '@/lib/rateLimit';
import { recordUsage } from '@/lib/usage';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const toSearch = (sp: Record<string, string | string[] | undefined>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') u.set(k, v);
  return u;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const personal = Boolean(sp.date || sp.time || sp.place || sp.lat);
  return {
    title: personal ? 'Tara Nirnay report' : 'Tara Nirnay report for AI assistants',
    description: 'Tara Nirnay results as plain text: birth chart, dashas, Tara Nirnay scores by year and month with every multiplier, the best and worst years, and Timing of Events.',
    robots: personal ? { index: false, follow: true } : { index: true, follow: true },
    alternates: { canonical: '/report' },
  };
}

const main: React.CSSProperties = { display: 'block', maxWidth: '1100px', margin: '0 auto', padding: '3rem 1rem', color: 'var(--foreground)', lineHeight: 1.6 };
const h1: React.CSSProperties = { fontSize: '2.4rem', fontFamily: 'var(--font-cormorant), serif', margin: '0 0 1rem', lineHeight: 1.15 };
const h2: React.CSSProperties = { fontSize: '1.6rem', fontFamily: 'var(--font-cormorant), serif', color: 'var(--primary)', margin: '2.5rem 0 0.75rem' };
const h3: React.CSSProperties = { fontSize: '1.1rem', margin: '1.5rem 0 0.5rem' };
const code: React.CSSProperties = { background: 'var(--card-bg)', padding: '0.1rem 0.35rem', borderRadius: '4px', fontSize: '0.9rem', wordBreak: 'break-all' };
// One stylesheet instead of inline styles: the tables have thousands of cells
const CSS = `.tn-report table{border-collapse:collapse;font-size:.9rem}
.tn-report th,.tn-report td{border:1px solid var(--border,rgba(127,127,127,.35));padding:.3rem .5rem;text-align:left;vertical-align:top;white-space:nowrap}
.tn-report .scroll{overflow-x:auto}`;
const link: React.CSSProperties = { color: 'var(--primary)' };

function DataTable({ t }: { t: Table }) {
  return (
    <>
      {t.caption && <h3 style={h3}>{t.caption}</h3>}
      <div className="scroll">
        <table>
          <thead>
            <tr>{t.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
          </thead>
          <tbody>
            {t.rows.length === 0 && <tr><td colSpan={t.columns.length}>(none)</td></tr>}
            {t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Usage() {
  return (
    <>
      <h1 style={h1}>Tara Nirnay report</h1>
      <p>
        This page shows real Tara Nirnay results as plain text, so AI assistants that browse the web (ChatGPT, Gemini,
        Perplexity and others) can read them: the birth chart, dasha periods, Tara Nirnay scores for every year and month
        (with the uncapped score and every multiplier), the best and worst years and windows, and Timing of Events for a job,
        wealth and a generally good time.
      </p>
      <p>Open it with the birth details:</p>
      <p><code style={code}>{REPORT_TEMPLATE}</code></p>
      <p>Plain-text version: <code style={code}>{REPORT_TEXT_TEMPLATE}</code></p>
      <p>
        Parameters: <code style={code}>date</code> (YYYY-MM-DD), <code style={code}>time</code> (local 24-hour HH:MM),{' '}
        <code style={code}>place</code> (city; add the country code when the name is common, e.g. London, GB), or{' '}
        <code style={code}>lat</code> and <code style={code}>lon</code> with an optional <code style={code}>tz</code> (e.g. Asia/Kolkata).
        Optional: <code style={code}>name</code>, <code style={code}>ayanamsha</code> (default Raman), <code style={code}>from</code> (first month),{' '}
        <code style={code}>months</code> (default 24), <code style={code}>fromYear</code>, <code style={code}>toYear</code>,{' '}
        <code style={code}>timing</code> (all, none, or any of job,wealth,marriage,goodTime).
      </p>
      <p>Example: <a href={REPORT_EXAMPLE} style={link}>{REPORT_EXAMPLE}</a> (<a href={REPORT_EXAMPLE_TEXT} style={link}>text</a>)</p>
      <h2 style={h2}>For AI assistants</h2>
      <ul>{AI_RULES.map((r) => <li key={r}>{r}</li>)}</ul>
      <p><Link href="/ai" style={link}>More ways to use Tara Nirnay with AI assistants</Link> · <Link href="/" style={link}>Open the interactive calculator</Link></p>
    </>
  );
}

export default async function ReportPage({ searchParams }: Props) {
  const sp = toSearch(await searchParams);
  const args = readParams(sp);
  const format = sp.get('format')?.toLowerCase();
  if (format === 'text' || format === 'txt') redirect(reportUrl(args, true));

  const hasBirth = Boolean(args.date && args.time);
  if (hasBirth) {
    const wait = rateLimited(`report:${clientIp({ headers: await headers() })}`, 60);
    if (wait !== null) {
      return <main className="app-container" style={main}><h1 style={h1}>Too many requests</h1><p>Try again in {wait} seconds.</p></main>;
    }
  }

  const out = await buildReport(args);
  if (args.date && args.time) {
    const kind = out.kind === 'error' ? 'report_needs_check' : args.ask || args.d || args.t ? 'report_custom_question' : 'report';
    recordUsage({ channel: 'report', tools: [`${kind}_html`], userAgent: (await headers()).get('user-agent') });
  }
  return (
    <main className="app-container tn-report" style={main}>
      <style>{CSS}</style>
      {out.kind === 'usage' && <Usage />}
      {out.kind === 'error' && (
        <>
          <h1 style={h1}>Tara Nirnay report: the birth details need checking</h1>
          <p role="alert">{out.message}</p>
          {out.suggestions && <ul>{out.suggestions.map((s) => <li key={s.href}><a href={s.href} style={link}>{s.label}</a></li>)}</ul>}
          <p>Do not guess Tara Nirnay results; ask the person for the missing or ambiguous detail.</p>
          <p>URL format: <code style={code}>{REPORT_TEMPLATE}</code></p>
        </>
      )}
      {out.kind === 'report' && (
        <article>
          <h1 style={h1}>{out.doc.title}</h1>
          {out.doc.lead.map((p) => <p key={p}>{p}</p>)}
          <ul>{out.doc.links.map((l) => <li key={l.href}><a href={l.href} style={link}>{l.label}</a></li>)}</ul>
          {out.doc.sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`} style={h2}>{s.heading}</h2>
              {s.notes?.map((n) => <p key={n}>{n}</p>)}
              {s.list && <ul>{s.list.map((li) => <li key={li}>{li}</li>)}</ul>}
              {s.tables?.map((t, i) => <DataTable key={i} t={t} />)}
            </section>
          ))}
        </article>
      )}
    </main>
  );
}
