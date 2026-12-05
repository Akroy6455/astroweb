'use client';

// Night sky behind the page in the dark theme: twinkling stars that drift slowly, a few bright ones
// with a soft halo, and now and then a shooting star. One fixed canvas, about 30 frames a second,
// paused while the tab is hidden, and drawn once without motion for prefers-reduced-motion.

import { useEffect, useRef } from 'react';
import { useTheme } from './ThemeProvider';

type Star = { x: number; y: number; r: number; a: number; tw: number; ph: number; color: string; depth: number };
type Meteor = { x: number; y: number; vx: number; vy: number; life: number; max: number };

// Mostly white, some faintly blue or gold, like a real sky
const TINTS = ['255,255,255', '255,255,255', '255,255,255', '214,226,255', '255,236,200'];
const FRAME_MS = 1000 / 30;

function makeStars(w: number, h: number): Star[] {
  const count = Math.min(420, Math.round((w * h) / 4200));
  return Array.from({ length: count }, () => {
    const big = Math.random() < 0.04;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      // Small stars far outnumber big ones
      r: big ? 1.3 + Math.random() * 0.9 : 0.25 + Math.random() ** 2.2 * 1.1,
      a: big ? 0.85 + Math.random() * 0.15 : 0.25 + Math.random() * 0.65,
      tw: 0.4 + Math.random() * 1.6,
      ph: Math.random() * Math.PI * 2,
      color: TINTS[Math.floor(Math.random() * TINTS.length)],
      depth: 0.2 + Math.random() * 0.8,
    };
  });
}

export default function Starfield() {
  const { theme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const on = theme === 'dark';

  useEffect(() => {
    if (!on) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, stars: Star[] = [];
    let meteor: Meteor | null = null;
    let nextMeteor = performance.now() + 4000 + Math.random() * 6000;
    let raf = 0, last = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = makeStars(w, h);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const sec = t / 1000;
      for (const s of stars) {
        if (!still) {
          // Drift slowly left; nearer stars (higher depth) move a little faster
          s.x -= 0.012 * s.depth;
          if (s.x < -2) { s.x = w + 2; s.y = Math.random() * h; }
        }
        const alpha = still ? s.a : s.a * (0.65 + 0.35 * Math.sin(sec * s.tw + s.ph));
        if (s.r > 1.2) {
          const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 5);
          halo.addColorStop(0, `rgba(${s.color},${alpha * 0.35})`);
          halo.addColorStop(1, `rgba(${s.color},0)`);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${s.color},${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (still) return;
      if (!meteor && t > nextMeteor) {
        const angle = (Math.PI / 180) * (20 + Math.random() * 25);
        const speed = 9 + Math.random() * 6;
        meteor = { x: w * (0.2 + Math.random() * 0.8), y: h * Math.random() * 0.4, vx: -Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0, max: 45 + Math.random() * 25 };
      }
      if (meteor) {
        const m = meteor;
        m.x += m.vx; m.y += m.vy; m.life++;
        const fade = Math.sin((m.life / m.max) * Math.PI);
        const tail = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 9, m.y - m.vy * 9);
        tail.addColorStop(0, `rgba(255,244,220,${0.9 * fade})`);
        tail.addColorStop(1, 'rgba(255,244,220,0)');
        ctx.strokeStyle = tail;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * 9, m.y - m.vy * 9);
        ctx.stroke();
        if (m.life >= m.max || m.x < -50 || m.y > h + 50) {
          meteor = null;
          nextMeteor = t + 7000 + Math.random() * 9000;
        }
      }
    };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < FRAME_MS) return;
      last = t;
      draw(t);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !still) raf = requestAnimationFrame(loop);
    };

    const onResize = () => {
      resize();
      if (still) draw(performance.now());
    };

    resize();
    if (still) draw(performance.now());
    else raf = requestAnimationFrame(loop);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [on]);

  if (!on) return null;
  return <canvas ref={canvasRef} className="starfield" aria-hidden="true" />;
}
