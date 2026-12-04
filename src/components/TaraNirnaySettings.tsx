'use client';

import React, { useState, useEffect } from 'react';
import { NDSWeights, DEFAULT_NDS_WEIGHTS } from '@/lib/nds_engine';
import { Settings, Info } from 'lucide-react';

interface Props {
  weights: NDSWeights;
  onSave: (weights: NDSWeights) => void;
  savedProfiles?: {name: string, weights: NDSWeights}[];
  onSaveProfile?: (name: string, weights: NDSWeights) => void;
  onDeleteProfile?: (name: string) => void;
  mainData?: any;
}

const DESCRIPTIONS: Partial<Record<keyof NDSWeights, string>> = {
  lordHouse1: "Applied if the planet is the lord of the 1st house (Lagna).",
  lordHouse2: "Applied if the planet is the lord of the 2nd house (Maraka).",
  lordHouse3: "Applied if the planet is the lord of the 3rd house.",
  lordHouse4: "Applied if the planet is the lord of the 4th house (Kendra).",
  lordHouse5: "Applied if the planet is the lord of the 5th house (Trikona).",
  lordHouse6: "Applied if the planet is the lord of the 6th house (Dusthana).",
  lordHouse7: "Applied if the planet is the lord of the 7th house (Kendra/Maraka).",
  lordHouse8: "Applied if the planet is the lord of the 8th house (Dusthana).",
  lordHouse9: "Applied if the planet is the lord of the 9th house (Trikona).",
  lordHouse10: "Applied if the planet is the lord of the 10th house (Kendra).",
  lordHouse11: "Applied if the planet is the lord of the 11th house.",
  lordHouse12: "Applied if the planet is the lord of the 12th house (Dusthana).",
  lordPlacementMatrix: "A 12x12 matrix defining the base score when the Lord of House X is placed in House Y.",
  planetPlacementMatrix: "Score for a specific planet in a specific house (1-12)",
  sayanadiAwasthaMatrix: "Score for a specific planet in a specific Sayanadi Awastha",
  yogaKaraka: "Applied strictly using Parashara Rishi's Yogakaraka list for each Ascendant (e.g. Saturn for Taurus/Libra, Mars for Cancer/Leo, Venus for Capricorn/Aquarius).",
  functionalBenefic: "Applied if the planet is a Functional Benefic for the Lagna.",
  functionalMalefic: "Applied if the planet is a Functional Malefic for the Lagna.",
  rahuKetuYogKaraka: "Applied to Rahu/Ketu if placed in Kendra and aspected/conjoined by Trikon lord, or in Trikon and aspected/conjoined by Kendra lord.",
  advanced8th9thLordPoints: "When 8th lord is conjuct 9th lord and no planet is between them and difference is less than 10 degrees OR they exchange rasis OR they aspect each other.",
  advancedYamaDispositorPoints: "Points added to the Dasha scores if the planet is the Dispositor of Yamaghantak.",
  advancedGulikaDispositorPoints: "Points added to the Dasha scores if the planet is the Dispositor of Gulika.",
  advancedKendraDoshaPoints: "Kendra Adhipati Dosha: Natural benefics (Jupiter, Venus, unafflicted Mercury, Waxing Moon) owning Kendras (1, 4, 7, 10) lose their beneficence. This point system is made using extracts from Bhavartha Ratnakara and Laghu Parashari.",
  advancedKendraYogaPoints: "Kendra Adhipati Yoga: Natural malefics (Saturn, Mars, Sun, Waning Moon) owning Kendras (1, 4, 7, 10) lose their maleficence and give benefic results. This point system is made using extracts from Bhavartha Ratnakara and Laghu Parashari.",
  advancedBadhakaPoints: "Points added if the planet is the Lord of the Badhaka house for the Ascendant during its MD/AD.",
  advancedBadhakaWithNodePoints: "Points added if the planet is the Lord of the Badhaka house OR Rahu/Ketu, and Rahu/Ketu is sitting in the Badhaka house.",
  
  exaltation: "Percentage modifier applied if the planet is Exalted or in Moolatrikona.",
  ownSign: "Percentage modifier applied if the planet is in its Own Sign.",
  friendlySign: "Percentage modifier applied if the planet is in a Friendly Sign.",
  neutralSign: "Percentage modifier applied if the planet is in a Neutral Sign.",
  enemySign: "Percentage modifier applied if the planet is in an Enemy Sign.",
  debilitation: "Percentage modifier applied if the planet is Debilitated.",
  vargottama: "Added to the dignity percentage if the planet is in the same sign in D1 (Rasi) and D9 (Navamsha).",
  neechaBhanga: "Replaces debilitation percentage if Neecha Bhanga Raja Yoga conditions are met (cancellation of debilitation).",

  mutualDistance1: "Applied to Antardasha if the AD lord is conjunct the MD lord (1st house from MD).",
  mutualDistance2: "Applied to Antardasha if the AD lord is in the 2nd house from MD lord.",
  mutualDistance3: "Applied to Antardasha if the AD lord is in the 3rd house from MD lord.",
  mutualDistance4: "Applied to Antardasha if the AD lord is in the 4th house from MD lord.",
  mutualDistance5: "Applied to Antardasha if the AD lord is in the 5th house from MD lord.",
  mutualDistance6: "Applied to Antardasha if the AD lord is in the 6th house from MD lord (Shadashtaka).",
  mutualDistance7: "Applied to Antardasha if the AD lord is in the 7th house from MD lord.",
  mutualDistance8: "Applied to Antardasha if the AD lord is in the 8th house from MD lord (Shadashtaka).",
  mutualDistance9: "Applied to Antardasha if the AD lord is in the 9th house from MD lord.",
  mutualDistance10: "Applied to Antardasha if the AD lord is in the 10th house from MD lord.",
  mutualDistance11: "Applied to Antardasha if the AD lord is in the 11th house from MD lord.",
  mutualDistance12: "Applied to Antardasha if the AD lord is in the 12th house from MD lord.",

  arudha11thAspectOrPosition: "Applied if the planet aspects or is posited in the 11th house from Arudha Lagna (AL) or Karakamsa Lagna (KL).",
  arudhaKarakamsa12thAspectOrPosition: "Applied if the planet aspects or is posited in the 12th house from Arudha Lagna (AL) or Karakamsa Lagna (KL).",
  papaKartari: "Applied if the planet is hemmed between Malefics on both sides within 30Ã‚Â°, OR conjunct Saturn within 5Ã‚Â° (Papa Kartari Yoga).",
  shubhaKartari: "Applied if the planet is hemmed between Benefics on both sides within 30Ã‚Â°, OR conjunct Jupiter within 5Ã‚Â° (Shubha Kartari Yoga).",

  combustSunAbsorbsPercent: "When Sun combusts any planet, this % of the combusted planet's lordship points are transferred to the Sun. Example: If 1st lord has +90 and is combust, at 50%, the 1st lord loses 45 points, and Sun gains +45.",
  combustSunRetainsPercent: "When Sun combusts any planet, this % determines how much of the Sun's OWN lordship points it retains. Example: If Sun is 9th lord with +100 base, at 50%, the Sun retains +50 points.",
  combustPlanetAbsorbsPercent: "When Sun combusts any planet, the combusted planet absorbs this % of the Sun's lordship points, and loses this % of its own. Example: Sun (10th lord) is +100 and combusts 6th lord (-90). At 50%, 6th lord loses 50% of -90 and absorbs 50% of +100.",
  lajita: "Applied if the planet is in Lajjitadi Avastha: Lajjita (Humiliated - e.g. placed in 5th with Rahu/Ketu/Sun/Saturn/Mars).",
  garvita: "Applied if the planet is in Lajjitadi Avastha: Garvita (Proud - placed in Exaltation or Moolatrikona).",
  kshudita: "Applied if the planet is in Lajjitadi Avastha: Kshudhita (Starved - in enemy sign, aspected by enemy, or conjunct Saturn).",
  trushita: "Applied if the planet is in Lajjitadi Avastha: Trushita (Thirsty - in water sign, aspected by malefic, no benefic aspect).",
  mudita: "Applied if the planet is in Lajjitadi Avastha: Mudita (Delighted - in friendly sign, conjunct/aspected by friendly benefic).",
  kshobita: "Applied if the planet is in Lajjitadi Avastha: Kshobhita (Agitated - conjunct Sun, aspected by malefic).",

  praveshHouse1: "Applied if the planet is placed in the 1st house from the Natal Moon in the Dasha Pravesh (transit) chart.",
  praveshHouse2: "Applied if the planet is placed in the 2nd house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse3: "Applied if the planet is placed in the 3rd house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse4: "Applied if the planet is placed in the 4th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse5: "Applied if the planet is placed in the 5th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse6: "Applied if the planet is placed in the 6th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse7: "Applied if the planet is placed in the 7th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse8: "Applied if the planet is placed in the 8th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse9: "Applied if the planet is placed in the 9th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse10: "Applied if the planet is placed in the 10th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse11: "Applied if the planet is placed in the 11th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshHouse12: "Applied if the planet is placed in the 12th house from the Natal Moon in the Dasha Pravesh chart.",
  praveshExalted: "Applied if the planet is Exalted in the Dasha Pravesh chart.",
  praveshOwnSign: "Applied if the planet is in its Own Sign in the Dasha Pravesh chart.",
  praveshDebilitated: "Applied if the planet is Debilitated in the Dasha Pravesh chart.",
  navamshaExaltedOwnAL: "Applied if the planet is Exalted, in Own Sign, same sign as AL.",
  navamsha5th9th: "Applied if the planet is placed 5th/9th from its D1 Rasi sign in the Navamsha.",
  navamshaDebilitated: "Applied if the planet is Debilitated unless with the sign lord.",
  navamsha6th8th12th: "Applied if the planet is placed 6th/8th/12th from its D1 Rasi sign in the Navamsha.",
  navamshaBenefic: "Bonus applied if the Navamsha sign lord is a natural Benefic.",
  navamshaMalefic: "Penalty applied if the Navamsha sign lord is a natural Malefic.",
};

