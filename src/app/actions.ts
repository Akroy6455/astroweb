'use server';

import { calculateChart, calculateTaraNirnayData, generateAuspiciousTimeSeries } from '@/lib/astrology';
import { DateTime } from 'luxon';
import fs from 'fs';
import path from 'path';
import { recordUsage } from '@/lib/usage';

let citiesCache: any[] | null = null;

export async function searchCities(query: string) {
  if (!query || query.length < 2) return [];
  
  if (!citiesCache) {
    try {
      const citiesPath = path.join(process.cwd(), 'src', 'lib', 'cities.json');
      const fileContent = fs.readFileSync(citiesPath, 'utf8');
      citiesCache = JSON.parse(fileContent);
    } catch (err) {
      console.error('Failed to load cities.json', err);
      return [];
    }
  }

  const q = query.toLowerCase();
  // Filter by matching city name, prioritizing exact startsWith
  return citiesCache!
    .filter(c => c[0].toLowerCase().startsWith(q) || c[0].toLowerCase().includes(q))
    .slice(0, 15)
    .map(c => ({
      name: c[0],
      admin1: c[1],
      countryCode: c[2],
      lat: c[3],
      lon: c[4],
      tz: c[5]
    }));
}

export async function getKundliData(formData: FormData) {
  try {
    const dateStr = formData.get('date') as string;
    const timeStr = formData.get('time') as string;
    const lat = parseFloat(formData.get('lat') as string);
    const lon = parseFloat(formData.get('lon') as string);
    
    let tzOffset = parseFloat(formData.get('tzOffset') as string);
    const ianaTz = formData.get('ianaTz') as string;
    const ayanamsha = (formData.get('ayanamsha') as string) || 'Raman';
  
    if (!dateStr || !timeStr || isNaN(lat) || isNaN(lon)) {
      return { __error: 'Invalid input data: Missing date, time, lat, or lon' };
    }
  
    const [year, month, day] = dateStr.split('-').map(Number);
    const [hour, minute, second = 0] = timeStr.split(':').map(Number);
  
    if (ianaTz) {
      const dt = DateTime.fromObject({ year, month, day, hour, minute, second }, { zone: ianaTz });
      tzOffset = dt.offset / 60; // offset in minutes -> hours
    } else if (isNaN(tzOffset)) {
      return { __error: 'No Timezone or tzOffset provided' };
    }
  
    let utDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    utDate.setMinutes(utDate.getMinutes() - tzOffset * 60);
  
    const localDate = new Date(year, month - 1, day);
    const localDayOfWeek = localDate.getDay();
  
    const res: any = calculateChart(
        utDate.getUTCFullYear(), 
        utDate.getUTCMonth() + 1, 
        utDate.getUTCDate(), 
        utDate.getUTCHours() + utDate.getUTCMinutes() / 60 + utDate.getUTCSeconds() / 3600, 
        lat, 
        lon,
        localDayOfWeek,
        ayanamsha
    );
    try {
      res.birthDate = utDate.toISOString();
    const jsonStr = JSON.stringify(res);
      recordUsage({ channel: 'web', tools: ['chart'] });
      return { __success: jsonStr };
    } catch (stringifyErr: any) {
      return { __error: "JSON Stringify failed: " + stringifyErr.message };
    }
  } catch (err: any) {
    console.error("CRITICAL ERROR IN getKundliData:", err);
    return { __error: err.message, stack: err.stack };
  }
}

export async function getTaraNirnayData(chartData: any, customWeights?: any) {
  recordUsage({ channel: 'web', tools: ['tara_nirnay'] });
  return calculateTaraNirnayData(chartData, customWeights);
}


import sweph from 'sweph';
import { findNextTransit } from '@/lib/transit_finder';

export async function findNextTransitEvent(
  planetName: string,
  offsetDeg: number,
  ranges: [number, number][],
  isPoint: boolean,
  currentDateIso: string,
  direction: number = 1,
  ayanamsha: string = 'Raman'
) {
  recordUsage({ channel: 'web', tools: ['transit_finder'] });
  const date = new Date(currentDateIso);
  const jd = sweph.julday(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
    date.getUTCHours() + date.getUTCMinutes() / 60,
    sweph.constants.SE_GREG_CAL
  );
  
  return await findNextTransit(planetName, offsetDeg, ranges, jd, isPoint, direction, ayanamsha);
}

