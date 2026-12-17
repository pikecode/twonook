import { useId, useMemo, useState } from 'react';
import { AVATARS, t } from '@shared/i18n';
import { getPromptsByPack } from '@shared/prompts';
import type { AvatarId, CreateRoomResponse, HallwayIntent, Lang } from '@shared/protocol';
import { checkHallwayTextSafety } from '@shared/safety';
import { loadGlobalProfile, recordRecentRoom, saveRoomProfile } from '@web/lib/storage';
import { ArrowRight, CloudRain, Palette, Pencil, RefreshCw, Sparkles, Wind } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { ModalDialog } from './ModalDialog';

interface LightWindowModalProps {
  lang: Lang;
  onEnterRoom: (roomId: string) => void;
  onClose: () => void;
}

const INTENTS: {
  id: HallwayIntent;
  icon: typeof Sparkles;
  zh: string;
  en: string;
  defaultZh: string;
  defaultEn: string;
}[] = [
  {
    id: 'prompt',
    icon: Sparkles,
    zh: '盲答破冰',
    en: 'Blind Prompt',
    defaultZh: '我先锁好一道题，等你推门来翻牌',
    defaultEn: 'I locked a blind prompt answer — step in to flip',
  },
  {
    id: 'rain',
    icon: CloudRain,
    zh: '听雨自习',
    en: 'Rain & Focus',
    defaultZh: '点开了窗外细雨，一起安静听会儿雨、各自做手头小事吧',
    defaultEn: 'Window rain is on — sit and quietly focus together',
  },
  {
    id: 'doodle',
    icon: Palette,
    zh: '接力涂鸦',
    en: 'Co-op Doodle',
    defaultZh: '来画板随便画两笔吧，不用说话也很有趣',
    defaultEn: 'Come sketch a doodle together — no small talk needed',
  },
  {
    id: 'quiet',
    icon: Wind,
    zh: '安静待会',
    en: 'Quiet Pause',
    defaultZh: '什么都不用聊，路过的话进来吹会儿晚风吧',
    defaultEn: 'No need to chat — just drop by for a calm breather',
  },
];

