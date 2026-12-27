import type { CustomCategory, Difficulty, Pair, Word } from './types';

export const LIMITS = { word: 40, hint: 120, name: 40, perCategory: 500, categories: 60 };
export const newId = (kind: string) => `${kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max).trim() : '');
const level = (v: unknown): Difficulty => (v === 'medium' || v === 'hard' ? v : 'easy');

/** Removes bullets and list numbers like "2." from a pasted line. */
export const cleanLine = (s: string) => s.replace(/^\s*(?:[-*•]+\s+|\d+[.)]\s+)/, '').trim();
/** Bulk paste: one word per line, with an optional hint after a | character. */
export function parseLines(raw: string): { word: string; hint: string }[] {
  const seen = new Set<string>(), out: { word: string; hint: string }[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const [w, ...rest] = cleanLine(line).split('|'), word = text(w, LIMITS.word), key = word.toLowerCase();
    if (!word || seen.has(key)) continue;
    seen.add(key); out.push({ word, hint: text(rest.join('|'), LIMITS.hint) });
  }
  return out.slice(0, LIMITS.perCategory);
}

export const exportBank = (cats: CustomCategory[]) => JSON.stringify({
  app: 'yalla-imposter', version: 1,
  categories: cats.map(c => ({ name: c.name, words: c.words.map(({ word, difficulty, hint, discussionPrompt }) => ({ word, difficulty, hint, discussionPrompt })), pairs: c.pairs.map(({ a, b, difficulty }) => ({ a, b, difficulty })) })),
}, null, 2);

/** Reads a word bank file. Nothing in it is trusted: every value is checked, trimmed and given a new id. */
export function parseBank(raw: string): { categories: CustomCategory[] } | { error: string } {
  let data: any; try { data = JSON.parse(raw); } catch { return { error: 'That file is not a word bank. Choose a .json file saved from this game.' }; }
  if (!Array.isArray(data?.categories)) return { error: 'That file has no word categories in it.' };
  const categories = (data.categories as any[]).slice(0, LIMITS.categories).map((c): CustomCategory => {
    const name = text(c?.name, LIMITS.name) || 'Imported words', seen = new Set<string>();
    const words = (Array.isArray(c?.words) ? c.words : []).map((w: any): Word => ({ id: newId('w'), word: text(typeof w === 'string' ? w : w?.word, LIMITS.word), category: name, difficulty: level(w?.difficulty), hint: text(w?.hint, LIMITS.hint), discussionPrompt: text(w?.discussionPrompt, 200) }))
      .filter((w: Word) => w.word && !seen.has(w.word.toLowerCase()) && seen.add(w.word.toLowerCase())).slice(0, LIMITS.perCategory);
    const pairs = (Array.isArray(c?.pairs) ? c.pairs : []).map((p: any): Pair => ({ id: newId('p'), a: text(p?.a, LIMITS.word), b: text(p?.b, LIMITS.word), category: name, difficulty: level(p?.difficulty) }))
      .filter((p: Pair) => p.a && p.b && p.a.toLowerCase() !== p.b.toLowerCase()).slice(0, LIMITS.perCategory);
    return { id: newId('c'), name, words, pairs };
  }).filter(c => c.words.length || c.pairs.length);
  return categories.length ? { categories } : { error: 'No words or pairs were found in that file.' };
}
