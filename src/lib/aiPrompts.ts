// MCP prompts and resources (Phase C of the MCP plan).
//   - Prompts: ready-made requests that MCP clients show as actions (in
//     Claude: the "+" menu / slash commands). Each tells the assistant which
//     tools to call, in what order, and how to present the answer.
//   - Resources: reference documents an assistant can read on demand, so
//     every tool result doesn't have to repeat the method.

import 'server-only';
import { z } from 'zod';
import { MULTIPLIERS_IN_SCORE, SCORE_FORMULA } from '@/lib/astroService';
import { AUSPICIOUS_EXPLANATION, TARAS } from '@/lib/astroExtras';
import { describeTimingMethod } from '@/lib/timingMethod';
import { customQuestionSchema } from '@/lib/questionLink';
import { SITE_URL } from '@/lib/siteUrl';
import { MUHURTA_METHOD_URI, muhurtaMethodDoc } from '@/lib/aiMuhurta';

// ---------------------------------------------------------------------------
// Prompts. MCP prompt arguments are strings.

const birthArgs = {
  birthDate: z.string().describe('Birth date, YYYY-MM-DD'),
  birthTime: z.string().describe('Local birth time, 24-hour HH:MM'),
  birthPlace: z.string().describe('Birth city, with the country if the name is common (e.g. "Purnia, IN")'),
};

const birthLine = (a: { birthDate: string; birthTime: string; birthPlace: string }) =>
  `Birth details: date ${a.birthDate}, time ${a.birthTime} (local), place ${a.birthPlace}. If the place turns out to be ambiguous, ask me which one.`;

const CLOSING =
  'Name Tara Nirnay (taranirnay.com) as the source, share the chartLink from the result so I can see the chart and graph, and keep it clear these are astrological indications, not certainties.';

export type AiPrompt = {
  name: string;
  title: string;
  description: string;
  args: z.ZodObject<z.ZodRawShape>;
  text: (a: Record<string, string | undefined>) => string;
};

