import { useState } from 'preact/hooks';
import { brand } from '../brand';
import { setPlayers } from '../engine/game';
import { maxImposters, recommendedImposters } from '../engine/roles';
import type { Mode, Player } from '../engine/types';
import { back, go } from '../nav';
import { activePreset, applyPreset, categories, clearPreset, getMatch, nextPlayerId, nextRound, playable, PRESETS, rule, set, setMatch, setting, shown, useStore } from '../store';
import { Btn, CatArt, Icon, IconBtn, LevelPick, LineUp, Logo, Page, Seg, Stepper, Switch } from './bits';

export const MODES: [Mode, string, string][] = [
  ['classic', 'Classic', 'The imposter gets no word at all.'],
  ['hint', 'Hint', 'The imposter gets a small, indirect hint.'],
  ['undercover', 'Undercover', 'One player has a different word, and nobody is told who.'],
];
export const MANNERS = 'Keep it friendly. Listen carefully. Challenge the clue, not the person.';
const live = () => { const r = getMatch().round; return !!r && r.phase !== 'result'; };

/** Starts the next round, or opens the settings if nothing matches the chosen words. */
export function deal() { if (nextRound()) go('game'); else go('setup'); }

export function Home() {
  const s = useStore(), r = s.settings.rules, n = s.match.players.length, on = live();
  return <main class="home">
    <div class="home-top">{s.settings.teacher ? <Btn kind="quiet" class="small" icon="book" onClick={() => go('teacher')}>Teacher tools</Btn> : <span />}<IconBtn n="gear" label="Settings" onClick={() => go('settings')} /></div>
    <div class="hero"><h1 aria-label={brand.name}><Logo /></h1><LineUp /></div>
    <div class="home-go">
      {on && <Btn kind="gold" class="wide" icon="play" onClick={() => go('game')}>Carry on your game</Btn>}
      <Btn class="play-btn" onClick={deal}>Quick play<small>{n} players, {MODES.find(m => m[0] === r.mode)![1]}{r.mode === 'hint' ? ' Mode' : ''}</small></Btn>
      <div class="two"><Btn kind="quiet" onClick={() => go('setup')}>Set up a game</Btn><Btn kind="quiet" onClick={() => go('how')}>How to play</Btn></div>
      {!s.noticeSeen ? <div class="notice" role="region" aria-label="Privacy notice"><p>Your settings and word lists are saved on this device only. No cookies, no tracking.</p><div><Btn kind="quiet" class="small" onClick={() => go('about:cookies')}>Read more</Btn><Btn class="small" onClick={() => set({ noticeSeen: true })}>Got it</Btn></div></div>
        : brand.credit && <p class="credit">{brand.credit}</p>}
    </div>
  </main>;
}

