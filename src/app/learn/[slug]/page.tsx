import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { LEARN_PAGES, getLearnPage } from '@/lib/learnPages';
import { JsonLd, SITE_NAME, SITE_URL, socialMeta } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return LEARN_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getLearnPage(slug);
  if (!page) return { title: 'Not found' };
  return {
    title: page.title,
    description: page.description,
    ...socialMeta({ url: `/learn/${slug}`, title: page.title, description: page.description, type: 'article' }),
  };
}

const h2: React.CSSProperties = { fontSize: '1.8rem', fontFamily: 'var(--font-cormorant), serif', color: 'var(--primary)', margin: '2.5rem 0 1rem' };

export default async function LearnPageView({ params }: Props) {
  const { slug } = await params;
  const page = getLearnPage(slug);
  if (!page) notFound();

  return (
    <main className="app-container" style={{ display: 'block', maxWidth: '800px', margin: '0 auto', padding: '4rem 2rem' }}>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Article',
              headline: page.title,
              description: page.description,
              mainEntityOfPage: `${SITE_URL}/learn/${slug}`,
              publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
            },
            {
              '@type': 'FAQPage',
              mainEntity: page.faqs.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: { '@type': 'Answer', text: f.a },
              })),
            },
          ],
        }}
      />
      <nav aria-label="Breadcrumb" style={{ marginBottom: '1.5rem', fontSize: '0.9rem' }}>
        <Link href="/learn" style={{ color: 'var(--primary)', textDecoration: 'none' }}>← All guides</Link>
      </nav>

      <article style={{ color: 'var(--foreground)', fontSize: '1.1rem', lineHeight: 1.8 }}>
        <h1 style={{ fontSize: '3rem', fontFamily: 'var(--font-cormorant), serif', margin: '0 0 1rem', lineHeight: 1.15 }}>
          {page.title}
        </h1>
        <p>{page.intro}</p>

        {page.sections.map((s) => (
          <section key={s.heading}>
            <h2 style={h2}>{s.heading}</h2>
            {s.paragraphs.map((p) => <p key={p}>{p}</p>)}
            {s.bullets && <ul>{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
          </section>
        ))}

        <section>
          <h2 style={h2}>Frequently asked questions</h2>
          {page.faqs.map((f) => (
            <div key={f.q} style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.2rem', margin: '0 0 0.5rem' }}>{f.q}</h3>
              <p style={{ margin: 0 }}>{f.a}</p>
            </div>
          ))}
        </section>

        <p style={{ marginTop: '2.5rem' }}>
          <Link href={page.tryIt.href} style={{
            background: 'var(--primary)', color: '#000', fontWeight: 700, padding: '0.9rem 1.6rem',
            borderRadius: '8px', textDecoration: 'none', display: 'inline-block',
          }}>
            {page.tryIt.label}
          </Link>
        </p>
      </article>
    </main>
  );
}
