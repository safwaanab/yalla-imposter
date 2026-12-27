import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { buzz, keepAwake, play } from '../device';
import { canCarryOn, cardFor, caught, isPrivate, nameOf, need, speaker, timeLeft, type Card } from '../engine/game';
import type { Match, Round } from '../engine/types';
import { go, guard } from '../nav';
import { dispatch, getMatch, setMatch, setting, shown, useStore } from '../store';
import { Btn, FitText, IconBtn, LineUp, Sheet, Suspect, useSettled } from './bits';
import { MANNERS } from './menu';
import { ARCH, ARCH_WIDE } from './art';
import { Result } from './result';

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** What the hidden player is called in this mode. */
export const roleName = (r: Round, n = 1) => (r.rules.mode === 'undercover' ? 'undercover player' : n > 1 ? 'imposters' : 'imposter');

export function Game() {
  const s = useStore(), m = shown(s.match), r = m.round, [leave, setLeave] = useState(false), [covered, setCovered] = useState(false);
  const priv = !!r && isPrivate(r);
  useEffect(() => { keepAwake(true); return () => keepAwake(false); }, []);
  // Leaving the app hides everything private at once and pauses the timer.
  useEffect(() => {
    const away = () => { const g = getMatch().round; if (!g) return; if (isPrivate(g)) setCovered(true); if (document.hidden) dispatch({ t: 'pause', now: Date.now() }); };
    const vis = () => { if (document.hidden) away(); };
    addEventListener('blur', away); addEventListener('pagehide', away); document.addEventListener('visibilitychange', vis);
    return () => { removeEventListener('blur', away); removeEventListener('pagehide', away); document.removeEventListener('visibilitychange', vis); };
  }, []);
  useLayoutEffect(() => {
    if (r?.phase === 'result') { guard.back = () => { go('home'); return true; }; } else guard.back = () => { setLeave(x => !x); return true; };
    return () => { guard.back = null; };
  }, [r?.phase === 'result']);
  useEffect(() => { if (!r) go('home', true); }, [!r]);
  if (!r) return null;
  if (r.phase === 'result') return <Result m={m} />;
  const hidden = priv && covered, menu = () => setLeave(true), p = { m, r, menu };
  const screen = () => {
    switch (r.phase) {
      case 'pass': case 'ballotPass': return <Pass key={r.phase + r.seat + r.ballotNo} {...p} />;
      case 'card': return <Reveal key={r.seat} {...p} hidden={hidden || leave} />;
      case 'ballot': return <Ballot key={r.seat + '-' + r.ballotNo} {...p} />;
      case 'ready': return <Ready {...p} />;
      case 'clues': return <Clues {...p} />;
      case 'discuss': return <Discuss {...p} />;
      case 'vote': return <Vote {...p} />;
      case 'tie': return <Tie key={r.ballotNo} {...p} />;
      case 'verdict': return <Verdict {...p} />;
      case 'guess': return <Guess {...p} />;
    }
  };
  return <>
    {hidden ? <main class="game cover"><div class="mid"><Suspect mood="shut" /><h1>Everything is hidden</h1><p>Give the phone to {m.players[r.seat].name} before you carry on.</p></div><div class="acts"><Btn class="wide" onClick={() => setCovered(false)}>Carry on</Btn></div></main> : screen()}
    {leave && <Sheet title="Leave this round?" onClose={() => setLeave(false)}><p>This round will end without a result.{m.played > 1 ? ' Scores from earlier rounds are kept.' : ''}</p><div class="stack-btns"><Btn onClick={() => setLeave(false)}>Keep playing</Btn><Btn kind="coral" onClick={() => { setMatch({ ...getMatch(), round: null, played: Math.max(0, m.played - 1) }); go('home'); }}>Leave round</Btn></div></Sheet>}
  </>;
}

