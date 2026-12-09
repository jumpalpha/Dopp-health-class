// Arcade Puzzles helper (2026-12-09): sign-in session, solve saving, and this device's solve record.
// Solves post to Supabase (puzzle_solve) for signed-in students; every device also keeps its own record.
(function () {
  if (window.DoppPuzzles) return;
  var URL = 'https://gmeyamrlqfrabtslsweu.supabase.co', KEY = 'sb_publishable_zClDCZZQEfC9DILpesPiHg_IcyRqW-c';
  var LOCAL = 'dopp_puzzles';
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
      var r = JSON.parse(localStorage.getItem('dopp_remember') || 'null');
      if (r && r.sid && r.pin && (r.perm || (r.tri === tri && (!r.exp || Date.now() < r.exp)))) return { id: r.sid, pin: r.pin };
    } catch (e) {}
    return null;
  }
  function local() { try { return JSON.parse(localStorage.getItem(LOCAL) || '{}') || {}; } catch (e) { return {}; } }
  function saveLocal(key, secs) {
    var all = local(), r = all[key] || { solves: 0 };
    r.solves = (r.solves || 0) + 1;
    if (secs && (!r.best_secs || secs < r.best_secs)) r.best_secs = secs;
    all[key] = r;
    try { localStorage.setItem(LOCAL, JSON.stringify(all)); } catch (e) {}
    return r;
  }
  var isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  window.DoppPuzzles = {
    MASTER: 10,   // different puzzles solved for the Puzzle Master achievement
    local: local,
    // Record a solve. Resolves to { local, server (or null), signedIn }.
    solved: function (key, secs) {
      var l = saveLocal(key, secs);
      if (isLocalHost) return Promise.resolve({ local: l, server: null, signedIn: false });
      return term().then(function (tri) {
        var ses = tri && session(tri);
        if (!ses) return { local: l, server: null, signedIn: false };
        return rpc('puzzle_solve', { p_student_id: ses.id, p_pin_hash: ses.pin, p_trimester: tri, p_puzzle: key, p_secs: secs || null })
          .then(function (r) { return { local: l, server: r, signedIn: true }; })
          .catch(function () { return { local: l, server: null, signedIn: true }; });
      }).catch(function () { return { local: l, server: null, signedIn: false }; });
    },
    // This student's solves (server when signed in, merged with this device).
    mine: function () {
      var l = local();
      if (isLocalHost) return Promise.resolve({ solves: l, signedIn: false });
      return term().then(function (tri) {
        var ses = tri && session(tri);
        if (!ses) return { solves: l, signedIn: false };
        return rpc('puzzle_mine', { p_student_id: ses.id, p_pin_hash: ses.pin, p_trimester: tri })
          .then(function (s) {
            var out = {}, k;
            for (k in l) out[k] = l[k];
            for (k in (s || {})) out[k] = s[k];
            return { solves: out, signedIn: true };
          })
          .catch(function () { return { solves: l, signedIn: true }; });
      }).catch(function () { return { solves: l, signedIn: false }; });
    },
    fmt: function (s) { if (!s) return ''; var m = Math.floor(s / 60), x = s % 60; return m + ':' + (x < 10 ? '0' : '') + x; }
  };
})();
