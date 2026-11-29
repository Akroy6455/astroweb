import type { Metadata } from 'next';
import Link from 'next/link';
import { LEARN_PAGES } from '@/lib/learnPages';
import { socialMeta } from '@/lib/seo';

const title = 'Guides: Tara Nirnay, Net Dasha Flow and Timing of Events';
const description = 'How Tara Nirnay calculates Net Dasha Flow and times events such as jobs and wealth, and how to link to any chart.';

export const metadata: Metadata = { title, description, ...socialMeta({ url: '/learn', title, description }) };

export default function LearnIndex() {
  return (
    <main className="app-container" style={{ display: 'block', maxWidth: '800px', margin: '0 auto', padding: '4rem 2rem' }}>
      <h1 style={{ fontSize: '3rem', fontFamily: 'var(--font-cormorant), serif', color: 'var(--primary)', marginBottom: '1rem' }}>
        Guides
      </h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: '2.5rem', fontSize: '1.1rem' }}>{description}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {LEARN_PAGES.map((p) => (
          <Link key={p.slug} href={`/learn/${p.slug}`} style={{
            display: 'block', padding: '1.5rem', border: '1px solid var(--border)', borderRadius: '12px',
            background: 'var(--card-bg)', textDecoration: 'none', color: 'var(--foreground)',
          }}>
            <h2 style={{ fontSize: '1.6rem', margin: '0 0 0.5rem', fontFamily: 'var(--font-cormorant), serif' }}>{p.title}</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>{p.description}</p>
          </Link>
        ))}
        <Link href="/transit" style={{
          display: 'block', padding: '1.5rem', border: '1px solid var(--border)', borderRadius: '12px',
          background: 'var(--card-bg)', textDecoration: 'none', color: 'var(--foreground)',
        }}>
          <h2 style={{ fontSize: '1.6rem', margin: '0 0 0.5rem', fontFamily: 'var(--font-cormorant), serif' }}>Planetary Transits by House</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>What each planet brings as it transits each of the 12 houses, from the Yavanajataka.</p>
        </Link>
      </div>
    </main>
  );
}
