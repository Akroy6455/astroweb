// Output schemas for the AI tools: MCP clients get them as each tool's
// outputSchema (with the result as structuredContent), and /openapi.json
// uses them for the response bodies.
//
// They describe the main fields and allow extra ones (looseObject), so adding
// a field to a result never breaks a client. The MCP server validates every
// result against these, so keep them in step with astroService/astroExtras.

import { z } from 'zod';

const loose = z.looseObject;
const str = z.string();
const num = z.number();
const strOpt = z.string().optional();

const span = loose({ planet: str, start: str, end: str }).nullable();
const runningDasha = loose({ mahadasha: span, antardasha: span, pratyantardasha: span });

const yearly = {
  byYear: z.array(loose({
    year: num,
    monthsInWindow: num,
    averageScore: num,
    averageMultiplier: num.optional().describe('Average transit multiplier over the year'),
    bestMonth: loose({ month: str, score: num }),
    hardestMonth: loose({ month: str, score: num }),
  })).describe('One row per calendar year in the window'),
  bestYear: loose({ year: num, averageScore: num }).optional().describe('Highest average score among years with 6+ months in the window'),
  hardestYear: loose({ year: num, averageScore: num }).optional(),
  bestYearByMultiplier: loose({ year: num, averageMultiplier: num }).optional().describe('Highest average transit multiplier (6+ months in the window)'),
  hardestYearByMultiplier: loose({ year: num, averageMultiplier: num }).optional(),
};

const rankedYear = loose({ year: num, age: num, averageMultiplier: num, averageUncappedScore: num, averageScore: num, dasha: str });

const windowInfo = loose({ from: str, to: str, months: num.optional() });
const detail = z.enum(['summary', 'full']).describe('summary: each month has only its score; full: every multiplier and factor');

const month = loose({
  month: str.describe('YYYY-MM'),
  dasha: str.describe('Mahadasha/Antardasha'),
  score: num.describe('Transit-weighted score, not capped at ±100'),
  multipliers: loose({ total: num }).optional().describe('Every multiplier (detail "full")'),
  multiplierTotal: num.optional().describe('Total multiplier (detail "summary")'),
  factors: z.array(loose({ factor: str, multiplier: num, samples: str })).optional(),
});

const bestWindow = loose({
  from: str, to: str, averageScore: num, peakUncappedScore: num, averageMultiplier: num, dasha: str,
  mainFactors: z.array(str).optional(),
});

const activationHouse = loose({
  house: num, meaning: str,
  share: num.describe('Percent of the 12 houses\' activation (8.3 is an even share)'),
  natalShare: num.describe('Share from Bhava Bala alone'),
  rank: num.describe('1 = most active of the 12'),
  triggers: z.array(str),
});
const questionActivation = loose({
  combinedShare: num.optional(), combinedNatalShare: num.optional(), note: strOpt,
  houses: z.array(activationHouse),
});

const timingCommon = {
  explanation: str,
  multipliersInScore: loose({}),
  window: windowInfo,
  detail,
  detailNote: strOpt,
  ...yearly,
  bestWindows: z.array(bestWindow.extend({ houseActivation: questionActivation.optional() })),
  monthlyScore: z.array(month),
  houseActivation: loose({
    explanation: str,
    questionHouses: z.array(num),
    housesFrom: str,
    wholeWindow: questionActivation.optional(),
    perMonth: str,
  }).optional().describe('How active the question\'s houses are (Bhava Bala x transit, dasha, sahama, nakshatra and profection triggers)'),
  chartLink: str,
};

