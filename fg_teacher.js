/*
 * fg_teacher.js — Teacher Dashboard → "Four Generations" (added 2026-11-30, T2).
 * Each student's 15-person chart progress, spotlight, FamilySearch screenshot and estimate (chart 60 + spotlight 20 + screenshot 20).
 * Grading Time posts to Schoology "19 Four Generations - Family Searching" (8664748833). Server: fg_* functions.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => { const m = String(c || '').match(/P(\d+)$/); return m ? 'Period ' + m[1] : (c || '?'); };
  let R = [], cls = 'all', open = null, imgs = {}, wired = false;
  const KEYS = [['me', 'Me'], ['f', 'Father'], ['m', 'Mother'], ['ff', 'Father’s father'], ['fm', 'Father’s mother'], ['mf', 'Mother’s father'], ['mm', 'Mother’s mother'],
    ['fff', 'GG · dad’s side'], ['ffm', 'GG · dad’s side'], ['fmf', 'GG · dad’s side'], ['fmm', 'GG · dad’s side'], ['mff', 'GG · mom’s side'], ['mfm', 'GG · mom’s side'], ['mmf', 'GG · mom’s side'], ['mmm', 'GG · mom’s side']];
  function detail(r) {
    const ppl = (r.data || {}).people || {}, sp = (r.data || {}).spot || {};
    return `<table class="fg-t" style="font-size:13px">${KEYS.map(([k, t]) => { const p = ppl[k] || {}; return `<tr><td>${t}</td><td><b>${esc(p.unknown ? '? unknown' : p.name || '')}</b></td><td>${esc([p.born, p.born_place].filter(Boolean).join(', '))}</td><td>${esc(p.living ? 'living' : [p.died, p.died_place].filter(Boolean).join(', '))}</td></tr>`; }).join('')}</table>
      <p style="margin-top:8px"><b>Spotlight:</b> ${['who', 'when', 'work', 'hard', 'fact', 'question'].map(k => esc(sp[k] || '—')).join(' · ')}</p>
      ${imgs[r.id] ? `<img src="${imgs[r.id]}" style="max-width:100%;border-radius:10px;margin-top:8px">` : r.has_img ? 'Loading screenshot…' : '<p>No FamilySearch screenshot.</p>'}`;
  }
  function draw() {
    const codes = [...new Set(R.map(r => r.class_code))].sort(), list = R.filter(r => cls === 'all' || r.class_code === cls);
    $('fg-root').innerHTML = `<div class="card"><p class="bt-note" style="margin:0">🌲 <b>Four Generations</b> (Roots &amp; Branches Part 2): 15 people with dates and places, an ancestor spotlight, and a FamilySearch screenshot. Est = chart 60 + spotlight 20 + screenshot 20. Grading Time makes the final call.</p></div>
      <div class="rt-bar"><select id="fg-cls"><option value="all">All classes</option>${codes.map(c => `<option value="${esc(c)}"${c === cls ? ' selected' : ''}>${esc(per(c))}</option>`).join('')}</select>
        <button class="btn btn-sm" data-fg="refresh">↻ Refresh</button><a class="btn btn-sm" href="four_generations.html" target="_blank" rel="noopener">👁 Student page</a></div>
      <div class="card" style="overflow-x:auto"><table class="fg-t"><tr><th>Student</th><th>Class</th><th>Status</th><th class="n">People</th><th>Screenshot</th><th class="n">Est</th><th class="n">Posted</th></tr>
        ${list.map(r => `<tr class="fg-row" data-id="${esc(r.id)}"><td><b>${esc(r.first)} ${esc(r.last)}</b></td><td>${esc(per(r.class_code))}</td>
          <td>${r.status === 'submitted' ? '✅ turned in' : r.status === 'draft' ? 'working' : '—'}</td><td class="n">${r.est ? r.est.people + '/15' : ''}</td><td>${r.has_img ? '🖼' : ''}</td>
          <td class="n">${r.est ? r.est.score + '/100' : ''}</td><td class="n">${r.posted_score != null ? r.posted_score : ''}</td></tr>
          ${open === r.id ? `<tr><td colspan="7">${detail(r)}</td></tr>` : ''}`).join('')}</table></div>`;
  }
  async function load() {
    $('fg-root').innerHTML = '<p class="bt-note">Loading…</p>';
    try { const { data, error } = await db.rpc('fg_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }); if (error) throw error; R = data || []; draw(); }
    catch (e) { $('fg-root').innerHTML = `<p class="bt-note">Could not load (${esc(e.message)}). Unlock the dashboard again and retry.</p>`; }
  }
  async function toggle(id) {
    open = open === id ? null : id; draw(); const r = R.find(x => x.id === id);
    if (!open || imgs[id] || !r || !r.has_img) return;
    const { data } = await db.rpc('fg_teacher_img', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER, p_student: id });
    imgs[id] = data || ''; if (open === id) draw();
  }
  function wire() {
    if (wired) return; wired = true;
    const st = document.createElement('style');
    st.textContent = `.fg-t{width:100%;border-collapse:collapse;font-size:14px}.fg-t th{text-align:left;font-size:12.5px;opacity:.75;padding:6px}.fg-t td{padding:6px;border-top:1px solid rgba(127,127,127,.2)}.fg-t .n{text-align:right}.fg-row{cursor:pointer}.fg-row:hover{background:rgba(255,215,0,.08)}`;
    document.head.appendChild(st);
    $('fg-root').addEventListener('change', e => { if (e.target.id === 'fg-cls') { cls = e.target.value; open = null; draw(); } });
    $('fg-root').addEventListener('click', e => { if (e.target.closest('[data-fg]')) { load(); return; } const r = e.target.closest('.fg-row'); if (r) toggle(r.dataset.id); });
  }
  window.renderFgTeacher = function () { wire(); load(); };
})();
