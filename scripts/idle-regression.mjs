import assert from 'node:assert/strict';
import { once } from 'node:events';

// Only used on the disposable Worker copy made by test:upgrade. No test clock in production.
export function withIdleClock(source) {
  const marker = "if (msg.type === 'ping') {";
  assert.ok(source.includes(marker));
  return (
    source
      .replaceAll('Date.now()', '(idleTime ?? Date.now())')
      .replace(marker, marker + '\n      if (msg.testTime) idleTime = msg.testTime;') +
    '\nlet idleTime: number | undefined;\n'
  );
}

export async function verifyIdleSnapshots(root, post) {
  const start = Date.parse('2026-12-27T12:00:00+08:00');
  for (const [notes, tabs] of [
    [0, 2],
    [16, 2],
    [16, 3],
  ]) {
    const host = await (await post('rooms', { nickname: '云' })).json();
    const guest = {
      nickname: '叶',
      newSeat: true,
      memberId: 'idletestguest',
      seatToken: crypto.randomUUID(),
    };
    const clients = [];
    const action = async (message) => {
      const res = await post(
        'rooms/' + host.roomId + '/action',
        { memberId: host.memberId, message },
        { 'X-Seat-Token': host.seatToken }
      );
      assert.equal(res.status, 200);
      await res.body.cancel();
    };
    async function ping(c, time) {
      const response = once(c.socket, 'message', { signal: AbortSignal.timeout(5000) });
      c.socket.send(JSON.stringify({ type: 'ping', testTime: time }));
      let [event] = await response;
      while (JSON.parse(event.data).type !== 'pong') {
        [event] = await once(c.socket, 'message', { signal: AbortSignal.timeout(5000) });
      }
    }
    try {
      for (const who of [{ ...host, nickname: '云' }, guest, { ...host, nickname: '云' }].slice(0, tabs)) {
        const socket = new WebSocket(root.replace('http:', 'ws:') + '/ws/' + host.roomId);
        const c = { socket, frames: 0, bytes: 0 };
        clients.push(c);
        socket.addEventListener('message', (event) => {
          const msg = JSON.parse(event.data);
          if (msg.type === 'snapshot') {
            c.last = msg.snapshot;
            c.frames++;
            c.bytes += Buffer.byteLength(event.data);
          }
        });
        await once(socket, 'open', { signal: AbortSignal.timeout(5000) });
        const first = once(socket, 'message', { signal: AbortSignal.timeout(5000) });
        socket.send(JSON.stringify({ ...who, type: 'join' }));
        await first;
        assert.ok(c.last);
      }
      // Advance from the real test date to a deterministic noon before measuring.
      const noon = Math.max(start, Math.ceil(Date.now() / 86400000) * 86400000 + 4 * 3600000);
      await ping(clients[0], noon);
      for (let i = 0; i < notes; i++) await action({ type: 'pin_note', caption: '云'.repeat(80) });
      await action({ type: 'set_mood', mood: 'none' });
      await ping(clients[0], noon);
      for (const c of clients) {
        await ping(c, noon);
        assert.equal(c.last.wallNotes.length, notes);
        c.frames = c.bytes = 0;
      }
      for (let t = 25000; t <= 600000; t += 25000) {
        for (const c of clients) await ping(c, noon + t);
      }
      const frames = clients.reduce((n, c) => n + c.frames, 0);
      const bytes = clients.reduce((n, c) => n + c.bytes, 0);
      assert.ok(frames < (24 * tabs * tabs) / 2);
      console.log(
        '✓ 10 min simulated idle, works=%d tabs=%d snapshots=%d (old cadence %d), JSON bytes=%d',
        notes,
        tabs,
        frames,
        24 * tabs * tabs,
        bytes
      );
      const a = clients[0],
        b = clients[1];
      await action({
        type: 'create_capsule',
        title: '慢递',
        letter: '只在到期后可见',
        unlockAt: noon + 4_200_000,
      });
      await action({ type: 'set_focus', action: 'start', durationSec: 60 });
      await ping(b, noon + 610_000);
      assert.equal(b.last.timeCapsules[0].unlocked, false);
      assert.equal(b.last.focus.active, true);
      await ping(b, noon + 665_000);
      assert.equal(b.last.focus.active, false);
      await ping(b, noon + 4_201_000);
      assert.equal(b.last.timeCapsules[0].unlocked, true);
      const day = b.last.todayTogether.dateKey;
      await ping(a, noon + 86400000);
      assert.notEqual(a.last.todayTogether.dateKey, day);
      assert.equal(a.last.todayTogether.seconds, 0);
      if (tabs === 3) {
        // A room left open across both cutovers should update on the next heartbeat.
        const year = new Date(noon).getUTCFullYear() + 1;
        const start = Date.UTC(year, 11, 25, 16);
        const end = Date.UTC(year + 1, 0, 3, 16);
        await ping(a, start - 1000);
        await action({ type: 'set_festive_theme', festiveTheme: 'christmas' });
        await action({ type: 'cat_interact', action: 'dress', accessory: 'santa' });
        await action({ type: 'set_soundscape', active: true, track: 'christmas' });
        await action({ type: 'start_quiz', quizId: 'christmas_quiz' });
        await ping(a, start - 500);
        assert.equal(a.last.festiveTheme, 'christmas');
        assert.equal(a.last.catCompanion.accessory, 'santa');
        assert.equal(a.last.soundscape.active, true);
        await ping(a, start);
        await ping(b, start);
        for (const c of [a, b]) {
          assert.equal(c.last.festiveTheme, 'newyear');
          assert.equal(c.last.catCompanion.accessory, 'none');
          assert.equal(c.last.soundscape.active, false);
          assert.equal(c.last.quizRound.quizId, 'christmas_quiz');
        }
        await action({ type: 'start_quiz', quizId: 'newyear_quiz' });
        await action({ type: 'set_festive_theme', festiveTheme: 'christmas' });
        await action({ type: 'start_quiz', quizId: 'christmas_quiz' });
        await ping(a, start + 1000);
        assert.equal(a.last.festiveTheme, 'newyear');
        assert.equal(a.last.quizRound.quizId, 'newyear_quiz');
        await ping(a, end);
        await ping(b, end);
        assert.equal(a.last.festiveTheme, 'none');
        assert.equal(b.last.festiveTheme, 'none');
        assert.equal(b.last.quizRound.quizId, 'newyear_quiz');
        console.log('✓ shared seasonal cutovers, saved decor, sound and in-progress quiz');
      }
    } finally {
      for (const c of clients) c.socket.close();
    }
  }
}
