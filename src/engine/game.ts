import { maxImposters, pickImposters, pickStarter, type Rng } from './roles';
import type { Match, Player, Round, Rules, Secret, Timer } from './types';

/* ---- setting up ---- */
export const newMatch = (players: Player[]): Match =>
  ({ players, scores: Object.fromEntries(players.map(p => [p.id, 0])), board: { group: 0, imposters: 0 }, turns: {}, last: [], starts: 0, played: 0, round: null });

/** Changes who is playing between rounds. People who stay keep their score. */
export const setPlayers = (m: Match, players: Player[]): Match =>
  ({ ...m, players, scores: Object.fromEntries(players.map(p => [p.id, m.scores[p.id] ?? 0])), round: null });

export const resetScores = (m: Match): Match =>
  ({ ...m, scores: Object.fromEntries(m.players.map(p => [p.id, 0])), board: { group: 0, imposters: 0 }, round: m.round && { ...m.round, gained: {} } });

export function startRound(m: Match, rules: Rules, secret: Secret, recycled: boolean, rng: Rng = Math.random): Match {
  const ids = m.players.map(p => p.id), under = rules.mode === 'undercover';
  const count = under ? 1 : Math.min(Math.max(1, rules.imposters), maxImposters(ids.length));
  const imposters = pickImposters(ids, count, m.turns, m.last, rng);
  // Starting is only protected when players know their role. In Undercover it would give the game away.
  const starter = pickStarter(ids, rules.protectFirst && !under ? imposters : [], rules.randomStart, m.starts, rng);
  const swap = under && rng() < 0.5;
  const round: Round = {
    no: m.played + 1, rules: { ...rules, imposters: count }, secret: swap ? { ...secret, word: secret.other!, other: secret.word } : secret,
    imposters, starter, phase: 'pass', seat: 0, viewed: false, clueRound: 1, turn: 0, timer: null,
    votes: {}, candidates: ids, settled: [], tied: [], ballotNo: 1, out: [], known: [], history: [], accused: [], guess: null, winner: null, gained: {}, recycled,
  };
  const turns = { ...m.turns }; imposters.forEach(id => { turns[id] = (turns[id] ?? 0) + 1; });
  return { ...m, turns, last: imposters, starts: m.starts + 1, played: m.played + 1, round };
}

/* ---- reading a round ---- */
export interface Card { top: string; big: string; note: string; category?: string }
/** Exactly what one player may see. Every card has the same parts, so they look alike from a distance. */
export function cardFor(m: Match, id: string): Card {
  const { rules, secret, imposters } = m.round!, category = rules.showCategory ? secret.category : undefined, odd = imposters.includes(id);
  if (rules.mode === 'undercover') return { top: 'Your secret word', big: odd ? secret.other! : secret.word, note: 'Listen closely. Does everyone’s clue fit your word?', category };
  if (!odd) return { top: 'Your secret word', big: secret.word, note: 'Give a clue, but do not make it too easy.', category };
  if (rules.mode === 'hint') return { top: 'Shh, keep it quiet', big: 'You’re the imposter!', note: `Your hint: ${secret.hint?.trim() || `It is from ${secret.category}.`}`, category };
  return { top: 'Shh, keep it quiet', big: 'You’re the imposter!', note: 'Listen carefully and try to work out the secret word.', category };
}
export const nameOf = (m: Match, id: string) => m.players.find(p => p.id === id)?.name ?? '';
export function speaker(m: Match, ahead = 0): Player | undefined {
  const r = m.round!, from = m.players.findIndex(p => p.id === r.starter), at = r.turn + ahead;
  return at < m.players.length ? m.players[(from + at) % m.players.length] : undefined;
}
export const need = (r: Round) => r.imposters.length - r.settled.length;
export const caught = (r: Round) => r.accused.filter(id => r.imposters.includes(id));
/** After a wrong vote, whether there is still a real choice left once the wrong names are crossed out. */
export function canCarryOn(m: Match): boolean {
  const r = m.round!, left = m.players.length - new Set([...r.out, ...r.accused]).size;
  return caught(r).length < r.imposters.length && left > r.imposters.length - caught(r).length;
}
export const timeLeft = (t: Timer, now: number) => Math.max(0, t.at === null ? t.left : t.left - (now - t.at));
/** Votes per player in the latest ballot. */
export function activeVotes(r: Round): Record<string, number> {
  const out: Record<string, number> = {}; Object.values(r.history.at(-1) ?? {}).forEach(id => { out[id] = (out[id] ?? 0) + 1; }); return out;
}
/** Phases where the screen, or the next tap, could show a secret. */
export const isPrivate = (r: Round) => ['pass', 'card', 'ballotPass', 'ballot'].includes(r.phase);

