/*
 * React binding. Create the player once (outside your components), then read its state
 * and call it from any component:
 *
 *   const sounds = createChatSounds({ baseUrl: '/sounds' })
 *   function SoundToggle() {
 *     const { enabled, setEnabled } = useChatSounds(sounds)
 *     return <button role="switch" aria-checked={enabled} onClick={() => setEnabled(!enabled)}>Sound</button>
 *   }
 */
import { useSyncExternalStore } from 'react';

/**
 * @param {import('./index').ChatSounds} sounds
 */
export function useChatSounds(sounds) {
  const state = useSyncExternalStore(sounds.subscribe, sounds.getState, sounds.getState);
  return {
    ...state,
    play: sounds.play,
    stop: sounds.stop,
    stopAll: sounds.stopAll,
    setEnabled: sounds.setEnabled,
    setVolume: sounds.setVolume,
    setFamily: sounds.setFamily,
  };
}
