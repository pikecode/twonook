import { useEffect, useRef } from 'react';
import { t } from '@shared/i18n';
import type { Lang, SyncBurstEffect } from '@shared/protocol';

interface SyncBurstOverlayProps {
  lang: Lang;
  burstCount: number;
  effect?: SyncBurstEffect;
  preview?: boolean;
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
  kind: 'spark' | 'meteor' | 'snow';
  sway?: number;
  phase?: number;
}

const PALETTE = ['#E8B973', '#D48464', '#7AA68F', '#F7E7C6', '#C97B63', '#A8C7B4'];

/**
 * Full-screen non-blocking celebratory overlay supporting 3 shared spectacles:
 * - fireworks (烟花)
 * - meteors (流星雨)
 * - snow (初雪)
 */
export function SyncBurstOverlay({
  lang,
  burstCount,
  effect = 'fireworks',
  preview = false,
  isDark,
}: SyncBurstOverlayProps) {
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
    const timers: number[] = [];
    const intervals: number[] = [];
    const w = window.innerWidth;
    const h = window.innerHeight;

    const spawnBurst = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
        const speed = 1.8 + Math.random() * 4.5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 2.2 + Math.random() * 2.8,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.01,
          kind: 'spark',
        });
      }
    };

    const spawnMeteor = (bright = false) => {
      particles.push({
        x: w * (0.2 + Math.random() * 0.85),
        y: -14 + Math.random() * h * 0.25,
        vx: -4.2 - Math.random() * 3.8,
        vy: 3.6 + Math.random() * 3.0,
        color: bright ? '#FFF5D6' : '#F9E6B8',
        size: bright ? 3.2 : 2.3,
        alpha: 0.98,
        decay: 0.012 + Math.random() * 0.008,
        kind: 'meteor',
      });
    };

    const spawnSnowflake = (initialY?: number) => {
      particles.push({
        x: Math.random() * w,
        y: initialY ?? -10,
        vx: (Math.random() - 0.5) * 0.5,
        vy: 1.1 + Math.random() * 1.9,
        color: isDark ? '#F5F7FA' : '#FFFFFF',
        size: 2.0 + Math.random() * 3.6,
        alpha: 0.72 + Math.random() * 0.26,
        decay: 0.0022,
        kind: 'snow',
        sway: 0.4 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
      });
    };

    if (effect === 'fireworks') {
      spawnBurst(w * 0.5, h * 0.28, 36);
      timers.push(window.setTimeout(() => spawnBurst(w * 0.28, h * 0.24, 30), 360));
      timers.push(window.setTimeout(() => spawnBurst(w * 0.72, h * 0.22, 30), 740));
      timers.push(window.setTimeout(() => spawnBurst(w * 0.5, h * 0.34, 36), 1200));
      intervals.push(window.setInterval(() => spawnMeteor(false), 320));
    } else if (effect === 'meteors') {
      for (let i = 0; i < 6; i++) {
        timers.push(window.setTimeout(() => spawnMeteor(i % 2 === 0), i * 140));
      }
      intervals.push(window.setInterval(() => spawnMeteor(Math.random() < 0.35), 160));
    } else if (effect === 'snow') {
      for (let i = 0; i < 42; i++) {
        spawnSnowflake(Math.random() * h * 0.65);
      }
      intervals.push(
        window.setInterval(() => {
          spawnSnowflake();
          spawnSnowflake();
        }, 120)
      );
    }

    let raf = 0;
    let tick = 0;
    const render = () => {
      tick++;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p.kind === 'snow') {
          p.x += p.vx + Math.sin(tick * 0.035 + (p.phase ?? 0)) * (p.sway ?? 0.5);
          p.y += p.vy;
          p.alpha -= p.decay;
        } else {
          p.x += p.vx;
          p.y += p.vy;
          if (p.kind === 'spark') {
            p.vy += 0.055;
            p.vx *= 0.985;
          }
          p.alpha -= p.decay;
        }
        if (p.alpha <= 0 || p.y > window.innerHeight + 24) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.kind === 'meteor') {
          const grad = ctx.createLinearGradient(p.x, p.y, p.x - p.vx * 9, p.y - p.vy * 9);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(249,230,184,0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 9, p.y - p.vy * 9);
          ctx.stroke();
        } else if (p.kind === 'snow') {
          ctx.shadowColor = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(120,145,175,0.4)';
          ctx.shadowBlur = 4;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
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
      timers.forEach((id) => window.clearTimeout(id));
      intervals.forEach((id) => window.clearInterval(id));
    };
  }, [effect, isDark]);

  const title =
    effect === 'meteors'
      ? preview
        ? t(lang, '🌠 窗外落下一场温柔流星雨（等 TA 上线一起看）', '🌠 Meteor shower preview — watch together when they arrive')
        : t(lang, `🌠 同频许愿！属于你们的第 ${Math.max(1, burstCount)} 场流星雨`, `🌠 In sync! Shared meteor shower #${Math.max(1, burstCount)}`)
      : effect === 'snow'
      ? preview
        ? t(lang, '❄️ 窗外飘起了安静初雪（等 TA 上线一起看）', '❄️ First snow preview — watch together when they arrive')
        : t(lang, `❄️ 一起看雪！属于你们的第 ${Math.max(1, burstCount)} 场初雪`, `❄️ In sync! Shared snowfall #${Math.max(1, burstCount)}`)
      : preview
      ? t(lang, '🎆 先放一朵小烟花（等 TA 上线一起同频绽放）', '🎆 Firework preview — launch together when they arrive')
      : t(lang, `🎆 同频成功！属于你们的第 ${Math.max(1, burstCount)} 场共同烟花`, `🎆 In sync! Shared fireworks #${Math.max(1, burstCount)}`);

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
        {title}
      </div>
    </div>
  );
}
