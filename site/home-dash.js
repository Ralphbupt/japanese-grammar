/* Home page, for a reader who has studied here, in place of the introduction — three parts from top to
 * bottom (aileen's layout, 2026-12-18; since her home page request of 2026-12-25: 目标考试, 今日学习, 继续学习, 学习进度, then
 * 自主学习 #home-lv; two cards at the top, the rest without a frame):
 * 目标考试 (exam, countdown, how much of the level's question bank was tried), 今日学习 (the day's tasks as one
 * list in one card: 背单词, 背语法, 今日练习, 错题复习; then small entries: the level's lessons, its news to listen to,
 * what else was left unfinished) and 学习进度 (the last seven days, one wide card). Inline, right before the
 * hero, so it is there at first paint; everyone else (and a crawler) gets the page as it was.
 * What is due for review is part of these since 2026-12-24 (aileen, Phase 5.3.2; for a few hours before, one row 今日复习):
 * words in 背单词, grammar cards in 背语法, together with the new ones of the day and done in one go; missed questions in
 * 错题复习, there only while some are due. /review/ by itself still comes back to #today. The numbers: site/today.js,
 * study() and round(). A task is what a function in TASKS returns. One solid button in the list (todayHtml).
 * Everything in the list is of the level picked in the header (jp_sb_lv), which is its own thing beside the exam aimed at
 * (prefs.goal: setting it never changes the level) and the reader's own lists (生词本 …, always of all levels): aileen,
 * Phase 5.3.3, 2026-12-24. What is due of other levels is one folded line under the list (othersHtml), T.others().
 * Who gets it: anybody who has studied here, T.studied() (since Phase 5.3.1 also a reader of lessons alone). A reader
 * who has only looked into a lesson for less than a minute keeps the introduction, with one line above it.
 * jp_last_lesson = { id, t (ms), k, n: grammar point reached / all, h: its heading id, done, ti, nx: next lesson },
 * written by the lesson pages (LESSON_SEEN_JS, build.js), this browser only.
 * 目标考试: prefs.goal = { lv, ex: '2027-07' } in jp_quiz_v1 (so it follows the account); the level being
 * studied is the sidebar's (jp_sb_lv), else the one last practised. GA goal_set {lv, ex}.
 * 学习进度 shows the study time of the last seven days (jp_time, settings-modal.js) once a minute of it exists:
 * minutes a day and what they went on; before that, answers a day.
 * 今日一签 (aileen's idea in the pool: like drawing an omikuji slip) comes with 打卡 since 2026-12-27 (the owner: one
 * thing, not two): checking in, wherever, draws the day's slip and it stands under the stamps — a proverb, a four-character idiom, a set phrase or a line of
 * encouragement, with its reading, meaning and a note. This browser only: jp_slip = { d: day, id, seen: [ids] };
 * a slip does not come back until every one has been drawn. The slips (questions/slips/slips.json →
 * /quiz/slips.json, rows [id, kind, ja, reading, zh, en, note zh, note en]) are fetched once
 * 打卡 can be pressed. The speaker is the shared word-audio button (via slip). GA slip_draw {id, k, n}.
 * The page holds both languages: hrefs follow body.lang-en. GA home_dash {full, start, rows, tm, slip}, home_dash_go {to, lv}. */
