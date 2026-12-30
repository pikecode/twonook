import { withIdleClock, verifyIdleSnapshots } from './idle-regression.mjs';
import {advanceTogether,emptyCare,updateCare} from '../src/shared/care.ts';
import { personalSeatStatus } from '../src/shared/personalKey.ts';
import {
  credentials,
  enterCredentials,
  verifyPersonalKey,
  verifyKeyMigration,
} from './personal-key.mjs';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { cp, mkdtemp, rm, mkdir, readFile, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright-core';
import { summarizeRooms } from './cohort.mjs';
import { hasCompleteWindow, isReturnInWindow } from '../src/shared/returnWindow.ts';

const hour = 3600000;
assert.equal(isReturnInWindow(20 * hour - 1), false);
assert.equal(isReturnInWindow(20 * hour), true);
assert.equal(isReturnInWindow(48 * hour - 1), true);
assert.equal(isReturnInWindow(48 * hour), false);
const midnight = Date.parse('2026-12-18T00:00:00+08:00');
assert.equal(hasCompleteWindow('2026-12-15', midnight - 1), false);
assert.equal(hasCompleteWindow('2026-12-15', midnight), true);
assert.equal(personalSeatStatus({ failed: ['testroom'], ids: [] }, 'testroom'), 'unchecked');
assert.equal(personalSeatStatus({}, 'testroom'), 'unchecked');
assert.equal(personalSeatStatus({ ids: [] }, 'testroom'), 'missing');
assert.equal(personalSeatStatus({ ids: ['testroom'] }, 'testroom'), 'unchecked');
let careState=emptyCare();
careState=updateCare(careState,'a','save','一起看云','happy',1);
assert.equal(updateCare(careState,'a','save','重复','happy',2).happy.length,1);
careState=updateCare(careState,'a','join','','join-a',2);
careState=updateCare(careState,'b','join','','join-b',3);
careState=updateCare(careState,'a','wish','太早','early',4);
assert.equal(careState.wishes.length,0);
careState=updateCare(careState,'a','praise','谢谢','praise-a',5);
careState=updateCare(careState,'b','praise','也谢谢你','praise-b',6);
careState=updateCare(careState,'a','wish','希望慢慢说','wish-a',7);
assert.equal(careState.wishes.length,1);
careState=updateCare(careState,'a','wish','多说一次','wish-again',8);
assert.equal(careState.wishes.length,1);
careState=updateCare(careState,'b','pause','','pause',9);
assert.equal(careState.joined.length,0);
assert.equal(careState.happy.length,1);
const day=advanceTogether(null,'2026-12-23',true,1000);
assert.equal(advanceTogether(day,'2026-12-23',true,26000).seconds,25);
assert.equal(advanceTogether(day,'2026-12-23',true,300000).seconds,30);
assert.equal(advanceTogether(day,'2026-12-24',true,300000).seconds,0);
assert.equal(advanceTogether(day,'2026-12-23',false,26000).seconds,0);
console.log('✓ care consent, one wish each, preserved happy jar and daily presence boundaries');
console.log('✓ complete UTC+8 cohort and 20–48 hour boundaries');

assert.deepEqual(
  summarizeRooms([
    { age: 200, arrival: 1, paired: 2, actions: [[3], [4]], visits: [[28], [171]] },
    { age: 200, arrival: 2, paired: 3, actions: [[5], [27]], visits: [[60], [195]] },
    { age: 30, arrival: 4, paired: 8 },
    { age: 48, arrival: 24 },
    { age: 1, arrival: 0.5 },
  ]),
  {
    arrival24h: { success: 3, eligible: 4 },
    paired24h: { success: 3, eligible: 4 },
    bothActive24h: { success: 1, eligible: 2 },
    bothBackDays2to7: { success: 1, eligible: 2 },
  }
);
console.log('✓ offline room cohorts and incomplete observation windows');

// Only contact the local Worker. Never reuse the developer's rooms or browser profile.
const probe = createServer().listen(0, '127.0.0.1');
await once(probe, 'listening');
const { port } = probe.address();
await new Promise((resolve) => probe.close(resolve));
const root = 'http://127.0.0.1:' + port;
const state = await mkdtemp(join(tmpdir(), 'twonook-test-'));
let server;
async function start(cwd) {
  server = spawn(
    process.execPath,
    [
      'node_modules/wrangler/bin/wrangler.js',
      'dev',
      '--local',
      '--infer-origin-from-routes=false',
      '--ip',
      '127.0.0.1',
      '--port',
      String(port),
      '--var',
      'FEEDBACK_ADMIN_KEY:test-admin-key',
      '--var',
      'EMAIL_OTP_TEST_MODE:1',
      '--persist-to',
      join(state, 'db'),
    ],
    {
      cwd,
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
      stdio: ['ignore', 'ignore', 'inherit'],
    }
  );
  for (let n = 0; n < 100; n++) {
    if (server.exitCode !== null) throw Error('Local Worker exited');
    if (
      await fetch(root + '/api/health')
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await delay(150);
  }
  throw Error('Local Worker startup timed out');
}
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode) return;
  server.kill('SIGTERM');
  await once(server, 'exit');
}
let browser;
const errors = [];
async function capture(p, name) {
  if (!process.env.TWONOOK_SHOTS) return;
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(process.env.TWONOOK_SHOTS, name + '.png') });
}
async function page(noSocket = false) {
  const p = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  p.setDefaultTimeout(9000);
  p.on('pageerror', (e) => errors.push(e.message));
  if (noSocket) await p.routeWebSocket(/\/ws\//, (route) => route.close());
  return p;
}
const tap = (p, text) => p.getByText(text, { exact: true }).filter({ visible: true }).first().tap();
const submit = (p) => p.locator('form button[type=submit]:visible').first().tap();
// Exercise the built Vite entry and lazy routes, using an isolated browser for each stall.
async function verifyBootRecovery() {
  const landing = await page();
  try {
    let navigations = 0;
    landing.on('request', r => { if (r.isNavigationRequest()) navigations++; });
    await landing.route('**/assets/RoomView-*.js', route => route.abort());
    const failed = landing.waitForEvent('requestfailed', r => r.url().includes('/RoomView-'));
    await landing.goto(root);
    await landing.getByText('随个代号').first().waitFor();
    const name = landing.locator('form input').first();
    await name.fill('小满');
    await failed;
    await delay(1500);
    assert.equal(navigations, 1);
    assert.equal(await name.inputValue(), '小满');
  } finally {
    await landing.context().close();
  }

  await Promise.all(['entry', 'stale', 'home', 'room', 'join'].map(async (scenario) => {
    const p = await page();
    let loads = 0;
    let release;
    const waitForNetwork = new Promise(resolve => { release = resolve; });
    const files = { entry: 'index', stale: 'index', home: 'LandingView', room: 'RoomView', join: 'JoinRoomView' };
    const path = ['room', 'join'].includes(scenario) ? '/r/testboot?from=invite#anchor' : '/';
    p.on('request', request => { if (request.isNavigationRequest()) loads++; });
    await p.addInitScript(({ restricted }) => {
      if (restricted) Object.defineProperty(window, 'sessionStorage', { get() { throw Error('blocked'); } });
      if (!localStorage.getItem('twonook:room-profile:v1:other001')) {
        localStorage.setItem('twonook:room-profile:v1:other001', 'test-seat-marker');
      }
    }, { restricted: scenario === 'entry' || scenario === 'stale' });
    await p.route('**/api/rooms/testboot', route => route.fulfill({json:{exists:false}}));
    await p.route('**/assets/' + files[scenario] + '-*.js', async route => {
      if (scenario === 'stale' && loads <= 2) return route.fulfill({status:404,body:'retired'});
      if (loads === 1) await waitForNetwork;
      await route.continue().catch(() => {});
    });
    try {
      await p.goto(root + path, { waitUntil: 'commit' });
      const retry = p.getByRole('button', { name: '重试加载', exact: true });
      await retry.waitFor({ timeout: 12000 });
      assert.equal(loads, scenario === 'stale' ? 2 : 1, scenario);
      // Check that retrying cannot delete an existing local seat.
      await p.evaluate(() => localStorage.setItem('twonook:room-profile:v1:other001', 'retained'));
      if (scenario === 'join') {
        await tap(p, '返回首页');
      } else if (scenario !== 'entry') {
        const navigation = p.waitForEvent('request', r => r.isNavigationRequest());
        await retry.click();
        const url = new URL((await navigation).url());
        assert.equal(url.pathname, path.split('?')[0]);
        assert.ok(url.searchParams.has('_r'));
        if (scenario === 'room') assert.equal(url.searchParams.get('from'), 'invite');
      }
      release();
      if (scenario === 'room') {
        await p.waitForFunction(() => location.hash === '#anchor' && !location.search.includes('_r=') &&
          !document.querySelector('.tn-boot'));
      } else {
        await p.getByText('随个代号').first().waitFor();
      }
      assert.equal(await p.evaluate(() => localStorage.getItem('twonook:room-profile:v1:other001')), 'retained');
      assert.equal(loads, ({ entry:1, stale:3, home:2, room:2, join:1 })[scenario], scenario);
    } finally {
      release();
      await p.context().close();
    }
  }));
  console.log('✓ slow entry, denied sessionStorage, retired entry, lazy route retries and seat retention');
}

async function create(p, quiz = false) {
  await p.goto(root);
  await p.getByText('随个代号').waitFor();
  await capture(p, 'home');
  await tap(p, '随个代号');
  assert.ok(await p.locator('form input').first().inputValue());
  await p.locator('form input').first().fill('小满');
  if (quiz) {
    await p
      .getByText(/初见破冰/)
      .first()
      .tap();
    await tap(p, '先测 5 题');
  } else await submit(p);
  await p.waitForURL('**/r/*');
  await p.getByText('一起玩', { exact: true }).filter({ visible: true }).first().waitFor();
  return p.url();
}
async function enter(p) {
  await tap(p, '随个代号');
  await submit(p);
  await p.getByText('一起玩', { exact: true }).filter({ visible: true }).first().waitFor();
}
async function note(p, text) {
  const input = p.getByPlaceholder('给 TA 留一句话…');
  if (!(await input.isVisible())) await p.getByText(/给不在场/).tap();
  await input.fill(text);
  await tap(p, '留纸条');
  return input;
}
async function post(path, body, headers = {}) {
  return fetch(root + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}
async function verifySeats() {
  const host = await (await post('rooms', { nickname: '甲' })).json();
  const base = 'rooms/' + host.roomId;
  const guest = {
    nickname: '乙',
    memberId: 'abcdef9876543210',
    seatToken: crypto.randomUUID(),
    newSeat: true,
  };
  const a = { ...host, nickname: '甲' };
  const room = await (await post(base + '/join', a)).json();
  const { snapshot } = await (await post(base + '/join', guest)).json();
  assert.equal(snapshot.members.length, 2);
  assert.ok(!snapshot.members[0].seatCode && snapshot.members[1].seatCode);
  assert.ok(!JSON.stringify(snapshot).includes(a.seatToken));
  assert.equal((await post(base + '/join', { ...a, seatToken: undefined })).status, 403);
  const action = (message) =>
    post(base + '/action', { memberId: a.memberId, message }, { 'X-Seat-Token': a.seatToken });
  const message = { type: 'send_whisper', text: '仅在此房间', requestId: crypto.randomUUID() };
  await action(message);
  const repeat = await (await action(message)).json();
  assert.equal(repeat.snapshot.whispers.length, 1);
  assert.equal(repeat.snapshot.canReleaseSeat, false);
  const statuses = async (seatTokens) =>
    (
      await (
        await post('rooms/status', {
          roomIds: [a.roomId],
          memberIds: { [a.roomId]: a.memberId },
          seatTokens,
        })
      ).json()
    ).rooms[0];
  assert.equal((await statuses({})).latestWhisper, null);
  assert.equal((await statuses({ [a.roomId]: a.seatToken })).latestWhisper.text, message.text);
  const prompt = await (
    await action({ type: 'draw_prompt', packId: 'custom', customQuestion: '今天听到了什么？' })
  ).json();
  await action({
    type: 'submit_prompt',
    roundId: prompt.snapshot.promptRound.roundId,
    answer: '窗外的雨声',
  });
  await action({
    type: 'create_capsule',
    title: '慢递信',
    letter: '尚未解锁',
    unlockAt: Date.now() + 86400000,
  });
  const guestSnapshot = await (await post(base + '/join', guest)).json();
  assert.deepEqual(guestSnapshot.snapshot.promptRound.answers, {});
  assert.equal(guestSnapshot.snapshot.timeCapsules[0].unlocked, false);
  assert.deepEqual(guestSnapshot.snapshot.timeCapsules[0].letters, {});
  const renewed = await (
    await post(base + '/reclaim', { seatCode: room.snapshot.members[0].seatCode })
  ).json();
  assert.equal(renewed.memberId, a.memberId);
  assert.equal((await action(message)).status, 403);
  assert.equal((await post(base + '/join', renewed)).status, 200);
  console.log('✓ seat verification, rotation, private summaries and note deduplication');
}
async function verifyAlias() {
  const source = { alias: '本地测试', pin: '8246' };
  const seed = { ...source, rooms: [{ roomId: 'testroom', lastVisitedAt: Date.now() }] };
  const { code } = await (await post('vault/bind-alias', seed)).json();
  assert.ok(code);
  assert.equal((await post('vault/bind-alias', source)).status, 409);
  const result = await (await post('vault/restore-alias', source)).json();
  assert.equal(result.count, 1);
  assert.equal(result.code, code);
  assert.equal(result.rooms, undefined);
  console.log('✓ existing alias requires preview, no seat data returned');
}
async function measureJoin(notes) {
  const host = await (await post('rooms', { nickname: '窗边' })).json();
  const base = 'rooms/' + host.roomId;
  for (let i = 0; i < notes; i++) {
    const message = { type: 'send_whisper', text: '纸条'.repeat(80), requestId: crypto.randomUUID() };
    const res = await post(
      base + '/action',
      { memberId: host.memberId, message },
      { 'X-Seat-Token': host.seatToken }
    );
    assert.ok(res.ok);
    await res.body.cancel();
  }
  const p = await page();
  const start = performance.now();
  await p.goto(root + '/r/' + host.roomId);
  await p.getByText('随个代号').waitFor();
  const ready = performance.now() - start;
  await tap(p, '随个代号');
  const response = p.waitForResponse((r) => r.url().endsWith('/join'));
  const send = performance.now();
  await submit(p);
  await p.getByText('一起玩', { exact: true }).filter({ visible: true }).first().waitFor();
  const elapsed = performance.now() - send;
  const body = await (await response).body();
  assert.equal(JSON.parse(body).snapshot.whispers.length, notes);
  console.log(
    `Local Chrome, ${notes} notes | form ${Math.round(ready)} ms | enter ${Math.round(elapsed)} ms | join JSON ${body.length} bytes`
  );
  await p.context().close();
}
async function paths() {
  const a = await page(),
    b = await page(true);
  const url = await create(a);
  const id = url.split('/').pop();
  let gets = 0;
  await b.route('**/api/rooms/' + id, (route) => {
    gets++;
    return gets === 1 ? route.abort() : route.continue();
  });
  await b.goto(root);
  await tap(b, '输房号进入');
  await b.locator('form input').first().fill(id);
  await submit(b);
  await tap(b, '重新连接');
  await enter(b);
  assert.equal(gets, 2);
  await note(b, '第一张');
  await a.getByText('第一张', { exact: true }).first().waitFor();
  await b.route('**/action', (route) => route.abort(), { times: 1 });
  const input = await note(b, '第二张');
  await b.getByText(/还没确认送达/).waitFor();
  await capture(b, 'retry');
  const hint = await b.getByText(/还没确认送达/).boundingBox();
  assert.ok(hint.y + hint.height < 778, 'Delivery hint must clear the mobile tab bar');
  assert.equal(await input.inputValue(), '第二张');
  await tap(b, '重试');
  await a.getByText('第二张', { exact: true }).first().waitFor();
  await b.waitForFunction(() => document.querySelector('input[placeholder*="留一句话"]')?.value === '');
  await b.reload();
  await b.getByText('第二张', { exact: true }).first().waitFor();
  await a.goto(root);
  const resume = a.getByText('回到上次的角落');
  await resume.waitFor();
  await capture(a, 'return');
  assert.ok((await resume.boundingBox()).y < 800);
  await resume.tap();
  await a.getByText('第二张', { exact: true }).first().waitFor();
  await a.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await tap(a, '单房应急座位码');
  const seatCode = await a
    .getByRole('dialog')
    .getByText(/^\d{4}$/)
    .innerText();
  await a.keyboard.press('Escape');
  assert.ok((await post('rooms/' + id + '/reclaim', { seatCode })).ok);
  await a.getByText('单房应急验证', { exact: true }).waitFor();
  console.log('✓ existing WebSocket session closes after verified return');
  console.log('✓ one lookup per attempt, HTTP fallback, recovery, return visit');
  await a.context().close();
  await b.context().close();
}
async function ordering() {
  const a = await page(),
    b = await page();
  const url = await create(a);
  let release, ready;
  const gate = new Promise((r) => (release = r));
  const captured = new Promise((r) => (ready = r));
  await b.route('**/join', async (route) => {
    const response = await route.fetch();
    ready();
    await gate;
    await route.fulfill({ response });
  });
  await b.goto(url);
  await enter(b);
  await captured;
  await note(a, '次序测试');
  const text = b.getByText('次序测试', { exact: true }).first();
  await text.waitFor();
  const done = b.waitForResponse((r) => r.url().endsWith('/join'));
  release();
  await done;
  await delay(350);
  assert.ok(await text.isVisible());
  console.log('✓ late HTTP snapshot does not roll back WebSocket state');
  await a.context().close();
  await b.context().close();
}
async function quizFlow() {
  const a = await page(),
    b = await page();
  const url = await create(a, true);
  for (const p of [a, b]) {
    if (p === b) {
      await b.goto(url);
      await enter(b);
    }
    const option = p.locator('button[class*="min-h-[50px]"]:visible').first();
    await option.waitFor();
    for (let i = 1; i <= 5; i++) {
      await p.getByText(i + ' / 5', { exact: true }).waitFor();
      const box = await option.boundingBox();
      await p.touchscreen.tap(box.x + 25, box.y + 25);
      if (i === 1) await p.touchscreen.tap(box.x + 25, box.y + 25);
      await delay(240);
    }
    if (p === a) await a.getByText('复制悬念邀请发给 TA').filter({ visible: true }).waitFor();
  }
  for (const p of [a, b]) {
    const follow = p.getByText('复制追问发给 TA');
    await follow.waitFor();
    assert.ok((await follow.boundingBox()).y < 760);
  }
  await capture(a, 'quiz');
  await tap(a, '记忆');
  await a.getByText('我们的时光').waitFor();
  await capture(a, 'memory');
  await tap(a, '预览时光卡');
  const card = a.getByRole('dialog').locator('img');
  await card.waitFor();
  await capture(a, 'card');
  assert.deepEqual(
    await card.evaluate(async (img) => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }),
    [1080, 1440]
  );
  console.log('✓ private memory card preview 1080×1440');
  console.log('✓ double tap guard, both reports and above-fold follow-up');
  await a.context().close();
  await b.context().close();
}
async function reportFlow() {
  const p = await page();
  await create(p);
  await p.route('**/api/feedback', (route) => route.fulfill({ status: 503, body: 'unavailable' }), {
    times: 1,
  });
  await p.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await tap(p, '角落与隐私');
  await tap(p, '遇到骚扰或不当内容？举报并离开');
  await tap(p, '确认举报并离开');
  await tap(p, '重试举报');
  await p.getByText('已离开角落，举报已送达。').waitFor();
  assert.equal(await p.getByText('回到上次的角落').count(), 0);
  await p.context().close();
  console.log('✓ immediate exit and retry after report service failure');
}
async function closeRoomAndMetricsFlow(accelerated = false) {
  const host = await page(),
    guest = await page();
  if (accelerated) await host.setViewportSize({ width: 1280, height: 800 });
  const url = await create(host);
  const id = url.split('/').pop();
  await guest.goto(url);
  await enter(guest);
  await host.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await tap(host, '角落与隐私');
  await tap(host, '和平结束本次相遇（关闭此角落）');
  const profileExists = () => host.evaluate(
    (id) => Boolean(localStorage.getItem('twonook:room-profile:v1:' + id)), id
  );
  assert.equal(await profileExists(), true);
  const beforeWidth = await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.equal(beforeWidth, true);
  let closeRequests = 0;
  await host.route('**/api/rooms/' + id + '/action', async (route) => {
    if (route.request().postDataJSON()?.message?.type !== 'close_room') return route.continue();
    closeRequests++;
    if (closeRequests === 1) return route.fulfill({ status: 503, json: { ok: false } });
    if (!accelerated) return route.continue();
    // The server committed but the calling browser never received the response.
    await route.fetch();
    return route.abort();
  });
  await tap(host, '确认结束并关闭');
  await host.getByText(/还没确认角落是否关闭/).waitFor();
  assert.equal(await profileExists(), true);
  assert.equal(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal((await (await fetch(root + '/api/rooms/' + id)).json()).closed, false);
  assert.equal(await host.getByText(/已安静结束本次相遇/).count(), 0);
  if (!accelerated) {
    await tap(host, '再留一会儿');
    await tap(host, '和平结束本次相遇（关闭此角落）');
    await tap(host, '确认结束并关闭');
  } else await tap(host, '重试关闭');
  await host.getByText(/已安静结束本次相遇/).waitFor();
  assert.equal(await host.getByText('回到上次的角落').count(), 0);
  await guest.getByText('这次相遇已安静结束', { exact: true }).waitFor();
  const meta = await (await fetch(root + '/api/rooms/' + id)).json();
  assert.equal(meta.closed, true);
  assert.equal(closeRequests, 2);
  assert.equal(await profileExists(), false);
  if (accelerated) {
    const end = Date.now() + 14000;
    while ((await (await fetch(root + '/api/rooms/' + id)).json()).exists) {
      assert.ok(Date.now() < end, 'Closed room did not expire with guest still on end page');
      await delay(400);
    }
    assert.equal(await guest.getByText('这次相遇已安静结束', { exact: true }).isVisible(), true);
    console.log('✓ accelerated cleanup with end page open and lost close response');
  }
  assert.equal((await fetch(root + '/api/admin/metrics')).status, 401);
  await host.context().close();
  await guest.context().close();
  console.log('✓ graceful encounter closure notifies partner, closes room, and protects admin metrics');
}
async function acceleratedCleanup() {
  await stop();
  const cwd = join(state, 'timer');
  await mkdir(cwd);
  for (const file of ['src', 'dist', 'wrangler.jsonc', 'package.json', 'tsconfig.worker.json']) {
    await cp(join(process.cwd(), file), join(cwd, file), { recursive: true });
  }
  await symlink(join(process.cwd(), 'node_modules'), join(cwd, 'node_modules'), 'dir');
  const worker = join(cwd, 'src/worker/NookRoom.ts');
  const source = await readFile(worker, 'utf8');
  const timer = 'const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;';
  assert.ok(source.includes(timer));
  await writeFile(worker, withIdleClock(source.replace(timer, 'const SEVEN_DAYS_MS = 6000;')));
  await start(cwd);
  await closeRoomAndMetricsFlow(true);
  await verifyIdleSnapshots(root, post);
}

async function personalRecovery() {
  const host = await page(),
    friend = await page(),
    fresh = await page();
  await host.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: () => {
        throw Error('Unexpected share');
      },
    });
  });
  const url = await create(host);
  const roomId = url.split('/').pop();
  assert.equal(await host.getByRole('dialog').count(), 0);
  assert.equal(await host.getByText('查看个人钥匙').count(), 0);
  await friend.goto(url);
  await enter(friend);
  await note(friend, '先打个招呼');
  await tap(friend, '稍后再说');
  await friend.reload();
  await friend.getByText('先打个招呼', { exact: true }).first().waitFor();
  assert.equal(await friend.getByText('查看个人钥匙').count(), 0);
  await note(host, '下次还在这里见');
  const view = host.getByText('查看个人钥匙', { exact: true });
  await view.scrollIntoViewIfNeeded();
  await capture(host, 'reminder');
  await view.tap();
  const dialog = host.getByRole('dialog');
  await tap(host, '单房应急座位码');
  const key = dialog.getByText(/^\d{4}$/);
  const code = await key.innerText();
  assert.ok((await key.boundingBox()).y < 600);
  await capture(host, 'seat-settings');
  const local = await host.evaluate(
    (id) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + id)),
    roomId
  );
  assert.equal(local.seatCode, undefined);
  await tap(host, '生成单房恢复卡');
  const card = dialog.locator('img');
  await card.waitFor();
  assert.equal(await dialog.count(), 1);
  assert.equal(await dialog.getByText('分享图片').count(), 0);
  assert.deepEqual(
    await card.evaluate(async (img) => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }),
    [1080, 1440]
  );
  await capture(host, 'seat-card');
  const pending = host.waitForEvent('download');
  await tap(host, '保存原图');
  assert.equal((await pending).suggestedFilename(), 'twonook-private-seat.png');
  await host.keyboard.press('Escape');
  await tap(host, '设置个人钥匙');
  const phraseTabBtn = host.getByRole('dialog').last().getByRole('tab', { name: /专属名与密码/ });
  await phraseTabBtn.waitFor();
  await phraseTabBtn.click();
  await host.getByText('开启个人钥匙', { exact: true }).waitFor();
  assert.equal(await host.evaluate(() => localStorage.getItem('twonook:vault-code:v1')), null);
  const login = credentials();
  await enterCredentials(host, login);
  await tap(host, '开启个人钥匙');
  await tap(host, '备用找回方式');
  await tap(host, '生成恢复卡');
  await host.locator('[autocomplete=current-password]').fill(login.password);
  await tap(host, '确认');
  await tap(host, '保存个人恢复卡');
  await dialog.locator('img').waitFor();
  await dialog.locator('img').evaluate((img) => img.decode());
  assert.deepEqual(
    await dialog.locator('img').evaluate((img) => [img.naturalWidth, img.naturalHeight]),
    [1080, 1440]
  );
  await capture(host, 'key-card');
  assert.equal(await dialog.getByText('分享图片').count(), 0);
  await host.context().close();
  await friend.context().close();

  await fresh.goto(root);
  await tap(fresh, '找回角落');
  await capture(fresh, 'recover');
  await tap(fresh, '找回我的所有角落');
  await tap(fresh, '其他找回方式');
  await tap(fresh, '用旧版专属名或 8 位恢复码找回');
  await fresh.getByText('预览角落簿', { exact: true }).waitFor();
  await fresh.keyboard.press('Escape');
  await tap(fresh, '仅找回一个角落');
  await fresh.locator('form input').first().fill(roomId.toUpperCase());
  await tap(fresh, '下一步，验证座位码');
  const field = fresh.getByPlaceholder(/输入 4 位数字/);
  await field.waitFor();
  await capture(fresh, 'verify');
  await field.fill(code);
  await tap(fresh, '凭 4 位座位码回到座位');
  await fresh.getByText('下次还在这里见', { exact: true }).first().waitFor();
  const restored = await fresh.evaluate(
    (id) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + id)),
    roomId
  );
  assert.equal(restored.memberId, local.memberId);
  assert.notEqual(restored.seatToken, local.seatToken);
  await fresh.context().close();
  console.log(
    '✓ seat reminder, snooze, private downloads, opt-in backup and cross-browser return via Home'
  );
}

