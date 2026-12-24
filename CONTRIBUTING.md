# Contributing to AI Chat Sounds

Thanks for helping. Issues and pull requests are welcome.

## What helps most

- A moment in AI chat interfaces that has no sound yet (open a **Sound request**)
- Bugs in the player or the demo, especially accessibility problems
- Adapters for more frameworks (React Native / Expo is planned)

## Working on it

```sh
npm test         # all checks
npm run render   # re-render the sounds after changing a recipe
npm run dev      # local demo page
```

The sounds are rendered from the recipes in `synth/cues.mjs`. Change a recipe, run `npm run render`, and commit the recipe together with the changed WAV files. `npm test` checks that they match.

The plugin for Claude lives in `claude-plugin/`. Its skill repeats the list of sounds, and `npm test` checks that too. To try it, start `claude --plugin-dir claude-plugin` in a chat app. People only get a changed plugin once `version` in `claude-plugin/.claude-plugin/plugin.json` goes up.

- No runtime dependencies.
- Keep the accessible defaults: off until the user opts in, loops stop after 3 seconds at most, reduced motion is respected.

## Sounds and licenses

Code is released under MIT, sounds under CC BY 4.0. Only contribute sounds you made yourself, and say how they were made (synthesized, recorded, designed in a DAW).

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).
