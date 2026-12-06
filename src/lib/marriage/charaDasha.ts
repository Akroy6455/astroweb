// Jaimini Chara (Rasi) dasha: periods of the signs, not the planets.
//
// From the Jaimini Sutras 1.1.27-28 (B. Suryanarain Rao's translation and notes):
//  - a sign's years are counted from the sign to its lord: forward from Aries, Taurus, Gemini,
//    Libra, Scorpio and Sagittarius, backward from Cancer, Leo, Virgo, Capricorn, Aquarius and
//    Pisces (the exceptions for Taurus, Scorpio, Leo and Aquarius are in his note on 1.1.27);
//  - the lord in its own sign gives 12 years; exaltation adds a year, debilitation takes one;
//  - Scorpio has two lords (Mars and Ketu) and Aquarius two (Saturn and Rahu); the stronger is
//    used: both in the sign gives 12; one in it, the other is used; otherwise the one in a sign it
//    owns, then the one with more planets, then the exalted one, then the one in the stronger sign (dual > fixed > movable),
//    then the one giving more years.
// Later practice (K.N. Rao, "Predicting through Jaimini's Chara Dasha"), used for what the
// translation leaves open: years = signs counted minus one; the sequence runs forward from the
// Lagna when the 9th from it is one of the forward signs, else backward; the second cycle gives
// 12 minus the first cycle's years; each period splits into 12 equal sub-periods (antardashas)
// starting from the next sign in the period sign's own direction, the period sign last.
import { SIGN_LORD } from './natal';

const FORWARD = new Set([0, 1, 2, 6, 7, 8]);
const EXALT: Record<string, number> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const YEAR_MS = 365.2422 * 86400000;

/** Signs counted from `from` to `to`, inclusive, in `from`'s own direction (1-12). */
export const countSigns = (from: number, to: number) =>
  FORWARD.has(from) ? ((to - from + 12) % 12) + 1 : ((from - to + 12) % 12) + 1;

const signStrength = (s: number) => s % 3; // movable 0, fixed 1, dual 2

export interface CharaPeriod { sign: number; start: number; end: number; years: number }
export interface CharaDasha { forward: boolean; periods: CharaPeriod[]; lordUsed: Record<number, string> }

export function computeCharaDasha(lagnaSign: number, signOf: (p: string) => number | undefined, birthMs: number): CharaDasha {
  const occupants = (s: number) => ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'].filter(p => signOf(p) === s);
  const yearsBy = (s: number, lord: string) => {
    const ls = signOf(lord);
    if (ls === undefined) return 0;
    const n = countSigns(s, ls);
    let y = n === 1 ? 12 : n - 1;
    if (EXALT[lord] !== undefined) {
      if (EXALT[lord] === ls) y += 1;
      else if ((EXALT[lord] + 6) % 12 === ls) y -= 1;
    }
    return Math.max(0, Math.min(12, y));
  };
  const lordUsed: Record<number, string> = {};
  const firstYears = (s: number): number => {
    const lords = s === 7 ? ['Mars', 'Ketu'] : s === 10 ? ['Saturn', 'Rahu'] : [SIGN_LORD[s]];
    if (lords.length === 1) { lordUsed[s] = lords[0]; return yearsBy(s, lords[0]); }
    const [a, b] = lords;
    const inA = signOf(a) === s, inB = signOf(b) === s;
    if (inA && inB) { lordUsed[s] = `${a} and ${b}`; return 12; }
    if (inA || inB) { const l = inA ? b : a; lordUsed[s] = l; return yearsBy(s, l); }
    const score = (l: string) => {
      const ls = signOf(l)!;
      return [SIGN_LORD[ls] === l ? 1 : 0, occupants(ls).length - 1, EXALT[l] === ls ? 1 : 0, signStrength(ls), yearsBy(s, l)];
    };
    const sa = score(a), sb = score(b);
    let pick = a;
    for (let i = 0; i < sa.length; i++) { if (sa[i] !== sb[i]) { pick = sa[i] > sb[i] ? a : b; break; } }
    lordUsed[s] = pick;
    return yearsBy(s, pick);
  };

  const forward = FORWARD.has((lagnaSign + 8) % 12);
  const order = Array.from({ length: 12 }, (_, i) => (forward ? lagnaSign + i : lagnaSign - i + 12) % 12);
  const first = order.map(s => ({ sign: s, years: firstYears(s) }));
  const second = first.map(p => ({ sign: p.sign, years: 12 - p.years }));
  const periods: CharaPeriod[] = [];
  let t = birthMs;
  for (const p of [...first, ...second]) {
    if (p.years <= 0) continue;
    const end = t + p.years * YEAR_MS;
    periods.push({ sign: p.sign, start: t, end, years: p.years });
    t = end;
  }
  return { forward, periods, lordUsed };
}

/** The running period and sub-period at `ms`. */
export function charaAt(d: CharaDasha, ms: number): { md: number; ad: number } | null {
  const p = d.periods.find(x => ms >= x.start && ms < x.end);
  if (!p) return null;
  const k = Math.min(11, Math.floor(((ms - p.start) / (p.end - p.start)) * 12));
  const step = FORWARD.has(p.sign) ? 1 : -1;
  const ad = (((p.sign + step * (k + 1)) % 12) + 12) % 12;
  return { md: p.sign, ad };
}
