// ui-more.js – level map, daily puzzle, wardrobe, album and the Tour journey.
// Loaded by ui.js after the home screen (needPart). K: what ui.js shares; its variables that change are read as K.name.
import * as SC from './scenes.js';
import {
    esc, starSvg, ICON, f1, FLAG_SVG, reduced, seg, lerp, smooth, lerpP, TAU_, COLOR_HEX, fmt, hash, STRIDE, clamp, ALBUM_SVG,
} from './ui.js';
import { WEEKDAY, copyText, shareText, SPECIAL_NAME, aOrAn, medalSvg, FLAKE_PATH } from './ui-level.js';

const FLAKE_SVG = `<svg data-ic="flake" class="flake" viewBox="0 0 24 24" aria-hidden="true"><path d="${FLAKE_PATH}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SNOWFLAKES = Array.from({ length: 16 }, (_, i) => {
  const h = (Math.imul(i + 3, 2654435761) >>> 0), x = 8 + (h % 284), y = 6 + ((h >>> 9) % 108), s = .35 + ((h >>> 17) % 5) * .12;
  return `<g transform="translate(${x} ${y}) scale(${s.toFixed(2)}) translate(-12 -12)" style="--i:${i % 7}" class="sf"><path d="${FLAKE_PATH}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></g>`;
}).join('');

