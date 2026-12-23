// early.js – runs before everything else: tells the browser which pictures the first screen needs for THIS player (their hood, light or
// dark), in the order they matter. Only hints; if storage or anything else is blocked, nothing breaks. No imports, so it runs at once.
(function () {
  var hood = 'bear', dark = false, d = document, base = (d.currentScript && d.currentScript.src || '').replace(/js\/early\.js.*$/, '');
  try { dark = matchMedia('(prefers-color-scheme:dark)').matches; } catch (e) {}
  try { var t = localStorage.getItem('skyv-theme'); if (t === 'dark' || t === 'light') dark = t === 'dark'; } catch (e) {}
  try { var h = JSON.parse(localStorage.getItem('skyv-v2')).hood; if (/^(bear|bunny|cat|frog|dino|unicorn)$/.test(h)) hood = h; } catch (e) {}
  if (!base) return;
  // the modules, all at once instead of one level of imports after the other
  'ui board engine figures store levels audio sprites.data gags life fx sprites photo town3d townflat scenes stage tilepaint tilecanvas pets flatdraw icons'.split(' ').forEach(function (n) {
    var l = d.createElement('link'); l.rel = 'modulepreload'; l.href = base + 'js/' + n + '.js'; d.head.appendChild(l);
  });
  ['home-' + (dark ? 'dark' : 'light'), 'logo', 'rig', 'h' + hood].forEach(function (n, i) {
    var l = d.createElement('link'); l.rel = 'preload'; l.setAttribute('as', 'image'); l.type = 'image/webp'; if (i < 2) l.setAttribute('fetchpriority', 'high');
    if (i && self.origin === 'null') l.crossOrigin = 'anonymous';      // must match how sprites.js asks for it, or it is fetched twice
    l.href = base + 'img/' + n + '.webp'; d.head.appendChild(l);
  });
})();
