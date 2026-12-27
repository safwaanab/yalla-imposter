// Draws the app icons from the logo. Run again after changing MARK in src/ui/art.ts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const mark = JSON.parse(readFileSync('src/ui/art.ts', 'utf8').match(/export const MARK = (".*");/)[1]);
const svg = (pad, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${r}" fill="#1E1450"/><svg x="${pad}" y="${pad}" width="${512 - 2 * pad}" height="${512 - 2 * pad}" viewBox="0 0 120 140">${mark}</svg></svg>`;
mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon.svg', svg(56, 116));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }), p = await b.newPage();
for (const [n, s, pad, r] of [['icon-192', 192, 56, 116], ['icon-512', 512, 56, 116], ['icon-maskable-512', 512, 104, 0], ['apple-touch-icon', 180, 62, 0]]) {
  await p.setViewportSize({ width: s, height: s });
  await p.setContent(`<style>*{margin:0}svg{display:block}</style><div style="width:${s}px">${svg(pad, r)}</div>`);
  await p.screenshot({ path: `public/icons/${n}.png`, omitBackground: true });
}
await b.close();
