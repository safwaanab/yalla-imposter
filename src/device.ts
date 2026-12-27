import { get } from './store';

/** Built with VITE_TRIAL=1 for preview pages, where files and installing are blocked. */
export const TRIAL = !!import.meta.env.VITE_TRIAL;

/* ---- sound: every effect is generated here, so there are no audio files ---- */
let ctx: AudioContext | null = null;
export function unlockSound() {
  try {
    ctx ??= new (window.AudioContext ?? (window as any).webkitAudioContext)();
    if (ctx.state !== 'running') void ctx.resume();
  } catch { ctx = null; }
}
function note(freq: number, at: number, len: number, type: OscillatorType = 'triangle', vol = 0.25, slideTo?: number) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.03);
}
const FX = {
  tap: () => note(420, 0, 0.07, 'triangle', 0.14, 300),
  /** Turning a card over. The same for every role. */
  flip: () => note(300, 0, 0.12, 'triangle', 0.16, 520),
  tick: () => note(1175, 0, 0.06, 'square', 0.06),
  end: () => { note(294, 0, 0.2, 'square', 0.12); note(220, 0.2, 0.5, 'square', 0.12); },
  /** A soft knock while everybody waits for the reveal. */
  knock: () => { note(150, 0, 0.12, 'sine', 0.4, 70); note(150, 0.28, 0.12, 'sine', 0.4, 70); note(150, 0.56, 0.12, 'sine', 0.4, 70); },
  reveal: () => note(260, 0, 0.35, 'triangle', 0.22, 780),
};
export function play(name: keyof typeof FX) {
  if (!get().settings.sound || !ctx) return;
  try { FX[name](); } catch { /* sound is a bonus, never a blocker */ }
}

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;
export function buzz(pattern: number | number[]) {
  if (canVibrate && get().settings.vibrate) navigator.vibrate(pattern);
}

/* ---- screen: keep awake, full screen, landscape ---- */
let lock: any = null, wantLock = false;
async function takeLock() {
  if (!wantLock || lock || document.visibilityState !== 'visible') return;
  try { lock = await (navigator as any).wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
}
document.addEventListener('visibilitychange', takeLock);
export function keepAwake(on: boolean) {
  wantLock = on && get().settings.awake;
  if (wantLock) void takeLock(); else { void lock?.release?.(); lock = null; }
}
export const isTouch = matchMedia('(pointer: coarse)').matches;
export const isInstalled = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as any).standalone === true;
export const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---- files ---- */
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
/* ---- install ---- */
let prompt: any = null;
export const onInstallable = new Set<() => void>();
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; onInstallable.forEach(f => f()); });
export const canInstall = () => !!prompt;
export async function install() { const p = prompt; prompt = null; await p?.prompt(); onInstallable.forEach(f => f()); }
export const protectStorage = () => { void navigator.storage?.persist?.().catch(() => false); };
