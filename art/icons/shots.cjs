// node shots.cjs <new|old> <config> [filter]  -> shots/<which>-<config>-<screen>.png
const { chromium } = require('playwright'); const fs = require('fs');
const URLS = { new: 'http://localhost:8796/', old: 'http://localhost:8811/' };
const CF = { l390: [390, 740, 'light', 'mid'], d360: [360, 640, 'dark', 'all48'], land: [740, 390, 'light', 'tour32'], n320: [320, 600, 'light', 'mid'], desk: [1280, 900, 'light', 'mid'], d390: [390, 740, 'dark', 'mid'], deskd: [1280, 900, 'dark', 'tour32'], n320t: [320, 600, 'light', 'tour32'], l360: [360, 640, 'light', 'tour32'], landd: [740, 390, 'dark', 'mid'] };
const [, , which, cfg, filt] = process.argv; const [w, h, cs, sv] = CF[cfg] || CF.l390; const D = __dirname + '/shots/';
const ui = (p, f, ...a) => p.evaluate(([f, a]) => window.__skyv.ui[f](...a), [f, a]);
const lvl = (p, fn, id) => p.evaluate(async ([fn, id]) => { const L = await import('/js/levels.js'), S = await import('/js/store.js'); const u = window.__skyv.ui; const lv = typeof id === 'string' ? S.tourLevelFor(u.data, +id.slice(1)) : L.LEVELS.find(l => l.id === id); if (fn === 'intro') u.intro(lv); else window.__skyv.startLevel(lv, {}); }, [fn, id]);
const scrollTo = async (p, y) => { await p.evaluate(y => window.scrollTo(0, y), y); await p.waitForTimeout(350); };
const click = (p, s) => p.evaluate(s => { const e = [...document.querySelectorAll('.screen:not(.is-leaving) ' + s)].find(e => e.offsetWidth); if (!e) throw Error('no ' + s); e.click(); }, s);
const town = async p => { await ui(p, 'town'); await p.waitForTimeout(1500); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /Fold the paper/.test(b.textContent) && b.offsetWidth); b?.click(); }); await p.waitForTimeout(700); };
const S = {
  home: async p => { await ui(p, 'home'); await p.waitForTimeout(2600); }, home2: async p => { await ui(p, 'home'); await p.waitForTimeout(2200); await scrollTo(p, 9999); },
  settings: async p => { await ui(p, 'home'); await p.waitForTimeout(900); await click(p, '[data-act=settings]'); },
  map: async p => { await ui(p, 'map'); await p.waitForTimeout(700); await scrollTo(p, 0); }, map2: async p => { await ui(p, 'map'); await p.waitForTimeout(700); await scrollTo(p, 1500); }, map3: async p => { await ui(p, 'map'); await p.waitForTimeout(700); await scrollTo(p, 99999); },
  intro: async p => { await lvl(p, 'intro', 27); }, intro2: async p => { await lvl(p, 'intro', 48); }, introT: async p => { await lvl(p, 'intro', 't12'); },
  game: async p => { await lvl(p, 'game', 40); await p.waitForTimeout(2200); }, game1: async p => { await lvl(p, 'game', 12); await p.waitForTimeout(2200); },
  pause: async p => { await lvl(p, 'game', 40); await p.waitForTimeout(1200); await click(p, '[data-act=menu]'); },
  rules: async p => { await lvl(p, 'game', 40); await p.waitForTimeout(1200); await p.evaluate(() => { const e = document.querySelector('.screen-game:not(.is-leaving) .hud-round,.screen-game:not(.is-leaving) [data-act=rules]'); e?.click(); }); },
  cont: async p => { await lvl(p, 'game', 40); await p.waitForTimeout(1200); await p.evaluate(() => { const s = window.__skyv.session.state; s.over = true; s.won = false; s.movesLeft = 0; s.goals = (s.goals || []).map(g => ({ ...g, have: Math.max(0, (g.need || g.n || 1) - 1), done: false })); window.__skyv.ui.offerContinue(s); }); await p.waitForTimeout(900); },
  win: async p => { await lvl(p, 'game', 27); await p.waitForTimeout(900); await p.evaluate(async () => { const L = await import('/js/levels.js'); const s = window.__skyv.session, st = s.state; st.over = true; st.won = true; st.score = 9000; st.wonRound = 4; st.goals = []; st.level = { ...st.level, goals: [] }; if (st.progress) for (const k in st.progress) st.progress[k] = 999; window.__skyv.ui.result({ level: s.level, state: st, nearMiss: null }); }); await p.waitForTimeout(5200); },
  lose: async p => { await lvl(p, 'game', 40); await p.waitForTimeout(900); await p.evaluate(async () => { const s = window.__skyv.session, st = s.state; st.over = true; st.won = false; st.score = 800; window.__skyv.ui.result({ level: s.level, state: st, nearMiss: null }); }); await p.waitForTimeout(3500); },
  town: async p => { await town(p); await p.waitForTimeout(900); }, town2: async p => { await town(p); await scrollTo(p, h * .9); }, town3: async p => { await town(p); await scrollTo(p, h * 1.8); }, town4: async p => { await town(p); await scrollTo(p, 99999); },
  gazette: async p => { await town(p); await click(p, '[data-act=gazette]').catch(() => {}); await p.waitForTimeout(600); },
  wardrobe: async p => { await ui(p, 'wardrobe'); await p.waitForTimeout(1200); }, wardrobe2: async p => { await ui(p, 'wardrobe'); await p.waitForTimeout(700); await scrollTo(p, h * .9); },
  album: async p => { await ui(p, 'album'); await p.waitForTimeout(1200); }, album2: async p => { await ui(p, 'album'); await p.waitForTimeout(700); await scrollTo(p, h); },
  tour: async p => { await ui(p, 'home'); await p.waitForTimeout(600); await click(p, '[data-act=journey]'); await p.waitForTimeout(1200); }, tour2: async p => { await ui(p, 'home'); await p.waitForTimeout(600); await click(p, '[data-act=journey]'); await p.waitForTimeout(700); await scrollTo(p, h * .9); },
  toast: async p => { await ui(p, 'map'); await p.waitForTimeout(700); await p.evaluate(() => window.__skyv.ui.toast('Everything is saved. Nice work!', 9000)); await p.waitForTimeout(400); },
};
module.exports = { S, CF, URLS };
if (require.main === module) (async () => {
  const b = await chromium.launch(); const names = Object.keys(S).filter(n => !filt || new RegExp('^(' + filt + ')$').test(n));
  let s = JSON.parse(fs.readFileSync('/tmp/claude-0/s/784372650524/scratchpad/improve8/E/save-' + sv + '.json')); if (s.localStorage) s = s.localStorage; if (s['skyv-v2'] === undefined) s = { 'skyv-v2': s };
  let i = 0; const run = async () => { while (i < names.length) { const n = names[i++];
    const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: cs, deviceScaleFactor: +(process.env.DPR || 1) }); const p = await c.newPage(); p.on('pageerror', e => console.log(n, 'ERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log(n, m.text()); });
    await c.addInitScript(s => { if (!localStorage.getItem('skyv-v2')) for (const k in s) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k])); }, s);
    try { await p.goto(URLS[which]); await p.waitForFunction(() => window.__skyv?.ui); await p.waitForTimeout(500); await S[n](p); await p.waitForTimeout(700); await p.screenshot({ path: D + `${which}-${cfg}-${n}.png` });
      const ov = await p.evaluate(() => { const W = innerWidth; const o = []; for (const e of document.querySelectorAll('.screen:not(.is-leaving) *')) { if (e.closest('svg,.town-pan,.pan')) continue; const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1.5 || r.left < -1.5) && getComputedStyle(e).position !== 'absolute') o.push(e.className?.baseVal ?? e.className); } return [document.documentElement.scrollWidth > W ? 'SCROLLX' : '', ...new Set(o)].filter(Boolean).slice(0, 5).join('|'); }); if (ov) console.log(n, 'overflow', ov);
    } catch (e) { console.log(n, 'FAIL', e.message.slice(0, 160)); } await c.close(); } };
  await Promise.all([run(), run(), run(), run()]); await b.close(); console.log(which, cfg, 'ok');
})();
