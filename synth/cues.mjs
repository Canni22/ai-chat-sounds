/*
 * AI Chat Sounds: the recipes.
 *
 * One key (D major pentatonic: D E F# A B), two families that share every recipe:
 *   - soft:   marimba, felt and kalimba, darker, a small warm room
 *   - bright: glass, celesta and bell, clearer, a slightly larger room
 *
 * Every cue has a role. The role sets its peak level, so a tick never gets as loud as a notification:
 *   tick -27 dBFS · tap -22 · ui -17 · event -13 · attention -10 · ambient (loops) -22
 *
 * To change a sound, edit its recipe and run `npm run render`.
 */
import { buffer, hz, strike, tone, noise, fitToLoop } from './engine.mjs';

export const FAMILIES = {
  soft: {
    label: 'Soft',
    lead: 'marimba',
    pad: 'felt',
    chime: 'kalimba',
    dull: 'felt',
    bright: 0.7,
    space: { mix: 0.1, room: 0.5, damp: 0.5 },
  },
  bright: {
    label: 'Bright',
    lead: 'glass',
    pad: 'celesta',
    chime: 'bell',
    dull: 'marimba',
    bright: 1,
    space: { mix: 0.14, room: 0.62, damp: 0.3 },
  },
};

export const ROLES = {
  tick: { peakDb: -27, minInterval: 120, vary: 0.03, trimDb: -46 },
  tap: { peakDb: -22, minInterval: 40, vary: 0.02, trimDb: -50 },
  ui: { peakDb: -17, minInterval: 60 },
  event: { peakDb: -13, minInterval: 150 },
  attention: { peakDb: -10, minInterval: 400 },
  ambient: { peakDb: -22, minInterval: 300 },
};

const N = hz;

/** Shorthand: a buffer with room for the sound plus its tail. */
function shot(seconds, draw) {
  return (f) => {
    const out = buffer(seconds + 0.6);
    draw(out, f);
    return out;
  };
}

