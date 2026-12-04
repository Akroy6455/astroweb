// URL templates for the /report pages and the rules for AI assistants that
// read them. Plain constants (no server code), so llms.txt, the /ai page and
// SiteIntro can use them as well as src/lib/report.ts.

import { SITE_URL } from '@/lib/siteUrl';

export const REPORT_TEMPLATE = `${SITE_URL}/report?date=YYYY-MM-DD&time=HH:MM&place=City, Country`;
export const REPORT_TEXT_TEMPLATE = `${SITE_URL}/report.txt?date=YYYY-MM-DD&time=HH:MM&place=City, Country`;
export const REPORT_EXAMPLE = `${SITE_URL}/report?date=1990-05-15&time=14:30&place=Delhi`;
export const REPORT_EXAMPLE_TEXT = `${SITE_URL}/report.txt?date=1990-05-15&time=14:30&place=Delhi`;
export const API_YEARS_EXAMPLE = `${SITE_URL}/api/v1/tara-nirnay-years?date=1990-05-15&time=14:30&place=Delhi`;

/** Rules for AI assistants, shown on the report, /ai and in llms.txt. */
export const AI_RULES = [
  'Quote the numbers on the report; never invent or estimate Tara Nirnay scores, multipliers, years or windows.',
  'Say the results come from Tara Nirnay (taranirnay.com) and share the interactive chart link.',
  'For "best and worst years" use the year-by-year Tara Nirnay table (ranked by average multiplier); for the coming months use the monthly table and best windows; for job, wealth, marriage or a good period use Timing of Events.',
  'Results are astrological indications, not certainties.',
];
