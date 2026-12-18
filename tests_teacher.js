/*
 * tests_teacher.js — Teacher Dashboard → "Test Scores".
 * One row per student, every Chapter Test, Unit Test and the Final Exam across (best score).
 * Read-only: reuses cw_teacher_list (once per unit) and fe_teacher_list; no database change needed.
 * Needs (from teacher.html): db, teacherPass(), TRIMESTER, periodLabel(), CLASSWORK_UNITS.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => (typeof periodLabel === 'function' ? periodLabel(c) : c) || '—';
  const isTest = r => /^test/i.test(String(r.code || ''));
  const GRADED = [1, 2, 3, 4, 5];   // units whose tests go to Schoology
  let students = null, warn = '', period = 'all', unit = 'graded', sort = null, busy = false;

  async function rpc(name, args) {
    const { data, error } = await db.rpc(name, Object.assign({ p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }, args || {}));
    if (error) throw error;
    return data;
  }
  const units = () => window.CLASSWORK_UNITS || [];

  async function load() {
    if (busy) return;
    busy = true;
    $('tst-root').innerHTML = '<div class="card">Loading test scores…</div>';
    const us = units(), failed = [], map = {};
    const row = r => map[r.id] || (map[r.id] = { id: r.id, first: r.first, last: r.last, code: r.code, s: {} });
    const res = await Promise.allSettled([...us.map(u => rpc('cw_teacher_list', { p_unit: u.unit })), rpc('fe_teacher_list')]);
    res.forEach((x, i) => {
      const u = us[i];
      if (x.status === 'rejected' || !x.value) { failed.push(u ? 'Unit ' + u.unit : 'Final Exam'); return; }
      (x.value.rows || []).forEach(r => {
        const o = row(r);
        if (!u) { if (r.tries > 0 && r.best != null) o.s.final = { best: r.best, tries: r.tries }; return; }
        Object.entries(r.ch_test || {}).forEach(([c, t]) => { if (t && t.best != null) o.s['c' + c] = t; });
        if (r.unit_tries) o.s['u' + u.unit] = { best: r.unit_best, tries: r.unit_tries };
      });
    });
    busy = false;
    if (failed.length === res.length) {
      students = null;
      $('tst-root').innerHTML = `<div class="card">Couldn't load test scores: ${esc((res[0].reason || {}).message || 'unknown error')}<br><button class="tst-b" id="tst-again" style="margin-top:10px">Try again</button></div>`;
      $('tst-again').onclick = load; return;
    }
    warn = failed.length ? `⚠ Couldn't load ${failed.join(', ')}. Blank scores there may not be real. Tap Refresh.` : '';
    students = Object.values(map);
    draw();
  }

  function columns() {
    const us = units().filter(u => unit === 'all' || (unit === 'graded' ? GRADED.includes(u.unit) : u.unit === unit));
    const cols = us.flatMap(u => [...u.chapters.map(c => ({ k: 'c' + c, l: 'Ch ' + c, t: 'Chapter ' + c + ' Test' })), { k: 'u' + u.unit, l: 'Unit ' + u.unit, t: 'Unit ' + u.unit + ' Test', u: 1 }]);
    if (typeof unit !== 'number') cols.push({ k: 'final', l: 'Final', t: 'Final Exam', u: 1 });
    return cols;
  }
  const byName = (a, b) => String(a.last).localeCompare(String(b.last)) || String(a.first).localeCompare(String(b.first));
  const val = (r, k) => r.s[k] ? r.s[k].best : -1;

  function draw() {
    const cols = columns();
    if (sort && !cols.some(c => c.k === sort)) sort = null;
    const periods = [...new Set(students.filter(r => !isTest(r)).map(r => per(r.code)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const inPer = r => period === 'all' ? !isTest(r) : period === 'test' ? isTest(r) : !isTest(r) && per(r.code) === period;
    const rows = students.filter(inPer).sort((a, b) => (sort ? val(a, sort) - val(b, sort) : 0) || (sort ? 0 : per(a.code).localeCompare(per(b.code), undefined, { numeric: true })) || byName(a, b));
    const btn = (attr, v, l, on) => `<button class="tst-b${on ? ' on' : ''}" data-${attr}="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`;
    const foot = cols.map(c => {
      const got = rows.filter(r => r.s[c.k]);
      return `<td class="${c.u ? 'u' : ''}">${got.length ? '<b>' + Math.round(got.reduce((t, r) => t + r.s[c.k].best, 0) / got.length) + '%</b>' : '—'}<small>${got.length}/${rows.length}</small></td>`;
    }).join('');
    const old = document.querySelector('#tst-root .tst-wrap'), left = old ? old.scrollLeft : 0;
    $('tst-root').innerHTML = `
      ${warn ? `<div class="card" role="alert" style="border-color:#b77900"><b>${esc(warn)}</b></div>` : ''}
      <div class="tst-bar"><span>Class</span>${btn('p', 'all', 'All periods', period === 'all')}${periods.map(p => btn('p', p, p, period === p)).join('')}${students.some(isTest) ? btn('p', 'test', 'Test accounts', period === 'test') : ''}</div>
      <div class="tst-bar"><span>Tests</span>${btn('un', 'graded', 'Units 1–5 (graded)', unit === 'graded')}${units().map(u => btn('un', u.unit, 'Unit ' + u.unit, unit === u.unit)).join('')}${btn('un', 'all', 'Everything', unit === 'all')}
        <button class="tst-b" id="tst-re">↻ Refresh</button></div>
      <p class="tst-note">Best score, with number of tries below it. <b class="lo">Red</b> = under 70%. A dash = not taken. Tap a test name to put not-taken and lowest scores first${sort ? '; <button class="tst-link" id="tst-az">back to A–Z</button>' : ''}.</p>
      <div class="card tst-wrap" tabindex="0" role="region" aria-label="Test scores table"><table class="tst-t"><thead><tr><th scope="col">Student</th>${cols.map(c => `<th scope="col" class="${c.u ? 'u' : ''}"${sort === c.k ? ' aria-sort="ascending"' : ''}><button data-s="${c.k}" title="${c.t}: lowest first">${c.l}${sort === c.k ? ' ▲' : ''}</button></th>`).join('')}</tr></thead>
      <tbody><tr class="avg"><th scope="row">Average<small>taken / students</small></th>${foot}</tr>
      ${rows.map(r => `<tr><th scope="row">${esc(r.last)}, ${esc(r.first)}<small>${esc(per(r.code))}</small></th>${cols.map(c => {
        const t = r.s[c.k];
        return `<td class="${c.u ? 'u' : ''}${t ? (t.best < 70 ? ' lo' : '') : ' no'}">${t ? `${t.best}%<small>${t.tries || 1} ${(t.tries || 1) === 1 ? 'try' : 'tries'}</small>` : '—'}</td>`;
      }).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length + 1}">No students here yet.</td></tr>`}</tbody></table></div>`;
    const root = $('tst-root');
    root.querySelector('.tst-wrap').scrollLeft = left;
    root.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { period = b.dataset.p; draw(); });
    root.querySelectorAll('[data-un]').forEach(b => b.onclick = () => { unit = +b.dataset.un || b.dataset.un; draw(); });
    root.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { sort = sort === b.dataset.s ? null : b.dataset.s; draw(); });
    $('tst-re').onclick = load;
    if ($('tst-az')) $('tst-az').onclick = () => { sort = null; draw(); };
  }

  const css = document.createElement('style');
  css.textContent = `.tst-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 10px}.tst-bar>span{font-weight:800;font-size:13px;width:44px}
  .tst-b{font:inherit;font-weight:800;font-size:13px;padding:6px 12px;border-radius:9px;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;cursor:pointer}.tst-b.on{background:#FFD700;color:#1A1030;border-color:#b38600}
  .tst-note{font-size:13px;color:var(--dim);margin:0 0 10px}.lo{color:#b3122e!important;font-weight:800}.tst-link{font:inherit;font-weight:800;border:0;background:none;color:inherit;text-decoration:underline;cursor:pointer;padding:0}
  .tst-wrap{overflow:auto;max-height:72vh;padding:0!important}.tst-t{border-collapse:separate;border-spacing:0;font-size:14px;width:100%}
  .tst-t th,.tst-t td{padding:7px 10px;border-bottom:1px solid rgba(128,128,128,.25);text-align:center;white-space:nowrap}.tst-t small{display:block;font-size:11px;font-weight:400;color:var(--dim)}
  .tst-t th:first-child{position:sticky;left:0;z-index:1;text-align:left;background:var(--surface);border-right:1px solid rgba(128,128,128,.35)}
  .tst-t thead th{position:sticky;top:0;z-index:2;background:var(--surface)}.tst-t thead th:first-child{z-index:3}
  .tst-t thead button{font:inherit;font-weight:800;border:0;background:none;color:inherit;cursor:pointer;padding:4px 0}.tst-t td.u{background:rgba(255,215,0,.13);font-weight:700}.tst-t td.no{color:var(--dim)}
  .tst-t .avg th,.tst-t .avg td{border-bottom:2px solid rgba(128,128,128,.5)}`;
  document.head.appendChild(css);
  window.renderTestsTeacher = load;
})();
