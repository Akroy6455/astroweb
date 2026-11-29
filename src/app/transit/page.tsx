import type { Metadata } from 'next';
import Link from 'next/link';
import { HOUSES, PLANETS, TRANSIT_PAGES, pageSlug } from '@/lib/transitPages';
import { socialMeta } from '@/lib/seo';

const title = 'Planetary Transits by House (Gochara)';
const description =
  'Effects of the Sun, Moon, Mars, Mercury, Jupiter, Venus and Saturn transiting each of the 12 houses, with classical Yavanajataka results and Gochara rules.';

export const metadata: Metadata = {
  title,
  description,
  ...socialMeta({ url: '/transit', title, description }),
};

const cell: React.CSSProperties = {
  display: 'block',
  padding: '0.4rem 0.6rem',
  color: 'var(--foreground)',
  textDecoration: 'none',
  border: '1px solid var(--border)',
  borderRadius: '8px',
  fontSize: '0.9rem',
  textAlign: 'center',
};

export default function TransitIndex() {
  const extra = TRANSIT_PAGES.filter((p) => !p.planet);

  return (
    <main className="app-container" style={{ display: 'block', maxWidth: '900px', margin: '0 auto', padding: '4rem 2rem' }}>
      <h1 style={{ fontSize: '3rem', fontFamily: 'var(--font-cormorant), serif', color: 'var(--primary)', marginBottom: '1rem' }}>
        Planetary Transits by House
      </h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: '2.5rem', fontSize: '1.1rem' }}>
        Choose a planet and house to read what its transit (Gochara) brings, according to the Yavanajataka.
      </p>

      {PLANETS.map((planet) => (
        <section key={planet.slug} style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.6rem', fontFamily: 'var(--font-cormorant), serif', margin: '0 0 0.75rem' }}>
            {planet.name} transit
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.5rem' }}>
            {HOUSES.map((house) => (
              <Link key={house.number} href={`/transit/${pageSlug(planet, house)}`} style={cell}>
                {house.ordinal} house
              </Link>
            ))}
          </div>
        </section>
      ))}

      {extra.length > 0 && (
        <section>
          <h2 style={{ fontSize: '1.6rem', fontFamily: 'var(--font-cormorant), serif', margin: '0 0 0.75rem' }}>
            More transits
          </h2>
          <ul>
            {extra.map((p) => (
              <li key={p.slug}>
                <Link href={`/transit/${p.slug}`} style={{ color: 'var(--primary)' }}>{p.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
