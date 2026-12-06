// The /report page and /report.txt: Tara Nirnay results as plain server-
// rendered text, for AI chat apps that browse the web but don't run
// JavaScript or MCP (ChatGPT and Gemini without connectors). Everything comes
// from the same AI tools as /mcp and /api/v1 (src/lib/aiTools.ts), so the
// numbers match the JSON API exactly.

import 'server-only';
import { AI_TOOLS, runTool } from '@/lib/aiTools';
import { resolvePlace, similarPlaces } from '@/lib/places';
import { SITE_URL } from '@/lib/siteUrl';
import { AI_RULES, REPORT_EXAMPLE, REPORT_TEMPLATE, REPORT_TEXT_TEMPLATE } from '@/lib/reportLinks';
import { parseRuleText, ruleLines } from '@/lib/ruleText';
import type { QuestionInput } from '@/lib/questionLink';
import type {
  summarizeChart, summarizeDasha, summarizeTaraNirnay, summarizeTaraNirnayYears, summarizeTiming,
} from '@/lib/astroService';

export type Cell = string | number;
export type Table = { caption?: string; columns: string[]; rows: Cell[][] };
export type Section = { id: string; heading: string; notes?: string[]; list?: string[]; tables?: Table[] };
export type Link = { label: string; href: string };
export type ReportDoc = { title: string; lead: string[]; links: Link[]; sections: Section[] };

export type ReportOutcome =
  | { kind: 'report'; doc: ReportDoc }
  | { kind: 'usage' }
  | { kind: 'error'; status: number; message: string; suggestions?: Link[] };

export { AI_RULES, REPORT_EXAMPLE, REPORT_EXAMPLE_TEXT, REPORT_TEMPLATE, REPORT_TEXT_TEMPLATE } from '@/lib/reportLinks';

const QUESTIONS = ['job', 'wealth', 'marriage', 'goodTime'] as const;
const QUESTION_LABEL: Record<(typeof QUESTIONS)[number], string> = { job: 'Job / career', wealth: 'Wealth', marriage: 'Relationship / marriage', goodTime: 'Generally good time' };
const PARAMS = ['date', 'time', 'place', 'lat', 'lon', 'tz', 'name', 'ayanamsha', 'from', 'months', 'fromYear', 'toYear', 'timing'] as const;
const NUMERIC = new Set(['lat', 'lon', 'months', 'fromYear', 'toYear']);

// The engine output is untyped, so name the fields the report reads
type Planet = { planet: string; sign: string; degree: string; house: number; nakshatra: string; nakshatraLord: string; navamsha?: string; retrograde: boolean };
type Chart = Omit<ReturnType<typeof summarizeChart>, 'planets'> & { planets: Planet[] };
type DashaPeriod = { mahadasha: string; start: string; end: string; antardashas: { planet: string; start: string; end: string }[] };
type Dasha = Omit<ReturnType<typeof summarizeDasha>, 'periods'> & { periods: DashaPeriod[] };
// The report always asks for detail 'full', so months carry every multiplier
type FullMonth<T> = Extract<T, { multipliers: unknown }>;
type TaraNirnayAny = ReturnType<typeof summarizeTaraNirnay>;
type TaraNirnay = Omit<TaraNirnayAny, 'monthlyTransitWeightedScore' | 'hardestMonths'> & {
  monthlyTransitWeightedScore: FullMonth<TaraNirnayAny['monthlyTransitWeightedScore'][number]>[];
  hardestMonths: FullMonth<TaraNirnayAny['hardestMonths'][number]>[];
};
type Years = ReturnType<typeof summarizeTaraNirnayYears>;
type TimingAny = ReturnType<typeof summarizeTiming>;
type Timing = Omit<TimingAny, 'monthlyScore'> & { monthlyScore: FullMonth<TimingAny['monthlyScore'][number]>[] };
type CustomTiming = Timing & { warnings?: string[] };

