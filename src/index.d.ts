export type CueName =
  | 'message-send'
  | 'message-receive'
  | 'answer-start'
  | 'stream-tick'
  | 'answer-complete'
  | 'thinking'
  | 'copy'
  | 'tool-start'
  | 'tool-done'
  | 'approval-needed'
  | 'attachment-added'
  | 'mic-on'
  | 'mic-off'
  | 'listening'
  | 'voice-turn-end'
  | 'error'
  | 'retry'
  | 'limit-reached'
  | 'offline'
  | 'back-online'
  | 'tap'
  | 'toggle-on'
  | 'toggle-off'
  | 'panel-open'
  | 'panel-close'
  | 'notification';

export type Family = 'soft' | 'bright';

export interface Cue {
  name: CueName;
  group: string;
  role: 'tick' | 'tap' | 'ui' | 'event' | 'attention' | 'ambient';
  when: string;
  loop: boolean;
  minInterval: number;
  vary: number;
  seconds: Record<Family, number>;
}

export const CUES: Cue[];
export const FAMILIES: Family[];

export interface ChatSoundsOptions {
  /** URL of the folder that holds the sound files (the folder with `soft/` and `bright/`). */
  baseUrl: string;
  /** Default: 'soft'. */
  family?: Family;
  /** 0 to 1. Default: 0.7. */
  volume?: number;
  /** Default: false. Sound stays off until the user turns it on. */
  enabled?: boolean;
  /** Remember enabled, volume and family in localStorage. Default: true. */
  persist?: boolean;
  /** Default: 'ai-chat-sounds'. */
  storageKey?: string;
  /**
   * What to do when the system asks for reduced motion.
   * 'quiet' (default): half volume, no loops, no ticks. 'mute': no sound. 'ignore': play as usual.
   */
  reducedMotion?: 'quiet' | 'mute' | 'ignore';
  /** Loops stop after this many milliseconds. At most (and default) 3000. */
  maxLoopMs?: number;
}

export interface ChatSoundsState {
  readonly enabled: boolean;
  readonly volume: number;
  readonly family: Family;
  /** True while the system asks for reduced motion. */
  readonly reducedMotion: boolean;
}

export interface ChatSounds {
  /**
   * Resolves to true if the cue played, false if it was skipped: sound is off, the cue came too
   * soon after the last one, the file did not load, or the browser does not allow audio yet
   * because the page has not had a click, tap or key press. Skipped cues are never played later.
   * `force` plays while sound is off and `family` plays from another family without changing
   * the setting: both are meant for explicit previews only.
   */
  play(name: CueName, options?: { force?: boolean; family?: Family }): Promise<boolean>;
  /** Stop a loop with a short fade, also one that is still loading and has not started yet. */
  stop(name: CueName): void;
  stopAll(): void;
  setEnabled(enabled: boolean): void;
  setVolume(volume: number): void;
  setFamily(family: Family): void;
  preload(names?: CueName[]): Promise<AudioBuffer[]>;
  subscribe(listener: (state: ChatSoundsState) => void): () => void;
  getState(): ChatSoundsState;
  /**
   * The state without the saved choice, which only the browser knows. For server rendering:
   * the first render in the browser has to match the server's. `useChatSounds` does this for you.
   */
  getServerState(): ChatSoundsState;
  destroy(): void;
}

export function createChatSounds(options: ChatSoundsOptions): ChatSounds;

/** Announce a status message in a visually hidden live region. */
export function announce(message: string, options?: { politeness?: 'polite' | 'assertive' }): void;
