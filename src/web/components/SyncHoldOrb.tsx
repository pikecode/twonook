import { useEffect, useRef, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomMember, SyncHoldState } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { triggerHaptic } from '@web/lib/storage';
import { Sparkles } from 'lucide-react';

interface SyncHoldOrbProps {
  lang: Lang;
  selfId: string;
  members: RoomMember[];
  syncHold: SyncHoldState | null;
  onSyncHold: (holding: boolean, burst?: boolean) => void;
}

const HOLD_DURATION_MS = 3000;

export function SyncHoldOrb({
  lang,
  selfId,
  members,
  syncHold,
  onSyncHold,
}: SyncHoldOrbProps) {
  const [selfHolding, setSelfHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const keepAliveRef = useRef<number | null>(null);
  const bothStartRef = useRef<number | null>(null);
  const burstSentRef = useRef(false);
  const lastHapticStepRef = useRef(0);

  const partner = members.find((m) => m.id !== selfId);
  const holders = syncHold?.holderIds ?? [];
  const partnerHolding = Boolean(
    partner && holders.some((id) => id !== selfId)
  );
  const bothHolding = selfHolding && partnerHolding;
  const burstCount = syncHold?.burstCount ?? 0;

  // Keepalive ping while self is holding so server 8s TTL never expires mid-hold
  useEffect(() => {
    if (!selfHolding) {
      if (keepAliveRef.current) {
        window.clearInterval(keepAliveRef.current);
        keepAliveRef.current = null;
      }
      return;
    }
    keepAliveRef.current = window.setInterval(() => {
      onSyncHold(true, false);
    }, 3200);
    return () => {
      if (keepAliveRef.current) {
        window.clearInterval(keepAliveRef.current);
        keepAliveRef.current = null;
      }
    };
  }, [selfHolding, onSyncHold]);

  // Animate 3-second dual resonance charge when BOTH members hold simultaneously
  useEffect(() => {
    if (!bothHolding) {
      bothStartRef.current = null;
      burstSentRef.current = false;
      lastHapticStepRef.current = 0;
      setProgress(0);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    bothStartRef.current = performance.now();
    triggerHaptic([14, 30, 14]);
    audioEngine.playGentleChime('nudge');

    const tick = (now: number) => {
      const start = bothStartRef.current;
      if (start === null) return;
      const elapsed = now - start;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      setProgress(pct);

      const step = Math.floor(elapsed / 950);
      if (step > lastHapticStepRef.current && step <= 2) {
        lastHapticStepRef.current = step;
        triggerHaptic(16 + step * 8);
      }

      if (pct >= 1 && !burstSentRef.current) {
        burstSentRef.current = true;
        triggerHaptic([24, 40, 28, 40, 36]);
        onSyncHold(true, true);
        setSelfHolding(false);
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [bothHolding, onSyncHold]);

  const startHold = () => {
    if (selfHolding) return;
    setSelfHolding(true);
    triggerHaptic(12);
    onSyncHold(true, false);
  };

  const endHold = () => {
    if (!selfHolding) return;
    setSelfHolding(false);
    if (!burstSentRef.current) {
      onSyncHold(false, false);
    }
  };

  const label = bothHolding
    ? t(
        lang,
        `同频蓄力中… ${Math.max(1, Math.ceil((1 - progress) * 3))} 秒后绽放烟花！`,
        `Resonating together... ${Math.max(1, Math.ceil((1 - progress) * 3))}s!`
      )
    : partnerHolding && partner
    ? t(
        lang,
        `${partner.nickname} 正在按住屏幕！快一起按住 3 秒`,
        `${partner.nickname} is holding! Press & hold for 3s!`
      )
    : selfHolding
    ? partner
      ? t(
          lang,
          `已向 ${partner.nickname} 发出共振信号 · 等 TA 一起按住…`,
          `Signaling ${partner.nickname} — waiting for them to hold...`
        )
      : t(
          lang,
          '等对方进房后，一起按住 3 秒即可触发共同烟花',
          'Invite your +1 so you can both hold for 3s together'
        )
    : t(lang, '双人同时按住 3 秒 · 放一场共同烟花', 'Hold together 3s · launch shared fireworks');

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold();
      }}
      onPointerUp={endHold}
      onPointerCancel={endHold}
      onContextMenu={(e) => e.preventDefault()}
      className="relative w-full min-h-[44px] px-3.5 py-2 rounded-xl overflow-hidden flex items-center justify-between gap-2 text-left select-none cursor-pointer transition-transform active:scale-[0.99]"
      style={{
        backgroundColor: partnerHolding && !selfHolding
          ? 'var(--terracotta-soft)'
          : 'var(--bg-muted)',
        border:
          bothHolding || partnerHolding
            ? '1.5px solid var(--terracotta)'
            : selfHolding
            ? '1.5px solid var(--sage)'
            : '1px solid var(--border-warm)',
        WebkitTouchCallout: 'none',
      }}
    >
      {/* Dynamic progress glow bar */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-75"
        style={{
          width: bothHolding
            ? `${Math.round(progress * 100)}%`
            : selfHolding
            ? '22%'
            : '0%',
          background: bothHolding
            ? 'linear-gradient(90deg, rgba(192,122,88,0.28), rgba(229,181,125,0.42))'
            : 'rgba(91,128,110,0.16)',
        }}
      />

      <div className="relative z-10 flex items-center gap-2 min-w-0">
        <Sparkles
          className={`w-4 h-4 shrink-0 ${bothHolding || partnerHolding ? 'animate-spin' : ''}`}
          style={{
            color: bothHolding || partnerHolding ? 'var(--terracotta)' : 'var(--amber)',
          }}
        />
        <span
          className="text-xs font-semibold truncate"
          style={{
            color: partnerHolding || bothHolding ? 'var(--terracotta)' : 'var(--ink)',
          }}
        >
          {label}
        </span>
      </div>

      <span
        className="relative z-10 shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
        style={{
          backgroundColor:
            bothHolding || partnerHolding
              ? 'var(--terracotta-fill)'
              : selfHolding
              ? 'var(--sage-fill)'
              : 'var(--bg-card)',
          color:
            bothHolding || partnerHolding
              ? 'var(--on-terracotta)'
              : selfHolding
              ? 'var(--on-sage)'
              : 'var(--ink-soft)',
          border:
            bothHolding || partnerHolding || selfHolding
              ? 'none'
              : '1px solid var(--border-warm)',
        }}
      >
        {bothHolding
          ? `${Math.round(progress * 100)}%`
          : selfHolding
          ? t(lang, '按住中…', 'Holding...')
          : burstCount > 0
          ? t(lang, `共放 ${burstCount} 场`, `${burstCount}×`)
          : t(lang, '长按', 'Hold')}
      </span>
    </button>
  );
}
