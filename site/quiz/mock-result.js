  function submitMock() {
    var st = mstate(M.set.id), c = st.current;
    app.innerHTML = '<p class="q-muted">' + t('判分中…', 'Scoring…') + '</p>';
    fetch(M.set.key).then(function (r) { return r.json(); }).then(function (key) {
      var att = { mode: c.mode, start: c.start, end: Date.now(), used: c.used.reduce(function (x, y) { return x + y; }, 0), usedBy: c.used, answers: c.answers, flags: [] };
      if (c.informal) att.flags.push('informal');
      if (c.mode !== 'full') att.flags.push('partial');
      if (c.retake) att.flags.push('retake');
      scoreAttempt(att, key);
      st.attempts.push(att); st.current = null; save();
      track('mock_submit', { set: M.set.id, mode: c.mode, score: att.score.map(function (x) { return x.score; }).join('/'), minutes: Math.round(att.used / 60000), flags: att.flags.join(',') });
      mockResult(M.set, att, key);
    }).catch(loadFail);
  }
  // Each scored part = share of its questions right × its maximum. The real
  // test is equated (IRT), so this is only an estimate, shown as a range (T.band in today.js).
  function scoreAttempt(att, key) {
    var right = 0, all = 0;
    var c = mstate(M.set.id).current || { secs: att.mode === 'full' ? realSecs(M.test) : [+att.mode] };
    var taken = [];
    c.secs.forEach(function (i) { taken = taken.concat(secIds(M.test.sections[i])); });
    // Each scored part is a set of question types (N3/N2 split language
    // knowledge and reading across the sittings); only sittings taken count.
    att.score = M.test.scoring.map(function (p) {
      var ids = taken.filter(function (id) { return p.types.indexOf(Q[id].type) >= 0; });
      var ok = ids.filter(function (id) { var a = att.answers[id]; return a && a.c === key.questions[id].answer; }).length;
      right += ok; all += ids.length;
      return { key: p.key, ok: ok, n: ids.length, score: ids.length ? Math.round(ok / ids.length * p.max) : 0, max: p.max, min: p.min };
    });
    att.total = right; att.n = all;
  }

  function mockResult(set, att, key) {
    view(false);
    var go = function (test) {
      var h = '<div class="q-top"><button class="q-link" data-act="m-list">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card q-result">';
      h += '<h2>' + setName(set) + t(' · 结果', ' · results') + (att.flags.length ? ' <small class="q-tag">' + att.flags.map(flagName).join('、') + '</small>' : '') + '</h2>';
      var sum = 0, B = T.band(att.score, test.pass), to = t('～', '–');
      att.score.forEach(function (x, i) {
        if (!x.n && att.mode !== 'full') return;   // a part this sitting doesn't cover
        var p = test.scoring.filter(function (s) { return s.key === x.key; })[0];
        sum += x.score;
        h += '<div class="q-scoreline"><span>' + esc(p.ja) + '<br><small class="q-muted">' + esc(bi(p)) + '</small></span><b>' + (att.mode === 'full' ? B.parts[i].lo + to + B.parts[i].hi + '<small>/' + x.max + '</small>' : x.ok + '<small>/' + x.n + '</small>') + '</b>' +
          (att.mode === 'full' ? { pass: '<span class="q-v-ok">✓ ' + t('过了 ' + x.min + ' 分单科线', 'above the ' + x.min + ' minimum'), no: '<span class="q-v-bad">✗ ' + t('还不到单科线 ' + x.min + ' 分', 'below the ' + x.min + ' minimum'), near: '<span>' + t('在单科线 ' + x.min + ' 分附近', 'close to the ' + x.min + ' minimum') }[B.parts[i].v] + '</span>' : '<span class="q-muted">' + t('答对 ', '') + Math.round(x.ok / x.n * 100) + '%' + t('（只做了这一部分，不换算成 ' + x.max + ' 分）', ' right (one part only, not scaled to ' + x.max + ')') + '</span>') + '</div>';
      });
      // With a listening sitting the estimate covers every part: pass or not.
      var hasL = att.score.some(function (x) { return x.key === 'choukai'; });
      if (att.mode === 'full' && hasL) {
        h += '<p class="q-listen q-band"><b>' + t('总分大概 ', 'Total: about ') + B.lo + to + B.hi + ' / ' + B.max + '</b><br>' + {
          pass: '<span class="q-v-ok">✓ ' + t('照这次的表现，应该能合格（合格线 ' + test.pass + '）', 'on this showing you should pass (pass mark ' + test.pass + ')'),
          near: '<span>' + t('在合格线 ' + test.pass + ' 分附近，过不过都有可能', 'close to the ' + test.pass + ' pass mark: it could go either way'),
          part: '<span>' + t('总分够了，但有一科在单科线附近', 'enough in total, but one part is close to its minimum'),
          partno: '<span class="q-v-bad">✗ ' + t('有一科还不到单科线，总分够了也不能合格', 'one part is below its minimum, so even enough in total wouldn’t pass'),
          no: '<span class="q-v-bad">✗ ' + t('还不到合格线 ' + test.pass + ' 分', 'below the ' + test.pass + ' pass mark')
        }[B.v] + '</span></p>';
      } else if (att.mode === 'full') {
        var L = test.listening, need = Math.max(L.min, test.pass - sum);
        h += '<p class="q-listen">' + t('聴解未测（听力题还在规划中）。', 'Listening isn’t included (listening questions are planned). ') + (need > L.max ? t('按这个分数，聴解满分也达不到总分线 ' + test.pass + '。', 'At this score even full marks in listening wouldn’t reach the ' + test.pass + ' pass mark.') :
          t('要合格，聴解需要 ≥ ' + need + ' / ' + L.max + ' 分（总分线 ' + test.pass + '，聴解单科线 ' + L.min + '）。', 'To pass you’d need ≥ ' + need + ' / ' + L.max + ' in listening (pass mark ' + test.pass + ', listening minimum ' + L.min + ').')) + '</p>';
      }
      if (att.mode === 'full') h += '<p class="q-muted q-small">' + t('按答对比例换算，这次是 ' + sum + ' 分。范围的意思是：换一套同样难度的题，10 次里大约有 8 次会落在里面。真考的计分方式不公开，实际分数还可能有出入。', 'By the share of questions right, this one comes to ' + sum + '. The range is where about 8 in 10 tests of the same difficulty would land. The real test’s scoring isn’t published, so your actual score may still differ.') + '</p>';
      // What to practise next (2026-12-18): the question types with the lowest share right in this
      // sitting, each a set of that type on the practice page. Until now the only way there was the
      // small 练 link at the end of a table row, and a mock test's misses are in no review list.
      var byType = {}, order = [];
      test.sections.forEach(function (sec, si) {
        if (att.mode === 'full' ? sec.part : att.usedBy && +att.mode !== si) return;
        sec.problems.forEach(function (p) {
          var w = byType[p.type] || (order.push(p.type), byType[p.type] = { type: p.type, ok: 0, n: 0 });
          p.ids.forEach(function (id) { var a = att.answers[id]; w.n++; if (a && a.c === key.questions[id].answer && !a.g) w.ok++; });
        });
      });
      var weak = order.map(function (k) { return byType[k]; }).filter(function (w) { return w.n >= 2 && w.ok / w.n < 0.6; }).sort(function (x, y) { return x.ok / x.n - y.ok / y.n || y.n - x.n; }).slice(0, 3);
      if (weak.length) h += '<h3>' + t('接下来练什么', 'What to practise next') + '</h3><p class="q-muted q-weak-lead">' + t('这次答对最少的题型（猜对的不算）。点一个，去练这个题型的题。', 'The types you got least of right this time (guesses not counted). Pick one to practise it.') + '</p><ul class="q-weak">' + weak.map(function (w) {
        return '<li><a href="' + LESSON_BASE + LEVEL.toLowerCase() + '-practice/#type=' + w.type + '" data-weak="' + w.type + '" data-n="' + w.ok + '/' + w.n + '"><span class="q-weak-name"><b lang="ja">' + esc(test.types[w.type].ja) + '</b><small>' + esc(bi(test.types[w.type])) + '</small></span>' +
          '<span class="q-weak-n">' + t('对 ', '') + w.ok + ' / ' + w.n + t('', ' right') + '</span><span class="q-weak-go">' + t('练这个题型', 'Practise this type') + ' →</span></a></li>';
      }).join('') + '</ul>';
      // By もんだい
      h += '<h3>' + t('各题型', 'By question type') + '</h3><table class="q-table q-bytype"><tr><th></th><th>' + t('题型', 'Type') + '</th><th>' + t('对', 'Right') + '</th><th>' + t('猜对', 'Guessed') + '</th><th></th></tr>';
      test.sections.forEach(function (sec, si) {
        if (att.mode === 'full' ? sec.part : att.usedBy && +att.mode !== si) return;
        sec.problems.forEach(function (p) {
          var ok = 0, g = 0;
          p.ids.forEach(function (id) { var a = att.answers[id]; if (a && a.c === key.questions[id].answer) { ok++; if (a.g) g++; } });
          var low = ok / p.ids.length < 0.5;
          h += '<tr' + (low ? ' class="q-low"' : '') + '><td>' + ((sec.part ? sec.of : si) + 1) + '-' + p.no + '</td><td>' + esc(test.types[p.type].ja) + '<br><small class="q-muted">' + esc(bi(test.types[p.type])) + '</small></td><td>' + ok + '/' + p.ids.length + '</td><td>' + (g || '') + '</td>' +
            '<td><a href="' + LESSON_BASE + LEVEL.toLowerCase() + '-practice/#type=' + p.type + '" title="' + t('练这个题型', 'Practice this type') + '">✍<span class="q-by-go"> ' + t('练', 'Practice') + '</span></a></td></tr>';
        });
      });
      h += '</table>';
      // Time
      h += '<h3>' + t('时间', 'Time') + '</h3><ul class="q-time">';
      var secs = att.mode === 'full' ? realSecs(test) : [+att.mode];
      secs.forEach(function (si, k) {
        var sec = test.sections[si], used = (att.usedBy || [])[k] || 0;
        h += '<li>' + esc(sec.ja) + '：' + rsTime(used) + ' / ' + sec.minutes + t(' 分钟', ' min') + (used >= sec.minutes * 60000 - 1000 ? ' · ' + t('用满了', 'used it all') : '') + '</li>';
      });
      h += '</ul>';
      var slow = Object.keys(att.answers).filter(function (id) { return Q[id] && !isCk(Q[id]); }).sort(function (a, b) { return (att.answers[b].ms || 0) - (att.answers[a].ms || 0); }).slice(0, 3);
      if (slow.length) h += '<p class="q-muted">' + t('用时最长：', 'Slowest: ') + slow.map(function (id) { return id.split('-').pop() + '（' + Math.round((att.answers[id].ms || 0) / 1000) + 's）'; }).join('、') + '</p>';
      h += '<div class="q-actions"><button class="q-btn q-btn-primary" data-act="m-review" data-k="wrong">' + t('复盘错题和猜的题', 'Review misses and guesses') + '</button><button class="q-btn" data-act="m-review" data-k="all">' + t('全部题目', 'All questions') + '</button></div>' + shareBtn() + syncHint('mock') + '</div>' + (att.mode === 'full' ? affCard('mock') : '');
      app._share = { text: t('我在 jpnotes.dev 做了 JLPT ' + LEVEL + ' 模拟考，' + (att.mode === 'full' ? (hasL ? '估分 ' + B.lo + '～' + B.hi + ' / 180。' : '言语知识和阅读估分 ' + B.lo + '～' + B.hi + ' 分。') : '') + '免费模考，按真题结构出题：', 'I took a JLPT ' + LEVEL + ' mock test on jpnotes.dev' + (att.mode === 'full' ? (hasL ? ' — estimated ' + B.lo + '–' + B.hi + '/180' : ' — estimated ' + B.lo + '–' + B.hi + ' without listening') : '') + '. Free mock tests laid out like the real exam:'), src: 'mock_result' };
      M = { set: set, test: test, att: att, key: key };
      app.innerHTML = h;
    };
    if (M && M.test && M.set === set) go(M.test); else loadTest(set).then(go).catch(loadFail);
  }
  function lastResult(set) {
    var att = mstate(set.id).attempts.slice(-1)[0];
    loadTest(set).then(function (test) {
      M = { set: set, test: test };
      return fetch(set.key).then(function (r) { return r.json(); }).then(function (key) { mockResult(set, att, key); });
    }).catch(loadFail);
  }

  function mockReview(which) {
    view(false);
    // which: 'wrong' | 'all' | 'fav' (the saved questions of this test, opened from the list of tests)
    var test = M.test, key = M.key, att = M.att, FAV = which === 'fav', h = '<div class="q-top"><button class="q-link" data-act="' + (FAV ? 'm-list' : 'm-back-result') + '">‹ ' + (FAV ? t('返回', 'Back') : t('回到结果', 'Back to results')) + '</button>' + (FAV ? '<span>' + setName(M.set) + t(' · 收藏的题', ' · saved') + '</span><span></span>' : '') + '</div>';
    var shownP = {}, shown = 0;
    function listed(id) { var aa = att.answers[id] || {}; return FAV ? isFav(id) : !(which === 'wrong' && aa.c === key.questions[id].answer && !aa.g); }
    test.sections.forEach(function (sec, si) {
      if (FAV || att.mode === 'full' ? sec.part : +att.mode !== si) return;
      sec.problems.forEach(function (p) {
        p.ids.forEach(function (id, k) {
          var q = Q[id], kq = key.questions[id], a = att.answers[id] || {}, ok = a.c === kq.answer;
          if (!listed(id)) return;
          shown++;
          // the whole text in kanji goes under the last listed question of its passage
          var lastOfP = !q.passage || !p.ids.slice(k + 1).some(function (j) { return Q[j].passage === q.passage && listed(j); });
          var qq = {}; for (var x in q) qq[x] = q[x]; for (var y in kq) qq[y] = kq[y];
          if (isCk(q)) {
            var again = q.passage && shownP[q.passage]; if (q.passage) shownP[q.passage] = 1;
            h += '<div class="q-card q-revcard"><p class="q-prob"><b>' + (si + 1) + '-' + p.no + '</b> ' + esc(test.types[p.type].ja) + '<span class="q-qno">' + ckNo(p, id) + '番</span></p>' + ckReview(qq, a, again, ok ? '' : missWhy(q, a.y)) + '<div class="q-acts">' + aiActs('m-ai', id, ok, !ok && a.c != null ? a.c : -1) + '<span class="q-acts-r">' + favBtn(q) + '</span></div></div>';
            return;
          }
          h += '<div class="q-card q-revcard">';
          if (q.passage && !shownP[q.passage]) { shownP[q.passage] = 1; h += '<details class="q-revpass"><summary>' + t('原文', 'Text') + '</summary>' + passageHtml(qq) + (key.passages[q.passage].au ? listenBtn(key.passages[q.passage].au) : '') + trHtml(key.passages[q.passage].tr) + '</details>'; }
          h += '<p class="q-prob"><b>' + (si + 1) + '-' + p.no + '</b> ' + esc(test.types[p.type].ja) + '</p><div class="q-stem" lang="ja">' + stemHtml(qq).replace(/<button[^>]*>(★)?<\/button>/g, function (m, st) { return st ? '＿★＿' : '＿＿'; }) + '</div>';
          if (q.type === 'narabe' && kq.order) h += '<p lang="ja">' + t('正确顺序：', 'Order: ') + kq.order.map(function (i) { return q.options[i]; }).join(' / ') + '</p>';
          h += '<ol class="q-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><div class="q-opt' + (i === kq.answer ? ' q-ok' : i === a.c ? ' q-bad' : '') + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span>' + okjOf(qq, i) + '</div></li>'; }).join('') + '</ol>';
          h += '<div class="q-verdict ' + (ok ? 'q-v-ok' : 'q-v-bad') + '"><span class="q-vtext">' + (a.c == null ? t('没答', 'Not answered') : ok ? (a.g ? t('✓ 猜对了', '✓ Guessed right') : '✓ ' + t('正确', 'Correct')) : '✗ ' + t('你选了 ', 'You chose ') + (a.c + 1)) + '</span><span class="q-vtools">' + favBtn(q) + '</span></div>';
          // 为什么错了: in the review only (never while the test runs), like practice.
          // The explanation as on a practice page (whySecs): the reader's pick, the answer, the others; a reading question in its own parts.
          var W = whySecs(qq, a.c == null ? null : a.c, ok, ok ? '' : missWhy(q, a.y)), whole = lastOfP ? wholeHtml(qq, key.passages, false) : '', acts = aiActs('m-ai', id, ok, W.mineI);
          h += '<div class="q-explain">' + W.h + (whole ? '<div class="q-sec">' + whole + '</div>' : '') + (acts ? '<div class="q-acts">' + acts + '</div>' : '') + '</div></div>';
        });
      });
    });
    if (!shown) h += '<div class="q-card q-rev-none"><p>' + (FAV ? t('这套题里还没有收藏的题。', 'No saved questions in this test yet.') : which === 'wrong' ? t('本次没有需要复盘的错题和猜对题目。', 'Nothing to go over this time: no misses and no guesses.') : t('这一部分没有题目。', 'No questions in this part.')) + '</p>' +
      (FAV ? '' : '<div class="q-actions">' + (which === 'wrong' ? '<button class="q-btn q-btn-primary" data-act="m-review" data-k="all">' + t('查看全部题目', 'See all questions') + '</button>' : '') + '<button class="q-btn" data-act="m-back-result">' + t('返回考试结果', 'Back to the result') + '</button></div>') + '</div>';
    app.innerHTML = h;
    app.querySelectorAll('.q-my-done').forEach(function (row) { var id = row.getAttribute('data-q'); whyAfter(row, Q[id], (att.answers[id] || {}).y, false); });
    toTop();
  }

  function pause(auto, awayMs) {
    // Also called for an attempt that was left paused (page closed or reloaded,
    // then resumed): the clock is still stopped, so the overlay has to be back.
    var c = cur2(); if (!c || !c.secStart || app.querySelector('.q-paused')) return;
    if (!c.pauseAt) { c.pauseAt = Date.now() - (awayMs || 0); save(); }
    ckHold();
    var overlay = document.createElement('div');
    overlay.className = 'q-paused';
    overlay.innerHTML = '<div class="q-card"><h2>' + t('已暂停', 'Paused') + '</h2><p>' + (auto ? t('离开页面超过 1 分钟，计时已暂停。', 'You were away for over a minute, so the clock stopped.') : '') + t('这次成绩会标为“非正式”。', 'This attempt will be marked informal.') + '</p><button class="q-btn q-btn-primary q-btn-big" data-act="m-unpause">' + t('继续', 'Resume') + '</button></div>';
    app.appendChild(overlay);
  }
  function unpause() {
    var c = cur2(); if (!c || !c.pauseAt) return;
    c.pausedMs += Date.now() - c.pauseAt; c.pauseAt = null; c.informal = true; save();
    var o = app.querySelector('.q-paused'); if (o) o.remove();
    ckGo();
    tick();
  }
  var hiddenAt = null;
  document.addEventListener('visibilitychange', function () {
    if (!MOCK || !M || !cur2() || !cur2().secStart) return;
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt) { var away = Date.now() - hiddenAt; hiddenAt = null; if (away > AWAY_GRACE && !cur2().pauseAt) pause(true, away); else tick(); }
  });

  if (MOCK) app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act'), k = el.getAttribute('data-k');
    var sub = curs && el.closest('.q-sub');
    if (sub && curs[sub.getAttribute('data-q')]) cur = curs[sub.getAttribute('data-q')];
    if (act === 'm-list') mockList();
    else if (act === 'm-intro') mockIntro(setById(k));
    else if (act === 'm-start') mockStart(k);
    else if (act === 'm-resume') { var set = setById(k); loadTest(set).then(function (test) { M = { set: set, test: test }; var c = cur2(); if (!c.secStart) { c.secStart = Date.now(); save(); } if (c.pauseAt) { mockSection(); pause(false); } else mockSection(); }).catch(loadFail); }
    else if (act === 'm-drop') askBox(t('放弃这次作答？', 'Discard this attempt?'), t('放弃', 'Discard'), function () { var ms = mstate(k); if (ms.current) ms.dropped = Math.max(ms.dropped || 0, ms.current.start); ms.current = null; save(); mockList(); });
    else if (act === 'm-result') lastResult(setById(k));
    else if (act === 'm-fav') {
      var fs = setById(k), fa = mstate(k).attempts.slice(-1)[0] || { mode: 'full', answers: {} };
      loadTest(fs).then(function (test) {
        return fetch(fs.key).then(function (r) { return r.json(); }).then(function (key) { M = { set: fs, test: test, att: fa, key: key }; mockReview('fav'); });
      }).catch(loadFail);
    }
    else if (act === 'm-sheet') { var sh = app.querySelector('.q-sheet'); sh.hidden = !sh.hidden; if (!sh.hidden) sh.scrollIntoView({ block: 'nearest' }); }
    else if (act === 'm-go') { cur2().at = +k; save(); mockSection(); }
    else if (act === 'm-opt') { mockAnswer(+el.getAttribute('data-i')); root().querySelectorAll('.q-opt').forEach(function (b, i) { b.classList.toggle('q-picked', i === +el.getAttribute('data-i')); }); }
    else if (act === 'm-piece') { var i = cur.picked.indexOf(null); if (i >= 0) { cur.picked[i] = +el.getAttribute('data-i'); fillSlots(); if (cur.picked.indexOf(null) < 0) { var star = [].indexOf.call(app.querySelectorAll('.q-slot'), app.querySelector('.q-star')); mockAnswer(cur.picked[star]); } } }
    else if (act === 'm-slot') { cur.picked[+el.getAttribute('data-k')] = null; fillSlots(); var a = cur2().answers[cur.q.id]; if (a) { a.c = null; a.p = cur.picked.slice(); save(); markSheet(); } }
    else if (act === 'm-flag') { var c = cur2(); c.flagsQ[cur.q.id] = !c.flagsQ[cur.q.id]; save(); el.classList.toggle('q-flagged'); markSheet(); }
    else if (act === 'm-end') endSection(false);
    else if (act === 'm-next') { var c2 = cur2(); c2.secStart = Date.now(); save(); mockSection(); }
    else if (act === 'm-pause') pause(false);
    else if (act === 'm-unpause') unpause();
    else if (act === 'm-review') mockReview(k);
    else if (act === 'ck-start') ckItem(CK.i);
    else if (act === 'ck-skip') { if (CK && CK.wait && !cur2().pauseAt) { CK.wait = Date.now(); ckCount(); } }
    else if (act === 'ck-mark') ckMark(k, +el.getAttribute('data-i'));
    else if (act === 'm-ai') {
      var mq = {}, a2 = M.att.answers[k] || {}, P2 = {};
      for (var x in Q[k]) mq[x] = Q[k][x]; for (var y in M.key.questions[k]) mq[y] = M.key.questions[k][y];
      if (mq.passage) { P2[mq.passage] = D.passages[mq.passage]; }
      aiExplain(mq, a2.c == null ? null : a2.c, a2.g, M.test.types[mq.type].ja, P2, el.getAttribute('data-mode'));
    }
    else if (act === 'm-back-result') mockResult(M.set, M.att, M.key);
  });
  if (MOCK) app.addEventListener('change', function (e) {
    if (e.target.getAttribute('data-act') !== 'm-guess') return;
    var sub = curs && e.target.closest('.q-sub');
    if (sub && curs[sub.getAttribute('data-q')]) cur = curs[sub.getAttribute('data-q')];
    cur.guess = e.target.checked;
    var a = cur2().answers[cur.q.id];
    if (a) { a.g = cur.guess; save(); }
  });
