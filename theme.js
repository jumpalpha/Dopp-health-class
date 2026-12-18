/* theme.js — light/dark switch for doppsclass.com (added 2026-11-10).
   - Each page has its own best default and remembers its own choice (DoppPagePref below, 2026-11-12).
   - html.dl = light mode. Arcade games always stay dark.
   - Puts a sun/moon button in the top nav (site nav, quest nav, or the Next.js nav), next to Search.
   - Classic light-by-design pages (chapters, checklist…) are darkened by dark_mode.js; in light mode
     we just let them be, and next_skin.js uses its light aurora.
   - Natively dark pages (home, chapter list, realms, arcade menu, quest) get light tokens below plus
     a sweep that turns their faint white overlays into faint dark ones.
   Loaded synchronously in <head> (directly on the Next.js pages, via dark_mode.js on classic pages). */
// Next.js pages don't load local-guard.js; bring it in so the demo account's badge + tour show there too.
(function () {
  if (window.DoppDemo) return;
  try { if (!localStorage.getItem('dopp_demo')) return; } catch (e) { return; }
  var s = document.createElement('script'); s.src = '/local-guard.js';
  (document.head || document.documentElement).appendChild(s);
})();
// Per-page light/dark default (2026-11-12): each page opens in the mode that reads best on it.
// Reading & paperwork pages open light, everything else dark (arcade games always dark).
// A student's sun/moon tap is remembered for THAT page only: localStorage 'dopp_theme@<page>'.
(function () {
  if (window.DoppPagePref) return;
  var LIGHT = /^(chapter\d\d|textreader|checklist|start|weight-control-quest|finance|reflection|mastery|review|parents|print_quest|sub_guide|wellness-255-signup-guide|family_quest|psa_challenge|cpr_aed_quest|cpr_checkoff|cpr_paper_aed|cpr_trainer_build|legacy-resources|vocab_engine)$/;
  var p = location.pathname, id;
  if (/\/textreader\//.test(p)) id = 'textreader';
  else { id = (p.split('/').pop() || '').replace(/\.html$/, ''); if (!id) id = p.split('/').filter(Boolean)[0] || 'home'; }
  window.DoppPagePref = {
    id: id, key: 'dopp_theme@' + id, defLight: LIGHT.test(id),
    light: function () { var v = null; try { v = localStorage.getItem(this.key); } catch (e) {} return v ? v === 'light' : this.defLight; },
    save: function (light) { try { localStorage.setItem(this.key, light ? 'light' : 'dark'); } catch (e) {} }
  };
})();
(function () {
  if (window.DoppThemeUI) return;
  var KEY = 'dopp_theme';
  var root = document.documentElement;
  var path = location.pathname;
  var file = (path.split('/').pop() || '').replace(/\.html$/, '');
  var GAME = /\/arcade\/play\//.test(path) || root.hasAttribute('data-app-name') ||
             /^(dopp_spin|germ_snipes|germ_snipes_classic|team_hangman|partner|trail|live|live_host|timer|print_quest|sub_guide)$/.test(file) ||
             /^game\d\d_/.test(file);
  var NEXT = !!document.querySelector('link[href*="/_next/static/"], script[src*="/_next/static/"]') || root.classList.contains('h-full');
  var QUEST = file === 'quest';
  if (NEXT) root.classList.add('dl-next');
  if (QUEST) root.classList.add('dl-native');
  if (NEXT) root.classList.add('dl-native');

  function saved() { return window.DoppPagePref.light() ? 'light' : 'dark'; }   // per page (DoppPagePref above)
  function isLight() { return !GAME && saved() === 'light'; }

  /* ---------------- styles ---------------- */
  var INK = '#15172b', MUTED = '#575b78', BG = '#f5f6fb';
  var css = [
    // shared toggle button (looks like the Search icon next to it)
    '.dl-tg{display:grid;place-items:center;width:36px;height:36px;border-radius:12px;border:0;background:none;padding:0;cursor:pointer;',
    '  color:#a3a6c8;transition:background .2s,color .2s,transform .2s;-webkit-tap-highlight-color:transparent;flex:none}',
    '.dl-tg:hover{background:rgba(255,255,255,.06);color:#eef0ff}',
    '.dl-tg:active{transform:scale(.92)}',
    '.dl-tg svg{width:18px;height:18px;display:block}',
    '.dl-tg .dl-sun{display:none}html.dl .dl-tg .dl-sun{display:block}html.dl .dl-tg .dl-moon{display:none}',
    'html.dl .dl-tg{color:' + MUTED + '}html.dl .dl-tg:hover{background:rgba(21,23,43,.06);color:' + INK + '}',
    'html.dl-switching *,html.dl-switching *::before,html.dl-switching *::after{transition:none!important}',
    '@media print{.dl-tg{display:none!important}}',

    /* ===== Next.js pages (home, chapters, realms, arcade menu) — Tailwind v4 tokens ===== */
    'html.dl.dl-next{color-scheme:light;--color-ink:' + BG + ';--color-ink-2:#ffffff;--color-fg:' + INK + ';--color-muted:' + MUTED + ';',
    '  --color-line:rgba(21,23,43,.11);--color-white:' + INK + ';background:' + BG + '}',
    // text that sits on gold/colored buttons stays dark
    'html.dl.dl-next .text-ink{color:#07071a!important}',
    // accent TEXT gets deeper versions so it reads on white (backgrounds keep the bright ones)
    'html.dl.dl-next [class*="text-gold"]{color:#9a6400!important}',
    'html.dl.dl-next [class*="text-amber"]{color:#b45309!important}',
    'html.dl.dl-next [class*="text-emerald"]{color:#047857!important}',
    'html.dl.dl-next [class*="text-sky"]{color:#0369a1!important}',
    'html.dl.dl-next [class*="text-crimson"],html.dl.dl-next [class*="text-rose"]{color:#be123c!important}',
    'html.dl.dl-next [class*="text-violet"]{color:#7c3aed!important}',
    'html.dl.dl-next .text-gradient{background:linear-gradient(115deg,#d97706 0%,#ea580c 45%,#e11d48 100%);-webkit-background-clip:text;background-clip:text}',
    // faint white glass cards -> frosted white (hover: variants keep the dark tint from --color-white)
    'html.dl.dl-next [class^="bg-white/"],html.dl.dl-next [class*=" bg-white/"]{background-color:rgba(255,255,255,.74)!important}',
    'html.dl.dl-next .glass{background:rgba(255,255,255,.78);box-shadow:0 10px 30px -18px rgba(21,23,43,.35)}',
    'html.dl.dl-next ::selection{color:' + INK + ';background:rgba(255,184,0,.35)}',
    // gold buttons: keep dark label even when it is inherited
    'html.dl.dl-next a.bg-gold,html.dl.dl-next button.bg-gold,html.dl.dl-next [class*="from-gold"]{color:#07071a}',

    /* ===== quest.html (same tokens, plain CSS variables) ===== */
    'html.dl.dl-native:not(.dl-next){color-scheme:light;--ink:' + BG + ';--ink-2:#ffffff;--fg:' + INK + ';--muted:' + MUTED + ';--line:rgba(21,23,43,.11);',
    '  --gold-ink:#9a6400;--card:rgba(21,23,43,.035)}',
    'html.dl.dl-native:not(.dl-next) ::selection{color:' + INK + '}',
    'html.dl.dl-native:not(.dl-next) .aurora b{opacity:.0}',
    'html.dl.dl-native:not(.dl-next) .site-nav nav, html.dl.dl-native:not(.dl-next) .mobile-menu{background:rgba(255,255,255,.82)!important}',
    'html.dl.dl-native:not(.dl-next) .icon-btn{color:' + MUTED + '}',
    'html.dl.dl-native:not(.dl-next) .text-gradient{background:linear-gradient(115deg,#d97706 0%,#ea580c 45%,#e11d48 100%);-webkit-background-clip:text;background-clip:text}',

    /* ===== classic pages restyled by next_skin.js (html.nxp) ===== */
    'html.dl.nxp{--gold:#ffd166;--gold-dim:#8a6d00;--text:' + INK + ';--dim:rgba(21,23,43,.66);--border:rgba(21,23,43,.12);--line:rgba(21,23,43,.12);--bg:#ffffff;',
    '  color-scheme:light;background:radial-gradient(60% 50% at 10% 0%,rgba(56,191,255,.13),transparent 70%),radial-gradient(50% 45% at 95% 12%,rgba(168,85,247,.10),transparent 70%),',
    '  radial-gradient(60% 50% at 50% 110%,rgba(255,159,28,.10),transparent 70%),' + BG + ' fixed!important}',
    'html.dl.nxp body{color:' + INK + '}',
    'html.dl.nxp body::before{background:linear-gradient(rgba(21,23,43,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(21,23,43,.035) 1px,transparent 1px);background-size:64px 64px}',
    'html.dl.nxp ::selection{color:' + INK + ';background:rgba(255,184,0,.35)}',
    'html.dl.nxp #pin-gate{background:radial-gradient(60% 50% at 10% 0%,rgba(56,191,255,.13),transparent 70%),' + BG + '!important}',
    'html.dl .nxn{background:rgba(255,255,255,.84)!important;border-color:rgba(21,23,43,.09)!important;box-shadow:0 10px 40px -18px rgba(21,23,43,.35)!important}',
    'html.dl .nxn-brand{color:' + INK + '!important}html.dl .nxn-brand em{color:' + MUTED + '}',
    'html.dl .nxn-links a{color:' + MUTED + '!important}html.dl .nxn-links a:hover,html.dl .nxn-links a[aria-current]{color:' + INK + '!important}',
    'html.dl .nxn-ic{color:' + MUTED + '!important}html.dl .nxn-ic:hover{background:rgba(21,23,43,.06)!important;color:' + INK + '!important}',
    'html.dl .nxn-menu{background:rgba(255,255,255,.96)!important;border-color:rgba(21,23,43,.09)!important}',
    'html.dl .nxn-menu a{color:' + MUTED + '!important}html.dl .nxn-menu a:hover,html.dl .nxn-menu a[aria-current]{background:rgba(21,23,43,.05)!important;color:' + INK + '!important}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'dl-theme-style';
  st.textContent = css;
  (document.head || root).appendChild(st);

  /* ---------------- faint white overlays -> faint dark (natively dark pages only) ---------------- */
  var swept = [];
  function rgba(s) {
    var m = s && s.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);
    if (!m) return null;
    var a = m[4] == null ? 1 : (m[4].slice(-1) === '%' ? parseFloat(m[4]) / 100 : +m[4]);
    return { r: +m[1], g: +m[2], b: +m[3], a: a };
  }
  function whiteTint(c) { return c && c.r > 235 && c.g > 235 && c.b > 235 && c.a > 0 && c.a < 0.3; }
  function whiteCard(c) { return 'rgba(255,255,255,' + Math.min(0.9, 0.6 + c.a * 3).toFixed(2) + ')'; }   // faint glass -> frosted white
  function darkTint(c) { return 'rgba(21,23,43,' + Math.min(0.14, Math.max(0.035, c.a * 1.3)).toFixed(3) + ')'; }
  function set(el, p, v) {
    if (!el.__dl) { el.__dl = {}; swept.push(el); }
    if (!(p in el.__dl)) el.__dl[p] = [el.style.getPropertyValue(p), el.style.getPropertyPriority(p)];
    el.style.setProperty(p, v, 'important');
  }
  function sweep(top) {
    // Natively dark pages: overlays + text. Classic light-by-design pages: only fix pale accent text.
    if (!root.classList.contains('dl') || GAME || !top || top.nodeType !== 1) return;
    var nat = root.classList.contains('dl-native');
    var els = [top].concat(Array.prototype.slice.call(top.querySelectorAll('*')));
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.__dlDone || /^(SCRIPT|STYLE|IMG|CANVAS|VIDEO|svg|path|IFRAME)$/.test(el.tagName) || el.closest('.dl-tg')) continue;
      el.__dlDone = true;
      var cs = getComputedStyle(el), c;
      if (nat && whiteTint(c = rgba(cs.backgroundColor))) set(el, 'background-color', whiteCard(c));
      var bi = cs.backgroundImage;
      if (nat && bi && bi.indexOf('gradient') >= 0 && /rgba\(255, 255, 255, 0\.\d+\)/.test(bi) && !/url\(/.test(bi)) {
        set(el, 'background-image', bi.replace(/rgba\(255, 255, 255, (0\.\d+)\)/g, function (m, a) { return whiteCard({ a: +a }); }));
      }
      ['top', 'right', 'bottom', 'left'].forEach(function (s) {
        if (nat && parseFloat(cs['border-' + s + '-width']) > 0 && whiteTint(c = rgba(cs['border-' + s + '-color']))) set(el, 'border-' + s + '-color', 'rgba(21,23,43,.12)');
      });
      // Classic dark-by-design pages (pet, mastery, leaderboards…): their dark panels and inputs stay dark
      // in light mode, but --text/--dim turn to ink above. Give each dark box its light text back. 2026-11-15
      if (!nat && darkBox(cs) && lum(rgba(cs.color)) < 110) {
        set(el, '--text', '#f4efff'); set(el, '--dim', '#b9b0d6'); set(el, 'color', '#f4efff');
        continue;
      }
      // plain near-white text that isn't on a dark/colored chip -> ink
      c = rgba(cs.color);
      if (!c || c.a < 0.5 || !hasText(el)) continue;
      if (c.r > 225 && c.g > 225 && c.b > 225) { if (nat && !onDark(el)) set(el, 'color', INK); continue; }
      // bright accent text (realm colors, gold labels) -> a deeper shade of the same hue
      if (0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 140 && !onDark(el)) set(el, 'color', deepen(c));
    }
  }
  function lum(c) { return c ? 0.299 * c.r + 0.587 * c.g + 0.114 * c.b : 255; }
  function darkBox(cs) {   // a solid dark background (color or gradient, no image)
    var bi = cs.backgroundImage;
    if (bi && bi !== 'none') {
      if (/url\(/.test(bi)) return false;
      var cols = (bi.match(/rgba?\([^)]*\)/g) || []).map(rgba).filter(function (x) { return x && x.a > 0.5; });
      if (cols.length) return cols.every(function (x) { return lum(x) < 80; });
    }
    var c = rgba(cs.backgroundColor);
    return !!c && c.a > 0.5 && lum(c) < 80;
  }
  function hasText(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.textContent.trim()) return true;
    return false;
  }
  function deepen(c) {
    var r = c.r / 255, g = c.g / 255, b = c.b / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0, s = 0, l = (mx + mn) / 2;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    var L = s < 0.2 ? 0.42 : (h >= 35 && h <= 75) ? 0.33 : (h > 75 && h < 200) ? 0.32 : 0.45;   // yellows/greens/cyans need to go darker to read on white
    return 'hsl(' + h.toFixed(0) + ',' + Math.min(100, s * 100).toFixed(0) + '%,' + (L * 100).toFixed(0) + '%)';
  }
  function onDark(el) {
    for (var n = el; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
      var cs = getComputedStyle(n), c = rgba(cs.backgroundColor);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && !/rgba\(21, 23, 43/.test(cs.backgroundImage)) {
        if (/url\(/.test(cs.backgroundImage)) return true;
        var cols = cs.backgroundImage.match(/rgba?\([^)]*\)/g) || [];
        var solid = cols.map(rgba).filter(function (x) { return x && x.a > 0.5; });
        if (solid.length) return solid.some(function (x) { return (0.299 * x.r + 0.587 * x.g + 0.114 * x.b) < 170; });
      }
      if (c && c.a > 0.5) return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) < 170;
    }
    return false;
  }
  function resweep() { if (!root.classList.contains('dl')) return; Array.prototype.forEach.call(document.querySelectorAll('*'), function (el) { el.__dlDone = false; }); sweep(document.body); }
  function unsweepOne(el) {
    var o = el.__dl; if (!o) return;
    for (var p in o) { if (o[p][0]) el.style.setProperty(p, o[p][0], o[p][1]); else el.style.removeProperty(p); }
    el.__dl = null;
    var i = swept.indexOf(el); if (i >= 0) swept.splice(i, 1);
  }
  function unsweep() {
    swept.forEach(function (el) {
      var o = el.__dl;
      for (var p in o) { if (o[p][0]) el.style.setProperty(p, o[p][0], o[p][1]); else el.style.removeProperty(p); }
      el.__dl = null;
    });
    swept = [];
    Array.prototype.forEach.call(document.querySelectorAll('*'), function (el) { el.__dlDone = false; });
  }
  var obs = null;
  function watch(on) {
    if (on && !obs && window.MutationObserver && document.body) {
      var q = [], again = [], t = null;
      obs = new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          if (m.type === 'attributes') { if (again.indexOf(m.target) < 0) again.push(m.target); return; }
          m.addedNodes.forEach(function (n) { if (n.nodeType === 1) q.push(n); });
        });
        if (!t) t = setTimeout(function () {
          t = null; var a = q, r = again; q = []; again = [];
          // A button/answer changed state (picked, pressed, right/wrong): undo our colors on it and look again.
          r.forEach(function (el) { if (el.isConnected) { unsweepOne(el); el.__dlDone = false; } });
          a.concat(r).forEach(function (n) { if (n.isConnected) sweep(n); });
          placeButton();
        }, 60);
      });
      obs.observe(document.body, { childList: true, subtree: true, attributes: true,
        attributeFilter: ['class', 'aria-pressed', 'aria-selected', 'aria-checked', 'data-state'] });
    } else if (!on && obs) { obs.disconnect(); obs = null; }
  }

  /* ---------------- apply ---------------- */
  function apply(light, fromUser) {
    root.classList.add('dl-switching');
    root.classList.toggle('dl', light);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) { if (!meta.__dlOrig) meta.__dlOrig = meta.content; meta.content = light ? '#f5f6fb' : meta.__dlOrig; }
    if (window.DoppTheme && window.DoppTheme.set && !GAME) window.DoppTheme.set(!light, true);   // classic pages: dark_mode.js
    if (document.body) {
      if (light) { sweep(document.body); watch(true); } else { watch(false); unsweep(); }
      if (light) setTimeout(function () { resweep(); }, 400);   // after next_skin/page scripts settle
    }
    paint();
    void root.offsetHeight;
    setTimeout(function () { root.classList.remove('dl-switching'); }, 30);
    if (fromUser) { try { document.dispatchEvent(new CustomEvent('dopp-theme', { detail: { light: light } })); } catch (e) {} }
  }
  function setLight(light) {
    window.DoppPagePref.save(light);
    apply(light, true);
  }
  if (isLight()) root.classList.add('dl');   // before first paint

  /* ---------------- the nav button ---------------- */
  var SUN = '<svg class="dl-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  var MOON = '<svg class="dl-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  function paint() {
    var on = root.classList.contains('dl');
    Array.prototype.forEach.call(document.querySelectorAll('.dl-tg'), function (b) {
      b.setAttribute('aria-label', on ? 'Switch to dark mode' : 'Switch to light mode');
      b.title = on ? 'Dark mode' : 'Light mode';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function placeButton() {
    if (GAME || !document.body) return;
    var search = document.querySelector('.nxn-right a[href*="search"], #site-nav .nav-right a[href*="search"], header nav a[aria-label="Search"]');
    if (!search || !search.parentNode) return;
    if (search.previousElementSibling && search.previousElementSibling.classList.contains('dl-tg')) return;
    var old = document.querySelector('.dl-tg'); if (old) old.remove();
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'dl-tg';
    b.innerHTML = SUN + MOON;
    b.addEventListener('click', function () { setLight(!root.classList.contains('dl')); });
    search.parentNode.insertBefore(b, search);
    paint();
  }
  // Next.js pages: touching React's DOM before it hydrates breaks hydration, so wait until it has.
  // Next.js mounts <next-route-announcer> only after hydration has committed — the safe signal.
  // Fallback (if it ever goes away): the page has loaded and the footer has been hydrated.
  var loaded = document.readyState === 'complete';
  window.addEventListener('load', function () { loaded = true; });
  function hydrated() {
    if (!NEXT) return true;
    if (document.querySelector('next-route-announcer')) return true;
    var n = document.querySelector('footer') || document.querySelector('header nav');
    if (!loaded || !n) return false;
    for (var k in n) if (k.indexOf('__reactFiber') === 0) return tries > 20;
    return false;
  }
  var tries = 0;
  function start() {
    if (!hydrated() && tries++ < 200) { setTimeout(start, 50); return; }
    placeButton();
    if (isLight()) apply(true);
    // React (Next.js pages) can re-render the nav after hydration; keep the button there.
    if (window.MutationObserver) {
      var t = null;
      new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; placeButton(); }, 80); })
        .observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('load', function () { if (!hydrated()) return; placeButton(); resweep(); });

  // other tabs
  window.addEventListener('storage', function (e) { if (e.key === window.DoppPagePref.key && !GAME) apply(e.newValue === 'light'); });

  window.DoppThemeUI = { set: setLight, isLight: function () { return root.classList.contains('dl'); } };
})();

