import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generateCozyPassphrase,
  isSession,
  maskEmail,
  normalizeEmail,
  normalizeRecovery,
  personalName,
  personalSeatStatus,
  validPassword,
} from '../src/shared/personalKey.ts';
import {
  hasCompleteDay7Window,
  hasCompleteWindow,
  isDay7ReturnInWindow,
  isReturnInWindow,
} from '../src/shared/returnWindow.ts';
import { buildAnniversaryIcsContent, buildCapsuleIcsContent } from '../src/web/lib/calendarExport.ts';
import {
  classifyMicError,
  detectClientEnv,
  getCameraPermissionGuide,
  getMicPermissionGuide,
} from '../src/web/lib/mediaPermissions.ts';
import { getPwaInstallSteps } from '../src/web/lib/pwaInstall.ts';
import { APP_VERSION as VERSION_ONLY } from '../src/shared/version.ts';
import { APP_VERSION as CHANGELOG_VERSION, CHANGELOG_RELEASES } from '../src/shared/changelog.ts';
import { importWithRetry } from '../src/web/lib/lazyRetry.ts';
import { base64ToUint8Array, normalizeMimeType } from '../src/worker/roomMedia.ts';
import {
  base64UrlDecode,
  base64UrlEncode,
  buildVapidAuthHeader,
  encryptWebPushPayload,
  generateVapidKeyPair,
  isValidPushSubscription,
} from '../src/worker/webPush.ts';
import {
  DAILY_EXCHANGE_PROMPTS,
  getDailyExchangePrompt,
  maskDailyExchangesForViewer,
} from '../src/shared/dailyExchange.ts';
import { getNudgesForVibe, MOODS } from '../src/shared/i18n.ts';
import {
  countUnlockedCapsuleEntries,
  getCapsuleStatusForViewer,
  hasCapsuleNeedingAttention,
} from '../src/shared/capsule.ts';
import { IDLE_PRESENCE_MS, resolvePresenceState } from '../src/shared/presence.ts';
import { getPromptsByPack } from '../src/shared/prompts.ts';
import {
  availableQuizQuestions,
  eligibleQuizPacksForVibe,
  getQuizPackById,
  pickRandomUnseenQuizQuestionIds,
  resolveQuizPack,
} from '../src/shared/quizzes.ts';
import { availableWords, getPictionaryWordById } from '../src/shared/pictionaryWords.ts';
import { inSeason, roomTheme, seasonalSound, seasonFor } from '../src/shared/season.ts';
import {
  computeCompanionMilestones,
  computeDaysTogether,
  evaluateAnniversaries,
  isValidIsoDate,
} from '../src/shared/milestones.ts';
import { getLove36ByStage, LOVE36_QUESTIONS } from '../src/shared/love36.ts';
import { checkHallwayTextSafety } from '../src/shared/safety.ts';
import { clampWallNoteStrokes, detectGomokuWin, GOMOKU_SIZE } from '../src/worker/roomGames.ts';
import { canDirectResetGomoku, resolveGomokuReset } from '../src/shared/gomoku.ts';
import { appendCoexistingDevice, countTrustedEnvironments } from '../src/shared/seatDevices.ts';
import { evaluateThrottle } from '../src/worker/hallwayFeedback.ts';
import { hasSeatCredential, mergeVault, reconcileVault } from '../src/worker/vault.ts';

test('personalKey: name, password, recovery, and session validation', () => {
  assert.equal(personalName('  MilkTea_01 '), 'MilkTea_01');
  assert.equal(personalName('角落_小窗'), '角落_小窗');
  assert.equal(personalName('a'), '');
  assert.equal(personalName('bad name with space'), '');

  assert.equal(validPassword('milktea', '123456789012'), false); // digits only
  assert.equal(validPassword('milktea', 'aaaaaaaaaaaa'), false); // < 4 unique chars
  assert.equal(validPassword('milktea_long1', 'milktea_long1'), false); // equals name
  assert.equal(validPassword('milktea', '1234567'), false); // < 8 chars
  assert.equal(validPassword('milktea', 'password'), false); // weak blocklist
  assert.equal(validPassword('milktea', 'quiet-rain-2026'), true);
  assert.equal(validPassword('小团子', '橘猫-热茶-星星'), true); // kid-friendly 3-word cozy phrase

  // Email normalization & masking
  assert.equal(normalizeEmail('  Peak@TwoNook.COM '), 'peak@twonook.com');
  assert.equal(normalizeEmail('not-an-email'), '');
  assert.equal(maskEmail('peakom@qq.com'), 'p***m@qq.com');
  assert.equal(maskEmail('ab@qq.com'), 'a***@qq.com');

  // Generated kid-friendly 3-word phrases always satisfy validPassword
  for (let i = 0; i < 12; i++) {
    const zhPhrase = generateCozyPassphrase('zh');
    const enPhrase = generateCozyPassphrase('en');
    assert.equal(zhPhrase.split('-').length, 3);
    assert.equal(enPhrase.split('-').length, 3);
    assert.equal(validPassword('小团子', zhPhrase), true);
    assert.equal(validPassword('kiddo', enPhrase), true);
  }

  const validCode = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718';
  assert.equal(normalizeRecovery(validCode.match(/.{4}/g).join('-').toUpperCase()), validCode);
  assert.equal(normalizeRecovery('ABCD-EFGH'), '');

  assert.equal(isSession(`K.${'a'.repeat(16)}.${'b'.repeat(64)}`), true);
  assert.equal(isSession('ABCD-EFGH'), false);
});

