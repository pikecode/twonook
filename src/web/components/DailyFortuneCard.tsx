import { useEffect, useMemo, useState } from 'react';
import { getDailyFortune, getTodayKey } from '@shared/dailyContent';
import { t } from '@shared/i18n';
import type { DailyFortuneState, Lang, RoomMember } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { triggerHaptic } from '@web/lib/storage';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

interface DailyFortuneCardProps {
  lang: Lang;
  roomId: string;
  selfId: string;
  members: RoomMember[];
  dailyFortune: DailyFortuneState | null;
  forceOpen?: boolean;
  onDrawDailyFortune: () => void;
  onInvite?: () => void;
  onShare?: () => void;
}

export function DailyFortuneCard({
  lang,
  roomId,
  selfId,
  members,
  dailyFortune,
  forceOpen = false,
  onDrawDailyFortune,
  onInvite,
  onShare,
}: DailyFortuneCardProps) {
  const partner = members.find((m) => m.id !== selfId);
  const todayKey = dailyFortune?.dateKey || getTodayKey();
  const drawnByIds = dailyFortune?.drawnByIds ?? [];
  const selfDrawn = drawnByIds.includes(selfId);
  const partnerDrawn = Boolean(partner && drawnByIds.includes(partner.id));
  const partnerInvitedMe = Boolean(dailyFortune?.invitedBy && dailyFortune.invitedBy !== selfId && !selfDrawn);
  const todayCard = useMemo(() => getDailyFortune(todayKey, roomId), [todayKey, roomId]);
  const [expanded, setExpanded] = useState<boolean>(forceOpen || partnerInvitedMe);

  useEffect(() => {
    if (forceOpen || partnerInvitedMe) setExpanded(true);
  }, [forceOpen, partnerInvitedMe]);

  const handleDraw = () => {
    triggerHaptic(14);
    audioEngine.playGentleChime('reveal');
    setExpanded(true);
    onDrawDailyFortune();
  };

  return (
    <section
      className="nook-card rounded-[20px] p-3.5 sm:p-4 space-y-3"
      aria-label={t(lang, '今日窗台一签', "Today's windowsill fortune")}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-2 text-left min-h-[36px] cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--amber)' }} />
          <div className="min-w-0">
            <h3 className="font-serif-editorial text-sm sm:text-base font-semibold truncate">
              {t(lang, '今日窗台一签', "Today's Sill Fortune")}
            </h3>
            {!expanded && (
              <p className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
                {selfDrawn
                  ? `🎋 ${t(lang, todayCard.titleZh, todayCard.titleEn)}`
                  : partnerDrawn
                  ? t(lang, `${partner?.nickname ?? 'TA'} 已拆今日签，点开同看`, `${partner?.nickname ?? 'Partner'} opened today's note`)
                  : t(lang, '随缘拆一张今天的温柔小签', "Tap to peek at today's gentle note")}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
            {selfDrawn ? t(lang, '已拆', 'Opened') : todayKey.slice(5)}
          </span>
          <span
            className="w-7 h-7 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </div>
      </button>

      {expanded && (
        <>
          {partnerInvitedMe && (
            <p role="status" className="text-sm">{t(lang, '对方喊你一起开今日签，准备好再拆开。', 'Your partner invited you to open today’s fortune. Open it when ready.')}</p>
          )}
          {selfDrawn ? (
            <div
              className="rounded-2xl p-3.5 space-y-2"
              style={{
                backgroundColor: 'var(--bg-muted)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                  🎋 {t(lang, todayCard.titleZh, todayCard.titleEn)}
                </span>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: partnerDrawn ? 'var(--sage-soft)' : 'var(--bg-card)',
                    color: partnerDrawn ? 'var(--sage)' : 'var(--ink-faint)',
                  }}
                >
                  {partnerDrawn
                    ? t(lang, '两人都已拆签 ✓', 'Both opened ✓')
                    : t(lang, '等你和 TA 同看', 'Shared daily note')}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(lang, todayCard.poemZh, todayCard.poemEn)}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                <div
                  className="text-[11px] font-medium px-2.5 py-1.5 rounded-xl"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
                >
                  ✨ {t(lang, `宜：${todayCard.doZh}`, `Do: ${todayCard.doEn}`)}
                </div>
                <div
                  className="text-[11px] font-medium px-2.5 py-1.5 rounded-xl"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                >
                  🌿 {t(lang, `忌：${todayCard.avoidZh}`, `Skip: ${todayCard.avoidEn}`)}
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleDraw}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-left cursor-pointer transition-transform active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--amber-soft)',
                border: '1px dashed var(--amber)',
              }}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                  {partnerDrawn
                    ? t(
                        lang,
                        `✨ ${partner?.nickname ?? 'TA'} 已经拆了今日签，你也来拆开看看`,
                        `✨ ${partner?.nickname ?? 'Partner'} opened today's fortune — open yours!`
                      )
                    : t(lang, '✨ 拆开今天送给你们的一张温柔小签', "✨ Open today's gentle note for two")}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '每天换一张，不打卡不惩罚，随缘拆开', 'A fresh note each day, zero streaks')}
                </div>
              </div>
              <span
                className="px-3 py-1.5 rounded-full text-xs font-semibold shrink-0"
                style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
              >
                {t(lang, '拆签', 'Open')}
              </span>
            </button>
          )}
          {partner && !partnerDrawn && onInvite && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onInvite} className="min-h-11 px-3 rounded-xl text-sm cursor-pointer" style={{background:'var(--sage-soft)'}}>
                {t(lang, dailyFortune?.invitedBy === selfId ? '再喊 TA 来开签' : '喊 TA 来开签', 'Invite your partner to open')}
              </button>
              {onShare && <button type="button" onClick={onShare} className="min-h-11 px-3 text-sm underline cursor-pointer">{t(lang,'分享邀请','Share invitation')}</button>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