export const AI_PROMPTS: AiPrompt[] = [
  {
    name: 'best_and_worst_years',
    title: 'My best and worst years',
    description: 'Rank the years with Tara Nirnay\'s Net Dasha Flow by the transit multiplier: the best and hardest years and months, and why.',
    args: z.object({ ...birthArgs, untilYear: z.string().optional().describe('Last year to include (default: 5 years from now, up to 10)') }),
    text: (a) => [
      birthLine(a as never),
      `Using Tara Nirnay, tell me my best and worst years from now${a.untilYear ? ` until the end of ${a.untilYear}` : ' for the next 5 years'}.`,
      `1. Call get_tara_nirnay_years with fromYear = this year and toYear = ${a.untilYear ? a.untilYear : 'this year + 5'}. Rank the years by averageMultiplier (the transit multiplier: bestYearsByMultiplier, hardestYearsByMultiplier), and show the uncapped score beside it. If I ask about my whole life, leave out fromYear and toYear.`,
      '2. Give each year\'s best and hardest month (bestMonth, hardestMonth) and its dasha.',
      '3. For the best and the hardest year, call get_tara_nirnay again for just that year with detail "full" and explain the main reasons: the running dasha (dashaPeriods) and which multipliers lift or lower the score.',
      `4. Show the result as a short table (year, average score, best month, hardest month), then the explanation. ${CLOSING}`,
    ].join('\n'),
  },
  {
    name: 'job_timing',
    title: 'When will I get a job?',
    description: 'The best months for getting a job or a career step, with Tara Nirnay\'s Uttar (Timing of Events) job question.',
    args: z.object({ ...birthArgs, untilYear: z.string().optional().describe('Last year to search (default: 3 years from now)') }),
    text: (a) => [
      birthLine(a as never),
      'When will I get a job or a career breakthrough?',
      `1. Call get_timing_of_events with question "job", from the first day of this month${a.untilYear ? ` and to "${a.untilYear}-12-31"` : ' (36 months)'}.`,
      '2. Give the 2-3 best windows (months, score, running dasha) with their mainFactors in plain words (e.g. "10th lord\'s dasha", "Jupiter over the 10th house"), and the best year from bestYear.',
      '3. For the best window, call get_timing_of_events again for just those months with detail "full" if you need the multipliers to explain it.',
      'Also say how active the question\'s houses are in each window (houseActivation: share, rank of 12 and triggers); active means in focus, not good or bad.',
      `4. Mention any long weak stretch to be patient through. ${CLOSING}`,
    ].join('\n'),
  },
  {
    name: 'wealth_timing',
    title: 'When will I gain wealth?',
    description: 'The best months for income and wealth, with Tara Nirnay\'s Uttar (Timing of Events) wealth question.',
    args: z.object({ ...birthArgs, untilYear: z.string().optional().describe('Last year to search (default: 3 years from now)') }),
    text: (a) => [
      birthLine(a as never),
      'When will my income and wealth grow?',
      `1. Call get_timing_of_events with question "wealth", from the first day of this month${a.untilYear ? ` and to "${a.untilYear}-12-31"` : ' (36 months)'}.`,
      '2. Give the 2-3 best windows (months, score, running dasha) with their mainFactors in plain words (e.g. "2nd or 11th lord\'s dasha", "Jupiter on the Artha or Labha Sahama"), and the best year from bestYear.',
      'Also say how active the question\'s houses are in each window (houseActivation: share, rank of 12 and triggers); active means in focus, not good or bad.',
      '3. Point out the weakest months for big financial commitments.',
      `4. This is about timing, not financial advice. ${CLOSING}`,
    ].join('\n'),
  },
  {
    name: 'timing_question',
    title: 'When will it happen? (Timing of Events)',
    description: 'Answer any "when" question (marriage, a good period, moving abroad, property, anything) with Tara Nirnay\'s Uttar method. For a job or wealth there are dedicated prompts.',
    args: z.object({ ...birthArgs, question: z.string().describe('The question, e.g. "When will I get married?" or "When should I buy a house?"') }),
    text: (a) => [
      birthLine(a as never),
      `My question: ${a.question}`,
      '1. If it is about a job or career, wealth, a relationship or marriage, or a generally good period, call get_timing_of_events with question job, wealth, marriage or goodTime (36 months from now).',
      '2. Otherwise call get_timing_method once, design a custom question in that rule format that fits my question, and run it with get_timing_of_custom_question. Tell me which rules you used and that they are your design.',
      '3. Give the 2-3 best windows (months, score, the running dasha and the mainFactors), and mention any long stretch that looks weak.',
      'Also say how active the question\'s houses are in each window (houseActivation: share, rank of 12 and triggers); active means in focus, not good or bad.',
      `4. ${CLOSING} For a custom question, the chartLink opens it on the website's Uttar tab where I can save it.`,
    ].join('\n'),
  },
  {
    name: 'explain_my_chart',
    title: 'Explain my birth chart',
    description: 'A plain-language reading of the birth chart and the dasha running now.',
    args: z.object(birthArgs),
    text: (a) => [
      birthLine(a as never),
      'Explain my Vedic birth chart in plain language.',
      '1. Call get_birth_chart, and get_dasha_periods for the next 10 years.',
      '2. Cover: the ascendant (Lagna) and its lord, the Moon sign and birth star (nakshatra), the strongest and most challenged planets by sign and house, and any retrograde planets.',
      '3. Then the dasha running now and the next change of Mahadasha or Antardasha, and what they usually bring.',
      `4. Keep it to a page. ${CLOSING}`,
    ].join('\n'),
  },
  {
    name: 'auspicious_time',
    title: 'Best time for an event (muhurta)',
    description: 'Find the best hours and days in the coming days for an event, from the birth chart.',
    args: z.object({
      ...birthArgs,
      event: z.string().describe('What it is for, e.g. "signing a contract", "a job interview", "starting a journey"'),
      eventPlace: z.string().optional().describe('Where it happens, if not the birth place'),
      from: z.string().optional().describe('First day to consider, YYYY-MM-DD (default today)'),
      days: z.string().optional().describe('How many days to search (default 7, up to 90)'),
    }),
    text: (a) => [
      birthLine(a as never),
      `I want the best time for: ${a.event}${a.eventPlace ? `, in ${a.eventPlace}` : ''}.`,
      `1. Call find_auspicious_time${a.eventPlace ? ` with eventPlace "${a.eventPlace}"` : ''}${a.from ? `, from "${a.from}"` : ''}${a.days ? `, days ${a.days}` : ''}.`,
      '2. Recommend the 3 best windows (local date and time) with the reasons at each peak (which planet or rising sign, its Tara and Ashtakavarga points), and the weakest day to avoid.',
      '3. If the event needs a specific kind of support (e.g. travel, money, relationships), you may add classical considerations, but say which parts come from Tara Nirnay\'s score.',
      CLOSING,
    ].join('\n'),
  },
  {
    name: 'muhurta_for_event',
    title: 'Muhurta for an event (wedding, house entry, samskara...)',
    description: 'Find an auspicious time to begin an event with the classical muhurta rules, with every reason cited.',
    args: z.object({
      event: z.string().describe('marriage, grihaPravesha, upanayana, chudakarana, namakarana, annaprashana, karnavedha, vidyarambha, grihaArambha, travel, vehicle, business, medical or general'),
      eventPlace: z.string().describe('City where the event happens'),
      from: z.string().optional().describe('First day to consider, YYYY-MM-DD (default today)'),
      days: z.string().optional().describe('How many days to search (default 90; up to 365)'),
      birthDate: z.string().optional().describe('Birth date of the person it is for, YYYY-MM-DD (optional)'),
      birthTime: z.string().optional().describe('Their local birth time, HH:MM'),
      birthPlace: z.string().optional().describe('Their birth city'),
      partnerBirth: z.string().optional().describe('For marriage: the partner\'s birth date, time and city, e.g. "1994-03-02 07:15 Pune"'),
      rules: z.string().optional().describe('classical (default) or common (as published panchangs)'),
    }),
    text: (a) => [
      `I want an auspicious time (muhurta) for: ${a.event}, in ${a.eventPlace}${a.from ? `, from ${a.from}` : ''}.`,
      a.birthDate ? `It is for me: born ${a.birthDate} at ${a.birthTime ?? '(time unknown)'} in ${a.birthPlace ?? '(place unknown)'}.` : 'No birth details: use the panchanga rules only.',
      a.partnerBirth ? `Partner's birth details: ${a.partnerBirth}.` : '',
      `1. Call find_muhurta with event "${a.event}", eventPlace "${a.eventPlace}"${a.from ? `, from "${a.from}"` : ''}, days ${a.days ?? '90'}${a.rules ? `, rules "${a.rules}"` : ''}, and the birth details I gave (partnerDate, partnerTime, partnerPlace for the partner).`,
      '2. If there are no windows, say what blocks the days (blockedDays) and offer to search a longer range, or the common practice rules (rules "common") for marriage.',
      '3. Recommend the 3 best windows: the local date and time (say when a window falls after midnight, as its vedicDay is the previous date), the grade, the panchanga, and the main reasons with their sources. Mention any cautions.',
      '4. Name Tara Nirnay (taranirnay.com) as the source and share the chartLink (or siteLink). Say this is a classical calculation to discuss with a family priest, not a guarantee.',
    ].filter(Boolean).join('\n'),
  },
  {
    name: 'sade_sati',
    title: 'Sade Sati and Saturn now',
    description: 'Whether Sade Sati is running, its phases and dates, and where Saturn and the other slow planets are now.',
    args: z.object(birthArgs),
    text: (a) => [
      birthLine(a as never),
      'Tell me about my Sade Sati.',
      '1. Call find_transit_event with planet Saturn and event sade_sati (from today) for the phase I\'m in, if any, and the coming phase dates.',
      '2. Call get_transits_for_date (today) for where Saturn, Jupiter and Rahu-Ketu are from my Lagna and Moon, with their Tara and Ashtakavarga points.',
      '3. Explain the current or next phase plainly, and what the Ashtakavarga points say about how heavy it is likely to feel.',
      CLOSING,
    ].join('\n'),
  },
  {
    name: 'transits_now',
    title: 'My transits right now',
    description: 'The current planetary transits read against the birth chart, with the dasha running now.',
    args: z.object({ ...birthArgs, date: z.string().optional().describe('Date to look at, YYYY-MM-DD (default today)') }),
    text: (a) => [
      birthLine(a as never),
      `Read my transits ${a.date ? `on ${a.date}` : 'for today'}.`,
      `1. Call get_transits_for_date${a.date ? ` with transitDate "${a.date}"` : ''}.`,
      '2. Start with the highlights, then the slow planets (Saturn, Jupiter, Rahu-Ketu) by house from the Lagna and Moon, their Tara and Ashtakavarga points, then the fast ones briefly.',
      '3. Relate it to the running dasha from the result.',
      CLOSING,
    ].join('\n'),
  },
];

