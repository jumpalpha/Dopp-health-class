/*
 * gc_teacher.js — Teacher Dashboard → "Goal Writing" (added 2026-11-30, T2).
 * Each student's goal tree (1 Main, 3 Supporting, 9 Action), the coach's SMART estimate, turned in or not.
 * Grading Time reads the goals, makes the final call (Main 50 / Supporting 30 / Action 20) and posts to
 * Schoology "09 - Goal Writing" (8664748496). Server: supabase/goal_coach.sql.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => { const m = String(c || '').match(/P(\d+)$/); return m ? 'Period ' + m[1] : (c || '?'); };
  let R = [], cls = 'all', open = null, wired = false;
  const gt = (r, k) => esc(((r.data || {}).goals || {})[k] && r.data.goals[k].text || '—');
  function draw() {
    const codes = [...new Set(R.map(r => r.class_code))].sort(), list = R.filter(r => cls === 'all' || r.class_code === cls);
    $('gc-root').innerHTML = `
      <div class="card"><p class="bt-note" style="margin:0">🎯 Students build 1 Main Goal → 3 Supporting → 9 Action Goals in the <b>Goal Writing Coach</b>, which teaches and checks S.M.A.R.T.
        Grade = Main 50 + Supporting 30 + Action 20, partial credit by SMART parts met. <b>Est</b> is the coach’s estimate; Grading Time makes the final call.</p></div>
      <div class="rt-bar"><select id="gc-cls"><option value="all">All classes</option>${codes.map(c => `<option value="${esc(c)}"${c === cls ? ' selected' : ''}>${esc(per(c))}</option>`).join('')}</select>
        <button class="btn btn-sm" data-gc="refresh">↻ Refresh</button><a class="btn btn-sm" href="goal_coach.html" target="_blank" rel="noopener">👁 Student page</a></div>
      <div class="card" style="overflow-x:auto"><table class="gc-t"><tr><th>Student</th><th>Class</th><th>Status</th><th class="n">SMART goals</th><th class="n">Est</th><th class="n">Posted</th></tr>
        ${list.map(r => `<tr class="gc-row" data-id="${esc(r.id)}"><td><b>${esc(r.first)} ${esc(r.last)}</b></td><td>${esc(per(r.class_code))}</td>
          <td>${r.status === 'submitted' ? '✅ turned in' : r.status === 'draft' ? 'working' : '—'}</td><td class="n">${r.est ? r.est.well + '/13' : ''}</td>
          <td class="n">${r.est ? '<b>' + r.est.score + '</b>/100' : ''}</td><td class="n">${r.posted_score != null ? r.posted_score : ''}</td></tr>
          ${open === r.id ? `<tr><td colspan="6"><div class="gc-d"><p><b>🎯 Main:</b> ${gt(r, 'main')}</p>
            <ol>${['s1', 's2', 's3'].map(s => `<li><b>${gt(r, s)}</b><ol>${['a', 'b', 'c'].map(a => `<li>${gt(r, s + a)}</li>`).join('')}</ol></li>`).join('')}</ol></div></td></tr>` : ''}`).join('')}
      </table>${list.length ? '' : '<p class="bt-note">No students yet.</p>'}</div>`;
  }
  async function load() {
    $('gc-root').innerHTML = '<p class="bt-note">Loading…</p>';
    try { const { data, error } = await db.rpc('gc_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }); if (error) throw error; R = data || []; draw(); }
    catch (e) { $('gc-root').innerHTML = `<p class="bt-note">Could not load (${esc(e.message)}). Unlock the dashboard again and retry.</p>`; }
  }
  function wire() {
    if (wired) return; wired = true;
    const st = document.createElement('style');
    st.textContent = `.gc-t{width:100%;border-collapse:collapse;font-size:14px}.gc-t th{text-align:left;font-size:12.5px;opacity:.75;padding:6px}.gc-t td{padding:7px 6px;border-top:1px solid rgba(127,127,127,.2)}
      .gc-t .n{text-align:right}.gc-row{cursor:pointer}.gc-row:hover{background:rgba(255,215,0,.08)}.gc-d{font-size:13.5px}.gc-d ol{margin-left:22px}.gc-d li{margin:3px 0}`;
    document.head.appendChild(st);
    $('gc-root').addEventListener('change', e => { if (e.target.id === 'gc-cls') { cls = e.target.value; open = null; draw(); } });
    $('gc-root').addEventListener('click', e => { if (e.target.closest('[data-gc]')) { load(); return; } const r = e.target.closest('.gc-row'); if (r) { open = open === r.dataset.id ? null : r.dataset.id; draw(); } });
  }
  window.renderGcTeacher = function () { wire(); load(); };
})();
