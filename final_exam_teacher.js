/*
 * final_exam_teacher.js — Teacher Dashboard → "Final Exam" (final_exam.html).
 * Every student's tries and best score, the score posted to Schoology, "give tries back",
 * and the switch that opens the exam to every student (until then only class TEST can take it).
 * Needs (from teacher.html): db (Supabase client), teacherPass(), TRIMESTER, periodLabel().
 * Every call is checked against the teacher passphrase on the server (supabase/final_exam.sql).
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => (typeof periodLabel === 'function' ? periodLabel(c) : c) || '—';
  let data = null;

  async function rpc(name, args) {
    const { data, error } = await db.rpc(name, Object.assign({ p_teacher_pass: teacherPass() }, args || {}));
    if (error) throw error;
    return data;
  }
  async function load() {
    const root = $('fet-root'); if (!root) return;
    root.innerHTML = '<div class="card">Loading…</div>';
    try { data = await rpc('fe_teacher_list', { p_trimester: TRIMESTER }); }
    catch (e) { root.innerHTML = `<div class="card">Couldn't load the Final Exam: ${esc(e.message)}<br><small>Has supabase/final_exam.sql been run?</small></div>`; return; }
    draw();
  }
  function draw() {
    const root = $('fet-root');
    const rows = data.rows || [];
    const took = rows.filter(r => r.tries > 0);
    const avg = took.length ? Math.round(took.reduce((t, r) => t + (r.best || 0), 0) / took.length) : null;
    root.innerHTML = `
      <div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
        <b>${data.live ? '🔓 Unlocked: every student can take it' : '🔒 Locked: students see it listed but can\'t take it (class TEST can)'}</b>
        <button class="fet-btn" id="fet-live" style="${data.live ? '' : 'background:#FFD700;color:#1A1030;border-color:#b38600'}">${data.live ? '🔒 Lock it again' : '🔓 Unlock the Final Exam'}</button>
        <span style="color:#888;font-size:13px">Page: doppsclass.com/final_exam.html · ${data.total} questions · 3 tries · best counts</span>
      </div>
      <div class="card"><b>${took.length}</b> of ${rows.length} students have taken it${avg == null ? '' : ` · average best score <b>${avg}%</b>`}</div>
      <div class="card" style="overflow-x:auto"><table class="fet-t"><thead><tr><th>Student</th><th>Period</th><th>Tries</th><th>Scores</th><th>Best</th><th>Posted to Schoology</th><th></th></tr></thead><tbody>` +
      rows.map(r => `<tr><td><b>${esc(r.first)} ${esc(r.last)}</b></td><td>${esc(per(r.code))}</td>
        <td>${r.tries}/3${r.in_progress ? '<br><small style="color:#b77900">taking it now</small>' : ''}</td>
        <td>${(r.scores || []).map(x => x.score + '%').join(', ') || '—'}</td>
        <td>${r.best == null ? '—' : '<b>' + r.best + '%</b>'}</td>
        <td>${r.posted_at ? r.posted_score + '%' : '—'}</td>
        <td>${r.tries || r.in_progress ? `<button class="fet-btn" data-reset="${r.id}" data-name="${esc(r.first)}">Give tries back</button>` : ''}</td></tr>`).join('') +
      `</tbody></table></div>`;
    $('fet-live').onclick = async () => {
      const on = !data.live;
      if (!confirm(on ? 'Unlock the Final Exam so EVERY student can take it now?' : 'Lock the Final Exam again? Students who have an open try can\'t finish it until you unlock it.')) return;
      try { await rpc('fe_teacher_live', { p_live: on }); load(); } catch (e) { alert(e.message); }
    };
    root.querySelectorAll('[data-reset]').forEach(b => b.onclick = async () => {
      if (!confirm('Give ' + b.dataset.name + ' all 3 tries back? Scores already earned stay; their best still counts.')) return;
      try { await rpc('fe_teacher_reset', { p_trimester: TRIMESTER, p_student: b.dataset.reset }); load(); } catch (e) { alert(e.message); }
    });
  }
  const css = document.createElement('style');
  css.textContent = `.fet-btn{font:inherit;font-weight:800;font-size:13px;padding:6px 12px;border-radius:9px;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;cursor:pointer}
  .fet-t{width:100%;border-collapse:collapse;font-size:14px}.fet-t th,.fet-t td{text-align:left;padding:8px;border-bottom:1px solid rgba(128,128,128,.25);vertical-align:top}`;
  document.head.appendChild(css);
  window.renderFinalExamTeacher = load;
})();
