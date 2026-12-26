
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
      // Also what 考考朋友 sends (2026-12-27): somebody who comes from outside has no notes to go back to, only this page.
      var mine = false; try { mine = new URL(document.referrer).pathname === LESSON_BASE + 'my-notes/'; } catch (e) {}
      track('quiz_one', { level: LEVEL, from: mine ? 'notes' : /[?&](sh=|utm_source=share)/.test(location.search) ? 'share' : 'link' });
      if (mine) from('notes', LESSON_BASE + 'my-notes/'); else { FROM = null; markFrom(); }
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
