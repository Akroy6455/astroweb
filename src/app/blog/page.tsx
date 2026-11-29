import { listBlogPosts } from '@/lib/serverBlog';
import Link from 'next/link';
import { Metadata } from 'next';
import { socialMeta } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Learn about advanced astrology calculations, Dasha tracking, and Planetary Transits.',
  ...socialMeta({
    url: '/blog',
    title: 'Tara Nirnay Blog',
    description: 'Learn about advanced astrology calculations, Dasha tracking, and Planetary Transits.',
  }),
};

// Re-check for new posts every minute instead of only at build time.
export const revalidate = 60;

async function getPosts() {
  const posts = await listBlogPosts();
  return posts.map(({ slug, ...frontmatter }) => ({ slug, frontmatter }));
}

export default async function BlogIndex() {
  const posts = await getPosts();

  return (
    <main className="app-container" style={{ display: 'block', maxWidth: '800px', margin: '0 auto', padding: '4rem 2rem' }}>
      <h1 style={{ fontSize: '3rem', fontFamily: 'var(--font-cormorant), serif', color: 'var(--primary)', marginBottom: '1rem' }}>Tara Nirnay Blog</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: '3rem', fontSize: '1.1rem' }}>
        Deep dives into Vedic Astrology, Transit Weighted Net Dasha Flow, and Panchang.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {posts.map((post, index) => (
          <div key={index} style={{ 
            background: 'var(--card-bg)', 
            border: '1px solid var(--border)', 
            padding: '2rem', 
            borderRadius: '16px',
            transition: 'transform 0.2s',
            cursor: 'pointer'
          }}>
            <Link href={`/blog/${post.slug}`} style={{ textDecoration: 'none' }}>
              <div style={{ fontSize: '0.9rem', color: 'var(--primary)', marginBottom: '0.5rem' }}>{post.frontmatter.date}</div>
              <h2 style={{ fontSize: '1.8rem', margin: '0 0 1rem 0', color: 'var(--foreground)' }}>{post.frontmatter.title}</h2>
              <p style={{ color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
                {post.frontmatter.description}
              </p>
              <div style={{ marginTop: '1.5rem', fontWeight: 600, color: 'var(--primary)' }}>Read Article →</div>
            </Link>
          </div>
        ))}
      </div>
    </main>
  );
}
