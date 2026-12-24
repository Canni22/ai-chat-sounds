import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// A minimal stand-in for the browser: Web Audio, fetch, localStorage, matchMedia.
class Param {
  constructor(value) {
    this.value = value;
  }
  setValueAtTime(v) {
    this.value = v;
  }
  linearRampToValueAtTime(v) {
    this.value = v;
  }
}
class Source {
  constructor(ctx) {
    this.ctx = ctx;
    this.playbackRate = new Param(1);
    this.loop = false;
    this.stopped = false;
  }
  connect(node) {
    return node;
  }
  start() {
    this.ctx.started.push(this);
  }
  stop() {
    this.stopped = true;
    this.onended?.();
  }
}
// Context.policy mimics the browser's autoplay policy:
//   'running'  the page already had a gesture, the context starts running
//   'gesture'  the context starts suspended and resume() works (a gesture is happening)
//   'blocked'  the context starts suspended and resume() never settles (no gesture yet)
class Context {
  constructor() {
    this.state = Context.policy === 'running' ? 'running' : 'suspended';
    this.currentTime = 0;
    this.destination = {};
    this.started = [];
    this.resumes = 0;
    Context.last = this;
    Context.created += 1;
  }
  createGain() {
    return { gain: new Param(1), connect: (n) => n };
  }
  createBufferSource() {
    return new Source(this);
  }
  decodeAudioData(data) {
    return Promise.resolve({ duration: 0.1, data });
  }
  resume() {
    this.resumes += 1;
    if (Context.policy === 'blocked') return new Promise(() => {});
    this.state = 'running';
    return Promise.resolve();
  }
  close() {}
}

// A document that records the listeners the player adds, so a test can fire a gesture.
function fakeDocument() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type) => listeners.delete(type),
    fire: (type) => listeners.get(type)?.(),
  };
}

let fetched;
let media;
beforeEach(() => {
  fetched = [];
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  globalThis.AudioContext = Context;
  Context.policy = 'running';
  Context.created = 0;
  delete globalThis.document;
  globalThis.fetch = async (url) => {
    fetched.push(url);
    return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  media = { matches: false, listeners: [], addEventListener: (t, fn) => media.listeners.push(fn), removeEventListener() {} };
  globalThis.matchMedia = () => media;
});

const { createChatSounds, CUES, FAMILIES } = await import('../src/index.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('needs a baseUrl', () => {
  assert.throws(() => createChatSounds({}), /baseUrl/);
});

test('is off by default and plays nothing', async () => {
  const s = createChatSounds({ baseUrl: '/sounds' });
  assert.equal(s.getState().enabled, false);
  assert.equal(await s.play('message-send'), false);
  assert.equal(fetched.length, 0);
});

test('plays from <baseUrl>/<family>/<cue>.wav once enabled', async () => {
  const s = createChatSounds({ baseUrl: '/sounds' });
  s.setEnabled(true);
  assert.equal(await s.play('message-send'), true);
  assert.deepEqual(fetched, ['/sounds/soft/message-send.wav']);
  s.setFamily('bright');
  await wait(70); // past the rate limit of this cue
  await s.play('message-send');
  assert.equal(fetched[1], '/sounds/bright/message-send.wav');
});

test('remembers the user choice', () => {
  const a = createChatSounds({ baseUrl: '/s' });
  a.setEnabled(true);
  a.setVolume(0.3);
  a.setFamily('bright');
  const b = createChatSounds({ baseUrl: '/s' });
  assert.deepEqual({ ...b.getState() }, { enabled: true, volume: 0.3, family: 'bright', reducedMotion: false });
});

test('the server state knows the options, but not the saved choice', () => {
  const options = { baseUrl: '/s', volume: 0.4, family: 'bright' };
  media.matches = true;
  const s = createChatSounds(options);
  s.setEnabled(true);
  s.setVolume(0.9);
  const next = createChatSounds(options); // the next visit
  assert.deepEqual({ ...next.getState() }, { enabled: true, volume: 0.9, family: 'bright', reducedMotion: true });
  assert.deepEqual({ ...next.getServerState() }, { enabled: false, volume: 0.4, family: 'bright', reducedMotion: false });
  assert.equal(next.getServerState(), next.getServerState()); // React asks for the same object every time
});

