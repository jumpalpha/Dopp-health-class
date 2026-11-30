/*
 * op_check.js — Outcomes Paper prescreener (added 2026-11-30). Pure functions, no DOM:
 *   OPCheck.analyze(documentXml, stylesXml, max = 200) → report { expected, words, pages, deductions:[{item, pts, fix}], checks:{...}, text }
 * Reads a .docx's word/document.xml (+ styles.xml) and checks Mr. Dopp's directions ("CSI - WELLNESS FINAL OUTCOMES PAPER"):
 * title page, 4+ full pages of essay (≈1,000+ words), 12-pt Times New Roman, double-spaced, 7 sections, all 8 dimensions with
 * past → present → future, 2+ class examples, one source cited in the essay and on a Works Cited / References page,
 * and no leftover instructions. Points come off for what's missing; the expected grade is max minus those.
 * Worth 200 points (Orion, 2026-11-30); deductions below are written per 100 and scaled to max.
 */
(function (root) {
  const NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const DIMS = ['intellectual', 'emotional', 'social', 'physical', 'spiritual', 'environmental', 'financial', 'cultural'];
  const MIN_WORDS = 1000;   // ≈ 4 full pages, 12-pt TNR double-spaced (about 250 words a page)

  function parse(xml) { return new DOMParser().parseFromString(xml, 'application/xml'); }
  const kids = (el, name) => el ? Array.from(el.childNodes).filter(n => n.namespaceURI === NS && n.localName === name) : [];
  const kid = (el, name) => kids(el, name)[0] || null;
  const attr = (el, name) => el ? (el.getAttributeNS(NS, name) || el.getAttribute('w:' + name)) : null;

  function defaults(stylesXml) {
    const out = { font: null, size: null, line: null, styles: {} };
    if (!stylesXml) return out;
    const d = parse(stylesXml), all = d.getElementsByTagNameNS(NS, '*');
    const rPrDef = Array.from(all).find(n => n.localName === 'rPrDefault'), pPrDef = Array.from(all).find(n => n.localName === 'pPrDefault');
    const rp = rPrDef && kid(rPrDef, 'rPr'), pp = pPrDef && kid(pPrDef, 'pPr');
    if (rp) { const f = kid(rp, 'rFonts'), s = kid(rp, 'sz'); out.font = f && (attr(f, 'ascii') || attr(f, 'hAnsi')); out.size = s && +attr(s, 'val'); }
    if (pp) { const sp = kid(pp, 'spacing'); out.line = sp && attr(sp, 'line') ? +attr(sp, 'line') : null; }
    Array.from(d.getElementsByTagNameNS(NS, 'style')).forEach(st => {
      const id = attr(st, 'styleId'), r = kid(st, 'rPr'), p = kid(st, 'pPr'), o = {};
      if (r) { const f = kid(r, 'rFonts'), s = kid(r, 'sz'); if (f) o.font = attr(f, 'ascii') || attr(f, 'hAnsi'); if (s) o.size = +attr(s, 'val'); }
      if (p) { const sp = kid(p, 'spacing'); if (sp && attr(sp, 'line')) o.line = +attr(sp, 'line'); }
      const b = kid(st, 'basedOn'); if (b) o.basedOn = attr(b, 'val');
      out.styles[id] = o;
    });
    return out;
  }
  function styleVal(defs, id, key) { let s = defs.styles[id], guard = 0; while (s && guard++ < 10) { if (s[key] != null) return s[key]; s = defs.styles[s.basedOn]; } const n = defs.styles.Normal; return n && n[key] != null ? n[key] : defs[key]; }

  // paragraphs with text, font/size share, spacing, page breaks
  function paragraphs(docXml, defs) {
    const d = parse(docXml), body = d.getElementsByTagNameNS(NS, 'body')[0], out = [];
    let page = 0;
    Array.from(body ? body.getElementsByTagNameNS(NS, 'p') : []).forEach(p => {
      const pPr = kid(p, 'pPr'), sid = pPr && kid(pPr, 'pStyle') ? attr(kid(pPr, 'pStyle'), 'val') : 'Normal';
      if (pPr && kid(pPr, 'pageBreakBefore')) page++;
      const startPage = page;   // a line belongs to the page it starts on (a break at its end moves the NEXT line)
      const sp = pPr && kid(pPr, 'spacing'), line = sp && attr(sp, 'line') ? +attr(sp, 'line') : styleVal(defs, sid, 'line');
      let text = '', good = 0, total = 0, fonts = {}, sizes = {};
      Array.from(p.getElementsByTagNameNS(NS, 'r')).forEach(r => {
        const rPr = kid(r, 'rPr'), f = rPr && kid(rPr, 'rFonts'), s = rPr && kid(rPr, 'sz');
        const font = (f && (attr(f, 'ascii') || attr(f, 'hAnsi'))) || styleVal(defs, sid, 'font') || 'Times New Roman';
        const size = (s && +attr(s, 'val')) || styleVal(defs, sid, 'size') || 22;
        let t = '';
        Array.from(r.childNodes).forEach(n => { if (n.localName === 't') t += n.textContent; else if (n.localName === 'tab') t += ' '; else if (n.localName === 'br' && attr(n, 'type') === 'page') { text += t; t = ''; page++; } });
        text += t;
        const len = t.replace(/\s/g, '').length; total += len;
        if (/times new roman/i.test(font) && size === 24) good += len;
        fonts[font] = (fonts[font] || 0) + len; sizes[size] = (sizes[size] || 0) + len;
      });
      out.push({ text: text.trim(), page: startPage, style: sid, line, good, total, fonts, sizes });
    });
    return out;
  }

  const words = s => (String(s).match(/[A-Za-z0-9’']+/g) || []).length;
  function analyze(docXml, stylesXml, max) {
    max = max || 200; const k = max / 100;
    const defs = defaults(stylesXml), P = paragraphs(docXml, defs).filter(p => p.text || p.page);
    const ded = [], add = (item, pts, fix) => { if (pts > 0) ded.push({ item, pts: Math.round(pts * k), fix }); };
    const nonEmpty = P.filter(p => p.text);
    // title page = everything before the first page break (or the first short centered-looking lines)
    const firstBreak = nonEmpty.findIndex(p => p.page > 0);
    const titleParas = firstBreak > 0 && firstBreak <= 12 ? nonEmpty.slice(0, firstBreak) : nonEmpty.slice(0, Math.min(8, nonEmpty.findIndex(p => words(p.text) > 25) > 0 ? nonEmpty.findIndex(p => words(p.text) > 25) : 0));
    const titleText = titleParas.map(p => p.text).join(' \n ').toLowerCase();
    // works cited / references
    const wcIdx = nonEmpty.findIndex(p => /^(works cited|references|work cited|bibliography)\b/i.test(p.text) && words(p.text) <= 4);
    const bodyParas = nonEmpty.slice(titleParas.length, wcIdx >= 0 ? wcIdx : nonEmpty.length);
    const citeParas = wcIdx >= 0 ? nonEmpty.slice(wcIdx + 1) : [];
    const body = bodyParas.map(p => p.text).join('\n'), low = body.toLowerCase(), all = nonEmpty.map(p => p.text).join('\n').toLowerCase();
    const W = words(body);
    const checks = {};

    // 1. title page
    const tp = [['Thunder Ridge High School', /thunder ridge/], ['Wellness Final Outcomes Paper', /outcomes paper/], ['Dual Credit Health', /dual credit/], ['Teacher: Alan Dopp', /dopp/], ['the date', /\b(20\d\d|january|february|march|april|may|june|july|august|september|october|november|december)\b|\d{1,2}\/\d{1,2}/]];
    const tpMissing = titleParas.length ? tp.filter(([, re]) => !re.test(titleText)).map(x => x[0]) : tp.map(x => x[0]);
    checks.title = { ok: titleParas.length > 0 && !tpMissing.length, missing: tpMissing };
    if (!titleParas.length) add('Title page', 5, 'Add a title page first, on its own page (Insert → Break → Page break after it): Thunder Ridge High School · Wellness Final Outcomes Paper · your name · Dual Credit Health · Teacher: Alan Dopp · the date, all centered.');
    else if (tpMissing.length) add('Title page is missing: ' + tpMissing.join(', '), Math.min(5, tpMissing.length), 'Use the title page template at the end of the directions and fill in every line.');
    // 2. works cited + in-text citation
    checks.worksCited = wcIdx >= 0 && citeParas.some(p => words(p.text) >= 4);
    if (!checks.worksCited) add('Works Cited / References page', 5, 'Add a page at the end titled “Works Cited” (MLA) or “References” (APA) with your one source’s full citation. Free help: search “Purdue OWL MLA works cited”.');
    const inText = /\([A-Z][A-Za-z.'’-]+(,? (et al\.?)?)?(,? \d{4}| \d+|, n\.d\.|, \d+)?\)|\(“[^”]{3,}”\)|according to [A-Z]/.test(body);
    checks.inText = inText;
    if (!inText) add('Source cited in your essay', 3, 'Quote or paraphrase your source in the essay, then add a parenthetical citation, like (Smith 12) for MLA or (Smith, 2024) for APA.');
    // 3. font + size, 4. spacing (body only)
    const tot = bodyParas.reduce((a, p) => a + p.total, 0), good = bodyParas.reduce((a, p) => a + p.good, 0);
    const fontShare = tot ? good / tot : 0; checks.font = { ok: fontShare >= 0.9, share: Math.round(fontShare * 100) };
    if (tot && !checks.font.ok) { const f = {}; bodyParas.forEach(p => Object.entries(p.fonts).forEach(([k, v]) => f[k] = (f[k] || 0) + v)); const s = {}; bodyParas.forEach(p => Object.entries(p.sizes).forEach(([k, v]) => s[k] = (s[k] || 0) + v));
      const topF = Object.entries(f).sort((a, b) => b[1] - a[1])[0], topS = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
      add('Font: 12-point Times New Roman', 5, `Most of your paper is ${topF ? topF[0] : '?'}, ${topS ? topS[0] / 2 : '?'} pt. Select all (Ctrl + A), then set the font to Times New Roman and the size to 12.`); }
    const dbl = bodyParas.filter(p => words(p.text) >= 8), dblOk = dbl.filter(p => (p.line || 240) >= 456).length;
    checks.spacing = { ok: dbl.length > 0 && dblOk / dbl.length >= 0.9, share: dbl.length ? Math.round(dblOk / dbl.length * 100) : 0 };
    if (dbl.length && !checks.spacing.ok) add('Double spacing', 5, 'Select all (Ctrl + A), then Format → Line & paragraph spacing → Double.');
    // 5. length
    checks.words = W; checks.pages = Math.round(W / 250 * 10) / 10;
    if (W < MIN_WORDS) add(`Length: about ${checks.pages} pages of essay (4 full pages needed)`, Math.min(25, Math.ceil(25 * (MIN_WORDS - W) / MIN_WORDS)), `You have about ${W} words; 4 full pages is roughly ${MIN_WORDS}+. Add detail where paragraphs are short: What happened? Why did it matter? What did I learn? What will I do next?`);
    // 6. seven sections
    const SECTIONS = [['Introduction', /introduction|eight dimensions of wellness|lifelong wellness|this paper (will|reflects|explores)/],
      ['Personal Philosophy', /philosophy|wellness means to me|i believe/], ['Beliefs and Behaviors', /belief|behavio(u)?r|habits? (have|has) changed/],
      ['Eight Dimensions of Wellness', /dimension/], ['Changes in Your Philosophy', /(philosophy|understanding|view|outlook) (of wellness )?(has|have)? ?changed|changes? in (my )?(philosophy|thinking)|grown the most|since (this|the) (class|course) (began|started)/],
      ['The Future', /in the future|after this class|my plan|going forward|looking ahead|years from now/], ['Conclusion', /in conclusion|to conclude|conclusion|in the end|overall,|to sum up|biggest takeaway/]];
    checks.sections = SECTIONS.map(([n, re]) => ({ name: n, ok: re.test(low) }));
    checks.sections.filter(s => !s.ok).forEach(s => add('Section: ' + s.name, 3, `Add the “${s.name}” section in the order from the directions (I. Introduction → VII. Conclusion). A short heading helps the reader find it.`));
    // 7. eight dimensions + past/present/future in each
    const pos = DIMS.map(d => ({ d, i: low.indexOf(d) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i);
    const PAST = /\b(used to|before (this|the) class|when i was|younger|in the past|back then|growing up|as a (kid|child)|last year|years ago|i was|i didn'?t|i never)\b/, NOW = /\b(now|today|currently|these days|this class|i have learned|i've learned|i am|i'm)\b/, FUT = /\b(will|plan to|in the future|my goal|someday|hope to|want to|going to|i'd like)\b/;
    checks.dims = DIMS.map(d => {
      const k = pos.findIndex(x => x.d === d); if (k < 0) return { d, ok: false, past: false, now: false, fut: false };
      const seg = low.slice(pos[k].i, k + 1 < pos.length ? pos[k + 1].i : low.length);
      return { d, ok: true, past: PAST.test(seg), now: NOW.test(seg), fut: FUT.test(seg) };
    });
    checks.dims.forEach(x => {
      const D = x.d[0].toUpperCase() + x.d.slice(1);
      if (!x.ok) add(`Dimension missing: ${D}`, 3, `Write about your ${D} wellness using past → present → future: a short story from before, where you are now, and a realistic goal.`);
      else { const miss = [!x.past && 'past', !x.now && 'present', !x.fut && 'future'].filter(Boolean);
        if (miss.length) add(`${D}: no ${miss.join(' / ')}`, miss.length, `In your ${D} section, add the ${miss.join(' and ')} part (${miss.map(m => m === 'past' ? 'what you were like before, with a specific memory' : m === 'present' ? 'where you are now and what you’ve learned' : 'a specific, realistic goal and how you’ll do it').join('; ')}).`); }
    });
    // 8. two class examples
    const EX = [['PSA video', /p\.?s\.?a/], ['Quest', /\bquest\b/], ['Financial project', /financial (health )?(project|planning)|cost of your future/], ['Weight Control project', /weight control|island/],
      ['25 Things', /25 things/], ['Goal Writing', /goal writing|smart goal|s\.m\.a\.r\.t/], ['Family chart / Four Generations', /family (chart|tree|map)|four generations|roots (and|&) branches|familysearch/],
      ['Hallway Quest', /hallway quest/], ['CPR', /\bcpr\b|\baed\b/], ['Classwork / tests', /classwork|chapter test|unit test/]];
    checks.examples = EX.filter(([, re]) => re.test(low)).map(x => x[0]);
    if (checks.examples.length < 2) add(`Class examples: ${checks.examples.length} of 2`, 5 * (2 - checks.examples.length), 'Name at least two real things from this class (like the P.S.A. Video, the Weight Control Project, the Financial Project, Quest) and explain what you did, what it taught you, and how it changed your choices.');
    // 9. leftover instructions
    const LEFT = /\[your name\]|\[current date\]|delete this sentence|before you submit this assignment|questions to get you started|don.t like writing\? start here|final checklist|title page template/;
    checks.leftover = LEFT.test(all);
    if (checks.leftover) add('Leftover instructions or placeholder text', 5, 'Delete every instruction, the checklist, and bracketed text like [Your Name]. Your paper should only have the title page, your essay, and the Works Cited / References page.');

    const lost = ded.reduce((a, x) => a + x.pts, 0);
    return { v: 1, max, expected: Math.max(0, max - lost), pct: Math.round(Math.max(0, max - lost) * 100 / max), lost, words: W, pages: checks.pages, deductions: ded, checks, text: nonEmpty.map(p => p.text).join('\n') };
  }
  root.OPCheck = { analyze, MIN_WORDS };
})(typeof window !== 'undefined' ? window : globalThis);