const PLANET_NAMES = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const NAVTARA_NAMES = ['Janma (1)', 'Sampat (2)', 'Vipat (3)', 'Kshema (4)', 'Pratyari (5)', 'Sadhaka (6)', 'Naidhana (7)', 'Mitra (8)', 'Ati Mitra (9)'];

export default function TaraNirnaySettings({ weights, onSave, savedProfiles, onSaveProfile, onDeleteProfile, mainData }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentProfileName, setCurrentProfileName] = useState<string>('V1 Setting (Default)');
  const [localWeights, setLocalWeights] = useState<NDSWeights>(weights);
  const [selectedNdfSettingsPlanet, setSelectedNdfSettingsPlanet] = useState('Sun');
  const [selectedNdfNatalSettingsPlanet, setSelectedNdfNatalSettingsPlanet] = useState('Sun');

  useEffect(() => {
    setLocalWeights(weights);
  }, [weights]);

  
  const handleToggle = (key: string) => {
    setLocalWeights(prev => ({
      ...prev,
      disabledParams: {
        ...(prev.disabledParams || {}),
        [key]: !prev.disabledParams?.[key]
      }
    }));
  };

  const handleChange = (key: keyof NDSWeights, value: number) => {
    setLocalWeights(prev => ({ ...prev, [key]: value }));
  };

  const handleStringChange = (key: keyof NDSWeights, value: string) => {
    setLocalWeights(prev => ({ ...prev, [key]: value }));
  };

  const handleMatrixChange = (lordIndex: number, placedIndex: number, value: number) => {
    setLocalWeights(prev => {
      const newMatrix = prev.lordPlacementMatrix.map(row => [...row]);
      newMatrix[lordIndex][placedIndex] = value;
      return { ...prev, lordPlacementMatrix: newMatrix };
    });
  };

  const handlePlanetMatrixChange = (planetIndex: number, placedIndex: number, value: number) => {
    setLocalWeights(prev => {
      const newMatrix = (prev.planetPlacementMatrix || DEFAULT_NDS_WEIGHTS.planetPlacementMatrix).map(row => [...row]);
      newMatrix[planetIndex][placedIndex] = value;
      return { ...prev, planetPlacementMatrix: newMatrix };
    });
  };

  const handleSayanadiMatrixChange = (awasthaIndex: number, planetIndex: number, value: number) => {
    setLocalWeights(prev => {
      const newMatrix = (prev.sayanadiAwasthaMatrix || DEFAULT_NDS_WEIGHTS.sayanadiAwasthaMatrix || []).map(row => [...row]);
      if (newMatrix.length > awasthaIndex) {
        newMatrix[awasthaIndex][planetIndex] = value;
      }
      return { ...prev, sayanadiAwasthaMatrix: newMatrix };
    });
  };

  const handleNdfNatalMatrixChange = (natalPlanet: string, fromPlanetKey: string, houseIndex: number, value: number) => {
    setLocalWeights(prev => {
      const newMatrix = JSON.parse(JSON.stringify(prev.taraNirnayNdfNatalMatrix || DEFAULT_NDS_WEIGHTS.taraNirnayNdfNatalMatrix || {}));
      if (!newMatrix[natalPlanet]) newMatrix[natalPlanet] = {};
      if (!newMatrix[natalPlanet][fromPlanetKey]) newMatrix[natalPlanet][fromPlanetKey] = new Array(12).fill(0);
      newMatrix[natalPlanet][fromPlanetKey][houseIndex] = value;
      return { ...prev, taraNirnayNdfNatalMatrix: newMatrix };
    });
  };

  const handleNdfMatrixChange = (transitingPlanet: string, natalPlanetKey: string, houseIndex: number, value: number) => {
    setLocalWeights(prev => {
      const newMatrix = JSON.parse(JSON.stringify(prev.taraNirnayNdfMatrix || DEFAULT_NDS_WEIGHTS.taraNirnayNdfMatrix));
      if (!newMatrix[transitingPlanet]) newMatrix[transitingPlanet] = {};
      if (!newMatrix[transitingPlanet][natalPlanetKey]) newMatrix[transitingPlanet][natalPlanetKey] = new Array(12).fill(0);
      newMatrix[transitingPlanet][natalPlanetKey][houseIndex] = value;
      return { ...prev, taraNirnayNdfMatrix: newMatrix };
    });
  };

  const groups: Array<{ title: string; keys: Array<keyof NDSWeights> }> = [
    {
      title: 'Module 1: Lordship Multipliers (-100 to +100)',
      keys: [
        'lordHouse1', 'lordHouse2', 'lordHouse3', 'lordHouse4', 'lordHouse5', 'lordHouse6', 
        'lordHouse7', 'lordHouse8', 'lordHouse9', 'lordHouse10', 'lordHouse11', 'lordHouse12', 
        'yogaKaraka', 'functionalBenefic', 'functionalMalefic', 'rahuKetuYogKaraka'
      ] as Array<keyof NDSWeights>
    },
    {
      title: 'Module 2: Dignity (-100% to +100%)',
      keys: [
        'exaltation', 'ownSign', 'friendlySign', 'neutralSign', 'enemySign', 'debilitation', 
        'vargottama', 'neechaBhanga', 'combustSunAbsorbsPercent', 'combustSunRetainsPercent', 'combustPlanetAbsorbsPercent'
      ]
    },
    {
      title: 'Module 3: Mutual Placement Distance (-100 to +100)',
      keys: [
        'mutualDistance1', 'mutualDistance2', 'mutualDistance3', 'mutualDistance4', 
        'mutualDistance5', 'mutualDistance6', 'mutualDistance7', 'mutualDistance8', 
        'mutualDistance9', 'mutualDistance10', 'mutualDistance11', 'mutualDistance12'
      ]
    },
    {
      title: 'Module 4: Arudha and Karakamsa multipliers (-100 to +100)',
      keys: [
        'arudha11thAspectOrPosition', 'arudhaKarakamsa12thAspectOrPosition'
      ]
    },
    {
      title: 'Module 5: Awasthas (-100 to +100)',
      keys: [
        'lajita', 'garvita', 'kshudita', 'trushita', 'mudita', 'kshobita', 'papaKartari', 'shubhaKartari'
      ]
    },
    {
      title: 'Module 6: Dasha Pravesh (-100 to +100)',
      keys: [
        'praveshHouse1', 'praveshHouse2', 'praveshHouse3', 'praveshHouse4', 'praveshHouse5', 'praveshHouse6', 
        'praveshHouse7', 'praveshHouse8', 'praveshHouse9', 'praveshHouse10', 'praveshHouse11', 'praveshHouse12',
        'praveshExalted', 'praveshOwnSign', 'praveshDebilitated'
      ]
    },
    {
      title: 'Module 7: Navamsha Modifiers (-100 to +100)',
      keys: [
        'navamshaExaltedOwnAL', 'navamsha5th9th', 'navamshaDebilitated', 'navamsha6th8th12th', 'navamshaBenefic', 'navamshaMalefic'
      ]
    },
    {
      title: 'Module 9: Advanced Rules',
      keys: [
        'rahuKetuMoonConjunct', 'advanced8th9thLordPoints',
        'advancedYamaDispositorPoints', 'advancedGulikaDispositorPoints',
        'advancedKendraDoshaPoints', 'advancedKendraYogaPoints'
      ]
    }
  ];

    if (!isOpen) {
    return (
      <div style={{ 
        marginTop: '1.5rem', 
        textAlign: 'center', 
        display: 'flex', 
        flexDirection: 'row', 
        justifyContent: 'center', 
        alignItems: 'center', 
        gap: '1rem',
        flexWrap: 'wrap'
      }}>
        <button 
          onClick={() => setIsOpen(true)}
          style={{ 
            padding: '0.75rem 1.5rem', borderRadius: '8px', 
            background: 'var(--card-bg)', color: 'var(--foreground)', 
            border: '1px solid var(--border)', cursor: 'pointer',
            fontSize: '0.9rem', fontWeight: 600,
            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
            boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
          }}
        >
          <span> Tune Engine Variables</span>
        </button>

      </div>
    );
  }

  return (
    <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1.5rem', marginTop: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '1rem' }}>
        <h3 style={{ margin: 0, color: 'var(--foreground)' }}>Engine Tuning Variables</h3>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <select 
              aria-label="Tuning profile"
              value={currentProfileName}
              onChange={(e) => {
                const name = e.target.value;
                setCurrentProfileName(name);
                if (name === 'V1 Setting (Default)') {
                  setLocalWeights(DEFAULT_NDS_WEIGHTS);
                  onSave(DEFAULT_NDS_WEIGHTS);
                } else if (savedProfiles) {
                  const p = savedProfiles.find(s => s.name === name);
                  if (p) {
                    setLocalWeights(p.weights);
                    onSave(p.weights);
                  }
                }
              }}
              style={{
                padding: '0.4rem 0.5rem', borderRadius: '6px', background: 'var(--bg)', color: 'var(--foreground)', border: '1px solid var(--border)', fontSize: '0.8rem', outline: 'none'
              }}
            >
              <option value="V1 Setting (Default)">V1 Setting (Default)</option>
              {savedProfiles?.map(p => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
            
            <button 
              onClick={() => {
                if (currentProfileName === 'V1 Setting (Default)') {
                   alert("Cannot overwrite the Default Setting. Please use 'Save As' to create a new profile.");
                } else {
                   if (onSaveProfile) onSaveProfile(currentProfileName, localWeights);
                   onSave(localWeights);
                   setIsOpen(false);
                }
              }}
              style={{ 
                padding: '0.4rem 1rem', borderRadius: '6px', 
                background: 'var(--primary)', color: 'white', 
                border: 'none', cursor: 'pointer',
                fontSize: '0.8rem', fontWeight: 600,
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}
              title="Save changes to current profile"
            >
              Save & Apply
            </button>
            <button 
              onClick={() => {
                const name = prompt("Enter a name for this new Tuning Setting profile:", `Copy of ${currentProfileName}`);
                if (name) {
                  if (name === 'V1 Setting (Default)') {
                    alert("Reserved name. Please choose another.");
                    return;
                  }
                  if (onSaveProfile) onSaveProfile(name, localWeights);
                  setCurrentProfileName(name);
                  onSave(localWeights);
                }
              }}
              style={{ 
                padding: '0.4rem 1rem', borderRadius: '6px', 
                background: 'var(--border)', color: 'var(--foreground)', 
                border: 'none', cursor: 'pointer',
                fontSize: '0.8rem', fontWeight: 600,
              }}
              title="Save as a new profile"
            >
              Save As...
            </button>
            
            {currentProfileName !== 'V1 Setting (Default)' && (
              <button 
                onClick={() => {
                  if (confirm(`Are you sure you want to delete profile: ${currentProfileName}?`)) {
                    if (onDeleteProfile) onDeleteProfile(currentProfileName);
                    setCurrentProfileName('V1 Setting (Default)');
                    setLocalWeights(DEFAULT_NDS_WEIGHTS);
                    onSave(DEFAULT_NDS_WEIGHTS);
                  }
                }}
                style={{ 
                  padding: '0.4rem 1rem', borderRadius: '6px', 
                  background: '#ef4444', color: 'white', 
                  border: 'none', cursor: 'pointer',
                  fontSize: '0.8rem', fontWeight: 600,
                }}
                title="Delete this profile"
              >
                Delete
              </button>
            )}
            
            <button 
              onClick={() => {
                setLocalWeights(DEFAULT_NDS_WEIGHTS);
              }}
              style={{ 
                padding: '0.4rem 1rem', borderRadius: '6px', 
                background: 'transparent', color: 'var(--text-muted)', 
                border: '1px solid var(--border)', cursor: 'pointer',
                fontSize: '0.8rem', fontWeight: 500, marginLeft: '0.5rem'
              }}
              title="Reset sliders locally without saving"
            >
              Reset Inputs
            </button>
            <button 
              onClick={() => setIsOpen(false)}
              style={{ 
                padding: '0.4rem 1rem', borderRadius: '6px', 
                background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', 
                border: '1px solid rgba(239, 68, 68, 0.2)', cursor: 'pointer',
                fontSize: '0.8rem', fontWeight: 600
              }}
            >
              Cancel
            </button>
          </div>
      </div>

      <div>

        <div style={{ paddingBottom: '1rem', borderBottom: '1px solid var(--border)', marginBottom: '1.5rem', background: 'var(--card-bg)', padding: '1rem', borderRadius: '12px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)' }}>Base Calculation Options</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
            <div>
               <label htmlFor="tn-nakshatra-base" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Nakshatra to consider (Dasha & Navtara)</label>
               <select id="tn-nakshatra-base" value={localWeights.dashaNavtaraBasePoint || 'Moon'} onChange={e => handleStringChange('dashaNavtaraBasePoint' as any, e.target.value)} style={{ width: '100%', padding: '0.5rem', marginTop: '0.5rem', background: 'var(--background)', border: '1px solid var(--border)', borderRadius: '4px', color: 'var(--foreground)' }}>
                  <option value="Moon">Moon (Default)</option>
                  <option value="Sun">Sun</option>
                  <option value="Lagna">Ascendant (Lagna)</option>
                  <option value="Kshema">Kshema (4th from Moon)</option>
                  <option value="Utpanna">Utpanna (5th from Moon)</option>
                  <option value="Aadhana">Aadhana (8th from Moon)</option>
                  <option value="Mars">Mars</option>
                  <option value="Mercury">Mercury</option>
                  <option value="Jupiter">Jupiter</option>
                  <option value="Venus">Venus</option>
                  <option value="Saturn">Saturn</option>
                  <option value="Rahu">Rahu</option>
                  <option value="Ketu">Ketu</option>
               </select>
            </div>
            <div>
               <label htmlFor="tn-ascendant-base" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Ascendant to consider (Lordship/Placements)</label>
               <select id="tn-ascendant-base" value={localWeights.lordshipBaseAscendant || 'Lagna'} onChange={e => handleStringChange('lordshipBaseAscendant' as any, e.target.value)} style={{ width: '100%', padding: '0.5rem', marginTop: '0.5rem', background: 'var(--background)', border: '1px solid var(--border)', borderRadius: '4px', color: 'var(--foreground)' }}>
                  <option value="Lagna">D1 Ascendant (Default)</option>
                  <option value="Moon">Moon</option>
                  <option value="Sun">Sun</option>
                  <option value="Mars">Mars</option>
                  <option value="Mercury">Mercury</option>
                  <option value="Jupiter">Jupiter</option>
                  <option value="Venus">Venus</option>
                  <option value="Saturn">Saturn</option>
                  <option value="Rahu">Rahu</option>
                  <option value="Ketu">Ketu</option>
               </select>
            </div>
          </div>
        </div>
        <div style={{ marginBottom: '2.5rem', padding: '1.25rem', background: 'rgba(201, 168, 106, 0.05)', borderRadius: '12px', border: '1px solid rgba(201, 168, 106, 0.2)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>Dasha Weight Ratios</h4>
              <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>Adjust the relative importance of Maha, Antar, and Pratyantar Dashas.</p>
            </div>
            <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--primary)', textAlign: 'right' }}>
              {(() => {
                const md = localWeights.mdWeightPercentage ?? 50;
                const ad = localWeights.adWeightPercentage ?? 45;
                const pd = localWeights.pdWeightPercentage ?? 5;
                const total = md + ad + pd;
                return (
                  <>
                    <span title="Maha Dasha">{Math.round((md / total) * 100)}%</span> <span style={{opacity:0.5}}>MD</span>
                    <span style={{ margin: '0 4px', opacity: 0.3 }}>/</span>
                    <span title="Antar Dasha">{Math.round((ad / total) * 100)}%</span> <span style={{opacity:0.5}}>AD</span>
                    <span style={{ margin: '0 4px', opacity: 0.3 }}>/</span>
                    <span title="Pratyantar Dasha">{Math.round((pd / total) * 100)}%</span> <span style={{opacity:0.5}}>PD</span>
                  </>
                );
              })()}
            </div>
          </div>
          
          {/* MD Slider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', width: '30px', textAlign: 'right' }}>MD</span>
            <input 
              type="range" min="0" max="100" 
              aria-label="Maha Dasha (MD) weight"
              value={localWeights.mdWeightPercentage ?? 50} 
              onChange={(e) => setLocalWeights(prev => ({ ...prev, mdWeightPercentage: parseInt(e.target.value, 10) }))}
              style={{ flex: 1, accentColor: 'var(--primary)' }}
            />
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', width: '30px' }}>{localWeights.mdWeightPercentage ?? 50}</span>
          </div>

          {/* AD Slider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', width: '30px', textAlign: 'right' }}>AD</span>
            <input 
              type="range" min="0" max="100" 
              aria-label="Antar Dasha (AD) weight"
              value={localWeights.adWeightPercentage ?? 45} 
              onChange={(e) => setLocalWeights(prev => ({ ...prev, adWeightPercentage: parseInt(e.target.value, 10) }))}
              style={{ flex: 1, accentColor: 'var(--primary)' }}
            />
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', width: '30px' }}>{localWeights.adWeightPercentage ?? 45}</span>
          </div>

          {/* PD Slider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', width: '30px', textAlign: 'right' }}>PD</span>
            <input 
              type="range" min="0" max="100" 
              aria-label="Pratyantar Dasha (PD) weight"
              value={localWeights.pdWeightPercentage ?? 5} 
              onChange={(e) => setLocalWeights(prev => ({ ...prev, pdWeightPercentage: parseInt(e.target.value, 10) }))}
              style={{ flex: 1, accentColor: 'var(--primary)' }}
            />
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', width: '30px' }}>{localWeights.pdWeightPercentage ?? 5}</span>
          </div>

          <div style={{ marginTop: '1.5rem', borderTop: '1px solid rgba(201, 168, 106, 0.2)', paddingTop: '1rem' }}>
            <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem', color: 'var(--primary)' }}>Transit Flow Multipliers (Monthly)</h4>
            
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Disable Transit Sampling</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>(Locked: System samples every 30 days for 120 years)</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'not-allowed' }}>
                <input type="checkbox" aria-label="Disable Transit Sampling (locked)" checked={false} disabled style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }} />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Transit BAV (Avg)</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Average BAV transit score across all planets.</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  aria-label="Transit BAV (Avg)"
                  checked={localWeights.enableTransitMultiplier ?? false} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, enableTransitMultiplier: e.target.checked }))}
                  style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }}
                />
              </label>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Enable Dasavarga Points</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Automatically add points based on Dasavarga classification (e.g., Parijata=20, Uttama=30).</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  aria-label="Enable Dasavarga Points"
                  checked={localWeights.enableDasavargaPoints ?? true} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, enableDasavargaPoints: e.target.checked }))}
                  style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Include Base NDS in Transit Chart</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>When disabled, plots raw transit multiplier percentages independently.</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  aria-label="Include Base NDS in Transit Chart"
                  checked={localWeights.enableBaseNdsInTransit ?? true} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, enableBaseNdsInTransit: e.target.checked }))}
                  style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Transit BAV (MD/AD)</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>BAV transit score for current MD and AD lords.</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  aria-label="Transit BAV (MD/AD)"
                  checked={localWeights.enableMdAdTransitMultiplier ?? false} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, enableMdAdTransitMultiplier: e.target.checked }))}
                  style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Navtara (Avg)</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Average Navtara (Tara) transit score across all planets.</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  aria-label="Navtara (Avg)"
                  checked={localWeights.enableNavtaraTransit ?? false} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, enableNavtaraTransit: e.target.checked }))}
                  style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Navtara (MD/AD)</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Navtara transit score for current MD and AD lords.</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  aria-label="Navtara (MD/AD)"
                  checked={localWeights.enableNavtaraMdAd ?? false} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, enableNavtaraMdAd: e.target.checked }))}
                  style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }}
                />
              </label>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.75rem', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Lordship (Avg)</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Average transit score based on Lordship rules across all planets.</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  aria-label="Lordship (Avg)"
                  checked={localWeights.enableLordshipTransit ?? true} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, enableLordshipTransit: e.target.checked }))}
                  style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.75rem' }}>
              <div>
                <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Lordship (MD/AD)</span>
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>Transit score based on Lordship rules for current MD and AD lords.</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  aria-label="Lordship (MD/AD)"
                  checked={localWeights.enableLordshipMdAdTransit ?? false} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, enableLordshipMdAdTransit: e.target.checked }))}
                  style={{ accentColor: 'var(--primary)', transform: 'scale(1.2)' }}
                />
              </label>
            </div>

            {(localWeights.enableLordshipTransit || localWeights.enableLordshipMdAdTransit) && (
              <div style={{ padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px', marginTop: '0.75rem', border: '1px solid var(--border)' }}>
                <h5 style={{ margin: '0 0 1rem 0', fontSize: '0.85rem', color: 'var(--foreground)' }}>Lordship Advanced Multipliers</h5>
                
                <div style={{ display: 'grid', gap: '1rem' }}>
                  {[
                    { key: 'advancedMaleficAsc', label: 'Malefic from Asc', desc: '6,8,12 lord exalted/in 1,5,9 OR 1,5,9 lord debilitated/in 6,8,12' },
                    { key: 'advancedMaleficMoon', label: 'Malefic from Moon', desc: '6,8,12 lord exalted/in 1,5,9 OR 1,5,9 lord debilitated/in 6,8,12 from Moon' },
                    { key: 'advancedBeneficAsc', label: 'Benefic from Asc', desc: '1,5,9 lord exalted/own/in 1,5,9 OR 6,8,12 lord debilitated/in 6,8,12' },
                    { key: 'advancedBeneficMoon', label: 'Benefic from Moon', desc: '1,5,9 lord exalted/own/in 1,5,9 OR 6,8,12 lord debilitated/in 6,8,12 from Moon' }
                  ].map(slider => (
                    <div key={slider.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--foreground)' }}>{slider.label}</span>
                        <input
                          type="number"
                          aria-label={slider.label}
                          step="0.1"
                          min="0"
                          max="2"
                          value={localWeights[slider.key as keyof typeof localWeights] as number ?? 1.0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) setLocalWeights(prev => ({ ...prev, [slider.key]: val }));
                          }}
                          style={{
                            width: '60px', padding: '2px 4px', background: 'var(--bg)',
                            border: '1px solid var(--border)', color: 'var(--foreground)',
                            borderRadius: '4px', textAlign: 'right'
                          }}
                        />
                      </div>
                      <input 
                        type="range" 
                        aria-label={`${slider.label} slider`}
                        min="0" max="2" step="0.1"
                        value={localWeights[slider.key as keyof typeof localWeights] as number ?? 1.0} 
                        onChange={(e) => setLocalWeights(prev => ({ ...prev, [slider.key]: parseFloat(e.target.value) }))}
                        style={{ width: '100%', accentColor: 'var(--primary)' }}
                      />
                      <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)' }}>{slider.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div style={{ padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px', marginTop: '0.75rem', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <h5 style={{ margin: 0, fontSize: '0.85rem', color: 'var(--foreground)' }}>Advanced Sliders</h5>
                <span title="Drishti (aspect) cast by the MD/AD lord onto its Exalted or Own sign is added to its score. Aspect onto its Debilitated sign is subtracted. Rahu/Ketu excluded. Saturn/Mars/Jupiter divided by 3 to equalize." style={{ cursor: 'help', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '16px', height: '16px', borderRadius: '50%', background: 'var(--border)', fontSize: '10px', fontWeight: 'bold' }}>i</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--foreground)' }}>Dignified Drishti Multiplier</span>
                  <input
                    type="number"
                    aria-label="Dignified Drishti Multiplier"
                    step="0.1"
                    min="0"
                    max="5"
                    value={localWeights.advancedDhrishtiMultiplier ?? 1.0}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (!isNaN(val)) setLocalWeights(prev => ({ ...prev, advancedDhrishtiMultiplier: val }));
                    }}
                    style={{
                      width: '60px', padding: '2px 4px', background: 'var(--bg)',
                      border: '1px solid var(--border)', color: 'var(--foreground)',
                      borderRadius: '4px', textAlign: 'right'
                    }}
                  />
                </div>
                <input 
                  type="range" 
                  aria-label="Dignified Drishti Multiplier slider"
                  min="0" max="5" step="0.1"
                  value={localWeights.advancedDhrishtiMultiplier ?? 1.0} 
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, advancedDhrishtiMultiplier: parseFloat(e.target.value) }))}
                  style={{ width: '100%', accentColor: 'var(--primary)' }}
                />
              </div>
            </div>

          </div>
        </div>
        <div style={{ 
          marginBottom: '2rem',
          opacity: (!localWeights.disabledParams?.lordPlacementMatrix && !localWeights.disabledParams?.disableModule1) ? 1 : 0.45, 
          pointerEvents: (!localWeights.disabledParams?.lordPlacementMatrix && !localWeights.disabledParams?.disableModule1) ? 'auto' : 'none', 
          filter: (!localWeights.disabledParams?.lordPlacementMatrix && !localWeights.disabledParams?.disableModule1) ? 'none' : 'blur(0.5px)',
          transition: 'all 0.3s ease' 
        }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
          <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
            Lordship Placement Matrix (Lord of X in House Y)
          </h4>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: !localWeights.disabledParams?.lordPlacementMatrix ? 'var(--primary)' : 'var(--text-muted)' }}>Enable</span>
            <button
              type="button"
              role="switch"
              aria-checked={!localWeights.disabledParams?.lordPlacementMatrix}
              aria-label="Enable Lordship Placement Matrix"
              onClick={() => handleToggle('lordPlacementMatrix')}
              style={{ width: '42px', height: '22px', background: !localWeights.disabledParams?.lordPlacementMatrix ? 'var(--primary)' : 'rgba(46, 49, 49, 0.2)', borderRadius: '11px', position: 'relative', cursor: 'pointer', transition: 'background 0.3s ease' , border: 'none', padding: 0, flexShrink: 0 }}
            >
              <div style={{ position: 'absolute', top: '2px', left: !localWeights.disabledParams?.lordPlacementMatrix ? '22px' : '2px', width: '18px', height: '18px', background: '#fff', borderRadius: '50%', transition: 'left 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
            </button>
          </div>

        </div>
        <div style={{ overflowX: 'auto', paddingBottom: '1rem' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '600px', fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th style={{ padding: '4px', textAlign: 'left', color: 'var(--text-muted)' }}>Lord \ In House</th>
                {Array.from({length: 12}).map((_, i) => (
                  <th key={i} style={{ padding: '4px', textAlign: 'center', color: 'var(--foreground)' }}>H{i+1}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {localWeights.lordPlacementMatrix?.map((row, rIdx) => (
                <tr key={rIdx}>
                  <td style={{ padding: '4px', fontWeight: 600, color: 'var(--foreground)' }}>{rIdx + 1}L</td>
                  {row.map((val, cIdx) => (
                    <td key={cIdx} style={{ padding: '2px' }}>
                      <input
                        type="number"
                        aria-label={`Lord of house ${rIdx + 1} in house ${cIdx + 1}`}
                        value={val}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          if (!isNaN(v)) handleMatrixChange(rIdx, cIdx, v);
                        }}
                        style={{
                          width: '100%',
                          minWidth: '40px',
                          padding: '4px 2px',
                          background: 'var(--bg)',
                          border: '1px solid var(--border)',
                          color: val > 0 ? '#10b981' : val < 0 ? '#ef4444' : 'var(--foreground)',
                          borderRadius: '4px',
                          textAlign: 'center',
                          fontWeight: val !== 0 ? 600 : 400
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {DESCRIPTIONS.lordPlacementMatrix}
        </div>
      </div>

      <div style={{ 
        marginBottom: '2rem',
        opacity: (!localWeights.disabledParams?.planetPlacementMatrix && !localWeights.disabledParams?.disableModule1) ? 1 : 0.45, 
        pointerEvents: (!localWeights.disabledParams?.planetPlacementMatrix && !localWeights.disabledParams?.disableModule1) ? 'auto' : 'none', 
        filter: (!localWeights.disabledParams?.planetPlacementMatrix && !localWeights.disabledParams?.disableModule1) ? 'none' : 'blur(0.5px)',
        transition: 'all 0.3s ease' 
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
          <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
            Planet Placement Matrix (Planet in House)
          </h4>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: !localWeights.disabledParams?.planetPlacementMatrix ? 'var(--primary)' : 'var(--text-muted)' }}>Enable</span>
            <button
              type="button"
              role="switch"
              aria-checked={!localWeights.disabledParams?.planetPlacementMatrix}
              aria-label="Enable Planet Placement Matrix"
              onClick={() => handleToggle('planetPlacementMatrix')}
              style={{ width: '42px', height: '22px', background: !localWeights.disabledParams?.planetPlacementMatrix ? 'var(--primary)' : 'rgba(46, 49, 49, 0.2)', borderRadius: '11px', position: 'relative', cursor: 'pointer', transition: 'background 0.3s ease' , border: 'none', padding: 0, flexShrink: 0 }}
            >
              <div style={{ position: 'absolute', top: '2px', left: !localWeights.disabledParams?.planetPlacementMatrix ? '22px' : '2px', width: '18px', height: '18px', background: '#fff', borderRadius: '50%', transition: 'left 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
            </button>
          </div>

        </div>
        <div style={{ overflowX: 'auto', paddingBottom: '1rem' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '600px', fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th style={{ padding: '4px', textAlign: 'left', color: 'var(--text-muted)' }}>Planet \ In House</th>
                {Array.from({length: 12}).map((_, i) => (
                  <th key={i} style={{ padding: '4px', textAlign: 'center', color: 'var(--foreground)' }}>H{i+1}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(localWeights.planetPlacementMatrix || DEFAULT_NDS_WEIGHTS.planetPlacementMatrix)?.map((row, rIdx) => {
                const planets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
                return (
                  <tr key={rIdx}>
                    <td style={{ padding: '4px', fontWeight: 600, color: 'var(--foreground)' }}>{planets[rIdx]}</td>
                    {row.map((val, cIdx) => (
                      <td key={cIdx} style={{ padding: '2px' }}>
                        <input
                          type="number"
                          aria-label={`${planets[rIdx]} in house ${cIdx + 1}`}
                          value={val}
                          onChange={(e) => {
                            const v = parseInt(e.target.value, 10);
                            if (!isNaN(v)) handlePlanetMatrixChange(rIdx, cIdx, v);
                          }}
                          style={{
                            width: '100%',
                            minWidth: '40px',
                            padding: '4px 2px',
                            background: 'var(--bg)',
                            border: '1px solid var(--border)',
                            color: val > 0 ? '#10b981' : val < 0 ? '#ef4444' : 'var(--foreground)',
                            borderRadius: '4px',
                            textAlign: 'center',
                            fontWeight: val !== 0 ? 600 : 400
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {DESCRIPTIONS.planetPlacementMatrix}
        </div>
      </div>

        <div style={{ 
          marginBottom: '2rem',
          opacity: (!localWeights.disabledParams?.sayanadiAwasthaMatrix && !localWeights.disabledParams?.disableModule5) ? 1 : 0.45, 
          pointerEvents: (!localWeights.disabledParams?.sayanadiAwasthaMatrix && !localWeights.disabledParams?.disableModule5) ? 'auto' : 'none', 
          filter: (!localWeights.disabledParams?.sayanadiAwasthaMatrix && !localWeights.disabledParams?.disableModule5) ? 'none' : 'blur(0.5px)',
          transition: 'all 0.3s ease' 
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
              Sayanadi Awastha Matrix (Planet in Awastha)
            </h4>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: !localWeights.disabledParams?.sayanadiAwasthaMatrix ? 'var(--primary)' : 'var(--text-muted)' }}>Enable</span>
              <button
                type="button"
                role="switch"
                aria-checked={!localWeights.disabledParams?.sayanadiAwasthaMatrix}
                aria-label="Enable Sayanadi Awastha Matrix"
                onClick={() => handleToggle('sayanadiAwasthaMatrix')}
                style={{ width: '42px', height: '22px', background: !localWeights.disabledParams?.sayanadiAwasthaMatrix ? 'var(--primary)' : 'rgba(46, 49, 49, 0.2)', borderRadius: '11px', position: 'relative', cursor: 'pointer', transition: 'background 0.3s ease' , border: 'none', padding: 0, flexShrink: 0 }}
              >
                <div style={{ position: 'absolute', top: '2px', left: !localWeights.disabledParams?.sayanadiAwasthaMatrix ? '22px' : '2px', width: '18px', height: '18px', background: '#fff', borderRadius: '50%', transition: 'left 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
              </button>
            </div>
          </div>
          <div style={{ overflowX: 'auto', paddingBottom: '1rem' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '600px', fontSize: '0.8rem' }}>
              <thead>
                <tr>
                  <th style={{ padding: '4px', textAlign: 'left', color: 'var(--text-muted)' }}>Awastha \ Planet</th>
                  {PLANET_NAMES.map((p, i) => (
                    <th key={i} style={{ padding: '4px', textAlign: 'center', fontWeight: 600, color: 'var(--primary)' }}>{p}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(localWeights.sayanadiAwasthaMatrix || DEFAULT_NDS_WEIGHTS.sayanadiAwasthaMatrix)?.map((row, rIdx) => {
                  const awasthas = ['Sayana', 'Upavesana', 'Netrapani', 'Prakasana', 'Gamana', 'Agamana', 'Sabha', 'Agama', 'Bhojana', 'Nritya Lipsa', 'Kautuka', 'Nidra'];
                  return (
                    <tr key={rIdx}>
                      <td style={{ padding: '4px', fontWeight: 600, color: 'var(--foreground)' }}>{awasthas[rIdx]}</td>
                      {row.map((val, cIdx) => (
                        <td key={cIdx} style={{ padding: '2px' }}>
                          <input
                            type="number"
                            aria-label={`${PLANET_NAMES[cIdx]} in ${awasthas[rIdx]} awastha`}
                            value={val}
                            onChange={(e) => {
                              const v = parseInt(e.target.value, 10);
                              if (!isNaN(v)) handleSayanadiMatrixChange(rIdx, cIdx, v);
                            }}
                            style={{
                              width: '100%',
                              minWidth: '40px',
                              padding: '4px 2px',
                              background: 'var(--bg)',
                              border: '1px solid var(--border)',
                              color: val > 0 ? '#10b981' : val < 0 ? '#ef4444' : 'var(--foreground)',
                              borderRadius: '4px',
                              textAlign: 'center',
                              outline: 'none',
                              fontFamily: 'monospace'
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {DESCRIPTIONS.sayanadiAwasthaMatrix}
              <br/><br/>
              <strong>Disclaimer:</strong> This awastha is subject to various other factors like planetary strength, your name, planetary position, etc as said by Rishi Parasara which were very tough to be coded but who knows the future!
            </div>
          </div>

          {/* TARADASHA TUNING MATRIX */}
          <div style={{ 
            marginBottom: '2rem',
            opacity: 1, 
            pointerEvents: 'auto', 
            transition: 'all 0.3s ease' 
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
              <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
                Taradasha Nirnay Matrix
              </h4>
            </div>
            <div style={{ overflowX: 'auto', paddingBottom: '1rem' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '400px', fontSize: '0.8rem' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '4px', textAlign: 'left', color: 'var(--text-muted)' }}>Planet</th>
                    {['MD', 'AD', 'PD'].map((level, i) => (
                      <th key={i} style={{ padding: '4px', textAlign: 'center', fontWeight: 600, color: 'var(--primary)' }}>{level}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(localWeights.taradashaMatrix || DEFAULT_NDS_WEIGHTS.taradashaMatrix)?.map((row, pIdx) => {
                    const planets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
                    return (
                      <tr key={pIdx}>
                        <td style={{ padding: '4px', fontWeight: 600, color: 'var(--foreground)' }}>{planets[pIdx]}</td>
                        {row.map((val, cIdx) => (
                          <td key={cIdx} style={{ padding: '2px' }}>
                            <input
                              type="number"
                              aria-label={`${planets[pIdx]} as ${['MD', 'AD', 'PD'][cIdx]} lord`}
                              value={val}
                              onChange={(e) => {
                                const v = parseInt(e.target.value, 10);
                                if (!isNaN(v)) {
                                  setLocalWeights(prev => {
                                    const nm = (prev.taradashaMatrix || DEFAULT_NDS_WEIGHTS.taradashaMatrix || []).map(r => [...r]);
                                    if (nm[pIdx]) nm[pIdx][cIdx] = v;
                                    return { ...prev, taradashaMatrix: nm };
                                  });
                                }
                              }}
                              style={{
                                width: '100%',
                                minWidth: '40px',
                                padding: '4px',
                                textAlign: 'center',
                                background: 'rgba(0,0,0,0.2)',
                                border: '1px solid rgba(255,255,255,0.1)',
                                borderRadius: '4px',
                                color: val > 0 ? 'var(--positive)' : val < 0 ? 'var(--negative)' : 'var(--text-muted)'
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Add explicit points to a planet depending on whether it is the MD, AD, or PD Lord. Default is 0.
            </div>
          </div>

          {/* SHADBALA TUNING */}
          <div style={{ marginBottom: '2rem' }}>
            <h4 style={{ margin: '0 0 1rem 0', fontSize: '1rem', color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
              Shadbala Tuning (MD/AD)
            </h4>
            <div style={{ background: 'var(--bg)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)', maxWidth: '520px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <label htmlFor="tn-shadbala-points" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--foreground)' }}>
                  Shadbala Points
                </label>
                <span style={{ fontSize: '0.9rem', color: 'var(--primary)', fontWeight: 600 }}>
                  {localWeights.shadbalaPoints ?? 100}
                </span>
              </div>
              <input
                type="range"
                id="tn-shadbala-points"
                aria-describedby="tn-shadbala-points-desc"
                min="0"
                max="300"
                step="5"
                value={localWeights.shadbalaPoints ?? 100}
                onChange={(e) => setLocalWeights(prev => ({ ...prev, shadbalaPoints: parseInt(e.target.value, 10) }))}
                style={{ width: '100%', accentColor: 'var(--primary)' }}
              />
              <div id="tn-shadbala-points-desc" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem', lineHeight: 1.4 }}>
                When an MD or AD lord&apos;s Shadbala is below 100% of its required rupas (Strength tab), these points are taken away in its MD/AD; above 100%, they are added. Rahu and Ketu have no Shadbala and follow their dispositor. 0 turns this off.
              </div>
            </div>
          </div>

          {/* NAVTARA POINTS */}
          <div style={{ 
            marginBottom: '2rem',
            opacity: 1, 
            pointerEvents: 'auto', 
            transition: 'all 0.3s ease' 
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
              <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
                Planet in Navtara (D1 Chart)
              </h4>
            </div>
            <div style={{ overflowX: 'auto', paddingBottom: '1rem' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '400px', fontSize: '0.8rem' }}>
                <thead>
                  <tr>
                    {NAVTARA_NAMES.map((tara, i) => (
                      <th key={i} style={{ padding: '4px', textAlign: 'center', fontWeight: 600, color: 'var(--primary)' }}>{tara}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {(localWeights.navtaraPoints || DEFAULT_NDS_WEIGHTS.navtaraPoints || []).map((val, i) => (
                      <td key={i} style={{ padding: '2px' }}>
                        <input
                          type="number"
                          aria-label={`${NAVTARA_NAMES[i]} points`}
                          value={val}
                          onChange={(e) => {
                            const v = parseInt(e.target.value, 10);
                            if (!isNaN(v)) {
                              setLocalWeights(prev => {
                                const arr = [...(prev.navtaraPoints || DEFAULT_NDS_WEIGHTS.navtaraPoints || [])];
                                arr[i] = v;
                                return { ...prev, navtaraPoints: arr };
                              });
                            }
                          }}
                          style={{
                            width: '100%',
                            minWidth: '40px',
                            padding: '4px',
                            textAlign: 'center',
                            background: 'rgba(0,0,0,0.2)',
                            border: '1px solid rgba(255,255,255,0.1)',
                            borderRadius: '4px',
                            color: val > 0 ? 'var(--positive)' : val < 0 ? 'var(--negative)' : 'var(--text-muted)'
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Points added based on the Navtara (from Moon) of the planet.
            </div>
          </div>
          
          {/* SHASTIAMSA SLIDERS */}
          <div style={{ marginBottom: '2rem' }}>
            <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem', color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
              Shastiamsa (D60) Tuning
            </h4>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
              <div style={{ background: 'var(--bg)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label htmlFor="tn-benefic-shastiamsa" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--foreground)' }}>
                    Benefic Shastiamsa Points
                  </label>
                  <span style={{ fontSize: '0.9rem', color: 'var(--primary)', fontWeight: 600 }}>
                    {localWeights.beneficShastiamsaPoints ?? 100}
                  </span>
                </div>
                <input
                  type="range"
                  id="tn-benefic-shastiamsa"
                  min="-200"
                  max="200"
                  step="5"
                  value={localWeights.beneficShastiamsaPoints ?? 100}
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, beneficShastiamsaPoints: parseInt(e.target.value, 10) }))}
                  style={{ width: '100%', accentColor: 'var(--primary)' }}
                />
              </div>

              <div style={{ background: 'var(--bg)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label htmlFor="tn-malefic-shastiamsa" style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--foreground)' }}>
                    Malefic Shastiamsa Points
                  </label>
                  <span style={{ fontSize: '0.9rem', color: 'var(--primary)', fontWeight: 600 }}>
                    {localWeights.maleficShastiamsaPoints ?? -100}
                  </span>
                </div>
                <input
                  type="range"
                  id="tn-malefic-shastiamsa"
                  min="-200"
                  max="200"
                  step="5"
                  value={localWeights.maleficShastiamsaPoints ?? -100}
                  onChange={(e) => setLocalWeights(prev => ({ ...prev, maleficShastiamsaPoints: parseInt(e.target.value, 10) }))}
                  style={{ width: '100%', accentColor: 'var(--primary)' }}
                />
              </div>
            </div>
          </div>    


        <div style={{ 
          marginBottom: '2rem',
          opacity: localWeights.enableTaraNirnayNatalMatrix !== false ? 1 : 0.45, 
          transition: 'all 0.3s ease' 
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
              Tara Nirnay NDF Natal Chart Matrix
            </h4>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: localWeights.enableTaraNirnayNatalMatrix !== false ? 'var(--primary)' : 'var(--text-muted)' }}>Enable</span>
              <button
                type="button"
                role="switch"
                aria-checked={localWeights.enableTaraNirnayNatalMatrix !== false}
                aria-label="Enable Tara Nirnay NDF Natal Chart Matrix"
                onClick={() => setLocalWeights(prev => ({ ...prev, enableTaraNirnayNatalMatrix: prev.enableTaraNirnayNatalMatrix === false ? true : false }))}
                style={{ width: '42px', height: '22px', background: localWeights.enableTaraNirnayNatalMatrix !== false ? 'var(--primary)' : 'rgba(46, 49, 49, 0.2)', borderRadius: '11px', position: 'relative', cursor: 'pointer', transition: 'background 0.3s ease', pointerEvents: 'auto' , border: 'none', padding: 0, flexShrink: 0 }}
              >
                <div style={{ position: 'absolute', top: '2px', left: localWeights.enableTaraNirnayNatalMatrix !== false ? '22px' : '2px', width: '18px', height: '18px', background: '#fff', borderRadius: '50%', transition: 'left 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
              </button>
            </div>
          </div>
          
          <div style={{ pointerEvents: localWeights.enableTaraNirnayNatalMatrix !== false ? 'auto' : 'none', filter: localWeights.enableTaraNirnayNatalMatrix !== false ? 'none' : 'blur(0.5px)' }}>
          
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            {['Sun', 'Mercury', 'Mars', 'Jupiter', 'Saturn', 'Venus'].map(planet => (
              <button 
                key={planet}
                onClick={() => setSelectedNdfNatalSettingsPlanet(planet)}
                style={{
                  padding: '0.4rem 1rem',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  background: selectedNdfNatalSettingsPlanet === planet ? 'var(--primary)' : 'transparent',
                  color: selectedNdfNatalSettingsPlanet === planet ? '#fff' : 'var(--foreground)',
                  cursor: 'pointer',
                  fontWeight: selectedNdfNatalSettingsPlanet === planet ? 600 : 400
                }}
              >
                {planet}
              </button>
            ))}
          </div>

          <div style={{ overflowX: 'auto', paddingBottom: '1rem' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '600px', fontSize: '0.8rem' }}>
              <thead>
                <tr>
                  <th style={{ padding: '4px', textAlign: 'left', color: 'var(--text-muted)' }}>Natal Point</th>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(house => (
                    <th key={house} style={{ padding: '4px', textAlign: 'center', color: 'var(--foreground)' }}>H{house}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {['Sun', 'Moon', 'Mercury', 'Mars', 'Jupiter', 'Saturn', 'Venus', 'Ascendant'].map(natalPlanet => {
                  const rowKey = `from_${natalPlanet}`;
                  const currentMatrix = localWeights.taraNirnayNdfNatalMatrix || DEFAULT_NDS_WEIGHTS.taraNirnayNdfNatalMatrix;
                  const rowData = (currentMatrix as any)?.[selectedNdfNatalSettingsPlanet]?.[rowKey] || new Array(12).fill(0);
                  
                  let currentTransitHouse = -1;
                  if (mainData && mainData.positions) {
                    const tPlanetPos = mainData.positions.find((p: any) => p.name === selectedNdfNatalSettingsPlanet);
                    let nPlanetPos = natalPlanet === 'Ascendant' ? mainData.lagna : mainData.positions.find((p: any) => p.name === natalPlanet);
                    if (tPlanetPos && nPlanetPos) {
                      const tRasi = Math.floor(tPlanetPos.longitude / 30);
                      const nRasi = Math.floor(nPlanetPos.longitude / 30);
                      currentTransitHouse = ((tRasi - nRasi + 12) % 12) + 1;
                    }
                  }

                  return (
                    <tr key={natalPlanet}>
                      <td style={{ padding: '4px', fontWeight: 600, color: 'var(--foreground)' }}>From {natalPlanet}</td>
                      {rowData.map((val: number, idx: number) => {
                        const houseNumber = idx + 1;
                        const isCurrent = currentTransitHouse === houseNumber;
                        return (
                          <td key={idx} style={{ padding: '2px' }}>
                            <input
                              type="number"
                              aria-label={`${selectedNdfNatalSettingsPlanet} in house ${houseNumber} from ${natalPlanet}`}
                              value={val}
                              onChange={(e) => {
                                const v = parseInt(e.target.value, 10);
                                if (!isNaN(v)) handleNdfNatalMatrixChange(selectedNdfNatalSettingsPlanet, rowKey, idx, v);
                              }}
                              style={{
                                width: '100%',
                                minWidth: '40px',
                                padding: '4px 2px',
                                background: isCurrent ? 'rgba(56, 189, 248, 0.2)' : 'var(--bg)',
                                border: isCurrent ? '1px solid #38bdf8' : '1px solid var(--border)',
                                color: isCurrent ? '#38bdf8' : 'var(--foreground)',
                                borderRadius: '4px',
                                textAlign: 'center',
                                fontWeight: (val !== 0 || isCurrent) ? 600 : 400
                              }}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Note: This point system is made using extracts from Yavanjataka.<br/>
            This matrix is used to calculate the Tara Nirnay NDF Natal scores for Planet's MD and AD. Highlighted cells indicate valid points based on chart positions.
          </div>
          </div>
        </div>

        <div style={{ 
          marginBottom: '2rem',
          opacity: localWeights.enableTaraNirnayMatrix !== false ? 1 : 0.45, 
          transition: 'all 0.3s ease' 
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
              Tara Nirnay NDF Transit Chart Matrix
            </h4>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: localWeights.enableTaraNirnayMatrix !== false ? 'var(--primary)' : 'var(--text-muted)' }}>Enable</span>
              <button
                type="button"
                role="switch"
                aria-checked={localWeights.enableTaraNirnayMatrix !== false}
                aria-label="Enable Tara Nirnay NDF Transit Chart Matrix"
                onClick={() => setLocalWeights(prev => ({ ...prev, enableTaraNirnayMatrix: prev.enableTaraNirnayMatrix === false ? true : false }))}
                style={{ width: '42px', height: '22px', background: localWeights.enableTaraNirnayMatrix !== false ? 'var(--primary)' : 'rgba(46, 49, 49, 0.2)', borderRadius: '11px', position: 'relative', cursor: 'pointer', transition: 'background 0.3s ease', pointerEvents: 'auto' , border: 'none', padding: 0, flexShrink: 0 }}
              >
                <div style={{ position: 'absolute', top: '2px', left: localWeights.enableTaraNirnayMatrix !== false ? '22px' : '2px', width: '18px', height: '18px', background: '#fff', borderRadius: '50%', transition: 'left 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
              </button>
            </div>
          </div>
          
          <div style={{ pointerEvents: localWeights.enableTaraNirnayMatrix !== false ? 'auto' : 'none', filter: localWeights.enableTaraNirnayMatrix !== false ? 'none' : 'blur(0.5px)' }}>
          
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            {['Sun', 'Mercury', 'Mars', 'Jupiter', 'Saturn', 'Venus'].map(planet => (
              <button 
                key={planet}
                onClick={() => setSelectedNdfSettingsPlanet(planet)}
                style={{
                  padding: '0.4rem 1rem',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  background: selectedNdfSettingsPlanet === planet ? 'var(--primary)' : 'transparent',
                  color: selectedNdfSettingsPlanet === planet ? '#fff' : 'var(--foreground)',
                  cursor: 'pointer',
                  fontWeight: selectedNdfSettingsPlanet === planet ? 600 : 400
                }}
              >
                {planet}
              </button>
            ))}
          </div>

          <div style={{ overflowX: 'auto', paddingBottom: '1rem' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '600px', fontSize: '0.8rem' }}>
              <thead>
                <tr>
                  <th style={{ padding: '4px', textAlign: 'left', color: 'var(--text-muted)' }}>Natal Point</th>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(house => (
                    <th key={house} style={{ padding: '4px', textAlign: 'center', color: 'var(--foreground)' }}>H{house}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {['Sun', 'Moon', 'Mercury', 'Mars', 'Jupiter', 'Saturn', 'Venus', 'Ascendent'].map(natalPlanet => {
                  const rowKey = `from_${natalPlanet}`;
                  const currentMatrix = localWeights.taraNirnayNdfMatrix || DEFAULT_NDS_WEIGHTS.taraNirnayNdfMatrix;
                  const rowData = (currentMatrix as any)?.[selectedNdfSettingsPlanet]?.[rowKey] || new Array(12).fill(0);

                  return (
                    <tr key={natalPlanet}>
                      <td style={{ padding: '4px', fontWeight: 600, color: 'var(--foreground)' }}>From {natalPlanet}</td>
                      {rowData.map((val: number, idx: number) => (
                        <td key={idx} style={{ padding: '2px' }}>
                          <input
                            type="number"
                            aria-label={`${selectedNdfSettingsPlanet} in house ${idx + 1} from ${natalPlanet}`}
                            value={val}
                            onChange={(e) => {
                              const v = parseInt(e.target.value, 10);
                              if (!isNaN(v)) handleNdfMatrixChange(selectedNdfSettingsPlanet, rowKey, idx, v);
                            }}
                            style={{
                              width: '100%',
                              minWidth: '40px',
                              padding: '4px 2px',
                              background: 'var(--bg)',
                              border: '1px solid var(--border)',
                              color: 'var(--foreground)',
                              borderRadius: '4px',
                              textAlign: 'center',
                              fontWeight: val !== 0 ? 600 : 400
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            This matrix is used to calculate the Tara Nirnay NDF transit scores.
          </div>
          </div>
        </div>


        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
        {groups.map((group, idx) => {
          return (
          <div key={idx} style={{ 
            display: 'flex', flexDirection: 'column', gap: '0.75rem',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
              <h4 style={{ margin: 0, fontSize: '0.9rem', color: 'var(--primary)' }}>
                {group.title}
              </h4>
            </div>
            <div>
            {group.keys.map(k => {
              const isDisabled = localWeights.disabledParams?.[k as string];
              return (
              <div key={k} style={{ 
                display: 'flex', flexDirection: 'column', gap: '0.15rem', marginBottom: '0.5rem',
                opacity: isDisabled ? 0.4 : 1, transition: 'opacity 0.2s'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!isDisabled}
                      aria-label={`Use ${String(k)}`}
                      onClick={() => handleToggle(k as string)}
                      style={{ width: '32px', height: '16px', background: !isDisabled ? 'var(--primary)' : 'rgba(46, 49, 49, 0.4)', borderRadius: '8px', position: 'relative', cursor: 'pointer', transition: 'background 0.3s ease' , border: 'none', padding: 0, flexShrink: 0 }}
                    >
                      <div style={{ position: 'absolute', top: '2px', left: !isDisabled ? '18px' : '2px', width: '12px', height: '12px', background: '#fff', borderRadius: '50%', transition: 'left 0.3s' }} />
                    </button>
                    <span style={{ color: 'var(--foreground)', fontWeight: 500 }}>{k}</span>
                    {DESCRIPTIONS[k] && (
                      <span title={DESCRIPTIONS[k]} style={{ display: 'inline-flex', cursor: 'help', color: 'var(--text-muted)' }}>
                        <Info size={14} />
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    aria-label={String(k)}
                    min="-100"
                    max="100"
                    value={localWeights[k] as number}
                    disabled={isDisabled}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val)) handleChange(k, val);
                    }}
                    style={{
                      width: '60px',
                      padding: '2px 4px',
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                      color: 'var(--foreground)',
                      borderRadius: '4px',
                      textAlign: 'right',
                      opacity: isDisabled ? 0.6 : 1
                    }}
                  />
                </div>
                <div style={{ pointerEvents: isDisabled ? 'none' : 'auto' }}>
                  <input 
                    type="range" 
                    aria-label={`${String(k)} slider`}
                    min="-100" 
                    max="100" 
                    value={localWeights[k] as number} 
                    onChange={(e) => handleChange(k, parseInt(e.target.value, 10))}
                    style={{ 
                      width: '100%', 
                      marginTop: '0.25rem',
                      accentColor: (localWeights[k] as number) > 0 ? '#10b981' : (localWeights[k] as number) < 0 ? '#ef4444' : '#94a3b8'
                    }}
                  />
                </div>
              </div>
            )})}
            </div>
          </div>
          );
        })}


        </div>
      </div>
    </div>
  );
}





