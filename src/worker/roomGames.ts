import type { DoodleStroke } from '../shared/protocol';

export const GOMOKU_SIZE = 11;

export const GOMOKU_PRIZES: { medalEmoji: string; prizeZh: string; prizeEn: string }[] = [
  { medalEmoji: '🏅', prizeZh: '金色暖阳奖牌 · 窗台棋艺冠军', prizeEn: 'Golden Sun Medal · Cozy Champion' },
  { medalEmoji: '🏆', prizeZh: '暖木棋圣奖杯 · 绝妙五子连珠', prizeEn: 'Warm Wood Cup · Brilliant Five' },
  { medalEmoji: '🎁', prizeZh: '热奶茶兑换券 · 赢家专属小奖励', prizeEn: 'Warm Boba Voucher · Winner Treat' },
  { medalEmoji: '🎖️', prizeZh: '小猫认证勋章 · 温柔落子高手', prizeEn: 'Sill Cat Ribbon · Master Strategist' },
  { medalEmoji: '🌟', prizeZh: '星光连珠奖章 · 一气呵成', prizeEn: 'Starlight Five Medal · Clean Sweep' },
  { medalEmoji: '👑', prizeZh: '角落小皇冠 · 本局实至名归', prizeEn: 'Nook Crown · Well-Earned Win' },
];

export function detectGomokuWin(board: number[], lastIdx: number, stone: 1 | 2): number[] {
  if (!Number.isInteger(lastIdx) || lastIdx < 0 || lastIdx >= GOMOKU_SIZE * GOMOKU_SIZE) {
    return [];
  }
  const r0 = Math.floor(lastIdx / GOMOKU_SIZE);
  const c0 = lastIdx % GOMOKU_SIZE;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    const line: number[] = [lastIdx];
    for (const sign of [-1, 1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (r >= 0 && r < GOMOKU_SIZE && c >= 0 && c < GOMOKU_SIZE) {
        const idx = r * GOMOKU_SIZE + c;
        if (board[idx] !== stone) break;
        line.push(idx);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= 5) return line.sort((a, b) => a - b);
  }
  return [];
}

const MAX_WALL_STROKES = 160;
const MAX_POINTS_PER_STROKE = 400;
const MAX_TOTAL_WALL_POINTS = 8000;

/**
 * Keeps saved Polaroid / Wall Note stroke payloads bounded so no single note
 * can bloat a room's SQLite row, while preserving natural drawings intact.
 */
export function clampWallNoteStrokes(strokes: DoodleStroke[]): DoodleStroke[] {
  const recent = strokes.slice(-MAX_WALL_STROKES);
  const out: DoodleStroke[] = [];
  let remainingPoints = MAX_TOTAL_WALL_POINTS;

  for (let i = recent.length - 1; i >= 0 && remainingPoints > 0; i--) {
    const stroke = recent[i];
    if (!stroke || !Array.isArray(stroke.points) || stroke.points.length === 0) continue;
    const cap = Math.min(MAX_POINTS_PER_STROKE, remainingPoints);
    const pts = stroke.points.length > cap ? downsamplePoints(stroke.points, cap) : stroke.points;
    remainingPoints -= pts.length;
    out.push(pts === stroke.points ? stroke : { ...stroke, points: pts });
  }

  return out.reverse();
}

function downsamplePoints<T>(points: T[], maxLen: number): T[] {
  if (points.length <= maxLen) return points;
  if (maxLen <= 1) return [points[0]];
  const result: T[] = [];
  const step = (points.length - 1) / (maxLen - 1);
  for (let i = 0; i < maxLen; i++) {
    result.push(points[Math.round(i * step)]);
  }
  return result;
}