export function LightWindowModal({ lang, onEnterRoom, onClose }: LightWindowModalProps) {
  const saved = loadGlobalProfile();
  const [nickname, setNickname] = useState(saved?.nickname ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(saved?.avatar ?? 'cat');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [intent, setIntent] = useState<HallwayIntent>('prompt');
  const [teaser, setTeaser] = useState('');

  const promptPool = useMemo(
    () => [...getPromptsByPack('icebreaker'), ...getPromptsByPack('latenight')],
    []
  );
  const [promptIdx, setPromptIdx] = useState(() => Math.floor(Math.random() * promptPool.length));
  const [promptAnswer, setPromptAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nickId = useId();
  const teaserId = useId();
  const ansId = useId();

  const currentPrompt = promptPool[promptIdx % promptPool.length];
  const currentIntentMeta = INTENTS.find((x) => x.id === intent) ?? INTENTS[0];
  const currentAvatarLabel = AVATARS.find((a) => a.id === avatar);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nickname.trim();
    if (!cleanName) {
      setError(t(lang, '先给自己取个温柔的昵称吧', 'Please enter a nickname first'));
      return;
    }

    const finalTeaser =
      intent === 'prompt'
        ? t(lang, currentPrompt.zh, currentPrompt.en).slice(0, 80)
        : (teaser.trim() || t(lang, currentIntentMeta.defaultZh, currentIntentMeta.defaultEn)).slice(0, 80);

    if (intent === 'prompt' && !promptAnswer.trim()) {
      setError(t(lang, '先写下你的盲答答案，路过的有缘人写完就能瞬间翻牌哦', 'Lock in your answer first so a passerby can flip it with you'));
      return;
    }

    for (const text of [cleanName, finalTeaser, promptAnswer]) {
      const check = checkHallwayTextSafety(text);
      if (!check.ok) {
        setError(t(lang, check.reasonZh, check.reasonEn));
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/hallway', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: cleanName,
          avatar,
          intent,
          teaser: finalTeaser,
          promptPackId: intent === 'prompt' ? currentPrompt.packId : undefined,
          promptId: intent === 'prompt' ? currentPrompt.id : undefined,
          promptQuestion: intent === 'prompt' ? t(lang, currentPrompt.zh, currentPrompt.en) : undefined,
          promptAnswer: intent === 'prompt' ? promptAnswer.trim() : undefined,
          soundTrack: intent === 'rain' ? 'rain' : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as CreateRoomResponse & { error?: string };
      if (!res.ok || !data.roomId || !data.memberId) {
        throw new Error(data.error || t(lang, '点亮失败，请稍后重试', 'Could not open window, please retry'));
      }
      saveRoomProfile(data.roomId, {
        memberId: data.memberId,
        seatToken: data.seatToken,
        nickname: cleanName,
        avatar,
      });
      recordRecentRoom(data.roomId, { vibe: intent === 'rain' ? 'study' : 'justus' });
      onEnterRoom(data.roomId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t(lang, '点亮失败，请稍后重试', 'Please try again'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      lang={lang}
      title={t(lang, '在偶遇走廊点亮一扇窗', 'Light a Window in the Hallway')}
      subtitle={t(
        lang,
        '有缘人推门进来后，这扇窗会自动从走廊收起，变成仅限你们两人的私密角落（24 小时无人进则自动熄灯）',
        'Once one person steps in, your window automatically becomes private to just the two of you (auto-unlists after 24h)'
      )}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nickname + Inline Avatar */}
        <div className="space-y-1.5">
          <label htmlFor={nickId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '你的昵称与头像', 'Your nickname & avatar')}
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAvatarPicker((v) => !v)}
              aria-expanded={showAvatarPicker}
              aria-label={t(
                lang,
                `切换头像（当前：${currentAvatarLabel?.zh ?? '小猫'}）`,
                `Change avatar (current: ${currentAvatarLabel?.en ?? 'Cat'})`
              )}
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer relative"
              style={{ backgroundColor: 'var(--sage-soft)', border: '1.5px solid var(--sage)' }}
            >
              <AvatarIcon avatar={avatar} size={34} />
              <span
                aria-hidden="true"
                className="w-[18px] h-[18px] rounded-full flex items-center justify-center absolute -bottom-1 -right-1 shadow-sm"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                  color: 'var(--ink-soft)',
                }}
              >
                <Pencil className="w-2.5 h-2.5" />
              </span>
            </button>
            <input
              id={nickId}
              type="text"
              maxLength={24}
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t(lang, '取一个自在的昵称', 'Pick an easy nickname')}
              className="flex-1 min-w-0 min-h-[48px] px-3.5 rounded-2xl text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>

          {showAvatarPicker && (
            <div className="grid grid-cols-6 gap-1.5 pt-1">
              {AVATARS.map((item) => {
                const selected = avatar === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAvatar(item.id);
                      setShowAvatarPicker(false);
                    }}
                    className="min-h-[48px] p-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    style={{
                      backgroundColor: selected ? 'var(--sage-soft)' : 'var(--bg-muted)',
                      border: `1.5px solid ${selected ? 'var(--sage)' : 'transparent'}`,
                    }}
                  >
                    <AvatarIcon avatar={item.id} size={26} />
                    <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                      {t(lang, item.zh, item.en)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 4 Ambient Intents */}
        <div className="space-y-1.5">
          <span className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '想以什么方式偶遇？', 'How would you like to meet?')}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {INTENTS.map((item) => {
              const Icon = item.icon;
              const active = intent === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setIntent(item.id);
                    setError(null);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                    color: active ? 'var(--terracotta)' : 'var(--ink)',
                    border: `1.5px solid ${active ? 'var(--terracotta)' : 'transparent'}`,
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{t(lang, item.zh, item.en)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Hook Composer */}
        {intent === 'prompt' ? (
          <div
            className="rounded-2xl p-3.5 space-y-2.5"
            style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-serif-editorial text-sm font-semibold leading-snug">
                “{t(lang, currentPrompt.zh, currentPrompt.en)}”
              </p>
              <button
                type="button"
                onClick={() => setPromptIdx((n) => (n + 1) % promptPool.length)}
                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
              >
                <RefreshCw className="w-3 h-3" />
                {t(lang, '换一题', 'Shuffle')}
              </button>
            </div>
            <label htmlFor={ansId} className="sr-only">
              {t(lang, '先写下你的盲答答案', 'Write your private answer')}
            </label>
            <textarea
              id={ansId}
              rows={2}
              maxLength={240}
              value={promptAnswer}
              onChange={(e) => {
                setPromptAnswer(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t(lang, '悄悄写下你的答案（对方推门答完前完全保密）…', 'Write your private answer — hidden until they answer too...')}
              className="w-full p-3 rounded-xl text-base sm:text-sm resize-none leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor={teaserId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '留在窗边的一句开场白（选填）', 'A short note for passersby (optional)')}
            </label>
            <input
              id={teaserId}
              type="text"
              maxLength={80}
              value={teaser}
              onChange={(e) => {
                setTeaser(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t(lang, currentIntentMeta.defaultZh, currentIntentMeta.defaultEn)}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>
        )}

        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-faint)' }}>
          {t(
            lang,
            '温馨约定：偶遇走廊仅供轻松陪伴，请勿填写微信号、手机号或广告链接。',
            'Keep it gentle: no links, contact handles, or promos in public hallway cards.'
          )}
        </p>

        {error && (
          <p
            role="alert"
            className="text-xs font-medium px-3 py-2 rounded-xl"
            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-60"
          style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
        >
          <span>
            {submitting
              ? t(lang, '正在点亮窗台…', 'Lighting your window...')
              : t(lang, '点亮并挂到偶遇走廊', 'Light up in Hallway')}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </ModalDialog>
  );
}
