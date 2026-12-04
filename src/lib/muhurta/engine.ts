// The Muhurta search. For a date range and a place it builds the panchanga once
// (cached), cuts the range wherever anything the rules look at changes (an anga,
// a muhurta, a visha ghati, a gandanta or sankranti window), evaluates the rules
// once per stretch, and groups the stretches into windows of the same grade.
// A year is about 15,000 stretches; the whole search takes well under a second.

import tzlookup from 'tz-lookup';
import { DateTime } from 'luxon';
import { getKaranaName } from '../panchang';
import { elongation, jdToMs, moonLongitude, msToJd, siderealAscendant, sunLongitude, yogaAngle, ayanamshaAt } from './astro';
import { godhuliSpans, lagnaGandantaSpans, risingSignSegments } from './lagna';
import { localEclipses, sampledSegments, setSpans, youthAndAge, type Eclipse } from './planets';
import { dayFrames, nextCrossing, prevCrossing, segments, type DayFrame, type Segment } from './timeline';
import { ABHIJIT_FROM, ABHIJIT_TO, REGIONS, REGION_LABEL, nak28, type Region } from './handbook';
import { lunarMonths, type LunarMonth } from './calendar';
import { muhurtasForDay, type MuhurtaSlot } from './muhurtas';
import { MONTH_NAMES, SIGN_NAMES, TARA_WEIGHTS, VISHA_GHATI, YOGA_AVOID, ayanaOfSunSign } from './tables';
import { NAKSHATRAS } from '../panchang';
import { EVENTS, isEventId, DIRECTIONS, type Direction, type EventId } from './events';
import { COMMON_CAUTIONS, evaluate, rulesFor, type Effect, type Hit, type MomentState, type PersonState, type Profile, type RuleContext } from './rules';
import { citationUrl, type Layer } from './sources';

const NADIKA = 24 * 60000;
export const MAX_DAYS = 366;

export interface Person {
  who: string;
  /** Sidereal longitude of the birth Moon, with the same ayanamsha as the search */
  moonLon: number;
  /** Sidereal longitude of the birth ascendant, for the 8th-from-lagna check (optional) */
  lagnaLon?: number;
}