export async function getAuspiciousTimeData(startDateISO: string, lat: number, lon: number, chartData: any, navtaraMoonSettings?: { enabled: boolean, weights: number[], taraEnabled?: boolean[] }, matrices?: any, durationDays?: number, navtaraPointsSettings?: { enabled: boolean, matrix: number[] }) {
  recordUsage({ channel: 'web', tools: ['auspicious_time'] });
  return generateAuspiciousTimeSeries(startDateISO, lat, lon, chartData, navtaraMoonSettings, matrices, durationDays, navtaraPointsSettings);
}

import { generatePanchangClockData } from '@/lib/clock_engine';
import { calculatePanchang, getKaranaName, NAKSHATRAS, TITHIS, YOGAS } from '@/lib/panchang';
import { setAyanamshaMode } from '@/lib/astrology';
import { msToJd } from '@/lib/muhurta/astro';
import { buildPanchangTimeline, buildTodayPanchang, TIMELINE_RANGES, type TimelineRange } from '@/lib/muhurta/panchangTimeline';
import { AYANA_NAMES, RITU_NAMES, SIGN_NAMES } from '@/lib/muhurta/tables';
import { findMuhurta, muhurtaDayBands, natalMoon, MAX_DAYS, type MuhurtaInput } from '@/lib/muhurta/engine';
import { REGIONS, type Region } from '@/lib/muhurta/handbook';
import { DIRECTIONS, isEventId, type Direction } from '@/lib/muhurta/events';

export async function getTodayPanchangAction(lat: number, lon: number, ayanamshaStr: string) {
  try {
    const nowMs = Date.now();
    const jd = msToJd(nowMs);
    const iso = (ms: number) => new Date(ms).toISOString();
    // Sets the site's ayanamsha (custom offsets included). Everything below is
    // synchronous, so no other request can change the sidereal mode meanwhile.
    const today = buildTodayPanchang(nowMs, lat, lon, (j) => setAyanamshaMode(ayanamshaStr, j));

    const flags = sweph.constants.SEFLG_SWIEPH | sweph.constants.SEFLG_SIDEREAL;
    const sunLon = sweph.calc_ut(jd, sweph.constants.SE_SUN, flags).data[0];
    const moonLon = sweph.calc_ut(jd, sweph.constants.SE_MOON, flags).data[0];

    // Lagna (Ascendant) for the current moment
    const houses = sweph.houses_ex(jd, sweph.constants.SEFLG_SWIEPH, lat, lon, 'P');
    const housePoints = (houses as any).points || (houses as any).data?.points;
    const ayanamsaVal = sweph.get_ayanamsa_ut(jd);
    const lagnaLon = housePoints ? ((housePoints[0] - ayanamsaVal) % 360 + 360) % 360 : 0;

    // The weekday of the Vedic day: it changes at sunrise, not at midnight
    const panchang = calculatePanchang(sunLon, moonLon, today.vedicDay.vara);
    const cur = today.current;
    const abhijit = today.muhurtas.find((m) => m.abhijit);

    return {
      ...panchang,
      sunrise: iso(today.vedicDay.sunrise),
      sunset: iso(today.vedicDay.sunset),
      nextSunrise: iso(today.vedicDay.nextSunrise),
      lagna: { sign: SIGN_NAMES[Math.floor(lagnaLon / 30)], degrees: (lagnaLon % 30).toFixed(2), longitude: lagnaLon },
      moonSign: SIGN_NAMES[Math.floor(moonLon / 30)],
      sunSign: SIGN_NAMES[Math.floor(sunLon / 30)],
      moonNakshatra: NAKSHATRAS[Math.floor(moonLon / (360 / 27))],
      timestamp: iso(nowMs),
      tz: today.tz,
      vedicDate: today.vedicDay.date,
      ends: { tithi: iso(today.ends.tithi), nakshatra: iso(today.ends.nakshatra), yoga: iso(today.ends.yoga), karana: iso(today.ends.karana) },
      next: {
        tithi: TITHIS[(cur.tithi + 1) % 30],
        nakshatra: NAKSHATRAS[(cur.nakshatra + 1) % 27],
        yoga: YOGAS[(cur.yoga + 1) % 27],
        karana: getKaranaName((cur.karana + 1) % 60),
      },
      month: { amanta: today.month.name, purnimanta: today.purnimanta, adhika: today.month.adhika },
      paksha: today.krishnaPaksha ? 'Krishna' : 'Shukla',
      ritu: RITU_NAMES[today.month.ritu],
      ayana: AYANA_NAMES[today.ayana],
      abhijit: abhijit ? { start: iso(abhijit.start), end: iso(abhijit.end), barred: !!abhijit.durmuhurta } : null,
      durmuhurtas: today.muhurtas
        .filter((m) => m.durmuhurta)
        .map((m) => ({ start: iso(m.start), end: iso(m.end), label: `${m.part === 'day' ? 'Day' : 'Night'} muhurta ${m.n} (${m.deity})` })),
      currentMuhurta: today.currentMuhurta
        ? { n: today.currentMuhurta.n, part: today.currentMuhurta.part, deity: today.currentMuhurta.deity, start: iso(today.currentMuhurta.start), end: iso(today.currentMuhurta.end) }
        : null,
    };
  } catch (err: any) {
    console.error("Error computing today's panchang:", err);
    return null;
  }
}

