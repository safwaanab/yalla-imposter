import { useEffect, useState } from 'preact/hooks';
// Small in-memory router that also drives the phone's Back button. The address bar never changes, so no secret can appear in it.
let route = 'home';
const trail: string[] = [];
const subs = new Set<() => void>();
/** Lets a screen take over the Back button. Return true if it was handled. */
export const guard: { back: null | (() => boolean) } = { back: null };
/** One spare history entry sits behind every screen except home, so the phone's Back button reaches us first. */
let armed = false;
const arm = () => { if (armed) return; try { history.pushState({}, ''); armed = true; } catch { /* sandboxed */ } };
const tell = () => { subs.forEach(f => f()); scrollTo(0, 0); };
/** Opens a screen. With replace, the current screen is left out of the Back trail. */
export function go(r: string, replace = false) {
  if (r === route) return;
  if (r === 'home') trail.length = 0; else if (!replace) trail.push(route);
  route = r; arm(); tell();
}
function step() {
  // A finished or running round is never re-entered with Back. It is reached only from the home screen or a play button.
  let to = trail.pop() ?? 'home'; while (to === 'game' && route !== 'game' && !keep.has(route.split(':')[0])) to = trail.pop() ?? 'home';
  route = to; tell();
}
/** Screens opened from the results, which may go back to them. */
const keep = new Set(['cats', 'setup', 'names']);
export const back = () => { if (!guard.back?.()) step(); };
export function startNav() {
  addEventListener('popstate', () => {
    armed = false; if (route === 'home' && !guard.back) return;
    arm(); back();
  });
}
export function useRoute() {
  const [r, setR] = useState(route);
  useEffect(() => { const f = () => setR(route); subs.add(f); f(); return () => { subs.delete(f); }; }, []);
  return r;
}
