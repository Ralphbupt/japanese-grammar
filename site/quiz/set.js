
  // ─── A set of questions ───
  var cur = null;   // { q, start, picked: [slot → option], guess, done, root }
  // A passage's questions share one screen: curs holds each one's state (cur is
  // the one being answered), and every lookup is inside that question's block.
  var curs = null;
  function root() { return (cur && cur.root) || app; }
  // ─── 今日复习: the questions of the run (site/today.js, T.run) ───
  // What comes after this level's: the next level's questions, else what else is due, else back.
  function todayNext() {
    var F = FROM || {}, q = T.run('q', F.lv).q, l = T.firstLv(q), R = T.round(null, F.lv), b = F.b, bk = T.back(b, EN), one = F.q;   // one: begun as 错题复习, words and grammar are tasks of their own
    var more = one ? R.due.q : R.n;
    var home = '<button class="q-btn' + (l || more ? '' : ' q-btn-primary') + '" data-act="home">' + bk.tx + '</button>';
    if (l) return '<a class="q-btn q-btn-primary" data-rvgo href="' + LESSON_BASE + l.toLowerCase() + '-practice/' + T.qHash(F) + '">' + t('接着做 ' + l + ' 的错题 · ' + q[l].length, 'On to ' + l + ' · ' + q[l].length) + ' →</a>' + home;
    if (more) return '<a class="q-btn q-btn-primary" data-rvgo href="' + LESSON_BASE + T.href(one ? 'q' : '', b, F.lv) + '">' + t('继续复习', 'Continue the review') + ' →</a>' + home;
    return home;
  }
  // From one part of the review to the next in the same history entry: the browser's Back leaves the review whole.
  function rvGo(u) {
    try { if (FROM && FROM.live) sessionStorage.setItem('jp_rv_live', '1'); } catch (e) {}
    if (u.split('#')[0] === location.pathname) { history.replaceState(null, '', u); location.reload(); } else location.replace(u);
  }
  // The options' order (a reader, 2026-12-29: always in the same place, one remembers the place): as published the
  // first time, another one each time the question comes back. It hangs on the last answer from before this set, so a
  // reload and 上一题 show the same. What is kept and counted is always the published place (data-i). Heard options
  // and labels (A–D of a table) stay as they are; so do mock tests and the lists of answered questions.
  function ordOf(q) {
    var o = q.options.map(function (x, i) { return i; }), t0 = S.session ? S.session.t : now() + 1, last = 0;
    if (isCk(q) || q.options.every(function (x) { return /^\s*[A-DＡ-Ｄ①-④]\s*$/.test(x); })) return o;
    (S.answers[q.id] || []).forEach(function (a) { if (a.t < t0) last = Math.max(last, a.t); });
    return last ? mixed(o, q.id + ':' + last) : o;
  }
  // The same in the app (lib/rules/order.dart).
  function mixed(o, seed) {
    var h = 2166136261, i, j, x;
    for (i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
    for (i = o.length - 1; i > 0; i--) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; j = (h >>> 16) % (i + 1); x = o[i]; o[i] = o[j]; o[j] = x; }
    return o;
  }
  // The order the question on the screen is shown in, and the number an option has there.
  function shownOf(q) { var c = curs && curs[q.id] || cur; return c && c.q === q && c.o || q.options.map(function (x, i) { return i; }); }
  function numOf(q, i) { return shownOf(q).indexOf(i) + 1; }
  function optsHtml(q, o, act) {
    return o.map(function (i, k) { return '<li><button class="q-opt" data-act="' + act + '" data-i="' + i + '"><span class="q-num">' + (k + 1) + '</span><span class="q-otext">' + q.options[i] + '</span></button></li>'; }).join('');
  }
  // base = the set a redo of its misses came from ({ kind, label }): 再来一组 after the redo goes on with that one.
  function start(kind, list, label, base) {
    if (!list.length) return;
    list = orderHook(kind, list);
    S.session = { kind: kind, label: label || '', level: WRONG ? '' : LEVEL, ids: list.map(function (q) { return q.id; }), i: 0, res: [], t: now() };
    app._fresh = null;
    if (!WRONG) S.session.src = setKey(kind);
    if (kind === 'daily') { S.session.n = setSize(); S.session.mx = +mixReview(); }   // waiting()
    if (FROM) S.session.from = { k: FROM.k, u: FROM.u };
    if (FROM && FROM.k === 'today') { S.session.from.b = FROM.b; S.session.from.q = FROM.q; S.session.from.lv = FROM.lv; S.session.run = T.run('q', FROM.lv).s; }
    if (base) S.session.base = base;
    save();
    track('quiz_start', { kind: kind, size: list.length, level: LEVEL });
    ask();
  }
  // ask() shows the current question; ask(n) with n < s.i shows an answered
  // one again, read-only, with the reader's answer and the explanation.
  function ask(at) {
    view(false);
    var s = S.session, idx = at == null ? s.i : at;
    if (idx >= s.i) idx = s.i;
    if (idx >= s.ids.length) return summary();
    keepAddr(1);
    var q = Q[s.ids[idx]];
    if (WRONG) setLv(q.id);
    curs = null;
    if (q.passage) {
      var group = [];
      for (var j = idx; j < s.ids.length && Q[s.ids[j]].passage === q.passage && (idx >= s.i || j < s.i); j++) group.push(Q[s.ids[j]]);
      if (group.length > 1) return askPassage(group, idx);
    }
    cur = { q: q, start: Date.now(), picked: [null, null, null, null], guess: false, done: false, o: ordOf(q) };
    var h = topBar(idx, 1, q) + freshLine() +
      '<div class="q-card">' + (q.pre ? '<p class="q-pre-line"><span class="q-pre">' + t(q.pre + ' 预习', q.pre + ' preview') + '</span> ' + t('这道题考的是 ' + q.pre + ' 语法，课文里提前学过', 'this tests ' + q.pre + ' grammar, taught early in the lessons') + '</p>' : '') + (isCk(q) ? '' : passageHtml(q) + '<div class="q-stem" lang="ja">' + stemHtml(q) + '</div>');
    if (isCk(q)) h += ckQuestion(q);
    else if (q.type === 'narabe') {
      h += '<p class="q-muted q-hint">' + t('按顺序点选项填进空格，点空格可以撤回。选出 ★ 处的词。', 'Tap the pieces in order to fill the blanks; tap a blank to undo. The answer is what goes in ★.') + '</p>' +
        '<div class="q-pieces" lang="ja">' + cur.o.map(function (i) { return '<button class="q-piece" data-act="piece" data-i="' + i + '">' + q.options[i] + '</button>'; }).join('') + '</div>';
    } else {
      h += '<ol class="q-opts" lang="ja">' + optsHtml(q, cur.o, 'opt') + '</ol>';
    }
    h += '<div class="q-actions">' + (q.type === 'narabe' ? '<button class="q-btn q-btn-primary" data-act="submit" disabled>' + t('提交', 'Submit') + '</button>' : '') +
      '<button class="q-btn q-idk" data-act="idk">' + t('不会', 'I don’t know') + '</button></div>' +
      // the tip for this kind of question sits under the options, out of the way (it was a band above the question until 12-18)
      tipLine(q) + '<div class="q-feedback" aria-live="polite"></div></div>';
    app.innerHTML = h;
    if (idx < s.i) replay([q], idx + 1);
    toTop();
  }
  // Over the first question of a lesson's set taken up again: it is the unfinished one, and a new one can be had.
  function freshLine() {
    if (!app._fresh) return '';
    var s = S.session, h = '<p class="q-resline">' + t('接着上次没做完的这一组（已做 ' + s.i + ' / ' + s.ids.length + ' 题）', 'Going on with your unfinished set (' + s.i + ' of ' + s.ids.length + ' done)') + ' <button class="q-link" data-act="fresh" data-k="' + app._fresh.join(' ') + '">' + t('换一组新的', 'Start a new one') + '</button></p>';
    app._fresh = null;
    return h;
  }
  function groupCount(n, all) { return t('已选 ' + n + ' / ' + all + ' 题，全部选完后一起看答案', n + ' of ' + all + ' answered — the answers show once all are done'); }
  // A pick (or 不会) in a passage group: kept until the whole group is checked,
  // and it can still be changed.
  function pickInGroup(choice) {
    cur.pend = choice; cur.hasPend = true;
    var box = root();
    box.querySelectorAll('.q-opt').forEach(function (b) { b.classList.toggle('q-picked', choice != null && +b.getAttribute('data-i') === choice); });
    var idk = box.querySelector('[data-act="idk"]'); if (idk) idk.classList.toggle('q-on', choice == null);
    var ids = Object.keys(curs), n = ids.filter(function (id) { return curs[id].hasPend; }).length;
    var go = app.querySelector('[data-act="group-submit"]'); if (go) go.disabled = n < ids.length;
    var cnt = app.querySelector('.q-group-n'); if (cnt) cnt.textContent = groupCount(n, ids.length);
    var next = ids.filter(function (id) { return !curs[id].hasPend; })[0];
    if (next) cur = curs[next];   // the keyboard goes on to the next open question
  }
  function submitGroup() {
    var ids = Object.keys(curs);
    if (ids.some(function (id) { return !curs[id].hasPend; })) return;
    var go = app.querySelector('.q-group-go'); if (go) go.remove();
    // The sub-questions share one stretch of time: split it, or a passage with
    // three questions counts its reading time three times in 用时.
    var now = Date.now(), share = (now - Math.min.apply(null, ids.map(function (id) { return curs[id].start; }))) / ids.length;
    ids.forEach(function (id) { cur = curs[id]; cur.start = now - share; submit(cur.pend); });
    var first = app.querySelector('.q-sub'); if (first) first.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  // One test-taking tip per question type, folded under the top bar (open state
  // kept in prefs.tip); the long version with past-paper figures is the guide
  // /jlpt-test-tips/. Method only, never a hint at this question's answer.
  var TIPS = {
    kanji: ['先看整个词再看选项：浊音、促音（っ）、长音是最常见的陷阱。', 'Read the whole word before the options: voicing, small っ and long vowels are the usual traps.'],
    hyouki: ['选项多是同音不同字，用汉字的意思排除，不要只凭字形。', 'The options are mostly same-sound kanji: rule them out by meaning, not by shape.'],
    gokeisei: ['考过的前缀、后缀会反复考：「不・無・未」「〜性・〜化・〜風」一类先背熟。', 'Prefixes and suffixes repeat across tests: learn the common ones (不・無・未, 〜性・〜化・〜風) first.'],
    bunmyaku: ['先看空格前后的搭配（助词、动词），再看整句意思。', 'Check the words right around the blank (particle, verb) first, then the meaning of the whole sentence.'],
    iikae: ['找意思最接近的，不是字面最像的；正确选项往往并不是最长的那个。', 'Look for the closest meaning, not the closest wording; the right option is often not the longest.'],
    youhou: ['把词代进每个句子读一遍，先排除词性或搭配接不上的。', 'Read the word in each sentence; drop the ones where its part of speech or collocation can’t fit.'],
    bunpou: ['先看空格前后的接续形式，接不上的选项直接排除，再比意思。', 'Check what form comes before and after the blank; drop options that can’t connect, then compare meanings.'],
    narabe: ['靠语法接续，不靠句意：先把能接上的两块连起来，最后再定 ★。', 'Go by grammar, not meaning: join the two pieces that must connect first, then place ★.'],
    bunshou: ['看前后两句的逻辑关系：转折、因果、举例。接续词是常考点。', 'Look at how the sentences before and after relate — contrast, cause, example. Connectives are tested a lot.'],
    short: ['先看问题再读文章，回到文中定位答案的那一句。', 'Read the question first, then find the sentence in the passage that answers it.'],
    mid: ['先看问题再读文章；每段读完想一下这段在说什么。', 'Question first; after each paragraph, sum up what it said.'],
    long: ['先看所有问题，问题顺序大体跟文章顺序一致。', 'Read all the questions first; they mostly follow the order of the text.'],
    tougou: ['分别找出两篇文章对同一问题的立场，再比较异同。', 'Find each text’s position on the same point, then compare.'],
    shuchou: ['作者的主张多在最后一两段，注意「〜のではないか」「〜べきだ」。', 'The author’s view is usually in the last paragraph or two; watch for 〜のではないか and 〜べきだ.'],
    info: ['先看问题里的条件，只在表格里找符合条件的那一行，不用通读。', 'Take the conditions from the question and look only for the matching row; no need to read it all.'],
    kadai: ['问的多是「先做什么」：盯住「まず」「先に」「〜てから」，不是最后的决定。', 'It usually asks what to do first: listen for まず, 先に, 〜てから — not for the last decision.'],
    point: ['先听清问题问什么（理由？时间？），然后专听那一点。', 'Catch what the question asks (a reason? a time?), then listen for just that.'],
    gaiyou: ['听整体意思，说话人的主张常在开头和结尾。', 'Listen for the gist; the speaker’s point is usually at the start and the end.'],
    hatsuwa: ['看图想场景：谁对谁说，是请求、道歉还是邀请。', 'Picture the scene: who is speaking to whom, and is it a request, an apology or an invitation.'],
    sokuji: ['用排除法把三选一变成二选一：先划掉答非所问的，道歉类的回应常是答案。', 'Turn three into two: drop the reply that doesn’t answer, and an apology is often right.'],
    ctougou: ['边听边记：每个选项被说到的优缺点，讨论最多的常是答案。', 'Take notes on each option’s pros and cons; the one discussed most is often the answer.'],
  };
  // Where the past papers say a level works differently (jlpt-test-tips figures).
  var TIPS_LOW = {
    kadai: ['N5・N4 听到最后：对话里最后定下来的那件事多半就是答案。', 'At N5 and N4, listen to the end: what gets settled last is usually the answer.'],
    sokuji: ['用排除法把三选一变成二选一：先划掉答非所问的；照搬题目原词的选项多半是陷阱。', 'Turn three into two: drop the reply that doesn’t answer; an option that just repeats a word from the prompt is usually a trap.'],
  };