/** The grahas after the Sun and the Moon, in the GRAHAS order. */
type SlowGraha = 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn' | 'Rahu' | 'Ketu';
const SLOW: SlowGraha[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const DAY_MS = 86400000;

export interface MuhurtaInput {
  event: EventId;
  /** First day, YYYY-MM-DD at the place */
  date: string;
  days: number;
  lat: number;
  lon: number;
  tz?: string;
  ayanamshaKey: string;
  setAyanamsha: (jd: number) => void;
  direction?: Direction;
  strict?: boolean;
  /** Month rules by the Sun’s sign (solar, default) or by the amanta lunar month */
  months?: 'solar' | 'lunar';
  /** Classical texts as written (default), or common practice as published panchangs apply them */
  profile?: Profile;
  /** Regional rules to add (default none): north = MC's Madhyadesha rules and Kharmas, south = Rahu kalam, west = Choghadiya */
  region?: Region;
  people?: Person[];
}

export type Grade = 'clean' | 'cautions' | 'remedy' | 'rejected';
export const GRADE_LABEL: Record<Grade, string> = { clean: 'Clean', cautions: 'With cautions', remedy: 'With remedy', rejected: 'Avoid' };
const GRADE_RANK: Record<Grade, number> = { clean: 0, cautions: 1, remedy: 2, rejected: 3 };

export interface HitOut {
  id: string;
  effect: Effect;
  text: string;
  refs: { ref: string; url?: string }[];
  layer: Layer;
  checked: boolean;
}

export interface WindowOut {
  start: number;
  end: number;
  grade: Grade;
  dayDate: string;
  vara: number;
  /** The strongest stretch inside the window */
  best: {
    start: number;
    end: number;
    score: number;
    tithi: number;
    nakshatra: number;
    yoga: number;
    karanaName: string;
    /** Rising sign, 0 = Aries */
    lagna: number;
    muhurta: { n: number; part: 'day' | 'night'; deity: string };
    month: string;
    /** Solar month from the Sun’s sign */
    solarMonth: string;
    people: PersonState[];
    /** Average Tara Nirnay weight of the people's taras (1 when nobody is given) */
    taraWeight: number;
    reasons: HitOut[];
    cautions: HitOut[];
  };
}

export interface DayOut {
  date: string;
  vara: number;
  sunrise: number;
  nextSunrise: number;
  grade: Grade;
  bestScore: number;
  /** Minutes in windows that aren't rejected */
  usableMinutes: number;
  /** For a day with nothing usable: the faults that cover most of it */
  reasons: string[];
}

export interface MuhurtaResult {
  event: EventId;
  label: string;
  tz: string;
  start: number;
  end: number;
  ayanamshaDeg: number;
  strict: boolean;
  months: 'solar' | 'lunar';
  profile: Profile;
  region: Region;
  direction?: Direction;
  people: { who: string; nakshatra: string; sign: string }[];
  windows: WindowOut[];
  days: DayOut[];
  notes: string[];
  computeMs: number;
}

// ---------------------------------------------------------------- panchanga for a range (cached)

interface Span {
  start: number;
  end: number;
}

interface Base {
  tz: string;
  start: number;
  end: number;
  ayanamshaDeg: number;
  frames: DayFrame[];
  tithi: Segment[];
  tithiSunrises: number[];
  karana: Segment[];
  nakshatra: Segment[];
  yoga: Segment[];
  moonSign: Segment[];
  sunNakshatra: Segment[];
  sunSign: Segment[];
  months: LunarMonth[];
  muhurtas: MuhurtaSlot[];
  lagna: Segment[];
  lagnaGandanta: Span[];
  godhuli: Span[];
  grahaSign: Record<SlowGraha, Segment[]>;
  grahaNakshatra: Record<SlowGraha, Segment[]>;
  /** Jupiter and Venus set (invisible near the Sun), and their infancy and old age */
  set: Record<'Jupiter' | 'Venus', Span[]>;
  infancy: Record<'Jupiter' | 'Venus', Span[]>;
  oldAge: Record<'Jupiter' | 'Venus', Span[]>;
  /** Eclipses at the place from six months before the range */
  eclipses: Eclipse[];
  afterTotal: Span[];
  afterPartial: Span[];
  visha: Span[];
  yogaBad: Span[];
  gandantaTithi: Span[];
  gandantaNakshatra: Span[];
  sankranti: Span[];
  /** The Moon in Abhijit, the 28th nakshatra (for the Anandadi yogas) */
  abhijit: Span[];
  /** The day and the night each in eighths (Rahu kalam, Choghadiya) */
  eighths: (Span & { part: 'day' | 'night'; n: number })[];
}

/**
 * When the Moon is in Abhijit, the 28th nakshatra: from the last quarter of Uttara Ashadha to the first
 * fifteenth of Shravana (MC 1.25 counts the Anandadi yogas with it). Takes the Moon's nakshatra segments.
 */
export function abhijitSpans(nakshatra: Segment[]): Span[] {
  return nakshatra.flatMap((s, i) => {
    if (s.index === 20) {
      const from = nextCrossing(moonLongitude, msToJd(s.start), ABHIJIT_FROM);
      return [{ start: jdToMs(from), end: jdToMs(nextCrossing(moonLongitude, from, ABHIJIT_TO)) }];
    }
    if (s.index === 21 && i === 0) {
      return [{ start: jdToMs(prevCrossing(moonLongitude, msToJd(s.start), ABHIJIT_FROM)), end: jdToMs(nextCrossing(moonLongitude, msToJd(s.start), ABHIJIT_TO)) }];
    }
    return [];
  });
}

const baseCache = new Map<string, Base>();

function buildBase(date: string, days: number, lat: number, lon: number, tz: string, ayanamshaKey: string, setAyanamsha: (jd: number) => void): Base {
  const key = [date, days, lat.toFixed(3), lon.toFixed(3), tz, ayanamshaKey].join('|');
  const hit = baseCache.get(key);
  if (hit) return hit;

  const day0 = DateTime.fromISO(date, { zone: tz }).startOf('day');
  // Everything below is synchronous, so the sidereal mode can't change underneath
  setAyanamsha(msToJd(day0.toMillis()));
  // The day before and after classify the tithis at the edges (kshaya or vriddhi)
  const allFrames = dayFrames(day0.minus({ days: 1 }).toISODate() as string, days + 2, lat, lon, tz);
  const frames = allFrames.slice(1, days + 1);
  const start = frames[0].sunrise;
  const end = frames[frames.length - 1].nextSunrise;
  const jdStart = msToJd(start);
  const jdEnd = msToJd(end);

  const tithi = segments(elongation, 12, 30, jdStart, jdEnd);
  const sunrises = [...allFrames.map((f) => f.sunrise), allFrames[allFrames.length - 1].nextSunrise];
  const tithiSunrises = tithi.map((t) => sunrises.filter((s) => s >= t.start && s < t.end).length);
  const karana = segments(elongation, 6, 60, jdStart, jdEnd);
  const nakshatra = segments(moonLongitude, 360 / 27, 27, jdStart, jdEnd);
  const yoga = segments(yogaAngle, 360 / 27, 27, jdStart, jdEnd);
  const moonSign = segments(moonLongitude, 30, 12, jdStart, jdEnd);
  const sunNakshatra = segments(sunLongitude, 360 / 27, 27, jdStart, jdEnd);
  const sunSign = segments(sunLongitude, 30, 12, jdStart, jdEnd);
  const months = lunarMonths(jdStart, jdEnd);
  const muhurtas = frames.flatMap(muhurtasForDay);
  const lagna = risingSignSegments(jdStart, jdEnd, lat, lon);
  const lagnaGandanta = lagnaGandantaSpans(lagna);
  const godhuli = godhuliSpans(frames, lagna);
  const grahaSign = {} as Record<SlowGraha, Segment[]>;
  const grahaNakshatra = {} as Record<SlowGraha, Segment[]>;
  for (const g of SLOW) {
    grahaSign[g] = sampledSegments(g, 30, 12, jdStart, jdEnd);
    grahaNakshatra[g] = sampledSegments(g, 360 / 27, 27, jdStart, jdEnd);
  }
  // A month on each side, so infancy and old age reaching into the range are seen
  const set = { Jupiter: setSpans('Jupiter', jdStart - 30, jdEnd + 30, lat), Venus: setSpans('Venus', jdStart - 30, jdEnd + 30, lat) };
  const ages = { Jupiter: youthAndAge(set.Jupiter, 'Jupiter'), Venus: youthAndAge(set.Venus, 'Venus') };
  // Eclipses from six months before the range: their nakshatras stay barred that long (NP 56.34.472)
  const eclipses = localEclipses(jdStart - 190, jdEnd, lat, lon);
  // A week after a total eclipse, three days after a partial one (NP 56.34.423)
  const afterTotal = eclipses.filter((e) => e.total).map((e) => ({ start: e.start, end: e.max + 7 * DAY_MS }));
  const afterPartial = eclipses.filter((e) => !e.total).map((e) => ({ start: e.start, end: e.max + 3 * DAY_MS }));

  // Visha ghati: 4 ghatikas from the listed ghatika, scaled to the nakshatra's real length (NP 56.34.464b-468)
  const visha = nakshatra.map((s) => {
    const len = s.end - s.start;
    const from = s.start + (VISHA_GHATI[s.index] / 60) * len;
    return { start: from, end: from + (4 / 60) * len };
  });
  // The parts of some yogas to avoid (NP 56.15.213-215a)
  const yogaBad = yoga.flatMap((s) => {
    const a = YOGA_AVOID[s.index];
    if (!a || a.whole) return [];
    return [{ start: s.start, end: a.half ? (s.start + s.end) / 2 : Math.min(s.end, s.start + (a.firstNadikas ?? 0) * NADIKA) }];
  });
  // Gandanta (NP 56.34.447-449): 2 nadikas at each Purna-Nanda tithi junction (one on each side);
  // the last 16 nadikas of Ashlesha, Jyeshtha and Revati plus the first pada of the next nakshatra
  const gandantaTithi = tithi.filter((s) => s.index % 5 === 4).map((s) => ({ start: s.end - NADIKA, end: s.end + NADIKA }));
  if (tithi[0].index % 5 === 0) gandantaTithi.unshift({ start: tithi[0].start - NADIKA, end: tithi[0].start + NADIKA });
  const gandantaNakshatra = nakshatra.flatMap((s, i) => {
    if (![8, 17, 26].includes(s.index)) return [];
    const len = s.end - s.start;
    const next = nakshatra[i + 1];
    return [{ start: s.end - (16 / 60) * len, end: s.end + (next ? next.end - next.start : len) / 4 }];
  });
  if ([0, 9, 18].includes(nakshatra[0].index)) {
    const first = nakshatra[0];
    gandantaNakshatra.unshift({ start: first.start, end: first.start + (first.end - first.start) / 4 });
  }
  // 16 nadikas on each side of every sankranti (NP 56.34.443b-444a)
  const sankranti = sunSign.map((s) => ({ start: s.start - 16 * NADIKA, end: s.start + 16 * NADIKA }));
  const abhijit = abhijitSpans(nakshatra);
  const eighths = frames.flatMap((f) =>
    (['day', 'night'] as const).flatMap((part) => {
      const [a, z] = part === 'day' ? [f.sunrise, f.sunset] : [f.sunset, f.nextSunrise];
      return Array.from({ length: 8 }, (_, k) => ({ part, n: k + 1, start: a + ((z - a) * k) / 8, end: a + ((z - a) * (k + 1)) / 8 }));
    }),
  );

  const base: Base = {
    tz, start, end, ayanamshaDeg: ayanamshaAt(jdStart), frames, tithi, tithiSunrises, karana, nakshatra, yoga, moonSign,
    sunNakshatra, sunSign, months, muhurtas, lagna, lagnaGandanta, godhuli, grahaSign, grahaNakshatra, set,
    infancy: { Jupiter: ages.Jupiter.infancy, Venus: ages.Venus.infancy },
    oldAge: { Jupiter: ages.Jupiter.oldAge, Venus: ages.Venus.oldAge },
    eclipses, afterTotal, afterPartial, visha, yogaBad, gandantaTithi, gandantaNakshatra, sankranti, abhijit, eighths,
  };
  baseCache.set(key, base);
  if (baseCache.size > 12) baseCache.delete(baseCache.keys().next().value as string);
  return base;
}

// ---------------------------------------------------------------- the stretches

/** Index of the segment containing t; t must only increase between calls. */
function cursor(list: Span[]) {
  let i = 0;
  return (t: number) => {
    while (i < list.length - 1 && list[i].end <= t) i++;
    return i;
  };
}

/** Whether t falls in one of the (sorted, non-overlapping) spans; t must only increase. */
function inside(list: Span[]) {
  let i = 0;
  return (t: number) => {
    while (i < list.length && list[i].end <= t) i++;
    return i < list.length && list[i].start <= t;
  };
}

function boundaries(b: Base): number[] {
  const set = new Set<number>([b.start, b.end]);
  const add = (t: number) => {
    if (t > b.start && t < b.end) set.add(Math.round(t));
  };
  const lists: Span[][] = [
    b.tithi, b.karana, b.nakshatra, b.yoga, b.moonSign, b.sunNakshatra, b.sunSign, b.months, b.muhurtas,
    b.lagna, b.lagnaGandanta, b.godhuli, ...SLOW.map((g) => b.grahaSign[g]), ...SLOW.map((g) => b.grahaNakshatra[g]),
    b.set.Jupiter, b.set.Venus, b.infancy.Jupiter, b.infancy.Venus, b.oldAge.Jupiter, b.oldAge.Venus, b.afterTotal, b.afterPartial,
    b.visha, b.yogaBad, b.gandantaTithi, b.gandantaNakshatra, b.sankranti, b.abhijit, b.eighths,
  ];
  for (const list of lists) for (const s of list) {
    add(s.start);
    add(s.end);
  }
  return [...set].sort((x, y) => x - y);
}

function states(b: Base, people: Person[]): MomentState[] {
  const bounds = boundaries(b);
  const at = {
    frame: cursor(b.frames.map((f) => ({ start: f.sunrise, end: f.nextSunrise }))),
    tithi: cursor(b.tithi),
    karana: cursor(b.karana),
    nakshatra: cursor(b.nakshatra),
    yoga: cursor(b.yoga),
    moonSign: cursor(b.moonSign),
    sunNakshatra: cursor(b.sunNakshatra),
    sunSign: cursor(b.sunSign),
    month: cursor(b.months),
    muhurta: cursor(b.muhurtas),
    lagna: cursor(b.lagna),
    eighth: cursor(b.eighths),
  };
  const signAt = SLOW.map((g) => cursor(b.grahaSign[g]));
  const nakAt = SLOW.map((g) => cursor(b.grahaNakshatra[g]));
  const isIn = {
    visha: inside(b.visha),
    yogaBad: inside(b.yogaBad),
    gandantaTithi: inside(b.gandantaTithi),
    gandantaNakshatra: inside(b.gandantaNakshatra),
    sankranti: inside(b.sankranti),
    lagnaGandanta: inside(b.lagnaGandanta),
    godhuli: inside(b.godhuli),
    setJupiter: inside(b.set.Jupiter),
    setVenus: inside(b.set.Venus),
    infancyJupiter: inside(b.infancy.Jupiter),
    infancyVenus: inside(b.infancy.Venus),
    oldAgeJupiter: inside(b.oldAge.Jupiter),
    oldAgeVenus: inside(b.oldAge.Venus),
    afterTotal: inside(b.afterTotal),
    afterPartial: inside(b.afterPartial),
    abhijit: inside(b.abhijit),
  };
  const norm = (x: number) => ((x % 360) + 360) % 360;
  const natal = people.map((p) => {
    const lon = norm(p.moonLon);
    const lagna = Number.isFinite(p.lagnaLon) ? Math.floor(norm(p.lagnaLon as number) / 30) : undefined;
    return { who: p.who, nak: Math.floor(lon / (360 / 27)), sign: Math.floor(lon / 30), lagna };
  });

  const out: MomentState[] = [];
  for (let k = 0; k < bounds.length - 1; k++) {
    const start = bounds[k];
    const end = bounds[k + 1];
    const m = (start + end) / 2;
    const frame = b.frames[at.frame(m)];
    const ti = at.tithi(m);
    const karana = b.karana[at.karana(m)].index;
    const nakshatra = b.nakshatra[at.nakshatra(m)].index;
    const moonSign = b.moonSign[at.moonSign(m)].index;
    const sunSign = b.sunSign[at.sunSign(m)].index;
    const muhurta = b.muhurtas[at.muhurta(m)];
    const isDay = muhurta.part === 'day';
    const gt = isIn.gandantaTithi(m);
    const gn = isIn.gandantaNakshatra(m);
    const sunNakshatra = b.sunNakshatra[at.sunNakshatra(m)].index;
    const lagna = b.lagna[at.lagna(m)].index;
    const signs = [sunSign, moonSign, ...SLOW.map((g, i) => b.grahaSign[g][signAt[i](m)].index)];
    const naks = [sunNakshatra, nakshatra, ...SLOW.map((g, i) => b.grahaNakshatra[g][nakAt[i](m)].index)];
    const total = isIn.afterTotal(m);
    const partial = isIn.afterPartial(m);
    const eighth = b.eighths[at.eighth(m)];
    out.push({
      start,
      end,
      tithi: b.tithi[ti].index,
      tithiSunrises: b.tithiSunrises[ti],
      karana,
      karanaName: getKaranaName(karana),
      nakshatra,
      nak28: nak28(nakshatra, isIn.abhijit(m)),
      yoga: b.yoga[at.yoga(m)].index,
      yogaBad: isIn.yogaBad(m),
      moonSign,
      vara: frame.vara,
      dayDate: frame.date,
      isDay,
      dayFraction: isDay ? (m - frame.sunrise) / (frame.sunset - frame.sunrise) : 0,
      muhurta,
      eighth: { part: eighth.part, n: eighth.n },
      month: b.months[at.month(m)],
      solarMonth: (sunSign + 1) % 12,
      sunNakshatra,
      sunSign,
      ayana: ayanaOfSunSign(sunSign),
      visha: isIn.visha(m),
      gandanta: gt ? 'tithi' : gn ? 'nakshatra' : '',
      sankranti: isIn.sankranti(m),
      jupiterSign: signs[4],
      lagna,
      lagnaGandanta: isIn.lagnaGandanta(m),
      godhuli: isIn.godhuli(m),
      signs,
      naks,
      set: { Jupiter: isIn.setJupiter(m), Venus: isIn.setVenus(m) },
      infancy: { Jupiter: isIn.infancyJupiter(m), Venus: isIn.infancyVenus(m) },
      oldAge: { Jupiter: isIn.oldAgeJupiter(m), Venus: isIn.oldAgeVenus(m) },
      eclipseAfter: total ? 'total' : partial ? 'partial' : '',
      eclipseNakshatra: b.eclipses.some((e) => e.max <= m && m - e.max <= 183 * DAY_MS && e.nakshatra === nakshatra),
      people: natal.map((p) => {
        const fromBirth = ((nakshatra - p.nak + 27) % 27) + 1;
        return {
          who: p.who,
          tara: (fromBirth - 1) % 9,
          house: ((moonSign - p.sign + 12) % 12) + 1,
          fromBirth,
          lagnaFromMoon: ((lagna - p.sign + 12) % 12) + 1,
          lagnaFromLagna: p.lagna === undefined ? undefined : ((lagna - p.lagna + 12) % 12) + 1,
        };
      }),
    });
  }
  return out;
}

function gradeOf(hits: Hit[], strict: boolean): { grade: Grade; score: number } {
  let rejected = false;
  let remedy = false;
  let cautions = false;
  let score = 0;
  for (const h of hits) {
    if (h.effect === 'reject') rejected = true;
    else if (h.effect === 'remedy') {
      if (strict) rejected = true;
      else remedy = true;
    } else if (h.effect === 'avoid') {
      cautions = true;
      score -= h.weight;
    } else if (h.effect === 'prefer') score += h.weight;
  }
  return { grade: rejected ? 'rejected' : remedy ? 'remedy' : cautions ? 'cautions' : 'clean', score };
}

const hitOut = (h: Hit): HitOut => ({ id: h.id, effect: h.effect, text: h.text, refs: h.refs.map((ref) => ({ ref, url: citationUrl(ref) })), layer: h.layer, checked: h.checked });

function validate(input: MuhurtaInput) {
  if (!isEventId(input.event)) throw new Error(`Unknown event "${String(input.event)}"`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !DateTime.fromISO(input.date).isValid) throw new Error('date must be YYYY-MM-DD');
  if (input.date < '1900-01-01' || input.date > '2099-12-31') throw new Error('date must be between 1900 and 2099');
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > MAX_DAYS) throw new Error(`days must be 1 to ${MAX_DAYS}`);
  if (!Number.isFinite(input.lat) || Math.abs(input.lat) > 90) throw new Error('lat must be between -90 and 90');
  if (!Number.isFinite(input.lon) || Math.abs(input.lon) > 180) throw new Error('lon must be between -180 and 180');
  if (input.months !== undefined && input.months !== 'solar' && input.months !== 'lunar') throw new Error('months must be solar or lunar');
  if (input.profile !== undefined && input.profile !== 'classical' && input.profile !== 'common') throw new Error('profile must be classical or common');
  if (input.region !== undefined && !REGIONS.includes(input.region)) throw new Error('region must be none, north, south or west');
  if (input.direction !== undefined && !DIRECTIONS.includes(input.direction)) throw new Error('direction must be east, south, west or north');
  if ((input.people ?? []).length > 2 || (input.people ?? []).some((p) => !Number.isFinite(p.moonLon) || (p.lagnaLon !== undefined && !Number.isFinite(p.lagnaLon)))) {
    throw new Error('up to two people, each with a birth Moon longitude (and optionally a birth ascendant)');
  }
}

