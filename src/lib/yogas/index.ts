// Classical yoga detection. detectYogas(chart) runs every rule against the chart the
// site already computes and returns the yogas that qualify, with why, strength and sources.

import { YogaChart, type ChartInput } from './chart';
import type { Strength, YogaDef, YogaResult } from './types';
import { CATEGORY_ORDER } from './categories';
import { MAHAPURUSHA } from './rules/mahapurusha';
import { MOON_SUN } from './rules/moonSun';
import { NABHASA } from './rules/nabhasa';
import { RAJA } from './rules/raja';
import { DHANA } from './rules/dhana';
import { NEECHA_BHANGA, PARIVARTANA, VIPARITA } from './rules/special';
import { NAMED } from './rules/named';
import { JAIMINI } from './rules/jaimini';
import { PRAVRAJYA } from './rules/pravrajya';
import { LAGNA } from './rules/lagna';
import { BRIHAT, withVarahamihira } from './rules/brihat';
import { BRIHAT_MORE } from './rules/brihatMore';

export { YogaChart } from './chart';
export type { YogaCategory, YogaDef, YogaResult, Strength } from './types';
export { SOURCES, sourceUrl, formatRef } from './sources';
export { CATEGORY_ORDER, CATEGORY_INFO } from './categories';
export { bjReadings, READING_GROUPS, type Reading, type ReadingGroup } from './bjReadings';

export const ALL_YOGAS: YogaDef[] = [
  ...MAHAPURUSHA, ...RAJA, ...DHANA, ...LAGNA, ...MOON_SUN, ...NABHASA,
  ...PARIVARTANA, ...VIPARITA, ...NEECHA_BHANGA, ...JAIMINI, ...NAMED, ...PRAVRAJYA, ...BRIHAT, ...BRIHAT_MORE,
].map(withVarahamihira);

const STRENGTH_RANK: Record<Strength, number> = { full: 0, partial: 1, cancelled: 2 };

/** Run every rule against one chart. Returns [] for charts without enough data. */
export function detectYogas(data: ChartInput | null | undefined, defs: YogaDef[] = ALL_YOGAS): YogaResult[] {
  if (!data) return [];
  let chart: YogaChart;
  try { chart = new YogaChart(data); } catch { return []; }
  const out: YogaResult[] = [];
  for (const def of defs) {
    let raw;
    try { raw = def.detect(chart); } catch (e) {
      if (process.env.NODE_ENV !== 'production') console.warn(`yoga rule ${def.id} failed`, e);
      continue;
    }
    if (!raw) continue;
    const { detect: _detect, ...meta } = def;
    void _detect;
    for (const hit of Array.isArray(raw) ? raw : [raw]) out.push({ def: meta, hit: { ...hit, strength: hit.strength ?? 'full' } });
  }
  const cat = (r: YogaResult) => CATEGORY_ORDER.indexOf(r.def.category);
  return out.sort((a, b) => cat(a) - cat(b) || STRENGTH_RANK[a.hit.strength] - STRENGTH_RANK[b.hit.strength]);
}

/** Counts for the summary line. */
export function summarize(results: YogaResult[]) {
  return {
    total: results.length,
    full: results.filter(r => r.hit.strength === 'full').length,
    partial: results.filter(r => r.hit.strength === 'partial').length,
    cancelled: results.filter(r => r.hit.strength === 'cancelled').length,
  };
}
