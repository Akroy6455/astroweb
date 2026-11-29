// The AI tools, defined once and served two ways:
//   - MCP server at /mcp (Claude, ChatGPT connectors, other MCP clients)
//   - REST API at /api/v1/<path> with an OpenAPI spec at /openapi.json
//     (ChatGPT Custom GPT actions and other HTTP clients)

import 'server-only';
import { z } from 'zod';
import {
  AYANAMSHAS, TIMING_QUESTIONS, UserFacingError, chartLinkFor, getChart, getTaraNirnay, placeText,
  resolveLocation, summarizeChart, summarizeCustomTiming, summarizeDasha, summarizePanchang, summarizeTaraNirnay, summarizeTaraNirnayYears, summarizeTiming,
  type BirthInput,
} from '@/lib/astroService';
import { resolvePlace } from '@/lib/places';
import { DASHA_LEVELS, REFERENCE_TYPES, RELATIONS } from '@/lib/customTiming';
import { describeTimingMethod } from '@/lib/timingMethod';
import type { CustomQuestion } from '@/lib/timing_engine';

export const SERVER_INSTRUCTIONS = `Tara Nirnay calculates Vedic (Jyotish) astrology with the Swiss Ephemeris: birth charts, Vimshottari dashas, Panchang, and two original tools from taranirnay.com:
- Tara Dasha Nirnay / Net Dasha Flow (get_tara_nirnay): scores how favourable each dasha period is, month by month, from -100 to +100. get_tara_nirnay_years gives the same per year over the whole life, with the best and worst years.
- Uttar / Timing of Events (get_timing_of_events): finds the best months for a job, wealth or a generally good period.

How to use:
1. You need the birth date, the local birth time (24-hour) and the birth place. Ask for anything missing; if the time is unknown, say results will be less reliable.
2. Pass the city as "place" (add the country when the name is common, e.g. "London, GB"), or pass lat/lon. If a place is ambiguous the tool says so; ask the person which one.
3. Every result includes a chartLink. Share it so the person can see the full chart and graphs on taranirnay.com.
4. Scores are clipped at ±100 like the website graph; compare uncappedScore when months tie at 100. baseDashaScore, multipliers (total and each part) and factors explain why a month scores as it does.
5. For any other "when" question (marriage, travel, property, children...), call get_timing_method once to learn how the multipliers and rules work, design a custom question in that format, and run it with get_timing_of_custom_question. Tell the person which rules you used and that they are your design, not a built-in Tara Nirnay question.
Results are astrological indications, not certainties. Default ayanamsha is Raman (the website's default); others can be chosen.`;

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const TIME = z.string().regex(/^\d{1,2}:\d{2}(:\d{2})?$/);

const placeFields = {
  place: z.string().max(120).optional().describe('Birth city, optionally with region/country, e.g. "Delhi", "London, GB". Not needed if lat/lon are given.'),
  lat: z.number().min(-90).max(90).optional().describe('Birth latitude (decimal degrees). Use with lon instead of place.'),
  lon: z.number().min(-180).max(180).optional().describe('Birth longitude (decimal degrees, east positive).'),
  tz: z.string().max(64).optional().describe('IANA timezone such as Asia/Kolkata. Looked up automatically if omitted.'),
};

const birthFields = {
  date: DATE.describe('Birth date, YYYY-MM-DD'),
  time: TIME.describe('Local birth time at the birth place, 24-hour HH:MM or HH:MM:SS'),
  ...placeFields,
  name: z.string().max(80).optional().describe('Optional name for the chart'),
  ayanamsha: z.enum(AYANAMSHAS).optional().describe('Ayanamsha (default Raman, as on the website). Lahiri is the most common in India.'),
};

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

export type AiTool = {
  /** MCP tool name */
  name: string;
  /** REST path: /api/v1/<path> */
  path: string;
  title: string;
  description: string;
  input: z.ZodObject<z.ZodRawShape>;
  run: (args: Record<string, unknown>) => unknown;
};