export const OUTPUT_SCHEMAS = {
  find_place: loose({
    match: strOpt.describe('"City, Region, CC (lat, lon, timezone)" when one place matches'),
    ambiguous: z.boolean().optional(),
    candidates: z.array(str).optional(),
    found: z.boolean().optional(),
    hint: strOpt,
  }),

  get_birth_chart: loose({
    birth: loose({ date: str, time: str, place: str, lat: num, lon: num, timezone: str, ayanamsha: str }),
    ascendant: loose({ sign: str, degree: str, nakshatra: str }),
    planets: z.array(loose({ planet: str, sign: str, degree: str, nakshatra: str, house: num, retrograde: z.boolean() })),
    birthPanchang: loose({}).optional(),
    currentDasha: runningDasha,
    bhavaBala: loose({
      method: str,
      birthPeriod: str,
      houses: z.array(loose({ rank: num, house: num, meaning: str, sign: str, lord: str, rupas: num, virupas: num, parts: loose({}), ramanRank: num })),
    }).optional().describe('Bhava Bala of the 12 houses, strongest first'),
    notes: z.array(str).optional(),
    chartLink: str,
  }),

  get_dasha_periods: loose({
    system: str,
    window: windowInfo,
    running: runningDasha,
    periods: z.array(loose({ mahadasha: str, start: str, end: str, antardashas: z.array(loose({ planet: str, start: str, end: str })) })),
    chartLink: str,
  }),

  get_tara_nirnay: loose({
    explanation: str,
    multipliersInScore: loose({}),
    now: loose({ dasha: str, transitWeightedScore: num, baseDashaScore: num, multiplierTotal: num }).optional(),
    window: windowInfo,
    detail,
    detailNote: strOpt,
    ...yearly,
    dashaPeriods: z.array(loose({ dasha: str, from: str, to: strOpt, averageNds: num })),
    monthlyTransitWeightedScore: z.array(month),
    bestWindows: z.array(bestWindow),
    hardestMonths: z.array(month),
    chartLink: str,
  }),

  get_tara_nirnay_years: loose({
    explanation: str,
    birthYear: num,
    range: loose({ fromYear: num, toYear: num }),
    bestYearsByMultiplier: z.array(rankedYear),
    hardestYearsByMultiplier: z.array(rankedYear),
    bestYearsByUncappedScore: z.array(rankedYear),
    hardestYearsByUncappedScore: z.array(rankedYear),
    bestYearsAhead: z.array(rankedYear),
    hardestYearsAhead: z.array(rankedYear),
    years: z.array(loose({
      year: num, age: num, months: num, dasha: str, averageScore: num, averageUncappedScore: num,
      averageBaseDashaScore: num, averageMultiplier: num,
      bestMonth: loose({ month: str }), hardestMonth: loose({ month: str }),
    })),
    chartLink: str,
  }),

  get_timing_of_events: loose({ question: str, ...timingCommon }),

  get_timing_method: loose({}),

  get_house_activation: loose({
    explanation: str,
    by: z.enum(['month', 'year']),
    range: loose({ from: str, to: str }),
    natalBhavaBalaRanking: z.array(loose({ house: num, natalShare: num })),
    wholeRange: z.array(activationHouse).describe('All 12 houses over the whole range, most active first'),
    focusHouses: z.array(num).optional(),
    peakPeriodForEachFocusHouse: z.array(loose({ house: num, period: str, share: num })).optional(),
    periods: z.array(loose({
      period: str, dasha: strOpt,
      mostActive: z.array(activationHouse),
      focus: z.array(activationHouse).optional(),
      focusCombinedShare: num.optional(),
    })),
    chartLink: str,
  }),

  get_timing_of_custom_question: loose({
    question: str,
    rules: loose({ dashaRules: z.array(loose({})), transitRules: z.array(loose({})) }),
    warnings: z.array(str).optional(),
    ...timingCommon,
    note: strOpt,
  }),

  get_panchang: loose({
    date: str, time: str, place: str, timezone: str,
    weekday: strOpt, tithi: loose({}).optional(), nakshatra: loose({}).optional(), yoga: loose({}).optional(), karana: strOpt,
    sunSign: strOpt, moonSign: strOpt, ascendant: strOpt,
    notes: z.array(str).optional(),
  }),

  get_chart_link: loose({ chartLink: str }),

  find_muhurta: (() => {
    const cited = loose({ rule: str, text: str, sources: z.array(str), layer: str });
    return loose({
      explanation: str,
      event: str, label: str,
      rules: z.enum(['classical', 'common']), months: z.enum(['solar', 'lunar']),
      region: z.enum(['none', 'north', 'south', 'west']).describe('Regional rules added as cautions'),
      eventPlace: str, timezone: str, ayanamsha: str,
      window: loose({ from: str, to: str, days: num }),
      people: z.array(loose({ who: str, birthStar: str, moonSign: str })),
      usableDays: num.describe('Days in the window with at least one usable window'),
      windows: z.array(loose({
        start: str.describe('Local time at the event place, YYYY-MM-DD HH:mm'), end: str,
        vedicDay: str.describe('The Vedic day (sunrise to sunrise) the window belongs to; a window after midnight is on the next calendar date'),
        grade: z.enum(['Clean', 'With cautions', 'With remedy']),
        strongest: loose({ start: str, end: str, score: num }),
        panchanga: loose({ tithi: str, nakshatra: str, yoga: str, karana: str, muhurta: str, lagna: str, lunarMonth: str, solarMonth: str }),
        people: z.array(loose({ who: str, tara: str, moonHouse: num })),
        reasons: z.array(cited).describe('What makes it strong, each with its rule and sources'),
        cautions: z.array(cited).describe('Weaker faults and taras needing a remedy'),
      })).describe('Best windows first: by grade, strength, then the Tara Nirnay weight; at most two a day'),
      blockedDays: z.array(loose({ date: str, reasons: z.array(str) })).describe('Days with no usable time and the faults covering most of them (up to 31)'),
      blockedDaysNote: strOpt,
      notes: z.array(str),
      method: str.describe('MCP resource with the full method and every rule'),
      chartLink: strOpt.describe('Opens this search on the website (when birth details were given)'),
      siteLink: strOpt,
    });
  })(),

  find_auspicious_time: loose({
    explanation: str,
    eventPlace: str,
    timezone: str,
    window: loose({ from: str, days: num, hours: num }),
    scoreRange: loose({ min: num, median: num, top20Percent: num, max: num }),
    bestWindows: z.array(loose({
      start: str.describe('Local time at the event place'), end: str, hours: num, averageScore: num, peakScore: num, peakAt: str,
      strongestAtPeak: z.array(loose({ body: str, sign: str, bindus: num, tara: str, multiplier: num, score: num })),
    })),
    byDay: z.array(loose({ date: str, averageScore: num, bestHour: loose({ time: str, score: num }), worstHour: loose({ time: str, score: num }).optional().describe('Left out when searching more than 31 days') })),
    chartLink: str,
  }),

  find_transit_event: loose({
    planet: str,
    event: str,
    searchFrom: str,
    direction: str,
    timezone: str,
    target: strOpt,
    events: z.array(loose({ date: str.describe('Local time'), dateUTC: str, position: str, phase: strOpt })),
    moonSign: strOpt,
    inSadeSatiAtStart: z.boolean().optional(),
    currentPhase: strOpt,
    notFound: strOpt,
    chartLink: strOpt,
  }),

  get_transits_for_date: loose({
    at: loose({ date: str, time: str, timezone: str }),
    natal: loose({ lagna: str, moonSign: str, birthStar: str }),
    runningDasha,
    planets: z.array(loose({
      planet: str, sign: str, degree: str, nakshatra: str, retrograde: z.boolean(),
      houseFromLagna: num, houseFromMoon: num, tara: str, bindus: num.optional(), signSav: num.optional(),
    })),
    highlights: z.array(str),
    explanation: str,
    chartLink: str,
  }),
} satisfies Record<string, z.ZodType>;
