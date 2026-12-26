/* 语法清单 (/N5_grammar_list/ …; aileen, 2026-12-22: Phase 4.2), inlined by build.js under the list: search, 已掌握 filter,
 * order by function or by lesson, sections that fold. One set of rows: the other order moves the same <li>, so a row's
 * tick box (its state belongs to CHECKLIST_JS in build.js, event gl-checks) is never doubled. What the reader chose is
 * kept in this history entry (history.state.gl), so Back from a lesson finds the list as it was left. */
(function () {
  var root = document.getElementById('gx');
  if (!root) return;
  var zh = document.documentElement.getAttribute('data-force-lang') !== 'en', T = function (a, b) { return zh ? a : b; }, D = JSON.parse(root.getAttribute('data-l')), LV = root.getAttribute('data-lv');
  var $ = function (s, e) { return [].slice.call((e || root).querySelectorAll(s)); }, q = root.querySelector('.gx-q'), clr = root.querySelector('.gx-clr'), sel = root.querySelector('.gx-ord'), box = root.querySelector('.gx-list'), none = root.querySelector('.gx-none'), live = root.querySelector('.gx-live');
  var ga = function (n, p) { p.lv = LV; if (window.gaEvent) window.gaEvent(n, p); };
  // what a search compares: no waves, spaces or brackets, full / half width alike, katakana as hiragana
  var norm = function (t) { return (window.jpTrad ? jpTrad.fold(t) : t).normalize('NFKC').toLowerCase().replace(/[\s~〜～…・·.,、。/()[\]|「」-]/g, '').replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }); };
  var plain = function (e, kana) {   // the text without its furigana, or with the furigana in place of the kanji
    var c = e.cloneNode(true); $('rp', c).forEach(function (x) { x.remove(); });
    $('ruby', c).forEach(function (r) { var rt = $('rt', r).map(function (x) { var t = x.textContent; x.remove(); return t; }).join(''); r.textContent = kana ? rt : r.textContent; });
    return c.textContent;
  };
  var F = $('.gx-s'), rows = [];   // F = the sections by function, as built
  F.forEach(function (s) {
    var cat = norm(s.querySelector('.gx-n').textContent);
    $('li', s).forEach(function (li) {
      var f = li.querySelector('.gx-f'), m = li.querySelector('.gx-m'), r = (li.getAttribute('data-r') || '').split('.');
      rows.push({ li: li, cb: li.querySelector('input'), sec: s, i: rows.length, l: r[0] ? +r[0] : 1e4, k: +r[1] || 0, hay: [norm(plain(f)), norm(plain(f, true)), norm(plain(m)), cat] });
    });
  });
  var L = null;   // the sections by lesson, made when first asked for
  function byLesson() {
    if (L) return L;
    L = []; var at = {};
    rows.slice().sort(function (a, b) { return a.l - b.l || a.k - b.k || a.i - b.i; }).forEach(function (r) {
      if (!at[r.l]) {
        var s = F[0].cloneNode(false), h = F[0].querySelector('h2').cloneNode(true); s.className = 'gx-s'; s.id = 'gx-l' + (r.l === 1e4 ? 'x' : r.l); h.removeAttribute('id'); h.querySelector('button').setAttribute('aria-controls', s.id + '-u');
        h.querySelector('.gx-i').textContent = r.l === 1e4 ? '' : T('第 ' + r.l + ' 课', 'Lesson ' + r.l); var n = h.querySelector('.gx-n'); n.textContent = r.l === 1e4 ? T('其他语法', 'Other grammar') : D[r.l] || '';
        s.appendChild(h); var u = document.createElement('ul'); u.className = 'gx-u'; u.id = s.id + '-u'; s.appendChild(u); at[r.l] = s; L.push(s);
      }
      r.les = at[r.l];
    });
    return L;
  }
  // q: search; f: all | no | yes; o: fn | les; shut: folded by the reader { section id: 1 }; qs: folded while searching
  var S = { q: '', f: 'all', o: 'fn', shut: {} }, qs = {};
  try { var h0 = history.state && history.state.gl; if (h0) S = { q: String(h0.q || ''), f: /^(no|yes)$/.test(h0.f) ? h0.f : 'all', o: h0.o === 'les' ? 'les' : 'fn', shut: h0.shut || {} }; } catch (e) {}
  function keep() { try { var s = {}, o = history.state || {}; for (var k in o) s[k] = o[k]; s.gl = S; history.replaceState(s, ''); } catch (e) {} }
  var shown = '', way = 'q';
  function order() {
    if (shown === S.o) return;
    shown = S.o; var secs = S.o === 'les' ? byLesson() : F;
    box.textContent = '';
    secs.forEach(function (s) { box.appendChild(s); });
    (S.o === 'les' ? rows.slice().sort(function (a, b) { return a.l - b.l || a.k - b.k || a.i - b.i; }) : rows).forEach(function (r) { (S.o === 'les' ? r.les : r.sec).querySelector('ul').appendChild(r.li); });
  }
  function draw() {
    order();
    var words = norm(S.q), n = 0, secs = S.o === 'les' ? L : F;
    rows.forEach(function (r) {
      var ok = (S.f === 'all' || r.cb.checked === (S.f === 'yes')) && (!words || r.hay.some(function (h) { return h.indexOf(words) >= 0; }));
      r.li.hidden = !ok; if (ok) n++;
    });
    secs.forEach(function (s) {
      var c = $('li', s).filter(function (li) { return !li.hidden; }).length, open = !(words ? qs : S.shut)[s.id];
      s.hidden = !c; s.querySelector('.gx-c').textContent = T(c + ' 条', String(c)); s.querySelector('h2 button').setAttribute('aria-expanded', open); s.querySelector('ul').hidden = !open;
    });
    none.hidden = n > 0;
    if (!n) {
      // a search that finds nothing at all / something the filter leaves out / nothing ticked / all ticked
      var hit = words && rows.some(function (r) { return r.hay.some(function (h) { return h.indexOf(words) >= 0; }); });
      way = words && !hit ? 'q' : 'f';
      var w = way === 'q' ? [T('未找到相关语法', 'No grammar found'), T('试试其他语法形式或中文关键词。', 'Try another form of the pattern, or another English word.'), T('清空搜索', 'Clear search')]
        : words ? [T('当前筛选条件下没有匹配的语法', 'Nothing matches under this filter'), '', T('重置筛选', 'Reset the filter')]
        : [S.f === 'yes' ? T('还没有标记为已掌握的语法', 'Nothing ticked as learned yet') : T('已掌握本级别的全部语法', 'You’ve learned everything on this list'), '', T('查看全部', 'Show all')];
      none.querySelector('b').textContent = w[0]; none.querySelector('p').textContent = w[1]; none.querySelector('p').hidden = !w[1]; none.querySelector('button').textContent = w[2];
    }
    $('[data-f]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-f') === S.f); });
    clr.hidden = !q.value; sel.value = S.o; live.textContent = S.q || S.f !== 'all' ? T(n + ' 条', n + ' shown') : '';
  }
  var sent = 0;
  function search() { S.q = q.value; qs = {}; draw(); keep(); if (S.q.trim()) { clearTimeout(sent); sent = setTimeout(function () { ga('gl_search', { n: rows.filter(function (r) { return !r.li.hidden; }).length }); }, 1200); } }
  function clear() { q.value = ''; search(); q.focus(); }
  q.addEventListener('input', function (e) { if (e.isComposing) { clr.hidden = !q.value; return; } search(); });
  q.addEventListener('compositionend', search);
  q.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.isComposing && q.value) { e.preventDefault(); clear(); } });
  root.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); });
  clr.addEventListener('click', clear); none.querySelector('button').addEventListener('click', function () { if (way === 'q') return clear(); S.f = 'all'; draw(); keep(); ga('gl_filter', { f: 'all' }); root.querySelector('[data-f="all"]').focus(); });
  sel.addEventListener('change', function () { S.o = sel.value; draw(); keep(); ga('gl_order', { o: S.o }); });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]'), h = e.target.closest('h2 button'), a = e.target.closest('li a[href]');
    if (b) { S.f = b.getAttribute('data-f'); draw(); keep(); ga('gl_filter', { f: S.f }); }
    else if (h) { var id = h.closest('.gx-s').id, m = norm(S.q) ? qs : S.shut; if (m[id]) delete m[id]; else m[id] = 1; draw(); keep(); ga('gl_sec', { on: m[id] ? 0 : 1 }); }
    else if (a) ga('gl_go', { to: (a.getAttribute('href').match(/lesson\d+/) || [''])[0], via: a.className === 'gx-go' ? 'lesson' : 'form' });
  });
  // a row ticked under a filter leaves the list: the next row's box takes the keyboard's place
  document.addEventListener('gl-checks', function () {
    var on = document.activeElement, i = -1, vis = $('.gx-list li').filter(function (li) { return !li.hidden && li.offsetParent; });
    if (S.f !== 'all') vis.forEach(function (li, k) { if (li.contains(on)) i = k; });
    draw();
    if (i >= 0 && vis[i].hidden) { var nx = vis.slice(i + 1).concat(vis.slice(0, i).reverse()).filter(function (li) { return !li.hidden; })[0]; if (nx) nx.querySelector('input').focus({ preventScroll: true }); }
  });
  q.value = S.q; draw();
})();
