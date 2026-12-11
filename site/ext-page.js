/* /extension/ (what the browser extension does, where to get it) and /extension/welcome/
 * (the page the extension opens once after it is installed). build.js writes both pages
 * whole; this script only adds what the browser alone can tell:
 *
 *  - is the extension here? On jpnotes.dev its content script marks the page with
 *    <html data-jpext="<version>">. #ext-app gets data-ext="on" | "off" (CSS shows the
 *    "installed" line instead of the install button, or the "can't see it" note on the
 *    welcome page).
 *  - on the welcome page, which steps of the guide were done, each ticked once:
 *      hover — the extension highlights the word it looked up (CSS highlight "jpn-hover")
 *      marks — it wraps marked words in span.jpn-w
 *      save  — it hands a saved word to the site's word list and posts {jpext: 1, op: 'words'}
 *
 * GA (the site's own; the extension has none): ext_page / ext_welcome {det, v},
 * ext_step {s}, ext_install_click {where}. No word and no page address is part of them.
 */
(function () {
  var app = document.getElementById('ext-app');
  if (!app) return;
  var welcome = app.getAttribute('data-page') === 'welcome';
  function ga(name, p) { try { if (window.gaEvent) window.gaEvent(name, p); } catch (e) {} }
  function ver() { return document.documentElement.getAttribute('data-jpext') || ''; }

  // The content script runs once the page is idle: give it three seconds before saying "not here".
  var t0 = Date.now();
  (function look() {
    var v = ver();
    if (!v && Date.now() - t0 < 3000) return setTimeout(look, 250);
    app.setAttribute('data-ext', v ? 'on' : 'off');
    [].forEach.call(app.querySelectorAll('[data-ext-ver]'), function (el) { el.textContent = v ? 'v' + v : ''; });
    ga(welcome ? 'ext_welcome' : 'ext_page', { det: v ? 1 : 0, v: v });
  })();

  app.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[data-ext-install]');
    if (a) ga('ext_install_click', { where: a.getAttribute('data-ext-install') });
  });

  if (!welcome) return;
  var done = {};
  function tick(s) {
    if (done[s]) return;
    done[s] = 1;
    var li = app.querySelector('[data-step="' + s + '"]');
    if (li) li.classList.add('done');
    ga('ext_step', { s: s });
  }
  // hover: asked only while the pointer is over the sample text
  var box = document.getElementById('ext-try'), iv = null;
  function lit() { try { return !!(window.CSS && CSS.highlights && CSS.highlights.has('jpn-hover')); } catch (e) { return false; } }
  if (box) {
    box.addEventListener('mouseenter', function () {
      if (done.hover || iv) return;
      iv = setInterval(function () { if (lit()) { tick('hover'); clearInterval(iv); iv = null; } }, 250);
    });
    box.addEventListener('mouseleave', function () { if (iv) { clearInterval(iv); iv = null; } });
    // marks: the extension rewrites the sample text when "Mark levels" or "Furigana" goes on
    var seen = function () { if (box.querySelector('.jpn-w')) tick('marks'); };
    seen();
    try { new MutationObserver(seen).observe(box, { childList: true, subtree: true }); } catch (e) {}
  }
  window.addEventListener('message', function (ev) {
    if (ev.origin === location.origin && ev.data && ev.data.jpext === 1 && ev.data.op === 'words') tick('save');
  });
})();
