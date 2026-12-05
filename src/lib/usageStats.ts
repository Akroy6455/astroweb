// Usage counters: the shape of the daily Firestore docs and the plain helpers shared by the server
// (src/lib/usage.ts writes them) and the admin Usage page (reads them). No server code here.
//
// One doc per day (India time): stats/usage_YYYY-MM-DD
//   total                  every counted request (AI channels + website calculations)
//   channel.{mcp,api,report,web}
//   source.{chatgpt,claude,...}   who sent an AI request (from the user agent)
//   tool.{name}            MCP / REST tool calls, report.txt kinds, website features
//   mcpClient.{name}       MCP clients that connected (the clientInfo of "initialize")
//   agent.{token}          the product token of each user agent, for anything unrecognised
//   humans.{active,signIns}  signed-in people active that day (each counted once) and sign-ins
// Only the server writes these (Admin SDK); the Firestore rules let admins read stats/*.

import { DateTime } from 'luxon';

export const USAGE_ZONE = 'Asia/Kolkata';
export const usageDay = (at: Date = new Date()) => DateTime.fromJSDate(at, { zone: USAGE_ZONE }).toFormat('yyyy-MM-dd');
export const usageDocId = (day: string) => `usage_${day}`;

export const CHANNELS = [
  { key: 'mcp', label: 'MCP connector' },
  { key: 'api', label: 'REST API' },
  { key: 'report', label: 'Report pages' },
  { key: 'web', label: 'Website' },
] as const;
export type Channel = (typeof CHANNELS)[number]['key'];

// Order matters: the first match wins (ChatGPT's agent strings contain "bot", for example).
export const SOURCES = [
  { key: 'chatgpt', label: 'ChatGPT / OpenAI', match: ['chatgpt', 'openai', 'gptbot', 'oai-searchbot'] },
  { key: 'claude', label: 'Claude', match: ['claude', 'anthropic'] },
  { key: 'gemini', label: 'Gemini / Google', match: ['gemini', 'google'] },
  { key: 'grok', label: 'Grok', match: ['grok', 'xai'] },
  { key: 'perplexity', label: 'Perplexity', match: ['perplexity'] },
  { key: 'otherAi', label: 'Other AI and bots', match: ['copilot', 'bingbot', 'bingpreview', 'mistral', 'deepseek', 'cohere', 'meta-external', 'facebookexternalhit', 'duckassist', 'applebot', 'amazonbot', 'youbot', 'bytespider', 'bot', 'crawler', 'spider', 'mcp'] },
  { key: 'script', label: 'Scripts and tools', match: ['python', 'httpx', 'aiohttp', 'curl', 'wget', 'node', 'undici', 'axios', 'go-http', 'okhttp', 'java', 'postman', 'insomnia', 'powershell', 'ruby', 'php', 'reqwest'] },
  { key: 'browser', label: 'Browsers and unknown', match: [] as string[] },
] as const;
export type Source = (typeof SOURCES)[number]['key'];

/** Who sent the request, from its user agent (and the MCP client name when there is one). */
export function classifySource(userAgent: string | null | undefined, clientName?: string): Source {
  const text = `${clientName ?? ''} ${userAgent ?? ''}`.toLowerCase();
  for (const s of SOURCES) if (s.match.some((m) => text.includes(m))) return s.key;
  return 'browser';
}

/** A short, Firestore-safe key: lower case letters, digits, - and _ only, at most 40 characters. */
export function safeKey(value: string | null | undefined): string {
  const k = (value ?? '').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  return k || 'unknown';
}

/** The product token of a user agent ("ChatGPT-User/1.0; +https://..." -> "chatgpt-user"). */
export function agentToken(userAgent: string | null | undefined): string {
  const ua = (userAgent ?? '').trim();
  if (!ua) return 'none';
  // Browsers (and fetchers dressed as browsers) name themselves "Mozilla/5.0 (...)": look for a bot
  // token inside, otherwise call it a browser.
  if (/^mozilla\//i.test(ua)) {
    const bot = ua.match(/([A-Za-z][\w.-]*(?:bot|user|agent|fetcher|crawler|spider)[\w.-]*)/i);
    return bot ? safeKey(bot[1].replace(/\/.*$/, '')) : 'browser';
  }
  return safeKey(ua.split(/[\s/;(]/)[0]);
}

/** The counts in one daily doc, with every field optional (old docs, partly written days). */
export type UsageDoc = {
  date?: string;
  total?: number;
  channel?: Partial<Record<Channel, number>>;
  source?: Partial<Record<Source, number>>;
  tool?: Record<string, number>;
  mcpClient?: Record<string, number>;
  agent?: Record<string, number>;
  humans?: { active?: number; signIns?: number };
};

/** One request (or one batch of MCP messages) to add to the day's counts. */
export type UsageEvent = {
  channel: Channel;
  /** Requests in this event (an MCP batch can carry several tool calls). Defaults to 1. */
  count?: number;
  tools?: string[];
  userAgent?: string | null;
  /** The MCP clientInfo name, for "initialize". */
  mcpClient?: string;
};

/** The nested increments for one event, as plain numbers (usage.ts turns them into Firestore increments). */
export function eventCounts(e: UsageEvent): { total: number; channel: Record<string, number>; source?: Record<string, number>; tool: Record<string, number>; mcpClient?: Record<string, number>; agent?: Record<string, number> } {
  const n = Math.max(0, e.count ?? 1);
  const tool: Record<string, number> = {};
  for (const t of e.tools ?? []) tool[safeKey(t)] = (tool[safeKey(t)] ?? 0) + 1;
  const out: ReturnType<typeof eventCounts> = { total: n, channel: { [e.channel]: n }, tool };
  if (e.channel !== 'web') {
    // Website calculations come from people in a browser; AI channels get a source.
    const source = classifySource(e.userAgent, e.mcpClient);
    if (n) {
      out.source = { [source]: n };
      out.agent = { [agentToken(e.userAgent)]: n };
    }
  }
  if (e.mcpClient) out.mcpClient = { [safeKey(e.mcpClient)]: 1 };
  return out;
}
