'use client';

import React, { useState } from 'react';
import { NDSWeights } from '@/lib/nds_engine';
import { DEFAULT_TIMING_OPTIONS } from '@/lib/timing_engine';
import { Settings } from 'lucide-react';

interface Props {
  weights: NDSWeights;
  onSave: (weights: NDSWeights) => void;
  question: 'job' | 'wealth' | 'marriage' | 'abroad' | 'health' | string;
}

const DESCRIPTIONS: Record<string, Record<string, string>> = {
  job: {
    lord6_10_multiplier: "Added multiplier bonus for periods (Dasha, Antardasha, Pratyantar Dasha) belonging to the 6th or 10th lord.",
    lord2_7_11_multiplier: "Added multiplier bonus for periods belonging to the 2nd, 7th, or 11th lord.",
    karmaNakshatra_multiplier: "Added multiplier bonus when any transiting planet is in the Karma Nakshatra (10th from Moon in SBC).",
    latta_multiplier: "Multiplier penalty (reduces bonus) when a planet applies Latta (kick) to the Karma Nakshatra in transit.",
    vedha_benefic_multiplier: "Added 1.2x multiplier bonus for any natural benefic giving Vedha (obstruction/activation) to the Karma Nakshatra.",
    vedha_malefic_multiplier: "Multiplier penalty (0.8x) for any natural malefic giving Vedha to the Karma Nakshatra.",
    exalted_own_multiplier: "Added multiplier bonus when the 6th or 10th lord is exalted or transiting through its own sign.",
    sahama_multiplier: "Added multiplier bonus when Jupiter, Saturn, Rahu, or Ketu transit the Karma Sahama sign.",
    amk_karma_multiplier: "Added multiplier bonus (1.5x) when the Amatyakaraka (AmK) transits the Karma Nakshatra."
  },
  wealth: {
    lord2_11_multiplier: "Added 1.5x multiplier bonus for periods (Dasha, Antardasha, Pratyantar Dasha) belonging to the 2nd or 11th lord — houses of accumulated wealth and gains.",
    lord9_4_5_multiplier: "Added 1.2x multiplier bonus for periods belonging to the 9th (fortune/luck), 4th (assets/property), or 5th (poorvapunya/speculation) lord.",
    nakshatra_2_19_multiplier: "Added 1.5x multiplier bonus when any transiting planet is in the Sampat (2nd) or Aadhana (19th) Nakshatra from Moon (as per SBC).",
    latta_aadhana_multiplier: "Multiplier penalty (0.5x reduces bonus) when a planet applies Latta (kick) to the Aadhana Nakshatra in transit.",
    vedha_aadhana_benefic_multiplier: "Added 1.2x multiplier bonus for any natural benefic giving Vedha to the Aadhana Nakshatra.",
    vedha_aadhana_malefic_multiplier: "Multiplier penalty (0.8x) for any natural malefic giving Vedha to the Aadhana Nakshatra.",
    exalted_own_2_11_multiplier: "Added 1.2x multiplier bonus when the 2nd or 11th lord is exalted or transiting through its own rasi.",
    sahama_artha_labha_multiplier: "Added 1.2x multiplier bonus when Jupiter, Saturn, Rahu, or Ketu transit the Artha (Wealth) or Labha (Profit) Sahama sign."
  },
  goodTime: {
    transit_karma_multiplier: "Added 1.2x multiplier bonus when any planet transits Karma Nakshatra (10th from Moon).",
    transit_aadhana_multiplier: "Added 1.2x multiplier bonus when any planet transits Aadhana Nakshatra (19th from Moon).",
    transit_abhisheka_multiplier: "Added 1.5x multiplier bonus when any planet transits Abhisheka Nakshatra (28th from Moon).",
    latta_karma_multiplier: "Multiplier penalty (0.8x) when any planet applies Latta to Karma Nakshatra.",
    latta_aadhana_multiplier: "Multiplier penalty (0.8x) when any planet applies Latta to Aadhana Nakshatra.",
    latta_abhisheka_multiplier: "Multiplier penalty (0.6x) when any planet applies Latta to Abhisheka Nakshatra.",
    transit_naidhana_multiplier: "Multiplier penalty (0.8x) when any planet transits Naidhana Nakshatra (7th from Moon).",
    transit_vainasika_multiplier: "Multiplier penalty (0.6x) when any planet transits Vainasika Nakshatra (22nd from Moon).",
    latta_naidhana_multiplier: "Added 1.2x multiplier bonus when any planet applies Latta to Naidhana Nakshatra.",
    latta_vainasika_multiplier: "Added 1.5x multiplier bonus when any planet applies Latta to Vainasika Nakshatra.",
    vedha_benefic_multiplier: "Added 1.2x multiplier bonus when any natural benefic gives Vedha to any of the tracked Nakshatras.",
    vedha_malefic_multiplier: "Multiplier penalty (0.8x) when any natural malefic gives Vedha to any of the tracked Nakshatras."
  },
  marriage: {
    lord7_venus_multiplier: "A. Periods of the 7th lord or the spouse karaka: Venus, and Jupiter too in a woman's chart (Phaladeepika 10.13, Jataka Parijata 14.29). A pratyantar lord alone counts 0.6 of the bonus, as for every dasha rule here.",
    occupant7_dk_multiplier: "A. Periods of a planet in or aspecting the 7th house, with the 7th lord, the Darakaraka (lowest degrees) or the lord of the sign the 2nd lord is in (Phaladeepika 10.13, Jataka Parijata 14.29).",
    lord2_5_11_multiplier: "A. Periods of the 2nd (family), 5th (romance) or 11th (fulfilment) lord. Common practice, not found in the texts read.",
    phaladeepika_dasha_transit_multiplier: "A. Phaladeepika 10.14: the period of the stronger of the lords of the 7th lord's sign and navamsa, or of the stronger of Venus and the Moon, while Jupiter is trine to the 7th lord's sign or navamsa.",
    bphs_antardasha_multiplier: "A. The antardashas BPHS ch. 52-60 say bring marriage (for example Sun-Venus, Saturn-Venus, Jupiter-Mars), when the antardasha lord is well placed as the verse requires.",
    jupiter_venus_dasha_multiplier: "A. Uttara Kalamrita: Jupiter and Venus in each other's periods, or Mars and Jupiter, both strong and out of the 6th, 8th and 12th.",
    kp_significator_multiplier: "A. Krishnamurti Paddhati (later practice): the mahadasha and antardasha lords signify houses 2, 7 or 11 (by star lord, occupation and ownership, Placidus cusps) more than 1, 6 or 10. One of the two counts 0.6.",
    chara_dasha_multiplier: "A. Jaimini Chara dasha (sign periods, years by Jaimini Sutras 1.1.27-28): the period sign holds the Darakaraka or the spouse karaka, or is the Upapada or its 7th. K.N. Rao's rule, later practice. A sub-period sign alone counts 0.6.",
    dasha_portion_multiplier: "A. Jataka Parijata 14.30: a benefic in a benefic's sign gives marriage early in its period, in a malefic's sign in the middle; a malefic in a malefic's sign at the end; with a benefic, the whole period.",
    jupiter_7th_multiplier: "B. Transiting Jupiter in or aspecting the 7th house. Common practice.",
    jupiter_7th_lord_multiplier: "B. Transiting Jupiter in or aspecting the 7th lord's sign, or in natal Venus's sign (Jataka Parijata 14.31; Dorotheus II.5 for Venus).",
    double_transit_multiplier: "B. Jupiter and Saturn both on the 7th house or both on the 7th lord's sign (K.N. Rao's double transit, later practice).",
    venus_vivaha_multiplier: "B. Transiting Venus in the 7th house or in the Vivaha Saham's sign (Tajika).",
    mars_7th_multiplier: "B. Penalty when Mars transits the 7th house. Common practice.",
    sum_point_jupiter_multiplier: "B. Jataka Parijata 14.27: add the longitudes of the Lagna lord and the 7th lord (and of the Moon's nakshatra lord and the 7th lord); Jupiter transiting the sign of the sum.",
    navamsa_lord_2nd_jupiter_multiplier: "B. Jataka Parijata 14.31: Jupiter in the sign 2nd from where the lord of the Lagna lord's navamsa sits (the Moon there too picks the day).",
    venus_trine_lagna_lord_multiplier: "B. Phaladeepika 10.12, Jataka Parijata 14.28: Venus or the 7th lord transiting a sign trine to the Lagna lord's sign or navamsa.",
    lagna_lord_in_7th_multiplier: "B. Phaladeepika 10.13: the Lagna lord transiting the 7th house.",
    venus_ashtakavarga_multiplier: "B. BPHS 70.34: Venus transiting a sign with many (5 or more) bindus in its own Ashtakavarga.",
    lot_of_wedding_multiplier: "B. Dorotheus II.5: Venus or Mars square, opposite or trine the Lot of Wedding (Saturn to Venus for a man by day, reversed by night and for a woman).",
    saturn_on_lot_multiplier: "B. Penalty: Saturn square or trine the Lot of Wedding, which Dorotheus says blocks the marriage or makes it short.",
    nadi_jupiter_karaka_multiplier: "B. Bhrigu Nandi Nadi (later practice): Jupiter in or aspecting natal Venus in a man's chart, natal Mars in a woman's.",
    exact_jupiter_multiplier: "C. Jupiter on, opposite or trine one of the chart's marriage points by degree (sum points, Lot, Vivaha Saham, Bhrigu Bindu, 7th madhya, natal Venus, 7th lord, Darakaraka). Shrinks to nothing at the orb.",
    exact_saturn_multiplier: "C. Saturn on or opposite one of those points by degree.",
    exact_nodes_multiplier: "C. Rahu or Ketu on one of those points by degree.",
    exact_orb_degrees: "C. Orb for the exact-degree contacts, in degrees (default 3).",
    progression_multiplier: "D. Western secondary progressions: progressed Venus, Moon, Sun or Mars on natal Venus, the angles or the luminaries.",
    solar_arc_multiplier: "D. Western solar arc directions: directed Venus to the angles or luminaries, or the directed angles to natal Venus or Jupiter.",
    western_orb_degrees: "D. Orb for progressions and solar arcs, in degrees (default 1).",
    profection_multiplier: "E. Annual profection (one sign a year from the Lagna, as the Tajika Muntha moves) reaching the 7th, natal Venus or the 7th lord.",
    age_yoga_multiplier: "E. The years of life BPHS ch. 18.22-34 and Jataka Parijata 14.32 name for marriage, when the chart has their yoga.",
    ashtakavarga_transit_scaling: "B. 1 = on, 0 = off. Scales the Jupiter (and double transit) bonuses by the planet's bindus in that sign ÷ 4 and the sign's Sarvashtakavarga ÷ 28, between 0.25x and 2x (Phaladeepika 23.11 and 23.20: more than 28 gives good results, fewer gives trouble)."
  }
};

