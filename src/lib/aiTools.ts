// The AI tools, defined once and served two ways:
//   - MCP server at /mcp (Claude, ChatGPT connectors, other MCP clients)
//   - REST API at /api/v1/<path> with an OpenAPI spec at /openapi.json
//     (ChatGPT Custom GPT actions and other HTTP clients)

import 'server-only';
import { z } from 'zod';
import { customQuestionSchema, withIds, type QuestionInput } from '@/lib/questionLink';
import {
  AYANAMSHAS, TIMING_QUESTIONS, UserFacingError, chartLinkFor, getChart, getTaraNirnay, placeText,
  resolveLocation, summarizeChart, summarizeCustomTiming, summarizeHouseActivation, summarizeDasha, summarizePanchang, summarizeTaraNirnay, summarizeTaraNirnayYears, summarizeTiming,
  type BirthInput,
} from '@/lib/astroService';
import { resolvePlace } from '@/lib/places';
import { describeTimingMethod } from '@/lib/timingMethod';
import { OUTPUT_SCHEMAS } from '@/lib/aiOutputSchemas';
import {
  NAKSHATRAS, PLANETS, TRANSIT_EVENTS, summarizeAuspiciousTime, summarizeTransitEvents, summarizeTransitsForDate,
} from '@/lib/astroExtras';
import { SIGNS } from '@/lib/astroService';
import { summarizeMuhurta } from '@/lib/aiMuhurta';
import { DIRECTIONS, EVENT_IDS, type Direction, type EventId } from '@/lib/muhurta/events';
import { REGIONS, type Region } from '@/lib/muhurta/handbook';

export const SERVER_INSTRUCTIONS = `Tara Nirnay calculates Vedic (Jyotish) astrology with the Swiss Ephemeris: birth charts, Vimshottari dashas, Panchang, and two original tools from taranirnay.com:
- Tara Dasha Nirnay / Net Dasha Flow (get_tara_nirnay): scores how favourable each dasha period is, month by month: roughly -100 to +100 for the dasha, and beyond that when transits strengthen or weaken it. get_tara_nirnay_years gives it per year over the whole life, ranked by the transit multiplier (the best and worst years of life).
- Uttar / Timing of Events (get_timing_of_events): finds the best months for a job, wealth, a relationship or marriage, or a generally good period.

How to use:
1. You need the birth date, the local birth time (24-hour) and the birth place. Ask for anything missing; if the time is unknown, say results will be less reliable.
2. Pass the city as "place" (add the country when the name is common, e.g. "London, GB"), or pass lat/lon. If a place is ambiguous the tool says so; ask the person which one.
3. Every result includes a chartLink. Share it so the person can see the full chart and graphs on taranirnay.com.
4. Scores are not capped at ±100 (like the website graph): +150 is better than +110, so rank months by score directly. baseDashaScore, multipliers (total and each part) and factors explain why a month scores as it does.
5. For any other "when" question (travel, property, children...), call get_timing_method once to learn how the multipliers and rules work, design a custom question in that format, and run it with get_timing_of_custom_question. Tell the person which rules you used and that they are your design, not a built-in Tara Nirnay question, and give them the chartLink: it opens the question on the website's Uttar tab, where they can edit it or save it to their questions.
6. Keep answers small: for "best and worst years" use the byYear, bestYear and hardestYear fields, and set "to" (e.g. "2027-12-31") instead of a long "months". Windows over 24 months default to detail "summary" (score per month only); ask for detail "full" on a shorter window when you need every multiplier.
7. In apps that support MCP Apps, get_tara_nirnay and the timing tools also show an interactive chart to the person; still summarise the result in words.
8. Choosing a moment to begin something (a wedding, a house entry, a samskara, travel, a business start) is find_muhurta: classical muhurta rules with every rule cited; it needs only the event place, and birth details add tara and chandra bala. get_tara_nirnay and get_timing_of_events instead predict when life events happen, and find_auspicious_time is Tara Nirnay's own hourly score from the birth chart.
9. House activation: the timing tools also report how active the question\'s houses are in each window (houseActivation: share of the 12, rank, main triggers). A window where the score is high and the question\'s houses rank high is the strongest answer; say which houses you read. get_house_activation ranks all 12 houses month by month or year by year ("which area of life is in focus"). Active means in focus, not good: judge good or bad from the score. get_birth_chart includes each house's Bhava Bala (strength), ranked.
10. Other tools: find_transit_event (when a planet enters a sign or nakshatra, returns to a natal point, or Sade Sati dates) and get_transits_for_date (where the planets are on a date, read against the birth chart).
Results are astrological indications, not certainties. Default ayanamsha is Raman (the website's default); others can be chosen.`;