export const CUES = [
  // Conversation
  {
    name: 'message-send',
    group: 'Conversation',
    role: 'ui',
    when: 'The user sends a message',
    render: shot(0.4, (o, f) => {
      strike(o, { at: 0, freq: N('A5'), instrument: f.lead, gain: 0.6, length: 0.3, bright: f.bright });
      strike(o, { at: 0.055, freq: N('D6'), instrument: f.lead, gain: 0.85, length: 0.4, bright: f.bright, seed: 2 });
      noise(o, { at: 0, dur: 0.09, gain: 0.05, attack: 0.03, release: 0.05, sweep: { from: 1500, to: 4500 }, q: 1.2, seed: 3 });
    }),
  },
  {
    name: 'message-receive',
    group: 'Conversation',
    role: 'ui',
    when: 'A message arrives (from a person or the assistant)',
    render: shot(0.45, (o, f) => {
      strike(o, { at: 0, freq: N('D6'), instrument: f.lead, gain: 0.7, length: 0.35, bright: f.bright });
      strike(o, { at: 0.07, freq: N('A5'), instrument: f.lead, gain: 0.8, length: 0.5, bright: f.bright, seed: 2 });
    }),
  },
  {
    name: 'answer-start',
    group: 'Conversation',
    role: 'ui',
    when: 'The assistant starts to write its reply',
    render: shot(0.45, (o, f) => {
      noise(o, { at: 0, dur: 0.16, gain: 0.08, attack: 0.1, release: 0.06, lowpass: 1800, seed: 4 });
      strike(o, { at: 0.1, freq: N('F#5'), instrument: f.pad, gain: 0.8, length: 0.45, bright: f.bright });
    }),
  },
  {
    name: 'stream-tick',
    group: 'Conversation',
    role: 'tick',
    vary: 0.04,
    minInterval: 120,
    when: 'Text streams in (rate-limited, very quiet)',
    render: shot(0.06, (o, f) => {
      strike(o, { at: 0, freq: N('B6'), instrument: 'wood', gain: 1, length: 0.25, bright: f.bright, seed: 5 });
    }),
  },
  {
    name: 'answer-complete',
    group: 'Conversation',
    role: 'event',
    when: 'The full reply has arrived',
    render: shot(0.9, (o, f) => {
      strike(o, { at: 0, freq: N('D6'), instrument: f.chime, gain: 0.55, length: 0.35, bright: f.bright });
      strike(o, { at: 0.06, freq: N('F#6'), instrument: f.chime, gain: 0.55, length: 0.35, bright: f.bright, seed: 2 });
      strike(o, { at: 0.12, freq: N('A6'), instrument: f.chime, gain: 0.7, length: 0.7, bright: f.bright, seed: 3 });
      strike(o, { at: 0.12, freq: N('D5'), instrument: f.pad, gain: 0.3, length: 0.6, bright: f.bright, seed: 4 });
    }),
  },
  {
    name: 'thinking',
    group: 'Conversation',
    role: 'ambient',
    loop: 1.6,
    when: 'The assistant is working (loops, stops by itself after 3 seconds)',
    render: (f) => ({
      loop: 1.6,
      draw: (o, t) => {
        strike(o, { at: t + 0.02, freq: N('A5'), instrument: f.pad, gain: 0.6, length: 0.5, bright: f.bright });
        strike(o, { at: t + 0.82, freq: N('F#5'), instrument: f.pad, gain: 0.45, length: 0.5, bright: f.bright, seed: 2 });
      },
    }),
  },
  {
    name: 'copy',
    group: 'Conversation',
    role: 'ui',
    when: 'Text is copied to the clipboard',
    render: shot(0.2, (o, f) => {
      strike(o, { at: 0, freq: N('E6'), instrument: 'wood', gain: 0.8, length: 0.4, bright: f.bright });
      strike(o, { at: 0.03, freq: N('B6'), instrument: f.lead, gain: 0.35, length: 0.2, bright: f.bright, seed: 2 });
    }),
  },

  // Tools and agents
  {
    name: 'tool-start',
    group: 'Tools and agents',
    role: 'ui',
    when: 'An agent starts a tool, search or action',
    render: shot(0.3, (o, f) => {
      strike(o, { at: 0, freq: N('D6'), instrument: 'wood', gain: 0.7, length: 0.4, bright: f.bright });
      strike(o, { at: 0.045, freq: N('A6'), instrument: 'wood', gain: 0.55, length: 0.4, bright: f.bright, seed: 2 });
      noise(o, { at: 0.02, dur: 0.18, gain: 0.06, attack: 0.08, release: 0.06, sweep: { from: 900, to: 3200 }, q: 1.4, seed: 6 });
    }),
  },
  {
    name: 'tool-done',
    group: 'Tools and agents',
    role: 'ui',
    when: 'The tool has finished',
    render: shot(0.4, (o, f) => {
      strike(o, { at: 0, freq: N('A5'), instrument: f.lead, gain: 0.6, length: 0.3, bright: f.bright });
      strike(o, { at: 0.06, freq: N('E6'), instrument: f.lead, gain: 0.75, length: 0.45, bright: f.bright, seed: 2 });
    }),
  },
  {
    name: 'approval-needed',
    group: 'Tools and agents',
    role: 'attention',
    when: 'The agent waits for the user to confirm an action',
    render: shot(0.9, (o, f) => {
      strike(o, { at: 0, freq: N('D6'), instrument: f.chime, gain: 0.6, length: 0.35, bright: f.bright });
      strike(o, { at: 0.11, freq: N('F#6'), instrument: f.chime, gain: 0.6, length: 0.35, bright: f.bright, seed: 2 });
      strike(o, { at: 0.36, freq: N('D6'), instrument: f.chime, gain: 0.6, length: 0.35, bright: f.bright, seed: 3 });
      strike(o, { at: 0.47, freq: N('A6'), instrument: f.chime, gain: 0.7, length: 0.6, bright: f.bright, seed: 4 });
    }),
  },
  {
    name: 'attachment-added',
    group: 'Tools and agents',
    role: 'ui',
    when: 'A file or image is attached',
    render: shot(0.25, (o, f) => {
      tone(o, { at: 0, dur: 0.06, freq: 900, to: 320, attack: 0.002, release: 0.04, gain: 0.5 });
      strike(o, { at: 0.05, freq: N('F#6'), instrument: f.lead, gain: 0.35, length: 0.25, bright: f.bright });
    }),
  },

  // Voice
  {
    name: 'mic-on',
    group: 'Voice',
    role: 'ui',
    when: 'The microphone starts listening',
    render: shot(0.3, (o, f) => {
      tone(o, { at: 0, dur: 0.14, freq: N('A5'), to: N('D6'), wave: 'soft', attack: 0.012, release: 0.07, gain: 0.35 });
      strike(o, { at: 0.1, freq: N('D6'), instrument: f.lead, gain: 0.5, length: 0.3, bright: f.bright });
    }),
  },
  {
    name: 'mic-off',
    group: 'Voice',
    role: 'ui',
    when: 'The microphone stops',
    render: shot(0.3, (o, f) => {
      tone(o, { at: 0, dur: 0.14, freq: N('D6'), to: N('A5'), wave: 'soft', attack: 0.012, release: 0.07, gain: 0.35 });
      strike(o, { at: 0.1, freq: N('A5'), instrument: f.lead, gain: 0.5, length: 0.3, bright: f.bright });
    }),
  },
  {
    name: 'listening',
    group: 'Voice',
    role: 'ambient',
    loop: 2,
    when: 'Voice input is active (loops, stops by itself after 3 seconds)',
    render: (f) => ({
      loop: 2,
      draw: (o, t) => {
        // a slow breath: filtered noise and a low tone swell and fall once per cycle
        noise(o, { at: t, dur: 2, gain: 0.5, attack: 0.9, release: 0.9, lowpass: f.bright < 1 ? 700 : 1100, seed: 9, period: 2 });
        tone(o, { at: t, dur: 2, freq: fitToLoop(N('D4'), 2), wave: 'soft', attack: 0.9, release: 0.9, gain: 0.25 });
      },
    }),
  },
  {
    name: 'voice-turn-end',
    group: 'Voice',
    role: 'ui',
    when: 'The user has finished speaking',
    render: shot(0.4, (o, f) => {
      strike(o, { at: 0, freq: N('F#6'), instrument: f.lead, gain: 0.5, length: 0.25, bright: f.bright });
      strike(o, { at: 0.05, freq: N('D6'), instrument: f.lead, gain: 0.55, length: 0.25, bright: f.bright, seed: 2 });
      strike(o, { at: 0.1, freq: N('A5'), instrument: f.lead, gain: 0.65, length: 0.4, bright: f.bright, seed: 3 });
    }),
  },

  // States
  {
    name: 'error',
    group: 'States',
    role: 'event',
    when: 'Something went wrong',
    render: shot(0.5, (o, f) => {
      strike(o, { at: 0, freq: N('E5'), instrument: f.dull, gain: 0.7, length: 0.35, bright: f.bright * 0.8 });
      strike(o, { at: 0.09, freq: N('C5'), instrument: f.dull, gain: 0.8, length: 0.5, bright: f.bright * 0.8, seed: 2 });
      tone(o, { at: 0, dur: 0.09, freq: 190, to: 120, attack: 0.003, release: 0.06, gain: 0.25 });
    }),
  },
  {
    name: 'retry',
    group: 'States',
    role: 'ui',
    when: 'The user tries again',
    render: shot(0.35, (o, f) => {
      strike(o, { at: 0, freq: N('D5'), instrument: f.lead, gain: 0.55, length: 0.22, bright: f.bright });
      strike(o, { at: 0.035, freq: N('F#5'), instrument: f.lead, gain: 0.6, length: 0.22, bright: f.bright, seed: 2 });
      strike(o, { at: 0.07, freq: N('A5'), instrument: f.lead, gain: 0.7, length: 0.35, bright: f.bright, seed: 3 });
    }),
  },
  {
    name: 'limit-reached',
    group: 'States',
    role: 'event',
    when: 'A rate, token or usage limit was reached',
    render: shot(0.6, (o, f) => {
      strike(o, { at: 0, freq: N('A4'), instrument: f.dull, gain: 0.7, length: 0.4, bright: f.bright * 0.7 });
      strike(o, { at: 0.16, freq: N('A4'), instrument: f.dull, gain: 0.6, length: 0.5, bright: f.bright * 0.7, seed: 2 });
    }),
  },
  {
    name: 'offline',
    group: 'States',
    role: 'event',
    when: 'The connection was lost',
    render: shot(0.5, (o) => {
      tone(o, { at: 0, dur: 0.32, freq: N('A5'), to: N('D5'), wave: 'soft', attack: 0.01, release: 0.2, gain: 0.45 });
      noise(o, { at: 0, dur: 0.3, gain: 0.05, attack: 0.02, release: 0.2, sweep: { from: 2500, to: 500 }, q: 1, seed: 7 });
    }),
  },
  {
    name: 'back-online',
    group: 'States',
    role: 'event',
    when: 'The connection is back',
    render: shot(0.55, (o, f) => {
      tone(o, { at: 0, dur: 0.24, freq: N('D5'), to: N('A5'), wave: 'soft', attack: 0.02, release: 0.08, gain: 0.4 });
      strike(o, { at: 0.22, freq: N('D6'), instrument: f.lead, gain: 0.6, length: 0.5, bright: f.bright });
    }),
  },

  // Basics
  {
    name: 'tap',
    group: 'Basics',
    role: 'tap',
    when: 'A button is pressed',
    render: shot(0.06, (o, f) => {
      strike(o, { at: 0, freq: N('A6'), instrument: 'wood', gain: 0.9, length: 0.25, bright: f.bright });
    }),
  },
  {
    name: 'toggle-on',
    group: 'Basics',
    role: 'tap',
    when: 'A switch turns on',
    render: shot(0.1, (o, f) => {
      strike(o, { at: 0, freq: N('D6'), instrument: 'wood', gain: 0.7, length: 0.3, bright: f.bright });
      strike(o, { at: 0.035, freq: N('A6'), instrument: 'wood', gain: 0.8, length: 0.3, bright: f.bright, seed: 2 });
    }),
  },
  {
    name: 'toggle-off',
    group: 'Basics',
    role: 'tap',
    when: 'A switch turns off',
    render: shot(0.1, (o, f) => {
      strike(o, { at: 0, freq: N('A6'), instrument: 'wood', gain: 0.7, length: 0.3, bright: f.bright });
      strike(o, { at: 0.035, freq: N('D6'), instrument: 'wood', gain: 0.8, length: 0.3, bright: f.bright, seed: 2 });
    }),
  },
  {
    name: 'panel-open',
    group: 'Basics',
    role: 'ui',
    when: 'A panel, menu or sheet opens',
    render: shot(0.3, (o, f) => {
      noise(o, { at: 0, dur: 0.16, gain: 0.12, attack: 0.06, release: 0.08, sweep: { from: 600, to: 2400 }, q: 1.5, seed: 8 });
      strike(o, { at: 0.1, freq: N('F#6'), instrument: f.lead, gain: 0.3, length: 0.25, bright: f.bright });
    }),
  },
  {
    name: 'panel-close',
    group: 'Basics',
    role: 'ui',
    when: 'A panel, menu or sheet closes',
    render: shot(0.25, (o, f) => {
      strike(o, { at: 0, freq: N('A5'), instrument: f.lead, gain: 0.25, length: 0.2, bright: f.bright });
      noise(o, { at: 0.01, dur: 0.14, gain: 0.12, attack: 0.03, release: 0.08, sweep: { from: 2400, to: 600 }, q: 1.5, seed: 8 });
    }),
  },
  {
    name: 'notification',
    group: 'Basics',
    role: 'attention',
    when: 'Something needs the user’s attention',
    render: shot(1.0, (o, f) => {
      strike(o, { at: 0, freq: N('A5'), instrument: f.chime, gain: 0.7, length: 0.6, bright: f.bright });
      strike(o, { at: 0.09, freq: N('E6'), instrument: f.chime, gain: 0.75, length: 0.8, bright: f.bright, seed: 2 });
    }),
  },
];
