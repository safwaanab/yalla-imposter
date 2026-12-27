import { describe, expect, test } from 'vitest';
import { CATEGORIES, LIBRARY } from '../src/content';
import { cleanLine, exportBank, parseBank, parseLines } from '../src/engine/bankfile';

const words = LIBRARY.words, pairs = LIBRARY.pairs;
describe('built-in words', () => {
  test('at least 250 unique words in twelve categories', () => { expect(words.length).toBeGreaterThanOrEqual(250); expect(new Set(words.map(w => w.word.toLowerCase())).size).toBe(words.length); expect(new Set(words.map(w => w.id)).size).toBe(words.length); expect(CATEGORIES.length).toBe(12); });
  test('every word has a known category, a level, a hint and a question', () => words.forEach(w => { expect(CATEGORIES.map(c => c.name)).toContain(w.category); expect(['easy', 'medium', 'hard']).toContain(w.difficulty); expect(w.hint.length).toBeGreaterThan(8); expect(w.discussionPrompt).toMatch(/\?/); expect(w.word.length).toBeLessThanOrEqual(30); }));
  test('hints never contain the answer', () => { const skip = new Set(['with', 'saying', 'being', 'from', 'giving', 'keeping', 'having', 'the']); words.forEach(w => w.word.toLowerCase().split(/[^a-z']+/).filter(x => x.length > 3 && !skip.has(x)).forEach(x => expect(w.hint.toLowerCase(), w.word).not.toContain(x))); });
  test('default settings leave plenty to play in every category', () => CATEGORIES.forEach(c => { const ok = (e: { category: string; difficulty: string }) => e.category === c.name && e.difficulty !== 'hard'; expect(words.filter(ok).length, c.name).toBeGreaterThanOrEqual(20); expect(pairs.filter(ok).length, c.name).toBeGreaterThanOrEqual(5); }));
  test('no names of Allah or labels like munafiq are used as words', () => [...words.map(w => w.word), ...pairs.flatMap(p => [p.a, p.b])].forEach(w => expect(w).not.toMatch(/^(allah|ar-rahman|ar-raheem|al-malik|munafiq|kafir)$/i)));
});
describe('built-in pairs', () => {
  test('at least 60, with no duplicates in either order', () => { expect(pairs.length).toBeGreaterThanOrEqual(60); expect(new Set(pairs.map(p => [p.a, p.b].sort().join('|'))).size).toBe(pairs.length); pairs.forEach(p => expect(p.a).not.toBe(p.b)); });
});
describe('teacher word banks', () => {
  test('bulk paste takes one word per line, with an optional hint, and drops blanks and repeats', () => { expect(parseLines('Tawbah\n\n  Sabr | Something you need in a queue \n- tawbah\n2. Shukr')).toEqual([{ word: 'Tawbah', hint: '' }, { word: 'Sabr', hint: 'Something you need in a queue' }, { word: 'Shukr', hint: '' }]); });
  test('numbers that are part of a word stay', () => { expect(cleanLine('30 Juz')).toBe('30 Juz'); });
  const cat = { id: 'c1', name: 'Lesson 1', words: [{ id: 'x', word: 'Sabr', category: 'Lesson 1', difficulty: 'easy' as const, hint: 'h', discussionPrompt: 'q?' }], pairs: [{ id: 'y', a: 'Sabr', b: 'Shukr', category: 'Lesson 1', difficulty: 'hard' as const }] };
  test('exporting and importing gives the same bank back', () => { const r = parseBank(exportBank([cat])); if ('error' in r) throw new Error(r.error); expect(r.categories[0].name).toBe('Lesson 1'); expect(r.categories[0].words[0]).toMatchObject({ word: 'Sabr', hint: 'h', discussionPrompt: 'q?', difficulty: 'easy', category: 'Lesson 1' }); expect(r.categories[0].pairs[0]).toMatchObject({ a: 'Sabr', b: 'Shukr', difficulty: 'hard' }); });
  test.each([['not json', '{'], ['wrong shape', '{"a":1}'], ['no words', '{"categories":[{"name":"A","words":[]}]}'], ['a list', '[1,2]']])('refuses %s with a message', (_n, t) => { expect(parseBank(t)).toHaveProperty('error'); });
  test('odd values are cleaned rather than trusted', () => { const r = parseBank(JSON.stringify({ categories: [{ name: 'A'.repeat(99), words: ['Sabr', { word: 'Shukr', difficulty: 'silly', hint: 5 }, { word: '' }, null], pairs: [{ a: 'x', b: 'x' }, { a: 'One', b: 'Two' }] }] })); if ('error' in r) throw new Error(r.error); expect(r.categories[0].name.length).toBe(40); expect(r.categories[0].words.map(w => [w.word, w.difficulty, w.hint])).toEqual([['Sabr', 'easy', ''], ['Shukr', 'easy', '']]); expect(r.categories[0].pairs.length).toBe(1); });
});