async function protectedRecovery() {
  const host = await (await post('rooms', { nickname: '小雨', passcode: '3210' })).json();
  const { snapshot } = await (
    await post('rooms/' + host.roomId + '/join', { ...host, nickname: '小雨' })
  ).json();
  const p = await page();
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mobile MicroMessenger/8.0' });
  });
  await p.setViewportSize({ width: 360, height: 740 });
  await p.goto(root);
  await tap(p, '找回角落');
  await tap(p, '仅找回一个角落');
  await p
    .locator('form input')
    .first()
    .fill(root + '/r/' + host.roomId + '#reclaim=verify');
  await submit(p);
  const seat = p.getByPlaceholder(/输入 4 位数字/),
    passcode = p.getByPlaceholder('输入 4 位角落口令');
  await seat.waitFor();
  await capture(p, 'protected');
  await seat.fill(snapshot.members[0].seatCode);
  assert.ok(await p.getByText('凭 4 位座位码回到座位').isDisabled());
  await passcode.fill('3210');
  await submit(p);
  await p.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await tap(p, '单房应急座位码');
  await tap(p, '生成单房恢复卡');
  await p.getByText('长按图片，选择「保存到手机」').waitFor();
  assert.equal(await p.getByText('保存原图').count(), 0);
  await capture(p, 'wechat');
  await p.keyboard.press('Escape');
  await tap(p, '语言：中文 → EN');
  if (!(await p.getByText('Create a private recovery card').isVisible()))
    await tap(p, 'Emergency seat code for this nook');
  await tap(p, 'Create a private recovery card');
  await p.getByText('Long-press and choose Save Image').waitFor();
  await capture(p, 'seat-en');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.context().close();
  console.log('✓ separate room passcode, bilingual recovery and simulated WeChat save-only preview');
}
async function legacySeat() {
  const p = await page();
  const url = await create(p);
  const key = 'twonook:room-profile:v1:' + url.split('/').pop();
  await p.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await tap(p, '单房应急座位码');
  const code = await p
    .getByRole('dialog')
    .getByText(/^\d{4}$/)
    .innerText();
  await p.goto(root);
  await p.evaluate((k) => {
    const entry = JSON.parse(localStorage.getItem(k));
    delete entry.seatToken;
    localStorage.setItem(k, JSON.stringify(entry));
  }, key);
  await p.goto(url);
  await tap(p, '单房应急验证');
  await p.getByPlaceholder(/输入 4 位数字/).fill(code);
  await p.locator('form button[type=submit]:visible').first().tap();
  await p.getByText('复制链接发给 TA', { exact: true }).waitFor();
  assert.ok(await p.evaluate((k) => Boolean(JSON.parse(localStorage.getItem(k)).seatToken), key));
  await p.context().close();
  console.log('✓ old device without token returns via personal seat code');
}
async function unifiedRecovery() {
  const alias = credentials().name;
  const pin = '0341',
    next = '050679';
  const target = await (await post('rooms', { nickname: '测试窗台' })).json();
  const { code } = await (
    await post('vault/bind-alias', {
      alias,
      pin,
      rooms: [{ ...target, nickname: '测试窗台', lastVisitedAt: Date.now() }],
    })
  ).json();
  assert.ok(code);
  const unrelated = (await (await post('vault/create', {})).json()).code;
  const change = async (args) => (await post('vault/change-pin', { alias, pin: next, ...args })).json();
  assert.equal((await change({})).ok, false);
  assert.equal((await change({ code: unrelated })).ok, false);
  assert.equal((await change({ code, alias: credentials().name })).ok, false);
  const p = await page();
  await p.setViewportSize({ width: 360, height: 740 });
  const actions = [];
  p.on('request', (r) => {
    const u = new URL(r.url());
    if (/^\/api\/(vault|key)\//.test(u.pathname)) actions.push(u.pathname);
  });
  const localCode = () => p.evaluate(() => localStorage.getItem('twonook:vault-code:v1'));
  const dialog = p.getByRole('dialog');
  await p.goto(root);
  await tap(p, '找回角落');
  await tap(p, '找回我的所有角落');
  await enterCredentials(p, { name: alias, password: pin }, true);
  await capture(p, 'unified-pin');
  assert.deepEqual(actions, []);
  await tap(p, '预览旧角落簿');
  await dialog.getByText('确认合并角落簿').waitFor();
  assert.deepEqual(actions, ['/api/vault/restore-alias']);
  assert.equal(await localCode(), null);
  await tap(p, '取消，不做更改');
  assert.equal(await localCode(), null);
  await tap(p, '找回我的所有角落');
  await enterCredentials(p, { name: alias, password: pin }, true);
  await tap(p, '预览旧角落簿');
  await tap(p, '修改旧版数字密码');
  const fields = dialog.locator('input[autocomplete=new-password]');
  await fields.first().waitFor();
  await capture(p, 'legacy-pin-edit');
  await fields.first().fill(next);
  await fields.last().fill(pin);
  await tap(p, '保存新密码');
  await dialog.getByText(/两次输入不一致/).waitFor();
  assert.equal(actions.length, 2);
  await fields.first().fill(pin);
  await tap(p, '保存新密码');
  await dialog.getByText(/与原密码不同/).waitFor();
  await fields.first().fill(next);
  await fields.last().fill(next);
  const saved = p.waitForResponse('**/api/vault/change-pin');
  await tap(p, '保存新密码');
  const res = await saved;
  assert.deepEqual(Object.keys(res.request().postDataJSON()).sort(), ['alias', 'code', 'pin']);
  assert.deepEqual(await res.json(), { ok: true });
  await dialog.getByText(/数字密码已修改/).waitFor();
  assert.equal(await localCode(), null);
  assert.ok(!actions.includes('/api/vault/sync'));
  await tap(p, '关闭，暂不合并');
  await tap(p, '找回我的所有角落');
  await enterCredentials(p, { name: alias, password: pin }, true);
  await tap(p, '预览旧角落簿');
  await dialog.getByText(/请核对旧版专属名/).waitFor();
  assert.equal(await localCode(), null);
  await dialog.locator('[autocomplete=current-password]').fill('1234567');
  const previous = actions.length;
  await tap(p, '找回所有角落');
  await dialog.getByText(/请输入 4–6 位旧版/).waitFor();
  assert.equal(actions.length, previous);
  assert.ok(!actions.some((s) => s.includes('/key/')));
  await p.context().close();
  const q = await page();
  await q.goto(root + '/r/' + target.roomId + '#reclaim=check');
  await tap(q, '用个人钥匙找回所有角落');
  await enterCredentials(q, { name: alias, password: next }, true);
  const preview = q.waitForRequest('**/api/vault/restore-alias');
  await tap(q, '预览旧角落簿');
  assert.equal((await preview).postDataJSON().targetRoomId, target.roomId);
  await q.getByText(/座位已验证，可以直接回座/).waitFor();
  await tap(q, '确认合并并绑定');
  await q.getByText('已合并 1 个角落，已回到原座位。').waitFor();
  assert.equal(await q.evaluate(() => localStorage.getItem('twonook:vault-code:v1')), code);
  await q.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await q
    .getByText(/云端角落簿已绑定/)
    .first()
    .tap();
  await tap(q, '修改旧版数字密码');
  await q.getByRole('dialog').last().getByText('保存新密码').waitFor();
  await q.context().close();
  for (let i = 0; i < 5; i++) {
    const wrong = await (await post('vault/restore-alias', { alias, pin })).json();
    assert.equal(wrong.errorCode, i === 4 ? 'RATE_LIMITED' : 'PIN_INVALID');
  }
  const locked = await (await post('vault/restore-alias', { alias, pin: next })).json();
  assert.equal(locked.errorCode, 'RATE_LIMITED');
  console.log(
    '✓ direct legacy PIN recovery, preview-only cancel, change with no binding or room upload, old PIN invalid, new PIN returns to original seat, throttling'
  );
}

async function recoverBackup() {
  const nickname = '本机测试';
  const host = await (await post('rooms', { nickname })).json();
  const base = 'rooms/' + host.roomId;
  const { snapshot } = await (await post(base + '/join', { ...host, nickname })).json();
  const seatCode = snapshot.members[0].seatCode;
  const alias = '恢复测试',
    pin = '7346';
  const entry = {
    roomId: host.roomId,
    memberId: host.memberId,
    nickname,
    avatar: 'cat',
    lastVisitedAt: Date.now(),
  };
  const { code } = await (await post('vault/bind-alias', { alias, pin, rooms: [entry] })).json();
  const preview = async () =>
    (await post('vault/sync', { code, preview: true, targetRoomId: host.roomId })).json();
  const before = await preview();
  assert.equal(before.targetSeat, 'needs_key');
  assert.equal(before.credentialCount, 0);
  assert.deepEqual(Object.keys(before).sort(), ['code', 'count', 'credentialCount', 'ok', 'targetSeat']);
  async function openBook(id, hint) {
    const p = await page(true);
    await p.goto(root + '/r/' + id + '#reclaim=verify');
    await tap(p, '用个人钥匙找回所有角落');
    await tap(p, '其他找回方式');
    await tap(p, '用旧版专属名或 8 位恢复码找回');
    const modal = p.getByRole('dialog');
    await modal.locator('input').first().fill(alias);
    await modal.locator('input').last().fill(pin);
    const req = p.waitForRequest('**/api/vault/restore-alias');
    await tap(p, '预览角落簿');
    assert.deepEqual(Object.keys((await req).postDataJSON()).sort(), [
      'alias',
      'pin',
      'preview',
      'targetRoomId',
    ]);
    await modal.getByText(hint).waitFor();
    return p;
  }

  const other = await (await post('rooms', { nickname })).json();
  const missing = await openBook(other.roomId, /没有收录当前角落/);
  await missing.route('**/api/vault/sync', (route) => route.abort(), { times: 1 });
  await tap(missing, '确认合并并绑定');
  await missing.getByText(/未确认合并/).waitFor();
  assert.equal(await missing.evaluate(() => localStorage.getItem('twonook:vault-code:v1')), null);
  await tap(missing, '确认合并并绑定');
  await missing.getByText(/备份里没有这个角落/).waitFor();
  await missing.route('**/api/vault/sync', route => route.abort(), { times: 1 });
  await tap(missing, '重新检查座位');
  await missing.getByText('暂时无法检查座位，请稍后重试。', { exact: true }).waitFor();
  assert.equal(await missing.getByText(/备份里没有这个角落/).count(), 0);
  assert.equal(await missing.getByText(/已验证.*个座位/).count(), 0);
  await tap(missing, '重新检查座位');
  await missing.getByText(/备份里没有这个角落/).waitFor();
  assert.equal(await missing.getByText('暂时无法检查座位，请稍后重试。', { exact: true }).count(), 0);
  await missing.getByRole('link', { name: '查看已找回的角落' }).waitFor();
  await missing.context().close();

  const old = await openBook(host.roomId, /合并时会检查本机/);
  await capture(old, 'old-book');
  const gate = Promise.withResolvers();
  await old.route(
    '**/api/vault/sync',
    async (route) => {
      await gate.promise;
      await route.continue();
    },
    { times: 1 }
  );
  await tap(old, '确认合并并绑定');
  await old.getByText('正在合并角落簿…').waitFor();
  await old.keyboard.press('Escape');
  assert.ok(await old.getByRole('button', { name: '正在合并角落簿…' }).isDisabled());
  await capture(old, 'merging-book');
  gate.resolve();
  await old.getByText(/这个角落只备份了房间记录/).waitFor();
  await old.getByText('共 1 个角落，已验证 0 个座位。').waitFor();
  const key = old.getByPlaceholder(/输入 4 位数字/);
  assert.equal(await key.count(), 0);
  await capture(old, 'verify-book');
  await tap(old, '单房应急验证');
  await key.waitFor();
  await old.route('**/api/vault/sync', (route) => route.abort(), { times: 1 });
  await key.fill(seatCode);
  await tap(old, '凭 4 位座位码回到座位');
  await old.getByText(/云端备份尚未确认/).waitFor();
  assert.equal((await preview()).targetSeat, 'needs_key');
  await capture(old, 'retry-book');
  await tap(old, '重试备份');
  await old.getByText('已回到原座位，云端备份已更新。').waitFor();
  const after = await preview();
  assert.equal(after.targetSeat, 'verified');
  assert.equal(after.credentialCount, 1);
  assert.deepEqual(Object.keys(after).sort(), Object.keys(before).sort());
  await old.context().close();

  const fresh = await openBook(host.roomId, /座位已验证，可以直接回座/);
  await fresh.route('**/join', async (route) => {
    await delay(650);
    await route.continue();
  });
  await tap(fresh, '确认合并并绑定');
  await fresh.getByText(/正在验证你的座位/).waitFor();
  await fresh.getByText('已合并 1 个角落，已回到原座位。').waitFor();
  await fresh.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await fresh
    .getByText(/云端角落簿已绑定/)
    .first()
    .tap();
  await fresh.getByText(/座位已验证，可以直接回座/).waitFor();
  await capture(fresh, 'checked-book');
  await fresh.context().close();
  assert.equal((await post(base + '/reclaim', { seatCode })).status, 200);
  assert.equal((await preview()).targetSeat, 'expired');
  const stale = await openBook(host.roomId, /座位凭据已失效/);
  await tap(stale, '确认合并并绑定');
  await stale.getByText(/原座位凭据已失效。请在仍能入座/).waitFor();
  await stale.context().close();
  console.log(
    '✓ room-specific preview, merge progress, key recovery, backup retry, direct return and expired seat'
  );
}

async function verifyLegacyRepair() {
  const entries = await Promise.all(
    Array.from({ length: 11 }, async (_, i) => {
      const nickname = '回座' + i;
      const room = await (await post('rooms', { nickname })).json();
      return { ...room, nickname, avatar: 'cat', lastVisitedAt: Date.now() - 5000 };
    })
  );
  const [a, b] = entries;
  const missing = entries.map((r) => ({ ...r, seatToken: undefined, lastVisitedAt: Date.now() }));
  const { code } = await (await post('vault/create', { rooms: missing })).json();
  const sync = async (rooms = [], checkSeats = true) =>
    (await post('vault/sync', { code, rooms, checkSeats })).json();
  const newPhone = await page();
  const open = async (p, entry) => {
    await p.goto(root + '/r/' + entry.roomId + '#reclaim=verify');
    await tap(p, '用个人钥匙找回所有角落');
    await tap(p, '其他找回方式');
    await tap(p, '用旧版专属名或 8 位恢复码找回');
    await tap(p, '8 位恢复码');
    await p.getByRole('dialog').locator('input').last().fill(code);
    await tap(p, '预览');
    await p.getByText(/合并时会检查本机/).waitFor();
  };
  await open(newPhone, a);
  await tap(newPhone, '确认合并并绑定');
  await newPhone.getByText('共 11 个角落，已验证 0 个座位。').waitFor();
  assert.equal(await newPhone.getByPlaceholder(/输入 4 位数字/).count(), 0);
  await capture(newPhone, 'book-11');
  await newPhone.route('**/api/vault/sync', (r) => r.abort(), { times: 1 });
  await tap(newPhone, '重新检查座位');
  await newPhone.getByRole('alert').waitFor();
  assert.equal(await newPhone.getByPlaceholder(/输入 4 位数字/).count(), 0);
  // An upgrade attempted on a fresh phone must leave the old binding intact until seats arrive.
  const upgrading = await page();
  await upgrading.goto(root + '/#sync=' + code);
  await tap(upgrading, '预览');
  await tap(upgrading, '确认合并并绑定');
  await tap(upgrading, '升级为一把个人钥匙');
  const login = credentials();
  await enterCredentials(upgrading, login);
  let setups = 0;
  upgrading.on('request', (r) => {
    if (r.url().endsWith('/key/setup')) setups++;
  });
  await tap(upgrading, '开启个人钥匙');
  await upgrading.getByText(/暂时没有可关联的座位/).waitFor();
  assert.equal(setups, 0);
  assert.equal(await upgrading.evaluate(() => localStorage.getItem('twonook:vault-code:v1')), code);
  const raced = await page();
  await open(raced, b);
  // A room profile may outlive its entry in the recent list. Check the exact room only.
  const orphan = await page();
  await open(orphan, entries[2]);
  await orphan.evaluate(
    (r) => localStorage.setItem('twonook:room-profile:v1:' + r.roomId, JSON.stringify(r)),
    entries[2]
  );
  await tap(orphan, '确认合并并绑定');
  await orphan.getByText('已合并 11 个角落，已回到原座位。').waitFor();
  await orphan.context().close();
  const original = await page();
  await original.goto(root);
  await original.evaluate(
    ({ code, entries }) => {
      localStorage.setItem('twonook:vault-code:v1', code);
      localStorage.setItem(
        'twonook:recent-rooms:v1',
        JSON.stringify(entries.map(({ roomId, lastVisitedAt }) => ({ roomId, lastVisitedAt })))
      );
      for (const r of entries)
        localStorage.setItem('twonook:room-profile:v1:' + r.roomId, JSON.stringify(r));
    },
    { code, entries }
  );
  const auto = original.waitForResponse('**/api/vault/sync');
  await original.reload();
  assert.equal((await (await auto).json()).rooms.filter((r) => r.seatToken).length, 11);
  await original.context().close();
  const checked = await sync();
  assert.equal(Object.values(checked.seatStates).filter((x) => x === 'verified').length, 11);
  const stale = await sync([
    { ...a, seatToken: crypto.randomUUID(), lastVisitedAt: Date.now() + 10000 },
  ]);
  assert.equal(stale.rooms.find((r) => r.roomId === a.roomId).seatToken, a.seatToken);
  const other = {
    ...a,
    memberId: 'anothermember',
    nickname: '另一位',
    seatToken: crypto.randomUUID(),
    newSeat: true,
  };
  assert.equal((await post('rooms/' + a.roomId + '/join', other)).status, 200);
  const conflict = await sync([other]);
  assert.equal(conflict.seatStates[a.roomId], 'conflict');
  assert.equal(conflict.rooms.find((r) => r.roomId === a.roomId).memberId, a.memberId);
  await tap(raced, '确认合并并绑定');
  await raced.getByText('已合并 11 个角落，已回到原座位。').waitFor();
  await raced.context().close();
  await tap(newPhone, '重新检查座位');
  await newPhone.getByText('已合并 11 个角落，已回到原座位。').waitFor();
  const local = await newPhone.evaluate(
    (id) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + id)),
    a.roomId
  );
  assert.equal(local.memberId, a.memberId);
  assert.equal(local.seatToken, a.seatToken);
  await newPhone.context().close();
  await tap(upgrading, '开启个人钥匙');
  await upgrading.getByText('已关联 11 个角落。', { exact: true }).waitFor();
  assert.equal(setups, 1);
  await upgrading.context().close();
  const restored = await page();
  await restored.goto(root + '/r/' + a.roomId + '#reclaim=check');
  await tap(restored, '用个人钥匙找回所有角落');
  await enterCredentials(restored, login, true);
  await tap(restored, '找回所有角落');
  await restored.getByText('已合并 11 个角落，已回到原座位。').waitFor();
  const identity = await restored.evaluate(
    (id) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + id)),
    a.roomId
  );
  assert.equal(identity.memberId, a.memberId);
  assert.notEqual(identity.seatToken, a.seatToken);
  await restored.context().close();
  console.log(
    '✓ empty upgrade retained original binding, one-step upgrade and subsequent password-only return'
  );
  console.log(
    '✓ 11 seats repaired on original device, interrupted retry, preview race, mismatched member and stale token protected'
  );
}

