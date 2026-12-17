/* Home page, for a reader who has studied here: 继续学习 (the unfinished set, the last lesson, today's
 * practice), 今日复习 and the last seven days, in place of the introduction. Inline, right before the
 * hero, so it is there at first paint; everyone else (and a crawler) gets the page as it was.
 * A reader who has only opened lessons keeps the introduction, with one line above it.
 * jp_last_lesson = { id, t (ms), k, n: grammar point reached / all, h: its heading id, done, ti, nx: next lesson },
 * written by the lesson pages (LESSON_SEEN_JS, build.js), this browser only.
 * The page holds both languages: hrefs follow body.lang-en. GA home_dash {full, rows}, home_dash_go {to, lv}. */
(function () {
  var el = document.getElementById('home-dash'), T = window.jpToday;
  if (!el || !T) return;
  var LV = ['N5', 'N4', 'N3', 'N2', 'N1'], sent = false;
  function b(z, e) { return '<span class="lang-zh">' + z + '</span><span class="lang-en">' + e + '</span>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } }
  function a(href, to, cls, html) { return '<a' + (cls ? ' class="' + cls + '"' : '') + ' data-h="' + esc(href) + '" data-to="' + to + '" href="/' + esc(href) + '">' + html + '</a>'; }
  function num(id) { return (/^lesson(\d+)/.exec(id) || [])[1] || ''; }

  // What there is to go on with, the latest first.
  function rows(S, L) {
    var xs = [], A = S.answers, M = S.mock || {}, lt = 0, lv = null, id, x;
    for (id in A) { x = A[id] && A[id][A[id].length - 1]; if (x && x.t > lt && /^n[1-5]-/.test(id)) { lt = x.t; lv = 'N' + id.charAt(1); } }
    var s = S.session, open = s && s.ids && s.i < s.ids.length && /^N[1-5]$/.test(s.level || '');
    if (open) {
      var st = s.t || 0; (s.res || []).forEach(function (r) { var y = A[r.id], z = y && y[y.length - 1]; if (z && z.t > st) st = z.t; });
      xs.push({ t: st * 1000, to: 'set', lv: s.level, href: s.level.toLowerCase() + '-practice/#start=resume', h: b(s.level + ' 练习做到一半', 'Unfinished ' + s.level + ' set'), p: b('做到第 ' + (s.i + 1) + ' / ' + s.ids.length + ' 题', 'Question ' + (s.i + 1) + ' of ' + s.ids.length) });
    }
    for (id in M) {
      var c = M[id] && M[id].current, m = /^n([1-5])-/.exec(id);
      if (c && c.start && m && Date.now() - c.start < 7 * 864e5) xs.push({ t: c.start, to: 'mock', lv: 'N' + m[1], href: 'n' + m[1] + '-mock-test/', h: b('N' + m[1] + ' 模拟题还没做完', 'Unfinished N' + m[1] + ' mock test'), p: b('答过的都还在', 'Your answers are kept') });
    }
    if (L && L.id) {
      var nx = L.done && L.nx, to = nx || L, no = num(to.id), ti = to.ti || {};
      xs.push({ t: L.t, to: nx ? 'next_lesson' : 'lesson', lv: L.lv, href: to.id + '/' + (!nx && L.k > 1 && L.h ? '#' + encodeURI(L.h) : ''), h: b('第 ' + no + ' 课 ' + '<span lang="ja">' + esc(ti.zh) + '</span>', 'Lesson ' + no + ': ' + esc(ti.en || ti.zh)),
        p: nx ? b('第 ' + num(L.id) + ' 课看完了，接着下一课', 'You finished lesson ' + num(L.id) + '; this is the next one') : L.k ? b('上次看到第 ' + L.k + ' / ' + L.n + ' 个语法点', 'You were at grammar point ' + L.k + ' of ' + L.n) : b('上次看到这一课', 'The last lesson you opened') });
    }
    xs.sort(function (p, q) { return q.t - p.t; });
    lv = lv || (L && L.lv) || 'N5';
    // #start=daily leaves an unfinished set alone, so the two never show together.
    if (!open) xs.push({ to: 'daily', lv: lv, href: lv.toLowerCase() + '-practice/#start=daily', h: b(lv + ' 今日练习', lv + ' practice for today'), p: b('一组题，每题都有解析', 'One set, every question explained') });
    return { xs: xs.slice(0, 3), lv: lv };
  }
  function contHtml(xs, lv) {
    return '<section class="hd-card hd-go"><h2>' + b('继续学习', 'Carry on') + '</h2><ul>' + xs.map(function (x, i) {
      return '<li>' + a(x.href, x.to, i ? '' : 'hd-first', '<span><b>' + x.h + '</b><small>' + x.p + '</small></span><i aria-hidden="true">' + (i ? '›' : b('继续', 'Go') + ' →') + '</i>') + '</li>';
    }).join('') + '</ul>' + (lv ? moreHtml(lv) : '') + '</section>';
  }
  // One skill at a time on this level, and the other levels.
  function moreHtml(lv) {
    var lo = lv.toLowerCase();
    return '<div class="hd-more"><p><span>' + b(lv + ' 专项', lv + ' by skill') + '</span>' + [['vocabulary', '词汇', 'Vocabulary'], ['grammar', '语法', 'Grammar'], ['listening', '听力', 'Listening'], ['reading', '阅读', 'Reading'], ['mock-test', '模拟题', 'Mock tests']].map(function (x) { return a(lo + '-' + x[0] + '/', x[0], '', b(x[1], x[2])); }).join('') +
      '</p><p><span>' + b('别的级别', 'Other levels') + '</span>' + LV.filter(function (l) { return l !== lv; }).map(function (l) { return a(l.toLowerCase() + '-practice/', 'level', '', l); }).join('') + '</p></div>';
  }
  function reviewHtml() {
    var D = T.due(), P = T.plan(), R = P && T.left(P), n = D.w.length + D.g.length + D.q.length, h = '<section class="hd-card"><h2>' + b('今日复习', 'Today’s review') + '</h2>';
    var parts = function (w, g, q) {
      return '<p class="hd-n">' + [[w, '生词', 'word'], [g, '语法卡', 'card'], [q, '错题', 'mistake']].filter(function (x) { return x[0]; }).map(function (x) { return '<span><b>' + x[0] + '</b> ' + b(x[1], x[2] + (x[0] === 1 ? '' : 's')) + '</span>'; }).join('') + '</p>';
    };
    var go = function (z, e, on) { return a('review/', 'review', 'hd-btn' + (on ? ' on' : ''), b(z, e) + ' →'); };
    if (P && T.size(R)) return h + parts(R.w.length, R.g.length, T.qCount(R.q)) + go('接着复习', 'Carry on', 1) + '</section>';
    if (P) return h + '<p class="hd-p">✓ ' + b('今天的做完了', 'Done for today') + '</p>' + go('看复习页', 'Open the review page') + '</section>';
    if (n) {
      var w = Math.min(D.w.length, T.CAP.w), g = Math.min(D.g.length, T.CAP.g), q = Math.min(D.q.length, T.CAP.q), m = T.mins(w, g, q);
      return h + parts(w, g, q) + go('开始，约 ' + m + ' 分钟', 'Start, about ' + m + ' min', 1) + '</section>';
    }
    return h + '<p class="hd-p">' + b('今天没有到期的。做错的题和存的词，到日子会出现在这里。', 'Nothing due today. Questions you miss and words you save come back here when they are due.') + '</p></section>';
  }
  function weekHtml(S) {
    var D = S.days, xs = [], sum = 0, mx = 1, st = 0, i, d, k, key = function (x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); };
    for (i = 6; i >= 0; i--) { d = new Date(); d.setDate(d.getDate() - i); k = D[key(d)] || 0; xs.push([d.getDay(), k]); sum += k; mx = Math.max(mx, k); }
    d = new Date(); if (!D[key(d)]) d.setDate(d.getDate() - 1);
    while (D[key(d)]) { st++; d.setDate(d.getDate() - 1); }
    return '<section class="hd-card"><h2>' + b('学习进度', 'Progress') + '</h2><p class="hd-n"><span><b>' + sum + '</b> ' + b('题，近 7 天', sum === 1 ? 'answer in 7 days' : 'answers in 7 days') + '</span>' + (st > 1 ? '<span>' + b('连续 <b>' + st + '</b> 天', '<b>' + st + '</b> days in a row') + '</span>' : '') + '</p>' +
      '<div class="hd-week" aria-hidden="true">' + xs.map(function (x) { return '<span><i style="height:' + (x[1] ? Math.max(12, Math.round(x[1] * 100 / mx)) : 0) + '%"></i><em>' + b('日一二三四五六'.charAt(x[0]), 'SMTWTFS'.charAt(x[0])) + '</em></span>'; }).join('') + '</div>' +
      a('progress/', 'progress', 'hd-btn', b('看全部进度', 'All progress') + ' →') + '</section>';
  }
  function render() {
    var S = T.state(), L = ls('jp_last_lesson'), W = S.words, has = Object.keys(S.answers).length > 0 || Object.keys(W).some(function (k) { return W[k] && W[k].t > 0; });
    document.documentElement.classList.toggle('has-dash', has);
    if (!has && !(L && L.id)) { el.hidden = true; return; }
    var R = rows(S, L);
    if (!has) el.innerHTML = contHtml(R.xs.filter(function (x) { return /lesson/.test(x.to); }));
    else el.innerHTML = '<h1>' + b('今天学点什么？', 'What’s on for today?') + '</h1><div class="hd-grid">' + contHtml(R.xs, R.lv) + reviewHtml() + weekHtml(S) + '</div>';
    el.hidden = false;
    links();
    if (!sent && T.ready()) { sent = true; if (window.gaEvent) window.gaEvent('home_dash', { full: has ? 1 : 0, rows: R.xs.map(function (x) { return x.to; }).join(',') }); }
  }
  function links() {
    var dir = document.body.classList.contains('lang-en') ? '/' : '/zh/';
    el.querySelectorAll('a[data-h]').forEach(function (x) { x.setAttribute('href', dir + x.getAttribute('data-h')); });
  }
  render();
  // Signed in: sync.js brings the account's latest copy here, as on a practice page.
  if ((ls('jp_acct') || {}).token) window.jpQuizState = { get: T.state, set: function (s) { T.put(s); render(); } };
  new MutationObserver(links).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  el.addEventListener('click', function (e) {
    var x = e.target.closest('a[data-to]');
    if (x && window.gaEvent) window.gaEvent('home_dash_go', { to: x.getAttribute('data-to'), lv: x.getAttribute('data-to') === 'level' ? x.textContent : '' });
  });
  addEventListener('pageshow', function (e) { if (e.persisted) render(); });
  addEventListener('storage', function (e) { if (/^jp_(quiz_v1|today|last_lesson|grammar_checks)$/.test(e.key || '')) render(); });
  // The grammar cards due need the card index: after the page itself.
  addEventListener('load', function () { if (!el.hidden) T.load(el.getAttribute('data-ids'), el.getAttribute('data-index')).then(render); });
})();
