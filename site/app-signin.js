/* /app/signin/: the app's "Sign in with Google" (computers, Android) opens this page in the browser.
 * Address: #c=<SHA-256 of the app's secret>&s=<the app's mark for this try>&to=<port | app>.
 * Signed in here (or once signed in, with the site's own ways), a press of the button gets a one-time code from
 * the account server and hands it to the app: http://127.0.0.1:<port>/signin on a computer, jpnotes://signin on
 * Android. Nowhere else: the address takes a port number or the word "app", never a host. The code is of no use
 * without the secret, which stays in the app. Never by itself: a link somebody sends must not sign anything in.
 */
(function () {
  'use strict';
  var box = document.getElementById('app-signin'), A = window.jpAccount;
  if (!box) return;
  var en = box.getAttribute('data-lang') === 'en', T = function (zh, e) { return en ? e : zh; };
  var h = {}; location.hash.slice(1).split('&').forEach(function (x) { var i = x.indexOf('='); if (i > 0) h[x.slice(0, i)] = x.slice(i + 1); });
  var ok = A && /^[0-9a-f]{64}$/.test(h.c || '') && /^[A-Za-z0-9_-]{16,64}$/.test(h.s || '') && (h.to === 'app' || (/^\d{4,5}$/.test(h.to || '') && +h.to > 1023 && +h.to < 65536));
  function ga(n, p) { try { if (window.gaEvent) window.gaEvent(n, p); } catch (e) {} }
  function p(cls, text) { var e = document.createElement('p'); e.className = cls; e.textContent = text; return e; }
  function put() { box.textContent = ''; for (var i = 0; i < arguments.length; i++) box.appendChild(arguments[i]); }
  if (!ok) return put(p('as-line', T('这一页要从 jpnotes App 里打开：在 App 里点「用 Google 登录」。', 'Open this page from the jpnotes app: choose “Sign in with Google” there.')));

  function ask(mail) {
    var b = document.createElement('button'), err = p('as-err', '');
    b.type = 'button'; b.className = 'as-btn'; b.textContent = T('登录到 App', 'Sign in to the app');
    b.onclick = function () {
      b.disabled = true; err.textContent = '';
      A.grant(h.c).then(function (code) {
        ga('app_signin', { to: h.to === 'app' ? 'android' : 'desktop' });
        var to = (h.to === 'app' ? 'jpnotes://signin' : 'http://127.0.0.1:' + h.to + '/signin') + '?code=' + encodeURIComponent(code) + '&s=' + encodeURIComponent(h.s);
        location.href = to;
        // Still here (the page stays under the app on Android; a browser may also stop the jump): the same way as a link.
        setTimeout(function () {
          var l = document.createElement('a'); l.className = 'as-btn'; l.href = to; l.textContent = T('回到 App', 'Back to the app');
          put(p('as-line', T('登录好了，回到 App 就行。', 'Done. Return to the app.')), l);
        }, 1500);
      }).catch(function (e) {
        b.disabled = false;
        if (e.status === 401) return start();       // signed out meanwhile
        err.textContent = T('没有成功，再点一次试试。', 'That did not work. Try once more.');
      });
    };
    put(p('as-line', T('App 会用这个账号登录：', 'The app will be signed in as:')), p('as-mail', mail), b, err,
      p('as-sub', T('不是你自己刚在 App 里点的登录，就关掉这一页。想换账号，先在右上角的账号按钮里退出。', 'If you did not just choose to sign in from the app, close this page. For another account, sign out first with the account button at the top right.')));
  }
  function start() {
    if (A.email()) return ask(A.email());
    var d = document.createElement('div');
    put(p('as-line', T('先登录 jpnotes.dev，再回到 App。', 'Sign in to jpnotes.dev first, then return to the app.')), d);
    A.mount(d);
    (function wait() { if (A.email()) ask(A.email()); else setTimeout(wait, 400); })();
  }
  start();
})();