export const AI_TOOLS: AiTool[] = [
  {
    name: 'find_place',
    path: 'place',
    title: 'Find a birth place',
    description: 'Look up a city to get its coordinates and timezone. Use it when a place name may be ambiguous, or to confirm the place before calculating.',
    input: z.object({ query: z.string().min(2).max(120).describe('City name, optionally with region/country, e.g. "Springfield, IL, US"') }),
    run: (a) => {
      const r = resolvePlace(a.query as string);
      if (r.ok) return { match: placeText(r.place) };
      if (r.reason === 'ambiguous') return { ambiguous: true, candidates: r.candidates.map(placeText), hint: 'Ask which one; add the country code, e.g. "London, GB".' };
      return { found: false, hint: 'Try a nearby larger city, or use latitude/longitude.' };
    },
  },
  {
    name: 'get_birth_chart',
    path: 'chart',
    title: 'Vedic birth chart (Kundli)',
    description: 'Calculate a Vedic birth chart: ascendant and planets with sign, degree, nakshatra and pada, house, navamsha and retrograde status, the Panchang at birth, and the currently running Vimshottari dasha. Includes a chartLink to view it on taranirnay.com.',
    input: z.object(birthFields),
    run: (a) => {
      const b = asBirth(a);
      return summarizeChart(b, getChart(b));
    },
  },
  {
    name: 'get_dasha_periods',
    path: 'dasha',
    title: 'Vimshottari dasha periods',
    description: 'List Vimshottari Mahadasha periods with their Antardashas between a start date and a number of years ahead, and the dasha running today.',
    input: z.object({
      ...birthFields,
      from: DATE.optional().describe('Start of the window, YYYY-MM-DD (default today)'),
      years: z.number().int().min(1).max(120).optional().describe('Years to cover (default 20)'),
    }),
    run: (a) => {
      const b = asBirth(a);
      return summarizeDasha(b, getChart(b), a.from as string | undefined, (a.years as number | undefined) ?? 20);
    },
  },
  {
    name: 'get_tara_nirnay',
    path: 'tara-nirnay',
    title: 'Tara Dasha Nirnay (Net Dasha Flow)',
    description: 'Tara Nirnay\'s Net Dasha Flow: how favourable the running dasha periods are, from -100 to +100, weighted by transits. Returns the score now, the Mahadasha/Antardasha periods with their scores, a month-by-month score, the best windows and the hardest months. Use for "how will the coming years be" questions.',
    input: z.object({
      ...birthFields,
      from: DATE.optional().describe('First month of the window, YYYY-MM-DD (default this month)'),
      months: z.number().int().min(1).max(120).optional().describe('Months to cover (default 24)'),
    }),
    run: (a) => {
      const b = asBirth(a);
      return summarizeTaraNirnay(b, getTaraNirnay(b), a.from as string | undefined, (a.months as number | undefined) ?? 24);
    },
  },
  {
    name: 'get_tara_nirnay_years',
    path: 'tara-nirnay-years',
    title: 'Tara Nirnay year by year (best and worst years)',
    description: 'Tara Nirnay\'s Net Dasha Flow averaged per calendar year over the whole life: average score, uncapped score, base dasha score and transit multiplier for every year, with the best and hardest years (ranked by multiplier and by uncapped score) and the best and hardest years ahead. Use for "what are my best and worst years" questions.',
    input: z.object({
      ...birthFields,
      fromYear: z.number().int().min(1800).max(2200).optional().describe('First year (default the birth year)'),
      toYear: z.number().int().min(1800).max(2200).optional().describe('Last year (default birth year + 100)'),
    }),
    run: (a) => {
      const b = asBirth(a);
      return summarizeTaraNirnayYears(b, getTaraNirnay(b), a.fromYear as number | undefined, a.toYear as number | undefined);
    },
  },
  {
    name: 'get_timing_of_events',
    path: 'timing',
    title: 'Timing of Events (Uttar)',
    description: 'Answer "when" questions with Tara Nirnay\'s Uttar method: best months for getting a job or career progress (job), gaining wealth (wealth), or a generally good period (goodTime). Returns the best windows and a month-by-month score. For marriage, moving abroad, health or anything else, use get_timing_of_custom_question.',
    input: z.object({
      ...birthFields,
      question: z.enum(TIMING_QUESTIONS).describe('job, wealth or goodTime'),
      from: DATE.optional().describe('First month to search, YYYY-MM-DD (default this month)'),
      months: z.number().int().min(1).max(120).optional().describe('Months to search (default 36)'),
    }),
    run: (a) => {
      const b = asBirth(a);
      return summarizeTiming(b, getTaraNirnay(b), a.question as (typeof TIMING_QUESTIONS)[number], a.from as string | undefined, (a.months as number | undefined) ?? 36);
    },
  },
  {
    name: 'get_timing_method',
    path: 'timing-method',
    title: 'How Tara Nirnay scores and multipliers are made',
    description: 'Explains the method: how the Net Dasha Score and every transit multiplier (Ashtakavarga, Navtara, lordship) are calculated, every rule of the built-in job, wealth and good-time questions with its multiplier, and the rule format for custom questions (targets, reference types, relations, levels) with an example. Call it before designing a custom question or to explain results in depth.',
    input: z.object({}),
    run: () => describeTimingMethod(),
  },
  {
    name: 'get_timing_of_custom_question',
    path: 'custom-timing',
    title: 'Timing of Events for a custom question',
    description: 'Timing of Events for any question you define with rules, in the format of the website\'s Custom Question Builder (see get_timing_method): e.g. marriage, travel abroad, property, children. Returns the best windows and month-by-month scores with every multiplier and the rules that applied, like get_timing_of_events.',
    input: z.object({
      ...birthFields,
      question: z.object({
        name: z.string().min(1).max(80).describe('Short name, e.g. "Marriage"'),
        dashaRules: z.array(z.object({
          target: z.string().max(200).describe('Planet, "Lord of 7th", "Lord of 7th from Moon", "DK", "MD Lord", "Benefic planets only", "D9 Lagna Lord"...'),
          level: z.enum(DASHA_LEVELS).describe('MD, AD, PD, Both (MD or AD) or Any (MD, AD or PD)'),
          multiplier: z.number().positive().max(5).describe('Above 1 strengthens, below 1 weakens'),
        })).max(20).default([]),
        transitRules: z.array(z.object({
          target: z.string().max(200).describe('Transiting planet or group, same names as dasha targets'),
          relation: z.enum(RELATIONS).describe('Occupying; House aspect (houses only); Vedha or Latta (nakshatras and Sahamas)'),
          referenceType: z.enum(REFERENCE_TYPES),
          referenceValue: z.union([z.number(), z.string().max(120)]).describe('House 1-12; nakshatra counted from the birth star (1-28 SBC, 1-27); Rasi like "7 (Libra)" or "Exalted"/"Own"/...; Sahama name like "Vivaha"'),
          multiplier: z.number().positive().max(5),
        })).max(30).default([]),
      }),
      from: DATE.optional().describe('First month to search, YYYY-MM-DD (default this month)'),
      months: z.number().int().min(1).max(120).optional().describe('Months to search (default 36)'),
    }),
    run: (a) => {
      const b = asBirth(a);
      const q = a.question as { name: string; dashaRules: Omit<CustomQuestion['dashaRules'][number], 'id'>[]; transitRules: Omit<CustomQuestion['transitRules'][number], 'id'>[] };
      const question: CustomQuestion = {
        id: 'ai',
        name: q.name,
        dashaRules: q.dashaRules.map((r, i) => ({ ...r, id: `dr_${i}` })),
        transitRules: q.transitRules.map((r, i) => ({ ...r, id: `tr_${i}` })),
      };
      return summarizeCustomTiming(b, getTaraNirnay(b), question, a.from as string | undefined, (a.months as number | undefined) ?? 36);
    },
  },
  {
    name: 'get_panchang',
    path: 'panchang',
    title: 'Panchang',
    description: 'Panchang for a date, time and place: weekday, tithi, nakshatra, yoga, karana, Sun and Moon signs and the ascendant. Defaults to now.',
    input: z.object({
      date: DATE.optional().describe('YYYY-MM-DD (default today at the place)'),
      time: TIME.optional().describe('Local time HH:MM (default now at the place)'),
      ...placeFields,
    }),
    run: (a) => {
      const loc = resolveLocation({ date: '', time: '', place: a.place as string, lat: a.lat as number, lon: a.lon as number, tz: a.tz as string });
      const now = new Date().toLocaleString('sv-SE', { timeZone: loc.tz }); // "YYYY-MM-DD HH:MM:SS"
      return summarizePanchang((a.date as string) ?? now.slice(0, 10), (a.time as string) ?? now.slice(11, 16), loc);
    },
  },
  {
    name: 'get_chart_link',
    path: 'chart-link',
    title: 'Link to a chart on taranirnay.com',
    description: 'Build a link that opens taranirnay.com with this chart already calculated, optionally on a given tab (dasha, taranirnay, uttar...) and Timing of Events question.',
    input: z.object({
      ...birthFields,
      tab: z.enum(['D1', 'Panchang', 'Ashtakavarga', 'Strength', 'Transit', 'Awasthas', 'Dasha', 'TaraNirnay', 'Uttar', 'Yog']).optional().describe('Tab to open'),
      question: z.enum(TIMING_QUESTIONS).optional().describe('Opens the Uttar tab with this question'),
    }),
    run: (a) => {
      const b = asBirth(a);
      const q = a.question as (typeof TIMING_QUESTIONS)[number] | undefined;
      return { chartLink: chartLinkFor(b, resolveLocation(b), q ? 'Uttar' : (a.tab as never), q) };
    },
  },
];

export type ToolOutcome = { ok: true; result: unknown } | { ok: false; message: string; status: number };

/** Validates input and runs a tool, turning errors into messages safe to show. */
export function runTool(tool: AiTool, rawArgs: unknown): ToolOutcome {
  const parsed = tool.input.safeParse(rawArgs);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');
    return { ok: false, status: 400, message: `Invalid input. ${issues}` };
  }
  try {
    return { ok: true, result: tool.run(parsed.data) };
  } catch (err) {
    if (err instanceof UserFacingError) return { ok: false, status: 422, message: err.message };
    console.error(`AI tool ${tool.name} failed:`, err);
    return { ok: false, status: 500, message: 'The calculation failed. Check the birth details and try again.' };
  }
}
