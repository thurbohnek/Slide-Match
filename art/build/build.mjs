// build.mjs – node art/build/build.mjs [source-folder] [target-folder] : game/ -> dist/ (one command: art/build/build.sh)
// core.js = what the home screen needs (everything main.js reaches by plain imports). level.js, town.js, more.js = the parts of js/parts.js.
// A module belongs to the first part that needs it; a later part takes it from there, so every part is ONE file and nothing loads in chains.
import * as esbuild from 'esbuild'; import * as acorn from 'acorn'; import postcss from 'postcss';
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { gzipSync } from 'zlib'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.resolve(process.argv[2] || HERE + '/../../game'), OUT = path.resolve(process.argv[3] || HERE + '/../../dist');
const TMP = fs.mkdtempSync('/tmp/skyv-build-'), die = m => { console.error('BUILD FAILED: ' + m); process.exit(1); };
const hash = (...x) => { const h = createHash('sha256'); for (const b of x) h.update(b); return h.digest('hex').slice(0, 8); };
const TARGET = ['es2021', 'chrome90', 'safari15', 'firefox90'];
const PARTS = [['core', ['main']], ['level', ['ui-level', 'run']], ['town', ['ui-town']], ['more', ['ui-more']]];

// ---- modules: imports and exports
const mods = new Map();
function mod(n) {
  if (mods.has(n)) return mods.get(n);
  const src = fs.readFileSync(`${SRC}/js/${n}.js`, 'utf8'), ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }), m = { n, src, deps: [], uses: new Map(), ex: new Set() }; mods.set(n, m);
  const pat = p => p.type === 'Identifier' ? [p.name] : p.type === 'ObjectPattern' ? p.properties.flatMap(q => pat(q.value || q.argument)) : p.type === 'ArrayPattern' ? p.elements.filter(Boolean).flatMap(pat) : p.type === 'AssignmentPattern' ? pat(p.left) : pat(p.argument);
  for (const s of ast.body) {
    if (s.source) { const d = s.source.value.replace(/^\.\/|\.js$/g, ''); if (!/^\.\/[\w.-]+\.js$/.test(s.source.value)) die(`${n}.js imports ${s.source.value}`); if (!m.deps.includes(d)) m.deps.push(d);
      const u = m.uses.get(d) || new Set(); m.uses.set(d, u); for (const k of s.specifiers || []) u.add(k.type === 'ImportNamespaceSpecifier' ? '*' : k.type === 'ImportDefaultSpecifier' ? 'default' : (k.imported || k.local).name); if (s.type === 'ExportAllDeclaration') die(`export * in ${n}.js`); }
    if (s.type === 'ExportNamedDeclaration') { for (const k of s.specifiers) m.ex.add(k.exported.name); const d = s.declaration; if (d) for (const x of d.id ? [d.id.name] : d.declarations.flatMap(v => pat(v.id))) m.ex.add(x); }
    if (s.type === 'ExportDefaultDeclaration') m.ex.add('default');
  }
  return m;
}
const owner = new Map([['parts', 'core']]);
for (const [p, entries] of PARTS) { const go = n => { if (owner.has(n)) return; owner.set(n, p); mod(n).deps.forEach(go); }; entries.forEach(go); }
for (const bad of ['board', 'engine', 'run', 'tilecanvas', 'tilepaint', 'town3d', 'photo', 'fx']) if (owner.get(bad) === 'core') console.warn(`WARNING: ${bad}.js is reached from the home screen by plain imports; the first load grows`);
// what later parts take from earlier ones
const wanted = new Map();
for (const m of mods.values()) for (const [d, names] of m.uses) { const a = owner.get(m.n), b = owner.get(d); if (a === b || d === 'parts') continue; const w = wanted.get(d) || new Set(); wanted.set(d, w); for (const x of names.has('*') ? mod(d).ex : names) { if (!mod(d).ex.has(x)) die(`${m.n}.js wants ${x} from ${d}.js`); w.add(x); } }
const id = (m, x) => m.replace(/\W/g, '_') + '$' + x;

