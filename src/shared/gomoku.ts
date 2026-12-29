import type { GomokuResetAction, GomokuState } from './protocol';

export const GOMOKU_BOARD_CELLS = 121;

export function canDirectResetGomoku(
  game: GomokuState | null | undefined,
  memberId: string,
  memberCount: number
): boolean {
  if (!game) return true;
  if (game.winner !== 0) return true;
  if (game.moveCount === 0) return true;
  if (memberCount < 2) return true;
  if (game.moveCount === 1 && game.player1Id === memberId) return true;
  return false;
}

export interface ResolveGomokuResetInput {
  prev: GomokuState | null | undefined;
  memberId: string;
  memberName: string;
  memberIds: string[];
  swapFirst?: boolean;
  action?: GomokuResetAction;
  now: number;
  nextGameId: string;
}

export type ResolveGomokuResetResult =
  | { kind: 'noop' }
  | { kind: 'reset'; next: GomokuState }
  | { kind: 'proposed'; next: GomokuState }
  | { kind: 'cancelled'; next: GomokuState };

/**
 * Resolves a Gomoku reset request with server-authoritative mutual consent:
 * - Finished games, empty boards, solo rooms, or opener's very first move can reset immediately.
 * - Ongoing 2-player games require the other player to accept before wiping the board.
 * - Proposer can never self-approve; either player can cancel/decline a pending proposal.
 */
export function resolveGomokuReset({
  prev,
  memberId,
  memberName,
  memberIds,
  swapFirst,
  action,
  now,
  nextGameId,
}: ResolveGomokuResetInput): ResolveGomokuResetResult {
  if (action === 'cancel') {
    if (!prev?.resetProposal) return { kind: 'noop' };
    return {
      kind: 'cancelled',
      next: {
        ...prev,
        resetProposal: null,
        updatedAt: now,
      },
    };
  }

  const direct = canDirectResetGomoku(prev, memberId, memberIds.length);
  const partnerAccepting = Boolean(
    prev &&
      prev.winner === 0 &&
      prev.resetProposal &&
      prev.resetProposal.byId !== memberId &&
      action !== 'request'
  );

  if (direct || partnerAccepting) {
    const shouldSwap = partnerAccepting
      ? Boolean(prev?.resetProposal?.swapFirst ?? swapFirst)
      : Boolean(swapFirst);
    const p1 =
      shouldSwap && prev?.player2Id && memberIds.includes(prev.player2Id)
        ? prev.player2Id
        : prev?.player1Id && memberIds.includes(prev.player1Id)
        ? prev.player1Id
        : memberId;
    const p2 = memberIds.find((id) => id !== p1) ?? null;

    return {
      kind: 'reset',
      next: {
        gameId: nextGameId,
        board: Array<number>(GOMOKU_BOARD_CELLS).fill(0),
        player1Id: p1,
        player2Id: p2,
        turn: 1,
        lastMove: null,
        winner: 0,
        winningLine: [],
        moveCount: 0,
        scores: prev?.scores ?? {},
        resetProposal: null,
        updatedAt: now,
      },
    };
  }

  // Ongoing 2-player game without partner consent yet:
  // If this was an explicit 'accept' for a stale/cancelled proposal, do not reset or create a new proposal.
  if (!prev || action === 'accept') {
    return { kind: 'noop' };
  }

  return {
    kind: 'proposed',
    next: {
      ...prev,
      resetProposal: {
        byId: memberId,
        byName: memberName,
        swapFirst: Boolean(swapFirst),
        at: now,
      },
      updatedAt: now,
    },
  };
}
