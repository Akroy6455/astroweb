// Tara Nirnay MCP server: lets AI assistants (Claude, ChatGPT and others)
// calculate Vedic charts, dashas, Tara Nirnay and Timing of Events.
// Endpoint: https://taranirnay.com/mcp (Streamable HTTP, read-only, no login).

import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import {
  AYANAMSHAS, TIMING_QUESTIONS, UserFacingError, chartLinkFor, getChart, getTaraNirnay, placeText,
  resolveLocation, summarizeChart, summarizeDasha, summarizePanchang, summarizeTaraNirnay, summarizeTiming,
  type BirthInput,
} from '@/lib/astroService';
import { resolvePlace } from '@/lib/places';
import { clientIp, rateLimited } from '@/lib/rateLimit';

export const maxDuration = 60;

const INSTRUCTIONS = `Tara Nirnay calculates Vedic (Jyotish) astrology with the Swiss Ephemeris: birth charts, Vimshottari dashas, Panchang, and two original tools from taranirnay.com:
- Tara Dasha Nirnay / Net Dasha Flow (get_tara_nirnay): scores how favourable each dasha period is, month by month, from -100 to +100.
- Uttar / Timing of Events (get_timing_of_events): finds the best months for a job, wealth or a generally good period.

How to use:
1. You need the birth date, the local birth time (24-hour) and the birth place. Ask for anything missing; if the time is unknown, say results will be less reliable.
2. Pass the city as "place" (add the country when the name is common, e.g. "London, GB"), or pass lat/lon. If a place is ambiguous the tool says so; ask the person which one.
3. Every result includes a chartLink. Share it so the person can see the full chart and graphs on taranirnay.com.
Results are astrological indications, not certainties. Default ayanamsha is Raman (the website's default); others can be chosen.`;

// Birth details shared by most tools
const birthShape = {
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Birth date, YYYY-MM-DD'),
  time: z.string().regex(/^\d{1,2}:\d{2}(:\d{2})?$/).describe('Local birth time at the birth place, 24-hour HH:MM or HH:MM:SS'),
  place: z.string().max(120).optional().describe('Birth city, optionally with region/country, e.g. "Delhi", "London, GB". Not needed if lat/lon are given.'),
  lat: z.number().min(-90).max(90).optional().describe('Birth latitude (decimal degrees). Use with lon instead of place.'),
  lon: z.number().min(-180).max(180).optional().describe('Birth longitude (decimal degrees, east positive).'),
  tz: z.string().max(64).optional().describe('IANA timezone such as Asia/Kolkata. Looked up automatically if omitted.'),
  name: z.string().max(80).optional().describe('Optional name for the chart'),
  ayanamsha: z.enum(AYANAMSHAS).optional().describe('Ayanamsha (default Raman, as on the website). Lahiri is the most common in India.'),
};

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

const asBirth = (a: Record<string, unknown>): BirthInput => ({
  date: a.date as string,
  time: a.time as string,
  place: a.place as string | undefined,
  lat: a.lat as number | undefined,
  lon: a.lon as number | undefined,
  tz: a.tz as string | undefined,
  name: a.name as string | undefined,
  ayanamsha: a.ayanamsha as BirthInput['ayanamsha'],
});

/** Runs a tool body, turning results and errors into MCP tool responses. */
function run<T>(fn: () => T) {
  try {
    const result = fn();
    return { content: [{ type: 'text' as const, text: JSON.stringify(result) }] };
  } catch (err) {
    const message = err instanceof UserFacingError ? err.message : 'The calculation failed. Check the birth details and try again.';
    if (!(err instanceof UserFacingError)) console.error('MCP tool error:', err);
    return { isError: true, content: [{ type: 'text' as const, text: message }] };
  }
}

const mcpHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      'find_place',
      {
        title: 'Find a birth place',
        description: 'Look up a city to get its coordinates and timezone. Use it when a place name may be ambiguous, or to confirm the place before calculating.',
        inputSchema: z.object({ query: z.string().min(2).max(120).describe('City name, optionally with region/country, e.g. "Springfield, IL, US"') }),
        annotations: readOnly,
      },
      async ({ query }) =>
        run(() => {
          const r = resolvePlace(query);
          if (r.ok) return { match: placeText(r.place) };
          if (r.reason === 'ambiguous') return { ambiguous: true, candidates: r.candidates.map(placeText), hint: 'Ask which one; add the country code, e.g. "London, GB".' };
          return { found: false, hint: 'Try a nearby larger city, or use latitude/longitude.' };
        }),
    );

    server.registerTool(
      'get_birth_chart',
      {
        title: 'Vedic birth chart (Kundli)',
        description: 'Calculate a Vedic birth chart: ascendant and planets with sign, degree, nakshatra and pada, house, navamsha and retrograde status, the Panchang at birth, and the currently running Vimshottari dasha. Includes a chartLink to view it on taranirnay.com.',
        inputSchema: z.object(birthShape),
        annotations: readOnly,
      },
      async (args) =>
        run(() => {
          const b = asBirth(args);
          return summarizeChart(b, getChart(b));
        }),
    );

    server.registerTool(
      'get_dasha_periods',
      {
        title: 'Vimshottari dasha periods',
        description: 'List Vimshottari Mahadasha periods with their Antardashas between a start date and a number of years ahead, and the dasha running today.',
        inputSchema: z.object({
          ...birthShape,
          from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Start of the window, YYYY-MM-DD (default today)'),
          years: z.number().int().min(1).max(120).optional().describe('Years to cover (default 20)'),
        }),
        annotations: readOnly,
      },
      async (args) =>
        run(() => {
          const b = asBirth(args);
          return summarizeDasha(b, getChart(b), args.from, args.years ?? 20);
        }),
    );

    server.registerTool(
      'get_tara_nirnay',
      {
        title: 'Tara Dasha Nirnay (Net Dasha Flow)',
        description: 'Tara Nirnay\'s Net Dasha Flow: how favourable the running dasha periods are, from -100 to +100, weighted by transits. Returns the score now, the Mahadasha/Antardasha periods with their scores, a month-by-month score, the best windows and the hardest months. Use for "how will the coming years be" questions.',
        inputSchema: z.object({
          ...birthShape,
          from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('First month of the window, YYYY-MM-DD (default this month)'),
          months: z.number().int().min(1).max(120).optional().describe('Months to cover (default 24)'),
        }),
        annotations: readOnly,
      },
      async (args) =>
        run(() => {
          const b = asBirth(args);
          return summarizeTaraNirnay(b, getTaraNirnay(b), args.from, args.months ?? 24);
        }),
    );

    server.registerTool(
      'get_timing_of_events',
      {
        title: 'Timing of Events (Uttar)',
        description: 'Answer "when" questions with Tara Nirnay\'s Uttar method: best months for getting a job or career progress (job), gaining wealth (wealth), or a generally good period (goodTime). Returns the best windows and a month-by-month score. Marriage, moving abroad and health are not supported yet.',
        inputSchema: z.object({
          ...birthShape,
          question: z.enum(TIMING_QUESTIONS).describe('job, wealth or goodTime'),
          from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('First month to search, YYYY-MM-DD (default this month)'),
          months: z.number().int().min(1).max(120).optional().describe('Months to search (default 36)'),
        }),
        annotations: readOnly,
      },
      async (args) =>
        run(() => {
          const b = asBirth(args);
          return summarizeTiming(b, getTaraNirnay(b), args.question, args.from, args.months ?? 36);
        }),
    );

    server.registerTool(
      'get_panchang',
      {
        title: 'Panchang',
        description: 'Panchang for a date, time and place: weekday, tithi, nakshatra, yoga, karana, Sun and Moon signs and the ascendant. Defaults to now.',
        inputSchema: z.object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('YYYY-MM-DD (default today at the place)'),
          time: z.string().regex(/^\d{1,2}:\d{2}(:\d{2})?$/).optional().describe('Local time HH:MM (default now at the place)'),
          place: birthShape.place,
          lat: birthShape.lat,
          lon: birthShape.lon,
          tz: birthShape.tz,
        }),
        annotations: readOnly,
      },
      async (args) =>
        run(() => {
          const loc = resolveLocation({ date: '', time: '', place: args.place, lat: args.lat, lon: args.lon, tz: args.tz });
          const now = new Date().toLocaleString('sv-SE', { timeZone: loc.tz }); // "YYYY-MM-DD HH:MM:SS"
          return summarizePanchang(args.date ?? now.slice(0, 10), args.time ?? now.slice(11, 16), loc);
        }),
    );

    server.registerTool(
      'get_chart_link',
      {
        title: 'Link to a chart on taranirnay.com',
        description: 'Build a link that opens taranirnay.com with this chart already calculated, optionally on a given tab (dasha, taranirnay, uttar...) and Timing of Events question.',
        inputSchema: z.object({
          ...birthShape,
          tab: z.enum(['D1', 'Panchang', 'Ashtakavarga', 'Strength', 'Transit', 'Awasthas', 'Dasha', 'TaraNirnay', 'Uttar', 'Yog']).optional(),
          question: z.enum(TIMING_QUESTIONS).optional().describe('Opens the Uttar tab with this question'),
        }),
        annotations: readOnly,
      },
      async (args) =>
        run(() => {
          const b = asBirth(args);
          return { chartLink: chartLinkFor(b, resolveLocation(b), args.question ? 'Uttar' : args.tab, args.question) };
        }),
    );
  },
  {
    serverInfo: { name: 'tara-nirnay', version: '1.0.0' },
    instructions: INSTRUCTIONS,
  },
);

// 60 MCP requests per minute per IP address (per server instance)
async function handler(req: Request) {
  if (req.method === 'POST') {
    const wait = rateLimited(clientIp(req), 60);
    if (wait !== null) {
      return new Response(JSON.stringify({ error: `Too many requests. Try again in ${wait} seconds.` }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Retry-After': String(wait) },
      });
    }
  }
  return mcpHandler(req);
}

export { handler as GET, handler as POST, handler as DELETE };
