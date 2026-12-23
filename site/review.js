/* /review/ — 今日复习: everything due today in one run, then the review lists by level.
 * One button: saved words due (生词本), grammar cards due (语法卡), both studied here, then the
 * missed questions due, on each level's practice page (#today, quiz.js), level after level.
 * What is due and the day's share: site/today.js (T below). Schedules: the same as words.js and my-grammar.js (keep in step).
 * Below: jp_quiz_v1 review[question id] = { lv, due (seconds), src }; the id's prefix (n3-…) is its
 * level; #review starts a set of the due ones on the practice page, #reviewlist opens the list. */
(function () {
  var app = document.getElementById('rv-app');
  if (!app) return;
  var EN = (document.documentElement.lang || '').indexOf('zh') !== 0, LV = ['N5', 'N4', 'N3', 'N2', 'N1'];
  var T = window.jpToday, K = 'jp_quiz_v1', PK = 'jp_today', DAY = 864e5, CAP = T.CAP;
  var state = T.state, put = T.put, today = T.day, dueAll = T.due, plan = T.plan, savePlan = T.savePlan, newPlan = T.newPlan, left = T.left, size = T.size, qCount = T.qCount, mins = T.mins, firstLv = T.firstLv;
  var base = EN ? '/' : '/zh/', FULL = {}, RUN = null, seen = false;
  function t(z, e) { return EN ? e : z; }
  function bi(o) { return o && typeof o === 'object' ? (EN ? o.en : o.zh) || o.zh || o.en || '' : o || ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ruby(k, r) { return r && r !== k ? '<ruby>' + esc(k) + '<rp>(</rp><rt>' + esc(r) + '</rt><rp>)</rp></ruby>' : esc(k); }
  function ev(n, p) { if (window.gaEvent) window.gaEvent(n, p || {}); }
  function sv(s) { s.at = Date.now(); put(s); if (window.jpSync) window.jpSync.changed(); }
  // Lets sync.js bring the account's latest copy here on load and on return, as on a practice page.
  window.jpQuizState = { get: state, set: function (s) { put(s); if (!RUN) render(); } };

  // ─── The page ───
  function parts(w, g, q) {
    var xs = [];
    if (w) xs.push(t('生词 <b>' + w + '</b>', '<b>' + w + '</b> word' + (w === 1 ? '' : 's')));
    if (g) xs.push(t('语法卡 <b>' + g + '</b>', '<b>' + g + '</b> grammar card' + (g === 1 ? '' : 's')));
    if (q) xs.push(t('错题 <b>' + q + '</b>', '<b>' + q + '</b> missed question' + (q === 1 ? '' : 's')));
    return xs.join(' · ');
  }
  function todayHtml() {
    var D = dueAll(), P = plan(), R = P && left(P), n = D.w.length + D.g.length + D.q.length, S = state();
    var h = '<section class="td-card"><h2>' + t('今天到期的', 'Due today') + '</h2>';
    if (P && size(R)) {
      var all = P.w.length + P.g.length + qCount(P.q), done = all - size(R);
      return h + bar(done, all) + '<p class="td-n">' + t('还剩 ', 'Left: ') + parts(R.w.length, R.g.length, qCount(R.q)) + '</p>' + go(t('接着复习', 'Carry on')) + '</section>';
    }
    if (P) {
      if (!P.fin) { P.fin = 1; savePlan(P); ev('today_finish', { w: P.w.length, g: P.g.length, q: qCount(P.q), min: Math.round((Date.now() - P.at) / 60000) }); }
      // Done and nothing left is one state; done with more due (added since, or missed again) is another:
      // the heading says which (2026-12-19: "做完了" stood over "还有 3 项到期").
      h = '<section class="td-card"><h2>✓ ' + (n ? t('这一轮复习做完了', 'This round is done') : t('今天的复习做完了', 'Today’s review is done')) + '</h2><p class="td-n">' + t('这一轮：', 'This round: ') + parts(P.w.length, P.g.length, qCount(P.q)) + '</p>';
      return h + (n ? '<p class="td-more">' + t('还有 <b>' + n + '</b> 项待复习：', '<b>' + n + '</b> more to review: ') + parts(D.w.length, D.g.length, D.q.length) + '<span class="wb-muted">' + t('（这一轮开始后新加的，或刚才又答错的）', ' (added since this round began, or missed again just now)') + '</span></p>' + go(t('再来一轮', 'Do another round'), 1) : '') + '</section>';
    }
    if (n) {
      var w = Math.min(D.w.length, CAP.w), g = Math.min(D.g.length, CAP.g), q = Math.min(D.q.length, CAP.q);
      return h + '<p class="td-n">' + parts(w, g, q) + '<span class="wb-muted"> · ' + t('约 ' + mins(w, g, q) + ' 分钟', 'about ' + mins(w, g, q) + ' min') + '</span></p>' +
        (n > w + g + q ? '<p class="wb-muted">' + t('一共积了 ' + n + ' 项，先做最早到期的这些。', n + ' are waiting in all; this is the part that has waited longest.') + '</p>' : '') + go(t('开始复习', 'Start')) + '</section>';
    }
    // Nothing due: when the next ones are, or how things get here.
    var next = 0, k, x; function at(ms) { if (ms && (!next || ms < next)) next = ms; }
    for (k in S.words) { x = S.words[k]; if (x && x.t > 0 && !x.ok) at(x.due); }
    for (k in S.review) if (S.review[k]) at(S.review[k].due * 1000);
    for (k in S.cards) if (S.cards[k]) at(S.cards[k].due);
    if (!next) return '<div class="wb-empty"><p>' + t('这里还没有要复习的。', 'Nothing to review yet.') + '</p><p class="wb-muted">' +
      t('练习里做错的题、存进生词本的词、加入语法本的语法点，到了该复习的日子都会出现在这里，一次做完。', 'Questions you miss, words you save and points you add to My grammar all show up here on the day they are due, in one run.') +
      ' <a href="' + base + 'practice/">' + t('去做题 →', 'Start practising →') + '</a></p></div>';
    var days = Math.max(0, Math.round((new Date(new Date(next).toDateString()) - new Date(new Date().toDateString())) / DAY));
    return h.replace(t('今天到期的', 'Due today'), t('今天没有到期的', 'Nothing due today')) + '<p class="wb-muted">' +
      (days <= 0 ? t('下一批今天晚些时候到期。', 'The next ones are due later today.') : days === 1 ? t('下一批明天到期。', 'The next ones are due tomorrow.') : t('下一批 ' + days + ' 天后到期。', 'The next ones are due in ' + days + ' days.')) + '</p></section>';
  }
  function go(label, more) { return '<p class="td-go"><button type="button" class="wb-btn wb-primary wb-big" data-act="go"' + (more ? ' data-more="1"' : '') + '>' + label + ' →</button></p>'; }
  function bar(n, all) { return '<div class="td-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + all + '" aria-valuenow="' + n + '"><i style="width:' + (all ? Math.round(n * 100 / all) : 0) + '%"></i></div>'; }

  function render() {
    RUN = null;
    app.innerHTML = todayHtml() + listHtml();
    if (!seen && T.ready()) { seen = true; var D = dueAll(); ev('today_view', { w: D.w.length, g: D.g.length, q: D.q.length, st: plan() ? (size(left(plan())) ? 'open' : 'done') : 'new' }); }
  }
  function listHtml() {
    // review[id].due is in SECONDS (quiz.js now())
    var R = state().review, now = Date.now() / 1000, by = {}, all = 0, next = {};
    LV.forEach(function (l) { by[l] = { n: 0, due: 0 }; });
    Object.keys(R).forEach(function (id) {
      var m = /^n([1-5])-/.exec(id), r = R[id]; if (!m || !r || !T.known(id)) return;
      var l = 'N' + m[1], b = by[l]; b.n++; all++;
      if ((r.due || 0) <= now) { b.due++; } else if (!next[l] || r.due < next[l]) next[l] = r.due;
    });
    // Nothing missed yet: the heading stays, so the sidebar's 错题本 has somewhere to land.
    if (!all) return '<h2 class="td-h" id="wrong">' + t('错题本', 'Missed questions') + '</h2><p class="wb-muted rv-note">' +
      t('还没有错题。做练习时答错的题会自动收进这里，到期再做一遍。', 'Nothing here yet. Questions you miss in practice are collected here and come back when they are due.') +
      ' <a data-lvgo="{l}-practice/" href="' + base + (window.jpLevel ? window.jpLevel() : 'N5').toLowerCase() + '-practice/">' + t('去做练习 →', 'Go to practice →') + '</a></p>';
    var h = '<h2 class="td-h" id="wrong">' + t('错题本', 'Missed questions') + ' <small>' + t(all + ' 道', all) + '</small></h2><ul class="wb-list rv-list">';
    LV.forEach(function (l) {
      var b = by[l]; if (!b.n) return;
      // days as the list on the practice page counts them (quiz.js reviewList: whole days, rounded up)
      var lv = l.toLowerCase(), days = next[l] ? Math.max(1, Math.ceil((next[l] - now) / 86400)) : 0;
      h += '<li><div class="wb-w"><span class="wb-lv rv-lv">' + l + '</span></div><div class="wb-m">' +
        (b.due ? t('今天到期 <b>' + b.due + '</b> 道', '<b>' + b.due + '</b> due today') : t('今天没有到期的', 'Nothing due today') + (days ? t('（下一道 ' + days + ' 天后）', ' (next in ' + days + ' d)') : '')) +
        '<div class="wb-meta">' + t('错题本 ' + b.n + ' 道', b.n + ' in the list') + '</div></div><span class="wb-acts">' +
        '<a class="wb-btn" href="' + base + lv + '-practice/#review">' + (b.due ? t('只做这一级', 'Only this level') : t('提前复习', 'Review early')) + '</a>' +
        '<a class="wb-btn" href="' + base + lv + '-practice/#reviewlist">' + t('看列表', 'See the list') + '</a></span></li>';
    });
    return h + '</ul><p class="wb-muted rv-note">' + t('答对一次就往后推几天，连续答对几次就移出错题本。', 'Each right answer pushes a question further out; a few in a row take it off the list.') + '</p>';
  }

  // ─── The run: words, then grammar cards ───
  function start(more, from) {
    var b = app.querySelector('[data-act="go"]'); if (b) b.disabled = true;
    var wait = window.jpSync && window.jpSync.fresh ? window.jpSync.fresh(30000, 4000) : Promise.resolve();
    wait.then(function () {
      var P = plan(), was = P && size(left(P));
      if (!P || !was) P = newPlan(dueAll());
      var R = left(P);
      if (!size(R)) return render();
      ev('today_start', { w: R.w.length, g: R.g.length, q: qCount(R.q), how: was ? 'resume' : more ? 'more' : 'new', from: from || 'page' });
      RUN = { P: P, list: R.w.map(function (k) { return { w: k }; }).concat(R.g.map(function (c) { return { g: c[0], lv: c[1] }; })), i: 0, flip: false, again: {} };
      var lvs = {}; R.g.forEach(function (c) { lvs[c[1]] = 1; });
      var wl = {}, W0 = state().words; R.w.forEach(function (k) { var x = W0[k]; if (x && !x.m && /^n[1-5]$/.test(x.lv || '')) wl[x.lv] = 1; });
      return Promise.all([loadFull(Object.keys(lvs)), loadWl(Object.keys(wl))]).then(function () {
        RUN.list = RUN.list.filter(function (it) { return it.w || (FULL[it.lv] && FULL[it.lv][it.g]); });
        card(true);
      });
    });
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
    var qn = qCount(left(RUN.P).q);
    if (RUN.i >= RUN.list.length) {
      var l = firstLv(left(RUN.P).q);
      if (!l) { render(); return toTop(); }
      if (!RUN.list.length) return openQ(l);           // only questions today: straight there
      app.innerHTML = head(qn) + '<div class="wb-card"><p class="wb-card-w td-mid">' + t('卡片背完了，还有错题 ' + qn + ' 道', 'Cards done. ' + qn + ' missed question' + (qn === 1 ? '' : 's') + ' to go') + '</p><p><button type="button" class="wb-btn wb-primary wb-big" data-act="q">' + t('做错题', 'Do the questions') + ' →</button></p></div>';
      return toTop();
    }
    var it = RUN.list[RUN.i], h = head(qn) + '<div class="wb-card' + (it.g ? ' mg-card' : '') + '"><p class="mg-card-lv">' + (it.w ? t('生词', 'Word') : t('语法', 'Grammar') + ' · ' + it.lv) + '</p>';
    var flipBtn = function (hint) { return '<p><button type="button" class="wb-btn wb-primary wb-big" data-act="flip">' + t('看答案', 'Show answer') + '</button></p><p class="wb-muted">' + hint + '</p>'; };
    var acts = function (xs, main) { return '<div class="wb-card-acts">' + xs.map(function (l, i) { return '<button type="button" class="wb-btn' + (i === main ? ' wb-primary' : '') + '" data-act="grade" data-g="' + i + '">' + l + ' <kbd>' + (i + 1) + '</kbd></button>'; }).join('') + '</div>'; };
    if (it.w) {
      var x = state().words[it.w] || {}, wx = WLX[it.w]; if (!x.m && wx) x = { r: wx[0], m: wx[1], o: x.o };
      // a level word that has a clip (tools/word-audio.py): a speaker beside it, read once when the card is turned
      var au = RUN.flip && AUB && wx && wx[2] && (!x.r || x.r === wx[0]) ? wx[2] : '';
      if (au && RUN.said !== RUN.i) { RUN.said = RUN.i; say(au, true); }
      h += '<p class="wb-card-w" lang="ja">' + (RUN.flip ? ruby(it.w, x.r) + (au ? ' <button type="button" class="rv-au" data-au="' + au + '" aria-label="' + t('读这个词', 'Hear the word') + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>' : waBtn(it.w, x.r)) : esc(it.w)) + '</p>' + (!RUN.flip ? flipBtn(t('先想想读音和意思', 'Recall the reading and meaning first')) :
        '<p class="wb-card-m">' + esc(x.m || '') + '</p>' + (x.o ? '<p class="wb-muted wb-card-o">' + t('词源：', 'Origin: ') + esc(x.o) + '</p>' : '') + acts([t('忘了', 'Forgot'), t('记得', 'Remembered'), t('太简单', 'Too easy')], 1));
    } else {
      var c = FULL[it.lv][it.g];
      h += '<p class="wb-card-w" lang="ja">' + esc(bi(c.term)) + '</p>' + (!RUN.flip ? flipBtn(t('先想想意思和用法', 'Recall the meaning and use first')) :
        (bi(c.desc) ? '<p class="wb-card-m">' + esc(bi(c.desc)) + '</p>' : '') + '<div class="mg-back">' + formHtml(c) + bi(c.meaning) +
        ((c.ex || []).length ? '<ul class="mg-ex">' + c.ex.slice(0, 2).map(function (e) { return '<li><span lang="ja">' + e.ja + '</span><br><span class="mg-muted">' + esc(EN ? e.en : e.zh) + '</span></li>'; }).join('') + '</ul>' : '') + lessonLinks(c, it.lv) + '</div>' +
        acts([t('重来', 'Again'), t('困难', 'Hard'), t('记得', 'Good'), t('简单', 'Easy')], 2));
    }
    app.innerHTML = h + '</div>';
    if (top) toTop();
  }
  function head(qn) {
    var all = RUN.list.length + qn;
    return '<div class="wb-top"><button type="button" class="wb-link" data-act="stop">‹ ' + t('先到这里', 'Stop here') + '</button><span>' + Math.min(RUN.i + 1, all) + ' / ' + all + '</span></div>' + bar(RUN.i, all);
  }
  function toTop() { var y = app.getBoundingClientRect().top; if (y < 0 || y > innerHeight / 2) window.scrollTo(0, Math.max(0, scrollY + y - 80)); }
  function grade(g) {
    var it = RUN.list[RUN.i], S = state(), n = Date.now(), key = it.w || it.g, x, o;
    if (it.w) {                                        // words.js grade()
      o = S.words[it.w]; x = {};
      for (var f in o) x[f] = o[f];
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
    x = x ? JSON.parse(JSON.stringify(x)) : { s: 'learn', step: 0, ivl: 0, ease: 2.5, lapses: 0 };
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
  function openQ(l) { location.href = base + l.toLowerCase() + '-practice/#today'; }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]'), a = b && b.getAttribute('data-act');
    if (a === 'go') start(b.hasAttribute('data-more'));
    else if (a === 'flip') { RUN.flip = true; card(); }
    else if (a === 'grade') grade(+b.getAttribute('data-g'));
    else if (a === 'q') openQ(firstLv(left(RUN.P).q));
    else if (a === 'stop') { ev('today_stop', { i: RUN.i, n: RUN.list.length }); render(); }
  });
  document.addEventListener('keydown', function (e) {
    if (!RUN || RUN.i >= RUN.list.length || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!RUN.flip && (e.code === 'Space' || e.key === 'Enter')) { e.preventDefault(); RUN.flip = true; card(); }
    else if (RUN.flip && /^[1-4]$/.test(e.key) && +e.key <= (RUN.list[RUN.i].w ? 3 : 4)) { e.preventDefault(); grade(+e.key - 1); }
  });
  function redraw() { if (!RUN && T.ready()) render(); }
  addEventListener('storage', function (e) { if (e.key === K || e.key === PK || e.key === 'jp_grammar_checks') redraw(); });
  addEventListener('pageshow', function (e) { if (e.persisted) { RUN = null; redraw(); } });   // back from a practice page
  document.addEventListener('jp-checks', redraw);
  // The sidebar's 错题本 (/review/#wrong): go to the list and flash its heading — on a short page
  // nothing scrolls, and the click would look dead (the owner, 2026-12-18).
  function toWrong(smooth) {
    if (location.hash !== '#wrong') return;
    // asked for during a round: the round is put down (it can be carried on with), or the click would show nothing
    if (RUN) { ev('today_stop', { i: RUN.i, n: RUN.list.length }); render(); }
    var w = document.getElementById('wrong'); if (!w) return;
    w.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    w.classList.remove('rv-flash'); void w.offsetWidth; w.classList.add('rv-flash');
  }
  addEventListener('hashchange', function () { toWrong(true); });
  // #go (the home page's 开始复习 / 接着复习): the reader already pressed start there, so the run begins
  // at once instead of showing this page's own start button (aileen, 2026-12-18). Nothing due: the page.
  function autoGo() {
    if (location.hash !== '#go') return;
    history.replaceState(null, '', location.pathname + location.search);
    var P = plan(); if ((P && size(left(P))) || size(dueAll())) start(false, 'home');
  }
  T.load(app.getAttribute('data-ids'), app.getAttribute('data-index')).then(render).then(function () { toWrong(false); autoGo(); });
  ev('review_hub_view', {});
})();
