// Baut offline.html: EINE Datei mit allem (Code, three.js, KaTeX, Schriften, Messwerte),
// die per Doppelklick ohne Server und ohne Internet läuft.
//
// Aufruf (im Ordner planck-led):  npm install   (einmalig)
//                                 npm run offline
//
// Warum? Browser blockieren JavaScript-Module und das Nachladen von Dateien,
// wenn eine Seite als file:// geöffnet wird. Deshalb wird hier alles eingebettet.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (...p) => path.join(root, ...p);
const read = (p, enc = 'utf8') => readFile(rel(p), enc);

// --- 1. JavaScript bündeln (inkl. three.js und KaTeX) ---
const js = await esbuild.build({
  entryPoints: [rel('js/main.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: 'es2020',
  legalComments: 'none',
  alias: {
    three: rel('lib/three/build/three.module.js'),
    katex: rel('lib/katex/katex.mjs'),
  },
  plugins: [
    {
      // "three/addons/..." → lib/three/addons/...
      name: 'three-addons',
      setup(b) {
        b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: rel('lib/three/addons', a.path.slice('three/addons/'.length)) }));
      },
    },
  ],
});
let bundle = js.outputFiles[0].text;

// --- 2. CSS mit eingebetteten Schriften ---
const woff2 = async (p) => `url(data:font/woff2;base64,${(await readFile(rel(p))).toString('base64')}) format('woff2')`;

let fontsCss = await read('lib/fonts/fonts.css');
for (const [, file] of fontsCss.matchAll(/url\(([^)]+\.woff2)\) format\('woff2'\)/g)) {
  const data = await woff2(`lib/fonts/${file}`);
  fontsCss = fontsCss.replace(`url(${file}) format('woff2')`, () => data);
}

let katexCss = await read('lib/katex/katex.min.css');
// KaTeX listet woff2, woff und ttf – eingebettet wird nur woff2 (von allen aktuellen Browsern unterstützt)
const srcs = [...katexCss.matchAll(/src:url\(fonts\/([^)]+)\.woff2\) format\("woff2"\)[^;}]*/g)];
for (const [whole, name] of srcs) {
  const data = `src:${await woff2(`lib/katex/fonts/${name}.woff2`)}`;
  katexCss = katexCss.replace(whole, () => data);
}

const styleCss = await read('style.css');

// --- 3. Messwerte fest einbauen ---
const messwerte = JSON.parse(await read('data/messwerte.json'));

// --- 4. HTML zusammensetzen ---
let html = await read('index.html');
const esc = (s) => s.replace(/<\/(script|style)/gi, '<\\/$1');

// Wichtig: Ersatztexte als Funktion übergeben – sonst würden "$&" o. Ä. im Bundle als Muster ausgewertet
html = html.replace(
  /<!-- Alle Bibliotheken[\s\S]*?<\/script>\n/,
  () =>
    `<!-- Automatisch erzeugt von tools/build-offline.mjs – nicht von Hand bearbeiten! -->\n` +
    `    <style>${esc(fontsCss)}\n${esc(katexCss)}\n${esc(styleCss)}</style>\n`,
);
// Die Weiterleitung auf offline.html wird hier natürlich nicht gebraucht
html = html.replace(/ *\/\/ OFFLINE-WEICHE-START[\s\S]*?\/\/ OFFLINE-WEICHE-ENDE\n/, '');
html = html.replace(/ *\/\/ MODUL-LADEN-START[\s\S]*?\/\/ MODUL-LADEN-ENDE\n/, '');
html = html.replace(
  '</body>',
  () =>
    `  <script>window.__MESSWERTE__ = ${esc(JSON.stringify(messwerte))};</script>\n` +
    `    <script>${esc(bundle)}</script>\n  </body>`,
);

const extern = html.match(/src="js\/|MODUL-LADEN|OFFLINE-WEICHE|href="(lib|style)|type="importmap"/);
if (extern) {
  console.error('…' + html.slice(Math.max(0, extern.index - 150), extern.index + 80) + '…');
  throw new Error('offline.html verweist noch auf externe Dateien – Build-Skript prüfen!');
}

await writeFile(rel('offline.html'), html);
const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
console.log(`offline.html geschrieben (${kb} KB) – ${srcs.length} KaTeX-Schriften eingebettet.`);