const tool = (name: string) => AI_TOOLS.find((t) => t.name === name)!;
const m2 = (x: number | undefined) => (x === undefined || Number.isNaN(x) ? '' : x.toFixed(2));
const signed = (x: number) => (x > 0 ? `+${x}` : String(x));
/** "7th 14.2% (#1), 2nd 9.0% (#5)": how active the question's houses were in a window. */
const activeCell = (w: Timing['bestWindows'][number]) => {
  const a = 'houseActivation' in w ? w.houseActivation : undefined;
  if (!a) return '';
  const ord = (h: number) => `${h}${h === 1 ? 'st' : h === 2 ? 'nd' : h === 3 ? 'rd' : 'th'}`;
  return a.houses.map((h) => `${ord(h.house)} ${h.share}% (#${h.rank})`).join(', ');
};

/** Reads the query string into tool arguments (numbers where the tools expect them). */
export function readParams(sp: URLSearchParams): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  for (const key of PARAMS) {
    const v = sp.get(key)?.trim();
    if (!v) continue;
    args[key] = NUMERIC.has(key) && !Number.isNaN(Number(v)) ? Number(v) : v;
  }
  // A custom question: ask=name, d=dasha rules, t=transit rules (see ruleText.ts)
  const d = sp.getAll('d').map((x) => x.trim()).filter(Boolean);
  const t = sp.getAll('t').map((x) => x.trim()).filter(Boolean);
  if (d.length) args.d = d;
  if (t.length) args.t = t;
  const ask = sp.get('ask')?.trim();
  if (ask) args.ask = ask;
  return args;
}

export function reportUrl(args: Record<string, unknown>, text = false) {
  const qs = new URLSearchParams();
  for (const key of PARAMS) if (args[key] !== undefined && args[key] !== '') qs.set(key, String(args[key]));
  if (args.ask) qs.set('ask', String(args.ask));
  for (const key of ['d', 't'] as const) for (const v of (args[key] as string[] | undefined) ?? []) qs.append(key, v);
  return `${SITE_URL}/report${text ? '.txt' : ''}?${qs.toString()}`;
}

