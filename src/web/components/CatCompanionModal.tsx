import { useState } from 'react';
import { t } from '@shared/i18n';
import type { CatAccessoryId, CatCompanionState, Lang } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { triggerHaptic } from '@web/lib/storage';
import { Check, Fish, Hand, Pencil, Sparkles } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface CatCompanionModalProps {
  lang: Lang;
  allowSanta: boolean;
  cat: CatCompanionState;
  selfId: string;
  onInteract: (
    action: 'feed' | 'pet' | 'dress' | 'rename',
    payload?: { accessory?: CatAccessoryId; name?: string }
  ) => void;
  onClose: () => void;
}

const ACCESSORIES: { id: CatAccessoryId; zh: string; en: string; emoji: string }[] = [
  { id: 'none', zh: '原味小猫', en: 'Cozy', emoji: '🐾' },
  { id: 'santa', zh: '圣诞帽', en: 'Santa Hat', emoji: '🎅' },
  { id: 'scarf', zh: '暖围巾', en: 'Scarf', emoji: '🧣' },
  { id: 'bow', zh: '小领结', en: 'Bow Tie', emoji: '🎀' },
  { id: 'glasses', zh: '酷墨镜', en: 'Shades', emoji: '🕶️' },
];

const CAT_DAILY_LINES: { zh: string; en: string }[] = [
  { zh: '“刚刚有阵风吹过，好像在替某人偷偷说想你。”', en: '“A soft breeze just whispered that someone misses you.”' },
  { zh: '“如果今天有点累，我把晒暖的窗台分你一半。”', en: '“If today felt heavy, I saved half my sunny sill for you.”' },
  { zh: '“本喵掐指一算，你们今天很适合一起吃顿热乎的。”', en: '“My whiskers say today calls for something warm to eat.”' },
  { zh: '“偷偷告诉你，刚刚有人盯着这扇窗看了好一会儿。”', en: '“Psst—someone peeked at this window not long ago.”' },
  { zh: '“不用每天都特别厉害，平平安安吹吹风就很棒啦。”', en: '“No need to be unstoppable today—just breathing is enough.”' },
  { zh: '“今天要是谁先发消息，我就把最脆的小鱼干让给谁。”', en: '“Whoever texts first today gets my crunchiest fish treat.”' },
];

const FEED_REACTIONS_ZH = ['咔哧咔哧…真香！今天偏心你一点点 🐟', '呜喵！小鱼干能量已满，帮你留好暖灯啦 ✨', '吃饱啦，决定奖励你们今天都有好运气 🍀'];
const PET_REACTIONS_ZH = ['呼噜呼噜…这个力道刚好，别停 🐾', '尾巴翘起来了！本喵宣布今天心情满分 💛', '咪呜~ 被挠下巴的时候世界都安静了 🌙'];

