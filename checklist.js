/*
 * checklist.js — Trimester Task Checklist: rules + renderer.
 * Pure logic (no network). Used by the Teacher Dashboard draft now, and by a student page later.
 *
 *   const cfg = Checklist.config(savedConfig, trimesterId);   // fills in defaults
 *   const view = Checklist.build(evidence, cfg, { today });    // statuses for one student
 *   el.innerHTML = Checklist.render(view, { teacher: true });
 *
 * Status meanings (shown to people):
 *   complete        site saw the real activity (or Schoology/test box ticked = "Reported")
 *   in_progress     some real evidence, not enough yet
 *   not_started     no evidence yet
 *   no_record       no evidence, and the site wasn't recording this yet when it was due (neutral)
 *   needs_teacher   the site can't see this; the teacher confirms it
 *   teacher_done    confirmed / substituted by the teacher
 *   reported        student-reported box ticked (NOT verified, no XP)
 *   excused         teacher excused it for this student or the class
 */
(function (root) {
  // ───────────── course data (verified against the site, Oct 2026) ─────────────
  const CHAPTERS = {
    1: 'Understanding Health & Wellness', 2: 'Skills for a Healthy Life', 3: 'Mental and Emotional Health',
    4: 'Managing Stress', 5: 'Mental and Emotional Problems', 6: 'Building Healthy Relationships',
    7: 'Family Relationships', 8: 'Peer Relationships', 9: 'Resolving Conflicts and Preventing Violence',
    10: 'Nutrition for Health', 11: 'Managing Weight', 12: 'Physical Activity', 13: 'Personal Health Care',
    14: 'Skeletal, Muscular & Nervous Systems', 15: 'Cardiovascular, Respiratory & Digestive Systems',
    16: 'Endocrine & Reproductive Health',
    17: 'The Beginning of the Life Cycle', 18: 'The Life Cycle Continues', 19: 'Medicines & Drugs', 20: 'Tobacco',
    21: 'Alcohol', 22: 'Illegal Drugs', 23: 'Communicable Diseases', 24: 'STIs & HIV/AIDS',
    25: 'Noncommunicable Diseases & Disabilities', 26: 'Safety & Injury Prevention', 27: 'First Aid & Emergencies',
    28: 'Community & Environmental Health'
  };
  // lesson sections in each chapter's interactive reader (counted from chapterNN.html)
  const LESSONS = { 3: 3, 7: 3, 8: 3, 17: 2 };
  const lessonsIn = c => LESSONS[c] || 4;

  // Realms 1–5 = required. Activities and boss battles copied from the Quest page (quest.html REALMS),
  // with their Quest task keys so the teacher can see what a student self-checked there.
  const REALMS = [
    { id: 'r1', n: 1, name: 'Foundation Keep', icon: '🏰', color: '#38BFFF', chapters: [1, 2],
      acts: [[2, 'Health Triangle Self-Assessment'], [3, 'Health in the News Activity'], [6, '2-Week Habit Tracker']],
      boss: [7, 'Health Jeopardy', 'game01_jeopardy.html'] },
    { id: 'r2', n: 2, name: 'Mind Citadel', icon: '🧠', color: '#a855f7', chapters: [3, 4, 5],
      acts: [[2, 'Emotion Mapping Activity'], [5, 'Stress Management Plan'], [8, 'Mental Health Resource Research']],
      boss: [9, 'Who Wants to Be a Millionaire', 'game04_millionaire.html'] },
    { id: 'r3', n: 3, name: 'Relationship Realm', icon: '💞', color: '#FF3B5C', chapters: [6, 7, 8, 9],
      acts: [[2, 'Healthy Relationship Reflection'], [5, 'Family Dynamics Discussion'], [10, 'Conflict Resolution Role-Play']],
      boss: [11, 'Health Jeopardy', 'game01_jeopardy.html'] },
    { id: 'r4', n: 4, name: 'Nourish Dungeon', icon: '🥗', color: '#00E5A0', chapters: [10, 11, 12],
      acts: [[2, 'MyPlate Meal Planning Activity'], [5, 'Fad Diet De-bunker Challenge'], [8, 'One-Week Fitness Log']],
      boss: [9, 'Who Wants to Be a Millionaire', 'game04_millionaire.html'] },
    { id: 'r5', n: 5, name: 'Body Labyrinth', icon: '⚙️', color: '#FF8C00', chapters: [13, 14, 15, 16],
      acts: [[4, 'Body System Diagram Activity'], [9, 'Diagnose-the-Patient Challenge']],
      boss: [10, 'Health Jeopardy', 'game01_jeopardy.html'] }
  ];

  const VOCAB_MODES = [['flashcard', 'Flashcard Flip'], ['speedquiz', 'Speed Quiz'], ['wordbuild', 'Word Builder'], ['conceptmap', 'Concept Map']];

  // Arcade inventory (arcade.html): 29 solo + 5 partner + 2 team = 36 student games, + 16 classroom games = 52
  const SOLO = [['sprite_flap', 'Sprite Flap'], ['sprite_dash', 'Sprite Dash'], ['sprite_run', 'Sprite Run'], ['sprite_sling', 'Sprite Slingshot'],
    ['germ_invaders', 'Germ Invaders'], ['sprite_maze', 'Sprite Maze'], ['habit_breaker', 'Habit Breaker'], ['sprite_snake', 'Sprite Snake'],
    ['field_day', 'Field Day'], ['habit_showdown', 'Habit Showdown'], ['sprite_climb', 'Sprite Climb'], ['sprite_rider', 'Sprite Rider'],
    ['word_quest', 'Word Quest'], ['snack_2048', 'Snack 2048'], ['sprite_memory', 'Sprite Memory'], ['snack_stack', 'Snack Stack'],
    ['sprite_catch', 'Sprite Drops'], ['sprite_slice', 'Sprite Slice'], ['vocab_slice', 'Vocab Slice'], ['sprite_dodge', 'Sprite Dodge'],
    ['sprite_hoops', 'Sprite Hoops'], ['cup_pong', 'Cup Pong'], ['germ_sweeper', 'Germ Sweeper'], ['tic_tac_toe', 'Tic-Tac-Toe'],
    ['blast_blocks', 'Blast Blocks'], ['how_smart', 'How Smart Am I?'], ['coin_quest', 'Coin Quest'], ['immune_defense', 'Immune Defense'], ['sprite_siege', 'Sprite Siege']];
  const PARTNER = [['connect4_duel', 'Connect 4'], ['tictactoe_duel', 'Tic-Tac-Toe vs. a Friend'], ['battleship_duel', 'Battleship'], ['memory_duel', 'Dopp Memory'], ['dots_duel', 'Dots and Boxes']];
  const CLASSROOM = [['game01_jeopardy', 'Health Jeopardy', 'Boss'], ['game02_deal_or_no_deal', 'Deal or No Deal', 'Solo · Ch 19–22'],
    ['game03_wheel_of_fortune', 'Wheel of Fortune', 'Team'], ['game04_millionaire', 'Who Wants to Be a Millionaire', 'Boss'],
    ['game05_hot_takes', 'Hot Takes Buzzer Battle', 'Daily'], ['game06_escape_room', 'Health Escape Room', 'Team'],
    ['game07_survivor', 'Health Survivor', 'Wild'], ['game08_price_is_right', 'The Price Is Right', 'Daily'],
    ['game09_family_feud', 'Health Family Feud', 'Team'], ['game10_imposter', 'Health Imposter', 'Wild · Ch 23–25'],
    ['game11_taboo', 'Health Taboo', 'Team'], ['game12_would_you_rather', 'Would You Rather', 'Daily'],
    ['game13_pictionary', 'Health Pictionary Blitz', 'Team'], ['game14_shark_tank', 'Health Shark Tank', 'Boss · Ch 28'],
    ['dopp_spin', 'Dopp Spin', 'Daily'], ['game15_myth_busters', 'Myth Busters', 'Daily']];
  const SIDE_QUESTS = [['wcq', 'Weight Control Quest', 'weight-control-quest.html'], ['reflection', 'Reflection Paper Coach', 'side_quests.html'],
    ['whatif', 'The "What If" Game', 'side_quests.html'],
    ['finance', 'The Cost of Your Future', 'finance.html'],
    ['cpr', 'CPR & AED Side Quest', 'cpr_aed_quest.html']];

  // Verified XP rules (checked in the database, Oct 15 2026). Quest XP is separate and self-reported.
  const XP_RULES = {
    mastery: 'Chapter Mastery: +50 per chapter passed (8/10), once per chapter',
    arcade: 'Arcade: +10 the first time you WIN each game (once per game)',
    trail: 'Wellness Trail: +5 per day you play',
    live: 'Live games: +5 per correct answer',
    live_bonus: 'Live games: +25 end-of-game bonus when you qualify',
    quest: 'Quest XP (separate): +25 per Quest task (reading & vocab check themselves; class activities are self-reported), +5 per login day'
  };

  const TERM_DATES = {
    '2026-T1': ['2026-09-02', '2026-11-20'], '2026-T2': ['2026-12-01', '2027-03-05'], '2026-T3': ['2027-03-08', '2027-06-03']
  };
  const TRACK_START = '2026-10-15';   // reading + vocab + sprite-history evidence starts the day this went live

  // ───────────── time estimates (shown on the student Welcome screen) ─────────────
  // Default minutes by task type; the teacher can change these, or override any single item, in
  // Teacher Dashboard → Student Checklist Draft → Settings. Stored in checklist_config.config.
  const MINUTE_TYPES = [
    ['reading', 'Chapter reading (all lessons)', 20], ['vocab', 'Vocab game round', 5], ['mastery', 'Chapter Mastery quiz', 10],
    ['homework', 'Schoology homework', 20], ['test', 'Test taken in class', 30], ['activity', 'Sprite, Trail, live game & review tasks', 10],
    ['games', 'Arcade game goals', 15], ['project', 'Unit project (multi-day)', 60], ['learn', 'Classwork Learn (vocab check)', 10]
  ];
  const MINUTE_DEFAULTS = {}; MINUTE_TYPES.forEach(([k, , m]) => { MINUTE_DEFAULTS[k] = m; });
  function minuteType(id) {
    const p = String(id || '').split(':')[0];
    return { read: 'reading', vocab: 'vocab', mastery: 'mastery', hw: 'homework', test: 'test', games: 'games', proj: 'project', learn: 'learn' }[p] || 'activity';
  }
  const START_MIN = { 'start:letter': 3, 'start:reading': 7, 'start:csi': 15, 'start:ao': 10, 'start:personalities': 12, 'start:imagemaker': 10, 'start:25things': 25 };
  function minutesFor(it, cfg) {
    const id = typeof it === 'string' ? it : it && it.id;
    const o = cfg && cfg.min_override && cfg.min_override[id];
    if (o != null && o !== '' && !isNaN(o)) return Math.max(0, Number(o));
    if (START_MIN[id]) return START_MIN[id];
    const t = minuteType(id), m = cfg && cfg.minutes && cfg.minutes[t];
    return m != null && !isNaN(m) ? Math.max(0, Number(m)) : MINUTE_DEFAULTS[t];
  }

  // ───────────── config ─────────────
  function defaults(tri) {
    const d = TERM_DATES[tri] || TERM_DATES['2026-T1'];
    const hw = {}; for (let c = 1; c <= 16; c++) hw[c] = true;
    const acts = {}; REALMS.forEach(r => r.acts.forEach(([k]) => { acts[r.id + '_' + k] = true; }));
    const boss = {}; REALMS.forEach(r => { boss[r.id] = true; });
    return {
      start: d[0], end: d[1], track_start: TRACK_START, released: false,
      hw,                                    // chapter → has a Schoology homework
      tests: REALMS.map(r => ({ id: 'realm' + r.n, label: 'Realm ' + r.n + ' test', chapters: r.chapters.slice() })),
      acts, boss,
      trail_days: 3, sprite_days: 10, sprite_quiz: 30, live_min: 3, review_min: 2,
      solo_required: 'all',                  // 'all' or a number of different solo games
      partner_required: true,
      off: [],                               // items turned off for the whole class (e.g. 'partner:battleship_duel')
      minutes: Object.assign({}, MINUTE_DEFAULTS),   // default minutes per task type
      min_override: {},                      // item id → minutes (teacher override for one item)
      excuse_before: tri === '2026-T1' || !TERM_DATES[tri] ? 5 : 1,   // class-wide: everything for chapters below this is excused (T1 started before tracking)
      cw_required: tri !== '2026-T1',       // Unit Classwork: optional + counted as done in T1 (new, gathering feedback); required from T2
      self_report: tri === '2026-T1',       // 2026-11-30: student-ticked boxes (Schoology homework, outside tests, Unit 3 project) are T1 only; from T2 the site tracks all of it
      light_required: tri !== '2026-T1'     // 2026-11-18: chapters 17–28 required as a LIGHT track from T2 (read + Learn 80% + Mastery), any order, any time
    };
  }
  function config(saved, tri) {
    const base = defaults(tri), s = saved && typeof saved === 'object' ? saved : {};
    const out = Object.assign({}, base, s);
    ['hw', 'acts', 'boss', 'minutes', 'min_override'].forEach(k => { out[k] = Object.assign({}, base[k], s[k] || {}); });
    if (!Array.isArray(out.tests)) out.tests = base.tests;
    if (!Array.isArray(out.off)) out.off = [];
    out.self_report = base.self_report;    // not overridable by a saved config
    return out;
  }

  // ───────────── helpers ─────────────
  const DAY = 86400000;
  const iso = d => new Date(d).toISOString().slice(0, 10);
  const addDays = (s, n) => iso(Date.parse(s + 'T12:00:00Z') + n * DAY);
  const fmt = s => { if (!s) return ''; const d = new Date(s + 'T12:00:00Z'); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };

  // spread chapters 1–16 evenly from start to (end − 5 days, leaving a review week)
  function targets(cfg) {
    const t0 = Date.parse(cfg.start + 'T12:00:00Z'), t1 = Date.parse(addDays(cfg.end, -5) + 'T12:00:00Z');
    const out = {};
    for (let c = 1; c <= 16; c++) out[c] = (cfg.targets && cfg.targets[c]) || iso(t0 + (t1 - t0) * (c / 16));
    // light track 17–28: soft "aim by" dates spread over the same span (a nudge only, never a penalty)
    // 12 school Fridays (winter break skipped), spread evenly from the start to a week before the end
    const fris = []; for (let d = cfg.start; d <= addDays(cfg.end, -5); d = addDays(d, 1)) {
      const md = d.slice(5);
      if (new Date(d + 'T12:00:00Z').getUTCDay() === 5 && !(md >= '12-19' || md <= '01-04')) fris.push(d);
    }
    for (let c = 17; c <= 28; c++) {
      const k = c - 16, f = fris.length ? fris[Math.max(0, Math.min(fris.length - 1, Math.round(k * fris.length / 12) - 1))] : iso(t0 + (t1 - t0) * (k / 12));
      out[c] = (cfg.targets && cfg.targets[c]) || f;
    }
    return out;
  }

  // school days (Mon–Fri) from start to end, winter break Dec 21–Jan 1 skipped
  function schoolDays(a, b) {
    const out = []; if (!a || !b) return out;
    for (let d = a; d <= b; d = addDays(d, 1)) {
      const wd = new Date(d + 'T12:00:00Z').getUTCDay(), md = d.slice(5);
      if (wd > 0 && wd < 6 && !(md >= '12-21' || md <= '01-01')) out.push(d);
    }
    return out;
  }

  const DONE = { complete: 1, teacher_done: 1, reported: 1 };
  const LABEL = {
    complete: 'Complete', in_progress: 'In progress', not_started: 'Not started', no_record: 'No record yet',
    needs_teacher: 'Needs teacher verification', teacher_done: 'Teacher confirmed', reported: 'Student reported',
    excused: 'Excused'
  };

  // ───────────── build one student's checklist ─────────────
  function build(ev, cfg, opts) {
    ev = ev || {}; opts = opts || {};
    const today = opts.today || iso(Date.now());
    const verify = ev.verify || {}, manual = ev.manual || {};
    const off = new Set(cfg.off || []);
    const tgt = targets(cfg);

    // index evidence
    const reads = {}; (ev.reads || []).forEach(r => { (reads[r.c] = reads[r.c] || new Set()).add(r.i); });
    const vocab = {}; (ev.vocab || []).forEach(v => { vocab[v.c + ':' + v.m] = v; });
    const mastery = {}; (ev.mastery || []).forEach(m => { mastery[m.c] = m; });
    const arcade = {}; (ev.arcade || []).forEach(a => { arcade[a.g] = a; });
    const quest = new Set(ev.quest || []);
    const projKeys = new Set(((ev.bonus || {}).projects) || []);
    const learn = ev.learn || {};   // Classwork Learn best % per chapter
    const cwt = ev.cwtests || {}, chTest = cwt.ch || {}, unitTest = cwt.unit || {};   // site Chapter/Unit Test best % (2026-11-30)
    const unitOf = c => { const r = REALMS.find(x => x.chapters.indexOf(c) >= 0); return r ? r.n : (c === 27 ? 5 : c <= 18 ? 6 : c <= 22 ? 7 : c <= 25 ? 8 : 9); };   // Ch 27 is in Classwork Unit 5 (2026-11-30)
    const TESTED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 27];   // chapters with a Schoology "Chapter N Test (doppsclass)"
    function chTestItem(c) {
      const b = chTest[c] != null ? chTest[c] : chTest[String(c)];
      return finish({ id: 'test:ch' + c, kind: 'auto', label: 'Chapter ' + c + ' Test' + (c === 12 ? ' (Dance Day)' : ''),
        status: b != null ? 'complete' : 'not_started', detail: b != null ? 'best ' + b + '% · retakes allowed, 15 min apart' : 'take it in Classwork after Learn · your best score goes to Schoology',
        href: 'classwork.html?unit=' + unitOf(c) }, c);
    }

    const exBefore = Number(cfg.excuse_before) || 1;
    // Excuse Plan for this one student (supabase/excuse_plans.sql). Work they already finished still counts as done.
    const plan = ev.plan || {}, exChs = new Set((plan.ch || []).map(Number)), exItems = new Set(plan.items || []);
    const START_KEY = { reading: 'rc', '25things': 'tt', csi: 'pf:csi', ao: 'pf:ao', personalities: 'pf:personalities', imagemaker: 'pf:imagemaker' };
    function planned(id) {
      const ch = id.match(/:ch(\d+)(?::|$)/); if (ch && exChs.has(+ch[1])) return true;
      const m = id.match(/^(test:ch|test:unit|cw:unit|start:)(.+)$/); if (!m) return false;
      return exItems.has(m[1] === 'start:' ? START_KEY[m[2]] : ({ 'test:ch': 'ch:', 'test:unit': 'ut:', 'cw:unit': 'cw:' })[m[1]] + m[2]);
    }
    function finish(it, upToCh) {
      it.id = it.id || '';
      if (upToCh && upToCh < exBefore) {                       // whole class excused for early chapters
        it.notRequired = true;
        if (DONE[it.status]) { it.note = 'Excused for the class — not required'; }
        else { it.status = 'excused'; it.why = 'Excused for the whole class (before Ch ' + exBefore + ')'; it.note = 'Not required'; }
      } else if (off.has(it.id)) { it.status = 'excused'; it.why = 'Turned off for the whole class'; }
      else if (verify[it.id] === 'excused') { it.status = 'excused'; it.why = 'Excused by teacher'; }
      else if (verify[it.id] === 'done' && !DONE[it.status]) { it.status = 'teacher_done'; }
      else if (!DONE[it.status] && planned(it.id)) { it.status = 'excused'; it.why = 'Excuse Plan'; }
      it.label_status = LABEL[it.status];
      it.done = !!DONE[it.status];
      return it;
    }
    // missing evidence for something due before tracking existed is neutral, not a failure
    function untracked(it, due) {
      if (it.status === 'not_started' && due && due < cfg.track_start) { it.status = 'no_record'; it.note = 'Recording began ' + fmt(cfg.track_start) + ' — do it again to check it off'; }
      return it;
    }

    function chapterItems(c, required) {
      const items = [];
      const nL = lessonsIn(c), got = reads[c] ? reads[c].size : 0;
      items.push(untracked({ id: 'read:ch' + c, kind: 'auto', label: 'Read all ' + nL + ' lessons in the chapter reader',
        status: got >= nL ? 'complete' : got ? 'in_progress' : 'not_started', detail: got + ' of ' + nL + ' lessons read' + (got ? ' (' + Array.from({ length: nL }, (_, k) => (reads[c].has('s' + (k + 1)) ? '✓' : '○') + (k + 1)).join(' ') + ')' : '') + ' · Scroll to the end of each lesson, 15+ seconds each. Reading is how we learn. So read it!',
        href: 'chapter' + String(c).padStart(2, '0') + '.html' }, required && tgt[c]));
      VOCAB_MODES.forEach(([m, name]) => {
        const v = vocab[c + ':' + m];
        items.push(untracked({ id: 'vocab:ch' + c + ':' + m, kind: 'auto', label: 'Vocab game: ' + name + ' (70%+ correct)',
          status: v ? 'complete' : 'not_started',
          detail: v ? ('best score ' + (v.meta && v.meta.best_pct != null ? v.meta.best_pct : v.meta && v.meta.pct) + '% · played ' + v.n + '×') : 'play one full round — skipping doesn\'t count',
          href: 'vocab_engine.html?ch=' + c + (m === 'flashcard' ? '' : '#' + m), group: 'vocab' }, required && tgt[c]));
      });
      const ms = mastery[c];
      items.push({ id: 'mastery:ch' + c, kind: 'auto', label: 'Chapter Mastery check (practice — not your real test)',
        status: ms && ms.passed ? 'complete' : ms && ms.attempts ? 'in_progress' : 'not_started',
        detail: ms ? (ms.passed ? 'passed' : 'best ' + (ms.best || 0) + '/10 · need 8') + ' · ' + ms.attempts + ' tr' + (ms.attempts === 1 ? 'y' : 'ies') : 'get 8 of 10 right to pass',
        href: 'mastery.html?ch=' + c });
      if (!required) return items.map(it => finish(it));
      if (TESTED.indexOf(c) >= 0) items.push(chTestItem(c));
      if (cfg.self_report && cfg.hw[c] !== false) {
        const mk = 'hw:ch' + c;
        items.push({ id: mk, kind: 'manual', label: 'Homework done in Schoology',
          status: manual[mk] && manual[mk].on ? 'reported' : 'not_started', key: mk,
          detail: 'Tick this yourself once it\'s turned in on Schoology' });
      }
      (cfg.self_report ? cfg.tests : []).forEach(t => {
        const chs = (t.chapters || []).map(Number);
        if (!chs.length || Math.max.apply(null, chs) !== c) return;     // show a test on its last chapter
        const mk = 'test:' + t.id;
        items.push({ id: mk, kind: 'manual', label: 'Test taken outside DoppsClass — ' + t.label + (chs.length > 1 ? ' (Ch ' + chs.join(', ') + ')' : ''),
          status: manual[mk] && manual[mk].on ? 'reported' : 'not_started', key: mk,
          detail: 'Tick this yourself after you take it in class' });
      });
      if (c === 9 && cfg.self_report) {   // Unit 3 project (T1 only; T2+ uses the site-tracked Family Chart + Four Generations cards) (chapters 6–9): sits at the end of Ch 9, before Ch 10
        const mk = 'test:unit3-roots';   // manual key reuses the server's allowed test: pattern
        items.push({ id: 'proj:roots', kind: 'manual', label: 'Unit 3 Project: Roots & Branches',
          status: manual[mk] && manual[mk].on ? 'reported' : 'not_started', key: mk, href: 'family_quest.html',
          detail: 'Tick this yourself once your drawing photo and all four parts are turned in on Schoology' });
      }
      const unitR = REALMS.find(r => r.chapters[r.chapters.length - 1] === c);
      if (unitR) {   // Unit Classwork (classwork.html) sits at the end of each unit; the database writes cw_unitN_done
        const doneCW = projKeys.has('cw_unit' + unitR.n + '_done');
        const it = { id: 'cw:unit' + unitR.n, kind: 'auto', label: 'Unit ' + unitR.n + ' Classwork: vocab, mastery check & ' + (plan.st ? 'stories' : '3 stories'),
          status: doneCW ? 'complete' : 'not_started', href: 'classwork.html?unit=' + unitR.n,
          detail: doneCW ? 'turned in' : 'pass the mastery check (80%), write ' + (plan.st ? 'your stories' : '3 stories') + ', then turn it in (70%+)' };
        if (!doneCW && cfg.cw_required === false) {   // new this trimester: counts as done, not required yet
          it.status = 'complete'; it.detail = 'New and optional this trimester · counts as done · try it and tell Mr. Dopp what you think';
        }
        items.push(it);
        if (unitR.n <= 5) {   // Unit Test (40 questions, 80% to pass) — Schoology "Unit N Test (doppsclass)"
          const ub = unitTest[unitR.n] != null ? unitTest[unitR.n] : unitTest[String(unitR.n)];
          items.push({ id: 'test:unit' + unitR.n, kind: 'auto', label: 'Unit ' + unitR.n + ' Test (80%+)', href: 'classwork.html?unit=' + unitR.n,
            status: ub >= 80 ? 'complete' : ub != null ? 'in_progress' : 'not_started',
            detail: ub != null ? 'best ' + ub + '%' + (ub >= 80 ? '' : ' · need 80% · retakes allowed, 15 min apart') : (plan.uq || 40) + ' questions · opens after Learn and stories in every chapter' });
        }
      }
      return items.map(it => finish(it, c));
    }

    const realms = REALMS.map(r => {
      const chapters = r.chapters.map(c => ({ n: c, title: CHAPTERS[c], target: tgt[c], items: chapterItems(c, true) }));
      const due = tgt[r.chapters[r.chapters.length - 1]];
      const items = [];   // realm activities & boss battles are not tracked (no per-student record; teacher chose not to verify)
      return { id: r.id, n: r.n, name: r.name, icon: r.icon, color: r.color, due, chapters, items };
    });

    // ── all trimester long ──
    const care = ev.care || [];
    const careDays = care.filter(d => d.h > 0).length, quizTotal = care.reduce((s, d) => s + (d.q || 0), 0);
    const trailDays = (ev.trail && ev.trail.days) || [];
    const liveIn = (ev.live || []).filter(l => l.answered > 0);
    let reviews = 0;
    (ev.vocab || []).forEach(v => { if (v.n >= 2 && v.meta && v.meta.first_pct != null && v.meta.first_pct < 80) reviews++; });
    (ev.mastery || []).forEach(m => { if (m.fails > 0 && m.attempts > m.fails) reviews++; else if (m.fails > 1) reviews++; });

    const cprProj = new Set((ev.bonus && ev.bonus.projects) || []);
    const cprDone = cprProj.has('cpr_aed_quest_done'), cprStarted = cprDone || cprProj.has('cpr_aed_quest');
    const ongoing = [
      finish({ id: 'sprite:hatch', kind: 'auto', label: 'Hatch your Wellness Sprite', status: ev.pet ? 'complete' : 'not_started',
        detail: ev.pet ? 'hatched ' + fmt(iso(ev.pet.born)) + (ev.pet.alive === false ? ' · needs reviving' : '') : 'hatch one on the Sprite page', href: 'pet.html' }),
      finish({ id: 'sprite:care', kind: 'auto', label: 'Care for your sprite on ' + cfg.sprite_days + ' different days',
        status: careDays >= cfg.sprite_days ? 'complete' : careDays ? 'in_progress' : 'not_started',
        detail: careDays + ' of ' + cfg.sprite_days + ' days · log at least one healthy habit a day · best streak ' + ((ev.pet && ev.pet.best_streak) || 0),
        href: 'pet.html' }),
      finish({ id: 'sprite:quiz', kind: 'auto', label: 'Feed your sprite knowledge: ' + cfg.sprite_quiz + ' chapter questions right',
        status: quizTotal >= cfg.sprite_quiz ? 'complete' : quizTotal ? 'in_progress' : 'not_started',
        detail: quizTotal + ' of ' + cfg.sprite_quiz + ' right · use "Ask me a question" on the Sprite page', href: 'pet.html' }),
      finish({ id: 'trail:days', kind: 'auto', label: 'Wellness Trail: play on ' + cfg.trail_days + ' different days',
        status: trailDays.length >= cfg.trail_days ? 'complete' : trailDays.length ? 'in_progress' : 'not_started',
        detail: trailDays.length + ' of ' + cfg.trail_days + ' days played · you can travel 200 miles a day' +
          (ev.trail && ev.trail.finished ? ' · ' + ev.trail.finished + ' journey(s) finished' : ''), href: 'trail.html' }),
      finish({ id: 'live:games', kind: 'auto', label: 'Take part in ' + cfg.live_min + ' live class games',
        status: liveIn.length >= cfg.live_min ? 'complete' : liveIn.length ? 'in_progress' : 'not_started',
        detail: liveIn.length + ' of ' + cfg.live_min + ' · sign in first, then join and answer when we play in class' }),
      // tracked automatically from the CPR & AED Side Quest (hand spot, push-to-the-beat drill, AED steps, 5/5 quick check)
      finish({ id: 'cpr:handson', kind: 'auto', label: 'CPR & AED practice', status: cprDone ? 'complete' : cprStarted ? 'in_progress' : 'not_started',
        detail: cprDone ? 'CPR & AED Side Quest passed' : cprStarted ? 'started · finish the drills and pass the 5-question check' : 'do the CPR & AED Side Quest (Chapter 27)',
        href: 'cpr_aed_quest.html' }),
      finish({ id: 'review:weak', kind: 'auto', label: 'Go back over your weak spots (' + cfg.review_min + ' times)',
        status: reviews >= cfg.review_min ? 'complete' : reviews ? 'in_progress' : 'not_started',
        detail: reviews + ' of ' + cfg.review_min + ' · replay a vocab game you scored under 80% on, or retake a Mastery check you missed' })
    ];

    // ── games ──
    const played = a => a && a.plays > 0 && a.best > 0;
    const soloRows = SOLO.map(([k, t]) => {
      const a = arcade[k];
      return { key: k, title: t, played: played(a), won: !!(a && a.wins > 0), plays: a ? a.plays : 0, xp: !!(a && a.wins > 0), off: off.has('game:' + k) };
    });
    const soloNeed = cfg.solo_required === 'all' ? soloRows.filter(r => !r.off).length : Math.min(Number(cfg.solo_required) || 0, soloRows.length);
    const soloDone = soloRows.filter(r => r.played && !r.off).length;
    const partnerRows = PARTNER.map(([k, t]) => { const a = arcade[k]; return { key: k, title: t, played: !!(a && a.plays > 0), won: !!(a && a.wins > 0), plays: a ? a.plays : 0, off: off.has('partner:' + k) }; });
    const partnerNeed = partnerRows.filter(r => !r.off).length, partnerDone = partnerRows.filter(r => r.played && !r.off).length;
    const games = {
      solo: soloRows, partner: partnerRows, classroom: CLASSROOM.map(([k, t, tag]) => ({ key: k, title: t, tag, done: verify['class:' + k] === 'done' })),
      items: [
        finish({ id: 'games:solo', kind: 'auto', label: cfg.solo_required === 'all' ? 'Play every solo arcade game at least once' : 'Play ' + soloNeed + ' different solo arcade games',
          status: soloDone >= soloNeed ? 'complete' : soloDone ? 'in_progress' : 'not_started',
          detail: soloDone + ' of ' + soloNeed + ' played · finish a round with a score · you don\'t have to win', href: 'arcade.html' }),
        cfg.partner_required ? finish({ id: 'games:partner', kind: 'auto', label: 'Play each partner game with a classmate',
          status: partnerDone >= partnerNeed ? 'complete' : partnerDone ? 'in_progress' : 'not_started',
          detail: partnerDone + ' of ' + partnerNeed + ' · both of you must be signed in', href: 'arcade.html' }) : null
      ].filter(Boolean)
    };

    // ── XP (display only; nothing here awards XP) ──
    const vx = (ev.xp && ev.xp.verified) || {};
    const verifiedTotal = Object.keys(vx).reduce((s, k) => s + (vx[k] || 0), 0);
    const questTasks = (ev.xp && ev.xp.quest_tasks) || 0, questDays = (ev.xp && ev.xp.quest_days) || 0;
    const xp = { verified: vx, verifiedTotal, questTasks, questDays, questTotal: questTasks * 25 + questDays * 5 };

    // ── bonus (never required) ──
    const bonusCh = [];
    const lightReq = cfg.light_required !== false;
    for (let c = 17; c <= 28; c++) {
      let its = chapterItems(c, false);
      if (lightReq) {   // LIGHT TRACK: reading + Classwork Learn + Mastery (vocab games stay optional practice)
        const lb = Number(learn[c] != null ? learn[c] : learn[String(c)]) || 0;
        const lok = lb >= 80 || !!learn['ok' + c];   // 2nd try under 80% counts as done (2026-12-17)
        const unitN = c === 27 ? 5 : c <= 18 ? 6 : c <= 22 ? 7 : c <= 25 ? 8 : 9;   // Ch 27 is in Classwork Unit 5
        its = its.filter(i => !/^vocab:/.test(i.id));
        its.splice(1, 0, finish({ id: 'learn:ch' + c, kind: 'auto', label: 'Classwork: Learn the words (80%+)',
          status: lok ? 'complete' : lb > 0 ? 'in_progress' : 'not_started',
          detail: lb ? 'best ' + lb + '%' + (lb >= 80 ? '' : lok ? ' · done (2 tries) · review missed words' : ' · need 80% or a 2nd try') : 'match every word to its meaning · retakes allowed',
          href: 'classwork.html?unit=' + unitN }));
        if (TESTED.indexOf(c) >= 0) its.push(chTestItem(c));
        its.forEach(i => { i.light = true; });
      }
      bonusCh.push({ n: c, title: CHAPTERS[c], items: its, aim: lightReq ? tgt[c] : null, any: its.some(i => i.done || i.status === 'in_progress') });
    }
    const b = ev.bonus || {}, projects = new Set(b.projects || []);
    const quests = SIDE_QUESTS.map(([k, t, href]) => {
      let st = 'not_started', detail = 'Optional';
      if (k === 'wcq' && b.wcq) { st = b.wcq.submitted ? 'complete' : 'in_progress'; detail = b.wcq.submitted ? 'submitted' : 'stage ' + (b.wcq.stage || 0); }
      // finance.html: the database writes these markers (supabase/finance_quest.sql)
      if (k === 'finance' && projects.has('finance_quest_done')) { st = 'complete'; detail = 'submitted'; }
      else if (k === 'finance' && projects.has('finance_quest')) { st = 'in_progress'; detail = 'saved, not submitted yet'; }
      // cpr_aed_quest.html saves these through StudentSave (student_project_data): progress, then 'done' on a 5/5 quick check
      if (k === 'cpr' && projects.has('cpr_aed_quest_done')) { st = 'complete'; detail = 'quick check passed'; }
      else if (k === 'cpr' && projects.has('cpr_aed_quest')) { st = 'in_progress'; detail = 'started · pass the 5-question check'; }
      if (k === 'reflection' || k === 'whatif') detail = 'Optional AI-guided activity';
      return { key: k, title: t, href, status: st, detail, label_status: LABEL[st] };
    });

    // ── start of class (Orion 2026-12-07): listed before Chapter 1 and COUNTED in the % from T2 on. Evidence: _cl_start
    // (supabase/checklist_start.sql). A turned-in proof counts while it waits for review; a returned one doesn't.
    const start = [], st0 = ev.start;
    if (st0) {
      const add = (id, label, href, due, status, text, detail) => {
        const it = finish({ id: 'start:' + id, kind: 'auto', label, href, status, due, detail: detail + (due ? ' · due ' + fmt(due) : '') });
        if (it.status === status) it.label_status = text;   // keep the plain-words status unless Mr. Dopp changed it
        start.push(it);
      };
      const first = tgt[1], rd = st0.reading || {}, pf = st0.proofs || {}, tt = st0.things;
      add('letter', '💌 Read Mr. Dopp’s Welcome Letter', 'start.html#welcome-letter', first,
        ...(st0.letter ? ['complete', 'Read'] : ['not_started', 'Not read yet']), 'read to the end, signed in · about 3 minutes · always here to reread');
      add('reading', '📖 Reading Check', 'reading_check.html', first,
        ...(rd.turned_in ? ['complete', 'Turned in'] : rd.done ? ['in_progress', 'Finished. Now turn in your certificate'] : ['not_started', 'Not started']), '5 points · about 7 minutes · private');
      const proof = (k, label, href, text) => {
        const p = pf[k]; if (!p) return;   // not assigned this trimester
        if (['pending', 'approved', 'exempt'].includes(p.status)) href = 'proof.html#' + k;   // done: show what they turned in (Start Here is gone by then)
        add(k, label, href, p.due, ...({ approved: ['complete', 'Approved · ' + p.score + '/' + p.pts], pending: ['complete', 'Turned in'],
          exempt: ['excused', 'Excused'], returned: ['in_progress', 'Returned. Tap to fix it'] }[p.status] || ['not_started', 'Not turned in']), p.pts + ' points · ' + text);
      };
      proof('csi', '🎓 Proof of College of Southern Idaho sign-up', 'quest.html#su-csi', 'Part 1 of sign-up on My Quest');
      proof('ao', '💵 Proof of Advanced Opportunities', 'quest.html#su-ao', 'Part 2 of sign-up on My Quest');
      proof('personalities', '🧩 16 Personalities', 'proof.html#personalities', 'take the free test, answer two questions, turn in a screenshot');
      proof('imagemaker', '🎨 Image Maker: an image that represents you', 'proof.html#imagemaker', 'any image you choose · be creative');
      if (tt) add('25things', '📝 25 Things About Me', '25things.html', tt.due,
        ...(tt.shared && tt.noted >= tt.need ? ['complete', 'Complete'] : tt.filled || tt.noted ? ['in_progress', 'In progress'] : ['not_started', 'Not started']),
        '50 points · ' + (tt.shared ? 'list shared' : tt.filled + ' of 25 written') + ' · notes on ' + tt.noted + ' of ' + tt.need + ' classmates');
    }

    // ── required totals (chapters 1–16 + realm + ongoing + games). Bonus never counts. ──
    const required = start.slice();
    realms.forEach(r => { r.chapters.forEach(ch => required.push(...ch.items)); required.push(...r.items); });
    required.push(...ongoing, ...games.items);
    if (lightReq) bonusCh.forEach(ch => required.push(...ch.items));
    const counted = required.filter(i => i.status !== 'excused' && !i.notRequired);
    const done = counted.filter(i => i.done).length;
    // ON PACE (T2, 2026-11-30): items done ÷ items due by today (capped at 100%). Chapter items are due on their
    // chapter's target date; trimester-long items (sprite, trail, games, live) are due at the end. Schoology
    // "Checklist Progress" = 3 x pacePct. Null when nothing is due yet (post nothing).
    const dueOf = new Map(); start.forEach(i => dueOf.set(i, i.due));
    realms.forEach(r => { r.chapters.forEach(ch => ch.items.forEach(i => dueOf.set(i, ch.target))); r.items.forEach(i => dueOf.set(i, r.due)); });
    if (lightReq) bonusCh.forEach(ch => ch.items.forEach(i => dueOf.set(i, ch.aim)));
    const dueNow = counted.filter(i => (dueOf.get(i) || cfg.end) <= today).length;
    const pacePct = dueNow ? Math.min(100, Math.round(done * 100 / dueNow)) : null;
    const tally = {}; counted.forEach(i => { tally[i.status] = (tally[i.status] || 0) + 1; });
    // SHOULD BE (Orion 2026-12-15): share of the trimester's school days used up so far, so it moves every school day.
    // Weekdays only; winter break (Dec 21–Jan 1) skipped. Shown next to the real % with school days left.
    const sch = schoolDays(cfg.start, cfg.end), used = sch.filter(d => d <= today).length;
    const shouldPct = sch.length ? Math.min(100, Math.round(used * 100 / sch.length)) : 0;
    return {
      cfg, today, targets: tgt, start, realms, ongoing, games, xp, bonus: { chapters: bonusCh, quests },
      summary: { done, total: counted.length, pct: counted.length ? Math.round(done * 100 / counted.length) : 0, dueNow, pacePct, tally,
                 shouldPct, daysLeft: sch.length - used, daysTotal: sch.length,
                 excused: required.length - counted.length }
    };
  }

  // ───────────── render ─────────────
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON = { complete: '✓', teacher_done: '✓', reported: '☑', in_progress: '◐', not_started: '○', no_record: '–', needs_teacher: '👁', excused: '⤫' };

  function itemHTML(it, o) {
    if (!o.teacher && it.status === 'no_record') it = Object.assign({}, it, { status: 'not_started', label_status: 'Not done yet', note: '' });   // students: keep it simple
    const kindTag = it.kind === 'manual' ? '<span class="cl-tag cl-tag-rep">You tick this</span>'
      : it.kind === 'teacher' ? '<span class="cl-tag cl-tag-tch">Teacher</span>' : '';
    let control = '';
    if (it.kind === 'manual') {
      const can = !!o.manualEnabled;
      control = `<label class="cl-box"><input type="checkbox" data-manual="${esc(it.key)}"${it.status === 'reported' ? ' checked' : ''}${can ? '' : ' disabled'}>` +
        `<span>${it.status === 'reported' ? 'Done' : 'Tick when done'}</span></label>`;
    }
    const tctl = o.teacher ? `<span class="cl-tctl">` +
      (it.kind !== 'manual' && it.status !== 'teacher_done' && !it.done ? `<button data-verify="${esc(it.id)}" data-st="done">Mark done</button>` : '') +
      (it.status === 'teacher_done' ? `<button data-verify="${esc(it.id)}" data-st="">Undo</button>` : '') +
      (it.status === 'excused' && !/whole class|Excuse Plan/.test(it.why || '') ? `<button data-verify="${esc(it.id)}" data-st="">Un-excuse</button>`
        : it.status !== 'excused' ? `<button data-verify="${esc(it.id)}" data-st="excused">Excuse</button>` : '') + `</span>` : '';
    const label = it.href && !o.teacher ? `<a href="${esc(it.href)}">${esc(it.label)}</a>` : esc(it.label);
    const st = it.kind === 'manual' ? '' : `<span class="cl-st">${it.done || it.status === 'excused' ? '' : '<span title="Checks itself off when you do it">🔒</span> '}${esc(it.label_status)}</span>`;
    return `<li class="cl-item cl-${it.status}"><span class="cl-ic" aria-hidden="true">${ICON[it.status] || '○'}</span>
      <span class="cl-main"><span class="cl-label">${label}${kindTag ? ' ' + kindTag : ''}</span>
      <span class="cl-detail">${esc(it.detail || '')}${it.note ? ' · ' + esc(it.note) : ''}</span>${st}${control}</span>${tctl}</li>`;
  }

  // "Where you are" vs "Where you should be" — the should-be % climbs every school day
  function paceHTML(s, student) {
    if (s.shouldPct == null) return '';
    const gap = s.pct - s.shouldPct, you = student ? 'you' : 'they';
    const verdict = s.daysLeft <= 0 ? (s.pct >= 100 ? '✓ Finished' : 'Trimester is over')
      : gap >= 0 ? (gap ? `✓ ${gap}% ahead` : '✓ Right on track') : `⏰ ${-gap}% behind`;
    const cls = gap >= 0 || s.daysLeft <= 0 && s.pct >= 100 ? 'ok' : gap >= -10 ? 'warn' : 'bad';
    return `<div class="cl-pace">
      <div><span>Where ${you} are</span><b>${s.pct}%</b></div>
      <div><span>Where ${you} should be</span><b>${s.shouldPct}%</b></div>
      <div><span>School days left</span><b>${Math.max(0, s.daysLeft)}</b><small>of ${s.daysTotal}</small></div>
      <div class="cl-pv cl-pv-${cls}">${verdict}</div></div>`;
  }

  function render(v, o) {
    o = o || {};
    const s = v.summary, xp = v.xp, student = !o.teacher;
    const tallyHTML = student
      ? `<span class="cl-pill cl-complete">✓ ${s.done} done</span>` + (s.tally.in_progress ? `<span class="cl-pill cl-in_progress">◐ ${s.tally.in_progress} started</span>` : '') +
        `<span class="cl-pill">${s.total - s.done - (s.tally.in_progress || 0)} to go</span>`
      : ['complete', 'reported', 'teacher_done', 'in_progress', 'needs_teacher', 'not_started', 'no_record']
          .filter(k => s.tally[k]).map(k => `<span class="cl-pill cl-${k}">${esc(LABEL[k])}: ${s.tally[k]}</span>`).join('') +
        (s.excused ? `<span class="cl-pill cl-excused">Excused: ${s.excused}</span>` : '');
    let h = `<div class="cl-wrap">`;
    if (o.banner) h += `<div class="cl-banner">${o.banner}</div>`;
    h += `<div class="cl-head">
      <div><div class="cl-name">${esc(o.title || 'My Trimester Checklist')}</div>
        <div class="cl-sub">${esc(fmt(v.cfg.start))} – ${esc(fmt(v.cfg.end))} · Chapters ${Number(v.cfg.excuse_before) > 1 ? v.cfg.excuse_before : 1}–16 are required.${v.cfg.light_required !== false ? ' Chapters 17–28 are a required light track: do them in any order, any time.' : ' Chapters 17–28 are bonus.'}</div></div>
      <div class="cl-pct"><b>${s.pct}%</b><span>${s.done} of ${s.total} done</span>${s.pacePct != null ? `<span title="Done ÷ what's due so far. Your Schoology Checklist grade = 3 × this.">On pace (grade): <b>${s.pacePct}%</b></span>` : ''}</div></div>
      <div class="cl-bar" title="Green = where you are. Line = where you should be today."><i style="width:${s.pct}%"></i><em style="left:${s.shouldPct}%"></em></div>
      ${paceHTML(s, student)}
      <div class="cl-pills">${tallyHTML}</div>`;
    if (o.intro) h += o.intro;
    if (o.afterHead) h += o.afterHead;
    h += `<div class="cl-xp">
        <div><b>${xp.verifiedTotal}</b><span>Verified XP</span><small>${Object.keys(xp.verified).map(k => esc(XP_NAMES[k] || k) + ' ' + xp.verified[k]).join(' · ') || 'none yet'}</small></div>
        <div><b>${xp.questTotal}</b><span>Quest XP</span><small>${xp.questTasks} Quest tasks × 25 + ${xp.questDays} login days × 5</small></div>
      </div>`;

    // which chapter to open for a student: the first one still in progress, else the first unfinished one
    const chs = v.realms.flatMap(r => r.chapters);
    const liveCh = ch => ch.items.filter(i => i.status !== 'excused' && !i.notRequired);
    const openCh = (chs.find(ch => liveCh(ch).some(i => i.status === 'in_progress')) || chs.find(ch => liveCh(ch).some(i => !i.done)) || {}).n;

    let startHTML = '', startDone = false;
    if (v.start.length) {   // start-of-class items, listed before Realm 1
      const si = v.start.filter(i => i.status !== 'excused'), sd = si.filter(i => i.done).length;
      // a dropdown like each realm's chapters (Orion 2026-12-18): starts closed for everyone
      const sAll = si.length && sd === si.length, sDue = si.map(i => i.due).filter(Boolean).sort().pop();
      startDone = !!sAll;
      startHTML = `<section class="cl-realm" id="cl-start" style="--rc:#FF8C00"><h3>🚀 Start of class${sDue ? ` <small>finish by ${esc(fmt(sDue))}</small>` : ''}</h3>
        <details class="cl-ch"${o.open ? ' open' : ''}><summary><span class="cl-chn">Intro</span> Do these before Chapter 1
          <span class="cl-chm">${sAll ? '<span class="cl-done">✓ Done</span>' : si.length ? sd + '/' + si.length : 'not required'}</span></summary><ul>${v.start.map(i => itemHTML(i, o)).join('')}</ul></details></section>`;
    }

    // a fully finished realm drops below the unfinished ones on the student's page (Orion 2026-12-18); the teacher view stays 1–9
    const realmDone = r => { const it = r.chapters.flatMap(liveCh).concat(r.items.filter(i => i.status !== 'excused' && !i.notRequired)); return it.length > 0 && it.every(i => i.done); };
    const realmOrder = student ? v.realms.filter(r => !realmDone(r)).concat(v.realms.filter(realmDone)) : v.realms;
    // a finished Start of class moves down too, leading the finished group
    const startAt = student && startDone ? v.realms.filter(r => !realmDone(r)).length : 0;
    realmOrder.forEach((r, n) => {
      if (n === startAt) h += startHTML;
      const realmLive = r.chapters.some(ch => liveCh(ch).length);
      if (!realmLive) {   // whole realm excused: one quiet line
        h += `<section class="cl-realm cl-realm-off" style="--rc:${r.color}"><h3>${r.icon} Realm ${r.n} · ${esc(r.name)} <small>Ch ${r.chapters.map(c => c.n).join(', ')} · not required this trimester</small></h3></section>`;
        return;
      }
      h += `<section class="cl-realm" style="--rc:${r.color}"><h3>${r.icon} Realm ${r.n} · ${esc(r.name)} <small>${realmDone(r) ? '<span class="cl-done">✓ Realm complete</span>' : 'finish by ' + esc(fmt(r.due))}</small></h3>`;
      r.chapters.forEach(ch => {
        const live = liveCh(ch), d = live.filter(i => i.done).length, t = live.length;
        if (!t && student) {
          h += `<div class="cl-ch cl-ch-off"><span class="cl-chn">Ch ${ch.n}</span> ${esc(ch.title)} <span class="cl-chm">not required</span></div>`;
          return;
        }
        const open = o.open || (student && ch.n === openCh);
        const badge = t && d === t ? '<span class="cl-done">✓ Done</span>' : `${d}/${t}`;
        h += `<details class="cl-ch"${open ? ' open' : ''}><summary><span class="cl-chn">Ch ${ch.n}</span> ${esc(ch.title)}
          <span class="cl-chm">${t ? 'by ' + esc(fmt(ch.target)) + ' · ' : ''}${t ? badge : 'not required'}</span></summary><ul>${ch.items.map(i => itemHTML(i, o)).join('')}</ul></details>`;
      });
      if (r.items.length) h += `<div class="cl-sub2">Realm activities & boss battle</div><ul>${r.items.map(i => itemHTML(i, o)).join('')}</ul>`;
      h += `</section>`;
    });

    if (startAt >= realmOrder.length) h += startHTML;
    h += `<section class="cl-realm" style="--rc:#00E5A0"><h3>🌱 All trimester long</h3><ul>${v.ongoing.map(i => itemHTML(i, o)).join('')}</ul></section>`;

    const g = v.games;
    const chip = (on, t) => `<span class="cl-gc${on ? ' on' : ''}">${t}</span>`;
    h += `<section class="cl-realm" style="--rc:#FFD700"><h3>🎮 Games</h3><ul>${g.items.map(i => itemHTML(i, o)).join('')}</ul>
      <details class="cl-ch"${o.open ? ' open' : ''}><summary>Which solo games have I played? (${g.solo.filter(x => x.played).length}/${g.solo.length})</summary><div class="cl-games">` +
      g.solo.map(x => `<div class="cl-game${x.off ? ' off' : ''}"><b>${esc(x.title)}</b>${chip(x.played, x.played ? '✓ Played' : 'Not played')}${x.won ? chip(true, 'Won · +10 XP') : ''}</div>`).join('') +
      `</div></details><details class="cl-ch"${o.open ? ' open' : ''}><summary>Partner games — play with a classmate (${g.partner.filter(x => x.played).length}/${g.partner.length})</summary><div class="cl-games">` +
      g.partner.map(x => `<div class="cl-game${x.off ? ' off' : ''}"><b>${esc(x.title)}</b>${chip(x.played, x.played ? '✓ Played' : 'Not played')}${x.won ? chip(true, 'Won') : ''}</div>`).join('') +
      `</div></details>` +
      (student ? '' : `<details class="cl-ch"><summary>Classroom games (teacher-run, ${g.classroom.length}) — not tracked</summary><div class="cl-games">` +
        g.classroom.map(x => `<div class="cl-game"><b>${esc(x.title)}</b><span class="cl-gc">${esc(x.tag)}</span></div>`).join('') + `</div></details>`) + `</section>`;

    const light = v.cfg.light_required !== false;
    if (light) {
      const lc = ch => ch.items.filter(i => i.status !== 'excused' && !i.notRequired);
      h += `<section class="cl-realm" style="--rc:#a855f7"><h3>⚡ Light track: Chapters 17–28 <small>required · any order · due by ${esc(fmt(v.cfg.end))}</small></h3>
        <p class="cl-detail" style="margin:0 0 8px">For each chapter: read it, pass Classwork Learn (80%), and pass Chapter Mastery. About 40 minutes each. Start any time. The \"aim by\" dates keep you on pace (about one a week); they're a nudge, not a deadline. ⏰ means you're behind pace.</p>` +
        v.bonus.chapters.map(c => { const it = lc(c), d = it.filter(i => i.done).length;
          const full = it.length && d === it.length;
          if (!it.length && !o.teacher) return `<div class="cl-ch cl-ch-off"><span class="cl-chn">Ch ${c.n}</span> ${esc(c.title)} <span class="cl-chm">not required</span></div>`;
          const behind = it.length && !full && c.aim && v.today > c.aim;
          return `<details class="cl-ch"${o.open ? ' open' : ''}><summary><span class="cl-chn">Ch ${c.n}</span> ${esc(c.title)} <span class="cl-chm">${full ? '✓ done' : (behind ? '⏰ ' : '') + 'aim by ' + esc(fmt(c.aim))} · ${d}/${it.length}</span></summary><ul>${c.items.map(i => itemHTML(i, o)).join('')}</ul></details>`; }).join('') + `</section>`;
    }
    h += `<section class="cl-realm cl-bonus" style="--rc:#a855f7"><h3>⭐ Bonus XP — optional <small>never required</small></h3>` +
      (light ? '' : `<details class="cl-ch"><summary>Chapters 17–28 (${v.bonus.chapters.filter(c => c.any).length} started)</summary>` +
      v.bonus.chapters.map(c => `<details class="cl-ch"><summary><span class="cl-chn">Ch ${c.n}</span> ${esc(c.title)}</summary><ul>${c.items.map(i => itemHTML(i, Object.assign({}, o, { teacher: false }))).join('')}</ul></details>`).join('') +
      `</details>`) + `<ul>` + v.bonus.quests.map(q => `<li class="cl-item cl-${q.status}"><span class="cl-ic">${q.status === 'not_started' ? '☆' : ICON[q.status]}</span><span class="cl-main"><span class="cl-label">${student ? `<a href="${esc(q.href)}">${esc(q.title)}</a>` : esc(q.title)} <span class="cl-tag">Side quest</span></span><span class="cl-detail">${esc(q.detail)}</span>${q.status !== 'not_started' ? `<span class="cl-st">${esc(q.label_status)}</span>` : ''}</span></li>`).join('') +
      `</ul></section></div>`;
    return h;
  }

  const XP_NAMES = { mastery: 'Mastery', arcade: 'Arcade wins', trail: 'Trail', live: 'Live games', live_bonus: 'Live bonus' };

  const CSS = `
.cl-wrap{--cl-bg:#fff;--cl-tx:#1C1A2E;--cl-dim:rgba(28,26,46,.66);--cl-bd:rgba(28,26,46,.13);font-family:'Nunito',sans-serif;color:var(--cl-tx);max-width:980px}
.cl-banner{background:#fff4c2;border:2px dashed #b38600;color:#5a4300;border-radius:12px;padding:10px 14px;font-weight:800;margin-bottom:12px;font-size:14px}
.cl-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-end;flex-wrap:wrap}
.cl-name{font-family:'Cinzel',serif;font-size:20px;font-weight:700}.cl-sub{font-size:13px;color:var(--cl-dim);margin-top:2px}
.cl-pct{text-align:right}.cl-pct b{font-size:30px;display:block;line-height:1}.cl-pct span{font-size:12px;color:var(--cl-dim)}
.cl-pct span{display:block}.cl-pct span b{font-size:inherit;display:inline;line-height:inherit}
.cl-bar{position:relative;height:10px;border-radius:6px;background:rgba(28,26,46,.08);overflow:hidden;margin:10px 0}.cl-bar i{display:block;height:100%;background:linear-gradient(90deg,#00b37d,#00E5A0)}
.cl-bar em{position:absolute;top:0;bottom:0;width:3px;margin-left:-1px;background:#1C1A2E}
.cl-pace{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0 0 10px}
.cl-pace>div{border:1px solid var(--cl-bd);border-radius:10px;padding:7px 10px;background:var(--cl-bg)}
.cl-pace span{display:block;font-size:11.5px;font-weight:800;color:var(--cl-dim)}.cl-pace b{font-size:20px}.cl-pace small{font-size:11px;color:var(--cl-dim);margin-left:4px}
.cl-pace .cl-pv{display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;text-align:center}
.cl-pv-ok{color:#00875f}.cl-pv-warn{color:#b36b00}.cl-pv-bad{color:#c0392b}
@media(max-width:560px){.cl-pace{grid-template-columns:1fr 1fr}}
.cl-pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.cl-pill{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(28,26,46,.06)}
.cl-xp{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 16px}.cl-xp>div{background:var(--cl-bg);border:1px solid var(--cl-bd);border-radius:12px;padding:10px 12px}
.cl-xp b{font-size:22px;display:block}.cl-xp span{font-weight:800;font-size:13px}.cl-xp small{display:block;font-size:11.5px;color:var(--cl-dim);margin-top:2px}
.cl-xp .cl-xpnote{grid-column:1/-1;font-size:12.5px;color:var(--cl-dim);background:transparent;border-style:dashed}
.cl-realm{background:var(--cl-bg);border:1px solid var(--cl-bd);border-left:5px solid var(--rc);border-radius:14px;padding:12px 14px;margin-bottom:14px}
.cl-realm h3{font-size:16px;font-weight:800;margin-bottom:8px}.cl-realm h3 small{font-weight:600;color:var(--cl-dim);font-size:12px;margin-left:6px}
.cl-sub2{font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--cl-dim);margin:10px 0 4px}
.cl-ch{border:1px solid var(--cl-bd);border-radius:10px;margin:6px 0;background:rgba(28,26,46,.015)}
.cl-ch>summary{cursor:pointer;padding:9px 10px;font-weight:700;font-size:14px;list-style-position:inside}
.cl-chn{display:inline-block;min-width:44px;font-weight:800;color:var(--rc,#7a5c00)}.cl-chm{float:right;font-size:12px;color:var(--cl-dim);font-weight:600}
.cl-ch ul,.cl-realm>ul{list-style:none;margin:0;padding:0 6px 6px}
.cl-item{display:grid;grid-template-columns:24px 1fr;gap:2px 10px;align-items:start;padding:9px 6px;border-top:1px solid var(--cl-bd);font-size:14.5px}
.cl-ic{font-weight:900;text-align:center}.cl-label{font-weight:700}.cl-label a{color:inherit}.cl-detail{display:block;font-size:12px;color:var(--cl-dim)}
.cl-st{display:inline-block;font-size:12px;font-weight:800;margin-top:3px}.cl-done{color:#00875f;font-weight:800}
.cl-realm-off{opacity:.6;padding:9px 14px}.cl-realm-off h3{margin:0;font-size:14px}.cl-ch-off{padding:8px 10px;font-size:13.5px;color:var(--cl-dim);opacity:.75}
.cl-tag{font-size:10px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;padding:1px 6px;border-radius:5px;background:rgba(28,26,46,.07);margin-left:4px;vertical-align:middle}
.cl-tag-rep{background:#ffe9c2;color:#7a4b00}.cl-tag-tch{background:#e7dcff;color:#4b2a99}.cl-tag-auto{background:#d6f6ea;color:#035c40}
.cl-complete .cl-ic,.cl-complete .cl-st,.cl-teacher_done .cl-ic,.cl-teacher_done .cl-st{color:#00875f}
.cl-reported .cl-ic,.cl-reported .cl-st{color:#a86400}.cl-in_progress .cl-ic,.cl-in_progress .cl-st{color:#0a72b5}
.cl-needs_teacher .cl-st{color:#6b3fd1}.cl-no_record .cl-st,.cl-not_started .cl-st{color:var(--cl-dim)}.cl-excused{opacity:.6}.cl-excused .cl-label{text-decoration:line-through}
.cl-pill.cl-complete{background:#d6f6ea}.cl-pill.cl-reported{background:#ffe9c2}.cl-pill.cl-in_progress{background:#d8efff}.cl-pill.cl-needs_teacher{background:#e7dcff}
.cl-box{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:800;cursor:pointer;margin-top:5px;padding:6px 12px 6px 8px;border:2px solid #e2b04a;border-radius:10px;background:#fff8e6;color:#7a4b00}.cl-box input{width:22px;height:22px;accent-color:#a86400}
.cl-lock{font-size:13px;opacity:.55}
.cl-tctl{grid-column:2/-1;display:flex;gap:6px;flex-wrap:wrap}.cl-tctl button{font:700 11.5px 'Nunito',sans-serif;border:1px solid var(--cl-bd);background:#fff;border-radius:7px;padding:3px 9px;cursor:pointer}
.cl-tctl button:hover{border-color:#6b3fd1;color:#6b3fd1}
.cl-games{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;padding:6px 10px 10px}
.cl-game{border:1px solid var(--cl-bd);border-radius:9px;padding:7px 9px;font-size:13px;background:#fff}.cl-game b{display:block;margin-bottom:4px}.cl-game.off{opacity:.45}
.cl-gc{display:inline-block;font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:5px;margin:0 4px 2px 0;background:rgba(28,26,46,.06);color:var(--cl-dim)}.cl-gc.on{background:#d6f6ea;color:#035c40}
@media(max-width:640px){.cl-xp{grid-template-columns:1fr 1fr}.cl-xp b{font-size:18px}.cl-chm{float:none;display:block;margin-top:2px}.cl-pct{text-align:left}}
@media print{.cl-tctl,.cl-lock{display:none!important}.cl-ch{break-inside:avoid}.cl-realm{break-inside:avoid-page}.cl-banner{border-style:solid}}
`;
  function injectCSS() {
    if (typeof document === 'undefined' || document.getElementById('cl-css')) return;
    const st = document.createElement('style'); st.id = 'cl-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  root.Checklist = { CHAPTERS, REALMS, VOCAB_MODES, SOLO, PARTNER, CLASSROOM, SIDE_QUESTS, XP_RULES, TERM_DATES, LABEL,
    lessonsIn, defaults, config, targets, build, render, injectCSS, fmt, MINUTE_TYPES, MINUTE_DEFAULTS, minuteType, minutesFor };
})(typeof window !== 'undefined' ? window : globalThis);