async function vaultFlow() {
  const p = await page();
  await create(p);
  const { code } = await (await post('vault/create', { rooms: [] })).json();
  const requests = [];
  p.on('request', (r) => {
    if (r.url().endsWith('/vault/sync')) requests.push(r.postDataJSON());
  });
  await p.goto(root + '/?sync=' + code);
  await tap(p, '预览');
  await capture(p, 'merge');
  await tap(p, '取消，不做更改');
  assert.equal(requests.length, 1);
  assert.ok(requests[0].preview && !requests[0].rooms);
  assert.equal(await p.evaluate(() => localStorage.getItem('twonook:vault-code:v1')), null);
  await p.goto(root + '/#sync=' + code);
  await tap(p, '预览');
  await tap(p, '确认合并并绑定');
  await p.getByText('已合并并绑定角落簿。').waitFor();
  assert.ok(requests.some((r) => r.rooms?.length === 1));
  const other = await page();
  await other.goto(root + '/#sync=' + code);
  await tap(other, '预览');
  await tap(other, '确认合并并绑定');
  await other.getByText('已合并并绑定角落簿。').waitFor();
  await other.keyboard.press('Escape');
  await tap(other, '回到上次的角落');
  await other.getByText('复制链接发给 TA', { exact: true }).waitFor();
  await other.goto(root);
  const removal = other.getByRole('button', { name: /^从列表移除/ }).first();
  await removal.tap();
  await tap(other, '仅移除本机列表项');
  await other.reload();
  await other.getByText('随个代号').waitFor();
  const count = async () => (await (await post('vault/sync', { code, preview: true })).json()).count;
  assert.equal(await count(), 1);
  assert.equal(await other.getByText('回到上次的角落').count(), 0);
  await p.goto(root);
  await p
    .getByRole('button', { name: /^从列表移除/ })
    .first()
    .tap();
  await tap(p, '同时移除云端备份');
  await p.getByText('回到上次的角落').waitFor({ state: 'hidden' });
  assert.equal(await count(), 0);
  const stale = requests.find((r) => r.rooms?.length === 1);
  assert.deepEqual((await (await post('vault/sync', stale)).json()).rooms, []);
  console.log('✓ local removal, explicit cloud removal and stale device sync');
  await other.context().close();
  console.log('✓ restore preview, cancel and explicit merge');
  await p.context().close();
}
// Optional rehearsal against the actual v2.10 sources, with a notice-only backport.
async function seedLegacyRoom() {
  const cwd = join(state, 'legacy');
  await mkdir(cwd);
  const archive = execFileSync(
    'git',
    [
      'archive',
      'a22c68a0333cfdd93f555675dfd5e1eb002dcfac',
      'src',
      'public',
      'index.html',
      'package.json',
      'vite.config.ts',
      'tsconfig.web.json',
      'tsconfig.worker.json',
      'wrangler.jsonc',
    ],
    { maxBuffer: 64 * 1024 * 1024 }
  );
  execFileSync('tar', ['-xf', '-'], { cwd, input: archive });
  execFileSync('git', ['apply', join(process.cwd(), 'scripts/v2.10-seat-notice.patch')], { cwd });
  await symlink(join(process.cwd(), 'node_modules'), join(cwd, 'node_modules'), 'dir');
  execFileSync('npm', ['run', 'build'], { cwd, stdio: 'inherit' });
  await start(cwd);
  const host = await (await post('rooms', { nickname: '云朵', passcode: '2468' })).json();
  const base = 'rooms/' + host.roomId;
  const profile = { nickname: '云朵', avatar: 'cloud', memberId: host.memberId };
  const legacy = await (await post(base + '/join', profile)).json();
  assert.ok(legacy.snapshot);
  const message = { type: 'send_whisper', text: '升级前留下的纸条' };
  assert.ok((await post(base + '/action', { memberId: host.memberId, message })).ok);
  const { code } = await (
    await post('vault/create', {
      rooms: [{ ...profile, roomId: host.roomId, lastVisitedAt: Date.now() }],
    })
  ).json();
  const p = await page();
  await p.goto(root);
  await p.evaluate(
    ({ id, profile }) => localStorage.setItem('twonook:room-profile:v1:' + id, JSON.stringify(profile)),
    { id: host.roomId, profile }
  );
  await p.goto(root + '/r/' + host.roomId);
  await p.getByText(/升级后，回到这个角落/).tap();
  const seatCode = await p
    .getByRole('dialog')
    .getByText(/^\d{4}$/)
    .innerText();
  assert.equal(seatCode, legacy.snapshot.members[0].seatCode);
  const directHost = await (await post('rooms', { nickname: '晴空' })).json();
  const directProfile = { nickname: '晴空', avatar: 'sun', memberId: directHost.memberId };
  const directLegacy = await (await post('rooms/' + directHost.roomId + '/join', directProfile)).json();
  assert.ok(directLegacy.snapshot);
  const directSeatCode = directLegacy.snapshot.members[0].seatCode;
  assert.ok(
    (
      await post('rooms/' + directHost.roomId + '/action', {
        memberId: directHost.memberId,
        message: { type: 'send_whisper', text: '原设备直接进房的旧纸条' },
      })
    ).ok
  );
  await p.context().close();
  await stop();
  return { host, profile, seatCode, code, directHost, directProfile, directSeatCode };
}