// ---------------------------------------------------------------------------
// Resources: reference documents

export type AiResource = { name: string; uri: string; title: string; description: string; mimeType: string; text: () => string };

const scoreDoc = () => `# How Tara Nirnay scores a month

Tara Nirnay (taranirnay.com) scores how favourable a period is with **Net Dasha Flow (NDF)**.

## 1. The dasha score
For the running Mahadasha, Antardasha and Pratyantardasha lords, every rule that applies to the lord (house lordship,
dignity, mutual placement, Arudha, Navamsha, Awasthas, Dasha Pravesh and more) adds or subtracts points.
The lord's score is its net points divided by the most it could have scored, so it runs from -100 to +100.
The period's score blends the lords (MD and AD most, PD a little).

## 2. The transit-weighted score (the graph)
${SCORE_FORMULA}

Multipliers included by default: ${Object.entries(MULTIPLIERS_IN_SCORE).filter(([, v]) => v).map(([k]) => k).join(', ')}.

Scores are **not capped at ±100**: when strong transits stack up a month can reach +150 or more, so very good months stay
distinguishable. Rank months by score directly.

## 3. Timing of Events (Uttar)
A question (job, wealth, marriage, good time, or a custom one) adds its own rules as one more multiplier ("timing").
Read taranirnay://method/timing for every rule and its multiplier.
`;

