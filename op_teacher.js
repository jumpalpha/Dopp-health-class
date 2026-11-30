/*
 * op_teacher.js — Teacher Dashboard → "Outcomes Paper" (added 2026-11-30, T2).
 * Each student's turned-in paper: the prescreener's expected grade (/200), word count, what was missing, and a download of the exact .docx.
 * Grading Time reads the text, makes the final call and posts to Schoology "28 - Wellness Final Outcomes Paper" (8664749237).
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => { const m = String(c || '').match(/P(\d+)$/); return m ? 'Period ' + m[1] : (c || '?'); };
  let R = [], cls = 'all', open = null, wired = false;
  function draw() {
    const codes = [...new Set(R.map(r => r.class_code))].sort(), list = R.filter(r => cls === 'all' || r.class_code === cls);
    $('op-root').innerHTML = `<div class="card"><p class="bt-note" style="margin:0">📄 Students check their <b>.docx</b> in the Outcomes Paper prescreener (title page, 4+ pages, TNR 12, double-spaced, 7 sections, 8 dimensions past→present→future, 2+ class examples, source + Works Cited, no leftover instructions) and turn it in there. <b>Expected</b> is the checker’s grade out of 200.</p></div>
      <div class="rt-bar"><select id="op-cls"><option value="all">All classes</option>${codes.map(c => `<option value="${esc(c)}"${c === cls ? ' selected' : ''}>${esc(per(c))}</option>`).join('')}</select>
        <button class="btn btn-sm" data-op="refresh">↻ Refresh</button><a class="btn btn-sm" href="outcomes_paper.html" target="_blank" rel="noopener">👁 Student page</a></div>
      <div class="card" style="overflow-x:auto"><table class="op-t"><tr><th>Student</th><th>Class</th><th>Status</th><th class="n">Words</th><th class="n">Expected</th><th class="n">Posted</th></tr>
        ${list.map(r => `<tr class="op-row" data-id="${esc(r.id)}"><td><b>${esc(r.first)} ${esc(r.last)}</b></td><td>${esc(per(r.class_code))}</td>
          <td>${r.status === 'submitted' ? '✅ turned in' : '—'}</td><td class="n">${r.report ? r.report.words : ''}</td><td class="n">${r.report ? '<b>' + r.report.expected + '</b>/200' : ''}</td><td class="n">${r.posted_score != null ? r.posted_score : ''}</td></tr>
          ${open === r.id ? `<tr><td colspan="6">${r.report ? `<ul style="margin-left:18px">${(r.report.deductions || []).map(d => `<li>−${d.pts} ${esc(d.item)}</li>`).join('') || '<li>Nothing missing</li>'}</ul>
            <button class="btn btn-sm" data-op="dl" data-id="${esc(r.id)}">⬇ Download ${esc(r.file_name || 'paper.docx')}</button>` : '<p>Not turned in yet.</p>'}</td></tr>` : ''}`).join('')}</table></div>`;
  }
  async function load() {
    $('op-root').innerHTML = '<p class="bt-note">Loading…</p>';
    try { const { data, error } = await db.rpc('op_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }); if (error) throw error; R = data || []; draw(); }
    catch (e) { $('op-root').innerHTML = `<p class="bt-note">Could not load (${esc(e.message)}). Unlock the dashboard again and retry.</p>`; }
  }
  async function download(id) {
    const { data, error } = await db.rpc('op_teacher_file', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER, p_student: id });
    if (error || !data || !data.b64) return alert('Could not get the file.');
    const bin = atob(data.b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); a.download = data.name || 'paper.docx'; a.click();
  }
  function wire() {
    if (wired) return; wired = true;
    const st = document.createElement('style');
    st.textContent = `.op-t{width:100%;border-collapse:collapse;font-size:14px}.op-t th{text-align:left;font-size:12.5px;opacity:.75;padding:6px}.op-t td{padding:7px 6px;border-top:1px solid rgba(127,127,127,.2)}.op-t .n{text-align:right}.op-row{cursor:pointer}.op-row:hover{background:rgba(255,215,0,.08)}`;
    document.head.appendChild(st);
    $('op-root').addEventListener('change', e => { if (e.target.id === 'op-cls') { cls = e.target.value; open = null; draw(); } });
    $('op-root').addEventListener('click', e => { const b = e.target.closest('[data-op]'); if (b) { e.stopPropagation(); if (b.dataset.op === 'dl') download(b.dataset.id); else load(); return; }
      const r = e.target.closest('.op-row'); if (r) { open = open === r.dataset.id ? null : r.dataset.id; draw(); } });
  }
  window.renderOpTeacher = function () { wire(); load(); };
})();
