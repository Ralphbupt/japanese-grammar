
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
      if (best) h += '<p>' + t('最好成绩 ', 'Best: ') + (function (b) { return t('大概 ', 'about ') + b.lo + t('～', '–') + b.hi + ' / ' + b.max; })(T.band(best.score, 0)) + '</p>';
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
