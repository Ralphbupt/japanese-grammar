// The browser extension's one-line hint (build/config.js: extHint() on news and level word pages, extCard() on the home page and 生词本; owner, 2026-12-21).
// Shown on desktop Chrome / Edge only, when the page sees no extension (content.js sets <html data-jpext>),
// until the reader closes it (jp_ext_hint_off). GA ext_hint {act: show | click | close, where}.
(function () {
  // The home page holds a card in each language; its language switch shows the right one.
  var all = [].slice.call(document.querySelectorAll('[data-ext-hint]'));
  if (!all.length) return;
  var ua = navigator.userAgent || '';
  if (!/Chrome\//.test(ua) || /Mobile|Android|OPR\/|SamsungBrowser|YaBrowser|CriOS/.test(ua) || matchMedia('(pointer: coarse)').matches) return;
  try { if (localStorage.getItem('jp_ext_hint_off')) return; } catch (e) {}
  var ga = function (act) { if (window.gaEvent) window.gaEvent('ext_hint', { act: act, where: all[0].getAttribute('data-ext-hint') }); };
  setTimeout(function () {   // the content script marks the page shortly after load
    if (document.documentElement.hasAttribute('data-jpext')) return;
    all.forEach(function (p) { p.hidden = false; });
    if (!window.IntersectionObserver) return ga('show');
    // shown = really on the screen, once a page
    var io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); ga('show'); } }, { threshold: .5 });
    all.forEach(function (p) { io.observe(p); });
  }, 1500);
  all.forEach(function (p) {
    p.addEventListener('click', function (e) {
      if (e.target.closest('a')) ga('click');
      else if (e.target.closest('.ext-hint-x')) { all.forEach(function (x) { x.hidden = true; }); ga('close'); try { localStorage.setItem('jp_ext_hint_off', String(Date.now())); } catch (er) {} }
    });
  });
})();