test('personalSeatStatus: distinguishes conflict, failure, missing index, missing room, and verified', () => {
  assert.equal(personalSeatStatus({ ok: true, conflicts: ['room1234'], ids: ['room1234'] }, 'room1234'), 'conflict');
  assert.equal(personalSeatStatus({ ok: true, failed: ['room1234'], ids: ['room1234'] }, 'room1234'), 'unchecked');
  assert.equal(personalSeatStatus({ ok: false, error: 'NETWORK' }, 'room1234'), 'unchecked');
  assert.equal(personalSeatStatus({ ok: true, ids: ['other123'] }, 'room1234'), 'missing');
  assert.equal(personalSeatStatus({ ok: true, ids: ['room1234'], rooms: [] }, 'room1234'), 'unchecked');
  assert.equal(
    personalSeatStatus(
      { ok: true, ids: ['room1234'], rooms: [{ roomId: 'room1234', seatToken: 'tok-1234567890', lastVisitedAt: 1 }] },
      'room1234'
    ),
    'verified'
  );
});

test('returnWindow: UTC+8 20h-48h return window and complete day maturity', () => {
  const HOUR = 3_600_000;
  assert.equal(isReturnInWindow(19.99 * HOUR), false);
  assert.equal(isReturnInWindow(20 * HOUR), true);
  assert.equal(isReturnInWindow(47.99 * HOUR), true);
  assert.equal(isReturnInWindow(48 * HOUR), false);

  // Day 2026-12-15 ends at 2026-12-16T00:00+08:00; +48h => 2026-12-18T00:00+08:00
  const justBefore = Date.parse('2026-12-17T23:59:59+08:00');
  const exact = Date.parse('2026-12-18T00:00:00+08:00');
  assert.equal(hasCompleteWindow('2026-12-15', justBefore), false);
  assert.equal(hasCompleteWindow('2026-12-15', exact), true);
});

test('safety: hallway filter blocks URLs, contact handles, and phone numbers while allowing cozy text', () => {
  assert.equal(checkHallwayTextSafety('今晚有点下雨，一起听会儿雨声吗？').ok, true);
  assert.equal(checkHallwayTextSafety('来 https://example.com 找我').ok, false);
  assert.equal(checkHallwayTextSafety('加微 abc_12345 聊天').ok, false);
  assert.equal(checkHallwayTextSafety('打我电话 13800138000').ok, false);
});

test('roomGames: Gomoku 4-direction win detection and wall note stroke clamping', () => {
  const mkBoard = () => Array(GOMOKU_SIZE * GOMOKU_SIZE).fill(0);

  // Horizontal win
  const h = mkBoard();
  for (let c = 2; c <= 6; c++) h[3 * GOMOKU_SIZE + c] = 1;
  assert.deepEqual(detectGomokuWin(h, 3 * GOMOKU_SIZE + 4, 1), [35, 36, 37, 38, 39]);

  // Anti-diagonal win
  const d = mkBoard();
  for (let i = 0; i < 5; i++) d[(2 + i) * GOMOKU_SIZE + (8 - i)] = 2;
  assert.equal(detectGomokuWin(d, 4 * GOMOKU_SIZE + 6, 2).length, 5);

  // Only 4 in a row => no win
  const four = mkBoard();
  for (let r = 0; r < 4; r++) four[r * GOMOKU_SIZE] = 1;
  assert.deepEqual(detectGomokuWin(four, 0, 1), []);

  // Out-of-bounds index => safe empty result
  assert.deepEqual(detectGomokuWin(four, -1, 1), []);
  assert.deepEqual(detectGomokuWin(four, 999, 1), []);

  // Stroke clamping bounds oversized stroke payloads while keeping endpoints intact
  const hugeStrokes = Array.from({ length: 180 }, (_, idx) => ({
    id: `s-${idx}`,
    authorId: 'member123456',
    color: '#4D6D5E',
    width: 3,
    eraser: false,
    points: Array.from({ length: 600 }, (_, p) => ({ x: p / 600, y: 0.5 })),
  }));
  const clamped = clampWallNoteStrokes(hugeStrokes);
  assert.ok(clamped.length <= 160);
  const totalPts = clamped.reduce((acc, s) => acc + s.points.length, 0);
  assert.ok(totalPts <= 8000);
  assert.ok(clamped.every((s) => s.points.length <= 400));
});

test('hallwayFeedback: sliding-window throttle enforces cap and expires old hits', () => {
  const t0 = 1_000_000;
  let state = null;
  for (let i = 0; i < 4; i++) {
    const res = evaluateThrottle(state, t0 + i * 1000, 4, 60_000);
    assert.equal(res.allowed, true);
    state = res.next;
  }
  const blocked = evaluateThrottle(state, t0 + 5000, 4, 60_000);
  assert.equal(blocked.allowed, false);
  const recovered = evaluateThrottle(blocked.next, t0 + 61_000, 4, 60_000);
  assert.equal(recovered.allowed, true);
});

test('vault: mergeVault respects removals and reconcileVault blocks unverified seat elevation', async () => {
  const tokenA = '11111111-1111-4111-8111-111111111111';
  const tokenB = '22222222-2222-4222-8222-222222222222';
  assert.equal(
    hasSeatCredential({ roomId: 'room1234', memberId: 'member123456', nickname: 'Ada', seatToken: tokenA, lastVisitedAt: 100 }),
    true
  );
  assert.equal(
    hasSeatCredential({ roomId: 'room1234', memberId: 'member123456', nickname: 'Ada', lastVisitedAt: 100 }),
    false
  );

  // Removed room cannot be resurrected by an older offline snapshot
  const afterRemove = mergeVault(
    { rooms: [{ roomId: 'room1234', lastVisitedAt: 100 }], updatedAt: 100 },
    undefined,
    ['room1234'],
    200
  );
  assert.equal(afterRemove.rooms.length, 0);
  const staleResync = mergeVault(afterRemove, [{ roomId: 'room1234', lastVisitedAt: 150 }], undefined, 300);
  assert.equal(staleResync.rooms.length, 0);

  // Member conflict keeps saved seat and flags conflict
  const reconciled = await reconcileVault(
    {
      rooms: [
        { roomId: 'room1234', memberId: 'memberaaaaaa', nickname: 'A', seatToken: tokenA, lastVisitedAt: 100 },
      ],
      updatedAt: 100,
    },
    [{ roomId: 'room1234', memberId: 'memberbbbbbb', nickname: 'B', seatToken: tokenB, lastVisitedAt: 200 }],
    undefined,
    300,
    true,
    async () => ({ index: 0 })
  );
  assert.equal(reconciled.seatStates.room1234, 'conflict');
  assert.equal(reconciled.record.rooms[0].memberId, 'memberaaaaaa');
});