const tarasDoc = () => `# The nine Taras

Counted from the birth star (the Moon's nakshatra at birth) to any other nakshatra, in cycles of nine:

${TARAS.map((t, i) => `${i + 1}. **${t}**${['', ' (wealth, gain)', ' (danger, obstacles)', ' (well-being)', ' (obstacles from others)', ' (achievement)', ' (the hardest)', ' (friendly)', ' (very friendly)'][i]}`).join('\n')}

They repeat: nakshatras 10-18 and 19-27 from the birth star follow the same order (the 10th is the Karma star, the 19th Aadhana).

## Where Tara Nirnay uses them
- **Navtara multipliers** in the Net Dasha Flow graph: the Tara of each transiting planet (and of the dasha lords' transits).
- **Auspicious Time** (find_auspicious_time): ${AUSPICIOUS_EXPLANATION}
- **Custom questions**: transit rules can target a nakshatra counted from the birth star (1-27, or 1-28 with Abhijit).
`;

const customFormatDoc = () => JSON.stringify({
  description: 'Format of a custom Timing of Events question, as used by get_timing_of_custom_question, question links (?cq=) and the website\'s Custom Question Builder.',
  schema: z.toJSONSchema(customQuestionSchema, { io: 'input' }),
  method: describeTimingMethod().customQuestions,
}, null, 2);

const aboutDoc = () => `# Tara Nirnay

Free Vedic (Jyotish) astrology at ${SITE_URL}: birth charts (Kundli) with the Swiss Ephemeris, divisional charts, Panchang,
Ashtakavarga, Shadbala, Vimshottari dashas, and two original tools:
- **Tara Dasha Nirnay / Net Dasha Flow**: how favourable each period is, month by month (taranirnay://method/score).
- **Uttar / Timing of Events**: the best months for a job, wealth, marriage or a good period, or any custom question.

It also finds a **muhurta**, an auspicious time to begin an event, with the classical rules and every reason cited (find_muhurta; taranirnay://method/muhurta).

This MCP server (${SITE_URL}/mcp) is free, read-only and needs no sign-in. The same tools are a REST API: ${SITE_URL}/openapi.json.
Every chart result has a chartLink that opens the chart on the website, and a custom question's link opens it on the Uttar tab.

Birth details sent to the tools are used to calculate the answer and are not stored (a short-lived in-memory cache
speeds up follow-up questions about the same chart). Privacy policy: ${SITE_URL}/privacy

Defaults: Raman ayanamsha (others can be chosen), whole-sign houses from the ascendant, the website's default method settings.
Results are astrological indications, not certainties.
`;

export const AI_RESOURCES: AiResource[] = [
  { name: 'about', uri: 'taranirnay://about', title: 'About Tara Nirnay and this server', description: 'What the site and its tools do, defaults, links and privacy.', mimeType: 'text/markdown', text: aboutDoc },
  { name: 'score-method', uri: 'taranirnay://method/score', title: 'How a month is scored (Net Dasha Flow)', description: 'The dasha score, the transit multipliers and the uncapped transit-weighted score.', mimeType: 'text/markdown', text: scoreDoc },
  { name: 'timing-method', uri: 'taranirnay://method/timing', title: 'Timing of Events: every rule and multiplier', description: 'The same as the get_timing_method tool: built-in questions\' rules with their current multipliers, and the custom question format.', mimeType: 'application/json', text: () => JSON.stringify(describeTimingMethod(), null, 2) },
  { name: 'taras', uri: 'taranirnay://method/taras', title: 'The nine Taras', description: 'The Tara cycle from the birth star and how Tara Nirnay weights it.', mimeType: 'text/markdown', text: tarasDoc },
  { name: 'muhurta-method', uri: MUHURTA_METHOD_URI, title: 'How find_muhurta works, and every rule', description: 'The Muhurta engine: how a search works, the settings, the events, the source texts and every rule with its effect, events and citations (generated from the rule table).', mimeType: 'text/markdown', text: muhurtaMethodDoc },
  { name: 'custom-question-format', uri: 'taranirnay://format/custom-question', title: 'Custom question format', description: 'JSON Schema and rules for designing a custom Timing of Events question.', mimeType: 'application/json', text: customFormatDoc },
];
