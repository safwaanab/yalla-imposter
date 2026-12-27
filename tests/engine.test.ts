import { describe, expect, test } from 'vitest';
import { act, activeVotes, canCarryOn, cardFor, need, newMatch, setPlayers, speaker, startRound, timeLeft } from '../src/engine/game';
import { maxImposters, pickImposters, recommendedImposters } from '../src/engine/roles';
import { pickEntry, pool } from '../src/engine/words';
import type { Match, Pair, Rules, Secret, Word } from '../src/engine/types';

const seeded = (s = 1) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const rules = (p: Partial<Rules> = {}): Rules => ({ mode: 'classic', imposters: 1, rounds: 2, timer: 0, vote: 'quick', showCategory: true, finalGuess: true, randomStart: true, protectFirst: true, freeFlow: false, scoring: true, ...p });
const SECRET: Secret = { id: 'w', word: 'Ramadan', hint: 'Something that comes once a year.', category: 'Ramadan and Eid' };
const PAIR: Secret = { id: 'p', word: 'Makkah', other: 'Madinah', category: 'Islamic Places' };
const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), name: 'Player ' + (i + 1) }));
const begin = (n = 6, p: Partial<Rules> = {}, rng = seeded(), m = newMatch(people(n))) => startRound(m, rules(p), p.mode === 'undercover' ? PAIR : SECRET, false, rng);
const viewAll = (m: Match) => { for (let i = 0; i < m.players.length; i++) { m = act(m, { t: 'take', seat: i }); m = act(m, { t: 'viewed' }); m = act(m, { t: 'next', seat: i }); } return m; };
const toVote = (m: Match) => act(act(act(viewAll(m), { t: 'start', now: 0 }), { t: 'endClues' }), { t: 'vote' });
const ballot = (m: Match, votes: string[]) => { votes.forEach((v, i) => { m = act(m, { t: 'take', seat: i }); m = act(m, { t: 'cast', seat: i, target: v }); }); return m; };
const imp = (m: Match) => m.round!.imposters;
const civ = (m: Match) => m.players.map(p => p.id).filter(id => !imp(m).includes(id));

describe('imposter numbers', () => {
  test('imposters can never equal or outnumber ordinary players', () => {
    for (let n = 3; n <= 20; n++) { const k = maxImposters(n); expect(k).toBeGreaterThan(0); expect(k).toBeLessThan(n - k); expect(k + 1).toBeGreaterThanOrEqual(n - k - 1); }
  });
  test('the recommendation is always allowed and grows with the group', () => {
    expect([3, 6, 8, 13, 20].map(recommendedImposters)).toEqual([1, 1, 2, 3, 4]);
    for (let n = 3; n <= 20; n++) expect(recommendedImposters(n)).toBeLessThanOrEqual(maxImposters(n));
  });
  test('a round clamps too many imposters', () => { expect(imp(begin(4, { imposters: 9 })).length).toBe(1); });
  test('undercover always has one', () => { expect(imp(begin(12, { mode: 'undercover', imposters: 4 })).length).toBe(1); });
});

