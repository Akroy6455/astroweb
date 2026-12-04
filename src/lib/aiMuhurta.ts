// find_muhurta for the AI tools (MCP and REST): runs the Muhurta engine and shapes
// the result for an assistant, plus the method document generated from the rule table.
// Kept apart from aiTools.ts (which is server-only) so it can be tested directly.

import { DateTime } from 'luxon';
import { setAyanamshaMode } from '@/lib/astrology';
import { resolveLocation, UserFacingError, type BirthInput, type Location } from '@/lib/astroService';
import { buildChartLink } from '@/lib/chartLink';
import { NAKSHATRAS, TITHIS, YOGAS } from '@/lib/panchang';
import { SITE_URL } from '@/lib/siteUrl';
import { findMuhurta, natalMoon, GRADE_LABEL, MAX_DAYS, type HitOut, type MuhurtaResult } from '@/lib/muhurta/engine';
import { EVENTS, EVENT_IDS, type Direction, type EventId } from '@/lib/muhurta/events';
import { COMMON_CAUTIONS, RULES, type Profile } from '@/lib/muhurta/rules';
import type { Region } from '@/lib/muhurta/handbook';
import { LAYER_LABEL, SOURCES } from '@/lib/muhurta/sources';
import { SIGN_NAMES, TARA_NAMES } from '@/lib/muhurta/tables';

export const MUHURTA_METHOD_URI = 'taranirnay://method/muhurta';

export type MuhurtaToolInput = {
  event: EventId;
  from?: string;
  days?: number;
  eventPlace?: string;
  eventLat?: number;
  eventLon?: number;
  eventTz?: string;
  /** The first person's birth (optional): tara, chandra bala, the 8th from their lagna */
  birth?: BirthInput;
  partner?: BirthInput;
  rules?: Profile;
  months?: 'solar' | 'lunar';
  region?: Region;
  strict?: boolean;
  direction?: Direction;
  count?: number;
  ayanamsha?: string;
};

const ayanamshaSetting = (id: string) => JSON.stringify({ id, offset: 0, sign: 1, deg: 0, min: 0, sec: 0 });

function eventLocation(a: MuhurtaToolInput): Location {
  if (a.eventPlace !== undefined || (a.eventLat !== undefined && a.eventLon !== undefined)) {
    return resolveLocation({ date: '', time: '', place: a.eventPlace, lat: a.eventLat, lon: a.eventLon, tz: a.eventTz });
  }
  if (a.birth) return resolveLocation(a.birth);
  throw new UserFacingError('Give the place of the event (eventPlace, or eventLat and eventLon), or the birth details of the person it is for.');
}

const cite = (h: HitOut) => ({ rule: h.id, text: h.text, sources: h.refs.map((r) => r.ref), layer: LAYER_LABEL[h.layer], ...(h.checked ? {} : { checked: false }) });

