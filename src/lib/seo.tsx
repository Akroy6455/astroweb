// Shared SEO constants and helpers.

export const SITE_URL = 'https://taranirnay.com';
export const SITE_NAME = 'Tara Nirnay';
export const SITE_TAGLINE = 'Vedic Astrology Charts, Dasha & Transits';
export const SITE_DESCRIPTION =
  'Free Vedic astrology calculator: birth charts, divisional charts, Vimshottari dasha, panchang, ashtakavarga, shadbala and transit timing with the Tara Nirnay Net Dasha Flow system.';

const OG_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} – ${SITE_TAGLINE}`,
};

/**
 * Open Graph + Twitter tags for a page. A page that sets its own `openGraph`
 * replaces the site-wide one entirely, so the shared image and site name are
 * repeated here.
 */
export function socialMeta(opts: {
  url: string;
  title: string;
  description?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
}) {
  const { url, title, description, type = 'website', publishedTime } = opts;
  return {
    alternates: { canonical: url },
    openGraph: {
      type,
      url,
      title,
      description,
      siteName: SITE_NAME,
      locale: 'en_IN',
      images: [OG_IMAGE],
      ...(type === 'article' && publishedTime ? { publishedTime } : {}),
    },
    twitter: { card: 'summary_large_image' as const, title, description, images: [OG_IMAGE.url] },
  };
}

/**
 * Renders a JSON-LD <script>. `<` is escaped so text from the database
 * (e.g. a blog title) can never close the script tag early.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
