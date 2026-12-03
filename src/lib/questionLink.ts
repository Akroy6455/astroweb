// Custom Timing of Events questions outside the website: in chart links
// (?cq=...), in text pasted into the Custom Question Builder, and in the AI
// tools. One schema validates all of them, so a question an AI designs is
// exactly what the builder can show, edit and save.
//
// Link format: cq = base64url(JSON {v:1, n:name, t:[transit rules], d:[dasha rules]})
// with each rule as a short array, to keep links short:
//   transit: [target, relation, referenceType, referenceValue, multiplier]
//   dasha:   [target, level, multiplier]

import { z } from 'zod';
import { DASHA_LEVELS, REFERENCE_TYPES, RELATIONS } from '@/lib/customTiming';
import type { CustomQuestion } from '@/lib/timing_engine';

export const dashaRuleSchema = z.object({
  target: z.string().min(1).max(200).describe('Planet, "Lord of 7th", "Lord of 7th from Moon", "DK", "MD Lord", "Benefic planets only", "D9 Lagna Lord"...'),
  level: z.enum(DASHA_LEVELS).describe('MD, AD, PD, Both (MD or AD) or Any (MD, AD or PD)'),
  multiplier: z.number().positive().max(5).describe('Above 1 strengthens, below 1 weakens'),
});

export const transitRuleSchema = z.object({
  target: z.string().min(1).max(200).describe('Transiting planet or group, same names as dasha targets'),
  relation: z.enum(RELATIONS).describe('Occupying; House aspect (houses only); Vedha or Latta (nakshatras and Sahamas)'),
  referenceType: z.enum(REFERENCE_TYPES),
  referenceValue: z.union([z.number(), z.string().max(120)]).describe('House 1-12; nakshatra counted from the birth star (1-28 SBC, 1-27); Rasi like "7 (Libra)" or "Exalted"/"Own"/...; Sahama name like "Vivaha"'),
  multiplier: z.number().positive().max(5),
});

export const customQuestionSchema = z.object({
  name: z.string().trim().min(1).max(80).describe('Short name, e.g. "Travel abroad"'),
  dashaRules: z.array(dashaRuleSchema).max(20).default([]),
  transitRules: z.array(transitRuleSchema).max(30).default([]),
});

export type QuestionInput = z.infer<typeof customQuestionSchema>;

/** Any question with rules: validated input, or one saved in the builder/engine. */
type QuestionLike = {
  name: string;
  transitRules: { target: string; relation: string; referenceType: string; referenceValue: number | string; multiplier: number }[];
  dashaRules: { target: string; level: string; multiplier: number }[];
};

/** Adds rule ids (and a question id) so the engine and the builder can use it. */
export function withIds(q: QuestionInput, id: string): CustomQuestion {
  const stamp = Date.now();
  return {
    id,
    name: q.name,
    dashaRules: q.dashaRules.map((r, i) => ({ ...r, id: `dr_${stamp}_${i}` })),
    transitRules: q.transitRules.map((r, i) => ({ ...r, id: `tr_${stamp}_${i}` })),
  };
}

// ---------- base64url (works in the browser and on the server) ----------

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

// ---------- link code ----------

/** Longest code accepted from a URL (a 30 + 20 rule question is ~3,000). */
export const MAX_CODE_LENGTH = 6000;

/** The `cq` value for a chart link. */
export function encodeQuestion(q: QuestionLike): string {
  return toBase64Url(JSON.stringify({
    v: 1,
    n: q.name,
    t: q.transitRules.map((r) => [r.target, r.relation, r.referenceType, r.referenceValue, r.multiplier]),
    d: q.dashaRules.map((r) => [r.target, r.level, r.multiplier]),
  }));
}

export type ParsedQuestion = { ok: true; question: QuestionInput } | { ok: false; error: string };

function validate(raw: unknown): ParsedQuestion {
  const parsed = customQuestionSchema.safeParse(raw);
  if (parsed.success) return { ok: true, question: parsed.data };
  const first = parsed.error.issues[0];
  const where = first?.path.length ? ` (${first.path.join('.')})` : '';
  return { ok: false, error: `This question has a rule the builder doesn't support${where}: ${first?.message ?? 'invalid'}.` };
}

/** Reads a `cq` link code. */
export function decodeQuestion(code: string): ParsedQuestion {
  if (!code || code.length > MAX_CODE_LENGTH || !/^[A-Za-z0-9_-]+$/.test(code)) {
    return { ok: false, error: 'The question in this link is missing or damaged.' };
  }
  let data: unknown;
  try {
    data = JSON.parse(fromBase64Url(code));
  } catch {
    return { ok: false, error: 'The question in this link is damaged and could not be read.' };
  }
  return validate(expandCompact(data));
}

/** The short link form -> the builder form; anything else is returned as is. */
function expandCompact(data: unknown): unknown {
  if (!data || typeof data !== 'object' || !('v' in data) || !('n' in data)) return data;
  const c = data as { n: unknown; t?: unknown; d?: unknown };
  const rows = (x: unknown) => (Array.isArray(x) ? x : []).filter(Array.isArray) as unknown[][];
  return {
    name: c.n,
    transitRules: rows(c.t).map(([target, relation, referenceType, referenceValue, multiplier]) => ({ target, relation, referenceType, referenceValue, multiplier })),
    dashaRules: rows(c.d).map(([target, level, multiplier]) => ({ target, level, multiplier })),
  };
}

/**
 * Reads a question pasted into the builder: a Tara Nirnay link (or just its
 * cq code), the builder's own JSON, or the JSON an AI tool returned
 * ({ question: "Name", rules: { dashaRules, transitRules } }).
 */
export function parseQuestionText(text: string): ParsedQuestion {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: 'Paste a question first.' };

  // A link, or a bare link code
  const cq = /[?&]cq=([A-Za-z0-9_-]+)/.exec(trimmed)?.[1] ?? (/^[A-Za-z0-9_-]{20,}$/.test(trimmed) ? trimmed : null);
  if (cq) return decodeQuestion(cq);

  // JSON, possibly wrapped in a code block or surrounded by other text
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end <= start) {
    return { ok: false, error: 'Paste a Tara Nirnay question link, or the question as JSON (with a name and its rules).' };
  }
  let data: unknown;
  try {
    data = JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return { ok: false, error: "That text isn't valid JSON. Copy the whole question, from the first { to the last }." };
  }
  const obj = expandCompact(data) as Record<string, unknown>;
  if (obj && typeof obj === 'object') {
    // AI tool output: { question: "Name", rules: { dashaRules, transitRules } }
    if (typeof obj.question === 'string' && obj.rules && typeof obj.rules === 'object') {
      return validate({ name: obj.question, ...(obj.rules as object) });
    }
    // Wrapped: { question: { name, dashaRules, transitRules } }
    if (obj.question && typeof obj.question === 'object') return validate(expandCompact(obj.question));
  }
  return validate(obj);
}

/** Pretty JSON for copying out of the builder (no ids). */
export function questionToText(q: QuestionLike): string {
  return JSON.stringify({
    name: q.name,
    transitRules: q.transitRules.map(({ target, relation, referenceType, referenceValue, multiplier }) => ({ target, relation, referenceType, referenceValue, multiplier })),
    dashaRules: q.dashaRules.map(({ target, level, multiplier }) => ({ target, level, multiplier })),
  }, null, 2);
}
