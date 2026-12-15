import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { DOODLE_COLORS, t } from '@shared/i18n';
import type {
  DoodlePoint,
  DoodleStroke,
  DoodleTemplateId,
  Lang,
  RoomMember,
  WallNote,
} from '@shared/protocol';
import {
  type ExportedPolaroid,
  generateDoodlePostcard,
  renderStrokesToCanvas,
} from '@web/lib/polaroidExport';
import { Download, Eraser, Palette, Pin, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

export interface RemoteCursorState {
  x: number;
  y: number;
  authorName: string;
  color: string;
}

interface DoodleWallPanelProps {
  lang: Lang;
  isDark: boolean;
  isVisible: boolean;
  strokes: DoodleStroke[];
  template: DoodleTemplateId;
  wallNotes: WallNote[];
  members: RoomMember[];
  selfId: string;
  remoteCursor: RemoteCursorState | null;
  onChangeTemplate: (template: DoodleTemplateId) => void;
  onStrokeStart: (stroke: DoodleStroke) => void;
  onStrokeAppend: (strokeId: string, points: DoodlePoint[]) => void;
  onStrokeEnd: (strokeId: string) => void;
  onUndo: () => void;
  onClear: () => void;
  onPinNote: (caption: string) => void;
  onDeleteNote: (noteId: string) => void;
  onOpenPolaroid: (polaroid: ExportedPolaroid) => void;
}

const BRUSH_SIZES = [
  { id: 'thin', width: 2.5, zh: '细', en: 'S' },
  { id: 'mid', width: 5, zh: '中', en: 'M' },
  { id: 'thick', width: 9.5, zh: '粗', en: 'L' },
];

const DOT_GRID_BG = 'radial-gradient(rgba(61, 91, 77, 0.16) 1px, transparent 1px)';

const DOODLE_TEMPLATES: { id: DoodleTemplateId; zh: string; en: string }[] = [
  { id: 'blank', zh: '自由纸', en: 'Blank' },
  { id: 'tictactoe', zh: '井字棋', en: 'Tic-Tac-Toe' },
  { id: 'split', zh: '左右接力', en: 'Half & Half' },
  { id: 'comic4', zh: '四格画', en: '4-Panel' },
];

const DOODLE_IDEAS: { zh: string; en: string; suggestedTemplate?: DoodleTemplateId }[] = [
  { zh: '画一只代表今天心情的小猫', en: 'Draw a tiny cat showing your mood today', suggestedTemplate: 'blank' },
  { zh: '来一局手绘井字棋（一人画 O 一人画 X）', en: 'Quick hand-drawn Tic-Tac-Toe (O vs X)', suggestedTemplate: 'tictactoe' },
  { zh: '左边你画半个小怪物，右边我接着补全', en: 'Left half by you, right half finished by me', suggestedTemplate: 'split' },
  { zh: '用四格漫画画出今天发生的一件小事', en: 'Sketch a tiny 4-panel story from today', suggestedTemplate: 'comic4' },
  { zh: '画出此刻桌上离你最近的小物件', en: 'Draw the closest object on your desk right now', suggestedTemplate: 'blank' },
  { zh: '左边画我眼里的你，右边画你眼里的我', en: 'Draw each other side by side', suggestedTemplate: 'split' },
  { zh: '画出今晚最想吃的一顿夜宵或甜品', en: 'Sketch tonight’s dream snack or dessert', suggestedTemplate: 'blank' },
  { zh: '给对方手写一张今日份小奖状或晚安签', en: 'Hand-letter a tiny award or goodnight note', suggestedTemplate: 'blank' },
];

function TemplateUnderlay({ template, lang }: { template: DoodleTemplateId; lang: Lang }) {
  if (template === 'blank') return null;
  return (
    <svg
      viewBox="0 0 400 300"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
    >
      {template === 'tictactoe' && (
        <g stroke="rgba(61,91,77,0.34)" strokeWidth="2.6" strokeLinecap="round">
          <line x1="158" y1="24" x2="158" y2="276" />
          <line x1="242" y1="24" x2="242" y2="276" />
          <line x1="74" y1="108" x2="326" y2="108" />
          <line x1="74" y1="192" x2="326" y2="192" />
        </g>
      )}
      {template === 'comic4' && (
        <g stroke="rgba(61,91,77,0.3)" strokeWidth="2" fill="none">
          <rect x="16" y="14" width="368" height="272" rx="8" />
          <line x1="200" y1="14" x2="200" y2="286" />
          <line x1="16" y1="150" x2="384" y2="150" />
          <g fill="rgba(61,91,77,0.45)" stroke="none" fontSize="11" fontWeight="600">
            <text x="26" y="31">1</text>
            <text x="210" y="31">2</text>
            <text x="26" y="167">3</text>
            <text x="210" y="167">4</text>
          </g>
        </g>
      )}
      {template === 'split' && (
        <g>
          <line
            x1="200"
            y1="16"
            x2="200"
            y2="284"
            stroke="rgba(61,91,77,0.34)"
            strokeWidth="2.2"
            strokeDasharray="7 6"
            strokeLinecap="round"
          />
          <text x="100" y="28" textAnchor="middle" fill="rgba(61,91,77,0.45)" fontSize="11" fontWeight="600">
            {lang === 'zh' ? '左边' : 'Left'}
          </text>
          <text x="300" y="28" textAnchor="middle" fill="rgba(61,91,77,0.45)" fontSize="11" fontWeight="600">
            {lang === 'zh' ? '右边' : 'Right'}
          </text>
        </g>
      )}
    </svg>
  );
}

function MiniNoteCanvas({
  strokes,
  bg,
  template = 'blank',
  lang,
}: {
  strokes: DoodleStroke[];
  bg: string;
  template?: DoodleTemplateId;
  lang: Lang;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    renderStrokesToCanvas(ctx, strokes, 0, 0, canvas.width, canvas.height, bg, true);
  }, [strokes, bg]);

  return (
    <div
      className="relative w-full aspect-[4/3] rounded-xl overflow-hidden"
      style={{
        backgroundColor: bg,
        backgroundImage: DOT_GRID_BG,
        backgroundSize: '14px 14px',
        border: '1px solid rgba(34,36,34,0.1)',
      }}
    >
      <TemplateUnderlay template={template} lang={lang} />
      <canvas ref={ref} width={320} height={240} className="relative z-10 w-full h-full block" />
    </div>
  );
}