test('presence: 3-tier honest presence distinguishes offline, idle, and active', () => {
  const now = 10_000_000;
  assert.equal(resolvePresenceState(false, { state: 'active', at: now }, now, now, now), 'offline');
  assert.equal(resolvePresenceState(true, { state: 'idle', at: now }, now, now, now), 'idle');
  assert.equal(resolvePresenceState(true, { state: 'active', at: now - 30_000 }, undefined, now, now), 'active');
  assert.equal(
    resolvePresenceState(true, { state: 'active', at: now - IDLE_PRESENCE_MS - 1 }, undefined, now, now),
    'idle'
  );
  // Fallback for older clients without explicit presence_state
  assert.equal(resolvePresenceState(true, undefined, now - 10_000, now - 500_000, now), 'active');
  assert.equal(
    resolvePresenceState(true, undefined, now - IDLE_PRESENCE_MS - 5000, now - IDLE_PRESENCE_MS - 5000, now),
    'idle'
  );
});

test('family vibe: parent-kid prompt pack and 5-Q sync quiz are complete', () => {
  const prompts = getPromptsByPack('family');
  assert.equal(prompts.length, 16);
  const quiz = getQuizPackById('family_sync');
  assert.ok(quiz);
  assert.equal(quiz.questions.length, 5);
});

