// node go.cjs SAVE WxH light|dark OUTPREFIX step step ...   (one browser, screenshots dpr 2)
const { chromium } = require('playwright'), fs = require('fs');
const SP = process.env.LOOKS || '/tmp/claude-0/s/784372650524/scratchpad/';
const [,, save, size, theme, pre, ...steps] = process.argv; const [w, h] = size.split('x').map(Number);
const URL = process.env.URL || 'http://localhost:8796/', DPR = +(process.env.DPR || 2);
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, deviceScaleFactor: DPR, hasTouch: w < 1000, isMobile: w < 1000, reducedMotion: process.env.RM ? 'reduce' : 'no-preference' });
  const EXTRA = process.env.PATCH || '';
  if (save !== 'new') { let s = JSON.parse(fs.readFileSync(save.includes('/') ? save : SP + 'improve8/E/save-' + save + '.json')); if (s.localStorage) s = s.localStorage; if (s['skyv-v2'] === undefined) s = { 'skyv-v2': s };
    for (const k in s) if (typeof s[k] !== 'string') s[k] = JSON.stringify(s[k]);
    if (EXTRA) { const d = JSON.parse(s['skyv-v2']); new Function('d', EXTRA)(d); s['skyv-v2'] = JSON.stringify(d); }
    await c.addInitScript(s => { if (!localStorage.getItem('skyv-v2')) for (const k in s) localStorage.setItem(k, s[k]); }, s); }
  const p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('con', m.text().slice(0, 200)); });
  await p.goto(URL);
  if (steps[0] === 'boot') { await p.waitForTimeout(+(process.env.BOOTMS || 60)); await p.screenshot({ path: `${SP}look/shots/${pre}-boot.png` }); }
  await p.waitForFunction(() => window.__skyv?.ui, null, { timeout: 40000 }); await p.waitForTimeout(1800);
  let n = 0;
  for (const st of steps) { if (st === 'boot') continue; const [cmd, ...a] = st.split(':'), arg = a.join(':'); let name = String(++n).padStart(2, '0') + '-' + st.replace(/[^\w]+/g, '_').slice(0, 30);
    try {
      if (cmd === 'w') { await p.waitForTimeout(+arg); continue; }
      if (cmd === 'js') { const r = await p.evaluate(arg); if (r !== undefined && r !== null) console.log('js', JSON.stringify(r)); continue; }
      if (cmd === 'click') { await p.evaluate(s => { const e = [...document.querySelectorAll('.screen:not(.is-leaving) ' + s + ', .toast ' + s)].find(e => e.offsetParent !== null) || document.querySelector(s); if (!e) throw Error('no ' + s); e.click(); }, arg); await p.waitForTimeout(700); continue; }
      if (cmd === 'esc') { await p.keyboard.press('Escape'); await p.waitForTimeout(600); continue; }
      if (cmd === 'lv') { await p.evaluate(async id => { const L = await import('/js/levels.js'), S = await import('/js/store.js'); __skyv.startLevel(id[0] === 't' ? (S.tourLevelFor ? S.tourLevelFor(__skyv.ui.data, +id.slice(1)) : L.tourLevel(+id.slice(1))) : L.LEVELS.find(l => l.id === +id), {}); }, arg); await p.waitForTimeout(3300); await p.screenshot({ path: `${SP}look/shots/${pre}-${name}.png` }); continue; }
      if (cmd === 'intro') { await p.evaluate(async id => { const L = await import('/js/levels.js'), S = await import('/js/store.js'); __skyv.ui.intro(id[0] === 't' ? S.tourLevelFor(__skyv.ui.data, +id.slice(1)) : L.LEVELS.find(l => l.id === +id)); }, arg); await p.waitForTimeout(1500); await p.screenshot({ path: `${SP}look/shots/${pre}-${name}.png` }); continue; }
      if (cmd === 'ui') { await p.evaluate(s => { const [f, x] = s.split('='); __skyv.ui[f](x ? JSON.parse(x) : undefined); }, arg); await p.waitForTimeout(1700); await p.screenshot({ path: `${SP}look/shots/${pre}-${name}.png` }); continue; }
      if (cmd === 'shot') { await p.screenshot({ path: `${SP}look/shots/${pre}-${arg}.png` }); continue; }
      if (cmd === 'win' || cmd === 'lose') { // win:LEVEL:stars
        await p.evaluate(async ([won, a]) => { const [id, st] = a.split(','); const L = await import('/js/levels.js'), S = await import('/js/store.js'); const lv = id[0] === 't' ? S.tourLevelFor(__skyv.ui.data, +id.slice(1)) : L.LEVELS.find(l => l.id === +id);
          const s = __skyv.engine.newGame(lv); s.over = true; s.won = won; const t = lv.starRounds || [4, 3]; s.wonRound = +st === 3 ? t[1] : +st === 2 ? t[0] : t[0] + 1; s.round = s.wonRound + 1; s.score = 3420; s.stats.removedByColor = s.stats.removedByColor.map((x, i) => won ? 14 + i * 3 : 6 + i); s.log = [{ roundPoints: 340 }, { roundPoints: 820 }, { roundPoints: 1240 }];
          if (!won) s.wonRound = null; __skyv.ui.result({ level: lv, state: s, ...(st ? { stars: +st } : {}), won }); }, [cmd === 'win', arg]);
        await p.waitForTimeout(4200); await p.screenshot({ path: `${SP}look/shots/${pre}-${name}.png` }); continue; }
      if (cmd === 'scroll') { await p.evaluate(y => { const e = [document.scrollingElement, ...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 20 && (e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY))).sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0]; if (e) e.scrollTop = +y; }, arg); await p.waitForTimeout(700); await p.screenshot({ path: `${SP}look/shots/${pre}-${name}.png` }); continue; }
      console.log('??', st);
    } catch (e) { console.log('step', st, e.message.slice(0, 160)); }
  }
  await b.close();
})();