interface Stretch {
  s: MomentState;
  hits: Hit[];
  grade: Grade;
  score: number;
}

function graded(input: MuhurtaInput): { base: Base; stretches: Stretch[] } {
  validate(input);
  const tz = input.tz || tzlookup(input.lat, input.lon);
  const base = buildBase(input.date, input.days, input.lat, input.lon, tz, input.ayanamshaKey, input.setAyanamsha);
  const rules = rulesFor(input.event);
  const ctx: RuleContext = { event: input.event, direction: input.direction, strict: !!input.strict, months: input.months ?? 'solar', profile: input.profile ?? 'classical', region: input.region ?? 'none' };
  const stretches = states(base, input.people ?? []).map((s) => {
    const hits = evaluate(s, ctx, rules);
    return { s, hits, ...gradeOf(hits, ctx.strict) };
  });
  return { base, stretches };
}

const taraWeight = (people: PersonState[]) => (people.length ? people.reduce((t, p) => t + TARA_WEIGHTS[p.tara], 0) / people.length : 1);

/** Search the range: the best windows, and a summary of every day. */
export function findMuhurta(input: MuhurtaInput, maxWindows = 24): MuhurtaResult {
  const t0 = Date.now();
  const { base, stretches } = graded(input);

  // Windows: runs of the same grade (other than rejected) within one Vedic day
  type Run = { start: number; end: number; grade: Grade; dayDate: string; vara: number; best: Stretch };
  const runs: Run[] = [];
  for (const st of stretches) {
    if (st.grade === 'rejected') continue;
    const last = runs[runs.length - 1];
    if (last && last.end === st.s.start && last.grade === st.grade && last.dayDate === st.s.dayDate) {
      last.end = st.s.end;
      // The strongest stretch, preferring ones of at least 10 minutes over slivers
      const long = (x: Stretch) => (x.s.end - x.s.start >= 10 * 60000 ? 1 : 0);
      const better =
        long(st) > long(last.best) ||
        (long(st) === long(last.best) && (st.score > last.best.score || (st.score === last.best.score && taraWeight(st.s.people) > taraWeight(last.best.s.people))));
      if (better) last.best = st;
    } else runs.push({ start: st.s.start, end: st.s.end, grade: st.grade, dayDate: st.s.dayDate, vara: st.s.vara, best: st });
  }
  // Drop slivers under 12 minutes
  const usable = runs.filter((r) => r.end - r.start >= 12 * 60000);

  // Days: best grade, usable time, and for a day with nothing usable the faults covering most of it
  const days: DayOut[] = base.frames.map((f) => ({ date: f.date, vara: f.vara, sunrise: f.sunrise, nextSunrise: f.nextSunrise, grade: 'rejected', bestScore: 0, usableMinutes: 0, reasons: [] }));
  const dayIndex = new Map(days.map((d, i) => [d.date, i]));
  for (const r of usable) {
    const d = days[dayIndex.get(r.dayDate) as number];
    d.usableMinutes += Math.round((r.end - r.start) / 60000);
    if (GRADE_RANK[r.grade] < GRADE_RANK[d.grade] || (r.grade === d.grade && r.best.score > d.bestScore)) {
      d.grade = r.grade;
      d.bestScore = r.best.score;
    }
  }
  const faultTime = new Map<string, Map<string, number>>();
  for (const st of stretches) {
    if (st.grade !== 'rejected') continue;
    const day = faultTime.get(st.s.dayDate) ?? new Map<string, number>();
    for (const h of st.hits) if (h.effect === 'reject' || (h.effect === 'remedy' && input.strict)) {
      const key = h.text.replace(/(Day|Night) muhurta \d+ \([^)]*\)/, 'A muhurta');
      day.set(key, (day.get(key) ?? 0) + (st.s.end - st.s.start));
    }
    faultTime.set(st.s.dayDate, day);
  }
  for (const d of days) {
    if (d.usableMinutes > 0) continue;
    const faults = [...(faultTime.get(d.date) ?? new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1]);
    d.reasons = faults.slice(0, 3).map(([text]) => text);
  }

  // The best windows: by grade, then strength, then the Tara Nirnay weight; at most two a day
  const ranked = [...usable].sort(
    (a, b) =>
      GRADE_RANK[a.grade] - GRADE_RANK[b.grade] ||
      b.best.score - a.best.score ||
      taraWeight(b.best.s.people) - taraWeight(a.best.s.people) ||
      b.end - b.start - (a.end - a.start) ||
      a.start - b.start,
  );
  const perDay = new Map<string, number>();
  const windows: WindowOut[] = [];
  for (const r of ranked) {
    if (windows.length >= maxWindows) break;
    const n = perDay.get(r.dayDate) ?? 0;
    if (n >= 2) continue;
    perDay.set(r.dayDate, n + 1);
    const s = r.best.s;
    windows.push({
      start: r.start,
      end: r.end,
      grade: r.grade,
      dayDate: r.dayDate,
      vara: r.vara,
      best: {
        start: s.start,
        end: s.end,
        score: r.best.score,
        tithi: s.tithi,
        nakshatra: s.nakshatra,
        yoga: s.yoga,
        karanaName: s.karanaName,
        lagna: s.lagna,
        muhurta: { n: s.muhurta.n, part: s.muhurta.part, deity: s.muhurta.deity },
        month: s.month.name,
        solarMonth: MONTH_NAMES[s.solarMonth],
        people: s.people,
        taraWeight: Math.round(taraWeight(s.people) * 100) / 100,
        reasons: r.best.hits.filter((h) => h.effect === 'prefer' || h.effect === 'cancel').map(hitOut),
        cautions: r.best.hits.filter((h) => h.effect === 'avoid' || h.effect === 'remedy').map(hitOut),
      },
    });
  }

  const ev = EVENTS[input.event];
  const notes: string[] = [];
  if (ev.note) notes.push(ev.note);
  if (input.profile === 'common') {
    notes.push(
      COMMON_CAUTIONS[input.event]?.length
        ? 'Common practice: the classical bans that published panchangs don’t apply (Tuesday and Saturday, Rikta tithis, Simha Guru, the Moon with a planet, latta and others) show as cautions, and Ashadha is allowed until chaturmasya. The 7th and 8th houses of the lagna are still checked.'
        : 'Common practice changes only the marriage rules so far; this event uses the classical rules.',
    );
  }
  const region = input.region ?? 'none';
  if (region !== 'none') {
    notes.push(
      region === 'north'
        ? `Regional rules: ${REGION_LABEL.north}. The Muhurta Chintamani’s Madhyadesha rules (the month’s shunya tithis, nakshatras and signs, the dagdha lagnas; MC 1.18) and Holashtaka (MC 1.40) are cautions, read in full-moon months, and so is the Kharmas custom.`
        : region === 'south'
          ? 'Regional rules: Rahu kalam, Yamaganda and Gulika kalam (South Indian custom, not from the texts) are cautions.'
          : 'Regional rules: Udveg, Rog and Kaal choghadiyas (West Indian custom, not from the texts) are cautions.',
    );
  }
  if (!input.people?.length) notes.push('No birth Moon given, so tara and chandra bala are not checked.');
  else if (ev.partner && input.people.length < 2) notes.push('Add the partner’s birth details to check both people’s tara and chandra bala.');
  if (ev.direction && !input.direction) notes.push('Direction not set, so the weekday and nakshatra direction rules are not applied.');

  return {
    event: input.event,
    label: ev.label,
    tz: base.tz,
    start: base.start,
    end: base.end,
    ayanamshaDeg: base.ayanamshaDeg,
    strict: !!input.strict,
    months: input.months ?? 'solar',
    profile: input.profile ?? 'classical',
    region,
    direction: input.direction,
    people: (input.people ?? []).map((p) => {
      const lon = ((p.moonLon % 360) + 360) % 360;
      return { who: p.who, nakshatra: NAKSHATRAS[Math.floor(lon / (360 / 27))], sign: SIGN_NAMES[Math.floor(lon / 30)] };
    }),
    windows,
    days,
    notes,
    computeMs: Date.now() - t0,
  };
}