async function verifyUpgrade({ host, profile, seatCode, code, directHost, directProfile, directSeatCode }) {
  const base = 'rooms/' + host.roomId;
  // Passive background sync and read-only preview must not mint tokens prematurely.
  const backup = await (await post('vault/sync', { code })).json();
  assert.equal(backup.rooms[0].roomId, host.roomId);
  assert.equal(backup.rooms[0].seatToken, undefined);
  const check = async () =>
    (await post('vault/sync', { code, preview: true, targetRoomId: host.roomId })).json();
  assert.equal((await check()).targetSeat, 'needs_key');
  // Untrusted brand-new vault supplying ONLY public { roomId, memberId } must NOT mint a token!
  const { code: spoofCode } = await (await post('vault/create', { rooms: [] })).json();
  const spoofAttempt = await (
    await post('vault/sync', {
      code: spoofCode,
      checkSeats: true,
      rooms: [{ roomId: host.roomId, memberId: host.memberId, nickname: '云朵', lastVisitedAt: Date.now() }],
    })
  ).json();
  assert.equal(spoofAttempt.seatStates[host.roomId], 'needs_key');
  assert.equal(spoofAttempt.rooms[0].seatToken, undefined);
  // Even after resync and persistence, identity-only rows cannot become authorization.
  for (const book of [spoofCode, code]) {
    const checked = await (await post('vault/sync', { code: book, checkSeats: true })).json();
    assert.equal(checked.seatStates[host.roomId], 'needs_key');
    assert.equal(checked.rooms[0].seatToken, undefined);
  }
  // v2.10 stored names and member IDs without proof. Complete verification once, then
  // the book can restore this seat on every device without further prompts.
  const proof = await (await post(base + '/reclaim', { seatCode, passcode: '2468' })).json();
  assert.ok(proof.seatToken);
  const migrated = await (await post('vault/sync', {
    code, checkSeats: true, rooms: [{ ...backup.rooms[0], seatToken: proof.seatToken }]
  })).json();
  assert.equal(migrated.seatStates[host.roomId], 'verified');
  const migratedToken = migrated.rooms[0].seatToken;
  assert.ok(migratedToken);
  assert.equal((await check()).targetSeat, 'verified');
  // Repeated checkSeats on the same vault is idempotent and does not rotate or overwrite the token.
  const repeated = await (await post('vault/sync', { code, checkSeats: true })).json();
  assert.equal(repeated.rooms[0].seatToken, migratedToken);
  assert.equal((await (await post('vault/sync', { code: spoofCode, checkSeats: true })).json()).rooms[0].seatToken, undefined);
  // Once migrated, joining without seatToken is permanently rejected.
  assert.equal((await post(base + '/join', profile)).status, 403);
  const joined = await (await post(base + '/join', { ...profile, seatToken: migratedToken })).json();
  assert.equal(joined.snapshot.members[0].id, host.memberId);
  assert.equal(joined.snapshot.whispers[0].text, '升级前留下的纸条');
  // Emergency 4-digit seat code reclaim still works, rotates the token, and invalidates any prior claim.
  const renewed = await (await post(base + '/reclaim', { seatCode, passcode: '2468' })).json();
  assert.notEqual(renewed.seatToken, migratedToken);
  assert.equal((await post(base + '/join', { ...profile, seatToken: migratedToken })).status, 403);
  const { snapshot } = await (await post(base + '/join', renewed)).json();
  assert.equal(snapshot.members[0].id, host.memberId);
  assert.equal(snapshot.whispers[0].text, '升级前留下的纸条');
  const update = { ...backup.rooms[0], seatToken: renewed.seatToken, lastVisitedAt: Date.now() };
  await post('vault/sync', { code, rooms: [update] });
  const restored = await (await post('vault/sync', { code })).json();
  assert.equal(restored.rooms[0].seatToken, renewed.seatToken);
  assert.equal((await check()).targetSeat, 'verified');
  // Direct /join with ONLY public identity (memberId + nickname) must NEVER mint a seatToken.
  const directBase = 'rooms/' + directHost.roomId;
  assert.equal((await post(directBase + '/join', directProfile)).status, 403);
  // Verifying with the room's 4-digit personal seat code reclaims the unmigrated seat cleanly.
  const directReclaimed = await (
    await post(directBase + '/reclaim', { seatCode: directSeatCode })
  ).json();
  assert.ok(directReclaimed.ok && directReclaimed.seatToken);
  const directJoined = await (await post(directBase + '/join', directReclaimed)).json();
  assert.equal(directJoined.snapshot.whispers[0].text, '原设备直接进房的旧纸条');
  assert.equal((await post(directBase + '/join', directProfile)).status, 403);
  console.log(
    '✓ v2.10 hardened legacy vault migration (spoof blocked, public-only direct join blocked, reclaim & rotation verified)'
  );
}

async function v2151HardeningFlow() {
  // P0-1: API requests on www.twonook.com Host header must not 301-redirect (which breaks POST fetch).
  const wwwRes = await fetch(root + '/api/vault/restore-alias', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Host: 'www.twonook.com' },
    body: '{}',
    redirect: 'manual',
  });
  assert.equal(wwwRes.status, 400);

  // P1-1: OG preview crawler must not inflate invite_opened, while human meta lookup counts once; room created counts once.
  const metricsBefore = await (
    await fetch(root + '/api/admin/metrics', { headers: { Authorization: 'Bearer test-admin-key' } })
  ).json();
  const sumField = (rows, field) => rows.reduce((acc, r) => acc + (r[field] ?? 0), 0);
  const createdBefore = sumField(metricsBefore.days, 'created');
  const openedBefore = sumField(metricsBefore.days, 'inviteOpened');

  const host = await (await post('rooms', { nickname: '阿青' })).json();
  // Simulated OG crawler fetching /r/:id should NOT increment invite_opened.
  await fetch(root + '/r/' + host.roomId, {
    headers: { 'User-Agent': 'MicroMessenger/8.0.0' },
  });
  // Wait briefly for waitUntil metric delivery.
  await new Promise((r) => setTimeout(r, 150));
  const metricsAfterOg = await (
    await fetch(root + '/api/admin/metrics', { headers: { Authorization: 'Bearer test-admin-key' } })
  ).json();
  assert.equal(sumField(metricsAfterOg.days, 'created'), createdBefore + 1);
  assert.equal(sumField(metricsAfterOg.days, 'inviteOpened'), openedBefore);

  // Real join-screen metadata lookup increments invite_opened exactly once.
  await fetch(root + '/api/rooms/' + host.roomId);
  await fetch(root + '/api/rooms/' + host.roomId);
  await new Promise((r) => setTimeout(r, 150));
  const metricsAfterHuman = await (
    await fetch(root + '/api/admin/metrics', { headers: { Authorization: 'Bearer test-admin-key' } })
  ).json();
  assert.equal(sumField(metricsAfterHuman.days, 'inviteOpened'), openedBefore + 1);

  // P0-3: Save 20 wall notes and confirm snapshot stays capped at 16 while paginated endpoint returns all 20 without dupes/skips.
  const act = (message) =>
    post(
      'rooms/' + host.roomId + '/action',
      { memberId: host.memberId, message },
      { 'X-Seat-Token': host.seatToken }
    );
  await act({
    type: 'stroke_commit',
    board: 'free',
    stroke: {
      id: 'st-seed',
      authorId: host.memberId,
      color: '#3D5B4D',
      width: 4,
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.5, y: 0.5 },
      ],
    },
  });
  for (let i = 1; i <= 20; i++) {
    const r = await act({ type: 'pin_note', caption: `第 ${i} 张纪念画` });
    assert.equal(r.status, 200);
  }
  const snapRes = await (
    await fetch(
      root + '/api/rooms/' + host.roomId + '/snapshot?memberId=' + encodeURIComponent(host.memberId),
      { headers: { 'X-Seat-Token': host.seatToken } }
    )
  ).json();
  assert.equal(snapRes.snapshot.wallNotes.length, 16);
  assert.equal(snapRes.snapshot.wallNoteTotalCount, 20);

  // Paginate through all 20 notes in pages of 8.
  const collected = [];
  let cursor = '';
  for (let pageIdx = 0; pageIdx < 5; pageIdx++) {
    const res = await (
      await fetch(
        root +
          '/api/rooms/' +
          host.roomId +
          '/wall-notes?memberId=' +
          encodeURIComponent(host.memberId) +
          '&limit=8' +
          cursor,
        { headers: { 'X-Seat-Token': host.seatToken } }
      )
    ).json();
    assert.ok(res.ok);
    assert.equal(res.total, 20);
    collected.push(...res.notes);
    if (!res.hasMore) break;
    const last = res.notes[res.notes.length - 1];
    cursor = `&before=${last.createdAt}&beforeId=${encodeURIComponent(last.id)}`;
  }
  assert.equal(collected.length, 20);
  assert.equal(new Set(collected.map((n) => n.id)).size, 20);
  assert.ok(collected.some((n) => n.caption === '第 1 张纪念画'));
  assert.ok(collected.some((n) => n.caption === '第 20 张纪念画'));

  // Explicit delete removes one note and drops total to 19.
  const oldestNote = collected[collected.length - 1];
  await act({ type: 'delete_note', noteId: oldestNote.id });
  const afterDel = await (
    await fetch(
      root + '/api/rooms/' + host.roomId + '/wall-notes?memberId=' + encodeURIComponent(host.memberId) + '&limit=5',
      { headers: { 'X-Seat-Token': host.seatToken } }
    )
  ).json();
  assert.equal(afterDel.total, 19);

  // P1-2: Idempotent requestId on bucket_add prevents duplicates on retry + UI rollback & retry banner on failure.
  const reqId = '11111111-1111-4111-8111-111111111111';
  await act({ type: 'bucket_add', text: '一起看一次日出', requestId: reqId });
  await act({ type: 'bucket_add', text: '一起看一次日出', requestId: reqId });
  const snapAfterDup = await (
    await fetch(
      root + '/api/rooms/' + host.roomId + '/snapshot?memberId=' + encodeURIComponent(host.memberId),
      { headers: { 'X-Seat-Token': host.seatToken } }
    )
  ).json();
  assert.equal(
    snapAfterDup.snapshot.bucketList.filter((i) => i.text === '一起看一次日出').length,
    1
  );

  const wish = snapAfterDup.snapshot.bucketList[0];
  const finishWish = {
    type: 'bucket_toggle', itemId: wish.id, done: true, expectedVersion: 0,
    requestId: crypto.randomUUID(), memoryNote: '清晨',
  };
  const writeWish = async (msg) => (await (await act(msg)).json()).snapshot;
  const first = await writeWish(finishWish);
  const replayed = await writeWish(finishWish);
  assert.equal(replayed.bucketList[0].done, true);
  assert.equal(replayed.bucketList[0].memoryNote, '清晨');
  assert.equal(replayed.warmthPoints, first.warmthPoints);
  await writeWish({ ...finishWish, done: false, expectedVersion: 1, requestId: crypto.randomUUID() });
  for (const requestId of [finishWish.requestId, crypto.randomUUID()]) {
    const late = await writeWish({ ...finishWish, requestId });
    assert.equal(late.bucketList[0].done, false);
    assert.equal(late.bucketList[0].version, 2);
  }
  console.log('✓ replayed and stale wish completions cannot undo newer changes');

  // Browser check for P1-2 rollback + retry AND P1-3 pure HTTP polling rev update (no WebSocket).
  const p = await page(true);
  let failAction = true;
  await p.route('**/api/rooms/' + host.roomId + '/action', (route) => {
    if (failAction) return route.fulfill({ status: 503, body: '{"ok":false}' });
    return route.continue();
  });
  await p.goto(root);
  await p.evaluate(
    ({ id, host }) =>
      localStorage.setItem(
        'twonook:room-profile:v1:' + id,
        JSON.stringify({
          memberId: host.memberId,
          seatToken: host.seatToken,
          nickname: '阿青',
          avatar: 'cat',
        })
      ),
    { id: host.roomId, host }
  );
  await p.goto(root + '/r/' + host.roomId);
  await tap(p, '记忆');
  // P0-3 UI check: click "加载更早的纪念作品" in PolaroidGalleryWall and confirm older work #1 appears.
  await p.getByRole('button', { name: /加载更早的纪念作品/ }).click();
  const cards = p.locator('article').filter({ hasText: /第 [0-9]+ 张纪念画/ });
  const card = (i) => cards.filter({ hasText: '第 ' + i + ' 张纪念画' });
  await card(2).waitFor();
  assert.equal(await cards.count(), 19);
  const pin = { type: 'pin_note', caption: '第 21 张纪念画', requestId: crypto.randomUUID() };
  await act(pin);
  await act(pin);
  await card(21).waitFor();
  await card(2).waitFor();
  assert.equal(await cards.count(), 20);
  assert.equal(await card(5).count(), 1);
  await card(2).getByRole('button', { name: '删除此纪念作品' }).click();
  await tap(p, '确认删');
  await p.getByText(/还没确认作品是否删除/).waitFor();
  assert.equal(await cards.count(), 20);
  assert.equal(await card(2).getByText('拍立得', { exact: true }).isVisible(), true);
  failAction = false;
  await tap(p, '重试');
  await card(2).waitFor({ state: 'hidden' });
  await card(3).waitFor();
  assert.equal(await cards.count(), 19);
  failAction = true;
  console.log('✓ gallery boundary, duplicate pin, failed archive deletion and retry');
  await p.getByText('一起想做的小事清单').click();
  const bucketInput = p.getByPlaceholder(/写一件想一起做的小事/);
  await bucketInput.fill('周末去海边散步');
  await bucketInput.press('Enter');
  await p.getByText('还没确认刚才的更改是否保存，请检查后重试。').waitFor();
  assert.equal(await p.getByText('周末去海边散步').count(), 0);
  failAction = false;
  await tap(p, '重试');
  await p.getByText('周末去海边散步').waitFor();

  // P1-3: Pure HTTP polling picks up partner online/offline rev change even when numeric revision is unchanged!
  const partner = await (
    await post('rooms/' + host.roomId + '/join', {
      type: 'join',
      memberId: 'partnerrev01',
      seatToken: '22222222-2222-4222-8222-222222222222',
      newSeat: true,
      nickname: '小满',
      avatar: 'leaf',
    })
  ).json();
  assert.ok(partner.ok);
  await tap(p, '窗台');
  await p.getByText('小满').first().waitFor({ timeout: 8000 });
  await p.context().close();
  console.log('✓ v2.15.2 reliability: www API, 20-work pagination, funnel accuracy, rollback/idempotency & poll rev verified');
}

async function sharedRituals() {
  const host = await (await post('rooms',{nickname:'云朵'})).json();
  const base='rooms/'+host.roomId;
  const guest={memberId:'guestcare2026',nickname:'叶子',avatar:'leaf',seatToken:crypto.randomUUID(),newSeat:true,type:'join'};
  await post(base+'/join',guest);
  const action=async(who,message)=>(await(await post(base+'/action',{memberId:who.memberId,message},{'X-Seat-Token':who.seatToken})).json()).snapshot;
  const snap=async who=>(await(await fetch(root+'/api/'+base+'/snapshot?memberId='+who.memberId,{headers:{'X-Seat-Token':who.seatToken}})).json()).snapshot;
  await action(host,{type:'invite_daily_fortune'});
  assert.equal((await snap(guest)).dailyFortune.invitedBy,host.memberId);
  await action(guest,{type:'draw_daily_fortune'});
  assert.ok((await snap(host)).dailyFortune.drawnByIds.includes(guest.memberId));
  await action(host,{type:'pictionary_start',wordId:'w08'});
  let drawing=await snap(host), hidden=await snap(guest);
  assert.equal(hidden.pictionary.wordZh,undefined);
  await action(guest,{type:'pictionary_stop',roundId:drawing.pictionary.roundId});
  hidden=await snap(guest);
  assert.equal(hidden.pictionary.wordZh,'围巾');
  assert.equal(hidden.pictionary.solved,false);
  assert.equal(hidden.wallNoteTotalCount,0);
  await action(host,{type:'pictionary_start',wordId:'w02'});
  drawing=await snap(host);
  await action(host,{type:'stroke_commit',board:'pictionary',stroke:{
    id:'ritual-sketch',authorId:host.memberId,color:'#3D5B4D',width:4,
    points:[{x:0.1,y:0.1},{x:0.5,y:0.5}]
  }});
  const guess={type:'pictionary_guess',roundId:drawing.pictionary.roundId,text:'雪人'};
  await action(guest,guess); await action(guest,guess);
  const solved=await snap(host);
  assert.equal(solved.wallNoteTotalCount,1);
  assert.ok(solved.wallNotes[0].caption.includes('雪人'));
  assert.equal(solved.wallNotes[0].strokes.length,1);
  await action(host,{type:'workout_action',action:'start',activity:'meditate',durationSec:3600});
  assert.equal((await snap(guest)).workoutSession.durationSec,3600);
  await action(host,{type:'workout_action',action:'start',durationSec:10800});
  assert.equal((await snap(guest)).workoutSession.durationSec,10800);
  const care=async(who,kind,text)=>action(who,{type:'care_action',action:kind,text,requestId:crypto.randomUUID()});
  await care(host,'save','谢谢你陪我走回家');
  assert.equal((await snap(guest)).care.happy.length,1);
  await care(host,'join'); await care(host,'wish','不该先发出来');
  assert.equal((await snap(host)).care.wishes.length,0);
  await care(guest,'join'); await care(host,'praise','谢谢你');
  await care(host,'wish','还不能发');
  assert.equal((await snap(host)).care.wishes.length,0);
  await care(guest,'praise','谢谢你的耐心'); await care(host,'wish','希望先听我说完');
  assert.equal((await snap(guest)).care.wishes.length,1);
  await care(guest,'pause');
  assert.equal((await snap(host)).care.joined.length,0);
  await action(host,{type:'workout_action',action:'stop'});
  const p=await page();
  await p.goto(root);
  await p.evaluate(({host})=>localStorage.setItem('twonook:room-profile:v1:'+host.roomId,JSON.stringify({...host,nickname:'云朵',avatar:'cloud'})),{host});
  await p.goto(root+'/r/'+host.roomId);
  await tap(p, '自律');
  await p.getByRole('button',{name:'25 分钟',exact:true}).waitFor();
  await tap(p, '60分');
  const mins = p.getByLabel('运动分钟数');
  assert.equal(await mins.inputValue(), '60');
  await mins.fill('75');
  await tap(p, '刚动完记一笔');
  await p.getByText(/75 分钟/).first().waitFor();
  assert.equal(await mins.evaluate(el => getComputedStyle(el).fontSize), '16px');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await tap(p,'记忆');
  await p.getByText(/开心储蓄罐 ·/).first().click();
  await p.getByText(/谢谢你陪我走回家/).first().waitFor();
  await p.getByLabel('开心、提议或想说的话').fill('今天一起看了云');
  await tap(p, '放进角落');
  await p.getByText(/云朵 · 今天一起看了云/).waitFor();
  await p.evaluate(()=>localStorage.setItem('twonook:lang:v1','en'));
  await p.setViewportSize({width:360,height:740});
  await p.reload();
  await p.getByText(/Quiet focus timer/).first().click();
  await p.getByRole('button',{name:'25 min',exact:true}).waitFor();
  await p.getByLabel('Workout minutes').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await tap(p, 'Memory');
  await p.getByText(/Happy jar ·/).first().click();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await p.context().close();
  console.log('✓ fortune invite, answer reveal, correct archive, shared care consent, workout, memory and four-tab UI verified');
}