/** Runs a Muhurta search for an AI tool. */
export function summarizeMuhurta(a: MuhurtaToolInput) {
  const ev = EVENTS[a.event];
  if (!ev) throw new UserFacingError(`Unknown event. Use one of: ${EVENT_IDS.join(', ')}`);
  const loc = eventLocation(a);
  const ayanamshaId = a.ayanamsha ?? 'Raman';
  const setting = ayanamshaSetting(ayanamshaId);
  const setAyanamsha = (jd: number) => setAyanamshaMode(setting, jd);
  const from = a.from ?? DateTime.now().setZone(loc.tz).toISODate()!;
  const days = Math.min(MAX_DAYS - 1, Math.max(1, Math.round(a.days ?? 30)));
  const count = Math.min(24, Math.max(1, Math.round(a.count ?? 10)));
  if (a.direction && !ev.direction) throw new UserFacingError('direction applies only to travel.');

  // The people whose birth Moon (and lagna) are checked
  const people: { who: string; moonLon: number; lagnaLon: number }[] = [];
  for (const [b, fallback] of [[a.birth, 'you'], [a.partner, 'partner']] as const) {
    if (!b) continue;
    const bl = resolveLocation(b);
    const time = b.time.replace(/^(\d):/, '0$1:'); // "9:30" -> "09:30"
    const moon = natalMoon(b.date, time, bl.lat, bl.lon, setAyanamsha);
    if (!moon) throw new UserFacingError(`Couldn't read the birth details of ${b.name || fallback}: check the date (YYYY-MM-DD) and time (HH:MM).`);
    people.push({ who: (b.name || fallback).slice(0, 40), moonLon: moon.moonLon, lagnaLon: moon.lagnaLon });
  }

  let res: MuhurtaResult;
  try {
    res = findMuhurta(
      {
        event: a.event, date: from, days, lat: loc.lat, lon: loc.lon, tz: loc.tz, ayanamshaKey: setting, setAyanamsha,
        direction: a.direction, strict: !!a.strict, months: a.months ?? 'solar', profile: a.rules ?? 'classical', region: a.region ?? 'none', people,
      },
      count,
    );
  } catch (err) {
    if (err instanceof Error && /must be|Unknown event|up to two people/.test(err.message)) throw new UserFacingError(err.message);
    throw err;
  }

  const local = (ms: number) => DateTime.fromMillis(ms, { zone: res.tz }).toFormat('yyyy-MM-dd HH:mm');
  const usable = res.days.filter((d) => d.usableMinutes > 0);
  const blocked = res.days.filter((d) => d.usableMinutes === 0);

  // Open the same search on the website when the first person's chart is known
  const link = a.birth
    ? buildChartLink({
        name: a.birth.name, date: a.birth.date, time: a.birth.time,
        ...(() => { const bl = resolveLocation(a.birth!); return { lat: Number(bl.lat.toFixed(4)), lon: Number(bl.lon.toFixed(4)), tz: bl.tz, place: a.birth!.place ? bl.label : undefined }; })(),
        tab: 'Muhurta',
        muhurta: { event: a.event, from, days, rules: a.rules ?? 'classical', months: a.months ?? 'solar', region: res.region === 'none' ? undefined : res.region },
      })
    : undefined;
  const linkField: { chartLink?: string; siteLink?: string } = link ? { chartLink: link } : { siteLink: `${SITE_URL}/learn/muhurta` };

  return {
    explanation:
      'Windows of time checked against the classical muhurta rules (Brihat Samhita, Narada Purana, Grihya Sutras, Surya Siddhanta, and the Muhurta Chintamani as a later handbook), each rule cited. ' +
      'Grades: Clean (passes every rule), With cautions (no fault the texts reject, but a weaker one), With remedy (an unhelpful tara with its remedy). ' +
      `Windows are ranked by grade, then strength (Narada Purana 56.34.429-432), then the Tara Nirnay weight of the taras. Full method: ${MUHURTA_METHOD_URI}.`,
    event: a.event,
    label: res.label,
    rules: res.profile,
    months: res.months,
    region: res.region,
    eventPlace: loc.label,
    timezone: res.tz,
    ayanamsha: `${ayanamshaId} (${res.ayanamshaDeg.toFixed(3)}°)`,
    window: { from, to: DateTime.fromISO(from).plus({ days: days - 1 }).toISODate()!, days },
    people: res.people.map((p) => ({ who: p.who, birthStar: p.nakshatra, moonSign: p.sign })),
    usableDays: usable.length,
    windows: res.windows.map((w) => ({
      start: local(w.start),
      end: local(w.end),
      vedicDay: w.dayDate,
      grade: GRADE_LABEL[w.grade],
      strongest: { start: local(w.best.start), end: local(w.best.end), score: w.best.score },
      panchanga: {
        tithi: TITHIS[w.best.tithi],
        nakshatra: NAKSHATRAS[w.best.nakshatra],
        yoga: YOGAS[w.best.yoga],
        karana: w.best.karanaName,
        muhurta: `${w.best.muhurta.part} muhurta ${w.best.muhurta.n} (${w.best.muhurta.deity})`,
        lagna: SIGN_NAMES[w.best.lagna],
        lunarMonth: w.best.month,
        solarMonth: w.best.solarMonth,
      },
      people: w.best.people.map((p) => ({ who: p.who, tara: TARA_NAMES[p.tara], moonHouse: p.house })),
      reasons: w.best.reasons.map(cite),
      cautions: w.best.cautions.map(cite),
    })),
    blockedDays: blocked.slice(0, 31).map((d) => ({ date: d.date, reasons: d.reasons })),
    ...(blocked.length > 31 ? { blockedDaysNote: `${blocked.length} days have no usable time; the first 31 are listed.` } : {}),
    notes: res.notes,
    method: MUHURTA_METHOD_URI,
    ...linkField,
  };
}

const EFFECT_LABEL = { reject: 'Rejects', remedy: 'Needs a remedy', avoid: 'Caution', prefer: 'Strength', cancel: 'Exception' } as const;

