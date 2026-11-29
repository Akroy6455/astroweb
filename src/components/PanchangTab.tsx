import React, { useEffect, useState } from 'react';
import PanchangQuartzClock from './PanchangQuartzClock';
import { getPanchangClockDataAction, getTodayPanchangAction } from '@/app/actions';

interface PanchangTabProps {
  data: any;
  lat: number;
  lon: number;
  ayanamsha: string;
}

import LocationAutocomplete from './LocationAutocomplete';

export default function PanchangTab({ data, lat, lon, ayanamsha }: PanchangTabProps) {
  const [clockData, setClockData] = useState<any[]>([]);
  const [loadingClocks, setLoadingClocks] = useState(false);
  const [clockDate, setClockDate] = useState<string>('');
  
  const [clockLat, setClockLat] = useState<number>(lat);
  const [clockLon, setClockLon] = useState<number>(lon);

  const [todayPanchang, setTodayPanchang] = useState<any>(null);
  const [loadingToday, setLoadingToday] = useState(false);

  // Sync clock location if the main chart location changes
  useEffect(() => {
    setClockLat(lat);
    setClockLon(lon);
  }, [lat, lon]);

  // Initialize clockDate to the current date when the component mounts or data changes
  useEffect(() => {
    if (!clockDate) {
      const dt = new Date();
      const yyyy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      setClockDate(`${yyyy}-${mm}-${dd}`);
    }
  }, [clockDate, data]);

  // Fetch today's panchang
  useEffect(() => {
    async function loadTodayPanchang() {
      if (!lat || !lon) return;
      setLoadingToday(true);
      try {
        const result = await getTodayPanchangAction(lat, lon, ayanamsha);
        setTodayPanchang(result);
      } catch (err) {
        console.error("Failed to load today's panchang", err);
      } finally {
        setLoadingToday(false);
      }
    }
    loadTodayPanchang();
  }, [lat, lon, ayanamsha]);

  useEffect(() => {
    async function loadClocks() {
      if (!data || !clockDate || !data.lagna || !data.positions || !data.ashtakavarga?.bav?.Lagna) return;
      setLoadingClocks(true);
      try {
        const moonLon = data.positions.find((p: any) => p.name === 'Moon')?.longitude || 0;
        
        // Pass the exact UTC timestamp for local midnight to avoid server timezone issues
        const localMidnight = new Date(`${clockDate}T00:00:00`);
        const startTimestamp = localMidnight.getTime();
        
        const result = await getPanchangClockDataAction(
          startTimestamp,
          clockLat,
          clockLon,
          ayanamsha,
          moonLon,
          data.lagna.longitude,
          data.ashtakavarga.bav.Lagna,
          data.ashtakavarga.bav.Moon || [0,0,0,0,0,0,0,0,0,0,0,0]
        );
        setClockData(result);
      } catch (err) {
        console.error("Failed to load clock data", err);
      } finally {
        setLoadingClocks(false);
      }
    }
    loadClocks();
  }, [data, clockLat, clockLon, ayanamsha, clockDate]);

  if (!data || !data.panchang) return null;

  const { vaar, tithi, nakshatra, yoga, karana } = data.panchang;

  const cardStyle = {
    background: 'linear-gradient(135deg, rgba(201,168,106,0.1), rgba(94,124,123,0.05))',
    padding: '1.25rem',
    borderRadius: '12px',
    border: '1px solid rgba(201,168,106,0.2)'
  };

  const todayCardStyle = {
    background: 'linear-gradient(135deg, rgba(56,189,248,0.08), rgba(34,211,238,0.04))',
    padding: '1.25rem',
    borderRadius: '12px',
    border: '1px solid rgba(56,189,248,0.25)'
  };

  const sectionHeaderStyle = {
    margin: '0 0 0.5rem 0',
    color: 'var(--text-muted)',
    fontSize: '0.85rem',
    textTransform: 'uppercase' as const,
    letterSpacing: '1px'
  };

  const valueStyle = {
    fontSize: '1.2rem',
    fontWeight: 600,
    color: 'var(--primary)',
    marginBottom: '0.5rem'
  };

  const subTextStyle = {
    fontSize: '0.85rem',
    color: 'var(--foreground)'
  };

  const miniTextStyle = {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    marginTop: '0.25rem'
  };

  const formatTime = (isoStr: string) => {
    if (!isoStr) return '—';
    try {
      const d = new Date(isoStr);
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    } catch { return '—'; }
  };

  return (
    <div style={{ padding: '1rem' }}>

      {/* Today's Panchang Section */}
      <div style={{ marginBottom: '2.5rem' }}>
        <h3 style={{ color: 'var(--primary)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          🕉️ Today&apos;s Panchang
          <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--text-muted)', background: 'rgba(56,189,248,0.1)', padding: '0.2rem 0.6rem', borderRadius: '20px' }}>
            Live
          </span>
        </h3>
        
        {loadingToday && <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Calculating today&apos;s panchang...</p>}
        
        {todayPanchang && (
          <>
            {/* Sunrise/Sunset + Lagna Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>🌅 Sunrise</h4>
                <div style={valueStyle}>{formatTime(todayPanchang.sunrise)}</div>
              </div>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>🌇 Sunset</h4>
                <div style={valueStyle}>{formatTime(todayPanchang.sunset)}</div>
              </div>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>⬆ Lagna (Ascendant)</h4>
                <div style={valueStyle}>{todayPanchang.lagna?.sign}</div>
                <div style={miniTextStyle}>{todayPanchang.lagna?.degrees}°</div>
              </div>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>☀ Sun Sign</h4>
                <div style={valueStyle}>{todayPanchang.sunSign}</div>
              </div>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>🌙 Moon Sign</h4>
                <div style={valueStyle}>{todayPanchang.moonSign}</div>
              </div>
            </div>

            {/* Today's Panchanga Angas */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>Vaar (Day)</h4>
                <div style={valueStyle}>{todayPanchang.vaar?.name}</div>
                <div style={subTextStyle}>Ruler: <strong>{todayPanchang.vaar?.ruler}</strong></div>
              </div>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>Tithi (Lunar Day)</h4>
                <div style={valueStyle}>{todayPanchang.tithi?.name}</div>
                <div style={subTextStyle}>Completed: <strong>{todayPanchang.tithi?.percentCompleted?.toFixed(2)}%</strong></div>
                <div style={miniTextStyle}>Index: {(todayPanchang.tithi?.index ?? 0) + 1}/30</div>
              </div>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>Nakshatra (Lunar Mansion)</h4>
                <div style={valueStyle}>
                  {todayPanchang.nakshatra?.name} <span style={{ fontSize: '1rem', fontWeight: 400, color: 'var(--text-muted)' }}>(Pada {todayPanchang.nakshatra?.pada})</span>
                </div>
                <div style={subTextStyle}>Completed: <strong>{todayPanchang.nakshatra?.percentCompleted?.toFixed(2)}%</strong></div>
                <div style={miniTextStyle}>Index: {(todayPanchang.nakshatra?.index ?? 0) + 1}/27</div>
              </div>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>Yoga</h4>
                <div style={valueStyle}>{todayPanchang.yoga?.name}</div>
                <div style={subTextStyle}>Completed: <strong>{todayPanchang.yoga?.percentCompleted?.toFixed(2)}%</strong></div>
                <div style={miniTextStyle}>Index: {(todayPanchang.yoga?.index ?? 0) + 1}/27</div>
              </div>
              <div style={todayCardStyle}>
                <h4 style={sectionHeaderStyle}>Karana (Half-Tithi)</h4>
                <div style={valueStyle}>{todayPanchang.karana?.name}</div>
                <div style={subTextStyle}>Completed: <strong>{todayPanchang.karana?.percentCompleted?.toFixed(2)}%</strong></div>
                <div style={miniTextStyle}>Index: {(todayPanchang.karana?.index ?? 0) + 1}/60</div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Birth Panchang Section */}
      <div style={{ marginBottom: '2rem' }}>
        <h3 style={{ color: 'var(--primary)', marginBottom: '1rem' }}>📜 Birth Panchang</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
          
          {/* Vaar */}
          <div style={cardStyle}>
            <h4 style={sectionHeaderStyle}>Vaar (Day of Week)</h4>
            <div style={valueStyle}>{vaar.name}</div>
            <div style={subTextStyle}>Ruler: <strong>{vaar.ruler}</strong></div>
          </div>

          {/* Tithi */}
          <div style={cardStyle}>
            <h4 style={sectionHeaderStyle}>Tithi (Lunar Day)</h4>
            <div style={valueStyle}>{tithi.name}</div>
            <div style={subTextStyle}>Completed: <strong>{tithi.percentCompleted.toFixed(2)}%</strong></div>
            <div style={miniTextStyle}>Index: {tithi.index + 1}/30</div>
          </div>

          {/* Nakshatra */}
          <div style={cardStyle}>
            <h4 style={sectionHeaderStyle}>Nakshatra (Lunar Mansion)</h4>
            <div style={valueStyle}>
              {nakshatra.name} <span style={{ fontSize: '1rem', fontWeight: 400, color: 'var(--text-muted)' }}>(Pada {nakshatra.pada})</span>
            </div>
            <div style={subTextStyle}>Completed: <strong>{nakshatra.percentCompleted.toFixed(2)}%</strong></div>
            <div style={miniTextStyle}>Index: {nakshatra.index + 1}/27</div>
          </div>

          {/* Yoga */}
          <div style={cardStyle}>
            <h4 style={sectionHeaderStyle}>Yoga</h4>
            <div style={valueStyle}>{yoga.name}</div>
            <div style={subTextStyle}>Completed: <strong>{yoga.percentCompleted.toFixed(2)}%</strong></div>
            <div style={miniTextStyle}>Index: {yoga.index + 1}/27</div>
          </div>

          {/* Karana */}
          <div style={cardStyle}>
            <h4 style={sectionHeaderStyle}>Karana (Half-Tithi)</h4>
            <div style={valueStyle}>{karana.name}</div>
            <div style={subTextStyle}>Completed: <strong>{karana.percentCompleted.toFixed(2)}%</strong></div>
            <div style={miniTextStyle}>Index: {karana.index + 1}/60</div>
          </div>

        </div>
      </div>

      {/* Moving Quartz Clocks */}
      <div style={{ marginTop: '3rem', borderTop: '1px solid var(--border)', paddingTop: '2rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '2rem' }}>
          <h3 style={{ color: 'var(--primary)', marginBottom: '1rem', textAlign: 'center' }}>Transit Quartz Clocks (36-Hour Overview)</h3>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'var(--card-bg)', padding: '0.75rem 1.5rem', borderRadius: '12px', border: '1px solid var(--border)', flexWrap: 'wrap', justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <label htmlFor="clock-date" style={{ color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: 500 }}>Select Date:</label>
              <input 
                id="clock-date"
                type="date" 
                value={clockDate} 
                onChange={(e) => setClockDate(e.target.value)} 
                className="form-input"
                style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--foreground)' }}
              />
            </div>
            
            <div style={{ width: '1px', height: '30px', background: 'var(--border)', margin: '0 0.5rem' }}></div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: '300px' }}>
               <LocationAutocomplete 
                 defaultLabel="Chart Location" 
                 onSelect={(lat, lon) => { setClockLat(lat); setClockLon(lon); }} 
               />
            </div>
          </div>
        </div>
        
        {loadingClocks && <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Calculating hourly transit data...</p>}
        
        {!loadingClocks && clockData.length === 36 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '2rem' }}>
            <PanchangQuartzClock 
              title={`${clockDate} (00:00 - 12:00)`} 
              startHourOffset={0} 
              data={clockData.slice(0, 12)} 
            />
            <PanchangQuartzClock 
              title={`${clockDate} (12:00 - 00:00)`} 
              startHourOffset={12} 
              data={clockData.slice(12, 24)} 
            />
            <PanchangQuartzClock 
              title={`Next Day (00:00 - 12:00)`} 
              startHourOffset={24} 
              data={clockData.slice(24, 36)} 
            />
          </div>
        )}
      </div>
    </div>
  );
}
