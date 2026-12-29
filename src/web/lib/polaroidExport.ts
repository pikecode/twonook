import { REACTIONS } from '@shared/i18n';
import type {
  AvatarId,
  DoodleStroke,
  DoodleTemplateId,
  Lang,
  PromptPackId,
  ReactionId,
  RelationshipVibe,
} from '@shared/protocol';
const PROMPT_PACK_LABELS: Record<Exclude<PromptPackId, 'custom'>, { zh: string; en: string }> = {
  newyear: { zh: '新年小纸条', en: 'New Year notes' },
  christmas: { zh: '🎄 圣诞限定', en: '🎄 Christmas' },
  quickpick: { zh: '默契二选一', en: 'Quick Pick' },
  couple: { zh: '情侣心动', en: 'Couple' },
  besties: { zh: '闺蜜死党', en: 'Besties' },
  icebreaker: { zh: '轻熟破冰', en: 'Icebreaker' },
  family: { zh: '🏡 亲子心里话', en: '🏡 Parent & Kid' },
  daily: { zh: '日常搭子', en: 'Daily & Play' },
  latenight: { zh: '深夜深聊', en: 'Late Night' },
};

/**
 * Pure client-side Canvas 2D exporters (1080 × 1440, 3:4 Polaroid PNG).
 * - Exact 4:3 aspect preservation for doodle postcards (852 × 639, zero vertical stretching)
 * - Word-aware English + character-aware CJK line wrapping with clean ellipsis truncation
 * - Dynamic line budgeting so long answers never overflow card borders
 * - Uses bundled Fraunces Variable & Plus Jakarta Sans Variable fonts + vector hand-drawn avatars
 */

const WIDTH = 1080;
const HEIGHT = 1440;

const SERIF_FONT = '"Fraunces Variable", Georgia, "Songti SC", "Noto Serif SC", serif';
const SANS_FONT = '"Plus Jakarta Sans Variable", "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif';

export interface ExportedPolaroid {
  privateSaveOnly?: true;
  dataUrl: string;
  filename: string;
  title: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Word-aware for Latin/space text, character-aware for CJK, with ellipsis when truncated */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 8): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');
  let truncated = false;

  const pushLine = (line: string): boolean => {
    lines.push(line.trimEnd());
    return lines.length >= maxLines;
  };

  outer: for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const para = paragraphs[pIdx];
    if (!para) {
      if (pushLine('')) {
        if (pIdx < paragraphs.length - 1) truncated = true;
        break;
      }
      continue;
    }

    // Tokenize into Latin words (with trailing space) or individual CJK/punctuation characters
    const tokens = para.match(/[A-Za-z0-9']+[\s]*|\s+|./gu) ?? [];
    let current = '';

    for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
      const token = tokens[tIdx];
      const test = current + token;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
        continue;
      }

      if (current.trim().length > 0) {
        if (pushLine(current)) {
          truncated = true;
          break outer;
        }
        current = token.trimStart();
      } else {
        // Single long word wider than maxWidth: break cleanly by char
        let chunk = '';
        for (const ch of Array.from(token)) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk.length > 0) {
            if (pushLine(chunk)) {
              truncated = true;
              break outer;
            }
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
    }

    if (current.trim().length > 0) {
      if (pushLine(current)) {
        if (pIdx < paragraphs.length - 1) truncated = true;
        break;
      }
    }
  }

  if (truncated && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }

  return lines;
}

