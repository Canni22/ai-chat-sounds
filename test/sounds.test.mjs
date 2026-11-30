import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CUES, FAMILIES } from '../src/cues.js';

const root = fileURLToPath(new URL('..', import.meta.url));

test('every cue exists as a valid 44.1 kHz mono 16-bit WAV', () => {
  for (const family of FAMILIES) {
    for (const cue of CUES) {
      const file = `${root}sounds/${family}/${cue.name}.wav`;
      const b = readFileSync(file);
      assert.equal(b.toString('ascii', 0, 4), 'RIFF', file);
      assert.equal(b.toString('ascii', 8, 12), 'WAVE', file);
      assert.equal(b.readUInt16LE(20), 1, `${file}: PCM`);
      assert.equal(b.readUInt16LE(22), 1, `${file}: mono`);
      assert.equal(b.readUInt32LE(24), 44100, `${file}: sample rate`);
      assert.equal(b.readUInt16LE(34), 16, `${file}: bit depth`);
      assert.ok(statSync(file).size < 512 * 1024, `${file}: under 512 KB`);
    }
  }
});

test('no file clips', () => {
  for (const family of FAMILIES) {
    for (const cue of CUES) {
      const b = readFileSync(`${root}sounds/${family}/${cue.name}.wav`);
      let peak = 0;
      for (let i = 44; i < b.length; i += 2) peak = Math.max(peak, Math.abs(b.readInt16LE(i)));
      assert.ok(peak < 32767 * 0.5, `${family}/${cue.name}: peak below -6 dBFS`);
    }
  }
});

test('the files on disk match the recipes (deterministic render)', () => {
  execFileSync(process.execPath, [`${root}synth/render.mjs`, '--check'], { stdio: 'pipe' });
});
