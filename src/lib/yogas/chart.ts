// The chart as the yoga rules see it: whole-sign houses from the Lagna, the seven
// planets plus Rahu and Ketu, and the helpers every classical rule is written in
// (lords, aspects, dignity, benefic/malefic, strength). Pure TypeScript: it reads
// the chart object the site already has, so it runs in the browser and in tests.

export const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'] as const;
export const SEVEN = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const;
export const NINE = [...SEVEN, 'Rahu', 'Ketu'] as const;
export type Graha = typeof NINE[number];
export type Seven = typeof SEVEN[number];

/** Lord of each sign, Aries..Pisces. */
export const SIGN_LORD: Seven[] = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const OWN: Record<Seven, number[]> = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };
/** Exaltation sign and deepest degree (BPHS ch. 3). */
export const EXALT: Record<Seven, [number, number]> = { Sun: [0, 10], Moon: [1, 3], Mars: [9, 28], Mercury: [5, 15], Jupiter: [3, 5], Venus: [11, 27], Saturn: [6, 20] };
/** Moolatrikona sign and degree range (BPHS ch. 3). */
const MOOLA: Record<Seven, [number, number, number]> = { Sun: [4, 0, 20], Moon: [1, 3, 30], Mars: [0, 0, 12], Mercury: [5, 15, 20], Jupiter: [8, 0, 10], Venus: [6, 0, 15], Saturn: [10, 0, 20] };
/** Natural friendships (BPHS ch. 3). Anything not listed as friend or enemy is neutral. */
const NAT_FRIENDS: Record<Seven, Seven[]> = { Sun: ['Moon', 'Mars', 'Jupiter'], Moon: ['Sun', 'Mercury'], Mars: ['Sun', 'Moon', 'Jupiter'], Mercury: ['Sun', 'Venus'], Jupiter: ['Sun', 'Moon', 'Mars'], Venus: ['Mercury', 'Saturn'], Saturn: ['Mercury', 'Venus'] };
const NAT_ENEMIES: Record<Seven, Seven[]> = { Sun: ['Venus', 'Saturn'], Moon: [], Mars: ['Mercury'], Mercury: ['Moon'], Jupiter: ['Mercury', 'Venus'], Venus: ['Sun', 'Moon'], Saturn: ['Sun', 'Moon', 'Mars'] };
/** Combustion orbs in degrees from the Sun (retrograde orbs for Mercury and Venus in brackets in the texts). */
const COMBUST_ORB: Record<string, [number, number]> = { Moon: [12, 12], Mars: [17, 17], Mercury: [14, 12], Jupiter: [11, 11], Venus: [10, 8], Saturn: [15, 15] };
/** House where each planet has full directional strength (Dig bala). */
export const DIG_BALA_HOUSE: Record<Seven, number> = { Sun: 10, Mars: 10, Jupiter: 1, Mercury: 1, Moon: 4, Venus: 4, Saturn: 7 };

export const KENDRA = [1, 4, 7, 10];
export const TRIKONA = [1, 5, 9];
export const DUSTHANA = [6, 8, 12];
export const UPACHAYA = [3, 6, 10, 11];
export const PANAPHARA = [2, 5, 8, 11];
export const APOKLIMA = [3, 6, 9, 12];

export type Dignity = 'exalted' | 'moolatrikona' | 'own' | 'friend' | 'neutral' | 'enemy' | 'debilitated';

export interface PlanetState {
  name: Graha;
  longitude: number;
  sign: number;
  deg: number;
  house: number;
  retro: boolean;
  navamsa: number;
  drekkana: number;
}

export interface ShadbalaLike { totalRupas?: number; requiredRupas?: number }

export interface ChartInput {
  lagna?: { longitude?: number; rasi?: { index: number; degreesInSign?: number } } | null;
  positions?: { name: string; longitude: number; retrograde?: boolean; speed?: number }[];
  shadbala?: Record<string, ShadbalaLike> | null;
  specialLagnas?: {
    horaLagna?: { rasi?: { index: number } } | null;
    ghatiLagna?: { rasi?: { index: number } } | null;
    arudhaPadas?: { house: number; rasi: { index: number } | null }[] | null;
  } | null;
  yogaState?: { meta?: { sunrise?: string; sunset?: string; isDayBirth?: boolean } } | null;
  jd?: number;
  /** For the women's-chart rules (Brihat Jataka ch. 24). */
  sex?: 'female' | 'male';
}

/** Natural relationship of `a` towards `b` (BPHS ch. 3): 1 friend, 0 neutral, -1 enemy. */
export function naturalRelation(a: Seven, b: Seven): number {
  if (a === b) return 1;
  return NAT_FRIENDS[a].includes(b) ? 1 : NAT_ENEMIES[a].includes(b) ? -1 : 0;
}

