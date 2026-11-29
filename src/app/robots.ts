import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

const disallow = ['/admin', '/api/'];

// AI assistants and AI search crawlers, named explicitly so it's clear they
// are welcome. A crawler that matches a named group ignores the '*' group, so
// each group repeats the same disallow list.
const AI_CRAWLERS = [
  // Answer and search bots (fetch pages to answer a user's question)
  'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User',
  // Model-training crawlers (help future AI models learn about Tara Nirnay)
  'GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow },
      { userAgent: AI_CRAWLERS, allow: '/', disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