describe('role assignment', () => {
  test.each([3, 6, 10, 20])('%i players: right number of distinct imposters', n => {
    for (let s = 1; s < 60; s++) { const m = begin(n, { imposters: maxImposters(n) }, seeded(s)); expect(new Set(imp(m)).size).toBe(maxImposters(n)); }
  });
  test('is shared out over many rounds without a fixed order', () => {
    const ids = people(6).map(p => p.id), rng = seeded(5); let counts: Record<string, number> = {}, last: string[] = [], repeats = 0;
    for (let i = 0; i < 60; i++) { const [x] = pickImposters(ids, 1, counts, last, rng); if (last[0] === x) repeats++; counts = { ...counts, [x]: (counts[x] ?? 0) + 1 }; last = [x]; }
    const c = ids.map(i => counts[i] ?? 0); expect(Math.max(...c) - Math.min(...c)).toBeLessThanOrEqual(4); expect(Math.min(...c)).toBeGreaterThanOrEqual(7); expect(repeats).toBeGreaterThan(0);
  });
  test('everybody can be the imposter in round one', () => {
    const seen = new Set<string>(); const rng = seeded(3); for (let i = 0; i < 300; i++) seen.add(pickImposters(people(6).map(p => p.id), 1, {}, [], rng)[0]); expect(seen.size).toBe(6);
  });
  test('protecting the first player keeps an imposter from starting', () => { for (let s = 1; s < 200; s++) { const m = begin(3, {}, seeded(s)); expect(imp(m)).not.toContain(m.round!.starter); } });
  test('without protection an imposter sometimes starts', () => { let n = 0; for (let s = 1; s < 200; s++) { const m = begin(3, { protectFirst: false }, seeded(s * 7919)); if (imp(m).includes(m.round!.starter)) n++; } expect(n).toBeGreaterThan(20); });
  test('undercover never uses protection, because it would be a clue', () => { let n = 0; for (let s = 1; s < 200; s++) { const m = begin(3, { mode: 'undercover' }, seeded(s * 7919)); if (imp(m).includes(m.round!.starter)) n++; } expect(n).toBeGreaterThan(20); });
  test('with random start off, the first turn moves round the group', () => {
    let m = newMatch(people(4)); const got: string[] = []; for (let i = 0; i < 4; i++) { m = begin(4, { randomStart: false, protectFirst: false }, seeded(i + 1), m); got.push(m.round!.starter); } expect(got).toEqual(['p1', 'p2', 'p3', 'p4']);
  });
});

describe('private cards', () => {
  test('classic: ordinary players see the word, the imposter does not', () => {
    const m = begin(); for (const p of m.players) { const c = JSON.stringify(cardFor(m, p.id)); expect(c.includes('Ramadan') && !imp(m).includes(p.id) || imp(m).includes(p.id) && !/RAMADAN|"big":"Ramadan"/.test(c)).toBe(true); }
    expect(cardFor(m, imp(m)[0]).big).toBe('You’re the imposter!'); expect(cardFor(m, imp(m)[0]).category).toBe('Ramadan and Eid');
    expect(JSON.stringify(cardFor(m, imp(m)[0]))).not.toContain('once a year');
  });
  test('the category can be hidden from everyone', () => { const m = begin(6, { showCategory: false }); m.players.forEach(p => expect(cardFor(m, p.id).category).toBeUndefined()); });
  test('hint mode gives the imposter only the hint', () => { const m = begin(6, { mode: 'hint' }), c = cardFor(m, imp(m)[0]); expect(c.note).toContain('once a year'); expect(cardFor(m, civ(m)[0]).note).not.toContain('once a year'); });
  test('hint mode falls back to the category when a custom word has no hint', () => { const m = startRound(newMatch(people(4)), rules({ mode: 'hint', showCategory: false }), { ...SECRET, hint: '' }, false, seeded()); expect(cardFor(m, imp(m)[0]).note).toContain('Ramadan and Eid'); });
  test('undercover cards differ only in the word', () => {
    const m = begin(6, { mode: 'undercover' }), a = cardFor(m, imp(m)[0]), b = cardFor(m, civ(m)[0]); expect(a.big).not.toBe(b.big); expect({ ...a, big: '' }).toEqual({ ...b, big: '' }); expect(JSON.stringify(a)).not.toMatch(/imposter|undercover|different/i);
  });
  test('either word of a pair can be the majority word', () => { const s = new Set<string>(); for (let i = 1; i < 60; i++) s.add(begin(6, { mode: 'undercover' }, seeded(i * 7919)).round!.secret.word); expect([...s].sort()).toEqual(['Madinah', 'Makkah']); });
});

describe('passing the phone', () => {
  test('a card must be viewed before moving on', () => { let m = act(begin(), { t: 'take', seat: 0 }); expect(act(m, { t: 'next', seat: 0 })).toBe(m); });
  test('a double tap cannot skip a player', () => {
    let m = act(act(begin(), { t: 'take', seat: 0 }), { t: 'viewed' }); m = act(m, { t: 'next', seat: 0 }); const again = act(m, { t: 'next', seat: 0 }); expect(again).toBe(m); expect(m.round!.seat).toBe(1); expect(m.round!.phase).toBe('pass'); expect(m.round!.viewed).toBe(false);
  });
  test('after the last player everyone is ready', () => { expect(viewAll(begin(20)).round!.phase).toBe('ready'); });
  test('actions that do not belong to a phase change nothing', () => { const m = begin(); for (const a of [{ t: 'vote' }, { t: 'reveal' }, { t: 'accuse', ids: ['p1'] }, { t: 'guess', right: true }, { t: 'start', now: 0 }] as any[]) expect(act(m, a)).toBe(m); });
});

