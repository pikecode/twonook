import type { CSSProperties } from 'react';
import type { NudgeId } from '@shared/protocol';

/**
 * Hand-drawn mini gesture icons for the 4 Gentle Nudge buttons.
 * Matches TwoNook's warm editorial paper aesthetic (no neon-pink kitsch).
 */
export function NudgeButtonIcon({
  nudgeId,
  active,
}: {
  nudgeId: NudgeId;
  active?: boolean;
}) {
  const cls = `w-6 h-6 shrink-0 transition-transform ${active ? 'animate-nudge-btn-pop' : ''}`;

  if (nudgeId === 'missing') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(192,122,88,0.14)" />
        <path
          d="M14 20.4 C14 20.4 7.6 16.2 7.6 11.7 C7.6 9.5 9.3 8 11.2 8 C12.5 8 13.5 8.8 14 9.8 C14.5 8.8 15.5 8 16.8 8 C18.7 8 20.4 9.5 20.4 11.7 C20.4 16.2 14 20.4 14 20.4 Z"
          fill="#C07A58"
          stroke="#7E4930"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="11.3" cy="11.2" r="1.1" fill="#F9E8DE" opacity="0.8" />
      </svg>
    );
  }

  if (nudgeId === 'hug') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(181,137,90,0.16)" />
        {/* Two warm silhouettes leaning into a hug */}
        <circle cx="10.8" cy="11.2" r="3.1" fill="#D9AC7C" stroke="#7E5C36" strokeWidth="1.15" />
        <circle cx="17.2" cy="11.5" r="3.1" fill="#E8C69F" stroke="#7E5C36" strokeWidth="1.15" />
        <path
          d="M7.2 19.8 C7.5 15.8 10.6 14.5 13.6 15.6 C15.2 16.2 16.6 17.5 17 19.8"
          fill="#C99663"
          stroke="#7E5C36"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        <path
          d="M20.8 19.8 C20.5 16 17.6 14.7 14.8 15.7"
          fill="#DFB68A"
          stroke="#7E5C36"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (nudgeId === 'water') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(77,116,98,0.14)" />
        <path
          d="M14 7.2 C14 7.2 9.4 12.6 9.4 16 C9.4 18.6 11.4 20.6 14 20.6 C16.6 20.6 18.6 18.6 18.6 16 C18.6 12.6 14 7.2 14 7.2 Z"
          fill="#5B8673"
          stroke="#355245"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M12.2 15.6 C12.2 17 13 18 14.1 18.2"
          fill="none"
          stroke="#E4F0EA"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (nudgeId === 'kiss') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(201,109,91,0.16)" />
        {/* Soft editorial terracotta lips / kiss mark */}
        <path
          d="M7.5 14.5 C9.8 11.2 12.2 11.4 14 13 C15.8 11.4 18.2 11.2 20.5 14.5 C18.2 17.8 15.6 18.2 14 17.2 C12.4 18.2 9.8 17.8 7.5 14.5 Z"
          fill="#C96D5B"
          stroke="#7E3F33"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path d="M9.6 14.6 Q14 15.4 18.4 14.6" fill="none" stroke="#F8E7DF" strokeWidth="1.1" strokeLinecap="round" opacity="0.85" />
        <circle cx="20.4" cy="9.2" r="1.4" fill="#D98B76" />
      </svg>
    );
  }

  if (nudgeId === 'massage') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(184,137,90,0.16)" />
        {/* Warm shoulder curve + gentle soothing motion waves */}
        <path d="M7.5 19.5 C8.5 15.2 11.2 14 14 14 C16.8 14 19.5 15.2 20.5 19.5" fill="#DFB68A" stroke="#7E5C36" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="14" cy="10.4" r="2.7" fill="#E8C69F" stroke="#7E5C36" strokeWidth="1.15" />
        <path d="M8.2 11.5 Q9.8 9.8 11.4 11.2" fill="none" stroke="#C07A58" strokeWidth="1.35" strokeLinecap="round" />
        <path d="M16.6 11.2 Q18.2 9.8 19.8 11.5" fill="none" stroke="#C07A58" strokeWidth="1.35" strokeLinecap="round" />
      </svg>
    );
  }

  if (nudgeId === 'pat') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(199,155,102,0.16)" />
        <circle cx="14" cy="16.2" r="5" fill="#E8C69F" stroke="#7A5A38" strokeWidth="1.2" />
        <path d="M11.6 16.4 Q12.6 17.5 13.5 16.4 M14.6 16.4 Q15.6 17.5 16.5 16.4" fill="none" stroke="#5A3F29" strokeWidth="1.15" strokeLinecap="round" />
        {/* Gentle patting hand arc above */}
        <path d="M9.5 9.6 Q14 7.2 18.5 9.6" fill="none" stroke="#C07A58" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="19.8" cy="11.2" r="1.1" fill="#E5B57D" />
      </svg>
    );
  }

  if (nudgeId === 'milktea') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(181,123,82,0.15)" />
        <line x1="15.5" y1="6.4" x2="14.2" y2="11.2" stroke="#4D6D5E" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M9.6 11.2 L18.4 11.2 L17.2 20.6 L10.8 20.6 Z" fill="#DFB892" stroke="#7A5434" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="12.5" cy="18.3" r="1.05" fill="#5A3F29" />
        <circle cx="15.3" cy="18.5" r="1.05" fill="#5A3F29" />
        <circle cx="14" cy="16.4" r="1.0" fill="#5A3F29" />
      </svg>
    );
  }

  if (nudgeId === 'gossip') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(79,122,101,0.16)" />
        {/* Cute watermelon slice for 吃瓜 */}
        <path d="M7.5 15.8 A6.8 6.8 0 0 0 20.5 15.8 Z" fill="#4F7A65" stroke="#2F4D3E" strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M9 15.6 A5.2 5.2 0 0 0 19 15.6 Z" fill="#D47462" />
        <circle cx="12.2" cy="17.2" r="0.8" fill="#2D2F2D" />
        <circle cx="14.4" cy="18" r="0.8" fill="#2D2F2D" />
        <circle cx="16.2" cy="17.1" r="0.8" fill="#2D2F2D" />
        <path d="M13 8.5 L14 6.5 L15 8.5" fill="none" stroke="#C07A58" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (nudgeId === 'highfive') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(199,138,74,0.16)" />
        <path d="M9.5 19.5 L12.4 11.2 L14 14.4 L15.6 11.2 L18.5 19.5" fill="none" stroke="#B57B48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 6.8 L14 9 M9.6 8.2 L11.2 9.8 M18.4 8.2 L16.8 9.8" stroke="#D49B54" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (nudgeId === 'coffee') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(140,98,68,0.16)" />
        <rect x="8.8" y="12.5" width="9.2" height="7.6" rx="2.4" fill="#A67653" stroke="#5E3F29" strokeWidth="1.2" />
        <path d="M18 14.2 C20.4 14.2 20.4 18.2 18 18.2" fill="none" stroke="#5E3F29" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M11.6 10.6 Q12.4 8.6 11.6 7.4 M14.8 10.6 Q15.6 8.6 14.8 7.4" fill="none" stroke="#9D7D63" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (nudgeId === 'cheer') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(77,115,95,0.16)" />
        <path
          d="M14 7.4 L15.9 11.6 L20.4 12.1 L17 15.2 L17.9 19.7 L14 17.4 L10.1 19.7 L11 15.2 L7.6 12.1 L12.1 11.6 Z"
          fill="#E5B96F"
          stroke="#7E5D2B"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (nudgeId === 'wave') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(91,123,107,0.16)" />
        <path
          d="M11 16 V10.2 C11 9.4 12.2 9.4 12.2 10.2 V13.5 M12.2 13 V9.2 C12.2 8.4 13.6 8.4 13.6 9.2 V13.2 M13.6 13 V9.6 C13.6 8.8 15 8.8 15 9.6 V13.5 M15 13.4 V11 C15 10.2 16.3 10.2 16.3 11 V15.4 C16.3 18.2 14.5 19.6 12.2 19.6 C10.3 19.6 9.2 18.2 9.2 16.4 V13.6 C9.2 12.8 10.5 12.8 10.5 13.6"
          fill="#F4D7BD"
          stroke="#4D6D5E"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M18.4 9.5 Q20 11 19 13" fill="none" stroke="#C07A58" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (nudgeId === 'apple') {
    return (
      <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="rgba(184,86,69,0.16)" />
        {/* Wooden stem & cozy sage leaf */}
        <path d="M14 9.6 C14 7.8 14.9 6.6 15.8 6.1" fill="none" stroke="#6E4E35" strokeWidth="1.4" strokeLinecap="round" />
        <path
          d="M14.3 8.4 C16.5 6.4 19 7.2 18.7 9 C16.8 9.9 15 9.5 14.3 8.4 Z"
          fill="#5D846D"
          stroke="#395745"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* Hand-drawn glossy Peace Apple */}
        <path
          d="M14 10.4 C11.8 9.2 8.2 10.5 8.2 14.6 C8.2 18.5 10.7 21.4 12.9 21.2 C13.5 21.1 13.8 20.8 14 20.8 C14.2 20.8 14.5 21.1 15.1 21.2 C17.3 21.4 19.8 18.5 19.8 14.6 C19.8 10.5 16.2 9.2 14 10.4 Z"
          fill="#C95947"
          stroke="#7E352A"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
        <path
          d="M10.7 13 C10.4 14 10.4 15.2 10.9 16"
          fill="none"
          stroke="#FCE6DF"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // breath ('辛苦啦')
  return (
    <svg viewBox="0 0 28 28" className={cls} aria-hidden="true">
      <circle cx="14" cy="14" r="12" fill="rgba(102,115,126,0.16)" />
      <path
        d="M16.5 8.5 A6.2 6.2 0 1 0 19.8 18.2 A4.9 4.9 0 1 1 16.5 8.5 Z"
        fill="#E5C07B"
        stroke="#6B5C43"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <circle cx="18.8" cy="10.2" r="1.2" fill="#E5C07B" />
      <circle cx="20.6" cy="13.4" r="0.85" fill="#7D8C98" />
    </svg>
  );
}

