/* One count of what there is to review, for the whole site (window.jpToday; build.js puts this file in front of
 * review.js, home-dash.js, progress.js, quiz.js, words.js and my-grammar.js). Since 2026-12-24 (aileen, Phase 5.2.1)
 * no page counts for itself: until then the practice pages showed every question ever missed as "today's", the
 * progress page left out the words of the level pages, and so on.
 *
 * due()     what the schedule asks for now, whatever day it fell due and wherever it was learned:
 *           w  words — saved by hand (生词本) and started on a level's page (/n2-words/, entries with s: 1)
 *           g  grammar cards — started, or added with 加入语法本 (a point only missed in practice has no card yet:
 *              its question is on the list of misses already, so it isn't asked twice)
 *           q  missed questions
 * missed()  the whole list of misses, due or not (错题本). Same questions as due().q is taken from: alive().
 * round()   today's review as a task: what is due, what of it was done today, and its state.
 *
 * Localstorage jp_today, this browser only: { d: day, at: ms, w: [word], g: [[card id, level]], q: { N5: [id] }
 * = everything that was found due today, run: { w|g|q: { s: ms, xs: [...] } } = the run under way, at most CAP of
 * each kind, the longest overdue first }. Nothing in it says "done": an item is done when the record itself shows it
 * was worked on since `at` (or `s`) and the schedule doesn't ask for it any more. So a run can be left and taken up
 * again, work done elsewhere counts, looking at something counts for nothing, and a question missed again stays due.
 *
 * sets()    the unfinished practice sets, one for each place a set is begun at (see below). */
