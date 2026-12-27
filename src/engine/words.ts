import type { Rng } from './roles';
import type { Difficulty, Mode, Pair, Word } from './types';

export type Entry = Word | Pair;
export interface Library { words: Word[]; pairs: Pair[] }

export const pool = (lib: Library, mode: Mode, categories: string[], levels: Difficulty[], off: string[]): Entry[] =>
  (mode === 'undercover' ? lib.pairs : lib.words as Entry[]).filter(e => categories.includes(e.category) && levels.includes(e.difficulty) && !off.includes(e.id));

/** Chooses the next entry. When every entry in the selection has been used, that selection starts again. */
export function pickEntry<T extends { id: string }>(from: T[], used: string[], avoidRepeats: boolean, rng: Rng): { entry: T; used: string[]; recycled: boolean } | null {
  if (!from.length) return null;
  let fresh = avoidRepeats ? from.filter(e => !used.includes(e.id)) : from, recycled = false, keep = used;
  if (!fresh.length) {
    recycled = true;
    const here = new Set(from.map(e => e.id)), latest = [...used].reverse().find(id => here.has(id));
    keep = used.filter(id => !here.has(id));
    fresh = from.length > 1 ? from.filter(e => e.id !== latest) : from;
  }
  const entry = fresh[Math.floor(rng() * fresh.length)];
  return { entry, used: [...keep.filter(id => id !== entry.id), entry.id], recycled };
}