function drawPaperBackdrop(ctx: CanvasRenderingContext2D): void {
  const grad = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  grad.addColorStop(0, '#F6F1E8');
  grad.addColorStop(1, '#ECE3D4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow1 = ctx.createRadialGradient(180, 180, 20, 180, 180, 440);
  glow1.addColorStop(0, 'rgba(157, 85, 54, 0.09)');
  glow1.addColorStop(1, 'rgba(157, 85, 54, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow2 = ctx.createRadialGradient(900, 1220, 20, 900, 1220, 480);
  glow2.addColorStop(0, 'rgba(61, 91, 77, 0.10)');
  glow2.addColorStop(1, 'rgba(61, 91, 77, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.save();
  ctx.shadowColor = 'rgba(31, 34, 32, 0.11)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, 64, 64, WIDTH - 128, HEIGHT - 128, 36);
  ctx.fillStyle = '#FDFBF7';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, 64, 64, WIDTH - 128, HEIGHT - 128, 36);
  ctx.strokeStyle = 'rgba(61, 91, 77, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Editorial corner registration marks
  ctx.strokeStyle = 'rgba(157, 85, 54, 0.24)';
  ctx.lineWidth = 2;
  const inset = 94;
  const len = 24;
  const corners: [number, number, number, number][] = [
    [inset, inset, 1, 1],
    [WIDTH - inset, inset, -1, 1],
    [inset, HEIGHT - inset, 1, -1],
    [WIDTH - inset, HEIGHT - inset, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + dx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * len);
    ctx.stroke();
  }
}

function drawMiniWindowsillArt(ctx: CanvasRenderingContext2D, cx: number, y: number): void {
  ctx.save();
  ctx.translate(cx, y);

  ctx.beginPath();
  ctx.arc(0, 0, 34, Math.PI, 0, false);
  ctx.lineTo(34, 28);
  ctx.lineTo(-34, 28);
  ctx.closePath();
  ctx.fillStyle = '#E5ECE7';
  ctx.fill();
  ctx.strokeStyle = '#3D5B4D';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(0, 28);
  ctx.moveTo(-34, 0);
  ctx.lineTo(34, 0);
  ctx.strokeStyle = 'rgba(61, 91, 77, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(15, -14, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#E5B57D';
  ctx.fill();

  drawRoundedRect(ctx, -46, 26, 92, 10, 5);
  ctx.fillStyle = '#9D5536';
  ctx.fill();

  ctx.restore();
}

/** Crisp vector mini-avatar matching the 6 hand-drawn TwoNook avatars */
function drawAvatarBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  avatar: AvatarId,
  accent: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const r = 24;

  // Soft tinted medallion
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle =
    avatar === 'cat'
      ? '#F2E4D4'
      : avatar === 'rabbit'
      ? '#ECEAE2'
      : avatar === 'bear'
      ? '#E9DFD3'
      : avatar === 'cloud'
      ? '#DFE7E2'
      : avatar === 'star'
      ? '#EFE6D3'
      : '#E3EAE4';
  ctx.fill();
  ctx.strokeStyle = `${accent}55`;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (avatar === 'cat') {
    ctx.fillStyle = '#E3B387';
    ctx.strokeStyle = '#5D4636';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-9, -13);
    ctx.lineTo(-3, -8);
    ctx.lineTo(3, -8);
    ctx.lineTo(9, -13);
    ctx.lineTo(11, -5);
    ctx.arc(0, 2, 11, -0.4, Math.PI + 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#433226';
    ctx.beginPath();
    ctx.arc(-4.5, 1, 1.8, 0, Math.PI * 2);
    ctx.arc(4.5, 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (avatar === 'rabbit') {
    ctx.fillStyle = '#FCF9F4';
    ctx.strokeStyle = '#5B5850';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-5, -10, 3.2, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(5, -10, 3.2, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3B3A36';
    ctx.beginPath();
    ctx.arc(-3.8, 3, 1.6, 0, Math.PI * 2);
    ctx.arc(3.8, 3, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (avatar === 'bear') {
    ctx.fillStyle = '#C49A75';
    ctx.strokeStyle = '#4F3B2B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-9, -7, 4.5, 0, Math.PI * 2);
    ctx.arc(9, -7, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 2, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3B2B1E';
    ctx.beginPath();
    ctx.arc(-4, 0, 1.6, 0, Math.PI * 2);
    ctx.arc(4, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (avatar === 'cloud') {
    ctx.fillStyle = '#FCF9F4';
    ctx.strokeStyle = '#3D5B4D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-5, 3, 7, 0, Math.PI * 2);
    ctx.arc(5, 3, 7, 0, Math.PI * 2);
    ctx.arc(0, -3, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (avatar === 'star') {
    ctx.fillStyle = '#E7BE7A';
    ctx.strokeStyle = '#7B5E31';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? 12 : 5.5;
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(angle) * rad;
      const y = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // teacup
    ctx.fillStyle = '#FCF9F4';
    ctx.strokeStyle = '#3D5B4D';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -10, -4, 18, 14, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, 3, 4, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawFooter(ctx: CanvasRenderingContext2D, dateStr: string, lang: Lang): void {
  const y = HEIGHT - 126;
  ctx.strokeStyle = 'rgba(31, 34, 32, 0.09)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(124, y - 42);
  ctx.lineTo(WIDTH - 124, y - 42);
  ctx.stroke();

  ctx.fillStyle = '#3D5B4D';
  ctx.font = `600 28px ${SERIF_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('TwoNook', 124, y + 6);

  ctx.fillStyle = '#6A655C';
  ctx.font = `400 22px ${SANS_FONT}`;
  ctx.fillText(
    lang === 'zh' ? '两个人的安静角落 · twonook.com' : 'A quiet nook for two · twonook.com',
    264,
    y + 6
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6A655C';
  ctx.font = `500 22px ${SANS_FONT}`;
  ctx.fillText(dateStr, WIDTH - 124, y + 6);
  ctx.textAlign = 'left';
}

export interface PromptPolaroidInput {
  lang: Lang;
  packId: PromptPackId;
  question: string;
  entries: {
    nickname: string;
    avatar: AvatarId;
    answer: string;
    reaction?: ReactionId;
  }[];
  revealedAt: number;
}

export function generatePromptPolaroid(input: PromptPolaroidInput): ExportedPolaroid | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  drawPaperBackdrop(ctx);
  drawMiniWindowsillArt(ctx, WIDTH / 2, 162);

  const pack = input.packId === 'custom' ? null : PROMPT_PACK_LABELS[input.packId];
  const packLabel =
    input.packId === 'custom'
      ? input.lang === 'zh'
        ? '自定义提问'
        : 'Custom'
      : pack
      ? input.lang === 'zh'
        ? pack.zh
        : pack.en
      : 'TwoNook';
  const badgeColor = input.packId === 'besties' ? '#3D5B4D' : '#9D5536';

  ctx.font = `600 24px ${SANS_FONT}`;
  const pillText =
    input.lang === 'zh'
      ? `盲盒默契翻牌 · ${packLabel}`
      : `BLIND PROMPT · ${packLabel.toUpperCase()}`;
  const pillW = ctx.measureText(pillText).width + 56;
  drawRoundedRect(ctx, (WIDTH - pillW) / 2, 226, pillW, 48, 24);
  ctx.fillStyle = `${badgeColor}1C`;
  ctx.fill();
  ctx.fillStyle = badgeColor;
  ctx.textAlign = 'center';
  ctx.fillText(pillText, WIDTH / 2, 259);

  // Question (word-aware wrap, up to 3 lines cleanly)
  ctx.fillStyle = '#1F2220';
  ctx.font = `600 40px ${SERIF_FONT}`;
  const qLines = wrapLines(ctx, input.question, WIDTH - 250, 3);
  let cursorY = 340;
  for (const line of qLines) {
    ctx.fillText(line, WIDTH / 2, cursorY);
    cursorY += 56;
  }

  ctx.textAlign = 'left';
  cursorY += 24;

  // Two Answer Cards — dynamically budgeted maxLines so text NEVER overflows card bottom!
  const cardX = 124;
  const cardW = WIDTH - 248;
  const cardGap = 28;
  const footerTop = HEIGHT - 196;
  const availableH = Math.max(480, footerTop - cursorY);
  const cardH = Math.min(344, Math.floor((availableH - cardGap) / 2));
  const lineH = 44;
  const textStartOffset = 122;
  const maxAnsLines = Math.max(2, Math.floor((cardH - textStartOffset - 26) / lineH));

  input.entries.slice(0, 2).forEach((entry, idx) => {
    const cy = cursorY + idx * (cardH + cardGap);
    const accent = idx === 0 ? '#3D5B4D' : '#9D5536';

    drawRoundedRect(ctx, cardX, cy, cardW, cardH, 28);
    ctx.fillStyle = idx === 0 ? '#F2F6F3' : '#FAF1EB';
    ctx.fill();
    ctx.strokeStyle = `${accent}33`;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawAvatarBadge(ctx, cardX + 54, cy + 54, entry.avatar, accent);

    ctx.fillStyle = accent;
    ctx.font = `600 28px ${SANS_FONT}`;
    ctx.fillText(entry.nickname, cardX + 94, cy + 63);

    if (entry.reaction) {
      const rMeta = REACTIONS.find((r) => r.id === entry.reaction);
      if (rMeta) {
        const badge = `${rMeta.emoji} ${input.lang === 'zh' ? rMeta.zh : rMeta.en}`;
        ctx.font = `500 22px ${SANS_FONT}`;
        const bw = ctx.measureText(badge).width + 32;
        drawRoundedRect(ctx, cardX + cardW - bw - 28, cy + 32, bw, 42, 21);
        ctx.fillStyle = '#FDFBF7';
        ctx.fill();
        ctx.fillStyle = '#4A4944';
        ctx.fillText(badge, cardX + cardW - bw - 12, cy + 61);
      }
    }

    ctx.fillStyle = '#1F2220';
    ctx.font = `400 30px ${SANS_FONT}`;
    const ansLines = wrapLines(ctx, entry.answer || '—', cardW - 88, maxAnsLines);
    let ay = cy + textStartOffset;
    for (const line of ansLines) {
      ctx.fillText(line, cardX + 44, ay);
      ay += lineH;
    }
  });

  const dateStr = new Date(input.revealedAt).toLocaleDateString(
    input.lang === 'zh' ? 'zh-CN' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  );
  drawFooter(ctx, dateStr, input.lang);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: `twonook-prompt-${Date.now()}.png`,
    title: input.lang === 'zh' ? '双人默契拍立得' : 'TwoNook Blind Prompt Polaroid',
  };
}

export interface DoodlePostcardInput {
  lang: Lang;
  strokes: DoodleStroke[];
  template?: DoodleTemplateId;
  caption: string;
  authors: string[];
  createdAt: number;
}

/**
 * Renders doodle strokes cleanly. When `useTransparentErase` is true (live transparent canvas),
 * eraser strokes use `destination-out` so the paper dot-grid underneath is never smudged!
 */
export function renderStrokesToCanvas(
  ctx: CanvasRenderingContext2D,
  strokes: DoodleStroke[],
  offsetX: number,
  offsetY: number,
  boxW: number,
  boxH: number,
  bgColor = '#FAF6EF',
  useTransparentErase = false
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(offsetX, offsetY, boxW, boxH);
  ctx.clip();

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (stroke.isEraser && useTransparentErase) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.isEraser ? bgColor : stroke.color;
    }
    ctx.lineWidth = Math.max(2, (stroke.width / 360) * boxW);

    const first = stroke.points[0];
    ctx.moveTo(offsetX + first.x * boxW, offsetY + first.y * boxH);

    if (stroke.points.length === 1) {
      ctx.lineTo(offsetX + first.x * boxW + 0.5, offsetY + first.y * boxH + 0.5);
    } else {
      for (let i = 1; i < stroke.points.length; i++) {
        const prev = stroke.points[i - 1];
        const curr = stroke.points[i];
        const midX = offsetX + ((prev.x + curr.x) / 2) * boxW;
        const midY = offsetY + ((prev.y + curr.y) / 2) * boxH;
        ctx.quadraticCurveTo(
          offsetX + prev.x * boxW,
          offsetY + prev.y * boxH,
          midX,
          midY
        );
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(offsetX + last.x * boxW, offsetY + last.y * boxH);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawDoodleTemplateOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  template?: DoodleTemplateId
): void {
  if (!template || template === 'blank') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(61, 91, 77, 0.32)';
  ctx.lineWidth = Math.max(2, w * 0.004);
  ctx.lineCap = 'round';
  if (template === 'tictactoe') {
    const padX = w * 0.14;
    const padY = h * 0.08;
    const gw = w - padX * 2;
    const gh = h - padY * 2;
    const size = Math.min(gw, gh);
    const ox = x + (w - size) / 2;
    const oy = y + (h - size) / 2;
    ctx.beginPath();
    ctx.moveTo(ox + size / 3, oy);
    ctx.lineTo(ox + size / 3, oy + size);
    ctx.moveTo(ox + (size * 2) / 3, oy);
    ctx.lineTo(ox + (size * 2) / 3, oy + size);
    ctx.moveTo(ox, oy + size / 3);
    ctx.lineTo(ox + size, oy + size / 3);
    ctx.moveTo(ox, oy + (size * 2) / 3);
    ctx.lineTo(ox + size, oy + (size * 2) / 3);
    ctx.stroke();
  } else if (template === 'comic4') {
    const m = w * 0.04;
    ctx.strokeRect(x + m, y + m, w - m * 2, h - m * 2);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + m);
    ctx.lineTo(x + w / 2, y + h - m);
    ctx.moveTo(x + m, y + h / 2);
    ctx.lineTo(x + w - m, y + h / 2);
    ctx.stroke();
  } else if (template === 'split') {
    ctx.setLineDash([Math.max(6, w * 0.015), Math.max(5, w * 0.012)]);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h * 0.06);
    ctx.lineTo(x + w / 2, y + h * 0.94);
    ctx.stroke();
  }
  ctx.restore();
}

export function generateDoodlePostcard(input: DoodlePostcardInput): ExportedPolaroid | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  drawPaperBackdrop(ctx);
  drawMiniWindowsillArt(ctx, WIDTH / 2, 160);

  ctx.fillStyle = '#3D5B4D';
  ctx.font = `600 24px ${SANS_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    input.lang === 'zh' ? '窗台双人涂鸦明信片' : 'SHARED WINDOWSILL POSTCARD',
    WIDTH / 2,
    244
  );
  ctx.textAlign = 'left';

  // Exact 4:3 Polaroid artwork frame (852 × 639) matching the live aspect-[4/3] canvas!
  const artX = 114;
  const artY = 280;
  const artW = WIDTH - 228; // 852
  const artH = Math.round((artW * 3) / 4); // 639 — zero vertical distortion!

  drawRoundedRect(ctx, artX, artY, artW, artH, 24);
  ctx.fillStyle = '#FAF6EF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(31, 34, 32, 0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle dot grid + optional synced template under strokes
  ctx.fillStyle = 'rgba(61, 91, 77, 0.14)';
  for (let gx = artX + 36; gx < artX + artW - 20; gx += 36) {
    for (let gy = artY + 36; gy < artY + artH - 20; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawDoodleTemplateOnCanvas(ctx, artX, artY, artW, artH, input.template);

  // Render strokes onto an offscreen transparent canvas so eraser strokes preserve the dot grid!
  const off = document.createElement('canvas');
  off.width = artW;
  off.height = artH;
  const offCtx = off.getContext('2d');
  if (offCtx) {
    renderStrokesToCanvas(offCtx, input.strokes, 0, 0, artW, artH, '#FAF6EF', true);
    ctx.save();
    drawRoundedRect(ctx, artX, artY, artW, artH, 24);
    ctx.clip();
    ctx.drawImage(off, artX, artY);
    ctx.restore();
  }

  // Editorial caption area with generous breathing room below 4:3 frame
  const captionY = artY + artH + 92;
  ctx.fillStyle = '#1F2220';
  ctx.font = `500 36px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  const captionText =
    input.caption.trim() ||
    (input.lang === 'zh' ? '一起在窗台画下此刻的小小留念。' : 'A quiet little sketch from our windowsill.');
  const lines = wrapLines(ctx, captionText, WIDTH - 240, 3);
  lines.forEach((line, idx) => {
    ctx.fillText(line, WIDTH / 2, captionY + idx * 54);
  });

  if (input.authors.length > 0) {
    ctx.fillStyle = '#6A655C';
    ctx.font = `500 24px ${SANS_FONT}`;
    ctx.fillText(`— ${input.authors.join(' & ')}`, WIDTH / 2, captionY + lines.length * 54 + 26);
  }
  ctx.textAlign = 'left';

  const dateStr = new Date(input.createdAt).toLocaleDateString(
    input.lang === 'zh' ? 'zh-CN' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  );
  drawFooter(ctx, dateStr, input.lang);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: `twonook-postcard-${Date.now()}.png`,
    title: input.lang === 'zh' ? '窗台双人涂鸦明信片' : 'TwoNook Doodle Postcard',
  };
}

export interface InviteCardInput {
  lang: Lang;
  nickname: string;
  avatar: AvatarId;
  roomId: string;
  url: string;
  message: string;
  hasPasscode: boolean;
  vibe?: RelationshipVibe;
  hasPendingQuiz?: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawInviteWindowHero(ctx: CanvasRenderingContext2D, cx: number, topY: number): void {
  const w = 520;
  const h = 270;
  const x0 = cx - w / 2;
  const y0 = topY;

  ctx.save();
  // Soft rounded frame backdrop
  drawRoundedRect(ctx, x0, y0, w, h, 36);
  ctx.fillStyle = '#EFE7D9';
  ctx.fill();

  // Arched window glass
  const ax = cx;
  const aw = 300;
  const ah = 186;
  const archTop = y0 + 28;
  const archBot = archTop + ah;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ax - aw / 2, archBot);
  ctx.lineTo(ax - aw / 2, archTop + 82);
  ctx.bezierCurveTo(ax - aw / 2, archTop + 14, ax - 70, archTop, ax, archTop);
  ctx.bezierCurveTo(ax + 70, archTop, ax + aw / 2, archTop + 14, ax + aw / 2, archTop + 82);
  ctx.lineTo(ax + aw / 2, archBot);
  ctx.closePath();

  const skyGrad = ctx.createLinearGradient(0, archTop, 0, archBot);
  skyGrad.addColorStop(0, '#C5D8D2');
  skyGrad.addColorStop(0.6, '#DFE8E1');
  skyGrad.addColorStop(1, '#F3EDE1');
  ctx.fillStyle = skyGrad;
  ctx.fill();
  ctx.clip();

  // Warm sun & distant hills
  ctx.fillStyle = '#F7DC9F';
  ctx.beginPath();
  ctx.arc(ax + 76, archTop + 62, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(130, 158, 146, 0.55)';
  ctx.beginPath();
  ctx.moveTo(ax - aw / 2, archBot - 22);
  ctx.quadraticCurveTo(ax - 40, archBot - 54, ax + 50, archBot - 30);
  ctx.quadraticCurveTo(ax + 110, archBot - 18, ax + aw / 2, archBot - 34);
  ctx.lineTo(ax + aw / 2, archBot);
  ctx.lineTo(ax - aw / 2, archBot);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Mullions & arch outline
  ctx.strokeStyle = '#C8BBA9';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(ax, archTop + 4);
  ctx.lineTo(ax, archBot);
  ctx.moveTo(ax - aw / 2 + 4, archTop + 104);
  ctx.lineTo(ax + aw / 2 - 4, archTop + 104);
  ctx.stroke();

  ctx.strokeStyle = '#8C7E6D';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(ax - aw / 2, archBot);
  ctx.lineTo(ax - aw / 2, archTop + 82);
  ctx.bezierCurveTo(ax - aw / 2, archTop + 14, ax - 70, archTop, ax, archTop);
  ctx.bezierCurveTo(ax + 70, archTop, ax + aw / 2, archTop + 14, ax + aw / 2, archTop + 82);
  ctx.lineTo(ax + aw / 2, archBot);
  ctx.stroke();

  // Wooden sill shelf
  drawRoundedRect(ctx, x0 + 52, archBot - 6, w - 104, 24, 12);
  ctx.fillStyle = '#BE8B68';
  ctx.fill();

  // Terracotta pot + green sprout on left
  ctx.fillStyle = '#C07A58';
  ctx.beginPath();
  ctx.moveTo(ax - 106, archBot - 34);
  ctx.lineTo(ax - 70, archBot - 34);
  ctx.lineTo(ax - 75, archBot - 6);
  ctx.lineTo(ax - 101, archBot - 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4D6D5E';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax - 88, archBot - 35);
  ctx.lineTo(ax - 88, archBot - 62);
  ctx.stroke();
  ctx.fillStyle = '#5B806E';
  ctx.beginPath();
  ctx.ellipse(ax - 98, archBot - 52, 11, 6, -0.5, 0, Math.PI * 2);
  ctx.ellipse(ax - 78, archBot - 56, 11, 6, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Cute napping cat silhouette on right
  ctx.fillStyle = '#DBA676';
  ctx.strokeStyle = '#6E4E34';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(ax + 54, archBot - 18, 30, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ax + 78, archBot - 22, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export async function generateInviteCard(input: InviteCardInput): Promise<ExportedPolaroid | null> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  drawPaperBackdrop(ctx);
  drawInviteWindowHero(ctx, WIDTH / 2, 116);

  // Inviter avatar + label pill
  const labelY = 456;
  const isIcebreaker = input.vibe === 'icebreaker';
  const inviterTitle = isIcebreaker
    ? input.hasPendingQuiz
      ? input.lang === 'zh'
        ? `${input.nickname} 已封存 5 道初见破冰题`
        : `${input.nickname} locked 5 icebreaker picks`
      : input.lang === 'zh'
      ? `${input.nickname} 邀你 30 秒破冰小测`
      : `${input.nickname} invited you to a 30s icebreaker`
    : input.hasPendingQuiz
    ? input.lang === 'zh'
      ? `${input.nickname} 已答好 5 道默契题等你揭晓`
      : `${input.nickname} locked 5 sync quiz picks`
    : input.lang === 'zh'
    ? `${input.nickname} 留了一扇安静窗台给你`
    : `${input.nickname} saved a quiet nook for you`;
  ctx.font = `600 28px ${SANS_FONT}`;
  const textW = ctx.measureText(inviterTitle).width;
  const pillW = Math.min(WIDTH - 190, textW + 104);
  const pillX = (WIDTH - pillW) / 2;
  drawRoundedRect(ctx, pillX, labelY - 34, pillW, 68, 34);
  ctx.fillStyle = isIcebreaker ? '#F6E8DF' : '#E6EEE9';
  ctx.fill();

  const pillAccent = isIcebreaker ? '#A15538' : '#3D5B4D';
  drawAvatarBadge(ctx, pillX + 42, labelY, input.avatar, pillAccent);
  ctx.fillStyle = pillAccent;
  ctx.textAlign = 'left';
  ctx.fillText(inviterTitle, pillX + 76, labelY + 10);

  // Warm invitation message in generous editorial serif
  ctx.fillStyle = '#1F2220';
  ctx.font = `600 40px ${SERIF_FONT}`;
  ctx.textAlign = 'center';
  const msgLines = wrapLines(ctx, `“${input.message.trim()}”`, WIDTH - 230, 3);
  const msgStartY = 592;
  msgLines.forEach((line, idx) => {
    ctx.fillText(line, WIDTH / 2, msgStartY + idx * 62);
  });

  // Crisp framed QR code box
  const qrSize = 276;
  const qrBoxY = 824;
  const qrBoxW = qrSize + 44;
  const qrBoxH = qrSize + 44;
  const qrBoxX = (WIDTH - qrBoxW) / 2;

  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(61, 91, 77, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  try {
    const QRCode = await import('qrcode');
    const qrDataUrl = await QRCode.toDataURL(input.url, {
      margin: 1,
      width: 360,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#2F483C',
        light: '#FFFFFF',
      },
    });
    const qrImg = await loadImage(qrDataUrl);
    ctx.drawImage(qrImg, qrBoxX + 22, qrBoxY + 22, qrSize, qrSize);
  } catch {
    // Fallback text if QR render ever fails
    ctx.fillStyle = '#3D5B4D';
    ctx.font = `600 24px ${SANS_FONT}`;
    ctx.fillText(input.url, WIDTH / 2, qrBoxY + qrBoxH / 2);
  }

  // Scan instructions + Room Code
  const hintY = qrBoxY + qrBoxH + 54;
  ctx.fillStyle = isIcebreaker ? '#A15538' : '#3D5B4D';
  ctx.font = `600 26px ${SANS_FONT}`;
  ctx.fillText(
    isIcebreaker
      ? input.lang === 'zh'
        ? `扫码 / 打开 twonook.com 输房号 #${input.roomId.toUpperCase()}`
        : `Scan QR or enter #${input.roomId.toUpperCase()} on twonook.com`
      : input.lang === 'zh'
      ? `扫码 / 打开 twonook.com 输房号 #${input.roomId.toUpperCase()}`
      : `Scan QR or enter #${input.roomId.toUpperCase()} on twonook.com`,
    WIDTH / 2,
    hintY
  );

  ctx.fillStyle = '#6A655C';
  ctx.font = `500 22px ${SANS_FONT}`;
  const subHint = input.hasPasscode
    ? input.lang === 'zh'
      ? `20 秒免下载免注册 · 设有 4 位角落口令`
      : `20s browser join · 4-digit passcode protected`
    : isIcebreaker
    ? input.lang === 'zh'
      ? `纯网页小游戏 · 免下载免注册 · 不留手机号 / 不索要授权`
      : `Browser mini-game · No app, signup or phone needed`
    : input.lang === 'zh'
    ? `免下载免注册 · 仅限两人私密空间`
    : `No app or signup · private space just for two`;
  ctx.fillText(subHint, WIDTH / 2, hintY + 42);
  ctx.textAlign = 'left';

  const dateStr = new Date().toLocaleDateString(
    input.lang === 'zh' ? 'zh-CN' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  );
  drawFooter(ctx, dateStr, input.lang);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: `twonook-invite-${input.roomId}.png`,
    title: isIcebreaker
      ? input.lang === 'zh'
        ? 'TwoNook 初见破冰二维码图'
        : 'TwoNook Icebreaker QR Card'
      : input.lang === 'zh'
      ? 'TwoNook 手绘邀请函'
      : 'TwoNook Invite Card',
  };
}

export interface VaultBackupCardInput {
  personal?: boolean;
  lang: Lang;
  code: string;
  alias?: string | null;
  url: string;
  count: number;
}

/**
 * Generates a private 1080×1440 QR backup card PNG for saving to the user's photo album.
 * Never prints the plaintext PIN — only the scannable restore QR, 8-char recovery code, and alias reminder.
 */
export async function generateVaultBackupCard(
  input: VaultBackupCardInput
): Promise<ExportedPolaroid | null> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  drawPaperBackdrop(ctx);
  drawInviteWindowHero(ctx, WIDTH / 2, 108);

  // Private badge pill
  const pillY = 444;
  const badgeText =
    input.lang === 'zh'
      ? '私人备份卡 · 请存手机相册，切勿发给他人'
      : 'Private Backup Card · Save to Album · Do Not Share';
  ctx.font = `600 25px ${SANS_FONT}`;
  const pillW = Math.min(WIDTH - 160, ctx.measureText(badgeText).width + 72);
  drawRoundedRect(ctx, (WIDTH - pillW) / 2, pillY - 30, pillW, 60, 30);
  ctx.fillStyle = '#F5E9E2';
  ctx.fill();
  ctx.fillStyle = '#9D5536';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, WIDTH / 2, pillY + 9);

  // Title + Alias reminder
  ctx.fillStyle = '#1F2220';
  ctx.font = `600 44px ${SERIF_FONT}`;
  ctx.fillText(
    input.personal ? (input.lang === 'zh' ? '我的 TwoNook 个人钥匙' : 'My TwoNook personal key')
      : input.lang === 'zh' ? '我的 TwoNook 云端角落簿' : 'My TwoNook Cloud Nook Book',
    WIDTH / 2,
    556
  );

  ctx.fillStyle = '#57534B';
  ctx.font = `500 26px ${SANS_FONT}`;
  const subLine = input.personal
    ? (input.lang === 'zh' ? '凭此卡可找回所有已关联的有效座位' : 'Recover all your linked seats with this card')
    : input.alias
    ? input.lang === 'zh'
      ? `专属名：${input.alias}（密码已隐藏） · 当前已备份 ${input.count} 个角落`
      : `Name: ${input.alias} (PIN hidden) · ${input.count} nooks backed up`
    : input.lang === 'zh'
    ? `当前已备份 ${input.count} 个 1 对 1 角落与座位身份`
    : `${input.count} private 1-on-1 nooks & seats backed up`;
  ctx.fillText(subLine, WIDTH / 2, 608);

  // Recovery code pill box
  const codeBoxW = input.personal ? 876 : 540;
  const codeBoxH = 112;
  const codeBoxX = (WIDTH - codeBoxW) / 2;
  const codeBoxY = 656;
  drawRoundedRect(ctx, codeBoxX, codeBoxY, codeBoxW, codeBoxH, 26);
  ctx.fillStyle = '#E6EEE9';
  ctx.fill();
  ctx.strokeStyle = 'rgba(61, 91, 77, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#3D5B4D';
  ctx.font = `600 21px ${SANS_FONT}`;
  ctx.fillText(
    input.personal ? (input.lang === 'zh' ? '备用恢复码 · 请勿分享' : 'PRIVATE RECOVERY CODE')
      : input.lang === 'zh' ? '8 位专属恢复码' : '8-CHARACTER RECOVERY CODE',
    WIDTH / 2,
    codeBoxY + 36
  );
  ctx.fillStyle = '#1F2220';
  ctx.font = `700 48px ui-monospace, SFMono-Regular, Menlo, monospace`;
  if (input.personal) {
    ctx.font = '700 34px ui-monospace, monospace';
    ctx.fillText(input.code.slice(0,29), WIDTH/2,codeBoxY+69);
    ctx.fillText(input.code.slice(30), WIDTH/2,codeBoxY+101);
  } else ctx.fillText(input.code, WIDTH / 2, codeBoxY + 90);

  // Scannable QR Box
  const qrSize = 276;
  const qrBoxW = qrSize + 44;
  const qrBoxH = qrSize + 44;
  const qrBoxX = (WIDTH - qrBoxW) / 2;
  const qrBoxY = 808;

  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxW, qrBoxH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(61, 91, 77, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  try {
    const QRCode = await import('qrcode');
    const qrDataUrl = await QRCode.toDataURL(input.url, {
      margin: 1,
      width: 360,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#2F483C',
        light: '#FFFFFF',
      },
    });
    const qrImg = await loadImage(qrDataUrl);
    ctx.drawImage(qrImg, qrBoxX + 22, qrBoxY + 22, qrSize, qrSize);
  } catch {
    ctx.fillStyle = '#3D5B4D';
    ctx.font = `600 22px ${SANS_FONT}`;
    ctx.fillText(input.url, WIDTH / 2, qrBoxY + qrBoxH / 2);
  }

  const hintY = qrBoxY + qrBoxH + 52;
  ctx.fillStyle = '#3D5B4D';
  ctx.font = `600 26px ${SANS_FONT}`;
  ctx.fillText(
    input.personal ? (input.lang === 'zh' ? '换设备后，扫码或在首页选择「找回角落」' : 'Scan this card or choose Recover on the homepage')
    : input.lang === 'zh'
      ? '换设备后，扫码预览角落簿，再确认合并'
      : 'Scan anytime after clearing cache or switching devices',
    WIDTH / 2,
    hintY
  );
  ctx.fillStyle = '#6A655C';
  ctx.font = `500 22px ${SANS_FONT}`;
  ctx.fillText(
    input.lang === 'zh'
      ? '仅限本人使用 · 部分座位可能需要重新验证'
      : 'Private to you · Some seats may require verification',
    WIDTH / 2,
    hintY + 42
  );
  ctx.textAlign = 'left';

  const dateStr = new Date().toLocaleDateString(
    input.lang === 'zh' ? 'zh-CN' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  );
  drawFooter(ctx, dateStr, input.lang);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: 'twonook-private-backup.png',
    privateSaveOnly: true,
    title: input.personal ? (input.lang==='zh'?'个人恢复卡 · 请勿转发':'Private recovery card')
      : input.lang === 'zh' ? 'TwoNook 云端备份卡（请勿转发）' : 'TwoNook Backup Card (Private)',
  };
}

export interface QuizReportPolaroidInput {
  lang: Lang;
  quizTitle: string;
  quizEmoji: string;
  matchBadge: string;
  verdictTitle: string;
  verdictSubtitle: string;
  memberA: { nickname: string; avatar: AvatarId };
  memberB: { nickname: string; avatar: AvatarId };
  items: Array<{
    question: string;
    pickA: string;
    pickB: string;
    matched: boolean;
  }>;
}

/**
 * Generates a 1080×1440 (3:4) shareable 5-Round Sync Quiz report Polaroid PNG.
 */
export function generateQuizReportPolaroid(input: QuizReportPolaroidInput): ExportedPolaroid | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  drawPaperBackdrop(ctx);

  // Header pill: Quiz Pack Title
  ctx.textAlign = 'center';
  ctx.font = `600 25px ${SANS_FONT}`;
  const headerText = `${input.quizEmoji} ${input.quizTitle}`;
  const pillW = Math.min(WIDTH - 160, ctx.measureText(headerText).width + 72);
  drawRoundedRect(ctx, (WIDTH - pillW) / 2, 108, pillW, 56, 28);
  ctx.fillStyle = '#E6EEE9';
  ctx.fill();
  ctx.fillStyle = '#3D5B4D';
  ctx.fillText(headerText, WIDTH / 2, 145);

  // Score + Verdict
  ctx.fillStyle = '#9D5536';
  ctx.font = `700 72px ${SERIF_FONT}`;
  ctx.fillText(input.matchBadge, WIDTH / 2, 250);

  ctx.fillStyle = '#1F2220';
  ctx.font = `600 42px ${SERIF_FONT}`;
  ctx.fillText(input.verdictTitle, WIDTH / 2, 312);

  ctx.fillStyle = '#57534B';
  ctx.font = `500 23px ${SANS_FONT}`;
  const subLines = wrapLines(ctx, input.verdictSubtitle, WIDTH - 200, 2);
  subLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, 356 + i * 32);
  });

  // Member Header Bar
  const barY = 418;
  drawRoundedRect(ctx, 100, barY, WIDTH - 200, 68, 34);
  ctx.fillStyle = '#F2EBE0';
  ctx.fill();

  drawAvatarBadge(ctx, 146, barY + 34, input.memberA.avatar, '#3D5B4D');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1F2220';
  ctx.font = `600 24px ${SANS_FONT}`;
  ctx.fillText(input.memberA.nickname.slice(0, 12), 184, barY + 42);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9D5536';
  ctx.font = `600 22px ${SANS_FONT}`;
  ctx.fillText('×', WIDTH / 2, barY + 42);

  drawAvatarBadge(ctx, WIDTH - 146, barY + 34, input.memberB.avatar, '#9D5536');
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1F2220';
  ctx.font = `600 24px ${SANS_FONT}`;
  ctx.fillText(input.memberB.nickname.slice(0, 12), WIDTH - 184, barY + 42);

  // 5 Comparison Rows
  let curY = 510;
  const rowH = 148;
  const rowGap = 16;

  input.items.slice(0, 5).forEach((item, idx) => {
    drawRoundedRect(ctx, 96, curY, WIDTH - 192, rowH, 24);
    ctx.fillStyle = item.matched ? '#EBF3EE' : '#FAF6EF';
    ctx.fill();
    ctx.strokeStyle = item.matched ? 'rgba(61, 91, 77, 0.35)' : 'rgba(58, 66, 60, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Question line
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1F2220';
    ctx.font = `600 23px ${SANS_FONT}`;
    const qPrefix = `${idx + 1}. ${item.question}`;
    const qLine = wrapLines(ctx, qPrefix, WIDTH - 350, 1)[0] ?? qPrefix;
    ctx.fillText(qLine, 124, curY + 42);

    // Match pill on right
    ctx.textAlign = 'right';
    ctx.fillStyle = item.matched ? '#3D5B4D' : '#8F642B';
    ctx.font = `600 20px ${SANS_FONT}`;
    ctx.fillText(
      item.matched
        ? input.lang === 'zh'
          ? '✨ 同频'
          : '✨ Match'
        : input.lang === 'zh'
        ? '各有想法'
        : 'Contrast',
      WIDTH - 124,
      curY + 42
    );

    // Two side-by-side pick chips
    const chipW = (WIDTH - 264) / 2;
    const chipY = curY + 62;

    drawRoundedRect(ctx, 122, chipY, chipW, 64, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3D5B4D';
    ctx.font = `600 18px ${SANS_FONT}`;
    ctx.fillText(input.memberA.nickname.slice(0, 8), 138, chipY + 25);
    ctx.fillStyle = '#1F2220';
    ctx.font = `500 20px ${SANS_FONT}`;
    const pA = wrapLines(ctx, item.pickA, chipW - 32, 1)[0] ?? item.pickA;
    ctx.fillText(pA, 138, chipY + 52);

    const rightX = 122 + chipW + 20;
    drawRoundedRect(ctx, rightX, chipY, chipW, 64, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.fillStyle = '#9D5536';
    ctx.font = `600 18px ${SANS_FONT}`;
    ctx.fillText(input.memberB.nickname.slice(0, 8), rightX + 16, chipY + 25);
    ctx.fillStyle = '#1F2220';
    ctx.font = `500 20px ${SANS_FONT}`;
    const pB = wrapLines(ctx, item.pickB, chipW - 32, 1)[0] ?? item.pickB;
    ctx.fillText(pB, rightX + 16, chipY + 52);

    curY += rowH + rowGap;
  });

  const dateStr = new Date().toLocaleDateString(
    input.lang === 'zh' ? 'zh-CN' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  );
  drawFooter(ctx, dateStr, input.lang);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: `twonook-sync-quiz-${Date.now().toString(36)}.png`,
    title: input.lang === 'zh' ? 'TwoNook 默契 5 连测战报' : 'TwoNook 5-Round Sync Report',
  };
}

export interface PictionaryReportInput {
  lang: Lang;
  word: string;
  drawerName: string;
  guesserName: string;
  strokes: DoodleStroke[];
  guesses: { authorName: string; text: string; correct: boolean }[];
  streakCount: number;
}

/**
 * Generates a hilarious 1080×1440 "Masterpiece Verdict / 灵魂画手鉴定书" Polaroid PNG
 * pairing the drawer's sketch with the guesser's funniest wrong guesses + stamp verdict!
 */
export function generatePictionaryReportPolaroid(
  input: PictionaryReportInput
): ExportedPolaroid | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  drawPaperBackdrop(ctx);

  const wrongGuesses = input.guesses.filter((g) => !g.correct).slice(-3);
  const totalTries = Math.max(1, input.guesses.length);

  // Determine witty verdict stamp based on attempt count
  const verdict =
    totalTries <= 1
      ? {
          stampZh: '一发入魂 · 心有灵犀',
          stampEn: '1-SHOT TELEPATHY',
          roastZh: '这画技都能一秒猜中，你们俩绝对共用一个大脑。',
          roastEn: 'Guessed on try #1 — you two clearly share one brain cell.',
          color: '#3D5B4D',
        }
      : totalTries <= 3
      ? {
          stampZh: '抽象派 · 达芬奇在世',
          stampEn: 'ABSTRACT MASTERPIECE',
          roastZh: '画风清奇但灵魂到位，好在对方懂你的脑回路。',
          roastEn: 'Wildly abstract lines, yet somehow your partner decoded it.',
          color: '#9D5536',
        }
      : {
          stampZh: '极限破译 · 全靠爱在猜',
          stampEn: 'PURE LOVE DECODED',
          roastZh: `歪楼了 ${wrongGuesses.length} 次居然还能圆回来，这份默契值得颁个奖。`,
          roastEn: `${wrongGuesses.length} chaotic detours later and STILL got it right.`,
          color: '#8F642B',
        };

  // Top Header + Stamp
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9D5536';
  ctx.font = `600 22px ${SANS_FONT}`;
  ctx.fillText(
    input.lang === 'zh' ? 'TWONOOK · 灵魂画手鉴定委员会' : 'TWONOOK · ART CRITIC BUREAU',
    102,
    136
  );

  ctx.fillStyle = '#1F2220';
  ctx.font = `700 48px ${SERIF_FONT}`;
  ctx.fillText(input.lang === 'zh' ? '灵魂画手鉴定书' : 'Masterpiece Verdict', 100, 198);

  // Tilted editorial stamp pill on top-right
  ctx.save();
  ctx.translate(WIDTH - 220, 168);
  ctx.rotate(0.08);
  drawRoundedRect(ctx, -148, -32, 296, 64, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = verdict.color;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = verdict.color;
  ctx.font = `700 22px ${SANS_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(input.lang === 'zh' ? verdict.stampZh : verdict.stampEn, 0, 8);
  ctx.restore();

  // Framed 4:3 Masterpiece Canvas
  const artW = 860;
  const artH = 600;
  const artX = (WIDTH - artW) / 2;
  const artY = 238;

  drawRoundedRect(ctx, artX - 16, artY - 16, artW + 32, artH + 32, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 66, 60, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle dot-grid paper backdrop inside frame
  ctx.save();
  drawRoundedRect(ctx, artX, artY, artW, artH, 20);
  ctx.clip();
  ctx.fillStyle = '#FAF6EF';
  ctx.fillRect(artX, artY, artW, artH);
  ctx.fillStyle = 'rgba(61, 91, 77, 0.14)';
  for (let gx = artX + 20; gx < artX + artW; gx += 28) {
    for (let gy = artY + 20; gy < artY + artH; gy += 28) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  renderStrokesToCanvas(ctx, input.strokes, artX, artY, artW, artH, '#FAF6EF', true);
  ctx.restore();

  // Artist signature tag bottom-right of canvas
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6A655C';
  ctx.font = `600 20px ${SANS_FONT}`;
  ctx.fillText(
    input.lang === 'zh' ? `画手：${input.drawerName}` : `Artist: ${input.drawerName}`,
    artX + artW - 18,
    artY + artH - 16
  );

  // Answer Banner + Streak
  const ansY = artY + artH + 74;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3D5B4D';
  ctx.font = `600 24px ${SANS_FONT}`;
  ctx.fillText(
    input.lang === 'zh' ? '本题真身' : 'SECRET WORD',
    110,
    ansY - 10
  );

  ctx.fillStyle = '#1F2220';
  ctx.font = `700 44px ${SERIF_FONT}`;
  ctx.fillText(`「${input.word}」`, 220, ansY - 4);

  if (input.streakCount > 0) {
    const streakLabel =
      input.lang === 'zh' ? `🔥 连胜 ${input.streakCount} 轮` : `🔥 Streak ${input.streakCount}`;
    ctx.font = `600 22px ${SANS_FONT}`;
    const sw = ctx.measureText(streakLabel).width + 36;
    drawRoundedRect(ctx, WIDTH - 110 - sw, ansY - 40, sw, 46, 23);
    ctx.fillStyle = '#E6EEE9';
    ctx.fill();
    ctx.fillStyle = '#3D5B4D';
    ctx.textAlign = 'center';
    ctx.fillText(streakLabel, WIDTH - 110 - sw / 2, ansY - 10);
  }

  // Chaotic Guess Transcript Card
  const boxY = ansY + 26;
  const boxH = 266;
  drawRoundedRect(ctx, 102, boxY, WIDTH - 204, boxH, 26);
  ctx.fillStyle = '#F7F2E9';
  ctx.fill();
  ctx.strokeStyle = 'rgba(58, 66, 60, 0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#6A655C';
  ctx.font = `600 21px ${SANS_FONT}`;
  ctx.fillText(
    input.lang === 'zh'
      ? `猜词实录（${input.guesserName} 共猜了 ${totalTries} 次）`
      : `Guess Log (${input.guesserName} · ${totalTries} tries)`,
    132,
    boxY + 42
  );

  // Render wrong guesses + winning guess pills
  let pillX = 132;
  let pillY = boxY + 68;
  const maxRight = WIDTH - 132;
  const itemsToShow = [
    ...wrongGuesses.map((g) => ({ text: `${g.text} ✕`, ok: false })),
    { text: `${input.word} ✓`, ok: true },
  ];

  ctx.font = `600 22px ${SANS_FONT}`;
  for (const item of itemsToShow) {
    const tw = ctx.measureText(item.text).width;
    const pw = Math.min(maxRight - 132, tw + 40);
    if (pillX + pw > maxRight) {
      pillX = 132;
      pillY += 56;
    }
    drawRoundedRect(ctx, pillX, pillY, pw, 44, 22);
    ctx.fillStyle = item.ok ? '#3D5B4D' : '#FFFFFF';
    ctx.fill();
    if (!item.ok) {
      ctx.strokeStyle = 'rgba(157, 85, 54, 0.35)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.fillStyle = item.ok ? '#FAF6EE' : '#9D5536';
    ctx.textAlign = 'left';
    ctx.fillText(item.text, pillX + 20, pillY + 30);
    pillX += pw + 14;
  }

  // Roast commentary line at bottom of box
  ctx.fillStyle = '#3A3E3B';
  ctx.font = `500 23px ${SERIF_FONT}`;
  const roastText = input.lang === 'zh' ? `评语：${verdict.roastZh}` : `Verdict: ${verdict.roastEn}`;
  const roastLines = wrapLines(ctx, roastText, WIDTH - 268, 2);
  roastLines.forEach((line, idx) => {
    ctx.fillText(line, 132, boxY + 200 + idx * 34);
  });

  const dateStr = new Date().toLocaleDateString(
    input.lang === 'zh' ? 'zh-CN' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  );
  drawFooter(ctx, dateStr, input.lang);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: `twonook-pictionary-verdict-${Date.now().toString(36)}.png`,
    title: input.lang === 'zh' ? 'TwoNook 灵魂画手鉴定书' : 'TwoNook Masterpiece Verdict',
  };
}

export interface GomokuTrophyPolaroidInput {
  lang: Lang;
  winnerName: string;
  medalEmoji: string;
  prizeTitle: string;
  winNumber: number;
  scoreText: string;
  board: number[];
  winningLine: number[];
  createdAt: number;
}

/**
 * Generates a 1080×1440 Gomoku Victory Medal Certificate Polaroid PNG
 * showing the awarded medal, mini 11×11 board with glowing winning 5-in-a-row, and score!
 */
export function generateGomokuTrophyPolaroid(
  input: GomokuTrophyPolaroidInput
): ExportedPolaroid | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  drawPaperBackdrop(ctx);

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9D5536';
  ctx.font = `600 24px ${SANS_FONT}`;
  ctx.fillText(
    input.lang === 'zh'
      ? `TWONOOK · 五子棋荣誉奖牌 · 第 ${input.winNumber} 局`
      : `TWONOOK · GOMOKU HONOR MEDAL · MATCH #${input.winNumber}`,
    WIDTH / 2,
    144
  );

  // Big Medal Badge Circle
  ctx.beginPath();
  ctx.arc(WIDTH / 2, 246, 68, 0, Math.PI * 2);
  ctx.fillStyle = '#F6E6C6';
  ctx.fill();
  ctx.strokeStyle = '#C9963B';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = '68px sans-serif';
  ctx.fillText(input.medalEmoji, WIDTH / 2, 270);

  ctx.fillStyle = '#1F2220';
  ctx.font = `700 42px ${SERIF_FONT}`;
  ctx.fillText(input.prizeTitle, WIDTH / 2, 372);

  ctx.fillStyle = '#3D5B4D';
  ctx.font = `600 28px ${SANS_FONT}`;
  ctx.fillText(
    input.lang === 'zh'
      ? `授予「${input.winnerName}」· 当前比分 ${input.scoreText}`
      : `Awarded to ${input.winnerName} · Score ${input.scoreText}`,
    WIDTH / 2,
    422
  );

  // Warm Wood 11×11 Board Snapshot
  const boardSize = 680;
  const bx = (WIDTH - boardSize) / 2;
  const by = 480;
  drawRoundedRect(ctx, bx, by, boardSize, boardSize, 32);
  ctx.fillStyle = '#E8D8BE';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 88, 52, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  const pad = 44;
  const step = (boardSize - pad * 2) / 10;
  ctx.strokeStyle = 'rgba(104, 78, 49, 0.48)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 11; i++) {
    const pos = pad + i * step;
    ctx.beginPath();
    ctx.moveTo(bx + pad, by + pos);
    ctx.lineTo(bx + boardSize - pad, by + pos);
    ctx.moveTo(bx + pos, by + pad);
    ctx.lineTo(bx + pos, by + boardSize - pad);
    ctx.stroke();
  }

  const winSet = new Set(input.winningLine);
  for (let idx = 0; idx < Math.min(121, input.board.length); idx++) {
    const cell = input.board[idx];
    if (cell === 0) continue;
    const r = Math.floor(idx / 11);
    const c = idx % 11;
    const cx = bx + pad + c * step;
    const cy = by + pad + r * step;
    const radius = step * 0.4;
    if (winSet.has(idx)) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
      ctx.fillStyle = '#E6B84C';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = cell === 1 ? '#2F4F3E' : '#B85C3B';
    ctx.fill();
  }

  const dateStr = new Date(input.createdAt).toLocaleDateString(
    input.lang === 'zh' ? 'zh-CN' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  );
  ctx.textAlign = 'left';
  drawFooter(ctx, dateStr, input.lang);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: `twonook-gomoku-medal-${Date.now().toString(36)}.png`,
    title: input.lang === 'zh' ? 'TwoNook 五子棋荣誉奖牌' : 'TwoNook Gomoku Honor Medal',
  };
}

export function generateMemoryCard(lang: Lang, events: {date: string; label: string}[]): ExportedPolaroid | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx || !events.length) return null;
  drawPaperBackdrop(ctx);
  drawMiniWindowsillArt(ctx, WIDTH / 2, 170);
  const title = lang === 'zh' ? '我们的时光' : 'Our time together';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3D5B4D';
  ctx.font = `600 64px ${SERIF_FONT}`;
  ctx.fillText(title, WIDTH / 2, 340);
  const recent = events.slice(0, 6).reverse();
  const spacing = Math.min(205, 840 / recent.length);
  const top = 801 - (recent.length - 1) * spacing / 2;
  recent.forEach(({ date, label }, i) => {
    const y = top + spacing * i;
    ctx.fillStyle = '#9D5536';
    ctx.font = `500 26px ${SANS_FONT}`;
    ctx.fillText(date, WIDTH / 2, y - 22);
    ctx.fillStyle = '#1F2220';
    ctx.font = `600 40px ${SERIF_FONT}`;
    ctx.fillText(label, WIDTH / 2, y + 35, 890);
  });
  ctx.fillStyle = '#3D5B4D';
  ctx.font = `600 30px ${SERIF_FONT}`;
  ctx.fillText(lang === 'zh' ? 'TwoNook  ·  两个人的安静角落' : 'TwoNook  ·  A quiet nook for two.', WIDTH / 2, 1324);
  return { title, filename: 'twonook-memories.png', dataUrl: canvas.toDataURL('image/png') };
}


// Keep private card inputs separate from the room snapshot and shareable invitations.
export function generateSeatRecoveryCard(
  lang: Lang, roomId: string, seatCode: string, hasPasscode: boolean
): ExportedPolaroid | null {
  if (!/^[a-z0-9]{6,12}$/i.test(roomId) || !/^\d{4}$/.test(seatCode)) return null;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawPaperBackdrop(ctx);
  drawMiniWindowsillArt(ctx, WIDTH / 2, 165);
  const zh = lang === 'zh';
  const title = zh ? '我的个人恢复卡' : 'My seat recovery card';
  const line = (text: string, y: number, size: number, color: string, font = SANS_FONT) => {
    ctx.textAlign = 'center';
    ctx.font = `600 ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.fillText(text, WIDTH / 2, y, 885);
  };
  const green = '#3D5B4D';
  const ink = '#1F2220';
  const clay = '#9D5536';
  line(title, 326, 64, green, SERIF_FONT);
  line(zh ? '仅限本人保存 · 请勿转发' : 'For your eyes only · Do not share', 400, 34, clay);
  drawRoundedRect(ctx, 105, 475, 870, 485, 42);
  ctx.fillStyle = '#E5EEE8';
  ctx.fill();
  line(zh ? '房号' : 'Room code', 555, 34, green);
  line(roomId.toUpperCase(), 651, 83, ink, 'monospace');
  ctx.fillStyle = '#BDCEC3';
  ctx.fillRect(176, 713, 728, 2);
  line(zh ? '本房应急座位码' : 'Personal seat key', 793, 34, green);
  line(seatCode.split('').join(' '), 902, 105, ink, 'monospace');
  line(zh ? '打开 twonook.com，选择「找回角落」' : 'Open twonook.com and choose Recover', 1070, 39, green);
  line(zh ? '输入房号，再用座位码回到原座位。' : 'Enter your room code, then your seat key.', 1140, 35, ink);
  line(hasPasscode
    ? (zh ? '这个角落还需要单独输入角落口令。' : 'You’ll also need the separate room passcode.')
    : (zh ? '如设有角落口令，请另行保管。' : 'Keep any room passcode separately.'), 1205, 30, clay);
  line(zh ? 'TwoNook  ·  两个人的安静角落' : 'TwoNook  ·  A quiet nook for two.', 1324, 31, green, SERIF_FONT);
  const dataUrl = canvas.toDataURL('image/png');
  if (!dataUrl.startsWith('data:image/png')) return null;
  return { title, privateSaveOnly: true, filename: 'twonook-private-seat.png', dataUrl };
}

export interface Love36KeepsakePolaroidInput {
  lang: Lang;
  memberAName: string;
  memberBName: string;
  revealedIds: number[];
  highlights: Array<{
    id: number;
    question: string;
    answerA: string;
    answerB: string;
  }>;
}

/**
 * Generates a 1080×1440 (3:4) Love 36 Questions starlight keepsake PNG card.
 */
export function generateLove36KeepsakePolaroid(
  input: Love36KeepsakePolaroidInput
): ExportedPolaroid | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const zh = input.lang === 'zh';
  drawPaperBackdrop(ctx);

  // Header pill
  ctx.textAlign = 'center';
  ctx.font = `600 24px ${SANS_FONT}`;
  const pillText = zh ? '✦ 爱人问答 36 问 · 星光纪念卡' : '✦ 36 Questions · Starlight Keepsake';
  const pillW = Math.min(WIDTH - 160, ctx.measureText(pillText).width + 72);
  drawRoundedRect(ctx, (WIDTH - pillW) / 2, 92, pillW, 54, 27);
  ctx.fillStyle = '#E6EEE9';
  ctx.fill();
  ctx.fillStyle = '#3D5B4D';
  ctx.fillText(pillText, WIDTH / 2, 128);

  // Title & Couple names
  ctx.fillStyle = '#1F2220';
  ctx.font = `600 46px ${SERIF_FONT}`;
  ctx.fillText(
    zh ? `${input.memberAName} & ${input.memberBName}` : `${input.memberAName} & ${input.memberBName}`,
    WIDTH / 2,
    212,
    880
  );

  const count = input.revealedIds.length;
  ctx.fillStyle = '#9D5536';
  ctx.font = `600 30px ${SANS_FONT}`;
  ctx.fillText(
    zh ? `已共同点亮 ${count} / 36 颗星光问答` : `${count} / 36 starlight answers unlocked together`,
    WIDTH / 2,
    264
  );

  // 3 x 12 Starlight Constellation Grid
  const gridX = 104;
  const gridY = 304;
  const gridW = WIDTH - 208;
  const gridH = 216;
  drawRoundedRect(ctx, gridX, gridY, gridW, gridH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(61, 91, 77, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const revealedSet = new Set(input.revealedIds);
  const stageLabels = zh ? ['第一阶', '第二阶', '第三阶'] : ['Stage I', 'Stage II', 'Stage III'];
  for (let row = 0; row < 3; row++) {
    const cy = gridY + 46 + row * 62;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#57534B';
    ctx.font = `600 20px ${SANS_FONT}`;
    ctx.fillText(stageLabels[row], gridX + 28, cy + 7);

    const startX = gridX + 138;
    const stepX = (gridW - 170) / 11;
    for (let col = 0; col < 12; col++) {
      const qId = row * 12 + col + 1;
      const cx = startX + col * stepX;
      const lit = revealedSet.has(qId);
      ctx.beginPath();
      ctx.arc(cx, cy, lit ? 14 : 10, 0, Math.PI * 2);
      ctx.fillStyle = lit ? (row === 2 ? '#C4704D' : '#3D5B4D') : '#ECE6DC';
      ctx.fill();
      if (lit) {
        ctx.fillStyle = '#FFFDF7';
        ctx.textAlign = 'center';
        ctx.font = `700 14px ${SANS_FONT}`;
        ctx.fillText('★', cx, cy + 5);
      }
    }
  }

  // Highlighted Q&A Cards (up to 3)
  const cards = input.highlights.slice(0, 3);
  let curY = 552;
  const cardW = WIDTH - 168;
  const cardX = 84;
  const cardH = cards.length <= 2 ? 290 : 216;
  const cardGap = 22;

  ctx.textAlign = 'left';
  if (cards.length === 0) {
    drawRoundedRect(ctx, cardX, curY + 40, cardW, 240, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#57534B';
    ctx.font = `500 28px ${SERIF_FONT}`;
    ctx.fillText(
      zh ? '两人都写下同一题的答案后，' : 'Once you both answer the same question,',
      WIDTH / 2,
      curY + 145
    );
    ctx.fillText(
      zh ? '这里会珍藏属于你们的星光对话。' : 'your shared reflections will appear here.',
      WIDTH / 2,
      curY + 195
    );
  } else {
    for (const item of cards) {
      drawRoundedRect(ctx, cardX, curY, cardW, cardH, 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(61, 91, 77, 0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#3D5B4D';
      ctx.font = `600 22px ${SERIF_FONT}`;
      const qLines = wrapLines(ctx, `Q${item.id}. ${item.question}`, cardW - 56, 2);
      let y = curY + 42;
      for (const ql of qLines) {
        ctx.fillText(ql, cardX + 28, y);
        y += 30;
      }

      const ansMaxLines = cards.length <= 2 ? 2 : 1;
      ctx.fillStyle = '#9D5536';
      ctx.font = `600 20px ${SANS_FONT}`;
      const aLines = wrapLines(ctx, `${input.memberAName}：${item.answerA}`, cardW - 56, ansMaxLines);
      y += 8;
      for (const al of aLines) {
        ctx.fillText(al, cardX + 28, y);
        y += 28;
      }

      ctx.fillStyle = '#2F483C';
      ctx.font = `600 20px ${SANS_FONT}`;
      const bLines = wrapLines(ctx, `${input.memberBName}：${item.answerB}`, cardW - 56, ansMaxLines);
      y += 4;
      for (const bl of bLines) {
        ctx.fillText(bl, cardX + 28, y);
        y += 28;
      }

      curY += cardH + cardGap;
    }
  }

  const dateStr = new Date().toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  drawFooter(ctx, dateStr, input.lang);

  const dataUrl = canvas.toDataURL('image/png');
  if (!dataUrl.startsWith('data:image/png')) return null;
  return {
    title: zh ? '我们的 36 问星光纪念卡' : 'Our 36 Questions Keepsake',
    filename: 'twonook-love36-keepsake.png',
    dataUrl,
  };
}

export interface AnniversaryPolaroidInput {
  title: string;
  subtitle: string;
  date: string;
  daysTogether: number;
  memberAName: string;
  memberAAvatar: AvatarId;
  memberBName: string;
  memberBAvatar: AvatarId;
  lang: Lang;
}

export function generateAnniversaryPolaroid(
  input: AnniversaryPolaroidInput
): ExportedPolaroid | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const zh = input.lang === 'zh';
  drawPaperBackdrop(ctx);
  drawMiniWindowsillArt(ctx, WIDTH / 2, 118);

  // Subtle celebratory star/sparkle dots around the windowsill
  const sparkles = [
    [220, 170, 5, '#D2A14A'],
    [860, 165, 5, '#D2A14A'],
    [275, 240, 3.5, '#C46F4B'],
    [810, 245, 3.5, '#5E7C6B'],
    [180, 290, 4, '#C46F4B'],
    [900, 285, 4, '#5E7C6B'],
  ] as const;
  for (const [sx, sy, sr, color] of sparkles) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  // Pill badge
  drawRoundedRect(ctx, WIDTH / 2 - 148, 282, 296, 46, 23);
  ctx.fillStyle = 'rgba(176, 98, 66, 0.14)';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9D5536';
  ctx.font = `700 20px ${SANS_FONT}`;
  ctx.fillText(zh ? '✨ 角落特别纪念日' : '✨ SPECIAL NOOK DAY', WIDTH / 2, 312);

  // Big days-together counter hero
  ctx.fillStyle = '#2C2A27';
  ctx.font = `700 132px ${SERIF_FONT}`;
  ctx.fillText(`${input.daysTogether}`, WIDTH / 2, 476);

  ctx.fillStyle = '#5E7C6B';
  ctx.font = `600 24px ${SANS_FONT}`;
  ctx.fillText(
    zh ? `一起待在安静角落的第 ${input.daysTogether} 天` : `DAY ${input.daysTogether} SIDE BY SIDE`,
    WIDTH / 2,
    522
  );

  // Celebration title & subtitle card
  const cardX = 96;
  const cardW = WIDTH - 192;
  const cardY = 584;
  const cardH = 380;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 98, 66, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#9D5536';
  ctx.font = `700 44px ${SERIF_FONT}`;
  const titleLines = wrapLines(ctx, input.title, cardW - 96, 2);
  let textY = cardY + 114;
  for (const tl of titleLines) {
    ctx.fillText(tl, WIDTH / 2, textY);
    textY += 56;
  }

  ctx.fillStyle = '#57534B';
  ctx.font = `500 26px ${SANS_FONT}`;
  const subLines = wrapLines(ctx, input.subtitle, cardW - 110, 3);
  textY += 20;
  for (const sl of subLines) {
    ctx.fillText(sl, WIDTH / 2, textY);
    textY += 38;
  }

  // Date stamp pill inside card
  drawRoundedRect(ctx, WIDTH / 2 - 120, cardY + cardH - 68, 240, 40, 20);
  ctx.fillStyle = '#F5EFE6';
  ctx.fill();
  ctx.fillStyle = '#736D65';
  ctx.font = `600 18px ${SANS_FONT}`;
  ctx.fillText(input.date, WIDTH / 2, cardY + cardH - 41);

  // Dual Avatar Signature Row
  const sigY = 1090;
  drawAvatarBadge(ctx, WIDTH / 2 - 130, sigY, input.memberAAvatar, '#9D5536');
  ctx.fillStyle = '#C46F4B';
  ctx.font = `700 32px ${SERIF_FONT}`;
  ctx.fillText('✦', WIDTH / 2, sigY + 10);
  drawAvatarBadge(ctx, WIDTH / 2 + 130, sigY, input.memberBAvatar, '#3D5B4D');

  ctx.fillStyle = '#2C2A27';
  ctx.font = `600 24px ${SANS_FONT}`;
  ctx.fillText(input.memberAName, WIDTH / 2 - 130, sigY + 72);
  ctx.fillText(input.memberBName, WIDTH / 2 + 130, sigY + 72);

  drawFooter(ctx, input.date, input.lang);

  const dataUrl = canvas.toDataURL('image/png');
  if (!dataUrl.startsWith('data:image/png')) return null;
  return {
    title: zh ? `纪念卡 · ${input.title}` : `Keepsake · ${input.title}`,
    filename: `twonook-day-${input.date}.png`,
    dataUrl,
  };
}