export async function buildReport(args: Record<string, unknown>): Promise<ReportOutcome> {
  if (!args.date || !args.time || (!args.place && (args.lat === undefined || args.lon === undefined))) return { kind: 'usage' };

  // Ambiguous or unknown places: say so, and offer a link for each candidate
  if (args.place && (args.lat === undefined || args.lon === undefined)) {
    const found = resolvePlace(String(args.place));
    if (!found.ok && found.reason === 'ambiguous') {
      return {
        kind: 'error',
        status: 422,
        message: `"${args.place}" matches places in several countries. Ask the person which one they mean, then open the matching link below (or add the country, e.g. "London, GB").`,
        suggestions: found.candidates.map((p) => ({
          label: `${p.label} (${p.lat}, ${p.lon}, ${p.tz})`,
          href: reportUrl({ ...args, place: p.label, lat: p.lat, lon: p.lon, tz: p.tz }),
        })),
      };
    }
    if (!found.ok) {
      const near = similarPlaces(String(args.place));
      return {
        kind: 'error',
        status: 422,
        message: near.length
          ? `No city named "${args.place}" was found. Did the person mean one of these? Ask if unsure, then open the matching link below, or give lat and lon (and optionally tz) instead of place.`
          : `No city named "${args.place}" was found. Try a nearby larger city, write it as "City, State, Country" (e.g. "Purnia, Bihar, India"), or give lat and lon (and optionally tz) instead of place.`,
        suggestions: near.map((p) => ({
          label: `${p.label} (${p.lat}, ${p.lon}, ${p.tz})`,
          href: reportUrl({ ...args, place: p.label, lat: p.lat, lon: p.lon, tz: p.tz }),
        })),
      };
    }
  }

  // A custom question written as d= and t= rules: report every mistake at once
  let custom: QuestionInput | undefined;
  if (args.d || args.t) {
    const parsed = parseRuleText(args.ask as string | undefined, (args.d as string[] | undefined) ?? [], (args.t as string[] | undefined) ?? []);
    if (!parsed.ok) {
      return {
        kind: 'error',
        status: 422,
        message: `The custom question's rules need fixing: ${parsed.errors.join(' ')} The rule format is explained at ${SITE_URL}/report.txt (open it without birth details).`,
      };
    }
    custom = parsed.question;
  }

  const birth = { date: args.date, time: args.time, place: args.place, lat: args.lat, lon: args.lon, tz: args.tz, name: args.name, ayanamsha: args.ayanamsha };
  const chartOut = await runTool(tool('get_birth_chart'), birth);
  if (!chartOut.ok) return { kind: 'error', status: chartOut.status, message: chartOut.message };
  const chart = chartOut.result as Chart;

  const run = async <T,>(name: string, extra: Record<string, unknown> = {}) => {
    const out = await runTool(tool(name), { ...birth, ...extra });
    if (!out.ok) throw new ReportError(out.status, out.message);
    return out.result as T;
  };

  try {
    const lifeDasha = await run<Dasha>('get_dasha_periods', { from: String(args.date), years: 120 });
    const nextDasha = await run<Dasha>('get_dasha_periods', { years: 20 });
    // The report is a full document: always every multiplier per month
    const tn = await run<TaraNirnay>('get_tara_nirnay', { from: args.from, months: args.months, detail: 'full' });
    const years = await run<Years>('get_tara_nirnay_years', { fromYear: args.fromYear, toYear: args.toYear });
    // With a custom question the built-in ones are left out unless asked for (timing=all), to keep the report on the question
    const wanted = String(args.timing ?? (custom ? 'none' : 'all')).toLowerCase();
    const questions = wanted === 'none' ? [] : QUESTIONS.filter((q) => wanted === 'all' || wanted.split(',').includes(q.toLowerCase()));
    const timing = await Promise.all(questions.map(async (q) => ({ q, r: await run<Timing>('get_timing_of_events', { question: q, from: args.from, detail: 'full' }) })));
    const customResult = custom
      ? await run<CustomTiming>('get_timing_of_custom_question', { question: custom, from: args.from, months: args.months ?? 60, detail: 'full' })
      : undefined;
    return { kind: 'report', doc: compose(args, chart, lifeDasha, nextDasha, tn, years, timing, customResult && custom ? { q: custom, r: customResult } : undefined) };
  } catch (err) {
    if (err instanceof ReportError) return { kind: 'error', status: err.status, message: err.message };
    throw err;
  }
}

