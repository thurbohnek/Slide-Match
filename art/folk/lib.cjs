const { chromium } = require('playwright');
const OUT = __dirname + '/shots/', URL = 'http://localhost:8796/';
const st = (n, s=3) => Object.fromEntries([...Array(n)].map((_, i) => [i + 1, { stars: s, best: 5000 }]));
const seq = n => Object.fromEntries([...Array(n)].map((_, i) => [i + 1, true]));
const NAMES=['Momo','Ziggy','Nell','Otto','Bean','Juno','Kit','Milo','Poppy','Rex','Bibi','Tuk'];
const NICK=['the Brave','the Sleepy','the Bouncy','the Quick','the Tiny','the Loud'];
const roster = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: NAMES[i % 12], nick: NICK[i % 6], color: i % 6, hood: ['bear','bunny','cat','frog','dino','unicorn'][i % 6], levelId: 1 + i % 40, levelName: 'The Lifter', line: 'I love puddles.', date: '2026-12-01' }));
function save(total, o = {}) {
  const w = [.19, .15, .18, .17, .16, .15]; let p = w.map(x => Math.floor(total * x)); p[0] += total - p.reduce((a, b) => a + b, 0);
  return { levels: st(o.levels ?? 48, o.stars ?? 3), seenIntro: seq(48), totalRescued: total, people: o.people || p, boosters: { hammer: 5, plus: 5, shuffle: 5 }, chests: 99, chestsOld: 0, storySeen: seq(12),
    town: { built: o.built ?? ['houses','bakery','square','garden','circus','fountain','carousel','bandstand','ferris','bridge'], spent: o.spent ?? 0 }, album: o.album ?? { }, roster: roster(o.roster ?? 14), rosterN: 14,
    tour: { best: 0, stops: Object.fromEntries([...Array(o.tour ?? 0)].map((_, i) => [i + 1, { stars: 2, best: 100 }])) }, winStreak: o.streak ?? 0, ...o.extra };
}
async function open(o = {}) {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: o.vp || { width: 390, height: 740 }, hasTouch: o.touch !== false, isMobile: o.touch !== false, deviceScaleFactor: o.dsf || 2, colorScheme: o.dark ? 'dark' : 'light', reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); const logs = [];
  p.on('pageerror', e => logs.push('PAGEERROR ' + e.message + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') logs.push(m.text()); });
  if (o.data) { await p.goto(URL + 'SPEC.md'); await p.evaluate(d => { localStorage.clear(); localStorage.setItem('skyv-v2', JSON.stringify(d)); localStorage.setItem('skyv-v2-gazette', JSON.stringify(Array.from({length:12},(_, i) => String(i + 1)).concat(['tour-10','tour-20']))); }, o.data); }
  await p.goto(URL); await p.waitForFunction(() => window.__skyv, null, { timeout: 15000 }); await p.waitForTimeout(o.wait ?? 900);
  return { b, ctx, p, logs, shot: (n, x) => p.screenshot({ path: OUT + n + '.png', ...x }) };
}
module.exports = { open, save, OUT, URL, roster };
