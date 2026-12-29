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