test('returnWindow D7 & calendarExport: day-7 window boundaries and RFC 5545 .ics formatting', () => {
  const DAY = 24 * 3_600_000;
  assert.equal(isDay7ReturnInWindow(5.99 * DAY), false);
  assert.equal(isDay7ReturnInWindow(6 * DAY), true);
  assert.equal(isDay7ReturnInWindow(7.99 * DAY), true);
  assert.equal(isDay7ReturnInWindow(8 * DAY), false);

  // Day 2026-12-10 ends at 12-11T00:00+08:00; +8d => 2026-12-19T00:00+08:00
  assert.equal(hasCompleteDay7Window('2026-12-10', Date.parse('2026-12-18T23:59:59+08:00')), false);
  assert.equal(hasCompleteDay7Window('2026-12-10', Date.parse('2026-12-19T00:00:00+08:00')), true);

  const unlockAt = Date.UTC(2026, 11, 31, 12, 0, 0);
  const ics = buildCapsuleIcsContent(
    {
      id: 'cap-01',
      title: '给跨年的我们, 留一句话; 见!',
      unlockAt,
      roomUrl: 'https://twonook.com/r/abcd1234',
      lang: 'zh',
    },
    Date.UTC(2026, 11, 23, 10, 0, 0)
  );
  assert.ok(ics.includes('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART:20261231T120000Z\r\n'));
  assert.ok(ics.includes('DTEND:20261231T123000Z\r\n'));
  assert.ok(ics.includes('SUMMARY:拆封 TwoNook 慢递信：给跨年的我们\\, 留一句话\\; 见!\r\n'));
  assert.ok(ics.includes('URL:https://twonook.com/r/abcd1234\r\n'));
  assert.ok(ics.includes('BEGIN:VALARM\r\nTRIGGER:-PT15M\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

test('milestones & anniversaries: progressive companion unlocks and auto-derived celebrations', () => {
  assert.equal(isValidIsoDate('2026-02-28'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.equal(isValidIsoDate('2026-13-01'), false);

  const now = Date.parse('2026-05-10T12:00:00+08:00');
  const createdToday = Date.parse('2026-05-10T09:00:00+08:00');

  assert.equal(computeDaysTogether(createdToday, null, now), 1);
  assert.equal(computeDaysTogether(createdToday, '2026-05-04', now), 7);
  assert.equal(computeDaysTogether(createdToday, '2026-04-11', now), 30);

  const day1 = computeCompanionMilestones({ createdAt: createdToday, metDate: null, nowMs: now });
  assert.equal(day1.giftsUnlocked, false);
  assert.equal(day1.exchangeUnlocked, false);
  assert.equal(day1.love36UnlockedStage, 1);

  // Completing Stage 1 (12 Qs) unlocks Stage 2 even on Day 1
  const day1DoneS1 = computeCompanionMilestones({
    createdAt: createdToday,
    metDate: null,
    nowMs: now,
    answered36Count: 12,
  });
  assert.equal(day1DoneS1.love36UnlockedStage, 2);

  const day7 = computeCompanionMilestones({ createdAt: createdToday, metDate: '2026-05-04', nowMs: now });
  assert.equal(day7.giftsUnlocked, true);
  assert.equal(day7.exchangeUnlocked, false);
  assert.equal(day7.love36UnlockedStage, 2);

  const day30 = computeCompanionMilestones({ createdAt: createdToday, metDate: '2026-04-11', nowMs: now });
  assert.equal(day30.exchangeUnlocked, true);
  assert.equal(day30.deepKeepsakeUnlocked, false);
  assert.equal(day30.love36UnlockedStage, 3);

  const day90 = computeCompanionMilestones({ createdAt: createdToday, metDate: '2026-02-10', nowMs: now });
  assert.equal(day90.deepKeepsakeUnlocked, true);

  // Auto-derived 1-month (30-day) celebration on exact 30th day together
  const anniv30 = evaluateAnniversaries([], '2026-04-11', now);
  assert.equal(anniv30.today.length, 1);
  assert.equal(anniv30.today[0].id, 'auto-met-30');

  // Custom birthday today
  const bday = evaluateAnniversaries(
    [
      {
        id: 'a1',
        kind: 'birthday',
        title: 'TA 的生日',
        date: '1998-05-10',
        repeatYearly: true,
        createdBy: 'm1',
        createdAt: now,
      },
    ],
    null,
    now
  );
  assert.ok(bday.today.some((c) => c.titleZh === 'TA 的生日'));
});

test('love36: complete 36 bilingual Arthur Aron questions across 3 stages of 12', () => {
  assert.equal(LOVE36_QUESTIONS.length, 36);
  assert.equal(getLove36ByStage(1).length, 12);
  assert.equal(getLove36ByStage(2).length, 12);
  assert.equal(getLove36ByStage(3).length, 12);
  const ids = LOVE36_QUESTIONS.map((q) => q.id);
  assert.deepEqual(ids, Array.from({ length: 36 }, (_, i) => i + 1));
  assert.ok(LOVE36_QUESTIONS.every((q) => q.zh.trim().length > 4 && q.en.trim().length > 8));
});

test('capsule correspondence: waitingForMyReply ping-pongs cleanly between sender and recipient', () => {
  const now = Date.now();
  const base = {
    id: 'cap1',
    title: '给你的信',
    createdBy: 'a',
    createdAt: now - 10_000,
    unlockAt: now - 10_000,
    sealedIds: ['a'],
    letters: { a: '见字如晤' },
    unlocked: true,
    memberSnapshots: {
      a: { nickname: 'A', avatar: 'cat' },
      b: { nickname: 'B', avatar: 'rabbit' },
    },
    replies: [],
  };

  // A sent an immediate letter -> B waits to reply, A does not
  assert.equal(getCapsuleStatusForViewer(base, 'a').waitingForMyReply, false);
  assert.equal(getCapsuleStatusForViewer(base, 'b').waitingForMyReply, true);
  assert.equal(hasCapsuleNeedingAttention([base], 'a'), false);
  assert.equal(hasCapsuleNeedingAttention([base], 'b'), true);
  assert.equal(countUnlockedCapsuleEntries([base]), 1);

  // B sends an in-transit slow reply -> B no longer waits to reply; A doesn't see it arrived yet
  const withInTransitReply = {
    ...base,
    replies: [
      {
        id: 'r1',
        authorId: 'b',
        authorName: 'B',
        authorAvatar: 'rabbit',
        text: '',
        createdAt: now - 1000,
        unlockAt: now + 3_600_000,
        unlocked: false,
      },
    ],
  };
  assert.equal(getCapsuleStatusForViewer(withInTransitReply, 'b').waitingForMyReply, false);
  assert.equal(getCapsuleStatusForViewer(withInTransitReply, 'a').waitingForMyReply, false);
  assert.ok(getCapsuleStatusForViewer(withInTransitReply, 'a').partnerInTransitReply);
  assert.equal(countUnlockedCapsuleEntries([withInTransitReply]), 1);

  // Once B's reply arrives -> A waits to reply, B does not
  const withArrivedReply = {
    ...base,
    replies: [
      {
        id: 'r1',
        authorId: 'b',
        authorName: 'B',
        authorAvatar: 'rabbit',
        text: '收到你的信啦',
        createdAt: now - 5000,
        unlockAt: now - 1000,
        unlocked: true,
      },
    ],
  };
  const statusA = getCapsuleStatusForViewer(withArrivedReply, 'a');
  assert.equal(statusA.waitingForMyReply, true);
  assert.equal(statusA.latestIsReply, true);
  assert.equal(statusA.totalArrivedCount, 2);
  assert.equal(getCapsuleStatusForViewer(withArrivedReply, 'b').waitingForMyReply, false);
  assert.equal(countUnlockedCapsuleEntries([withArrivedReply]), 2);
});

test('life check-in moods and anniversary .ics export', () => {
  const moodIds = MOODS.map((m) => m.id);
  for (const expected of ['home', 'commuting', 'low_battery', 'resting']) {
    assert.ok(moodIds.includes(expected), `MOODS missing ${expected}`);
  }
  const icsYearly = buildAnniversaryIcsContent({
    id: 'a1',
    title: '相识一周年',
    date: '2026-12-24',
    repeatYearly: true,
    roomUrl: 'https://twonook.com/r/demo1234',
    lang: 'zh',
  });
  assert.ok(icsYearly.includes('BEGIN:VCALENDAR'));
  assert.ok(icsYearly.includes('RRULE:FREQ=YEARLY'));
  assert.ok(icsYearly.includes('SUMMARY:TwoNook 特别日子：相识一周年'));
  assert.ok(icsYearly.includes('URL:https://twonook.com/r/demo1234'));

  const icsOnce = buildAnniversaryIcsContent({
    id: 'auto-met-100',
    title: '100 Days Together',
    date: '2027-04-02',
    repeatYearly: false,
    roomUrl: 'https://twonook.com/r/demo1234',
    lang: 'en',
  });
  assert.ok(!icsOnce.includes('RRULE:FREQ=YEARLY'));
  assert.ok(icsOnce.includes('SUMMARY:TwoNook Special Day: 100 Days Together'));
});

test('christmas nudges include sendable peace apple first when festive mode is christmas', () => {
  const xmasNudges = getNudgesForVibe('couple', 'christmas');
  assert.equal(xmasNudges[0].id, 'apple');
  assert.equal(xmasNudges.length, 6);
  const normalNudges = getNudgesForVibe('couple', 'none');
  assert.ok(!normalNudges.some((n) => n.id === 'apple'));
});

test('dailyExchange: 14 bilingual prompts and strict server-side masking before both submit', () => {
  assert.equal(DAILY_EXCHANGE_PROMPTS.length, 14);
  const p1 = getDailyExchangePrompt('2026-12-26', 'roomdemo');
  assert.ok(p1.zh.length > 5 && p1.en.length > 5);

  const sealedDay = {
    dateKey: '2026-12-26',
    promptId: p1.id,
    revealed: false,
    revealedAt: null,
    entries: {
      a: {
        authorId: 'a',
        authorName: '阿柚',
        authorAvatar: 'cat',
        text: '今晚看到很美的粉紫晚霞',
        moodTag: 'warm',
        submittedAt: 1000,
      },
    },
  };
  const forB = maskDailyExchangesForViewer([sealedDay], 'b');
  assert.equal(forB[0].entries.a.text, '');
  assert.equal(forB[0].entries.a.masked, true);

  const forA = maskDailyExchangesForViewer([sealedDay], 'a');
  assert.equal(forA[0].entries.a.text, '今晚看到很美的粉紫晚霞');
  assert.equal(forA[0].entries.a.masked, undefined);

  const revealedDay = { ...sealedDay, revealed: true, revealedAt: 2000 };
  const forBAfter = maskDailyExchangesForViewer([revealedDay], 'b');
  assert.equal(forBAfter[0].entries.a.text, '今晚看到很美的粉紫晚霞');
});

test('mediaPermissions: detects client env, classifies mic errors, and returns tailored guides', () => {
  assert.equal(
    detectClientEnv('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.50'),
    'wechat_ios'
  );
  assert.equal(
    detectClientEnv('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 MicroMessenger/8.0.50'),
    'wechat_android'
  );
  assert.equal(
    detectClientEnv('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'),
    'ios_safari'
  );
  assert.equal(
    detectClientEnv('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/131.0.0.0 Mobile/15E148 Safari/604.1'),
    'ios_other_browser'
  );
  assert.equal(
    detectClientEnv('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'),
    'desktop_chromium'
  );

  assert.equal(classifyMicError({ name: 'NotAllowedError' }), 'denied');
  assert.equal(classifyMicError({ name: 'NotFoundError' }), 'not_found');
  assert.equal(classifyMicError({ name: 'NotReadableError' }), 'busy');

  const wxGuide = getMicPermissionGuide('wechat_ios', 'zh');
  assert.equal(wxGuide.canSuggestExternalBrowser, true);
  assert.ok(wxGuide.steps.length >= 2);
  const camGuide = getCameraPermissionGuide('ios_safari', 'en');
  assert.ok(camGuide.steps.some((s) => s.includes('Choose from Album')));
});

test('pwaInstall: tailors Home Screen steps for WeChat iOS/Android vs Safari vs Chrome', () => {
  const wxIos = getPwaInstallSteps(
    'zh',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) MicroMessenger/8.0.50'
  );
  assert.equal(wxIos.isWechat, true);
  assert.equal(wxIos.isIos, true);
  assert.ok(wxIos.steps[0].includes('默认浏览器'));

  const wxAndroid = getPwaInstallSteps('zh', 'Mozilla/5.0 (Linux; Android 14) MicroMessenger/8.0.50');
  assert.equal(wxAndroid.isWechat, true);
  assert.equal(wxAndroid.isIos, false);
  assert.ok(wxAndroid.steps[0].includes('在浏览器打开'));

  const safari = getPwaInstallSteps('en', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1');
  assert.equal(safari.isWechat, false);
  assert.equal(safari.isIos, true);
  assert.ok(safari.steps.some((s) => s.includes('Add to Home Screen')));
});

test('webPush: RFC 8291 aes128gcm encrypt/decrypt roundtrip, RFC 8292 VAPID ES256 verify & subscription check', async () => {
  const vapid = await generateVapidKeyPair();
  const uaPair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const uaPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', uaPair.publicKey));
  const authSecret = crypto.getRandomValues(new Uint8Array(16));

  const sub = {
    endpoint: 'https://web.push.apple.com/Q_fake_endpoint_token_123456',
    keys: {
      p256dh: base64UrlEncode(uaPubRaw),
      auth: base64UrlEncode(authSecret),
    },
  };
  assert.equal(isValidPushSubscription(sub), true);
  assert.equal(isValidPushSubscription({ endpoint: 'http://insecure.example/x', keys: sub.keys }), false);

  // 1. Verify VAPID ES256 JWT signature with VAPID public key
  const authHeader = await buildVapidAuthHeader(sub.endpoint, {
    ...vapid,
    subject: 'mailto:hello@twonook.com',
  });
  const m = authHeader.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.ok(m);
  assert.equal(m[2], vapid.publicKey);
  const [hB64, pB64, sB64] = m[1].split('.');
  const jwtPayload = JSON.parse(new TextDecoder().decode(base64UrlDecode(pB64)));
  assert.equal(jwtPayload.aud, 'https://web.push.apple.com');
  assert.equal(jwtPayload.sub, 'mailto:hello@twonook.com');
  const vapidPubKey = await crypto.subtle.importKey(
    'raw',
    base64UrlDecode(vapid.publicKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify']
  );
  const sigValid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    vapidPubKey,
    base64UrlDecode(sB64),
    new TextEncoder().encode(`${hB64}.${pB64}`)
  );
  assert.equal(sigValid, true);

  // 2. Full RFC 8291 / RFC 8188 decryption roundtrip using receiver's private key
  const original = JSON.stringify({
    title: 'TwoNook · 窗台小纸船',
    body: '阿柚留了一张新纸条',
    url: '/r/demo1234',
  });
  const encoded = await encryptWebPushPayload(sub, original);
  const salt = encoded.slice(0, 16);
  const rs = new DataView(encoded.buffer, encoded.byteOffset, encoded.byteLength).getUint32(16, false);
  assert.equal(rs, 4096);
  const idlen = encoded[20];
  assert.equal(idlen, 65);
  const asPubRaw = encoded.slice(21, 21 + idlen);
  const ciphertext = encoded.slice(21 + idlen);

  const asPubKey = await crypto.subtle.importKey(
    'raw',
    asPubRaw,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: asPubKey }, uaPair.privateKey, 256)
  );
  const hmac = async (k, d) => {
    const key = await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', key, d));
  };
  const prkKey = await hmac(authSecret, shared);
  const keyInfo = new Uint8Array([
    ...new TextEncoder().encode('WebPush: info\0'),
    ...uaPubRaw,
    ...asPubRaw,
    0x01,
  ]);
  const ikm = await hmac(prkKey, keyInfo);
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, new Uint8Array([...new TextEncoder().encode('Content-Encoding: aes128gcm\0'), 0x01]))).slice(0, 16);
  const nonce = (await hmac(prk, new Uint8Array([...new TextEncoder().encode('Content-Encoding: nonce\0'), 0x01]))).slice(0, 12);
  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const decryptedPadded = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, aesKey, ciphertext)
  );
  assert.equal(decryptedPadded[decryptedPadded.length - 1], 0x02);
  const recovered = new TextDecoder().decode(decryptedPadded.slice(0, -1));
  assert.equal(recovered, original);
});