/**
 * Panchang timeline for the graph view. The range sets how much is computed:
 * one day gets every anga, the lagna and the 30 muhurtas; a week or a month gets
 * every anga; a year or three years only months, fortnights, ritu, ayana and Sun
 * signs. Three years is the longest range.
 */
export async function getPanchangTimelineAction(date: string, range: string, lat: number, lon: number, ayanamshaStr: string) {
  try {
    if (!(TIMELINE_RANGES as readonly string[]).includes(range)) return null;
    const ayanamsha = typeof ayanamshaStr === 'string' ? ayanamshaStr.slice(0, 300) : 'Raman';
    return buildPanchangTimeline({
      date,
      range: range as TimelineRange,
      lat: Number(lat),
      lon: Number(lon),
      ayanamshaKey: ayanamsha,
      setAyanamsha: (jd) => setAyanamshaMode(ayanamsha, jd),
    });
  } catch (err) {
    console.error('Error computing the panchang timeline:', err);
    return null;
  }
}

export interface MuhurtaRequest {
  event: string;
  /** First day, YYYY-MM-DD at the place */
  date: string;
  days: number;
  lat: number;
  lon: number;
  ayanamsha: string;
  direction?: string;
  strict?: boolean;
  /** Month rules by the Sun's sign ('solar', default) or by the amanta lunar month ('lunar') */
  months?: string;
  /** 'classical' (default) or 'common' practice */
  profile?: string;
  /** Regional rules: 'none' (default), 'north', 'south' or 'west' */
  region?: string;
  /** Birth Moons (and optionally ascendants) to check, at most two */
  people?: { who: string; moonLon: number; lagnaLon?: number }[];
}

function muhurtaInput(req: MuhurtaRequest): MuhurtaInput {
  if (!isEventId(req.event)) throw new Error('Unknown event');
  const ayanamsha = typeof req.ayanamsha === 'string' ? req.ayanamsha.slice(0, 300) : 'Raman';
  const direction = DIRECTIONS.includes(req.direction as Direction) ? (req.direction as Direction) : undefined;
  const people = Array.isArray(req.people)
    ? req.people.slice(0, 2).map((p) => ({
        who: String(p?.who ?? 'you').slice(0, 40),
        moonLon: Number(p?.moonLon),
        lagnaLon: Number.isFinite(Number(p?.lagnaLon)) && p?.lagnaLon !== undefined ? Number(p.lagnaLon) : undefined,
      }))
    : [];
  return {
    event: req.event,
    date: String(req.date),
    days: Math.min(MAX_DAYS, Math.max(1, Math.round(Number(req.days) || 0))),
    lat: Number(req.lat),
    lon: Number(req.lon),
    ayanamshaKey: ayanamsha,
    setAyanamsha: (jd) => setAyanamshaMode(ayanamsha, jd),
    direction,
    strict: !!req.strict,
    months: req.months === 'lunar' ? 'lunar' : 'solar',
    profile: req.profile === 'common' ? 'common' : 'classical',
    region: REGIONS.includes(req.region as Region) ? (req.region as Region) : 'none',
    people,
  };
}

/** Muhurta search over a date range: the best windows and a summary of every day. */
export async function findMuhurtaAction(req: MuhurtaRequest) {
  try {
    recordUsage({ channel: 'web', tools: ['muhurta'] });
    return findMuhurta(muhurtaInput(req));
  } catch (err) {
    console.error('Error finding muhurtas:', err);
    return null;
  }
}

/** One Vedic day of the same search as graded bands, for the timeline. */
export async function getMuhurtaDayAction(req: MuhurtaRequest) {
  try {
    return muhurtaDayBands(muhurtaInput({ ...req, days: 1 }));
  } catch (err) {
    console.error('Error grading the muhurta day:', err);
    return null;
  }
}