// ---- pictures: one folder, named after its contents (a new version never meets old pictures in a cache)
const imgs = fs.readdirSync(SRC + '/img').filter(f => /\.(webp|png|jpg|svg)$/.test(f)).sort(), IMG = 'i-' + hash(...imgs.flatMap(f => [f, fs.readFileSync(`${SRC}/img/${f}`)]));
const prep = (n, src) => {
  src = src.replaceAll("'../img/'", `'../${IMG}/'`).replaceAll('"../img/"', `"../${IMG}/"`);
  src = src.replaceAll('\\/img\\/(', `\\/${IMG}\\/(`);      // the pattern in tileworker.js that knows a sheet by its address
  if (/\bimg\\?\//.test(src.replace(/(^|\s)\/\/.*$/gm, ''))) die(`${n}.js writes ../img/ in a form the build does not know`);
  // a dynamic import inside a module: the part that owns it (worker files keep theirs out)
  return src;
};
const LOADER = `export const REG = {};
const FILE = { level: './level.js', town: './town.js', more: './more.js' }, WAIT = [300, 1000, 2500, 5000], jobs = {};
async function get(name) {
  for (let i = 0; ; i++) {
    try { return await import(FILE[name] + (i ? '?r=' + i : '')); }
    catch (e) { if (i >= WAIT.length) throw e; await new Promise(r => setTimeout(r, WAIT[i])); }
  }
}
export const loadPart = name => REG[name] ? Promise.resolve(REG[name]) : jobs[name] || (jobs[name] = (name === 'level' ? get(name) : Promise.all([get(name + '') , loadPart('level')]).then(r => r[0])).then(m => { m.css?.(); return REG[name] = m; }).finally(() => { jobs[name] = null; }));
`;
// town and more read REG.level while they start, so level must be there first
const LOADER2 = LOADER.replace("Promise.all([get(name + '') , loadPart('level')]).then(r => r[0])", "(fetchAhead(name), loadPart('level')).then(() => get(name))") + `
export const ahead = name => fetchAhead(name);
function fetchAhead(name) { try { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = new URL(FILE[name], import.meta.url).href; document.head.appendChild(l); } catch (e) {} }
`;
const plugin = part => ({ name: 'parts', setup(b) {
  b.onResolve({ filter: /^@entry$/ }, () => ({ path: part, namespace: 'entry' }));
  b.onLoad({ filter: /.*/, namespace: 'entry' }, () => { const L = []; const es = PARTS.find(p => p[0] === part)[1];
    if (part === 'core') L.push("import './main.js'; export { REG } from './parts.js';"); else if (part === 'level') L.push("export * as screens from './ui-level.js'; export * as run from './run.js'; export { css } from '@css';"); else L.push(`export * as screens from './${es[0]}.js'; export { css } from '@css';`);
    for (const [m, w] of wanted) if (owner.get(m) === part) L.push(`export { ${[...w].map(x => `${x} as ${id(m, x)}`).join(', ')} } from './${m}.js';`);
    for (const x of dyn) if (owner.get(x) === part) L.push(`export * as dyn_${x.replace(/\W/g, '_')} from './${x}.js';`);
    return { contents: L.join('\n'), resolveDir: SRC + '/js' }; });
  b.onResolve({ filter: /^@css$/ }, () => ({ path: 'css', namespace: 'css' }));
  b.onLoad({ filter: /.*/, namespace: 'css' }, () => ({ contents: `import { REG } from './core.js';
const R = ${JSON.stringify(cssRest[part])};
export const css = () => { const s = document.getElementById('css'); if (!s || !R) return; const C = REG.css || (REG.css = s.textContent.split('/*@*/')); for (const i in R) C[i] = R[i]; s.textContent = C.join(''); };` }));
  b.onResolve({ filter: /^\.\/core\.js$/ }, () => ({ path: './core.js', external: true }));
  b.onResolve({ filter: /^\.\/[\w.-]+\.js$/ }, a => { const n = a.path.slice(2, -3);
    if (a.kind === 'dynamic-import') { if (!owner.has(n)) die(`import('./${n}.js') has no owner`); return owner.get(n) === part ? { path: `${SRC}/js/${n}.js` } : { path: n, namespace: 'dyn' }; }
    if (!owner.has(n)) die(`${n}.js has no owner`);
    return owner.get(n) === part || part === 'worker' ? { path: `${SRC}/js/${n}.js` } : { path: n, namespace: 'ext' }; });
  b.onLoad({ filter: /.*/, namespace: 'ext' }, a => { const w = [...(wanted.get(a.path) || [])], o = owner.get(a.path);
    return { resolveDir: SRC + '/js', contents: o === 'core' ? `export { ${w.map(x => `${id(a.path, x)} as ${x}`).join(', ')} } from './core.js';` : `import { REG } from './core.js'; const r = REG.${o};\n` + w.map(x => `export const ${x} = r.${id(a.path, x)};`).join('\n') }; });
  b.onLoad({ filter: /\/js\/[\w.-]+\.js$/ }, a => { const n = path.basename(a.path, '.js'); if (n === 'parts') return { contents: LOADER2 }; let src = prep(n, fs.readFileSync(a.path, 'utf8'));
    // import('./x.js') of a module in another part: through that part
    src = src.replace(/\bimport\('\.\/([\w.-]+)\.js'\)/g, (m, x) => { const o = owner.get(x); if (!o || o === part) return m; dyn.add(x); return `__part('${o}').then(m => m.${'dyn_' + x.replace(/\W/g, '_')})`; });
    if (src.includes('__part(')) src = "import { loadPart as __part } from './parts.js';\n" + src;
    return { contents: src }; });
} });
const dyn = new Set();
for (const m of mods.values()) for (const [, x] of m.src.matchAll(/\bimport\('\.\/([\w.-]+)\.js'\)/g)) if (m.n !== 'parts' && owner.get(x) !== owner.get(m.n)) { dyn.add(x); const w = wanted.get(x) || new Set(); wanted.set(x, w); }
let cssRest = { level: {}, town: {}, more: {} };
const opt = { bundle: true, format: 'esm', minify: true, target: TARGET, legalComments: 'none', charset: 'utf8', write: false, logLevel: 'error', absWorkingDir: SRC };
async function bundle(part) {
  const r = await esbuild.build({ ...opt, entryPoints: ['@entry'], outfile: part + '.js', plugins: [plugin(part), { name: 'dyn', setup() {} }], metafile: true });
  return { text: r.outputFiles[0].text, meta: r.metafile };
}

// ---- css: the rules the home screen can use go into index.html; the others travel in level.js and are put back between them, in their old order
function splitCss(coreText, html, later) {      // later: {level: text, …}, in the order the parts can come
  const all = ['style', 'scenes'].map(f => fs.readFileSync(`${SRC}/css/${f}.css`, 'utf8')).join('\n'), know = text => { const words = new Set(text.match(/[\w-]+/g)), pre = new Set();
    for (const m of text.matchAll(/([A-Za-z][\w-]*[-_a-z])(?:\$\{|["'`]\s*\+)/g)) pre.add(m[1]);
    const prefixes = [...pre].filter(x => x.length > 1); return c => words.has(c) || prefixes.some(p => c.startsWith(p)); };
  const fits = (sel, known) => sel.split(/,(?![^(]*\))/).some(s => (s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '').replace(/:(?:is|where)\((?:[^()]|\([^()]*\))*\)/g, m => m.includes(',') ? '' : m).match(/\.-?[A-Za-z_][\w-]*/g) || []).every(c => known(c.slice(1))));
  // whose rule is it? a part may only wait for a rule that nothing before it can use: core, core+level; what two later parts could both use goes to level
  const kCore = know(coreText + html), kLevel = know(coreText + html + later.level), kTown = know(coreText + html + later.level + later.town), kMore = know(coreText + html + later.level + later.more);
  const who = sel => fits(sel, kCore) ? 'core' : fits(sel, kLevel) ? 'level' : fits(sel, kTown) ? (fits(sel, kMore) ? 'level' : 'town') : fits(sel, kMore) ? 'more' : 'level';
  const root = postcss.parse(all), frames = new Map(), items = []; root.walkComments(c => { c.remove(); });
  const walk = (box, wrap) => box.each(n => {
    if (n.type === 'rule') items.push({ t: wrap(n.toString()), who: who(n.selector) });
    else if (n.type === 'atrule' && /keyframes$/.test(n.name)) { const f = { t: wrap(n.toString()), kf: n.params }; items.push(f); }
    else if (n.type === 'atrule' && /^(media|supports|container)$/.test(n.name)) walk(n, x => wrap(`@${n.name} ${n.params}{${x}}`));
    else items.push({ t: wrap(n.toString() + (n.nodes ? '' : ';')), who: 'core' });
  });
  walk(root, x => x);
  const uses = p => items.filter(x => x.who === p).map(x => x.t).join(' '), W = (...t) => new Set(t.join(' ').match(/[\w-]+/g)), nm = { core: W(uses('core'), coreText), level: W(uses('level'), later.level), town: W(uses('town'), later.town), more: W(uses('more'), later.more) };
  for (const f of items) if (f.kf) f.who = nm.core.has(f.kf) ? 'core' : nm.level.has(f.kf) || nm.town.has(f.kf) === nm.more.has(f.kf) ? 'level' : nm.town.has(f.kf) ? 'town' : 'more';
  // neighbours together; slot 0, 1, 2 … in the old order, home has the text of its own slots and gaps for the others
  const runs = []; for (const x of items) { const l = runs.at(-1); if (l && l.who === x.who) l.t += x.t; else runs.push({ who: x.who, t: x.t }); }
  const min = t => { const r = esbuild.transformSync(t, { loader: 'css', minify: true, legalComments: 'none', charset: 'utf8' }); if (r.warnings.length) console.warn(r.warnings.slice(0, 3).map(w => w.text + ' ' + (w.location?.lineText || '').slice(0, 100)).join('\n')); return r.code.trim(); };
  const rest = { level: {}, town: {}, more: {} }; runs.forEach((r, i) => { if (r.who !== 'core') rest[r.who][i] = min(r.t); });
  return { home: runs.map(r => (r.who === 'core' ? min(r.t) : '')).join('/*@*/'), rest };
}

// ---- go
const files = new Map();
let html = fs.readFileSync(SRC + '/index.html', 'utf8');
const core = await bundle('core'), css = splitCss(core.text, html, { level: (await bundle('level')).text, town: (await bundle('town')).text, more: (await bundle('more')).text });
cssRest = css.rest;
const js = { 'core.js': core.text }; const metas = { core: core.meta };
for (const p of ['level', 'town', 'more']) { const r = await bundle(p); js[p + '.js'] = r.text; metas[p] = r.meta; }
// workers: every new Worker(new URL('./x.js', …)) gets a file of its own, complete, that runs as a module and as a classic worker (blob: in a frame without origin)
const workers = new Set(); for (const m of mods.values()) for (const [, x] of m.src.matchAll(/new URL\('\.\/([\w.-]+)\.js', import\.meta\.url\)/g)) workers.add(x);
for (const w of workers) { const r = await esbuild.build({ ...opt, format: 'iife', define: { 'import.meta.url': 'location.href' }, entryPoints: [`${SRC}/js/${w}.js`], outfile: w + '.js', plugins: [{ name: 'img', setup(b) { b.onLoad({ filter: /\/js\/[\w.-]+\.js$/ }, a => ({ contents: prep(path.basename(a.path, '.js'), fs.readFileSync(a.path, 'utf8')) })); } }] }); if (js[w + '.js']) die('two files called ' + w); js[w + '.js'] = r.outputFiles[0].text; }
for (const [n, t] of Object.entries(js)) { if (/\beval\(|new Function\(/.test(t)) die(`eval in ${n}`); if (/["'`]https?:\/\/(?!www\.w3\.org)/.test(t)) die(`an outside address in ${n}: ` + t.match(/["'`]https?:\/\/(?!www\.w3\.org).{0,60}/)[0]); if (/__part\(|@entry/.test(t)) die('unfinished import in ' + n); }

// ---- font: only the characters that occur in the game (all of plain ASCII, and what the strings use beyond it)
const fcss = fs.readFileSync(SRC + '/css/font.css', 'utf8'), b64 = /url\(["']?data:font\/woff2;base64,([^"')]+)/.exec(fcss)?.[1] || die('no font in font.css'), face = /@font-face\s*\{([^}]*)\}/.exec(fcss)[1], ofl = /\/\*([\s\S]*?)\*\//.exec(fcss)[1].trim() + '\n';
const unesc = t => t.replace(/\\u\{?([0-9a-fA-F]{4,6})\}?/g, (m, h) => String.fromCodePoint(parseInt(h, 16)));
const chars = new Set([...unesc(Object.values(js).join('') + html + css.home + Object.values(css.rest).flatMap(o => Object.values(o)).join(''))].filter(c => c.codePointAt(0) > 126 && c.codePointAt(0) < 0x1f000)); for (let i = 32; i < 127; i++) chars.add(String.fromCharCode(i)); for (const c of '’‘“”–—…×·•é\u00a0') chars.add(c);
fs.writeFileSync(TMP + '/f.woff2', Buffer.from(b64, 'base64')); fs.writeFileSync(TMP + '/t.txt', [...chars].join(''));
const fontInfo = JSON.parse(execFileSync(HERE + '/../venv/bin/python', [HERE + '/font.py', TMP + '/f.woff2', TMP + '/t.txt', TMP + '/o.woff2'], { encoding: 'utf8' }));
const font = fs.readFileSync(TMP + '/o.woff2'), FONT = `font/baloo2-${hash(font)}.woff2`; const INLINE = process.env.FONT === 'inline';      // for a host that does not let a page use its own font files
if (!INLINE) files.set(FONT, font); files.set('font/OFL.txt', Buffer.from(ofl));
const weight = /font-weight:\s*([^;]+)/.exec(face)?.[1] || '400 800';
const fontCss = `@font-face{font-family:"Baloo 2";font-style:normal;font-weight:${weight};font-display:swap;src:url(${INLINE ? 'data:font/woff2;base64,' + font.toString('base64') : FONT}) format("woff2")}` + fontInfo.fallback;
const fam = t => t.replace(/(["'])Baloo 2\1,/g, m => m + '"Baloo F",');

// ---- index.html
// core.js did not arrive: load the page again, three times at most; then say so
const RETRY = "var n=3;try{n=+sessionStorage.getItem('skyv-try')||0;sessionStorage.setItem('skyv-try',n+1)}catch(e){}if(n<3)setTimeout(function(){location.reload()},1500*(n+1));else{try{sessionStorage.removeItem('skyv-try')}catch(e){}document.querySelector('.boot p').outerHTML='<small style=&quot;font-size:18px;margin-top:20vh&quot;>The game did not load.<br>Check your connection and reload.</small>'}";
const JS = 'j-' + hash(...Object.entries(js).flat(), IMG);
for (const [n, t] of Object.entries(js)) files.set(`${JS}/${n}`, Buffer.from(fam(t.replaceAll('\\"Baloo 2\\",', '\\"Baloo 2\\",\\"Baloo F\\",')))); for (const f of imgs) files.set(`${IMG}/${f}`, fs.readFileSync(`${SRC}/img/${f}`));
const one = (re, by) => { const n = html.match(new RegExp(re.source, re.flags + (re.flags.includes('g') ? '' : 'g')))?.length; if (n !== 1) die(`index.html: ${re} found ${n || 0} times`); html = html.replace(re, () => by); };
let early = fs.readFileSync(SRC + '/js/early.js', 'utf8'); if (!/\/\/<dev[\s\S]*\/\/dev>/.test(early) || !early.includes("base + 'img/'")) die('early.js has another form');
early = esbuild.transformSync(early.replace(/\/\/<dev[\s\S]*?\/\/dev>/g, '').replace(/base \+ 'img\/'/g, `'${IMG}/'`), { minify: true, target: TARGET }).code.trim();
html = html.replace(/<!--[\s\S]*?-->\n?/g, '');
one(/<link rel="stylesheet" href="css\/font\.css">/, `<link rel="modulepreload" href="${JS}/core.js" fetchpriority="high">` + (INLINE ? '' : `\n<link rel="preload" as="font" type="font/woff2" href="${FONT}" crossorigin>`));
one(/<script src="js\/early\.js"><\/script>/, `<script>${early}</script>`);
one(/<style>([\s\S]*?)<\/style>/, '<style>' + fontCss + fam(esbuild.transformSync(/<style>([\s\S]*?)<\/style>/.exec(html)[1], { loader: 'css', minify: true, charset: 'utf8' }).code.trim()) + '</style>');
one(/<\/head>/, `<style id="css">${fam(css.home)}</style>\n</head>`);
one(/<link rel="stylesheet" href="css\/style\.css">\n?/, ''); one(/<link rel="stylesheet" href="css\/scenes\.css">\n?/, '');
one(/<script type="module" src="js\/main\.js"><\/script>/, `<script type="module" src="${JS}/core.js" onerror="${RETRY}"></script>`);
files.set('index.html', Buffer.from(html));

// ---- write: only our own folder, old versions removed
fs.mkdirSync(OUT, { recursive: true }); for (const f of fs.readdirSync(OUT)) if (/^(index\.html|font|[ij]-[0-9a-f]{8})$/.test(f)) fs.rmSync(path.join(OUT, f), { recursive: true }); else die(`${OUT} holds ${f}, which this build did not make`);
for (const [f, b] of files) { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); }
fs.rmSync(TMP, { recursive: true });
const list = [...files.keys()].sort(); fs.writeFileSync(HERE + '/files.txt', list.join('\n') + '\n');
const kb = b => (b / 1000).toFixed(1).padStart(7), gz = f => gzipSync(files.get(f), { level: 9 }).length;
for (const f of list) if (!/webp$/.test(f)) console.log(kb(files.get(f).length), 'kB,', kb(/woff2$/.test(f) ? files.get(f).length : gz(f)), 'sent', f);
console.log(`css: ${kb(css.home.length)} kB in index.html, ${Object.entries(css.rest).map(([p, o]) => `${kb(Object.values(o).join('').length)} kB in ${p}.js`).join(', ')}. font: ${chars.size} characters.`);
console.log(`${list.length} files, ${kb([...files.values()].reduce((a, b) => a + b.length, 0))} kB in all -> ${OUT}   (list: art/build/files.txt)`);
if (process.env.META) for (const [p, m] of Object.entries(metas)) console.log(p, Object.entries(Object.values(m.outputs)[0].inputs).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput).map(([k, v]) => path.basename(k) + ' ' + (v.bytesInOutput / 1000).toFixed(1)).join(', '));
