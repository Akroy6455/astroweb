// Transit-weighted Net Dasha Flow: the final score plotted on the Tara Nirnay
// and Uttar (Timing of Events) graphs. Shared by the TransitChart component
// and the AI tools (/mcp) so both always report the same numbers.

import { applyAsymptoticCap, type NDSWeights } from '@/lib/nds_engine';

export interface TransitDataPoint {
  date: string;
  baseNds: number;
  avgMultiplier: number;
  mdLordMultiplier: number;
  adLordMultiplier: number;
  avgNavtaraMultiplier?: number;
  mdLordNavtaraMultiplier?: number;
  adLordNavtaraMultiplier?: number;
  mdPlanet?: string;
  adPlanet?: string;
  pdPlanet?: string;
  advancedTriggers?: Record<string, { mAsc: boolean; mMoon: boolean; bAsc: boolean; bMoon: boolean }>;
  timingMultiplier?: number;
  timingBreakdown?: { key: string; name: string; value: number }[];
}

export type ScoredTransitPoint<T extends TransitDataPoint = TransitDataPoint> = T & {
  /** Score as plotted. Not limited to ±100: strong transits can push it to +150 or more.
   *  (Only the optional soft-cap view squeezes it back towards ±100.) */
  finalScore: number;
  /** The score without the optional soft cap (equals finalScore unless softCap is on) */
  rawScore: number;
  advAvgM: number;
  advMdAdM: number;
  M: number;
};

const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/** Scores one transit point. Scores are uncapped; `softCap` squeezes large values towards ±100 for display. */
export function scoreTransitPoint<T extends TransitDataPoint>(
  d: T,
  weights: NDSWeights,
  softCap = false,
): ScoredTransitPoint<T> {
  let mBonus = 0;

  if (weights.enableTransitMultiplier) mBonus += d.avgMultiplier - 1.0;
  if (weights.enableMdAdTransitMultiplier) {
    mBonus += d.mdLordMultiplier - 1.0;
    mBonus += d.adLordMultiplier - 1.0;
  }

  if (weights.enableNavtaraTransit && d.avgNavtaraMultiplier) {
    mBonus += d.avgNavtaraMultiplier - 1.0;
  }
  if (weights.enableNavtaraMdAd && d.mdLordNavtaraMultiplier && d.adLordNavtaraMultiplier) {
    mBonus += d.mdLordNavtaraMultiplier - 1.0;
    mBonus += d.adLordNavtaraMultiplier - 1.0;
  }

  const calcAdvM = (planet?: string) => {
    if (!d.advancedTriggers || !planet || !d.advancedTriggers[planet]) return 1.0;
    const t = d.advancedTriggers[planet];
    let sum = 0;
    let count = 0;
    if (t.mAsc) { sum += weights.advancedMaleficAsc ?? 0.6; count++; }
    if (t.mMoon) { sum += weights.advancedMaleficMoon ?? 0.8; count++; }
    if (t.bAsc) { sum += weights.advancedBeneficAsc ?? 1.4; count++; }
    if (t.bMoon) { sum += weights.advancedBeneficMoon ?? 1.2; count++; }
    return count > 0 ? sum / count : 1.0;
  };

  let advAvgM = 1.0;
  let advMdAdM = 1.0;

  if (weights.enableLordshipTransit && d.advancedTriggers) {
    advAvgM = PLANETS.reduce((acc, p) => acc + calcAdvM(p), 0) / 7;
    mBonus += advAvgM - 1.0;
  }
  if (weights.enableLordshipMdAdTransit && d.advancedTriggers) {
    advMdAdM = calcAdvM(d.mdPlanet) * calcAdvM(d.adPlanet);
    mBonus += calcAdvM(d.mdPlanet) - 1.0;
    mBonus += calcAdvM(d.adPlanet) - 1.0;
  }

  const tMultiplier = d.timingMultiplier || 1.0;
  mBonus += tMultiplier - 1.0;

  let finalScore = 0;
  const M = Math.max(0.1, 1.0 + mBonus);
  const includeBase = weights.enableBaseNdsInTransit ?? true;
  if (includeBase) {
    finalScore = d.baseNds >= 0 ? d.baseNds * M : d.baseNds / Math.max(0.01, M);
  } else {
    finalScore = M * 100;
  }

  const rawScore = finalScore;
  if (softCap) finalScore = applyAsymptoticCap(finalScore);
  return { ...d, finalScore, rawScore, advAvgM, advMdAdM, M };
}
