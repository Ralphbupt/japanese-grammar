/* /progress/ — 我的进度: everything this reader has done, every level on one page. Computed here from
 * jp_quiz_v1 (answers, days, review, words, mock) and jp_grammar_checks ('g:lessonNN#K' = 已掌握), both
 * synced by sync.js. Totals per level and skill: quiz/progress-index.json (build.js), question ids by
 * group, so a question counts where its practice page shows it. GA progress_view {n, lv}, progress_go {lv, to}. */
(function () {
  var app = document.getElementById('pg-app');
  if (!app) return;
  var EN = (document.documentElement.lang || '').indexOf('zh') !== 0, LV = ['N5', 'N4', 'N3', 'N2', 'N1'], RECENT = 50, IX = null, sent = false;
  var base = EN ? '/' : '/zh/';
  function t(z, e) { return EN ? e : z; }
  function json(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function dayKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function back(n) { var d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); }
  function sum(days, from, to) { var n = 0; for (var i = from; i < to; i++) n += days[back(i)] || 0; return n; }
  function streak(days) { var i = days[back(0)] ? 0 : 1, n = 0; while (days[back(i)]) { n++; i++; } return n; }
  var SK = [['moji', '词汇', 'Vocabulary', '-vocabulary/'], ['bunpou', '语法', 'Grammar', '-grammar/'], ['choukai', '听力', 'Listening', '-listening/'], ['dokkai', '阅读', 'Reading', '-reading/']];
  function row(href, name, done, total, unit, right, to) {
    var pct = total ? Math.round(done / total * 100) : 0;
    return '<li><a href="' + href + '" data-to="' + to + '"><b>' + name + '</b><span class="pg-bar" aria-hidden="true"><i style="width:' + (done ? Math.max(pct, 2) : 0) + '%"></i></span>' +
      '<span class="pg-n">' + done + ' / ' + total + unit + '</span><span class="pg-r">' + right + '</span></a></li>';
  }
  function render() {
    if (!IX) return;
    var S = json('jp_quiz_v1'), C = json('jp_grammar_checks');
    if (S.v !== 1) S = {};
    var A = S.answers || {}, days = S.days || {}, R = S.review || {}, W = S.words || {}, M = S.mock || {}, now = Date.now();
    var html = '', idle = [], all = 0, started = 0, due = 0, k;
    for (k in R) if (R[k] && (R[k].due || 0) <= now / 1000) due++;
    var wl = 0, wm = 0, wd = 0;
    for (k in W) if (W[k] && W[k].t > 0 && !(W[k].s && !W[k].m)) { if (W[k].ok) wm++; else { wl++; if ((W[k].due || 0) <= now) wd++; } }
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
        var tried = 0, best = null;
        X.m.forEach(function (id) {
          var at = (M[id] && M[id].attempts) || [];
          if (at.length) tried++;
          at.forEach(function (x) {
            if (x.end && x.end / 1000 > last) last = x.end / 1000;
            if (x.mode === 'full' && x.score && x.score.length && (!best || x.end > best.end)) best = { end: x.end, s: x.score.reduce(function (p, y) { return p + y.score; }, 0), max: x.score.reduce(function (p, y) { return p + y.max; }, 0) };
          });
        });
        any += tried;
        rows += row(base + lo + '-mock-test/', t('模拟题', 'Mock tests'), tried, X.m.length, t(' 套', ''), best ? t('最近 ', 'last ') + best.s + ' / ' + best.max : '', 'mock');
      }
      if (!any) { idle.push(L); return null; }
      started++;
      return { last: last, i: started, h: '<section class="pg-lv" data-lv="' + L + '"><h2>' + L + (last ? ' <small>' + ago(last) + '</small>' : '') + '</h2><ul>' + rows + '</ul>' + (qd ? '<p class="pg-done"><a href="' + base + lo + '-practice/#done" data-to="done">' + t('看 ' + L + ' 做过的题 ›', 'See the ' + L + ' questions you’ve answered ›') + '</a></p>' : '') + '</section>' };
    }).filter(Boolean).sort(function (a, b) { return b.last - a.last || a.i - b.i; });   // the level studied last comes first
    if (!blocks.length && !wl && !wm) {
      html = '<div class="wb-empty"><p>' + t('还没有学习记录。', 'Nothing here yet.') + '</p><p class="wb-muted">' + t('做过的题、标了「已掌握」的语法点、加进生词本的词，都会记在这一页。', 'Questions you answer, grammar points you mark as known and words you save all show up on this page.') +
        ' <a href="' + base + 'practice/">' + t('去做题 →', 'Start practising →') + '</a></p></div>';
    } else {
      var w7 = sum(days, 0, 7), p7 = sum(days, 7, 14), st = streak(days);
      var tile = function (n, l, href, to) { var x = '<b>' + n + '</b><span>' + l + '</span>'; return href ? '<a href="' + href + '" data-to="' + to + '">' + x + '</a>' : '<div>' + x + '</div>'; };
      html = '<div class="pg-sum">' +
        tile(w7, t('近 7 天做题', 'answers in 7 days') + (p7 ? t('（前 7 天 ' + p7 + '）', ' (week before: ' + p7 + ')') : '')) +
        tile(st, t('连续天数', st === 1 ? 'day in a row' : 'days in a row')) +
        tile(all, t('一共做过的题', 'questions done')) +
        tile(due, t('错题今天到期', 'mistakes due today'), base + 'review/', 'review') +
        tile(wd, t('生词今天到期', 'words due today') + (wl + wm ? t('（共 ' + (wl + wm) + '，已掌握 ' + wm + '）', ' (' + (wl + wm) + ' saved, ' + wm + ' learned)') : ''), base + 'words/', 'words') + '</div>' +
        blocks.map(function (b) { return b.h; }).join('') +
        (idle.length ? '<p class="wb-muted">' + t('还没开始的级别：', 'Levels not started: ') + idle.map(function (L) { return '<a href="' + base + L + '/" data-to="idle">' + L + '</a>'; }).join(' · ') + '</p>' : '') +
        '<p class="wb-muted pg-note">' + t('正确率按每项最近 ' + RECENT + ' 次作答算，猜对的不算对。', 'Accuracy is over your last ' + RECENT + ' answers in each skill; lucky guesses don’t count.') +
        (json('jp_acct').token ? '' : t('记录保存在这个浏览器里，登录后手机和电脑会同步。', ' It is kept in this browser; sign in to have it on all your devices.')) + '</p>';
    }
    app.innerHTML = html;
    if (!sent && window.gaEvent) { sent = true; window.gaEvent('progress_view', { n: all, lv: started }); }
  }
  function ago(s) {
    var d = Math.round((new Date(new Date().toDateString()) - new Date(new Date(s * 1000).toDateString())) / 864e5);
    return d <= 0 ? t('今天学过', 'studied today') : d === 1 ? t('昨天学过', 'studied yesterday') : t(d + ' 天前学过', 'studied ' + d + ' days ago');
  }
  app.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-to]'), s = a && a.closest('.pg-lv');
    if (a && window.gaEvent) window.gaEvent('progress_go', { to: a.getAttribute('data-to'), lv: s ? s.getAttribute('data-lv') : '' });
  });
  addEventListener('storage', function (e) { if (e.key === 'jp_quiz_v1' || e.key === 'jp_grammar_checks') render(); });
  addEventListener('pageshow', render);
  document.addEventListener('jp-checks', render);
  var get = function (u) { return fetch(u).then(function (r) { return r.json(); }); };
  Promise.all([get(app.getAttribute('data-src')), get(app.getAttribute('data-index'))]).then(function (d) {
    IX = d[0];
    LV.forEach(function (L) { if (IX[L]) IX[L].g = (d[1][L] || []).map(function (x) { return x[1]; }); });   // the lessons' grammar points
    render();
  })
    .catch(function () { app.innerHTML = '<p class="wb-muted">' + t('没加载出来，刷新一下试试。', 'Couldn’t load this. Try reloading the page.') + '</p>'; });
})();