/* Arcade Leaderboard links on the Next.js pages (added 2026-11-12).
   The Next.js build has no arcade leaderboard, so this adds:
   - "🏆 Leaderboard" in the top nav (desktop + phone menu), right after Arcade
   - on /arcade/: a gold button in the header, a leaderboard banner, and a tab in the sticky game bar
   Runs after React has hydrated and re-checks on client-side page changes. */
(function () {
  if (window.DoppArcadeLB) return; window.DoppArcadeLB = true;
  var URL = '/arcade_leaderboard.html';
  var css = '.alb-banner{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-top:28px;padding:18px 22px;border-radius:22px;text-decoration:none;color:#07071a;' +
    'background:linear-gradient(100deg,#ffd166,#ff9f1c 55%,#ff6b3d);box-shadow:0 14px 44px -14px rgba(255,159,28,.85);transition:transform .2s,box-shadow .2s}' +
    '.alb-banner:hover{transform:translateY(-2px);box-shadow:0 20px 54px -14px rgba(255,159,28,.95)}' +
    '.alb-banner .alb-ic{font-size:40px;line-height:1}' +
    '.alb-banner .alb-tx{flex:1;min-width:200px}' +
    '.alb-banner b{display:block;font:800 22px "Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-.01em}' +
    '.alb-banner small{display:block;font-size:14px;font-weight:600;opacity:.8;margin-top:2px}' +
    '.alb-banner .alb-go{font-weight:800;background:#07071a;color:#ffd166;padding:10px 16px;border-radius:14px;white-space:nowrap}' +
    '.alb-tab{background:rgba(255,209,102,.16)!important;color:#ffd166!important;border:1px solid rgba(255,209,102,.5)!important;font-weight:800!important}' +
    'html.dl .alb-tab{color:#9a6400!important}' +
    '.alb-nav{color:#ffd166!important}html.dl .alb-nav{color:#9a6400!important}';
  function addCss() {
    if (document.getElementById('alb-css')) return;
    var st = document.createElement('style'); st.id = 'alb-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }
  function navLinks() {
    Array.prototype.forEach.call(document.querySelectorAll('header a[href="/arcade/"], header a[href="/arcade"]'), function (a) {
      var n = a.nextElementSibling;
      if (n && n.getAttribute('href') === URL) return;
      // copy a plain (never-active) link from the same menu so it matches the desktop bar or the phone menu
      var tpl = a.parentNode.querySelector('a[href="/quest.html"]');
      if (!tpl) return;
      var c = tpl.cloneNode(false);
      c.setAttribute('href', URL);
      c.removeAttribute('aria-current');
      c.className = (c.className || '') + ' alb-nav';
      c.textContent = '🏆 Leaderboard';
      a.parentNode.insertBefore(c, a.nextSibling);
    });
  }
  function arcadePage() {
    if (!/^\/arcade\/?$/.test(location.pathname)) return;
    var bar = document.querySelector('main a[href="#sprite"]');
    bar = bar && bar.parentNode;
    if (bar && !bar.querySelector('.alb-tab')) {
      var t = bar.firstElementChild.cloneNode(false);
      t.setAttribute('href', URL); t.className += ' alb-tab'; t.textContent = '🏆 Leaderboard';
      bar.insertBefore(t, bar.firstChild);
    }
    if (bar && !document.querySelector('.alb-banner')) {
      var b = document.createElement('a');
      b.className = 'alb-banner'; b.href = URL;
      b.innerHTML = '<span class="alb-ic">🏆</span><span class="alb-tx"><b>Arcade Leaderboard</b><small>Top scores for every game, Arcade Champions and Class Wars. Is your name on the board?</small></span><span class="alb-go">See the leaderboard →</span>';
      bar.parentNode.insertBefore(b, bar);
    }
    var hall = document.querySelector('main a.glass[href="/leaderboard.html"]');
    if (hall && !hall.parentNode.querySelector('.alb-hdr')) {
      var g = hall.nextElementSibling ? hall.nextElementSibling.cloneNode(false) : hall.cloneNode(false);
      g.setAttribute('href', URL); g.className += ' alb-hdr'; g.textContent = '🏆 Arcade Leaderboard';
      hall.parentNode.insertBefore(g, hall);
    }
  }
  var queued = false;
  // navLinks() retired 2026-12-03: the Arcade Leaderboard now lives in the Leaderboards ▾ menu (nav_menu.js).
  function run() { queued = false; addCss(); arcadePage(); }
  function schedule() { if (!queued) { queued = true; setTimeout(run, 60); } }
  function start() {
    // Next.js pages only (classic pages get the link from next_skin.js)
    if (!document.querySelector('link[href*="/_next/static/"], script[src*="/_next/static/"]')) return;
    run();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  // wait for React to hydrate first so we don't trip a hydration mismatch
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', function () { setTimeout(start, 300); });
})();

/* Arcade "Activities" section on the Next.js /arcade/ page (added 2026-11-12).
   Activities are things to make or do, not games to win. First one: the Art Studio (art_studio.html).
   Adds an "🎨 Activities" tab in the sticky game bar and a section after Partner Games,
   built by copying the Partner Games section so it matches the page. Add more cards to ACTS. */
(function () {
  if (window.DoppArcadeActs) return; window.DoppArcadeActs = true;
  var ACTS = [
    { href: '/art_studio.html', img: '/art/art_studio.png', title: 'Art Studio', badge: '✨ New',
      text: 'Random curvy lines make the spaces. Decorate them with 100 designs and your own colors, then download or print it.' }
  ];
  function build() {
    if (!/^\/arcade\/?$/.test(location.pathname)) return;
    var partner = document.getElementById('partner');
    if (!partner || document.getElementById('activities')) return;
    var sec = partner.cloneNode(true);
    sec.id = 'activities';
    var eyebrow = sec.querySelector('.font-mono');
    if (eyebrow && eyebrow.lastChild) eyebrow.lastChild.textContent = 'Create & relax';
    var h2 = sec.querySelector('h2'); if (h2) h2.textContent = 'Activities';
    var p = sec.querySelector('h2 + p'); if (p) p.textContent = 'Not every visit needs a high score. Make something, slow down, and take a mindful break.';
    var grid = sec.querySelector('.grid'), tpl = grid && grid.querySelector('a');
    if (!grid || !tpl) return;
    grid.innerHTML = '';
    ACTS.forEach(function (a) {
      var c = tpl.cloneNode(true);
      c.setAttribute('href', a.href); c.style.setProperty('--accent', '#FF6BCB');
      var img = c.querySelector('img'); if (img) { img.setAttribute('src', a.img); img.removeAttribute('srcset'); }
      var badge = c.querySelector('.rounded-full'); if (badge) badge.textContent = a.badge;
      var h3 = c.querySelector('h3'); if (h3) h3.textContent = a.title;
      var d = c.querySelector('h3 + p'); if (d) d.textContent = a.text;
      var play = c.querySelector('.mt-auto .inline-flex'); if (play && play.lastChild) play.lastChild.textContent = ' Create';
      grid.appendChild(c);
    });
    partner.parentNode.insertBefore(sec, partner.nextSibling);
  }
  function tab() {
    if (!/^\/arcade\/?$/.test(location.pathname)) return;
    var t = document.querySelector('main a[href="#partner"]');
    if (!t || t.parentNode.querySelector('a[href="#activities"]')) return;
    var n = t.cloneNode(false); n.setAttribute('href', '#activities'); n.textContent = '🎨 Activities';
    t.parentNode.insertBefore(n, t.nextSibling);
  }
  var queued = false;
  function run() { queued = false; build(); tab(); }
  function schedule() { if (!queued) { queued = true; setTimeout(run, 80); } }
  function start() {
    if (!document.querySelector('link[href*="/_next/static/"], script[src*="/_next/static/"]')) return;
    run();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', function () { setTimeout(start, 300); });
  // arriving from another page with #activities in the link: scroll once the section exists
  if (location.hash === '#activities') {
    var tries = 0, iv = setInterval(function () { var s = document.getElementById('activities'); if (s || ++tries > 40) { clearInterval(iv); if (s) s.scrollIntoView(); } }, 150);
  }
})();

/* Arcade "Puzzles" section on the Next.js /arcade/ page (added 2026-12-09).
   40 logic puzzles live on puzzles.html (play page: puzzle_play.html?p=<key>). This adds a "🧩 Puzzles" tab
   in the sticky game bar and a section after Activities (copied from Partner Games so it matches the page),
   showing the featured puzzles plus a "See all 40" card. Featured list = PUZZ below. */
(function () {
  if (window.DoppArcadePuzzles) return; window.DoppArcadePuzzles = true;
  var PUZZ = [
    { key: 'lightup', title: 'Light Up', text: 'Place light bulbs so every square is lit, without two bulbs shining on each other.' },
    { key: 'tents', title: 'Tents', text: 'Camp next to every tree. Edge numbers say how many tents go in each row.' },
    { key: 'bridges', title: 'Bridges', text: 'Connect the islands with the right number of bridges. No crossing!' },
    { key: 'mines', title: 'Mines', text: 'Minesweeper where you never have to guess. Pure logic.' }
  ];
  function build() {
    if (!/^\/arcade\/?$/.test(location.pathname)) return;
    var partner = document.getElementById('partner');
    if (!partner || document.getElementById('puzzles')) return;
    var after = document.getElementById('activities') || partner;
    var sec = partner.cloneNode(true);
    sec.id = 'puzzles';
    var eyebrow = sec.querySelector('.font-mono');
    if (eyebrow && eyebrow.lastChild) eyebrow.lastChild.textContent = 'Brain training · 40 puzzles';
    var h2 = sec.querySelector('h2'); if (h2) h2.textContent = 'Puzzles';
    var p = sec.querySelector('h2 + p'); if (p) p.textContent = 'Logic puzzles with one true answer and no guessing. Solve 10 different ones to become a Puzzle Master.';
    var grid = sec.querySelector('.grid'), tpl = grid && grid.querySelector('a');
    if (!grid || !tpl) return;
    grid.innerHTML = '';
    function card(href, img, title, badge, text, cta, accent) {
      var c = tpl.cloneNode(true);
      c.setAttribute('href', href); c.style.setProperty('--accent', accent);
      var im = c.querySelector('img'); if (im) { im.setAttribute('src', img); im.removeAttribute('srcset'); im.style.objectFit = 'cover'; im.style.background = '#ddd6e5'; }
      var b = c.querySelector('.rounded-full'); if (b) b.textContent = badge;
      var h3 = c.querySelector('h3'); if (h3) h3.textContent = title;
      var d = c.querySelector('h3 + p'); if (d) d.textContent = text;
      var play = c.querySelector('.mt-auto .inline-flex'); if (play && play.lastChild) play.lastChild.textContent = ' ' + cta;
      grid.appendChild(c);
    }
    PUZZ.forEach(function (z) { card('/puzzle_play.html?p=' + z.key, '/puzzles/thumbs/' + z.key + '.png', z.title, '🧩 Puzzle', z.text, 'Solve', '#38BFFF'); });
    card('/puzzles.html', '/puzzles/thumbs/all.png', 'See all 40 puzzles', '✨ New', 'Numbers, grids, loops, sliders and detective puzzles. Track which ones you have solved.', 'Browse', '#FFD700');
    after.parentNode.insertBefore(sec, after.nextSibling);
  }
  function tab() {
    if (!/^\/arcade\/?$/.test(location.pathname)) return;
    var t = document.querySelector('main a[href="#activities"]') || document.querySelector('main a[href="#partner"]');
    if (!t || t.parentNode.querySelector('a[href="#puzzles"]')) return;
    var n = t.cloneNode(false); n.setAttribute('href', '#puzzles'); n.textContent = '🧩 Puzzles';
    t.parentNode.insertBefore(n, t.nextSibling);
  }
  var queued = false;
  function run() { queued = false; build(); tab(); }
  function schedule() { if (!queued) { queued = true; setTimeout(run, 80); } }
  function start() {
    if (!document.querySelector('link[href*="/_next/static/"], script[src*="/_next/static/"]')) return;
    run();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'complete') setTimeout(start, 350);
  else window.addEventListener('load', function () { setTimeout(start, 350); });
  if (location.hash === '#puzzles') {
    var tries = 0, iv = setInterval(function () { var s = document.getElementById('puzzles'); if (s || ++tries > 40) { clearInterval(iv); if (s) s.scrollIntoView(); } }, 150);
  }
})();

/* Sprite Brawl card on the Next.js /arcade/ page (added 2026-12-17).
   Copies the Sprite Dodge card so it matches, and puts Sprite Brawl just before it with a "New" badge. */
(function () {
  if (window.DoppArcadeBrawl) return; window.DoppArcadeBrawl = true;
  function build() {
    if (!/^\/arcade\/?$/.test(location.pathname)) return;
    if (document.querySelector('main a[href="/sprite_brawl.html"]')) return;
    var ref = document.querySelector('main a[href="/dopp_corner.html"]');
    if (!ref) return;
    var c = ref.cloneNode(true);
    c.setAttribute('href', '/sprite_brawl.html'); c.style.setProperty('--accent', '#FF3B5C');
    var img = c.querySelector('img'); if (img) { img.setAttribute('src', '/art/sprite_brawl.png?v=2'); img.removeAttribute('srcset'); }
    var badge = c.querySelector('.rounded-full'); if (badge) badge.textContent = '✨ Rebuilt';
    var h3 = c.querySelector('h3'); if (h3) h3.textContent = 'Sprite Brawl';
    var d = c.querySelector('h3 + p'); if (d) d.textContent = 'Team up 3 vs 3 against the junk food gang. Grab vitamins, charge your Super, unlock brawlers.';
    var goal = c.querySelector('.mt-auto .font-mono'); if (goal) goal.textContent = '🎯 Win trophies';
    ref.parentNode.insertBefore(c, ref);
  }
  var queued = false;
  function schedule() { if (!queued) { queued = true; setTimeout(function () { queued = false; build(); }, 80); } }
  function start() {
    if (!document.querySelector('link[href*="/_next/static/"], script[src*="/_next/static/"]')) return;
    build();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', function () { setTimeout(start, 300); });
})();

/* Lunch Line Legends card on the Next.js /arcade/ page (added 2026-12-18).
   Copies the Sprite Dodge card so it matches, and puts Lunch Line Legends just before it with a "New" badge. */
(function () {
  if (window.DoppArcadeLunch) return; window.DoppArcadeLunch = true;
  function build() {
    if (!/^\/arcade\/?$/.test(location.pathname)) return;
    if (document.querySelector('main a[href="/lunch_legends.html"]')) return;
    var ref = document.querySelector('main a[href="/dopp_corner.html"]');
    if (!ref) return;
    var c = ref.cloneNode(true);
    c.setAttribute('href', '/lunch_legends.html'); c.style.setProperty('--accent', '#FFB52E');
    var img = c.querySelector('img'); if (img) { img.setAttribute('src', '/art/lunch_legends.png'); img.removeAttribute('srcset'); }
    var badge = c.querySelector('.rounded-full'); if (badge) badge.textContent = '✨ New';
    var h3 = c.querySelector('h3'); if (h3) h3.textContent = 'Lunch Line Legends';
    var d = c.querySelector('h3 + p'); if (d) d.textContent = 'Send real food down three lunch lines, build a Balanced Plate and shut down the junk food gang.';
    var goal = c.querySelector('.mt-auto .font-mono'); if (goal) goal.textContent = '🎯 Beat 12 rivals';
    ref.parentNode.insertBefore(c, ref);
  }
  var queued = false;
  function schedule() { if (!queued) { queued = true; setTimeout(function () { queued = false; build(); }, 80); } }
  function start() {
    if (!document.querySelector('link[href*="/_next/static/"], script[src*="/_next/static/"]')) return;
    build();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', function () { setTimeout(start, 300); });
})();

/* Coin Quest card on the Next.js /arcade/ page (added 2026-11-13).
   Copies the "How Smart Am I?" card so it matches, and puts Coin Quest right after it. */
(function () {
  if (window.DoppArcadeCoin) return; window.DoppArcadeCoin = true;
  function build() {
    if (!/^\/arcade\/?$/.test(location.pathname)) return;
    if (document.querySelector('main a[href="/coin_quest.html"]')) return;
    var ref = document.querySelector('main a[href="/arcade/play/how_smart"]');
    if (!ref) return;
    var c = ref.cloneNode(true);
    c.setAttribute('href', '/coin_quest.html'); c.style.setProperty('--accent', '#FFD700');
    var img = c.querySelector('img'); if (img) { img.setAttribute('src', '/art/coin_quest.png'); img.removeAttribute('srcset'); }
    var badge = c.querySelector('.rounded-full'); if (badge) badge.textContent = '✨ New';
    var h3 = c.querySelector('h3'); if (h3) h3.textContent = 'Coin Quest';
    var d = c.querySelector('h3 + p'); if (d) d.textContent = 'Answer chapter questions to earn coins, buy upgrades, and reach $5,000 before time runs out.';
    var goal = c.querySelector('.mt-auto .font-mono'); if (goal) goal.textContent = '🎯 Reach $5,000';
    ref.parentNode.insertBefore(c, ref.nextSibling);
  }
  var queued = false;
  function schedule() { if (!queued) { queued = true; setTimeout(function () { queued = false; build(); }, 80); } }
  function start() {
    if (!document.querySelector('link[href*="/_next/static/"], script[src*="/_next/static/"]')) return;
    build();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', function () { setTimeout(start, 300); });
})();
// Returning students (remembered device) land on Today on their first home-page visit each day (2026-11-18).
(function () {
  try {
    var p = location.pathname, home = p === '/' || p === '/index.html';
    if (!home && !/\/welcome(\.html)?$/.test(p)) return;
    if (/[?&]home\b/.test(location.search)) return;                       // /?home skips it
    if (window.top !== window.self) return;                                   // not inside the tour's previews
    var day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' }).format(new Date());
    if (localStorage.getItem('dopp_today_seen') === day) return;
    localStorage.setItem('dopp_today_seen', day);
    if (!home) return;                                                        // visiting Today counts as seen
    var r = JSON.parse(localStorage.getItem('dopp_remember') || 'null');
    if (r && r.sid && (r.perm || !r.exp || Date.now() < r.exp)) location.replace('/welcome.html');
  } catch (e) {}
})();
// New-student help (2026-11-18): "Start Here"/"Today" menu link, ❓ Help button, home banner.
// Delete these lines to turn it off everywhere.
(function () {
  if (window.DoppStudentGuide || document.querySelector('script[src="/student_guide.js"]')) return;
  var s = document.createElement('script'); s.src = '/student_guide.js'; s.defer = true;
  (document.head || document.documentElement).appendChild(s);
})();
// Dopp Spin (2026-12-03): the upgraded classroom wheel lives at /dopp_spin.html, so the arcade card opens it
// instead of the older Next.js version (capture phase beats Next's client-side link handling).
document.addEventListener('click', function (e) {
  var a = e.target && e.target.closest && e.target.closest('a[href^="/arcade/play/dopp_spin"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault(); e.stopPropagation(); location.href = '/dopp_spin.html';
}, true);
// Top menu extras (2026-12-03): Today, Units ▾, Classwork, Leaderboards ▾. See nav_menu.js.
(function () {
  if (window.DoppNavMenu || document.querySelector('script[src="/nav_menu.js"]')) return;
  var s = document.createElement('script'); s.src = '/nav_menu.js'; s.defer = true;
  (document.head || document.documentElement).appendChild(s);
})();
// Teacher Quick Tools (2026-12-17): 🧑‍🏫 button on Mr. Dopp's teacher test account only. See teacher_quick.js.
(function () {
  if (window.DoppTeacherQuick || document.querySelector('script[src="/teacher_quick.js"]')) return;
  var s = document.createElement('script'); s.src = '/teacher_quick.js'; s.defer = true;
  (document.head || document.documentElement).appendChild(s);
})();
