import { useState } from 'react';
import { canDirectResetGomoku } from '@shared/gomoku';
import { t } from '@shared/i18n';
import type { GomokuResetAction, GomokuState, Lang, RoomMember } from '@shared/protocol';
import { triggerHaptic } from '@web/lib/storage';
import { Check, RefreshCw, Share2, Sparkles, Trophy } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

const SIZE = 11;
const STAR_POINTS = new Set([2 * SIZE + 2, 2 * SIZE + 8, 5 * SIZE + 5, 8 * SIZE + 2, 8 * SIZE + 8]);

interface GomokuPanelProps {
  lang: Lang;
  gomoku: GomokuState | null;
  members: RoomMember[];
  selfId: string;
  onMove: (index: number) => void;
  onReset: (swapFirst?: boolean, action?: GomokuResetAction) => void;
}

export function GomokuPanel({
  lang,
  gomoku,
  members,
  selfId,
  onMove,
  onReset,
}: GomokuPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedCallout, setCopiedCallout] = useState(false);

  const handleCopyCallout = async () => {
    const url = window.location.href.split('?')[0];
    let text: string;
    if (gomoku && gomoku.winner !== 0 && gomoku.winner !== 3) {
      const iWon = winnerMember?.id === selfId;
      const prizeZh = gomoku.lastPrize?.prizeZh ?? '金色暖阳奖牌';
      const prizeEn = gomoku.lastPrize?.prizeEn ?? 'Golden Sunburst Medal';
      text =
        lang === 'zh'
          ? iWon
            ? `我刚在 TwoNook 五子棋五子连珠，领走了「${prizeZh}」🏅 敢不敢点进来复仇一局 → ${url}`
            : `这局五子棋算你赢啦！奖牌已经钉上钉子板，点进来再来一局 → ${url}`
          : iWon
          ? `Five in a row on TwoNook! Just won "${prizeEn}" 🏅 Ready for a rematch? → ${url}`
          : `You got me on Gomoku! Your medal is pinned on the board — rematch? → ${url}`;
    } else {
      const moves = gomoku?.moveCount ?? 1;
      text =
        lang === 'zh'
          ? `我在 TwoNook 五子棋刚落完第 ${moves} 手，轮到你来接招啦 → ${url}`
          : `I just played move #${moves} in our TwoNook Gomoku game — your turn! → ${url}`;
    }
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(12);
      setCopiedCallout(true);
      window.setTimeout(() => setCopiedCallout(false), 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  const board = gomoku?.board ?? Array<number>(SIZE * SIZE).fill(0);
  const p1 = members.find((m) => m.id === (gomoku?.player1Id ?? selfId)) ?? members[0];
  const p2 =
    members.find((m) => m.id === gomoku?.player2Id) ??
    members.find((m) => m.id !== p1?.id) ??
    null;

  const myStone: 1 | 2 =
    !gomoku
      ? 1
      : gomoku.player1Id === selfId
      ? 1
      : gomoku.player2Id === selfId || !gomoku.player2Id
      ? 2
      : 1;

  const isEmptyBoard = !gomoku || (gomoku.winner === 0 && gomoku.moveCount === 0);
  const isMyTurn = isEmptyBoard ? true : gomoku.winner === 0 && gomoku.turn === myStone;
  const winSet = new Set(gomoku?.winningLine ?? []);

  const score1 = (p1 && gomoku?.scores?.[p1.id]) || 0;
  const score2 = (p2 && gomoku?.scores?.[p2.id]) || 0;

  const winnerMember =
    gomoku?.winner === 1 ? p1 : gomoku?.winner === 2 ? p2 : null;

  const canDirectReset = canDirectResetGomoku(gomoku, selfId, members.length);
  const resetProposal = gomoku && gomoku.winner === 0 ? gomoku.resetProposal ?? null : null;
  const iProposedReset = Boolean(resetProposal && resetProposal.byId === selfId);
  const partnerProposedReset = Boolean(resetProposal && resetProposal.byId !== selfId);
  const proposerName =
    resetProposal?.byName ||
    members.find((m) => m.id === resetProposal?.byId)?.nickname ||
    t(lang, '对方', 'Partner');

  const handleCellClick = (idx: number) => {
    if (!isMyTurn || board[idx] !== 0) return;
    triggerHaptic(12);
    onMove(idx);
  };

  return (
    <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
      {/* Header + Scoreboard */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif-editorial text-lg font-semibold">
            {t(lang, '窗台温柔五子棋', 'Cozy 11×11 Gomoku')}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '支持实时对弈与错峰慢下，走完一步就能先忙别的', 'Play live or async — make a move anytime, no clock')}
          </p>
        </div>
        {(score1 > 0 || score2 > 0) && (
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums shrink-0"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)' }}
          >
            <Trophy className="w-3.5 h-3.5" style={{ color: 'var(--amber)' }} />
            <span>{score1}</span>
            <span style={{ color: 'var(--ink-faint)' }}>:</span>
            <span>{score2}</span>
          </div>
        )}
      </div>

      {/* Player Turn Indicator Cards */}
      <div className="grid grid-cols-2 gap-2">
        {[
          {
            stone: 1 as const,
            member: p1,
            color: '#3D5B4D',
            label: isEmptyBoard ? t(lang, '随时可先落子', 'Can open anytime') : t(lang, '青玉先手', 'Sage · 1st'),
            active: !isEmptyBoard && Boolean(gomoku && gomoku.winner === 0 && gomoku.turn === 1),
          },
          {
            stone: 2 as const,
            member: p2,
            color: '#B85C3B',
            label: isEmptyBoard ? t(lang, '随时可先落子', 'Can open anytime') : t(lang, '暖陶后手', 'Clay · 2nd'),
            active: !isEmptyBoard && Boolean(gomoku && gomoku.winner === 0 && gomoku.turn === 2),
          },
        ].map(({ stone, member, color, label, active }) => (
          <div
            key={stone}
            className="flex items-center gap-2 p-2.5 rounded-2xl transition-all"
            style={{
              backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-muted)',
              border: `1.5px solid ${active ? color : 'transparent'}`,
            }}
          >
            <span
              className="w-4 h-4 rounded-full shrink-0 shadow-sm"
              style={{
                background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.45), ${color} 68%)`,
              }}
              aria-hidden="true"
            />
            {member && <AvatarIcon avatar={member.avatar} size={24} />}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate">
                {member?.nickname ?? t(lang, '等待对方入座', 'Waiting +1')}
              </div>
              <div className="text-[11px] truncate" style={{ color: active ? color : 'var(--ink-faint)' }}>
                {active
                  ? member?.id === selfId
                    ? t(lang, '轮到你落子啦', 'Your turn!')
                    : t(lang, '等待对方落子', 'Their turn')
                  : label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Winner Celebration & Medal Prize Banner */}
      {gomoku && gomoku.winner !== 0 && (
        <div
          role="status"
          className="rounded-2xl p-3.5 space-y-2.5"
          style={{ backgroundColor: 'var(--terracotta-soft)', border: '1.5px solid var(--terracotta)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xl leading-none shrink-0" aria-hidden="true">
                {gomoku.winner === 3 ? '🤝' : gomoku.lastPrize?.medalEmoji ?? '🏅'}
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--ink)' }}>
                  {gomoku.winner === 3
                    ? t(lang, '棋逢对手，这局势均力敌平局啦！', 'A cozy draw — evenly matched!')
                    : winnerMember?.id === selfId
                    ? t(lang, '五子连珠！这一局你赢啦 🎉', 'Five in a row — you won! 🎉')
                    : t(lang, `五子连珠！「${winnerMember?.nickname ?? '对方'}」拿下这局 🎉`, `Five in a row — ${winnerMember?.nickname ?? 'Partner'} wins! 🎉`)}
                </div>
                {gomoku.winner !== 3 && gomoku.lastPrize && (
                  <div className="text-[11px] font-medium leading-snug mt-0.5" style={{ color: 'var(--terracotta)' }}>
                    {t(
                      lang,
                      `颁发奖品：${gomoku.lastPrize.prizeZh}`,
                      `Prize awarded: ${gomoku.lastPrize.prizeEn}`
                    )}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                onReset(true);
              }}
              className="min-h-[34px] px-3 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
            >
              {t(lang, '再来一局', 'Play again')}
            </button>
          </div>
          {gomoku.winner !== 3 && gomoku.lastPrize && (
            <div
              className="text-[11px] px-2.5 py-1.5 rounded-xl flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t(
                  lang,
                  '这枚荣誉奖牌与棋盘战绩已自动钉在下方「窗台纸条墙（钉子板）」留念！',
                  'This medal & winning board have been automatically pinned to the Note Wall below!'
                )}
              </span>
            </div>
          )}
          {gomoku.winner !== 3 && (
            <button
              type="button"
              onClick={handleCopyCallout}
              className="w-full min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: copiedCallout ? 'var(--sage-fill)' : 'var(--bg-card)',
                color: copiedCallout ? 'var(--on-sage)' : 'var(--terracotta)',
                border: '1px solid var(--border-warm)',
              }}
            >
              {copiedCallout ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>
                {copiedCallout
                  ? t(lang, '话术已复制 ✓ 去粘贴发给 TA', 'Copied ✓ Paste in chat')
                  : winnerMember?.id === selfId
                  ? t(lang, '复制一句，炫耀奖牌喊 TA 来复仇', 'Brag & challenge them to a rematch')
                  : t(lang, '复制一句，喊 TA 再来一局', 'Copy 1-tap rematch invite')}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Mutual-consent mid-game reset banner */}
      {partnerProposedReset && (
        <div
          role="status"
          data-testid="gomoku-reset-consent-banner"
          className="rounded-2xl p-3.5 space-y-2.5"
          style={{ backgroundColor: 'var(--terracotta-soft)', border: '1.5px solid var(--terracotta)' }}
        >
          <div>
            <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              {t(
                lang,
                `「${proposerName}」想重新开一局，同意吗？`,
                `${proposerName} wants to restart this game — agree?`
              )}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '点「同意重开」才会清空当前棋盘；点「继续下完」保持原局不变',
                'Board only resets if you agree — otherwise play continues'
              )}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setConfirmReset(false);
                onReset(undefined, 'cancel');
              }}
              className="min-h-[34px] px-3 rounded-xl text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)', border: '1px solid var(--border-warm)' }}
            >
              {t(lang, '继续下完', 'Keep playing')}
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(14);
                setConfirmReset(false);
                onReset(true, 'accept');
              }}
              className="min-h-[34px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
            >
              {t(lang, '同意重开', 'Agree & restart')}
            </button>
          </div>
        </div>
      )}

      {iProposedReset && (
        <div
          role="status"
          data-testid="gomoku-reset-waiting-banner"
          className="rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--sage-border, rgba(61,91,77,0.22))' }}
        >
          <span className="text-xs leading-snug" style={{ color: 'var(--ink)' }}>
            {t(
              lang,
              '已向对方申请重开，等 TA 同意后才会清空棋盘',
              'Restart requested — waiting for your partner to agree'
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setConfirmReset(false);
              onReset(undefined, 'cancel');
            }}
            className="min-h-[32px] px-2.5 rounded-xl text-xs font-medium shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)', border: '1px solid var(--border-warm)' }}
          >
            {t(lang, '取消申请', 'Cancel')}
          </button>
        </div>
      )}

      {/* 11x11 Warm Wood Board (generous touch targets on 390px mobile!) */}
      <div
        className="w-full max-w-[380px] mx-auto aspect-square rounded-2xl p-2 sm:p-3 relative select-none touch-manipulation shadow-inner"
        style={{
          backgroundColor: '#E8D8BE',
          border: '1.5px solid rgba(120, 88, 52, 0.35)',
        }}
      >
        <div className="w-full h-full grid grid-cols-11 grid-rows-11 relative">
          {board.map((cell, idx) => {
            const row = Math.floor(idx / SIZE);
            const col = idx % SIZE;
            const isLast = gomoku?.lastMove === idx;
            const isWinCell = winSet.has(idx);
            const isStar = STAR_POINTS.has(idx);
            const canPlace = isMyTurn && cell === 0;

            return (
              <button
                key={idx}
                type="button"
                disabled={!canPlace && cell === 0}
                onClick={() => handleCellClick(idx)}
                aria-label={`${row + 1}-${col + 1}`}
                className={`relative flex items-center justify-center p-0 border-0 bg-transparent focus:outline-none ${
                  canPlace ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {/* Horizontal grid line */}
                <span
                  aria-hidden="true"
                  className="absolute h-[1px] pointer-events-none"
                  style={{
                    backgroundColor: 'rgba(104, 76, 46, 0.45)',
                    left: col === 0 ? '50%' : 0,
                    right: col === SIZE - 1 ? '50%' : 0,
                    top: '50%',
                  }}
                />
                {/* Vertical grid line */}
                <span
                  aria-hidden="true"
                  className="absolute w-[1px] pointer-events-none"
                  style={{
                    backgroundColor: 'rgba(104, 76, 46, 0.45)',
                    top: row === 0 ? '50%' : 0,
                    bottom: row === SIZE - 1 ? '50%' : 0,
                    left: '50%',
                  }}
                />
                {/* Star point dot */}
                {isStar && cell === 0 && (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full pointer-events-none z-0"
                    style={{ backgroundColor: 'rgba(104, 76, 46, 0.55)' }}
                  />
                )}
                {/* Stone */}
                {cell !== 0 && (
                  <span
                    className={`w-[82%] h-[82%] rounded-full z-10 shadow-sm transition-transform ${
                      isWinCell ? 'scale-105 ring-2 ring-[#F6D07A]' : ''
                    }`}
                    style={{
                      background:
                        cell === 1
                          ? 'radial-gradient(circle at 32% 28%, #6D9783, #314C3F 72%)'
                          : 'radial-gradient(circle at 32% 28%, #E39575, #A44D2E 72%)',
                    }}
                  >
                    {isLast && (
                      <span
                        className="block w-2 h-2 rounded-full mx-auto mt-[calc(50%-4px)]"
                        style={{ backgroundColor: '#FCF9F4', opacity: 0.9 }}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
          {gomoku && gomoku.moveCount > 0
            ? t(lang, `已落子 ${gomoku.moveCount} 手`, `${gomoku.moveCount} moves played`)
            : score1 > 0 || score2 > 0
            ? t(
                lang,
                `空盘随时开局 · 双方谁先点都可以${p1 ? `（也可以让 ${p1.nickname} 先走）` : ''}`,
                `Empty board — either player can open anytime${p1 ? ` (or let ${p1.nickname} go first)` : ''}`
              )
            : t(lang, '空盘随时开局 · 双方谁先落子都可以', 'Empty board — either player can tap any spot to start')}
        </span>

        <div className="flex items-center gap-1.5">
          {gomoku && gomoku.moveCount > 0 && gomoku.winner === 0 && !isMyTurn && (
            <button
              type="button"
              onClick={handleCopyCallout}
              className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-95"
              style={{
                backgroundColor: copiedCallout ? 'var(--sage-fill)' : 'var(--terracotta-soft)',
                color: copiedCallout ? 'var(--on-sage)' : 'var(--terracotta)',
              }}
            >
              {copiedCallout ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedCallout ? t(lang, '已复制 ✓', 'Copied ✓') : t(lang, '喊 TA 接招', 'Nudge turn')}</span>
            </button>
          )}

          {gomoku && gomoku.moveCount > 0 && gomoku.winner === 0 && !resetProposal && (
            !confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-xl text-xs font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {canDirectReset
                  ? t(lang, '重新开局', 'New game')
                  : t(lang, '申请重开', 'Request restart')}
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[34px] px-2.5 rounded-xl text-xs font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                >
                  {t(lang, '取消', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(12);
                    setConfirmReset(false);
                    onReset(true, canDirectReset ? undefined : 'request');
                  }}
                  className="min-h-[34px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                >
                  {canDirectReset
                    ? t(lang, '确认重开', 'Confirm')
                    : t(lang, '发送重开申请', 'Send request')}
                </button>
              </div>
            )
          )}
        </div>
      </div>
    </section>
  );
}
