const { SITE, AB_LOADER, NOTES_LOADER } = require("../config");

const GTAG_DEFERRED = AB_LOADER + NOTES_LOADER + `<script>
(function() {
  var ua = navigator.userAgent || '';
  // Skip GA for automation / crawlers / SEO tools — they all match here.
  if (navigator.webdriver) return;
  if (/HeadlessChrome|Lighthouse|PhantomJS|Puppeteer|Playwright|crawler|spider|bot|Slurp|facebookexternalhit/i.test(ua)) return;
  // Headless renderers with a normal user agent: 800x600 is their default screen
  // (2026-11: ~170 "readers" in 28 days, 148 from China, all direct, 3 engaged
  // sessions, 0 answers), and 1366x1366 behaved the same. No real device today.
  var scr = screen.width + 'x' + screen.height;
  if (scr === '800x600' || scr === '1366x1366') return;

  var TID = 'G-D1KNQTFN1R', URL_ = 'https://www.google-analytics.com/g/collect';
  // gtag flags key events itself with _c=1; this sender has to do the same, or
  // GA records them as ordinary events. Keep in step with the GA admin list.
  var KEY_EVENTS = ['quiz_finish', 'quiz_ai', 'share', 'account_login'];
  var debug = /[?&]ga_debug\\b/.test(location.search);
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  // Own visits stay out of the numbers: only the live host counts (localhost
  // previews don't, unless ?ga_debug), and ?ga_off opts this browser out for
  // good (?ga_on undoes it).
  if (location.hostname !== '${new URL(SITE).hostname}' && !debug) return;
  if (/[?&]ga_off\\b/.test(location.search)) store('jp_ga_off', '1');
  if (/[?&]ga_on\\b/.test(location.search)) store('jp_ga_off', '0');
  if (store('jp_ga_off') === '1') { if (/[?&]ga_off\\b/.test(location.search)) console.info('GA: this browser is opted out (?ga_on to undo)'); return; }
  // Readers in Europe (by time zone, so the EEA, the UK and Switzerland are
  // covered; 2026-12-03): no analytics until they say yes on a small bar at the
  // bottom. jp_consent 'y' / 'n'; 'n' works like ?ga_off. ?consent=ask shows the
  // bar anywhere (testing). Changed later in the settings dialog (访问统计).
  var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  var askEu = /^Europe\\/|^Atlantic\\/(Reykjavik|Canary|Madeira|Azores|Faroe)$/.test(tz) || /[?&]consent=ask\\b/.test(location.search);
  var consent = store('jp_consent');
  if (askEu && consent === 'n') return;
  if (askEu && consent !== 'y') { consentBar(); return; }
  boot();
  function consentBar() {
    function show() {
      if (document.getElementById('jp-consent')) return;
      var en = (document.documentElement.getAttribute('data-force-lang') || (document.body.classList.contains('lang-en') ? 'en' : 'zh')) === 'en';
      var bar = document.createElement('div');
      bar.id = 'jp-consent'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', en ? 'Analytics' : '访问统计');
      bar.innerHTML = '<p>' + (en ? 'May we count your visit? We use Google Analytics, which keeps a random ID in this browser, to see which pages help. The site works the same either way. '
        : '可以统计你的访问吗？本站用 Google Analytics（会在这个浏览器里存一个随机编号）了解哪些页面有用。不同意也能正常使用。')
        + '<a href="/' + (en ? '' : 'zh/') + 'privacy/">' + (en ? 'Privacy' : '隐私政策') + '</a></p>'
        + '<div><button type="button" data-c="n">' + (en ? 'No thanks' : '不同意') + '</button><button type="button" data-c="y">' + (en ? 'OK' : '同意') + '</button></div>';
      bar.addEventListener('click', function(e) {
        var b = e.target.closest && e.target.closest('button[data-c]'); if (!b) return;
        var c = b.getAttribute('data-c'); store('jp_consent', c); bar.remove();
        if (c === 'y') { boot(); window.gaEvent('consent', { c: 'y', via: 'bar' }); }
      });
      document.body.appendChild(bar);
    }
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }
  function boot() {
  function rnd() { return Math.floor(Math.random() * 2147483647); }
  var now = function() { return Date.now(); };

  // Client id: existing gtag cookie (GA1.1.<rand>.<ts>) → ours → new.
  var cid = store('jp_ga_cid'), firstVisit = false;
  if (!cid) {
    var m = document.cookie.match(/(?:^|; )_ga=GA\\d\\.\\d\\.(\\d+\\.\\d+)/);
    cid = m ? m[1] : rnd() + '.' + Math.floor(now() / 1000);
    firstVisit = !m;
    store('jp_ga_cid', cid);
  }
  // Session: new after 30 min without a hit. s = { id, n (count), t (last hit, 0 = none yet), pv }.
  // Checked again on every hit, not just at page load: practice / listening /
  // mock pages stay open for hours without a reload, and a hit sent with a
  // session GA has already closed opens a session with no session_start, so
  // no source or landing page ("Unassigned"). A hit also picks up a session
  // another tab started meanwhile.
  var SESSION_MS = 30 * 60 * 1000;
  function readSess() { try { return JSON.parse(store('jp_ga_sess')); } catch (e) { return null; } }
  function fresh(s) { return s && s.id && now() - s.t <= SESSION_MS; }
  var sess = readSess();
  if (!fresh(sess)) sess = { id: Math.floor(now() / 1000), n: ((sess && sess.n) || 0) + 1, t: 0, pv: 0 };
  function syncSess() {
    var st = readSess();
    if (fresh(st)) { if (st.id !== sess.id) sess = st; return false; }
    if (sess.t && now() - sess.t > SESSION_MS) { sess = { id: Math.floor(now() / 1000), n: sess.n + 1, t: 0, pv: 0 }; return true; }
    return false;
  }

  // Where the reader came from (2026-12-29), kept for this tab: ent = { r: the other site's address, q: its utm_… , s: 1 once a hit
  // has told it }. LANG_REDIRECT_JS writes it too, before it leaves the page. Without it a fifth of the "direct" newcomers were
  // readers whose first page had gone before its page_view.
  // (No backslashes in these regexes: this script sits in a template literal.)
  var inApp = ([['doubao', /doubao/i], ['wecom', /wxwork/i], ['wechat', /MicroMessenger/], ['qq', /[ ;)]QQ[/]|MQQBrowser/],
        ['tiktok', /musical_ly|TikTok/], ['douyin', /aweme|BytedanceWebview|NewsArticle|TTWebView/], ['quark', /Quark[/]/], ['uc', /UCBrowser/],
        ['baidu', /baiduboxapp/], ['xiaohongshu', /xhsdiscover/], ['weibo', /Weibo/], ['zhihu', /ZhihuHybrid/], ['dingtalk', /DingTalk/], ['feishu', /Lark|Feishu/],
        ['line', / Line[/]/], ['facebook', /FBAN|FBAV|FB_IAB/], ['instagram', /Instagram/], ['threads', /Barcelona/], ['x', /Twitter/], ['kakaotalk', /KAKAOTALK/i],
        ['naver', /NAVER[(]inapp/], ['zalo', /Zalo/], ['discord', /Discord/], ['telegram', /Telegram/], ['snapchat', /Snapchat/], ['google-app', /GSA[/]/]]
        .filter(function(a) { return a[1].test(ua); })[0] || [''])[0];
  var ent = null; try { ent = JSON.parse(sessionStorage.getItem('jp_ent')); } catch (e) {}
  function keepEnt() { try { sessionStorage.setItem('jp_ent', JSON.stringify(ent)); } catch (e) {} }
  function withQ(u, q) { var h = u.indexOf('#'), f = h < 0 ? '' : u.slice(h); u = h < 0 ? u : u.slice(0, h); return u + (u.indexOf('?') < 0 ? '?' : '&') + q + f; }
  (function() {
    var r = document.referrer; if (r && r.split('/')[2] === location.host) r = '';
    var u = location.search.slice(1).split('&').filter(function(x) { return /^utm_/.test(x); }).join('&');
    if ((r || u) && !(ent && ent.r === r && ent.q === u)) { ent = { r: r, q: u }; keepEnt(); }
  })();
  // An app's own browser: the address keeps the source, so the page still says it when it is opened in Safari or Chrome, or sent on.
  function tagAddress() {
    var web = inApp || /; wv[)]/.test(ua) || (/iPhone|iPad/.test(ua) && !/Safari[/]/.test(ua) && !navigator.standalone);
    if (!web || /[?&](utm_|sh=|gclid=|fbclid=)/.test(location.search)) return;
    var tag = ent && ent.q || (inApp && !(ent && ent.r) ? 'utm_source=' + inApp + '.inapp&utm_medium=referral' : '');
    if (tag) try { history.replaceState(history.state, '', withQ(location.href, tag)); } catch (e) {}
  }

  var seq = 0, pageId = rnd(), started = false, queue = [];
  // Engagement time (_et): only while the tab is visible AND its window has
  // focus, and only up to IDLE after the last scroll / pointer / key / touch /
  // audio playback — a tab left open on a second screen no longer racks up
  // hours. One hit reports at most CAP.
  var IDLE = 10 * 60 * 1000, CAP = 30 * 60 * 1000, lastAct = now();
  function activeNow() { return !document.hidden && !document.prerendering && document.hasFocus(); }
  var visibleSince = activeNow() ? now() : 0, engagedMs = 0;
  function bank() {
    if (visibleSince) { var end = Math.min(now(), lastAct + IDLE); if (end > visibleSince) engagedMs += end - visibleSince; }
    visibleSince = activeNow() ? now() : 0;
  }
  function takeEngaged() { bank(); var e = Math.min(engagedMs, CAP); engagedMs = 0; return e; }
  function act() {
    if (visibleSince && now() - lastAct > IDLE) bank();
    lastAct = now();
    if (!visibleSince && activeNow()) visibleSince = now();
  }
  ['scroll', 'pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'].forEach(function(t) { window.addEventListener(t, act, { passive: true, capture: true }); });
  document.addEventListener('play', act, true);
  document.addEventListener('timeupdate', act, true);
  window.addEventListener('focus', act);
  window.addEventListener('blur', bank);
  function send(name, params, extra) {
    // A session restarted mid-page opens with a page_view, as a reload would:
    // GA takes the landing page (and so the channel) from it.
    if (syncSess() && name !== 'page_view') send('page_view', {}, {});
    if (name === 'page_view') sess.pv++;
    var q = {
      v: 2, tid: TID, cid: cid, sid: sess.id, sct: sess.n, _p: pageId, _s: ++seq,
      seg: sess.pv > 1 || engagedMs + (visibleSince ? now() - visibleSince : 0) > 10000 ? 1 : 0,
      dl: location.href.replace(/([?&])sh=([ia])(?=[&#]|$)/, function(m, a, k) { return a + 'utm_source=share&utm_medium=' + (k === 'i' ? 'image' : 'app'); }), dt: document.title, ul: (navigator.language || '').toLowerCase(),
      sr: screen.width + 'x' + screen.height, en: name
    };
    if (!sess.t) q._ss = 1;                       // first hit of the session
    if (document.referrer && seq === 1) {
      q.dr = document.referrer;
      // A link inside the site: the previous page stays the page_referrer, but GA
      // must not take jpnotes.dev itself as the session's source (a session
      // restarted after 30 min on an internal link came out as "(not set)":
      // ~6% of sessions, 11-18…25). gtag marks these the same way.
      if (document.referrer.split('/')[2] === location.host) {
        // The page the reader arrived on was gone before it could send (the jump to /zh/, a quick tap): its source counts here.
        if (ent && !ent.s && (ent.r || ent.q)) { if (ent.r) q.dr = ent.r; else delete q.dr; if (ent.q && !/[?&]utm_/.test(q.dl)) q.dl = withQ(q.dl, ent.q); }
        else q['ep.ignore_referrer'] = 'true';
      }
    }
    // Apps that open links in their own browser (WeChat, Douyin, Doubao, LINE …) send
    // no referrer, so GA files those readers under "direct". Name the app as the
    // referrer instead (wechat.inapp …): GA then reports it as the source, and the
    // admin's channel table groups *.inapp. Only when nothing else names a source.
    else if (seq === 1 && !/[?&](utm_|sh=|gclid=|fbclid=)/.test(location.search)) {
      if (inApp) q.dr = 'https://' + inApp + '.inapp/';
    }
    if (seq === 1 && ent && !ent.s) { ent.s = 1; keepEnt(); }
    if (debug) q._dbg = 1;
    if (KEY_EVENTS.indexOf(name) >= 0) q._c = 1;
    // Which theme the page is actually shown in (auto resolved through the
    // system setting) and what the reader chose. GA custom dimensions theme / theme_pref.
    if (name === 'page_view') {
      var hc = document.documentElement.classList, pref = store('theme') || 'auto';
      q['ep.theme'] = hc.contains('theme-dark') ? 'dark' : hc.contains('tone-blue') ? 'blue' : hc.contains('tone-white') ? 'white' : hc.contains('tone-sepia') ? 'sepia' : hc.contains('theme-light') ? 'paper'
        : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'blue');
      q['ep.theme_pref'] = pref === 'light' ? 'paper' : pref;
    }
    // Experiment groups the reader has been shown (user property, GA dimension ab).
    try { var ab = window.jpAB && window.jpAB.up(); if (ab) q['up.ab'] = ab; } catch (e) {}
    // Opened from the installed app (PWA window / iPhone home screen) or in a browser tab:
    // user property app + the page_view's display, so installed readers' return rate can be compared.
    try { var dm = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone ? 'installed' : 'browser'; q['up.app'] = dm; if (name === 'page_view') q['ep.display'] = dm; } catch (e) {}
    // User properties: signed in, level last practised, streak band (quiz.js writes jp_up).
    try {
      q['up.signed_in'] = (JSON.parse(store('jp_acct')) || {}).token ? '1' : '0';
      // Device time zone (GA dimension tz): a reader in mainland China behind a
      // proxy shows up with a Japanese or US IP but keeps Asia/Shanghai here.
      var tz = window.Intl && Intl.DateTimeFormat().resolvedOptions().timeZone; if (tz) q['up.tz'] = String(tz).slice(0, 36);
      var upv = JSON.parse(store('jp_up')) || {};
      if (upv.lv) q['up.level'] = upv.lv;
      if (upv.sk) q['up.streak'] = upv.sk;
    } catch (e) {}
    for (var k in extra) q[k] = extra[k];
    for (var p in params) {
      var v = params[p];
      if (v === undefined || v === null) continue;
      // GA4 reads an event param named source / medium / campaign as the visit's
      // traffic source (the AI panel's source: 'example' became a "referrer" until
      // 2026-11-02), and direct visits then inherit it for 90 days. Never send one.
      if (p === 'source' || p === 'medium' || p === 'campaign' || p === 'campaign_id') p = 'p_' + p;
      q[(typeof v === 'number' ? 'epn.' : 'ep.') + p] = typeof v === 'number' ? v : String(v);
    }
    var url = URL_ + '?' + Object.keys(q).map(function(k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&');
    sess.t = now(); store('jp_ga_sess', JSON.stringify(sess));
    if (!(navigator.sendBeacon && navigator.sendBeacon(url))) {
      try { fetch(url, { method: 'POST', keepalive: true, mode: 'no-cors' }).catch(function() {}); } catch (e) {}
    }
  }

  function start() {
    if (started) return;
    started = true;
    var extra = {};
    if (firstVisit) extra._fv = 1;
    // A newcomer nothing is known of is asked once, after the first set (site/quiz/came.js).
    if (firstVisit && !(ent && (ent.r || ent.q)) && !inApp && !/[?&](utm_|sh=|gclid=|fbclid=)/.test(location.search)) store('jp_came', 'ask');
    send('page_view', {}, extra);
    tagAddress();
    queue.forEach(function(e) { send(e[0], e[1], { _et: takeEngaged() }); });
    queue = null;
    // Report foreground time when the page is hidden or left.
    function flush() {
      var et = takeEngaged();
      if (et > 0) send('user_engagement', {}, { _et: et });
    }
    document.addEventListener('visibilitychange', function() {
      if (document.hidden) flush(); else act();
    });
    window.addEventListener('pagehide', flush);
  }

  // Engagement gate: arm interaction listeners + a foreground-visibility
  // timer; whichever fires first starts sending, then everything is torn down.
  function arm() {
    var opts = { once: true, passive: true };
    var timer = null;
    function stopTimer() { if (timer) { clearTimeout(timer); timer = null; } }
    function startTimer() { if (!document.hidden && !document.prerendering && !timer) timer = setTimeout(trigger, 3000); }
    function trigger() {
      if (started) return;
      window.removeEventListener('scroll', trigger, opts);
      window.removeEventListener('pointerdown', trigger, opts);
      window.removeEventListener('keydown', trigger, opts);
      window.removeEventListener('touchstart', trigger, opts);
      stopTimer();
      start();
    }
    window.addEventListener('scroll', trigger, opts);
    window.addEventListener('pointerdown', trigger, opts);
    window.addEventListener('keydown', trigger, opts);
    window.addEventListener('touchstart', trigger, opts);
    document.addEventListener('visibilitychange', function() {
      if (started) return;
      if (document.hidden) { stopTimer(); bank(); } else { act(); startTimer(); }
    });
    // A prerendered page (Speculation Rules) is only "viewed" once activated.
    document.addEventListener('prerenderingchange', function() { act(); startTimer(); });
    startTimer();
  }
  if (document.readyState === 'complete') arm();
  else window.addEventListener('load', arm);

  // Event helper — callers don't need to guard their calls. Events fired
  // before the gate opens are queued and sent right after the page_view.
  window.gaEvent = function(name, params) {
    if (queue) queue.push([name, params || {}]);
    else send(name, params || {}, { _et: takeEngaged() });
  };

  // ─── Quality signals (2026-11-16) ───
  var conn = navigator.connection || {}, net = function() { return conn.effectiveType || ''; };
  // Script errors: the kind, where, and the message with any page text taken
  // out (2026-11-23: Japanese / Chinese runs and long quoted strings → …), so
  // "Cannot read properties of null (reading 'x')" stays but nothing a reader
  // saw does. err_file: the script's name, (page) = an inline script of this
  // page, (none) = no file (another origin's script, an extension). 3 per page.
  var errs = 0;
  function clean(m) {
    // (inside a template string in build.js: backslashes doubled, no backtick)
    return String(m || '').replace(/https?:\\/\\/[^\\s'")]+/g, function(u) { return u.replace(/[?#].*$/, '').split('/').slice(-1)[0] || 'url'; })
      .replace(/[\\u3000-\\u30ff\\u3400-\\u9fff\\uff00-\\uffef]+/g, '…').replace(/(["'])[^"']{24,}\\1/g, '"…"').replace(/\\d{5,}/g, '#').slice(0, 90);
  }
  function jsErr(type, file, line, msg, col) {
    if (++errs > 3) return;
    var f = String(file || '').replace(/[?#].*$/, ''), page = location.href.replace(/[?#].*$/, '');
    window.gaEvent('js_error', { err_type: String(type || 'Error').slice(0, 40), err_file: !f ? '(none)' : f === page ? '(page)' : f.split('/').pop().slice(0, 60) || '(page)', err_line: line || 0, err_col: col || 0, err_msg: clean(msg) });
  }
  window.addEventListener('error', function(e) {
    if (e.target && e.target !== window) return;                 // resource errors: audio below
    jsErr(e.error && e.error.name, e.filename, e.lineno, e.message, e.colno);
  });
  window.addEventListener('unhandledrejection', function(e) {
    var r = e.reason;
    if (r && r.name === 'NotAllowedError') return;                 // autoplay blocked: not an error
    jsErr('rejection:' + ((r && r.name) || typeof r), '', 0, r && r.message, 0);
  });
  // Audio that didn't load or play: which kind of file (s sentence, q question,
  // p passage, c listening) and the media error code. 3 per page.
  var afails = 0, P = HTMLMediaElement.prototype, play0 = P.play;
  function audioFail(el, code) {
    if (++afails > 3) return;
    var f = String(el.currentSrc || el.src || '').split('/').pop();
    window.gaEvent('audio_fail', { src_kind: f.charAt(0) || '?', code: String(code), net: net() });
  }
  P.play = function() {
    var el = this;
    if (!el.__jpw) { el.__jpw = 1; el.addEventListener('error', function() { audioFail(el, el.error ? el.error.code : 0); }); }
    var p = play0.apply(el, arguments);
    if (p && p.catch) p.catch(function(err) { if (err && err.name === 'NotSupportedError') audioFail(el, 'nosupport'); });
    return p;
  };
  // Web vitals, sent once when the page is hidden: LCP and INP (ms), CLS ×1000.
  var lcp = 0, cls = 0, inp = 0, vitalsSent = false;
  function obs(type, fn) { try { new PerformanceObserver(function(l) { l.getEntries().forEach(fn); }).observe({ type: type, buffered: true, durationThreshold: 40 }); } catch (e) {} }
  obs('largest-contentful-paint', function(en) { lcp = Math.round(en.startTime); });
  obs('layout-shift', function(en) { if (!en.hadRecentInput) cls += en.value; });
  obs('event', function(en) { if (en.interactionId && en.duration > inp) inp = Math.round(en.duration); });
  function vitals() {
    if (vitalsSent || !lcp) return;
    vitalsSent = true;
    var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    window.gaEvent('web_vitals', { lcp: lcp, inp: inp, cls: Math.round(cls * 1000), net: net(), nav: nav.type || '' });
  }
  document.addEventListener('visibilitychange', function() { if (document.hidden) vitals(); });
  window.addEventListener('pagehide', vitals);
  // Sidebar, phone bar and the chips under a quiz page's title (el: head,
  // 2026-11-23): what readers open from the navigation, and from what kind of page.
  function kindOf(p) {
    var m;
    return /\\/lesson\\d+\\/$/.test(p) ? 'lesson' : (m = p.match(/\\/n[1-5]-(practice|listening|reading|vocabulary-list|vocabulary|words|grammar|kanji|mock-test|cards|grammar-audio|news(?=\\/))\\/(?:[a-z0-9]+\\/)?$/)) ? m[1]
      : (m = p.match(/\\/jlpt-n[1-5]-((?:past-exam|key)-grammar)\\/$/)) ? m[1] : /^\\/(zh\\/)?(words|my-grammar|my-notes|discuss|review|progress)\\/$/.test(p) ? p.replace(/^\\/(zh\\/)?|\\/$/g, '')
      : /\\/N[1-5]\\/$/.test(p) ? 'overview' : /_grammar_list\\/$/.test(p) ? 'checklist' : /^\\/(zh\\/)?(practice|listening|reading|vocabulary|mock-test|guides|grammar-audio)\\/$/.test(p) ? 'hub'
      : /^\\/(zh\\/)?$/.test(p) ? 'home' : 'other';
  }
  document.addEventListener('click', function(e) {
    var a = e.target.closest && e.target.closest('#sidebar a[href], #m-bar a[href], .quiz-nav a[href], .sk-tabs a[href], .gh a[href], .gh-back a[href], .gh-sub a[href], .gh-dir a[href]');
    if (!a) return;
    var el = a.closest('.quiz-nav') ? 'head' : a.getAttribute('data-nav') || (a.classList.contains('nav-item') ? 'item' : 'link');
    window.gaEvent('nav_click', { to: kindOf(a.pathname || ''), el: el, from: kindOf(location.pathname) });
  }, true);
  // Links to other sites (2026-12-13): the host only, never the path or query, and the
  // kind of page it was on. Tells a reader who left for jlpt.jp's PDFs or results page
  // (the past-papers / results / calendar pages) from one who just closed the tab.
  // Affiliate cards have their own aff_click and are left out here.
  document.addEventListener('click', function(e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || !/^https?:$/.test(a.protocol) || a.hostname === location.hostname || a.closest('[data-aff-card], .aff') || /sponsored/.test(a.rel || '')) return;
    window.gaEvent('out_click', { host: a.hostname.replace(/^www\\./, '').slice(0, 60), from: kindOf(location.pathname) });
  }, true);
  // "Next step" box at the end of the kana pages (2026-12-15): where a beginner goes next.
  document.addEventListener('click', function(e) {
    var a = e.target.closest && e.target.closest('.next-step a[href]');
    if (a) window.gaEvent('next_step', { to: /play=chal/.test(a.search) ? 'chal' : kindOf(a.pathname), page: location.pathname });
  }, true);
  // Lessons: how far down the reader got (25 / 50 / 75 / 100 %).
  if (/\\/lesson\\d+\\/$/.test(location.pathname)) {
    var marks = [25, 50, 75, 100], hit = 0;
    window.addEventListener('scroll', function() {
      var h = document.documentElement.scrollHeight - innerHeight;
      var d = h > 0 ? (scrollY / h) * 100 : 100;
      while (hit < marks.length && d >= marks[hit] - 2) window.gaEvent('lesson_read', { depth: marks[hit++] });
    }, { passive: true });
  }
  }   // boot()
})();
</script>`;

module.exports = { GTAG_DEFERRED };
