import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { brand } from './src/brand.ts';

const fill = (s: string) => s.replace(/%NAME%/g, brand.name).replace(/%SHORTNAME%/g, brand.shortName).replace(/%DESCRIPTION%/g, brand.description).replace(/%BACKGROUND%/g, brand.background);

/** Fills in the branding, and writes the install manifest and the offline worker with an exact list of files. */
function pwa(): Plugin {
  return {
    name: 'yalla-pwa',
    transformIndexHtml: { order: 'pre', handler: fill },
    generateBundle(_o, bundle) {
      const icons = readdirSync('public/icons');
      const files = ['./', './manifest.webmanifest', ...Object.keys(bundle).filter(f => f !== 'index.html' && !/vietnamese|latin-ext/.test(f)).map(f => './' + f), ...icons.map(f => './icons/' + f)];
      const hash = createHash('sha256');
      for (const f of Object.values(bundle)) hash.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source);
      icons.forEach(f => hash.update(readFileSync('public/icons/' + f)));
      const sw = readFileSync('scripts/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify([...new Set(files)]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify({
        name: brand.name, short_name: brand.shortName, description: brand.description, lang: 'en-GB', id: './', start_url: './', scope: './', display: 'standalone', orientation: 'any',
        background_color: brand.background, theme_color: brand.background, categories: ['games', 'education'],
        icons: [{ src: './icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: './icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      }, null, 2) });
    },
  };
}
export default defineConfig({ base: './', plugins: [preact(), pwa()], build: { target: 'es2020', assetsInlineLimit: 0 }, test: { include: ['tests/*.test.ts'] } } as any);
