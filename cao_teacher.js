/*
 * cao_teacher.js — Teacher Dashboard → "College AO Check" (added 2026-11-30).
 * Triangulates every student: (1) CSI — registered for WELL 255 this trimester on DualEnroll (Status Complete),
 * (2) AO — Advanced Opportunities money (the student's AO proof: approved = ✅, live from proofs),
 * (3) Sheet — on the outside sign-up spreadsheet with every column marked correctly.
 * CSI and Sheet are filled when Orion says "College AO check" (Claude reads DualEnroll in his Chrome and the sheet).
 * Rows that match no class account (on CSI or the sheet only) are listed too, so nobody is overlooked.
 * Needs (from teacher.html): db, teacherPass(), TRIMESTER. Server: supabase/college_ao_check.sql.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => { const m = String(c || '').match(/P(\d+)$/); return m ? 'Period ' + m[1] : (c || '—'); };
  const when = t => t ? new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never';
  let R = [], S = null, show = 'all', wired = false;

  const csiMark = r => !r.csi ? ['·', 'not checked yet'] : r.csi.found === false ? ['❌', 'not on CSI’s list'] : /complete|registered/i.test(r.csi.status || '') ? ['✅', r.csi.status] : ['⏳', r.csi.status || 'in progress'];
  const aoMark = r => !r.ao ? (r.student_id ? ['❌', 'no AO proof'] : ['·', 'no class account']) : r.ao.status === 'approved' ? ['✅', 'approved'] : r.ao.status === 'exempt' ? ['➖', 'exempt'] : r.ao.status === 'pending' ? ['⏳', 'proof waiting'] : ['❌', 'proof ' + r.ao.status];
  const sheetMark = r => !r.sheet ? ['·', S && S.sheet_url ? 'not checked yet' : 'no sheet link yet'] : r.sheet.found === false ? ['❌', 'not on the sheet'] : (r.sheet.problems || []).length ? ['⚠', r.sheet.problems.join('; ')] : ['✅', 'row ' + (r.sheet.row || '?')];
  const allOk = r => [csiMark(r), aoMark(r), sheetMark(r)].every(m => m[0] === '✅' || m[0] === '➖');

  function draw() {
    const ok = R.filter(allOk).length, list = R.filter(r => show === 'all' || (show === 'problems' ? !allOk(r) : allOk(r)));
    const cell = m => `<td title="${esc(m[1])}"><b>${m[0]}</b> <span class="cao-s">${esc(m[1])}</span></td>`;
    $('cao-root').innerHTML = `
      <div class="card"><p class="bt-note" style="margin:0">🎓 Every student needs all three: <b>CSI</b> registered for WELL 255 this trimester, <b>AO</b> money approved, and a correct row on the <b>sign-up sheet</b>.
        CSI and the sheet update when you tell Claude <b>“College AO check”</b>. AO updates live from students’ AO proofs.</p>
        <div class="cao-set">Sign-up sheet link: <input type="url" id="cao-url" placeholder="Paste the sheet link when you get it" value="${esc(S && S.sheet_url || '')}">
          <button class="btn btn-sm" data-cao="save">Save link</button> <span id="cao-msg" class="cao-s"></span></div>
        <p class="bt-note" style="margin:6px 0 0">Last check: <b>${esc(when(S && S.last_run_at))}</b>${S && S.last_run_note ? ' · ' + esc(S.last_run_note) : ''}</p></div>
      <div class="rt-bar">
        <select id="cao-show"><option value="all"${show === 'all' ? ' selected' : ''}>Everyone (${R.length})</option><option value="problems"${show === 'problems' ? ' selected' : ''}>Needs attention (${R.length - ok})</option><option value="ok"${show === 'ok' ? ' selected' : ''}>All three ✅ (${ok})</option></select>
        <button class="btn btn-sm" data-cao="refresh">↻ Refresh</button><button class="btn btn-sm" data-cao="csv">⬇ CSV</button></div>
      <div class="card" style="overflow-x:auto"><table class="cao-t">
        <tr><th>Student</th><th>Class</th><th>CSI ID</th><th>CSI</th><th>AO money</th><th>Sheet</th><th>What’s wrong</th></tr>
        ${list.map(r => `<tr${r.student_id ? '' : ' class="cao-orphan"'}><td><b>${esc(r.first)} ${esc(r.last)}</b>${r.student_id ? '' : ' <span class="cao-pill">not in class</span>'}</td><td>${esc(per(r.class_code))}</td><td>${esc(r.csi_student_id || '')}</td>
          ${cell(csiMark(r))}${cell(aoMark(r))}${cell(sheetMark(r))}<td class="cao-s">${(r.issues || []).map(esc).join('<br>')}</td></tr>`).join('')}
      </table>${list.length ? '' : '<p class="bt-note">Nobody here.</p>'}</div>`;
  }
  function csv() {
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['last', 'first', 'class', 'csi id', 'csi', 'ao', 'sheet', 'issues']].concat(R.map(r => [r.last, r.first, per(r.class_code), r.csi_student_id, csiMark(r).join(' '), aoMark(r).join(' '), sheetMark(r).join(' '), (r.issues || []).join('; ')]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(x => x.map(q).join(',')).join('\n')], { type: 'text/csv' }));
    a.download = 'college_ao_check_' + TRIMESTER + '.csv'; a.click();
  }
  async function load() {
    $('cao-root').innerHTML = '<p class="bt-note">Loading…</p>';
    try {
      const { data, error } = await db.rpc('cao_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER });
      if (error) throw error; R = data.rows || []; S = data.settings; draw();
    } catch (e) { $('cao-root').innerHTML = `<p class="bt-note">Could not load (${esc(e.message)}). Unlock the dashboard again and retry.</p>`; }
  }
  async function saveLink() {
    const { error } = await db.rpc('cao_set_sheet', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER, p_url: $('cao-url').value.trim() || null });
    $('cao-msg').textContent = error ? error.message : 'Saved ✓ Tell Claude “College AO check” to fill in the Sheet column.';
    if (!error) S = Object.assign(S || {}, { sheet_url: $('cao-url').value.trim() });
  }
  function wire() {
    if (wired) return; wired = true;
    const st = document.createElement('style');
    st.textContent = `.cao-t{width:100%;border-collapse:collapse;font-size:14px}.cao-t th{text-align:left;font-size:12.5px;opacity:.75;padding:6px}
      .cao-t td{padding:7px 6px;border-top:1px solid rgba(127,127,127,.2);vertical-align:top}.cao-s{font-size:12.5px;opacity:.8}
      .cao-orphan{background:rgba(255,59,92,.07)}.cao-pill{background:#FF3B5C;color:#fff;border-radius:99px;padding:1px 8px;font-size:11.5px;font-weight:800}
      .cao-set{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}.cao-set input{flex:1;min-width:260px;padding:6px 10px}`;
    document.head.appendChild(st);
    $('cao-root').addEventListener('change', e => { if (e.target.id === 'cao-show') { show = e.target.value; draw(); } });
    $('cao-root').addEventListener('click', e => { const b = e.target.closest('[data-cao]'); if (!b) return; const a = b.dataset.cao;
      if (a === 'refresh') load(); else if (a === 'csv') csv(); else if (a === 'save') saveLink(); });
  }
  window.renderCaoTeacher = function () { wire(); load(); };
})();
