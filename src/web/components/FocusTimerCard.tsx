import { useEffect, useId, useRef, useState } from 'react';
import { t } from '@shared/i18n';
import type { FocusState, Lang, RoomMember } from '@shared/protocol';
import { ChevronDown, ChevronUp, Play, Square, Timer } from 'lucide-react';

interface FocusTimerCardProps {
  lang: Lang;
  focus: FocusState;
  members: RoomMember[];
  selfId: string;
  onStartFocus: (durationSec: number, label: string) => void;
  onStopFocus: () => void;
  onCompleteFocus: () => void;
  /** Omit outer card border & duplicate toggle header when nested inside the Soundscape card */
  embedded?: boolean;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function FocusTimerCard({
  lang,
  focus,
  members,
  selfId,
  onStartFocus,
  onStopFocus,
  onCompleteFocus,
  embedded = false,
}: FocusTimerCardProps) {
  const [selectedMins, setSelectedMins] = useState(25);
  const [focusLabel, setFocusLabel] = useState('');
  const [focusExpanded, setFocusExpanded] = useState(true);
  const [completedMins, setCompletedMins] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const focusLabelId = useId();
  const completedSessionRef = useRef<number | null>(null);

  useEffect(() => {
    if (!focus.active) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [focus.active, focus.endsAt]);

  const remainingSec =
    focus.active && focus.endsAt ? Math.max(0, Math.ceil((focus.endsAt - nowMs) / 1000)) : 0;

  useEffect(() => {
    if (
      focus.active &&
      focus.endsAt &&
      remainingSec === 0 &&
      completedSessionRef.current !== focus.endsAt
    ) {
      completedSessionRef.current = focus.endsAt;
      setCompletedMins(Math.max(1, Math.round(focus.durationSec / 60)));
      onCompleteFocus();
    }
  }, [focus.active, focus.endsAt, focus.durationSec, remainingSec, onCompleteFocus]);

  const focusStarter = members.find((m) => m.id === focus.startedBy);

  return (
    <section className={embedded ? 'space-y-2.5 pt-0.5' : 'nook-card rounded-[20px] p-4 sm:p-5 space-y-3'}>
      {focus.active ? (
        <div className="text-center space-y-3 py-1">
          <div className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
            {focusStarter
              ? focusStarter.id === selfId
                ? t(lang, '你开启了一段静心陪伴', 'You started a quiet session')
                : t(lang, `${focusStarter.nickname} 正在专心做手头小事`, `${focusStarter.nickname} is in quiet focus`)
              : t(lang, '静心陪伴中', 'In quiet company')}
            {focus.label ? ` · ${focus.label}` : ''}
          </div>

          <div className="font-serif-editorial text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums">
            {formatSeconds(remainingSec)}
          </div>

          <div className="flex items-center justify-center pt-1">
            <button
              type="button"
              onClick={onStopFocus}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <Square className="w-3.5 h-3.5" />
              {t(lang, '轻轻结束', 'End gently')}
            </button>
          </div>
        </div>
      ) : completedMins !== null ? (
        <div
          className="rounded-2xl p-4 text-center space-y-3"
          style={{ backgroundColor: 'var(--sage-soft)' }}
        >
          <p className="font-serif-editorial text-base font-semibold" style={{ color: 'var(--sage)' }}>
            {t(
              lang,
              `刚刚一起安静走过了 ${completedMins} 分钟 🌿`,
              `You shared ${completedMins} quiet minutes together 🌿`
            )}
          </p>
          <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '辛苦啦，伸个懒腰喝口温水吧', 'Well done — stretch your shoulders and take a sip of water')}
          </p>
          <button
            type="button"
            onClick={() => setCompletedMins(null)}
            className="min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
          >
            {t(lang, '收下这份安静', 'Keep this calm')}
          </button>
        </div>
      ) : (
        <>
          {!embedded && (
            <button
              type="button"
              onClick={() => setFocusExpanded((v) => !v)}
              aria-expanded={focusExpanded}
              className="w-full flex items-center justify-between gap-2 text-left min-h-[36px] cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Timer className="w-4 h-4 shrink-0" style={{ color: 'var(--amber)' }} />
                <div className="min-w-0">
                  <div className="font-serif-editorial text-base font-semibold">
                    {t(lang, '同屏静心专注钟', 'Quiet Co-Focus Timer')}
                  </div>
                  <p className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '各自学习或工作，一起安静走完 15 / 25 / 45 分钟', 'Work or study side by side for 15 / 25 / 45 min')}
                  </p>
                </div>
              </div>
              <span
                className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                {focusExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>
          )}

          {(embedded || focusExpanded) && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-2">
                {[15, 25, 45].map((mins) => {
                  const active = selectedMins === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedMins(mins)}
                      className="flex-1 min-h-[44px] rounded-xl text-sm font-medium transition-all cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-muted)',
                        color: active ? 'var(--on-sage)' : 'var(--ink)',
                        border: `1px solid ${active ? 'var(--sage-fill)' : 'var(--border-warm)'}`,
                      }}
                    >
                      {mins} {t(lang, '分钟', 'min')}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <label htmlFor={focusLabelId} className="sr-only">
                  {t(lang, '手头小事', 'What you are working on')}
                </label>
                <input
                  id={focusLabelId}
                  type="text"
                  maxLength={40}
                  value={focusLabel}
                  onChange={(e) => setFocusLabel(e.target.value)}
                  placeholder={t(
                    lang,
                    '手头小事（选填：看书 / 写方案 / 放空）',
                    'Optional note (reading, studying, resting)'
                  )}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setCompletedMins(null);
                    onStartFocus(selectedMins * 60, focusLabel);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 rounded-xl text-sm font-semibold cursor-pointer transition-transform active:scale-95 shrink-0"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  <Play className="w-4 h-4" />
                  {t(lang, '一起专注一会', 'Start together')}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
