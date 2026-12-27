import { useEffect, useState } from 'preact/hooks';
import { CATEGORIES, LIBRARY } from './content';
import { act, newMatch, startRound, type Action } from './engine/game';
import { maxImposters } from './engine/roles';
import { pickEntry, pool, type Entry } from './engine/words';
import type { CustomCategory, Difficulty, Match, Mode, Pair, Player, Rules, Secret, Word } from './engine/types';

export interface Settings {
  rules: Rules; cats: string[]; levels: Difficulty[]; avoidRepeats: boolean;
  sound: boolean; vibrate: boolean; awake: boolean; tapReveal: boolean; reduced: boolean; learn: boolean; teacher: boolean;
}
export interface Saved { settings: Settings; used: string[]; off: string[]; custom: CustomCategory[]; noticeSeen: boolean }

const KEY = 'yalla-imposter:v1', GAME = 'yalla-imposter:game';
const prefersLess = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAMILY = 'Family and Kinship';
export const defaults = (): Saved => ({
  settings: {
    rules: { mode: 'classic', imposters: 1, rounds: 2, timer: 180, vote: 'quick', showCategory: true, finalGuess: true, randomStart: true, protectFirst: true, freeFlow: false, scoring: true },
    cats: CATEGORIES.map(c => c.name), levels: ['easy', 'medium'], avoidRepeats: true,
    sound: true, vibrate: true, awake: true, tapReveal: false, reduced: prefersLess, learn: true, teacher: false,
  },
  used: [], off: [], custom: [], noticeSeen: false,
});
const players = (n: number): Player[] => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), name: '' }));

function read(): Saved {
  const base = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!s || typeof s !== 'object') return base;
    return { ...base, ...s, settings: { ...base.settings, ...s.settings, rules: { ...base.settings.rules, ...s.settings?.rules } } };
  } catch { return base; }
}
/** Names, roles and scores live in session storage only: a refresh keeps the game, closing the tab forgets it. */
function readGame(): Match {
  try { const m = JSON.parse(sessionStorage.getItem(GAME) ?? 'null'); // The lists are missing from a round begun on an older version.
    if (m?.players?.length >= 3) return { ...m, round: m.round && { out: [], known: [], ...m.round } }; } catch { /* start fresh */ }
  return newMatch(players(6));
}

let saved = read(), match = readGame();
const subs = new Set<() => void>();
export let saveFailed = false;
const tell = () => subs.forEach(f => f());
export const get = () => saved;
export const getMatch = () => match;
export function set(patch: Partial<Saved>) {
  saved = { ...saved, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(saved)); saveFailed = false; } catch { saveFailed = true; }
  tell();
}
export const setting = (p: Partial<Settings>) => set({ settings: { ...saved.settings, ...p } });
export const rule = (p: Partial<Rules>) => setting({ rules: { ...saved.settings.rules, ...p } });
export function setMatch(m: Match) {
  if (m === match) return;
  match = m; try { sessionStorage.setItem(GAME, JSON.stringify(m)); } catch { /* still plays, a refresh would start again */ }
  tell();
}
export const dispatch = (a: Action) => setMatch(act(match, a));
export function useStore() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump(n => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return { ...saved, match };
}
export function wipe() {
  try { localStorage.removeItem(KEY); sessionStorage.removeItem(GAME); } catch { /* nothing saved */ }
  saved = defaults(); match = newMatch(players(6)); tell();
}

/* ---- players ---- */
/** The name to show. Blank names become "Player 3" and so on. */
export const shown = (m: Match): Match => ({ ...m, players: m.players.map((p, i) => ({ ...p, name: p.name.trim() || `Player ${i + 1}` })) });
export function nextPlayerId(m: Match) { let n = 1; while (m.players.some(p => p.id === 'p' + n)) n++; return 'p' + n; }

/* ---- categories ---- */
export interface Category { id: string; name: string; colour: string; art: string; custom?: CustomCategory }
export const categories = (s: Saved = saved): Category[] => [
  ...CATEGORIES.map(c => ({ id: c.name, name: c.name, colour: c.colour, art: c.key })),
  ...s.custom.map(c => ({ id: c.id, name: c.name, colour: '#FFF9EF', art: 'custom', custom: c })),
];
export const library = (s: Saved = saved) => ({
  words: [...LIBRARY.words, ...s.custom.flatMap(c => c.words.map(w => ({ ...w, category: c.id })))],
  pairs: [...LIBRARY.pairs, ...s.custom.flatMap(c => c.pairs.map(p => ({ ...p, category: c.id })))],
});
export const playable = (s: Saved = saved, cats = s.settings.cats, mode: Mode = s.settings.rules.mode) => pool(library(s), mode, cats, s.settings.levels, s.off);
export const isPair = (e: Entry): e is Pair => 'a' in e;

/* ---- starting a round ---- */
export function nextRound(): boolean {
  const s = saved.settings, choice = pickEntry(playable(), saved.used, s.avoidRepeats, Math.random);
  if (!choice) return false;
  const e = choice.entry, category = categories().find(c => c.id === e.category)?.name ?? e.category;
  const secret: Secret = isPair(e) ? { id: e.id, word: e.a, other: e.b, category } : { id: e.id, word: (e as Word).word, hint: (e as Word).hint, category, prompt: (e as Word).discussionPrompt || undefined, honour: (e as Word).honour };
  set({ used: choice.used });
  setMatch(startRound(match, { ...s.rules, imposters: Math.min(s.rules.imposters, maxImposters(match.players.length)) }, secret, choice.recycled));
  return true;
}

/* ---- ready-made set-ups ---- */
export type PresetId = 'family';
export const PRESETS: { id: PresetId; name: string; blurb: string }[] = [
  { id: 'family', name: 'Family & Kinship', blurb: 'Revision for the kinship lesson. Hint Mode, 2 rounds, 3 minutes' },
];
export function applyPreset(_: PresetId) {
  setting({ rules: { ...defaults().settings.rules, mode: 'hint' }, cats: [FAMILY], levels: ['easy', 'medium', 'hard'], avoidRepeats: true, sound: false, learn: true });
}
/** Switches a preset back off, which returns the game to its normal settings. */
export function clearPreset() { const { rules, cats, levels, sound } = defaults().settings; setting({ rules, cats, levels, sound }); }
export function activePreset(s: Settings): PresetId | null {
  const r = s.rules;
  return r.mode === 'hint' && r.imposters === 1 && r.rounds === 2 && r.timer === 180 && r.vote === 'quick' && !s.sound && s.cats.length === 1 && s.cats[0] === FAMILY && s.levels.length === 3 ? 'family' : null;
}
