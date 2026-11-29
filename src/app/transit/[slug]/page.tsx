import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { HOUSES, PLANETS, TRANSIT_PAGES, getTransitPage, pageSlug, quote } from '@/lib/transitPages';
import { JsonLd, SITE_NAME, SITE_URL, socialMeta } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return TRANSIT_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getTransitPage(slug);
  if (!page) return { title: 'Transit not found' };

  return {
    title: page.title,
    description: page.description,
    ...socialMeta({ url: `/transit/${slug}`, title: page.title, description: page.description, type: 'article' }),
  };
}

const sectionTitle: React.CSSProperties = {
  fontSize: '1.8rem',
  fontFamily: 'var(--font-cormorant), serif',
  color: 'var(--primary)',
  margin: '2.5rem 0 1rem',
};

const quoteStyle: React.CSSProperties = {
  borderLeft: '3px solid var(--primary)',
  margin: '0 0 1.25rem',
  padding: '0.5rem 0 0.5rem 1.25rem',
  fontStyle: 'italic',
};

const chip: React.CSSProperties = {
  display: 'inline-block',
  padding: '0.35rem 0.8rem',
  margin: '0 0.5rem 0.5rem 0',
  border: '1px solid var(--border)',
  borderRadius: '999px',
  color: 'var(--foreground)',
  textDecoration: 'none',
  fontSize: '0.9rem',
};

export default async function TransitSeoPage({ params }: Props) {
  const { slug } = await params;
  const page = getTransitPage(slug);
  if (!page) notFound();

  const { planet, house } = page;
  const planetLabel = planet?.name ?? page.legacy?.planet;
  const houseLabel = house?.ordinal ?? page.legacy?.house;
  const favourable = planet && house ? planet.goodFromMoon.includes(house.number) : undefined;

  return (
    <main className="app-container" style={{ display: 'block', maxWidth: '800px', margin: '0 auto', padding: '4rem 2rem' }}>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: page.title,
          description: page.description,
          mainEntityOfPage: `${SITE_URL}/transit/${slug}`,
          publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
        }}
      />
      <nav aria-label="Breadcrumb" style={{ marginBottom: '1.5rem', fontSize: '0.9rem' }}>
        <Link href="/transit" style={{ color: 'var(--primary)', textDecoration: 'none' }}>
          ← All planetary transits
        </Link>
      </nav>

      <article style={{ color: 'var(--foreground)' }}>
        <header style={{ marginBottom: '2rem' }}>
          <div style={{ color: 'var(--primary)', fontWeight: 600, marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '1px', fontSize: '0.9rem' }}>
            Astrological Transits
          </div>
          <h1 style={{ fontSize: '3rem', fontFamily: 'var(--font-cormorant), serif', margin: '0 0 1rem 0', lineHeight: 1.15 }}>
            {page.title}
          </h1>
        </header>

        <div style={{ fontSize: '1.1rem', lineHeight: 1.8 }}>
          {page.content && <p>{page.content}</p>}

          {planet && house && (
            <>
              <p>
                {planet.name} stays in each sign for {planet.duration}. It represents {planet.nature}. The{' '}
                {house.ordinal} house, {house.name}, governs {house.themes}. While {planet.name} moves through
                the {house.ordinal} house of your chart, these areas of life take on {planet.name}&apos;s colour.
                How strongly you feel it depends on your running Dasha and on the strength of {planet.name} in your
                birth chart.
              </p>

              <h2 style={sectionTitle}>What the Yavanajataka says</h2>
              <p style={{ color: 'var(--text-muted)', marginTop: 0 }}>
                The Yavanajataka gives transit results counted both from the Ascendant and from the natal Moon.
              </p>
              <h3 style={{ fontSize: '1.15rem', margin: '1.25rem 0 0.5rem' }}>
                {planet.name} in the {house.ordinal} house from the Ascendant
              </h3>
              <blockquote style={quoteStyle}>{quote(planet, 'Ascendant', house.number)}</blockquote>
              <h3 style={{ fontSize: '1.15rem', margin: '1.25rem 0 0.5rem' }}>
                {planet.name} in the {house.ordinal} house from the Moon
              </h3>
              <blockquote style={quoteStyle}>{quote(planet, 'Moon', house.number)}</blockquote>

              <h2 style={sectionTitle}>Gochara from the Moon</h2>
              <p>
                In Gochara (transit) rules, {planet.name} is traditionally considered{' '}
                <strong>{favourable ? 'favourable' : 'challenging'}</strong> in the {house.ordinal} house from
                the Moon. {planet.name} gives its best transit results from the Moon in houses{' '}
                {planet.goodFromMoon.join(', ')}. These results can be blocked by Vedha (obstruction) from other
                transiting planets, and they are always modified by your Ashtakavarga points for that sign.
              </p>
            </>
          )}
        </div>

        {/* Call to Action Container */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(201,168,106,0.1), rgba(0,0,0,0.5))',
          border: '1px solid var(--primary)',
          borderRadius: '16px',
          padding: '2.5rem',
          textAlign: 'center',
          boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
          margin: '3rem 0',
        }}>
          <h2 style={{ fontSize: '1.8rem', margin: '0 0 1rem 0', color: '#fff' }}>
            How does this transit affect YOU?
          </h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '2rem', fontSize: '1.05rem' }}>
            General interpretations only tell half the story. See exactly how {planetLabel} in the {houseLabel} house
            impacts your unique Dasha timeline using our advanced Net Dasha Flow calculator.
          </p>
          <Link href="/" style={{
            background: 'var(--primary)',
            color: '#000',
            fontWeight: 700,
            padding: '1rem 2rem',
            borderRadius: '8px',
            textDecoration: 'none',
            display: 'inline-block',
            transition: 'transform 0.2s'
          }}>
            Calculate Your Custom Transit Flow
          </Link>
        </div>

        {planet && house && (
          <section aria-label="Related transits">
            <h2 style={{ ...sectionTitle, fontSize: '1.4rem' }}>{planet.name} in other houses</h2>
            <div>
              {HOUSES.filter((h) => h.number !== house.number).map((h) => (
                <Link key={h.number} href={`/transit/${pageSlug(planet, h)}`} style={chip}>
                  {h.ordinal} house
                </Link>
              ))}
            </div>
            <h2 style={{ ...sectionTitle, fontSize: '1.4rem' }}>Other planets in the {house.ordinal} house</h2>
            <div>
              {PLANETS.filter((p) => p.slug !== planet.slug).map((p) => (
                <Link key={p.slug} href={`/transit/${pageSlug(p, house)}`} style={chip}>
                  {p.name}
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </main>
  );
}