/**
 * Full-stage bespoke SVG + particle animation played gently in center screen
 * when either member sends a Gentle Nudge (pointer-events-none, 60fps CSS).
 */
export function NudgeStageOverlay({
  nudgeId,
  color,
  isDark,
}: {
  nudgeId: NudgeId;
  color: string;
  isDark: boolean;
}) {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
      {/* Shared soft concentric ripples */}
      <div
        className="w-40 h-40 rounded-full border-2 animate-nudge-ripple"
        style={{ borderColor: color }}
      />
      <div
        className="w-28 h-28 rounded-full border-2 animate-nudge-ripple absolute"
        style={{ borderColor: color, animationDelay: '0.28s' }}
      />

      {/* Bespoke hand-drawn center-stage scene per nudge */}
      <div className="absolute animate-nudge-stage">
        {nudgeId === 'missing' && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeHeartGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#D68E6B" stopOpacity={isDark ? '0.42' : '0.32'} />
                <stop offset="100%" stopColor="#D68E6B" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="122" r="78" fill="url(#nudgeHeartGlow)" />

            {/* Floating mini hearts & warm light motes */}
            {[
              { x: 96, y: 112, dx: '-34px', dy: '-76px', rot: '-16deg', delay: '0.15s', s: 0.72 },
              { x: 144, y: 108, dx: '38px', dy: '-82px', rot: '18deg', delay: '0.32s', s: 0.65 },
              { x: 114, y: 98, dx: '-12px', dy: '-94px', rot: '-8deg', delay: '0.5s', s: 0.58 },
              { x: 132, y: 118, dx: '24px', dy: '-66px', rot: '12deg', delay: '0.68s', s: 0.52 },
            ].map((p, idx) => (
              <g
                key={idx}
                className="animate-nudge-particle"
                style={
                  {
                    '--dx': p.dx,
                    '--dy': p.dy,
                    '--rot': p.rot,
                    animationDelay: p.delay,
                  } as CSSProperties
                }
              >
                <path
                  d={`M ${p.x} ${p.y + 8 * p.s} C ${p.x} ${p.y + 8 * p.s} ${p.x - 10 * p.s} ${p.y + 1 * p.s} ${p.x - 10 * p.s} ${p.y - 5 * p.s} C ${p.x - 10 * p.s} ${p.y - 9 * p.s} ${p.x - 6.5 * p.s} ${p.y - 11 * p.s} ${p.x - 3.5 * p.s} ${p.y - 11 * p.s} C ${p.x - 1.5 * p.s} ${p.y - 11 * p.s} ${p.x} ${p.y - 9.4 * p.s} ${p.x} ${p.y - 8 * p.s} C ${p.x} ${p.y - 9.4 * p.s} ${p.x + 1.5 * p.s} ${p.y - 11 * p.s} ${p.x + 3.5 * p.s} ${p.y - 11 * p.s} C ${p.x + 6.5 * p.s} ${p.y - 11 * p.s} ${p.x + 10 * p.s} ${p.y - 9 * p.s} ${p.x + 10 * p.s} ${p.y - 5 * p.s} C ${p.x + 10 * p.s} ${p.y + 1 * p.s} ${p.x} ${p.y + 8 * p.s} ${p.x} ${p.y + 8 * p.s} Z`}
                  fill={idx % 2 === 0 ? '#D48A67' : '#E8B68A'}
                />
              </g>
            ))}

            {/* Warm golden dust motes */}
            {[
              { cx: 88, cy: 132, dx: '-26px', dy: '-54px', delay: '0.2s' },
              { cx: 152, cy: 134, dx: '28px', dy: '-58px', delay: '0.42s' },
            ].map((m, i) => (
              <circle
                key={`m-${i}`}
                cx={m.cx}
                cy={m.cy}
                r="3.2"
                fill="#F5D39E"
                className="animate-nudge-particle"
                style={{ '--dx': m.dx, '--dy': m.dy, animationDelay: m.delay } as CSSProperties}
              />
            ))}

            {/* Main hand-drawn terracotta heart with lub-dub beat */}
            <g className="animate-nudge-heart">
              <path
                d="M120 156 C120 156 80 128 80 100 C80 86 91 77 103 77 C111 77 117 82 120 89 C123 82 129 77 137 77 C149 77 160 86 160 100 C160 128 120 156 120 156 Z"
                fill="#C87E5B"
                stroke="#7E4930"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M95 98 C95 91 101 87 107 87"
                fill="none"
                stroke="#FBF2EC"
                strokeWidth="3.2"
                strokeLinecap="round"
                opacity="0.72"
              />
            </g>
          </svg>
        )}

        {nudgeId === 'hug' && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeHugGlow" cx="50%" cy="52%" r="50%">
                <stop offset="0%" stopColor="#E6B97A" stopOpacity={isDark ? '0.46' : '0.38'} />
                <stop offset="100%" stopColor="#E6B97A" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="126" r="82" fill="url(#nudgeHugGlow)" />

            {/* Left cozy friend gliding inward */}
            <g className="animate-nudge-hug-left">
              <ellipse cx="104" cy="136" rx="28" ry="30" fill="#DBA676" stroke="#745132" strokeWidth="2.4" />
              <circle cx="101" cy="100" r="19" fill="#E3B387" stroke="#745132" strokeWidth="2.4" />
              {/* Cute rounded ears */}
              <path d="M87 89 L89 79 L97 85" fill="#E3B387" stroke="#745132" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M107 84 L114 79 L115 89" fill="#E3B387" stroke="#745132" strokeWidth="2.2" strokeLinejoin="round" />
              {/* Happy closed eyes & rosy cheek */}
              <path d="M96 100 Q99 103 102 100" fill="none" stroke="#5A3F29" strokeWidth="2" strokeLinecap="round" />
              <path d="M106 100 Q109 103 112 100" fill="none" stroke="#5A3F29" strokeWidth="2" strokeLinecap="round" />
              <ellipse cx="94" cy="105" rx="3" ry="1.8" fill="#D18868" opacity="0.55" />
              {/* Reaching arm */}
              <path d="M118 128 C130 124 138 131 134 139" fill="none" stroke="#745132" strokeWidth="2.6" strokeLinecap="round" />
            </g>

            {/* Right cozy friend gliding inward */}
            <g className="animate-nudge-hug-right">
              <ellipse cx="136" cy="138" rx="27" ry="29" fill="#F2EAE0" stroke="#745E4C" strokeWidth="2.4" />
              <circle cx="139" cy="103" r="18" fill="#FAF6EF" stroke="#745E4C" strokeWidth="2.4" />
              {/* Soft bunny ears */}
              <ellipse cx="133" cy="80" rx="4.5" ry="10" transform="rotate(-10 133 80)" fill="#FAF6EF" stroke="#745E4C" strokeWidth="2.2" />
              <ellipse cx="146" cy="80" rx="4.5" ry="10" transform="rotate(10 146 80)" fill="#FAF6EF" stroke="#745E4C" strokeWidth="2.2" />
              {/* Happy closed eyes & rosy cheek */}
              <path d="M128 103 Q131 106 134 103" fill="none" stroke="#5A4A3E" strokeWidth="2" strokeLinecap="round" />
              <path d="M138 103 Q141 106 144 103" fill="none" stroke="#5A4A3E" strokeWidth="2" strokeLinecap="round" />
              <ellipse cx="146" cy="108" rx="3" ry="1.8" fill="#D68E6B" opacity="0.5" />
              {/* Reaching arm */}
              <path d="M122 132 C110 128 104 135 108 142" fill="none" stroke="#745E4C" strokeWidth="2.6" strokeLinecap="round" />
            </g>

            {/* Little warm heart + sparkles floating up right when they meet */}
            <path
              d="M120 79 C120 79 112 73 112 68.5 C112 66 114 64.5 116.2 64.5 C118 64.5 119.3 65.6 120 67 C120.7 65.6 122 64.5 123.8 64.5 C126 64.5 128 66 128 68.5 C128 73 120 79 120 79 Z"
              fill="#C87E5B"
              className="animate-nudge-particle"
              style={{ '--dx': '0px', '--dy': '-36px', animationDelay: '0.72s' } as CSSProperties}
            />
            {[
              { cx: 80, cy: 90, delay: '0.6s' },
              { cx: 162, cy: 88, delay: '0.85s' },
              { cx: 120, cy: 58, delay: '1.05s' },
            ].map((s, i) => (
              <circle
                key={i}
                cx={s.cx}
                cy={s.cy}
                r="3"
                fill="#F5D38E"
                className="animate-nudge-twinkle"
                style={{ animationDelay: s.delay }}
              />
            ))}
          </svg>
        )}

        {nudgeId === 'water' && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeWaterGlow" cx="50%" cy="58%" r="50%">
                <stop offset="0%" stopColor="#6EA08B" stopOpacity={isDark ? '0.4' : '0.3'} />
                <stop offset="100%" stopColor="#6EA08B" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="132" r="78" fill="url(#nudgeWaterGlow)" />

            {/* Elliptical pond ripples triggered on droplet impact */}
            {[0.78, 1.05, 1.32].map((delay, idx) => (
              <ellipse
                key={idx}
                cx="120"
                cy="154"
                rx="38"
                ry="12"
                fill="none"
                stroke="#5A8976"
                strokeWidth="2.4"
                className="animate-nudge-pond"
                style={{ animationDelay: `${delay}s` }}
              />
            ))}

            {/* Falling sage water droplet */}
            <g className="animate-nudge-drop">
              <path
                d="M120 112 C120 112 104 132 104 143 C104 152 111 159 120 159 C129 159 136 152 136 143 C136 132 120 112 120 112 Z"
                fill="#62937E"
                stroke="#355245"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d="M113 142 C113 147 116 151 120 152"
                fill="none"
                stroke="#E5F2EC"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </g>

            {/* Delicate splash droplets */}
            {[
              { cx: 112, cy: 148, dx: '-24px', dy: '-30px', delay: '0.8s' },
              { cx: 128, cy: 148, dx: '26px', dy: '-32px', delay: '0.84s' },
              { cx: 118, cy: 146, dx: '-10px', dy: '-40px', delay: '0.88s' },
              { cx: 124, cy: 146, dx: '12px', dy: '-36px', delay: '0.92s' },
            ].map((b, i) => (
              <circle
                key={i}
                cx={b.cx}
                cy={b.cy}
                r="3.2"
                fill="#7AA896"
                className="animate-nudge-splash"
                style={{ '--dx': b.dx, '--dy': b.dy, animationDelay: b.delay } as CSSProperties}
              />
            ))}

            {/* Cozy steaming teacup gently rising after the splash */}
            <g className="animate-nudge-cup">
              <path
                d="M108 104 Q105 94 111 86"
                fill="none"
                stroke={isDark ? '#E8DEC8' : '#7A998B'}
                strokeWidth="2.2"
                strokeLinecap="round"
                className="animate-steam"
              />
              <path
                d="M130 106 Q133 96 127 88"
                fill="none"
                stroke={isDark ? '#E8DEC8' : '#7A998B'}
                strokeWidth="2.2"
                strokeLinecap="round"
                className="animate-steam"
                style={{ animationDelay: '0.8s' }}
              />
              <rect x="96" y="114" width="44" height="36" rx="10" fill="#FCF9F4" stroke="#4D7462" strokeWidth="2.6" />
              <path d="M140 122 H147 C153 122 153 139 147 139 H140" fill="none" stroke="#4D7462" strokeWidth="2.6" strokeLinecap="round" />
              <ellipse cx="118" cy="117" rx="17" ry="4" fill="#90B4A2" opacity="0.6" />
              <circle cx="112" cy="132" r="2" fill="#4D7462" />
              <circle cx="124" cy="132" r="2" fill="#4D7462" />
              <path d="M115 136 Q118 139 121 136" fill="none" stroke="#4D7462" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </svg>
        )}

        {nudgeId === 'breath' && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeRestGlow" cx="50%" cy="52%" r="50%">
                <stop offset="0%" stopColor="#94A6B4" stopOpacity={isDark ? '0.42' : '0.32'} />
                <stop offset="100%" stopColor="#94A6B4" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="122" r="80" fill="url(#nudgeRestGlow)" />

            {/* Soft gentle pat-pat arcs above the resting cloud */}
            <g className="animate-nudge-pat">
              <path d="M98 76 Q120 62 142 76" fill="none" stroke="#E5C07B" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M106 86 Q120 77 134 86" fill="none" stroke="#E5C07B" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
            </g>

            {/* Soft cozy cloud pillow with calm sleeping face */}
            <g className="animate-cat-breathe">
              <path
                d="M74 148 C64 148 58 140 58 131 C58 122 65 115 74 114 C78 100 92 92 108 94 C117 87 134 88 143 99 C155 98 168 106 170 119 C178 122 182 129 182 136 C182 143 176 148 167 148 Z"
                fill={isDark ? '#E9E2D5' : '#FCF9F4'}
                stroke="#6D7A84"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <path d="M102 126 Q107 130 112 126" fill="none" stroke="#5D6973" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M128 126 Q133 130 138 126" fill="none" stroke="#5D6973" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="97" cy="132" rx="4" ry="2.2" fill="#D89A7E" opacity="0.5" />
              <ellipse cx="143" cy="132" rx="4" ry="2.2" fill="#D89A7E" opacity="0.5" />
              <path d="M116 132 Q120 135 124 132" fill="none" stroke="#5D6973" strokeWidth="1.9" strokeLinecap="round" />
            </g>

            {/* Little crescent moon resting by the cloud */}
            <path
              d="M168 78 A11 11 0 1 0 175 96 A8.5 8.5 0 1 1 168 78 Z"
              fill="#EBC783"
              stroke="#8B6F3E"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />

            {/* Twinkling warm starlight */}
            {[
              { x: 76, y: 84, s: 1, delay: '0s' },
              { x: 152, y: 68, s: 0.85, delay: '0.45s' },
              { x: 184, y: 112, s: 0.72, delay: '0.9s' },
              { x: 64, y: 112, s: 0.68, delay: '1.2s' },
            ].map((st, idx) => (
              <path
                key={idx}
                d={`M ${st.x} ${st.y - 7 * st.s} L ${st.x + 2 * st.s} ${st.y - 2 * st.s} L ${st.x + 7 * st.s} ${st.y} L ${st.x + 2 * st.s} ${st.y + 2 * st.s} L ${st.x} ${st.y + 7 * st.s} L ${st.x - 2 * st.s} ${st.y + 2 * st.s} L ${st.x - 7 * st.s} ${st.y} L ${st.x - 2 * st.s} ${st.y - 2 * st.s} Z`}
                fill="#F0CD87"
                className="animate-nudge-twinkle"
                style={{ animationDelay: st.delay }}
              />
            ))}
          </svg>
        )}

        {nudgeId === 'kiss' && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeKissGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#D67A68" stopOpacity={isDark ? '0.45' : '0.35'} />
                <stop offset="100%" stopColor="#D67A68" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="122" r="82" fill="url(#nudgeKissGlow)" />
            <g className="animate-nudge-heart">
              <path
                d="M74 126 C92 100 108 102 120 114 C132 102 148 100 166 126 C148 152 130 154 120 146 C110 154 92 152 74 126 Z"
                fill="#C96D5B"
                stroke="#7E3F33"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path d="M90 126 Q120 132 150 126" fill="none" stroke="#FBF0EA" strokeWidth="3" strokeLinecap="round" opacity="0.82" />
            </g>
            {[
              { x: 92, y: 96, dx: '-34px', dy: '-62px', rot: '-14deg', delay: '0.18s' },
              { x: 148, y: 94, dx: '34px', dy: '-66px', rot: '16deg', delay: '0.35s' },
              { x: 120, y: 84, dx: '4px', dy: '-76px', rot: '6deg', delay: '0.52s' },
            ].map((h, i) => (
              <path
                key={i}
                d={`M ${h.x} ${h.y + 7} C ${h.x} ${h.y + 7} ${h.x - 9} ${h.y} ${h.x - 9} ${h.y - 5} C ${h.x - 9} ${h.y - 9} ${h.x - 4} ${h.y - 10} ${h.x} ${h.y - 6} C ${h.x + 4} ${h.y - 10} ${h.x + 9} ${h.y - 9} ${h.x + 9} ${h.y - 5} C ${h.x + 9} ${h.y} ${h.x} ${h.y + 7} ${h.x} ${h.y + 7} Z`}
                fill={i % 2 === 0 ? '#D98572' : '#F2C099'}
                className="animate-nudge-particle"
                style={{ '--dx': h.dx, '--dy': h.dy, '--rot': h.rot, animationDelay: h.delay } as CSSProperties}
              />
            ))}
          </svg>
        )}

        {(nudgeId === 'massage' || nudgeId === 'pat') && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeMassageGlow" cx="50%" cy="52%" r="50%">
                <stop offset="0%" stopColor="#E6B97A" stopOpacity={isDark ? '0.42' : '0.35'} />
                <stop offset="100%" stopColor="#E6B97A" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="124" r="82" fill="url(#nudgeMassageGlow)" />
            {/* Cozy resting silhouette */}
            <g className="animate-cat-breathe">
              <path d="M74 176 C80 144 98 134 120 134 C142 134 160 144 166 176" fill="#DFB68A" stroke="#745132" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="120" cy="108" r="24" fill="#F0D0AD" stroke="#745132" strokeWidth="2.6" />
              <path d="M110 109 Q114 113 118 109 M123 109 Q127 113 131 109" fill="none" stroke="#5A3F29" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="106" cy="116" rx="4" ry="2.2" fill="#D48464" opacity="0.55" />
              <ellipse cx="134" cy="116" rx="4" ry="2.2" fill="#D48464" opacity="0.55" />
            </g>
            {/* Gentle kneading / patting rhythm arcs */}
            <g className="animate-nudge-pat">
              {nudgeId === 'massage' ? (
                <>
                  <path d="M76 130 Q90 116 104 128" fill="none" stroke="#C07A58" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M136 128 Q150 116 164 130" fill="none" stroke="#C07A58" strokeWidth="3.2" strokeLinecap="round" />
                  <circle cx="90" cy="114" r="3.4" fill="#F3CF94" />
                  <circle cx="150" cy="114" r="3.4" fill="#F3CF94" />
                </>
              ) : (
                <>
                  <path d="M96 74 Q120 58 144 74" fill="none" stroke="#C07A58" strokeWidth="3.2" strokeLinecap="round" />
                  <path d="M106 84 Q120 75 134 84" fill="none" stroke="#E5B96F" strokeWidth="2.4" strokeLinecap="round" />
                </>
              )}
            </g>
          </svg>
        )}

        {(nudgeId === 'milktea' || nudgeId === 'coffee') && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeDrinkGlow" cx="50%" cy="52%" r="50%">
                <stop offset="0%" stopColor="#D49B6A" stopOpacity={isDark ? '0.42' : '0.32'} />
                <stop offset="100%" stopColor="#D49B6A" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="126" r="80" fill="url(#nudgeDrinkGlow)" />
            <g className="animate-nudge-heart">
              {nudgeId === 'milktea' ? (
                <>
                  <line x1="132" y1="62" x2="122" y2="100" stroke="#4D6D5E" strokeWidth="6" strokeLinecap="round" />
                  <path d="M88 100 L152 100 L143 172 L97 172 Z" fill="#E3BC94" stroke="#744E2F" strokeWidth="2.8" strokeLinejoin="round" />
                  <rect x="84" y="94" width="72" height="10" rx="5" fill="#FAF6EF" stroke="#744E2F" strokeWidth="2.4" />
                  <circle cx="108" cy="156" r="5" fill="#4A3423" />
                  <circle cx="122" cy="160" r="5" fill="#4A3423" />
                  <circle cx="134" cy="154" r="5" fill="#4A3423" />
                  <circle cx="116" cy="144" r="4.5" fill="#4A3423" />
                </>
              ) : (
                <>
                  <rect x="86" y="108" width="64" height="58" rx="14" fill="#A67653" stroke="#5E3F29" strokeWidth="2.8" />
                  <path d="M150 120 C170 120 170 152 150 152" fill="none" stroke="#5E3F29" strokeWidth="3" strokeLinecap="round" />
                  <path d="M106 96 Q114 80 106 68" fill="none" stroke="#D8B894" strokeWidth="3" strokeLinecap="round" className="animate-steam" />
                  <path d="M126 94 Q134 78 126 66" fill="none" stroke="#D8B894" strokeWidth="3" strokeLinecap="round" className="animate-steam" style={{ animationDelay: '0.6s' }} />
                </>
              )}
            </g>
          </svg>
        )}

        {(nudgeId === 'gossip' || nudgeId === 'highfive' || nudgeId === 'cheer') && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeSparkGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E6B97A" stopOpacity={isDark ? '0.45' : '0.35'} />
                <stop offset="100%" stopColor="#E6B97A" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="120" r="82" fill="url(#nudgeSparkGlow)" />
            <g className="animate-nudge-heart">
              {nudgeId === 'gossip' ? (
                <>
                  <path d="M68 128 A52 52 0 0 0 172 128 Z" fill="#4F7A65" stroke="#2F4D3E" strokeWidth="2.8" strokeLinejoin="round" />
                  <path d="M80 126 A40 40 0 0 0 160 126 Z" fill="#D47462" />
                  <circle cx="104" cy="142" r="3.4" fill="#2D2F2D" />
                  <circle cx="120" cy="148" r="3.4" fill="#2D2F2D" />
                  <circle cx="136" cy="142" r="3.4" fill="#2D2F2D" />
                </>
              ) : (
                <path
                  d="M120 72 L133 102 L166 106 L141 128 L148 160 L120 144 L92 160 L99 128 L74 106 L107 102 Z"
                  fill="#E8BE72"
                  stroke="#87622C"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
              )}
            </g>
            {[
              { x: 76, y: 84, dx: '-28px', dy: '-38px', delay: '0.15s' },
              { x: 164, y: 84, dx: '28px', dy: '-38px', delay: '0.3s' },
              { x: 120, y: 66, dx: '0px', dy: '-44px', delay: '0.45s' },
            ].map((s, idx) => (
              <circle
                key={idx}
                cx={s.x}
                cy={s.y}
                r="4.2"
                fill={idx % 2 === 0 ? '#E8B973' : '#C87E5B'}
                className="animate-nudge-particle"
                style={{ '--dx': s.dx, '--dy': s.dy, animationDelay: s.delay } as CSSProperties}
              />
            ))}
          </svg>
        )}
        {nudgeId === 'wave' && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeWaveGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#7EA390" stopOpacity={isDark ? '0.45' : '0.32'} />
                <stop offset="100%" stopColor="#7EA390" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="120" r="82" fill="url(#nudgeWaveGlow)" />
            <g className="animate-nudge-pat">
              <path
                d="M96 132 V86 C96 80 106 80 106 86 V114 M106 112 V78 C106 72 117 72 117 78 V112 M117 112 V82 C117 76 128 76 128 82 V114 M128 115 V94 C128 88 138 88 138 94 V128 C138 152 124 164 106 164 C90 164 81 152 81 136 V112 C81 106 92 106 92 112"
                fill="#F5D9BF"
                stroke="#4D6D5E"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M152 84 Q166 96 158 114" fill="none" stroke="#C07A58" strokeWidth="3" strokeLinecap="round" />
              <path d="M162 74 Q180 92 170 116" fill="none" stroke="#C07A58" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
            </g>
          </svg>
        )}
        {nudgeId === 'apple' && (
          <svg viewBox="0 0 240 240" className="w-56 h-56 sm:w-64 sm:h-64 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nudgeAppleGlow" cx="50%" cy="54%" r="50%">
                <stop offset="0%" stopColor="#D66B58" stopOpacity={isDark ? '0.46' : '0.32'} />
                <stop offset="65%" stopColor="#E6B96E" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#D66B58" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="nudgeAppleSkin" cx="38%" cy="34%" r="68%">
                <stop offset="0%" stopColor="#E87D6B" />
                <stop offset="55%" stopColor="#C95443" />
                <stop offset="100%" stopColor="#94372B" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="126" r="90" fill="url(#nudgeAppleGlow)" />
            <g className="animate-nudge-heart">
              {/* Stem & Christmas pine/sage leaf */}
              <path d="M120 79 C120 63 127 52 136 47" fill="none" stroke="#6E4E35" strokeWidth="5" strokeLinecap="round" />
              <path
                d="M123 68 C142 52 164 59 161 74 C144 82 129 77 123 68 Z"
                fill="#5D846D"
                stroke="#385644"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              {/* Glossy Peace Apple body */}
              <path
                d="M120 84 C101 73 68 85 68 122 C68 158 91 184 111 181 C116 180 118 178 120 178 C122 178 124 180 129 181 C149 184 172 158 172 122 C172 85 139 73 120 84 Z"
                fill="url(#nudgeAppleSkin)"
                stroke="#6F2B22"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {/* Warm specular highlight */}
              <path
                d="M90 107 C85 117 85 129 90 138"
                fill="none"
                stroke="#FCE5DD"
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.82"
              />
              {/* Delicate golden gift ribbon bow at stem base */}
              <path
                d="M118 82 C108 75 99 81 106 89 L118 84 L130 89 C137 81 128 75 118 82 Z"
                fill="#E8C270"
                stroke="#9C7730"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </g>
            {[
              { x: 56, y: 80, r: 4, dx: '-22px', dy: '-30px', delay: '0s' },
              { x: 184, y: 86, r: 3.5, dx: '22px', dy: '-26px', delay: '0.12s' },
              { x: 64, y: 162, r: 3, dx: '-18px', dy: '14px', delay: '0.2s' },
              { x: 180, y: 158, r: 3.8, dx: '20px', dy: '16px', delay: '0.1s' },
            ].map((s, idx) => (
              <circle
                key={idx}
                cx={s.x}
                cy={s.y}
                r={s.r}
                fill="#EBC978"
                className="animate-nudge-spark"
                style={{ '--dx': s.dx, '--dy': s.dy, animationDelay: s.delay } as CSSProperties}
              />
            ))}
          </svg>
        )}

      </div>
    </div>
  );
}