import { requestRecordingStream } from '../src/web/lib/recordingSession.ts';
import { activeSubscriptions, lockScreenMessage, pushOwner, withoutSubscription } from '../src/worker/roomPush.ts';
import { summarizeVibes } from '../src/worker/roomMetrics.ts';

test('late microphone permission stops every track without starting recording', async () => {
  const request = new AbortController();
  let stopped = 0;
  const stream = { getTracks: () => Array.from({ length: 2 }, () => ({ stop() { stopped++; } })) };
  const pending = requestRecordingStream(request.signal, async () => stream);
  request.abort();
  assert.equal(await pending, null);
  assert.equal(stopped, 2);
  assert.equal(await requestRecordingStream(new AbortController().signal, async () => stream), stream);
});

test('push targets exclude legacy and revoked devices, local opt-out only removes this endpoint', () => {
  const devices = { first: 'a', second: 'b' };
  const all = [{ endpoint: 'old' }, { endpoint: 'x', owner: pushOwner(devices,'a') },
    { endpoint: 'y', owner: pushOwner(devices,'b') }];
  assert.equal(activeSubscriptions(all, devices).length, 2);
  assert.deepEqual(withoutSubscription(all, 'device:first', 'y'), all);
  delete devices.first;
  assert.deepEqual(activeSubscriptions(all, devices), [all[2]]);
  assert.equal(pushOwner(devices, 'a'), undefined);
  assert.deepEqual(Object.keys(lockScreenMessage('en')), ['title','body']);
  assert.notEqual(lockScreenMessage('zh').body, lockScreenMessage('en').body);
});

