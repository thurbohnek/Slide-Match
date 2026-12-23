// early.js – runs before everything else: tells the browser which pictures the first screen needs for THIS player (their hood, light or
// dark, phones: the middle of the landscape, as homePic in scenes.js), in the order they matter. Only hints; if storage or anything else is blocked, nothing breaks. No imports, so it runs at once.
// The build (art/build) puts this into index.html, without the part between the dev marks.
(function () {
  var hood = 'bear', dark = false, d = document, base = (d.currentScript && d.currentScript.src || '').replace(/js\/early\.js.*$/, '');
  try { dark = matchMedia('(prefers-color-scheme:dark)').matches; } catch (e) {}
  try { var t = localStorage.getItem('skyv-theme'); if (t === 'dark' || t === 'light') dark = t === 'dark'; } catch (e) {}
  try { var h = JSON.parse(localStorage.getItem('skyv-v2')).hood; if (/^(bear|bunny|cat|frog|dino|unicorn)$/.test(h)) hood = h; } catch (e) {}
  //<dev
  if (!base) return;
  // the modules of the home screen, all at once instead of one level of imports after the other
  'ui parts base figures store levels audio sprites.data sprites tint scenes icons'.split(' ').forEach(function (n) {
    var l = d.createElement('link'); l.rel = 'modulepreload'; l.href = base + 'js/' + n + '.js'; d.head.appendChild(l);
  });
  //dev>
  ['home-' + (dark ? 'dark' : 'light') + (innerWidth <= 480 ? '-p' : ''), 'logo', 'rig', 'h' + hood].forEach(function (n, i) {
    var l = d.createElement('link'); l.rel = 'preload'; l.setAttribute('as', 'image'); l.type = 'image/webp'; if (i < 2) l.setAttribute('fetchpriority', 'high');
    if (i && self.origin === 'null') l.crossOrigin = 'anonymous';      // must match how sprites.js asks for it, or it is fetched twice
    l.href = base + 'img/' + n + '.webp'; d.head.appendChild(l);
  });
})();
