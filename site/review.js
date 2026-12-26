/* /review/#go — the review itself: words and grammar cards due, studied here, then the missed questions due, on each
 * level's practice page (#today, quiz.js), level after level. #go=words | grammar | questions: only those; &lv=n3: only what belongs to that level
 * (&lv=x: to none that is known), from the home page (aileen, Phase 5.3.3, 2026-12-24): the level picked in the header and the
 * runs of other levels stay as they are, and nothing new is begun here. &b=progress … = the page it was started from and
 * leads back to (T.back); none = the home page. The address stays while it runs,
 * so a reload goes on where it was. Since 2026-12-24 (aileen, Phase 5.3) there is no overview here any more: that is
 * 今日学习 on the home page, and /review/ without #go leads there, /review/#wrong to 错题本 (a script in the page, build.js).
 * What is due, what a run holds and what is done of it: site/today.js (T below). Schedules: the same as words.js and
 * my-grammar.js (keep in step). */
(function () {
  var app = document.getElementById('rv-app');
  if (!app) return;
  var EN = (document.documentElement.lang || '').indexOf('zh') !== 0, T = window.jpToday, DAY = 864e5;
  var state = T.state, put = T.put, today = T.day, firstLv = T.firstLv;
  var base = EN ? '/' : '/zh/', FULL = {}, RUN = null, KIND = '', B = '', LVL = '', BK, live = false;
  function t(z, e) { return EN ? e : z; }
  function bi(o) { return o && typeof o === 'object' ? (EN ? o.en : o.zh) || o.zh || o.en || '' : o || ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ruby(k, r) { return r && r !== k ? '<ruby>' + esc(k) + '<rp>(</rp><rt>' + esc(r) + '</rt><rp>)</rp></ruby>' : esc(k); }
  function ev(n, p) { if (window.gaEvent) window.gaEvent(n, p || {}); }
  function sv(s) { return jpRecord.save(s); }
  function qn(q) { var n = 0; for (var l in q) n += q[l].length; return n; }
  // Lets sync.js bring the account's latest copy here on load and on return, as on a practice page.
  window.jpQuizState = { get: state, set: put };

  function read() {
    var m = /^#go(?:=(words|grammar|questions))?(?:&lv=(n[1-5]|x))?(?:&b=([\w-]+))?$/.exec(location.hash);
    if (!m) return false;                              // the script in the page is leading elsewhere
    KIND = { words: 'w', grammar: 'g', questions: 'q' }[m[1]] || ''; LVL = T.readLv(m[2]); B = m[3] || ''; BK = T.back(B, EN);
    live = T.came(BK.u);
    return true;
  }
  function skel() { app.innerHTML = '<div class="rv-sk" role="status" aria-label="' + t('载入中', 'Loading') + '"><i></i><b></b></div>'; }
  function backLink() { return '<a class="wb-link" data-act="leave" href="' + BK.u + '">‹ ' + BK.tx + '</a>'; }
  function bar(n, all) { return '<div class="td-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + all + '" aria-valuenow="' + n + '"><i style="width:' + (all ? Math.round(n * 100 / all) : 0) + '%"></i></div>'; }
  function note(title, text, acts) { app.innerHTML = '<div class="wb-top">' + backLink() + '</div><div class="wb-card rv-end"><h2>' + title + '</h2>' + (text ? '<p>' + text + '</p>' : '') + '<div class="wb-card-acts">' + acts + '</div></div>'; toTop(); }
  function btn(act, tx, main) { return '<button type="button" class="wb-btn wb-big' + (main ? ' wb-primary' : '') + '" data-act="' + act + '">' + tx + '</button>'; }
  function fail() { note(t('没有载入成功', 'Couldn’t load the review'), t('可能是网络不稳定，学习记录没有受影响。', 'Perhaps the connection; your record is as it was.'), btn('retry', t('重试', 'Try again'), 1) + btn('leave', BK.tx)); }

  // ─── The run ───
  function boot() {
    RUN = null; skel();
    T.load(app.getAttribute('data-ids'), app.getAttribute('data-index')).catch(function () {}).then(function () {
      return window.jpSync && window.jpSync.fresh ? window.jpSync.fresh(30000, 4000) : null;   // what another device did since
    }).then(function () { if (T.ready()) go(); else fail(); });
  }
  // Goes on with the run that has something left, else begins the next one (T.begin).
  function go(more) {
    var was = T.run(KIND, LVL).left;
    T.begin(KIND, LVL);
    var R = T.run(KIND, LVL), lvs = {}, wl = {}, W0 = state().words;
    if (!R.left) return end();
    ev('today_start', { w: R.w.length, g: R.g.length + R.c.length, q: qn(R.q), lv: LVL || 'all', how: was && R.left < R.n ? 'resume' : more ? 'more' : 'new', from: B || 'home', k: KIND || 'all' });
    RUN = { list: R.w.map(function (k) { return { w: k }; }).concat(R.g.concat(R.c).map(function (c) { return { g: c[0], lv: c[1], c: /\|c$/.test(c[0]) }; })), done: R.n - R.left, i: 0, flip: false, again: {} };
    R.g.concat(R.c).forEach(function (c) { lvs[c[1]] = 1; });
    R.w.forEach(function (k) { var x = W0[k]; if (x && !x.m && T.wordLv(x) !== T.NONE) wl[T.wordLv(x).toLowerCase()] = 1; });
    var cards = RUN.list.length, run = RUN;
    return Promise.all([loadFull(Object.keys(lvs)), loadWl(Object.keys(wl))]).then(function () {
      if (RUN !== run) return;
      run.list = run.list.filter(function (it) { return it.w || full(it); });
      if (cards && !run.list.length && !qn(R.q)) return fail();
      card(true);
    });
  }
  // The card of an item: for a fill-in one its point, which must have a sentence, picked once a run.
  function full(it) {
    var c = FULL[it.lv] && FULL[it.lv][it.g.replace(/\|c$/, '')];
    if (!it.c) return c;
    if (c && !it.ex && c.cloze && c.cloze.length) it.ex = c.cloze[Math.floor(Math.random() * c.cloze.length)];
    return it.ex ? c : null;
  }
  // Nothing left of the run: all done for today, or what else is due. Done only when the schedule asks for nothing more.
  function end() {
    var was = !!RUN, R = T.round(null, LVL), n0 = KIND === 'g' ? R.due.g + R.due.c : R.due[KIND], nm = { w: ['单词', 'words'], g: ['语法', 'grammar'], q: ['错题', 'missed questions'] }[KIND], O = T.over(R, EN, 0, KIND, LVL);
    RUN = null; T.finish();
    if (R.st === 'none' && !was) return location.replace(BK.u);   // nothing due and nothing done today
    if (!R.n) {
      return note('<span class="rv-ok" aria-hidden="true">✓</span>' + O.t, O.p, btn('leave', BK.tx, 1));
    }
    note(!nm || n0 || was ? O.t : t('现在没有要复习的' + nm[0], 'No ' + nm[1] + ' to review now'), O.p, btn('more', t('继续复习', 'Continue the review') + ' →', 1) + btn('leave', BK.tx));
  }
  // a word started on a level's page (/n3-words/) keeps no reading or meaning in the progress: they are in quiz/{lv}-wl.{lang}.json
  // a speaker that says the word (the click is handled in settings-modal.js)
  function waBtn(k, r, sm) { return ' <button type="button" class="wa-btn' + (sm ? ' wa-sm' : '') + '" data-wa="' + esc(k) + '" data-war="' + esc(r || '') + '" data-wav="review" aria-label="' + t('听读音', 'Hear it') + '" title="' + t('听读音', 'Hear it') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>'; }
  var WLX = {}, AUB = app.getAttribute('data-audio') || '', aup = null;
  function say(id, auto) {
    try { if (auto && localStorage.getItem('jp_wl_auto') === '0') return; } catch (e) {}
    try { if (aup) aup.pause(); aup = new Audio(AUB + id + '.mp3'); var p = aup.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  app.addEventListener('click', function (e) { var b = e.target.closest('.rv-au'); if (b) { e.stopPropagation(); say(b.getAttribute('data-au')); } });
  function loadWl(lvs) {
    return Promise.all(lvs.map(function (l) {
      return fetch(app.getAttribute('data-cards').replace('{lv}-cards', l + '-wl.' + (EN ? 'en' : 'zh'))).then(function (r) { return r.json(); }).then(function (d) { for (var k in d) if (!WLX[k]) WLX[k] = d[k]; }).catch(function () {});
    }));
  }
  function loadFull(lvs) {
    return Promise.all(lvs.filter(function (l) { return !FULL[l]; }).map(function (l) {
      return fetch(app.getAttribute('data-cards').replace('{lv}', l.toLowerCase())).then(function (r) { return r.json(); }).then(function (d) { FULL[l] = {}; d.forEach(function (c) { FULL[l][c.id] = c; }); }).catch(function () {});
    }));
  }
  // The back of a grammar card as on /nX-cards/ (quiz.js formHtml, showBack): 接续 lines, and the way to its lesson and that lesson's questions.
  function formHtml(c) {
    var f = c.form && (EN ? c.form.en : c.form.zh);
    return f && f.length ? '<div class="mg-form"><span class="mg-muted">' + t('接续', 'Form') + '</span><div lang="ja">' + f.map(function (x) { return '<div>' + esc(x) + '</div>'; }).join('') + '</div></div>' : '';
  }
  function lessonLinks(c, lv) {
    var b = '/' + (EN ? '' : 'zh/'), a = function (u, s) { return '<a href="' + b + u + '" target="_blank" rel="noopener">' + s + '</a>'; };
    return c.lesson ? '<p class="mg-refs">' + a(c.lesson + '/', t('看课文', 'Open the lesson')) + ' · ' + a(lv.toLowerCase() + '-practice/#lesson=' + c.lesson, t('练这一课的题', 'Practice this lesson')) + '</p>' : '';
  }
  function card(top) {
    var q = T.run(KIND, LVL).q, n = qn(q);
    if (RUN.i >= RUN.list.length) {
      var l = firstLv(q);
      if (!l) return end();
      if (!RUN.list.length) return openQ(l);           // only questions: straight there
      var O = T.over(T.round(null, LVL), EN, 1, KIND, LVL);
      return note(O.t, O.p, btn('q', t('继续复习', 'Continue the review') + ' →', 1) + btn('leave', BK.tx));
    }
    // vw (see word-list.js): our extension puts no card over it; before the answer that is the whole card
    var it = RUN.list[RUN.i], h = head(n) + '<div class="wb-card' + (it.g ? ' mg-card' : '') + (RUN.flip ? '' : ' vw') + '"><p class="mg-card-lv">' + (it.w ? t('生词', 'Word') : (it.c ? t('语法填空', 'Fill-in') : t('语法', 'Grammar')) + ' · ' + it.lv) + '</p>';
    var flipBtn = function (hint) { return '<p><button type="button" class="wb-btn wb-primary wb-big" data-act="flip">' + t('看答案', 'Show answer') + '</button></p><p class="wb-muted">' + hint + '</p>'; };
    var acts = function (xs, main) { return '<div class="wb-card-acts">' + xs.map(function (l, i) { return '<button type="button" class="wb-btn' + (i === main ? ' wb-primary' : '') + '" data-act="grade" data-g="' + i + '">' + l + ' <kbd>' + (i + 1) + '</kbd></button>'; }).join('') + '</div>'; };
    if (it.w) {
      var x = state().words[it.w] || {}, wx = WLX[it.w]; if (!x.m && wx) x = { r: wx[0], m: wx[1], o: x.o };
      // a level word that has a clip (tools/word-audio.py): a speaker beside it, read once when the card is turned
      var au = RUN.flip && AUB && wx && wx[2] && (!x.r || x.r === wx[0]) ? wx[2] : '';
      if (au && RUN.said !== RUN.i) { RUN.said = RUN.i; say(au, true); }
      h += '<p class="wb-card-w vw" lang="ja">' + (RUN.flip ? ruby(it.w, x.r) + (au ? ' <button type="button" class="rv-au" data-au="' + au + '" aria-label="' + t('读这个词', 'Hear the word') + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>' : waBtn(it.w, x.r)) : esc(it.w)) + '</p>' + (!RUN.flip ? flipBtn(t('先想想读音和意思', 'Recall the reading and meaning first')) :
        '<p class="wb-card-m">' + esc(x.m || '') + '</p>' + (x.o ? '<p class="wb-muted wb-card-o">' + t('词源：', 'Origin: ') + esc(x.o) + '</p>' : '') + acts([t('忘了', 'Forgot'), t('记得', 'Remembered'), t('太简单', 'Too easy')], 1));
    } else if (it.c) {                                 // the cards page's fill-in card (quiz.js nextCard(), showBack())
      var f = full(it), more = f.cloze.filter(function (e) { return e !== it.ex; }).slice(0, 2);
      h += '<p class="rv-cl" lang="ja">' + (RUN.flip ? it.ex.ja : it.ex.ja.replace(/<b class="cl">[\s\S]*?<\/b>/g, '<span class="rv-gap">？</span>')) + '</p><p class="wb-muted rv-clt">' + esc(RUN.flip ? (EN ? it.ex.en : it.ex.zh) || '' : String((EN ? it.ex.en : it.ex.zh) || '').split(/\s*→/)[0]) + '</p>' +
        (!RUN.flip ? flipBtn(t('想一想：空的地方是什么？', 'What goes in the gap?')) : '<div class="mg-back"><p><b lang="ja">' + esc(bi(f.term)) + '</b>' + (bi(f.desc) ? ' — ' + esc(bi(f.desc)) : '') + '</p>' + formHtml(f) +
        (more.length ? '<ul class="mg-ex">' + more.map(function (e) { return '<li><span lang="ja">' + e.ja + '</span><br><span class="mg-muted">' + esc(EN ? e.en : e.zh) + '</span></li>'; }).join('') + '</ul>' : '') + lessonLinks(f, it.lv) + '</div>' +
        acts([t('重来', 'Again'), t('困难', 'Hard'), t('记得', 'Good'), t('简单', 'Easy')], 2));
    } else {
      var c = full(it);
      h += '<p class="wb-card-w" lang="ja">' + esc(bi(c.term)) + '</p>' + (!RUN.flip ? flipBtn(t('先想想意思和用法', 'Recall the meaning and use first')) :
        (bi(c.desc) ? '<p class="wb-card-m">' + esc(bi(c.desc)) + '</p>' : '') + '<div class="mg-back">' + formHtml(c) + bi(c.meaning) +
        ((c.ex || []).length ? '<ul class="mg-ex">' + c.ex.slice(0, 2).map(function (e) { return '<li><span lang="ja">' + e.ja + '</span><br><span class="mg-muted">' + esc(EN ? e.en : e.zh) + '</span></li>'; }).join('') + '</ul>' : '') + lessonLinks(c, it.lv) + '</div>' +
        acts([t('重来', 'Again'), t('困难', 'Hard'), t('记得', 'Good'), t('简单', 'Easy')], 2));
    }
    app.innerHTML = h + '</div>';
    if (top) toTop();
  }
  // Where the run stands: what was done of it before counts too, the questions to come as well.
  function head(q) {
    var all = RUN.done + RUN.list.length + q, i = RUN.done + RUN.i;
    return '<div class="wb-top">' + backLink() + '<span>' + Math.min(i + 1, all) + ' / ' + all + '</span></div>' + bar(i, all);
  }
  function toTop() { var y = app.getBoundingClientRect().top; if (y < 0 || y > innerHeight / 2) window.scrollTo(0, Math.max(0, scrollY + y - 80)); }
  function grade(g) {
    var it = RUN.list[RUN.i], S = state(), n = Date.now(), key = it.w || it.g, x, o;
    if (it.w) {                                        // words.js grade()
      o = S.words[it.w]; x = jpWords.start(o);
      var WIV = [1, 3, 7, 14, 30], step = x.k || 0;
      if (g === 0) { x.k = 0; x.due = n + DAY; if (!RUN.again[key]) RUN.list.push(it); RUN.again[key] = 1; }
      else if (g === 2 || step >= WIV.length) { x.ok = 1; ev('word_mastered', { via: 'today' }); }
      else { x.k = step + 1; x.due = n + WIV[step] * DAY; }
      x.t = n; if (o) S.words[it.w] = x;
      ev('word_grade', { g: g, via: 'today' });
    } else {
      var d = S.cardDays[today()] || (S.cardDays[today()] = { n: 0, r: 0 });
      if (S.cards[it.g]) d.r++; else d.n++;
      x = S.cards[it.g] = schedule(S.cards[it.g], g);
      // Still being learned (due again in minutes): once more at the end of this run.
      if (x.s === 'learn' && (RUN.again[key] || 0) < 3) { RUN.list.push(it); RUN.again[key] = (RUN.again[key] || 0) + 1; }
      ev('grammar_card_grade', { g: g, level: it.lv, via: 'today' });
    }
    sv(S);
    RUN.i++; RUN.flip = false; card();
  }
  // my-grammar.js / quiz.js schedule()
  function schedule(x, grade) {
    var n = Date.now(), STEPS = [60e3, 10 * 60e3], MIN_EASE = 1.3;
    x = x ? JSON.parse(JSON.stringify(x)) : { s: 'learn', step: 0, ivl: 0, ease: 2.5, lapses: 0, a: n };
    x.t = n;
    if (x.s === 'learn') {
      if (grade === 0) { x.step = 0; x.due = n + STEPS[0]; }
      else if (grade === 1) x.due = n + STEPS[x.step] * 1.5;
      else if (grade === 3 || x.step + 1 >= STEPS.length) { x.s = 'review'; x.ivl = grade === 3 ? 4 : 1; x.due = n + x.ivl * DAY; }
      else { x.step++; x.due = n + STEPS[x.step]; }
      return x;
    }
    if (grade === 0) { x.lapses++; x.ease = Math.max(MIN_EASE, x.ease - 0.2); x.ivl = Math.max(1, Math.round(x.ivl * 0.3)); x.s = 'learn'; x.step = 1; x.due = n + STEPS[1]; return x; }
    if (grade === 1) { x.ease = Math.max(MIN_EASE, x.ease - 0.15); x.ivl = Math.max(x.ivl + 1, Math.round(x.ivl * 1.2)); }
    else if (grade === 2) x.ivl = Math.max(x.ivl + 1, Math.round(x.ivl * x.ease));
    else { x.ease += 0.15; x.ivl = Math.max(x.ivl + 2, Math.round(x.ivl * x.ease * 1.3)); }
    x.due = n + x.ivl * DAY;
    return x;
  }
  // In this page's place in the history, so that Back leaves the review whole (jp_rv_live tells quiz.js it may use it).
  function openQ(l) {
    try { if (live) sessionStorage.setItem('jp_rv_live', '1'); } catch (e) {}
    location.replace(base + l.toLowerCase() + '-practice/' + T.qHash({ q: KIND === 'q', lv: LVL, b: B }));
  }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'), a = b && b.getAttribute('data-act');
    if (a === 'flip') { RUN.flip = true; card(); }
    else if (a === 'grade') grade(+b.getAttribute('data-g'));
    else if (a === 'q') openQ(firstLv(T.run(KIND, LVL).q));
    else if (a === 'retry') boot();
    else if (a === 'more') { if (KIND) { KIND = ''; history.replaceState(history.state, '', T.href('', B, LVL).replace('review/', '')); } go(true); }
    else if (a === 'leave') {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      if (RUN) ev('today_stop', { i: RUN.i, n: RUN.list.length });   // every card graded is saved already
      if (live) history.back(); else location.href = BK.u;
    }
  });
  document.addEventListener('keydown', function (e) {
    if (!RUN || RUN.i >= RUN.list.length || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!RUN.flip && (e.code === 'Space' || e.key === 'Enter')) { e.preventDefault(); RUN.flip = true; card(); }
    else if (RUN.flip && /^[1-4]$/.test(e.key) && +e.key <= (RUN.list[RUN.i].w ? 3 : 4)) { e.preventDefault(); grade(+e.key - 1); }
  });
  addEventListener('pageshow', function (e) { if (e.persisted && read()) boot(); });   // Forward to it: what is left now
  addEventListener('hashchange', function () { if (read()) boot(); });
  if (!read()) return;
  ev('review_hub_view', {});
  boot();
})();