type P = { m: Match; r: Round; menu: () => void };
/** Every play screen: a strip on top, the thing to look at in the middle, buttons at the thumb. */
const Frame = ({ strip, menu, children, acts, cls = '' }: { strip?: ComponentChildren; menu: () => void; children: ComponentChildren; acts: ComponentChildren; cls?: string }) =>
  <main class={`game ${cls}`}><header class="strip"><div>{strip}</div><IconBtn n="close" label="Leave this round" onClick={menu} /></header><div class="mid">{children}</div><div class="acts">{acts}</div></main>;
const Progress = ({ at, of }: { at: number; of: number }) => <><b>Player {at + 1} of {of}</b><span class="prog" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} class={i < at ? 'done' : i === at ? 'now' : ''} />)}</span></>;

function Pass({ m, r, menu }: P) {
  const p = m.players[r.seat], ballot = r.phase === 'ballotPass', ok = useSettled('pass' + r.phase + r.seat);
  return <Frame cls="pass" menu={menu} strip={<Progress at={r.seat} of={m.players.length} />} acts={<Btn class="wide wait" disabled={!ok} onClick={() => dispatch({ t: 'take', seat: r.seat })}>{ballot ? 'I’m ready to vote' : 'I’m ready'}</Btn>}>
    <Suspect mood="shut" /><div class="pass-text"><p>{ballot ? (r.ballotNo > 1 ? 'Vote again. Pass the phone to' : 'Secret vote. Pass the phone to') : 'Pass the phone to'}</p><h1><FitText text={p.name} max={1} cap={76} /></h1><p class="muted">Make sure nobody else is looking.</p></div></Frame>;
}

/** Hold to look, let go to hide. The secret is only in the page while the card is face up. */
function Reveal({ m, r, menu, hidden }: P & { hidden: boolean }) {
  const s = useStore().settings, p = m.players[r.seat], [up, setUp] = useState(false), [nudge, setNudge] = useState(false), since = useRef(0), held = useRef(false), tap = s.tapReveal, ok = useSettled('look' + r.seat);
  const show = () => { if (hidden || since.current) return; since.current = Date.now(); setUp(true); setNudge(false); play('flip'); buzz(12); };
  const hide = () => {
    if (!since.current) return; const long = Date.now() - since.current; since.current = 0; held.current = false; setUp(false);
    if (long >= 350) dispatch({ t: 'viewed' }); else setNudge(true);
  };
  useEffect(() => { if (hidden) { since.current = 0; held.current = false; setUp(false); } }, [hidden]);
  useEffect(() => {
    const stop = () => { since.current = 0; held.current = false; setUp(false); };
    const vis = () => { if (document.hidden) stop(); };
    addEventListener('blur', stop); addEventListener('pagehide', stop); document.addEventListener('visibilitychange', vis);
    return () => { removeEventListener('blur', stop); removeEventListener('pagehide', stop); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const open = up && !hidden, card: Card | null = open ? cardFor(m, p.id) : null;
  const label = tap ? (open ? 'Tap to hide' : 'Tap to reveal') : open ? 'Let go to hide' : 'Hold to reveal';
  const on = tap ? { onClick: () => (since.current ? hide() : show()) } : {
    onPointerDown: (e: PointerEvent) => { if (e.button) return; try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* still works */ } held.current = true; show(); },
    onPointerUp: hide, onPointerCancel: hide, onLostPointerCapture: hide,
    onKeyDown: (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) show(); } }, onKeyUp: (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hide(); } },
    // Screen readers send a click with no pointer, so it toggles instead.
    onClick: (e: MouseEvent) => { if (e.detail === 0 && !held.current) (since.current ? hide : show)(); },
  };
  return <Frame cls="look" menu={menu} strip={<Progress at={r.seat} of={m.players.length} />} acts={<>
    <Btn class="wide" disabled={!r.viewed || open} onClick={() => dispatch({ t: 'next', seat: r.seat })}>Hide &amp; pass</Btn>
    <Btn kind="link" class="wait" disabled={open || !ok} onClick={() => setting({ tapReveal: !tap })}>{tap ? 'Hold to reveal instead' : 'Tap to reveal instead'}</Btn></>}>
    <button type="button" class={`mcard ${open ? 'up' : ''}`} aria-label={open ? undefined : `${label}. Card for ${p.name}.`} onContextMenu={e => e.preventDefault()} {...(on as any)}>
      <span class="mcard-in"><span class="face backside"><CardShape /><span class="qm" aria-hidden="true">?</span><span class="card-name">{p.name}</span><span class="card-do">{nudge && !tap ? 'Keep holding' : r.viewed ? 'Look again if you need to' : label}</span></span>
        <span class="face front"><CardShape front />{card && <span class="secret" aria-live="polite"><span class="s-top">{card.top}</span><FitText text={card.big} max={0.62} cap={64} /><span class="s-note">{card.note}</span><span class="s-cat">{card.category ? `Category: ${card.category}` : '\u00a0'}</span></span>}</span></span>
    </button></Frame>;
}
const CardShape = ({ front }: { front?: boolean }) => <>{[ARCH, ARCH_WIDE].map((d, i) => <svg key={i} class={`shape ${i ? 'flat' : 'tall'}`} viewBox="7 6 86 134" preserveAspectRatio="none" aria-hidden="true">
  <defs><pattern id={`arches${i}`} width={i ? 7 : 12} height="14" patternUnits="userSpaceOnUse"><path d="M1 14V8Q1 4.500 6 2Q11 4.500 11 8V14M4 14V9Q4 7.500 6 6Q8 7.500 8 9V14" transform={i ? 'scale(.58 1)' : undefined} fill="none" stroke="#0B8A6A" stroke-width="1" /></pattern></defs>
  <path d={d} transform="translate(0 5)" fill={front ? '#C9BDA6' : '#0B8A6A'} /><path d={d} fill={front ? '#FFF9EF' : '#16C79A'} />{!front && <path d={d} fill={`url(#arches${i})`} opacity=".5" />}</svg>)}</>;

