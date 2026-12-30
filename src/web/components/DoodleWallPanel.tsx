import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { DOODLE_COLORS, t } from '@shared/i18n';
import type {
  DoodleBoardId,
  DoodlePoint,
  DoodleStroke,
  DoodleTemplateId,
  GomokuResetAction,
  GomokuState,
  GomokuTrophyInfo,
  Lang,
  PictionaryState,
  RoomMember,
  WallNote,
} from '@shared/protocol';
import {
  type ExportedPolaroid,
  generateDoodlePostcard,
  generateGomokuTrophyPolaroid,
  generatePictionaryReportPolaroid,
  renderStrokesToCanvas,
} from '@web/lib/polaroidExport';
import { triggerHaptic } from '@web/lib/storage';
import {
  Download,
  Eraser,
  Grid3x3,
  Hand,
  HelpCircle,
  Palette,
  PenTool,
  Pin,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { GomokuPanel } from './GomokuPanel';

export type PlaySubMode = 'free' | 'pictionary' | 'gomoku';

export interface RemoteCursorState {
  x: number;
  y: number;
  authorName: string;
  color: string;
  board: DoodleBoardId;
}

interface DoodleWallPanelProps {
  lang: Lang;
  isDark: boolean;
  isVisible: boolean;
  subMode?: PlaySubMode;
  onChangeSubMode?: (mode: PlaySubMode) => void;
  hideSubTabs?: boolean;
  strokes: DoodleStroke[];
  pictionaryStrokes: DoodleStroke[];
  template: DoodleTemplateId;
  wallNotes: WallNote[];
  pictionary: PictionaryState | null;
  gomoku: GomokuState | null;
  members: RoomMember[];
  selfId: string;
  remoteCursor: RemoteCursorState | null;
  onChangeTemplate: (template: DoodleTemplateId) => void;
  onStrokeStart: (stroke: DoodleStroke, board: DoodleBoardId) => void;
  onStrokeAppend: (strokeId: string, points: DoodlePoint[], board: DoodleBoardId) => void;
  onStrokeEnd: (strokeId: string, board: DoodleBoardId) => void;
  onUndo: (board: DoodleBoardId) => void;
  onClear: (board: DoodleBoardId) => void;
  onPinNote: (caption: string) => void;
  onDeleteNote: (noteId: string) => void;
  onOpenPolaroid: (polaroid: ExportedPolaroid) => void;
  onPictionaryStart: (clearCanvas?: boolean) => void;
  onPictionaryGuess: (roundId: string, text: string) => void;
  onPictionaryHint: (roundId: string) => void;
  onPictionaryStop: () => void;
  onGomokuMove: (index: number) => void;
  onGomokuReset: (swapFirst?: boolean, action?: GomokuResetAction) => void;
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

function MiniGomokuTrophyCard({
  trophy,
  lang,
}: {
  trophy: GomokuTrophyInfo;
  lang: Lang;
}) {
  const winSet = new Set(trophy.winningLine);
  return (
    <div
      className="relative w-full aspect-[4/3] rounded-xl overflow-hidden p-3 flex items-center gap-3"
      style={{
        background: 'linear-gradient(135deg, #FBF4E4 0%, #EFE2C6 100%)',
        border: '1px solid rgba(191, 143, 62, 0.35)',
      }}
    >
      {/* Left: Medal & Prize Badge */}
      <div className="flex-1 min-w-0 space-y-1.5 text-left">
        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/80 text-[#9D5536]">
          <span>{trophy.medalEmoji}</span>
          <span>{t(lang, `五子棋第 ${trophy.winNumber} 胜`, `Gomoku Win #${trophy.winNumber}`)}</span>
        </div>
        <div className="font-serif-editorial text-xs sm:text-sm font-bold leading-snug text-[#2B2620] line-clamp-2">
          {t(lang, trophy.prizeZh, trophy.prizeEn)}
        </div>
        <div className="text-[11px] font-semibold text-[#3D5B4D]">
          {t(lang, `🏆 授予 ${trophy.winnerName}`, `🏆 For ${trophy.winnerName}`)} · {trophy.scoreText}
        </div>
      </div>

      {/* Right: Mini 11x11 Winning Board Snapshot */}
      <svg
        viewBox="0 0 120 120"
        className="w-24 h-24 shrink-0 rounded-lg shadow-xs"
        style={{ backgroundColor: '#E8D8BE', border: '1px solid rgba(120,88,52,0.35)' }}
        aria-hidden="true"
      >
        {Array.from({ length: 11 }).map((_, i) => {
          const p = 10 + i * 10;
          return (
            <g key={i} stroke="rgba(104,78,49,0.42)" strokeWidth="0.7">
              <line x1="10" y1={p} x2="110" y2={p} />
              <line x1={p} y1="10" x2={p} y2="110" />
            </g>
          );
        })}
        {trophy.board.slice(0, 121).map((cell, idx) => {
          if (cell === 0) return null;
          const r = Math.floor(idx / 11);
          const c = idx % 11;
          const cx = 10 + c * 10;
          const cy = 10 + r * 10;
          return (
            <g key={idx}>
              {winSet.has(idx) && <circle cx={cx} cy={cy} r="5.1" fill="#E6B84C" />}
              <circle cx={cx} cy={cy} r="3.9" fill={cell === 1 ? '#2F4F3E' : '#B85C3B'} />
            </g>
          );
        })}
      </svg>
    </div>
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
  subMode,
  onChangeSubMode,
  hideSubTabs,
  strokes,
  pictionaryStrokes,
  template,
  wallNotes,
  pictionary,
  gomoku,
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
  onPictionaryStart,
  onPictionaryGuess,
  onPictionaryHint,
  onPictionaryStop,
  onGomokuMove,
  onGomokuReset,
}: DoodleWallPanelProps) {
  const [internalMode, setInternalMode] = useState<PlaySubMode>('free');
  const activeMode = subMode ?? internalMode;
  const activeBoard: DoodleBoardId = activeMode === 'pictionary' ? 'pictionary' : 'free';
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false
  );
  // On touch screens, default Free Doodle to scroll-safe mode so swiping never draws stray dots!
  const [touchDrawUnlocked, setTouchDrawUnlocked] = useState<boolean>(false);
  const tapStartRef = useRef<{ x: number; y: number } | null>(null);

  const setMode = (next: PlaySubMode) => {
    setInternalMode(next);
    onChangeSubMode?.(next);
    setConfirmClear(false);
    if (next === 'free') {
      setTouchDrawUnlocked(false);
    }
  };
  const [guessDraft, setGuessDraft] = useState('');
  const guessInputId = useId();
  const isPicActive = Boolean(pictionary?.active);
  const amDrawer = Boolean(isPicActive && pictionary?.drawerId === selfId);
  const canDrawOnActiveBoard =
    activeBoard === 'free' ? true : Boolean(isPicActive && amDrawer && !pictionary?.solved);
  const drawerMember = pictionary ? members.find((m) => m.id === pictionary.drawerId) : null;
  const gomokuMyTurn = Boolean(
    gomoku &&
      gomoku.winner === 0 &&
      gomoku.moveCount > 0 &&
      ((gomoku.turn === 1 && gomoku.player1Id === selfId) ||
        (gomoku.turn === 2 &&
          (gomoku.player2Id === selfId || (!gomoku.player2Id && gomoku.player1Id !== selfId))) ||
        Boolean(gomoku.resetProposal && gomoku.resetProposal.byId !== selfId))
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState<string>(DOODLE_COLORS[0].hex);
  const [brushWidth, setBrushWidth] = useState<number>(5);
  const [isEraser, setIsEraser] = useState<boolean>(false);
  const [caption, setCaption] = useState<string>('');
  const [pinnedFeedback, setPinnedFeedback] = useState<boolean>(false);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showArchivedWall, setShowArchivedWall] = useState<boolean>(false);
  const [ideaIndex, setIdeaIndex] = useState<number>(0);

  const activeIdea = DOODLE_IDEAS[ideaIndex];
  const handleShuffleIdea = () => {
    const next = (ideaIndex + 1) % DOODLE_IDEAS.length;
    setIdeaIndex(next);
  };

  const captionId = useId();
  const canvasBg = isDark ? '#DDD5C7' : '#FAF6EF';
  const activeTemplate: DoodleTemplateId = activeBoard === 'pictionary' ? 'blank' : template;
  const activeServerStrokes = activeBoard === 'pictionary' ? pictionaryStrokes : strokes;
  const boardRemoteCursor = remoteCursor && remoteCursor.board === activeBoard ? remoteCursor : null;

  const drawingStrokeRef = useRef<{ board: DoodleBoardId; stroke: DoodleStroke } | null>(null);
  const pendingPointsRef = useRef<DoodlePoint[]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const optimisticStrokesRef = useRef<
    Record<DoodleBoardId, Map<string, { stroke: DoodleStroke; ts: number }>>
  >({
    free: new Map(),
    pictionary: new Map(),
  });
  const [localStrokes, setLocalStrokes] = useState<DoodleStroke[]>(activeServerStrokes);

  // Sync coarse pointer detection in case browser viewport switches (e.g. tablet / responsive)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setIsTouchDevice(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const serverIds = new Set(activeServerStrokes.map((s) => s.id));
    const now = Date.now();
    const unacked: DoodleStroke[] = [];
    const boardMap = optimisticStrokesRef.current[activeBoard];
    for (const [id, entry] of boardMap.entries()) {
      if (serverIds.has(id) || now - entry.ts > 8000) {
        boardMap.delete(id);
      } else {
        unacked.push(entry.stroke);
      }
    }
    setLocalStrokes(
      unacked.length > 0 ? [...activeServerStrokes, ...unacked] : activeServerStrokes
    );
  }, [activeServerStrokes, activeBoard]);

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

    const activeEntry = drawingStrokeRef.current;
    const inFlight = activeEntry && activeEntry.board === activeBoard ? activeEntry.stroke : null;
    const all = inFlight
      ? [...localStrokes.filter((s) => s.id !== inFlight.id), inFlight]
      : localStrokes;

    renderStrokesToCanvas(ctx, all, 0, 0, canvas.width, canvas.height, canvasBg, true);
  }, [localStrokes, canvasBg, activeBoard]);

  useEffect(() => {
    if (isVisible && activeMode !== 'gomoku') {
      redrawCanvas();
    }
  }, [isVisible, activeMode, redrawCanvas]);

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
    const active = drawingStrokeRef.current;
    if (!active || pendingPointsRef.current.length === 0) return;
    const batch = pendingPointsRef.current.splice(0, pendingPointsRef.current.length);
    onStrokeAppend(active.stroke.id, batch, active.board);
  }, [onStrokeAppend]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDrawOnActiveBoard) return;
    if (!e.isPrimary) return;
    // Detect touch interaction dynamically even if matchMedia didn't report coarse
    if (e.pointerType === 'touch' && !touchDrawUnlocked) {
      setIsTouchDevice(true);
      return;
    }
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
    drawingStrokeRef.current = { board: activeBoard, stroke };
    pendingPointsRef.current = [];
    onStrokeStart(stroke, activeBoard);
    redrawCanvas();

    if (flushTimerRef.current) window.clearInterval(flushTimerRef.current);
    flushTimerRef.current = window.setInterval(flushPending, 45);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = drawingStrokeRef.current;
    if (!active || !e.isPrimary) return;
    const pt = getNormalizedPoint(e);
    const prev = active.stroke.points[active.stroke.points.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.0025) return;

    active.stroke.points.push(pt);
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
    onStrokeEnd(active.stroke.id, active.board);
    optimisticStrokesRef.current[active.board].set(active.stroke.id, {
      stroke: active.stroke,
      ts: Date.now(),
    });
    if (active.board === activeBoard) {
      setLocalStrokes((prev) => [...prev.filter((s) => s.id !== active.stroke.id), active.stroke]);
    }
    drawingStrokeRef.current = null;
    redrawCanvas();
  };

  const hasOwnStroke = localStrokes.some((s) => s.authorId === selfId);

  const handleUndo = () => {
    if (!canDrawOnActiveBoard || !hasOwnStroke) return;
    const ownLast = [...localStrokes].reverse().find((s) => s.authorId === selfId);
    if (ownLast) {
      optimisticStrokesRef.current[activeBoard].delete(ownLast.id);
      setLocalStrokes((prev) => prev.filter((s) => s.id !== ownLast.id));
    }
    onUndo(activeBoard);
  };

  const handleRequestClear = () => {
    if (!canDrawOnActiveBoard || localStrokes.length === 0) return;
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3200);
      return;
    }
    setConfirmClear(false);
    optimisticStrokesRef.current[activeBoard].clear();
    setLocalStrokes([]);
    onClear(activeBoard);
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
      {/* 3-Mode Interactive Play Switcher: Free Canvas / Pictionary / Cozy Gomoku */}
      {!hideSubTabs && (
      <div
        role="tablist"
        aria-label={t(lang, '互动玩法切换', 'Play modes')}
        className="grid grid-cols-3 gap-1 p-1 rounded-2xl"
        style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
      >
        {(
          [
            { id: 'free' as const, zh: '自由画板', en: 'Canvas', icon: Palette, dot: false },
            { id: 'pictionary' as const, zh: '你画我猜', en: 'Draw & Guess', icon: Sparkles, dot: Boolean(isPicActive && !pictionary?.solved && !amDrawer) },
            { id: 'gomoku' as const, zh: '五子棋', en: 'Gomoku', icon: Grid3x3, dot: gomokuMyTurn },
          ]
        ).map((m) => {
          const Icon = m.icon;
          const active = activeMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(m.id)}
              className="relative min-h-[38px] px-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all"
              style={{
                backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                color: active ? 'var(--sage)' : 'var(--ink-soft)',
                boxShadow: active ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t(lang, m.zh, m.en)}</span>
              {m.dot && (
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--terracotta-fill)' }} />
              )}
            </button>
          );
        })}
      </div>
      )}

      {activeMode === 'gomoku' ? (
        <GomokuPanel
          lang={lang}
          gomoku={gomoku}
          members={members}
          selfId={selfId}
          onMove={onGomokuMove}
          onReset={onGomokuReset}
        />
      ) : (
        <>
          {activeMode === 'pictionary' && pictionary && !pictionary.active && (
            <p role="status" className="nook-card p-3 text-sm">
              {t(lang, '本轮已结束，答案是：', 'Round ended. Answer: ')}{lang === 'zh' ? pictionary.wordZh : pictionary.wordEn}
            </p>
          )}
          {activeMode === 'pictionary' && isPicActive && !pictionary?.solved && (
            <button type="button" onClick={onPictionaryStop} className="min-h-11 px-3 rounded-xl text-sm">
              {t(lang,'猜不出了，结束并揭晓答案','Give up and reveal the answer')}
            </button>
          )}
          {/* Pictionary Live Round HUD when in Draw & Guess mode */}
          {activeMode === 'pictionary' && (
            <section className="nook-card rounded-[20px] p-4 space-y-3">
              {!isPicActive ? (
                <div className="text-center space-y-2.5 py-1">
                  <div className="font-serif-editorial text-lg font-semibold">
                    {t(lang, '双人你画我猜', 'Co-op Draw & Guess')}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {t(
                      lang,
                      '随机抽一个词，一人画，另一人看着笔画慢慢猜。',
                      'Draw a random word while the other person guesses live.'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(14);
                      setTouchDrawUnlocked(true);
                      onPictionaryStart(true);
                    }}
                    className="w-full min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                  >
                    {t(lang, '由我抽词来画（TA 来猜） →', 'Draw a Word & Start →')}
                  </button>
                </div>
              ) : pictionary?.solved ? (
                <div className="space-y-3 text-center">
                  <div
                    className="rounded-2xl p-3.5 space-y-1"
                    style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--sage)' }}
                  >
                    <div className="text-xs font-semibold" style={{ color: 'var(--sage)' }}>
                      {t(lang, `🎉 猜中啦！连胜 ${pictionary.streakCount} 轮`, `🎉 Guessed it! Streak ${pictionary.streakCount}`)}
                    </div>
                    <div className="font-serif-editorial text-xl font-bold">
                      {lang === 'zh' ? pictionary.wordZh : pictionary.wordEn}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                      {t(
                        lang,
                        `${pictionary.solvedByName ?? '对方'} 一眼看穿了你的灵魂画技！`,
                        `${pictionary.solvedByName ?? 'Partner'} nailed your masterpiece!`
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(12);
                        setTouchDrawUnlocked(true);
                        onPictionaryStart(true);
                      }}
                      className="flex-1 min-h-[42px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      {t(lang, '换我抽词画下一题 →', 'Draw Next Word →')}
                    </button>
                    {pictionaryStrokes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const drawer = members.find((m) => m.id === pictionary.drawerId);
                          const out = generatePictionaryReportPolaroid({
                            lang,
                            word: (lang === 'zh' ? pictionary.wordZh : pictionary.wordEn) ?? '',
                            drawerName: drawer?.nickname ?? t(lang, '画手', 'Artist'),
                            guesserName: pictionary.solvedByName ?? t(lang, '猜词搭档', 'Guesser'),
                            strokes: pictionaryStrokes,
                            guesses: pictionary.guesses.map((g) => ({
                              authorName: g.authorName,
                              text: g.text,
                              correct: g.correct,
                            })),
                            streakCount: pictionary.streakCount,
                          });
                          if (out) onOpenPolaroid(out);
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t(lang, '生成画手鉴定书', 'Verdict Card')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onPictionaryStop}
                      className="min-h-[42px] px-3 rounded-xl text-xs font-medium cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                    >
                      {t(lang, '结束并揭晓', 'End and reveal')}
                    </button>
                  </div>
                </div>
              ) : amDrawer ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                    >
                      {t(lang, '你是画手 · 别把字直接写出来哦', 'You are drawing')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPictionaryStart(true)}
                        className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)' }}
                      >
                        <RefreshCw className="w-3 h-3" />
                        {t(lang, '换词', 'Skip')}
                      </button>
                      <button
                        type="button"
                        onClick={onPictionaryStop}
                        className="min-h-[30px] px-2.5 rounded-full text-[11px] font-medium cursor-pointer"
                        style={{ color: 'var(--ink-faint)' }}
                      >
                        {t(lang, '退出', 'Stop')}
                      </button>
                    </div>
                  </div>
                  <div
                    className="rounded-2xl px-4 py-3 flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--sage)' }}
                  >
                    <div>
                      <div className="text-[11px]" style={{ color: 'var(--sage)' }}>
                        {t(lang, `题目（${pictionary?.categoryZh} · ${pictionary?.wordLengthZh} 个字）`, `Word (${pictionary?.categoryEn})`)}
                      </div>
                      <div className="font-serif-editorial text-2xl font-bold mt-0.5">
                        {lang === 'zh' ? pictionary?.wordZh : pictionary?.wordEn}
                      </div>
                    </div>
                    {!pictionary?.hintRevealed && pictionary && (
                      <button
                        type="button"
                        onClick={() => onPictionaryHint(pictionary.roundId)}
                        className="min-h-[34px] px-3 rounded-xl text-[11px] font-semibold cursor-pointer shrink-0"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
                      >
                        {t(lang, '给 TA 露首字', 'Give hint')}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--terracotta)' }}>
                      {t(
                        lang,
                        `${drawerMember?.nickname ?? '对方'} 正在画 · 提示：${pictionary?.categoryZh}（${pictionary?.wordLengthZh} 个字）`,
                        `${drawerMember?.nickname ?? 'Partner'} is drawing · Hint: ${pictionary?.categoryEn}`
                      )}
                    </span>
                    {!pictionary?.hintRevealed && pictionary && (
                      <button
                        type="button"
                        onClick={() => onPictionaryHint(pictionary.roundId)}
                        className="inline-flex items-center gap-1 min-h-[28px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer shrink-0"
                        style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                      >
                        <HelpCircle className="w-3 h-3" />
                        {t(lang, '求首字', 'Hint')}
                      </button>
                    )}
                  </div>
                  {pictionary?.hintRevealed && (
                    <p className="text-xs font-semibold" style={{ color: 'var(--sage)' }}>
                      {t(
                        lang,
                        `✨ 首字提示：「${pictionary.firstCharZh}…」`,
                        `✨ Starts with: "${pictionary.firstCharEn}..."`
                      )}
                    </p>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!pictionary || !guessDraft.trim()) return;
                      onPictionaryGuess(pictionary.roundId, guessDraft.trim());
                      setGuessDraft('');
                    }}
                    className="flex gap-2"
                  >
                    <label htmlFor={guessInputId} className="sr-only">
                      {t(lang, '输入你猜的词', 'Type your guess')}
                    </label>
                    <input
                      id={guessInputId}
                      type="text"
                      maxLength={32}
                      value={guessDraft}
                      onChange={(e) => setGuessDraft(e.target.value)}
                      placeholder={t(lang, '看下方画板，输入你猜的答案…', 'Watch the canvas and type your guess...')}
                      className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    />
                    <button
                      type="submit"
                      disabled={!guessDraft.trim()}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {t(lang, '猜!', 'Guess')}
                    </button>
                  </form>
                </div>
              )}

              {/* Live Guess Bubbles Feed */}
              {pictionary && pictionary.guesses.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {pictionary.guesses.slice(-6).map((g) => (
                    <span
                      key={g.id}
                      className="text-[11px] px-2.5 py-1 rounded-full"
                      style={{
                        backgroundColor: g.correct ? 'var(--sage-soft)' : 'var(--bg-muted)',
                        color: g.correct ? 'var(--sage)' : 'var(--ink-soft)',
                      }}
                    >
                      {g.authorName}：{g.text} {g.correct ? '✓' : ''}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
            {activeMode === 'free' && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-serif-editorial text-lg font-semibold flex items-center gap-2">
                      <Palette className="w-4 h-4" style={{ color: 'var(--sage)' }} />
                      {t(lang, '同屏接力画板', 'Co-op Doodle Canvas')}
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                      {t(
                        lang,
                        '落笔实时同步 · 自由涂鸦或四格接力画画',
                        'Live synced strokes — sketch freely together'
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
              </>
            )}

        {/* Drawing Canvas (Independent per mode! Clean blank paper for Pictionary, Scroll-Safe on Mobile!) */}
        {(() => {
          const isScrollGuardActive = canDrawOnActiveBoard && isTouchDevice && !touchDrawUnlocked;
          const isActivelyDrawable = canDrawOnActiveBoard && (!isTouchDevice || touchDrawUnlocked);
          return (
            <div
              className="relative rounded-2xl overflow-hidden shadow-inner transition-shadow"
              style={{
                backgroundColor: canvasBg,
                backgroundImage: DOT_GRID_BG,
                backgroundSize: '22px 22px',
                border:
                  isActivelyDrawable && isTouchDevice
                    ? '2px solid var(--sage)'
                    : '1px solid var(--border-warm)',
              }}
            >
              <TemplateUnderlay template={activeTemplate} lang={lang} />
              <canvas
                ref={canvasRef}
                role="img"
                aria-label={
                  activeBoard === 'pictionary'
                    ? t(lang, '你画我猜独立画板', 'Dedicated Pictionary canvas')
                    : t(lang, '双人同屏自由涂鸦画板', 'Shared free doodle canvas')
                }
                onPointerDown={isActivelyDrawable ? handlePointerDown : undefined}
                onPointerMove={isActivelyDrawable ? handlePointerMove : undefined}
                onPointerUp={isActivelyDrawable ? finishStroke : undefined}
                onPointerCancel={isActivelyDrawable ? finishStroke : undefined}
                className={`relative z-10 w-full aspect-[4/3] block ${
                  isActivelyDrawable ? 'cursor-crosshair touch-none' : 'touch-pan-y pointer-events-none'
                }`}
              />

              {/* Mobile Scroll-Safe Tap Shield: swiping scrolls smoothly with 0 stray marks; tapping once unlocks brush! */}
              {isScrollGuardActive && (
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={t(lang, '轻点开启画画，上下滑动可顺畅浏览页面', 'Tap to start drawing; swipe to scroll page')}
                  onPointerDown={(e) => {
                    tapStartRef.current = { x: e.clientX, y: e.clientY };
                  }}
                  onPointerCancel={() => {
                    tapStartRef.current = null;
                  }}
                  onPointerUp={(e) => {
                    const start = tapStartRef.current;
                    tapStartRef.current = null;
                    if (!start) return;
                    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 12) {
                      triggerHaptic(10);
                      setTouchDrawUnlocked(true);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setTouchDrawUnlocked(true);
                    }
                  }}
                  className="absolute inset-0 z-20 touch-pan-y flex flex-col items-center justify-end pb-3 px-3 cursor-pointer"
                >
                  <span
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold shadow-md backdrop-blur-sm"
                    style={{
                      backgroundColor: 'rgba(61, 91, 77, 0.92)',
                      color: '#FAF6EE',
                    }}
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>
                      {t(lang, '轻点此处开始画画（上下滑不误触）', 'Tap to draw · swipe to scroll')}
                    </span>
                  </span>
                </div>
              )}

              {/* Corner Toggle Pill when Touch Drawing is Unlocked -> 1-tap restore smooth page scrolling */}
              {canDrawOnActiveBoard && isTouchDevice && touchDrawUnlocked && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setTouchDrawUnlocked(false);
                  }}
                  className="absolute top-2 right-2 z-20 inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold shadow-sm cursor-pointer backdrop-blur-sm"
                  style={{
                    backgroundColor: 'rgba(34, 36, 34, 0.78)',
                    color: '#FAF6EE',
                  }}
                >
                  <Hand className="w-3 h-3" />
                  <span>{t(lang, '恢复滑动', 'Scroll')}</span>
                </button>
              )}

              {/* Read-only hint badge for Pictionary Guesser */}
              {activeBoard === 'pictionary' && isPicActive && !amDrawer && !pictionary?.solved && (
                <span
                  className="pointer-events-none absolute top-2 right-2 z-20 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                  style={{ backgroundColor: 'rgba(34,36,34,0.68)', color: '#FAF6EE' }}
                >
                  {t(lang, '观战中 · 滑动不误触', 'Watching · scroll safe')}
                </span>
              )}

              {boardRemoteCursor && (
                <div
                  className="pointer-events-none absolute z-10 transition-all duration-75 ease-out"
                  style={{
                    left: `${boardRemoteCursor.x * 100}%`,
                    top: `${boardRemoteCursor.y * 100}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                >
                  <span
                    className="block w-3.5 h-3.5 rounded-full ring-2 ring-white shadow-sm animate-pulse"
                    style={{ backgroundColor: boardRemoteCursor.color }}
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
                      style={{ backgroundColor: boardRemoteCursor.color }}
                    />
                    {boardRemoteCursor.authorName}
                  </span>
                </div>
              )}

              {localStrokes.length === 0 && !boardRemoteCursor && !isScrollGuardActive && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="text-xs px-3.5 py-1.5 rounded-full bg-[#FCF9F4]/90 text-[#57534B]">
                    {activeBoard === 'pictionary' && !canDrawOnActiveBoard
                      ? isPicActive && !amDrawer
                        ? t(lang, '等待对方落笔…', 'Waiting for their first stroke...')
                        : t(lang, '点上方按钮抽词开始，自由画板的画不会被清空', 'Tap above to start — your Free Doodle stays safe')
                      : t(lang, '用手指或鼠标轻轻画第一笔吧', 'Draw the first stroke with finger or mouse')}
                  </span>
                </div>
              )}
            </div>
          );
        })()}

        {/* Compact 2-Row Touch-Friendly Brush Toolbar (Hidden for Pictionary Guesser / Idle!) */}
        {canDrawOnActiveBoard && (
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
        )}

        {/* Caption + Pin & Save Postcard (Free Doodle Only!) */}
        {activeMode === 'free' && (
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
        )}
      </section>
        </>
      )}

      {/* Unified Cork/Note Wall (Shows Today's Fresh Notes/Medals by default; older items auto-archived in Memory tab!) */}
      {activeMode !== 'pictionary' && (() => {
        const cutoff = Date.now() - 24 * 3600 * 1000;
        const freshNotes = wallNotes.filter((n) => n.createdAt >= cutoff);
        const archivedCount = wallNotes.length - freshNotes.length;
        const displayedWallNotes = showArchivedWall || freshNotes.length === 0 ? wallNotes : freshNotes;
        return (
      <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="space-y-0.5">
            <h3 className="font-serif-editorial text-base font-semibold">
              {t(lang, `今日钉子板（${freshNotes.length}）`, `Today’s Pin Wall (${freshNotes.length})`)}
            </h3>
            <p className="text-xs" style={{ color: 'var(--ink-faint)' }}>
              {t(
                lang,
                '这里展示近 24 小时新钉上的画作与奖牌，更早的作品均完整保留在「记忆」拍立得墙（随角落 90 天静默周期保存）',
                'Shows sketches & medals from the last 24h; all earlier works stay in the Memory Polaroid wall (90-day quiet window)'
              )}
            </p>
          </div>
          {archivedCount > 0 && freshNotes.length > 0 && (
            <button
              type="button"
              onClick={() => setShowArchivedWall((v) => !v)}
              className="min-h-[34px] px-2.5 rounded-full text-xs font-medium cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
            >
              {showArchivedWall
                ? t(lang, '只看今天', 'Today only')
                : t(lang, `含往日 ${archivedCount} 张`, `+${archivedCount} archived`)}
            </button>
          )}
        </div>

        {wallNotes.length === 0 ? (
          <div
            className="rounded-2xl p-6 text-center text-xs"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
          >
            {t(
              lang,
              '钉子板还空着呢，画点什么钉上来，或赢一局五子棋领走第一枚奖牌吧',
              'The board is empty — pin a sketch or win a Gomoku round for your first medal'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {displayedWallNotes.map((note) => {
              const confirmingDelete = confirmDeleteId === note.id;
              return (
                <article
                  key={note.id}
                  className="rounded-2xl p-3 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    border: `1px solid ${note.trophy ? 'rgba(191,143,62,0.45)' : 'var(--border-warm)'}`,
                  }}
                >
                  {note.trophy?.kind === 'gomoku' ? (
                    <MiniGomokuTrophyCard trophy={note.trophy} lang={lang} />
                  ) : (
                    <MiniNoteCanvas
                      strokes={note.strokes}
                      bg={canvasBg}
                      template={note.template}
                      lang={lang}
                    />
                  )}
                  {(note.caption || note.trophy) && (
                    <p className="text-xs leading-relaxed font-medium px-0.5">
                      {note.trophy?.kind === 'gomoku'
                        ? t(
                            lang,
                            note.caption || `${note.trophy.medalEmoji} ${note.trophy.winnerName} 赢下第 ${note.trophy.winNumber} 局五子棋 · 获得「${note.trophy.prizeZh}」`,
                            `${note.trophy.medalEmoji} ${note.trophy.winnerName} won Gomoku #${note.trophy.winNumber} · “${note.trophy.prizeEn}”`
                          )
                        : note.caption}
                    </p>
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
                          if (note.trophy?.kind === 'gomoku') {
                            const out = generateGomokuTrophyPolaroid({
                              lang,
                              winnerName: note.trophy.winnerName,
                              medalEmoji: note.trophy.medalEmoji,
                              prizeTitle: t(lang, note.trophy.prizeZh, note.trophy.prizeEn),
                              winNumber: note.trophy.winNumber,
                              scoreText: note.trophy.scoreText,
                              board: note.trophy.board,
                              winningLine: note.trophy.winningLine,
                              createdAt: note.createdAt,
                            });
                            if (out) onOpenPolaroid(out);
                            return;
                          }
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
                        aria-label={t(lang, '预览保存拍立得', 'Preview Polaroid')}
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
        );
      })()}
    </div>
  );
}
