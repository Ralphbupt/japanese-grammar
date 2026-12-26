  // ─── Share ───
  // jpShare({ url, title, text, src, anchor }): the system share sheet on touch
  // devices, otherwise a small menu (copy link, X, Weibo, Facebook, LINE) under
  // `anchor`. Shared links carry utm_source=share (+ utm_medium = how) so visits show up in GA.
  function track(n, p) { if (window.gaEvent) window.gaEvent(n, p); }
  function pageUrl() {
    var c = document.querySelector('link[rel="canonical"]');
    return c ? c.href : location.origin + location.pathname;
  }
  // Any element with data-jp-share="<src>" opens the share menu: data-url, or
  // data-hash (a section of this page, e.g. "#2-…"), and data-text optional.
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-jp-share]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    var h = el.getAttribute('data-hash');
    // data-sec: link to the section the button sits in (the nearest heading above it)
    if (!h && el.hasAttribute('data-sec')) {
      var n = el.closest('p') || el;
      while (n && !/^H[23]$/.test(n.tagName)) n = n.previousElementSibling;
      if (n && n.id) h = '#' + n.id;
    }
    jpShare({ src: el.getAttribute('data-jp-share'), anchor: el, text: el.getAttribute('data-text') || '',
      url: el.getAttribute('data-url') || (h ? pageUrl() + h : undefined) });
  });
  // The outside-click closer goes with the menu: a closer left behind (menu
  // closed by Esc or an item) used to shut the next menu as it opened.
  var shareOff = null;
  function closeShare() {
    var m = document.getElementById('share-menu'); if (m) m.remove();
    if (shareOff) { document.removeEventListener('click', shareOff); shareOff = null; }
  }
  // utm before any #fragment (#q=<id>, a section anchor, a team code), or it is lost.
  // sh=i = utm_source=share&utm_medium=image, in short: a QR code of fewer, larger squares (analytics.js spells it out).
  function shareLink(u, med) { var i = u.indexOf('#'), h = i < 0 ? '' : u.slice(i); u = i < 0 ? u : u.slice(0, i); return u + (u.indexOf('?') < 0 ? '?' : '&') + (med === 'image' ? 'sh=i' : 'utm_source=share&utm_medium=' + med) + h; }
  // The QR maker, fetched on first use: f(true) once window.qrcode is there, f(false) without a connection.
  function withQr(f) {
    if (window.qrcode) return f(true);
    var sc = document.createElement('script'); sc.src = '/qrcode.js'; sc.onload = function () { f(!!window.qrcode); }; sc.onerror = function () { sc.remove(); f(false); };
    document.head.appendChild(sc);
  }
  // Clipboard API, then the old execCommand route; no() = neither worked, show the text to copy by hand.
  function copyText(str, done, no) {
    var legacy = function () {
      var ta = document.createElement('textarea'), ok = false;
      ta.value = str; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (x) {}
      ta.remove();
      if (ok) done(); else no();
    };
    if (navigator.clipboard) navigator.clipboard.writeText(str).then(done, legacy); else legacy();
  }
  function jpShare(o) {
    o = o || {};
    var en = isEnUi(), base = o.url || pageUrl();
    // utm_medium = where it went (2026-12-03): native sheet, copy, text, qr, wechat (in-app), x, facebook, line, reddit.
    var mk = function (med) { return shareLink(base, med); };
    var title = o.title || document.title, text = window.jpTrad ? window.jpTrad.text(o.text || '') : o.text || '';
    var src = o.src || 'page', page = location.pathname;
    var wechat = /MicroMessenger/i.test(navigator.userAgent), url = mk(wechat ? 'wechat' : 'copy');
    if (!wechat && navigator.share && window.matchMedia && matchMedia('(pointer: coarse)').matches) {
      track('share_open', { src: src, how: 'native', page: page });
      navigator.share({ title: title, text: text, url: mk('native') })
        .then(function () { track('share', { src: src, method: 'native', page: page }); })
        .catch(function () {});
      return;
    }
    if (document.getElementById('share-menu')) { closeShare(); return; }
    track('share_open', { src: src, how: wechat ? 'wechat' : 'menu', page: page });
    var desc = (document.querySelector('meta[name="description"]') || {}).content || '';
    var msg = (text ? text + ' ' : '') + url;
    var tUrl = mk('text'), blurb = text ? (text + ' ' + tUrl) : title + (desc ? '\n' + desc : '') + '\n' + tUrl, e = encodeURIComponent;
    var N = {
      x: ['X', 'https://x.com/intent/post?text=' + e(text || title) + '&url=' + e(mk('x'))],
      facebook: ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + e(mk('facebook'))],
      line: ['LINE', 'https://social-plugins.line.me/lineit/share?url=' + e(mk('line'))],
      reddit: ['Reddit', 'https://www.reddit.com/submit?url=' + e(mk('reddit')) + '&title=' + e(title)]
    };
    // Inside WeChat its own ··· menu is the way to share (to a chat or Moments).
    var items = wechat ? ['hint', 'copy'] : en ? ['copy', 'qr', 'x', 'facebook', 'line', 'reddit'] : ['copy', 'qr', 'text', 'x'];
    var m = document.createElement('div');
    m.id = 'share-menu';
    m.setAttribute('role', 'menu');
    m.innerHTML = items.map(function (k) {
      if (k === 'hint') return '<p class="sm-hint">' + (en ? 'Tap ··· at the top right → Send to chat / Share to Moments' : '点右上角「···」→ 发送给朋友 / 分享到朋友圈') + '</p>';
      if (k === 'copy') return '<button type="button" data-net="copy">🔗 ' + (en ? 'Copy link' : '复制链接') + '</button>';
      if (k === 'qr') return '<button type="button" data-net="qr">' + (en ? 'QR code' : '二维码（微信扫一扫）') + '</button>';
      if (k === 'text') return '<button type="button" data-net="text">复制分享文案（小红书 / 朋友圈）</button>';
      return '<a href="' + N[k][1] + '" target="_blank" rel="noopener" data-net="' + k + '">' + N[k][0] + '</a>';
    }).join('');
    document.body.appendChild(m);
    var place = function () {
      var r = (o.anchor || document.body).getBoundingClientRect(), w = m.offsetWidth;
      m.style.top = Math.max(8, Math.min(r.bottom + 6, window.innerHeight - m.offsetHeight - 8)) + 'px';
      m.style.left = Math.max(8, r.left + w <= window.innerWidth - 8 ? r.left : r.right - w) + 'px';
    };
    place();
    var copy = function (b, str, label) {
      var done = function () { b.textContent = '✓ ' + (en ? 'Copied' : label || '已复制'); b.classList.add('sm-ok'); setTimeout(closeShare, 1100); };
      copyText(str, done, function () {
        b.outerHTML = '<textarea readonly rows="3" class="sm-manual"></textarea>';
        var box = m.querySelector('.sm-manual'); box.value = str; box.focus(); box.select();
      });
    };
    var showQr = function () {
      withQr(function (ok) {
        if (!ok) { m.innerHTML = '<p class="sm-hint">' + (en ? 'The QR code did not load. Please copy the link.' : '二维码载入失败，请复制链接发到微信。') + '</p>'; return; }
        var q = window.qrcode(0, 'M'); q.addData(mk('qr')); q.make();
        m.innerHTML = '<div class="sm-qr">' + q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) + '</div>' +
          '<p class="sm-hint">' + (en ? 'Scan it with a phone to open this page there' : '用微信扫一扫打开，再点右上角「···」→ 分享到朋友圈 / 发送给朋友') + '</p>';
        place();
      });
    };
    m.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var b = ev.target.closest('[data-net]');
      if (!b) return;
      var net = b.getAttribute('data-net');
      track('share', { src: src, method: net, page: page });
      if (net === 'copy') copy(b, msg);
      else if (net === 'text') copy(b, blurb, '已复制，去粘贴吧');
      else if (net === 'qr') showQr();
      else setTimeout(closeShare, 0);
    });
    setTimeout(function () {
      if (!document.body.contains(m)) return;
      shareOff = function (ev) { if (!m.contains(ev.target)) closeShare(); };
      document.addEventListener('click', shareOff);
    }, 0);
  }
  window.jpShare = jpShare; jpShare.link = shareLink; jpShare.qr = withQr; jpShare.copy = copyText;
  // Esc closes the menu and nothing behind it (a finished round, the kana quiz), so before the page's own keys.
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('share-menu')) { e.stopPropagation(); closeShare(); } }, true);

