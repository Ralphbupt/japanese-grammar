
  // ─── 60-second sprint (?play=speed, 2026-11-22) ───
  // Kanji reading and writing items, one after another, for 60 seconds: tap an
  // answer, a flash of right / wrong, the next one. Answers count like any
  // other (progress, review list). Best score per level in localStorage jp_speed.
  var SP_KEY = 'jp_speed', SP_MS = 60000, SP = null;
  function spPool() { return D ? D.questions.filter(function (q) { return !q.pre && !q.passage && (q.type === 'kanji' || q.type === 'hyouki') && S.reported.indexOf(q.id) < 0; }) : []; }
  function spBest() { try { return (JSON.parse(localStorage.getItem(SP_KEY)) || {})[LEVEL] || 0; } catch (e) { return 0; } }
  function spStop() { if (SP && SP.timer) { clearInterval(SP.timer); SP.timer = null; } }
  function spIntro() {
    view(false);
    var best = spBest();
    app.innerHTML = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card q-sp-intro">' +
      '<h2>⚡ ' + t(LEVEL + ' 60 秒速答', LEVEL + ' 60-second sprint') + '</h2>' +
      '<p>' + t('汉字读音和汉字写法题，60 秒内答对越多越好。点完马上出下一题，最后一起看错题。', 'Kanji reading and writing items: as many right as you can in 60 seconds. Each tap brings the next one; the misses are listed at the end.') + '</p>' +
      '<p class="q-muted">' + t('真考的文字词汇平均每题不到 1 分钟，这类题要几秒内认出来。', 'On the real test these items need to take seconds, not minutes.') + (best ? ' ' + t('你的最好成绩：' + best + ' 题。', 'Your best: ' + best + '.') : '') + '</p>' +
      '<p><button class="q-btn q-btn-primary q-btn-big" data-act="sp-go">' + t('开始', 'Start') + '</button></p></div>';
    toTop();
  }
  function spGo() {
    var pool = spPool();
    if (pool.length < 8) return home();
    // Unseen first, at random, then the rest at random: a long run doesn't repeat.
    var list = shuffle(pool.filter(function (q) { return !seen(q.id); })).concat(shuffle(pool.filter(function (q) { return seen(q.id); })));
    SP = { list: list, i: 0, ok: 0, res: [], t0: Date.now(), timer: null, lock: false };
    track('speed_start', { level: LEVEL });
    view(false);
    SP.timer = setInterval(spTick, 100);
    spShow();
  }
  function spTick() {
    if (!SP) return;
    var left = SP_MS - (Date.now() - SP.t0), bar = app.querySelector('.q-sp-bar span'), num = app.querySelector('.q-sp-left');
    if (bar) bar.style.width = Math.max(0, left / SP_MS * 100) + '%';
    if (num) num.textContent = Math.max(0, Math.ceil(left / 1000));
    if (left <= 0) spEnd();
  }
  function spShow() {
    var q = SP.list[SP.i % SP.list.length];
    SP.q = q; SP.qt = Date.now(); SP.lock = false;
    app.innerHTML = '<div class="q-sp-top"><span class="q-sp-left">' + Math.max(0, Math.ceil((SP_MS - (Date.now() - SP.t0)) / 1000)) + '</span><div class="q-sp-bar"><span></span></div><span class="q-sp-n">✓ ' + SP.ok + '</span></div>' +
      '<div class="q-card q-sp"><p class="q-muted q-sp-type">' + esc(bi(D.types[q.type])) + '</p><div class="q-stem" lang="ja">' + stemHtml(q) + '</div>' +
      '<ol class="q-opts q-sp-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><button class="q-opt" data-act="sp-opt" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span></button></li>'; }).join('') + '</ol></div>';
    spTick();
  }
  function spAnswer(choice) {
    if (!SP || SP.lock || !SP.timer) return;
    SP.lock = true;
    var q = SP.q, ok = record(q, choice, false, Date.now() - SP.qt);
    save();
    if (ok) SP.ok++;
    SP.res.push({ id: q.id, c: choice, ok: ok });
    var opts = app.querySelectorAll('.q-sp-opts .q-opt');
    if (opts[q.answer]) opts[q.answer].classList.add('q-ok');
    if (!ok && opts[choice]) opts[choice].classList.add('q-bad');
    SP.i++;
    setTimeout(function () { if (SP && SP.timer) spShow(); }, ok ? 250 : 700);
  }
  function spEnd() {
    if (!SP) return;
    spStop();
    var r = SP, best = spBest(), isBest = r.ok > best, bad = r.res.filter(function (x) { return !x.ok; });
    if (isBest) try { var b = JSON.parse(localStorage.getItem(SP_KEY)) || {}; b[LEVEL] = r.ok; localStorage.setItem(SP_KEY, JSON.stringify(b)); } catch (e) {}
    track('speed_finish', { level: LEVEL, ok: r.ok, n: r.res.length, best: isBest ? 1 : 0 });
    var url = location.origin + location.pathname.replace(/-(listening|reading|vocabulary|grammar)\/$/, '-practice/') + '?play=speed';
    app._share = { url: url, src: 'speed', text: t('JLPT ' + LEVEL + ' 60 秒速答：答对 ' + r.ok + ' 题（汉字读音和写法）。你能答对几题？', 'JLPT ' + LEVEL + ' 60-second sprint: ' + r.ok + ' right (kanji reading and writing). How many can you get?') };
    app._last = { kind: 'speed', label: '', bad: [] };
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card q-summary">' +
      '<p class="q-chal-k">⚡ ' + t(LEVEL + ' 60 秒速答', LEVEL + ' 60-second sprint') + '</p><p class="q-score">' + r.ok + '</p>' +
      '<p class="q-muted">' + t('答了 ' + r.res.length + ' 题，对 ' + r.ok + ' 题。', r.res.length + ' answered, ' + r.ok + ' right. ') + (isBest ? t('新纪录！', 'A new best!') : best ? t('最好成绩 ' + best + ' 题。', 'Your best: ' + best + '.') : '') + '</p>' +
      (shareBtn() ? '<p class="q-share">' + shareBtn() + '</p>' : '');
    if (bad.length) h += '<h2>' + t('答错的', 'Missed') + '</h2><ul class="q-sumlist">' + bad.map(function (x) {
      var q = Q[x.id];
      return '<li><div lang="ja" class="q-sumstem">' + sumLabel(q) + '</div><div class="q-muted">' + t('你选 ', 'You: ') + '<span lang="ja">' + q.options[x.c] + '</span> · ' + t('答案 ', 'Answer: ') + '<span lang="ja">' + q.options[q.answer] + '</span></div></li>';
    }).join('') + '</ul><p class="q-muted">' + t('答错的已进错题本，系统会安排复习。', 'The misses are on your review list, and their review is scheduled for you.') + '</p>';
    h += '<div class="q-actions"><button class="q-btn q-btn-primary" data-act="sp-go">' + t('再来一次', 'Again') + '</button><button class="q-btn" data-act="chal">' + t('今日挑战', 'Daily challenge') + '</button></div></div>';
    SP = null;
    app.innerHTML = h;
    toTop();
  }
  document.addEventListener('keydown', function (e) {
    if (!SP || !SP.timer || e.metaKey || e.ctrlKey || e.altKey || !/^[1-4]$/.test(e.key)) return;
    if (SP.q && +e.key <= SP.q.options.length) { e.preventDefault(); spAnswer(+e.key - 1); }
  });
