/* teacher_quick.js — Teacher Quick Tools (2026-12-17). Loaded by theme.js on every page.
 * Shows ONLY on Mr. Dopp's teacher test account (Alsmypal): a server-confirmed permanent account
 * (dopp_remember.perm + srv) that is not the Pilot demo account (dopp_demo).
 * A small 🧑‍🏫 button (left side, above My Checklist) opens big, smart-board-sized links to the Discuss Today deck
 * (doppsclass.com/discuss.html, opens on today's slide; plus the Google Slides copy), Teacher Dashboard, Timer, Live hosts and Schoology. Links open in a new tab,
 * so the student view stays where it was.
 * Alt+T opens/closes it. "Hide for now" hides the button until this tab is closed (Alt+T brings it back).
 * Device override: ?teachertools=on or ?teachertools=off (remembered on this device).
 */
(function () {
  if (window.DoppTeacherQuick) return;
  window.DoppTeacherQuick = true;
  try { if (window.top !== window.self) return; } catch (e) { return; }

  var DECK = '/discuss.html';   // no-login copy on doppsclass.com (opens on today's slide)
  var GSLIDES = 'https://docs.google.com/presentation/d/1Cmu5MWana0-Gi6CSOOhhRDl-h3NN2LD0RV-vVVyJwWo/edit';   // doppa@d93mail.com copy
  var DAYS = {"2026-12-01": [1, 4, "Welcome to WELL 255"], "2026-12-02": [2, 5, "Rules & expectations"], "2026-12-03": [3, 6, "College sign-up · Part 1: CSI"], "2026-12-04": [4, 7, "College sign-up · Part 2: Advanced Opportunities"], "2026-12-08": [5, 9, "Your total health & what affects it"], "2026-12-09": [6, 10, "Health risks & promoting wellness"], "2026-12-10": [7, 11, "Health skills, decisions & goals"], "2026-12-11": [8, 12, "Being a health-literate consumer"], "2026-12-15": [9, 13, "Unit 1 review & test"], "2026-12-16": [10, 15, "Self-esteem, identity & character"], "2026-12-17": [11, 16, "Expressing emotions in healthy ways"], "2026-12-18": [12, 17, "What stress is & how the body responds"], "2027-01-05": [13, 18, "Managing stress & building resilience"], "2027-01-06": [14, 19, "Mental disorders, depression & anxiety"], "2027-01-07": [15, 20, "Suicide prevention & getting help"], "2027-01-08": [16, 21, "Unit 2 review & test"], "2027-01-12": [17, 23, "Healthy relationships & communication"], "2027-01-13": [18, 24, "Peer pressure & unhealthy relationships"], "2027-01-14": [19, 25, "Healthy family relationships"], "2027-01-15": [20, 26, "Help for families + family project launch"], "2027-01-19": [21, 27, "Family project work day"], "2027-01-20": [22, 28, "Safe friendships & peer pressure"], "2027-01-21": [23, 29, "Dating & practicing abstinence"], "2027-01-22": [24, 30, "Causes of conflict & resolving it"], "2027-01-26": [25, 31, "Violence, bullying & abuse"], "2027-01-27": [26, 32, "Unit 3 review & test"], "2027-01-28": [27, 34, "Nutrients & MyPlate"], "2027-02-02": [28, 35, "Food labels & healthy eating patterns"], "2027-02-03": [29, 36, "Healthy weight & the Weight Control Quest"], "2027-02-04": [30, 37, "Eating disorders & a positive relationship with food"], "2027-02-05": [31, 38, "Physical activity, fitness & Dance Day"], "2027-02-09": [32, 39, "Unit 4 review & projects"], "2027-02-10": [33, 41, "Personal health care: skin, teeth, eyes, ears"], "2027-02-11": [34, 42, "Skeletal & muscular systems"], "2027-02-12": [35, 43, "The nervous system"], "2027-02-16": [36, 44, "Heart, lungs & digestion"], "2027-02-17": [37, 45, "Endocrine system, puberty & reproductive health"], "2027-02-18": [38, 46, "First aid, CPR & AED"], "2027-02-19": [39, 47, "Medical emergencies & disaster prep"], "2027-02-23": [40, 48, "Unit 5 review & test"], "2027-02-24": [41, 50, "Spotlight: medicines, tobacco, alcohol & drugs"], "2027-02-25": [42, 51, "Spotlight: communicable & noncommunicable diseases"], "2027-02-26": [43, 52, "Spotlight: life cycle, safety & community health"], "2027-03-02": [44, 54, "Catch-up day"], "2027-03-03": [45, 55, "Catch-up + Final Exam review"], "2027-03-04": [46, 56, "Final Exam"], "2027-03-05": [47, 57, "Last day: wrap-up & exit survey"]}
;   // date → [class day, deck slide, title]

  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  try {
    var q = new URLSearchParams(location.search).get('teachertools');
    if (q === 'on' || q === 'off') localStorage.setItem('dopp_tq', q);
  } catch (e) {}
  function isTeacher() {
    var o = null; try { o = localStorage.getItem('dopp_tq'); } catch (e) {}
    if (o === 'off') return false;
    if (o === 'on') return true;
    var r = get('dopp_remember'), d = get('dopp_demo');
    return !!(r && r.sid && r.perm && r.srv && !(d && d.sid === r.sid));
  }
  if (!isTeacher()) return;

  function today() { var t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  function slideFor() {
    var t = today(), keys = Object.keys(DAYS).sort();
    if (DAYS[t]) return { lab: 'Today', d: DAYS[t] };
    for (var i = 0; i < keys.length; i++) if (keys[i] > t) return { lab: 'Next class', d: DAYS[keys[i]] };
    return null;
  }

  var css = [
    '#tq-fab{position:fixed;left:14px;bottom:84px;z-index:10060;width:54px;height:54px;border-radius:50%;border:2px solid rgba(255,209,102,.7);',
    ' background:rgba(13,13,38,.92);color:#ffd166;font-size:26px;line-height:50px;text-align:center;cursor:pointer;box-shadow:0 8px 24px -8px rgba(0,0,0,.7);padding:0}',
    '#tq-fab:hover{transform:scale(1.06)}',
    '#tq-pan{position:fixed;left:14px;bottom:148px;z-index:10061;width:min(420px,calc(100vw - 28px));max-height:calc(100vh - 170px);overflow:auto;',
    ' background:rgba(13,13,38,.98);border:1px solid rgba(255,255,255,.14);border-radius:18px;padding:14px;box-shadow:0 24px 60px -16px rgba(0,0,0,.9);',
    ' font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#eef0ff;display:none}',
    '#tq-pan.open{display:block}',
    '#tq-pan h4{margin:2px 4px 10px;font-size:15px;letter-spacing:.06em;text-transform:uppercase;color:#ffd166}',
    '#tq-pan a,#tq-pan button.tq-b{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;min-height:58px;margin:0 0 8px;padding:10px 14px;',
    ' border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);color:#eef0ff;text-decoration:none;font-size:18px;font-weight:700;cursor:pointer;text-align:left;font-family:inherit}',
    '#tq-pan a:hover,#tq-pan button.tq-b:hover{background:rgba(255,255,255,.12)}',
    '#tq-pan a.tq-main{background:linear-gradient(90deg,rgba(255,209,102,.25),rgba(255,159,28,.18));border-color:rgba(255,209,102,.5)}',
    '#tq-pan .tq-i{font-size:24px;width:30px;text-align:center;flex:none}',
    '#tq-pan small{display:block;font-weight:600;font-size:13px;color:#b9bcdc}',
    '#tq-pan .tq-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}#tq-pan .tq-row a{margin:0 0 8px}',
    '#tq-pan .tq-foot{font-size:12px;color:#9ea2c6;margin:6px 4px 0}',
    '@media print{#tq-fab,#tq-pan{display:none!important}}'
  ].join('\n');

  function link(icon, text, href, sub, cls) {
    return '<a href="' + href + '" target="_blank" rel="noopener"' + (cls ? ' class="' + cls + '"' : '') + '><span class="tq-i">' + icon + '</span><span>' + text + (sub ? '<small>' + sub + '</small>' : '') + '</span></a>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function build() {
    if (document.getElementById('tq-fab')) return;
    var st = document.createElement('style'); st.id = 'tq-css'; st.textContent = css; document.head.appendChild(st);
    var s = slideFor();
    var main = s ? link('📋', s.lab + ': Day ' + s.d[0] + ' slide', DECK + '#slide-' + s.d[1], esc(s.d[2]), 'tq-main')
                 : link('📋', 'Discuss Today deck', DECK, 'Trimester 2 is over', 'tq-main');
    var pan = document.createElement('div'); pan.id = 'tq-pan'; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', 'Teacher quick tools');
    pan.innerHTML = '<h4>🧑‍🏫 Teacher tools</h4>' + main +
      link('🗂', 'Google Slides copy', GSLIDES, 'doppa@d93mail.com · editable') +
      link('📊', 'Teacher Dashboard', '/teacher.html') +
      '<div class="tq-row">' + link('⏱', 'Timer', '/timer.html') + link('📚', 'Schoology', 'https://d93.schoology.com/home') + '</div>' +
      '<div class="tq-row">' + link('🎮', 'Live Host', '/live_host.html') + link('🪙', 'Coin Quest Live', '/coin_host.html') + '</div>' +
      '<button class="tq-b" id="tq-hide" type="button"><span class="tq-i">🙈</span><span>Hide this button for now<small>Alt+T brings it back</small></span></button>' +
      '<p class="tq-foot">Only your teacher test account sees this. Links open in a new tab.</p>';
    var fab = document.createElement('button'); fab.id = 'tq-fab'; fab.type = 'button'; fab.title = 'Teacher tools (Alt+T)'; fab.setAttribute('aria-label', 'Teacher tools'); fab.textContent = '🧑‍🏫';
    document.body.appendChild(pan); document.body.appendChild(fab);
    var hidden = false; try { hidden = sessionStorage.getItem('dopp_tq_hide') === '1'; } catch (e) {}
    if (hidden) fab.style.display = 'none';
    fab.addEventListener('click', function () { pan.classList.toggle('open'); });
    document.getElementById('tq-hide').addEventListener('click', function () {
      pan.classList.remove('open'); fab.style.display = 'none'; try { sessionStorage.setItem('dopp_tq_hide', '1'); } catch (e) {}
    });
    pan.addEventListener('click', function (e) { if (e.target.closest('a')) pan.classList.remove('open'); });
    document.addEventListener('click', function (e) { if (pan.classList.contains('open') && !pan.contains(e.target) && e.target !== fab) pan.classList.remove('open'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') pan.classList.remove('open');
      if (e.altKey && (e.key === 't' || e.key === 'T' || e.code === 'KeyT')) {
        e.preventDefault(); fab.style.display = ''; try { sessionStorage.removeItem('dopp_tq_hide'); } catch (x) {}
        pan.classList.toggle('open');
      }
    });
  }
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
