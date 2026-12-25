import { useRef, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { CloudRain, Sparkles } from 'lucide-react';

interface LandingWindowsillHeroProps {
  lang: Lang;
  isDark: boolean;
  /** Optional read-only rain preview (used on JoinRoomView when host has rain on!) */
  initialRain?: boolean;
  compact?: boolean;
  showRainToggle?: boolean;
  /** Optional solo firework preview trigger on the Landing Page */
  onPreviewFireworks?: () => void;
  /** Omit card elevation when already nested inside an elevated sheet (prevents Russian-doll framing) */
  frameless?: boolean;
}

/**
 * Interactive miniature windowsill shown directly on the Landing Page & JoinRoomView
 * so visitors immediately feel TwoNook's calm sanctuary before filling any field.
 */
export function LandingWindowsillHero({
  lang,
  isDark,
  initialRain = false,
  compact = false,
  showRainToggle = true,
  onPreviewFireworks,
  frameless = false,
}: LandingWindowsillHeroProps) {
  const [rainPreview, setRainPreview] = useState(initialRain);
  const [catWhisper, setCatWhisper] = useState<string | null>(null);
  const catTimerRef = useRef<number | null>(null);

  const handleToggleRain = () => {
    const next = !rainPreview;
    setRainPreview(next);
    if (next) {
      audioEngine.unlock();
      audioEngine.setMuted(false);
      audioEngine.setVolume(0.55);
      void audioEngine.playTrack('rain');
    } else {
      audioEngine.stop();
    }
  };

  const handlePetCat = () => {
    audioEngine.unlock();
    audioEngine.playGentleChime('purr');
    const linesZh = [
      '呼噜呼噜… 等你们一起推门回来',
      '喵呜～ 窗台一直亮着暖灯',
      '蹭蹭手心，今天也辛苦啦',
    ];
    const linesEn = [
      'Purr… keeping the sill warm for you two',
      'Mrrp~ the warm lamp stays on for you',
      'Soft purr… take a slow breath today',
    ];
    const pool = lang === 'zh' ? linesZh : linesEn;
    setCatWhisper(pool[Math.floor(Math.random() * pool.length)]);
    if (catTimerRef.current) window.clearTimeout(catTimerRef.current);
    catTimerRef.current = window.setTimeout(() => setCatWhisper(null), 2600);
  };

  const skyTop = isDark ? '#1B242B' : '#B9CFC9';
  const skyMid = isDark ? '#28363E' : '#D9E4DD';
  const skyBot = isDark ? '#3A4A4D' : '#F2EBDD';

  return (
    <div
      className={`${
        frameless ? 'rounded-2xl' : 'nook-stage rounded-[20px]'
      } overflow-hidden relative select-none`}
    >
      <svg
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full block ${compact ? 'h-[146px] sm:h-auto' : 'h-auto'}`}
        role="img"
        aria-label={t(lang, 'TwoNook 治愈窗台预览', 'TwoNook cozy windowsill preview')}
      >
        <defs>
          <linearGradient id="heroSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={skyTop} />
            <stop offset="55%" stopColor={skyMid} />
            <stop offset="100%" stopColor={skyBot} />
          </linearGradient>
          <linearGradient id="heroWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isDark ? '#2A2F2B' : '#F2EBE0'} />
            <stop offset="100%" stopColor={isDark ? '#222623' : '#E8DFD0'} />
          </linearGradient>
          <linearGradient id="heroSill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isDark ? '#7B5A45' : '#C4916E'} />
            <stop offset="100%" stopColor={isDark ? '#5A4131' : '#A57250'} />
          </linearGradient>
          <radialGradient id="heroLampGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5C97B" stopOpacity="0.58" />
            <stop offset="60%" stopColor="#E5B57D" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#E5B57D" stopOpacity="0" />
          </radialGradient>
          <clipPath id="heroGlass">
            <path d="M135 192 V98 C135 42 218 16 320 16 C422 16 505 42 505 98 V192 Z" />
          </clipPath>
        </defs>

        <rect width="640" height="240" fill="url(#heroWall)" />

        <g clipPath="url(#heroGlass)">
          <rect x="130" y="10" width="380" height="190" fill="url(#heroSky)" />
          <path
            d="M130 168 Q220 134 320 156 T510 148 L510 200 L130 200 Z"
            fill={isDark ? '#213034' : '#8EA69B'}
            opacity="0.55"
          />
          <path
            d="M130 180 Q255 156 375 172 T510 164 L510 200 L130 200 Z"
            fill={isDark ? '#182427' : '#688577'}
            opacity="0.6"
          />

          {isDark ? (
            <g>
              <circle cx="418" cy="64" r="16" fill="#F2DFBA" />
              <circle cx="425" cy="59" r="14" fill={skyTop} />
              {[
                [195, 58, 1.7],
                [248, 44, 1.3],
                [304, 68, 1.5],
                [362, 48, 1.8],
                [458, 82, 1.3],
              ].map(([cx, cy, r], i) => (
                <circle key={i} cx={cx} cy={cy} r={r} fill="#F8EBD0" opacity="0.85" />
              ))}
              {/* Distant warm window lights */}
              <g fill="#F4CF8E" opacity="0.72">
                <rect x="196" y="172" width="3" height="4" rx="1" />
                <rect x="292" y="168" width="3" height="4" rx="1" />
                <rect x="412" y="172" width="3" height="4" rx="1" />
              </g>
            </g>
          ) : (
            <g>
              {/* Positioned slightly left of the top-right rain pill so 390px screens keep sun unobstructed */}
              <circle cx="364" cy="64" r="22" fill="#F8DFAC" opacity="0.92" />
              <g fill="#FCF9F4" opacity="0.65">
                <ellipse cx="224" cy="76" rx="32" ry="10" />
                <ellipse cx="244" cy="70" rx="20" ry="9" />
              </g>
            </g>
          )}

          {rainPreview && (
            <g stroke={isDark ? '#C8DCE0' : '#FFFFFF'} strokeWidth="1.5" strokeLinecap="round">
              {[165, 200, 235, 275, 315, 355, 395, 435, 475].map((x, idx) => (
                <line
                  key={x}
                  x1={x}
                  y1={16 + (idx % 3) * 16}
                  x2={x - 6}
                  y2={32 + (idx % 3) * 16}
                  className="animate-rain"
                  style={{ animationDelay: `${idx * 0.15}s` }}
                />
              ))}
            </g>
          )}
        </g>

        {/* Window frame */}
        <path
          d="M135 192 V98 C135 42 218 16 320 16 C422 16 505 42 505 98 V192"
          fill="none"
          stroke={isDark ? '#464C47' : '#D5C9B8'}
          strokeWidth="11"
        />
        <line x1="320" y1="18" x2="320" y2="192" stroke={isDark ? '#4B524D' : '#CBBFAD'} strokeWidth="5.5" />
        <line x1="137" y1="112" x2="503" y2="112" stroke={isDark ? '#4B524D' : '#CBBFAD'} strokeWidth="5.5" />

        {/* Soft side curtains */}
        <path d="M0 0 H98 C92 66 80 130 62 198 H0 Z" fill={isDark ? '#343A35' : '#E7DEC9'} opacity="0.68" />
        <path d="M640 0 H542 C548 66 560 130 578 198 H640 Z" fill={isDark ? '#343A35' : '#E7DEC9'} opacity="0.68" />

        {/* Warm lamp glow */}
        <circle cx="484" cy="144" r="68" fill="url(#heroLampGlow)" className="animate-lamp" />

        {/* Wooden sill */}
        <rect x="52" y="190" width="536" height="22" rx="9" fill="url(#heroSill)" />

        {/* Sprouting terracotta pot */}
        <g>
          <path d="M150 166 H190 L184 192 H156 Z" fill="#B56B49" stroke="#78442C" strokeWidth="1.5" />
          <rect x="146" y="160" width="48" height="7" rx="3" fill="#C77F5D" stroke="#78442C" strokeWidth="1.4" />
          <path d="M170 160 Q169 143 170 134" stroke="#3D5B4D" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M170 144 C157 140 150 130 155 123 C164 123 171 132 170 144 Z" fill="#4D7160" />
          <path d="M170 138 C183 133 190 123 185 116 C176 117 169 126 170 138 Z" fill="#688D7B" />
        </g>

        {/* Two steaming mugs */}
        <g>
          <path d="M242 158 Q239 150 244 144" stroke={isDark ? '#E8DEC8' : '#FFFFFF'} strokeWidth="1.7" strokeLinecap="round" fill="none" className="animate-steam" />
          <path d="M278 160 Q281 152 276 146" stroke={isDark ? '#E8DEC8' : '#FFFFFF'} strokeWidth="1.7" strokeLinecap="round" fill="none" className="animate-steam" style={{ animationDelay: '1.2s' }} />
          <rect x="230" y="166" width="24" height="26" rx="5" fill="#5D7F6E" stroke="#395246" strokeWidth="1.5" />
          <rect x="268" y="169" width="23" height="23" rx="5" fill="#FCF9F4" stroke="#8C7B6A" strokeWidth="1.5" />
        </g>

        {/* Napping cat (interactive solo preview — static hit wrapper around breathing animation!) */}
        <g
          role="button"
          tabIndex={0}
          aria-label={t(lang, '摸摸窗台小猫', 'Pet the napping windowsill cat')}
          onClick={handlePetCat}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handlePetCat();
            }
          }}
          className="cursor-pointer focus:outline-none"
        >
          <rect x="342" y="150" width="82" height="48" fill="transparent" />
          <g className="animate-cat-breathe">
            <ellipse cx="378" cy="179" rx="31" ry="16" fill="#D8A272" stroke="#6E4E34" strokeWidth="1.6" />
            <circle cx="402" cy="175" r="14" fill="#E1AF82" stroke="#6E4E34" strokeWidth="1.6" />
            <path d="M393 164 L396 155 L402 162" fill="#E1AF82" stroke="#6E4E34" strokeWidth="1.5" />
            <path d="M406 162 L412 156 L413 166" fill="#E1AF82" stroke="#6E4E34" strokeWidth="1.5" />
            <path d="M395 175 Q398 178 401 175" stroke="#5A3F29" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            <path d="M405 175 Q408 178 411 175" stroke="#5A3F29" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          </g>
        </g>

        {/* Warm table lamp */}
        <g>
          <rect x="469" y="185" width="30" height="7" rx="3.5" fill="#635A52" />
          <line x1="484" y1="158" x2="484" y2="185" stroke="#635A52" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M464 160 L472 132 H496 L504 160 Z" fill={isDark ? '#F2C98A' : '#E8BA7A'} stroke="#8D673A" strokeWidth="1.5" />
        </g>
      </svg>

      {catWhisper && (
        <div
          role="status"
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-medium backdrop-blur-md shadow-sm whitespace-nowrap pointer-events-none"
          style={{
            backgroundColor: isDark ? 'rgba(28,31,29,0.88)' : 'rgba(253,251,247,0.94)',
            color: 'var(--ink)',
            border: '1px solid var(--border-warm)',
          }}
        >
          🐾 {catWhisper}
        </div>
      )}

      {/* Quiet solo preview controls (Rain + optional Fireworks preview) */}
      {(showRainToggle || onPreviewFireworks) && (
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {onPreviewFireworks && (
            <button
              type="button"
              onClick={onPreviewFireworks}
              className={`inline-flex items-center gap-1 px-2.5 ${compact ? 'min-h-[34px]' : 'min-h-[38px]'} rounded-full text-xs font-medium backdrop-blur-md cursor-pointer transition-transform active:scale-95`}
              style={{
                backgroundColor: isDark ? 'rgba(28,31,29,0.78)' : 'rgba(253,251,247,0.9)',
                color: 'var(--terracotta)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t(lang, '放烟花', 'Fireworks')}</span>
            </button>
          )}
          {showRainToggle && (
            <button
              type="button"
              onClick={handleToggleRain}
              aria-pressed={rainPreview}
              className={`inline-flex items-center gap-1.5 px-3 ${compact ? 'min-h-[34px]' : 'min-h-[38px]'} rounded-full text-xs font-medium backdrop-blur-md cursor-pointer transition-transform active:scale-95`}
              style={{
                backgroundColor: rainPreview
                  ? 'var(--sage-fill)'
                  : isDark
                  ? 'rgba(28,31,29,0.78)'
                  : 'rgba(253,251,247,0.9)',
                color: rainPreview ? 'var(--on-sage)' : 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span>{rainPreview ? t(lang, '听雨中', 'Rain on') : t(lang, '试听细雨', 'Try rain')}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
