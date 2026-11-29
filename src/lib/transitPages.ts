// Data for the /transit/[slug] SEO pages: one page per planet per house,
// built from the Yavanajataka transit texts plus short descriptions below.
// The planet and house descriptions are editorial text: review them for accuracy.

import legacyPages from '@/data/seo-combinations.json';
import ytSun from '@/data/yavanajataka_transit_sun.json';
import ytMoon from '@/data/yavanajataka_transit_moon.json';
import ytMars from '@/data/yavanajataka_transit_mars.json';
import ytMercury from '@/data/yavanajataka_transit_mercury.json';
import ytJupiter from '@/data/yavanajataka_transit_jupiter.json';
import ytVenus from '@/data/yavanajataka_transit_venus.json';
import ytSaturn from '@/data/yavanajataka_transit_saturn.json';

type TransitText = Record<string, Record<string, string>>;

export type PlanetInfo = {
  name: string;
  slug: string;
  /** How long it usually stays in one sign. */
  duration: string;
  /** What the planet signifies. */
  nature: string;
  /** Houses counted from the natal Moon that are traditionally favourable in Gochara. */
  goodFromMoon: number[];
  yavanajataka: TransitText;
};

export const PLANETS: PlanetInfo[] = [
  {
    name: 'Sun', slug: 'sun', duration: 'about one month',
    nature: 'the soul, vitality, authority, the father, government and reputation',
    goodFromMoon: [3, 6, 10, 11], yavanajataka: ytSun,
  },
  {
    name: 'Moon', slug: 'moon', duration: 'about two and a quarter days',
    nature: 'the mind, emotions, the mother, comfort and day-to-day mood',
    goodFromMoon: [1, 3, 6, 7, 10, 11], yavanajataka: ytMoon,
  },
  {
    name: 'Mars', slug: 'mars', duration: 'about six weeks (longer when retrograde)',
    nature: 'energy, courage, conflict, siblings, property and surgery',
    goodFromMoon: [3, 6, 11], yavanajataka: ytMars,
  },
  {
    name: 'Mercury', slug: 'mercury', duration: 'about three to four weeks (longer when retrograde)',
    nature: 'intellect, speech, trade, writing, learning and friends',
    goodFromMoon: [2, 4, 6, 8, 10, 11], yavanajataka: ytMercury,
  },
  {
    name: 'Jupiter', slug: 'jupiter', duration: 'about one year',
    nature: 'wisdom, wealth, children, teachers, dharma and good fortune',
    goodFromMoon: [2, 5, 7, 9, 11], yavanajataka: ytJupiter,
  },
  {
    name: 'Venus', slug: 'venus', duration: 'about one month (up to four when retrograde)',
    nature: 'love, marriage, beauty, comforts, vehicles and the arts',
    goodFromMoon: [1, 2, 3, 4, 5, 8, 9, 11, 12], yavanajataka: ytVenus,
  },
  {
    name: 'Saturn', slug: 'saturn', duration: 'about two and a half years',
    nature: 'discipline, delay, hard work, longevity, servants and karma',
    goodFromMoon: [3, 6, 11], yavanajataka: ytSaturn,
  },
];

export type HouseInfo = { number: number; ordinal: string; name: string; themes: string };

export const HOUSES: HouseInfo[] = [
  { number: 1, ordinal: '1st', name: 'Lagna (Tanu Bhava)', themes: 'the body, health, personality, appearance and overall direction in life' },
  { number: 2, ordinal: '2nd', name: 'Dhana Bhava', themes: 'wealth, family, speech, food and stored resources' },
  { number: 3, ordinal: '3rd', name: 'Sahaja Bhava', themes: 'courage, effort, younger siblings, short travel and communication' },
  { number: 4, ordinal: '4th', name: 'Sukha Bhava', themes: 'home, mother, property, vehicles and inner peace' },
  { number: 5, ordinal: '5th', name: 'Putra Bhava', themes: 'children, intelligence, creativity, romance and speculation' },
  { number: 6, ordinal: '6th', name: 'Shatru Bhava', themes: 'enemies, debts, disease, competition and daily service' },
  { number: 7, ordinal: '7th', name: 'Kalatra Bhava', themes: 'marriage, partnerships, the spouse and public dealings' },
  { number: 8, ordinal: '8th', name: 'Ayur Bhava', themes: 'longevity, sudden events, obstacles, hidden matters and inheritance' },
  { number: 9, ordinal: '9th', name: 'Dharma Bhava', themes: 'fortune, the father, teachers, religion and long journeys' },
  { number: 10, ordinal: '10th', name: 'Karma Bhava', themes: 'career, status, authority and public achievement' },
  { number: 11, ordinal: '11th', name: 'Labha Bhava', themes: 'gains, income, elder siblings, friends and fulfilled desires' },
  { number: 12, ordinal: '12th', name: 'Vyaya Bhava', themes: 'expenses, losses, sleep, foreign lands and spiritual release' },
];

type LegacyPage = (typeof legacyPages)[number];

export type TransitPage = {
  slug: string;
  title: string;
  description: string;
  planet?: PlanetInfo;
  house?: HouseInfo;
  /** Hand-written article text, when one exists for this slug. */
  content?: string;
  /** For planet/house combinations without Yavanajataka data (e.g. Rahu). */
  legacy?: LegacyPage;
};

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function quote(planet: PlanetInfo, from: 'Ascendant' | 'Moon', house: number): string {
  const text = planet.yavanajataka[from]?.[String(house)] ?? '';
  return capitalise(text.trim()).replace(/[.;,]*$/, '.');
}

export const pageSlug = (planet: PlanetInfo, house: HouseInfo) =>
  `${planet.slug}-in-${house.ordinal}-house`;

function buildPages(): TransitPage[] {
  const pages: TransitPage[] = [];
  const legacyBySlug = new Map(legacyPages.map((p) => [p.slug, p]));

  for (const planet of PLANETS) {
    for (const house of HOUSES) {
      const slug = pageSlug(planet, house);
      const legacy = legacyBySlug.get(slug);
      legacyBySlug.delete(slug);
      pages.push({
        slug,
        planet,
        house,
        title: legacy?.title ?? `${planet.name} Transit in the ${house.ordinal} House: Effects & Gochara`,
        description:
          legacy?.description ??
          `What ${planet.name} transiting the ${house.ordinal} house means for ${house.themes}, with the classical Yavanajataka results and Gochara rules from the Moon.`,
        content: legacy?.content,
      });
    }
  }

  // Hand-written pages with no matching data set (e.g. Rahu) stay as they are.
  for (const legacy of legacyBySlug.values()) {
    pages.push({ slug: legacy.slug, title: legacy.title, description: legacy.description, content: legacy.content, legacy });
  }
  return pages;
}

export const TRANSIT_PAGES: TransitPage[] = buildPages();

export const getTransitPage = (slug: string) => TRANSIT_PAGES.find((p) => p.slug === slug);
