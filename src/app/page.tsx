'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { getKundliData, getTaraNirnayData, fetchAyanamshaValues } from './actions';
import { resolvePlaceAction } from './placeActions';
import { recordSignedInAction } from './usageActions';
import { parseChartLink, type ChartLink } from '@/lib/chartLink';
import SiteIntro from '@/components/SiteIntro';
import Link from 'next/link';
import { isDayBirth } from '@/lib/sahamas';
import CustomQuestionBuilder from '@/components/CustomQuestionBuilder';
import { evaluateCustomQuestion } from '@/lib/customTiming';
import { decodeQuestion, withIds } from '@/lib/questionLink';
import type { CustomQuestion } from '@/lib/timing_engine';
import KundliChart from '@/components/KundliChart';
import SouthIndianChart from '@/components/SouthIndianChart';
import { calculateVedha, calculateLatta, Arrow } from '@/lib/vedhaLatta';
import NavamshaChakra from '@/components/NavamshaChakra';
import AspectMatrix from '@/components/AspectMatrix';
import ShadbalaAspectMatrix from '@/components/ShadbalaAspectMatrix';
import AshtakavargaChart from '@/components/AshtakavargaChart';
import AshtakavargaTable from '@/components/AshtakavargaTable';
import ShadbalaTable from '@/components/ShadbalaTable';
import BhavaBalaTable from '@/components/BhavaBalaTable';
import HouseActivationChart from '@/components/HouseActivationChart';
import VimshopakTable from '@/components/VimshopakTable';
import TransitTab from '@/components/TransitTab';
import AwasthasTable from '@/components/AwasthasTable';
import SpecialLagnasTable from '@/components/SpecialLagnasTable';
import YogTab from '@/components/YogTab';
import DashaChart from '@/components/DashaChart';
import TransitChart from '@/components/TransitChart';
import TransitMultiplierChart from '@/components/TransitMultiplierChart';
import TransitBreakdownTable from '@/components/TransitBreakdownTable';
import TimingSettings from '@/components/TimingSettings';
import MarriageTimingPanel from '@/components/MarriageTimingPanel';
import { calculateTimingOfEvents } from '@/lib/timing_engine';
import TaraNirnaySettings from '@/components/TaraNirnaySettings';
import { generateDashaTimeSeries, DEFAULT_NDS_WEIGHTS, NDSWeights } from '@/lib/nds_engine';
import { DashaTab } from '@/components/DashaTab';
import PanchangTab from '@/components/PanchangTab';
import MuhurtaTab from '@/components/MuhurtaTab';
import { getVargaDevta, getDivisionalSign, getDivSignName, getD60Nature } from '@/lib/vargaDevtas';
import { Settings, Save, LayoutTemplate, Grid3X3, BarChart, Clock, Moon, Sparkles, Database, TrendingUp, List, X, Trash2, CalendarCheck } from 'lucide-react';
import type { calculateChart } from '@/lib/astrology';
import type { PlanetPosition } from '@/lib/yoga_engine/types';
import LocationAutocomplete from '@/components/LocationAutocomplete';
import DateSelect from '@/components/DateSelect';
import ThemeSwitcher from '@/components/ThemeSwitcher';
import ThemeToggle from '@/components/ThemeToggle';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { useLanguage } from '@/contexts/LanguageContext';
import ExportTimeline from '@/components/ExportTimeline';
import { formatDMS } from '@/lib/utils';

// Firebase Client Imports
import { auth, db, googleProvider } from '@/lib/firebaseClient';
import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, setDoc, deleteDoc, onSnapshot, serverTimestamp, increment } from 'firebase/firestore';

const DIVISIONAL_CHARTS_INFO = [
  { key: 'D1', name: 'Rashi Chart', division: 1, meaning: 'Main birth chart; overall life, personality, destiny' },
  { key: 'D2', name: 'Hora', division: 2, meaning: 'Wealth, financial strength, food, family resources' },
  { key: 'D3', name: 'Drekkana', division: 3, meaning: 'Siblings, courage, initiative, co-borns' },
  { key: 'D4', name: 'Chaturthamsha', division: 4, meaning: 'Property, home, fixed assets, fortune from residence' },
  { key: 'D5', name: 'Panchamsha', division: 5, meaning: 'Power, fame, authority, spiritual merit' },
  { key: 'D6', name: 'Shashthamsha', division: 6, meaning: 'Diseases, enemies, obstacles, health struggles' },
  { key: 'D7', name: 'Saptamsha', division: 7, meaning: 'Children, fertility, lineage' },
  { key: 'D8', name: 'Ashtamsha', division: 8, meaning: 'Longevity, sudden events, hidden karma' },
  { key: 'D9', name: 'Navamsha', division: 9, meaning: 'Marriage, spouse, dharma, inner strength; most important after D1' },
  { key: 'D10', name: 'Dashamsha', division: 10, meaning: 'Career, profession, reputation, achievements' },
  { key: 'D11', name: 'Rudramsha / Labhamsha', division: 11, meaning: 'Gains, fulfillment, elder siblings' },
  { key: 'D12', name: 'Dwadashamsha', division: 12, meaning: 'Parents, ancestral karma, heredity' },
  { key: 'D16', name: 'Shodashamsha', division: 16, meaning: 'Vehicles, comforts, luxuries, happiness' },
  { key: 'D20', name: 'Vimshamsha', division: 20, meaning: 'Spirituality, mantra siddhi, worship' },
  { key: 'D24', name: 'Chaturvimshamsha', division: 24, meaning: 'Education, learning capacity, scriptures' },
  { key: 'D27', name: 'Bhamsha / Nakshatramsha', division: 27, meaning: 'Strengths, weaknesses, inner abilities' },
  { key: 'D30', name: 'Trimshamsha', division: 30, meaning: 'Misfortunes, evils, hidden suffering' },
  { key: 'D40', name: 'Khavedamsha', division: 40, meaning: 'Maternal lineage karma, auspiciousness' },
  { key: 'D45', name: 'Akshavedamsha', division: 45, meaning: 'Paternal lineage karma, character' },
  { key: 'D60', name: 'Shashtyamsha', division: 60, meaning: 'Deep past-life karma; extremely important in classical astrology' },
];

/** The chart returned by getKundliData (calculateChart's result, sent as JSON). */
type ChartData = ReturnType<typeof calculateChart> & { birthDate?: string };
type ChartPosition = ChartData['positions'][number];
type TaraNirnayResult = Awaited<ReturnType<typeof getTaraNirnayData>>;

/** A birth profile saved locally or in Firestore (users/{uid}/profiles). */
type SavedProfile = {
  name: string;
  query?: string;
  notes?: string;
  date: string;
  time: string;
  lat: string;
  lon: string;
  tzOffset?: string;
  ianaTz?: string;
  locationLabel?: string;
};

/** A row of the planet details table: the Lagna or a planet. */
type DetailsRow = Pick<ChartPosition, 'name' | 'longitude' | 'speed' | 'rasi' | 'nakshatra'> & {
  id?: string;
  isLagna?: boolean;
  retrograde?: boolean;
};

type AyanamshaSetting = { id: string; offset: number; sign: number; deg: number; min: number; sec: number };

type ChartHouse = { house: number; signIndex: number; planets?: { name: string }[] };

/** Renumbers houses so `refName` (a planet, or "House N") becomes the 1st house. */
function rotateHouses<H extends ChartHouse>(houses: H[], refName: string): H[] {
  if (refName === 'Lagna' || refName === 'House 1') return houses;
  let targetSignIndex = -1;
  if (refName.startsWith('House ')) {
    const targetHouse = parseInt(refName.replace('House ', ''));
    const h = houses.find((h) => h.house === targetHouse);
    if (h) targetSignIndex = h.signIndex;
  } else {
    const h = houses.find((h) => h.planets?.some((p) => p.name === refName));
    if (h) targetSignIndex = h.signIndex;
  }
  if (targetSignIndex === -1) return houses;
  return houses.map((h) => ({ ...h, house: (h.signIndex - targetSignIndex + 12) % 12 + 1 }));
}

