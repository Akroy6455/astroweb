import sweph from 'sweph';
import { sunRiseSet, usesPolarFallback, POLAR_NOTE } from './sunrise';
import path from 'path';
import fs from 'fs';
import { calculateAshtakavarga } from './ashtakavarga';
import { calculateShadbala } from './shadbala';
import { birthPeriod, calculateBhavaBala } from './bhavabala';
import { extractMLFeatures } from './ml_features';
import { calculateAwasthas, calculateVargaClassifications } from './awasthas';
import { calculateVimshottariDasha, calculateYoginiDasha, calculateJaminiCharDasha } from './dasha';
import { calculatePanchang } from './panchang';
import { evaluateYogaState } from './yoga_engine/engine';
import { calculateVimshopakBala } from './vimshopak';
import { calculateSpecialLagnas } from './special_lagnas';
import { generateDashaTimeSeries, DEFAULT_NDS_WEIGHTS } from './nds_engine';

// Robust ephemeris path resolution for both local dev and Vercel serverless
function findEphePath(): string {
  const candidates = [
    path.join(process.cwd(), 'ephe'),
    path.join(__dirname, '..', '..', 'ephe'),
    path.join(__dirname, '..', '..', '..', 'ephe'),
    path.join(__dirname, '..', '..', '..', '..', 'ephe'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  // Fallback to process.cwd() even if not found (sweph will use internal data)
  console.warn('Could not find ephe directory, tried:', candidates);
  return path.join(process.cwd(), 'ephe');
}

const ephePath = findEphePath();
sweph.set_ephe_path(ephePath + '/');

const PLANETS = [
  { id: sweph.constants.SE_SUN, name: 'Sun', short: 'Su' },
  { id: sweph.constants.SE_MOON, name: 'Moon', short: 'Mo' },
  { id: sweph.constants.SE_MARS, name: 'Mars', short: 'Ma' },
  { id: sweph.constants.SE_MERCURY, name: 'Mercury', short: 'Me' },
  { id: sweph.constants.SE_JUPITER, name: 'Jupiter', short: 'Ju' },
  { id: sweph.constants.SE_VENUS, name: 'Venus', short: 'Ve' },
  { id: sweph.constants.SE_SATURN, name: 'Saturn', short: 'Sa' },
  { id: sweph.constants.SE_URANUS, name: 'Uranus', short: 'Ur' },
  { id: sweph.constants.SE_NEPTUNE, name: 'Neptune', short: 'Ne' },
  { id: sweph.constants.SE_PLUTO, name: 'Pluto', short: 'Pl' },
  { id: sweph.constants.SE_MEAN_NODE, name: 'Rahu', short: 'Ra' },
  { id: 'KETU', name: 'Ketu', short: 'Ke' }, // Ketu is always 180 deg from Rahu
  { id: 'MANDI', name: 'Mandi', short: 'Md' },
  { id: 'GULIKA', name: 'Gulika', short: 'Gl' },
    { id: 'YAMAGHANTAK', name: 'Yamaghantak', short: 'Ym' },
    { id: 'DHOOMA', name: 'Dhooma', short: 'Dh' },
  { id: 'VYATIPATA', name: 'Vyatipata', short: 'Vy' },
  { id: 'PARIVESHA', name: 'Parivesha', short: 'Pa' },
  { id: 'INDRACHAPA', name: 'Indrachapa', short: 'In' },
  { id: 'UPAKETU', name: 'Upaketu', short: 'Uk' }
];

const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"
];

const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"
];

const NAKSHATRA_LORDS = [
  "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"
];

const NAKSHATRA_DEVTAS = [
  "Ashwini Kumaras", "Yama", "Agni", "Brahma", "Soma", "Rudra",
  "Aditi", "Brihaspati", "Nagas", "Pitris", "Bhaga", "Aryaman",
  "Savitri", "Vishwakarma", "Vayu", "Indra-Agni", "Mitra", "Indra",
  "Nirriti", "Apas", "Vishwedevas", "Vishnu", "Vasus", "Varuna",
  "Aja Ekapad", "Ahir Budhyana", "Pushan"
];

const DASHA_YEARS = [
  { planet: "Ketu", years: 7 },
  { planet: "Venus", years: 20 },
  { planet: "Sun", years: 6 },
  { planet: "Moon", years: 10 },
  { planet: "Mars", years: 7 },
  { planet: "Rahu", years: 18 },
  { planet: "Jupiter", years: 16 },
  { planet: "Saturn", years: 19 },
  { planet: "Mercury", years: 17 }
];

function getSubLord(nakIndex: number, degreesInNakshatra: number): string {
    let currentDegree = 0;
    let lordStartIndex = nakIndex % 9;
    
    for (let i = 0; i < 9; i++) {
        let currentLordIndex = (lordStartIndex + i) % 9;
        let lordSpan = (DASHA_YEARS[currentLordIndex].years / 120) * (360 / 27);
        currentDegree += lordSpan;
        if (degreesInNakshatra <= currentDegree) {
            return DASHA_YEARS[currentLordIndex].planet;
        }
    }
    return DASHA_YEARS[(lordStartIndex + 8) % 9].planet;
}

function getNakshatra(longitude: number) {
  // Total 360 degrees divided by 27 nakshatras = 13.333333 degrees per nakshatra
  const degreesPerNakshatra = 360 / 27;
  const index = Math.floor(longitude / degreesPerNakshatra);
  const remainder = longitude % degreesPerNakshatra;
  const pada = Math.floor(remainder / (degreesPerNakshatra / 4)) + 1;
  
  const lord = NAKSHATRA_LORDS[index % 9];
  const devta = NAKSHATRA_DEVTAS[index];
  const subLord = getSubLord(index, remainder);
  
  return { name: NAKSHATRAS[index], pada, index, lord, devta, subLord };
}

function getRasi(longitude: number) {
  const index = Math.floor(longitude / 30);
  const degreesInSign = longitude % 30;
  return { name: SIGNS[index], index, degreesInSign };
}

function getNavamsha(rasiIndex: number, degreesInSign: number) {
  // 1 Navamsha = 3 degrees 20 minutes = 3.3333... degrees = 30 / 9
  const navamshaPart = Math.floor(degreesInSign / (30 / 9)); 
  
  let startSignIndex = 0;
  if ([0, 4, 8].includes(rasiIndex)) startSignIndex = 0;     // Fire starts from Aries
  if ([1, 5, 9].includes(rasiIndex)) startSignIndex = 9;     // Earth starts from Capricorn
  if ([2, 6, 10].includes(rasiIndex)) startSignIndex = 6;    // Air starts from Libra
  if ([3, 7, 11].includes(rasiIndex)) startSignIndex = 3;    // Water starts from Cancer
  
  const navamshaIndex = (startSignIndex + navamshaPart) % 12;
  return { name: SIGNS[navamshaIndex], index: navamshaIndex, part: navamshaPart + 1 };
}

