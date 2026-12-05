'use client';

import React, { useState } from 'react';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { getPdAuspiciousness, getPdAuspiciousnessCategory } from '@/lib/pd_matrix';
import { calculateVimshottariDasha, calculateYoginiDasha, calculateJaminiCharDasha } from '@/lib/dasha';

interface DashaPeriod {
  planet: string;
  start: string;
  end: string;
  subPeriods?: DashaPeriod[];
}

interface DashaTabProps {
  defaultDashas: DashaPeriod[];
  chartData?: any;
}

function formatDate(isoString: string) {
  const d = new Date(isoString);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function DashaTab({ defaultDashas, chartData }: DashaTabProps) {
  const [expandedMD, setExpandedMD] = useState<string | null>(null);
  const [expandedAD, setExpandedAD] = useState<string | null>(null);
  const [seedOption, setSeedOption] = useState<string>('Moon');
  const [dashaSystem, setDashaSystem] = useState<string>('Vimshottari');

  const dashas = React.useMemo(() => {
    if (!chartData || !chartData.birthDate) return defaultDashas;
    const birthDate = new Date(chartData.birthDate);
    
    let seedLongitude = 0;
    const moonPos = chartData.positions.find((p: any) => (p.name || p.planet) === 'Moon');
    const moonLon = moonPos ? moonPos.longitude : 0;
    
    if (dashaSystem === 'Yogini') {
        return calculateYoginiDasha(moonLon, birthDate);
    }
    
    if (dashaSystem === 'Jamini Char') {
        return calculateJaminiCharDasha(chartData.lagna?.rasi?.index || 0, chartData.positions, birthDate);
    }
    
    if (seedOption === 'Moon') {
       return defaultDashas;
    } else if (seedOption === 'D1 Lagna') {
       seedLongitude = chartData.lagna?.longitude || 0;
    } else if (seedOption === 'Kshema Tara (4th)') {
       seedLongitude = (moonLon + 3 * (360/27)) % 360;
    } else if (seedOption === 'Utpanna Tara (5th)') {
       seedLongitude = (moonLon + 4 * (360/27)) % 360;
    } else if (seedOption === 'Aadhana Tara (7th)') {
       seedLongitude = (moonLon + 6 * (360/27)) % 360;
    } else if (seedOption === 'D9 Lagna') {
       seedLongitude = ((chartData.lagna?.longitude || 0) * 9) % 360;
    } else if (seedOption.startsWith('D9 ')) {
       const pName = seedOption.replace('D9 ', '');
       const pos = chartData.positions.find((p: any) => (p.name || p.planet) === pName);
       seedLongitude = pos ? (pos.longitude * 9) % 360 : 0;
    } else {
       const pos = chartData.positions.find((p: any) => (p.name || p.planet) === seedOption);
       seedLongitude = pos ? pos.longitude : 0;
    }
    
    return calculateVimshottariDasha(seedLongitude, birthDate, chartData.positions, chartData.houses);
  }, [defaultDashas, chartData, seedOption, dashaSystem]);

  // Conditions info
  let conditionText = '';
  if (seedOption === 'Kshema Tara (4th)') conditionText = 'Condition: Use when Moon is in 2nd or 6th house.';
  else if (seedOption === 'Utpanna Tara (5th)') conditionText = 'Condition: Use when Moon is in 6th or 11th house.';
  else if (seedOption === 'Aadhana Tara (7th)') conditionText = 'Condition: Use when Moon is in 8th or 12th house.';

  const toggleMD = (planet: string) => {
    if (expandedMD === planet) {
      setExpandedMD(null);
      setExpandedAD(null);
    } else {
      setExpandedMD(planet);
      setExpandedAD(null);
    }
  };

  const toggleAD = (planet: string) => {
    setExpandedAD(expandedAD === planet ? null : planet);
  };

  const getPlanetStyle = (planet: string) => {
    const match = planet.match(/\((.*?)\)/);
    let basePlanet = match ? match[1] : planet;
    
    const rasiToPlanet: Record<string, string> = {
      'Aries': 'Mars', 'Scorpio': 'Mars',
      'Taurus': 'Venus', 'Libra': 'Venus',
      'Gemini': 'Mercury', 'Virgo': 'Mercury',
      'Cancer': 'Moon',
      'Leo': 'Sun',
      'Sagittarius': 'Jupiter', 'Pisces': 'Jupiter',
      'Capricorn': 'Saturn', 'Aquarius': 'Saturn'
    };
    
    if (rasiToPlanet[basePlanet]) {
      basePlanet = rasiToPlanet[basePlanet];
    }

    switch (basePlanet) {
      case 'Sun': return { color: '#eab308', bg: 'rgba(234, 179, 8, 0.1)', border: 'rgba(234, 179, 8, 0.2)' }; // Yellow
      case 'Moon': return { color: '#9ca3af', bg: 'rgba(156, 163, 175, 0.1)', border: 'rgba(156, 163, 175, 0.2)' }; // Silver
      case 'Mars': return { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.2)' }; // Red
      case 'Rahu': return { color: 'var(--c-rahu)', bg: 'rgba(82, 82, 91, 0.1)', border: 'rgba(82, 82, 91, 0.2)' }; // Smoky
      case 'Jupiter': return { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)', border: 'rgba(245, 158, 11, 0.2)' }; // Gold
      case 'Saturn': return { color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.1)', border: 'rgba(59, 130, 246, 0.2)' }; // Blue
      case 'Mercury': return { color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)', border: 'rgba(16, 185, 129, 0.2)' }; // Green
      case 'Ketu': return { color: 'var(--c-ketu)', bg: 'rgba(var(--c-ketu-rgb), 0.12)', border: 'rgba(var(--c-ketu-rgb), 0.4)' }; // White (smoky grey on the light theme, where white can't be read)
      case 'Venus': return { color: 'var(--primary)', bg: 'rgba(255, 255, 255, 0.15)', border: 'rgba(255, 255, 255, 0.3)', backdropFilter: 'blur(4px)' }; // Translucent
      default: return { color: 'var(--foreground)', bg: 'transparent', border: 'var(--border)' };
    }
  };

  if (!dashas || dashas.length === 0) {
    return <div className="p-4 text-gray-500">No Dasha data available.</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      {chartData && (
        <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ marginBottom: 0, flex: '1 1 300px' }}>
            <label style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem' }}>Dasha System</label>
            <select
              aria-label="Dasha system"
              value={dashaSystem}
              onChange={(e) => setDashaSystem(e.target.value)}
              style={{ padding: '0.65rem 1rem', width: '100%', fontSize: '0.95rem', background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer' }}
            >
              <option value="Vimshottari">Vimshottari Dasha</option>
              <option value="Yogini">Yogini Dasha</option>
              <option value="Jamini Char">Jamini Char Dasha</option>
            </select>
          </div>
          
          {dashaSystem === 'Vimshottari' && (
            <div className="form-group" style={{ marginBottom: 0, flex: '1 1 300px' }}>
              <label style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem' }}>Vimshottari Seed Nakshatra</label>
              <select
                aria-label="Vimshottari seed nakshatra"
                value={seedOption}
                onChange={(e) => setSeedOption(e.target.value)}
                style={{ padding: '0.65rem 1rem', width: '100%', fontSize: '0.95rem', background: 'var(--card-bg)', color: 'var(--foreground)', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer' }}
              >
                <option value="Moon">Moon (Default)</option>
                <option value="D1 Lagna">D1 Lagna</option>
                <option value="Kshema Tara (4th)">Kshema Tara (4th)</option>
                <option value="Utpanna Tara (5th)">Utpanna Tara (5th)</option>
                <option value="Aadhana Tara (7th)">Aadhana Tara (7th)</option>
                <option value="Sun">Sun</option>
                <option value="Mars">Mars</option>
                <option value="Mercury">Mercury</option>
                <option value="Jupiter">Jupiter</option>
                <option value="Venus">Venus</option>
                <option value="Saturn">Saturn</option>
                <option value="Rahu">Rahu</option>
                <option value="Ketu">Ketu</option>
                <option value="D9 Lagna">D9 Lagna</option>
                <option value="D9 Sun">D9 Sun</option>
                <option value="D9 Moon">D9 Moon</option>
                <option value="D9 Mars">D9 Mars</option>
                <option value="D9 Mercury">D9 Mercury</option>
                <option value="D9 Jupiter">D9 Jupiter</option>
                <option value="D9 Venus">D9 Venus</option>
                <option value="D9 Saturn">D9 Saturn</option>
                <option value="D9 Rahu">D9 Rahu</option>
                <option value="D9 Ketu">D9 Ketu</option>
              </select>
            </div>
          )}
          {dashaSystem === 'Vimshottari' && conditionText && (
            <div style={{ flex: '1 1 300px', fontSize: '0.85rem', color: 'var(--primary)', fontStyle: 'italic', padding: '0.5rem', borderLeft: '3px solid var(--primary)' }}>
              {conditionText}
            </div>
          )}
        </div>
      )}
      <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--primary)', marginBottom: '1rem' }}>
        {dashaSystem === 'Vimshottari' ? 'Vimshottari Dasha (120 Years)' : dashaSystem === 'Yogini' ? 'Yogini Dasha (36 Years)' : 'Jamini Char Dasha'}
      </h3>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {dashas.map((md, i) => {
          const mdStyle = getPlanetStyle(md.planet);
          return (
          <div key={i} style={{ border: `1px solid ${mdStyle.border}`, borderRadius: '8px', overflow: 'hidden', background: 'var(--background)' }}>
            {/* Maha Dasha Header */}
            <div 
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', cursor: 'pointer', background: expandedMD === md.planet ? mdStyle.bg : 'transparent', transition: 'background 0.3s ease' }}
              onClick={() => toggleMD(md.planet)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.9rem', color: mdStyle.color }}>{expandedMD === md.planet ? '▼' : '▶'}</span>
                <span style={{ fontWeight: '600', fontSize: '1.1rem', color: mdStyle.color }}>{md.planet}</span>
                <span style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem', background: mdStyle.border, color: mdStyle.color, borderRadius: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Maha Dasha</span>
              </div>
              <div style={{ fontSize: '0.9rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                {formatDate(md.start)} <span style={{ margin: '0 0.5rem', opacity: 0.5 }}>to</span> {formatDate(md.end)}
              </div>
            </div>

            {/* Antar Dashas */}
            {expandedMD === md.planet && md.subPeriods && (
              <div style={{ borderTop: `1px solid ${mdStyle.border}`, background: 'rgba(255,255,255,0.02)' }}>
                {md.subPeriods.map((ad, j) => {
                  const adStyle = getPlanetStyle(ad.planet);
                  return (
                  <div key={j} style={{ borderBottom: `1px solid var(--border)` }}>
                    <div 
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem 0.75rem 2.5rem', cursor: 'pointer', background: expandedAD === ad.planet ? adStyle.bg : 'transparent', transition: 'background 0.2s ease' }}
                      onClick={() => toggleAD(ad.planet)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontSize: '0.8rem', color: adStyle.color }}>{expandedAD === ad.planet ? '▼' : '▶'}</span>
                        <span style={{ fontWeight: '500', color: 'var(--foreground)' }}>{md.planet} - <span style={{ color: adStyle.color }}>{ad.planet}</span></span>
                        <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.4rem', background: adStyle.border, color: adStyle.color, borderRadius: '4px', textTransform: 'uppercase' }}>Antar</span>
                      </div>
                      <div style={{ fontSize: '0.85rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                        {formatDate(ad.start)} <span style={{ margin: '0 0.5rem', opacity: 0.5 }}>-</span> {formatDate(ad.end)}
                      </div>
                    </div>

                    {/* Pratyantar Dashas */}
                    {expandedAD === ad.planet && ad.subPeriods && (
                      <div style={{ padding: '0.5rem 0', background: 'rgba(0,0,0,0.02)' }}>
                        {ad.subPeriods.map((pd, k) => {
                          const pdStyle = getPlanetStyle(pd.planet);
                          return (
                          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 1rem 0.5rem 4rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{md.planet} - {ad.planet} - <span style={{ color: pdStyle.color, fontWeight: '500' }}>{pd.planet}</span></span>
                              <span style={{ fontSize: '0.6rem', padding: '0.1rem 0.3rem', background: pdStyle.border, color: pdStyle.color, borderRadius: '3px', textTransform: 'uppercase' }}>Pratyantar</span>
                              
                              {/* Display PD Auspiciousness Matrix Score */}
                              {dashaSystem === 'Vimshottari' && (() => {
                                const pdScore = getPdAuspiciousness(ad.planet, pd.planet);
                                const pdCat = getPdAuspiciousnessCategory(pdScore);
                                return (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginLeft: '0.5rem' }}>
                                    <span style={{
                                      fontSize: '0.65rem',
                                      padding: '0.1rem 0.4rem',
                                      background: `${pdCat.color}20`,
                                      color: pdCat.color,
                                      borderRadius: '10px',
                                      fontWeight: 600,
                                      border: `1px solid ${pdCat.color}40`,
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.2rem'
                                    }}>
                                      <span style={{ opacity: 0.8 }}>Score:</span> {pdScore} 
                                      <span style={{ margin: '0 2px', opacity: 0.4 }}>|</span> {pdCat.label}
                                    </span>
                                  </div>
                                );
                              })()}

                            </div>
                            <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                              {formatDate(pd.start)} <span style={{ margin: '0 0.5rem', opacity: 0.5 }}>-</span> {formatDate(pd.end)}
                            </div>
                          </div>
                        )})}
                      </div>
                    )}
                  </div>
                )})}
              </div>
            )}
          </div>
        )})}
      </div>
    </div>
  );
}
