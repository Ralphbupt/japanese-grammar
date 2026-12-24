
  // ─── Storage ───
  function fresh() { return { v: 1, answers: {}, review: {}, reported: [], session: null, days: {}, prefs: {}, mock: {}, cards: {}, cardDays: {}, fav: {}, words: {} }; }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) { var f = fresh(); for (var k in f) if (!(k in s)) s[k] = f[k]; return T.tag(s); }
    } catch (e) {}
    return T.tag(fresh());
  }
  // What is due, the list of misses and the unfinished sets are counted and kept in one place for the whole site
  // (site/today.js, in front of this file). The unfinished sets are not in the record any more: jp_sets.
  var T = window.jpToday;
  T.sets();   // moves a set of the old kind there
  var S = load(), GIX = '/quiz/grammar-index.json';
  // `at`: when this browser last changed the state; site/sync.js (signed-in
  // readers) uses it to tell which side is newer, and hears of every change.
  function save() {
    S.at = Date.now();
    store();
    upSummary();
    if (window.jpSync) window.jpSync.changed();
  }
  // S.session is the set on this page. It is kept under the place it was begun at (jp_sets, T.keepSet), never in the
  // record: a set of 错题本 only in this tab (sessionStorage). LAST = the one kept last, to take away when it is done.
  var WQ_SET = 'jp_wq_set', LAST = null, RAW = '';
  function store() {
    var o = {};
    if (WRONG) try { var fr = JSON.parse(localStorage.getItem(KEY)).fbRids; if (fr && !S.fbRids) S.fbRids = fr; } catch (e) {}   // written by feedback.js on the copy get() hands out
    for (var k in S) o[k] = S[k];
    o.session = null;
    if (WRONG) try { if (S.session) sessionStorage.setItem(WQ_SET, JSON.stringify(S.session)); else sessionStorage.removeItem(WQ_SET); } catch (e) {}
    else if (S.session && S.session.src) T.keepSet(LAST = S.session);
    else if (LAST) { T.dropSet(LAST); LAST = null; }
    RAW = JSON.stringify(o);
    try { localStorage.setItem(KEY, RAW); } catch (e) {}
  }
  function use(s) { S.session = LAST = s || null; }   // take up a kept set
  RAW = rawNow();
  // Another page or tab, the account or a new day may have changed the record: take it as it is now. The set on
  // screen stays; the home and the lists that are counted from it are drawn again when they say something else.
  function rawNow() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function reread(why) {
    if (MOCK || PAST || (!CARDS && !app._booted)) return;
    var raw = rawNow(), own = AT_HOME && !CARDS && !WRONG && kept(HERE), was = S.session;
    if (raw === RAW && why !== 'day' && (!AT_HOME || CARDS || WRONG || (own ? own.t + '.' + own.i : '') === (was ? was.t + '.' + was.i : ''))) return;
    if (CARDS) { if (CTD) { RAW = raw; S = load(); return; } if (AT_HOME && C.length) { RAW = raw; S = load(); cardsHome(); } return; }
    RAW = raw;
    var mine = S.session; S = load(); S.session = mine;
    if (WRONG) return void wqIndex().then(function () { if (WQL && wqSigOf(wqAll()) !== wqSig) wqList(window.scrollY); }, function () {});
    prune();
    ALL = D.questions.filter(function (q) { return S.reported.indexOf(q.id) < 0; });
    if (AT_HOME) { var y = window.scrollY; home(); window.scrollTo(0, y); }
  }
  // A question whose answer changed (rev bump) starts over.
  function prune() {
    Object.keys(S.answers).forEach(function (id) {
      var q = Q[id], a = S.answers[id];
      if (q && a.length && (a[a.length - 1].rev || 1) !== q.rev) { delete S.answers[id]; delete S.review[id]; }
    });
  }
  // 2026-11-17 → 12-19 a guess or a right review answer was put 1,000 / 3,000 / 7,000 days out instead of
  // 1 / 3 / 7 (DAY was the word list's, in ms). No right schedule is more than 7 days ahead, so anything
  // further is one of those: back to the day it was meant for, counted from the answer that set it.
  // today.js and progress.js read the same entries and do the same (keep in step).
  function fixReview() {
    var n = now(), ch = 0;
    Object.keys(S.review).forEach(function (id) {
      var r = S.review[id]; if (!r || !(r.due - n > 8 * DAY)) return;
      var t0 = lastT(id), off = r.due - t0;
      r.due = t0 && off > 0 ? t0 + Math.min(7 * DAY, Math.round(off / 1000)) : n; ch++;
    });
    if (ch) { save(); track('review_fix', { level: LEVEL, n: ch }); }
  }
  // For sync.js: the state, and a way to hand back one merged with the copy on
  // the server. The home screen is redrawn; a question on screen is left alone.
  var AT_HOME = false;
  var HOME_CLICK = false;
  app.addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b && !/^(size|revmix|c-plan|c-set|c-mi)$/.test(b.getAttribute('data-act'))) { HOME_CLICK = AT_HOME; AT_HOME = false; } }, true);
  // Where the reader is, as a hash that reopens it: the language switch loads the other
  // language's copy of the page (settings-modal.js toggleLang), and until 2026-12-18 that
  // dropped a reader in the middle of a set onto the page's home (aileen: 就回到了首页了).
  window.jpQuizWhere = function () {
    if (WRONG) return S.session && !WQL ? '#redo' : '';
    if (MOCK || CARDS || PAST || AT_HOME) return '';
    if (app.querySelector('.q-progress') && S.session && S.session.i < S.session.ids.length) return setHash(S.session);
    if (app.querySelector('.q-dn')) return '#done';
    var bk = FROM && lsKey(FROM.u); if (bk) return '#back=' + bk;   // a lesson's set, done: its result has no address of its own
    return '';
  };
  window.jpQuizState = {
    get: function () { if (!WRONG) return S; var o = {}; for (var k in S) o[k] = S[k]; o.session = null; return o; },
    set: function (s) {
      var f = fresh(); for (var k in f) if (!(k in s)) s[k] = f[k];
      if (WRONG) return wqTakeState(s);
      S = s; prune();
      store();
      if (D) ALL = D.questions.filter(function (q) { return S.reported.indexOf(q.id) < 0; });
      if (AT_HOME) { if (MOCK) mockList(); else if (CARDS) { if (C.length) cardsHome(); } else if (D) home(); }
      else if (D && !MOCK && !CARDS) trimSession(true);
    }
  };