test('vibe cohorts exclude partial days from both numerator and denominator', () => {
  const rows = ['2026-12-17', '2026-12-23', '2026-12-26'].map(day => ({
    day, vibe: 'study', created: 5, second_joined: 3, next_day_return: 2, day7_return: 1,
  }));
  assert.deepEqual(summarizeVibes(rows, Date.parse('2026-12-27T00:00:00+08:00')), [{
    vibe: 'study', created: 15, secondJoined: 9, nextDayEligible: 10, nextDayReturn: 4,
    day7Eligible: 5, day7Return: 1,
  }]);
});

test('seasonal calendar uses UTC+8, rolls years and keeps the room opt-out', () => {
  for (const year of [2026, 2027, 2028]) {
    const start = Date.UTC(year, 11, 25, 16);
    const end = Date.UTC(year + 1, 0, 3, 16);
    assert.equal(seasonFor(Date.UTC(year, 10, 30, 15, 59)).season, 'none');
    assert.equal(seasonFor(Date.UTC(year, 10, 30, 16)).season, 'christmas');
    assert.equal(seasonFor(start - 1).season, 'christmas');
    assert.deepEqual(seasonFor(start), { season: 'newyear', newYear: year + 1 });
    assert.deepEqual(seasonFor(end - 1), seasonFor(start));
    assert.equal(seasonFor(end).season, 'none');
  }
  assert.equal(roomTheme('newyear', 'christmas'), 'newyear');
  assert.equal(roomTheme('newyear', 'none'), 'none');
  assert.equal(roomTheme('none', 'newyear'), 'none');
});

test('seasonal draws exclude expired packs without changing archive IDs', () => {
  for (const season of ['none', 'newyear', 'christmas']) {
    const pool = availableQuizQuestions(season);
    const words = availableWords(season);
    assert.equal(pool.some(q => q.id === 'cq1'), season === 'christmas');
    assert.equal(pool.some(q => q.id === 'nyq1'), season === 'newyear');
    assert.equal(words.some(w => w.id === 'w01'), season === 'christmas');
    assert.equal(words.some(w => w.id === 'ny01'), season === 'newyear');
    assert.equal(inSeason('christmas', season), season === 'christmas');
    assert.equal(inSeason('newyear', season), season === 'newyear');
  }
  assert.equal(getPictionaryWordById('w01').zh, '圣诞树');
  assert.equal(resolveQuizPack('random_mix', ['cq1']).questions[0].id, 'cq1');
  assert.equal(getQuizPackById('newyear_quiz').questions.length, 5);
  assert.equal(getPromptsByPack('newyear').length, 5);
  assert.ok(getNudgesForVibe('couple', 'newyear').every(n => n.id !== 'apple'));
});

