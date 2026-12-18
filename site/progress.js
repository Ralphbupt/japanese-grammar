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
  // 学习时长与打卡: what settings-modal.js counted (window.jpTime), every device's — today, this week,
  // this month or all of it: time, answers, days checked in, the streak, the days themselves and
  // what the time went on. 分享打卡 = the same as a picture. GA time_period {p}.
  var TP = 'week';
  try { TP = localStorage.getItem('jp_time_p') || 'week'; } catch (e) {}
  function timeHtml() {
    var TM = window.jpTime; if (!TM) return '';
    var P = TM.period(TP), en = EN, D = P.days, viz = '', i, top = 1, pv = P.prev;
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
        '<p class="wb-muted pg-note">' + t('柱子是每月的学习时间（小时），下面是打卡天数。', 'Bars: hours of study a month; below, the days you studied.') + '</p>';
    }
    var fact = function (n, l) { return '<span><b>' + n + '</b> ' + l + '</span>'; };
    return '<div class="pg-lv pg-time" id="time"><h2>' + t('学习时长与打卡', 'Study time') + '<small>' + (P.today ? t('✓ 今天已打卡', '✓ Studied today') : t('今天还没打卡', 'Nothing yet today')) + '</small></h2>' +
      '<p class="pg-tp">' + ['day', 'week', 'month', 'all'].map(function (p) { return '<button type="button" data-tp="' + p + '" aria-pressed="' + (p === TP) + '">' + TM.pname(p, en) + '</button>'; }).join('') +
      '<button type="button" class="pg-sh" data-tshare>' + t('分享打卡', 'Share') + '</button></p>' +
      '<p class="pg-th"><b>' + TM.fmt(P.total, en) + '</b>' + fact(P.q, t('题', P.q === 1 ? 'answer' : 'answers')) + (TP === 'day' ? '' : fact(P.n, t('天打卡', P.n === 1 ? 'day' : 'days'))) + fact(P.streak, t('天连续', 'in a row')) +
      (pv && (pv.total >= 30 || pv.q) ? '<small>' + t({ day: '昨天', week: '上周', month: '上月' }[TP] + ' ', { day: 'Yesterday: ', week: 'Last week: ', month: 'Last month: ' }[TP]) + TM.fmt(pv.total, en) + t('，' + pv.q + ' 题', ', ' + pv.q + ' answers') + '</small>' : '') + '</p>' + viz +
      (P.cats.length ? '<ul>' + P.cats.map(function (c) {
        var s = P.by[c[0]];
        return '<li><div class="pg-tm"><b>' + (en ? c[2] : c[1]) + '</b><span class="pg-bar" aria-hidden="true"><i style="width:' + Math.max(2, Math.round(s * 100 / P.by[P.cats[0][0]])) + '%"></i></span><span class="pg-n">' + TM.fmt(s, en) + '</span><span class="pg-r">' + Math.round(s * 100 / P.total) + '%</span></div></li>';
      }).join('') + '</ul>' : '') +
      '<p class="wb-muted pg-note">' + t('答过一题或学满一分钟，这一天就算打卡。学习时间从 2026 年 12 月起记录：页面开着并且一分钟内有操作，或正在播放声音时才计时。', 'A day counts once you answer a question or study for a minute. Time is counted since December 2026, while a page is open and you did something in the last minute, or while audio is playing.') + '</p></div>';
  }
  // quiz.js put a guess or a right review answer 1,000 / 3,000 / 7,000 days out from 2026-11-17 to 12-19
  // (its fixReview(): keep in step). No right schedule is more than 7 days ahead; anything further goes
  // back to the day it was meant for. In memory only.
  function fixReview(s) {
    var n = Date.now() / 1000;
    for (var id in s.review) {
      var r = s.review[id]; if (!r || !(r.due - n > 8 * 86400)) continue;
      var a = s.answers[id] || [], t0 = a.length ? a[a.length - 1].t : 0, off = r.due - t0;
      r.due = t0 && off > 0 ? t0 + Math.min(7 * 86400, Math.round(off / 1000)) : Math.floor(n);
    }
    return s;
  }
  function render() {
    if (!IX) return;
    var S = json('jp_quiz_v1'), C = json('jp_grammar_checks');
    if (S.v !== 1) S = {};
    S.answers = S.answers || {}; S.review = S.review || {}; fixReview(S);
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
        // A test counts once its whole paper was handed in; one sitting of it (只做：情報検索) is its own thing.
        var tried = 0, part = 0, best = null;
        X.m.forEach(function (id) {
          var at = (M[id] && M[id].attempts) || [];
          if (at.some(function (x) { return x.mode === 'full' && x.end; })) tried++; else if (at.length) part++;
          at.forEach(function (x) {
            if (x.end && x.end / 1000 > last) last = x.end / 1000;
            if (x.mode === 'full' && x.score && x.score.length && (!best || x.end > best.end)) best = { end: x.end, s: x.score.reduce(function (p, y) { return p + y.score; }, 0), max: x.score.reduce(function (p, y) { return p + y.max; }, 0) };
          });
        });
        any += tried + part;
        rows += row(base + lo + '-mock-test/', t('模拟题（整套）', 'Mock tests (whole)'), tried, X.m.length, t(' 套', ''), [best ? t('最近 ', 'last ') + best.s + ' / ' + best.max : '', part ? t('另有 ' + part + ' 套只做过分项', part + ' more taken in part') : ''].filter(Boolean).join(' · '), 'mock');
      }
      if (!any) { idle.push(L); return null; }
      started++;
      return { last: last, i: started, h: '<section class="pg-lv" data-lv="' + L + '"><h2>' + L + (last ? ' <small>' + ago(last) + '</small>' : '') + '</h2><ul>' + rows + '</ul>' + (qd ? '<p class="pg-done"><a href="' + base + lo + '-practice/#done" data-to="done">' + t('看 ' + L + ' 做过的题 ›', 'See the ' + L + ' questions you’ve answered ›') + '</a></p>' : '') + '</section>' };
    }).filter(Boolean).sort(function (a, b) { return b.last - a.last || a.i - b.i; });   // the level studied last comes first
    if (!blocks.length && !wl && !wm) {
      html = '<div class="wb-empty"><p>' + t('还没有学习记录。', 'Nothing here yet.') + '</p><p class="wb-muted">' + t('做过的题、标了「已掌握」的语法点、加进生词本的词，都会记在这一页。', 'Questions you answer, grammar points you mark as known and words you save all show up on this page.') +
        ' <a href="' + base + 'practice/">' + t('去做题 →', 'Start practising →') + '</a></p></div>' + timeHtml();
    } else {
      var w7 = sum(days, 0, 7), p7 = sum(days, 7, 14), st = streak(days);
      var tile = function (n, l, href, to) { var x = '<b>' + n + '</b><span>' + l + '</span>'; return href ? '<a href="' + href + '" data-to="' + to + '">' + x + '</a>' : '<div>' + x + '</div>'; };
      html = '<div class="pg-sum">' +
        tile(w7, t('近 7 天做题', 'answers in 7 days') + (p7 ? t('（前 7 天 ' + p7 + '）', ' (week before: ' + p7 + ')') : '')) +
        tile(st, t('连续天数', st === 1 ? 'day in a row' : 'days in a row')) +
        tile(all, t('一共做过的题', 'questions done')) +
        tile(due, t('错题今天到期', 'mistakes due today'), base + 'review/', 'review') +
        tile(wd, t('生词今天到期', 'words due today') + (wl + wm ? t('（共 ' + (wl + wm) + '，已掌握 ' + wm + '）', ' (' + (wl + wm) + ' saved, ' + wm + ' learned)') : ''), base + 'words/', 'words') + '</div>' +
        timeHtml() +
        blocks.map(function (b) { return b.h; }).join('') +
        (idle.length ? '<p class="wb-muted">' + t('还没开始的级别：', 'Levels not started: ') + idle.map(function (L) { return '<a href="' + base + L + '/" data-to="idle">' + L + '</a>'; }).join(' · ') + '</p>' : '') +
        '<p class="wb-muted pg-note">' + t('正确率按每项最近 ' + RECENT + ' 次作答算，猜对的不算对（做完一组题时结果页上的正确率，是这一组里选对的比例，猜对也算在内）。模拟题只数整套交卷的，只做其中一部分的另外写明。', 'Accuracy is over your last ' + RECENT + ' answers in each skill; lucky guesses don’t count (the figure on a finished set’s result page is the share you picked right, guesses included). A mock test counts once the whole paper is handed in; one taken in part is named separately.') +
        (json('jp_acct').token ? '' : t('记录保存在这个浏览器里，登录后手机和电脑会同步。', ' It is kept in this browser; sign in to have it on all your devices.')) + '</p>';
    }
    app.innerHTML = html;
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
  addEventListener('storage', function (e) { if (e.key === 'jp_quiz_v1' || e.key === 'jp_grammar_checks' || e.key === 'jp_time') render(); });
  addEventListener('pageshow', render);
  document.addEventListener('jp-checks', render);
  document.addEventListener('jp-time', render);
  app.addEventListener('click', function (e) {
    var x = e.target.closest('[data-tp]'), y = e.target.closest('[data-tshare]');
    if (x) { TP = x.getAttribute('data-tp'); try { localStorage.setItem('jp_time_p', TP); } catch (er) {} if (window.gaEvent) window.gaEvent('time_period', { p: TP }); render(); x = app.querySelector('[data-tp="' + TP + '"]'); if (x) x.focus(); }
    if (y && window.jpTime) window.jpTime.share(TP === 'all' ? 'month' : TP, 'progress');
  });
  addEventListener('load', function () { if (IX) render(); });   // jpTime comes with settings-modal.js
  var get = function (u) { return fetch(u).then(function (r) { return r.json(); }); };
  Promise.all([get(app.getAttribute('data-src')), get(app.getAttribute('data-index'))]).then(function (d) {
    IX = d[0];
    LV.forEach(function (L) { if (IX[L]) IX[L].g = (d[1][L] || []).map(function (x) { return x[1]; }); });   // the lessons' grammar points
    render();
  })
    .catch(function () { app.innerHTML = '<p class="wb-muted">' + t('没加载出来，刷新一下试试。', 'Couldn’t load this. Try reloading the page.') + '</p>'; });
})();
