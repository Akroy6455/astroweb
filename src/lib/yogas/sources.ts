// The texts the yoga rules cite. Verse numbers follow the translation named here;
// other editions number some chapters differently.

export type SourceKey = 'BPHS' | 'PD' | 'SAR' | 'JS' | 'BR' | 'LP';

export const SOURCES: Record<SourceKey, { short: string; title: string; edition: string; url?: string }> = {
  BPHS: { short: 'BPHS', title: 'Brihat Parashara Hora Shastra', edition: 'tr. R. Santhanam (Ranjan, 1984), 97-chapter edition' },
  PD: { short: 'Phaladeepika', title: 'Phaladeepika of Mantreswara', edition: 'tr. V. Subrahmanya Sastri, 2nd ed. 1950', url: 'https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation' },
  SAR: { short: 'Saravali', title: 'Saravali of Kalyana Varma', edition: 'tr. R. Santhanam (Ranjan), 55 chapters' },
  JS: { short: 'Jaimini Sutras', title: 'Upadesa Sutras of Jaimini', edition: 'tr. B. Suryanarain Rao; adhyaya.pada.sutra' },
  BR: { short: 'Bhavartha Ratnakara', title: 'Bhavartha Ratnakara (attr. Ramanujacharya)', edition: 'English rendering after B.V. Raman; chapter.rule, rules numbered per chapter (ch. 1 per ascendant)' },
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
  return SOURCES[src].url;
}

/** "BPHS 36.3-4". */
export function formatRef(src: SourceKey, ref: string): string {
  return `${SOURCES[src].short} ${ref}`;
}