/** The method resource: generated from the rule table, so it can't drift from the code. */
export function muhurtaMethodDoc(): string {
  const eventsOf = (r: (typeof RULES)[number]) => (r.events === 'all' ? 'all events' : r.events.join(', '));
  const common = new Set(Object.values(COMMON_CAUTIONS).flat());
  const rows = RULES.map(
    (r) =>
      `| ${r.id} | ${EFFECT_LABEL[r.effect]}${common.has(r.id) ? ' (a caution in common practice, marriage)' : ''} | ${r.factor} | ${eventsOf(r)} | ${LAYER_LABEL[r.layer]}${r.checked === false ? ', not yet checked' : ''} | ${r.refs.join('; ') || 'see the hit'} |`,
  );
  return `# How Tara Nirnay finds a muhurta

The Muhurta engine (taranirnay.com, Muhurta tab; the find_muhurta tool) chooses a moment to **begin** something.
It is different from get_tara_nirnay and get_timing_of_events, which predict when life events happen.

## How a search works
1. For the date range at the event place, every boundary is found exactly: the tithi, nakshatra, yoga and karana,
   the 30 muhurtas of each day (sunrise to sunrise), the rising sign (lagna), the signs and nakshatras of the nine grahas,
   when Jupiter and Venus set and rise (Surya Siddhanta arcs of visibility), sankranti, gandanta, visha ghati and the eclipses seen at the place.
2. Between two boundaries nothing changes, so each stretch is checked once against every rule for the event.
3. A rule that **rejects** removes the stretch. **Cautions** keep it usable but marked. An unhelpful tara for a person
   **needs a remedy** (a fault in strict mode). **Strengths** add to the score, weighted in the Narada Purana's order
   (tithi 1, weekday 2, nakshatra 3, yoga 4, karana 5, muhurta 6; NP 56.34.429-432), with the lagna at 7.
4. Neighbouring stretches of the same grade on the same Vedic day form a window. Windows rank by grade, then the
   strongest stretch's score, then the Tara Nirnay weight of the people's taras (${'Ati Mitra 2.2 … Vadha 0.1'}).

## Settings
- **rules**: classical (the texts as written, default) or common (as published panchangs apply them). Common practice
  shows these marriage bans as cautions: ${[...(COMMON_CAUTIONS.marriage ?? [])].join(', ')}; and allows Ashadha until chaturmasya.
  Checked against Drik Panchang's 2027 marriage dates for New Delhi: classical accepts 4 of 80 date blocks, common practice 54
  (79 at panchanga level; the rest fail the lagna's 7th and 8th house checks, which a published list leaves to the priest).
- **months**: the month rules read solar months (the Sun's sign, Aries = Vaishakha; default) or the amanta lunar month.
- **strict**: an unhelpful tara rejects instead of needing a remedy.
- **region**: regional rules, added as cautions (default none). north: the Muhurta Chintamani's Madhyadesha rules (the month's
  shunya tithis, nakshatras and signs and the dagdha lagnas, MC 1.10-18, read in full-moon months), Holashtaka (MC 1.40) and
  the Kharmas custom; south: Rahu kalam, Yamaganda and Gulika kalam; west: the Udveg, Rog and Kaal choghadiyas. The southern
  and western rules are customs, not rules of the texts.
- The ayanamsha defaults to Raman, as on the website.

## The later handbook (Muhurta Chintamani)
Checked verse by verse against Kedar Datt Joshi's edition with Govinda's Piyushadhara. Its bad tithi-weekday yogas
(dagdha, visha, hutashana, krakacha, samvartaka), bad weekday-nakshatra pairs, yamaghanta, the tithi-nakshatra faults, the
13 bad Anandadi yogas and the Kulika, Kalavela, Yamaghanta and Kantaka muhurtas are **cautions**, because the text lifts
them itself: a Ravi yoga (MC 1.27), a siddhi yoga (MC 1.42) or a strong Moon (MC 1.41). Yamaghanta stays a ban for travel
(MC 1.9), and so does Panchaka for travel to the south (MC 2.48). Sarvartha siddhi and Ravi yoga add strength; Tripushkara
and Dvipushkara add strength for business and vehicles and a caution for medical treatment (MC 2.50).

## Events
${EVENT_IDS.map((e) => `- **${e}**: ${EVENTS[e].label}${EVENTS[e].note ? `. ${EVENTS[e].note}` : ''}`).join('\n')}

## Sources (by layer)
${SOURCES.map((s) => `- **${s.key}**: ${s.title} (${LAYER_LABEL[s.layer]}): ${s.detail}. ${s.url}`).join('\n')}

## Every rule
| Rule | Effect | Factor | Events | Layer | Sources |
|---|---|---|---|---|---|
${rows.join('\n')}

Not checked yet: the lagna's six divisions (shadvarga), the navamsha fault, and the vedha and ekargala diagrams
(Muhurta Chintamani, the marriage chapter), and the Kalaprakashika.
`;
}
