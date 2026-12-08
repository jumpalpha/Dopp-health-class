/*
 * proof_teacher.js — Teacher Dashboard → "Proof Check" (added 2026-11-30, T2 on).
 * Students upload proof on proof.html (CSI sign-up, AO sign-up, Image Maker, Poster).
 * Approve (full points by default, or type a lower score) or Return with a note the student sees.
 * Grading Time posts approved scores to the matching Schoology assignment.
 * Needs (from teacher.html): db, teacherPass(), TRIMESTER. Server: supabase/proofs.sql.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => { const m = String(c || '').match(/P(\d+)$/); return m ? 'Period ' + m[1] : (c || '?'); };
  const when = t => new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  let R = [], P = [], ITEMS = [], show = 'pending', item = 'all', open = null, wired = false;
  const imgs = {};
  const key = p => p.student_id + '|' + p.item;

  // ✓ passed / ⚠ something missing / · not checked (Image Maker, Poster, or the reader failed)
  const chk = p => { const c = p.precheck; if (!c || !c.found) return '<span title="not checked">·</span>';
    return c.ok ? '<span style="color:#00b37e;font-weight:900" title="upload check passed">✓</span>'
      : `<span style="color:#e0a800;font-weight:900" title="${esc('Missing: ' + (c.missing || []).join(', '))}">⚠ ${(c.missing || []).length}</span>`; };
  function draw() {
    const name = k => (ITEMS.find(i => i.key === k) || {}).name || k;
    const pts = k => (ITEMS.find(i => i.key === k) || {}).pts || 0;
    const counts = s => P.filter(p => p.status === s).length;
    const redos = P.filter(p => p.redo_at).length;
    const list = P.filter(p => (show === 'all' || (show === 'redo' ? p.redo_at : p.status === show)) && (item === 'all' || p.item === item));
    $('pf-root').innerHTML = `
      <div class="card"><p class="bt-note" style="margin:0">📎 Students turn in proof on <b>Turn in Proof</b> (linked on their Quest page and Checklist).
        Approve gives full points unless you type a lower score. Return sends your note back so they can upload again. Grading Time posts approved scores to Schoology.</p></div>
      ${redos ? `<div class="card"><b>✋ ${redos} student${redos === 1 ? '' : 's'} asked to redo approved work.</b> <button class="btn btn-sm" data-pf="redos">Show</button><p class="bt-note" style="margin:6px 0 0">↩ Return = yes, they can redo it. ✓ Approve = no, keep it as is. A score already in Schoology stays there until the new one posts.</p></div>` : ''}
      <div class="rt-bar">
        <select id="pf-show">${[['pending', 'Waiting (' + counts('pending') + ')'], ['approved', 'Approved (' + counts('approved') + ')'], ['returned', 'Returned (' + counts('returned') + ')'], ['exempt', 'Exempt (' + counts('exempt') + ')'], ['redo', 'Redo requests (' + redos + ')'], ['all', 'All (' + P.length + ')']]
          .map(([v, t]) => `<option value="${v}"${v === show ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <select id="pf-item"><option value="all">All assignments</option>${ITEMS.map(i => `<option value="${esc(i.key)}"${i.key === item ? ' selected' : ''}>${esc(i.name)}</option>`).join('')}</select>
        <button class="btn btn-sm" data-pf="refresh">↻ Refresh</button>
        <a class="btn btn-sm" href="proof.html" target="_blank" rel="noopener">👁 Student page</a></div>
      <div class="card" style="overflow-x:auto">${list.length ? `<table class="pf-t">
        <tr><th>Student</th><th>Class</th><th>Assignment</th><th>Turned in</th><th>Check</th><th>Status</th></tr>
        ${list.map(p => `<tr class="pf-row" data-k="${esc(key(p))}"><td><b>${esc(p.first)} ${esc(p.last)}</b></td><td>${esc(per(p.class_code))}</td><td>${esc(name(p.item))}</td>
          <td>${esc(when(p.submitted_at))}</td><td>${chk(p)}</td><td>${p.status === 'approved' ? '✓ ' + p.score + '/' + pts(p.item) + (p.posted_score === p.score ? ' · in Schoology' : '') : esc(p.status)}${p.redo_at ? ' · ✋ redo?' : ''}</td></tr>
          ${open === key(p) ? `<tr><td colspan="6"><div class="pf-open">
            ${p.link ? `<p><b>Video:</b> <a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.link)}</a></p>` : ''}
            ${p.link ? '' : imgs[key(p)] ? `<a href="#" data-pf="big" data-k="${esc(key(p))}"><img src="${imgs[key(p)]}" alt="proof"></a>` : '<p class="bt-note">Loading picture…</p>'}
            ${p.precheck && p.precheck.found ? `<p><b>Upload check:</b> ${p.precheck.found.map(f => '✓ ' + esc(f)).concat((p.precheck.missing || []).map(m => '✗ ' + esc(m))).join(' · ')}</p>` : ''}
            ${p.check_note ? `<p><b>Grading Time check:</b> ${esc(p.check_note)}${p.reviewed_by === 'auto' ? ' (decided automatically)' : ''}</p>` : ''}
            ${p.redo_at ? `<p><b>✋ Asked to redo this (${esc(when(p.redo_at))}):</b> ${esc(p.redo_reason)}</p>` : ''}
            ${p.note ? `<p><b>Student note:</b> ${esc(p.note)}</p>` : ''}
            <div class="pf-act">Score <input type="number" id="pf-score" min="0" max="${pts(p.item)}" value="${p.score != null ? p.score : pts(p.item)}"> / ${pts(p.item)}
              <input type="text" id="pf-note" maxlength="300" placeholder="Note to student (optional)" value="${esc(p.teacher_note || '')}">
              <button class="btn btn-sm" data-pf="approve" data-k="${esc(key(p))}">✓ Approve</button>
              <button class="btn btn-sm" data-pf="return" data-k="${esc(key(p))}">↩ Return</button></div></div></td></tr>` : ''}`).join('')}
      </table>` : '<p class="bt-note">Nothing here.</p>'}</div>
      ${R.length ? `<details class="card"><summary style="cursor:pointer"><b>🧩 Meet Your Type answers (${R.length})</b> · optional, no points</summary>
        ${R.map(r => `<p style="margin-top:10px"><b>${esc(r.first)} ${esc(r.last)}</b> · ${esc(per(r.class_code))} · ${esc(r.ptype)}<br><b>Fits:</b> ${esc(r.fits)}<br><b>Doesn’t fit:</b> ${esc(r.misses)}</p>`).join('')}</details>` : ''}`;
  }
  async function load(quiet) {
    if (!quiet) $('pf-root').innerHTML = '<p class="bt-note">Loading…</p>';
    try {
      const { data, error } = await db.rpc('pf_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER });
      if (error) throw error;
      P = data.proofs || []; ITEMS = data.items || [];
      const ty = await db.rpc('ty_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }); R = ty.error ? [] : ty.data || [];   // Meet Your Type (supabase/type_reflection.sql)
      draw();
    } catch (e) { $('pf-root').innerHTML = `<p class="bt-note">Could not load proofs (${esc(e.message)}). Unlock the dashboard again and retry.</p>`; }
  }
  async function openRow(k) {
    open = open === k ? null : k; draw();
    const p = P.find(x => key(x) === k);
    if (!open || imgs[k] || (p && p.link)) return;
    const { data, error } = await db.rpc('pf_teacher_img', { p_teacher_pass: teacherPass(), p_student_id: p.student_id, p_trimester: TRIMESTER, p_item: p.item });
    imgs[k] = error ? '' : data; if (open === k) draw();
  }
  async function review(k, action) {
    const p = P.find(x => key(x) === k);
    let note = $('pf-note').value;
    if (action === 'return' && p.redo_at && note.trim() === (p.teacher_note || '').trim()) note = 'Yes, you can redo this. Upload a new one.';
    const { error } = await db.rpc('pf_teacher_review', { p_teacher_pass: teacherPass(), p_student_id: p.student_id, p_trimester: TRIMESTER, p_item: p.item,
      p_action: action, p_score: action === 'approve' ? Number($('pf-score').value) : null, p_note: note });
    if (error) return alert('Could not save: ' + error.message);
    open = null; load(true);
  }
  function wire() {
    if (wired) return; wired = true;
    const st = document.createElement('style');
    st.textContent = `.pf-t{width:100%;border-collapse:collapse;font-size:14px}.pf-t th{text-align:left;font-size:12.5px;opacity:.75;padding:6px}
      .pf-t td{padding:7px 6px;border-top:1px solid rgba(127,127,127,.2)}.pf-row{cursor:pointer}.pf-row:hover{background:rgba(255,215,0,.08)}
      .pf-open img{max-width:100%;max-height:420px;border-radius:10px;display:block;margin:6px 0}
      .pf-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}.pf-act input[type=number]{width:70px}.pf-act input[type=text]{flex:1;min-width:200px}`;
    document.head.appendChild(st);
    $('pf-root').addEventListener('change', e => {
      if (e.target.id === 'pf-show') { show = e.target.value; open = null; draw(); }
      if (e.target.id === 'pf-item') { item = e.target.value; open = null; draw(); }
    });
    $('pf-root').addEventListener('click', e => {
      const b = e.target.closest('[data-pf]');
      if (b) {
        e.preventDefault(); e.stopPropagation(); const a = b.dataset.pf;
        if (a === 'refresh') load(); else if (a === 'redos') { show = 'redo'; item = 'all'; open = null; draw(); } else if (a === 'big') { const w = window.open(); if (w) w.document.write('<img src="' + imgs[b.dataset.k] + '" style="max-width:100%">'); }
        else review(b.dataset.k, a);
        return;
      }
      const row = e.target.closest('.pf-row'); if (row) openRow(row.dataset.k);
    });
  }
  window.renderProofTeacher = function () { wire(); load(); };
})();