export function create(K, L) {
  const {
    deps, mergeStored, S, data, LEVELS, CHAPTERS, chWinter, F, fnS, chColor, mount, tourUnlocked, tourNext, tourLevelAt, tourBest,
    tourGate, regionAt, regionStrip, $, play, $$, anim, easeInOutWalk, figWalk, idlePose, figTurnTo, figFront, today, LV, start,
    snd, later, look, PARTY_SVG, stopTwistOf, REGION_COL, roadHtml, twistShort, souvSvg, wireRoad, toast, persist, RARES, albumKnown,
    albumCount, rareById, intro,
  } = K;
  const {
    topbar, wireBack, longDate, comboSeen, COMBO_KEYS, combosCount, canRehearse, comboName, shortDate, OUTFITS, unlockedOutfits,
    REGIONS, SOUVENIRS, regionArt, twistLine, medalsTotal, joinAnd, rareFig, rehearse, rareLook,
  } = L;

  // ═══════════════════════════════════════════ KART ═══════════════════════════════════════════
  function map(opts = {}) {
    mergeStored();
    const st = S.starsTotal(data), nextId = S.nextLevelId(data, LEVELS);
    const chapters = CHAPTERS.length ? CHAPTERS : [...new Set(LEVELS.map(l => l.chapter))].map(id => ({ id, name: `Chapter ${id}`, intro: '' }));
    const body = chapters.map(ch => {
      const ls = LEVELS.filter(l => l.chapter === ch.id);
      if (!ls.length) return '';
      const got = ls.reduce((a, l) => a + (data.levels[l.id]?.stars | 0), 0);
      const open = S.isLevelUnlocked(data, LEVELS, ls[0].id);
      const wint = chWinter(ch), full = got >= ls.length * 3;
      // pass6 C2: lite kapittelbilde (en figur med kapittelets farge og en hette), og fullførte kapitler (alle ★★★) som smale rader
      const HD = F.HOODS || [], hd = HD.length ? HD[(ch.id - 1) % HD.length].id || HD[(ch.id - 1) % HD.length] : 'bear';
      const art = `<svg class="ch-art" viewBox="24 -4 52 54" aria-hidden="true">${F.fig((ch.id - 1) % 6, { face: 'happy', shadow: false }, 30 + ch.id, { hood: typeof hd === 'string' ? hd : 'bear', ...(wint ? { outfit: { neck: 'scarf' } } : {}) })}</svg>`;
      const head = `<span class="ch-num">${wint ? FLAKE_SVG : ch.id}<span class="sr">${ch.id}</span></span>${art}<div><h3>${esc(ch.name)}</h3>${full ? '' : `<p>${esc(ch.intro || '')}</p>`}</div>
          <span class="ch-stars" ${full ? `aria-label="All ${got} stars"` : ''}>${starSvg(true, 'tiny')}${full ? ICON.check : `${got}/${ls.length * 3}`}</span>`;
      // pass9 SCENES: the levels stand along a road that winds through the place
      const road = SC.roadFor(ls.length), won1 = l => (data.levels[l.id]?.stars | 0) > 0;
      const stones = road.S.map(q => `<i class="stone ${won1(ls[q.to - 1]) ? 'on sp-s-on' : 'sp-s-off'}" style="left:${f1(q.x)}%;top:${f1(q.y)}px" aria-hidden="true"></i>`).join('');
      const pic = SC.scenePic(SC.chScene(ch.id, wint));
      const lv = `<ol class="levels n${ls.length}" style="--lh:${road.h}px;--lw:${road.w}%">${ls.map((l, li) => {
          const rec = data.levels[l.id], s = rec?.stars | 0, un = S.isLevelUnlocked(data, LEVELS, l.id);
          // Rollos rekord: «3★ = runde 4 · din beste: runde 6» (store.parInfo) – bare der 3★ mangler
          let par = null; if (un && s < 3 && fnS('parInfo')) { try { par = S.parInfo(data, l.id, l); } catch (e) { par = null; } }
          const parTxt = par?.par ? `3★ by round ${par.par}${par.best ? ` · best ${par.best}` : ''}` : '';
          const cur1 = l.id === nextId && un && !s, H = l.hard ? 'h' : '', q = road.P[li];
          const pad = rec?.encore ? 'gold' : cur1 ? H + 'cur' : s ? H + 'done' : !un ? H + 'lock' : wint && !H ? 'ice' : H + 'open';
          return `<li style="--x:${f1(q.x - road.w / 2)}%;--y:${q.y - 30}px"><button class="lvl ${un ? '' : 'locked'} ${l.id === nextId && un && !s ? 'current' : ''} ${s ? 'done' : ''} ${l.hard ? 'hard' : ''} ${rec?.encore ? 'm8-gold' : ''}" data-id="${l.id}" ${un ? '' : 'disabled'}
            aria-label="Level ${l.id}: ${esc(l.name)}${l.hard ? ' (challenge level)' : ''}${un ? `, ${s} of 3 stars` : ', locked'}${rec?.encore ? ', Encore won' : ''}${parTxt ? `. ${parTxt}` : ''}">
            ${l.hard ? `<span class="lvl-crown" aria-hidden="true">${ICON.crown}</span>` : ''}<span class="lvl-num sp-n-${pad}">${un ? l.id : ICON.lock}</span>
            <span class="lvl-stars">${[0, 1, 2].map(i => starSvg(i < s, 'tiny')).join('')}</span>${parTxt && s ? `<span class="lvl-par" aria-hidden="true" title="Rollo got 3★ by round ${par.par}${par.best ? ` · your best: round ${par.best}` : ''}">3★ by <span class="nw">round ${par.par}</span></span>` : ''}</button></li>`;
        }).join('')}${stones ? `<li class="stones" role="presentation" aria-hidden="true">${stones}</li>` : ''}</ol>`;
      const cls = `chapter land ${open ? '' : 'locked'} ${wint ? 'winter' : ''} ${full ? 'full' : ''}`, sty = `style="--ch:${chColor(ch)};--g:${SC.groundOf(SC.chScene(ch.id, wint))}"`;
      const snow = wint ? `<svg class="ch-snow" viewBox="0 0 300 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SNOWFLAKES}</svg>` : '';
      if (full) return `<details class="${cls}" ${sty}><summary>${pic}${head}<span class="ch-chev" aria-hidden="true">›</span></summary>${lv}</details>`;
      return `<section class="${cls}" ${sty}>${pic}${snow}<header>${head}</header>${lv}</section>`;
    }).join('');
    let toChest = (S.CHEST_EVERY || 10) - (st % (S.CHEST_EVERY || 10));
    if (fnS('nextChestAt')) { try { const nc = S.nextChestAt(data); if (nc && nc.left > 0) toChest = nc.left; } catch (e) {} }
    SC.loadScenes();
    const scope = mount('map', `${topbar('Levels', 'home', `<span class="pill">${starSvg(true, 'pill-star')}<b>${st}</b></span>`)}
      <p class="map-legend"><span>${ICON.crown} Challenge level – extra tough</span><span>${ICON.chest} Next chest: ${toChest} more ★</span></p>
      <div class="chapters">${body}</div>
      ${tourUnlocked() ? (() => { const n = tourNext(), tl = tourLevelAt(n); return tl ? `<section class="card tour-entry">
        <span class="jr-badge jr-tour">${FLAG_SVG}</span>
        <div class="te-txt"><small>${LEVELS.every(l => (data.levels[l.id]?.stars | 0) > 0) ? 'All levels cleared' : 'Bonus stops'}</small><b>The Tour</b><span>Endless new stops, a festival every 5th stop.${tourBest() ? ` Best: stop ${tourBest()}.` : ''}</span></div>
        ${tourGate() ? `<p class="tj-lock m8-gate">${ICON.lock}<span>${esc(tourGate().text)}</span></p>` : `<button class="btn go" data-act="tour">${ICON.play}<span>Stop ${n}</span></button>`}
        ${regionAt(n) ? `<div class="te-strip">${regionStrip(n)}</div><button class="btn small te-journey" data-act="journey">${FLAG_SVG}<span>Journey &amp; souvenirs</span></button>` : ''}</section>` : ''; })() : ''}`, opts);
    wireBack(scope, 'home');
    $(scope, '[data-act=tour]')?.addEventListener('click', () => { const l = tourLevelAt(tourNext()); if (l) play(l); });
    $(scope, '[data-act=journey]')?.addEventListener('click', () => tourJourney({ from: 'map' }));
    for (const b of $$(scope, '.lvl')) b.addEventListener('click', () => {
      const l = LEVELS.find(x => String(x.id) === b.dataset.id); if (l) intro(l);
    });
    const curBtn = $(scope, '.lvl.current');
    // gjeldende bane midt på skjermen før første tegning (ikke åpne øverst og så rulle synlig)
    if (curBtn) { try { const r = curBtn.getBoundingClientRect(); window.scrollTo({ top: Math.max(0, scrollY + r.top + r.height / 2 - innerHeight / 2), behavior: 'instant' }); } catch (e) {} }
    if (curBtn) mapGuide(scope, curBtn);
    return scope;
  }
  // Kartet: en figur går fra forrige bane bort til neste bane, snur seg mot deg og vinker. Så står den der og lever.
  function mapGuide(scope, btn) {
    const ol = btn.closest('.levels'); if (!ol) return;
    const id = +btn.dataset.id, prevBtn = ol.querySelector(`.lvl[data-id="${id - 1}"]`);
    const el = document.createElement('div'); el.className = 'map-guide'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg viewBox="0 -14 100 114"></svg>';
    ol.appendChild(el);
    const svg = el.firstChild, rm = reduced();
    const color = (data.hood === 'bear' ? 1 : 3) + (id % 2), seed = 11 + id;
    // står foran nedre høyre del av knappen – ikke oppå stjernene (de tomme stjernene til gjeldende bane skjules)
    const spot = b => { const li = b.parentElement; return { x: (li === b.offsetParent ? li.offsetLeft : 0) + b.offsetLeft + b.offsetWidth / 2 + 30, y: (li === b.offsetParent ? li.offsetTop : 0) + b.offsetTop + 70 }; };
    let to = spot(btn), from = prevBtn && !rm ? spot(prevBtn) : to;
    const dist = Math.hypot(to.x - from.x, to.y - from.y), walkDur = dist > 4 ? Math.max(.9, dist / 70) : 0;
    const dir = to.x - from.x < -2 ? -1 : 1, D0 = .55;           // venter til skjermbyttet er ferdig
    const T0 = performance.now(), U = 100 / 32;                  // figuren er 32 px bred
    let lastKey = '';
    anim(now => {
      if (!el.isConnected) return false;
      to = spot(btn);
      const t = rm ? 99 : (now - T0) / 1000, lt = t - D0;
      let x = to.x, y = to.y, body, lift = 0;
      if (walkDur && lt < walkDur) {
        const k = easeInOutWalk(seg(lt, 0, walkDur));
        x = lerp(from.x, to.x, k); y = lerp(from.y, to.y, k);
        // går på tvers: litt hopp når den bytter rad
        body = figWalk(color, k * dist * U, dir, seed);
        if (Math.abs(to.y - from.y) > 4) lift = Math.sin(Math.PI * k) * 10;
      } else {
        const at = Math.max(0, lt - walkDur), tk = seg(at, 0, .16);
        const o = idlePose(color, seed, now / 1000);
        // vinker når den kommer fram, og så hvert 6. sekund; et lite hopp innimellom
        const cy = at % 6, wv = smooth(seg(cy, .15, .4)) * (1 - smooth(seg(cy, 1.6, 1.95)));
        if (wv > 0) { o.RH = lerpP(o.RH || [63, 74], [76 + Math.sin(cy * TAU_ * 2.6) * 6 * wv, 16], wv); o.thumb = null; o.face = 'happy'; }
        if (at > 6 && Math.floor(at / 6) % 2 === 1) {
          const hp = Math.sin(Math.PI * seg(cy, 3, 3.4)) * 6; lift = hp;
          if (hp > .3) { o.LF = [44, 95]; o.RF = [56, 95]; o.shadow = false; o.face = 'open'; }
        }
        o.lx = -1; o.hx = 49;                                      // ser litt mot knappen
        body = walkDur ? figTurnTo(color, o, seed, null, dir * 90, 0, tk) : figFront(color, o, seed);
      }
      const key = f1(x) + ',' + f1(y - lift / U) + '|' + body.length + body.slice(-60);
      el.style.transform = `translate(${(x - 16).toFixed(1)}px,${(y - 35 - lift / U).toFixed(1)}px)`;
      if (key !== lastKey) { lastKey = key; svg.innerHTML = body; }
    }, scope);
  }
  function dayBefore(ds) {
    const [y, m, d] = String(ds).split('-').map(Number);
    const dt = new Date(y, m - 1, d - 1), p = n => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
  }
  function daily(opts = {}) {
    const ds = today();
    const level = LV.dailyLevel ? LV.dailyLevel(ds) : null;
    const rec = data.daily[ds];
    const streakAlive = data.streak?.last === ds || data.streak?.last === dayBefore(ds);
    const streak = streakAlive ? data.streak.count | 0 : 0;
    // siste 7 dager
    const days = [];
    for (let i = 6; i >= 0; i--) {
      let d = ds; for (let j = 0; j < i; j++) d = dayBefore(d);
      const r = data.daily[d], dd = d.split('-').map(Number);
      days.push(`<li class="${r ? 'played' : ''} ${d === ds ? 'today' : ''}"><span>${WEEKDAY[new Date(dd[0], dd[1] - 1, dd[2]).getDay()].slice(0, 3)}</span>
        <i>${r ? [0, 1, 2].map(k => starSvg(k < r.stars, 'tiny')).join('') : '–'}</i></li>`);
    }
    let preview = '';
    if (level && deps.engine?.newGame) {
      try {
        const st = deps.engine.newGame(level);
        preview = `<div class="mini-board" style="--n:${st.N}">${st.grid.flat().map(t => `<i style="--c:${COLOR_HEX[t?.color ?? 0]}"></i>`).join('')}</div>`;
      } catch (e) { preview = ''; }
    }
    const scope = mount('daily', `${topbar('Daily Puzzle', 'home')}
      <article class="card daily-card">
        <p class="eyebrow">${esc(longDate(ds))}</p>
        <h1 class="daily-title">Same board for everyone today</h1>
        ${preview}
        <p class="daily-rules">${level ? `${level.N}×${level.N} · ${level.C} colors · ${level.moves} slides per round · ${level.rounds} rounds` : ''}</p>
        <div class="streak">${ICON.flame}<span>${streak ? `<b>${streak}</b> ${streak === 1 ? 'day' : 'days'} in a row` : 'Start a streak today!'}</span></div>
        <ol class="week">${days.join('')}</ol>
        ${rec ? `<div class="daily-best"><span>Your best today</span><b>${fmt(rec.score)} pts</b><span class="stars-row">${[0, 1, 2].map(k => starSvg(k < rec.stars, 'tiny')).join('')}</span></div>` : ''}
        <div class="result-actions">
          <button class="btn go big" data-act="play" ${level ? '' : 'disabled'}>${ICON.play}<span><b>${rec ? 'Play again' : 'Play the Daily Puzzle'}</b></span></button>
          ${rec ? `<button class="btn" data-act="copy" data-silent="1">${ICON.copy}<span>Copy result</span></button>` : ''}
        </div>
      </article>`, opts);
    wireBack(scope, 'home');
    $(scope, '[data-act=play]').addEventListener('click', () => { if (level) start(level); });
    const cp = $(scope, '[data-act=copy]');
    if (cp && rec) cp.addEventListener('click', async () => {
      const ok = await copyText(shareText(level, rec.score, rec.stars, rec.rounds || []));
      snd(ok ? 'snap' : 'thud');
      cp.querySelector('span').textContent = ok ? 'Copied!' : 'Couldn’t copy';
      later(scope, () => { cp.querySelector('span').textContent = 'Copy result'; }, 2200);
    });
    // brikkene på forhåndsvisningen kommer inn én og én
    $$(scope, '.mini-board i').forEach((x, i) => x.style.setProperty('--d', `${((i % 7) + ((i / 7) | 0)) * 28}ms`));
    return scope;
  }
  const BOOK_SVG = '<svg data-ic="book" class="cb-book" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.5C4 3.7 4.7 3 5.5 3H18v15H6a2 2 0 0 0-2 2z" fill="#f4a72c" stroke="#8a5a00" stroke-width="1.5" stroke-linejoin="round"/><path d="M4 20a2 2 0 0 1 2-2h12v3H6a2 2 0 0 1-2-1z" fill="#fff6ea" stroke="#8a5a00" stroke-width="1.5" stroke-linejoin="round"/><path d="M11 7.2l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" fill="#fff6ea"/></svg>';
  const COMBO_TEXT = {
    'bearer+bearer': 'Clears three whole columns.',
    'acrobat+acrobat': 'Clears three whole rows.',
    'acrobat+bearer': 'A big cross – a row, a column and everything around the middle.',
    'bearer+circus': 'Three rows and three columns at once.',
    'acrobat+circus': 'Five whole rows swing away on the trapeze.',
    'circus+circus': 'A huge blast – nine by nine!',
    'bearer+conductor': 'Everyone in the Conductor’s colour turns into a Lifter – and they all go off.',
    'acrobat+conductor': 'Everyone in the Conductor’s colour turns into an Acrobat – and they all go off.',
    'circus+conductor': 'Everyone in the Conductor’s colour turns into a Circus – and they all go off.',
    'conductor+conductor': 'Every single figure on the board dances away.',
  };
  // de to spesialene (små figurer) og området komboen treffer (5×5-rutenett, midten = der de møtes)
  function comboRecipe(k, i = 0) {
    const [a, b] = k.split('+'), ca = (i * 2 + 1) % 6, cb = (i * 2 + 3) % 6;
    const tile = (kind, color, seed) => { try { return F.tileSvg({ color, kind, id: seed }, { face: 'happy' }, 0, { look: look() }); } catch (e) { return F.fig(color, { face: 'happy' }, seed, look()); } };
    let cells = '';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const dr = Math.abs(r - 2), dc = Math.abs(c - 2);
      let hit = false, star = false;
      switch (k) {
        case 'bearer+bearer': hit = dc <= 1; break;
        case 'acrobat+acrobat': hit = dr <= 1; break;
        case 'acrobat+bearer': hit = !dr || !dc || (dr <= 1 && dc <= 1); break;
        case 'bearer+circus': hit = dr <= 1 || dc <= 1; break;
        case 'acrobat+circus': hit = dr <= 2; break;                  // Flying Trapeze: fem hele rader
        case 'circus+circus': case 'conductor+conductor': hit = true; break;
        // pass7 C2: Postmannen leverer til målstedet (her: midten / de mest nyttige stedene)
        case 'bearer+postman': hit = !dc; break;
        case 'acrobat+postman': hit = !dr; break;
        case 'circus+postman': hit = true; break;
        case 'postman+postman': hit = [[1, 1], [3, 3]].some(([a, b]) => Math.abs(a - r) + Math.abs(b - c) <= 1); break;
        case 'conductor+postman': hit = [[1, 1], [3, 3], [0, 4]].some(([a, b]) => Math.abs(a - r) + Math.abs(b - c) <= 1); break;
        default: star = hash(r * 5 + c, 77) % 3 === 0 || (r === 2 && c === 2);
      }
      cells += `<rect x="${c * 10 + .8}" y="${r * 10 + .8}" width="8.4" height="8.4" rx="2.2" class="${hit ? 'hit' : star ? 'col' : 'off'}" ${star ? `fill="${COLOR_HEX[ca]}"` : ''}/>`;
      if (star) cells += `<path d="M${c * 10 + 5} ${r * 10 + 2.4}l.9 1.8 2 .3-1.45 1.4.35 2L${c * 10 + 5} ${r * 10 + 6.6}l-1.8.9.35-2-1.45-1.4 2-.3z" fill="#fff"/>`;
    }
    cells += '<rect x="20.8" y="20.8" width="8.4" height="8.4" rx="2.2" class="mid"/>';
    // pass6 C2: ukjente komboer – figurene som silhuetter og et «?» over rutenettet
    const unk = !comboSeen(k), q = unk ? '<text class="cb-q" x="25" y="34" text-anchor="middle">?</text>' : '';
    return `<span class="cb-recipe ${unk ? 'unk' : ''}" aria-hidden="true"><svg class="cb-tile" viewBox="0 -14 100 114">${tile(a, ca, 11 + i)}</svg><b class="cb-plus">+</b><svg class="cb-tile" viewBox="0 -14 100 114">${tile(b, cb, 23 + i)}</svg><b class="cb-eq">=</b><svg class="cb-area" viewBox="0 0 50 50">${cells}${q}</svg></span>`;
  }
  function comboBookHtml(fresh = []) {
    const keys = COMBO_KEYS(); if (!keys.length) return '';
    const seenN = combosCount();
    return `<section class="card combo-book" aria-labelledby="cb-h">
      <h3 class="sub-h" id="cb-h">Combo Book <small>${seenN}/${keys.length} found</small></h3>
      <p class="cb-intro">Two specials side by side – or in the same match – fuse into a <b>super combo</b>.</p>
      ${canRehearse() ? `<button class="btn small m8-reh" data-act="rehearse">${ICON.play}<span>Try them on the rehearsal stage</span></button>` : ''}
      <ul class="cb-list">${keys.map((k, i) => {
        const n = comboSeen(k), [a, b] = k.split('+'), nm = comboName(k);
        const how = a === b ? `two ${/man$/.test(SPECIAL_NAME[a] || a) ? (SPECIAL_NAME[a] || a).replace(/man$/, 'men') : `${(SPECIAL_NAME[a] || a).replace(/s$/, 'se')}s`}` : `${aOrAn(SPECIAL_NAME[a] || a)} and ${aOrAn(SPECIAL_NAME[b] || b)}`;
        return `<li class="cb-item ${n ? 'seen' : 'unseen'} ${fresh.includes(k) ? 'new' : ''}" style="--i:${i}">
          ${comboRecipe(k, i)}
          <div class="cb-txt"><b>${n ? esc(nm) : '???'}</b>${fresh.includes(k) ? '<em class="cb-new">New!</em>' : ''}
            <small>${n ? esc(deps.engine?.COMBOS?.[k]?.desc || COMBO_TEXT[k] || '') : `Put ${esc(how)} together to find out!`}</small>
            ${n ? `<span class="cb-n pill">Seen ×${fmt(n)}</span>` : ''}</div></li>`;
      }).join('')}</ul></section>`;
  }
  function birthdayBookHtml() {
    const B = Array.isArray(data.birthdays) ? data.birthdays : [];
    if (!B.length) return '';
    const tot = Math.max(B.length, data.birthdaysTotal | 0);
    return `<section class="card bday-book"><h3 class="sub-h">${PARTY_SVG}Birthday book <small>${fmt(tot)} celebrated</small></h3>
      <ul class="bday-list">${B.slice(-8).reverse().map(b => `<li><b>${esc(b.name)}</b><small>${esc(b.levelName || (b.levelId != null ? `Level ${b.levelId}` : ''))}${b.date ? ` · ${esc(shortDate(b.date))}` : ''}</small></li>`).join('')}</ul></section>`;
  }
  // pass6 C2: stien i Tour-banneret – regionens stopp som små pinner langs bakken; neste stopp blinker
  const TP = { x0: 22, x1: 298, y: 78 };
  const tourStopX = (R, k) => TP.x0 + (TP.x1 - TP.x0) * (k - R.first) / Math.max(1, R.last - R.first);
  function tourPath(R, n) {
    const rd = (dy, c) => `<path d="M${TP.x0 - 30},${TP.y + 2 + dy} C110,${TP.y - 6 + dy} 210,${TP.y + 6 + dy} ${TP.x1 + 30},${TP.y + dy}" class="tj-road ${c}"/>`;
    let s = rd(1.5, 'sh') + rd(.9, 'lo') + rd(0, '');       // pass9 LOOK: stepping stones with an edge and a shadow
    for (let k = R.first; k <= R.last; k++) {
      const x = f1(tourStopX(R, k)), won = k <= tourBest(), cur = k === n, fest = k % 5 === 0;
      const f3 = SC.flag3d(fest ? 'fest' : won ? 'won' : cur ? 'cur' : 'open', +x, TP.y + 3, fest ? .34 : cur ? .32 : .25);
      if (f3) { s += `<g class="tj-stop ${cur ? 'cur' : ''}" ${fest && !won ? 'opacity=".9"' : ''}>${f3}</g>`; continue; }
      s += `<g class="tj-stop ${won ? 'won' : ''} ${cur ? 'cur' : ''}" transform="translate(${x},${TP.y})"><path d="M0,0v-${fest ? 14 : 10}" stroke="#4a2f52" stroke-width="1.4"/><path d="M0,-${fest ? 14 : 10}l${fest ? 9 : 7},3l-${fest ? 9 : 7},3z" fill="${won ? '#1fc98e' : cur ? 'var(--rg)' : '#fff6ea'}" stroke="#4a2f52" stroke-width=".8"/></g>`;
    }
    return s;
  }
  // en liten figur (din hette og ditt antrekk) går fra siste vunne stopp til neste, vinker, og gjør det igjen
  function tourWalker(scope, R, n) {
    const g = $(scope, '.tj-actor'); if (!g) return;
    const rm = reduced(), x1 = tourStopX(R, Math.min(n, R.last)), x0 = n > R.first ? tourStopX(R, n - 1) : TP.x0 - 20;
    const S_ = .26, dist = Math.abs(x1 - x0), dur = Math.max(1.4, dist / 22), T0 = performance.now();
    let last = 0, key = '';
    anim(now => {
      if (!g.isConnected) return false;
      if (now - last < 70 || document.hidden) return; last = now;
      const t = rm ? 99 : (now - T0) / 1000, cyc = t % (dur + 3.2);
      let x = x1, body, k2;
      if (!rm && cyc < dur) { const k = easeInOutWalk(cyc / dur); x = lerp(x0, x1, k); const d = Math.round(k * dist / S_ / (TAU_ / 12 * STRIDE)); k2 = `w${d % 12}`; if (k2 !== key) body = figWalk(1, d * TAU_ / 12 * STRIDE, 1, 7); }
      else { const u = cyc - dur, wv = Math.floor(u * 6) % 2; k2 = `f${wv}${u > 2.6 ? 1 : 0}`; if (k2 !== key) body = figFront(1, { face: 'happy', RH: wv ? [78, 14] : [72, 20], thumb: null, shadow: false }, 7); }
      g.setAttribute('transform', `translate(${f1(x - 50 * S_)},${f1(TP.y - 97 * S_)}) scale(${S_})`);
      if (body != null) { key = k2; g.innerHTML = body; }
    }, scope);
  }
  // per region i reisen: medaljer på stoppene (store.masteryHave 'tour-N') og regionens antrekk med fremdrift
  function regionExtras(rg, first, last) {
    let med = 0;
    if (fnS('masteryHave')) for (let k = first; k <= last; k++) { try { med += (S.masteryHave(data, `tour-${k}`) || []).length; } catch (e) {} }
    const o = OUTFITS().find(x => x.region === rg.id);
    let rp = null; if (o && fnS('regionProgress')) { try { rp = S.regionProgress(data, rg.id); } catch (e) {} }
    const own = o && unlockedOutfits().includes(o.id);
    if (!o && !med) return '';
    return `<div class="tj-extra">${med ? `<span class="tj-med" title="Medals won in this region">${medalSvg(true, 'tiny')}<b>${med}</b></span>` : ''}
      ${o ? `<span class="tj-out ${own ? 'own' : ''}" title="${esc(o.name)}: 2 stars on all ${rp?.need || 10} stops"><svg viewBox="24 -10 52 60" aria-hidden="true">${F.fig(2, { face: 'happy', shadow: false }, 5, { hood: data.hood || 'bear', outfit: { [o.slot]: o.id } })}</svg>
        <small>${esc(o.name)}${own ? ' ✓' : ` · ${rp?.have | 0}/${rp?.need || 10} at 2★`}</small></span>` : ''}</div>`;
  }
  function stopTwistList(R, n) {
    if (!R) return '';
    const rows = [];
    for (let k = Math.max(R.first, n); k <= R.last && rows.length < 5; k++) {
      const l = tourLevelAt(k), tw = stopTwistOf(k), fest = !!l?.festival || k % 5 === 0;
      rows.push(`<li class="${k === n ? 'cur' : ''} ${fest ? 'fest' : ''}"><span class="st-n">${k}</span><span class="st-t"><b>${fest ? 'Festival' : tw ? esc(tw.name) : 'Plain stop'}</b><small>${fest ? 'Win the souvenir!' : tw ? esc(tw.text || '') : 'No twist – just a friendly stop.'}</small></span></li>`);
    }
    return rows.length ? `<details class="tj-stops" open><summary>Coming up · each stop’s twist</summary><ol>${rows.join('')}</ol></details>` : '';
  }
  function tourJourney(opts = {}) {
    const n = tourNext(), R = regionAt(n), best = tourBest();
    const back = opts.from === 'town' ? 'town' : opts.from === 'map' ? 'map' : 'home';
    const gate = tourGate(), nextL = tourUnlocked() && !gate ? tourLevelAt(n) : null;
    const lap = R?.lap || 1, regs = REGIONS(), size = R ? R.last - R.first + 1 : 10;
    const souv = SOUVENIRS(), have = id => (data.souvenirs?.[id] | 0);
    const nSouv = souv.filter(s => have(s.id) > 0).length;
    const scope = mount('tour', `${topbar('The Tour', back, `<span class="pill">${FLAG_SVG}<b>${best}</b>&nbsp;${best === 1 ? 'stop' : 'stops'}</span>`)}
      ${R ? `<section class="card tj-now" style="--rg:${REGION_COL[R.id] || '#ef476f'}">
        <div class="tj-art">${regionArt(R.id)}<svg class="tj-walk" viewBox="0 0 320 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${tourPath(R, n)}<g class="tj-actor"></g></svg></div>
        <p class="eyebrow">Now travelling through</p>
        <h1 class="tj-name">${esc(R.name)}</h1>
        <p class="tj-twist">${R.twist ? `<b>Twist:</b> ` : ''}${esc(twistLine(R))}</p>
        ${regionStrip(n, { head: false })}
        ${nextL ? roadHtml(n) : ''}
        ${nextL ? `<button class="btn go big play-btn" data-act="tour"><span class="play-ico">${ICON.play}</span><span class="play-txt"><b>${best ? 'Next stop' : 'Start the Tour'}</b><small>Stop ${n} · ${esc(nextL.name || '')}</small></span></button>`
          : `<p class="tj-lock">${ICON.lock}<span>${esc(gate?.text || `Clear level ${S.TOUR_UNLOCK_LEVEL || 19} to set off on the Tour.`)}</span></p>`}
        ${stopTwistList(R, n)}
      </section>` : ''}
      ${regs.length ? `<section class="card tj-map" aria-label="Journey"><h3 class="sub-h">The journey${lap > 1 ? ` <small>lap ${lap}</small>` : ''}</h3>
        <ol class="tj-regions">${regs.map((rg, i) => {
          const first = ((lap - 1) * regs.length + i) * size + 1, last = first + size - 1;
          const won = Math.max(0, Math.min(best, last) - first + 1), state = best >= last ? 'done' : n >= first && n <= last ? 'cur' : n < first ? 'ahead' : 'done';
          return `<li class="tj-reg ${state}" style="--rg:${REGION_COL[rg.id] || '#ef476f'}">
            <span class="tj-pin" aria-hidden="true">${state === 'done' ? ICON.check : i + 1}</span>
            <div class="tj-rt"><b>${esc(rg.name)}</b><small>Stops ${first}–${last}${rg.twist ? ` · ${esc(twistShort(rg.twist))}` : ''}</small>
              <span class="mini-bar" aria-hidden="true"><i style="transform:scaleX(${f1(won / size * 100) / 100})"></i></span></div>
            <span class="tj-souv">${(rg.festivals || []).map(fv => `<span class="${have(fv.souvenir) ? 'got' : 'miss'}" title="${esc(fv.item)} – ${esc(fv.name)}">${souvSvg(fv.souvenir)}</span>`).join('')}</span>
            ${regionExtras(rg, first, last)}</li>`;
        }).join('')}</ol></section>` : ''}
      ${souv.length ? `<section class="card tj-souvs" id="souvenirs" aria-labelledby="tj-sv-h"><h3 class="sub-h" id="tj-sv-h">Souvenirs <small>${nSouv}/${souv.length}</small></h3>
        <p class="cb-intro">Win a festival stop (every 5th) to bring its souvenir home – it goes on the stall in town.</p>
        <ul class="souv-grid">${souv.map(sv => { const c = have(sv.id), rg = regs.find(r => r.id === sv.region);
          return `<li class="souv ${c ? 'got' : 'miss'}">${souvSvg(sv.id)}<b>${c ? esc(sv.item) : '???'}</b><small>${esc(sv.festival)}${rg ? ` · ${esc(rg.name)}` : ''}</small>${c > 1 ? `<span class="souv-n">×${c}</span>` : ''}</li>`; }).join('')}</ul></section>` : ''}`, { ...opts, ...(R ? { scene: SC.regionScene(R.id), sceneQuiet: true } : {}) });
    wireBack(scope, back);
    $(scope, '[data-act=tour]')?.addEventListener('click', () => { const l = tourLevelAt(tourNext()); if (l) play(l); });
    wireRoad(scope, n, l => {
      const s = $(scope, '[data-act=tour] small'), li = $(scope, '.tj-stops li.cur .st-t'); if (s && l) s.textContent = `Stop ${n} · ${l.name || ''}`;
      if (li && l?.twist?.name) { li.querySelector('b').textContent = l.twist.name; li.querySelector('small').textContent = l.twist.text || ''; }
    });
    if (R) tourWalker(scope, R, n);
    if (opts.focus === 'souvenirs') later(scope, () => { try { $(scope, '#souvenirs')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} }, 380);
    return scope;
  }

  // ═══════════════════════════════════════════ GARDEROBE ═══════════════════════════════════════════
  function wardrobe(opts = {}) {
    const st = S.starsTotal(data), unlocked = S.unlockedHoods(data);
    const HOODS = F.HOODS || [];
    const OUT = OUTFITS(), med = medalsTotal(), outUn = unlockedOutfits();
    const outOn = o => data.outfit?.[o.slot] === o.id;
    // pass6 C2: medaljeantrekk (inkl. nye nivåer) og ett antrekk per Tour-region (store.regionProgress)
    const OUTM = OUT.filter(o => !o.region), OUTR = OUT.filter(o => o.region);
    const regP = o => { if (!fnS('regionProgress')) return null; try { return S.regionProgress(data, o.region); } catch (e) { return null; } };
    const outCard = (o, i) => {
      const un = outUn.includes(o.id), on = outOn(o), rp = o.region ? regP(o) : null;
      const need = o.region ? `${rp?.have | 0}/${rp?.need || 10}` : `${o.medals | 0}`;
      const prog = o.region ? (rp ? (rp.have | 0) / Math.max(1, rp.need | 0) : 0) : med / Math.max(1, o.medals | 0);
      return `<li><button class="hood-card outfit-card ${un ? '' : 'locked'} ${on ? 'sel' : ''} ${o.region ? 'region' : ''}" data-outfit="${esc(o.id)}" ${un ? '' : 'aria-disabled="true"'}
          aria-pressed="${on}" aria-label="${esc(o.name)}${un ? '' : o.region ? `, 2 stars on all ${rp?.need || 10} ${esc(rp?.name || o.region)} stops, ${rp?.have | 0} done` : `, unlocks at ${o.medals | 0} medals`}">
          <svg viewBox="0 -24 100 124" aria-hidden="true">${F.fig((i + 2) % 6, { face: 'happy' }, 21 + i, { hood: data.hood || 'bear', outfit: { [o.slot]: o.id } })}</svg>
          <span class="hood-name">${esc(o.name)}</span>
          ${o.region && !un ? `<span class="of-region">${esc(rp?.name || o.region)}</span>` : ''}
          <span class="hood-state">${un ? (on ? 'Wearing' : 'Wear') : o.region ? `${ICON.lock}${starSvg(true, 'tiny')}${need}` : `${ICON.lock}${medalSvg(true, 'tiny')}${need}`}</span>
          ${un ? '' : `<span class="of-prog" aria-hidden="true"><i style="transform:scaleX(${f1(clamp(prog, 0, 1) * 100) / 100})"></i></span>`}</button></li>`;
    };
    const scope = mount('wardrobe', `${topbar('Wardrobe', 'home', `<span class="pill">${starSvg(true, 'pill-star')}<b>${st}</b>${OUT.length ? `<span class="pill-sep"></span>${medalSvg(true, 'pill-medal')}<b>${med}</b>` : ''}</span>`)}
      <div class="card wardrobe-stage"><svg class="wardrobe-figs" viewBox="0 -24 300 124" aria-hidden="true"></svg>
        <p class="wardrobe-name" aria-live="polite"></p></div>
      <ul class="hoods">${HOODS.map((h, i) => {
        const un = unlocked.includes(h.id);
        return `<li><button class="hood-card ${un ? '' : 'locked'} ${data.hood === h.id ? 'sel' : ''}" data-hood="${h.id}" ${un ? '' : 'aria-disabled="true"'}
          aria-pressed="${data.hood === h.id}" aria-label="${esc(h.name)}${un ? '' : `, unlocks at ${h.unlockStars} stars`}">
          <svg viewBox="0 -24 100 124" aria-hidden="true">${F.fig(i % 6, { face: 'happy' }, 9 + i, { hood: h.id })}</svg>
          <span class="hood-name">${esc(h.name)}</span>
          <span class="hood-state">${un ? (data.hood === h.id ? 'Selected' : 'Select') : `${ICON.lock}${starSvg(true, 'tiny')}${h.unlockStars}`}</span></button></li>`;
      }).join('')}</ul>
      ${OUT.length ? `<h3 class="wr-h">Outfits</h3>
      ${(() => {
        const nx = OUTM.filter(o => !outUn.includes(o.id)).sort((a, b) => (a.medals | 0) - (b.medals | 0))[0];
        const prevAt = Math.max(0, ...OUTM.filter(o => (o.medals | 0) <= med && outUn.includes(o.id)).map(o => o.medals | 0));
        return `<div class="wr-next">${medalSvg(true)}<div class="wr-next-txt">${nx
          ? `<b>Next outfit: ${esc(nx.name)}</b><small>${fmt(Math.max(0, (nx.medals | 0) - med))} more ${(nx.medals | 0) - med === 1 ? 'medal' : 'medals'} – at ${nx.medals | 0}. You have <b>${med}</b>.</small>
            <span class="mini-bar" aria-hidden="true"><i style="transform:scaleX(${f1(clamp((med - prevAt) / Math.max(1, (nx.medals | 0) - prevAt), 0, 1) * 100) / 100})"></i></span>`
          : `<b>Every medal outfit unlocked!</b><small>You have <b>${med}</b> medals. Dashing.</small>`}</div></div>
        <p class="wr-note"><span>Medals are the three bonus tasks on each level (from level 4).</span></p>`;
      })()}
      <ul class="hoods outfits">${OUTM.map(outCard).join('')}</ul>
      ${OUTR.length && (tourUnlocked() || OUTR.some(o => outUn.includes(o.id))) ? `<h3 class="wr-h">Tour outfits</h3><p class="wr-note"><span>Get 2 stars on all 10 stops of a Tour region to win its outfit.</span></p>
      <ul class="hoods outfits">${OUTR.map((o, i) => outCard(o, i + OUTM.length)).join('')}</ul>` : ''}` : ''}`, opts);
    wireBack(scope, 'home');
    const nameEl = $(scope, '.wardrobe-name');
    const setName = () => {
      const h = HOODS.find(x => x.id === data.hood), worn = OUT.filter(o => data.outfit?.[o.slot] === o.id).map(o => o.name);
      nameEl.textContent = (h ? `${h.name} hood` : '') + (worn.length ? ` + ${joinAnd(worn)}` : '');
    };
    setName();
    let showT = -10;
    for (const b of $$(scope, '.outfit-card')) b.addEventListener('click', () => {
      const o = OUT.find(x => x.id === b.dataset.outfit); if (!o) return;
      if (!outUn.includes(o.id)) {
        if (o.region) { const rp = regP(o); toast(`${o.name}: 2 stars on all ${rp?.need || 10} ${rp?.name || ''} stops on the Tour – ${rp?.have | 0} done.`, 3000); }
        else toast(`${o.name} unlocks at ${o.medals | 0} medals – you have ${med}.`);
        b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); snd('thud');
        return;
      }
      const of = data.outfit && typeof data.outfit === 'object' ? data.outfit : (data.outfit = {});
      if (of[o.slot] === o.id) delete of[o.slot]; else of[o.slot] = o.id;
      persist();
      for (const x of $$(scope, '.outfit-card')) {
        const ox = OUT.find(q => q.id === x.dataset.outfit), on = !!ox && of[ox.slot] === ox.id;
        x.classList.toggle('sel', on); x.setAttribute('aria-pressed', String(on));
        if (!x.classList.contains('locked')) x.querySelector('.hood-state').textContent = on ? 'Wearing' : 'Wear';
      }
      setName(); showT = performance.now() / 1000; snd('clasp');
      try { deps.onLook?.(look()); } catch (e) {}
    });
    for (const b of $$(scope, '.hood-card:not(.outfit-card)')) b.addEventListener('click', () => {
      const id = b.dataset.hood, h = HOODS.find(x => x.id === id);
      if (!unlocked.includes(id)) {
        toast(`${h.name} unlocks at ${h.unlockStars} stars – you have ${st}.`);
        b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); snd('thud');
        return;
      }
      if (data.hood === id) return;
      data.hood = id; persist();
      for (const x of $$(scope, '.hood-card:not(.outfit-card)')) {
        const on = x.dataset.hood === id; x.classList.toggle('sel', on); x.setAttribute('aria-pressed', String(on));
        if (!x.classList.contains('locked')) x.querySelector('.hood-state').textContent = on ? 'Selected' : 'Select';
      }
      setName(); showT = performance.now() / 1000; snd('clasp');
      try { deps.onLook?.(look()); } catch (e) {}
    });
    // tre figurer viser fram hetta: tomgang, og en liten snu-og-hopp når du bytter
    const svg = $(scope, '.wardrobe-figs'), rmW = reduced();
    let last = 0;
    anim(now => {
      const t = now / 1000, st2 = t - showT;
      if (now - last < (st2 >= 0 && st2 < 1 ? 30 : 110)) return; last = now;     // pass6 C2: i ro ~9 ganger/s
      let out = '';
      [2, 0, 3].forEach((color, i) => {
        const seed = 31 + i * 9, dl = i * .09, k = st2 - dl;
        let body, lift = 0;
        if (k >= 0 && k < .72 && !rmW) {
          // piruett: én hel runde (forfra → 3/4 → side → bakfra → … → forfra) med et lite hopp, armene ut og etter i svingen
          const sp = seg(k, .06, .6), up = Math.sin(Math.PI * seg(k, 0, .72));
          lift = Math.sin(Math.PI * seg(k, .05, .55)) * 9;
          const o = { face: 'wee', LH: lerpP([37, 74], [24, 44], up), RH: lerpP([63, 74], [76, 44], up), straight: up > .6, by: lift > 1 ? -1 : 0,
            LF: [46, 95], RF: [54, 95], shadow: false, swing: 30 * Math.sin(Math.PI * sp) };
          body = sp > 0 && sp < 1 ? F.figTurn(color, o, seed, look(), 360 * smooth(sp)) : figFront(color, { ...o, face: 'open' }, seed);
        } else body = figFront(color, { ...idlePose(color, seed, t), shadow: false }, seed);
        const sh = 1 - lift / 40;
        out += `<g transform="translate(${i * 100},0)"><ellipse cx="50" cy="97.5" rx="${f1(17 * sh)}" ry="${f1(3.2 * sh)}" fill="#0004"/><g transform="translate(0,${f1(-lift)})">${body}</g></g>`;
      });
      svg.innerHTML = out;
    }, scope);
    return scope;
  }
  function album(opts = {}) {
    const R = RARES(), known = albumKnown();
    const back = opts.from === 'town' ? 'town' : 'home';
    let sel = known[0]?.id || null;
    const scope = mount('album', `${topbar('Album', back, `<span class="pill">${ALBUM_SVG}<b>${known.length}</b>/${R.length}</span>`)}
      ${known.length ? `<div class="card album-stage"><svg class="album-figs" viewBox="0 -24 300 124" aria-hidden="true"></svg>
        <p class="album-name" aria-live="polite"></p><p class="album-title"></p></div>`
        : `<div class="card album-empty"><svg class="album-figs" viewBox="0 -24 300 124" aria-hidden="true"></svg><p><b>Folk in town</b>Rare folk sometimes turn up on the board – look for the sparkle. Rescue one in a match to meet them!</p></div>`}
      ${known.length ? '<p class="album-intro">Rare folk sometimes turn up on the board – look for the sparkle. Rescue one in a match to add them here.</p>' : ''}
      ${COMBO_KEYS().length ? `<button class="btn small album-jump" data-act="to-combos">${BOOK_SVG}<span>Combo Book · ${combosCount()}/${COMBO_KEYS().length} found</span></button>` : ''}
      <ul class="album-grid">${R.map((r, i) => {
        const n = albumCount(r.id);
        return n ? `<li><button class="al-card known ${r.id === sel ? 'sel' : ''}" data-rare="${esc(r.id)}" aria-pressed="${r.id === sel}" aria-label="${esc(r.name)}${r.title ? `, ${esc(r.title)}` : ''}, met ${n} ${n === 1 ? 'time' : 'times'}">
            <svg viewBox="0 -24 100 124" aria-hidden="true">${rareFig(r, {}, 11 + i)}</svg>
            <b class="al-name">${esc(r.name)}</b>${r.title ? `<small class="al-title">${esc(r.title)}</small>` : ''}<span class="al-n">×${n}</span></button></li>`
          : `<li><div class="al-card unknown" aria-label="Not met yet. ${esc(r.hint || '')}">
            <svg viewBox="0 -24 100 124" aria-hidden="true">${rareFig(r, { face: 'smile' }, 11 + i)}</svg>
            <b class="al-name">???</b><small class="al-hint">${esc(r.hint || 'Keep an eye out!')}</small></div></li>`;
      }).join('')}</ul>
      ${comboBookHtml(opts.fresh || [])}
      ${birthdayBookHtml()}`, opts);
    wireBack(scope, back);
    $(scope, '[data-act=rehearse]')?.addEventListener('click', rehearse);
    $(scope, '[data-act=to-combos]')?.addEventListener('click', () => { try { $(scope, '.combo-book')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} });
    if (opts.section === 'combos') later(scope, () => { try { $(scope, '.combo-book')?.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {} }, 380);
    const nameEl = $(scope, '.album-name'), titleEl = $(scope, '.album-title');
    const setName = () => { const r = rareById(sel); if (nameEl && r) { nameEl.textContent = r.name; titleEl.innerHTML = `${esc([r.title, `met ${albumCount(r.id)}×`].filter(Boolean).join(' · '))}${r.says ? `<span class="m8-says">“${esc(r.says)}”</span>` : ''}`; } };
    setName();
    let showT = -10;
    for (const b of $$(scope, '.al-card.known')) b.addEventListener('click', () => {
      sel = b.dataset.rare;
      for (const x of $$(scope, '.al-card.known')) { const on = x === b; x.classList.toggle('sel', on); x.setAttribute('aria-pressed', String(on)); }
      setName(); showT = performance.now() / 1000;
      { const r = rareById(sel); snd('babble', { rare: r?.id, color: r?.color | 0, id: r?.id }, r?.says || r?.name || ''); }      // pass8 C2: in their own voice
      try { $(scope, '.album-stage').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) {}
    });
    // scenen: den valgte vinker i midten (hopper når du velger), to vanlige figurer ved siden av
    const svg = $(scope, '.album-figs'), rm = reduced();
    let last = 0;
    anim(now => {
      if (!svg.isConnected) return false;
      if (now - last < 30) return; last = now;
      const t = now / 1000, k = t - showT;
      let out = '';
      [[2, -1], [null, 0], [4, 1]].forEach(([color, d], i) => {
        const seed = 41 + i * 7;
        let body, lift = 0;
        if (color == null) {
          const r = rareById(sel);
          if (!r) {   // ingen kjente ennå: en silhuett med spørsmålstegn
            body = `<g class="sil">${F.fig(3, { face: 'smile', shadow: false }, seed, { hood: 'bear' })}</g><text x="50" y="58" text-anchor="middle" class="sil-q">?</text>`;
          } else {
            const o = { ...idlePose(r.color | 0, seed, t), shadow: false };
            const wv = rm ? 1 : .5 + .5 * Math.sin(t * 1.1);
            if (wv > .3) { o.RH = lerpP(o.RH || [63, 74], [76 + Math.sin(t * TAU_ * 2.2) * 6, 16], smooth(seg(wv, .3, .6))); o.thumb = null; o.face = 'happy'; }
            if (k >= 0 && k < .7 && !rm) { lift = Math.sin(Math.PI * k / .7) * 12; o.face = 'open'; o.LH = [28, 22]; o.RH = [72, 22]; o.LF = [44, 95]; o.RF = [56, 95]; }
            body = F.fig(Number.isFinite(+r.color) ? (r.color | 0) % 6 : 0, o, seed, rareLook(r));
          }
        } else {
          const o = { ...idlePose(color, seed, t), lx: -1.6 * d, hx: 50 - 1.2 * d, shadow: false };
          if (k >= .1 && k < .8 && !rm) { lift = Math.sin(Math.PI * (k - .1) / .7) * 7; o.face = 'open'; }
          body = figFront(color, o, seed);
        }
        const sh = 1 - lift / 40, sc = i === 1 ? 1 : .8, x = i * 100 + (i === 1 ? 0 : 10 - 0);
        out += `<g transform="translate(${x + (1 - sc) * 50},${f1((1 - sc) * 97)}) scale(${sc})"><ellipse cx="50" cy="97.5" rx="${f1(17 * sh)}" ry="${f1(3.2 * sh)}" fill="#0004"/><g transform="translate(0,${f1(-lift)})">${body}</g></g>`;
      });
      svg.innerHTML = out;
    }, scope);
    return scope;
  }

  return {
    map, tourJourney, album, wardrobe, daily,
  };
}
