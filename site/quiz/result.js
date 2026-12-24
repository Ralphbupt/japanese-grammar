
  // podcast.jpnotes.dev in the reader's language, with UTM tags so the
  // podcast's GA counts it (see podcastUrl in build.js). Two shows: Japanese
  // Daily News filtered to the level (N5/N4 → N5–N4 episodes, N3 and up →
  // N4–N3), and the all-Japanese 日本語で聞くニュース (N3–N2) — not offered at
  // N5/N4, listed first at N2/N1.
  // "Study on the go" (2026-11-30): the level's grammar audio / vocabulary list pages
  // under a finished set, from #quiz-app data-listen (build.js listenAttr: which exist).
  function listenLine() {
    var have = (app.getAttribute('data-listen') || '').split(' '), lv = String(LEVEL || '').toLowerCase();
    if (!/^n[1-5]$/.test(lv)) return '';
    var base = EN ? '/' : '/zh/', out = [];
    if (have.indexOf('ga') >= 0) out.push('<a href="' + base + lv + '-grammar-audio/" data-listen="ga" data-where="result">' + t(LEVEL + ' 语法听读', LEVEL + ' grammar audio') + '</a>');
    if (have.indexOf('vl-' + (EN ? 'en' : 'zh')) >= 0) out.push('<a href="' + base + lv + '-vocabulary-list/" data-listen="vl" data-where="result">' + t(LEVEL + ' 词汇听读（真题考过的词）', LEVEL + ' vocabulary audio (words the real tests used)') + '</a>');
    return out.length ? '<p class="q-podcast q-listen">' + ICO_EAR + t('通勤、走路时也能学：', 'Study on the go: ') + out.join(' · ') + '</p>' : '';
  }
  // The level's news stories (2026-12-18), after a set with reading or listening in it: most
  // readers start a set straight away and never see the tab at the top of the page.
  function newsLink(audio) {
    var lv = String(LEVEL || '').toLowerCase();
    if ((' ' + (app.getAttribute('data-listen') || '') + ' ').indexOf(' news ') < 0) return '';
    return '<a href="' + (EN ? '/' : '/zh/') + lv + (audio ? '-news-audio/' : '-news/') + '" data-listen="' + (audio ? 'news-audio' : 'news') + '" data-where="result">' +
      (audio ? t(LEVEL + ' 日语新闻，先听再对照文字', LEVEL + ' news: listen, then check the text') : t('一篇 ' + LEVEL + ' 日语新闻（有翻译，生词点一下就能查）', 'an ' + LEVEL + ' news story (translated, tap a word to look it up)')) + '</a>';
  }
  function newsLine() {
    var a = newsLink(false);
    return a ? '<p class="q-podcast">' + ICO_BOOK + t('接着读：', 'Read next: ') + a + '</p>' : '';
  }
  function podcastLine() {
    var lv = /^N[45]$/.test(LEVEL || '') ? 'N5-N4' : 'N4-N3', lvTxt = lv.replace('-', '–');
    var utm = 'utm_source=jpnotes&utm_medium=web&utm_campaign=listening&utm_content=listening-result';
    var base = 'https://podcast.jpnotes.dev/' + (EN ? '' : 'zh/');
    var a = function (u, txt) { return '<a href="' + u.replace(/&/g, '&amp;') + '" target="_blank" rel="noopener">' + txt + '</a>'; };
    var main = a(base + '?level=' + lv + '&' + utm, t('每天一则日语新闻（' + lvTxt + '，逐句讲解）', 'a Japanese news story every day (' + lvTxt + ', explained)'));
    var ja = a(base + 'nihongo/?' + utm, t('全日语的「日本語で聞くニュース」（N3–N2）', 'the all-Japanese 日本語で聞くニュース (N3–N2)'));
    var list = /^N[45]$/.test(LEVEL || '') ? main : /^N[12]$/.test(LEVEL || '') ? ja + t('，或', ', or ') + main : main + t('，或', ', or ') + ja;
    var news = newsLink(true);
    // With the stories on the site itself, one link to the podcast is enough.
    if (news) list = news + t('，或播客：', ', or the podcast: ') + (/^N[12]$/.test(LEVEL || '') ? ja : main);
    return '<p class="q-podcast">' + ICO_EAR + t('继续练听力：', 'Keep listening: ') + list + '</p>';
  }

  // Signed out: say once, where progress matters, that it can follow the reader
  // to another device. The button opens the account dialog (settings-modal.js).
  // 同步到其他设备 at the right of the page title (under the opening line on phones) — the title block is outside #quiz-app, so the
  // button gets its own listener (the app's click handler never sees it).
  function headSync(on) {
    var hd = document.querySelector('.quiz-head'); if (!hd) return;
    var b = hd.querySelector('.q-head-sync');
    if (!on) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.type = 'button'; b.className = 'q-link q-head-sync';
    b.textContent = t('同步到其他设备 ›', 'Sync to other devices ›');
    b.addEventListener('click', function () { track('account_prompt', { from: 'home' }); window.jpnotesOpenSettings(); });
    var at = hd.querySelector('h1 + p') || hd.querySelector('h1');
    at.parentNode.insertBefore(b, at.nextSibling);
  }
  function signedIn() { try { return !!(JSON.parse(localStorage.getItem('jp_acct')) || {}).token; } catch (e) { return false; } }
  function syncHint(where) {
    if (signedIn() || !window.jpnotesOpenSettings) return '';
    return '<p class="q-sync-hint">' + t('想在手机和电脑上接着做？', 'Want to carry on from your phone or laptop? ') +
      '<button class="q-link" data-act="signin" data-k="' + where + '">' + t('登录，同步进度', 'Sign in to sync your progress') + '</button></p>';
  }
  app.addEventListener('click', function (e) { var w = e.target.closest('a[data-weak]'); if (w) track('mock_next', { level: LEVEL, type: w.getAttribute('data-weak'), n: w.getAttribute('data-n'), mode: M && M.att ? String(M.att.mode) : '' }); });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="signin"]');
    if (!b) return;
    track('account_prompt', { from: b.getAttribute('data-k') });
    window.jpnotesOpenSettings();
  });
  // After a finished set, signed out: a card saying what signing in keeps
  // (A/B sign, launched 2026-11-24: sign-ins after a set 5.6 % → 13.3 % on
  // phones). 以后再说 keeps it (and the hint line) away for 3 days — the key
  // jp_ab_sign is shared with the experiment script's other sign-in prompts.
  // Wording (A/B cp, launched 2026-11-30: sign-ins 12 % → 18 %): the reader's
  // own numbers — "your N answers, M misses and K words are only in this
  // browser" (copy loss); with nothing to count yet, the plain text (save).
  var SIGN_LATER = 'jp_ab_sign';
  function lossLine(N) {
    var zh = [], en = [];
    if (N.ans) { zh.push('答过的 ' + N.ans + ' 道题'); en.push(N.ans + ' answered question' + (N.ans > 1 ? 's' : '')); }
    if (N.miss) { zh.push(N.miss + ' 道错题'); en.push(N.miss + ' question' + (N.miss > 1 ? 's' : '') + ' to review'); }
    if (N.words) { zh.push(N.words + ' 个生词'); en.push(N.words + ' saved word' + (N.words > 1 ? 's' : '')); }
    var j = function (l, sep, and) { return l.length > 1 ? l.slice(0, -1).join(sep) + and + l[l.length - 1] : l[0]; };
    return t((N.ans ? '你' : '你的 ') + j(zh, '、', '和 ') + '都只存在这个浏览器里', 'Your ' + j(en, ', ', ' and ') + (N.ans + N.miss + N.words > 1 ? ' are' : ' is') + ' only in this browser');
  }
  // At most 3 cards a day (2026-11-30: one reader finished 105 sets in a morning and
  // saw it 105 times), each a different way of saying it: 1st the launched loss /
  // save copy, 2nd today's work (copy today), 3rd the review list on another
  // device (copy review). Count per local day in jp_sign_n {d, n}.
  var SIGN_N = 'jp_sign_n', SIGN_MAX = 3;
  function signShown() { try { var x = JSON.parse(localStorage.getItem(SIGN_N)) || {}; return x.d === today() ? +x.n || 0 : 0; } catch (e) { return 0; } }
  function signCard() {
    if (signedIn() || !window.jpnotesOpenSettings) return '';
    try { if ((+localStorage.getItem(SIGN_LATER) || 0) > Date.now()) return ''; } catch (e) {}
    var shown = signShown();
    if (shown >= SIGN_MAX) return '';
    try { localStorage.setItem(SIGN_N, JSON.stringify({ d: today(), n: shown + 1 })); } catch (e) {}
    var N = { ans: Object.keys(S.answers).filter(function (k) { return S.answers[k] && S.answers[k].length; }).length, miss: Object.keys(S.review || {}).length, words: myWords().length };
    // 2026-12-19 (aileen): one quiet card — a fixed title, and the reader's own totals as three
    // figures instead of a sentence (they are the whole site's totals, not this set's). Until then
    // the title itself carried the numbers (A/B cp, launched 11-30) and the day's 2nd / 3rd card
    // had its own wording (today / review); `copy` now says only whether there was anything to count.
    var copy = N.ans || N.miss || N.words ? 'stats' : 'save';
    track('sign_prompt', { where: 'result', copy: copy, n: shown + 1 });
    var fig = function (n, label) { return '<li><b>' + n + '</b><span>' + label + '</span></li>'; };
    return '<div class="sg sg-v2" data-copy="' + copy + '"><div class="sg-t"><p class="sg-h">' + t('保存你的学习进度', 'Save your progress') + '</p>' +
      '<p class="sg-s">' + t('登录后即可跨设备同步学习记录', 'Sign in to sync your study record across devices') + '</p></div>' +
      (copy === 'stats' ? '<ul class="sg-n" aria-label="' + t('累计', 'So far') + '">' + fig(N.ans, t('累计答题', 'Answered so far')) + fig(N.miss, t('错题记录', 'To review')) + fig(N.words, t('生词记录', 'Saved words')) + '</ul>' : '') +
      '<div class="sg-b"><button class="q-btn q-btn-primary" data-act="signin" data-k="ab-sign">' + t('登录并保存进度', 'Sign in and save') + '</button>' +
      '<button class="sg-later" data-act="sign-later">' + t('以后再说', 'Not now') + '</button>' +
      '<span class="sg-free">' + t('免费同步 · 用 Google 或邮箱登录', 'Free · with Google or email') + '</span></div></div>';
  }
  app.addEventListener('click', function (e) {
    var b = e.target.closest('.sg [data-act]');
    if (!b) return;
    var box = b.closest('.sg'), copy = box.getAttribute('data-copy');
    if (b.getAttribute('data-act') === 'sign-later') {
      try { localStorage.setItem(SIGN_LATER, String(Date.now() + 3 * 86400e3)); } catch (x) {}
      box.remove();
      track('sign_later', { where: 'result', copy: copy });
    } else {
      // account_login's `from` (sync.js reads jp_login_from); the dialog opens from the handler above.
      try { sessionStorage.setItem('jp_login_from', 'ab-result-' + copy); } catch (x) {}
      track('sign_prompt_click', { where: 'result', copy: copy });
    }
  });
  // ─── Affiliate (2026-11-26): an italki tutor card, PR-labelled, rel=sponsored ───
  // Mock results only (a card under every finished set, A/B tutor, was stopped
  // 2026-11-30: 2 clicks in 25 views, regular readers came back less). Lessons
  // have the same card from build.js. Impressions / clicks: settings-modal.js
  // (aff_show / aff_click).
  var AFF_ITALKI = 'https://www.italki.com/affshare?ref=af34594643';
  function affCard(where) {
    var h = t('首单返 10 美元课时积分', '$10 lesson credit on your first purchase');
    return '<aside class="aff" data-aff-card="' + where + '"><p class="aff-h"><span class="aff-pr">PR</span>' + esc(h) + '</p>' +
      '<p>' + t('在 italki 上可以按价格和时间挑日语老师，一对一练口语、改作文、陪你备考。可以先上一节便宜的体验课。', 'On italki you can pick a Japanese tutor by price and schedule for one-on-one speaking, writing feedback or exam prep — start with a cheap trial lesson.') + '</p>' +
      // italki allows this offer in promotions (affiliate guide 2026-02); affSwap() drops it on Preply cards.
      '<p class="aff-offer">' + t('新用户经这个链接注册，第一次购课后 48 小时内会收到 10 美元的 italki 课时积分。', 'New to italki? Sign up through this link and you get $10 in italki credit within 48 hours of your first purchase.') + '</p>' +
      '<p><a class="aff-btn" href="' + AFF_ITALKI + '" target="_blank" rel="sponsored noopener" data-aff="italki" data-where="' + where + '">' + t('看看 italki 上的日语老师 →', 'Browse Japanese tutors on italki →') + '</a></p>' +
      // No "your price is the same" (owner 2026-12-07): the $10 credit means new users pay less.
      '<p class="aff-note">' + t('广告：通过这个链接购课，本站会得到一笔佣金。', 'Ad: if you book through this link, jpnotes earns a commission.') + '</p></aside>';
  }
  function shareBtn() { return window.jpShare && !PAST && !WRONG ? '<button class="q-btn" data-act="share">' + t('分享成绩', 'Share my score') + '</button>' : ''; }
  function shareScore(el) {
    var o = app._share || {};
    window.jpShare({ text: o.text, src: o.src, anchor: el, url: o.url || location.origin + location.pathname });
  }

  var ICO_DONE = ico('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>'), ICO_SHARE = ico('<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>');
  function rsTime(ms) {
    var sec = Math.max(1, Math.round(ms / 1000)), m = Math.floor(sec / 60); sec = sec % 60;
    return m ? t(m + ' 分' + (sec ? ' ' + sec + ' 秒' : ''), m + ' min' + (sec ? ' ' + sec + ' s' : '')) : t(sec + ' 秒', sec + ' s');
  }
  // The share right as a ring: green arc on a grey track, the figure in the text colour.
  function rsRing(pct) {
    var C = 2 * Math.PI * 34;
    return '<div class="q-rs-ring" role="img" aria-label="' + t('正确率 ', 'Accuracy ') + pct + '%"><svg viewBox="0 0 80 80" aria-hidden="true"><circle class="q-rs-track" cx="40" cy="40" r="34"/>' +
      (pct ? '<circle class="q-rs-arc" cx="40" cy="40" r="34" stroke-dasharray="' + (C * pct / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 40 40)"/>' : '') +
      '</svg><span class="q-rs-pct"><b>' + pct + '<small>%</small></b><i>' + t('正确率', 'Accuracy') + '</i></span></div>';
  }
  // Plain rules, nothing asked of a server: `wrong` = missed, `bad` = missed or guessed.
  function rsAdvice(pct, wrong, bad) {
    // Today's review has no other set to take: what happens to the missed ones is all there is to say.
    if (S.session.kind === 'today') return wrong ? t('答错的题还会留在「错题复习」里，看完解析可以再复习一次。', 'What you missed stays with the questions to review: read the explanations, then go over it once more.') : bad ? t('都答对了，猜对的题明天会再出现一次。', 'All right; the guessed ones come back tomorrow.') : t('全部答对。', 'All correct.');
    if (!bad) return t('全部答对。可以再来一组，或者换一个题型试试。', 'All correct. Take another set, or try a different question type.');
    if (!wrong) return t('都答对了，其中有猜对的：重做一遍确认一下。', 'All right, some of them guessed: redo those to make sure.');
    var en = wrong > 1 ? 'the ' + wrong + ' you missed' : 'the one you missed';
    if (pct >= 80) return t('掌握得不错。看一下错的 ' + wrong + ' 题的解析，再来一组。', 'Solid. Read the explanation of ' + en + ', then take another set.');
    if (pct >= 50) return t('先把错的 ' + wrong + ' 题重做一遍，再做新题。', 'Redo ' + en + ' before moving on to new questions.');
    return t('这一组有点难。先看解析把错题弄懂，再重做一遍。', 'A hard set. Read the explanations first, then redo the ones you missed.');
  }
  var ICO_WAVE = ico('<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>'), ICO_CHAT = ico('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'), ICO_CHEV = ico('<path d="m9 18 6-6-6-6"/>');
  // 继续学习: the level's news, grammar audio and vocabulary audio pages that exist (#quiz-app
  // data-listen, as listenLine / newsLink read it), each a whole card to tap. After a set with
  // listening in it the line about the podcast stays, under the cards.
  function rsMore(hasCk, askId) {
    var have = ' ' + (app.getAttribute('data-listen') || '') + ' ', lv = String(LEVEL || '').toLowerCase(), base = EN ? '/' : '/zh/', cs = [];
    var card = function (href, key, icon, title, desc) {
      return '<a class="q-go-c" href="' + base + lv + href + '" data-listen="' + key + '" data-where="result"><span class="q-go-ic">' + icon + '</span><span class="q-go-tx"><b>' + title + '</b><i>' + desc + '</i></span><span class="q-go-ar" aria-hidden="true">' + ICO_CHEV + '</span></a>';
    };
    if (/^n[1-5]$/.test(lv)) {
      if (have.indexOf(' news ') >= 0) cs.push(card('-news/', 'news', ICO_BOOK, t('日语新闻', 'Japanese news'), t('阅读真实语境中的日语，支持翻译和查词', 'Real Japanese to read, with a translation and tap-to-look-up')));
      if (have.indexOf(' ga ') >= 0) cs.push(card('-grammar-audio/', 'ga', ICO_EAR, t('语法听读', 'Grammar audio'), t('边听边学，巩固语法知识', 'Listen as you go: every grammar point read aloud')));
      if (have.indexOf(' vl-' + (EN ? 'en' : 'zh') + ' ') >= 0) cs.push(card('-vocabulary-list/', 'vl', ICO_WAVE, t('词汇听读', 'Vocabulary audio'), t('通过听读复习真题词汇', 'Review the words past tests used, by ear')));
    }
    var h = cs.length ? '<section class="q-go"><div class="q-go-h"><h2>' + t('继续学习', 'Keep going') + '</h2><span class="q-go-lv">JLPT ' + esc(LEVEL) + '</span></div><div class="q-go-list">' + cs.join('') + '</div>' + (hasCk ? podcastLine() : '') + '</section>' : hasCk ? podcastLine() : '';
    var ask = askLink(askId, 'result', t('去讨论区', 'Go to the board') + ICO_CHEV);
    if (ask) h += '<div class="q-aux"><span class="q-go-ic">' + ICO_CHAT + '</span><span class="q-go-tx"><b>' + t('还有没弄懂的题目？', 'Still stuck on a question?') + '</b><i>' + t('和其他学习者一起交流', 'Talk it over with other learners') + '</i></span>' + ask + '</div>';
    return h;
  }
  function summary() {
    view(false);
    var s = S.session, res = s.res;
    // Right = picked right and not marked as a guess, here as everywhere else (recent accuracy, the analysis,
    // /progress/, the review schedule). Until 2026-12-19 this page alone counted a guess as right; the owner
    // decided on one rule. `picked` (any right pick) is what GA and the experiments' hook have always been sent.
    var picked = res.filter(function (r) { return r.ok; }).length;
    var ok = res.filter(function (r) { return r.ok && !r.g; }).length;
    var bad = res.filter(function (r) { return !r.ok || r.g; });
    track('quiz_finish', { kind: s.kind, score: picked, g: picked - ok, size: res.length, level: LEVEL, resumed: s.resumed ? 1 : 0 });
    // Today's practice, for the home page: how many of 综合练习's own daily questions were done (T.practice());
    // the pages of one skill keep theirs beside it ('N2:reading').
    if (s.kind === 'daily' && s.src === HERE) {
      var dd = S.prefs.dd; if (!dd || dd.d !== today()) dd = S.prefs.dd = { d: today() };
      var dk = T.ddKey(LEVEL, HERE.split(':')[1]);
      dd[dk] = [((dd[dk] || [])[0] || 0) + res.length, ((dd[dk] || [])[1] || 0) + ok];
    }
    if (s.kind === 'today') T.finish();
    var chal = s.kind === 'chal', rvO = {};   // rvO = how the review stands after its questions (T.over)
    // The result-page experiments (another set, sign-in card) aren't for the daily challenge.
    if (WRONG && res.length === 1) return wqBack();   // one question practised again: its explanation was the result
    if (!chal && !WRONG) hook('quizFinish', JSON.stringify({ kind: s.kind, ok: picked, size: res.length, level: LEVEL }));
    if (chal) chalSave(s.label, res.map(function (r) { return r.ok && !r.g ? 1 : 0; }));
    // 2026-12-19 (aileen's Session Summary spec): no card around the whole page any more. The
    // result card (ring, counts, time, a mark per question, the next step), the sign-in card for
    // a signed-out reader, the set's questions with a filter, the way to everything answered.
    var total = res.length, pct = Math.round(ok / total * 100), gN = picked - ok, wrong = total - picked;
    var ICO_G = '<span class="q-st q-st-g" aria-hidden="true">?</span>', mk = function (r) { return r.ok ? (r.g ? ICO_G : ICO_OK) : ICO_NO; }, cl = function (r) { return r.ok ? (r.g ? 'q-rs-gs' : 'q-rs-ok') : 'q-rs-bad'; };
    var nm = function (r) { return r.ok ? (r.g ? t('猜对', 'Guessed right') : t('答对', 'Right')) : t('答错', 'Wrong'); };
    var h = '<div class="q-rs"><div class="q-top"><button class="q-link" data-act="home">‹ ' + backTx() + '</button></div>' +
      '<section class="q-card q-summary q-rs-card">';
    if (chal) h += chalResult(s.label);
    else {
      h += '<div class="q-rs-head"><h2 class="q-rs-title">' + ICO_DONE + (FROM && FROM.k === 'today' && s.kind === 'today' ? (T.firstLv(T.run('q', FROM.lv).q) ? t('这部分错题复习完了', 'These questions are done') : (rvO = T.over(T.round(null, FROM.lv), EN, 0, FROM.q ? 'q' : '', FROM.lv)).t) : t('本组练习已完成', 'Set complete')) + '</h2>' +
        (shareBtn() ? '<button class="q-rs-share" data-act="share" aria-label="' + t('分享成绩', 'Share my score') + '" data-tip="' + t('分享成绩', 'Share my score') + '">' + ICO_SHARE + '</button>' : '') + '</div>' + (rvO.p ? '<p class="q-rs-left">' + rvO.p + '</p>' : '') +
        '<div class="q-rs-over">' + rsRing(pct) + '<dl class="q-rs-nums">' +
        '<div><dt>' + t('题目', 'Questions') + '</dt><dd>' + total + '</dd></div>' +
        '<div class="q-rs-ok"><dt>' + ICO_OK + t('答对', 'Right') + '</dt><dd>' + ok + (gN ? ' <small class="q-rs-g">' + t('另猜对 ' + gN + '，不算对', '+ ' + gN + ' guessed, not counted') + '</small>' : '') + '</dd></div>' +
        '<div class="q-rs-bad"><dt>' + ICO_NO + t('答错', 'Wrong') + '</dt><dd>' + wrong + '</dd></div>' +
        '<div><dt>' + t('用时', 'Time') + '</dt><dd class="q-rs-time">' + rsTime(res.reduce(function (a, r) { return a + (r.ms || 0); }, 0)) + '</dd></div></dl></div>' +
        '<ol class="q-rs-marks" aria-label="' + t('每题的结果', 'Each question') + '">' + res.map(function (r, i) {
          return '<li><button class="q-rs-m ' + cl(r) + '" data-act="rs-jump" data-k="' + (i + 1) + '" aria-label="' + t('第 ' + (i + 1) + ' 题：', 'Question ' + (i + 1) + ': ') + nm(r) + '"><span>' + (i + 1) + '</span>' + mk(r) + '</button></li>';
        }).join('') + '</ol>';
      // One line of advice from the share right, and the grammar point missed most often.
      var cnt = {}; bad.forEach(function (r) { var ref = (Q[r.id].refs || [])[0]; if (ref) cnt[ref] = (cnt[ref] || 0) + 1; });
      var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0], p = top && D.refs[top];
      h += '<p class="q-rs-tip">' + rsAdvice(pct, wrong, bad.length) + (p ? ' ' + t('可以先复习：', 'Worth going over first: ') + '<a href="' + LESSON_BASE + p.lesson + '/#' + encodeURI(p.slug) + '">' + esc(EN ? p.en : p.zh) + '</a>' : '') + '</p>';
    }
    // The next step sits in the card, not under the list. Below 80 % the misses come first.
    var first = bad.length && pct < 80;
    var retryB = bad.length ? '<button class="q-btn' + (first ? ' q-btn-primary' : '') + '" data-act="retry">' + t('重做错题', 'Redo the misses') + '</button>' : '';
    var rv = FROM && FROM.k === 'today';
    var nextB = rv ? todayNext() : '<button class="q-btn q-btn-primary" data-act="again">' + (chal ? t('接着做今日练习', 'Go on with today’s practice') : t('再来一组', 'Another set')) + '</button>';
    if (rv) { first = false; retryB = retryB.replace(' q-btn-primary', ''); }
    if (first) nextB = nextB.replace(' q-btn-primary', '');
    // 错题本: back to the list first; another go = the next ones of the same filter, or the same ones when there are no others.
    if (WRONG) {
      first = false; retryB = retryB.replace(' q-btn-primary', '') + '<button class="q-btn" data-act="again">' + (wqPick(wqAll()).length > total ? t('再来一组', 'Another set') : t('再练一次', 'Practise again')) + '</button>';
      nextB = '<button class="q-btn q-btn-primary" data-act="home">' + backTx() + '</button>';
    }
    h += '<div class="q-actions q-rs-acts">' + (first ? retryB + nextB : nextB + retryB) +
      (chal && spPool().length >= 8 ? '<button class="q-btn" data-act="sp-intro">⚡ ' + t('60 秒速答', '60-second sprint') + '</button>' : '') + '</div></section>' +
      (chal ? syncHint('set') : signCard());
    // Every question of the set, right ones too, each with its answer and explanation one tap
    // away (until 2026-12-18 only the misses were listed; aileen and a reader both looked for
    // "the ones I just did" and found nothing).
    var fb = function (k, label, n) { return '<button class="q-btn q-filter-btn" data-act="rs-f" data-k="' + k + '" aria-pressed="' + (k === 'all') + '"' + (n ? '' : ' disabled') + '>' + label + ' <span class="q-muted">' + n + '</span></button>'; };
    h += '<section class="q-card q-rs-rev"><div class="q-rs-revh"><h2>' + t('本组题目回顾', 'This set’s questions') + '</h2>' +
      '<div class="q-filter" role="group" aria-label="' + t('筛选', 'Filter') + '">' + fb('all', t('全部', 'All'), total) + fb('bad', t('错题', 'Missed'), wrong) + (gN ? fb('g', t('猜对', 'Guessed'), gN) : '') + fb('ok', t('答对', 'Right'), ok) + '</div></div>' +
      '<ul class="q-sumlist q-sum-all q-rs-list" data-f="all">' + res.map(function (r, i) {
      var q = Q[r.id], miss = !r.ok, star = q.type === 'narabe' ? '★ ' : '';
      return '<li data-ok="' + (miss ? 0 : r.g ? 'g' : 1) + '" id="q-rs-' + (i + 1) + '">' +
        '<div class="q-rs-qh"><span class="q-rs-st ' + cl(r) + '">' + mk(r) + '</span><b>' + t('第 ' + (i + 1) + ' 题', 'Question ' + (i + 1)) + '</b><span class="q-muted">' + esc(bi(D.types[q.type])) + '</span>' +
        (miss ? whyTag((whyRecord(r.id) || {}).y) : '<span class="q-rs-okt' + (r.g ? ' q-rs-gt' : '') + '">' + nm(r) + '</span>') + '</div>' +
        '<div class="q-sumstem" lang="ja">' + sumLabel(q) + '</div>' +
        (miss ? '<dl class="q-rs-cmp"><div><dt>' + t('正确答案', 'Correct answer') + '</dt><dd class="q-rs-right" lang="ja">' + star + q.options[q.answer] + okjOf(q, q.answer) + '</dd></div>' +
          '<div><dt>' + t('你的答案', 'Your answer') + '</dt><dd class="q-rs-mine"' + (r.c == null ? '>' + t('不会', 'Didn’t know') : ' lang="ja">' + star + q.options[r.c] + okjOf(q, r.c)) + '</dd></div></dl>' : '') +
        '<details class="q-rl-more" data-dn="' + q.id + '"><summary><span class="q-rs-open">' + t('查看解析', 'Show the explanation') + '</span><span class="q-rs-close">' + t('收起解析', 'Hide the explanation') + '</span></summary></details></li>';
    }).join('') + '</ul></section>' +
      (WRONG ? '' : '<p class="q-sum-more"><button class="q-link" data-act="done-list" data-k="result">' + t('查看历史答题记录 ›', 'Everything I’ve answered ›') + '</button></p>');
    // Under the result (2026-12-19, aileen): what to go on with as cards of one kind, then the
    // discussion board as a quiet row. The survey invitation (settings-modal.js) comes last.
    if (!chal && !MOCK && !PAST && !WRONG) h += rsMore(res.some(function (r) { return isCk(Q[r.id]); }), bad.length ? bad[0].id : '');
    app._share = chal ? chalShare(s.label) : { text: t('我在 jpnotes.dev 做了一组 JLPT ' + LEVEL + ' 练习题，' + res.length + ' 题对了 ' + ok + ' 题。免费题库，每题都有解析：', 'I just did a JLPT ' + LEVEL + ' practice set on jpnotes.dev: ' + ok + '/' + res.length + ' right. Free questions, each with an explanation:'), src: 'quiz_result' };
    S.session = null; save(); keepAddr('done');
    app._last = { kind: s.kind, label: s.label, base: s.base || (s.kind === 'retry' ? null : { kind: s.kind, label: s.label }), bad: bad.map(function (r) { return r.id; }) };
    app.innerHTML = h + '</div>';
    toTop();   // the last question's 看结果 is pressed at the bottom of a long answer area: start the result at its score
  }

  // Signed in: the latest progress from the account first (at most 1.5 s), so a set
  // picked here skips what was answered in another browser or device meanwhile.
  function startKind(kind, k) {
    if (!(window.jpSync && window.jpSync.fresh)) return startKind0(kind, k);
    // Up to 4 s (mainland China: 1.5 s often wasn't enough); the home screen dims meanwhile.
    var slow = setTimeout(function () { app.setAttribute('aria-busy', 'true'); }, 250);
    window.jpSync.fresh(30000, 4000).then(function () { clearTimeout(slow); app.removeAttribute('aria-busy'); startKind0(kind, k); });
  }
  function startKind0(kind, k) {
    var n = setSize();
    if (kind === 'daily') start('daily', daily(n));
    else if (kind === 'chal') chalOpen();
    else if (kind === 'speed') spIntro();
    else if (kind === 'type') start('type', subset(function (q) { return onLevel(q) && q.type === k; }, n), k);
    else if (kind === 'pre') start('pre', subset(function (q) { return q.pre; }, n));
    // Listening only, always 5 (a recording takes far longer than a written question).
    else if (kind === 'ck') start('ck', subset(function (q) { return onLevel(q) && isCk(q); }, 5));
    else if (kind === 'lesson') start('lesson', subset(function (q) { return lessonOf(q) === k; }, n), k);
    else if (kind === 'weak' || kind === 'slip') {
      var rs = (kind === 'slip' ? masteredSlips() : weakRefs()).map(function (x) { return x.ref; });
      start('weak', arrange(freshFirst(ALL.filter(function (q) { return (q.refs || []).some(function (r) { return rs.indexOf(r) >= 0; }); })).slice(0, n)));
    }
    // The questions missed for one reason (analysis → 你的错因): those still on the review list first, then seen longest ago.
    else if (kind === 'why') {
      var ws = whyStats(), wr = ws && ws.by[k];
      if (!wr) return analysis();
      start('why', arrange(ALL.filter(function (q) { return wr.qs[q.id]; }).sort(function (a, b) { return (S.review[b.id] ? 1 : 0) - (S.review[a.id] ? 1 : 0) || lastT(a.id) - lastT(b.id); }).slice(0, n)), k);
    }
    else if (kind === 'ref') start('ref', subset(function (q) { return (q.refs || []).indexOf(k) >= 0; }, n), k);
    else if (kind === 'review') {
      // k = one part of the test, from the review list's filter; '' / none = everything.
      var mine = function (q) { return !k || (D.types[q.type] && D.types[q.type].g === k); };
      var dl = due().filter(mine).sort(function (a, b) { return S.review[a.id].due - S.review[b.id].due; });
      if (!dl.length) dl = inReview().filter(mine).sort(function (a, b) { return S.review[a.id].due - S.review[b.id].due; });
      start('review', arrange(dl.slice(0, n)), k || '');   // the label carries the part into 再来一组
    }
    else if (kind === 'today') {
      var tl = T.run('q', FROM.lv).q[LEVEL] || [], list = ALL.filter(function (q) { return tl.indexOf(q.id) >= 0; });
      // Nothing of the run here (an old address, or done elsewhere): the review says what there is, or leads back.
      if (!list.length) return rvGo(tl.length ? FROM.u : LESSON_BASE + T.href(FROM.q ? 'q' : '', FROM.b, FROM.lv));
      start('today', arrange(list));
    }
    else if (kind === 'fav') {
      // Seen longest ago first, so a long list comes round set by set.
      var fl = favs().filter(function (q) { return !k || grpOf(q) === k; }).sort(function (a, b) { return lastT(a.id) - lastT(b.id); });
      start('fav', arrange(fl.slice(0, n)), k || '');
    }
  }