window.jpToday = (function () {
  var LV = ['N5', 'N4', 'N3', 'N2', 'N1'], K = 'jp_quiz_v1', PK = 'jp_today', SK = 'jp_sets', CK = 'jp_grammar_checks', CAP = { w: 30, g: 15, q: 20 }, KINDS = ['w', 'g', 'q'];
  var BANK = null, INDEX = null, KNOWN = {}, REV = {}, CARDS = null, bad = {};   // BANK[level] = its question ids; REV[id] = a question's revision when it isn't 1; CARDS = the grammar cards' index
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
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }   // the reader's own day, as in S.days

  // ─── What is due ───
  function wordDue(x, now) { return !!x && x.t > 0 && !x.ok && (x.due || 0) <= now; }
  function cardDue(S, C, a, l, now) {                  // a = [card id, point, lesson, …] (quiz/grammar-index.json)
    var x = S.cards[a[0]], r = a[1], mine = (((S.prefs || {}).mgLv) || []).indexOf(l) >= 0;
    if ((C['g:' + r] || 0) > 0 && !mine) return false;   // 已掌握
    if ((C['gs:' + r] || 0) < 0 && !mine) return false;  // taken off the cards page
    return x ? (x.due || 0) <= now : (C['gs:' + r] || 0) > 0;
  }
  // The questions on the list of misses: still in a bank, not reported by the reader, and not changed since the last
  // answer (a question whose answer changed starts over; quiz.js prune()). revOf(id) = the revision now, 0 = gone;
  // none = not known yet (the index is on its way): every one counts.
  function alive(S, revOf) {
    var gone = {}; (S.reported || []).forEach(function (id) { gone[id] = 1; });
    return Object.keys(S.review || {}).filter(function (id) {
      if (!S.review[id] || gone[id] || !/^n[1-5]-/.test(id)) return false;
      if (!revOf) return true;
      var v = revOf(id), a = (S.answers || {})[id], x = a && a[a.length - 1];
      return !!v && (!x || (x.rev || 1) === v);
    });
  }
  function missed(S) { return alive(S || state(), BANK ? function (id) { return KNOWN[id] ? REV[id] || 1 : 0; } : null); }
  function due(S) {
    S = S || state();
    var C = lsJ(CK), now = Date.now(), out = { w: [], g: [], q: [] };
    Object.keys(S.words).forEach(function (k) { if (wordDue(S.words[k], now)) out.w.push([k, S.words[k].due || 0]); });
    if (CARDS) LV.forEach(function (l) { (CARDS[l] || []).forEach(function (a) { if (cardDue(S, C, a, l, now)) out.g.push([[a[0], l], (S.cards[a[0]] || {}).due || 0]); }); });
    missed(S).forEach(function (id) { var d = S.review[id].due || 0; if (d * 1000 <= now) out.q.push([id, d]); });
    KINDS.forEach(function (k) { out[k].sort(function (a, b) { return a[1] - b[1]; }); out[k] = out[k].map(function (x) { return x[0]; }); });
    return out;
  }
  function lvOf(id) { return 'N' + id.charAt(1); }
  function size(D) { return D.w.length + D.g.length + D.q.length; }
  function mins(w, g, q) { return Math.max(1, Math.round((w * 8 + g * 20 + q * 40) / 60)); }

  // ─── Today's round ───
  function plan() { var P = lsJ(PK); return P.d === today() && P.w && P.g && P.q ? P : null; }
  function savePlan(P) { try { localStorage.setItem(PK, JSON.stringify(P)); } catch (e) {} }
  function qs(q) { var out = []; LV.forEach(function (l) { out = out.concat(q[l] || []); }); return out; }
  // The day's list with everything due now on it (kept only once there is something).
  function ledger(D) {
    var P = plan(), ch = false, has = {};
    if (!P) { if (!size(D)) return null; P = { d: today(), at: Date.now(), w: [], g: [], q: {} }; ch = true; }
    P.w.forEach(function (k) { has['w' + k] = 1; }); P.g.forEach(function (c) { has['g' + c[0]] = 1; }); qs(P.q).forEach(function (id) { has['q' + id] = 1; });
    D.w.forEach(function (k) { if (!has['w' + k]) { P.w.push(k); ch = true; } });
    D.g.forEach(function (c) { if (!has['g' + c[0]]) { P.g.push(c); ch = true; } });
    D.q.forEach(function (id) { if (!has['q' + id]) { var l = lvOf(id); (P.q[l] = P.q[l] || []).push(id); ch = true; } });
    if (ch) savePlan(P);
    return P;
  }
  // When an item was last worked on (ms): graded, or answered.
  function worked(S, k, x) {
    if (k === 'w') return (S.words[x] || {}).t || 0;
    if (k === 'g') return (S.cards[x[0]] || {}).t || 0;
    var a = S.answers[x] || []; return a.length ? a[a.length - 1].t * 1000 + 999 : 0;
  }
  function need(S) {
    S = S || state(); var C = lsJ(CK), k, g = Object.keys(S.cards).length > 0;
    for (k in C) if (!g && k.indexOf('gs:') === 0 && C[k] > 0) g = true;
    return { g: g, q: Object.keys(S.review).length > 0 };
  }
  function ready(S) { if (BANK && CARDS) return true; var n = need(S); return !(n.g && !CARDS) && !(n.q && !BANK); }
  // st: wait / fail = the files that tell are not here · new = due, nothing done yet · open = some done, some left ·
  // done = all done · none = nothing due today. due / done = how many of each kind; last = when one was last done (ms).
  function round() {
    var R = { st: 'wait', due: { w: 0, g: 0, q: 0 }, done: { w: 0, g: 0, q: 0 }, n: 0, nd: 0, all: 0, last: 0 };
    var S = state();
    if (!ready(S)) { if (bad.g || bad.q) R.st = 'fail'; return R; }
    var D = due(S), P = ledger(D), on = {}, more = false;
    KINDS.forEach(function (k) { D[k].forEach(function (x) { on[k + (k === 'g' ? x[0] : x)] = 1; }); R.due[k] = D[k].length; });
    if (P) KINDS.forEach(function (k) {
      (k === 'q' ? qs(P.q) : P[k]).forEach(function (x) {
        var t = worked(S, k, x); if (t < P.at) return;
        if (t > R.last) R.last = t;
        if (!on[k + (k === 'g' ? x[0] : x)]) R.done[k]++;
      });
      if (todo(k, P, S, on).length < (((P.run || {})[k] || {}).xs || []).length) more = true;
    });
    R.n = size(D); R.nd = R.done.w + R.done.g + R.done.q; R.all = R.n + R.nd;
    R.st = R.n ? (R.nd || (more && left(P, S, on)) ? 'open' : 'new') : R.nd ? 'done' : 'none';
    return R;
  }

  // ─── A run: what is studied in one go ───
  // What a run still holds of one kind: due, and not worked on since the run began (a question missed again
  // is due, but not asked twice in one run).
  function todo(k, P, S, on) {
    var r = ((P || {}).run || {})[k]; if (!r) return [];
    S = S || state();
    if (!on) { on = {}; due(S)[k].forEach(function (x) { on[k + (k === 'g' ? x[0] : x)] = 1; }); }
    return r.xs.filter(function (x) { return on[k + (k === 'g' ? x[0] : x)] && worked(S, k, x) < r.s; });
  }
  function left(P, S, on) { return todo('w', P, S, on).length + todo('g', P, S, on).length + todo('q', P, S, on).length; }
  // Start or go on. kind = one of w g q, none = everything. A run with something left goes on as it is; else the
  // next part of what is due. Runs of one kind and of everything are the same lists, so nothing is asked twice.
  function begin(kind) {
    var S = state(), D = due(S), P = ledger(D), now = Date.now(); if (!P) return null;
    P.run = P.run || {};
    if (kind || !left(P, S)) (kind ? [kind] : KINDS).forEach(function (k) {
      if (todo(k, P, S).length) return;
      var xs = D[k].slice(0, CAP[k]);   // begun after the last answer on any of them (answers are kept to the second)
      P.run[k] = { s: xs.reduce(function (m, x) { return Math.max(m, worked(S, k, x) + 1); }, now), xs: xs };
    });
    P.k = kind || ''; if (size(D)) delete P.fin;
    savePlan(P); return P;
  }
  // Nothing left for today: counted once (GA today_finish), wherever the last item was done.
  function finish(R) {
    var P = plan(); if (R.st !== 'done' || !P || P.fin) return;
    P.fin = 1; savePlan(P);
    if (window.gaEvent) window.gaEvent('today_finish', { w: R.done.w, g: R.done.g, q: R.done.q, min: Math.round((Date.now() - P.at) / 60000) });
  }
  // { n: items of the run (its kind), left: of those not done yet, w, g: lists, q: { N5: [id] } }
  function run() {
    var P = plan(), S = state(), R = { n: 0, left: 0, w: [], g: [], q: {} }; if (!P || !P.run) return R;
    (P.k ? [P.k] : KINDS).forEach(function (k) {
      var xs = todo(k, P, S); R.n += ((P.run[k] || {}).xs || []).length; R.left += xs.length;
      if (k === 'q') xs.forEach(function (id) { var l = lvOf(id); (R.q[l] = R.q[l] || []).push(id); }); else R[k] = xs;
    });
    return R;
  }
  function firstLv(q) { return LV.filter(function (l) { return q[l] && q[l].length; })[0]; }

  // ─── Words for it, the same everywhere: 18 个单词 · 3 个语法点 · 5 道错题 ───
  var NM = { w: ['单词', '个', 'word'], g: ['语法点', '个', 'grammar point'], q: ['错题', '道', 'missed question'] };
  function say(c, en, b) {
    return KINDS.filter(function (k) { return c[k]; }).map(function (k) {
      var n = b ? '<b>' + c[k] + '</b>' : c[k], x = en ? n + ' ' + NM[k][2] + (c[k] === 1 ? '' : 's') : n + ' ' + NM[k][1] + NM[k][0];
      return b ? '<span class="hd-n">' + x + '</span>' : x;   // on a narrow screen the line breaks between two of them only
    }).join(' · ');
  }
  // The way into the review: /review/#go, one kind #go=words, and the page it leads back to (&b=, none = home).
  var GO = { w: 'words', g: 'grammar', q: 'questions' };
  function href(kind, back) { return 'review/#go' + (kind ? '=' + GO[kind] : '') + (back ? '&b=' + back : ''); }
  // b → that page's address and the words of the link: a page of 我的, a practice page (n2-reading), a study page.
  var BACK = { progress: ['学习进度', 'your progress'], 'wrong-questions': ['错题本', 'missed questions'], words: ['生词本', 'your words'], 'my-grammar': ['语法本', 'your grammar'], 'my-notes': ['学习笔记', 'your notes'],
    '-practice': ['综合练习', 'mixed practice'], '-vocabulary': ['词汇练习', 'vocabulary practice'], '-grammar': ['语法练习', 'grammar practice'], '-reading': ['阅读练习', 'reading practice'], '-listening': ['听力练习', 'listening practice'],
    '-words': ['单词学习', 'learning words'], '-cards': ['背语法', 'the grammar cards'] };
  function back(b, en) {
    var x = BACK[String(b || '').replace(/^n[1-5](?=-)/, '')];
    if (!x || /^-/.test(b)) return { u: '/#today', tx: en ? 'Back to home' : '返回首页' };
    return { u: (en ? '/' : '/zh/') + b + '/', tx: en ? 'Back to ' + x[1] : '返回' + x[0] };
  }

  // ─── Unfinished sets: one for each place a set is begun at ───
  // jp_sets = { key: set }, this browser only. key = level + where from: 'N2:mix' 综合练习, 'N2:grammar' (vocabulary,
  // reading, listening) = that practice page, 'N2:lesson60' / 'N2:lesson60.2' a lesson's questions / one point's,
  // 'N2:today' the review, 'N2:chal' the daily challenge, 'N2:notes' … A set knows its key (src). Until 2026-12-24
  // there was one a level, shared by all of them, and 综合练习 went on with a lesson's set (aileen, Phase 5.2.1).
  // Sets from before get their key from what they know of themselves; one that doesn't tell is 'N2:old', taken over by
  // the first practice page that has all its questions.
  function lsKey(u) { var m = /\/(lesson\d+)\/(?:#ql-(\d+))?/.exec(u || ''); return m ? m[1] + (m[2] ? '.' + m[2] : '') : ''; }
  function oldKey(s) {
    var f = s.from || {}, l = /^(lesson\d+)(?:#(\d+))?$/.exec(s.label || '');
    return s.level + ':' + (s.kind === 'chal' ? 'chal' : f.k === 'lesson' && lsKey(f.u) ? lsKey(f.u) : s.kind === 'today' || f.k === 'today' ? 'today' : (s.kind === 'lesson' || s.kind === 'ref') && l ? l[1] + (l[2] ? '.' + l[2] : '') : f.k && f.k !== 'lesson' ? f.k : 'old');
  }
  var moved = false;
  function sets() {
    var o = lsJ(SK), S = moved ? {} : lsJ(K), ch = false, k, add = function (s) {
      if (!s || !s.ids || !s.ids.length || !/^N[1-5]$/.test(s.level || '')) return;
      s.src = oldKey(s); if (!o[s.src] || (o[s.src].t || 0) < (s.t || 0)) o[s.src] = s;
    };
    for (k in o) if (k.indexOf(':') < 0) { var s = o[k]; delete o[k]; add(s); ch = true; }
    if (S.session) { add(S.session); S.session = null; put(S); ch = true; }
    if (ch) putSets(o);
    moved = true;
    return o;
  }
  function putSets(o) {
    var ks = Object.keys(o).sort(function (a, b) { return (o[b].u || o[b].t || 0) - (o[a].u || o[a].t || 0); });
    ks.slice(30).forEach(function (k) { delete o[k]; });
    try { if (ks.length) localStorage.setItem(SK, JSON.stringify(o)); else localStorage.removeItem(SK); } catch (e) {}
  }
  // u = when it was last worked on (an answer, not just another look).
  function keepSet(s) { var o = sets(), x = o[s.src]; if (!s.u || !x || x.t !== s.t || x.i !== s.i) s.u = Math.floor(Date.now() / 1000); o[s.src] = s; putSets(o); }
  function dropSet(s) { var o = sets(); if (s && o[s.src] && o[s.src].t === s.t) { delete o[s.src]; putSets(o); } }

  // The two files that tell what exists: which questions (ids), which grammar cards (index); null = not wanted.
  // Rejects when one did not come; asking again tries again.
  function load(ids, index) {
    bad = {};
    var get = function (k, u, f) { return !u ? null : fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) { bad[k] = 0; f(d); }).catch(function () { bad[k] = 1; }); };
    return Promise.all([BANK ? null : get('q', ids, function (d) {
      var B = {}; LV.forEach(function (l) { var x = d[l] || {}; B[l] = []; for (var g in x.q || {}) x.q[g].forEach(function (id) { KNOWN[id] = 1; B[l].push(id); }); for (var i in x.rev || {}) REV[i] = x.rev[i]; }); BANK = B; INDEX = d;
    }), CARDS ? null : get('g', index, function (d) { CARDS = d; })]).then(function () { if ((ids && !BANK) || (index && !CARDS)) throw 0; });
  }
  // Calls f when the numbers may have moved: another tab, back to this page or tab, the account's copy, a new day.
  function watch(f) {
    addEventListener('storage', function (e) { if (!e.key || e.key === K || e.key === PK || e.key === CK || e.key === SK) f('storage'); });
    addEventListener('pageshow', function (e) { if (e.persisted) f('back'); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) f('show'); });
    document.addEventListener('jp-checks', function () { f('checks'); });
    (function day() { var n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 1); setTimeout(function () { f('day'); day(); }, m - n); })();
  }
  return { LV: LV, state: state, put: put, day: today, due: due, missed: missed, alive: alive, round: round, begin: begin, run: run, finish: finish, plan: plan, savePlan: savePlan,
    mins: mins, firstLv: firstLv, CAP: CAP, load: load, ready: ready, watch: watch, say: say, href: href, back: back, need: need, sets: sets, keepSet: keepSet, dropSet: dropSet, lsKey: lsKey,
    failed: function () { return !ready() && !!(bad.g || bad.q); },
    wordDue: function (x) { return wordDue(x, Date.now()); }, index: function () { return INDEX; }, cards: function () { return CARDS; }, has: function () { return !!BANK; },
    // [answered at least once, all] of a level's questions, as its practice page counts them; null until the index
    // is here. By the level's own list, not by the id: a bank holds some questions of the level below (N2: 16 with
    // n3- ids), which made this 1,320 where the practice page said 1,336.
    count: function (lv) {
      if (!BANK) return null;
      var A = state().answers, ids = BANK[lv] || [], n = 0;
      ids.forEach(function (id) { if (A[id] && A[id].length) n++; });
      return [n, ids.length];
    } };
})();