export const norm360 = (a: number) => ((a % 360) + 360) % 360;
export const signName = (i: number) => SIGN_NAMES[((i % 12) + 12) % 12];
export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}
/** House number of `sign` counted from `fromSign` (same sign = 1). */
export const countFrom = (fromSign: number, sign: number) => ((sign - fromSign + 12) % 12) + 1;
/** Sign `n` houses from `fromSign` (n = 1 is the sign itself). */
export const signAt = (fromSign: number, n: number) => (fromSign + n - 1 + 120) % 12;
/** Parashari navamsa: 108 parts of 3°20', counted from Aries continuously. */
export const navamsaOf = (lon: number) => Math.floor(norm360(lon) / (30 / 9)) % 12;
/** Parashari drekkana: the sign itself, the 5th or the 9th from it. */
export const drekkanaOf = (lon: number) => { const s = Math.floor(norm360(lon) / 30); return (s + 4 * Math.floor((norm360(lon) % 30) / 10)) % 12; };

export function isSeven(name: string): name is Seven { return (SEVEN as readonly string[]).includes(name); }

export class YogaChart {
  readonly lagnaSign: number;
  readonly lagnaLon: number;
  readonly lagnaNavamsa: number;
  readonly p: Record<Graha, PlanetState>;
  /** Sun–Moon elongation 0–360 (0 = new Moon, 180 = full Moon). */
  readonly elongation: number;
  readonly shadbala: Record<string, ShadbalaLike> | null;
  readonly horaLagnaSign: number | null;
  readonly ghatiLagnaSign: number | null;
  readonly input: ChartInput;

  constructor(data: ChartInput) {
    if (!data?.lagna?.rasi || !Array.isArray(data.positions)) throw new Error('chart needs lagna and positions');
    this.input = data;
    this.lagnaSign = data.lagna.rasi.index;
    this.lagnaLon = data.lagna.longitude ?? this.lagnaSign * 30 + (data.lagna.rasi.degreesInSign ?? 15);
    this.lagnaNavamsa = navamsaOf(this.lagnaLon);
    const p = {} as Record<Graha, PlanetState>;
    for (const name of NINE) {
      const pos = data.positions.find(x => x.name === name);
      if (!pos) throw new Error(`chart is missing ${name}`);
      const lon = norm360(pos.longitude);
      const sign = Math.floor(lon / 30);
      p[name] = {
        name, longitude: lon, sign, deg: lon % 30, house: countFrom(this.lagnaSign, sign),
        retro: name === 'Rahu' || name === 'Ketu' ? true : !!(pos.retrograde ?? (pos.speed ?? 0) < 0),
        navamsa: navamsaOf(lon), drekkana: drekkanaOf(lon),
      };
    }
    this.p = p;
    this.elongation = norm360(p.Moon.longitude - p.Sun.longitude);
    this.shadbala = data.shadbala ?? null;
    this.horaLagnaSign = data.specialLagnas?.horaLagna?.rasi?.index ?? null;
    this.ghatiLagnaSign = data.specialLagnas?.ghatiLagna?.rasi?.index ?? null;
  }

  // ---- signs and houses -------------------------------------------------
  signOfHouse(h: number) { return signAt(this.lagnaSign, h); }
  lordOf(h: number): Seven { return SIGN_LORD[this.signOfHouse(h)]; }
  /** Houses (from the Lagna) that a planet rules. */
  housesRuled(planet: Graha): number[] {
    if (!isSeven(planet)) return [];
    return OWN[planet].map(s => countFrom(this.lagnaSign, s)).sort((a, b) => a - b);
  }
  occupants(sign: number, among: readonly Graha[] = SEVEN): Graha[] { return among.filter(n => this.p[n].sign === sign); }
  occupantsOfHouse(h: number, among: readonly Graha[] = SEVEN): Graha[] { return this.occupants(this.signOfHouse(h), among); }
  houseFrom(fromSign: number, planet: Graha) { return countFrom(fromSign, this.p[planet].sign); }
  together(a: Graha, b: Graha) { return a !== b && this.p[a].sign === this.p[b].sign; }
  /** Each planet in the other's sign. */
  exchanged(a: Graha, b: Graha) {
    return a !== b && isSeven(a) && isSeven(b) && SIGN_LORD[this.p[a].sign] === b && SIGN_LORD[this.p[b].sign] === a;
  }
  /** Mutual kendras: 1, 4, 7 or 10 apart (the same sign counts). */
  mutualKendra(a: number, b: number) { return KENDRA.includes(countFrom(a, b)); }
  mutualTrikona(a: number, b: number) { return TRIKONA.includes(countFrom(a, b)); }

