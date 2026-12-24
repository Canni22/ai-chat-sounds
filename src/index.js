/*
 * ai-chat-sounds: a tiny Web Audio player for chat and AI interface sounds.
 *
 * Accessible defaults:
 *   - off until the user turns sound on; the choice, volume and family are remembered
 *   - loops (thinking, listening) stop by themselves after 3 seconds at most
 *   - with "reduce motion" set in the system: half volume, no loops, no ticks (configurable)
 *   - repeated triggers are rate-limited per cue, so streaming text never turns into a drum roll
 *   - cues the browser does not allow yet (autoplay policy) are skipped, never played late;
 *     the first click, tap or key press unlocks sound
 * Sound should never be the only signal. Pair every cue with a visible state and, for status
 * changes, a live region message (see `announce`).
 */
import { CUES, FAMILIES } from './cues.js';

export { CUES, FAMILIES };

const CUE_MAP = Object.fromEntries(CUES.map((c) => [c.name, c]));
const MAX_LOOP_MS = 3000;
// How long play() waits for a suspended AudioContext to resume. Inside a user gesture the
// browser resumes it within a few milliseconds; without one it stays suspended.
const RESUME_WAIT_MS = 100;
// Events that count as a user gesture for the autoplay policy of current browsers.
const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'keydown'];

const DEFAULTS = {
  family: 'soft',
  volume: 0.7,
  enabled: false,
  persist: true,
  storageKey: 'ai-chat-sounds',
  reducedMotion: 'quiet', // 'quiet' | 'mute' | 'ignore'
  maxLoopMs: MAX_LOOP_MS,
};

const clamp = (v) => Math.min(1, Math.max(0, Number(v) || 0));

function readStored(key) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (!raw) return {};
    const data = JSON.parse(raw);
    const out = {};
    if (typeof data.enabled === 'boolean') out.enabled = data.enabled;
    if (typeof data.volume === 'number') out.volume = clamp(data.volume);
    if (FAMILIES.includes(data.family)) out.family = data.family;
    return out;
  } catch {
    return {};
  }
}

function writeStored(key, state) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify({ enabled: state.enabled, volume: state.volume, family: state.family }));
  } catch {
    // storage can be full or blocked; sound settings then last for this page only
  }
}

/**
 * Create a player.
 * @param {import('./index').ChatSoundsOptions} options
 * @returns {import('./index').ChatSounds}
 */
