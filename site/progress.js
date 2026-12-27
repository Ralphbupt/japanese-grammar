/* /progress/ — 学习进度: everything this reader has done, every level on one page. Computed here from
 * jp_quiz_v1 (answers, days, review, words, mock) and jp_grammar_checks ('g:lessonNN#K' = 已掌握), both
 * synced by sync.js. Totals per level and skill: quiz/progress-index.json (build.js), question ids by
 * group, so a question counts where its practice page shows it. What is to be reviewed is not counted here but asked of
 * site/today.js, like everywhere (T.due). GA progress_view {n, lv}, progress_go {lv, to}. */
(function () {
  var app = document.getElementById('pg-app');
  if (!app) return;
  var EN = (document.documentElement.lang || '').indexOf('zh') !== 0, LV = ['N5', 'N4', 'N3', 'N2', 'N1'], RECENT = 50, IX = null, sent = false, T = window.jpToday;
  var base = EN ? '/' : '/zh/';
  function t(z, e) { return EN ? e : z; }
  function json(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function dayKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function back(n) { var d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); }
  function sum(days, from, to) { var n = 0; for (var i = from; i < to; i++) n += days[back(i)] || 0; return n; }
  var SK = [['moji', '词汇', 'Vocabulary', '-vocabulary/'], ['bunpou', '语法', 'Grammar', '-grammar/'], ['choukai', '听力', 'Listening', '-listening/'], ['dokkai', '阅读', 'Reading', '-reading/']];
  function row(href, name, done, total, unit, right, to) {
    var pct = total ? Math.round(done / total * 100) : 0;
    return '<li><a href="' + href + '" data-to="' + to + '"><b>' + name + '</b><span class="pg-bar" aria-hidden="true"><i style="width:' + (done ? Math.max(pct, 2) : 0) + '%"></i></span>' +
      '<span class="pg-n">' + done + ' / ' + total + unit + '</span><span class="pg-r">' + right + '</span></a></li>';
  }
  // 学习时长与打卡: what settings-modal.js counted (window.jpTime), every device's — today, this week,
  // this month or all of it: time, answers, days checked in, the streak, the days themselves and
  // what the time went on. 分享打卡 = the same as a picture. GA time_period {p}.
  var TP = 'week';
  try { TP = localStorage.getItem('jp_time_p') || 'week'; } catch (e) {}
  var ckNew = false, slNew = '';
  function timeHtml() {
    var TM = window.jpTime; if (!TM) return '';
    var P = TM.period(TP), CK = T.stamp(), en = EN, D = P.days, viz = '', i, top = 1, pv = P.prev;
    if (!TM.period('all').n) return '';
    if (TP === 'week') {
      for (i = 0; i < D.length; i++) top = Math.max(top, D[i].s, D[i].q * 30);
      for (i = 0; i < 7; i++) {
        var d = D[i], v = d ? (d.s || d.q * 30) : 0, wd = (i + 1) % 7;
        viz += '<span class="' + (d ? (d.ok ? 'ok' : '') + (i === D.length - 1 ? ' now' : '') : 'f') + '"><small>' + (d && d.s >= 30 ? Math.round(d.s / 60) : '') + '</small><i style="height:' + (v ? Math.max(.25, v * 3.2 / top).toFixed(2) : 0) + 'rem"></i><em>' + (en ? 'SMTWTFS' : '日一二三四五六').charAt(wd) + '</em><u>' + (d && d.ok ? '✓' : '') + '</u></span>';
      }
      viz = '<div class="pg-wk">' + viz + '</div>';
    } else if (TP === 'month') {
      var lead = (D[0].wd + 6) % 7, last = new Date(D[0].yr, D[0].mo, 0).getDate();
      viz = (en ? 'MTWTFSS' : '一二三四五六日').split('').map(function (c) { return '<em>' + c + '</em>'; }).join('');
      for (i = 0; i < lead; i++) viz += '<span class="e"></span>';
      for (i = 1; i <= last; i++) { var x = D[i - 1]; viz += '<span class="' + (!x ? 'f' : (x.ok ? 'ok l' + (x.s >= 3600 ? 3 : x.s >= 1200 ? 2 : 1) : '') + (i === D.length ? ' now' : '')) + '"' + (x && x.ok ? ' title="' + TM.fmt(x.s, en) + ' · ' + x.q + (en ? ' answers' : ' 题') + '"' : '') + '>' + i + '</span>'; }
      viz = '<div class="pg-cal">' + viz + '</div>';
    } else if (TP === 'all') {
      var M = [], m, k;
      for (i = 0; i < D.length; i++) { k = D[i].yr + '-' + D[i].mo; if (!m || m.k !== k) M.push(m = { k: k, mo: D[i].mo, s: 0, n: 0 }); m.s += D[i].s; if (D[i].ok) m.n++; }
      M = M.slice(-12); for (i = 0; i < M.length; i++) top = Math.max(top, M[i].s, M[i].n * 600);
      viz = '<div class="pg-wk pg-mo">' + M.map(function (m, i) { var v = m.s || m.n * 600; return '<span class="ok' + (i === M.length - 1 ? ' now' : '') + '"><small>' + (m.s >= 1800 ? (m.s / 3600).toFixed(1) : '') + '</small><i style="height:' + (v ? Math.max(.25, v * 3.2 / top).toFixed(2) : 0) + 'rem"></i><em>' + (en ? m.mo : m.mo + '月') + '</em><u>' + m.n + (en ? ' d' : ' 天') + '</u></span>'; }).join('') + '</div>' +
        '<p class="wb-muted pg-note">' + t('柱子是每月的学习时间（小时），下面是学习的天数。', 'Bars: hours of study a month; below, the days you studied.') + '</p>';
    }
    var fact = function (n, l) { return '<span><b>' + n + '</b> ' + l + '</span>'; };
    return '<div class="pg-lv pg-time" id="time"><h2>' + t('学习时长与打卡', 'Study time') + '<small>' + (P.today ? t('✓ 今天学过了', '✓ Studied today') : t('今天还没学', 'Nothing yet today')) + '</small></h2>' +
      '<div class="pg-ck">' + T.stampRow(CK, ckNew) + (CK.st === 'can' ? '<button type="button" class="wb-btn" data-stamp>' + t('打卡', 'Check in') + '</button>' : '') + '<span role="status">' + (CK.st === 'on' ? t('今天打过卡了，一共 ' + CK.n + ' 次', 'Checked in today, ' + CK.n + ' in all') : CK.st === 'none' ? t('学过之后就可以打卡', 'Study something, then check in') : '') + '</span>' + (CK.fix && CK.st !== 'none' ? '<button type="button" class="wb-btn" data-makeup>' + t('补签 ' + CK.fix.ds.length + ' 天，连续 ' + CK.fix.run + ' 天', 'Make good ' + CK.fix.ds.length + ' day' + (CK.fix.ds.length > 1 ? 's' : '') + ': ' + CK.fix.run + ' in a row') + '</button>' : '') + '</div>' +
      '<p class="pg-tp">' + ['day', 'week', 'month', 'all'].map(function (p) { return '<button type="button" data-tp="' + p + '" aria-pressed="' + (p === TP) + '">' + TM.pname(p, en) + '</button>'; }).join('') +
      '<button type="button" class="pg-sh" data-tshare>' + t('分享打卡', 'Share') + '</button></p>' +
      '<p class="pg-th"><b>' + TM.fmt(P.total, en) + '</b>' + fact(P.q, t('题', P.q === 1 ? 'answer' : 'answers')) + (TP === 'day' ? '' : fact(P.n, t('天学习', P.n === 1 ? 'day' : 'days'))) + fact(P.streak, t('天连续', 'in a row')) +
      (pv && (pv.total >= 30 || pv.q) ? '<small>' + t({ day: '昨天', week: '上周', month: '上月' }[TP] + ' ', { day: 'Yesterday: ', week: 'Last week: ', month: 'Last month: ' }[TP]) + TM.fmt(pv.total, en) + t('，' + pv.q + ' 题', ', ' + pv.q + ' answers') + '</small>' : '') + '</p>' + viz +
      (P.cats.length ? '<ul>' + P.cats.map(function (c) {
        var s = P.by[c[0]];
        return '<li><div class="pg-tm"><b>' + (en ? c[2] : c[1]) + '</b><span class="pg-bar" aria-hidden="true"><i style="width:' + Math.max(2, Math.round(s * 100 / P.by[P.cats[0][0]])) + '%"></i></span><span class="pg-n">' + TM.fmt(s, en) + '</span><span class="pg-r">' + Math.round(s * 100 / P.total) + '%</span></div></li>';
      }).join('') + '</ul>' : '') +
      '<p class="wb-muted pg-note">' + t('答过一题或学满一分钟，就算学了一天，也就可以打卡。忘了打卡不影响连续天数；漏学的那天每月可以补签 2 次。学习时间从 2026 年 12 月起记录：页面开着并且一分钟内有操作，或正在播放声音时才计时。', 'A day counts once you answer a question or study for a minute; then you can check in. Forgetting to does not break your days in a row, and twice a month a missed day can be made good. Time is counted since December 2026, while a page is open and you did something in the last minute, or while audio is playing.') + '</p></div>';
  }
  // 印章: what has been got (a press = its picture to share) and how far the others are.
  function sealHtml() {
    var xs = T.seals(), n = xs.filter(function (x) { return x.got; }).length;
    if (!xs.length) return '';
    return '<div class="pg-lv" id="seals"><h2>' + t('印章', 'Seals') + '<small>' + n + ' / ' + xs.length + '</small></h2><ul class="pg-seals">' + xs.map(function (x) {
      var d = new Date(x.got), rd = !x.got && x.have >= x.need, h = T.sealMark(x, x.id === slNew) + '<b>' + T.sealName(x, EN) + '</b><small>' + (x.got ? d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() : rd ? t('盖章', 'Press it') : T.sealLeft(x, EN)) + '</small>';
      return '<li>' + (x.got ? '<button type="button" data-seal="' + x.id + '" title="' + t('生成分享图', 'Picture to share') + '">' + h + '</button>' : rd ? '<button type="button" class="rd" data-press="' + x.id + '">' + h + '</button>' : '<div>' + h + '</div>') + '</li>';
    }).join('') + '</ul><p class="wb-muted pg-note">' + t('方章看学习时长，圆章看连续天数，到了就可以自己盖上去，盖过的不会消失。点盖好的印章，可以生成分享图。', 'Square seals are for time studied, round ones for days in a row. When one is ready, press it; it stays yours. Press a seal you have for a picture to share.') + '</p></div>';
  }
  function render() {
    if (!IX) return;
    var S = T.state(), C = json('jp_grammar_checks'), D = T.due(S), miss = T.missed(S).length;
    var A = S.answers, days = S.days, W = S.words, M = S.mock || {};
    var html = '', idle = [], all = 0, started = 0, k;
    var wl = 0, wm = 0;   // wl, wm: the reader's own word list, being learned / learned
    for (k in W) if (jpWords.inList(W[k])) { if (W[k].ok) wm++; else wl++; }
    var blocks = LV.map(function (L) {
      var X = IX[L], lo = L.toLowerCase(), last = 0, rows = '', any = 0, qd = 0;
      if (!X) return null;
      SK.forEach(function (s) {
        var ids = X.q[s[0]] || [], done = 0, xs = [];
        if (!ids.length) return;
        ids.forEach(function (id) { var a = A[id]; if (a && a.length) { done++; a.forEach(function (x) { xs.push(x); if (x.t > last) last = x.t; }); } });
        xs.sort(function (a, b) { return b.t - a.t; }); xs = xs.slice(0, RECENT);
        var ok = xs.filter(function (x) { return x.ok && !x.g; }).length;
        any += done; qd += done;
        rows += row(base + lo + s[3], t(s[1], s[2]), done, ids.length, t(' 题', ''), xs.length ? t('正确率 ', '') + Math.round(ok * 100 / xs.length) + '%' + t('', ' right') : '', s[0]);
      });
      all += any;
      var g = X.g.filter(function (r) { return (C['g:' + r] || 0) > 0; }).length;
      if (g) any += g;
      rows += row(base + L + '/', t('语法点', 'Grammar points'), g, X.g.length, t(' 个', ''), g ? t('已掌握', 'got it') : '', 'points');
      if (X.m.length) {
        // A test counts once its whole paper was handed in; one sitting of it (只做：情報検索) is its own thing.
        var tried = 0, part = 0, best = null;
        X.m.forEach(function (id) {
          var at = (M[id] && M[id].attempts) || [];
          if (at.some(function (x) { return x.mode === 'full' && x.end; })) tried++; else if (at.length) part++;
          at.forEach(function (x) {
            if (x.end && x.end / 1000 > last) last = x.end / 1000;
            if (x.mode === 'full' && x.score && x.score.length && (!best || x.end > best.end)) best = { end: x.end, b: window.jpToday.band(x.score, 0) };
          });
        });
        any += tried + part;
        rows += row(base + lo + '-mock-test/', t('模拟题（整套）', 'Mock tests (whole)'), tried, X.m.length, t(' 套', ''), [best ? t('最近大概 ', 'last: about ') + best.b.lo + t('～', '–') + best.b.hi + ' / ' + best.b.max : '', part ? t('另有 ' + part + ' 套只做过分项', part + ' more taken in part') : ''].filter(Boolean).join(' · '), 'mock');
      }
      if (!any) { idle.push(L); return null; }
      started++;
      return { last: last, i: started, h: '<section class="pg-lv" data-lv="' + L + '"><h2>' + L + (last ? ' <small>' + ago(last) + '</small>' : '') + '</h2><ul>' + rows + '</ul>' + (qd ? '<p class="pg-done"><a href="' + base + lo + '-practice/#done" data-to="done">' + t('看 ' + L + ' 做过的题 ›', 'See the ' + L + ' questions you’ve answered ›') + '</a></p>' : '') + '</section>' };
    }).filter(Boolean).sort(function (a, b) { return b.last - a.last || a.i - b.i; });   // the level studied last comes first
    if (!blocks.length && !wl && !wm && !D.w.length && !D.g.length && !miss) {
      html = '<div class="wb-empty"><p>' + t('还没有学习记录。', 'Nothing here yet.') + '</p><p class="wb-muted">' + t('做过的题、标了「已掌握」的语法点、加进生词本的词，都会记在这一页。', 'Questions you answer, grammar points you mark as known and words you save all show up on this page.') +
        ' <a href="' + base + 'practice/">' + t('去做题 →', 'Start practising →') + '</a></p></div>' + timeHtml();
    } else {
      var w7 = sum(days, 0, 7), p7 = sum(days, 7, 14), st = T.stamp(S).run;
      var tile = function (n, l, href, to) { var x = '<b>' + n + '</b><span>' + l + '</span>'; return href ? '<a href="' + href + '" data-to="' + to + '">' + x + '</a>' : '<div>' + x + '</div>'; };
      html = '<div class="pg-sum">' +
        tile(w7, t('近 7 天做题', 'answers in 7 days') + (p7 ? t('（前 7 天 ' + p7 + '）', ' (week before: ' + p7 + ')') : '')) +
        tile(st, t('连续天数', st === 1 ? 'day in a row' : 'days in a row')) +
        tile(all, t('一共做过的题', 'questions done')) +
        // To be reviewed now, of every level: the numbers of 今日复习, each leading into a review of just those; with
        // nothing due, to the whole list, which is named apart from them.
        tile(D.q.length, t('待复习错题', 'missed questions to review') + (miss ? t('（错题本共 ' + miss + ' 道）', ' (' + miss + ' on the list)') : ''), base + (D.q.length ? T.href('q', 'progress') : 'wrong-questions/'), D.q.length ? 'review' : 'wrong') +
        tile(D.w.length, t('待复习单词', 'words to review') + (wl + wm ? t('（生词本 ' + (wl + wm) + ' 个，已掌握 ' + wm + '）', ' (' + (wl + wm) + ' saved, ' + wm + ' learned)') : ''), base + (D.w.length ? T.href('w', 'progress') : 'words/'), D.w.length ? 'review' : 'words') +
        tile(D.g.length + D.c.length, t('待复习语法', 'grammar points to review'), base + (D.g.length + D.c.length ? T.href('g', 'progress') : 'my-grammar/'), D.g.length + D.c.length ? 'review' : 'my_grammar') + '</div>' +
        (D.q.length + D.w.length + D.g.length + D.c.length ? '<p class="wb-muted pg-note pg-all">' + t('这里的待复习数量是全部级别合计，首页只安排当前级别的。', 'What is to review here is counted over all levels; the home page plans the level you are on.') + '</p>' : '') +
        timeHtml() + sealHtml() +
        blocks.map(function (b) { return b.h; }).join('') +
        (idle.length ? '<p class="wb-muted">' + t('还没开始的级别：', 'Levels not started: ') + idle.map(function (L) { return '<a href="' + base + L + '/" data-to="idle">' + L + '</a>'; }).join(' · ') + '</p>' : '') +
        '<p class="wb-muted pg-note">' + t('正确率按每项最近 ' + RECENT + ' 次作答算，猜对的不算对，做完一组题的结果页也一样。模拟题只数整套交卷的，只做其中一部分的另外写明。', 'Accuracy is over your last ' + RECENT + ' answers in each skill; lucky guesses don’t count, on a finished set’s result page neither. A mock test counts once the whole paper is handed in; one taken in part is named separately.') +
        (json('jp_acct').token ? '' : t('记录保存在这个浏览器里，登录后手机和电脑会同步。', ' It is kept in this browser; sign in to have it on all your devices.')) + '</p>';
    }
    app.innerHTML = html;
    if (!sent && /^#(time|seals)$/.test(location.hash) && (k = document.getElementById(location.hash.slice(1)))) k.scrollIntoView();
    if (!sent && window.gaEvent) { sent = true; window.gaEvent('progress_view', { n: all, lv: started, tm: window.jpTime ? Math.round(window.jpTime.period('week').total / 60) : 0 }); }
  }
  function ago(s) {
    var d = Math.round((new Date(new Date().toDateString()) - new Date(new Date(s * 1000).toDateString())) / 864e5);
    return d <= 0 ? t('今天学过', 'studied today') : d === 1 ? t('昨天学过', 'studied yesterday') : t(d + ' 天前学过', 'studied ' + d + ' days ago');
  }
  app.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-to]'), s = a && a.closest('.pg-lv');
    if (a && window.gaEvent) window.gaEvent('progress_go', { to: a.getAttribute('data-to'), lv: s ? s.getAttribute('data-lv') : '' });
  });
  T.watch(render);
  addEventListener('storage', function (e) { if (e.key === 'jp_time') render(); });
  document.addEventListener('jp-time', render);
  app.addEventListener('click', function (e) {
    if (e.target.closest('[data-stamp]') && T.press('progress')) { ckNew = true; render(); ckNew = false; return; }
    if (e.target.closest('[data-makeup]') && T.makeup('progress')) return render();
    var pr = e.target.closest('[data-press]');
    if (pr) { slNew = T.award(pr.getAttribute('data-press'), 'progress'); render(); pr = slNew && app.querySelector('[data-seal="' + slNew + '"]'); slNew = ''; if (pr) pr.focus({ preventScroll: true }); return; }
    var sb = e.target.closest('[data-seal]'), sx = sb && T.seals().filter(function (s) { return s.id === sb.getAttribute('data-seal'); })[0];
    if (sx && window.jpTime) return window.jpTime.seal({ id: sx.id, src: T.sealSrc(sx.id), name: T.sealName(sx, EN), got: sx.got, run: T.stamp().run, n: T.seals().filter(function (s) { return s.got && s.got <= sx.got; }).length, anchor: sb });
    var x = e.target.closest('[data-tp]'), y = e.target.closest('[data-tshare]');
    if (x) { TP = x.getAttribute('data-tp'); try { localStorage.setItem('jp_time_p', TP); } catch (er) {} if (window.gaEvent) window.gaEvent('time_period', { p: TP }); render(); x = app.querySelector('[data-tp="' + TP + '"]'); if (x) x.focus(); }
    if (y && window.jpTime) window.jpTime.share(TP === 'all' ? 'month' : TP, 'progress', y);
  });
  addEventListener('load', function () { if (IX) render(); });   // jpTime comes with settings-modal.js
  T.load(app.getAttribute('data-src'), app.getAttribute('data-index')).then(function () {
    IX = T.index();
    LV.forEach(function (L) { if (IX[L]) IX[L].g = (T.cards()[L] || []).map(function (x) { return x[1]; }); });   // the lessons' grammar points
    render();
  })
    .catch(function () { app.innerHTML = '<p class="wb-muted">' + t('没加载出来，刷新一下试试。', 'Couldn’t load this. Try reloading the page.') + '</p>'; });
})();