const windowFields = {
  to: DATE_FIELD().optional().describe('Last month to include, YYYY-MM-DD (e.g. "2027-12-31"). Overrides months. Up to 120 months.'),
  detail: z.enum(['summary', 'full']).optional().describe('"full": every multiplier and factor per month; "summary": score per month only. Default: full up to 24 months, summary for longer windows.'),
};

function DATE_FIELD() {
  return z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
}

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
  /** Shape of the result (MCP outputSchema / OpenAPI response) */
  output: z.ZodType;
  /** Show the interactive chart (MCP App) in hosts that support MCP Apps */
  chartApp?: boolean;
  run: (args: Record<string, unknown>) => unknown | Promise<unknown>;
};

const windowOpts = (a: Record<string, unknown>) => ({ to: a.to as string | undefined, detail: a.detail as 'summary' | 'full' | undefined, houses: a.houses as number[] | undefined });

const HOUSES = z.array(z.number().int().min(1).max(12)).max(12);

export const AI_TOOLS: AiTool[] = [
  {
    name: 'find_place',
    output: OUTPUT_SCHEMAS.find_place,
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
    output: OUTPUT_SCHEMAS.get_birth_chart,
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
    output: OUTPUT_SCHEMAS.get_dasha_periods,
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
    output: OUTPUT_SCHEMAS.get_tara_nirnay,
    chartApp: true,
    path: 'tara-nirnay',
    title: 'Tara Dasha Nirnay (Net Dasha Flow)',
    description: 'Tara Nirnay\'s Net Dasha Flow: how favourable the running dasha periods are (about -100 to +100, beyond that when transits stack up), weighted by transits. Returns the score now, the Mahadasha/Antardasha periods with their scores, a month-by-month score, the best windows and the hardest months. Use for "how will the coming years be" questions.',
    input: z.object({
      ...birthFields,
      from: DATE.optional().describe('First month of the window, YYYY-MM-DD (default this month)'),
      months: z.number().int().min(1).max(120).optional().describe('Months to cover (default 24)'),
      ...windowFields,
    }),
    run: (a) => {
      const b = asBirth(a);
      return summarizeTaraNirnay(b, getTaraNirnay(b), a.from as string | undefined, (a.months as number | undefined) ?? 24, windowOpts(a));
    },
  },
  {
    name: 'get_tara_nirnay_years',
    output: OUTPUT_SCHEMAS.get_tara_nirnay_years,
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
    output: OUTPUT_SCHEMAS.get_timing_of_events,
    chartApp: true,
    path: 'timing',
    title: 'Timing of Events (Uttar)',
    description: 'Answer "when" questions with Tara Nirnay\'s Uttar method: best months for getting a job or career progress (job), gaining wealth (wealth), a committed relationship or marriage (marriage), or a generally good period (goodTime). Marriage combines classical rules (Phaladeepika, Jataka Parijata, BPHS, Uttara Kalamrita, Dorotheus) with later practice (KP, Nadi, double transit, Western progressions and solar arc), each trigger cited; pass sex, and read the marriage block for the marriage factors of the chart. Returns the best windows and a month-by-month score; each window and month also says how active the question\'s houses are (house activation: Bhava Bala x the transits, dasha lords, sahamas and other triggers of that time, with rank among the 12 and the main triggers). For moving abroad, health or anything else, use get_timing_of_custom_question.',
    input: z.object({
      ...birthFields,
      question: z.enum(TIMING_QUESTIONS).describe('job, wealth, marriage (relationship or marriage) or goodTime'),
      from: DATE.optional().describe('First month to search, YYYY-MM-DD (default this month)'),
      months: z.number().int().min(1).max(120).optional().describe('Months to search (default 36)'),
      ...windowFields,
      houses: HOUSES.optional().describe('Houses whose activation to report (default: job 10, 6, 2, 11; wealth 2, 11; marriage 7, 2, 11; goodTime the most active houses)'),
      sex: z.enum(['male', 'female']).optional().describe('For marriage: whose chart it is. The spouse karakas (Venus; Venus and Jupiter for a woman; Mars in the Nadi rule) and the Lot of Wedding differ. Default male: ask if you do not know.'),
    }),
    run: (a) => {
      const b = asBirth(a);
      return summarizeTiming(b, getTaraNirnay(b), a.question as (typeof TIMING_QUESTIONS)[number], a.from as string | undefined, (a.months as number | undefined) ?? 36, { ...windowOpts(a), sex: a.sex as 'male' | 'female' | undefined });
    },
  },
  {
    name: 'get_timing_method',
    output: OUTPUT_SCHEMAS.get_timing_method,
    path: 'timing-method',
    title: 'How Tara Nirnay scores and multipliers are made',
    description: 'Explains the method: how the Net Dasha Score and every transit multiplier (Ashtakavarga, Navtara, lordship) are calculated, how Bhava Bala and house activation are worked out, every rule of the built-in job, wealth, marriage and good-time questions with its multiplier, and the rule format for custom questions (targets, reference types, relations, levels) with an example. Call it before designing a custom question or to explain results in depth.',
    input: z.object({}),
    run: () => describeTimingMethod(),
  },
  {
    name: 'get_timing_of_custom_question',
    output: OUTPUT_SCHEMAS.get_timing_of_custom_question,
    chartApp: true,
    path: 'custom-timing',
    title: 'Timing of Events for a custom question',
    description: 'Timing of Events for any question you define with rules, in the format of the website\'s Custom Question Builder (see get_timing_method): use it for every "when" question without a built-in answer, e.g. having a child, passing an exam, moving abroad, property, a vehicle, a business, recognition. Design the rules yourself from house lords (MD/AD/PD), karakas, transits over houses and signs, sahamas and SBC vedha/latta; get_timing_method has a design guide with the classical houses, karakas and sahamas for each life area. Returns the best windows and month-by-month scores with every multiplier and the rules that applied, like get_timing_of_events, plus how active the question\'s houses are in each window and month (house activation).',
    input: z.object({
      ...birthFields,
      question: customQuestionSchema,
      from: DATE.optional().describe('First month to search, YYYY-MM-DD (default this month)'),
      months: z.number().int().min(1).max(120).optional().describe('Months to search (default 36)'),
      ...windowFields,
      houses: HOUSES.optional().describe('Houses whose activation to report (default: the houses the rules name: "Lord of Nth" targets, house references and sahamas)'),
    }),
    run: (a) => {
      const b = asBirth(a);
      const question = withIds(a.question as QuestionInput, 'ai');
      return summarizeCustomTiming(b, getTaraNirnay(b), question, a.from as string | undefined, (a.months as number | undefined) ?? 36, windowOpts(a));
    },
  },
  {
    name: 'get_house_activation',
    output: OUTPUT_SCHEMAS.get_house_activation,
    path: 'house-activation',
    title: 'House activation (which houses are active when)',
    description: 'Which of the 12 houses are most active, month by month or year by year, as on the website chart under Net Dasha Flow: each house\'s Bhava Bala multiplied by its triggers at the time (transits of Jupiter, Saturn, Rahu/Ketu and Mars with Ashtakavarga scaling, the double transit, MD/AD/PD lords\' houses, natal yogas of the MD lord, sahamas, nakshatra transits and SBC vedha, annual and monthly profections). Returns ranked houses with their share, rank and the triggers behind them, and the peak period for any houses you name. Use for "which area of life is in focus" questions and to read a timing answer alongside the houses it concerns. Active means in focus, not good or bad.',
    input: z.object({
      ...birthFields,
      by: z.enum(['month', 'year']).optional().describe('month (default, up to 120 months) or year (up to 100 years)'),
      from: DATE.optional().describe('Start, YYYY-MM-DD (default this month, or this year when by is year)'),
      to: DATE.optional().describe('End, YYYY-MM-DD (default 12 months on, or 10 years on when by is year)'),
      houses: HOUSES.optional().describe('Houses to follow in every period, e.g. [7] for marriage'),
      top: z.number().int().min(1).max(12).optional().describe('How many of the most active houses to list per period (default 4)'),
    }),
    run: (a) => summarizeHouseActivation(asBirth(a), (a.by as 'month' | 'year' | undefined) ?? 'month', a.from as string | undefined, a.to as string | undefined, (a.houses as number[] | undefined) ?? [], (a.top as number | undefined) ?? 4),
  },
  {
    name: 'get_panchang',
    output: OUTPUT_SCHEMAS.get_panchang,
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
    output: OUTPUT_SCHEMAS.get_chart_link,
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
  {
    name: 'find_auspicious_time',
    output: OUTPUT_SCHEMAS.find_auspicious_time,
    path: 'auspicious-time',
    title: 'Auspicious hours and days (muhurta)',
    description: 'Find the best hours and days for an event (signing, travel, a launch, an interview...) over the coming days, using Tara Nirnay\'s Auspicious Time score from the website\'s Transit tab: each transiting planet and the rising sign scored by the birth chart\'s Ashtakavarga points and its Tara from the birth star. Returns the strongest windows (local time at the event place), a day-by-day summary and the reasons at each peak. Needs the birth details; the event place defaults to the birth place.',
    input: z.object({
      ...birthFields,
      from: DATE.optional().describe('First day to search, YYYY-MM-DD (default today at the event place)'),
      days: z.number().int().min(1).max(90).optional().describe('Days to search (default 7, up to 90; over 31 days the day-by-day list leaves out the weakest hour of each day)'),
      eventPlace: z.string().max(120).optional().describe('City where the event happens, if not the birth place'),
      eventLat: z.number().min(-90).max(90).optional().describe('Event latitude, with eventLon, instead of eventPlace'),
      eventLon: z.number().min(-180).max(180).optional().describe('Event longitude'),
      eventTz: z.string().max(64).optional().describe('Event timezone (IANA); looked up if omitted'),
    }),
    run: (a) => {
      const b = asBirth(a);
      const hasEventPlace = a.eventPlace !== undefined || (a.eventLat !== undefined && a.eventLon !== undefined);
      const eventLoc = hasEventPlace
        ? resolveLocation({ date: '', time: '', place: a.eventPlace as string | undefined, lat: a.eventLat as number | undefined, lon: a.eventLon as number | undefined, tz: a.eventTz as string | undefined })
        : resolveLocation(b);
      return summarizeAuspiciousTime(b, eventLoc, a.from as string | undefined, (a.days as number | undefined) ?? 7);
    },
  },
  {
    name: 'find_muhurta',
    output: OUTPUT_SCHEMAS.find_muhurta,
    path: 'muhurta',
    title: 'Find a muhurta (an auspicious time to begin)',
    description:
      'Find auspicious windows to begin an event (marriage, griha pravesha, upanayana, mundan, naming, first food, ear piercing, start of learning, house construction, travel, a vehicle, a business, medical treatment, or general work) with the classical muhurta rules: panchanga, the 30 muhurtas, lagna, Jupiter and Venus setting, eclipses, the Muhurta Chintamani\'s yogas (sarvartha siddhi, Ravi yoga, Anandadi, dagdha and krakacha), and tara and chandra bala for up to two people. Every reason cites its source text. rules "common" follows published panchangs (e.g. Tuesday/Saturday and Simha Guru become cautions for marriage). Needs the event place, or the birth details of the person it is for; add a partner for marriage.',
    input: z.object({
      event: z.enum(EVENT_IDS).describe(`One of: ${EVENT_IDS.join(', ')}`),
      from: DATE.optional().describe('First day to search, YYYY-MM-DD (default today at the event place)'),
      days: z.number().int().min(1).max(365).optional().describe('Days to search (default 30, up to 365). Marriage under the classical rules can need a year.'),
      eventPlace: z.string().max(120).optional().describe('City where the event happens (default: the birth place)'),
      eventLat: z.number().min(-90).max(90).optional().describe('Event latitude, with eventLon, instead of eventPlace'),
      eventLon: z.number().min(-180).max(180).optional().describe('Event longitude'),
      eventTz: z.string().max(64).optional().describe('Event timezone (IANA); looked up if omitted'),
      date: DATE.optional().describe('Birth date of the person it is for (optional: adds tara, chandra bala and the 8th from their lagna)'),
      time: TIME.optional().describe('Their local birth time'),
      place: z.string().max(120).optional().describe('Their birth city'),
      lat: z.number().min(-90).max(90).optional().describe('Their birth latitude, instead of place'),
      lon: z.number().min(-180).max(180).optional().describe('Their birth longitude'),
      tz: z.string().max(64).optional().describe('Their birth timezone (IANA)'),
      name: z.string().max(40).optional().describe('Their name, as shown in the result'),
      partnerDate: DATE.optional().describe('Partner\'s birth date (marriage: both people\'s tara and chandra bala)'),
      partnerTime: TIME.optional().describe('Partner\'s local birth time'),
      partnerPlace: z.string().max(120).optional().describe('Partner\'s birth city'),
      partnerLat: z.number().min(-90).max(90).optional().describe('Partner\'s birth latitude, instead of partnerPlace'),
      partnerLon: z.number().min(-180).max(180).optional().describe('Partner\'s birth longitude'),
      partnerName: z.string().max(40).optional().describe('Partner\'s name'),
      rules: z.enum(['classical', 'common']).optional().describe('classical (the texts as written, default) or common (as published panchangs apply them; marriage only so far)'),
      months: z.enum(['solar', 'lunar']).optional().describe('Month rules by the Sun\'s sign (solar, default) or the amanta lunar month'),
      region: z.enum(REGIONS as unknown as ['none', 'north', 'south', 'west']).optional().describe('Regional rules to add as cautions (default none): north = the Muhurta Chintamani\'s Madhyadesha rules (shunya tithis, nakshatras and lagnas), Holashtaka and Kharmas; south = Rahu kalam, Yamaganda and Gulika kalam; west = Choghadiya. Use the region the person follows.'),
      strict: z.boolean().optional().describe('Treat an unhelpful tara as a fault instead of "with remedy"'),
      direction: z.enum(DIRECTIONS as unknown as ['east', 'south', 'west', 'north']).optional().describe('Travel only: the direction of travel'),
      count: z.number().int().min(1).max(24).optional().describe('How many windows to return (default 10)'),
      ayanamsha: z.enum(AYANAMSHAS).optional().describe('Ayanamsha (default Raman, as on the website)'),
    }),
    run: (a) => {
      const person = (p: string) => {
        const key = (k: string) => (p ? `${p}${k[0].toUpperCase()}${k.slice(1)}` : k);
        const date = a[key('date')] as string | undefined;
        const time = a[key('time')] as string | undefined;
        if (date === undefined && time === undefined) return undefined;
        if (!date || !time) throw new UserFacingError(`Give both ${key('date')} and ${key('time')}, or neither.`);
        return {
          date, time, place: a[key('place')] as string | undefined, lat: a[key('lat')] as number | undefined, lon: a[key('lon')] as number | undefined,
          tz: p ? undefined : (a.tz as string | undefined), name: a[key('name')] as string | undefined,
        };
      };
      return summarizeMuhurta({
        event: a.event as EventId,
        from: a.from as string | undefined,
        days: a.days as number | undefined,
        eventPlace: a.eventPlace as string | undefined,
        eventLat: a.eventLat as number | undefined,
        eventLon: a.eventLon as number | undefined,
        eventTz: a.eventTz as string | undefined,
        birth: person(''),
        partner: person('partner'),
        rules: a.rules as 'classical' | 'common' | undefined,
        months: a.months as 'solar' | 'lunar' | undefined,
        region: a.region as Region | undefined,
        strict: a.strict as boolean | undefined,
        direction: a.direction as Direction | undefined,
        count: a.count as number | undefined,
        ayanamsha: a.ayanamsha as string | undefined,
      });
    },
  },
  {
    name: 'find_transit_event',
    output: OUTPUT_SCHEMAS.find_transit_event,
    path: 'transit-event',
    title: 'When a planet enters a sign, nakshatra or degree (and Sade Sati)',
    description: 'Find when a planet (sidereal) enters a sign or nakshatra, reaches a degree, or returns to a natal planet or the Lagna, looking forward or back, and Sade Sati dates (Saturn through the 12th, 1st and 2nd from the natal Moon). Birth details are needed only for natal returns and Sade Sati; without them, give tz for local times.',
    input: z.object({
      planet: z.enum(PLANETS).describe('Transiting planet'),
      event: z.enum(TRANSIT_EVENTS).describe('enters_sign (needs sign), enters_nakshatra (needs nakshatra), reaches_degree (needs degree), returns_to_natal (needs birth details; natalPoint defaults to the same planet), sade_sati (planet Saturn, needs birth details)'),
      sign: z.enum(SIGNS as unknown as [string, ...string[]]).optional().describe('Target sign (sidereal)'),
      nakshatra: z.string().max(40).optional().describe(`Target nakshatra: ${NAKSHATRAS.join(', ')}`),
      degree: z.number().min(0).lt(360).optional().describe('Sidereal longitude 0-360 (e.g. 345.5 = Pisces 15°30\')'),
      natalPoint: z.string().max(20).optional().describe('Natal planet or "Lagna" for returns_to_natal'),
      from: DATE.optional().describe('Search from this date, YYYY-MM-DD (default today)'),
      direction: z.enum(['next', 'previous']).optional().describe('Search forward (default) or back'),
      count: z.number().int().min(1).max(6).optional().describe('How many successive events to list (default 1)'),
      date: DATE.optional().describe('Birth date (for natal returns and Sade Sati)'),
      time: TIME.optional().describe('Birth time'),
      ...placeFields,
      ayanamsha: z.enum(AYANAMSHAS).optional().describe('Ayanamsha (default Raman)'),
    }),
    run: (a) => {
      const hasBirth = a.date !== undefined && a.time !== undefined && (a.place !== undefined || (a.lat !== undefined && a.lon !== undefined));
      return summarizeTransitEvents({
        planet: a.planet as (typeof PLANETS)[number],
        event: a.event as (typeof TRANSIT_EVENTS)[number],
        sign: a.sign as string | undefined,
        nakshatra: a.nakshatra as string | undefined,
        degree: a.degree as number | undefined,
        natalPoint: a.natalPoint as string | undefined,
        from: a.from as string | undefined,
        direction: a.direction as 'next' | 'previous' | undefined,
        count: a.count as number | undefined,
        birth: hasBirth ? asBirth(a) : undefined,
        tz: a.tz as string | undefined,
        ayanamsha: a.ayanamsha as string | undefined,
      });
    },
  },
  {
    name: 'get_transits_for_date',
    output: OUTPUT_SCHEMAS.get_transits_for_date,
    path: 'transits',
    title: 'Transits on a date, read against the birth chart',
    description: 'Where the planets are on a date (default now): sign, nakshatra, retrograde, the house counted from the natal Lagna and from the Moon, the Tara from the birth star and the natal Ashtakavarga points of that sign, plus the dasha running then and highlights such as Sade Sati or Ashtama Shani.',
    input: z.object({
      ...birthFields,
      transitDate: DATE.optional().describe('Date to look at, YYYY-MM-DD (default today)'),
      transitTime: TIME.optional().describe('Local time at the birth place (default now, or 12:00 when a date is given)'),
    }),
    run: (a) => summarizeTransitsForDate(asBirth(a), a.transitDate as string | undefined, a.transitTime as string | undefined),
  },
];

export type ToolOutcome = { ok: true; result: unknown } | { ok: false; message: string; status: number };

/** Validates input and runs a tool, turning errors into messages safe to show. */
export async function runTool(tool: AiTool, rawArgs: unknown): Promise<ToolOutcome> {
  const parsed = tool.input.safeParse(rawArgs);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');
    return { ok: false, status: 400, message: `Invalid input. ${issues}` };
  }
  try {
    // JSON round trip: plain data only (no undefined), as clients receive it
    return { ok: true, result: JSON.parse(JSON.stringify(await tool.run(parsed.data))) };
  } catch (err) {
    if (err instanceof UserFacingError) return { ok: false, status: 422, message: err.message };
    console.error(`AI tool ${tool.name} failed:`, err);
    return { ok: false, status: 500, message: 'The calculation failed. Check the birth details and try again.' };
  }
}
