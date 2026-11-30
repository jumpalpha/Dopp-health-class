/*
 * tt_teacher.js — Teacher Dashboard → "25 Things" (added 2026-11-30, T2).
 * Every student: items written, shared or not, classmate notes (of half the class needed), score /50.
 * Click a student to read their 25 things and the notes they wrote. Grading Time posts the score to
 * Schoology "02 - 25 Things About Me" (8664748231). Server: supabase/twentyfive_things.sql.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => { const m = String(c || '').match(/P(\d+)$/); return m ? 'Period ' + m[1] : (c || '?'); };
  let R = [], cls = 'all', open = null, detail = {}, wired = false;
  function draw() {
    const codes = [...new Set(R.map(r => r.class_code))].sort(), list = R.filter(r => cls === 'all' || r.class_code === cls);
    $('tt-root').innerHTML = `
      <div class="card"><p class="bt-note" style="margin:0">📝 Students write 25 things on <b>25 Things About Me</b> (Quest page link), then take notes on classmates in the speed round.
        Score /50 = <b>35</b> × (things written ÷ 25) + <b>15</b> × (classmates with notes ÷ half the class, capped). Grading Time posts it to Schoology.</p></div>
      <div class="rt-bar"><select id="tt-cls"><option value="all">All classes</option>${codes.map(c => `<option value="${esc(c)}"${c === cls ? ' selected' : ''}>${esc(per(c))}</option>`).join('')}</select>
        <button class="btn btn-sm" data-tt="refresh">↻ Refresh</button><a class="btn btn-sm" href="25things.html" target="_blank" rel="noopener">👁 Student page</a></div>
      <div class="card" style="overflow-x:auto"><table class="tt-t"><tr><th>Student</th><th>Class</th><th class="n">Written</th><th>Shared</th><th class="n">Notes</th><th class="n">Score</th></tr>
        ${list.map(r => `<tr class="tt-row" data-id="${esc(r.id)}"><td><b>${esc(r.first)} ${esc(r.last)}</b></td><td>${esc(per(r.class_code))}</td><td class="n">${r.filled}/25</td>
          <td>${r.status === 'shared' ? '✅' : r.status === 'draft' ? 'draft' : '—'}</td><td class="n">${r.noted} of ${r.need}</td><td class="n"><b>${r.score}</b>/50</td></tr>
          ${open === r.id ? `<tr><td colspan="6">${detail[r.id] ? `<div class="tt-d"><div><b>Their 25 things</b><ol>${(detail[r.id].items || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li>nothing yet</li>'}</ol></div>
            <div><b>Notes they wrote</b>${(detail[r.id].notes || []).map(n => `<p><b>${esc(n.about)}:</b> ${esc(n.note)}</p>`).join('') || '<p>none yet</p>'}</div></div>` : 'Loading…'}</td></tr>` : ''}`).join('')}
      </table>${list.length ? '' : '<p class="bt-note">No students yet.</p>'}</div>`;
  }
  async function load() {
    $('tt-root').innerHTML = '<p class="bt-note">Loading…</p>';
    try { const { data, error } = await db.rpc('tt_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }); if (error) throw error; R = data || []; draw(); }
    catch (e) { $('tt-root').innerHTML = `<p class="bt-note">Could not load (${esc(e.message)}). Unlock the dashboard again and retry.</p>`; }
  }
  async function toggle(id) {
    open = open === id ? null : id; draw(); if (!open || detail[id]) return;
    const { data } = await db.rpc('tt_teacher_student', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER, p_student: id });
    detail[id] = data || { items: [], notes: [] }; if (open === id) draw();
  }
  function wire() {
    if (wired) return; wired = true;
    const st = document.createElement('style');
    st.textContent = `.tt-t{width:100%;border-collapse:collapse;font-size:14px}.tt-t th{text-align:left;font-size:12.5px;opacity:.75;padding:6px}.tt-t td{padding:7px 6px;border-top:1px solid rgba(127,127,127,.2)}
      .tt-t .n{text-align:right}.tt-row{cursor:pointer}.tt-row:hover{background:rgba(255,215,0,.08)}.tt-d{display:grid;grid-template-columns:1fr 1fr;gap:16px;font-size:13.5px}.tt-d ol{margin-left:20px}`;
    document.head.appendChild(st);
    $('tt-root').addEventListener('change', e => { if (e.target.id === 'tt-cls') { cls = e.target.value; open = null; draw(); } });
    $('tt-root').addEventListener('click', e => { const b = e.target.closest('[data-tt]'); if (b) { load(); return; } const r = e.target.closest('.tt-row'); if (r) toggle(r.dataset.id); });
  }
  window.renderTtTeacher = function () { wire(); load(); };
})();
