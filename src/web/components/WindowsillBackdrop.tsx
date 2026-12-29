import { memo } from 'react';
import type { WindowSceneId } from '@shared/protocol';

interface WindowsillBackdropProps {
  windowScene: WindowSceneId;
  skyPeriod: 'dawn' | 'day' | 'dusk' | 'night';
  skyTop: string;
  isDark: boolean;
  isNightSky: boolean;
  isRaining: boolean;
  isWindy: boolean;
  isPink: boolean;
}

/**
 * Memoized static & ambient SVG scenery outside the window glass.
 * Isolated from interactive overlays (fog strokes, ripples, avatars, captions)
 * so high-frequency room updates never re-diff the 6 window backdrops.
 */
export const WindowsillBackdrop = memo(function WindowsillBackdrop({
  windowScene,
  skyPeriod,
  skyTop,
  isDark,
  isNightSky,
  isRaining,
  isWindy,
  isPink,
}: WindowsillBackdropProps) {
  return (
    <>
      <rect x="115" y="10" width="410" height="215" fill="url(#nookSkyGrad)" />

      {windowScene === 'hills' && (
        <>
          <path
            d="M115 188 Q205 150 310 174 T525 166 L525 223 L115 223 Z"
            fill={isNightSky ? '#233236' : '#8EA69B'}
            opacity="0.55"
          />
          <path
            d="M115 202 Q245 176 365 192 T525 186 L525 223 L115 223 Z"
            fill={isNightSky ? '#1A2629' : '#6A8678'}
            opacity="0.6"
          />

          {isNightSky && (
            <g fill="#F4CF8E" opacity="0.72">
              <rect x="176" y="194" width="3" height="4" rx="1" />
              <rect x="183" y="196" width="2.5" height="3.5" rx="1" />
              <rect x="278" y="190" width="3" height="4" rx="1" />
              <rect x="406" y="194" width="3" height="4" rx="1" />
              <rect x="414" y="191" width="2.5" height="3.5" rx="1" />
              <rect x="454" y="197" width="3" height="4" rx="1" />
            </g>
          )}
        </>
      )}

      {windowScene === 'sunset' && (
        <g>
          {/* Warm setting sun halo */}
          <circle cx="320" cy="146" r="46" fill="#F8C88C" opacity="0.28" />
          <circle cx="320" cy="146" r="24" fill="#FBE0A8" opacity="0.88" />
          {/* Layered golden dusk hills */}
          <path
            d="M115 178 Q210 144 320 166 T525 158 L525 223 L115 223 Z"
            fill="#9F6B60"
            opacity="0.62"
          />
          <path
            d="M115 196 Q245 170 365 188 T525 180 L525 223 L115 223 Z"
            fill="#6E4A4B"
            opacity="0.72"
          />
        </g>
      )}

      {windowScene === 'moonlake' && (
        <g>
          {/* Luminous full moon & soft halo */}
          <circle cx="408" cy="72" r="34" fill="#F6E5BD" opacity="0.16" />
          <circle cx="408" cy="72" r="19" fill="#FAF0D2" opacity="0.95" />
          {/* Distant misty pine ridge */}
          <path
            d="M115 164 Q210 138 308 156 T525 148 L525 172 L115 172 Z"
            fill="#1E2E35"
            opacity="0.78"
          />
          {/* Moonlit lake surface */}
          <rect x="115" y="168" width="410" height="55" fill="#1C2C36" opacity="0.86" />
          {/* Shimmering moon reflection path */}
          <g stroke="#F8E7BF" strokeLinecap="round" opacity="0.68">
            <line x1="386" y1="176" x2="430" y2="176" strokeWidth="2.4" />
            <line x1="376" y1="185" x2="438" y2="185" strokeWidth="2" />
            <line x1="390" y1="194" x2="424" y2="194" strokeWidth="1.8" />
            <line x1="398" y1="203" x2="416" y2="203" strokeWidth="1.5" />
          </g>
        </g>
      )}

      {windowScene === 'meteors' && (
        <g>
          {/* Deep starry hills */}
          <path
            d="M115 188 Q205 152 310 174 T525 166 L525 223 L115 223 Z"
            fill="#1F2D36"
            opacity="0.72"
          />
          <path
            d="M115 204 Q255 178 375 194 T525 186 L525 223 L115 223 Z"
            fill="#152028"
            opacity="0.82"
          />
          {/* Diagonal glowing shooting stars */}
          <g stroke="#FCEAC2" strokeLinecap="round">
            <line x1="258" y1="42" x2="210" y2="74" strokeWidth="2.2" opacity="0.9" className="animate-pulse" />
            <circle cx="210" cy="74" r="2.2" fill="#FFF7DF" />
            <line x1="422" y1="54" x2="364" y2="92" strokeWidth="2.4" opacity="0.85" />
            <circle cx="364" cy="92" r="2.4" fill="#FFF7DF" />
            <line x1="342" y1="26" x2="306" y2="50" strokeWidth="1.6" opacity="0.65" className="animate-pulse" />
            <line x1="484" y1="88" x2="444" y2="114" strokeWidth="1.8" opacity="0.72" />
          </g>
        </g>
      )}

      {windowScene === 'city' && (
        <g>
          {/* Far skyline */}
          <path
            d="M115 223 V166 H148 V142 H178 V162 H208 V136 H244 V168 H282 V148 H314 V164 H354 V134 H392 V158 H426 V140 H464 V164 H496 V150 H525 V223 Z"
            fill={isNightSky ? '#1C262B' : '#7B8F91'}
            opacity="0.68"
          />
          {/* Near roofs */}
          <path
            d="M115 223 V184 H162 V170 H202 V190 H256 V174 H298 V188 H348 V172 H404 V188 H452 V176 H525 V223 Z"
            fill={isNightSky ? '#151E22' : '#5E7275'}
            opacity="0.78"
          />
          {/* Warm glowing apartment windows */}
          <g fill={isNightSky ? '#F6D38C' : '#F8EBCD'} opacity={isNightSky ? 0.85 : 0.65}>
            <rect x="156" y="150" width="5" height="6" rx="1" />
            <rect x="165" y="150" width="5" height="6" rx="1" />
            <rect x="216" y="146" width="5" height="6" rx="1" />
            <rect x="226" y="156" width="5" height="6" rx="1" />
            <rect x="290" y="158" width="5" height="6" rx="1" />
            <rect x="362" y="144" width="5" height="6" rx="1" />
            <rect x="373" y="144" width="5" height="6" rx="1" />
            <rect x="362" y="156" width="5" height="6" rx="1" />
            <rect x="434" y="150" width="5" height="6" rx="1" />
            <rect x="444" y="160" width="5" height="6" rx="1" />
            <rect x="172" y="182" width="6" height="7" rx="1" />
            <rect x="266" y="184" width="6" height="7" rx="1" />
            <rect x="360" y="184" width="6" height="7" rx="1" />
            <rect x="462" y="186" width="6" height="7" rx="1" />
          </g>
        </g>
      )}

      {windowScene === 'coast' && (
        <g>
          {/* Calm sea horizon */}
          <rect
            x="115"
            y="166"
            width="410"
            height="57"
            fill={isNightSky ? '#1E313A' : '#7BA4A8'}
            opacity="0.72"
          />
          {/* Shimmering moon/sun reflection path on water */}
          <g stroke={isNightSky ? '#F5DFB0' : '#FFF7E0'} strokeWidth="2" strokeLinecap="round" opacity="0.58">
            <line x1="395" y1="174" x2="438" y2="174" />
            <line x1="382" y1="183" x2="444" y2="183" />
            <line x1="398" y1="192" x2="432" y2="192" />
            <line x1="406" y1="201" x2="424" y2="201" />
          </g>
          {/* Gentle wave crests */}
          <path
            d="M125 186 Q155 181 185 186 T245 186 T305 186"
            fill="none"
            stroke="#FCF9F4"
            strokeWidth="1.6"
            opacity="0.4"
          />
          <path
            d="M170 202 Q205 197 240 202 T310 202"
            fill="none"
            stroke="#FCF9F4"
            strokeWidth="1.5"
            opacity="0.34"
          />
          {/* Distant sandy cove & tiny lighthouse on the left */}
          <path
            d="M115 170 Q158 156 206 172 L206 184 L115 184 Z"
            fill={isNightSky ? '#233236' : '#7D9587'}
            opacity="0.85"
          />
          <rect x="150" y="142" width="8" height="22" rx="1.5" fill="#FAF6EF" stroke="#6E675F" strokeWidth="1" />
          <path d="M148 142 L154 135 L160 142 Z" fill="#C07A58" />
          <circle cx="154" cy="141" r="2.2" fill="#FFE79B" className="animate-pulse" />
        </g>
      )}

      {skyPeriod === 'night' && windowScene !== 'moonlake' ? (
        <g>
          <circle cx="428" cy="70" r="18" fill="#F2DFBA" />
          <circle cx="436" cy="65" r="16" fill={skyTop} />
          {[
            [188, 64, 1.8],
            [234, 46, 1.4],
            [286, 74, 1.6],
            [354, 50, 1.9],
            [472, 90, 1.4],
            [208, 100, 1.3],
            [388, 94, 1.2],
          ].map(([cx, cy, r], i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill="#F8EBD0"
              opacity="0.85"
              className={i % 2 === 0 ? 'animate-pulse' : ''}
            />
          ))}
        </g>
      ) : (
        <g>
          <circle
            cx={skyPeriod === 'dawn' ? 215 : skyPeriod === 'dusk' ? 430 : 412}
            cy={skyPeriod === 'day' ? 66 : 94}
            r="24"
            fill={skyPeriod === 'dusk' ? '#F3B881' : '#F8DFAC'}
            opacity="0.92"
          />
          <g fill="#FCF9F4" opacity={skyPeriod === 'dusk' ? 0.35 : 0.65}>
            <ellipse cx="220" cy="82" rx="34" ry="11" />
            <ellipse cx="242" cy="76" rx="22" ry="10" />
            <ellipse cx="366" cy="110" rx="28" ry="8" />
          </g>
        </g>
      )}

      {skyPeriod !== 'night' && !isRaining && (
        <polygon points="335,18 485,18 345,220 185,220" fill="url(#sunBeamGrad)" />
      )}

      {isRaining && (
        <g stroke={isDark ? '#C8DCE0' : '#FFFFFF'} strokeWidth="1.5" strokeLinecap="round">
          {[150, 185, 220, 260, 295, 335, 375, 415, 455, 490].map((x, idx) => (
            <line
              key={x}
              x1={x}
              y1={18 + (idx % 3) * 18}
              x2={x - 6}
              y2={34 + (idx % 3) * 18}
              className="animate-rain"
              style={{ animationDelay: `${idx * 0.16}s` }}
            />
          ))}
        </g>
      )}

      {isWindy && (
        <g>
          {[
            { x: 160, y: 76, delay: '0s' },
            { x: 250, y: 110, delay: '2.2s' },
            { x: 340, y: 84, delay: '4.1s' },
          ].map((leaf, idx) => (
            <ellipse
              key={idx}
              cx={leaf.x}
              cy={leaf.y}
              rx="5"
              ry="2.5"
              fill="#6E927E"
              className="animate-leaf-drift"
              style={{ animationDelay: leaf.delay }}
            />
          ))}
        </g>
      )}

      {/* Warm floating light motes when Pink Noise is active */}
      {isPink && (
        <g>
          {[
            [204, 134, '0s'],
            [288, 108, '1.4s'],
            [356, 146, '2.6s'],
            [432, 118, '0.8s'],
          ].map(([cx, cy, delay], i) => (
            <circle
              key={i}
              cx={cx as number}
              cy={cy as number}
              r="3.2"
              fill="#F8E2B0"
              className="animate-mote"
              style={{ animationDelay: delay as string }}
            />
          ))}
        </g>
      )}
    </>
  );
});
