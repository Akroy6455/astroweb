import type { YogaChart } from './chart';
import type { SourceKey } from './sources';

export type YogaCategory =
  | 'Mahapurusha' | 'Raja' | 'Dhana' | 'Lagna' | 'Chandra' | 'Surya' | 'Nabhasa'
  | 'Parivartana' | 'Viparita' | 'Neecha Bhanga' | 'Jaimini' | 'Named' | 'Dvigraha' | 'Stri' | 'Pravrajya' | 'Arishta';

/** A citation: the text, then chapter.verse (or chapter, rule) as the cited translation numbers it. */
export interface SourceRef { src: SourceKey; ref: string; note?: string }

export type Strength = 'full' | 'partial' | 'cancelled';

export interface YogaHit {
  /** Why it qualifies, written from this chart's actual placements. */
  why: string;
  strength?: Strength;
  /** For a cancelled or weakened yoga: what cancels or weakens it. */
  caveat?: string;
  /** Extra name for this instance (e.g. "Shubha Vesi", "Maha Parivartana: 2nd and 9th lords"). */
  label?: string;
}

export interface YogaDef {
  id: string;
  name: string;
  aka?: string;
  category: YogaCategory;
  /** The classical rule in one line. */
  rule: string;
  /** Results, in our own words. */
  result: string;
  sources: SourceRef[];
  /** Variants or translator notes worth knowing. */
  variant?: string;
  /** Returns one or more hits when the yoga is present (or present but cancelled). */
  detect: (c: YogaChart) => YogaHit | YogaHit[] | null;
}

export interface YogaResult {
  def: Omit<YogaDef, 'detect'>;
  hit: YogaHit & { strength: Strength };
}
