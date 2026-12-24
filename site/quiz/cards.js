

  // ─── Flashcards (/n5-cards/) ───
  // One grammar point (data from build-anki.js) gives up to two cards, each
  // switchable in settings:
  //   recognition (key = id)    the pattern → meaning, rules, examples
  //   fill-in     (key = id|c)  an example with its grammar blanked and the
  //                             translation as the hint → the full sentence
  // Scheduled like Anki: new cards go through two short learning steps, then
  // review intervals grow by the card's ease. State: S.cards[key] = { s:
  // 'learn' | 'review', step, due (ms), ivl (days), ease, lapses };
  // S.cardDays[date] = { n: new cards started, r: reviews }.
  var CARD_STEPS = [60e3, 10 * 60e3];    // learning steps: 1 min, 10 min
  var MIN_EASE = 1.3, DAY_MS = 86400e3;
  var C = [], cq = null;                  // all grammar points; the card on screen { key, c, kind, ex }
  function cardsLoad() {
    window.addEventListener('hashchange', function () { if (location.hash === '#today' && !CTD) location.reload(); });
    if (location.hash === '#today') { CTD = {}; from('today', '', {}, T.came(T.back('', EN).u)); view(false); app.innerHTML = '<p class="q-muted q-loading">' + t('载入中…', 'Loading…') + '</p>'; }
    fetch(app.getAttribute('data-src')).then(function (r) { return r.json(); }).then(function (d) { C = d; if (CTD) return cardsToday(true); return T.load(null, GIX).then(cardsHome); }).catch(loadFail);
  }
  // ─── 背语法 of the home page: /nX-cards/#today (aileen, Phase 5.3.2, 2026-12-24) ───
  // The same cards and buttons, begun at once: what is due of this level, points added to 语法本 with them — T.take('g')
  // in today.js, at most 15 at a time —, then today's new cards, then the ones just met once more. Leaving it leads home; a
  // reload, or opening it again, goes on with what is left. The numbers of this page's own start (cardQueue()) are the same
  // ones, T.study('g'), without the limit of 15 (Phase 5.3.3: of this level only, both).
  var CTD = null;
  function cardsToday(first) {
    var fail = function () { app.innerHTML = '<p class="q-muted">' + t('没有载入成功，学习记录没有受影响。', 'Couldn’t load the cards; your record is as it was.') + '</p><p class="q-next"><button class="q-btn q-btn-primary" data-act="c-more">' + t('重试', 'Try again') + '</button> <button class="q-btn" data-act="c-home">' + backTx() + '</button></p>'; };
    return Promise.all([T.load(null, GIX), first ? T.sync() : null]).then(function () { T.take('g', true, LEVEL); track('cards_start', { level: LEVEL, from: 'home', kinds: (cardKinds().r ? 'r' : '') + (cardKinds().c ? 'c' : '') }); nextCard(); }).catch(fail);
  }
  function unitOf(x) {   // [key, level] → a card to show
    var id = x[0].replace(/\|c$/, ''), c = C.filter(function (c) { return c.id === id; })[0], z = x[0] !== id;
    return c && (!z || (c.cloze && c.cloze.length)) ? { key: x[0], c: c, kind: z ? 'c' : 'r' } : null;
  }
  function unitsOf(xs) { return xs.map(unitOf).filter(Boolean); }
  function byDue(a, b) { return ((S.cards[a.key] || {}).due || 0) - ((S.cards[b.key] || {}).due || 0); }
  function todayQueue() {
    var q = T.take('g', false, LEVEL);
    return queueOf(unitsOf(q.g.concat(q.c)), unitsOf(q.pend), q.more);
  }
  // run = the due ones to go through, learn = begun today and not learned to the end → { all, due, fresh, learning, rev }.
  function queueOf(run, learn, more) {
    var W = T.study('g', LEVEL), n = Date.now(), have = {};
    T.due(S, LEVEL).g.forEach(function (x) { have[x[0]] = 1; });
    // a card missed in this run comes again within minutes, like the new ones
    for (var k in AGAIN) if (S.cards[k] && S.cards[k].s === 'learn' && !learn.concat(run).some(function (u) { return u.key === k; })) learn.push(AGAIN[k]);
    return { all: run, rev: run.length, due: run.concat(learn.filter(function (u) { return S.cards[u.key].due <= n; })).sort(byDue), fresh: units().filter(function (u) { return !S.cards[u.key] && !have[u.key]; }).slice(0, Math.max(W.fresh, CTD || !XTRA ? 0 : XTRA - T.newToday(S, LEVEL))), learning: learn, more: more, day: W };
  }
  var AGAIN = {};   // cards graded in this visit, by key
  function todayEnd() {
    view(false); cq = null;
    var q = T.take('g', false, LEVEL), n = q.more + q.g.length + q.c.length, u = cardKinds().c || q.c.length, d = CTD.did || { n: 0, r: 0 };
    var b = function (act, tx, main) { return '<button class="q-btn' + (main ? ' q-btn-primary' : '') + '" data-act="' + act + '">' + tx + '</button>'; };
    var did = [d.r ? t('复习 ' + d.r + (u ? ' 张' : ' 个'), d.r + ' reviewed') : '', d.n ? t('新学 ' + d.n + (u ? ' 张' : ' 个'), d.n + ' new') : ''].filter(Boolean).join(' · ');
    app.innerHTML = '<div class="q-card q-cd-end"><h2>' + (n ? t('这一轮学完了', 'Round done') : ICO_DONE + t('今日语法学习已完成', 'Today’s grammar is done')) + '</h2>' + (did ? '<p>' + did + '</p>' : '') +
      (n ? '<p class="q-muted">' + t('还有 ' + n + (u ? ' 张语法卡' : ' 个语法点') + '待复习。', n + ' more to review.') + '</p>' : '') +
      '<p class="q-next">' + (n ? b('c-more', t('继续复习', 'Continue the review') + ' →', 1) + ' ' : '') + b('c-home', backTx(), !n) + '</p></div>';
    toTop();
  }
  function cday() { return S.cardDays[today()] || (S.cardDays[today()] = { n: 0, r: 0 }); }
  // The study plan (T.goal(), site/plan.js): new cards a day, 0 while they are paused (仅复习).
  function newLimit() { var g = T.goal(S); return g.gp ? 0 : g.g; }
  var XTRA = 0;   // new cards asked for by hand while they are paused: up to this many begun today
  function cardKinds() { var k = S.prefs.cardKinds || { r: true, c: false }; return (k.r || k.c) ? k : { r: true, c: false }; }
  // Every enabled card, recognition before fill-in for the same point.
  function units() {
    var k = cardKinds(), out = [];
    C.forEach(function (c) {
      if (k.r) out.push({ key: c.id, c: c, kind: 'r' });
      if (k.c && c.cloze && c.cloze.length) out.push({ key: c.id + '|c', c: c, kind: 'c' });
    });
    return out;
  }
  function cardQueue() {
    if (CTD) return todayQueue();
    var D = T.due(S, LEVEL), q = queueOf(unitsOf(D.g.concat(D.c)), unitsOf(D.pg), 0), n = Date.now();
    q.all = units();
    q.all.forEach(function (u) { var x = S.cards[u.key]; if (x && x.s === 'learn' && x.due > n && !q.learning.some(function (l) { return l.key === u.key; })) q.learning.push(u); });   // missed in a review, back within minutes
    return q;
  }
  // The deck's home (aileen, 2026-12-22: Phase 4.3): today's work first — what is due, what is new, one button —, then
  // the long-term figures. Nothing else on the page (Phase 4.3.1).
  var ICO_SET = ico('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>');
  var ICO_INFO = ico('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>');
  var cdSet = false, cdTip = false;   // 学习设置 / the note on 已熟记 open: kept when a change draws the page again
  function cardsHome() {
    var was = document.body.classList.contains('quiz-busy'), act = document.activeElement, foc = act && app.contains(act) && act.getAttribute('data-act') ? '[data-act="' + act.getAttribute('data-act') + '"]' + (act.getAttribute('data-k') ? '[data-k="' + act.getAttribute('data-k') + '"]' : '') : '';
    view(true); cq = null;
    var q = cardQueue(), k = cardKinds(), now = Date.now(), all = q.all.length;
    var seen = q.all.filter(function (u) { return S.cards[u.key]; }).length;
    var mature = q.all.filter(function (u) { var x = S.cards[u.key]; return x && x.s === 'review' && x.ivl >= 21; }).length;
    var nextDue = q.all.map(function (u) { return S.cards[u.key] && S.cards[u.key].due; }).filter(function (x) { return x && x > now; }).sort(function (a, b) { return a - b; })[0];
    var begun = q.all.some(function (u) { var x = S.cards[u.key]; return x && x.t && new Date(x.t).toDateString() === new Date(now).toDateString(); });
    // cards still in their short learning steps that nextCard() would show at once
    var soon = q.rev || q.fresh.length ? 0 : q.learning.filter(function (u) { return S.cards[u.key].due - now < 20 * 60e3; }).length;
    // A point is one card unless fill-in cards are on: then it is counted in points, as on the home page.
    var cz = k.c, u = cz ? ' 张' : ' 个', ue = function (n) { return (cz ? 'card' : 'point') + (n === 1 ? '' : 's'); }, G = T.goal(S);
    var todo = q.fresh.length + q.rev + soon, cards = function (n) { return t(n + u, n + ' ' + ue(n)); };
    var h = '<section class="cd-today" aria-labelledby="cd-t"><div class="cd-h"><h2 id="cd-t">' + t('今日任务', 'Today') + '</h2><button type="button" class="q-link cd-setb" data-act="c-set" aria-expanded="' + cdSet + '" aria-controls="cd-set">' + ICO_SET + t('学习设置', 'Settings') + '</button></div>' +
      '<div class="q-settings cd-set" id="cd-set"' + (cdSet ? '' : ' hidden') + '>' +
      '<fieldset class="q-kinds"><legend>' + t('卡片类型', 'Card types') + '</legend>' +
      '<label><input type="checkbox" data-act="c-kind" data-k="r"' + (k.r ? ' checked' : '') + '> <b>' + t('认卡', 'Recognition') + '</b> <span class="q-muted">' + t('看语法点，想含义和用法', 'see the pattern, recall what it means and how it’s used') + '</span></label>' +
      '<label><input type="checkbox" data-act="c-kind" data-k="c"' + (k.c ? ' checked' : '') + '> <b>' + t('填空卡', 'Fill-in') + '</b> <span class="q-muted">' + t('看例句和翻译，想挖掉的语法部分（学过再开）', 'see a sentence and its translation, recall the missing grammar (best after recognition)') + '</span></label></fieldset>' +
      '<p class="cd-plan">' + t(cz ? '每日新学语法卡' : '每日新学语法点', cz ? 'New cards a day' : 'New points a day') + ' <button type="button" class="q-btn" data-act="c-plan">' + (G.gp ? t('仅复习', 'Review only') : t(G.g + u, G.g)) + ' ›</button></p>' +
      '<p class="q-muted">' + t('进度和练习题记录存在一起，可以在练习页导出备份。', 'Progress is stored with your practice record; export it from the practice page.') + '</p></div>' +
      '<p class="cd-lead">' + t('根据你的记忆情况，系统会自动安排新卡学习和复习。', 'New cards and reviews are planned for you from how well you remember.') + '</p>' +
      '<div class="cd-do"><dl class="cd-n"><div><dt>' + t('待复习', 'To review') + '</dt><dd><b>' + q.rev + '</b> ' + t(u.slice(1), ue(q.rev)) + '</dd></div><div><dt>' + t(cz ? '今日新卡' : '今日新学', 'New today') + '</dt><dd><b>' + q.fresh.length + '</b> ' + t(u.slice(1), ue(q.fresh.length)) + '</dd></div></dl>';
    if (todo) h += '<button class="q-btn q-btn-primary q-btn-big" data-act="c-start">' + (begun ? t('继续学习', 'Continue') : q.fresh.length ? t('开始学习', 'Start studying') : t('开始复习', 'Start reviewing')) + '</button></div>' +
      (soon ? '<p class="cd-note">' + t('刚学的 ' + soon + u + '还要再看一遍。', cards(soon) + ' you just met ' + (soon === 1 ? 'needs' : 'need') + ' one more look.') + '</p>' : '');
    else h += '<p class="cd-done">' + ICO_DONE + '<b>' + (G.gp && !begun ? t('今日暂无待复习', 'Nothing due today') : t('今日任务已完成', 'All done for today')) + '</b></p></div><p class="cd-note">' +
      (G.gp ? t('已暂停新学，到期内容仍会正常安排复习。', 'New ones are paused; what falls due still comes back for review. ') : '') +
      (!G.gp && seen < all && !q.day.out ? t('今天的 ' + LEVEL + (cz ? ' 新卡' : ' 新语法点') + '已达到上限 ' + newLimit() + u + '。', 'You’ve reached today’s limit of ' + newLimit() + ' new ' + LEVEL + ' ' + ue(newLimit()) + '. ') : '') +
      (nextDue ? t('下一张复习：', 'Next review: ') + new Date(nextDue).toLocaleString(EN ? 'en' : 'zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '') + '</p>' +
      (G.gp && !q.day.out ? '<p class="cd-note"><button type="button" class="q-btn" data-act="c-extra">' + t('自己再学 ' + G.g + u, 'Learn ' + G.g + ' new anyway') + '</button></p>' : '');
    var pc = !all ? 0 : seen === all ? 100 : seen ? Math.min(99, Math.max(1, Math.round(seen / all * 100))) : 0;
    h += '</section><section class="cd-deck" aria-labelledby="cd-d"><h2 id="cd-d">' + t('学习进度', 'Progress') + '</h2>' +
      '<p class="cd-p"><span>' + t('已学习 <b>' + seen + ' / ' + all + '</b>' + u, '<b>' + seen + ' / ' + all + '</b> ' + ue(all) + ' studied') + '</span><span>' + pc + '%</span></p>' +
      '<div class="q-cardbar" role="progressbar" aria-label="' + t('已学习', 'Studied') + '" aria-valuemin="0" aria-valuemax="' + all + '" aria-valuenow="' + seen + '"><i style="width:' + (all ? Math.round(seen / all * 1000) / 10 : 0) + '%"></i></div>' +
      '<p class="cd-s">' + t('未学习 ' + (all - seen) + u, (all - seen) + ' not started') + ' · ' + t('已熟记 ' + mature + u, mature + ' well known') + '<button type="button" class="cd-i" data-act="c-mi" aria-expanded="' + cdTip + '" aria-controls="cd-mi" aria-label="' + t('已熟记是什么意思', 'What “well known” means') + '">' + ICO_INFO + '</button>' + (k.c ? ' <span>' + (k.r ? t('（认卡和填空卡一起计算）', '(recognition and fill-in cards together)') : t('（只算填空卡）', '(fill-in cards only)')) + '</span>' : '') + '</p><p class="cd-it" id="cd-mi"' + (cdTip ? '' : ' hidden') + '>' + t('一张卡的复习间隔达到 21 天，就算已熟记。之后选了「忘了」会重新学，间隔回到 21 天再算。', 'A card counts as well known once its review interval reaches 21 days. Press Again later and it stops counting until it is back at 21 days.') + '</p></section>';
    app.innerHTML = h;
    if (was) window.scrollTo(0, 0);
    else if (foc) { var el = app.querySelector(foc); if (el) el.focus({ preventScroll: true }); }
  }
  // A fill-in hint: the translation without the "→ usage" note that would give it away.
  function hint(e) { return String((EN ? e.en : e.zh) || '').split(/\s*→/)[0]; }
  function nextCard() {
    view(false);
    var q = cardQueue(), n = Date.now();
    // Due learning/review cards first; a new card when nothing is due; a learning
    // card due within a few minutes rather than ending the session early.
    var u = q.due[0] || q.fresh[0];
    if (!u) u = q.learning.filter(function (x) { return S.cards[x.key].due - n < 20 * 60e3; }).sort(function (a, b) { return S.cards[a.key].due - S.cards[b.key].due; })[0];
    if (!u) { cq = null; track('cards_done', { level: LEVEL }); return CTD ? todayEnd() : cardsHome(); }
    var c = u.c, x = S.cards[u.key];
    cq = { key: u.key, c: c, kind: u.kind, lv: LEVEL, u: u, ex: u.kind === 'c' ? c.cloze[Math.floor(Math.random() * c.cloze.length)] : null };
    var h = '<div class="q-top"><button class="q-link" data-act="c-home">‹ ' + backTx() + '</button><span class="q-muted">' + t('新 ', 'New ') + q.fresh.length + ' · ' + t('待复习 ', 'Due ') + q.due.length + '</span></div>' +
      '<div class="q-card q-flash"><p class="q-muted q-flash-tag">' + (u.kind === 'c' ? t('填空', 'Fill-in') + ' · ' : '') + (x ? (x.s === 'learn' ? t('学习中', 'Learning') : t('复习', 'Review')) : t('新卡', 'New')) + ' · ' + c.lesson.replace('lesson', 'Lesson ') + '</p>';
    if (u.kind === 'c') {
      h += '<div class="q-flash-cloze" lang="ja">' + cq.ex.ja.replace(/<b class="cl">[\s\S]*?<\/b>/g, '<span class="q-cl">？</span>') + '</div>' +
        '<p class="q-flash-hinttext">' + esc(hint(cq.ex)) + '</p>' +
        '<p class="q-muted q-flash-hint">' + t('想一想：空的地方是什么？', 'What goes in the gap?') + '</p>';
    } else {
      h += '<div class="q-flash-term" lang="ja">' + esc(bi(c.term)) + '</div>' +
        '<p class="q-muted q-flash-hint">' + t('想一想：什么意思？怎么接续？举个例句。', 'Think: what does it mean, what does it attach to, an example?') + '</p>';
    }
    h += '<div class="q-flash-back" hidden></div>' +
      '<div class="q-next"><button class="q-btn q-btn-primary q-btn-big" data-act="c-show">' + t('显示答案', 'Show answer') + '</button></div></div>';
    app.innerHTML = h;
    toTop();
  }
  function ivlLabel(ms) {
    if (ms < 3600e3) return Math.max(1, Math.round(ms / 60e3)) + t('分钟', 'm');
    if (ms < DAY_MS) return Math.round(ms / 3600e3) + t('小时', 'h');
    var d = Math.round(ms / DAY_MS);
    return d < 31 ? d + t('天', 'd') : Math.round(d / 30) + t('个月', 'mo');
  }
  // What each button would do to card state x (null = new). Returns the new state.
  function schedule(x, grade) {
    var n = Date.now();
    x = x ? JSON.parse(JSON.stringify(x)) : { s: 'learn', step: 0, ivl: 0, ease: 2.5, lapses: 0, a: n };   // a: begun then, for the new ones of a day (today.js newToday())
    x.t = n;   // last graded: sync keeps the copy graded most recently
    if (x.s === 'learn') {
      if (grade === 0) { x.step = 0; x.due = n + CARD_STEPS[0]; }
      else if (grade === 1) x.due = n + CARD_STEPS[x.step] * 1.5;
      else if (grade === 3 || x.step + 1 >= CARD_STEPS.length) { x.s = 'review'; x.ivl = grade === 3 ? 4 : 1; x.due = n + x.ivl * DAY_MS; }
      else { x.step++; x.due = n + CARD_STEPS[x.step]; }
      return x;
    }
    if (grade === 0) { x.lapses++; x.ease = Math.max(MIN_EASE, x.ease - 0.2); x.ivl = Math.max(1, Math.round(x.ivl * 0.3)); x.s = 'learn'; x.step = 1; x.due = n + CARD_STEPS[1]; return x; }
    if (grade === 1) { x.ease = Math.max(MIN_EASE, x.ease - 0.15); x.ivl = Math.max(x.ivl + 1, Math.round(x.ivl * 1.2)); }
    else if (grade === 2) x.ivl = Math.max(x.ivl + 1, Math.round(x.ivl * x.ease));
    else { x.ease += 0.15; x.ivl = Math.max(x.ivl + 2, Math.round(x.ivl * x.ease * 1.3)); }
    x.due = n + x.ivl * DAY_MS;
    return x;
  }
  // 接続 (c.form = { zh: [...], en: [...] }), one line per pattern.
  function formHtml(c) {
    var f = c.form && (EN ? c.form.en : c.form.zh);
    return f && f.length ? '<div class="q-flash-form"><span class="q-muted">' + t('接续', 'Form') + '</span><div lang="ja">' + f.map(function (x) { return '<div>' + esc(x) + '</div>'; }).join('') + '</div></div>' : '';
  }
  function audioBtn(a) { return a ? ' <button class="q-link" data-act="c-audio" data-k="' + esc(a) + '" aria-label="' + t('播放', 'Play') + '">🔊</button>' : ''; }
  function showBack() {
    var c = cq.c, x = S.cards[cq.key], back = app.querySelector('.q-flash-back');
    var h = '';
    if (cq.kind === 'c') {
      // The sentence with the answer filled in and highlighted, then the point.
      app.querySelector('.q-flash-cloze').innerHTML = cq.ex.ja + audioBtn(cq.ex.audio);
      app.querySelector('.q-flash-hinttext').textContent = (EN ? cq.ex.en : cq.ex.zh) || '';
      h += '<p class="q-flash-pt"><b lang="ja">' + esc(bi(c.term)) + '</b>' + (bi(c.desc) ? ' — ' + esc(bi(c.desc)) : '') + '</p>' + formHtml(c);
      var others = c.cloze.filter(function (e) { return e !== cq.ex; }).slice(0, 2);
      if (others.length) h += '<ul class="q-flash-ex">' + others.map(function (e) { return '<li><span lang="ja">' + e.ja + '</span>' + audioBtn(e.audio) + '<br><span class="q-muted">' + esc(EN ? e.en : e.zh) + '</span></li>'; }).join('') + '</ul>';
    } else {
      if (bi(c.desc)) h += '<p class="q-flash-desc">' + esc(bi(c.desc)) + '</p>';
      h += formHtml(c);
      // meaning is HTML built from the lesson markdown (tables, bold, lists).
      if (bi(c.meaning)) h += '<div class="q-flash-meaning">' + bi(c.meaning) + '</div>';
      if (c.ex.length) h += '<ul class="q-flash-ex">' + c.ex.map(function (e) {
        return '<li><span lang="ja">' + e.ja + '</span>' + audioBtn(e.audio) + '<br><span class="q-muted">' + esc(EN ? e.en : e.zh) + '</span></li>';
      }).join('') + '</ul>';
    }
    h += '<p class="q-refs">' + ICO_BOOK + '<a href="' + LESSON_BASE + c.lesson + '/" target="_blank" rel="noopener">' + t('看课文', 'Open the lesson') + '</a> · <a href="' + LESSON_BASE + cq.lv.toLowerCase() + '-practice/#lesson=' + c.lesson + '" target="_blank" rel="noopener">' + t('练这一课的题', 'Practice this lesson') + '</a></p>';
    back.innerHTML = h; back.hidden = false;
    app.querySelector('.q-flash-hint').hidden = true;
    var names = [t('忘了', 'Again'), t('难', 'Hard'), t('记得', 'Good'), t('简单', 'Easy')];
    app.querySelector('.q-next').innerHTML = '<div class="q-grades">' + names.map(function (nm, g) {
      return '<button class="q-btn q-grade q-grade-' + g + '" data-act="c-grade" data-k="' + g + '"><b>' + nm + '</b><small>' + ivlLabel(schedule(x, g).due - Date.now()) + '</small></button>';
    }).join('') + '</div>';
  }
  function grade(g) {
    var wasNew = !S.cards[cq.key];
    S.cards[cq.key] = schedule(S.cards[cq.key], g);
    if (wasNew) cday().n++; else cday().r++;
    if (CTD) { CTD.did = CTD.did || { n: 0, r: 0 }; if (!AGAIN[cq.key]) { if (wasNew) CTD.did.n++; else CTD.did.r++; } }   // counted once, however often it comes back
    AGAIN[cq.key] = cq.u;
    save();
    track('card_grade', { level: cq.lv, grade: g, isNew: wasNew, kind: cq.kind });
    nextCard();
  }
  if (CARDS) {
    app.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var act = el.getAttribute('data-act');
      if (act === 'c-start') { track('cards_start', { level: LEVEL, kinds: (cardKinds().r ? 'r' : '') + (cardKinds().c ? 'c' : '') }); nextCard(); }
      else if (act === 'c-set') { cdSet = !cdSet; el.setAttribute('aria-expanded', cdSet); document.getElementById('cd-set').hidden = !cdSet; track('cards_settings', { level: LEVEL, on: cdSet ? 1 : 0 }); }
      else if (act === 'c-mi') { cdTip = !cdTip; el.setAttribute('aria-expanded', cdTip); document.getElementById('cd-mi').hidden = !cdTip; if (cdTip) track('cards_open', { level: LEVEL, k: 'mature' }); }
      else if (act === 'c-home') { if (!leave()) cardsHome(); }
      else if (act === 'c-more') cardsToday();
      else if (act === 'c-plan') T.openPlan({ lv: LEVEL, en: EN, index: GIX, from: 'cards', focus: '[data-act="c-plan"]', done: function () { S = load(); RAW = rawNow(); if (AT_HOME) cardsHome(); } });
      else if (act === 'c-extra') { XTRA = T.newToday(S, LEVEL) + T.goal(S).g; nextCard(); }
      else if (act === 'c-show') showBack();
      else if (act === 'c-grade') grade(+el.getAttribute('data-k'));
      else if (act === 'c-audio') sayCard(el);
    });
    app.addEventListener('change', function (e) {
      var act = e.target.getAttribute('data-act');
      if (act === 'c-kind') {
        var k = cardKinds(); k = { r: k.r, c: k.c };
        k[e.target.getAttribute('data-k')] = e.target.checked;
        if (!k.r && !k.c) { e.target.checked = true; return; }    // keep at least one
        S.prefs.cardKinds = k; save(); cardsHome();
        track('cards_kinds', { level: LEVEL, kinds: (k.r ? 'r' : '') + (k.c ? 'c' : '') });
      }
    });
    document.addEventListener('keydown', function (e) {
      if (!cq || e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input, select, textarea')) return;
      var show = app.querySelector('[data-act="c-show"]');
      if (show && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); showBack(); }
      else if (!show && /^[1-4]$/.test(e.key)) grade(+e.key - 1);
    });
  }