export function createChatSounds(options = {}) {
  // An option passed as undefined (for example forwarded from an empty config) keeps its default.
  const opts = { ...DEFAULTS };
  for (const [key, value] of Object.entries(options ?? {})) if (value !== undefined) opts[key] = value;
  if (!opts.baseUrl) {
    throw new Error('ai-chat-sounds: pass `baseUrl`, the URL of the folder that holds the sound files. Copy them with `npx ai-chat-sounds copy public/sounds`.');
  }
  if (!FAMILIES.includes(opts.family)) throw new Error(`ai-chat-sounds: unknown family "${opts.family}". Use one of: ${FAMILIES.join(', ')}.`);
  const base = String(opts.baseUrl).replace(/\/?$/, '/');
  const maxLoopMs = Number.isFinite(Number(opts.maxLoopMs)) ? Math.min(MAX_LOOP_MS, Math.max(0, Number(opts.maxLoopMs))) : MAX_LOOP_MS;

  const media = typeof globalThis.matchMedia === 'function' ? globalThis.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => opts.reducedMotion !== 'ignore' && Boolean(media?.matches);

  // What a server renders: it knows the options, but not the saved choice or the system settings.
  const serverState = Object.freeze({
    enabled: Boolean(opts.enabled),
    volume: clamp(opts.volume),
    family: opts.family,
    reducedMotion: false,
  });

  let state = Object.freeze({
    ...serverState,
    ...(opts.persist ? readStored(opts.storageKey) : {}),
    reducedMotion: reduced(),
  });

  const listeners = new Set();
  const buffers = new Map();
  const lastPlayed = new Map();
  const loops = new Map();
  // Counts stop() per loop and stopAll() overall, so a loop that is still loading when it is
  // stopped does not start afterwards.
  const stops = new Map();
  let stopAllCount = 0;
  let ctx = null;
  let master = null;

  function effectiveVolume() {
    return state.volume * (state.reducedMotion && opts.reducedMotion === 'quiet' ? 0.5 : 1);
  }

  function update(patch) {
    state = Object.freeze({ ...state, ...patch });
    if (opts.persist) writeStored(opts.storageKey, state);
    if (master) master.gain.value = effectiveVolume();
    for (const fn of listeners) fn(state);
  }

  function onMediaChange() {
    update({ reducedMotion: reduced() });
    if (state.reducedMotion) stopAll();
  }
  media?.addEventListener?.('change', onMediaChange);

  function context() {
    if (!ctx) {
      const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContextClass) return null;
      ctx = new AudioContextClass();
      master = ctx.createGain();
      master.gain.value = effectiveVolume();
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /*
   * Browsers keep an AudioContext suspended until the page has had a user gesture.
   * A sound started on a suspended context does not fail: it waits and plays at the first
   * click, together with every other cue that came before, long after its moment.
   * So play() only starts a sound on a running context and skips it otherwise.
   */
  async function running(c) {
    if (c.state === 'running') return true;
    let timer;
    try {
      await Promise.race([c.resume(), new Promise((resolve) => (timer = setTimeout(resolve, RESUME_WAIT_MS)))]);
    } catch {
      // resume() rejects on a closed context; the state check below covers that
    } finally {
      clearTimeout(timer);
    }
    return c.state === 'running';
  }

  // The first gesture on the page resumes the context, so later cues play even when
  // the gesture itself had no sound (and Safari, which only resumes inside a gesture, joins in).
  const doc = globalThis.document;
  let unlockAttached = false;

  function unlock() {
    if (!state.enabled) return;
    const c = context();
    if (!c || c.state === 'running') return detachUnlock();
    c.resume().then(
      () => {
        if (c.state === 'running') detachUnlock();
      },
      () => {},
    );
  }

  function attachUnlock() {
    if (unlockAttached || !doc?.addEventListener) return;
    if (ctx?.state === 'running') return;
    for (const type of UNLOCK_EVENTS) doc.addEventListener(type, unlock, { capture: true, passive: true });
    unlockAttached = true;
  }

  function detachUnlock() {
    if (!unlockAttached) return;
    for (const type of UNLOCK_EVENTS) doc.removeEventListener(type, unlock, { capture: true });
    unlockAttached = false;
  }

  function decode(c, data) {
    return new Promise((resolve, reject) => {
      const result = c.decodeAudioData(data, resolve, reject);
      if (result && typeof result.then === 'function') result.then(resolve, reject);
    });
  }

  function load(name, family) {
    const key = `${family}/${name}`;
    if (!buffers.has(key)) {
      const c = context();
      const promise = fetch(`${base}${family}/${name}.wav`)
        .then((res) => {
          if (!res.ok) throw new Error(`ai-chat-sounds: could not load ${key} (${res.status})`);
          return res.arrayBuffer();
        })
        .then((data) => decode(c, data));
      promise.catch(() => buffers.delete(key));
      buffers.set(key, promise);
    }
    return buffers.get(key);
  }

  function cue(name) {
    const c = CUE_MAP[name];
    if (!c) throw new Error(`ai-chat-sounds: unknown cue "${name}". See CUES for the list.`);
    return c;
  }

  /**
   * Play a cue. Resolves to true if it played, false if it was skipped: sound is off,
   * the cue came too soon after the last one, the file did not load, or the browser does not
   * allow audio yet because the page has not had a click, tap or key press (autoplay policy).
   * `force: true` plays even while sound is off: use it only for an explicit user action,
   * such as a "preview" button in your sound settings. `family` plays one cue from another
   * family without changing the user's setting (also meant for previews).
   */
  async function play(name, { force = false, family } = {}) {
    const meta = cue(name);
    if (family !== undefined && !FAMILIES.includes(family)) throw new Error(`ai-chat-sounds: unknown family "${family}".`);
    if (!force) {
      if (!state.enabled) return false;
      if (state.reducedMotion && (opts.reducedMotion === 'mute' || meta.loop || meta.role === 'tick')) return false;
      const now = globalThis.performance?.now?.() ?? Date.now();
      if (now - (lastPlayed.get(name) ?? -Infinity) < meta.minInterval) return false;
      lastPlayed.set(name, now);
    }
    const stopsBefore = stops.get(name) ?? 0;
    const stopAllBefore = stopAllCount;
    const c = context();
    if (!c) return false;
    let audio;
    try {
      audio = await load(name, family ?? state.family);
    } catch (err) {
      console.warn(err);
      return false;
    }
    if (!(await running(c))) return false; // blocked by the autoplay policy: skip, don't queue
    if (!force && !state.enabled) return false; // turned off while loading
    if (meta.loop && ((stops.get(name) ?? 0) !== stopsBefore || stopAllCount !== stopAllBefore)) return false; // stopped while loading
    if (meta.loop) fadeOut(name);
    const source = c.createBufferSource();
    source.buffer = audio;
    if (meta.vary) source.playbackRate.value = 1 + (Math.random() * 2 - 1) * meta.vary;
    const gain = c.createGain();
    source.connect(gain);
    gain.connect(master);
    if (meta.loop) {
      source.loop = true;
      const timer = setTimeout(() => fadeOut(name), maxLoopMs);
      loops.set(name, { source, gain, timer });
      source.onended = () => {
        if (loops.get(name)?.source === source) loops.delete(name);
      };
    }
    source.start();
    return true;
  }

  /** Stop a loop with a short fade, also one that is still loading. */
  function stop(name) {
    stops.set(name, (stops.get(name) ?? 0) + 1);
    fadeOut(name);
  }

  function fadeOut(name) {
    const running = loops.get(name);
    if (!running) return;
    loops.delete(name);
    clearTimeout(running.timer);
    const t = ctx.currentTime;
    try {
      running.gain.gain.setValueAtTime(running.gain.gain.value, t);
      running.gain.gain.linearRampToValueAtTime(0, t + 0.08);
      running.source.stop(t + 0.1);
    } catch {
      // already stopped
    }
  }

  function stopAll() {
    stopAllCount += 1;
    for (const name of [...loops.keys()]) fadeOut(name);
  }

  // A returning visitor who turned sound on: the context can only start after a gesture.
  if (state.enabled) attachUnlock();

  return {
    play,
    stop,
    stopAll,
    setEnabled(on) {
      if (!on) {
        stopAll();
        detachUnlock();
      } else {
        context();
        attachUnlock();
      }
      update({ enabled: Boolean(on) });
    },
    setVolume(volume) {
      update({ volume: clamp(volume) });
    },
    setFamily(family) {
      if (!FAMILIES.includes(family)) throw new Error(`ai-chat-sounds: unknown family "${family}".`);
      stopAll();
      update({ family });
    },
    preload(names = CUES.map((c) => c.name)) {
      return Promise.all(names.map((n) => load(cue(n).name, state.family)));
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getState() {
      return state;
    },
    getServerState() {
      return serverState;
    },
    destroy() {
      stopAll();
      detachUnlock();
      media?.removeEventListener?.('change', onMediaChange);
      listeners.clear();
      buffers.clear();
      ctx?.close?.();
      ctx = null;
      master = null;
    },
  };
}

let region = null;

/**
 * Put a short status message into a visually hidden live region, so screen reader users
 * get the same information the sound gives. Repeated messages are announced again.
 * @param {string} message
 * @param {{ politeness?: 'polite' | 'assertive' }} [options]
 */
export function announce(message, { politeness = 'polite' } = {}) {
  const doc = globalThis.document;
  if (!doc) return;
  if (!region || !region.isConnected) {
    region = doc.createElement('div');
    region.setAttribute('data-ai-chat-sounds', 'announcer');
    region.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0';
    doc.body.appendChild(region);
  }
  region.setAttribute('aria-live', politeness);
  region.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status');
  region.textContent = '';
  setTimeout(() => {
    region.textContent = message;
  }, 60);
}