export function DoodleWallPanel({
  lang,
  isDark,
  isVisible,
  strokes,
  template,
  wallNotes,
  members,
  selfId,
  remoteCursor,
  onChangeTemplate,
  onStrokeStart,
  onStrokeAppend,
  onStrokeEnd,
  onUndo,
  onClear,
  onPinNote,
  onDeleteNote,
  onOpenPolaroid,
}: DoodleWallPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState<string>(DOODLE_COLORS[0].hex);
  const [brushWidth, setBrushWidth] = useState<number>(5);
  const [isEraser, setIsEraser] = useState<boolean>(false);
  const [caption, setCaption] = useState<string>('');
  const [pinnedFeedback, setPinnedFeedback] = useState<boolean>(false);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [ideaIndex, setIdeaIndex] = useState<number>(0);

  const activeIdea = DOODLE_IDEAS[ideaIndex];
  const handleShuffleIdea = () => {
    const next = (ideaIndex + 1) % DOODLE_IDEAS.length;
    setIdeaIndex(next);
  };

  const captionId = useId();
  const canvasBg = isDark ? '#DDD5C7' : '#FAF6EF';

  const drawingStrokeRef = useRef<DoodleStroke | null>(null);
  const pendingPointsRef = useRef<DoodlePoint[]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const optimisticStrokesRef = useRef<Map<string, { stroke: DoodleStroke; ts: number }>>(new Map());
  const [localStrokes, setLocalStrokes] = useState<DoodleStroke[]>(strokes);

  useEffect(() => {
    const serverIds = new Set(strokes.map((s) => s.id));
    const now = Date.now();
    const unacked: DoodleStroke[] = [];
    for (const [id, entry] of optimisticStrokesRef.current.entries()) {
      if (serverIds.has(id) || now - entry.ts > 8000) {
        optimisticStrokesRef.current.delete(id);
      } else {
        unacked.push(entry.stroke);
      }
    }
    setLocalStrokes(unacked.length > 0 ? [...strokes, ...unacked] : strokes);
  }, [strokes]);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const all = drawingStrokeRef.current
      ? [...localStrokes.filter((s) => s.id !== drawingStrokeRef.current!.id), drawingStrokeRef.current]
      : localStrokes;

    renderStrokesToCanvas(ctx, all, 0, 0, canvas.width, canvas.height, canvasBg, true);
  }, [localStrokes, canvasBg]);

  useEffect(() => {
    if (isVisible) {
      redrawCanvas();
    }
  }, [isVisible, redrawCanvas]);

  useEffect(() => {
    const onResize = () => redrawCanvas();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [redrawCanvas]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): DoodlePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1),
      y: Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1),
    };
  };

  const flushPending = useCallback(() => {
    if (!drawingStrokeRef.current || pendingPointsRef.current.length === 0) return;
    const batch = pendingPointsRef.current.splice(0, pendingPointsRef.current.length);
    onStrokeAppend(drawingStrokeRef.current.id, batch);
  }, [onStrokeAppend]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    const stroke: DoodleStroke = {
      id: `${selfId.slice(0, 5)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      authorId: selfId,
      color,
      width: isEraser ? brushWidth * 2.6 : brushWidth,
      isEraser,
      points: [pt],
    };
    drawingStrokeRef.current = stroke;
    pendingPointsRef.current = [];
    onStrokeStart(stroke);
    redrawCanvas();

    if (flushTimerRef.current) window.clearInterval(flushTimerRef.current);
    flushTimerRef.current = window.setInterval(flushPending, 45);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = drawingStrokeRef.current;
    if (!active) return;
    const pt = getNormalizedPoint(e);
    const prev = active.points[active.points.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.0025) return;

    active.points.push(pt);
    pendingPointsRef.current.push(pt);
    redrawCanvas();
  };

  const finishStroke = () => {
    const active = drawingStrokeRef.current;
    if (!active) return;
    if (flushTimerRef.current) {
      window.clearInterval(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    flushPending();
    onStrokeEnd(active.id);
    optimisticStrokesRef.current.set(active.id, { stroke: active, ts: Date.now() });
    setLocalStrokes((prev) => [...prev.filter((s) => s.id !== active.id), active]);
    drawingStrokeRef.current = null;
    redrawCanvas();
  };

  const hasOwnStroke = localStrokes.some((s) => s.authorId === selfId);

  const handleUndo = () => {
    if (!hasOwnStroke) return;
    // Remove last own optimistic stroke if any, then ask server to undo own stroke
    const ownLast = [...localStrokes].reverse().find((s) => s.authorId === selfId);
    if (ownLast) {
      optimisticStrokesRef.current.delete(ownLast.id);
      setLocalStrokes((prev) => prev.filter((s) => s.id !== ownLast.id));
    }
    onUndo();
  };

  const handleRequestClear = () => {
    if (localStrokes.length === 0) return;
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3200);
      return;
    }
    setConfirmClear(false);
    optimisticStrokesRef.current.clear();
    setLocalStrokes([]);
    onClear();
  };

  const handleRequestDeleteNote = (noteId: string) => {
    if (confirmDeleteId !== noteId) {
      setConfirmDeleteId(noteId);
      window.setTimeout(() => {
        setConfirmDeleteId((curr) => (curr === noteId ? null : curr));
      }, 3200);
      return;
    }
    setConfirmDeleteId(null);
    onDeleteNote(noteId);
  };

  const handlePin = () => {
    if (localStrokes.length === 0 && !caption.trim()) return;
    onPinNote(caption.trim());
    setCaption('');
    setPinnedFeedback(true);
    window.setTimeout(() => setPinnedFeedback(false), 2600);
  };

  const handleExportCurrent = () => {
    const out = generateDoodlePostcard({
      lang,
      strokes: localStrokes,
      template,
      caption,
      authors: members.map((m) => m.nickname),
      createdAt: Date.now(),
    });
    if (out) onOpenPolaroid(out);
  };

  return (
    <div className="space-y-4">
      <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-serif-editorial text-lg font-semibold flex items-center gap-2">
              <Palette className="w-4 h-4" style={{ color: 'var(--sage)' }} />
              {t(lang, '同屏接力画板', 'Co-op Doodle Canvas')}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '落笔实时同步 · 选个模板玩井字棋或接力画画',
                'Live synced strokes — pick a template or sketch together'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleShuffleIdea}
            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--terracotta-soft)',
              color: 'var(--terracotta)',
            }}
          >
            <Sparkles className="w-3 h-3" />
            {t(lang, '换个画题', 'Idea')}
          </button>
        </div>

        {/* Synced Template Switcher + Inspiration Prompt */}
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {DOODLE_TEMPLATES.map((tpl) => {
              const active = template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeTemplate(tpl.id)}
                  className="min-h-[34px] px-2 rounded-xl text-[11px] font-semibold cursor-pointer transition-all truncate"
                  style={{
                    backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-muted)',
                    color: active ? 'var(--sage)' : 'var(--ink-soft)',
                    border: `1px solid ${active ? 'var(--sage)' : 'transparent'}`,
                  }}
                >
                  {t(lang, tpl.zh, tpl.en)}
                </button>
              );
            })}
          </div>
          <div
            className="px-3 py-1.5 rounded-xl text-[11px] flex items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
          >
            <span className="truncate">
              <strong style={{ color: 'var(--ink)' }}>{t(lang, '今日灵感：', 'Idea: ')}</strong>
              {t(lang, activeIdea.zh, activeIdea.en)}
            </span>
            {activeIdea.suggestedTemplate && activeIdea.suggestedTemplate !== template && (
              <button
                type="button"
                onClick={() => onChangeTemplate(activeIdea.suggestedTemplate!)}
                className="text-[11px] font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
                style={{ color: 'var(--sage)' }}
              >
                {t(lang, '套用模板', 'Use')}
              </button>
            )}
          </div>
        </div>

        {/* Drawing Canvas (CSS Dot-Grid Paper + Template Underlay Behind Transparent Canvas!) */}
        <div
          className="relative rounded-2xl overflow-hidden shadow-inner"
          style={{
            backgroundColor: canvasBg,
            backgroundImage: DOT_GRID_BG,
            backgroundSize: '22px 22px',
            border: '1px solid var(--border-warm)',
          }}
        >
          <TemplateUnderlay template={template} lang={lang} />
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={t(lang, '双人同屏接力涂鸦画板', 'Shared co-op doodle canvas')}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className="relative z-10 w-full aspect-[4/3] block cursor-crosshair touch-none"
          />

          {remoteCursor && (
            <div
              className="pointer-events-none absolute z-10 transition-all duration-75 ease-out"
              style={{
                left: `${remoteCursor.x * 100}%`,
                top: `${remoteCursor.y * 100}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <span
                className="block w-3.5 h-3.5 rounded-full ring-2 ring-white shadow-sm animate-pulse"
                style={{ backgroundColor: remoteCursor.color }}
              />
              <span
                className="absolute left-3 top-2.5 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shadow-sm"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: remoteCursor.color }}
                />
                {remoteCursor.authorName}
              </span>
            </div>
          )}

          {localStrokes.length === 0 && !remoteCursor && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="text-xs px-3.5 py-1.5 rounded-full bg-[#FCF9F4]/90 text-[#57534B]">
                {t(lang, '用手指或鼠标轻轻画第一笔吧', 'Draw the first stroke with finger or mouse')}
              </span>
            </div>
          )}
        </div>

        {/* Compact 2-Row Touch-Friendly Brush Toolbar (Destructive Clear Separated & 2-Step!) */}
        <div className="space-y-2">
          {/* Row 1: 5 Colors + Eraser */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5 sm:gap-1">
              {DOODLE_COLORS.map((c) => {
                const active = !isEraser && color === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    aria-label={t(lang, `画笔颜色：${c.zh}`, `Brush color: ${c.en}`)}
                    aria-pressed={active}
                    onClick={() => {
                      setIsEraser(false);
                      setColor(c.hex);
                    }}
                    className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-90"
                  >
                    <span
                      className="w-7 h-7 rounded-full block transition-transform"
                      style={{
                        backgroundColor: c.hex,
                        boxShadow: active ? '0 0 0 2px var(--bg-card), 0 0 0 4px var(--ink)' : 'none',
                      }}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsEraser((v) => !v)}
              aria-label={t(lang, '橡皮擦', 'Eraser')}
              aria-pressed={isEraser}
              className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors shrink-0"
              style={{
                backgroundColor: isEraser ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                color: isEraser ? 'var(--terracotta)' : 'var(--ink-soft)',
                border: `1px solid ${isEraser ? 'var(--terracotta)' : 'var(--border-warm)'}`,
              }}
            >
              <Eraser className="w-4 h-4" />
              <span>{t(lang, '橡皮', 'Erase')}</span>
            </button>
          </div>

          {/* Row 2: Brush Sizes + Undo & Two-Step Clear */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {BRUSH_SIZES.map((s) => {
                const active = brushWidth === s.width;
                const label = t(lang, s.zh, s.en);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={t(lang, `笔触粗细：${s.zh}`, `Brush size ${s.en}`)}
                    aria-pressed={active}
                    onClick={() => setBrushWidth(s.width)}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-muted)',
                      color: active ? 'var(--on-sage)' : 'var(--ink-soft)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!hasOwnStroke}
                className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[40px] px-3 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                <Undo2 className="w-3.5 h-3.5" />
                {t(lang, '撤销', 'Undo')}
              </button>

              <button
                type="button"
                onClick={handleRequestClear}
                disabled={localStrokes.length === 0}
                className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors disabled:opacity-45"
                style={{
                  backgroundColor: confirmClear ? 'var(--terracotta-fill)' : 'var(--bg-muted)',
                  color: confirmClear ? 'var(--on-terracotta)' : 'var(--ink-soft)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {confirmClear ? t(lang, '确认清空', 'Confirm?') : t(lang, '清空', 'Clear')}
              </button>
            </div>
          </div>
        </div>

        {/* Caption + Pin & Save Postcard */}
        <div className="space-y-2.5 pt-0.5">
          <label htmlFor={captionId} className="sr-only">
            {t(lang, '给这张画配一句小字条', 'Caption for your drawing')}
          </label>
          <input
            id={captionId}
            type="text"
            maxLength={120}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={t(lang, '给这张画配一句小字条（选填）', 'Add a short caption (optional)')}
            className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
            style={{
              backgroundColor: 'var(--bg-muted)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePin}
              disabled={localStrokes.length === 0 && !caption.trim()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 rounded-full text-sm font-semibold cursor-pointer transition-transform active:scale-95 disabled:opacity-45"
              style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
            >
              <Pin className="w-3.5 h-3.5" />
              {pinnedFeedback
                ? t(lang, '已钉上纸条墙 ✓', 'Pinned to wall ✓')
                : t(lang, '钉到纸条墙', 'Pin to note wall')}
            </button>

            <button
              type="button"
              onClick={handleExportCurrent}
              disabled={localStrokes.length === 0}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 rounded-full text-sm font-semibold cursor-pointer transition-transform active:scale-95 disabled:opacity-45"
              style={{
                backgroundColor: 'var(--sage-soft)',
                color: 'var(--sage)',
                border: '1px solid var(--sage)',
              }}
            >
              <Download className="w-3.5 h-3.5" />
              {t(lang, '存图 / 分享明信片', 'Save / Share')}
            </button>
          </div>

          {pinnedFeedback && (
            <p role="status" className="text-xs px-1" style={{ color: 'var(--sage)' }}>
              {t(lang, '已留存在下方纸条墙，画板内容已保留，可继续画或手动清空。', 'Saved to the note wall below — your canvas stays intact.')}
            </p>
          )}
        </div>
      </section>

      {/* Pinned Note Wall */}
      <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-serif-editorial text-base font-semibold">
            {t(lang, `窗台纸条墙（${wallNotes.length}/12）`, `Windowsill Note Wall (${wallNotes.length}/12)`)}
          </h3>
          <span className="text-xs" style={{ color: 'var(--ink-faint)' }}>
            {t(lang, '留存最近 12 张共同记忆', 'Keeps latest 12 keepsakes')}
          </span>
        </div>

        {wallNotes.length === 0 ? (
          <div
            className="rounded-2xl p-6 text-center text-xs"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
          >
            {t(
              lang,
              '纸条墙还空着呢，画点什么钉上来留个纪念吧',
              'The note wall is waiting for your first shared sketch'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {wallNotes.map((note) => {
              const confirmingDelete = confirmDeleteId === note.id;
              return (
                <article
                  key={note.id}
                  className="rounded-2xl p-3 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <MiniNoteCanvas
                    strokes={note.strokes}
                    bg={canvasBg}
                    template={note.template}
                    lang={lang}
                  />
                  {note.caption && (
                    <p className="text-xs leading-relaxed font-medium px-0.5">{note.caption}</p>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <AvatarIcon avatar={note.authorAvatar} size={22} />
                      <span className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
                        {note.authorName} ·{' '}
                        {new Date(note.createdAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const coAuthorIds = Array.from(new Set(note.strokes.map((s) => s.authorId)));
                          const coAuthors = coAuthorIds
                            .map((id) => members.find((m) => m.id === id)?.nickname)
                            .filter((name): name is string => Boolean(name));
                          const out = generateDoodlePostcard({
                            lang,
                            strokes: note.strokes,
                            template: note.template,
                            caption: note.caption,
                            authors: coAuthors.length > 0 ? coAuthors : [note.authorName],
                            createdAt: note.createdAt,
                          });
                          if (out) onOpenPolaroid(out);
                        }}
                        aria-label={t(lang, '预览保存明信片', 'Preview postcard')}
                        className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
                      >
                        <Download className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRequestDeleteNote(note.id)}
                        aria-label={
                          confirmingDelete
                            ? t(lang, '确认取下纸条', 'Confirm remove note')
                            : t(lang, '取下纸条', 'Remove note')
                        }
                        className="min-w-[40px] h-10 px-2 rounded-xl flex items-center justify-center text-xs font-semibold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: confirmingDelete ? 'var(--terracotta-fill)' : 'var(--bg-card)',
                          color: confirmingDelete ? 'var(--on-terracotta)' : 'var(--ink-faint)',
                        }}
                      >
                        {confirmingDelete ? t(lang, '确认?', 'Sure?') : <Trash2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
