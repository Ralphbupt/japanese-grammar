/* Home page, for a reader who has studied here: 继续学习 (the unfinished set, the last lesson, today's
 * practice), 今日复习 and the last seven days, in place of the introduction. Inline, right before the
 * hero, so it is there at first paint; everyone else (and a crawler) gets the page as it was.
 * A reader who has only opened lessons keeps the introduction, with one line above it.
 * jp_last_lesson = { id, t (ms), k, n: grammar point reached / all, h: its heading id, done, ti, nx: next lesson },
 * written by the lesson pages (LESSON_SEEN_JS, build.js), this browser only.
 * 目标考试: prefs.goal = { lv, ex: '2027-07' } in jp_quiz_v1 (so it follows the account); the level being
 * studied is the sidebar's (jp_sb_lv), else the one last practised. GA goal_set {lv, ex}.
 * 学习进度 shows the study time of the last seven days (jp_time, settings-modal.js) once a minute of it exists:
 * minutes a day and what they went on; before that, answers a day.
 * The page holds both languages: hrefs follow body.lang-en. GA home_dash {full, rows, tm}, home_dash_go {to, lv}. */
(function () {
  var el = document.getElementById('home-dash'), T = window.jpToday;
  if (!el || !T) return;
  var LV = ['N5', 'N4', 'N3', 'N2', 'N1'], sent = false, picking = false;
  function b(z, e) { return '<span class="lang-zh">' + z + '</span><span class="lang-en">' + e + '</span>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } }
  function a(href, to, cls, html) { return '<a' + (cls ? ' class="' + cls + '"' : '') + ' data-h="' + esc(href) + '" data-to="' + to + '" href="/' + esc(href) + '">' + html + '</a>'; }
  function num(id) { return (/^lesson(\d+)/.exec(id) || [])[1] || ''; }

  // ─── The exam aimed at: the first Sunday of July or December ───
  function exDate(k) { var d = new Date(+k.slice(0, 4), +k.slice(5) - 1, 1); d.setDate(1 + (7 - d.getDay()) % 7); return d; }
  function daysTo(k) { var t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((exDate(k) - t) / 864e5); }
  function nextEx() { var y = new Date().getFullYear(); return [y + '-07', y + '-12', y + 1 + '-07', y + 1 + '-12'].filter(function (k) { return daysTo(k) >= 0; }).slice(0, 2); }
  function exName(k) { var m = +k.slice(5), y = k.slice(0, 4); return b(y + ' 年 ' + m + ' 月', (m === 7 ? 'July ' : 'December ') + y); }
  function goal(S) { var g = (S.prefs || {}).goal; return g && LV.indexOf(g.lv) >= 0 && /^20\d\d-(07|12)$/.test(g.ex || '') && daysTo(g.ex) >= 0 ? g : null; }
  function setGoal(g) {
    var S = T.state(); S.prefs = S.prefs || {}; S.prefs.goal = g; T.put(S);
    if (window.jpSync && window.jpSync.changed) window.jpSync.changed();
    if (window.gaEvent) window.gaEvent('goal_set', { lv: g ? g.lv : 'off', ex: g ? g.ex : '' });
  }
  function goalHtml(S) {
    var g = goal(S), h = '<section class="hd-card hd-goal">', btn = function (k, v, on, x) { return '<button type="button" data-' + k + '="' + v + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + x + '</button>'; };
    if (!g || picking) {
      if (!g) h = h.replace('hd-goal', 'hd-goal hd-ask');   // phones: the question goes under the cards
      return h + '<h2>' + b('目标考试：你要考哪一级？', 'Your exam: which level are you taking?') + '</h2><div class="hd-pick">' +
        LV.map(function (l) { return btn('glv', l, g && g.lv === l, l); }).join('') +
        (g ? '<hr>' + nextEx().map(function (k) { return btn('gex', k, g.ex === k, exName(k)); }).join('') + '<button type="button" class="hd-x" data-goff="1">' + b('不设目标', 'No exam') + '</button><button type="button" class="hd-x" data-gok="1">' + b('好了', 'Done') + '</button>' : '') + '</div></section>';
    }
    var n = daysTo(g.ex), d = exDate(g.ex), m = d.getMonth() + 1, c = T.count(g.lv);
    return h + '<div><h2>' + b('目标考试', 'Your exam') + '</h2><p class="hd-ex">JLPT ' + g.lv + ' · ' + exName(g.ex) + '</p><small>' +
      (n ? b('还有 <b>' + n + '</b> 天（预定 ' + m + ' 月 ' + d.getDate() + ' 日）', '<b>' + n + '</b> day' + (n === 1 ? '' : 's') + ' to go (expected ' + (m === 7 ? 'July ' : 'December ') + d.getDate() + ')') : b('就是今天，加油！', 'It is today. Good luck!')) + '</small></div>' +
      '<div class="hd-done">' + (c ? b(g.lv + ' 的题做过 ' + c[0] + ' / ' + c[1], c[0] + ' of ' + c[1] + ' ' + g.lv + ' questions tried') : '&nbsp;') + '<span class="hd-bar">' + (c && c[0] ? '<i style="width:' + c[0] * 100 / c[1] + '%"></i>' : '') + '</span>' +
      (g.ex === '2027-07' ? a('jlpt-july-2027/', 'exam', '', b('考试安排', 'Dates and times')) : '') + '<button type="button" data-gedit="1">' + b('修改', 'Change') + '</button></div></section>';
  }

  // What there is to go on with, the latest first.
  function rows(S, L) {
    var xs = [], A = S.answers, M = S.mock || {}, lt = 0, lv = null, id, x;
    for (id in A) { x = A[id] && A[id][A[id].length - 1]; if (x && x.t > lt && /^n[1-5]-/.test(id)) { lt = x.t; lv = 'N' + id.charAt(1); } }
    var s = S.session, open = s && s.ids && s.i < s.ids.length && /^N[1-5]$/.test(s.level || '');
    if (open) {
      var st = s.t || 0; (s.res || []).forEach(function (r) { var y = A[r.id], z = y && y[y.length - 1]; if (z && z.t > st) st = z.t; });
      xs.push({ t: st * 1000, to: 'set', lv: s.level, href: s.level.toLowerCase() + '-practice/#start=resume', h: b(s.level + ' 练习做到一半', 'Unfinished ' + s.level + ' set'), p: b('做到第 ' + (s.i + 1) + ' / ' + s.ids.length + ' 题', 'Question ' + (s.i + 1) + ' of ' + s.ids.length) });
    }
    for (id in M) {
      var c = M[id] && M[id].current, m = /^n([1-5])-/.exec(id);
      if (c && c.start && m && Date.now() - c.start < 7 * 864e5) xs.push({ t: c.start, to: 'mock', lv: 'N' + m[1], href: 'n' + m[1] + '-mock-test/', h: b('N' + m[1] + ' 模拟题还没做完', 'Unfinished N' + m[1] + ' mock test'), p: b('答过的都还在', 'Your answers are kept') });
    }
    if (L && L.id) {
      var nx = L.done && L.nx, to = nx || L, no = num(to.id), ti = to.ti || {};
      xs.push({ t: L.t, to: nx ? 'next_lesson' : 'lesson', lv: L.lv, href: to.id + '/' + (!nx && L.k > 1 && L.h ? '#' + encodeURI(L.h) : ''), h: b('第 ' + no + ' 课 ' + '<span lang="ja">' + esc(ti.zh) + '</span>', 'Lesson ' + no + ': ' + esc(ti.en || ti.zh)),
        p: nx ? b('第 ' + num(L.id) + ' 课看完了，接着下一课', 'You finished lesson ' + num(L.id) + '; this is the next one') : L.k ? b('上次看到第 ' + L.k + ' / ' + L.n + ' 个语法点', 'You were at grammar point ' + L.k + ' of ' + L.n) : b('上次看到这一课', 'The last lesson you opened') });
    }
    xs.sort(function (p, q) { return q.t - p.t; });
    var pk = null; try { pk = localStorage.getItem('jp_sb_lv'); } catch (e) {}
    lv = LV.indexOf(pk) >= 0 ? pk : lv || (L && L.lv) || 'N5';
    // #start=daily leaves an unfinished set alone, so the two never show together.
    if (!open) xs.push({ to: 'daily', lv: lv, href: lv.toLowerCase() + '-practice/#start=daily', h: b(lv + ' 今日练习', lv + ' practice for today'), p: b('一组题，每题都有解析', 'One set, every question explained') });
    // Never one lonely row in a tall card: the level's lessons and its news to listen to fill it up.
    var lo = lv.toLowerCase(), fill = [
      { to: 'lessons', lv: lv, href: lv + '/', h: b(lv + ' 语法课程', lv + ' grammar lessons'), p: b('按顺序一课一课学，每课后面有练习', 'One lesson at a time, each with its own practice') },
      { to: 'news', lv: lv, href: lo + '-news-audio/', h: b('听一篇 ' + lv + ' 新闻', 'Listen to a news story at ' + lv), p: b('先听，再看文字和翻译', 'Listen first, then read the text and translation') }];
    if (xs.some(function (x) { return /lesson/.test(x.to); })) fill.shift();
    xs = xs.slice(0, 3); while (xs.length < 3 && fill.length) xs.push(fill.shift());
    return { xs: xs, lv: lv };
  }
  function contHtml(xs, lv) {
    return '<section class="hd-card hd-go"><h2>' + b('继续学习', 'Carry on') + '</h2><ul>' + xs.map(function (x, i) {
      return '<li>' + a(x.href, x.to, i ? '' : 'hd-first', '<span><b>' + x.h + '</b><small>' + x.p + '</small></span><i aria-hidden="true">' + (i ? '›' : b('继续', 'Go') + ' →') + '</i>') + '</li>';
    }).join('') + '</ul>' + '</section>';
  }
  function reviewHtml() {
    var D = T.due(), P = T.plan(), R = P && T.left(P), n = D.w.length + D.g.length + D.q.length, h = '<section class="hd-card hd-rev' + ((P ? T.size(R) : n) ? ' hd-due' : '') + '"><h2>' + b('今日复习', 'Today’s review') + '</h2>';
    var parts = function (w, g, q) {
      return '<p class="hd-n">' + [[w, '生词', 'word'], [g, '语法卡', 'card'], [q, '错题', 'mistake']].filter(function (x) { return x[0]; }).map(function (x) { return '<span><b>' + x[0] + '</b> ' + b(x[1], x[2] + (x[0] === 1 ? '' : 's')) + '</span>'; }).join('') + '</p>';
    };
    var go = function (z, e, on) { return a('review/', 'review', 'hd-btn' + (on ? ' on' : ''), b(z, e) + ' →'); };
    if (P && T.size(R)) return h + parts(R.w.length, R.g.length, T.qCount(R.q)) + go('接着复习', 'Carry on', 1) + '</section>';
    if (P) return h + '<p class="hd-p">✓ ' + b('今天的做完了', 'Done for today') + '</p>' + go('看复习页', 'Open the review page') + '</section>';
    if (n) {
      var w = Math.min(D.w.length, T.CAP.w), g = Math.min(D.g.length, T.CAP.g), q = Math.min(D.q.length, T.CAP.q), m = T.mins(w, g, q);
      return h + parts(w, g, q) + go('开始，约 ' + m + ' 分钟', 'Start, about ' + m + ' min', 1) + '</section>';
    }
    return h + '<p class="hd-p">' + b('今天没有到期的。做错的题和存的词，到日子会出现在这里。', 'Nothing due today. Questions you miss and words you save come back here when they are due.') + '</p></section>';
  }
  // Study time (settings-modal.js keeps it in jp_time; read here because this runs before that script):
  // every device's seconds of the last seven days, by day and by activity. Names as in jpTime.CATS.
  var TC = { lesson: ['语法课', 'Lessons'], quiz: ['做题', 'Practice'], mock: ['模拟考试', 'Mock tests'], words: ['单词', 'Words'], review: ['复习', 'Review'], listen: ['听力', 'Listening'], read: ['阅读', 'Reading'], speak: ['口语', 'Speaking'], write: ['写作', 'Writing'] };
  function mins(s) { return Math.max(1, Math.round(s / 60)); }
  function dur(s, bold) {
    var m = mins(s), h = Math.floor(m / 60), B = function (n) { return bold ? '<b>' + n + '</b>' : n; }; m -= h * 60;
    return h ? b(B(h) + ' 小时' + (m ? ' ' + B(m) + ' 分' : ''), B(h) + ' h' + (m ? ' ' + B(m) + ' min' : '')) : b(B(m) + ' 分钟', B(m) + ' min');
  }
  function weekHtml(S) {
    var D = S.days, xs = [], sum = 0, mx = 1, st = 0, i, d, k, key = function (x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); };
    var tm = ls('jp_time') || {}, devs = [tm.d || {}], by = {}, tsum = 0, tmx = 1, j, c, t, cats;
    for (k in (tm.o || {})) devs.push(tm.o[k] || {});
    for (i = 6; i >= 0; i--) {
      d = new Date(); d.setDate(d.getDate() - i); k = D[key(d)] || 0; t = 0;
      for (j = 0; j < devs.length; j++) { c = devs[j][key(d)] || {}; for (var n in c) if (TC[n]) { t += +c[n] || 0; by[n] = (by[n] || 0) + (+c[n] || 0); } }
      xs.push([d.getDay(), k, t, (d.getMonth() + 1) + '-' + d.getDate()]); sum += k; mx = Math.max(mx, k); tsum += t; tmx = Math.max(tmx, t);
    }
    // 打卡: a day counts once a question was answered or a minute was studied (as jpTime does)
    var ck = function (x) { var s = 0, j, c, n; for (j = 0; j < devs.length; j++) { c = devs[j][key(x)] || {}; for (n in c) s += +c[n] || 0; } return D[key(x)] > 0 || s >= 60; }, today = ck(new Date());
    d = new Date(); if (!today) d.setDate(d.getDate() - 1);
    while (ck(d)) { st++; d.setDate(d.getDate() - 1); }
    var timed = tsum >= 60;   // a minute of study recorded: the bars show time, not answers
    cats = Object.keys(by).filter(function (n) { return by[n] >= 30; }).sort(function (a, z) { return by[z] - by[a]; });
    return '<section class="hd-card"><h2>' + b('学习进度', 'Progress') + '</h2><p class="hd-n">' + (timed ? '<span>' + dur(tsum, 1) + b('，近 7 天', ' in 7 days') + '</span><span><b>' + sum + '</b> ' + b('题', sum === 1 ? 'answer' : 'answers') + '</span>' : '<span><b>' + sum + '</b> ' + b('题，近 7 天', sum === 1 ? 'answer in 7 days' : 'answers in 7 days') + '</span>') + (st > 1 ? '<span>' + b('连续 <b>' + st + '</b> 天', '<b>' + st + '</b> days in a row') + '</span>' : '') + '</p>' +
      '<div class="hd-week">' + xs.map(function (x, i) {
        var v = timed ? x[2] : x[1], top = timed ? tmx : mx, tip = x[3] + (x[2] >= 30 ? ' · ' + mins(x[2]) + ' min' : '') + ' · ' + x[1] + ' Q';
        return '<span' + (i === 6 ? ' class="now"' : '') + ' title="' + tip + '"><small>' + (v ? (timed ? mins(v) : v) : '') + '</small><i style="height:' + (v ? Math.max(.25, v * 2.2 / top).toFixed(2) : 0) + 'rem"></i><em>' + b('日一二三四五六'.charAt(x[0]), 'SMTWTFS'.charAt(x[0])) + '</em></span>'; }).join('') + '</div>' +
      (timed ? '<p class="hd-cap">' + b('每天的学习时间（分钟）。花在：', 'Minutes of study a day. Spent on:') + '</p><ul class="hd-time">' + cats.slice(0, 5).map(function (n) {
        return '<li><span>' + b(TC[n][0], TC[n][1]) + '</span><i><u style="width:' + Math.max(3, Math.round(by[n] * 100 / by[cats[0]])) + '%"></u></i><em>' + dur(by[n]) + '</em></li>'; }).join('') + '</ul>' : '') +
      '<p class="hd-ck' + (today ? ' on' : '') + '">' + (today ? b('✓ 今天已打卡', '✓ Studied today') : b('今天还没打卡：答一题或学一分钟就算。', 'Nothing yet today: one question or one minute counts.')) + '</p>' +
      '<p class="hd-acts">' + a('progress/#time', 'progress', 'hd-btn', b('看全部进度', 'All progress') + ' →') + (today || st ? '<button type="button" class="hd-btn" data-ckshare>' + b('分享打卡', 'Share') + '</button>' : '') + '</p></section>';
  }
  function render() {
    var S = T.state(), L = ls('jp_last_lesson'), W = S.words, has = Object.keys(S.answers).length > 0 || Object.keys(W).some(function (k) { return W[k] && W[k].t > 0; });
    document.documentElement.classList.toggle('has-dash', has);
    if (!has) document.documentElement.removeAttribute('data-hlv');
    if (!has && !(L && L.id)) { el.hidden = true; return; }
    var R = rows(S, L);
    // The lower half of the page shows this level only (build.js homeLvHtml, CSS by html[data-hlv]).
    if (has) document.documentElement.setAttribute('data-hlv', R.lv);
    if (!has) el.innerHTML = contHtml(R.xs.filter(function (x) { return /lesson/.test(x.to); }));
    else el.innerHTML = '<h1>' + b('今天学点什么？', 'What’s on for today?') + '</h1><div class="hd-grid">' + goalHtml(S) + contHtml(R.xs, R.lv) + reviewHtml() + weekHtml(S) + '</div>';
    el.hidden = false;
    links();
    if (!sent && T.ready()) { sent = true; if (window.gaEvent) window.gaEvent('home_dash', { full: has ? 1 : 0, rows: R.xs.map(function (x) { return x.to; }).join(','), tm: el.querySelector('.hd-time') ? 1 : 0 }); }
  }
  function links() {
    var dir = document.body.classList.contains('lang-en') ? '/' : '/zh/';
    el.querySelectorAll('a[data-h]').forEach(function (x) { x.setAttribute('href', dir + x.getAttribute('data-h')); });
  }
  render();
  // Signed in: sync.js brings the account's latest copy here, as on a practice page.
  if ((ls('jp_acct') || {}).token) window.jpQuizState = { get: T.state, set: function (s) { T.put(s); render(); } };
  new MutationObserver(links).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  el.addEventListener('click', function (e) { if (e.target.closest('[data-ckshare]') && window.jpTime) window.jpTime.share('week', 'home'); });
  el.addEventListener('click', function (e) {
    var x = e.target.closest('a[data-to]');
    if (x && window.gaEvent) window.gaEvent('home_dash_go', { to: x.getAttribute('data-to'), lv: x.getAttribute('data-to') === 'level' ? x.textContent : '' });
  });
  el.addEventListener('click', function (e) {
    var x = e.target.closest('.hd-goal button'), g, v;
    if (!x) return;
    g = goal(T.state());
    if ((v = x.getAttribute('data-glv'))) { if (!g) picking = true; setGoal({ lv: v, ex: g ? g.ex : nextEx()[0] }); }
    else if ((v = x.getAttribute('data-gex'))) setGoal({ lv: g.lv, ex: v });
    else if (x.hasAttribute('data-goff')) { picking = false; setGoal(null); }
    else picking = x.hasAttribute('data-gedit');
    var at = x.hasAttribute('data-gedit') || x.hasAttribute('data-glv') ? '[data-glv][aria-pressed="true"]' : x.hasAttribute('data-gex') ? '[data-gex][aria-pressed="true"]' : '.hd-goal button';
    render(); at = el.querySelector(at); if (at) at.focus();
  });
  addEventListener('jp-lv', render);   // the sidebar's level changed
  // The level's modules below the panel (#home-lv): links go to the reader's language like the panel's
  // own (set as the pointer or the keyboard reaches them: the section comes after this script), and
  // 换一个级别 picks the level for the whole site, the same as the sidebar's switch.
  function lvLink(e) {
    var x = e.target.closest && e.target.closest('#home-lv a[data-h]'); if (!x) return;
    x.setAttribute('href', (document.body.classList.contains('lang-en') ? '/' : '/zh/') + x.getAttribute('data-h'));
    if (e.type === 'click' && window.gaEvent) window.gaEvent('home_lv_go', { to: x.getAttribute('data-h').replace(/\/$/, ''), g: x.getAttribute('data-g'), lv: document.documentElement.getAttribute('data-hlv') || '' });
  }
  ['pointerover', 'pointerdown', 'focusin', 'click'].forEach(function (t) { document.addEventListener(t, lvLink, true); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#home-lv .hl-other button[data-lv]'); if (!b) return;
    var lv = b.getAttribute('data-lv');
    try { localStorage.setItem('jp_sb_lv', lv); } catch (x) {}
    try { window.dispatchEvent(new CustomEvent('jp-lv')); } catch (x) {}
    if (window.gaEvent) window.gaEvent('sb_level', { lv: lv, from: 'home' });
  });
  addEventListener('pageshow', function (e) { if (e.persisted) render(); });
  addEventListener('storage', function (e) { if (/^jp_(quiz_v1|today|last_lesson|grammar_checks|time)$/.test(e.key || '')) render(); });
  document.addEventListener('jp-time', render);   // the account brought another device's study time
  // The grammar cards due need the card index: after the page itself.
  addEventListener('load', function () { if (!el.hidden) T.load(el.getAttribute('data-ids'), el.getAttribute('data-index')).then(render); });
})();