function getDivisionalSign(signIndex: number, degInSign: number, division: number): number {
  const isOdd = signIndex % 2 === 0; // 0-indexed: Aries(0)=odd(1st), Taurus(1)=even(2nd)
  const isMovable = [0, 3, 6, 9].includes(signIndex);
  const isFixed = [1, 4, 7, 10].includes(signIndex);
  const isFire = [0, 4, 8].includes(signIndex);
  const isEarth = [1, 5, 9].includes(signIndex);
  const isAir = [2, 6, 10].includes(signIndex);

  const part = Math.min(Math.floor(degInSign / (30 / division)), division - 1);

  switch (division) {
    case 1: return signIndex;

    case 2: { // Hora
      const h = degInSign < 15 ? 0 : 1;
      return isOdd ? (h === 0 ? 4 : 3) : (h === 0 ? 3 : 4);
    }

    case 3: { // Drekkana
      const offsets = [0, 4, 8];
      return (signIndex + offsets[part]) % 12;
    }

    case 4: { // Chaturthamsha
      let start = signIndex;
      if (isFixed) start = (signIndex + 3) % 12;
      else if (!isMovable) start = (signIndex + 6) % 12;
      return (start + part) % 12;
    }

    case 5: { // Panchamsha
      return (signIndex + part) % 12;
    }

    case 6: { // Shashthamsha
      const start = isOdd ? signIndex : (signIndex + 6) % 12;
      return (start + part) % 12;
    }

    case 7: { // Saptamsha
      const start = isOdd ? signIndex : (signIndex + 6) % 12;
      return (start + part) % 12;
    }

    case 8: { // Ashtamsha
      let start = 0;
      if (isMovable) start = 0;
      else if (isFixed) start = 8;
      else start = 4;
      return (start + part) % 12;
    }

    case 9: { // Navamsha
      let start = 0;
      if (isFire) start = 0;
      else if (isEarth) start = 9;
      else if (isAir) start = 6;
      else start = 3;
      return (start + part) % 12;
    }

    case 10: { // Dashamsha
      const start = isOdd ? signIndex : (signIndex + 8) % 12;
      return (start + part) % 12;
    }

    case 11: { // Rudramsha
      return (signIndex + part) % 12;
    }

    case 12: { // Dwadashamsha
      return (signIndex + part) % 12;
    }

    case 16: { // Shodashamsha
      let start = 0;
      if (isMovable) start = 0;
      else if (isFixed) start = 4;
      else start = 8;
      return (start + part) % 12;
    }

    case 20: { // Vimshamsha
      let start = 0;
      if (isMovable) start = 0;
      else if (isFixed) start = 8;
      else start = 4;
      return (start + part) % 12;
    }

    case 24: { // Chaturvimshamsha
      const start = isOdd ? 4 : 3;
      return (start + part) % 12;
    }

    case 27: { // Bhamsha / Nakshatramsha
      let start = 0;
      if (isFire) start = 0;
      else if (isEarth) start = 3;
      else if (isAir) start = 6;
      else start = 9;
      return (start + part) % 12;
    }

    case 30: { // Trimshamsha - unequal divisions
      if (isOdd) {
        if (degInSign < 5) return 0;
        if (degInSign < 10) return 10;
        if (degInSign < 18) return 8;
        if (degInSign < 25) return 2;
        return 6;
      } else {
        if (degInSign < 5) return 1;
        if (degInSign < 12) return 5;
        if (degInSign < 20) return 11;
        if (degInSign < 25) return 9;
        return 7;
      }
    }

    case 40: { // Khavedamsha
      const start = isOdd ? 0 : 6;
      return (start + part) % 12;
    }

    case 45: { // Akshavedamsha
      let start = 0;
      if (isMovable) start = 0;
      else if (isFixed) start = 4;
      else start = 8;
      return (start + part) % 12;
    }

    case 60: { // Shashtiamsha
      return (signIndex + part) % 12;
    }

    default: return signIndex;
  }
}


export function setAyanamshaMode(ayanamshaSettingStr: string | any, jd: number) {
   let ayanId = 'Raman';
   let offset = 0;
   try {
     const parsed = typeof ayanamshaSettingStr === 'string' ? JSON.parse(ayanamshaSettingStr) : ayanamshaSettingStr;
     if (parsed && typeof parsed === 'object') {
       ayanId = parsed.id || 'Raman';
       offset = parsed.offset || 0;
     } else {
       ayanId = ayanamshaSettingStr;
     }
   } catch {
     ayanId = ayanamshaSettingStr; 
   }
   
   if (ayanId === 'Tropical') {
     sweph.set_sid_mode(sweph.constants.SE_SIDM_USER, jd, 0);
     return;
   }
   
   let mode: number = sweph.constants.SE_SIDM_RAMAN;
   switch (ayanId) {
      case 'TrueCitra': mode = sweph.constants.SE_SIDM_TRUE_CITRA; break;
      case 'Lahiri': mode = sweph.constants.SE_SIDM_LAHIRI; break;
      case 'Pushya': mode = sweph.constants.SE_SIDM_TRUE_PUSHYA; break;
      case 'KP': mode = sweph.constants.SE_SIDM_KRISHNAMURTI; break;
      case 'SuryaSiddhanta': mode = sweph.constants.SE_SIDM_SURYASIDDHANTA; break;
      case 'UshaShashi': mode = sweph.constants.SE_SIDM_USHASHASHI; break;
      case 'Yukteshwar': mode = sweph.constants.SE_SIDM_YUKTESHWAR; break;
      case 'JNBhasin': mode = sweph.constants.SE_SIDM_JN_BHASIN; break;
      case 'Fagan': mode = sweph.constants.SE_SIDM_FAGAN_BRADLEY; break;
      case 'Deluce': mode = sweph.constants.SE_SIDM_DELUCE; break;
      case 'DjwhalKhul': mode = sweph.constants.SE_SIDM_DJWHAL_KHUL; break;
      case 'Aldebaran15': mode = sweph.constants.SE_SIDM_ALDEBARAN_15TAU; break;
      case 'GalCenter0': mode = sweph.constants.SE_SIDM_GALCENT_0SAG; break;
      case 'Hipparchos': mode = sweph.constants.SE_SIDM_HIPPARCHOS; break;
      case 'Sassanian': mode = sweph.constants.SE_SIDM_SASSANIAN; break;
      case 'Raman':
      default:
        mode = sweph.constants.SE_SIDM_RAMAN;
        break;
   }
   
   sweph.set_sid_mode(mode, 0, 0);
   if (offset !== 0) {
     const baseAyan = sweph.get_ayanamsa_ut(jd);
     sweph.set_sid_mode(sweph.constants.SE_SIDM_USER, jd, baseAyan + offset);
   }
}

