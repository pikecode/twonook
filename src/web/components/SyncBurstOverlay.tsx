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
  trail?: number;
}

const PALETTE = ['#F4C66A', '#E88B67', '#7FC4A3', '#FFF0C4', '#E57F73', '#A7D4BE', '#F6D78E'];

/**
 * Full-screen non-blocking celebratory overlay supporting 3 shared spectacles:
 * - fireworks (全屏多波次烟花 + 暮光衬托)
 * - meteors (全屏多高度斜划流星雨 + 发光尾迹)
 * - snow (全屏安静初雪)
 * All 3 effects span the full viewport height (top, middle, bottom) so users see them
 * immediately regardless of scroll position or light/dark theme.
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

    let w = window.innerWidth;
    let h = window.innerHeight;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: Particle[] = [];
    const timers: number[] = [];
    const intervals: number[] = [];

    const spawnBurst = (cx: number, cy: number, count: number) => {
      const ringColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 2.0 + Math.random() * 5.2;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          color: i % 3 === 0 ? ringColor : PALETTE[Math.floor(Math.random() * PALETTE.length)],
          size: 2.6 + Math.random() * 3.0,
          alpha: 1,
          decay: 0.0085 + Math.random() * 0.007,
          kind: 'spark',
        });
      }
    };

    const spawnMeteor = (bright = false, bandY?: number) => {
      // Distribute meteors across the entire screen height (upper, mid, lower bands)
      const startY = bandY !== undefined ? bandY : Math.random() * h * 0.72 - 20;
      const startX = w * (0.28 + Math.random() * 0.85);
      particles.push({
        x: startX,
        y: startY,
        vx: -4.6 - Math.random() * 4.0,
        vy: 2.8 + Math.random() * 2.6,
        color: bright ? '#FFF7DA' : '#FAD98A',
        size: bright ? 3.8 : 2.8,
        alpha: 1,
        decay: 0.0075 + Math.random() * 0.0055,
        kind: 'meteor',
        trail: bright ? 16 : 12,
      });
    };

    const spawnSnowflake = (initialY?: number) => {
      particles.push({
        x: Math.random() * w,
        y: initialY ?? -10,
        vx: (Math.random() - 0.5) * 0.5,
        vy: 1.1 + Math.random() * 1.9,
        color: isDark ? '#F5F7FA' : '#FFFFFF',
        size: 2.2 + Math.random() * 3.6,
        alpha: 0.76 + Math.random() * 0.24,
        decay: 0.0022,
        kind: 'snow',
        sway: 0.4 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
      });
    };

    if (effect === 'fireworks') {
      // Full-screen multi-wave fireworks spanning upper, middle, and lower viewport!
      const waves: [number, number, number, number][] = [
        [0.5, 0.46, 40, 0],
        [0.24, 0.28, 34, 220],
        [0.76, 0.64, 34, 480],
        [0.72, 0.26, 36, 820],
        [0.28, 0.7, 36, 1180],
        [0.52, 0.34, 42, 1600],
        [0.36, 0.54, 36, 2050],
        [0.68, 0.48, 38, 2550],
        [0.5, 0.66, 40, 3050],
      ];
      waves.forEach(([rx, ry, count, delay]) => {
        if (delay === 0) {
          spawnBurst(w * rx, h * ry, count);
        } else {
          timers.push(window.setTimeout(() => spawnBurst(w * rx, h * ry, count), delay));
        }
      });
      intervals.push(window.setInterval(() => spawnMeteor(false), 380));
    } else if (effect === 'meteors') {
      // Immediate full-viewport shower across top, middle, and lower sky
      const initialBands = [0.06, 0.22, 0.38, 0.54, 0.68, 0.16, 0.46, 0.62];
      initialBands.forEach((ratio, i) => {
        timers.push(
          window.setTimeout(() => spawnMeteor(i % 2 === 0, h * ratio), i * 110)
        );
      });
      intervals.push(
        window.setInterval(() => {
          spawnMeteor(Math.random() < 0.45);
          if (Math.random() < 0.6) spawnMeteor(false);
        }, 145)
      );
    } else if (effect === 'snow') {
      for (let i = 0; i < 46; i++) {
        spawnSnowflake(Math.random() * h * 0.85);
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
      ctx.clearRect(0, 0, w, h);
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
            p.vy += 0.05;
            p.vx *= 0.986;
          }
          p.alpha -= p.decay;
        }
        if (p.alpha <= 0 || p.y > h + 32 || p.x < -80) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.kind === 'meteor') {
          const mult = p.trail ?? 12;
          const grad = ctx.createLinearGradient(p.x, p.y, p.x - p.vx * mult, p.y - p.vy * mult);
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.2, p.color);
          grad.addColorStop(1, 'rgba(250,217,138,0)');
          ctx.shadowColor = 'rgba(255,232,168,0.85)';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = grad;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * mult, p.y - p.vy * mult);
          ctx.stroke();
          // Crisp star head
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'snow') {
          ctx.shadowColor = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(120,145,175,0.45)';
          ctx.shadowBlur = 4;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = isDark ? 8 : 10;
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
      window.removeEventListener('resize', resize);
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

  const needsTwilightVeil = effect === 'fireworks' || effect === 'meteors';

  return (
    <div
      aria-live="polite"
      className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-start pt-16 overflow-hidden"
    >
      {/* Gentle full-screen twilight veil so fireworks & meteors pop vividly even on light warm-paper mode */}
      {needsTwilightVeil && (
        <div
          aria-hidden="true"
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: isDark
              ? 'radial-gradient(circle at 50% 45%, rgba(18,24,32,0.18), rgba(10,14,20,0.42))'
              : 'radial-gradient(circle at 50% 45%, rgba(28,34,46,0.22), rgba(20,26,38,0.38))',
          }}
        />
      )}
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
