import { useEffect, useRef, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomMember, SyncBurstEffect, SyncHoldState } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { triggerHaptic } from '@web/lib/storage';
import { Sparkles } from 'lucide-react';

interface SyncHoldOrbProps {
  lang: Lang;
  selfId: string;
  members: RoomMember[];
  syncHold: SyncHoldState | null;
  onSyncHold: (holding: boolean, burst?: boolean, effect?: SyncBurstEffect) => void;
  onSoloPreview?: (effect: SyncBurstEffect) => void;
}

const HOLD_DURATION_MS = 3000;

const EFFECTS: { id: SyncBurstEffect; emoji: string; zh: string; en: string }[] = [
  { id: 'fireworks', emoji: '🎆', zh: '放烟花', en: 'Fireworks' },
  { id: 'meteors', emoji: '🌠', zh: '看流星', en: 'Meteors' },
  { id: 'snow', emoji: '❄️', zh: '看下雪', en: 'Snowfall' },
];

export function SyncHoldOrb({
  lang,
  selfId,
  members,
  syncHold,
  onSyncHold,
  onSoloPreview,
}: SyncHoldOrbProps) {
  const [selfHolding, setSelfHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedEffect, setSelectedEffect] = useState<SyncBurstEffect>(syncHold?.effect ?? 'fireworks');
  const rafRef = useRef<number | null>(null);
  const keepAliveRef = useRef<number | null>(null);
  const bothStartRef = useRef<number | null>(null);
  const burstSentRef = useRef(false);
  const lastHapticStepRef = useRef(0);

  useEffect(() => {
    if (syncHold?.effect) {
      setSelectedEffect(syncHold.effect);
    }
  }, [syncHold?.effect]);

  const partner = members.find((m) => m.id !== selfId);
  const holders = syncHold?.holderIds ?? [];
  const partnerHolding = Boolean(partner && holders.some((id) => id !== selfId));
  const bothHolding = selfHolding && partnerHolding;
  const burstCount = syncHold?.burstCount ?? 0;
  const effectMeta = EFFECTS.find((e) => e.id === selectedEffect) ?? EFFECTS[0];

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
      onSyncHold(true, false, selectedEffect);
    }, 3200);
    return () => {
      if (keepAliveRef.current) {
        window.clearInterval(keepAliveRef.current);
        keepAliveRef.current = null;
      }
    };
  }, [selfHolding, onSyncHold, selectedEffect]);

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
        onSyncHold(true, true, selectedEffect);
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
  }, [bothHolding, onSyncHold, selectedEffect]);

  const startHold = () => {
    if (selfHolding) return;
    setSelfHolding(true);
    triggerHaptic(12);
    onSyncHold(true, false, selectedEffect);
  };

  const endHold = () => {
    if (!selfHolding) return;
    setSelfHolding(false);
    if (!burstSentRef.current) {
      onSyncHold(false, false, selectedEffect);
    }
  };

  const effectWord = t(lang, effectMeta.zh, effectMeta.en);
  const label = bothHolding
    ? t(
        lang,
        `同频蓄力中… ${Math.max(1, Math.ceil((1 - progress) * 3))} 秒后一起${effectWord}！`,
        `Resonating together... ${Math.max(1, Math.ceil((1 - progress) * 3))}s!`
      )
    : partnerHolding && partner
    ? t(
        lang,
        `${partner.nickname} 正在按住！快一起按住 3 秒${effectWord}`,
        `${partner.nickname} is holding! Press & hold 3s for ${effectWord}!`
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
          `等对方进房后，一起按住 3 秒就能同屏${effectWord}`,
          `Invite your +1 to hold 3s together for ${effectWord}`
        )
    : partner?.online
    ? t(lang, `双人同时按住 3 秒 · 一起${effectWord}`, `Hold together 3s · ${effectWord}`)
    : t(lang, `按住 3 秒同屏${effectWord}（TA 上线即可共振）`, `Hold 3s together for ${effectWord}`);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {EFFECTS.map((item) => {
            const active = selectedEffect === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  triggerHaptic(8);
                  setSelectedEffect(item.id);
                  onSyncHold(false, false, item.id);
                }}
                className="min-h-[34px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                  color: active ? 'var(--terracotta)' : 'var(--ink-soft)',
                  border: `1px solid ${active ? 'var(--terracotta)' : 'transparent'}`,
                }}
              >
                <span>{item.emoji}</span>
                <span>{t(lang, item.zh, item.en)}</span>
              </button>
            );
          })}
        </div>

        {onSoloPreview && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              onSoloPreview(selectedEffect);
            }}
            className="min-h-[34px] px-2.5 rounded-full text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
          >
            {t(lang, '先预览', 'Preview')}
          </button>
        )}
      </div>

      <button
        type="button"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          startHold();
        }}
        onPointerUp={endHold}
        onPointerCancel={endHold}
        onLostPointerCapture={endHold}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            endHold();
          }
        }}
        className="w-full relative overflow-hidden rounded-2xl px-4 py-3 min-h-[50px] flex items-center justify-between gap-2.5 text-left select-none touch-none cursor-pointer transition-transform active:scale-[0.985]"
        style={{
          backgroundColor: bothHolding
            ? 'var(--terracotta-soft)'
            : partnerHolding
            ? 'var(--amber-soft)'
            : selfHolding
            ? 'var(--sage-soft)'
            : 'var(--bg-muted)',
          border: `1.5px solid ${
            bothHolding
              ? 'var(--terracotta)'
              : partnerHolding
              ? 'var(--amber)'
              : selfHolding
              ? 'var(--sage)'
              : 'var(--border-warm)'
          }`,
        }}
      >
        {/* Smooth horizontal charge fill */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 pointer-events-none transition-[width] duration-75"
          style={{
            width: `${Math.round((bothHolding ? progress : selfHolding ? 0.14 : 0) * 100)}%`,
            backgroundColor: bothHolding ? 'rgba(157, 85, 54, 0.22)' : 'rgba(61, 91, 77, 0.14)',
          }}
        />

        <span className="relative z-10 flex items-center gap-2 min-w-0">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-sm ${
              partnerHolding || bothHolding ? 'animate-pulse' : ''
            }`}
            style={{
              backgroundColor: bothHolding
                ? 'var(--terracotta-fill)'
                : partnerHolding
                ? 'var(--amber)'
                : 'var(--bg-card)',
              color: bothHolding || partnerHolding ? '#FFFFFF' : 'var(--terracotta)',
            }}
          >
            {bothHolding || partnerHolding ? <Sparkles className="w-3.5 h-3.5" /> : effectMeta.emoji}
          </span>
          <span className="text-xs font-semibold leading-snug">{label}</span>
        </span>

        {burstCount > 0 && (
          <span
            className="relative z-10 text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 tabular-nums"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
          >
            ✨ {burstCount}
          </span>
        )}
      </button>
    </div>
  );
}
