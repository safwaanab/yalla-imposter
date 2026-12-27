import { useEffect, useState } from 'preact/hooks';
import { brand } from '../brand';
import { canInstall, canVibrate, install, isApple, isInstalled, onInstallable, TRIAL } from '../device';
import { go } from '../nav';
import { saveFailed, setting, useStore, wipe } from '../store';
import { Ask, Btn, Page, Switch } from './bits';

export function Settings() {
  const s = useStore().settings, [ask, setAsk] = useState(false), [said, setSaid] = useState(''), [, bump] = useState(0);
  useEffect(() => { const f = () => bump(n => n + 1); onInstallable.add(f); return () => { onInstallable.delete(f); }; }, []);
  return <Page title="Settings">
    {said && <p class="say" role="status">{said}</p>}{saveFailed && <p class="say bad" role="alert">This browser is not letting the game save. Settings will be forgotten when you close it.</p>}
    <div class="switches">
      <Switch label="Sound effects" on={s.sound} set={sound => setting({ sound })} />
      <Switch label="Vibration" hint={canVibrate ? undefined : isApple ? 'iPhones do not allow this in web apps' : 'Not available on this device'} disabled={!canVibrate} on={s.vibrate && canVibrate} set={vibrate => setting({ vibrate })} />
      <Switch label="Tap to reveal cards" hint="Instead of holding a finger on the card" on={s.tapReveal} set={tapReveal => setting({ tapReveal })} />
      <Switch label="Question after each round" hint="A short “Talk about it” you can skip" on={s.learn} set={learn => setting({ learn })} />
      <Switch label="Less movement" on={s.reduced} set={reduced => setting({ reduced })} />
      <Switch label="Keep screen awake" hint="While a game is running, on phones that allow it" on={s.awake} set={awake => setting({ awake })} />
    </div>
    <section class="block"><Switch label="Teacher Mode" hint="Word bank, your own categories, import and export" on={s.teacher} set={teacher => setting({ teacher })} />{s.teacher && <Btn icon="book" onClick={() => go('teacher')}>Open teacher tools</Btn>}</section>
    {!TRIAL && !isInstalled() && <section class="block"><h2>Put it on your home screen</h2><p>It opens full screen and works without the internet.</p>{canInstall() ? <Btn icon="install" onClick={() => void install()}>Install</Btn> : <p class="muted">{isApple ? 'In Safari, tap Share, then Add to Home Screen.' : 'Open your browser’s menu and choose Install or Add to home screen.'}</p>}</section>}
    <section class="block"><h2>Your data stays on this device</h2><p>No account, tracking or cookies. Player names are forgotten when you close the game.</p><Btn kind="coral" icon="bin" onClick={() => setAsk(true)}>Delete everything here</Btn></section>
    <nav class="links" aria-label="Policies">{PAGES.map(([id, t]) => <button type="button" class="text" key={id} onClick={() => go('about:' + id)}>{t}</button>)}</nav>
    {ask && <Ask title="Delete everything?" text="Your categories, settings, names and scores will be removed from this device. This cannot be undone." yes="Delete" onNo={() => setAsk(false)} onYes={() => { wipe(); setAsk(false); setSaid('Everything saved on this device has been deleted.'); scrollTo(0, 0); }} />}
  </Page>;
}

const hasContact = !!(brand.owner && brand.contactEmail);
export const PAGES: [string, string][] = [['privacy', 'Privacy'], ['terms', 'Terms'], ['refunds', 'Refunds'], ['cookies', 'Cookies'], ['sources', 'Sources'], ...(hasContact ? [['contact', 'Contact'] as [string, string]] : [])];
export function About({ page }: { page: string }) {
  const id = PAGES.some(p => p[0] === page) ? page : 'privacy';
  return <Page title={PAGES.find(p => p[0] === id)![1]}><nav class="links tabs" aria-label="Policies">{PAGES.map(([p, t]) => <button type="button" class="text" key={p} aria-current={p === id ? 'page' : undefined} onClick={() => go('about:' + p, true)}>{t}</button>)}</nav>
    <article class="prose">{TEXT[id]()}<p class="muted">Last updated 27 December 2026.</p></article></Page>;
}
const out = { target: '_blank', rel: 'noopener noreferrer' };
const TEXT: Record<string, () => any> = {
  privacy: () => <><p>{brand.name} does not collect personal information. There is no account, no advertising and no tracking.</p>
    <h2>What is saved, and where</h2><p>Your settings, your own word categories and the list of words you have played are saved on this device. Player names, roles, votes and scores are kept only while the game is open, and are forgotten when you close it. None of it is sent to us or anyone else.</p>
    <h2>Children</h2><p>The game is made for children to play with a teacher, parent or other adult. It never asks a child for personal details. Names are optional and nicknames work just as well. If a future version ever needed to collect information about a child, it would ask a parent or guardian for consent first.</p>
    <h2>Word bank files</h2><p>An exported file holds your words, hints, questions and pairs only. You choose where it goes.</p>
    <h2>The website host</h2><p>Like any website, the service that hosts the game may briefly record technical details such as an IP address when the game is first loaded. We do not use those records.</p>
    <h2>Deleting your data</h2><p>Open Settings and tap Delete everything here. It is removed from the device straight away. We hold no copy, so there is nothing else to request.</p></>,
  terms: () => <><p>{brand.name} is free to use at home, in class and at clubs.</p>
    <h2>Fair use</h2><p>Please keep custom words kind and suitable for the people playing. You are responsible for the words and questions you add.</p>
    <h2>Playing kindly</h2><p>The imposter is simply a player with different information. Nobody should swear an oath or say anything untrue about the religion to win. Children should play with an adult nearby.</p>
    <h2>Learning content</h2><p>Hints and questions are there to start a conversation. They are not religious rulings. For questions of belief or practice, ask a qualified teacher.</p>
    <h2>No guarantee</h2><p>The game is provided as it is. Custom categories can be lost if a device is reset or its browser data is cleared, so export a copy of anything important. Nothing here limits rights that the law gives you.</p></>,
  refunds: () => <p>{brand.name} is free. It has no purchases, subscriptions, adverts or hidden fees, so there is never anything to refund.</p>,
  cookies: () => <><p>{brand.name} does not use cookies.</p><h2>What it uses instead</h2><p>It uses your browser’s own storage to remember your settings and word lists, and to keep a game going if the page reloads. It also keeps a copy of the game itself so that it works offline. These are needed for the game to do its job, and none of them track you.</p><h2>Your choice</h2><p>You can clear everything at any time in Settings.</p></>,
  sources: () => <><p>Hints are written to be indirect, and questions are there to get people talking. Where one rests on a verse or hadith, the word bank in Teacher Mode names it. References were looked up in published English translations of the Qur’an, Sahih al-Bukhari, Sahih Muslim and Jami’ at-Tirmidhi. A teacher should still read through the words before using them in class.</p>
    <h2>Choices we made</h2><p>Names of Allah and the Prophet Muhammad ﷺ are not used as guessing words. No Prophet, angel or Companion is drawn.</p>
    <h2>Pictures and sounds</h2><p>All pictures and sounds were made for this game.</p><h2>Lettering</h2><p>Baloo Bhaijaan 2 by the Baloo project authors, used under the <a href="https://openfontlicense.org" {...out}>SIL Open Font License 1.1</a>.</p>
    {brand.sister.url && <><h2>Also from us</h2><p><a href={brand.sister.url} {...out}>{brand.sister.name}</a>, a guessing game for families and classes.</p></>}</>,
  contact: () => <p>{brand.name} is run by {brand.owner}. Email <a href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>.</p>,
};
