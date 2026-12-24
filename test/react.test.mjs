// The React binding. The first test needs react and react-dom and is skipped without them:
// npm install --no-save react react-dom
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const react = await Promise.all([import('react'), import('react-dom/server')]).catch(() => null);

test('the first render matches the server, even if sound was on at the last visit', { skip: !react && 'React is not installed' }, async () => {
  const [{ createElement }, { renderToString }] = react;
  const { createChatSounds } = await import('../src/index.js');
  const { useChatSounds } = await import('../src/react.js');
  globalThis.localStorage = { getItem: () => '{"enabled":true,"volume":0.2,"family":"bright"}', setItem() {} };
  const sounds = createChatSounds({ baseUrl: '/sounds' });
  assert.equal(sounds.getState().enabled, true);

  const Switch = () => {
    const { enabled, volume, family } = useChatSounds(sounds);
    return createElement('button', { role: 'switch', 'aria-checked': enabled }, `${volume} ${family}`);
  };
  assert.equal(renderToString(createElement(Switch)), '<button role="switch" aria-checked="false">0.7 soft</button>');
});

test('the type files name their imports in full, which TypeScript needs with "nodenext"', () => {
  for (const file of ['index.d.ts', 'react.d.ts']) {
    const text = readFileSync(fileURLToPath(new URL(`../src/${file}`, import.meta.url)), 'utf8');
    for (const [, from] of text.matchAll(/from '(\.[^']*)'/g)) assert.match(from, /\.js$/, file);
  }
});