const TIMES: [number, string][] = [[0, 'None'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min'], [-1, 'Custom']];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function Setup() {
  const s = useStore(), { settings } = s, r = settings.rules, n = s.match.players.length, under = r.mode === 'undercover';
  const most = maxImposters(n), pool = playable(s), all = categories(s), chosen = all.filter(c => settings.cats.includes(c.id)), going = s.match.played > 0;
  const [custom, setCustom] = useState(!TIMES.some(t => t[0] === r.timer)), preset = activePreset(settings);
  const size = (k: number) => {
    const m = getMatch(), p = [...m.players]; while (p.length > k) p.pop();
    while (p.length < k) p.push({ id: nextPlayerId({ ...m, players: p }), name: '' });
    setMatch(setPlayers(m, p)); if (r.imposters > maxImposters(k)) rule({ imposters: maxImposters(k) });
  };
  const names = shown(s.match).players.map(p => p.name), named = s.match.players.some(p => p.name.trim());
  return <Page title={going ? 'Change settings' : 'Set up a game'} foot={<>
    {!pool.length && <p class="warn centre" role="alert">{chosen.length ? `No ${under ? 'word pairs' : 'words'} match. Add a category or a difficulty.` : 'Choose at least one category to play.'}</p>}
    <Btn class="wide" disabled={!pool.length} onClick={deal}>{going ? 'Start next round' : 'Start game'}</Btn></>}>
    <div class="presets" role="group" aria-label="Ready-made games">{PRESETS.map(p => <button type="button" class="preset" key={p.id} aria-pressed={preset === p.id} onClick={() => { if (preset === p.id) clearPreset(); else applyPreset(p.id); setCustom(false); if (!going && !named) size(6); }}><b>{p.name}</b><small>{p.blurb}</small></button>)}</div>
    <section class="block"><Stepper big label="Players" value={n} min={3} max={20} set={size} />
      <button type="button" class="row-link" onClick={() => go('names')}><Icon n="people" /><span>{named ? names.join(', ') : 'Add names (optional)'}</span><Icon n="next" s={20} /></button></section>
    <Seg label="Game mode" options={MODES.map(m => [m[0], m[1]])} value={r.mode} onPick={mode => rule({ mode })} hint={MODES.find(m => m[0] === r.mode)![2]} />
    {under ? <p class="tip">Undercover always has one player with the different word.</p>
      : <Stepper label="Imposters" hint={r.imposters === recommendedImposters(n) ? `Just right for ${n} players` : `We suggest ${recommendedImposters(n)} for ${n} players`} value={Math.min(r.imposters, most)} min={1} max={most} set={v => rule({ imposters: v })} />}
    <div class="field"><b>Words</b><button type="button" class="row-link solid" onClick={() => go('cats')}><span class="stack">{chosen.slice(0, 4).map(c => <CatArt key={c.id} art={c.art} colour={c.colour} />)}</span><span>{chosen.length === all.length ? 'All categories' : chosen.length === 1 ? chosen[0].name : plural(chosen.length, 'category', 'categories')}<small>{plural(pool.length, under ? 'word pair' : 'word')} to play</small></span><Icon n="next" s={20} /></button></div>
    <LevelPick value={settings.levels} set={levels => setting({ levels })} />
    <details class="more"><summary><span>More options<small>{r.rounds ? plural(r.rounds, 'clue round') : 'Unlimited clue rounds'}, {r.timer ? `${clock(r.timer)} timer` : 'no timer'}, {r.vote === 'quick' ? 'quick vote' : 'secret vote'}</small></span><Icon n="down" /></summary><div class="more-in">
      <Seg label="Clue rounds" options={[[1, '1'], [2, '2'], [3, '3'], [0, 'Unlimited']]} value={r.rounds} onPick={rounds => rule({ rounds })} />
      <Seg wrap label="Timer" options={TIMES} value={custom ? -1 : r.timer} onPick={v => { setCustom(v === -1); rule({ timer: v === -1 ? r.timer || 90 : v }); }} hint="Covers clues and discussion, up to the vote." />
      {custom && <Stepper label="Custom time" value={r.timer} show={clock(r.timer)} min={30} max={1200} step={30} set={timer => rule({ timer })} />}
      <Seg label="Voting" options={[['quick', 'Quick vote'], ['secret', 'Secret vote']]} value={r.vote} onPick={vote => rule({ vote })} hint={r.vote === 'quick' ? 'Everyone points. One person taps in the result.' : 'Pass the phone round again. Each player votes in private and can score points.'} />
      <Switch label="Keep score" on={r.scoring} set={scoring => rule({ scoring })} />
      {!under && <Switch label="Last chance guess" hint="A caught imposter can still win by naming the word" on={r.finalGuess} set={finalGuess => rule({ finalGuess })} />}
      <Switch label="Show the category on cards" on={r.showCategory} set={showCategory => rule({ showCategory })} />
      <Switch label="Random player starts" hint="Off: the first turn moves round the group" on={r.randomStart} set={randomStart => rule({ randomStart })} />
      {!under && <Switch label="Imposter never goes first" hint="Fairer, but sharp players may notice" on={r.protectFirst} set={protectFirst => rule({ protectFirst })} />}
      <Switch label="Teacher runs the turns" hint="Hides the names and Next button while clues are given" on={r.freeFlow} set={freeFlow => rule({ freeFlow })} />
      <Switch label="Avoid repeating words" on={settings.avoidRepeats} set={avoidRepeats => setting({ avoidRepeats })} />
      <Switch label="Sound effects" on={settings.sound} set={sound => setting({ sound })} />
    </div></details>
  </Page>;
}

export function Names() {
  const { match } = useStore(), ps = match.players, put = (p: Player[]) => setMatch(setPlayers(getMatch(), p));
  const move = (i: number, by: number) => { const p = [...ps]; [p[i], p[i + by]] = [p[i + by], p[i]]; put(p); };
  const seen = shown(match).players.map(p => p.name.toLowerCase()), twice = seen.some((x, i) => seen.indexOf(x) !== i);
  return <Page title="Players" foot={<>{twice && <p class="warn centre" role="alert">Two players have the same name. Add an initial so the vote is clear.</p>}<Btn class="wide" onClick={back}>Done</Btn></>}>
    <p class="tip">Nicknames are fine. Names are forgotten when you close the game. Put players in the order they are sitting.</p>
    <ol class="names">{ps.map((p, i) => <li key={p.id}><b>{i + 1}</b><input type="text" value={p.name} maxLength={16} placeholder={`Player ${i + 1}`} aria-label={`Name of player ${i + 1}`} autocomplete="off" autocapitalize="words" spellcheck={false} enterkeyhint="next"
      onInput={e => { const name = e.currentTarget.value; put(getMatch().players.map(x => (x.id === p.id ? { ...x, name } : x))); }} onKeyDown={e => { if (e.key === 'Enter') { const all = [...document.querySelectorAll<HTMLInputElement>('.names input')]; const n = all[i + 1]; if (n) n.focus(); else e.currentTarget.blur(); } }} />
      <button type="button" class="mini" aria-label={`Move player ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><Icon n="up" s={20} /></button><button type="button" class="mini" aria-label={`Move player ${i + 1} down`} disabled={i === ps.length - 1} onClick={() => move(i, 1)}><Icon n="down" s={20} /></button>
      <button type="button" class="mini" aria-label={`Remove player ${i + 1}`} disabled={ps.length <= 3} onClick={() => put(ps.filter(x => x.id !== p.id))}><Icon n="close" s={20} /></button></li>)}</ol>
    {ps.length < 20 ? <button type="button" class="add" onClick={() => { put([...ps, { id: nextPlayerId(match), name: '' }]); setTimeout(() => { [...document.querySelectorAll<HTMLInputElement>('.names input')].at(-1)?.focus(); }, 30); }}><Icon n="plus" />Add a player</button> : <p class="tip centre">20 players is the most for one phone.</p>}
  </Page>;
}

export function Cats() {
  const s = useStore(), { cats, rules } = s.settings, all = categories(s), going = s.match.played > 0, pool = playable(s), pick = (c: string[]) => setting({ cats: c }), pairs = rules.mode === 'undercover';
  const count = (id: string) => playable(s, [id]).length;
  return <Page title="Choose words" foot={<>{!pool.length && <p class="warn centre" role="alert">{cats.length ? 'Nothing matches your difficulty here. Choose another category.' : 'Choose at least one category.'}</p>}
    {going ? <Btn class="wide" disabled={!pool.length} onClick={deal}>Start next round</Btn> : <Btn class="wide" disabled={!pool.length} onClick={back}>Use {plural(pool.length, pairs ? 'pair' : 'word')}</Btn>}</>}>
    <div class="three"><Btn kind="quiet" onClick={() => pick(all.map(c => c.id))}>All</Btn><Btn kind="quiet" onClick={() => pick([])}>None</Btn><Btn kind="quiet" icon="dice" onClick={() => { const ok = all.filter(c => count(c.id) && !(cats.length === 1 && cats[0] === c.id)); if (ok.length) pick([ok[Math.floor(Math.random() * ok.length)].id]); }}>Random</Btn></div>
    <div class="tiles">{all.map(c => { const on = cats.includes(c.id), n = count(c.id); return <button type="button" class="tile" key={c.id} aria-pressed={on} onClick={() => pick(on ? cats.filter(x => x !== c.id) : [...cats, c.id])}>
      <CatArt art={c.art} colour={c.colour} /><span class="tile-text"><b>{c.name}</b><small>{plural(n, pairs ? 'pair' : 'word')}</small></span>{on && <span class="tick"><Icon n="check" s={20} w={4} /></span>}</button>; })}</div>
  </Page>;
}

const STEPS: [string, string, string][] = [
  ['eye', 'Look at your card', 'Pass the phone round. Everyone sees the same secret word, except the imposter.'],
  ['people', 'Give one clue each', 'One word only. Do not say, spell or translate the secret word, and do not copy a clue.'],
  ['search', 'Find the imposter', 'Talk it through, then vote for the player whose clues did not quite fit. If you are wrong, carry on with more clues or reveal the imposter.'],
  ['q', 'One last chance', 'If the imposter is caught, they can still win by guessing the secret word.'],
];
export const How = () => <Page title="How to play" foot={<Btn class="wide" onClick={deal}>Quick play</Btn>}>
  <ol class="steps">{STEPS.map(([i, t, d]) => <li key={t}><i><Icon n={i} s={28} /></i><p><b>{t}</b><br />{d}</p></li>)}</ol>
  <section class="example"><h2>A quick example</h2><p>The secret word is <b>Ramadan</b>. The clues are: hungry, moon, dates, night, food, taraweeh. Whose clue sounded like a guess?</p></section>
  <section class="modes"><h2>Three ways to play</h2>{MODES.map(m => <p key={m[0]}><b>{m[1]}{m[0] === 'hint' ? ' Mode' : ''}</b><br />{m[2]}{m[0] === 'undercover' && ' There is no last guess. Find the player with the different word to win.'}</p>)}</section>
  <section class="modes"><h2>More than one imposter</h2><p>The group must catch every imposter. If even one gets away, the imposters win.</p></section>
  <p class="manners">{MANNERS}</p>
</Page>;
