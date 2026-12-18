/*
 * excuse_teacher.js — Teacher Dashboard → "Excuse Plan" (2026-12-18).
 * Pick a student, tick what they're excused from, or give them fewer stories / shorter tests. Saves to excuse_plans
 * (supabase/excuse_plans.sql), which the Checklist, Classwork, tests, My Grade, the score pages and Grading Time all read.
 * Never ask for or store a reason here.
 * Needs (from teacher.html): db, teacherPass(), TRIMESTER, periodLabel(), CLASSWORK_UNITS, GRADES_T2, CH_TITLES.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => (typeof periodLabel === 'function' ? periodLabel(c) : c) || '—';
  const isTest = r => /^test/i.test(String(r.code || ''));
  const units = () => window.CLASSWORK_UNITS || [];
  const assignments = () => { const G = window.GRADES_T2; return G && G.term === TRIMESTER ? G.items : []; };
  const other = () => assignments().filter(i => i.src && !/^(ch|ut|cw):/.test(i.src));
  const name = r => `${r.last}, ${r.first}`;
  let roster = [], plans = {}, sid = '', P = null, saved = '', msg = '';

  async function rpc(fn, args) {
    const { data, error } = await db.rpc(fn, Object.assign({ p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }, args || {}));
    if (error) throw error;
    return data;
  }
  const blank = () => ({ ch: [], off: [], st: {}, qt: {}, uq: 40 });
  const open = id => {
    const p = plans[id] || {};
    P = Object.assign(blank(), { ch: (p.ch || []).map(Number), off: (p.off || []).slice(), st: Object.assign({}, p.st), qt: Object.assign({}, p.qt), uq: p.uq || 40 });
    sid = id; saved = JSON.stringify(P); msg = '';
  };
  const dirty = () => !!sid && JSON.stringify(P) !== saved;
  const leave = () => !dirty() || confirm('You have unsaved changes. Leave without saving?');

  const gradedCh = c => assignments().some(i => i.src === 'ch:' + c);
  const unitOff = u => u.chapters.every(c => P.ch.includes(c));
  // what will be Excused in Schoology (same rule as _ex_items in the database)
  function items(p) {
    const s = new Set(p.off || []);
    (p.ch || []).forEach(c => s.add('ch:' + c));
    units().forEach(u => { if (u.chapters.every(c => (p.ch || []).map(Number).includes(c))) { s.add('cw:' + u.unit); s.add('ut:' + u.unit); } });
    return assignments().filter(i => s.has(i.src));
  }
  function less(p) {
    const st = p.st || {}, qt = p.qt || {}, out = [], each = (o, f) => Object.keys(o).filter(k => k !== '*').sort((a, b) => a - b).forEach(k => out.push(f(k, o[k])));
    const stories = n => n + (n === 1 ? ' story' : ' stories');
    if (st['*'] != null) out.push(stories(st['*']) + ' per chapter');
    each(st, (k, n) => `Ch ${k}: ${stories(n)}`);
    if (qt['*'] != null) out.push(qt['*'] + '-question Chapter Tests');
    each(qt, (k, n) => `Ch ${k}: ${n}-question test`);
    if (p.uq === 20) out.push('20-question Unit Tests');
    return out;
  }
  const summary = p => {
    const ch = (p.ch || []).map(Number).sort((a, b) => a - b), ex = items(p).filter(i => !(/^ch:/.test(i.src) && ch.includes(+i.src.slice(3))));
    return [ch.length ? 'Excused chapters: ' + ch.join(', ') : '', ex.length ? 'Excused: ' + ex.map(i => i.n).join('; ') : '', less(p).join(', ')].filter(Boolean);
  };

  async function load() {
    $('ex-root').innerHTML = '<div class="card">Loading…</div>';
    try {
      const [r, p] = await Promise.all([rpc('cl_teacher_roster'), rpc('ex_teacher_list')]);
      roster = r || []; plans = p || {};
    } catch (e) {
      $('ex-root').innerHTML = `<div class="card" role="alert">Couldn't load: ${esc(e.message)}<br><button class="ex-b" data-again style="margin-top:10px">Try again</button></div>`;
      $('ex-root').querySelector('[data-again]').onclick = load; return;
    }
    if (sid && !roster.some(s => s.id === sid)) sid = '';
    if (sid && !dirty()) open(sid);
    draw();
  }

  const sel = (attrs, v, opts) => `<select class="ex-s" ${attrs}>${opts.map(([k, l]) => `<option value="${k}"${String(v) === String(k) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const box = (attr, v, on, label, off) => `<label class="ex-c${off ? ' dis' : ''}"><input type="checkbox" data-${attr}="${esc(v)}"${on ? ' checked' : ''}${off ? ' disabled' : ''}><span>${label}</span></label>`;

  function editor() {
    const s = roster.find(r => r.id === sid), st = P.st, qt = P.qt;
    const dSt = st['*'] != null ? st['*'] : 3, dQt = qt['*'] || 20;
    const ch = c => {
      const off = P.ch.includes(c), tOff = P.off.includes('ch:' + c);
      return `<div class="ex-ch${off ? ' off' : ''}"><div class="ex-t">${box('ch', c, off, `<b>Excuse Ch ${c}</b> ${esc((typeof CH_TITLES !== 'undefined' && CH_TITLES[c - 1]) || '')}`)}</div>
        ${off ? '<span class="ex-x">All excused: reading, Classwork' + (gradedCh(c) ? ' and Chapter Test' : '') + '</span>' : `<div class="ex-o">${gradedCh(c) ? box('off', 'ch:' + c, tOff, 'Excuse test only') : ''}
          <label>Stories ${sel(`data-st="${c}"`, st[c] != null ? st[c] : '', [['', `Same (${dSt})`], [3, 3], [2, 2], [1, 1], [0, 'None']])}</label>
          ${c === 12 || tOff ? '' : `<label>Test ${sel(`data-qt="${c}"`, qt[c] || '', [['', `Same (${dQt})`], [20, '20 questions'], [10, '10 questions']])}</label>`}</div>`}</div>`;
    };
    const touched = u => u.chapters.some(c => P.ch.includes(c) || P.off.includes('ch:' + c) || st[c] != null || qt[c]) || P.off.includes('cw:' + u.unit) || P.off.includes('ut:' + u.unit);
    const ex = items(P), l = less(P);
    return `<div class="card"><h3 class="ex-h">${esc(s.first)} ${esc(s.last)} <small>${esc(per(s.code))}</small></h3>
      <p class="ex-n">Don't put a reason or a diagnosis anywhere on this site. Keep that in the IEP or 504 file.</p>
      <h4>Less work in every chapter</h4>
      <div class="ex-o"><label>Stories per chapter ${sel('data-st="*"', dSt, [[3, '3 (normal)'], [2, 2], [1, 1], [0, 'None']])}</label>
        <label>Chapter Tests ${sel('data-qt="*"', dQt, [[20, '20 questions (normal)'], [10, '10 questions']])}</label>
        <label>Unit Tests ${sel('data-uq', P.uq, [[40, '40 questions (normal)'], [20, '20 questions']])}</label></div>
      <h4>Chapters, Classwork and tests</h4>
      ${units().map(u => { const all = unitOff(u), g = assignments().some(i => i.src === 'cw:' + u.unit);
        return `<details class="ex-u" data-u="${u.unit}"${touched(u) || opened.has(u.unit) ? ' open' : ''}><summary><b>Unit ${u.unit}</b> · ${esc(u.title)} <small>Ch ${u.chapters.join(', ')}${all ? ' · all excused' : ''}</small></summary>
          ${u.chapters.map(ch).join('')}
          ${g ? `<div class="ex-ch"><div class="ex-o">${box('off', 'cw:' + u.unit, all || P.off.includes('cw:' + u.unit), `Excuse all of Unit ${u.unit} Classwork`, all)}${box('off', 'ut:' + u.unit, all || P.off.includes('ut:' + u.unit), `Excuse Unit ${u.unit} Test`, all)}</div></div>` : ''}</details>`; }).join('')}
      <h4>Projects and everything else</h4>
      <div class="ex-g">${other().map(i => box('off', i.src, P.off.includes(i.src), `${esc(i.n)} <small>${i.pts} pts</small>`)).join('')}</div>
      <h4>What this does</h4>
      <div class="ex-sum">${ex.length ? `<p><b>Excused in Schoology at the next Grading Time (${ex.length}):</b> ${ex.map(i => esc(i.n)).join(' · ')}</p>` : ''}
        ${P.ch.length && units().some(u => !unitOff(u) && u.chapters.some(c => P.ch.includes(c))) ? '<p>Unit Classwork and Unit Tests use only the chapters that are left, and still count for full points.</p>' : ''}
        ${l.length ? `<p><b>Less work:</b> ${esc(l.join(' · '))}</p>` : ''}${ex.length || l.length || P.ch.length ? '' : '<p>Nothing excused yet. This student does the full class.</p>'}
        <p class="ex-n">A unit that's already turned in keeps its score. This is a dual-credit class, so check with the case manager and CSI before excusing content.</p></div>
      <div class="ex-o ex-bar"><button class="ex-b gold" data-save ${dirty() ? '' : 'disabled'}>Save</button>${plans[sid] ? '<button class="ex-b" data-clear>Remove whole plan</button>' : ''}
        <button class="ex-b" data-close>Close</button><span role="status" class="ex-msg">${esc(msg) || (dirty() ? 'Not saved yet' : '')}</span></div></div>`;
  }
  const opened = new Set();

  function draw() {
    const root = $('ex-root'), groups = {};
    roster.forEach(s => { const k = isTest(s) ? 'Test accounts' : per(s.code); (groups[k] = groups[k] || []).push(s); });
    const keys = Object.keys(groups).sort((a, b) => (a === 'Test accounts') - (b === 'Test accounts') || a.localeCompare(b, undefined, { numeric: true }));
    const withPlan = roster.filter(s => plans[s.id]);
    root.innerHTML = `<div class="card"><label class="ex-pick"><b>Student</b> <select class="ex-s" id="ex-stu"><option value="">Pick a student…</option>${keys.map(k =>
        `<optgroup label="${esc(k)}">${groups[k].slice().sort((a, b) => name(a).localeCompare(name(b))).map(s => `<option value="${s.id}"${s.id === sid ? ' selected' : ''}>${esc(name(s))}${plans[s.id] ? ' ✓' : ''}</option>`).join('')}</optgroup>`).join('')}</select></label></div>
      ${sid ? editor() : `<div class="card"><h3 class="ex-h">Students with a plan (${withPlan.length})</h3>${withPlan.length ? withPlan.map(s =>
        `<div class="ex-row"><div><b>${esc(name(s))}</b> <small>${esc(isTest(s) ? 'Test account' : per(s.code))}</small>${summary(plans[s.id]).map(t => `<br>${esc(t)}`).join('')}</div><button class="ex-b" data-edit="${s.id}">Edit</button></div>`).join('') : '<p class="ex-n">None yet. Pick a student above to start.</p>'}</div>`}`;

    $('ex-stu').onchange = e => { const v = e.target.value; if (!leave()) { e.target.value = sid; return; } opened.clear(); if (v) open(v); else sid = ''; draw(); };
    root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { opened.clear(); open(b.dataset.edit); draw(); });
    if (!sid) return;
    const edit = (el, f) => { el.onchange = () => {
      f(); msg = '';
      root.querySelectorAll('.ex-u').forEach(d => { d.open ? opened.add(+d.dataset.u) : opened.delete(+d.dataset.u); });
      const key = ['ch', 'off', 'st', 'qt', 'uq'].find(k => el.dataset[k] != null), val = el.dataset[key]; draw();
      const again = [...root.querySelectorAll(`[data-${key}]`)].find(x => x.dataset[key] === val); if (again) again.focus({ preventScroll: true });
    }; };
    const flip = (arr, v, on) => { const i = arr.indexOf(v); if (on && i < 0) arr.push(v); if (!on && i >= 0) arr.splice(i, 1); };
    const set = (o, k, v, normal) => { if (v === '' || (k === '*' && +v === normal)) delete o[k]; else o[k] = +v; };
    root.querySelectorAll('input[data-ch]').forEach(el => edit(el, () => flip(P.ch, +el.dataset.ch, el.checked)));
    root.querySelectorAll('input[data-off]').forEach(el => edit(el, () => flip(P.off, el.dataset.off, el.checked)));
    root.querySelectorAll('select[data-st]').forEach(el => edit(el, () => set(P.st, el.dataset.st, el.value, 3)));
    root.querySelectorAll('select[data-qt]').forEach(el => edit(el, () => set(P.qt, el.dataset.qt, el.value, 20)));
    root.querySelectorAll('select[data-uq]').forEach(el => edit(el, () => { P.uq = +el.value; }));
    const save = async plan => {
      root.querySelectorAll('.ex-bar button').forEach(b => { b.disabled = true; });
      root.querySelector('.ex-msg').textContent = 'Saving…';
      try {
        const r = await rpc('ex_teacher_save', { p_student: sid, p_plan: plan });
        if (r) plans[sid] = r; else delete plans[sid];
        open(sid); msg = r ? 'Saved ✓ The student sees it the next time a page loads.' : 'Plan removed ✓ The student is back to the full class.';
      } catch (e) { msg = "Couldn't save: " + e.message; }
      draw();
    };
    root.querySelector('[data-save]').onclick = () => save(P);
    const clr = root.querySelector('[data-clear]');
    if (clr) clr.onclick = () => { if (confirm('Remove this student\'s whole plan? They go back to doing everything.')) save({}); };
    root.querySelector('[data-close]').onclick = () => { if (leave()) { sid = ''; draw(); } };
  }
  window.addEventListener('beforeunload', e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });
  window.renderExcuseTeacher = load;

  const css = document.createElement('style');
  css.textContent = `.ex-h{font-size:18px;margin:0 0 6px}.ex-h small,.ex-u small,.ex-row small,.ex-g small{font-weight:600;color:var(--dim);font-size:12.5px}#ex-root h4{margin:18px 0 8px;font-size:15px}
  .ex-n{font-size:13px;color:var(--dim);margin:4px 0}.ex-pick{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  .ex-s{font:inherit;font-weight:700;font-size:14px;padding:6px 10px;border-radius:9px;border:1px solid rgba(128,128,128,.5);background:var(--surface);color:var(--text);max-width:100%}
  .ex-b{font:inherit;font-weight:800;font-size:14px;padding:8px 16px;border-radius:9px;border:1px solid rgba(128,128,128,.45);background:var(--surface);color:var(--text);cursor:pointer}.ex-b.gold{background:#FFD700;color:#1A1030;border-color:#b38600}.ex-b:disabled{opacity:.5;cursor:default}
  .ex-o{display:flex;gap:8px 18px;flex-wrap:wrap;align-items:center;font-size:14px}.ex-c{display:flex;gap:8px;align-items:flex-start;cursor:pointer;font-size:14px}.ex-c input{width:18px;height:18px;margin:1px 0 0;flex:none}.ex-c.dis{opacity:.65;cursor:default}
  .ex-u{border:1px solid var(--border);border-radius:10px;margin:6px 0;background:var(--surface)}.ex-u summary{cursor:pointer;padding:10px 12px;font-size:15px}
  .ex-ch{border-top:1px solid var(--border);padding:10px 12px}.ex-ch .ex-t{margin-bottom:6px}.ex-ch.off{background:rgba(255,215,0,.12)}.ex-x{font-size:13px;color:var(--dim)}
  .ex-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}.ex-sum{font-size:14px}.ex-sum p{margin:6px 0}
  .ex-bar{position:sticky;bottom:0;background:var(--surface);border-top:1px solid var(--border);padding:12px;margin:12px -20px -20px;border-radius:0 0 14px 14px}.ex-msg{font-weight:700;font-size:13.5px}
  .ex-row{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--border);font-size:14px}`;
  document.head.appendChild(css);
})();
