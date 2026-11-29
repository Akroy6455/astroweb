import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getBlogPost, listBlogPosts } from '@/lib/serverBlog';
import { MDXRemote } from 'next-mdx-remote/rsc';
import Link from 'next/link';
import BlogInteractions from '@/components/BlogInteractions';
import { JsonLd, SITE_NAME, SITE_URL, socialMeta } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };

// Posts known at build time are pre-rendered; posts added later are rendered
// on first request and cached (see `revalidate`).
export const dynamicParams = true;
export const revalidate = 60; // Revalidate every minute

export async function generateStaticParams() {
  const posts = await listBlogPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

// One Firestore read per request, shared by generateMetadata and the page.
const getPost = cache(getBlogPost);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPost(slug);
  if (!data) return { title: 'Post not found' };

  return {
    title: data.title,
    description: data.description,
    ...socialMeta({
      url: `/blog/${slug}`,
      title: data.title,
      description: data.description,
      type: 'article',
      publishedTime: data.date,
    }),
  };
}

export default async function BlogPost({ params }: Props) {
  const { slug } = await params;
  const data = await getPost(slug);

  if (!data) notFound();

  return (
    <main className="app-container" style={{ display: 'block', maxWidth: '800px', margin: '0 auto', padding: '4rem 2rem' }}>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: data.title,
          description: data.description,
          ...(data.date ? { datePublished: data.date } : {}),
          ...(data.updatedAt ? { dateModified: data.updatedAt } : {}),
          mainEntityOfPage: `${SITE_URL}/blog/${slug}`,
          publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
        }}
      />
      <Link href="/blog" style={{ color: 'var(--primary)', textDecoration: 'none', marginBottom: '2rem', display: 'inline-block' }}>
        ← Back to Blog
      </Link>

      <article style={{ color: 'var(--foreground)' }}>
        <header style={{ marginBottom: '3rem', borderBottom: '1px solid var(--border)', paddingBottom: '2rem' }}>
          <div style={{ color: 'var(--primary)', fontWeight: 600, marginBottom: '1rem' }}>{data.date}</div>
          <h1 style={{ fontSize: '3.5rem', fontFamily: 'var(--font-cormorant), serif', margin: '0 0 1rem 0' }}>{data.title}</h1>
          <p style={{ fontSize: '1.2rem', color: 'var(--text-muted)' }}>{data.description}</p>
        </header>

        <div className="prose prose-invert" style={{ fontSize: '1.1rem', lineHeight: 1.8 }}>
          <MDXRemote source={data.content || ''} />
        </div>

        <BlogInteractions slug={slug} initialLikes={data.likes || 0} />
      </article>
    </main>
  );
}
