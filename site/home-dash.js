/* Home page, for a reader who has studied here, in place of the introduction — three parts from top to
 * bottom (aileen's layout, 2026-12-18; before it: 继续学习 on the left, 今日复习 and 学习进度 on the right):
 * 目标考试 (exam, countdown, how much of the level's question bank was tried), 今日学习 (今日练习 and 今日复习
 * as two cards of one build, then the level's lessons and news to listen to as two small entries, an
 * unfinished mock test as a third) and 学习进度 (the last seven days, one wide card). One solid button:
 * the practice, or the review once today's set is done and something is due. Inline, right before the
 * hero, so it is there at first paint; everyone else (and a crawler) gets the page as it was.
 * A reader who has only opened lessons keeps the introduction, with one line above it.
 * jp_last_lesson = { id, t (ms), k, n: grammar point reached / all, h: its heading id, done, ti, nx: next lesson },
 * written by the lesson pages (LESSON_SEEN_JS, build.js), this browser only.
 * 目标考试: prefs.goal = { lv, ex: '2027-07' } in jp_quiz_v1 (so it follows the account); the level being
 * studied is the sidebar's (jp_sb_lv), else the one last practised. GA goal_set {lv, ex}.
 * 学习进度 shows the study time of the last seven days (jp_time, settings-modal.js) once a minute of it exists:
 * minutes a day and what they went on; before that, answers a day.
 * 每日一签 (aileen's idea in the pool: like drawing an omikuji slip, a reason to open the site every day),
 * the panel's last card: one draw a day — a proverb, a four-character idiom, a set phrase or a line of
 * encouragement, with its reading, meaning and a note. This browser only: jp_slip = { d: day, id, seen: [ids] };
 * a slip does not come back until every one has been drawn. The slips (questions/slips/slips.json →
 * /quiz/slips.json, rows [id, kind, ja, reading, zh, en, note zh, note en]) are fetched on the draw, or on
 * load once today's is drawn. The speaker is the shared word-audio button (via slip). GA slip_draw {id, k, n}.
 * The page holds both languages: hrefs follow body.lang-en. GA home_dash {full, rows, tm, slip}, home_dash_go {to, lv}. */
