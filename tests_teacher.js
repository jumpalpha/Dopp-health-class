/*
 * tests_teacher.js — Teacher Dashboard → "Test Scores" and "Assignment Grades".
 * One row per student, one column per Schoology assignment, with class filter and Sort by.
 *   Test Scores:       Chapter Tests, Unit Tests, Final Exam (best %).
 *   Assignment Grades: every non-Tests item in grades_t2.js, in points, scored the way Grading Time scores it.
 * Read-only: uses the same teacher lists the other dashboard pages use; no database change needed.
 * Scores are what doppsclass.com has. Grades typed or excused by hand in Schoology can't be seen here.
 * Needs (from teacher.html): db, teacherPass(), TRIMESTER, periodLabel(), CLASSWORK_UNITS, GRADES_T2, Checklist.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const per = c => (typeof periodLabel === 'function' ? periodLabel(c) : c) || '—';
  const isTest = r => /^test/i.test(String(r.code || ''));
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Denver' });
  const shortDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const items = () => { const G = window.GRADES_T2; return G && G.term === TRIMESTER ? G.items : []; };
  const units = () => window.CLASSWORK_UNITS || [];

  async function rpc(name, args) {
    const { data, error } = await db.rpc(name, Object.assign({ p_teacher_pass: teacherPass(), p_trimester: TRIMESTER }, args || {}));
    if (error) throw error;
    return data;
  }
  const cmpName = (a, b) => String(a.last).localeCompare(String(b.last)) || String(a.first).localeCompare(String(b.first));
  const cmpPer = (a, b) => per(a.code).localeCompare(per(b.code), undefined, { numeric: true });

  // P: { root, pct, jobs(put) -> [{ name, run }], filters() -> [{ v, l, cols }], note }
  // column: { k, l, t, max, due, hi }   cell: { v (points), sub, txt, ok (not past due even without a score) }
  function table(P) {
    let students = null, warn = '', period = 'all', filter = null, sort = 'per', busy = false;

    async function load() {
      if (busy) return;
      busy = true;
      $(P.root).innerHTML = '<div class="card">Loading…</div>';
      const map = {}, failed = []; let why = '', good = 0;
      const put = (r, k, cell) => {
        const id = r.id || r.student_id; if (!map[id] && r.first == null) return;
        const o = map[id] || (map[id] = { id, first: r.first, last: r.last, code: r.code || r.class_code, s: {} });
        if (k && cell) o.s[k] = cell;
      };
      const jobs = P.jobs(put);
      for (const late of [0, 1, 2])   // slow jobs (the checklist) run after the quick ones, then the Excuse Plans go on top
        await Promise.all(jobs.filter(j => (j.late || 0) === late).map(async j => {
          try { await j.run(); good++; } catch (e) { failed.push(j.name); why = why || (e && e.message) || 'unknown error'; }
        }));
      busy = false;
      if (!good) {
        $(P.root).innerHTML = `<div class="card">Couldn't load scores: ${esc(why)}<br><button class="tst-b" data-again style="margin-top:10px">Try again</button></div>`;
        $(P.root).querySelector('[data-again]').onclick = load; return;
      }
      warn = failed.length ? `⚠ Couldn't load ${failed.join(', ')}. Blanks there may not be real. Tap Refresh.` : '';
      students = Object.values(map);
      draw();
    }

    function draw() {
      const root = $(P.root), filters = P.filters(), now = today();
      const F = filters.find(f => f.v === filter) || filters[0], cols = F.cols;
      if (/^[<>]/.test(sort) && !cols.some(c => c.k === sort.slice(1))) sort = 'per';
      const late = (r, c) => { const x = r.s[c.k]; return !!c.due && c.due < now && !c.optional && !(x && (x.v != null || x.ok)); };
      const periods = [...new Set(students.filter(r => !isTest(r)).map(r => per(r.code)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      const rows = students.filter(r => period === 'test' ? isTest(r) : !isTest(r) && (period === 'all' || per(r.code) === period));
      rows.forEach(r => {
        const got = cols.filter(c => c.max && !c.extra && r.s[c.k] && r.s[c.k].v != null);
        const max = got.reduce((t, c) => t + c.max, 0);
        r.avg = max ? Math.round(1000 * got.reduce((t, c) => t + r.s[c.k].v, 0) / max) / 10 : null;
        r.late = cols.filter(c => late(r, c)).length;
      });
      const num = (x, none) => x == null ? none : x, key = sort.slice(1), val = r => r.s[key] ? r.s[key].v : null;
      const how = {
        per: (a, b) => cmpPer(a, b), last: () => 0, first: (a, b) => String(a.first).localeCompare(String(b.first)),
        avgLo: (a, b) => num(a.avg, -1) - num(b.avg, -1), avgHi: (a, b) => num(b.avg, -1) - num(a.avg, -1), late: (a, b) => b.late - a.late
      }[sort] || (sort[0] === '<' ? (a, b) => num(val(a), -1) - num(val(b), -1) : (a, b) => num(val(b), -1) - num(val(a), -1));
      rows.sort((a, b) => how(a, b) || cmpName(a, b));

      const btn = (attr, v, l, on) => `<button class="tst-b${on ? ' on' : ''}" data-${attr}="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`;
      const opt = (v, l) => `<option value="${esc(v)}"${sort === v ? ' selected' : ''}>${esc(l)}</option>`;
      const pct = (v, c) => Math.round(v * 100 / c.max) + '%';
      const show = (v, c) => P.pct ? pct(v, c) : String(Math.round(v * 10) / 10);
      const arrow = c => sort === '<' + c.k ? ' ▲' : sort === '>' + c.k ? ' ▼' : '';
      const cell = (r, c) => {
        const x = r.s[c.k], od = late(r, c), hi = c.hi ? ' u' : '';
        if (x && x.v != null) return `<td class="${!c.extra && x.v < c.max * .7 ? 'lo' : ''}${hi}">${show(x.v, c)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</td>`;
        return `<td class="no${hi}">${x && x.txt ? esc(x.txt) : '—'}${od ? '<small class="lo">past due</small>' : ''}</td>`;
      };
      const foot = cols.map(c => {
        const got = rows.filter(r => r.s[c.k] && r.s[c.k].v != null);
        return `<td class="${c.hi ? 'u' : ''}">${got.length ? '<b>' + show(got.reduce((t, r) => t + r.s[c.k].v, 0) / got.length, c) + '</b>' : '—'}<small>${got.length}/${rows.length}</small></td>`;
      }).join('');
      const av = rows.filter(r => r.avg != null);
      const old = root.querySelector('.tst-wrap'), left = old ? old.scrollLeft : 0;
      root.innerHTML = `
        ${warn ? `<div class="card" role="alert" style="border-color:#b77900"><b>${esc(warn)}</b></div>` : ''}
        <div class="tst-bar"><span>Class</span>${btn('p', 'all', 'All periods', period === 'all')}${periods.map(p => btn('p', p, p, period === p)).join('')}${students.some(isTest) ? btn('p', 'test', 'Test accounts', period === 'test') : ''}</div>
        <div class="tst-bar"><span>Show</span>${filters.map(f => btn('f', f.v, f.l, f === F)).join('')}</div>
        <div class="tst-bar"><label for="${P.root}-sort">Sort by</label><select class="tst-sel" id="${P.root}-sort">
          <optgroup label="Students">${opt('per', 'Period, then last name')}${opt('last', 'Last name (A–Z)')}${opt('first', 'First name (A–Z)')}</optgroup>
          <optgroup label="Overall">${opt('late', 'Most past due first')}${opt('avgLo', 'Average: lowest first')}${opt('avgHi', 'Average: highest first')}</optgroup>
          <optgroup label="One column, lowest first">${cols.map(c => opt('<' + c.k, c.l + ': lowest first')).join('')}</optgroup>
          <optgroup label="One column, highest first">${cols.map(c => opt('>' + c.k, c.l + ': highest first')).join('')}</optgroup></select>
          <button class="tst-b" data-re>↻ Refresh</button></div>
        <p class="tst-note">${P.note}</p>
        <div class="card tst-wrap" tabindex="0" role="region" aria-label="Scores table"><table class="tst-t"><thead><tr><th scope="col">Student</th>
          <th scope="col" title="Points earned ÷ points possible on the scored work shown">Avg${/^avg/.test(sort) ? (sort === 'avgLo' ? ' ▲' : ' ▼') : ''}</th><th scope="col">Past due${sort === 'late' ? ' ▼' : ''}</th>
          ${cols.map(c => `<th scope="col" class="${c.hi ? 'u' : ''}"${arrow(c) ? ` aria-sort="${sort[0] === '<' ? 'ascending' : 'descending'}"` : ''}><button data-s="${esc(c.k)}" title="${esc(c.t)}">${esc(c.l)}${arrow(c)}</button>${P.pct ? '' : `<small>${c.extra ? 'bonus' : '/' + c.max}</small>`}${c.due ? `<small>${shortDate(c.due)}</small>` : ''}</th>`).join('')}</tr></thead>
        <tbody><tr class="avg"><th scope="row">Average<small>scored / students</small></th><td>${av.length ? '<b>' + Math.round(av.reduce((t, r) => t + r.avg, 0) / av.length) + '%</b>' : '—'}</td><td>${rows.reduce((t, r) => t + r.late, 0)}</td>${foot}</tr>
        ${rows.map(r => `<tr><th scope="row">${esc(r.last)}, ${esc(r.first)}<small>${esc(per(r.code))}</small></th><td class="${r.avg != null && r.avg < 70 ? 'lo' : ''}">${r.avg == null ? '—' : Math.round(r.avg) + '%'}</td><td class="${r.late ? 'lo' : 'no'}">${r.late || '0'}</td>${cols.map(c => cell(r, c)).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length + 3}">No students here yet.</td></tr>`}</tbody></table></div>`;
      root.querySelector('.tst-wrap').scrollLeft = left;
      root.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { period = b.dataset.p; draw(); });
      root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; draw(); });
      root.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const k = b.dataset.s; sort = sort === '<' + k ? '>' + k : sort === '>' + k ? 'per' : '<' + k; draw(); });
      $(P.root + '-sort').onchange = e => { sort = e.target.value; draw(); $(P.root + '-sort').focus(); };
      root.querySelector('[data-re]').onclick = load;
    }
    return load;
  }

  // excused work (Excuse Plan page) shows "excused" and is never past due
  const excused = (put, key) => ({ name: 'Excuse Plans', late: 2, run: async () => Object.entries((await rpc('ex_teacher_list')) || {}).forEach(([id, p]) =>
    (p.items || []).forEach(k => { const c = key(k); if (c) put({ id }, c, { txt: 'excused', ok: 1 }); })) });

  // ───────────── Test Scores ─────────────
  const tries = n => `${n || 1} ${(n || 1) === 1 ? 'try' : 'tries'}`;
  const dueOf = src => (items().find(i => i.src === src) || {}).due;
  window.renderTestsTeacher = table({
    root: 'tst-root', pct: true,
    note: 'Best score, with number of tries below it. <b class="lo">Red</b> = under 70%. A dash = not taken. Avg weighs each test by its points (Unit Tests count double). You can also tap a test name to sort by it: once for lowest, twice for highest.',
    jobs: put => [
      ...units().map(u => ({ name: 'Unit ' + u.unit, run: async () => ((await rpc('cw_teacher_list', { p_unit: u.unit })).rows || []).forEach(r => {
        put(r);
        Object.entries(r.ch_test || {}).forEach(([c, t]) => { if (t && t.best != null) put(r, 'c' + c, { v: t.best, sub: tries(t.tries) }); });
        if (r.unit_tries) put(r, 'u' + u.unit, { v: r.unit_best * 2, sub: tries(r.unit_tries) });
      }) })),
      { name: 'Final Exam', run: async () => ((await rpc('fe_teacher_list')).rows || []).forEach(r => { put(r); if (r.tries > 0 && r.best != null) put(r, 'final', { v: r.best * 4, sub: tries(r.tries) }); }) },
      excused(put, k => k === 'fe' ? 'final' : /^ch:/.test(k) ? 'c' + k.slice(3) : /^ut:/.test(k) ? 'u' + k.slice(3) : null)
    ],
    filters: () => {
      const of = us => us.flatMap(u => [...u.chapters.map(c => ({ k: 'c' + c, l: 'Ch ' + c, t: 'Chapter ' + c + ' Test', max: 100, due: dueOf('ch:' + c) })), { k: 'u' + u.unit, l: 'Unit ' + u.unit, t: 'Unit ' + u.unit + ' Test', max: 200, due: dueOf('ut:' + u.unit), hi: 1 }]);
      const fin = { k: 'final', l: 'Final', t: 'Final Exam', max: 400, due: dueOf('fe'), hi: 1 };
      return [{ v: 'graded', l: 'Units 1–5 (graded)', cols: [...of(units().filter(u => u.unit <= 5)), fin] },
        ...units().map(u => ({ v: 'u' + u.unit, l: 'Unit ' + u.unit, cols: of([u]) })), { v: 'all', l: 'Everything', cols: [...of(units()), fin] }];
    }
  });

  // ───────────── Assignment Grades (everything that isn't a test) ─────────────
  const SHORT = { 'pf:csi': 'CSI proof', 'pf:ao': 'AO proof', rc: 'Reading Check', 'pf:imagemaker': 'Image Maker', 'pf:personalities': '16 Personalities', tt: '25 Things', gc: 'Goal Writing',
    fc: 'Family Chart', fg: 'Four Generations', wc: 'Weight Control', 'pf:psa': 'PSA Video', fin: 'Financial', 'pf:poster': 'Poster', op: 'Outcomes Paper', cl: 'Checklist' };
  const label = i => SHORT[i.src] || (/^cw:/.test(i.src) ? 'Unit ' + i.src.slice(3) + ' Classwork' : i.n);
  const maxOf = src => (items().find(i => i.src === src) || {}).pts;
  const posted = (v, p) => p == null ? 'not posted' : Math.round(p) === Math.round(v) ? 'posted' : 'posted ' + p;
  const list = async (name, f, args) => { const d = await rpc(name, args); (Array.isArray(d) ? d : d.rows || d.students || []).forEach(f); };
  // turned-in work with an estimate until Grading Time posts the real score
  const graded = (src, rpcName, est) => put => ({ name: SHORT[src], run: () => list(rpcName, r => {
    put(r);
    if (r.status === 'submitted') { const e = est(r); put(r, src, r.posted_score != null ? { v: r.posted_score, sub: 'posted' } : e != null ? { v: e, sub: 'estimate' } : { txt: 'turned in', ok: 1 }); }
    else if (r.status && r.status !== 'none') put(r, src, { txt: 'started' });
  }) });
  window.renderGradesTeacher = (() => {
    const run = table({
      root: 'asg-root',
      note: 'Points earned on doppsclass.com. Under each score: <b>posted</b> = already in Schoology, <b>posted 45</b> = Schoology still has 45, <b>not posted</b> = waiting for Grading Time, <b>estimate</b> = turned in but not graded yet, <b>today</b> = Checklist grade as of now. <b class="lo">Red</b> = under 70% or past due. Grades you typed or excused by hand in Schoology don\'t show here; work excused on the Excuse Plan page does.',
      jobs: put => [
        { name: 'class list', run: () => list('cl_teacher_roster', r => put(r)) },
        { name: 'proofs', run: async () => ((await rpc('pf_teacher_list')).proofs || []).forEach(p => {
          const ex = p.status === 'exempt' || p.status === 'excused';
          put(p, 'pf:' + p.item, p.status === 'approved' && p.score != null ? { v: p.score, sub: posted(p.score, p.posted_score) } : { txt: ex ? 'excused' : p.status === 'pending' ? 'waiting' : p.status, ok: ex || p.status === 'pending' });
        }) },
        // this list gives one full name and is keyed by the same student id, so the class list supplies first/last
        { name: 'Reading Check', late: 1, run: () => list('reading_teacher_list', r => { if (r.turned_in_at) put({ id: r.id, first: r.name, last: '', code: r.class_code }, 'rc', { v: 5, sub: r.posted_at ? 'posted' : 'not posted' }); else if (r.attempts > 0) put({ id: r.id, first: r.name, last: '', code: r.class_code }, 'rc', { txt: 'not turned in' }); }) },
        { name: '25 Things', run: () => list('tt_teacher_list', r => put(r, 'tt', r.filled || r.noted ? { v: r.score, sub: posted(r.score, r.posted_score) } : null)) },
        ...items().filter(i => /^cw:/.test(i.src)).map(i => ({ name: label(i), run: () => list('cw_teacher_list', r => {
          const v = r.status === 'submitted' && r.final_score != null ? Math.round(r.final_score * i.pts / 100) : null;
          put(r, i.src, v != null ? { v, sub: posted(v, r.posted_score) } : r.status === 'draft' ? { txt: 'started' } : null);
        }, { p_unit: +i.src.slice(3) }) })),
        graded('gc', 'gc_teacher_list', r => r.est && r.est.score)(put),
        graded('fc', 'fc_teacher_list', r => r.est && r.est.score)(put),
        graded('fg', 'fg_teacher_list', r => r.est && r.est.score)(put),
        graded('op', 'op_teacher_list', r => r.report && r.report.expected)(put),
        { name: 'Financial', run: () => list('fin_teacher_list', r => {
          const sc = r.scored_at && r.scores ? Object.values(r.scores).reduce((t, x) => t + (Number(x) || 0), 0) : null;
          put(r, 'fin', r.status === 'submitted' ? (sc != null ? { v: sc, sub: 'your score' } : { v: 100, sub: 'estimate' }) : r.status !== 'not_started' ? { txt: 'started' } : null);
        }) },
        { name: 'Hallway Bonus', run: () => list('hq_teacher_list', r => put(r, 'hq', { v: r.bonus, sub: 'so far' })) },
        { name: 'Checklist and Weight Control', late: 1, run: async () => {
          const [cfg, ev, plans] = await Promise.all([rpc('cl_teacher_config_get'), rpc('cl_teacher_evidence', { p_student: null }), rpc('ex_teacher_list')]);
          const C = Checklist.config(cfg || {}, TRIMESTER);
          Object.entries(ev || {}).forEach(([id, e]) => {
            const p = Checklist.build(Object.assign({}, e, { plan: (plans || {})[id] }), C).summary.pacePct;
            if (p != null) put({ id }, 'cl', { v: Math.round(p * maxOf('cl') / 100), sub: 'today' });
            const w = e && e.bonus && e.bonus.wcq;
            if (w) put({ id }, 'wc', w.submitted ? { v: 100, sub: 'estimate' } : { txt: 'started' });
          });
        } },
        excused(put, k => k)
      ],
      filters: () => {
        const cols = items().filter(i => i.cat !== 'Tests').slice().sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : 0)
          .map(i => ({ k: i.src, l: label(i), t: i.n, max: i.pts, due: i.due, cat: i.cat, optional: /optional/i.test(i.n), hi: /^cw:/.test(i.src) }));
        const now = today(), hq = { k: 'hq', l: 'Hallway Bonus', t: 'Hallway Quest Bonus (extra credit): what they would get if no more minutes are used', max: 90, extra: 1 };
        return [{ v: 'all', l: 'All assignments', cols: [...cols, hq] }, { v: 'due', l: 'Due so far', cols: cols.filter(c => c.due <= now) },
          { v: 'cw', l: 'Classwork', cols: [...cols.filter(c => c.cat === 'Classwork'), hq] }, { v: 'pr', l: 'Projects', cols: cols.filter(c => c.cat === 'Projects') }];
      }
    });
    return () => items().length ? run() : ($('asg-root').innerHTML = '<div class="card">The assignment list for this trimester isn\'t set up yet (grades_t2.js).</div>');
  })();

  const css = document.createElement('style');
  css.textContent = `.tst-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 10px}.tst-bar>span,.tst-bar>label{font-weight:800;font-size:13px;min-width:52px}
  .tst-b{font:inherit;font-weight:800;font-size:13px;padding:6px 12px;border-radius:9px;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;cursor:pointer}.tst-b.on{background:#FFD700;color:#1A1030;border-color:#b38600}
  .tst-sel{font:inherit;font-weight:700;font-size:14px;padding:6px 10px;border-radius:9px;border:1px solid rgba(128,128,128,.5);background:var(--surface);color:var(--text);max-width:100%}
  .tst-note{font-size:13px;color:var(--dim);margin:0 0 10px}.lo{color:#b3122e!important;font-weight:800}
  .tst-wrap{overflow:auto;max-height:72vh;padding:0!important}.tst-t{border-collapse:separate;border-spacing:0;font-size:14px;width:100%}
  .tst-t th,.tst-t td{padding:7px 10px;border-bottom:1px solid rgba(128,128,128,.25);text-align:center;white-space:nowrap}.tst-t small{display:block;font-size:11px;font-weight:400;color:var(--dim)}
  .tst-t th:first-child{position:sticky;left:0;z-index:1;text-align:left;background:var(--surface);border-right:1px solid rgba(128,128,128,.35)}
  .tst-t thead th{position:sticky;top:0;z-index:2;background:var(--surface);vertical-align:top}.tst-t thead th:first-child{z-index:3}
  .tst-t thead button{font:inherit;font-weight:800;border:0;background:none;color:inherit;cursor:pointer;padding:2px 0}.tst-t td.u{background:rgba(255,215,0,.13);font-weight:700}.tst-t td.no{color:var(--dim)}
  .tst-t .avg th,.tst-t .avg td{border-bottom:2px solid rgba(128,128,128,.5)}`;
  document.head.appendChild(css);
})();
