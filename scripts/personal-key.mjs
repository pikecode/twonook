import assert from 'node:assert/strict';
import fs from 'node:fs';

export function credentials() {
  return { name: '风' + crypto.randomUUID().slice(0, 12), password: crypto.randomUUID() };
}
export async function enterCredentials(p, { name, password }, restore = false) {
  const dialog = p.getByRole('dialog').last();
  const phraseTab = dialog.getByRole('tab', { name: /专属名与密码|Name & password/ });
  const username = dialog.locator('[autocomplete=username]');
  // Wait for either the mode tablist (when email OTP is enabled) or the username input
  await phraseTab.or(username).first().waitFor();
  if (await phraseTab.isVisible()) {
    await phraseTab.click();
  }
  await username.fill(name);
  await dialog
    .locator(restore ? '[autocomplete=current-password]' : '[autocomplete=new-password]')
    .fill(password);
}

export async function verifyPersonalKey({ page, tap, post, root, capture }) {
  // Guard against Cloudflare Workers production Web Crypto PBKDF2 100,000-iteration hard ceiling.
  const workerSource = fs.readFileSync(new URL('../src/worker/personalKey.ts', import.meta.url), 'utf8');
  const iterMatch = workerSource.match(/PBKDF2_ITERATIONS\s*=\s*([0-9_]+)/);
  assert.ok(iterMatch, 'PBKDF2_ITERATIONS constant must be defined');
  const configuredIterations = Number(iterMatch[1].replace(/_/g, ''));
  assert.ok(
    configuredIterations >= 50_000 && configuredIterations <= 100_000,
    `PBKDF2_ITERATIONS (${configuredIterations}) must stay within Cloudflare Workers 100,000 limit`
  );
  const key = async (action, body) => (await post('key/' + action, body)).json();
  const nicknames = ['云朵', '小树'];
  const entries = [];
  for (const nickname of nicknames) {
    const room = await (await post('rooms', { nickname, passcode: '6351' })).json();
    entries.push({
      roomId: room.roomId,
      nickname,
      avatar: 'cat',
      memberId: room.memberId,
      seatToken: room.seatToken,
      lastVisitedAt: Date.now(),
    });
  }
  const browserRoot = root.replace('127.0.0.1', 'localhost');
  async function authenticator(p, credential) {
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    if (credential) await cdp.send('WebAuthn.addCredential', { authenticatorId, credential });
    return async () => (await cdp.send('WebAuthn.getCredentials', { authenticatorId })).credentials[0];
  }
  const a = await page();
  const credential = await authenticator(a);
  await a.goto(browserRoot);
  await a.evaluate((rooms) => {
    localStorage.setItem(
      'twonook:recent-rooms:v1',
      JSON.stringify(rooms.map(({ roomId, lastVisitedAt }) => ({ roomId, lastVisitedAt })))
    );
    for (const r of rooms)
      localStorage.setItem('twonook:room-profile:v1:' + r.roomId, JSON.stringify(r));
  }, entries);
  await a.goto(browserRoot + '/r/' + entries[0].roomId);
  await a.getByRole('button', { name: '角落设置与语言主题' }).tap();
  await tap(a, '设置个人钥匙');
  await capture(a, 'key-setup');
  const login = credentials();
  await enterCredentials(a, login);
  await tap(a, '开启个人钥匙');
  await a
    .getByText(/已关联 2 个角落/)
    .first()
    .waitFor();
  assert.equal(await a.getByTestId('recovery-code').count(), 0);
  assert.ok(!(await a.getByText('添加通行密钥', { exact: true }).isVisible()));
  assert.ok(!(await a.evaluate((pw) => JSON.stringify(localStorage).includes(pw), login.password)));
  await capture(a, 'key-linked');
  await tap(a, '备用找回方式');
  await tap(a, '生成恢复卡');
  await a.locator('[autocomplete=current-password]').fill(login.password);
  await tap(a, '确认');
  const recovery = await a.getByTestId('recovery-code').innerText();
  const session = await a.evaluate(() => localStorage.getItem('twonook:vault-code:v1'));
  assert.ok(!(await a.evaluate((code) => JSON.stringify(localStorage).includes(code), recovery)));
  assert.ok(!(await key('rotate', { session })).ok);
  assert.ok(!(await key('preview', { recovery: '1234' })).ok);
  await tap(a, '我已保存');
  await tap(a, '备用找回方式');
  await tap(a, '添加通行密钥');
  await a.locator('[autocomplete=current-password]').fill(login.password);
  await tap(a, '确认');
  await a.getByText('通行密钥已添加。').waitFor();
  const passkey = await credential();
  assert.ok(passkey);
  await tap(a, '设备管理');
  await capture(a, 'key-devices');
  await a.keyboard.press('Escape');
  const third = await (await post('rooms', { nickname: '晚风' })).json();
  const linked = a.waitForResponse('**/api/key/link');
  await a.goto(browserRoot + '/r/' + third.roomId + '#reclaim=verify');
  const seat = await (
    await post('rooms/' + third.roomId + '/join', { ...third, nickname: '晚风' })
  ).json();
  await a.getByPlaceholder(/输入 4 位数字/).fill(seat.snapshot.members[0].seatCode);
  await tap(a, '凭 4 位座位码回到座位');
  assert.equal((await (await linked).json()).count, 3);
  await a.getByText('已回到原座位，云端备份已更新。').waitFor();
  const b = await page();
  await authenticator(b, passkey);
  await b.goto(browserRoot);
  await tap(b, '找回角落');
  await tap(b, '找回我的所有角落');
  await capture(b, 'key-restore');
  const auth = b.waitForRequest('**/api/key/authenticate');
  await tap(b, '其他找回方式');
  await tap(b, '使用通行密钥');
  await b.getByText(/已找到 3 个关联角落/).waitFor();
  const req = await auth;
  assert.ok(
    !(
      await (
        await fetch(req.url(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: req.postData(),
        })
      ).json()
    ).ok
  );
  assert.equal(await b.evaluate(() => localStorage.getItem('twonook:vault-code:v1')), null);
  await tap(b, '确认恢复到本机');
  await b.getByText(/已恢复 3 个座位/).waitFor();
  await capture(b, 'key-result');
  const second = await b.evaluate(() => localStorage.getItem('twonook:vault-code:v1'));
  const profile = async (p, id) =>
    p.evaluate((rid) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + rid)), id);
  for (const entry of entries) {
    const other = await profile(b, entry.roomId);
    assert.equal(other.nickname, entry.nickname);
    assert.equal(other.memberId, entry.memberId);
    assert.ok(other.seatToken !== entry.seatToken);
    assert.equal((await post('rooms/' + entry.roomId + '/join', other)).status, 200);
  }
  const prev = await profile(b, entries[0].roomId);
  await b.goto(browserRoot + '/r/' + entries[0].roomId);
  await b.getByText('复制链接发给 TA', { exact: true }).waitFor();
  const status = await key('status', { session });
  assert.ok(!status.recovery && !status.rooms && !status.session);
  const device = status.devices.find((d) => !d.current).id;
  // Both devices share the same member, never their alert switch.
  const endpoint = 'https://web.push.apple.com/Q_local_test';
  const push = (who, op, data) => post('rooms/' + entries[0].roomId + '/push/' + op,
    { memberId: who.memberId, ...data }, { 'X-Seat-Token': who.seatToken });
  const subscription = { endpoint, keys: {
    p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64)]).toString('base64url'),
    auth: Buffer.alloc(16).toString('base64url'),
  } };
  assert.equal((await push(prev, 'subscribe', { subscription })).status, 200);
  assert.equal((await (await push(entries[0], 'status', { endpoint })).json()).subscribed, false);
  assert.equal((await push(entries[0], 'unsubscribe', {})).status, 400);
  await push(entries[0], 'unsubscribe', { endpoint });
  assert.equal((await (await push(prev, 'status', { endpoint })).json()).subscribed, true);
  assert.ok(!(await key('revoke', { session, device })).ok);
  assert.ok((await key('revoke', { session, device, recovery })).ok);
  assert.ok(!(await key('status', { session: second })).ok);
  assert.equal((await push(prev, 'status', { endpoint })).status, 403);
  assert.equal((await (await push(entries[0], 'status', { endpoint })).json()).hasAny, false);
  await b.getByText('单房应急验证', { exact: true }).waitFor();
  assert.equal((await post('rooms/' + entries[0].roomId + '/join', prev)).status, 403);
  assert.equal((await post('rooms/' + entries[0].roomId + '/join', entries[0])).status, 200);
  const invalid = { ...entries[0], seatToken: crypto.randomUUID() };
  assert.equal((await key('link', { session, entries: [invalid] })).failed.length, 1);
  const { recovery: next } = await key('rotate', { session, recovery });
  assert.ok(next && next !== recovery);
  assert.ok(!(await key('preview', { recovery })).ok);
  const fresh = await page();
  await fresh.goto(browserRoot + '/#sync=' + next);
  await tap(fresh, '预览我的角落');
  assert.ok(!fresh.url().includes(next));
  await tap(fresh, '确认恢复到本机');
  await fresh.getByText(/已恢复 3 个座位/).waitFor();
  await fresh.context().close();
  await a.context().close();
  await b.context().close();
  console.log(
    '✓ three seats, virtual passkey across devices, replay blocked, revocation incl. WS, private card and rotation'
  );
}

