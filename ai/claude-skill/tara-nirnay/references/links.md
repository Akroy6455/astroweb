# Links

## The report (for you to read)

```
https://taranirnay.com/report.txt?date=YYYY-MM-DD&time=HH:MM&place=City, State, Country
```

Plain text with Markdown tables, rendered on the server. `/report` (without `.txt`) is the same as an HTML page.

| Parameter | Meaning |
|---|---|
| `date` | Birth date, YYYY-MM-DD (required) |
| `time` | Local birth time, 24-hour HH:MM (required) |
| `place` | Birth place, e.g. `Purnia, Bihar`, `London, GB`; or `lat` and `lon` with an optional IANA `tz` |
| `name` | Optional label |
| `ayanamsha` | Default Raman; e.g. `Lahiri` |
| `from`, `months` | First month and number of months for the monthly table (default 24) |
| `fromYear`, `toYear` | Range of the year-by-year table |
| `timing` | `all` (default), `none`, or a list such as `job,wealth,marriage,goodTime` |
| `ask`, `d`, `t` | Your own question: its name, dasha rules and transit rules (see custom-questions.md) |

If the place is unknown or ambiguous, the report says so and lists candidate places with ready links. The same numbers are JSON at
`https://taranirnay.com/api/v1/<endpoint>` (chart, dasha, tara-nirnay, tara-nirnay-years, timing, panchang, muhurta...); see `/openapi.json`.

## Chart links (for the person)

```
https://taranirnay.com/?date=YYYY-MM-DD&time=HH:MM&place=City
```

The chart is generated automatically in the browser.

| Parameter | Values |
|---|---|
| `date`, `time`, `place` or `lat`/`lon`/`tz`, `name` | As above |
| `tab` | `chart`, `dasha`, `taranirnay`, `uttar`, `panchang`, `muhurta`, `transit`, `strength` (Shadbala), `ashtakavarga`, `awasthas`, `yog` |
| `q` | Timing of Events question (opens Uttar): `job`, `wealth`, `marriage`, `abroad`, `health`, `goodtime` |
| `mev` | Muhurta event (opens Muhurta), e.g. `marriage`, `grihaPravesha`, `travel` |
| `mfrom`, `mdays` | Muhurta search start (YYYY-MM-DD) and length in days |
| `mrules` | `classical` or `common` |
| `mmonths` | `solar` or `lunar` |
| `mreg` | Regional rules: `north`, `south` or `west` |

URL-encode spaces and commas (`Purnia%2C+Bihar`).

Examples:

- Wealth timing: `https://taranirnay.com/?date=2000-06-11&time=17:52&place=Purnia%2C+Bihar&tab=uttar&q=wealth`
- Tara Nirnay graph: `https://taranirnay.com/?date=1990-05-15&time=14:30&place=Delhi&tab=taranirnay`
- Wedding dates in 2027: `https://taranirnay.com/?date=1990-05-15&time=14:30&place=Delhi&mev=marriage&mfrom=2027-01-01&mdays=365&mrules=common`
