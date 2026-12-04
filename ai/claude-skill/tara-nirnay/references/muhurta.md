# Muhurta: an auspicious time to begin

Use `find_muhurta` when someone asks for a good date or time to **begin** something: a wedding, entering a new house, a samskara, travel,
buying a vehicle, a business or medical treatment. (For "when will something happen to me", use Timing of Events instead.)

## Inputs

- `event`: `marriage`, `upanayana`, `chudakarana` (mundan), `namakarana`, `annaprashana`, `karnavedha`, `vidyarambha`, `grihaArambha` (start of building), `grihaPravesha`, `travel`, `vehicle`, `business`, `medical` or `general`.
- `eventPlace`: where the event happens (the times are local to it). Defaults to the birth place.
- The person's birth details (optional but better: adds tara and chandra bala), and for marriage the partner's (`partnerDate`, `partnerTime`, `partnerPlace`).
- `from` and `days` (default 30, up to 365). Marriage under the classical rules often needs a year.
- `rules`: `classical` (the texts as written, the default) or `common` (as published panchangs apply them; much less strict for marriage). If the classical search finds little, offer the common one.
- `region`: `north`, `south` or `west` adds that region's customs as cautions (shunya tithis and Holashtaka; Rahu kalam, Yamaganda and Gulika; Choghadiya). Ask or use the region the person follows; default none.
- `months`: `solar` (default) or `lunar`. `direction`: for travel. `strict`: treat an unhelpful tara as a fault.

## Reading the result

- `windows` are ranked: grade first (**Clean**, then **With cautions**, then **With remedy**), then strength. Each has its time span, `vedicDay` (a Vedic day runs sunrise to sunrise, so a window after midnight belongs to the previous day), the panchanga, the lagna, each person's tara, `reasons` and `cautions`.
- Every reason and caution has its `rule` and `sources` (e.g. "NP 56.34", "MC 1.28-29"). Quote the main ones.
- `blockedDays` say why days had no usable time. Use them when the person asks about a specific date.
- Present two to four windows: the date and local time, the grade, the strongest reasons, and any caution with its remedy. End with the `chartLink`, which opens the same search in the Muhurta tab.
- A family priest or jyotishi usually makes the final choice; say so for weddings and house entry.

Without the connector there is no muhurta report page: give the Muhurta link from links.md and explain what it will show.