export function calculateChart(year: number, month: number, day: number, hour: number, lat: number, lon: number, localDayOfWeek: number = 0, ayanamsha: string = 'Raman') {
  const jd = sweph.julday(year, month, day, hour, sweph.constants.SE_GREG_CAL);
  setAyanamshaMode(ayanamsha, jd);

  // hour should be UT hour
  
  const flag = sweph.constants.SEFLG_SIDEREAL | sweph.constants.SEFLG_SPEED;

  // Pre-calculate Mandi and Gulika JDs
  const rsmiRise = sweph.constants.SE_CALC_RISE | sweph.constants.SE_BIT_DISC_CENTER | sweph.constants.SE_BIT_NO_REFRACTION;
  const rsmiSet = sweph.constants.SE_CALC_SET | sweph.constants.SE_BIT_DISC_CENTER | sweph.constants.SE_BIT_NO_REFRACTION;
  
  // Find the most recent sunrise before birth time
    let scanJd = jd - 1.0;
    let prevSunriseJd = sunRiseSet(scanJd, rsmiRise, [lon, lat, 0]);
    let nextSunriseJd = sunRiseSet(prevSunriseJd + 0.1, rsmiRise, [lon, lat, 0]);
    
    for (let guard = 0; nextSunriseJd < jd && guard < 5; guard++) {
        prevSunriseJd = nextSunriseJd;
        nextSunriseJd = sunRiseSet(prevSunriseJd + 0.1, rsmiRise, [lon, lat, 0]);
    }

    // Now prevSunriseJd is the precise Vedic day start. Find the sunset for this Vedic day.
    const sunsetJd = sunRiseSet(prevSunriseJd + 0.1, rsmiSet, [lon, lat, 0]);

    let isDayTime = false;
    let segmentDuration = 0;
    let startJd = 0;

    if (jd < sunsetJd) {
       isDayTime = true;
       segmentDuration = (sunsetJd - prevSunriseJd) / 8;
       startJd = prevSunriseJd;
    } else {
       isDayTime = false;
       segmentDuration = (nextSunriseJd - sunsetJd) / 8;
       startJd = sunsetJd;
    }

    // Calculate exact local day of week at prevSunriseJd to ensure correct Vedic Day
    // Local Time at sunrise is approx prevSunriseJd + (lon / 15) / 24
    const approxLocalSunriseJd = prevSunriseJd + (lon / 360.0);
    // JD 0 was Monday (1.5 days offset to get 0=Sunday)
    const vedicDayOfWeek = Math.floor(approxLocalSunriseJd + 1.5) % 7;
  
    const gulikaDayIndex = [6, 5, 4, 3, 2, 1, 0];
    const gulikaNightIndex = [2, 1, 0, 6, 5, 4, 3];
    
    const yamaghantakDayIndex = [4, 3, 2, 1, 0, 6, 5];
    const yamaghantakNightIndex = [0, 6, 5, 4, 3, 2, 1];

    // Mandi is calculated at the middle of Saturn's segment (Gulika is the beginning)
    const gIndex = isDayTime ? gulikaDayIndex[vedicDayOfWeek] : gulikaNightIndex[vedicDayOfWeek];
    const yIndex = isDayTime ? yamaghantakDayIndex[vedicDayOfWeek] : yamaghantakNightIndex[vedicDayOfWeek];
    
    const gulikaJd = startJd + (gIndex * segmentDuration);
    const yamaghantakJd = startJd + (yIndex * segmentDuration);
    const mandiJd = startJd + ((gIndex + 0.5) * segmentDuration);
  
    const housesGulika = sweph.houses_ex(gulikaJd, flag, lat, lon, 'P');
    const gulikaLong = (housesGulika as any).points ? (housesGulika as any).points[0] : (housesGulika as any).data?.points[0] || 0;

    const housesYama = sweph.houses_ex(yamaghantakJd, flag, lat, lon, 'P');
    const yamaLong = (housesYama as any).points ? (housesYama as any).points[0] : (housesYama as any).data?.points[0] || 0;
  
    const housesMandi = sweph.houses_ex(mandiJd, flag, lat, lon, 'P');
    const mandiLong = (housesMandi as any).points ? (housesMandi as any).points[0] : (housesMandi as any).data?.points[0] || 0;

  const positions: any[] = [];

  for (const p of PLANETS) {
    if (['KETU', 'MANDI', 'GULIKA', 'YAMAGHANTAK', 'DHOOMA', 'VYATIPATA', 'PARIVESHA', 'INDRACHAPA', 'UPAKETU'].includes(p.id as string)) {
      let calcLong = 0;
      let speed = 0;
      let retrograde = false;

      if (p.id === 'KETU') {
        const rahu = positions.find(pos => pos.name === 'Rahu');
        if (rahu) {
          calcLong = (rahu.longitude + 180) % 360;
          speed = rahu.speed;
          retrograde = rahu.retrograde;
        }
      } else if (p.id === 'MANDI') {
        calcLong = mandiLong;
      } else if (p.id === 'GULIKA') {
          calcLong = gulikaLong;
        } else if (p.id === 'YAMAGHANTAK') {
          calcLong = yamaLong;
        } else {
        const sun = positions.find(pos => pos.name === 'Sun');
        if (sun) {
          const dhooma = (sun.longitude + 133.333333) % 360;
          const vyatipata = (360 - dhooma) % 360;
          const parivesha = (vyatipata + 180) % 360;
          const indrachapa = (360 - parivesha) % 360;
          
          if (p.id === 'DHOOMA') calcLong = dhooma;
          if (p.id === 'VYATIPATA') calcLong = vyatipata;
          if (p.id === 'PARIVESHA') calcLong = parivesha;
          if (p.id === 'INDRACHAPA') calcLong = indrachapa;
          if (p.id === 'UPAKETU') calcLong = (indrachapa + 16.666666) % 360;
          
          speed = sun.speed;
          retrograde = sun.retrograde;
        }
      }

      const rasi = getRasi(calcLong);
      const nakshatra = getNakshatra(calcLong);
      const navamsha = getNavamsha(rasi.index, rasi.degreesInSign);
      positions.push({
        ...p,
        longitude: calcLong,
        speed,
        retrograde,
        rasi,
        nakshatra,
        navamsha
      });
      continue;
    }

    const res = sweph.calc_ut(jd, p.id as number, flag);
    const longitude = res.data[0];
    const latitude = res.data[1]; // decides the winner of a planetary war (Shadbala Yuddha bala)
    const speed = res.data[3];
    const retrograde = speed < 0;

    const rasi = getRasi(longitude);
    const nakshatra = getNakshatra(longitude);
    const navamsha = getNavamsha(rasi.index, rasi.degreesInSign);

    positions.push({
      ...p,
      longitude,
      latitude,
      speed,
      retrograde,
      rasi,
      nakshatra,
      navamsha
    });
  }

  // Calculate Ascendant (Lagna)
  const houses = sweph.houses_ex(jd, flag, lat, lon, 'P');
  const housePoints = (houses as any).points || (houses as any).data?.points;
  const ascLongitude = housePoints ? housePoints[0] : 0;
  // Placidus cusps (sidereal), for the KP significators in the marriage timing
  const placidusCusps: number[] | undefined = (houses as any).houses || (houses as any).data?.houses;
  // Jupiter's sign every 15 days for 100 years, kept only where it changes: the Bhrigu Nandi Nadi
  // times events by Jupiter reaching the signs of the natal planets
  const jupiterIngresses: { jd: number; sign: number }[] = [];
  try {
    let last = -1;
    for (let t = jd; t < jd + 100 * 365.25; t += 15) {
      const s = Math.floor(sweph.calc_ut(t, sweph.constants.SE_JUPITER, flag).data[0] / 30) % 12;
      if (s !== last) { jupiterIngresses.push({ jd: Math.round(t * 10) / 10, sign: s }); last = s; }
    }
  } catch { /* left out */ }
  
  let lagna = null;
  let d9Lagna = null;
  if (ascLongitude) {
     const ascRasi = getRasi(ascLongitude);
     const ascNakshatra = getNakshatra(ascLongitude);
     const ascNavamsha = getNavamsha(ascRasi.index, ascRasi.degreesInSign);
     
     lagna = { name: 'Lagna', short: 'As', longitude: ascLongitude, speed: 0, retrograde: false, rasi: ascRasi, nakshatra: ascNakshatra, navamsha: ascNavamsha };
     d9Lagna = { name: 'D9 Lagna', short: 'As', longitude: 0, speed: 0, retrograde: false, rasi: ascNavamsha, nakshatra: ascNakshatra, navamsha: ascNavamsha };
  }

  // Map planets to houses based on Lagna (whole sign house system for D1)
  const housesMap = Array.from({length: 12}, (_, i) => ({
    house: i + 1,
    signIndex: lagna ? (lagna.rasi.index + i) % 12 : i,
    planets: [] as any[]
  }));

  // Map planets to houses based on D9 Lagna (whole sign house system for D9)
  const d9HousesMap = Array.from({length: 12}, (_, i) => ({
    house: i + 1,
    signIndex: d9Lagna ? (d9Lagna.rasi.index + i) % 12 : i,
    planets: [] as any[]
  }));

  const avPosMap: any = { Lagna: lagna ? lagna.rasi.index : 0 };

  for (const pos of positions) {
    // D1 mapping
    const houseIndex = housesMap.findIndex(h => h.signIndex === pos.rasi.index);
    if (houseIndex !== -1) {
      housesMap[houseIndex].planets.push(pos);
    }
    // D9 mapping
    const d9HouseIndex = d9HousesMap.findIndex(h => h.signIndex === pos.navamsha.index);
    if (d9HouseIndex !== -1) {
      d9HousesMap[d9HouseIndex].planets.push(pos);
    }
    // AV mapping
    if (['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].includes(pos.name)) {
      avPosMap[pos.name] = pos.rasi.index;
    }
  }

  // Compute all divisional charts
  const DIVISIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 20, 24, 27, 30, 40, 45, 60];
  const divisionalCharts: Record<string, { lagna: any, houses: any[] }> = {};

  for (const div of DIVISIONS) {
    let divLagna = null;
    if (lagna) {
      const divLagnaSignIdx = getDivisionalSign(lagna.rasi.index, lagna.rasi.degreesInSign, div);
      divLagna = { name: `D${div} Lagna`, short: 'As', rasi: { name: SIGNS[divLagnaSignIdx], index: divLagnaSignIdx } };
    }

    const divHouses = Array.from({length: 12}, (_, i) => ({
      house: i + 1,
      signIndex: divLagna ? (divLagna.rasi.index + i) % 12 : i,
      planets: [] as any[]
    }));

    for (const pos of positions) {
      const divSign = getDivisionalSign(pos.rasi.index, pos.rasi.degreesInSign, div);
      const hIdx = divHouses.findIndex(h => h.signIndex === divSign);
      if (hIdx !== -1) {
        divHouses[hIdx].planets.push(pos);
      }
    }

    divisionalCharts[`D${div}`] = { lagna: divLagna, houses: divHouses };
  }

  const ashtakavarga = calculateAshtakavarga(avPosMap);

  // The MC is the 10th bhava madhya that Dig bala measures from (Raman)
  const shadbala = calculateShadbala(positions, lagna, jd, lat, lon, { mc: housePoints ? housePoints[1] : undefined });
  const awasthas = calculateAwasthas(positions, lagna, jd, lat, lon);
  // Bhava Bala (house strength): madhyas from the Asc and MC (Sripati), lords' Shadbala, aspects
  const bhavaBala = housePoints ? calculateBhavaBala({
    asc: ascLongitude, mc: housePoints[1], positions,
    shadbalaViras: Object.fromEntries(Object.entries(shadbala).map(([k, v]) => [k, v.totalViras])),
    period: birthPeriod(jd, lat, lon),
  }) : null;
  
  // Calculate Dasha
  const moon = positions.find((p: any) => p.name === 'Moon');
  let dasha: any[] = [];
  if (moon) {
    const hourInt = Math.floor(hour);
    const minInt = Math.floor((hour - hourInt) * 60);
    const secInt = Math.floor((hour - hourInt - minInt / 60) * 3600);
    const birthDate = new Date(Date.UTC(year, month - 1, day, hourInt, minInt, secInt));
    dasha = calculateVimshottariDasha(moon.longitude, birthDate, positions, housesMap);

    // Calculate Dasha Pravesh (transit at start of MD and AD)
    if (lagna) {
      const natalLagnaRasiIndex = lagna.rasi.index;
      const getPlanetId = (name: string) => PLANETS.find(p => p.name === name)?.id;

      for (const md of dasha) {
        const pId = getPlanetId(md.planet);
        if (pId !== undefined) {
          const dDate = new Date(md.start);
          const mdJd = sweph.julday(dDate.getUTCFullYear(), dDate.getUTCMonth() + 1, dDate.getUTCDate(), dDate.getUTCHours() + dDate.getUTCMinutes() / 60, sweph.constants.SE_GREG_CAL);
          let lon = 0;
          if (pId === 'KETU') {
             const rahuRes = sweph.calc_ut(mdJd, sweph.constants.SE_MEAN_NODE, flag);
             lon = (rahuRes.data[0] + 180) % 360;
          } else {
             const res = sweph.calc_ut(mdJd, pId as number, flag);
             lon = res.data[0];
          }
          const rasi = getRasi(lon);
          const nakshatra = getNakshatra(lon);
          const house = (rasi.index - natalLagnaRasiIndex + 12) % 12 + 1;
          md.pravesh = { rasi, nakshatra, house };
        }

        if (md.subPeriods) {
          for (const ad of md.subPeriods) {
            const adId = getPlanetId(ad.planet);
            if (adId !== undefined) {
              const adDate = new Date(ad.start);
              const adJd = sweph.julday(adDate.getUTCFullYear(), adDate.getUTCMonth() + 1, adDate.getUTCDate(), adDate.getUTCHours() + adDate.getUTCMinutes() / 60, sweph.constants.SE_GREG_CAL);
              let lon = 0;
              if (adId === 'KETU') {
                 const rahuRes = sweph.calc_ut(adJd, sweph.constants.SE_MEAN_NODE, flag);
                 lon = (rahuRes.data[0] + 180) % 360;
              } else {
                 const res = sweph.calc_ut(adJd, adId as number, flag);
                 lon = res.data[0];
              }
              const rasi = getRasi(lon);
              const nakshatra = getNakshatra(lon);
              const house = (rasi.index - natalLagnaRasiIndex + 12) % 12 + 1;
              ad.pravesh = { rasi, nakshatra, house };
            }
          }
        }
      }
    }
  }

  const sun = positions.find((p: any) => p.name === 'Sun');
  let panchang = null;
  if (sun && moon) {
    panchang = calculatePanchang(sun.longitude, moon.longitude, localDayOfWeek);
  }

  const timestampId = new Date().toISOString();
  const mlData = extractMLFeatures({ lagna, d9Lagna, positions, ashtakavarga, shadbala }, timestampId);

  const yogaState = evaluateYogaState(jd, lat, lon, lagna as any, positions as any, housesMap as any, awasthas);
  const vimshopakBala = calculateVimshopakBala(positions, divisionalCharts, yogaState);
  
  const specialLagnas = calculateSpecialLagnas(jd, lat, lon, positions, lagna, housesMap);
  
  // Calculate Varga Classifications
  const vargaClasses = calculateVargaClassifications(positions, divisionalCharts, shadbala, specialLagnas?.arudhaLagna, awasthas);
  // Merge varga classifications into awasthas
  for (const pName of Object.keys(awasthas)) {
    if (vargaClasses[pName]) {
      awasthas[pName].shadvarga = vargaClasses[pName].shadvarga;
      awasthas[pName].saptavarga = vargaClasses[pName].saptavarga;
      awasthas[pName].dasavarga = vargaClasses[pName].dasavarga;
      awasthas[pName].shodashvarga = vargaClasses[pName].shodashvarga;
    }
  }

  // NDS and Transit time series are now computed on-demand via calculateTaraNirnayData()
  // to avoid expensive computation on initial chart generation.

  
    // Map planets to Chalit Houses (Equal House system where Asc is mid-point of 1st house)
    const chalitHousesMap = Array.from({length: 12}, (_, i) => ({
      house: i + 1,
      signIndex: lagna ? (lagna.rasi.index + i) % 12 : i,
      planets: [] as any[]
    }));
    
    for (const pos of positions) {
      if (lagna) {
        let diff = (pos.longitude - ascLongitude + 360) % 360;
        diff = (diff + 15) % 360;
        const chalitHouse = Math.floor(diff / 30) + 1; // 1 to 12
        const houseIndex = chalitHousesMap.findIndex(h => h.house === chalitHouse);
        if (houseIndex !== -1) {
          chalitHousesMap[houseIndex].planets.push(pos);
        }
      }
    }
    
    return {
      jd,
      // Set when the Sun doesn't rise or set here that day (see sunrise.ts)
      ...(usesPolarFallback(jd, lon, lat) ? { notes: [POLAR_NOTE] } : {}),
    lagna,
    d9Lagna,
    positions,
    houses: housesMap,
    ...(placidusCusps?.length === 12 ? { cusps: placidusCusps } : {}),
    ...(jupiterIngresses.length ? { jupiterIngresses } : {}),
    d9Houses: d9HousesMap,
      chalitHouses: chalitHousesMap,
    ashtakavarga,
    shadbala,
    bhavaBala,
    vimshopakBala,
    awasthas,
    dasha,
    panchang,
    mlData,
    yogaState,
    divisionalCharts,
    specialLagnas
  };
}

