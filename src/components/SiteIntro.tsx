import Link from 'next/link';
import { AI_RULES, REPORT_EXAMPLE, REPORT_TEMPLATE, REPORT_TEXT_TEMPLATE } from '@/lib/reportLinks';

// Plain-text description of the site, rendered on the home page below the
// app. It is part of the server-rendered HTML, so search engines and AI
// crawlers (which mostly don't run JavaScript) can read what the site does.

const section: React.CSSProperties = { maxWidth: '900px', margin: '3rem auto 0', padding: '0 1rem', lineHeight: 1.7 };
const h2: React.CSSProperties = { fontSize: '1.8rem', color: 'var(--primary)', margin: '0 0 1rem' };
const h3: React.CSSProperties = { fontSize: '1.2rem', margin: '1.5rem 0 0.5rem' };
const code: React.CSSProperties = { fontSize: '0.85rem', wordBreak: 'break-all', background: 'var(--card-bg)', padding: '0.1rem 0.35rem', borderRadius: '4px' };

export default function SiteIntro() {
  return (
    <section aria-labelledby="about-tara-nirnay" style={section}>
      <h2 id="about-tara-nirnay" style={h2}>About Tara Nirnay</h2>
      <p>
        Tara Nirnay is a free Vedic (Jyotish) astrology calculator. Enter a date, time and place of birth to get a
        full birth chart (Kundli) calculated with the Swiss Ephemeris, then explore dashas, transits and the
        Tara Nirnay timing tools.
      </p>

      <h3 style={h3}>What you can calculate</h3>
      <ul>
        <li><strong>Charts:</strong> North or South Indian Rashi (D1) chart, divisional charts, Bhav Chalit and planetary aspect (Drishti) matrices, with a choice of ayanamsha (Raman, Lahiri, KP and more).</li>
        <li><strong>Panchang:</strong> tithi, nakshatra, yoga, karana, weekday, sunrise and sunset for any date and place.</li>
        <li><strong>Ashtakavarga and strength:</strong> Bhinna and Sarva Ashtakavarga, Shadbala and Vimshopak Bala.</li>
        <li><strong>Dasha:</strong> Vimshottari and Yogini dasha periods down to sub-periods.</li>
        <li><strong>Transits:</strong> transit charts, Sarvatobhadra Chakra Vedha and Latta, and an auspicious-time finder.</li>
        <li><strong>Awasthas and Yogas:</strong> planetary states and the yogas present in the chart.</li>
        <li>
          <strong>Tara Dasha Nirnay (Net Dasha Flow):</strong> scores how favourable each dasha period is, from the
          lordship, dignity, awasthas and mutual relationship of the dasha lords, then weights it by their live
          transits to give a day-by-day graph of good and difficult periods.{' '}
          <Link href="/learn/tara-nirnay">How Tara Nirnay works</Link>
        </li>
        <li>
          <strong>Uttar (Timing of Events):</strong> answers &ldquo;when&rdquo; questions such as when a job or wealth
          is likely, or when a generally good period begins, by combining Net Dasha Flow with question-specific
          rules.{' '}
          <Link href="/learn/timing-of-events">How Timing of Events works</Link>
        </li>
      </ul>

      <h3 style={h3}>For AI assistants: get the real Tara Nirnay numbers</h3>
      <p>
        The calculator above runs in the browser, so this page does not contain anyone&rsquo;s results. To answer a
        question such as &ldquo;Using Tara Nirnay, what are my best and worst years?&rdquo;, open the plain-text report
        with the person&rsquo;s birth details. It lists the Tara Nirnay score of every year and month with the uncapped
        score and every multiplier, the best and hardest years and windows, the dasha periods and Timing of Events:
      </p>
      <p><code style={code}>{REPORT_TEMPLATE}</code></p>
      <p>
        Example: <a href={REPORT_EXAMPLE}>{REPORT_EXAMPLE}</a>. Plain text: <code style={code}>{REPORT_TEXT_TEMPLATE}</code>.
        JSON: <code style={code}>https://taranirnay.com/api/v1/tara-nirnay-years?date=YYYY-MM-DD&amp;time=HH:MM&amp;place=City</code>.
      </p>
      <ul>{AI_RULES.map((r) => <li key={r}>{r}</li>)}</ul>

      <h3 style={h3}>Open a chart directly from a link</h3>
      <p>
        Any chart can be opened with a link, which is handy for sharing and for AI assistants. Add the birth details
        to the address, and optionally the tab to open:
      </p>
      <p><code style={code}>https://taranirnay.com/?date=1990-05-15&amp;time=14:30&amp;place=Delhi&amp;tab=dasha</code></p>
      <p>
        Parameters: <code style={code}>date</code> (YYYY-MM-DD), <code style={code}>time</code> (24-hour local time),{' '}
        <code style={code}>place</code> (city name) or <code style={code}>lat</code>/<code style={code}>lon</code> with an
        optional <code style={code}>tz</code> (e.g. Asia/Kolkata), <code style={code}>name</code>, and{' '}
        <code style={code}>tab</code> (chart, panchang, ashtakavarga, strength, transit, awasthas, dasha, taranirnay,
        uttar, yog). For Timing of Events add <code style={code}>q</code> (job, wealth, marriage or goodtime), for example{' '}
        <code style={code}>?date=1990-05-15&amp;time=14:30&amp;place=Delhi&amp;tab=uttar&amp;q=job</code>.
      </p>

      <h3 style={h3}>Learn more</h3>
      <ul>
        <li><Link href="/learn">Guides to Tara Nirnay, Net Dasha Flow and Timing of Events</Link></li>
        <li><Link href="/ai">Use Tara Nirnay inside ChatGPT, Claude and other AI assistants</Link> (MCP server at taranirnay.com/mcp)</li>
        <li><Link href="/transit">Planetary transits through each house</Link></li>
        <li><Link href="/blog">Blog</Link></li>
      </ul>
    </section>
  );
}
