import { ImageResponse } from 'next/og';

// Link preview image used when the site is shared (WhatsApp, X, Facebook...)
export const alt = 'Tara Nirnay – Vedic Astrology Charts, Dasha & Transits';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #FBF3DF 0%, #F1DFB4 100%)',
          fontFamily: 'serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 420,
            height: 420,
            position: 'absolute',
            borderRadius: '50%',
            border: '2px solid rgba(201,168,106,0.35)',
          }}
        />
        <div style={{ fontSize: 120, fontWeight: 700, color: '#B8924A', letterSpacing: 2 }}>Tara Nirnay</div>
        <div style={{ fontSize: 40, color: '#5E6B66', marginTop: 16 }}>
          Vedic Astrology Charts · Dasha · Transits
        </div>
        <div style={{ fontSize: 28, color: '#8A7A5A', marginTop: 40 }}>taranirnay.com</div>
      </div>
    ),
    size,
  );
}