async function verifyHardeningAndPwa() {
  for (const asset of ['/apple-touch-icon.png', '/icon-192.png', '/icon-512.png']) {
    const res = await fetch(root + asset);
    assert.equal(res.status, 200, `${asset} should return 200`);
    assert.ok((res.headers.get('content-type') || '').includes('image/png'), `${asset} should be image/png`);
  }

  const created = await (await post('rooms', { nickname: '守门人', avatar: 'cat', vibe: 'justus', passcode: '2468' })).json();
  const attempt = async (passcode) => {
    const res = await post(`rooms/${created.roomId}/join`, {
      type: 'join',
      memberId: 'guest' + crypto.randomUUID().replace(/-/g, '').slice(0, 11),
      seatToken: crypto.randomUUID(),
      newSeat: true,
      nickname: '来客',
      avatar: 'fox',
      passcode,
    });
    return { status: res.status, body: await res.json() };
  };

  // Empty passcode returns PASSCODE_REQUIRED and does not consume failure attempts
  const emptyRes = await attempt('');
  assert.equal(emptyRes.status, 403);
  assert.equal(emptyRes.body.code, 'PASSCODE_REQUIRED');

  for (let i = 0; i < 4; i++) {
    const bad = await attempt('000' + i);
    assert.equal(bad.status, 403);
    assert.equal(bad.body.code, 'PASSCODE_INVALID');
  }
  const locked = await attempt('9999');
  assert.equal(locked.status, 429);
  assert.equal(locked.body.code, 'RATE_LIMITED');

  // Even the correct passcode stays blocked while the lock window is active
  const blockedCorrect = await attempt('2468');
  assert.equal(blockedCorrect.status, 429);
  assert.equal(blockedCorrect.body.code, 'RATE_LIMITED');

  // A fresh room allows joining with the correct passcode after fewer than 5 wrong attempts
  const created2 = await (await post('rooms', { nickname: '屋主', avatar: 'cat', vibe: 'justus', passcode: '1357' })).json();
  const resWrong = await post(`rooms/${created2.roomId}/join`, {
    type: 'join',
    memberId: 'guest' + crypto.randomUUID().replace(/-/g, '').slice(0, 11),
    seatToken: crypto.randomUUID(),
    newSeat: true,
    nickname: '朋友',
    avatar: 'fox',
    passcode: '0000',
  });
  assert.equal(resWrong.status, 403);
  const resRight = await post(`rooms/${created2.roomId}/join`, {
    type: 'join',
    memberId: 'guest' + crypto.randomUUID().replace(/-/g, '').slice(0, 11),
    seatToken: crypto.randomUUID(),
    newSeat: true,
    nickname: '朋友',
    avatar: 'fox',
    passcode: '1357',
  });
  assert.equal(resRight.status, 200);
  assert.equal((await resRight.json()).ok, true);
  console.log('✓ join 4-digit passcode rate limit & PNG PWA icons verified');
}

async function verifySkySillPresence() {
  const host = await (await post('rooms', { nickname: '光遇旅人', avatar: 'cat', vibe: 'justus' })).json();
  const guest = {
    roomId: host.roomId,
    memberId: 'guest' + crypto.randomUUID().replace(/-/g, '').slice(0, 11),
    seatToken: crypto.randomUUID(),
  };
  const joinRes = await post(`rooms/${host.roomId}/join`, {
    type: 'join',
    memberId: guest.memberId,
    seatToken: guest.seatToken,
    newSeat: true,
    nickname: '同窗人',
    avatar: 'fox',
  });
  assert.equal(joinRes.status, 200);

  // Verify sky echo & pentatonic chime_note clamping via HTTP action
  const action = async (who, message) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': who.seatToken },
      body: JSON.stringify({ memberId: who.memberId, message }),
    });
    assert.equal(res.status, 200);
    return res.json();
  };
  const echoRes = await action(guest, { type: 'poke_sill', target: 'echo', x: 1.5, y: -0.2, note: 3 });
  assert.equal(echoRes.sillPoked.target, 'echo');
  assert.equal(echoRes.sillPoked.x, 0.92);
  assert.equal(echoRes.sillPoked.y, 0.08);
  assert.equal(echoRes.sillPoked.note, 3);

  const chimeRes = await action(guest, { type: 'poke_sill', target: 'chime_note', note: 4 });
  assert.equal(chimeRes.sillPoked.target, 'chime_note');
  assert.equal(chimeRes.sillPoked.note, 4);

  // Partner leaves an unread whisper note -> host sees origami paper boat on sill
  await action(guest, { type: 'send_whisper', text: '今天夕阳很好看，留只小纸船给你' });

  const p = await page();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(root);
  await p.evaluate(({ host }) => {
    localStorage.setItem(
      'twonook:room-profile:v1:' + host.roomId,
      JSON.stringify({ ...host, nickname: '光遇旅人', avatar: 'cat' })
    );
  }, { host });
  await p.goto(`${root}/r/${host.roomId}`);

  // Paper boat appears for unread partner whisper
  const boat = p.getByRole('button', { name: /小纸船/ });
  await boat.waitFor();

  // Open 5-note pentatonic wind chime rack and tap a note without horizontal overflow
  await p.getByRole('button', { name: '展开五声风铃合奏' }).click();
  await p.getByRole('button', { name: '风铃音 角 (E)' }).click();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // Tap sky to send a starlight echo
  await p.getByRole('button', { name: '轻点窗外天空发出柔光回响' }).click({ position: { x: 120, y: 60 } });
  // Tapping the paper boat dismisses it smoothly
  await boat.click();
  await p.waitForTimeout(150);
  assert.equal(await boat.count(), 0);
  await p.context().close();
  console.log('✓ Sky-inspired paper boat, presence echo ripple & 5-note pentatonic chimes verified');
}

async function verifyHonestPresenceAndFamily() {
  const host = await (
    await post('rooms', {
      nickname: '爸爸',
      avatar: 'bear',
      vibe: 'family',
      initialMode: 'quiz',
    })
  ).json();
  const guest = {
    roomId: host.roomId,
    memberId: 'kid' + crypto.randomUUID().replace(/-/g, '').slice(0, 13),
    seatToken: crypto.randomUUID(),
  };
  const joinRes = await post(`rooms/${host.roomId}/join`, {
    type: 'join',
    memberId: guest.memberId,
    seatToken: guest.seatToken,
    newSeat: true,
    nickname: '小团子',
    avatar: 'rabbit',
  });
  assert.equal(joinRes.status, 200);
  const joined = await joinRes.json();
  assert.equal(joined.snapshot.vibe, 'family');
  assert.equal(joined.snapshot.quizRound.quizId, 'family_sync');

  const action = async (who, message) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': who.seatToken },
      body: JSON.stringify({ memberId: who.memberId, message }),
    });
    assert.equal(res.status, 200);
    return res.json();
  };
  const snap = async (who) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/snapshot?memberId=${who.memberId}`, {
      headers: { 'X-Seat-Token': who.seatToken },
    });
    assert.equal(res.status, 200);
    return (await res.json()).snapshot;
  };

  // Guest reports active -> host sees active; guest reports idle -> host sees idle & rev updates
  await action(guest, { type: 'presence_state', state: 'active' });
  const sActive = await snap(host);
  assert.equal(sActive.members.find((m) => m.id === guest.memberId).presence, 'active');

  await action(guest, { type: 'presence_state', state: 'idle' });
  const sIdle = await snap(host);
  assert.equal(sIdle.members.find((m) => m.id === guest.memberId).presence, 'idle');
  assert.notEqual(sIdle.rev, sActive.rev);

  // Verify streamlined 4-vibe homepage (hallway hidden, solo cat/fireworks preview present), honest idle label & starlight companions on 390x844
  const p = await page();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(root);
  await p.getByRole('button', { name: /放烟花/ }).first().waitFor();
  await p.getByRole('button', { name: /摸摸窗台小猫/ }).click();
  await p.getByText(/🐾/).waitFor();
  assert.equal(await p.getByText('亮灯窗台走廊').count(), 0);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await p.evaluate(({ host }) => {
    localStorage.setItem(
      'twonook:room-profile:v1:' + host.roomId,
      JSON.stringify({ ...host, nickname: '爸爸', avatar: 'bear' })
    );
  }, { host });
  await p.goto(`${root}/r/${host.roomId}`);
  await p.getByText('开着角落 · 忙别的事去了').waitFor();
  await p.getByRole('button', { name: /窗边并肩的小身影/ }).click();
  await p.getByText(/慢慢点亮彼此/).waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.context().close();
  console.log('✓ 3-tier honest presence, family vibe/quiz & starlight companions verified');
}

async function verifyV219MetricsAndRetention() {
  const before = await (
    await fetch(root + '/api/admin/metrics', { headers: { Authorization: 'Bearer test-admin-key' } })
  ).json();
  const getFeat = (res, key) => (res.features ?? []).find((f) => f.feature === key)?.count ?? 0;
  const whisperBefore = getFeat(before, 'whisper');
  const capsuleBefore = getFeat(before, 'capsule');

  const host = await (
    await post('rooms', { nickname: '晚风', avatar: 'cat', vibe: 'couple' })
  ).json();
  const guest = {
    roomId: host.roomId,
    memberId: 'part' + crypto.randomUUID().replace(/-/g, '').slice(0, 12),
    seatToken: crypto.randomUUID(),
  };
  await post(`rooms/${host.roomId}/join`, {
    type: 'join',
    memberId: guest.memberId,
    seatToken: guest.seatToken,
    newSeat: true,
    nickname: '星河',
    avatar: 'rabbit',
  });

  const action = async (who, message) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': who.seatToken },
      body: JSON.stringify({ memberId: who.memberId, message }),
    });
    assert.equal(res.status, 200);
    return res.json();
  };

  await action(host, { type: 'care_action', action: 'wish', text: '还没有一起准备好', requestId: crypto.randomUUID() });
  await action(host, { type: 'bucket_add', text: '一起散步', requestId: crypto.randomUUID() });
  await action(host, { type: 'set_focus', action: 'start', durationSec: 900 });
  await action(host, { type: 'set_focus', action: 'stop' });
  // Same room sending two whispers on the same UTC+8 day only counts once in feature_metrics
  await action(host, { type: 'send_whisper', text: '第一张小纸船' });
  await action(host, { type: 'send_whisper', text: '第二张小纸船' });
  await action(host, {
    type: 'create_capsule',
    title: '七天后的约定',
    unlockAt: Date.now() + 7 * 86_400_000,
    letter: '到时候一起拆开看！',
  });
  await action(guest, { type: 'presence_state', state: 'idle' });
  await new Promise((r) => setTimeout(r, 150));

  const after = await (
    await fetch(root + '/api/admin/metrics', { headers: { Authorization: 'Bearer test-admin-key' } })
  ).json();
  assert.equal(getFeat(after, 'reconnect'), getFeat(before, 'reconnect'));
  assert.equal(getFeat(after, 'bucket'), getFeat(before, 'bucket') + 1);
  assert.equal(getFeat(after, 'focus'), getFeat(before, 'focus') + 1);
  assert.equal(getFeat(after, 'whisper'), whisperBefore + 1);
  assert.equal(getFeat(after, 'capsule'), capsuleBefore + 1);
  assert.ok((after.vibes ?? []).some((v) => v.vibe === 'couple' && v.created >= 1 && v.secondJoined >= 1));

  // Verify idle gentle paper-boat nudge & Time Capsule .ics calendar button on 390x844
  const p = await page();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(root);
  await p.evaluate(({ host }) => {
    localStorage.setItem(
      'twonook:room-profile:v1:' + host.roomId,
      JSON.stringify({ ...host, nickname: '晚风', avatar: 'cat' })
    );
  }, { host });
  await p.goto(`${root}/r/${host.roomId}`);
  await p.getByRole('button', { name: /顺手喊 星河 来看小纸船/ }).waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await tap(p, '记忆');
  const calBtn = p.getByRole('button', { name: '添加到日历提醒' });
  await calBtn.waitFor();
  await calBtn.click();
  await p.getByText('已导出日历文件 (.ics)').waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.context().close();
  console.log('✓ v2.19 feature/vibe metrics deduplication, idle whisper nudge & .ics calendar reminder verified');
}

async function verifyV220GiftsLove36Milestones() {
  const host = await (
    await post('rooms', { nickname: '晴空', avatar: 'cat', vibe: 'couple' })
  ).json();
  const guest = {
    roomId: host.roomId,
    memberId: 'part' + crypto.randomUUID().replace(/-/g, '').slice(0, 12),
    seatToken: crypto.randomUUID(),
  };
  await post(`rooms/${host.roomId}/join`, {
    type: 'join',
    memberId: guest.memberId,
    seatToken: guest.seatToken,
    newSeat: true,
    nickname: '微雨',
    avatar: 'rabbit',
  });

  const action = async (who, message) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': who.seatToken },
      body: JSON.stringify({ memberId: who.memberId, message }),
    });
    assert.equal(res.status, 200);
    return res.json();
  };
  const snap = async (who) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/snapshot?memberId=${who.memberId}`, {
      headers: { 'X-Seat-Token': who.seatToken },
    });
    assert.equal(res.status, 200);
    return (await res.json()).snapshot;
  };

  // Day 1: Secret gifts & Love36 Stage 2 are locked by companion milestones
  await action(host, { type: 'gift_add', title: '不应该成功的早期礼物' });
  await action(host, { type: 'love36_answer', questionId: 13, answer: '第二阶未解锁答案' });
  const day1Snap = await snap(host);
  assert.equal((day1Snap.giftWishlist ?? []).length, 0);
  assert.equal(day1Snap.love36.answers['13'], undefined);

  // Set real metDate 35 days ago (UTC+8) -> unlocks gifts, exchange & all 3 stages of Love 36
  const metMs = Date.now() + 8 * 3_600_000 - 35 * 86_400_000;
  const metDate = new Date(metMs).toISOString().slice(0, 10);
  await action(host, { type: 'set_met_date', date: metDate });

  await action(host, { type: 'gift_add', title: '复古胶片相机', note: '银色机身' });
  await action(host, { type: 'gift_add', title: '手冲咖啡壶' });
  await action(guest, { type: 'gift_add', title: '降噪头戴耳机', note: '米白色' });
  await action(guest, { type: 'gift_add', title: '手工羊毛围巾' });

  // Strict server-side masking: host must NOT see guest's hidden gift titles or notes
  const hostMaskedSnap = await snap(host);
  const hostRawJson = JSON.stringify(hostMaskedSnap);
  assert.equal(hostRawJson.includes('降噪头戴耳机'), false);
  assert.equal(hostRawJson.includes('手工羊毛围巾'), false);
  assert.equal(hostRawJson.includes('米白色'), false);
  const guestHiddenForHost = hostMaskedSnap.giftWishlist.filter((g) => g.ownerId === guest.memberId);
  assert.equal(guestHiddenForHost.length, 2);
  assert.ok(guestHiddenForHost.every((g) => g.masked === true && g.title === '' && g.note === undefined));

  // Complete a bucket item and blind-draw exactly 1 secret gift from partner's hidden list
  await action(host, { type: 'bucket_add', text: '一起去海边看一次日落' });
  const afterAddBucket = await snap(host);
  const bucketId = afterAddBucket.bucketList[0].id;
  await action(host, { type: 'bucket_toggle', itemId: bucketId, done: true });
  await action(host, { type: 'gift_draw_for_bucket', bucketItemId: bucketId });

  const afterDraw = await snap(host);
  const drawnBucket = afterDraw.bucketList.find((b) => b.id === bucketId);
  assert.ok(drawnBucket.drawnGiftId && drawnBucket.drawnGiftTitle);
  const drawnCount = afterDraw.giftWishlist.filter(
    (g) => g.ownerId === guest.memberId && g.status === 'drawn'
  ).length;
  const stillHiddenCount = afterDraw.giftWishlist.filter(
    (g) => g.ownerId === guest.memberId && g.status === 'hidden' && g.masked === true && g.title === ''
  ).length;
  assert.equal(drawnCount, 1);
  assert.equal(stillHiddenCount, 1);

  // Mutual in-person gift exchange: 1st ready keeps remaining gift masked; 2nd ready reveals all
  await action(host, { type: 'gift_exchange_ready', ready: true, occasionTitle: '满月约会' });
  const oneReadySnap = await snap(host);
  assert.equal(
    oneReadySnap.giftWishlist.filter((g) => g.ownerId === guest.memberId && g.masked === true).length,
    1
  );

  await action(guest, { type: 'gift_exchange_ready', ready: true });
  const bothReadySnap = await snap(host);
  assert.ok(bothReadySnap.giftExchange.revealedAt);
  assert.equal(
    bothReadySnap.giftWishlist.filter((g) => g.status === 'hidden').length,
    0
  );
  assert.equal(JSON.stringify(bothReadySnap).includes('降噪头戴耳机'), true);
  assert.equal(JSON.stringify(bothReadySnap).includes('手工羊毛围巾'), true);

  await action(host, { type: 'gift_exchange_complete' });
  const completedExchangeSnap = await snap(host);
  assert.ok(completedExchangeSnap.giftExchange.exchangedAt);
  assert.ok(
    completedExchangeSnap.giftWishlist
      .filter((g) => g.status !== 'drawn')
      .every((g) => g.status === 'exchanged')
  );

  // Love 36 Questions: strict server-side blind masking before both submit
  await action(host, { type: 'love36_answer', questionId: 1, answer: '想和外婆一起吃晚饭' });
  const guestBeforeLove36 = await snap(guest);
  assert.equal(JSON.stringify(guestBeforeLove36).includes('想和外婆一起吃晚饭'), false);
  assert.ok(guestBeforeLove36.love36.submittedBy['1'].includes(host.memberId));
  assert.equal(guestBeforeLove36.love36.revealedIds.includes(1), false);

  await action(guest, { type: 'love36_answer', questionId: 1, answer: '想和宫崎骏聊一顿饭' });
  const hostAfterLove36 = await snap(host);
  assert.equal(hostAfterLove36.love36.revealedIds.includes(1), true);
  assert.equal(hostAfterLove36.love36.answers['1'][host.memberId], '想和外婆一起吃晚饭');
  assert.equal(hostAfterLove36.love36.answers['1'][guest.memberId], '想和宫崎骏聊一顿饭');

  // Add today's anniversary so celebration banner appears on Home tab
  const todayIso = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);
  await action(host, { type: 'anniversary_add', kind: 'birthday', title: '微雨的生日', date: todayIso });

  // Mobile 390x844 UI & full-screen fireworks check
  const p = await page();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(root);
  await p.evaluate(({ host }) => {
    localStorage.setItem(
      'twonook:room-profile:v1:' + host.roomId,
      JSON.stringify({ ...host, nickname: '晴空', avatar: 'cat' })
    );
  }, { host });
  await p.goto(`${root}/r/${host.roomId}`);
  await p.getByText(/今天是「微雨的生日」/).waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // Trigger full-screen fireworks and confirm canvas covers full viewport
  await p.getByRole('button', { name: /放烟花/ }).first().click();
  const fwCanvas = p.locator('canvas').first();
  await fwCanvas.waitFor();
  const box = await fwCanvas.boundingBox();
  assert.ok(box && box.width >= 380 && box.height >= 830);

  // Play tab -> 36 问 (defaults to next open Q2; tapping Q1 shows both revealed answers)
  await tap(p, '一起玩');
  await p.getByRole('tab', { name: /36 问/ }).click();
  await p.getByTestId('love36-panel').waitFor();
  await p.getByText('★ 1 / 36').waitFor();
  await p.getByRole('button', { name: 'Q1', exact: true }).click();
  await p.getByText('想和宫崎骏聊一顿饭').waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // Memories tab -> Gift Wishlist + Bucket List drawn gift badge
  await tap(p, '记忆');
  await p.getByTestId('gift-wishlist-card').waitFor();
  await p.getByText('相伴第 36 天').waitFor();
  await p.getByText('一起想做的小事清单').click();
  await p.getByText(/已盲抽心愿礼物/).waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await p.context().close();
  console.log('✓ v2.20 secret gift masking, bucket-list draw, mutual exchange, Love 36 & fullscreen fireworks verified');
}

