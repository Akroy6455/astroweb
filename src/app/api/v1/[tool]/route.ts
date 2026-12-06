// REST version of the AI tools, for ChatGPT Custom GPT actions and other
// HTTP clients:
//   GET  /api/v1/<path>?date=...&time=...&place=...   (tools with simple inputs)
//   POST /api/v1/<path>  with a JSON body               (any tool; needed for custom-timing)
// Spec: /openapi.json. Tools are defined in src/lib/aiTools.ts.

import { AI_TOOLS, runTool, type AiTool } from '@/lib/aiTools';
import { clientIp, rateLimited } from '@/lib/rateLimit';
import { recordUsage } from '@/lib/usage';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS, ...extra },
  });

// Query strings are text; turn numeric fields into numbers before validating.
const NUMERIC = new Set(['lat', 'lon', 'years', 'months', 'days', 'count', 'degree', 'eventLat', 'eventLon', 'fromYear', 'toYear', 'partnerLat', 'partnerLon', 'top']);
const BOOLEAN = new Set(['strict']);

async function prepare(req: Request, params: Promise<{ tool: string }>): Promise<{ tool: AiTool } | { error: Response }> {
  const { tool: path } = await params;
  const tool = AI_TOOLS.find((t) => t.path === path);
  if (!tool) return { error: json({ error: `Unknown endpoint. Use one of: ${AI_TOOLS.map((t) => t.path).join(', ')}` }, 404) };
  const wait = rateLimited(`api:${clientIp(req)}`, 60);
  if (wait !== null) return { error: json({ error: `Too many requests. Try again in ${wait} seconds.` }, 429, { 'Retry-After': String(wait) }) };
  recordUsage({ channel: 'api', tools: [tool.name], userAgent: req.headers.get('user-agent') });
  return { tool };
}

export async function GET(req: Request, { params }: { params: Promise<{ tool: string }> }) {
  const p = await prepare(req, params);
  if ('error' in p) return p.error;

  const args: Record<string, unknown> = {};
  for (const [key, value] of new URL(req.url).searchParams) {
    if (value === '') continue;
    if (key === 'question' && value.trim().startsWith('{')) {
      try { args[key] = JSON.parse(value); } catch { return json({ error: 'question must be valid JSON' }, 400); }
      continue;
    }
    if (key === 'houses') {
      // houses=7,2,11
      args[key] = value.split(',').map((h) => Number(h.trim()));
      continue;
    }
    if (BOOLEAN.has(key) && (value === 'true' || value === 'false')) {
      args[key] = value === 'true';
      continue;
    }
    args[key] = NUMERIC.has(key) && !Number.isNaN(Number(value)) ? Number(value) : value;
  }

  const out = await runTool(p.tool, args);
  return out.ok ? json(out.result) : json({ error: out.message }, out.status);
}

export async function POST(req: Request, { params }: { params: Promise<{ tool: string }> }) {
  const p = await prepare(req, params);
  if ('error' in p) return p.error;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Send a JSON object as the request body.' }, 400);
  }
  const out = await runTool(p.tool, body ?? {});
  return out.ok ? json(out.result) : json({ error: out.message }, out.status);
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
