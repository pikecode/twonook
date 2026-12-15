/**
 * Lightweight client + server content hygiene for public Hallway teaser cards.
 * Keeps the public "Lit Windows" corridor calm, poetic, and free of ad/contact spam.
 */

const SPAM_PATTERNS: RegExp[] = [
  /https?:\/\//i,
  /www\.[a-z0-9-]+\.[a-z]{2,}/i,
  /t\.me\//i,
  /(?:加\s*[v微威wx]|微信号|微信\s*[:：]|[vV]\s*[:：]\s*[a-zA-Z0-9_-]{4,}|qq\s*[:：]?\s*\d{6,})/i,
  /(?:1[3-9]\d{9})/,
  /(?:代刷|兼职日结|刷单|博彩|约炮|色情|裸聊|外围)/i,
];

export function checkHallwayTextSafety(text: string): { ok: true } | { ok: false; reasonZh: string; reasonEn: string } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true };
  for (const pattern of SPAM_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        ok: false,
        reasonZh: '公开走廊不支持留网址、微信号、手机号或广告内容，请用温柔的日常一句话吧',
        reasonEn: 'Public windows cannot include links, contact handles, or promotional text',
      };
    }
  }
  return { ok: true };
}