/**
 * Computes Tara Nirnay data (NDS + Transit time series) on demand.
 * This is expensive and should only be called when the user explicitly requests it.
 */
export function calculateTaraNirnayData(chartData: any, customWeights?: any) {
  const { yogaState, positions, specialLagnas, awasthas, ashtakavarga, panchang, lagna, birthDate } = chartData;
  let dasha = chartData.dasha;
  
  const alSignIndex = specialLagnas?.arudhaLagna?.rasi?.index ?? 0;

  const weights = customWeights || DEFAULT_NDS_WEIGHTS;

  // Option 1: Base for Dasha and Navtara
  let baseNakIndex = panchang?.nakshatra?.index ?? 0;
  let dashaBasePoint = weights.dashaNavtaraBasePoint || 'Moon';
  let moonLongitude = positions.find((p: any) => p.name === 'Moon')?.longitude || 0;
  
  if (dashaBasePoint !== 'Moon' && birthDate && dashaBasePoint) {
      let baseLongitude = moonLongitude;
      if (['Kshema', 'Utpanna', 'Aadhana'].includes(dashaBasePoint)) {
          const shift = dashaBasePoint === 'Kshema' ? 3 : dashaBasePoint === 'Utpanna' ? 4 : 7;
          baseNakIndex = (baseNakIndex + shift) % 27;
          baseLongitude = (moonLongitude + shift * (360 / 27)) % 360;
      } else if (dashaBasePoint === 'Lagna') {
          baseLongitude = lagna.longitude;
          baseNakIndex = lagna.nakshatra.index;
      } else {
          const p = positions.find((p: any) => p.name === dashaBasePoint);
          if (p) {
              baseLongitude = p.longitude;
              baseNakIndex = p.nakshatra.index;
          }
      }
      const dateObj = new Date(birthDate);
      const { calculateVimshottariDasha } = require('./dasha');
      // re-calculate dasha!
      // calculateVimshottariDasha requires (moonLongitude, birthDate, positions, houses)
      dasha = calculateVimshottariDasha(baseLongitude, dateObj, positions, chartData.houses);
  }

  // Option 2: Ascendant for Lordship/Placements
  let localYogaState = yogaState;
  let lordshipBaseAscendant = weights.lordshipBaseAscendant || 'Lagna';
  if (lordshipBaseAscendant !== 'Lagna') {
      let basePlanet = null;
      if (lordshipBaseAscendant === 'Moon') basePlanet = positions.find((p: any) => p.name === 'Moon');
      else if (lordshipBaseAscendant === 'Sun') basePlanet = positions.find((p: any) => p.name === 'Sun');
      else basePlanet = positions.find((p: any) => p.name === lordshipBaseAscendant);
      
      if (basePlanet) {
          const newAscSignIndex = basePlanet.rasi.index;
          const newHouses: Record<number, any> = {};
          const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
          for (let i = 1; i <= 12; i++) {
              const signIndex = (newAscSignIndex + i - 1) % 12;
              const targetSign = signs[signIndex];
              const origHouseInfo = Object.values(yogaState.houses).find((h: any) => h.sign === targetSign) as any;
              newHouses[i] = { ...origHouseInfo, house: i };
          }
          localYogaState = { ...yogaState, houses: newHouses };
      }
  }

  let dashaTimeSeries: any[] = [];
  try {
    dashaTimeSeries = generateDashaTimeSeries(dasha, localYogaState, positions, alSignIndex, awasthas, weights, chartData.shadbala);
  } catch (e) {
    console.warn('NDS time series generation failed:', e);
  }

  let transitTimeSeries: any[] = [];
  try {
    if (dashaTimeSeries.length > 0 && ashtakavarga?.bav) {
      transitTimeSeries = generateMonthlyTransitTimeSeries(dashaTimeSeries, ashtakavarga, panchang, positions, lagna, baseNakIndex, chartData.jd);
    }
  } catch (e) {
    console.warn('Transit time series generation failed:', e);
  }

  return { dashaTimeSeries, transitTimeSeries };
}

