/*
 * hallway_teacher.js — Teacher Dashboard → "Hallway Quest" (added 2026-11-30).
 * Who is out right now (live), and each student's 60-minute bank: minutes used, minutes left,
 * bonus points (1.5 per unused minute, max 90). Fix buttons: mark a forgotten trip back,
 * refund a trip started by mistake. Start button (2026-12-10) starts a quest for a student from here. CSV of bonus points for the Schoology "Hallway Quest Bonus".
 * Needs (from teacher.html): db, teacherPass(), TRIMESTER. Server: supabase/hallway_quest.sql.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => { const m = String(c || '').match(/P(\d+)$/); return m ? 'Period ' + m[1] : (c || '?'); };
  const pts = n => (Math.round(n * 10) / 10).toLocaleString('en-US');
  let R = [], skew = 0, cls = 'all', open = null, wired = false, live = null, clock = null;

  const mins = ms => Math.floor(Math.max(0, ms) / 60000) + ':' + String(Math.floor(Math.max(0, ms) / 1000) % 60).padStart(2, '0');
  const when = t => new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  function draw() {
    const codes = [...new Set(R.map(r => r.class_code))].sort();
    const list = R.filter(r => cls === 'all' || r.class_code === cls);
    const outNow = R.filter(r => r.open).sort((a, b) => a.class_code.localeCompare(b.class_code));
    const avg = list.length ? Math.round(list.reduce((a, r) => a + r.used, 0) / list.length * 10) / 10 : 0;
    $('hq-root').innerHTML = `
      <div class="card"><p class="bt-note" style="margin:0">🧭 Students open <b>Hallway Quest</b> from the Quest page on their own signed-in Chromebook, start a quest (jungle show on their screen), leave the Chromebook on your desk, and tap <b>I’m back</b>.
        60-minute bank per trimester · 1.5 bonus points per minute out (rounded up per trip) · max 2 out per class · bank empty = still allowed. Trips left open 2 hours close themselves at 20 min. Quests you start with 🧭 Start close themselves at 15 min.</p></div>
      <div class="card"><div class="page-title" style="font-size:18px">Out right now (${outNow.length})</div>
        ${outNow.length ? `<table class="hq-t"><tr><th>Student</th><th>Class</th><th>Out for</th><th></th></tr>${outNow.map(r => `<tr><td><b>${esc(r.first)} ${esc(r.last)}</b></td><td>${esc(per(r.class_code))}</td>
          <td class="hq-clock" data-out="${esc(r.open.out_at)}"></td><td><button class="btn btn-sm" data-hq="back" data-id="${esc(r.open.id)}">Mark back</button></td></tr>`).join('')}</table>`
          : '<p class="bt-note">Nobody is out.</p>'}</div>
      <div class="rt-bar">
        <select id="hq-cls"><option value="all">All classes</option>${codes.map(c => `<option value="${esc(c)}"${c === cls ? ' selected' : ''}>${esc(per(c))}</option>`).join('')}</select>
        <button class="btn btn-sm" data-hq="refresh">↻ Refresh</button><button class="btn btn-sm" data-hq="csv">⬇ Bonus CSV</button><button class="btn btn-sm" data-hq="board">📽 Out Now board</button>
        <a class="btn btn-sm" href="hallway_quest.html" target="_blank" rel="noopener">👁 Student page</a>
        <span class="bt-note" style="margin:0"><b>${list.length}</b> students · average <b>${avg}</b> min used</span></div>
      <div class="card" style="overflow-x:auto"><table class="hq-t">
        <tr><th>Student</th><th>Class</th><th class="n">Trips</th><th class="n">Min used</th><th class="n">Min left</th><th class="n">Bonus</th><th></th></tr>
        ${list.map(r => `<tr class="hq-row${r.left === 0 ? ' hq-empty' : ''}" data-id="${esc(r.id)}"><td><b>${esc(r.first)} ${esc(r.last)}</b>${r.open ? ' <span class="hq-pill">out</span>' : ''}</td><td>${esc(per(r.class_code))}</td>
          <td class="n">${r.trips.length}</td><td class="n">${r.used}</td><td class="n">${r.left}</td><td class="n"><b>${pts(r.bonus)}</b></td><td class="n">${r.open ? '' : `<button class="btn btn-sm" data-hq="start" data-id="${esc(r.id)}" data-name="${esc(r.first)}">🧭 Start</button>`}</td></tr>
          ${open === r.id ? `<tr><td colspan="7"><div class="hq-log">${r.trips.length ? r.trips.map(t => `<div>${esc(when(t.out_at))} · ${t.back_at ? t.mins + ' min' : 'out now'}${t.started_by ? ' · started by ' + esc(t.started_by) : ''}${t.closed_by ? ' · closed by ' + esc(t.closed_by) : ''}
            ${t.back_at ? '' : ` <button class="btn btn-sm" data-hq="back" data-id="${esc(t.id)}">Mark back</button>`} <button class="btn btn-sm" data-hq="refund" data-id="${esc(t.id)}">Refund trip</button></div>`).join('') : 'No quests yet.'}</div></td></tr>` : ''}`).join('')}
      </table>${list.length ? '' : '<p class="bt-note">No students signed up for this trimester yet.</p>'}</div>`;
    tickClocks();
  }
  // Projector board (2026-11-30): big, first name + last initial only, live timers. Click or Esc closes.
  function board() {
    let b = $('hq-board');
    if (!b) {
      b = document.createElement('div'); b.id = 'hq-board';
      b.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0c1f17;color:#fff;padding:4vh 5vw;overflow:auto;font-family:Nunito,sans-serif;cursor:pointer';
      b.onclick = () => b.remove();
      document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { const x = $('hq-board'); if (x) x.remove(); document.removeEventListener('keydown', k); } });
      document.body.appendChild(b);
    }
    const outNow = R.filter(r => r.open && (cls === 'all' || r.class_code === cls)).sort((x, y) => Date.parse(x.open.out_at) - Date.parse(y.open.out_at));
    b.innerHTML = `<div style="font-size:5vh;font-weight:900;color:#FFD400">🧭 Hallway Quest · Out now</div>
      ${outNow.length ? outNow.map(r => `<div style="display:flex;justify-content:space-between;font-size:8vh;font-weight:900;border-top:2px solid rgba(255,255,255,.15);padding:2vh 0">
        <span>${esc(r.first)} ${esc((r.last || '').charAt(0))}.</span><span class="hq-clock" data-out="${esc(r.open.out_at)}"></span></div>`).join('')
        : '<div style="font-size:6vh;opacity:.7;margin-top:6vh">Nobody is out.</div>'}
      <div style="font-size:2.2vh;opacity:.5;margin-top:4vh">Updates every 20 seconds · click or press Esc to close</div>`;
    tickClocks();
  }
  function tickClocks() {
    document.querySelectorAll('.hq-clock').forEach(el => {
      const ms = Date.now() + skew - Date.parse(el.dataset.out);
      el.textContent = mins(ms); el.style.color = ms > 10 * 60000 ? '#FF3B5C' : '';
    });
  }
  function csv() {
    const list = R.filter(r => cls === 'all' || r.class_code === cls);
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['last', 'first', 'class', 'minutes used', 'minutes left', 'bonus points']].concat(list.map(r => [r.last, r.first, per(r.class_code), r.used, r.left, r.bonus]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.map(x => x.map(q).join(',')).join('\n')], { type: 'text/csv' }));
    a.download = 'hallway_quest_' + TRIMESTER + '.csv'; a.click();
  }
  async function load(quiet) {
    if (!quiet) $('hq-root').innerHTML = '<p class="bt-note">Loading…</p>';
    try {
      const { data, error } = await db.rpc('hq_teacher_list', { p_teacher_pass: teacherPass(), p_trimester: TRIMESTER });
      if (error) throw error;
      R = data.students || []; skew = Date.parse(data.server_now) - Date.now(); draw(); if ($('hq-board')) board();
    } catch (e) { $('hq-root').innerHTML = `<p class="bt-note">Could not load Hallway Quest (${esc(e.message)}). Unlock the dashboard again and retry.</p>`; }
  }
  async function fix(id, action) {
    if (action === 'refund' && !window.confirm('Refund this trip? Its minutes go back into the student’s bank.')) return;
    const { error } = await db.rpc('hq_teacher_fix', { p_teacher_pass: teacherPass(), p_trip_id: id, p_action: action });
    if (error) return alert('Could not change the trip: ' + error.message);
    load(true);
  }
  async function start(id, name) {
    const { data, error } = await db.rpc('hq_teacher_start', { p_teacher_pass: teacherPass(), p_student_id: id, p_trimester: TRIMESTER });
    if (error) return alert('Could not start the quest: ' + error.message);
    if (data && data.full) return alert(`Two students from this class are already out (${(data.out || []).join(', ')}). ${name} has to wait.`);
    load(true);
  }
  function wire() {
    if (wired) return; wired = true;
    const st = document.createElement('style');
    st.textContent = `.hq-t{width:100%;border-collapse:collapse;font-size:14px;margin-top:6px}.hq-t th{text-align:left;font-size:12.5px;opacity:.75;padding:6px}
      .hq-t td{padding:7px 6px;border-top:1px solid rgba(127,127,127,.2)}.hq-t .n{text-align:right;white-space:nowrap}.hq-row{cursor:pointer}.hq-row:hover{background:rgba(255,215,0,.08)}
      .hq-empty td{color:#FF3B5C}.hq-pill{background:#00E5A0;color:#1C1A2E;border-radius:99px;padding:1px 8px;font-size:12px;font-weight:800}
      .hq-clock{font-weight:900;font-variant-numeric:tabular-nums}.hq-log div{padding:4px 0;font-size:13.5px}`;
    document.head.appendChild(st);
    $('hq-root').addEventListener('change', e => { if (e.target.id === 'hq-cls') { cls = e.target.value; open = null; draw(); } });
    $('hq-root').addEventListener('click', e => {
      const b = e.target.closest('[data-hq]');
      if (b) { e.stopPropagation(); const a = b.dataset.hq; if (a === 'refresh') load(); else if (a === 'csv') csv(); else if (a === 'board') board(); else if (a === 'start') start(b.dataset.id, b.dataset.name); else fix(b.dataset.id, a); return; }
      const row = e.target.closest('.hq-row'); if (row) { open = open === row.dataset.id ? null : row.dataset.id; draw(); }
    });
  }
  window.renderHallwayTeacher = function () {
    wire(); load();
    clearInterval(live); clearInterval(clock);
    live = setInterval(() => { if ($('page-hallway') && $('page-hallway').classList.contains('active') && !document.hidden) load(true); }, 20000);
    clock = setInterval(tickClocks, 1000);
  };
})();
