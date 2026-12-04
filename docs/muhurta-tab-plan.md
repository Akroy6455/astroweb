# Muhurta tab: sources and implementation plan

Status: written 4 December 2026. Phase 0 (the timeline engine, the Panchang upgrade and the timeline graph view) and Phase 1 (the Muhurta tab) are built; see "Phase 0: what was built" and "Phase 1: what was built" at the end.

Decided: the Muhurta engine uses the site's ayanamsha setting (B.V. Raman today), not a separate Lahiri default.

Scope: what the classical texts actually say about choosing a moment (muhurta), how those rules become computations, and how a Muhurta tab, its engine and an AI tool fit into Tara Nirnay.

How to read the citations:

| Short form | Text | Edition used |
|---|---|---|
| RV, AV | Rigveda, Atharvaveda | verse references |
| TS, TB | Taittiriya Samhita, Taittiriya Brahmana | via Kak (2003) and Wikipedia |
| SB 2.1.3.4 | Shatapatha Brahmana, kanda.adhyaya.brahmana.verse | Eggeling, SBE 12/43/44 (public domain), on wisdomlib |
| AGS, PGS, ApGS | Asvalayana, Paraskara, Apastamba Grihya Sutras | Oldenberg, SBE 29/30 (public domain), on wisdomlib |
| BS 98.6 | Brihat Samhita of Varahamihira, chapter.verse | N. Chidambaram Iyer 1884 (public domain), on wisdomlib |
| NP 56.34.426 | Narada Purana, Purva-bhaga part 2, chapter 56, section 34, verse 426 | modern copyrighted translation on wisdomlib, so paraphrased only |
| MC, MM | Muhurta Chintamani, Muhurta Martanda | not read in full (no free text); see section 1 |

---

## Summary

- **What the texts give.** The Vedic layer gives three principles:
  1. Begin under an auspicious nakshatra.
  2. Prefer the gods' time: the sun's northern course, the waxing fortnight and the forenoon.
  3. Measure time in muhurtas, each 1/15 of the day or of the night.

  The Brihat Samhita and the jyotisha chapters of the Narada Purana turn these into a full code that a program can compute. It covers nakshatra classes, tithi groups, karanas, the 30 muhurtas with weekday bans, tara bala and chandra bala, lagna rules, and 21 named faults for marriage. The later handbooks (Muhurta Martanda 1571, Muhurta Chintamani c. 1600, Kalaprakashika) standardise the code. Rahu kalam and Choghadiya are later regional practices.
- **The tab.** You pick an event (marriage, house entry, travel, a samskara, a business start, and so on), a date range, the event place and, optionally, the participants' charts. The tab returns windows graded to the minute. Each window lists every reason with the source and textual layer of the rule behind it. A day timeline and a calendar heat map sit alongside.
- **The engine.** It has three parts:
  1. An exact panchanga timeline: the start and end of every tithi, nakshatra, yoga, karana, lagna and muhurta.
  2. A rule table in which every rule records its source and layer.
  3. An evaluator. It rejects faulty windows, grades the clean ones and, if switched on, ranks them by Tara Nirnay's personal score.
- **What we reuse.**
  - Sunrise with its polar fallback.
  - The tara counting in `clock_engine.ts`.
  - The latta kick table in `vedhaLatta.ts`, which matches NP 56.34.484b-485a exactly.
  - The special nakshatras in `sbc_engine.ts`.
  - `findNextTransit`.
  - The Auspicious Time score.
- **AI.** A `find_muhurta` MCP tool with an output schema, plus a prompt and a method resource, released as MCP 1.4.0.
- **Phases.**
  - 0: the timeline engine, plus end times in the Panchang tab.
  - 1: the first version of the Muhurta tab.
  - 2: lagna and planet rules, and the full set of marriage faults.
  - 3: the AI tool and a learn page.
  - 4: rules from the handbooks and the regional overlays, once they are checked against a printed text.

---

## 1. The sources, and how much weight each layer gets

| Layer | Text | Approx. date (scholarly estimates vary) | What it gives the engine | Read for this plan |
|---|---|---|---|---|
| Vedic samhita | RV 10.85.13 (also AV 14.1.13) | c. 1500-1000 BCE | The earliest link between a nakshatra and an event. At Surya's wedding, cattle are given under Magha and the bride is led away under the Phalgunis. | verse via search results |
| Vedic samhita and brahmana | TS 4.4.10; TB 1.5.2.7; TB 3.10 | c. 1000-700 BCE | Nakshatra deities; deva nakshatras (Krittika to Vishakha) and yama nakshatras (Anuradha to Bharani); the names of the 15 muhurtas | Kak 2003; Wikipedia |
| Brahmana | SB 2.1.2-3; 10.4.2.18-27; 12.3.2.5 | c. 800-500 BCE | Nakshatras for setting up the sacred fires. The gods' and the fathers' seasons, fortnights and parts of the day. The sun's northern course. 15 muhurtas each by day and by night, 10,800 a year. | Eggeling on wisdomlib |
| Kalpa (Grihya Sutras) | AGS, PGS, ApGS | c. 600-300 BCE | When to perform marriage, tonsure and initiation; ages; seasons | Oldenberg on wisdomlib |
| Jyotisha samhita | BS ch. 98-104 and Appendix 9 | 6th c. CE | Nakshatra classes and the acts that suit each; tithi groups and lords; karanas and Vishti; marriage conditions; Godhuli; gochara, the basis of chandra bala | Iyer on wisdomlib |
| Purana | NP 56 (the samhita section of its jyotisha chapters) | medieval; date uncertain | The most complete classical muhurta code readable online. It covers: tithi, vara, nakshatra, yoga and karana rules; the 30 muhurtas and weekday bans; tara and chandra bala; samskaras; marriage, with 21 major faults and an order of strength; house building; travel. | modern translation on wisdomlib (paraphrased) |
| Handbook | Sripati, *Jyotisa-ratnamala* | 11th c. | The Dictionary of Scientific Biography calls it the most influential Sanskrit work on muhurta. It came before MC. | biographies only |
| Handbook | Narayana, *Muhurta-martanda* | 1571 | A compact handbook of about 11 chapters | catalogue and a blog only |
| Handbook | Rama Daivajna, *Muhurta-chintamani*, with the *Piyushadhara* commentary | c. 1600 | The standard North Indian handbook. Its chapters (prakaranas) include nakshatra, sankranti, gochara, samskara, marriage, travel, vastu and house entry. | manuscript catalogues only; no free text |
| Handbook | *Kalaprakashika* | South India; English translation by N. P. Subramania Iyer, 1917 | South Indian variants | reprint listings only |
| Regional practice | Rahu kalam, Yamaganda, Gulika kalam (South); Choghadiya (Gujarat, Rajasthan); Panchaka; Kharmas and Holashtaka (North) | later | Almanac conventions | Wikipedia; no classical verse found for Rahu kalam |

What this means for the design:

1. **The Vedic rules are few and general.** They become a "Vedic core" filter: ayana, paksha, forenoon and nakshatra.
2. **The computable detail comes from BS and NP.** That is the default rule set.
3. **The handbooks (MC, MM, Kalaprakashika) wait for checking.** Most panchang makers follow them, but no reliable free text was available. Their extra tables (Sarvartha Siddhi, Amrita Siddhi, Anandadi yogas, dagdha tithis and so on) wait until they are checked against a printed Sanskrit edition (Phase 4). The lists already online disagree with each other.
4. **Regional practices are optional overlays** and are always labelled as regional.
5. **Every rule records its layer and citation.** A setting chooses between "Vedic core", "Classical" (the default) and "Classical + regional".

Access note: sacred-texts.com refused automated reads (HTTP 403), so I used wisdomlib's copies of the same translations.

---

## 2. What the texts say

### 2.1 The Vedic core

**The nakshatra of the act.**
- RV 10.85.13 and AV 14.1.13 put the wedding under the Phalgunis and the gift of cattle under Magha.
- TS 4.4.10 gives each nakshatra a presiding deity. That deity list later supplies the names of the muhurtas (Appendix A5).
- TB 1.5.2.7 calls Krittika to Vishakha the deva nakshatras and Anuradha to Apabharani the yama nakshatras. Kak reads the split as north and south of the equator. As quoted, the passage gives no rule that one group is for auspicious work, so the engine shows the group as information only.
- SB 2.1.2, on setting up the sacred fires, argues for Krittika, Rohini, Mrigashirsha, Punarvasu (for re-setting the fires), the Phalgunis, Hasta and Citra. It then concludes (2.1.2.18-19) that the sacrificer may simply take the sun as his nakshatra, so any sunrise will do.

**The gods' time and the fathers' time.**
- SB 2.1.3.1-3: spring, summer, the rains, the waxing fortnight, the day and the forenoon belong to the gods. Autumn, winter, the dewy season, the waning fortnight, the night and the afternoon belong to the fathers. When the sun moves north it is among the gods.
- SB 2.1.3.4: fires set up during the northward course give full life.
- SB 2.1.3.5-8: spring suits a Brahmin, summer a Kshatriya, the rains a Vaishya (the Black Yajurveda gives autumn for a Vaishya).
- SB 2.1.3.9: some teachers say any season will do.
- NP 56.11.125-133a carries the same scheme into the jyotisha texts: Uttarayana and the bright fortnight for auspicious rites, Dakshinayana and the dark fortnight for the rest.

**The muhurta as a unit.**
- SB 10.4.2.18-27: the 15 parts of the day are muhurtas; there are 30 in a day and night and 10,800 in a year. SB 12.3.2.5 repeats the count.
- TB 3.10 names the 15 muhurtas (samjnana ... bhuta).
- In the Rigveda (3.33.5, 3.53.8) the word still just means "a moment".
- NP 56.17.226b-227a: one muhurta is 1/15 of the day or of the night (2 nadikas). Muhurtas therefore change length with the seasons. They are not fixed 48-minute blocks.

### 2.2 The Grihya Sutras

