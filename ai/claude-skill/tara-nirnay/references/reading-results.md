# Reading Tara Nirnay results

## Scores

- **Net Dasha Flow** and the **timing scores** run from about **-100** (very difficult) to **+100** (very favourable). Above about +50 is strong; below 0 is challenging.
- `score` is clipped at ±100, like the website's graph. When several months show 100, compare `uncappedScore` to tell them apart. Best windows are already ranked by it.
- `baseDashaScore` is the running dasha's own score, before the transits.
- `multipliers` show how much the transits strengthen (above 1) or weaken (below 1) the dasha: `total`, plus each part (Ashtakavarga, Navtara, lordship transits, and `timing` for Timing of Events). `multipliersInScore` says which parts count in the score.
- `factors` (Timing of Events) names each rule that applied, e.g. "Saturn in Karma Nak. (x1.5)". Use them to explain *why* a window is good.
- For a dasha period, `mahadashaLord` and `antardashaLord` give the parts of its score: lordship, dignity, mutual placement, Arudha, Navamsha, awasthas, pravesh and the advanced rules.
- `get_timing_method` (or the `taranirnay://method/*` resources) explains every score and multiplier in depth. Call it when the person asks how something is calculated.

## Best and worst years

- Rank years by **`averageMultiplier`** (`bestYearsByMultiplier`, `hardestYearsByMultiplier` in `get_tara_nirnay_years`; the year-by-year table in the report). That is the website's own ranking, and it shows how strongly the transits support each year.
- The uncapped score ranking (`bestYearsByUncappedScore`) is a second view: mention it when it disagrees.
- `bestYearsAhead` and `hardestYearsAhead` cover only the years still to come.
- A year's `dasha` says which Mahadasha/Antardasha runs most of it.

## Timing of Events

- `bestWindows` are month ranges, best first. Give two or three, with the running dasha and the main factors.
- `byYear` gives each year's average and best month, for "which year" questions.
- The built-in questions are job, wealth, marriage and goodTime. For anything else, see custom-questions.md.

## How to say it

- Lead with the answer, then the reason in one or two sentences, then offer detail.
- Name the source: "Tara Nirnay's Timing of Events gives...".
- These are indications, not certainties. Don't promise outcomes, and never predict death, serious illness or disasters.