function Ready({ m, r, menu }: P) {
  const who = nameOf(m, r.starter), under = r.rules.mode === 'undercover', n = r.imposters.length, ok = useSettled('ready');
  return <Frame cls="ready" menu={menu} strip={<b>Everyone ready?</b>} acts={<Btn class="wide wait" disabled={!ok} onClick={() => dispatch({ t: 'start', now: Date.now() })}>Start the clues</Btn>}>
    <LineUp /><div class="starts"><FitText text={`${who} starts!`} max={0.9} cap={88} /></div>
    <p class="rule">One word each. Do not say the secret word.{!under && n > 1 ? ` There are ${n} imposters.` : under ? ' One player has a different word. It could be you.' : ''}</p><p class="manners">{MANNERS}</p></Frame>;
}

/** The time left, re-read from the clock so it stays right however busy the phone is. */
function useTimer(r: Round) {
  const t = r.timer, [, tick] = useState(0), last = useRef(-1), left = t ? timeLeft(t, Date.now()) : 0, secs = Math.ceil(left / 1000), on = !!t && t.at !== null;
  useEffect(() => { if (!on || secs <= 0) return; const id = setInterval(() => tick(n => n + 1), 200); return () => clearInterval(id); }, [on, secs <= 0]);
  useEffect(() => {
    if (!on || last.current === secs) return; const was = last.current; last.current = secs;
    if (secs > 0 && secs <= 5) play('tick'); if (secs === 0 && was > 0) { play('end'); buzz([90, 60, 90, 60, 200]); }
  }, [secs, on]);
  return { has: !!t, on, secs, out: !!t && secs <= 0, text: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, frac: t ? Math.min(1, left / (r.rules.timer * 1000)) : 0 };
}
type T = ReturnType<typeof useTimer>;
const Clock = ({ t }: { t: T }) => !t.has ? null : <div class={`clock ${t.out ? 'out' : t.secs <= 10 ? 'low' : ''} ${t.on || t.out ? '' : 'paused'}`} role="timer" aria-label={t.out ? 'Time is up' : `${t.text} left`}><b>{t.out ? 'Time’s up!' : t.text}</b><i style={{ transform: `scaleX(${t.frac})` }} /></div>;
const TimeBtns = ({ t }: { t: T }) => !t.has ? null : t.out ? <Btn kind="quiet" icon="plus" onClick={() => dispatch({ t: 'addTime', now: Date.now(), ms: 60000 })}>1 minute</Btn>
  : <Btn kind="quiet" icon={t.on ? 'pause' : 'play'} onClick={() => dispatch({ t: t.on ? 'pause' : 'resume', now: Date.now() })}>{t.on ? 'Pause' : 'Resume'}</Btn>;

