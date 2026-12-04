# Your own timing questions

Timing of Events has four built-in questions: job, wealth, marriage and goodTime. For **any other "when" question** (a child,
passing an exam, moving abroad, property, a vehicle, a business, recognition...), design the rules yourself from the chart's
houses, lords, karakas, sahamas and SBC, and let Tara Nirnay score every month with them. This is the intended way to answer
such questions: don't refuse because there's no built-in question, and don't estimate the years yourself.

## 1. Choose the rules

Call `get_timing_method` once (or open `https://taranirnay.com/api/v1/timing-method`). Its `customQuestions` part has:
- **`designGuide`**: the steps, and for each life area the classical houses, karakas, sahamas and divisional chart:
  - children: 5th, 9th, Jupiter, PK, Putra, D7;
  - education and exams: 4th, 5th, 9th (plus 6th and 11th for competitive exams), Mercury, Jupiter, Vidya, D24;
  - abroad: 12th, 9th, Rahu, Paradesha;
  - property: 4th, Mars, D4;
  - business: 7th, 10th, 11th, Mercury, Vyapar.
- **The full vocabulary:** targets, levels, relations, reference types and the 36 sahama names.
- **`builtInJobAsCustomRules`**: the built-in job question written as rules, a model of good weights.
- **`examExample`**: a worked design for a competitive exam.

Good designs:
- **Dasha rules:** the main house's lord (about 1.4-1.5), the supporting lords joined with "or" (about 1.2-1.3), and the karakas (about 1.2).
- **Transit rules:** Jupiter (and Saturn) occupying or aspecting the main house, from the lagna and from the Moon. Then slow planets on the sahama, benefic vedha to it, and the house lord in Own or Exalted signs.
- **Afflictions:** below 1 (about 0.8-0.9).
- **Size:** about 5-12 rules. Never design questions about death, serious illness or accidents.

## 2. Run them

**With the connector:** `get_timing_of_custom_question` with `question: { name, dashaRules: [...], transitRules: [...] }` and the birth details.

**With only web access:** add the rules to the report address. Each rule is one `d=` or `t=` parameter. URL-encode `|` as `%7C` and spaces as `+`.

```
https://taranirnay.com/report.txt?date=1990-05-15&time=14:30&place=Delhi&ask=Having+a+child
  &d=Lord+of+5th%7Cany%7C1.5            dasha:   target|level|multiplier   (level: md, ad, pd, both, any)
  &d=Jupiter%7Cany%7C1.3
  &t=Jupiter%7Coccupy%7Chouse%7C5%7C1.3  transit: target|relation|reference|value|multiplier
  &t=Jupiter%7Coccupy%7Csahama%7CPutra%7C1.3
  &t=Saturn%7Cvedha%7Csahama%7CPutra%7C0.85
```

(One line in practice.)
- **relation:** `occupy`, `aspect` (houses only), `vedha` or `latta`.
- **reference:** `house` (from the lagna), `moonhouse` (from the Moon), `sbc` (1-28 from the birth star), `nak` (1-27), `rasi` (`5 (Leo)`, `Own`, `Exalted`, `Own or Exalted`...) or `sahama` (a name).
- **Window:** the built-in questions are left out unless you add `timing=all`, and `months` sets the window (default 60).

## 3. Read and present

- **Problems:** check `warnings` (or "Rules that could not be used" in the report), fix those rules and run again. If every month's question multiplier is near 1, the rules are too weak or never match.
- **What to quote:** the best windows, the years (`byYear`), and the rules that applied in the best months (`factors`).
- **What to say:** list the rules you used and say they are **your design** from classical significations, not a built-in Tara Nirnay question. Share the chart link: it opens the question in the website's Custom Question Builder, where the person can see and change every rule.
