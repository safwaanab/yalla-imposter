import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { play, unlockSound } from '../device';
import { back as goBack } from '../nav';
import { brand } from '../brand';
import type { Difficulty } from '../engine/types';
import { ARCH, CAT_ART, ICONS, MARK } from './art';

const raw = (h: string) => ({ dangerouslySetInnerHTML: { __html: h } });
export const Icon = ({ n, s = 24, w = 3 }: { n: string; s?: number; w?: number }) =>
  <svg class="ic" aria-hidden="true" width={s} height={s} viewBox="0 0 24 24"><path d={ICONS[n]} fill="none" stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round" /></svg>;
export const Art = ({ box, html, cls = '' }: { box: string; html: string; cls?: string }) => <svg class={cls} aria-hidden="true" viewBox={box} {...raw(html)} />;
export const CatArt = ({ art, colour }: { art: string; colour: string }) => <span class="cat-art" style={{ background: colour }}><Art box="0 0 80 60" html={CAT_ART[art] ?? CAT_ART.custom} /></span>;
export const Logo = () => <span class="logo"><Art box="0 0 120 140" html={MARK} cls="mark" /><span class="words" aria-hidden="true"><span>{brand.logo[0]}</span><span>{brand.logo[1]}</span></span></span>;

/** One card character. `look` points the eyes, from -1 to 1 each way. */
export const Suspect = ({ look = [0, 0], body = '#16C79A', edge = '#0B8A6A', mood = 'plain', cls = '' }: { look?: [number, number]; body?: string; edge?: string; mood?: 'plain' | 'sly' | 'shut'; cls?: string }) =>
  <svg class={`suspect ${mood} ${cls}`} aria-hidden="true" viewBox="0 0 100 142">
    <path d={ARCH} transform="translate(0 6)" fill={edge} /><path d={ARCH} fill={body} /><path d="M18 124V60Q18 38 50 21Q82 38 82 60V124Z" fill="none" stroke={edge} stroke-width="3" />
    {mood === 'shut' ? <path d="M24 73q9 8 18 0M58 73q9 8 18 0" stroke="#1E1450" stroke-width="5" fill="none" stroke-linecap="round" />
      : <g class="eyes"><ellipse cx="33" cy="72" rx="12" ry="14" fill="#FFF9EF" /><ellipse cx="67" cy="72" rx="12" ry="14" fill="#FFF9EF" /><g class="pupils"><circle cx={33 + look[0] * 6} cy={72 + look[1] * 7} r="6.500" fill="#1E1450" /><circle cx={67 + look[0] * 6} cy={72 + look[1] * 7} r="6.500" fill="#1E1450" /></g></g>}
    {mood === 'sly' && <path d="M20 54l22 5M80 51l-22 4" stroke="#1E1450" stroke-width="5" stroke-linecap="round" />}
    <path d={mood === 'sly' ? 'M40 103q12 6 20-3' : 'M41 102h18'} stroke="#1E1450" stroke-width="5" fill="none" stroke-linecap="round" />
  </svg>;
/** Five matching characters. Four are watching the one that is trying to look innocent. */
export const LineUp = ({ cls = '' }: { cls?: string }) => <div class={`lineup ${cls}`} aria-hidden="true">{[1, 1, 1, 0, -1].map((x, i) => <Suspect key={i} look={i === 3 ? [-0.5, -1] : [x, 0]} mood={i === 3 ? 'sly' : 'plain'} />)}</div>;

type BtnProps = Omit<ButtonHTMLAttributes, 'icon' | 'type'> & { type?: 'button' | 'submit'; kind?: 'go' | 'gold' | 'coral' | 'quiet' | 'link' | 'ink'; icon?: string; children?: ComponentChildren };
export function Btn({ kind = 'go', icon, children, class: c, onClick, type = 'button', ...p }: BtnProps) {
  return <button type={type} class={`btn ${kind} ${c ?? ''}`} {...p} onClick={(e: any) => { unlockSound(); play('tap'); (onClick as any)?.(e); }}>{icon && <Icon n={icon} s={22} />}{children !== undefined && <span>{children}</span>}</button>;
}
export const IconBtn = ({ n, label, onClick, disabled, class: c = '' }: { n: string; label: string; onClick: () => void; disabled?: boolean; class?: string }) =>
  <button type="button" class={`ibtn ${c}`} aria-label={label} title={label} disabled={disabled} onClick={() => { unlockSound(); play('tap'); onClick(); }}><Icon n={n} /></button>;
