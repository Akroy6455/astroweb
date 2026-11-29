import { MetadataRoute } from 'next';
import { listBlogPosts } from '@/lib/serverBlog';
import { SITE_URL } from '@/lib/seo';
import { TRANSIT_PAGES } from '@/lib/transitPages';
import { LEARN_PAGES } from '@/lib/learnPages';

export const revalidate = 3600; // Pick up new blog posts hourly

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/blog`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/transit`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/learn`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/ai`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    ...LEARN_PAGES.map((p) => ({
      url: `${SITE_URL}/learn/${p.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];

  // Blog posts
  for (const post of await listBlogPosts()) {
    const lastEdit = post.updatedAt || post.date;
    const published = lastEdit ? new Date(lastEdit) : undefined;
    routes.push({
      url: `${SITE_URL}/blog/${post.slug}`,
      ...(published && !isNaN(published.getTime()) ? { lastModified: published } : {}),
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  // Transit pages
  for (const page of TRANSIT_PAGES) {
    routes.push({ url: `${SITE_URL}/transit/${page.slug}`, changeFrequency: 'monthly', priority: 0.6 });
  }

  return routes;
}
