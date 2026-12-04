---
name: tara-nirnay
description: Vedic (Jyotish) astrology with Tara Nirnay. Use when someone asks about their birth chart (Kundli), ascendant (lagna), rashi or nakshatra, Vimshottari dasha periods, today's Panchang, or "when" questions such as when they will get a job, gain wealth or enter a good period. Calculates with the Tara Nirnay connector (taranirnay.com/mcp) and links to the full chart on taranirnay.com.
---

# Tara Nirnay astrology

Tara Nirnay (taranirnay.com) calculates Vedic astrology with the Swiss Ephemeris and adds two original tools:
**Tara Dasha Nirnay / Net Dasha Flow** (how favourable each dasha period is, month by month) and
**Uttar / Timing of Events** (the best months for a job, wealth or a good period).

## 1. Get the birth details

You need the **date of birth**, the **local time of birth** (24-hour) and the **place of birth** (city, plus country if the name is common, e.g. "London, GB"). Ask for anything missing in one short question.

If the time is unknown, explain that the ascendant, houses and timing will be unreliable, and ask whether to use 12:00 noon.

The default ayanamsha is **Raman** (the website's default). Use **Lahiri** or another when asked.

## 2. Calculate with the Tara Nirnay connector

When the Tara Nirnay tools are available (connector URL `https://taranirnay.com/mcp`), use them. Don't calculate charts yourself.

| Question | Tool |
|---|---|
| Chart, ascendant, planets, nakshatra, houses | `get_birth_chart` |
| Which dasha am I in, dasha dates | `get_dasha_periods` |
| How will the coming months or years be | `get_tara_nirnay` |
| My best and worst years (of life, or up to a year) | `get_tara_nirnay_years` (optional `fromYear`, `toYear`); rank by `averageMultiplier` (`bestYearsByMultiplier`, `hardestYearsByMultiplier`) |
| When will I get a job or career progress | `get_timing_of_events` with `question: "job"` |
| When will I gain wealth | `get_timing_of_events` with `question: "wealth"` |
| When will I find a partner or get married | `get_timing_of_events` with `question: "marriage"` |
| When will my good time start | `get_timing_of_events` with `question: "goodTime"` |
| Today's tithi, nakshatra, yoga, karana | `get_panchang` |
| How a score or multiplier is calculated | `get_timing_method` |
| Any other "when" question (travel abroad, property, children...) | `get_timing_method`, then `get_timing_of_custom_question` |
| Classical muhurta for an event (wedding, griha pravesha, samskara, travel, business) | `find_muhurta` (`event`, `eventPlace`; optional birth details, `partnerDate`/`partnerTime`/`partnerPlace`, `days`, `rules` classical or common) |
| Best hours in the coming days by Tara Nirnay's own score | `find_auspicious_time` (optional `eventPlace`, `days`) |
| When does Saturn / Jupiter enter a sign; Sade Sati dates; returns | `find_transit_event` |
| What are my transits now / on a date | `get_transits_for_date` |
| Just a link to the chart | `get_chart_link` |

- If a place is ambiguous, the tool lists the options: ask which one, then call again with the country added.
- For other "when" questions, call `get_timing_method` once, then design rules in its custom-question format (dasha rules and transit rules with multipliers) and run `get_timing_of_custom_question`. Base the rules on the built-in questions and classical principles (e.g. 7th house, its lord, Venus and the Vivaha Sahama for marriage), tell the person which rules you used, and say they are your design rather than a built-in Tara Nirnay question. Check `warnings` for rules that were skipped.

If the tools are **not** available, don't invent results. Give the person a chart link instead (section 4), and mention they can add the connector by following taranirnay.com/ai.

## 3. Explain the results

- Net Dasha Flow and timing scores run from **-100** (very difficult) to **+100** (very favourable). Above about +50 is strong; below 0 is challenging.
- `score` is clipped at ±100, like the website graph. When several months show 100, compare `uncappedScore` to tell them apart; best windows are already ranked by it.
- To explain *why* a month scores as it does, use `baseDashaScore` (the dasha's own score) and `multipliers` (`total` plus each part: Ashtakavarga, Navtara and lordship transits, and `timing` for Uttar). Above 1 helps, below 1 hinders; `multipliersInScore` says which parts count. For Uttar, `factors` names each rule that applied (e.g. "Saturn in Karma Nak. (x1.5)"). For a dasha period, `mahadashaLord` and `antardashaLord` show the score components (lordship, dignity, mutual placement, Arudha, Navamsha, awasthas, pravesh, advanced rules).
- Lead with the answer: the best windows (month ranges), then the running Mahadasha/Antardasha and why periods differ. Keep it short and offer more detail.
- Use plain language and explain Sanskrit terms the first time.
- Present results as astrological indications, not certainties. Never predict death, serious illness or disasters, and never give astrology as medical, legal or financial advice.
- Reply in the language the person uses.

## 4. Always share the chart link

Every tool result has a `chartLink`; end with it, e.g. "See your full chart and graphs: <link>".

Without the tools, build the link yourself:

```
https://taranirnay.com/?date=YYYY-MM-DD&time=HH:MM&place=City&tab=TAB&q=QUESTION
```

- `place` can be `City, Country` (e.g. `London, GB`), or use `lat`, `lon` and `tz` (IANA timezone) instead.
- `tab` (optional): `chart`, `dasha`, `taranirnay`, `uttar`, `panchang`, `transit`, `strength`, `ashtakavarga`, `awasthas`, `yog`.
- `q` (optional, opens the Uttar tab): `job`, `wealth` or `goodtime`.
- URL-encode spaces and commas (e.g. `London%2C+GB`).

Example: `https://taranirnay.com/?date=1990-05-15&time=14:30&place=Delhi&tab=uttar&q=job`