describe('clues', () => {
  test('turns go round from the starter and end the clue round after everyone', () => {
    let m = act(viewAll(begin(3)), { t: 'start', now: 0 }); const said: string[] = []; for (let i = 0; i < 3; i++) { said.push(speaker(m)!.id); m = act(m, { t: 'turn', turn: i }); }
    expect(new Set(said).size).toBe(3); expect(said[0]).toBe(m.round!.starter); expect(m.round!.phase).toBe('discuss');
    m = act(m, { t: 'moreClues' }); expect(m.round!.clueRound).toBe(2); expect(m.round!.turn).toBe(0); expect(m.round!.phase).toBe('clues');
  });
  test('a double tap on next cannot skip a speaker', () => { let m = act(viewAll(begin(4)), { t: 'start', now: 0 }); m = act(m, { t: 'turn', turn: 0 }); expect(act(m, { t: 'turn', turn: 0 })).toBe(m); });
  test('the timer counts down, pauses, resumes and never goes below zero', () => {
    let m = act(viewAll(begin(4, { timer: 60 })), { t: 'start', now: 1000 }); expect(timeLeft(m.round!.timer!, 11000)).toBe(50000);
    m = act(m, { t: 'pause', now: 11000 }); expect(timeLeft(m.round!.timer!, 99000)).toBe(50000);
    m = act(m, { t: 'resume', now: 100000 }); expect(timeLeft(m.round!.timer!, 110000)).toBe(40000); expect(timeLeft(m.round!.timer!, 999999)).toBe(0);
    m = act(m, { t: 'addTime', now: 999999, ms: 60000 }); expect(timeLeft(m.round!.timer!, 999999)).toBe(60000); expect(timeLeft(m.round!.timer!, 1009999)).toBe(50000);
  });
  test('no timer when it is switched off', () => { expect(act(viewAll(begin()), { t: 'start', now: 0 }).round!.timer).toBeNull(); });
});

