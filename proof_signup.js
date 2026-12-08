/*
 * proof_signup.js — the "Start Here" sign-up section on quest.html (2026-11-30).
 * Orion: one place only. The CSI and AO instructions and their TURN IN boxes live together in the
 * Start Here section (#signup). It shows to everyone until the student is signed in AND has turned in
 * both proofs (pending or approved); then it is hidden. A returned proof brings it back.
 *
 * Turn in = screenshot, shrunk on the device, checked on the device (AO: OCR + green dot, see RULES),
 * sent with pf_submit. A failing check blocks the turn-in ("Fix it!"); the server refuses an AO proof
 * whose check didn't pass. Server: supabase/proofs.sql. Teacher: Proof Check (proof_teacher.js).
 */
(function () {
  const SB_URL = 'https://gmeyamrlqfrabtslsweu.supabase.co', SB_KEY = 'sb_publishable_zClDCZZQEfC9DILpesPiHg_IcyRqW-c';
  const TRI = (window.TERM && TERM.id) || '2026-T1';
  const KEYS = ['csi', 'ao'];
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let jumped = false;   // checklist.html links here with #su-csi / #su-ao; the section shows late, so scroll once it does
  let db = null, ses = null, sesKey = '', D = null;
  const picked = {}, checks = {};

  // ───────── what each screenshot must show ─────────
  const TERM_DATES = { '2026-T2': ['2026-11-23', '2027-03-04'] };
  const has = (t, ...ws) => ws.every(w => t.includes(w));
  // words are checked one by one: table cells wrap, so the reader mixes their lines together
  const RULES = {
    // AO is forgiving (Orion 2026-12-03): the right info anywhere on the screenshot is enough. One clear word per item,
    // and the date and green dot no longer have to line up with the WELL 255 row.
    ao: [['WELL 255 Wellness Through Healthy Living', t => /\b255\b/.test(t) || has(t, 'wellness') || has(t, 'healthy', 'living')],
         ['Thunder Ridge High School', t => /thunder|ridge/.test(t)],
         ['College of Southern Idaho', t => /southern|\bcsi\b|college of s/.test(t)]],
  };
  // CSI (Orion 2026-11-30): obvious signs of sign-up on the student's DualEnroll Status screen. Mr. Dopp only sees the
  // teacher side, so these follow his description: course + term + "Registered", not stuck on a step.
  const TERM_WORDS = { '2026-T2': [/trimester\s*(2|ii)\b/, 'Trimester 2'] };
  const PENDING = ['parent consent', 'consent needed', 'high school approval', 'college processing', 'awaiting', 'needed'];
  RULES.csi = [['WELL 255 Wellness Through Healthy Living', t => has(t, 'well', '255') || has(t, 'wellness', 'through')],
    ['this trimester\u2019s term (' + ((TERM_WORDS[TRI] || [])[1] || 'this trimester') + ')', t => !TERM_WORDS[TRI] || TERM_WORDS[TRI][0].test(t)],
    ['the word Registered (your registration is finished)', t => /\bregistered\b|\benrolled\b|\bcomplete\b/.test(t)]];
  // CSI is forgiving (Orion 2026-12-01): Grading Time confirms every CSI proof against CSI's own registration list,
  // so the screenshot only has to look like the right screen. One sign below is enough to turn it in; the RULES.csi
  // items above become notes ("Mr. Dopp will confirm"), never blockers.
  const CSI_SIGNS = t => has(t, 'well', '255') || has(t, 'wellness', 'through') || has(t, 'healthy', 'living')
    || /\b255\b|dual\s*enroll|southern\s*idaho|\bcsi\b|registered|trimester|enrolled/.test(t);
  const NEEDS_DATE = { ao: 'a submitted date in this trimester' }, NEEDS_GREEN = { ao: 'the green dot' };
  const FIX = {
    'WELL 255 Wellness Through Healthy Living': 'The course WELL 255 Wellness Through Healthy Living must show on your screenshot.',
    'Thunder Ridge High School': 'The school Thunder Ridge High School must show on your screenshot.',
    'College of Southern Idaho': 'The provider College of Southern Idaho must show on your screenshot.',
    'the green dot': 'The green dot must show on your screenshot (it\u2019s at the end of the WELL 255 row). No green dot means your request isn’t approved yet. See Mr. Dopp or the counselor.',
  };
  Object.assign(FIX, {
    'WELL 255 Wellness Through Healthy Living': 'The course WELL 255 Wellness Through Healthy Living must show on your screenshot.',
    'the word Registered (your registration is finished)': 'Your screenshot must show that you are Registered. Open the Status tab in DualEnroll and screenshot your WELL 255 row once it says Registered.',
  });
  const fixFor = m => /^pending step: /.test(m) ? 'Your registration isn\u2019t finished yet. DualEnroll shows \u201c' + esc(m.slice(14)) + '\u201d, so someone still has to do a step (you, a parent, the school or CSI). Wait until it says Registered, then take a new screenshot.'
    : /^this trimester/.test(m) ? 'The term must be this trimester (' + esc(((TERM_WORDS[TRI] || [])[1]) || 'this trimester') + '). If your screenshot shows a different term, you signed up for the wrong one. See Mr. Dopp.'
    : FIX[m] || (/^a submitted date/.test(m)
    ? 'Your screenshot must show a submitted date from this trimester (Nov 23 – Mar 4).' + (/shows/.test(m) ? ' It ' + esc(m.replace(/^.*\(WELL 255 /, '').replace(/\)$/, '')) + ', which is from an earlier trimester. Make a new WELL 255 funding request, then take the screenshot again.' : ' Make sure the Submitted Date column shows in your screenshot.')
    : esc(m));

  // ───────── picture handling ─────────
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(u);
        let w = img.naturalWidth, h = img.naturalHeight; const max = 1400;
        if (w > max || h > max) { const s = max / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
        let q = 0.8, out = cv.toDataURL('image/jpeg', q);
        while (out.length > 650000 && q > 0.35) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
        if (out.length > 650000) { cv.width = Math.round(w / 2); cv.height = Math.round(h / 2); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); out = cv.toDataURL('image/jpeg', 0.6); }
        res(out);
      };
      img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('bad image')); };
      img.src = u;
    });
  }
  let ocrLib = null;
  function loadOcr() {
    if (ocrLib) return ocrLib;
    ocrLib = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      sc.onload = () => res(window.Tesseract); sc.onerror = () => { ocrLib = null; rej(new Error('ocr')); }; document.head.appendChild(sc); });
    return ocrLib;
  }
  function greenPixels(url, rows) {
    return new Promise(res => { const im = new Image(); im.onload = () => {
      const sc = Math.min(1, 900 / Math.max(im.width, im.height)), w = Math.round(im.width * sc), h = Math.round(im.height * sc);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h);
      const d = cx.getImageData(0, 0, w, h).data; let n = 0;
      const band = rows && rows.length ? rows.map(([y0, y1]) => [y0 * sc, y1 * sc]) : null;
      for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2];
        if (g > 90 && g > r * 1.8 && g > b * 1.8) { const y = Math.floor(i / 4 / w); if (!band || band.some(([y0, y1]) => y >= y0 && y <= y1)) n++; } }
      res(n); }; im.onerror = () => res(0); im.src = url; });
  }
  // Tested on Mr. Dopp's two AO examples: enlarge 2x in grey, read as sparse text, take the date from the WELL 255 row.
  async function precheck(k, url) {
    if (!RULES[k]) return null;
    const out = { v: 1, found: [], missing: [] };
    try {
      let f = 1;
      const big = await new Promise(res => { const im = new Image(); im.onload = () => { f = Math.min(2, 2600 / im.width);
        const cv = document.createElement('canvas'); cv.width = Math.round(im.width * f); cv.height = Math.round(im.height * f);
        const cx = cv.getContext('2d'); cx.filter = 'grayscale(1)'; cx.drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/png')); }; im.src = url; });
      const T = await loadOcr(); const w = await T.createWorker('eng'); await w.setParameters({ tessedit_pageseg_mode: '11' });
      const r = await w.recognize(big, {}, { blocks: true }); await w.terminate();
      const words = (r.data.words && r.data.words.length ? r.data.words : (r.data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words))))
        .map(x => ({ t: String(x.text || '').toLowerCase(), y: (x.bbox.y0 + x.bbox.y1) / 2 / f, x: x.bbox.x0 / f }));
      const text = (r.data.text || '').toLowerCase().replace(/\s+/g, ' ');
      RULES[k].forEach(([label, test]) => (test(text) ? out.found : out.missing).push(label));
      if (k === 'csi' && !/\bregistered\b/.test(text)) { const p = PENDING.find(w => text.includes(w)); if (p) out.missing.push('pending step: ' + p); }
      if (k === 'csi') { out.forgiving = true; out.sign = CSI_SIGNS(text); }
      if (NEEDS_DATE[k]) {
        const [a, b] = TERM_DATES[TRI] || ['0000', '9999'];
        const iso = t => { const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(20\d\d)$/); return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null; };
        const groups = [];
        words.filter(x => /^(well|255|wellness|healthy|living)$/.test(x.t.replace(/[^a-z0-9]/g, ''))).sort((p, q) => p.y - q.y).forEach(w => {
          const g = groups.find(g => Math.abs(g.x - w.x) < 40 && w.y - g.y1 < 60); if (g) { g.y1 = w.y; g.n++; } else groups.push({ x: w.x, y0: w.y, y1: w.y, n: 1 }); });
        out.rows = groups.filter(g => g.n >= 3).map(g => [Math.round(g.y0 - 20), Math.round(g.y1 + 20)]);
        const all = words.map(x => ({ d: iso(x.t.replace(/[^0-9/]/g, '')), y: x.y })).filter(x => x.d);
        const rowDates = k === 'ao' ? all : out.rows.length ? all.filter(x => out.rows.some(([y0, y1]) => x.y >= y0 && x.y <= y1)) : all;   // AO: any date on the screenshot
        out.dates = rowDates.map(x => x.d);
        const inTerm = out.dates.some(d => d >= a && d <= b);
        (inTerm ? out.found : out.missing).push(NEEDS_DATE[k] + (out.dates.length && !inTerm ? ' (WELL 255 shows ' + out.dates.map(d => { const [y, m, dd] = d.split('-'); return +m + '/' + +dd + '/' + y; }).join(', ') + ')' : ''));
      }
    } catch (e) { out.ocr_failed = true; }
    // AO: a green dot anywhere on the screenshot (not tied to the WELL 255 row)
    if (NEEDS_GREEN[k]) { out.green = await greenPixels(url, k === 'ao' ? null : out.rows); (out.green >= 40 ? out.found : out.missing).push(NEEDS_GREEN[k]); }
    out.ok = out.forgiving ? !!out.sign : !out.missing.length && !out.ocr_failed;
    return out;
  }
  function checkBox(c) {
    if (!c) return '';
    if (c.forgiving && c.ok) return `<div class="ti-chk ok"><b>✅ Looks like your CSI screen. You can turn it in.</b>
      ${c.found.length ? `<div>${c.found.map(f => '✓ ' + esc(f)).join('<br>')}</div>` : ''}
      ${c.missing.length ? `<div><b>Couldn’t spot these, so Mr. Dopp will confirm them on CSI’s list:</b><ul>${c.missing.map(m => '<li>' + fixFor(m) + '</li>').join('')}</ul></div>` : ''}</div>`;
    if (c.forgiving && !c.ocr_failed) return '<div class="ti-chk bad"><b>⚠ This doesn’t look like your CSI DualEnroll screen.</b><div>Screenshot the DualEnroll page that shows your WELL 255 class (not cropped or blurry) and upload it again.</div><div class="ti-fix">Fix it! You can’t turn it in until it passes.</div></div>';
    if (c.ocr_failed && !c.found.length) return '<div class="ti-chk bad"><b>⚠ Couldn’t read this screenshot.</b><div>Take a clearer screenshot (the whole table, not cropped or blurry) and upload it again. Check your internet if this keeps happening.</div><div class="ti-fix">Fix it! You can’t turn it in until it passes.</div></div>';
    if (c.ok) return `<div class="ti-chk ok"><b>✅ Looks good. Everything Mr. Dopp needs is showing.</b><div>${c.found.map(f => '✓ ' + esc(f)).join('<br>')}</div></div>`;
    return `<div class="ti-chk bad"><b>⚠ This screenshot won’t pass.</b>
      <div><b>Why:</b><ul>${c.missing.map(m => '<li>' + fixFor(m) + '</li>').join('')}</ul></div>
      ${c.found.length ? `<div><b>Already OK:</b> ${c.found.map(esc).join(' · ')}</div>` : ''}
      <div class="ti-fix">Fix it! You can’t turn it in until it passes.</div></div>`;
  }

  // ───────── session + data ─────────
  function session() {
    try {
      const r = window.DoppRemember && DoppRemember.get();
      const id = localStorage.getItem('qSID_' + TRI) || (r && r.sid), pin = sessionStorage.getItem('qPIN_' + TRI) || (r && r.pin);
      return id && pin ? { id, pin } : null;
    } catch (e) { return null; }
  }
  const args = () => ({ p_student_id: ses.id, p_pin_hash: ses.pin, p_trimester: TRI });
  // proof.html → "Replace my screenshot" opens quest.html?redo=csi#su-csi: allowed until Mr. Dopp approves it (2026-12-08)
  let redo = new URLSearchParams(location.search).get('redo');
  const replacing = it => !!it && it.key === redo && it.status === 'pending';
  const submitted = it => it && ['pending', 'approved', 'exempt'].includes(it.status);

  // ───────── the TURN IN box inside each part ─────────
  function box(k) {
    const el = document.querySelector(`.ti[data-ti="${k}"]`); if (!el) return;
    if (!ses || !D) { el.innerHTML = `<div class="ti-h">📤 TURN IN YOUR PROOF</div><div class="ti-msg">Sign in first (your class code, last name and PIN), then turn in your screenshot right here.</div>`; return; }
    const it = (D.items || []).find(i => i.key === k);
    if (!it) { el.innerHTML = ''; return; }
    const st = it.status;
    if (st === 'exempt') { el.innerHTML = `<div class="ti-h ok">✅ EXEMPT</div><div class="ti-msg">Mr. Dopp excused you from this part.</div>`; return; }
    if (st === 'approved') { el.innerHTML = `<div class="ti-h ok">✅ APPROVED · ${it.score}/${it.pts}</div>${it.teacher_note ? `<div class="ti-msg">Mr. Dopp: ${esc(it.teacher_note)}</div>` : ''}`; return; }
    if (st === 'pending' && !replacing(it)) { el.innerHTML = `<div class="ti-h ok">✅ TURNED IN</div><div class="ti-msg">Mr. Dopp will check it. You don’t need to do anything else for this part.</div>`; return; }
    el.innerHTML = `<div class="ti-h">${replacing(it) ? '🔁 REPLACE YOUR SCREENSHOT' : '📤 TURN IN YOUR PROOF'}</div>
      ${replacing(it) ? '<div class="ti-msg">The one you turned in stays until you turn in a new one.</div>' : ''}
      ${st === 'returned' && it.teacher_note ? `<div class="ti-chk bad"><b>Returned. Why:</b> ${esc(it.teacher_note)}<div class="ti-fix">Fix it and upload a new screenshot.</div></div>` : ''}
      <label class="ti-pick">🖼 Choose my screenshot<input type="file" accept="image/png,image/jpeg,image/webp" data-f="${k}" hidden></label>
      <img class="ti-prev" id="ti-pv-${k}" hidden alt="your screenshot"><div id="ti-ck-${k}"></div>
      <button class="ti-go" type="button" data-send="${k}" disabled>TURN IN</button>
      <div class="ti-err" id="ti-er-${k}"></div>`;
    el.querySelector('[data-f]').onchange = async e => {
      const f = e.target.files && e.target.files[0]; $('ti-er-' + k).textContent = ''; if (!f) return;
      if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { $('ti-er-' + k).textContent = 'Please choose a PNG, JPG, or WebP picture.'; return; }
      if (f.size > 15 * 1024 * 1024) { $('ti-er-' + k).textContent = 'That picture is too big (15 MB max).'; return; }
      try { picked[k] = await shrink(f); } catch (x) { $('ti-er-' + k).textContent = 'Could not read that picture.'; return; }
      const pv = $('ti-pv-' + k); pv.src = picked[k]; pv.hidden = false;
      const btn = el.querySelector('[data-send]'); btn.disabled = true; delete checks[k];
      if (RULES[k]) {
        $('ti-ck-' + k).innerHTML = '<div class="ti-chk">🔎 Checking your screenshot…</div>';
        const mine = picked[k], c = await precheck(k, mine); if (picked[k] !== mine) return;
        checks[k] = c; $('ti-ck-' + k).innerHTML = checkBox(c);
        if (!c || !c.ok) return;   // Orion: no turn-in until it passes (the server checks too)
      }
      btn.disabled = false;
    };
    el.querySelector('[data-send]').onclick = async e => {
      const b = e.currentTarget; if (!picked[k]) return;
      b.disabled = true; b.textContent = 'SENDING…';
      const { data, error } = await db.rpc('pf_submit', Object.assign(args(), { p_item: k, p_img: picked[k], p_note: null, p_check: checks[k] || null }));
      if (error) { b.disabled = false; b.textContent = 'TURN IN'; $('ti-er-' + k).textContent = error.message; return; }
      delete picked[k]; delete checks[k]; if (redo === k) redo = null; D = data; draw(true);
    };
  }
  function draw(justSent) {
    const sec = $('signup'); if (!sec) return;
    const items = D ? D.items || [] : null;
    if (items && !items.some(i => KEYS.includes(i.key))) { sec.hidden = true; return; }   // no sign-up proofs this trimester
    if (!items && TRI === '2026-T1') { sec.hidden = true; return; }
    const doneAll = items && KEYS.every(k => submitted(items.find(i => i.key === k)));
    sec.hidden = !!(doneAll && !justSent && !items.some(replacing));   // signed in + both turned in → no longer shown
    KEYS.forEach(k => {
      const it = items && items.find(i => i.key === k), part = $('su-' + k), pill = document.querySelector(`.su-pill[data-pf="${k}"]`);
      if (pill) { const st = it && it.status;
        pill.textContent = !it ? 'To do' : st === 'exempt' ? '✓ Exempt' : st === 'approved' ? '✓ Approved' : st === 'pending' ? '✓ Turned in' : st === 'returned' ? 'Returned: fix it' : 'To do';
        pill.className = 'su-pill' + (st === 'approved' || st === 'pending' || st === 'exempt' ? ' ok' : st === 'returned' ? ' bad' : ''); }
      if (part && submitted(it)) part.open = false;
      box(k);
    });
    if (!jumped && D && !sec.hidden && /^#su-(csi|ao)$/.test(location.hash)) {
      jumped = true; const p = $(location.hash.slice(1)); if (p) { p.open = true; p.style.scrollMarginTop = '100px'; setTimeout(() => p.scrollIntoView(), 300); }
    }
    if (justSent && doneAll) { const m = $('su-alldone'); if (m) m.hidden = false; }
    const ex = $('su-exempt'); if (ex) ex.hidden = !ses || !D;
  }
  // ───────── Mr. Dopp: exempt this student (types the dashboard password on the student's screen) ─────────
  function wireExempt() {
    const go = $('su-ex-go'); if (!go) return;
    go.onclick = async () => {
      const items = KEYS.filter(k => $('su-ex-' + k) && $('su-ex-' + k).checked), pass = $('su-ex-pass').value;
      $('su-ex-msg').textContent = '';
      if (!items.length) { $('su-ex-msg').textContent = 'Pick at least one part.'; return; }
      if (!pass || !ses) return;
      go.disabled = true;
      const { error } = await db.rpc('pf_exempt', { p_teacher_pass: pass, p_student_id: ses.id, p_trimester: TRI, p_items: items });
      go.disabled = false; $('su-ex-pass').value = '';
      if (error) { $('su-ex-msg').textContent = error.message; return; }
      $('su-ex-msg').textContent = 'Exempted ✓'; sesKey = ''; await load();
    };
  }
  async function load() {
    const s = session(), key = s ? s.id + '|' + s.pin : '';
    if (key === sesKey && (D || !s)) return;
    sesKey = key; ses = s; D = null;
    if (!ses) return draw();
    try {
      db = db || window.supabase.createClient(SB_URL, SB_KEY);
      const { data, error } = await db.rpc('pf_status', args());
      if (!error) D = data;
    } catch (e) {}
    draw();
  }
  function start() { wireExempt(); draw(); load(); setInterval(load, 2000); }   // notices a sign-in or log-out on this page
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