  // ---- aspects -----------------------------------------------------------
  /** Parashari full aspect (graha drishti) of a planet on a sign: all 7th; Mars 4/8, Jupiter 5/9, Saturn 3/10. Nodes are not given aspects. */
  aspectsSign(planet: Graha, sign: number): boolean {
    if (planet === 'Rahu' || planet === 'Ketu') return false;
    const d = countFrom(this.p[planet].sign, sign);
    if (d === 7) return true;
    if (planet === 'Mars') return d === 4 || d === 8;
    if (planet === 'Jupiter') return d === 5 || d === 9;
    if (planet === 'Saturn') return d === 3 || d === 10;
    return false;
  }
  aspects(a: Graha, b: Graha) { return a !== b && this.aspectsSign(a, this.p[b].sign); }
  mutualAspect(a: Graha, b: Graha) { return this.aspects(a, b) && this.aspects(b, a); }
  /** Planets (of the seven) in or aspecting a sign. */
  influencing(sign: number, among: readonly Graha[] = SEVEN): Graha[] { return among.filter(n => this.p[n].sign === sign || this.aspectsSign(n, sign)); }
  aspectersOf(planet: Graha, among: readonly Graha[] = SEVEN): Graha[] { return among.filter(n => n !== planet && this.aspects(n, planet)); }
  /** Conjoined with or aspected by. */
  associated(a: Graha, b: Graha) { return this.together(a, b) || this.aspects(b, a); }

  /** Jaimini rasi drishti (Upadesa Sutra 1.1.2-3): movable signs aspect fixed signs except the next one, fixed aspect movable except the previous one, dual signs aspect each other. */
  static rasiAspect(from: number, to: number): boolean {
    if (from === to) return false;
    const q = from % 3, r = to % 3; // 0 movable, 1 fixed, 2 dual
    if (q === 0) return r === 1 && to !== (from + 1) % 12;
    if (q === 1) return r === 0 && to !== (from + 11) % 12;
    return r === 2;
  }

  // ---- dignity ---------------------------------------------------------------
  isExalted(n: Graha) { return isSeven(n) && this.p[n].sign === EXALT[n][0]; }
  isDebilitated(n: Graha) { return isSeven(n) && this.p[n].sign === (EXALT[n][0] + 6) % 12; }
  isOwn(n: Graha) { return isSeven(n) && OWN[n].includes(this.p[n].sign); }
  isMoolatrikona(n: Graha) {
    if (!isSeven(n)) return false;
    const [s, a, b] = MOOLA[n];
    return this.p[n].sign === s && this.p[n].deg >= a && this.p[n].deg < b;
  }
  /** Exalted, moolatrikona or in its own sign. */
  isDignified(n: Graha) { return this.isExalted(n) || this.isOwn(n) || this.isMoolatrikona(n); }
  ownsSign(n: Graha, sign: number) { return isSeven(n) && OWN[n].includes(sign); }
  /** Compound (natural + temporal) relationship of `a` towards `b`: 2 great friend … −2 great enemy. */
  relation(a: Graha, b: Graha): number {
    if (!isSeven(a) || !isSeven(b) || a === b) return 0;
    const nat = NAT_FRIENDS[a].includes(b) ? 1 : NAT_ENEMIES[a].includes(b) ? -1 : 0;
    const d = countFrom(this.p[a].sign, this.p[b].sign);
    const temp = [2, 3, 4, 10, 11, 12].includes(d) ? 1 : -1;
    return nat + temp;
  }
  dignity(n: Graha): Dignity {
    if (!isSeven(n)) return 'neutral';
    if (this.isExalted(n)) return 'exalted';
    if (this.isDebilitated(n)) return 'debilitated';
    if (this.isMoolatrikona(n)) return 'moolatrikona';
    if (this.isOwn(n)) return 'own';
    const r = this.relation(n, SIGN_LORD[this.p[n].sign]);
    return r > 0 ? 'friend' : r < 0 ? 'enemy' : 'neutral';
  }
  /** In exaltation, own sign, moolatrikona or a friend's sign. */
  isWellPlacedBySign(n: Graha) { const d = this.dignity(n); return d !== 'enemy' && d !== 'debilitated' && d !== 'neutral'; }
  isCombust(n: Graha): boolean {
    const orb = COMBUST_ORB[n];
    if (!orb) return false;
    const d = Math.abs(norm360(this.p[n].longitude - this.p.Sun.longitude));
    return Math.min(d, 360 - d) <= (this.p[n].retro ? orb[1] : orb[0]);
  }

