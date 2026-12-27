import { useEffect, useState } from 'preact/hooks';
import { buzz, play } from '../device';
import { activeVotes, caught, nameOf, newMatch, resetScores } from '../engine/game';
import type { Match } from '../engine/types';
import { go } from '../nav';
import { getMatch, nextRound, setMatch, useStore } from '../store';
import { Ask, Btn, LineUp, useSettled } from './bits';
import { list } from './play';

const BITS = ['#FFD447', '#FFF9EF', '#53B8FF', '#FF9BC2', '#1E1450'];
const Confetti = () => <div class="confetti" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, width: `${10 + (i % 4) * 4}px`, color: BITS[i % 5], animationDuration: `${2.6 + (i % 5) * 0.45}s`, animationDelay: `${(i % 9) * 0.13}s` }}><b /></i>)}</div>;

export function Result({ m }: { m: Match }) {
  const { settings: s } = useStore(), r = m.round!, group = r.winner === 'group', under = r.rules.mode === 'undercover', many = r.imposters.length > 1;
  const [ask, setAsk] = useState<'end' | 'reset' | null>(null), [skipped, setSkipped] = useState(false), ok = useSettled('r' + r.no, 700), names = list(r.imposters.map(i => nameOf(m, i)));
  useEffect(() => { play('reveal'); buzz([40, 50, 90]); }, []);
  const title = group ? (under ? 'You found the different word!' : many ? 'You caught them all!' : 'You caught the imposter!') : r.guess === 'right' && caught(r).length === r.imposters.length ? 'Caught, but the guess was right!' : under ? 'The undercover player got away!' : many ? (caught(r).length ? 'One got away!' : 'The imposters got away!') : 'The imposter got away!';
  const sub = group ? 'The group wins' : under ? `${names} wins` : many ? 'The imposters win' : `${names} wins`;
  const secret = r.rules.vote === 'secret', votes = activeVotes(r), ranked = [...m.players].sort((a, b) => (m.scores[b.id] ?? 0) - (m.scores[a.id] ?? 0));
  const question = under ? `What do ${r.secret.word} and ${r.secret.other} have in common, and what makes them different?` : r.secret.prompt;
  const top = m.scores[ranked[0].id], leaders = ranked.filter(p => m.scores[p.id] === top).map(p => p.name);
  return <main class={`result ${group ? 'group' : 'imps'}`}>{!s.reduced && <Confetti />}
    <div class="res-in">
      <header class="res-top"><p>{sub}</p><h1>{title}</h1></header>
      <section class="secret-out"><div class={under ? 'pairs' : ''}><p>{under ? 'Most players had' : 'The secret word was'}<b>{r.secret.word}</b>{r.secret.honour && <small>{r.secret.honour}</small>}</p>{under && <p>{names} had<b>{r.secret.other}</b></p>}</div>
        {!under && <p class="was"><span>{many ? 'The imposters were' : 'The imposter was'}</span> <strong>{names}</strong></p>}</section>
      <section class="panel votes"><h2>The vote</h2>{secret ? <ul>{m.players.filter(p => votes[p.id]).sort((a, b) => votes[b.id] - votes[a.id]).map(p => <li key={p.id}><span>{p.name}{r.imposters.includes(p.id) && <small>{under ? 'different word' : 'imposter'}</small>}</span><i style={{ width: `${(votes[p.id] / m.players.length) * 100}%` }} /><b>{votes[p.id]}</b></li>)}</ul> : <p>The group accused {list(r.accused.map(i => nameOf(m, i)))}.</p>}
        {r.history.length > 1 && <p class="muted">Votes from the runoff.</p>}</section>
      {s.learn && question && !skipped && <section class="talk"><h2>Talk about it</h2><p>{question}</p><button type="button" class="text" onClick={() => setSkipped(true)}>Skip</button></section>}
      {r.rules.scoring && <section class="panel scores"><h2>Scores</h2>
        <div class="versus"><p class={group ? 'plus' : ''}><b>{m.board.group}</b>Group</p><p class={group ? '' : 'plus'}><b>{m.board.imposters}</b>{under ? 'Undercover' : 'Imposters'}</p></div>
        {secret && <ol class="ranks">{ranked.map(p => <li key={p.id}><span>{p.name}</span>{r.gained[p.id] ? <em>+{r.gained[p.id]}</em> : null}<b>{m.scores[p.id] ?? 0}</b></li>)}</ol>}
        {secret && <p class="muted">{under ? 'Vote for the player with the different word: 1 point. Get away with it: 2 points.' : 'Vote for an imposter: 1 point. Get away as the imposter: 2 points. Guess the word when caught: 1 point.'}</p>}
        <button type="button" class="text" onClick={() => setAsk('reset')}>Reset scores</button></section>}
      {r.recycled && <p class="tip" role="status">You have played every word in this selection, so words can now come up again.</p>}
      <LineUp />
    </div>
    <footer class="res-foot"><Btn kind="ink" class="wide wait" disabled={!ok} onClick={() => { if (!nextRound()) go('setup'); }}>Play again</Btn>
      <div class="three"><Btn kind="ink" class="soft" onClick={() => go('cats')}>Category</Btn><Btn kind="ink" class="soft" onClick={() => go('setup')}>Settings</Btn><Btn kind="ink" class="soft" onClick={() => setAsk('end')}>End game</Btn></div></footer>
    {ask === 'reset' && <Ask title="Reset scores?" text="Every score goes back to zero. This cannot be undone." yes="Reset scores" onNo={() => setAsk(null)} onYes={() => { setMatch(resetScores(getMatch())); setAsk(null); }} />}
    {ask === 'end' && <Ask title="End the game?" text={`${r.rules.scoring ? (secret && top ? `${list(leaders)} finished on top with ${top} ${top === 1 ? 'point' : 'points'}. ` : `Final score: group ${m.board.group}, ${under ? 'undercover' : 'imposters'} ${m.board.imposters}. `) : ''}Ending clears the scores. Names stay until you close the game.`} yes="End game" no="Keep playing" onNo={() => setAsk(null)} onYes={() => { setMatch(newMatch(getMatch().players)); go('home'); }} />}
  </main>;
}
