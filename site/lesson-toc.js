// A grammar lesson's own table of contents (aileen, 2026-12-20: 语法课程页面导航与交互优化). The sidebar is the
// site's navigation only; this is the lesson's: a 本课目录 button beside the title (.ls-toc-btn[data-ls="head"]),
// the same button in a slim bar that slides in under the header once the title has gone up (.ls-bar), and one
// list (#ls-toc) built from the lesson's own h2 headings — a popover under the button on wide screens, a sheet
// from the bottom on phones. One list, one current section (scrollspy), one jump function for both.
// GA: sb_toc {n, via: 'toc'} on a jump (the event the sidebar's list sent before).
(function () {
  var art = document.querySelector('article.lesson'), headBtn = document.querySelector('.ls-toc-btn[data-ls="head"]');
  if (!art || !headBtn) return;
  var zh = (document.documentElement.lang || '').indexOf('zh') === 0, T = function (a, b) { return zh ? a : b; };
  var root = document.documentElement;
  var txt = function (el) { if (!el) return ''; var c = el.cloneNode(true); [].forEach.call(c.querySelectorAll('rt,rp,.visually-hidden'), function (x) { x.remove(); }); return c.textContent.replace(/\s+/g, ' ').trim(); };
  // the sections: every h2 of the lesson but the review schedule at its end
  var hs = [].filter.call(art.querySelectorAll('h2[id]'), function (h) { return h.id !== '复习计划' && h.offsetParent !== null; });
  if (!hs.length) return;
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>';

  // ── the list ──
  var box = document.createElement('div');
  box.id = 'ls-toc'; box.className = 'ls-toc'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', T('本课目录', 'In this lesson'));
  box.innerHTML = '<div class="ls-toc-h"><span>' + T('本课目录', 'In this lesson') + '</span><button type="button" class="ls-toc-x" aria-label="' + T('关闭', 'Close') + '">×</button></div><ol class="ls-toc-l"></ol>';
  var ol = box.querySelector('ol');
  var links = hs.map(function (h, i) {
    var sp = [].filter.call(h.querySelectorAll('[class^="lang-"]'), function (x) { return x.offsetParent !== null; })[0] || h;
    var num = txt(sp.querySelector('.gp-num')).replace('.', ''), pat = txt(sp.querySelector('.gp-pat')), gl = txt(sp.querySelector('.gp-gloss'));
    var li = document.createElement('li'), a = document.createElement('a');
    a.href = '#' + encodeURIComponent(h.id);
    if (num) { a.className = 'ls-gp'; a.innerHTML = '<span class="ls-n"></span><span class="ls-p"></span>' + (gl ? '<span class="ls-g"></span>' : ''); a.children[0].textContent = num; a.children[1].textContent = pat || txt(sp); if (gl) a.children[2].textContent = gl; }
    else a.textContent = txt(sp);
    a.addEventListener('click', function (e) { e.preventDefault(); go(i); });
    li.appendChild(a); ol.appendChild(li); return a;
  });
  document.body.appendChild(box);
  var shade = document.createElement('div'); shade.className = 'ls-shade'; shade.hidden = true; document.body.appendChild(shade);

  // ── the bar under the header ──
  var kick = txt(art.querySelector('.lesson-kicker')).split(' · ');   // 第 2 课 · N5 → N5 · 第 2 课
  var bar = document.createElement('div');
  bar.className = 'ls-bar'; bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<div class="ls-bar-in"><span class="ls-bar-t"><b></b><span></span></span><button type="button" class="ls-toc-btn" data-ls="bar" aria-haspopup="dialog" aria-expanded="false" tabindex="-1">' + ICON + '<span>' + T('本课目录', 'Contents') + '</span><i aria-hidden="true"></i></button></div>';
  bar.querySelector('b').textContent = kick.reverse().join(' · ');
  // opened from a list of points: the way back is here too, the link having led into the middle of the lesson
  var from = document.querySelector('.ls-from:not([hidden]) a');
  if (from) { var bk = from.cloneNode(false); bk.className = 'ls-bar-b'; bk.textContent = '← ' + from.getAttribute('data-s'); bk.setAttribute('aria-label', from.textContent.slice(2)); bk.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); from.click(); }); bar.querySelector('.ls-bar-in').prepend(bk); }
  bar.querySelector('.ls-bar-t span').textContent = txt(art.querySelector('.h1-topic')) || txt(art.querySelector('h1'));
  document.body.appendChild(bar);
  var barBtn = bar.querySelector('.ls-toc-btn'), btns = [headBtn, barBtn];

  // What covers the top of the screen: the site's header (wide) or the phone bar while it shows, plus our bar.
  var phone = function () { return innerWidth <= 768; };
  // --head-h / --mbar-h are calc()s: measure them on a probe rather than parse them
  var probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;top:0;left:0;width:0';
  document.body.appendChild(probe);
  function len(v) { probe.style.height = v; return probe.offsetHeight; }
  function topCover(withBar) {
    var h = phone() ? len('var(--sat, 0px)') + (root.classList.contains('mbar-hidden') ? 0 : len('var(--mbar-h, 52px)')) : len('var(--head-h, 0px)');
    return h + (withBar ? bar.offsetHeight : 0);
  }
  var barOn = false, barIn = bar.firstChild;
  // the bar starts at the sidebar's edge (when it shows beside the page) and its contents line up with the text
  function fitBar() {
    var sb = document.getElementById('sidebar'), l = 0;
    if (sb && !phone() && !document.body.classList.contains('sidebar-collapsed')) l = Math.max(0, sb.getBoundingClientRect().right);
    var r = art.getBoundingClientRect();
    bar.style.left = l + 'px';
    barIn.style.margin = '0'; barIn.style.maxWidth = 'none';
    barIn.style.paddingLeft = Math.max(12, r.left - l) + 'px';
    barIn.style.width = (r.right - l) + 'px';
  }
  function barSpy() {
    var on = headBtn.getBoundingClientRect().bottom < topCover(false) + 4;
    if (on === barOn) return;
    barOn = on;
    if (on) fitBar();
    bar.classList.toggle('on', on); bar.setAttribute('aria-hidden', on ? 'false' : 'true'); barBtn.tabIndex = on ? 0 : -1;
    if (open && (on ? opener === headBtn : opener === barBtn)) close(false);
  }

  // ── open / close ──
  var open = false, opener = null;
  function sheet() { return innerWidth <= 640; }
  function place() {
    if (sheet()) { box.style.cssText = ''; return; }
    var r = opener.getBoundingClientRect(), w = Math.min(280, innerWidth - 24), below = innerHeight - r.bottom - 16, above = r.top - topCover(false) - 16;
    var up = below < 260 && above > below;
    box.style.width = w + 'px';
    box.style.left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12)) + 'px';
    box.style.maxHeight = Math.max(160, up ? above : below) + 'px';
    if (up) { box.style.top = ''; box.style.bottom = (innerHeight - r.top + 6) + 'px'; }
    else { box.style.bottom = ''; box.style.top = (r.bottom + 6) + 'px'; }
  }
  function show(b) {
    opener = b; open = true;
    box.hidden = false; box.classList.toggle('ls-sheet', sheet());
    if (sheet()) { shade.hidden = false; root.classList.add('ls-lock'); }
    place();
    btns.forEach(function (x) { x.setAttribute('aria-expanded', x === b ? 'true' : 'false'); });
    var a = links[cur] || links[0];
    a.focus({ preventScroll: true });
    var l = box.querySelector('.ls-toc-l'), ar = a.getBoundingClientRect(), lr = l.getBoundingClientRect();
    if (ar.top < lr.top || ar.bottom > lr.bottom) l.scrollTop += ar.top - lr.top - lr.height / 3;
  }
  function close(focus) {
    if (!open) return;
    open = false; box.hidden = true; shade.hidden = true; root.classList.remove('ls-lock');
    btns.forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
    if (focus !== false && opener && (opener !== barBtn || barOn)) opener.focus({ preventScroll: true });
  }
  btns.forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); if (open && opener === b) close(); else { if (open) close(false); show(b); } }); });
  box.querySelector('.ls-toc-x').addEventListener('click', function () { close(); });
  shade.addEventListener('click', function () { close(); });
  document.addEventListener('click', function (e) { if (open && !box.contains(e.target)) close(false); });
  document.addEventListener('keydown', function (e) {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      var i = links.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); var j = Math.max(0, Math.min(links.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); links[j].focus();
    }
  });
  window.addEventListener('resize', function () { if (open) { box.classList.toggle('ls-sheet', sheet()); if (sheet()) { shade.hidden = false; root.classList.add('ls-lock'); } else { shade.hidden = true; root.classList.remove('ls-lock'); } place(); } });

  // ── jump: the heading lands just under what covers the screen's top ──
  function go(i) {
    var h = hs[i];
    close(false);
    var y = h.getBoundingClientRect().top + scrollY, down = y > scrollY;
    // going down on a phone, the phone bar slides away; the slim bar is up once the title has gone
    var cover = phone() && down ? len('var(--sat, 0px)') : topCover(false);
    cover += (y - 10 > (headBtn.getBoundingClientRect().bottom + scrollY)) ? (bar.offsetHeight || 46) : 0;
    scrollTo({ top: Math.max(0, y - cover - 14), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    try { history.replaceState(history.state, '', '#' + encodeURIComponent(h.id)); } catch (e) {}
    mark(i, true);
    if (window.gaEvent) window.gaEvent('sb_toc', { n: i + 1, via: 'toc' });
  }

  // ── scrollspy: the section whose heading has passed a line a little under the bars ──
  var cur = -1, hold = 0, tick = false;
  function mark(k, lock) {
    if (lock) hold = Date.now() + 900;   // a jump in progress: do not flicker through the sections it passes
    if (k === cur) return;
    if (cur >= 0) { links[cur].removeAttribute('aria-current'); }
    cur = k;
    if (k >= 0) links[k].setAttribute('aria-current', 'true');
  }
  function spy() {
    tick = false;
    barSpy();
    if (Date.now() < hold) return;
    var line = topCover(true) + 60, k = -1;
    for (var i = 0; i < hs.length; i++) { if (hs[i].getBoundingClientRect().top <= line) k = i; else break; }
    mark(k);
  }
  window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(spy); } if (open && !sheet()) place(); }, { passive: true });
  window.addEventListener('resize', function () { if (barOn) fitBar(); spy(); });
  document.addEventListener('transitionend', function (e) { if (barOn && e.target && e.target.id === 'sidebar') fitBar(); });
  spy();
})();
