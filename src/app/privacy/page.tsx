import type { Metadata } from 'next';
import Link from 'next/link';
import { socialMeta } from '@/lib/seo';

const title = 'Privacy Policy';
const description = 'What Tara Nirnay collects, why, where it is stored and how to delete it, including the AI tools and API.';
const CONTACT = 'sales@solutionandnetwork.com';
const UPDATED = '29 November 2026';

export const metadata: Metadata = { title, description, ...socialMeta({ url: '/privacy', title, description }) };

const h2: React.CSSProperties = { fontSize: '1.6rem', fontFamily: 'var(--font-cormorant), serif', color: 'var(--primary)', margin: '2.25rem 0 0.75rem' };

export default function PrivacyPage() {
  return (
    <main className="app-container" style={{ display: 'block', maxWidth: '800px', margin: '0 auto', padding: '4rem 2rem' }}>
      <article style={{ color: 'var(--foreground)', fontSize: '1.05rem', lineHeight: 1.75 }}>
        <h1 style={{ fontSize: '3rem', fontFamily: 'var(--font-cormorant), serif', margin: '0 0 0.5rem' }}>Privacy Policy</h1>
        <p style={{ color: 'var(--text-muted)' }}>Last updated {UPDATED}</p>
        <p>
          This policy explains what Tara Nirnay (taranirnay.com) collects, why, and the choices you have. It covers the
          website, the AI tools (the MCP server at <code>/mcp</code>) and the API (<code>/api/v1</code>).
        </p>

        <h2 style={h2}>Birth details you enter</h2>
        <p>
          To calculate a chart we need a date, time and place of birth, and optionally a name. Calculations run on our
          server and in your browser. If you are not signed in, nothing you enter is saved on our servers; saved profiles
          and preferences stay in your browser&rsquo;s local storage.
        </p>

        <h2 style={h2}>If you sign in with Google</h2>
        <ul>
          <li>We receive your name, email address and profile photo from Google, and record when you joined and last signed in.</li>
          <li>Profiles you save (name, birth date, time, place, coordinates, timezone and any query or notes you add), your settings and your Tara Nirnay tuning are stored in Google Cloud Firestore so they sync across devices.</li>
          <li>When you save a profile, a set of derived chart features (such as planetary houses, nakshatra padas and strengths, without your name or birth date) is stored with your account ID to help us research and improve the method.</li>
          <li>If you like or comment on a blog post, the like is recorded with your account ID, and your comment is shown publicly with your name and photo.</li>
        </ul>

        <h2 style={h2}>AI tools and API</h2>
        <p>
          When you use Tara Nirnay through an AI assistant (for example ChatGPT or Claude) or call the API, the birth details
          in the request are used only to calculate the answer. They are not saved to a database. They may be kept in server
          memory for a short time so follow-up questions about the same chart are fast. Your AI assistant&rsquo;s provider
          handles your conversation under its own privacy policy.
        </p>

        <h2 style={h2}>Cookies, analytics, ads and security</h2>
        <ul>
          <li><strong>Essential:</strong> sign-in session cookies, and local storage for your preferences and cookie-notice choice.</li>
          <li><strong>Analytics:</strong> Vercel Web Analytics and Speed Insights count page views and measure loading speed without cookies and without identifying you.</li>
          <li><strong>Usage counts:</strong> we keep daily totals of calculations and AI or API requests, by feature and by the name of the requesting app (from its user agent), without birth details, IP addresses or account IDs. When you&rsquo;re signed in, the date you last used the site is stored on your account so each person is counted once a day.</li>
          <li><strong>Advertising:</strong> we show ads through Google AdSense. Google and its partners may use cookies to show ads based on your visits to this and other sites and to measure them. You can turn off personalised ads at <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">adssettings.google.com</a>.</li>
          <li><strong>Abuse protection:</strong> Google reCAPTCHA (through Firebase App Check) checks that requests to our database come from this website. Google may collect device and usage information for this, under Google&rsquo;s privacy policy.</li>
          <li><strong>Hosting:</strong> the site runs on Vercel, whose servers may briefly log request details such as IP address and the address requested, for security and reliability.</li>
        </ul>

        <h2 style={h2}>Who we share data with</h2>
        <p>
          We do not sell personal data. It is processed by the services that run the site: Google (Firebase sign-in,
          Firestore, reCAPTCHA, AdSense) and Vercel (hosting and analytics).
        </p>

        <h2 style={h2}>Your choices</h2>
        <ul>
          <li>Delete any saved profile from the Saved Kundlis list; when signed in, this removes it from our database too.</li>
          <li>To delete your account and everything linked to it, email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> from the address you sign in with.</li>
          <li>You can use the site without signing in, and block or clear cookies in your browser.</li>
        </ul>

        <h2 style={h2}>Children</h2>
        <p>Tara Nirnay is not directed at children under 13, and we do not knowingly collect their personal data.</p>

        <h2 style={h2}>Changes and contact</h2>
        <p>
          We will update this page if our practices change. Questions: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>

        <p style={{ marginTop: '2rem' }}><Link href="/" style={{ color: 'var(--primary)' }}>← Back to Tara Nirnay</Link></p>
      </article>
    </main>
  );
}
