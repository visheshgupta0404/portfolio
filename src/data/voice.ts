import type { RoomId } from '../apt/layout';

/** One recording: the file in public/voice/, and its captions as [second it starts, words]. */
export interface Clip { file: string; lines: [number, string][] }
/**
 * Vishesh's own recordings, one per room. While this list is empty the feature is off: nothing is loaded and nothing changes.
 * How to add one: docs/VOICE.md.
 */
export const VOICE: Partial<Record<RoomId, Clip>> = {};