class ReportError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function compose(
  args: Record<string, unknown>, chart: Chart, lifeDasha: Dasha, nextDasha: Dasha, tn: TaraNirnay, years: Years,
  timing: { q: (typeof QUESTIONS)[number]; r: Timing }[],
  custom?: { q: QuestionInput; r: CustomTiming },
): ReportDoc {
  const b = chart.birth;
  const who = b.name ? `${b.name}, born` : 'Born';
  const run = chart.currentDasha;
  const running = [run.mahadasha?.planet, run.antardasha?.planet, run.pratyantardasha?.planet].filter(Boolean).join(' / ');
  const yr = (y: Years['bestYearsByMultiplier'][number]) => `${y.year} (age ${y.age}): average multiplier ${m2(y.averageMultiplier)}, average uncapped score ${signed(y.averageUncappedScore)}, dasha ${y.dasha}`;
  const win = (w: TaraNirnay['bestWindows'][number]) =>
    `${w.from} to ${w.to}: average uncapped score ${signed(w.averageUncappedScore)} (peak ${signed(w.peakUncappedScore)}), average multiplier ${m2(w.averageMultiplier)}, dasha ${w.dasha}`;

  const summary: string[] = [
    `Running dasha today: ${running}.`,
    tn.now ? `Tara Nirnay score now: ${signed(tn.now.transitWeightedScore)} (uncapped ${signed(tn.now.uncappedScore)}, base dasha score ${signed(tn.now.baseDashaScore)}, multiplier ${m2(tn.now.multiplierTotal)}).` : '',
    ...years.bestYearsByMultiplier.slice(0, 3).map((y, i) => `Best year #${i + 1} of life (by average multiplier): ${yr(y)}.`),
    ...years.hardestYearsByMultiplier.slice(0, 3).map((y, i) => `Hardest year #${i + 1} of life (by average multiplier): ${yr(y)}.`),
    ...years.bestYearsByUncappedScore.slice(0, 1).map((y) => `Best year of life by average uncapped score: ${yr(y)}.`),
    ...years.hardestYearsByUncappedScore.slice(0, 1).map((y) => `Hardest year of life by average uncapped score: ${yr(y)}.`),
    ...years.bestYearsAhead.slice(0, 1).map((y) => `Best year ahead: ${yr(y)}.`),
    ...years.hardestYearsAhead.slice(0, 1).map((y) => `Hardest year ahead: ${yr(y)}.`),
    ...tn.bestWindows.slice(0, 1).map((w) => `Best window in the next ${tn.monthlyTransitWeightedScore.length} months: ${win(w)}.`),
    ...tn.hardestMonths.slice(0, 1).map((m) => `Hardest month in that window: ${m.month} (uncapped score ${signed(m.uncappedScore)}, multiplier ${m2(m.multipliers.total)}, dasha ${m.dasha}).`),
    ...timing.flatMap(({ q, r }) => r.bestWindows.slice(0, 1).map((w) => `Best window for ${QUESTION_LABEL[q].toLowerCase()}: ${win(w)}.`)),
    ...(custom ? custom.r.bestWindows.slice(0, 3).map((w, i) => `Best window #${i + 1} for "${custom.q.name}" (custom rules): ${win(w)}.`) : []),
  ].filter(Boolean);

  const sections: Section[] = [
    { id: 'summary', heading: 'Summary', list: summary },
    {
      id: 'chart',
      heading: 'Birth chart (D1)',
      notes: [
        `Ascendant: ${chart.ascendant.sign} ${chart.ascendant.degree}, ${chart.ascendant.nakshatra} (lord ${chart.ascendant.nakshatraLord}), navamsha ${chart.ascendant.navamsha}. ${chart.houseSystem}.`,
        chart.birthPanchang ? `Panchang at birth: ${chart.birthPanchang.weekday}, tithi ${chart.birthPanchang.tithi}, nakshatra ${chart.birthPanchang.nakshatra}, yoga ${chart.birthPanchang.yoga}, karana ${chart.birthPanchang.karana}.` : '',
      ].filter(Boolean),
      tables: [{
        columns: ['Planet', 'Sign', 'Degree', 'House', 'Nakshatra', 'Nakshatra lord', 'Navamsha', 'Retrograde'],
        rows: chart.planets.map((p) => [p.planet, p.sign, p.degree, p.house, p.nakshatra, p.nakshatraLord, p.navamsha ?? '', p.retrograde ? 'yes' : '']),
      }, ...(chart.bhavaBala ? [{
        caption: `Bhava Bala (house strength), strongest first. ${chart.bhavaBala.method}`,
        columns: ['Rank', 'House', 'Sign', 'Lord', 'Rupas', "Lord's strength", 'Digbala', 'Drishti', 'Occupants', 'Day/night'],
        rows: chart.bhavaBala.houses.map((h) => [h.rank, h.house, h.sign, h.lord, m2(h.rupas), m2(h.parts.lordStrength), h.parts.digBala, m2(h.parts.drishti), h.parts.occupation, h.parts.dayNight]),
      }] : [])],
    },
    {
      id: 'dasha',
      heading: 'Vimshottari dasha periods',
      notes: [`${lifeDasha.system}. Running today: ${running}.`],
      tables: [
        { caption: 'Mahadashas over the life', columns: ['Mahadasha', 'Start', 'End'], rows: lifeDasha.periods.map((p) => [p.mahadasha, p.start, p.end]) },
        {
          caption: `Antardashas, ${nextDasha.window.from} to ${nextDasha.window.to}`,
          columns: ['Mahadasha / Antardasha', 'Start', 'End'],
          rows: nextDasha.periods.flatMap((p) => p.antardashas.map((a) => [`${p.mahadasha} / ${a.planet}`, a.start, a.end])),
        },
      ],
    },
    {
      id: 'years',
      heading: `Tara Nirnay year by year, ${years.range.fromYear} to ${years.range.toYear}`,
      notes: [years.explanation],
      tables: [
        { caption: 'Best years of life (by average multiplier)', columns: ['Year', 'Age', 'Avg multiplier', 'Avg uncapped score', 'Avg score', 'Dasha'], rows: years.bestYearsByMultiplier.map(yearRank) },
        { caption: 'Hardest years of life (by average multiplier)', columns: ['Year', 'Age', 'Avg multiplier', 'Avg uncapped score', 'Avg score', 'Dasha'], rows: years.hardestYearsByMultiplier.map(yearRank) },
        { caption: 'Best years of life (by average uncapped score)', columns: ['Year', 'Age', 'Avg multiplier', 'Avg uncapped score', 'Avg score', 'Dasha'], rows: years.bestYearsByUncappedScore.map(yearRank) },
        { caption: 'Hardest years of life (by average uncapped score)', columns: ['Year', 'Age', 'Avg multiplier', 'Avg uncapped score', 'Avg score', 'Dasha'], rows: years.hardestYearsByUncappedScore.map(yearRank) },
        { caption: 'Best years ahead (by average multiplier)', columns: ['Year', 'Age', 'Avg multiplier', 'Avg uncapped score', 'Avg score', 'Dasha'], rows: years.bestYearsAhead.map(yearRank) },
        { caption: 'Hardest years ahead (by average multiplier)', columns: ['Year', 'Age', 'Avg multiplier', 'Avg uncapped score', 'Avg score', 'Dasha'], rows: years.hardestYearsAhead.map(yearRank) },
        {
          caption: 'Every year',
          columns: ['Year', 'Age', 'Months', 'Dasha', 'Avg score', 'Avg uncapped score', 'Avg base dasha score', 'Avg multiplier', 'Best month (uncapped, multiplier)', 'Hardest month (uncapped, multiplier)'],
          rows: years.years.map((y) => [
            y.year, y.age, y.months, y.dasha, y.averageScore, y.averageUncappedScore, y.averageBaseDashaScore, m2(y.averageMultiplier),
            `${y.bestMonth.month} (${y.bestMonth.uncappedScore}, ${m2(y.bestMonth.multiplier)})`,
            `${y.hardestMonth.month} (${y.hardestMonth.uncappedScore}, ${m2(y.hardestMonth.multiplier)})`,
          ]),
        },
      ],
    },
    {
      id: 'months',
      heading: `Tara Nirnay month by month, ${tn.window.from} to ${tn.window.to}`,
      notes: [
        tn.explanation,
        `Multipliers included in the score with the default settings: ${Object.entries(tn.multipliersInScore).filter(([, v]) => v).map(([k]) => k).join(', ')}.`,
      ],
      tables: [
        { caption: 'Best windows', columns: ['From', 'To', 'Avg score', 'Avg uncapped score', 'Peak uncapped score', 'Avg multiplier', 'Dasha'], rows: tn.bestWindows.map((w) => [w.from, w.to, w.averageScore, w.averageUncappedScore, w.peakUncappedScore, m2(w.averageMultiplier), w.dasha]) },
        { caption: 'Hardest months', columns: ['Month', 'Dasha', 'Score', 'Uncapped score', 'Multiplier'], rows: tn.hardestMonths.map((m) => [m.month, m.dasha, m.score, m.uncappedScore, m2(m.multipliers.total)]) },
        {
          caption: 'Every month',
          columns: ['Month', 'Dasha', 'Score', 'Uncapped score', 'Base dasha score', 'Multiplier total', 'Ashtakavarga avg', 'MD lord AV', 'AD lord AV', 'Navtara avg', 'MD lord Navtara', 'AD lord Navtara', 'Lordship avg', 'Lordship MD+AD'],
          rows: tn.monthlyTransitWeightedScore.map((m) => {
            const x = m.multipliers;
            return [m.month, m.dasha, m.score, m.uncappedScore, m.baseDashaScore, m2(x.total), m2(x.ashtakavargaTransitAvg), m2(x.mdLordAshtakavarga), m2(x.adLordAshtakavarga),
              m2(x.navtaraTransitAvg), m2(x.mdLordNavtara), m2(x.adLordNavtara), m2(x.lordshipTransitAvg), m2(x.lordshipMdAd)];
          }),
        },
        {
          caption: 'Net Dasha Score of each dasha period (before transits)',
          columns: ['Dasha', 'From', 'To', 'Average NDS', 'Mahadasha lord %', 'Antardasha lord %'],
          rows: tn.dashaPeriods.map((p) => [p.dasha, p.from, p.to ?? '', p.averageNds, p.mahadashaLord?.percentage ?? '', p.antardashaLord?.percentage ?? '']),
        },
      ],
    },
    ...timing.map(({ q, r }) => ({
      id: `timing-${q.toLowerCase()}`,
      heading: `Timing of Events (Uttar): ${QUESTION_LABEL[q]}, ${r.window.from} to ${r.window.to}`,
      notes: [`Question: ${r.question}. ${r.explanation}`, ...(r.houseActivation ? [`House activation of houses ${r.houseActivation.questionHouses.join(', ') || '(the most active)'}: ${r.houseActivation.explanation}`] : [])],
      tables: [
        {
          caption: 'Best windows',
          columns: ['From', 'To', 'Avg score', 'Avg uncapped score', 'Peak uncapped score', 'Avg multiplier', 'Dasha', 'Main factors', 'House activation (share, rank of 12)'],
          rows: r.bestWindows.map((w) => [w.from, w.to, w.averageScore, w.averageUncappedScore, w.peakUncappedScore, m2(w.averageMultiplier), w.dasha, (w.mainFactors ?? []).join('; '), activeCell(w)]),
        },
        {
          caption: 'Every month',
          columns: ['Month', 'Dasha', 'Score', 'Uncapped score', 'Multiplier total', 'Question multiplier'],
          rows: r.monthlyScore.map((m) => [m.month, m.dasha, m.score, m.uncappedScore, m2(m.multipliers.total), m2(m.multipliers.timing)]),
        },
      ],
    })),
    ...(custom ? [customSection(custom)] : []),
    {
      id: 'notes',
      heading: 'For AI assistants',
      list: [
        ...AI_RULES,
        `The same data as JSON: ${apiUrl('tara-nirnay-years', args)} , ${apiUrl('tara-nirnay', args)} , ${apiUrl('timing', { ...args, question: 'job' })}`,
        `Plain-text version of this page: ${reportUrl(args, true)}`,
      ],
    },
  ];

  return {
    title: `Tara Nirnay report${b.name ? ` for ${b.name}` : ''}`,
    lead: [
      `${who} ${b.date} at ${b.time} in ${b.place} (${b.lat}, ${b.lon}, timezone ${b.timezone}). Ayanamsha ${b.ayanamsha}. Calculated by Tara Nirnay (taranirnay.com) with the Swiss Ephemeris and the website's default Tara Nirnay settings.`,
      'The dasha score runs from about -100 (very difficult) to +100 (very favourable); weighted by the transits it is not capped, so very good months can go past +100 (the uncapped score is the same number). The multiplier shows how much the transits strengthen (above 1) or weaken (below 1) the running dasha.',
    ],
    links: [
      { label: 'Open the interactive Tara Nirnay graph', href: tn.chartLink },
      { label: 'Open the full birth chart', href: chart.chartLink },
      ...(custom ? [{ label: `Open "${custom.q.name}" in Timing of Events (the rules load in the Custom Question Builder)`, href: custom.r.chartLink }] : []),
      ...(timing.length ? [{ label: 'Open Timing of Events (job)', href: timing[0].r.chartLink }] : []),
    ],
    sections,
  };
}