/** Sidereal birth Moon for a local date and time at a place (a second person's tara and chandra bala). */
export function natalMoon(date: string, time: string, lat: number, lon: number, setAyanamsha: (jd: number) => void) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || !/^\d{2}:\d{2}(:\d{2})?$/.test(String(time))) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const birth = DateTime.fromISO(`${date}T${time}`, { zone: tzlookup(lat, lon) });
  if (!birth.isValid) return null;
  const jd = msToJd(birth.toMillis());
  setAyanamsha(jd);
  const moonLon = moonLongitude(jd).a;
  const lagnaLon = siderealAscendant(jd, Math.max(-65, Math.min(65, lat)), lon);
  return {
    moonLon,
    lagnaLon,
    nakshatra: NAKSHATRAS[Math.floor(moonLon / (360 / 27))],
    sign: SIGN_NAMES[Math.floor(moonLon / 30)],
    lagnaSign: SIGN_NAMES[Math.floor(lagnaLon / 30)],
  };
}

/** Every stretch with its grade and the ids of the rules that fired (for tests and checks). */
export function muhurtaStretches(input: MuhurtaInput) {
  return graded(input).stretches.map((st) => ({
    start: st.s.start,
    end: st.s.end,
    grade: st.grade,
    score: st.score,
    ids: st.hits.map((h) => h.id),
    hits: st.hits.map((h) => ({ id: h.id, effect: h.effect, factor: h.factor })),
  }));
}

export interface DayBand {
  start: number;
  end: number;
  grade: Grade;
  title: string;
}

/** One Vedic day as graded bands, for the timeline. */
export function muhurtaDayBands(input: MuhurtaInput): DayBand[] {
  const { stretches } = graded({ ...input, days: 1 });
  const bands: (DayBand & { texts: Set<string> })[] = [];
  for (const st of stretches) {
    const shown = st.hits.filter((h) => (st.grade === 'rejected' ? h.effect === 'reject' || h.effect === 'remedy' : h.effect !== 'prefer'));
    const last = bands[bands.length - 1];
    if (last && last.grade === st.grade && last.end === st.s.start) {
      last.end = st.s.end;
      shown.forEach((h) => last.texts.add(h.text));
    } else bands.push({ start: st.s.start, end: st.s.end, grade: st.grade, title: '', texts: new Set(shown.map((h) => h.text)) });
  }
  return bands.map(({ texts, ...b }) => ({ ...b, title: [GRADE_LABEL[b.grade], ...[...texts].slice(0, 6)].join('\n') }));
}
