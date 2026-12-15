import type { AvatarId } from '@shared/protocol';

interface AvatarIconProps {
  avatar: AvatarId;
  size?: number;
  className?: string;
}

/**
 * Hand-drawn warm editorial SVG avatars (cat, rabbit, bear, cloud, star, teacup).
 */
export function AvatarIcon({ avatar, size = 36, className = '' }: AvatarIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {avatar === 'cat' && (
        <>
          <circle cx="24" cy="24" r="22" fill="#F2E4D4" />
          <path
            d="M14 19L16.5 11.5L21.5 16.5H26.5L31.5 11.5L34 19C35.8 21 36.5 23.8 36 26.8C35.2 31.8 30.2 35.2 24 35.2C17.8 35.2 12.8 31.8 12 26.8C11.5 23.8 12.2 21 14 19Z"
            fill="#E3B387"
            stroke="#5D4636"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="19.5" cy="24.5" r="1.5" fill="#433226" />
          <circle cx="28.5" cy="24.5" r="1.5" fill="#433226" />
          <path d="M22.5 27.5C23.3 28.4 24.7 28.4 25.5 27.5" stroke="#5D4636" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M13 26.5H16.5M31.5 26.5H35" stroke="#7A5E4B" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
        </>
      )}

      {avatar === 'rabbit' && (
        <>
          <circle cx="24" cy="24" r="22" fill="#ECEAE2" />
          <ellipse cx="19" cy="14" rx="3" ry="7.5" fill="#FCF9F4" stroke="#5B5850" strokeWidth="1.7" />
          <ellipse cx="29" cy="14" rx="3" ry="7.5" fill="#FCF9F4" stroke="#5B5850" strokeWidth="1.7" />
          <ellipse cx="19" cy="14.5" rx="1.2" ry="4.5" fill="#DFB2A1" />
          <ellipse cx="29" cy="14.5" rx="1.2" ry="4.5" fill="#DFB2A1" />
          <circle cx="24" cy="27.5" r="10.5" fill="#FCF9F4" stroke="#5B5850" strokeWidth="1.8" />
          <circle cx="20" cy="26.5" r="1.4" fill="#3B3A36" />
          <circle cx="28" cy="26.5" r="1.4" fill="#3B3A36" />
          <circle cx="24" cy="29" r="1.2" fill="#C07A58" />
        </>
      )}

      {avatar === 'bear' && (
        <>
          <circle cx="24" cy="24" r="22" fill="#E9DFD3" />
          <circle cx="15" cy="16.5" r="4.5" fill="#B68B66" stroke="#4F3B2B" strokeWidth="1.7" />
          <circle cx="33" cy="16.5" r="4.5" fill="#B68B66" stroke="#4F3B2B" strokeWidth="1.7" />
          <circle cx="24" cy="26" r="11" fill="#C49A75" stroke="#4F3B2B" strokeWidth="1.8" />
          <ellipse cx="24" cy="29" rx="4.5" ry="3.4" fill="#EBD8C3" />
          <circle cx="19.8" cy="24" r="1.4" fill="#3B2B1E" />
          <circle cx="28.2" cy="24" r="1.4" fill="#3B2B1E" />
          <ellipse cx="24" cy="27.8" rx="1.7" ry="1.2" fill="#4F3B2B" />
        </>
      )}

      {avatar === 'cloud' && (
        <>
          <circle cx="24" cy="24" r="22" fill="#DFE7E2" />
          <path
            d="M15.5 32H32.5C35.8 32 38 29.6 38 26.6C38 23.9 36 21.8 33.4 21.4C32.5 17.5 28.8 14.8 24.5 14.8C20.6 14.8 17.3 17.1 16.1 20.5C12.8 20.8 10.2 23.4 10.2 26.6C10.2 29.7 12.6 32 15.5 32Z"
            fill="#FCF9F4"
            stroke="#4D6D5E"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="20.5" cy="25.5" r="1.3" fill="#4D6D5E" />
          <circle cx="27.5" cy="25.5" r="1.3" fill="#4D6D5E" />
          <path d="M22.5 27.8C23.4 28.6 24.6 28.6 25.5 27.8" stroke="#4D6D5E" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}

      {avatar === 'star' && (
        <>
          <circle cx="24" cy="24" r="22" fill="#EFE6D3" />
          <path
            d="M24 10.5L27.9 18.4L36.5 19.6L30.2 25.6L31.7 34.2L24 30.1L16.3 34.2L17.8 25.6L11.5 19.6L20.1 18.4L24 10.5Z"
            fill="#E7BE7A"
            stroke="#7B5E31"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="21.5" cy="23.5" r="1.3" fill="#5A4322" />
          <circle cx="26.5" cy="23.5" r="1.3" fill="#5A4322" />
        </>
      )}

      {avatar === 'teacup' && (
        <>
          <circle cx="24" cy="24" r="22" fill="#E3EAE4" />
          <path d="M19 13.5C19 11.8 20.5 11.5 20.5 9.8" stroke="#6E8678" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M25 14C25 12.2 26.5 11.8 26.5 10" stroke="#6E8678" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M13.5 19.5H31.5V26.5C31.5 31.2 27.7 35 22.5 35C17.3 35 13.5 31.2 13.5 26.5V19.5Z"
            fill="#FCF9F4"
            stroke="#4D6D5E"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M31.5 22H34.2C35.8 22 37 23.2 37 24.8C37 26.4 35.8 27.6 34.2 27.6H31.5" stroke="#4D6D5E" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 22.5H29" stroke="#C07A58" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
        </>
      )}
    </svg>
  );
}
