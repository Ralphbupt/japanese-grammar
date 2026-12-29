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
 *           c  fill-in cards of the grammar points, for a reader who has them on (学习设置 of 背语法); with recognition
 *              cards switched off g holds only points added to 语法本 and not begun
 *           pw, pg  words and cards met for the first time today and not learned to the end yet: left in the middle,
 *              they belong to the new ones still to finish, not to what is reviewed.
 *           due(S, 'N2') = of that level only, due(S, '-') = of no level that is known; a third thing never happens: every
 *           item belongs to exactly one of them (levelOf(): Phase 5.3.3, aileen, 2026-12-24).
 * others()  what is due outside a level, level by level: 其他级别还有 N 项待复习 on the home page.
 * missed()  the whole list of misses, due or not (错题本). Same questions as due().q is taken from: alive().
 * round()   today's review as a task: what is due, what of it was done today, and its state; round(['w']) of words only,
 *           round(['w'], 'N2') of the words of N2. The day's list itself (below) holds every level.
 * study()   背单词 / 背语法 as one task of the day (aileen, Phase 5.3.2, 2026-12-24): round() of that kind and the new ones
 *           planned for today, from the settings those pages have (prefs.wn; prefs.newCards, prefs.cardKinds): one number a
 *           day for the whole site, what was begun of it counted a level each (newToday()).
 * goal()    the study plan: how many new ones a day, or none; newWords(), newCards(), forecast(), outlook(): how many of a level are left
 *           and when they run out (site/plan.js shows it).
 * take()    the run such a task goes through on /nX-words/#today and /nX-cards/#today.
 *
 * Localstorage jp_today, this browser only: { d: day, at: ms, w: [word], g: [[card id, level]], q: { N5: [id] }
 * = everything that was found due today (c: fill-in cards), run: { w|g|q: { s: ms, xs: [...] } } = the run under way, at most CAP of
 * each kind, the longest overdue first; rl: { N2: { w, g, c, q } } the same, a run of one level each, so that beginning one
 * never touches what is left of another's }. Nothing in it says "done": an item is done when the record itself shows it
 * was worked on since `at` (or `s`) and the schedule doesn't ask for it any more. So a run can be left and taken up
 * again, work done elsewhere counts, looking at something counts for nothing, and a question missed again stays due.
 * ok: ms = the last moment nothing was due any more: what falls due after it is new, not the rest of the round.
 * The list knows only what was still due when this browser first looked: what was reviewed earlier today, or on another
 * device, shows in the records (elsewhere()), and then a number of things "done" would be too low, so none is shown
 * (round().sure; aileen, Phase 5.3.1, 2026-12-24).
 *
 * sets()    the unfinished practice sets, one for each place a set is begun at (see below). */
window.jpToday = (function () {
  var LV = ['N5', 'N4', 'N3', 'N2', 'N1'], NONE = '-', K = jpRecord.KEY, PK = 'jp_today', SK = 'jp_sets', CK = 'jp_grammar_checks', CAP = { w: 30, g: 15, q: 20 }, KINDS = ['w', 'g', 'c', 'q'];
  var BANK = null, INDEX = null, KNOWN = {}, REV = {}, CARDS = null, CLV = {}, bad = {};   // BANK[level] = its question ids, KNOWN[id] = the level; REV[id] = a question's revision when it isn't 1; CARDS = the grammar cards' index
  function lsJ(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function state() {
    return fixReview(tag(jpRecord.read()));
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
  // ─── The study plan: how many new ones a day (aileen, Phase 5.3.3-B1, 2026-12-24) ───
  // prefs.wn words (1–100) and prefs.newCards cards (1–30), one pair for the whole site, in the account's copy; prefs.wp / gp = 1:
  // 仅复习, new ones paused and the amount kept (0, not deleted, when switched back on: a merge keeps the later save's).
  // Not set: 20 words and 3 cards for a reader who begins now, 10 and 10 (the defaults until then) for everyone with a record
  // from before. prefs.pl = 1 marks the first kind: put on a copy without any record as it is read, so it is saved with the
  // first one; sync.js merge() drops it when the other copy has a record without it. Anything dated before PLAN_DAY
  // (study time, days, lesson ticks) = a reader from before, whatever the mark says.
  var DEF = { w: 20, g: 3, wp: false, gp: false, ld: 30 }, PLAN_DAY = '2026-12-25';
  function began(s) { return ['answers', 'review', 'cards', 'words', 'mock'].some(function (k) { for (var x in s[k] || {}) return true; return false; }); }
  function before(s) {
    var k, d, t = lsJ('jp_time'), xs = [s.days || {}, t.d || {}], c = lsJ(CK), t0 = +new Date(PLAN_DAY + 'T00:00:00');
    for (k in t.o || {}) xs.push(t.o[k] || {});
    if (xs.some(function (o) { for (d in o) if (d < PLAN_DAY) return true; return false; })) return true;
    for (k in c) if (!(Math.abs(+c[k]) >= t0)) return true;
    return false;
  }
  function tag(s) { s.prefs = s.prefs || {}; if (!s.prefs.pl && !began(s) && !before(s)) s.prefs.pl = 1; return s; }
  function whole(v, max) { return +v === Math.floor(+v) && +v >= 1 && +v <= max; }
  // → { w, g: new ones a day, wp, gp: paused, ld: how many days before the exam the new ones should be through (prefs.ld) }
  function goal(S) {
    var p = (S || state()).prefs || {}, neu = p.pl && !before(S || {});
    return { w: whole(p.wn, 100) ? +p.wn : neu ? DEF.w : 10, g: whole(p.newCards, 30) ? +p.newCards : neu ? DEF.g : 10, wp: !!p.wp, gp: !!p.gp, ld: LEADS.indexOf(+p.ld) >= 0 ? +p.ld : DEF.ld };
  }
  function setGoal(g) {   // false = the browser didn't take it
    var S = state(), p = S.prefs;
    p.wn = g.w; p.newCards = g.g; p.wp = g.wp ? 1 : 0; p.gp = g.gp ? 1 : 0; if (g.ld) p.ld = g.ld;
    return jpRecord.save(S);
  }
  // The new ones of a level still to be met: exactly those its study page would bring. ids = { word: … } of the level's list
  // (quiz/n2-wl.zh.json). A word saved, begun or marked as known anywhere is not new; a grammar point added to 语法本 and not
  // begun still is. Fill-in cards count when they are on. null = not known.
  function newWords(S, ids) { if (!ids) return null; var n = 0; for (var w in ids) if (!jpWords.begun(S.words[w])) n++; return n; }
  // The words of a level's list, { word: 1 }: what newWords() counts against. null = being fetched (then() when it is here or
  // has failed), 0 = couldn't be. /quiz/n2-wk.json, a list of words (build.js), a tenth of the word page's own file.
  var KEYS = {}, KW = {};
  function keys(lv, then) {
    if (KEYS[lv]) return KEYS[lv];
    if (!then) return KEYS[lv] === 0 ? 0 : null;
    if (KW[lv]) { if (KW[lv].indexOf(then) < 0) KW[lv].push(then); return null; }
    if (KEYS[lv] === 0) return 0;
    KW[lv] = [then];
    var end = function (v) { var f = KW[lv]; KEYS[lv] = v; KW[lv] = null; f.forEach(function (g) { g(); }); };
    fetch('/quiz/' + lv.toLowerCase() + '-wk.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { var o = {}; d.forEach(function (w) { o[w] = 1; }); return o; }).then(end, function () { end(0); });
    return null;
  }
  function newCards(S, lv) {
    if (!CARDS) return null;
    var K = kinds(S), n = 0, has = {}; due(S, lv).g.forEach(function (c) { if (c[2]) { has[c[0]] = 1; n++; } });
    (CARDS[lv] || []).forEach(function (a) { if (K.r && !S.cards[a[0]] && !has[a[0]]) n++; if (K.c && a[7] && !S.cards[a[0] + '|c']) n++; });
    return n;
  }
  function wordsToday(lv) { var W = lsJ('jp_wl_day'); return W.d === today() ? W[lv.toLowerCase()] || 0 : 0; }   // begun today at a level, in this browser (word-list.js)
  function away(kind) { var o = lsJ('jp_time').o || {}; for (var x in o) if (((o[x] || {})[today()] || {})[kind] > 0) return true; return false; }   // studied on another device today
  // When R new ones are through at D a day, C of today's done already: today still holds D − C of them, every day after it D.
  // → { st: done | paused | today | date | about (R and D known, today's part not: days only) | unknown, R, off: days from
  //   today, at: Date (local), days: study days, today among them while it has room }
  function forecast(R, D, C, paused, sure, day) {
    if (R == null) return { st: 'unknown', R: R };
    if (R <= 0) return { st: 'done', R: 0 };
    if (paused) return { st: 'paused', R: R };
    if (sure === false) return { st: 'about', R: R, days: Math.ceil(R / D) };
    var d = day || new Date(), A = Math.max(0, D - C), off = R <= A ? 0 : Math.ceil((R - A) / D);
    return { st: off ? 'date' : 'today', R: R, off: off, at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + off), days: off + (A ? 1 : 0) };
  }
  // A level's words (w), grammar cards (g) and both together for a plan G (goal(), or one being tried out): the two run side
  // by side, so the later day counts. st = empty | done | paused | unknown | today | date; on = what the day is of, paused = what
  // is left out of it. M = { ids } as in newWords(); day = another "today" (tests).
  function outlook(lv, G, M, day) {
    var S = state(), none = function (o) { for (var x in o || {}) return false; return true; }, ids = (M || {}).ids;
    var A = { w: ids && none(ids) ? { st: 'empty', R: 0 } : forecast(newWords(S, ids), G.w, wordsToday(lv), G.wp, !away('words'), day),
      g: CARDS && !(CARDS[lv] || []).length ? { st: 'empty', R: 0 } : forecast(newCards(S, lv), G.g, CARDS ? newToday(S, lv) : 0, G.gp, true, day) };
    var is = function (st) { return ['w', 'g'].filter(function (k) { return st.indexOf(A[k].st) >= 0; }); }, run = is(['today', 'date']);
    A.paused = is(['paused']); A.on = is(['today', 'date', 'done']);
    A.st = is(['unknown', 'about']).length ? 'unknown' : run.length ? 'date' : A.paused.length ? 'paused' : is(['done']).length ? 'done' : 'empty';
    if (A.st === 'date') { var z = run.sort(function (a, b) { return A[b].off - A[a].off; })[0]; A.off = A[z].off; A.at = A[z].at; if (!A.off) A.st = 'today'; }
    return A;
  }
  // ─── The exam aimed at (prefs.goal = { lv, ex: '2027-07' }; set on the home page) and the plan (Phase 5.3.3-B2, 2026-12-25) ───
  // Only the month is kept; the day is the first Sunday of July / December, as every JLPT so far. It counts as expected until
  // the organiser has published it: then put the month into EX_SURE ('2027-07': 1) and the pages stop saying so.
  var EX_SURE = {}, LEADS = [1, 7, 14, 30, 45, 60], MAX = { w: 100, g: 30 };
  function exDate(k) { var d = new Date(+k.slice(0, 4), +k.slice(5) - 1, 1); d.setDate(1 + (7 - d.getDay()) % 7); return d; }
  function dayDiff(a, b) { return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); }   // calendar days, a clock change or not
  function daysTo(k, day) { return dayDiff(day || new Date(), exDate(k)); }
  // The next two exams from today on, this one included on its day.
  function nextEx(day) { var y = (day || new Date()).getFullYear(); return [y + '-07', y + '-12', y + 1 + '-07', y + 1 + '-12'].filter(function (k) { return daysTo(k, day) >= 0; }).slice(0, 2); }
  // → { lv, ex, st: none | bad (no month to count to) | over | today | ahead, at: Date, sure: the day is official, days }
  function exam(S, day) {
    var g = ((S || state()).prefs || {}).goal; if (!g || !/^N[1-5]$/.test(g.lv || '')) return { st: 'none' };
    if (!/^20\d\d-(07|12)$/.test(g.ex || '')) return { st: 'bad', lv: g.lv };
    var n = daysTo(g.ex, day); return { st: n < 0 ? 'over' : n ? 'ahead' : 'today', lv: g.lv, ex: g.ex, at: exDate(g.ex), sure: !!EX_SURE[g.ex], days: n };
  }
  // The leads that leave a day to learn in, and the one used: the reader's own, else the longest one shorter than it.
  function leads(days) { return days === 1 ? [1] : LEADS.filter(function (x) { return x < days; }); }
  // The fewest a day with which R new ones are through within K days from today, C of today's done; null = more than max.
  function least(R, C, K, max) { for (var D = 1; D <= max; D++) if (forecast(R, D, C).off <= K || R <= 0) return D; return null; }
  // A plan G against the exam. lv = the level asked about (left out: the exam's own); M, day as in outlook().
  // → { ...exam(), of: lv, plan: outlook(), and, while the exam is ahead and of this level: lead: wished, eff: used, leads,
  //   by: Date the new ones should be through, left: days from today to it, w / g: { need: fewest a day (null = over the limit),
  //   short: G's amount is too small, most: study days at the limit } — only for what is being learned; rough = need is an estimate
  //   (today's count is not known here) —, end: Date, gap: days from the end to the exam (< 0 after it), meets: by the wished day,
  //   before: before the exam, state: none (no advice) | loading | done | paused | unsure | ok | short (in time, not as early as
  //   wished) | late | limit }
  function aim(lv, G, M, day) {
    var S = state(), A = exam(S, day), k, p; lv = lv || A.lv; A.of = lv; G = G || goal(S); A.state = 'none';
    if (!lv) return A;
    p = A.plan = outlook(lv, G, M, day);
    if (A.st !== 'ahead' || A.lv !== lv) return A;
    A.lead = G.ld || DEF.ld; A.leads = leads(A.days); A.eff = A.leads.filter(function (x) { return x <= A.lead; }).pop() || A.leads[0];
    A.left = A.days - A.eff; A.by = new Date(A.at.getFullYear(), A.at.getMonth(), A.at.getDate() - A.eff);
    var open = ['w', 'g'].filter(function (k) { return ['today', 'date', 'about'].indexOf(p[k].st) >= 0; }), rough = false;
    if (p.w.st === 'unknown' || p.g.st === 'unknown') { A.state = 'loading'; return A; }
    open.forEach(function (k) {
      var R = p[k].R, about = p[k].st === 'about', C = k === 'w' ? wordsToday(lv) : newToday(S, lv), n = about ? (A.left ? Math.ceil(R / A.left) : null) : least(R, C, A.left, MAX[k]);
      if (n > MAX[k]) n = null; if (about) rough = true;
      A[k] = { need: n, short: n == null || (!about && p[k].off > A.left), most: forecast(R, MAX[k], C).days, rough: about };
    });
    A.on = open;
    if (!open.length) { A.state = p.paused.length ? 'paused' : p.st === 'done' ? 'done' : 'none'; return A; }
    if (rough) { A.state = 'unsure'; return A; }
    var off = Math.max.apply(null, open.map(function (k) { return p[k].off; }));
    A.end = open.map(function (k) { return p[k]; }).filter(function (f) { return f.off === off; })[0].at; A.gap = A.days - off; A.meets = off <= A.left; A.before = A.gap > 0;
    A.state = A.meets ? 'ok' : open.some(function (k) { return A[k].need == null; }) ? 'limit' : A.before ? 'short' : 'late';
    return A;
  }
  // The dialog, fetched on the first use; its address carries a hash (build.js fills it in).
  var PLAN_JS = '%%PLAN_JS%%', planJs = null;
  function openPlan(o) {
    planJs = planJs || new Promise(function (r, no) { var s = document.createElement('script'); s.src = PLAN_JS; s.onload = r; s.onerror = no; document.head.appendChild(s); });
    return planJs.then(function () { window.jpPlan.open(o); }, function () { planJs = null; });
  }
  function put(s) { return jpRecord.write(s); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }   // the reader's own day, as in S.days

  // ─── What is due ───
  // A word only saved is not (B12): it is a new one of its level's list, or waits in 生词本.
  function wordDue(x, now) { return jpWords.begun(x) && !x.ok && (x.due || 0) <= now; }
  // Met for the first time today and not through its first round: a level's word that was shown and not asked yet
  // (word-list.js seen()), a card still in its first learning steps.
  function newWord(x, t0) { return !!x && x.s === 1 && x.ok === undefined && !x.k && x.t >= t0 && (x.due || 0) <= x.t + 1000; }
  function newCard(x, t0) { return !!x && x.s === 'learn' && !x.lapses && x.t >= t0; }
  // ─── Which level an item belongs to ───
  // A grammar card: the level of its deck. A question: the level whose bank asks it (as in 错题本: some N4 grammar is asked
  // under an n5- id). A word: the level kept with it when it was begun or saved, else that of the question it was saved
  // from; none of the two = no level (NONE) — never guessed from the word being on some level's list as well.
  function wordLv(x) { var v = String((x || {}).lv || '').toUpperCase(), m = /^n([1-5])-/.exec((x || {}).q || ''); return /^N[1-5]$/.test(v) ? v : m ? 'N' + m[1] : NONE; }
  function qLv(id) { return KNOWN[id] || 'N' + id.charAt(1); }
  function levelOf(S, k, x) { return k === 'w' ? wordLv(S.words[x]) : k === 'q' ? qLv(x) : x[1]; }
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
  function pick(S, D, lv) {
    if (!lv) return D;
    var out = {}; for (var k in D) out[k] = D[k].filter(function (x) { return levelOf(S, k === 'pw' ? 'w' : k, x) === lv; });
    return out;
  }
  function missed(S) { return alive(S || state(), BANK ? function (id) { return KNOWN[id] ? REV[id] || 1 : 0; } : null); }
  // every = recognition cards too although they are switched off (语法本 studies those and nothing else).
  function due(S, lv, every) {
    S = S || state();
    var C = lsJ(CK), now = Date.now(), t0 = midnight(), out = { w: [], g: [], q: [], c: [], pw: [], pg: [] }, K = kinds(S), cz = K.c, cr = K.r || every;
    Object.keys(S.words).forEach(function (k) { var x = S.words[k]; if (newWord(x, t0)) out.pw.push([k, x.t]); else if (wordDue(x, now)) out.w.push([k, x.due || 0]); });
    if (CARDS) LV.forEach(function (l) { (CARDS[l] || []).forEach(function (a) {
      var x = S.cards[a[0]], y = cz && a[7] && S.cards[a[0] + '|c'];   // a[7] = the point has a sentence to fill in
      if ((x || y) && cardOff(S, C, a, l)) return;
      if (x && !cr) ;                                 // recognition cards are off: they wait as they are
      else if (newCard(x, t0)) out.pg.push([[a[0], l], x.due || 0]);
      else if (cardDue(S, C, a, l, now)) out.g.push([x ? [a[0], l] : [a[0], l, 1], (x || {}).due || 0]);   // 1 = added to 语法本, no card yet
      if (y && newCard(y, t0)) out.pg.push([[a[0] + '|c', l], y.due || 0]);
      else if (y && (y.due || 0) <= now) out.c.push([[a[0] + '|c', l], y.due || 0]);
    }); });
    missed(S).forEach(function (id) { var d = S.review[id].due || 0; if (d * 1000 <= now) out.q.push([id, d]); });
    Object.keys(out).forEach(function (k) { out[k].sort(function (a, b) { return a[1] - b[1]; }); out[k] = out[k].map(function (x) { return x[0]; }); });
    return pick(S, out, lv);
  }
  function size(D, ks) { return (ks || KINDS).reduce(function (n, k) { return n + D[k].length; }, 0); }
  // What is due outside level lv, level by level, N1 first, then what belongs to none → [{ lv, w, g (cards of both kinds), q, n }].
  function others(lv) {
    var S = state(), D = due(S); if (!ready(S)) return [];
    return LV.slice().reverse().concat(NONE).filter(function (l) { return l !== lv; }).map(function (l) {
      var X = pick(S, D, l); return { lv: l, w: X.w.length, g: X.g.length + X.c.length, q: X.q.length, n: size(X) };
    }).filter(function (o) { return o.n; });
  }
  function mins(w, g, q) { return Math.max(1, Math.round((w * 8 + g * 20 + q * 40) / 60)); }

  // ─── Today's round ───
  function plan() { var P = lsJ(PK); return P.d === today() && P.w && P.g && P.q ? (P.c = P.c || [], P) : null; }
  function savePlan(P) { try { localStorage.setItem(PK, JSON.stringify(P)); } catch (e) {} }
  function qs(q) { var out = []; LV.forEach(function (l) { out = out.concat(q[l] || []); }); return out; }
  // The day's list with everything due now on it (kept only once there is something).
  function of(P, k, S, lv) { var xs = k === 'q' ? qs(P.q) : P[k]; return lv ? xs.filter(function (x) { return levelOf(S, k, x) === lv; }) : xs; }
  function runs(P, lv, make) { if (!lv) return P.run || (make ? P.run = {} : null); var o = P.rl || (make ? P.rl = {} : {}); return o[lv] || (make ? o[lv] = {} : null); }
  function held(P, ks) { var has = {}; if (P) ks.forEach(function (k) { of(P, k).forEach(function (x) { has[key(k, x)] = 1; }); }); return has; }
  function ledger(D, ks) {
    var P = plan(), ch = false, has; ks = ks || KINDS;
    if (!P) { if (!size(D, ks)) return null; P = { d: today(), at: Date.now(), w: [], g: [], q: {}, c: [] }; ch = true; }
    has = held(P, ks);
    ks.forEach(function (k) { D[k].forEach(function (x) {
      if (has[key(k, x)]) return;
      if (k === 'q') { var l = qLv(x); (P.q[l] = P.q[l] || []).push(x); } else P[k].push(x);
      ch = true;
    }); });
    if (ch) savePlan(P);
    return P;
  }
  // When an item was last worked on (ms): graded, or answered.
  function worked(S, k, x) {
    if (k === 'w') return jpWords.fresh(S.words[x]) ? 0 : (S.words[x] || {}).t || 0;
    if (k === 'g' || k === 'c') return (S.cards[x[0]] || {}).t || 0;
    var a = S.answers[x] || []; return a.length ? a[a.length - 1].t * 1000 + 999 : 0;
  }
  function midnight() { var d = new Date(); d.setHours(0, 0, 0, 0); return +d; }
  // Reviewed today although the day's list doesn't hold it: another device, or before the list was begun → [how many, the
  // last one's ms]. From the records alone, and only where they leave no doubt: a word or card met for the first time today, a
  // word only saved, a question answered before it was due or missed today for the first time are not reviews.
  function elsewhere(S, P, ks, lv) {
    var t0 = midnight(), n = 0, last = 0, has = held(P, ks), k, x, D3 = 3 * 86400, D7 = 7 * 86400, asked = function (k) { return ks.indexOf(k) >= 0; };
    var see = function (key, t) { if (P && has[key] && t >= P.at) return; n++; if (t > last) last = t; };
    if (asked('w')) for (k in S.words) {
      x = S.words[k]; if (!x || !(x.t >= t0) || (lv && wordLv(x) !== lv)) continue;
      if (x.ok ? x.k >= 1 : x.s ? x.k >= 2 : x.k >= 1 || (x.due || 0) - x.t > 72e6) see('w' + k, x.t);
    }
    for (k in S.cards) { x = S.cards[k]; if (lv && CLV[k.replace(/\|c$/, '')] !== lv) continue; if (asked(/\|c$/.test(k) ? 'c' : 'g') && x && x.t >= t0 && (x.lapses > 0 || (x.s === 'review' && x.ivl !== 1 && x.ivl !== 4))) see((/\|c$/.test(k) ? 'c' : 'g') + k, x.t); }
    if (asked('q')) for (k in S.answers) {
      var a = S.answers[k], z = a && a[a.length - 1], y = a && a[a.length - 2]; if (!y || z.t * 1000 < t0 || y.t * 1000 >= t0 || (lv && qLv(k) !== lv)) continue;
      x = (S.review[k] || {}).due - z.t;
      if (!y.ok || (y.g && z.t >= y.t + 86400) || (z.ok && !z.g && (Math.abs(x - D3) < 5 || Math.abs(x - D7) < 5))) see('q' + k, z.t * 1000 + 999);
    }
    return [n, last];
  }
  // Has this reader studied here before (whatever it was)? Answers, words, grammar cards, a mock test, a miss to review,
  // points marked as mastered, or a day that counts as 打卡: a question answered or a minute studied on any device, which is how a
  // lesson read counts. Opening a page, being on the home page or picking a level is none of it; a word only
  // saved is no study either (B12).
  function studied(S) {
    S = S || state(); var k, C = lsJ(CK), M = S.mock || {}, tm = lsJ('jp_time'), devs = [tm.d || {}];
    for (k in S.answers) if ((S.answers[k] || []).length) return true;
    for (k in S.words) if (jpWords.begun(S.words[k])) return true;
    for (k in S.review) return true;
    for (k in S.days) if (S.days[k] > 0) return true;
    for (k in M) if (M[k] && ((M[k].attempts || []).length || Object.keys((M[k].current || {}).answers || {}).length)) return true;
    for (k in C) if (/^g:lesson/.test(k) && C[k] > 0) return true;
    for (k in tm.o || {}) devs.push(tm.o[k] || {});
    for (k = 0; k < devs.length; k++) for (var d in devs[k]) { var n = 0; for (var c in devs[k][d]) n += +devs[k][d][c] || 0; if (n >= 60) return true; }
    return need(S).g;
  }
  // 打卡, 补签 and 印章 (2026-12-27, the owner). A day can be stamped, on that day only, once a question was answered or a
  // minute studied (did()). The days in a row go by what was studied, so a stamp forgotten costs nothing; a day without study
  // breaks them, unless it is made good (补签): MAKEUPS a calendar month, one of the last six days, once today was studied, and
  // only offered where it joins today's run to an earlier one. Kept in the account's copy, days only ever added (sync.js
  // stampState()): S.ck = { day: ms } checked in, S.mk = { day: ms } made good, S.sl = { seal: ms } seals got.
  // stamp(S) → { st: 'none' nothing studied yet | 'can' | 'on', n: stamps so far, run: days in a row, left: makeups left this
  // month, fix: null | { ds: the days to make good, run: what the run would be }, week: the last seven days
  // [{ d, wd, did, on, mk }], today last }. press() / makeup(): true when it was taken.
  var MAKEUPS = 2;
  function dayAgo(i) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return d; }
  function dkey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ago(i) { return dkey(dayAgo(i)); }
  function timeDays() { var tm = lsJ('jp_time'), devs = [tm.d || {}], k; for (k in tm.o || {}) devs.push(tm.o[k] || {}); return devs; }
  function did(S) {
    var devs = timeDays();
    return function (d) { var n = 0, j, c, x; if (S.days[d] > 0) return true; for (j = 0; j < devs.length; j++) { x = devs[j][d] || {}; for (c in x) n += +x[c] || 0; } return n >= 60; };
  }
  function stamp(S) {
    S = S || state(); var f = did(S), ck = S.ck || {}, mk = S.mk || {}, w = [], i, j, d, run = 0, left = MAKEUPS, mo = ago(0).slice(0, 7), fix = null, ds = [];
    var ok = function (d) { return !!mk[d] || f(d); }, len = function (i) { var n = 0; while (ok(ago(i + n))) n++; return n; };
    for (i = 6; i >= 0; i--) { d = dayAgo(i); w.push({ d: dkey(d), wd: d.getDay(), did: f(dkey(d)), on: !!ck[dkey(d)], mk: !!mk[dkey(d)] }); }
    for (d in mk) if (dkey(new Date(mk[d])).slice(0, 7) === mo) left--;
    left = Math.max(0, left);
    i = f(ago(0)) ? 0 : 1; run = len(i);
    for (j = i + run; ds.length < left && j <= 6 && !ok(ago(j)); j++) ds.push(ago(j));
    if (ds.length && j <= 7 && len(j)) fix = { ds: ds, run: run + ds.length + len(j) };
    return { st: w[6].on ? 'on' : w[6].did ? 'can' : 'none', n: Object.keys(ck).length, run: run, left: left, fix: fix, week: w };
  }
  function press(from) {
    var S = state(), x = stamp(S); if (x.st !== 'can') return false;
    S.ck = S.ck || {}; S.ck[ago(0)] = Date.now();
    if (!jpRecord.save(S)) return false;
    if (window.gaEvent) window.gaEvent('checkin_stamp', { from: from, n: x.n + 1, run: x.run });
    return true;
  }
  function makeup(from) {
    var S = state(), x = stamp(S); if (!x.fix || x.st === 'none') return false;
    S.mk = S.mk || {}; x.fix.ds.forEach(function (d) { S.mk[d] = Date.now(); });
    if (!jpRecord.save(S)) return false;
    if (window.gaEvent) window.gaEvent('checkin_makeup', { from: from, n: x.fix.ds.length, run: x.fix.run });
    return true;
  }
  // The seven days as a row of places: stamped, made good, studied, empty.
  function stampRow(x, now) {
    return '<ol class="ck-row">' + x.week.map(function (d, i) {
      var k = d.on ? 'on' : d.mk ? 'mk' : d.did ? 'did' : '', zh = { on: '已打卡', mk: '已补签', did: '学过' }[k] || '没学', en = { on: 'checked in', mk: 'made good', did: 'studied' }[k] || 'nothing';
      return '<li class="' + k + (i === 6 ? ' now' : '') + (i === 6 && now ? ' new' : '') + '" title="' + d.d.slice(5) + '"><i aria-hidden="true">' + (d.on ? '済' : d.mk ? '補' : '') + '</i><em><span class="lang-zh">' + '日一二三四五六'.charAt(d.wd) + '<span class="sr">' + zh + '</span></span><span class="lang-en">' + 'SMTWTFS'.charAt(d.wd) + '<span class="sr">' + en + '</span></span></em></li>';
    }).join('') + '</ol>';
  }
  // The seals to collect: by time studied (h, square) and by days in a row (d, round; days made good count). ids are kept in
  // readers' copies: never reuse one. Time is recorded since December 2026.
  var SEALS = [['h1', 1, '一時間'], ['h10', 10, '十時間'], ['h30', 30, '三十時間'], ['h50', 50, '五十時間'], ['h100', 100, '百時間'], ['h300', 300, '三百時間'], ['d7', 7, '七日'], ['d30', 30, '三十日'], ['d100', 100, '百日']];
  // seals(S) → [{ id, k: 'h' | 'd', need, ja, have, got: ms | 0 }]; have = hours in all / the longest run so far; now = the same, but the run
  // going on: what is left is counted from it.
  // Off (build without SEALS=1) = no list: nothing shown, nothing to press; the ones pressed before stay in the record.
  var SEALS_ON = '%%SEALS_ON%%' !== '0';
  function seals(S) {
    if (!SEALS_ON) return [];
    S = S || state(); var f = did(S), mk = S.mk || {}, sl = S.sl || {}, run = stamp(S).run, devs = timeDays(), all = {}, sec = 0, best = 0, n = 0, was = '', d;
    devs.forEach(function (x) { for (var d in x) { all[d] = 1; for (var c in x[d]) sec += +x[d][c] || 0; } });
    for (d in S.days) all[d] = 1; for (d in mk) all[d] = 1;
    Object.keys(all).sort().forEach(function (d) {
      if (!mk[d] && !f(d)) return;
      var y = new Date(d + 'T12:00:00'); y.setDate(y.getDate() - 1); n = was && was === dkey(y) ? n + 1 : 1; was = d; best = Math.max(best, n);
    });
    return SEALS.map(function (x) { var k = x[0].charAt(0); return { id: x[0], k: k, need: x[1], ja: x[2], have: k === 'h' ? sec / 3600 : best, now: k === 'h' ? sec / 3600 : run, got: sl[x[0]] || 0 }; });
  }
  // Reached and not pressed yet: the reader presses the seal, like the check-in; once pressed it stays (time is held for 400 days only).
  function sealsReady(xs) { return (xs || seals()).filter(function (x) { return !x.got && x.have >= x.need; }); }
  // Press one: id, or the first that is ready → its id, '' when there is none.
  function award(id, from) {
    var S = state(), x = sealsReady(seals(S)).filter(function (y) { return !id || y.id === id; })[0];
    if (!x) return '';
    S.sl = S.sl || {}; S.sl[x.id] = Date.now();
    if (!jpRecord.save(S)) return '';
    if (window.gaEvent) window.gaEvent('seal_get', { id: x.id, from: from || '' });
    return x.id;
  }
  function sealName(x, en) { return x.k === 'h' ? (en ? x.need + (x.need > 1 ? ' hours' : ' hour') + ' studied' : '学满 ' + x.need + ' 小时') : en ? x.need + ' days in a row' : '连续 ' + x.need + ' 天'; }
  function sealLeft(x, en) { var m; if (x.k === 'd') { m = x.need - x.now; return en ? m + (m > 1 ? ' days' : ' day') + ' to go' : '还差 ' + m + ' 天'; } m = Math.max(1, Math.ceil((x.need - x.now) * 60)); return m < 60 ? (en ? m + ' min to go' : '还差 ' + m + ' 分钟') : (en ? Math.ceil(m / 60) + ' h to go' : '还差 ' + Math.ceil(m / 60) + ' 小时'); }
  function sealSrc(id) { return '%%SEALS%%' + id + '.svg?v=%%SEALS_V%%'; }
  // The drawing (lib/seal-art.js) in the page's own ink; fresh = pressed this moment.
  function sealMark(x, fresh) { return '<span class="sl' + (x.got ? ' on' : x.have >= x.need ? ' rd' : '') + (fresh ? ' new' : '') + '" aria-hidden="true" style="--sl:url(' + sealSrc(x.id) + ')"></span>'; }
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
  // is told as new whatever is left of the others. lv = of one level only, likewise.
  function round(ks, lv) {
    var R = { st: 'wait', due: { w: 0, g: 0, q: 0, c: 0 }, done: { w: 0, g: 0, q: 0, c: 0 }, n: 0, nd: 0, all: 0, last: 0, sure: true, add: false, seen: 0 };
    var S = state(), one = (ks && ks[0] || '') + (lv ? ':' + lv : ''), is = function (k) { return !ks || ks[0] === k; }, okAt = function (P) { return one ? (P.oks || {})[one] : P.ok; }, setOk = function (P, t) { if (one) (P.oks = P.oks || {})[one] = t; else P.ok = t; savePlan(P); };
    if (!ready(S, ks)) { if ((bad.g && !CARDS && is('g')) || (bad.q && !BANK && is('q'))) R.st = 'fail'; return R; }
    ks = ks || KINDS;
    var D = due(S), P = ledger(D, ks), on = {}, more = false, U = P && runs(P, lv) || {}, C = lsJ(CK), old = 0, again = false, since = Infinity;
    D = pick(S, D, lv);
    ks.forEach(function (k) { D[k].forEach(function (x) { on[key(k, x)] = 1; }); R.due[k] = D[k].length; });
    if (P) ks.forEach(function (k) {
      of(P, k, S, lv).forEach(function (x) {
        var t = worked(S, k, x); if (t < P.at) return;
        if (t > R.last) R.last = t;
        if (!on[key(k, x)]) { if (k === 'w' ? newWord(S.words[x], midnight()) : k !== 'q' && newCard(S.cards[x[0]], midnight())) return; R.done[k]++; if (t > old) old = t; }
        else if (from(S, C, k, x) <= t) again = true;   // missed again: it never stopped being due
      });
      if (todo(k, P, S, on, lv).length < ((U[k] || {}).xs || []).length) more = true;
    });
    R.n = size(D, ks); R.nd = ks.reduce(function (n, k) { return n + R.done[k]; }, 0); R.all = R.n + R.nd;
    var E = elsewhere(S, P, ks, lv); R.sure = !E[0]; R.last = Math.max(R.last, E[1]); old = Math.max(old, E[1]);
    R.st = R.n ? (R.nd || E[0] || (more && left(P, S, on, ks, lv)) ? 'open' : 'new') : R.nd || E[0] ? 'done' : 'none';
    if (R.n) {
      ks.forEach(function (k) { D[k].forEach(function (x) { since = Math.min(since, from(S, C, k, x)); }); });
      if (!okAt(P) && old && !again && since > old) setOk(P, old);   // the last one was done where nobody counted (生词本, a practice set)
      R.add = !!okAt(P) && since > okAt(P);
      // What is due again counts as reviewed if that was before all was done; a question first missed since then doesn't.
      R.seen = R.nd;
      if (R.add) ks.forEach(function (k) {
        of(P, k, S, lv).forEach(function (x) {
          if (!on[key(k, x)]) return;
          var ts = k === 'q' ? (S.answers[x] || []).map(function (a) { return a.t * 1000; }) : [worked(S, k, x)];
          if (ts.some(function (t) { return t + 999 >= P.at && t <= okAt(P); })) R.seen++;
        });
      });
    } else if (P && R.st === 'done' && !(okAt(P) >= R.last)) setOk(P, Math.max(Date.now(), R.last));
    return R;
  }
  // New grammar cards begun today at a level. A card keeps when it was first graded (a, ms: since 2026-12-24, Phase 5.3.3), so
  // this needs no counter of its own and is right on every device the cards reach. Cards begun earlier that day by a page from
  // before have no a; the day's counter (cardDays, all levels together) says how many: they are told apart by the cards that can
  // be them — first steps, or just out of them, never lapsed, graded today — and only where that leaves no doubt.
  function newToday(S, lv) {
    var t0 = midnight(), n = 0, all = 0, may = {}, ls = [], sum = 0, k, x, l;
    for (k in S.cards) {
      x = S.cards[k]; l = CLV[k.replace(/\|c$/, '')]; if (!x || !l) continue;
      if (x.a) { if (x.a >= t0) { all++; if (l === lv) n++; } }
      else if (x.t >= t0 && !x.lapses && (x.s === 'learn' || x.ivl === 1 || x.ivl === 4)) { may[l] = (may[l] || 0) + 1; sum++; }
    }
    var rest = Math.max(0, ((S.cardDays[today()] || {}).n || 0) - all);
    for (l in may) ls.push(l);
    return n + (rest && may[lv] && (sum <= rest || ls.length === 1) ? Math.min(may[lv], rest) : 0);
  }
  // 背单词 (k = 'w') or 背语法 ('g') of level lv as one task of the day (Phase 5.3.2; of one level since 5.3.3): what is due of
  // it, wherever it was saved = round(), and the new ones planned for today. Nothing is stored for it: how many a day =
  // goal(), one number for the whole site; how many were begun today is counted a level each = jp_wl_day
  // (word-list.js, this browser) / newToday(). A point added to 语法本 is due and a new card at once: it is counted with the
  // due ones and taken off the new ones the day allows.
  // M (words only) = { n: words of the level, ids: { word: 1 } | null }: ids are asked for (.need) only when so few are
  // left that it matters which of the reader's words are of this level.
  // paused = 仅复习: no new ones are planned, the rest stays as it is.
  // + { st: new | open | done | none …, fresh: new ones left for today, did: begun today, pend: begun today and not learned to
  //   the end, out: no new ones left at this level, sure: the numbers done are the whole day's, unit: '张' when a point can
  //   be two cards }
  function study(k, lv, M) {
    var S = state(), g = k === 'g', R = round(g ? ['g', 'c'] : ['w'], lv), G = goal(S), t0 = midnight(), D, q, free, x;
    R.paused = g ? G.gp : G.wp;
    R.fresh = R.did = R.pend = 0; R.out = false; R.unit = '';
    if (g && !CARDS) { R.st = bad.g ? 'fail' : 'wait'; return R; }
    if (R.st === 'wait' || R.st === 'fail') return R;
    D = due(S, lv);
    if (g) {
      var K = kinds(S), P = plan(), n = newToday(S, lv), nn = D.g.filter(function (c) { return c[2]; }).length;
      q = G.g - n - nn; free = newCards(S, lv) - nn;
      R.did = Math.max(0, n - (P ? P.g.filter(function (c) { return c[2] && c[1] === lv && S.cards[c[0]]; }).length : 0));
      R.pend = D.pg.length; R.unit = K.c || R.due.c ? '张' : '';
      for (x in S.cards) if (CLV[x.replace(/\|c$/, '')] === lv && S.cards[x].t >= t0 && S.cards[x].t > R.last) R.last = S.cards[x].t;
    } else {
      var live = 0;
      M = M || { n: 0 };
      R.did = wordsToday(lv); q = G.w - R.did;
      for (x in S.words) if (jpWords.begun(S.words[x])) { if (!M.ids || M.ids[x]) live++; if (S.words[x].s && wordLv(S.words[x]) === lv && S.words[x].t >= t0 && S.words[x].t > R.last) R.last = S.words[x].t; }
      free = M.ids ? newWords(S, M.ids) : M.n - live; if (free < Math.max(1, q) && !M.ids && M.n) R.need = true;
      R.pend = D.pw.length;
    }
    R.fresh = R.paused ? 0 : Math.max(0, Math.min(q, free)); R.out = free <= 0;
    if (away(g ? 'review' : 'words')) R.sure = false;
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
  // is due, but not asked twice in one run). lv = the run of that level (rl), none = the one of everything (run).
  function todo(k, P, S, on, lv) {
    var r = P && (runs(P, lv) || {})[k]; if (!r) return [];
    S = S || state();
    if (!on) { on = {}; due(S)[k].forEach(function (x) { on[key(k, x)] = 1; }); }
    return r.xs.filter(function (x) { return on[key(k, x)] && worked(S, k, x) < r.s; });
  }
  function left(P, S, on, ks, lv) { return (ks || KINDS).reduce(function (n, k) { return n + todo(k, P, S, on, lv).length; }, 0); }
  function cut(P, k, S, D, cap, lv) {   // the next part of what is due, begun after the last answer on any of them (answers are kept to the second)
    var xs = D[k].slice(0, cap);
    runs(P, lv, 1)[k] = { s: xs.reduce(function (m, x) { return Math.max(m, worked(S, k, x) + 1); }, Date.now()), xs: xs };
    return xs;
  }
  // The run of 背单词 ('w') or 背语法 ('g', its fill-in cards c with it) of level lv on that page: goes on with what is left of
  // the one under way, else begins the next (next = false: only says what is left). The same lists as begin(), so a run
  // begun at /review/ is not asked again here. pend = begun today at this level, not learned to the end.
  function take(k, next, lv) {
    var S = state(), A = due(S), g = k === 'g', ks = g ? ['g', 'c'] : ['w'], P = ledger(A, ks), D = pick(S, A, lv), R = { w: [], g: [], c: [], pend: g ? D.pg : D.pw, more: 0 };
    if (!P) return R;
    if (next !== false && !left(P, S, null, ks, lv) && size(D, ks)) { var n = cut(P, ks[0], S, D, CAP[k], lv).length; if (g) cut(P, 'c', S, D, CAP[k] - n, lv); delete P.fin; savePlan(P); }
    ks.forEach(function (k) { R[k] = todo(k, P, S, null, lv); });
    R.more = size(D, ks) - left(P, S, null, ks, lv);
    return R;
  }
  function some(kind) { return !kind ? KINDS : kind === 'g' ? ['g', 'c'] : [kind]; }
  // Start or go on. kind = one of w g q (g: its fill-in cards too), none = everything; lv = of one level, none = of all. A run
  // with something left goes on as it is; else the next part of what is due.
  function begin(kind, lv) {
    var S = state(), A = due(S), ks = some(kind), P = ledger(A, ks), D = pick(S, A, lv), n = 0; if (!P) return null;
    runs(P, lv, 1);
    if (!left(P, S, null, ks, lv)) ks.forEach(function (k) { var xs = cut(P, k, S, D, k === 'c' ? CAP.g - n : CAP[k], lv); if (k === 'g') n = xs.length; });   // both kinds of grammar cards share one run's room
    if (size(D)) delete P.fin;
    savePlan(P); return P;
  }
  // Nothing left for today, of any level: counted once (GA today_finish), wherever the last item was done.
  function finish() {
    var P = plan(), R; if (!P || P.fin || (R = round()).st !== 'done') return;
    P = plan(); P.fin = 1; savePlan(P);
    if (window.gaEvent) window.gaEvent('today_finish', { w: R.done.w, g: R.done.g + R.done.c, q: R.done.q, min: Math.round((Date.now() - P.at) / 60000) });
  }
  // The run of that kind and level: { n: its items, left: of those not done yet, w, g, c: lists, q: { N5: [id] }, s: when its
  // questions were taken }
  function run(kind, lv) {
    var P = plan(), S = state(), R = { n: 0, left: 0, w: [], g: [], c: [], q: {}, s: 0 }, U = P && runs(P, lv); if (!U) return R;
    some(kind).forEach(function (k) {
      var xs = todo(k, P, S, null, lv); R.n += ((U[k] || {}).xs || []).length; R.left += xs.length;
      if (k === 'q') { R.s = (U.q || {}).s || 0; xs.forEach(function (id) { var l = qLv(id); (R.q[l] = R.q[l] || []).push(id); }); } else R[k] = xs;
    });
    return R;
  }
  // What to say when a run is over: { t: title, p: text }. Today's review is done only when nothing at all is due (of the
  // level it is of). R = round(null, lv). cards = its words and grammar are through, its questions still to come (review.js).
  function over(R, en, cards, k, lv) {
    var P = plan() || {}, S = state(), U = runs(P, lv) || {}, did = { w: 0, g: 0, c: 0, q: 0 }, z = function (a, b) { return en ? b : a; };
    some(k).forEach(function (k) { var r = U[k]; if (r) r.xs.forEach(function (x) { if (worked(S, k, x) >= r.s) did[k]++; }); });
    var D = two(R.due); did = two(did); R = { st: R.st, n: R.n, nd: R.nd, sure: R.sure, due: D, done: two(R.done) };
    if (R.st === 'wait' || R.st === 'fail') return { t: z('本轮复习完成', 'This round is done'), p: '' };   // not known
    if (!R.n) return { t: k ? z({ w: '单词', g: '语法', q: '错题' }[k] + '复习已完成', { w: 'Done with the words', g: 'Done with the grammar', q: 'Done with the missed questions' }[k]) : !lv ? z('今日复习已完成', 'Today’s review is done') : lv === NONE ? z('复习已完成', 'Review done') : z(lv + ' 复习已完成', lv + ' review done'), p: R.sure && R.nd ? z('已复习 ', 'Reviewed ') + say(R.done, en) : '' };
    var rest = z('还有 ' + list(R.due, 0, 1) + '待复习。', list(R.due, 1, 1) + ' left to review.'), ks = SAY.filter(function (k) { return did[k]; });
    if (cards) ks = ks.filter(function (k) { return k !== 'q'; });
    if (k || cards) {
      var all = ks.length && ks.every(function (k) { return !R.due[k]; }), n = ks.map(function (k) { return { w: z('单词', 'words'), g: z('语法', 'grammar'), q: z('错题', 'missed questions') }[k]; }).join(z('和', ' and '));
      if (all) return { t: z(n + '复习完成', 'Done with the ' + n), p: rest };
      if (cards) return { t: z('本轮的' + (n || '卡片') + '复习完成', 'This round’s ' + (n || 'cards') + ' are done'), p: rest };
    }
    // One kind done and the same one left: 已复习 30 个单词，还有 38 个待复习。
    var d1 = SAY.filter(function (k) { return R.due[k]; }), same = ks.length === 1 && d1.length === 1 && ks[0] === d1[0];
    return { t: z('本轮复习完成', 'This round is done'), p: !ks.length ? rest : same ? z('已复习 ' + list(did, 0) + '，还有 <b>' + R.n + '</b> ' + nm(d1[0], D)[1] + '待复习。', 'Reviewed ' + list(did, 1) + '; <b>' + R.n + '</b> left to review.')
      : z('已复习 ' + list(did, 0) + '，' + rest, 'Reviewed ' + list(did, 1) + '; ' + rest) };
  }
  function firstLv(q) { return LV.filter(function (l) { return q[l] && q[l].length; })[0]; }

  // ─── Words for it, the same everywhere: 18 个单词 · 3 个语法点 · 5 道错题 ───
  // Both kinds of grammar cards are one thing to the reader: 3 张语法卡 once fill-in cards are among them (two() marks it: cd).
  var NM = { w: ['单词', '个', 'word'], g: ['语法点', '个', 'grammar point'], q: ['错题', '道', 'missed question'] }, SAY = ['w', 'g', 'q'];
  function two(c) { return { w: c.w, g: (c.g || 0) + (c.c || 0), q: c.q, cd: c.cd || (c.c || 0) > 0 || kinds(state()).c }; }
  function nm(k, c) { return k === 'g' && c.cd ? ['语法卡', '张', 'grammar card'] : NM[k]; }
  function say(c, en, b) {
    if (c.cd == null) c = two(c);
    return SAY.filter(function (k) { return c[k]; }).map(function (k) {
      var m = nm(k, c), n = b ? '<b>' + c[k] + '</b>' : c[k], x = en ? n + ' ' + m[2] + (c[k] === 1 ? '' : 's') : n + ' ' + m[1] + m[0];
      return b ? '<span class="hd-n">' + x + '</span>' : x;   // on a narrow screen the line breaks between two of them only
    }).join(' · ');
  }
  // In a sentence: 3 个语法点和 5 道错题.
  function list(c, en, b) {
    if (c.cd == null) c = two(c);
    var xs = SAY.filter(function (k) { return c[k]; }).map(function (k) { var o = { cd: c.cd }; o[k] = c[k]; return say(o, en, b); }), z = xs.pop() || '';
    return xs.length ? xs.join(en ? ', ' : '、') + (en ? ' and ' : '和 ') + z : z;
  }
  // The way into the review: /review/#go, one kind #go=words, one level &lv=n3 (&lv=x: of no known level), and the page it
  // leads back to (&b=, none = home). Its questions are done on the levels' practice pages: #today, with &k=q &lv= &b= of the
  // same meaning (qHash(); #today=<page> until 2026-12-24).
  var GO = { w: 'words', g: 'grammar', q: 'questions' };
  function tail(lv, back) { return (lv ? '&lv=' + (lv === NONE ? 'x' : lv.toLowerCase()) : '') + (back ? '&b=' + back : ''); }
  function href(kind, back, lv) { return 'review/#go' + (kind ? '=' + GO[kind] : '') + tail(lv, back); }
  function qHash(o) { return '#today' + (o.q ? '&k=q' : '') + tail(o.lv, o.b); }
  function readLv(x) { return !x ? '' : x === 'x' ? NONE : x.toUpperCase(); }
  function readQ(h) { var m = /^#today(?:=([\w-]+))?(&k=q)?(?:&lv=(n[1-5]|x))?(?:&b=([\w-]+))?$/.exec(h || ''); return m && { b: m[4] || m[1] || '', q: m[2] ? 1 : 0, lv: readLv(m[3]) }; }
  // b → that page's address and the words of the link: a page of 我的, a practice page (n2-reading), a study page.
  var BACK = { progress: ['学习进度', 'your progress'], 'wrong-questions': ['错题本', 'missed questions'], words: ['生词本', 'your words'], 'my-grammar': ['语法本', 'your grammar'], 'my-notes': ['学习笔记', 'your notes'],
    '-practice': ['综合练习', 'mixed practice'], '-vocabulary': ['词汇练习', 'vocabulary practice'], '-grammar': ['语法练习', 'grammar practice'], '-reading': ['阅读练习', 'reading practice'], '-listening': ['听力练习', 'listening practice'],
    '-words': ['单词学习', 'learning words'], '-cards': ['背语法', 'the grammar cards'] };
  function back(b, en) {
    var x = BACK[String(b || '').replace(/^n[1-5](?=-)/, '')];
    if (!x || /^-/.test(b)) return { u: (en ? '/' : '/zh/') + '#today', tx: en ? 'Back to home' : '返回首页' };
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
      var B = {}; LV.forEach(function (l) { var x = d[l] || {}; B[l] = []; for (var g in x.q || {}) x.q[g].forEach(function (id) { KNOWN[id] = l; B[l].push(id); }); for (var i in x.rev || {}) REV[i] = x.rev[i]; }); BANK = B; INDEX = d;
    }), CARDS ? null : get('g', index, function (d) { CARDS = d; LV.forEach(function (l) { (d[l] || []).forEach(function (a) { CLV[a[0]] = l; }); }); })]).then(function () { if ((ids && !BANK) || (index && !CARDS)) throw 0; });
  }
  // Calls f when the numbers may have moved: another tab, back to this page or tab, the account's copy, a new day.
  function watch(f) {
    addEventListener('storage', function (e) { if (!e.key || e.key === K || e.key === PK || e.key === CK || e.key === SK) f('storage'); });
    addEventListener('pageshow', function (e) { if (e.persisted) f('back'); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) f('show'); });
    document.addEventListener('jp-checks', function () { f('checks'); });
    (function day() { var n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 1); setTimeout(function () { f('day'); day(); }, m - n); })();
  }
  // A mock test's estimate as a range (owner, 2026-12-26: 更诚实). score = an attempt's parts { ok, n, score, max, min }.
  // The range = where 8 of 10 tests of the same difficulty would put this reader: the chance in n questions, each
  // part by its own number of questions, rounded to 5 points. What the pass mark says is read from the range shown.
  // v: pass | near | no (total), partno (a part is surely below its minimum), part (total enough, a part near its own).
  // The app has the same function (lib/rules/mock.dart).
  function scoreBand(score, pass) {
    var cut = function (s, sd, max) {
      var lo = Math.round((s - 1.28 * sd) / 5) * 5, hi = Math.round((s + 1.28 * sd) / 5) * 5;
      if (lo > s) lo -= 5;
      if (hi < s) hi += 5;
      lo = Math.max(0, lo); hi = Math.min(max, hi);
      if (hi === lo) { if (hi >= max) lo -= 5; else hi += 5; }
      return { lo: lo, hi: hi };
    };
    var sum = 0, max = 0, va = 0, parts = score.map(function (x) {
      var n = x.n || 0, p = ((x.ok || 0) + 2) / (n + 4), sd = Math.sqrt(p * (1 - p) / (n + 4)) * x.max;
      sum += x.score; max += x.max;
      if (!n) return { lo: 0, hi: 0, v: 'no' };
      va += sd * sd;
      var r = cut(x.score, sd, x.max);
      r.v = r.lo >= x.min ? 'pass' : r.hi < x.min ? 'no' : 'near';
      return r;
    }), all = cut(sum, Math.sqrt(va), max), has = function (v) { return parts.some(function (x) { return x.v === v; }); };
    all.v = all.hi < pass ? 'no' : has('no') ? 'partno' : all.lo < pass ? 'near' : has('near') ? 'part' : 'pass';
    all.sum = sum; all.max = max; all.parts = parts;
    return all;
  }

  return {
    stamp: stamp, press: press, makeup: makeup, stampRow: stampRow, seals: seals, award: award, sealsOn: SEALS_ON, sealsReady: sealsReady, sealSrc: sealSrc, sealName: sealName, sealLeft: sealLeft, sealMark: sealMark, band: scoreBand, LV: LV, state: state, put: put, day: today, due: due, missed: missed, alive: alive, round: round, study: study, take: take, came: came, sync: sync, isNewCard: function (x) { return newCard(x, midnight()); }, studied: studied, over: over, begin: begin, run: run, finish: finish, others: others, wordLv: wordLv, questionLv: qLv, newToday: newToday, NONE: NONE, qHash: qHash, readQ: readQ, readLv: readLv, plan: plan, savePlan: savePlan,
    openPlan: openPlan, DEF: DEF, tag: tag, goal: goal, setGoal: setGoal, kinds: kinds, newWords: newWords, keys: keys, newCards: newCards, wordsToday: wordsToday, away: away, forecast: forecast, outlook: outlook, exDate: exDate, nextEx: nextEx, daysTo: daysTo, exam: exam, least: least, aim: aim,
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
