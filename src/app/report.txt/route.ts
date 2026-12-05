// /report.txt?date=YYYY-MM-DD&time=HH:MM&place=City: the /report page as
// plain text (Markdown tables), for AI fetchers that prefer text.

import { buildReport, readParams, reportText } from '@/lib/report';
import { clientIp, rateLimited } from '@/lib/rateLimit';
import { recordUsage } from '@/lib/usage';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const HEADERS = {
  'Content-Type': 'text/plain; charset=utf-8',
  'X-Robots-Tag': 'noindex',
  'Access-Control-Allow-Origin': '*',
};

export async function GET(req: Request) {
  const args = readParams(new URL(req.url).searchParams);
  if (args.date && args.time) {
    const wait = rateLimited(`report:${clientIp(req)}`, 60);
    if (wait !== null) {
      return new Response(`Too many requests. Try again in ${wait} seconds.\n`, { status: 429, headers: { ...HEADERS, 'Retry-After': String(wait), 'Cache-Control': 'no-store' } });
    }
  }
  const out = await buildReport(args);
  // Requests with birth details only (the bare address is the usage guide). CDN-cached repeats of the
  // same address within the hour don't reach this code, so they aren't counted.
  if (args.date && args.time) {
    const kind = out.kind === 'error' ? 'report_needs_check' : args.ask || args.d || args.t ? 'report_custom_question' : 'report';
    recordUsage({ channel: 'report', tools: [kind], userAgent: req.headers.get('user-agent') });
  }
  // A place or detail that needs checking is answered with 200: AI fetchers drop the body of a 4xx
  // response, and the text tells the assistant what to ask the person. Server errors keep their status.
  const status = out.kind === 'error' && out.status >= 500 ? out.status : 200;
  return new Response(reportText(out), {
    status,
    // Results depend on today's date (the running dasha, the coming months), so cache briefly
    headers: { ...HEADERS, 'Cache-Control': out.kind === 'report' ? 'public, max-age=0, s-maxage=3600' : 'no-store' },
  });
}
