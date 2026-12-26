/* 历年考点 (/jlpt-n5-past-exam-grammar/ …; aileen, 2026-12-22: Phase 4.6), inlined by build.js under the list: search, how
 * often tested, 只看未掌握, two orders, rows that open. The ticks belong to CHECKLIST_JS in build.js (event gl-checks);
 * this only counts them, the grammar and the 其他考点 apart. What the reader chose and opened is kept in this history
 * entry (history.state.px), so Back from a lesson finds the page as it was left. */
(function () {
  var root = document.getElementById('px');
  if (!root) return;
  var zh = document.documentElement.getAttribute('data-force-lang') !== 'en', T = function (a, b) { return zh ? a : b; }, LV = root.getAttribute('data-lv');
  var $ = function (s, e) { return [].slice.call((e || root).querySelectorAll(s)); }, one = function (s) { return root.querySelector(s); };
  var q = one('.gx-q'), clr = one('.gx-clr'), sel = one('.gx-ord'), only = one('.px-no'), none = one('.gx-none'), found = one('.px-found'), sec = one('.px-oth'), obtn = sec && sec.querySelector('h2 button'), src = document.getElementById('source'), ib = one('.px-ib');
  var ga = function (n, p) { p.lv = LV; if (window.gaEvent) window.gaEvent(n, p); };
  // what a search compares: as on the checklist (site/grammar-list.js)
  var norm = function (t) { return (window.jpTrad ? jpTrad.fold(t) : t).normalize('NFKC').toLowerCase().replace(/[\s~〜～…・·.,、。/()[\]|「」-]/g, '').replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }); };
  var plain = function (e, kana) {
    var c = e.cloneNode(true); $('rp', c).forEach(function (x) { x.remove(); });
    $('ruby', c).forEach(function (r) { var rt = $('rt', r).map(function (x) { var t = x.textContent; x.remove(); return t; }).join(''); r.textContent = kana ? rt : r.textContent; });
    return c.textContent;
  };
  var rows = $('.px-u li').map(function (li, i) {
    var f = li.querySelector('.px-f');
    return { li: li, i: i, ul: li.parentNode, oth: !!sec && sec.contains(li), cb: li.querySelector('input'), b: li.querySelector('.px-b'), d: li.querySelector('.px-d'), n: +li.getAttribute('data-n'), l: +li.getAttribute('data-l'), hay: [norm(plain(f)), norm(plain(f, true)), norm(plain(li.querySelector('.px-m')))] };
  });
  // q: search; n: all | 3 | 2 | 1; no: only what is not learned; o: n (how often) | l (latest); open: rows opened { index: 1 }; oth: 其他考点 opened
  var S = { q: '', n: 'all', no: 0, o: 'n', open: {}, oth: 0 }, qo = null;   // qo: 其他考点 folded or opened by hand during a search
  try { S.no = localStorage.getItem('jp_gm_hide') === '1' ? 1 : 0; } catch (e) {}
  try { var h0 = history.state && history.state.px; if (h0) S = { q: String(h0.q || ''), n: one('[data-f="' + (+h0.n || 'all') + '"]') ? String(h0.n) : 'all', no: h0.no ? 1 : 0, o: h0.o === 'l' ? 'l' : 'n', open: h0.open || {}, oth: h0.oth ? 1 : 0 }; } catch (e) {}
  function keep() { try { var s = {}, o = history.state || {}; for (var k in o) s[k] = o[k]; s.px = S; history.replaceState(s, ''); } catch (e) {} }
  var shown = 'n';
  function order() {
    if (shown === S.o) return;
    shown = S.o;
    rows.slice().sort(function (a, b) { return S.o === 'l' ? b.l - a.l || b.n - a.n || a.i - b.i : a.i - b.i; }).forEach(function (r) { r.ul.appendChild(r.li); });
  }
  var way = 'q';
  function draw() {
    order();
    var words = norm(S.q), m = 0, o = 0, c = { all: 0, on: 0, hi: 0, oth: 0 }, hit = false;
    rows.forEach(function (r) {
      var said = !words || r.hay.some(function (h) { return h.indexOf(words) >= 0; }), ok = said && (S.n === 'all' || (S.n === '3' ? r.n >= 3 : r.n === +S.n)) && !(S.no && r.cb.checked), open = !!S.open[r.i];
      if (said) hit = true;
      r.li.hidden = !ok; if (ok) { if (r.oth) o++; else m++; }
      r.d.hidden = !open; r.b.setAttribute('aria-expanded', open);
      if (r.oth) c.oth += r.cb.checked; else { c.all++; c.on += r.cb.checked; if (r.n >= 3) c.hi += r.cb.checked; }
    });
    one('.progress-text').textContent = c.on + ' / ' + c.all; one('.progress-fill').style.width = (c.all ? c.on / c.all * 100 : 0) + '%';
    if (one('.px-hd')) one('.px-hd').textContent = c.hi;
    var any = !!words || S.n !== 'all' || !!S.no;
    if (sec) {
      // while something is looked for, matches among the 其他考点 are not left folded away
      var on = any && (words || !m) ? qo !== 0 : !!S.oth;
      sec.hidden = !o; obtn.setAttribute('aria-expanded', on); document.getElementById('px-other').hidden = !on; sec.querySelector('.px-od').textContent = c.oth;
    }
    one('.px-cols').hidden = !m; none.hidden = m + o > 0;
    if (!(m + o)) {
      // a search that finds nothing at all / nothing under these filters / everything learned
      way = words && !hit ? 'q' : !words && S.no && S.n === 'all' ? 'all' : 'f';
      var w = { q: [T('未找到相关考点', 'No points found'), T('清空搜索', 'Clear search')], f: [T('当前筛选条件下没有匹配的考点', 'Nothing matches under these filters'), T('重置筛选', 'Reset the filters')], all: [T('已掌握全部考点', 'You’ve learned every point here'), T('查看全部', 'Show all')] }[way];
      none.querySelector('b').textContent = w[0]; none.querySelector('button').textContent = w[1];
    }
    found.hidden = !any || !(m + o);
    if (!found.hidden) found.querySelector('span').textContent = T('找到 ' + (m + o) + ' 个考点' + (o ? '（含其他考点 ' + o + ' 个）' : ''), (m + o) + ' point' + (m + o > 1 ? 's' : '') + (o ? ' (' + o + ' under Other points)' : ''));
    $('[data-f]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-f') === S.n); });
    only.setAttribute('aria-pressed', !!S.no); clr.hidden = !q.value; sel.value = S.o;
  }
  function setNo(v) { S.no = v; try { localStorage.setItem('jp_gm_hide', v ? '1' : '0'); } catch (e) {} }
  var sent = 0;
  function search() { S.q = q.value; qo = null; draw(); keep(); if (S.q.trim()) { clearTimeout(sent); sent = setTimeout(function () { ga('px_search', { n: rows.filter(function (r) { return !r.li.hidden; }).length }); }, 1200); } }
  function clear() { q.value = ''; search(); q.focus(); }
  function reset(all) { S.n = 'all'; setNo(0); if (all) { q.value = ''; S.q = ''; } qo = null; draw(); keep(); ga('px_filter', { f: 'all' }); one('[data-f="all"]').focus({ preventScroll: true }); }
  q.addEventListener('input', function (e) { if (e.isComposing) { clr.hidden = !q.value; return; } search(); });
  q.addEventListener('compositionend', search);
  q.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.isComposing && q.value) { e.preventDefault(); clear(); } });
  one('form').addEventListener('submit', function (e) { e.preventDefault(); });
  clr.addEventListener('click', clear); found.querySelector('button').addEventListener('click', function () { reset(1); });
  none.querySelector('button').addEventListener('click', function () { if (way === 'q') clear(); else reset(0); });
  sel.addEventListener('change', function () { S.o = sel.value; draw(); keep(); ga('px_order', { o: S.o === 'l' ? 'latest' : 'often' }); });
  only.addEventListener('click', function () { setNo(S.no ? 0 : 1); draw(); keep(); ga('px_filter', { f: S.no ? 'no' : 'no_off' }); });
  if (obtn) obtn.addEventListener('click', function () { var on = obtn.getAttribute('aria-expanded') !== 'true'; if (S.q || S.n !== 'all' || S.no) qo = on ? 1 : 0; S.oth = on ? 1 : 0; draw(); keep(); if (on) ga('px_other', {}); });
  ib.addEventListener('click', function () { var p = document.getElementById('px-info'); p.hidden = !p.hidden; ib.setAttribute('aria-expanded', !p.hidden); if (!p.hidden) ga('px_info', { k: 'i' }); });
  src.addEventListener('toggle', function () { if (src.open) ga('px_info', { k: 'source' }); });
  root.addEventListener('click', function (e) {
    var f = e.target.closest('[data-f]'), b = e.target.closest('.px-b'), a = e.target.closest('.px-go a'), to = e.target.closest('a[href$="#source"]');
    if (f) { S.n = f.getAttribute('data-f'); draw(); keep(); ga('px_filter', { f: S.n }); }
    else if (b) { var r = rows.filter(function (x) { return x.b === b; })[0]; if (S.open[r.i]) delete S.open[r.i]; else S.open[r.i] = 1; draw(); keep(); if (S.open[r.i]) ga('px_open', { g: r.cb.getAttribute('data-g'), n: r.n }); }
    else if (a) ga('px_go', { to: (a.getAttribute('href').match(/lesson\d+/) || [''])[0] });
    else if (to) src.open = true;
  });
  root.addEventListener('change', function (e) { if (e.target.matches('.px-t input') && window.gaEvent) window.gaEvent('grammar_mastered', { g: e.target.getAttribute('data-own') || e.target.getAttribute('data-g'), on: e.target.checked ? 1 : 0, page: location.pathname }); });
  // a row ticked while 只看未掌握 is on leaves the list: the next row's box takes the keyboard's place
  document.addEventListener('gl-checks', function () {
    var on = document.activeElement, i = -1, vis = $('.px-u li').filter(function (li) { return li.offsetParent; });
    if (S.no) vis.forEach(function (li, k) { if (li.contains(on)) i = k; });
    draw();
    if (i >= 0 && vis[i].hidden) { var nx = vis.slice(i + 1).concat(vis.slice(0, i).reverse()).filter(function (li) { return !li.hidden && li.offsetParent; })[0]; if (nx) nx.querySelector('input').focus({ preventScroll: true }); }
  });
  if (location.hash === '#source') src.open = true;
  q.value = S.q; draw();
})();