(function () {
  var el = document.getElementById('home-dash'), T = window.jpToday;
  if (!el || !T) return;
  var LV = ['N5', 'N4', 'N3', 'N2', 'N1'], sent = false, picking = false, busy = false;
  function b(z, e) { return '<span class="lang-zh">' + z + '</span><span class="lang-en">' + e + '</span>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } }
  function a(href, to, cls, html) { return '<a' + (cls ? ' class="' + cls + '"' : '') + ' data-h="' + esc(href) + '" data-to="' + to + '" href="/' + esc(href) + '">' + html + '</a>'; }
  function lno(id) { return (/^lesson(\d+)/.exec(id) || [])[1] || ''; }
  // Lucide: book-open, languages, headphones, timer, refresh-cw, pen-line, check
  var IC = { lesson: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    news: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    mock: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
    review: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    practice: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
    ok: '<path d="M20 6 9 17l-5-5"/>',
    words: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>' };
  function ico(k, cls) { return '<svg class="' + (cls || 'hd-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; }

  // ─── The exam aimed at: the first Sunday of July or December ───
  var exDate = T.exDate, daysTo = T.daysTo, nextEx = T.nextEx;   // site/today.js: the study plan counts to the same day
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
      return h + '<h2>' + (g ? b('目标考试：你要考哪一级？', 'Your exam: which level are you taking?') : T.exam(S).st === 'over' ? b('上次的考试已结束，接下来要考哪一级？', 'That exam is over. Which level is next?') : b('要参加考试吗？选一个级别，这里会显示倒计时和备考进度', 'Taking the JLPT? Pick a level to see the days left and how far you are')) + '</h2><div class="hd-pick">' +
        LV.map(function (l) { return btn('glv', l, g && g.lv === l, l); }).join('') +
        (g ? '<hr>' + nextEx().map(function (k) { return btn('gex', k, g.ex === k, exName(k)); }).join('') + '<button type="button" class="hd-x" data-goff="1">' + b('不设目标', 'No exam') + '</button><button type="button" class="hd-x" data-gok="1">' + b('好了', 'Done') + '</button>' : '') + '</div></section>';
    }
    var A = aimAt(S, g.lv), n = A.days, d = A.at, m = d.getMonth() + 1, day = A.sure ? '' : '预计 ';
    return h + '<div class="hd-goal-t"><div><h2>' + b('目标考试', 'Your exam') + '</h2><p class="hd-ex"><strong><span class="hd-j">JLPT </span>' + g.lv + '</strong> <span>' + exName(g.ex) + '</span></p></div>' + '<p class="hd-cd">' + (n ? b('还有 <b>' + n + '</b> 天', '<b>' + n + '</b> day' + (n === 1 ? '' : 's') + ' to go') : b('就是今天，加油！', 'It is today. Good luck!')) + '</p><p class="hd-when"><span>' +
      b(day + m + ' 月 ' + d.getDate() + ' 日<span class="hd-j2">（周日）</span>', (A.sure ? '' : 'Expected ') + '<span class="hd-j">Sunday, </span>' + (m === 7 ? 'July ' : 'December ') + d.getDate()) + '</span>' +
      (g.ex === '2027-07' ? a('jlpt-july-2027/', 'exam', '', b('考试安排', 'Dates<span class="hd-j"> and times</span>')) : '') + '<button type="button" data-gedit="1">' + b('修改', 'Change') + '</button></p></div>' + prepHtml(S, g.lv) + (n ? castHtml(A) : '') + '</section>';
  }
  // ─── How far the exam's level is (aileen, B3, 2026-12-25) ───
  // Of the exam's level whatever level is being studied: its words and grammar points begun and, apart from that, the ones
  // known (words: 已掌握; cards: 已熟记, 21 days or more until the next look, as on /nX-cards/), then the study plan's forecast
  // in a sentence (T.aim(), the same as in the 学习计划 dialog). Never one percentage for "ready". The question bank's share is
  // under 学习进度.
  function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function aimAt(S, lv) { return T.aim(lv, null, { ids: T.keys(lv, render) }); }
  function prepHtml(S, lv) {
    var W = T.keys(lv, render), C = (T.cards() || {})[lv], w, x, n = 0, k = 0, h = '';
    var one = function (nm, en, have, know, all, kz, ke) {
      var v = have == null ? '<span class="hd-sk" role="status" aria-label="载入中 / Loading"></span>' : '<p><span>' + b('已学 <b>' + num(have) + '</b> / ' + num(all), '<b>' + num(have) + '</b> / ' + num(all)) + '</span><small>' + b(know ? kz + ' ' + num(know) : '', 'started' + (know ? ' · ' + num(know) + ' ' + ke : '')) + '</small>' + '</p>';
      return '<div><h3>' + b(lv + ' ' + nm, lv + ' ' + en) + '</h3>' + v + '<span class="hd-bar">' + (have ? '<i style="width:' + (have * 100 / all).toFixed(1) + '%">' + (know ? '<u style="width:' + (know * 100 / have).toFixed(1) + '%"></u>' : '') + '</i>' : '') + '</span></div>';
    };
    if (W !== 0 && WN[lv]) {
      if (W) { var all = 0; for (w in W) { all++; x = S.words[w]; if (jpWords.begun(x)) { n++; if (x.ok) k++; } } }
      h += one('单词', 'words', W ? n : null, k, all, '已掌握', 'known');
    }
    if (C || !T.failed()) {
      n = k = 0; (C || []).forEach(function (r) { x = S.cards[r[0]]; w = S.cards[r[0] + '|c']; if (x || w) n++; if (x && x.s === 'review' && x.ivl >= 21) k++; });
      h += one('语法', 'grammar', C ? n : null, k, (C || []).length, '已熟记', 'well known');
    }
    return h && '<div class="hd-prep">' + h + '</div>';
  }
  // 调整计划 stands there only while the plan asks for a change: too late for the exam or for the days wished before it, or new
  // ones paused with some left (B11); the plan itself is always one tap away at 今日学习.
  function castHtml(A) {
    var st = A.state, P = (A.plan || {}).paused || [], on = A.on || [], c = T.kinds(T.state()).c, low = on.filter(function (k) { return (A[k] || {}).short && A[k].need; }), G = T.goal(T.state()), z = '', e = '', z2 = '', e2 = '', dn = function (n) { return n + ' day' + (n === 1 ? '' : 's'); };
    var nz = { w: '单词', g: c ? '语法卡' : '语法点' }, u = { w: '个', g: c ? '张' : '个' }, ne = { w: 'words', g: c ? 'grammar cards' : 'grammar points' };
    var what = P.length && on.length ? nz[on[0]] : '新内容', wh = P.length && on.length ? ' the ' + ne[on[0]] : '';
    if (st === 'none') return '';
    if (st === 'loading') return T.keys(A.of) === 0 || T.failed() ? '<div class="hd-cast"><p>' + b('暂时无法预计完成时间', 'The finish date can’t be worked out right now') + '</p>' + '</div>' : '<div class="hd-cast"><p><span class="hd-sk"></span></p></div>';
    if (st === 'done') { z = '新内容已全部学完'; e = 'You have finished the new material'; z2 = '接下来可以集中复习和做模拟题'; e2 = 'From here on: reviews and mock tests'; }
    else if (st === 'paused') { z = '新内容学习已暂停'; e = 'New ones are paused'; z2 = '到期内容仍会安排复习'; e2 = 'what falls due still comes back'; }
    else if (st === 'unsure') { z = '今天暂时无法准确预计完成日期'; e = 'The finish date can’t be worked out exactly today'; }
    else {
      z = A.gap > 0 ? '预计考前 <b>' + A.gap + '</b> 天学完' + what : A.gap ? '预计考试后 <b>' + -A.gap + '</b> 天学完' + what : '预计考试当天学完' + what;
      e = 'You’ll finish' + wh + (A.gap > 0 ? ' <b>' + dn(A.gap) + '</b> before the exam' : A.gap ? ' <b>' + dn(-A.gap) + '</b> after the exam' : ' on the day of the exam');
      if (st !== 'ok' && low.length && st !== 'limit') {
        z2 = low.length > 1 ? '每天 ' + A.w.need + ' 个单词、' + A.g.need + ' ' + u.g + nz.g + '，即可' : '每天多学 ' + (A[low[0]].need - G[low[0]]) + ' ' + u[low[0]] + nz[low[0]] + '，即可';
        z2 += A.eff === 1 ? '在考前学完' : '提前 ' + A.eff + ' 天学完';
        e2 = (low.length > 1 ? A.w.need + ' words and ' + A.g.need + ' ' + ne.g + ' a day' : A[low[0]].need - G[low[0]] + ' more ' + (A[low[0]].need - G[low[0]] === 1 ? ne[low[0]].replace(/s$/, '') : ne[low[0]]) + ' a day') + (A.eff === 1 ? ' gets you there in time' : ' leaves ' + A.eff + ' days to review');
      } else if (st === 'limit') { z2 = '可以先学最需要的内容'; e2 = 'take what you need most first'; }
    }
    return '<div class="hd-cast" data-st="' + st + '"><p>' + b(z, e) + '</p>' + (z2 ? '<small>' + b(z2, e2) + '</small>' : '') + (/^(short|late|limit|paused)$/.test(st) ? planBtn(A.of) : '') + '</div>';
  }
  function planBtn(lv) { return '<button type="button" class="hd-adj" data-plan="' + lv + '">' + b('调整计划', 'Adjust<span class="hd-j"> the plan</span>') + '\u00a0→</button>'; }

  // What there is to go on with, the latest first.
  function rows(S, L) {
    var xs = [], A = S.answers, M = S.mock || {}, lt = 0, lv = null, id, x;
    for (id in A) { x = A[id] && A[id][A[id].length - 1]; if (x && x.t > lt && /^n[1-5]-/.test(id)) { lt = x.t; lv = 'N' + id.charAt(1); } }
    for (id in M) {
      var c = M[id] && M[id].current, m = /^n([1-5])-/.exec(id);
      if (c && c.start && m && Object.keys(c.answers || {}).length) xs.push({ t: Math.max(c.start, c.secStart || 0), to: 'mock', lv: 'N' + m[1], href: 'n' + m[1] + '-mock-test/', h: b('N' + m[1] + ' 模拟考试', 'N' + m[1] + ' mock test'), p: b('还没做完，答过的都还在', 'Not finished; your answers are kept') });
    }
    if (L && L.id) {
      var nx = L.done && L.nx, to = nx || L, no = lno(to.id), ti = to.ti || {};
      xs.push({ t: L.t, to: nx ? 'next_lesson' : 'lesson', lv: L.lv, href: to.id + '/' + (!nx && L.k > 1 && L.h ? '#' + encodeURI(L.h) : ''), h: b('第 ' + no + ' 课 ' + '<span lang="ja">' + esc(ti.zh) + '</span>', 'Lesson ' + no + ': ' + esc(ti.en || ti.zh)),
        p: nx ? b('第 ' + lno(L.id) + ' 课看完了，接着第 ' + no + ' 课', 'You finished lesson ' + lno(L.id) + '; lesson ' + no + ' is next') : L.k ? b('第 ' + no + ' 课，上次看到第 ' + L.k + ' / ' + L.n + ' 个语法点', 'Lesson ' + no + ': you were at grammar point ' + L.k + ' of ' + L.n) : b('上次看到第 ' + no + ' 课', 'Lesson ' + no + ' was the last one you opened') });
    }
    xs.sort(function (p, q) { return q.t - p.t; });
    var pk = null; try { pk = localStorage.getItem('jp_sb_lv'); } catch (e) {}
    lv = LV.indexOf(pk) >= 0 ? pk : lv || (L && L.lv) || 'N5';
    var sets = T.sets(), live = {}, k;
    for (k in sets) if (sets[k] && sets[k].ids && sets[k].i < sets[k].ids.length) live[k] = sets[k];
    return { xs: xs, lv: lv, sets: live };
  }
  // A reader who has only opened lessons: one card above the introduction.
  function contHtml(xs) {
    return '<section class="hd-card hd-go"><h2>' + b('继续学习', 'Carry on') + '</h2><ul>' + xs.map(function (x, i) {
      return '<li>' + a(x.href, x.to, i ? '' : 'hd-first', '<span><b>' + x.h + '</b><small>' + x.p + '</small></span><i aria-hidden="true">' + (i ? '›' : b('继续', 'Go') + ' →') + '</i>') + '</li>';
    }).join('') + '</ul>' + '</section>';
  }
  // ─── 今日学习: the day's tasks ───
  // A task: { k, ic, name, st: wait | fail | new (not begun) | open (begun) | done | none (nothing to do), t: when it
  // was last worked on (ms, open only), info: html, go: [href, GA to, zh, en], link: the same, light }.
  // 背单词 and 背语法 (aileen, Phase 5.3.2, 2026-12-24; until then one row 今日复习): what is due of them at the level
  // studied, wherever it was saved, and the new ones planned for today there, done in one go on the study page itself
  // (/n2-words/#today, /n2-cards/#today). The numbers: T.study(). How many are done is said only when this browser knows the
  // whole day (V.sure); else what is left. No "0 …" anywhere.
  function studyTask(k, V, x, nm) {   // nm = { z, zn, e, en1, en2 }: 个, 个单词 / 张语法卡, word(s)
    var N = function (n) { return '<b>' + n + '</b>'; }, P = function (z, e) { return ['<span class="hd-n">' + z + '</span>', '<span class="hd-n">' + e + '</span>']; };
    var en = function (n) { return n === 1 ? nm.e1 : nm.e; }, D = V.n, F = V.fresh, nd = V.nd, did = V.did, ps = [], newDone = !F && !V.pend, sure = V.sure;
    x.st = V.st; x.t = V.last; x.info = '';
    if (V.st === 'wait') return x;
    if (V.st === 'fail') { x.info = b('没有载入成功', 'Couldn’t load it'); return x; }
    if (V.st === 'none' && V.paused && !V.out) { x.info = b('<span class="hd-n">今日暂无待复习内容</span> · <span class="hd-n">仅复习</span>', '<span class="hd-n">Nothing due today</span> · <span class="hd-n">review only</span>'); return x; }
    if (V.st === 'none') { x.info = b(nm.outZ, nm.outE); x.link = nm.link; return x; }
    if (V.st === 'done') {
      if (sure && nd) ps.push(P('已复习 ' + N(nd) + ' ' + (did ? nm.z : nm.zn), N(nd) + (did ? '' : ' ' + en(nd)) + ' reviewed'));
      if (sure && did) ps.push(P((nd ? '新学 ' : '已新学 ') + N(did) + ' ' + (nd ? nm.z : nm.zn), N(did) + ' new ' + (nd ? 'learned' : en(did) + ' learned')));
      if (!ps.length) ps.push(P('今日' + nm.name + '学习已完成', 'Today’s ' + nm.nameE + ' done'));
    } else if (V.st === 'new') {
      if (D && V.paused) ps.push(P(N(D) + ' ' + nm.zn + '待复习', N(D) + ' ' + en(D) + ' to review'));
      else if (D) ps.push(P('复习 ' + N(D) + ' ' + (F ? nm.z : nm.zn), N(D) + (F ? '' : ' ' + en(D)) + ' to review'));
      if (F) ps.push(P('新学 ' + N(F) + ' ' + (D ? nm.z : nm.zn), N(F) + ' new' + (D ? '' : ' ' + en(F))));
    } else {
      // What is left of the reviews, then of the new ones; a part that is done is named only beside one that isn't.
      if (V.add) ps.push(P((sure && V.seen ? '已复习 ' + N(V.seen) + ' ' + nm.z + ' · ' : '') + '新增 ' + N(D) + ' ' + nm.z + '待复习', (sure && V.seen ? N(V.seen) + ' reviewed · ' : '') + N(D) + ' newly due'));
      else if (D && newDone && did) ps.push(P('新' + nm.nw + '已完成', 'New ' + nm.e + ' done'), P('还有 ' + N(D) + ' ' + nm.z + '待复习', N(D) + ' left to review'));
      else if (D) ps.push(sure && nd ? P('已复习 ' + N(nd) + ' / ' + V.all + ' ' + (F || V.pend ? nm.z : nm.zn), N(nd) + ' of ' + V.all + ' reviewed') : V.nd || !sure ? P('还需复习 ' + N(D) + ' ' + nm.z, N(D) + ' left to review') : P('复习 ' + N(D) + ' ' + nm.z, N(D) + ' to review'));
      else if ((nd || !sure) && F && !did) ps.push(P('复习已完成', 'Reviews done'));
      if (F) ps.push(sure && did ? P('已新学 ' + N(did) + ' / ' + (did + F) + ' ' + (D ? nm.z : nm.zn), N(did) + ' of ' + (did + F) + ' new' + (D ? '' : ' ' + nm.e)) : D ? P('新学 ' + N(F) + ' ' + nm.z, N(F) + ' new') : P('还有 ' + N(F) + ' ' + nm.nz, N(F) + ' new ' + en(F) + ' left'));
      else if (V.pend) ps.push(P('刚学的 ' + N(V.pend) + ' ' + nm.z + nm.again, N(V.pend) + ' just met, ' + nm.againE));
    }
    x.info = b(ps.map(function (p) { return p[0]; }).join(' · '), ps.map(function (p) { return p[1]; }).join(' · '));
    if (V.st === 'done') return x;
    var rev = D && newDone;
    x.go = [nm.href].concat(V.st === 'open' ? rev ? [k + '_rev', '继续复习', 'Continue'] : [k + '_go', '继续学习', 'Continue'] : rev ? [k + '_rev', '开始复习', 'Review'] : [k + '_new', '开始学习', 'Start']);
    x.due = D;
    return x;
  }
  // Which words are of this level (M.ids) is needed only when hardly any new ones are left: fetched then, once.
  var WN = JSON.parse(el.getAttribute('data-words') || '{}');
  function wordsTask(S, R) {
    var lv = R.lv, lo = lv.toLowerCase(), V = T.study('w', lv, { n: WN[lv] || 0, ids: T.keys(lv) || null }), x = { k: 'words', ic: 'words', name: b('背单词', 'Words') };
    if (V.need) T.keys(lv, render);
    return studyTask('words', V, x, { z: '个', zn: '个单词', nz: '个新词', nw: '词', e: 'words', e1: 'word', name: '单词', nameE: 'words are', again: '还没测', againE: 'to be recalled', outZ: '当前词库已学完', outE: 'You have started every ' + lv + ' word',
      link: [lo + '-words/?tab=list', 'word_list', '查看词库', 'Word list'], href: WN[lv] ? lo + '-words/#today' : T.href('w', '', lv) });   // a build without the word pages
  }
  function grammarTask(S, R) {
    var lv = R.lv, lo = lv.toLowerCase(), V = T.study('g', lv), c = V.unit, x = { k: 'grammar', ic: 'lesson', name: b('背语法', 'Grammar') };
    return studyTask('grammar', V, x, { z: c || '个', zn: c ? '张语法卡' : '个语法点', nz: c ? '张新卡' : '个新语法点', nw: c ? '卡' : '语法', e: c ? 'cards' : 'points', e1: c ? 'card' : 'point', name: '语法', nameE: 'grammar is', again: '还要再看一遍', againE: 'one more look to go',
      outZ: lv + ' 的语法都学过了', outE: 'You have started all of ' + lv + '’s grammar', link: [lo + '-cards/', 'cards', '查看进度', 'Progress'], href: lo + '-cards/#today' });
  }
  // 错题复习: only while missed questions are due. Before the bank's list is here, only if some may be.
  function wrongTask(S, P) {
    var lv = P.lv, R = T.round(['q'], lv), n = R.n, x = { k: 'wrong', ic: 'review', st: R.st, t: R.last, name: b('错题复习', 'Missed questions'), info: '' };
    if (R.st === 'wait' || R.st === 'fail') { if (!T.due(null, lv).q.length) return null; if (R.st === 'fail') x.info = b('没有载入成功', 'Couldn’t load it'); return x; }
    if (!n) return null;
    var q = n === 1 ? ' question' : ' questions';
    x.info = R.add ? b('新增 <b>' + n + '</b> 道错题待复习', '<b>' + n + '</b>' + q + ' newly due') : R.st === 'open' ? b('还有 <b>' + n + '</b> 道错题待复习', '<b>' + n + '</b>' + q + ' left to review') : b('<b>' + n + '</b> 道错题待复习', '<b>' + n + '</b>' + q + ' to review');
    x.go = [T.href('q', '', lv), 'wrong'].concat(R.st === 'open' ? ['继续复习', 'Continue'] : ['开始复习', 'Review']);
    return x;
  }
  // 今日练习: the set of the level's 综合练习 — the unfinished one there, else today's (prefs.dd, written by quiz.js when
  // one is finished: { d: day, N2: [questions, right] }), else a new one. That record travels with the account, but two
  // devices' numbers aren't added up: practised on another one today as well (jp_time) = done, without a number. A set
  // opened and not answered yet is not begun.
  function practiceTask(S, R) {
    var lv = R.lv, lo = lv.toLowerCase() + '-practice/', set = R.sets[lv + ':mix'] || R.sets[lv + ':old'], P = T.practice(S, lv, 'mix', set), n = P.n;
    var x = { k: 'practice', ic: 'practice', st: P.st, name: b('今日练习', 'Today’s practice') };
    if (P.st === 'open') { x.t = (set.u || set.t || 0) * 1000 + 999; x.info = b('已完成 <b>' + P.i + '</b> / ' + P.all + ' 题', '<b>' + P.i + '</b> of ' + P.all + ' done'); x.go = [lo + '#start=resume', 'set', '继续练习', 'Continue']; }
    else if (P.st === 'done') { x.info = P.other ? b('今日练习已完成', 'Today’s practice is done') : b('已完成 <b>' + n + '</b> 道题', '<b>' + n + '</b> question' + (n === 1 ? '' : 's') + ' done'); x.go = [lo + '#start=daily', 'daily', '再来一组', 'Another set']; }
    else { x.info = b('<b>' + P.all + '</b> 道综合练习题', '<b>' + P.all + '</b> mixed question' + (P.all === 1 ? '' : 's')); x.go = [lo + '#start=daily', 'daily', '开始练习', 'Start']; }
    return x;
  }
  var SETI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';
  var TASKS = [wordsTask, grammarTask, practiceTask, wrongTask];   // always in this order
  function taskHtml(x, on) {
    var done = x.st === 'done', info = x.st === 'wait' ? '<span class="hd-sk" role="status" aria-label="载入中 / Loading"></span>' : x.info;
    var act = x.st === 'wait' ? '<span class="hd-sk hd-sk-b"></span>' : x.st === 'fail' ? '<button type="button" class="hd-btn" data-retry>' + b('重试', 'Try again') + '</button>' :
      (done ? '<span class="hd-okay">' + ico('ok', 'hd-ck-i') + b('已完成', 'Done') + '</span>' : '') + (x.go ? a(x.go[0], x.go[1], done ? 'hd-again' : 'hd-btn' + (on ? ' on' : ''), b(x.go[2], x.go[3]) + (done ? '' : '<span class="hd-ar"> →</span>')) : '') + (x.link ? a(x.link[0], x.link[1], 'hd-again', b(x.link[2], x.link[3])) : '');
    return '<li class="hd-task" data-task="' + x.k + '" data-st="' + x.st + '"><h3>' + ico(x.ic) + '<span>' + x.name + '</span></h3><div class="hd-info">' + info + '</div>' + (act ? '<div class="hd-act">' + act + '</div>' : '') + '</li>';
  }
  // Due outside the level studied: one quiet line under the tasks, folded; opened, a line a level and one for what belongs
  // to no level that is known. Each leads to a run of that level's due items only (/review/#go&lv=n3), which leaves the
  // level picked, the exam and the tasks above as they are.
  var more = false;
  function whole(tx) { return tx.split(' · ').map(function (x) { return '<span class="hd-n">' + x + '</span>'; }).join(' · '); }   // a line breaks between two of them only
  function othersHtml(lv) {
    var xs = T.others(lv), n = xs.reduce(function (s, o) { return s + o.n; }, 0), un = xs.some(function (o) { return o.lv === T.NONE; });
    if (!n) return '';
    return '<div class="hd-oth"><button type="button" data-oth aria-expanded="' + more + '" aria-controls="hd-oth-l">' + (un ? b('其他待复习内容 · <b>' + n + '</b> 项', 'Also due for review · <b>' + n + '</b>') : b('其他级别还有 <b>' + n + '</b> 项待复习', '<b>' + n + '</b> more to review at other levels')) +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><ul id="hd-oth-l"' + (more ? '' : ' hidden') + '>' + xs.map(function (o) {
        var c = { w: o.w, g: o.g, q: o.q };
        return '<li data-olv="' + o.lv + '"><strong>' + (o.lv === T.NONE ? b('未分级收藏', 'No level') : o.lv) + '</strong><span>' + b(whole(T.say(c)), whole(T.say(c, true))) + '</span>' + a(T.href('', '', o.lv), 'other', '', b('去复习', 'Review') + '\u00a0→') + '</li>'; }).join('') + '</ul></div>';
  }
  // What was left unfinished elsewhere in this level, each named by where it was begun, and taken up there.
  function otherSets(sets, lv) {
    var nm = { vocabulary: ['词汇练习', 'vocabulary practice'], grammar: ['语法练习', 'grammar practice'], reading: ['阅读练习', 'reading practice'], listening: ['听力练习', 'listening practice'] }, out = [];
    Object.keys(sets).forEach(function (k) {
      var s = sets[k], p = k.split(':'), m = /^(lesson(\d+))(\.\d+)?$/.exec(p[1]);
      if (p[0] !== lv || !T.begun(s) || !(m || nm[p[1]])) return;
      out.push({ u: s.u || s.t, to: m ? 'lesson_set' : 'skill_set', ic: 'practice', href: lv.toLowerCase() + (m ? '-practice/#' + (m[3] ? 'ref=' : 'lesson=') + p[1] : '-' + p[1] + '/#start=resume'),
        h: m ? b('继续第 ' + lno(m[1]) + ' 课课后练习', 'Continue the lesson ' + lno(m[1]) + ' questions') : b('继续' + nm[p[1]][0], 'Continue ' + nm[p[1]][1]), p: b(lv + ' · 已完成 ' + s.i + ' / ' + s.ids.length + ' 题', lv + ' · ' + s.i + ' of ' + s.ids.length + ' done') });
    });
    return out;
  }
  // 继续学习 (aileen, B5 and B11, 2026-12-25): what was really begun in this level and not finished, the latest first — the grammar
  // course where the reader left it (their own record of this level only: jp_lessons, written by the lesson pages beside
  // jp_last_lesson), practice sets, mock tests. Two are shown, the rest behind 还有 N 项. The set of 综合练习 is not here:
  // it is 今日练习 above. Nothing begun = no such part, but for a new reader, who gets the way into the course (按课程学).
  function lessonAt(lv) { var M = ls('jp_lessons') || {}, L = ls('jp_last_lesson'); return M[lv] || (L && L.id && L.lv === lv ? L : null); }
  function pointAt(L) {   // the name of the grammar point the lesson was left at
    var a = ((T.cards() || {})[L.lv] || []).filter(function (a) { return a[1] === L.id + '#' + L.k; })[0], cut = function (x) { return esc(String(x).replace(/\s*[（(].*$/, '')); };
    return !L.k ? '' : a ? b('上次学到「<span lang="ja">' + cut(a[3]) + '</span>」', 'You were at <span lang="ja">' + cut(a[4]) + '</span>') : b('上次学到第 ' + L.k + ' / ' + L.n + ' 个语法点', 'You were at point ' + L.k + ' of ' + L.n);
  }
  // The lesson to go on with after one read to its end: the next one of the level that wasn't. Having read the last lesson
  // is not having read them all: the lessons left out are offered where every lesson read has been recorded (L.all; records from
  // before 2026-12-25 hold one lesson only: then nothing is claimed and nothing offered).
  function lessonAfter(L) {
    var A = L.ls || [], ds = L.ds || [], i = A.indexOf(L.id), un = function (x) { return ds.indexOf(x) < 0 && x !== L.id; }, nx = L.nx && un(L.nx.id) ? L.nx.id : A.slice(i + 1).filter(un)[0];
    if (!nx && L.nx && !A.length) nx = L.nx.id;
    if (nx) return { id: nx, ti: L.nx && L.nx.id === nx ? L.nx.ti : null };
    var left = L.all ? A.filter(un) : []; return left[0] ? { id: left[0], left: left.length } : null;
  }
  function courseRow(lv) {
    var L = lessonAt(lv); if (!L) return null;
    var to = L.done ? lessonAfter(L) : L, ti = to && to.ti, no = to && lno(to.id); if (!to) return null;
    return { t: L.t || 0, to: to === L ? 'lesson' : 'next_lesson', ic: 'lesson', href: to.id + '/' + (to === L && L.k > 1 && L.h ? '#' + encodeURI(L.h) : ''), h: b(lv + ' 语法课程 · 第 ' + no + ' 课', lv + ' grammar · Lesson ' + no),
      p: to === L ? pointAt(L) || (ti ? '<span lang="ja">' + b(esc(ti.zh), esc(ti.en || ti.zh)) + '</span>' : '') : to.left ? b('还有 ' + to.left + ' 课没看完', to.left + ' lesson' + (to.left === 1 ? '' : 's') + ' left to read') : b('第 ' + lno(L.id) + ' 课已看完，接着看' + (ti ? '「<span lang="ja">' + esc(ti.zh) + '</span>」' : '第 ' + no + ' 课'), 'Lesson ' + lno(L.id) + ' is done. Next: ' + (ti ? esc(ti.en || ti.zh) : 'lesson ' + no)), go: ['继续学习', 'Continue'] };
  }
  var rest = false;
  function goOnHtml(R, lv, fresh) {
    var c = courseRow(lv), xs = (c ? [c] : []).concat(otherSets(R.sets, lv).map(function (o) { return { t: (o.u || 0) * 1000, to: o.to, href: o.href, ic: o.ic, h: o.h, p: o.p, go: ['继续练习', 'Continue'] }; }),
      R.xs.filter(function (x) { return x.to === 'mock' && x.lv === lv; }).map(function (x) { return { t: x.t, to: 'mock', href: x.href, ic: 'mock', h: x.h, p: x.p, go: ['继续作答', 'Continue'] }; }));
    xs.sort(function (p, q) { return q.t - p.t; });
    var begun = xs.length, more = begun - 2;
    if (!begun && fresh) xs = [{ to: 'lessons', ic: 'lesson', href: lv + '/', h: b(lv + ' 语法课程', lv + ' grammar lessons'), p: b('按顺序一课一课学，每课后面有练习', 'One lesson at a time, each with its own practice'), go: ['查看课程', 'See the lessons'] }];
    if (!xs.length) return { tos: [], h: '' };
    return { tos: xs.map(function (x) { return x.to; }), h: '<section class="hd-cont"><h2>' + (begun ? b('继续学习', 'Carry on') : b('按课程学', 'Follow the lessons')) + '</h2><div class="hd-nav" id="hd-cont-l">' + xs.map(function (x, i) {
      return a(x.href, x.to, 'hd-navc' + (i > 1 ? ' hd-rest' + (rest ? '' : ' off') : ''), ico(x.ic) + '<span><b>' + x.h + '</b><small>' + x.p + '</small></span><i>' + b(x.go[0], x.go[1]) + '\u00a0→</i>'); }).join('') + '</div>' +
      (more > 0 ? '<button type="button" class="hd-more hd-restb" data-rest aria-expanded="' + rest + '" aria-controls="hd-cont-l">' + restTx(more) + '</button>' : '') + '</section>' };
  }
  function restTx(n) { return rest ? b('收起', 'Show fewer') : b('还有 ' + n + ' 项没做完', n + ' more not finished'); }
  // 打卡: pressed by the reader once something was studied today; a broken run can be made good; the next seal (today.js
  // stamp(), seals()). Under the day's tasks.
  var ckNew = false, seNew = '';
  // The reader's team (组队打卡, site/team.js), as this browser last heard: jp_team, asked again after five minutes.
  function teamNow() {
    if (!el.hasAttribute('data-team')) return {};
    try { var m = JSON.parse(localStorage.getItem('jp_team')) || {}; return m.d === T.stamp().week[6].d ? m : m.n ? { n: m.n, on: 0 } : {}; } catch (e) { return {}; }
  }
  function teamAsk() {
    var m; try { m = JSON.parse(localStorage.getItem('jp_team')); } catch (e) {}
    var d = T.stamp().week[6].d; if (!m || !el.hasAttribute('data-team') || !window.jpAccount || !window.jpAccount.email() || (m.d === d && Date.now() - m.at < 3e5)) return;
    window.jpAccount.call('GET', '/team?d=' + d).then(function (r) {
      var x = r.team; if (!x) { localStorage.removeItem('jp_team'); render(); return; }
      localStorage.setItem('jp_team', JSON.stringify({ name: x.name, on: x.members.filter(function (p) { return p.on && !p.me; }).length, n: x.members.length, run: x.run, nudges: r.nudges || [], cheers: r.cheers || [], d: d, at: Date.now() })); render();
    }).catch(function () {});
  }
  addEventListener('load', teamAsk);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) teamAsk(); });
  function stampHtml() {
    var x = T.stamp(), tm = teamNow(), tmOn = (tm.on || 0) + (x.st === 'on' ? 1 : 0), days = function (n) { return b('连续学习 <b>' + n + '</b> 天', '<b>' + n + '</b> day' + (n > 1 ? 's' : '') + ' in a row'); }, f = x.fix, nd = f && f.ds.length;
    var xs = T.seals(), got = xs.filter(function (s) { return s.got; }), rd = T.sealsReady(xs), next = xs.filter(function (s) { return !s.got; }).sort(function (p, q) { return q.now / q.need - p.now / p.need; })[0];
    // just pressed → one waiting to be pressed → got today → the next one
    var mine = got.filter(function (s) { return s.id === seNew; })[0], day = got.filter(function (s) { return new Date(s.got).toDateString() === new Date().toDateString(); }).sort(function (p, q) { return q.got - p.got; })[0];
    var sn = function (s) { return b(T.sealName(s), T.sealName(s, 1)); }, show = mine || rd[0] || day || next, wait = show && !show.got && show.have >= show.need;
    return '<div class="hd-stamp" data-st="' + x.st + '"><div class="hd-stamp-t"><h3>' + b('每日打卡', 'Daily check-in') + '</h3><p role="status">' +
      (x.st === 'on' ? b('今天打过卡了', 'Checked in today') + ' · ' + days(x.run) : x.st === 'can' ? b('今天学过了，打卡抽一签', 'You studied today: check in and draw your slip') : b('答一道题或学一分钟，就可以打卡抽签', 'One question or one minute of study, then check in and draw a slip')) + '</p></div>' + T.stampRow(x, ckNew) +
      '<div class="hd-stamp-a">' + (x.st === 'can' ? '<button type="button" class="hd-btn hd-stamp-b" data-stamp>' + b('打卡', 'Check in') + '</button>' : x.st === 'on' ? '<button type="button" class="hd-more hd-share" data-ckshare>' + b('分享', 'Share') + '</button>' : '') +
      (el.hasAttribute('data-team') ? a('team/', 'team', 'hd-more', (tm.n > 1 ? b('小队今天 ' + tmOn + ' / ' + tm.n + ' 人打卡', 'Team: ' + tmOn + ' of ' + tm.n + ' today') : b('组队打卡', 'Team up')) + ' →') : '') + '</div></div>' + slipHtml() +
      (tm.cheers && tm.cheers.length ? '<div class="hd-stamp-x"><p>' + b('<b>' + tm.cheers.map(esc).join('、') + '</b> 给你加油', '<b>' + tm.cheers.map(esc).join(', ') + '</b> ' + (tm.cheers.length > 1 ? 'cheer' : 'cheers') + ' you on') + '</p></div>' : '') +
      (tm.nudges && tm.nudges.length && x.st !== 'on' ? '<div class="hd-stamp-x"><p>' + b('<b>' + tm.nudges.map(esc).join('、') + '</b> 戳了你一下，等你今天打卡', '<b>' + tm.nudges.map(esc).join(', ') + '</b> nudged you: they are waiting for your check-in') + '</p></div>' : '') +
      (f ? '<div class="hd-stamp-x"><p>' + (x.st === 'none' ? b('漏了 ' + nd + ' 天。今天学一点，就能补签，连续天数不清零。', nd + (nd > 1 ? ' days' : ' day') + ' missed. Study a little today and you can make it good.') : b('漏了 ' + nd + ' 天，补签后是连续 <b>' + f.run + '</b> 天。本月还能补 ' + x.left + ' 次。', nd + (nd > 1 ? ' days' : ' day') + ' missed. Make it good for <b>' + f.run + '</b> days in a row. ' + x.left + ' left this month.')) + '</p>' +
        (x.st === 'none' ? '' : '<button type="button" class="hd-more hd-share" data-makeup>' + b('补签', 'Make it good') + '</button>') + '</div>' : '') +
      (show ? '<div class="hd-stamp-x hd-seal">' + T.sealMark(show, mine) + '<p role="status">' + (wait ? '<b>' + sn(show) + '</b>' + b('，可以盖章了', ': your seal is ready') + (rd.length > 1 ? b('（一共 ' + rd.length + ' 枚）', ' (' + rd.length + ' in all)') : '') : show.got ? b('今天盖的印章：', 'Today’s seal: ') + '<b>' + sn(show) + '</b>' + (rd.length ? b('，还有 ' + rd.length + ' 枚可以盖', ', ' + rd.length + ' more ready') : '') : b('下一枚印章：', 'Next seal: ') + sn(show) + b('，' + T.sealLeft(show), ', ' + T.sealLeft(show, 1))) + '</p>' +
        (rd.length ? '<button type="button" class="hd-btn hd-stamp-b" data-press>' + (wait ? b('盖章', 'Press it') : b('再盖一枚', 'Next one')) + '</button>' : a('progress/#seals', 'seals', 'hd-more', b('我的印章 ' + got.length + ' / ' + xs.length, 'Seals ' + got.length + ' / ' + xs.length) + ' →')) + '</div>' : '');
  }
  function todayHtml(S, R) {
    var lv = R.lv, xs = TASKS.map(function (f) { return f(S, R); }).filter(Boolean), on = null;
    // The one solid button: begun and not finished, the latest (the same moment = a due question met in the practice, so
    // the practice) → words or grammar with something due → the first one with anything to do. The order of the rows stays.
    xs.forEach(function (x) { if (x.st === 'open' && (!on || (x.t || 0) > (on.t || 0))) on = x; });
    if (!on) on = xs.filter(function (x) { return x.st === 'new' && x.due; })[0] || xs.filter(function (x) { return x.st === 'new'; })[0];
    // While a task isn't known yet, no button claims to be the one to press.
    if (on && on.st !== 'open' && xs.some(function (x) { return x.st === 'wait'; })) on = null;
    // Everything of today done (a row with nothing to do doesn't count against it, and alone isn't "done").
    var all = xs.every(function (x) { return x.st === 'done' || x.st === 'none'; }) && xs.some(function (x) { return x.st === 'done'; });
    var oth = othersHtml(lv);
    return { tos: xs.map(function (x) { return x.k + '_' + x.st; }).concat(oth ? ['others'] : []),
      h: '<section class="hd-today" id="today"><div class="hd-card"><div class="hd-th"><h2>' + b('今日学习', 'Today') + ' <small class="hd-lv">' + lv + '</small></h2><button type="button" class="hd-plan" data-plan="">' + SETI + b('学习计划', 'Study plan') + '</button></div>' + (all ? '<p class="hd-all" role="status">' + b('今天的学习都完成了，明天继续。', 'All done for today. See you tomorrow.') + '</p>' : '') + '<ul class="hd-tasks">' + xs.map(function (x) { return taskHtml(x, x === on); }).join('') + '</ul>' + oth + (T.studied(S) ? stampHtml() : '') + '</div></section>' };
  }
  // Study time (settings-modal.js keeps it in jp_time; read here because this runs before that script):
  // every device's seconds of the last seven days, by day and by activity. Names as in jpTime.CATS.
  var TC = { lesson: ['语法课', 'Lessons'], quiz: ['做题', 'Practice'], mock: ['模拟考试', 'Mock tests'], words: ['单词', 'Words'], review: ['复习', 'Review'], listen: ['听力', 'Listening'], read: ['阅读', 'Reading'], speak: ['口语', 'Speaking'], write: ['写作', 'Writing'] };
  function mins(s) { return Math.max(1, Math.round(s / 60)); }
  function dur(s, bold) {
    var m = mins(s), h = Math.floor(m / 60), B = function (n) { return bold ? '<b>' + n + '</b>' : n; }; m -= h * 60;
    return h ? b(B(h) + ' 小时' + (m ? ' ' + B(m) + ' 分' : ''), B(h) + ' h' + (m ? ' ' + B(m) + ' min' : '')) : b(B(m) + ' 分钟', B(m) + ' min');
  }
  // How much of the level's question bank has been tried: coverage, not how ready the reader is, and named so.
  function bankHtml(lv) {
    var c = T.count(lv); if (!c || !c[0]) return '';
    return '<div class="hd-bank"><span>' + b(lv + ' 题库做过 <b>' + num(c[0]) + '</b> / ' + num(c[1]) + ' 题', '<b>' + num(c[0]) + '</b> of ' + num(c[1]) + ' ' + lv + ' questions tried') + '</span><small>' + b('做过就算，不分对错', 'right or wrong') + '</small></div>';
  }
  function weekHtml(S, lv) {
    var D = S.days, xs = [], sum = 0, mx = 1, st = 0, i, d, k, key = function (x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); };
    var tm = ls('jp_time') || {}, devs = [tm.d || {}], tsum = 0, tmx = 1, j, c, t;
    for (k in (tm.o || {})) devs.push(tm.o[k] || {});
    for (i = 6; i >= 0; i--) {
      d = new Date(); d.setDate(d.getDate() - i); k = D[key(d)] || 0; t = 0;
      for (j = 0; j < devs.length; j++) { c = devs[j][key(d)] || {}; for (var n in c) if (TC[n]) t += +c[n] || 0; }
      xs.push([d.getDay(), k, t, (d.getMonth() + 1) + '-' + d.getDate()]); sum += k; mx = Math.max(mx, k); tsum += t; tmx = Math.max(tmx, t);
    }
    // a day counts once a question was answered or a minute was studied (as jpTime does); 打卡 is pressed: stampHtml()
    var ck = function (x) { var s = 0, j, c, n; for (j = 0; j < devs.length; j++) { c = devs[j][key(x)] || {}; for (n in c) s += +c[n] || 0; } return D[key(x)] > 0 || s >= 60; }, today = ck(new Date());
    st = T.stamp(S).run;   // days made good count
    var timed = tsum >= 60;   // a minute of study recorded: the bars show time, not answers
    // Three or four figures, every level together; what the time went on and the months are on /progress/ (aileen, B6, 2026-12-25)
    var stat = function (k, v, x) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd>' + (x ? '<small>' + x + '</small>' : '') + '</div>'; };
    var n7 = 0, td = xs[6][2]; for (i = 0; i < 7; i++) { d = new Date(); d.setDate(d.getDate() - i); if (ck(d)) n7++; }
    var head = '<section class="hd-card hd-prog"' + (timed ? ' data-tm' : '') + '><div class="hd-prog-h"><h2>' + b('学习进度', 'Progress') + (n7 ? ' <small>' + b('所有级别', 'all levels') + '</small>' : '') + '</h2>' + a('progress/#time', 'progress', 'hd-more', b('查看全部进度', 'All progress') + ' →') + '</div>';
    if (!n7) return head + '<p class="hd-sub hd-prog-0">' + b('最近 7 天还没有学习记录。学一分钟或答一道题，这里就会开始记录。', 'Nothing in the last 7 days. One minute of study or one question starts the record.') + '</p>' + bankHtml(lv) + '</section>';
    return head + '<div class="hd-prog-b"><dl class="hd-stats">' +
      (st ? stat(b('连续学习', 'In a row'), b('<b>' + st + '</b> 天', '<b>' + st + '</b> day' + (st > 1 ? 's' : '')), today ? b('今天已学习', 'Today is counted') : b('今天还没学', 'Not yet today'))
        : stat(b('近 7 天', 'Last 7 days'), b('学了 <b>' + n7 + '</b> 天', '<b>' + n7 + '</b> day' + (n7 > 1 ? 's' : '')), b('今天还没学', 'Not yet today'))) +
      (timed && td ? stat(b('今日学习时间', 'Time today'), td >= 60 ? dur(td, 1) : '<span class="hd-ck">' + b('不到 1 分', 'Under 1 min') + '</span>') : '') + (timed ? stat(b('近 7 天学习时间', 'Time, 7 days'), dur(tsum, 1)) : '') +
      (sum ? stat(b('近 7 天答题', 'Answers, 7 days'), b('<b>' + num(sum) + '</b> 题', '<b>' + num(sum) + '</b>'), xs[6][1] ? b('今天 ' + xs[6][1] + ' 题', xs[6][1] + ' today') : '') : '') + '</dl>' +
      '<div class="hd-chart"><div class="hd-week">' + xs.map(function (x, i) {
        var v = timed ? x[2] : x[1], top = timed ? tmx : mx, tip = x[3] + (x[2] >= 30 ? ' · ' + mins(x[2]) + ' min' : '') + ' · ' + x[1] + ' Q';
        return '<span' + (i === 6 ? ' class="now"' : '') + ' title="' + tip + '"><small>' + (v ? (timed ? mins(v) : v) : '') + '</small><i style="height:' + (v ? Math.max(.2, v * 1.6 / top).toFixed(2) : 0) + 'rem"></i><em>' + b('日一二三四五六'.charAt(x[0]), 'SMTWTFS'.charAt(x[0])) + '</em></span>'; }).join('') + '</div>' +
      '<p class="hd-cap">' + (timed ? b('每天学习的分钟数', 'Minutes a day') : b('每天答的题数', 'Answers a day')) + '</p></div></div>' +
      '<div class="hd-prog-f">' + (bankHtml(lv) || '<span></span>') + '<button type="button" class="hd-more hd-share" data-ckshare>' + b('分享学习记录', 'Share') + '</button></div></section>';
  }
  var SL = null, slWait = null, slFresh = false, KIND = { kotowaza: ['谚语', 'Proverb'], yoji: ['四字熟语', 'Four-character idiom'], kanyou: ['惯用表达', 'Set phrase'], hitokoto: ['一句话', 'A word for today'] };
  var SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  function slipLoad() { return slWait || (slWait = fetch('/quiz/slips.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { SL = d; }).catch(function () { slWait = null; })); }
  function slipToday() { var st = ls('jp_slip') || {}; return st.d === T.day() && st.id ? st.id : ''; }
  // Checked in and no slip yet: draw one. The list is fetched as soon as 打卡 can be pressed, so the slip comes with the stamp.
  function slipDraw() {
    var st = T.stamp().st; slFresh = false; if (st === 'none' && !slipToday()) return;
    if (!SL) { slipLoad().then(function () { if (SL && T.stamp().st === 'on') render(); }); return; }
    if (st !== 'on' || !SL.length || slipToday()) return;
    var kept = ls('jp_slip') || {}, seen = (kept.seen || []).filter(function (id) { return SL.some(function (s) { return s[0] === id; }); });
    if (seen.length >= SL.length) seen = [];
    var left = SL.filter(function (s) { return seen.indexOf(s[0]) < 0; }), x = left[Math.floor(Math.random() * left.length)];
    seen.push(x[0]);
    try { localStorage.setItem('jp_slip', JSON.stringify({ d: T.day(), id: x[0], seen: seen })); } catch (e) {}
    slFresh = true;
    if (window.gaEvent) window.gaEvent('slip_draw', { id: x[0], k: x[1], n: seen.length });
  }
  function slipHtml() {
    var id = slipToday(), x = id && SL && SL.filter(function (s) { return s[0] === id; })[0]; if (!x) return '';
    return '<div class="hd-slip on' + (slFresh ? ' new' : '') + '"><p class="hd-slip-k">' + b('今日一签', 'Today’s slip') + ' · ' + b(KIND[x[1]][0], KIND[x[1]][1]) + '</p>' +
      '<p class="hd-slip-ja" lang="ja"><span>' + esc(x[2]) + '</span><button type="button" class="wa-btn" data-wa="' + esc(x[2]) + '" data-war="' + esc(x[3]) + '" data-wav="slip" aria-label="听读音 / Hear it">' + SPK + '</button></p>' +
      '<p class="hd-slip-r" lang="ja">' + esc(x[3]) + '</p><p class="hd-slip-m">' + b(esc(x[4]), esc(x[5])) + '</p>' + (x[6] ? '<p class="hd-slip-n">' + b(esc(x[6]), esc(x[7])) + '</p>' : '') + '</div>';
  }
  // A new reader who has picked a level in the introduction (jp_start, this browser; HOME_PICK_JS in build.js): the same
  // tasks as everyone's, no figures of nothing. With the first thing studied it is the page above, by itself (B7, aileen).
  function startHtml(S, lv, TD, CO) {
    return '<h1 tabindex="-1">' + b('今天学点什么？', 'What’s on for today?') + '</h1><p class="hd-first">' + b('从 ' + lv + ' 开始。先做哪一项都可以，每天学多少在「学习计划」里改。', 'Starting with ' + lv + '. Begin with any of these; the study plan sets how much a day.') +
      ' <button type="button" data-restart>' + b('重新选级别', 'Pick another level') + '</button></p>' + (lv === 'N5' ? '<p class="hd-first">' + b('还不认识假名？', 'Can’t read kana yet? ') + a('lesson00/', 'kana', '', b('先看五十音图', 'Start with the kana chart') + ' →') + '</p>' : '') +
      '<div class="hd-grid">' + goalHtml(S) + TD.h + CO.h + '</div>' + storyHtml(lv);
  }
  // The year's recap (/2026/, site/recap.js): from December 31 to January 10, for a reader with a day of 2026 in the record.
  function yearHtml(S) {
    var d = T.day(), k, has = false; if (d < '2026-12-31' || d > '2027-01-10') return '';
    for (k in S.days || {}) if (k.slice(0, 5) === '2026-' && S.days[k] > 0) has = true;
    for (k in S.words || {}) has = true;
    return has ? '<p class="hd-year">' + a('2026/', 'year', '', '<b>' + b('我的 2026 日语小结', 'My Japanese, 2026') + '</b><span><i>' + b('你的「今年の漢字」是哪个？', 'Which kanji was your year?') + '</i> →</span>') + '</p>' : '';
  }
  // Today's story of 每日日语, above the tasks and in the introduction (#home-story); the same markup as storyCard in build/read/life.js.
  // The days are in the page (#home-story-data); Tokyo's date, as on the stories' pages.
  var SD = null; try { SD = JSON.parse(document.getElementById('home-story-data').textContent); } catch (e) {}
  function storyHtml(lv) {
    var n = new Date(Date.now() + 324e5).toISOString().slice(0, 10), d = Object.keys(SD || {}).filter(function (k) { return k <= n; }).sort().pop(), x = d && SD[d][lv]; if (!x) return '';
    var was = (ls('jp_articles') || {})[x[0]], s = Math.round(x[5]), h = lv.toLowerCase() + '-news/', zh = /^zh/.test(document.documentElement.lang);
    return '<a class="hs' + (was ? ' hs-done' : '') + '" data-h="' + h + '" data-slv="' + lv + '" href="' + (zh ? '/zh/' : '/') + h + '">' + (x[4] ? '<img src="' + x[4] + '" alt="" width="165" height="110">' : '') + '<span class="hs-t"><small>' + b('今天的故事', 'Today’s story') + ' · ' + lv + (was ? ' · ' + b('学过', 'done') : '') + '</small><b lang="ja">' + x[1] + '</b><span>' + esc(x[2]) + '</span></span>' +
      (s ? '<span class="hs-p"><i></i>' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + '</span>' : '') + '</a>';
  }
  window.jpStory = function () { var p = document.getElementById('home-story'), v = localStorage.getItem('jp_sb_lv'), h; if (p && (h = storyHtml(LV.indexOf(v) >= 0 ? v : 'N5')) && h !== p.jpH) p.innerHTML = p.jpH = h; };
  document.addEventListener('click', function (e) { var x = e.target.closest && e.target.closest('a.hs'); if (x && window.gaEvent) window.gaEvent('home_story', { lv: x.getAttribute('data-slv') || 'N5', at: x.closest('#home-dash') ? 'tasks' : 'intro', read: x.classList.contains('hs-done') ? 1 : 0 }); });
  function render() {
    var foc = document.activeElement, was = foc && el.contains(foc) && foc.hasAttribute('data-retry') ? '[data-retry]' : foc && el.contains(foc) && foc.hasAttribute('data-oth') ? '[data-oth]' : foc && el.contains(foc) && foc.hasAttribute('data-plan') ? '[data-plan="' + foc.getAttribute('data-plan') + '"]' : '';
    var S = T.state(), L = ls('jp_last_lesson'), done = T.studied(S), start = !done && LV.indexOf(localStorage.getItem('jp_start')) >= 0, has = done || start;
    document.documentElement.classList.toggle('has-dash', has);
    if (!has) document.documentElement.removeAttribute('data-hlv');
    if (!has) window.jpStory();
    if (!has && !(L && L.id)) { el.hidden = true; return; }
    var R = rows(S, L);
    // The lower half of the page shows this level only (build.js homeLvHtml, CSS by html[data-hlv]).
    if (has) document.documentElement.setAttribute('data-hlv', R.lv);
    if (done) slipDraw();
    var TD = has ? todayHtml(S, R) : null, CO = has ? goOnHtml(R, R.lv, start) : null;
    if (!has) el.innerHTML = contHtml(R.xs.filter(function (x) { return /lesson/.test(x.to); }));
    else if (start) el.innerHTML = startHtml(S, R.lv, TD, CO);
    else el.innerHTML = yearHtml(S) + '<h1>' + b('今天学点什么？', 'What’s on for today?') + '</h1>' + storyHtml(R.lv) + '<div class="hd-grid">' + goalHtml(S) + TD.h + CO.h + weekHtml(S, R.lv) + '</div>';
    el.hidden = false;
    links();
    if (was && (was = el.querySelector(was))) was.focus({ preventScroll: true });
    if (has && !(T.ready() && T.cards()) && !busy && !T.failed()) load();   // the first due thing came later: from the account, from another tab
    if (!sent && T.ready() && (!has || T.cards())) { sent = true; if (window.gaEvent) window.gaEvent('home_dash', { full: done ? 1 : 0, start: start ? 1 : 0, rows: (TD ? TD.tos.concat(CO.tos) : R.xs.map(function (x) { return x.to; })).join(','), tm: done && el.querySelector('.hd-prog[data-tm]') ? 1 : 0, slip: !done ? '' : slipToday() ? 1 : 0 }); }
  }
  function on(f) { document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#home-dash')) f(e); }); }
  function links() {
    var dir = document.body.classList.contains('lang-en') ? '/' : '/zh/';
    document.querySelectorAll('#home-dash a[data-h]').forEach(function (x) { x.setAttribute('href', dir + x.getAttribute('data-h')); });
  }
  render();
  // Signed in: sync.js brings the account's latest copy here, as on a practice page.
  if ((ls('jp_acct') || {}).token) window.jpQuizState = { get: T.state, set: function (s) { T.put(s); render(); } };
  new MutationObserver(links).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  el.addEventListener('click', function (e) {
    if (e.target.closest('[data-retry]')) { load(); render(); if (window.gaEvent) window.gaEvent('home_today', { op: 'retry' }); }
  });
  // 学习计划: the dialog of site/plan.js, for the level the tasks are of.
  el.addEventListener('click', function (e) {
    var x = e.target.closest('[data-plan]'), of = x && x.getAttribute('data-plan'); if (x) T.openPlan({ lv: of || el.querySelector('.hd-lv').textContent, en: document.body.classList.contains('lang-en'), index: el.getAttribute('data-index'), from: of ? 'home_exam' : 'home', exam: askExam, focus: '#home-dash [data-plan="' + of + '"]', done: render });
  });
  el.addEventListener('click', function (e) {
    var x = e.target.closest('[data-oth]'); if (!x) return;
    more = !more; x.setAttribute('aria-expanded', more); el.querySelector('#hd-oth-l').hidden = !more;
    if (window.gaEvent) window.gaEvent('home_today', { op: more ? 'others_open' : 'others_close' });
  });
  el.addEventListener('click', function (e) {
    var x = e.target.closest('[data-rest]'), l; if (!x) return;
    rest = !rest; l = el.querySelectorAll('.hd-rest'); [].forEach.call(l, function (r) { r.classList.toggle('off', !rest); });
    x.setAttribute('aria-expanded', rest); x.innerHTML = restTx(l.length);
    if (window.gaEvent) window.gaEvent('home_today', { op: rest ? 'rest_open' : 'rest_close' });
  });
  on(function (e) {
    var p = e.target.closest('[data-stamp]'), m = e.target.closest('[data-makeup]'); if (!p && !m || !(p ? T.press('home') : T.makeup('home'))) return;
    ckNew = !!p; render(); ckNew = false;
    var f = el.querySelector('.hd-stamp [data-ckshare], .hd-stamp [data-stamp]'); if (f) f.focus({ preventScroll: true });
  });
  on(function (e) {
    if (!e.target.closest('[data-press]')) return;
    seNew = T.award('', 'home'); render(); seNew = '';
    var f = el.querySelector('.hd-seal button, .hd-seal a'); if (f) f.focus({ preventScroll: true });
  });
  on(function (e) { var b = e.target.closest('[data-ckshare]'); if (b && window.jpTime) window.jpTime.share('week', 'home', b); });
  on(function (e) {
    var x = e.target.closest('a[data-to]');
    if (x && window.gaEvent) window.gaEvent('home_dash_go', { to: x.getAttribute('data-to'), lv: x.getAttribute('data-to') === 'level' ? x.textContent : x.getAttribute('data-to') === 'other' ? x.parentNode.getAttribute('data-olv').replace('-', 'none') : '' });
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
  // The study plan's 设置考试目标 (from another page: /#goal): the card opened for a choice, in sight.
  function askExam() { picking = true; render(); var c = el.querySelector('.hd-goal'), f = c && c.querySelector('button'); if (!c || el.hidden) return; c.scrollIntoView({ block: 'center' }); if (f) f.focus({ preventScroll: true }); }
  if (location.hash === '#goal') { history.replaceState(history.state, '', location.pathname + location.search); setTimeout(askExam, 0); }
  addEventListener('jp-start', function () { sent = false; render(); scrollTo(0, 0); var h = el.querySelector('h1'); if (h) h.focus({ preventScroll: true }); });
  el.addEventListener('click', function (e) {
    if (!e.target.closest('[data-restart]')) return;
    localStorage.removeItem('jp_start'); render(); scrollTo(0, 0);
    var p = document.querySelector('.pick-lv'); if (p) p.focus({ preventScroll: true });
    if (window.gaEvent) window.gaEvent('home_pick', { level: 'again' });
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
  // Back on this page, on this tab, another day, the account's copy, another tab: the numbers are read again.
  T.watch(function (why) { if (why !== 'show' || !el.hidden) render(); });
  addEventListener('storage', function (e) { if (/^jp_(last_lesson|lessons|time|slip|articles)$/.test(e.key || '')) render(); });
  document.addEventListener('jp-time', render);   // the account brought another device's study time
  // What is due, and which grammar cards there are, needs two small files (site/today.js); render() asks for them.
  function load() { busy = true; var on = function () { busy = false; render(); }; T.load(el.getAttribute('data-ids'), el.getAttribute('data-index')).then(on, on); }
})();