/** The custom question: its rules (as given), any rules the engine couldn't use, and the results by year and month. */
function customSection({ q, r }: { q: QuestionInput; r: CustomTiming }): Section {
  const lines = ruleLines(q);
  const byYear = (r as { byYear?: { year: number; monthsInWindow: number; averageScore: number; averageMultiplier?: number; bestMonth: { month: string; score: number } }[] }).byYear ?? [];
  return {
    id: 'timing-custom',
    heading: `Your question: ${q.name} (custom rules), ${r.window.from} to ${r.window.to}`,
    notes: [
      'Timing of Events with the rules below, written by the assistant or the person, not a built-in Tara Nirnay question. Say so when you quote it, and list the rules you used.',
      ...(r.warnings?.length ? [`Rules that could not be used (fix them and open the report again): ${r.warnings.join(' ')}`] : []),
      r.explanation,
    ],
    list: [...lines.d.map((x) => `Dasha rule: ${x}`), ...lines.t.map((x) => `Transit rule: ${x}`)],
    tables: [
      {
        caption: 'Best windows',
        columns: ['From', 'To', 'Avg score', 'Avg uncapped score', 'Peak uncapped score', 'Avg multiplier', 'Dasha', 'Main factors', 'House activation (share, rank of 12)'],
        rows: r.bestWindows.map((w) => [w.from, w.to, w.averageScore, w.averageUncappedScore, w.peakUncappedScore, m2(w.averageMultiplier), w.dasha, (w.mainFactors ?? []).join('; '), activeCell(w)]),
      },
      {
        caption: 'By year',
        columns: ['Year', 'Months in window', 'Avg score', 'Avg multiplier', 'Best month', 'Best month score'],
        rows: byYear.map((y) => [y.year, y.monthsInWindow, y.averageScore, m2(y.averageMultiplier), y.bestMonth.month, y.bestMonth.score]),
      },
      {
        caption: 'Every month',
        columns: ['Month', 'Dasha', 'Score', 'Uncapped score', 'Multiplier total', 'Question multiplier', 'Rules that applied'],
        rows: r.monthlyScore.map((m) => [m.month, m.dasha, m.score, m.uncappedScore, m2(m.multipliers.total), m2(m.multipliers.timing), ((m as { factors?: { factor: string }[] }).factors ?? []).map((f) => f.factor).join('; ')]),
      },
    ],
  };
}

