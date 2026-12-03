// Arcade scores from the Next.js games (added 2026-12-03).
// The Next.js versions of the solo games (/arcade/play/...) only saved scores on the device, so since
// ~Nov 9 nothing they played reached the Arcade Leaderboard. Their game engine now calls
// window.DoppArcadePost(game, score, won) at game over (loading this file the first time and queuing
// the result in window.__dapq); this posts it the same way arcade_kit.js does.
(function () {
  if (window.DoppArcadePost) return;
  var URL = 'https://gmeyamrlqfrabtslsweu.supabase.co', KEY = 'sb_publishable_zClDCZZQEfC9DILpesPiHg_IcyRqW-c';
  var last = 0;
  function rpc(name, args) {
    return fetch(URL + '/rest/v1/rpc/' + name, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw new Error((j && j.message) || 'HTTP ' + r.status); return j; }); });
  }
  function term() {
    if (window.TERM && TERM.id) return Promise.resolve(TERM.id);
    try { var t = JSON.parse(localStorage.getItem('dopp_term') || 'null'); if (t && t.id) return Promise.resolve(t.id); } catch (e) {}
    return rpc('current_term', {}).then(function (t) { return t && t.id; }).catch(function () { return null; });
  }
  function session(tri) {
    try {
      var id = localStorage.getItem('qSID_' + tri), pin = sessionStorage.getItem('qPIN_' + tri);
      if (id && pin) return { id: id, pin: pin };
      var r = JSON.parse(localStorage.getItem('dopp_remember') || 'null');   // remembered device (term.js), even in a fresh tab
      if (r && r.sid && r.pin && (r.perm || (r.tri === tri && (!r.exp || Date.now() < r.exp)))) return { id: r.sid, pin: r.pin };
    } catch (e) {}
    return null;
  }
  function toast(html) {
    var el = document.getElementById('dap-toast');
    if (!el) {
      el = document.createElement('div'); el.id = 'dap-toast';
      el.style.cssText = 'position:fixed;left:50%;top:78px;transform:translateX(-50%);z-index:99999;max-width:92vw;padding:10px 16px;border-radius:14px;' +
        'background:rgba(7,7,26,.92);color:#eef0ff;border:1px solid rgba(255,209,102,.5);font:600 14px Geist,system-ui,sans-serif;text-align:center;box-shadow:0 10px 30px -10px rgba(0,0,0,.8)';
      document.body.appendChild(el);
    }
    el.innerHTML = html; el.style.display = 'block';
    clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = 'none'; }, 7000);
  }
  window.DoppArcadePost = function (game, score, won) {
    score = Math.round(Number(score) || 0);
    if (!game || score <= 0 || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
    if (Date.now() - last < 1500) return; last = Date.now();
    term().then(function (tri) {
      if (!tri) return;
      var ses = session(tri);
      if (!ses) { toast('🏆 <a href="/quest.html" style="color:#ffd166">Log in</a> to post your scores to the class leaderboard.'); return; }
      return rpc('arcade_submit', { p_student_id: ses.id, p_pin_hash: ses.pin, p_trimester: tri, p_game: game, p_score: score, p_won: !!won })
        .then(function (r) {
          if (!r) return;
          toast('📡 Posted! <b>#' + r.rank + '</b>' + (r.visitor ? ' among visitors' : ' in all classes · <b>#' + r.rank_group + '</b> in ' + (r.group || 'your class')) +
            (r.xp ? ' · ⭐ +' + r.xp + ' Verified XP' : '') + (r.level_up ? ' · 🎉 Level ' + r.level + '!' : '') +
            ' · <a href="/arcade_leaderboard.html?game=' + encodeURIComponent(game) + '" style="color:#ffd166">Leaderboard →</a>');
        })
        .catch(function (err) {
          var m = String(err && err.message || '');
          if (/too fast|unknown game/.test(m)) return;   // games with no board (e.g. Germ Snipes) stay quiet
          toast(/not signed/.test(m) ? '🔒 Your login expired. <a href="/quest.html" style="color:#ffd166">Log in again</a> to post scores.' : '⚠ Couldn\'t post your score right now.');
        });
    });
  };
  var q = window.__dapq || []; window.__dapq = { push: function (a) { window.DoppArcadePost.apply(null, a); } };
  q.forEach(function (a) { window.DoppArcadePost.apply(null, a); });
})();