/** Sidereal birth Moon (site ayanamsha) for a second person's tara and chandra bala. */
export async function getNatalMoonAction(date: string, time: string, lat: number, lon: number, ayanamshaStr: string) {
  try {
    const ayanamsha = typeof ayanamshaStr === 'string' ? ayanamshaStr.slice(0, 300) : 'Raman';
    return natalMoon(String(date), String(time), Number(lat), Number(lon), (jd) => setAyanamshaMode(ayanamsha, jd));
  } catch (err) {
    console.error('Error computing the birth Moon:', err);
    return null;
  }
}

export async function getPanchangClockDataAction(
  startTimestamp: number, 
  lat: number, 
  lon: number, 
  ayanamsha: string, 
  baseMoonLon: number, 
  baseLagnaLon: number, 
  baseLagnaBav: number[],
  baseMoonBav: number[]
) {
  try {
    return await generatePanchangClockData(startTimestamp, lat, lon, ayanamsha, baseMoonLon, baseLagnaLon, baseLagnaBav, baseMoonBav);
  } catch (error) {
    console.error("Error generating panchang clock data:", error);
    throw new Error("Failed to generate panchang clock data");
  }
}


export async function fetchAyanamshaValues(dateStr: string, timeStr: string, tzOffset: number, ianaTz: string) {
  try {
    const [year, month, day] = dateStr.split('-').map(Number);
    const [hour, minute, second = 0] = timeStr.split(':').map(Number);
    let offsetHours = tzOffset;
    if (ianaTz) {
      const { DateTime } = await import('luxon');
      const dt = DateTime.fromObject({ year, month, day, hour, minute, second }, { zone: ianaTz });
      offsetHours = dt.offset / 60;
    }
    let utDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    utDate.setMinutes(utDate.getMinutes() - offsetHours * 60);
    const jd = sweph.julday(utDate.getUTCFullYear(), utDate.getUTCMonth() + 1, utDate.getUTCDate(), utDate.getUTCHours() + utDate.getUTCMinutes() / 60 + utDate.getUTCSeconds() / 3600, sweph.constants.SE_GREG_CAL);
    
    const options = [
      { id: 'TrueCitra', swephId: sweph.constants.SE_SIDM_TRUE_CITRA },
      { id: 'Lahiri', swephId: sweph.constants.SE_SIDM_LAHIRI },
      { id: 'Pushya', swephId: sweph.constants.SE_SIDM_TRUE_PUSHYA },
      { id: 'Raman', swephId: sweph.constants.SE_SIDM_RAMAN },
      { id: 'KP', swephId: sweph.constants.SE_SIDM_KRISHNAMURTI },
      { id: 'SuryaSiddhanta', swephId: sweph.constants.SE_SIDM_SURYASIDDHANTA },
      { id: 'UshaShashi', swephId: sweph.constants.SE_SIDM_USHASHASHI },
      { id: 'Yukteshwar', swephId: sweph.constants.SE_SIDM_YUKTESHWAR },
      { id: 'JNBhasin', swephId: sweph.constants.SE_SIDM_JN_BHASIN },
      { id: 'Fagan', swephId: sweph.constants.SE_SIDM_FAGAN_BRADLEY },
      { id: 'Deluce', swephId: sweph.constants.SE_SIDM_DELUCE },
      { id: 'DjwhalKhul', swephId: sweph.constants.SE_SIDM_DJWHAL_KHUL },
      { id: 'Aldebaran15', swephId: sweph.constants.SE_SIDM_ALDEBARAN_15TAU },
      { id: 'GalCenter0', swephId: sweph.constants.SE_SIDM_GALCENT_0SAG },
      { id: 'Hipparchos', swephId: sweph.constants.SE_SIDM_HIPPARCHOS },
      { id: 'Sassanian', swephId: sweph.constants.SE_SIDM_SASSANIAN }
    ];
    
    const vals: Record<string, string> = {};
    for (const opt of options) {
       sweph.set_sid_mode(opt.swephId, 0, 0);
       const val = sweph.get_ayanamsa_ut(jd);
       const deg = Math.floor(val);
       const min = Math.floor((val - deg) * 60);
       const sec = Math.floor(((val - deg) * 60 - min) * 60);
       vals[opt.id] = `${deg}° ${String(min).padStart(2, '0')}' ${String(sec).padStart(2, '0')}"`;
    }
    vals['Tropical'] = `0° 00' 00"`;
    return vals;
  } catch (e) {
    console.error("Error fetching ayanamsha values:", e);
    return {};
  }
}
