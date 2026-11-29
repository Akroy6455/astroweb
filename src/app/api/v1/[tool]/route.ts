// REST version of the AI tools, for ChatGPT Custom GPT actions and other
// HTTP clients: GET /api/v1/<path>?date=...&time=...&place=...
// Spec: /openapi.json. Tools are defined in src/lib/aiTools.ts.

import { AI_TOOLS, runTool } from '@/lib/aiTools';
import { clientIp, rateLimited } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS, ...extra },
  });

// Query strings are text; turn numeric fields into numbers before validating.
const NUMERIC = new Set(['lat', 'lon', 'years', 'months']);

export async function GET(req: Request, { params }: { params: Promise<{ tool: string }> }) {
  const { tool: path } = await params;
  const tool = AI_TOOLS.find((t) => t.path === path);
  if (!tool) return json({ error: `Unknown endpoint. Use one of: ${AI_TOOLS.map((t) => t.path).join(', ')}` }, 404);

  const wait = rateLimited(`api:${clientIp(req)}`, 60);
  if (wait !== null) return json({ error: `Too many requests. Try again in ${wait} seconds.` }, 429, { 'Retry-After': String(wait) });

  const args: Record<string, unknown> = {};
  for (const [key, value] of new URL(req.url).searchParams) {
    if (value === '') continue;
    args[key] = NUMERIC.has(key) && !Number.isNaN(Number(value)) ? Number(value) : value;
  }

  const out = runTool(tool, args);
  return out.ok ? json(out.result) : json({ error: out.message }, out.status);
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
