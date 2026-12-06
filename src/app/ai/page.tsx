import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd, SITE_URL, socialMeta } from '@/lib/seo';
import { AI_RULES, API_YEARS_EXAMPLE, REPORT_EXAMPLE, REPORT_EXAMPLE_TEXT, REPORT_TEMPLATE, REPORT_TEXT_TEMPLATE } from '@/lib/reportLinks';
import { ASSISTANT_INSTRUCTIONS } from '@/lib/aiInstructions';

const title = 'Use Tara Nirnay in ChatGPT, Claude and other AI assistants';
const description =
  'Connect the Tara Nirnay MCP server to ChatGPT, Claude or any MCP client so your AI assistant can calculate Vedic charts, dashas, Tara Nirnay and Timing of Events.';
const MCP_URL = `${SITE_URL}/mcp`;

export const metadata: Metadata = { title, description, ...socialMeta({ url: '/ai', title, description }) };

const h2: React.CSSProperties = { fontSize: '1.8rem', fontFamily: 'var(--font-cormorant), serif', color: 'var(--primary)', margin: '2.5rem 0 1rem' };
const code: React.CSSProperties = { background: 'var(--card-bg)', padding: '0.15rem 0.4rem', borderRadius: '4px', fontSize: '0.95rem', wordBreak: 'break-all' };

const EXAMPLE_QUESTIONS = [
  'What are my best and hardest years? Born 15 May 1990, 10:30, Delhi.',
  'When am I likely to get married? I am a woman, born ...',
  'When is a good time to change jobs in the next three years?',
  'Which dasha am I in, and what does it mean for me?',
  'Find a wedding date in 2027 for us (both birth details).',
];

const TOOLS = [
  ['get_birth_chart', 'Ascendant and planets with sign, degree, nakshatra, house and navamsha, the Panchang at birth and the running dasha'],
  ['get_dasha_periods', 'Vimshottari Mahadasha and Antardasha dates'],
  ['get_tara_nirnay', 'Net Dasha Flow: how favourable the coming months are (uncapped scores, so the best months stand out), with best and hardest periods'],
  ['get_house_activation', 'Which houses (areas of life) are most active, month by month or year by year: Bhava Bala multiplied by transits, dasha lords, sahamas and other triggers, ranked with reasons'],
  ['get_tara_nirnay_years', 'Tara Nirnay year by year over the whole life, ranked by the transit multiplier: the best and worst years'],
  ['get_timing_of_events', 'Uttar: best months for a job, wealth, a relationship or marriage (classical and later rules, each cited; pass sex), or a generally good period'],
  ['get_timing_of_custom_question', 'Timing of Events for any other question (travel, property, children...) using rules the assistant designs in the Custom Question Builder format'],
  ['get_timing_method', 'How every score and multiplier is calculated, the built-in rules, and the custom question format'],
  ['get_panchang', 'Tithi, nakshatra, yoga and karana for any date and place'],
  ['find_place', 'Coordinates and timezone for a birth place'],
  ['get_chart_link', 'A link that opens the chart on taranirnay.com'],
  ['find_auspicious_time', 'The best hours and days for an event from the birth chart, by Ashtakavarga and Tara'],
  ['find_muhurta', 'Classical muhurta: auspicious windows to begin a marriage, house entry, samskara, travel or business, with every rule cited'],
  ['find_transit_event', 'When a planet enters a sign or nakshatra or returns to a natal point, and Sade Sati dates'],
  ['get_transits_for_date', 'Where the planets are on any date, read against the birth chart (houses, Tara, Ashtakavarga)'],
];

