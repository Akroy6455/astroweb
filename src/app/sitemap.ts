import { MetadataRoute } from 'next';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebaseClient';
import { SITE_URL } from '@/lib/seo';
import { TRANSIT_PAGES } from '@/lib/transitPages';

export const revalidate = 3600; // Pick up new blog posts hourly

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/blog`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/transit`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
  ];

  // Blog posts (skip docs that only hold a like counter)
  try {
    const snap = await getDocs(collection(db, 'blogs'));
    snap.forEach((d) => {
      const data = d.data();
      if (!data.title) return;
      const published = data.date ? new Date(data.date) : undefined;
      routes.push({
        url: `${SITE_URL}/blog/${d.id}`,
        ...(published && !isNaN(published.getTime()) ? { lastModified: published } : {}),
        changeFrequency: 'monthly',
        priority: 0.7,
      });
    });
  } catch (e) {
    console.error('Sitemap blog error', e);
  }

  // Transit pages
  for (const page of TRANSIT_PAGES) {
    routes.push({ url: `${SITE_URL}/transit/${page.slug}`, changeFrequency: 'monthly', priority: 0.6 });
  }

  return routes;
}
