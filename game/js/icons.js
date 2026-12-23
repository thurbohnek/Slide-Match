// icons.js – the interface icons as rendered sprites (art/icons -> img/icons.webp, img/icons2.webp).
// Every icon in ui.js is an ordinary drawn <svg data-ic="name">. When a sheet has arrived, one generated style rule per icon
// paints the sprite as the svg's background and hides the drawing: nothing is rendered again, nothing jumps, and without the
// sheet the drawing simply stays. Stars and medals follow their classes (.on/.pop), so all old code that toggles them works.
import { PACKS } from './sprites.data.js';
import { loadPack } from './sprites.js';
const SPECIAL = {
  star: '.star.on,.star.pop,[data-ic=star]', star0: '.star:not(.on):not(.pop)', medal: '.medal.on', medal0: '.medal:not(.on)',
};
const DARK = { star0d: 'star0', medal0d: 'medal0' };
const sel = n => SPECIAL[n] || `[data-ic=${n}]`;
const pc = v => Math.round(v * 1e4) / 1e4 + '%';
function rules(pack) {
  const p = PACKS[pack], url = new URL('../img/' + p.file, import.meta.url).href, all = []; let css = '';
  for (const k in p.s) {
    const n = k.slice(k.indexOf('.') + 1), [x, y, w, h] = p.s[k], pos = `background-position:${pc(x / (p.w - w) * 100)} ${pc(y / (p.h - h) * 100)};background-size:${pc(p.w / w * 100)} ${pc(p.h / h * 100)}`;
    if (DARK[n]) { const s = sel(DARK[n]);
      css += `:root[data-theme=dark] :is(${s}){${pos}}@media (prefers-color-scheme:dark){:root:not([data-theme=light]) :is(${s}){${pos}}}`; continue; }
    all.push(sel(n)); css += `svg:is(${sel(n)}){${pos}}`;
  }
  const A = `svg:is(${all.join()})`;
  return `${A}{background-image:url("${url}");background-repeat:no-repeat}${A}>*{display:none}` + css;
}
const done = new Map();
export function loadIcons(pack = 'icons') {
  if (!done.has(pack)) done.set(pack, loadPack(pack).then(ok => {
    if (!ok || !PACKS[pack]) { done.delete(pack); return false; }
    const st = document.createElement('style'); st.dataset.icons = pack; st.textContent = rules(pack); document.head.appendChild(st);
    document.documentElement.classList.add(pack === 'icons' ? 'ic3' : 'ic3b'); return true;
  }).catch(e => { console.error(e); done.delete(pack); return false; }));
  return done.get(pack);
}