test('an expired seasonal track stops without interrupting an ordinary ambient layer', () => {
  const now = Date.UTC(2026, 11, 25, 16);
  const track = { track: 'christmas', active: true, startedBy: 'a', startedAt: now - 1000 };
  assert.equal(seasonalSound(track, now - 1).track, 'christmas');
  assert.equal(seasonalSound(track, now).active, false);
  assert.equal(seasonalSound(track, Date.UTC(2027, 11, 22)).active, false);
  const rain = { ...track, track: 'rain', secondaryTrack: null };
  assert.deepEqual(seasonalSound({ ...track, secondaryTrack: 'rain' }, now), rain);
  assert.deepEqual(seasonalSound({ ...rain, secondaryTrack: 'christmas' }, now), rain);
});

test('webPush subscription validation blocks SSRF, own-origin, IP literals and non-443 ports', async () => {
  const uaPair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const uaPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', uaPair.publicKey));
  const authSecret = crypto.getRandomValues(new Uint8Array(16));
  const keys = { p256dh: base64UrlEncode(uaPubRaw), auth: base64UrlEncode(authSecret) };

  assert.equal(isValidPushSubscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys }), true);
  assert.equal(isValidPushSubscription({ endpoint: 'https://web.push.apple.com/QAbc123', keys }), true);
  assert.equal(isValidPushSubscription({ endpoint: 'https://twonook.com/api/health', keys }), false);
  assert.equal(isValidPushSubscription({ endpoint: 'https://www.twonook.com/api/feedback', keys }), false);
  assert.equal(isValidPushSubscription({ endpoint: 'https://localhost/push', keys }), false);
  assert.equal(isValidPushSubscription({ endpoint: 'https://nook.internal/internal/meta', keys }), false);
  assert.equal(isValidPushSubscription({ endpoint: 'https://127.0.0.1/push', keys }), false);
  assert.equal(isValidPushSubscription({ endpoint: 'https://[::1]/push', keys }), false);
  assert.equal(isValidPushSubscription({ endpoint: 'https://fcm.googleapis.com:8443/push', keys }), false);
  assert.equal(isValidPushSubscription({ endpoint: 'https://user:pass@fcm.googleapis.com/push', keys }), false);
});

test('version constant stays aligned between lightweight version module and changelog', () => {
  assert.equal(VERSION_ONLY, CHANGELOG_VERSION);
  assert.equal(CHANGELOG_RELEASES[0].version, VERSION_ONLY);
});

test('roomMedia helpers normalize MIME types and decode binary payloads cleanly', () => {
  assert.equal(normalizeMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeMimeType(' IMAGE/JPEG ; charset=binary '), 'image/jpeg');
  assert.equal(normalizeMimeType(null), '');
  const bytes = base64ToUint8Array(Buffer.from('TwoNook-BLOB-2026').toString('base64'));
  assert.equal(Buffer.from(bytes).toString('utf8'), 'TwoNook-BLOB-2026');
});

test('importWithRetry recovers transient chunk failures in-place and propagates permanent errors', async () => {
  let tries = 0;
  const ok = await importWithRetry(async () => {
    tries += 1;
    if (tries < 3) throw new Error('Failed to fetch dynamically imported module');
    return 'loaded';
  }, [1, 1]);
  assert.equal(ok, 'loaded');
  assert.equal(tries, 3);

  let failTries = 0;
  await assert.rejects(
    importWithRetry(async () => {
      failTries += 1;
      throw new Error('permanent failure');
    }, [1, 1]),
    /permanent failure/
  );
  assert.equal(failTries, 3);
});

test('long-term quiz packs & vibe-aware anti-repeat filtering exclude misplaced icebreaker/family questions', () => {
  // 1. All 3 new long-term packs exist and have 5 valid bilingual questions each
  for (const id of ['everyday_habits', 'repair_rhythm', 'future_plans']) {
    const pack = getQuizPackById(id);
    assert.ok(pack, `pack ${id} should exist`);
    assert.equal(pack.questions.length, 5);
    for (const q of pack.questions) {
      assert.ok(q.zh && q.en && q.options.length >= 3);
    }
  }

  // 2. Non-icebreaker / non-family rooms exclude icebreaker_quiz & family_sync from eligible packs & random draw
  for (const vibe of ['couple', 'besties', 'study', 'justus']) {
    const eligible = eligibleQuizPacksForVibe('none', vibe);
    assert.equal(eligible.some((p) => p.id === 'icebreaker_quiz'), false);
    assert.equal(eligible.some((p) => p.id === 'family_sync'), false);
    assert.equal(eligible.some((p) => p.id === 'everyday_habits'), true);
  }
  assert.equal(eligibleQuizPacksForVibe('none', 'icebreaker').some((p) => p.id === 'icebreaker_quiz'), true);
  assert.equal(eligibleQuizPacksForVibe('none', 'family').some((p) => p.id === 'family_sync'), true);

  // 3. When all questions are explored, random draw avoids immediately repeating recentIds and never draws icebreaker Qs
  const allCoupleQs = availableQuizQuestions('none', 'couple').map((q) => q.id);
  const recentIds = allCoupleQs.slice(0, 15);
  const nextDraw = pickRandomUnseenQuizQuestionIds(allCoupleQs, 5, 'none', 'couple', recentIds);
  assert.equal(nextDraw.length, 5);
  assert.equal(new Set(nextDraw).size, 5);
  for (const id of nextDraw) {
    assert.equal(recentIds.includes(id), false, `should cool down recent question ${id}`);
    assert.equal(id.startsWith('ibq'), false, 'couple room must not draw icebreaker questions');
    assert.equal(id.startsWith('fmq'), false, 'couple room must not draw family questions');
  }
});