describe('quick vote', () => {
  test('the group wins by picking the imposter, once the last guess misses', () => {
    let m = toVote(begin()); m = act(m, { t: 'accuse', ids: imp(m) }); expect(m.round!.phase).toBe('verdict'); m = act(m, { t: 'reveal' }); expect(m.round!.phase).toBe('guess'); m = act(m, { t: 'guess', right: false });
    expect(m.round!.winner).toBe('group'); expect(m.board).toEqual({ group: 1, imposters: 0 });
  });
  test('a right last guess steals the win', () => { let m = toVote(begin()); m = act(act(act(m, { t: 'accuse', ids: imp(m) }), { t: 'reveal' }), { t: 'guess', right: true }); expect(m.round!.winner).toBe('imposters'); expect(m.board.imposters).toBe(1); });
  test('a wrong pick lets the imposter win with no last guess', () => { let m = toVote(begin()); m = act(act(m, { t: 'accuse', ids: [civ(m)[0]] }), { t: 'reveal' }); expect(m.round!.phase).toBe('result'); expect(m.round!.winner).toBe('imposters'); });
  test('after a wrong pick the group can carry on: same roles, a new clue round and a fresh timer', () => {
    let m = toVote(begin(6, { timer: 60 })); const before = m.round!; m = act(m, { t: 'accuse', ids: [civ(m)[0]] }); m = act(m, { t: 'carryOn', now: 5000 });
    expect(m.round).toMatchObject({ phase: 'clues', clueRound: before.clueRound + 1, turn: 0, accused: [], winner: null, imposters: before.imposters, secret: before.secret, starter: before.starter, timer: { left: 60000, at: 5000 } });
    expect(m.board).toEqual({ group: 0, imposters: 0 });
    m = act(act(m, { t: 'vote' }), { t: 'accuse', ids: imp(m) }); m = act(act(m, { t: 'reveal' }), { t: 'guess', right: false }); expect(m.board).toEqual({ group: 1, imposters: 0 });
  });
  test('a player who was voted out by mistake cannot be accused again, but still plays', () => {
    let m = toVote(begin()); const wrong = civ(m)[0]; m = act(act(act(m, { t: 'accuse', ids: [wrong] }), { t: 'carryOn', now: 0 }), { t: 'vote' });
    expect(m.round!.out).toEqual([wrong]); expect(act(m, { t: 'accuse', ids: [wrong] })).toBe(m); expect(m.players.length).toBe(6);
    expect(startRound(m, rules(), SECRET, false, seeded()).round!.out).toEqual([]);
  });
  test('a caught imposter stays caught, so only the others are left to find', () => {
    let m = toVote(begin(9, { imposters: 2 })); const [a, b] = imp(m), wrong = civ(m)[0]; m = act(act(act(m, { t: 'accuse', ids: [a, wrong] }), { t: 'carryOn', now: 0 }), { t: 'vote' });
    expect(m.round).toMatchObject({ out: [wrong], known: [a], settled: [a] }); expect(need(m.round!)).toBe(1); m = act(m, { t: 'accuse', ids: [b] }); expect(m.round!.accused).toEqual([a, b]);
    m = act(act(m, { t: 'reveal' }), { t: 'guess', right: false }); expect(m.round!.winner).toBe('group');
  });
  test('no carrying on when crossing names out would leave only the imposter', () => {
    let m = toVote(begin(3)); const [x, y] = civ(m); m = act(act(act(m, { t: 'accuse', ids: [x] }), { t: 'carryOn', now: 0 }), { t: 'vote' }); m = act(m, { t: 'accuse', ids: [y] });
    expect(canCarryOn(m)).toBe(false); expect(act(m, { t: 'carryOn', now: 0 })).toBe(m);
  });
  test('no carrying on once every imposter is caught, but yes while one is still hidden', () => {
    const one = act(toVote(begin()), { t: 'accuse', ids: imp(toVote(begin())) }); expect(one.round!.phase).toBe('verdict'); expect(act(one, { t: 'carryOn', now: 0 })).toBe(one);
    let two = toVote(begin(9, { imposters: 2 })); two = act(two, { t: 'accuse', ids: [imp(two)[0], civ(two)[0]] }); expect(act(two, { t: 'carryOn', now: 0 }).round!.phase).toBe('clues');
  });
  test('no individual points, because no individual votes were recorded', () => { let m = toVote(begin()); m = act(act(m, { t: 'accuse', ids: [civ(m)[0]] }), { t: 'reveal' }); expect(Object.values(m.scores).every(x => x === 0)).toBe(true); });
  test('must pick exactly as many players as there are imposters', () => { const m = toVote(begin(9, { imposters: 2 })); expect(act(m, { t: 'accuse', ids: ['p1'] })).toBe(m); expect(act(m, { t: 'accuse', ids: ['p1', 'p1'] })).toBe(m); });
  test('with two imposters, one getting away means the group loses', () => { let m = toVote(begin(9, { imposters: 2 })); m = act(act(m, { t: 'accuse', ids: [imp(m)[0], civ(m)[0]] }), { t: 'reveal' }); expect(m.round!.phase).toBe('guess'); m = act(m, { t: 'guess', right: false }); expect(m.round!.winner).toBe('imposters'); });
  test('with two imposters, catching both wins', () => { let m = toVote(begin(9, { imposters: 2 })); m = act(act(act(m, { t: 'accuse', ids: imp(m) }), { t: 'reveal' }), { t: 'guess', right: false }); expect(m.round!.winner).toBe('group'); });
  test('undercover has no last guess', () => { let m = toVote(begin(6, { mode: 'undercover' })); m = act(act(m, { t: 'accuse', ids: imp(m) }), { t: 'reveal' }); expect(m.round!.phase).toBe('result'); expect(m.round!.winner).toBe('group'); });
  test('the last guess can be switched off', () => { let m = toVote(begin(6, { finalGuess: false })); m = act(act(m, { t: 'accuse', ids: imp(m) }), { t: 'reveal' }); expect(m.round!.phase).toBe('result'); });
  test('scoring off leaves the scoreboard alone', () => { let m = toVote(begin(6, { scoring: false })); m = act(act(m, { t: 'accuse', ids: [civ(m)[0]] }), { t: 'reveal' }); expect(m.board).toEqual({ group: 0, imposters: 0 }); });
});