export default function TimingSettings({ weights, onSave, question }: Props) {
  const [localWeights, setLocalWeights] = useState<NDSWeights>(weights);
  const [isOpen, setIsOpen] = useState(true);

  const supportedQuestions = ['job', 'wealth', 'goodTime', 'marriage'] as const;
  type Supported = (typeof supportedQuestions)[number];
  if (!localWeights.timingOptions || !(supportedQuestions as readonly string[]).includes(question)) {
    return null;
  }
  const q = question as Supported;

  // Settings saved before a question or a key was added lack it: fill in the defaults
  const configFor = (w: NDSWeights) => ({ ...DEFAULT_TIMING_OPTIONS[q], ...(w.timingOptions?.[q] ?? {}) });
  const questionConfig = configFor(localWeights);

  if (!questionConfig) return null;

  const handleUpdateTuner = (key: string, value: string) => {
    setLocalWeights(prev => ({
      ...prev,
      timingOptions: {
        ...prev.timingOptions,
        [q]: {
          ...configFor(prev),
          [key]: parseFloat(value) || 0
        }
      }
    } as NDSWeights));
  };

  const handleSave = () => {
    // Choices made outside the tuners (whose chart it is, for marriage) are kept from the live settings
    const kept = Object.fromEntries(Object.entries(configFor(weights)).filter(([, v]) => typeof v === 'string'));
    onSave({
      ...localWeights,
      timingOptions: { ...localWeights.timingOptions, [q]: { ...configFor(localWeights), ...kept } },
    } as NDSWeights);
  };

  const descriptions = DESCRIPTIONS[question] || {};
  const panelId = `timing-tuners-${question}`;

  return (
    <div style={{ marginTop: '2rem', border: '1px solid var(--border)', borderRadius: '12px', background: 'var(--card-bg)', overflow: 'hidden' }}>
      <button 
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(!isOpen)}
        style={{ 
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '1rem 1.5rem', background: 'var(--bg)', border: 'none', borderBottom: isOpen ? '1px solid var(--border)' : 'none',
          color: 'var(--foreground)', cursor: 'pointer', textAlign: 'left'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Settings size={20} className="text-primary" />
          <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Timing Tuners: {question.charAt(0).toUpperCase() + question.slice(1)}</h3>
        </div>
        <span aria-hidden="true">{isOpen ? '▼' : '▶'}</span>
      </button>

      {isOpen && (
        <div id={panelId} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
            {Object.entries(questionConfig).filter(([k, v]) => k !== 'enabled' && typeof v === 'number').map(([key, value]) => {
              const desc = descriptions[key];
              const inputId = `${panelId}-${key}`;
              
              return (
                <div key={key} style={{ background: 'var(--bg)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <label htmlFor={inputId} style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--foreground)' }}>
                      {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </label>
                    <input
                      id={inputId}
                      aria-describedby={desc ? `${inputId}-desc` : undefined}
                      type="number"
                      step="0.1"
                      value={value as number}
                      onChange={(e) => handleUpdateTuner(key, e.target.value)}
                      style={{ 
                        width: '70px', padding: '0.3rem', borderRadius: '4px', border: '1px solid var(--border)',
                        background: 'var(--card-bg)', color: 'var(--foreground)', textAlign: 'right'
                      }}
                    />
                  </div>
                  {desc && (
                    <div id={`${inputId}-desc`} style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                      {desc}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
            <button 
              onClick={handleSave}
              style={{
                padding: '0.75rem 2rem', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '8px',
                fontWeight: 600, cursor: 'pointer', transition: 'opacity 0.2s'
              }}
              onMouseOver={e => e.currentTarget.style.opacity = '0.9'}
              onMouseOut={e => e.currentTarget.style.opacity = '1'}
            >
              Save & Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