export function Page({ title, right, foot, children, cls = '' }: { title: string; right?: ComponentChildren; foot?: ComponentChildren; children: ComponentChildren; cls?: string }) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h.current?.focus({ preventScroll: true }); }, [title]);
  return <main class={`page ${cls}`}><header class="bar"><IconBtn n="back" label="Back" onClick={goBack} /><h1 ref={h} tabIndex={-1}>{title}</h1>{right}</header><div class="body">{children}</div>{foot && <footer class="foot">{foot}</footer>}</main>;
}
export function Seg<T extends string | number>({ label, options, value, onPick, hint, wrap }: { label: string; options: [T, string][]; value: T | T[]; onPick: (v: T) => void; hint?: string; wrap?: boolean }) {
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return <fieldset class="field"><legend>{label}</legend><div class={`seg ${wrap ? 'wrap' : ''}`}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={on(v)} onClick={() => { unlockSound(); play('tap'); onPick(v); }}>{t}</button>)}</div>{hint && <small>{hint}</small>}</fieldset>;
}
export const LEVELS: [Difficulty, string][] = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];
/** Pick any number of levels. The last one left cannot be switched off. */
export const LevelPick = ({ value, set, label = 'Difficulty' }: { value: Difficulty[]; set: (v: Difficulty[]) => void; label?: string }) =>
  <Seg label={label} options={[...LEVELS, ['mixed', 'Mixed'] as [any, string]]} value={value.length === 3 ? [...value, 'mixed' as any] : value}
    onPick={(v: any) => { if (v === 'mixed') return set(['easy', 'medium', 'hard']); const next = LEVELS.map(l => l[0]).filter(l => (l === v ? !value.includes(l) : value.includes(l))); if (next.length) set(next); }} />;
export const Switch = ({ label, on, set, hint, disabled }: { label: string; on: boolean; set: (v: boolean) => void; hint?: string; disabled?: boolean }) =>
  <label class={`switch ${disabled ? 'dim' : ''}`}><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={e => { unlockSound(); play('tap'); set(e.currentTarget.checked); }} /><i aria-hidden="true" /></label>;
export const Stepper = ({ label, hint, value, min, max, step = 1, set, show, big }: { label: string; hint?: string; value: number; min: number; max: number; step?: number; set: (n: number) => void; show?: string; big?: boolean }) =>
  <div class={`stepper ${big ? 'big' : ''}`} role="group" aria-label={label}><span>{label}{hint && <small>{hint}</small>}</span>
    <IconBtn n="minus" label={`Fewer: ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(Math.max(min, value - step))} /><output aria-live="polite">{show ?? value}</output>
    <IconBtn n="plus" label={`More: ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(Math.min(max, value + step))} /></div>;
/** A dialog that keeps focus inside and closes with Escape or a tap outside. */
export function Sheet({ title, onClose, children, cls = '' }: { title: string; onClose: () => void; children: ComponentChildren; cls?: string }) {
  const r = useRef<HTMLDialogElement>(null), id = useId();
  useLayoutEffect(() => { const d = r.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={r} class={`sheet ${cls}`} aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === r.current) onClose(); }}>
    <div class="sheet-in"><div class="sheet-top"><h2 id={id}>{title}</h2><IconBtn n="close" label="Close" onClick={onClose} /></div>{children}</div></dialog>;
}
export const Ask = ({ title, text, yes, no = 'Cancel', onYes, onNo }: { title: string; text: string; yes: string; no?: string; onYes: () => void; onNo: () => void }) =>
  <Sheet title={title} onClose={onNo}><p>{text}</p><div class="two"><Btn kind="quiet" onClick={onNo}>{no}</Btn><Btn kind="coral" onClick={onYes}>{yes}</Btn></div></Sheet>;
/** Sets text as large as its box allows, without splitting a word. */
export function FitText({ text, max = 0.6, cap = 200 }: { text: string; max?: number; cap?: number }) {
  const box = useRef<HTMLDivElement>(null), span = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const b = box.current, s = span.current; if (!b || !s) return;
      const W = b.clientWidth, H = b.clientHeight; if (!W || !H) return;
      let lo = 0;
      // Keep words whole, and only split one when it would otherwise be too small to read.
      for (const wrap of ['normal', 'anywhere']) {
        lo = 12; let hi = Math.max(14, Math.min(cap, H * max)); s.style.overflowWrap = wrap;
        for (let i = 0; i < 11; i++) { const mid = (lo + hi) / 2; s.style.fontSize = mid + 'px'; if (s.scrollWidth <= W && s.offsetHeight <= H) lo = mid; else hi = mid; }
        if (lo >= 20) break;
      }
      s.style.fontSize = Math.floor(lo) + 'px';
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(box.current!);
    let live = true; void document.fonts?.ready.then(() => live && fit());
    return () => { live = false; ro.disconnect(); };
  }, [text, max, cap]);
  return <div class="fit" ref={box}><div ref={span}>{text}</div></div>;
}
/** Ignores taps for a moment after a screen appears, so a double tap cannot reach the next screen. */
export function useSettled(key: unknown, ms = 550) {
  const [at, setAt] = useState<unknown>(null);
  useEffect(() => { setAt(null); const t = setTimeout(() => setAt(() => key), ms); return () => clearTimeout(t); }, [key]);
  return at === key;
}
