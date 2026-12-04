// Chart links: URLs that open taranirnay.com with a chart already generated,
// e.g. https://taranirnay.com/?name=Asha&date=1990-05-15&time=14:30&place=Delhi&tab=uttar&q=job
// A custom Timing of Events question can ride along as ?cq=<code> (see questionLink.ts),
// and a Muhurta search as ?mev=marriage&mfrom=2027-01-01&mdays=90&mrules=common&mmonths=lunar&mreg=north.
//
// Used by the home page (to read them) and by anything that wants to send
// people to a chart: llms.txt, AI tools, the MCP server.

import { SITE_URL } from '@/lib/siteUrl';

export type ChartTab =
  | 'D1' | 'Panchang' | 'Muhurta' | 'Ashtakavarga' | 'Strength' | 'Transit'
  | 'Awasthas' | 'Dasha' | 'TaraNirnay' | 'Uttar' | 'Yog';

export type TimingQuestion = 'job' | 'wealth' | 'marriage' | 'abroad' | 'health' | 'goodTime';

export type ChartLink = {
  name?: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM or HH:MM:SS, local time at the birth place */
  time: string;
  /** City name, looked up in the site's city list (first match wins) */
  place?: string;
  lat?: number;
  lon?: number;
  /** IANA timezone, e.g. Asia/Kolkata. Looked up from lat/lon when missing. */
  tz?: string;
  tab?: ChartTab;
  /** Timing of Events question; implies tab=Uttar */
  q?: TimingQuestion;
  /** A custom question encoded with encodeQuestion(); implies tab=Uttar */
  cq?: string;
  /** A Muhurta search to open on the Muhurta tab */
  muhurta?: MuhurtaLink;
};

export type MuhurtaLink = {
  event: string;
  /** First day, YYYY-MM-DD */
  from?: string;
  days?: number;
  rules?: 'classical' | 'common';
  months?: 'solar' | 'lunar';
  /** Regional rules: north, south or west (none when absent) */
  region?: 'north' | 'south' | 'west';
};

// Friendly names accepted in ?tab= (lower-case) and the tab each opens.
const TAB_ALIASES: Record<string, ChartTab> = {
  chart: 'D1', charts: 'D1', d1: 'D1',
  panchang: 'Panchang',
  muhurta: 'Muhurta', muhurat: 'Muhurta', muhurtha: 'Muhurta',
  ashtakavarga: 'Ashtakavarga',
  strength: 'Strength', shadbala: 'Strength',
  transit: 'Transit', transits: 'Transit',
  awasthas: 'Awasthas', awastha: 'Awasthas',
  dasha: 'Dasha',
  taranirnay: 'TaraNirnay', 'tara-nirnay': 'TaraNirnay', nds: 'TaraNirnay',
  uttar: 'Uttar', timing: 'Uttar', 'timing-of-events': 'Uttar',
  yog: 'Yog', yoga: 'Yog', yogas: 'Yog',
};

const QUESTION_ALIASES: Record<string, TimingQuestion> = {
  job: 'job', career: 'job',
  wealth: 'wealth', money: 'wealth',
  marriage: 'marriage', relationship: 'marriage', partner: 'marriage',
  abroad: 'abroad', foreign: 'abroad',
  health: 'health',
  goodtime: 'goodTime', 'good-time': 'goodTime', good: 'goodTime',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{1,2}:\d{2}(:\d{2})?$/;

/** Reads a chart link from a query string. Returns null unless date and time are valid. */
export function parseChartLink(search: string): ChartLink | null {
  const p = new URLSearchParams(search);
  const date = p.get('date')?.trim() ?? '';
  const rawTime = p.get('time')?.trim() ?? '';
  if (!DATE_RE.test(date) || !TIME_RE.test(rawTime)) return null;

  const [h, m, s = '00'] = rawTime.split(':');
  const time = `${h.padStart(2, '0')}:${m}:${s}`;

  const num = (k: string) => {
    const v = p.get(k);
    if (v === null || v.trim() === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  const lat = num('lat');
  const lon = num('lon');
  const validCoords = lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

  const q = QUESTION_ALIASES[(p.get('q') ?? '').toLowerCase()];
  // Decoded and checked by the page (questionLink.ts); only the shape is checked here
  const rawCq = p.get('cq')?.trim();
  const cq = rawCq && rawCq.length <= 6000 && /^[A-Za-z0-9_-]+$/.test(rawCq) ? rawCq : undefined;
  const mev = p.get('mev')?.trim();
  const mfrom = p.get('mfrom')?.trim();
  const mdays = num('mdays');
  const muhurta: MuhurtaLink | undefined = mev && /^[A-Za-z]{3,20}$/.test(mev)
    ? {
        event: mev,
        from: mfrom && DATE_RE.test(mfrom) ? mfrom : undefined,
        days: mdays !== undefined && Number.isInteger(mdays) && mdays >= 1 && mdays <= 366 ? mdays : undefined,
        rules: p.get('mrules') === 'common' ? 'common' : undefined,
        months: p.get('mmonths') === 'lunar' ? 'lunar' : undefined,
        region: (['north', 'south', 'west'] as const).find((r) => r === p.get('mreg')),
      }
    : undefined;
  const tab = TAB_ALIASES[(p.get('tab') ?? '').toLowerCase()] ?? (q || cq ? 'Uttar' : muhurta ? 'Muhurta' : undefined);

  return {
    name: p.get('name')?.trim().slice(0, 80) || undefined,
    date,
    time,
    place: p.get('place')?.trim().slice(0, 80) || undefined,
    lat: validCoords ? lat : undefined,
    lon: validCoords ? lon : undefined,
    tz: p.get('tz')?.trim() || undefined,
    tab,
    q,
    cq,
    muhurta,
  };
}

/** Builds a chart link URL. */
export function buildChartLink(link: ChartLink): string {
  const p = new URLSearchParams();
  if (link.name) p.set('name', link.name);
  p.set('date', link.date);
  p.set('time', link.time);
  if (link.place) p.set('place', link.place);
  if (link.lat !== undefined && link.lon !== undefined) {
    p.set('lat', String(link.lat));
    p.set('lon', String(link.lon));
  }
  if (link.tz) p.set('tz', link.tz);
  if (link.tab) p.set('tab', link.tab.toLowerCase());
  if (link.q) p.set('q', link.q);
  if (link.cq) p.set('cq', link.cq);
  if (link.muhurta) {
    p.set('mev', link.muhurta.event);
    if (link.muhurta.from) p.set('mfrom', link.muhurta.from);
    if (link.muhurta.days) p.set('mdays', String(link.muhurta.days));
    if (link.muhurta.rules === 'common') p.set('mrules', 'common');
    if (link.muhurta.months === 'lunar') p.set('mmonths', 'lunar');
    if (link.muhurta.region) p.set('mreg', link.muhurta.region);
  }
  return `${SITE_URL}/?${p.toString()}`;
}
