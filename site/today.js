/* What is due today, shared by /review/ (review.js) and the home page (home-dash.js); build.js puts
 * this file in front of each. window.jpToday.
 * Words due (生词本), grammar cards due (started, or added with 加入语法本) and missed questions due.
 * The day's share is fixed when it starts (localStorage jp_today, this browser only: { d: date,
 * at: ms, w: [word], g: [[card id, level]], q: { N5: [question id] }, fin }), at most CAP of each,
 * the longest overdue first; what is left of it is read from the progress itself (graded / answered
 * since `at`), so it can be left and picked up again, and work done elsewhere counts.
 * A grammar point that was only missed in practice has no card yet: its question is on the review
 * list already, so it isn't asked twice. */
window.jpToday = (function () {
  var LV = ['N5', 'N4', 'N3', 'N2', 'N1'], K = 'jp_quiz_v1', PK = 'jp_today', CAP = { w: 30, g: 15, q: 20 };
  var IX = null, CARDS = null, BANK = {};   // BANK[level] = that level's question ids   // question ids that exist (others can't be asked); the grammar cards' index
  function lsJ(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function state() {
    var s = lsJ(K); if (s.v !== 1) s = { v: 1, reported: [], session: null, prefs: {}, mock: {}, fav: {} };
    ['answers', 'review', 'days', 'cards', 'cardDays', 'words'].forEach(function (k) { s[k] = s[k] || {}; });
    return fixReview(s);
  }
  // quiz.js put a guess or a right review answer 1,000 / 3,000 / 7,000 days out from 2026-11-17 to 12-19
  // (its fixReview(): keep in step). No right schedule is more than 7 days ahead; anything further goes
  // back to the day it was meant for. In memory only: the practice page writes it.
  function fixReview(s) {
    var n = Date.now() / 1000;
    for (var id in s.review) {
      var r = s.review[id]; if (!r || !(r.due - n > 8 * 86400)) continue;
      var a = s.answers[id] || [], t0 = a.length ? a[a.length - 1].t : 0, off = r.due - t0;
      r.due = t0 && off > 0 ? t0 + Math.min(7 * 86400, Math.round(off / 1000)) : Math.floor(n);
    }
    return s;
  }
  function put(s) { try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  // ─── What is due ───
  function wordDue(x, now) { return !!x && x.t > 0 && !x.ok && (x.due || 0) <= now; }
  function dueAll() {
    var S = state(), C = lsJ('jp_grammar_checks'), now = Date.now(), out = { w: [], g: [], q: [] }, gone = {};
    Object.keys(S.words).forEach(function (k) { if (wordDue(S.words[k], now)) out.w.push([k, S.words[k].due || 0]); });
    if (CARDS) LV.forEach(function (l) {
      var mine = (((S.prefs || {}).mgLv) || []).indexOf(l) >= 0;
      (CARDS[l] || []).forEach(function (a) {          // [card id, point, lesson, …] (quiz/grammar-index.json)
        var x = S.cards[a[0]], r = a[1];
        if ((C['g:' + r] || 0) > 0 && !mine) return;   // 已掌握
        if ((C['gs:' + r] || 0) < 0 && !mine) return;  // taken off the cards page
        if (x ? (x.due || 0) <= now : (C['gs:' + r] || 0) > 0) out.g.push([[a[0], l], x ? x.due || 0 : 0]);
      });
    });
    (S.reported || []).forEach(function (id) { gone[id] = 1; });
    Object.keys(S.review).forEach(function (id) {
      var r = S.review[id]; if (!/^n[1-5]-/.test(id) || !r || gone[id] || (IX && !IX[id])) return;
      if ((r.due || 0) * 1000 <= now) out.q.push([id, r.due || 0]);
    });
    ['w', 'g', 'q'].forEach(function (k) { out[k].sort(function (a, b) { return a[1] - b[1]; }); out[k] = out[k].map(function (x) { return x[0]; }); });
    return out;
  }
  function lvOf(id) { return 'N' + id.charAt(1); }
  function newPlan(D) {
    var P = { d: today(), at: Date.now(), w: D.w.slice(0, CAP.w), g: D.g.slice(0, CAP.g), q: {} };
    D.q.slice(0, CAP.q).forEach(function (id) { var l = lvOf(id); (P.q[l] = P.q[l] || []).push(id); });
    savePlan(P); return P;
  }
  function savePlan(P) { try { localStorage.setItem(PK, JSON.stringify(P)); } catch (e) {} }
  function plan() { var P = lsJ(PK); return P.d === today() && P.w && P.g && P.q ? P : null; }
  function qCount(q) { var n = 0; for (var l in q) n += q[l].length; return n; }
  // The part of the day's share not done yet.
  function left(P) {
    var S = state(), now = Date.now(), q = {};
    for (var l in P.q) {
      var xs = P.q[l].filter(function (id) { var a = S.answers[id] || [], x = a[a.length - 1]; return S.review[id] && !(x && x.t * 1000 >= P.at - 1000); });
      if (xs.length) q[l] = xs;
    }
    return { w: P.w.filter(function (k) { return wordDue(S.words[k], now); }),
      g: P.g.filter(function (c) { var x = S.cards[c[0]]; return !(x && x.t >= P.at); }), q: q };
  }
  function size(R) { return R.w.length + R.g.length + qCount(R.q); }
  function mins(w, g, q) { return Math.max(1, Math.round((w * 8 + g * 20 + q * 40) / 60)); }
  function firstLv(q) { return LV.filter(function (l) { return q[l] && q[l].length; })[0]; }

  function load(ids, index) {
    var get = function (u, d) { return fetch(u).then(function (r) { return r.json(); }).catch(function () { return d; }); };
    return Promise.all([get(ids, null), get(index, {})]).then(function (d) {
      if (d[0]) { IX = {}; LV.forEach(function (l) { var q = (d[0][l] || {}).q || {}; BANK[l] = []; for (var g in q) q[g].forEach(function (id) { IX[id] = 1; BANK[l].push(id); }); }); }
      CARDS = d[1];
    });
  }
  return { state: state, put: put, day: today, due: dueAll, plan: plan, savePlan: savePlan, newPlan: newPlan, left: left, size: size, qCount: qCount, mins: mins,
    firstLv: firstLv, CAP: CAP, load: load, ready: function () { return !!CARDS; }, known: function (id) { return !IX || !!IX[id]; },
    // [answered at least once, all] of a level's questions, as its practice page counts them; null until the index
    // is here. By the level's own list, not by the id: a bank holds some questions of the level below (N2: 16 with
    // n3- ids), which made this 1,320 where the practice page said 1,336.
    count: function (lv) {
      if (!IX) return null;
      var A = state().answers, ids = BANK[lv] || [], n = 0;
      ids.forEach(function (id) { if (A[id] && A[id].length) n++; });
      return [n, ids.length];
    } };
})();
