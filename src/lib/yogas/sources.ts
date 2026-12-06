// The texts the yoga rules cite. Verse numbers follow the translation named here;
// other editions number some chapters differently.

export type SourceKey = 'BPHS' | 'PD' | 'SAR' | 'JS' | 'BR' | 'LP' | 'BJ' | 'BS';

export const SOURCES: Record<SourceKey, { short: string; title: string; edition: string; url?: string }> = {
  BPHS: { short: 'BPHS', title: 'Brihat Parashara Hora Shastra', edition: 'tr. R. Santhanam (Ranjan, 1984), 97-chapter edition' },
  PD: { short: 'Phaladeepika', title: 'Phaladeepika of Mantreswara', edition: 'tr. V. Subrahmanya Sastri, 2nd ed. 1950', url: 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation' },
  SAR: { short: 'Saravali', title: 'Saravali of Kalyana Varma', edition: 'tr. R. Santhanam (Ranjan), 55 chapters' },
  JS: { short: 'Jaimini Sutras', title: 'Upadesa Sutras of Jaimini', edition: 'tr. B. Suryanarain Rao; adhyaya.pada.sutra' },
  BR: { short: 'Bhavartha Ratnakara', title: 'Bhavartha Ratnakara (attr. Ramanujacharya)', edition: 'English rendering after B.V. Raman; chapter.rule, rules numbered per chapter (ch. 1 per ascendant)' },
  BJ: { short: 'Brihat Jataka', title: 'Brihat Jataka of Varahamihira', edition: 'tr. N. Chidambaram Aiyar, 2nd ed. 1905; chapter.stanza', url: 'https://chestofbooks.com/new-age/astrology/Brihat-Jataka/' },
  BS: { short: 'Brihat Samhita', title: 'Brihat Samhita of Varahamihira', edition: 'tr. N. Chidambaram Iyer, 1884; chapter.verse', url: 'https://www.wisdomlib.org/hinduism/book/brihat-samhita' },
  LP: { short: 'Laghu Parashari', title: 'Laghu Parashari (Jataka Chandrika)', edition: 'Yoga adhyaya; verse numbers differ between editions, so none are given' },
};

/** Page for a citation, where a free edition is online. */
export function sourceUrl(src: SourceKey, ref: string): string | undefined {
  if (src === 'PD') {
    const ch = ref.split('.')[0];
    const pages: Record<string, string> = {
      '6': 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621578.html',
      '7': 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621579.html',
    };
    return pages[ch] ?? SOURCES.PD.url;
  }
  if (src === 'BJ') {
    const pages: Record<string, string> = {
      '11': 'Chapter-XI-On-Raja-Yoga-Or-The-Birth-Of-Kings.html', '12': 'Chapter-XII-On-Nabhasa-Yogas.html',
      '13': 'Chapter-XIII-On-Chandra-Yogas-Lunar-Yogas.html', '14': 'Chapter-XIV-On-Double-Planetary-Yogas.html', '15': 'Chapter-XV-On-Ascetio-Yogas.html',
      '16': 'Chapter-XVI-On-The-Nakshatras-Or-The-Moon-In-The-Asterisms.html', '17': 'Chapter-XVII-On-The-Moon-In-The-Several-Signs-Of-The-Zodiac.html',
      '18': 'Chapter-XVIII-On-The-Sun-Mars-And-Other-Planets-In-The-Several-Signs-Of-The-Zo.html', '19': 'Chapter-XIX-On-Planetary-Aspects.html',
      '20': 'Chapter-XX-On-The-Planets-In-The-Bhavas.html', '21': 'Chapter-XXI-On-The-Planets-In-The-Several-Vargas.html',
      '22': 'Chapter-XXII-On-Miscellaneous-Yogas.html', '23': 'Chapter-XXIII-On-Malefic-Yogas.html', '24': 'Chapter-XXIV-On-The-Horoscopy-Of-Women.html',
    };
    const page = pages[ref.split('.')[0]];
    return page ? `${SOURCES.BJ.url}${page}` : SOURCES.BJ.url;
  }
  if (src === 'BS' && ref.startsWith('69')) return 'https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc229331.html';
  return SOURCES[src].url;
}

/** "BPHS 36.3-4". */
export function formatRef(src: SourceKey, ref: string): string {
  return `${SOURCES[src].short} ${ref}`;
}