export function CatCompanionModal({
  lang,
  allowSanta,
  cat,
  selfId,
  onInteract,
  onClose,
}: CatCompanionModalProps) {
  const displayCatName =
    !cat.name || (lang === 'en' && cat.name === '年糕')
      ? t(lang, '年糕', 'Mochi')
      : cat.name;
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(displayCatName);
  const [pulseAction, setPulseAction] = useState<'feed' | 'pet' | null>(null);
  const [catSpeech, setCatSpeech] = useState<string>(() => {
    const daySeed = new Date().getDate() + displayCatName.length;
    const picked = CAT_DAILY_LINES[daySeed % CAT_DAILY_LINES.length];
    return t(lang, picked.zh, picked.en);
  });

  const triggerBounce = (kind: 'feed' | 'pet') => {
    setPulseAction(kind);
    if (lang === 'zh') {
      const pool = kind === 'feed' ? FEED_REACTIONS_ZH : PET_REACTIONS_ZH;
      setCatSpeech(`“${pool[Math.floor(Math.random() * pool.length)]}”`);
    } else {
      setCatSpeech(
        kind === 'feed'
          ? '“Crunch crunch… best fish treat ever! 🐟”'
          : '“Purrrr… right under the chin, don’t stop 🐾”'
      );
    }
    audioEngine.playGentleChime(kind === 'feed' ? 'nudge' : 'purr');
    triggerHaptic(14);
    window.setTimeout(() => setPulseAction(null), 1100);
  };

  const handleFeed = () => {
    triggerBounce('feed');
    onInteract('feed');
  };

  const handlePet = () => {
    triggerBounce('pet');
    onInteract('pet');
  };

  const handleDress = (accessory: CatAccessoryId) => {
    audioEngine.playGentleChime('nudge');
    triggerHaptic(10);
    onInteract('dress', { accessory });
  };

  const handleSaveName = () => {
    const clean = nameDraft.trim().slice(0, 12);
    if (!clean) return;
    if (clean !== cat.name) {
      onInteract('rename', { name: clean });
      triggerHaptic(10);
    }
    setEditingName(false);
  };

  const lastActionLabel = (() => {
    const act = cat.lastAction;
    if (!act) return null;
    const who = act.byId === selfId ? t(lang, '你', 'You') : act.byName;
    if (act.type === 'feed') {
      return t(lang, `${who} 刚刚喂了一条小鱼干`, `${who} just gave a fish treat`);
    }
    if (act.type === 'pet') {
      return t(lang, `${who} 轻轻挠了挠它下巴`, `${who} scratched its chin`);
    }
    if (act.type === 'dress') {
      return t(lang, `${who} 给它换了身小装扮`, `${who} updated its outfit`);
    }
    return t(lang, `${who} 给它取名叫「${displayCatName}」`, `${who} named it “${displayCatName}”`);
  })();

  return (
    <ModalDialog
      lang={lang}
      title={
        <span className="inline-flex items-center gap-2">
          <span>{displayCatName}</span>
          <button
            type="button"
            onClick={() => {
              setNameDraft(displayCatName);
              setEditingName((v) => !v);
            }}
            aria-label={t(lang, '给窗台小猫改名', 'Rename sill cat')}
            className="w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-muted)',
              color: 'var(--ink-soft)',
            }}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </span>
      }
      subtitle={t(
        lang,
        '你们共同的窗台小猫 · 永远温顺，不会饿也不会走',
        'Your shared sill cat · always cozy, zero upkeep stress'
      )}
      onClose={onClose}
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-4">

        {/* Inline Rename Input */}
        {editingName && (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveName();
              }}
              maxLength={12}
              placeholder={t(lang, '给小猫起个名字…', 'Name your cat...')}
              className="flex-1 min-h-[42px] px-3.5 rounded-xl text-base sm:text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-muted)',
                border: '1px solid var(--border-warm)',
                color: 'var(--ink)',
              }}
            />
            <button
              type="button"
              onClick={handleSaveName}
              className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              <Check className="w-3.5 h-3.5" />
              {t(lang, '保存', 'Save')}
            </button>
          </div>
        )}

        {/* Interactive Portrait Stage */}
        <div
          className="rounded-2xl py-4 px-3 flex flex-col items-center justify-center relative overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-muted)',
            border: '1px solid var(--border-warm)',
          }}
        >
          <svg
            viewBox="0 0 180 112"
            className="w-44 h-28 select-none"
            role="img"
            aria-label={displayCatName}
          >
            {/* Soft cushion shadow */}
            <ellipse cx="92" cy="96" rx="56" ry="8" fill="rgba(110,78,52,0.12)" />

            {/* Tail */}
            <path
              d="M46 86 C26 90 22 72 31 63"
              fill="none"
              stroke="#C99262"
              strokeWidth="8"
              strokeLinecap="round"
              className={pulseAction ? 'animate-cat-wag' : ''}
            />

            {/* Body + Head */}
            <g className="animate-cat-breathe">
              <ellipse cx="86" cy="78" rx="40" ry="22" fill="#DBA676" stroke="#6E4E34" strokeWidth="2" />
              <path d="M72 60 Q76 67 71 73" stroke="#B67D4E" strokeWidth="2.8" strokeLinecap="round" fill="none" />
              <path d="M85 58 Q89 66 84 72" stroke="#B67D4E" strokeWidth="2.8" strokeLinecap="round" fill="none" />

              {/* Scarf sits around neck */}
              {cat.accessory === 'scarf' && (
                <g>
                  <path
                    d="M98 79 Q114 87 128 79"
                    fill="none"
                    stroke="#C05640"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M119 82 L123 97"
                    stroke="#A64632"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M104 82 L106 85 M113 84 L115 87"
                    stroke="#F4D7C5"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Bow tie */}
              {cat.accessory === 'bow' && (
                <g transform="translate(112, 84)">
                  <polygon points="-9,-4 0,0 -9,4" fill="#4F705D" stroke="#2F4639" strokeWidth="1.2" />
                  <polygon points="9,-4 0,0 9,4" fill="#4F705D" stroke="#2F4639" strokeWidth="1.2" />
                  <circle cx="0" cy="0" r="2.6" fill="#E3B387" stroke="#2F4639" strokeWidth="1.1" />
                </g>
              )}

              {/* Head */}
              <circle cx="116" cy="68" r="19" fill="#E3B387" stroke="#6E4E34" strokeWidth="2" />
              {/* Ears */}
              <path d="M103 55 L106 42 L115 50" fill="#E3B387" stroke="#6E4E34" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M120 50 L129 42 L131 56" fill="#E3B387" stroke="#6E4E34" strokeWidth="1.8" strokeLinejoin="round" />
              {/* Happy closed eyes */}
              <path d="M107 68 Q111 72 115 68" stroke="#5A3F29" strokeWidth="1.9" strokeLinecap="round" fill="none" />
              <path d="M120 68 Q124 72 128 68" stroke="#5A3F29" strokeWidth="1.9" strokeLinecap="round" fill="none" />
              {/* Rosy cheeks & tiny smile */}
              <circle cx="105" cy="73" r="2.6" fill="#D98B76" opacity="0.55" />
              <circle cx="129" cy="73" r="2.6" fill="#D98B76" opacity="0.55" />
              <path d="M115 73 Q117.5 76 120 73" stroke="#6E4E34" strokeWidth="1.4" strokeLinecap="round" fill="none" />

              {/* Santa hat */}
              {cat.accessory === 'santa' && (
                <g>
                  <path
                    d="M104 51 C109 32 126 30 135 45 L128 52 Z"
                    fill="#C64B3A"
                    stroke="#7D2D22"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <rect x="103" y="48" width="27" height="6" rx="3" fill="#FAF6EE" stroke="#D7CCB8" strokeWidth="1.2" />
                  <circle cx="137" cy="45" r="3.6" fill="#FAF6EE" stroke="#D7CCB8" strokeWidth="1.2" />
                </g>
              )}

              {/* Cool sunglasses */}
              {cat.accessory === 'glasses' && (
                <g>
                  <rect x="104" y="62" width="12" height="8" rx="3.5" fill="#2A2C2A" stroke="#181918" strokeWidth="1.2" />
                  <rect x="119" y="62" width="12" height="8" rx="3.5" fill="#2A2C2A" stroke="#181918" strokeWidth="1.2" />
                  <line x1="116" y1="65" x2="119" y2="65" stroke="#181918" strokeWidth="1.5" />
                  <line x1="107" y1="64" x2="111" y2="64" stroke="#FFFFFF" strokeWidth="1" opacity="0.45" strokeLinecap="round" />
                  <line x1="122" y1="64" x2="126" y2="64" stroke="#FFFFFF" strokeWidth="1" opacity="0.45" strokeLinecap="round" />
                </g>
              )}
            </g>

            {/* Floating reaction badge */}
            {pulseAction === 'feed' && (
              <text x="142" y="34" fontSize="16" fill="#C07A58" fontWeight="700">
                +1 🐟
              </text>
            )}
            {pulseAction === 'pet' && (
              <text x="144" y="34" fontSize="16" fill="#C07A58" fontWeight="700">
                ♥ ~
              </text>
            )}
          </svg>

          {/* Witty live cat speech bubble */}
          <div
            className="mt-2 px-3 py-1.5 rounded-2xl text-xs text-center font-serif-editorial leading-relaxed max-w-[260px]"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          >
            {catSpeech}
          </div>

          <div className="flex items-center gap-2 mt-2 text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
            >
              <Fish className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
              {t(lang, `已投喂 ${cat.treatCount} 条小鱼干`, `${cat.treatCount} fish treats shared`)}
            </span>
          </div>

          {lastActionLabel && (
            <p className="text-[11px] mt-1.5 text-center" style={{ color: 'var(--ink-soft)' }}>
              {lastActionLabel}
            </p>
          )}
        </div>

        {/* Two Primary Interactions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleFeed}
            className="min-h-[46px] rounded-2xl px-3 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
          >
            <Fish className="w-4 h-4" />
            <span>{t(lang, '喂条小鱼干', 'Feed Treat')}</span>
          </button>
          <button
            type="button"
            onClick={handlePet}
            className="min-h-[46px] rounded-2xl px-3 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            <Hand className="w-4 h-4" />
            <span>{t(lang, '挠挠下巴', 'Scratch Chin')}</span>
          </button>
        </div>

        {/* Synced Dress-Up Pills */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
            <span>{t(lang, '同步换装（对方窗台也会立刻同步）', 'Synced wardrobe (updates for both)')}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ACCESSORIES.filter((item) => item.id !== 'santa' || allowSanta).map((item) => {
              const active = cat.accessory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleDress(item.id)}
                  className="min-h-[36px] px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                  style={{
                    backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-card)',
                    color: active ? 'var(--sage)' : 'var(--ink-soft)',
                    border: active ? '1.5px solid var(--sage)' : '1px solid var(--border-warm)',
                  }}
                >
                  <span>{item.emoji}</span>
                  <span>{t(lang, item.zh, item.en)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
