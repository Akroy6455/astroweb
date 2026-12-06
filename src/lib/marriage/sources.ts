// The texts the marriage timing rules come from. `checked: true` means the rule
// was read in the translation itself; the others come from later teachers whose
// books could not be read online, and are labelled as later practice.

export interface MarriageSource {
  id: string;
  title: string;
  edition: string;
  url?: string;
  checked: boolean;
}

export const MARRIAGE_SOURCES: Record<string, MarriageSource> = {
  PD: { id: 'PD', title: 'Phaladeepika (Mantreswara)', edition: 'V. Subrahmanya Sastri, 2nd ed. 1950, ch. 10.12-14', url: 'https://archive.org/details/Phaladeepika2ndEd.1950ByVSubrahmanyaSastri', checked: true },
  JP: { id: 'JP', title: 'Jataka Parijata (Vaidyanatha Dikshita)', edition: 'V. Subrahmanya Sastri, vol. II, ch. 14.27-32', url: 'https://archive.org/details/JatakaParijataVolIIOfIIByVSubrahmanyaSastri', checked: true },
  BPHS: { id: 'BPHS', title: 'Brihat Parashara Hora Shastra', edition: 'English translation (Santhanam-based): ch. 18.22-34 (years), ch. 52-60 (antardashas), ch. 70.34 (Venus Ashtakavarga)', url: 'https://archive.org/details/ParasharaHoraSastra', checked: true },
  UK: { id: 'UK', title: 'Uttara Kalamrita (Kalidasa)', edition: 'S.S. Sareen, Sagar 1993, dasha section v. 26-27 and 31-32', url: 'https://archive.org/details/uttara-kalamrita-kalidas', checked: true },
  DOR: { id: 'DOR', title: 'Carmen Astrologicum (Dorotheus of Sidon)', edition: 'English rendering after Pingree and Dykes, book II.2-II.6 (the Lot of Wedding; transits to the lot and to Venus in II.5)', url: 'https://archive.org/details/carmen_202408', checked: true },
  PTOL: { id: 'PTOL', title: 'Tetrabiblos (Ptolemy)', edition: 'F.E. Robbins, Loeb 1940, IV.5 (early or late marriage)', url: 'https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Ptolemy/Tetrabiblos/4B*.html', checked: true },
  TAJ: { id: 'TAJ', title: 'Tajika (annual charts): Vivaha Saham and Muntha', edition: 'Tajika Neelakanthi tradition', checked: false },
  KP: { id: 'KP', title: 'Krishnamurti Paddhati', edition: 'K.S. Krishnamurti, KP Readers: houses 2, 7, 11 for marriage', checked: false },
  JAI: { id: 'JAI', title: 'Jaimini Sutras', edition: 'B. Suryanarain Rao, 1955 ed., 1.1.27-28 (Chara dasha years)', url: 'https://archive.org/details/Jaiminisutras1955EditionByBSRao', checked: true },
  KNRC: { id: 'KNRC', title: 'K.N. Rao on Chara dasha for marriage', edition: 'Predicting through Jaimini’s Chara Dasha: periods of signs holding the Darakaraka or Venus, or of the Upapada and its 7th', checked: false },
  NADI: { id: 'NADI', title: 'Bhrigu Nandi Nadi', edition: 'as taught by R.G. Rao: Jupiter with Venus (men) or Mars (women); Bhrigu Bindu', checked: false },
  KNR: { id: 'KNR', title: 'Double transit (K.N. Rao)', edition: 'Jupiter and Saturn together on the 7th house or 7th lord', checked: false },
  WEST: { id: 'WEST', title: 'Western predictive astrology', edition: 'secondary progressions, solar arc directions, annual profections', checked: false },
};

export const cite = (src: keyof typeof MARRIAGE_SOURCES, ref?: string) =>
  `${MARRIAGE_SOURCES[src].title.split(' (')[0]}${ref ? ` ${ref}` : ''}`;
