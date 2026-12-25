<a href="https://canni22.github.io/ai-chat-sounds/"><img src=".github/social-preview.png" alt="AI Chat Sounds: sound cues for AI chat interfaces, by Canni at Code Labor"></a>

# AI Chat Sounds

Sound cues for AI chat interfaces: send, thinking, streaming, done, tool calls, approvals, errors and voice.
26 short, quiet sounds from one sound family, in two flavors. Off until your users turn them on.

**[Listen to every sound and try the demo chat →](https://canni22.github.io/ai-chat-sounds/)**

Code: MIT · Sounds: CC BY 4.0, credit required · Web and React · No dependencies

https://github.com/user-attachments/assets/2ae0efee-2c66-4f22-b861-5f2d487fcd6d

## Why

Chat interfaces for AI assistants have moments that classic UI sound sets don't cover:
waiting for an answer, a reply streaming in, a tool running, an agent asking for approval, a voice turn ending.
This kit gives each of those moments its own short sound. All sounds share one key and one room, so they work together.

Two families with the same recipes:

- **Soft**: marimba, felt and kalimba, warm and rounded
- **Bright**: glass, celesta and bell, clear and airy

## Install

```sh
npm install ai-chat-sounds
npx ai-chat-sounds copy public/sounds
```

The first line installs the package from npm. The second line copies the sound files into your public folder. Then:

```js
import { createChatSounds } from 'ai-chat-sounds'

const sounds = createChatSounds({ baseUrl: '/sounds' }) // off until the user opts in

// soundSwitch is a <button role="switch">
const show = () => soundSwitch.setAttribute('aria-checked', sounds.getState().enabled)
sounds.subscribe(show)
show() // the choice from the last visit
soundSwitch.onclick = () => sounds.setEnabled(!sounds.getState().enabled)

sounds.play('message-send')
sounds.play('thinking')        // loops, stops by itself after 3 seconds
sounds.stop('thinking')
sounds.play('answer-complete')
```

### React

```jsx
import { useChatSounds } from 'ai-chat-sounds/react'

function SoundSwitch() {
  const { enabled, setEnabled } = useChatSounds(sounds)
  return (
    <button role="switch" aria-checked={enabled} onClick={() => setEnabled(!enabled)}>
      Sound
    </button>
  )
}
```

This also works with server rendering, for example in Next.js.

### With Claude

The plugin for Claude Code builds the sounds into your app for you:

```
/plugin install ai-chat-sounds --marketplace Canni22/ai-chat-sounds
```

Then open your project and type `/ai-chat-sounds:add`. Claude picks a few fitting moments, adds the sounds, the switch and
the credit line, and keeps the [accessibility rules](#accessibility) below. You can also just ask: "Which sound fits an
approval?"

For a new version, type `/plugin`, open Marketplaces, choose `ai-chat-sounds` and then Update marketplace.

To hear when Claude Code itself is done or needs you, take [Calm Agent Sounds](https://github.com/Canni22/calm-agent-sounds).

### Just the files

Every sound is a small WAV file (44.1 kHz, mono, 16-bit) in [`sounds/soft`](sounds/soft) and [`sounds/bright`](sounds/bright).
Use them in any app, game or prototype.

## Sounds

**Conversation**

| Cue | When to play it | Length (soft / bright) |
|---|---|---|
| `message-send` | The user sends a message | 0.49 s / 0.73 s |
| `message-receive` | A message arrives (from a person or the assistant) | 0.53 s / 0.88 s |
| `answer-start` | The assistant starts to write its reply | 0.60 s / 0.71 s |
| `stream-tick` | Text streams in (rate-limited, very quiet) | 0.14 s / 0.21 s |
| `answer-complete` | The full reply has arrived | 0.97 s / 1.39 s |
| `thinking` | The assistant is working (loops, stops by itself after 3 seconds) | 1.60 s / 1.60 s |
| `copy` | Text is copied to the clipboard | 0.34 s / 0.43 s |

**Tools and agents**

| Cue | When to play it | Length (soft / bright) |
|---|---|---|
| `tool-start` | An agent starts a tool, search or action | 0.34 s / 0.44 s |
| `tool-done` | The tool has finished | 0.47 s / 0.79 s |
| `approval-needed` | The agent waits for the user to confirm an action | 1.20 s / 1.50 s |
| `attachment-added` | A file or image is attached | 0.42 s / 0.53 s |

**Voice**

| Cue | When to play it | Length (soft / bright) |
|---|---|---|
| `mic-on` | The microphone starts listening | 0.50 s / 0.68 s |
| `mic-off` | The microphone stops | 0.46 s / 0.59 s |
| `listening` | Voice input is active (loops, stops by itself after 3 seconds) | 2.00 s / 2.00 s |
| `voice-turn-end` | The user has finished speaking | 0.47 s / 0.75 s |

**States**

| Cue | When to play it | Length (soft / bright) |
|---|---|---|
| `error` | Something went wrong | 0.60 s / 0.56 s |
| `retry` | The user tries again | 0.45 s / 0.64 s |
| `limit-reached` | A rate, token or usage limit was reached | 0.67 s / 0.62 s |
| `offline` | The connection was lost | 0.58 s / 0.70 s |
| `back-online` | The connection is back | 0.68 s / 1.03 s |

**Basics**

| Cue | When to play it | Length (soft / bright) |
|---|---|---|
| `tap` | A button is pressed | 0.18 s / 0.25 s |
| `toggle-on` | A switch turns on | 0.22 s / 0.31 s |
| `toggle-off` | A switch turns off | 0.26 s / 0.31 s |
| `panel-open` | A panel, menu or sheet opens | 0.44 s / 0.54 s |
| `panel-close` | A panel, menu or sheet closes | 0.38 s / 0.45 s |
| `notification` | Something needs the user’s attention | 1.06 s / 1.54 s |

## API

| Call | What it does |
|---|---|
| `createChatSounds({ baseUrl, family, volume, enabled, persist, storageKey, reducedMotion, maxLoopMs })` | Creates the player. Only `baseUrl` is required |
| `play(cue, { force, family })` | Plays a cue. Resolves to `true` if it played and `false` if it was skipped (sound off, rate limit, file not loaded, audio not allowed yet). `force` and `family` are for explicit previews only |
| `stop(cue)` / `stopAll()` | Stops loops with a short fade, also ones that are still loading |
| `setEnabled(on)` / `setVolume(0..1)` / `setFamily('soft' \| 'bright')` | Changes the settings; they are saved in `localStorage` |
| `subscribe(fn)` / `getState()` | For UI bindings: `{ enabled, volume, family, reducedMotion }` |
| `getServerState()` | The same without the saved choice, for bindings with server rendering. `useChatSounds` uses it |
| `preload(cues?)` | Loads sounds ahead of time |
| `announce(message, { politeness })` | Puts a status message into a hidden live region for screen readers |

## Accessibility

- **Off by default.** Users turn sound on. Their choice, volume and family are remembered.
- **Never the only signal.** Pair every sound with a visible state, and status changes with a live region message
  (`announce` helps). See WCAG 4.1.3 Status Messages and 1.3.3 Sensory Characteristics.
- **Loops stop by themselves** after 3 seconds at most, and at once when sound is turned off (WCAG 1.4.2 Audio Control).
- **Reduced motion is respected.** When the system asks for it: half volume, no loops, no ticks.
  Set `reducedMotion: 'mute'` to go silent instead, or `'ignore'` to opt out.
- **No late sounds.** Browsers block audio until the user clicks, taps or presses a key on the page.
  Cues that come before that are skipped instead of piling up and playing all at once later,
  and the first click, tap or key press anywhere on the page turns sound on for the cues that follow.
- **Quiet by design.** Each role has a fixed peak level (tick −27 dBFS up to attention −10 dBFS),
  and repeated cues are rate-limited, so streaming text never turns into a drum roll.

## How the sounds are made

Every sound is synthesized in code: no samples, no recordings, no AI audio models.
The recipes live in [`synth/cues.mjs`](synth/cues.mjs), the small synthesizer in [`synth/engine.mjs`](synth/engine.mjs).
Rendering is deterministic, so the same recipe always gives the same file.

```sh
npm run render   # writes sounds/ and src/cues.js
npm test         # player tests, file checks, and a check that the files match the recipes
npm run dev      # demo at http://localhost:4321
```

Sound design: [Canni](https://github.com/Canni22).

## License

- **Code** (everything except `sounds/`): [MIT](LICENSE)
- **Sounds** (`sounds/`): © 2026 Caner Turan (Canni), licensed under [CC BY 4.0](sounds/LICENSE).
  The copyright stays with Canni. You may use the sounds for any purpose, including commercial use,
  only if you credit Canni and Lumino. Use this line, for example on your about or credits page:

  > "AI Chat Sounds" by Canni (Code Labor, sound designer of Lumino), https://github.com/Canni22/ai-chat-sounds, CC BY 4.0

---

<sub>Made by [Canni](https://github.com/Canni22), design engineer at
[Code Labor](https://code-labor.com/?utm_source=github&utm_medium=repo&utm_campaign=ai-chat-sounds):
AI solutions, apps & software, built secure, ready to use.
Need an AI assistant, an app or an accessible website? [Talk to us](https://code-labor.com/?utm_source=github&utm_medium=repo&utm_campaign=ai-chat-sounds#kontakt).</sub>