const yearRank = (y: Years['bestYearsByMultiplier'][number]): Cell[] => [y.year, y.age, m2(y.averageMultiplier), y.averageUncappedScore, y.averageScore, y.dasha];

function apiUrl(path: string, args: Record<string, unknown>) {
  const qs = new URLSearchParams();
  for (const key of ['date', 'time', 'place', 'lat', 'lon', 'tz', 'ayanamsha', 'question']) if (args[key] !== undefined) qs.set(key, String(args[key]));
  return `${SITE_URL}/api/v1/${path}?${qs.toString()}`;
}

// ---------------------------------------------------------------------------
// Plain text (Markdown) rendering, for /report.txt

const esc = (c: Cell) => String(c).replace(/\|/g, '/').replace(/\s+/g, ' ');

function tableText(t: Table) {
  const lines = [t.caption ? `### ${t.caption}\n` : ''];
  lines.push(`| ${t.columns.map(esc).join(' | ')} |`, `| ${t.columns.map(() => '---').join(' | ')} |`);
  for (const r of t.rows) lines.push(`| ${r.map(esc).join(' | ')} |`);
  if (t.rows.length === 0) lines.push('(none)');
  return lines.join('\n');
}

/** How to write a custom question as URL rules (shown on the usage page). */
export const CUSTOM_QUESTION_HELP = [
  '## Your own question (custom Timing of Events)',
  '',
  'For any "when" question without a built-in answer (a child, passing an exam, moving abroad, property, recovery...), design rules from the chart\'s houses, lords, karakas, sahamas and SBC, and add them to the report address:',
  '',
  '- ask=<name>: what the question is, e.g. ask=Having a child',
  '- d=<target>|<level>|<multiplier>: a dasha rule. level: md, ad, pd, both (MD or AD) or any (MD, AD or PD).',
  '- t=<target>|<relation>|<reference>|<value>|<multiplier>: a transit rule. relation: occupy, aspect (houses only), vedha or latta (nakshatras and sahamas). reference: house (from the lagna), moonhouse (from the Moon), sbc (nakshatra 1-28 counted from the birth star, with Abhijit), nak (1-27), rasi (a sign like "5 (Leo)", or Own, Exalted, Debilitated, Moolatrikona, Friendly, Enemy, Benefic, Malefic) or sahama (a name such as Putra, Vidya, Vivaha, Karma, Artha, Paradesha, Labha).',
  '- target: a planet; "Lord of 5th"; "Lord of 5th from Moon"; a chara karaka (AK, AmK, BK, MK, PK, GK, DK); "MD Lord", "AD Lord"; "Benefic planets only", "Malefic planets only"; "D9 Lagna Lord" and the like. Join alternatives with "or": "Lord of 5th or Lord of 9th" (counts once).',
  '- multiplier: above 1 strengthens a month, below 1 weakens it; the built-in questions use about 1.2 to 1.5, and 0.7 to 0.9 for afflictions. Up to 20 dasha and 30 transit rules.',
  '- Repeat d= and t= for each rule and URL-encode them (| is %7C, a space is +). The built-in questions are left out unless you add timing=all; months sets the window (default 60).',
  '',
  `Example (children): ${SITE_URL}/report.txt?date=1990-05-15&time=14:30&place=Delhi&ask=Having+a+child&d=Lord+of+5th%7Cany%7C1.5&d=Jupiter%7Cany%7C1.3&d=PK%7Cany%7C1.2&t=Jupiter%7Coccupy%7Chouse%7C5%7C1.3&t=Jupiter%7Caspect%7Chouse%7C5%7C1.2&t=Jupiter%7Coccupy%7Csahama%7CPutra%7C1.3&t=Saturn%7Cvedha%7Csahama%7CPutra%7C0.85`,
  '',
  `The report lists the rules it used, warns about any it could not use, and gives the best windows, each year and each month with the rules that applied. Tell the person the rules are your design, not a built-in Tara Nirnay question. Which houses, karakas and sahamas suit which question: the design guide in get_timing_method (MCP), or ${SITE_URL}/api/v1/timing-method.`,
];

