import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../bin/ai-chat-sounds.mjs', import.meta.url));

function copy(folder) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-chat-sounds-'));
  try {
    const out = execFileSync(process.execPath, [bin, 'copy', folder], { cwd, encoding: 'utf8' });
    return { hint: out.match(/baseUrl: '([^']*)'/)?.[1], copied: existsSync(join(cwd, folder, 'soft', 'tap.wav')) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test('copy puts the sounds in the folder and names the URL they are served at', () => {
  assert.deepEqual(copy('public/sounds'), { hint: '/sounds', copied: true });
  assert.equal(copy('./public/sounds').hint, '/sounds');
  assert.equal(copy('static/audio').hint, '/audio');
  assert.equal(copy('assets/sounds').hint, '/assets/sounds');
});

test('the URL hint understands Windows folders', { skip: process.platform !== 'win32' && 'backslashes are folder separators on Windows only' }, () => {
  assert.equal(copy('public\\sounds').hint, '/sounds');
});