test('does not persist when persist is false', () => {
  createChatSounds({ baseUrl: '/s', persist: false }).setEnabled(true);
  assert.equal(createChatSounds({ baseUrl: '/s' }).getState().enabled, false);
});

test('rate-limits repeated cues', async () => {
  const s = createChatSounds({ baseUrl: '/s', enabled: true });
  assert.equal(await s.play('stream-tick'), true);
  assert.equal(await s.play('stream-tick'), false);
  await wait(130);
  assert.equal(await s.play('stream-tick'), true);
});

test('loops stop by themselves', async () => {
  const s = createChatSounds({ baseUrl: '/s', enabled: true, maxLoopMs: 40 });
  await s.play('thinking');
  const source = Context.last.started.at(-1);
  assert.equal(source.loop, true);
  assert.equal(source.stopped, false);
  await wait(70);
  assert.equal(source.stopped, true);
});

test('loops never run longer than 3 seconds, whatever the option says', async () => {
  const s = createChatSounds({ baseUrl: '/s', enabled: true, maxLoopMs: 60000 });
  const realSetTimeout = globalThis.setTimeout;
  let delay;
  globalThis.setTimeout = (fn, ms) => {
    delay = ms;
    return realSetTimeout(() => {}, 0);
  };
  try {
    await s.play('listening');
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
  assert.equal(delay, 3000);
});

test('a loop stopped while it is still loading does not start', async () => {
  const s = createChatSounds({ baseUrl: '/s', enabled: true });
  const pending = s.play('thinking');
  s.stop('thinking'); // the answer came before the file was there
  assert.equal(await pending, false);
  assert.equal(Context.last.started.filter((x) => x.loop).length, 0);
  await wait(320); // thinking may play every 300 ms at most
  assert.equal(await s.play('thinking'), true, 'a later play starts it again');
  s.stopAll();
});

test('stopAll and a new family also stop loops that are still loading', async () => {
  const s = createChatSounds({ baseUrl: '/s', enabled: true });
  const a = s.play('listening');
  s.stopAll();
  assert.equal(await a, false);
  const b = s.play('thinking');
  s.setFamily('bright');
  assert.equal(await b, false);
  assert.equal(Context.last.started.length, 0);
});

test('playing a loop again restarts it and keeps one running', async () => {
  const s = createChatSounds({ baseUrl: '/s', enabled: true });
  await s.play('thinking');
  await wait(320);
  await s.play('thinking');
  const loops = Context.last.started.filter((x) => x.loop);
  assert.equal(loops.length, 2);
  assert.deepEqual(loops.map((x) => x.stopped), [true, false]);
  s.stopAll();
});

test('options passed as undefined keep their defaults', async () => {
  const s = createChatSounds({ baseUrl: '/s', volume: undefined, persist: undefined, maxLoopMs: undefined, family: undefined, reducedMotion: undefined, storageKey: undefined });
  assert.equal(s.getState().volume, 0.7);
  assert.equal(s.getState().family, 'soft');
  s.setEnabled(true);
  assert.ok(globalThis.localStorage.getItem('ai-chat-sounds'), 'the choice is remembered under the default key');
  await s.play('thinking');
  await wait(20);
  assert.equal(Context.last.started.at(-1).stopped, false, 'the loop keeps its 3 seconds');
  s.stopAll();
});

test('turning sound off stops running loops', async () => {
  const s = createChatSounds({ baseUrl: '/s', enabled: true });
  await s.play('thinking');
  const source = Context.last.started.at(-1);
  s.setEnabled(false);
  assert.equal(source.stopped, true);
});

test('reduced motion: no loops and no ticks, other cues still play', async () => {
  media.matches = true;
  const s = createChatSounds({ baseUrl: '/s', enabled: true });
  assert.equal(s.getState().reducedMotion, true);
  assert.equal(await s.play('thinking'), false);
  assert.equal(await s.play('stream-tick'), false);
  assert.equal(await s.play('answer-complete'), true);
});

test('reduced motion "mute" silences everything, "ignore" changes nothing', async () => {
  media.matches = true;
  const muted = createChatSounds({ baseUrl: '/s', enabled: true, reducedMotion: 'mute', persist: false });
  assert.equal(await muted.play('answer-complete'), false);
  const ignored = createChatSounds({ baseUrl: '/s', enabled: true, reducedMotion: 'ignore', persist: false });
  assert.equal(ignored.getState().reducedMotion, false);
  assert.equal(await ignored.play('thinking'), true);
});

test('force plays a preview while sound is off', async () => {
  const s = createChatSounds({ baseUrl: '/s' });
  assert.equal(await s.play('notification', { force: true }), true);
});

test('unknown cues and families throw', async () => {
  const s = createChatSounds({ baseUrl: '/s', enabled: true });
  await assert.rejects(() => s.play('nope'), /unknown cue/);
  assert.throws(() => s.setFamily('loud'), /unknown family/);
});

test('subscribers get a new state object on every change', () => {
  const s = createChatSounds({ baseUrl: '/s' });
  const seen = [];
  const off = s.subscribe((st) => seen.push(st));
  const before = s.getState();
  s.setVolume(0.2);
  off();
  s.setVolume(0.4);
  assert.equal(seen.length, 1);
  assert.notEqual(before, s.getState());
});

test('a cue the browser does not allow yet is skipped, not played late', async () => {
  Context.policy = 'blocked';
  const s = createChatSounds({ baseUrl: '/s', enabled: true, persist: false });
  assert.equal(await s.play('message-receive'), false);
  const c = Context.last;
  assert.equal(c.started.length, 0, 'nothing may be scheduled on a suspended context');
  c.state = 'running'; // the user clicks somewhere and the browser lets the context run
  assert.equal(await s.play('answer-complete'), true);
  assert.equal(c.started.length, 1, 'only the new cue plays, the skipped one stays skipped');
});

test('a cue played inside a gesture waits for the context to resume', async () => {
  Context.policy = 'gesture';
  const s = createChatSounds({ baseUrl: '/s', persist: false });
  assert.equal(await s.play('notification', { force: true }), true);
  assert.equal(Context.last.state, 'running');
  assert.equal(Context.last.started.length, 1);
});

test('the first gesture unlocks sound for a returning visitor', async () => {
  const doc = fakeDocument();
  globalThis.document = doc;
  Context.policy = 'gesture';
  const s = createChatSounds({ baseUrl: '/s', enabled: true, persist: false });
  assert.ok(doc.listeners.has('pointerdown') && doc.listeners.has('keydown'));
  assert.equal(Context.created, 0, 'no audio context before the user does anything');
  doc.fire('keydown');
  await wait(0);
  assert.equal(Context.last.state, 'running');
  assert.equal(doc.listeners.size, 0, 'the listeners are gone once sound is unlocked');
  assert.equal(await s.play('answer-complete'), true);
});

test('unlock listeners exist only while sound is on', () => {
  const doc = fakeDocument();
  globalThis.document = doc;
  Context.policy = 'blocked';
  const s = createChatSounds({ baseUrl: '/s', persist: false });
  assert.equal(doc.listeners.size, 0);
  s.setEnabled(true);
  assert.equal(doc.listeners.size, 4);
  s.setEnabled(false);
  assert.equal(doc.listeners.size, 0);
  s.setEnabled(true);
  s.destroy();
  assert.equal(doc.listeners.size, 0);
});

test('the metadata lists every cue for every family', () => {
  assert.deepEqual(FAMILIES, ['soft', 'bright']);
  assert.equal(CUES.length, 26);
  for (const c of CUES) for (const f of FAMILIES) assert.ok(c.seconds[f] > 0, `${c.name} ${f}`);
  assert.deepEqual(CUES.filter((c) => c.loop).map((c) => c.name), ['thinking', 'listening']);
});