  // ---- benefic / malefic -------------------------------------------------
  /** Waxing Moon (Shukla paksha). */
  get moonWaxing() { return this.elongation < 180; }
  /** Full or nearly full Moon: within two tithis of Purnima (156°–204° from the Sun). */
  get moonFull() { return this.elongation >= 156 && this.elongation <= 204; }
  /** Mercury is benefic unless it shares a sign with a natural malefic (BPHS ch. 34: it takes the nature of its associates). */
  get mercuryBenefic() { return !(['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'] as Graha[]).some(m => this.together('Mercury', m)); }
  isBenefic(n: Graha): boolean {
    if (n === 'Jupiter' || n === 'Venus') return true;
    if (n === 'Mercury') return this.mercuryBenefic;
    if (n === 'Moon') return this.moonWaxing;
    return false;
  }
  isMalefic(n: Graha) { return !this.isBenefic(n); }
  benefics(among: readonly Graha[] = SEVEN) { return among.filter(n => this.isBenefic(n)); }
  malefics(among: readonly Graha[] = SEVEN) { return among.filter(n => this.isMalefic(n)); }
  /** The natural benefics Jupiter, Venus and Mercury, used by the Moon-based yogas (the Moon is the reference there). */
  get gentle(): Graha[] { return (['Mercury', 'Jupiter', 'Venus'] as Graha[]).filter(n => n !== 'Mercury' || this.mercuryBenefic); }

  // ---- strength ----------------------------------------------------------------
  /** Shadbala as a share of the required rupas, if the chart carries it. */
  shadbalaRatio(n: Graha): number | null {
    const s = this.shadbala?.[n];
    if (!s || !s.totalRupas || !s.requiredRupas) return null;
    return s.totalRupas / s.requiredRupas;
  }
  /** Strong: Shadbala at or above the required rupas; without Shadbala, dignified or in a kendra/trikona while neither debilitated nor combust. */
  isStrong(n: Graha): boolean {
    const r = this.shadbalaRatio(n);
    if (r !== null) return r >= 1;
    if (this.isDebilitated(n) || this.isCombust(n)) return false;
    return this.isDignified(n) || KENDRA.includes(this.p[n].house) || TRIKONA.includes(this.p[n].house);
  }
  strengthNote(n: Graha): string {
    const r = this.shadbalaRatio(n);
    if (r !== null) return `Shadbala ${Math.round(r * 100)}% of required`;
    return this.isStrong(n) ? 'strong by sign and house' : 'weak by sign and house';
  }

  // ---- Jaimini -----------------------------------------------------------------
  /** Chara karakas, seven-karaka scheme: Sun..Saturn ranked by degrees within their signs (highest = Atmakaraka). */
  charaKarakas(): Seven[] {
    return [...SEVEN].sort((a, b) => this.p[b].deg - this.p[a].deg);
  }
  get atmakaraka() { return this.charaKarakas()[0]; }
  get amatyakaraka() { return this.charaKarakas()[1]; }
  get putrakaraka() { return this.charaKarakas()[4]; }
  /** Arudha pada of a house (BPHS ch. 29), taken from the chart's own Arudha padas when it has them: as far from the lord as the lord is from the house; if that is the house itself or the 7th from it, take the 10th from there. */
  arudha(h: number): number {
    const given = this.input.specialLagnas?.arudhaPadas?.find(a => a.house === h)?.rasi?.index;
    if (typeof given === 'number') return given;
    const houseSign = this.signOfHouse(h);
    const lordSign = this.p[SIGN_LORD[houseSign]].sign;
    const d = countFrom(houseSign, lordSign);
    let pada = signAt(lordSign, d);
    const fromHouse = countFrom(houseSign, pada);
    if (fromHouse === 1 || fromHouse === 7) pada = signAt(pada, 10);
    return pada;
  }

  // ---- descriptions --------------------------------------------------------------
  /** "Jupiter in Cancer (4th house, exalted)". */
  describe(n: Graha, opts: { house?: boolean; dignity?: boolean } = {}): string {
    const s = this.p[n];
    const bits: string[] = [];
    if (opts.house !== false) bits.push(`${ordinal(s.house)} house`);
    if (opts.dignity !== false) {
      const d = this.dignity(n);
      if (d === 'exalted' || d === 'debilitated' || d === 'own' || d === 'moolatrikona') bits.push(d === 'own' ? 'own sign' : d);
    }
    return `${n} in ${signName(s.sign)}${bits.length ? ` (${bits.join(', ')})` : ''}`;
  }
  lordLabel(h: number): string { return `${ordinal(h)} lord ${this.lordOf(h)}`; }
}

export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
