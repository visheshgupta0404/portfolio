/** One line of the title, exactly as the page shows it (CSS pixels; y is the line the letters stand on). */
export interface Word { text: string; x: number; y: number; font: string; gap: number; color: string; shadow: { color: string; x: number; y: number; blur: number } | null }
export interface Layout { w: number; h: number; density: number; words: Word[]; bar: { x: number; y: number; w: number; h: number } | null; textRight: number; textBottom: number }
export interface FilmSetup extends Layout { name: string; role: string; titles: string[]; photo: ImageBitmap; short: boolean }
export type ToFilm = { do: 'start'; gl: OffscreenCanvas; cv: OffscreenCanvas; setup: Omit<FilmSetup, 'photo'> } | { do: 'layout'; layout: Layout } | { do: 'skip' } | { do: 'end' };
export type FromFilm = { is: 'playing' | 'still' | 'failed' } | { is: 'typing'; ms: number };
