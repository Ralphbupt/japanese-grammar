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
 *           c  fill-in cards of the grammar points, for a reader who has them on (学习设置 of 背语法). Not part of g:
 *              /review/ cannot show them; the cards page does, and 背语法 on the home page counts them.
 *           pw, pg  words and cards met for the first time today and not learned to the end yet: left in the middle,
 *              they belong to the new ones still to finish, not to what is reviewed.
 * missed()  the whole list of misses, due or not (错题本). Same questions as due().q is taken from: alive().
 * round()   today's review as a task: what is due, what of it was done today, and its state; round(['w']) of words only.
 * study()   背单词 / 背语法 as one task of the day (aileen, Phase 5.3.2, 2026-12-24): round() of that kind and the new ones
 *           planned for today, from the settings those pages have (prefs.wn; prefs.newCards, prefs.cardKinds).
 * take()    the run such a task goes through on /nX-words/#today and /nX-cards/#today.
 *
 * Localstorage jp_today, this browser only: { d: day, at: ms, w: [word], g: [[card id, level]], q: { N5: [id] }
 * = everything that was found due today (c: fill-in cards), run: { w|g|q: { s: ms, xs: [...] } } = the run under way, at most CAP of
 * each kind, the longest overdue first }. Nothing in it says "done": an item is done when the record itself shows it
 * was worked on since `at` (or `s`) and the schedule doesn't ask for it any more. So a run can be left and taken up
 * again, work done elsewhere counts, looking at something counts for nothing, and a question missed again stays due.
 * ok: ms = the last moment nothing was due any more: what falls due after it is new, not the rest of the round.
 * The list knows only what was still due when this browser first looked: what was reviewed earlier today, or on another
 * device, shows in the records (elsewhere()), and then a number of things "done" would be too low, so none is shown
 * (round().sure; aileen, Phase 5.3.1, 2026-12-24).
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
  // Met for the first time today and not through its first round: a level's word that was shown and not asked yet
  // (word-list.js seen()), a card still in its first learning steps.
  function newWord(x, t0) { return !!x && x.s === 1 && !x.ok && !x.k && x.t >= t0 && (x.due || 0) <= x.t + 1000; }
  function newCard(x, t0) { return !!x && x.s === 'learn' && !x.lapses && x.t >= t0; }
  function key(k, x) { return k + (k === 'g' || k === 'c' ? x[0] : x); }
  function kinds(S) { var k = (S.prefs || {}).cardKinds || { r: true, c: false }; return k.r || k.c ? k : { r: true, c: false }; }   // quiz.js cardKinds()
  function cardOff(S, C, a, l) {                       // a = [card id, point, lesson, …] (quiz/grammar-index.json)
    var r = a[1], mine = (((S.prefs || {}).mgLv) || []).indexOf(l) >= 0;
    return !mine && ((C['g:' + r] || 0) > 0 || (C['gs:' + r] || 0) < 0);   // 已掌握, or taken off the cards page
  }
  function cardDue(S, C, a, l, now) {
    var x = S.cards[a[0]], r = a[1];
    if (cardOff(S, C, a, l)) return false;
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
    var C = lsJ(CK), now = Date.now(), t0 = midnight(), out = { w: [], g: [], q: [], c: [], pw: [], pg: [] }, cz = kinds(S).c;
    Object.keys(S.words).forEach(function (k) { var x = S.words[k]; if (newWord(x, t0)) out.pw.push([k, x.t]); else if (wordDue(x, now)) out.w.push([k, x.due || 0]); });
    if (CARDS) LV.forEach(function (l) { (CARDS[l] || []).forEach(function (a) {
      var x = S.cards[a[0]], y = cz && a[7] && S.cards[a[0] + '|c'];   // a[7] = the point has a sentence to fill in
      if ((x || y) && cardOff(S, C, a, l)) return;
      if (newCard(x, t0)) out.pg.push([[a[0], l], x.due || 0]);
      else if (cardDue(S, C, a, l, now)) out.g.push([x ? [a[0], l] : [a[0], l, 1], (x || {}).due || 0]);   // 1 = added to 语法本, no card yet
      if (y && newCard(y, t0)) out.pg.push([[a[0] + '|c', l], y.due || 0]);
      else if (y && (y.due || 0) <= now) out.c.push([[a[0] + '|c', l], y.due || 0]);
    }); });
    missed(S).forEach(function (id) { var d = S.review[id].due || 0; if (d * 1000 <= now) out.q.push([id, d]); });
    Object.keys(out).forEach(function (k) { out[k].sort(function (a, b) { return a[1] - b[1]; }); out[k] = out[k].map(function (x) { return x[0]; }); });
    return out;
  }
  function lvOf(id) { return 'N' + id.charAt(1); }
  function size(D, ks) { return (ks || KINDS).reduce(function (n, k) { return n + D[k].length; }, 0); }
  function mins(w, g, q) { return Math.max(1, Math.round((w * 8 + g * 20 + q * 40) / 60)); }

  // ─── Today's round ───
  function plan() { var P = lsJ(PK); return P.d === today() && P.w && P.g && P.q ? (P.c = P.c || [], P) : null; }
  function savePlan(P) { try { localStorage.setItem(PK, JSON.stringify(P)); } catch (e) {} }
  function qs(q) { var out = []; LV.forEach(function (l) { out = out.concat(q[l] || []); }); return out; }
  // The day's list with everything due now on it (kept only once there is something).
  function of(P, k) { return k === 'q' ? qs(P.q) : P[k]; }
  function held(P, ks) { var has = {}; if (P) ks.forEach(function (k) { of(P, k).forEach(function (x) { has[key(k, x)] = 1; }); }); return has; }
  function ledger(D, ks) {
    var P = plan(), ch = false, has; ks = ks || KINDS;
    if (!P) { if (!size(D, ks)) return null; P = { d: today(), at: Date.now(), w: [], g: [], q: {}, c: [] }; ch = true; }
    has = held(P, ks);
    ks.forEach(function (k) { D[k].forEach(function (x) {
      if (has[key(k, x)]) return;
      if (k === 'q') { var l = lvOf(x); (P.q[l] = P.q[l] || []).push(x); } else P[k].push(x);
      ch = true;
    }); });
    if (ch) savePlan(P);
    return P;
  }
  // When an item was last worked on (ms): graded, or answered.
  function worked(S, k, x) {
    if (k === 'w') return (S.words[x] || {}).t || 0;
    if (k === 'g' || k === 'c') return (S.cards[x[0]] || {}).t || 0;
    var a = S.answers[x] || []; return a.length ? a[a.length - 1].t * 1000 + 999 : 0;
  }
  function midnight() { var d = new Date(); d.setHours(0, 0, 0, 0); return +d; }
  // Reviewed today although the day's list doesn't hold it: another device, or before the list was begun → [how many, the
  // last one's ms]. From the records alone, and only where they leave no doubt: a word or card met for the first time today, a
  // word only saved, a question answered before it was due or missed today for the first time are not reviews.
  function elsewhere(S, P, ks) {
    var t0 = midnight(), n = 0, last = 0, has = held(P, ks), k, x, D3 = 3 * 86400, D7 = 7 * 86400, asked = function (k) { return ks.indexOf(k) >= 0; };
    var see = function (key, t) { if (P && has[key] && t >= P.at) return; n++; if (t > last) last = t; };
    if (asked('w')) for (k in S.words) {
      x = S.words[k]; if (!x || !(x.t >= t0)) continue;
      if (x.ok ? x.k >= 1 : x.s ? x.k >= 2 : x.k >= 1 || (x.due || 0) - x.t > 72e6) see('w' + k, x.t);
    }
    for (k in S.cards) { x = S.cards[k]; if (asked(/\|c$/.test(k) ? 'c' : 'g') && x && x.t >= t0 && (x.lapses > 0 || (x.s === 'review' && x.ivl !== 1 && x.ivl !== 4))) see((/\|c$/.test(k) ? 'c' : 'g') + k, x.t); }
    if (asked('q')) for (k in S.answers) {
      var a = S.answers[k], z = a && a[a.length - 1], y = a && a[a.length - 2]; if (!y || z.t * 1000 < t0 || y.t * 1000 >= t0) continue;
      x = (S.review[k] || {}).due - z.t;
      if (!y.ok || (y.g && z.t >= y.t + 86400) || (z.ok && !z.g && (Math.abs(x - D3) < 5 || Math.abs(x - D7) < 5))) see('q' + k, z.t * 1000 + 999);
    }
    return [n, last];
  }
  // Has this reader studied here before (whatever it was)? Answers, words, grammar cards, a mock test, a miss to review,
  // points marked as mastered, or a day that counts as 打卡: a question answered or a minute studied on any device, which is how a
  // lesson read counts. Opening a page, being on the home page or picking a level is none of it; a word only saved
  // is no study either, but it is due at once, and what is due must have its way in.
  function studied(S) {
    S = S || state(); var k, C = lsJ(CK), M = S.mock || {}, tm = lsJ('jp_time'), devs = [tm.d || {}];
    for (k in S.answers) if ((S.answers[k] || []).length) return true;
    for (k in S.words) if (S.words[k] && S.words[k].t > 0) return true;
    for (k in S.review) return true;
    for (k in S.days) if (S.days[k] > 0) return true;
    for (k in M) if (M[k] && ((M[k].attempts || []).length || Object.keys((M[k].current || {}).answers || {}).length)) return true;
    for (k in C) if (/^g:lesson/.test(k) && C[k] > 0) return true;
    for (k in tm.o || {}) devs.push(tm.o[k] || {});
    for (k = 0; k < devs.length; k++) for (var d in devs[k]) { var n = 0; for (var c in devs[k][d]) n += +devs[k][d][c] || 0; if (n >= 60) return true; }
    return need(S).g;
  }
  function need(S) {
    S = S || state(); var C = lsJ(CK), k, g = Object.keys(S.cards).length > 0;
    for (k in C) if (!g && k.indexOf('gs:') === 0 && C[k] > 0) g = true;
    return { g: g, q: Object.keys(S.review).length > 0 };
  }
  function ready(S, ks) { if (BANK && CARDS) return true; var n = need(S), a = function (k) { return !ks || ks.indexOf(k) >= 0; }; return !(a('g') && n.g && !CARDS) && !(a('q') && n.q && !BANK); }
  // st: wait / fail = the files that tell are not here · new = due, nothing done yet · open = some done, some left ·
  // done = all done · none = nothing due today. due / done = how many of each kind; last = when one was last done (ms).
  // sure = done and all are the whole day's (nothing was reviewed that the list doesn't know); add = everything was done
  // once today and all that is due now fell due after that; seen = how many were reviewed (told with add).
  // ks = of these kinds only, each a task of its own: what was all done is kept a kind (oks), so one falling due again
  // is told as new whatever is left of the others.
  function round(ks) {
    var R = { st: 'wait', due: { w: 0, g: 0, q: 0, c: 0 }, done: { w: 0, g: 0, q: 0, c: 0 }, n: 0, nd: 0, all: 0, last: 0, sure: true, add: false, seen: 0 };
    var S = state(), one = ks && ks[0], okAt = function (P) { return one ? (P.oks || {})[one] : P.ok; }, setOk = function (P, t) { if (one) (P.oks = P.oks || {})[one] = t; else P.ok = t; savePlan(P); };
    if (!ready(S, ks)) { if ((bad.g && !CARDS && (!ks || one === 'g')) || (bad.q && !BANK && (!ks || one === 'q'))) R.st = 'fail'; return R; }
    ks = ks || KINDS;
    var D = due(S), P = ledger(D, ks), on = {}, more = false, C = lsJ(CK), old = 0, again = false, since = Infinity;
    ks.forEach(function (k) { D[k].forEach(function (x) { on[key(k, x)] = 1; }); R.due[k] = D[k].length; });
    if (P) ks.forEach(function (k) {
      of(P, k).forEach(function (x) {
        var t = worked(S, k, x); if (t < P.at) return;
        if (t > R.last) R.last = t;
        if (!on[key(k, x)]) { if (k === 'w' ? newWord(S.words[x], midnight()) : k !== 'q' && newCard(S.cards[x[0]], midnight())) return; R.done[k]++; if (t > old) old = t; }
        else if (from(S, C, k, x) <= t) again = true;   // missed again: it never stopped being due
      });
      if (todo(k, P, S, on).length < (((P.run || {})[k] || {}).xs || []).length) more = true;
    });
    R.n = size(D, ks); R.nd = ks.reduce(function (n, k) { return n + R.done[k]; }, 0); R.all = R.n + R.nd;
    var E = elsewhere(S, P, ks); R.sure = !E[0]; R.last = Math.max(R.last, E[1]); old = Math.max(old, E[1]);
    R.st = R.n ? (R.nd || E[0] || (more && left(P, S, on, ks)) ? 'open' : 'new') : R.nd || E[0] ? 'done' : 'none';
    if (R.n) {
      ks.forEach(function (k) { D[k].forEach(function (x) { since = Math.min(since, from(S, C, k, x)); }); });
      if (!okAt(P) && old && !again && since > old) setOk(P, old);   // the last one was done where nobody counted (生词本, a practice set)
      R.add = !!okAt(P) && since > okAt(P);
      // What is due again counts as reviewed if that was before all was done; a question first missed since then doesn't.
      R.seen = R.nd;
      if (R.add) ks.forEach(function (k) {
        of(P, k).forEach(function (x) {
          if (!on[key(k, x)]) return;
          var ts = k === 'q' ? (S.answers[x] || []).map(function (a) { return a.t * 1000; }) : [worked(S, k, x)];
          if (ts.some(function (t) { return t + 999 >= P.at && t <= okAt(P); })) R.seen++;
        });
      });
    } else if (P && R.st === 'done' && !(okAt(P) >= R.last)) setOk(P, Math.max(Date.now(), R.last));
    return R;
  }
  // 背单词 (k = 'w') or 背语法 ('g') as one task of the day (Phase 5.3.2): what is due of it, of every level and wherever it
  // was saved = round(), and the new ones planned for today at the level studied. Nothing is stored for it: a new word a
  // day = prefs.wn, how many were begun today = jp_wl_day (word-list.js, this browser, a level each); cards = prefs.newCards
  // and cardDays (they travel with the account, all levels together). A point added to 语法本 is due and a new card at
  // once: it is counted with the due ones and taken off the new ones the day allows.
  // M (words only) = { n: words of the level, ids: { word: 1 } | null }: ids are asked for (.need) only when so few are
  // left that it matters which of the reader's words are of this level.
  // + { st: new | open | done | none …, fresh: new ones left for today, did: begun today, pend: begun today and not learned to
  //   the end, out: no new ones left at this level, sure: the numbers done are the whole day's, unit: '张' when a point can
  //   be two cards }
  function study(k, lv, M) {
    var S = state(), g = k === 'g', R = round(g ? ['g', 'c'] : ['w']), p = S.prefs || {}, t0 = midnight(), D, q, free, x, o = lsJ('jp_time').o || {};
    R.fresh = R.did = R.pend = 0; R.out = false; R.unit = '';
    if (g && !CARDS) { R.st = bad.g ? 'fail' : 'wait'; return R; }
    if (R.st === 'wait' || R.st === 'fail') return R;
    D = due(S);
    if (g) {
      var K = kinds(S), P = plan(), n = (S.cardDays[today()] || {}).n || 0, a0 = CARDS[lv] || [], dueNew = {}, nn = 0;
      D.g.forEach(function (c) { if (c[2]) { dueNew[c[0]] = 1; nn++; } });
      q = (p.newCards || 10) - n - nn; free = 0;
      a0.forEach(function (a) { if (K.r && !S.cards[a[0]] && !dueNew[a[0]]) free++; if (K.c && a[7] && !S.cards[a[0] + '|c']) free++; });
      R.did = Math.max(0, n - (P ? P.g.filter(function (c) { return c[2] && S.cards[c[0]]; }).length : 0));
      R.pend = D.pg.length; R.unit = K.c || R.due.c ? '张' : '';
      for (x in S.cards) if (S.cards[x].t >= t0 && S.cards[x].t > R.last) R.last = S.cards[x].t;
    } else {
      var W = lsJ('jp_wl_day'), wn = [5, 10, 20, 30, 50, 75, 100].indexOf(+p.wn) >= 0 ? +p.wn : 10, live = 0;   // word-list.js pace()
      R.did = W.d === today() ? W[lv.toLowerCase()] || 0 : 0; q = wn - R.did;
      for (x in S.words) if (S.words[x] && S.words[x].t > 0) { if (!M.ids || M.ids[x]) live++; if (S.words[x].s && S.words[x].t >= t0 && S.words[x].t > R.last) R.last = S.words[x].t; }
      free = M.n - live; if (free < Math.max(1, q) && !M.ids && M.n) R.need = true;
      R.pend = D.pw.length;
    }
    R.fresh = Math.max(0, Math.min(q, free)); R.out = free <= 0;
    for (x in o) if (((o[x] || {})[today()] || {})[g ? 'review' : 'words'] > 0) R.sure = false;   // studied on another device too
    var some = R.st === 'open' || R.st === 'done' || R.did > 0 || R.pend > 0;
    R.st = R.n + R.fresh + R.pend ? (some ? 'open' : 'new') : some ? 'done' : 'none';
    return R;
  }
  // Since when an item is due (ms): its schedule, or the moment it was saved.
  function from(S, C, k, x) {
    if (k === 'w') { var w = S.words[x] || {}; return Math.max(w.due || 0, w.a || 0) || w.t || 0; }
    if (k === 'g' || k === 'c') return S.cards[x[0]] ? S.cards[x[0]].due || 0 : cardSaved(C, x);
    return ((S.review[x] || {}).due || 0) * 1000;
  }
  function cardSaved(C, x) { var a = ((CARDS || {})[x[1]] || []).filter(function (a) { return a[0] === x[0]; })[0]; return a ? Math.abs(C['gs:' + a[1]] || 0) : 0; }

  // ─── A run: what is studied in one go ───
  // What a run still holds of one kind: due, and not worked on since the run began (a question missed again
  // is due, but not asked twice in one run).
  function todo(k, P, S, on) {
    var r = ((P || {}).run || {})[k]; if (!r) return [];
    S = S || state();
    if (!on) { on = {}; due(S)[k].forEach(function (x) { on[key(k, x)] = 1; }); }
    return r.xs.filter(function (x) { return on[key(k, x)] && worked(S, k, x) < r.s; });
  }
  function left(P, S, on, ks) { return (ks || KINDS).reduce(function (n, k) { return n + todo(k, P, S, on).length; }, 0); }
  function cut(P, k, S, D, cap) {   // the next part of what is due, begun after the last answer on any of them (answers are kept to the second)
    var xs = D[k].slice(0, cap);
    P.run[k] = { s: xs.reduce(function (m, x) { return Math.max(m, worked(S, k, x) + 1); }, Date.now()), xs: xs };
    return xs;
  }
  // The run of 背单词 ('w') or 背语法 ('g', its fill-in cards c with it) on that page: goes on with what is left of the one
  // under way, else begins the next (next = false: only says what is left). The same lists as begin(), so a run begun
  // at /review/ is not asked again here. pend = begun today, not learned to the end.
  function take(k, next) {
    var S = state(), D = due(S), g = k === 'g', ks = g ? ['g', 'c'] : ['w'], P = ledger(D, ks), R = { w: [], g: [], c: [], pend: g ? D.pg : D.pw, more: 0 };
    if (!P) return R;
    P.run = P.run || {};
    if (next !== false && !left(P, S, null, ks) && size(D, ks)) { var n = cut(P, ks[0], S, D, CAP[k]).length; if (g) cut(P, 'c', S, D, CAP[k] - n); delete P.fin; savePlan(P); }
    ks.forEach(function (k) { R[k] = todo(k, P, S); });
    R.more = size(D, ks) - left(P, S, null, ks);
    return R;
  }
  // Start or go on. kind = one of w g q, none = everything. A run with something left goes on as it is; else the
  // next part of what is due. Runs of one kind and of everything are the same lists, so nothing is asked twice.
  function begin(kind) {
    var S = state(), D = due(S), P = ledger(D, kind ? [kind] : KINDS); if (!P) return null;
    P.run = P.run || {};
    if (kind || !left(P, S)) (kind ? [kind] : KINDS).forEach(function (k) {
      if (!todo(k, P, S).length) cut(P, k, S, D, CAP[k]);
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
  // What to say when a run is over: { t: title, p: text }. Today's review is done only when nothing at all is due.
  // R = round(). cards = its words and grammar are through, its questions still to come (review.js).
  function over(R, en, cards) {
    var P = plan() || {}, S = state(), k = P.k, did = { w: 0, g: 0, q: 0 }, z = function (a, b) { return en ? b : a; };
    (k ? [k] : KINDS).forEach(function (k) { var r = (P.run || {})[k]; if (r) r.xs.forEach(function (x) { if (worked(S, k, x) >= r.s) did[k]++; }); });
    if (R.st === 'wait' || R.st === 'fail') return { t: z('本轮复习完成', 'This round is done'), p: '' };   // not known
    if (!R.n) return { t: k ? z({ w: '单词', g: '语法', q: '错题' }[k] + '复习已完成', { w: 'Done with the words', g: 'Done with the grammar', q: 'Done with the missed questions' }[k]) : z('今日复习已完成', 'Today’s review is done'), p: R.sure && R.nd ? z('已复习 ', 'Reviewed ') + say(R.done, en) : '' };
    var rest = z('还有 ' + list(R.due, 0, 1) + '待复习。', list(R.due, 1, 1) + ' left to review.'), ks = KINDS.filter(function (k) { return did[k]; });
    if (cards) ks = ks.filter(function (k) { return k !== 'q'; });
    if (k || cards) {
      var all = ks.length && ks.every(function (k) { return !R.due[k]; }), n = ks.map(function (k) { return { w: z('单词', 'words'), g: z('语法', 'grammar'), q: z('错题', 'missed questions') }[k]; }).join(z('和', ' and '));
      if (all) return { t: z(n + '复习完成', 'Done with the ' + n), p: rest };
      if (cards) return { t: z('本轮的' + (n || '卡片') + '复习完成', 'This round’s ' + (n || 'cards') + ' are done'), p: rest };
    }
    // One kind done and the same one left: 已复习 30 个单词，还有 38 个待复习。
    var d1 = KINDS.filter(function (k) { return R.due[k]; }), same = ks.length === 1 && d1.length === 1 && ks[0] === d1[0];
    return { t: z('本轮复习完成', 'This round is done'), p: !ks.length ? rest : same ? z('已复习 ' + list(did, 0) + '，还有 <b>' + R.n + '</b> ' + NM[d1[0]][1] + '待复习。', 'Reviewed ' + list(did, 1) + '; <b>' + R.n + '</b> left to review.')
      : z('已复习 ' + list(did, 0) + '，' + rest, 'Reviewed ' + list(did, 1) + '; ' + rest) };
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
  // In a sentence: 3 个语法点和 5 道错题.
  function list(c, en, b) {
    var xs = KINDS.filter(function (k) { return c[k]; }).map(function (k) { var o = {}; o[k] = c[k]; return say(o, en, b); }), z = xs.pop() || '';
    return xs.length ? xs.join(en ? ', ' : '、') + (en ? ' and ' : '和 ') + z : z;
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
  // Was this page opened straight from the one it leads back to (u)? Then the browser's own Back is the way there, its
  // scroll position and all. Kept in the history entry: a reload doesn't change it.
  function came(u) {
    var st = history.state || {}, o = {}, k; if (st.rv != null) return !!st.rv;
    for (k in st) o[k] = st[k];
    try { var r = document.referrer ? new URL(document.referrer) : null; o.rv = r && r.origin === location.origin && r.pathname === u.split('#')[0] && history.length > 1 ? 1 : 0; } catch (e) { o.rv = 0; }
    history.replaceState(o, ''); return !!o.rv;
  }
  // What another device did since: the account's copy, for a moment at most. Resolves in any case.
  function sync() {
    return new Promise(function (r) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', r); else r(); }).then(function () { return window.jpSync && window.jpSync.fresh ? window.jpSync.fresh(30000, 4000) : null; }).catch(function () {});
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
  // ─── Today's practice: the same answer on the home page, 综合练习 and the pages of one skill (aileen, 2026-12-24) ───
  // A set is begun with its first answer, not when it is opened. One that was only opened stays where it is and is what
  // 开始练习 opens. at = 'mix' or the page's skill, set = its unfinished set, if any. →
  // { st: open (begun: i of all) | done (n answered in the sets finished today; other = another device practised too, so
  // n isn't the whole day) | new, all: how many questions the set to come has }.
  function begun(s) { return !!s && s.i > 0 && s.i < s.ids.length; }
  function ddKey(lv, at) { return at === 'mix' ? lv : lv + ':' + at; }
  function practice(S, lv, at, set) {
    var P = S.prefs || {}, sz = P.size || 5, dd = P.dd || {}, d = dd.d === today() && dd[ddKey(lv, at)], o = lsJ('jp_time').o || {};
    if (begun(set)) return { st: 'open', i: set.i, all: set.ids.length };
    return { st: d && d[0] ? 'done' : 'new', n: d ? d[0] : 0, other: Object.keys(o).some(function (k) { return ((o[k] || {})[today()] || {}).quiz > 0; }),
      all: set && set.kind === 'daily' && (set.n == null || set.n === sz) ? set.ids.length : sz };
  }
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
  return { LV: LV, state: state, put: put, day: today, due: due, missed: missed, alive: alive, round: round, study: study, take: take, came: came, sync: sync, isNewCard: function (x) { return newCard(x, midnight()); }, studied: studied, over: over, begin: begin, run: run, finish: finish, plan: plan, savePlan: savePlan,
    mins: mins, firstLv: firstLv, CAP: CAP, load: load, ready: ready, watch: watch, say: say, href: href, back: back, need: need, sets: sets, keepSet: keepSet, dropSet: dropSet, begun: begun, practice: practice, ddKey: ddKey, lsKey: lsKey,
    failed: function () { return !!((bad.g && !CARDS) || (bad.q && !BANK)); },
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
