// ui-town.js – the town, the gazette and the town photo screen.
// Loaded by ui.js after the home screen (needPart). K: what ui.js shares; its variables that change are read as K.name.
import * as T3 from './town3d.js';
import { flatten, flatFor, bakeStr, bakeForget, stillPic, nightArt, nightVersion } from './townflat.js';
import { createPhoto, drawThumb, photoAspect, VARIANTS } from './photo.js';
import { compile, paint, rest as releaseTiles } from './tilecanvas.js';
import { pictures, cutReady } from './tilepaint.js';
import { fetchPacks, openSprites, cutsDone, sprCut, sprInline, needPack, packMisses, packVersion } from './sprites.js';
import {
    f1, esc, fmt, COLOR_HEX, hash, clamp, ALBUM_SVG, FLAG_SVG, reduced, ICON, TAU_, lerp, STRIDE, smooth, seg, lerpP,
} from './ui.js';
import { COLOR_PL, vibrate, WEEKDAY } from './ui-level.js';


export function create(K, L) {
  const {
    deps, F, data, SOUV_ART, fnS, S, LEVELS, CHAPTERS, townInfo, eveNow, myBirthday, tourUnlocked, mount, lsGet, SKEY, look, chColor,
    RARES, albumKnown, PARTY_SVG, $, sheetCtl, later, openSheets, $$, toast, snd, persist, BKINDS, BOOST, bcount, pushBackStep,
    A, announce, tourBest, anim, figWalk, idlePose, figTurnTo, today, SOUV_DEFS, album, tourJourney,
  } = K;
  const {
    nameHash, gagsDone, whoFace, storyOf, chapterDone, topbar, storyHtml, combosCount, canRehearse, SOUVENIRS, wireBack, rehearse,
    folkSvg, snowmanArt, folkLook, shortDate, rareFig,
  } = L;
  const GZ_SVG = '<svg data-ic="gazette" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" fill="#fff6ea" stroke="currentColor" stroke-width="1.8"/><path d="M6 8h12" stroke="currentColor" stroke-width="2.4"/><path d="M6 12h5M6 15h5M6 18h5" stroke="currentColor" stroke-width="1.4"/><rect x="13" y="11" width="5" height="7" rx="1" fill="#ef476f"/></svg>';

  // ═══════════════════════════════════════════ BYEN ═══════════════════════════════════════════
  // Pass 3: byen bygges av «hjelpere» (reddede figurer som ikke er brukt ennå). Spilleren velger selv neste prosjekt
  // (2–3 kort med pris). Scenen tegner det som er bygd; prosjektene du kan velge nå står som lyse silhuetter.
  // Kapittel-historiene (CHAPTERS[].story) vises én gang når kapittelet er ferdig, og listes under «Town stories».
  // Uten store.townState (eldre store) vises byen som før: terskler for reddede figurer.
  const TH = 480, GROUND = 236, FRONT = 428;
  const HELPER_ICO = () => `<svg class="helper-ico" viewBox="24 -4 52 54" aria-hidden="true">${F.fig(2, { face: 'happy', shadow: false }, 4, { hood: 'bear' })}</svg>`;

  // ── pass 5 wave 2: byen som panorama ──
  // To rader: bak står de høye byggene på bakken, foran de lave tingene langs promenaden. Hvert bygg har sin egen
  // plass (ingen overlapper), bredden vokser med antall bygg og pynt, og på mobil rulles scenen sideveis.
  // Gående: én gruppe i bakgata (bak forreste rad) og én på promenaden (foran alt).
  const KIND_RX = [['rink', /rink|skat|sled|snow|winter|frost|^ice|\bice\b/], ['houses', /house|home|cottage/], ['bakery', /bak|bread|bun|caf|shop/], ['square', /square|party|plaza/], ['circus', /circus|tent/],
    ['fountain', /fountain/], ['carousel', /carousel|merry/], ['bandstand', /band|music|gazebo/], ['ferris', /ferris|wheel/],
    ['bridge', /bridge|lantern/], ['stage', /stage|festival|theat/], ['garden', /garden|flower|park/], ['balloon', /balloon|airship/],
    ['playground', /play|swing/], ['lighthouse', /lighthouse|tower/]];
  const kindOf = p => {
    if (p && p.__kind) return p.__kind;
    for (const [k, rx] of KIND_RX) if (rx.test(String(p.id).toLowerCase())) return k;
    for (const [k, rx] of KIND_RX) if (rx.test(String(p.name || '').toLowerCase())) return k;
    return 'generic';
  };
  const ROW_OF = { houses: 'B', bakery: 'B', circus: 'B', ferris: 'B', stage: 'B', balloon: 'B', lighthouse: 'B', generic: 'B', clock: 'B', treehouse: 'B', fireworks: 'B',
    square: 'F', garden: 'F', fountain: 'F', carousel: 'F', bandstand: 'F', bridge: 'F', rink: 'F', playground: 'F', statue: 'F', pond: 'F', stall: 'F' };
  // utsnitt rundt bygget: [x0, y0, w, h] relativt til (midten, bunnlinja) – brukes til plass i raden og til kortene
  const KIND_BOX = { houses: [-100, -145, 200, 150], bakery: [-54, -118, 108, 122], square: [-76, -108, 152, 112], circus: [-96, -172, 192, 176],
    fountain: [-64, -90, 128, 106], carousel: [-76, -124, 152, 138], bandstand: [-62, -112, 124, 122], ferris: [-80, -178, 160, 182],
    bridge: [-88, -100, 176, 112], stage: [-72, -124, 144, 128], garden: [-72, -34, 144, 40], balloon: [-46, -170, 92, 174], playground: [-64, -84, 128, 94],
    lighthouse: [-36, -160, 72, 166], rink: [-104, -86, 208, 92], generic: [-50, -110, 100, 114],
    // pynt (pass 5 wave 2)
    statue: [-34, -112, 68, 116], pond: [-84, -44, 168, 50], clock: [-34, -184, 68, 188], fireworks: [-32, -176, 64, 180], treehouse: [-76, -176, 152, 180],
    stall: [-80, -152, 160, 156], lamps: [-22, -96, 44, 100], benches: [-38, -40, 76, 44], flowerbeds: [-64, -34, 128, 38], bunting: [-72, -64, 144, 52], paint: [-34, -62, 68, 66] };
  // pynt: som egne ting i en rad, eller lagt utover hele byen (lykter, benker, blomster, flagg, maling)
  const DECOR_PLACE = { statue: 'F', pond: 'F', clock: 'B', fireworks: 'B', treehouse: 'B' };
  // tegning (x = midten, y = bunnlinja)
  function projArt(kind, x, y, p = {}) {
    if (!p.__drawn && T3.townReady()) { const a = T3.art(kind, x, y, art3(p)); if (a) return a; }
    switch (kind) {
      case 'houses': return houses(x - 94, y, p.__paint);
      case 'bakery': return bakery(x, y);
      case 'square': return festplass(x - 70, y, 140);
      case 'circus': return circusTent(x - 92, y);
      case 'fountain': return fountain(x, y);
      case 'carousel': return carousel(x, y);
      case 'bandstand': return bandstand(x, y);
      case 'ferris': return ferris(x, y);
      case 'bridge': return creek(x, y) + lanternBridge(x, y);
      case 'rink': return iceRink(x, y);
      case 'stage': return festStage(x, y);
      case 'garden': return garden(x, y, true);
      case 'balloon': return balloonPort(x, y);
      case 'playground': return playground(x, y);
      case 'lighthouse': return lighthouse(x, y);
      case 'statue': return statue(x, y);
      case 'pond': return pond(x, y);
      case 'clock': return clockTower(x, y);
      case 'fireworks': return fireworkTower(x, y);
      case 'treehouse': return treehouse(x, y);
      case 'stall': return souvenirStall(x, y, p.__souv || []);
      case 'lamps': return lampPost(x, y);
      case 'benches': return bench(x, y);
      case 'flowerbeds': return garden(x, y, true);
      case 'bunting': return buntingArc(x - 66, x + 66, y - 52, 14);
      case 'paint': return paintPot(x, y);
      default: return cottage(x, y, nameHash(p.id));
    }
  }
  const ROW_GAP = 30, EDGE = 34;
  const art3 = p => ({ tier: p.__tier | 0, gag: !!p.__gag, paint: !!p.__paint, hood: data.hood || 'bear', souv: p.__souv || [], souvArt: SOUV_ART, mini: !!p.__mini });
  // info = townInfo() (+ decor, souvenirs) -> {W, items:[{p, kind, row, x, y, state:'built'|'ghost', decor?}]}
  function townLayout(info, minW = 640) {
    const built = new Set(info.built), avail = new Set(info.available.map(p => p.id));
    const rows = { B: [], F: [] };
    for (const p of info.projects) {
      const state = built.has(p.id) ? 'built' : avail.has(p.id) ? 'ghost' : null;
      if (!state) continue;
      const kind = kindOf(p);
      rows[ROW_OF[kind] || 'B'].push({ p, kind, state });
    }
    for (const id of info.decor || []) if (DECOR_PLACE[id]) rows[DECOR_PLACE[id]].push({ p: { id: 'decor-' + id, name: '' }, kind: id, state: 'built', decor: true });
    if ((info.souvenirs || []).length) rows.F.push({ p: { id: 'stall', name: 'Souvenir Stall', __souv: info.souvenirs }, kind: 'stall', state: 'built', decor: true });
    const widthOf = L => L.reduce((a, o) => a + KIND_BOX[o.kind][2], 0) + ROW_GAP * Math.max(0, L.length - 1);
    const W = Math.max(minW, Math.ceil(Math.max(widthOf(rows.B), widthOf(rows.F)) + EDGE * 2));
    const items = [];
    for (const r of ['B', 'F']) {
      const L = rows[r]; if (!L.length) continue;
      const w = widthOf(L), slack = Math.max(0, W - EDGE * 2 - w), e = Math.min(150, slack / (L.length + 1));
      // forreste rad forskjøvet litt, så den ikke står rett foran den bakre
      let cx = (W - (w + e * (L.length - 1))) / 2 + (r === 'F' && slack > 80 ? Math.min(40, slack / 8) * (L.length % 2 ? 1 : -1) : 0);
      for (const o of L) {
        const b = KIND_BOX[o.kind];
        items.push({ ...o, row: r, x: f1(cx - b[0]), y: r === 'B' ? GROUND : FRONT });
        cx += b[2] + ROW_GAP + e;
      }
    }
    return { W, items };
  }
  const townDefs = `<defs>
      <linearGradient id="tsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sky1"/><stop offset="1" class="sky2"/></linearGradient>
      <linearGradient id="tgrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="grass1"/><stop offset="1" class="grass2"/></linearGradient>
      <pattern id="tstripe" width="24" height="10" patternUnits="userSpaceOnUse"><rect width="12" height="10" fill="#ef476f"/><rect x="12" width="12" height="10" fill="#fff6ea"/></pattern>
      <pattern id="tstripe2" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#48b7f8"/><rect x="10" width="10" height="10" fill="#fff6ea"/></pattern>
      <pattern id="tstripe3" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="8" height="10" fill="#1fc98e"/><rect x="8" width="8" height="10" fill="#fff6ea"/></pattern>
      <filter id="tstone" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".24 .46 .1 0 .2  .24 .46 .1 0 .19  .24 .46 .1 0 .18  0 0 0 1 0"/></filter>
    </defs>`;
  // skilt foran en planlagt tomt: navn og pris
  // skilt over en planlagt tomt (navn og pris) og en stiplet tomt på bakken
  function plotSign(o, part, sel) {        // pass8 C2: part 'plot' = the marked ground, 'box' = the sign's rectangle, else the sign itself
    const p = o.p, b = KIND_BOX[o.kind] || KIND_BOX.generic, name = String(p.name || ''), w = Math.max(96, Math.min(190, name.length * 9.6 + 26));
    const top = Math.max(52, o.y + b[1] - 6);
    if (part === 'box') return { x0: o.x - w / 2, x1: o.x + w / 2, y0: top - 44, y1: top };
    if (part === 'plot') return `<ellipse class="plot" cx="${o.x}" cy="${o.y - 2}" rx="${f1(b[2] / 2 - 4)}" ry="9"/>`;
    { const b3 = T3.townReady() && T3.sign(0, 0, w, sel); if (b3) return `<g class="tsign t3-sign" transform="translate(${o.x},${f1(top)})">${b3}<text class="tsign-n" x="0" y="-25" text-anchor="middle">${esc(name)}</text>
      <text class="tsign-s" x="0" y="-10" text-anchor="middle">${fmt(p.cost | 0)} helpers</text></g>`; }
    return `<g class="tsign" transform="translate(${o.x},${f1(top)})"><path d="M0,0v8" stroke="#8a6a4a" stroke-width="4" stroke-linecap="round"/>
      <rect x="${f1(-w / 2)}" y="-44" width="${f1(w)}" height="44" rx="9" fill="#fff6ea" stroke="#a86c3c" stroke-width="3"/>
      <text class="tsign-n" x="0" y="-25" text-anchor="middle">${esc(name)}</text>
      <text class="tsign-s" x="0" y="-8" text-anchor="middle">${fmt(p.cost | 0)} helpers</text></g>`;
  }
  // pass6 C2: byggenes oppgraderinger (store.UPGRADES, tre nivåer) synes i byen – egne tillegg for noen bygg, ellers lys,
  // vimpler og en stjerne. upTier(id) -> 0..3
  const upTier = id => { if (!fnS('upgradeTier')) return 0; try { return S.upgradeTier(data, id) | 0; } catch (e) { return 0; } };
  function upgradeArt(kind, x, y, tier) {
    const b = KIND_BOX[kind] || KIND_BOX.generic, L = x + b[0] + 8, R = x + b[0] + b[2] - 8, top = y + b[1] + 4;
    let s = '<g class="upg">';
    const bulbs = (x0, x1, yy, sag = 10) => { let o = `<path d="M${f1(x0)},${f1(yy)} Q${f1((x0 + x1) / 2)},${f1(yy + sag)} ${f1(x1)},${f1(yy)}" fill="none" stroke="#4a2f52" stroke-width="1.2"/>`;
      for (let i = 0; i <= 8; i++) { const k = i / 8, bx = x0 + (x1 - x0) * k, by = yy + sag * 2 * k * (1 - k) * 2 * .5 * 2; o += `<circle class="bulb" style="--i:${i}" cx="${f1(bx)}" cy="${f1(by + 2)}" r="2.6"/>`; } return o; };
    if (kind === 'houses') {
      if (tier >= 1) for (const dx of [0, 62, 128]) s += `<rect x="${x - 94 + dx + 6}" y="${y - 58}" width="42" height="6" rx="2" fill="#8a5a2b"/><circle cx="${x - 94 + dx + 12}" cy="${y - 60}" r="3" fill="#ef476f"/><circle cx="${x - 94 + dx + 26}" cy="${y - 61}" r="3" fill="#ffc43d"/><circle cx="${x - 94 + dx + 40}" cy="${y - 60}" r="3" fill="#ef476f"/>`;
      if (tier >= 2) s += `<g class="smoke"><circle cx="${x - 60}" cy="${y - 128}" r="6"/><circle cx="${x + 4}" cy="${y - 150}" r="7"/><circle cx="${x + 64}" cy="${y - 122}" r="6"/></g>`;
      if (tier >= 3) for (const [dx, h] of [[0, 86], [62, 108], [128, 80]]) s += `<ellipse cx="${x - 94 + dx + 27}" cy="${y - h - 32}" rx="9" ry="5" fill="#3f9a52"/><circle cx="${x - 94 + dx + 24}" cy="${y - h - 35}" r="2.4" fill="#ef476f"/>`;
    } else if (kind === 'bakery') {
      if (tier >= 1) s += `<ellipse cx="${x + 30}" cy="${y - 4}" rx="9" ry="5" fill="#d98a3c"/><ellipse cx="${x + 40}" cy="${y - 4}" rx="7" ry="4" fill="#e6a050"/>`;
      if (tier >= 2) s += `<g transform="translate(${x - 58},${y - 20}) rotate(-30)"><rect x="-4" y="-7" width="26" height="14" rx="5" fill="#6b5a70"/><circle cx="24" cy="0" r="4.5" fill="#fff6ea" stroke="#c98b4b"/></g>`;
      if (tier >= 3) s += `<g opacity=".85"><ellipse cx="${x + 30}" cy="${y - 150}" rx="26" ry="11" fill="#e8c39a"/><ellipse cx="${x + 46}" cy="${y - 158}" rx="14" ry="9" fill="#e8c39a"/></g>`;
    } else if (kind === 'rink') {
      if (tier >= 2) s += `<g><rect x="${x - 128}" y="${y - 40}" width="34" height="30" rx="3" fill="#a86c3c"/><path d="M${x - 132},${y - 38}L${x - 111},${y - 56}L${x - 90},${y - 38}Z" fill="#ef476f"/><rect x="${x - 120}" y="${y - 30}" width="14" height="10" rx="2" class="win"/><circle cx="${x - 103}" cy="${y - 16}" r="4" fill="#fff6ea" stroke="#8a5a2b"/></g>`;
      if (tier >= 3) s += `<path d="M${x},${y - 96}v12" stroke="#4a2f52" stroke-width="1.4"/><circle class="disco" cx="${x}" cy="${y - 78}" r="8" fill="#cfd8e6" stroke="#7d8aa3" stroke-width="1.4"/><path d="M${x - 6},${y - 80}h12M${x - 7},${y - 75}h14M${x},${y - 86}v16" stroke="#fff" stroke-width=".8"/>`;
    } else if (kind === 'bandstand') {
      if (tier >= 1) s += `<path d="M${x - 40},${y - 28}l10,-4v8z" fill="#f4c430" stroke="#b8741a"/>`;
      if (tier >= 2) s += `<ellipse cx="${x + 34}" cy="${y - 20}" rx="9" ry="6" fill="#ef476f" stroke="#a42c4e" stroke-width="1.4"/><ellipse cx="${x + 34}" cy="${y - 24}" rx="9" ry="3" fill="#fff6ea"/>`;
      if (tier >= 3) s += bulbs(x - 62, x + 62, y - 74, 8);
    } else {
      if (tier >= 1) s += bulbs(L, R, top + 10, 12);
      if (tier >= 2) for (const fx of [L + 4, R - 4]) s += `<path d="M${f1(fx)},${f1(top + 30)}V${f1(top - 4)}" stroke="#6b4226" stroke-width="2.4"/><path class="pennant" d="M${f1(fx)},${f1(top - 4)}l14,4l-14,5z" fill="${COLOR_HEX[(Math.round(fx) >> 3) % 6]}"/>`;
      if (tier >= 3) s += `<g transform="translate(${f1(x)},${f1(top - 10)})"><path class="lg-spark upg-star" d="M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10z" fill="#ffc43d"/></g>`;
    }
    return s + '</g>';
  }
  // info = townInfo() + {decor, souvenirs}; L = townLayout(...); opts.just = nettopp bygd (vokser opp), opts.sel = valgt plan
  function townScene(info, L, opts = {}) {
    if (T3.townReady()) return townScene3(info, L, opts);
    const W = L.W, own = new Set(info.decor || []), paint = own.has('paint');
    let s = `${townDefs}<rect width="${W}" height="${TH}" fill="url(#tsky)"/><circle class="sun" cx="${W - 90}" cy="64" r="30"/><g class="clouds">`;
    for (let i = 0, n = Math.max(2, Math.round(W / 300)); i < n; i++) {
      const cx = 80 + i * (W - 120) / Math.max(1, n - 1) + (hash(i, 9) % 60) - 30, cy = 36 + hash(i, 4) % 44, k = .7 + (hash(i, 2) % 5) * .1;
      s += `<g class="cloud c${1 + i % 2}"><ellipse cx="${f1(cx)}" cy="${cy}" rx="${f1(36 * k)}" ry="${f1(13 * k)}"/><ellipse cx="${f1(cx + 24 * k)}" cy="${f1(cy - 9 * k)}" rx="${f1(22 * k)}" ry="${f1(15 * k)}"/></g>`;
    }
    s += '</g>';
    // bakker over hele bredden
    let h2 = `M0,${GROUND - 40}`, h1 = `M0,${GROUND - 16}`;
    for (let x = 0, i = 0; x < W; x += 260, i++) { h2 += ` Q${x + 130},${GROUND - 96 + (i % 2) * 30} ${x + 260},${GROUND - 46 - (i % 3) * 6}`; h1 += ` Q${x + 130},${GROUND - 50 + (i % 2) * 14} ${x + 260},${GROUND - 18}`; }
    s += `<path class="hill2" d="${h2} V${GROUND + 2} H0Z"/><path class="hill1" d="${h1} V${GROUND + 2} H0Z"/>`;
    if (own.has('bunting')) for (let x = 20; x < W - 40; x += 210) s += `<g class="cull" data-x0="${x}" data-x1="${Math.min(W - 10, x + 190)}">${buntingArc(x, Math.min(W - 10, x + 190), GROUND - 150 + (hash(x, 3) % 20), 22)}</g>`;
    const one = o => {
      let art = projArt(o.kind, o.x, o.y, paint ? { ...o.p, __paint: true } : o.p);
      if (o.state === 'built' && !o.decor) { const tier = upTier(o.p.id); if (tier) art += upgradeArt(o.kind, o.x, o.y, tier); if (gagsDone()) art += gagArt(o.kind, o.x, o.y); }
      const bx = KIND_BOX[o.kind] || KIND_BOX.generic, cx0 = f1(o.x + bx[0] - 30), cx1 = f1(o.x + bx[0] + bx[2] + 30), cu = `data-x0="${cx0}" data-x1="${cx1}"`;
      if (o.state === 'built') return o.p.id === opts.just ? `<g class="pj cull just" ${cu} data-pid="${esc(o.p.id)}" style="transform-origin:${o.x}px ${o.y}px">${art}</g>` : `<g class="pj cull" ${cu} data-pid="${esc(o.p.id)}">${art}</g>`;
      if (opts.ghosts === false) return '';
      // pass8 C2: signs are drawn in front of the walkers behind them, so name and price can always be read (walkers avoid standing there)
      signsF += `<g class="ghost-sign ${opts.sel === o.p.id ? 'sel' : ''}">${plotSign(o)}</g>`;
      return `<g class="ghost ${opts.sel === o.p.id ? 'sel' : ''}" data-pid="${esc(o.p.id)}"><g class="ghost-sil" aria-hidden="true">${art}</g>${plotSign(o, 'plot')}</g>`;
    };
    let signsF = '';
    const row = r => L.items.filter(o => o.row === r).map(one).join('');
    s += row('B');
    const rowF = row('F');
    s += `<rect y="${GROUND}" width="${W}" height="${TH - GROUND}" fill="url(#tgrass)"/>
      <path class="road" d="M0,${GROUND + 12} C${W * .3},${GROUND + 4} ${W * .6},${GROUND + 22} ${W},${GROUND + 10} V${GROUND + 96} C${W * .6},${GROUND + 108} ${W * .3},${GROUND + 88} 0,${GROUND + 100}Z"/>`;
    if (own.has('lamps')) for (let x = 70; x < W - 30; x += 170) s += lampPost(x, GROUND + 14);
    s += '<g class="walkers wb"></g>';
    s += `<path class="prom" d="M0,${FRONT - 6} C${W * .35},${FRONT - 12} ${W * .65},${FRONT} ${W},${FRONT - 8} V${TH} H0Z"/>`;
    s += rowF + signsF;
    if (own.has('benches')) {
      const fr = L.items.filter(o => o.row === 'F').sort((a, b) => a.x - b.x), xs = [];
      for (let i = 0; i + 1 < fr.length; i++) { const a = fr[i].x + KIND_BOX[fr[i].kind][0] + KIND_BOX[fr[i].kind][2], b = fr[i + 1].x + KIND_BOX[fr[i + 1].kind][0]; if (b - a > 60) xs.push((a + b) / 2); }
      if (!xs.length) xs.push(W * .25, W * .75);
      for (const x of xs) s += bench(f1(x), FRONT + 6);
    }
    if (own.has('flowerbeds')) {
      const fl = (x, y, c) => `<g class="flower"><path d="M${x},${y}v-9" stroke="#2f8a4a" stroke-width="2"/><circle cx="${x}" cy="${y - 11}" r="4.4" fill="${c}"/><circle cx="${x}" cy="${y - 11}" r="1.6" fill="#fff3c4"/></g>`;
      for (let i = 0, x = 12; x < W; i++, x += 34 + (i % 3) * 6) s += fl(x, TH - 3 - (i % 2) * 4, COLOR_HEX[(i * 5) % 6]);
    }
    s += '<g class="walkers wf"></g>';
    return s;
  }
  // pass9 TOWN: the same town with rendered sprites: sky and hills, ground, trees in the gaps, back row, street, meadow, front row
  function townScene3(info, L, opts = {}) {
    const W = L.W, own = new Set(info.decor || []), paint = own.has('paint'), gag = gagsDone(), box = o => KIND_BOX[o.kind] || KIND_BOX.generic;
    const cull = (a, b, g) => (g ? `<g class="cull" data-x0="${f1(a)}" data-x1="${f1(b)}">${g}</g>` : ''), span = (r, m) => L.items.filter(o => o.row === r).map(o => [o.x + box(o)[0] - m, o.x + box(o)[0] + box(o)[2] + m]);
    let signsF = '', s = townDefs.replace('</defs>', T3.defs() + '</defs>') + T3.sky(W, TH, GROUND);
    if (own.has('bunting')) for (let x = 20; x < W - 40; x += 210) { const e = Math.min(W - 10, x + 190); s += cull(x, e, T3.bunting(x, e, GROUND - 158 + (hash(x, 3) % 20), 22)); }
    const one = o => {
      const q = { ...o.p, __paint: paint, __gag: gag && !o.decor && o.state === 'built', __tier: o.state === 'built' && !o.decor ? upTier(o.p.id) : 0 }, was = o.p.id === opts.just && sprCut(true), art = projArt(o.kind, o.x, o.y, q), b = box(o); if (o.p.id === opts.just) sprCut(was);
      if (o.state === 'built') return `<g class="pj cull${o.p.id === opts.just ? ' just' : ''}" data-x0="${f1(o.x + b[0] - 50)}" data-x1="${f1(o.x + b[0] + b[2] + 50)}" data-pid="${esc(o.p.id)}"${o.p.id === opts.just ? ` style="transform-origin:${o.x}px ${o.y}px"` : ''}>${T3.glowFloor(o.kind, o.x, o.y, b[2], q.__tier)}${art}</g>`;
      if (opts.ghosts === false) return '';
      const sel = opts.sel === o.p.id;
      signsF += `<g class="ghost-sign ${sel ? 'sel' : ''}">${plotSign(o, null, sel)}</g>`;
      return `<g class="ghost ${sel ? 'sel' : ''} cull" data-x0="${f1(o.x + b[0] - 50)}" data-x1="${f1(o.x + b[0] + b[2] + 50)}" data-pid="${esc(o.p.id)}">${T3.item('plot', o.x, o.y - 3, { sx: f1(b[2] / 132 * 100) / 100, s: 1 })}<g class="ghost-sil" aria-hidden="true">${T3.plan(o.kind, o.x, o.y) || art}</g></g>`;
    };
    const row = r => L.items.filter(o => o.row === r).map(one).join('');
    s += T3.ground(W, GROUND) + T3.trees(W, GROUND - 3, span('B', 2), 5) + row('B');
    if (own.has('lamps')) for (let x = 70; x < W - 30; x += 170) s += cull(x - 60, x + 60, T3.lampPool(x, GROUND + 18) + T3.item('lamp', x, GROUND + 14) + T3.lampHalo(x, GROUND - 70));
    let benches = '';
    if (own.has('benches')) {
      const bk = L.items.filter(o => o.row === 'B').sort((a, b) => a.x - b.x), xs = [];      // at the kerb, between two buildings
      for (let i = 0; i + 1 < bk.length; i++) xs.push((bk[i].x + box(bk[i])[0] + box(bk[i])[2] + bk[i + 1].x + box(bk[i + 1])[0]) / 2);
      const ok = xs.filter((x, i) => i > 2 && i % 2); if (!ok.length) ok.push(xs.length ? xs[xs.length - 1] : W * .3);      // (the oven, the slide and the cannon stand in the first gaps)
      for (const x of ok) { const l = 70 + Math.round((x - 70) / 170) * 170, bx = own.has('lamps') && Math.abs(x - l) < 44 ? l + (x < l ? -44 : 44) : x; benches += cull(bx - 50, bx + 50, T3.item('bench', f1(bx), GROUND + 17)); }
    }
    s += benches + '<g class="walkers wb"></g>' + T3.meadow(W, FRONT - 70, span('F', 0));
    s += row('F') + signsF;
    if (own.has('flowerbeds')) for (let i = 0, x = 12; x < W; i++, x += 30 + (i % 3) * 6) s += T3.item('fl' + (i * 5) % 6, x, TH - 1 - (i % 2) * 4);
    return s + '<g class="walkers wf"></g>';
  }
  // lite bilde av ett prosjekt eller én pynt (til kortene)
  function projMini(p, cls = 'proj-art') {
    if (T3.townReady()) { const m = T3.mini(kindOf(p), art3({ ...p, __souv: p.__souv }), cls); if (m) return m; }
    const k = kindOf(p), [x0, y0, w, h] = KIND_BOX[k] || KIND_BOX.generic, pad = 6;
    return `<svg class="${cls} tmini" viewBox="${x0 - pad} ${y0 - pad} ${w + pad * 2} ${h + pad * 2}" aria-hidden="true">${k === 'statue' ? townDefs : ''}${projArt(k, 0, 0, { ...p, __mini: true })}</svg>`;
  }
  // pynt og suvenirer (feature-detect mot store)
  const decorInfo = () => { if (!fnS('decorState')) return null; try { return S.decorState(data); } catch (e) { console.error(e); return null; } };
  const souvenirIds = () => Object.entries(data.souvenirs || {}).filter(([, n]) => (n | 0) > 0).map(([id]) => id);
  const DECOR_LIST = () => (Array.isArray(S.DECORATIONS) ? S.DECORATIONS : []);
  // gående: de siste reddede (navn, hvor, replikk, kjæledyr) – n vokser med hvor mange som bor i byen
  function folkList(n) {
    let out = [];
    if (fnS('townFolk')) { try { out = S.townFolk(data, n) || []; } catch (e) { console.error(e); out = []; } }
    if (!out.length) {
      const people = data.people || [], tot = people.reduce((a, b) => a + Math.max(0, b | 0), 0);
      for (let i = 0; i < n && tot; i++) {
        let x = hash(i, 31) % tot, c = 0; for (; c < 6; c++) { x -= Math.max(0, people[c] | 0); if (x < 0) break; }
        out.push({ id: -1 - i, name: '', color: Math.min(5, c), hood: data.hood || 'bear', where: 'Rescued on the board', line: '', pet: null, old: true });
      }
    }
    return out;
  }
  // pass6 C2: 6 gående i starten, opp til 14 med mange reddede (ytelse: bare de i utsnittet tegnes)
  const walkerCount = (total, W) => (total ? clamp(Math.round(6 + Math.log2(1 + total / 300) * 1.7), 4, Math.min(14, Math.round(W / 40))) : 0);

  // pass6 C2: bysbarnas løpende gags (B2: deps.lines.townGag / gagPayoffs) – ett trinn per kapittel, utbetaling når L48 er vunnet
  function townTalk() {
    try {
      const L = deps.lines, G = L?.townGags; if (!G || typeof L.townGag !== 'function') return '';
      const won = Object.keys(data.levels || {}).filter(id => (data.levels[id]?.stars | 0) > 0).map(Number).filter(n => n > 0 && n < 1000);
      const best = won.length ? Math.max(...won) : 0; if (best < 1) return '';
      const lastId = Math.max(48, ...LEVELS.filter(l => !l.tour && !l.daily && (l.id | 0) < 1000).map(l => l.id | 0));
      const pays = typeof L.gagPayoffs === 'function' ? (L.gagPayoffs(best, lastId) || []) : [];
      const chNow = (CHAPTERS.find(c => LEVELS.some(l => l.chapter === c.id && (l.id | 0) === best + 1)) || CHAPTERS.find(c => LEVELS.some(l => l.chapter === c.id && (l.id | 0) === best)) || { id: 1 }).id | 0;
      const rows = Object.keys(G).map(who => { const p = pays.find(x => x.who === who);
        return p ? `<li class="tk-done">${whoFace(who)}<div><b>${esc(who)}</b> <span class="tk-t">${esc(p.payoffTitle || 'Solved!')}</span><p>${esc(p.text)}</p></div></li>`
          : `<li>${whoFace(who)}<div><b>${esc(who)}</b> <span class="tk-t">${esc(G[who].title || '')}</span><p>“${esc(L.townGag(who, chNow))}”</p></div></li>`; }).join('');
      // pass7 C2: ser trykkbar ut – ansiktene i en rad, en smakebit og en pil
      const whos = Object.keys(G), w0 = whos[0], tease = w0 ? (pays.find(x => x.who === w0)?.payoffTitle || G[w0].title || '') : '';
      return rows ? `<details class="card town-talk"><summary><span class="tk-faces" aria-hidden="true">${whos.slice(0, 6).map(w => whoFace(w)).join('')}</span><span class="tk-sum"><span class="sub-h">${pays.length ? 'Town talk · all solved!' : 'Town talk'}</span><small>${pays.length ? 'The punchlines are in' : `What the town is buzzing about · chapter ${chNow}`}${tease ? ` · ${esc(String(w0).split(' ').pop())}: ${esc(tease)}` : ''}</small></span><span class="tk-chev" aria-hidden="true">›</span></summary><ul>${rows}</ul></details>` : '';
    } catch (e) { return ''; }
  }

  // pass9 TOWN: while the home screen rests, the town's pictures are made for the town as it is now, so that it opens at once.
  // The size of the pane is worked out from the stylesheet; a wrong guess only means that the town makes them itself.
  let baked = '';
  async function prebakeTown(scope) {
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    try {
      const inf = { ...townInfo(), decor: decorInfo()?.owned || [], souvenirs: souvenirIds() }; if (inf.souvenirs.length) await T3.loadSouv();
      needPack('folk'); needPack('pets'); for (const hd of new Set(folkList(14).map(f => f.hood))) F.figReady(hd); if (inf.built.length) { for (const hd of ['bear', 'cat', 'dino', 'frog']) F.figReady(hd); needPack('outfit'); needPack('rare'); }      // the sheets the townsfolk need: arriving later, each one would redraw everybody
      await T3.townCut(); if (K.cur !== scope || !T3.townReady()) return;
      T3.townMode(eveNow());
      const h = Math.round(clamp(innerHeight * .4, 230, 340)), cw = Math.round(Math.min(innerWidth, 940) - 2 * Math.max(innerWidth * .04, 14) - 2), L = townLayout(inf, Math.ceil(TH * cw / h));
      const html = townScene(inf, L, { sel: null }) + (myBirthday() ? partyDeco(L) : ''), scale = Math.min(2.4, h / TH * (devicePixelRatio || 1)), key = `${scale}|${html}`;
      if (baked === key || flatFor(key)) return; baked = key;
      box.setAttribute('class', 'town t3 t3-warm'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;overflow:hidden';
      box.innerHTML = `<g class="town-scene">${html}</g>`; document.body.appendChild(box);
      await flatten(box.firstChild, { W: L.W, H: TH, scale, key, alive: () => box.isConnected && K.cur === scope });
      box.remove(); if (K.cur !== scope) { baked = ''; return; }
      // drawing them once here is enough: sprites.js then cuts out the pieces they need (LOAD: the sheets themselves do not stay unpacked)
      for (const f of [() => folkList(14).filter(f => f.name).slice(0, 6).forEach(f => folkFig(f, { face: 'happy', shadow: false })), ...inf.available.map(p => () => projMini(p)), () => whoFace('Mayor Puff')]) {
        await new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 200))); if (K.cur !== scope) return; try { f(); } catch (e) { console.warn(e); } await cutsDone(); }
    } catch (e) { console.error(e); } finally { box.remove(); }
  }

  function town(opts = {}) {
    const info0 = townInfo();
    const total = data.totalRescued | 0, people = data.people || [];
    const doneCh = CHAPTERS.filter(ch => storyOf(ch).length && chapterDone(ch));
    const nSouv = souvenirIds().length, tourOn = tourUnlocked();
    const bdays = Array.isArray(data.birthdays) ? data.birthdays : [];
    const scope = mount('town', `${topbar('Town', 'home', `<span class="pill helpers-pill" title="${info0.modern ? 'Helpers ready to build' : 'Rescued figures'}">${HELPER_ICO()}<b data-t="helpers">${fmt(info0.helpers)}</b>&nbsp;${info0.modern ? (info0.helpers === 1 ? 'helper' : 'helpers') : 'rescued'}</span>`)}
      <div class="town-wrap">
        <div class="town-pan" tabindex="0" aria-label="The town – swipe to look around">
          <svg class="town" viewBox="0 0 640 ${TH}" role="img" aria-label="The town: ${esc(info0.built.map(id => info0.projects.find(p => p.id === id)?.name).filter(Boolean).join(', ') || 'nothing built yet')}">
            <g class="town-scene"></g><g class="town-fx"></g>
          </svg>
        </div>
        <button class="pan-btn pan-l" type="button" aria-label="Look left" hidden>‹</button>
        <button class="pan-btn pan-r" type="button" aria-label="Look right" hidden>›</button>
        <p class="town-banner" aria-live="polite" hidden></p>
        <div class="folk-card" role="dialog" aria-label="Townsfolk" hidden></div>
        ${total && !lsGet(SKEY + '-towntip') ? '<p class="town-tip">Tap someone to say hi!</p>' : total ? '' : '<p class="town-empty">Rescue figures in the levels and they’ll move in here!</p>'}
      </div>
      <ul class="town-tally" aria-label="Rescued so far: ${fmt(total)}"><li class="tt-tot"><b>${fmt(total)}</b><small>rescued</small></li>${COLOR_HEX.map((c, i) => `<li title="${COLOR_PL[i]}"><svg viewBox="25 -6 50 50" aria-hidden="true">${F.fig(i, { face: 'happy', shadow: false }, 5 + i, look())}</svg><b>${(people[i] | 0) >= 10000 ? `${Math.round((people[i] | 0) / 1000)}k` : fmt(people[i] || 0)}</b><span class="sr">${COLOR_PL[i]}</span></li>`).join('')}</ul>
      <div class="card town-folk tf-newest"><div class="newest"></div></div>
      <section class="card town-card" aria-label="Build"></section>
      ${doneCh.length ? (() => { const ch = doneCh[doneCh.length - 1]; return `<section class="card town-stories"><h3 class="sub-h">Town stories</h3>
        <div class="story-item story-latest"><p class="story-head"><span class="ch-num" style="--ch:${chColor(ch)}">${ch.id}</span><b>${esc(ch.name)}</b></p>${storyHtml(ch)}</div>
        ${doneCh.length > 1 ? `<button class="btn small all-stories" data-act="stories">All stories (${doneCh.length}) <span aria-hidden="true">›</span></button>` : ''}</section>
        ${doneCh.length > 1 ? `<div class="sheet stories-sheet" hidden><div class="sheet-card" role="dialog" aria-modal="true" aria-label="All town stories"><h3>Town stories</h3>
          <div class="stories-scroll">${doneCh.slice().reverse().map((c, i) => `<details class="story-item" ${i === 0 ? 'open' : ''}><summary><span class="ch-num" style="--ch:${chColor(c)}">${c.id}</span><b>${esc(c.name)}</b></summary>${storyHtml(c)}</details>`).join('')}</div>
          <button class="btn go" data-act="stories-close">Close</button></div></div>` : ''}`; })() : ''}
      ${townTalk()}
      ${total || RARES().length || tourOn || nSouv || gazetteIssues().length ? `<div class="row-btns">
        ${total ? `<button class="btn row-btn" data-act="photo"><span class="row-ico ri-photo">${PHOTO_SVG}</span><span class="row-txt"><b>Town photo</b><small>Gather all ${fmt(total)} for a group photo</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${gazetteIssues().length ? `<button class="btn row-btn" data-act="gazette"><span class="row-ico ri-gz">${GZ_SVG}</span><span class="row-txt"><b>The Town Gazette</b><small>${esc(gazetteIssues().at(-1).label)}${gazetteNew().length ? ' · new!' : ''}</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${RARES().length ? `<button class="btn row-btn" data-act="album"><span class="row-ico ri-album">${ALBUM_SVG}</span><span class="row-txt"><b>Album</b><small>${albumKnown().length} of ${RARES().length} friends met${combosCount() ? ` · ${combosCount()} ${combosCount() === 1 ? 'combo' : 'combos'}` : ''}</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${canRehearse() ? `<button class="btn row-btn" data-act="rehearse"><span class="row-ico m8-ri-stage">${STAGE_SVG}</span><span class="row-txt"><b>Rehearsal stage</b><small>Try out super combos – no goals, no hurry</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
        ${tourOn || nSouv ? `<button class="btn row-btn" data-act="tourj"><span class="row-ico ri-tour">${FLAG_SVG}</span><span class="row-txt"><b>Tour souvenirs</b><small>${nSouv} of ${SOUVENIRS().length || 12} collected</small></span><span class="row-chev" aria-hidden="true">›</span></button>` : ''}
      </div>` : ''}
      <div class="card town-folk tf-bdays">
        <div class="newest-moved" hidden></div>
        ${bdays.length ? `<p class="bday-note">${PARTY_SVG}<span><b>${fmt(data.birthdaysTotal || bdays.length)}</b> ${(data.birthdaysTotal || bdays.length) === 1 ? 'birthday' : 'birthdays'} celebrated – most recently <b>${esc(bdays[bdays.length - 1].name)}</b>${bdays[bdays.length - 1].levelName ? ` in ${esc(bdays[bdays.length - 1].levelName)}` : ''}.</span></p>` : ''}
      </div>`, opts);
    wireBack(scope, 'home');
    $(scope, '[data-act=album]')?.addEventListener('click', () => album({ from: 'town' }));
    // pass6 C2: alle historiene i et ark; avisen (nyeste utgave) fra knappen, og av seg selv når en ny utgave er tjent
    { const ss = $(scope, '.stories-sheet');
      if (ss) { const sc = sheetCtl(scope, ss, { initial: '[data-act=stories-close]' });
        $(scope, '[data-act=stories]')?.addEventListener('click', () => sc.open());
        $(scope, '[data-act=stories-close]').addEventListener('click', () => sc.close());
        ss.addEventListener('click', e => { if (e.target === ss) sc.close(); }); } }
    $(scope, '[data-act=gazette]')?.addEventListener('click', () => { const is = gazetteIssues(); if (is.length) showGazette(is[is.length - 1].key, { scope }); });
    { const fresh = gazetteNew(); if (fresh.length && !opts.noGazette && !myBirthday()) later(scope, () => { if (K.cur === scope && !openSheets.length) { for (const i of fresh.slice(0, -1)) gzMark(i.key); showGazette(fresh[fresh.length - 1].key, { scope }); } }, 1400); }
    $(scope, '[data-act=tourj]')?.addEventListener('click', () => tourJourney({ from: 'town', focus: 'souvenirs' }));
    $(scope, '[data-act=rehearse]')?.addEventListener('click', rehearse);
    $(scope, '[data-act=photo]')?.addEventListener('click', () => townPhoto(scope));
    const pan = $(scope, '.town-pan'), svg = $(scope, '.town'), sceneEl = $(scope, '.town-scene'), cardEl = $(scope, '.town-card');
    const T = scope.data.town = { L: null, info: null, sel: null, folk: [], party: myBirthday() };
    const fullInfo = () => { const inf = townInfo(); const d = decorInfo(); return { ...inf, decor: d ? d.owned : [], souvenirs: souvenirIds() }; };
    // a soft sky with a short message covers the pane while the first scene is made or fetched
    const veil = on => {
      const wrap = $(scope, '.town-wrap'); let v = wrap.querySelector('.t3-veil:not(.gone)');
      if (on && !v) { v = document.createElement('div'); v.className = 't3-veil'; v.setAttribute('role', 'status'); v.innerHTML = '<i class="t3-v-sun"></i><i class="t3-v-h1"></i><i class="t3-v-h2"></i><p><b>Waking up the town</b><span aria-hidden="true"><i></i><i></i><i></i></span></p>'; wrap.appendChild(v); }
      else if (!on && v) requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.add('gone'); setTimeout(() => v.remove(), 420); }));
    };
    // tegn scenen: bredden fra panoramaets høyde (minst én skjermbredde)
    const paintScene = (o = {}) => {
      const inf = fullInfo(); T3.townMode(eveNow());
      const h = pan.clientHeight || 300, cw = pan.clientWidth || 360;
      const L = townLayout(inf, Math.ceil(TH * cw / h));
      T.L = L; T.info = inf; T.signs = L.items.filter(i => i.state === 'ghost').map(i => ({ ...plotSign(i, 'box'), band: i.row === 'F' ? 'f' : 'b' }));
      svg.classList.toggle('m8-eve', eveNow());      // lights follow the clock on the wall
      svg.classList.toggle('t3', T3.townReady()); svg.classList.toggle('t3-night', T3.isDark());
      svg.setAttribute('viewBox', `0 0 ${L.W} ${TH}`);
      svg.style.width = `${Math.round(L.W / TH * h)}px`;
      const scale = Math.min(2.4, h / TH * (devicePixelRatio || 1)), paint = () => townScene(inf, L, { just: o.just, sel: T.sel }) + (T.party ? partyDeco(L) : '');
      const put = html => { sceneEl.innerHTML = html; T.cullEls = [...sceneEl.querySelectorAll('.cull')].map(el => ({ el, x0: +el.dataset.x0, x1: +el.dataset.x1, off: false })); T.cull?.(); };
      const fl = T.flat = {}; clearTimeout(T.flatT); let html = paint(), key = o.just ? null : `${scale}|${html}`; const ready = key && flatFor(key);
      // What stands still is made into a few pictures out of sight; until they are there, the last scene stays (or the soft sky, the first time).
      // So the hundred single parts are never drawn on the screen, and the big sheet is never unpacked in the page (MEM).
      if (ready || !T3.townReady()) { put(ready || html); veil(false); }
      else (async () => {
        const here = () => T.flat === fl && svg.isConnected; if (!sceneEl.querySelector('.t3-sky')) veil(true);
        if (o.just) { await Promise.race([cutsDone(), new Promise(r => setTimeout(r, 1500))]); if (!here()) return; html = paint(); }      // the new building's own pieces, sharp
        await new Promise(r => setTimeout(r, 40)); if (!here()) return;      // painted again at once (several things arriving together): only the last one is made
        const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); box.append(g);
        box.setAttribute('class', svg.getAttribute('class') + ' t3-warm'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;overflow:hidden';
        g.innerHTML = html; document.body.appendChild(box);
        try { await Promise.race([flatten(g, { W: L.W, H: TH, scale, key, fast: true, alive: here }), new Promise(r => setTimeout(r, 9000))]); } finally { box.remove(); }
        if (!here()) return; put(g.innerHTML); veil(false);
        if (o.just) T.flatT = setTimeout(() => { if (here()) paintScene(); }, 1500);
      })();
      const over = L.W / TH * h > cw + 4;
      for (const b of $$(scope, '.pan-btn')) b.hidden = !over;
      return L;
    };
    const itemOf = id => T.L?.items.find(o => o.p.id === id);
    const scrollToX = (x, smoothScroll = true) => {
      const h = pan.clientHeight || 300, px = x / TH * h - pan.clientWidth / 2;
      try { pan.scrollTo({ left: Math.max(0, px), behavior: smoothScroll && !reduced() ? 'smooth' : 'auto' }); } catch (e) { pan.scrollLeft = Math.max(0, px); }
    };
    // pass6 C2 (perf): animasjoner i det som ikke synes i panoramaet står på pause
    T.cull = () => {
      const h = pan.clientHeight || 300, v0 = pan.scrollLeft / h * TH, v1 = v0 + (pan.clientWidth || 360) / h * TH;
      for (const c of T.cullEls || []) { const off = c.x1 < v0 || c.x0 > v1; if (off !== c.off) { c.off = off; c.el.classList.toggle('off', off); } }
    };
    { let q = 0; const onS = () => { if (!q) q = requestAnimationFrame(() => { q = 0; T.cull(); }); };
      pan.addEventListener('scroll', onS, { passive: true }); scope.cleanups.push(() => cancelAnimationFrame(q)); }
    scope.cleanups.push(() => { T.flat = null; clearTimeout(T.flatT); clearTimeout(T.warmT); });
    paintScene();
    // pass9 TOWN: the rendered town comes in one or two pictures. Not here yet: a soft sky with a short message covers the pane
    // (at most 4 s, then the drawn town shows and is swapped when the pictures arrive). A new theme fetches its own pictures.
    const fetchTown = () => {
      T3.townMode(eveNow()); const key = T3.townPacks().join(); if (T.key === key) return; T.key = key;
      const fresh = () => { if (K.cur !== scope && !svg.isConnected) return; paintScene(); if (T.paintCards) T.paintCards(townInfo()); };
      if (T3.townReady()) { T3.loadTown().then(ok => { if (ok && T3.townPacks().length > 1 && T.key === key && svg.isConnected && !T.eveIn) { T.eveIn = true; fresh(); } }); return; }
      veil(true); const tm = setTimeout(() => { if (T.key === key && !T3.townReady()) veil(false); }, 4000);      // 4 s: then the drawn town, until the pictures arrive
      // the moving parts' own pictures first (3 s at most): arriving later they would have the whole scene made twice
      let cut = false; T3.loadTown().then(() => T3.townReady() && Promise.race([T3.townCut().then(() => { cut = true; }), new Promise(r => setTimeout(r, 3000))])).then(() => { clearTimeout(tm); if (T.key !== key || !svg.isConnected) return; T.eveIn = true; if (T3.townReady()) { const was = cut; fresh(); T3.townCut().then(() => { if (!was && T.key === key && K.cur === scope && svg.isConnected) paintScene(); }); } else veil(false); });
    };
    fetchTown();
    if (souvenirIds().length && !T3.hasSouv()) T3.loadSouv().then(ok => { if (ok && K.cur === scope && svg.isConnected) paintScene(); });
    { const mq = matchMedia('(prefers-color-scheme:dark)'), on = () => { if (K.cur === scope) { fetchTown(); paintScene(); paintCards(townInfo()); } }; mq.addEventListener?.('change', on); scope.cleanups.push(() => mq.removeEventListener?.('change', on)); }
    // start: midt på det nyeste bygget (ellers midt i byen)
    { const lastId = info0.built[info0.built.length - 1], it = lastId && itemOf(lastId); scrollToX(it ? it.x : (T.L.W / 2), false); }
    for (const b of $$(scope, '.pan-btn')) b.addEventListener('click', () => { try { pan.scrollBy({ left: (b.classList.contains('pan-l') ? -1 : 1) * pan.clientWidth * .7, behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} });
    { let rt = 0; const onR = () => { clearTimeout(rt); rt = setTimeout(() => { if (K.cur === scope) paintScene(); }, 180); };
      window.addEventListener('resize', onR); scope.cleanups.push(() => { window.removeEventListener('resize', onR); clearTimeout(rt); }); }

    // ── byggekortene / pynt og festival ──
    const paintCards = inf => {
      const helpers = inf.helpers;
      if (!inf.modern) {
        const n = inf.next, prevAt = (() => { const st = S.TOWN_STEPS || []; const i = st.findIndex(s => s.id === n?.id); return i > 0 ? st[i - 1].at : 0; })();
        cardEl.innerHTML = n ? `<p class="town-next">Next: <b>${esc(n.name)}</b> at ${fmt(n.cost)} rescued <span>(${fmt(n.cost - total)} to go)</span></p>
          <div class="progress"><i style="transform:scaleX(${f1(clamp((total - prevAt) / Math.max(1, n.cost - prevAt), 0, 1) * 100) / 100})"></i></div>`
          : '<p class="town-next"><b>The whole town is built!</b> Thanks for rescuing so many.</p>';
        return;
      }
      const builtP = inf.built.map(id => inf.projects.find(p => p.id === id)).filter(Boolean);
      const complete = builtP.length >= inf.projects.length;
      const lockedCh = (inf.locked || []).map(p => p.chapter).filter(c => c > 0);
      const nxCh = lockedCh.length ? Math.min(...lockedCh) : null;
      const chName = id => CHAPTERS.find(c => c.id === id)?.name;
      const laterTxt = !inf.available.length && !complete
        ? `<p class="town-later">${ICON.lock}<span>${nxCh != null ? `Finish <b>Chapter ${esc(nxCh)}${chName(nxCh) ? ` · ${esc(chName(nxCh))}` : ''}</b> to plan the next building.` : 'Keep playing to plan the next building.'}</span></p>`
        : inf.available.length && builtP.length + inf.available.length < inf.projects.length && nxCh != null
          ? `<p class="town-later small">More plans after Chapter ${esc(nxCh)}.</p>` : '';
      const dec = decorInfo();
      // pass8 C2: one primary button only – the cheapest thing on offer that can be paid now
      let main = null; { const c = inf.available.filter(p => helpers >= Math.max(0, p.cost | 0)).sort((a, b) => (a.cost | 0) - (b.cost | 0))[0]; if (c) main = c.id; else if (complete && dec?.open && helpers >= (dec.festivalCost || 500)) main = '#festival'; }
      const mainOr = id => (main == null ? (main = id) : main) === id;
      const card = (p, ok, cost, attr, label, desc) => `<li class="proj-card ${ok ? `ready ${mainOr(p.id) ? '' : 'm8-alt'}` : ''} ${T.sel === p.id ? 'sel' : ''}" data-card="${esc(p.id)}">
            <span class="proj-pic">${projMini(p)}</span>
            <div class="proj-txt"><b>${esc(p.name)}</b>${desc ? `<small>${esc(desc)}</small>` : ''}
              ${ok ? '' : `<span class="mini-bar" aria-hidden="true"><i style="transform:scaleX(${f1(clamp(helpers / Math.max(1, cost), 0, 1) * 100) / 100})"></i></span>`}</div>
            <button class="btn ${ok && mainOr(p.id) ? 'go' : ''} small proj-btn" ${attr}="${esc(p.id)}" ${ok ? '' : 'aria-disabled="true"'} aria-label="${ok ? `${label} ${esc(p.name)} for ${cost} helpers` : `${esc(p.name)} needs ${cost - helpers} more helpers`}">
              ${ok ? `<span>${label}</span>` : ''}<span class="cost">${HELPER_ICO()}${fmt(cost)}</span></button>
            ${ok ? '' : `<small class="proj-miss">${fmt(cost - helpers)} more ${cost - helpers === 1 ? 'helper' : 'helpers'}</small>`}</li>`;
      let html = `<h3 class="sub-h">${complete ? 'The town is complete!' : 'Build next'}</h3>`;
      if (inf.available.length) {
        html += `<p class="town-help">Every figure you rescue becomes a helper. Choose what the town builds next – tap a plan to see where it goes!</p>
        <ul class="proj-cards">${inf.available.map(p => { const cost = Math.max(0, p.cost | 0); return card(p, helpers >= cost, cost, 'data-build', 'Build', p.desc); }).join('')}</ul>`;
      }
      html += laterTxt;
      if (dec && !dec.open && !complete) {      // pass8 C2: the first decorations can be had while the town is still growing
        const early = dec.available.filter(d => d.open);
        if (early.length) html += `<h3 class="sub-h">Little touches</h3><ul class="proj-cards decor-cards">${early.map(d => card({ ...d, __kind: d.id, id: d.id }, !!d.canBuy, d.cost | 0, 'data-decor', 'Buy', d.desc)).join('')}</ul>`;
      }
      if (dec && dec.open) {
        const fc = dec.festivalCost || S.FESTIVAL_COST || 500, fok = helpers >= fc;
        html += `<div class="fest-box ${fok ? 'ready' : ''}">
          <div class="fest-txt"><b>Throw a festival!</b><small>Music, lights and dancing in the streets. The town says thank you with a booster.${dec.festivals ? ` Festivals so far: <b>${dec.festivals}</b>.` : ''}</small></div>
          <button class="btn ${fok && main === '#festival' ? 'go' : ''} proj-btn fest-btn" data-act="festival" ${fok ? '' : 'aria-disabled="true"'}>${fok ? '<span>Celebrate</span>' : ''}<span class="cost">${HELPER_ICO()}${fmt(fc)}</span></button>
          ${fok ? '' : `<small class="proj-miss">${fmt(fc - helpers)} more helpers</small>`}</div>`;
        if (dec.available.length) html += `<h3 class="sub-h">Decorate the town <small>${dec.owned.length}/${DECOR_LIST().length}</small></h3>
          <ul class="proj-cards decor-cards">${dec.available.map(d => card({ ...d, __kind: d.id, id: d.id }, !!d.canBuy, d.cost | 0, 'data-decor', 'Buy', d.desc)).join('')}</ul>`;
        else html += '<p class="town-help">Every decoration is up – the prettiest town in the land!</p>';
        if (dec.owned.length) html += `<details class="built-wrap decor-wrap"><summary>Decorations: ${dec.owned.length} of ${DECOR_LIST().length || dec.owned.length}</summary><ul class="built-list decor-list" aria-label="Decorations">${dec.owned.map(id => `<li>${ICON.check}<span>${esc(DECOR_LIST().find(d => d.id === id)?.name || id)}</span></li>`).join('')}</ul></details>`;
      } else if (complete) html += '<p class="town-help">Every project is built – the festival can begin! Thank you for all your help.</p>';
      // pass6 C2: oppgraderinger (tre nivåer per ferdig bygg) – de tre billigste neste nivåene som kort, resten bak «Flere»
      const ups = fnS('upgradeState') ? (() => { try { return S.upgradeState(data) || []; } catch (e) { console.error(e); return []; } })() : [];
      const upNext = ups.filter(u => u.next).sort((a, b) => (a.next.cost | 0) - (b.next.cost | 0));
      if (upNext.length) {
        const upCard = u => { const pr = inf.projects.find(p => p.id === u.id) || { id: u.id, name: u.name };
          const dots = `<span class="tier-dots" aria-label="Level ${u.tier} of 3">${[1, 2, 3].map(i => `<i class="${i <= u.tier ? 'on' : ''}"></i>`).join('')}</span>`;
          return card({ ...pr, __tier: u.tier + 1, name: `${u.name} · ${u.next.name}` }, helpers >= (u.next.cost | 0), u.next.cost | 0, 'data-upgrade', 'Upgrade', u.next.desc).replace('<div class="proj-txt">', `<div class="proj-txt">${dots}`); };
        const done = ups.filter(u => !u.next).length;
        html += `<h3 class="sub-h">Upgrade the town <small>${ups.reduce((a, u) => a + u.tier, 0)}/${ups.length * 3}</small></h3>
          <ul class="proj-cards up-cards">${upNext.slice(0, 1).map(upCard).join('')}</ul>
          ${upNext.length > 1 ? `<details class="more-ups"><summary>More upgrades (${upNext.length - 1})</summary><ul class="proj-cards up-cards">${upNext.slice(1).map(upCard).join('')}</ul></details>` : ''}
          ${done ? `<p class="town-later small">${done} ${done === 1 ? 'building is' : 'buildings are'} fully upgraded.</p>` : ''}`;
      } else if (ups.length) html += '<p class="town-help">Every building is fully upgraded. Show-offs!</p>';
      if (builtP.length) html += `<details class="built-wrap" ${complete ? '' : 'open'}><summary>Built: ${builtP.length} of ${inf.projects.length}</summary><ul class="built-list" aria-label="Built">${builtP.map(p => `<li>${ICON.check}<span>${esc(p.name)}</span></li>`).join('')}</ul></details>`;
      cardEl.innerHTML = html;
      // pass8 C2 (perf): the small pictures only move while they are on screen
      if (typeof IntersectionObserver === 'function') {
        if (!T.miniIO) { T.miniIO = new IntersectionObserver(es => { for (const e of es) e.target.classList.toggle('m8-off', !e.isIntersecting); }, { rootMargin: '40px' }); scope.cleanups.push(() => T.miniIO.disconnect()); }
        T.miniIO.disconnect(); for (const m of cardEl.querySelectorAll('svg.tmini')) { m.classList.add('m8-off'); T.miniIO.observe(m); }
      }
      for (const b of cardEl.querySelectorAll('[data-build]')) b.addEventListener('click', e => { e.stopPropagation(); doBuild(b.dataset.build, b); });
      for (const b of cardEl.querySelectorAll('[data-decor]')) b.addEventListener('click', e => { e.stopPropagation(); doDecor(b.dataset.decor, b); });
      // pass6 C2: hvert lite bilde får sitt eget utsnitt – tegningens faktiske omriss + 10 % luft (ingen avkuttede tårn)
      requestAnimationFrame(() => { for (const m of cardEl.querySelectorAll('svg.tmini:not(.m3d)')) { try { const bb = m.getBBox(); if (bb.width > 4 && bb.height > 4) { const px = bb.width * .1, py = bb.height * .1; m.setAttribute('viewBox', `${f1(bb.x - px)} ${f1(bb.y - py)} ${f1(bb.width + px * 2)} ${f1(bb.height + py * 2)}`); } } catch (e) {} } });
      for (const b of cardEl.querySelectorAll('[data-upgrade]')) b.addEventListener('click', e => { e.stopPropagation(); doUpgrade(b.dataset.upgrade, b); });
      cardEl.querySelector('[data-act=festival]')?.addEventListener('click', e => doFestival(e.currentTarget));
      // trykk på et plankort: vis tomta i byen
      for (const li of cardEl.querySelectorAll('.proj-card[data-card]')) li.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        const it = itemOf(li.dataset.card); if (!it) return;
        T.sel = li.dataset.card; paintScene();
        for (const x of cardEl.querySelectorAll('.proj-card')) x.classList.toggle('sel', x === li);
        scrollToX(it.x);
        try { $(scope, '.town-wrap').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (er) {}
      });
    };
    // et bevisst trykk per kjøp: rett etter et kjøp tegnes kortene på nytt under fingeren, så trykk de første 700 ms teller ikke
    let buyLock = 0, festUntil = 0;
    const locked = () => performance.now() < buyLock;
    const refuse = (btn, txt) => { toast(txt, 2800); const c = btn.closest('.proj-card,.fest-box'); c?.classList.remove('nope'); void btn.offsetWidth; c?.classList.add('nope'); snd('thud'); };
    const after = (o = {}) => {
      persist(); buyLock = performance.now() + 700;
      const inf2 = townInfo();
      $(scope, '[data-t=helpers]').textContent = fmt(inf2.helpers);
      T.sel = null; paintScene(o); paintCards(inf2);
      return inf2;
    };
    const doBuild = (id, btn) => {
      if (locked()) return;
      const inf = townInfo(), p = inf.available.find(x => x.id === id);
      if (!p) return;
      if (inf.helpers < (p.cost | 0)) return refuse(btn, `${p.name} needs ${fmt((p.cost | 0) - inf.helpers)} more helpers – rescue more figures in the levels!`);
      let ok = false;
      try { ok = !!S.build(data, id); } catch (e) { console.error(e); }
      if (!ok) { toast('That can’t be built right now.'); return; }
      after({ just: id });
      celebrate(itemOf(id), `${p.name} built!`, 'The helpers cheer.');
    };
    const doDecor = (id, btn) => {
      if (locked()) return;
      const dec = decorInfo(), d = dec?.available.find(x => x.id === id);
      if (!d) return;
      if (!d.canBuy) return refuse(btn, `${d.name} needs ${fmt((d.cost | 0) - dec.helpers)} more helpers.`);
      let ok = false;
      try { ok = !!S.buyDecoration(data, id); } catch (e) { console.error(e); }
      if (!ok) { toast('That can’t be bought right now.'); return; }
      after({ just: 'decor-' + id });
      const it = itemOf('decor-' + id);
      celebrate(it || { x: (pan.scrollLeft + pan.clientWidth / 2) / (pan.clientHeight || 300) * TH, y: GROUND }, `${d.name}!`, d.desc || 'The town looks lovelier than ever.');
    };
    // pass6 C2: «Celebrate» åpner et lite valg – spilleren velger takkegaven selv (store.throwFestival(data, kind))
    const doUpgrade = (id, btn) => {
      if (locked() || !fnS('buyUpgrade')) return;
      const u = (fnS('upgradeState') ? S.upgradeState(data) : []).find(x => x.id === id);
      if (!u || !u.next) return;
      if (!u.next.canBuy) return refuse(btn, `${u.next.name} needs ${fmt((u.next.cost | 0) - townInfo().helpers)} more helpers.`);
      let r = null;
      try { r = S.buyUpgrade(data, id); } catch (e) { console.error(e); }
      if (!r) { toast('That can’t be upgraded right now.'); return; }
      after({ just: id });
      celebrate(itemOf(id), `${r.name}!`, u.next.desc || 'The town looks even better.');
    };
    const doFestival = (btn, kind) => {
      if (locked() || performance.now() < festUntil) return;
      const dec = decorInfo(), fc = dec?.festivalCost || S.FESTIVAL_COST || 500;
      if (!dec || !fnS('throwFestival')) return;
      if (dec.helpers < fc) return refuse(btn, `A festival needs ${fmt(fc - dec.helpers)} more helpers.`);
      if (!kind) {
        const box = btn.closest('.fest-box'); if (!box) return doFestival(btn, BKINDS[0]);
        box.classList.add('picking');
        const pick = document.createElement('div'); pick.className = 'fest-pick'; pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Choose the thank-you gift');
        pick.innerHTML = `<b>Pick the thank-you gift:</b><div class="fest-gifts">${BKINDS.map(k => `<button class="btn small gift-btn" type="button" data-gift="${k}">${ICON[k] || ''}<span>${esc(BOOST[k]?.name || k)}</span><small>have ${bcount(k)}</small></button>`).join('')}</div>
          <button class="btn small ghost fest-cancel" type="button">Not now</button>`;
        box.querySelector('.fest-pick')?.remove(); box.appendChild(pick);
        // pass7 C2: Android tilbake lukker gavevalget først (ikke hele byen)
        let offPick = null;
        const closePick = (viaBack) => { if (offPick && !viaBack) { try { offPick(); } catch (e) {} } offPick = null; pick.remove(); box.classList.remove('picking'); };
        if (typeof pushBackStep === 'function') { try { offPick = pushBackStep(scope, () => { offPick = null; closePick(true); }); } catch (e) { offPick = null; } }
        scope.cleanups.push(() => { if (offPick) { try { offPick(); } catch (e) {} offPick = null; } });
        for (const g of pick.querySelectorAll('[data-gift]')) g.addEventListener('click', e => { e.stopPropagation(); if (offPick) { try { offPick(); } catch (er) {} offPick = null; } doFestival(g, g.dataset.gift); });
        pick.querySelector('.fest-cancel').addEventListener('click', e => { e.stopPropagation(); closePick(); });
        try { pick.querySelector('[data-gift]').focus({ preventScroll: true, focusVisible: false }); } catch (e) {}
        return;
      }
      let r = null;
      try { r = S.throwFestival(data, kind); } catch (e) { console.error(e); }
      if (!r) { toast('No festival right now.'); return; }
      festUntil = performance.now() + 8200;
      after();
      festival(r);
    };
    // fest i byen (4–5 s): kortet lukkes, alle kommer fram og danser to og to, fyrverkeri hvis tårnet står,
    // en liten fanfare, og gaven flyr opp til en brikke i toppen. Ingen konfetti.
    const festival = r => {
      try { T.closeCard?.(); } catch (e) {}
      const fx = $(scope, '.town-fx'), h = pan.clientHeight || 300, cx = (pan.scrollLeft + pan.clientWidth / 2) / h * TH, vw = pan.clientWidth / h * TH;
      snd('chest'); later(scope, () => snd('win'), 400); later(scope, () => snd('cheer', 3), 900); later(scope, () => snd('cheer', 2), 3000); vibrate([20, 60, 20, 60, 40]);
      svg.classList.add('fest');
      try { window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}   // pass7 C2: festen skal synes (og brikken i toppen)
      scope.data.cheerUntil = performance.now() / 1000 + 7.8;
      try { T.dance?.(7); } catch (e) { console.error(e); }
      try { if (A.music?.set) { A.music.set('circus'); later(scope, () => { try { A.music.set('town'); } catch (e) {} }, 9000); } } catch (e) {}
      const fw = (T.info?.decor || []).includes('fireworks');
      if (!reduced()) {
        const rays = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU_, b = a + TAU_ / 40, R = 260; return `M0 0L${f1(Math.cos(a) * R)} ${f1(Math.sin(a) * R)}L${f1(Math.cos(b) * R)} ${f1(Math.sin(b) * R)}z`; }).join('');
        let c = `<g transform="translate(${f1(cx)} ${GROUND - 60})"><g class="b-rays fest-rays"><path d="${rays}"/></g></g>`;
        for (let i = 0; i < 22; i++) {
          const x = f1(cx - vw / 2 + 20 + (hash(i, 13) % 1000) / 1000 * (vw - 40)), y = f1(30 + (hash(i, 17) % 1000) / 1000 * (GROUND - 20)), sc = (.6 + (hash(i, 7) % 6) * .12).toFixed(2);
          c += `<g transform="translate(${x} ${y}) scale(${sc})"><path class="b-spark fest-spark" style="--i:${i}" d="M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10z" fill="${COLOR_HEX[i % 6]}"/></g>`;
        }
        for (let i = 0; i < 3; i++) c += `<path class="fest-arc" style="--i:${i}" d="M${f1(cx - vw / 2)},${GROUND - 120 + i * 34} Q${f1(cx)},${GROUND - 70 + i * 34} ${f1(cx + vw / 2)},${GROUND - 120 + i * 34}" fill="none"/>`;
        // fyrverkeri (bare når fyrverkeritårnet er bygd): lysende stjerner som sprekker over byen
        if (fw) for (let k = 0; k < 6; k++) {
          const x = f1(cx - vw * .38 + (k * .153 + (hash(k, 21) % 100) / 1000) * vw), y = f1(46 + hash(k, 23) % 70), col = COLOR_HEX[(k * 2 + 1) % 6];
          c += `<g transform="translate(${x} ${y})"><g class="fest-fw" style="--i:${k}">${Array.from({ length: 10 }, (_, j) => { const a = j / 10 * TAU_; return `<path d="M${f1(Math.cos(a) * 6)},${f1(Math.sin(a) * 6)}L${f1(Math.cos(a) * 26)},${f1(Math.sin(a) * 26)}" stroke="${col}"/>`; }).join('')}<circle r="4" fill="#fff6dd"/></g></g>`;
        }
        const tok = (scope.data.fxTok = (scope.data.fxTok | 0) + 1);
        fx.innerHTML = c;
        later(scope, () => { if (scope.data.fxTok === tok) fx.innerHTML = ''; }, 7800);
      }
      later(scope, () => svg.classList.remove('fest'), 7800);
      const bk = BOOST[r.booster]?.name || r.booster;
      banner(`Festival${r.count > 1 ? ` #${r.count}` : ''}!`, `Everyone dances. Thank-you gift: ${/^\+/.test(bk) ? bk : `1 × ${bk}`}`, 6000, `<i class="ban-gift">${ICON[r.booster] || ''}</i>`);
      announce(`Festival! The town gives you one ${bk}.`);
      // gaven flyr fra midten av byen opp til en brikke i toppen
      later(scope, () => {
        const bar = $(scope, '.topbar'); if (!bar) return;
        let chip = bar.querySelector('.gift-chip');
        if (!chip) { chip = document.createElement('span'); chip.className = 'pill gift-chip'; bar.insertBefore(chip, bar.querySelector('.helpers-pill')); }
        chip.innerHTML = `${ICON[r.booster] || ''}<b>${Math.max(0, bcount(r.booster) - 1)}</b><span class="sr">${esc(bk)}</span>`;
        const land = () => { const b = chip.querySelector('b'); if (b) b.textContent = String(bcount(r.booster)); };
        // pass7 C2: gaven løfter seg ut av banneret (der den ble vist) og flyr inn i brikken
        const bg = $(scope, '.town-banner:not([hidden]) .ban-gift'), gr = bg?.getBoundingClientRect();
        const pr = pan.getBoundingClientRect(), from = gr && gr.width ? gr : { left: pr.left + pr.width / 2 - 22, top: pr.top + pr.height * .45 - 22, width: 44, height: 44 };
        const to = chip.getBoundingClientRect();
        if (bg) bg.classList.add('sent');
        const fly = document.createElement('span'); fly.className = 'gift-fly'; fly.innerHTML = ICON[r.booster] || '';
        const fx0 = from.left + from.width / 2, fy0 = from.top + from.height / 2;
        fly.style.left = `${fx0 - 22}px`; fly.style.top = `${fy0 - 22}px`;
        document.body.appendChild(fly);
        const dx = to.left + to.width / 2 - fx0, dy = to.top + to.height / 2 - fy0;
        const done = () => { fly.remove(); land(); chip.classList.remove('pop'); void chip.offsetWidth; chip.classList.add('pop'); snd('pop'); };
        if (reduced() || !fly.animate) { done(); return; }
        const an = fly.animate([{ transform: 'translate(0,0) scale(.8)', opacity: .6 }, { transform: 'translate(0,-26px) scale(1.35)', opacity: 1, offset: .3 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: .9 }], { duration: 1200, easing: 'cubic-bezier(.4,0,.3,1)' });
        an.onfinish = done; scope.cleanups.push(() => fly.remove());
      }, 2800);
    };
    const banner = (title, sub, ms = 3200, ico = '') => {
      const ban = $(scope, '.town-banner');
      ban.innerHTML = `${ico}<b>${esc(title)}</b><span>${esc(sub)}</span>`; ban.hidden = false;
      ban.classList.remove('on'); void ban.offsetWidth; ban.classList.add('on');
      clearTimeout(scope.data.banT); clearTimeout(scope.data.banT2);
      scope.data.banT = later(scope, () => { ban.classList.remove('on'); scope.data.banT2 = later(scope, () => { ban.hidden = true; }, 400); }, ms);
    };
    const celebrate = (it, title, sub) => {
      snd('chest'); later(scope, () => snd('win'), 450); vibrate([20, 50, 30]);
      const fx = $(scope, '.town-fx');
      const cx = it ? it.x : T.L.W / 2, cy = it ? it.y - 70 : 160;
      if (it) scrollToX(cx);
      if (!reduced()) {
        // lysstråler bak bygget og noen glitrende stjerner (ingen konfetti)
        const rays = Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * TAU_, b = a + TAU_ / 30, R = 150;
          return `M0 0L${f1(Math.cos(a) * R)} ${f1(Math.sin(a) * R)}L${f1(Math.cos(b) * R)} ${f1(Math.sin(b) * R)}z`;
        }).join('');
        let c = `<g transform="translate(${cx} ${cy})"><g class="b-rays"><path d="${rays}"/></g></g>`;
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU_ + (hash(i, 3) % 60) / 100, d = 50 + hash(i, 5) % 60;
          const x = f1(cx + Math.cos(a) * d), y = f1(cy + Math.sin(a) * d * .7 - 10), sc = (.7 + (hash(i, 7) % 5) * .12).toFixed(2);
          c += `<g transform="translate(${x} ${y}) scale(${sc})"><path class="b-spark" style="--i:${i}" d="M0 -10Q1.6 -1.6 10 0Q1.6 1.6 0 10Q-1.6 1.6 -10 0Q-1.6 -1.6 0 -10z"/></g>`;
        }
        const tok = (scope.data.fxTok = (scope.data.fxTok | 0) + 1);
        fx.innerHTML = c;
        later(scope, () => { if (scope.data.fxTok === tok) fx.innerHTML = ''; }, 2400);
      }
      scope.data.cheerUntil = Math.max(scope.data.cheerUntil || 0, performance.now() / 1000 + 2.6);
      banner(title, sub);
      try { $(scope, '.town-wrap').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}
    };
    T.paintCards = paintCards; paintCards(info0);
    townWalkers(scope, pan, svg);
    if (T.party) townParty(scope, pan);
    { // pass7 C2 (perf): etter 6 s uten berøring står pynten (flagg, lys, røyk, vann) stille – de gående lever videre
      let rt = 0; const rest = () => { if (performance.now() / 1000 < (scope.data.cheerUntil || 0)) { rt = setTimeout(rest, 2000); return; } scope.el.classList.add('town-rest'); };
      const wake = () => { scope.el.classList.remove('town-rest'); clearTimeout(rt); rt = setTimeout(rest, 6000); };
      wake();
      for (const ev of ['pointerdown', 'keydown', 'scroll']) window.addEventListener(ev, wake, { passive: true, capture: true });
      scope.cleanups.push(() => { clearTimeout(rt); for (const ev of ['pointerdown', 'keydown', 'scroll']) window.removeEventListener(ev, wake, { capture: true }); });
    }
    return scope;
  }

  // ═══════════════════════════════════════════ THE TOWN GAZETTE (pass6 C2) ═══════════════════════════════════════════
  // En avisforside med tre overskrifter laget av spillerens egne rekorder (store.gazette) og sitater fra byens folk.
  // Kommer etter hvert kapittel (første besøk i byen etter historien) og hvert 10. Tour-stopp; kan leses igjen fra byen.
  const GZ_KEY = () => (S.KEY || 'skyv-v2') + '-gazette';
  const gzSeen = () => { try { const a = JSON.parse(localStorage.getItem(GZ_KEY()) || '[]'); return Array.isArray(a) ? a.map(String).concat(K.gzMem) : K.gzMem; } catch (e) { return K.gzMem; } };
  const gzMark = k => { if (!K.canSave && !K.gzMem.includes(String(k))) K.gzMem.push(String(k)); try { const a = gzSeen(); if (!a.includes(String(k))) { a.push(String(k)); localStorage.setItem(GZ_KEY(), JSON.stringify(a.slice(-80))); } } catch (e) {} };
  // utgavene spilleren har tjent: kapitler med historie som er ferdige, og hvert 10. Tour-stopp
  function gazetteIssues() {
    if (!fnS('gazette')) return [];
    const out = CHAPTERS.filter(ch => storyOf(ch).length && chapterDone(ch)).map(ch => ({ key: ch.id, label: `Chapter ${ch.id} edition` }));
    for (let n = 10; n <= tourBest(); n += 10) out.push({ key: `tour-${n}`, label: `Tour special · stop ${n}` });
    return out;
  }
  const gazetteNew = () => { const seen = gzSeen(); return gazetteIssues().filter(i => !seen.includes(String(i.key))); };
  function showGazette(key, o = {}) {
    const sc = o.scope || K.cur; if (!sc || !fnS('gazette')) return false;
    let g = null;
    try { g = S.gazette(data, key); } catch (e) { console.error(e); return false; }
    if (!g || !Array.isArray(g.headlines) || !g.headlines.length) return false;
    gzMark(key);
    const u = ++K.homeN, d = new Date();
    const art = (who, i) => `<svg class="gz-fig" viewBox="0 -14 100 114" aria-hidden="true">${folkSvg(who, i ? { face: 'happy' } : { face: 'open', RH: [76, 16], thumb: null })}</svg>`;
    const [h0, ...rest] = g.headlines;
    const sheet = document.createElement('div');
    sheet.className = 'sheet gz-sheet'; sheet.hidden = true;
    sheet.innerHTML = `<div class="sheet-card gz" role="dialog" aria-modal="true" aria-labelledby="gz-h${u}">
        <header class="gz-mast"><small>${esc(WEEKDAY[d.getDay()])} · ${esc(g.issue || '')} · one helper</small><h3 id="gz-h${u}">${esc(g.title || 'The Town Gazette')}</h3></header>
        <article class="gz-lead">${art(h0.quote?.who || 'Mayor Puff', 0)}<div><h4>${esc(h0.head)}</h4><p>${esc(h0.sub || '')}</p>
          ${h0.quote ? `<blockquote>${whoFace(h0.quote.who)}<span>“${esc(h0.quote.text)}”<cite>– ${esc(h0.quote.who)}</cite></span></blockquote>` : ''}</div></article>
        <div class="gz-cols">${rest.map((h, i) => `<article><h4>${esc(h.head)}</h4><p>${esc(h.sub || '')}</p>${h.quote ? `<blockquote>${whoFace(h.quote.who)}<span>“${esc(h.quote.text)}”<cite>– ${esc(h.quote.who)}</cite></span></blockquote>` : ''}</article>`).join('')}</div>
        <div class="gz-foot"><button class="btn go gz-close" type="button">Fold the paper</button></div>
      </div>`;
    sc.el.appendChild(sheet);
    const ctl = sheetCtl(sc, sheet, { initial: '.gz-close', onClose: () => { later(sc, () => sheet.remove(), 400); try { o.onClose?.(); } catch (e) {} } });
    const close = () => ctl.close();
    sheet.querySelector('.gz-close').addEventListener('click', close);
    sheet.addEventListener('click', e => { if (!e.target.closest('button,a')) close(); });   // ett trykk hvor som helst lukker
    ctl.open(); snd('whoosh');
    announce(`${g.title}. ${g.headlines.map(h => h.head).join('. ')}`);
    return true;
  }

  // ── byggene (x = venstre kant for de gamle, ellers midten; y = bunnlinja) ──
  function houses(x, y, paint) {
    const H = paint ? [[0, 86, '#ff8fb1', '#7a3fb0'], [62, 108, '#ffd35c', '#2a6fa8'], [128, 80, '#8fd8ff', '#c2561f']] : [[0, 86, '#f4a72c', '#b5562f'], [62, 108, '#48b7f8', '#4a2f52'], [128, 80, '#1fc98e', '#b5562f']];
    return `<g class="houses">${H.map(([dx, h, wall, roof]) => {
      const X = x + dx, w = 54;
      return `<rect x="${X}" y="${y - h}" width="${w}" height="${h}" rx="3" fill="${wall}"/><path d="M${X - 6},${y - h + 2}L${X + w / 2},${y - h - 30}L${X + w + 6},${y - h + 2}Z" fill="${roof}" stroke="${roof}" stroke-width="4" stroke-linejoin="round"/>
        <rect x="${X + 8}" y="${y - h + 14}" width="14" height="14" rx="2" class="win"/><rect x="${X + 32}" y="${y - h + 14}" width="14" height="14" rx="2" class="win"/>
        <rect x="${X + 19}" y="${y - 30}" width="16" height="30" rx="3" fill="#4a2f52"/><circle cx="${X + 31}" cy="${y - 15}" r="1.6" fill="#f4c430"/>`;
    }).join('')}</g>`;
  }
  function festplass(x, y, W = 220) {
    const flags = []; const n = Math.max(6, Math.round(W / 20));
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), fx = x + 6 + k * (W - 12), fy = y - 92 + Math.sin(Math.PI * k) * 18;
      flags.push(`<path class="flag" style="--i:${i}" d="M${f1(fx - 7)},${f1(fy)}L${f1(fx + 7)},${f1(fy)}L${f1(fx)},${f1(fy + 14)}Z" fill="${COLOR_HEX[i % 6]}"/>`);
    }
    const m = x + W / 2;
    return `<g class="festplass">
      <path d="M${x},${y - 6}V${y - 98}M${x + W},${y - 6}V${y - 98}" stroke="#6b4226" stroke-width="5" stroke-linecap="round"/>
      <path d="M${x},${y - 94} Q${m},${y - 54} ${x + W},${y - 94}" fill="none" stroke="#4a2f52" stroke-width="1.6"/>
      ${flags.join('')}
      <rect x="${m - 46}" y="${y - 30}" width="92" height="26" rx="4" fill="#a86c3c"/><rect x="${m - 50}" y="${y - 36}" width="100" height="8" rx="3" fill="#c98b4b"/>
      <path d="M${m - 40},${y - 4}h80" stroke="#6b4226" stroke-width="3"/>
      <circle cx="${m - 26}" cy="${y - 42}" r="6" fill="#ef476f"/><circle cx="${m - 8}" cy="${y - 41}" r="5" fill="#ffc43d"/><path d="M${m + 12},${y - 36}l8,-16l8,16z" fill="#fff6ea" stroke="#c98b4b" stroke-width="1.5"/></g>`;
  }
  function circusTent(x, y) {
    return `<g class="circus">
      <path d="M${x + 6},${y - 70} L${x + 92},${y - 140} L${x + 178},${y - 70} V${y - 4} H${x + 6}Z" fill="url(#tstripe)" stroke="#a42c4e" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x},${y - 70} L${x + 92},${y - 142} L${x + 184},${y - 70} Q${x + 162},${y - 58} ${x + 138},${y - 70} Q${x + 115},${y - 58} ${x + 92},${y - 70} Q${x + 69},${y - 58} ${x + 46},${y - 70} Q${x + 23},${y - 58} ${x},${y - 70}Z" fill="#ef476f" stroke="#a42c4e" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x + 74},${y - 4} Q${x + 92},${y - 60} ${x + 110},${y - 4}Z" fill="#2b1b31"/>
      <path d="M${x + 92},${y - 142}V${y - 168}" stroke="#4a2f52" stroke-width="3" stroke-linecap="round"/>
      <path class="pennant" d="M${x + 93},${y - 168} l22,6 l-22,7z" fill="#f4a72c"/></g>`;
  }
  function fountain(x, y) {
    let drops = '';
    for (let i = 0; i < 6; i++) drops += `<circle class="drop" style="--i:${i};--dx:${(i - 2.5) * 9}px" cx="${x}" cy="${y - 48}" r="3"/>`;
    return `<g class="fountain">
      <ellipse cx="${x}" cy="${y}" rx="60" ry="14" fill="#7d8aa3"/><ellipse cx="${x}" cy="${y - 4}" rx="54" ry="10" class="water"/>
      <rect x="${x - 8}" y="${y - 44}" width="16" height="40" rx="5" fill="#9aa6bd"/><ellipse cx="${x}" cy="${y - 44}" rx="22" ry="6" fill="#9aa6bd"/>
      <path class="jet" d="M${x},${y - 48} q-3,-26 0,-34 q3,8 0,34" fill="#bfe6ff"/>${drops}</g>`;
  }
  function carousel(x, y) {
    let horses = '';
    for (let i = 0; i < 4; i++) horses += `<g class="horse" style="--i:${i}"><path d="M${x - 45 + i * 30},${y - 66}v34" stroke="#f4c430" stroke-width="3"/><ellipse cx="${x - 45 + i * 30}" cy="${y - 36}" rx="10" ry="7" fill="${COLOR_HEX[(i * 2 + 1) % 6]}"/><circle cx="${x - 37 + i * 30}" cy="${y - 42}" r="5" fill="${COLOR_HEX[(i * 2 + 1) % 6]}"/></g>`;
    return `<g class="carousel">
      <ellipse cx="${x}" cy="${y}" rx="66" ry="12" fill="#a86c3c"/><rect x="${x - 64}" y="${y - 8}" width="128" height="8" fill="#a86c3c"/>
      <rect x="${x - 4}" y="${y - 86}" width="8" height="80" fill="#f4c430"/>
      ${horses}
      <path d="M${x - 72},${y - 74} L${x},${y - 112} L${x + 72},${y - 74}Z" fill="url(#tstripe2)" stroke="#2a6fa8" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x - 72},${y - 74} Q${x - 54},${y - 64} ${x - 36},${y - 74} Q${x - 18},${y - 64} ${x},${y - 74} Q${x + 18},${y - 64} ${x + 36},${y - 74} Q${x + 54},${y - 64} ${x + 72},${y - 74}Z" fill="#48b7f8" stroke="#2a6fa8" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y - 114}" r="5" fill="#f4a72c"/></g>`;
  }
  function bakery(x, y) {
    const L = x - 46, W = 92, H = 78;
    return `<g class="bakery">
      <rect x="${x + 18}" y="${y - H - 34}" width="12" height="24" fill="#8a4b3a"/>
      <g class="smoke"><circle cx="${x + 24}" cy="${y - H - 42}" r="6"/><circle cx="${x + 30}" cy="${y - H - 56}" r="8"/><circle cx="${x + 24}" cy="${y - H - 72}" r="6"/></g>
      <rect x="${L}" y="${y - H}" width="${W}" height="${H}" rx="3" fill="#ffd9c2"/>
      <path d="M${L - 6},${y - H + 2}L${x},${y - H - 30}L${L + W + 6},${y - H + 2}Z" fill="#a8473a" stroke="#a8473a" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y - H - 8}" r="9" fill="#fff6ea" stroke="#a86c3c" stroke-width="2"/><path d="M${x - 5},${y - H - 8}q5,-6 10,0q-5,5 -10,0z" fill="#d98a3c"/>
      <path d="M${L - 4},${y - 50} h${W + 8} v12 q-${(W + 8) / 8},10 -${(W + 8) / 4},0 q-${(W + 8) / 8},10 -${(W + 8) / 4},0 q-${(W + 8) / 8},10 -${(W + 8) / 4},0 q-${(W + 8) / 8},10 -${(W + 8) / 4},0z" fill="url(#tstripe)" stroke="#a42c4e" stroke-width="2" stroke-linejoin="round"/>
      <rect x="${L + 8}" y="${y - 34}" width="40" height="26" rx="3" class="win"/>
      <ellipse cx="${L + 20}" cy="${y - 14}" rx="8" ry="5" fill="#d98a3c"/><ellipse cx="${L + 36}" cy="${y - 14}" rx="8" ry="5" fill="#c97a2c"/><ellipse cx="${L + 28}" cy="${y - 21}" rx="7" ry="4.5" fill="#e6a050"/>
      <rect x="${L + 58}" y="${y - 36}" width="22" height="36" rx="4" fill="#6b4226"/><circle cx="${L + 75}" cy="${y - 18}" r="1.8" fill="#f4c430"/></g>`;
  }
  function bandstand(x, y) {
    let notes = '';
    for (let i = 0; i < 3; i++) notes += `<g class="note" style="--i:${i}"><path d="M${x - 20 + i * 20},${y - 120}v-12l8,-3v12" fill="none" stroke="#4a2f52" stroke-width="2"/><circle cx="${x - 22 + i * 20}" cy="${y - 120}" r="3" fill="#4a2f52"/><circle cx="${x - 14 + i * 20}" cy="${y - 123}" r="3" fill="#4a2f52"/></g>`;
    return `<g class="bandstand">
      <ellipse cx="${x}" cy="${y}" rx="58" ry="10" fill="#c98b4b"/><rect x="${x - 56}" y="${y - 14}" width="112" height="14" fill="#c98b4b"/><ellipse cx="${x}" cy="${y - 14}" rx="56" ry="9" fill="#e2a865"/>
      ${[-46, -16, 16, 46].map(dx => `<rect x="${x + dx - 3}" y="${y - 76}" width="6" height="62" fill="#fff6ea" stroke="#c9b9a6" stroke-width="1"/>`).join('')}
      <path d="M${x - 48},${y - 30}h96" stroke="#fff6ea" stroke-width="3"/>
      <path d="M${x - 62},${y - 72} Q${x},${y - 124} ${x + 62},${y - 72}Z" fill="#1fc98e" stroke="#128a5f" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x - 62},${y - 72} Q${x - 46},${y - 62} ${x - 31},${y - 72} Q${x - 15},${y - 62} ${x},${y - 72} Q${x + 15},${y - 62} ${x + 31},${y - 72} Q${x + 46},${y - 62} ${x + 62},${y - 72}Z" fill="#128a5f"/>
      <circle cx="${x}" cy="${y - 102}" r="5" fill="#f4c430"/>${notes}</g>`;
  }
  function ferris(x, y) {
    const hy = y - 96, R = 70, n = 8;
    let spokes = '', cabs = '';
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU_, cx = f1(x + Math.cos(a) * R), cy = f1(hy + Math.sin(a) * R);
      spokes += `<path d="M${x},${hy}L${cx},${cy}" stroke="#fff6ea" stroke-width="2"/>`;
      cabs += `<circle cx="${cx}" cy="${cy}" r="9" fill="${COLOR_HEX[i % 6]}" stroke="#4a2f52" stroke-width="2"/>`;
    }
    return `<g class="ferris">
      <path d="M${x - 46},${y}L${x},${hy}L${x + 46},${y}" fill="none" stroke="#7a5a86" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
      <g class="wheel" style="transform-origin:${x}px ${hy}px"><circle cx="${x}" cy="${hy}" r="${R}" fill="none" stroke="#fff6ea" stroke-width="4"/>
      <circle cx="${x}" cy="${hy}" r="${R - 14}" fill="none" stroke="#fff6ea" stroke-width="1.6" opacity=".7"/>${spokes}${cabs}</g>
      <circle cx="${x}" cy="${hy}" r="7" fill="#f4a72c" stroke="#4a2f52" stroke-width="2"/></g>`;
  }
  function lanternBridge(x, y) {
    let lan = '';
    for (let i = 0; i < 5; i++) {
      const k = i / 4, lx = x - 64 + k * 128, ly = y - 66 - Math.sin(Math.PI * k) * 18;
      lan += `<g class="lantern" style="--i:${i}"><path d="M${f1(lx)},${f1(ly - 16)}v8" stroke="#4a2f52" stroke-width="1.6"/><rect x="${f1(lx - 5)}" y="${f1(ly - 8)}" width="10" height="13" rx="4" fill="${COLOR_HEX[(i * 3 + 1) % 6]}" stroke="#4a2f52" stroke-width="1.4"/></g>`;
    }
    return `<g class="bridge">
      <path d="M${x - 84},${y + 4} Q${x},${y - 6} ${x + 84},${y + 4} V${y + 10} H${x - 84}Z" class="water"/>
      <path d="M${x - 80},${y} L${x - 80},${y - 30} Q${x},${y - 72} ${x + 80},${y - 30} L${x + 80},${y} L${x + 44},${y} Q${x},${y - 46} ${x - 44},${y}Z" fill="#c9a98a" stroke="#8a6a4a" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${x - 80},${y - 30} Q${x},${y - 72} ${x + 80},${y - 30}" fill="none" stroke="#8a6a4a" stroke-width="3"/>
      <path d="M${x - 70},${y - 36}v-22M${x + 70},${y - 36}v-22" stroke="#6b4226" stroke-width="4" stroke-linecap="round"/>
      <path d="M${x - 70},${y - 58} Q${x},${y - 98} ${x + 70},${y - 58}" fill="none" stroke="#4a2f52" stroke-width="1.6"/>${lan}</g>`;
  }
  // bekk under lyktebrua (bare i byen, ikke på kortet)
  function creek(x, y) {
    return `<path class="water creek" d="M${x - 128},${y + 12} C${x - 110},${y - 14} ${x - 60},${y - 22} ${x},${y - 20} S${x + 112},${y - 6} ${x + 136},${y + 12}Z"/>
      <path d="M${x - 60},${y - 10} q10,-4 20,0 M${x + 30},${y - 12} q10,-4 20,0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>`;
  }
  // skøytebane: is i en snøvoll, et lite gjerde, vimpler og en snømann
  function iceRink(x, y) {
    let posts = '', flags = '';
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1 + i / 6), px = f1(x + Math.cos(a) * 88), py = f1(y - 30 + Math.sin(a) * 22); posts += `<rect x="${f1(px - 2.5)}" y="${f1(py - 16)}" width="5" height="18" rx="2" fill="#a86c3c"/>`; }
    for (let i = 0; i < 8; i++) { const k = i / 7, fx = x - 80 + k * 160, fy = y - 64 + Math.sin(Math.PI * k) * -10; flags += `<path class="flag" style="--i:${i}" d="M${f1(fx - 6)},${f1(fy)}h12l-6,11z" fill="${COLOR_HEX[(i * 2) % 6]}"/>`; }
    return `<g class="rink">
      <ellipse cx="${x}" cy="${y - 22}" rx="98" ry="26" fill="#f4fbff" stroke="#bfe0f5" stroke-width="2"/>
      ${posts}
      <path d="M${x - 88},${y - 46} Q${x},${y - 60} ${x + 88},${y - 46}" fill="none" stroke="#a86c3c" stroke-width="3"/>
      <path d="M${x - 82},${y - 64} Q${x},${y - 84} ${x + 82},${y - 64}" fill="none" stroke="#4a2f52" stroke-width="1.4"/>${flags}
      <ellipse cx="${x}" cy="${y - 24}" rx="84" ry="18" class="ice"/>
      <path class="ice-shine" d="M${x - 50},${y - 28} q20,-6 44,-2 M${x + 12},${y - 18} q22,-5 40,0 M${x - 20},${y - 14} q10,-3 20,-1" fill="none" stroke-width="2.4" stroke-linecap="round"/>
      <g transform="translate(${x + 70},${y - 40}) scale(.42) translate(-50,-96)">${snowmanArt(2, 0)}</g></g>`;
  }
  function festStage(x, y) {
    let bulbs = '';
    for (let i = 0; i < 9; i++) bulbs += `<circle class="bulb" style="--i:${i}" cx="${f1(x - 56 + i * 14)}" cy="${f1(y - 96 + Math.sin(Math.PI * i / 8) * -6)}" r="3.2"/>`;
    return `<g class="stage">
      <rect x="${x - 66}" y="${y - 24}" width="132" height="24" rx="3" fill="#a86c3c"/><rect x="${x - 70}" y="${y - 28}" width="140" height="7" rx="3" fill="#c98b4b"/>
      <rect x="${x - 62}" y="${y - 92}" width="124" height="64" fill="#2b1b31"/>
      <path d="M${x - 62},${y - 92} h34 q-6,34 -10,64 h-24z" fill="#ef476f"/><path d="M${x + 62},${y - 92} h-34 q6,34 10,64 h24z" fill="#ef476f"/>
      <path d="M${x - 70},${y - 92} Q${x},${y - 122} ${x + 70},${y - 92} v8 h-140z" fill="#f4a72c" stroke="#b8741a" stroke-width="2"/>
      ${bulbs}
      <path d="M${x - 8},${y - 52}l8,-14l8,14l-8,6z" fill="#ffc43d" opacity=".9"/></g>`;
  }
  function garden(x, y, mini) {
    const fl = (x, y, c) => `<g class="flower"><path d="M${x},${y}v-9" stroke="#2f8a4a" stroke-width="2"/><circle cx="${x}" cy="${y - 11}" r="4.4" fill="${c}"/><circle cx="${x}" cy="${y - 11}" r="1.6" fill="#fff3c4"/></g>`;
    let s = '<g class="garden">';
    // bildet på byggekortet: et lite blomsterbed rundt (x, y); i byen: blomster langs hele bakken (DECO)
    if (mini) {
      s += `<ellipse cx="${x}" cy="${y - 4}" rx="62" ry="12" fill="#6b4a2e"/><ellipse cx="${x}" cy="${y - 6}" rx="58" ry="9" fill="#87603c"/>`;
      for (let i = 0; i < 9; i++) s += fl(x - 52 + i * 13, y - 6 - (i % 2) * 6, COLOR_HEX[(i * 5) % 6]);
      s += `<ellipse cx="${x - 60}" cy="${y - 6}" rx="12" ry="8" fill="#3f9a52"/><ellipse cx="${x + 60}" cy="${y - 6}" rx="12" ry="8" fill="#3f9a52"/>`;
      return s + '</g>';
    }
    for (let i = 0; i < 16; i++) s += fl(14 + i * 40 + (i % 2) * 8, TH - 4 - (i % 3) * 4, COLOR_HEX[(i * 5) % 6]);
    s += `<ellipse cx="206" cy="${GROUND + 2}" rx="16" ry="9" fill="#3f9a52"/><ellipse cx="300" cy="${GROUND + 2}" rx="12" ry="7" fill="#3f9a52"/><ellipse cx="452" cy="${GROUND + 2}" rx="14" ry="8" fill="#3f9a52"/>`;
    return s + '</g>';
  }
  function balloon(x, y) {
    return `<g class="balloon"><path d="M${x - 30},${y - 60} a30,32 0 1 1 60,0 q0,18 -20,34 h-20 q-20,-16 -20,-34z" fill="url(#tstripe3)" stroke="#128a5f" stroke-width="2.5"/>
      <path d="M${x - 10},${y - 26}l2,14M${x + 10},${y - 26}l-2,14" stroke="#6b4226" stroke-width="1.6"/><rect x="${x - 10}" y="${y - 12}" width="20" height="14" rx="3" fill="#a86c3c"/></g>`;
  }
  function playground(x, y) {
    return `<g class="playground"><path d="M${x - 58},${y}L${x - 44},${y - 76}L${x - 30},${y}M${x + 2},${y}L${x - 12},${y - 76}L${x - 26},${y}M${x - 48},${y - 74}h40" stroke="#48b7f8" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path d="M${x - 36},${y - 72}v46M${x - 20},${y - 72}v46" stroke="#4a2f52" stroke-width="1.5"/><rect x="${x - 40}" y="${y - 28}" width="24" height="5" rx="2" fill="#ef476f"/>
      <path d="M${x + 16},${y}v-56h14v56M${x + 30},${y - 50}Q${x + 50},${y - 30} ${x + 60},${y}" stroke="#f4a72c" stroke-width="5" fill="none" stroke-linejoin="round"/><rect x="${x + 14}" y="${y - 60}" width="18" height="6" rx="2" fill="#f4a72c"/></g>`;
  }
  function lighthouse(x, y) {
    return `<g class="lighthouse"><path d="M${x - 20},${y}L${x - 13},${y - 120}h26L${x + 20},${y}z" fill="#fff6ea" stroke="#c9b9a6" stroke-width="2"/>
      <path d="M${x - 18},${y - 30}h36l-2,-24h-32zM${x - 15},${y - 84}h30l-1,-20h-28z" fill="#ef476f"/>
      <rect x="${x - 14}" y="${y - 140}" width="28" height="20" rx="3" class="win"/><path d="M${x - 18},${y - 140}L${x},${y - 156}L${x + 18},${y - 140}z" fill="#4a2f52"/></g>`;
  }
  function cottage(x, y, h = 0) {
    const wall = COLOR_HEX[h % 6], roof = ['#b5562f', '#4a2f52', '#a8473a'][h % 3];
    return `<g class="cottage"><rect x="${x - 40}" y="${y - 64}" width="80" height="64" rx="3" fill="${wall}"/>
      <path d="M${x - 46},${y - 62}L${x},${y - 98}L${x + 46},${y - 62}Z" fill="${roof}" stroke="${roof}" stroke-width="4" stroke-linejoin="round"/>
      <rect x="${x - 30}" y="${y - 50}" width="16" height="16" rx="2" class="win"/><rect x="${x + 14}" y="${y - 50}" width="16" height="16" rx="2" class="win"/>
      <rect x="${x - 9}" y="${y - 30}" width="18" height="30" rx="3" fill="#4a2f52"/>
      <path d="M${x},${y - 98}v-10" stroke="#4a2f52" stroke-width="2"/><path class="pennant" d="M${x},${y - 108}l14,4l-14,4z" fill="#f4a72c"/></g>`;
  }

  // Spaserende figurer – byens folk med navn (store.townFolk), noen med kjæledyr. To felt: bakgata og promenaden.
  // Trykk på en gående: et lite kort med navn, hvor den ble reddet, replikken og kjæledyret.
  // pass6 C2: hver figur har sin egen <g> som lages én gang; hver frame flyttes bare transform, og kroppen tegnes på nytt
  // bare når posituren endrer seg (gange i 12 faser, hvile ~5 ganger/s). Livet følger kameraet (mål helst i utsnittet),
  // figurene holder avstand, skøyteløpere på isbanen og en dirigent i musikkpaviljongen. Står stille når byen ikke synes.
  function townWalkers(scope, pan, svgEl) {
    const T = scope.data.town, total = data.totalRescued | 0;
    const W0 = () => T.L?.W || 640;
    const n = walkerCount(total, W0());
    const folk = n ? folkList(n) : [];
    // pass7 C2: Pip the Mischief Kid bor i byen når han er fanget (store.pip.caught) – en egen gående med kort
    { const pc = Math.max(0, data.pip?.caught | 0);
      if (pc > 0) { const PL = Array.isArray(S.PIP_LINES) && S.PIP_LINES.length ? S.PIP_LINES : ['Pip promised to behave. He had his fingers crossed.'];
        folk.splice(Math.min(1, folk.length), 0, { id: -777, pip: true, name: 'Pip', nick: 'the Mischief Kid', color: 5, hood: 'cat', old: false,
          where: pc === 1 ? `Caught${data.pip.last?.levelName ? ` in ${data.pip.last.levelName}` : ''} – now lives in town` : `Caught ${pc} times – still grinning`, line: PL[(pc - 1) % PL.length], pet: null }); } }
    T.folk = folk;
    const newestEl = $(scope, '.newest');
    if (newestEl && folk.some(f => f.name)) {
      const shown = folk.filter(f => f.name).slice(0, 6);
      newestEl.innerHTML = `<h4 class="newest-h">Newest in town</h4><ul class="newest-list">${shown.map(f => `<li><button class="nf-btn" type="button" data-folk="${f.id}">
        <svg viewBox="24 -4 52 54" aria-hidden="true">${folkFig(f, { face: 'happy', shadow: false })}</svg><span><b>${esc(f.nick ? `${f.name} ${f.nick}` : f.name)}</b><small>${esc(shortWhere(f))}${rescuedTimes(f) > 1 ? ` · rescued ${rescuedTimes(f)}×` : ''}</small></span></button></li>`).join('')}</ul>`;
    }
    const rm = reduced();
    const hoods = S.unlockedHoods(data);
    const BAND = { b: [GROUND + 18, GROUND + 86], f: [FRONT + 16, TH - 6] };
    const scaleAt = w => w.fixS || ((w.band === 'f' ? .84 : .66) + (w.y - BAND[w.band][0]) / 420);
    let rs = 7;
    const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
    // mål på panoramaet hurtigbufres (ingen tvungen layout per frame): ResizeObserver + scroll-hendelse
    let PH = pan.clientHeight || 300, PW = pan.clientWidth || 360, SL = pan.scrollLeft;
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(() => { PH = pan.clientHeight || PH; PW = pan.clientWidth || PW; SL = pan.scrollLeft; }); ro.observe(pan); scope.cleanups.push(() => ro.disconnect()); }
    { const onS = () => { SL = pan.scrollLeft; }; pan.addEventListener('scroll', onS, { passive: true }); }
    const ph = () => PH;
    const view = () => { const x0 = SL / PH * TH; return [x0, x0 + PW / PH * TH]; };
    const walkers = [];
    scope.cleanups.push(() => { setTimeout(bakeForget, 700); for (const w of [...extras, ...walkers]) { for (const u of w.wurls || []) URL.revokeObjectURL(u); if (w.iurl) URL.revokeObjectURL(w.iurl); w.wurls = []; w.wcache = null; } });
    // ledig plass: ingen andre står (eller er på vei til å stå) nærmere enn ~46 enheter i samme felt
    // pass8 C2: … and nobody stops where a building sign hangs in front of them
    const bySign = (tx, ty) => (T.signs || []).some(s => tx > s.x0 - 16 && tx < s.x1 + 16 && ty - 74 < s.y1 && ty > s.y0);
    const freeAt = (w, tx, ty) => !bySign(tx, ty) && !walkers.some(o => o !== w && !o.fixS && o.band === w.band && o.state !== 'wait' && Math.abs((o.state === 'walk' ? o.tx : o.x) - tx) < 46 && Math.abs((o.state === 'walk' ? o.ty : o.y) - ty) < 26);
    const spotX = (w, nearView) => {
      const W = W0(), [v0, v1] = view();
      let best = 30 + rnd() * (W - 60);
      for (let k = 0; k < 8; k++) {
        const inV = nearView && rnd() < .75;
        const x = inV ? clamp(v0 + 30 + rnd() * Math.max(10, v1 - v0 - 60), 30, W - 30) : 30 + rnd() * (W - 60);
        if (freeAt(w, x, w.ty ?? w.y)) return x;
        best = x;
      }
      return best;
    };
    folk.forEach((f, i) => {
      const band = i % 3 === 2 ? 'f' : 'b', [y0, y1] = BAND[band], y = lerp(y0, y1, rnd());
      const fromLeft = rnd() < .5, W = W0();
      const w = {
        f, band, color: f.color | 0, seed: 100 + ((Math.abs(f.id | 0) * 13) % 900), lk: folkLook(f, hoods, i),
        x: fromLeft ? -40 - rnd() * 60 : W + 40 + rnd() * 60, y, dir: fromLeft ? 1 : -1,
        state: 'wait', until: (rm ? 0 : .3 + rnd() * 4 + i * .3), tx: 0, ty: y, dist: 0, speed: 0, turnT: -1, t0: 0, look: 0,
      };
      walkers.push(w);
      // de fleste er allerede i byen (helst der du ser), resten kommer gående inn fra sidene
      if (i % 3 !== 1 || rm) { w.x = spotX(w, true); w.state = 'idle'; w.until = rm ? 1e9 : .4 + rnd() * 3; w.idleT = -rnd() * 3; w.look = rnd() < .5 ? -1 : 1; }
    });
    // faste roller i byen: skøyteløpere på isbanen, en dirigent i musikkpaviljongen (ikke kort, bare liv)
    const extras = [];
    const itemK = k => T.L?.items.find(o => o.kind === k && o.state === 'built');
    { const rk = itemK('rink');
      if (rk) for (let k = 0, nk = upTier(rk.p.id) >= 1 ? 3 : 1; k < nk; k++) extras.push({ role: 'skate', band: 'f', fixS: .5, color: (k * 2 + 1) % 6, seed: 300 + k * 37, lk: { hood: hoods[(k * 2) % hoods.length] || 'bear', outfit: { neck: 'scarf' } },
        cx: rk.x, cy: rk.y - 24, ph0: k * TAU_ / 3 + .4, sp: (k % 2 ? -.55 : .6), rx: 64 - k * 10, ry: 10 - k * 2, x: rk.x, y: rk.y - 24, dir: 1, state: 'skate', f: { id: -300 - k } });
      const bs = itemK('bandstand');
      if (bs) extras.push({ role: 'band', band: 'f', fixS: .52, color: 4, seed: 404, lk: { hood: 'cat', outfit: { neck: 'bowtie' } }, x: bs.x, y: bs.y - 13, dir: 1, state: 'band', f: { id: -400 } }); }
    if (!walkers.length && !extras.length) return;
    if (T.party) for (const e of extras) e.lk = { ...e.lk, outfit: { ...(e.lk.outfit || {}), head: 'partyhat' } };   // pass7 C2: alle i festhatt
    const pickTarget = (w, fast) => {
      const W = W0(), goOut = !fast && rnd() < .08, [y0, y1] = BAND[w.band];
      w.ty = clamp(w.y + (rnd() - .5) * 40, y0, y1);
      let tx = goOut ? (rnd() < .5 ? -70 : W + 70) : spotX(w, true);
      if (!goOut && Math.abs(tx - w.x) < 70) tx = clamp(w.x + (rnd() < .5 ? -1 : 1) * (100 + rnd() * 140), 30, W - 30);
      w.tx = tx;
      const ndir = Math.sign(tx - w.x) || 1;
      w.turnT = ndir !== w.dir || w.state === 'idle' ? .18 : 0;
      w.fromAng = w.state === 'walk' ? w.dir * 90 : 0;
      w.dir = ndir; w.state = 'walk'; w.speed = 32 + rnd() * 14; w.t0 = -1; w.out = goOut; w.sx = undefined;
    };
    // ── kortet ──
    const cardEl = $(scope, '.folk-card');
    let selW = null, offBack = null;
    const closeCard = (viaBack) => {
      if (selW) { selW.sel = false; selW.until = .6; selW = null; }
      if (offBack && !viaBack) { try { offBack(); } catch (e) {} }
      offBack = null;
      cardEl.classList.remove('on'); later(scope, () => { if (!selW) cardEl.hidden = true; }, 220);
    };
    T.closeCard = () => { if (selW || !cardEl.hidden) closeCard(); };
    const dropTip = () => { const tip = $(scope, '.town-tip'); if (tip) { tip.classList.add('gone'); later(scope, () => tip.remove(), 300); } try { localStorage.setItem((S.KEY || 'skyv-v2') + '-towntip', '1'); } catch (e) {} };
    const openCard = w => {
      if (selW && selW !== w) { selW.sel = false; selW.until = .6; }
      selW = w; w.sel = true; w.dancing = null;
      if (w.state === 'wait') { const [v0, v1] = view(); w.x = clamp((v0 + v1) / 2, 40, W0() - 40); }
      w.state = 'idle'; w.turnT = 0; w.idleT = performance.now() / 1000; w.until = 1e9; w.act = 'wave'; w.pair = null;
      const f = w.f, nm = f.name ? (f.nick ? `${f.name} ${f.nick}` : f.name) : 'A rescued friend';
      const pet = f.pet && f.pet.name ? f.pet : null, times = rescuedTimes(f);
      const petArt = pet && typeof F.pet === 'function' ? (() => { try { return F.pet(pet.kind, 'sit', f.id | 0); } catch (e) { return ''; } })() : '';
      cardEl.innerHTML = `<button class="fc-x" type="button" aria-label="Close">×</button>
        <svg class="fc-fig" viewBox="${pet && petArt ? '0 -10 150 110' : '0 -10 100 110'}" aria-hidden="true">${folkFig(f, { face: 'happy', RH: [76, 16], LH: [37, 74], thumb: null }, w.lk)}${pet && petArt ? `<g transform="translate(84,40) scale(.6)">${petArt}</g>` : ''}</svg>
        <div class="fc-txt"><b class="fc-name">${esc(nm)}</b>${f.birthday ? `<span class="fc-bday">${PARTY_SVG}Birthday kid!</span>` : ''}${f.rare ? `<span class="fc-rare">Rare friend</span>` : ''}${times > 1 ? `<span class="fc-times">Rescued ${times}×</span>` : ''}
          <small class="fc-where">${esc(f.where || 'Rescued on the board')}</small>
          ${f.line ? `<p class="fc-line">“${esc(f.line)}”</p>` : times > 2 ? `<p class="fc-line">“Lost again? Me? Never. Well… ${times} times.”</p>` : ''}
          ${pet && !String(f.line || '').includes(pet.name) ? `<p class="fc-pet">${esc(pet.name)} the ${esc(pet.kind)} goes everywhere with them.</p>` : ''}</div>`;
      cardEl.hidden = false; void cardEl.offsetWidth; cardEl.classList.add('on');
      cardEl.querySelector('.fc-x').addEventListener('click', () => closeCard());
      // Android tilbake lukker kortet først (C1: pushBackStep)
      if (!offBack && typeof pushBackStep === 'function') { try { offBack = pushBackStep(scope, () => { offBack = null; closeCard(true); }); } catch (e) { offBack = null; } }
      if (f.line || times > 2) snd('babble', f.rare ? { rare: f.rare, color: f.color | 0, id: f.id } : f, String(f.line || 'Lost again? Me? Never.')); else snd('hei', 0, f);   // pass8 C2: they say it in their own voice
      announce(`${nm}. ${f.where || ''} ${f.line || ''}`);
    };
    // trykk (ikke dra) på scenen: nærmeste gående under fingeren – treffsone ≥ 44 px
    let down = null;
    pan.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
    pan.addEventListener('pointerup', e => {
      if (!down) return; const d = down; down = null;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || performance.now() - d.t > 700) return;
      let p;
      try { const pt = svgEl.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; p = pt.matrixTransform(svgEl.getScreenCTM().inverse()); } catch (er) { return; }
      const R = 22 * TH / ph();                                    // 22 px i scene-enheter
      let best = null, bd = 1e9;
      for (const w of walkers) {
        if (w.state === 'wait') continue;
        const s = scaleAt(w), cy = w.y - 48 * s, rx = Math.max(R, 26 * s), ry = Math.max(R, 50 * s);
        const dx = (p.x - w.x) / rx, dy = (p.y - cy) / ry, dd = dx * dx + dy * dy;
        if (dd > 1) continue;
        const sc = dd + (w.band === 'f' ? 0 : .15);
        if (sc < bd) { bd = sc; best = w; }
      }
      if (best) { dropTip(); openCard(best); } else if (selW) closeCard();
    });
    pan.addEventListener('pointercancel', () => { down = null; }, { passive: true });
    for (const b of $$(scope, '[data-folk]')) b.addEventListener('click', () => {
      const w = walkers.find(x => String(x.f.id) === b.dataset.folk); if (!w) return;
      if (w.state === 'wait') { w.x = clamp(w.x < 0 ? 60 : W0() - 60, 40, W0() - 40); w.state = 'idle'; }
      try { pan.scrollTo({ left: Math.max(0, w.x / TH * ph() - pan.clientWidth / 2), behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}
      try { $(scope, '.town-wrap').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}
      openCard(w);
    });
    const onKey = e => { if (e.key === 'Escape' && selW && !openSheets.length) { e.preventDefault(); closeCard(); } };
    document.addEventListener('keydown', onKey); scope.cleanups.push(() => document.removeEventListener('keydown', onKey));
    scope.cleanups.push(() => { if (offBack) { try { offBack(); } catch (e) {} offBack = null; } });

    // festen: alle kommer fram og danser to og to midt i utsnittet (kalles fra town() → festival)
    T.dance = (sec = 4.6) => {
      const [v0, v1] = view(), t = performance.now() / 1000;
      for (const b of ['b', 'f']) {
        const L = walkers.filter(w => w.band === b && !w.sel).sort((a, c) => a.x - c.x);
        const np = Math.ceil(L.length / 2); if (!np) continue;
        L.forEach((w, k) => {
          const pi = k >> 1, cx = v0 + (pi + .5) * (v1 - v0) / np, side = k % 2 ? 1 : -1, partner = L[k + (k % 2 ? -1 : 1)] || null;
          if (w.state === 'wait') { w.x = side < 0 ? v0 - 30 : v1 + 30; }
          w.tx = clamp(cx + side * (partner ? 17 : 0), 30, W0() - 30); w.ty = clamp(w.y, ...BAND[b]); w.out = false; w.sx = undefined;
          w.dir = Math.sign(w.tx - w.x) || 1; w.state = 'walk'; w.turnT = 0; w.speed = Math.max(95, Math.abs(w.tx - w.x) / 1.3); w.dancing = { partner, until: t + sec }; w.pair = null; w.act = null;
        });
      }
    };

    // ── tegning ──
    const NS = 'http://www.w3.org/2000/svg';
    const mkG = (cls) => { const g = document.createElementNS(NS, 'g'); if (cls) g.setAttribute('class', cls); return g; };
    let gB = null, gF = null, oB = null, oF = null;
    const attach = () => {
      gB = svgEl.querySelector('.walkers.wb'); gF = svgEl.querySelector('.walkers.wf'); if (!gB || !gF) return false;
      oB = mkG('w-over'); oF = mkG('w-over');
      for (const w of [...extras, ...walkers]) { w.g = mkG(); w.gb = mkG(); w.gp = mkG(); w.g.append(w.gp, w.gb); w.g.style.display = 'none'; w.shown = false; w.bodyKey = ''; w.trB = ''; w.trP = ''; w.petKey = ''; w.drawAt = -1e9; }
      // rekkefølge: etter y (bak→fram); bakgata i gB, promenaden og faste roller i gF
      const order = L => L.slice().sort((a, b) => a.y - b.y);
      for (const w of order(walkers.filter(w => w.band === 'b'))) gB.appendChild(w.g);
      for (const w of order([...extras, ...walkers.filter(w => w.band === 'f')])) gF.appendChild(w.g);
      gB.appendChild(oB); gF.appendChild(oF);
      return true;
    };
    let onScreen = true, bakes = 0, asked = Infinity;
    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver(es => { for (const e of es) onScreen = e.isIntersecting; });
      io.observe(pan); scope.cleanups.push(() => io.disconnect());
    }
    const WSTEP = TAU_ / 12 * STRIDE;                              // én av 12 gangfaser
    let lastT = performance.now(), lastDraw = 0, lastOrder = 0;
    // pass7 C2 (perf): 25 tegninger/s, ned til 15/s når maskinen sliter (snitt-frametid > 28 ms)
    let frameMs = 40, ema = 16;
    anim(now => {
      if (!svgEl.isConnected) return false;
      const rawDt = now - lastT;
      if (rawDt > 0 && rawDt < 250) { ema += (rawDt - ema) * .05; frameMs = ema > 28 ? 66 : ema < 21 ? 40 : frameMs; }
      const dt = Math.min(.1, rawDt / 1000); lastT = now;
      const t = now / 1000, W = W0();
      const hiddenNow = !onScreen || document.hidden;
      for (const w of walkers) {
        if (w.sel) continue;
        if (w.state === 'wait') { w.until -= dt; if (w.until <= 0 && !hiddenNow) { w.state = 'idle'; w.until = 0; pickTarget(w); w.turnT = 0; } continue; }
        if (w.state === 'idle') { w.until -= dt; if (w.turnT > 0) w.turnT -= dt; if (w.dancing && t > w.dancing.until) { w.dancing = null; w.until = Math.min(w.until, .8 + rnd() * 2); } if (w.until <= 0 && !w.dancing) pickTarget(w); continue; }
        if (w.turnT > 0) { w.turnT -= dt; continue; }
        const dx = w.tx - w.x, remain = Math.abs(dx);
        const tot = Math.abs(w.tx - (w.sx ?? (w.sx = w.x)));
        const ramp = Math.min(1, (tot - remain + 8) / 26, (remain + 4) / 30);
        const v = w.speed * clamp(ramp, .25, 1);
        const step = Math.min(remain, v * dt);
        const s = scaleAt(w);
        w.x += Math.sign(dx) * step;
        w.y += (w.ty - w.y) * Math.min(1, step / Math.max(remain, 1));
        w.dist += step / s;
        if (remain - step < .5) {
          w.sx = undefined;
          if (w.out) { w.state = 'wait'; w.until = 2 + rnd() * 5; w.x = w.x < 0 ? W + 50 : -50; w.dir = w.x < 0 ? 1 : -1; w.y = lerp(...BAND[w.band], rnd()); }
          else if (w.dancing) { w.state = 'idle'; w.until = Math.max(.5, w.dancing.until - t); w.turnT = .18; w.idleT = t; const p = w.dancing.partner; w.dir = p ? (Math.sign(p.tx - w.x) || 1) : 1; }
          else { w.state = 'idle'; w.until = 1.6 + rnd() * 3.6; w.turnT = .18; w.idleT = t; w.look = rnd() < .5 ? -1 : 1; }
        }
      }
      if (hiddenNow || now - lastDraw < (scope.data.town?.warm ? 400 : frameMs)) return; lastDraw = now;
      if (!gB || !gB.isConnected) { if (!attach()) return; }
      // bare de som er innenfor utsnittet tegnes (byen kan være flere skjermer bred)
      const [vv0, vv1] = view(), vx0 = vv0 - 70, vx1 = vv1 + 70;
      const vis = walkers.filter(w => w.state !== 'wait');
      // dybde: sorter på nytt av og til (y endrer seg sakte)
      if (now - lastOrder > 700) {
        lastOrder = now;
        for (const [g, L] of [[gB, walkers.filter(w => w.band === 'b')], [gF, [...extras, ...walkers.filter(w => w.band === 'f')]]]) {
          const want = L.slice().sort((a, b) => a.y - b.y);
          let ok = true; for (let i = 0, c = g.firstChild; i < want.length; i++, c = c?.nextSibling) if (c !== want[i].g) { ok = false; break; }
          if (!ok) { for (const w of want) g.appendChild(w.g); g.appendChild(g === gB ? oB : oF); }
        }
      }
      const cheering = t < (scope.data.cheerUntil || 0);
      for (const w of vis) {
        if (w.state !== 'idle' || w.sel || w.dancing) { w.pair = null; if (w.sel || w.dancing) continue; w.act = null; continue; }
        if (w.pair && (w.pair.state !== 'idle' || w.pair.pair !== w || w.pair.sel)) w.pair = null;
        if (!w.act) {
          const p = vis.find(o => o !== w && o.band === w.band && o.state === 'idle' && !o.sel && !o.pair && !o.dancing && Math.abs(o.x - w.x) > 30 && Math.abs(o.x - w.x) < 150 && Math.abs(o.y - w.y) < 22);
          if (p) { w.pair = p; p.pair = w; w.act = p.act = (w.seed + p.seed) % 3 ? 'talk' : 'ball'; p.until = w.until = Math.max(w.until, p.until, 3.5); p.idleT = w.idleT = t; }
          else w.act = ['look', 'wave', 'hop', 'look'][(w.seed + Math.floor(t)) % 4];
        }
      }
      const balls = [];
      const show = (w, on) => { if (w.shown !== on) { w.shown = on; w.g.style.display = on ? '' : 'none'; w.ask = 0; if (on) w.bodyKey = ''; } };
      // pass7 C2 (perf): gangfasene (12 per retning) bygges én gang per gående og byttes inn som ferdige noder
      // (ingen ny parsing); andre tegninger parses bare når strengen faktisk er ny.
      const night = T3.isDark() && T3.townReady(), artV = `${packVersion()}${night ? 'n' + nightVersion() : ''}`, lit = night ? nightArt : s => s, baking = T3.townReady(), bakeK = Math.min(1.8, Math.max(.8, (pan.clientHeight || 300) / TH * (devicePixelRatio || 1)));      // the size they are shown at   // pass9 TOWN: moonlight without a filter
      const head = asked; asked = Infinity; let made = false;
      const setBody = (w, key, make, minMs) => {
        if (key === w.bodyKey) return;
        const fixed = 'wsb'.includes(key[0]);      // steps, skating and conducting: a few poses, drawn once each
        if (!fixed && now - w.drawAt < minMs && w.bodyKey) return;
        // one new drawing per frame, two on the way at most, the one that has waited longest first; the others keep their last step
        // a moment longer (or come in a moment later)
        if (baking && !(fixed && w.wver === artV && w.wcache?.has(key))) {
          if (!w.ask) w.ask = now;
          if (bakes > 1 || made || w.ask > head) { asked = Math.min(asked, w.ask); return; }
          made = true; w.ask = 0;
        }
        w.bodyKey = key; w.drawAt = now;
        if (fixed) {
          if (w.wver !== artV) { w.wver = artV; w.wcache = null; for (const u of w.wurls || []) URL.revokeObjectURL(u); w.wurls = []; }   // pass9: new art loaded
          const C = w.wcache || (w.wcache = new Map());
          let node = C.get(key);
          if (!node) {
            node = document.createElementNS(NS, 'g'); if (C.size < 40) C.set(key, node);
            const str = make(), plain = () => { node.innerHTML = lit(str); node.ok = true; };
            if (!baking) plain();
            else { const n = node; bakes++; bakeStr(str, bakeK, night).then(e => { bakes--; if (e) { n.replaceChildren(e); n.ok = true; } else if (!n.ok) { n.innerHTML = lit(str); n.ok = true; } if (w.bodyKey === key && w.gb.firstChild !== n) w.gb.replaceChildren(n); }); }
          }
          if (node.ok && (w.gb.firstChild !== node || w.gb.childNodes.length !== 1)) w.gb.replaceChildren(node);      // until then the last step stays
          w.bodyStr = null; return;
        }
        const str = make();
        if (str !== w.bodyStr) { w.bodyStr = str;
          if (!baking) { w.gb.innerHTML = lit(str); return; }
          bakes++; bakeStr(str, bakeK, night, rnd() < .06).then(e => { bakes--; if (w.bodyStr !== str || w.bodyKey !== key) { return; } if (e) w.gb.replaceChildren(e); else w.gb.innerHTML = lit(str); }); }
      };
      const place = (w, s) => { const tr = `translate(${f1(w.x - 50 * s)},${f1(w.y - 96 * s)}) scale(${f1(s * 1000) / 1000})`; if (tr !== w.trB) { w.trB = tr; w.gb.setAttribute('transform', tr); } };
      // faste roller
      for (const e of extras) {
        if (e.cx != null) { // skøyter: glir rundt isen
          const a = e.ph0 + (rm ? 0 : t * e.sp);
          e.x = e.cx + Math.cos(a) * e.rx; e.y = e.cy + Math.sin(a) * e.ry;
          e.dir = (-Math.sin(a) * e.sp) >= 0 ? 1 : -1;
        }
        if (e.x < vx0 || e.x > vx1) { show(e, false); continue; }
        show(e, true);
        const s = e.fixS;
        if (e.role === 'skate') {
          const k = Math.floor(t * 1.2 + e.seed) % 2;              // bytter fot litt av og til
          setBody(e, `s${e.dir}${k}`, () => figWalk(e.color, 0, e.dir, e.seed, e.lk, { sw: k ? .55 : -.55, by: -1, lean: 7, face: 'happy', NH: [70, 58], FH: [30, 56] }), 0);
        } else {
          const beat = Math.floor(t * 4) % 4;
          setBody(e, `b${beat}`, () => { const o = idlePose(e.color, e.seed, beat / 4 + .3); o.RH = [72 + (beat % 2 ? 4 : -2), beat % 2 ? 22 : 34]; o.LH = [30, beat > 1 ? 40 : 46]; o.thumb = null; o.face = beat === 2 ? 'open' : 'happy'; return F.fig(e.color, o, e.seed, e.lk) + '<path d="M78,' + (beat % 2 ? 18 : 30) + 'l10,-10" stroke="#4a2f52" stroke-width="2.4" stroke-linecap="round"/>'; }, 0);
        }
        place(e, s);
      }
      for (const w of walkers) {
        if (w.state === 'wait' || w.x < vx0 || w.x > vx1) { show(w, false); continue; }
        show(w, true);
        const s = scaleAt(w), lk = w.lk;
        let petPose = null, petKey = '';
        const deco = body => (w.sel ? `<ellipse class="w-ring" cx="50" cy="95" rx="26" ry="7"/>` : '') + body + (w.f.birthday && !w.sel ? `<g transform="translate(66,-8)">${MINI_BALLOON}</g>` : '');
        if (w.state === 'walk' && w.turnT <= 0) {
          const qs = frameMs > 40 ? 2 : 1, q = Math.round(w.dist / WSTEP / qs) * qs, qd = q * WSTEP, pq = Math.round(w.dist / 38 * 8);   // pass7 C2: sliter maskinen: 6 gangfaser
          setBody(w, `w${w.dir}|${((q % 12) + 12) % 12}`, () => deco(figWalk(w.color, qd, w.dir, w.seed, lk, { face: 'smile', lean: 2 })), 0);
          petPose = { name: 'walk', t: pq / 8, dir: w.dir }; petKey = `w${w.dir}${pq % 8}`;
        } else if (w.state === 'walk') {
          const k = 1 - w.turnT / .18;
          setBody(w, `t${w.dir}${f1(k)}`, () => deco(figTurnTo(w.color, { face: 'smile', lx: w.dir * 1.6, hx: 50 + w.dir * 1.4 }, w.seed, lk, w.fromAng || 0, w.dir * 90, k)), 30);
          petPose = { name: 'stand', view: 'side', dir: w.dir }; petKey = `s${w.dir}`;
        } else {
          const it = t - (w.idleT || 0), e = rm ? 0 : smooth(seg(it, .3, .7)) * smooth(seg(w.until, 0, .4));
          const p = w.pair;
          petPose = (w.seed % 3) ? 'sit' : { name: 'sniff', dir: w.dir }; petKey = (w.seed % 3) ? 'sit' : `n${w.dir}`;
          const dancing = w.dancing && cheering;
          const lively = w.sel || cheering || dancing || (e > 0 && w.act && w.act !== 'look') || w.turnT > 0;
          setBody(w, `i${Math.floor(now / (lively ? 66 : 220))}`, () => {
            const o = idlePose(w.color, w.seed, t);
            const restL = o.LH || [37, 74], restR = o.RH || [63, 74];
            let lift = 0;
            if (w.sel) {                                            // valgt: vinker til deg
              o.RH = [76 + Math.sin(t * TAU_ * 2.2) * 6, 16]; o.thumb = null; o.face = 'happy'; o.lx = 0; o.hx = 50;
            } else if (dancing) {                                   // festen: to og to, hånd i hånd, hopper i takt
              const pr = w.dancing.partner, d = pr ? (Math.sign(pr.x - w.x) || 1) : 1, beat = Math.sin(t * 8 + (d > 0 ? 0 : Math.PI));
              lift = Math.max(0, beat) * 7; o.face = 'open'; o.lx = 1.6 * d; o.hx = 50 + 1.4 * d; o.tilt = 5 * d * Math.sin(t * 4);
              const inner = pr ? (d > 0 ? [97, 50] : [3, 50]) : [74, 18], outer = [d > 0 ? 26 : 74, 14 + Math.sin(t * 9) * 5];
              if (d > 0) { o.RH = inner; o.LH = outer; } else { o.LH = inner; o.RH = outer; }
              o.thumb = null; if (lift > .3) { o.LF = [44, 95]; o.RF = [56, 95]; }
            } else if (cheering) {                                  // bygg / fest: alle hopper med armene i været
              const ck = smooth(seg((scope.data.cheerUntil || 0) - t, 0, .4)), ch = Math.max(0, Math.sin(t * 7 + w.seed));
              lift = ch * 8 * ck; o.face = 'open'; o.LH = lerpP(restL, [26, 18], ck); o.RH = lerpP(restR, [74, 18], ck); o.straight = true;
              if (lift > .3) { o.LF = [44, 95]; o.RF = [56, 95]; }
            } else if (p && e > 0) {
              const d = Math.sign(p.x - w.x) || 1;
              o.lx = 1.8 * d; o.hx = 50 + 1.6 * d;
              if (w.act === 'talk') {
                const me = Math.floor((t + (w.seed % 3)) / 1.6) % 2 === (w.seed < p.seed ? 0 : 1);
                const g = Math.sin(t * 7 + w.seed) * .5 + .5;
                if (me) { o.RH = lerpP(restR, [70 + 6 * g, 52 - 8 * g], e); o.face = g > .5 ? 'open' : 'happy'; w.bub = d; }
                else { o.face = 'happy'; o.tilt = 4 * d * e; w.bub = 0; }
              } else if (w.act === 'ball') {
                const phz = ((t + (w.seed < p.seed ? 0 : .7)) % 1.4) / 1.4, near = Math.max(0, 1 - Math.min(phz, 1 - phz) / .25);
                o.LH = lerpP(restL, [32, 30], near * e); o.RH = lerpP(restR, [68, 30], near * e); o.face = near > .5 ? 'open' : 'happy';
              }
            } else if (e > 0) {
              if (w.act === 'wave') { o.RH = lerpP(restR, [76 + Math.sin(t * TAU_ * 2.4) * 6, 16], e); o.thumb = null; o.face = 'happy'; o.ly = -.6; }
              else if (w.act === 'hop') { lift = Math.max(0, Math.sin(it * 6)) * 7 * e; if (lift > .3) { o.LF = [44, 95]; o.RF = [56, 95]; o.face = 'open'; o.LH = lerpP(restL, [28, 24], e); o.RH = lerpP(restR, [72, 24], e); } }
              else {
                const lookK = Math.sin(clamp(it - .5, 0, 99) * 1.3) * w.look;
                if (o.lx == null || Math.abs(o.lx) < .1) { o.lx = lookK * 1.8; o.hx = 50 + lookK * 1.4; }
              }
            }
            const k = w.turnT > 0 ? 1 - Math.ceil(w.turnT / .06) / 3 : 1;
            // in coarse steps, so that the same drawings come back (MEM: each new one is a new picture)
            const q2 = v => Math.round(v / 3) * 3; for (const j of ['LH', 'RH']) if (o[j]) o[j] = o[j].map(q2); for (const j of ['lx', 'hx', 'ly', 'tilt']) if (o[j] != null) o[j] = Math.round(o[j]); lift = q2(lift);
            let body = w.sel ? F.fig(w.color, o, w.seed, lk) : figTurnTo(w.color, o, w.seed, lk, w.dir * 90, 0, k);
            if (lift > .3) body = `<g transform="translate(0,${f1(-lift)})">${body}</g>`;
            // snakkeboble (tre prikker) over den som prater
            if (p && w.act === 'talk' && w.bub && e > 0) body += `<g transform="translate(${50 + w.bub * 6},-8)"><rect x="-13" y="-11" width="26" height="15" rx="7" fill="#fff" opacity=".92"/><path d="M-3,3l-2,6l7,-6z" fill="#fff" opacity=".92"/>${[-6, 0, 6].map((dx, i) => `<circle cx="${dx}" cy="-3.5" r="1.8" fill="#6b5a70" opacity="${(.4 + .6 * (Math.floor(t * 3) % 3 === i)).toFixed(1)}"/>`).join('')}</g>`;
            return deco(body);
          }, lively ? 60 : 200);
          if (p && w.act === 'ball' && e > 0 && w.seed < p.seed && Math.min(w.until, p.until) > .4) balls.push([w, p, t]);
          if (w.sel || cheering) { petPose = cheering && !w.sel ? { name: 'jump', h: Math.max(0, Math.sin(t * 7 + w.seed)) * 6 } : 'sit'; petKey = cheering && !w.sel ? `j${Math.floor(t * 10)}` : 'sit'; }
        }
        place(w, s);
        // kjæledyret går ved siden av (litt bak), sitter når eieren står
        if (w.f.pet && typeof F.pet === 'function' && petPose) {
          const ps = s * .6, px = w.x - w.dir * 33 * s, py = w.y + 3;
          const tr = `translate(${f1(px - 50 * ps)},${f1(py - 96 * ps)}) scale(${f1(ps * 1000) / 1000})`;
          if (tr !== w.trP) { w.trP = tr; w.gp.setAttribute('transform', tr); }
          if (night) petKey += artV;
          if (petKey !== w.petKey) { w.petKey = petKey; try { w.gp.innerHTML = lit(F.pet(w.f.pet.kind, typeof petPose === 'string' ? petPose : { ...petPose }, w.f.id | 0)); } catch (er) { w.gp.innerHTML = ''; } }
        }
      }
      // ballen mellom to som leker (eget lite lag per felt)
      let bB = '', bF = '';
      for (const [a, b, tt] of balls) {
        const phz = (tt % 1.4) / 1.4, fwd = phz < .5, u = fwd ? phz * 2 : (phz - .5) * 2;
        const A_ = fwd ? a : b, Bw = fwd ? b : a, sa = scaleAt(A_), sb = scaleAt(Bw);
        const x = lerp(A_.x, Bw.x, u), y = lerp(A_.y - 70 * sa, Bw.y - 70 * sb, u) - Math.sin(Math.PI * u) * 34;
        const c = `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(5 * lerp(sa, sb, u))}" fill="#ef476f" stroke="#fff" stroke-width="1.2"/>`;
        if (a.band === 'f') bF += c; else bB += c;
      }
      if (bB || oB.firstChild) oB.innerHTML = bB;
      if (bF || oF.firstChild) oF.innerHTML = bF;
    }, scope);
  }
  function partyDeco(L) {
    const W = L.W || 640;
    if (T3.townReady()) { const a = T3.party(W, FRONT); if (a) return a; }
    let s = '<g class="party-deco" aria-hidden="true">';
    for (let x = 0; x < W; x += 230) s += buntingArc(x, Math.min(W, x + 230), 14 + (x / 230 % 2) * 10, 16);
    // lykter langs promenaden
    for (let x = 60, i = 0; x < W - 30; x += 120, i++) {
      const y = FRONT - 120 + (i % 2) * 8, c = COLOR_HEX[(i * 2 + 1) % 6];
      s += `<g transform="translate(${x} ${y})"><path d="M0,-18v8" stroke="#4a2f52" stroke-width="1.2"/><rect x="-7" y="-10" width="14" height="18" rx="6" fill="${c}" stroke="#4a2f52" stroke-width="1.2"/><rect x="-4" y="-7" width="8" height="12" rx="3.5" fill="#fff6c8" class="pl-glow" style="--i:${i % 5}"/><path d="M-4,-11h8M-3,8h6" stroke="#4a2f52" stroke-width="1.6" stroke-linecap="round"/></g>`;
    }
    // fyrverkeri over hustakene
    for (let x = 120, k = 0; x < W - 60; x += 260, k++) {
      const y = 40 + (k % 3) * 18, col = COLOR_HEX[(k * 2 + 3) % 6];
      s += `<g transform="translate(${x} ${y})"><g class="fw pfw" style="--i:${k % 3}">${Array.from({ length: 12 }, (_, j) => { const a = j / 12 * TAU_; return `<path d="M${f1(Math.cos(a) * 5)},${f1(Math.sin(a) * 5)}L${f1(Math.cos(a) * 22)},${f1(Math.sin(a) * 22)}" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`; }).join('')}<circle r="3.4" fill="#fff6dd"/></g></g>`;
    }
    return s + '</g>';
  }
  // banneret med din figur (din hette og bursdagskrone), Rollos innrømmelse, en liten fanfare og jubel
  function townParty(scope, pan) {
    const wrap = $(scope, '.town-wrap'); if (!wrap || wrap.querySelector('.party-ribbon')) return;
    let rollo = '';
    try { rollo = deps.lines?.extraLine?.('playerBdayRollo', hash(+today().replace(/\D/g, ''))) || deps.lines?.birthdayLine?.('Ringmaster Rollo') || ''; } catch (e) { rollo = ''; }
    if (!rollo || typeof rollo !== 'string') rollo = 'Fine. FINE. Today the record is yours. Happy birthday!';
    const me = look(); me.outfit = { ...me.outfit, head: 'bdcrown' };
    const el = document.createElement('div'); el.className = 'party-ribbon'; el.setAttribute('role', 'status');
    el.innerHTML = `<svg class="pr-me" viewBox="0 -24 100 124" aria-hidden="true">${F.fig(1, { face: 'open', RH: [78, 14], LH: [22, 14], thumb: null, shadow: false }, 9, me)}</svg>
      <div class="pr-txt"><b>Happy birthday!</b><small>The whole town is partying for you today.</small>
      <p class="pr-rollo">${whoFace('Ringmaster Rollo')}<span>“${esc(rollo)}”</span></p></div>`;
    wrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    $(scope, '.town-tip')?.remove();
    scope.data.cheerUntil = performance.now() / 1000 + 3.2;
    // B2: audio.birthday() spiller sangen i riktig toneart – én gang per økt i byen, ellers en kort fanfare
    if (A.birthday && !townParty.sung) { townParty.sung = true; snd('birthday'); later(scope, () => snd('cheer', 3), 4200); }
    else { snd('chest'); later(scope, () => snd('win'), 450); later(scope, () => snd('cheer', 3), 900); }
    later(scope, () => { el.classList.add('small'); }, 5200);
    el.addEventListener('click', () => el.classList.toggle('small'));
    announce('Happy birthday! The whole town is partying for you today.');
  }
  // Byfoto: absolutt alle reddede figurer stiller opp på ett bilde. Tegnes på et lerret (det kan være titusenvis):
  // hver eneste reddet figur får sin plass i flokken (data.totalRescued), de siste byfolkene med navn står foran, og
  // vennene fra Albumet er æresgjester. Flokken stiller seg opp bakfra, «Say cheese!», blits – ferdig bilde.
  const PHOTO_SVG = '<svg data-ic="camera" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="19" height="13" rx="3" fill="#7ad0ff" stroke="currentColor" stroke-width="1.8"/><path d="M8 7l1.6-2.6h4.8L16 7" fill="#7ad0ff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13.4" r="3.8" fill="#fff" stroke="currentColor" stroke-width="1.8"/><circle cx="18" cy="9.8" r="1" fill="currentColor"/></svg>';
  function townPhoto(scope) {
    const total = data.totalRescued | 0;
    if (!total) return;
    let sh = $(scope, '.photo-sheet');
    if (!sh) {
      sh = document.createElement('div'); sh.className = 'sheet photo-sheet'; sh.hidden = true;
      sh.innerHTML = `<div class="sheet-card photo-card" role="dialog" aria-modal="true" aria-label="Town photo">
        <div class="m8-ptop"><h3>Town photo</h3><p class="photo-sub" aria-live="polite"></p></div>
        <div class="m8-shot"><div class="m8-photo"><div class="photo-frame"><canvas class="photo-cv" role="img" tabindex="0"></canvas><p class="photo-cheese" hidden>Say cheese!</p><div class="photo-flash"></div>
          <p class="m8-tag" hidden></p></div>
          <p class="m8-print"></p></div></div>
        <div class="m8-pside"><div class="m8-ptools"><button type="button" class="m8-find" data-act="photo-find" hidden>${FIND_SVG}<span>Find me</span></button>
          <button type="button" data-z="out" aria-label="Zoom out" disabled>−</button><button type="button" data-z="in" aria-label="Zoom in">+</button></div><p class="photo-cap"></p><div class="m8-wall"></div></div>
        <div class="photo-btns"><button class="btn" data-act="photo-again">Again!</button><button class="btn go" data-act="photo-close">Close</button></div></div>`;
      scope.el.appendChild(sh);
      const card = sh.querySelector('.photo-card'), tag = sh.querySelector('.m8-tag'), zIn = sh.querySelector('[data-z=in]'), zOut = sh.querySelector('[data-z=out]');
      sh._photo = createPhoto(sh.querySelector('.photo-cv'), {
        reduced, onDrag: dy => { card.scrollTop -= dy; },
        onView: v => {
          zOut.disabled = v.z <= 1.01;zIn.disabled = v.z >= v.zMax * .98;
          const m = v.mark, fr = tag.parentElement, on = !!m && m.s > 40 && m.x > 0 && m.x < fr.clientWidth && m.y > -m.s && m.y < fr.clientHeight;
          tag.hidden = !on; if (!on) return;
          if (tag._who !== m.w) { tag._who = m.w; tag.innerHTML = `<b>${esc(m.w.name)}</b>${m.w.where ? `<small>${esc(m.w.where)}</small>` : ''}`; }
          const w = tag.offsetWidth, tx = clamp(m.x - w / 2, 4, Math.max(4, fr.clientWidth - w - 4));
          tag.style.setProperty('--ax', `${f1(clamp(m.x - tx, 14, w - 14))}px`); tag.style.transform = `translate(${f1(tx)}px,${f1(Math.max(4, m.y - tag.offsetHeight - 10))}px)`;
        },
      });
      const sc = sheetCtl(scope, sh, { initial: '[data-act=photo-close]', onClose: () => { sh._run = (sh._run | 0) + 1; sh._photo.stop(); } });
      sh._ctl = sc;
      zIn.addEventListener('click', () => sh._photo.zoomBy(2)); zOut.addEventListener('click', () => sh._photo.zoomBy(.5));
      sh.querySelector('[data-act=photo-find]').addEventListener('click', () => { const w = sh._photo.find(); if (!w) return; announce(`${w.name}. ${w.where || ''}`); try { A.babble?.(w.f || { rare: w.rare?.id, color: w.rare?.color | 0, id: 7 }, w.name); } catch (e) {} });
      sh.querySelector('[data-act=photo-close]').addEventListener('click', () => sc.close());
      // Again: the next formation (rainbow, heart, star), always with everyone
      sh.querySelector('[data-act=photo-again]').addEventListener('click', () => { sh._count = 0; sh._form = (sh._form | 0) + 1; shoot(sh, scope); });
      sh.addEventListener('click', e => { if (e.target === sh) sc.close(); });
      // rotation / resize: the same picture, laid out again for the new frame
      let rt = 0, vw = innerWidth, vh = innerHeight;
      const onR = () => { clearTimeout(rt); rt = setTimeout(() => { if (K.cur !== scope || !sc.isOpen || (innerWidth === vw && Math.abs(innerHeight - vh) < 90)) return; vw = innerWidth; vh = innerHeight; shoot(sh, scope, { quick: true }); }, 220); };
      addEventListener('resize', onR); scope.cleanups.push(() => { clearTimeout(rt); removeEventListener('resize', onR); sh._photo.destroy(); if (sh._cast?.bg?.url) URL.revokeObjectURL(sh._cast.bg.url); sh._cast = null; setTimeout(() => { if (K.cur?.name !== 'game') releaseTiles(); }, 600); });
      sh._sync = () => { vw = innerWidth; vh = innerHeight; };
    }
    sh._count = 0; sh._sync(); sh._ctl.open();
    shoot(sh, scope);
  }
  const FIND_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  const svgImg = async (markup, vb = '0 -14 100 114', w = 200, h = 228) => { try { markup = await sprInline(markup); } catch (e) { console.warn(e); } return new Promise(res => {
    const img = new Image();
    img.onload = () => res(img); img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${Math.round(w)}" height="${Math.round(h)}">${markup}</svg>`);
  }); };
  // a figure for the photo, painted straight from its drawing (LOAD: as an SVG picture every sprite had to be packed into the text first)
  async function figImg(str) {
    try {
      const l0 = compile(str); if (!l0) return svgImg(str);
      await openSprites(pictures(l0).filter(o => !cutReady(o)).map(o => o.q), 4000); const l = compile(str); if (!l) return svgImg(str);
      return { paint(c, x, y, w) { const W = Math.ceil(w), k = document.createElement('canvas'); k.width = W; k.height = Math.ceil(w * 1.14); paint(k.getContext('2d'), l, w / 100, 0, -14); c.drawImage(k, x, y); k.width = k.height = 0; } };
    } catch (e) { return svgImg(str); }
  }
  // pass8 C2: layout, drawing and zoom live in photo.js; here only who is in it, the show around it and the photo wall
  async function shoot(sh, scope, o = {}) {
    const run = (sh._run = (sh._run | 0) + 1);
    const alive = () => sh._run === run && K.cur === scope && sh._ctl.isOpen;
    const total = data.totalRescued | 0, count = Math.min(total, sh._count || total);
    const viewer = sh._photo, cv = sh.querySelector('.photo-cv'), frame = sh.querySelector('.photo-frame'), q = s => sh.querySelector(s);
    const sub = q('.photo-sub'), cap = q('.photo-cap'), cheese = q('.photo-cheese'), again = q('[data-act=photo-again]');
    const quick = !!o.quick || reduced();                     // quick: same picture again after a rotation, no show
    sub.textContent = quick ? '' : 'Everyone, gather round…'; cheese.hidden = true; again.disabled = true; sh._busy = true; sh.classList.remove('ready');
    frame.classList.remove('flash'); cv.dataset.drawn = '';
    const u = await photoCast(sh, count, o.colors); if (!alive()) return;
    // the frame decides the size: the whole picture always fits, in portrait, landscape and after a rotation
    const [W, H] = photoSize(sh, count);
    q('.m8-print').innerHTML = `<b>Our town</b><span>${fmt(count)} rescued · ${esc(shortDate(today()))}</span>`;
    cv.setAttribute('aria-label', `Town photo: all ${fmt(count)} rescued figures together. Plus and minus zoom, the arrow keys look around.`);
    const res = await viewer.shoot({ count, W, H, colors: u.colors, images: u.images, frontIds: u.frontIds, frontNames: u.frontNames, frontWho: u.frontWho, named: u.named, bg: u.bg,
      formation: PHOTO_FORMS[(sh._form | 0) % PHOTO_FORMS.length], seed: (count * 7919 + 13 + (sh._form | 0) * 101) >>> 0, animate: !quick });
    if (!res || !alive()) return;
    if (!quick) {
      sub.textContent = 'Everyone’s here!'; cheese.hidden = false; snd('hei', 0);
      await new Promise(r => later(scope, r, 900)); if (!alive()) return;
      cheese.hidden = true; frame.classList.add('flash'); snd('snap'); vibrate(12);
    }
    cv.dataset.drawn = String(res.drawn); cv.dataset.rescued = String(count);
    if (!o.quick) snd('cheer', 2);
    sub.textContent = count === 1 ? 'Your very first rescue!' : count === total ? `All ${fmt(count)} rescued figures – every single one!` : `The day you reached ${fmt(count)} – everyone’s here!`;
    const names = u.frontNames.filter(Boolean);
    cap.innerHTML = names.length ? `Front row: <b>${names.slice(0, 5).map(esc).join(', ')}</b>${names.length > 5 ? ` and ${names.length - 5} more` : ''}.` : '';
    again.disabled = false; sh._busy = false; sh.classList.add('ready'); q('[data-act=photo-find]').hidden = !viewer.canFind;
    photoWall(sh, scope, run);
  }
  const STAGE_SVG = '<svg data-ic="stage" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v3H3z" fill="#fff6ea"/><path d="M4 7c0 5-.4 8-1 11h4c1.600-3 2-7 2-11zM20 7c0 5 .4 8 1 11h-4c-1.600-3-2-7-2-11z" fill="#fff6ea"/><path d="M2 18.500h20V21H2z" fill="#fff6ea"/><path d="M12 9.500l1 2.100 2.300.3-1.700 1.600.4 2.300-2-1.100-2 1.100.4-2.300-1.700-1.600 2.300-.3z" fill="#ffd35c"/></svg>';
  const PHOTO_FORMS =['rainbow', 'heart', 'star'];
  const PHOTO_MARKS = [100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 200000];
  // the free room for the picture inside the sheet, and its size: small groups wide, big crowds tall
  function photoSize(sh, count) {
    const col = sh.querySelector('.m8-shot'), fr = sh.querySelector('.photo-frame'), side = innerWidth > innerHeight && innerHeight <= 600;
    const maxH = side ? innerHeight - 84 : Math.max(230, Math.min(innerHeight - 330, 620)), maxW = Math.max(220, Math.floor(col.clientWidth) - 14);
    const asp = side || maxW > 560 ? .62 : photoAspect(count);
    const H = Math.round(Math.min(maxH, maxW * asp)), W = maxW;
    fr.style.width = `${W}px`; fr.style.height = `${H}px`;
    return [W, H];
  }
  // draw once to see which sprite packs are needed, and wait for them (at most 8 s: then the drawn figures step in)
  async function packsFor(draws) {
    for (const end = performance.now() + 8000; performance.now() < end;) { const m = packMisses(); for (const d of draws) d(); if (packMisses() === m) return; await new Promise(r => setTimeout(r, 120)); }
  }
  // who is in the picture: the newest named residents and the Album friends in front, the other named residents in the crowd,
  // everyone else by hood colour. Together exactly `count` figures (Album friends were rescued too, so they count as well).
  async function photoCast(sh, count, share) {
    const roster = (Array.isArray(data.roster) ? data.roster : []).filter(f => f && !f.rare && !f.pip).slice().reverse();
    const guests = albumKnown().slice(0, 12);
    const nFront = Math.min(12, roster.length, count), nGuest = Math.min(guests.length, Math.max(0, count - nFront));
    const who = f => ({ name: f.name ? (f.nick ? `${f.name} ${f.nick}` : f.name) : 'A rescued friend', where: f.where || (f.levelName ? `Rescued in ${f.levelName}` : ''), f });
    const people = Array.from({ length: 6 }, (_, c) => Math.max(0, data.people?.[c] | 0)), sum = people.reduce((a, b) => a + b, 0);
    const want = count - nFront - nGuest;
    const colors = people.map(p => (sum ? Math.floor(p * count / Math.max(sum, 1)) : 0));
    const guestCol = r => (Number.isFinite(+r.color) && r.color >= 0 ? (r.color | 0) % 6 : nameHash(r.id) % 6);
    for (const c of [...roster.slice(0, nFront).map(f => (f.color | 0) % 6), ...guests.slice(0, nGuest).map(guestCol)]) if (colors[c] > 0) colors[c]--;
    // rounding: hand out or take back one at a time until the crowd is exactly the rest
    let have = colors.reduce((a, b) => a + b, 0), c = 0;
    const real = sum ? people.map((p, i) => i).filter(i => people[i] > 0) : [0, 1, 2, 3, 4, 5];
    while (have < want) { colors[real[c++ % real.length]]++; have++; }
    while (have > want) { const i = c++ % 6; if (colors[i] > 0) { colors[i]--; have--; } }
    const base = VARIANTS * 6;
    if (!sh._cast) {
      const hoods = S.unlockedHoods ? S.unlockedHoods(data) : ['bear'], P = [{}, { RH: [76, 16], thumb: null }, {}, { LH: [24, 16], thumb: null }, { RH: [74, 14], LH: [26, 14], thumb: null, face: 'open' }, {}];
      const draw = [];                                        // pass9: everyone in the rendered look, each with a soft shadow on the square
      for (let col = 0; col < 6; col++) for (let v = 0; v < VARIANTS; v++) draw.push(() => F.fig(col, { face: 'happy', shadow: false, ...P[v] }, 37 * col + 11 * v + 5, { hood: hoods[(v + col) % hoods.length] || 'bear' }));
      roster.forEach((f, i) => draw.push(() => folkFig(f, i % 3 === 1 ? { face: 'happy', shadow: false, RH: [76, 16], thumb: null } : { face: 'happy', shadow: false })));
      guests.forEach((r, i) => draw.push(() => rareFig(r, i % 2 ? { shadow: false, RH: [76, 16], thumb: null } : { shadow: false }, 7 + i)));
      await packsFor([...draw, () => needPack('photo')]);
      const shade = '<ellipse cx="50" cy="96" rx="25" ry="4" fill="#4a2a3e" opacity=".16"/><ellipse cx="50" cy="96" rx="17" ry="2.6" fill="#4a2a3e" opacity=".26"/>';
      const L = draw.map(d => figImg(shade + d()));
      sh._cast = { images: await Promise.all(L), bg: await photoTown() };
    }
    // residents and friends mixed in the front row; friends spread between the residents
    const fr = [...roster.slice(0, nFront).map((f, i) => ({ id: base + i, name: f.name || '', who: who(f), k: (i + .5) / Math.max(1, nFront) })),
      ...guests.slice(0, nGuest).map((r, i) => ({ id: base + roster.length + i, name: r.name, who: { name: r.name, where: r.title || 'Rare friend', rare: r }, k: (i + .4) / Math.max(1, nGuest) }))].sort((a, b) => a.k - b.k);
    return { ...sh._cast, colors, frontIds: fr.map(x => x.id), frontNames: fr.map(x => x.name), frontWho: fr.map(x => x.who),
      named: roster.slice(nFront).map((f, i) => ({ color: (f.color | 0) % 6, id: base + nFront + i, who: who(f) })) };
  }
  // the player's own town on the hill behind them (built houses only), as one picture
  async function photoTown() {
    const inf = townInfo(), kinds = inf.built.map(id => kindOf(inf.projects.find(p => p.id === id))).filter(k => k !== 'generic');
    const tall = ['ferris', 'circus', 'balloon', 'houses', 'stage', 'carousel', 'bakery', 'bandstand', 'fountain'].filter(k => kinds.includes(k)).slice(0, 7);
    const L = tall.length ? tall : ['cottage', 'cottage', 'cottage'], order = []; L.forEach((k, i) => (i % 2 ? order.push(k) : order.unshift(k)));
    const day = T3.asDay || (f => f()), draw = () => day(() => { let x = 0, s = ''; order.forEach((k, i) => { const b = KIND_BOX[k] || KIND_BOX.generic; s += projArt(k, x - b[0], 200, { id: `c${i}` }); x += b[2] + 14; }); return [x, s]; });
    await packsFor([() => needPack('town'), draw]);
    const [x, s] = draw();
    const css = '.win{fill:#fff6c2}.water{fill:#7fd0ff}.leaf{fill:#3f9a52}.smoke circle{fill:#ffffffcc}.bulb{fill:#fff3c4}.drop{fill:#bfe6ff;opacity:0}.lamp-glow{opacity:0}text{display:none}';
    const w = Math.max(200, x);
    if (T3.townReady()) { const b = await stillPic(`${townDefs}${s}`, w, 206, Math.min(2, 1400 / w)); if (b) { const u = URL.createObjectURL(b), i = new Image(); const ok = await new Promise(r => { i.onload = () => r(true); i.onerror = () => r(false); i.src = u; }); if (ok) return { img: i, w, h: 206, k: 1, url: u }; } }
    const img = await svgImg(`<style>${css}</style>${townDefs}${s}`, `0 0 ${w} 206`, Math.min(1600, w), Math.min(1600, w) * 206 / w);
    return img ? { img, w, h: 206, k: 1 } : null;
  }
  // photo wall: a small framed photo for every milestone reached. Drawn from the numbers when needed (nothing is stored),
  // and here too everyone is in the picture. Tap one to see it large.
  async function photoWall(sh, scope, run) {
    const total = data.totalRescued | 0, got = PHOTO_MARKS.filter(m => m <= total), next = PHOTO_MARKS.find(m => m > total), box = sh.querySelector('.m8-wall');
    if (!got.length) { box.innerHTML = next ? `<p>First photo for the wall at <b>${fmt(next)}</b> rescued.</p>` : ''; return; }
    if (box.dataset.for !== String(total)) {
      box.dataset.for = String(total);
      box.innerHTML = `<h4>Photo wall</h4><ul>${[...got].reverse().map(m => `<li><button type="button" data-mark="${m}" aria-label="Photo at ${fmt(m)} rescued"><canvas width="192" height="144"></canvas><span>${fmt(m)}</span></button></li>`).join('')}${next ? `<li class="next" aria-label="Next photo at ${fmt(next)}"><i></i><span>${fmt(next)}</span></li>` : ''}</ul>`;
      for (const b of box.querySelectorAll('[data-mark]')) b.addEventListener('click', () => { if (sh._busy) return; sh._count = +b.dataset.mark; sh._form = 0; sh.querySelector('.photo-card').scrollTo?.({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); shoot(sh, scope, { quick: true }); });
    }
    const on = () => sh._run === run && K.cur === scope && sh._ctl.isOpen;
    for (const b of box.querySelectorAll('[data-mark]')) {
      const c = b.querySelector('canvas'), m = +b.dataset.mark; if (c.dataset.drawn) continue;
      await new Promise(r => later(scope, r, 60)); if (!on()) return;
      const u = await photoCast(sh, m); if (!on()) return;
      const r = await drawThumb(c, { ...u, count: m, seed: m * 7919 + 13, atlas: sh._photo.atlas }, on); if (r) c.dataset.drawn = String(r);
    }
  }
  function folkFig(f, pose = {}, lk) { return F.fig(f.color | 0, pose, 100 + ((Math.abs(f.id | 0) * 13) % 900), lk || folkLook(f, S.unlockedHoods(data))); }
  const shortWhere = f => String(f.where || '').replace(/^Rescued in /, '').replace(/!$/, '');
  // pass6 C2: hvor mange ganger denne vennen er reddet (A: returningFriend/recordReturn – feltnavn feature-detect)
  const rescuedTimes = f => { if (!f) return 1; const n = f.timesRescued ?? f.rescues ?? f.rescued ?? f.times; if (n != null) return Math.max(1, n | 0); return 1 + Math.max(0, (f.returns ?? f.returned ?? 0) | 0); };
  const MINI_BALLOON = '<path d="M0,0 q-2,10 2,20" stroke="#6b5a70" stroke-width="1.2" fill="none"/><ellipse cx="0" cy="-8" rx="7" ry="8.5" fill="#ef476f" stroke="#a42c4e" stroke-width="1.4"/><ellipse cx="-2.4" cy="-11" rx="2" ry="2.6" fill="#fff" opacity=".6"/>';

  // ── pass 5 wave 2: ballonghavn, pynt og suvenirboden ──
  function balloonPort(x, y) {
    return `<g class="bport"><rect x="${x - 40}" y="${y - 16}" width="80" height="16" rx="3" fill="#a86c3c"/><rect x="${x - 44}" y="${y - 20}" width="88" height="6" rx="3" fill="#c98b4b"/>
      <path d="M${x - 34},${y - 20}v-26M${x + 34},${y - 20}v-26" stroke="#6b4226" stroke-width="4" stroke-linecap="round"/><path d="M${x - 34},${y - 46}l-10,6h20zM${x + 34},${y - 46}l-10,6h20z" fill="#ef476f"/>
      <path d="M${x - 6},${y - 20} Q${x - 10},${y - 34} ${x - 6},${y - 46} M${x + 6},${y - 20} Q${x + 10},${y - 34} ${x + 6},${y - 46}" stroke="#6b5a70" stroke-width="1.4" fill="none"/>
      ${balloon(x, y - 46)}</g>`;
  }
  function statue(x, y) {
    const fig = F.fig(0, { face: 'happy', RH: [76, 16], LH: [37, 74], thumb: null, shadow: false }, 5, { hood: data.hood || 'bear' });
    return `<g class="statue"><rect x="${x - 30}" y="${y - 36}" width="60" height="36" rx="4" fill="#b9b2a8" stroke="#8b847a" stroke-width="2.5"/>
      <rect x="${x - 34}" y="${y - 42}" width="68" height="9" rx="3" fill="#cfc8be" stroke="#8b847a" stroke-width="2"/>
      <rect x="${x - 20}" y="${y - 26}" width="40" height="13" rx="3" fill="#e8c35a"/><text x="${x}" y="${y - 16}" text-anchor="middle" class="statue-t">HERO</text>
      <g transform="translate(${x - 31},${y - 101}) scale(.62)" filter="url(#tstone)">${fig}</g></g>`;
  }
  function pond(x, y) {
    let ducks = '';
    const duck = (dx, dir, i) => {
      if (typeof F.pet === 'function') { try { return `<g transform="translate(${x + dx - 15},${y - 41}) scale(.3)"><g class="pduck" style="--i:${i}">${F.pet('duck', { name: 'stand', view: 'side', dir }, 7 + i)}</g></g>`; } catch (e) {} }
      return `<g class="pduck" style="--i:${i}"><ellipse cx="${x + dx}" cy="${y - 10}" rx="9" ry="5.5" fill="#ffd84a"/><circle cx="${x + dx + dir * 7}" cy="${y - 16}" r="4" fill="#ffd84a"/><path d="M${x + dx + dir * 10},${y - 16}l${dir * 5},1l${-dir * 5},2z" fill="#ff9a2e"/></g>`;
    };
    ducks = duck(-26, 1, 0) + duck(22, -1, 1);
    return `<g class="pond"><ellipse cx="${x}" cy="${y - 12}" rx="80" ry="22" fill="#8a6a4a" opacity=".35"/><ellipse cx="${x}" cy="${y - 13}" rx="74" ry="18" class="water"/>
      <path d="M${x - 40},${y - 16} q8,-3 16,0 M${x + 8},${y - 8} q10,-3 20,0" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M${x + 62},${y - 14}v-26M${x + 68},${y - 12}v-20M${x - 66},${y - 12}v-22" stroke="#3f8a4a" stroke-width="3" stroke-linecap="round"/><ellipse cx="${x + 62}" cy="${y - 40}" rx="3" ry="7" fill="#8a5a3b"/>${ducks}</g>`;
  }
  function clockTower(x, y) {
    return `<g class="clock"><rect x="${x - 24}" y="${y - 140}" width="48" height="140" rx="3" fill="#e9c9a0" stroke="#b08860" stroke-width="2.5"/>
      <path d="M${x - 30},${y - 138}L${x},${y - 184}L${x + 30},${y - 138}Z" fill="#4a6fb0" stroke="#33508a" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y - 110}" r="18" fill="#fff6ea" stroke="#6b4226" stroke-width="3"/>
      <path class="hand-h" style="transform-origin:${x}px ${y - 110}px" d="M${x},${y - 110}v-10" stroke="#4a2f52" stroke-width="3" stroke-linecap="round"/>
      <path class="hand-m" style="transform-origin:${x}px ${y - 110}px" d="M${x},${y - 110}h13" stroke="#4a2f52" stroke-width="2" stroke-linecap="round"/>
      <rect x="${x - 10}" y="${y - 70}" width="20" height="24" rx="10" class="win"/><rect x="${x - 10}" y="${y - 30}" width="20" height="30" rx="4" fill="#6b4226"/></g>`;
  }
  function fireworkTower(x, y) {
    let bursts = '';
    for (let i = 0; i < 3; i++) {
      const bx = x + [-40, 30, -6][i], by = y - [214, 196, 236][i], col = COLOR_HEX[(i * 2 + 1) % 6];
      bursts += `<g class="fw" style="--i:${i};transform-origin:${bx}px ${by}px">${Array.from({ length: 8 }, (_, k) => { const a = k / 8 * TAU_; return `<path d="M${f1(bx + Math.cos(a) * 6)},${f1(by + Math.sin(a) * 6)}L${f1(bx + Math.cos(a) * 18)},${f1(by + Math.sin(a) * 18)}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`; }).join('')}<circle cx="${bx}" cy="${by}" r="3" fill="#fff6c8"/></g>`;
    }
    return `<g class="fwtower"><path d="M${x - 24},${y}L${x - 8},${y - 130}M${x + 24},${y}L${x + 8},${y - 130}M${x - 20},${y - 40}h40M${x - 15},${y - 84}h30M${x - 22},${y - 4}L${x + 14},${y - 80}M${x + 22},${y - 4}L${x - 14},${y - 80}" stroke="#7a5a86" stroke-width="4" stroke-linecap="round"/>
      <rect x="${x - 14}" y="${y - 140}" width="28" height="12" rx="3" fill="#a86c3c"/>
      <path d="M${x - 8},${y - 140}v-22l8,-12l8,12v22z" fill="#ef476f" stroke="#a42c4e" stroke-width="2" stroke-linejoin="round"/><path d="M${x - 8},${y - 150}h16" stroke="#fff6ea" stroke-width="3"/>${bursts}</g>`;
  }
  function treehouse(x, y) {
    return `<g class="treehouse"><path d="M${x - 10},${y}C${x - 6},${y - 60} ${x - 14},${y - 90} ${x - 4},${y - 120}h12C${x + 14},${y - 90} ${x + 8},${y - 60} ${x + 12},${y}z" fill="#8a5a3b" stroke="#5e3a22" stroke-width="2.5"/>
      <circle cx="${x - 40}" cy="${y - 124}" r="34" class="leaf"/><circle cx="${x + 38}" cy="${y - 128}" r="32" class="leaf"/><circle cx="${x}" cy="${y - 148}" r="34" class="leaf"/>
      <rect x="${x - 40}" y="${y - 98}" width="80" height="8" rx="3" fill="#a86c3c"/>
      <rect x="${x - 30}" y="${y - 134}" width="52" height="36" rx="3" fill="#f4a72c" stroke="#b8741a" stroke-width="2"/><path d="M${x - 36},${y - 132}L${x - 4},${y - 160}L${x + 28},${y - 132}Z" fill="#ef476f" stroke="#a42c4e" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="${x - 20}" y="${y - 126}" width="14" height="13" rx="2" class="win"/><rect x="${x + 2}" y="${y - 124}" width="12" height="26" rx="2" fill="#6b4226"/>
      <path d="M${x + 30},${y - 92}v80M${x + 42},${y - 92}v80${[0, 1, 2, 3, 4].map(i => `M${x + 30},${y - 80 + i * 16}h12`).join('')}" stroke="#c98b4b" stroke-width="2.4"/></g>`;
  }
  function gagArt(kind, x, y) {
    if (kind === 'bandstand') {           // Granny's giant cosy jumper on the roof, with Bun's bun in the pocket
      const st = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3.4" stroke-dasharray="4 2.4"/>`;
      return `<g class="gag"><path d="M${x - 62},${y - 68} Q${x - 60},${y - 78} ${x - 44},${y - 88} Q${x - 22},${y - 104} ${x - 12},${y - 105} h24 Q${x + 22},${y - 104} ${x + 44},${y - 88} Q${x + 60},${y - 78} ${x + 62},${y - 68} l-9,4 h-106Z" fill="#9a5cf0" stroke="#7b46c4" stroke-width="2.4" stroke-linejoin="round"/>
        ${st(`M${x - 40},${y - 87} Q${x},${y - 98} ${x + 40},${y - 87}`, '#ffd35c')}${st(`M${x - 53},${y - 77} Q${x},${y - 88} ${x + 53},${y - 77}`, '#ffb3c7')}
        <path d="M${x - 54},${y - 66} h108" stroke="#7b46c4" stroke-width="6" stroke-dasharray="3 2"/>
        <rect x="${x - 13}" y="${y - 108}" width="26" height="8" rx="4" fill="#c49bff" stroke="#7b46c4" stroke-width="1.8"/>
        <ellipse cx="${x + 26}" cy="${y - 80}" rx="8" ry="6" fill="#d98a3c" stroke="#a8602a" stroke-width="1.4"/><path d="M${x + 21},${y - 83}q5,-3 10,0" stroke="#ffe2b0" stroke-width="1.6" fill="none"/>
        <path d="M${x + 15},${y - 79}h22v7q-11,6 -22,0z" fill="#8a55d8" stroke="#6a3aac" stroke-width="1.8" stroke-linejoin="round"/></g>`;
    }
    if (kind === 'bakery') {              // Tilly's Grand Slide: from the roof, one loop, and down to the street
      const p = `M${x + 26},${y - 86} C${x + 48},${y - 82} ${x + 74},${y - 74} ${x + 70},${y - 52} C${x + 66},${y - 36} ${x + 42},${y - 42} ${x + 48},${y - 58} C${x + 54},${y - 72} ${x + 76},${y - 52} ${x + 72},${y - 30} Q${x + 70},${y - 6} ${x + 92},${y - 4}`;
      return `<g class="gag"><path d="M${x + 58},${y}V${y - 70}M${x + 76},${y}V${y - 60}" stroke="#8a6a4a" stroke-width="3" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#1f7fd0" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="#6cc4ff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M${x + 22},${y - 90}v-16" stroke="#4a2f52" stroke-width="2"/><path d="M${x + 22},${y - 106}l13,4 -13,5z" fill="#f4c430"/></g>`;
    }
    if (kind === 'bridge') {              // Lou's lantern for the missing star, hung in the middle of the bridge
      let st = ''; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU_ - TAU_ / 4, r = i % 2 ? 4.4 : 10; st += `${i ? 'L' : 'M'}${f1(x + Math.cos(a) * r)},${f1(y - 111 + Math.sin(a) * r)}`; }
      return `<g class="gag"><path d="M${x},${y - 50}V${y - 128}" stroke="#4a2f52" stroke-width="3.4" stroke-linecap="round"/><circle class="lamp-glow gag-glow" cx="${x}" cy="${y - 111}" r="22"/><rect x="${x - 13}" y="${y - 125}" width="26" height="28" rx="8" fill="#fff6c8" stroke="#4a2f52" stroke-width="2.4"/><path d="${st}Z" fill="#f4a72c" stroke="#c97a12" stroke-width="1.2" stroke-linejoin="round"/><path d="M${x - 10},${y - 125}h20l-5,-6h-10z" fill="#4a2f52"/></g>`;
    }
    return '';
  }
  function lampPost(x, y) {
    return `<g class="lamp"><path d="M${x},${y}v-76" stroke="#4a2f52" stroke-width="4" stroke-linecap="round"/><ellipse cx="${x}" cy="${y}" rx="8" ry="3" fill="#4a2f52"/>
      <circle class="lamp-glow" cx="${x}" cy="${y - 84}" r="13"/><rect x="${x - 7}" y="${y - 92}" width="14" height="16" rx="4" fill="#fff3a8" stroke="#4a2f52" stroke-width="2.4"/><path d="M${x - 9},${y - 92}h18l-4,-6h-10z" fill="#4a2f52"/></g>`;
  }
  function bench(x, y) {
    return `<g class="bench"><rect x="${x - 34}" y="${y - 34}" width="68" height="8" rx="3" fill="#c98b4b"/><rect x="${x - 34}" y="${y - 22}" width="68" height="7" rx="3" fill="#a86c3c"/>
      <path d="M${x - 28},${y - 15}v15M${x + 28},${y - 15}v15M${x - 28},${y - 26}v11M${x + 28},${y - 26}v11" stroke="#4a2f52" stroke-width="4" stroke-linecap="round"/></g>`;
  }
  function buntingArc(x0, x1, y, sag = 18) {
    const n = Math.max(5, Math.round((x1 - x0) / 20)), m = (x0 + x1) / 2;
    let fl = '';
    for (let i = 0; i < n; i++) {
      const k = (i + .5) / n, fx = x0 + k * (x1 - x0), fy = y + Math.sin(Math.PI * k) * sag;
      fl += `<path class="flag" style="--i:${i}" d="M${f1(fx - 7)},${f1(fy)}L${f1(fx + 7)},${f1(fy)}L${f1(fx)},${f1(fy + 13)}Z" fill="${COLOR_HEX[i % 6]}"/>`;
    }
    return `<g class="bunting"><path d="M${f1(x0)},${y} Q${f1(m)},${f1(y + sag * 2)} ${f1(x1)},${y}" fill="none" stroke="#4a2f52" stroke-width="1.6"/>${fl}</g>`;
  }
  function paintPot(x, y) {
    return `<g class="paintpot"><rect x="${x - 22}" y="${y - 34}" width="44" height="34" rx="5" fill="#9aa6bd" stroke="#5d6a85" stroke-width="2"/><path d="M${x - 22},${y - 30}q11,10 22,0t22,0v-6h-44z" fill="#ef476f"/>
      <path d="M${x - 20},${y - 36}q20,-18 40,0" fill="none" stroke="#5d6a85" stroke-width="2"/>
      <g transform="rotate(28 ${x + 14} ${y - 40})"><rect x="${x + 10}" y="${y - 62}" width="8" height="26" rx="2" fill="#a86c3c"/><rect x="${x + 8}" y="${y - 40}" width="12" height="12" rx="2" fill="#48b7f8"/></g></g>`;
  }
  function souvenirStall(x, y, ids) {
    const items = ids.slice(0, 12);
    let shelf = '';
    items.forEach((id, i) => {
      const row = i < 6 ? 0 : 1, col = i % 6, ix = x - 66 + col * 22, iy = y - (row ? 60 : 90);
      shelf += `<g transform="translate(${ix},${iy}) scale(.85)">${SOUV_ART[id] || ''}</g>`;
    });
    return `<g class="stall">${SOUV_DEFS}<rect x="${x - 72}" y="${y - 40}" width="144" height="40" rx="4" fill="#c98b4b" stroke="#8a5a3b" stroke-width="2"/>
      <path d="M${x - 66},${y - 40}v-84M${x + 66},${y - 40}v-84" stroke="#8a5a3b" stroke-width="5" stroke-linecap="round"/>
      <rect x="${x - 70}" y="${y - 70}" width="140" height="6" rx="2" fill="#a86c3c"/>
      <path d="M${x - 78},${y - 124} h156 v12 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0 q-9.75,10 -19.5,0z" fill="url(#tstripe2)" stroke="#2a6fa8" stroke-width="2" stroke-linejoin="round"/>
      <rect x="${x - 46}" y="${y - 150}" width="92" height="22" rx="6" fill="#fff6ea" stroke="#a86c3c" stroke-width="2"/><text x="${x}" y="${y - 134}" text-anchor="middle" class="stall-t">SOUVENIRS</text>
      ${shelf}<text x="${x}" y="${y - 14}" text-anchor="middle" class="stall-n">${items.length} from the Tour</text></g>`;
  }
  function openGazette(key, o) { const is = gazetteIssues(); const k = key ?? is[is.length - 1]?.key; return k != null ? showGazette(k, o || {}) : false; }

  // while the home screen rests: fetch the town's pictures and prepare its scene (LOAD)
  const warmTown = scope => { if (K.cur !== scope) return; T3.townMode(eveNow()); 
    // little memory (4 GB or less): only the files are fetched, nothing is unpacked: 25 MB less while home rests, and 80 MB less at the highest point
    if ((navigator.deviceMemory || 8) <= 4) { fetchPacks([...T3.townPacks(), 'folk', 'pets']); return; }
    T3.loadTown().then(ok => { if (ok) prebakeTown(scope); }).catch(() => {}); };
  return {
    warmTown,
    town, prebakeTown, openGazette, gazetteNew,
  };
}
