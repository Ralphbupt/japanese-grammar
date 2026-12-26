const { SITE_PATH } = require("../config");

// ─── Site search (command palette) ───
// The #search-btn in the sidebar toolbar and the "/" shortcut open a modal
// that lazy-fetches search-index.json and filters lessons by title /
// grammar-point term / level. Self-contained; relies only on window.gaEvent
// (optional) and the prebuilt index.
const SEARCH_JS = `<script>
(function() {
  var PATH = ${JSON.stringify(SITE_PATH)};
  var idx = null, loading = false, overlay, input, results, sel = -1;
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function ensureIndex() {
    if (idx || loading) return;
    loading = true;
    fetch(PATH + 'search-index.json').then(function(r){ return r.json(); })
      .then(function(d){ idx = d; loading = false; if (overlay && !overlay.hidden) render(input.value); })
      .catch(function(){ loading = false; });
  }
  function buildUI() {
    overlay = document.createElement('div');
    overlay.id = 'search-overlay';
    overlay.hidden = true;
    overlay.innerHTML = '<div id="search-box" role="dialog" aria-modal="true" aria-label="搜索课程">' +
      '<input id="search-input" type="search" autocomplete="off" spellcheck="false" placeholder="搜索语法点或课程… / Search grammar or lessons…" aria-label="搜索">' +
      '<ul id="search-results"></ul>' +
      '<div id="search-hint">↑↓ 选择 · Enter 打开 · Esc 关闭</div></div>';
    document.body.appendChild(overlay);
    input = overlay.querySelector('#search-input');
    results = overlay.querySelector('#search-results');
    overlay.addEventListener('click', function(e){ if (e.target === overlay) close(); });
    input.addEventListener('input', function(){ render(input.value); });
    input.addEventListener('keydown', onKey);
    results.addEventListener('click', function(e){
      var a = e.target.closest && e.target.closest('a');
      if (a && window.gaEvent) window.gaEvent('search_select', { to: new URL(a.href).pathname });
    });
  }
  function render(q) {
    q = (q || '').trim().toLowerCase(); if (window.jpTrad) q = jpTrad.fold(q);
    q = q.replace(/(日檢|日检|(日本語|日本语|日语|日語|日文)?能力(試驗|試験|试验|考試|考试|測試|测试|測驗|测验|考))/g, 'jlpt ').trim(); // the exam's Chinese names: the pages say JLPT
    sel = -1;
    if (!idx) { results.innerHTML = '<li class="search-empty">加载中… / Loading…</li>'; return; }
    var m;
    if (!q) { m = idx.slice(0, 12); }
    else {
      // Rank point-title (and level) hits above parent-lesson-context hits,
      // so the exact grammar point leads and its siblings follow.
      var inT = [], inC = [];
      for (var i = 0; i < idx.length; i++) {
        var r = idx[i];
        if ((r.t + ' ' + r.l).toLowerCase().indexOf(q) !== -1) inT.push(r);
        else if ((r.c || '').toLowerCase().indexOf(q) !== -1) inC.push(r);
      }
      m = inT.concat(inC);
      // Several words (jlpt n2) nowhere as one: the entries that have each of them.
      var ws = q.split(' ').filter(Boolean);
      if (!m.length && ws.length > 1) m = idx.filter(function(r){ var h = (r.t + ' ' + r.l + ' ' + r.id + ' ' + (r.c || '')).toLowerCase(); return ws.every(function(w){ return h.indexOf(w) !== -1; }); });
      m = m.slice(0, 40);
    }
    if (!m.length) { results.innerHTML = '<li class="search-empty">无结果 / No results</li>'; return; }
    results.innerHTML = m.map(function(r){
      return '<li><a href="' + PATH + r.id + '/' + (r.s ? '#' + r.s : '') + '">' +
        '<span class="sr-lvl">' + esc(r.l) + '</span>' +
        '<span class="sr-title">' + esc(r.t) + '</span>' +
        (r.c ? '<span class="sr-pts">' + esc(r.c) + '</span>' : '') + '</a></li>';
    }).join('');
  }
  function setSel(n) {
    var as = results.querySelectorAll('a');
    if (!as.length) return;
    sel = (n + as.length) % as.length;
    for (var i=0;i<as.length;i++) as[i].classList.toggle('sel', i===sel);
    as[sel].scrollIntoView({ block: 'nearest' });
  }
  function onKey(e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel(sel+1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(sel-1); }
    else if (e.key === 'Enter') { var as = results.querySelectorAll('a'); var a = sel >= 0 ? as[sel] : as[0]; if (a) location.href = a.href; }
  }
  function open() {
    if (window.jpnotesCloseSettings) window.jpnotesCloseSettings();
    if (!overlay) buildUI();
    ensureIndex();
    overlay.hidden = false;
    document.body.classList.add('search-open');
    input.value = ''; render('');
    setTimeout(function(){ input.focus(); }, 0);
    if (window.gaEvent) window.gaEvent('search_open', {});
  }
  function close() { if (overlay) { overlay.hidden = true; document.body.classList.remove('search-open'); } }
  document.addEventListener('keydown', function(e) {
    if (e.key === '/' && !/^(input|textarea|select)$/i.test(e.target.tagName || '') && !e.target.isContentEditable) { e.preventDefault(); open(); }
  });
  function bindBtn() {
    var b = document.getElementById('search-btn');
    if (!b) return;
    b.addEventListener('click', open);
    b.addEventListener('pointerenter', ensureIndex);
  }
  if (document.readyState !== 'loading') bindBtn();
  else document.addEventListener('DOMContentLoaded', bindBtn);
})();
</script>`;

module.exports = { SEARCH_JS };