async function verifyV221EmailOtpAndKidPassphrase() {
  // 1. Capabilities endpoint reports emailEnabled: true in local test mode
  const capRes = await fetch(root + '/api/key/capabilities');
  assert.equal(capRes.status, 200);
  const cap = await capRes.json();
  assert.equal(cap.emailEnabled, true);

  // 2. Email 6-digit OTP setup, masking, single-use check, wrong-code lockout & cross-device recovery
  const roomA = await (await post('rooms', { nickname: '邮箱小主', avatar: 'cat', vibe: 'couple' })).json();
  const testEmail = `nook_${crypto.randomUUID().slice(0, 8)}@example.com`;
  const sendSetupRes = await post('key/email-send', { email: testEmail, mode: 'setup', lang: 'zh' });
  assert.equal(sendSetupRes.status, 200);
  const sendSetup = await sendSetupRes.json();
  assert.ok(sendSetup.ok && /^\d{6}$/.test(sendSetup.devCode));
  assert.ok(sendSetup.emailMasked.includes('***') && sendSetup.emailMasked.endsWith('@example.com'));

  // Wrong code rejected
  const wrongOtp = await (
    await post('key/email-verify', { email: testEmail, code: '000000', mode: 'setup' })
  ).json();
  if (sendSetup.devCode !== '000000') {
    assert.equal(wrongOtp.ok, false);
    assert.equal(wrongOtp.error, 'OTP_INVALID');
  }

  // Valid code creates session & links room
  const verifiedSetup = await (
    await post('key/email-verify', { email: testEmail, code: sendSetup.devCode, mode: 'setup' })
  ).json();
  assert.ok(verifiedSetup.ok && verifiedSetup.session);
  const linked = await (
    await post('key/link', {
      session: verifiedSetup.session,
      entries: [{ ...roomA, nickname: '邮箱小主', lastVisitedAt: Date.now() }],
      explicit: true,
    })
  ).json();
  assert.equal(linked.count, 1);
  assert.equal(linked.emailMasked, sendSetup.emailMasked);

  // Replay of consumed OTP fails
  const replay = await (
    await post('key/email-verify', { email: testEmail, code: sendSetup.devCode, mode: 'setup' })
  ).json();
  assert.equal(replay.ok, false);

  // Recover via Email 6-digit OTP on a brand-new 390x844 browser
  const recoverPage = await page();
  await recoverPage.setViewportSize({ width: 390, height: 844 });
  await recoverPage.goto(root);
  await tap(recoverPage, '找回角落');
  await tap(recoverPage, '找回我的所有角落');
  const dialog = recoverPage.getByRole('dialog').last();
  await dialog.getByRole('tab', { name: /邮箱验证码/ }).waitFor();
  await dialog.locator('input[type="email"]').fill(testEmail);
  const otpWait = recoverPage.waitForResponse('**/api/key/email-send');
  await dialog.getByRole('button', { name: '发送 6 位验证码' }).click();
  const otpJson = await (await otpWait).json();
  assert.ok(otpJson.ok && /^\d{6}$/.test(otpJson.devCode));
  await dialog.locator('input[autocomplete="one-time-code"]').fill(otpJson.devCode);
  await dialog.getByRole('button', { name: '验证并找回所有角落' }).click();
  await recoverPage.getByText(/已恢复 1 个座位/).waitFor();
  const recoveredProfile = await recoverPage.evaluate(
    (rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid)),
    roomA.roomId
  );
  assert.equal(recoveredProfile.memberId, roomA.memberId);
  assert.equal(await recoverPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await recoverPage.context().close();

  // 3. Kid-friendly no-email 3-word cozy passphrase flow (390x844)
  const kidRoom = await (await post('rooms', { nickname: '小团子', avatar: 'rabbit', vibe: 'family' })).json();
  const kidPage = await page();
  await kidPage.setViewportSize({ width: 390, height: 844 });
  await kidPage.goto(root);
  await kidPage.evaluate((r) => {
    localStorage.setItem(
      'twonook:recent-rooms:v1',
      JSON.stringify([{ roomId: r.roomId, lastVisitedAt: Date.now() }])
    );
    localStorage.setItem(
      'twonook:room-profile:v1:' + r.roomId,
      JSON.stringify({ ...r, nickname: '小团子', avatar: 'rabbit' })
    );
  }, kidRoom);
  await kidPage.goto(`${root}/r/${kidRoom.roomId}`);
  await kidPage.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await tap(kidPage, '设置个人钥匙');
  const kidDialog = kidPage.getByRole('dialog').last();
  await kidDialog.getByRole('tab', { name: /专属名与密码/ }).click();
  const kidName = '小团子' + crypto.randomUUID().slice(0, 5);
  await kidDialog.locator('[autocomplete=username]').fill(kidName);
  await kidDialog.getByRole('button', { name: /换一组好记暗号/ }).click();
  const generatedPhrase = await kidDialog.locator('#new-password').inputValue();
  assert.equal(generatedPhrase.split('-').length, 3);
  await tap(kidPage, '开启个人钥匙');
  await kidPage.getByText(/已关联 1 个角落/).first().waitFor();
  assert.equal(await kidPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await kidPage.context().close();

  // Fresh browser recovers kid's room using kidName + 3-word cozy phrase
  const kidNewPhone = await page();
  await kidNewPhone.setViewportSize({ width: 390, height: 844 });
  await kidNewPhone.goto(root);
  await tap(kidNewPhone, '找回角落');
  await tap(kidNewPhone, '找回我的所有角落');
  await enterCredentials(kidNewPhone, { name: kidName, password: generatedPhrase }, true);
  await tap(kidNewPhone, '找回所有角落');
  await kidNewPhone.getByText(/已恢复 1 个座位/).waitFor();
  const kidRestored = await kidNewPhone.evaluate(
    (rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid)),
    kidRoom.roomId
  );
  assert.equal(kidRestored.memberId, kidRoom.memberId);
  await kidNewPhone.context().close();

  // 4. 5 wrong OTP attempts trigger THROTTLED lockout
  const lockEmail = `lock_${crypto.randomUUID().slice(0, 8)}@example.com`;
  const lockSend = await (await post('key/email-send', { email: lockEmail, mode: 'setup' })).json();
  const badCode = lockSend.devCode === '111111' ? '222222' : '111111';
  for (let i = 0; i < 4; i++) {
    const r = await (await post('key/email-verify', { email: lockEmail, code: badCode, mode: 'setup' })).json();
    assert.equal(r.error, 'OTP_INVALID');
  }
  const fifth = await (await post('key/email-verify', { email: lockEmail, code: badCode, mode: 'setup' })).json();
  assert.equal(fifth.error, 'THROTTLED');

  console.log('✓ v2.21 email 6-digit OTP setup/recover/lockout & kid 3-word cozy passphrase verified');
}

async function verifyLetterCorrespondenceReply() {
  const host = await (
    await post('rooms', { nickname: '远山', avatar: 'cat', vibe: 'couple' })
  ).json();
  const guest = {
    roomId: host.roomId,
    memberId: 'part' + crypto.randomUUID().replace(/-/g, '').slice(0, 12),
    seatToken: crypto.randomUUID(),
  };
  await post(`rooms/${host.roomId}/join`, {
    type: 'join',
    memberId: guest.memberId,
    seatToken: guest.seatToken,
    newSeat: true,
    nickname: '青禾',
    avatar: 'rabbit',
  });

  const action = async (who, message) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': who.seatToken },
      body: JSON.stringify({ memberId: who.memberId, message }),
    });
    assert.equal(res.status, 200);
    return res.json();
  };

  // 1. Host sends an immediate letter -> arrives unlocked; guest needs attention, host does not
  const created = await action(host, {
    type: 'create_capsule',
    title: '冬夜来信',
    unlockAt: Date.now(),
    immediate: true,
    letter: '今晚雪落得很安静，写封信给你。',
  });
  const cap = created.snapshot.timeCapsules[0];
  assert.equal(cap.unlocked, true);
  assert.equal(cap.letters[host.memberId], '今晚雪落得很安静，写封信给你。');

  const statusFor = async (who) =>
    (
      await (
        await post('rooms/status', {
          roomIds: [host.roomId],
          memberIds: { [host.roomId]: who.memberId },
          seatTokens: { [host.roomId]: who.seatToken },
        })
      ).json()
    ).rooms[0];

  assert.equal((await statusFor(guest)).capsuleNeedsAttention, true);
  assert.equal((await statusFor(host)).capsuleNeedsAttention, false);

  // 2. Guest opens room on 390x844 mobile, sees NextActionBanner & replies via UI
  const p = await page();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(root);
  await p.evaluate(({ guest }) => {
    localStorage.setItem(
      'twonook:room-profile:v1:' + guest.roomId,
      JSON.stringify({ ...guest, nickname: '青禾', avatar: 'rabbit' })
    );
  }, { guest });
  await p.goto(`${root}/r/${host.roomId}`);
  await p.getByText(/远山 寄来一封新信/).waitFor();
  await p.getByText(/远山 寄来一封新信/).click();
  await p.getByText('今晚雪落得很安静，写封信给你。').waitFor();
  await p.getByRole('button', { name: '写一封回信' }).click();
  await p.getByPlaceholder('见字如晤，想对 TA 回复点什么…').fill('收到你的信啦，窗边热茶正冒着热气。');
  await p.getByRole('button', { name: '寄出回信' }).click();
  await p.getByText('收到你的信啦，窗边热茶正冒着热气。').waitFor();
  await p.getByText('回信 #1').waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.context().close();

  // 3. After guest replies, attention ping-pongs to host
  assert.equal((await statusFor(host)).capsuleNeedsAttention, true);
  assert.equal((await statusFor(guest)).capsuleNeedsAttention, false);

  // 4. Host sends a slow-mail reply -> strictly masked server-side for guest before unlockAt!
  const slowReply = await action(host, {
    type: 'reply_capsule',
    capsuleId: cap.id,
    letter: '这是寄给明天的回信秘密',
    unlockAt: Date.now() + 2 * 3_600_000,
    immediate: false,
  });
  const hostReplies = slowReply.snapshot.timeCapsules[0].replies;
  assert.equal(hostReplies.length, 2);
  assert.equal(hostReplies[1].unlocked, false);
  assert.equal(hostReplies[1].text, '这是寄给明天的回信秘密');

  const guestSnapRes = await (
    await fetch(
      `${root}/api/rooms/${host.roomId}/snapshot?memberId=${encodeURIComponent(guest.memberId)}`,
      { headers: { 'X-Seat-Token': guest.seatToken } }
    )
  ).json();
  const guestReplies = guestSnapRes.snapshot.timeCapsules[0].replies;
  assert.equal(guestReplies.length, 2);
  assert.equal(guestReplies[1].unlocked, false);
  assert.equal(guestReplies[1].text, '');

  // 5. Non-author cannot delete partner's reply; author can delete their own reply
  const badDel = await action(guest, {
    type: 'delete_capsule_reply',
    capsuleId: cap.id,
    replyId: hostReplies[1].id,
  });
  assert.equal(badDel.snapshot.timeCapsules[0].replies.length, 2);

  const okDel = await action(host, {
    type: 'delete_capsule_reply',
    capsuleId: cap.id,
    replyId: hostReplies[1].id,
  });
  assert.equal(okDel.snapshot.timeCapsules[0].replies.length, 1);

  // 6. Locked slow capsule still rejects reply_capsule before unlockAt
  const lockedCapRes = await action(host, {
    type: 'create_capsule',
    title: '未来之信',
    unlockAt: Date.now() + 86_400_000,
    letter: '未到期的信',
  });
  const lockedCap = lockedCapRes.snapshot.timeCapsules.find((c) => c.title === '未来之信');
  const blockedReply = await action(guest, {
    type: 'reply_capsule',
    capsuleId: lockedCap.id,
    letter: '试图提前回信',
    immediate: true,
  });
  const lockedAfter = blockedReply.snapshot.timeCapsules.find((c) => c.id === lockedCap.id);
  assert.equal((lockedAfter.replies ?? []).length, 0);

  console.log('✓ v2.22 letter correspondence, immediate/slow replies & server masking verified');
}

