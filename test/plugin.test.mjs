// The plugin for Claude is a text with instructions. It has to match the player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as kit from '../src/index.js';

const read = (file) => readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), 'utf8');
const skill = read('claude-plugin/skills/add/SKILL.md');

test('the skill lists every cue with its moment', () => {
  const rows = [...skill.matchAll(/^\| `([\w-]+)` \| (.*) \|$/gm)].map(([, name, when]) => ({ name, when }));
  assert.deepEqual(rows, kit.CUES.map(({ name, when }) => ({ name, when })));
});

test('the skill only uses what the player has', () => {
  const [, imports] = /import \{ (.*) \} from 'ai-chat-sounds'/.exec(skill);
  for (const name of imports.split(', ')) assert.equal(typeof kit[name], 'function', name);

  const player = kit.createChatSounds({ baseUrl: '/sounds' });
  const calls = [...skill.matchAll(/\bsounds\.(\w+)\((?:'([\w-]+)')?/g)];
  assert.ok(calls.length > 5);
  for (const [, call, cue] of calls) {
    assert.equal(typeof player[call], 'function', call);
    if (cue) assert.ok(kit.CUES.some((c) => c.name === cue), cue);
  }
});

test('the credit line is the same everywhere', () => {
  const [credit] = /"AI Chat Sounds" by .*, CC BY 4\.0/.exec(read('README.md'));
  for (const file of ['claude-plugin/skills/add/SKILL.md', 'claude-plugin/README.md', 'demo/index.html']) {
    assert.ok(read(file).includes(credit), file);
  }
});
