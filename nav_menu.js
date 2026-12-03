/* nav_menu.js — the top menu's extra items (2026-12-03, Orion's choice "A"). Loaded by theme.js on every page.
 * The menus themselves (Next.js bar, next_skin.js bar on classic pages, quest.html) only list
 *   My Quest · My Sprite · Arcade
 * and this file adds, in order:
 *   Today (Start Here when signed out) · Units ▾ (Realms, Chapters) · Classwork · Leaderboards ▾ (Arcade Leaderboard, Hall)
 * Desktop bar: the ▾ items open a small dropdown on click/tap. Phone menus: they open inline.
 * Home was dropped from the menu: the ⚔ logo goes home.
 */
(function () {
  if (window.DoppNavMenu) return;
  window.DoppNavMenu = true;
  try { if (window.top !== window.self) return; } catch (e) { return; }
  var path = location.pathname;

  function signedIn() {
    try {
      var r = JSON.parse(localStorage.getItem('dopp_remember') || 'null');
      if (r && r.sid && (r.perm || !r.exp || Date.now() < r.exp)) return true;
      for (var i = 0; i < localStorage.length; i++) if (/^qSID_/.test(localStorage.key(i)) && localStorage.getItem(localStorage.key(i))) return true;
    } catch (e) {}
    return false;
  }
  var TODAY = signedIn() ? { href: '/welcome.html', text: 'Today', cls: 'sg-nav' } : { href: '/start.html', text: 'Start Here', cls: 'sg-nav' };
  var GROUPS = {
    units: { text: 'Units', match: /^\/(chapters|realms)(\/|\.html)?$|^\/(chapter\d+|realm\d+)(\.html)?$/,
      items: [['🗺 Realms (Units)', '/realms'], ['📖 Chapters', '/chapters']] },
    boards: { text: 'Leaderboards', match: /^\/(leaderboard|arcade_leaderboard)(\.html)?$/,
      items: [['🏆 Arcade Leaderboard', '/arcade_leaderboard.html'], ['🏛 Hall of Champions', '/leaderboard.html']] }
  };

  var css = [
    '.nm-x{white-space:nowrap}',
    'header a.sg-nav,.nxn-links a.sg-nav,.nxn-menu a.sg-nav{color:#00E5A0!important}html.dl header a.sg-nav,html.dl .nxn-links a.sg-nav,html.dl .nxn-menu a.sg-nav{color:#00704D!important}',
    '.nm-dd{position:relative;display:inline-block}',
    '.nm-btn{background:none;border:0;cursor:pointer;font-family:inherit;white-space:nowrap;position:relative}',
    '.nm-btn{color:#a3a6c8!important}.nm-btn:hover,.nm-dd.open .nm-btn{color:#eef0ff!important}html.dl .nm-btn{color:#575b78!important}html.dl .nm-btn:hover,html.dl .nm-dd.open .nm-btn{color:#15172b!important}',
    '.nm-btn[aria-current]{color:#eef0ff!important}html.dl .nm-btn[aria-current]{color:#15172b!important}',
    '.nm-dd:not(.nm-m) .nm-btn[aria-current]::after{content:"";position:absolute;left:12px;right:12px;bottom:-2px;height:2px;border-radius:2px;background:linear-gradient(90deg,#ffd166,#ff9f1c)}',
    '.nm-btn .nm-car{display:inline-block;margin-left:4px;font-size:.75em;transition:transform .15s}',
    '.nm-dd.open .nm-car{transform:rotate(180deg)}',
    '.nm-pan{display:none;position:absolute;left:0;top:calc(100% + 6px);min-width:220px;padding:6px;border-radius:14px;z-index:10050;',
    ' background:rgba(13,13,38,.97);border:1px solid rgba(255,255,255,.12);box-shadow:0 18px 50px -14px rgba(0,0,0,.85);',
    ' backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}',
    '.nm-dd.open .nm-pan{display:block}',
    '.nm-pan a{display:block;padding:10px 14px;border-radius:10px;font-weight:700;font-size:14px;color:#c9cbe6!important;text-decoration:none;white-space:nowrap}',
    '.nm-pan a:hover,.nm-pan a[aria-current]{background:rgba(255,255,255,.07);color:#fff!important}',
    'html.dl .nm-pan{background:#fff;border-color:rgba(21,23,43,.14);box-shadow:0 18px 50px -18px rgba(21,23,43,.4)}',
    'html.dl .nm-pan a{color:#3a3d5c!important}html.dl .nm-pan a:hover,html.dl .nm-pan a[aria-current]{background:#f1f2f8;color:#15172b!important}',
    /* phone menus: open inline, indented */
    '.nm-dd.nm-m{display:block}.nm-dd.nm-m .nm-btn{display:block;width:100%;text-align:left}',
    '.nm-dd.nm-m .nm-pan{position:static;min-width:0;margin:0 0 4px 14px;padding:2px 0 2px 8px;border:0;border-left:2px solid rgba(255,209,102,.5);',
    ' border-radius:0;background:none;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none}',
    'html.dl .nm-dd.nm-m .nm-pan{background:none;box-shadow:none}'
  ].join('\n');
  function addCss() {
    if (document.getElementById('nm-css')) return;
    var st = document.createElement('style'); st.id = 'nm-css'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function isPhone(box) {
    return box.matches('.nxn-menu, #mobile-menu, .mobile-menu') || /(^|\s)lg:hidden(\s|$)/.test(box.className || '');
  }
  function plainLink(box) {   // a never-active link to copy styles from
    return box.querySelector('a[href="/pet.html"]:not([aria-current]), a[href="pet.html"]:not([aria-current])') ||
           box.querySelector('a[href*="quest.html"]') || box.querySelector('a');
  }
  function link(tpl, href, text, cls) {
    var a = tpl.cloneNode(false);
    a.setAttribute('href', href);
    a.removeAttribute('aria-current');
    a.className = (a.className || '').replace(/\b(alb-nav|sg-nav|sg-cw)\b/g, '') + ' nm-x' + (cls ? ' ' + cls : '');
    if (path === href || path === href.replace(/\.html$/, '')) a.setAttribute('aria-current', 'page');
    a.textContent = text;
    return a;
  }
  function group(tpl, key, phone) {
    var g = GROUPS[key];
    var w = document.createElement('div');
    w.className = 'nm-dd' + (phone ? ' nm-m' : '');
    w.setAttribute('data-nm', key);
    var b = document.createElement('button');
    b.type = 'button';
    b.className = (tpl.className || '').replace(/\b(alb-nav|sg-nav|sg-cw|nm-x)\b/g, '') + ' nm-btn';
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-haspopup', 'true');
    if (g.match.test(path)) b.setAttribute('aria-current', 'page');
    b.innerHTML = g.text + '<span class="nm-car" aria-hidden="true">▾</span>';
    // Classic menus style links with "… a" rules a button doesn't match: copy the look from a real link.
    try {
      var cs = getComputedStyle(tpl);
      ['fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderRadius', 'letterSpacing']
        .forEach(function (k) { b.style[k] = cs[k]; });
    } catch (e) {}
    var p = document.createElement('div');
    p.className = 'nm-pan';
    g.items.forEach(function (it) {
      var a = document.createElement('a');
      a.href = it[1]; a.textContent = it[0];
      if (path.replace(/\/$/, '') === it[1].replace(/\.html$/, '') || path === it[1]) a.setAttribute('aria-current', 'page');
      p.appendChild(a);
    });
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var open = !w.classList.contains('open');
      closeAll(w);
      w.classList.toggle('open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    w.appendChild(b); w.appendChild(p);
    return w;
  }
  function closeAll(except) {
    Array.prototype.forEach.call(document.querySelectorAll('.nm-dd.open'), function (d) {
      if (d === except) return;
      d.classList.remove('open');
      var b = d.querySelector('.nm-btn'); if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.nm-dd')) closeAll(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

  function build() {
    addCss();
    // every menu box in the site header = the parent of its "My Sprite" link
    Array.prototype.forEach.call(document.querySelectorAll('header a[href="/pet.html"], header a[href="pet.html"]'), function (sprite) {
      var box = sprite.parentNode;
      if (!box || box.querySelector('.nm-dd')) return;
      var tpl = plainLink(box), phone = isPhone(box);
      // Phone menus end with Checklist; keep it last.
      var before = box.querySelector(':scope > a[href$="checklist.html"]');
      [link(tpl, TODAY.href, TODAY.text, TODAY.cls),
       group(tpl, 'units', phone),
       link(tpl, '/classwork.html', 'Classwork'),
       group(tpl, 'boards', phone)].forEach(function (n) { box.insertBefore(n, before); });
    });
  }

  var queued = false;
  function schedule() { if (!queued) { queued = true; setTimeout(function () { queued = false; build(); }, 60); } }
  function start() {
    build();
    // Next.js redraws its nav (and draws the phone menu only when opened): put things back when that happens.
    if (window.MutationObserver) new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  // Next.js pages: wait for React to hydrate first, or React throws the page away and redraws it.
  var NEXT = !!document.querySelector('script[src*="/_next/static/"]');
  function later() { setTimeout(start, NEXT ? 350 : 0); }
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
})();