describe('secret vote', () => {
  const S = { vote: 'secret' as const };
  test('nobody can vote for themselves', () => { let m = act(toVote(begin(4, S)), { t: 'take', seat: 0 }); expect(act(m, { t: 'cast', seat: 0, target: 'p1' })).toBe(m); });
  test('a double tap cannot vote for the next player', () => { let m = act(toVote(begin(4, S)), { t: 'take', seat: 0 }); m = act(m, { t: 'cast', seat: 0, target: 'p2' }); expect(act(m, { t: 'cast', seat: 0, target: 'p3' })).toBe(m); expect(m.round!.phase).toBe('ballotPass'); });
  test('most votes is accused, and voters who were right get a point', () => {
    let m = toVote(begin(5, S)); const [i] = imp(m), c = civ(m); m = ballot(m, m.players.map(p => p.id === i ? c[0] : i)); expect(m.round!.phase).toBe('verdict'); expect(m.round!.accused).toEqual([i]);
    m = act(act(m, { t: 'reveal' }), { t: 'guess', right: true }); expect(m.scores[i]).toBe(1); c.forEach(x => expect(m.scores[x]).toBe(1));
  });
  test('an imposter who gets away scores two, and a right voter still scores one', () => {
    let m = toVote(begin(5, S)); const [i] = imp(m), c = civ(m); m = ballot(m, m.players.map(p => p.id === c[0] ? c[1] : p.id === c[1] ? i : c[0])); expect(m.round!.accused).toEqual([c[0]]); m = act(m, { t: 'reveal' });
    expect(m.scores[i]).toBe(2); expect(m.scores[c[1]]).toBe(1); expect(m.scores[c[0]]).toBe(0);
  });
  test('a tie goes to a runoff between the tied players only', () => {
    let m = ballot(toVote(begin(4, S)), ['p2', 'p1', 'p1', 'p2']); expect(m.round!.phase).toBe('tie'); expect(m.round!.tied.sort()).toEqual(['p1', 'p2']);
    m = act(m, { t: 'runoff' }); expect(m.round!.phase).toBe('ballotPass'); expect(m.round!.seat).toBe(0); let n = act(m, { t: 'take', seat: 0 }); expect(act(n, { t: 'cast', seat: 0, target: 'p3' })).toBe(n);
    m = ballot(m, ['p2', 'p1', 'p1', 'p1']); expect(m.round!.accused).toEqual(['p1']); expect(m.round!.history.length).toBe(2);
  });
  test('carrying on starts the next secret vote clean, and only that vote scores', () => {
    let m = toVote(begin(5, S)); const [i] = imp(m), c = civ(m); m = ballot(m, m.players.map(p => p.id === c[0] ? c[1] : p.id === c[1] ? i : c[0])); expect(m.round!.accused).toEqual([c[0]]);
    m = act(act(m, { t: 'carryOn', now: 0 }), { t: 'vote' }); expect(m.round).toMatchObject({ phase: 'ballotPass', seat: 0, ballotNo: 1, history: [], tied: [], settled: [] }); expect(m.round!.candidates).not.toContain(c[0]); expect(m.round!.candidates.length).toBe(4);
    m = ballot(m, m.players.map(p => p.id === c[1] ? c[2] : c[1])); m = act(m, { t: 'reveal' }); expect(m.scores[c[1]]).toBe(0); expect(m.scores[i]).toBe(2);
  });
  test('the teacher can settle a tie, but only between tied players', () => { let m = ballot(toVote(begin(4, S)), ['p2', 'p1', 'p1', 'p2']); expect(act(m, { t: 'decide', ids: ['p3'] })).toBe(m); m = act(m, { t: 'decide', ids: ['p2'] }); expect(m.round!.accused).toEqual(['p2']); });
  test('two imposters: a clear leader is accused and the second place is settled by runoff', () => {
    let m = ballot(toVote(begin(9, { ...S, imposters: 2 })), ['p2', 'p1', 'p1', 'p1', 'p1', 'p2', 'p3', 'p3', 'p1']); expect(m.round!.phase).toBe('tie'); expect(m.round!.settled).toEqual(['p1']); expect(m.round!.tied.sort()).toEqual(['p2', 'p3']);
    m = act(m, { t: 'runoff' }); m = ballot(m, ['p2', 'p3', 'p2', 'p2', 'p2', 'p2', 'p2', 'p2', 'p2']); expect(m.round!.accused.sort()).toEqual(['p1', 'p2']);
  });
  test('two imposters: a single stray vote is enough for second place', () => { const m = ballot(toVote(begin(9, { ...S, imposters: 2 })), ['p2', 'p1', 'p1', 'p1', 'p1', 'p1', 'p1', 'p1', 'p1']); expect(m.round!.phase).toBe('verdict'); expect(m.round!.accused).toEqual(['p1', 'p2']); });
  test('a player never earns two points for the same round by voting twice', () => {
    let m = toVote(begin(4, S)); const [i] = imp(m), c = civ(m); const v = (x: Record<string, string>) => m.players.map(p => x[p.id]);
    m = ballot(m, v({ [i]: c[0], [c[0]]: i, [c[1]]: c[0], [c[2]]: i })); expect(m.round!.phase).toBe('tie'); m = act(m, { t: 'runoff' }); m = ballot(m, v({ [i]: c[0], [c[0]]: i, [c[1]]: i, [c[2]]: i })); m = act(act(m, { t: 'reveal' }), { t: 'guess', right: false }); expect(m.scores[c[0]]).toBe(1); expect(m.scores[i]).toBe(0);
  });
  test('vote totals can be read after the reveal', () => { const m = ballot(toVote(begin(4, S)), ['p2', 'p1', 'p1', 'p1']); expect(activeVotes(m.round!)).toEqual({ p1: 3, p2: 1 }); });
});

