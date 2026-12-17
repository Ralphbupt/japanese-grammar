/* /review/ — 今日复习: everything due today in one run, then the review lists by level.
 * One button: saved words due (生词本), grammar cards due (语法卡), both studied here, then the
 * missed questions due, on each level's practice page (#today, quiz.js), level after level.
 * The day's share is fixed when it starts (localStorage jp_today, this browser only: { d: date,
 * at: ms, w: [word], g: [[card id, level]], q: { N5: [question id] }, fin }), at most CAP of each,
 * the longest overdue first; what is left of it is read from the progress itself (graded / answered
 * since `at`), so it can be left and picked up again, and work done elsewhere counts.
 * A grammar point that was only missed in practice has no card yet: its question is on the review
 * list already, so it isn't asked twice. Schedules: the same as words.js and my-grammar.js (keep in step).
 * Below: jp_quiz_v1 review[question id] = { lv, due (seconds), src }; the id's prefix (n3-…) is its
 * level; #review starts a set of the due ones on the practice page, #reviewlist opens the list. */
(function () {
  var app = document.getElementById('rv-app');
  if (!app) return;
  var EN = (document.documentElement.lang || '').indexOf('zh') !== 0, LV = ['N5', 'N4', 'N3', 'N2', 'N1'];
  var K = 'jp_quiz_v1', PK = 'jp_today', DAY = 864e5, CAP = { w: 30, g: 15, q: 20 };
  var base = EN ? '/' : '/zh/', IX = null, CARDS = null, FULL = {}, RUN = null, seen = false;
  function t(z, e) { return EN ? e : z; }
  function bi(o) { return o && typeof o === 'object' ? (EN ? o.en : o.zh) || o.zh || o.en || '' : o || ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ruby(k, r) { return r && r !== k ? '<ruby>' + esc(k) + '<rp>(</rp><rt>' + esc(r) + '</rt><rp>)</rp></ruby>' : esc(k); }
  function ev(n, p) { if (window.gaEvent) window.gaEvent(n, p || {}); }
  function lsJ(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function state() {
    var s = lsJ(K); if (s.v !== 1) s = { v: 1, reported: [], session: null, prefs: {}, mock: {}, fav: {} };
    ['answers', 'review', 'days', 'cards', 'cardDays', 'words'].forEach(function (k) { s[k] = s[k] || {}; });
    return s;
  }
  function put(s) { try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} }
  function sv(s) { s.at = Date.now(); put(s); if (window.jpSync) window.jpSync.changed(); }
  // Lets sync.js bring the account's latest copy here on load and on return, as on a practice page.
  window.jpQuizState = { get: state, set: function (s) { put(s); if (!RUN) render(); } };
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
      h = '<section class="td-card"><h2>✓ ' + t('今天的复习做完了', 'Today’s review is done') + '</h2><p class="td-n">' + parts(P.w.length, P.g.length, qCount(P.q)) + '</p>';
      return h + (n ? '<p class="wb-muted">' + t('还有 ' + n + ' 项到期，包括刚才又答错的。想多做一点的话：', n + ' more due, including what you just missed. If you feel like it:') + '</p>' + go(t('再来一份', 'Do another round'), 1) : '') + '</section>';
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
      t('练习里做错的题、存进生词本的词、课文里加的语法卡，到了该复习的日子都会出现在这里，一次做完。', 'Questions you miss, words you save and grammar cards you add all show up here on the day they are due, in one run.') +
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
    if (!seen && IX && CARDS) { seen = true; var D = dueAll(); ev('today_view', { w: D.w.length, g: D.g.length, q: D.q.length, st: plan() ? (size(left(plan())) ? 'open' : 'done') : 'new' }); }
  }
  function listHtml() {
    // review[id].due is in SECONDS (quiz.js now())
    var R = state().review, now = Date.now() / 1000, by = {}, all = 0, next = {};
    LV.forEach(function (l) { by[l] = { n: 0, due: 0 }; });
    Object.keys(R).forEach(function (id) {
      var m = /^n([1-5])-/.exec(id), r = R[id]; if (!m || !r || (IX && !IX[id])) return;
      var l = 'N' + m[1], b = by[l]; b.n++; all++;
      if ((r.due || 0) <= now) { b.due++; } else if (!next[l] || r.due < next[l]) next[l] = r.due;
    });
    if (!all) return '';
    var h = '<h2 class="td-h">' + t('错题本', 'Missed questions') + ' <small>' + t(all + ' 道', all) + '</small></h2><ul class="wb-list rv-list">';
    LV.forEach(function (l) {
      var b = by[l]; if (!b.n) return;
      var lv = l.toLowerCase(), days = next[l] ? Math.max(1, Math.round((next[l] - now) / 86400)) : 0;
      h += '<li><div class="wb-w"><span class="wb-lv rv-lv">' + l + '</span></div><div class="wb-m">' +
        (b.due ? t('今天到期 <b>' + b.due + '</b> 道', '<b>' + b.due + '</b> due today') : t('今天没有到期的', 'Nothing due today') + (days ? t('（下一道 ' + days + ' 天后）', ' (next in ' + days + ' d)') : '')) +
        '<div class="wb-meta">' + t('错题本 ' + b.n + ' 道', b.n + ' in the list') + '</div></div><span class="wb-acts">' +
        '<a class="wb-btn" href="' + base + lv + '-practice/#review">' + (b.due ? t('只做这一级', 'Only this level') : t('提前复习', 'Review early')) + '</a>' +
        '<a class="wb-btn" href="' + base + lv + '-practice/#reviewlist">' + t('看列表', 'See the list') + '</a></span></li>';
    });
    return h + '</ul><p class="wb-muted rv-note">' + t('答对一次就往后推几天，连续答对几次就移出错题本。', 'Each right answer pushes a question further out; a few in a row take it off the list.') + '</p>';
  }

  // ─── The run: words, then grammar cards ───
  function start(more) {
    var b = app.querySelector('[data-act="go"]'); if (b) b.disabled = true;
    var wait = window.jpSync && window.jpSync.fresh ? window.jpSync.fresh(30000, 4000) : Promise.resolve();
    wait.then(function () {
      var P = plan(), was = P && size(left(P));
      if (!P || !was) P = newPlan(dueAll());
      var R = left(P);
      if (!size(R)) return render();
      ev('today_start', { w: R.w.length, g: R.g.length, q: qCount(R.q), how: was ? 'resume' : more ? 'more' : 'new' });
      RUN = { P: P, list: R.w.map(function (k) { return { w: k }; }).concat(R.g.map(function (c) { return { g: c[0], lv: c[1] }; })), i: 0, flip: false, again: {} };
      var lvs = {}; R.g.forEach(function (c) { lvs[c[1]] = 1; });
      return loadFull(Object.keys(lvs)).then(function () {
        RUN.list = RUN.list.filter(function (it) { return it.w || (FULL[it.lv] && FULL[it.lv][it.g]); });
        card(true);
      });
    });
  }
  function loadFull(lvs) {
    return Promise.all(lvs.filter(function (l) { return !FULL[l]; }).map(function (l) {
      return fetch(app.getAttribute('data-cards').replace('{lv}', l.toLowerCase())).then(function (r) { return r.json(); }).then(function (d) { FULL[l] = {}; d.forEach(function (c) { FULL[l][c.id] = c; }); }).catch(function () {});
    }));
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
      var x = state().words[it.w] || {};
      h += '<p class="wb-card-w" lang="ja">' + (RUN.flip ? ruby(it.w, x.r) : esc(it.w)) + '</p>' + (!RUN.flip ? flipBtn(t('先想想读音和意思', 'Recall the reading and meaning first')) :
        '<p class="wb-card-m">' + esc(x.m || '') + '</p>' + (x.o ? '<p class="wb-muted wb-card-o">' + t('词源：', 'Origin: ') + esc(x.o) + '</p>' : '') + acts([t('忘了', 'Forgot'), t('记得', 'Remembered'), t('太简单', 'Too easy')], 1));
    } else {
      var c = FULL[it.lv][it.g];
      h += '<p class="wb-card-w" lang="ja">' + esc(bi(c.term)) + '</p>' + (!RUN.flip ? flipBtn(t('先想想意思和用法', 'Recall the meaning and use first')) :
        (bi(c.desc) ? '<p class="wb-card-m">' + esc(bi(c.desc)) + '</p>' : '') + '<div class="mg-back">' + bi(c.meaning) +
        ((c.ex || []).length ? '<ul class="mg-ex">' + c.ex.slice(0, 2).map(function (e) { return '<li><span lang="ja">' + e.ja + '</span><br><span class="mg-muted">' + esc(EN ? e.en : e.zh) + '</span></li>'; }).join('') + '</ul>' : '') + '</div>' +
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
  function redraw() { if (!RUN && CARDS) render(); }
  addEventListener('storage', function (e) { if (e.key === K || e.key === PK || e.key === 'jp_grammar_checks') redraw(); });
  addEventListener('pageshow', function (e) { if (e.persisted) { RUN = null; redraw(); } });   // back from a practice page
  document.addEventListener('jp-checks', redraw);
  var get = function (u) { return fetch(u).then(function (r) { return r.json(); }); };
  // Question ids that exist (others can't be asked) and the grammar cards' index.
  Promise.all([get(app.getAttribute('data-ids')).catch(function () { return null; }), get(app.getAttribute('data-index')).catch(function () { return {}; })]).then(function (d) {
    if (d[0]) { IX = {}; LV.forEach(function (l) { var q = (d[0][l] || {}).q || {}; for (var g in q) q[g].forEach(function (id) { IX[id] = 1; }); }); }
    CARDS = d[1]; render();
  });
  ev('review_hub_view', {});
})();
