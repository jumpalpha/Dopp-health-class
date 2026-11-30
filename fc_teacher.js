/*
 * fc_teacher.js — Teacher Dashboard → "Family Chart" (added 2026-11-30, T2).
 * Each student's Family Chart Builder status, requirement estimate, and the turned-in chart picture (with its key).
 * Grading Time posts to Schoology "18 - Family Relationship Chart - Unit 3" (8664748815). Server: fc_* functions.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => { const m = String(c || '').match(/P(\d+)$/); return m ? 'Period ' + m[1] : (c || '?'); };
  let R = [], cls = 'all', open = null, imgs = {}, wired = false;
  function draw() {
    const codes = [...new Set(R.map(r => r.class_code))].sort(), list = R.filter(r => cls === 'all' || r.class_code === cls);
    $('fc-root').innerHTML = `<div class="card"><p class="bt-note" style="margin:0">🌳 Students build their family map in the <b>Family Chart Builder</b> (Roots &amp; Branches Part 1). It always includes the key.
        <b>Est</b> = the builder’s requirement checklist (ME, parents, grandparents both sides, siblings, aunts/uncles + spouses, cousins, nieces/nephews, names, lines + key). Click a student to see the turned-in chart.</p></div>
      <div class="rt-bar"><select id="fc-cls"><option value="all">All classes</option>${codes.map(c => `<option value="${esc(c)}"${c === cls ? ' selected' : ''}>${esc(per(c))}</option>`).join('')}</select>
        <button class="btn btn-sm" data-fc="refresh">↻ Refresh</button><a class="btn btn-sm" href="family_chart.html" target="_blank" rel="noopener">👁 Student page</a></div>
      <div class="card" style="overflow-x:auto"><table class="fc-t"><tr><th>Student</th><th>Class</th><th>Status</th><th class="n">People</th><th class="n">Est</th><th class="n">Posted</th></tr>
        ${list.map(r => `<tr class="fc-row" data-id="${esc(r.id)}"><td><b>${esc(r.first)} ${esc(r.last)}</b></td><td>${esc(per(r.class_code))}</td>
          <td>${r.status === 'submitted' ? '✅ turned in' : r.status === 'draft' ? 'working' : '—'}</td><td class="n">${r.people || ''}</td><td class="n">${r.est ? r.est.score + '/100' : ''}</td><td class="n">${r.posted_score != null ? r.posted_score : ''}</td></tr>
          ${open === r.id ? `<tr><td colspan="6">${r.est && r.est.missing && r.est.missing.length ? '<p><b>Missing:</b> ' + r.est.missing.map(esc).join('; ') + '</p>' : ''}${imgs[r.id] ? `<img src="${imgs[r.id]}" style="max-width:100%;border-radius:10px">` : r.status === 'submitted' ? 'Loading picture…' : '<p>Not turned in yet.</p>'}</td></tr>` : ''}`).join('')}
      </table></div>`;
  }
  async function load() {
    $('fc-root').innerHTML = '<p class="bt-note">Loading…</p>';
    try { const { data, error } = await db.rpc('fc_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }); if (error) throw error; R = data || []; draw(); }
    catch (e) { $('fc-root').innerHTML = `<p class="bt-note">Could not load (${esc(e.message)}). Unlock the dashboard again and retry.</p>`; }
  }
  async function toggle(id) {
    open = open === id ? null : id; draw(); const r = R.find(x => x.id === id);
    if (!open || imgs[id] || !r || r.status !== 'submitted') return;
    const { data } = await db.rpc('fc_teacher_img', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER, p_student: id });
    imgs[id] = data || ''; if (open === id) draw();
  }
  function wire() {
    if (wired) return; wired = true;
    const st = document.createElement('style');
    st.textContent = `.fc-t{width:100%;border-collapse:collapse;font-size:14px}.fc-t th{text-align:left;font-size:12.5px;opacity:.75;padding:6px}.fc-t td{padding:7px 6px;border-top:1px solid rgba(127,127,127,.2)}.fc-t .n{text-align:right}.fc-row{cursor:pointer}.fc-row:hover{background:rgba(255,215,0,.08)}`;
    document.head.appendChild(st);
    $('fc-root').addEventListener('change', e => { if (e.target.id === 'fc-cls') { cls = e.target.value; open = null; draw(); } });
    $('fc-root').addEventListener('click', e => { if (e.target.closest('[data-fc]')) { load(); return; } const r = e.target.closest('.fc-row'); if (r) toggle(r.dataset.id); });
  }
  window.renderFcTeacher = function () { wire(); load(); };
})();