function Clues({ m, r, menu }: P) {
  const t = useTimer(r), now = speaker(m)!, after = speaker(m, 1), free = r.rules.freeFlow, ok = useSettled(`c${r.clueRound}-${r.turn}`, 350);
  return <Frame cls="clues" menu={menu} strip={<b>Clue round {r.clueRound}{r.rules.rounds && r.clueRound <= r.rules.rounds ? ` of ${r.rules.rounds}` : ''}</b>} acts={<>
    {free ? <Btn class="wide" onClick={() => dispatch({ t: 'endClues' })}>End clue round</Btn> : <Btn class="wide wait" disabled={!ok} onClick={() => dispatch({ t: 'turn', turn: r.turn })}>{after ? 'Next player' : 'Finish clue round'}</Btn>}
    <div class="trio"><TimeBtns t={t} />{!free && after && <Btn kind="quiet" onClick={() => dispatch({ t: 'endClues' })}>End round</Btn>}<Btn kind="quiet" onClick={() => dispatch({ t: 'vote' })}>Vote</Btn></div></>}>
    <Clock t={t} />
    {free ? <div class="turn"><p>One word each, starting with</p><FitText text={nameOf(m, r.starter)} max={0.8} cap={110} /><p>Then go round the group.</p></div>
      : <div class="turn" key={r.turn} aria-live="polite"><p>Give one clue</p><FitText text={now.name} max={0.8} cap={120} /><p>{after ? <>Next: <b>{after.name}</b></> : 'Last clue of this round'}</p></div>}</Frame>;
}

const PROMPTS = ['Which clue sounded unusual?', 'Did anyone copy somebody else’s idea?', 'Which clues seemed connected?', 'Could the same clue mean something different?'];
function Discuss({ m, r, menu }: P) {
  const t = useTimer(r), more = r.rules.rounds === 0 || r.clueRound < r.rules.rounds, [i, setI] = useState((r.no + r.clueRound) % PROMPTS.length), ok = useSettled('d' + r.clueRound);
  const again = () => dispatch({ t: 'moreClues' }), vote = () => dispatch({ t: 'vote' }), n = m.round!.imposters.length;
  return <Frame cls="discuss" menu={menu} strip={<b>{more ? `Clue round ${r.clueRound} done` : 'Talk it through'}</b>} acts={<>
    {more ? <Btn class="wide wait" disabled={!ok} onClick={again}>Start clue round {r.clueRound + 1}</Btn> : <Btn class="wide wait" disabled={!ok} onClick={vote}>Go to voting</Btn>}
    <div class="trio"><TimeBtns t={t} />{more ? <Btn kind="quiet" onClick={vote}>Vote now</Btn> : <Btn kind="quiet" onClick={again}>More clues</Btn>}</div></>}>
    <Clock t={t} /><h1 class="ask-who">{r.rules.mode === 'undercover' ? 'Who do you think has the different word?' : n > 1 ? 'Who do you think the imposters are?' : 'Who do you think is the imposter?'}</h1>
    <button type="button" class="prompt" onClick={() => setI((i + 1) % PROMPTS.length)}><span aria-live="polite">{PROMPTS[i]}</span><small>Tap for another question</small></button></Frame>;
}