export function generateMonthlyTransitTimeSeries(
  dashaTimeSeries: any[],
  ashtakavarga: any,
  panchang?: any,
  positions?: any[],
  lagna?: any,
  baseNakIndex: number = 0,
  /** Birth Julian day: adds secondary-progressed Sun, Moon, Venus and Mars to each point (marriage timing). */
  natalJd?: number
) {
  if (!dashaTimeSeries || dashaTimeSeries.length === 0 || !ashtakavarga?.bav) {
    return [];
  }

  const flag = sweph.constants.SEFLG_SIDEREAL | sweph.constants.SEFLG_SPEED;

  const points: any[] = [];
  
  const startDate = new Date(dashaTimeSeries[0].date);
  
  const periods = dashaTimeSeries.map((d: any, index: number) => {
     const nextDate = index < dashaTimeSeries.length - 1 
         ? new Date(dashaTimeSeries[index + 1].date)
         : new Date(startDate.getTime() + 120 * 365.25 * 24 * 60 * 60 * 1000);
     return {
         start: new Date(d.date).getTime(),
         end: nextDate.getTime(),
         mdPlanet: d.mdPlanet,
         adPlanet: d.adPlanet,
         pdPlanet: d.pdPlanet,
         baseNds: d.percentage
     };
  });

  const endDate = periods[periods.length - 1].end;
  let currentDateTs = startDate.getTime();

  const transitPlanets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const navtaraPlanets = [...transitPlanets, 'Rahu', 'Ketu'];
  const planetIds: Record<string, number> = {
    'Sun': sweph.constants.SE_SUN,
    'Moon': sweph.constants.SE_MOON,
    'Mars': sweph.constants.SE_MARS,
    'Mercury': sweph.constants.SE_MERCURY,
    'Jupiter': sweph.constants.SE_JUPITER,
    'Venus': sweph.constants.SE_VENUS,
    'Saturn': sweph.constants.SE_SATURN,
    'Rahu': sweph.constants.SE_TRUE_NODE,
    'Ketu': sweph.constants.SE_TRUE_NODE
  };

  const navtaraWeights = [1.0, 1.3, 0.8, 1.2, 0.8, 1.3, 0.7, 1.2, 1.4];
  const moonNakIndex = baseNakIndex;

  while (currentDateTs <= endDate) {
    const dDate = new Date(currentDateTs);
    const jd = sweph.julday(
      dDate.getUTCFullYear(),
      dDate.getUTCMonth() + 1,
      dDate.getUTCDate(),
      dDate.getUTCHours() + dDate.getUTCMinutes() / 60,
      sweph.constants.SE_GREG_CAL
    );

    const currentPlanetSigns: Record<string, number> = {};
    const currentPlanetNakshatras: Record<string, number> = {};
    const currentPlanetLongitudes: Record<string, number> = {};
    const currentPlanetSpeeds: Record<string, number> = {};

    let rahuLon = 0;
    let rahuSpeed = 0;

    for (const p of navtaraPlanets) {
      let lon = 0;
      let speed = 0;
      if (p === 'Ketu') {
        lon = (rahuLon + 180) % 360;
        speed = rahuSpeed;
      } else {
        const pId = planetIds[p];
        const res = sweph.calc_ut(jd, pId, flag);
        lon = res.data[0];
        speed = res.data[3];
        if (p === 'Rahu') {
          rahuLon = lon;
          rahuSpeed = speed;
        }
      }
      const signIndex = Math.floor(lon / 30) % 12;
      const nakIndex = Math.floor(lon / (360/27)) % 27;
      currentPlanetSigns[p] = signIndex;
      currentPlanetNakshatras[p] = nakIndex;
      currentPlanetLongitudes[p] = lon;
      currentPlanetSpeeds[p] = speed;
    }

    // Secondary progressions: one day after birth for each year of life
    const progressed: Record<string, number> = {};
    if (natalJd && jd > natalJd) {
      const progJd = natalJd + (jd - natalJd) / 365.2422;
      for (const p of ['Sun', 'Moon', 'Venus', 'Mars'] as const) {
        try { progressed[`p${p}`] = sweph.calc_ut(progJd, planetIds[p], flag).data[0]; } catch { /* left out */ }
      }
    }

    // Ashtakavarga Average (7 planets)
    let astMultipliersSum = 0;
    for (const p of transitPlanets) {
      let multiplier = 1.0;
      if (p === 'Moon') {
        multiplier = 1.0;
      } else {
        const bindus = ashtakavarga.bav[p] ? ashtakavarga.bav[p][currentPlanetSigns[p]] : 4;
        multiplier = 0.6 + (bindus * 0.1);
      }
      astMultipliersSum += multiplier;
    }
    const avgAshtakavargaMultiplier = astMultipliersSum / transitPlanets.length;

    // Navtara Average (9 planets)
    let navtaraMultipliersSum = 0;
    for (const p of navtaraPlanets) {
      let multiplier = 1.0;
      if (p === 'Moon') {
        multiplier = 1.0;
      } else {
        const pNak = currentPlanetNakshatras[p];
        const taraIndex = (pNak - moonNakIndex + 27) % 9;
        multiplier = navtaraWeights[taraIndex];
      }
      navtaraMultipliersSum += multiplier;
    }
    const avgNavtaraMultiplier = navtaraMultipliersSum / navtaraPlanets.length;

    const activePeriod = periods.find((p: any) => currentDateTs >= p.start && currentDateTs < p.end) || periods[periods.length - 1];
    
    const mdLord = activePeriod.mdPlanet;
    const adLord = activePeriod.adPlanet;
    const pdLord = activePeriod.pdPlanet;

    const isShuklaPaksha = panchang?.tithi?.index < 15;
    const moonMdAdMultiplier = isShuklaPaksha ? 1.2 : 0.9;

    // Ashtakavarga MD/AD
    let mdLordAstMultiplier = 1.0;
    let adLordAstMultiplier = 1.0;

    if (transitPlanets.includes(mdLord)) {
       if (mdLord === 'Moon') {
         mdLordAstMultiplier = moonMdAdMultiplier;
       } else {
         const mdSign = currentPlanetSigns[mdLord];
         const mdPoints = ashtakavarga.bav[mdLord][mdSign];
         mdLordAstMultiplier = 0.6 + (mdPoints * 0.1);
       }
    }
    if (transitPlanets.includes(adLord)) {
       if (adLord === 'Moon') {
         adLordAstMultiplier = moonMdAdMultiplier;
       } else {
         const adSign = currentPlanetSigns[adLord];
         const adPoints = ashtakavarga.bav[adLord][adSign];
         adLordAstMultiplier = 0.6 + (adPoints * 0.1);
       }
    }

    // Navtara MD/AD
    let mdLordNavtaraMultiplier = 1.0;
    let adLordNavtaraMultiplier = 1.0;
    
    if (navtaraPlanets.includes(mdLord)) {
       if (mdLord === 'Moon') {
         mdLordNavtaraMultiplier = moonMdAdMultiplier;
       } else {
         const mdNak = currentPlanetNakshatras[mdLord];
         const tara = (mdNak - moonNakIndex + 27) % 9;
         mdLordNavtaraMultiplier = navtaraWeights[tara];
       }
    }
    if (navtaraPlanets.includes(adLord)) {
       if (adLord === 'Moon') {
         adLordNavtaraMultiplier = moonMdAdMultiplier;
       } else {
         const adNak = currentPlanetNakshatras[adLord];
         const tara = (adNak - moonNakIndex + 27) % 9;
         adLordNavtaraMultiplier = navtaraWeights[tara];
       }
    }


    const ascIndex = lagna ? lagna.rasi.index : 0;
    const moonIndex = positions ? (positions.find(p => p.name === 'Moon')?.rasi?.index ?? 0) : 0;

    const getOwnedHouses = (planetName: string, refSignIndex: number) => {
      const ownedHouses = [];
      const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
      const signLords: Record<string, string> = {
        'Aries': 'Mars', 'Taurus': 'Venus', 'Gemini': 'Mercury', 'Cancer': 'Moon', 'Leo': 'Sun', 'Virgo': 'Mercury',
        'Libra': 'Venus', 'Scorpio': 'Mars', 'Sagittarius': 'Jupiter', 'Capricorn': 'Saturn', 'Aquarius': 'Saturn', 'Pisces': 'Jupiter'
      };
      for (let i = 0; i < 12; i++) {
        if (signLords[signs[i]] === planetName) {
          const houseNum = (i - refSignIndex + 12) % 12 + 1;
          ownedHouses.push(houseNum);
        }
      }
      return ownedHouses;
    };

    const advancedTriggers: Record<string, any> = {};
    for (const p of transitPlanets) { // Only 7 planets
      const ownedFromAsc = getOwnedHouses(p, ascIndex);
      const ownedFromMoon = getOwnedHouses(p, moonIndex);
      
      const isMaleficAsc = ownedFromAsc.includes(6) || ownedFromAsc.includes(8) || ownedFromAsc.includes(12);
      const isMaleficMoon = ownedFromMoon.includes(6) || ownedFromMoon.includes(8) || ownedFromMoon.includes(12);
      const isBeneficAsc = ownedFromAsc.includes(1) || ownedFromAsc.includes(5) || ownedFromAsc.includes(9);
      const isBeneficMoon = ownedFromMoon.includes(1) || ownedFromMoon.includes(5) || ownedFromMoon.includes(9);

      const transitSignIndex = currentPlanetSigns[p];
      const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
      const transitSignName = signs[transitSignIndex];

      const isExalted = (p === 'Sun' && transitSignName === 'Aries') || 
                        (p === 'Moon' && transitSignName === 'Taurus') || 
                        (p === 'Mars' && transitSignName === 'Capricorn') || 
                        (p === 'Mercury' && transitSignName === 'Virgo') || 
                        (p === 'Jupiter' && transitSignName === 'Cancer') || 
                        (p === 'Venus' && transitSignName === 'Pisces') || 
                        (p === 'Saturn' && transitSignName === 'Libra');

      const isDebilitated = (p === 'Sun' && transitSignName === 'Libra') || 
                            (p === 'Moon' && transitSignName === 'Scorpio') || 
                            (p === 'Mars' && transitSignName === 'Cancer') || 
                            (p === 'Mercury' && transitSignName === 'Pisces') || 
                            (p === 'Jupiter' && transitSignName === 'Capricorn') || 
                            (p === 'Venus' && transitSignName === 'Virgo') || 
                            (p === 'Saturn' && transitSignName === 'Aries');

const signLords: Record<string, string> = {
        'Aries': 'Mars', 'Taurus': 'Venus', 'Gemini': 'Mercury', 'Cancer': 'Moon', 'Leo': 'Sun', 'Virgo': 'Mercury',
        'Libra': 'Venus', 'Scorpio': 'Mars', 'Sagittarius': 'Jupiter', 'Capricorn': 'Saturn', 'Aquarius': 'Saturn', 'Pisces': 'Jupiter'
      };
      const isOwn = signLords[transitSignName] === p;

      const houseFromAsc = (transitSignIndex - ascIndex + 12) % 12 + 1;
      const houseFromMoon = (transitSignIndex - moonIndex + 12) % 12 + 1;

      
      const in159Asc = houseFromAsc === 1 || houseFromAsc === 5 || houseFromAsc === 9;
      const in159Moon = houseFromMoon === 1 || houseFromMoon === 5 || houseFromMoon === 9;
      const in6812Asc = houseFromAsc === 6 || houseFromAsc === 8 || houseFromAsc === 12;
      const in6812Moon = houseFromMoon === 6 || houseFromMoon === 8 || houseFromMoon === 12;

      advancedTriggers[p] = {
        mAsc: (isMaleficAsc && (isExalted || in159Asc)) || (isBeneficAsc && (isDebilitated || in6812Asc)),
        mMoon: (isMaleficMoon && (isExalted || in159Moon)) || (isBeneficMoon && (isDebilitated || in6812Moon)),
        bAsc: (isBeneficAsc && (isExalted || isOwn || in159Asc)) || (isMaleficAsc && (isDebilitated || in6812Asc)),
        bMoon: (isBeneficMoon && (isExalted || isOwn || in159Moon)) || (isMaleficMoon && (isDebilitated || in6812Moon))
      };
  
    }

    points.push({
      date: dDate.toISOString(),
      baseNds: activePeriod.baseNds,
      avgMultiplier: avgAshtakavargaMultiplier,
      mdLordMultiplier: mdLordAstMultiplier,
      adLordMultiplier: adLordAstMultiplier,
      avgNavtaraMultiplier,
      mdLordNavtaraMultiplier,
      adLordNavtaraMultiplier,
      mdPlanet: mdLord,
      adPlanet: adLord,
      pdPlanet: pdLord,
      advancedTriggers,
      tSun: currentPlanetLongitudes['Sun'],
      tSunSpeed: currentPlanetSpeeds['Sun'],
      tMoon: currentPlanetLongitudes['Moon'],
      tMoonSpeed: currentPlanetSpeeds['Moon'],
      tMars: currentPlanetLongitudes['Mars'],
      tMarsSpeed: currentPlanetSpeeds['Mars'],
      tMercury: currentPlanetLongitudes['Mercury'],
      tMercurySpeed: currentPlanetSpeeds['Mercury'],
      tJupiter: currentPlanetLongitudes['Jupiter'],
      tJupiterSpeed: currentPlanetSpeeds['Jupiter'],
      tVenus: currentPlanetLongitudes['Venus'],
      tVenusSpeed: currentPlanetSpeeds['Venus'],
      tSaturn: currentPlanetLongitudes['Saturn'],
      tSaturnSpeed: currentPlanetSpeeds['Saturn'],
      tRahu: currentPlanetLongitudes['Rahu'],
      tRahuSpeed: currentPlanetSpeeds['Rahu'],
      tKetu: currentPlanetLongitudes['Ketu'],
      tKetuSpeed: currentPlanetSpeeds['Ketu'],
      ...progressed
    });

    currentDateTs += 15 * 24 * 60 * 60 * 1000;
  }

  return points;
}

