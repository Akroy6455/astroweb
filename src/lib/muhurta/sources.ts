// The texts behind the Muhurta rules, and a link for each citation. Every rule
// cites at least one of these; docs/muhurta-tab-plan.md has the full digest.

export type Layer = 'vedic' | 'grihya' | 'siddhanta' | 'samhita' | 'purana' | 'handbook' | 'regional';

export const LAYER_LABEL: Record<Layer, string> = {
  vedic: 'Vedic',
  grihya: 'Grihya Sutra',
  siddhanta: 'Siddhanta',
  samhita: 'Samhita',
  purana: 'Purana',
  handbook: 'Later handbook',
  regional: 'Regional custom',
};

const WL = 'https://www.wisdomlib.org/hinduism/book';

export const SOURCES: { key: string; title: string; detail: string; url: string; layer: Layer }[] = [
  { key: 'RV', title: 'Rigveda', detail: '10.85.13: the wedding of Surya under the Phalgunis', url: 'https://sacred-texts.com/hin/rigveda/rv10085.htm', layer: 'vedic' },
  { key: 'SB', title: 'Shatapatha Brahmana', detail: 'tr. Eggeling: the gods’ seasons, fortnight and forenoon; the 15 muhurtas', url: `${WL}/satapatha-brahmana-english`, layer: 'vedic' },
  { key: 'AGS', title: 'Asvalayana Grihya Sutra', detail: 'tr. Oldenberg: northern course, waxing moon, auspicious nakshatra', url: `${WL}/asvalayana-grihya-sutra`, layer: 'grihya' },
  { key: 'PGS', title: 'Paraskara Grihya Sutra', detail: 'tr. Oldenberg: marriage nakshatras, tonsure', url: `${WL}/paraskara-grihya-sutra`, layer: 'grihya' },
  { key: 'ApGS', title: 'Apastamba Grihya Sutra', detail: 'tr. Oldenberg: marriage seasons and nakshatras', url: `${WL}/apastamba-grihya-sutra`, layer: 'grihya' },
  { key: 'SS', title: 'Surya Siddhanta', detail: 'tr. Burgess 1860, ch. 9: when Jupiter and Venus set and rise near the Sun (arcs of visibility)', url: 'https://www.swaveda.com/texts/surya-siddhanta/9/', layer: 'siddhanta' },
  { key: 'BS', title: 'Brihat Samhita of Varahamihira', detail: 'tr. Chidambaram Iyer 1884: nakshatra classes, tithis, karanas, marriage, gochara', url: `${WL}/brihat-samhita`, layer: 'samhita' },
  { key: 'NP', title: 'Narada Purana, chapter 56', detail: 'the muhurta code: tithi, vara, nakshatra, yoga, karana, muhurtas, tara, samskaras, marriage, house, travel', url: `${WL}/narada-purana-english`, layer: 'purana' },
  { key: 'MC', title: 'Muhurta Chintamani (Rama Daivajna, 1600)', detail: 'with Govinda’s Piyushadhara, ed. Kedar Datt Joshi; verse numbers follow this edition. Rules marked “not yet checked” still wait for it', url: 'https://archive.org/details/muhurta-chintamani-kedar-datt-joshi', layer: 'handbook' },
  { key: 'Regional', title: 'Regional customs', detail: 'Rahu kalam, Yamaganda and Gulika kalam (South India), Choghadiya (West India), Kharmas (North India): widely kept, but not rules of the texts above. Applied only when a region is chosen', url: 'https://en.wikipedia.org/wiki/Rahukaalam', layer: 'regional' },
];

/** Pages for chapters and sections, matched by the longest prefix of a citation such as "NP 56.34.426". */
const PAGES: Record<string, string> = {
  'RV 10.85': 'https://sacred-texts.com/hin/rigveda/rv10085.htm',
  'SB 2.1.2': `${WL}/satapatha-brahmana-english/d/doc63151.html`,
  'SB 2.1.3': `${WL}/satapatha-brahmana-english/d/doc63152.html`,
  'SB 10.4.2': `${WL}/satapatha-brahmana-english/d/doc63396.html`,
  'AGS 1.4': `${WL}/asvalayana-grihya-sutra/d/doc116558.html`,
  'AGS 1.19': `${WL}/asvalayana-grihya-sutra/d/doc116573.html`,
  'PGS 1.4': `${WL}/paraskara-grihya-sutra/d/doc116616.html`,
  'PGS 2.1': `${WL}/paraskara-grihya-sutra/d/doc116632.html`,
  'ApGS 1.2': `${WL}/apastamba-grihya-sutra/d/doc116792.html`,
  'ApGS 1.3': `${WL}/apastamba-grihya-sutra/d/doc116793.html`,
  'BS 98': `${WL}/brihat-samhita/d/doc229361.html`,
  'BS 99': `${WL}/brihat-samhita/d/doc229362.html`,
  'BS App. 9': `${WL}/brihat-samhita/d/doc229363.html`,
  'BS 100': `${WL}/brihat-samhita/d/doc229364.html`,
  'BS 103': `${WL}/brihat-samhita/d/doc229367.html`,
  'BS 104': `${WL}/brihat-samhita/d/doc229368.html`,
  'MC': 'https://archive.org/details/muhurta-chintamani-kedar-datt-joshi',
  'Regional': 'https://en.wikipedia.org/wiki/Rahukaalam',
  'SS 9': 'https://www.swaveda.com/texts/surya-siddhanta/9/',
};
for (let s = 11; s <= 37; s++) PAGES[`NP 56.${s}`] = `${WL}/narada-purana-english/d/doc15978${String(s).padStart(2, '0')}.html`;

/** Link for a citation, e.g. "BS 99.7" → the Brihat Samhita chapter 99 page. */
export function citationUrl(ref: string): string | undefined {
  let best: string | undefined;
  for (const key of Object.keys(PAGES)) {
    const boundary = ref.length === key.length || /[.\s-]/.test(ref[key.length] ?? '');
    if (ref.startsWith(key) && boundary && (!best || key.length > best.length)) best = key;
  }
  return best ? PAGES[best] : undefined;
}
