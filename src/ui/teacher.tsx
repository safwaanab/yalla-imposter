import { useState } from 'preact/hooks';
import { download, TRIAL } from '../device';
import { exportBank, LIMITS, newId, parseBank, parseLines } from '../engine/bankfile';
import type { CustomCategory, Difficulty, Pair, Word } from '../engine/types';
import { back, go } from '../nav';
import { categories, get, isPair, library, set, setting, useStore } from '../store';
import { Ask, Btn, Icon, LevelPick, LEVELS, Page, Seg, Sheet, Switch } from './bits';

const num = (n: number, one: string) => `${n} ${n === 1 ? one : one + 's'}`;
const saveCat = (c: CustomCategory) => set({ custom: get().custom.some(x => x.id === c.id) ? get().custom.map(x => (x.id === c.id ? c : x)) : [...get().custom, c] });

export function Teacher() {
  const s = useStore(), [said, say] = useState<{ ok: boolean; text: string } | null>(null), [ask, setAsk] = useState(false);
  const load = async (f: File | undefined) => {
    if (!f) return; if (f.size > 1_000_000) return say({ ok: false, text: 'That file is too big to be a word bank.' });
    const r = parseBank(await f.text()); if ('error' in r) return say({ ok: false, text: r.error });
    set({ custom: [...s.custom, ...r.categories] }); setting({ cats: [...s.settings.cats, ...r.categories.map(c => c.id)] });
    say({ ok: true, text: `Added ${num(r.categories.reduce((t, c) => t + c.words.length, 0), 'word')} and ${num(r.categories.reduce((t, c) => t + c.pairs.length, 0), 'pair')} in ${r.categories.length === 1 ? r.categories[0].name : `${r.categories.length} categories`}.` });
  };
  const add = () => { const c: CustomCategory = { id: newId('c'), name: '', words: [], pairs: [] }; saveCat(c); setting({ cats: [...get().settings.cats, c.id] }); go('mycat:' + c.id); };
  return <Page title="Teacher tools">
    {said && <p class={`say ${said.ok ? '' : 'bad'}`} role="status">{said.text}</p>}
    <button type="button" class="row-link solid" onClick={() => go('bank')}><Icon n="book" /><span>Word bank<small>See, search and switch off built-in words</small></span><Icon n="next" s={20} /></button>
    <section class="block"><h2>My categories</h2>
      {s.custom.length ? <ul class="mine">{s.custom.map(c => <li key={c.id}><button type="button" class="row-link" onClick={() => go('mycat:' + c.id)}><span>{c.name || 'Untitled category'}<small>{num(c.words.length, 'word')}, {num(c.pairs.length, 'pair')}</small></span><Icon n="next" s={20} /></button></li>)}</ul> : <p class="empty">Nothing here yet. Make a category for this week’s lesson and paste your words in.</p>}
      <Btn icon="plus" onClick={add}>New category</Btn></section>
    <section class="block"><h2>Share word banks</h2><p>Save your categories as a file, or load one from another teacher.</p>
      {TRIAL ? <p class="tip">Files work in the installed game, not in this preview.</p> : <div class="two"><Btn kind="quiet" icon="install" disabled={!s.custom.length} onClick={() => { download('yalla-imposter-words.json', exportBank(s.custom), 'application/json'); say({ ok: true, text: 'Saved as yalla-imposter-words.json.' }); }}>Export</Btn>
        <label class="btn quiet filepick"><Icon n="upload" s={22} /><span>Import</span><input type="file" accept=".json,application/json" aria-label="Import a word bank file" onChange={e => { void load(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></label></div>}</section>
    <section class="block"><h2>Used words</h2><p>{s.used.length ? `${s.used.length} used so far. They will not come up again until the rest have been played.` : 'No words have been used yet.'}</p><Btn kind="quiet" icon="undo" disabled={!s.used.length} onClick={() => setAsk(true)}>Reset used words</Btn></section>
    {ask && <Ask title="Reset used words?" text="Words you have already played can come up again straight away." yes="Reset" onNo={() => setAsk(false)} onYes={() => { set({ used: [] }); setAsk(false); say({ ok: true, text: 'Used words have been reset.' }); }} />}
  </Page>;
}

export function Bank() {
  const s = useStore(), all = categories(s), [kind, setKind] = useState<'words' | 'pairs'>('words'), [cat, setCat] = useState('all'), [levels, setLevels] = useState<Difficulty[]>(['easy', 'medium', 'hard']), [q, setQ] = useState(''), [open, setOpen] = useState<Word | Pair | null>(null);
  const lib = library(s), find = q.trim().toLowerCase(), from: (Word | Pair)[] = kind === 'words' ? lib.words : lib.pairs;
  const text = (e: Word | Pair) => (isPair(e) ? `${e.a} / ${e.b}` : (e as Word).word);
  const rows = from.filter(e => (cat === 'all' || e.category === cat) && levels.includes(e.difficulty) && (!find || text(e).toLowerCase().includes(find)));
  const flip = (id: string, on: boolean) => set({ off: on ? get().off.filter(x => x !== id) : [...get().off, id] }), offHere = rows.filter(r => s.off.includes(r.id)).length;
  return <Page title="Word bank">
    <Seg label="Show" options={[['words', `Words (${lib.words.length})`], ['pairs', `Pairs (${lib.pairs.length})`]]} value={kind} onPick={setKind} />
    <div class="field"><label for="bank-cat"><b>Category</b></label><select id="bank-cat" value={cat} onChange={e => setCat(e.currentTarget.value)}><option value="all">All categories</option>{all.map(c => <option key={c.id} value={c.id}>{c.name || 'Untitled category'}</option>)}</select></div>
    <LevelPick value={levels} set={setLevels} />
    <label class="search"><Icon n="search" /><input type="search" value={q} placeholder="Search" aria-label="Search words" onInput={e => setQ(e.currentTarget.value)} /></label>
    <p class="muted" role="status">{rows.length} shown{offHere ? `, ${offHere} switched off` : ''}. Tap one for details.</p>
    {rows.length ? <ul class="cards">{rows.map(e => <li key={e.id} class={s.off.includes(e.id) ? 'off' : ''}><button type="button" onClick={() => setOpen(e)}><span><b>{text(e)}</b></span><small>{LEVELS.find(l => l[0] === e.difficulty)![1]}</small></button><Switch label={`Use ${text(e)}`} on={!s.off.includes(e.id)} set={v => flip(e.id, v)} /></li>)}</ul> : <p class="empty">Nothing matches. Try another category, difficulty or spelling.</p>}
    {open && <Sheet title={text(open)} onClose={() => setOpen(null)}><p class="muted">{all.find(c => c.id === open.category)?.name}, {open.difficulty}</p>
      {isPair(open) ? <p>In Undercover, either word can be the one most players get.</p> : <><p><b>Hint</b><br />{(open as Word).hint || 'No hint. The imposter sees the category instead.'}</p>{(open as Word).discussionPrompt && <p><b>Talk about it</b><br />{(open as Word).discussionPrompt}</p>}{(open as Word).source && <p class="muted">Related source: {(open as Word).source}</p>}</>}
      <Switch label="Use in games" on={!s.off.includes(open.id)} set={v => flip(open.id, v)} /></Sheet>}
  </Page>;
}

type Draft = { kind: 'word'; id?: string; word: string; hint: string; prompt: string; level: Difficulty } | { kind: 'pair'; id?: string; a: string; b: string; level: Difficulty };
export function MyCategory({ id }: { id: string }) {
  const s = useStore(), c = s.custom.find(x => x.id === id), [draft, setDraft] = useState<Draft | null>(null), [paste, setPaste] = useState<string | null>(null), [ask, setAsk] = useState(false), [err, setErr] = useState('');
  if (!c) return <Page title="Category"><p class="empty">This category has been deleted.</p><Btn onClick={back}>Back to teacher tools</Btn></Page>;
  const has = (w: string, not?: string) => c.words.some(x => x.id !== not && x.word.toLowerCase() === w.trim().toLowerCase());
  const save = () => {
    if (!draft) return;
    if (draft.kind === 'word') {
      const word = draft.word.trim(); if (!word) return setErr('Type a word first.'); if (has(word, draft.id)) return setErr('That word is already in this category.');
      const w: Word = { id: draft.id ?? newId('w'), word, hint: draft.hint.trim(), discussionPrompt: draft.prompt.trim(), difficulty: draft.level, category: c.name };
      saveCat({ ...c, words: draft.id ? c.words.map(x => (x.id === draft.id ? w : x)) : [...c.words, w] });
    } else {
      const a = draft.a.trim(), b = draft.b.trim(); if (!a || !b) return setErr('Type both words.'); if (a.toLowerCase() === b.toLowerCase()) return setErr('The two words must be different.');
      const p: Pair = { id: draft.id ?? newId('p'), a, b, difficulty: draft.level, category: c.name };
      saveCat({ ...c, pairs: draft.id ? c.pairs.map(x => (x.id === draft.id ? p : x)) : [...c.pairs, p] });
    }
    setDraft(null); setErr('');
  };
  const remove = () => { if (draft?.id) saveCat({ ...c, words: c.words.filter(w => w.id !== draft.id), pairs: c.pairs.filter(p => p.id !== draft.id) }); setDraft(null); };
  const addAll = () => { const found = parseLines(paste ?? '').filter(x => !has(x.word)); if (!found.length) return setErr('No new words found. Put one word on each line.'); saveCat({ ...c, words: [...c.words, ...found.map(({ word, hint }): Word => ({ id: newId('w'), word, hint, discussionPrompt: '', difficulty: 'easy', category: c.name }))].slice(0, LIMITS.perCategory) }); setPaste(null); setErr(''); };
  const newWord = (): Draft => ({ kind: 'word', word: '', hint: '', prompt: '', level: 'easy' }), found = paste === null ? 0 : parseLines(paste).filter(x => !has(x.word)).length;
  return <Page title={c.name || 'New category'} foot={<Btn class="wide" onClick={back}>Done</Btn>}>
    <div class="field form"><label for="cat-name"><b>Category name</b></label><input id="cat-name" type="text" value={c.name} maxLength={LIMITS.name} placeholder="Week 3: Kinship" autocomplete="off" onInput={e => saveCat({ ...c, name: e.currentTarget.value })} /></div>
    <section class="block"><h2>Words ({c.words.length})</h2>
      {c.words.length ? <ul class="cards">{c.words.map(w => <li key={w.id}><button type="button" onClick={() => { setErr(''); setDraft({ kind: 'word', id: w.id, word: w.word, hint: w.hint, prompt: w.discussionPrompt, level: w.difficulty }); }}><span><b>{w.word}</b><small>{w.hint || 'No hint yet'}</small></span><Icon n="edit" s={20} /></button></li>)}</ul> : <p class="empty">No words yet. Paste a list, or add them one at a time.</p>}
      <div class="two"><Btn icon="plus" onClick={() => { setErr(''); setDraft(newWord()); }}>Add word</Btn><Btn kind="quiet" onClick={() => { setErr(''); setPaste(''); }}>Paste a list</Btn></div></section>
    <section class="block"><h2>Undercover pairs ({c.pairs.length})</h2>
      {c.pairs.length ? <ul class="cards">{c.pairs.map(p => <li key={p.id}><button type="button" onClick={() => { setErr(''); setDraft({ kind: 'pair', id: p.id, a: p.a, b: p.b, level: p.difficulty }); }}><span><b>{p.a} / {p.b}</b></span><Icon n="edit" s={20} /></button></li>)}</ul> : <p class="empty">Pairs are for Undercover. Choose two words that share some clues, such as Suhoor and Iftar.</p>}
      <Btn icon="plus" onClick={() => { setErr(''); setDraft({ kind: 'pair', a: '', b: '', level: 'easy' }); }}>Add pair</Btn></section>
    <Btn kind="link" onClick={() => setAsk(true)}>Delete this category</Btn>
    {draft && <Sheet title={`${draft.id ? 'Edit' : 'Add'} ${draft.kind}`} onClose={() => setDraft(null)}><form class="form" onSubmit={e => { e.preventDefault(); save(); }}>
      {draft.kind === 'word' ? <><label><b>Word</b><input type="text" value={draft.word} maxLength={LIMITS.word} autocomplete="off" onInput={e => setDraft({ ...draft, word: e.currentTarget.value })} /></label>
        <label><b>Hint for the imposter</b><small>Optional. Keep it indirect. If it is blank, they see the category.</small><input type="text" value={draft.hint} maxLength={LIMITS.hint} autocomplete="off" onInput={e => setDraft({ ...draft, hint: e.currentTarget.value })} /></label>
        <label><b>Question for afterwards</b><small>Optional</small><input type="text" value={draft.prompt} maxLength={200} autocomplete="off" onInput={e => setDraft({ ...draft, prompt: e.currentTarget.value })} /></label></>
        : <><label><b>First word</b><input type="text" value={draft.a} maxLength={LIMITS.word} autocomplete="off" onInput={e => setDraft({ ...draft, a: e.currentTarget.value })} /></label><label><b>Second word</b><input type="text" value={draft.b} maxLength={LIMITS.word} autocomplete="off" onInput={e => setDraft({ ...draft, b: e.currentTarget.value })} /></label></>}
      <Seg label="Difficulty" options={LEVELS} value={draft.level} onPick={level => setDraft({ ...draft, level })} />
      {err && <p class="warn" role="alert">{err}</p>}<div class={draft.id ? 'two' : ''}>{draft.id && <Btn kind="coral" icon="bin" onClick={remove}>Remove</Btn>}<Btn class="full" type="submit">Save</Btn></div></form></Sheet>}
    {paste !== null && <Sheet title="Paste a list" onClose={() => setPaste(null)}><div class="form"><label><b>One word on each line</b><small>To add a hint, put a | after the word.</small><textarea rows={7} value={paste} placeholder={'Silat ar-rahm | Something that needs effort\nCousins\nForgiveness'} onInput={e => setPaste(e.currentTarget.value)} /></label>{err && <p class="warn" role="alert">{err}</p>}<Btn onClick={addAll}>{found ? `Add ${num(found, 'word')}` : 'Add words'}</Btn></div></Sheet>}
    {ask && <Ask title="Delete this category?" text={`${c.name || 'This category'} and its ${num(c.words.length, 'word')} will be removed from this device. This cannot be undone.`} yes="Delete" onNo={() => setAsk(false)} onYes={() => { set({ custom: get().custom.filter(x => x.id !== c.id) }); setting({ cats: get().settings.cats.filter(x => x !== c.id) }); back(); }} />}
  </Page>;
}