/* ---- the state machine ---- */
export type Action =
  | { t: 'take'; seat: number } | { t: 'viewed' } | { t: 'next'; seat: number }
  | { t: 'start'; now: number } | { t: 'turn'; turn: number } | { t: 'endClues' } | { t: 'moreClues' }
  | { t: 'pause'; now: number } | { t: 'resume'; now: number } | { t: 'addTime'; now: number; ms: number }
  | { t: 'vote' } | { t: 'accuse'; ids: string[] } | { t: 'cast'; seat: number; target: string }
  | { t: 'runoff' } | { t: 'decide'; ids: string[] } | { t: 'reveal' } | { t: 'carryOn'; now: number } | { t: 'guess'; right: boolean };

/** Applies one action. Anything that does not belong to the current phase returns the match unchanged. */
export function act(m: Match, a: Action): Match {
  const r = m.round; if (!r) return m;
  const to = (patch: Partial<Round>): Match => ({ ...m, round: { ...r, ...patch } });
  const is = (...p: Round['phase'][]) => p.includes(r.phase);
  const pickOk = (ids: string[], from: string[], n: number) => ids.length === n && new Set(ids).size === n && ids.every(id => from.includes(id));
  switch (a.t) {
    case 'take': return a.seat !== r.seat ? m : is('pass') ? to({ phase: 'card', viewed: false }) : is('ballotPass') ? to({ phase: 'ballot' }) : m;
    case 'viewed': return is('card') && !r.viewed ? to({ viewed: true }) : m;
    case 'next':
      if (!is('card') || !r.viewed || a.seat !== r.seat) return m;
      return r.seat + 1 < m.players.length ? to({ phase: 'pass', seat: r.seat + 1, viewed: false }) : to({ phase: 'ready', viewed: false });
    case 'start': return is('ready') ? to({ phase: 'clues', timer: r.rules.timer ? { left: r.rules.timer * 1000, at: a.now } : null }) : m;
    case 'turn':
      if (!is('clues') || r.rules.freeFlow || a.turn !== r.turn) return m;
      return r.turn + 1 < m.players.length ? to({ turn: r.turn + 1 }) : to({ phase: 'discuss' });
    case 'endClues': return is('clues') ? to({ phase: 'discuss' }) : m;
    case 'moreClues': return is('discuss') ? to({ phase: 'clues', clueRound: r.clueRound + 1, turn: 0 }) : m;
    case 'pause': return r.timer && r.timer.at !== null ? to({ timer: { left: timeLeft(r.timer, a.now), at: null } }) : m;
    case 'resume': return r.timer && r.timer.at === null && is('clues', 'discuss') ? to({ timer: { ...r.timer, at: a.now } }) : m;
    case 'addTime': return r.timer ? to({ timer: { left: timeLeft(r.timer, a.now) + a.ms, at: a.now } }) : m;
    case 'vote': return is('discuss', 'clues') ? to({ phase: r.rules.vote === 'quick' ? 'vote' : 'ballotPass', seat: 0, votes: {}, timer: null }) : m;
    case 'accuse': return is('vote') && pickOk(a.ids, r.candidates, need(r)) ? to({ phase: 'verdict', accused: [...r.settled, ...a.ids] }) : m;
    case 'cast': {
      const voter = m.players[r.seat];
      if (!is('ballot') || a.seat !== r.seat || a.target === voter.id || !r.candidates.includes(a.target)) return m;
      const votes = { ...r.votes, [voter.id]: a.target };
      if (r.seat + 1 < m.players.length) return to({ votes, phase: 'ballotPass', seat: r.seat + 1 });
      return to(count(r, votes));
    }
    case 'runoff': return is('tie') ? to({ phase: 'ballotPass', seat: 0, votes: {}, candidates: r.tied, tied: [], ballotNo: r.ballotNo + 1 }) : m;
    case 'decide': return is('tie') && pickOk(a.ids, r.tied, need(r)) ? to({ phase: 'verdict', accused: [...r.settled, ...a.ids] }) : m;
    case 'reveal':
      if (!is('verdict')) return m;
      return caught(r).length && r.rules.finalGuess && r.rules.mode !== 'undercover' ? to({ phase: 'guess' }) : finish(m, r, null);
    // Somebody got away, so the group may play more clues with the same roles and vote again.
    // Wrongly accused players keep playing but cannot be accused again. Votes for an imposter who was caught still count.
    case 'carryOn': {
      if (!is('verdict') || !canCarryOn(m)) return m;
      const known = caught(r), out = [...r.out, ...r.accused.filter(id => !known.includes(id))];
      const right = Object.fromEntries(r.history.flatMap(v => Object.entries(v)).filter(([, id]) => known.includes(id)));
      return to({ phase: 'clues', clueRound: r.clueRound + 1, turn: 0, timer: r.rules.timer ? { left: r.rules.timer * 1000, at: a.now } : null,
        votes: {}, candidates: m.players.map(p => p.id).filter(id => !out.includes(id) && !known.includes(id)), settled: known, tied: [], ballotNo: 1,
        out, known, history: Object.keys(right).length ? [right] : [], accused: [] });
    }
    case 'guess': return is('guess') ? finish(m, r, a.right ? 'right' : 'wrong') : m;
  }
}