export function usageText() {
  return [
    '# Tara Nirnay report',
    '',
    'Real Tara Nirnay (taranirnay.com) results as plain text for AI assistants: birth chart, dasha periods, Tara Nirnay scores per year and per month (with the uncapped score and every multiplier), the best and worst years and windows, and Timing of Events for job, wealth and a good time.',
    '',
    'Open this address with the birth details:',
    REPORT_TEMPLATE,
    `Plain text: ${REPORT_TEXT_TEMPLATE}`,
    '',
    'Parameters: date (YYYY-MM-DD), time (local 24-hour HH:MM), place (city, add the country code when the name is common, e.g. "London, GB"), or lat and lon with an optional tz (IANA, e.g. Asia/Kolkata). Optional: name, ayanamsha (default Raman), from (first month, YYYY-MM-DD), months (1-120, default 24), fromYear and toYear, timing (all, none, or any of job,wealth,marriage,goodTime).',
    '',
    `Example: ${REPORT_EXAMPLE}`,
    '',
    ...CUSTOM_QUESTION_HELP,
    '',
    ...AI_RULES.map((r) => `- ${r}`),
  ].join('\n');
}

export function reportText(out: ReportOutcome): string {
  if (out.kind === 'usage') return usageText();
  if (out.kind === 'error') {
    return [
      '# Tara Nirnay report: the birth details need checking',
      '',
      out.message,
      ...(out.suggestions?.length ? ['', ...out.suggestions.map((s) => `- ${s.label}: ${s.href.replace('/report?', '/report.txt?')}`)] : []),
      '',
      'Do not guess Tara Nirnay results; ask the person for the missing or ambiguous detail.',
    ].join('\n');
  }
  const d = out.doc;
  const parts = [`# ${d.title}`, '', ...d.lead, '', ...d.links.map((l) => `- ${l.label}: ${l.href}`)];
  for (const s of d.sections) {
    parts.push('', `## ${s.heading}`, '');
    for (const n of s.notes ?? []) parts.push(n, '');
    for (const li of s.list ?? []) parts.push(`- ${li}`);
    for (const t of s.tables ?? []) parts.push('', tableText(t));
  }
  return parts.join('\n') + '\n';
}
