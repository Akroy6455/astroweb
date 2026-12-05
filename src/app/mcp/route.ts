// Tara Nirnay MCP server: lets AI assistants (Claude, ChatGPT and others)
// calculate Vedic charts, dashas, Tara Nirnay and Timing of Events.
// Endpoint: https://taranirnay.com/mcp (Streamable HTTP, read-only, no login).
// The tools themselves are defined in src/lib/aiTools.ts.

import { createMcpHandler } from 'mcp-handler';
import { AI_TOOLS, SERVER_INSTRUCTIONS, runTool } from '@/lib/aiTools';
import { AI_PROMPTS, AI_RESOURCES } from '@/lib/aiPrompts';
import { CHART_APP_HTML, CHART_APP_MIME, CHART_APP_URI } from '@/lib/mcpChartApp';
import { clientIp, rateLimited } from '@/lib/rateLimit';
import { recordUsage } from '@/lib/usage';

// MCP Apps (io.modelcontextprotocol/ui): tools with chartApp point hosts to the
// interactive chart. The flat 'ui/resourceUri' key is the older form some hosts read.
const chartAppMeta = { ui: { resourceUri: CHART_APP_URI }, 'ui/resourceUri': CHART_APP_URI };

export const maxDuration = 60;

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

const mcpHandler = createMcpHandler(
  (server) => {
    for (const tool of AI_TOOLS) {
      server.registerTool(
        tool.name,
        {
          title: tool.title, description: tool.description, inputSchema: tool.input, outputSchema: tool.output, annotations: readOnly,
          ...(tool.chartApp ? { _meta: chartAppMeta } : {}),
        },
        async (args) => {
          const out = await runTool(tool, args);
          // structuredContent for clients that read the outputSchema; the same JSON as text for the rest
          return out.ok
            ? { content: [{ type: 'text' as const, text: JSON.stringify(out.result) }], structuredContent: out.result as Record<string, unknown> }
            : { isError: true, content: [{ type: 'text' as const, text: out.message }] };
        },
      );
    }

    // Ready-made requests (shown by clients as actions or slash commands)
    for (const prompt of AI_PROMPTS) {
      server.registerPrompt(
        prompt.name,
        { title: prompt.title, description: prompt.description, argsSchema: prompt.args },
        (args) => ({
          description: prompt.description,
          messages: [{ role: 'user' as const, content: { type: 'text' as const, text: prompt.text(args as Record<string, string | undefined>) } }],
        }),
      );
    }

    // The interactive chart page (MCP App), rendered by the host in a sandboxed iframe
    server.registerResource(
      'chart-app',
      CHART_APP_URI,
      { title: 'Tara Nirnay interactive chart', description: 'Interactive chart for get_tara_nirnay and the Timing of Events tools (MCP Apps).', mimeType: CHART_APP_MIME },
      async (uri) => ({ contents: [{ uri: uri.href, mimeType: CHART_APP_MIME, text: CHART_APP_HTML, _meta: { ui: { prefersBorder: true } } }] }),
    );

    // Reference documents
    for (const res of AI_RESOURCES) {
      server.registerResource(
        res.name,
        res.uri,
        { title: res.title, description: res.description, mimeType: res.mimeType },
        async (uri) => ({ contents: [{ uri: uri.href, mimeType: res.mimeType, text: res.text() }] }),
      );
    }
  },
  {
    serverInfo: { name: 'tara-nirnay', version: '1.4.0' },
    instructions: SERVER_INSTRUCTIONS,
  },
);

/** Counts the tool calls in a POST body (one JSON-RPC message or a batch) and the client that connected. */
async function countMcp(req: Request) {
  try {
    const body: unknown = await req.clone().json();
    const messages = (Array.isArray(body) ? body : [body]) as { method?: string; params?: { name?: unknown; clientInfo?: { name?: unknown } } }[];
    const tools = messages.filter((m) => m?.method === 'tools/call').map((m) => String(m.params?.name ?? 'unknown'));
    const init = messages.find((m) => m?.method === 'initialize');
    const mcpClient = typeof init?.params?.clientInfo?.name === 'string' ? init.params.clientInfo.name : undefined;
    if (tools.length || mcpClient) recordUsage({ channel: 'mcp', count: tools.length, tools, userAgent: req.headers.get('user-agent'), mcpClient });
  } catch {
    // Not JSON: the MCP handler answers it; nothing to count.
  }
}

// 60 MCP requests per minute per IP address (per server instance)
async function handler(req: Request) {
  if (req.method === 'POST') {
    const wait = rateLimited(`mcp:${clientIp(req)}`, 60);
    if (wait !== null) {
      return new Response(JSON.stringify({ error: `Too many requests. Try again in ${wait} seconds.` }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Retry-After': String(wait) },
      });
    }
    await countMcp(req);
  }
  return mcpHandler(req);
}

export { handler as GET, handler as POST, handler as DELETE };
