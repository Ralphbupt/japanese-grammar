/* Practice questions — /n5-practice/ and friends.
 *
 * Mounts on <div id="quiz-app" data-level="N5" data-src="/quiz/n5.en.json?v=…">.
 * The data is per page language (n5.en.json / n5.zh.json): each { zh, en }
 * pair carries only the page's language, so bi() reads one side.
 * The bundle comes from build-quiz.js (furigana already in the HTML).
 * Everything the reader does stays in this browser (localStorage
 * jp_quiz_v1): answer history, the review list (spaced repetition), the
 * set in progress, daily counts. Spec: docs/quiz-practice-spec.md; listening
 * (聴解) items: docs/quiz-listening-spec.md.
 * data-mode: mock (模拟考试), cards (背语法), wrong (错题本 /wrong-questions/, "─── 错题本" below).
 */
(function () {
  'use strict';
  var app = document.getElementById('quiz-app');
  if (!app || !window.fetch) return;

  var LEVEL = app.getAttribute('data-level');
  var EN = document.documentElement.getAttribute('data-force-lang') !== 'zh';
  var LESSON_BASE = '/' + (EN ? '' : 'zh/');
  var KEY = 'jp_quiz_v1';
  // Line icons (the site's one set; .ico is styled globally) for text built here.
  function ico(d) { return '<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICO_BOOK = ico('<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>');
  var ICO_OK = ico('<path d="M20 6 9 17l-5-5"/>').replace('class="ico"', 'class="ico q-st"'), ICO_NO = ico('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>').replace('class="ico"', 'class="ico q-st"');
  var ICO_BOT = ico('<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>');
  var ICO_EAR = ico('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>');
  // mp3s come from the audio host the build names (R2), or /audio on a local build.
  var AUDIO_BASE = app.getAttribute('data-audio') || '/audio';
  var DAY = 86400;
  var KEEP_ANSWERS = 5;          // per question
  var RECENT = 20;               // answers that make up a type's accuracy
  var REVIEW_DAYS = [0, 3, 7];   // review level → days until due; past the last level it's learned

  function t(zh, en) { return EN ? en : zh; }
  function bi(o) { return o ? (EN ? o.en : o.zh) || '' : ''; }
  // The translation line under an explanation's sentence. A reading question's
  // tr is the question itself (2026-11-24, reader feedback), so it is labelled.
  // Listening tr is an object of parts, shown with the transcript instead.
  function trLine(q, tr) {
    var s = bi(tr || q.tr);
    if (!s || typeof s !== 'string') return '';
    return '<p class="q-muted">' + (q.passage && !isCk(q) ? t('题目：', 'Question: ') : '') + esc(s) + '</p>';
  }
  function now() { return Math.floor(Date.now() / 1000); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // Explanation text: escaped, with each 「…」 quote marked as Japanese so a
  // Chinese page can set the prose in a Chinese font and the quotes in a Japanese one.
  function ex(o) { return esc(typeof o === 'string' ? o : bi(o)).replace(/「[^「」\n]*」/g, function (m) { return '<span lang="ja">' + m + '</span>'; }); }
  // An explanation is a few labelled lines ("线索：…" / "Clue: …"): the label
  // goes in its own muted column so the eye finds each part; other lines stay whole.
  function whyHtml(o) {
    return '<div class="q-why">' + String(typeof o === 'string' ? o : bi(o) || '').split('\n').filter(function (l) { return l.trim(); }).map(function (l) {
      var m = l.match(EN ? /^([A-Za-z][A-Za-z ]{1,13}):\s*(.+)$/ : /^([^：:「」，。\s]{1,6})[：:]\s*(.+)$/);
      return m ? '<span class="q-why-k">' + esc(m[1]) + '</span><span>' + ex(m[2]) + '</span>' : '<span class="q-why-all">' + ex(l) + '</span>';
    }).join('') + '</div>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function track(name, p) { try { if (window.gaEvent) window.gaEvent(name, p); } catch (e) {} }
  // Entries to the discussion board (2026-11-28): under an explanation and on the result page.
  var DISCUSS = (EN ? '/' : '/zh/') + 'discuss/';
  app.addEventListener('click', function (e) { var a = e.target.closest('a[data-ask]'); if (a) track('discuss_entry', { where: a.getAttribute('data-ask'), el: a.getAttribute('data-ask'), level: LEVEL.toLowerCase() }); }, true);
  function askLink(id, where, txt) { return MOCK || PAST || CARDS ? '' : '<a class="q-ask" href="' + DISCUSS + (id ? '?ask=' + encodeURIComponent(id) : '') + '" data-ask="' + where + '">' + txt + '</a>'; }
  app.addEventListener('click', function (e) { var a = e.target.closest('a[data-gm]'); if (a) track('game_click', { to: a.getAttribute('data-gm'), level: LEVEL.toLowerCase() }); }, true);
  // Which folded parts of an explanation readers open (words, the transcript,
  // 这题有问题？, the other options…): one quiz_more per open, `what` = its class.
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || d.tagName !== 'DETAILS' || !d.open || !d.closest || !d.closest('#quiz-app')) return;
    var what = (String(d.className || '').match(/\bq-[a-z-]+/) || [String(d.className || '').split(' ')[0] || 'other'])[0].slice(0, 24);
    track('quiz_more', { what: what, level: LEVEL });
    if (d.classList.contains('fd')) track('fold_open', {});
  }, true);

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

  // ─── Data ───
  var D, Q = {}, ALL = [];
  var MOCK = app.getAttribute('data-mode') === 'mock';
  var PAST = app.getAttribute('data-past');   // the account API's address on /past/
  if (PAST && /[?&]acct=local\b/.test(location.search)) PAST = 'http://' + location.hostname + ':8788';
  var CARDS = app.getAttribute('data-mode') === 'cards';
  var WRONG = app.getAttribute('data-mode') === 'wrong';   // 错题本: questions of every level, LEVEL follows the one on screen (setLv)
  // One unfinished set for each place a set is begun at (aileen, 2026-12-24: Phase 5.2.1; one a level since 12-21):
  // this practice page's own is `HERE`; a lesson's, today's review … have theirs, so none takes another's place and
  // 综合练习 never goes on with a lesson's. The keys: site/today.js, sets().
  var PAGE = (location.pathname.match(/\/n[1-5]-(practice|vocabulary|grammar|listening|reading)\/$/) || [])[1] || 'practice';
  var HERE = LEVEL + ':' + (PAGE === 'practice' ? 'mix' : PAGE);
  function setKey(kind) {
    var k = kind === 'chal' ? 'chal' : !FROM ? '' : FROM.k === 'lesson' ? lsKey(FROM.u) : FROM.k;
    return k ? LEVEL + ':' + k : HERE;
  }
  function kept(key) { var s = T.sets()[key]; return s && s.ids.length && s.i < s.ids.length && (!D || s.ids.every(function (id) { return Q[id]; })) ? s : null; }
  // This page's own; one from before 12-24 that doesn't say where it was begun goes to the first page that has its questions.
  function ownSet() {
    var s = kept(HERE), x = !s && D && kept(LEVEL + ':old');
    if (x) { T.dropSet(x); x.src = HERE; T.keepSet(x); s = x; }
    return s;
  }
  // What 开始练习 opens: this page's set that was opened and not answered, as long as it is today's kind of set and of the size and
  // mix chosen now (a set begun is T.begun(); aileen, 2026-12-24).
  function waiting() { var s = ownSet(); return s && !T.begun(s) && s.kind === 'daily' && (s.n == null || (s.n === setSize() && s.mx === +mixReview())) ? s : null; }
  // The address that takes a set up again.
  function setHash(s) {
    var k = String(s.src || HERE).split(':')[1], m = /^lesson\d+(\.\d+)?$/.exec(k);
    return s.src === HERE ? '#start=resume' : m ? (m[1] ? '#ref=' : '#lesson=') + k : k === 'today' ? T.qHash(FROM || {}) : '#start=' + k;
  }
  if (WRONG) { S.session = null; try { S.session = JSON.parse(sessionStorage.getItem(WQ_SET)); } catch (e) {} }
  else if (!MOCK && !CARDS && !PAST) use(kept(HERE));
  // The text under the app (what the level tests, FAQ, lesson links) is for the
  // start screen; while a set, test or card session is on screen it's hidden.
  // A new screen also stops any listening audio.
  // quiz-busy: the page is the question — quiz.css takes the title block and the comments away.
  // quiz-fq: the set a first visit starts by itself keeps the page's title as one small line
  // (someone arriving from a search sees where they are; so does a crawler that runs scripts).
  // Where this page was entered from (2026-12-19): a lesson's 练这个语法点, 今日复习, the review page's
  // lists, 学习进度, 学习笔记. Back then leads there, not to this page's own home, and the sidebar marks
  // that row (body[data-qfrom] + the event jp-qfrom, read by the sidebar script in build.js). It is kept
  // with the set (S.session.from), so a set picked up later still knows. `live`: this page load came
  // straight from that page, so the browser's own Back restores it, scroll position included; otherwise
  // (opened in a new tab, a set picked up another day, the next level of the day's review) its address is opened.
  var FROM = null;
  // The review (today) leads back to the page it was started from, the home page as a rule (FROM.b; T.back, today.js).
  var BACK_TX = { lesson: ['返回课文', 'Back to the lesson'], wrong: ['返回错题本', 'Back to missed questions'], progress: ['返回学习进度', 'Back to your progress'], notes: ['返回学习笔记', 'Back to your notes'], today: [] };
  var BACK_TO = { wrong: 'wrong-questions/', progress: 'progress/', notes: 'my-notes/' };
  function markFrom() { var k = FROM ? FROM.k : ''; document.body.setAttribute('data-qfrom', k); try { document.dispatchEvent(new CustomEvent('jp-qfrom', { detail: k })); } catch (e) {} }
  // o (today only) = { b: the page it leads back to, q: only questions, lv: of one level } (T.readQ), lv = this load came from there.
  function from(k, u, o, lv) {
    var live = false;
    if (k === 'today') { FROM = { k: k, u: T.back(o.b, EN).u, b: o.b || '', q: o.q, lv: o.lv, live: !!lv && history.length > 1 }; return markFrom(); }
    try { var r = document.referrer ? new URL(document.referrer) : null; live = !!r && r.origin === location.origin && r.pathname === u.split('#')[0] && history.length > 1; } catch (e) {}
    FROM = { k: k, u: u, live: live }; markFrom();
  }
  function fromSet() {
    var f = S.session && S.session.from; FROM = null;
    if (f && BACK_TX[f.k]) FROM = { k: f.k, b: f.b || '', q: f.q, lv: f.lv, live: false, u: f.k === 'today' ? T.back(f.b, EN).u : f.k === 'lesson' ? lsBack(lsKey(f.u)) : LESSON_BASE + BACK_TO[f.k] };
    markFrom();
  }
  // A set opened from a lesson keeps the lesson in the address (aileen, 2026-12-22: Phase 4): #lesson=lesson02 for the
  // lesson's questions, #ref=lesson02.2 for one point's. history.state.jpq tells a reload, or Back / Forward, from a new
  // visit: 1 = under way (the same set goes on), 'done' = its result was shown. Nothing here reaches another tab.
  function lsKey(u) { return T.lsKey(u); }
  function lsBack(k) { var p = k.split('.'); return LESSON_BASE + p[0] + '/' + (p[1] ? '#ql-' + p[1] : '#le-practise'); }
  function keepAddr(st) {
    var k = FROM && FROM.k === 'lesson' && lsKey(FROM.u), h = k ? (k.indexOf('.') > 0 ? '#ref=' : '#lesson=') + k : FROM && FROM.k === 'today' ? T.qHash(FROM) : '';
    if (h) try { history.replaceState({ jpq: st, live: FROM.live ? 1 : 0 }, '', location.pathname + location.search + h); } catch (e) {}
  }
  // Reloaded after the result, or the set is no longer there (another one was begun elsewhere): say so, stay with the lesson.
  function lost(done) {
    view(false); keepAddr(done ? 'done' : 1);
    var p = lsKey(FROM.u).split('.'), n = +p[0].replace(/\D/g, '');
    app._lost = p[1] ? ['ref', p[0] + '#' + p[1]] : ['lesson', p[0]];
    app.innerHTML = '<div class="q-card q-lost"><h2>' + (p[1] ? t('第 ' + n + ' 课 · 语法点练习', 'Lesson ' + n + ' · one point') : t('第 ' + n + ' 课 · 本课练习', 'Lesson ' + n + ' · practice')) + '</h2><p>' +
      (done ? t('这一组已经做完了，答题记录都在。', 'This set is finished; your answers are saved.') : t('没有找到上次没做完的这一组，可以重新开始。', 'The unfinished set isn’t here any more. You can start again.')) +
      '</p><p class="q-lost-b"><button class="q-btn q-btn-primary" data-act="lost-go">' + (done ? t('再练一组', 'Another set') : t('重新开始', 'Start again')) + '</button> <button class="q-btn" data-act="home">' + t('返回课文', 'Back to the lesson') + '</button></p></div>';
  }
  // Named by where it leads (aileen, 2026-12-24): a set begun on a practice page → that page.
  function backTx() {
    if (FROM && FROM.k === 'today') return T.back(FROM.b, EN).tx;
    var x = WRONG ? BACK_TX.wrong : FROM && BACK_TX[FROM.k];
    return x ? t(x[0], x[1]) : MOCK || CARDS ? t('返回', 'Back') : T.back('n5-' + PAGE, EN).tx;
  }
  function leave() {
    if (WRONG) { wqBack(); return true; }
    if (!FROM) return false;
    app._fresh = null;
    track('quiz_back', { level: LEVEL, to: FROM.k, how: FROM.live ? 'history' : 'link' });
    if (FROM.live) history.back(); else location.href = FROM.u;
    return true;
  }
  function view(home) { AT_HOME = !!home; document.body.classList.toggle('quiz-busy', !home); if (home) document.body.classList.remove('quiz-fq'); ckStop(); spStop(); }
  // Scroll the app to the top of the window — below the desktop quick controls
  // (#top-controls, fixed top right), which would otherwise cover the top bar.
  function toTop() {
    var c = document.getElementById('top-controls'), m = document.getElementById('m-bar');
    var r = c && c.getBoundingClientRect(), gap = r && r.height ? r.bottom + 8 : 16;   // hidden on phones
    var mr = m && m.getBoundingClientRect();
    if (mr && mr.height && !(r && r.height)) gap = mr.height + 8;   // phones: the top bar lies over the first 48 px
    window.scrollTo(0, Math.max(0, app.offsetTop - gap));
  }
  function loadFail() { app.innerHTML = '<p class="q-muted">' + t('题目载入失败，刷新再试一次。', 'Couldn’t load the questions — try reloading.') + '</p>'; }
  // Until the data is here: the grey shapes the page was built with (quizSkeleton() in build.js), or a line of text.
  // A first visitor is about to get a question, everyone else this page's home (firstQ).
  if (app.querySelector('.q-sk')) { if (firstQ(true) || /^#(start|lesson|ref|type|q)=|^#(today|review)$/.test(location.hash)) app.classList.add('sk-q'); }
  else app.innerHTML = '<p class="q-muted q-loading">' + t('载入题目…', 'Loading questions…') + '</p>';
  // Runs at the end of this file, once every mode's state is set up.
  // /past/ (private past papers): the list of tests comes from the account API,
  // only for accounts on its list; every file address in it is signed and expires.
  function pastBoot() {
    var tok = ''; try { tok = (JSON.parse(localStorage.getItem('jp_acct')) || {}).token || ''; } catch (e) {}
    if (!tok) { app.innerHTML = '<p class="q-muted">' + t('这一页只对受邀的账号开放。请先点右上角的账号按钮登录。', 'This page is for invited accounts. Sign in with the account button first.') + '</p>'; return; }
    fetch(PAST + '/past/list', { headers: { Authorization: 'Bearer ' + tok } }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) {
      SETS = d.sets.map(function (x) { return Object.assign({}, x, { src: PAST + x.src, key: PAST + x.key }); });
      mockList();
    }).catch(function (st) {
      if (st === 403 || st === 401) app.innerHTML = '<p class="q-muted">' + t('这个账号不在邀请名单里。', 'This account isn’t on the invitation list.') + '</p>';
      else loadFail();
    });
  }
  // First question at once (experiment firstq, launched 2026-12-03; moved here from ab.js on
  // 12-09): a reader with no answer on this level who opens a practice page without a deep
  // link starts today's set straight away instead of seeing the home — once a day (jp_ab_fq,
  // the key ab.js used, so it stays quiet). Painting the home first and switching a moment
  // later made the comments below jump into view (the page's whole layout shift).
  function firstQ(ask) {   // ask: only say whether it would
    if (location.hash || /[?&]play=/.test(location.search) || S.session || T.sets()[LEVEL + ':old'] || PAST || MOCK || CARDS || WRONG) return false;
    var lv = (location.pathname.match(/n([1-5])-/) || [])[1];
    if (Object.keys(S.answers || {}).some(function (id) { return !lv || id.indexOf('n' + lv + '-') === 0; })) return false;
    var today = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem('jp_ab_fq') === today) return false; if (ask) return true; localStorage.setItem('jp_ab_fq', today); } catch (e) { return false; }
    window.__jpFq = 1;
    document.body.classList.add('quiz-fq');
    return true;
  }
  function boot() {
    if (PAST) return pastBoot();
    if (MOCK) return mockList();
    if (CARDS) return cardsLoad();
    if (WRONG) return wqBoot();
    // #reviewlist was the list of this level's misses here until 2026-12-24: 错题本 has a page of its own now.
    if (location.hash === '#reviewlist') {
      var sg = { vocabulary: 'moji', grammar: 'bunpou', reading: 'dokkai', listening: 'choukai' }[(location.pathname.match(/-([a-z]+)\/$/) || [])[1]];
      return location.replace(LESSON_BASE + 'wrong-questions/?lv=' + LEVEL + (sg ? '&g=' + sg : ''));
    }
    fetch(app.getAttribute('data-src')).then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    D.questions.forEach(function (q) { Q[q.id] = q; });
    prune();
    fixReview();
    ALL = D.questions.filter(function (q) { return S.reported.indexOf(q.id) < 0; });
    use(ownSet());
    if (firstQ()) startKind('daily'); else home();
    app._booted = 1;
    // #home (语法学习 → 语法专项练习): this page's own home, where the reader chooses; no set by itself.
    if (location.hash === '#home') history.replaceState(null, '', location.pathname + location.search);
    // Deep links from other pages: #type=kanji, #lesson=lesson05, #ref=lesson05.3
    // #start=daily (the home page's try-one card): straight into today's set,
    // unless a set is already under way.
    // The settings dialog links here; on this same page only the hash changes.
    window.addEventListener('hashchange', function () { if (location.hash === '#words') { history.replaceState(null, '', location.pathname); wordList(); } });
    if (location.hash === '#words') { history.replaceState(null, '', location.pathname); return wordList(); }
    // #review (the review page linked to it until 2026-12-24): a set of this level's due review questions, or early ones when none is due.
    if (location.hash === '#review') {
      history.replaceState(null, '', location.pathname);
      track('review_hub_go', { level: LEVEL, to: 'review' });
      from('wrong', LESSON_BASE + 'wrong-questions/');
      return startKind('review');
    }
    // #done (from 学习进度 /progress/): the list of answered questions.
    if (location.hash === '#done') { history.replaceState(null, '', location.pathname); from('progress', LESSON_BASE + 'progress/'); return doneList('progress'); }
    // The review's questions (site/review.js leads here, level after level): this level's part of the run, T.run().
    // The address stays, so a reload goes on; what it says: T.readQ().
    var tm = T.readQ(location.hash);
    if (tm) {
      var st = history.state || {}, lv0 = st.live;
      try { if (sessionStorage.getItem('jp_rv_live')) { lv0 = 1; sessionStorage.removeItem('jp_rv_live'); } } catch (e) {}
      from('today', '', tm, lv0);
      if (st.jpq === 'done') return location.replace(FROM.u);   // its result was shown: the page it came from says what is left
      track('review_hub_go', { level: LEVEL, to: 'today' });
      AT_HOME = false; app.innerHTML = '<p class="q-muted q-loading">' + t('载入题目…', 'Loading questions…') + '</p>'; document.body.classList.add('quiz-busy');
      var goT = function () {
        var s = kept(LEVEL + ':today'), r = T.run('q', FROM.lv).s;
        if (s && r && s.run === r) { use(s); resumed(); if (S.session) return ask(); }
        startKind('today');
      };
      return T.load(app.getAttribute('data-ids'), GIX).then(goT, goT);
    }
    // ?play=chal / ?play=speed (a shared result, the practice home's entries):
    // straight into today's challenge or the sprint — on the level's practice
    // page, the only one with every kind of question.
    var pm = location.search.match(/[?&]play=(chal|speed)\b/);
    if (pm) {
      if (!(pm[1] === 'chal' ? chalPick() : spPool()).length && !/-practice\/$/.test(location.pathname)) { location.replace(location.pathname.replace(/-(listening|reading|vocabulary|grammar)\/$/, '-practice/') + location.search); return; }
      history.replaceState(null, '', location.pathname);
      return pm[1] === 'chal' ? chalOpen() : spIntro();
    }
    // #q=<id> (from 学习笔记 /my-notes/): that one question as a set of its own,
    // with the rest of its passage when it has one; its notes are under the explanation.
    var qm = location.hash.match(/^#q=([a-z0-9][a-z0-9-]{2,40})$/);
    if (qm && Q[qm[1]]) {
      history.replaceState(null, '', location.pathname);
      var q0 = Q[qm[1]];
      track('quiz_one', { level: LEVEL, from: 'notes' });
      from('notes', LESSON_BASE + 'my-notes/');
      return start('one', q0.passage ? ALL.filter(function (q) { return q.passage === q0.passage; }) : [q0]);
    }
    var m = location.hash.match(/^#(type|lesson|ref|start|back)=([\w.]+)$/), was = history.state && history.state.jpq, k0;
    if (m) {
      history.replaceState(null, '', location.pathname);
      if (m[1] === 'start') {
        // #start=resume / #start=daily (the home page's 今日练习, the try-one card): the reader pressed a
        // button that says practice, so a question comes next, never this page's own home (aileen,
        // 2026-12-18) — the unfinished set of this level when there is one, else today's set. A set
        // left on its last answer (finished, results never opened) or one whose questions are gone
        // used to keep #start=daily from starting anything.
        // Only this page's own set: a lesson's or the review's is taken up where it was begun (aileen, 2026-12-24).
        if (m[2] === 'resume' || m[2] === 'daily') { use(m[2] === 'resume' || T.begun(ownSet()) ? ownSet() : waiting()); if (S.session) resumed(); if (S.session) ask(); else startKind('daily'); }
        // #start=chal, #start=notes …: that set, on the way to the page's other language.
        else if ((k0 = kept(LEVEL + ':' + m[2]))) { use(k0); fromSet(); resumed(); if (S.session) ask(); else home(); }
      }
      else {
        // from a lesson page: its 练这个语法点 (#ref=lesson59.3) or its practice link (#lesson=lesson59)
        var lm = /^(lesson\d+)(?:\.(\d+))?$/.exec(m[1] === 'type' ? '' : m[2]);
        if (lm) {
          from('lesson', lsBack(m[2]));
          if (m[1] === 'back') return lost(true);
          // The lesson's own unfinished set goes on (since 2026-12-24 also when the button is pressed again: until then
          // that began a new one, and the old one was gone), with a way to begin a new one.
          use(kept(LEVEL + ':' + m[2]));
          if (S.session) {
            resumed();
            if (S.session) { app._fresh = !was && S.session.i ? [m[1], m[1] === 'ref' ? m[2].replace('.', '#') : m[2]] : null; return ask(); }
            was = was && 'done';
          }
          if (was) return lost(was === 'done');   // reloaded, or come back to
        }
        if (m[1] === 'back') return;
        startKind(m[1], m[1] === 'ref' ? m[2].replace('.', '#') : m[2]);
      }
    }
    if (!FROM) markFrom();   // the sidebar guessed the row from the address (nav-config.js): nothing came of it
  }).catch(loadFail);
  }

  // Grammar questions belong to their lesson; a vocabulary question to the
  // lesson whose word table has the word (refs lessonNN#vocab); reading to none.
  function lessonOf(q) {
    if (q.type === 'bunpou' || q.type === 'narabe' || q.type === 'joshi') return q.refs && q.refs[0] ? q.refs[0].split('#')[0] : null;
    var v = (q.refs || []).filter(function (r) { return /#vocab$/.test(r); })[0];
    return v ? v.split('#')[0] : null;
  }
  function groupOf(q) { return D.types[q.type].g; }
  function isCk(q) { return !!D.types[q.type] && D.types[q.type].g === 'choukai'; }
  // Grammar the lessons teach before the JLPT tests it (N5 lessons on N4
  // points) carries `pre`: kept in lesson practice and the review list, left
  // out of daily sets, practice by type, progress and the analysis.
  function onLevel(q) { return !q.pre; }
  function seen(id) { return (S.answers[id] || []).length > 0; }
  function lastT(id) { var a = S.answers[id] || []; return a.length ? a[a.length - 1].t : 0; }
  function due() { var n = now(); return ALL.filter(function (q) { var r = S.review[q.id]; return r && r.due <= n; }); }
  function inReview() { return ALL.filter(function (q) { return S.review[q.id]; }); }
  // Saved questions: S.fav[id] = when it was saved (ms); negative = when it was
  // taken off again, kept so the removal reaches the reader's other devices.
  function isFav(id) { return (S.fav || {})[id] > 0; }
  function favs() { return ALL.filter(function (q) { return isFav(q.id); }).sort(function (a, b) { return S.fav[b.id] - S.fav[a.id]; }); }
  // Mock-test questions (saved in a test's review) are not in the practice bank:
  // they are listed on the mock-test page, per test.
  function mockFavs(prefix) { return Object.keys(S.fav || {}).filter(function (id) { return S.fav[id] > 0 && id.indexOf(prefix) === 0; }); }
  // ─── 生词本 ───
  // After answering, a question lists its words (q.wd, build-words.js); a tap
  // shows reading + meaning from the level's dictionary (D.wsrc, fetched on
  // the first tap) and adds the word. S.words[word] = { t: added (ms), or
  // −removed (kept so the removal syncs), q: the question, r, m: reading and
  // meaning as shown then, so the list works on every level's page }.
  var WD = null, wdP = null;
  function loadWords() {
    var src = D.wsrc && typeof D.wsrc === 'object' ? bi(D.wsrc) : D.wsrc;   // one language's copy after langOnly()
    if (!wdP) wdP = src ? fetch(src).then(function (r) { return r.json(); }).then(function (d) { WD = d; return d; }) : Promise.resolve(WD = {});
    return wdP.catch(function () { wdP = null; WD = null; return {}; });
  }
  // A kana spelling that is an alias (へや → 部屋) resolves to its entry.
  function wordOf(w) { var e = WD && WD[w]; return typeof e === 'string' ? e : w; }
  function hasWord(w) { return jpWords.inList((S.words || {})[w]); }
  // Spaced repetition: a new word is due at once (study it the same day); x.k =
  // reviews remembered in a row, each 记得 schedules the next one WIV[k] days
  // later (当天 → 1 → 3 → 7 → 14 → 30); remembering the 30-day one, or 太简单,
  // makes it mastered (x.ok). 忘了: k back to 0, due tomorrow. t is the last
  // change, a when added.
  var WIV = [1, 3, 7, 14, 30], WDAY = 864e5;   // a day in ms — its own name: as a second `var DAY` it replaced the DAY (seconds) of the review schedule, 2026-11-17 → 12-19
  function myWords() { var W = S.words || {}; return Object.keys(W).filter(function (k) { return jpWords.inList(W[k]); }).sort(function (a, b) { return (W[b].a || W[b].t) - (W[a].a || W[a].t); }); }
  function learning() { return myWords().filter(function (k) { return jpWords.begun(S.words[k]) && !S.words[k].ok; }); }
  function unread() { return myWords().filter(function (k) { return jpWords.fresh(S.words[k]); }); }   // saved, not studied yet
  function mastered() { return myWords().filter(function (k) { return S.words[k].ok; }); }
  function wordsDue() { var n = Date.now(); return learning().filter(function (k) { return (S.words[k].due || 0) <= n; }).sort(function (a, b) { return (S.words[a].due || 0) - (S.words[b].due || 0); }); }
  function setWord(k, ch) { var x = jpWords.start(S.words[k]); for (var g in ch) x[g] = ch[g]; x.t = Date.now(); S.words[k] = x; save(); }
  function whenDue(x) {
    var d = Math.round(((x.due || 0) - Date.now()) / WDAY);
    return d <= 0 ? t('今天', 'today') : d === 1 ? t('明天', 'tomorrow') : t(d + ' 天后', 'in ' + d + ' days');
  }
  // Words show two ways: marked in the sentence itself (q.wsp → linkWords(),
  // a dotted underline) and as chips (the options' words, passages,
  // transcripts; words met at a lower level, q.wde, folded as 简单词). One
  // card (.q-wtip) explains a word: on a mouse it follows hover and a click
  // adds the word; on touch a tap opens it as a sheet at the bottom.
  var HOVER = !/[?&]touch\b/.test(location.search) && !!window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;   // ?touch: test the touch sheet with a mouse
  function chip(w) { return '<button class="q-wchip' + (hasWord(wordOf(w)) ? ' q-won' : '') + '" data-act="word" data-k="' + esc(w) + '" lang="ja">' + esc(w) + '</button>'; }
  function wordChips(list, easyList, qid, label, folded) {
    var n = (list || []).length, ne = (easyList || []).length;
    if (!n && !ne) return '';
    var main = n ? '<span class="q-wlist">' + list.map(chip).join('') + '</span>' : '';
    var ez = ne ? '<details class="q-weasy"><summary>' + t('简单词 ', 'Easier words ') + ne + '</summary><span class="q-wlist">' + easyList.map(chip).join('') + '</span></details>' : '';
    if (folded) return '<details class="q-words q-wmore" data-q="' + qid + '"><summary>' + label + '</summary>' + main + ez + '</details>';
    return '<div class="q-words" data-q="' + qid + '">' + (label ? '<span class="q-box-k">' + label + '</span>' : '') + main + ez + '</div>';
  }
  var HINT = function () { return HOVER ? t('鼠标停在带虚线的词上看意思，点一下加入生词本', 'Hover a dotted word for its meaning; click to add it to your word list') : t('点带虚线的词看意思、加入生词本', 'Tap a dotted word for its meaning and to save it'); };
  // The "hover a dotted word" line: only the first few explanations a reader sees.
  var hintShown = 0;
  function hintOnce() {
    var n = 0; try { n = +localStorage.getItem('jp_whint') || 0; } catch (e) {}
    if (n >= 5 && !hintShown) return '';
    if (!hintShown) { hintShown = 1; try { localStorage.setItem('jp_whint', String(n + 1)); } catch (e) {} }
    return '<p class="q-whint q-muted">' + HINT() + '</p>';
  }
  function wordsHtml(q) {
    if (isCk(q) || (!q.wd && !q.wde)) return '';
    if (q.wsp && q.wsp.length) return hintOnce() + wordChips(q.wd, q.wde, q.id, t('本题全部生词（含选项）', 'All words in this question (options too)') + ' <span class="q-muted">' + ((q.wd || []).length + (q.wde || []).length) + '</span>', true);
    return wordChips(q.wd, q.wde, q.id, t('生词', 'Words') + ' <span class="q-muted">' + (HOVER ? t('鼠标停上去看意思，点一下加入生词本', 'hover for meaning · click to save') : t('点词看意思、加入生词本', 'tap for meaning · save')) + '</span>');
  }
  // Listening: the words go inside the transcript, so they show with it.
  function ckWords(q) { return (q.wd || q.wde) ? wordChips(q.wd, q.wde, q.id, t('原文生词', 'Words in the transcript'), true) : ''; }
  function passageWords(q) {
    var P = q.passage && D.passages[q.passage];
    if (!P || (!P.wd && !P.wde)) return '';
    return wordChips(P.wd, P.wde, q.id, (isCk(q) ? t('原文生词', 'Words in the transcript') : t('本文生词', 'Words in the text')) + ' <span class="q-muted">' + ((P.wd || []).length + (P.wde || []).length) + '</span>', true);
  }
  // Wrap each [surface, lemma] of q.wsp in the shown sentence, in order; a
  // boundary inside a <ruby> moves out to the whole ruby.
  function linkWords(el, q) {
    if (!el || !q.wsp) return;
    var from = 0;
    q.wsp.forEach(function (sp) {
      var nodes = [], text = '', w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentNode.closest('rt, rp, button, .q-kj-label') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
      for (var n; (n = w.nextNode());) { nodes.push([n, text.length]); text += n.nodeValue; }
      var at = text.indexOf(sp[0], from);
      if (at < 0) return;
      from = at + sp[0].length;
      var find = function (pos, end) {
        for (var i = 0; i < nodes.length; i++) { var a = nodes[i][1], b = a + nodes[i][0].nodeValue.length; if (end ? pos > a && pos <= b : pos >= a && pos < b) return [nodes[i][0], pos - a]; }
        return null;
      };
      var s = find(at, false), e = find(from, true);
      if (!s || !e || s[0].parentNode.closest('.q-w') || e[0].parentNode.closest('.q-w')) return;
      var r = document.createRange();
      var rs = s[0].parentNode.closest('ruby'), re = e[0].parentNode.closest('ruby');
      if (rs && el.contains(rs)) r.setStartBefore(rs); else r.setStart(s[0], s[1]);
      if (re && el.contains(re)) r.setEndAfter(re); else r.setEnd(e[0], e[1]);
      var span = document.createElement('span');
      span.className = 'q-w' + (hasWord(wordOf(sp[1])) ? ' q-won' : '');
      span.setAttribute('data-act', 'word'); span.setAttribute('data-k', sp[1]); span.setAttribute('data-q', q.id);
      span.setAttribute('role', 'button'); span.setAttribute('tabindex', '0');
      try { span.appendChild(r.extractContents()); r.insertNode(span); } catch (x) {}
    });
  }
  // Listening transcripts (2026-11-26): each line carries its words (data-wsp,
  // from q.cksp); they are marked once the line is on the page, wherever the
  // transcript was rendered (after answering, review list, mock review).
  function ckLinkAll() {
    app.querySelectorAll('.q-ck-script li[data-wsp]').forEach(function (li) {
      var sc = li.closest('.q-ck-script'), sp = null;
      try { sp = JSON.parse(li.getAttribute('data-wsp')).map(function (x) { return typeof x === 'string' ? [x, x] : x; }); } catch (e) {}
      li.removeAttribute('data-wsp');
      if (sp) linkWords(li.querySelector('span[lang="ja"]'), { id: sc && sc.getAttribute('data-q'), wsp: sp });
    });
  }
  var ckLinkPending = false;
  if ('MutationObserver' in window) new MutationObserver(function () {
    if (ckLinkPending || !app.querySelector('.q-ck-script li[data-wsp]')) return;
    ckLinkPending = true;
    requestAnimationFrame(function () { ckLinkPending = false; ckLinkAll(); });
  }).observe(app, { childList: true, subtree: true });
  function wordEntry(w) {
    var k = wordOf(w), e = WD && WD[k], saved = (S.words || {})[k];
    var r = e && typeof e === 'object' ? e[0] : saved && saved.r, m = e && typeof e === 'object' && e[1] ? (typeof e[1] === 'object' ? bi(e[1]) : e[1]) : saved && saved.m;
    var o = e && typeof e === 'object' && e[2] ? (typeof e[2] === 'object' ? bi(e[2]) : e[2]) : saved && saved.o;   // a loanword's origin
    return { k: k, r: r && r !== k ? r : '', m: m || '', o: o || '' };
  }
  var tip = null, tipFor = null, tipHide = 0, looked = {};
  function tipEl() {
    if (tip && app.contains(tip)) return tip;
    tip = document.createElement('div'); tip.className = 'q-wtip' + (HOVER ? '' : ' q-wsheet'); tip.hidden = true; tip.setAttribute('role', 'dialog');
    tip.addEventListener('mouseenter', function () { clearTimeout(tipHide); });
    tip.addEventListener('mouseleave', function () { hideTipSoon(); });
    app.appendChild(tip);
    return tip;
  }
  function hideTip() { if (tip) { tip.hidden = true; } if (tipFor) tipFor.classList.remove('q-wsel'); tipFor = null; }
  function hideTipSoon() { clearTimeout(tipHide); tipHide = setTimeout(hideTip, 250); }
  function showTip(el) {
    clearTimeout(tipHide);
    var w = el.getAttribute('data-k'), box = tipEl();
    if (tipFor && tipFor !== el) tipFor.classList.remove('q-wsel');
    tipFor = el; el.classList.add('q-wsel');
    box.setAttribute('data-k', w); box.setAttribute('data-q', el.getAttribute('data-q') || (el.closest('.q-words') || {}).getAttribute && el.closest('.q-words').getAttribute('data-q') || '');
    box.hidden = false; box.innerHTML = '<span class="q-muted">…</span>';
    place(box, el);
    loadWords().then(function () {
      if (tipFor !== el) return;
      var e = wordEntry(w), on = hasWord(e.k);
      box.innerHTML = (HOVER ? '' : '<button class="q-wtip-x" data-act="word-close" aria-label="' + t('关闭', 'Close') + '">×</button>') +
        '<div class="q-wtip-w" lang="ja">' + (e.r ? '<ruby>' + esc(e.k) + '<rp>(</rp><rt>' + esc(e.r) + '</rt><rp>)</rp></ruby>' : esc(e.k)) + waBtn(e.k, e.r, 1) + '</div>' +
        (e.m ? '<div class="q-wtip-m">' + esc(e.m) + '</div>' : '<div class="q-muted">' + t('释义还在补充中', 'Meaning coming soon') + '</div>') +
        (e.o ? '<div class="q-wtip-o">' + t('词源：', 'Origin: ') + esc(e.o) + '</div>' : '') +
        '<button class="q-btn' + (on ? '' : ' q-btn-primary') + ' q-wtip-add" data-act="word-add" data-k="' + esc(w) + '">' + (on ? t('✓ 已在生词本（点击移除）', '✓ In your word list (remove)') : t('＋ 加入生词本', '＋ Add to word list')) + '</button>' +
        (HOVER && !on ? '<div class="q-wtip-hint q-muted">' + t('也可以直接点这个词', 'or just click the word') + '</div>' : '');
      place(box, el);
      // A look-up, saved or not (2026-12-13): the first card per question on this page.
      // On a mouse one click both shows and saves a word, on touch saving is a second
      // tap, so word_add alone can't compare phones with computers.
      var lq = box.getAttribute('data-q') || '?';
      if (!looked[lq]) { looked[lq] = 1; track('word_look', { level: LEVEL, via: HOVER ? 'mouse' : 'touch' }); }
    });
  }
  // Mouse: a card under (or above) the word. Touch: a sheet at the bottom (CSS).
  function place(box, el) {
    if (!HOVER) return;
    var r = el.getBoundingClientRect(), h = box.offsetHeight || 120, w = Math.min(320, innerWidth - 16);
    var top = r.bottom + 6 + h > innerHeight ? r.top - h - 6 : r.bottom + 6;
    box.style.width = w + 'px';
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    box.style.top = Math.max(8, top) + 'px';
  }
  function toggleWord(w, qid) {
    var e = wordEntry(w), on = hasWord(e.k);
    S.words = S.words || {};
    if (on) jpWords.unsave(S.words, e.k); else jpWords.save(S.words, e.k, { q: qid || '', r: e.r, m: e.m, o: e.o || undefined, lv: LEVEL });   // o: the word list shows it too
    save();
    track(on ? 'word_remove' : 'word_add', { level: LEVEL, via: HOVER ? 'mouse' : 'touch' });
    app.querySelectorAll('.q-wchip, .q-w').forEach(function (c) { if (wordOf(c.getAttribute('data-k')) === e.k) c.classList.toggle('q-won', !on); });
    return !on;
  }
  // Clicks: a word (chip or in the sentence) → mouse: add/remove at once,
  // touch: open the sheet; the card's button adds/removes (the sheet closes
  // itself a moment after adding).
  function wordClick(el) {
    if (!HOVER) { if (tipFor === el && tip && !tip.hidden) hideTip(); else showTip(el); return; }
    loadWords().then(function () { toggleWord(el.getAttribute('data-k'), el.getAttribute('data-q') || (el.closest('.q-words') && el.closest('.q-words').getAttribute('data-q'))); showTip(el); });
  }
  function wordAdd(btn) {
    var box = btn.closest('.q-wtip'), added = toggleWord(btn.getAttribute('data-k'), box && box.getAttribute('data-q'));
    if (tipFor) showTip(tipFor);
    if (added && !HOVER) setTimeout(function () { if (tip && !tip.hidden && tip.getAttribute('data-k') === btn.getAttribute('data-k')) hideTip(); }, 700);
  }
  // The card waits until the pointer rests on a word (HOVER_WAIT ms), so
  // reading with the mouse over the sentence doesn't pop cards up (owner
  // 11-18). Once one is open, moving to the next word swaps it at once.
  var HOVER_WAIT = 600, hoverT = null;
  if (HOVER) {
    app.addEventListener('mouseover', function (e) {
      var el = e.target.closest && e.target.closest('.q-w, .q-wchip');
      if (!el) return;
      clearTimeout(hoverT);
      if (tip && !tip.hidden) { showTip(el); return; }
      hoverT = setTimeout(function () { showTip(el); }, HOVER_WAIT);
    });
    app.addEventListener('mouseout', function (e) { var el = e.target.closest && e.target.closest('.q-w, .q-wchip'); if (el && !(e.relatedTarget && tip && tip.contains(e.relatedTarget))) { clearTimeout(hoverT); hideTipSoon(); } });
  }
  window.addEventListener('scroll', function () { if (HOVER && tip && !tip.hidden) hideTip(); }, { passive: true });
  // A tap or click anywhere else closes the card.
  document.addEventListener('click', function (e) { if (tip && !tip.hidden && !e.target.closest('.q-wtip, .q-w, .q-wchip')) hideTip(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && tip && !tip.hidden) hideTip();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('q-w')) { e.preventDefault(); e.target.click(); }
  });
  function wordRow(k, done) {
    var x = S.words[k], q = x.q && Q[x.q];
    return '<li><div class="q-wb-w" lang="ja">' + (x.r ? '<ruby>' + esc(k) + '<rp>(</rp><rt>' + esc(x.r) + '</rt><rp>)</rp></ruby>' : esc(k)) + '</div>' +
      '<div class="q-wb-m">' + esc(x.m || '') + (q && (q.kj || q.full) ? '<div class="q-wb-ctx" lang="ja">' + (q.kj || q.full) + '</div>' : '') +
      (done ? '' : '<div class="q-wb-due">' + (jpWords.fresh(x) ? t('还没学', 'Not studied yet') : t('下次复习：', 'Next review: ') + whenDue(x)) + '</div>') + '</div>' +
      '<span class="q-wb-acts">' + (done ? '<button class="q-btn q-btn-sm" data-act="word-back" data-k="' + esc(k) + '">' + t('放回在学', 'Learn again') + '</button>'
        : '<button class="q-btn q-btn-sm" data-act="word-ok" data-k="' + esc(k) + '">' + t('✓ 掌握了', '✓ Know it') + '</button>') +
      '<button class="q-btn q-btn-sm" data-act="word-del" data-k="' + esc(k) + '">' + t('移除', 'Remove') + '</button></span></li>';
  }
  function wordList() {
    var F = unread(), L = learning(), M = mastered(), d = wordsDue().length;
    track('word_list', { level: LEVEL, n: F.length + L.length + M.length });
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button><span>' + t('生词本', 'Word list') + '</span><span></span></div>';
    if (!F.length && !L.length && !M.length) h += '<p class="q-muted">' + t('还是空的：答完题后，点句子下面的单词，再点“加入生词本”。', 'Empty: after answering, tap a word under the sentence, then “Add to word list”.') + '</p>';
    else {
      if (F.length + L.length) h += '<p><button class="q-btn q-btn-primary" data-act="word-study"' + (d + F.length ? '' : ' data-early="1"') + '>' + (d && F.length ? t('开始 · 复习 ' + d + ' 个，新学 ' + F.length + ' 个', 'Start · ' + d + ' to review, ' + F.length + ' new') : d ? t('开始复习 · ' + d + ' 个', 'Start reviewing · ' + d) : F.length ? t('开始学习 · ' + F.length + ' 个', 'Start studying · ' + F.length) : t('提前背', 'Study early')) + '</button></p>';
      if (F.length) h += '<h3 class="q-wb-h">' + t('还没学 ', 'Not studied yet ') + F.length + '</h3><ul class="q-wordbook">' + F.map(function (k) { return wordRow(k, false); }).join('') + '</ul>';
      h += '<h3 class="q-wb-h">' + t('在学 ', 'Learning ') + L.length + '</h3>' + (L.length ? '<ul class="q-wordbook">' + L.map(function (k) { return wordRow(k, false); }).join('') + '</ul>' : '<p class="q-muted">' + t('都掌握了。', 'All learned.') + '</p>');
      if (M.length) h += '<details class="q-wb-done"><summary class="q-wb-h">' + t('已掌握 ', 'Learned ') + M.length + '</summary><ul class="q-wordbook">' + M.map(function (k) { return wordRow(k, true); }).join('') + '</ul></details>';
    }
    app.innerHTML = '<div class="q-card">' + h + '</div>';
    toTop();
  }
  // 背单词: one card at a time; 忘了 puts the word back at the end of this round.
  var WS = null;
  function wordStudy(early) {
    var list = early ? learning().slice().sort(function (a, b) { return (S.words[a].due || 0) - (S.words[b].due || 0); }) : wordsDue().concat(unread());
    WS = { list: list.slice(0, 30), i: 0, flip: false, ok: 0, miss: 0, seen: {} };
    track('word_study', { level: LEVEL, n: WS.list.length, early: early ? 1 : 0 });
    wordCard();
  }
  // a speaker that says the word (the click is handled in settings-modal.js)
  function waBtn(k, r, sm) { return ' <button type="button" class="wa-btn' + (sm ? ' wa-sm' : '') + '" data-wa="' + esc(k) + '" data-war="' + esc(r || '') + '" data-wav="tip" aria-label="' + t('听读音', 'Hear it') + '" title="' + t('听读音', 'Hear it') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>'; }
  function wordCard() {
    var h = '<div class="q-top"><button class="q-link" data-act="word-list">‹ ' + t('生词本', 'Word list') + '</button><span>' + t('背单词', 'Study') + (WS.i < WS.list.length ? ' · ' + (WS.i + 1) + ' / ' + WS.list.length : '') + '</span><span></span></div>';
    if (WS.i >= WS.list.length) {
      h += '<div class="q-wcard"><p class="q-wcard-w">' + t('这一轮背完了', 'Round done') + '</p><p class="q-muted">' + t('记得 ' + WS.ok + ' · 忘了 ' + WS.miss, WS.ok + ' remembered · ' + WS.miss + ' forgotten') + '</p>' +
        '<p><button class="q-btn q-btn-primary" data-act="word-list">' + t('回生词本', 'Back to word list') + '</button></p></div>';
    } else {
      var k = WS.list[WS.i], x = S.words[k], q = x.q && Q[x.q];
      h += '<div class="q-wcard"><p class="q-wcard-w" lang="ja">' + (WS.flip && x.r ? '<ruby>' + esc(k) + '<rp>(</rp><rt>' + esc(x.r) + '</rt><rp>)</rp></ruby>' : esc(k)) + (WS.flip ? waBtn(k, x.r).replace('data-wav="tip"', 'data-wav="study"') : '') + '</p>';
      if (!WS.flip) h += '<p><button class="q-btn q-btn-primary q-btn-big" data-act="word-flip">' + t('看答案', 'Show answer') + '</button></p><p class="q-muted">' + t('先想想读音和意思', 'Recall the reading and meaning first') + '</p>';
      else h += '<p class="q-wcard-m">' + esc(x.m || '') + '</p>' + (q && (q.kj || q.full) ? '<p class="q-wb-ctx" lang="ja">' + (q.kj || q.full) + '</p>' : '') +
        '<div class="q-wcard-acts"><button class="q-btn" data-act="word-grade" data-k="0">' + t('忘了', 'Forgot') + '</button><button class="q-btn q-btn-primary" data-act="word-grade" data-k="1">' + t('记得', 'Remembered') + '</button><button class="q-btn" data-act="word-grade" data-k="2">' + t('太简单', 'Too easy') + '</button></div>';
      h += '</div>';
    }
    app.innerHTML = '<div class="q-card">' + h + '</div>';
  }
  function wordGrade(g) {
    var k = WS.list[WS.i], x = S.words[k], step = x.k || 0;
    if (g === 0) { WS.miss++; if (!WS.seen[k]) WS.list.push(k); WS.seen[k] = 1; setWord(k, { k: 0, due: Date.now() + WDAY }); }
    else if (g === 2 || step >= WIV.length) { WS.ok++; setWord(k, { ok: 1 }); }
    else { WS.ok++; setWord(k, { k: step + 1, due: Date.now() + WIV[step] * WDAY }); }
    track('word_grade', { g: g, level: LEVEL });
    WS.i++; WS.flip = false; wordCard();
  }

  // Icon + label; on narrow phones the label hides (CSS), so the name is also in aria-label/title.
  // ✎ 笔记 next to ☆ 收藏 (2026-11-24): the notes block at the foot of the
  // explanation got no clicks, so the entry sits where every reader looks. It
  // opens that block's editor (the notes script, notes.jpnotes.dev).
  // No 笔记 button on a build without the notes script (the collaborator's preview): it had nothing to open.
  var HAS_NOTES = !!document.querySelector('script[src*="/notes.js"]');
  function noteBtn(q) { return HAS_NOTES && /^[a-z0-9][a-z0-9-]{2,40}$/.test(q.id) ? '<button class="q-btn q-fav q-note" data-act="note" data-k="' + q.id + '" title="' + t('记笔记', 'Add a note') + '"><span aria-hidden="true">✎</span><span class="q-fav-l">' + t('笔记', 'Note') + '</span></button>' : ''; }
  // 考考朋友: share this one question; the link opens it on its own (#q=<id>).
  function quizShareBtn(q) {
    if (!window.jpShare || !/^[a-z0-9][a-z0-9-]{2,40}$/.test(q.id)) return '';
    var url = location.origin + (WRONG ? LESSON_BASE + LEVEL.toLowerCase() + '-practice/' : location.pathname) + '#q=' + q.id;
    return '<button class="q-btn q-fav q-qshare" data-jp-share="question" data-url="' + url + '" data-text="' + esc(t('这道 JLPT ' + LEVEL + ' 题你会吗？', 'Can you get this JLPT ' + LEVEL + ' question?')) + '" title="' + t('把这道题发给朋友', 'Send this question to a friend') + '"><span aria-hidden="true">↗</span><span class="q-fav-l">' + t('考考朋友', 'Quiz a friend') + '</span></button>';
  }
  // ─── 为什么错了 (2026-11-25) ───
  // 16 readers opened the note box under a miss in two days and none wrote;
  // one-tap marks (生词本, 已掌握, 其实是猜的) do get used. So a miss asks for
  // the reason in one tap, kept on the answer (S.answers[id][last].y; a mock
  // answer's .y), and offers a note started with it. Keys are stored and
  // synced: short, never renamed. Up to 5 per kind of question.
  var WHY_SLIP = ['slip', '粗心看错', 'Misread it'], WHY_GUESS = ['guess', '猜的', 'Guessed'];
  var WHY = {
    grammar: [['new', '这个语法没学过', 'Not learned yet'], ['mix', '和别的语法搞混了', 'Mixed it up with another'], ['conj', '接续/变形不会', 'Form / conjugation'], WHY_SLIP, WHY_GUESS],
    vocab: [['word', '不认识这个词', 'Didn’t know the word'], ['spell', '认识但读音或写法记错', 'Wrong reading / spelling'], ['syn', '近义词分不清', 'Similar words'], WHY_SLIP, WHY_GUESS],
    reading: [['word', '有词不认识', 'Unknown words'], ['sent', '没读懂句子', 'Lost in a sentence'], ['find', '没找到依据', 'Couldn’t find it in the text'], ['time', '时间不够', 'Out of time'], WHY_GUESS],
    listening: [['hear', '没听清', 'Didn’t catch it'], ['vocab', '听清了但有词不懂', 'Heard it, unknown word'], ['ask', '没抓住问的是什么', 'Missed the question'], ['mem', '记不住细节', 'Lost the details'], WHY_GUESS]
  };
  // Short names for the review list tags and the analysis, where kinds mix.
  var WHY_SHORT = { new: ['没学过', 'Not learned yet'], mix: ['语法搞混', 'Mixed up patterns'], conj: ['接续/变形', 'Form / conjugation'], slip: ['粗心', 'Misread'], guess: ['猜的', 'Guessed'],
    word: ['生词', 'Unknown words'], spell: ['读音/写法记错', 'Reading / spelling'], syn: ['近义词', 'Similar words'], sent: ['没读懂句子', 'Sentence not understood'], find: ['没找到依据', 'Couldn’t find it in the text'],
    time: ['时间不够', 'Out of time'], hear: ['没听清', 'Didn’t catch it'], vocab: ['听到生词', 'Unknown word heard'], ask: ['没抓住问题', 'Missed the question'], mem: ['记不住细节', 'Details'] };
  var WHY_GROUP = { moji: 'vocab', bunpou: 'grammar', dokkai: 'reading', choukai: 'listening' };
  function whyCat(q) { var ty = q && D && D.types && D.types[q.type]; return ty ? WHY_GROUP[ty.g] || null : null; }
  function whyLabel(q, y) { var r = (WHY[whyCat(q)] || []).filter(function (x) { return x[0] === y; })[0]; return r ? t(r[1], r[2]) : WHY_SHORT[y] ? t(WHY_SHORT[y][0], WHY_SHORT[y][1]) : ''; }
  function whyTag(y) { return y && WHY_SHORT[y] ? '<span class="q-ytag">' + t(WHY_SHORT[y][0], WHY_SHORT[y][1]) + '</span> ' : ''; }
  // The row under the verdict of a miss; y = the reason already picked (re-shown answers, mock review).
  function missWhy(q, y) {
    var cat = whyCat(q);
    if (!cat) return '';
    return '<div class="q-my' + (y ? ' q-my-done' : '') + '" data-q="' + q.id + '"><span class="q-my-k">' + (y ? t('错因', 'Why') : t('记录错因', 'Why you missed it')) + '</span>' +
      WHY[cat].map(function (r) { return '<button class="q-btn q-my-b" data-act="miss-why" data-k="' + r[0] + '" aria-pressed="' + (r[0] === y) + '">' + t(r[1], r[2]) + '</button>'; }).join('') +
      '<button class="q-link q-my-chg" data-act="miss-why-chg">' + t('改', 'Change') + '</button><div class="q-my-after"></div></div>';
  }
  // The answer record that a reason goes on: the last practice answer, or the
  // mock answer in the stored attempt (M.att may be a copy from before a sync).
  function whyRecord(id, make) {
    if (!MOCK) { var a = S.answers[id] || []; if (WQL) a = a.filter(function (x) { return !x.ok; }); return a.length ? a[a.length - 1] : null; }   // 错题本 shows the last miss
    if (!M || !M.att) return null;
    var att = (mstate(M.set.id).attempts || []).filter(function (x) { return x.start === M.att.start; })[0] || M.att;
    if (!att.answers[id] && make) att.answers[id] = { c: null };
    return att.answers[id] || null;
  }
  function missWhyPick(el) {
    var row = el.closest('.q-my'), id = row.getAttribute('data-q'), q = Q[id], y = el.getAttribute('data-k'), rec = whyRecord(id, true);
    if (!q || !rec) return;
    var prev = rec.y;
    rec.y = y;
    if (MOCK && M.att.answers[id] !== rec) M.att.answers[id] = rec;   // M.att a stale copy: keep the review in step
    save();
    track('miss_why', { y: y, type: q.type, level: LEVEL, id: id, re: prev ? 1 : 0 });
    row.querySelectorAll('.q-my-b').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); });
    row.classList.add('q-my-done');
    row.querySelector('.q-my-k').textContent = t('错因', 'Why');
    whyAfter(row, q, y, true);
  }
  // What follows a reason: the words to save (unknown word), the lesson
  // section (grammar), then a note started with the reason. act: just picked
  // (open the word lists and bring them into view), not re-shown.
  function whyAfter(row, q, y, act) {
    var box = row.querySelector('.q-my-after'), h = '';
    if (y === 'word' || y === 'vocab') {
      // Reading / listening words sit under the passage's last question or in the transcript.
      var card = row.closest('.q-card, .wq-b') || app, scope = q.passage || isCk(q) ? card : row.closest('.q-feedback') || card;
      var lists = [].slice.call(scope.querySelectorAll('.q-words'));
      if (lists.length) {
        h += '<p class="q-my-line q-muted">' + (HOVER ? t('生词已展开：点一下词加入生词本，鼠标停留看意思', 'Words opened: click one to add it to your word list, hover for its meaning') : t('生词已展开：点词看意思、加入生词本', 'Words opened: tap one for its meaning and to save it')) + '</p>';
        if (act) {
          lists.forEach(function (l) { for (var d = l; d && d !== card; d = d.parentNode) if (d.tagName === 'DETAILS') d.open = true; });
          setTimeout(function () { (scope.querySelector('.q-sent .q-w') || lists[0]).scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 30);
        }
      } else if (q.wd || q.wde) h += wordChips(q.wd, q.wde, q.id, t('生词', 'Words') + ' <span class="q-muted">' + t('点词加入生词本', 'tap to save') + '</span>');
    }
    if (y === 'new' || y === 'mix' || y === 'conj') {
      // No map from grammar points to the comparison guides yet, so the lesson only (its 辨析 part for mix).
      var refs = (q.refs || []).filter(function (r) { return !/#vocab$/.test(r) && D.refs && D.refs[r]; }).slice(0, 2);
      if (refs.length) h += '<p class="q-my-line">' + refs.map(function (r) { var p = D.refs[r]; return ICO_BOOK + (y === 'mix' ? t('回课文看辨析：', 'Compare in the lesson: ') : t('回课文看：', 'Read it in the lesson: ') ) + pointLink(p, esc(EN ? p.en : p.zh)); }).join('<br>') + '</p>';
    }
    // Only with the notes script (build.js NOTES_SRC) and one new enough to have compose().
    if (window.jpNotes && window.jpNotes.compose && /^[a-z0-9][a-z0-9-]{2,40}$/.test(q.id)) h += '<p class="q-my-line"><button class="q-btn q-btn-sm q-my-note" data-act="miss-note" data-k="' + y + '">✎ ' + t('记一句笔记', 'Add a note') + '</button></p>';
    box.innerHTML = h;
  }
  // The note: the question's block under the explanation, or (mock review,
  // which has none) one added under this row; its editor starts with the reason.
  function missNote(el) {
    var row = el.closest('.q-my'), id = row.getAttribute('data-q'), q = Q[id], y = el.getAttribute('data-k');
    var scope = row.closest('.q-feedback') || row.closest('.q-revcard') || app, nb = scope.querySelector('.jp-nt[data-nt="q:' + id + '"]');
    if (!nb) { nb = document.createElement('div'); nb.className = 'jp-nt'; nb.setAttribute('data-nt', 'q:' + id); nb.setAttribute('data-nt-miss', '1'); row.parentNode.insertBefore(nb, row.nextSibling); }
    track('miss_note', { y: y, type: q ? q.type : '', level: LEVEL, id: id });
    window.jpNotes.compose(nb, t('错因：', 'Why I missed it: ') + whyLabel(q, y) + t(' —— ', ' — '), 'why');
  }
  function favBtn(q) { var on = isFav(q.id), l = on ? t('已收藏', 'Saved') : t('收藏', 'Save'); return '<button class="q-btn q-fav" data-act="fav" data-k="' + q.id + '" aria-pressed="' + on + '" aria-label="' + t('收藏', 'Save') + '" title="' + l + '"><span aria-hidden="true">' + (on ? '★' : '☆') + '</span><span class="q-fav-l">' + l + '</span></button>'; }

  // Accuracy over the last RECENT answers to questions matching `pick`.
  function accuracy(pick) {
    var xs = [];
    ALL.forEach(function (q) { if (onLevel(q) && pick(q)) (S.answers[q.id] || []).forEach(function (a) { xs.push(a); }); });
    xs.sort(function (a, b) { return b.t - a.t; });
    xs = xs.slice(0, RECENT);
    if (!xs.length) return null;
    var ok = xs.filter(function (a) { return a.ok && !a.g; }).length;
    return { pct: Math.round(ok * 100 / xs.length), n: xs.length, g: xs.filter(function (a) { return a.ok && a.g; }).length };
  }

  // Answers given today to this page's questions (S.days counts every level and page together).
  function todayHere() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    var t0 = d.getTime() / 1000, n = 0;
    ALL.forEach(function (q) { (S.answers[q.id] || []).forEach(function (a) { if (a.t >= t0) n++; }); });
    return n;
  }

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  // Order a set: questions on one passage stay together and in passage order
  // (all of them, even if only one was picked); the rest is shuffled, keeping
  // two questions on the same grammar point apart where possible.
  function arrange(list) {
    var pool = WRONG ? ALL.filter(function (q) { return list.indexOf(q) >= 0; }) : ALL;   // 错题本: only what was missed, not the passage's other questions
    var units = [], seenP = {};
    list.forEach(function (q) {
      if (!q.passage) units.push([q]);
      else if (!seenP[q.passage]) { seenP[q.passage] = 1; units.push(pool.filter(function (x) { return x.passage === q.passage; })); }
    });
    shuffle(units);
    var out = [], key = function (u) { return u.length === 1 && u[0].refs ? u[0].refs[0] : null; };
    while (units.length) {
      var prev = out.length ? out[out.length - 1] : null, i = 0;
      while (i < units.length && prev && key(units[i]) && key(units[i]) === key(prev)) i++;
      out.push(units.splice(i < units.length ? i : 0, 1)[0]);
    }
    return [].concat.apply([], out);
  }
  // Unseen first (in lesson order), then the ones seen longest ago.
  function freshFirst(list) {
    var unseen = list.filter(function (q) { return !seen(q.id); });
    var old = list.filter(function (q) { return seen(q.id); }).sort(function (a, b) { return lastT(a.id) - lastT(b.id); });
    return unseen.concat(old);
  }

  // 今日练习: due reviews, then the weakest types, then new questions.
  // Whether today's set mixes in due review questions: the reader's choice per
  // page, by default yes except on reading pages, where a review brings back a
  // whole passage the reader has already read (feedback 2026-11-17).
  function revKey() { return 'revMix_' + (D.page || 'all'); }
  function mixReview() { var p = S.prefs[revKey()]; return p == null ? D.page !== 'reading' : !!p; }
  function daily(n) {
    // A passage brings all of its questions, so it counts as that many, and a
    // set has at most one — the rest stays single questions. A recording with
    // several questions (統合理解, `passage` = its id) is the same, one per set.
    var pick = [], has = {}, size = 0, one = {}, texts = {}, perType = {};
    // No question type takes more than 30% of the set — otherwise a weak type
    // (due misses + the weak-type boost) fills the whole set and feeds itself.
    var typeCap = Math.max(2, Math.ceil(n * 0.3));
    function cost(q) { return ALL.filter(function (x) { return x.passage === q.passage; }).length; }
    function add(q) {
      if (has[q.id]) return false;
      if (!q.passage && (perType[q.type] || 0) >= typeCap) return false;
      if (q.passage) {
        // A mixed set has one passage of each kind; a reading-only set fills up with them.
        var u = isCk(q) ? 'ck' : 'text', inSet = D.page === 'reading' ? texts[q.passage] : one[u] === q.passage;
        if (!inSet && ((D.page !== 'reading' && one[u]) || size + cost(q) > n)) return false;
        if (!inSet) { one[u] = q.passage; texts[q.passage] = 1; size += cost(q); }
      } else if (size >= n) return false;
      else size++;
      has[q.id] = 1; pick.push(q); perType[q.type] = (perType[q.type] || 0) + 1; return true;
    }
    if (mixReview()) due().sort(function (a, b) { return S.review[a.id].due - S.review[b.id].due; }).slice(0, Math.ceil(n * 0.4)).forEach(add);
    var weak = Object.keys(D.types).map(function (k) { return { k: k, a: accuracy(function (q) { return q.type === k; }) }; })
      .filter(function (x) { return x.a; }).sort(function (a, b) { return a.a.pct - b.a.pct; }).slice(0, 2);
    var cap = size + Math.ceil(n * 0.25);
    weak.forEach(function (w) {
      ALL.filter(function (q) { return onLevel(q) && q.type === w.k && !seen(q.id); }).forEach(function (q) { if (size < cap) add(q); });
    });
    // Then new questions taken in turn: vocabulary, grammar (single questions,
    // in lesson order), one passage — 文章の文法 or reading, at random — and listening.
    var queues = [
      // vocabulary has no natural order: unseen ones at random, then the oldest
      shuffle(ALL.filter(function (q) { return onLevel(q) && !q.passage && groupOf(q) === 'moji' && !seen(q.id); })).concat(freshFirst(ALL.filter(function (q) { return onLevel(q) && !q.passage && groupOf(q) === 'moji' && seen(q.id); }))),
      freshFirst(ALL.filter(function (q) { return onLevel(q) && !q.passage && groupOf(q) === 'bunpou'; })),
      shuffle(ALL.filter(function (q) { return q.passage && !isCk(q) && !seen(q.id); })).concat(D.page === 'reading' ? freshFirst(ALL.filter(function (q) { return q.passage && seen(q.id); })) : []),
      shuffle(ALL.filter(function (q) { return onLevel(q) && isCk(q) && !seen(q.id); })).concat(freshFirst(ALL.filter(function (q) { return onLevel(q) && isCk(q) && seen(q.id); }))),
    ];
    for (var k = 0; size < n && queues.some(function (x) { return x.length; }); k++) {
      var qu = queues[k % queues.length];
      while (qu.length && !add(qu.shift())) {}
    }
    return lightFirst(arrange(pick));
  }
  // A set opens with two short questions, not a recording or a passage: most
  // sets left unanswered were left on a listening or reading first question
  // (GA quiz_quit, 2026-11-23: 56% at question 1, half of them listening / reading).
  // Passage / recording groups stay whole; listening-only and reading-only sets as they are.
  function lightFirst(list) {
    var units = [];
    list.forEach(function (q) { var u = units[units.length - 1]; if (q.passage && u && u[0].passage === q.passage) u.push(q); else units.push([q]); });
    var light = function (u) { return !u[0].passage && !isCk(u[0]); }, front = [];
    for (var i = 0; i < units.length && front.length < 2; i++) if (light(units[i])) front.push(units.splice(i--, 1)[0]);
    return [].concat.apply([], front.concat(units));
  }
  // The last few new questions of a type / lesson make a short set of their
  // own instead of being padded with old ones; once none are new, the oldest.
  function subset(pickFn, n) {
    var list = freshFirst(ALL.filter(pickFn)), fresh = list.filter(function (q) { return !seen(q.id); }).length;
    return arrange(list.slice(0, fresh && fresh < n ? fresh : n));
  }

  // ─── Recording an answer ───
  // Onto the list of misses, or back to its start: due then. What is counted for 错题本 stays.
  function again(id, due) {
    var o = S.review[id] || {}, r = S.review[id] = { lv: 0, due: due, src: 'bank' };
    ['m', 'p', 'w'].forEach(function (k) { if (o[k] != null) r[k] = o[k]; });
  }
  function record(q, choice, guess, ms) {
    var ok = choice === q.answer, n = now();
    var a = S.answers[q.id] || (S.answers[q.id] = []);
    a.push({ t: n, c: choice, ok: ok, ms: ms, g: guess, rev: q.rev });
    var cut = a.length > KEEP_ANSWERS ? a.splice(0, a.length - KEEP_ANSWERS) : [], full = cut.length > 0;
    S.days[today()] = (S.days[today()] || 0) + 1;
    var r = S.review[q.id];
    if (!ok) again(q.id, n);
    else if (guess) again(q.id, n + DAY);
    else if (r && r.due <= n) {
      r.lv++;
      if (r.lv >= REVIEW_DAYS.length) delete S.review[q.id];
      else r.due = n + REVIEW_DAYS[r.lv] * DAY;
    }
    // Only the last answers are kept, but 错题本 goes on counting (aileen, 2026-12-24): m = the misses no longer among
    // them (p: there were more before this was counted), w = the last wrong pick once no kept answer has it.
    r = S.review[q.id];
    if (r) {
      if (r.m == null && a.length >= KEEP_ANSWERS) { r.m = 0; if (full) r.p = 1; }
      cut.forEach(function (x) { if (!x.ok) { r.m++; r.w = { c: x.c, t: x.t }; if (x.y) r.w.y = x.y; } });
      if (r.w && a.some(function (x) { return !x.ok; })) delete r.w;
    }
    // id + choice (1-based, published option order) give per-question accuracy
    // and the distractor readers pick — register both as GA custom dimensions.
    track('quiz_answer', { id: q.id, choice: String(choice + 1), level: LEVEL, type: q.type, ok: ok, guess: guess, ms: ms < 10000 ? '<10s' : ms < 30000 ? '10-30s' : ms < 60000 ? '30-60s' : '60s+' });
    return ok;
  }

  // GA user properties (read by the sender in build.js): the level last
  // practised and the current streak, as a band. Nothing else.
  function upSummary() {
    if (MOCK || CARDS || WRONG || !LEVEL) return;
    try { var k = streak(); localStorage.setItem('jp_up', JSON.stringify({ lv: LEVEL, sk: k === 0 ? '0' : k === 1 ? '1' : k <= 3 ? '2-3' : k <= 7 ? '4-7' : '8+' })); } catch (e) {}
  }
  // A set left before its last question: where, and how (back / discard / leave).
  var quitSent = '';
  function quit(how) {
    var s = S.session;
    if (MOCK || CARDS || !s || !s.ids || s.i >= s.ids.length || (s.level || LEVEL) !== LEVEL) return;
    var key = s.ids[0] + ':' + s.res.length;
    if (quitSent === key) return;
    quitSent = key;
    var q = Q[s.ids[s.i]];
    track('quiz_quit', { kind: s.kind, level: LEVEL, pos: s.res.length, size: s.ids.length, type: q ? q.type : '', how: how });
  }
  window.addEventListener('pagehide', function () { if (WRONG && WQL) wqPos(); else if (!AT_HOME && !MOCK && !CARDS) quit('leave'); });

  // ─── Hooks for an outside script (experiments; window.jpQuizHooks) ───
  // hook(name, html) → the hook's html if it returns a string, else html unchanged.
  var HOOK_API = {
    level: LEVEL,
    state: function () { return S; },
    start: function (kind, k) { startKind(kind, k); },
    track: function (n, p) { track(n, p); },
    t: function (zh, en) { return t(zh, en); },
    streak: function () { return streak(); },
    setSize: function () { return setSize(); },
    // What an outside script may know about a question: type, section group
    // (moji / bunpou / dokkai / choukai), passage id, listening or not.
    question: function (id) { var q = Q[id]; return q ? { type: q.type, group: groupOf(q), passage: q.passage || null, ck: isCk(q) } : null; },
    due: function () { return due().length; },
    hasListening: function () { return ALL.some(function (q) { return onLevel(q) && isCk(q); }); },
    // Questions answered today (all, or only listening ones with 'ck').
    todayAnswers: function (what) {
      var d0 = new Date(); d0.setHours(0, 0, 0, 0); var from = d0.getTime(), n = 0;
      Object.keys(S.answers).forEach(function (id) {
        var q = Q[id]; if (!q || (what === 'ck' && !isCk(q))) return;
        S.answers[id].forEach(function (a) { if (a.t >= from) n++; });
      });
      return n;
    }
  };
  // jpQuizHooks.setOrder(kind, ids, api) → the same ids in another order, for a
  // new set (experiments). Anything else — a missing, extra or repeated id — is
  // ignored and the set keeps its own order.
  function orderHook(kind, list) {
    var H = window.jpQuizHooks, f = H && H.setOrder;
    if (typeof f !== 'function') return list;
    try {
      var ids = f(kind, list.map(function (q) { return q.id; }), HOOK_API), by = {}, out = [];
      if (!ids || ids.length !== list.length) return list;
      list.forEach(function (q) { by[q.id] = q; });
      for (var i = 0; i < ids.length; i++) { if (!by[ids[i]]) return list; out.push(by[ids[i]]); delete by[ids[i]]; }
      return out;
    } catch (e) { return list; }
  }
  function hook(name, html) {
    var H = window.jpQuizHooks, f = H && H[name];
    if (typeof f !== 'function') return html;
    try { var r = f(html, HOOK_API); return typeof r === 'string' ? r : html; } catch (e) { return html; }
  }

  // ─── Home ───
  function streak() {
    var n = 0, d = new Date();
    if (!S.days[today()]) d.setDate(d.getDate() - 1);   // today not started yet doesn't break it
    for (;;) {
      var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      if (!S.days[k]) return n;
      n++; d.setDate(d.getDate() - 1);
    }
  }
  function bar(a) {
    // Nothing answered yet: an empty bar on the same line, so rows stay one line and aligned.
    if (!a) return '<span class="q-acc q-acc-none"><span class="q-bar"></span><span class="q-pct">—</span></span>';
    // The % is the last RECENT answers, not all of them — say so, or it reads as overall accuracy.
    return '<span class="q-acc' + (a.pct < 60 ? ' q-acc-low' : '') + '" title="' + t('最近 ' + a.n + ' 次作答的正确率', 'Accuracy over the last ' + a.n + ' answers') + '"><small class="q-acc-n">' + t('近 ' + a.n + ' 题', 'last ' + a.n) + '</small><span class="q-bar"><span style="width:' + a.pct + '%"></span></span><span class="q-pct">' + a.pct + '%</span></span>';
  }
  // A row of 按题型练: the bar is how much of the type is done (as on /progress/), the % beside it the recent accuracy.
  function typeProg(done, n, acc) {
    return '<span class="q-prog"><span class="q-prog-acc' + (acc && acc.pct < 60 ? ' q-acc-low' : '') + '"' + (acc ? ' title="' + t('最近 ' + acc.n + ' 次作答的正确率', 'Accuracy over the last ' + acc.n + ' answers') + '"' : '') + '>' + (acc ? t('<small>正确率 </small>' + acc.pct + '%', acc.pct + '%<small> right</small>') : '') + '</span>' +
      '<span class="q-bar"><span style="width:' + (done ? Math.max(3, Math.round(done * 100 / n)) : 0) + '%"></span></span><span class="q-muted q-row-n">' + done + ' / ' + n + '</span></span>';
  }
  // Phones: the sticky 下一题 sits over whatever follows the options, which is
  // the verdict (the right answer). Scroll just far enough to clear it. (The AI
  // row now sits near the end of the feedback, so it is not what we keep in view.)
  function keepAiInView() {
    if (window.innerWidth > 760) return;
    var fb = root().querySelector('.q-feedback'), next = fb && fb.querySelector('.q-next');
    var last = fb && fb.querySelector('.q-verdict');
    if (!next || !last) return;
    var gap = last.getBoundingClientRect().bottom + 12 - next.getBoundingClientRect().top;
    if (gap > 0) window.scrollBy({ top: gap, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  // Set size: the reader's choice, else 5 (A/B size, launched 2026-11-27: with
  // 5 instead of 10, finished a set 41 % → 57 %, returning 19 % → 31 %).
  function setSize() { return S.prefs.size || 5; }
  var EXAM_DAY = '2026-12-06';
  function rushLine() {
    var lv = String(LEVEL || '').toLowerCase();
    if (!/^n[1-5]$/.test(lv)) return '';
    var d = Math.round((Date.parse(EXAM_DAY + 'T00:00:00+09:00') - Date.parse(today() + 'T00:00:00+09:00')) / 86400e3);
    if (d < 0) return '';
    var base = EN ? '/' : '/zh/', b = [];
    b.push('<a class="q-btn" href="' + base + lv + '-mock-test/" data-rush="mock">' + t('限时模考', 'Timed mock test') + '</a>');
    if (ALL.some(isCk)) b.push('<a class="q-btn" href="' + base + lv + '-listening/" data-rush="listen">' + t('听力专练', 'Listening practice') + '</a>');
    var head = d === 0 ? t('今天就是 JLPT，加油！', 'JLPT is today — good luck!') : t('距离 12 月 6 日 JLPT 还有 ' + d + ' 天', d + (d === 1 ? ' day' : ' days') + ' to the JLPT on December 6');
    return '<div class="q-rush"><b>' + head + '</b>' + (d > 0 ? '<span class="q-rush-sub">' + t('最后几天：先把上面的错题清掉，再做一次限时模考、练练听力：', 'In the last days: clear the reviews above, sit a timed mock, practise listening:') + '</span><div class="q-rush-b">' + b.join('') + '</div>' : '') + '</div>';
  }
  app.addEventListener('click', function (e) { var r = e.target.closest('[data-rush]'); if (r) track('exam_rush_click', { to: r.getAttribute('data-rush'), level: LEVEL }); }, true);
  function home() {
    if (WRONG) return wqBack();
    view(true);
    if (FROM) { FROM = null; markFrom(); }
    use(ownSet());
    if (history.state && history.state.jpq && D && app._booted) history.replaceState(null, '', location.pathname + location.search);
    var size = setSize();
    var h = '';
    // A set belongs to the page it was started on (ids can be on two levels' pages).
    trimSession();
    var resumable = S.session && (S.session.level || LEVEL) === LEVEL && S.session.ids.every(function (id) { return Q[id]; }) && T.begun(S.session);
    var wait0 = !resumable && waiting(), PR = T.practice(S, LEVEL, HERE.split(':')[1], resumable ? S.session : wait0);   // the same states as on the home page
    // Overall progress: questions seen at least once, and recent accuracy (same window as the per-type bars).
    var LV = ALL.filter(onLevel), done = LV.filter(function (q) { return seen(q.id); }).length, all = accuracy(function () { return true; });
    // The header (2026-12-18, aileen's layout — looks only, the same figures and actions as before):
    // what has been done (four figures over the bar), today's two things side by side, the challenges
    // as two small entries. 同步到其他设备 sits at the right of the page title (headSync).
    var td = Math.min(S.days[today()] || 0, todayHere()), sk = streak();
    headSync(!!done && !signedIn() && !!window.jpnotesOpenSettings);
    if (done || td || sk) {
      var ovNum = function (k, v, n) { return '<div><dt>' + k + '</dt><dd>' + v + (n ? ' <small>' + n + '</small>' : '') + '</dd></div>'; };
      h += '<section class="q-ov"><div class="q-ov-h"><h2>' + t('学习概览', 'Overview') + '</h2>' +
        (done ? '<span class="q-ov-acts"><button class="q-link" data-act="done-list">' + t('做过的题 ›', 'Answered questions ›') + '</button><button class="q-link" data-act="analysis">' + t('做题分析 ›', 'Analysis ›') + '</button></span>' : '') + '</div>' +
        '<dl class="q-ov-nums">' +
        ovNum(t('总进度', 'Progress'), '<b>' + done + '</b> / ' + LV.length, Math.round(done * 100 / LV.length) + '%') +
        ovNum(t('最近正确率', 'Accuracy'), all ? '<b>' + all.pct + '</b>%' : '<b>—</b>', all && all.g ? t('猜对 ' + all.g + ' 题不算', all.g + ' guessed, not counted') : '') +
        ovNum(t('今日做题', 'Answered today'), '<b>' + td + '</b>' + t(' 题', '')) +
        ovNum(t('连续学习', 'Streak'), '<b>' + sk + '</b>' + t(' 天', sk === 1 ? ' day' : ' days')) +
        '</dl><div class="q-total-bar"><span style="width:' + (done * 100 / LV.length) + '%"></span></div></section>';
    }
    // The listening page (/n5-listening/) has only listening questions: say so, so
    // its daily set isn't taken for the mixed one on the practice page.
    var onlyCk = ALL.length && ALL.every(isCk), only = onlyCk ? 'listening' : D.page;
    var ONLY = {
      listening: t('今日听力练习', 'Today’s listening'),
      reading: t('今日阅读练习', 'Today’s reading'),
      vocabulary: t('今日词汇练习', 'Today’s vocabulary'),
      grammar: t('今日语法练习', 'Today’s grammar'),
    };
    // One main action (2026-11-23 tidy-up): an unfinished set → "continue" is the
    // button and a new set is a quiet link; else today's set. Set size and
    // "mix in reviews" live behind a small ⚙ instead of on the page.
    var settings = '<details class="q-set"><summary aria-label="' + t('设置', 'Settings') + '">⚙ ' + t('设置', 'Settings') + '</summary><div class="q-set-box">' +
      '<label class="q-size" title="' + t('今日练习和按题型练都按这个数', 'For daily sets and practice by type') + '">' + t('每组', 'Set') + ' <select data-act="size" aria-label="' + t('每组题数', 'Questions per set') + '">' + [5, 10, 20, 50].map(function (n) { return '<option' + (n === size ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' + t(' 题', '') + '</label>' +
      '<label class="q-size q-revmix" title="' + t('勾上：到期的错题会混进今日练习；不勾：今日练习只出新题，错题单独复习', 'On: missed questions due for review are mixed into today’s set. Off: only new questions; review the missed ones on their own') + '"><input type="checkbox" data-act="revmix"' + (mixReview() ? ' checked' : '') + '> ' + t('今日练习混入错题', 'Mix reviews into today’s set') + '</label></div></details>';
    // One card, the same on every practice page: what is next, how many, about how long, the button.
    // Minutes a question with its explanation (a guess, not measured): a passage takes longest.
    var MIN = { vocabulary: .6, grammar: .8, listening: 1, reading: /^N[45]$/.test(LEVEL) ? 2 : 3 };
    var count = resumable ? S.session.ids.length - S.session.i : wait0 ? wait0.ids.length : size, done0 = PR.st === 'done';
    var info = resumable
      ? t('还剩 ' + count + ' 题', count + ' left') + ' · <button class="q-link" data-act="daily">' + t('新开一组', 'Start a new set') + '</button>'
      : done0 ? (PR.other ? t('今天的练习已完成', 'Done for today') : t('今天已完成 <b>' + PR.n + '</b> 道题', '<b>' + PR.n + '</b> question' + (PR.n === 1 ? '' : 's') + ' done today'))
      : t(count + ' 题 · 约 ' + Math.ceil(count * (MIN[only] || 1)) + ' 分钟', count + ' questions · about ' + Math.ceil(count * (MIN[only] || 1)) + ' min');
    var dayCard = '<div class="q-task q-day"><div class="q-day-t"><strong>' + (resumable ? t('上次的练习', 'Your last set') : only ? ONLY[only] : t('今日练习', 'Today’s practice')) +
      '</strong><div class="q-muted">' + info + '</div></div>' + settings +
      '<button class="q-btn' + (done0 ? ' q-rev-go' : ' q-btn-primary') + '" data-act="' + (resumable || wait0 ? 'resume' : 'daily') + '">' +
      (resumable ? t('继续练习', 'Continue') : done0 ? t('再来一组', 'Another set') : t('开始练习', 'Start practice')) + ' →</button></div>';
    // Next to it the misses (homeRev). What is only the reader's own keeping stays one quiet line below.
    var fv = favs().length, mfv = mockFavs(LEVEL.toLowerCase() + '-m').length, wn = myWords().length, sv = [], revCard = homeRev();
    if (fv) sv.push('<button class="q-link" data-act="fav-list">' + t('收藏 ' + fv + ' 题', fv + ' saved') + '</button>');
    if (mfv) sv.push('<a href="' + location.pathname.replace(/-(practice|listening|reading|vocabulary|grammar)\/$/, '-mock-test/') + '">' + t('模拟题收藏 ' + mfv, mfv + ' saved in mock tests') + '</a>');
    if (wn) sv.push('<button class="q-link" data-act="word-list">' + t('生词本 ' + wn + ' 个', wn + ' saved words') + '</button>');
    h += '<section class="q-tasks' + (revCard ? '' : ' q-tasks-1') + '"><h2>' + (revCard ? t('练习与错题', 'Practice and missed questions') : t('今日任务', 'Today')) + '</h2>' + dayCard + revCard + (sv.length ? '<p class="q-task-sv">' + sv.join(' · ') + '</p>' : '') + '</section>';
    // The exam-week countdown goes under the main button (2026-12-01: above it, it pushed
    // 今日练习 to the bottom of a phone screen).
    var rush = rushLine();
    if (rush) h += rush;
    var audLv = (location.pathname.match(/^\/(?:zh\/)?(n[1-5])-/) || [])[1];
    // On the mixed page only: the listening / reading / vocabulary pages keep to their own list.
    // Daily challenge and 60-second sprint, one quiet line (A/B game, launched 2026-11-24: returning readers 48 % → 65 %).
    if (audLv && !only) {
      var gmBase = (EN ? '/' : '/zh/') + audLv + '-practice/', gmDone = chalGet(jstDay()), gmBest = spBest();
      h += '<nav class="q-gm" aria-label="' + t('挑战', 'Challenges') + '"><span class="q-gm-k">' + t('挑战', 'Challenges') + '</span>' +
        '<a href="' + gmBase + '?play=chal" data-gm="chal"><b>' + t('今日挑战', 'Daily challenge') + '</b><small>' + t('每天 5 题，人人同一组', '5 a day, the same for everyone') + '</small>' +
          (gmDone ? '<i>' + t('今天已完成 ', 'Done today ') + gmDone.reduce(function (a, b) { return a + b; }, 0) + '/' + gmDone.length + '</i>' : '') + '</a>' +
        '<a href="' + gmBase + '?play=speed" data-gm="speed"><b>' + t('60 秒速答', '60-second sprint') + '</b><small>' + t('汉字读音和写法', 'Kanji reading and writing') + '</small>' +
          (gmBest ? '<i>' + t('最好 ' + gmBest + ' 题', 'Best: ' + gmBest) + '</i>' : '') + '</a></nav>';
    }
    Object.keys(D.groups).forEach(function (g) {
      var keys = Object.keys(D.types).filter(function (k) { return D.types[k].g === g; });
      if (!keys.length) return;
      h += '<section class="q-sec q-types"><h2>' + (only ? t('按题型练习', 'Practise by type') +
        // once there is progress, the bar at the top says this
        (done ? '' : '<small class="q-muted q-types-n">' + t('已做 ', 'Done ') + '0 / ' + LV.length + '</small>') : esc(bi(D.groups[g])) + ' <small class="q-muted">' + esc(D.groups[g].ja) + '</small>') + '</h2><ul class="q-rows">';
      keys.forEach(function (k) {
        var list = ALL.filter(function (q) { return onLevel(q) && q.type === k; });
        if (!list.length) return;
        var done = list.filter(function (q) { return seen(q.id); }).length;
        h += '<li><button class="q-row" data-act="type" data-k="' + k + '"><span class="q-row-name">' + esc(bi(D.types[k])) + ' <small>' + esc(D.types[k].ja) + '</small></span>' +
          typeProg(done, list.length, done ? accuracy(function (q) { return q.type === k; }) : null) + '</button></li>';
      });
      h += '</ul></section>';
    });
    var pre = ALL.filter(function (q) { return q.pre; });
    if (pre.length) {
      var lv = pre[0].pre, pdone = pre.filter(function (q) { return seen(q.id); }).length;
      h += '<section class="q-sec"><h2>' + t(lv + ' 预习', lv + ' preview') + '</h2><p class="q-muted">' +
        t('这几课在 ' + LEVEL + ' 阶段教了 ' + lv + ' 的语法（条件形、可能形、推测……）。它们的 ' + pre.length + ' 道题不算进上面的进度和做题分析，按课练习时照常出现。',
          'Some ' + LEVEL + ' lessons teach ' + lv + ' grammar early (conditionals, potential, そうだ/ようだ …). Their ' + pre.length + ' questions are left out of the progress and analysis above, and still come up when you practise by lesson.') +
        '</p><button class="q-btn" data-act="pre">' + t('练 ' + lv + ' 预习题', 'Practise the ' + lv + ' preview questions') + ' <span class="q-muted">' + pdone + '/' + pre.length + '</span></button></section>';
    }
    // Export / import / clear live in the account dialog (site/sync.js).
    app.innerHTML = hook('practiceHome', h);
  }

  // The card about misses, of every level (aileen, 2026-12-24: Phase 5.2.1). Two numbers that are never mixed: what is
  // due — that leads into a review of exactly those — and all that were ever missed (错题本). Until then this card was
  // called 今日复习 and showed the whole list when nothing was due. Which questions still exist is told by an index
  // (today.js): until it is here the card is an empty shape of the same height.
  function homeRev() {
    if (!Object.keys(S.review).length) return '';
    var ix = app.getAttribute('data-ids'), all = T.missed(S).length, d = T.has() ? T.due(S).q.length : 0, wq = LESSON_BASE + 'wrong-questions/';
    var box = function (title, info, act, cls) { return '<div class="q-task q-rev' + (cls || '') + '"><div class="q-day-t"><strong>' + title + '</strong><div class="q-muted">' + info + '</div></div>' + act + '</div>'; };
    if (!T.has()) {
      if (!homeRev.on) { homeRev.on = 1; T.load(ix, null).then(homeRevIn, homeRevIn); }
      return homeRev.on === 1 ? box('&nbsp;', '&nbsp;', '', ' q-rev-wait') : box(t('错题本', 'Missed questions'), t('没有载入成功', 'Couldn’t load'), '<button class="q-btn q-rev-go" data-act="rev-retry">' + t('重试', 'Try again') + '</button>');
    }
    if (!all) return '';
    var n = t('错题本 · <b>' + all + '</b> 道', '<b>' + all + '</b> missed question' + (all === 1 ? '' : 's') + ' in all');
    if (!d) return box(t('错题本', 'Missed questions'), t('共 <b>' + all + '</b> 道，目前没有到期要复习的', '<b>' + all + '</b> in all, none due for review now'), '<a class="q-btn q-rev-go" href="' + wq + '">' + t('查看错题本', 'Open the list') + ' →</a>');
    var min = T.mins(0, 0, Math.min(d, T.CAP.q));
    return box(t('待复习错题 <b>' + d + '</b> 道', '<b>' + d + '</b> missed question' + (d === 1 ? '' : 's') + ' to review'), t('全部级别 · 约 ' + min + ' 分钟', 'All levels · about ' + min + ' min') + ' · <a href="' + wq + '">' + n + ' ›</a>',
      '<a class="q-btn q-rev-go" data-rev="' + d + '" href="' + LESSON_BASE + T.href('q', location.pathname.split('/').slice(-2)[0]) + '">' + t('开始复习', 'Start the review') + ' →</a>');
  }
  function homeRevIn() {
    homeRev.on = T.has() ? 1 : 2;
    var c = AT_HOME && app.querySelector('.q-rev'); if (!c) return;
    var h = homeRev(); if (h) c.outerHTML = h; else { c.parentNode.classList.add('q-tasks-1'); c.remove(); }
  }

  // ─── Analysis: level, weak types and grammar points (all computed here) ───
  // Answers to questions matching `pick`, newest first, at most `max`.
  function answersOf(pick, max) {
    var xs = [];
    ALL.forEach(function (q) { if (onLevel(q) && pick(q)) (S.answers[q.id] || []).forEach(function (a) { xs.push(a); }); });
    xs.sort(function (a, b) { return b.t - a.t; });
    return max ? xs.slice(0, max) : xs;
  }
  function stats(xs) {
    if (!xs.length) return null;
    var ok = 0, idk = 0, g = 0;
    xs.forEach(function (a) { if (a.ok && !a.g) ok++; if (a.c == null) idk++; if (a.g) g++; });
    return { n: xs.length, pct: Math.round(ok * 100 / xs.length), idk: idk, g: g };
  }
  function median(ns) { ns = ns.slice().sort(function (a, b) { return a - b; }); return ns.length ? ns[Math.floor(ns.length / 2)] : 0; }
  // Grammar points (lesson sections) whose questions the reader hasn't got:
  // the latest answer is wrong, "don't know" or a guess.
  function weakRefs() {
    var by = {};
    ALL.forEach(function (q) {
      var a = S.answers[q.id];
      if (!a || !a.length || !onLevel(q)) return;
      (q.refs || []).filter(function (r) { return !/#vocab$/.test(r) && D.refs[r]; }).slice(0, 1).forEach(function (r) {
        var x = by[r] || (by[r] = { ref: r, n: 0, miss: 0 }), last = a[a.length - 1];
        x.n++; if (!last.ok || last.g) x.miss++;
      });
    });
    return Object.keys(by).map(function (k) { return by[k]; }).filter(function (x) { return x.miss > 0 && x.n >= 2; })
      .sort(function (a, b) { return b.miss / b.n - a.miss / a.n || b.miss - a.miss; }).slice(0, 10);
  }
  // Grammar points the reader marked "got it" (lesson pages / past-test lists:
  // jp_grammar_checks 'g:lessonNN#K' = +ms when ticked) but answered wrong,
  // "don't know" or by guessing after that moment.
  function masteredSlips() {
    var c = {}; try { c = JSON.parse(localStorage.getItem('jp_grammar_checks')) || {}; } catch (e) {}
    var by = {};
    ALL.forEach(function (q) {
      var a = S.answers[q.id];
      if (!a || !a.length) return;
      var r = (q.refs || []).filter(function (x) { return !/#vocab$/.test(x) && D.refs[x]; })[0], since = r && c['g:' + r];
      if (!(since > 0)) return;
      a.forEach(function (x) {
        if (x.t * 1000 < since || (x.ok && !x.g)) return;   // answer t is in seconds, the tick in ms
        var e = by[r] || (by[r] = { ref: r, miss: 0, qs: {} });
        e.miss++; e.qs[q.id] = 1;
      });
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.miss - a.miss; }).slice(0, 10);
  }
  // 你的错因: the reasons picked for the last WHY_RECENT misses (wrong or 不会),
  // per reason how many and on which questions. null below 5 picked.
  var WHY_RECENT = 100;
  function whyStats() {
    var xs = [];
    ALL.forEach(function (q) { if (onLevel(q)) (S.answers[q.id] || []).forEach(function (a) { if (!a.ok) xs.push({ q: q, a: a }); }); });
    xs.sort(function (x, y) { return y.a.t - x.a.t; });
    xs = xs.slice(0, WHY_RECENT);
    var by = {}, n = 0;
    xs.forEach(function (x) {
      var y = x.a.y; if (!y || !WHY_SHORT[y]) return;
      var e = by[y] || (by[y] = { y: y, n: 0, qs: {} });
      e.n++; e.qs[x.q.id] = 1; n++;
    });
    if (n < 5) return null;
    return { miss: xs.length, n: n, by: by, rows: Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n; }) };
  }
  function analysis() {
    view(false);
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button><span>' + t('做题分析', 'Analysis') + ' · JLPT ' + LEVEL + '</span><span></span></div><div class="q-card q-an">';
    var all = answersOf(function () { return true; });
    if (all.length < 10) {
      app.innerHTML = h + '<p>' + t('至少做 10 题才有分析，现在做了 ', 'Answer at least 10 questions to see an analysis — so far: ') + all.length + t(' 题。', '.') + '</p></div>';
      return;
    }
    var LV = ALL.filter(onLevel), done = LV.filter(function (q) { return seen(q.id); }).length, rec = stats(all.slice(0, 50));
    // First try per question: redoing missed ones can't inflate it.
    var firsts = LV.filter(function (q) { return seen(q.id); }).map(function (q) { var x = S.answers[q.id][0]; return x.ok && !x.g; });
    var firstPct = Math.round(100 * firsts.filter(Boolean).length / (firsts.length || 1));
    // Overview + trend (last 50 answers vs the 50 before).
    h += '<h2>' + t('概况', 'Overview') + '</h2><ul class="q-an-list">' +
      '<li>' + t('做过 ', 'Answered ') + done + ' / ' + LV.length + t(' 题，共答 ', ' questions, ') + all.length + t(' 次', ' answers in all') + '</li>' +
      '<li>' + t('整体正确率 ', 'Overall: ') + '<b>' + firstPct + '%</b>' + t('（每题只算第一次作答）；算上重做和复习，全部 ', ' right the first time (each question counted once); counting redos and reviews, ') + all.length + t(' 次作答正确率 ', ' answers: ') + stats(all).pct + '%' + t('', ' correct') + '</li>' +
      '<li>' + t('最近 ', 'Last ') + rec.n + t(' 次正确率 ', ' answers: ') + '<b>' + rec.pct + '%</b>' + t('（猜对不算对）', ' correct (guesses count as wrong)') +
      (rec.idk || rec.g ? t('，其中“不会” ', '; “don’t know” ') + rec.idk + t(' 次、猜的 ', ', guessed ') + rec.g + t(' 次', '') : '') + '</li>';
    if (all.length >= 80) {
      var prev = stats(all.slice(50, 100)), d = rec.pct - prev.pct;
      h += '<li>' + t('和之前 ', 'Versus the ') + prev.n + t(' 次（', ' before (') + prev.pct + '%' + t('）相比：', '): ') + (Math.abs(d) < 5 ? t('差不多', 'about the same') : d > 0 ? t('进步了 ', 'up ') + d + t(' 个百分点', ' points') : t('下降了 ', 'down ') + (-d) + t(' 个百分点', ' points')) + '</li>';
    }
    h += '</ul>';
    // Rough score per official section, from accuracy on its question types.
    var X = D.exam;
    if (X) {
      var est = 0, enough = true, below = false, rows = X.scoring.map(function (sc) {
        var st = stats(answersOf(function (q) { return sc.types.indexOf(q.type) >= 0; }, 60));
        if (!st || st.n < 20) { enough = false; return '<li>' + esc(bi(sc)) + '：' + t('数据不够（这部分至少做 20 题）', 'not enough answers yet (20+ needed)') + '</li>'; }
        var pts = Math.round(st.pct / 100 * sc.max); est += pts; if (pts < sc.min) below = true;
        return '<li>' + esc(bi(sc)) + '：' + t('约 ', 'about ') + '<b>' + pts + '</b> / ' + sc.max + (pts < sc.min ? ' <span class="q-an-bad">' + t('低于基准分 ', 'below the minimum ') + sc.min + '</span>' : t('（基准分 ', ' (minimum ') + sc.min + t('）', ')')) + '</li>';
      });
      var hasL = X.scoring.some(function (sc) { return sc.key === 'choukai'; });
      h += '<h2>' + t('粗估分数', 'Rough score') + '</h2><p class="q-muted">' + t('按最近的正确率直接换算，真实考试是等化计分，只能当参考。', 'Straight from recent accuracy; the real test uses scaled scores, so treat it as a hint.') + (hasL ? '' : t('没有听力。', ' Listening isn’t included.')) + '</p><ul class="q-an-list">' + rows.join('');
      if (enough && hasL) {
        h += '<li>' + t('合计约 ', 'Total about ') + '<b>' + est + '</b> / 180' + t('（合格线 ' + X.pass + '）：', ' (pass mark ' + X.pass + '): ') + (est >= X.pass && !below ? t('够合格', 'enough to pass') : '<span class="q-an-bad">' + t('还不够', 'not yet') + '</span>') + '</li>';
      } else if (enough) {
        var need = Math.max(X.listening.min, X.pass - est);
        h += '<li>' + t('合格要总分 ', 'Passing needs ') + X.pass + t(' 分：听力至少要拿 ', ' in total: you’d need at least ') + '<b>' + need + '</b> / ' + X.listening.max + (need > X.listening.max ? ' <span class="q-an-bad">' + t('（不可能，先提高上面几项）', '(not possible — raise the parts above first)') + '</span>' : '') + t('', ' in listening') + '</li>';
      }
      h += '</ul>';
    }
    // By question type, weakest first.
    var types = Object.keys(D.types).map(function (k) {
      var xs = answersOf(function (q) { return q.type === k; }, 50);
      return { k: k, st: stats(xs), ms: median(xs.map(function (a) { return a.ms; })) };
    });
    var shown = types.filter(function (x) { return x.st && x.st.n >= 5; }).sort(function (a, b) { return a.st.pct - b.st.pct; });
    var few = types.filter(function (x) { return ALL.some(function (q) { return q.type === x.k; }) && (!x.st || x.st.n < 5); });
    h += '<h2>' + t('按题型（从弱到强）', 'By question type (weakest first)') + '</h2><ul class="q-rows q-an-types">' + shown.map(function (x) {
      var q = D.types[x.k];
      return '<li><button class="q-row" data-act="type" data-k="' + x.k + '"><span class="q-row-name">' + esc(bi(q)) + ' <small>' + esc(q.ja) + '</small></span>' +
        '<span class="q-muted">' + x.st.n + t(' 次', '') + (x.st.idk + x.st.g ? ' · ' + t('不会/猜 ', 'unsure ') + (x.st.idk + x.st.g) : '') + (x.ms && !/^(short|mid|long|info|tougou|shuchou|bunshou)$/.test(x.k) && D.types[x.k].g !== 'choukai' ? ' · ' + Math.round(x.ms / 1000) + t(' 秒/题', 's each') : '') + '</span>' + bar(x.st) + '</button></li>';
    }).join('') + '</ul>';
    if (few.length) h += '<p class="q-muted">' + t('做得太少还看不出：', 'Too few answers to tell: ') + few.map(function (x) { return esc(bi(D.types[x.k])); }).join('、') + '</p>';
    if (X && X.items) h += '<p class="q-muted">' + t('正式考试这部分 ', 'The real test: ') + X.minutes + t(' 分钟 ', ' minutes for about ') + X.items + t(' 题左右，平均每题约 ', ' questions, about ') + Math.round(X.minutes * 60 / X.items) + t(' 秒（阅读题要更久，词汇、语法题要更快）。', ' seconds each on average (reading takes longer, so vocabulary and grammar need to go faster).') + '</p>';
    // The reasons the reader picked after misses; each opens a set of those questions.
    var W = whyStats();
    if (W) h += '<h2>' + t('你的错因', 'Why you miss') + '</h2><p class="q-muted">' + t('最近 ' + W.miss + ' 次答错里，你标了 ' + W.n + ' 次错因。点一项，专练这些题。', 'Of your last ' + W.miss + ' misses you marked a reason for ' + W.n + '. Tap one to practise those questions.') + '</p><ul class="q-rows q-an-why">' + W.rows.map(function (x) {
      var pct = Math.round(x.n * 100 / W.n), nq = Object.keys(x.qs).length;
      return '<li><button class="q-row" data-act="why-set" data-k="' + x.y + '"><span class="q-row-name">' + t(WHY_SHORT[x.y][0], WHY_SHORT[x.y][1]) + '</span><span class="q-muted q-row-n">' + x.n + t(' 次 · ' + nq + ' 题', (x.n === 1 ? ' time' : ' times') + ' · ' + nq + (nq === 1 ? ' question' : ' questions')) + '</span>' +
        '<span class="q-acc q-why-acc"><span class="q-bar"><span style="width:' + pct + '%"></span></span><span class="q-pct">' + pct + '%</span></span></button></li>';
    }).join('') + '</ul>';
    // Marked "got it" on a lesson page, but missed since.
    var slips = masteredSlips();
    if (slips.length) {
      h += '<h2>' + t('标了已掌握，但之后做错了', 'Marked “got it”, missed since') + '</h2><p class="q-muted">' +
        t('这些语法点你在课文或真题语法页上标了已掌握，之后做题还是错了（或者选了“不会”、是猜的）。回课文再看一眼，或者先在课文里取消已掌握。', 'You marked these as learned on a lesson or past-test page, but got a question on them wrong since (or answered “don’t know” or guessed). Have another look at the lesson, or untick it there for now.') + '</p><ul class="q-an-list">' + slips.map(function (x) {
        var p = D.refs[x.ref];
        return '<li><a href="' + LESSON_BASE + p.lesson + '/#' + encodeURI(p.slug) + '" target="_blank" rel="noopener">' + esc(EN ? p.en : p.zh) + '</a> <span class="q-muted">— ' + t('之后错了 ', 'missed ') + x.miss + t(' 次', x.miss === 1 ? ' time' : ' times') + '</span></li>';
      }).join('') + '</ul><p><button class="q-btn" data-act="slip">' + t('重练这些语法点', 'Practise these again') + '</button></p>';
    }
    // Weakest grammar points.
    var weak = weakRefs();
    h += '<h2>' + t('最该补的语法点', 'Grammar points to work on') + '</h2>';
    if (!weak.length) h += '<p class="q-muted">' + t('还没有反复出错的语法点。', 'No grammar point keeps tripping you up yet.') + '</p>';
    else h += '<ul class="q-an-list">' + weak.map(function (x) {
      var p = D.refs[x.ref];
      return '<li><a href="' + LESSON_BASE + p.lesson + '/#' + encodeURI(p.slug) + '" target="_blank" rel="noopener">' + esc(EN ? p.en : p.zh) + '</a> <span class="q-muted">— ' + x.n + t(' 题里 ', ' questions, ') + x.miss + t(' 题还没掌握', ' not got yet') + '</span></li>';
    }).join('') + '</ul><p><button class="q-btn q-btn-primary" data-act="weak">' + t('专练这些语法点', 'Practise these') + '</button></p>';
    app.innerHTML = h + '</div>';
    toTop();
  }

  // ─── A set of questions ───
  var cur = null;   // { q, start, picked: [slot → option], guess, done, root }
  // A passage's questions share one screen: curs holds each one's state (cur is
  // the one being answered), and every lookup is inside that question's block.
  var curs = null;
  function root() { return (cur && cur.root) || app; }
  // ─── 今日复习: the questions of the run (site/today.js, T.run) ───
  // What comes after this level's: the next level's questions, else what else is due, else back.
  function todayNext() {
    var F = FROM || {}, q = T.run('q', F.lv).q, l = T.firstLv(q), R = T.round(null, F.lv), b = F.b, bk = T.back(b, EN), one = F.q;   // one: begun as 错题复习, words and grammar are tasks of their own
    var more = one ? R.due.q : R.n;
    var home = '<button class="q-btn' + (l || more ? '' : ' q-btn-primary') + '" data-act="home">' + bk.tx + '</button>';
    if (l) return '<a class="q-btn q-btn-primary" data-rvgo href="' + LESSON_BASE + l.toLowerCase() + '-practice/' + T.qHash(F) + '">' + t('接着做 ' + l + ' 的错题 · ' + q[l].length, 'On to ' + l + ' · ' + q[l].length) + ' →</a>' + home;
    if (more) return '<a class="q-btn q-btn-primary" data-rvgo href="' + LESSON_BASE + T.href(one ? 'q' : '', b, F.lv) + '">' + t('继续复习', 'Continue the review') + ' →</a>' + home;
    return home;
  }
  // From one part of the review to the next in the same history entry: the browser's Back leaves the review whole.
  function rvGo(u) {
    try { if (FROM && FROM.live) sessionStorage.setItem('jp_rv_live', '1'); } catch (e) {}
    if (u.split('#')[0] === location.pathname) { history.replaceState(null, '', u); location.reload(); } else location.replace(u);
  }
  // base = the set a redo of its misses came from ({ kind, label }): 再来一组 after the redo goes on with that one.
  function start(kind, list, label, base) {
    if (!list.length) return;
    list = orderHook(kind, list);
    S.session = { kind: kind, label: label || '', level: WRONG ? '' : LEVEL, ids: list.map(function (q) { return q.id; }), i: 0, res: [], t: now() };
    app._fresh = null;
    if (!WRONG) S.session.src = setKey(kind);
    if (kind === 'daily') { S.session.n = setSize(); S.session.mx = +mixReview(); }   // waiting()
    if (FROM) S.session.from = { k: FROM.k, u: FROM.u };
    if (FROM && FROM.k === 'today') { S.session.from.b = FROM.b; S.session.from.q = FROM.q; S.session.from.lv = FROM.lv; S.session.run = T.run('q', FROM.lv).s; }
    if (base) S.session.base = base;
    save();
    track('quiz_start', { kind: kind, size: list.length, level: LEVEL });
    ask();
  }
  // ask() shows the current question; ask(n) with n < s.i shows an answered
  // one again, read-only, with the reader's answer and the explanation.
  function ask(at) {
    view(false);
    var s = S.session, idx = at == null ? s.i : at;
    if (idx >= s.i) idx = s.i;
    if (idx >= s.ids.length) return summary();
    keepAddr(1);
    var q = Q[s.ids[idx]];
    if (WRONG) setLv(q.id);
    curs = null;
    if (q.passage) {
      var group = [];
      for (var j = idx; j < s.ids.length && Q[s.ids[j]].passage === q.passage && (idx >= s.i || j < s.i); j++) group.push(Q[s.ids[j]]);
      if (group.length > 1) return askPassage(group, idx);
    }
    cur = { q: q, start: Date.now(), picked: [null, null, null, null], guess: false, done: false };
    var h = topBar(idx, 1, q) + freshLine() +
      '<div class="q-card">' + (q.pre ? '<p class="q-pre-line"><span class="q-pre">' + t(q.pre + ' 预习', q.pre + ' preview') + '</span> ' + t('这道题考的是 ' + q.pre + ' 语法，课文里提前学过', 'this tests ' + q.pre + ' grammar, taught early in the lessons') + '</p>' : '') + (isCk(q) ? '' : passageHtml(q) + '<div class="q-stem" lang="ja">' + stemHtml(q) + '</div>');
    if (isCk(q)) h += ckQuestion(q);
    else if (q.type === 'narabe') {
      h += '<p class="q-muted q-hint">' + t('按顺序点选项填进空格，点空格可以撤回。选出 ★ 处的词。', 'Tap the pieces in order to fill the blanks; tap a blank to undo. The answer is what goes in ★.') + '</p>' +
        '<div class="q-pieces" lang="ja">' + q.options.map(function (o, i) { return '<button class="q-piece" data-act="piece" data-i="' + i + '">' + o + '</button>'; }).join('') + '</div>';
    } else {
      h += '<ol class="q-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><button class="q-opt" data-act="opt" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span></button></li>'; }).join('') + '</ol>';
    }
    h += '<div class="q-actions">' + (q.type === 'narabe' ? '<button class="q-btn q-btn-primary" data-act="submit" disabled>' + t('提交', 'Submit') + '</button>' : '') +
      '<button class="q-btn q-idk" data-act="idk">' + t('不会', 'I don’t know') + '</button></div>' +
      // the tip for this kind of question sits under the options, out of the way (it was a band above the question until 12-18)
      tipLine(q) + '<div class="q-feedback" aria-live="polite"></div></div>';
    app.innerHTML = h;
    if (idx < s.i) replay([q], idx + 1);
    toTop();
  }
  // Over the first question of a lesson's set taken up again: it is the unfinished one, and a new one can be had.
  function freshLine() {
    if (!app._fresh) return '';
    var s = S.session, h = '<p class="q-resline">' + t('接着上次没做完的这一组（已做 ' + s.i + ' / ' + s.ids.length + ' 题）', 'Going on with your unfinished set (' + s.i + ' of ' + s.ids.length + ' done)') + ' <button class="q-link" data-act="fresh" data-k="' + app._fresh.join(' ') + '">' + t('换一组新的', 'Start a new one') + '</button></p>';
    app._fresh = null;
    return h;
  }
  function groupCount(n, all) { return t('已选 ' + n + ' / ' + all + ' 题，全部选完后一起看答案', n + ' of ' + all + ' answered — the answers show once all are done'); }
  // A pick (or 不会) in a passage group: kept until the whole group is checked,
  // and it can still be changed.
  function pickInGroup(choice) {
    cur.pend = choice; cur.hasPend = true;
    var box = root();
    box.querySelectorAll('.q-opt').forEach(function (b, i) { b.classList.toggle('q-picked', i === choice); });
    var idk = box.querySelector('[data-act="idk"]'); if (idk) idk.classList.toggle('q-on', choice == null);
    var ids = Object.keys(curs), n = ids.filter(function (id) { return curs[id].hasPend; }).length;
    var go = app.querySelector('[data-act="group-submit"]'); if (go) go.disabled = n < ids.length;
    var cnt = app.querySelector('.q-group-n'); if (cnt) cnt.textContent = groupCount(n, ids.length);
    var next = ids.filter(function (id) { return !curs[id].hasPend; })[0];
    if (next) cur = curs[next];   // the keyboard goes on to the next open question
  }
  function submitGroup() {
    var ids = Object.keys(curs);
    if (ids.some(function (id) { return !curs[id].hasPend; })) return;
    var go = app.querySelector('.q-group-go'); if (go) go.remove();
    // The sub-questions share one stretch of time: split it, or a passage with
    // three questions counts its reading time three times in 用时.
    var now = Date.now(), share = (now - Math.min.apply(null, ids.map(function (id) { return curs[id].start; }))) / ids.length;
    ids.forEach(function (id) { cur = curs[id]; cur.start = now - share; submit(cur.pend); });
    var first = app.querySelector('.q-sub'); if (first) first.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  // One test-taking tip per question type, folded under the top bar (open state
  // kept in prefs.tip); the long version with past-paper figures is the guide
  // /jlpt-test-tips/. Method only, never a hint at this question's answer.
  var TIPS = {
    kanji: ['先看整个词再看选项：浊音、促音（っ）、长音是最常见的陷阱。', 'Read the whole word before the options: voicing, small っ and long vowels are the usual traps.'],
    hyouki: ['选项多是同音不同字，用汉字的意思排除，不要只凭字形。', 'The options are mostly same-sound kanji: rule them out by meaning, not by shape.'],
    gokeisei: ['考过的前缀、后缀会反复考：「不・無・未」「〜性・〜化・〜風」一类先背熟。', 'Prefixes and suffixes repeat across tests: learn the common ones (不・無・未, 〜性・〜化・〜風) first.'],
    bunmyaku: ['先看空格前后的搭配（助词、动词），再看整句意思。', 'Check the words right around the blank (particle, verb) first, then the meaning of the whole sentence.'],
    iikae: ['找意思最接近的，不是字面最像的；正确选项往往并不是最长的那个。', 'Look for the closest meaning, not the closest wording; the right option is often not the longest.'],
    youhou: ['把词代进每个句子读一遍，先排除词性或搭配接不上的。', 'Read the word in each sentence; drop the ones where its part of speech or collocation can’t fit.'],
    bunpou: ['先看空格前后的接续形式，接不上的选项直接排除，再比意思。', 'Check what form comes before and after the blank; drop options that can’t connect, then compare meanings.'],
    narabe: ['靠语法接续，不靠句意：先把能接上的两块连起来，最后再定 ★。', 'Go by grammar, not meaning: join the two pieces that must connect first, then place ★.'],
    bunshou: ['看前后两句的逻辑关系：转折、因果、举例。接续词是常考点。', 'Look at how the sentences before and after relate — contrast, cause, example. Connectives are tested a lot.'],
    short: ['先看问题再读文章，回到文中定位答案的那一句。', 'Read the question first, then find the sentence in the passage that answers it.'],
    mid: ['先看问题再读文章；每段读完想一下这段在说什么。', 'Question first; after each paragraph, sum up what it said.'],
    long: ['先看所有问题，问题顺序大体跟文章顺序一致。', 'Read all the questions first; they mostly follow the order of the text.'],
    tougou: ['分别找出两篇文章对同一问题的立场，再比较异同。', 'Find each text’s position on the same point, then compare.'],
    shuchou: ['作者的主张多在最后一两段，注意「〜のではないか」「〜べきだ」。', 'The author’s view is usually in the last paragraph or two; watch for 〜のではないか and 〜べきだ.'],
    info: ['先看问题里的条件，只在表格里找符合条件的那一行，不用通读。', 'Take the conditions from the question and look only for the matching row; no need to read it all.'],
    kadai: ['问的多是「先做什么」：盯住「まず」「先に」「〜てから」，不是最后的决定。', 'It usually asks what to do first: listen for まず, 先に, 〜てから — not for the last decision.'],
    point: ['先听清问题问什么（理由？时间？），然后专听那一点。', 'Catch what the question asks (a reason? a time?), then listen for just that.'],
    gaiyou: ['听整体意思，说话人的主张常在开头和结尾。', 'Listen for the gist; the speaker’s point is usually at the start and the end.'],
    hatsuwa: ['看图想场景：谁对谁说，是请求、道歉还是邀请。', 'Picture the scene: who is speaking to whom, and is it a request, an apology or an invitation.'],
    sokuji: ['用排除法把三选一变成二选一：先划掉答非所问的，道歉类的回应常是答案。', 'Turn three into two: drop the reply that doesn’t answer, and an apology is often right.'],
    ctougou: ['边听边记：每个选项被说到的优缺点，讨论最多的常是答案。', 'Take notes on each option’s pros and cons; the one discussed most is often the answer.'],
  };
  // Where the past papers say a level works differently (jlpt-test-tips figures).
  var TIPS_LOW = {
    kadai: ['N5・N4 听到最后：对话里最后定下来的那件事多半就是答案。', 'At N5 and N4, listen to the end: what gets settled last is usually the answer.'],
    sokuji: ['用排除法把三选一变成二选一：先划掉答非所问的；照搬题目原词的选项多半是陷阱。', 'Turn three into two: drop the reply that doesn’t answer; an option that just repeats a word from the prompt is usually a trap.'],
  };
  function tipOf(q) {
    var low = LEVEL === 'N5' || LEVEL === 'N4' || (LEVEL === 'N3' && q.type === 'sokuji');
    return (low && TIPS_LOW[q.type]) || TIPS[q.type];
  }
  // Which paragraph of the passage the evidence quoted in a reading explanation stands in
  // (0 = one paragraph, a table, two texts, or the quote was not found as written).
  function paraOf(q) {
    var P = q.passage && D.passages[q.passage];
    if (!P || !P.html || q.type === 'info' || q.type === 'tougou' || /^\|/m.test(P.html)) return 0;
    var bare = function (x) { return String(x).replace(/<rt>[\s\S]*?<\/rt>|<rp>[\s\S]*?<\/rp>|<[^>]+>/g, '').replace(/[「」『』\s]/g, ''); };
    var ps = P.html.split('\n').filter(function (l) { return l.trim(); }).map(bare);
    if (ps.length < 2) return 0;
    var first = String(bi(q.why) || '').split('\n')[0], re = /「((?:[^「」]|「[^「」]*」)+)」/g, m;
    while ((m = re.exec(first))) {
      var parts = bare(m[1]).split(/…+|\.{3,}|〜|～/).filter(function (x) { return x.length >= 6; });
      for (var k = 0; k < parts.length; k++) for (var i = 0; i < ps.length; i++) if (ps[i].indexOf(parts[k]) >= 0) return i + 1;
    }
    return 0;
  }
  function tipLine(q) {
    var tp = tipOf(q);
    if (!tp) return '';
    return '<details class="q-tiphint"' + (S.prefs.tip ? ' open' : '') + '><summary data-act="tip-hint" data-k="' + q.type + '">' + t('做题技巧', 'Test tip') + '</summary><p>' + esc(t(tp[0], tp[1])) +
      ' <a href="' + LESSON_BASE + 'jlpt-test-tips/" data-act="tip-more" data-k="' + q.type + '">' + t('各级别真题数据 ›', 'Past-paper figures ›') + '</a></p></details>';
  }
  // Back link, previous-question link, position, type, progress bar.
  function topBar(idx, n, q) {
    var s = S.session, p = idx - 1;
    while (p > 0 && Q[s.ids[p]].passage && Q[s.ids[p - 1]].passage === Q[s.ids[p]].passage) p--;
    return '<div class="q-top"><span><button class="q-link" data-act="home">‹ ' + backTx() + '</button>' +
      (idx > 0 ? ' <button class="q-link q-prev" data-act="prev" data-k="' + p + '" title="' + t('看上一题（←）', 'Previous question (←)') + '">' + t('上一题', 'Previous') + '</button>' : '') + '</span>' +
      '<span>' + (idx + 1) + (n > 1 ? '–' + (idx + n) : '') + ' / ' + s.ids.length + '</span><span class="q-muted">' + esc(bi(D.types[q.type])) + '</span></div>' +
      '<div class="q-progress"><span style="width:' + (s.i * 100 / s.ids.length) + '%"></span></div>';
  }
  // Re-show answered questions: their recorded choice, then the feedback.
  function replay(group, nextIdx) {
    group.forEach(function (g) {
      var r = null;
      for (var k = S.session.res.length - 1; k >= 0; k--) if (S.session.res[k].id === g.id) { r = S.session.res[k]; break; }
      if (curs) cur = curs[g.id];
      cur.done = true; cur.guess = r ? r.g : false; cur.past = nextIdx;
      if (r && r.p) cur.picked = r.p.slice();
      var box = root();   // feedback() moves cur on to the next open question of a group
      feedback(g, r ? r.c : null, r ? r.ok : false);
      var wg = box.querySelector('[data-act="was-guess"]'); if (wg) wg.remove();
    });
  }
  // Also the questions on one listening recording: one player, then 質問1, 質問2 …
  function askPassage(group, idx) {
    var s = S.session, q = group[0], ck = isCk(q);
    if (idx == null) idx = s.i;
    var h = topBar(idx, group.length, q) + freshLine() +
      '<div class="q-card">' + (ck ? ckIntro(q) : passageHtml({ passage: q.passage, blank: null }));
    group.forEach(function (g, k) {
      h += '<div class="q-sub" data-q="' + g.id + '">' + (ck ? ckSubNo(g) + ckOpts(g) : '<p class="q-subno">' + t('问题 ', 'Question ') + (k + 1) + '</p><div class="q-stem" lang="ja">' + stemHtml(g) + '</div>' +
        '<ol class="q-opts" lang="ja">' + g.options.map(function (o, i) { return '<li><button class="q-opt" data-act="opt" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span></button></li>'; }).join('') + '</ol>') +
        '<div class="q-actions">' + '<button class="q-btn q-idk" data-act="idk">' + t('不会', 'I don’t know') + '</button>' + '</div>' +
        '<div class="q-feedback" aria-live="polite"></div></div>';
    });
    // As in the test, a passage's questions are answered first and checked
    // together: an answer shown early would give the next question away.
    if (idx >= s.i) h += '<div class="q-actions q-group-go"><span class="q-muted q-group-n">' + groupCount(0, group.length) + '</span>' +
      '<button class="q-btn q-btn-primary" data-act="group-submit" disabled>' + t('提交，看答案', 'Check my answers') + '</button></div>';
    app.innerHTML = h + tipLine(q) + '</div>';
    curs = {};
    group.forEach(function (g) { curs[g.id] = { q: g, start: Date.now(), picked: [null, null, null, null], guess: false, done: false, root: app.querySelector('.q-sub[data-q="' + g.id + '"]') }; });
    cur = curs[group[0].id];
    if (idx < s.i) replay(group, idx + group.length);
    toTop();
  }
  // The passage a question belongs to: intro line, then the text in a box.
  // Lines starting with | are a table; [[n]] is a numbered blank (文章の文法).
  function textHtml(src) {
    var rows = [], out = '';
    src.split('\n').forEach(function (line) {
      if (/^\|/.test(line)) { rows.push(line.replace(/^\||\|$/g, '').split('|')); return; }
      if (rows.length) { out += table(rows); rows = []; }
      out += line ? '<p>' + line + '</p>' : '';
    });
    if (rows.length) out += table(rows);
    return out;
  }
  // N5/N4: after answering, the kanji a kana word or sentence would be written with.
  // Read-aloud of a passage, offered once its questions are answered.
  function listenBtn(id) { return '<p class="q-listen"><button class="q-btn" data-act="listen" data-k="' + id + '">🔊 ' + t('听全文', 'Listen to the text') + '</button></p>'; }
  var player = null;
  // 🔊 next to a question's sentence: play it, tap again to stop.
  function say(el) {
    var src = AUDIO_BASE + '/' + el.getAttribute('data-k') + '.mp3';
    if (player && player.src.indexOf(src) >= 0 && !player.paused) { player.pause(); return; }
    if (player) player.pause();
    player = new Audio(src);
    player.play().catch(function () {});
    track('quiz_say', { level: LEVEL });
  }
  // 🔊 on a flashcard: one player for the page — another tap replays from the start
  // instead of starting a second copy on top of the first
  function sayCard(el) {
    var src = AUDIO_BASE + '/' + el.getAttribute('data-k');
    if (player && player.src.indexOf(src) >= 0) { player.currentTime = 0; player.play().catch(function () {}); return; }
    if (player) player.pause();
    player = new Audio(src);
    player.play().catch(function () {});
  }
  function listen(el) {
    var src = AUDIO_BASE + '/' + el.getAttribute('data-k') + '.mp3';
    if (player && player.src.indexOf(src) >= 0 && !player.paused) { player.pause(); el.textContent = '🔊 ' + t('继续听', 'Resume'); return; }
    if (!player || player.src.indexOf(src) < 0) { if (player) player.pause(); player = new Audio(src); player.onended = function () { el.textContent = '🔊 ' + t('再听一遍', 'Play again'); }; }
    el.textContent = '⏸ ' + t('暂停', 'Pause');
    var pr = player.play();
    if (pr && pr.catch) pr.catch(function () { el.textContent = '🔊 ' + t('听全文', 'Listen to the text'); });
    track('quiz_listen', { level: LEVEL });
  }
  function okjOf(q, i) { return q.okj && q.okj[i] ? '<span class="q-okj">（' + q.okj[i] + '）</span>' : ''; }
  // Under the explanation: the question's grammar point with its 接続 lines
  // and an example, taken from the lesson at build time (refs[].conj / .ex),
  // and a link straight to that section; other refs stay plain links.
  // Readers' notes on this question: an empty block the notes script from
  // notes.jpnotes.dev fills (build.js NOTES_SRC); without it, nothing shows.
  // data-nt-miss: answered wrong (or 不会); only for GA now — the 为什么错了 row asks for the note.
  function notesMount(q, ok) { return /^[a-z0-9][a-z0-9-]{2,40}$/.test(q.id) ? '<div class="jp-nt" data-nt="q:' + q.id + '"' + (ok === false ? ' data-nt-miss="1"' : '') + '></div>' : ''; }
  function pointLink(p, label) { return '<a href="' + LESSON_BASE + p.lesson + '/#' + encodeURI(p.slug) + '" target="_blank" rel="noopener">' + label + '</a>'; }
  function pointsHtml(q) {
    var refs = (q.refs || []).filter(function (r) { return D.refs[r]; });
    var main = refs.filter(function (r) { var p = D.refs[r]; return !/#vocab$/.test(r) && (p.conj || p.ex); })[0];
    var h = '', zt = '';
    // N2 真题考过 N 次 (build-quiz.js examTag): which grammar the real test keeps asking
    // zt: [{ lv, n, last }], the page's level first (older data: one object)
    var zts = q.zt ? [].concat(q.zt) : [];
    if (zts.length) {
      zt = '<div class="q-point-row"><span class="q-point-k">' + t('真题', 'Past tests') + '</span><span>' + zts.map(function (z, i) {
        var zm = +z.last.slice(5), zy = z.last.slice(0, 4), href = '/' + (EN ? '' : 'zh/') + 'jlpt-' + z.lv.toLowerCase() + '-past-exam-grammar/';
        var of = z.of ? t('（收录的 ' + z.of + ' 场里）', ' (of the ' + z.of + ' tests we have)') : '';
        var txt = i === 0
          ? t(z.lv + ' 真题考过 ' + z.n + ' 次' + of + '，最近一次 ' + zy + ' 年 ' + zm + ' 月', 'On the real ' + z.lv + ' test ' + (z.n === 1 ? 'once' : z.n + ' times') + of + ', most recently ' + (zm === 7 ? 'July' : 'December') + ' ' + zy)
          : t(z.lv + ' 考过 ' + z.n + ' 次' + of, z.lv + ' ' + (z.n === 1 ? 'once' : z.n + ' times') + of);
        return '<a href="' + href + '">' + txt + '</a>';
      }).join(' · ') + '</span></div>';
    }
    if (main) {
      var p = D.refs[main];
      h += '<div class="q-point"><div class="q-point-h"><b>' + ICO_BOOK + esc(EN ? p.en : p.zh) + '</b>' + pointLink(p, t('回课文看这个语法 →', 'Read it in the lesson →')) + '</div>' +
        (p.conj ? '<div class="q-point-row"><span class="q-point-k">' + t('接续', 'Form') + '</span><span>' + (EN ? p.conj.en : p.conj.zh).map(esc).join('<br>') + '</span></div>' : '') +
        (p.ex ? '<div class="q-point-row"><span class="q-point-k">' + t('例句', 'Example') + '</span><span><span lang="ja">' + p.ex.ja + '</span>' + ((EN ? p.ex.en : p.ex.zh) ? '<br><span class="q-muted">' + esc(EN ? p.ex.en : p.ex.zh) + '</span>' : '') + '</span></div>' : '') +
        zt + '</div>';
    } else if (zt) h += '<div class="q-point">' + zt + '</div>';
    var rest = refs.filter(function (r) { return r !== main; });
    if (rest.length) h += '<p class="q-refs">' + rest.map(function (r) { var p = D.refs[r]; return ICO_BOOK + pointLink(p, esc(EN ? p.en : p.zh)); }).join(' · ') + '</p>';
    return h;
  }
  function kjHtml(q, passages) {
    var say = q.sa ? ' <button class="q-say" data-act="say" data-k="' + q.sa + '" aria-label="' + t('听这句', 'Play this sentence') + '" title="' + t('听这句', 'Play this sentence') + '">🔊</button>' : '';
    var h = q.kj ? '<p class="q-full q-kj" lang="ja"><span class="q-kj-label">' + t('汉字写法', 'In kanji') + '</span>' + glue(q.kj, say) + '</p>' : q.full ? '<p class="q-full" lang="ja">' + glue(q.full, say) + '</p>' : '';
    return h;
  }
  // The 🔊 stays on the line of the sentence's last character (usually 。): a
  // long sentence used to leave the button alone on a line of its own.
  function glue(html, say) {
    if (!say) return html;
    var m = /(<ruby>(?:(?!<ruby>)[\s\S])*?<\/ruby>|[^<>\s])$/.exec(html);
    return m ? html.slice(0, m.index) + '<span class="q-nb">' + m[1] + say.replace(/^ /, '\u00a0') + '</span>' : html + say;
  }
  // The whole text in kanji and its translation, folded, after the explanation.
  // Shown once per passage (under its last question); withTr false where the
  // translation is already on screen (mock review shows it with the text).
  // A translation, one <p> per line of the original; a blank line becomes a wider gap.
  function trHtml(o) {
    var gap = false;
    return '<div class="q-trtext" lang="' + (EN ? 'en' : 'zh-CN') + '">' + bi(o).split('\n').map(function (line) {
      if (!line.trim()) { gap = true; return ''; }
      var p = '<p' + (gap ? ' class="q-gap"' : '') + '>' + esc(line) + '</p>'; gap = false; return p;
    }).join('') + '</div>';
  }
  function wholeHtml(q, passages, withTr) {
    var P = q.passage && passages && passages[q.passage];
    if (!P) return '';
    var h = '';
    if (P.kj) h += '<details class="q-tr"><summary>' + t('全文汉字写法', 'The text in kanji') + '</summary><div class="q-passage" lang="ja">' + textHtml(P.kj) + '</div></details>';
    if (withTr !== false && P.tr && !isCk(q)) h += '<details class="q-tr"><summary>' + t('全文翻译', 'Translation of the text') + '</summary>' + trHtml(P.tr) + '</details>';
    return h ? '<div class="q-whole">' + h + '</div>' : '';
  }
  function passageHtml(q) {
    if (!q.passage) return '';
    var P = D.passages[q.passage];
    var out = textHtml(P.html);
    out = out.replace(/\[\[(\d+)\]\]/g, function (m, n) { return '<span class="q-pblank' + (+n === q.blank ? ' q-pblank-on' : '') + '" data-n="' + n + '">' + n + '</span>'; });
    return (P.intro ? '<p class="q-intro" lang="ja">' + P.intro + '</p>' : '') + '<div class="q-passage" lang="ja">' + out + '</div>';
  }
  function table(rows) {
    return '<div class="table-scroll"><table class="q-table">' + rows.map(function (r, i) {
      var tag = i === 0 ? 'th' : 'td';
      return '<tr>' + r.map(function (c) { return '<' + tag + '>' + c.trim() + '</' + tag + '>'; }).join('') + '</tr>';
    }).join('') + '</table></div>';
  }
  // The stem as a finished sentence: the blank filled, the kana spelled in kanji (表記), the
  // reading beside the underlined word (漢字読み); for 用法 the right option is the sentence.
  function stemSent(q) {
    if (q.passage || isCk(q) || !q.stem || q.type === 'narabe' || q.type === 'bunshou') return '';
    var a = q.options[q.answer], h;
    if (q.type === 'youhou') h = a;
    else if (/（　）/.test(q.stem)) h = q.stem.replace(/（　）/, '<b class="q-fill">' + a + '</b>');
    else if (q.type === 'hyouki') h = q.stem.replace(/<u>[^<]*<\/u>/, '<u>' + a + '</u>');
    else if (q.type === 'kanji') h = q.stem.replace(/(<u>[^<]*<\/u>)/, '$1<span class="q-muted">（' + a + '）</span>');
    else if (/<u>/.test(q.stem)) h = q.stem;
    else return '';
    return '<p class="q-full" lang="ja">' + h.replace(/\n/g, '<br>') + '</p>';
  }
  function stemHtml(q) {
    if (q.type === 'bunshou') return '<span class="q-pblank">' + q.blank + '</span> ' + t('处应填入什么？', 'What goes in this blank?');
    if (!q.stem) return q.q;
    var k = 0;
    return q.stem.replace(/\n/g, '<br>')
      .replace(/（　）/, '<span class="q-blank">（　）</span>')
      .replace(/\[(_|★)\]/g, function (m, s) { var i = k++; return '<button class="q-slot' + (s === '★' ? ' q-star' : '') + '" data-act="slot" data-k="' + i + '" aria-label="' + (s === '★' ? '★' : t('空格', 'blank')) + ' ' + (i + 1) + '">' + (s === '★' ? '★' : '') + '</button>'; });
  }

  function fillSlots() {
    var slots = app.querySelectorAll('.q-slot'), pieces = app.querySelectorAll('.q-piece');
    var used = {};
    cur.picked.forEach(function (p, k) {
      slots[k].innerHTML = p === null ? (slots[k].classList.contains('q-star') ? '★' : '') : cur.q.options[p];
      slots[k].classList.toggle('q-filled', p !== null);
      if (p !== null) used[p] = 1;
    });
    for (var i = 0; i < pieces.length; i++) pieces[i].disabled = !!used[i];
    var btn = app.querySelector('[data-act="submit"]');
    if (btn) btn.disabled = cur.picked.indexOf(null) >= 0;
  }

  /* ── 🤖 AI 讲解: hand the answered question to the AI panel (ai-assistant.js) ──
   * Only after answering (in a mock test: only in the review after submitting).
   * The context is plain text: passage, question, options, the right answer,
   * the reader's choice, the fixed explanation and the linked lesson section
   * (fetched from the lesson page). Nothing time- or reader-specific goes in,
   * so the same question + choice is the same request and can come from cache. */
  // A quiet row near the end of the feedback (AI is used on ~2% of answers):
  // two small secondary buttons and a short hint.
  // Right under the explanation, as a tinted bar: GA after 11/13 showed that a
  // small row at the bottom of the answer screen was close to never clicked
  // (13–15 readers a day before, 2 after). ok = the reader answered right.
  // top: after a wrong answer the bar sits right under the verdict and asks
  // about the reader's own pick (A/B aiq, launched 2026-11-19: readers asking
  // the AI among those answering 4.9 % → 29 %); `top` is that question.
  function plainJa(html) {
    var d = document.createElement('div');
    d.innerHTML = String(html || '').replace(/<br\s*\/?>/g, '\n').replace(/<<([^<>]+)>>/g, '「$1」');
    d.querySelectorAll('rt, rp').forEach(function (n) { n.remove(); });
    d.querySelectorAll('u, .q-ul').forEach(function (n) { n.textContent = '「' + n.textContent + '」'; });
    return d.textContent.trim();
  }
  var lessonText = {};
  function refText(ref) {
    var p = D.refs && D.refs[ref];
    if (!p) return Promise.resolve('');
    var key = p.lesson + '#' + p.slug;
    if (lessonText[key] != null) return Promise.resolve(lessonText[key]);
    return fetch(LESSON_BASE + p.lesson + '/').then(function (r) { return r.text(); }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html'), h = doc.getElementById(p.slug), out = [];
      if (h && /^H[23]$/.test(h.tagName)) {
        for (var n = h; n && !(n !== h && n.tagName === h.tagName); n = n.nextElementSibling) {
          n.querySelectorAll('rt, rp, .speak-btn, .gp-acts, .gp-end, .quiz-link, script').forEach(function (x) { x.remove(); });
          out.push(n.textContent.replace(/[ \t]+/g, ' ').trim());
        }
      }
      return (lessonText[key] = out.join('\n').replace(/\n{2,}/g, '\n').slice(0, 6000));
    }).catch(function () { return (lessonText[key] = ''); });
  }
  function aiExplain(q, choice, guess, typeJa, passages, mode) {
    var L = [], P = q.passage && passages && passages[q.passage];
    L.push(t('【级别】', '[Level]') + ' JLPT ' + LEVEL);
    if (P) L.push(t('【文章】', '[Text]') + '\n' + plainJa((P.intro ? P.intro + '<br>' : '') + P.html).replace(/\[\[(\d+)\]\]/g, '（$1）'));
    if (q.ck) L.push(t('【听力原文】', '[Transcript]') + '\n' + ckPlain(q));
    L.push(t('【题型】', '[Question type]') + ' ' + typeJa + (q.ck ? t('（听力）', ' (listening)') : ''));
    L.push(t('【题目】', '[Question]') + ' ' + (q.ck ? plainJa(q.ck.question || '') || t('听一句话，选出合适的回应', 'pick the right reply to the line') : q.type === 'bunshou' ? t('文章里的空格 ', 'blank ') + q.blank : plainJa(q.stem || q.q).replace(/\[_\]/g, '＿＿').replace(/\[★\]/g, '＿★＿')));
    L.push(t('【选项】', '[Options]') + '\n' + q.options.map(function (o, i) { return (i + 1) + '. ' + plainJa(o); }).join('\n'));
    if (q.type === 'narabe') L.push(t('【正确顺序】', '[Correct order]') + ' ' + q.order.map(function (i) { return plainJa(q.options[i]); }).join(' / '));
    L.push(t('【正确答案】', '[Correct answer]') + ' ' + (q.answer + 1) + '. ' + plainJa(q.options[q.answer]));
    L.push(t('【学习者选的】', '[Learner chose]') + ' ' + (choice == null ? t('没答', 'no answer') : (choice + 1) + '. ' + plainJa(q.options[choice])) + (guess ? t('（标了"猜的"）', ' (marked as a guess)') : ''));
    if (q.full) L.push(t('【完整句子】', '[Full sentence]') + ' ' + plainJa(q.full));
    L.push(t('【固定解析】', '[Explanation]') + ' ' + bi(q.why) + (q.wrong ? '\n' + q.wrong.map(function (w, i) { return w ? (i + 1) + '. ' + bi(w) : ''; }).filter(Boolean).join('\n') : ''));
    var ok = choice === q.answer, n = q.answer + 1, mine = choice == null ? '' : (choice + 1) + '「' + plainJa(q.options[choice]) + '」';
    // What shows in the chat: one plain line. How to explain goes to the model
    // with the question (【讲解要求】), so the bubble doesn't show instructions.
    var prompt = choice == null ? t('这题我不会，帮我讲讲。', 'I didn’t know this one — explain it, please.')
      : !ok ? t('我选了 ' + mine + '，正确答案是 ' + n + '，帮我讲讲。', 'I chose ' + mine + '; the answer is ' + n + '. Explain, please.')
      : guess ? t('这题我是猜对的，帮我讲讲。', 'I got this right by guessing — explain it, please.')
      : t('这题我答对了，帮我确认一下思路。', 'I got this right — check my reasoning, please.');
    var focus = {
      kanji: t('读音的关键点：我选的读音错在浊音、长音、促音、拗音，还是音读训读搞混', 'the reading: whether mine goes wrong on voicing, long vowels, small っ/ゃゅょ, or on/kun'),
      hyouki: t('形近或同音汉字各自的意思，为什么这个词用这个字', 'what each look-alike / same-sound kanji means and why this word uses this one'),
      gokeisei: t('这个词缀的意思和它常接的词', 'what the affix means and what it usually attaches to'),
      bunmyaku: t('句子里决定答案的线索和常见搭配', 'the clue in the sentence and the usual collocations'),
      iikae: t('划线部分的意思，为什么正确选项和它等价', 'what the underlined part means and why the answer is equivalent'),
      youhou: t('这个词的正确用法，错误句子分别错在哪', 'how the word is really used and what is wrong in each other sentence'),
      bunpou: t('正确答案的接续和意思，和其他选项在意思、接续、语气上的区别', 'how the answer attaches and what it means, versus the others on meaning, attachment and tone'),
      narabe: t('哪些片段因为接续必须连在一起，由此排出顺序，★ 为什么是这个', 'which pieces must join because of how they attach, the order that follows, and why ★ is this piece'),
      bunshou: t('空格前后的逻辑关系（转折、因果、举例、总结等）', 'the logic around the blank (contrast, cause, example, summary…)'),
      kadai: t('对话里决定答案的那句（引用日语原文），每个错误选项是哪种陷阱（已经做了、别人负责、改到以后、提到了但不是问的那一点）', 'the line of the dialogue that settles it (quoted in Japanese), and the trap in each other option (already done, someone else does it, moved to later, mentioned but not what was asked)'),
      point: t('对话里给出答案的那句（引用日语原文），说话人否定了哪个表面理由，每个错误选项是哪种陷阱', 'the line that gives the answer (quoted in Japanese), which surface reason the speaker rejects, and the trap in each other option'),
      hatsuwa: t('这个场景里说话人想做什么，正确的说法为什么合适，其他说法错在立场、时机还是意图', 'what the speaker wants to do in this scene, why the right phrase fits, and whether each other one is wrong on who says it, timing or intent'),
      sokuji: t('这句话的真正意图，正确回应为什么自然，其他回应错在哪（照搬关键词、时态、答非所问、时机）', 'what the line really means, why the right reply is natural, and what is wrong with each other one (echoing a word, tense, answering a different question, timing)')
    }[q.type] || t('引用文章里给出答案的那一句（日语原文），其他选项各是哪种陷阱（文中没说 / 说反了 / 只对一半）', 'the sentence of the text that gives the answer (quoted in Japanese), and the trap in each other option (not in the text / the opposite / half right)');
    var rule = t('不要表格、不要标题、不要 emoji，不要复述题目和固定解析。', ' No tables, headings or emoji; don’t restate the question or the fixed explanation.');
    var how = t('先一句话给结论。再逐个讲选项，每个一行：这个词或形式 — 意思，放进这句为什么对或不对（汉字词后面注读音，如 昨夜（ゆうべ）；假名写的词有常用汉字就写出来，如 ゆうべ（昨夜）；没有汉字的不加括号）。重点讲' + focus + '。然后补 1 个和正确答案有关、本级别常用的搭配或例句（附翻译）。最后一句说下次怎么快速判断。共 150–250 字，可以用短列表。',
      'Start with a one-line conclusion. Then each option on its own line: the word or form — meaning, and why it does or doesn’t fit here (kanji words get their reading, e.g. 昨夜（ゆうべ）; kana words that have a common kanji spelling get it, e.g. ゆうべ（昨夜）; otherwise no brackets). Focus on ' + focus + '. Then one common collocation or example at this level related to the answer (with translation). End with one line on how to spot it next time. 100–180 words; short lists are fine.') + rule;
    if (mode === 'parse') {
      prompt = t('帮我拆解这个句子。', 'Break down the sentence for me.');
      how = (q.ck ? t('拆解对话里决定答案的那一两句。', 'Break down the one or two lines of the dialogue the answer turns on. ') : q.passage ? t('拆解文章里和这道题有关的那一两句。', 'Break down the one or two sentences of the text this question turns on. ') : t('拆解这道题的完整句子。', 'Break down this question’s full sentence. ')) +
        t('每个意群一行：日语（汉字注读音）— 意思，动词写原形和变形名称；变形要写带汉字的形式再注读音，如 引いた（ひいた），有音便或不规则变化时用半句话说明规则（如 く → いた）；并用半句话说明这里为什么用这个形（意思上的原因，或后面的词要求的接续，如「ので」前接普通形，事情已经发生所以用た形）；关键语法加粗并说明它在句中的作用。标点符号不单独成行，日语原文不加引号。最后一行给自然的翻译。', 'One line per chunk: Japanese (reading) — meaning; verbs with dictionary form and the form’s name; write the inflected form with its kanji and then the reading, e.g. 引いた（ひいた）, and where there is a sound change or an irregular form say the rule in a few words (e.g. く → いた); and say in a few words why this form is used here (the meaning, or what the following word requires — e.g. ので takes the plain form, and the event has already happened, hence the た-form); key grammar in bold with what it does here. No line for punctuation alone, no quotation marks around the Japanese. Last line: a natural translation.') + rule;
    }
    L.push(t('【讲解要求】', '[How to explain]') + ' ' + how);
    track('quiz_ai', { id: q.id, ok: ok, guess: !!guess, mode: mode || 'why' });
    Promise.all((q.refs || []).filter(function (r) { return !/#vocab$/.test(r); }).slice(0, 2).map(refText)).then(function (secs) {
      secs = secs.filter(Boolean);
      if (secs.length) L.push(t('【对应课文】', '[Lesson section]') + '\n' + secs.join('\n---\n'));
      window.jpAI.explain(L.join('\n\n'), prompt, q.id);
    });
  }

  function submit(choice) {
    if (cur.done) return;
    cur.done = true;
    var q = cur.q, ms = Date.now() - cur.start;
    var ok = record(q, choice, cur.guess, ms);
    S.session.res.push({ id: q.id, c: choice, ok: ok, g: cur.guess, ms: ms, p: q.type === 'narabe' ? cur.picked.slice() : undefined });
    S.session.i++;
    save();
    feedback(q, choice, ok);
  }

  // Why — the answer, the reader's own pick, the other options (a reading question: its own parts) —
  // and the finished sentence. One block for the practice answer area and the mock test's review.
  // miss = the 为什么错了 row, if any.
  function whySecs(q, choice, ok, miss) {
    var sent = (kjHtml(q) || stemSent(q)) + trLine(q);
    var rows = q.type === 'narabe' ? [] : q.wrong.map(function (w, i) { return w ? { i: i, w: w } : null; }).filter(Boolean);
    var mineRow = rows.filter(function (r) { return r.i === choice; })[0];
    var optB = function (i) { return '<b lang="ja">' + (i + 1) + ' ' + q.options[i] + okjOf(q, i) + '</b>'; };
    // A reading question has its own layout (aileen, 2026-12-18: "没有选项分析", "没有阅读理解的精髓"; her six
    // parts): the verdict · 题目解析 (the question in the reader's language, the answer, the reasoning) ·
    // 原文定位 (the evidence, with the paragraph it stands in) · 选项分析 (every option, open) · 相关知识.
    // No 阅读技巧 part: the only tip there is belongs to the kind of question, the same sentence under every one.
    var rd = !!q.passage && !isCk(q) && q.type !== 'bunshou', trq = rd && bi(q.tr), pn = rd ? paraOf(q) : 0;
    // A listening question is laid out like a reading one (2026-12-19): 题目解析 — the question, which was
    // only heard, and the reasoning · 录音定位 — the words the answer hangs on, each with a button that
    // plays that moment again · 选项分析 — every option, open. Its explanations all start with 依据 / 推理.
    var lq = isCk(q) && !!q.ck, lay = rd || lq;
    var h = '<div class="q-sec q-sec-why">';
    if (lay) {
      var ev = '', rest = [];
      String(bi(q.why) || '').split('\n').forEach(function (l) { var m = !ev && l.match(/^\s*(?:依据|Evidence)[：:]\s*(.+)$/); if (m) ev = m[1]; else if (l.trim()) rest.push(l); });
      // What was asked: a reading question stands above in Japanese, so its translation; a listening one was
      // only heard, so the Japanese and its translation (発話表現: the situation; 即時応答 has no question).
      var lk = lq && (q.type === 'hatsuwa' ? 'scene' : 'question'), lj = lk && q.ck[lk], lt = lk && ckTr(q)[lk];
      h += '<div class="q-sec-h">' + t('题目解析', 'The question') + '</div>' + (trq && typeof trq === 'string' ? '<p class="q-rdq">' + esc(trq) + '</p>' : '') +
        (lj ? '<p class="q-rdq q-ckq"><span lang="ja">' + lj + '</span>' + (lt ? '<small>' + esc(lt) + '</small>' : '') + '</p>' : '') +
        '<div class="q-okbox"><div class="q-box-k q-box-ok">' + t('正确答案 ', 'The answer: ') + ICO_OK + optB(q.answer) + '</div>' + whyHtml(rest.join('\n')) + '</div></div>';
      if (ev) h += '<div class="q-sec"><div class="q-sec-h">' + (lq ? t('录音定位', 'In the recording') : t('原文定位', 'In the text')) + (pn ? '<span class="q-para">' + t('第 ' + pn + ' 段', 'Paragraph ' + pn) + '</span>' : '') + '</div><p class="q-rdq" lang="ja">' + ex(ev) + '</p>' + (lq ? ckEvBtns(q, ev) : '') + '</div>';
      h += '<div class="q-sec"><div class="q-sec-h">' + t('选项分析', 'Each option') + '</div><ul class="q-wrong q-optall">' + q.options.map(function (o, i) {
          var w = q.wrong[i], tag = i === q.answer ? '<span class="q-otag q-otag-ok">' + t('正确', 'Correct') + '</span>' : i === choice ? '<span class="q-otag q-otag-bad">' + (WQL ? t('上次错选', 'Your last wrong pick') : t('你的答案', 'Your answer')) + '</span>' : '';
          return '<li class="' + (i === q.answer ? 'q-o-ok' : i === choice ? 'q-o-mine' : '') + '">' + (i === q.answer ? ICO_OK : i === choice ? ICO_NO : '') + optB(i) + tag + (w ? '<div>' + ex(w) + '</div>' : '') + '</li>';
        }).join('') + '</ul>';
      rows = []; mineRow = null;
    }
    var mineI = lay ? (choice != null && choice !== q.answer ? choice : -1) : mineRow ? mineRow.i : -1;
    if (!lay) h += '<div class="q-okbox"><div class="q-box-k q-box-ok">' + (q.type === 'narabe' ? t('为什么这样排', 'Why this order') : t('正确答案 ', 'The answer: ') + ICO_OK + optB(q.answer)) + '</div>' + whyHtml(q.why) + '</div>';
    if (mineRow) h += '<div class="q-minebox"><div class="q-box-k">' + (WQL ? t('上次错选 ', 'Your last wrong pick: ') : t('你的答案 ', 'Your answer: ')) + ICO_NO + optB(mineRow.i) + '</div><div>' + ex(mineRow.w) + '</div></div>';
    rows = rows.filter(function (r) { return r !== mineRow; });
    // The other options folded, one tap to open (A/B fold, launched 2026-11-24).
    if (rows.length) h += '<details class="fd"><summary>' + t('其他选项解析', 'The other options') + '</summary><ul class="q-wrong">' + rows.map(function (r) { return '<li>' + optB(r.i) + ' — ' + ex(r.w) + '</li>'; }).join('') + '</ul></details>';
    h += (miss || '') + '</div>';
    if (sent && !lay) h += '<div class="q-sec"><div class="q-sec-h">' + t('句子', 'The sentence') + '</div><div class="q-sent">' + sent + '</div></div>';
    return { h: h, rd: rd, lq: lq, mineI: mineI };
  }
  // 问 AI and 拆解句子, as the first buttons of the row under an explanation (act 'ai', or 'm-ai' + the question's id in a mock review).
  function aiActs(act, k, ok, mineI) {
    if (!window.jpAI) return '';
    var at = ' data-act="' + act + '"' + (k ? ' data-k="' + k + '"' : '');
    return '<button class="q-btn q-act q-act-ai"' + at + '>' + ICO_BOT + ' ' + (ok ? t('AI 讲解', 'Explain with AI') : mineI >= 0 ? t('问 AI：为什么不能选 ' + (mineI + 1), 'Ask AI: why not ' + (mineI + 1) + '?') : t('问 AI：为什么选这个', 'Ask AI: why this answer?')) + '</button>' +
      '<button class="q-btn q-act"' + at + ' data-mode="parse">' + t('拆解句子', 'Break down the sentence') + '</button>';
  }
  // Words, the passage as a whole (whole = its questions are all answered), the grammar points.
  function moreSec(q, W, whole) {
    var more = wordsHtml(q) + (whole ? wholeHtml(q, D.passages) + passageWords(q) : '') + pointsHtml(q);
    return more ? '<div class="q-sec">' + (W.rd || W.lq ? '<div class="q-sec-h">' + t('相关知识', 'Words and the text') + '</div>' : '') + more + '</div>' : '';
  }
  function feedback(q, choice, ok) {
    var opts = root().querySelectorAll('.q-opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].disabled = true;
      opts[i].classList.remove('q-picked');   // a passage's questions are picked first (blue), then marked right / wrong
      if (i === q.answer) opts[i].classList.add('q-ok');
      else if (i === choice) opts[i].classList.add('q-bad');
      if (okjOf(q, i)) opts[i].insertAdjacentHTML('beforeend', okjOf(q, i));
      if (q.spoken) opts[i].insertAdjacentHTML('beforeend', ckOptText(q, i));
      // 🔊 beside the option (not inside: the option button is disabled now).
      if (q.oa && q.oa[i] && !opts[i].parentNode.querySelector('.q-osay')) {
        opts[i].parentNode.classList.add('q-has-say');
        opts[i].insertAdjacentHTML('afterend', '<button class="q-say q-osay" data-act="say" data-k="' + q.oa[i] + '" aria-label="' + t('听这个选项', 'Play this option') + '" title="' + t('听这个选项', 'Play this option') + '">🔊</button>');
      }
    }
    if (q.spoken && opts.length) opts[0].closest('ol').classList.add('q-ck-shown');
    if (q.type === 'narabe') {
      app.querySelectorAll('.q-piece').forEach(function (b) { b.disabled = true; });
      // Keep the reader's own order in the blanks, each marked right or wrong
      // (the right order is spelled out below when it differs).
      var mine = cur.picked && cur.picked.every(function (p) { return p != null; }) ? cur.picked : null;
      app.querySelectorAll('.q-slot').forEach(function (b, k) {
        b.disabled = true;
        b.innerHTML = q.options[mine ? mine[k] : q.order[k]];
        b.classList.add('q-filled');
        if (mine) b.classList.add(mine[k] === q.order[k] ? 'q-ok' : 'q-bad');
        else if (b.classList.contains('q-star')) b.classList.add(ok ? 'q-ok' : 'q-bad');
      });
    } else {
      var blank = root().querySelector('.q-blank') || (curs ? app.querySelector('.q-pblank[data-n="' + q.blank + '"]') : app.querySelector('.q-pblank-on'));
      if (blank) { blank.innerHTML = '<span class="q-fill">' + q.options[q.answer] + '</span>'; blank.classList.add('q-filled'); }
    }
    var g = root().querySelector('[data-act="idk"]'); if (g) g.remove();
    var sb = root().querySelector('[data-act="submit"]'); if (sb) sb.remove();

    cur.choice = choice;
    // 不会 before answering; 其实是猜的 after a right answer (both go on the review list).
    // The verdict line: the verdict on the left, 其实是猜的 / ☆ on the right of the same line.
    // The heading of the answer area is the same after a right and a wrong answer (aileen, 2026-12-19:
    // the options above already say which it was; no status colour here). The result stays in the
    // markup for scripts (data-ok) and for a screen reader (the options' marks are CSS only).
    var h = '<div class="q-verdict q-vd-plain" data-ok="' + (ok ? 1 : 0) + '"><span class="q-vtext">' + t('答案解析', 'Explanation') +
      '<span class="visually-hidden">' + (ok ? t('（答对了）', ' (correct)') : choice == null ? t('（不会）', ' (didn’t know)') : t('（答错了）', ' (wrong)')) + '</span></span>' +
      '<span class="q-vtools">' + (ok ? '<button class="q-btn q-was-guess" data-act="was-guess">' + t('其实是猜的', 'I guessed') + '</button>' : '') + '</span></div>';
    if (q.type === 'narabe' && !ok) h += '<p class="q-order" lang="ja">' + t('正确顺序：', 'Right order: ') + q.order.map(function (i) { return q.options[i]; }).join(' → ') + '</p>';
    var wy = !ok && (whyRecord(q.id) || {}).y;
    var left = curs ? Object.keys(curs).filter(function (id) { return !curs[id].done; }) : [];
    // A recording with several questions: the transcript (it has every question
    // and its answer) once all of them are answered, under the last one.
    // After a miss the transcript stays folded: listen once more first, then read.
    var ckMiss = !ok || (curs && S.session.res.some(function (r) { return curs[r.id] && !r.ok; }));
    var script = isCk(q) && !left.length ? ckScript(q, ckMiss) : '';
    // The order of the answer area (2026-12-18, after aileen's review: it read as a pile of
    // coloured boxes): 1 the heading · 2 why — the answer first, then the reader's own pick (12-19),
    // the other options folded, the reason chips · 3 the sentence and its translation ·
    // 4 words, the passage, the grammar point · 5 what to do with it (AI, note, share, save).
    // Colour: green right, soft red wrong, ink blue for the one main action; the sections
    // are told apart by rules and space, not by backgrounds.
    // Vocabulary questions carry no finished sentence in their data (only its translation):
    // build it from the stem, so the Japanese stands above the Chinese (aileen, 2026-12-18).
    var W = whySecs(q, choice, ok, ok ? '' : missWhy(q, wy)), mineI = W.mineI;
    // A listening question: the analysis first, the transcript under it (it used to stand above the answer's reason).
    h += (W.lq ? '' : script) + '<div class="q-explain">' + W.h + (W.lq && script ? '<div class="q-sec q-sec-script">' + script + '</div>' : '');
    h += moreSec(q, W, !left.length);
    // One row of actions: the AI first (for a miss it names the reader's pick), then note / share / save.
    var ai = aiActs('ai', '', ok, mineI);
    h += '<div class="q-acts">' + ai + '<span class="q-acts-r">' + noteBtn(q) + quizShareBtn(q) + favBtn(q) + '</span></div>';
    // The tools under an explanation, one quiet row: notes (list opens below) · 这题有问题？
    h += '<div class="q-tools">' + notesMount(q, ok) + askLink(q.id, 'expl', t('在讨论区问这题', 'Ask about it on the board'));
    h += '<details class="q-report"><summary>⚑ ' + t('这题有问题？', 'Something wrong with this question?') + '</summary>' +
      [['answer', '答案不对', 'The answer is wrong'], ['two', '有两个对的', 'Two options work'], ['stem', '题目不通顺', 'The question reads badly'], ['other', '其他', 'Something else']]
        .map(function (r) { return '<button class="q-btn" data-act="report" data-k="' + r[0] + '">' + t(r[1], r[2]) + '</button>'; }).join(' ') +
      '<div class="q-report-more" hidden><textarea maxlength="1000" rows="3" placeholder="' + t('哪里不对？可以不写', 'What’s wrong? (optional)') + '"></textarea>' + (window.jpFeedback && window.jpFeedback.emailField ? window.jpFeedback.emailField() : '') +
      '<button class="q-btn q-btn-primary" data-act="report-send">' + t('提交', 'Send') + '</button></div></details></div></div>';
    var P = q.passage && D.passages[q.passage];
    if (!left.length && P && P.au) h += listenBtn(P.au);
    var past = cur.past;
    if (!left.length) h += '<div class="q-next"><button class="q-btn q-btn-primary q-btn-big" data-act="next"' + (past != null ? ' data-k="' + past + '"' : '') + '>' +
      (past != null && past >= S.session.i ? (S.session.i >= S.session.ids.length ? t('看结果', 'See results') : t('回到当前题', 'Back to where I was')) : S.session.i >= S.session.ids.length && past == null ? (WRONG && S.session.ids.length === 1 ? backTx() : t('看结果', 'See results')) : t('下一题', 'Next')) + ' →</button></div>';
    root().querySelector('.q-feedback').innerHTML = h;
    linkWords(root().querySelector('.q-feedback .q-sent .q-full'), q);
    if (wy) whyAfter(root().querySelector('.q-feedback .q-my'), q, wy, false);
    keepAiInView();
    if (left.length) cur = curs[left[0]];   // the keyboard moves on to the next question of the passage
  }

  // One line for a question in a list: the stem, blanks shown as ＿ / ★.
  function sumLabel(q) {
    if (isCk(q)) return ICO_EAR + (q.type === 'hatsuwa' ? q.ck.scene : q.ck.question || (q.ck.lines[0] || [])[1] || '');
    return q.type === 'bunshou' ? '<span class="q-pblank">' + q.blank + '</span> ' + D.passages[q.passage].html.split('\n')[0].slice(0, 60) + '…' : stemHtml(q).replace(/<button[^>]*>(★)?<\/button>/g, function (m, st) { return st ? '★' : '＿'; });
  }

  function grpOf(q) { return D.types[q.type] ? D.types[q.type].g : ''; }
  // ─── 错题本 (/wrong-questions/; aileen, 2026-12-24: Phase 5.2) ───
  // Everything missed, of every level, to look up, filter and practise again. It is the practice pages' own record
  // (S.review = what is in the list and when it is due, S.answers = the last KEEP_ANSWERS answers): nothing is stored
  // here, record() alone decides what a redo does to the schedule, and opening an explanation writes nothing.
  // The list is drawn from quiz/wq-n2.json (WIX: id → [part, rev, line, second line, level]); a question itself comes
  // with its level's file for that part (PARTS) the first time it is opened or practised.
  // Address: ?lv=N2&g=bunpou&s=most = the filter; #redo = a set started here (S.session, see store()).
  var WQL = false, WIX = {}, PARTS = {}, WQ_P = ['moji', 'bunpou', 'dokkai', 'choukai'], WQ_LV = ['N1', 'N2', 'N3', 'N4', 'N5'];
  var WQ_NM = { moji: ['词汇', 'Vocabulary'], bunpou: ['语法', 'Grammar'], dokkai: ['阅读', 'Reading'], choukai: ['听力', 'Listening'] };
  var WQ_POS = 'jp_wq_pos', WQ_PAGE = 20;
  var wqN = WQ_PAGE, wqOpen = {}, wqGone = {}, wqSig = '', wqGot = {}, wqSrc = {};
  function wqLv(id) { return WIX[id][4] || 'N' + id.charAt(1); }   // the level whose test it belongs to (some N4 grammar is asked under an n5- id)
  function setLv(id) {
    var l = WIX[id] && wqLv(id); if (!l || l === LEVEL) return;
    LEVEL = l; WD = null; wdP = null; if (D) D.wsrc = wqSrc[l];
  }
  function wqBoot() {
    WIX = {}; PARTS = JSON.parse(app.getAttribute('data-parts'));
    try { history.scrollRestoration = 'manual'; } catch (e) {}
    var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    wqIndex().then(function () {
      fixReview();
      app._booted = 1;
      wqRoute(!!nav && (nav.type === 'reload' || nav.type === 'back_forward'));
      track('wrong_view', { n: wqAll().length });
    }).catch(loadFail);
    addEventListener('popstate', function () {
      if (location.hash !== '#redo') { if (WQL) return; quit('back'); }
      wqRoute(true);
    });
    // Another tab, or this page kept by the browser: the record may have moved on.
    // The row under the pointer or the focus says which level's word meanings a tap asks for.
    ['pointerover', 'pointerdown', 'focusin'].forEach(function (ev) { app.addEventListener(ev, function (e) { var li = WQL && e.target.closest && e.target.closest('.wq-i'); if (li) setLv(li.getAttribute('data-id')); }, true); });
    document.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.wq-mb')) wqMenu(null); });
    document.addEventListener('keydown', function (e) { var b = e.key === 'Escape' && app.querySelector('.wq-dots[aria-expanded="true"]'); if (b) { wqMenu(null); b.focus(); } });
    var go = document.getElementById('wq-go');
    if (go) go.addEventListener('click', wqAsk);
  }
  // The index of each level the record has questions of (a level that comes with a sync is fetched then).
  function wqIndex() {
    var src = JSON.parse(app.getAttribute('data-ix')), need = {};
    Object.keys(S.review).concat(S.session ? S.session.ids : []).forEach(function (id) { var p = id.slice(0, 2); if (src[p] && !WIX[id]) need[p] = 1; });
    return Promise.all(Object.keys(need).filter(function (p) { return !wqGot[p]; }).map(function (p) {
      return fetch(src[p]).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) { wqGot[p] = 1; for (var k in d) WIX[k] = d[k]; });
    }));
  }
  // The last wrong pick of a question: its answer, or what record() kept of it. null = none is known.
  function wqMiss(id) {
    var a = (S.answers[id] || []).filter(function (x) { return !x.ok; });
    return a[a.length - 1] || (S.review[id] || {}).w || null;
  }
  // n = times missed; of / x: how far that number can be trusted (wqTimes).
  function wqAll() {
    return T.alive(S, function (id) { return WIX[id] ? WIX[id][1] : 0; }).map(function (id) {
      var a = S.answers[id] || [], v = S.review[id], l = wqMiss(id) || a[a.length - 1];
      return { id: id, lv: wqLv(id), g: WQ_P[WIX[id][0]], n: a.filter(function (x) { return !x.ok; }).length + (v.m || 0), of: a.length, x: v.m == null ? 0 : v.p ? 2 : 1, t: l ? l.t : 0, gs: l && l.ok && l.g, due: v.due || 0 };
    });
  }
  // Every miss is counted since 2026-12-24 (record()); before that only the last KEEP_ANSWERS answers told, so an older
  // question says how many of those, or at least how many.
  function wqTimes(x) {
    var once = x.n === 1;
    if (!x.of) return '';
    if (!x.n) return x.gs ? t('猜对', 'Guessed right') : t('最近都答对', 'Right lately');
    if (x.x === 2) return t('至少答错 ' + x.n + ' 次', once ? 'Missed at least once' : 'Missed at least ' + x.n + ' times');
    if (!x.x && x.of >= KEEP_ANSWERS) return t('近 ' + x.of + ' 次答错 ' + x.n + ' 次', 'Missed ' + x.n + ' of the last ' + x.of);
    return t('答错 ' + x.n + ' 次', once ? 'Missed once' : 'Missed ' + x.n + ' times');
  }
  function wqF() {
    var p = new URLSearchParams(location.search), lv = p.get('lv'), g = p.get('g');
    return { lv: WQ_LV.indexOf(lv) >= 0 ? lv : '', g: WQ_NM[g] ? g : '', s: p.get('s') === 'most' ? 'most' : '' };
  }
  function wqPick(all) {
    var f = wqF();
    return all.filter(function (x) { return (!f.lv || x.lv === f.lv) && (!f.g || x.g === f.g); })
      .sort(function (a, b) { return (f.s && b.n - a.n) || b.t - a.t || (a.id < b.id ? -1 : 1); });
  }
  function wqSigOf(all) { return all.map(function (x) { return x.id + x.n + x.t; }).join(); }
  // Where the reader is in the list, for the way back from a set, a lesson or a reload.
  function wqPos() { try { sessionStorage.setItem(WQ_POS, JSON.stringify({ q: location.search, n: wqN, y: Math.round(window.scrollY), o: Object.keys(wqOpen) })); } catch (e) {} }
  function wqRoute(back) {
    var s = S.session;
    if (location.hash === '#redo') {
      if (s && s.ids && s.ids.length && s.ids.every(function (id) { return WIX[id]; }) && (s.i < s.ids.length || s.ids.length > 1)) {
        return wqNeed(s.ids).then(function () {
          if (s.i < s.ids.length) resumed();
          if (!S.session || !S.session.ids.every(function (id) { return Q[id]; })) return wqBack();
          WQL = false; ask();
        }).catch(loadFail);
      }
      history.replaceState(null, '', location.pathname + location.search);
    }
    var pos = null;
    if (back) try { pos = JSON.parse(sessionStorage.getItem(WQ_POS)); } catch (e) {}
    if (!pos || pos.q !== location.search) return wqList();
    // The rows that were open open again first: the place on the page depends on their height.
    var show = function () { wqN = pos.n || WQ_PAGE; wqOpen = {}; (pos.o || []).forEach(function (id) { if (Q[id]) wqOpen[id] = 1; }); wqList(pos.y || 0); };
    return pos.o && pos.o.length ? wqNeed(pos.o.filter(function (id) { return WIX[id]; })).then(show, show) : show();
  }
  function wqBack() {
    if (history.state && history.state.wq) return history.back();   // → popstate
    history.replaceState(null, '', location.pathname + location.search);
    wqRoute(true);
  }
  function wqList(y) {
    S.session = null; try { sessionStorage.removeItem(WQ_SET); } catch (e) {}   // a set left half-way is put down; its answers are kept
    WQL = true; cur = null; curs = null; wqGone = {};
    if (y == null) { wqN = WQ_PAGE; wqOpen = {}; }
    view(true);
    var all = wqAll();
    if (!all.length) app.innerHTML = '<div class="wq-none"><h2>' + t('暂时还没有错题', 'No missed questions yet') + '</h2><p>' + t('练习中答错的题目会自动收录到这里，方便你随时回顾和巩固。', 'Questions you miss in practice are collected here, so you can look them up and practise them any time.') +
      '</p><p><a class="q-btn q-btn-primary" data-lvgo="{l}-practice/" href="' + LESSON_BASE + (window.jpLevel ? window.jpLevel() : 'N5').toLowerCase() + '-practice/">' + t('去做练习', 'Go to practice') + '</a></p></div>';
    else {
      var f = wqF(), sel = function (k, label, xs) {
        return '<select class="wq-sel" data-act="wq-' + k + '" aria-label="' + label + '">' + xs.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === f[k] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
      };
      app.innerHTML = '<div class="wq-bar" role="group" aria-label="' + t('筛选和排序', 'Filter and sort') + '">' +
        sel('lv', t('JLPT 级别', 'JLPT level'), [['', t('全部级别', 'All levels')]].concat(WQ_LV.map(function (l) { return [l, l]; }))) +
        sel('g', t('题型', 'Part'), [['', t('全部题型', 'All parts')]].concat(WQ_P.map(function (g) { return [g, t(WQ_NM[g][0], WQ_NM[g][1])]; }))) +
        sel('s', t('排序', 'Sort'), [['', t('最近答错', 'Latest miss')], ['most', t('错误次数最多', 'Most missed')]]) +
        '</div><div class="wq-body"></div>';
      wqDraw(all);
    }
    wqHead(all);
    window.scrollTo(0, y || 0);
  }
  // keep: the last one was just taken off and can still be put back.
  function wqHead(all, keep) {
    var go = document.getElementById('wq-go'), n = document.getElementById('wq-n'), has = keep || all.length > 0;
    if (go) { go.hidden = !has; go.disabled = !wqPick(all).length; }
    if (!n) return;
    n.closest('p').hidden = !has;
    if (!has) { n.innerHTML = ''; return; }
    n.innerHTML = t('共 <b>' + all.length + '</b> 道错题', '<b>' + all.length + '</b> missed question' + (all.length === 1 ? '' : 's'));
  }
  // The rows (the filter row above stays, so a select keeps the focus).
  function wqDraw(all) {
    all = all || wqAll(); wqSig = wqSigOf(all);
    var f = wqF(), list = wqPick(all), box = app.querySelector('.wq-body'), h = '';
    if (!list.length) h = '<div class="wq-none"><h2>' + t('没有符合条件的错题', 'No missed questions match') + '</h2><p>' + t('试试调整筛选条件。', 'Try a different filter.') + '</p><p><button class="q-btn" data-act="wq-clear">' + t('清除筛选', 'Clear the filter') + '</button></p></div>';
    else {
      if (f.lv || f.g) h = '<p class="wq-found"><span role="status">' + t('筛选后显示 <b>' + list.length + '</b> 道', 'Showing <b>' + list.length + '</b>') + '</span><button class="q-link" data-act="wq-clear">' + t('清除筛选', 'Clear the filter') + '</button></p>';
      h += '<ul class="wq-list">' + list.slice(0, wqN).map(wqRow).join('') + '</ul>';
      if (list.length > wqN) h += wqNext(list.length - wqN);
    }
    box.innerHTML = h;
    [].forEach.call(box.querySelectorAll('.wq-i.on'), wqAfter);
  }
  function wqRow(x) {
    var d = WIX[x.id], on = !!wqOpen[x.id] && !!Q[x.id], ck = x.g === 'choukai', n = wqTimes(x);
    return '<li class="wq-i' + (on ? ' on' : '') + '" data-id="' + x.id + '"><div class="wq-h"><span class="wq-k">' + x.lv + ' · ' + t(WQ_NM[x.g][0], WQ_NM[x.g][1]) + '</span><span class="wq-t">' + n + (x.t ? (n ? ' · ' : '') + dnDay(x.t).replace(/ (?=[年月日])|([年月]) /g, '$1') : '') + '</span></div>' +
      '<div class="wq-q"><div class="wq-s" lang="ja">' + (ck ? ICO_EAR : '') + d[2] + '</div>' + (d[3] ? '<div class="wq-x" lang="ja">' + d[3] + '</div>' : '') + '</div>' +
      '<div class="wq-a"><button class="q-link" data-act="wq-open" aria-expanded="' + on + '">' + (on ? t('收起解析', 'Hide') : t('查看解析', 'Explanation')) + '</button>' +
      '<button class="q-link" data-act="wq-redo">' + t('重做此题', 'Redo this one') + '</button>' +
      '<span class="wq-mb"><button class="wq-dots" data-act="wq-menu" aria-expanded="false" aria-label="' + t('更多', 'More') + '"><span aria-hidden="true">···</span></button></span></div>' +
      '<div class="wq-b q-feedback"' + (on ? '>' + wqWhole(Q[x.id]) : ' hidden>') + '</div></li>';
  }
  // What goes under a row's buttons: the options and the explanation, as after answering (whySecs, moreSec) — a long
  // passage stays folded. The question itself stands in the row already and stays where it is (aileen, 2026-12-24).
  // It is about the last wrong pick, also once the question was got right since.
  function wqWhole(q) {
    setLv(q.id);
    var l = (S.answers[q.id] || []).slice(-1)[0], m = wqMiss(q.id), a = m || l, c = a && a.c != null ? a.c : null, ok = !m && !!l, P = q.passage && D.passages[q.passage], h;
    if (isCk(q)) h = ckShown(q, { c: c }, false);
    else {
      h = P ? '<details class="q-revpass"' + (plainJa(P.html).length <= 420 ? ' open' : '') + '><summary>' + t('原文', 'Text') + '</summary>' + passageHtml(q) + (P.au ? listenBtn(P.au) : '') + '</details>' : '';
      h += '<ol class="q-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><div class="q-opt' + (i === q.answer ? ' q-ok' : i === c ? ' q-bad' : '') + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span>' + okjOf(q, i) + '</div></li>'; }).join('') + '</ol>';
    }
    h += '<div class="q-verdict q-vd-plain"><span class="q-vtext">' + t('答案解析', 'Explanation') + '</span>' +
      ((m && m.c == null) || (m && l && l.ok && !l.g) ? '<span class="q-vtools"><small>' + [m.c == null ? t('上次错选：不会', 'Your last miss: “I don’t know”') : '', l && l.ok && !l.g ? t('最近一次重练已答对', 'Right the last time you redid it') : ''].filter(Boolean).join(' · ') + '</small></span>' : '') + '</div>';
    if (q.type === 'narabe') h += '<p class="q-order" lang="ja">' + t('正确顺序：', 'Right order: ') + q.order.map(function (i) { return q.options[i]; }).join(' → ') + '</p>';
    var W = whySecs(q, c, ok, m && whyRecord(q.id) ? missWhy(q, m.y) : '');
    return h + '<div class="q-explain">' + W.h + (W.lq ? '<div class="q-sec q-sec-script">' + ckScript(q, true) + '</div>' : '') + moreSec(q, W, true) +
      '<div class="q-acts">' + aiActs('wq-ai', q.id, ok, W.mineI) + '<span class="q-acts-r">' + noteBtn(q) + quizShareBtn(q) + favBtn(q) + '</span></div>' +
      (HAS_NOTES ? '<div class="q-tools">' + notesMount(q, ok) + '</div>' : '') + '</div>';
  }
  function wqAfter(li) {
    var q = Q[li.getAttribute('data-id')], my = li.querySelector('.q-my-done'), a = q && wqMiss(q.id);
    if (!q) return;
    linkWords(li.querySelector('.q-sent .q-full'), q);
    if (my && a) whyAfter(my, q, a.y, false);
  }
  function wqToggle(li, then) {
    var id = li.getAttribute('data-id'), b = li.querySelector('.wq-b'), btn = li.querySelector('[data-act="wq-open"]'), on = !wqOpen[id];
    var set = function (o) { li.classList.toggle('on', o); btn.setAttribute('aria-expanded', o); btn.textContent = o ? t('收起解析', 'Hide') : t('查看解析', 'Explanation'); };
    if (!on) { delete wqOpen[id]; ckStop(); set(false); b.hidden = true; b.innerHTML = ''; return; }
    wqOpen[id] = 1; b.hidden = false; b.innerHTML = '<p class="q-muted">' + t('载入中…', 'Loading…') + '</p>'; btn.setAttribute('aria-expanded', 'true');
    wqNeed([id]).then(function () {
      if (!wqOpen[id] || !li.isConnected) return;
      if (!Q[id]) throw 0;
      b.innerHTML = wqWhole(Q[id]); set(true); wqAfter(li);
      track('wrong_open', { type: Q[id].type, level: LEVEL });
      if (then) then();
    }).catch(function () { delete wqOpen[id]; set(false); b.innerHTML = '<p class="q-muted">' + t('载入失败，再点一次试试。', 'Couldn’t load it — try again.') + '</p>'; });
  }
  // The data of the questions asked for: each level's file of that part, once.
  var wqP = {};
  function wqNeed(ids) {
    var ks = {};
    ids.forEach(function (id) { if (!Q[id] && WIX[id]) ks[wqLv(id) + ' ' + WQ_P[WIX[id][0]]] = 1; });
    return Promise.all(Object.keys(ks).map(function (k) {
      var p = k.split(' ');
      return wqP[k] || (wqP[k] = fetch(PARTS[p[0]][p[1]]).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) {
        if (!D) D = { types: {}, groups: {}, refs: {}, passages: {}, questions: [] };
        ['types', 'groups', 'refs', 'passages'].forEach(function (x) { for (var y in d[x]) D[x][y] = d[x][y]; });
        wqSrc[p[0]] = d.wsrc; if (LEVEL === p[0]) D.wsrc = d.wsrc;
        d.questions.forEach(function (q) { if (!q.pre && !Q[q.id]) { Q[q.id] = q; D.questions.push(q); } });   // its copy in the lower level's file is marked 预习
      }).catch(function (e) { delete wqP[k]; throw e; }));
    })).then(function () {
      prune();
      ALL = D ? D.questions.filter(function (q) { return S.reported.indexOf(q.id) < 0; }) : [];
    });
  }
  // 错题重练 asks how many first (aileen, 2026-12-24): the numbers there are questions for, at most 50 as everywhere;
  // up to five are simply begun. The choice is kept for the next time (prefs.wqn), apart from the practice pages' own.
  function wqAsk() {
    var f = wqF(), n = wqPick(wqAll()).length, xs = [5, 10, 20, 50].filter(function (x) { return x < n; }), was = S.prefs.wqn || setSize();
    if (n <= 5) return wqGo(null, n);
    if (n <= 50) xs.push(n);
    var on = xs.filter(function (x) { return x <= was; }).pop() || xs[0];
    if (was >= n && n <= 50) on = n;
    var scope = [f.lv, f.g && t(WQ_NM[f.g][0], WQ_NM[f.g][1])].filter(Boolean).join(' · ') || t('全部错题', 'All missed questions');
    var box = askBox('', t('开始练习', 'Start'), function () {
      var v = +box.querySelector('input:checked').value;
      if (v !== S.prefs.wqn) { S.prefs.wqn = v; save(); }
      wqGo(null, v);
    }, '<h2>' + t('错题重练', 'Redo missed questions') + '</h2><dl class="wq-ask"><div><dt>' + t('当前范围', 'From') + '</dt><dd>' + scope + '</dd></div><div><dt>' + t('可练习', 'There are') + '</dt><dd>' + t(n + ' 道', n) + '</dd></div></dl>' +
      '<fieldset class="wq-n"><legend>' + t('练习题量', 'How many') + '</legend>' + xs.map(function (x) { return '<label><input type="radio" name="wq-n" value="' + x + '"' + (x === on ? ' checked' : '') + '><span>' + (x === n ? t('全部 ' + n + ' 题', 'All ' + n) : t(x + ' 题', x)) + '</span></label>'; }).join('') + '</fieldset>');
    track('wrong_ask', { n: n, lv: f.lv || 'all', g: f.g || 'all' });
  }
  // One question, or a set of what the filter shows — due ones first, then those answered longest ago, a passage's
  // missed questions together.
  function wqGo(one, n) {
    var go = document.getElementById('wq-go'); if (go) go.disabled = true;
    if (WQL) wqPos();
    if (n) app._wqn = n; else n = app._wqn || S.prefs.wqn || setSize();
    var slow = setTimeout(function () { app.setAttribute('aria-busy', 'true'); }, 250), xs, ids;
    (window.jpSync && window.jpSync.fresh ? window.jpSync.fresh(30000, 4000) : Promise.resolve()).then(function () {
      xs = one ? [] : wqPick(wqAll()); var at = now();
      xs.sort(function (a, b) { var x = a.due <= at, y = b.due <= at; return x !== y ? (x ? -1 : 1) : x ? a.due - b.due : lastT(a.id) - lastT(b.id); });
      ids = one ? [one] : xs.slice(0, n).map(function (x) { return x.id; });
      return wqNeed(ids);
    }).then(function () {
      clearTimeout(slow); app.removeAttribute('aria-busy'); if (go) go.disabled = false;
      var all = xs.map(function (x) { return x.id; }), out = [];
      ids.forEach(function (id) {
        var q = Q[id]; if (!q || out.length >= n || out.indexOf(q) >= 0) return;
        if (one || !q.passage) out.push(q);
        else ALL.forEach(function (y) { if (y.passage === q.passage && all.indexOf(y.id) >= 0) out.push(y); });
      });
      if (!out.length) return wqList(window.scrollY);
      track('wrong_redo', { how: one ? 'one' : 'set', n: out.length, lv: wqF().lv || 'all', g: wqF().g || 'all' });
      WQL = false;
      if (!(history.state && history.state.wq)) history.pushState({ wq: 1 }, '', location.pathname + location.search + '#redo');
      start('redo', one ? out : arrange(out));
    }).catch(function () { clearTimeout(slow); app.removeAttribute('aria-busy'); if (go) go.disabled = false; wqFail(one); });
  }
  function wqFilter(k, v) {
    var p = new URLSearchParams(location.search);
    if (k === 'clear') { p.delete('lv'); p.delete('g'); } else if (v) p.set(k, v); else p.delete(k);
    var qs = p.toString();
    history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : ''));
    wqN = WQ_PAGE; wqOpen = {}; wqGone = {}; ckStop();
    var all = wqAll(), f = wqF();
    ['lv', 'g', 's'].forEach(function (x) { var el = app.querySelector('[data-act="wq-' + x + '"]'); if (el) el.value = f[x]; });
    wqDraw(all); wqHead(all);
    track('wrong_filter', { k: k, lv: f.lv || 'all', g: f.g || 'all', s: f.s || 'last', n: wqPick(all).length });
  }
  // ··· : what is used seldom.
  function wqMenu(btn) {
    var open = app.querySelector('.wq-menu'), was = open && open.parentNode.querySelector('.wq-dots');
    if (open) { open.remove(); was.setAttribute('aria-expanded', 'false'); }
    if (!btn || btn === was) return;
    var id = btn.closest('.wq-i').getAttribute('data-id'), it = function (a, tx) { return '<button data-act="' + a + '">' + tx + '</button>'; };
    btn.setAttribute('aria-expanded', 'true');
    btn.insertAdjacentHTML('afterend', '<div class="wq-menu">' + it('wq-fav', isFav(id) ? t('取消收藏', 'Remove from saved') : t('收藏', 'Save')) + (HAS_NOTES ? it('wq-note', t('添加笔记', 'Add a note')) : '') + it('wq-del', t('已经会了，移出错题本', 'I’ve got it — remove')) + '</div>');
    var m = btn.nextSibling, r = m.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 8 && btn.getBoundingClientRect().top > r.height + 80) m.classList.add('up');
    m.firstChild.focus({ preventScroll: true });
  }
  function wqAct(act, el) {
    var li = el.closest('.wq-i'), id = li && li.getAttribute('data-id');
    if (id) setLv(id);
    if (act === 'wq-open') wqToggle(li);
    else if (act === 'wq-redo') wqGo(id);
    else if (act === 'wq-menu') wqMenu(el);
    else if (act === 'wq-clear') { wqFilter('clear'); var s0 = app.querySelector('.wq-sel'); if (s0) s0.focus({ preventScroll: true }); }
    else if (act === 'wq-page') wqMore();
    else if (act === 'wq-ai') { var a = wqMiss(id) || (S.answers[id] || []).slice(-1)[0] || {}, q = Q[id]; aiExplain(q, a.c, a.g, D.types[q.type].ja, D.passages, el.getAttribute('data-mode')); }
    else if (act === 'wq-fav') {
      var on = !isFav(id), fb = li.querySelector('.q-fav[data-act="fav"]');
      S.fav[id] = on ? Date.now() : -Date.now(); save(); wqMenu(null);
      if (fb) fb.outerHTML = favBtn({ id: id });
      wqSay(li, on ? t('已收藏', 'Saved') : t('已取消收藏', 'Removed from saved'));
      track('quiz_fav', { on: on ? 1 : 0, type: Q[id] ? Q[id].type : '' });
    }
    else if (act === 'wq-note') {
      wqMenu(null);
      var nt = function () { var nb = li.querySelector('[data-act="note"]'); if (nb) setTimeout(function () { nb.click(); }, 150); };
      if (wqOpen[id]) nt(); else wqToggle(li, nt);
    }
    // Taken off the list: the answers stay, and it can be put back until the list is drawn again.
    else if (act === 'wq-del') {
      if (wqOpen[id]) wqToggle(li);
      wqGone[id] = S.review[id]; delete S.review[id]; save(); wqSig = wqSigOf(wqAll());
      li.className = 'wq-i wq-gone'; li.innerHTML = '<span role="status">' + t('已移出错题本，做题记录还在。', 'Taken off the list. Your answers are kept.') + '</span> <button class="q-link" data-act="wq-undo">' + t('撤销', 'Undo') + '</button>';
      li.querySelector('button').focus({ preventScroll: true });
      wqCount(); track('wrong_remove', { level: LEVEL });
    }
    else if (act === 'wq-undo') {
      if (!wqGone[id]) return;
      S.review[id] = wqGone[id]; delete wqGone[id]; save();
      var all = wqAll(), x = all.filter(function (y) { return y.id === id; })[0]; wqSig = wqSigOf(all);
      if (x) li.outerHTML = wqRow(x);
      wqCount(); track('wrong_undo', { level: LEVEL });
    }
  }
  function wqCount() { var all = wqAll(), b = app.querySelector('.wq-found b'); wqHead(all, true); if (b) b.textContent = wqPick(all).length; }
  // The next rows go under the ones there: what is open or playing stays as it is.
  function wqMore() {
    var ul = app.querySelector('.wq-list'), have = {}, list = wqPick(wqAll());
    [].forEach.call(ul.children, function (li) { have[li.getAttribute('data-id')] = 1; });
    var rest = list.filter(function (x) { return !have[x.id]; }), add = rest.slice(0, WQ_PAGE);
    wqN += WQ_PAGE;
    if (add.length) { ul.insertAdjacentHTML('beforeend', add.map(wqRow).join('')); ul.querySelector('[data-id="' + add[0].id + '"] button').focus({ preventScroll: true }); }
    var p = app.querySelector('.wq-next'); if (rest.length > add.length) p.outerHTML = wqNext(rest.length - add.length); else p.remove();
    track('wrong_page', { n: wqN });
  }
  function wqNext(n) { return '<p class="wq-next"><button class="q-btn" data-act="wq-page">' + t('加载更多', 'Load more') + ' <span class="q-muted">' + t('还有 ' + n + ' 道', n + ' left') + '</span></button></p>'; }
  function wqFail(id) {
    var li = id && app.querySelector('.wq-i[data-id="' + id + '"]'), tx = t('题目载入失败，再点一次试试。', 'Couldn’t load the questions — try again.');
    if (li) return wqSay(li, tx);
    var box = WQL && app.querySelector('.wq-body'); if (!box) return loadFail();
    box.insertAdjacentHTML('afterbegin', '<p class="wq-err" role="alert">' + tx + '</p>');
    setTimeout(function () { var e = app.querySelector('.wq-err'); if (e) e.remove(); }, 5000);
  }
  function wqSay(li, tx) {
    var old = li.querySelector('.wq-say'); if (old) old.remove();
    li.querySelector('.wq-mb').insertAdjacentHTML('beforebegin', '<span class="wq-say" role="status">' + tx + '</span>');
    var s = li.querySelector('.wq-say'); setTimeout(function () { s.remove(); }, 2500);
  }
  // Progress from the account, an import, or another tab: the list is drawn again only when it says something else.
  function wqTakeState(s) {
    // epoch = the progress was cleared or replaced: the set here goes too.
    var mine = S.session, gone = (s.epoch || 0) !== (S.epoch || 0);
    S = s; S.session = gone ? null : mine; store();
    if (!app._booted) return;
    wqIndex().then(function () {
      prune();
      if (D) ALL = D.questions.filter(function (q) { return S.reported.indexOf(q.id) < 0; });
      if (WQL) { if (wqSigOf(wqAll()) !== wqSig) wqList(window.scrollY); }
      else if (!S.session && mine) wqBack();
      else trimSession(true);
    }, function () {});
  }
  // Saved questions, newest first, with a filter by part.
  var favGroup = '';
  function favList() {
    view(false);
    var every = favs();
    var groups = Object.keys(D.groups).filter(function (g) { return every.some(function (q) { return grpOf(q) === g; }); });
    if (groups.indexOf(favGroup) < 0) favGroup = '';
    var list = favGroup ? every.filter(function (q) { return grpOf(q) === favGroup; }) : every;
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button><span>' + t('我的收藏 · ', 'Saved · ') + every.length + t(' 题', '') + '</span><span></span></div><div class="q-card q-summary">';
    if (groups.length > 1) h += '<div class="q-filter" role="group" aria-label="' + t('按部分筛选', 'Filter by part') + '">' + [''].concat(groups).map(function (g) {
      var n = g ? every.filter(function (q) { return grpOf(q) === g; }).length : every.length;
      return '<button class="q-btn q-filter-btn" data-act="fav-group" data-k="' + g + '" aria-pressed="' + (g === favGroup) + '">' + (g ? esc(bi(D.groups[g])) : t('全部', 'All')) + ' <span class="q-muted">' + n + '</span></button>';
    }).join('') + '</div>';
    if (!every.length) h += '<p>' + t('还没有收藏。答完一道题后点 ☆ 收藏。', 'Nothing saved yet. After answering a question, tap ☆ Save.') + '</p>';
    else h += '<p><button class="q-btn q-btn-primary" data-act="fav-start" data-k="' + favGroup + '">' + (favGroup ? t('练收藏的' + bi(D.groups[favGroup]), 'Practise saved ' + bi(D.groups[favGroup])) : t('练收藏的题', 'Practise saved questions')) + '</button></p><ul class="q-sumlist">' + list.map(function (q) {
      var a = S.answers[q.id] || [], last = a[a.length - 1];
      var mine = !last ? '' : last.ok ? (last.g ? t('上次猜对', 'Last time: guessed right') : t('上次答对', 'Last time: right')) : last.c == null ? t('上次不会', 'Last time: didn’t know') : t('上次选 ', 'Last time: ') + '<span lang="ja">' + q.options[last.c] + '</span>';
      return '<li><div lang="ja" class="q-sumstem">' + sumLabel(q) + '</div>' +
        '<div class="q-muted">' + (mine ? mine + ' · ' : '') + t('答案 ', 'Answer: ') + '<span lang="ja">' + q.options[q.answer] + okjOf(q, q.answer) + '</span></div>' +
        '<details class="q-rl-more"><summary>' + t('解析', 'Explanation') + '</summary>' + (isCk(q) ? ckPlayer(q) + ckScript(q) : '') + whyHtml(q.why) + kjHtml(q) + (q.tr ? '<p class="q-muted">' + esc(bi(q.tr)) + '</p>' : '') + wholeHtml(q, D.passages) +
        pointsHtml(q) + '<button class="q-btn" data-act="unfav" data-k="' + q.id + '">' + t('取消收藏', 'Remove from saved') + '</button></details></li>';
    }).join('') + '</ul>';
    app.innerHTML = h + '</div>';
    toTop();
  }

  // 做过的题 (2026-12-18, a reader: "有些做过的题目想再去看看"): every question answered on
  // this page, latest first, under the day it was last answered. A row is light — its
  // options, the reader's choice and the explanation are written when it is opened
  // (dnFill), so a list of hundreds costs little. `#done` opens it (from /progress/).
  var dnGroup = '', dnMiss = false, dnShow = 40;
  function dnDay(ts) {
    var d = new Date(ts * 1000), a = new Date();
    var diff = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (diff <= 0) return t('今天', 'Today');
    if (diff === 1) return t('昨天', 'Yesterday');
    if (diff < 7) return t(diff + ' 天前', diff + ' days ago');
    var y = d.getFullYear() !== a.getFullYear();
    return EN ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate() + (y ? ', ' + d.getFullYear() : '')
      : (y ? d.getFullYear() + ' 年 ' : '') + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }
  function dnMissed(q) { return (S.answers[q.id] || []).some(function (a) { return !a.ok; }); }
  function doneList(from) {
    view(false);
    var every = ALL.filter(function (q) { return seen(q.id); }).sort(function (a, b) { return lastT(b.id) - lastT(a.id); });
    var groups = Object.keys(D.groups).filter(function (g) { return every.some(function (q) { return grpOf(q) === g; }); });
    if (groups.indexOf(dnGroup) < 0) dnGroup = '';
    var inG = dnGroup ? every.filter(function (q) { return grpOf(q) === dnGroup; }) : every, missN = inG.filter(dnMissed).length;
    if (!missN) dnMiss = false;
    var list = dnMiss ? inG.filter(dnMissed) : inG;
    if (from) { dnShow = 40; track('done_list', { level: LEVEL, from: from, n: every.length }); }
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + backTx() + '</button><span>' + t('做过的题 · ', 'Answered · ') + every.length + t(' 题', '') + '</span><span></span></div><div class="q-card q-summary q-dn">';
    // One row: the parts (one always chosen), then a single switch for "only the ones I missed"
    // (aileen, 2026-12-18: a second row "right and wrong | only missed" read as a second 全部).
    // With the switch on, the numbers on the parts count missed questions too.
    var pool = dnMiss ? every.filter(dnMissed) : every;
    h += '<div class="q-filter q-dn-filter" role="group" aria-label="' + t('筛选', 'Filter') + '">';
    if (groups.length > 1) h += [''].concat(groups).map(function (g) {
      var n = g ? pool.filter(function (q) { return grpOf(q) === g; }).length : pool.length;
      return '<button class="q-btn q-filter-btn" data-act="dn-group" data-k="' + g + '" aria-pressed="' + (g === dnGroup) + '"' + (n ? '' : ' disabled') + '>' + (g ? esc(bi(D.groups[g])) : t('全部', 'All')) + ' <span class="q-muted">' + n + '</span></button>';
    }).join('');
    if (missN) h += '<button class="q-btn q-dn-only" role="switch" data-act="dn-miss" data-k="' + (dnMiss ? '' : '1') + '" aria-checked="' + dnMiss + '">' + t('只看答错过的', 'Only ones I missed') + (dnMiss ? '' : ' <span class="q-muted">' + missN + '</span>') + '</button>';
    h += '</div>';
    if (!every.length) h += '<p>' + t('还没有做过题。', 'Nothing answered yet.') + '</p><p><button class="q-btn q-btn-primary" data-act="daily">' + t('做今日练习', 'Today’s practice') + '</button></p>';
    else {
      var day = '';
      h += '<p class="q-muted q-small">' + t('按最近一次作答的时间排，新的在前。点「答案和解析」看选项、你的选择和讲解。', 'Latest first, by when you last answered. Open “Answer and explanation” for the options, your choice and the explanation.') + '</p><ul class="q-sumlist">' + list.slice(0, dnShow).map(function (q) {
        var a = S.answers[q.id], last = a[a.length - 1], dl = dnDay(last.t), head = dl === day ? '' : '<li class="q-dn-day">' + dl + '</li>';
        day = dl;
        var mine = last.ok ? (last.g ? t('猜对', 'guessed right') : t('答对', 'right')) : last.c == null ? t('不会', 'didn’t know') : t('你选 ', 'you chose ') + '<span lang="ja">' + q.options[last.c] + '</span>';
        return head + '<li><div class="q-sumstem q-dn-stem"><span class="q-dn-mark ' + (last.ok ? 'q-v-ok">' + (last.g ? '△' : '✓') : 'q-v-bad">✗') + '</span><span lang="ja">' + sumLabel(q) + '</span></div>' +
          '<div class="q-muted q-dn-meta">' + esc(bi(D.types[q.type])) + ' · ' + mine + (a.length > 1 ? ' · ' + t('做过 ' + (a.length >= KEEP_ANSWERS ? KEEP_ANSWERS + ' 次以上' : a.length + ' 次'), (a.length >= KEEP_ANSWERS ? KEEP_ANSWERS + '+' : a.length) + ' tries') : '') + (S.review[q.id] ? ' · ' + t('在错题本里', 'on the review list') : '') + '</div>' +
          '<details class="q-rl-more" data-dn="' + q.id + '"><summary>' + t('答案和解析', 'Answer and explanation') + '</summary></details></li>';
      }).join('') + '</ul>';
      if (list.length > dnShow) h += '<p><button class="q-btn" data-act="dn-more">' + t('再显示 40 题', 'Show 40 more') + ' <span class="q-muted">' + t('还有 ' + (list.length - dnShow), (list.length - dnShow) + ' left') + '</span></button></p>';
    }
    app.innerHTML = h + '</div>';
    if (from) toTop();
  }
  function dnFill(d) {
    var q = Q[d.getAttribute('data-dn')];
    if (!q || d.querySelector('.q-dn-body')) return;
    var a = S.answers[q.id] || [], last = a[a.length - 1] || {}, h = '<div class="q-dn-body">';
    if (isCk(q)) h += ckPlayer(q) + ckScript(q);
    else {
      if (q.passage) h += '<details class="q-tr" open><summary>' + t('原文', 'The text') + '</summary>' + passageHtml(q) + '</details><div class="q-stem" lang="ja">' + stemHtml(q).replace(/<button[^>]*>(★)?<\/button>/g, function (m, st) { return st ? '★' : '＿'; }) + '</div>';
      h += '<ol class="q-dn-opts" lang="ja">' + q.options.map(function (o, i) {
        return '<li class="' + (i === q.answer ? 'q-dn-right' : !last.ok && i === last.c ? 'q-dn-mine' : '') + '">' + o + okjOf(q, i) + (i === q.answer ? ' <span class="q-v-ok">✓</span>' : !last.ok && i === last.c ? ' <span class="q-v-bad">✗ ' + t('你的答案', 'your answer') + '</span>' : '') + '</li>';
      }).join('') + '</ol>';
    }
    if (isCk(q)) h += '<p>' + t('答案 ', 'Answer: ') + (q.answer + 1) + ' <span lang="ja">' + q.options[q.answer] + okjOf(q, q.answer) + '</span></p>';
    h += whyHtml(q.why) + kjHtml(q) + (q.tr ? '<p class="q-muted">' + esc(bi(q.tr)) + '</p>' : '') + wholeHtml(q, D.passages) + pointsHtml(q) + favBtn(q);
    d.insertAdjacentHTML('beforeend', h + '</div>');
    track('done_open', { level: LEVEL, type: q.type });
  }
  app.addEventListener('toggle', function (e) { var d = e.target; if (d && d.open && d.getAttribute && d.getAttribute('data-dn')) dnFill(d); }, true);

  // podcast.jpnotes.dev in the reader's language, with UTM tags so the
  // podcast's GA counts it (see podcastUrl in build.js). Two shows: Japanese
  // Daily News filtered to the level (N5/N4 → N5–N4 episodes, N3 and up →
  // N4–N3), and the all-Japanese 日本語で聞くニュース (N3–N2) — not offered at
  // N5/N4, listed first at N2/N1.
  // "Study on the go" (2026-11-30): the level's grammar audio / vocabulary list pages
  // under a finished set, from #quiz-app data-listen (build.js listenAttr: which exist).
  function listenLine() {
    var have = (app.getAttribute('data-listen') || '').split(' '), lv = String(LEVEL || '').toLowerCase();
    if (!/^n[1-5]$/.test(lv)) return '';
    var base = EN ? '/' : '/zh/', out = [];
    if (have.indexOf('ga') >= 0) out.push('<a href="' + base + lv + '-grammar-audio/" data-listen="ga" data-where="result">' + t(LEVEL + ' 语法听读', LEVEL + ' grammar audio') + '</a>');
    if (have.indexOf('vl-' + (EN ? 'en' : 'zh')) >= 0) out.push('<a href="' + base + lv + '-vocabulary-list/" data-listen="vl" data-where="result">' + t(LEVEL + ' 词汇听读（真题考过的词）', LEVEL + ' vocabulary audio (words the real tests used)') + '</a>');
    return out.length ? '<p class="q-podcast q-listen">' + ICO_EAR + t('通勤、走路时也能学：', 'Study on the go: ') + out.join(' · ') + '</p>' : '';
  }
  // The level's news stories (2026-12-18), after a set with reading or listening in it: most
  // readers start a set straight away and never see the tab at the top of the page.
  function newsLink(audio) {
    var lv = String(LEVEL || '').toLowerCase();
    if ((' ' + (app.getAttribute('data-listen') || '') + ' ').indexOf(' news ') < 0) return '';
    return '<a href="' + (EN ? '/' : '/zh/') + lv + (audio ? '-news-audio/' : '-news/') + '" data-listen="' + (audio ? 'news-audio' : 'news') + '" data-where="result">' +
      (audio ? t(LEVEL + ' 日语新闻，先听再对照文字', LEVEL + ' news: listen, then check the text') : t('一篇 ' + LEVEL + ' 日语新闻（有翻译，生词点一下就能查）', 'an ' + LEVEL + ' news story (translated, tap a word to look it up)')) + '</a>';
  }
  function newsLine() {
    var a = newsLink(false);
    return a ? '<p class="q-podcast">' + ICO_BOOK + t('接着读：', 'Read next: ') + a + '</p>' : '';
  }
  function podcastLine() {
    var lv = /^N[45]$/.test(LEVEL || '') ? 'N5-N4' : 'N4-N3', lvTxt = lv.replace('-', '–');
    var utm = 'utm_source=jpnotes&utm_medium=web&utm_campaign=listening&utm_content=listening-result';
    var base = 'https://podcast.jpnotes.dev/' + (EN ? '' : 'zh/');
    var a = function (u, txt) { return '<a href="' + u.replace(/&/g, '&amp;') + '" target="_blank" rel="noopener">' + txt + '</a>'; };
    var main = a(base + '?level=' + lv + '&' + utm, t('每天一则日语新闻（' + lvTxt + '，逐句讲解）', 'a Japanese news story every day (' + lvTxt + ', explained)'));
    var ja = a(base + 'nihongo/?' + utm, t('全日语的「日本語で聞くニュース」（N3–N2）', 'the all-Japanese 日本語で聞くニュース (N3–N2)'));
    var list = /^N[45]$/.test(LEVEL || '') ? main : /^N[12]$/.test(LEVEL || '') ? ja + t('，或', ', or ') + main : main + t('，或', ', or ') + ja;
    var news = newsLink(true);
    // With the stories on the site itself, one link to the podcast is enough.
    if (news) list = news + t('，或播客：', ', or the podcast: ') + (/^N[12]$/.test(LEVEL || '') ? ja : main);
    return '<p class="q-podcast">' + ICO_EAR + t('继续练听力：', 'Keep listening: ') + list + '</p>';
  }

  // Signed out: say once, where progress matters, that it can follow the reader
  // to another device. The button opens the account dialog (settings-modal.js).
  // 同步到其他设备 at the right of the page title (under the opening line on phones) — the title block is outside #quiz-app, so the
  // button gets its own listener (the app's click handler never sees it).
  function headSync(on) {
    var hd = document.querySelector('.quiz-head'); if (!hd) return;
    var b = hd.querySelector('.q-head-sync');
    if (!on) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'q-link q-head-sync';
    b.textContent = t('同步到其他设备 ›', 'Sync to other devices ›');
    b.addEventListener('click', function () { track('account_prompt', { from: 'home' }); window.jpnotesOpenSettings(); });
    var at = hd.querySelector('h1 + p') || hd.querySelector('h1');
    at.parentNode.insertBefore(b, at.nextSibling);
  }
  function signedIn() { try { return !!(JSON.parse(localStorage.getItem('jp_acct')) || {}).token; } catch (e) { return false; } }
  function syncHint(where) {
    if (signedIn() || !window.jpnotesOpenSettings) return '';
    return '<p class="q-sync-hint">' + t('想在手机和电脑上接着做？', 'Want to carry on from your phone or laptop? ') +
      '<button class="q-link" data-act="signin" data-k="' + where + '">' + t('登录，同步进度', 'Sign in to sync your progress') + '</button></p>';
  }
  app.addEventListener('click', function (e) { var w = e.target.closest('a[data-weak]'); if (w) track('mock_next', { level: LEVEL, type: w.getAttribute('data-weak'), n: w.getAttribute('data-n'), mode: M && M.att ? String(M.att.mode) : '' }); });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="signin"]');
    if (!b) return;
    track('account_prompt', { from: b.getAttribute('data-k') });
    window.jpnotesOpenSettings();
  });
  // After a finished set, signed out: a card saying what signing in keeps
  // (A/B sign, launched 2026-11-24: sign-ins after a set 5.6 % → 13.3 % on
  // phones). 以后再说 keeps it (and the hint line) away for 3 days — the key
  // jp_ab_sign is shared with the experiment script's other sign-in prompts.
  // Wording (A/B cp, launched 2026-11-30: sign-ins 12 % → 18 %): the reader's
  // own numbers — "your N answers, M misses and K words are only in this
  // browser" (copy loss); with nothing to count yet, the plain text (save).
  var SIGN_LATER = 'jp_ab_sign';
  function lossLine(N) {
    var zh = [], en = [];
    if (N.ans) { zh.push('答过的 ' + N.ans + ' 道题'); en.push(N.ans + ' answered question' + (N.ans > 1 ? 's' : '')); }
    if (N.miss) { zh.push(N.miss + ' 道错题'); en.push(N.miss + ' question' + (N.miss > 1 ? 's' : '') + ' to review'); }
    if (N.words) { zh.push(N.words + ' 个生词'); en.push(N.words + ' saved word' + (N.words > 1 ? 's' : '')); }
    var j = function (l, sep, and) { return l.length > 1 ? l.slice(0, -1).join(sep) + and + l[l.length - 1] : l[0]; };
    return t((N.ans ? '你' : '你的 ') + j(zh, '、', '和 ') + '都只存在这个浏览器里', 'Your ' + j(en, ', ', ' and ') + (N.ans + N.miss + N.words > 1 ? ' are' : ' is') + ' only in this browser');
  }
  // At most 3 cards a day (2026-11-30: one reader finished 105 sets in a morning and
  // saw it 105 times), each a different way of saying it: 1st the launched loss /
  // save copy, 2nd today's work (copy today), 3rd the review list on another
  // device (copy review). Count per local day in jp_sign_n {d, n}.
  var SIGN_N = 'jp_sign_n', SIGN_MAX = 3;
  function signShown() { try { var x = JSON.parse(localStorage.getItem(SIGN_N)) || {}; return x.d === today() ? +x.n || 0 : 0; } catch (e) { return 0; } }
  function signCard() {
    if (signedIn() || !window.jpnotesOpenSettings) return '';
    try { if ((+localStorage.getItem(SIGN_LATER) || 0) > Date.now()) return ''; } catch (e) {}
    var shown = signShown();
    if (shown >= SIGN_MAX) return '';
    try { localStorage.setItem(SIGN_N, JSON.stringify({ d: today(), n: shown + 1 })); } catch (e) {}
    var N = { ans: Object.keys(S.answers).filter(function (k) { return S.answers[k] && S.answers[k].length; }).length, miss: Object.keys(S.review || {}).length, words: myWords().length };
    // 2026-12-19 (aileen): one quiet card — a fixed title, and the reader's own totals as three
    // figures instead of a sentence (they are the whole site's totals, not this set's). Until then
    // the title itself carried the numbers (A/B cp, launched 11-30) and the day's 2nd / 3rd card
    // had its own wording (today / review); `copy` now says only whether there was anything to count.
    var copy = N.ans || N.miss || N.words ? 'stats' : 'save';
    track('sign_prompt', { where: 'result', copy: copy, n: shown + 1 });
    var fig = function (n, label) { return '<li><b>' + n + '</b><span>' + label + '</span></li>'; };
    return '<div class="sg sg-v2" data-copy="' + copy + '"><div class="sg-t"><p class="sg-h">' + t('保存你的学习进度', 'Save your progress') + '</p>' +
      '<p class="sg-s">' + t('登录后即可跨设备同步学习记录', 'Sign in to sync your study record across devices') + '</p></div>' +
      (copy === 'stats' ? '<ul class="sg-n" aria-label="' + t('累计', 'So far') + '">' + fig(N.ans, t('累计答题', 'Answered so far')) + fig(N.miss, t('错题记录', 'To review')) + fig(N.words, t('生词记录', 'Saved words')) + '</ul>' : '') +
      '<div class="sg-b"><button class="q-btn q-btn-primary" data-act="signin" data-k="ab-sign">' + t('登录并保存进度', 'Sign in and save') + '</button>' +
      '<button class="sg-later" data-act="sign-later">' + t('以后再说', 'Not now') + '</button>' +
      '<span class="sg-free">' + t('免费同步 · 用 Google 或邮箱登录', 'Free · with Google or email') + '</span></div></div>';
  }
  app.addEventListener('click', function (e) {
    var b = e.target.closest('.sg [data-act]');
    if (!b) return;
    var box = b.closest('.sg'), copy = box.getAttribute('data-copy');
    if (b.getAttribute('data-act') === 'sign-later') {
      try { localStorage.setItem(SIGN_LATER, String(Date.now() + 3 * 86400e3)); } catch (x) {}
      box.remove();
      track('sign_later', { where: 'result', copy: copy });
    } else {
      // account_login's `from` (sync.js reads jp_login_from); the dialog opens from the handler above.
      try { sessionStorage.setItem('jp_login_from', 'ab-result-' + copy); } catch (x) {}
      track('sign_prompt_click', { where: 'result', copy: copy });
    }
  });
  // ─── Affiliate (2026-11-26): an italki tutor card, PR-labelled, rel=sponsored ───
  // Mock results only (a card under every finished set, A/B tutor, was stopped
  // 2026-11-30: 2 clicks in 25 views, regular readers came back less). Lessons
  // have the same card from build.js. Impressions / clicks: settings-modal.js
  // (aff_show / aff_click).
  var AFF_ITALKI = 'https://www.italki.com/affshare?ref=af34594643';
  function affCard(where) {
    var h = t('首单返 10 美元课时积分', '$10 lesson credit on your first purchase');
    return '<aside class="aff" data-aff-card="' + where + '"><p class="aff-h"><span class="aff-pr">PR</span>' + esc(h) + '</p>' +
      '<p>' + t('在 italki 上可以按价格和时间挑日语老师，一对一练口语、改作文、陪你备考。可以先上一节便宜的体验课。', 'On italki you can pick a Japanese tutor by price and schedule for one-on-one speaking, writing feedback or exam prep — start with a cheap trial lesson.') + '</p>' +
      // italki allows this offer in promotions (affiliate guide 2026-02); affSwap() drops it on Preply cards.
      '<p class="aff-offer">' + t('新用户经这个链接注册，第一次购课后 48 小时内会收到 10 美元的 italki 课时积分。', 'New to italki? Sign up through this link and you get $10 in italki credit within 48 hours of your first purchase.') + '</p>' +
      '<p><a class="aff-btn" href="' + AFF_ITALKI + '" target="_blank" rel="sponsored noopener" data-aff="italki" data-where="' + where + '">' + t('看看 italki 上的日语老师 →', 'Browse Japanese tutors on italki →') + '</a></p>' +
      // No "your price is the same" (owner 2026-12-07): the $10 credit means new users pay less.
      '<p class="aff-note">' + t('广告：通过这个链接购课，本站会得到一笔佣金。', 'Ad: if you book through this link, jpnotes earns a commission.') + '</p></aside>';
  }
  function shareBtn() { return window.jpShare && !PAST && !WRONG ? '<button class="q-btn" data-act="share">' + t('分享成绩', 'Share my score') + '</button>' : ''; }
  function shareScore(el) {
    var o = app._share || {};
    window.jpShare({ text: o.text, src: o.src, anchor: el, url: o.url || location.origin + location.pathname });
  }

  var ICO_DONE = ico('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>'), ICO_SHARE = ico('<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>');
  function rsTime(ms) {
    var sec = Math.max(1, Math.round(ms / 1000)), m = Math.floor(sec / 60); sec = sec % 60;
    return m ? t(m + ' 分' + (sec ? ' ' + sec + ' 秒' : ''), m + ' min' + (sec ? ' ' + sec + ' s' : '')) : t(sec + ' 秒', sec + ' s');
  }
  // The share right as a ring: green arc on a grey track, the figure in the text colour.
  function rsRing(pct) {
    var C = 2 * Math.PI * 34;
    return '<div class="q-rs-ring" role="img" aria-label="' + t('正确率 ', 'Accuracy ') + pct + '%"><svg viewBox="0 0 80 80" aria-hidden="true"><circle class="q-rs-track" cx="40" cy="40" r="34"/>' +
      (pct ? '<circle class="q-rs-arc" cx="40" cy="40" r="34" stroke-dasharray="' + (C * pct / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 40 40)"/>' : '') +
      '</svg><span class="q-rs-pct"><b>' + pct + '<small>%</small></b><i>' + t('正确率', 'Accuracy') + '</i></span></div>';
  }
  // Plain rules, nothing asked of a server: `wrong` = missed, `bad` = missed or guessed.
  function rsAdvice(pct, wrong, bad) {
    // Today's review has no other set to take: what happens to the missed ones is all there is to say.
    if (S.session.kind === 'today') return wrong ? t('答错的题还会留在「错题复习」里，看完解析可以再复习一次。', 'What you missed stays with the questions to review: read the explanations, then go over it once more.') : bad ? t('都答对了，猜对的题明天会再出现一次。', 'All right; the guessed ones come back tomorrow.') : t('全部答对。', 'All correct.');
    if (!bad) return t('全部答对。可以再来一组，或者换一个题型试试。', 'All correct. Take another set, or try a different question type.');
    if (!wrong) return t('都答对了，其中有猜对的：重做一遍确认一下。', 'All right, some of them guessed: redo those to make sure.');
    var en = wrong > 1 ? 'the ' + wrong + ' you missed' : 'the one you missed';
    if (pct >= 80) return t('掌握得不错。看一下错的 ' + wrong + ' 题的解析，再来一组。', 'Solid. Read the explanation of ' + en + ', then take another set.');
    if (pct >= 50) return t('先把错的 ' + wrong + ' 题重做一遍，再做新题。', 'Redo ' + en + ' before moving on to new questions.');
    return t('这一组有点难。先看解析把错题弄懂，再重做一遍。', 'A hard set. Read the explanations first, then redo the ones you missed.');
  }
  var ICO_WAVE = ico('<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>'), ICO_CHAT = ico('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'), ICO_CHEV = ico('<path d="m9 18 6-6-6-6"/>');
  // 继续学习: the level's news, grammar audio and vocabulary audio pages that exist (#quiz-app
  // data-listen, as listenLine / newsLink read it), each a whole card to tap. After a set with
  // listening in it the line about the podcast stays, under the cards.
  function rsMore(hasCk, askId) {
    var have = ' ' + (app.getAttribute('data-listen') || '') + ' ', lv = String(LEVEL || '').toLowerCase(), base = EN ? '/' : '/zh/', cs = [];
    var card = function (href, key, icon, title, desc) {
      return '<a class="q-go-c" href="' + base + lv + href + '" data-listen="' + key + '" data-where="result"><span class="q-go-ic">' + icon + '</span><span class="q-go-tx"><b>' + title + '</b><i>' + desc + '</i></span><span class="q-go-ar" aria-hidden="true">' + ICO_CHEV + '</span></a>';
    };
    if (/^n[1-5]$/.test(lv)) {
      if (have.indexOf(' news ') >= 0) cs.push(card('-news/', 'news', ICO_BOOK, t('日语新闻', 'Japanese news'), t('阅读真实语境中的日语，支持翻译和查词', 'Real Japanese to read, with a translation and tap-to-look-up')));
      if (have.indexOf(' ga ') >= 0) cs.push(card('-grammar-audio/', 'ga', ICO_EAR, t('语法听读', 'Grammar audio'), t('边听边学，巩固语法知识', 'Listen as you go: every grammar point read aloud')));
      if (have.indexOf(' vl-' + (EN ? 'en' : 'zh') + ' ') >= 0) cs.push(card('-vocabulary-list/', 'vl', ICO_WAVE, t('词汇听读', 'Vocabulary audio'), t('通过听读复习真题词汇', 'Review the words past tests used, by ear')));
    }
    var h = cs.length ? '<section class="q-go"><div class="q-go-h"><h2>' + t('继续学习', 'Keep going') + '</h2><span class="q-go-lv">JLPT ' + esc(LEVEL) + '</span></div><div class="q-go-list">' + cs.join('') + '</div>' + (hasCk ? podcastLine() : '') + '</section>' : hasCk ? podcastLine() : '';
    var ask = askLink(askId, 'result', t('去讨论区', 'Go to the board') + ICO_CHEV);
    if (ask) h += '<div class="q-aux"><span class="q-go-ic">' + ICO_CHAT + '</span><span class="q-go-tx"><b>' + t('还有没弄懂的题目？', 'Still stuck on a question?') + '</b><i>' + t('和其他学习者一起交流', 'Talk it over with other learners') + '</i></span>' + ask + '</div>';
    return h;
  }
  function summary() {
    view(false);
    var s = S.session, res = s.res;
    // Right = picked right and not marked as a guess, here as everywhere else (recent accuracy, the analysis,
    // /progress/, the review schedule). Until 2026-12-19 this page alone counted a guess as right; the owner
    // decided on one rule. `picked` (any right pick) is what GA and the experiments' hook have always been sent.
    var picked = res.filter(function (r) { return r.ok; }).length;
    var ok = res.filter(function (r) { return r.ok && !r.g; }).length;
    var bad = res.filter(function (r) { return !r.ok || r.g; });
    track('quiz_finish', { kind: s.kind, score: picked, g: picked - ok, size: res.length, level: LEVEL, resumed: s.resumed ? 1 : 0 });
    // Today's practice, for the home page: how many of 综合练习's own daily questions were done (T.practice());
    // the pages of one skill keep theirs beside it ('N2:reading').
    if (s.kind === 'daily' && s.src === HERE) {
      var dd = S.prefs.dd; if (!dd || dd.d !== today()) dd = S.prefs.dd = { d: today() };
      var dk = T.ddKey(LEVEL, HERE.split(':')[1]);
      dd[dk] = [((dd[dk] || [])[0] || 0) + res.length, ((dd[dk] || [])[1] || 0) + ok];
    }
    if (s.kind === 'today') T.finish();
    var chal = s.kind === 'chal', rvO = {};   // rvO = how the review stands after its questions (T.over)
    // The result-page experiments (another set, sign-in card) aren't for the daily challenge.
    if (WRONG && res.length === 1) return wqBack();   // one question practised again: its explanation was the result
    if (!chal && !WRONG) hook('quizFinish', JSON.stringify({ kind: s.kind, ok: picked, size: res.length, level: LEVEL }));
    if (chal) chalSave(s.label, res.map(function (r) { return r.ok && !r.g ? 1 : 0; }));
    // 2026-12-19 (aileen's Session Summary spec): no card around the whole page any more. The
    // result card (ring, counts, time, a mark per question, the next step), the sign-in card for
    // a signed-out reader, the set's questions with a filter, the way to everything answered.
    var total = res.length, pct = Math.round(ok / total * 100), gN = picked - ok, wrong = total - picked;
    var ICO_G = '<span class="q-st q-st-g" aria-hidden="true">?</span>', mk = function (r) { return r.ok ? (r.g ? ICO_G : ICO_OK) : ICO_NO; }, cl = function (r) { return r.ok ? (r.g ? 'q-rs-gs' : 'q-rs-ok') : 'q-rs-bad'; };
    var nm = function (r) { return r.ok ? (r.g ? t('猜对', 'Guessed right') : t('答对', 'Right')) : t('答错', 'Wrong'); };
    var h = '<div class="q-rs"><div class="q-top"><button class="q-link" data-act="home">‹ ' + backTx() + '</button></div>' +
      '<section class="q-card q-summary q-rs-card">';
    if (chal) h += chalResult(s.label);
    else {
      h += '<div class="q-rs-head"><h2 class="q-rs-title">' + ICO_DONE + (FROM && FROM.k === 'today' && s.kind === 'today' ? (T.firstLv(T.run('q', FROM.lv).q) ? t('这部分错题复习完了', 'These questions are done') : (rvO = T.over(T.round(null, FROM.lv), EN, 0, FROM.q ? 'q' : '', FROM.lv)).t) : t('本组练习已完成', 'Set complete')) + '</h2>' +
        (shareBtn() ? '<button class="q-rs-share" data-act="share" aria-label="' + t('分享成绩', 'Share my score') + '" data-tip="' + t('分享成绩', 'Share my score') + '">' + ICO_SHARE + '</button>' : '') + '</div>' + (rvO.p ? '<p class="q-rs-left">' + rvO.p + '</p>' : '') +
        '<div class="q-rs-over">' + rsRing(pct) + '<dl class="q-rs-nums">' +
        '<div><dt>' + t('题目', 'Questions') + '</dt><dd>' + total + '</dd></div>' +
        '<div class="q-rs-ok"><dt>' + ICO_OK + t('答对', 'Right') + '</dt><dd>' + ok + (gN ? ' <small class="q-rs-g">' + t('另猜对 ' + gN + '，不算对', '+ ' + gN + ' guessed, not counted') + '</small>' : '') + '</dd></div>' +
        '<div class="q-rs-bad"><dt>' + ICO_NO + t('答错', 'Wrong') + '</dt><dd>' + wrong + '</dd></div>' +
        '<div><dt>' + t('用时', 'Time') + '</dt><dd class="q-rs-time">' + rsTime(res.reduce(function (a, r) { return a + (r.ms || 0); }, 0)) + '</dd></div></dl></div>' +
        '<ol class="q-rs-marks" aria-label="' + t('每题的结果', 'Each question') + '">' + res.map(function (r, i) {
          return '<li><button class="q-rs-m ' + cl(r) + '" data-act="rs-jump" data-k="' + (i + 1) + '" aria-label="' + t('第 ' + (i + 1) + ' 题：', 'Question ' + (i + 1) + ': ') + nm(r) + '"><span>' + (i + 1) + '</span>' + mk(r) + '</button></li>';
        }).join('') + '</ol>';
      // One line of advice from the share right, and the grammar point missed most often.
      var cnt = {}; bad.forEach(function (r) { var ref = (Q[r.id].refs || [])[0]; if (ref) cnt[ref] = (cnt[ref] || 0) + 1; });
      var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0], p = top && D.refs[top];
      h += '<p class="q-rs-tip">' + rsAdvice(pct, wrong, bad.length) + (p ? ' ' + t('可以先复习：', 'Worth going over first: ') + '<a href="' + LESSON_BASE + p.lesson + '/#' + encodeURI(p.slug) + '">' + esc(EN ? p.en : p.zh) + '</a>' : '') + '</p>';
    }
    // The next step sits in the card, not under the list. Below 80 % the misses come first.
    var first = bad.length && pct < 80;
    var retryB = bad.length ? '<button class="q-btn' + (first ? ' q-btn-primary' : '') + '" data-act="retry">' + t('重做错题', 'Redo the misses') + '</button>' : '';
    var rv = FROM && FROM.k === 'today';
    var nextB = rv ? todayNext() : '<button class="q-btn q-btn-primary" data-act="again">' + (chal ? t('接着做今日练习', 'Go on with today’s practice') : t('再来一组', 'Another set')) + '</button>';
    if (rv) { first = false; retryB = retryB.replace(' q-btn-primary', ''); }
    if (first) nextB = nextB.replace(' q-btn-primary', '');
    // 错题本: back to the list first; another go = the next ones of the same filter, or the same ones when there are no others.
    if (WRONG) {
      first = false; retryB = retryB.replace(' q-btn-primary', '') + '<button class="q-btn" data-act="again">' + (wqPick(wqAll()).length > total ? t('再来一组', 'Another set') : t('再练一次', 'Practise again')) + '</button>';
      nextB = '<button class="q-btn q-btn-primary" data-act="home">' + backTx() + '</button>';
    }
    h += '<div class="q-actions q-rs-acts">' + (first ? retryB + nextB : nextB + retryB) +
      (chal && spPool().length >= 8 ? '<button class="q-btn" data-act="sp-intro">⚡ ' + t('60 秒速答', '60-second sprint') + '</button>' : '') + '</div></section>' +
      (chal ? syncHint('set') : signCard());
    // Every question of the set, right ones too, each with its answer and explanation one tap
    // away (until 2026-12-18 only the misses were listed; aileen and a reader both looked for
    // "the ones I just did" and found nothing).
    var fb = function (k, label, n) { return '<button class="q-btn q-filter-btn" data-act="rs-f" data-k="' + k + '" aria-pressed="' + (k === 'all') + '"' + (n ? '' : ' disabled') + '>' + label + ' <span class="q-muted">' + n + '</span></button>'; };
    h += '<section class="q-card q-rs-rev"><div class="q-rs-revh"><h2>' + t('本组题目回顾', 'This set’s questions') + '</h2>' +
      '<div class="q-filter" role="group" aria-label="' + t('筛选', 'Filter') + '">' + fb('all', t('全部', 'All'), total) + fb('bad', t('错题', 'Missed'), wrong) + (gN ? fb('g', t('猜对', 'Guessed'), gN) : '') + fb('ok', t('答对', 'Right'), ok) + '</div></div>' +
      '<ul class="q-sumlist q-sum-all q-rs-list" data-f="all">' + res.map(function (r, i) {
      var q = Q[r.id], miss = !r.ok, star = q.type === 'narabe' ? '★ ' : '';
      return '<li data-ok="' + (miss ? 0 : r.g ? 'g' : 1) + '" id="q-rs-' + (i + 1) + '">' +
        '<div class="q-rs-qh"><span class="q-rs-st ' + cl(r) + '">' + mk(r) + '</span><b>' + t('第 ' + (i + 1) + ' 题', 'Question ' + (i + 1)) + '</b><span class="q-muted">' + esc(bi(D.types[q.type])) + '</span>' +
        (miss ? whyTag((whyRecord(r.id) || {}).y) : '<span class="q-rs-okt' + (r.g ? ' q-rs-gt' : '') + '">' + nm(r) + '</span>') + '</div>' +
        '<div class="q-sumstem" lang="ja">' + sumLabel(q) + '</div>' +
        (miss ? '<dl class="q-rs-cmp"><div><dt>' + t('正确答案', 'Correct answer') + '</dt><dd class="q-rs-right" lang="ja">' + star + q.options[q.answer] + okjOf(q, q.answer) + '</dd></div>' +
          '<div><dt>' + t('你的答案', 'Your answer') + '</dt><dd class="q-rs-mine"' + (r.c == null ? '>' + t('不会', 'Didn’t know') : ' lang="ja">' + star + q.options[r.c] + okjOf(q, r.c)) + '</dd></div></dl>' : '') +
        '<details class="q-rl-more" data-dn="' + q.id + '"><summary><span class="q-rs-open">' + t('查看解析', 'Show the explanation') + '</span><span class="q-rs-close">' + t('收起解析', 'Hide the explanation') + '</span></summary></details></li>';
    }).join('') + '</ul></section>' +
      (WRONG ? '' : '<p class="q-sum-more"><button class="q-link" data-act="done-list" data-k="result">' + t('查看历史答题记录 ›', 'Everything I’ve answered ›') + '</button></p>');
    // Under the result (2026-12-19, aileen): what to go on with as cards of one kind, then the
    // discussion board as a quiet row. The survey invitation (settings-modal.js) comes last.
    if (!chal && !MOCK && !PAST && !WRONG) h += rsMore(res.some(function (r) { return isCk(Q[r.id]); }), bad.length ? bad[0].id : '');
    app._share = chal ? chalShare(s.label) : { text: t('我在 jpnotes.dev 做了一组 JLPT ' + LEVEL + ' 练习题，' + res.length + ' 题对了 ' + ok + ' 题。免费题库，每题都有解析：', 'I just did a JLPT ' + LEVEL + ' practice set on jpnotes.dev: ' + ok + '/' + res.length + ' right. Free questions, each with an explanation:'), src: 'quiz_result' };
    S.session = null; save(); keepAddr('done');
    app._last = { kind: s.kind, label: s.label, base: s.base || (s.kind === 'retry' ? null : { kind: s.kind, label: s.label }), bad: bad.map(function (r) { return r.id; }) };
    app.innerHTML = h + '</div>';
    toTop();   // the last question's 看结果 is pressed at the bottom of a long answer area: start the result at its score
  }

  // Signed in: the latest progress from the account first (at most 1.5 s), so a set
  // picked here skips what was answered in another browser or device meanwhile.
  function startKind(kind, k) {
    if (!(window.jpSync && window.jpSync.fresh)) return startKind0(kind, k);
    // Up to 4 s (mainland China: 1.5 s often wasn't enough); the home screen dims meanwhile.
    var slow = setTimeout(function () { app.setAttribute('aria-busy', 'true'); }, 250);
    window.jpSync.fresh(30000, 4000).then(function () { clearTimeout(slow); app.removeAttribute('aria-busy'); startKind0(kind, k); });
  }
  function startKind0(kind, k) {
    var n = setSize();
    if (kind === 'daily') start('daily', daily(n));
    else if (kind === 'chal') chalOpen();
    else if (kind === 'speed') spIntro();
    else if (kind === 'type') start('type', subset(function (q) { return onLevel(q) && q.type === k; }, n), k);
    else if (kind === 'pre') start('pre', subset(function (q) { return q.pre; }, n));
    // Listening only, always 5 (a recording takes far longer than a written question).
    else if (kind === 'ck') start('ck', subset(function (q) { return onLevel(q) && isCk(q); }, 5));
    else if (kind === 'lesson') start('lesson', subset(function (q) { return lessonOf(q) === k; }, n), k);
    else if (kind === 'weak' || kind === 'slip') {
      var rs = (kind === 'slip' ? masteredSlips() : weakRefs()).map(function (x) { return x.ref; });
      start('weak', arrange(freshFirst(ALL.filter(function (q) { return (q.refs || []).some(function (r) { return rs.indexOf(r) >= 0; }); })).slice(0, n)));
    }
    // The questions missed for one reason (analysis → 你的错因): those still on the review list first, then seen longest ago.
    else if (kind === 'why') {
      var ws = whyStats(), wr = ws && ws.by[k];
      if (!wr) return analysis();
      start('why', arrange(ALL.filter(function (q) { return wr.qs[q.id]; }).sort(function (a, b) { return (S.review[b.id] ? 1 : 0) - (S.review[a.id] ? 1 : 0) || lastT(a.id) - lastT(b.id); }).slice(0, n)), k);
    }
    else if (kind === 'ref') start('ref', subset(function (q) { return (q.refs || []).indexOf(k) >= 0; }, n), k);
    else if (kind === 'review') {
      // k = one part of the test, from the review list's filter; '' / none = everything.
      var mine = function (q) { return !k || (D.types[q.type] && D.types[q.type].g === k); };
      var dl = due().filter(mine).sort(function (a, b) { return S.review[a.id].due - S.review[b.id].due; });
      if (!dl.length) dl = inReview().filter(mine).sort(function (a, b) { return S.review[a.id].due - S.review[b.id].due; });
      start('review', arrange(dl.slice(0, n)), k || '');   // the label carries the part into 再来一组
    }
    else if (kind === 'today') {
      var tl = T.run('q', FROM.lv).q[LEVEL] || [], list = ALL.filter(function (q) { return tl.indexOf(q.id) >= 0; });
      // Nothing of the run here (an old address, or done elsewhere): the review says what there is, or leads back.
      if (!list.length) return rvGo(tl.length ? FROM.u : LESSON_BASE + T.href(FROM.q ? 'q' : '', FROM.b, FROM.lv));
      start('today', arrange(list));
    }
    else if (kind === 'fav') {
      // Seen longest ago first, so a long list comes round set by set.
      var fl = favs().filter(function (q) { return !k || grpOf(q) === k; }).sort(function (a, b) { return lastT(a.id) - lastT(b.id); });
      start('fav', arrange(fl.slice(0, n)), k || '');
    }
  }


  // ─── Daily challenge (?play=chal, 2026-11-22) ───
  // Five questions a day per level, the same for everyone (seeded by the Tokyo
  // date): three vocabulary items of different types, then two grammar ones.
  // Played like any set (answers, explanations, review list); the result is a
  // line of ⭕/❌ to share, with a link back to the same day's five. One go per
  // day; the results stay in this browser (localStorage jp_chal, not synced).
  var CHAL_KEY = 'jp_chal';
  function jstDay() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
  function seeded(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  }
  function chalPick(day) {
    if (!D) return [];
    var rnd = seeded(LEVEL + ':' + (day || jstDay()));
    var pool = D.questions.filter(function (q) { return !q.pre && !q.passage && D.types[q.type] && !isCk(q); })
      .sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    function from(g, n) {
      var byType = {};
      pool.forEach(function (q) { if (D.types[q.type].g === g) (byType[q.type] = byType[q.type] || []).push(q); });
      var types = Object.keys(byType).sort(), out = [];
      for (var i = types.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = types[i]; types[i] = types[j]; types[j] = x; }
      for (var k = 0; out.length < n && k < n * 4 && types.length; k++) {
        var list = byType[types[k % types.length]], q = list[Math.floor(rnd() * list.length)];
        if (out.indexOf(q) < 0) out.push(q);
      }
      return out;
    }
    var picked = from('moji', 3).concat(from('bunpou', 2));
    return picked.length >= 4 ? picked : [];
  }
  function chalAll() { try { return JSON.parse(localStorage.getItem(CHAL_KEY)) || {}; } catch (e) { return {}; } }
  function chalGet(day) { var a = chalAll(); return a[LEVEL] && a[LEVEL][day]; }
  function chalSave(day, marks) {
    var a = chalAll(), m = a[LEVEL] = a[LEVEL] || {};
    m[day] = marks;
    Object.keys(m).sort().slice(0, -90).forEach(function (k) { delete m[k]; });   // keep about three months
    try { localStorage.setItem(CHAL_KEY, JSON.stringify(a)); } catch (e) {}
    track('chal_finish', { level: LEVEL, ok: marks.reduce(function (x, y) { return x + y; }, 0), n: marks.length });
  }
  function chalDays() { var m = chalAll()[LEVEL] || {}; return Object.keys(m).length; }
  function chalMarks(day) { return (chalGet(day) || []).map(function (x) { return x ? '⭕' : '❌'; }).join(''); }
  function chalUrl() { return location.origin + location.pathname.replace(/-(listening|reading|vocabulary|grammar)\/$/, '-practice/') + '?play=chal'; }
  function chalShare(day) {
    var m = chalGet(day) || [], ok = m.reduce(function (x, y) { return x + y; }, 0), d = day.slice(5).replace('-', '/');
    return { url: chalUrl(), src: 'chal',
      text: t('JLPT ' + LEVEL + ' 每日挑战 ' + d + '\n' + chalMarks(day) + ' ' + ok + '/' + m.length + '\n每天 5 题，人人同一组，你能全对吗？',
        'JLPT ' + LEVEL + ' daily challenge ' + d + '\n' + chalMarks(day) + ' ' + ok + '/' + m.length + '\nFive questions a day, the same for everyone. Can you get them all?') };
  }
  function chalResult(day) {
    var m = chalGet(day) || [], ok = m.reduce(function (x, y) { return x + y; }, 0);
    return '<p class="q-chal-k">' + t('JLPT ' + LEVEL + ' 每日挑战 · ', 'JLPT ' + LEVEL + ' daily challenge · ') + day.slice(5).replace('-', '/') + '</p>' +
      '<p class="q-chal-marks" aria-label="' + ok + ' / ' + m.length + '">' + chalMarks(day) + '</p><p class="q-score">' + ok + ' / ' + m.length + '</p>' +
      '<p class="q-muted">' + (ok === m.length ? t('全对！', 'All right!') + ' ' : '') + t('明天有新的 5 题（东京时间 0 点更新）。已挑战 ' + chalDays() + ' 天。', 'Five new ones tomorrow (midnight Tokyo time). Days played: ' + chalDays() + '.') + '</p>' +
      (shareBtn() ? '<p class="q-share">' + shareBtn().replace(t('分享成绩', 'Share my score'), t('分享结果', 'Share the result')) + '</p>' : '');
  }
  // Today's challenge: start it, or (already played) show the result again.
  function chalOpen() {
    var day = jstDay(), s = kept(LEVEL + ':chal');
    if (s && s.label === day) { use(s); return ask(); }
    if (!chalGet(day)) return chalStart();
    view(false);
    app._share = chalShare(day);
    app._last = { kind: 'chal', label: day, bad: [] };
    app.innerHTML = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card q-summary">' + chalResult(day) +
      '<p class="q-muted">' + t('今天的已经做过了。', 'You’ve played today’s.') + '</p><div class="q-actions"><button class="q-btn q-btn-primary" data-act="daily">' + t('做今日练习', 'Today’s practice') + '</button>' +
      (spPool().length >= 8 ? '<button class="q-btn" data-act="sp-intro">⚡ ' + t('60 秒速答', '60-second sprint') + '</button>' : '') + '</div></div>';
    toTop();
  }
  function chalStart() {
    var day = jstDay(), list = chalPick(day);
    if (!list.length) return home();
    track('chal_start', { level: LEVEL });
    start('chal', list, day);
  }

  // ─── 60-second sprint (?play=speed, 2026-11-22) ───
  // Kanji reading and writing items, one after another, for 60 seconds: tap an
  // answer, a flash of right / wrong, the next one. Answers count like any
  // other (progress, review list). Best score per level in localStorage jp_speed.
  var SP_KEY = 'jp_speed', SP_MS = 60000, SP = null;
  function spPool() { return D ? D.questions.filter(function (q) { return !q.pre && !q.passage && (q.type === 'kanji' || q.type === 'hyouki') && S.reported.indexOf(q.id) < 0; }) : []; }
  function spBest() { try { return (JSON.parse(localStorage.getItem(SP_KEY)) || {})[LEVEL] || 0; } catch (e) { return 0; } }
  function spStop() { if (SP && SP.timer) { clearInterval(SP.timer); SP.timer = null; } }
  function spIntro() {
    view(false);
    var best = spBest();
    app.innerHTML = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card q-sp-intro">' +
      '<h2>⚡ ' + t(LEVEL + ' 60 秒速答', LEVEL + ' 60-second sprint') + '</h2>' +
      '<p>' + t('汉字读音和汉字写法题，60 秒内答对越多越好。点完马上出下一题，最后一起看错题。', 'Kanji reading and writing items: as many right as you can in 60 seconds. Each tap brings the next one; the misses are listed at the end.') + '</p>' +
      '<p class="q-muted">' + t('真考的文字词汇平均每题不到 1 分钟，这类题要几秒内认出来。', 'On the real test these items need to take seconds, not minutes.') + (best ? ' ' + t('你的最好成绩：' + best + ' 题。', 'Your best: ' + best + '.') : '') + '</p>' +
      '<p><button class="q-btn q-btn-primary q-btn-big" data-act="sp-go">' + t('开始', 'Start') + '</button></p></div>';
    toTop();
  }
  function spGo() {
    var pool = spPool();
    if (pool.length < 8) return home();
    // Unseen first, at random, then the rest at random: a long run doesn't repeat.
    var list = shuffle(pool.filter(function (q) { return !seen(q.id); })).concat(shuffle(pool.filter(function (q) { return seen(q.id); })));
    SP = { list: list, i: 0, ok: 0, res: [], t0: Date.now(), timer: null, lock: false };
    track('speed_start', { level: LEVEL });
    view(false);
    SP.timer = setInterval(spTick, 100);
    spShow();
  }
  function spTick() {
    if (!SP) return;
    var left = SP_MS - (Date.now() - SP.t0), bar = app.querySelector('.q-sp-bar span'), num = app.querySelector('.q-sp-left');
    if (bar) bar.style.width = Math.max(0, left / SP_MS * 100) + '%';
    if (num) num.textContent = Math.max(0, Math.ceil(left / 1000));
    if (left <= 0) spEnd();
  }
  function spShow() {
    var q = SP.list[SP.i % SP.list.length];
    SP.q = q; SP.qt = Date.now(); SP.lock = false;
    app.innerHTML = '<div class="q-sp-top"><span class="q-sp-left">' + Math.max(0, Math.ceil((SP_MS - (Date.now() - SP.t0)) / 1000)) + '</span><div class="q-sp-bar"><span></span></div><span class="q-sp-n">✓ ' + SP.ok + '</span></div>' +
      '<div class="q-card q-sp"><p class="q-muted q-sp-type">' + esc(bi(D.types[q.type])) + '</p><div class="q-stem" lang="ja">' + stemHtml(q) + '</div>' +
      '<ol class="q-opts q-sp-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><button class="q-opt" data-act="sp-opt" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span></button></li>'; }).join('') + '</ol></div>';
    spTick();
  }
  function spAnswer(choice) {
    if (!SP || SP.lock || !SP.timer) return;
    SP.lock = true;
    var q = SP.q, ok = record(q, choice, false, Date.now() - SP.qt);
    save();
    if (ok) SP.ok++;
    SP.res.push({ id: q.id, c: choice, ok: ok });
    var opts = app.querySelectorAll('.q-sp-opts .q-opt');
    if (opts[q.answer]) opts[q.answer].classList.add('q-ok');
    if (!ok && opts[choice]) opts[choice].classList.add('q-bad');
    SP.i++;
    setTimeout(function () { if (SP && SP.timer) spShow(); }, ok ? 250 : 700);
  }
  function spEnd() {
    if (!SP) return;
    spStop();
    var r = SP, best = spBest(), isBest = r.ok > best, bad = r.res.filter(function (x) { return !x.ok; });
    if (isBest) try { var b = JSON.parse(localStorage.getItem(SP_KEY)) || {}; b[LEVEL] = r.ok; localStorage.setItem(SP_KEY, JSON.stringify(b)); } catch (e) {}
    track('speed_finish', { level: LEVEL, ok: r.ok, n: r.res.length, best: isBest ? 1 : 0 });
    var url = location.origin + location.pathname.replace(/-(listening|reading|vocabulary|grammar)\/$/, '-practice/') + '?play=speed';
    app._share = { url: url, src: 'speed', text: t('JLPT ' + LEVEL + ' 60 秒速答：答对 ' + r.ok + ' 题（汉字读音和写法）。你能答对几题？', 'JLPT ' + LEVEL + ' 60-second sprint: ' + r.ok + ' right (kanji reading and writing). How many can you get?') };
    app._last = { kind: 'speed', label: '', bad: [] };
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card q-summary">' +
      '<p class="q-chal-k">⚡ ' + t(LEVEL + ' 60 秒速答', LEVEL + ' 60-second sprint') + '</p><p class="q-score">' + r.ok + '</p>' +
      '<p class="q-muted">' + t('答了 ' + r.res.length + ' 题，对 ' + r.ok + ' 题。', r.res.length + ' answered, ' + r.ok + ' right. ') + (isBest ? t('新纪录！', 'A new best!') : best ? t('最好成绩 ' + best + ' 题。', 'Your best: ' + best + '.') : '') + '</p>' +
      (shareBtn() ? '<p class="q-share">' + shareBtn() + '</p>' : '');
    if (bad.length) h += '<h2>' + t('答错的', 'Missed') + '</h2><ul class="q-sumlist">' + bad.map(function (x) {
      var q = Q[x.id];
      return '<li><div lang="ja" class="q-sumstem">' + sumLabel(q) + '</div><div class="q-muted">' + t('你选 ', 'You: ') + '<span lang="ja">' + q.options[x.c] + '</span> · ' + t('答案 ', 'Answer: ') + '<span lang="ja">' + q.options[q.answer] + '</span></div></li>';
    }).join('') + '</ul><p class="q-muted">' + t('答错的已进错题本，系统会安排复习。', 'The misses are on your review list, and their review is scheduled for you.') + '</p>';
    h += '<div class="q-actions"><button class="q-btn q-btn-primary" data-act="sp-go">' + t('再来一次', 'Again') + '</button><button class="q-btn" data-act="chal">' + t('今日挑战', 'Daily challenge') + '</button></div></div>';
    SP = null;
    app.innerHTML = h;
    toTop();
  }
  document.addEventListener('keydown', function (e) {
    if (!SP || !SP.timer || e.metaKey || e.ctrlKey || e.altKey || !/^[1-4]$/.test(e.key)) return;
    if (SP.q && +e.key <= SP.q.options.length) { e.preventDefault(); spAnswer(+e.key - 1); }
  });

  // ─── Mock tests (/n5-mock-test/) ───
  // A set is one or two sittings (sections) with their own time limits, no
  // feedback until the end; then an estimated score, a breakdown and a review.
  // Spec: docs/quiz-mock-spec.md. State: S.mock[setId] = { current, attempts }.
  var SETS = MOCK ? JSON.parse(app.getAttribute('data-sets')) : [];
  var M = null;        // { set, test, mode, secs: [section index…], si, qi, timer }
  var AWAY_GRACE = 60000;   // longer in the background than this pauses the clock and marks the attempt informal
  // 做过 tag on a 只做 / 整套 button: the last attempt in that mode and its right count.
  function doneTag(id, mode) {
    var a = mstate(id).attempts.filter(function (x) { return x.mode === mode; }).pop();
    return a ? ' <small class="q-tag q-tag-done">' + t('做过 ', 'Done ') + a.total + '/' + a.n + '</small>' : '';
  }
  function mstate(id) { return S.mock[id] || (S.mock[id] = { current: null, attempts: [] }); }
  function fmt(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function setName(set) { return set.title ? esc(set.title) : t('第 ' + set.n + ' 套', 'Test ' + set.n); }
  function loadTest(set) {
    return fetch(set.src).then(function (r) { if (!r.ok) throw new Error(r.status); return PAST ? r.text().then(function (x) { return JSON.parse(x.split('"/past/f?').join('"' + PAST + '/past/f?')); }) : r.json(); }).then(function (test) {
      D = test; if (PAST) LEVEL = test.level; Q = {}; test.questions.forEach(function (q) { Q[q.id] = q; }); addParts(test); return test;
    });
  }
  // A sitting that mixes vocabulary, grammar and reading (N2/N1's one long
  // sitting, N5–N3's 文法・読解) can also be taken one part at a time. The parts
  // are extra sections after the real ones (part: group, of: the sitting), so
  // an attempt's mode stays a section index; test.nReal = the real sittings.
  // Minutes: the sitting's time shared by question count, weighted (a reading
  // question takes far longer than a vocabulary one), rounded to 5.
  var PART_NAME = { moji: ['文字・語彙', '文字・语汇', 'Vocabulary'], bunpou: ['文法', '语法', 'Grammar'], dokkai: ['読解', '阅读', 'Reading'] };
  var PART_W = { moji: 0.6, bunpou: 1, dokkai: 3.5 };
  // Reading splits once more, by question type (minutes per question, before scaling to the part's time).
  var READ_W = { short: 2.5, mid: 2.5, long: 3.5, tougou: 4, shuchou: 4, info: 3 };
  function addParts(test) {
    if (!test.sections || test.nReal != null) return;
    test.nReal = test.sections.length;
    test.sections.slice().forEach(function (sec, si) {
      if (sec.listening) return;
      var by = {}, order = [];
      sec.problems.forEach(function (p) {
        var g = (test.types[p.type] || {}).g;
        if (!PART_W[g]) return;
        if (!by[g]) { by[g] = []; order.push(g); }
        by[g].push(p);
      });
      if (order.length < 2) return;
      var w = {}, all = 0;
      order.forEach(function (g) { w[g] = by[g].reduce(function (a, p) { return a + p.ids.length; }, 0) * PART_W[g]; all += w[g]; });
      var subs = [];
      order.forEach(function (g) {
        var nm = PART_NAME[g], min = Math.max(5, Math.round(sec.minutes * w[g] / all / 5) * 5);
        test.sections.push({ key: sec.key + '-' + g, part: g, of: si, ja: nm[0], zh: nm[1], en: nm[2], minutes: min, problems: by[g] });
        if (g !== 'dokkai' || by[g].length < 2) return;
        var rw = by[g].map(function (p) { return p.ids.length * (READ_W[p.type] || 3); }), rall = rw.reduce(function (a, x) { return a + x; }, 0);
        by[g].forEach(function (p, k) {
          var ty = test.types[p.type] || {};
          subs.push({ key: sec.key + '-' + p.type + '-' + p.no, part: g, sub: p.type, of: si, ja: ty.ja || p.type, zh: ty.zh, en: ty.en, minutes: Math.max(3, Math.round(min * rw[k] / rall)), problems: [p] });
        });
      });
      test.sections.push.apply(test.sections, subs);
    });
  }
  function realSecs(test) { var n = test.nReal != null ? test.nReal : test.sections.length, out = []; for (var i = 0; i < n; i++) out.push(i); return out; }
  function secIds(sec) { return [].concat.apply([], sec.problems.map(function (p) { return p.ids; })); }
  function problemOf(sec, id) { for (var i = 0; i < sec.problems.length; i++) if (sec.problems[i].ids.indexOf(id) >= 0) return sec.problems[i]; }

  function mockList() {
    view(true);
    stopTimer();
    var h = '';
    var lastLv = null;
    SETS.forEach(function (set) {
      if (PAST && set.level !== lastLv) { lastLv = set.level; h += '<h2 class="q-past-lv">JLPT ' + esc(set.level) + '</h2>'; }
      var st = mstate(set.id), cur = st.current, att = st.attempts;
      var best = att.filter(function (a) { return a.mode === 'full' && !a.flags.length; }).sort(function (a, b) { return b.total - a.total; })[0];
      var last = att[att.length - 1];
      h += '<div class="q-card q-set"><h2>' + setName(set) + (cur ? ' <small class="q-tag">' + t('进行中', 'In progress') + '</small>' : !att.length ? ' <small class="q-tag q-tag-new">' + t('未做', 'Not taken') + '</small>' :
          att.some(function (a) { return a.mode === 'full'; }) ? ' <small class="q-tag q-tag-done">' + t('整套已完成', 'Whole test done') + '</small>' : ' <small class="q-tag">' + t('只做过分项', 'One part only') + '</small>') + '</h2>' +
        '<p class="q-muted q-set-what">' + setWhat(set) + '</p>';
      if (best) h += '<p>' + t('最好成绩 ', 'Best: ') + best.score.map(function (x) { return x.score + '/' + x.max; }).join(' · ') + t('（估算）', ' (estimate)') + '</p>';
      if (last) h += '<p class="q-muted">' + t('上次 ', 'Last: ') + new Date(last.end).toLocaleDateString() + ' · ' + rsTime(last.used) + (last.flags.length ? ' · ' + last.flags.map(flagName).join('、') : '') + '</p>';
      h += '<div class="q-actions">';
      if (cur) h += '<button class="q-btn q-btn-primary" data-act="m-resume" data-k="' + set.id + '">' + t('继续', 'Continue') + '</button><button class="q-btn" data-act="m-drop" data-k="' + set.id + '">' + t('放弃这次', 'Discard') + '</button>';
      else h += '<button class="q-btn q-btn-primary" data-act="m-intro" data-k="' + set.id + '">' + (att.length ? t('再做一次', 'Take again') : t('开始', 'Start')) + '</button>';
      if (last) h += '<button class="q-btn" data-act="m-result" data-k="' + set.id + '">' + t('看上次结果', 'Last result') + '</button>';
      var nf = mockFavs(set.id.replace('mock-', 'm') + '-').length;
      if (nf) h += '<button class="q-btn" data-act="m-fav" data-k="' + set.id + '">★ ' + t('收藏的题 ' + nf, 'Saved (' + nf + ')') + '</button>';
      h += '</div></div>';
    });
    // More sets are on the way: say so, so a reader who finished set 1 knows to come back.
    if (!PAST && SETS.length < 3) {
      var nx = SETS.length + 1, pr = location.pathname.replace(/-mock-test\/$/, '-practice/');
      h += '<div class="q-card q-set q-set-soon"><h2>' + t('第 ' + nx + ' 套', 'Test ' + nx) + ' <small class="q-tag">' + t('准备中', 'Coming') + '</small></h2>' +
        '<p class="q-muted">' + t('第 ' + nx + (nx < 3 ? '、3' : '') + ' 套正在出题和审题，做好就会出现在这里。在那之前，可以先在' + '<a href="' + pr + '">练习题</a>' + '里专练薄弱题型，或者隔一两周再做一次第 1 套，看看有没有进步。',
          'Test ' + nx + (nx < 3 ? ' and 3 are' : ' is') + ' being written and reviewed and will appear here when ready. Meanwhile, drill your weak question types in ' + '<a href="' + pr + '">practice</a>' + ', or retake test 1 in a week or two to see how far you’ve come.') + '</p></div>';
    }
    app.innerHTML = h;
  }
  // What a test is, in one line. The page's data-sets carries only id / n / src /
  // key; if the build adds `sections` ([{ ja, zh, en, minutes, n }]) the line names
  // them with minutes and question counts, else it says what every set is.
  function setWhat(set) {
    var secs = set.sections;
    if (secs && secs.length) {
      var min = secs.reduce(function (a, x) { return a + (+x.minutes || 0); }, 0), n = secs.reduce(function (a, x) { return a + (+x.n || 0); }, 0);
      return secs.map(function (x) { return esc(EN ? x.en || x.ja : x.zh || x.ja); }).join(' · ') + ' — ' + (n ? n + t(' 题，', ' questions, ') : '') + min + t(' 分钟', ' min');
    }
    return t('按真考的结构和时间计时，交卷后估分', 'Timed like the real test, estimated score after you submit');
  }
  function flagName(f) { return { informal: t('非正式（暂停过）', 'informal (paused)'), partial: t('只做了一部分', 'one part only'), retake: t('重做', 'retake') }[f] || f; }
  function setById(id) { return SETS.filter(function (s) { return s.id === id; })[0]; }

  function mockIntro(set) {
    view(false);
    loadTest(set).then(function (test) {
      var h = '<div class="q-top"><button class="q-link" data-act="m-list">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card"><h2>' + setName(set) + '</h2><table class="q-table q-plan">';
      test.sections.forEach(function (sec, i) {
        if (sec.part) return;
        h += '<tr><th>' + esc(sec.ja) + '<br><small>' + esc(bi(sec)) + '</small></th><td>' + secIds(sec).length + t(' 题', ' questions') + '</td><td>' + sec.minutes + t(' 分钟', ' min') + '</td></tr>';
      });
      h += '</table><ul class="q-rules"><li>' + t('作答中不显示对错和解析，交卷后统一看。', 'No answers or explanations until you submit.') + '</li>' +
        '<li>' + t('可以前后翻题、改答案；拿不准的题点 ⚑ 标记，最后回来看。', 'Move back and forth and change answers; flag ⚑ anything to come back to.') + '</li>' +
        '<li>' + t('每节时间到自动结束。不会的题先猜一个——空着也算错。', 'Each section ends when its time is up. Guess rather than leave a blank — blanks count as wrong.') + '</li>' +
        '<li>' + t('可以暂停；切到别的 App 超过 1 分钟会自动暂停。暂停过的成绩标为“非正式”。', 'You can pause; leaving the page for over a minute pauses it too. A paused attempt is marked informal.') + '</li>' +
        (test.sections.some(function (sec) { return sec.listening; }) ? '<li>' + t('聴解和真考一样：点一次开始，录音按顺序每题只放一次，不能回放；每题之后有几秒作答时间。请打开声音，最好戴耳机。', 'Listening works like the real test: one tap starts it, each recording plays once, in order, with no replay, and a few seconds to answer after each. Turn the sound on; headphones help.') + '</li>' : '') + '</ul>' +
        '<div class="q-actions q-start"><button class="q-btn q-btn-primary q-btn-big" data-act="m-start" data-k="full">' + t('整套开始', 'Start the full test') + doneTag(set.id, 'full') + '</button>' +
        test.sections.map(function (sec, i) { return i; }).sort(function (i, j) { var a = test.sections[i], b = test.sections[j]; return ((a.part ? a.of : i) - (b.part ? b.of : j)) || (i - j); }).map(function (i) { var sec = test.sections[i]; return '<button class="q-btn' + (sec.sub ? ' q-btn-sub' : sec.part ? ' q-btn-part' : '') + '" data-act="m-start" data-k="' + i + '">' + t('只做：', 'Only: ') + esc(sec.ja) + ' <small class="q-muted">' + sec.minutes + t(' 分钟', ' min') + '</small>' + doneTag(set.id, String(i)) + '</button>'; }).join('') + '</div></div>';
      M = { set: set, test: test };
      app.innerHTML = h;
    }).catch(loadFail);
  }

  function mockStart(mode) {
    var st = mstate(M.set.id);
    st.current = { mode: mode, secs: mode === 'full' ? realSecs(M.test) : [+mode], si: 0, start: Date.now(), secStart: Date.now(), pausedMs: 0, used: [], answers: {}, flagsQ: {}, informal: false, at: 0, retake: st.attempts.length > 0 };
    save();
    track('mock_start', { set: M.set.id, mode: mode, part: mode === 'full' ? 'full' : M.test.sections[+mode].sub || M.test.sections[+mode].part || M.test.sections[+mode].key });
    mockSection();
  }
  function cur2() { return mstate(M.set.id).current; }
  function curSec() { var c = cur2(); return M.test.sections[c.secs[c.si]]; }
  function remaining() { var c = cur2(), sec = curSec(); return sec.minutes * 60000 - (Date.now() - c.secStart - c.pausedMs) + (c.pauseAt ? Date.now() - c.pauseAt : 0); }
  function stopTimer() { if (M && M.timer) { clearInterval(M.timer); M.timer = null; } }
  function tick() {
    var c = cur2(); if (!c) return stopTimer();
    if (c.pauseAt) return;
    var left = remaining(), el = app.querySelector('.q-clock');
    if (el) { el.textContent = fmt(left); el.classList.toggle('q-clock-low', left < 5 * 60000); }
    if (left <= 0) endSection(true);
  }

  function mockSection() {
    if (curSec().listening) return ckSitting();
    view(false);
    var c = cur2(), sec = curSec(), ids = secIds(sec);
    if (c.at >= ids.length) c.at = 0;
    var id = ids[c.at], q = Q[id], prob = problemOf(sec, id), a = c.answers[id] || {};
    cur = { q: q, start: Date.now(), picked: a.p ? a.p.slice() : [null, null, null, null], guess: !!a.g, done: false, mock: true };
    curs = null;
    // A passage's questions share the screen: [g0, g1] is the run with the same passage.
    var g0 = c.at, g1 = c.at;
    if (q.passage) { while (g0 > 0 && Q[ids[g0 - 1]].passage === q.passage) g0--; while (g1 < ids.length - 1 && Q[ids[g1 + 1]].passage === q.passage) g1++; }
    var answered = ids.filter(function (x) { return c.answers[x] && c.answers[x].c != null; }).length;
    var h = '<div class="q-mockbar"><span class="q-clock">' + fmt(remaining()) + '</span><span>' + esc(sec.ja) + '</span><span class="q-muted q-answered">' + answered + '/' + ids.length + '</span>' +
      '<button class="q-btn" data-act="m-sheet">' + t('答题卡', 'Answer sheet') + '</button><button class="q-btn" data-act="m-pause">' + t('暂停', 'Pause') + '</button></div>';
    // Answer sheet beside the question on wide screens (quiz.css .q-mgrid), behind 答题卡 on narrow ones.
    h += '<div class="q-mgrid"><div class="q-sheet" hidden>' + sec.problems.map(function (p) {
      return '<div class="q-sheet-row"><span>' + t('问题', 'もんだい') + p.no + '</span>' + p.ids.map(function (x) {
        var k = ids.indexOf(x), aa = c.answers[x];
        return '<button class="q-cell' + (aa && aa.c != null ? ' q-cell-done' : '') + (c.flagsQ[x] ? ' q-cell-flag' : '') + (x === id ? ' q-cell-on' : '') + '" data-act="m-go" data-k="' + k + '">' + (k + 1) + '</button>';
      }).join('') + '</div>';
    }).join('') + '<button class="q-btn q-btn-primary" data-act="m-end">' + (c.si < c.secs.length - 1 ? t('结束本节，进入下一节', 'End section, go to the next') : t('交卷', 'Submit')) + '</button></div>';
    h += '<div class="q-card"><p class="q-prob"><b>' + t('问题 ', 'もんだい') + prob.no + '</b> ' + esc(D.types[prob.type].ja) + ' <small class="q-muted">' + esc(bi(D.types[prob.type])) + '</small><span class="q-qno">' + (c.at + 1) + '</span></p>' +
      passageHtml(g1 > g0 ? { passage: q.passage, blank: null } : q) + (g1 > g0 ? '' : '<div class="q-stem" lang="ja">' + stemHtml(q) + '</div>');
    if (g1 > g0) {
      for (var gi = g0; gi <= g1; gi++) {
        var gq = Q[ids[gi]], ga = c.answers[gq.id] || {};
        h += '<div class="q-sub" data-q="' + gq.id + '"><p class="q-subno">' + (gi + 1) + '</p><div class="q-stem" lang="ja">' + stemHtml(gq) + '</div>' +
          '<ol class="q-opts" lang="ja">' + gq.options.map(function (o, i) { return '<li><button class="q-opt' + (ga.c === i ? ' q-picked' : '') + '" data-act="m-opt" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span></button></li>'; }).join('') + '</ol>' +
          '<div class="q-actions"><label class="q-guess"><input type="checkbox" data-act="m-guess"' + (ga.g ? ' checked' : '') + '> ' + t('猜的', 'Guessing') + '</label>' +
          '<button class="q-btn' + (c.flagsQ[gq.id] ? ' q-flagged' : '') + '" data-act="m-flag">⚑ ' + t('标记', 'Flag') + '</button></div></div>';
      }
    } else {
      if (q.type === 'narabe') {
        h += '<p class="q-muted q-hint">' + t('按顺序点选项填进空格，点空格可以撤回。', 'Tap the pieces in order; tap a blank to undo.') + '</p><div class="q-pieces" lang="ja">' +
          q.options.map(function (o, i) { return '<button class="q-piece" data-act="m-piece" data-i="' + i + '">' + o + '</button>'; }).join('') + '</div>';
      } else {
        h += '<ol class="q-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><button class="q-opt' + (a.c === i ? ' q-picked' : '') + '" data-act="m-opt" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span></button></li>'; }).join('') + '</ol>';
      }
      h += '<div class="q-actions"><label class="q-guess"><input type="checkbox" data-act="m-guess"' + (a.g ? ' checked' : '') + '> ' + t('猜的', 'Guessing') + '</label>' +
        '<button class="q-btn' + (c.flagsQ[id] ? ' q-flagged' : '') + '" data-act="m-flag">⚑ ' + t('标记', 'Flag') + '</button></div>';
    }
    h += '<div class="q-actions q-nav"><button class="q-btn" data-act="m-go" data-k="' + (g0 - 1) + '"' + (g0 ? '' : ' disabled') + '>← ' + t('上一题', 'Prev') + '</button>' +
      // The last question: a reader expects "Next" to go on, so the way to the next
      // section (or to submit) is right here, with the answer sheet beside it.
      (g1 < ids.length - 1 ? '<button class="q-btn q-btn-primary" data-act="m-go" data-k="' + (g1 + 1) + '">' + t('下一题', 'Next') + ' →</button>' :
        '<button class="q-btn" data-act="m-sheet">' + t('检查答题卡', 'Review answer sheet') + '</button><button class="q-btn q-btn-primary" data-act="m-end">' + (c.si < c.secs.length - 1 ? t('结束本节，进入下一节', 'End section, go to the next') + ' →' : t('交卷', 'Submit')) + '</button>') + '</div></div></div>';
    app.innerHTML = h;
    if (g1 > g0) {
      curs = {};
      for (var gk = g0; gk <= g1; gk++) { var gid = ids[gk], gaa = c.answers[gid] || {}; curs[gid] = { q: Q[gid], start: Date.now(), picked: [null, null, null, null], guess: !!gaa.g, done: false, mock: true, root: app.querySelector('.q-sub[data-q="' + gid + '"]') }; }
      cur = curs[id];
    }
    if (q.type === 'narabe') fillSlots();
    if (!M.timer) M.timer = setInterval(tick, 1000);
    toTop();
  }
  function mockAnswer(choice) {
    var c = cur2(), id = cur.q.id, a = c.answers[id] || (c.answers[id] = {});
    a.c = choice; a.g = cur.guess; a.ms = (a.ms || 0) + (Date.now() - cur.start); cur.start = Date.now();
    if (cur.q.type === 'narabe') a.p = cur.picked.slice();
    save();
    markSheet();
  }
  // Answered count and answer-sheet cells, after any change to an answer.
  function markSheet() {
    if (curSec().listening) return ckSheet();
    var c = cur2(), ids = secIds(curSec());
    var n = ids.filter(function (x) { return c.answers[x] && c.answers[x].c != null; }).length;
    var el = app.querySelector('.q-answered'); if (el) el.textContent = n + '/' + ids.length;
    app.querySelectorAll('.q-cell').forEach(function (cell) {
      var x = ids[+cell.getAttribute('data-k')], a = c.answers[x];
      cell.classList.toggle('q-cell-done', !!(a && a.c != null));
      cell.classList.toggle('q-cell-flag', !!c.flagsQ[x]);
    });
  }
  // In-page confirm instead of window.confirm: in-app browsers (Android WebView
  // without a dialog handler) return false without showing anything, so the
  // button seemed dead (reader feedback 2026-12-05, /n5-mock-test/).
  // The level list in the header leaves this page: a mock test whose clock is running asks first.
  window.jpQuizLeave = function (go) {
    var c = MOCK && M && cur2();
    if (!c || !c.secStart || c.pauseAt || AT_HOME) return go();
    askBox(t('这场考试还在计时，离开后时间照走。答过的题会留着。要离开吗？', 'This test is still being timed, and the clock keeps running after you leave. Your answers are kept. Leave?'), t('离开', 'Leave'), go);
  };
  // body = html in place of the plain question (wqAsk).
  function askBox(msg, yes, onYes, body) {
    var was = document.activeElement, old = document.querySelector('.q-confirm'); if (old) old.remove();
    var box = document.createElement('div');
    box.className = 'q-confirm'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<div class="q-card">' + (body || '<p>' + esc(msg) + '</p>') + '<div class="q-actions"><button class="q-btn" data-ask="no">' + t('取消', 'Cancel') + '</button><button class="q-btn q-btn-primary" data-ask="yes">' + esc(yes) + '</button></div></div>';
    if (body) box.setAttribute('aria-label', yes);
    function close() { box.remove(); document.removeEventListener('keydown', key, true); if (body && was && was.isConnected) was.focus({ preventScroll: true }); }
    function key(e) {
      if (e.key === 'Tab') {   // stays in the box
        var f = [].slice.call(box.querySelectorAll('input:checked, button')), i = f.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
        f[(i + f.length) % f.length].focus();
      }
      else if (e.key === 'Escape') close();
      else if (e.key === 'Enter') { var no = document.activeElement && document.activeElement.getAttribute('data-ask') === 'no'; close(); if (!no) onYes(); }
      else return;
      e.preventDefault(); e.stopPropagation();
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ask]');
      if (!b && e.target !== box) return;
      close(); if (b && b.getAttribute('data-ask') === 'yes') onYes();
    });
    document.addEventListener('keydown', key, true);
    app.appendChild(box);   // inside #quiz-app, where the card colours are defined
    box.querySelector('[data-ask="yes"]').focus();
    return box;
  }
  function endSection(timeUp, asked) {
    var c = cur2(), ids = secIds(curSec());
    if (!timeUp) {
      var open = ids.filter(function (x) { return !c.answers[x] || c.answers[x].c == null; }).length;
      var flagged = ids.filter(function (x) { return c.flagsQ[x]; }).length;
      if (open || flagged) return askBox(t('还有 ' + open + ' 题没答、' + flagged + ' 题标记了。确定结束这一节？', open + ' unanswered, ' + flagged + ' flagged. End this section anyway?'),
        c.si < c.secs.length - 1 ? t('结束本节', 'End section') : t('交卷', 'Submit'), function () { var c3 = cur2(); if (c3 && c3.si === c.si && c3.secStart) endSection(true, true); });   // not if time ran out meanwhile
    }
    c.used[c.si] = Math.min(curSec().minutes * 60000, Date.now() - c.secStart - c.pausedMs);
    stopTimer();
    ckStop();
    if (c.si < c.secs.length - 1) {
      c.si++; c.at = 0; c.pausedMs = 0; c.secStart = null; save();
      app.innerHTML = '<div class="q-card q-break"><h2>' + (timeUp && !asked ? t('时间到。', 'Time’s up. ') : '') + t('这一节结束', 'Section done') + '</h2><p>' + t('休息一下。下一节：', 'Take a break. Next: ') + esc(curSec().ja) + '（' + curSec().minutes + t(' 分钟', ' min') + '）</p><button class="q-btn q-btn-primary q-btn-big" data-act="m-next">' + t('开始下一节', 'Start the next section') + '</button></div>';
    } else submitMock();
  }
  function submitMock() {
    var st = mstate(M.set.id), c = st.current;
    app.innerHTML = '<p class="q-muted">' + t('判分中…', 'Scoring…') + '</p>';
    fetch(M.set.key).then(function (r) { return r.json(); }).then(function (key) {
      var att = { mode: c.mode, start: c.start, end: Date.now(), used: c.used.reduce(function (x, y) { return x + y; }, 0), usedBy: c.used, answers: c.answers, flags: [] };
      if (c.informal) att.flags.push('informal');
      if (c.mode !== 'full') att.flags.push('partial');
      if (c.retake) att.flags.push('retake');
      scoreAttempt(att, key);
      st.attempts.push(att); st.current = null; save();
      track('mock_submit', { set: M.set.id, mode: c.mode, score: att.score.map(function (x) { return x.score; }).join('/'), minutes: Math.round(att.used / 60000), flags: att.flags.join(',') });
      mockResult(M.set, att, key);
    }).catch(loadFail);
  }
  // Each scored part = share of its questions right × its maximum. The real
  // test is equated (IRT), so this is only an estimate.
  function scoreAttempt(att, key) {
    var right = 0, all = 0;
    var c = mstate(M.set.id).current || { secs: att.mode === 'full' ? realSecs(M.test) : [+att.mode] };
    var taken = [];
    c.secs.forEach(function (i) { taken = taken.concat(secIds(M.test.sections[i])); });
    // Each scored part is a set of question types (N3/N2 split language
    // knowledge and reading across the sittings); only sittings taken count.
    att.score = M.test.scoring.map(function (p) {
      var ids = taken.filter(function (id) { return p.types.indexOf(Q[id].type) >= 0; });
      var ok = ids.filter(function (id) { var a = att.answers[id]; return a && a.c === key.questions[id].answer; }).length;
      right += ok; all += ids.length;
      return { key: p.key, ok: ok, n: ids.length, score: ids.length ? Math.round(ok / ids.length * p.max) : 0, max: p.max, min: p.min };
    });
    att.total = right; att.n = all;
  }

  function mockResult(set, att, key) {
    view(false);
    var go = function (test) {
      var h = '<div class="q-top"><button class="q-link" data-act="m-list">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card q-result">';
      h += '<h2>' + setName(set) + t(' · 结果', ' · results') + (att.flags.length ? ' <small class="q-tag">' + att.flags.map(flagName).join('、') + '</small>' : '') + '</h2>';
      var sum = 0;
      att.score.forEach(function (x) {
        if (!x.n && att.mode !== 'full') return;   // a part this sitting doesn't cover
        var p = test.scoring.filter(function (s) { return s.key === x.key; })[0];
        sum += x.score;
        h += '<div class="q-scoreline"><span>' + esc(p.ja) + '<br><small class="q-muted">' + esc(bi(p)) + '</small></span><b>' + (att.mode === 'full' ? x.score + '<small>/' + x.max + '</small>' : x.ok + '<small>/' + x.n + '</small>') + '</b>' +
          (att.mode === 'full' ? '<span class="' + (x.score >= x.min ? 'q-v-ok' : 'q-v-bad') + '">' + (x.score >= x.min ? '✓ ' + t('过了 ' + x.min + ' 分单科线', 'above the ' + x.min + ' minimum') : '✗ ' + t('差 ' + (x.min - x.score) + ' 分到单科线 ' + x.min, (x.min - x.score) + ' short of the ' + x.min + ' minimum')) + '</span>' : '<span class="q-muted">' + t('答对 ', '') + Math.round(x.ok / x.n * 100) + '%' + t('（只做了这一部分，不换算成 ' + x.max + ' 分）', ' right (one part only, not scaled to ' + x.max + ')') + '</span>') + '</div>';
      });
      // With a listening sitting the estimate covers every part: pass or not.
      var hasL = att.score.some(function (x) { return x.key === 'choukai'; });
      if (att.mode === 'full' && hasL) {
        var max = att.score.reduce(function (a, x) { return a + x.max; }, 0), below = att.score.some(function (x) { return x.score < x.min; });
        h += '<p class="q-listen"><b>' + t('总分 ', 'Total ') + sum + ' / ' + max + '</b> · ' + (sum >= test.pass && !below ? '<span class="q-v-ok">✓ ' + t('估计合格（合格线 ' + test.pass + '，每科都过了单科线）', 'would pass (pass mark ' + test.pass + ', every part above its minimum)') + '</span>' :
          '<span class="q-v-bad">✗ ' + (sum < test.pass ? t('差 ' + (test.pass - sum) + ' 分到合格线 ' + test.pass, (test.pass - sum) + ' short of the ' + test.pass + ' pass mark') : t('总分够了，但有一科低于单科线', 'enough in total, but a part is below its minimum')) + '</span>') + '</p>';
      } else if (att.mode === 'full') {
        var L = test.listening, need = Math.max(L.min, test.pass - sum);
        h += '<p class="q-listen">' + t('聴解未测（听力题还在规划中）。', 'Listening isn’t included (listening questions are planned). ') + (need > L.max ? t('按这个分数，聴解满分也达不到总分线 ' + test.pass + '。', 'At this score even full marks in listening wouldn’t reach the ' + test.pass + ' pass mark.') :
          t('要合格，聴解需要 ≥ ' + need + ' / ' + L.max + ' 分（总分线 ' + test.pass + '，聴解单科线 ' + L.min + '）。', 'To pass you’d need ≥ ' + need + ' / ' + L.max + ' in listening (pass mark ' + test.pass + ', listening minimum ' + L.min + ').')) + '</p>';
      }
      if (att.mode === 'full') h += '<p class="q-muted q-small">' + t('估算：按答对比例换算。真考是等化计分，实际分数会有出入。', 'Estimate: share of questions right, scaled. The real test is equated, so your actual score will differ.') + '</p>';
      // What to practise next (2026-12-18): the question types with the lowest share right in this
      // sitting, each a set of that type on the practice page. Until now the only way there was the
      // small 练 link at the end of a table row, and a mock test's misses are in no review list.
      var byType = {}, order = [];
      test.sections.forEach(function (sec, si) {
        if (att.mode === 'full' ? sec.part : att.usedBy && +att.mode !== si) return;
        sec.problems.forEach(function (p) {
          var w = byType[p.type] || (order.push(p.type), byType[p.type] = { type: p.type, ok: 0, n: 0 });
          p.ids.forEach(function (id) { var a = att.answers[id]; w.n++; if (a && a.c === key.questions[id].answer && !a.g) w.ok++; });
        });
      });
      var weak = order.map(function (k) { return byType[k]; }).filter(function (w) { return w.n >= 2 && w.ok / w.n < 0.6; }).sort(function (x, y) { return x.ok / x.n - y.ok / y.n || y.n - x.n; }).slice(0, 3);
      if (weak.length) h += '<h3>' + t('接下来练什么', 'What to practise next') + '</h3><p class="q-muted q-weak-lead">' + t('这次答对最少的题型（猜对的不算）。点一个，去练这个题型的题。', 'The types you got least of right this time (guesses not counted). Pick one to practise it.') + '</p><ul class="q-weak">' + weak.map(function (w) {
        return '<li><a href="' + LESSON_BASE + LEVEL.toLowerCase() + '-practice/#type=' + w.type + '" data-weak="' + w.type + '" data-n="' + w.ok + '/' + w.n + '"><span class="q-weak-name"><b lang="ja">' + esc(test.types[w.type].ja) + '</b><small>' + esc(bi(test.types[w.type])) + '</small></span>' +
          '<span class="q-weak-n">' + t('对 ', '') + w.ok + ' / ' + w.n + t('', ' right') + '</span><span class="q-weak-go">' + t('练这个题型', 'Practise this type') + ' →</span></a></li>';
      }).join('') + '</ul>';
      // By もんだい
      h += '<h3>' + t('各题型', 'By question type') + '</h3><table class="q-table q-bytype"><tr><th></th><th>' + t('题型', 'Type') + '</th><th>' + t('对', 'Right') + '</th><th>' + t('猜对', 'Guessed') + '</th><th></th></tr>';
      test.sections.forEach(function (sec, si) {
        if (att.mode === 'full' ? sec.part : att.usedBy && +att.mode !== si) return;
        sec.problems.forEach(function (p) {
          var ok = 0, g = 0;
          p.ids.forEach(function (id) { var a = att.answers[id]; if (a && a.c === key.questions[id].answer) { ok++; if (a.g) g++; } });
          var low = ok / p.ids.length < 0.5;
          h += '<tr' + (low ? ' class="q-low"' : '') + '><td>' + ((sec.part ? sec.of : si) + 1) + '-' + p.no + '</td><td>' + esc(test.types[p.type].ja) + '<br><small class="q-muted">' + esc(bi(test.types[p.type])) + '</small></td><td>' + ok + '/' + p.ids.length + '</td><td>' + (g || '') + '</td>' +
            '<td><a href="' + LESSON_BASE + LEVEL.toLowerCase() + '-practice/#type=' + p.type + '" title="' + t('练这个题型', 'Practice this type') + '">✍ ' + t('练', 'Practice') + '</a></td></tr>';
        });
      });
      h += '</table>';
      // Time
      h += '<h3>' + t('时间', 'Time') + '</h3><ul class="q-time">';
      var secs = att.mode === 'full' ? realSecs(test) : [+att.mode];
      secs.forEach(function (si, k) {
        var sec = test.sections[si], used = (att.usedBy || [])[k] || 0;
        h += '<li>' + esc(sec.ja) + '：' + rsTime(used) + ' / ' + sec.minutes + t(' 分钟', ' min') + (used >= sec.minutes * 60000 - 1000 ? ' · ' + t('用满了', 'used it all') : '') + '</li>';
      });
      h += '</ul>';
      var slow = Object.keys(att.answers).filter(function (id) { return Q[id] && !isCk(Q[id]); }).sort(function (a, b) { return (att.answers[b].ms || 0) - (att.answers[a].ms || 0); }).slice(0, 3);
      if (slow.length) h += '<p class="q-muted">' + t('用时最长：', 'Slowest: ') + slow.map(function (id) { return id.split('-').pop() + '（' + Math.round((att.answers[id].ms || 0) / 1000) + 's）'; }).join('、') + '</p>';
      h += '<div class="q-actions"><button class="q-btn q-btn-primary" data-act="m-review" data-k="wrong">' + t('复盘错题和猜的题', 'Review misses and guesses') + '</button><button class="q-btn" data-act="m-review" data-k="all">' + t('全部题目', 'All questions') + '</button></div>' + shareBtn() + syncHint('mock') + '</div>' + (att.mode === 'full' ? affCard('mock') : '');
      app._share = { text: t('我在 jpnotes.dev 做了 JLPT ' + LEVEL + ' 模拟考，' + (att.mode === 'full' ? (hasL ? '估分 ' + sum + ' / 180。' : '言语知识和阅读估分 ' + sum + ' 分。') : '') + '免费模考，按真题结构出题：', 'I took a JLPT ' + LEVEL + ' mock test on jpnotes.dev' + (att.mode === 'full' ? (hasL ? ' — estimated ' + sum + '/180' : ' — estimated ' + sum + ' without listening') : '') + '. Free mock tests laid out like the real exam:'), src: 'mock_result' };
      M = { set: set, test: test, att: att, key: key };
      app.innerHTML = h;
    };
    if (M && M.test && M.set === set) go(M.test); else loadTest(set).then(go).catch(loadFail);
  }
  function lastResult(set) {
    var att = mstate(set.id).attempts.slice(-1)[0];
    loadTest(set).then(function (test) {
      M = { set: set, test: test };
      return fetch(set.key).then(function (r) { return r.json(); }).then(function (key) { mockResult(set, att, key); });
    }).catch(loadFail);
  }

  function mockReview(which) {
    view(false);
    // which: 'wrong' | 'all' | 'fav' (the saved questions of this test, opened from the list of tests)
    var test = M.test, key = M.key, att = M.att, FAV = which === 'fav', h = '<div class="q-top"><button class="q-link" data-act="' + (FAV ? 'm-list' : 'm-back-result') + '">‹ ' + (FAV ? t('返回', 'Back') : t('回到结果', 'Back to results')) + '</button>' + (FAV ? '<span>' + setName(M.set) + t(' · 收藏的题', ' · saved') + '</span><span></span>' : '') + '</div>';
    var shownP = {}, shown = 0;
    function listed(id) { var aa = att.answers[id] || {}; return FAV ? isFav(id) : !(which === 'wrong' && aa.c === key.questions[id].answer && !aa.g); }
    test.sections.forEach(function (sec, si) {
      if (FAV || att.mode === 'full' ? sec.part : +att.mode !== si) return;
      sec.problems.forEach(function (p) {
        p.ids.forEach(function (id, k) {
          var q = Q[id], kq = key.questions[id], a = att.answers[id] || {}, ok = a.c === kq.answer;
          if (!listed(id)) return;
          shown++;
          // the whole text in kanji goes under the last listed question of its passage
          var lastOfP = !q.passage || !p.ids.slice(k + 1).some(function (j) { return Q[j].passage === q.passage && listed(j); });
          var qq = {}; for (var x in q) qq[x] = q[x]; for (var y in kq) qq[y] = kq[y];
          if (isCk(q)) {
            var again = q.passage && shownP[q.passage]; if (q.passage) shownP[q.passage] = 1;
            h += '<div class="q-card q-revcard"><p class="q-prob"><b>' + (si + 1) + '-' + p.no + '</b> ' + esc(test.types[p.type].ja) + '<span class="q-qno">' + ckNo(p, id) + '番</span></p>' + ckReview(qq, a, again, ok ? '' : missWhy(q, a.y)) + '<div class="q-acts">' + aiActs('m-ai', id, ok, !ok && a.c != null ? a.c : -1) + '<span class="q-acts-r">' + favBtn(q) + '</span></div></div>';
            return;
          }
          h += '<div class="q-card q-revcard">';
          if (q.passage && !shownP[q.passage]) { shownP[q.passage] = 1; h += '<details class="q-revpass"><summary>' + t('原文', 'Text') + '</summary>' + passageHtml(qq) + (key.passages[q.passage].au ? listenBtn(key.passages[q.passage].au) : '') + trHtml(key.passages[q.passage].tr) + '</details>'; }
          h += '<p class="q-prob"><b>' + (si + 1) + '-' + p.no + '</b> ' + esc(test.types[p.type].ja) + '</p><div class="q-stem" lang="ja">' + stemHtml(qq).replace(/<button[^>]*>(★)?<\/button>/g, function (m, st) { return st ? '＿★＿' : '＿＿'; }) + '</div>';
          if (q.type === 'narabe' && kq.order) h += '<p lang="ja">' + t('正确顺序：', 'Order: ') + kq.order.map(function (i) { return q.options[i]; }).join(' / ') + '</p>';
          h += '<ol class="q-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><div class="q-opt' + (i === kq.answer ? ' q-ok' : i === a.c ? ' q-bad' : '') + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span>' + okjOf(qq, i) + '</div></li>'; }).join('') + '</ol>';
          h += '<div class="q-verdict ' + (ok ? 'q-v-ok' : 'q-v-bad') + '"><span class="q-vtext">' + (a.c == null ? t('没答', 'Not answered') : ok ? (a.g ? t('✓ 猜对了', '✓ Guessed right') : '✓ ' + t('正确', 'Correct')) : '✗ ' + t('你选了 ', 'You chose ') + (a.c + 1)) + '</span><span class="q-vtools">' + favBtn(q) + '</span></div>';
          // 为什么错了: in the review only (never while the test runs), like practice.
          // The explanation as on a practice page (whySecs): the reader's pick, the answer, the others; a reading question in its own parts.
          var W = whySecs(qq, a.c == null ? null : a.c, ok, ok ? '' : missWhy(q, a.y)), whole = lastOfP ? wholeHtml(qq, key.passages, false) : '', acts = aiActs('m-ai', id, ok, W.mineI);
          h += '<div class="q-explain">' + W.h + (whole ? '<div class="q-sec">' + whole + '</div>' : '') + (acts ? '<div class="q-acts">' + acts + '</div>' : '') + '</div></div>';
        });
      });
    });
    if (!shown) h += '<div class="q-card q-rev-none"><p>' + (FAV ? t('这套题里还没有收藏的题。', 'No saved questions in this test yet.') : which === 'wrong' ? t('本次没有需要复盘的错题和猜对题目。', 'Nothing to go over this time: no misses and no guesses.') : t('这一部分没有题目。', 'No questions in this part.')) + '</p>' +
      (FAV ? '' : '<div class="q-actions">' + (which === 'wrong' ? '<button class="q-btn q-btn-primary" data-act="m-review" data-k="all">' + t('查看全部题目', 'See all questions') + '</button>' : '') + '<button class="q-btn" data-act="m-back-result">' + t('返回考试结果', 'Back to the result') + '</button></div>') + '</div>';
    app.innerHTML = h;
    app.querySelectorAll('.q-my-done').forEach(function (row) { var id = row.getAttribute('data-q'); whyAfter(row, Q[id], (att.answers[id] || {}).y, false); });
    toTop();
  }

  function pause(auto, awayMs) {
    // Also called for an attempt that was left paused (page closed or reloaded,
    // then resumed): the clock is still stopped, so the overlay has to be back.
    var c = cur2(); if (!c || !c.secStart || app.querySelector('.q-paused')) return;
    if (!c.pauseAt) { c.pauseAt = Date.now() - (awayMs || 0); save(); }
    ckHold();
    var overlay = document.createElement('div');
    overlay.className = 'q-paused';
    overlay.innerHTML = '<div class="q-card"><h2>' + t('已暂停', 'Paused') + '</h2><p>' + (auto ? t('离开页面超过 1 分钟，计时已暂停。', 'You were away for over a minute, so the clock stopped.') : '') + t('这次成绩会标为“非正式”。', 'This attempt will be marked informal.') + '</p><button class="q-btn q-btn-primary q-btn-big" data-act="m-unpause">' + t('继续', 'Resume') + '</button></div>';
    app.appendChild(overlay);
  }
  function unpause() {
    var c = cur2(); if (!c || !c.pauseAt) return;
    c.pausedMs += Date.now() - c.pauseAt; c.pauseAt = null; c.informal = true; save();
    var o = app.querySelector('.q-paused'); if (o) o.remove();
    ckGo();
    tick();
  }
  var hiddenAt = null;
  document.addEventListener('visibilitychange', function () {
    if (!MOCK || !M || !cur2() || !cur2().secStart) return;
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt) { var away = Date.now() - hiddenAt; hiddenAt = null; if (away > AWAY_GRACE && !cur2().pauseAt) pause(true, away); else tick(); }
  });

  if (MOCK) app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act'), k = el.getAttribute('data-k');
    var sub = curs && el.closest('.q-sub');
    if (sub && curs[sub.getAttribute('data-q')]) cur = curs[sub.getAttribute('data-q')];
    if (act === 'm-list') mockList();
    else if (act === 'm-intro') mockIntro(setById(k));
    else if (act === 'm-start') mockStart(k);
    else if (act === 'm-resume') { var set = setById(k); loadTest(set).then(function (test) { M = { set: set, test: test }; var c = cur2(); if (!c.secStart) { c.secStart = Date.now(); save(); } if (c.pauseAt) { mockSection(); pause(false); } else mockSection(); }).catch(loadFail); }
    else if (act === 'm-drop') askBox(t('放弃这次作答？', 'Discard this attempt?'), t('放弃', 'Discard'), function () { var ms = mstate(k); if (ms.current) ms.dropped = Math.max(ms.dropped || 0, ms.current.start); ms.current = null; save(); mockList(); });
    else if (act === 'm-result') lastResult(setById(k));
    else if (act === 'm-fav') {
      var fs = setById(k), fa = mstate(k).attempts.slice(-1)[0] || { mode: 'full', answers: {} };
      loadTest(fs).then(function (test) {
        return fetch(fs.key).then(function (r) { return r.json(); }).then(function (key) { M = { set: fs, test: test, att: fa, key: key }; mockReview('fav'); });
      }).catch(loadFail);
    }
    else if (act === 'm-sheet') { var sh = app.querySelector('.q-sheet'); sh.hidden = !sh.hidden; if (!sh.hidden) sh.scrollIntoView({ block: 'nearest' }); }
    else if (act === 'm-go') { cur2().at = +k; save(); mockSection(); }
    else if (act === 'm-opt') { mockAnswer(+el.getAttribute('data-i')); root().querySelectorAll('.q-opt').forEach(function (b, i) { b.classList.toggle('q-picked', i === +el.getAttribute('data-i')); }); }
    else if (act === 'm-piece') { var i = cur.picked.indexOf(null); if (i >= 0) { cur.picked[i] = +el.getAttribute('data-i'); fillSlots(); if (cur.picked.indexOf(null) < 0) { var star = [].indexOf.call(app.querySelectorAll('.q-slot'), app.querySelector('.q-star')); mockAnswer(cur.picked[star]); } } }
    else if (act === 'm-slot') { cur.picked[+el.getAttribute('data-k')] = null; fillSlots(); var a = cur2().answers[cur.q.id]; if (a) { a.c = null; a.p = cur.picked.slice(); save(); markSheet(); } }
    else if (act === 'm-flag') { var c = cur2(); c.flagsQ[cur.q.id] = !c.flagsQ[cur.q.id]; save(); el.classList.toggle('q-flagged'); markSheet(); }
    else if (act === 'm-end') endSection(false);
    else if (act === 'm-next') { var c2 = cur2(); c2.secStart = Date.now(); save(); mockSection(); }
    else if (act === 'm-pause') pause(false);
    else if (act === 'm-unpause') unpause();
    else if (act === 'm-review') mockReview(k);
    else if (act === 'ck-start') ckItem(CK.i);
    else if (act === 'ck-skip') { if (CK && CK.wait && !cur2().pauseAt) { CK.wait = Date.now(); ckCount(); } }
    else if (act === 'ck-mark') ckMark(k, +el.getAttribute('data-i'));
    else if (act === 'm-ai') {
      var mq = {}, a2 = M.att.answers[k] || {}, P2 = {};
      for (var x in Q[k]) mq[x] = Q[k][x]; for (var y in M.key.questions[k]) mq[y] = M.key.questions[k][y];
      if (mq.passage) { P2[mq.passage] = D.passages[mq.passage]; }
      aiExplain(mq, a2.c == null ? null : a2.c, a2.g, M.test.types[mq.type].ja, P2, el.getAttribute('data-mode'));
    }
    else if (act === 'm-back-result') mockResult(M.set, M.att, M.key);
  });
  if (MOCK) app.addEventListener('change', function (e) {
    if (e.target.getAttribute('data-act') !== 'm-guess') return;
    var sub = curs && e.target.closest('.q-sub');
    if (sub && curs[sub.getAttribute('data-q')]) cur = curs[sub.getAttribute('data-q')];
    cur.guess = e.target.checked;
    var a = cur2().answers[cur.q.id];
    if (a) { a.g = cur.guess; save(); }
  });


  // ─── Listening (聴解) ───
  // An item carries `au` (its mp3 in /audio/choukai/, the whole item in test
  // order, and where each segment starts: scene, q, line, num, opt …), `ck`
  // (the transcript and its translations, shown after answering; in a mock
  // test it's in the key) and maybe `pic` (picture options, or the 発話表現
  // scene and the box of the person who speaks). `spoken`: the options are only
  // heard, so the page shows 1 / 2 / 3 until the answer is in.
  // One <audio> element plays everything. iOS starts audio only from a tap;
  // once that element has played, it may go on to the next file by itself,
  // which the mock test's back-to-back items rely on.
  var CK_AUDIO = AUDIO_BASE + '/choukai/', CK_IMG = '/images/choukai/';
  // Private past papers (/past/) give whole signed addresses instead of file names.
  function ckSrc(f) { return /^(https?:)?\//.test(f) ? f : CK_AUDIO + f; }
  function ckImg(f) { return /^(https?:)?\//.test(f) ? f : CK_IMG + f; }
  var ck = { el: null, mode: 'all', end: null, from: 0, loop: false, onEnd: null };
  // Practice speed (0.75× / 1× / 1.25×), kept in prefs; the mock sitting is always 1×.
  var CK_RATES = [0.75, 1, 1.25];
  function ckRate() { return CK_RATES.indexOf(S.prefs.rate) >= 0 ? S.prefs.rate : 1; }
  function ckSetRate(a, r) { a.defaultPlaybackRate = r; a.playbackRate = r; }
  function ckEl() {
    if (ck.el) return ck.el;
    var a = ck.el = new Audio();
    a.preload = 'auto';
    a.addEventListener('timeupdate', function () {
      if (ck.end != null && a.currentTime >= ck.end) {
        // 单句循环: a line played on its own starts again until stopped.
        if (ck.loop && ck.mode === 'seg') a.currentTime = ck.from;
        else { a.pause(); ck.end = null; }
      }
      ckShow();
    });
    a.addEventListener('play', ckShow);
    a.addEventListener('pause', ckShow);
    a.addEventListener('ended', function () { ckShow(); var f = ck.onEnd; ck.onEnd = null; if (f) f(); });
    a.addEventListener('error', function () { if (CK && CK.on) ckFail(); });
    return a;
  }
  // Before the file has loaded, a seek can be lost: set it again once it can play.
  function ckSeek(a, at) {
    if (a.readyState >= 1) a.currentTime = at;
    else a.addEventListener('canplay', function () { if (Math.abs(a.currentTime - at) > 0.3) a.currentTime = at; }, { once: true });
  }
  // Practice and review: ▶ plays the whole item (tap again to pause, once more
  // to go on); a transcript line's ▶ plays just that segment.
  function ckPlay(file, from, len, via) {
    if (player) player.pause();
    var a = ckEl(), src = ckSrc(file), same = a.src.indexOf(src) >= 0;
    if (!same) a.src = src;
    ckSetRate(a, ckRate());
    if (from == null) {
      if (same && ck.mode === 'all' && !a.paused) { a.pause(); return; }
      var resume = same && ck.mode === 'all' && !a.ended && a.currentTime > 0;
      ck.mode = 'all'; ck.end = null;
      if (!resume) ckSeek(a, 0);
    } else { ck.mode = 'seg'; ck.from = from; ck.end = from + len; ckSeek(a, from); }
    a.play().catch(function () {});
    track('quiz_listen_play', { level: LEVEL, part: from == null ? 'all' : 'line', via: via || '' });
  }
  // Jump within an item (tap on the bar, or ↺ 5 s back): plays the whole item from there.
  function ckJump(file, at) {
    if (player) player.pause();
    var a = ckEl(), src = ckSrc(file);
    if (a.src.indexOf(src) < 0) a.src = src;
    ckSetRate(a, ckRate());
    ck.mode = 'all'; ck.end = null;
    ckSeek(a, Math.max(0, at));
    a.play().catch(function () {});
  }
  function ckPlaying(file) { return ck.el && ck.el.src.indexOf(ckSrc(file)) >= 0 ? ck.el.currentTime : 0; }
  function ckStop() {
    ck.onEnd = null; ck.end = null;
    if (ck.el) ck.el.pause();
    if (CK) { clearInterval(CK.timer); CK = null; }
  }
  // Every player on screen: progress of the file playing, ▶ / ⏸.
  function ckAllLabel(file) {
    var a = ck.el, on = a && a.src.indexOf(ckSrc(file)) >= 0 && ck.mode === 'all';
    return on && !a.paused ? '⏸ ' + t('暂停', 'Pause') : on && !a.ended && a.currentTime > 0 ? '▶ ' + t('继续', 'Resume') : '▶ ' + t('全文播放', 'Play all');
  }
  function ckShow() {
    var a = ck.el;
    if (!a) return;
    app.querySelectorAll('.q-ck-all').forEach(function (b) { var l = ckAllLabel(b.getAttribute('data-k')); if (b.textContent !== l) b.textContent = l; });
    app.querySelectorAll('.q-ck-player').forEach(function (p) {
      var on = a.src.indexOf(ckSrc(p.getAttribute('data-k'))) >= 0, dur = +p.getAttribute('data-dur'), at = on ? a.currentTime : 0;
      p.querySelector('.q-ck-bar span').style.width = Math.min(100, at * 100 / dur) + '%';
      p.querySelector('.q-ck-time').textContent = fmt(at * 1000) + ' / ' + fmt(dur * 1000);
      var b = p.querySelector('.q-ck-play');
      if (b) b.textContent = on && !a.paused && ck.mode === 'all' ? '⏸' : '▶';
      var r = p.querySelector('.q-ck-rate');
      if (r) r.textContent = ckRate() + '×';
    });
    // The transcript line being heard, while the item plays.
    app.querySelectorAll('.q-ck-script li[data-t]').forEach(function (li) {
      var on = !a.paused && a.src.indexOf(ckSrc(li.getAttribute('data-k'))) >= 0, t0 = +li.getAttribute('data-t');
      li.classList.toggle('q-ck-cur', on && a.currentTime >= t0 && a.currentTime < t0 + +li.getAttribute('data-d'));
    });
  }
  // The progress bar; practice has a ▶ button, the mock test only the bar.
  function ckPlayer(q, mock) {
    return '<div class="q-ck-player" data-k="' + q.au.f + '" data-dur="' + q.au.dur + '">' +
      (mock ? '' : '<button class="q-btn q-ck-play" data-act="ck-play" data-k="' + q.au.f + '" aria-label="' + t('播放 / 暂停', 'Play / pause') + '">▶</button>' +
        '<button class="q-ck-tool" data-act="ck-back" data-k="' + q.au.f + '" aria-label="' + t('后退 5 秒', 'Back 5 seconds') + '" title="' + t('后退 5 秒', 'Back 5 seconds') + '">↺5</button>') +
      '<span class="q-ck-bar"' + (mock ? '' : ' data-act="ck-seek" data-k="' + q.au.f + '" title="' + t('点一下跳到这里', 'Tap to jump here') + '"') + '><span></span></span><span class="q-ck-time">0:00 / ' + fmt(q.au.dur * 1000) + '</span>' +
      (mock ? '' : '<button class="q-ck-tool q-ck-rate" data-act="ck-rate" aria-label="' + t('语速', 'Speed') + '" title="' + t('语速', 'Speed') + '">' + ckRate() + '×</button>') + '</div>';
  }
  // The 発話表現 scene, with an arrow pointing down at the top of the speaker's
  // box (box = [ymin, xmin, ymax, xmax] on 0–1000) — drawn here, not in the picture.
  function ckScene(q) {
    var b = q.pic.box;
    if (!b) return '<figure class="q-ck-scene q-ck-print"><img src="' + ckImg(q.pic.scene) + '" alt="' + t('题目图', 'The picture') + '"></figure>';
    return '<figure class="q-ck-scene"><img src="' + ckImg(q.pic.scene) + '" alt="' + t('场景图', 'The scene') + '" width="720" height="538">' +
      '<svg class="q-ck-arrow" style="left:' + (b[1] + b[3]) / 20 + '%;top:' + b[0] / 10 + '%" viewBox="0 0 40 60" aria-hidden="true"><path d="M13 1h14v31h11L20 58 2 32h11z"/></svg></figure>';
  }
  var CK_HOW = {
    kadai: ['听对话，回答录音里的问题。', 'Listen to the conversation and answer the question in the recording.'],
    point: ['先听问题，再听对话，选出答案。', 'Hear the question, then the conversation, and pick the answer.'],
    gaiyou: ['听完整段，问题和选项都在录音最后。', 'Listen to the end: the question and the options come last.'],
    hatsuwa: ['看图，听场景说明：箭头指的人该说哪一句？', 'Look at the picture and listen: what does the person with the arrow say?'],
    sokuji: ['听一句话和三个回应，选最合适的回应。', 'Hear a line and three replies; pick the one that fits.'],
    last: ['听完整段，问题在录音最后。', 'Listen to the end: the question comes last.'],
    several: ['先听说明，再听两个人的讨论；最后有两个问题，选项印在下面。', 'First an explanation, then two people discuss it; two questions come at the end, their options are printed below.'],
  };
  // The item as the test booklet prints it: printed options or pictures, the
  // scene picture, or just the numbers of the spoken options. One of several
  // questions on a recording (`passage`) is headed 質問1, 質問2 … as in the booklet.
  function ckQuestion(q, mock, picked) { return (mock ? '' : ckIntro(q)) + (q.passage ? ckSubNo(q) : '') + ckOpts(q, mock, picked); }
  // Practice: the player and what to do.
  function ckIntro(q) {
    var how = CK_HOW[q.type !== 'ctougou' ? q.type : q.passage ? 'several' : q.spoken ? 'gaiyou' : 'last'] || CK_HOW.kadai;
    // In a set: "can't listen now" — skip the set's listening questions, or keep a
    // listening-only set for later (noAudio()).
    var s = S.session, rest = s && s.ids ? s.ids.slice(s.i) : [], text = rest.some(function (id) { return Q[id] && !isCk(Q[id]); });
    var na = s && s.ids ? '<p class="q-noaudio"><button class="q-link" data-act="no-audio">' + (text ? t('现在不方便听？跳过这组的听力题', 'Can’t listen now? Skip the listening in this set') : t('现在不方便听？先存着，回头再听', 'Can’t listen now? Keep this set for later')) + '</button></p>' : '';
    // Until the reader has answered a listening question: say it needs sound (2026-12-01 —
    // many who left a listening page without answering had landed on an audio question).
    var firstCk = !Object.keys(S.answers).some(function (id) { return Q[id] && isCk(Q[id]) && (S.answers[id] || []).length; });
    var tip = firstCk ? '<p class="q-ck-tip">' + t('🎧 这题要听声音，戴上耳机效果更好。', '🎧 This one needs sound — headphones help.') + '</p>' : '';
    return tip + ckPlayer(q) + '<p class="q-muted q-hint">' + t(how[0], how[1]) + t('可以重听。', ' Replay as often as you like.') + '</p>' + na;
  }
  // "Can't listen now": the set's remaining listening questions leave it (the
  // rest goes on); a set of listening only stays saved and the reader goes home
  // (继续 brings it back). GA quiz_no_audio.
  // A saved set taken up again (继续 on the practice home): how far in and how
  // long the reader was away, and the set remembers it for quiz_finish, so a
  // quiz_quit that came back later can be told from one that didn't.
  // A saved set is this browser's own (session is never synced): the questions
  // it still holds may have been answered in another browser or device since it
  // was picked (feedback 2026-11-30 / 12-01: "做对的题在另一个浏览器又推送").
  // Those leave it; a set left with nothing to do is dropped.
  // live: the set is on screen (progress arrived mid-set, e.g. the pull before it
  // took longer than its 4 s): the question or passage on screen stays.
  function trimSession(live) {
    // The daily challenge is the same five for everyone: left whole.
    var s = S.session; if (!s || !s.ids || !s.t || s.kind === 'chal' || (s.level || LEVEL) !== LEVEL) return;
    var from = s.i;
    if (live && from < s.ids.length) {
      var q0 = Q[s.ids[from]]; from++;
      while (q0 && q0.passage && from < s.ids.length && Q[s.ids[from]] && Q[s.ids[from]].passage === q0.passage) from++;
    }
    var rest = s.ids.slice(from), keep = rest.filter(function (id) { return !(lastT(id) > s.t); });
    if (keep.length === rest.length) return;
    track('quiz_trim', { kind: s.kind, level: LEVEL, gone: rest.length - keep.length, left: keep.length, live: live ? 1 : 0 });
    if (!keep.length && !from) S.session = null;
    else s.ids = s.ids.slice(0, from).concat(keep);
    save();
  }
  function resumed() {
    trimSession();
    var s = S.session; if (!s || !s.ids || !T.begun(s)) return;   // opened again, nothing answered yet: that is a start
    var last = 0; (s.res || []).forEach(function (r) { last = Math.max(last, lastT(r.id || r)); });
    var h = last ? (Date.now() / 1000 - last) / 3600 : -1;   // answer t is in seconds
    s.resumed = 1; save();
    track('quiz_resume', { kind: s.kind, level: LEVEL, pos: (s.res || []).length, size: s.ids.length, away: h < 0 ? 'unknown' : h < 1 ? '<1h' : h < 24 ? '1-24h' : h < 72 ? '1-3d' : '3d+' });
  }
  function noAudio() {
    var s = S.session; if (!s || !s.ids) return home();
    var rest = s.ids.slice(s.i), keep = rest.filter(function (id) { return !(Q[id] && isCk(Q[id])); });
    track('quiz_no_audio', { kind: s.kind, level: LEVEL, pos: s.res.length, skipped: rest.length - keep.length, left: keep.length });
    if (!keep.length) { quit('no_audio'); save(); return home(); }
    s.ids = s.ids.slice(0, s.i).concat(keep); save(); ask();
  }
  function ckSubNo(q) { return '<p class="q-subno" lang="ja">質問' + (q.part + 1) + '</p>'; }
  function ckOpts(q, mock, picked) {
    var act = mock ? 'm-opt' : 'opt', cls = function (i) { return 'q-opt' + (picked === i ? ' q-picked' : ''); }, h = '';
    if (q.pic && q.pic.scene) h += ckScene(q);
    if (q.pic && q.pic.opts) h += '<ol class="q-ck-pics">' + q.pic.opts.map(function (f, i) {
      return '<li><button class="' + cls(i) + ' q-ck-pic" data-act="' + act + '" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><img src="' + ckImg(f) + '" alt="' + esc(plainJa(q.options[i])) + '" width="304" height="343"></button></li>';
    }).join('') + '</ol>';
    else if (q.spoken) h += '<ol class="q-ck-nums">' + q.options.map(function (o, i) { return '<li><button class="' + cls(i) + '" data-act="' + act + '" data-i="' + i + '" aria-label="' + (i + 1) + '"><span class="q-num">' + (i + 1) + '</span></button></li>'; }).join('') + '</ol>';
    else h += '<ol class="q-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><button class="' + cls(i) + '" data-act="' + act + '" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span></button></li>'; }).join('') + '</ol>';
    return h;
  }
  function ckTr(q) { return (q.ck.tr && q.ck.tr[EN ? 'en' : 'zh']) || {}; }
  function ckWho(s) { return EN ? s : s.replace(/^M/, '男').replace(/^F/, '女'); }
  // A spoken option revealed after answering: its text and translation.
  function ckOptText(q, i) { var tr = (ckTr(q).options || [])[i]; return '<span class="q-ck-otext"><span lang="ja">' + q.options[i] + '</span>' + (tr ? '<small>' + esc(tr) + '</small>' : '') + '</span>'; }
  function ckSegBtn(q, k, i) {
    var sg = (q.au.segs || []).filter(function (x) { return x.k === k && x.i === i; })[0];
    return sg ? '<button class="q-say" data-act="ck-seg" data-k="' + q.au.f + '" data-t="' + sg.t + '" data-d="' + sg.d + '" aria-label="' + t('听这句', 'Play this line') + '" title="' + t('听这句', 'Play this line') + '">▶</button>' : '';
  }
  // Where the words quoted as evidence are heard: each 「…」 of the line found in a part of the recording
  // (a line, the scene, a spoken option). The audio is timed per part, so the moment inside a part is
  // estimated from how far into its text the quote stands — it starts a little early and runs a little long.
  function ckEvAt(q, ev) {
    var segs = (q.au && q.au.segs) || [], parts = ckParts(q), out = [], seen = {};
    var bare = function (x) { return plainJa(x).replace(/[「」『』\s]/g, ''); };
    var re = /「((?:[^「」]|「[^「」]*」)+)」/g, m;
    while ((m = re.exec(ev))) {
      var qt = String(m[1]).replace(/[「」『』\s]/g, '').replace(/[。、！？]+$/, '');
      if (qt.length < 4) continue;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i], tx = bare(p.ja), at = tx.indexOf(qt);
        if (at < 0) continue;
        var sg = segs.filter(function (x) { return x.k === p.k && x.i === p.i; })[0];
        if (sg) {
          var from = Math.max(sg.t, sg.t + sg.d * at / tx.length - 1), len = Math.min(sg.t + sg.d - from, sg.d * qt.length / tx.length + 2.4), key = Math.round(from);
          if (!seen[key]) { seen[key] = 1; out.push({ t: Math.round(from * 100) / 100, d: Math.round(len * 100) / 100 }); }
        }
        break;
      }
    }
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function ckEvBtns(q, ev) {
    var at = ckEvAt(q, ev), clock = function (s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
    if (!at.length) return '';
    return '<div class="q-ckev">' + at.map(function (x, i) {
      return '<button class="q-btn q-ckev-b" data-act="ck-seg" data-via="ev" data-k="' + q.au.f + '" data-t="' + x.t + '" data-d="' + x.d + '">▶ ' +
        (at.length > 1 ? t('再听第 ' + (i + 1) + ' 句', 'Hear quote ' + (i + 1)) : t('再听这一句', 'Hear it again')) + '<span>' + clock(x.t) + '</span></button>';
    }).join('') + '</div>';
  }
  // The transcript in the order it is heard (the segments of `au`): narrator's
  // scene and question(s), each line with its speaker, the spoken options; a ▶
  // per segment and the translation under each.
  // `fold`: behind 显示原文 (after a miss, so the reader listens again before reading).
  function ckScript(q, fold) {
    var segs = (q.au && q.au.segs) || [];
    var row = function (who, ja, sub, btn, cls, sg, wsp) { return '<li' + (cls ? ' class="' + cls + '"' : '') + (sg ? ' data-k="' + q.au.f + '" data-t="' + sg.t + '" data-d="' + sg.d + '"' : '') + (wsp ? ' data-wsp="' + esc(JSON.stringify(wsp)) + '"' : '') + '>' + (who ? '<b class="q-ck-who">' + esc(who) + '</b>' : '') + '<span><span lang="ja">' + ja + '</span>' + btn + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></li>'; };
    var open = fold ? '<details class="q-ck-fold"><summary>' + t('显示原文', 'Show the transcript') + ' <span class="q-muted">' + t('先再听一遍，看能不能听出来', 'listen once more first') + '</span></summary>' : '';
    return open + '<div class="q-ck-script" data-q="' + esc(q.id) + '"><p class="q-ck-head">' + t('听力原文', 'Transcript') +
      // 全文播放 (2026-11-26): the whole item from here, the line being heard lit up.
      (q.au && q.au.f ? ' <button class="q-ck-tool q-ck-all" data-act="ck-play" data-via="script" data-k="' + q.au.f + '">' + ckAllLabel(q.au.f) + '</button>' : '') +
      (segs.length ? ' <button class="q-ck-tool q-ck-loop' + (ck.loop ? ' q-on' : '') + '" data-act="ck-loop" aria-pressed="' + ck.loop + '" title="' + t('点 ▶ 听一句时反复播放，适合跟读', 'Repeat a line played with ▶, for shadowing') + '">🔁 ' + t('单句循环', 'Repeat line') + '</button>' : '') +
      '</p><ol>' + ckParts(q).map(function (p) {
      return row(p.who, p.ja, p.tr, ckSegBtn(q, p.k, p.i), p.who ? '' : 'q-ck-nar', segs.filter(function (x) { return x.k === p.k && x.i === p.i; })[0], q.cksp && q.cksp[p.k + p.i]);
    }).join('') + '</ol>' + ckWords(q) + '</div>' + (fold ? '</details>' : '');
  }
  // Plain text of the transcript for the AI context.
  function ckPlain(q) {
    return ckParts(q).map(function (p) { return (p.who ? p.who + '：' : '') + plainJa(p.ja) + (p.tr ? '（' + p.tr + '）' : ''); }).join('\n');
  }
  // The transcript's parts { k, i, who, ja, tr }: scene, question(s), lines,
  // spoken options, ordered like the recording (a question asked after the talk
  // comes after it; the repeated question and the numbers are left out).
  function ckParts(q) {
    var tr = ckTr(q), c = q.ck, out = [], add = function (k, i, who, ja, sub) { out.push({ k: k, i: i, who: who, ja: ja, tr: sub }); };
    if (c.scene) add('scene', 0, '', c.scene, tr.scene);
    if (c.questions) c.questions.forEach(function (x, i) { add('q', i, '', x, (tr.questions || [])[i]); });
    else if (c.question) add('q', 0, '', c.question, tr.question);
    c.lines.forEach(function (l, i) { add('line', i, ckWho(l[0]), l[1], (tr.lines || [])[i]); });
    if (q.spoken) q.options.forEach(function (o, i) { add('opt', i, String(i + 1), o, (tr.options || [])[i]); });
    var segs = (q.au && q.au.segs) || [], at = function (p) { for (var k = 0; k < segs.length; k++) if (segs[k].k === p.k && segs[k].i === p.i) return k; return 1e9; };
    return out.map(function (p, n) { return { p: p, n: n }; }).sort(function (a, b) { return at(a.p) - at(b.p) || a.n - b.n; }).map(function (x) { return x.p; });
  }
  // A mock test's listening item in the review: replayable, then as in practice.
  // `again`: another question on a recording already shown above (no player or transcript).
  function ckShown(q, a, again) {
    var mark = function (i) { return i === q.answer ? ' q-ok' : i === a.c ? ' q-bad' : ''; };
    var h = (again ? '' : ckPlayer(q)) + (q.passage ? ckSubNo(q) : '') + (q.pic && q.pic.scene ? ckScene(q) : '');
    if (q.pic && q.pic.opts) h += '<ol class="q-ck-pics">' + q.pic.opts.map(function (f, i) { return '<li><div class="q-opt q-ck-pic' + mark(i) + '"><span class="q-num">' + (i + 1) + '</span><img src="' + ckImg(f) + '" alt="' + esc(plainJa(q.options[i])) + '" width="304" height="343" loading="lazy"></div></li>'; }).join('') + '</ol>';
    else h += '<ol class="q-opts' + (q.spoken ? ' q-ck-nums q-ck-shown' : '') + '" lang="ja">' + q.options.map(function (o, i) { return '<li><div class="q-opt' + mark(i) + '"><span class="q-num">' + (i + 1) + '</span>' + (q.spoken ? ckOptText(q, i) : o) + '</div></li>'; }).join('') + '</ol>';
    return h;
  }
  function ckReview(q, a, again, why) {
    var ok = a.c === q.answer, h = ckShown(q, a, again);
    h += '<p class="q-verdict ' + (ok ? 'q-v-ok' : 'q-v-bad') + '">' + (a.c == null ? t('没答', 'Not answered') : ok ? (a.g ? t('✓ 猜对了', '✓ Guessed right') : '✓ ' + t('正确', 'Correct')) : '✗ ' + t('你选了 ', 'You chose ') + (a.c + 1)) + '</p>' + (why || '');
    return h + '<div class="q-explain">' + whySecs(q, a.c == null ? null : a.c, ok, '').h + (again ? '' : '<div class="q-sec q-sec-script">' + ckScript(q, !ok) + '</div>') + '</div>';
  }

  // The mock test's listening sitting, like the real one: one tap starts it,
  // then every item plays once, in order, with no replay or seeking, and a
  // silent pause to answer after it (sec.pause[type] seconds, with a
  // countdown). The current item's options are on screen; the answer sheet
  // keeps every item heard so far answerable until the sitting ends.
  // c.ckAt (saved) is the item playing, so a reload can go on from there.
  // A recording with several questions (統合理解) is one item: its questions are
  // on screen together, it plays once, and the pause is the type's for each.
  var CK = null;   // { ids, i, n (questions in item i), on, wait (deadline ms), left (ms, while paused), timer }
  // The ids heard in the recording that starts at CK.ids[i].
  function ckGroup(i) {
    var p = Q[CK.ids[i]].passage, out = [CK.ids[i]];
    for (var j = i + 1; p && j < CK.ids.length && Q[CK.ids[j]].passage === p; j++) out.push(CK.ids[j]);
    return out;
  }
  // The 番 of a listening question within its もんだい: recordings, not questions, are counted.
  function ckNo(p, id) {
    var n = 0, last = null;
    for (var k = 0; k <= p.ids.indexOf(id); k++) { var r = Q[p.ids[k]].passage || p.ids[k]; if (r !== last) { n++; last = r; } }
    return n;
  }
  function ckSitting() {
    view(false);
    var c = cur2(), sec = curSec(), ids = secIds(sec);
    cur = null; curs = null;
    CK = { ids: ids, i: Math.min(c.ckAt || 0, ids.length - 1), n: 1, on: false, wait: null, left: null, timer: null };
    app.innerHTML = '<div class="q-mockbar"><span class="q-clock">' + fmt(remaining()) + '</span><span>' + esc(sec.ja) + '</span><span class="q-muted q-answered"></span>' +
      '<button class="q-btn" data-act="m-sheet">' + t('答题卡', 'Answer sheet') + '</button><button class="q-btn" data-act="m-pause">' + t('暂停', 'Pause') + '</button></div>' +
      '<div class="q-mgrid"><div class="q-sheet q-ck-sheet" hidden></div><div class="q-card q-ck-now"><h2>' + esc(sec.ja) + ' <small class="q-muted">' + esc(bi(sec)) + '</small></h2><ul class="q-rules">' +
      '<li>' + t('一共 ' + ids.length + ' 题，按顺序播放，每题只放一次，不能回放。', ids.length + ' items, played in order, each once, no replay.') + '</li>' +
      '<li>' + t('每题播完后有几秒作答时间，倒计时结束自动播下一题。', 'After each one there are a few seconds to answer; then the next one starts by itself.') + '</li>' +
      '<li>' + t('听过的题可以在答题卡上改答案，直到听力结束。', 'Until the end you can change any answer so far on the answer sheet.') + '</li>' +
      '<li>' + t('请打开声音，最好戴耳机。', 'Turn the sound on; headphones help.') + '</li></ul>' +
      '<div class="q-actions q-start"><button class="q-btn q-btn-primary q-btn-big" data-act="ck-start">▶ ' + (CK.i ? t('从第 ' + (CK.i + 1) + ' 题接着听', 'Go on from item ' + (CK.i + 1)) : t('开始听力', 'Start listening')) + '</button></div></div></div>';
    ckSheet();
    if (!M.timer) M.timer = setInterval(tick, 1000);
    toTop();
  }
  // Plays item i (called from a tap the first time, then from the countdown).
  function ckItem(i) {
    var c = cur2(), sec = curSec();
    if (i >= CK.ids.length) { c.ckAt = CK.ids.length; save(); return endSection(true); }
    var group = ckGroup(i);
    CK.i = c.ckAt = i; CK.n = group.length; CK.on = true; save();
    var id = CK.ids[i], q = Q[id], prob = problemOf(sec, id);
    var guess = function (a) { return '<div class="q-actions"><label class="q-guess"><input type="checkbox" data-act="m-guess"' + (a.g ? ' checked' : '') + '> ' + t('猜的', 'Guessing') + '</label></div>'; };
    app.querySelector('.q-ck-now').innerHTML = '<p class="q-prob"><b>' + t('问题 ', 'もんだい') + prob.no + '</b> ' + esc(D.types[prob.type].ja) + ' <small class="q-muted">' + esc(bi(D.types[prob.type])) + '</small><span class="q-qno">' + ckNo(prob, id) + '番 · ' + (i + group.length) + '/' + CK.ids.length + '</span></p>' +
      ckPlayer(q, true) + '<p class="q-ck-wait q-muted">' + ICO_EAR + t('正在播放…', 'Playing…') + '</p>' +
      group.map(function (x) { var a = c.answers[x] || {}; return group.length > 1 ? '<div class="q-sub" data-q="' + x + '">' + ckQuestion(Q[x], true, a.c) + guess(a) + '</div>' : ckQuestion(Q[x], true, a.c) + guess(a); }).join('');
    // Each question its own state (cur is the one a tap is in, as for a passage).
    curs = group.length > 1 ? {} : null;
    group.forEach(function (x) {
      var st = { q: Q[x], start: Date.now(), picked: [], guess: !!(c.answers[x] || {}).g, done: false, mock: true, root: curs ? app.querySelector('.q-ck-now .q-sub[data-q="' + x + '"]') : null };
      if (curs) curs[x] = st; else cur = st;
    });
    if (curs) cur = curs[id];
    ckSheet();
    var el = ckEl();
    ck.mode = 'all'; ck.end = null;
    el.src = ckSrc(q.au.f);
    ckSetRate(el, 1);
    ck.onEnd = function () { ckWait(group.length * ((sec.pause || {})[q.type] || 10) * 1000); };
    el.play().catch(ckFail);
  }
  function ckWait(ms) {
    CK.wait = Date.now() + ms;
    ckCount();
    CK.timer = setInterval(ckCount, 250);
  }
  function ckCount() {
    var c = cur2();
    if (!CK || !c || c.pauseAt) return;
    var left = CK.wait - Date.now(), el = app.querySelector('.q-ck-wait');
    // The countdown, with a way on for a reader who has answered (the real test has none).
    if (el && left > 0) {
      if (!el.querySelector('.q-ck-left')) el.innerHTML = '✎ ' + t('作答时间 ', 'Time to answer: ') + '<span class="q-ck-left"></span>' + t(' 秒', ' s') +
        ' <button class="q-btn" data-act="ck-skip">' + (CK.i + CK.n < CK.ids.length ? t('下一题', 'Next') + ' →' : t('结束听力', 'Finish listening') + ' →') + '</button>';
      el.querySelector('.q-ck-left').textContent = Math.ceil(left / 1000);
    }
    if (left > 0) return;
    clearInterval(CK.timer); CK.timer = null; CK.wait = null;
    ckItem(CK.i + CK.n);
  }
  // The audio wouldn't play (no tap yet after a reload, or a network error): a tap retries.
  function ckFail() {
    var el = app.querySelector('.q-ck-wait');
    if (el) el.innerHTML = '<button class="q-btn q-btn-primary" data-act="ck-start">▶ ' + t('点这里播放', 'Tap to play') + '</button> <span class="q-muted">' + t('录音没能播放', 'The recording didn’t start') + '</span>';
  }
  function ckHold() { if (!CK || !CK.on) return; if (ck.el) ck.el.pause(); if (CK.wait) CK.left = CK.wait - Date.now(); }
  function ckGo() {
    if (!CK || !CK.on) return;
    if (CK.wait) CK.wait = Date.now() + CK.left;
    else if (ck.el && !ck.el.ended) ck.el.play().catch(ckFail);
  }
  // The answer sheet: every item, numbers to mark; items not played yet are locked.
  function ckSheet() {
    var c = cur2(), sec = curSec(), sh = app.querySelector('.q-ck-sheet');
    if (!sh || !CK) return;
    sh.innerHTML = sec.problems.map(function (p) {
      return '<div class="q-sheet-row"><span>' + t('问题', 'もんだい') + p.no + '</span>' + p.ids.map(function (x) {
        var at = CK.ids.indexOf(x), open = at < CK.i + CK.n && CK.on, now = at >= CK.i && open, aa = c.answers[x];
        return '<span class="q-ck-mark"><small>' + ckNo(p, x) + (Q[x].passage ? '-' + (Q[x].part + 1) : '') + '</small>' + Q[x].options.map(function (o, i) {
          return '<button class="q-cell' + (aa && aa.c === i ? ' q-cell-done' : '') + (now ? ' q-cell-on' : '') + '" data-act="ck-mark" data-k="' + x + '" data-i="' + i + '"' + (open ? '' : ' disabled') + '>' + (i + 1) + '</button>';
        }).join('') + '</span>';
      }).join('') + '</div>';
    }).join('') + '<button class="q-btn" data-act="m-end">' + t('交卷', 'Submit') + '</button>';
    var n = CK.ids.filter(function (x) { return c.answers[x] && c.answers[x].c != null; }).length, el = app.querySelector('.q-answered');
    if (el) el.textContent = n + '/' + CK.ids.length;
  }
  function ckMark(id, i) {
    var c = cur2(), a = c.answers[id] || (c.answers[id] = {});
    a.c = a.c === i ? null : i;   // tapping the marked number again clears it
    save();
    ckSheet();
    var blk = curs ? curs[id] && curs[id].root : cur && cur.q.id === id && app.querySelector('.q-ck-now');
    if (blk) blk.querySelectorAll('.q-opt').forEach(function (b, k) { b.classList.toggle('q-picked', k === a.c); });
  }


  // ─── Flashcards (/n5-cards/) ───
  // One grammar point (data from build-anki.js) gives up to two cards, each
  // switchable in settings:
  //   recognition (key = id)    the pattern → meaning, rules, examples
  //   fill-in     (key = id|c)  an example with its grammar blanked and the
  //                             translation as the hint → the full sentence
  // Scheduled like Anki: new cards go through two short learning steps, then
  // review intervals grow by the card's ease. State: S.cards[key] = { s:
  // 'learn' | 'review', step, due (ms), ivl (days), ease, lapses };
  // S.cardDays[date] = { n: new cards started, r: reviews }.
  var CARD_STEPS = [60e3, 10 * 60e3];    // learning steps: 1 min, 10 min
  var MIN_EASE = 1.3, DAY_MS = 86400e3;
  var C = [], cq = null;                  // all grammar points; the card on screen { key, c, kind, ex }
  function cardsLoad() {
    window.addEventListener('hashchange', function () { if (location.hash === '#today' && !CTD) location.reload(); });
    if (location.hash === '#today') { CTD = {}; from('today', '', {}, T.came(T.back('', EN).u)); view(false); app.innerHTML = '<p class="q-muted q-loading">' + t('载入中…', 'Loading…') + '</p>'; }
    fetch(app.getAttribute('data-src')).then(function (r) { return r.json(); }).then(function (d) { C = d; if (CTD) return cardsToday(true); return T.load(null, GIX).then(cardsHome); }).catch(loadFail);
  }
  // ─── 背语法 of the home page: /nX-cards/#today (aileen, Phase 5.3.2, 2026-12-24) ───
  // The same cards and buttons, begun at once: what is due of this level, points added to 语法本 with them — T.take('g')
  // in today.js, at most 15 at a time —, then today's new cards, then the ones just met once more. Leaving it leads home; a
  // reload, or opening it again, goes on with what is left. The numbers of this page's own start (cardQueue()) are the same
  // ones, T.study('g'), without the limit of 15 (Phase 5.3.3: of this level only, both).
  var CTD = null;
  function cardsToday(first) {
    var fail = function () { app.innerHTML = '<p class="q-muted">' + t('没有载入成功，学习记录没有受影响。', 'Couldn’t load the cards; your record is as it was.') + '</p><p class="q-next"><button class="q-btn q-btn-primary" data-act="c-more">' + t('重试', 'Try again') + '</button> <button class="q-btn" data-act="c-home">' + backTx() + '</button></p>'; };
    return Promise.all([T.load(null, GIX), first ? T.sync() : null]).then(function () { T.take('g', true, LEVEL); track('cards_start', { level: LEVEL, from: 'home', kinds: (cardKinds().r ? 'r' : '') + (cardKinds().c ? 'c' : '') }); nextCard(); }).catch(fail);
  }
  function unitOf(x) {   // [key, level] → a card to show
    var id = x[0].replace(/\|c$/, ''), c = C.filter(function (c) { return c.id === id; })[0], z = x[0] !== id;
    return c && (!z || (c.cloze && c.cloze.length)) ? { key: x[0], c: c, kind: z ? 'c' : 'r' } : null;
  }
  function unitsOf(xs) { return xs.map(unitOf).filter(Boolean); }
  function byDue(a, b) { return ((S.cards[a.key] || {}).due || 0) - ((S.cards[b.key] || {}).due || 0); }
  function todayQueue() {
    var q = T.take('g', false, LEVEL);
    return queueOf(unitsOf(q.g.concat(q.c)), unitsOf(q.pend), q.more);
  }
  // run = the due ones to go through, learn = begun today and not learned to the end → { all, due, fresh, learning, rev }.
  function queueOf(run, learn, more) {
    var W = T.study('g', LEVEL), n = Date.now(), have = {};
    T.due(S, LEVEL).g.forEach(function (x) { have[x[0]] = 1; });
    // a card missed in this run comes again within minutes, like the new ones
    for (var k in AGAIN) if (S.cards[k] && S.cards[k].s === 'learn' && !learn.concat(run).some(function (u) { return u.key === k; })) learn.push(AGAIN[k]);
    return { all: run, rev: run.length, due: run.concat(learn.filter(function (u) { return S.cards[u.key].due <= n; })).sort(byDue), fresh: units().filter(function (u) { return !S.cards[u.key] && !have[u.key]; }).slice(0, Math.max(W.fresh, CTD || !XTRA ? 0 : XTRA - T.newToday(S, LEVEL))), learning: learn, more: more, day: W };
  }
  var AGAIN = {};   // cards graded in this visit, by key
  function todayEnd() {
    view(false); cq = null;
    var q = T.take('g', false, LEVEL), n = q.more + q.g.length + q.c.length, u = cardKinds().c || q.c.length, d = CTD.did || { n: 0, r: 0 };
    var b = function (act, tx, main) { return '<button class="q-btn' + (main ? ' q-btn-primary' : '') + '" data-act="' + act + '">' + tx + '</button>'; };
    var did = [d.r ? t('复习 ' + d.r + (u ? ' 张' : ' 个'), d.r + ' reviewed') : '', d.n ? t('新学 ' + d.n + (u ? ' 张' : ' 个'), d.n + ' new') : ''].filter(Boolean).join(' · ');
    app.innerHTML = '<div class="q-card q-cd-end"><h2>' + (n ? t('这一轮学完了', 'Round done') : ICO_DONE + t('今日语法学习已完成', 'Today’s grammar is done')) + '</h2>' + (did ? '<p>' + did + '</p>' : '') +
      (n ? '<p class="q-muted">' + t('还有 ' + n + (u ? ' 张语法卡' : ' 个语法点') + '待复习。', n + ' more to review.') + '</p>' : '') +
      '<p class="q-next">' + (n ? b('c-more', t('继续复习', 'Continue the review') + ' →', 1) + ' ' : '') + b('c-home', backTx(), !n) + '</p></div>';
    toTop();
  }
  function cday() { return S.cardDays[today()] || (S.cardDays[today()] = { n: 0, r: 0 }); }
  // The study plan (T.goal(), site/plan.js): new cards a day, 0 while they are paused (仅复习).
  function newLimit() { var g = T.goal(S); return g.gp ? 0 : g.g; }
  var XTRA = 0;   // new cards asked for by hand while they are paused: up to this many begun today
  function cardKinds() { var k = S.prefs.cardKinds || { r: true, c: false }; return (k.r || k.c) ? k : { r: true, c: false }; }
  // Every enabled card, recognition before fill-in for the same point.
  function units() {
    var k = cardKinds(), out = [];
    C.forEach(function (c) {
      if (k.r) out.push({ key: c.id, c: c, kind: 'r' });
      if (k.c && c.cloze && c.cloze.length) out.push({ key: c.id + '|c', c: c, kind: 'c' });
    });
    return out;
  }
  function cardQueue() {
    if (CTD) return todayQueue();
    var D = T.due(S, LEVEL), q = queueOf(unitsOf(D.g.concat(D.c)), unitsOf(D.pg), 0), n = Date.now();
    q.all = units();
    q.all.forEach(function (u) { var x = S.cards[u.key]; if (x && x.s === 'learn' && x.due > n && !q.learning.some(function (l) { return l.key === u.key; })) q.learning.push(u); });   // missed in a review, back within minutes
    return q;
  }
  // The deck's home (aileen, 2026-12-22: Phase 4.3): today's work first — what is due, what is new, one button —, then
  // the long-term figures. Nothing else on the page (Phase 4.3.1).
  var ICO_SET = ico('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>');
  var ICO_INFO = ico('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>');
  var cdSet = false, cdTip = false;   // 学习设置 / the note on 已熟记 open: kept when a change draws the page again
  function cardsHome() {
    var was = document.body.classList.contains('quiz-busy'), act = document.activeElement, foc = act && app.contains(act) && act.getAttribute('data-act') ? '[data-act="' + act.getAttribute('data-act') + '"]' + (act.getAttribute('data-k') ? '[data-k="' + act.getAttribute('data-k') + '"]' : '') : '';
    view(true); cq = null;
    var q = cardQueue(), k = cardKinds(), now = Date.now(), all = q.all.length;
    var seen = q.all.filter(function (u) { return S.cards[u.key]; }).length;
    var mature = q.all.filter(function (u) { var x = S.cards[u.key]; return x && x.s === 'review' && x.ivl >= 21; }).length;
    var nextDue = q.all.map(function (u) { return S.cards[u.key] && S.cards[u.key].due; }).filter(function (x) { return x && x > now; }).sort(function (a, b) { return a - b; })[0];
    var begun = q.all.some(function (u) { var x = S.cards[u.key]; return x && x.t && new Date(x.t).toDateString() === new Date(now).toDateString(); });
    // cards still in their short learning steps that nextCard() would show at once
    var soon = q.rev || q.fresh.length ? 0 : q.learning.filter(function (u) { return S.cards[u.key].due - now < 20 * 60e3; }).length;
    // A point is one card unless fill-in cards are on: then it is counted in points, as on the home page.
    var cz = k.c, u = cz ? ' 张' : ' 个', ue = function (n) { return (cz ? 'card' : 'point') + (n === 1 ? '' : 's'); }, G = T.goal(S);
    var todo = q.fresh.length + q.rev + soon, cards = function (n) { return t(n + u, n + ' ' + ue(n)); };
    var h = '<section class="cd-today" aria-labelledby="cd-t"><div class="cd-h"><h2 id="cd-t">' + t('今日任务', 'Today') + '</h2><button type="button" class="q-link cd-setb" data-act="c-set" aria-expanded="' + cdSet + '" aria-controls="cd-set">' + ICO_SET + t('学习设置', 'Settings') + '</button></div>' +
      '<div class="q-settings cd-set" id="cd-set"' + (cdSet ? '' : ' hidden') + '>' +
      '<fieldset class="q-kinds"><legend>' + t('卡片类型', 'Card types') + '</legend>' +
      '<label><input type="checkbox" data-act="c-kind" data-k="r"' + (k.r ? ' checked' : '') + '> <b>' + t('认卡', 'Recognition') + '</b> <span class="q-muted">' + t('看语法点，想含义和用法', 'see the pattern, recall what it means and how it’s used') + '</span></label>' +
      '<label><input type="checkbox" data-act="c-kind" data-k="c"' + (k.c ? ' checked' : '') + '> <b>' + t('填空卡', 'Fill-in') + '</b> <span class="q-muted">' + t('看例句和翻译，想挖掉的语法部分（学过再开）', 'see a sentence and its translation, recall the missing grammar (best after recognition)') + '</span></label></fieldset>' +
      '<p class="cd-plan">' + t(cz ? '每日新学语法卡' : '每日新学语法点', cz ? 'New cards a day' : 'New points a day') + ' <button type="button" class="q-btn" data-act="c-plan">' + (G.gp ? t('仅复习', 'Review only') : t(G.g + u, G.g)) + ' ›</button></p>' +
      '<p class="q-muted">' + t('进度和练习题记录存在一起，可以在练习页导出备份。', 'Progress is stored with your practice record; export it from the practice page.') + '</p></div>' +
      '<p class="cd-lead">' + t('根据你的记忆情况，系统会自动安排新卡学习和复习。', 'New cards and reviews are planned for you from how well you remember.') + '</p>' +
      '<div class="cd-do"><dl class="cd-n"><div><dt>' + t('待复习', 'To review') + '</dt><dd><b>' + q.rev + '</b> ' + t(u.slice(1), ue(q.rev)) + '</dd></div><div><dt>' + t(cz ? '今日新卡' : '今日新学', 'New today') + '</dt><dd><b>' + q.fresh.length + '</b> ' + t(u.slice(1), ue(q.fresh.length)) + '</dd></div></dl>';
    if (todo) h += '<button class="q-btn q-btn-primary q-btn-big" data-act="c-start">' + (begun ? t('继续学习', 'Continue') : q.fresh.length ? t('开始学习', 'Start studying') : t('开始复习', 'Start reviewing')) + '</button></div>' +
      (soon ? '<p class="cd-note">' + t('刚学的 ' + soon + u + '还要再看一遍。', cards(soon) + ' you just met ' + (soon === 1 ? 'needs' : 'need') + ' one more look.') + '</p>' : '');
    else h += '<p class="cd-done">' + ICO_DONE + '<b>' + (G.gp && !begun ? t('今日暂无待复习', 'Nothing due today') : t('今日任务已完成', 'All done for today')) + '</b></p></div><p class="cd-note">' +
      (G.gp ? t('已暂停新学，到期内容仍会正常安排复习。', 'New ones are paused; what falls due still comes back for review. ') : '') +
      (!G.gp && seen < all && !q.day.out ? t('今天的 ' + LEVEL + (cz ? ' 新卡' : ' 新语法点') + '已达到上限 ' + newLimit() + u + '。', 'You’ve reached today’s limit of ' + newLimit() + ' new ' + LEVEL + ' ' + ue(newLimit()) + '. ') : '') +
      (nextDue ? t('下一张复习：', 'Next review: ') + new Date(nextDue).toLocaleString(EN ? 'en' : 'zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '') + '</p>' +
      (G.gp && !q.day.out ? '<p class="cd-note"><button type="button" class="q-btn" data-act="c-extra">' + t('自己再学 ' + G.g + u, 'Learn ' + G.g + ' new anyway') + '</button></p>' : '');
    var pc = !all ? 0 : seen === all ? 100 : seen ? Math.min(99, Math.max(1, Math.round(seen / all * 100))) : 0;
    h += '</section><section class="cd-deck" aria-labelledby="cd-d"><h2 id="cd-d">' + t('学习进度', 'Progress') + '</h2>' +
      '<p class="cd-p"><span>' + t('已学习 <b>' + seen + ' / ' + all + '</b>' + u, '<b>' + seen + ' / ' + all + '</b> ' + ue(all) + ' studied') + '</span><span>' + pc + '%</span></p>' +
      '<div class="q-cardbar" role="progressbar" aria-label="' + t('已学习', 'Studied') + '" aria-valuemin="0" aria-valuemax="' + all + '" aria-valuenow="' + seen + '"><i style="width:' + (all ? Math.round(seen / all * 1000) / 10 : 0) + '%"></i></div>' +
      '<p class="cd-s">' + t('未学习 ' + (all - seen) + u, (all - seen) + ' not started') + ' · ' + t('已熟记 ' + mature + u, mature + ' well known') + '<button type="button" class="cd-i" data-act="c-mi" aria-expanded="' + cdTip + '" aria-controls="cd-mi" aria-label="' + t('已熟记是什么意思', 'What “well known” means') + '">' + ICO_INFO + '</button>' + (k.c ? ' <span>' + (k.r ? t('（认卡和填空卡一起计算）', '(recognition and fill-in cards together)') : t('（只算填空卡）', '(fill-in cards only)')) + '</span>' : '') + '</p><p class="cd-it" id="cd-mi"' + (cdTip ? '' : ' hidden') + '>' + t('一张卡的复习间隔达到 21 天，就算已熟记。之后选了「忘了」会重新学，间隔回到 21 天再算。', 'A card counts as well known once its review interval reaches 21 days. Press Again later and it stops counting until it is back at 21 days.') + '</p></section>';
    app.innerHTML = h;
    if (was) window.scrollTo(0, 0);
    else if (foc) { var el = app.querySelector(foc); if (el) el.focus({ preventScroll: true }); }
  }
  // A fill-in hint: the translation without the "→ usage" note that would give it away.
  function hint(e) { return String((EN ? e.en : e.zh) || '').split(/\s*→/)[0]; }
  function nextCard() {
    view(false);
    var q = cardQueue(), n = Date.now();
    // Due learning/review cards first; a new card when nothing is due; a learning
    // card due within a few minutes rather than ending the session early.
    var u = q.due[0] || q.fresh[0];
    if (!u) u = q.learning.filter(function (x) { return S.cards[x.key].due - n < 20 * 60e3; }).sort(function (a, b) { return S.cards[a.key].due - S.cards[b.key].due; })[0];
    if (!u) { cq = null; track('cards_done', { level: LEVEL }); return CTD ? todayEnd() : cardsHome(); }
    var c = u.c, x = S.cards[u.key];
    cq = { key: u.key, c: c, kind: u.kind, lv: LEVEL, u: u, ex: u.kind === 'c' ? c.cloze[Math.floor(Math.random() * c.cloze.length)] : null };
    var h = '<div class="q-top"><button class="q-link" data-act="c-home">‹ ' + backTx() + '</button><span class="q-muted">' + t('新 ', 'New ') + q.fresh.length + ' · ' + t('待复习 ', 'Due ') + q.due.length + '</span></div>' +
      '<div class="q-card q-flash"><p class="q-muted q-flash-tag">' + (u.kind === 'c' ? t('填空', 'Fill-in') + ' · ' : '') + (x ? (x.s === 'learn' ? t('学习中', 'Learning') : t('复习', 'Review')) : t('新卡', 'New')) + ' · ' + c.lesson.replace('lesson', 'Lesson ') + '</p>';
    if (u.kind === 'c') {
      h += '<div class="q-flash-cloze" lang="ja">' + cq.ex.ja.replace(/<b class="cl">[\s\S]*?<\/b>/g, '<span class="q-cl">？</span>') + '</div>' +
        '<p class="q-flash-hinttext">' + esc(hint(cq.ex)) + '</p>' +
        '<p class="q-muted q-flash-hint">' + t('想一想：空的地方是什么？', 'What goes in the gap?') + '</p>';
    } else {
      h += '<div class="q-flash-term" lang="ja">' + esc(bi(c.term)) + '</div>' +
        '<p class="q-muted q-flash-hint">' + t('想一想：什么意思？怎么接续？举个例句。', 'Think: what does it mean, what does it attach to, an example?') + '</p>';
    }
    h += '<div class="q-flash-back" hidden></div>' +
      '<div class="q-next"><button class="q-btn q-btn-primary q-btn-big" data-act="c-show">' + t('显示答案', 'Show answer') + '</button></div></div>';
    app.innerHTML = h;
    toTop();
  }
  function ivlLabel(ms) {
    if (ms < 3600e3) return Math.max(1, Math.round(ms / 60e3)) + t('分钟', 'm');
    if (ms < DAY_MS) return Math.round(ms / 3600e3) + t('小时', 'h');
    var d = Math.round(ms / DAY_MS);
    return d < 31 ? d + t('天', 'd') : Math.round(d / 30) + t('个月', 'mo');
  }
  // What each button would do to card state x (null = new). Returns the new state.
  function schedule(x, grade) {
    var n = Date.now();
    x = x ? JSON.parse(JSON.stringify(x)) : { s: 'learn', step: 0, ivl: 0, ease: 2.5, lapses: 0, a: n };   // a: begun then, for the new ones of a day (today.js newToday())
    x.t = n;   // last graded: sync keeps the copy graded most recently
    if (x.s === 'learn') {
      if (grade === 0) { x.step = 0; x.due = n + CARD_STEPS[0]; }
      else if (grade === 1) x.due = n + CARD_STEPS[x.step] * 1.5;
      else if (grade === 3 || x.step + 1 >= CARD_STEPS.length) { x.s = 'review'; x.ivl = grade === 3 ? 4 : 1; x.due = n + x.ivl * DAY_MS; }
      else { x.step++; x.due = n + CARD_STEPS[x.step]; }
      return x;
    }
    if (grade === 0) { x.lapses++; x.ease = Math.max(MIN_EASE, x.ease - 0.2); x.ivl = Math.max(1, Math.round(x.ivl * 0.3)); x.s = 'learn'; x.step = 1; x.due = n + CARD_STEPS[1]; return x; }
    if (grade === 1) { x.ease = Math.max(MIN_EASE, x.ease - 0.15); x.ivl = Math.max(x.ivl + 1, Math.round(x.ivl * 1.2)); }
    else if (grade === 2) x.ivl = Math.max(x.ivl + 1, Math.round(x.ivl * x.ease));
    else { x.ease += 0.15; x.ivl = Math.max(x.ivl + 2, Math.round(x.ivl * x.ease * 1.3)); }
    x.due = n + x.ivl * DAY_MS;
    return x;
  }
  // 接続 (c.form = { zh: [...], en: [...] }), one line per pattern.
  function formHtml(c) {
    var f = c.form && (EN ? c.form.en : c.form.zh);
    return f && f.length ? '<div class="q-flash-form"><span class="q-muted">' + t('接续', 'Form') + '</span><div lang="ja">' + f.map(function (x) { return '<div>' + esc(x) + '</div>'; }).join('') + '</div></div>' : '';
  }
  function audioBtn(a) { return a ? ' <button class="q-link" data-act="c-audio" data-k="' + esc(a) + '" aria-label="' + t('播放', 'Play') + '">🔊</button>' : ''; }
  function showBack() {
    var c = cq.c, x = S.cards[cq.key], back = app.querySelector('.q-flash-back');
    var h = '';
    if (cq.kind === 'c') {
      // The sentence with the answer filled in and highlighted, then the point.
      app.querySelector('.q-flash-cloze').innerHTML = cq.ex.ja + audioBtn(cq.ex.audio);
      app.querySelector('.q-flash-hinttext').textContent = (EN ? cq.ex.en : cq.ex.zh) || '';
      h += '<p class="q-flash-pt"><b lang="ja">' + esc(bi(c.term)) + '</b>' + (bi(c.desc) ? ' — ' + esc(bi(c.desc)) : '') + '</p>' + formHtml(c);
      var others = c.cloze.filter(function (e) { return e !== cq.ex; }).slice(0, 2);
      if (others.length) h += '<ul class="q-flash-ex">' + others.map(function (e) { return '<li><span lang="ja">' + e.ja + '</span>' + audioBtn(e.audio) + '<br><span class="q-muted">' + esc(EN ? e.en : e.zh) + '</span></li>'; }).join('') + '</ul>';
    } else {
      if (bi(c.desc)) h += '<p class="q-flash-desc">' + esc(bi(c.desc)) + '</p>';
      h += formHtml(c);
      // meaning is HTML built from the lesson markdown (tables, bold, lists).
      if (bi(c.meaning)) h += '<div class="q-flash-meaning">' + bi(c.meaning) + '</div>';
      if (c.ex.length) h += '<ul class="q-flash-ex">' + c.ex.map(function (e) {
        return '<li><span lang="ja">' + e.ja + '</span>' + audioBtn(e.audio) + '<br><span class="q-muted">' + esc(EN ? e.en : e.zh) + '</span></li>';
      }).join('') + '</ul>';
    }
    h += '<p class="q-refs">' + ICO_BOOK + '<a href="' + LESSON_BASE + c.lesson + '/" target="_blank" rel="noopener">' + t('看课文', 'Open the lesson') + '</a> · <a href="' + LESSON_BASE + cq.lv.toLowerCase() + '-practice/#lesson=' + c.lesson + '" target="_blank" rel="noopener">' + t('练这一课的题', 'Practice this lesson') + '</a></p>';
    back.innerHTML = h; back.hidden = false;
    app.querySelector('.q-flash-hint').hidden = true;
    var names = [t('忘了', 'Again'), t('难', 'Hard'), t('记得', 'Good'), t('简单', 'Easy')];
    app.querySelector('.q-next').innerHTML = '<div class="q-grades">' + names.map(function (nm, g) {
      return '<button class="q-btn q-grade q-grade-' + g + '" data-act="c-grade" data-k="' + g + '"><b>' + nm + '</b><small>' + ivlLabel(schedule(x, g).due - Date.now()) + '</small></button>';
    }).join('') + '</div>';
  }
  function grade(g) {
    var wasNew = !S.cards[cq.key];
    S.cards[cq.key] = schedule(S.cards[cq.key], g);
    if (wasNew) cday().n++; else cday().r++;
    if (CTD) { CTD.did = CTD.did || { n: 0, r: 0 }; if (!AGAIN[cq.key]) { if (wasNew) CTD.did.n++; else CTD.did.r++; } }   // counted once, however often it comes back
    AGAIN[cq.key] = cq.u;
    save();
    track('card_grade', { level: cq.lv, grade: g, isNew: wasNew, kind: cq.kind });
    nextCard();
  }
  if (CARDS) {
    app.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var act = el.getAttribute('data-act');
      if (act === 'c-start') { track('cards_start', { level: LEVEL, kinds: (cardKinds().r ? 'r' : '') + (cardKinds().c ? 'c' : '') }); nextCard(); }
      else if (act === 'c-set') { cdSet = !cdSet; el.setAttribute('aria-expanded', cdSet); document.getElementById('cd-set').hidden = !cdSet; track('cards_settings', { level: LEVEL, on: cdSet ? 1 : 0 }); }
      else if (act === 'c-mi') { cdTip = !cdTip; el.setAttribute('aria-expanded', cdTip); document.getElementById('cd-mi').hidden = !cdTip; if (cdTip) track('cards_open', { level: LEVEL, k: 'mature' }); }
      else if (act === 'c-home') { if (!leave()) cardsHome(); }
      else if (act === 'c-more') cardsToday();
      else if (act === 'c-plan') T.openPlan({ lv: LEVEL, en: EN, index: GIX, from: 'cards', focus: '[data-act="c-plan"]', done: function () { S = load(); RAW = rawNow(); if (AT_HOME) cardsHome(); } });
      else if (act === 'c-extra') { XTRA = T.newToday(S, LEVEL) + T.goal(S).g; nextCard(); }
      else if (act === 'c-show') showBack();
      else if (act === 'c-grade') grade(+el.getAttribute('data-k'));
      else if (act === 'c-audio') sayCard(el);
    });
    app.addEventListener('change', function (e) {
      var act = e.target.getAttribute('data-act');
      if (act === 'c-kind') {
        var k = cardKinds(); k = { r: k.r, c: k.c };
        k[e.target.getAttribute('data-k')] = e.target.checked;
        if (!k.r && !k.c) { e.target.checked = true; return; }    // keep at least one
        S.prefs.cardKinds = k; save(); cardsHome();
        track('cards_kinds', { level: LEVEL, kinds: (k.r ? 'r' : '') + (k.c ? 'c' : '') });
      }
    });
    document.addEventListener('keydown', function (e) {
      if (!cq || e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input, select, textarea')) return;
      var show = app.querySelector('[data-act="c-show"]');
      if (show && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); showBack(); }
      else if (!show && /^[1-4]$/.test(e.key)) grade(+e.key - 1);
    });
  }

  // ─── Events ───
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act');
    if (HOME_CLICK && !MOCK && !CARDS && !WRONG && act !== 'size') track('home_click', { act: act, k: String(el.getAttribute('data-k') || '').slice(0, 40), level: LEVEL });
    HOME_CLICK = false;
    if (act === 'home') quit('back'); else if (act === 'drop') quit('discard');
    var sub = curs && el.closest('.q-sub');
    if (sub && curs[sub.getAttribute('data-q')]) cur = curs[sub.getAttribute('data-q')];
    if (act === 'daily' || act === 'type' || act === 'lesson' || act === 'review' || act === 'pre' || act === 'ck') startKind(act, el.getAttribute('data-k'));
    else if (act === 'resume') { use(ownSet()); if (S.session) resumed(); if (S.session) { fromSet(); ask(); } else home(); }
    else if (act === 'fresh') { var fk = el.getAttribute('data-k').split(' '); S.session = null; save(); startKind(fk[0], fk[1]); }
    else if (act === 'no-audio') noAudio();
    else if (act === 'analysis') analysis();
    else if (act === 'share') shareScore(el);
    else if (act === 'weak') startKind('weak');
    else if (act === 'slip') startKind('slip');
    else if (act === 'fav-list') favList();
    else if (act === 'done-list') doneList(el.getAttribute('data-k') || 'home');
    else if (act === 'dn-group') { dnGroup = el.getAttribute('data-k') || ''; dnShow = 40; doneList(); }
    else if (act === 'dn-miss') { dnMiss = !!el.getAttribute('data-k'); dnShow = 40; track('done_filter', { level: LEVEL, miss: dnMiss ? 1 : 0 }); doneList(); }
    else if (act === 'dn-more') { dnShow += 40; var dy = window.scrollY; doneList(); window.scrollTo(0, dy); }
    else if (act === 'word') wordClick(el);
    else if (act === 'word-add') wordAdd(el);
    else if (act === 'word-close') hideTip();
    else if (act === 'word-list') wordList();
    else if (act === 'word-del') { var wk = el.getAttribute('data-k'); jpWords.unsave(S.words, wk); save(); track('word_remove', { level: LEVEL }); wordList(); }
    else if (act === 'word-ok') { setWord(el.getAttribute('data-k'), { ok: 1 }); track('word_mastered', { level: LEVEL }); wordList(); }
    else if (act === 'word-back') { setWord(el.getAttribute('data-k'), { ok: 0, k: 0, due: Date.now() }); wordList(); }
    else if (act === 'word-study') { if (el.getAttribute('data-from')) track('word_due_click', { from: el.getAttribute('data-from'), n: wordsDue().length, level: LEVEL }); wordStudy(!!el.getAttribute('data-early')); }
    else if (act === 'word-flip') { WS.flip = true; wordCard(); }
    else if (act === 'word-grade') wordGrade(+el.getAttribute('data-k'));
    else if (act === 'fav-group') { favGroup = el.getAttribute('data-k') || ''; favList(); }
    else if (act === 'fav-start') startKind('fav', el.getAttribute('data-k') || '');
    else if (act === 'fav') {
      var fid = el.getAttribute('data-k'), on = !isFav(fid);
      if (!S.fav) S.fav = {};
      S.fav[fid] = on ? Date.now() : -Date.now();
      save();
      track('quiz_fav', { on: on ? 1 : 0, type: Q[fid] ? Q[fid].type : '' });
      el.outerHTML = favBtn(Q[fid]);
    }
    else if (act === 'unfav') { S.fav[el.getAttribute('data-k')] = -Date.now(); save(); var fy = window.scrollY; favList(); window.scrollTo(0, fy); }
    else if (act === 'drop') { S.session = null; save(); home(); }
    else if (act === 'rev-retry') { homeRev.on = 0; home(); }
    else if (act === 'lost-go') startKind(app._lost[0], app._lost[1]);
    else if (act === 'home') { if (!leave()) home(); }
    else if (act === 'opt') { if (curs && !cur.done) pickInGroup(+el.getAttribute('data-i')); else submit(+el.getAttribute('data-i')); }
    else if (act === 'group-submit') submitGroup();
    else if (act === 'piece' && !cur.done) { var k = cur.picked.indexOf(null); if (k >= 0) { cur.picked[k] = +el.getAttribute('data-i'); fillSlots(); } }
    else if (act === 'slot' && !cur.done) { cur.picked[+el.getAttribute('data-k')] = null; fillSlots(); }
    else if (act === 'submit') { var star = [].indexOf.call(app.querySelectorAll('.q-slot'), app.querySelector('.q-star')); submit(cur.picked[star]); }
    else if (act === 'next') ask(el.hasAttribute('data-k') ? +el.getAttribute('data-k') : undefined);
    else if (act === 'prev') ask(+el.getAttribute('data-k'));
    else if (act === 'tip-hint') { var op = !el.parentNode.open; S.prefs.tip = op; save(); if (op) track('tip_hint', { type: el.getAttribute('data-k'), level: LEVEL }); }
    else if (act === 'tip-more') track('tip_more', { type: el.getAttribute('data-k'), level: LEVEL });
    else if (act === 'idk') { if (curs && !cur.done) pickInGroup(null); else submit(null); }
    else if (act === 'note') {
      var nb = root().querySelector('.jp-nt[data-nt="q:' + el.getAttribute('data-k') + '"]'), add = nb && nb.querySelector('[data-nt-act="new"]');
      track('quiz_note_btn', { level: LEVEL });
      if (!add) return;
      var open = nb.querySelector('.nt-slot[data-slot="new"] .nt-form');
      if (!open) add.click();
      setTimeout(function () { var ta = nb.querySelector('.nt-slot[data-slot="new"] textarea'); nb.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (ta) ta.focus({ preventScroll: true }); }, 60);
    }
    else if (act === 'miss-why') missWhyPick(el);
    else if (act === 'miss-why-chg') { var myr = el.closest('.q-my'); myr.classList.remove('q-my-done'); myr.querySelector('.q-my-k').textContent = t('记录错因', 'Why you missed it'); }
    else if (act === 'miss-note') missNote(el);
    else if (act === 'why-set') startKind('why', el.getAttribute('data-k'));
    else if (act === 'was-guess') {
      var gq = cur.q, ans = S.answers[gq.id], last = ans && ans[ans.length - 1];
      if (last) last.g = true;
      cur.guess = true;
      if (S.session) for (var ri = S.session.res.length - 1; ri >= 0; ri--) if (S.session.res[ri].id === gq.id) { S.session.res[ri].g = true; break; }
      again(gq.id, now() + DAY);
      save();
      track('quiz_guess', { type: gq.type });
      el.outerHTML = '<small class="q-muted">' + t('已加入错题本，明天再考一次', 'On your review list for tomorrow') + '</small>';
    }
    else if (act === 'ai') aiExplain(cur.q, cur.choice, cur.guess, D.types[cur.q.type].ja, D.passages, el.getAttribute('data-mode'));
    else if (act === 'listen') listen(el);
    else if (act === 'say') say(el);
    else if (act === 'ck-play') ckPlay(el.getAttribute('data-k'), null, null, el.getAttribute('data-via'));
    else if (act === 'ck-seg') ckPlay(el.getAttribute('data-k'), +el.getAttribute('data-t'), +el.getAttribute('data-d'), el.getAttribute('data-via') || '');
    else if (act === 'ck-back') ckJump(el.getAttribute('data-k'), ckPlaying(el.getAttribute('data-k')) - 5);
    else if (act === 'ck-seek') {
      var box = el.getBoundingClientRect(), dur = +el.closest('.q-ck-player').getAttribute('data-dur');
      ckJump(el.getAttribute('data-k'), Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * dur);
    }
    else if (act === 'ck-rate') {
      S.prefs.rate = CK_RATES[(CK_RATES.indexOf(ckRate()) + 1) % CK_RATES.length]; save();
      if (ck.el && !CK) ckSetRate(ck.el, ckRate());
      ckShow(); track('quiz_listen_rate', { rate: S.prefs.rate });
    }
    else if (act === 'ck-loop') {
      ck.loop = !ck.loop;
      app.querySelectorAll('.q-ck-loop').forEach(function (b) { b.classList.toggle('q-on', ck.loop); b.setAttribute('aria-pressed', ck.loop); });
      if (!ck.loop && ck.el && ck.mode === 'seg') { ck.el.pause(); ck.end = null; }
    }
    // "这题有问题？": pick a reason, optionally say more, send.
    else if (act === 'report') {
      el.parentNode.querySelectorAll('[data-act="report"]').forEach(function (b) { b.classList.toggle('q-picked', b === el); });
      el.closest('details').setAttribute('data-reason', el.getAttribute('data-k'));
      var more = el.closest('details').querySelector('.q-report-more'); more.hidden = false; more.querySelector('textarea').focus();
    }
    else if (act === 'report-send') {
      el.disabled = true;   // one report per tap: the box only goes away once the request is back
      var det = el.closest('details'), id = cur.q.id, reason = det.getAttribute('data-reason');
      var last = (S.answers[id] || []).slice(-1)[0];
      if (S.reported.indexOf(id) < 0) S.reported.push(id);
      save();
      track('quiz_report', { id: id, reason: reason });
      var emIn = det.querySelector('.fb-email input'), email = emIn ? emIn.value.trim() : '';
      var done = function (ok) { det.outerHTML = '<p class="q-muted q-report">' + (ok ? t('谢谢！这题之后不会再出给你，我会检查。', 'Thanks — you won’t see this one again, and it’ll be checked.') + (window.jpFeedback.sentNote ? ' ' + window.jpFeedback.sentNote(email).replace(/^[^！!]*[！!—]\s*/, '') : '') : t('没发出去，但这题之后不会再出给你。', 'Couldn’t send it, but you won’t see this one again.')) + '</p>'; };
      if (window.jpFeedback) window.jpFeedback.send({ kind: 'question', qid: id, reason: reason, choice: last ? last.c : null, text: det.querySelector('textarea').value.trim(), email: email }).then(function () { done(true); }, function () { done(false); });
      else done(false);
    }
    else if (act === 'rs-f' || act === 'rs-jump') {
      // The result's list: 全部 / 错题 / 猜对 / 答对 only hides rows; a mark in the result card goes to its question.
      var rl = app.querySelector('.q-rs-list'); if (!rl) return;
      var f = act === 'rs-f' ? el.getAttribute('data-k') : 'all';
      rl.setAttribute('data-f', f);
      [].forEach.call(app.querySelectorAll('[data-act="rs-f"]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === f)); });
      if (act === 'rs-f') track('result_filter', { level: LEVEL, f: f });
      else { var li = document.getElementById('q-rs-' + el.getAttribute('data-k')); if (li) { li.scrollIntoView({ block: 'start' }); li.classList.remove('q-rs-hit'); void li.offsetWidth; li.classList.add('q-rs-hit'); } track('result_jump', { level: LEVEL }); }
    }
    else if (act === 'retry') start('retry', arrange(app._last.bad.map(function (id) { return Q[id]; })), '', app._last.base);
    else if (act.indexOf('wq-') === 0) wqAct(act, el);
    else if (act === 'again' && WRONG) wqGo();
    else if (act === 'again') { var lb = app._last.base || app._last; if (lb.kind === 'retry' || lb.kind === 'chal' || lb.kind === 'one') startKind('daily'); else startKind(lb.kind, lb.label); }
    else if (act === 'chal') chalOpen();
    else if (act === 'chal-go') chalStart();
    else if (act === 'sp-intro') spIntro();
    else if (act === 'sp-go') spGo();
    else if (act === 'sp-opt') spAnswer(+el.getAttribute('data-i'));
  });
  // Links of the review (todayNext) and into it (homeRev).
  app.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-rvgo], a[data-rev]');
    if (!a) return;
    if (a.hasAttribute('data-rev')) return track('home_click', { act: 'review', k: a.getAttribute('data-rev'), level: LEVEL });
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); rvGo(a.getAttribute('href'));
  });
  app.addEventListener('change', function (e) {
    var act = e.target.getAttribute('data-act');
    var sub = curs && e.target.closest('.q-sub');
    if (sub && curs[sub.getAttribute('data-q')]) cur = curs[sub.getAttribute('data-q')];
    if (act === 'guess') cur.guess = e.target.checked;
    else if (/^wq-(lv|g|s)$/.test(act || '')) wqFilter(act.slice(3), e.target.value);
    else if (act === 'size') { S.prefs.size = +e.target.value; save(); home(); }
    else if (act === 'revmix') { S.prefs[revKey()] = e.target.checked; save(); track('review_mix', { on: e.target.checked ? 1 : 0, page: D.page || 'all', level: LEVEL }); }
  });
  document.addEventListener('keydown', function (e) {
    if (!cur || cur.mock || (SP && SP.timer) || e.target.matches('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!document.body.contains(app.querySelector('.q-card'))) return;
    var answer = curs ? pickInGroup : submit;
    if (!cur.done && cur.q.type !== 'narabe' && /^[1-4]$/.test(e.key) && +e.key <= cur.q.options.length) answer(+e.key - 1);
    else if (!cur.done && cur.q.type !== 'narabe' && e.key === '0') answer(null);
    else if (e.key === 'ArrowLeft' && app.querySelector('[data-act="prev"]')) { e.preventDefault(); app.querySelector('[data-act="prev"]').click(); }
    else if (e.key === 'Enter') {
      var b = app.querySelector('[data-act="next"]') || app.querySelector('[data-act="submit"]:not([disabled])') || app.querySelector('[data-act="group-submit"]:not([disabled])');
      if (b) { e.preventDefault(); b.click(); }
    }
  });
  T.watch(reread);
  boot();
})();
