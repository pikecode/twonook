import type { VaultRoomEntry } from './protocol';

export const PERSONAL_ROOM_LIMIT = 100;
export const SEAT_BATCH = 16;
export const isSession = (value?: string | null): value is `K.${string}` =>
  !!value && /^K\.[0-9a-f]{16}\.[0-9a-f]{64}$/.test(value);

export function normalizeRecovery(value: string) {
  const raw = value.replace(/[-\s]/g, '').toLowerCase();
  return /^[a-f0-9]{48}$/.test(raw) ? raw : '';
}

export function personalName(value: string) {
  const name = typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  return /^[\p{L}\p{N}_-]{2,24}$/u.test(name) ? name : '';
}

export function normalizeEmail(value: string) {
  if (typeof value !== 'string') return '';
  const clean = value.normalize('NFKC').trim().toLowerCase();
  if (clean.length < 5 || clean.length > 120) return '';
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(clean) ? clean : '';
}

export function maskEmail(email: string) {
  const clean = normalizeEmail(email);
  if (!clean) return '';
  const [local, domain] = clean.split('@');
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export function validPassword(name: string, password: string) {
  if (typeof password !== 'string' || password.length > 256) return false;
  const chars = Array.from(password);
  const simple = password.normalize('NFKC').trim().toLowerCase();
  return (
    chars.length >= 8 &&
    chars.length <= 128 &&
    /[^\s0-9]/u.test(simple) &&
    new Set(simple).size >= 4 &&
    simple !== name.toLowerCase() &&
    ![
      'password',
      'password1',
      'password123',
      'password1234',
      'password12345',
      'qwerty123',
      'qwerty123456',
      '123456ab',
      '123456abcdef',
      'abc12345',
      'abcd1234',
    ].includes(simple)
  );
}

const COZY_WORDS_ZH_1 = [
  '橘猫', '小兔', '云朵', '微风', '星光', '暖灯', '松鼠', '彩虹',
  '海浪', '细雨', '月牙', '清晨', '晚霞', '风铃', '树叶', '纸船',
  '雪人', '银杏', '萤火', '向日', '奶糖', '蓝鲸', '小鹿', '蒲公',
];
const COZY_WORDS_ZH_2 = [
  '热茶', '蜂蜜', '草莓', '桃子', '奶油', '吐司', '奶茶', '可可',
  '布丁', '苹果', '柠檬', '曲奇', '年糕', '团子', '葡萄', '西瓜',
  '橘子', '糖果', '豆浆', '抹茶', '汤圆', '蛋糕', '芒果', '椰子',
];
const COZY_WORDS_ZH_3 = [
  '星星', '窗台', '森林', '花园', '小岛', '书屋', '山谷', '口袋',
  '气球', '秋千', '画本', '音乐', '毛毯', '秘密', '雨伞', '日落',
  '脚印', '灯塔', '列车', '月亮', '湖畔', '风筝', '贝壳', '梦想',
];

const COZY_WORDS_EN_1 = [
  'sunny', 'misty', 'cozy', 'warm', 'quiet', 'soft', 'gentle', 'golden',
  'starry', 'breezy', 'rainy', 'snowy', 'amber', 'sage', 'honey', 'velvet',
];
const COZY_WORDS_EN_2 = [
  'cat', 'bunny', 'panda', 'cloud', 'leaf', 'peach', 'berry', 'cocoa',
  'tea', 'toast', 'mochi', 'mango', 'maple', 'river', 'shell', 'whale',
];
const COZY_WORDS_EN_3 = [
  'star', 'window', 'garden', 'island', 'boat', 'kite', 'moon', 'lamp',
  'forest', 'valley', 'blanket', 'dream', 'chime', 'sunset', 'book', 'swing',
];

function pickRandom<T>(list: readonly T[]): T {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return list[arr[0] % list.length];
  }
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * Generates a memorable, kid-friendly 3-word cozy passphrase (e.g. `橘猫-热茶-星星` or `sunny-cat-star`),
 * guaranteed to satisfy `validPassword` while remaining easy for children and adults to remember.
 */
export function generateCozyPassphrase(lang: 'zh' | 'en' = 'zh'): string {
  if (lang === 'en') {
    return `${pickRandom(COZY_WORDS_EN_1)}-${pickRandom(COZY_WORDS_EN_2)}-${pickRandom(COZY_WORDS_EN_3)}`;
  }
  return `${pickRandom(COZY_WORDS_ZH_1)}-${pickRandom(COZY_WORDS_ZH_2)}-${pickRandom(COZY_WORDS_ZH_3)}`;
}

export type DeviceSummary = {
  id: string;
  label: string;
  lastSeen: number;
  current: boolean;
  revoked: boolean;
};
export interface KeyResult {
  ok: boolean;
  error?: string;
  name?: string;
  emailMasked?: string;
  emailEnabled?: boolean;
  expiresInSec?: number;
  devCode?: string;
  hasRecovery?: boolean;
  recovery?: string;
  session?: string;
  ticket?: string;
  replaceDevice?: { id: string; label: string; lastSeen: number };
  count?: number;
  ids?: string[];
  removed?: string[];
  devices?: DeviceSummary[];
  passkeys?: { id: string; createdAt: number }[];
  rooms?: VaultRoomEntry[];
  failed?: string[];
  conflicts?: string[];
  pending?: number;
}

// A missing index is an incomplete response, never proof that a nook is absent.
export function personalSeatStatus(data: KeyResult, roomId: string): import('./protocol').VaultSeatStatus {
  if (data.conflicts?.includes(roomId)) return 'conflict';
  if (data.failed?.includes(roomId)) return 'unchecked';
  if (!Array.isArray(data.ids)) return 'unchecked';
  if (!data.ids.includes(roomId)) return 'missing';
  return data.rooms?.some((r) => r.roomId === roomId && r.seatToken) ? 'verified' : 'unchecked';
}
