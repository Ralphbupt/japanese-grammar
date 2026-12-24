  function favList() {
    view(false);
    var every = favs();
    var groups = Object.keys(D.groups).filter(function (g) { return every.some(function (q) { return grpOf(q) === g; }); });
    if (groups.indexOf(favGroup) < 0) favGroup = '';
    var list = favGroup ? every.filter(function (q) { return grpOf(q) === favGroup; }) : every;
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button><span>' + t('我的收藏 · ', 'Saved · ') + every.length + t(' 题', '') + '</span><span></span></div><div class="q-card q-summary">';
    if (groups.length > 1) h += '<div class="q-filter" role="group" aria-label="' + t('按部分筛选', 'Filter by part') + '">' + [''].concat(groups).map(function (g) {
      var n = g ? every.filter(function (q) { return grpOf(q) === g; }).length : every.length;
      return '<button class="q-btn q-filter-btn" data-act="fav-group" data-k="' + g + '" aria-pressed="' + (g === favGroup) + '">' + (g ? esc(bi(D.groups[g])) : t('全部', 'All')) + ' <span class="q-muted">' + n + '</span></button>';
    }).join('') + '</div>';
    if (!every.length) h += '<p>' + t('还没有收藏。答完一道题后点 ☆ 收藏。', 'Nothing saved yet. After answering a question, tap ☆ Save.') + '</p>';
    else h += '<p><button class="q-btn q-btn-primary" data-act="fav-start" data-k="' + favGroup + '">' + (favGroup ? t('练收藏的' + bi(D.groups[favGroup]), 'Practise saved ' + bi(D.groups[favGroup])) : t('练收藏的题', 'Practise saved questions')) + '</button></p><ul class="q-sumlist">' + list.map(function (q) {
      var a = S.answers[q.id] || [], last = a[a.length - 1];
      var mine = !last ? '' : last.ok ? (last.g ? t('上次猜对', 'Last time: guessed right') : t('上次答对', 'Last time: right')) : last.c == null ? t('上次不会', 'Last time: didn’t know') : t('上次选 ', 'Last time: ') + '<span lang="ja">' + q.options[last.c] + '</span>';
      return '<li><div lang="ja" class="q-sumstem">' + sumLabel(q) + '</div>' +
        '<div class="q-muted">' + (mine ? mine + ' · ' : '') + t('答案 ', 'Answer: ') + '<span lang="ja">' + q.options[q.answer] + okjOf(q, q.answer) + '</span></div>' +
        '<details class="q-rl-more"><summary>' + t('解析', 'Explanation') + '</summary>' + (isCk(q) ? ckPlayer(q) + ckScript(q) : '') + whyHtml(q.why) + kjHtml(q) + (q.tr ? '<p class="q-muted">' + esc(bi(q.tr)) + '</p>' : '') + wholeHtml(q, D.passages) +
        pointsHtml(q) + '<button class="q-btn" data-act="unfav" data-k="' + q.id + '">' + t('取消收藏', 'Remove from saved') + '</button></details></li>';
    }).join('') + '</ul>';
    app.innerHTML = h + '</div>';
    toTop();
  }

  // 做过的题 (2026-12-18, a reader: "有些做过的题目想再去看看"): every question answered on
  // this page, latest first, under the day it was last answered. A row is light — its
  // options, the reader's choice and the explanation are written when it is opened
  // (dnFill), so a list of hundreds costs little. `#done` opens it (from /progress/).
  var dnGroup = '', dnMiss = false, dnShow = 40;
  function dnDay(ts) {
    var d = new Date(ts * 1000), a = new Date();
    var diff = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (diff <= 0) return t('今天', 'Today');
    if (diff === 1) return t('昨天', 'Yesterday');
    if (diff < 7) return t(diff + ' 天前', diff + ' days ago');
    var y = d.getFullYear() !== a.getFullYear();
    return EN ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate() + (y ? ', ' + d.getFullYear() : '')
      : (y ? d.getFullYear() + ' 年 ' : '') + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }
  function dnMissed(q) { return (S.answers[q.id] || []).some(function (a) { return !a.ok; }); }
  function doneList(from) {
    view(false);
    var every = ALL.filter(function (q) { return seen(q.id); }).sort(function (a, b) { return lastT(b.id) - lastT(a.id); });
    var groups = Object.keys(D.groups).filter(function (g) { return every.some(function (q) { return grpOf(q) === g; }); });
    if (groups.indexOf(dnGroup) < 0) dnGroup = '';
    var inG = dnGroup ? every.filter(function (q) { return grpOf(q) === dnGroup; }) : every, missN = inG.filter(dnMissed).length;
    if (!missN) dnMiss = false;
    var list = dnMiss ? inG.filter(dnMissed) : inG;
    if (from) { dnShow = 40; track('done_list', { level: LEVEL, from: from, n: every.length }); }
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + backTx() + '</button><span>' + t('做过的题 · ', 'Answered · ') + every.length + t(' 题', '') + '</span><span></span></div><div class="q-card q-summary q-dn">';
    // One row: the parts (one always chosen), then a single switch for "only the ones I missed"
    // (aileen, 2026-12-18: a second row "right and wrong | only missed" read as a second 全部).
    // With the switch on, the numbers on the parts count missed questions too.
    var pool = dnMiss ? every.filter(dnMissed) : every;
    h += '<div class="q-filter q-dn-filter" role="group" aria-label="' + t('筛选', 'Filter') + '">';
    if (groups.length > 1) h += [''].concat(groups).map(function (g) {
      var n = g ? pool.filter(function (q) { return grpOf(q) === g; }).length : pool.length;
      return '<button class="q-btn q-filter-btn" data-act="dn-group" data-k="' + g + '" aria-pressed="' + (g === dnGroup) + '"' + (n ? '' : ' disabled') + '>' + (g ? esc(bi(D.groups[g])) : t('全部', 'All')) + ' <span class="q-muted">' + n + '</span></button>';
    }).join('');
    if (missN) h += '<button class="q-btn q-dn-only" role="switch" data-act="dn-miss" data-k="' + (dnMiss ? '' : '1') + '" aria-checked="' + dnMiss + '">' + t('只看答错过的', 'Only ones I missed') + (dnMiss ? '' : ' <span class="q-muted">' + missN + '</span>') + '</button>';
    h += '</div>';
    if (!every.length) h += '<p>' + t('还没有做过题。', 'Nothing answered yet.') + '</p><p><button class="q-btn q-btn-primary" data-act="daily">' + t('做今日练习', 'Today’s practice') + '</button></p>';
    else {
      var day = '';
      h += '<p class="q-muted q-small">' + t('按最近一次作答的时间排，新的在前。点「答案和解析」看选项、你的选择和讲解。', 'Latest first, by when you last answered. Open “Answer and explanation” for the options, your choice and the explanation.') + '</p><ul class="q-sumlist">' + list.slice(0, dnShow).map(function (q) {
        var a = S.answers[q.id], last = a[a.length - 1], dl = dnDay(last.t), head = dl === day ? '' : '<li class="q-dn-day">' + dl + '</li>';
        day = dl;
        var mine = last.ok ? (last.g ? t('猜对', 'guessed right') : t('答对', 'right')) : last.c == null ? t('不会', 'didn’t know') : t('你选 ', 'you chose ') + '<span lang="ja">' + q.options[last.c] + '</span>';
        return head + '<li><div class="q-sumstem q-dn-stem"><span class="q-dn-mark ' + (last.ok ? 'q-v-ok">' + (last.g ? '△' : '✓') : 'q-v-bad">✗') + '</span><span lang="ja">' + sumLabel(q) + '</span></div>' +
          '<div class="q-muted q-dn-meta">' + esc(bi(D.types[q.type])) + ' · ' + mine + (a.length > 1 ? ' · ' + t('做过 ' + (a.length >= KEEP_ANSWERS ? KEEP_ANSWERS + ' 次以上' : a.length + ' 次'), (a.length >= KEEP_ANSWERS ? KEEP_ANSWERS + '+' : a.length) + ' tries') : '') + (S.review[q.id] ? ' · ' + t('在错题本里', 'on the review list') : '') + '</div>' +
          '<details class="q-rl-more" data-dn="' + q.id + '"><summary>' + t('答案和解析', 'Answer and explanation') + '</summary></details></li>';
      }).join('') + '</ul>';
      if (list.length > dnShow) h += '<p><button class="q-btn" data-act="dn-more">' + t('再显示 40 题', 'Show 40 more') + ' <span class="q-muted">' + t('还有 ' + (list.length - dnShow), (list.length - dnShow) + ' left') + '</span></button></p>';
    }
    app.innerHTML = h + '</div>';
    if (from) toTop();
  }
  function dnFill(d) {
    var q = Q[d.getAttribute('data-dn')];
    if (!q || d.querySelector('.q-dn-body')) return;
    var a = S.answers[q.id] || [], last = a[a.length - 1] || {}, h = '<div class="q-dn-body">';
    if (isCk(q)) h += ckPlayer(q) + ckScript(q);
    else {
      if (q.passage) h += '<details class="q-tr" open><summary>' + t('原文', 'The text') + '</summary>' + passageHtml(q) + '</details><div class="q-stem" lang="ja">' + stemHtml(q).replace(/<button[^>]*>(★)?<\/button>/g, function (m, st) { return st ? '★' : '＿'; }) + '</div>';
      h += '<ol class="q-dn-opts" lang="ja">' + q.options.map(function (o, i) {
        return '<li class="' + (i === q.answer ? 'q-dn-right' : !last.ok && i === last.c ? 'q-dn-mine' : '') + '">' + o + okjOf(q, i) + (i === q.answer ? ' <span class="q-v-ok">✓</span>' : !last.ok && i === last.c ? ' <span class="q-v-bad">✗ ' + t('你的答案', 'your answer') + '</span>' : '') + '</li>';
      }).join('') + '</ol>';
    }
    if (isCk(q)) h += '<p>' + t('答案 ', 'Answer: ') + (q.answer + 1) + ' <span lang="ja">' + q.options[q.answer] + okjOf(q, q.answer) + '</span></p>';
    h += whyHtml(q.why) + kjHtml(q) + (q.tr ? '<p class="q-muted">' + esc(bi(q.tr)) + '</p>' : '') + wholeHtml(q, D.passages) + pointsHtml(q) + favBtn(q);
    d.insertAdjacentHTML('beforeend', h + '</div>');
    track('done_open', { level: LEVEL, type: q.type });
  }
  app.addEventListener('toggle', function (e) { var d = e.target; if (d && d.open && d.getAttribute && d.getAttribute('data-dn')) dnFill(d); }, true);