/** The players to choose from. Names already ruled out stay in place, crossed out, so nobody wonders where they went. */
const Pick = ({ m, ids, chosen, set, max }: { m: Match; ids: string[]; chosen: string[]; set: (v: string[]) => void; max: number }) => {
  const { out, known, rules } = m.round!, why = (id: string) => (out.includes(id) ? (rules.mode === 'undercover' ? 'not the different word' : 'not the imposter') : known.includes(id) ? 'already caught' : '');
  return <div class={`pick n${ids.length > 12 ? 'many' : ids.length > 8 ? 'some' : 'few'}`} role="group" aria-label="Players">{ids.map(id => { const on = chosen.includes(id), no = why(id); return <button type="button" key={id} class={out.includes(id) ? 'out' : no ? 'known' : ''} disabled={!!no} aria-label={no ? `${nameOf(m, id)}, ${no}` : undefined} aria-pressed={no ? undefined : on} onClick={() => { play('tap'); set(on ? chosen.filter(x => x !== id) : max === 1 ? [id] : chosen.length < max ? [...chosen, id] : [...chosen.slice(1), id]); }}><span>{nameOf(m, id)}</span>{known.includes(id) && <small>Caught</small>}</button>; })}</div>;
};

function Vote({ m, r, menu }: P) {
  const n = need(r), [ids, set] = useState<string[]>([]);
  return <Frame cls="vote" menu={menu} strip={<b>Quick vote</b>} acts={<Btn kind="gold" class="wide" disabled={ids.length !== n} onClick={() => dispatch({ t: 'accuse', ids })}>{ids.length === n ? `Accuse ${list(ids.map(i => nameOf(m, i)))}` : n > 1 ? `Pick ${n - ids.length} more` : 'Pick a player'}</Btn>}>
    <h1>Three, two, one, point!</h1><p>{n > 1 ? `Tap the ${n} players with the most fingers on them. You must catch all ${n} to win.` : 'Tap the player with the most fingers on them.'}</p>
    <Pick m={m} ids={m.players.map(p => p.id)} chosen={ids} set={set} max={n} /></Frame>;
}
function Ballot({ m, r, menu }: P) {
  const me = m.players[r.seat], [ids, set] = useState<string[]>([]), ok = useSettled('b' + r.seat + r.ballotNo), n = need(r);
  return <Frame cls="vote" menu={menu} strip={<Progress at={r.seat} of={m.players.length} />} acts={<Btn class="wide" disabled={!ids.length || !ok} onClick={() => dispatch({ t: 'cast', seat: r.seat, target: ids[0] })}>{ids.length ? 'Lock in my vote' : 'Choose one player'}</Btn>}>
    <h1>{me.name}, who do you suspect?</h1><p>{r.ballotNo > 1 ? 'Runoff: choose between the tied players.' : n > 1 ? `Vote for one player. The ${n} with the most votes are accused, and you must catch all ${n} to win.` : 'Your vote is secret.'}</p>
    <Pick m={m} ids={(r.ballotNo > 1 ? r.candidates : m.players.map(p => p.id)).filter(id => id !== me.id)} chosen={ids} set={set} max={1} /></Frame>;
}
function Tie({ m, r, menu }: P) {
  const [choose, setChoose] = useState(false), [ids, set] = useState<string[]>([]), k = need(r), names = list(r.tied.map(i => nameOf(m, i))), sure = r.settled.filter(i => !r.known.includes(i));
  return <Frame cls="vote" menu={menu} strip={<b>Votes are in</b>} acts={choose ? <><Btn kind="gold" class="wide" disabled={ids.length !== k} onClick={() => dispatch({ t: 'decide', ids })}>{ids.length === k ? `Accuse ${list(ids.map(i => nameOf(m, i)))}` : `Pick ${k - ids.length}`}</Btn><Btn kind="link" onClick={() => setChoose(false)}>Go back</Btn></>
    : <><Btn class="wide" onClick={() => dispatch({ t: 'runoff' })}>Vote again</Btn><Btn kind="quiet" class="full" onClick={() => setChoose(true)}>Teacher decides</Btn></>}>
    <h1>It’s a tie!</h1><p>{sure.length ? `${list(sure.map(i => nameOf(m, i)))} will be accused. ` : ''}{choose ? `Choose ${k} of the tied players.` : `${names} have the same number of votes.${sure.length || k > 1 ? ` ${k} more to choose.` : ''}`}</p>
    {choose ? <Pick m={m} ids={r.tied} chosen={ids} set={set} max={k} /> : <div class="duel">{r.tied.slice(0, 4).map((id, i) => <Suspect key={id} look={[i % 2 ? -1 : 1, 0]} />)}</div>}</Frame>;
}

