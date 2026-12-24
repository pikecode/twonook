import type { CapsuleReply, TimeCapsule } from './protocol';

export interface CapsuleViewerStatus {
  arrivedReplies: CapsuleReply[];
  inTransitReplies: CapsuleReply[];
  partnerInTransitReply: CapsuleReply | null;
  waitingForMySeal: boolean;
  waitingForMyReply: boolean;
  /** True when the latest arrived correspondence item is a reply (vs initial letter). */
  latestIsReply: boolean;
  needsAttention: boolean;
  totalArrivedCount: number;
}

/**
 * Pure correspondence state calculator shared between Worker (/internal/meta)
 * and Web UI (TimeCapsuleCard, RoomView, NextActionBanner).
 */
export function getCapsuleStatusForViewer(
  capsule: TimeCapsule,
  viewerId: string
): CapsuleViewerStatus {
  const replies = capsule.replies ?? [];
  const arrivedReplies = replies.filter((r) => r.unlocked);
  const inTransitReplies = replies.filter((r) => !r.unlocked);
  const partnerInTransitReply =
    inTransitReplies.find((r) => r.authorId !== viewerId) ?? null;

  const waitingForMySeal =
    !capsule.unlocked &&
    capsule.sealedIds.length > 0 &&
    !capsule.sealedIds.includes(viewerId);

  let waitingForMyReply = false;
  let latestIsReply = false;

  if (capsule.unlocked) {
    if (arrivedReplies.length > 0) {
      const lastArrived = arrivedReplies[arrivedReplies.length - 1];
      latestIsReply = true;
      if (lastArrived.authorId !== viewerId) {
        const viewerHasPendingReplyAfter = inTransitReplies.some(
          (r) => r.authorId === viewerId && r.createdAt >= lastArrived.createdAt
        );
        waitingForMyReply = !viewerHasPendingReplyAfter;
      }
    } else {
      const hasPartnerOriginal = Object.keys(capsule.letters).some(
        (id) => id !== viewerId
      );
      if (hasPartnerOriginal) {
        const viewerHasPendingReply = inTransitReplies.some(
          (r) => r.authorId === viewerId
        );
        waitingForMyReply = !viewerHasPendingReply;
      }
    }
  }

  const totalArrivedCount =
    (capsule.unlocked ? Object.keys(capsule.letters).length : 0) +
    arrivedReplies.length;

  return {
    arrivedReplies,
    inTransitReplies,
    partnerInTransitReply,
    waitingForMySeal,
    waitingForMyReply,
    latestIsReply,
    needsAttention: waitingForMySeal || waitingForMyReply,
    totalArrivedCount,
  };
}

export function hasCapsuleNeedingAttention(
  capsules: TimeCapsule[],
  viewerId: string
): boolean {
  return capsules.some((c) => getCapsuleStatusForViewer(c, viewerId).needsAttention);
}

export function countUnlockedCapsuleEntries(capsules: TimeCapsule[]): number {
  return capsules.reduce(
    (acc, c) =>
      acc +
      (c.unlocked ? 1 : 0) +
      (c.replies?.filter((r) => r.unlocked).length ?? 0),
    0
  );
}
