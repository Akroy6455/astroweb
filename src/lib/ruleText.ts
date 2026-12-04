// Custom Timing of Events rules written as short text, so an AI assistant that can only open URLs can
// design its own question and run it through /report.txt (or a chart link) without writing JSON:
//
//   ask=Having a child
//   d=Lord of 5th|any|1.5                       dasha rule:   target | level | multiplier
//   t=Jupiter|occupy|moonhouse|5|1.3            transit rule: target | relation | reference | value | multiplier
//   t=Saturn|vedha|sahama|Putra|0.8
//
// Levels, relations and references take short aliases or the builder's own names. The result is the
// same question object the Custom Question Builder and get_timing_of_custom_question use.

import { DASHA_LEVELS, REFERENCE_TYPES, RELATIONS } from '@/lib/customTiming';
import type { QuestionInput } from '@/lib/questionLink';

type Level = (typeof DASHA_LEVELS)[number];
type Relation = (typeof RELATIONS)[number];
type Reference = (typeof REFERENCE_TYPES)[number];

const key = (s: string) => s.trim().toLowerCase().replace(/[\s_()-]+/g, '');

const LEVEL_ALIASES: Record<string, Level> = { md: 'MD', ad: 'AD', pd: 'PD', both: 'Both', any: 'Any', mdorad: 'Both', mahadasha: 'MD', antardasha: 'AD', pratyantardasha: 'PD' };

const RELATION_ALIASES: Record<string, Relation> = {
  occupy: 'Occupying', occupying: 'Occupying', in: 'Occupying', transit: 'Occupying', transiting: 'Occupying',
  aspect: 'House aspect', houseaspect: 'House aspect', aspecting: 'House aspect', drishti: 'House aspect',
  vedha: 'Vedha', latta: 'Latta', lata: 'Latta',
};

const REFERENCE_ALIASES: Record<string, Reference> = {
  house: 'House in ascendant chart', lagnahouse: 'House in ascendant chart', ascendant: 'House in ascendant chart', asc: 'House in ascendant chart', lagna: 'House in ascendant chart', houseinascendantchart: 'House in ascendant chart',
  moonhouse: 'House in moon chart', moon: 'House in moon chart', chandra: 'House in moon chart', houseinmoonchart: 'House in moon chart',
  sbc: 'Nakshatra (SBC 28)', sbc28: 'Nakshatra (SBC 28)', nakshatrasbc28: 'Nakshatra (SBC 28)', nak28: 'Nakshatra (SBC 28)',
  nak: 'Nakshatra (27)', nak27: 'Nakshatra (27)', nakshatra: 'Nakshatra (27)', nakshatra27: 'Nakshatra (27)',
  rasi: 'Rasi', rashi: 'Rasi', sign: 'Rasi',
  sahama: 'Sahama', saham: 'Sahama',
};

const num = (s: string) => (s.trim() !== '' && Number.isFinite(Number(s)) ? Number(s) : undefined);

function multiplier(s: string | undefined, rule: string, errors: string[]): number | undefined {
  const m = num(s ?? '');
  if (m === undefined || m <= 0 || m > 5) {
    errors.push(`"${rule}": the multiplier must be a number above 0 and up to 5 (above 1 strengthens, below 1 weakens).`);
    return undefined;
  }
  return m;
}

export type ParsedRules = { ok: true; question: QuestionInput } | { ok: false; errors: string[] };

/** Parses the d= and t= rules. Returns every problem at once, so the assistant can fix them in one go. */
export function parseRuleText(name: string | undefined, dashaLines: string[], transitLines: string[]): ParsedRules {
  const errors: string[] = [];
  const question: QuestionInput = { name: (name ?? '').trim().slice(0, 80) || 'Custom question', dashaRules: [], transitRules: [] };
  if (dashaLines.length > 20) errors.push('At most 20 dasha rules (d=).');
  if (transitLines.length > 30) errors.push('At most 30 transit rules (t=).');

  for (const line of dashaLines.slice(0, 20)) {
    const parts = line.split('|').map((p) => p.trim());
    if (parts.length !== 3) {
      errors.push(`"${line}": a dasha rule is target|level|multiplier, e.g. "Lord of 5th|any|1.5".`);
      continue;
    }
    const [target, lv, mult] = parts;
    const level = LEVEL_ALIASES[key(lv)];
    if (!target) errors.push(`"${line}": the target is missing.`);
    if (!level) errors.push(`"${line}": the level must be md, ad, pd, both (MD or AD) or any (MD, AD or PD).`);
    const m = multiplier(mult, line, errors);
    if (target && level && m !== undefined) question.dashaRules.push({ target, level, multiplier: m });
  }

  for (const line of transitLines.slice(0, 30)) {
    const parts = line.split('|').map((p) => p.trim());
    if (parts.length !== 5) {
      errors.push(`"${line}": a transit rule is target|relation|reference|value|multiplier, e.g. "Jupiter|occupy|moonhouse|5|1.3".`);
      continue;
    }
    const [target, rel, ref, value, mult] = parts;
    const relation = RELATION_ALIASES[key(rel)];
    const referenceType = REFERENCE_ALIASES[key(ref)];
    if (!target) errors.push(`"${line}": the target is missing.`);
    if (!relation) errors.push(`"${line}": the relation must be occupy, aspect, vedha or latta.`);
    if (!referenceType) errors.push(`"${line}": the reference must be house, moonhouse, sbc, nak, rasi or sahama.`);
    if (!value) errors.push(`"${line}": the value is missing (a house 1-12, a nakshatra number, a sign like "5 (Leo)" or "Own", or a sahama name).`);
    const m = multiplier(mult, line, errors);
    if (target && relation && referenceType && value && m !== undefined) {
      question.transitRules.push({ target, relation, referenceType, referenceValue: num(value) ?? value, multiplier: m });
    }
  }

  if (!errors.length && !question.dashaRules.length && !question.transitRules.length) errors.push('Give at least one rule (d= or t=).');
  return errors.length ? { ok: false, errors } : { ok: true, question };
}

/** The rules written back as text lines (for the report and for links). */
export function ruleLines(q: QuestionInput): { d: string[]; t: string[] } {
  return {
    d: q.dashaRules.map((r) => `${r.target}|${r.level}|${r.multiplier}`),
    t: q.transitRules.map((r) => `${r.target}|${r.relation}|${r.referenceType}|${r.referenceValue}|${r.multiplier}`),
  };
}
