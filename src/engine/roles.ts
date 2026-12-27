export type Rng = () => number;

/** Ordinary players must always outnumber imposters. */
export const maxImposters = (players: number) => Math.max(1, Math.floor((players - 1) / 2));
export const recommendedImposters = (players: number) => (players >= 18 ? 4 : players >= 13 ? 3 : players >= 8 ? 2 : 1);

/**
 * Picks imposters at random, leaning towards players who have had fewer turns.
 * Nobody is ever ruled out, so the choice cannot be predicted.
 */
export function pickImposters(ids: string[], count: number, turns: Record<string, number>, last: string[], rng: Rng): string[] {
  const least = Math.min(...ids.map(id => turns[id] ?? 0));
  const left = ids.map(id => ({ id, weight: Math.pow(0.35, (turns[id] ?? 0) - least) * (last.includes(id) ? 0.4 : 1) }));
  const out: string[] = [];
  while (out.length < count && left.length) {
    let at = rng() * left.reduce((t, x) => t + x.weight, 0), i = 0;
    while (i < left.length - 1 && (at -= left[i].weight) > 0) i++;
    out.push(left.splice(i, 1)[0].id);
  }
  return out;
}

export function pickStarter(ids: string[], avoid: string[], random: boolean, starts: number, rng: Rng): string {
  if (random) { const ok = ids.filter(id => !avoid.includes(id)); return ok[Math.floor(rng() * ok.length)]; }
  for (let i = 0; i < ids.length; i++) { const id = ids[(starts + i) % ids.length]; if (!avoid.includes(id)) return id; }
  return ids[0];
}