(function () {
  var el = document.getElementById('home-dash'), T = window.jpToday;
  if (!el || !T) return;
  var LV = ['N5', 'N4', 'N3', 'N2', 'N1'], sent = false, picking = false;
  function b(z, e) { return '<span class="lang-zh">' + z + '</span><span class="lang-en">' + e + '</span>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } }
  function a(href, to, cls, html) { return '<a' + (cls ? ' class="' + cls + '"' : '') + ' data-h="' + esc(href) + '" data-to="' + to + '" href="/' + esc(href) + '">' + html + '</a>'; }
  function num(id) { return (/^lesson(\d+)/.exec(id) || [])[1] || ''; }
  // Lucide: book-open, headphones, timer
  var IC = { lesson: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    news: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    mock: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>' };
  function ico(k) { return '<svg class="hd-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; }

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
    return h + '<div class="hd-goal-t"><div><h2>' + b('目标考试', 'Your exam') + '</h2><p class="hd-ex"><span class="hd-j">JLPT </span>' + g.lv + ' · ' + exName(g.ex) + '</p><small>' +
      b('预定 ' + m + ' 月 ' + d.getDate() + ' 日（周日）', 'Expected Sunday, ' + (m === 7 ? 'July ' : 'December ') + d.getDate()) + '</small></div>' +
      '<p class="hd-cd">' + (n ? b('还有 <b>' + n + '</b> 天', '<b>' + n + '</b> day' + (n === 1 ? '' : 's') + ' to go') : b('就是今天，加油！', 'It is today. Good luck!')) + '</p></div>' +
      // The share of the bank tried, not how ready the reader is: named as that.
      '<div class="hd-done"><span>' + b(g.lv + ' 题库完成进度', g.lv + ' question bank') + (c ? ' <b>' + c[0] + '</b> / ' + c[1] : '') + '</span><span class="hd-bar">' + (c && c[0] ? '<i style="width:' + c[0] * 100 / c[1] + '%"></i>' : '') + '</span>' +
      '<span class="hd-done-a">' + (g.ex === '2027-07' ? a('jlpt-july-2027/', 'exam', '', b('考试安排', 'Dates and times')) : '') + '<button type="button" data-gedit="1">' + b('修改', 'Change') + '</button></span></div></section>';
  }

  // What there is to go on with, the latest first.
  function rows(S, L) {
    var xs = [], A = S.answers, M = S.mock || {}, lt = 0, lv = null, id, x;
    for (id in A) { x = A[id] && A[id][A[id].length - 1]; if (x && x.t > lt && /^n[1-5]-/.test(id)) { lt = x.t; lv = 'N' + id.charAt(1); } }
    // the unfinished sets, one a level: the one in the state and those put aside (quiz.js, jp_sets)
    var sets = ls('jp_sets') || {}, all = S.session ? [S.session] : [], k;
    for (k in sets) if (!S.session || S.session.level !== k) all.push(sets[k]);
    all.forEach(function (s) {
      if (!s || !s.ids || !(s.i < s.ids.length) || !/^N[1-5]$/.test(s.level || '')) return;
      var st = s.t || 0; (s.res || []).forEach(function (r) { var y = A[r.id], z = y && y[y.length - 1]; if (z && z.t > st) st = z.t; });
      xs.push({ t: st * 1000, to: 'set', lv: s.level, i: s.i, n: s.ids.length, href: s.level.toLowerCase() + '-practice/#start=resume', h: b(s.level + ' 练习做到一半', 'Unfinished ' + s.level + ' set'), p: b('做到第 ' + (s.i + 1) + ' / ' + s.ids.length + ' 题', 'Question ' + (s.i + 1) + ' of ' + s.ids.length) });
    });
    for (id in M) {
      var c = M[id] && M[id].current, m = /^n([1-5])-/.exec(id);
      if (c && c.start && m && Date.now() - c.start < 7 * 864e5) xs.push({ t: c.start, to: 'mock', lv: 'N' + m[1], href: 'n' + m[1] + '-mock-test/', h: b('N' + m[1] + ' 模拟题还没做完', 'Unfinished N' + m[1] + ' mock test'), p: b('答过的都还在', 'Your answers are kept') });
    }
    if (L && L.id) {
      var nx = L.done && L.nx, to = nx || L, no = num(to.id), ti = to.ti || {};
      xs.push({ t: L.t, to: nx ? 'next_lesson' : 'lesson', lv: L.lv, href: to.id + '/' + (!nx && L.k > 1 && L.h ? '#' + encodeURI(L.h) : ''), h: b('第 ' + no + ' 课 ' + '<span lang="ja">' + esc(ti.zh) + '</span>', 'Lesson ' + no + ': ' + esc(ti.en || ti.zh)),
        p: nx ? b('第 ' + num(L.id) + ' 课看完了，接着第 ' + no + ' 课', 'You finished lesson ' + num(L.id) + '; lesson ' + no + ' is next') : L.k ? b('第 ' + no + ' 课，上次看到第 ' + L.k + ' / ' + L.n + ' 个语法点', 'Lesson ' + no + ': you were at grammar point ' + L.k + ' of ' + L.n) : b('上次看到第 ' + no + ' 课', 'Lesson ' + no + ' was the last one you opened') });
    }
    xs.sort(function (p, q) { return q.t - p.t; });
    var pk = null; try { pk = localStorage.getItem('jp_sb_lv'); } catch (e) {}
    lv = LV.indexOf(pk) >= 0 ? pk : lv || (L && L.lv) || 'N5';
    return { xs: xs, lv: lv };
  }
  // A reader who has only opened lessons: one card above the introduction.
  function contHtml(xs) {
    return '<section class="hd-card hd-go"><h2>' + b('继续学习', 'Carry on') + '</h2><ul>' + xs.map(function (x, i) {
      return '<li>' + a(x.href, x.to, i ? '' : 'hd-first', '<span><b>' + x.h + '</b><small>' + x.p + '</small></span><i aria-hidden="true">' + (i ? '›' : b('继续', 'Go') + ' →') + '</i>') + '</li>';
    }).join('') + '</ul>' + '</section>';
  }
  // 今日学习: today's practice and today's review as two cards of one build (title, figures, one line,
  // button), then the level's lessons and its news to listen to. Everything follows the level.
  function todayHtml(S, R) {
    var lv = R.lv, lo = lv.toLowerCase(), set = R.xs.filter(function (x) { return x.to === 'set' && x.lv === lv; })[0], sz = (S.prefs || {}).size || 5, td = S.days[T.day()] || 0;
    var D = T.due(), P = T.plan(), Rm = P && T.left(P), all = D.w.length + D.g.length + D.q.length, due = P ? T.size(Rm) : all;
    var revOn = !set && td >= sz && due > 0;   // today's set is done and something is due: the review is next
    var fig = function (xs) { return '<p class="hd-n">' + xs.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</p>'; };
    var sub = function (z, e, cls) { return '<p class="hd-sub' + (cls || '') + '">' + b(z, e) + '</p>'; };
    var btn = function (href, to, on, z, e) { return a(href, to, 'hd-btn' + (on ? ' on' : ''), b(z, e) + ' →'); };
    var prac = '<section class="hd-card hd-task hd-prac"><h3>' + b('今日练习', 'Today’s practice') + '<i>' + lv + '</i></h3>' +
      (set ? fig([b('还剩 <b>' + (set.n - set.i) + '</b> / ' + set.n + ' 题', '<b>' + (set.n - set.i) + '</b> of ' + set.n + ' left')]) + sub('上次的一组没做完，答过的都还在', 'Your last set is unfinished; your answers are kept') + btn(set.href, 'set', 1, '继续练习', 'Continue')
        // #start=daily leaves an unfinished set alone, so its card shows it only when it is this level's. A minute a question, as on the practice page.
        : fig([b('<b>' + sz + '</b> 题', '<b>' + sz + '</b> question' + (sz === 1 ? '' : 's')), b('约 <b>' + sz + '</b> 分钟', 'about <b>' + sz + '</b> min')]) +
          (td ? sub('今天已做 ' + td + ' 题', td + ' answered today') : sub('一组题，每题都有解析', 'One set, every question explained')) +
          btn(lo + '-practice/#start=daily', 'daily', !revOn, td >= sz ? '再来一组' : '开始练习', td >= sz ? 'Another set' : 'Start practice')) + '</section>';
    var parts = function (w, g, q) {
      return fig([[q, '错题', 'mistake'], [w, '生词', 'word'], [g, '语法卡', 'card']].filter(function (x) { return x[0]; }).map(function (x) { return '<b>' + x[0] + '</b> ' + b(x[1], x[2] + (x[0] === 1 ? '' : 's')); }));
    };
    var about = function (w, g, q) { var m = T.mins(w, g, q); return sub('约 ' + m + ' 分钟', 'About ' + m + ' min'); };
    var rev = '<section class="hd-card hd-task hd-rev' + (due ? ' hd-due' : '') + '"><h3>' + b('今日复习', 'Today’s review') + '</h3>';
    if (P && due) rev += parts(Rm.w.length, Rm.g.length, T.qCount(Rm.q)) + about(Rm.w.length, Rm.g.length, T.qCount(Rm.q)) + btn('review/#go', 'review', revOn, '接着复习', 'Carry on');
    // done, and nothing more due / done, with more due since (the same two states as on /review/)
    else if (P && all) rev += sub('✓ 这一轮做完了，还有 ' + all + ' 项待复习', '✓ This round is done; ' + all + ' more to review', ' hd-ok') + btn('review/#go', 'review', 0, '再来一轮', 'Another round');
    else if (P) rev += sub('✓ 今天的做完了', '✓ Done for today', ' hd-ok') + btn('review/', 'review', 0, '看复习页', 'Open the review page');
    else if (all) {
      var w = Math.min(D.w.length, T.CAP.w), g = Math.min(D.g.length, T.CAP.g), q = Math.min(D.q.length, T.CAP.q);
      rev += parts(w, g, q) + about(w, g, q) + btn('review/#go', 'review', revOn, '开始复习', 'Start review');
    } else rev += sub('今天没有到期的。做错的题和存的词，到日子会出现在这里。', 'Nothing due today. Questions you miss and words you save come back here when they are due.') + btn('review/', 'review', 0, '看复习页', 'Open the review page');
    rev += '</section>';
    // title, figures and the line as one block, the button after it (phones set the review's side by side)
    var wrap = function (h) { var i = h.indexOf('<h3>'), j = h.lastIndexOf('<a '); return h.slice(0, i) + '<div class="hd-task-t">' + h.slice(i, j) + '</div>' + h.slice(j); };
    prac = wrap(prac); rev = wrap(rev);
    // The level's lessons (with the place the reader was at, when it is a lesson of this level) and its news
    // to listen to; a mock test left unfinished in the last week is a third entry.
    var les = R.xs.filter(function (x) { return /lesson/.test(x.to) && x.lv === lv; })[0], mk = R.xs.filter(function (x) { return x.to === 'mock' && x.lv === lv; })[0];
    var nav = [les ? { to: les.to, href: les.href, ic: 'lesson', h: b(lv + ' 语法课程', lv + ' grammar lessons'), p: les.p }
        : { to: 'lessons', href: lv + '/', ic: 'lesson', h: b(lv + ' 语法课程', lv + ' grammar lessons'), p: b('按顺序一课一课学，每课后面有练习', 'One lesson at a time, each with its own practice') },
      { to: 'news', href: lo + '-news-audio/', ic: 'news', h: b(lv + ' 新闻听力', lv + ' news to listen to'), p: b('先听，再看文字和翻译', 'Listen first, then read the text and translation') }];
    if (mk) nav.push({ to: 'mock', href: mk.href, ic: 'mock', h: mk.h, p: mk.p });
    return { tos: [set ? 'set' : 'daily'].concat(nav.map(function (x) { return x.to; })),
      h: '<section class="hd-today"><h2>' + b('今日学习', 'Today') + '</h2><div class="hd-two">' + prac + rev + '</div><div class="hd-nav">' + nav.map(function (x) {
        return a(x.href, x.to, 'hd-navc', ico(x.ic) + '<span><b>' + x.h + '</b><small>' + x.p + '</small></span><i aria-hidden="true">›</i>'); }).join('') + '</div></section>' };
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
    var stat = function (k, v, x) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd>' + (x ? '<small>' + x + '</small>' : '') + '</div>'; };
    return '<section class="hd-card hd-prog"><div class="hd-prog-h"><h2>' + b('学习进度', 'Progress') + '</h2>' + a('progress/#time', 'progress', 'hd-more', b('查看全部进度', 'All progress') + ' →') + '</div>' +
      '<div class="hd-prog-b"><dl class="hd-stats">' + (timed ? stat(b('近 7 天学习', 'Study, last 7 days'), dur(tsum, 1)) : '') +
      stat(b('近 7 天做题', 'Answers, last 7 days'), b('<b>' + sum + '</b> 题', '<b>' + sum + '</b>')) +
      stat(b('今日打卡', 'Today'), '<span class="hd-ck' + (today ? ' on' : '') + '">' + (today ? b('✓ 已打卡', '✓ Studied') : b('还没打卡', 'Not yet')) + '</span>',
        st > 1 ? b('连续 ' + st + ' 天', st + ' days in a row') : today ? '' : b('答一题或学一分钟就算', 'One question or one minute counts')) + '</dl>' +
      '<div class="hd-chart"><div class="hd-week">' + xs.map(function (x, i) {
        var v = timed ? x[2] : x[1], top = timed ? tmx : mx, tip = x[3] + (x[2] >= 30 ? ' · ' + mins(x[2]) + ' min' : '') + ' · ' + x[1] + ' Q';
        return '<span' + (i === 6 ? ' class="now"' : '') + ' title="' + tip + '"><small>' + (v ? (timed ? mins(v) : v) : '') + '</small><i style="height:' + (v ? Math.max(.25, v * 2.2 / top).toFixed(2) : 0) + 'rem"></i><em>' + b('日一二三四五六'.charAt(x[0]), 'SMTWTFS'.charAt(x[0])) + '</em></span>'; }).join('') + '</div>' +
      '<p class="hd-cap">' + (timed ? b('每天的学习时间（分钟）', 'Minutes of study a day') : b('每天做的题数', 'Answers a day')) + '</p></div></div>' +
      (timed && cats.length || today || st ? '<div class="hd-prog-f">' + (timed && cats.length ? '<ul class="hd-time">' + cats.slice(0, 5).map(function (n) {
        return '<li><span>' + b(TC[n][0], TC[n][1]) + '</span><i><u style="width:' + Math.max(3, Math.round(by[n] * 100 / by[cats[0]])) + '%"></u></i><em>' + dur(by[n]) + '</em></li>'; }).join('') + '</ul>' : '<span></span>') +
        (today || st ? '<button type="button" class="hd-btn" data-ckshare>' + b('分享打卡', 'Share') + '</button>' : '') + '</div>' : '') + '</section>';
  }
  var SL = null, slWait = null, slNew = false, KIND = { kotowaza: ['谚语', 'Proverb'], yoji: ['四字熟语', 'Four-character idiom'], kanyou: ['惯用表达', 'Set phrase'], hitokoto: ['一句话', 'A word for today'] };
  var SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  function slipLoad() { return slWait || (slWait = fetch('/quiz/slips.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { SL = d; }).catch(function () { slWait = null; })); }
  function slipToday() { var st = ls('jp_slip') || {}; return st.d === T.day() && st.id ? st.id : ''; }
  function slipHtml() {
    var id = slipToday(), x = id && SL && SL.filter(function (s) { return s[0] === id; })[0];
    if (id && !SL) slipLoad().then(function () { if (SL) render(); });
    var h = '<section class="hd-card hd-slip' + (x ? ' on' + (slNew ? ' new' : '') : '') + '"><div class="hd-slip-h"><h2>' + b('每日一签', 'Today’s slip') + '</h2>' + (x ? '<small>' + b(KIND[x[1]][0], KIND[x[1]][1]) + '</small>' : '') + '</div>';
    if (!x) return h + '<div class="hd-slip-0"><p class="hd-sub">' + b('每天抽一张小纸条：一句谚语、一个惯用表达，或者一句鼓励的话。', 'One paper slip a day: a proverb, a set phrase, or a line of encouragement.') + '</p>' +
      '<button type="button" class="hd-btn" data-slip="1">' + b('抽一张', 'Draw one') + '</button></div></section>';
    return h + '<div class="hd-slip-b"><p class="hd-slip-ja" lang="ja"><span>' + esc(x[2]) + '</span><button type="button" class="wa-btn" data-wa="' + esc(x[2]) + '" data-war="' + esc(x[3]) + '" data-wav="slip" aria-label="听读音 / Hear it">' + SPK + '</button></p>' +
      '<p class="hd-slip-r" lang="ja">' + esc(x[3]) + '</p><p class="hd-slip-m">' + b(esc(x[4]), esc(x[5])) + '</p>' + (x[6] ? '<p class="hd-slip-n">' + b(esc(x[6]), esc(x[7])) + '</p>' : '') + '</div>' +
      '<p class="hd-slip-f">' + b('明天再来抽下一张', 'Come back tomorrow for the next one') + '</p></section>';
  }
  function slipDraw() {
    slipLoad().then(function () {
      if (!SL || !SL.length || slipToday()) return render();
      var st = ls('jp_slip') || {}, seen = (st.seen || []).filter(function (id) { return SL.some(function (s) { return s[0] === id; }); });
      if (seen.length >= SL.length) seen = [];
      var left = SL.filter(function (s) { return seen.indexOf(s[0]) < 0; }), x = left[Math.floor(Math.random() * left.length)];
      seen.push(x[0]);
      try { localStorage.setItem('jp_slip', JSON.stringify({ d: T.day(), id: x[0], seen: seen })); } catch (e) {}
      slNew = true; render(); slNew = false;
      var at = el.querySelector('.hd-slip .wa-btn'); if (at) at.focus({ preventScroll: true });
      if (window.gaEvent) window.gaEvent('slip_draw', { id: x[0], k: x[1], n: seen.length });
    });
  }
  function render() {
    var S = T.state(), L = ls('jp_last_lesson'), W = S.words, has = Object.keys(S.answers).length > 0 || Object.keys(W).some(function (k) { return W[k] && W[k].t > 0; });
    document.documentElement.classList.toggle('has-dash', has);
    if (!has) document.documentElement.removeAttribute('data-hlv');
    if (!has && !(L && L.id)) { el.hidden = true; return; }
    var R = rows(S, L);
    // The lower half of the page shows this level only (build.js homeLvHtml, CSS by html[data-hlv]).
    if (has) document.documentElement.setAttribute('data-hlv', R.lv);
    var TD = has ? todayHtml(S, R) : null;
    if (!has) el.innerHTML = contHtml(R.xs.filter(function (x) { return /lesson/.test(x.to); }));
    else el.innerHTML = '<h1>' + b('今天学点什么？', 'What’s on for today?') + '</h1><div class="hd-grid">' + goalHtml(S) + TD.h + weekHtml(S) + slipHtml() + '</div>';
    el.hidden = false;
    links();
    if (!sent && T.ready()) { sent = true; if (window.gaEvent) window.gaEvent('home_dash', { full: has ? 1 : 0, rows: (TD ? TD.tos : R.xs.map(function (x) { return x.to; })).join(','), tm: el.querySelector('.hd-time') ? 1 : 0, slip: !has ? '' : slipToday() ? 1 : 0 }); }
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
  el.addEventListener('click', function (e) { var x = e.target.closest('[data-slip]'); if (x) { x.disabled = true; slipDraw(); } });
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
  addEventListener('storage', function (e) { if (/^jp_(quiz_v1|today|last_lesson|grammar_checks|time|slip)$/.test(e.key || '')) render(); });
  document.addEventListener('jp-time', render);   // the account brought another device's study time
  // The grammar cards due need the card index: after the page itself.
  addEventListener('load', function () { if (!el.hidden) T.load(el.getAttribute('data-ids'), el.getAttribute('data-index')).then(render); });
})();
