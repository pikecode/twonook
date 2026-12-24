import { useId, useMemo, useState } from 'react';
import { t } from '@shared/i18n';
import {
  computeCompanionMilestones,
  evaluateAnniversaries,
} from '@shared/milestones';
import type {
  AnniversaryItem,
  AnniversaryKind,
  GiftExchangeState,
  GiftWishItem,
  Lang,
  RoomMember,
} from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { downloadAnniversaryIcs } from '@web/lib/calendarExport';
import { triggerHaptic } from '@web/lib/storage';
import {
  CalendarHeart,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Gift,
  HeartHandshake,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface GiftWishlistCardProps {
  lang: Lang;
  selfId: string;
  members: RoomMember[];
  createdAt: number;
  metDate: string | null;
  gifts: GiftWishItem[];
  anniversaries: AnniversaryItem[];
  giftExchange: GiftExchangeState;
  love36Count: number;
  onSetMetDate: (date: string | null) => void;
  onAddGift: (title: string, note?: string) => void;
  onDeleteGift: (giftId: string) => void;
  onMarkGiftExchanged: (giftId: string) => void;
  onExchangeReady: (ready: boolean, occasionTitle?: string) => void;
  onExchangeComplete: () => void;
  onExchangeReset: () => void;
  onAddAnniversary: (kind: AnniversaryKind, title: string, date: string) => void;
  onDeleteAnniversary: (anniversaryId: string) => void;
  onCelebrateFireworks: () => void;
}

const ANNIVERSARY_PRESETS: Array<{
  kind: AnniversaryKind;
  zh: string;
  en: string;
  defaultDate?: string;
}> = [
  { kind: 'met', zh: '相识纪念日', en: 'Day We Met' },
  { kind: 'birthday', zh: 'TA 的生日', en: 'Partner Birthday' },
  { kind: 'valentine', zh: '情人节', en: "Valentine's Day", defaultDate: '2026-02-14' },
  { kind: 'custom', zh: '自定义纪念日', en: 'Custom Day' },
];

export function GiftWishlistCard({
  lang,
  selfId,
  members,
  createdAt,
  metDate,
  gifts,
  anniversaries,
  giftExchange,
  love36Count,
  onSetMetDate,
  onAddGift,
  onDeleteGift,
  onMarkGiftExchanged,
  onExchangeReady,
  onExchangeComplete,
  onExchangeReset,
  onAddAnniversary,
  onDeleteAnniversary,
  onCelebrateFireworks,
}: GiftWishlistCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [editingMetDate, setEditingMetDate] = useState(false);
  const [metDraft, setMetDraft] = useState(metDate ?? '');
  const [giftTitle, setGiftTitle] = useState('');
  const [giftNote, setGiftNote] = useState('');
  const [showAddAnniv, setShowAddAnniv] = useState(false);
  const [annivKind, setAnnivKind] = useState<AnniversaryKind>('birthday');
  const [annivTitle, setAnnivTitle] = useState('');
  const [annivDate, setAnnivDate] = useState('');
  const [confirmDeleteGiftId, setConfirmDeleteGiftId] = useState<string | null>(null);

  const giftInputId = useId();
  const giftNoteId = useId();

  const partner = useMemo(
    () => members.find((m) => m.id !== selfId) ?? null,
    [members, selfId]
  );

  const milestones = useMemo(
    () =>
      computeCompanionMilestones({
        createdAt,
        metDate,
        answered36Count: love36Count,
      }),
    [createdAt, metDate, love36Count]
  );

  const { today: todayCelebrations, upcoming: upcomingCelebration } = useMemo(
    () => evaluateAnniversaries(anniversaries, metDate),
    [anniversaries, metDate]
  );

  const myGifts = useMemo(
    () => gifts.filter((g) => g.ownerId === selfId),
    [gifts, selfId]
  );
  const partnerGifts = useMemo(
    () => gifts.filter((g) => g.ownerId !== selfId),
    [gifts, selfId]
  );
  const partnerHiddenCount = useMemo(
    () => partnerGifts.filter((g) => g.status === 'hidden').length,
    [partnerGifts]
  );
  const partnerVisibleGifts = useMemo(
    () => partnerGifts.filter((g) => g.status !== 'hidden'),
    [partnerGifts]
  );

  const canOpenExchange = milestones.exchangeUnlocked || todayCelebrations.length > 0;
  const selfReadyForExchange =
    !giftExchange.exchangedAt && giftExchange.readyIds.includes(selfId);
  const partnerReadyForExchange =
    !giftExchange.exchangedAt &&
    Boolean(partner && giftExchange.readyIds.includes(partner.id));
  const exchangeRevealed = Boolean(giftExchange.revealedAt && !giftExchange.exchangedAt);
  const exchangeCompleted = Boolean(giftExchange.exchangedAt);

  const handleSaveMetDate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!metDraft.trim()) {
      onSetMetDate(null);
    } else {
      onSetMetDate(metDraft.trim());
    }
    setEditingMetDate(false);
    triggerHaptic(12);
  };

  const handleAddGift = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = giftTitle.trim();
    if (!clean) return;
    triggerHaptic(12);
    audioEngine.playGentleChime('nudge');
    onAddGift(clean, giftNote.trim() || undefined);
    setGiftTitle('');
    setGiftNote('');
  };

  const handleDeleteGift = (id: string) => {
    if (confirmDeleteGiftId !== id) {
      setConfirmDeleteGiftId(id);
      window.setTimeout(() => setConfirmDeleteGiftId((c) => (c === id ? null : c)), 2800);
      return;
    }
    setConfirmDeleteGiftId(null);
    onDeleteGift(id);
  };

  const handleAddAnniv = (e: React.FormEvent) => {
    e.preventDefault();
    const preset = ANNIVERSARY_PRESETS.find((p) => p.kind === annivKind);
    const title = annivTitle.trim() || (preset ? t(lang, preset.zh, preset.en) : '');
    if (!title || !annivDate) return;
    triggerHaptic(12);
    onAddAnniversary(annivKind, title, annivDate);
    setAnnivTitle('');
    setAnnivDate('');
    setShowAddAnniv(false);
  };

  const statusBadge = (status: GiftWishItem['status']) => {
    switch (status) {
      case 'hidden':
        return {
          text: t(lang, '🔒 保密中', '🔒 Secret'),
          bg: 'var(--bg-card)',
          fg: 'var(--ink-soft)',
        };
      case 'drawn':
        return {
          text: t(lang, '🎁 已被盲抽', '🎁 Drawn'),
          bg: 'var(--terracotta-soft)',
          fg: 'var(--terracotta)',
        };
      case 'revealed':
        return {
          text: t(lang, '✨ 已揭晓', '✨ Revealed'),
          bg: 'var(--amber-soft)',
          fg: 'var(--amber)',
        };
      case 'exchanged':
        return {
          text: t(lang, '💛 已交换', '💛 Exchanged'),
          bg: 'var(--sage-soft)',
          fg: 'var(--sage)',
        };
    }
  };

  return (
    <section
      className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5"
      data-testid="gift-wishlist-card"
    >
      {/* Card Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-2 text-left min-h-[36px] cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Gift className="w-4 h-4 shrink-0" style={{ color: 'var(--terracotta)' }} />
          <div className="min-w-0">
            <div className="font-serif-editorial text-base font-semibold flex items-center gap-1.5 flex-wrap">
              <span>{t(lang, '陪伴里程碑 · 秘密礼物与纪念日', 'Milestones · Secret Gifts & Anniversaries')}</span>
              <span
                className="text-[11px] font-sans font-semibold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
              >
                {t(lang, `相伴第 ${milestones.daysTogether} 天`, `Day ${milestones.daysTogether}`)}
              </span>
            </div>
            <p className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
              {todayCelebrations.length > 0
                ? t(
                    lang,
                    `🎉 今天是「${todayCelebrations[0].titleZh}」，适合放烟花与见面交换礼物`,
                    `🎉 Today is ${todayCelebrations[0].titleEn} — time for fireworks & gift exchange`
                  )
                : milestones.nextMilestone
                ? t(
                    lang,
                    `再相伴 ${milestones.nextMilestone.remainingDays} 天解锁：${milestones.nextMilestone.titleZh}`,
                    `${milestones.nextMilestone.remainingDays}d until: ${milestones.nextMilestone.titleEn}`
                  )
                : t(lang, '所有阶段惊喜已全部点亮，慢慢交换每一份心意', 'All companion milestones unlocked — keep exchanging surprises')}
            </p>
          </div>
        </div>
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="space-y-4 pt-0.5">
          {/* 1. Companion Journey Strip + Real Met Date Setting */}
          <div
            className="rounded-2xl p-3.5 space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
                <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                <span>
                  {t(
                    lang,
                    `已一起走过 ${milestones.daysTogether} 天 · 只增不减的陪伴惊喜`,
                    `${milestones.daysTogether} days together · surprises grow gently`
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMetDraft(metDate ?? '');
                  setEditingMetDate((v) => !v);
                }}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--sage)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                {metDate
                  ? t(lang, `相识日 ${metDate} · 修改`, `Met ${metDate} · Edit`)
                  : t(lang, '设置真实相识日', 'Set date we met')}
              </button>
            </div>

            {editingMetDate && (
              <form onSubmit={handleSaveMetDate} className="flex items-center gap-2 flex-wrap pt-1">
                <input
                  type="date"
                  value={metDraft}
                  onChange={(e) => setMetDraft(e.target.value)}
                  aria-label={t(lang, '选择相识日期', 'Choose date we met')}
                  className="flex-1 min-w-[150px] min-h-[40px] px-3 rounded-xl text-base sm:text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  {t(lang, '保存', 'Save')}
                </button>
                {metDate && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetMetDate(null);
                      setMetDraft('');
                      setEditingMetDate(false);
                    }}
                    className="min-h-[40px] px-2.5 rounded-xl text-xs cursor-pointer"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    {t(lang, '清除', 'Clear')}
                  </button>
                )}
              </form>
            )}

            {/* 3 Progressive Milestone Pills */}
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  days: 7,
                  unlocked: milestones.giftsUnlocked,
                  zh: '7 天 · 礼物清单',
                  en: '7d · Gift List',
                },
                {
                  days: 30,
                  unlocked: milestones.exchangeUnlocked,
                  zh: '30 天 · 交换仪式',
                  en: '30d · Exchange',
                },
                {
                  days: 90,
                  unlocked: milestones.deepKeepsakeUnlocked,
                  zh: '90 天 · 长情徽章',
                  en: '90d · Deep Bond',
                },
              ].map((m) => (
                <div
                  key={m.days}
                  className="rounded-xl px-2.5 py-2 text-center"
                  style={{
                    backgroundColor: m.unlocked ? 'var(--sage-soft)' : 'var(--bg-card)',
                    color: m.unlocked ? 'var(--sage)' : 'var(--ink-faint)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <div className="text-[11px] font-semibold">
                    {m.unlocked ? '✦ ' : '🔒 '}
                    {t(lang, m.zh, m.en)}
                  </div>
                </div>
              ))}
            </div>

            {milestones.deepKeepsakeUnlocked && (
              <div
                className="rounded-xl px-3 py-2 text-xs font-medium flex items-center gap-2"
                style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}
              >
                <span>🌿</span>
                <span>
                  {t(
                    lang,
                    '三月长情徽章已点亮：愿这个角落陪你们走过无数个春夏秋冬。',
                    '3-Month Deep Bond Emblem unlocked — thank you for growing this quiet nook together.'
                  )}
                </span>
              </div>
            )}
          </div>

          {/* 2. Today's Anniversary Celebration Banner */}
          {todayCelebrations.length > 0 && (
            <div
              className="rounded-2xl p-3.5 space-y-2.5"
              style={{
                backgroundColor: 'var(--terracotta-soft)',
                border: '1px solid rgba(176, 98, 66, 0.28)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-sm font-serif-editorial font-semibold" style={{ color: 'var(--terracotta)' }}>
                    🎉 {t(lang, `今天是「${todayCelebrations[0].titleZh}」`, `Today: ${todayCelebrations[0].titleEn}`)}
                  </div>
                  <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, todayCelebrations[0].subtitleZh, todayCelebrations[0].subtitleEn)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(20);
                    onCelebrateFireworks();
                  }}
                  className="shrink-0 min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: 'var(--terracotta-fill)',
                    color: 'var(--on-terracotta)',
                  }}
                >
                  🎆 {t(lang, '放全屏烟花', 'Fireworks')}
                </button>
              </div>
            </div>
          )}

          {/* 3. Anniversaries Manager */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                <CalendarHeart className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
                <span>{t(lang, '我们的纪念日', 'Our Anniversaries')}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAnniv((v) => !v)}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer inline-flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  color: 'var(--ink-soft)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <Plus className="w-3 h-3" />
                {t(lang, '添加日子', 'Add day')}
              </button>
            </div>

            {upcomingCelebration && todayCelebrations.length === 0 && (
              <div
                className="rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2 flex-wrap"
                style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}
              >
                <span>
                  🗓 {t(lang, `距离「${upcomingCelebration.titleZh}」还有 ${upcomingCelebration.daysUntil} 天`, `${upcomingCelebration.daysUntil}d until ${upcomingCelebration.titleEn}`)}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] opacity-80">{upcomingCelebration.date}</span>
                  <button
                    type="button"
                    onClick={() => {
                      downloadAnniversaryIcs({
                        id: upcomingCelebration.id,
                        title: t(lang, upcomingCelebration.titleZh, upcomingCelebration.titleEn),
                        date: upcomingCelebration.date,
                        repeatYearly: !upcomingCelebration.id.startsWith('auto-met-30') && !upcomingCelebration.id.startsWith('auto-met-100'),
                        roomUrl: typeof window !== 'undefined' ? window.location.href.split('#')[0] : 'https://twonook.com',
                        lang,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer"
                    style={{ backgroundColor: 'rgba(255,255,255,0.65)', color: 'var(--amber)' }}
                  >
                    <CalendarPlus className="w-3 h-3" />
                    {t(lang, '写入日历', 'Calendar')}
                  </button>
                </div>
              </div>
            )}

            {showAddAnniv && (
              <form
                onSubmit={handleAddAnniv}
                className="rounded-xl p-3 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <div className="flex flex-wrap gap-1.5">
                  {ANNIVERSARY_PRESETS.map((p) => (
                    <button
                      key={p.kind}
                      type="button"
                      onClick={() => {
                        setAnnivKind(p.kind);
                        setAnnivTitle(t(lang, p.zh, p.en));
                        if (p.defaultDate && !annivDate) setAnnivDate(p.defaultDate);
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: annivKind === p.kind ? 'var(--sage-fill)' : 'var(--bg-card)',
                        color: annivKind === p.kind ? 'var(--on-sage)' : 'var(--ink-soft)',
                      }}
                    >
                      {t(lang, p.zh, p.en)}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={36}
                    value={annivTitle}
                    onChange={(e) => setAnnivTitle(e.target.value)}
                    placeholder={t(lang, '纪念日名称（如：TA 的生日）', 'Title (e.g. Partner Birthday)')}
                    className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl text-base sm:text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                  <input
                    type="date"
                    value={annivDate}
                    onChange={(e) => setAnnivDate(e.target.value)}
                    aria-label={t(lang, '纪念日日期', 'Anniversary date')}
                    className="min-h-[40px] px-3 rounded-xl text-base sm:text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!annivDate}
                    className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    {t(lang, '保存', 'Save')}
                  </button>
                </div>
              </form>
            )}

            {anniversaries.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {anniversaries.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    <span>🎂 {item.title}</span>
                    <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                      {item.date}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadAnniversaryIcs({
                          id: item.id,
                          title: item.title,
                          date: item.date,
                          repeatYearly: true,
                          roomUrl: typeof window !== 'undefined' ? window.location.href.split('#')[0] : 'https://twonook.com',
                          lang,
                        })
                      }
                      aria-label={t(lang, '写入系统日历提醒', 'Add to calendar')}
                      title={t(lang, '写入系统日历', 'Add to calendar')}
                      className="cursor-pointer opacity-70 hover:opacity-100"
                      style={{ color: 'var(--sage)' }}
                    >
                      <CalendarPlus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAnniversary(item.id)}
                      aria-label={t(lang, '删除纪念日', 'Remove anniversary')}
                      className="cursor-pointer opacity-60 hover:opacity-100"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 4. Secret Gift Wishlist */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                <Gift className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
                <span>{t(lang, '秘密礼物清单（先保密，后揭晓）', 'Secret Gift Wishlist')}</span>
              </div>
              {milestones.giftsUnlocked && (
                <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    `我写了 ${myGifts.length} 份 · TA 藏了 ${partnerHiddenCount} 份`,
                    `Mine: ${myGifts.length} · Partner hidden: ${partnerHiddenCount}`
                  )}
                </span>
              )}
            </div>

            {!milestones.giftsUnlocked ? (
              <div
                className="rounded-2xl p-3.5 space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  border: '1px dashed var(--border-warm)',
                  color: 'var(--ink-soft)',
                }}
              >
                <div className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--ink)' }}>
                  <Lock className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
                  <span>
                    {t(
                      lang,
                      `再相伴 ${Math.max(1, 7 - milestones.daysTogether)} 天解锁「秘密礼物清单 & 小事盲抽」`,
                      `Unlocks in ${Math.max(1, 7 - milestones.daysTogether)} day(s): Secret Gift Wishlist & Bucket-List Draw`
                    )}
                  </span>
                </div>
                <p className="leading-relaxed">
                  {t(
                    lang,
                    '解锁后，双方可以偷偷写下想收到的礼物（对对方严格保密）。每一起勾掉一条小事清单，受益方可以盲抽对方 1 份礼物；纪念日见面时还能一起揭晓并交换真实礼物。如果你们早已相识，点上方「设置真实相识日」即可立刻开启。',
                    'Once unlocked, secretly write gifts you hope to receive. Completing a shared bucket-list item lets you blind-draw 1 gift from your partner, or reveal all during an in-person anniversary gift exchange. Already know each other? Set your met date above to unlock now.'
                  )}
                </p>
              </div>
            ) : (
              <>
                {/* Add Secret Gift Form */}
                <form onSubmit={handleAddGift} className="space-y-2">
                  <div className="flex gap-2">
                    <label htmlFor={giftInputId} className="sr-only">
                      {t(lang, '写下你希望收到的礼物', 'Write a gift you would love')}
                    </label>
                    <input
                      id={giftInputId}
                      type="text"
                      maxLength={60}
                      value={giftTitle}
                      onChange={(e) => setGiftTitle(e.target.value)}
                      placeholder={t(lang, '偷偷写下你希望收到的礼物（对 TA 保密）…', 'Secretly add a gift wish (hidden from partner)...')}
                      className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl text-base sm:text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={!giftTitle.trim() || gifts.length >= 40}
                      className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t(lang, '藏好', 'Hide')}
                    </button>
                  </div>
                  <label htmlFor={giftNoteId} className="sr-only">
                    {t(lang, '备注偏好（可选）', 'Optional hint')}
                  </label>
                  <input
                    id={giftNoteId}
                    type="text"
                    maxLength={120}
                    value={giftNote}
                    onChange={(e) => setGiftNote(e.target.value)}
                    placeholder={t(lang, '可选小提示：比如颜色、尺码、或者想一起去吃的店…', 'Optional hint: color, size, or a cozy detail...')}
                    className="w-full min-h-[38px] px-3.5 rounded-xl text-base sm:text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--ink-soft)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                </form>

                {/* Partner Hidden Gift Mystery Pill */}
                <div
                  className="rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    color: 'var(--sage)',
                  }}
                >
                  <span>
                    {partnerHiddenCount > 0
                      ? t(
                          lang,
                          `🎁 ${partner?.nickname ?? 'TA'} 的清单里还保密藏着 ${partnerHiddenCount} 份心愿（勾掉一条小事清单即可盲抽 1 份，或纪念日见面揭晓）`,
                          `🎁 ${partner?.nickname ?? 'Partner'} has ${partnerHiddenCount} hidden wish(es) — complete a bucket-list item to blind-draw 1, or reveal at gift exchange`
                        )
                      : t(
                          lang,
                          `💌 提醒 ${partner?.nickname ?? 'TA'} 也来写几份保密心愿吧，完成小事清单就能盲抽惊喜`,
                          `💌 Invite ${partner?.nickname ?? 'your partner'} to hide a few gift wishes too`
                        )}
                  </span>
                </div>

                {/* Partner's Revealed / Drawn / Exchanged Gifts */}
                {partnerVisibleGifts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold" style={{ color: 'var(--terracotta)' }}>
                      {t(
                        lang,
                        `✨ 已揭晓的 ${partner?.nickname ?? 'TA'} 的礼物心愿`,
                        `✨ Revealed wishes from ${partner?.nickname ?? 'partner'}`
                      )}
                    </div>
                    <ul className="space-y-1.5">
                      {partnerVisibleGifts.map((g) => {
                        const badge = statusBadge(g.status);
                        return (
                          <li
                            key={g.id}
                            className="rounded-xl px-3 py-2.5 flex items-start justify-between gap-2"
                            style={{
                              backgroundColor: 'var(--terracotta-soft)',
                              border: '1px solid rgba(176, 98, 66, 0.22)',
                            }}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                                🎁 {g.title}
                              </div>
                              {g.note && (
                                <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                                  {g.note}
                                </p>
                              )}
                              {g.drawnReason && (
                                <p className="text-[11px]" style={{ color: 'var(--terracotta)' }}>
                                  {t(lang, `完成「${g.drawnReason}」时盲抽`, `Drawn for "${g.drawnReason}"`)}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: badge.bg, color: badge.fg }}
                              >
                                {badge.text}
                              </span>
                              {g.status !== 'exchanged' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic(14);
                                    audioEngine.playGentleChime('reveal');
                                    onMarkGiftExchanged(g.id);
                                  }}
                                  className="text-[11px] font-semibold px-2 py-1 rounded-lg cursor-pointer inline-flex items-center gap-1"
                                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                                >
                                  <Check className="w-3 h-3" />
                                  {t(lang, '已送出', 'Gifted')}
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {/* My Own Secret Wishlist */}
                {myGifts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
                      {t(lang, '我写下的秘密心愿（仅自己可见，揭晓前 TA 看不到）', 'My secret wishes (hidden from partner until drawn/revealed)')}
                    </div>
                    <ul className="space-y-1.5">
                      {myGifts.map((g) => {
                        const badge = statusBadge(g.status);
                        const confirming = confirmDeleteGiftId === g.id;
                        return (
                          <li
                            key={g.id}
                            className="rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                            style={{
                              backgroundColor: 'var(--bg-muted)',
                              border: '1px solid var(--border-warm)',
                            }}
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-medium truncate" style={{ color: 'var(--ink)' }}>
                                {g.title}
                              </div>
                              {g.note && (
                                <div className="text-[11px] truncate" style={{ color: 'var(--ink-faint)' }}>
                                  {g.note}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: badge.bg, color: badge.fg }}
                              >
                                {badge.text}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteGift(g.id)}
                                aria-label={t(lang, '删除这份心愿', 'Delete gift wish')}
                                className="min-w-[28px] h-7 px-1.5 rounded-lg flex items-center justify-center text-[11px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: confirming ? 'var(--terracotta-fill)' : 'transparent',
                                  color: confirming ? 'var(--on-terracotta)' : 'var(--ink-faint)',
                                }}
                              >
                                {confirming ? t(lang, '删?', 'Del?') : <Trash2 className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {/* 5. In-Person Gift Exchange Ritual */}
                <div
                  className="rounded-2xl p-3.5 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                      <HeartHandshake className="w-4 h-4" style={{ color: 'var(--sage)' }} />
                      <span>{t(lang, '见面交换礼物揭晓仪式', 'In-Person Gift Exchange Reveal')}</span>
                    </div>
                    {canOpenExchange && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(16);
                          onCelebrateFireworks();
                        }}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer"
                        style={{ backgroundColor: 'var(--amber-soft)', color: 'var(--amber)' }}
                      >
                        🎆 {t(lang, '放烟花', 'Fireworks')}
                      </button>
                    )}
                  </div>

                  {!canOpenExchange ? (
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                      {t(
                        lang,
                        `🔒 相伴满 30 天（还差 ${Math.max(1, 30 - milestones.daysTogether)} 天）或到达任意纪念日当天自动开启。见面约会时，两人同时确认即可揭晓全部秘密清单并线下交换礼物。`,
                        `🔒 Unlocks at 30 days together (${Math.max(1, 30 - milestones.daysTogether)}d left) or on any anniversary day. Both confirm together in person to reveal all secret wishes and exchange real gifts.`
                      )}
                    </p>
                  ) : exchangeRevealed ? (
                    <div className="space-y-2">
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--sage)' }}>
                        {t(
                          lang,
                          '✨ 双方秘密礼物清单已全部揭晓！趁着见面把准备好的心意亲手交给对方吧。',
                          '✨ Both secret wishlists are now revealed! Exchange your real-life surprises together.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(18);
                          audioEngine.playGentleChime('reveal');
                          onExchangeComplete();
                        }}
                        className="w-full min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                      >
                        🎁 {t(lang, '我们已见面交换完毕 · 存入回忆', 'We Exchanged Gifts In Person ✓')}
                      </button>
                    </div>
                  ) : exchangeCompleted ? (
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
                        💛 {t(lang, '本次见面礼物交换已圆满记录', 'Gift exchange recorded warmly')}
                      </span>
                      <button
                        type="button"
                        onClick={onExchangeReset}
                        className="text-xs font-semibold px-3 py-1.5 rounded-xl cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-muted)',
                          color: 'var(--ink-soft)',
                          border: '1px solid var(--border-warm)',
                        }}
                      >
                        {t(lang, '准备下一次交换', 'Start next exchange')}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                        {t(
                          lang,
                          '纪念日见面时，两人同时点击下方按钮，就会一起揭晓彼此隐藏的全部礼物清单，开启线下交换礼物环节。',
                          'When you meet in person on a special day, tap together to reveal every hidden gift wish and exchange surprises.'
                        )}
                      </p>
                      <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                        <span>
                          {selfReadyForExchange
                            ? t(lang, '✓ 你已准备好', '✓ You are ready')
                            : t(lang, '○ 你尚未点击', '○ Not ready yet')}
                        </span>
                        <span>
                          {partnerReadyForExchange
                            ? t(lang, `✓ ${partner?.nickname ?? 'TA'} 已就位，等你一起揭晓`, `✓ ${partner?.nickname ?? 'Partner'} is ready!`)
                            : t(lang, `○ 等待 ${partner?.nickname ?? 'TA'} 确认`, `○ Waiting for ${partner?.nickname ?? 'partner'}`)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(16);
                          audioEngine.playGentleChime(partnerReadyForExchange ? 'reveal' : 'nudge');
                          onExchangeReady(
                            !selfReadyForExchange,
                            todayCelebrations[0]
                              ? t(lang, todayCelebrations[0].titleZh, todayCelebrations[0].titleEn)
                              : undefined
                          );
                        }}
                        className="w-full min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-[0.99]"
                        style={{
                          backgroundColor: selfReadyForExchange ? 'var(--bg-muted)' : 'var(--terracotta-fill)',
                          color: selfReadyForExchange ? 'var(--ink)' : 'var(--on-terracotta)',
                          border: selfReadyForExchange ? '1px solid var(--border-warm)' : 'none',
                        }}
                      >
                        {selfReadyForExchange
                          ? t(lang, '✓ 已就位，等 TA 点击同时揭晓（再点可取消）', '✓ Ready — waiting for partner (tap to cancel)')
                          : partnerReadyForExchange
                          ? t(lang, '✨ TA 已就位 · 点击立刻一起揭晓礼物清单', '✨ Partner is ready — Reveal Gift Lists Now!')
                          : t(lang, '🤝 我们见面了 · 准备一起揭晓礼物清单', '🤝 We are together — Ready to Reveal Gifts')}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
