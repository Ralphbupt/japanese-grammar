
  // ─── Home ───
  function streak() {   // days made good (补签, today.js) count
    var n = 0, mk = S.mk || {}, d = new Date();
    if (!S.days[today()]) d.setDate(d.getDate() - 1);   // today not started yet doesn't break it
    for (;;) {
      var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      if (!S.days[k] && !mk[k]) return n;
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
  // The last two weeks before an exam (site/today.js works out its day, so nothing to set each time).
  var RUSH_DAYS = 14;
  function rushLine() {
    var lv = String(LEVEL || '').toLowerCase();
    if (!/^n[1-5]$/.test(lv)) return '';
    var ex = T.nextEx()[0], d = T.daysTo(ex), at = T.exDate(ex);
    if (d > RUSH_DAYS) return '';
    var base = EN ? '/' : '/zh/', b = [];
    b.push('<a class="q-btn" href="' + base + lv + '-mock-test/" data-rush="mock">' + t('限时模考', 'Timed mock test') + '</a>');
    if (ALL.some(isCk)) b.push('<a class="q-btn" href="' + base + lv + '-listening/" data-rush="listen">' + t('听力专练', 'Listening practice') + '</a>');
    var head = d === 0 ? t('今天就是 JLPT，加油！', 'JLPT is today — good luck!') : t('距离 ' + (at.getMonth() + 1) + ' 月 ' + at.getDate() + ' 日 JLPT 还有 ' + d + ' 天', d + (d === 1 ? ' day' : ' days') + ' to the JLPT on ' + at.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }));
    return '<div class="q-rush"><b>' + head + '</b>' + (d > 0 ? '<span class="q-rush-sub">' + t('考前：先把上面的错题清掉，再做一次限时模考、练练听力：', 'Before the exam: clear the reviews above, sit a timed mock, practise listening:') + '</span><div class="q-rush-b">' + b.join('') + '</div>' : '') + '</div>';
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