/** Counts a finished ballot. Clear leaders are accused; players level on the last place need a runoff. */
function count(r: Round, votes: Record<string, string>): Partial<Round> {
  const history = [...r.history, votes], total = (id: string) => Object.values(votes).filter(v => v === id).length, n = need(r);
  const ranked = [...r.candidates].sort((x, y) => total(y) - total(x)), line = total(ranked[n - 1]);
  const clear = ranked.filter(id => total(id) > line), level = ranked.filter(id => total(id) === line);
  if (clear.length + level.length === n) return { votes: {}, history, phase: 'verdict', accused: [...r.settled, ...clear, ...level] };
  return { votes: {}, history, phase: 'tie', settled: [...r.settled, ...clear], tied: level };
}

function finish(m: Match, r: Round, guess: Round['guess']): Match {
  const got = caught(r), winner = got.length === r.imposters.length && guess !== 'right' ? 'group' : 'imposters';
  const done: Round = { ...r, phase: 'result', guess, winner };
  if (!r.rules.scoring) return { ...m, round: done };
  const board = { ...m.board, [winner]: m.board[winner] + 1 };
  if (r.rules.vote === 'quick') return { ...m, board, round: done };
  const gained: Record<string, number> = {};
  for (const { id } of m.players) {
    const points = r.imposters.includes(id) ? (!got.includes(id) ? 2 : guess === 'right' ? 1 : 0) : r.history.some(v => r.imposters.includes(v[id])) ? 1 : 0;
    if (points) gained[id] = points;
  }
  return { ...m, board, scores: Object.fromEntries(m.players.map(p => [p.id, (m.scores[p.id] ?? 0) + (gained[p.id] ?? 0)])), round: { ...done, gained } };
}