// A book larger than the legacy cap, with a missing credential and a different local seat.
export async function verifyKeyMigration({ page, tap, post, root, capture }) {
  const entries = [];
  for (let i = 0; i < 33; i++) {
    const room = await (await post('rooms', { nickname: '迁移' + i })).json();
    entries.push({ ...room, nickname: '迁移' + i, avatar: 'cat', lastVisitedAt: Date.now() + i });
  }
  const legacy = await (await post('vault/create', { rooms: entries.slice(0, 2) })).json();
  const p = await page();
  await p.goto(root + '/#sync=' + legacy.code);
  await tap(p, '预览');
  await tap(p, '确认合并并绑定');
  await tap(p, '升级为一把个人钥匙');
  const login = credentials();
  await enterCredentials(p, login);
  await tap(p, '开启个人钥匙');
  await p
    .getByText(/已关联 2 个角落/)
    .first()
    .waitFor();
  const session = await p.evaluate(() => localStorage.getItem('twonook:vault-code:v1'));
  assert.equal(await p.getByTestId('recovery-code').count(), 0);
  const api = async (action, body) => (await post('key/' + action, { session, ...body })).json();
  const incomplete = { ...entries[2], seatToken: undefined };
  assert.deepEqual((await api('link', { entries: [incomplete] })).failed, [incomplete.roomId]);
  for (let i = 2; i < 33; i += 16) {
    const result = await api('link', { entries: entries.slice(i, i + 16) });
    assert.ok(result.ok);
    assert.equal(result.failed.length, 0);
  }
  assert.equal((await api('status')).count, 33);
  await p.context().close();
  const second = await page();
  await second.goto(root);
  const local = await (await post('rooms', { nickname: '仅在本机' })).json();
  const conflict = {
    ...entries[0],
    memberId: 'secondmember',
    seatToken: crypto.randomUUID(),
    nickname: '本机另一位',
    newSeat: true,
  };
  assert.equal((await post('rooms/' + conflict.roomId + '/join', conflict)).status, 200);
  await second.evaluate(
    (list) => {
      localStorage.setItem(
        'twonook:recent-rooms:v1',
        JSON.stringify(list.map(({ roomId }) => ({ roomId, lastVisitedAt: Date.now() })))
      );
      for (const item of list)
        localStorage.setItem('twonook:room-profile:v1:' + item.roomId, JSON.stringify(item));
    },
    [conflict, { ...local, nickname: '仅在本机' }]
  );
  let links = 0;
  second.on('request', (r) => {
    if (r.url().endsWith('/key/link')) links++;
  });
  await second.reload();
  await tap(second, '找回角落');
  await tap(second, '找回我的所有角落');
  await enterCredentials(second, { ...login, name: login.name.toUpperCase() }, true);
  await tap(second, '找回所有角落');
  await second.getByText(/已恢复 32 个座位/).waitFor();
  await capture(second, 'key-batch');
  assert.equal(links, 0);
  assert.equal(
    await second.evaluate(
      (id) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + id)).memberId,
      conflict.roomId
    ),
    conflict.memberId
  );
  assert.equal(
    await second.evaluate(() => JSON.parse(localStorage.getItem('twonook:recent-rooms:v1')).length),
    34
  );
  assert.equal((await api('status')).count, 33);
  const sid = await second.evaluate(() => localStorage.getItem('twonook:vault-code:v1'));
  const other = await second.evaluate(
    (id) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + id)),
    entries[5].roomId
  );
  assert.ok((await api('remove', { remove: entries[5].roomId })).ok);
  assert.equal((await api('link', { entries: [entries[5]] })).failed.length, 1);
  assert.equal((await post('rooms/' + entries[5].roomId + '/join', other)).status, 403);
  assert.equal((await post('rooms/' + entries[5].roomId + '/join', entries[5])).status, 200);
  const target = (await api('status')).devices.find((d) => !d.current);
  let result = await api('revoke', { device: target.id, currentPassword: login.password });
  assert.ok(result.pending > 0);
  assert.ok(!(await api('status', { session: sid })).ok);
  result = await api('continue', { device: target.id });
  assert.equal(result.pending, 0);
  await second.context().close();
  const request = async (action, body) => (await post('key/' + action, body)).json();
  const original = await request('create', {});
  const user = credentials();
  const change = { session: original.session, ...user };
  assert.equal((await request('set-password', change)).error, 'PROOF');
  assert.equal((await request('setup', { ...user, password: '4251' })).error, 'PASSWORD');
  // Add a password on an existing v2.12 identity without importing the seat again.
  const oldRoom = await (await post('rooms', { nickname: '前一版' })).json();
  const linked = await request('link', {
    session: original.session,
    entries: [{ ...oldRoom, nickname: '前一版', lastVisitedAt: Date.now() }],
  });
  assert.equal(linked.count, 1);
  const upgraded = await page();
  await upgraded.goto(root + '/#sync=' + original.recovery);
  await tap(upgraded, '预览我的角落');
  await tap(upgraded, '确认恢复到本机');
  await upgraded.getByText(/已恢复 1 个座位/).waitFor();
  await tap(upgraded, '管理个人钥匙');
  await tap(upgraded, '设置专属名和个人密码');
  await enterCredentials(upgraded, user);
  await upgraded.getByPlaceholder('粘贴或输入恢复码').fill(original.recovery);
  await tap(upgraded, '确认');
  await upgraded.getByText('个人密码已保存。').waitFor();
  await upgraded.context().close();
  const added = await request('status', { session: original.session });
  assert.equal(added.count, 1);
  assert.equal(added.name, user.name);
  assert.ok(added.hasRecovery);
  assert.equal((await request('setup', { ...user, name: user.name.toUpperCase() })).error, 'NAME_TAKEN');
  const old = await request('password-preview', user);
  assert.ok(old.ticket && !old.session && !old.rooms);
  const changed = { ...user, password: crypto.randomUUID() };
  assert.ok(
    (await request('set-password', { ...change, ...changed, currentPassword: user.password })).ok
  );
  assert.ok(!(await request('confirm', { ticket: old.ticket })).ok);
  assert.equal((await request('password-preview', user)).error, 'CREDENTIALS');
  const retry = await page();
  await retry.goto(root);
  await tap(retry, '找回角落');
  await tap(retry, '找回我的所有角落');
  await enterCredentials(retry, changed, true);
  await retry.route('**/api/key/pull', (r) => r.abort(), { times: 1 });
  await tap(retry, '找回所有角落');
  await retry.getByRole('alert').waitFor();
  await tap(retry, '继续恢复座位');
  await retry.getByText(/已恢复 1 个座位/).waitFor();
  const seat = await retry.evaluate(
    (id) => JSON.parse(localStorage.getItem('twonook:room-profile:v1:' + id)),
    oldRoom.roomId
  );
  assert.equal(seat.memberId, oldRoom.memberId);
  assert.equal((await post('rooms/' + oldRoom.roomId + '/join', seat)).status, 200);
  await retry.context().close();
  console.log(
    '✓ v2.12 card holder set a password, retried an interrupted recovery and rejoined the original seat'
  );
  const ok = await request('password-preview', changed);
  assert.ok((await request('confirm', { ticket: ok.ticket })).ok);
  assert.ok(!(await request('confirm', { ticket: ok.ticket })).ok);
  for (let i = 0; i < 5; i++) assert.ok(!(await request('password-preview', user)).ok);
  assert.equal((await request('password-preview', changed)).error, 'THROTTLED');
  assert.ok((await request('preview', { recovery: original.recovery })).ok);
  console.log(
    '✓ password setup, normalized name conflict, v2.12 upgrade, change, single-use tickets and throttling'
  );
  const full = await request('create', {});
  for (let i = 1; i < 20; i++) {
    const preview = await request('preview', { recovery: full.recovery });
    assert.ok((await request('confirm', { ticket: preview.ticket })).ok);
  }
  const preview = await request('preview', { recovery: full.recovery });
  assert.ok(preview.replaceDevice);
  assert.ok(!(await request('confirm', { ticket: preview.ticket })).ok);
  const replacement = await request('confirm', {
    ticket: preview.ticket,
    replaceDevice: preview.replaceDevice.id,
  });
  assert.ok(replacement.ok);
  assert.ok(!(await request('status', { session: full.session })).ok);
  assert.equal((await request('status', { session: replacement.session })).devices.length, 20);
  console.log('✓ device limit requires explicit replacement of the previewed oldest device');
  console.log(
    '✓ old book upgraded, 33 linked seats in batches, local conflict kept private, tombstones and batched sign-out'
  );
}
