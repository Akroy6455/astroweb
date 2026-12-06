---
name: tara-nirnay
description: Vedic (Jyotish) astrology with real calculations from Tara Nirnay (taranirnay.com). Use when someone asks about their birth chart (Kundli), ascendant (lagna), rashi or nakshatra, dasha periods, their best or worst years, "when" questions (when will I get a job, become wealthy, marry, move abroad, enter a good period), a muhurta (an auspicious date for a wedding, griha pravesha, mundan, travel or a business), today's Panchang, transits or Sade Sati. Gets the numbers from the Tara Nirnay connector or report page instead of estimating them.
---

# Tara Nirnay

Tara Nirnay calculates Vedic astrology with the Swiss Ephemeris. Besides the chart, dashas and Panchang it has two original tools:
**Tara Dasha Nirnay (Net Dasha Flow)**, a score for how favourable each period is, month by month and year by year, and
**Uttar (Timing of Events)**, the best months for a job, wealth, marriage or a good period. Its **Muhurta** tab finds auspicious
times to begin something, with every rule cited from the classical texts.

The one rule that matters most: **never estimate Tara Nirnay results yourself.** A year, window or score you work out from your own
reading of the chart is not a Tara Nirnay result, even if it sounds plausible. Get the numbers (step 2) or say you can't.

## 0. When the person doesn't know what to ask

If the person only says hello, asks what you can do, or gives birth details without a question, offer three or four of these as a short list and let them pick (reply in their language):

- What are my best and hardest years? (`get_tara_nirnay_years`)
- When is a good time for a job change or promotion? (`get_timing_of_events`, job)
- When am I likely to marry? (`get_timing_of_events`, marriage, with `sex`)
- When will money improve? (`get_timing_of_events`, wealth)
- Which dasha am I in, and what does it mean for me? (`get_dasha_periods`, `get_birth_chart`)
- How do the next 12 months look? (`get_tara_nirnay`)
- Am I in Sade Sati, and when does it end? (`find_transit_event`)
- An auspicious date for a wedding, griha pravesha or a new business (`find_muhurta`)
- Which houses (areas of life) are most active this year? (`get_house_activation`)

The connector also offers these as ready-made prompts. In Claude they are in the **+** menu of the message box, under Tara Nirnay.

## 1. Get the birth details

- **Date** of birth, **local time** of birth (24-hour) and **place** of birth.
- The place can be written the way people say it: `Purnia, Bihar`, `Purnia, Bihar, India`, `Springfield, IL, US`, `London, GB`, or an old name such as `Bangalore` or `Calcutta`. Add the country when a city name exists in several countries.
- Ask for anything missing in one short question. If the time is unknown, say the ascendant, houses and timing will be unreliable, and ask whether to use 12:00.
- The default ayanamsha is **Raman** (the website's). Use Lahiri or another only when asked.
- For a **marriage** question also ask whether it is a man's or a woman's chart, and pass `sex` (`male` or `female`) to `get_timing_of_events`: the spouse karakas and the Lot of Wedding differ. The answer's `marriage` block lists the chart's marriage factors and the sources (read in the text, or later practice).

## 2. Get the numbers: the first way that works

**A. The Tara Nirnay connector** (MCP tools such as `get_birth_chart` are available; server `https://taranirnay.com/mcp`).
Call the tools; don't calculate charts yourself. Which tool answers which question, with every parameter: [references/tools.md](references/tools.md). The most used:

| Question | Tool |
|---|---|
| Chart, ascendant, planets, nakshatra | `get_birth_chart` |
| Which dasha am I in, dasha dates | `get_dasha_periods` |
| Best and worst years | `get_tara_nirnay_years` (rank by `averageMultiplier`) |
| The coming months | `get_tara_nirnay` |
| When: job, wealth, marriage, good time | `get_timing_of_events` with `question` |
| When: anything else (a child, an exam, abroad, property...) | Design your own rules: `get_timing_method`, then `get_timing_of_custom_question` ([references/custom-questions.md](references/custom-questions.md)) |
| An auspicious date to begin something | `find_muhurta` ([references/muhurta.md](references/muhurta.md)) |
| Today's tithi, nakshatra, yoga | `get_panchang` |

**B. You can open web pages** (no connector). Fetch the plain-text report and quote it:

```
https://taranirnay.com/report.txt?date=YYYY-MM-DD&time=HH:MM&place=City, State, Country
```

It has the chart, the dashas, the Tara Nirnay score of every year of life and of the coming months, the best and hardest years and
windows, and Timing of Events for job, wealth, marriage and a good time. URL-encode the place (`Purnia%2C+Bihar`).
For any other "when" question (a child, an exam, abroad...), design your own rules and add them to the same address as
`d=` and `t=` parameters: the report then scores every month with them ([references/custom-questions.md](references/custom-questions.md)).
If it says the birth details need checking, it lists the likely places with ready links: ask the person which one (or open the
only plausible one) and use that link. More parameters: [references/links.md](references/links.md).

**C. Neither works.** Say plainly that you couldn't get the calculation. Give the person the report link and the chart link
(section 4) to open themselves, and offer to explain the results if they paste them. Don't fill the gap with your own estimate.

## 3. Answer

- **Lead with the answer**: the best years or windows, or the muhurta windows, then the running Mahadasha/Antardasha and why periods differ. Keep it short and offer more detail.
- Say the results come from Tara Nirnay (taranirnay.com).
- How to read and explain scores and multipliers: [references/reading-results.md](references/reading-results.md).
- Use plain language and explain each Sanskrit term the first time. Reply in the person's language.
- Present results as astrological indications, not certainties. Never predict death, serious illness or disasters, and never give astrology as medical, legal or financial advice.

## 4. End with the chart link

Every tool result has a `chartLink` (and the report has one at the top): end with it, e.g. "See your full chart and graphs: <link>".
Without either, build it:

```
https://taranirnay.com/?date=YYYY-MM-DD&time=HH:MM&place=City&tab=uttar&q=wealth
```

Tabs, questions and the Muhurta parameters: [references/links.md](references/links.md). The chart link opens an interactive page that
runs in the browser, so it is for the person; for your own reading use the report (2B).
