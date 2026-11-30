import type { ChatSounds, ChatSoundsState } from './index';

export function useChatSounds(sounds: ChatSounds): ChatSoundsState &
  Pick<ChatSounds, 'play' | 'stop' | 'stopAll' | 'setEnabled' | 'setVolume' | 'setFamily'>;
