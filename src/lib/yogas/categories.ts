// Category order and labels. Kept apart from the rules so the Yoga tab can draw its
// card without loading the rule engine until it is asked for.

import type { YogaCategory } from './types';

export const CATEGORY_ORDER: YogaCategory[] = ['Mahapurusha', 'Raja', 'Dhana', 'Lagna', 'Chandra', 'Surya', 'Nabhasa', 'Parivartana', 'Viparita', 'Neecha Bhanga', 'Jaimini', 'Named', 'Dvigraha', 'Stri', 'Pravrajya', 'Arishta'];

export const CATEGORY_INFO: Record<YogaCategory, { title: string; blurb: string }> = {
  Mahapurusha: { title: 'Pancha Mahapurusha', blurb: 'Mars, Mercury, Jupiter, Venus or Saturn dignified in a kendra.' },
  Raja: { title: 'Raja yogas', blurb: 'Combinations for status, authority and rise in life.' },
  Dhana: { title: 'Dhana yogas', blurb: 'Combinations for wealth and income.' },
  Lagna: { title: 'Ascendant-specific yogas', blurb: 'Bhavartha Ratnakara’s rules that apply only to this rising sign.' },
  Chandra: { title: 'Moon yogas', blurb: 'Formed by planets around the Moon.' },
  Surya: { title: 'Sun yogas', blurb: 'Formed by planets around the Sun.' },
  Nabhasa: { title: 'Nabhasa yogas', blurb: 'Patterns made by how the seven planets are spread across the chart.' },
  Parivartana: { title: 'Parivartana (exchange) yogas', blurb: 'Two lords in each other’s signs.' },
  Viparita: { title: 'Viparita Raja yogas', blurb: 'Lords of the 6th, 8th and 12th placed in those same houses.' },
  'Neecha Bhanga': { title: 'Neecha Bhanga', blurb: 'Debilitated planets whose fall is cancelled.' },
  Jaimini: { title: 'Jaimini yogas', blurb: 'From chara karakas, Arudha padas and special lagnas.' },
  Named: { title: 'Other named yogas', blurb: 'Classical named combinations from BPHS and Phaladeepika.' },
  Dvigraha: { title: 'Two planets together (Dvigraha)', blurb: 'Varahamihira’s readings of each pair of planets sharing a sign (Brihat Jataka ch. 14).' },
  Stri: { title: 'Women’s chart (Stri Jataka)', blurb: 'Brihat Jataka ch. 24, read when the chart is marked as a woman’s.' },
  Pravrajya: { title: 'Pravrajya (renunciation) yogas', blurb: 'Pointers to a spiritual or renunciate path.' },
  Arishta: { title: 'Challenging yogas', blurb: 'Combinations that show difficulty, with their cancellations.' },
};
