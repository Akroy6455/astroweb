// Parashari sign aspects (graha drishti). Kept in its own file with no
// dependencies so browser code (the custom timing rules) can use it without
// pulling in the Swiss Ephemeris. Also used by awasthas.ts.

/** Whether a planet in `aspectorSign` aspects `aspectedSign` (sign indexes 0-11). */
export function isAspecting(aspector: string, aspectorSign: number, aspectedSign: number): boolean {
  if (aspectorSign === aspectedSign) return false;
  const dist = (aspectedSign - aspectorSign + 12) % 12 + 1;
  if (dist === 7) return true;
  if (aspector === 'Mars' && (dist === 4 || dist === 8)) return true;
  if ((aspector === 'Jupiter' || aspector === 'Rahu' || aspector === 'Ketu') && (dist === 5 || dist === 9)) return true;
  if (aspector === 'Saturn' && (dist === 3 || dist === 10)) return true;
  return false;
}
