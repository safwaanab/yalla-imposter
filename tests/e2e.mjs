// Plays the built game in a real browser. Run: npm run build && npm run e2e
// Options: CHROME=path to a browser, SHOTS=folder for screenshots, and a word to run only matching tests.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const URL_ = 'http://localhost:4174/', SHOTS = process.env.SHOTS, only = process.argv[2] && new RegExp(process.argv[2], 'i');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4174', '--strictPort'], { stdio: 'ignore', detached: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }).catch(e => { process.kill(-server.pid); throw e; });
for (let i = 0; i < 50; i++) { try { await fetch(URL_); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
let failed = 0, passed = 0; const queue = [];
const size = (width, height) => ({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, acceptDownloads: true });
const PHONE = size(390, 844);

async function start(problems, contexts, opts = PHONE, init = {}, url = URL_) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(); contexts.push(ctx); page.setDefaultTimeout(7000);
  // A person cannot press Back twice in the same millisecond, so let each press land.
  const goBack = page.goBack.bind(page); page.goBack = async o => { const r = await goBack(o); await page.waitForTimeout(80); return r; };
  page.on('pageerror', e => problems.push('page error: ' + e.message)); page.on('console', m => m.type() === 'error' && problems.push('console: ' + m.text()));
  await page.addInitScript(s => { if (!localStorage.getItem('yalla-imposter:v1')) localStorage.setItem('yalla-imposter:v1', JSON.stringify(s)); }, { noticeSeen: true, ...init });
  await page.goto(url);
  const g = { ctx, page,
    tap: (name, exact = false) => page.getByRole('button', { name, exact }).first().click(),
    has: t => page.getByText(t).first().waitFor(), hidden: async t => assert.equal(await page.getByText(t).count(), 0, `"${t}" should not be on screen`),
    match: () => page.evaluate(() => JSON.parse(sessionStorage.getItem('yalla-imposter:game'))), saved: () => page.evaluate(() => JSON.parse(localStorage.getItem('yalla-imposter:v1'))),
    shot: async n => { if (SHOTS) { await page.waitForTimeout(420); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } },
    down: async () => { await page.locator('.mcard').hover(); await page.mouse.down(); }, up: () => page.mouse.up(),
    /** Anything cut off, covered or off the side of the screen. */
    layout: () => page.evaluate(() => {
      const bad = [], W = innerWidth, H = innerHeight, game = !!document.querySelector('.game');
      if (document.documentElement.scrollWidth > W + 1) bad.push(`page is ${document.documentElement.scrollWidth}px wide`);
      for (const e of document.querySelectorAll('button,h1,h2,p,b,input,select,summary,small,output')) {
        if (e.closest('.face,[hidden],.pick,.confetti,.logo') || e.querySelector('.logo') || !e.checkVisibility()) continue; const r = e.getBoundingClientRect(); if (!r.width) continue; const n = `${e.tagName} "${(e.innerText || e.getAttribute('aria-label') || '').slice(0, 30)}"`;
        if (r.left < -1 || r.right > W + 1) bad.push(n + ' off the side'); if (game && (r.top < -1 || r.bottom > H + 1)) bad.push(n + ' off the screen');
        if (e.scrollWidth > e.clientWidth + 2 && !e.closest('.res-top,.versus') && getComputedStyle(e).display !== 'inline' && !['INPUT', 'SELECT'].includes(e.tagName)) bad.push(n + ' text is cut off');
        if (e.tagName === 'BUTTON' && (r.height < 40 || r.width < 32)) bad.push(`${n} is only ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      if (game) { const mid = document.querySelector('.mid'), a = document.querySelector('.acts').getBoundingClientRect(), m = mid.getBoundingClientRect(); for (const c of mid.children) { const r = c.getBoundingClientRect(); if (r.height && (r.top < m.top - 3 || r.bottom > m.bottom + 12)) bad.push(`${c.className || c.tagName} spills out of the middle by ${Math.round(Math.max(m.top - r.top, r.bottom - m.bottom))}px`); } if (a.bottom > H + 1) bad.push('buttons off the bottom'); }
      for (const f of document.querySelectorAll('.fit>div')) { const t = f.firstChild; if (t?.nodeType !== 3) continue; for (const w of t.data.matchAll(/[^\s-]+/g)) { if (w[0].length > 13) continue; const r = document.createRange(); r.setStart(t, w.index); r.setEnd(t, w.index + w[0].length); if (new Set([...r.getClientRects()].map(b => Math.round(b.top))).size > 1) bad.push(`"${w[0]}" is split over two lines`); } }
      const card = document.querySelector('.up .secret'); if (card) { const box = card.closest('.face').getBoundingClientRect(); for (const c of card.children) { const r = c.getBoundingClientRect(); if (r.bottom > box.bottom - box.height * 0.05 || r.top < box.top) bad.push('card text spills: ' + c.className); if (c.className === 'fit' ? c.firstElementChild.offsetHeight > c.clientHeight + 2 : c.scrollHeight > c.clientHeight + 9) bad.push('card text cut: ' + c.className); } }
      return bad; }),
    look: async () => { await g.tap('I’m ready'); await g.down(); await page.waitForTimeout(420); const t = await page.locator('.secret').innerText(); await g.up(); return t; },
    pass: async () => { await page.getByRole('button', { name: 'Hide & pass' }).click(); },
    deal: async () => { const n = (await g.match()).players.length, seen = []; for (let i = 0; i < n; i++) { seen.push(await g.look()); await g.pass(); } await g.has('Everyone ready?'); return seen; },
    play: async () => { await g.tap('Set up a game'); await g.tap('Start game'); },
    toVote: async () => { await g.deal(); await g.tap('Start the clues'); await g.tap('Vote', true); },
    accuse: async ids => { const m = await g.match(); for (const id of ids) await page.locator('.pick button').nth(m.players.findIndex(p => p.id === id)).click(); await g.tap(/^Accuse/); await g.tap('Reveal the truth'); },
  };
  return g;
}
/** Tests are independent, so they queue up here and run a few at a time. */
const test = (name, fn) => { if (!only || only.test(name)) queue.push(async () => {
  const problems = [], contexts = [];
  try { await fn((...a) => start(problems, contexts, ...a)); assert.deepEqual(problems, [], 'browser errors'); passed++; console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 14).join('\n     ')); }
  for (const c of contexts) await c.close();
}); };
const withRules = (rules, rest = {}) => ({ settings: { rules, sound: true, ...rest } });
const others = m => m.players.map(p => p.id).filter(id => !m.round.imposters.includes(id));
const goodLayout = async (g, where) => { const b = await g.layout(); if (b.length) throw new Error(`${where}: ${b.join('; ')}`); };

test('classic: from home to result and straight into round two', async open => {
  const g = await open(); const t0 = Date.now(); await g.play(); await g.has('Pass the phone to'); assert.ok(Date.now() - t0 < 3000);
  const m = await g.match(), seen = await g.deal(); assert.equal(seen.filter(t => t.includes('imposter!')).length, 1); assert.equal(seen.filter(t => t.includes(m.round.secret.word)).length, 5); assert.ok(!seen.find(t => t.includes('imposter!')).includes(m.round.secret.word));
  await g.has(/starts!/); await g.tap('Start the clues'); for (let i = 0; i < 5; i++) await g.tap('Next player'); await g.tap('Finish clue round'); await g.tap('Start clue round 2'); await g.tap('End round'); await g.has('Who do you think is the imposter?'); await g.tap('Go to voting');
  await g.accuse(m.round.imposters); await g.has('is the imposter!'); await g.hidden(m.round.secret.word); await g.tap('One last chance'); await g.hidden(m.round.secret.word); await g.tap('Show the secret word'); await g.has(m.round.secret.word); await g.tap('Wrong');
  await g.has('You caught the imposter!'); assert.deepEqual((await g.match()).board, { group: 1, imposters: 0 });
  await g.tap('Play again'); await g.has('Pass the phone to'); const n = await g.match(); assert.equal(n.round.no, 2); assert.notEqual(n.round.secret.id, m.round.secret.id); assert.equal(n.board.group, 1);
});
test('hint mode: only the imposter sees the hint, and a right guess steals the win', async open => {
  const g = await open(PHONE, withRules({ mode: 'hint' })); await g.play(); const m = await g.match(), seen = await g.deal(); assert.equal(seen.filter(t => t.includes(m.round.secret.hint)).length, 1);
  await g.tap('Start the clues'); await g.tap('Vote', true); await g.accuse(m.round.imposters); await g.tap('One last chance'); await g.tap('Show the secret word'); await g.tap('Right'); await g.has('Caught, but the guess was right!');
});
test('undercover: cards look the same, no last guess, both words shown at the end', async open => {
  const g = await open(PHONE, withRules({ mode: 'undercover' })); await g.play(); const m = await g.match(), seen = await g.deal(); const strip = t => t.split('\n').map(l => [m.round.secret.word, m.round.secret.other].includes(l) ? '#' : l).join('\n'); assert.equal(new Set(seen.map(strip)).size, 1); assert.ok(!/imposter|undercover/i.test(seen.join())); assert.equal(seen.filter(t => t.includes('\n' + m.round.secret.other + '\n')).length, 1);
  await g.tap('Start the clues'); await g.tap('Vote', true); await g.accuse(m.round.imposters); await g.has('had the different word!'); await g.tap('See the result'); await g.has('You found the different word!'); await g.has('Most players had');
});
for (const n of [3, 10, 20]) test(`${n} players, most imposters allowed`, async open => {
  const g = await open(); await g.tap('Set up a game'); while (+(await g.page.locator('.stepper output').first().innerText()) < n) await g.tap('More: players'); while (+(await g.page.locator('.stepper output').first().innerText()) > n) await g.tap('Fewer: players');
  const most = Math.floor((n - 1) / 2); for (let i = 1; i < most; i++) await g.tap('More: imposters'); assert.ok(await g.page.getByRole('button', { name: 'More: imposters' }).isDisabled());
  await g.tap('Start game'); const seen = await g.deal(), m = await g.match(); assert.equal(m.round.imposters.length, most); assert.equal(seen.filter(t => t.includes('imposter!')).length, most);
  await g.tap('Start the clues'); await g.tap('Vote', true); await goodLayout(g, 'vote'); await g.shot(`vote-${n}`); await g.accuse(m.round.imposters); await goodLayout(g, 'verdict'); await g.shot(`verdict-${n}`); await g.tap('One last chance'); await g.tap('Show the secret word'); await g.tap('Wrong'); await g.has(most > 1 ? 'You caught them all!' : 'You caught the imposter!');
});
const castAll = async (g, pick) => { const m = await g.match(); for (const p of m.players) { await g.tap('I’m ready to vote'); await g.page.waitForTimeout(560); assert.equal(await g.page.locator('.pick button', { hasText: new RegExp(`^${p.name || 'Player ' + p.id.slice(1)}$`) }).count(), 0, 'can vote for self'); await g.page.locator('.pick button', { hasText: new RegExp(`^Player ${pick(p.id).slice(1)}$`) }).click(); await g.tap('Lock in my vote'); } };
test('secret vote: tie, runoff, individual points and reset', async open => {
  const g = await open(PHONE, withRules({ vote: 'secret' })); await g.play(); await g.toVote(); const m = await g.match(), [imp] = m.round.imposters, [a, b, c] = others(m);
  await castAll(g, id => (id === imp ? a : [a, b, c].includes(id) ? (id === a ? imp : id === b ? imp : imp) : a)); await g.has('It’s a tie!'); await g.shot('tie'); await g.tap('Vote again'); await castAll(g, id => (id === imp ? a : imp));
  await g.tap('Reveal the truth'); await g.tap('One last chance'); await g.tap('Show the secret word'); await g.tap('Right'); await g.has('Votes from the runoff.'); await g.shot('result-secret'); const s = (await g.match()).scores; assert.equal(Object.values(s).reduce((x, y) => x + y), 6); assert.equal(s[imp], 1);
  await g.tap('Reset scores'); await g.page.getByRole('dialog').getByRole('button', { name: 'Reset scores' }).click(); assert.ok(Object.values((await g.match()).scores).every(x => x === 0));
});
test('secret vote: the teacher settles a tie', async open => {
  const g = await open(PHONE, withRules({ vote: 'secret' })); await g.play(); await g.toVote(); const m = await g.match(), [imp] = m.round.imposters, o = others(m); await castAll(g, id => (id === imp || o.indexOf(id) > 2 ? o[0] : imp)); await g.tap('Teacher decides'); await g.page.locator('.pick button').first().click(); await g.tap(/^Accuse/); await g.has('Reveal the truth');
});
test('privacy: letting go, double taps, leaving the app and Back never show a card', async open => {
  const g = await open(), { page } = g; await g.play(); await page.getByRole('button', { name: 'I’m ready' }).dblclick(); await page.waitForTimeout(700); assert.equal((await g.match()).round.seat, 0); assert.equal(await page.locator('.secret').count(), 0); assert.ok(await page.getByRole('button', { name: 'Hide & pass' }).isDisabled());
  await g.down(); await page.waitForTimeout(60); await g.up(); await page.waitForTimeout(100); assert.equal(await page.locator('.card-do').innerText(), 'Keep holding'); assert.ok(await page.getByRole('button', { name: 'Hide & pass' }).isDisabled());
  await g.down(); await page.waitForTimeout(450); assert.equal(await page.locator('.secret').count(), 1); assert.equal(await page.title(), 'Yalla Imposter!'); assert.equal(page.url(), URL_); await g.up(); assert.equal(await page.locator('.secret').count(), 0);
  await g.down(); await page.waitForTimeout(100); await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await g.has('Everything is hidden'); assert.equal(await page.locator('.secret').count(), 0); await g.up(); await g.shot('cover'); await g.tap('Carry on');
  await page.getByRole('button', { name: 'Hide & pass' }).dblclick(); await page.waitForTimeout(700); const r = (await g.match()).round; assert.equal(r.seat, 1); assert.equal(r.phase, 'pass');
  await page.goBack(); await g.has('Leave this round?'); await page.goBack(); await page.waitForTimeout(200); assert.equal((await g.match()).round.seat, 1); assert.equal(await page.locator('.secret').count(), 0); await page.goBack(); await g.has('Leave this round?'); await g.shot('leave'); await g.tap('Keep playing'); await g.has('Pass the phone to');
  await page.reload(); await g.tap('Carry on your game'); await g.has('Player 2 of 6'); await page.goBack(); await g.tap('Leave round'); await g.has('Set up a game'); await page.goBack().catch(() => {}); 
});
test('privacy: hiding the page while a card is up', async open => {
  const g = await open(), { page } = g; await g.play(); await g.tap('I’m ready'); await g.down(); await page.waitForTimeout(100); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await g.has('Everything is hidden'); assert.equal(await page.locator('.secret').count(), 0);
});
test('tap to reveal and keyboard both work', async open => {
  const g = await open(), { page } = g; await g.play(); await g.tap('I’m ready'); await page.locator('.mcard').focus(); await page.keyboard.down('Space'); await page.waitForTimeout(420); assert.equal(await page.locator('.secret').count(), 1); await page.keyboard.up('Space'); assert.equal(await page.locator('.secret').count(), 0); await g.pass();
  await g.tap('I’m ready'); await g.tap('Tap to reveal instead'); await page.locator('.mcard').click(); await page.waitForTimeout(420); assert.equal(await page.locator('.secret').count(), 1); assert.ok(await page.getByRole('button', { name: 'Hide & pass' }).isDisabled()); await page.locator('.mcard').click(); assert.equal(await page.locator('.secret').count(), 0); await g.pass(); assert.equal((await g.match()).round.seat, 2);
});
test('timer: pause, resume, running out and adding a minute', async open => {
  const g = await open(PHONE, withRules({ timer: 30 })), { page } = g; await page.clock.install(); await page.reload(); await g.play(); const m = await g.match(); await page.evaluate(() => {}); 
  for (let i = 0; i < m.players.length; i++) { await page.clock.runFor(700); await g.tap('I’m ready'); await g.down(); await page.clock.runFor(500); await g.up(); await g.pass(); }
  await page.clock.runFor(700); await g.tap('Start the clues'); await page.clock.runFor(10000); const t = await page.locator('.clock b').innerText(); assert.match(t, /0:(19|20)/); await g.tap('Pause'); await page.clock.runFor(60000); assert.equal(await page.locator('.clock b').innerText(), t); await g.tap('Resume'); await page.clock.runFor(25000); await g.has('Time’s up!'); await g.shot('time-up'); await g.tap('1 minute'); await page.clock.runFor(1000); assert.match(await page.locator('.clock b').innerText(), /(0:59|1:00)/);
});
test('leaving the app pauses the timer', async open => { const g = await open(), { page } = g; await g.play(); await g.deal(); await g.tap('Start the clues'); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await page.getByRole('button', { name: 'Resume' }).waitFor(); });
test('names: custom names, reorder, remove, duplicates and forgetting', async open => {
  const g = await open(), { page } = g; await g.tap('Set up a game'); await g.tap(/Add names/); const box = page.locator('.names input'); await box.nth(0).fill('Safwaan'); await box.nth(1).fill('Maryam'); await box.nth(2).fill('maryam'); await g.has('Two players have the same name'); await box.nth(2).fill('Yusuf'); await g.tap('Move player 2 up'); await g.tap('Remove player 6'); await g.shot('names'); await g.tap('Done'); await g.has('Maryam, Safwaan, Yusuf, Player 4, Player 5'); await g.tap('Start game'); await g.has('Maryam');
  assert.ok(!JSON.stringify(await g.saved()).includes('Safwaan'), 'names must not be kept in local storage');
});
test('categories: none, one, random and an empty selection', async open => {
  const g = await open(), { page } = g; await g.tap('Set up a game'); await g.tap(/All categories/); await g.tap('None', true); await g.has('Choose at least one category.'); await g.shot('cats-empty'); assert.ok(await page.getByRole('button', { name: /^Use/ }).isDisabled()); await page.goBack(); await g.has('Choose at least one category to play.'); await page.goBack(); await g.tap('Set up a game'); await g.has('Choose at least one category to play.');
  await g.tap(/0 categories/); await g.tap('Random', true); assert.equal((await g.saved()).settings.cats.length, 1); await g.tap(/^Use/); await g.tap('Start game'); await g.has('Pass the phone to');
});
test('used words: never repeats until the selection runs out, then starts again', async open => {
  const cat = { id: 'c1', name: 'Tiny', pairs: [], words: ['One', 'Two', 'Three'].map(w => ({ id: w, word: w, hint: '', discussionPrompt: '', difficulty: 'easy', category: 'Tiny' })) };
  const g = await open(PHONE, { ...withRules({ mode: 'hint', imposters: 1 }, { cats: ['c1'] }), custom: [cat] }), got = []; await g.page.evaluate(() => sessionStorage.setItem('yalla-imposter:game', JSON.stringify({ players: [1, 2, 3].map(i => ({ id: 'p' + i, name: '' })), scores: {}, board: { group: 0, imposters: 0 }, turns: {}, last: [], starts: 0, played: 0, round: null }))); await g.page.reload(); await g.play();
  for (let i = 0; i < 4; i++) { const seen = await g.deal(); assert.ok(seen.some(t => t.includes('It is from Tiny.')), 'missing hint falls back to the category'); const m = await g.match(); got.push(m.round.secret.word); await g.tap('Start the clues'); await g.tap('Vote', true); await g.accuse([others(m)[0]]); await g.tap('Reveal the imposter'); if (i < 3) await g.tap('Play again'); }
  assert.equal(new Set(got.slice(0, 3)).size, 3); assert.notEqual(got[3], got[2]); await g.has('You have played every word');
});
test('teacher mode: make a category, paste, pair, export, import, switch words off', async open => {
  const g = await open(), { page } = g; await g.tap('Settings'); await page.getByRole('switch', { name: /Teacher Mode/ }).check(); await g.shot('settings'); await g.tap('Open teacher tools'); await g.shot('teacher-empty'); await g.tap('New category'); await page.getByLabel('Category name').fill('Week 3'); await g.tap('Paste a list'); await page.locator('textarea').fill('Silah | Something that needs effort\nCousins\ncousins\n\n3. Forgiveness'); await g.shot('paste'); await g.tap('Add 3 words'); await g.has('Something that needs effort');
  await g.tap('Add word'); await g.tap('Save'); await g.has('Type a word first.'); await page.locator('dialog input').first().fill('Cousins'); await g.tap('Save'); await g.has('already in this category'); await page.getByLabel('Close').click();
  await g.tap('Add pair'); await page.getByLabel('First word').fill('Aunt'); await page.getByLabel('Second word').fill('Uncle'); await g.tap('Save'); await g.has('Aunt / Uncle'); await g.tap(/Forgiveness/); await g.tap('Remove'); await g.hidden('Forgiveness'); await g.shot('my-category'); await g.tap('Done');
  const [dl] = await Promise.all([page.waitForEvent('download'), g.tap('Export')]); const path = `/tmp/yi-${Date.now()}.json`; await dl.saveAs(path); await page.getByLabel('Import a word bank file').setInputFiles(path); await g.has('Added 2 words and 1 pair in Week 3.'); assert.equal((await g.saved()).custom.length, 2); writeFileSync('/tmp/yi-bad.json', '{"hello":1}'); await page.getByLabel('Import a word bank file').setInputFiles('/tmp/yi-bad.json'); await g.has('That file has no word categories in it.');
  await g.tap(/^Word bank/); await page.getByLabel('Search words').fill('iftar'); await page.getByRole('switch', { name: 'Use Iftar' }).uncheck(); assert.ok((await g.saved()).off.includes('ramadan-iftar')); await g.shot('bank'); await page.getByLabel('Search words').fill('zzz'); await g.has('Nothing matches.');
});
test('presets, ending a game and deleting everything', async open => {
  const g = await open(), { page } = g; await g.tap('Set up a game'); await g.tap(/Family & Kinship/); let s = (await g.saved()).settings; assert.deepEqual(s.cats, ['Family and Kinship']); assert.equal(await page.getByText('MYN Classroom').count(), 0); s = (await g.saved()).settings; assert.deepEqual([s.rules.mode, s.rules.rounds, s.rules.timer, s.rules.vote, s.rules.finalGuess, s.sound, s.levels.join(), s.avoidRepeats], ['hint', 2, 180, 'quick', true, false, 'easy,medium,hard', true]); await g.tap(/Family & Kinship/); s = (await g.saved()).settings; assert.deepEqual([s.rules.mode, s.cats.length, s.levels.join(), s.sound], ['classic', 12, 'easy,medium', true]); await g.tap('Start game'); await g.toVote(); const m = await g.match(); await g.accuse([others(m)[0]]); await g.tap('Reveal the imposter'); await g.tap('End game'); await g.has('Final score: group 0, imposters 1.'); await g.shot('end-game'); await g.tap('Keep playing'); await g.tap('End game'); await page.getByRole('dialog').getByRole('button', { name: 'End game' }).click(); await g.has('Set up a game'); assert.equal((await g.match()).board.imposters, 0);
  await g.tap('Settings'); await g.tap('Delete everything here'); await g.tap('Delete', true); await g.has('has been deleted'); assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
});
for (const vote of ['quick', 'secret']) test(`carry on after a wrong ${vote} vote, then catch the imposter`, async open => {
  const g = await open(PHONE, withRules({ vote })), { page } = g; await g.play(); const m = await g.match(), [x] = m.round.imposters, o = others(m);
  const go = async id => { if (vote === 'quick') return g.accuse([id]); for (const p of m.players) { await g.tap('I’m ready to vote'); await page.waitForTimeout(600); const n = m.players.findIndex(q => q.id === (p.id === id ? o.find(z => z !== id) : id)) + 1; await page.locator('.pick button').getByText(`Player ${n}`, { exact: true }).click(); await g.tap('Lock in my vote'); } await g.tap('Reveal the truth'); };
  // The first player has already voted, so the rest vote for the imposter.
  const go2 = async id => { for (const p of m.players.slice(1)) { await g.tap('I’m ready to vote'); await page.waitForTimeout(600); const n = m.players.findIndex(q => q.id === (p.id === id ? o[1] : id)) + 1; await page.locator('.pick button').getByText(`Player ${n}`, { exact: true }).click(); await g.tap('Lock in my vote'); } await g.tap('Reveal the truth'); };
  await g.toVote(); await go(o[0]); await g.has('is not the imposter.'); await g.has('Carry on playing'); await page.waitForTimeout(800); await goodLayout(g, 'missed'); await g.shot(`missed-${vote}`); assert.equal(await page.getByText(m.round.secret.word, { exact: true }).count(), 0);
  await g.tap('Carry on playing'); await g.has('Clue round 2 of 2'); const r = (await g.match()).round; assert.deepEqual([r.imposters, r.secret.word, r.winner], [[x], m.round.secret.word, null]); assert.equal((await g.match()).board.imposters, 0);
  await g.tap('Vote', true); if (vote === 'secret') await g.tap('I’m ready to vote'); const gone = page.getByRole('button', { name: `Player ${m.players.findIndex(q => q.id === o[0]) + 1}, not the imposter` });
  if (vote === 'secret' && m.players[0].id === o[0]) assert.equal(await gone.count(), 0); else { assert.ok(await gone.isDisabled()); assert.match(await gone.locator('span').evaluate(e => getComputedStyle(e).textDecorationLine), /line-through/); }
  await goodLayout(g, 'crossed out'); await g.shot(`crossed-${vote}`); if (vote === 'secret') { await page.waitForTimeout(600); await page.locator('.pick button:enabled').first().click(); await g.tap('Lock in my vote'); await go2(x); } else await go(x); await g.has('is the imposter!'); await page.waitForTimeout(800); assert.equal(await page.getByText('Carry on playing').count(), 0); await g.tap('One last chance'); await g.tap('Show the secret word'); await g.tap('Wrong'); await g.has('You caught the imposter!'); assert.equal((await g.match()).board.group, 1);
});
test('free flow hides turn buttons', async open => { const g = await open(PHONE, withRules({ freeFlow: true })); await g.play(); await g.deal(); await g.tap('Start the clues'); await g.has('Then go round the group.'); assert.equal(await g.page.getByRole('button', { name: 'Next player' }).count(), 0); await g.tap('End clue round'); await g.has('Who do you think'); });
test('works offline after the first visit, including a full reload', async open => {
  const own = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4175', '--strictPort', '--bypass-lock'], { stdio: 'ignore', detached: true }), url = 'http://localhost:4175/'; for (let i = 0; i < 80; i++) { try { await fetch(url); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  const g = await open(PHONE, {}, url), { page, ctx } = g; await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller); process.kill(-own.pid); await ctx.setOffline(true); await page.reload(); await g.play(); await g.deal();
  await page.evaluate(() => document.fonts.ready); assert.ok(await page.evaluate(() => [...document.fonts].some(f => f.status === 'loaded')), 'lettering loads offline');
});

/* every screen at every size, looking for anything cut off, covered or too small */
const LONG = ['Abdurrahmaan', 'Muhammad-Zakar', 'Khadijah Noor S', 'Wwwwwwwwwwwwwwww', 'Al', 'Maryam', 'Yusuf', 'Ibrahim'];
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1280, 800], [568, 320], [667, 375], [844, 390], [932, 430]]) test(`layout ${w}x${h}`, async open => {
  const g = await open(size(w, h), { ...withRules({ mode: 'hint', vote: 'secret', showCategory: true }, { teacher: true }) }), { page } = g, bad = [];
  const check = async n => { await page.waitForTimeout(280); const b = await g.layout(); if (b.length) bad.push(`${n}: ${[...new Set(b)].join('; ')}`); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${w}x${h}-${n}.png` }); };
  await page.evaluate(names => sessionStorage.setItem('yalla-imposter:game', JSON.stringify({ players: names.map((name, i) => ({ id: 'p' + (i + 1), name })), scores: {}, board: { group: 0, imposters: 0 }, turns: {}, last: [], starts: 0, played: 0, round: null })), LONG); await page.reload();
  await check('01-home'); await g.tap('How to play'); await check('02-how'); await page.goBack(); await g.tap('Set up a game'); await check('03-setup'); await page.locator('.more summary').click(); await check('04-more'); await g.tap(/All categories/); await check('05-cats'); await page.goBack(); await g.tap(/Abdurrahmaan/); await check('06-names'); await page.goBack(); await page.goBack();
  await g.tap('Settings'); await check('07-settings'); await g.tap('Terms'); await check('08-policy'); await page.goBack(); await page.goBack(); await g.tap('Teacher tools'); await check('09-teacher'); await g.tap(/^Word bank/); await check('10-bank'); await page.goBack(); await page.goBack();
  await g.play(); await page.evaluate(() => { const k = 'yalla-imposter:game', m = JSON.parse(sessionStorage.getItem(k)); m.round.secret = { id: 'x', word: 'Maintaining Ties of Kinship', hint: 'Something small that lots of people pick up from the ground every year.', category: 'Prophets and Their Stories', prompt: 'What could you do this week to strengthen your relationship with a relative?', honour: 'peace be upon him' }; sessionStorage.setItem(k, JSON.stringify(m)); }); await page.reload(); await g.tap('Carry on your game');
  const m = await g.match(); let word = false, imp = false;
  for (let i = 0; i < 8; i++) { if (i < 4) await check(`11-pass${i}`); await g.tap('I’m ready'); if (!i) await check('12-card'); await g.down(); await page.waitForTimeout(400); const odd = m.round.imposters.includes(m.players[i].id); if (odd ? !imp : !word) { await check(odd ? '13-imposter' : '13-word'); if (odd) imp = true; else word = true; } await g.up(); await g.pass(); }
  await check('14-ready'); await g.tap('Start the clues'); await check('15-clues'); for (let i = 0; i < 4; i++) { await g.tap('Next player'); await check(`15-clues${i}`); } await g.tap('End round'); await check('16-discuss'); await g.tap('Vote now'); await check('17-ballotpass');
  const o = others(m), [x] = m.round.imposters; for (const p of m.players) { await g.tap('I’m ready to vote'); if (p.id === 'p1') await check('18-ballot'); const to = [x, o[0], o[1], o[2]].includes(p.id) ? (p.id === x ? o[0] : x) : o[0]; await page.waitForTimeout(300); await page.locator('.pick button').filter({ hasText: m.players.find(q => q.id === to).name }).first().click(); await g.tap('Lock in my vote'); }
  if ((await g.match()).round.phase === 'tie') { await check('19-tie'); await g.tap('Teacher decides'); await check('19-tie2'); await page.locator('.pick button').filter({ hasText: m.players.find(q => q.id === x).name }).first().click(); await g.tap(/^Accuse/); }
  await check('20-verdict'); await g.tap('Reveal the truth'); await page.waitForTimeout(1300); await check('21-shown'); if ((await g.match()).round.accused.includes(x)) { await g.tap('One last chance'); await check('22-guess'); await g.tap('Show the secret word'); await check('23-word'); await g.tap('Wrong'); } else await g.tap('Reveal the imposter');
  await page.waitForTimeout(400); await check('24-result'); await page.evaluate(() => scrollTo(0, 9999)); await check('25-result-end'); if (bad.length) throw new Error(bad.join('\n'));
});
await Promise.all(Array.from({ length: +(process.env.JOBS ?? 4) }, async () => { while (queue.length) await queue.shift()(); }));
process.kill(-server.pid); await browser.close(); console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
