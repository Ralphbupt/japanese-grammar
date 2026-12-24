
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