export default function Home() {
  const { t } = useLanguage();
  const [data, setData] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'D1' | 'Panchang' | 'Muhurta' | 'Divisional' | 'Chakra' | 'Ashtakavarga' | 'Strength' | 'Transit' | 'Awasthas' | 'Dasha' | 'TaraNirnay' | 'Uttar' | 'Yog' | 'JsonData'>('D1');
  const [isPrinting, setIsPrinting] = useState(false);
  const [savedProfiles, setSavedProfiles] = useState<SavedProfile[]>([]);
  const [savedTuningSettings, setSavedTuningSettings] = useState<{name: string, weights: NDSWeights}[]>([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showKundliListModal, setShowKundliListModal] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveQuery, setSaveQuery] = useState('');
  const [saveNotes, setSaveNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadedProfileMetadata, setLoadedProfileMetadata] = useState<{query?: string, notes?: string}>({});
  const [user, setUser] = useState<User | null>(null);
  const [isPremium, setIsPremium] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [activeChartLeft, setActiveChartLeft] = useState('D1');
  const [activeChartRight, setActiveChartRight] = useState('D9');
  const [referencePlanetLeft, setReferencePlanetLeft] = useState('Lagna');
  const [referencePlanetRight, setReferencePlanetRight] = useState('Lagna');
  // Birth date in the form (yyyy-MM-dd); submitted through DateSelect's hidden input
  const [birthDate, setBirthDate] = useState('2000-01-01');
  const [formLocation, setFormLocation] = useState({ lat: 25.78, lon: 87.48, ianaTz: 'Asia/Kolkata', label: 'Purnia, BR, IN' });
  const [ayanamsha, setAyanamsha] = useState<AyanamshaSetting>({ id: 'Raman', offset: 0, sign: 1, deg: 0, min: 0, sec: 0 });
  const [ayanamshaValues, setAyanamshaValues] = useState<Record<string, string>>({});
  // Vedha/Latta arrows on the charts. There is no toggle for them yet, so they stay off.
  const [showNatalVedha] = useState(false);
  const [showNatalLatta] = useState(false);
  const [showTransitVedha] = useState(false);
  const [showTransitLatta] = useState(false);
  const [chartStyle, setChartStyle] = useState<'North' | 'South'>('North');
  const [ndsWeights, setNdsWeights] = useState<NDSWeights>(DEFAULT_NDS_WEIGHTS);
  const [taraNirnayData, setTaraNirnayData] = useState<TaraNirnayResult | null>(null);
  // Built-in ids ('job', 'wealth', 'goodTime', ...) or 'custom:<id>' for a saved custom question
  const [timingQuestion, setTimingQuestion] = useState<string | null>(null);
  const [submittedTimingQuestion, setSubmittedTimingQuestion] = useState<string | null>(null);
  // Custom Question Builder: null = closed; editId = question being edited
  const [questionBuilder, setQuestionBuilder] = useState<{ editId?: string; fromLink?: boolean } | null>(null);
  // A custom question opened from a link (?cq=), e.g. one an AI designed. Shown
  // as 'linked' in the question list; not saved until the person chooses to.
  const [linkedQuestion, setLinkedQuestion] = useState<CustomQuestion | null>(null);
  const [linkedQuestionError, setLinkedQuestionError] = useState('');
  const [taraNirnayLoading, setTaraNirnayLoading] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const activeDashaTimeSeries = useMemo(() => {
    if (!taraNirnayData?.dashaTimeSeries || !data) return [];
    try {
      const alSignIndex = data.specialLagnas?.arudhaLagna?.rasi?.index ?? 0;
      return generateDashaTimeSeries(
        data.dasha, 
        data.yogaState, 
        data.positions, 
        alSignIndex, 
        data.awasthas,
        ndsWeights,
        data.shadbala
      );
    } catch (e) {
      console.error('Failed to regenerate NDS series:', e);
      return taraNirnayData?.dashaTimeSeries || [];
    }
  }, [data, ndsWeights, taraNirnayData?.dashaTimeSeries]);

  const customQuestions = useMemo(() => ndsWeights.customQuestions ?? [], [ndsWeights.customQuestions]);

  // A saved custom question, evaluated with the same rule engine as the AI tools
  const transitSeries = taraNirnayData?.transitTimeSeries;
  // The chart the House activation chart reads, kept stable so it recomputes only for a new chart
  const activationChart = useMemo(() => (data?.bhavaBala && data.lagna
    ? { jd: data.jd, lagna: data.lagna, positions: data.positions, bhavaBala: data.bhavaBala, ashtakavarga: data.ashtakavarga }
    : null), [data]);
  const customTimingResult = useMemo(() => {
    const isLinked = submittedTimingQuestion === 'linked';
    if ((!isLinked && !submittedTimingQuestion?.startsWith('custom:')) || !transitSeries || !data?.lagna) return null;
    const question = isLinked ? linkedQuestion : customQuestions.find((q) => `custom:${q.id}` === submittedTimingQuestion);
    if (!question) return null;
    try {
      return { question, ...evaluateCustomQuestion(transitSeries, { ...data, lagna: data.lagna }, question) };
    } catch (e) {
      console.error('Failed to evaluate custom question', e);
      return null;
    }
  }, [submittedTimingQuestion, transitSeries, data, customQuestions, linkedQuestion]);

  const timingModifiedTransitData = useMemo(() => {
    if (!transitSeries) return [];
    if (customTimingResult) return customTimingResult.points;
    if (!submittedTimingQuestion || !['job', 'wealth', 'goodTime', 'marriage'].includes(submittedTimingQuestion)) return transitSeries;
    if (!data?.lagna) return transitSeries;

    try {
      // Day or night birth (Sun above the horizon), for the Sahama-based rules.
      // Same test as the Transit tab's Sahamas and the AI tools.
      const sunLong = data.positions.find((p) => p.name === 'Sun')?.longitude;
      const isDay = sunLong !== undefined ? isDayBirth(sunLong, data.lagna.longitude) : true;

      // Default to DEFAULT_NDS_WEIGHTS.timingOptions if not present in ndsWeights
      const currentTimingOptions = ndsWeights.timingOptions || DEFAULT_NDS_WEIGHTS.timingOptions;
      if (!currentTimingOptions) return transitSeries;

      // Same chart, typed with the yoga engine's stricter sign names
      return calculateTimingOfEvents(
        transitSeries,
        data.positions as PlanetPosition[],
        data.lagna as PlanetPosition,
        isDay,
        currentTimingOptions,
        submittedTimingQuestion as 'job' | 'wealth' | 'goodTime' | 'marriage',
        { jd: data.jd, cusps: data.cusps, bhavaBala: data.bhavaBala, specialLagnas: data.specialLagnas, ashtakavarga: data.ashtakavarga, shadbala: data.shadbala }
      );
    } catch (e) {
      console.error("Failed to calculate timing of events", e);
      return transitSeries;
    }
  }, [transitSeries, submittedTimingQuestion, data, ndsWeights.timingOptions, customTimingResult]);

  const handleGenerateTaraNirnay = async (weights = ndsWeights) => {
    if (!data) return;
    setTaraNirnayLoading(true);
    try {
      const result = await getTaraNirnayData(data, weights);
      setTaraNirnayData(result);
    } catch (e) {
      console.error('Tara Nirnay generation failed:', e);
      alert('Failed to generate Tara Nirnay data: ' + (e instanceof Error ? e.message : 'Unknown error'));
    } finally {
      setTaraNirnayLoading(false);
    }
  };

  // Set by a chart link (?date=...&tab=...&q=...); applied once the chart is ready.
  const pendingChartLink = useRef<ChartLink | null>(null);
  // A Muhurta search carried by the chart link, handed to the Muhurta tab when it opens
  const [muhurtaLink, setMuhurtaLink] = useState<ChartLink['muhurta']>(undefined);

  useEffect(() => {
    if (!formRef.current) return;
    const nameInput = formRef.current.elements.namedItem('name') as HTMLInputElement;
    const timeInput = formRef.current.elements.namedItem('time') as HTMLInputElement;

    const link = parseChartLink(window.location.search);
    if (link) {
      // Opened from a chart link: fill in the birth details, then generate.
      (async () => {
        nameInput.value = link.name || 'Chart';
        setBirthDate(link.date);
        timeInput.value = link.time;

        let location: { lat: number; lon: number; ianaTz: string; label: string } | null = null;
        let placeProblem = link.place
          ? `Couldn't find "${link.place}". Pick the birth place below and press Generate Chart.`
          : 'This chart link has no birth place. Pick it below and press Generate Chart.';
        if (link.lat !== undefined && link.lon !== undefined) {
          let tz = link.tz;
          if (!tz) {
            try { tz = (await import('tz-lookup')).default(link.lat, link.lon); } catch { tz = undefined; }
          }
          location = { lat: link.lat, lon: link.lon, ianaTz: tz || 'UTC', label: link.place || `${link.lat}, ${link.lon}` };
        } else if (link.place) {
          try {
            const found = await resolvePlaceAction(link.place);
            if (found.ok) {
              const p = found.place;
              location = { lat: p.lat, lon: p.lon, ianaTz: p.tz, label: p.label };
            } else if (found.reason === 'ambiguous') {
              placeProblem = `"${link.place}" matches places in several countries (${found.candidates
                .map((c) => c.label).slice(0, 3).join('; ')}). Pick the birth place below and press Generate Chart.`;
            }
          } catch (e) {
            console.error('Chart link: place lookup failed', e);
          }
        }
        if (!location) {
          // Don't draw a chart for the wrong place: let the person pick it.
          setError(placeProblem);
          pendingChartLink.current = link;
          return;
        }
        setFormLocation(location);

        pendingChartLink.current = link;
        // Let the location state reach the hidden inputs before submitting
        setTimeout(() => formRef.current?.requestSubmit(), 100);
      })();
      return;
    }

    // Default: show the chart for right now
    const now = new Date();
    const dateStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    const timeStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ':' + String(now.getSeconds()).padStart(2, '0');

    if (!nameInput.value) nameInput.value = 'Current Transit';
    // The clock is only known in the browser, after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBirthDate(dateStr);
    timeInput.value = timeStr;

    // Auto-submit after a slight delay to allow refs and state to settle
    setTimeout(() => {
      formRef.current?.requestSubmit();
    }, 100);
  }, []);

  // Once a chart from a chart link is ready, open the requested tab
  // (generating Tara Nirnay first when that tab needs it).
  useEffect(() => {
    const link = pendingChartLink.current;
    if (!link || !data) return;
    pendingChartLink.current = null;
    if (!link.tab) return;
    if (link.muhurta) setMuhurtaLink(link.muhurta);
    setActiveTab(link.tab);
    if (link.tab === 'TaraNirnay' || link.tab === 'Uttar') {
      handleGenerateTaraNirnay(ndsWeights);
    }
    if (link.q) {
      setTimingQuestion(link.q);
      setSubmittedTimingQuestion(link.q);
    }
    if (link.cq) {
      const parsed = decodeQuestion(link.cq);
      if (parsed.ok) {
        setLinkedQuestion(withIds(parsed.question, 'linked'));
        setTimingQuestion('linked');
        setSubmittedTimingQuestion('linked');
      } else {
        setLinkedQuestionError(parsed.error);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  useEffect(() => {
    // Listen for Authentication 
    if (!auth) return;
    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      
      if (currentUser) {
        // Update user record
        const userRef = doc(db, 'users', currentUser.uid);
        await setDoc(userRef, {
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName,
          photoURL: currentUser.photoURL,
          createdAt: currentUser.metadata.creationTime,
          lastLogin: serverTimestamp(),
        }, { merge: true });
        // Daily active signed-in people (admin Usage page)
        currentUser.getIdToken().then((t) => recordSignedInAction(t, false)).catch(() => {});

        // User is signed in. Listen to Firestore profiles in real-time
        const profilesRef = collection(db, 'users', currentUser.uid, 'profiles');
        const unsubscribeProfiles = onSnapshot(profilesRef, (snapshot) => {
          const profiles: SavedProfile[] = [];
          snapshot.forEach((doc) => {
            profiles.push(doc.data() as SavedProfile);
          });
          // Sort by name for consistency
          profiles.sort((a, b) => a.name.localeCompare(b.name));
          setSavedProfiles(profiles);
        });

        // Listen to tuning settings
        const tuningRef = collection(db, 'users', currentUser.uid, 'tuning_settings');
        const unsubscribeTuning = onSnapshot(tuningRef, (snapshot) => {
          const tunings: {name: string, weights: NDSWeights}[] = [];
          snapshot.forEach((doc) => {
            tunings.push(doc.data() as {name: string, weights: NDSWeights});
          });
          tunings.sort((a, b) => a.name.localeCompare(b.name));
          setSavedTuningSettings(tunings);
        });
        
        // Listen to settings
        const settingsRef = doc(db, 'users', currentUser.uid, 'settings', 'preferences');
        const unsubscribeSettings = onSnapshot(settingsRef, (doc) => {
          if (doc.exists()) {
            const pref = doc.data();
            if (pref.ayanamsha) {
  if (typeof pref.ayanamsha === 'string') setAyanamsha({ id: pref.ayanamsha, offset: 0, sign: 1, deg: 0, min: 0, sec: 0 });
  else setAyanamsha(pref.ayanamsha);
}
            if (pref.chartStyle) setChartStyle(pref.chartStyle);
            if (pref.ndsWeights && pref.ndsWeights.version === 4) setNdsWeights(pref.ndsWeights);
          }
        });

        // Listen to user doc for premium status changes (admin can toggle anytime)
        const unsubscribeUserDoc = onSnapshot(doc(db, 'users', currentUser.uid), (docSnap) => {
          if (docSnap.exists()) {
            setIsPremium(!!docSnap.data().isPremium);
          }
        });

        // Trigger local storage profile synchronization to cloud on sign-in
        const local = localStorage.getItem('kundliProfiles');
        if (local) {
          try {
            const localProfiles = JSON.parse(local);
            if (Array.isArray(localProfiles) && localProfiles.length > 0) {
              setSyncing(true);
              for (const profile of localProfiles) {
                const profileDocRef = doc(db, 'users', currentUser.uid, 'profiles', profile.name);
                await setDoc(profileDocRef, {
                  name: profile.name,
                  date: profile.date || '',
                  time: profile.time || '',
                  lat: profile.lat || '',
                  lon: profile.lon || '',
                  tzOffset: profile.tzOffset || '',
                  ianaTz: profile.ianaTz || '',
                  locationLabel: profile.locationLabel || ''
                });
              }
              // Clear local storage after migration
              localStorage.removeItem('kundliProfiles');
            }
          } catch (e) {
            console.error("Failed to sync profiles to Firestore:", e);
          } finally {
            setSyncing(false);
          }
        }

        return () => {
          unsubscribeProfiles();
          unsubscribeSettings();
          unsubscribeTuning();
          unsubscribeUserDoc();
        };
      } else {
        // User is signed out. Fall back to local storage
        setIsPremium(false);
        const saved = localStorage.getItem('kundliProfiles');
        if (saved) {
          try {
            const localProfiles: SavedProfile[] = JSON.parse(saved);
            localProfiles.sort((a, b) => a.name.localeCompare(b.name));
            setSavedProfiles(localProfiles);
          } catch {
            setSavedProfiles([]);
          }
        } else {
          setSavedProfiles([]);
        }
        
        const savedAyanamsha = localStorage.getItem('ayanamshaPref');
        if (savedAyanamsha) {
          try {
            const parsed = JSON.parse(savedAyanamsha);
            if (typeof parsed === 'string') setAyanamsha({ id: parsed, offset: 0, sign: 1, deg: 0, min: 0, sec: 0 });
            else setAyanamsha(parsed);
          } catch {
            setAyanamsha({ id: savedAyanamsha, offset: 0, sign: 1, deg: 0, min: 0, sec: 0 });
          }
        }
        const savedChartStyle = localStorage.getItem('chartStylePref');
        if (savedChartStyle) setChartStyle(savedChartStyle as 'North' | 'South');
        
        const savedTuning = localStorage.getItem('tuningSettings');
        if (savedTuning) {
          try {
            const localTunings: { name: string; weights: NDSWeights }[] = JSON.parse(savedTuning);
            localTunings.sort((a, b) => a.name.localeCompare(b.name));
            setSavedTuningSettings(localTunings);
          } catch { setSavedTuningSettings([]); }
        } else {
          setSavedTuningSettings([]);
        }
        const savedWeights = localStorage.getItem('ndsWeightsPref');
        if (savedWeights) {
          try {
            const parsed = JSON.parse(savedWeights);
            if (parsed.version === 4) { setNdsWeights(parsed); } else { setNdsWeights(DEFAULT_NDS_WEIGHTS); localStorage.removeItem('ndsWeightsPref'); }
          } catch {
            // Ignore an unreadable saved preference; defaults stay in place.
          }
        }
      }
    });

    return () => unsubscribeAuth();
  }, []);

  
  useEffect(() => {
    if (isSettingsOpen && formRef.current) {
      const formData = new FormData(formRef.current);
      const dateStr = formData.get('date') as string;
      const timeStr = formData.get('time') as string;
      const tzOffset = parseFloat(formData.get('tzOffset') as string || '0');
      const ianaTz = formData.get('ianaTz') as string;
      if (dateStr && timeStr) {
        fetchAyanamshaValues(dateStr, timeStr, tzOffset, ianaTz).then(vals => {
          setAyanamshaValues(vals);
        });
      }
    }
  }, [isSettingsOpen]);

  const handleLogin = async () => {
    try {
      if (!auth) throw new Error("Auth not initialized");
      const cred = await signInWithPopup(auth, googleProvider);
      cred.user.getIdToken().then((t) => recordSignedInAction(t, true)).catch(() => {});
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = async () => {
    try {
      if (!auth) return;
      await signOut(auth);
    } catch (err) {
      console.error("Sign out failed:", err);
    }
  };

  const handleSaveProfileClick = () => {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    const name = formData.get('name') as string;
    if (!name) {
      alert("Please enter a name to save the profile.");
      return;
    }
    setSaveName(name);
    setSaveQuery('');
    setSaveNotes('');
    setShowSaveModal(true);
  };

  const handleConfirmSaveProfile = async () => {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    const name = saveName;
    if (!name) return;
    const field = (key: string) => String(formData.get(key) ?? '');
    const profile: SavedProfile = {
      name,
      query: saveQuery,
      notes: saveNotes,
      date: field('date'),
      time: field('time'),
      lat: field('lat'),
      lon: field('lon'),
      tzOffset: field('tzOffset'),
      ianaTz: field('ianaTz'),
      locationLabel: field('locationLabel'),
    };

    if (user) {
      try {
        setSyncing(true);
        const profileDocRef = doc(db, 'users', user.uid, 'profiles', name);
        await setDoc(profileDocRef, profile);
      } catch (err) {
        console.error("Failed to save profile to Cloud:", err);
        alert("Could not save to Cloud. Please try again.");
        return;
      } finally {
        setSyncing(false);
      }
    } else {
      const updated = [...savedProfiles.filter(p => p.name !== name), profile];
      updated.sort((a, b) => a.name.localeCompare(b.name));
      setSavedProfiles(updated);
      localStorage.setItem('kundliProfiles', JSON.stringify(updated));
    }

    if (data && data.mlData && user) {
      try {
        await setDoc(doc(collection(db, 'ml_datasets'), data.mlData.timestamp_id), {
          ...data.mlData,
          savedBy: user.uid,
          savedAt: serverTimestamp()
        });
      } catch (err) {
        console.error("Failed to save ML data to cloud:", err);
      }
    }

    alert(`Profile for ${name} saved successfully! ${user ? 'Synced to cloud.' : 'Saved locally (offline).'}`);
  };

  const loadProfile = (profile: SavedProfile) => {
    if (!formRef.current) return;
    setLoadedProfileMetadata({ query: profile.query || '', notes: profile.notes || '' });
    setShowKundliListModal(false);
    (formRef.current.elements.namedItem('name') as HTMLInputElement).value = profile.name;
    setBirthDate(profile.date);
    (formRef.current.elements.namedItem('time') as HTMLInputElement).value = profile.time;
    
    setFormLocation({
      lat: parseFloat(profile.lat) || 0,
      lon: parseFloat(profile.lon) || 0,
      ianaTz: profile.ianaTz || '',
      label: profile.locationLabel || `Lat: ${profile.lat}, Lon: ${profile.lon}`
    });
    
    // Automatically submit to generate
    setTimeout(() => {
      formRef.current?.requestSubmit();
    }, 50);
  };

  const deleteProfile = async (name: string) => {
    if (user) {
      try {
        setSyncing(true);
        const profileDocRef = doc(db, 'users', user.uid, 'profiles', name);
        await deleteDoc(profileDocRef);
      } catch (err) {
        console.error("Failed to delete profile from Cloud:", err);
      } finally {
        setSyncing(false);
      }
    } else {
      const updated = savedProfiles.filter(p => p.name !== name);
      setSavedProfiles(updated);
      localStorage.setItem('kundliProfiles', JSON.stringify(updated));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const formData = new FormData(e.currentTarget);
      const resData = await getKundliData(formData);
      
      if (resData && ("__error" in resData ? resData.__error : undefined)) {
        setError("SERVER ERROR: " + ("__error" in resData ? resData.__error : undefined));
        return;
      }
      
      const res = resData.__success ? JSON.parse(resData.__success) : resData;
      setData(res);
      setTaraNirnayData(null); // Clear cached TaraNirnay data for new chart
      
      // Increment global stats
      try {
        const statsRef = doc(db, 'stats', 'global');
        await setDoc(statsRef, { chartsGenerated: increment(1) }, { merge: true });
      } catch (err) {
        console.error("Failed to increment stats:", err);
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    setIsPrinting(true);
    setTimeout(() => {
      window.print();
      setIsPrinting(false);
    }, 1500); // Wait for components to mount and render
  };


  const updateAyanamshaSetting = async (updates: Partial<AyanamshaSetting>) => {
    const newVal = { ...ayanamsha, ...updates };
    // Recalculate offset based on deg, min, sec
    if (updates.deg !== undefined || updates.min !== undefined || updates.sec !== undefined || updates.sign !== undefined) {
      const d = newVal.deg || 0;
      const m = newVal.min || 0;
      const s = newVal.sec || 0;
      newVal.offset = newVal.sign * (d + m / 60 + s / 3600);
    }
    setAyanamsha(newVal);
    if (user) {
      try {
        const settingsRef = doc(db, 'users', user.uid, 'settings', 'preferences');
        await setDoc(settingsRef, { ayanamsha: newVal }, { merge: true });
      } catch (err) {
        console.error('Failed to save the ayanamsha setting:', err);
      }
    } else {
      localStorage.setItem('ayanamshaPref', JSON.stringify(newVal));
    }
  };


  const toggleChartStyle = async () => {
    const newVal = chartStyle === 'North' ? 'South' : 'North';
    setChartStyle(newVal);
    if (user) {
      try {
        const settingsRef = doc(db, 'users', user.uid, 'settings', 'preferences');
        await setDoc(settingsRef, { chartStyle: newVal }, { merge: true });
      } catch (err) {
        console.error("Failed to sync chartStyle setting:", err);
      }
    } else {
      localStorage.setItem('chartStylePref', newVal);
    }
  };

  const saveTuningSetting = async (name: string, weights: NDSWeights) => {
    // Optimistic UI Update
    const updated = [...savedTuningSettings.filter(s => s.name !== name), { name, weights }];
    updated.sort((a, b) => a.name.localeCompare(b.name));
    setSavedTuningSettings(updated);

    if (user) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'tuning_settings', name), { name, weights });
      } catch (err) {
        console.error("Failed to save tuning setting to Cloud:", err);
        localStorage.setItem('tuningSettings', JSON.stringify(updated));
      }
    } else {
      localStorage.setItem('tuningSettings', JSON.stringify(updated));
    }
  };

  const deleteTuningSetting = async (name: string) => {
    // Optimistic UI Update
    const updated = savedTuningSettings.filter(s => s.name !== name);
    setSavedTuningSettings(updated);

    if (user) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'tuning_settings', name));
      } catch (err) {
        console.error("Failed to delete tuning setting from Cloud:", err);
        localStorage.setItem('tuningSettings', JSON.stringify(updated));
      }
    } else {
      localStorage.setItem('tuningSettings', JSON.stringify(updated));
    }
  };
  
  const handleSaveNdsWeights = async (newWeights: NDSWeights) => {
    setNdsWeights(newWeights);
    
    // Regenerate heavy backend transit series with new weights
    if (data) {
      handleGenerateTaraNirnay(newWeights);
    }
    
    if (user) {
      try {
        const settingsRef = doc(db, 'users', user.uid, 'settings', 'preferences');
        await setDoc(settingsRef, { ndsWeights: newWeights }, { merge: true });
      } catch (err) {
        console.error("Failed to sync NDS weights:", err);
      }
    } else {
      localStorage.setItem('ndsWeightsPref', JSON.stringify(newWeights));
    }
  };

  // Saves custom questions from the builder and shows the new or edited one
  const handleSaveCustomQuestions = (newWeights: NDSWeights) => {
    const before = new Set((ndsWeights.customQuestions ?? []).map((q) => q.id));
    const added = (newWeights.customQuestions ?? []).find((q) => !before.has(q.id));
    const id = added?.id ?? questionBuilder?.editId;
    handleSaveNdsWeights(newWeights);
    if (id) {
      setTimingQuestion(`custom:${id}`);
      setSubmittedTimingQuestion(`custom:${id}`);
    }
  };

  // Saves the question that came from a link into the person's own questions
  const handleSaveLinkedQuestion = () => {
    if (!linkedQuestion) return;
    const saved: CustomQuestion = { ...linkedQuestion, id: `custom_${Date.now()}` };
    handleSaveCustomQuestions({ ...ndsWeights, customQuestions: [...(ndsWeights.customQuestions ?? []), saved] });
    setLinkedQuestion(null);
  };

  const handleDismissLinkedQuestion = () => {
    setLinkedQuestion(null);
    if (timingQuestion === 'linked') setTimingQuestion(null);
    if (submittedTimingQuestion === 'linked') setSubmittedTimingQuestion(null);
  };

  const handleDeleteCustomQuestion = (id: string) => {
    const question = (ndsWeights.customQuestions ?? []).find((q) => q.id === id);
    if (!question || !confirm(`Delete the custom question "${question.name}"?`)) return;
    handleSaveNdsWeights({ ...ndsWeights, customQuestions: (ndsWeights.customQuestions ?? []).filter((q) => q.id !== id) });
    setTimingQuestion(null);
    setSubmittedTimingQuestion(null);
  };

  return (
    <main className="app-container" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '1400px' }}>
      <header className="header" style={{ borderBottom: 'none', paddingBottom: '0', marginBottom: '0' }}>
        <div className="header-brand">
          <h1 style={{
            margin: 0,
            fontSize: '64px', 
            fontWeight: 800, 
            lineHeight: 1.4,
            padding: '10px 0', 
            fontFamily: 'var(--font-cormorant), serif', 
            background: 'linear-gradient(to right, #bf953f, #fcf6ba, #b38728, #fbf5b7, #aa771c)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(2px 4px 4px rgba(0,0,0,0.3))',
            marginBottom: '0.5rem',
            letterSpacing: '1px'
          }}>
            Tara Nirnay
          </h1>
          <p style={{ color: 'var(--text-muted)' }}>{t('header.subtitle')}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <ThemeToggle />
          {/* Settings Dropdown */}
          <div style={{ position: 'relative' }}>
            <button 
              onClick={() => setIsSettingsOpen(!isSettingsOpen)} aria-expanded={isSettingsOpen} aria-haspopup="true" 
              className="submit-btn" 
              style={{ background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', padding: '0.5rem 1rem', height: '42px', width: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem', borderRadius: '24px' }}
            >
              <Settings size={18} />
              <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>Settings</span>
            </button>

            {isSettingsOpen && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 0.5rem)',
                right: 0,
                background: 'var(--background)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
                padding: '1rem',
                minWidth: '220px',
                zIndex: 100,
                boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', fontWeight: 600 }}>Chart Style</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--card-bg)', padding: '0.5rem', borderRadius: '16px', border: '1px solid var(--border)' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: chartStyle === 'North' ? 600 : 400, color: chartStyle === 'North' ? 'var(--primary)' : 'var(--text-muted)' }}>North</span>
                    <button type="button" role="switch" aria-checked={chartStyle === 'South'} aria-label="Use South Indian chart style" onClick={toggleChartStyle} style={{ border: 'none', padding: 0, flexShrink: 0, width: '40px', height: '22px', background: chartStyle === 'North' ? 'var(--primary)' : '#8b5cf6', borderRadius: '11px', position: 'relative', cursor: 'pointer', transition: 'background 0.3s ease' }}>
                      <div style={{ position: 'absolute', top: '2px', left: chartStyle === 'North' ? '2px' : '20px', width: '18px', height: '18px', background: '#fff', borderRadius: '50%', transition: 'left 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }} />
                    </button>
                    <span style={{ fontSize: '0.8rem', fontWeight: chartStyle === 'South' ? 600 : 400, color: chartStyle === 'South' ? '#8b5cf6' : 'var(--text-muted)' }}>South</span>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', fontWeight: 600 }}>Ayanamsha</div>
                  <div style={{ background: 'var(--card-bg)', padding: '0.5rem', borderRadius: '16px', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <select 
                      aria-label="Ayanamsha" value={ayanamsha.id} 
                      onChange={(e) => updateAyanamshaSetting({ id: e.target.value })}
                      style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--foreground)', fontSize: '0.8rem' }}
                    >
                      {[
                        { id: 'Raman', name: 'Raman' },
                        { id: 'TrueCitra', name: 'True Lahiri/Chitrapaksha' },
                        { id: 'Lahiri', name: 'Traditional Lahiri' },
                        { id: 'Pushya', name: 'Pushya-paksha ayanamsa' },
                        { id: 'KP', name: 'Krishnamoorthy (KP)' },
                        { id: 'SuryaSiddhanta', name: 'Sri Surya Siddhanta' },
                        { id: 'UshaShashi', name: 'Usha-Shashi' },
                        { id: 'Yukteshwar', name: 'Yukteshwar' },
                        { id: 'JNBhasin', name: 'JN Bhasin' },
                        { id: 'Fagan', name: 'Fagan' },
                        { id: 'Deluce', name: 'Deluce' },
                        { id: 'DjwhalKhul', name: 'Djwhal Khul' },
                        { id: 'Aldebaran15', name: 'Aldebaran at 15Ta0' },
                        { id: 'GalCenter0', name: 'Galaxy center at 0Sg0' },
                        { id: 'Hipparchos', name: 'Hipparchos' },
                        { id: 'Sassanian', name: 'Sassanian' },
                        { id: 'Tropical', name: 'Tropical (sayana)' }
                      ].map(opt => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name} {ayanamshaValues[opt.id] ? `(${ayanamshaValues[opt.id]})` : ''}
                        </option>
                      ))}
                    </select>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
                      <select 
                        aria-label="Add or subtract ayanamsha offset" value={ayanamsha.sign} 
                        onChange={(e) => updateAyanamshaSetting({ sign: parseInt(e.target.value) })}
                        style={{ padding: '0.2rem', borderRadius: '4px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--foreground)', fontSize: '0.75rem' }}
                      >
                        <option value={1}>Add</option>
                        <option value={-1}>Subtract</option>
                      </select>
                      
                      <div style={{ display: 'flex', gap: '0.2rem', alignItems: 'center' }}>
                        <input type="number" min="0" max="360" value={ayanamsha.deg} onChange={(e) => updateAyanamshaSetting({ deg: parseInt(e.target.value) || 0 })} style={{ width: '40px', padding: '0.2rem', borderRadius: '4px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--foreground)', fontSize: '0.75rem', textAlign: 'center' }} title="Deg" aria-label="Offset degrees" />
                        <span style={{ fontSize: '0.75rem' }}>°</span>
                        <input type="number" min="0" max="59" value={ayanamsha.min} onChange={(e) => updateAyanamshaSetting({ min: parseInt(e.target.value) || 0 })} style={{ width: '35px', padding: '0.2rem', borderRadius: '4px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--foreground)', fontSize: '0.75rem', textAlign: 'center' }} title="Min" aria-label="Offset minutes" />
                        <span style={{ fontSize: '0.75rem' }}>&apos;</span>
                        <input type="number" min="0" max="59" value={ayanamsha.sec} onChange={(e) => updateAyanamshaSetting({ sec: parseInt(e.target.value) || 0 })} style={{ width: '35px', padding: '0.2rem', borderRadius: '4px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--foreground)', fontSize: '0.75rem', textAlign: 'center' }} title="Sec" aria-label="Offset seconds" />
                        <span style={{ fontSize: '0.75rem' }}>&quot;</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', fontWeight: 600 }}>Theme</div>
                  <ThemeSwitcher />
                </div>

                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', fontWeight: 600 }}>Language</div>
                  <LanguageSwitcher />
                </div>
              </div>
            )}
          </div>

          <div className="auth-panel">
          {user ? (
            <div className="user-profile">
              {/* eslint-disable-next-line @next/next/no-img-element -- small Google avatar; next/image would need remote image domains */}
              <img 
                src={user.photoURL || 'https://www.gravatar.com/avatar/?d=mp'} 
                alt={user.displayName || 'User'} 
                className="user-avatar"
                referrerPolicy="no-referrer"
              />
              <div className="user-details">
                <span className="user-name">{user.displayName}</span>
                <span className="sync-status">
                  {syncing ? (
                    <span className="syncing"><span className="dot pulse"></span> Syncing</span>
                  ) : (
                    <span className="synced"><span className="dot"></span> Cloud Connected</span>
                  )}
                </span>
              </div>
              <button onClick={handleLogout} className="btn-logout" title="Sign Out">
                Sign Out
              </button>
            </div>
          ) : (
            <button onClick={handleLogin} className="btn-login-google">
              <svg className="google-icon" viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
                <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114-3.326 0-6.023-2.697-6.023-6.023s2.697-6.022 6.023-6.022c1.503 0 2.873.551 3.93 1.462l3.102-3.102C18.91 2.868 15.765 1.7 12.24 1.7 6.452 1.7 1.76 6.393 1.76 12.18s4.692 10.48 10.48 10.48c5.84 0 10.44-4.223 10.44-10.44 0-.663-.072-1.282-.194-1.935H12.24z"/>
              </svg>
              Sign in with Google
            </button>
          )}
        </div>
        </div>
      </header>

      <div className="gold-divider"></div>

      {/* Top Bar Form */}
      <div className="glass-card" style={{ padding: '0.75rem 1.5rem', marginBottom: '1rem' }}>
        <form ref={formRef} onSubmit={handleSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: '1 1 200px', marginBottom: 0 }}>
            <label htmlFor="name">{t('form.name')}</label>
            <input type="text" id="name" name="name" required placeholder={t('placeholders.namePlaceholder')} style={{ padding: '0.5rem', height: '38px', boxSizing: 'border-box' }} />
          </div>
          <div className="form-group" style={{ flex: '1 1 230px', marginBottom: 0 }}>
            <label htmlFor="date" id="date-label">{t('form.date')}</label>
            <DateSelect id="date" labelId="date-label" name="date" value={birthDate} onChange={setBirthDate} />
          </div>
          <div className="form-group" style={{ flex: '1 1 100px', marginBottom: 0 }}>
            <label htmlFor="time">{t('form.time')}</label>
            <input type="time" id="time" name="time" step="1" required defaultValue="12:00:00" style={{ padding: '0.5rem', height: '38px', boxSizing: 'border-box' }} />
          </div>

          <input type="hidden" name="lat" value={formLocation.lat} />
          <input type="hidden" name="lon" value={formLocation.lon} />
          <input type="hidden" name="ianaTz" value={formLocation.ianaTz} />
          <input type="hidden" name="locationLabel" value={formLocation.label} />
          <input type="hidden" name="ayanamsha" value={JSON.stringify(ayanamsha)} />
          <LocationAutocomplete 
            onSelect={(lat, lon, ianaTz, label) => setFormLocation({ lat, lon, ianaTz, label })} 
            defaultLabel={formLocation.label}
          />
          <div style={{ display: 'flex', gap: '0.5rem', flex: '1 1 200px' }}>
            <button type="submit" className="submit-btn" disabled={loading} style={{ padding: '0.5rem 1rem', flex: 2, height: '38px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {loading ? t('form.generating') : "Generate Chart"}
            </button>
            <button type="button" className="submit-btn save-btn" onClick={handleSaveProfileClick} style={{ padding: '0.5rem 1rem', flex: 1, backgroundColor: 'var(--border)', color: 'var(--foreground)', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Save Profile" aria-label="Save profile">
              <Save size={18} />
            </button>
            <button type="button" className="submit-btn list-btn" onClick={() => setShowKundliListModal(true)} style={{ padding: '0.5rem 1rem', flex: 1, backgroundColor: 'var(--border)', color: 'var(--foreground)', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Kundli List" aria-label="Saved kundlis">
              <List size={18} />
            </button>
          </div>
        </form>
        {error && <p style={{ color: 'var(--c-red)', marginTop: '1rem', fontWeight: 500 }}>{error}</p>}
      </div>

      
  {/* Modals go here */}
  {showSaveModal && (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
      <div style={{ background: 'var(--background)', padding: '2rem', borderRadius: '12px', width: '90%', maxWidth: '400px', border: '1px solid var(--border)' }}>
        <h3 style={{ marginTop: 0, color: 'var(--primary)', marginBottom: '1rem' }}>Save Profile</h3>
        <p style={{ margin: '0 0 1rem 0', fontWeight: 600 }}>{saveName}</p>
        <div className="form-group">
          <label htmlFor="save-query">Query</label>
          <input id="save-query" type="text" value={saveQuery} onChange={e => setSaveQuery(e.target.value)} placeholder="E.g., Career prospects" className="form-input" />
        </div>
        <div className="form-group" style={{ marginTop: '1rem' }}>
          <label htmlFor="save-notes">Notes</label>
          <textarea id="save-notes" value={saveNotes} onChange={e => setSaveNotes(e.target.value)} placeholder="Any additional notes..." className="form-input" style={{ minHeight: '80px', resize: 'vertical' }} />
        </div>
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
          <button type="button" onClick={() => setShowSaveModal(false)} className="submit-btn" style={{ flex: 1, backgroundColor: 'var(--border)', color: 'var(--foreground)' }}>Cancel</button>
          <button type="button" onClick={handleConfirmSaveProfile} className="submit-btn" style={{ flex: 1 }} disabled={syncing}>{syncing ? 'Saving...' : 'Confirm Save'}</button>
        </div>
      </div>
    </div>
  )}

  {showKundliListModal && (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
      <div style={{ background: 'var(--background)', padding: '2rem', borderRadius: '12px', width: '90%', maxWidth: '600px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0, color: 'var(--primary)' }}>Saved Kundlis</h3>
          <button type="button" onClick={() => setShowKundliListModal(false)} aria-label="Close" style={{ background: 'none', border: 'none', color: 'var(--foreground)', fontSize: '1.2rem', cursor: 'pointer' }}><X size={24} /></button>
        </div>
        <input 
          type="text" 
          placeholder="Search by name, query or notes..." aria-label="Search saved kundlis" 
          className="form-input" 
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          style={{ marginBottom: '1rem' }}
        />
        <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          {savedProfiles
            .filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()) || (p.query || '').toLowerCase().includes(searchQuery.toLowerCase()) || (p.notes || '').toLowerCase().includes(searchQuery.toLowerCase()))
            .map(p => (
            <div key={p.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', backgroundColor: 'rgba(201, 168, 106, 0.05)', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ cursor: 'pointer', flex: 1 }} onClick={() => loadProfile(p)}>
                <h4 style={{ margin: '0 0 0.2rem 0', color: 'var(--primary)' }}>{p.name}</h4>
                {p.query && <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}><strong>Query:</strong> {p.query}</p>}
              </div>
              <button type="button" onClick={(e) => { e.stopPropagation(); deleteProfile(p.name); }} className="profile-delete" title="Delete Profile" aria-label={`Delete ${p.name}`} style={{ padding: '0.4rem', marginLeft: '1rem', cursor: 'pointer', zIndex: 10 }}><Trash2 size={18} /></button>
            </div>
          ))}
          {savedProfiles.length === 0 && <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No saved Kundlis found.</p>}
        </div>
      </div>
    </div>
  )}


      {/* Main Two-Column Layout */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {/* Sidebar Tabs */}
        {data && (
          <div className="glass-card" style={{ padding: '0.5rem 1rem', display: 'flex', flexDirection: 'row', gap: '0.5rem', overflowX: 'auto', whiteSpace: 'nowrap', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            <button className={activeTab === 'D1' ? 'tab active' : 'tab'} onClick={() => setActiveTab('D1')}><LayoutTemplate size={18} /> Charts</button>
            <button className={activeTab === 'Panchang' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Panchang')}><Clock size={18} /> {t('tabs.panchang')}</button>
            <button className={activeTab === 'Muhurta' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Muhurta')}><CalendarCheck size={18} /> {t('tabs.muhurta')}</button>
            <button className={activeTab === 'TaraNirnay' ? 'tab active' : 'tab'} onClick={() => setActiveTab('TaraNirnay')}><TrendingUp size={18} /> {t('tabs.taraNirnay')}</button>
            <button className={activeTab === 'Ashtakavarga' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Ashtakavarga')}><Grid3X3 size={18} /> {t('tabs.ashtakavarga')}</button>
            <button className={activeTab === 'Strength' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Strength')}><BarChart size={18} /> {t('tabs.strength')}</button>
            <button className={activeTab === 'Transit' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Transit')}><Clock size={18} /> {t('tabs.transit')}</button>
            <button className={activeTab === 'Awasthas' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Awasthas')}><Sparkles size={18} /> {t('tabs.awasthas')}</button>
            <button className={activeTab === 'Dasha' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Dasha')}><Moon size={18} /> {t('tabs.dasha')}</button>
            <button className={activeTab === 'Uttar' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Uttar')}><LayoutTemplate size={18} /> {t('tabs.uttar')}</button>
            <button className={activeTab === 'Yog' ? 'tab active' : 'tab'} onClick={() => setActiveTab('Yog')}><Sparkles size={18} /> {t('tabs.yog')}</button>
            <button className={activeTab === 'JsonData' ? 'tab active' : 'tab'} onClick={() => setActiveTab('JsonData')}><Database size={18} /> {t('tabs.jsonData')}</button>
            
            <button onClick={handlePrint} className="submit-btn" style={{ marginLeft: 'auto', padding: '0.4rem 1rem', height: '34px', width: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--text-muted)', flexShrink: 0 }}>
              {isPrinting ? 'Preparing PDF...' : 'Print Report'}
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="glass-card display-card">
          {data ? (
            <div className="tab-content">
                            {(activeTab === 'D1' || isPrinting) && (
                  <div className={isPrinting ? 'print-section' : ''}>
                    {isPrinting && <h2 className="print-only-heading">Charts</h2>}
                    
                    <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: '2rem', justifyContent: 'center' }}>
                       {/* Left Chart / Mobile Chart */}
                       <div style={{ flex: '1 1 300px', maxWidth: '450px', width: '100%' }}>
                          <div style={{ marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'center' }}>
                            <select
                              aria-label="Chart (left)" value={activeChartLeft}
                              onChange={(e) => setActiveChartLeft(e.target.value)}
                              style={{ padding: '0.65rem 1rem', fontSize: '0.95rem', background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer', width: '100%', maxWidth: '300px' }}
                            >
                              {DIVISIONAL_CHARTS_INFO.map(c => (
                                <option key={c.key} value={c.key}>{c.key} - {c.name}</option>
                              ))}
                              <option value="Chakra">Chakra - Navamsha Chakra</option>
                                <option value="Chalit">Bhav Chalit</option>
                                <option value="AspectMatrix">Drishti (Aspect) Matrix</option>
                                <option value="ShadbalaAspectMatrix">Shadbala Multiplied Drishti</option>
                            </select>
                            <select
                              aria-label="Reference planet (left)" value={referencePlanetLeft}
                              onChange={(e) => setReferencePlanetLeft(e.target.value)}
                              style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem', background: 'var(--card-bg)', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer', width: '100%', maxWidth: '250px' }}
                            >
                              <option value="Lagna">Asc: Lagna</option>
                              {[2,3,4,5,6,7,8,9,10,11,12].map(num => (
                                <option key={`h${num}`} value={`House ${num}`}>Asc: House {num}</option>
                              ))}
                              {data.positions && data.positions.map((p) => (
                                <option key={p.name} value={p.name}>Asc: {p.name}</option>
                              ))}
                            </select>
                          </div>
                          {(() => {
                            let chartData = null;
                            if (activeChartLeft === 'Chakra') return <NavamshaChakra data={data} />;
                            if (activeChartLeft === 'AspectMatrix') return <AspectMatrix data={data} />;
                            if (activeChartLeft === 'ShadbalaAspectMatrix') return <ShadbalaAspectMatrix data={data} />;
                            if (activeChartLeft === 'D1') chartData = { lagna: data.lagna, houses: data.houses };
                            else if (activeChartLeft === 'Chalit') chartData = { lagna: data.lagna, houses: data.chalitHouses };
                            else if (activeChartLeft === 'D9' && (!data.divisionalCharts || !data.divisionalCharts['D9'])) chartData = { lagna: data.d9Lagna, houses: data.d9Houses };
                            else if (data.divisionalCharts && data.divisionalCharts[activeChartLeft]) chartData = { lagna: data.divisionalCharts[activeChartLeft].lagna, houses: data.divisionalCharts[activeChartLeft].houses };

                            if (!chartData) return <div style={{textAlign:'center', padding:'2rem'}}>Chart data not available</div>;
                            const dataToRender = { lagna: chartData.lagna, houses: rotateHouses(chartData.houses, referencePlanetLeft) };
                            let arrows: Arrow[] = [];
                            if (showNatalVedha && (activeChartLeft === 'D1' || activeChartLeft === 'Chalit')) arrows = [...arrows, ...calculateVedha(data.positions, Math.floor((data.positions.find((p) => p.name === 'Moon')?.longitude ?? data.lagna?.longitude ?? 0) / 30))];
                            if (showNatalLatta && (activeChartLeft === 'D1' || activeChartLeft === 'Chalit')) arrows = [...arrows, ...calculateLatta(data.positions)];
                            
                            return chartStyle === 'South' ? <SouthIndianChart data={dataToRender} arrows={arrows} /> : <KundliChart data={dataToRender} arrows={arrows} />;
                          })()}
                       </div>
                       {/* Right Chart (Desktop Only) */}
                       <div className="desktop-only" style={{ flex: '1 1 300px', maxWidth: '450px', width: '100%' }}>
                          <div style={{ marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'center' }}>
                            <select
                              aria-label="Chart (right)" value={activeChartRight}
                              onChange={(e) => setActiveChartRight(e.target.value)}
                              style={{ padding: '0.65rem 1rem', fontSize: '0.95rem', background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer', width: '100%', maxWidth: '300px' }}
                            >
                              {DIVISIONAL_CHARTS_INFO.map(c => (
                                <option key={c.key} value={c.key}>{c.key} - {c.name}</option>
                              ))}
                              <option value="Chakra">Chakra - Navamsha Chakra</option>
                                <option value="Chalit">Bhav Chalit</option>
                                <option value="AspectMatrix">Drishti (Aspect) Matrix</option>
                                <option value="ShadbalaAspectMatrix">Shadbala Multiplied Drishti</option>
                            </select>
                            <select
                              aria-label="Reference planet (right)" value={referencePlanetRight}
                              onChange={(e) => setReferencePlanetRight(e.target.value)}
                              style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem', background: 'var(--card-bg)', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer', width: '100%', maxWidth: '250px' }}
                            >
                              <option value="Lagna">Asc: Lagna</option>
                              {[2,3,4,5,6,7,8,9,10,11,12].map(num => (
                                <option key={`h${num}`} value={`House ${num}`}>Asc: House {num}</option>
                              ))}
                              {data.positions && data.positions.map((p) => (
                                <option key={p.name} value={p.name}>Asc: {p.name}</option>
                              ))}
                            </select>
                          </div>
                          {(() => {
                            let chartData = null;
                            if (activeChartRight === 'Chakra') return <NavamshaChakra data={data} />;
                            if (activeChartRight === 'AspectMatrix') return <AspectMatrix data={data} />;
                            if (activeChartRight === 'ShadbalaAspectMatrix') return <ShadbalaAspectMatrix data={data} />;
                            if (activeChartRight === 'D1') chartData = { lagna: data.lagna, houses: data.houses };
                            else if (activeChartRight === 'Chalit') chartData = { lagna: data.lagna, houses: data.chalitHouses };
                            else if (activeChartRight === 'D9' && (!data.divisionalCharts || !data.divisionalCharts['D9'])) chartData = { lagna: data.d9Lagna, houses: data.d9Houses };
                            else if (data.divisionalCharts && data.divisionalCharts[activeChartRight]) chartData = { lagna: data.divisionalCharts[activeChartRight].lagna, houses: data.divisionalCharts[activeChartRight].houses };

                            if (!chartData) return <div style={{textAlign:'center', padding:'2rem'}}>Chart data not available</div>;
                            const dataToRender = { lagna: chartData.lagna, houses: rotateHouses(chartData.houses, referencePlanetRight) };
                            let arrows: Arrow[] = [];
                            if (showNatalVedha && (activeChartRight === 'D1' || activeChartRight === 'Chalit')) arrows = [...arrows, ...calculateVedha(data.positions, Math.floor((data.positions.find((p) => p.name === 'Moon')?.longitude ?? data.lagna?.longitude ?? 0) / 30))];
                            if (showNatalLatta && (activeChartRight === 'D1' || activeChartRight === 'Chalit')) arrows = [...arrows, ...calculateLatta(data.positions)];
                            
                            return chartStyle === 'South' ? <SouthIndianChart data={dataToRender} arrows={arrows} /> : <KundliChart data={dataToRender} arrows={arrows} />;
                          })()}
                       </div>
                    </div>
                                    {(() => {
                    const isChalit = activeChartLeft === 'Chalit';
                      const info = DIVISIONAL_CHARTS_INFO.find(c => c.key === activeChartLeft);
                      if ((!info && !isChalit) || !data.positions) return null;
                      const div = isChalit ? 1 : info?.division ?? 1;

                    const allEntries: DetailsRow[] = [];
                    if (data.lagna) {
                      allEntries.push({ name: 'Lagna', id: 'lagna', longitude: data.lagna.longitude, speed: 0, rasi: data.lagna.rasi, nakshatra: data.lagna.nakshatra, isLagna: true });
                    }
                    allEntries.push(...data.positions);

                    const sevenPlanets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
                    const planetDegrees = allEntries
                        .filter(p => sevenPlanets.includes(p.name))
                        .map(p => ({ name: p.name, deg: p.rasi.degreesInSign }))
                        .sort((a, b) => b.deg - a.deg);
                    
                    const karakaNames = ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK'];
                    const karakaMap: Record<string, string> = {};
                    planetDegrees.forEach((p, idx) => {
                        karakaMap[p.name] = karakaNames[idx];
                    });

                    return (
                      <div style={{ overflowX: 'auto', marginTop: '2rem' }}>
                        <table className="details-table" style={{ minWidth: '800px', width: '100%' }}>
                          <thead style={{ background: 'var(--thead-bg)', color: 'var(--thead-fg)' }}>
                            <tr>
                              <th style={{ color: 'var(--thead-fg)' }}>Planet</th>
                              <th style={{ color: 'var(--thead-fg)' }}>Longitude</th>
                              {div === 1 ? (
                                <>
                                  <th style={{ color: 'var(--thead-fg)' }}>Speed</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Rasi (D-1)</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Nakshatra</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Pada</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Nak Devta</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Nak Lord</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Sub Lord</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>D9 Sign</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Chara Karaka</th>
                                </>
                              ) : (
                                <>
                                  <th style={{ color: 'var(--thead-fg)' }}>{(info?.key || 'Chalit')} Sign</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>{(info?.key || 'Chalit')} Devta</th>
                                  {div === 60 && <th style={{ color: 'var(--thead-fg)' }}>Nature</th>}
                                  <th style={{ color: 'var(--thead-fg)' }}>Nakshatra</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Pada</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Nak Devta</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Nak Lord</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Rasi (D-1)</th>
                                  <th style={{ color: 'var(--thead-fg)' }}>Sub Lord</th>
                                </>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {allEntries.map((p, i) => {
                              const sIdx = p.rasi.index;
                              const deg = p.rasi.degreesInSign;
                              const divSign = getDivisionalSign(sIdx, deg, div);
                              const devta = getVargaDevta(sIdx, deg, div);
                              const isSpecial = ['Mandi', 'Gulika', 'Yamaghantak', 'Dhooma', 'Vyatipata', 'Parivesha', 'Indrachapa', 'Upaketu', 'Uranus', 'Neptune', 'Pluto'].includes(p.name);
                              
                              return (
                                <tr key={p.id || p.name} style={{ background: p.isLagna ? 'rgba(var(--tint-rgb), 0.5)' : (i % 2 === 0 ? 'transparent' : 'rgba(var(--tint-rgb), 0.3)') }}>
                                  <td style={isSpecial ? { color: '#3b82f6', fontSize: '0.85em' } : {}}><strong>{p.name}</strong> {p.retrograde ? <span style={{ color: 'var(--c-red)' }}>(R)</span> : ''}</td>
                                  <td>{formatDMS(p.longitude)}</td>
                                  {div === 1 ? (
                                    <>
                                      <td>{p.isLagna ? '-' : (p.speed > 0 ? '+' : '') + p.speed.toFixed(3) + '°/d'}</td>
                                      <td>{p.rasi.name} ({formatDMS(p.rasi.degreesInSign)})</td>
                                      <td>{p.nakshatra.name}</td>
                                      <td>{p.nakshatra.pada}</td>
                                      <td style={{ color: '#C9A86A' }}>{p.nakshatra.devta}</td>
                                      <td>{p.nakshatra.lord}</td>
                                      <td>{p.nakshatra.subLord}</td>
                                      <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{getDivSignName(getDivisionalSign(sIdx, deg, 9))}</td>
                                      <td style={{ color: 'var(--primary)', fontWeight: 600 }}>{karakaMap[p.name] || '—'}</td>
                                    </>
                                  ) : (
                                    <>
                                      <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{getDivSignName(divSign)}</td>
                                      <td style={{ color: devta === '—' ? 'var(--text-muted)' : '#C9A86A', fontWeight: devta !== '—' ? 600 : 400 }}>{devta}</td>
                                      {div === 60 && <td style={{ color: getD60Nature(sIdx, deg) === 'Benefic' ? '#10b981' : '#ef4444', fontWeight: 600 }}>{getD60Nature(sIdx, deg)}</td>}
                                      <td>{p.nakshatra.name}</td>
                                      <td>{p.nakshatra.pada}</td>
                                      <td style={{ color: '#C9A86A' }}>{p.nakshatra.devta}</td>
                                      <td>{p.nakshatra.lord}</td>
                                      <td>{p.rasi.name} ({formatDMS(p.rasi.degreesInSign)})</td>
                                      <td>{p.nakshatra.subLord}</td>
                                    </>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                  <div style={{ marginTop: '2rem' }}>
                    <SpecialLagnasTable data={data} />
                  </div>
                </div>
              )}
              {(activeTab === 'Panchang' || isPrinting) && (
                <div className={isPrinting ? 'print-section' : ''}>
                  {isPrinting && <h2 className="print-only-heading">Panchang</h2>}
                  <PanchangTab data={data} lat={formLocation.lat} lon={formLocation.lon} ayanamsha={JSON.stringify(ayanamsha)} />
                </div>
              )}
              {activeTab === 'Muhurta' && (
                <div>
                  <MuhurtaTab data={data} lat={formLocation.lat} lon={formLocation.lon} ayanamsha={JSON.stringify(ayanamsha)} initial={muhurtaLink} />
                </div>
              )}
              
              {(activeTab === 'Ashtakavarga' || isPrinting) && (
                <div className={isPrinting ? 'print-section' : ''}>
                  {isPrinting && <h2 className="print-only-heading">Ashtakavarga</h2>}
                  <AshtakavargaChart data={data} />
                  <AshtakavargaTable data={data.ashtakavarga} />
                </div>
              )}
              {(activeTab === 'Strength' || isPrinting) && (
                <div className={isPrinting ? 'print-section' : ''}>
                  {isPrinting && <h2 className="print-only-heading">Strength (Shadbala, Bhava Bala & Vimshopak)</h2>}
                  <ShadbalaTable data={data.shadbala} />
                  <BhavaBalaTable data={data.bhavaBala} sav={data.ashtakavarga?.sav337} />
                  <VimshopakTable data={data.vimshopakBala} />
                </div>
              )}
              <div style={{ display: (activeTab === 'Transit' || isPrinting) ? 'block' : 'none' }} className={isPrinting ? 'print-section' : ''}>
                {isPrinting && <h2 className="print-only-heading">Transit</h2>}
                <TransitTab mainData={data} ayanamsha={JSON.stringify(ayanamsha)} weights={ndsWeights} showTransitVedha={showTransitVedha} showTransitLatta={showTransitLatta} chartStyle={chartStyle} isPremium={isPremium} />
              </div>
              {(activeTab === 'Awasthas' || isPrinting) && (
                <div className={isPrinting ? 'print-section' : ''}>
                  {isPrinting && <h2 className="print-only-heading">Awasthas</h2>}
                  <AwasthasTable data={data.awasthas} />
                </div>
              )}
              {(activeTab === 'Dasha' || isPrinting) && (
                <div className={isPrinting ? 'print-section' : ''}>
                  {isPrinting && <h2 className="print-only-heading">Vimshottari Dasha</h2>}
                  <DashaTab defaultDashas={data.dasha} chartData={data} />
                </div>
              )}
              {(activeTab === 'TaraNirnay' || isPrinting) && (
                <div className={isPrinting ? 'print-section' : ''}>
                  {isPrinting && <h2 className="print-only-heading">Tara Dasha Nirnay</h2>}
                  <div style={{ animation: 'fadeIn 0.3s ease' }}>
                    {!taraNirnayData && !taraNirnayLoading && (
                      <div style={{ 
                        display: 'flex', 
                        flexDirection: 'column', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        padding: '3rem 1rem',
                        gap: '1.5rem'
                      }}>
                        <div style={{ textAlign: 'center', maxWidth: '500px' }}>
                          <TrendingUp size={48} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
                          <h3 style={{ color: 'var(--foreground)', marginBottom: '0.5rem', fontSize: '1.3rem' }}>Tara Dasha Nirnay</h3>
                          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.6 }}>
                            This computation analyzes NDS scores across all Mahadasha-Antardasha periods and generates monthly transit multipliers. 
                            It is compute-intensive and may take a few seconds.
                          </p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <button 
                            onClick={() => handleGenerateTaraNirnay(ndsWeights)}
                            className="submit-btn"
                            style={{ 
                              padding: '0.75rem 2rem', 
                              borderRadius: '12px', 
                              background: 'var(--primary)', 
                              color: '#fff', 
                              border: 'none', 
                              cursor: 'pointer', 
                              fontSize: '1rem', 
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              boxShadow: '0 4px 12px rgba(201, 168, 106, 0.3)',
                              transition: 'all 0.3s ease'
                            }}
                          >
                            <TrendingUp size={18} /> Generate Tara Nirnay
                          </button>
                          <TaraNirnaySettings 
                            weights={ndsWeights} 
                            onSave={handleSaveNdsWeights}
                            savedProfiles={savedTuningSettings}
                            onSaveProfile={saveTuningSetting}
                            onDeleteProfile={deleteTuningSetting}
                            mainData={data}
                          />
                        </div>
                      </div>
                    )}
                    {taraNirnayLoading && (
                      <div style={{ 
                        display: 'flex', 
                        flexDirection: 'column', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        padding: '3rem 1rem',
                        gap: '1rem'
                      }}>
                        <div style={{ 
                          width: '48px', 
                          height: '48px', 
                          border: '3px solid var(--border)', 
                          borderTop: '3px solid var(--primary)', 
                          borderRadius: '50%', 
                          animation: 'spin 1s linear infinite' 
                        }} />
                        <p style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>Generating Tara Nirnay data...</p>
                      </div>
                    )}
                    {taraNirnayData && (
                      <>
                        {taraNirnayData.transitTimeSeries && (
                          <ExportTimeline 
                            dashaData={activeDashaTimeSeries} 
                            transitData={taraNirnayData.transitTimeSeries} 
                            weights={ndsWeights} 
                          />
                        )}
                        {taraNirnayData.transitTimeSeries && taraNirnayData.transitTimeSeries.length > 0 && (
                          <div style={{ marginBottom: '2rem' }}>
                            <TransitChart data={taraNirnayData.transitTimeSeries} weights={ndsWeights} chartTitle="Transit Weighted NDF" />
                          </div>
                        )}
                        <DashaChart
                          data={activeDashaTimeSeries}
                          belowChart={taraNirnayData.transitTimeSeries && taraNirnayData.transitTimeSeries.length > 0 && activationChart
                            ? <HouseActivationChart chart={activationChart} transitSeries={taraNirnayData.transitTimeSeries} />
                            : null}
                        >
                          <TaraNirnaySettings 
                            weights={ndsWeights} 
                            onSave={handleSaveNdsWeights}
                            savedProfiles={savedTuningSettings}
                            onSaveProfile={saveTuningSetting}
                            onDeleteProfile={deleteTuningSetting}
                            mainData={data}
                          />
                        </DashaChart>
                      </>
                    )}
                  </div>
                </div>
              )}
              {(activeTab === 'Uttar') && (
                <div style={{ padding: '2rem', animation: 'fadeIn 0.3s ease' }}>
                  <h3 style={{ fontSize: '1.5rem', marginBottom: '2rem', color: 'var(--foreground)' }}>Timing of Events</h3>
                  
                  {!taraNirnayData ? (
                    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      <p>Please generate the Tara Dasha Nirnay data first from the Tara Nirnay tab.</p>
                    </div>
                  ) : (
                    <>
                      {taraNirnayData.transitTimeSeries && taraNirnayData.transitTimeSeries.length > 0 && (
                        <div style={{ marginBottom: '2rem' }}>
                          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem', padding: '1rem', background: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                            <label htmlFor="timing-question" style={{ fontWeight: 600, color: 'var(--foreground)' }}>Timing of Events:</label>
                            <select id="timing-question"
                              value={timingQuestion || ''} 
                              onChange={e => setTimingQuestion(e.target.value)}
                              style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--foreground)', minWidth: '250px' }}
                            >
                              <option value="">-- Select Question --</option>
                              <option value="job">When will I get a job?</option>
                              <option value="wealth">When will I get wealthy?</option>
                              <option value="goodTime">When will be my good time?</option>
                              <option value="marriage">When will I find a partner or get married?</option>
                              <option value="abroad">When will I move abroad?</option>
                              <option value="health">When will my health improve?</option>
                              {linkedQuestion && (
                                <optgroup label="From a link (not saved)">
                                  <option value="linked">{linkedQuestion.name}</option>
                                </optgroup>
                              )}
                              {customQuestions.length > 0 && (
                                <optgroup label="My custom questions">
                                  {customQuestions.map((q) => <option key={q.id} value={`custom:${q.id}`}>{q.name}</option>)}
                                </optgroup>
                              )}
                            </select>
                            {timingQuestion === 'job' && <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>💼</span>}
                            {timingQuestion === 'wealth' && <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>💰</span>}
                            {timingQuestion === 'goodTime' && <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>🌟</span>}
                            {timingQuestion === 'marriage' && <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>💍</span>}
                            {['abroad', 'health'].includes(timingQuestion || '') &&<span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Not built in yet: create it as a custom question</span>}
                            {timingQuestion?.startsWith('custom:') && (
                              <>
                                <button type="button" onClick={() => setQuestionBuilder({ editId: timingQuestion.slice(7) })} style={{ padding: '0.4rem 0.8rem', background: 'var(--border)', color: 'var(--foreground)', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Edit</button>
                                <button type="button" onClick={() => handleDeleteCustomQuestion(timingQuestion.slice(7))} style={{ padding: '0.4rem 0.8rem', background: 'transparent', color: '#ef4444', border: '1px solid #ef4444', borderRadius: '8px', cursor: 'pointer' }}>Delete</button>
                              </>
                            )}
                            <button type="button" onClick={() => setQuestionBuilder({})} style={{ padding: '0.4rem 0.8rem', background: 'var(--border)', color: 'var(--foreground)', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>+ New custom question</button>
                            
                            <button 
                              onClick={() => setSubmittedTimingQuestion(timingQuestion)}
                              disabled={!timingQuestion}
                              style={{ 
                                padding: '0.5rem 1rem', background: timingQuestion ? 'var(--primary)' : 'var(--border)', color: '#fff', 
                                border: 'none', borderRadius: '8px', cursor: timingQuestion ? 'pointer' : 'not-allowed',
                                fontWeight: 600, marginLeft: 'auto'
                              }}
                            >
                              Generate Uttar Chart
                            </button>
                          </div>

                          {linkedQuestionError && (
                            <div role="alert" style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #ef4444', color: 'var(--foreground)', fontSize: '0.9rem' }}>
                              {linkedQuestionError}
                            </div>
                          )}
                          {linkedQuestion && timingQuestion === 'linked' && (
                            <div role="status" style={{ marginBottom: '1rem', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px solid var(--primary)', background: 'rgba(201, 168, 106, 0.08)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
                              <span style={{ flex: '1 1 320px', fontSize: '0.92rem', color: 'var(--foreground)' }}>
                                <strong>&ldquo;{linkedQuestion.name}&rdquo;</strong> was opened from a link (for example one an AI made):{' '}
                                {`${linkedQuestion.transitRules.length} transit and ${linkedQuestion.dashaRules.length} dasha rules. It isn’t saved yet.`}
                              </span>
                              <button type="button" onClick={handleSaveLinkedQuestion} style={{ padding: '0.45rem 0.9rem', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}>Save to my questions</button>
                              <button type="button" onClick={() => setQuestionBuilder({ fromLink: true })} style={{ padding: '0.45rem 0.9rem', background: 'var(--border)', color: 'var(--foreground)', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Edit first</button>
                              <button type="button" onClick={handleDismissLinkedQuestion} style={{ padding: '0.45rem 0.9rem', background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer' }}>Dismiss</button>
                            </div>
                          )}
                          {customTimingResult && customTimingResult.warnings.length > 0 && (
                            <div role="status" style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #f59e0b', color: 'var(--foreground)', fontSize: '0.9rem' }}>
                              Some rules were skipped: {customTimingResult.warnings.join(' ')}
                            </div>
                          )}
                          {submittedTimingQuestion && (
                            <>
                              <TransitChart data={timingModifiedTransitData} weights={ndsWeights} chartTitle={customTimingResult ? `Timing of Events: ${customTimingResult.question.name}` : undefined} />
                              <TransitMultiplierChart data={timingModifiedTransitData} weights={ndsWeights} />
                              <TransitBreakdownTable data={timingModifiedTransitData} weights={ndsWeights} />
                              {submittedTimingQuestion === 'marriage' && data?.lagna && (
                                <MarriageTimingPanel chart={data} data={timingModifiedTransitData} weights={ndsWeights} onWeightsChange={setNdsWeights} />
                              )}
                              {!submittedTimingQuestion.startsWith('custom:') && submittedTimingQuestion !== 'linked' && (
                                <TimingSettings weights={ndsWeights} onSave={setNdsWeights} question={submittedTimingQuestion as 'job' | 'wealth' | 'goodTime' | 'marriage'} />
                              )}
                            </>
                          )}
                          {questionBuilder && (
                            <CustomQuestionBuilder
                              weights={ndsWeights}
                              editQuestionId={questionBuilder.editId}
                              initialQuestion={questionBuilder.fromLink ? linkedQuestion ?? undefined : undefined}
                              onSave={(w) => {
                                handleSaveCustomQuestions(w);
                                if (questionBuilder.fromLink) setLinkedQuestion(null);
                              }}
                              onClose={() => setQuestionBuilder(null)}
                            />
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              {(activeTab === 'JsonData' || isPrinting) && (
                <div className={isPrinting ? 'print-section' : ''} style={{ marginTop: '1rem' }}>
                  {(loadedProfileMetadata.query || loadedProfileMetadata.notes) && (
                    <div style={{ background: 'rgba(201, 168, 106, 0.05)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '1rem' }}>
                      {loadedProfileMetadata.query && (
                        <div style={{ marginBottom: loadedProfileMetadata.notes ? '1rem' : 0 }}>
                          <strong style={{ color: 'var(--primary)' }}>Query:</strong>
                          <p style={{ margin: '0.2rem 0 0 0' }}>{loadedProfileMetadata.query}</p>
                        </div>
                      )}
                      {loadedProfileMetadata.notes && (
                        <div>
                          <strong style={{ color: 'var(--primary)' }}>Notes:</strong>
                          <p style={{ margin: '0.2rem 0 0 0', whiteSpace: 'pre-wrap' }}>{loadedProfileMetadata.notes}</p>
                        </div>
                      )}
                    </div>
                  )}
                  <pre style={{ background: 'var(--background)', padding: '1.5rem', borderRadius: '12px', color: 'var(--foreground)', overflowX: 'auto', fontSize: '0.85rem', border: '1px solid var(--border)' }}>
                    {JSON.stringify(data.yogaState, null, 2)}
                  </pre>
                </div>
              )}

              {(activeTab === 'Yog') && (
                <YogTab data={data} />
              )}
            </div>
          ) : (
            <div className="kundli-placeholder">{t('placeholders.enterDetails')}</div>
          )}
        </div>
      </div>

      <SiteIntro />

      <footer style={{ marginTop: '4rem', padding: '3rem 2rem', background: '#2E3131', color: '#cbd5e1', textAlign: 'center', borderTop: '1px solid #3f3f46' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
          <div>
            <h4 style={{ color: '#fff', fontSize: '1.2rem', marginBottom: '0.5rem' }}>Contact Us</h4>
            <p style={{ margin: 0 }}>
              <a href="mailto:sales@solutionandnetwork.com" style={{ color: '#C9A86A', textDecoration: 'none', fontWeight: 500 }}>
                sales@solutionandnetwork.com
              </a>
            </p>
          </div>

          <div style={{ padding: '1rem', background: 'rgba(0,0,0,0.2)', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <h4 style={{ color: '#fff', margin: 0, fontSize: '1.1rem' }}>Join our Telegram Community</h4>
            <a 
              href="https://t.me/+lFPEq5KV0vA1NzI9" 
              target="_blank" 
              rel="noopener noreferrer"
              style={{ display: 'inline-block', transition: 'transform 0.2s' }}
              onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 150px QR code from an external generator, not worth optimising */}
              <img 
                src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://t.me/+lFPEq5KV0vA1NzI9" 
                alt="Telegram Group QR Code" 
                style={{ borderRadius: '8px', border: '2px solid #C9A86A', padding: '4px', background: '#fff' }}
              />
            </a>
            <a 
              href="https://t.me/+lFPEq5KV0vA1NzI9"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                background: '#0088cc',
                color: '#fff',
                padding: '0.6rem 1.2rem',
                borderRadius: '8px',
                textDecoration: 'none',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 12px rgba(0, 136, 204, 0.3)'
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.888-.662 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
              </svg>
              Join Telegram Group
            </a>
          </div>

          <div style={{ marginTop: '2rem', fontStyle: 'italic', fontSize: '0.9rem', color: '#64748b' }}>
            expanding the list...
          </div>

          <nav aria-label="Site" style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.9rem' }}>
            <Link href="/learn" style={{ color: '#C9A86A', textDecoration: 'none' }}>Guides</Link>
            <Link href="/ai" style={{ color: '#C9A86A', textDecoration: 'none' }}>Use with ChatGPT &amp; Claude</Link>
            <Link href="/blog" style={{ color: '#C9A86A', textDecoration: 'none' }}>Blog</Link>
            <Link href="/privacy" style={{ color: '#C9A86A', textDecoration: 'none' }}>Privacy Policy</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}











