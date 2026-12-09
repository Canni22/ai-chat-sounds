#!/usr/bin/env node
/*
 * npx ai-chat-sounds copy <folder>   copies the sound files (soft/, bright/, LICENSE) into your public folder
 * npx ai-chat-sounds list            lists every cue with its group and when to play it
 */
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CUES } from '../src/cues.js';

const here = dirname(fileURLToPath(import.meta.url));
const [command, target] = process.argv.slice(2);

if (command === 'copy') {
  if (!target) {
    console.error('Usage: npx ai-chat-sounds copy <folder>   e.g. npx ai-chat-sounds copy public/sounds');
    process.exit(1);
  }
  const dest = resolve(target);
  mkdirSync(dest, { recursive: true });
  cpSync(join(here, '..', 'sounds'), dest, { recursive: true });
  console.log(`Copied the sounds to ${dest}`);
  console.log(`Use it as baseUrl, e.g. createChatSounds({ baseUrl: '/${target.replace(/^public\/?/, '')}' })`);
  console.log('The sounds are © Caner Turan (Canni), licensed under CC BY 4.0. Credit is required: "AI Chat Sounds" by Canni (Code Labor, sound designer of Lumino). See LICENSE in that folder.');
  if (!existsSync(join(dest, 'soft'))) process.exit(1);
} else if (command === 'list') {
  for (const c of CUES) console.log(`${c.name.padEnd(18)} ${c.group.padEnd(17)} ${c.when}`);
} else {
  console.log('ai-chat-sounds\n\n  copy <folder>   copy the sound files into your project\n  list            list every cue');
}