describe('several rounds', () => {
  test('scores carry over, survive a player joining, and drop with a player leaving', () => {
    let m = toVote(begin(5, { vote: 'secret' })); const [i] = imp(m), c = civ(m); m = ballot(m, m.players.map(p => p.id === c[0] ? c[1] : c[0])); m = act(m, { t: 'reveal' }); expect(m.scores[i]).toBe(2);
    m = setPlayers(m, [...m.players, { id: 'new', name: 'Zed' }]); expect(m.scores[i]).toBe(2); expect(m.scores.new).toBe(0); m = begin(6, { vote: 'secret' }, seeded(9), m); expect(m.round!.no).toBe(2); expect(m.scores[i]).toBe(2);
    m = setPlayers(m, m.players.filter(p => p.id !== i)); expect(i in m.scores).toBe(false);
  });
});

describe('choosing words', () => {
  const W = (id: string, category: string, difficulty: any): Word => ({ id, word: id, category, difficulty, hint: '', discussionPrompt: '' });
  const words = [W('a', 'X', 'easy'), W('b', 'X', 'hard'), W('c', 'Y', 'easy')], pairs: Pair[] = [{ id: 'q', a: '1', b: '2', category: 'X', difficulty: 'easy' }];
  test('filters by category, difficulty and switched-off words', () => {
    expect(pool({ words, pairs }, 'classic', ['X'], ['easy'], []).map(w => w.id)).toEqual(['a']); expect(pool({ words, pairs }, 'hint', ['X', 'Y'], ['easy', 'hard'], ['a']).map(w => w.id)).toEqual(['b', 'c']); expect(pool({ words, pairs }, 'undercover', ['X'], ['easy'], []).map(w => w.id)).toEqual(['q']);
  });
  test('an empty selection gives nothing to play', () => { expect(pickEntry(pool({ words, pairs }, 'classic', [], ['easy'], []), [], true, seeded())).toBeNull(); });
  test('no repeats until the selection runs out, then it starts again', () => {
    let used: string[] = []; const got: string[] = []; const rng = seeded(4); for (let i = 0; i < 3; i++) { const r = pickEntry(words, used, true, rng)!; expect(r.recycled).toBe(false); got.push(r.entry.id); used = r.used; } expect([...got].sort()).toEqual(['a', 'b', 'c']);
    const r = pickEntry(words, [...used, 'other'], true, rng)!; expect(r.recycled).toBe(true); expect(r.entry.id).not.toBe(got[2]); expect(r.used).toContain('other'); expect(r.used.filter(x => x !== 'other')).toEqual([r.entry.id]);
  });
});
