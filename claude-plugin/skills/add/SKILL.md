---
name: add
description: "Adds quiet sounds to a chat or AI interface with the npm package ai-chat-sounds: 26 cues for sending, thinking, streaming, done, tool calls, approvals, errors and voice, off until people turn them on. Use when someone wants sounds, sound effects or audio feedback in their chatbot, AI assistant, agent or voice interface, or asks which sound fits which moment."
argument-hint: "[what you want, e.g. only done and errors]"
---

# Add sounds to a chat or AI interface

AI Chat Sounds is a small player for the web (npm package `ai-chat-sounds`, web and React, no dependencies) with 26 short sounds in two families: `soft` (marimba, felt and kalimba, the default) and `bright` (glass, celesta and bell).

This is about an interface the user is building. If they want to hear Claude Code itself, point them to https://github.com/Canni22/calm-agent-sounds instead. If they only ask which sound fits a moment, answer from the table and change nothing.

## 1. Look at the app

Find out before you change anything:

- where a message is sent, and where a reply starts, streams, ends, fails or is stopped by the user
- whether tools run, actions wait for approval, or people can speak
- which folder is served as static files, and whether the app runs under a base path
- where the settings are, and whether status changes already go to a live region
- where the app names its credits or licenses

## 2. Choose a few sounds

Start with `message-send`, `answer-complete` and `error`, and with `approval-needed` if the assistant asks for permission. Add more only when the user wants more. One moment gets one sound: never `message-receive` and `answer-complete` for the same reply.

| Cue | When to play it |
|---|---|
| `message-send` | The user sends a message |
| `message-receive` | A message arrives (from a person or the assistant) |
| `answer-start` | The assistant starts to write its reply |
| `stream-tick` | Text streams in (rate-limited, very quiet) |
| `answer-complete` | The full reply has arrived |
| `thinking` | The assistant is working (loops, stops by itself after 3 seconds) |
| `copy` | Text is copied to the clipboard |
| `tool-start` | An agent starts a tool, search or action |
| `tool-done` | The tool has finished |
| `approval-needed` | The agent waits for the user to confirm an action |
| `attachment-added` | A file or image is attached |
| `mic-on` | The microphone starts listening |
| `mic-off` | The microphone stops |
| `listening` | Voice input is active (loops, stops by itself after 3 seconds) |
| `voice-turn-end` | The user has finished speaking |
| `error` | Something went wrong |
| `retry` | The user tries again |
| `limit-reached` | A rate, token or usage limit was reached |
| `offline` | The connection was lost |
| `back-online` | The connection is back |
| `tap` | A button is pressed |
| `toggle-on` | A switch turns on |
| `toggle-off` | A switch turns off |
| `panel-open` | A panel, menu or sheet opens |
| `panel-close` | A panel, menu or sheet closes |
| `notification` | Something needs the user’s attention |

## 3. Build it in

Use the project's package manager, and copy the sounds into the folder for static files:

```sh
npm install ai-chat-sounds
npx ai-chat-sounds copy public/sounds
```

Create one player for the whole app, outside of components:

```js
import { announce, createChatSounds } from 'ai-chat-sounds'

export const sounds = createChatSounds({ baseUrl: '/sounds' }) // with the base path in front, if there is one
```

Then play the cues where the moments happen:

```js
sounds.play('message-send')    // returns a promise, don't wait for it
sounds.play('thinking')        // a loop, ends by itself after 3 seconds
sounds.stop('thinking')        // at the first text, at an error, and when the user stops the reply
sounds.play('answer-complete') // only for a full reply, not after an error or a stop
announce('Answer ready')       // for screen readers, unless the app already says it
```

Add a switch where people look for settings, or in the chat's header. It has to show the choice from the last visit:

```js
// soundSwitch is a <button role="switch">
const show = () => soundSwitch.setAttribute('aria-checked', sounds.getState().enabled)
sounds.subscribe(show)
show()
soundSwitch.onclick = () => {
  const on = !sounds.getState().enabled
  sounds.setEnabled(on)
  if (on) sounds.play('toggle-on') // lets them hear that it works
}
```

In React, `useChatSounds(sounds)` from `ai-chat-sounds/react` returns `enabled`, `volume`, `family` and their setters. All options and types are in `node_modules/ai-chat-sounds/src/index.d.ts`.

What goes wrong easily:

- **`useChat` from the AI SDK:** play `answer-complete` in `onFinish`, unless `isAbort`, `isDisconnect` or `isError` is set. `status` tells the rest: `submitted` is `thinking`, `streaming` is `answer-start`, `error` is `error`.
- **An older version:** if the app already has `ai-chat-sounds`, update it to 0.1.3 or later. Before that, React reported a hydration error with server rendering, for example in Next.js.
- **Content Security Policy:** the player loads its files with `fetch`, so `connect-src` has to allow them.

**Not a web app?** Use the WAV files. `npx ai-chat-sounds copy <folder>` works in any folder, and they are in `sounds/` on https://github.com/Canni22/ai-chat-sounds. Keep the `LICENSE` file next to them, and build the rules below yourself. Respect the silent switch: audio session category `ambient` on iOS, `USAGE_ASSISTANCE_SONIFICATION` on Android, `playsInSilentMode: false` with `expo-audio`.

## 4. Keep these rules

- **Off by default.** People turn sound on themselves, with a switch they can find. Never pass `enabled: true`.
- **Never the only signal.** Whatever has a sound can also be seen, and screen readers get it as text.
- **Nothing on top.** The player already saves the choice, limits repeated cues, ends loops after 3 seconds, follows "reduce motion" and waits for the first click, as browsers demand. Don't build that again.
- **Credit is required.** The sounds are under CC BY 4.0. Put this line where the app names its credits or licenses. If there is no such place, put it next to the sound switch:

  > "AI Chat Sounds" by Canni (Code Labor, sound designer of Lumino), https://github.com/Canni22/ai-chat-sounds, CC BY 4.0

## 5. Check, then report

Run the project's build, type check and tests. If you can open the app, check the requests: with sound off, nothing is loaded from the sound folder. With sound on, every moment loads its file, such as `/sounds/soft/message-send.wav`, with status 200.

Tell the user in their language which sound plays when, where the switch is and where the credit line is. You can't hear the sounds, so ask them to listen once.