async function verifyV225DeepPresence() {
  const host = await (await post('rooms', { nickname: '阿柚', avatar: 'cat', vibe: 'justus' })).json();
  const guest = {
    roomId: host.roomId,
    memberId: 'guestdeep2026',
    seatToken: crypto.randomUUID(),
    nickname: '小满',
    avatar: 'rabbit',
  };
  const joinRes = await post(`rooms/${host.roomId}/join`, {
    memberId: guest.memberId,
    seatToken: guest.seatToken,
    newSeat: true,
    nickname: guest.nickname,
    avatar: guest.avatar,
  });
  assert.equal(joinRes.status, 200);

  const action = async (who, message) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': who.seatToken },
      body: JSON.stringify({ memberId: who.memberId, message }),
    });
    assert.equal(res.status, 200);
    return (await res.json()).snapshot;
  };
  const snap = async (who) => {
    const res = await fetch(
      `${root}/api/rooms/${host.roomId}/snapshot?memberId=${encodeURIComponent(who.memberId)}`,
      { headers: { 'X-Seat-Token': who.seatToken } }
    );
    assert.equal(res.status, 200);
    return (await res.json()).snapshot;
  };

  // 1. Voice vinyl upload, strict auth fetch, outsider 403 block, listened mark & own delete
  const fakeVoiceBytes = Buffer.from('OggS-fake-voice-vinyl-bytes');
  const voiceUpRes = await fetch(`${root}/api/rooms/${host.roomId}/media/voice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({
      memberId: host.memberId,
      mimeType: 'audio/webm;codecs=opus',
      dataBase64: fakeVoiceBytes.toString('base64'),
      durationSec: 7,
      caption: '晚安，刚下完雨',
    }),
  });
  assert.equal(voiceUpRes.status, 200);
  const voiceUp = await voiceUpRes.json();
  assert.equal(voiceUp.ok, true);
  assert.equal(voiceUp.snapshot.sillVoices.length, 1);
  assert.equal(voiceUp.snapshot.sillVoices[0].durationSec, 7);

  // Outsider without valid seat token gets 403
  const outsiderVoice = await fetch(
    `${root}/api/rooms/${host.roomId}/media/${voiceUp.id}?memberId=${guest.memberId}`,
    { headers: { 'X-Seat-Token': '00000000-0000-0000-0000-000000000000' } }
  );
  assert.equal(outsiderVoice.status, 403);

  // Partner fetches exact voice binary & marks listened
  const partnerVoice = await fetch(
    `${root}/api/rooms/${host.roomId}/media/${voiceUp.id}?memberId=${guest.memberId}`,
    { headers: { 'X-Seat-Token': guest.seatToken } }
  );
  assert.equal(partnerVoice.status, 200);
  assert.equal(Buffer.from(await partnerVoice.arrayBuffer()).toString(), fakeVoiceBytes.toString());
  const afterListen = await action(guest, { type: 'sill_voice_listened', voiceId: voiceUp.id });
  assert.ok(afterListen.sillVoices[0].listenedBy.includes(guest.memberId));

  // Partner cannot delete host's voice vinyl
  const badDel = await fetch(
    `${root}/api/rooms/${host.roomId}/media/${voiceUp.id}?memberId=${guest.memberId}`,
    { method: 'DELETE', headers: { 'X-Seat-Token': guest.seatToken } }
  );
  assert.equal(badDel.status, 403);

  // 2. Outside-My-Window Polaroid photo upload, fetch & partner like
  const tinyPngB64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const photoUpRes = await fetch(`${root}/api/rooms/${host.roomId}/media/photo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({
      memberId: host.memberId,
      mimeType: 'image/png',
      dataBase64: tinyPngB64,
      caption: '今晚七点的粉紫晚霞',
    }),
  });
  assert.equal(photoUpRes.status, 200);
  const photoUp = await photoUpRes.json();
  assert.equal(photoUp.snapshot.sillPhotos.length, 1);
  const afterLike = await action(guest, { type: 'sill_photo_like', photoId: photoUp.id, active: true });
  assert.ok(afterLike.sillPhotos[0].likedBy.includes(guest.memberId));

  // 3. Daily Exchange: strict server-side masking before both submit, reveal once both submit
  const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
  await action(host, {
    type: 'daily_exchange_submit',
    dateKey: todayKey,
    text: '今天在地铁口买到一只烤红薯，超甜',
    moodTag: 'warm',
    requestId: crypto.randomUUID(),
  });
  const guestMasked = await snap(guest);
  assert.equal(JSON.stringify(guestMasked).includes('烤红薯'), false, 'partner daily exchange must be masked before reveal');
  assert.equal(guestMasked.dailyExchanges[0].revealed, false);
  assert.equal(guestMasked.dailyExchanges[0].entries[host.memberId].masked, true);

  // 4. Mobile 390x844 UI check: Fog toggle, Voice Vinyl modal, Outside View modal & Daily Exchange reveal
  const p = await page();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(root);
  await p.evaluate(({ guest }) => {
    localStorage.setItem(
      'twonook:room-profile:v1:' + guest.roomId,
      JSON.stringify({
        memberId: guest.memberId,
        seatToken: guest.seatToken,
        nickname: guest.nickname,
        avatar: guest.avatar,
      })
    );
  }, { guest });
  await p.goto(`${root}/r/${host.roomId}`);

  // Toggle fogged glass mode cleanly with zero overflow
  await p.getByRole('button', { name: /开启或关闭雾窗哈气画字/ }).click();
  await p.getByText(/雾窗中/).waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.getByRole('button', { name: '完成', exact: true }).click();

  // Open Voice Vinyl modal and see uploaded voice note + tailored mic permission guide
  await p.getByRole('button', { name: /窗台留声机/ }).first().click();
  await p.getByText('晚安，刚下完雨').first().waitFor();
  await p.getByRole('button', { name: /开不了麦克风/ }).click();
  await p.getByTestId('mic-permission-guide').waitFor();
  await p.keyboard.press('Escape');

  // Simulate a permission sheet returning after closing, without using a microphone.
  await p.evaluate(() => {
    window.micTest = { starts: 0, stops: 0 };
    navigator.mediaDevices.getUserMedia = () => new Promise(resolve => {
      window.finishMic = () => resolve({ getTracks: () => [{stop: () => window.micTest.stops++}] });
    });
    window.MediaRecorder = class {
      static isTypeSupported() { return true; }
      start() { this.state = 'recording'; window.micTest.starts++; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({data:new Blob(['x'.repeat(500)])});
        this.onstop?.();
      }
    };
  });
  await p.getByRole('button', { name: /窗台留声机/ }).first().click();
  await p.getByText('点击开始轻声录音').click();
  await p.getByText(/等待麦克风授权/).waitFor();
  await p.keyboard.press('Escape');
  await p.locator('[role=dialog]').waitFor({state:'detached'});
  await p.evaluate(() => window.finishMic());
  assert.deepEqual(await p.evaluate(() => window.micTest), { starts: 0, stops: 1 });

  await p.getByRole('button', {name:/窗台留声机/}).first().click();
  await p.getByText('点击开始轻声录音').click();
  await p.getByText(/等待麦克风授权/).click();
  await p.evaluate(() => window.finishMic());
  assert.deepEqual(await p.evaluate(() => window.micTest), { starts: 0, stops: 2 });
  await p.getByText('点击开始轻声录音').click();
  await p.evaluate(() => window.finishMic());
  await p.getByText(/点击完成录音/).click();
  await p.getByText('重录',{exact:true}).waitFor();
  assert.deepEqual(await p.evaluate(() => window.micTest), { starts: 1, stops: 3 });
  await p.keyboard.press('Escape');

  // Open Outside-My-Window Polaroid modal and see uploaded photo caption + camera/album split & help
  await p.getByRole('button', { name: /此刻的窗外/ }).first().click();
  await p.getByText('今晚七点的粉紫晚霞').first().waitFor();
  await p.getByRole('button', { name: /直接拍一张/ }).waitFor();
  await p.getByRole('button', { name: /从相册选一张/ }).waitFor();
  await p.getByRole('button', { name: /打不开相机或没权限/ }).click();
  await p.getByTestId('camera-permission-guide').waitFor();
  await p.keyboard.press('Escape');

  // Guest submits today's Daily Exchange -> reveals both entries immediately!
  const dxCard = p.getByTestId('daily-exchange-card');
  await dxCard.waitFor();
  await dxCard.getByText(/阿柚 已封好/).waitFor();
  await dxCard.getByRole('textbox').fill('刚加完班喝到一杯热茶，终于缓过来啦');
  await dxCard.getByRole('button', { name: /提交并一起拆开/ }).click();
  await dxCard.getByText('今天在地铁口买到一只烤红薯，超甜').waitFor();
  await dxCard.getByText('刚加完班喝到一杯热茶，终于缓过来啦').waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await p.evaluate(() => window.scrollTo(0, 0));
  await action(host,{ type:'invite_daily_fortune' });
  const banner = p.getByRole('button',{name:/去开签/});
  await banner.waitFor();
  assert.ok((await banner.boundingBox()).y < 780);
  await banner.click();
  await tap(p,'拆签');
  await banner.waitFor({state:'hidden'});
  // Host leaves a fresh unheard Voice Vinyl -> NextActionBanner surfaces it & Sill Notes shows quick Voice/Photo triggers
  const freshVoiceRes = await fetch(`${root}/api/rooms/${host.roomId}/media/voice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({
      memberId: host.memberId,
      mimeType: 'audio/webm',
      dataBase64: Buffer.from('fresh-unheard-voice-vinyl').toString('base64'),
      durationSec: 8,
      caption: '下班路上录的一小段风声',
    }),
  });
  assert.equal(freshVoiceRes.status, 200);
  await p.getByRole('button', { name: /留声机留了一段 8 秒语音.*去听/ }).waitFor();
  await p.getByRole('button', { name: /去窗台留声机录段语音/ }).waitFor();
  await p.getByRole('button', { name: /去摆一张此刻的窗外实景照/ }).waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // Authenticated status exposes latestVoice/latestPhoto for members only (public meta masks both)
  const pubMeta = await (await fetch(`${root}/api/rooms/${host.roomId}`)).json();
  assert.equal(pubMeta.latestVoice, null);
  assert.equal(pubMeta.latestPhoto, null);
  const memberStatus = await (await post('rooms/status', {
    roomIds: [host.roomId],
    memberIds: { [host.roomId]: guest.memberId },
    seatTokens: { [host.roomId]: guest.seatToken },
  })).json();
  const roomStatus = memberStatus.rooms[0];
  assert.equal(roomStatus.latestVoice?.listened, false);
  assert.equal(roomStatus.latestVoice?.durationSec, 8);
  assert.equal(roomStatus.latestPhoto?.caption, '今晚七点的粉紫晚霞');

  await p.goto(root);
  await p.route('**/api/health', route => route.fulfill({status:503}));
  await p.getByText(/最近更新 v/).first().click();
  await tap(p,'检查更新');
  await p.getByText(/暂时无法核实版本/).waitFor();
  await p.unroute('**/api/health');
  await tap(p,'检查更新');
  await p.getByText(/当前已是最新版/).waitFor();
  await p.keyboard.press('Escape');

  // 5. Web Push config & authenticated subscribe / unsubscribe lifecycle
  const pushCfgRes = await fetch(`${root}/api/push/config`);
  assert.equal(pushCfgRes.status, 200);
  const pushCfg = await pushCfgRes.json();
  assert.equal(typeof pushCfg.enabled, 'boolean');

  const fakeP256dh = Buffer.concat([
    Buffer.from([0x04]),
    Buffer.from(crypto.getRandomValues(new Uint8Array(64))),
  ]).toString('base64url');
  const fakeAuth = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url');
  const fakeSub = {
    endpoint: 'https://web.push.apple.com/Q_test_regression_sub_001',
    keys: { p256dh: fakeP256dh, auth: fakeAuth },
  };
  const unauthPush = await fetch(`${root}/api/rooms/${host.roomId}/push/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': '00000000-0000-0000-0000-000000000000' },
    body: JSON.stringify({ memberId: guest.memberId, subscription: fakeSub }),
  });
  assert.equal(unauthPush.status, 403);

  const subRes = await fetch(`${root}/api/rooms/${host.roomId}/push/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': guest.seatToken },
    body: JSON.stringify({ memberId: guest.memberId, subscription: fakeSub }),
  });
  assert.equal(subRes.status, 200);
  const subData = await subRes.json();
  assert.equal(subData.subscribed, true);
  assert.equal(subData.snapshot.pushSubscribed, true);

  const unsubRes = await fetch(`${root}/api/rooms/${host.roomId}/push/unsubscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': guest.seatToken },
    body: JSON.stringify({ memberId: guest.memberId, endpoint: fakeSub.endpoint }),
  });
  assert.equal(unsubRes.status, 200);
  const unsubData = await unsubRes.json();
  assert.equal(unsubData.subscribed, false);
  assert.equal(unsubData.snapshot.pushSubscribed, false);

  await p.context().close();
  console.log('✓ v2.25/v2.26 voice vinyl auth, live sill photo, fogged window, daily exchange & web push verified');
}

async function verifyVibeUpgradeCeremony() {
  const host = await (
    await post('rooms', { nickname: '阿北', avatar: 'cat', vibe: 'icebreaker' })
  ).json();
  const guest = {
    roomId: host.roomId,
    memberId: 'vibe' + crypto.randomUUID().replace(/-/g, '').slice(0, 12),
    seatToken: crypto.randomUUID(),
  };
  const joinRes = await post(`rooms/${host.roomId}/join`, {
    type: 'join',
    memberId: guest.memberId,
    seatToken: guest.seatToken,
    newSeat: true,
    nickname: '小南',
    avatar: 'rabbit',
  });
  assert.equal(joinRes.status, 200);
  const joined = await joinRes.json();
  assert.equal(joined.snapshot.vibe, 'icebreaker');
  assert.deepEqual(joined.snapshot.vibeHistory ?? [], []);

  const action = async (who, message) => {
    const res = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': who.seatToken },
      body: JSON.stringify({ memberId: who.memberId, message }),
    });
    assert.equal(res.status, 200);
    return res.json();
  };

  // Guest opens the room on mobile viewport so they receive the live upgrade ceremony
  const p = await page();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(root);
  await p.evaluate(({ host, guest }) => {
    localStorage.setItem(
      'twonook:room-profile:v1:' + host.roomId,
      JSON.stringify({ roomId: host.roomId, memberId: guest.memberId, seatToken: guest.seatToken, nickname: '小南', avatar: 'rabbit' })
    );
  }, { host, guest });
  await p.goto(`${root}/r/${host.roomId}`);
  await p.getByText('小南').first().waitFor();

  // Host upgrades the nook from icebreaker -> couple
  const upgraded = await action(host, { type: 'update_room_settings', vibe: 'couple' });
  assert.equal(upgraded.snapshot.vibe, 'couple');
  assert.equal(upgraded.snapshot.vibeHistory.length, 1);
  assert.equal(upgraded.snapshot.vibeHistory[0].fromVibe, 'icebreaker');
  assert.equal(upgraded.snapshot.vibeHistory[0].toVibe, 'couple');
  assert.equal(upgraded.snapshot.vibeHistory[0].byId, host.memberId);
  assert.equal(upgraded.snapshot.vibeHistory[0].byName, '阿北');

  // Re-sending the same vibe must be idempotent (no duplicate milestone)
  const sameVibe = await action(host, { type: 'update_room_settings', vibe: 'couple' });
  assert.equal(sameVibe.snapshot.vibeHistory.length, 1);

  // Guest sees the live celebratory toast
  await p.getByText(/阿北 将你们的角落升级为「情侣日常」啦/).waitFor();

  // MemoryTimeline records the relationship upgrade milestone
  await tap(p, '记忆');
  await p.getByText(/从「初见破冰」升级为「情侣日常」/).waitFor();
  await p.getByText(/由 阿北 开启/).waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await p.context().close();
  console.log('✓ relationship vibe upgrade ceremony (history, idempotency, live toast & MemoryTimeline) verified');
}