function Verdict({ m, r, menu }: P) {
  const reduced = useStore().settings.reduced, [step, setStep] = useState<'wait' | 'drum' | 'shown'>('wait'), hit = caught(r), under = r.rules.mode === 'undercover', guess = hit.length > 0 && r.rules.finalGuess && !under, away = r.imposters.length - hit.length, more = canCarryOn(m), now = r.accused.filter(i => !r.known.includes(i));
  const go_ = () => { setStep('drum'); play('knock'); setTimeout(() => { setStep('shown'); play('reveal'); buzz(60); }, reduced ? 300 : 1100); }, ok = useSettled('v' + step, 700);
  return <Frame cls={`verdict ${step}`} menu={menu} strip={<b>The group accuses</b>} acts={step === 'shown' && away ? <>
      {more && <Btn class="wide wait" disabled={!ok} onClick={() => dispatch({ t: 'carryOn', now: Date.now() })}>Carry on playing</Btn>}
      <Btn kind={more ? 'quiet' : 'go'} class={more ? 'full wait' : 'wide wait'} disabled={!ok} onClick={() => dispatch({ t: 'reveal' })}>{under ? 'Reveal the different word' : away > 1 ? 'Reveal the imposters' : hit.length ? 'Reveal the other imposter' : 'Reveal the imposter'}</Btn></> : step === 'shown' ? <Btn class="wide wait" disabled={!ok} onClick={() => dispatch({ t: 'reveal' })}>{guess ? 'One last chance' : 'See the result'}</Btn> : <Btn kind="gold" class="wide" disabled={step === 'drum'} onClick={go_}>{step === 'drum' ? 'And the answer is…' : 'Reveal the truth'}</Btn>}>
    <div class={`accused k${Math.min(now.length, 4)}`} aria-live="polite">{now.map(id => { const yes = r.imposters.includes(id), open = step === 'shown'; return <div key={id} class={`who ${open ? (yes ? 'yes' : 'not') : ''}`}>
      <Suspect mood={open ? (yes ? 'sly' : 'plain') : 'shut'} look={open && yes ? [-0.6, -0.9] : [0, 0]} body={open ? (yes ? '#FFD447' : '#53B8FF') : '#16C79A'} edge={open ? (yes ? '#C79A12' : '#2480C4') : '#0B8A6A'} />
      <div><h1>{nameOf(m, id)}</h1><p>{!open ? '\u00a0' : yes ? (under ? 'had the different word!' : r.imposters.length > 1 ? 'is an imposter!' : 'is the imposter!') : under ? 'had the same word as most players.' : 'is not the imposter.'}</p></div></div>; })}</div>
  </Frame>;
}

function Guess({ m, r, menu }: P) {
  const [open, setOpen] = useState(false), who = caught(r).map(i => nameOf(m, i)), ok = useSettled('g' + open);
  return <Frame cls="guess" menu={menu} strip={<b>Last chance</b>} acts={!open ? <Btn kind="gold" class="wide wait" disabled={!ok} onClick={() => { setOpen(true); play('reveal'); }}>Show the secret word</Btn>
    : <div class="two"><Btn kind="coral" class="tall wait" disabled={!ok} icon="close" onClick={() => dispatch({ t: 'guess', right: false })}>Wrong</Btn><Btn class="tall wait" disabled={!ok} icon="check" onClick={() => dispatch({ t: 'guess', right: true })}>Right</Btn></div>}>
    {!open ? <><Suspect mood="sly" look={[0.3, -0.9]} body="#FFD447" edge="#C79A12" /><h1>{list(who)}, what is the secret word?</h1><p>Say one guess out loud. Only show the word after the guess.{who.length > 1 ? ' Agree on one answer.' : ''}</p></>
      : <><p>The secret word was</p><div class="word-out"><FitText text={r.secret.word} max={0.8} cap={90} /></div><h1>Was the guess right?</h1></>}</Frame>;
}
export { list };
