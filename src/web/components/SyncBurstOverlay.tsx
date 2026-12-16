import { useEffect, useRef } from 'react';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';

interface SyncBurstOverlayProps {
  lang: Lang;
  burstCount: number;
  isDark: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  decay: number;
  trail?: boolean;
}

const PALETTE = ['#E8B973', '#D48464', '#7AA68F', '#F7E7C6', '#C97B63', '#A8C7B4'];

/**
 * Full-screen non-blocking celebratory fireworks & meteor shower overlay
 * triggered when BOTH members hold the resonance orb together for 3 seconds.
 */
export function SyncBurstOverlay({ lang, burstCount, isDark }: SyncBurstOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles: Particle[] = [];
    const spawnBurst = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 1.8 + Math.random() * 4.4;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 2.2 + Math.random() * 2.8,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.01,
        });
      }
    };

    const spawnMeteor = () => {
      particles.push({
        x: window.innerWidth * (0.15 + Math.random() * 0.7),
        y: -12,
        vx: -3.2 - Math.random() * 2.5,
        vy: 4.5 + Math.random() * 2.8,
        color: '#F9E6B8',
        size: 2.6,
        alpha: 0.95,
        decay: 0.014,
        trail: true,
      });
    };

    // Launch 4 choreographed warm bursts across upper sky
    const w = window.innerWidth;
    const h = window.innerHeight;
    spawnBurst(w * 0.5, h * 0.28, 36);
    const t1 = window.setTimeout(() => spawnBurst(w * 0.28, h * 0.24, 28), 380);
    const t2 = window.setTimeout(() => spawnBurst(w * 0.72, h * 0.22, 28), 760);
    const t3 = window.setTimeout(() => spawnBurst(w * 0.5, h * 0.34, 34), 1250);
    const t4 = window.setInterval(spawnMeteor, 260);

    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (!p.trail) {
          p.vy += 0.055;
          p.vx *= 0.985;
        }
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.trail) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 5.5, p.y - p.vy * 5.5);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      raf = window.requestAnimationFrame(render);
    };
    raf = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearInterval(t4);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-start pt-20 overflow-hidden"
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      <div
        role="status"
        className="relative z-10 px-5 py-3 rounded-full text-xs sm:text-sm font-semibold shadow-xl animate-float-toast backdrop-blur-md"
        style={{
          backgroundColor: isDark ? 'rgba(35,38,36,0.92)' : 'rgba(253,250,244,0.95)',
          color: 'var(--ink)',
          border: '1.5px solid var(--amber)',
        }}
      >
        {t(
          lang,
          `✨ 同频成功！属于你们的第 ${Math.max(1, burstCount)} 场流星烟花`,
          `✨ In sync! Shared firework #${Math.max(1, burstCount)} just bloomed`
        )}
      </div>
    </div>
  );
}