async function verifyPartnerRejoinInviteFlow() {
  // 1. Create a 2-person locked + passcode-protected room
  const host = await (
    await post('rooms', { nickname: '阿青', avatar: 'cat', vibe: 'couple', passcode: '5280' })
  ).json();
  const guest = {
    roomId: host.roomId,
    memberId: 'ret' + crypto.randomUUID().replace(/-/g, '').slice(0, 13),
    seatToken: crypto.randomUUID(),
  };
  const joinRes = await post(`rooms/${host.roomId}/join`, {
    type: 'join',
    memberId: guest.memberId,
    seatToken: guest.seatToken,
    newSeat: true,
    nickname: '小橘',
    avatar: 'rabbit',
    passcode: '5280',
  });
  assert.equal(joinRes.status, 200);

  // Lock the room so no stranger can join
  const lockRes = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({ memberId: host.memberId, message: { type: 'update_room_settings', locked: true } }),
  });
  assert.equal(lockRes.status, 200);

  // Unauthenticated create attempt must be rejected with 403
  const unauthCreate = await fetch(`${root}/api/rooms/${host.roomId}/rejoin-create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': '00000000-0000-0000-0000-000000000000' },
    body: JSON.stringify({ memberId: host.memberId }),
  });
  assert.equal(unauthCreate.status, 403);

  // Host creates a 15-min one-time rejoin link for partner 小橘
  const createRes = await fetch(`${root}/api/rooms/${host.roomId}/rejoin-create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({ memberId: host.memberId }),
  });
  assert.equal(createRes.status, 200);
  const created = await createRes.json();
  assert.equal(created.ok, true);
  assert.match(created.token, /^[a-f0-9]{32}$/);
  assert.ok(created.expiresAt - Date.now() > 6 * 86_400_000, 'Rejoin invite should be valid for ~7 days');
  assert.equal(created.targetMemberId, guest.memberId);
  assert.equal(created.targetNickname, '小橘');
  // Snapshot exposes non-secret metadata only (never raw token)
  assert.equal(created.snapshot.partnerRejoinInvite?.targetMemberId, guest.memberId);
  assert.equal(JSON.stringify(created.snapshot).includes(created.token), false);

  // Issuer opening their own link on their own browser is protected from self-hijack
  const pHost = await page();
  await pHost.setViewportSize({ width: 390, height: 844 });
  await pHost.goto(root);
  await pHost.evaluate(({ host }) => {
    localStorage.setItem(
      'twonook:room-profile:v1:' + host.roomId,
      JSON.stringify({ roomId: host.roomId, memberId: host.memberId, seatToken: host.seatToken, nickname: '阿青', avatar: 'cat' })
    );
  }, { host });
  await pHost.goto(`${root}/r/${host.roomId}#rejoin=${created.token}`);
  await pHost.getByText(/这是你发给「小橘」的回座链接/).waitFor();
  await pHost.getByRole('button', { name: '回到我的角落' }).click();
  await pHost.getByRole('button', { name: /分享/ }).waitFor();

  // Guest opens the link on a brand-new device (zero localStorage) on a locked + passcode room!
  const pGuest = await page();
  await pGuest.setViewportSize({ width: 390, height: 844 });
  await pGuest.goto(`${root}/r/${host.roomId}#rejoin=${created.token}`);
  // Hash must be scrubbed immediately from the address bar
  await pGuest.getByTestId('partner-rejoin-confirm').waitFor();
  assert.equal(await pGuest.evaluate(() => location.hash), '');
  await pGuest.getByText(/阿青 邀你回到原来的座位/).waitFor();
  await pGuest.getByRole('button', { name: /确认回到我的座位（小橘）/ }).click();
  await pGuest.getByTestId('partner-rejoin-confirm').waitFor({ state: 'hidden' });
  await pGuest.getByRole('button', { name: /分享/ }).waitFor();
  assert.equal(await pGuest.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // Verify guest recovered the exact original memberId with a brand-new seatToken
  const savedGuest = await pGuest.evaluate((rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid) || 'null'), host.roomId);
  assert.equal(savedGuest?.memberId, guest.memberId);
  assert.ok(savedGuest?.seatToken && savedGuest.seatToken !== guest.seatToken);

  // Old guest seatToken MUST STILL WORK (multi-device coexistence eliminates WeChat <-> Safari kick loop!)
  const oldSnapRes = await fetch(`${root}/api/rooms/${host.roomId}/snapshot?memberId=${guest.memberId}`, {
    headers: { 'X-Seat-Token': guest.seatToken },
  });
  assert.equal(oldSnapRes.status, 200);
  const newSnapRes = await fetch(`${root}/api/rooms/${host.roomId}/snapshot?memberId=${guest.memberId}`, {
    headers: { 'X-Seat-Token': savedGuest.seatToken },
  });
  assert.equal(newSnapRes.status, 200);
  const newSnapBody = await newSnapRes.json();
  assert.equal(newSnapBody.snapshot.coexistingDeviceCount, 2);

  // Replaying the same single-use token must fail with 410 REJOIN_EXPIRED
  const replayRes = await post(`rooms/${host.roomId}/rejoin-accept`, { token: created.token });
  assert.equal(replayRes.status, 410);

  // Host receives live arrival toast
  await pHost.getByText(/小橘 已通过回座链接回到角落啦/).waitFor();

  // Layer 2: Reverse Knock-to-Rejoin (brand-new browser knocks -> host approves in 1 tap -> enters without kicking older browsers!)
  const pGuestKnock = await page();
  await pGuestKnock.setViewportSize({ width: 390, height: 844 });
  await pGuestKnock.goto(`${root}/r/${host.roomId}`);
  const knockCard = pGuestKnock.getByTestId('knock-rejoin-card');
  await knockCard.waitFor();
  await knockCard.locator('input').fill('是我，刚切到 Safari');
  await knockCard.getByRole('button', { name: '敲门请房内 TA 放我回座' }).click();
  await pGuestKnock.getByTestId('knock-rejoin-waiting').waitFor();

  const knockBanner = pHost.getByTestId('knock-approval-banner');
  await knockBanner.waitFor();
  await knockBanner.getByText(/是我，刚切到 Safari/).waitFor();
  await knockBanner.getByRole('button', { name: /同意放行回「小橘」/ }).click();
  await knockBanner.waitFor({ state: 'hidden' });
  await pGuestKnock.getByTestId('knock-rejoin-waiting').waitFor({ state: 'hidden' });
  await pGuestKnock.getByRole('button', { name: /分享/ }).waitFor();
  const savedGuestKnock = await pGuestKnock.evaluate(
    (rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid) || 'null'),
    host.roomId
  );
  assert.equal(savedGuestKnock?.memberId, guest.memberId);
  assert.ok(savedGuestKnock?.seatToken && savedGuestKnock.seatToken !== savedGuest.seatToken);

  // Explicit "Sign out other devices" from the newest device revokes older coexisting tokens (403) while keeping self (200)
  const revokeOthersRes = await fetch(`${root}/api/rooms/${host.roomId}/seat-devices/revoke-others`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': savedGuestKnock.seatToken },
    body: JSON.stringify({ memberId: guest.memberId }),
  });
  assert.equal(revokeOthersRes.status, 200);
  const oldAfterRevoke = await fetch(`${root}/api/rooms/${host.roomId}/snapshot?memberId=${guest.memberId}`, {
    headers: { 'X-Seat-Token': guest.seatToken },
  });
  assert.equal(oldAfterRevoke.status, 403);
  const keepAfterRevoke = await fetch(`${root}/api/rooms/${host.roomId}/snapshot?memberId=${guest.memberId}`, {
    headers: { 'X-Seat-Token': savedGuestKnock.seatToken },
  });
  assert.equal(keepAfterRevoke.status, 200);
  await pGuestKnock.context().close();

  // Layer 3: Self Cross-Browser Seat Carry (#carry=...) -> 0-click auto-entry, original browser stays valid, single-use
  const carryCreated = await (
    await fetch(`${root}/api/rooms/${host.roomId}/carry-create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
      body: JSON.stringify({ memberId: host.memberId }),
    })
  ).json();
  assert.equal(carryCreated.ok, true);
  assert.ok(carryCreated.token);

  const pHostCarry = await page();
  await pHostCarry.setViewportSize({ width: 390, height: 844 });
  await pHostCarry.goto(`${root}/r/${host.roomId}#carry=${carryCreated.token}`);
  await pHostCarry.getByRole('button', { name: /分享/ }).waitFor();
  assert.equal(await pHostCarry.evaluate(() => location.hash), '');
  const savedHostCarry = await pHostCarry.evaluate(
    (rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid) || 'null'),
    host.roomId
  );
  assert.equal(savedHostCarry?.memberId, host.memberId);
  assert.ok(savedHostCarry?.seatToken && savedHostCarry.seatToken !== host.seatToken);

  // Original host browser token MUST still work (coexistence) and replaying #carry token fails with 410
  const origHostStillOk = await fetch(`${root}/api/rooms/${host.roomId}/snapshot?memberId=${host.memberId}`, {
    headers: { 'X-Seat-Token': host.seatToken },
  });
  assert.equal(origHostStillOk.status, 200);
  const carryReplay = await post(`rooms/${host.roomId}/carry-accept`, { token: carryCreated.token });
  assert.equal(carryReplay.status, 410);
  await pHostCarry.context().close();

  // Revoke flow: create a fresh link, then revoke it -> preview returns 410
  const created2 = await (await fetch(`${root}/api/rooms/${host.roomId}/rejoin-create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({ memberId: host.memberId }),
  })).json();
  const revokeRes = await fetch(`${root}/api/rooms/${host.roomId}/rejoin-revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({ memberId: host.memberId }),
  });
  assert.equal(revokeRes.status, 200);
  const revokedPreview = await post(`rooms/${host.roomId}/rejoin-preview`, { token: created2.token });
  assert.equal(revokedPreview.status, 410);

  // Two-step issuer approval flow: approve path
  const createdApprove = await (await fetch(`${root}/api/rooms/${host.roomId}/rejoin-create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({ memberId: host.memberId, requireApproval: true }),
  })).json();
  assert.equal(createdApprove.requireApproval, true);
  const pGuest2 = await page();
  await pGuest2.setViewportSize({ width: 390, height: 844 });
  await pGuest2.goto(`${root}/r/${host.roomId}#rejoin=${createdApprove.token}`);
  await pGuest2.getByRole('button', { name: /向 阿青 申请回到我的座位（小橘）/ }).click();
  await pGuest2.getByTestId('partner-rejoin-waiting').waitFor();

  // Host sees live approval banner and clicks Approve -> pGuest2 auto-enters!
  const approveBanner = pHost.getByTestId('rejoin-approval-banner');
  await approveBanner.waitFor();
  await approveBanner.getByRole('button', { name: '同意回座' }).click();
  await pGuest2.getByTestId('partner-rejoin-waiting').waitFor({ state: 'hidden' });
  await pGuest2.getByRole('button', { name: /分享/ }).waitFor();
  const savedGuest2 = await pGuest2.evaluate((rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid) || 'null'), host.roomId);
  assert.equal(savedGuest2?.memberId, guest.memberId);
  assert.ok(savedGuest2?.seatToken && savedGuest2.seatToken !== savedGuest.seatToken);

  // Two-step issuer approval flow: reject & revoke path
  const createdReject = await (await fetch(`${root}/api/rooms/${host.roomId}/rejoin-create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({ memberId: host.memberId, requireApproval: true }),
  })).json();
  const pGuest3 = await page();
  await pGuest3.setViewportSize({ width: 390, height: 844 });
  await pGuest3.goto(`${root}/r/${host.roomId}#rejoin=${createdReject.token}`);
  await pGuest3.getByRole('button', { name: /向 阿青 申请回到我的座位（小橘）/ }).click();
  await pGuest3.getByTestId('partner-rejoin-waiting').waitFor();
  await approveBanner.waitFor();
  await approveBanner.getByRole('button', { name: '拒绝并撤销' }).click();
  await pGuest3.getByText(/对方未通过本次回座申请/).waitFor();
  const afterRejectPreview = await post(`rooms/${host.roomId}/rejoin-preview`, { token: createdReject.token });
  assert.equal(afterRejectPreview.status, 410);

  // Verify Opt-In Ambient Soundscape on active pGuest2: host starts rain -> guest stays silent & sees "一起听",
  // clicking "一起听" enters local playback ("仅自己静音"), clicking "仅自己静音" keeps host's soundscape active!
  const soundRes = await fetch(`${root}/api/rooms/${host.roomId}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seat-Token': host.seatToken },
    body: JSON.stringify({ memberId: host.memberId, message: { type: 'set_soundscape', active: true, track: 'rain' } }),
  });
  assert.equal(soundRes.status, 200);
  const strip = pGuest2.getByTestId('soundscape-strip');
  await strip.waitFor();
  await strip.getByText(/本机保持静音不打扰/).waitFor();
  await strip.getByRole('button', { name: '一起听' }).click();
  await strip.getByRole('button', { name: '仅自己静音' }).click();
  await strip.getByRole('button', { name: '一起听' }).waitFor();
  // Confirm local mute did NOT turn off the room soundscape for the host!
  const hostSnapAfterMute = await (await fetch(`${root}/api/rooms/${host.roomId}/snapshot?memberId=${host.memberId}`, {
    headers: { 'X-Seat-Token': host.seatToken },
  })).json();
  assert.equal(hostSnapAfterMute.snapshot.soundscape.active, true);
  assert.equal(hostSnapAfterMute.snapshot.soundscape.track, 'rain');

  await pGuest2.context().close();
  await pGuest3.context().close();
  await pHost.context().close();
  await pGuest.context().close();
  console.log('✓ partner 7-day seat-return invite & opt-in ambient soundscape verified');
}

async function verifyGomokuMutualResetFlow() {
  const pA = await page();
  const roomUrl = await create(pA);
  const roomId = new URL(roomUrl).pathname.split('/r/')[1];
  assert.ok(roomId);
  const pB = await page();
  await pB.goto(roomUrl);
  await enter(pB);

  // Open 一起玩 -> 五子棋 on both pages
  for (const p of [pA, pB]) {
    await p.getByText('一起玩', { exact: true }).filter({ visible: true }).first().click();
    await p.getByRole('tab', { name: /五子棋/ }).first().click();
    await p.getByText('窗台温柔五子棋').waitFor();
  }

  // Play 2 moves via seat API so mid-game state is deterministic
  const seatA = await pA.evaluate((rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid) || 'null'), roomId);
  const seatB = await pB.evaluate((rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid) || 'null'), roomId);
  assert.ok(seatA?.memberId && seatA?.seatToken);
  assert.ok(seatB?.memberId && seatB?.seatToken);

  const act = (seat, message) =>
    fetch(`${root}/api/rooms/${roomId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Seat-Token': seat.seatToken },
      body: JSON.stringify({ memberId: seat.memberId, message }),
    });

  assert.equal((await act(seatA, { type: 'gomoku_move', index: 60 })).status, 200);
  assert.equal((await act(seatB, { type: 'gomoku_move', index: 61 })).status, 200);

  // Unilateral raw gomoku_reset from A mid-game must NOT wipe the board
  assert.equal((await act(seatA, { type: 'gomoku_reset', swapFirst: true })).status, 200);
  assert.equal((await act(seatA, { type: 'gomoku_reset', swapFirst: true, action: 'accept' })).status, 200);

  const snapAfterSelfReset = await (
    await fetch(`${root}/api/rooms/${roomId}/snapshot?memberId=${seatA.memberId}`, {
      headers: { 'X-Seat-Token': seatA.seatToken },
    })
  ).json();
  assert.equal(snapAfterSelfReset.snapshot.gomoku.moveCount, 2);
  assert.equal(snapAfterSelfReset.snapshot.gomoku.board[60], 1);
  assert.equal(snapAfterSelfReset.snapshot.gomoku.board[61], 2);
  assert.equal(snapAfterSelfReset.snapshot.gomoku.resetProposal?.byId, seatA.memberId);

  // B sees consent banner and declines ("继续下完") -> board remains at 2 moves
  const consentBanner = pB.getByTestId('gomoku-reset-consent-banner');
  await consentBanner.waitFor();
  await consentBanner.getByRole('button', { name: '继续下完' }).click();
  await consentBanner.waitFor({ state: 'hidden' });
  await pB.getByText('已落子 2 手').waitFor();

  // A requests restart from UI ("申请重开" -> "发送重开申请")
  await pA.getByRole('button', { name: '申请重开' }).click();
  await pA.getByRole('button', { name: '发送重开申请' }).click();
  await pA.getByTestId('gomoku-reset-waiting-banner').waitFor();

  // B agrees ("同意重开") -> board resets cleanly to 0 moves (empty board allows EITHER player to open!)
  await consentBanner.waitFor();
  await consentBanner.getByRole('button', { name: '同意重开' }).click();
  await pA.getByText(/空盘随时开局/).waitFor();
  await pB.getByText(/空盘随时开局/).waitFor();

  // Even though swapFirst rotated player1Id to B on reset, A can still freely open move 1 on an empty board!
  assert.equal((await act(seatA, { type: 'gomoku_move', index: 60 })).status, 200);
  const snapFreeOpen = await (
    await fetch(`${root}/api/rooms/${roomId}/snapshot?memberId=${seatA.memberId}`, {
      headers: { 'X-Seat-Token': seatA.seatToken },
    })
  ).json();
  assert.equal(snapFreeOpen.snapshot.gomoku.moveCount, 1);
  assert.equal(snapFreeOpen.snapshot.gomoku.player1Id, seatA.memberId);
  assert.equal(snapFreeOpen.snapshot.gomoku.turn, 2);

  await pA.context().close();
  await pB.context().close();
  console.log('✓ gomoku mid-game mutual-consent reset & free empty-board opening verified');
}

try {
  browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
  );
  const legacy = process.argv.includes('--upgrade') ? await seedLegacyRoom() : null;
  await start(process.cwd());
  if (legacy) await verifyUpgrade(legacy);
  await verifyBootRecovery();
  await verifySeats();
  await verifyAlias();
  await verifyPersonalKey({ page, tap, post, root, capture });
  await verifyKeyMigration({ page, tap, post, root, capture });
  await unifiedRecovery();
  await recoverBackup();
  await verifyLegacyRepair();
  await personalRecovery();
  await protectedRecovery();
  await measureJoin(0);
  await measureJoin(12);
  await paths();
  await ordering();
  await quizFlow();
  await vaultFlow();
  await legacySeat();
  await reportFlow();
  await closeRoomAndMetricsFlow();
  await v2151HardeningFlow();
  await sharedRituals();
  await verifyHardeningAndPwa();
  await verifySkySillPresence();
  await verifyHonestPresenceAndFamily();
  await verifyV219MetricsAndRetention();
  await verifyV220GiftsLove36Milestones();
  await verifyV221EmailOtpAndKidPassphrase();
  await verifyLetterCorrespondenceReply();
  await verifyV225DeepPresence();
  await verifyVibeUpgradeCeremony();
  await verifyPartnerRejoinInviteFlow();
  await verifyGomokuMutualResetFlow();
  if (process.argv.includes('--upgrade')) await acceleratedCleanup();
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await stop();
  await rm(state, { recursive: true, force: true });
}
