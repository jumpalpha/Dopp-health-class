/*
 * overview_tiles.js — Teacher Dashboard → Overview as a grid of icon tiles (added 2026-12-10).
 * Mr. Dopp: the main area needed too much scrolling. Every Overview section becomes a tile;
 * clicking a tile opens that section in a pop-up (Esc, ✕ or clicking outside closes it).
 * Link-only cards (Live Class Games, Wellness Sprites) open their page straight from the tile.
 * Sections are MOVED (not copied) into the pop-up and back, so every id and button keeps working.
 * Count badges mirror the existing nr-count / sp-count / mg-count spans.
 */
(function () {
  const TILES = [
    { title: '📡', icon: '📡', name: 'Live Class Games', link: 'live_host.html' },
    { title: '🌱', icon: '🌱', name: 'Wellness Sprites', link: 'pets.html' },
    { sel: '#sub-card', icon: '🧑‍🏫', name: 'Substitute Access' },
    { sel: '#nr-card', icon: '✏️', name: 'Name Change Requests', count: 'nr-count' },
    { sel: '#pin-card', icon: '🔑', name: 'Find a Student', sub: 'PIN · rename · move · delete' },
    { sel: '#mg-card', icon: '🔀', name: 'Duplicate Accounts', count: 'mg-count' },
    { sel: '#sp-card', icon: '🐣', name: 'Manage Sprites', count: 'sp-count' },
    { sel: '#vis-card', icon: '👋', name: 'Visitors', sub: 'Past students' },
    { sel: '#trail-card', icon: '🌄', name: 'Trail Convoys' },
    { sel: '#page-overview > .two-col', icon: '🎯', name: "Today's Lesson", sub: 'Schedule · Quick Launch' },
    { title: '📋', icon: '📋', name: 'Daily Routine' },
    { sel: '#page-overview > .stat-row', icon: '📊', name: 'Course Stats' },
    { sel: '#term-card', icon: '🗓', name: 'Trimester', sub: 'Start a new one' }
  ];

  function init() {
    const page = document.getElementById('page-overview');
    if (!page || page.dataset.tiles) return;
    const hdr = page.querySelector('.page-hdr');
    const kids = [...page.children];
    const find = t => t.sel ? page.querySelector(':scope > ' + t.sel.replace('#page-overview > ', ''))
      : kids.find(k => k.classList.contains('card') && (k.querySelector('.card-title') || {}).textContent && k.querySelector('.card-title').textContent.trim().startsWith(t.title));
    const items = TILES.map(t => Object.assign({}, t, { el: find(t) })).filter(t => t.el);
    if (!items.length) return;
    page.dataset.tiles = '1';

    const st = document.createElement('style');
    st.textContent = `
      .ov-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px;margin-top:6px}
      .ov-tile{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;
        min-height:120px;padding:16px 10px;border:1px solid var(--border);border-radius:14px;background:var(--card);color:var(--text);
        font:800 14px 'Nunito',sans-serif;cursor:pointer;text-decoration:none;transition:transform .12s,box-shadow .12s,border-color .12s}
      .ov-tile:hover{transform:translateY(-2px);box-shadow:0 6px 18px rgba(0,0,0,.12);border-color:rgba(255,215,0,.7)}
      .ov-tile .ov-ic{font-size:34px;line-height:1}
      .ov-tile .ov-sub{font:600 12px 'Nunito',sans-serif;color:var(--dim)}
      .ov-tile .ov-badge{position:absolute;top:8px;right:8px;background:#FF3B5C;color:#fff;border-radius:999px;font:900 12px 'Nunito',sans-serif;padding:2px 8px}
      .ov-tile .ov-ext{position:absolute;top:8px;right:10px;font-size:12px;color:var(--dim)}
      .ov-store{display:none}
      #ov-modal{position:fixed;inset:0;z-index:9999;background:rgba(10,10,20,.55);display:none;align-items:flex-start;justify-content:center;padding:5vh 16px;overflow:auto}
      #ov-modal.open{display:flex}
      #ov-box{position:relative;width:min(960px,100%);background:var(--surface);border-radius:16px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
      #ov-box > .card,#ov-box > .stat-row,#ov-box > .two-col{margin-bottom:0}
      #ov-close{position:absolute;top:10px;right:12px;z-index:2;border:1px solid var(--border);background:var(--surface);color:var(--text);border-radius:999px;
        width:34px;height:34px;font:900 16px 'Nunito',sans-serif;cursor:pointer}`;
    document.head.appendChild(st);

    // Park every section in a hidden store (still in the page, so scripts that fill them keep working).
    const store = document.createElement('div'); store.className = 'ov-store';
    const grid = document.createElement('div'); grid.className = 'ov-grid';
    hdr ? hdr.after(grid) : page.prepend(grid);
    grid.after(store);
    items.forEach(t => { t.home = document.createComment('ov'); store.appendChild(t.home); store.appendChild(t.el); });

    const modal = document.createElement('div'); modal.id = 'ov-modal';
    modal.innerHTML = '<div id="ov-box"><button id="ov-close" title="Close (Esc)">✕</button></div>';
    document.body.appendChild(modal);
    const box = modal.querySelector('#ov-box');
    let cur = null;
    function close() { if (!cur) return; cur.home.after(cur.el); cur = null; modal.classList.remove('open'); }
    function open(t) { close(); cur = t; box.appendChild(t.el); modal.classList.add('open'); }
    modal.addEventListener('click', e => { if (e.target === modal || e.target.id === 'ov-close') close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur) close(); });

    items.forEach(t => {
      const tile = document.createElement(t.link ? 'a' : 'button');
      tile.className = 'ov-tile';
      if (t.link) { tile.href = t.link; tile.target = '_blank'; tile.rel = 'noopener'; tile.title = 'Opens in a new tab'; }
      else { tile.type = 'button'; tile.addEventListener('click', () => open(t)); }
      tile.innerHTML = `<span class="ov-ic">${t.icon}</span><span>${t.name}</span>${t.sub ? `<span class="ov-sub">${t.sub}</span>` : ''}`
        + (t.link ? '<span class="ov-ext">↗</span>' : '') + (t.count ? '<span class="ov-badge" style="display:none"></span>' : '');
      grid.appendChild(tile);
      if (t.count) {
        const src = document.getElementById(t.count), badge = tile.querySelector('.ov-badge');
        const sync = () => { const n = ((src && src.textContent) || '').replace(/[^\d]/g, ''); badge.textContent = n; badge.style.display = n && n !== '0' ? '' : 'none'; };
        if (src) new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true });
        sync();
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
