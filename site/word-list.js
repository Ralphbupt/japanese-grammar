/* /n3-words/ — a level's whole word list (lib/word-list.js; rows written by build.js, every row in
 * the HTML for search engines and print). This script pages them (50 a page), searches, filters
 * (asked on a real test / in my word list), jumps by row of the syllabary, blurs readings or
 * meanings for self-testing, and puts a word into the reader's word list: the same
 * jp_quiz_v1 `words` every other page adds to (synced; reviewed in 背单词 and 今日复习).
 * Row: <tr data-n="times asked"><td>word</td><td>reading</td><td>meaning</td><td>asked</td></tr>;
 * the last cell (＋) is added here, for the rows on screen only. */
(function () {
  var box = document.getElementById('wl');
  if (!box) return;
  var EN = box.getAttribute('data-en') === '1', LV = box.getAttribute('data-lv').toUpperCase(), K = 'jp_quiz_v1', PER = 50;
  function t(z, e) { return EN ? e : z; }
  function ev(n, p) { try { if (window.gaEvent) { p = p || {}; p.level = LV; window.gaEvent(n, p); } } catch (x) {} }
  function ld() {
    try { var s = JSON.parse(localStorage.getItem(K)); if (s && s.v === 1) { s.words = s.words || {}; return s; } } catch (e) {}
    return { v: 1, answers: {}, review: {}, reported: [], session: null, days: {}, prefs: {}, mock: {}, cards: {}, cardDays: {}, fav: {}, words: {} };
  }
  function sv(s) { s.at = Date.now(); try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} if (window.jpSync) window.jpSync.changed(); try { dispatchEvent(new Event('jp-words')); } catch (x) {} }

  var rows = [].slice.call(box.querySelectorAll('tbody tr')), pgs = [].slice.call(box.querySelectorAll('.wl-pg'));
  var info = rows.map(function (r) {
    var c = r.cells, w = c[0].firstChild ? c[0].firstChild.textContent : '';
    return { r: r, w: w, rd: c[1].textContent, m: c[2].textContent, n: +r.getAttribute('data-n') || 0, text: (c[0].textContent + ' ' + c[1].textContent + ' ' + c[2].textContent).toLowerCase() };
  });
  var page = 0, filt = 'all', q = '', W = {};
  var qIn = document.getElementById('wl-q'), empty = document.getElementById('wl-empty'), idx = box.querySelector('.wl-idx');
  function state(x) { var e = W[x.w]; return e && e.t > 0 ? (e.ok ? 2 : 1) : 0; }
  function vis() {
    return info.filter(function (x) {
      if (filt === 't' && !x.n) return false;
      if (filt === 'in' && !state(x)) return false;
      return !q || x.text.indexOf(q) >= 0;
    });
  }
  function cell(x) {
    var c = x.r.cells[4];
    if (!c) { c = x.r.insertCell(-1); c.className = 'wl-a'; }
    var s = state(x);
    x.r.classList.toggle('wl-in', s === 1); x.r.classList.toggle('wl-ok', s === 2);
    c.innerHTML = '<button type="button" class="wl-add" aria-pressed="' + (s > 0) + '" title="' + (s ? t('从生词本拿掉', 'Remove from my word list') : t('加入生词本', 'Add to my word list')) + '">' +
      (s === 2 ? t('✓ 已掌握', '✓ Learned') : s === 1 ? t('✓ 生词本', '✓ In list') : t('＋ 生词本', '＋ Word list')) + '</button>';
  }
  function draw() {
    W = ld().words;
    var v = vis(), n = Math.ceil(v.length / PER) || 1;
    if (page >= n) page = n - 1;
    if (page < 0) page = 0;
    rows.forEach(function (r) { r.classList.add('wl-off'); });
    v.slice(page * PER, page * PER + PER).forEach(function (x) { x.r.classList.remove('wl-off'); cell(x); });
    var h = '<button type="button" data-p="' + (page - 1) + '"' + (page ? '' : ' disabled') + ' aria-label="' + t('上一页', 'Previous page') + '">‹</button>' +
      '<span>' + t('第 ' + (page + 1) + ' / ' + n + ' 页', 'Page ' + (page + 1) + ' of ' + n) + '</span>' +
      '<button type="button" data-p="' + (page + 1) + '"' + (page < n - 1 ? '' : ' disabled') + ' aria-label="' + t('下一页', 'Next page') + '">›</button>' +
      '<span>' + (v.length ? page * PER + 1 : 0) + '–' + Math.min(v.length, page * PER + PER) + ' / ' + v.length + '</span>';
    pgs.forEach(function (p) { p.innerHTML = h; });
    empty.hidden = v.length > 0;
    box.classList.add('wl-paged');
    var mine = info.filter(state).length, el = document.getElementById('wl-in');
    if (el) el.textContent = mine;
    // the syllabary index: the row the page starts in is marked; rows with nothing to show are faded
    if (idx) [].forEach.call(idx.querySelectorAll('a'), function (a) {
      var g = a.getAttribute('data-g'), first = -1;
      for (var i = 0; i < v.length; i++) if (v[i].r.getAttribute('data-g') === g) { first = i; break; }
      a.classList.toggle('wl-none', first < 0);
      var top = v[page * PER];
      a.classList.toggle('wl-cur', !!top && top.r.getAttribute('data-g') === g);
    });
  }
  function goRow(g) {
    var v = vis();
    for (var i = 0; i < v.length; i++) if (v[i].r.getAttribute('data-g') === g) { page = Math.floor(i / PER); draw(); v[i].r.scrollIntoView({ block: 'center' }); v[i].r.classList.add('wl-hit'); (function (r) { setTimeout(function () { r.classList.remove('wl-hit'); }, 1600); })(v[i].r); return; }
  }
  box.addEventListener('click', function (e) {
    var p = e.target.closest('.wl-pg [data-p]');
    if (p) { page = +p.getAttribute('data-p'); draw(); if (e.target.closest('.wl-pg') !== pgs[0]) pgs[0].scrollIntoView({ block: 'start' }); ev('wordlist_tool', { t: 'page' }); return; }
    var a = e.target.closest('.wl-idx a');
    if (a) { e.preventDefault(); if (!a.classList.contains('wl-none')) { goRow(a.getAttribute('data-g')); ev('wordlist_tool', { t: 'index' }); } return; }
    var f = e.target.closest('[data-f]');
    if (f) { filt = f.getAttribute('data-f'); page = 0; [].forEach.call(box.querySelectorAll('[data-f]'), function (b) { b.setAttribute('aria-pressed', b === f); }); draw(); ev('wordlist_tool', { t: 'filter_' + filt }); return; }
    var hb = e.target.closest('[data-h]');
    if (hb) { var on = hb.getAttribute('aria-pressed') !== 'true'; hb.setAttribute('aria-pressed', on); box.classList.toggle(hb.getAttribute('data-h'), on); ev('wordlist_tool', { t: hb.getAttribute('data-h'), on: on }); return; }
    var b = e.target.closest('.wl-add');
    if (b) {
      var tr = b.closest('tr'), x = info[rows.indexOf(tr)], s = ld(), now = Date.now(), had = s.words[x.w] && s.words[x.w].t > 0;
      s.words[x.w] = had ? { t: -now, q: '' } : { t: now, a: now, q: '', r: x.rd, m: x.m, lv: LV.toLowerCase(), k: 0, due: now };
      sv(s); ev(had ? 'word_remove' : 'word_add', { via: 'word_list' });
      draw();
    }
  });
  var timer = 0;
  qIn.addEventListener('input', function () {
    q = qIn.value.trim().toLowerCase(); page = 0; draw();
    clearTimeout(timer); if (q) timer = setTimeout(function () { ev('wordlist_tool', { t: 'search' }); }, 1500);
  });
  addEventListener('storage', function (e) { if (e.key === K) draw(); });
  addEventListener('jp-words', function () { draw(); });
  draw();
  ev('wordlist_view', { n: rows.length });
})();
