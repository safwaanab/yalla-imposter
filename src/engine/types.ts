export type Difficulty = 'easy' | 'medium' | 'hard';
export type Mode = 'classic' | 'hint' | 'undercover';

export interface Word {
  id: string; word: string; category: string; difficulty: Difficulty; hint: string; discussionPrompt: string;
  /** Said after the name on the results screen, e.g. "peace be upon him". */
  honour?: string;
  /** Where a teacher can check the hint or question. */
  source?: string;
}
export interface Pair { id: string; a: string; b: string; category: string; difficulty: Difficulty }
export interface CustomCategory { id: string; name: string; words: Word[]; pairs: Pair[] }

export interface Player { id: string; name: string }

export interface Rules {
  mode: Mode; imposters: number;
  /** Clue rounds. 0 means keep going until the group is ready to vote. */
  rounds: number;
  /** Seconds. 0 means no timer. */
  timer: number;
  vote: 'quick' | 'secret'; showCategory: boolean; finalGuess: boolean; randomStart: boolean; protectFirst: boolean;
  /** The teacher runs the speaking turns out loud. */
  freeFlow: boolean; scoring: boolean;
}

/** What this round is about. The secret lives here and nowhere else. */
export interface Secret { id: string; word: string; /** Undercover only. */ other?: string; hint?: string; category: string; prompt?: string; honour?: string }

export type Phase =
  | 'pass' | 'card' | 'ready' | 'clues' | 'discuss'
  | 'vote' | 'ballotPass' | 'ballot' | 'tie'
  | 'verdict' | 'guess' | 'result';

export interface Timer { left: number; /** Clock time it was last started, or null when paused. */ at: number | null }

export interface Round {
  no: number; rules: Rules; secret: Secret; imposters: string[]; starter: string; phase: Phase;
  /** Whose turn it is to hold the phone, as an index into the players. */
  seat: number; viewed: boolean;
  clueRound: number; turn: number; timer: Timer | null;
  /** Secret vote: votes in the current ballot, who may be voted for, who is already accused. */
  votes: Record<string, string>; candidates: string[]; settled: string[]; tied: string[]; ballotNo: number;
  /** After carrying on: players voted out by mistake, and imposters already caught. */
  out: string[]; known: string[];
  /** Every vote cast this round, one record per ballot. */
  history: Record<string, string>[];
  accused: string[]; guess: 'right' | 'wrong' | null; winner: 'group' | 'imposters' | null; gained: Record<string, number>;
  recycled: boolean;
}
export interface Match {
  players: Player[]; scores: Record<string, number>; board: { group: number; imposters: number };
  /** How often each player has been the imposter, and who was last time. */
  turns: Record<string, number>; last: string[]; starts: number; played: number; round: Round | null;
}