export function generateAuspiciousTimeSeries(startDateISO: string, lat: number, lon: number, chartData: any, navtaraMoonSettings?: { enabled: boolean, weights: number[], taraEnabled?: boolean[] }, matrices?: any, durationDays?: number, navtaraPointsSettings?: { enabled: boolean, matrix: number[] }) {
  if (!chartData?.ashtakavarga?.bav) return [];

  const days = durationDays || 90;
  const points: any[] = [];
  const startDate = new Date(startDateISO);
  let currentDateTs = startDate.getTime();
  const endDateTs = currentDateTs + (days * 24 * 60 * 60 * 1000); 

  const transitPlanets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const planetIds: Record<string, number> = {
    'Sun': sweph.constants.SE_SUN,
    'Moon': sweph.constants.SE_MOON,
    'Mars': sweph.constants.SE_MARS,
    'Mercury': sweph.constants.SE_MERCURY,
    'Jupiter': sweph.constants.SE_JUPITER,
    'Venus': sweph.constants.SE_VENUS,
    'Saturn': sweph.constants.SE_SATURN
  };

  const natalMoonPos = chartData.positions.find((p: any) => p.name === 'Moon');
  const natalLagnaPos = chartData.lagna;

  const natalMoonNakIndex = natalMoonPos?.nakshatra?.index ?? 0;
  const natalLagnaNakIndex = natalLagnaPos?.nakshatra?.index ?? 0;

  const getNavataraMultiplier = (transitNakIndex: number, natalNakIndex: number) => {
    if (navtaraMoonSettings && !navtaraMoonSettings.enabled) return 1;
    const dist = (transitNakIndex - natalNakIndex + 27) % 27;
    const navatara = dist % 9;
    if (navtaraMoonSettings && navtaraMoonSettings.enabled && navtaraMoonSettings.weights) {
      return navtaraMoonSettings.weights[navatara];
    }
    switch(navatara) {
      case 0: return 1;    // Janma
      case 1: return 1.8;  // Sampat
      case 2: return 0.8;  // Vipat
      case 3: return 1.4;  // Kshema
      case 4: return 0.6;  // Pratyari
      case 5: return 1.6;  // Sadhak
      case 6: return 0.1;  // Naidhana
      case 7: return 1.8;  // Mitra
      case 8: return 2.2;  // Parama Mitra
      default: return 1;
    }
  };

  const flag = sweph.constants.SEFLG_SIDEREAL;
  const ayanamsha = sweph.get_ayanamsa_ut(sweph.julday(startDate.getUTCFullYear(), startDate.getUTCMonth() + 1, startDate.getUTCDate(), 0, sweph.constants.SE_GREG_CAL));

  while (currentDateTs <= endDateTs) {
    const date = new Date(currentDateTs);
    const jd = sweph.julday(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      date.getUTCDate(),
      date.getUTCHours() + date.getUTCMinutes() / 60,
      sweph.constants.SE_GREG_CAL
    );

    let totalScore = 0;
      const breakdown: any = {};

      for (const p of transitPlanets) {
        const calc = sweph.calc_ut(jd, planetIds[p], flag);
        const long = calc.data[0];
        const rasiIndex = Math.floor(long / 30);
        
                let bavPoints = chartData.ashtakavarga.bav[p][rasiIndex] || 0;
        const nakIndex = Math.floor(long / (360 / 27));
        
        let navtaraPts = 0;
        if (navtaraPointsSettings?.enabled) {
           const natalPlanets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
           for (const np of natalPlanets) {
              const natalPos = chartData.positions.find((pos: any) => pos.name === np);
              if (natalPos && natalPos.nakshatra) {
                 const natalNakIndex = natalPos.nakshatra.index;
                 const dist = (nakIndex - natalNakIndex + 27) % 27;
                 const navatara = dist % 9;
                 navtaraPts += navtaraPointsSettings.matrix[navatara];
              }
           }
        }
        
        let score = bavPoints + navtaraPts;

        let mult = 1;

        if (p === 'Moon' && navtaraMoonSettings?.enabled && navtaraMoonSettings.weights) {
           const dist = (nakIndex - natalMoonNakIndex + 27) % 27;
           const navatara = dist % 9;
           if (!navtaraMoonSettings.taraEnabled || navtaraMoonSettings.taraEnabled[navatara]) {
               mult *= navtaraMoonSettings.weights[navatara];
           }
        }

        if (matrices?.moonMatrixEnabled && matrices.moonMatrix && matrices.moonMatrix[p]) {
           if (!matrices.moonMatrixPlanetsEnabled || matrices.moonMatrixPlanetsEnabled[p]) {
              const dist = (nakIndex - natalMoonNakIndex + 27) % 27;
              const navatara = dist % 9;
              if (!matrices.moonMatrixTaraEnabled || matrices.moonMatrixTaraEnabled[navatara]) {
                  mult *= matrices.moonMatrix[p][navatara];
              }
           }
        }

        if (matrices?.ownMatrixEnabled && matrices.ownMatrix) {
           if (!matrices.ownMatrixPlanetsEnabled || matrices.ownMatrixPlanetsEnabled[p]) {
              const natalPos = chartData.positions.find((pos: any) => pos.name === p);
              const natalNakIndex = natalPos?.nakshatra?.index ?? 0;
              const dist = (nakIndex - natalNakIndex + 27) % 27;
              const navatara = dist % 9;
              if (!matrices.ownMatrixTaraEnabled || matrices.ownMatrixTaraEnabled[navatara]) {
                  mult *= matrices.ownMatrix[p][navatara];
              }
           }
        }

        // Matrix 3: Lagna Navatara — distance of transit planet from natal Lagna nakshatra
        if (matrices?.lagnaMatrixEnabled && matrices.lagnaMatrix && matrices.lagnaMatrix[p]) {
           if (!matrices.lagnaMatrixPlanetsEnabled || matrices.lagnaMatrixPlanetsEnabled[p]) {
              const dist = (nakIndex - natalLagnaNakIndex + 27) % 27;
              const navatara = dist % 9;
              if (!matrices.lagnaMatrixTaraEnabled || matrices.lagnaMatrixTaraEnabled[navatara]) {
                  mult *= matrices.lagnaMatrix[p][navatara];
              }
           }
        }

        score = score * mult;
        breakdown[p] = { bav: bavPoints, navtaraPts, mult, score, rasiIndex, nakIndex };

        totalScore += score;
      }

      // Lagna transit calculation
      const houses = sweph.houses_ex(jd, flag, lat, lon, 'P');
      const housePoints = (houses as any).points || (houses as any).data?.points;
      const ascLongitude = housePoints ? housePoints[0] : 0;
      const lagnaRasiIndex = Math.floor(ascLongitude / 30);
      const lagnaBavPoints = chartData.ashtakavarga.bav['Lagna'][lagnaRasiIndex] || 0;
              const lagnaNakIndex = Math.floor(ascLongitude / (360 / 27));
        
        let lagnaNavtaraPts = 0;
        if (navtaraPointsSettings?.enabled) {
           const natalPlanets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
           for (const np of natalPlanets) {
              const natalPos = chartData.positions.find((pos: any) => pos.name === np);
              if (natalPos && natalPos.nakshatra) {
                 const natalNakIndex = natalPos.nakshatra.index;
                 const dist = (lagnaNakIndex - natalNakIndex + 27) % 27;
                 const navatara = dist % 9;
                 lagnaNavtaraPts += navtaraPointsSettings.matrix[navatara];
              }
           }
        }
        
        let lagnaMult = 1;
      
      if (matrices?.moonMatrixEnabled && matrices.moonMatrix) {
         if (!matrices.moonMatrixPlanetsEnabled || matrices.moonMatrixPlanetsEnabled['Lagna']) {
            const dist = (lagnaNakIndex - natalMoonNakIndex + 27) % 27;
            const navatara = dist % 9;
            if (!matrices.moonMatrixTaraEnabled || matrices.moonMatrixTaraEnabled[navatara]) {
                lagnaMult *= matrices.moonMatrix['Lagna'][navatara];
            }
         }
      }

      if (matrices?.ownMatrixEnabled && matrices.ownMatrix) {
         if (!matrices.ownMatrixPlanetsEnabled || matrices.ownMatrixPlanetsEnabled['Lagna']) {
            const dist = (lagnaNakIndex - natalLagnaNakIndex + 27) % 27;
            const navatara = dist % 9;
            if (!matrices.ownMatrixTaraEnabled || matrices.ownMatrixTaraEnabled[navatara]) {
                lagnaMult *= matrices.ownMatrix['Lagna'][navatara];
            }
         }
      }

      // Matrix 3: Lagna Navatara for Lagna transit
      if (matrices?.lagnaMatrixEnabled && matrices.lagnaMatrix) {
         if (!matrices.lagnaMatrixPlanetsEnabled || matrices.lagnaMatrixPlanetsEnabled['Lagna']) {
            const dist = (lagnaNakIndex - natalLagnaNakIndex + 27) % 27;
            const navatara = dist % 9;
            if (!matrices.lagnaMatrixTaraEnabled || matrices.lagnaMatrixTaraEnabled[navatara]) {
                lagnaMult *= matrices.lagnaMatrix['Lagna'][navatara];
            }
         }
      }

      const lagnaScore = (lagnaBavPoints + lagnaNavtaraPts) * lagnaMult;
      breakdown['Lagna'] = { bav: lagnaBavPoints, navtaraPts: lagnaNavtaraPts, mult: lagnaMult, score: lagnaScore, rasiIndex: lagnaRasiIndex, nakIndex: lagnaNakIndex };
      
      totalScore += lagnaScore;

    points.push({
      time: date.toISOString(),
      score: Number(totalScore.toFixed(2)),
      breakdown
    });

    currentDateTs += 60 * 60 * 1000; // +1 hour
  }

  return points;
}