export default function AiPage() {
  return (
    <main className="app-container" style={{ display: 'block', maxWidth: '800px', margin: '0 auto', padding: '4rem 2rem' }}>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Can ChatGPT or Claude calculate my Vedic birth chart with Tara Nirnay?',
              acceptedAnswer: { '@type': 'Answer', text: `Yes. Add the Tara Nirnay MCP server (${MCP_URL}) as a connector in ChatGPT or Claude. The assistant can then calculate your birth chart, dashas, Tara Nirnay and Timing of Events and link you to the full chart on taranirnay.com.` },
            },
            {
              '@type': 'Question',
              name: 'Does the Tara Nirnay MCP server need an account or API key?',
              acceptedAnswer: { '@type': 'Answer', text: 'No. It is free, read-only and needs no login. Birth details are used only to calculate the answer; they are kept briefly in memory for follow-up questions and never saved.' },
            },
          ],
        }}
      />
      <article style={{ color: 'var(--foreground)', fontSize: '1.1rem', lineHeight: 1.8 }}>
        <h1 style={{ fontSize: '3rem', fontFamily: 'var(--font-cormorant), serif', margin: '0 0 1rem', lineHeight: 1.15 }}>{title}</h1>
        <p>
          Tara Nirnay runs a free <strong>MCP server</strong> (Model Context Protocol), the standard way AI assistants use
          outside tools. Once connected, you can ask your assistant things like &ldquo;When is a good time for a job change?
          I was born on 15 May 1990 at 2:30 pm in Delhi&rdquo;, and it will calculate the answer with Tara Nirnay and send
          you a link to your chart.
        </p>
        <p>Server address: <code style={code}>{MCP_URL}</code></p>

        <h2 style={h2}>Use it in ChatGPT or Gemini without a connector</h2>
        <p>
          Any AI assistant that can open a web page can read your Tara Nirnay results from a plain-text report: the birth chart,
          dashas, the Tara Nirnay score of every year and month (with the uncapped score and every multiplier), the best and
          worst years and windows, and Timing of Events. Paste your report link into the chat and ask, for example,
          &ldquo;Using this Tara Nirnay report, what are my best and worst years?&rdquo;
        </p>
        <p><code style={code}>{REPORT_TEMPLATE}</code></p>
        <p>
          Example: <a href={REPORT_EXAMPLE} style={{ color: 'var(--primary)' }}>{REPORT_EXAMPLE}</a>. A plain-text version is at{' '}
          <code style={code}>{REPORT_TEXT_TEMPLATE}</code> (example: <a href={REPORT_EXAMPLE_TEXT} style={{ color: 'var(--primary)' }}>text report</a>),
          and the year-by-year numbers as JSON at <code style={code}>{API_YEARS_EXAMPLE}</code>.
        </p>
        <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>
          ChatGPT and Gemini usually open only links you give them or find in search, so paste the full report link with your
          birth details. Reports are not saved or indexed by search engines.
        </p>
        <p>Instructions for the assistant:</p>
        <ul>{AI_RULES.map((r) => <li key={r}>{r}</li>)}</ul>

        <h2 style={h2}>Add it to Claude</h2>
        <ol>
          <li>Open <strong>Settings → Connectors</strong> and choose <strong>Add custom connector</strong>.</li>
          <li>Name it <em>Tara Nirnay</em> and paste <code style={code}>{MCP_URL}</code> as the URL. No sign-in is needed.</li>
          <li>Start a new chat and ask about your chart. Claude will ask for anything it needs.</li>
        </ol>
        <p>
          Not sure what to ask? The connector comes with ready-made prompts (best and worst years, job or wealth timing, a muhurta, Sade Sati, transits now and more).
          In Claude, click <strong>+</strong> in the message box and look under <em>Tara Nirnay</em>. Or start with one of these:
        </p>
        <ul>{EXAMPLE_QUESTIONS.map((q) => <li key={q}>{q}</li>)}</ul>

        <h2 style={h2}>Add it to ChatGPT</h2>
        <ol>
          <li>Open <strong>Settings → Apps &amp; Connectors</strong> and, under <strong>Advanced</strong>, turn on <strong>Developer mode</strong>.</li>
          <li>Create a new connector, name it <em>Tara Nirnay</em>, paste <code style={code}>{MCP_URL}</code> and choose no authentication.</li>
          <li>In a chat, enable Tara Nirnay from the tools menu and ask your question.</li>
        </ol>
        <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>
          Menu names change from time to time; look for &ldquo;connectors&rdquo; or &ldquo;MCP&rdquo; in your assistant&rsquo;s settings.
          Other MCP clients (Cursor, VS Code, Claude Desktop and more) can use the same address.
        </p>

        <h2 style={h2}>What the assistant can do</h2>
        <ul>
          {TOOLS.map(([name, text]) => (
            <li key={name}><code style={code}>{name}</code>: {text}</li>
          ))}
        </ul>
        <p>
          Every answer includes a link to the full chart and graphs on taranirnay.com. In apps that support MCP Apps, the Tara Nirnay and Timing of Events results also appear as an interactive chart right in the chat. Calculations use the Swiss Ephemeris
          and the website&rsquo;s default Tara Nirnay settings. Timing of Events has built-in job, wealth, marriage and good-time questions; for anything else the assistant can design its own rules and run them.
        </p>

        <h2 style={h2}>Claude Skill</h2>
        <p>
          The skill is a separate install: adding the connector does not add it, so it won&rsquo;t appear under Skills until you upload it.
        </p>
        <p>
          The Tara Nirnay skill teaches Claude when to use these tools and how to explain Net Dasha Flow and Timing of Events
          scores, and what to do when the connector isn&rsquo;t available. It works best together with the connector above.
        </p>
        <ol>
          <li>Download <a href="/downloads/tara-nirnay-claude-skill.zip" style={{ color: 'var(--primary)' }}>tara-nirnay-claude-skill.zip</a>.</li>
          <li>In Claude, open <strong>Settings → Capabilities → Skills</strong> and upload the zip.</li>
          <li>Make sure the skill is switched on. With it, Claude offers a few questions to choose from when you only say hello or give your birth details.</li>
        </ol>

        <h2 style={h2}>Gemini, Grok and other assistants</h2>
        <p>
          Assistants that can open web pages but can&rsquo;t connect to the server (a Gemini Gem, a Grok project, a ChatGPT GPT) can read Tara Nirnay&rsquo;s plain-text report.
          Paste these instructions into the assistant&rsquo;s instructions, or download <a href="/downloads/tara-nirnay-instructions.txt" style={{ color: 'var(--primary)' }}>tara-nirnay-instructions.txt</a>.
        </p>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.85rem', background: 'var(--surface, rgba(127,127,127,0.08))', padding: '1rem', borderRadius: 8, maxHeight: 360, overflow: 'auto' }}>{ASSISTANT_INSTRUCTIONS}</pre>

        <h2 style={h2}>For developers: REST API</h2>
        <p>
          The same tools are available as a read-only JSON API at <code style={code}>{`${SITE_URL}/api/v1/…`}</code>, described by an
          OpenAPI spec at <code style={code}>{`${SITE_URL}/openapi.json`}</code> (usable for ChatGPT Custom GPT actions). Example:
        </p>
        <p><code style={code}>{`${SITE_URL}/api/v1/timing?date=1990-05-15&time=14:30&place=Delhi&question=job`}</code></p>
        <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>
          Endpoints: chart, dasha, tara-nirnay, tara-nirnay-years, timing, house-activation, panchang, place and chart-link. Up to 60 requests a minute; no key needed.
        </p>

        <h2 style={h2}>Privacy</h2>
        <p>
          The server is read-only. Birth details are used to calculate the answer, kept briefly in memory so follow-up questions
          are fast, and never saved to a database. Results are astrological indications, not certainties. See the{' '}
          <Link href="/privacy" style={{ color: 'var(--primary)' }}>privacy policy</Link>.
        </p>

        <p style={{ marginTop: '2rem' }}>
          <Link href="/learn" style={{ color: 'var(--primary)' }}>How Tara Nirnay and Timing of Events work →</Link>
        </p>
      </article>
    </main>
  );
}