test('gomoku mutual-consent reset prevents unilateral mid-game board wipes', () => {
  const baseBoard = Array(121).fill(0);
  baseBoard[60] = 1;
  baseBoard[61] = 2;
  const ongoing = {
    gameId: 'g1',
    board: baseBoard,
    player1Id: 'p1',
    player2Id: 'p2',
    turn: 1,
    lastMove: 61,
    winner: 0,
    winningLine: [],
    moveCount: 2,
    scores: { p1: 1, p2: 0 },
    updatedAt: 1000,
  };

  // Mid-game 2-player: neither player can direct-reset
  assert.equal(canDirectResetGomoku(ongoing, 'p1', 2), false);
  assert.equal(canDirectResetGomoku(ongoing, 'p2', 2), false);

  // p1 requesting reset only creates a proposal; board remains intact
  const proposed = resolveGomokuReset({
    prev: ongoing,
    memberId: 'p1',
    memberName: 'A',
    memberIds: ['p1', 'p2'],
    swapFirst: true,
    action: 'request',
    now: 2000,
    nextGameId: 'g2',
  });
  assert.equal(proposed.kind, 'proposed');
  assert.equal(proposed.next.moveCount, 2);
  assert.equal(proposed.next.board[60], 1);
  assert.equal(proposed.next.board[61], 2);
  assert.equal(proposed.next.resetProposal?.byId, 'p1');

  // p1 cannot self-approve even if sending action: 'accept' or bare gomoku_reset
  const selfAccept = resolveGomokuReset({
    prev: proposed.next,
    memberId: 'p1',
    memberName: 'A',
    memberIds: ['p1', 'p2'],
    swapFirst: true,
    action: 'accept',
    now: 2100,
    nextGameId: 'g3',
  });
  assert.equal(selfAccept.kind, 'noop');

  const selfDouble = resolveGomokuReset({
    prev: proposed.next,
    memberId: 'p1',
    memberName: 'A',
    memberIds: ['p1', 'p2'],
    swapFirst: true,
    now: 2200,
    nextGameId: 'g3',
  });
  assert.equal(selfDouble.kind, 'proposed');
  assert.equal(selfDouble.next.moveCount, 2);

  // p2 declining keeps the board intact and clears resetProposal
  const declined = resolveGomokuReset({
    prev: proposed.next,
    memberId: 'p2',
    memberName: 'B',
    memberIds: ['p1', 'p2'],
    action: 'cancel',
    now: 2300,
    nextGameId: 'g4',
  });
  assert.equal(declined.kind, 'cancelled');
  assert.equal(declined.next.moveCount, 2);
  assert.equal(declined.next.resetProposal, null);

  // Stale 'accept' after cancel must be a noop (does not wipe board)
  const staleAccept = resolveGomokuReset({
    prev: declined.next,
    memberId: 'p2',
    memberName: 'B',
    memberIds: ['p1', 'p2'],
    action: 'accept',
    now: 2400,
    nextGameId: 'g5',
  });
  assert.equal(staleAccept.kind, 'noop');

  // When p2 agrees to p1's proposal, board resets and swaps first player while preserving scores
  const accepted = resolveGomokuReset({
    prev: proposed.next,
    memberId: 'p2',
    memberName: 'B',
    memberIds: ['p1', 'p2'],
    action: 'accept',
    now: 2500,
    nextGameId: 'g6',
  });
  assert.equal(accepted.kind, 'reset');
  assert.equal(accepted.next.moveCount, 0);
  assert.equal(accepted.next.player1Id, 'p2');
  assert.equal(accepted.next.player2Id, 'p1');
  assert.deepEqual(accepted.next.scores, { p1: 1, p2: 0 });
  assert.equal(accepted.next.resetProposal, null);

  // Finished game allows immediate 1-tap rematch
  const finished = { ...ongoing, winner: 1 };
  assert.equal(canDirectResetGomoku(finished, 'p2', 2), true);
  const rematch = resolveGomokuReset({
    prev: finished,
    memberId: 'p2',
    memberName: 'B',
    memberIds: ['p1', 'p2'],
    swapFirst: true,
    now: 3000,
    nextGameId: 'g7',
  });
  assert.equal(rematch.kind, 'reset');
  assert.equal(rematch.next.moveCount, 0);

  // Opening move 1: only player1 can direct-reset; player2 cannot delete player1's opening move
  const opening = { ...ongoing, moveCount: 1, board: baseBoard.map((v, i) => (i === 60 ? 1 : 0)) };
  assert.equal(canDirectResetGomoku(opening, 'p1', 2), true);
  assert.equal(canDirectResetGomoku(opening, 'p2', 2), false);
});

test('seatDevices: coexisting browser tokens preserve older devices up to cap and evict oldest cleanly', () => {
  let list = [];
  for (let i = 1; i <= 5; i++) {
    const res = appendCoexistingDevice(list, { id: `d${i}`, token: `tok-${i}`, hint: `env-${i}`, addedAt: i * 100 });
    assert.deepEqual(res.evictedTokens, []);
    list = res.next;
  }
  assert.equal(list.length, 5);
  assert.equal(countTrustedEnvironments({ primary: 'primary-tok', linkedDeviceCount: 0, extraDeviceCount: list.length }), 6);
  assert.equal(countTrustedEnvironments({ primary: 'linked', linkedDeviceCount: 2, extraDeviceCount: 3 }), 5);
  assert.equal(countTrustedEnvironments({ primary: 'released', linkedDeviceCount: 0, extraDeviceCount: 2 }), 0);

  // Adding a 6th extra device evicts only the oldest extra token (tok-1)
  const overflow = appendCoexistingDevice(list, { id: 'd6', token: 'tok-6', hint: 'env-6', addedAt: 600 });
  assert.deepEqual(overflow.evictedTokens, ['tok-1']);
  assert.equal(overflow.next.length, 5);
  assert.equal(overflow.next[0].token, 'tok-2');
  assert.equal(overflow.next[4].token, 'tok-6');
});