| Rite | Rule | Source |
|---|---|---|
| Tonsure, initiation, beard-cutting, marriage | In the sun's northern course, in the waxing fortnight, under an auspicious nakshatra | AGS 1.4.1 |
| Marriage | Some teachers allow any time | AGS 1.4.2 |
| Marriage (taking the bride's hand) | Northern course, waxing moon, an auspicious day | PGS 1.4.5 |
| Marriage nakshatras | One of the three triads that begin with an Uttara nakshatra (U. Phalguni, U. Ashadha, U. Bhadrapada); or Svati, Mrigashiras, Rohini | PGS 1.4.6-7 |
| Marriage season | Any season except the two months of Shishira and the last month of summer | ApGS 1.2.12 |
| Marriage nakshatras | Any nakshatra declared pure. Marriage under the Phalgunis. A daughter given under Svati stays dear to her husband. | ApGS 1.2.13-14, 1.3.2-3 |
| Sending the wooers | Under Mrigashiras | ApGS 1.3.16 |
| Upanayana age | Brahmin in the 8th year (or 8th from conception), Kshatriya 11th, Vaishya 12th; at the latest 16th, 22nd, 24th | AGS 1.19.1-7 |
| Chudakarana | In the 1st year, or before the end of the 3rd | PGS 2.1.1-2 |
| Keshanta (first shave) | 16th year | PGS 2.1.3 |

Not yet checked:
- The Grihya day counts for namakarana and annaprashana (around AGS 1.15-16 and PGS 1.17-19).
- House building (around AGS 2.7-9).

Both are Phase 1 tasks.

### 2.3 Brihat Samhita (Varahamihira)

- **Nakshatra classes and their acts (98.6-11).** See Appendix A1. Iyer's translation lists Hasta among the movable nakshatras as well as the light ones. NP 56.14.178 has Punarvasu in that place, so the engine uses Punarvasu and flags the discrepancy.
- **Shaving (98.12-14).** Gives the good nakshatras. Shaving is barred:
  - on Tuesday, Saturday and Sunday;
  - on Rikta tithis and the 9th;
  - in Vishti;
  - at twilight or at night.

  Royal command, a wedding, release from prison and the start of a sacrifice are exceptions.
- **Purification and initiation (98.16).** Hasta, Revati, Svati, Anuradha, Pushya, Citra.
- **Ear-boring (98.17).** A benefic rising sign, or the Moon in Pushya, Rohini, Citra, Shravana or Revati.
- **General success and house entry (98.18).**
  - For general success: the 8th and 12th free, malefics in the 3rd, 6th or 11th, and Jupiter or Venus rising or in a kendra. Iyer's wording also frees the kendras; check this against the Sanskrit.
  - For building or entering a house: the rising sign is benefic for the person, or a fixed sign.
- **Tithis (99.1-3).**
  - Each tithi has a lord. The groups are Nanda 1-6-11, Bhadra 2-7-12, Jaya 3-8-13, Rikta 4-9-14 and Purna 5-10-15. The new moon belongs to the Pitrs.
  - Each act should match the deity of its tithi, nakshatra, karana or muhurta.
- **Karanas (99.4-8).** Their lords and uses are in Appendix A3. Vishti allows no auspicious work (99.7).
- **Marriage (the chapter 100 page; a summary on wisdomlib, to check against the Sanskrit).**
  - Nakshatras: 11 of them (Rohini, the three Uttaras, Revati, Mrigashira, Mula, Anuradha, Magha, Hasta, Svati).
  - Lagna: Gemini, Virgo or Libra.
  - Planets: benefics outside the 7th, 8th and 12th; the Moon in the 2nd, 3rd or 11th; Venus not in the 6th; Mars not in the 8th.
  - Panchanga: no Vyatipata or Vaidhriti, no Vishti, no Rikta.
- **Godhuli (103.13).** The evening "cow-dust" lagna is the best hour for marriage; the angas then need not be checked.
- **Gochara (104.4).** The benefic houses from the natal Moon are in Appendix A7. This is the classical basis for chandra bala (the Moon's row) and for Guru and Surya bala.
- **Work by weekday (104.61-63).** These give secondary preferences (Appendix A6).

### 2.4 Narada Purana, chapter 56 (jyotisha: the muhurta code)

- **56.11:** the lunar measure governs marriage, tithis and house building. Uttarayana and the bright (daiva) fortnight are for auspicious rites.
- **56.12, tithis:**
  - The good, middling and bad order of the tithis reverses between the fortnights.
  - The "holes" of the fortnight (4, 6, 8, 9, 12, 14) have spans that must be avoided.
  - Odd tithis are favoured, except the 9th and the new moon.
  - A lost tithi (kshaya) and an extra tithi (adhika) are both inauspicious (153b-154a).
- **56.13, weekdays:**
  - Their natures: Sunday fixed, Monday moving, Tuesday cruel, Wednesday mixed, Thursday light, Friday soft, Saturday sharp.
  - Monday, Wednesday, Thursday and Friday suit all acts (161).
  - Kulika, Upakulika and Varavela are half-prahara spans set per weekday (163b-165). No work may be done in Varavela.
  - The planetary hour lords.
- **56.14, nakshatras:**
  - The same classes as BS, with Punarvasu as movable.
  - Downward-, sideways- and upward-looking groups, each with its acts (Appendix A1).
  - Pushya suits everything except marriage (200b-201a).
  - Pushkara yogas: see 2.6.
- **56.15, yogas:**
  - Vyatipata and Vaidhriti are bad throughout, and so is the first half of Parigha.
  - Avoid the first 3 nadikas of Vishkambha and Vajra, 5 of Shula, 6 of Ganda and Atiganda, and 9 of Vyaghata.
- **56.16, karanas:** the movable karanas are good, except Vishti; the fixed ones are middling.
- **56.17, muhurtas:**
  - The lords of the day and night muhurtas, and the muhurtas barred on each weekday (Appendix A5).
  - A rite tied to a nakshatra may be done in the muhurta of that nakshatra's deity (229).
- **56.21, Moon and tara:**
  - The birth tara and the 3rd, 5th and 7th taras do not help. Each has a gift as its remedy (285-287a).
  - The Moon's favour depends on the fortnight (283-284).
  - The Moon has 12 states (avasthas).
- **56.26-32, samskaras:** see Appendix A11.
- **56.34, marriage:**
  - Months; the rule about the Sun's entry into Ardra and the next 10 nakshatras.
  - Jupiter and Venus: not while setting, nor in their "infancy" or "old age"; and not with Jupiter in Leo.
  - Not during Vishnu's sleep (chaturmasya), and not near eclipses.
  - The tithi and yoga bans, and the list of nakshatras.
  - An order of strength (429-432).
  - 21 major faults (434b-478a; Appendix A10), plus minor faults and their cancellations (478b-489).
  - Abhijit and Godhuli (512-514); matching the couple (496-510); the bride's entry into her new home (521-523).
- **56.35:** installing a deity. **56.36:** building and entering a house. **56.37:** travel.

### 2.5 The later and regional layer

- **Rahu kalam.** The day from sunrise to sunset is split into 8 parts and each weekday gets one part (Monday 2, Saturday 3, Friday 4, Wednesday 5, Thursday 6, Tuesday 7, Sunday 8). The first part is never Rahu kalam. Wikipedia cites only modern sources and I found no classical verse. NP's Varavela (56.13) is the closest classical counterpart. Its weekday table matches only partly: Sunday, Monday and Tuesday agree.
- **Yamaganda and Gulika kalam.** They use the same 8-part scheme and come from South Indian almanacs. NP 56.13 gives a Kulika (Gulika) table that does not match the modern one; to check.
- **Choghadiya.** The day and the night are each split into 8 parts, named Udveg, Char (Chal), Labh, Amrit, Kaal, Shubh and Rog. Amrit, Shubh and Labh are the best, and Char is good. It is mainly used in Gujarat and Rajasthan.
- **Panchaka.** It runs while the Moon goes from the second half of Dhanishtha through Revati. During it, avoid travelling south, roofing, gathering wood, making a cot, and cremation without the remedy. Secondary sources attribute the rule to MC; to check.
- **Kharmas (Sun in Sagittarius or Pisces), Holashtaka, Pitru paksha.** North Indian customs; optional.

### 2.6 Where the sources disagree (the engine keeps the variants)

| Topic | Variants | Default |
|---|---|---|
| Marriage nakshatras | PGS 1.4.6-7; ApGS 1.3.2-3; BS 100 (11); NP 56.34.426 (10, without Rohini) | BS 100, since it includes everything in NP and agrees with PGS on Rohini. The UI shows which source admits each nakshatra. |
| Marriage months | NP 56.34.416: Magha, Phalguna, Vaishakha and Jyeshtha good; Kartika and Margashirsha middling. ApGS 1.2.12: any season except Shishira's two months and the last month of summer. The BS 100 page says Chaitra or Pausha, which is probably garbled; check. | NP |
| Movable nakshatras | BS (Iyer) lists Hasta; NP lists Punarvasu | Punarvasu |
| Weekday-barred muhurtas (durmuhurta) | NP 56.17.227b-228 names them by deity. The editor's footnote to NP 56.34.469 gives a different numbered list. Almanacs differ again. | NP 56.17 |
| Muhurta length | NP 56.17: 1/15 of day or night. Iyer's Appendix 9: a fixed 48 minutes. | NP (follows the seasons, as panchangs do) |
| Visha ghati values | NP 56.34.464b-468, against later lists (Mrigashira 13 vs 14, Hasta 20 vs 21) | NP |
| Pushkara yogas | The NP 56.14.198b-200a translation: an odd or even quarter of P. Bhadrapada on a Sunday, Saturday or Tuesday; harmful, remedied by a gift of cows. Later practice: a Bhadra tithi, plus Sunday, Saturday or Tuesday, plus a nakshatra that spans two or three signs. This is probably the same verse read two ways. | Information only until the Sanskrit is checked |
| Rahu kalam and Gulika | The modern table against NP's Varavela and Kulika | The modern table, as a regional setting, off by default |
| Latta | NP 56.34.484b-485a; the text itself says Saurashtra and the Salva country do not recognise it (486b) | On; off in the West profile |
| Dagdha tithis | Avoided only in Madhyadesha (NP 56.34.488) | North profile only |
| Godhuli | BS 103.13: the best hour for anyone. NP 56.34.512-513a: important in Bengal, Assam and Kalinga. | On |

The default is the oldest source that gives a rule we can compute, and the UI shows why it was chosen. The Narada Purana's own regional exceptions (486b, 488, 512-513a) show that the classical texts expected regional variation, so the profile setting has a classical basis.

---

## 3. From rules to computation

### 3.1 What the engine must compute

| Quantity | Definition | Notes |
|---|---|---|
| Day frame | Sunrise, sunset, next sunrise at the event place | The vara changes at sunrise; also day length and night length. Uses the polar fallback. |
| Tithi | (Moon − Sun) / 12°, with start and end | Independent of the ayanamsha |
| Karana | (Moon − Sun) / 6° | Independent of the ayanamsha |
| Nakshatra and pada | Moon / 13°20′ and / 3°20′ | Depends on the ayanamsha |
| Yoga | (Moon + Sun) / 13°20′ | Depends on twice the ayanamsha |
| Moon sign, Sun sign, Sun's nakshatra | Boundary crossings | Sankranti; the Sun's entry into Ardra |
| Lunar month | Amanta: from new moon to new moon, named from the Sun's sign at the new moon. Adhika when no sankranti falls inside it. Purnimanta optional. | Month rules, chaturmasya |
| Paksha, ayana, ritu | From the tithi and the Sun's sign | Vedic core |
| Kshaya and adhika tithi | A tithi that contains no sunrise, or two | NP 56.12.153b-154a |
| 30 muhurtas | Day length / 15 and night length / 15 | Abhijit is the 8th day muhurta (NP 56.34.513b-514) |
| Lagna and navamsha | Boundary times of the sidereal rising sign and of each navamsha | Lagna rules, Godhuli, gandanta |
| Planet states | Signs and nakshatras; whether Jupiter and Venus are set or visible, with their infancy and old age; Jupiter in Leo; eclipses and the eclipse nakshatra; latta targets | Swiss Ephemeris |
| Personal | Each participant's birth nakshatra and Moon sign; tara; chandra bala; Guru and Surya bala; the 8th sign from the natal lagna and from the natal Moon; special nakshatras counted from birth | Optional; up to 2 participants |

The ayanamsha has a large effect. On 4 December 2026, Lahiri is 24.233° and Raman (the site's default) is 22.787°, a difference of 1.446°. That moves every nakshatra boundary by about 2.6 hours and every yoga boundary by about 4.9 hours. It can even move the adhika month: Lahiri gives Adhika Shravana in 2023 and Adhika Jyeshtha in 2026 (as printed almanacs do), while Raman gives Adhika Bhadrapada in 2023 and Adhika Ashadha in 2026. Decision 1 (settled): follow the site's setting, and show the ayanamsha used.

### 3.2 What exists, and what to build

| Need | Existing code | Action |
|---|---|---|
| Sunrise and sunset, polar fallback | `src/lib/sunrise.ts` (`sunRiseSet`, `usesPolarFallback`, `POLAR_NOTE`) | Reuse |
| Angas at an instant | `src/lib/panchang.ts` `calculatePanchang` | Reuse the names and indices. Add a start-and-end finder (new `timeline.ts`). |
| Vara | `getTodayPanchangAction` takes the weekday from midnight, estimated from the longitude | Replace with a sunrise-based vara in the event place's time zone. This also fixes the Panchang tab between midnight and sunrise. |
| Tara counting | `clock_engine.ts` (`TARA_NAMES`, `(nak − baseNak + 27) % 9`) | Move into a shared helper and reuse |
| Latta | The kick table in `vedhaLatta.ts` (+11, +2, +5, +7, −21, −6, −4, −8), which is exactly NP 56.34.484b-485a counted inclusively | Move the table out of the file and reuse it for the latta fault |
| Gochara vedha | `vedhaLatta.ts` `calculateVedha` | Optional refinement of chandra and Guru bala |
| Special nakshatras from birth | `sbc_engine.ts` (Karma 10th, Vainasika 23rd and others, on a 28-nakshatra count) | Reuse the idea. The muhurta rules count 27 (NP 56.30.358-359a). |
| When a planet enters a sign | `transit_finder.ts` `findNextTransit` | Reuse for sankranti, Jupiter entering Leo and the Sun entering Ardra |
| Personal hourly score | `generateAuspiciousTimeSeries` (`astrology.ts`), `summarizeAuspiciousTime` (`astroExtras.ts`) | Becomes the personal ranking layer |
| Ayanamsha | `setAyanamshaMode`; the site default is Raman | Decision 1 |
| Event place and time zone | The existing place search and luxon handling | Reuse |
| i18n | `src/lib/i18n/{en,hi,translations}.ts` | Add the tab and UI keys |
| Learn pages | `src/lib/learnPages.ts` | Add `muhurta` |
| Tests | None (no test runner in `package.json`) | Done in Phase 0 with Node's built-in runner (`npm test`), so nothing new is installed into the shared `node_modules` where `sweph` lives |

### 3.3 Engine layout

New folder `src/lib/muhurta/`:

- `timeline.ts`:
  - `angaTimeline(startJd, endJd, ayanamsha)`: segments for tithi, karana, nakshatra (with pada), yoga, Moon sign, Sun sign and the Sun's nakshatra. A general crossing finder samples at a safe step (at most 2 hours for the Moon's angas, 12 hours for the Sun) and narrows each crossing by bisection to within 5 seconds.
  - `dayFrames(range, place)`: sunrise, sunset and next sunrise for each Vedic day, with the vara set at sunrise.
- `calendar.ts`: new and full moons, amanta and purnimanta month names, adhika masa, paksha, ayana, ritu, chaturmasya (Ashadha shukla 11 to Kartika shukla 11), kshaya and adhika tithis.
- `muhurtas.ts`:
  - The 30 muhurtas of each day, Abhijit, the weekday-barred muhurta variants, and BS Appendix 9's night rejections.
  - NP's Kulika, Upakulika and Varavela (flagged as unchecked).
  - The regional kalams and Choghadiya (Phase 4).
- `lagna.ts`: rising-sign and navamsha boundaries, lagna gandanta, house occupancy from the lagna, kartari, and the lords of the lagna's six vargas (shadvarga).
- `planets.ts`: positions; whether Jupiter and Venus are set, with their infancy and old age; Jupiter in Leo; eclipses; latta targets.
- `personal.ts`: tara, chandra bala, Guru and Surya bala, the checks for the 8th from the natal lagna and Moon, and special nakshatras.
- `rules/`: `sources.ts` (the bibliography), `core.ts` (panchanga purity), `events/<event>.ts`, `regional.ts`.
- `engine.ts`: builds the intervals, evaluates the rules, merges windows, grades them and writes the explanations.
- `types.ts`.

How the engine works:
1. Collect every boundary in the range: angas, lagna, navamsha (only when the event needs it), muhurtas, fault windows, sunrise and sunset. Sort them.
2. Inside each gap between boundaries nothing changes, so evaluate the rule set once per gap. That is about 60-100 gaps a day; a year is about 30,000 gaps × about 80 rules, which takes milliseconds.
3. Merge neighbouring gaps that get the same verdict.
4. Drop windows shorter than a minimum (default 12 minutes). Abhijit and Godhuli are exempt.

Server actions: `findMuhurtaAction(input)` and `getMuhurtaDayAction(date, place)`. The MCP tool and the REST API call the same engine.

### 3.4 Rule data model

```ts
type Layer = 'vedic' | 'grihya' | 'samhita' | 'purana' | 'handbook' | 'regional';
type Effect = 'reject' | 'avoid' | 'prefer' | 'require' | 'cancel';

interface Citation {
  work: 'RV' | 'AV' | 'TS' | 'TB' | 'SB' | 'AGS' | 'PGS' | 'ApGS' | 'BS' | 'NP' | 'MC' | 'MM' | 'KP' | 'modern';
  ref: string;             // 'NP 56.34.426'
  url?: string;
  checked: boolean;        // false until verified against the stated edition
}

interface MuhurtaRule {
  id: string;                          // 'karana.vishti'
  layer: Layer;
  events: EventId[] | 'all';
  when: Predicate;                     // declarative: { karana: ['Vishti'] }, { tithiGroup: ['Rikta'] }, { lagnaHouseOccupied: { house: 8, by: ['Mars'] } } ...
  effect: Effect;
  weight?: number;                     // for 'prefer' and 'avoid'
  cancels?: string[];                  // for 'cancel' rules (apavada)
  region?: ('north' | 'south' | 'west' | 'east')[];   // undefined = everywhere
  variantOf?: string;                  // ties together the alternatives in section 2.6
  sources: Citation[];
  text: { en: string; hi?: string };   // neutral wording, no fear language
}
```

Examples:
- **`karana.vishti`:** reject for all auspicious events. Sources: BS 99.7 and NP 56.16.220b-221a.
- **`marriage.nakshatra`:** require. The default variant is the 11 nakshatras of BS 100; alternatives are PGS 1.4.6-7 and NP 56.34.426.
- **`marriage.mars8`:** reject. Sources: BS 100 and NP 56.34 (fault v).
- **`travel.abhijit`:** cancels the panchanga faults unless the direction is south. Source: NP 56.37.650b-651.
- **`marriage.godhuli`:** cancels the anga checks. Source: BS 103.13.

### 3.5 Grading

1. **The gate.** A rule the texts mark as "reject" or "avoid" for the event is a hard rule. A window that fails any hard rule that has not been cancelled is **Varjya** (rejected). It is shown greyed out, with its reasons.
2. **Cancellations are explicit rules.** For example: Abhijit for travel (NP 56.37.650b-651), Godhuli for marriage (BS 103.13), a benefic in a kendra cancelling the minor faults (NP 56.34.481), and the regional exemptions (NP 56.34.486b, 488).
3. **Strength of a clean window.** Positive factors are weighted in NP 56.34.429-432's ascending order: tithi 1 < vara 2 < nakshatra 3 < yoga 4 < karana 5 < muhurta 6 < lagna 7 < hora (D2) 8 < drekkana (D3) 9 < navamsha (D9) 10 < dvadashamsha (D12) 11 < trimshamsha (D30) 12. For the lagna, NP 56.34.444b calls for six-varga (shadvarga) strength, so the lagna's six vargas count by whether their lords are benefic. The weights can be edited in settings, like the Tara Nirnay weight panels.
4. **Personal factors** for each participant:
   - A bad tara (NP 56.21) makes a window "acceptable with remedy" rather than rejected, because the text gives the remedy. In strict mode it rejects the window instead.
   - The Moon in the 8th from the natal Moon (chandrashtama) rejects the window for major events.
   - Weak Jupiter or Sun for a couple brings a recommended worship (NP 56.34.427), not a rejection.
5. **Grades:**
   - **Uttama:** clean and strong.
   - **Madhyama:** clean.
   - **Madhyama with remedy.**
   - **Varjya:** rejected.

   The strength score is shown uncapped, like the rest of the site, beside the Tara Nirnay personal multiplier.
6. **Ranking.** Sort by grade, then classical strength, then (if switched on) the Tara Nirnay personal score. The site already weights the four taras that NP 56.21 calls unhelpful (Janma, Vipat, Pratyari, Vadha) at 1 or less (`[1, 1.8, 0.8, 1.4, 0.6, 1.6, 0.1, 1.8, 2.2]`), so the two layers agree in direction.

### 3.6 Performance

- The engine runs on the server, because `sweph` is native.
- Day frames and timelines are cached per place (rounded to 0.01°), date and ayanamsha in a small module-level cache. Fluid Compute reuses instances, so the cache survives between requests.
- Range limits: 366 days in the UI and 180 days through MCP.
- Target: a 90-day query in under 1.5 seconds from a cold start.

---

## 4. Event catalogue (first version)

The core rules apply to every auspicious event:
- Avoid Vishti, Vyatipata and Vaidhriti, and the bad portions of the other yogas.
- Avoid Rikta tithis and the new moon, kshaya and adhika tithis, the weekday-barred muhurtas, and night muhurtas 1, 2, 6 and 7.
- Prefer Uttarayana, the bright fortnight, the forenoon, and Monday, Wednesday, Thursday or Friday.

Each event adds its own rules:

| Event | Classical basis | Added hard rules | Preferences | Personal |
|---|---|---|---|---|
| General auspicious work (default) | SB 2.1.3; AGS 1.4.1; BS 98-99; NP 56.12-17 | Core only | A nakshatra class that suits the act (BS 98.6-11) | Tara, chandra bala |
| Marriage | RV 10.85.13; AGS 1.4.1-2; PGS 1.4.5-7; ApGS 1.2.12-14, 1.3.2-3; BS 100, 103; NP 56.34 | The marriage nakshatras; the months; the Sun-in-Ardra rule; Jupiter and Venus set, infant or old; Jupiter in Leo; chaturmasya; eclipse windows; the 8th tithi; Tuesday and Saturday; sankranti ±16 nadikas; the 21 faults (A10) | Lagna in Gemini, Virgo or Libra; the Moon in the 2nd, 3rd or 11th; Godhuli; Abhijit | Both partners: tara, chandra bala, the 8th from the natal lagna or Moon; Guru and Surya bala |
| Upanayana | AGS 1.4.1, 1.19; BS 98.16; NP 56.30 | Age; the five months from Magha; non-study days (1, 8, 14, 15, sankranti), the 6th and Vishti; the barred nakshatras counted from birth (10th, 16th, 18th, 23rd, 25th) | The NP 56.30.356-357 nakshatras; Thursday, Friday or Wednesday; the first third of the day | Tara, chandra bala |
| Chudakarana (mundan) | PGS 2.1.1-2; BS 98.12-14; NP 56.28 | Year; not full moon, new moon or Rikta; not Tuesday, Saturday or Sunday; not at twilight or night; Jupiter and Venus visible | The NP 56.28.337 nakshatras | Moon not in the 8th from the birth sign; the birth nakshatra is allowed (NP 56.28.338) |
| Namakarana | NP 56.26 | After the birth impurity ends (family custom) | If delayed: Uttarayana; a movable, fixed, soft or light nakshatra; the 8th house clear | Tara |
| Annaprashana | NP 56.27 | Boys in the 6th or 8th month, girls in the 5th or 7th; not Rikta, kshaya, Nanda, the 8th or the 12th | A movable, fixed, soft or light nakshatra; the forenoon; the 8th and 10th empty | Tara |
| Karnavedha (ear piercing) | BS 98.17; NP 56.14.179b-180a | Core | The Moon in Pushya, Rohini, Citra, Shravana or Revati; benefics in the 3rd and 11th | Tara |
| Vidyarambha (start of learning) | BS 98.9; BS 104.62; NP 56.28.338 | Core | Light nakshatras; Wednesday or Thursday | The birth nakshatra is allowed |
| Griha-arambha (house foundation) | NP 56.36.558b-578; BS 98.18; BS 99.6-8 | Months (Margashirsha, Phalguna, Vaishakha, Magha, Shravana, Kartika); not Sunday or Tuesday; not the new moon or Rikta; the 8th house empty | Downward-looking nakshatras for digging (NP 56.14.171-172); Taitila or Gara karana | Not the 3rd, 5th or 7th tara from the owner |
| Griha-pravesha (house entry) | BS 98.18; NP 56.36.619; MC house-entry chapter (Phase 4) | Enter only a finished house, with the rites; core | A fixed rising sign, or one benefic for the owner | Tara, chandra bala |
| Yatra (travel) | NP 56.37; BS 98.11; NP 56.14.173-174 | Bad tithis (6, 8, 12, the Riktas, full moon, shukla 1); the direction barred for the weekday; the direction barred for the nakshatra; Venus facing the direction of travel | The travel nakshatras (NP 56.37.623) and the all-direction ones (625b); sideways-looking nakshatras; Abhijit (except going south) | Tara, chandra bala |
| Vehicle purchase | BS 98.9; NP 56.14.173-174; BS 104.62 | Core | Light or sideways-looking nakshatras; Friday | Tara |
| Business start, sales, contracts | BS 98.9; BS 99.7 (Vanija); BS 104.62 | Core | Light nakshatras; Wednesday | Tara, chandra bala |
| Starting medical treatment | BS 98.9; BS 99 (Shakuni); BS 104.61; NP 56.14.189 | Core | Light nakshatras; Sunday or Friday | Tara |

Later additions: installing a deity (NP 56.35), the bride's entry into her new home (NP 56.34.521-523), sowing and ploughing (BS 98.6, BS 99, NP 56.14.183-188), samavartana (NP 56.32), and setting up the sacred fires (SB 2.1.2-3) as a "Vedic rites" showcase. The texts also list nakshatras and karanas for hostile acts (BS 98.7-8, 99.7). The tab will not offer those.

---

## 5. The tab

- **Placement.** A new "Muhurta" tab right after Panchang, with a calendar-check icon from lucide.
- **Inputs:**
  - The event, from a grouped menu: Samskaras, Marriage, Home, Travel, Work and business, Health.
  - The date range (default: the next 90 days).
  - The event place. It defaults to the chart's place, and the place search is reused.
  - Participants. "This chart" is the default; a second saved chart can be added for marriage.
  - For travel only, the direction.
- **Results:**
  1. **The best windows.** Each card shows the grade and the time in the event place's local time. It also shows the five angas, the lagna and muhurta, and each participant's tara and chandra bala. The top reasons and cautions come next, each with its short citation (such as "BS 98.6") and a layer badge (Vedic, Sutra, Samhita, Purana, Handbook, Regional). "Why?" expands to every rule.
  2. **A calendar heat map.** Each day is coloured by its best grade, and rejected days show their main reason.
  3. **A day timeline** from sunrise to the next sunrise. It shows the 30 muhurtas (with Abhijit), the lagna bands, the anga changes and the fault bars. The Tara Nirnay personal curve can be overlaid, and the regional kalams switched on.
  4. **A sources drawer.** It lists the texts with links and explains the layers.
- **Settings:**
  - Tradition: Vedic core, Classical (default), or Classical + a regional profile (North, South, West, East).
  - Month system: amanta, purnimanta or solar.
  - Strictness: strict uses all 21 marriage faults and treats a bad tara as rejected; practical uses the major faults only.
  - Ayanamsha.
  - Personal ranking on or off.
  - The weight ladder.
- **Panchang tab upgrade (Phase 0).** End times for every anga, a muhurta strip with Abhijit and the barred muhurtas, and the correct vara before sunrise.
- **Sharing.** A chart-link parameter, like `?cq=`, carries the event, the range and the settings. A window can be downloaded as an ICS calendar file. Print support.
- **Wording.** The texts speak of death and widowhood. The UI says "classically treated as a serious fault" and gives the citation.
- **i18n.** English and Hindi keys from the start.

## 6. AI and MCP

- **`find_muhurta`:**
  - Inputs: `event`, `from`, `to` (at most 180 days), `eventPlace` or `eventLat`/`eventLon`, up to 2 `participants` (each with date, time, place and a role), `tradition`, `strict`, `direction` (for travel) and `count`.
  - Outputs: the windows (start and end, grade, score, angas, lagna, muhurta, the personal factors for each participant, reasons with rule ids, citations and layers, cautions), the rejected days with their main reasons, the ayanamsha, notes (the polar fallback, for example), a link to the method resource and a chart link.
  - It has its own output schema and returns `structuredContent`, like the other tools.
- **`get_panchang`** gains anga end times and the 30 muhurtas. This is an addition only, so existing clients keep working.
- **Prompt `muhurta_for_event`** and **resource `taranirnay://method/muhurta`.** The resource lists the source layers and the active rules. It is generated from the rule table, so the documentation cannot drift from the code.
- **Server instructions** gain one line on the difference between the tools: `find_muhurta` chooses a moment to begin something, `get_tara_nirnay` and `get_timing_of_events` predict when life events happen, and `find_auspicious_time` stays as the personal hourly score.
- **Also update:** REST `/api/v1/muhurta`, OpenAPI, `llms.txt`, the `/ai` page, the Claude Skill, the report pages for AIs that can only browse, and `server.json` (1.4.0, then republish to the MCP Registry).

## 7. Phases

| Phase | Deliverables | Done when |
|---|---|---|
| 0. Foundation and Panchang upgrade | vitest; `timeline.ts`, `calendar.ts`, `muhurtas.ts`; the vara set at sunrise; Panchang end times and the muhurta strip | For 3 places over 12 months, end times match the Rashtriya Panchang (Lahiri) within 2 minutes. Segments are contiguous with no gaps. Tests pass. |
| 1. First version of the Muhurta tab | The rule table (A1-A9 and A11); the core rules; the 14 events at panchanga level (with sankranti, visha ghati and barred muhurtas); tara and chandra bala for 1-2 people; ranking by Tara Nirnay; the list, the day timeline, the sources drawer; English and Hindi | Every reason cites a source. 30 hand-checked fixtures pass. A 90-day query on the deployed site takes under 1.5 seconds. |
| 2. Lagna, planets, all the marriage faults | `lagna.ts` and `planets.ts`; the house rules; shadvarga; gandanta; Godhuli and Abhijit as lagnas; the visibility of Jupiter and Venus; Jupiter in Leo; eclipses; latta; the A10 rows marked Phase 2; the 8th from each partner's chart; the heat map; ICS; chart links | 2027 marriage dates are compared with 2 published panchangs for 3 cities. Agreement is measured, and each disagreement is traced to a named rule or variant. |
| 3. AI, learn page, SEO | `find_muhurta`; the `get_panchang` addition; the prompt and resource; REST and OpenAPI; documentation; registry 1.4.0; `/learn/muhurta`; optionally a standalone `/muhurta` page that needs no chart | A run like `mcp_test.mjs` passes, with each tool's output checked against its schema |
| 4. Handbook and regional layer | Checked against printed MC (with the *Piyushadhara*) and *Kalaprakashika*: Sarvartha and Amrita Siddhi, Ravi yoga, Dvi- and Tripushkara, the Anandadi yogas, dagdha tithis, Panchaka, ekargala, the vedha diagrams, pata, mahapata, the Kulika table. Plus the regional overlays: Rahu kalam, Yamaganda and Gulika (South); Choghadiya (West); Kharmas and Holashtaka (North). | Every table entry carries its edition and verse. Regional rules are off by default and labelled. |

## 8. Validation

1. **Astronomy.** Check the tithi, nakshatra, yoga and karana end times against the Rashtriya Panchang and the Indian Astronomical Ephemeris (Positional Astronomy Centre, Kolkata), which use the Lahiri (Chitrapaksha) ayanamsha. The tolerance is 2 minutes; most should agree within 1. The sunrise convention (disc centre or upper limb, refraction) is a setting, so it can match the reference. The current code uses the disc centre.
2. **Automated tests.**
   - Segments are ordered, contiguous and cover the whole range.
   - Every tithi contains exactly one end.
   - Each kshaya or adhika tithi is detected against a hand-computed case.
   - The adhika masa years match the published calendar.
3. **Rule fixtures.** Each rule id has at least one date where it fires and one where it does not.
4. **Comparison with published muhurta lists.** For three cities (one each in the North, South and West), compare published marriage and house-entry dates under the matching profile. Report agreement, and explain every disagreement by a rule or variant. Disagreement is not automatically a bug, because almanacs differ from each other.
5. **Review by an expert.** A jyotishi reviews the rule tables. The Phase 4 tables are checked against a printed Sanskrit edition before they are enabled.
6. **Edge cases:**
   - Polar latitudes (the fallback note).
   - Daylight-saving changes and the date line.
   - A sankranti near sunrise, and the Moon in gandanta at sunrise.
   - Eclipse days.
   - Switching the ayanamsha.

## 9. Risks and guardrails

- **Claiming too much authority.** Every rule shows its layer and whether it has been checked. Nothing later than the Vedic texts is called "Vedic".
- **Disagreeing with the user's local panchang.** Show the ayanamsha and month system in use, and offer the regional profiles.
- **Copyright.** The Narada Purana translation and the modern MC translations are copyrighted, so we paraphrase and cite them only. The 19th-century translations (Oldenberg, Eggeling, Iyer) are public domain; we link to them.
- **Fear.** Use neutral wording. A bad tara shows the classical remedy, not a warning.
- **Cost.** The cache and the range limits protect Vercel usage. The MCP rate limit (60 requests a minute) still applies.

## 10. Decisions for you

1. **Ayanamsha for this tab.** Settled: the site's setting (B.V. Raman today), shown on screen. Expect differences from Lahiri almanacs of about 2.6 hours on nakshatra boundaries, about 4.9 hours on yogas, and sometimes a different adhika month.
2. **Lunar month names.** Amanta or purnimanta (or solar months, common in the South). Recommended: the region profile decides; the default is amanta, and both names are shown. Only the month-based rules are affected.
3. **Ranking by Tara Nirnay.** Recommended: on. Classical purity filters first, then your personal multiplier orders the clean windows.
4. **Scope of the first version.** Recommended: all 14 events, since they share one engine and only the rule lists differ.
5. **Matching the couple** (the eight kutas, NP 56.34.496-510). Recommended: a separate "Milan" feature later, not part of the first Muhurta version.

## 11. Sources

Primary texts read (online editions):
- Brihat Samhita, tr. N. Chidambaram Iyer (1884). Contents: https://www.wisdomlib.org/hinduism/book/brihat-samhita
  - Chapter 98, nakshatra karmaguna: https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229361.html
  - Chapter 99, tithi karmaguna (with the karanas): https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229362.html
  - Appendix 9, the 30 muhurtas: https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229363.html
  - Chapter 100: https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229364.html
  - Chapter 103, vivaha patala: https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229367.html
  - Chapter 104, graha gochara: https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229368.html
- Narada Purana (English, on wisdomlib). Contents: https://www.wisdomlib.org/hinduism/book/narada-purana-english
  - Sections 56.11-56.17: doc1597811 to doc1597817
  - 56.21: doc1597821
  - 56.26-56.37: doc1597826 to doc1597837 (all at https://www.wisdomlib.org/hinduism/book/narada-purana-english/d/docNNNNNNN.html)
- Grihya Sutras, tr. Oldenberg (SBE 29, 30):
  - Asvalayana 1.4: https://www.wisdomlib.org/hinduism/book/asvalayana-grihya-sutra/d/doc116558.html
  - Asvalayana 1.19: https://www.wisdomlib.org/hinduism/book/asvalayana-grihya-sutra/d/doc116573.html
  - Asvalayana 2.4: https://www.wisdomlib.org/hinduism/book/asvalayana-grihya-sutra/d/doc116582.html
  - Paraskara 1.4: https://www.wisdomlib.org/hinduism/book/paraskara-grihya-sutra/d/doc116616.html
  - Paraskara 2.1: https://www.wisdomlib.org/hinduism/book/paraskara-grihya-sutra/d/doc116632.html
  - Apastamba 1.2: https://www.wisdomlib.org/hinduism/book/apastamba-grihya-sutra/d/doc116792.html
  - Apastamba 1.3: https://www.wisdomlib.org/hinduism/book/apastamba-grihya-sutra/d/doc116793.html
- Shatapatha Brahmana, tr. Eggeling. Contents: https://www.wisdomlib.org/hinduism/book/satapatha-brahmana-english
  - 2.1.2: https://www.wisdomlib.org/hinduism/book/satapatha-brahmana-english/d/doc63151.html
  - 2.1.3: https://www.wisdomlib.org/hinduism/book/satapatha-brahmana-english/d/doc63152.html
  - 10.4.2: https://www.wisdomlib.org/hinduism/book/satapatha-brahmana-english/d/doc63396.html
  - 12.3.2: https://www.wisdomlib.org/hinduism/book/satapatha-brahmana-english/d/doc63468.html
- Rigveda 10.85: https://sacred-texts.com/hin/rigveda/rv10085.htm (read via search results only)

Secondary:
- S. Kak, "Babylonian and Indian Astronomy: Early Connections" (TB 1.5.2.7; TS 4.4.10): https://ar5iv.labs.arxiv.org/html/physics/0301078
- Wikipedia, Muhurta: https://en.wikipedia.org/wiki/Muhurta
- Wikipedia, Rahukala: https://en.wikipedia.org/wiki/R%C4%81huk%C4%81la
- Wikipedia, Choghadiya: https://en.wikipedia.org/wiki/Choghadiya
- Sripati (Biographical Encyclopedia of Astronomers): https://mathshistory.st-andrews.ac.uk/BEA/sripati_bea.pdf
- Muhurta Chintamani manuscripts: https://openn.library.upenn.edu/Data/0002/html/mscoll390_item1870.html and https://digitalcollections.ifpindia.org/s/manuscripts/item/378239
- Muhurta Martanda manuscript: https://openn.library.upenn.edu/Data/0002/html/mscoll390_item1819.html
- Kalaprakashika (Subramania Iyer translation, reprint): https://www.exoticindiaart.com/book/details/NAJ909/
- Nakshatra thyajyam (visha ghati) as computed by a modern panchang: https://www.drikpanchang.com/tutorials/panchang-utilities/nakshatra-thyajyam.html

To get for Phase 4: a printed *Muhurta-chintamani* with the *Piyushadhara* (Sanskrit with Hindi, Chowkhamba or a similar press) and the *Kalaprakashika* translation.

---

## Appendix A: seed tables (checked against the sources above)

### A1. Nakshatras

Sources for the columns:
- Class: BS 98.6-11 and NP 56.14.177-179.
- Facing: NP 56.14.171-176.
- Group: TB 1.5.2.7.
- Visha ghati: NP 56.34.464b-468.

The visha ghati is a 4-ghatika span that starts at the listed ghatika of the nakshatra. The text does not say how to scale it when a nakshatra is not exactly 60 ghatikas long. The modern convention scales both the start and the length by the real length of the nakshatra; we use that convention and flag it.

| # | Nakshatra | Deity (later texts) | Class | Facing | Group | Visha ghati |
|---|---|---|---|---|---|---|
| 1 | Ashvini | Ashvins | light (laghu) | sideways | yama | 50 |
| 2 | Bharani | Yama | fierce (ugra) | down | yama | 24 |
| 3 | Krittika | Agni | mixed | down | deva | 30 |
| 4 | Rohini | Prajapati | fixed (dhruva) | up | deva | 40 |
| 5 | Mrigashira | Soma | soft (mridu) | sideways | deva | 13 |
| 6 | Ardra | Rudra | sharp (tikshna) | up | deva | 21 |
| 7 | Punarvasu | Aditi | movable (chara) | sideways | deva | 30 |
| 8 | Pushya | Brihaspati | light | up | deva | 20 |
| 9 | Ashlesha | Sarpas | sharp | down | deva | 32 |
| 10 | Magha | Pitaras | fierce | down | deva | 30 |
| 11 | P. Phalguni | Bhaga | fierce | down | deva | 20 |
| 12 | U. Phalguni | Aryaman | fixed | up | deva | 18 |
| 13 | Hasta | Savitr | light | sideways | deva | 20 |
| 14 | Citra | Tvashtr | soft | sideways | deva | 20 |
| 15 | Svati | Vayu | movable | sideways | deva | 14 |
| 16 | Vishakha | Indragni | mixed | down | deva | 14 |
| 17 | Anuradha | Mitra | soft | sideways | yama | 10 |
| 18 | Jyeshtha | Indra | sharp | sideways | yama | 14 |
| 19 | Mula | Nirriti | sharp | down | yama | 56 |
| 20 | P. Ashadha | Apah | fierce | down | yama | 24 |
| 21 | U. Ashadha | Vishvedevas | fixed | up | yama | 20 |
| 22 | Shravana | Vishnu | movable | up | yama | 10 |
| 23 | Dhanishtha | Vasus | movable | up | yama | 10 |
| 24 | Shatabhisha | Varuna | movable | up | yama | 18 |
| 25 | P. Bhadrapada | Aja Ekapad | fierce | down | yama | 16 |
| 26 | U. Bhadrapada | Ahirbudhnya | fixed | up | yama | 24 |
| 27 | Revati | Pushan | soft | sideways | yama | 30 |

Notes:
- The Taittiriya texts swap the deities of the two Phalgunis (Aryaman for Purva, Bhaga for Uttara; SB 2.1.2.11, footnote; Kak) and differ for a few others. The later assignment is used because the muhurta names depend on it.

What each class is for (BS 98.6-11):

| Class | Suits |
|---|---|
| Fixed | Coronation, planting, founding towns, sowing, lasting works |
| Light | Trade, love, learning, ornaments, arts, medicine, buying a vehicle |
| Soft | Friendship, love, clothes, ornaments, auspicious deeds, music |
| Movable | Works of a moving kind |
| Sharp and fierce | Hostile acts; not offered by the tab |

What each facing group is for (NP 56.14.171-176):

| Facing | Suits |
|---|---|
| Down | Digging, wells, foundations, treasure, calculation |
| Sideways | Ploughing, travel, vehicles, machines, boats, animals |
| Up | Coronation, marriage, raising flags, palaces, gardens, forts |

### A2. Tithis (BS 99.1-2; NP 56.12)

Lords: 1 Brahma, 2 Vidhata, 3 Hari, 4 Yama, 5 Moon, 6 Skanda, 7 Indra, 8 Vasus, 9 Sarpas, 10 Dharma, 11 Shiva, 12 Savitr, 13 Kama, 14 Kali, 15 (full moon) Vishvedevas. The new moon belongs to the Pitrs.

Groups: Nanda 1, 6, 11; Bhadra 2, 7, 12; Jaya 3, 8, 13; Rikta 4, 9, 14; Purna 5, 10, 15. The order of quality reverses between the bright and dark fortnights (NP 56.12.136-137a).

### A3. Karanas (BS 99.4-8)

| Karana | Lord | Suits |
|---|---|---|
| Bava | Indra | Auspicious works, movable or fixed; health |
| Balava | Brahma | Charity, helping Brahmins |
| Kaulava | Mitra | Joyful works, making friends |
| Taitila | Aryaman | Popular works, house building |
| Gara | Bhu (Earth) | Tilling, sowing, house building |
| Vanija | Shri | Fixed works, trade |
| Vishti (Bhadra) | Yama | **No auspicious work** |
| Shakuni | Kali | Medicine, health, mantras |
| Chatushpada | Vrisha | Cattle, Brahmins, ancestors, the king |
| Naga | Sarpa | Fixed works (also cruel deeds) |
| Kimstughna | Vayu | Health, auspicious works |

### A4. Yogas to avoid (NP 56.15.212b-215a)

| Yoga | Avoid |
|---|---|
| Vyatipata (17), Vaidhriti (27) | The whole yoga |
| Parigha (19) | The first half |
| Vishkambha (1), Vajra (15) | The first 3 nadikas (72 min) |
| Shula (9) | The first 5 nadikas |
| Ganda (10), Atiganda (6) | The first 6 nadikas |
| Vyaghata (13) | The first 9 nadikas |

### A5. The 30 muhurtas (NP 56.17.224b-228; BS Appendix 9)

Each muhurta is 1/15 of the day or of the night. Each is linked to the nakshatra that shares its deity. This follows NP 56.17.229, which lets a nakshatra's rite be done in its deity's muhurta. The muhurta's quality follows that nakshatra's class.

Day muhurtas:

| # | Deity | Nakshatra | Class |
|---|---|---|---|
| 1 | Rudra | Ardra | sharp |
| 2 | Sarpa (Ahi) | Ashlesha | sharp |
| 3 | Mitra | Anuradha | soft |
| 4 | Pitaras | Magha | fierce |
| 5 | Vasus | Dhanishtha | movable |
| 6 | Apah (Vara) | P. Ashadha | fierce |
| 7 | Vishvedevas | U. Ashadha | fixed |
| 8 | Vidhi (**Abhijit**) | Abhijit | light (in later texts) |
| 9 | Brahma | Rohini | fixed |
| 10 | Indra | Jyeshtha | sharp |
| 11 | Indragni | Vishakha | mixed |
| 12 | Daitya (Nirriti) | Mula | sharp |
| 13 | Varuna | Shatabhisha | movable |
| 14 | Aryaman | U. Phalguni | fixed |
| 15 | Bhaga | P. Phalguni | fierce |

Night muhurtas:

| # | Deity | Nakshatra | Class |
|---|---|---|---|
| 1 | Isha (Shiva) | Ardra | sharp; rejected (BS App. 9) |
| 2 | Aja Ekapad | P. Bhadrapada | fierce; rejected |
| 3 | Ahirbudhnya | U. Bhadrapada | fixed |
| 4 | Pushan | Revati | soft |
| 5 | Ashvins | Ashvini | light |
| 6 | Yama | Bharani | fierce; rejected |
| 7 | Agni | Krittika | mixed; rejected |
| 8 | Dhatri | Rohini | fixed |
| 9 | Soma (Shashi) | Mrigashira | soft |
| 10 | Aditi | Punarvasu | movable |
| 11 | Brihaspati | Pushya | light |
| 12 | Vishnu | Shravana | movable |
| 13 | Arka | Hasta | light |
| 14 | Tvashtr | Citra | soft |
| 15 | Vayu | Svati | movable |

The translation of NP 56.17 gives the 12th day muhurta as "Vasu" and the 9th night muhurta as "Indra". Iyer's Appendix 9 gives Daitya and Shashi, which fit the deity scheme, so those are used.

Weekday-barred muhurtas (NP 56.17.227b-228; the text names them by nakshatra):

| Weekday | Barred muhurta |
|---|---|
| Sunday | U. Phalguni, day 14 |
| Monday | Mula, day 12; Rohini, day 9 |
| Tuesday | Magha, day 4; Krittika, night 7 |
| Wednesday | Abhijit, day 8 |
| Thursday | Mula, day 12 |
| Friday | Rohini, day 9; Magha, day 4 |
| Saturday | Ashlesha, day 2 |

Rohini also matches night 8, so the default (day 9) is marked as interpreted. The editor's footnote to NP 56.34.469 is kept as a variant: Sunday 14; Monday 8 and 12; Tuesday 4 and 11; Wednesday Abhijit; Thursday 12 and 13; Friday 4 and 8; Saturday 1 and 2.

Abhijit is the noon muhurta (NP 56.34.513b-514). It suits travel in every direction except south, even when the panchanga is impure (NP 56.37.650b-651), and it is barred on Wednesday.

### A6. Weekdays

- Natures (NP 56.13.156b-157a): Sunday fixed, Monday moving, Tuesday cruel, Wednesday mixed, Thursday light, Friday soft, Saturday sharp. Monday, Wednesday, Thursday and Friday suit all acts (161).
- Work by weekday (BS 104.61-63):
  - Sunday: gold, horses, medicine, fire.
  - Monday: pearls, silver, crops, flowers, clothes.
  - Tuesday: mining, weapons, fire.
  - Wednesday: land, learning, the arts, trade.
  - Thursday: gold, temples, auspicious works.
  - Friday: clothes, flowers, perfumes, vehicles, medicine.
  - Saturday: iron, servants.
- Directions barred for travel (NP 56.37.624): east on Saturday and Monday; south on Thursday; west on Friday and Sunday; north on Tuesday and Wednesday.
- Nakshatras barred by direction (625a): east Jyeshtha, south P. Bhadrapada, west Rohini, north U. Phalguni.
- Good for every direction (625b): Anuradha, Hasta, Pushya, Ashvini.
- Travel nakshatras (623): Anuradha, Punarvasu, Mrigashira, Hasta, Revati, Shravana, Pushya, Dhanishtha.

### A7. Gochara from the natal Moon (BS 104.4)

| Planet | Benefic houses |
|---|---|
| Sun | 3, 6, 10, 11 |
| Moon (chandra bala) | 1, 3, 6, 7, 10, 11 |
| Mars | 3, 6, 11 |
| Mercury | 2, 4, 6, 8, 10, 11 |
| Jupiter (Guru bala) | 2, 5, 7, 9, 11 |
| Venus | all except 6, 7, 10 |
| Saturn | 3, 6, 11 |

Every planet is benefic in the 11th. NP 56.21.283-284 refines chandra bala according to the fortnight; transcribe it exactly in Phase 1.

### A8. Tara bala (NP 56.21.285-287a)

Count from the birth nakshatra to the Moon's nakshatra, inclusively, modulo 9. The taras are:
1. Janma
2. Sampat
3. Vipat
4. Kshema
5. Pratyari
6. Sadhaka
7. Vadha
8. Mitra
9. Ati-mitra

Janma and the 3rd, 5th and 7th do not help. The remedies are given in this order: vegetables, jaggery, salt, and gold with sesame. The birth nakshatra is acceptable for tonsure, first feeding and the start of study (NP 56.28.338).

For upanayana, some nakshatras counted from birth are barred: the 10th, 16th, 18th, 23rd and 25th (NP 56.30.358-359a). The site's existing weights for the 9 taras are `[1, 1.8, 0.8, 1.4, 0.6, 1.6, 0.1, 1.8, 2.2]`.

### A9. Latta (NP 56.34.484b-485a), already in `vedhaLatta.ts`

| Planet | Kicks |
|---|---|
| Sun | the 12th nakshatra ahead |
| Mars | the 3rd ahead |
| Jupiter | the 6th ahead |
| Saturn | the 8th ahead |
| Moon | the 22nd behind |
| Mercury | the 7th behind |
| Venus | the 5th behind |
| Rahu | the 9th behind |

A day whose nakshatra is kicked is avoided for marriage. Saurashtra and the Salva country do not recognise latta (486b). NP does not list Ketu, but the code adds it at the 9th behind; mark that as a code extension.

### A10. Marriage: the 21 major faults (NP 56.34.434b-478a)

| # | Fault | Check | Phase |
|---|---|---|---|
| i | Impure panchanga | Tithi, vara, nakshatra, yoga and karana rules | 1 |
| ii | Impure lagna or 7th; the Sun changing sign | Sankranti ±16 nadikas (443b-444a); lagna and 7th checks | 1 (sankranti), 2 |
| iii | Malefic shadvarga of the lagna | The lords of the lagna's six vargas | 2 |
| iv | Venus in the 6th | House from the lagna | 2 |
| v | Mars in the 8th | House from the lagna | 2 |
| vi | Gandanta | Tithi (2 nadikas at the 5/6, 10/11 and 15/1 junctions); nakshatra (the Ashlesha, Jyeshtha and Revati junctions); lagna (½ nadika at Cancer/Leo, Scorpio/Sagittarius, Pisces/Aries) | 1 (tithi, nakshatra), 2 (lagna) |
| vii | Kartari | Malefics on both sides of the lagna | 2 |
| viii-ix | The Moon in the 6th, 8th or 12th | House from the lagna | 2 |
| x | The Moon with another planet | Same sign | 2 |
| xi-xii | The 8th from a partner's natal lagna or Moon sign | Personal check | 2 |
| xiii | Visha ghati | Table A1 | 1 |
| xiv | Barred muhurta | Table A5 | 1 |
| xv | Weekday fault | Tuesday and Saturday (470); Kulika and the like | 1; the Kulika table in 4 |
| xvi | Ekargala | Needs the kharjurika diagram | 4 |
| xvii | The nakshatra of an eclipse or portent within 6 months | Eclipse search | 2 |
| xviii-xix | A nakshatra pierced or occupied by a malefic | Occupied: 2. Pierced (vedha diagram): 4 | 2, 4 |
| xx | Bad navamsha of the lagna (kunavamsha) | Navamsha rules, after transcription | 2 |
| xxi | Mahapata | The declinations of the Sun and Moon becoming equal | 4 |

Also: latta (482-486, Phase 2, reusing the table); pata (Phase 4); and the minor faults and their cancellations (478b-489, Phase 2).

### A11. Samskaras (Grihya Sutras and NP)

| Samskara | Rules |
|---|---|
| Namakarana | After the birth impurity ends, by family custom (NP 56.26.327). If delayed: Uttarayana; Jupiter and Venus not set; a movable, fixed, soft or light nakshatra; the 8th house clear (328-330a). The Grihya day counts are still to be checked. |
| Annaprashana | Boys in the 6th or 8th month, girls in the 5th or 7th. Not Rikta, kshaya, Nanda, the 8th or the 12th. The forenoon, with the 8th and 10th empty (NP 56.27). |
| Chudakarana | 1st year, or by the end of the 3rd (PGS 2.1.1-2); the 3rd or 5th year (NP 56.28.335). Uttarayana; Jupiter and Venus visible; Monday, Wednesday, Thursday or Friday. Nakshatras: Ashvini, Punarvasu, Pushya, Mrigashira, Jyeshtha, Revati, Hasta, Citra, Svati, Shravana, Dhanishtha, Shatabhisha (NP 56.28.337). Not at twilight or night, nor after an oil bath or a meal (BS 98.13; NP 56.28.340b-341a). |
| Upanayana | Ages: AGS 1.19. The five months from Magha (NP 56.30.352). Nakshatras: NP 56.30.356-357 and BS 98.16. Thursday, Friday or Wednesday (359b-360a). The first third of the day (360b-361a). Not Vishti, a non-study day (1, 8, 14, 15, sankranti), the 6th, or the galagraha days (378-379). |
| Samavartana | Uttarayana; Jupiter and Venus visible; the given nakshatras; Sunday, Monday, Wednesday, Thursday or Friday; not Rikta, the new moon, the 8th or a lost tithi (NP 56.32.391b-394a) |
| Vadhu-pravesha | The 6th, 7th, 8th or 10th day after the wedding (NP 56.34.521-523) |

---

## Phase 0: what was built (4 December 2026)

**Engine** (`src/lib/muhurta/`):
- `astro.ts`: Sun and Moon helpers.
- `timeline.ts`: exact anga boundaries, Vedic days, lagna.
- `calendar.ts`: amanta months, adhika and kshaya masa, paksha, ayana, ritu.
- `muhurtas.ts`: the 30 muhurtas, Abhijit, the NP 56.17 weekday bans, the BS Appendix 9 night rejections.
- `tables.ts`: seed tables from Appendix A.
- `panchangTimeline.ts`: the view builder and its cache.

**How it stays cheap.** Anga boundaries are found by Newton steps on the Sun's and Moon's positions and speeds, about 3-4 position calls per boundary, never by sampling every few minutes. The range decides what is computed:

| Range | Computed |
|---|---|
| Day (one Vedic day) | Every anga, the lagna (5-minute steps, then bisection), the 30 muhurtas |
| Week, Month (30 days) | Every anga, sunrise and sunset, the vara by sunrise |
| Year, 3 Years | Lunar months, fortnights, ritu, ayana, Sun signs only |

Three years is the longest range. Typical server times: a day about 15 ms, three years about 10 ms. Results are cached.

**Panchang tab:**
- The vara now changes at sunrise.
- Times show in the place's own time zone.
- Each anga shows its end time and the next anga.
- New cards: the amanta and purnimanta month, paksha, ritu, ayana, Abhijit, the barred muhurtas and the current muhurta.
- The ayanamsha comes from the site setting, custom offsets included.
- New section: the Panchang Timeline graph view (Day, Week, Month, Year, 3 Years). It adds personal rows (your tara, a tara-strength line using the site's weights, and chandra bala) when a chart is loaded.

**Fixed on the way.** `clock_engine.ts` reset the shared ephemeris path to a folder that doesn't exist (`./public/ephe`). Every run of the quartz clocks therefore dropped later calculations on that server instance to the built-in Moshier ephemeris.

**Validation:**
- `npm test` has 10 tests: NASA new and full moon times within 1.5 minutes; every boundary lands on its angle; segment continuity; Delhi sunrise and vara; muhurta tiling; lagna; adhika months under Lahiri and Raman; the range plan; the sunrise rule for "now".
- Against Drik Panchang (Lahiri, New Delhi, 4 December 2026), tithi, nakshatra, yoga and karana end times agree within about a minute (Drik prints whole minutes). Abhijit agrees to the minute, and the first durmuhurta matches.
- The NP visha-ghati value for Chitra (20), scaled to the nakshatra's real length, reproduces Drik's Varjyam (6:51-8:33 pm). This supports both the NP table and the scaling convention for Phase 1.
- Drik shows one durmuhurta for Friday; NP 56.17 gives two (Magha and Rohini). We keep NP and list Drik's choice as a variant.
- Sunset differs from Drik by about a minute; the sunrise convention (disc centre with refraction, as the Panchang tab already used) is kept for now.

---

## Phase 1: what was built (4 December 2026)

**The Muhurta tab** sits next to Panchang; the chart-link aliases `?tab=muhurta`, `muhurat` and `muhurtha` all open it. You choose:
- one of the 14 events;
- a start date and a range of 30 days, 90 days, 180 days or 1 year;
- the event place;
- whether to check this chart's tara and chandra bala;
- for marriage, the partner's birth details;
- for travel, the direction;
- strict mode.

It shows:
- a strip with one cell per day, coloured by that day's best grade;
- the best windows (at most two a day), each with its strongest stretch, the panchanga, both people's tara and chandra bala, and every reason and caution with its layer and linked citation;
- a day detail: the timeline with a muhurta-grade row on top;
- a sources-and-method panel.

**Grades:**

| Grade | Meaning |
|---|---|
| Clean | Passes every rule |
| With cautions | A weaker fault is present |
| With remedy | A tara the Narada Purana calls unhelpful, shown with its remedy |
| Avoid | A fault the texts reject |

The texts give no numeric thresholds for "excellent" and "average", so the tab doesn't invent them. Within a grade, windows rank by strength, using NP 56.34.429-432's order (tithi 1, vara 2, nakshatra 3, yoga 4, karana 5, muhurta 6), then by the Tara Nirnay weight.

**Engine:**
- `src/lib/muhurta/rules.ts`: about 75 rules, each citing its source and layer.
- `engine.ts`: the range is cut wherever an anga, muhurta, visha ghati, gandanta or sankranti window changes, the rules run once per stretch, and stretches are grouped into windows.
- `events.ts` and `sources.ts`: the events, and the citation links.
- Actions: `findMuhurtaAction`, `getMuhurtaDayAction` and `getNatalMoonAction`.
- Speed: 90 days take about 150 ms locally, a year of marriage dates about 220 ms.

**Rule details settled from the texts:**
- Tithi gandanta is 2 nadikas at each Purna-Nanda junction (taken as one on each side). Nakshatra gandanta is the last 16 nadikas of Ashlesha, Jyeshtha and Revati plus the first pada of the next nakshatra (NP 56.34.447-449).
- The "last five days of the month" are taken as Krishna 11 to Amavasya (NP 56.34.425, inferred).
- Tridyusprik is the vriddhi tithi (56.12.153b-154a).
- The adhika-month ban for major rites comes only from the later handbooks, so it is marked "not yet checked".
- House entry has no panchanga rules in NP 56.36; its months and nakshatras come from the handbook layer and are marked the same way.

**Tests.** `npm test` runs 24 tests, about 60 checks. They cover every fault type, every marriage, upanayana, tonsure, house and travel rule, the Abhijit exception, the personal rules, and every citation having a link. Real-date runs check ranking, the at-most-two-a-day limit and speed. The Chitra visha ghati is checked against Drik's Varjyam, and the birth-Moon helper against the test chart.

**Not yet:**
- Lagna rules, Jupiter and Venus setting, and eclipses (Phase 2).
- The MCP tool (Phase 3; done, see below).
- The handbook tables (Phase 4).
- Hindi for the tab's content; only the tab label is translated so far.

---

## Phase 2: what was built (4 December 2026)

**Lagna from the horizon** (`lagna.ts`). A sidereal sign boundary at tropical longitude k·30° + ayanamsha rises when the local sidereal time equals its right ascension minus its semi-diurnal arc. Each lagna change is therefore one formula: a year (about 4,400 changes) takes about 40 ms, and it agrees with the sampled `houses_ex` ascendant to within 10 seconds at Delhi, at 60°N and in Sydney. Two windows come from the same lagnas:
- Lagna gandanta: half a nadika at the Cancer-Leo, Scorpio-Sagittarius and Pisces-Aries junctions (NP 56.34.448).
- Godhuli: the 7th lagna from the sunrise lagna (NP 56.34.512-513a).

**Planets** (`planets.ts`):
- Every graha's sign and nakshatra, sampled every half day and bisected at each change (they turn retrograde).
- **Jupiter and Venus setting** by the Surya Siddhanta's rule (9.6-9.9). The arcs of visibility are in degrees of sidereal time, not longitude: Jupiter 11; Venus 8 when it sets in the west or rises in the east, 10 otherwise. The engine computes the gap between the Sun's and the planet's settings (evening star) or risings (morning star) at the place.
- Infancy and old age (NP 56.34.419): Jupiter 15 days each; Venus 13 days of infancy and 5 of old age.
- **Eclipses** seen at the place (`sol_eclipse_when_loc`, `lun_eclipse_when_loc`; penumbral lunar eclipses left out).

**New rules (all cited):**

| Area | Rules |
|---|---|
| Lagna | Marriage lagnas Gemini, Virgo, Libra (BS 100); the 7th occupied, jamitra (NP 56.34.433-434a); the 8th occupied, with Mars named as Kujashtama (BS 98.18; NP 56.34); Venus in the 6th; the Moon in the 6th, 8th or 12th, and in the 2nd, 3rd or 11th as a strength (BS 100); kartari (NP 56.34.450b-451a); the Moon sharing a sign with a planet (NP 56.34.454b-460a); malefics in the 3rd, 6th or 11th and Jupiter or Venus in a kendra as strengths (BS 98.18); a fixed lagna for house work (BS 98.18); lagna gandanta; the 8th sign from a person's birth lagna or Moon sign (NP 56.34.460b-463a) |
| Event lagna rules | Annaprashana (10th empty), upanayana (benefics not in 6/8/12), construction (no malefic in the lagna), ear piercing (Jupiter rising, benefics in 3/11) |
| Godhuli | For marriage it lifts the tithi, nakshatra, yoga and karana faults (BS 103.13); the weekday and planetary faults stay |
| Planets | Jupiter or Venus set (marriage, upanayana, tonsure, naming); their infancy and old age (marriage); a week after a total eclipse and three days after a partial one; an eclipse's nakshatra for six months (NP 56.34.423, 472); latta (NP 56.34.484b-485a); a malefic in the Moon's nakshatra (NP 56.34.473-474) |

**Month reckoning** (a new setting). The month rules (marriage, upanayana, construction and house entry) can read:
- **solar months**, the Sun's sign with Aries = Vaishakha (the default, as most panchangs read the marriage months);
- **lunar amanta months**, which NP 56.11 names for marriage.

**Tab:**
- Each window shows its lagna and both its lunar and solar month.
- "Add to calendar" downloads an .ics file with the reasons and their citations.
- A card is headed by its Vedic day, which runs to the next sunrise. When a window starts after midnight, the card also gives its calendar date, so a 1:26 am window under "Thu, 20 May" says it falls on Friday, 21 May.
- The partner's birth ascendant is computed for the 8th-from-lagna check, and this chart's own ascendant is used too.

**Validation against Drik Panchang** (2027 marriage dates for New Delhi, Lahiri). Drik's list is "panchanga shuddhi only" (no lagna). We compared its 80 verbatim January–July blocks; the November and December rows were not verbatim and were left out.

| Configuration | Drik blocks we also find usable | What explains the rest |
|---|---|---|
| A. Full engine | 4 / 80 | Lagna faults (the Moon with a planet 23, the 8th occupied 22, jamitra 15, latta 14) and the classical bans below |
| B. Panchanga level, classical rules | 33 / 80 | NP's bans that Drik's list doesn't apply: Tuesday and Saturday (21), Rikta tithis (15), Sun in Ardra +10 (7), Simha Guru, Ashtami, the last five days, and BS Appendix 9's night muhurtas (8) |
| C. B without those classical-only rules | 65 / 80 (81%) | Nearly all of the rest is one month variant: Drik allows the Sun in Gemini (Ashadha) until chaturmasya, and NP's list has no Ashadha. A few more are visha ghati (5) and the barred muhurtas (4), which Drik's panchanga list doesn't check. |

Further findings:
- Read as solar months, NP's marriage months match Drik's prohibited solar months (Sagittarius, Pisces, Virgo) almost exactly; this is why solar is the default.
- Jupiter's set period matches Drik: the Surya Siddhanta rule gives 13 August to 13 September 2027, and Drik's Jupiter "infancy" starts on 13 September. Venus differs by method: the Surya Siddhanta gives 12 July to 28 September, Drik 20 July to 9 September (evidently a modern visibility model), and Drik uses 3-day infancy and old age where NP gives 13/5 and 15/15 days.
- The validation found a real bug: at Jupiter's opposition the horizon gap wrapped past 180°, so Jupiter was marked set in February 2027. It is fixed, with a test.

**What this means.** The astronomy and the core panchanga rules agree with Drik. The classical rules (the Narada Purana with the lagna) are far stricter than published practice: a full year of marriage dates in Delhi leaves only a handful of days. So a "common practice" profile was added next to the classical one (below).

**The common practice profile (added the same day).** A "Rules" setting picks between *Classical* (the texts as written, the default) and *Common practice* (as published panchangs apply them). In common practice the marriage bans that Drik's list doesn't apply become cautions, each labelled "a ban in the classical texts; a caution in common practice":
- the weekday (Tuesday, Saturday), Rikta tithis, Ashtami, the last five days, kshaya and vriddhi tithis;
- the Sun near Ardra, Simha Guru, BS Appendix 9's night muhurtas, the infancy and old age of Jupiter and Venus;
- the Moon with a planet, latta, a malefic in the Moon's nakshatra, an eclipse's nakshatra.

Ashadha is also allowed, up to chaturmasya. Kept as bans: the nakshatras, the other months, chaturmasya, adhika, Bhadra, Amavasya, the bad yogas, visha ghati, durmuhurta, sankranti, gandanta, Jupiter or Venus set, the week after an eclipse, and the lagna checks (the 7th and 8th houses, kartari, the Moon in 6/8/12, lagna gandanta, the 8th from a person's lagna or Moon). Other events are unchanged.

| Profile (Drik 2027, New Delhi, Lahiri) | Drik blocks with a usable window | Our days Drik doesn't list (Jan 15–Jul 12) |
|---|---|---|
| Classical, full engine | 4 / 80 | 1 |
| Common practice, full engine | 54 / 80 | 14 |
| Common practice, panchanga checks only | 79 / 80 | — |

Nearly all of the 26 blocks still missed have a planet in the 7th or 8th house for every lagna in the block; Drik's list is panchanga-only and leaves the lagna to the priest. Leaving krura-samyuta as a ban was tried: it cost 6 of Drik's blocks and removed 1 extra day, so Drik doesn't apply it either. For the test chart, a year of marriage dates goes from 7 usable days (classical) to 76 (common practice).

**Tests.** `npm test` runs 36 tests (37 with the common practice profile). Phase 2 adds the lagna and planet calculations, every new rule, Godhuli's scope, the 8th-from-lagna text, solar and lunar months, and the opposition regression.

---

## Phase 3: what was built (4 December 2026)

**AI tool `find_muhurta`** (MCP and REST, one definition in `aiTools.ts`; the logic in `aiMuhurta.ts`):
- Inputs: `event`, `from`, `days` (1–365; the plan said 180, but a year of marriage dates takes under a second), the event place (`eventPlace`, or `eventLat`/`eventLon`, with `eventTz`), the first person's birth (`date`, `time`, place or `lat`/`lon`, `name`), a partner's birth (`partner*`), `rules` (classical or common), `months` (solar or lunar), `strict`, `direction` (travel only), `count` (up to 24) and `ayanamsha` (Raman by default, as on the site).
- Without an event place the birth place is used; with neither, the tool asks for one.
- Outputs: the windows (start, end, Vedic day, grade, the strongest stretch with its score, the panchanga, lagna and both months, each person's tara and Moon house, the reasons and cautions with rule ids, sources and layers), the number of usable days, up to 31 blocked days with their reasons, notes, the method URI, and a chart link that opens the same search in the Muhurta tab (or the learn page when no birth is given).
- It has its own output schema and returns `structuredContent`.
- **Prompt** `muhurta_for_event`; **resource** `taranirnay://method/muhurta`, generated from the rule table (every rule with its effect, factor, events, layer and sources, and which ones common practice softens).
- The server instructions say when to use `find_muhurta` (choosing a moment to begin) rather than the prediction tools or `find_auspicious_time`.
- **REST** `/api/v1/muhurta` (GET or POST; `strict` read as a boolean); OpenAPI picks it up from the tool list.
- **Docs:** `llms.txt`, the `/ai` page and the Claude Skill list the tool; MCP version 1.4.0 in the route and `ai/mcp-registry/server.json`. Republishing to the MCP Registry is a manual step with the registry key.

**Chart links** carry a Muhurta search: `mev` (event), `mfrom`, `mdays`, `mrules`, `mmonths`. `mev` alone opens the Muhurta tab, and the tab starts with those settings.

**Learn page** `/learn/muhurta`: what is checked, the texts, the grades, classical versus common practice, the sunrise-to-sunrise day, five FAQs and a "try it" link. The learn index, sitemap and `llms.txt` list it automatically. The tab's "Sources and method" links to it.

**Not done:** the `get_panchang` addition (anga end times and the 30 muhurtas through MCP), and a standalone `/muhurta` page that needs no chart.

**Tests.** `npm test` runs 41 tests. The new ones run the tool through `runTool` (a year of common-practice marriage dates for a couple, checked against the output schema; a search without birth details; a week with nothing usable, with the reasons; the input errors), check that the method resource lists every rule, and round-trip the chart link. To let the tests load the AI tool chain, the yoga engine, NDS engine, vimshopak and i18n imports of types now use `import type`, and the test hooks stub `server-only` and give modules a `__dirname`.

## Phase 4: what was built (4 December 2026)

**Source.** The Muhurta Chintamani of Rama Daivajna (1600) with Govinda's Piyushadhara commentary, in Kedar Datt Joshi's edition (Sanskrit with Hindi; archive.org `muhurta-chintamani-kedar-datt-joshi`, public domain). Every table in `src/lib/muhurta/handbook.ts` was checked against its verse, and the verse numbers ("MC 1.8") follow that edition. The tests check the commentary's own worked examples (the Anandadi yogas, Ravi yoga, the Kulika muhurta).

**The handbook yogas** (`rules.ts`, layer `handbook`):
- **Cautions:**
  - the dagdha, visha and hutashana tithis of each weekday (MC 1.8);
  - krakacha and samvartaka (1.6);
  - the nakshatra each weekday makes bad (1.5);
  - yamaghanta (1.9);
  - the bad tithi and nakshatra pairs (1.11-13);
  - the 13 bad Anandadi yogas, counted with Abhijit as the 28th nakshatra (1.23-26);
  - Kulika, Kalavela, Yamaghanta and Kantaka among the day muhurtas (1.37);
  - the siddhi yogas still barred for one event (1.22);
  - Panchaka for roofing a house (2.48).
- **Bans:**
  - yamaghanta for travel (1.9);
  - Panchaka for a journey south (2.48).
- **Strengths:**
  - sarvartha siddhi (1.28-29);
  - Ravi yoga (1.27);
  - Tripushkara and Dvipushkara (2.50): a strength for business and vehicles, a caution for medicine.
- **Exceptions, as the text gives them:**
  - Ravi yoga lifts every handbook caution (1.27);
  - a siddhi yoga lifts the bad weekday yogas;
  - a strong Moon for everyone lifts dagdha, krakacha and the Mrityu yoga (1.41-42).

  None of them lifts a ban from the older texts.
- **Why cautions and not bans:** the text lifts these faults itself, and teachers differ on how widely they apply. Ravi yoga alone falls on about a fifth of all days.
- **Checked rules:**
  - `major.adhika` now cites MC 1.46-47.
  - `grihaPravesha.month` cites MC 13.1: Magha, Phalguna, Vaishakha or Jyeshtha, with a fixed or soft nakshatra.
  - No rule is marked unchecked any more.

**Regional rules** (setting "Regional rules", off by default; `region` in the AI tool, the REST API and chart links as `mreg`):
- **North (Madhyadesha):**
  - the month's shunya tithis, nakshatras and signs (MC 1.10-18, read in full-moon months as the text's region counts them);
  - Holashtaka (MC 1.40);
  - kharmas (custom).
- **South:** Rahu kalam, Yamaganda and Gulika kalam, eighths of the day by weekday.
- **West:** the Udveg, Rog and Kaal choghadiyas, eight parts of the day and of the night in the hora order.
- All regional rules are cautions. The customs not in the texts use the new layer "Regional custom".
- **Engine changes:**
  - It now finds Abhijit (the Moon from 276°40′ to 280°53′20″) and the eighths of the day and night as boundaries.
  - So a stretch never straddles a change in either.

**Learn page:** new sections on the Muhurta Chintamani's yogas and on the regional rules.

**Not done:**
- **Shadvarga and the navamsha fault (MC chapter 6, marriage):** these need the lagna's divisional charts and the text's own exceptions, a step of their own.
- **Also not done:**
  - the Kalaprakashika and the Muhurta Martanda;
  - the vedha and ekargala diagrams;
  - the weekday tithi pairs of MC 1.5, whose reading the commentators dispute.

**Tests.** `npm test` runs 50 tests.
- The new file `handbook.test.ts` covers:
  - each table, the commentary's examples, the exceptions and region gating;
  - Abhijit spans, checked with the ephemeris;
  - a week's search with and without the South Indian rules.
- The chart link test round-trips `mreg`.
