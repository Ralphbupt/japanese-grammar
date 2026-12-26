(function () {
  var overlay, built = false;
  var STORE_KEY = 'jp_grammar_prefs';

  function loadPrefs() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }
  function savePrefs(patch) {
    var p = loadPrefs();
    for (var k in patch) p[k] = patch[k];
    p.uiT = Date.now();   // sync.js: the later furigana / language choice wins across devices
    localStorage.setItem(STORE_KEY, JSON.stringify(p));
    if (window.jpSync) window.jpSync.changed();
  }
  function isEnUi() {
    return document.body.classList.contains('lang-en');
  }

  function closeSearch() {
    var so = document.getElementById('search-overlay');
    if (so && !so.hidden) {
      so.hidden = true;
      document.body.classList.remove('search-open');
    }
  }

  // Themes: auto follows the system (blue-white by day since 2026-11-18,
  // dark at night); 'light' is the stored name for paper. Blue, white and
  // sepia are light-theme tones.
  var THEMES = [
    ['auto', '自动', 'Auto'], ['blue', '蓝白', 'Blue'], ['white', '白', 'White'], ['light', '纸张', 'Paper'],
    ['sepia', '米黄', 'Sepia'], ['dark', '深色', 'Dark']
  ];
  function currentTheme() {
    var c = document.documentElement.classList;
    return c.contains('theme-dark') ? 'dark'
      : c.contains('tone-blue') ? 'blue'
      : c.contains('tone-white') ? 'white'
      : c.contains('tone-sepia') ? 'sepia'
      : c.contains('theme-light') ? 'light' : 'auto';
  }
  function themeChoicesHtml() {
    return '<div class="theme-choices" role="radiogroup" aria-label="主题 / Theme">' + THEMES.map(function (t) {
      return '<button type="button" role="radio" class="theme-choice" data-theme="' + t[0] + '">' +
        '<span class="theme-swatch sw-' + t[0] + '" aria-hidden="true"></span>' +
        '<span class="lang-zh">' + t[1] + '</span><span class="lang-en">' + t[2] + '</span></button>';
    }).join('') + '</div>';
  }

  // The modal and the desktop top bar both render these three settings;
  // every change goes through here and repaints both.
  // Lucide line icons, the same set as the sidebar toolbar (assets/icons).
  var SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  // Lucide: globe, chevron-down, check (the header's language selector)
  var GLOBE_ICON = SVG + '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>';
  var CHEV_ICON = '<svg class="tc-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var CHECK_ICON = '<svg class="tc-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var USER_ICON = SVG + '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
  var THEME_ICONS = {
    dark: SVG + '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    light: SVG + '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    auto: SVG + '<circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12v12z"/></svg>'
  };

  function sync() {
    var c = currentTheme();
    var hide = document.body.classList.contains('hide-ruby');
    var en = isEnUi();
    document.querySelectorAll('.js-theme-btn').forEach(function (b) {
      b.innerHTML = THEME_ICONS[c === 'auto' || c === 'dark' ? c : 'light'];
      b.title = '主题 / Theme';
    });
    document.querySelectorAll('.theme-choice').forEach(function (b) {
      b.setAttribute('aria-checked', b.getAttribute('data-theme') === c ? 'true' : 'false');
    });
    document.querySelectorAll('.js-ruby-toggle').forEach(function (i) { i.checked = !hide; });
    document.querySelectorAll('.js-ruby-btn').forEach(function (b) { b.setAttribute('aria-pressed', hide ? 'false' : 'true'); });
    document.querySelectorAll('.js-lang-btn').forEach(function (b) { b.textContent = en ? '中文' : 'EN'; });
    // the header's selector names the language the page is in
    document.querySelectorAll('.js-lang-cur').forEach(function (b) { b.textContent = en ? 'EN' : '中文'; });
    document.querySelectorAll('#tc-lang-menu [role="menuitemradio"]').forEach(function (b) { b.setAttribute('aria-checked', (b.getAttribute('data-lang') === 'en') === en ? 'true' : 'false'); });
    document.querySelectorAll('.js-lang-set').forEach(function (b) { b.setAttribute('aria-pressed', (b.getAttribute('data-lang') === 'en') === en ? 'true' : 'false'); });
    // Browser chrome follows a chosen theme; auto keeps the per-scheme metas.
    var bg = c === 'auto' ? '' : getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
      if (!m.hasAttribute('data-c')) m.setAttribute('data-c', m.content);
      m.content = bg || m.getAttribute('data-c');
    });
  }

  function setTheme(next) {
    var c = document.documentElement.classList;
    c.remove('theme-dark', 'theme-light', 'tone-white', 'tone-sepia', 'tone-blue');
    if (next === 'dark') c.add('theme-dark');
    else if (next !== 'auto') c.add('theme-light');
    if (next === 'white' || next === 'sepia' || next === 'blue') c.add('tone-' + next);
    try {
      if (next === 'auto') localStorage.removeItem('theme');
      else localStorage.setItem('theme', next);
    } catch (e) {}
    sync();
    document.dispatchEvent(new CustomEvent('jpnotes:theme', { detail: { theme: next } }));
    if (window.gaEvent) window.gaEvent('theme_toggle', { to: next });
  }

  // Top bar: the theme button opens a small menu of the five themes.
  function toggleThemeMenu(btn) {
    var menu = document.getElementById('theme-menu');
    if (menu) { menu.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    menu = document.createElement('div');
    menu.id = 'theme-menu';
    menu.innerHTML = themeChoicesHtml();
    btn.parentNode.appendChild(menu);
    btn.setAttribute('aria-expanded', 'true');
    wireChoices(menu);
    sync();
    setTimeout(function () {
      document.addEventListener('click', function off(e) {
        if (menu.contains(e.target) && !e.target.closest('.theme-choice')) return;
        if (document.getElementById('theme-menu')) { menu.remove(); btn.setAttribute('aria-expanded', 'false'); }
        document.removeEventListener('click', off);
      });
    }, 0);
  }

  function wireChoices(root) {
    root.querySelectorAll('.theme-choice').forEach(function (b) {
      b.addEventListener('click', function () { setTheme(b.getAttribute('data-theme')); });
    });
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.js-ruby-btn')) setRuby(document.body.classList.contains('hide-ruby'), 'bar');
  });
  // via = bar (the button on practice pages) | settings (the dialog's switch), since 2026-12-18
  function setRuby(show, via) {
    document.body.classList.toggle('hide-ruby', !show);
    savePrefs({ hideRuby: !show });
    sync();
    if (window.gaEvent) window.gaEvent('furigana_toggle', { visible: show, via: via || 'settings' });
  }

  // Reading position across the language switch: the two copies have the same headings,
  // so "the Nth heading, this far below it" is the same sentence on the other one.
  var LP = 'jp_lang_pos';
  function langHeads() { return document.querySelectorAll('#content h1, #content h2, #content h3'); }
  function langPosSave(to) {
    try {
      if (window.scrollY < 300) { sessionStorage.removeItem(LP); return; }
      var hs = langHeads(), i = -1;
      for (var k = 0; k < hs.length; k++) { if (hs[k].getBoundingClientRect().top <= 80) i = k; else if (hs[k].offsetParent) break; }
      sessionStorage.setItem(LP, JSON.stringify({ to: to, n: hs.length, i: i, d: i < 0 ? 0 : Math.round(80 - hs[i].getBoundingClientRect().top),
        f: window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight), t: Date.now() }));
    } catch (e) {}
  }
  function langPosBack() {
    var o; try { o = JSON.parse(sessionStorage.getItem(LP)); sessionStorage.removeItem(LP); } catch (e) {}
    if (!o || o.to !== location.pathname || location.hash || Date.now() - o.t > 20000) return;
    var hs = langHeads(), h = o.n === hs.length && o.i >= 0 && hs[o.i];
    var y = h && h.offsetParent ? h.getBoundingClientRect().top + window.scrollY - 80 + o.d : o.f * (document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, Math.max(0, y));
  }
  if (document.readyState === 'complete') langPosBack(); else window.addEventListener('load', langPosBack);

  function toggleLang() {
    var isEn = !isEnUi();
    savePrefs({ isEn: isEn });
    // Lesson pages carry one language each: switching goes to the other
    // language's copy (data-alt-xx).
    var to = isEn ? 'en' : 'zh';
    var alt = document.documentElement.getAttribute('data-alt-' + to);
    if (alt) {
      // Same place in the other language: the set being answered or the story open (hash),
      // else how far down the page the reader was (langPos, restored after the load).
      var keep = location.hash || '';
      try { if (window.jpQuizWhere) keep = window.jpQuizWhere() || keep; } catch (e) {}
      if (!keep) langPosSave(alt);
      if (window.gaEvent) window.gaEvent('language_toggle', { to: to, keep: keep ? keep.replace(/[=0-9].*$/, '').slice(1) : window.scrollY > 300 ? 'pos' : '' });
      // the address's own parameters go along (a thread on the board, a campaign tag)
      location.href = alt + (location.search || '') + keep;
      return;
    }
    document.body.classList.toggle('lang-en', isEn);
    document.documentElement.lang = isEn ? 'en' : 'zh-CN';   // a two-language page: <html lang> follows the switch
    sync();
    // The home page's SPA script translates the active lesson's headings.
    document.dispatchEvent(new CustomEvent('jpnotes:lang', { detail: { isEn: isEn } }));
    if (window.gaEvent) window.gaEvent('language_toggle', { to: isEn ? 'en' : 'zh' });
  }

  // Affiliate cards (2026-11-26): aff_show once per card when half of it is on
  // screen, aff_click on its link. Cards added later (a set's result) are
  // picked up by the observer below.
  // Two tutor programs (2026-11-26): each browser is put on one of them for
  // good (jp_aff_p), so a reader always sees the same one; the cards are written
  // for italki and swapped to Preply here. prog travels with aff_show / aff_click.
  // Preply: its own approved asset "Japanese subject + EN version + discount"
  // (Japanese tutors page with the new-student offer). Preply's terms require
  // its approval for any wording we write ourselves and for price claims, so
  // until it approves the card text, a Preply card keeps only the title and
  // the link (no sentence about prices).
  var AFF = { italki: 'https://www.italki.com/affshare?ref=af34594643', preply: 'https://preply.sjv.io/c/8329129/2040424/24422' };
  // Preply (2026-11-29): its contract (2.8 / 2.3 / 6.2) allows only its own
  // approved materials, unchanged, so a Preply card shows Preply's official
  // 300x250 English banner (asset 4125218, its own tracking link and view pixel)
  // plus our PR / commission line — none of our wording. English pages only:
  // the banner is in English, so Chinese pages give these readers italki.
  // PREPLY_ON = false sends everyone to italki (a browser previewed with
  // ?aff=preply, jp_aff_own, still sees Preply).
  // Off since 2026-12-16: 0 clicks on the banner from 11-29 to 12-15 (~200 shows), italki's
  // lesson-end card 1.1 %. Everyone gets italki; ?aff=preply still previews the banner.
  var PREPLY_ON = false;
  var PREPLY_BANNER = { href: 'https://preply.sjv.io/c/8329129/4125218/24422', img: 'https://a.impactradius-go.com/display-ad/24422-4125218', pixel: 'https://imp.pxf.io/i/8329129/4125218/24422' };
  var AFF_ZH_PAGE = document.documentElement.getAttribute('data-force-lang') === 'zh' || /^\/zh\//.test(location.pathname);
  var affProg = (function () {
    var p = null, own = false;
    // Preview (owner): ?aff=italki or ?aff=preply puts this browser on that
    // program and brings back the side card and today's result card.
    var force = (location.search.match(/[?&]aff=(italki|preply)\b/) || [])[1];
    if (force) try { localStorage.setItem('jp_aff_p', force); localStorage.setItem('jp_aff_own', '1'); localStorage.removeItem('jp_aff_side_off'); localStorage.removeItem('jp_aff_day'); } catch (e) {}
    try { p = localStorage.getItem('jp_aff_p'); own = !!localStorage.getItem('jp_aff_own'); } catch (e) {}
    if (!PREPLY_ON && !own) return 'italki';
    if (!AFF[p]) { p = Math.random() < 0.5 ? 'italki' : 'preply'; try { localStorage.setItem('jp_aff_p', p); } catch (e) {} }
    return p === 'preply' && AFF_ZH_PAGE ? 'italki' : p;
  })();
  window.jpAffProg = affProg;
  // The banner comes from Impact, which ad blockers block: the italki card
  // stays until the banner has actually loaded (checked once the card is near
  // the screen), so a blocked banner leaves the italki card, not a hole. That
  // card then counts as italki in aff_show / aff_click.
  var ppIo = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { ppIo.unobserve(e.target); ppLoad(e.target); } });
  }, { rootMargin: '600px 0px' }) : null;
  function affSwap(card) {
    if (affProg === 'italki' || card.hasAttribute('data-aff-p') || card.getAttribute('data-aff-card') === 'side') return;
    card.setAttribute('data-aff-p', 'wait');
    if (ppIo) ppIo.observe(card); else ppLoad(card);
  }
  function ppLoad(card) {
    var test = new Image();
    test.onerror = function () { card.setAttribute('data-aff-p', 'italki'); };
    test.onload = function () {
      card.setAttribute('data-aff-p', 'preply');
      var a0 = card.querySelector('a[data-aff]'), where = a0 ? a0.getAttribute('data-where') || '' : '';
      var en = !AFF_ZH_PAGE;
      // Only Preply's banner, untouched, under the disclosure its contract (6.1) asks for.
      card.classList.add('aff-pp');
      card.innerHTML = '<p class="aff-note"><span class="aff-pr">PR</span>' + (en ? 'Ad: if you book through this banner, jpnotes earns a commission at no extra cost to you.' : '广告：通过这个横幅购课，本站会得到一笔佣金，你付的价格不变。') + '</p>' +
        '<a class="aff-banner" href="' + PREPLY_BANNER.href + '" target="_blank" rel="sponsored noopener" data-aff="preply" data-where="' + where + '">' +
        '<img src="' + PREPLY_BANNER.img + '" width="300" height="250" alt="Preply: ' + (en ? 'online language tutors' : '在线语言老师') + '" decoding="async"></a>' +
        '<img class="aff-px" src="' + PREPLY_BANNER.pixel + '" width="1" height="1" alt="">';
    };
    test.src = PREPLY_BANNER.img;
  }
  (function () {
    var page = location.pathname, seen = typeof WeakSet === 'function' ? new WeakSet() : null;
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var l = e.target.querySelector('a[data-aff]');
        if (window.gaEvent) window.gaEvent('aff_show', { where: e.target.getAttribute('data-aff-card'), prog: l ? l.getAttribute('data-aff') : '', page: page });
      });
    }, { threshold: 0.5 }) : null;
    function scan() { document.querySelectorAll('[data-aff-card]').forEach(function (c) { affSwap(c); if (!io || (seen && seen.has(c))) return; if (seen) seen.add(c); io.observe(c); }); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
    if ('MutationObserver' in window) new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].addedNodes.length) { scan(); return; } }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-aff]');
      if (a && window.gaEvent) window.gaEvent('aff_click', { prog: a.getAttribute('data-aff'), where: a.getAttribute('data-where') || '', page: page });
    }, true);
  })();
  // "Study on the go" links to the grammar audio / vocabulary list pages (2026-11-30;
  // build.js listenLine under lessons, quiz.js listenLine on a finished set).
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-listen]');
    if (a && window.gaEvent) window.gaEvent('listen_link', { el: a.getAttribute('data-where') || '', to: a.getAttribute('data-listen') });
  }, true);
  // Calls to action written into a guide's markdown (2026-12-04: the level picker at
  // the top of /jlpt-past-papers/): <a data-cta="<name>"> → cta_click {cta, to, page}.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-cta]');
    if (a && window.gaEvent) window.gaEvent('cta_click', { cta: a.getAttribute('data-cta'), to: (a.getAttribute('href') || '').replace(/^\/zh\//, '/'), page: location.pathname });
  }, true);
  // jpnotes browser extension (2026-12-01, ~/japanese/extension): its content script
  // writes the words saved on other sites into jp_quiz_v1 → words and posts this.
  // Reload the practice app's state from storage (or it would save over them),
  // send the change to the account, and redraw the word list page.
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (e.source !== window || e.origin !== location.origin || !m || m.jpext !== 1 || m.op !== 'words') return;
    try {
      var st = JSON.parse(localStorage.getItem('jp_quiz_v1'));
      if (st && window.jpQuizState) window.jpQuizState.set(st);
    } catch (x) {}
    if (window.jpSync) window.jpSync.changed();
    if (window.gaEvent && m.n) window.gaEvent('ext_words', { n: m.n });
    if (m.n && /\/words\/$/.test(location.pathname)) { try { if (!sessionStorage.getItem('jp_ext_rl')) { sessionStorage.setItem('jp_ext_rl', '1'); location.reload(); } } catch (x) {} }
  });
  // Discussion entries (2026-11-30): discuss_entry_seen when half of an entry is
  // on screen, once per page and kind (where = expl 解析下 / result 结果页 /
  // lesson 课文底部「讨论区最新」/ sidebar 侧栏标签), so clicks (discuss_entry)
  // can be read against views. A sidebar click also sends discuss_entry; the
  // other entries already do (quiz.js, notes.js). The sidebar counts only when
  // it is really on screen (a closed phone drawer is not). `el` repeats where:
  // `where` isn't a registered GA dimension, `el` is (admin reads it).
  (function () {
    if (!('IntersectionObserver' in window) || /\/discuss\//.test(location.pathname)) return;
    var SEL = 'a[data-ask], a[data-ds-latest], a[data-nav="discuss"]', sent = {}, seen = typeof WeakSet === 'function' ? new WeakSet() : null;
    function where(a) { return a.getAttribute('data-ask') || (a.hasAttribute('data-ds-latest') ? 'lesson' : 'sidebar'); }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var w = where(e.target);
        io.unobserve(e.target);
        if (sent[w]) return;
        sent[w] = 1;
        if (window.gaEvent) window.gaEvent('discuss_entry_seen', { where: w, el: w });
      });
    }, { threshold: 0.5 });
    function scan() { document.querySelectorAll(SEL).forEach(function (a) { if (sent[where(a)] || (seen && seen.has(a))) return; if (seen) seen.add(a); io.observe(a); }); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
    if ('MutationObserver' in window) new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].addedNodes.length) { scan(); return; } }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-nav="discuss"]');
      if (a && window.gaEvent) window.gaEvent('discuss_entry', { where: 'sidebar', el: 'sidebar', to: 'board' });
    }, true);
  })();
  // Side card (2026-11-26, owner: "大量的空白区域，放一个小窗口；手机要克制"):
  // on wide desktops a small italki card sits in the empty gutter right of the
  // text, bottom right (owner 11-26: 右下角) — only while that gutter has room (card 128–210 px)
  // (never on phones), hidden while the AI panel is open, × hides it for 7 days.
  // Lessons, guides and the practice pages only. GA where=side.
  (function () {
    var path = location.pathname;
    if (/\/(my-notes|my-grammar|words|review|wrong-questions|discuss|cram)\//.test(path)) return;
    // Always italki (2026-12-04): no approved Preply format fits the gutter, so
    // Preply readers get the italki side card instead of none. prog = italki.
    var KEY = 'jp_aff_side_off', zh = document.documentElement.getAttribute('data-force-lang') === 'zh' || /^\/zh\//.test(path);
    try { if ((+localStorage.getItem(KEY) || 0) > Date.now()) return; } catch (e) {}
    function t2(a, b) { return zh ? a : b; }
    var el = null, SP = 'italki', NAME = 'italki', inlineOn = false;
    function build() {
      el = document.createElement('aside');
      el.className = 'aff aff-side'; el.setAttribute('data-aff-card', 'side'); el.hidden = true;
      el.innerHTML = '<button type="button" class="aff-x" aria-label="' + t2('关闭', 'Close') + '">×</button>' +
        '<p class="aff-h"><span class="aff-pr">PR</span>' + t2('找日语老师一对一练', '1-on-1 Japanese tutors') + '</p>' +
        '<p>' + t2('按价格和时间挑老师，先上一节便宜的体验课。', 'Pick by price and schedule; start with a cheap trial.') + '</p>' +
        '<p class="aff-offer">' + t2('新用户首次购课送 10 美元积分', 'New users: $10 credit on first purchase') + '</p>' +
        '<p><a class="aff-btn" href="' + AFF[SP] + '" target="_blank" rel="sponsored noopener" data-aff="' + SP + '" data-where="side">' + t2('看看 ' + NAME + ' →', 'Browse ' + NAME + ' →') + '</a></p>' +
        '<p class="aff-note">' + t2('广告：经此链接购课本站得佣金。', 'Ad: jpnotes earns a commission.') + '</p>';
      el.querySelector('.aff-x').addEventListener('click', function () {
        try { localStorage.setItem(KEY, String(Date.now() + 7 * 86400e3)); } catch (e) {}
        el.remove(); el = null;
        if (window.gaEvent) window.gaEvent('aff_close', { where: 'side', prog: SP, bucket: affProg, page: path });
      });
      document.body.appendChild(el);
    }
    function place() {
      if (!el) return;
      var main = document.querySelector('article.lesson, #quiz-app');
      var c = document.getElementById('content');
      if (!main || !c) { el.hidden = true; return; }
      // The card takes the gutter's width less a margin (at most 210 px, more in a wide window); under
      // 180 px it drops its sentence, under 128 px it doesn't show at all.
      var gutter = window.innerWidth - c.getBoundingClientRect().right, big = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1, w = Math.min(210 * big, gutter - 26);
      // Not twice on one screen: hidden while an in-page card (lesson end, result) is in view.
      el.hidden = w < 128 || inlineOn || document.body.classList.contains('ai-open');
      if (!el.hidden) { el.style.width = w + 'px'; el.style.right = Math.max(16, Math.round((gutter - w) / 2)) + 'px'; var nar = w < 180; el.classList.toggle('aff-narrow', nar);
        el.querySelector('.aff-h').lastChild.nodeValue = nar ? t2('一对一日语老师', '1-on-1 tutors') : t2('找日语老师一对一练', '1-on-1 Japanese tutors');
        el.querySelector('.aff-btn').textContent = nar ? NAME + ' →' : t2('看看 ' + NAME + ' →', 'Browse ' + NAME + ' →');
        el.querySelector('.aff-note').textContent = nar ? t2('广告 · 本站得佣金', 'Ad · we earn a commission') : t2('广告：经此链接购课本站得佣金。', 'Ad: jpnotes earns a commission.'); }
    }
    function start() {
      if (!document.querySelector('article.lesson, #quiz-app')) return;
      build(); place();
      if ('IntersectionObserver' in window) {
        var vis = new Set();
        var io2 = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target); }); inlineOn = vis.size > 0; place(); });
        var watchInline = function () { document.querySelectorAll('.aff:not(.aff-side)').forEach(function (c) { if (!c._affW) { c._affW = 1; io2.observe(c); } }); };
        watchInline();
        if ('MutationObserver' in window) new MutationObserver(watchInline).observe(document.getElementById('content') || document.body, { childList: true, subtree: true });
      }
      window.addEventListener('resize', place);
      // The column settles after load (sidebar, fonts): measure again then.
      window.addEventListener('load', function () { place(); setTimeout(place, 500); });
      setTimeout(place, 800);
      // The sidebar opening / closing and the AI panel change the room.
      if ('MutationObserver' in window) new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  })();
  function wireControls(root) {
    root.querySelectorAll('.js-theme-btn').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); toggleThemeMenu(b); });
    });
    wireChoices(root);
    root.querySelectorAll('.js-ruby-toggle').forEach(function (i) {
      i.addEventListener('change', function () { setRuby(this.checked, 'settings'); });
    });
    root.querySelectorAll('.js-lang-btn').forEach(function (b) { b.addEventListener('click', toggleLang); });
    sync();
  }

  // Desktop only (CSS hides it at ≤768px, where the phone top bar takes over):
  // search / AI / language / account, top right. The account button opens the
  // dialog below, which also holds theme, furigana and share.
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
  function jpShare(o) {
    o = o || {};
    var en = isEnUi(), base = o.url || pageUrl();
    // utm before any #fragment (#q=<id>, a section anchor), or it is lost.
    var hash = base.indexOf('#') >= 0 ? base.slice(base.indexOf('#')) : '';
    base = hash ? base.slice(0, base.indexOf('#')) : base;
    // utm_medium = where it went (2026-12-03): native sheet, copy, text, qr, wechat (in-app), x, facebook, line, reddit.
    var mk = function (med) { return base + (base.indexOf('?') < 0 ? '?' : '&') + 'utm_source=share&utm_medium=' + med + hash; };
    var title = o.title || document.title, text = o.text || '';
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
    var items = wechat ? ['hint', 'copy'] : en ? ['copy', 'x', 'facebook', 'line', 'reddit'] : ['copy', 'qr', 'text', 'x'];
    var m = document.createElement('div');
    m.id = 'share-menu';
    m.setAttribute('role', 'menu');
    m.innerHTML = items.map(function (k) {
      if (k === 'hint') return '<p class="sm-hint">' + (en ? 'Tap ··· at the top right → Send to chat / Share to Moments' : '点右上角「···」→ 发送给朋友 / 分享到朋友圈') + '</p>';
      if (k === 'copy') return '<button type="button" data-net="copy">🔗 ' + (en ? 'Copy link' : '复制链接') + '</button>';
      if (k === 'qr') return '<button type="button" data-net="qr">微信扫一扫（发朋友圈）</button>';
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
    // Copy text: Clipboard API, then the old execCommand route, then show it to copy by hand.
    var copy = function (b, str, label) {
      var done = function () { b.textContent = '✓ ' + (en ? 'Copied' : label || '已复制'); b.classList.add('sm-ok'); setTimeout(closeShare, 1100); };
      var legacy = function () {
        var ta = document.createElement('textarea'), ok = false;
        ta.value = str; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (x) {}
        ta.remove();
        if (ok) return done();
        b.outerHTML = '<textarea readonly rows="3" class="sm-manual"></textarea>';
        var box = m.querySelector('.sm-manual'); box.value = str; box.focus(); box.select();
      };
      if (navigator.clipboard) navigator.clipboard.writeText(str).then(done, legacy); else legacy();
    };
    var showQr = function () {
      var draw = function () {
        var q = window.qrcode(0, 'M'); q.addData(mk('qr')); q.make();
        m.innerHTML = '<div class="sm-qr">' + q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) + '</div>' +
          '<p class="sm-hint">用微信扫一扫打开，再点右上角「···」→ 分享到朋友圈 / 发送给朋友</p>';
        place();
      };
      if (window.qrcode) return draw();
      var sc = document.createElement('script');
      sc.src = '/qrcode.js'; sc.onload = draw;
      sc.onerror = function () { m.innerHTML = '<p class="sm-hint">二维码载入失败，请复制链接发到微信。</p>'; };
      document.head.appendChild(sc);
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
  window.jpShare = jpShare;
  // Esc closes the menu and nothing behind it (a finished round, the kana quiz), so before the page's own keys.
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('share-menu')) { e.stopPropagation(); closeShare(); } }, true);

  function buildTopBar() {
    if (document.getElementById('top-controls')) return;
    var hasSearch = document.getElementById('search-btn');
    var bar = document.createElement('div');
    bar.id = 'top-controls';
    // The header's right end (aileen, 2026-12-19): search, the furigana button on practice pages, the
    // language selector, the account — in that order. 讨论 moved to the sidebar (its own row after 考试信息)
    // and 复习 is the sidebar's 我的; the phone bar dropped both the same day (build.js, #m-bar).
    // Furigana (2026-12-18, the owner: into the settings dialog): the switch is there for every page.
    // The bar keeps a small button on practice pages only — in the 28 days to 12-17, 433 of 7,136
    // readers flipped it, two thirds of the 1,696 flips while answering questions.
    bar.innerHTML =
      (hasSearch ? '<button type="button" class="tc-pill tc-icon" data-proxy="search-btn" aria-label="搜索 / Search" title="搜索 / Search ( / )">' + hasSearch.innerHTML + '</button>' : '') +
      (document.getElementById('quiz-app') ? '<button type="button" class="tc-pill tc-icon tc-ruby js-ruby-btn" aria-label="汉字注音 / Furigana" title="汉字注音 / Furigana"><span class="ruby-ico" aria-hidden="true"><span>あ</span>漢</span></button>' : '') +
      // Language: a selector that names the language the page is in (before: a button named after
      // the other one). Only the languages the site has.
      '<div class="tc-langsel"><button type="button" class="tc-pill tc-lang" id="tc-lang" aria-haspopup="menu" aria-expanded="false" aria-controls="tc-lang-menu" aria-label="界面语言 / Language" title="界面语言 / Language">' +
        GLOBE_ICON + '<span class="js-lang-cur">EN</span>' + CHEV_ICON + '</button>' +
        '<div class="tc-lang-menu" id="tc-lang-menu" role="menu" aria-label="界面语言 / Language" hidden>' +
          '<button type="button" role="menuitemradio" data-lang="zh" lang="zh-Hans" aria-checked="false"><span>简体中文</span>' + CHECK_ICON + '</button>' +
          '<button type="button" role="menuitemradio" data-lang="en" lang="en" aria-checked="false"><span>English</span>' + CHECK_ICON + '</button>' +
        '</div></div>' +
      // Account, and with it everything set once and left alone: share.
      '<button type="button" class="tc-pill tc-icon" id="tc-acct" data-open-settings aria-label="账号与设置 / Account & settings" title="账号与设置 / Account & settings">' + USER_ICON + '</button>';
    document.body.appendChild(bar);
    // Search and AI keep their single owner: forward the click to the sidebar button.
    bar.querySelectorAll('[data-proxy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = document.getElementById(b.getAttribute('data-proxy'));
        if (t) t.click();
      });
    });
    wireControls(bar);
    langMenu(bar);
  }
  // The language selector's menu: opens under its button, closes on a choice, a click outside, Esc or Tab;
  // arrow keys move between the two languages.
  function langMenu(bar) {
    var btn = bar.querySelector('#tc-lang'), menu = bar.querySelector('#tc-lang-menu'); if (!btn || !menu) return;
    var items = [].slice.call(menu.querySelectorAll('[role="menuitemradio"]'));
    function open(on, focus) {
      menu.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on && focus) (menu.querySelector('[aria-checked="true"]') || items[0]).focus();
    }
    btn.addEventListener('click', function (e) { e.stopPropagation(); open(menu.hidden, true); });
    btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(true, true); } });
    menu.addEventListener('click', function (e) {
      var it = e.target.closest('[role="menuitemradio"]'); if (!it) return;
      open(false); btn.focus();
      if ((it.getAttribute('data-lang') === 'en') !== isEnUi()) toggleLang();
    });
    menu.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); items[e.key === 'Home' ? 0 : items.length - 1].focus(); }
      else if (e.key === 'Escape') { e.stopPropagation(); open(false); btn.focus(); }
      else if (e.key === 'Tab') open(false);
    });
    document.addEventListener('click', function (e) { if (!menu.hidden && !(e.target.closest && e.target.closest('.tc-langsel'))) open(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); } });
  }

  function buildUI() {
    overlay = document.createElement('div');
    overlay.id = 'settings-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div id="settings-box" role="dialog" aria-modal="true" aria-label="账号与设置 / Account & settings">' +
        '<div class="settings-head">' +
          '<h2><span class="lang-zh">账号与设置</span><span class="lang-en">Account &amp; settings</span></h2>' +
          '<button type="button" class="settings-x" aria-label="关闭 / Close">✕</button>' +
        '</div>' +
        // Account and progress cards: filled by sync.js (window.jpAccount.mount) each time the dialog opens.
        '<div class="acct" id="acct-slot" hidden></div>' +
        '<section class="acct-card settings-card">' +
          '<p class="acct-title"><span class="lang-zh">显示</span><span class="lang-en">Display</span></p>' +
          '<ul class="settings-list">' +
            '<li class="settings-row settings-row-theme">' +
              '<div><div class="settings-label"><span class="lang-zh">主题</span><span class="lang-en">Theme</span>' +
                '<span class="settings-desc"><span class="lang-zh">自动 = 白天纸张、夜间深色</span><span class="lang-en">Auto = paper by day, dark at night</span></span></div>' +
              themeChoicesHtml() + '</div>' +
            '</li>' +
            '<li class="settings-row">' +
              '<div><div class="settings-label"><span class="lang-zh">汉字注音</span><span class="lang-en">Furigana</span></div>' +
              // The sample is live: it loses its readings when the switch goes off.
              '<div class="settings-demo" lang="ja"><ruby>朝<rp>(</rp><rt>あさ</rt><rp>)</rp></ruby>起きて、<ruby>顔<rp>(</rp><rt>かお</rt><rp>)</rp></ruby>を<ruby>洗<rp>(</rp><rt>あら</rt><rp>)</rp></ruby>います。</div></div>' +
              '<label class="settings-switch"><input type="checkbox" class="js-ruby-toggle" checked aria-label="汉字注音 / Furigana"><span></span></label>' +
            '</li>' +
            '<li class="settings-row">' +
              '<div class="settings-label"><span class="lang-zh">界面语言</span><span class="lang-en">Language</span></div>' +
              '<div class="settings-seg" role="group"><button type="button" class="js-lang-set" data-lang="zh">中文</button><button type="button" class="js-lang-set" data-lang="en">English</button></div>' +
            '</li>' +
            // Analytics on / off (2026-12-03): readers in Europe answer a bar first (GTAG_DEFERRED), anyone can change it here.
            '<li class="settings-row">' +
              '<div><div class="settings-label"><span class="lang-zh">访问统计</span><span class="lang-en">Analytics</span>' +
                '<span class="settings-desc"><span class="lang-zh">Google Analytics，只用来看哪些页面有用</span><span class="lang-en">Google Analytics, only to see which pages help</span></span></div></div>' +
              '<label class="settings-switch"><input type="checkbox" class="js-ga-toggle" aria-label="访问统计 / Analytics"><span></span></label>' +
            '</li>' +
          '</ul>' +
        '</section>' +
        // (分享本页 used to sit here; since 2026-11-24 sharing lives where it's wanted:
        // lesson title, each grammar point, each question, set results.)
        // What an account does not carry: said here so nobody expects it to follow them.
        '<p class="settings-foot"><span class="lang-zh">显示设置和「问 AI」的对话只保存在这个浏览器里，不随账号同步。</span>' +
          '<span class="lang-en">Display settings and your "Ask AI" conversations stay in this browser; an account does not sync them.</span></p>' +
      '</div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    overlay.querySelector('.settings-x').addEventListener('click', close);
    // 访问统计: off = jp_consent 'n' + jp_ga_off (the GA sender checks both on the next page); on = 'y'.
    var ga = overlay.querySelector('.js-ga-toggle');
    if (ga) {
      var gs = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
      ga.checked = gs('jp_ga_off') !== '1' && gs('jp_consent') !== 'n' && !(document.getElementById('jp-consent') || !window.gaEvent);
      ga.addEventListener('change', function () {
        if (ga.checked) { gs('jp_consent', 'y'); gs('jp_ga_off', '0'); var bar = document.getElementById('jp-consent'); if (bar) bar.remove(); }
        else { if (window.gaEvent) window.gaEvent('consent', { c: 'n', via: 'settings' }); gs('jp_consent', 'n'); gs('jp_ga_off', '1'); }
      });
    }
    overlay.querySelectorAll('.js-lang-set').forEach(function (b) {
      b.addEventListener('click', function () { if ((b.getAttribute('data-lang') === 'en') !== isEnUi()) toggleLang(); });
    });
    wireControls(overlay);
    built = true;
  }

  function open() {
    closeSearch();
    if (!built) buildUI();
    if (window.jpAccount) window.jpAccount.mount(document.getElementById('acct-slot'));
    overlay.hidden = false;
    document.body.classList.add('settings-open');
    if (window.gaEvent) window.gaEvent('settings_open', {});
  }

  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.classList.remove('settings-open');
  }

  // ─── Survey invite (2026-12-03) ───
  // Under the result of a finished practice set: readers who practised on 1+ day (2+ until 2026-12-21), not yet
  // answered, shown at most 3 times (× = never again). The survey itself: /survey/ (survey.js).
  (function () {
    var app = document.getElementById('quiz-app');
    if (!app || app.getAttribute('data-mode') === 'wrong' || !('MutationObserver' in window)) return;   // 错题本: its result only leads back to the list
    function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function eligible() {
      var st = ls('jp_survey'); if (st === 'done' || st === 'no') return false;
      if ((+ls('jp_survey_n') || 0) >= 3) return false;
      try { var q = JSON.parse(ls('jp_quiz_v1') || '{}'); return Object.keys(q.days || {}).length >= 1; } catch (e) { return false; }
    }
    var shownHere = false;
    new MutationObserver(function () {
      if (shownHere) return;
      var sum = app.querySelector('.q-summary'); if (!sum || !eligible()) return;
      shownHere = true;
      var en = isEnUi(), c = document.createElement('div');
      c.className = 'sv-invite';
      // 2026-12-19 (aileen): the last block of the result page, a quiet row — neutral box, the
      // link as text. On the other result screens (daily challenge, sprint) it stays under the card.
      var rs = app.querySelector('.q-rs');
      c.setAttribute('style', 'margin:' + (rs ? '0' : '1rem 0') + ';padding:.7rem .5rem .7rem 1rem;border:1px solid var(--border);border-radius:var(--radius-xl,12px);background:var(--card-bg);display:flex;gap:.3rem .9rem;align-items:center;flex-wrap:wrap');
      c.innerHTML = '<div style="flex:1;min-width:11rem"><b style="font-size:.95rem">' + (en ? 'Help us improve jpnotes' : '帮助我们改进 jpnotes') + '</b><div style="font-size:.85rem;color:var(--text-muted);margin-top:.1rem">' +
        (en ? 'Tell us what you need for your study — about 1 minute' : '分享你的学习需求，约 1 分钟') + '</div></div>' +
        '<a href="' + (en ? '/survey/' : '/zh/survey/') + '" data-sv="go" style="padding:.35rem .3rem;color:var(--ui);text-decoration:none;font-weight:600;white-space:nowrap">' + (en ? 'Take the survey' : '填写问卷') + '</a>' +
        '<button type="button" data-sv="no" aria-label="' + (en ? 'No thanks' : '不了') + '" style="font:inherit;border:0;background:none;color:var(--text-muted);cursor:pointer;padding:.3rem .5rem">✕</button>';
      if (rs) rs.appendChild(c); else
      sum.after(c);
      ls('jp_survey_n', String((+ls('jp_survey_n') || 0) + 1));
      if (window.gaEvent) window.gaEvent('survey_show', {});
      c.addEventListener('click', function (e) {
        var b = e.target.closest('[data-sv]'); if (!b) return;
        if (b.getAttribute('data-sv') === 'no') { ls('jp_survey', 'no'); c.remove(); if (window.gaEvent) window.gaEvent('survey_dismiss', {}); }
        else if (window.gaEvent) window.gaEvent('survey_click', {});
      });
    }).observe(app, { childList: true, subtree: true });
  })();

  window.jpnotesOpenSettings = open;
  window.jpnotesCloseSettings = close;
  // ?signin=podcast (2026-11-30): the podcast site sends signed-out readers here to
  // sign in; ?signin=ext (2026-12-14): the browser extension's popup does the same.
  // Open the account dialog at once; account_login's `from` says podcast / ext
  // (sync.js reads jp_login_from). The podcast tab notices the sign-in by itself
  // (its /bridge/ frame hears the storage change).
  (function () {
    var m = location.search.match(/[?&]signin=(podcast|ext)\b/);
    if (!m) return;
    try { sessionStorage.setItem('jp_login_from', m[1]); } catch (e) {}
    try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])signin=[^&]*&?/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) {}
    if (window.gaEvent) window.gaEvent('account_prompt', { from: m[1] });
    if (m[1] === 'ext' && window.gaEvent) window.gaEvent('ext_signin', {});
    // After load: sync.js (deferred, after this script) fills the account block on open.
    var go = function () { open(); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
  })();

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay && !overlay.hidden) close();
  });

  function bindBtn() {
    document.querySelectorAll('#settings-btn, [data-open-settings]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        if (b.tagName === 'A') e.preventDefault();
        open();
      });
    });
  }

  // One-time notice (2026-12-02 → the 12-06 JLPT): mock test 3, 考前冲刺, is out.
  // Once per browser (jp_notice = list of ids shown), not after exam day, not
  // in frames (podcast bridge / comments), not on the mock pages themselves,
  // not while a practice set is on screen, not for a reader who has already
  // started that set. The link goes to the page's level, else the level last
  // practised, else the mock hub. GA notice_show / notice_click / notice_close.
  function notice() {
    var ID = 'mock3', END = Date.parse('2026-12-06T23:59:59+09:00');
    if (Date.now() > END || window.top !== window.self || window.jpEmbed) return;
    var path = location.pathname;
    if (/mock-test\/$|^\/(zh\/)?(bridge|cram|past)\//.test(path)) return;
    if (document.body.classList.contains('quiz-busy')) return;
    var seen = []; try { seen = JSON.parse(localStorage.getItem('jp_notice')) || []; } catch (e) {}
    // 'mock3' sat at the bottom left, under the desktop sidebar (12-02 afternoon):
    // desktop readers who got that one see it once more, now at the bottom right.
    var wide = window.matchMedia && window.matchMedia('(min-width: 769px)').matches;
    if (seen.indexOf(ID) >= 0 && (!wide || seen.indexOf(ID + 'r') >= 0)) return;
    var st = null; try { st = JSON.parse(localStorage.getItem('jp_quiz_v1')); } catch (e) {}
    var lv = (path.match(/\/(n[1-5])-/) || [])[1];
    var ls = path.match(/\/lesson(\d+)\//);
    if (!lv && ls) { var n = +ls[1]; lv = n <= 17 ? 'n5' : n <= 34 ? 'n4' : n <= 58 ? 'n3' : n <= 75 ? 'n2' : 'n1'; }
    if (!lv && st && st.answers) {
      var best = 0;
      for (var id in st.answers) { var a = st.answers[id], t = a.length ? a[a.length - 1].t : 0; if (t > best && /^n[1-5]-/.test(id)) { best = t; lv = id.slice(0, 2); } }
    }
    var m = lv && st && st.mock && st.mock[lv + '-mock-3'];
    var mark = function () { seen.push(ID, ID + 'r'); try { localStorage.setItem('jp_notice', JSON.stringify(seen)); } catch (e) {} };
    if (m && (m.current || (m.attempts || []).length)) { mark(); return; }
    var en = isEnUi(), L = lv ? lv.toUpperCase() : '';
    var href = (en ? '/' : '/zh/') + (lv ? lv + '-' : '') + 'mock-test/?utm_source=notice';
    var css = document.createElement('style');
    css.textContent = '.jp-notice{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:59;width:min(380px,calc(100vw - 32px));box-sizing:border-box;padding:.9rem 2.4rem .95rem 1.05rem;border:1px solid var(--border);border-radius:var(--radius,8px);background:var(--surface-2,var(--bg));color:var(--text);box-shadow:0 8px 28px rgba(0,0,0,.22);font-size:.92rem;line-height:1.55}' +
      '.jp-notice b{display:block;font-size:1rem;margin-bottom:.2rem}.jp-notice p{margin:0 0 .65rem;color:var(--text-muted)}' +
      '.jp-notice a.jp-notice-go{display:inline-block;padding:.4rem .9rem;border-radius:6px;background:var(--ui);color:var(--ui-on);text-decoration:none;font-weight:600}' +
      '.jp-notice button{position:absolute;top:.35rem;right:.4rem;border:0;background:none;color:var(--text-muted);font-size:1.3rem;line-height:1;padding:.3rem .45rem;cursor:pointer}';
    document.head.appendChild(css);
    var d = document.createElement('div');
    d.className = 'jp-notice'; d.setAttribute('role', 'status');
    d.innerHTML = en
      ? '<b>Mock test 3 — Final sprint — is out</b><p>Full JLPT length and timing, listening recorded at real-test speed. One last timed run before Sunday’s exam.</p><a class="jp-notice-go" href="' + href + '">' + (L ? 'Take ' + L + ' test 3' : 'See the mock tests') + ' →</a><button type="button" aria-label="Close">×</button>'
      : '<b>第 3 套模考「考前冲刺」上线了</b><p>题量、时长和真题一样，听力按真题语速录制。周日考试前，限时完整做一遍吧。</p><a class="jp-notice-go" href="' + href + '">' + (L ? '去做 ' + L + ' 第 3 套' : '看看模考') + ' →</a><button type="button" aria-label="关闭">×</button>';
    var ga = function (e) { if (window.gaEvent) window.gaEvent(e, { id: ID, level: lv || '' }); };
    d.querySelector('a').addEventListener('click', function () { ga('notice_click'); });
    d.querySelector('button').addEventListener('click', function () { ga('notice_close'); d.remove(); });
    document.body.appendChild(d); mark(); ga('notice_show');
  }

  function init() {
    buildTopBar(); bindBtn();
    // A moment after the page has settled, so it doesn't compete with the content.
    setTimeout(function () { try { notice(); } catch (e) {} }, 2500);
  }
  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();

/* Word audio: any <button class="wa-btn" data-wa="word" data-war="reading"> on any page says the
 * word. A clip made for the level word lists (tools/word-audio.py; quiz/wa/<n>.json = { "word|reading":
 * clip id }, n = first character's code % 32, "" = where the clips are). No clip, no button: it is shown (.wa-ok) once
 * its clip is known. Until 2026-12-25 the browser's own voice read those words; it sounds bad (the owner) and is gone.
 * Pages only write the button (waBtn in their script). GA word_audio {src: clip | none, via}. */
(function () {
  var shard = {}, player = null;
  var css = '.wa-btn:not(.wa-ok){display:none!important}.wa-btn{display:inline-flex;align-items:center;justify-content:center;width:1.9rem;height:1.9rem;vertical-align:middle;margin-left:.35rem;border:1px solid var(--border,#ccc);border-radius:50%;background:transparent;color:var(--ui,#2563d9);cursor:pointer;padding:0;font-size:1rem;line-height:1}.wa-btn:hover{border-color:var(--ui,#2563d9);background:var(--ui-soft,rgba(37,99,217,.08))}.wa-btn svg{width:16px;height:16px}.wa-btn.wa-none{opacity:.35;cursor:default}.wa-btn.wa-sm{width:1.6rem;height:1.6rem}.wa-btn.wa-sm svg{width:14px;height:14px}';
  try { var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); } catch (e) {}
  function load(w) {
    var n = w.codePointAt(0) % 32;
    return shard[n] || (shard[n] = fetch('/quiz/wa/' + n + '.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }));
  }
  function say(w, r, btn) {
    var via = (btn && btn.getAttribute('data-wav')) || '', done = function (src) {
      if (src === 'none' && btn) { btn.classList.add('wa-none'); btn.title = document.body.classList.contains('lang-en') ? 'No audio for this word yet' : '这个词暂时没有发音'; }
      try { if (window.gaEvent) window.gaEvent('word_audio', { src: src, via: via }); } catch (e) {}
    };
    load(w).then(function (d) {
      var id = d[w + '|' + (r || w)] || '';
      if (id && d['']) {
        try { if (player) player.pause(); } catch (e) {}
        player = new Audio(d[''] + id + '.mp3');
        var p = player.play(); if (p && p.catch) p.catch(function () {});
        return done('clip');
      }
      done('none');
    });
  }
  function show() {
    [].forEach.call(document.querySelectorAll('.wa-btn[data-wa]:not([data-wk])'), function (b) {
      var w = b.getAttribute('data-wa');
      b.setAttribute('data-wk', '1');
      if (w) load(w).then(function (d) { if (d[''] && d[w + '|' + (b.getAttribute('data-war') || w)]) b.classList.add('wa-ok'); });
    });
  }
  var due = false;
  function soon() { if (due) return; due = true; setTimeout(function () { due = false; show(); }, 30); }
  try { new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  soon();
  window.jpWordAudio = { say: say };
  // capture: the button sits inside cards and rows that have click handlers of their own
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.wa-btn[data-wa]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    say(b.getAttribute('data-wa'), b.getAttribute('data-war') || '', b);
  }, true);
})();

// ── Study time (since 2026-12-18, the owner's request: 我的学习时长，花了多少时间在什么上) ──
// Seconds of active study per day and activity, kept in localStorage jp_time =
// { id, d: { 'YYYY-MM-DD': { quiz: 420, words: 95 } }, o: { <other device>: { day: { … } } } }:
// `d` is this browser's own count, `o` what the reader's other devices counted (sync.js
// carries both as `time`, merged per device, so nothing is counted twice). A 5-second tick
// counts while the page is on screen and the reader did something in the last minute, or
// while sound is playing (listening with the screen off). Pages that are not study — the
// home page, settings, the forum — count nothing. 400 days are kept. window.jpTime: period(p) for
// the progress page and the home card, share(p) = 分享打卡 (a picture drawn in the browser),
// result(o) = the same for what was just finished: a round of words (word-list.js), the kana quiz (kana.js).
// GA checkin_share {p, how: open | send | save | text, from}, result_share {k: words | kana, how, n}.
(function () {
  var KEY = 'jp_time', TICK = 5, IDLE = 60, KEEP = 400;
  var CATS = [['lesson', '语法课', 'Lessons'], ['quiz', '做题', 'Practice'], ['mock', '模拟考试', 'Mock tests'], ['words', '单词', 'Words'], ['review', '复习', 'Review'],
    ['listen', '听力', 'Listening'], ['read', '阅读', 'Reading'], ['speak', '口语', 'Speaking'], ['write', '写作', 'Writing']];
  function day(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function read() { var t; try { t = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} t = t && typeof t === 'object' ? t : {}; t.d = t.d || {}; return t; }
  function kind() {
    var p = location.pathname.replace(/^\/zh(?=\/)/, ''), q = document.getElementById('quiz-app'), m = q && q.getAttribute('data-mode');
    if (document.getElementById('speak-app')) return 'speak';
    if (document.getElementById('wr-app')) return 'write';
    if (document.getElementById('rv-app') || document.getElementById('mg-app') || document.getElementById('jp-my-notes') || m === 'cards' || m === 'wrong') return 'review';
    if (document.getElementById('wl-list') || document.getElementById('wb-app') || /-(vocabulary-list|kanji)\/$/.test(p)) return 'words';
    if (m === 'mock') return 'mock';
    if (/-(grammar|news)-audio\/$/.test(p) || (q && /-listening\/$/.test(p))) return 'listen';
    if (/-news\/$/.test(p)) return 'read';
    if (q) return 'quiz';
    if (/^\/lesson\d+\/$/.test(p) || document.querySelector('#content [data-ex]')) return 'lesson';
    return '';
  }
  // Every day on record: { 'YYYY-MM-DD': { s: seconds (all devices), by: { quiz: s }, q: answers } }.
  // Answers come from the progress (jp_quiz_v1.days), so days before the clock existed still count.
  function all() {
    var t = read(), devs = [t.d], m = {}, k, j, key, x, Q = {};
    try { Q = ((window.jpQuizState && window.jpQuizState.get && window.jpQuizState.get()) || JSON.parse(localStorage.getItem('jp_quiz_v1')) || {}).days || {}; } catch (e) {}
    for (k in (t.o || {})) devs.push(t.o[k] || {});
    for (j = 0; j < devs.length; j++) for (key in devs[j]) {
      x = m[key] = m[key] || { s: 0, q: 0, by: {} };
      for (k in devs[j][key]) { x.s += +devs[j][key][k] || 0; x.by[k] = (x.by[k] || 0) + (+devs[j][key][k] || 0); }
    }
    for (key in Q) if (Q[key] > 0) (m[key] = m[key] || { s: 0, q: 0, by: {} }).q = Q[key];
    return m;
  }
  // A day counts once a question was answered or a minute was studied. (打卡 itself is pressed: today.js stamp().)
  function done(x) { return !!x && (x.q > 0 || x.s >= 60); }
  // Days made good (补签, today.js makeup()) hold the run together.
  function streak(m) { var d = new Date(), n = 0, mk = {}, ok; try { mk = JSON.parse(localStorage.getItem('jp_quiz_v1')).mk || {}; } catch (e) {} ok = function () { return done(m[day(d)]) || !!mk[day(d)]; }; if (!ok()) d.setDate(d.getDate() - 1); while (ok()) { n++; d.setDate(d.getDate() - 1); } return n; }
  function stat(from, to, m) {
    var out = { total: 0, q: 0, n: 0, by: {}, days: [] }, d, x, k, ks;
    if (!from) { ks = Object.keys(m).sort(); from = ks.length ? new Date(ks[0] + 'T00:00:00') : new Date(to); }
    for (d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
      x = m[day(d)] || { s: 0, q: 0, by: {} };
      out.days.push({ key: day(d), wd: d.getDay(), dd: d.getDate(), mo: d.getMonth() + 1, yr: d.getFullYear(), s: x.s, q: x.q, ok: done(x) });
      out.total += x.s; out.q += x.q; if (done(x)) out.n++;
      for (k in x.by) out.by[k] = (out.by[k] || 0) + x.by[k];
    }
    out.cats = CATS.filter(function (c) { return (out.by[c[0]] || 0) >= 30; }).sort(function (a, z) { return out.by[z[0]] - out.by[a[0]]; });
    return out;
  }
  // p = day | week (from Monday) | month | all: the period so far, the one before it (prev), the streak
  function period(p) {
    var m = all(), to = new Date(), from = new Date(), pf = null, pt = null, cur;
    to.setHours(0, 0, 0, 0); from.setHours(0, 0, 0, 0);
    if (p === 'week') { from.setDate(from.getDate() - (from.getDay() + 6) % 7); pf = new Date(from); pf.setDate(pf.getDate() - 7); pt = new Date(from); pt.setDate(pt.getDate() - 1); }
    else if (p === 'month') { from.setDate(1); pt = new Date(from); pt.setDate(0); pf = new Date(pt); pf.setDate(1); }
    else if (p === 'all') from = null;
    else { pf = new Date(from); pf.setDate(pf.getDate() - 1); pt = new Date(pf); }
    cur = stat(from, to, m); cur.p = p; cur.streak = streak(m); cur.prev = pf ? stat(pf, pt, m) : null; cur.today = done(m[day(new Date())]);
    return cur;
  }
  // 95 → 2 分钟, 4200 → 1 小时 10 分
  function fmt(s, en) { if (s < 30) return en ? '0 min' : '0 分钟'; var m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60); m -= h * 60; return h ? (en ? h + ' h' + (m ? ' ' + m + ' min' : '') : h + ' 小时' + (m ? ' ' + m + ' 分' : '')) : (en ? m + ' min' : m + ' 分钟'); }
  function pname(p, en) { return { day: en ? 'Today' : '今天', week: en ? 'This week' : '本周', month: en ? 'This month' : '本月', all: en ? 'So far' : '累计' }[p]; }

  // The pictures are drawn here, so they can be saved or sent without anything leaving the browser.
  // paper(): the sheet both share — ground, seal and name on top, the site's address at the foot.
  var W = 1080, ink = '#1f2a44', mute = '#6b7385', line = '#e4e0d6', ui = '#2f5fd0', red = '#b8283f';
  var F = '-apple-system, "PingFang SC", "Hiragino Sans", "Noto Sans SC", "Microsoft YaHei", "Segoe UI", sans-serif', FJ = '"Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", "Meiryo", sans-serif';
  function paper(H, sub, right, en) {
    var c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H;
    var T = function (t, x, y, size, color, weight, align) { g.font = (weight || 400) + ' ' + size + 'px ' + F; g.fillStyle = color; g.textAlign = align || 'left'; g.fillText(t, x, y); return g.measureText(t).width; };
    var R = function (x, y, w, h, r, color) { g.fillStyle = color; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
    // Japanese: a Japanese face, made smaller until it fits the width
    var J = function (t, x, y, size, max, color, weight, align) { do { g.font = (weight || 400) + ' ' + size + 'px ' + FJ; } while (g.measureText(t).width > max && (size -= 2) > 14); g.fillStyle = color; g.textAlign = align || 'left'; g.fillText(t, x, y); };
    g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, W, H); R(48, 48, W - 96, H - 96, 36, '#fffdf8');
    R(110, 112, 76, 76, 12, red); T('文', 148, 168, 50, '#fff', 700, 'center');
    T('jpnotes', 206, 146, 38, ink, 700); T(sub, 206, 186, 28, mute);
    T(right, W - 110, 160, 30, mute, 400, 'right');
    T(en ? 'JLPT N5–N1 · grammar, practice, listening' : 'JLPT N5–N1 语法 · 练习 · 听力', 110, H - 120, 28, mute); T('jpnotes.dev', W - 110, H - 120, 30, ink, 700, 'right');
    return { c: c, g: g, T: T, R: R, J: J };
  }

  // The check-in card: a picture of the period (time, answers, days, streak, what the time went on).
  function card(P, en) {
    var H = 1350, y, i, x, w, d = P.days;
    x = d.length ? d[0].mo + '.' + d[0].dd + (d.length > 1 ? ' – ' + d[d.length - 1].mo + '.' + d[d.length - 1].dd : '') : '';
    var S = paper(H, en ? 'Japanese study log' : '日语学习打卡', pname(P.p, en) + (x ? ' · ' + x : ''), en), c = S.c, g = S.g, T = S.T, R = S.R;
    // the time
    T(en ? 'Studied' : '学习时长', 110, 300, 34, mute);
    T(fmt(P.total, en), 110, 410, 104, ink, 700);
    var facts = [[P.q, en ? 'answers' : '题'], [P.n, en ? (P.n === 1 ? 'day' : 'days') : '天学习'], [P.streak, en ? 'in a row' : '天连续']];
    for (i = 0, x = 110; i < 3; i++) { w = T(String(facts[i][0]), x, 520, 64, i === 2 ? red : ink, 700); T(facts[i][1], x + w + 12, 520, 30, mute); x += 290; }
    g.fillStyle = line; g.fillRect(110, 572, W - 220, 2);
    // the days: bars for up to a fortnight, dots for a month and more (the last 35 days)
    y = 640;
    if (d.length <= 14) {
      var top = 1, bw = Math.min(110, (W - 220) / Math.max(d.length, 7) - 18); for (i = 0; i < d.length; i++) top = Math.max(top, d[i].s, d[i].q * 30);
      for (i = 0; i < d.length; i++) {
        var v = d[i].s || d[i].q * 30, bh = v ? Math.max(10, v * 170 / top) : 0, bx = 110 + i * (bw + 18);
        if (bh) R(bx, y + 190 - bh, bw, bh, 8, d[i].ok ? ui : line); else { g.fillStyle = line; g.fillRect(bx, y + 186, bw, 4); }
        T(en ? 'SMTWTFS'.charAt(d[i].wd) : '日一二三四五六'.charAt(d[i].wd), bx + bw / 2, y + 236, 28, mute, 400, 'center');
      }
      y += 300;
    } else {
      var dd = d.slice(-35), per = 7, cell = (W - 220) / per, first = (dd[0].wd + 6) % 7, rows = Math.ceil((dd.length + first) / per);
      for (i = 0; i < dd.length; i++) {
        var cx = 110 + ((i + first) % per) * cell + cell / 2, cy = y + Math.floor((i + first) / per) * 64 + 24;
        g.beginPath(); g.arc(cx, cy, 20, 0, Math.PI * 2); g.fillStyle = dd[i].ok ? ui : line; g.globalAlpha = dd[i].ok ? (dd[i].s >= 3600 ? 1 : dd[i].s >= 1200 ? .8 : .55) : 1; g.fill(); g.globalAlpha = 1;
        T(String(dd[i].dd), cx, cy + 9, 22, dd[i].ok ? '#fff' : mute, 400, 'center');
      }
      y += rows * 64 + 40;
    }
    // what the time went on
    for (i = 0; i < Math.min(P.cats.length, 4) && y < H - 230; i++, y += 74) {
      var k = P.cats[i], s = P.by[k[0]];
      T(en ? k[2] : k[1], 110, y + 30, 32, ink, 600); R(330, y + 12, 440, 16, 8, line); R(330, y + 12, Math.max(16, 440 * s / P.by[P.cats[0][0]]), 16, 8, ui);
      T(fmt(s, en), W - 110, y + 30, 30, mute, 400, 'right');
    }
    return c;
  }
  // What was just finished (result()): a headline figure, up to three facts, then the words of the round
  // (tiles with a reading: 3 a row, 12 at most) or the kana asked (blue = right), and a progress bar.
  function resCard(o, en) {
    var ts = o.tiles, big = !!(ts[0] && ts[0].r != null), more = big && ts.length > 12 ? ts.length - 11 : 0, i, x, y = 620, n = new Date();
    if (more) ts = ts.slice(0, 11).concat([{ t: '+' + more, r: '', n: 1 }]);
    var cols = big ? 3 : ts.length <= 20 ? 5 : 10, gap = cols === 10 ? 12 : 20, w = (W - 220 - gap * (cols - 1)) / cols, h = big ? 122 : cols === 10 ? 84 : 124, rows = Math.ceil(ts.length / cols), miss = !big && ts.some(function (k) { return !k.ok; });
    var end = y + rows * (h + gap) - gap, S = paper(Math.max(1080, end + (miss ? 56 : 0) + (o.bar ? 130 : 0) + 230), o.sub, pname('day', en) + ' · ' + (n.getMonth() + 1) + '.' + n.getDate(), en), T = S.T, R = S.R;
    T(o.label, 110, 300, 34, mute); x = 110 + T(o.big, 110, 410, 104, ink, 700); if (o.unit) T(o.unit, x + 18, 410, 44, ink, 600);
    for (i = 0, x = 110; i < o.facts.length; i++) { x += T(String(o.facts[i][0]), x, 520, 64, ink, 700) + 12; x += T(o.facts[i][1], x, 520, 30, mute) + 64; }
    S.g.fillStyle = line; S.g.fillRect(110, 572, W - 220, 2);
    ts.forEach(function (k, i) {
      var tx = 110 + (i % cols) * (w + gap), ty = y + Math.floor(i / cols) * (h + gap);
      R(tx, ty, w, h, 14, big ? '#f3efe4' : k.ok ? ui : line);
      if (!big) S.J(k.t, tx + w / 2, ty + h / 2 + (cols === 10 ? 15 : 23), cols === 10 ? 42 : 64, w - 12, k.ok ? '#fff' : mute, 600, 'center');
      else if (k.n || !k.r) S.J(k.t, tx + w / 2, ty + h / 2 + 15, 42, w - 32, k.n ? mute : ink, 600, 'center');
      else { S.J(k.t, tx + w / 2, ty + 60, 42, w - 32, ink, 600, 'center'); S.J(k.r, tx + w / 2, ty + 98, 25, w - 32, mute, 400, 'center'); }
    });
    if (miss) { T(en ? 'Blue: right. Grey: missed.' : '蓝色答对，灰色答错', 110, end + 48, 26, mute); end += 56; }
    if (o.bar) { T(o.bar[0], 110, end + 76, 30, mute); T(o.bar[1] + ' / ' + o.bar[2], W - 110, end + 76, 30, ink, 600, 'right'); R(110, end + 98, W - 220, 16, 8, line); R(110, end + 98, Math.max(16, (W - 220) * o.bar[1] / o.bar[2]), 16, 8, ui); }
    return S.c;
  }
  // A seal of the collection (progress.js): o = { id, k: 'h' | 'd', ja, name, got, run, n, anchor }
  function sealCard(o, en) {
    var S = paper(1080, en ? 'Japanese study log' : '日语学习打卡', '', en), g = S.g, d = new Date(o.got), cs = o.ja.length > 3 ? [o.ja.slice(0, -2), o.ja.slice(-2)] : [o.ja], sz = cs.length > 1 ? 108 : o.ja.length > 2 ? 92 : 128;
    g.save(); g.translate(W / 2, 460); g.rotate(-.07); g.strokeStyle = red; g.lineWidth = 12; g.beginPath();
    if (o.k === 'd') g.arc(0, 0, 190, 0, Math.PI * 2); else g.rect(-180, -180, 360, 360);
    g.stroke(); g.lineWidth = 3; g.beginPath(); if (o.k === 'd') g.arc(0, 0, 170, 0, Math.PI * 2); else g.rect(-160, -160, 320, 320); g.stroke();
    g.fillStyle = red; g.textAlign = 'center'; g.font = '700 ' + sz + 'px "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", serif';
    // written downwards, from the right
    cs.forEach(function (c, i) { var h = sz * 1.02, x = cs.length > 1 ? (i ? -66 : 66) : 0, y = -h * c.length / 2 + h * .86; for (var j = 0; j < c.length; j++) g.fillText(c.charAt(j), x, y + j * h); });
    g.restore();
    S.T(o.name, W / 2, 770, 64, ink, 700, 'center');
    S.T(d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + (en ? ' · seal no. ' + o.n : ' · 第 ' + o.n + ' 枚印章'), W / 2, 830, 32, mute, 400, 'center');
    return S.c;
  }
  function seal(o) {
    var en = isEn(), url = location.origin + (en ? '/' : '/zh/'), tx = en ? 'A seal for my Japanese: ' + o.name + '.' : '日语打卡｜得到一枚印章：' + o.name + '。';
    dialog(sealCard(o, en), tx, { label: en ? 'Share your seal' : '分享印章', src: 'seal', url: url, anchor: o.anchor, ga: function (how) { if (window.gaEvent) window.gaEvent('seal_share', { id: o.id, how: how }); } });
  }
  function words(P, en) {
    var c = P.cats.slice(0, 3).map(function (k) { return (en ? k[2] : k[1]) + ' ' + fmt(P.by[k[0]], en); }).join(en ? ', ' : '、');
    return en ? pname(P.p, 1) + ' on jpnotes: ' + fmt(P.total, 1) + ' of Japanese' + (c ? ' (' + c + ')' : '') + ', ' + P.q + ' questions, ' + P.streak + ' days in a row.'
      : '日语打卡｜' + pname(P.p) + '学了 ' + fmt(P.total) + (c ? '（' + c + '）' : '') + '，做了 ' + P.q + ' 题，连续 ' + P.streak + ' 天。';
  }
  // The picture in a small dialog — send it (phones), save it, or share the words with the link.
  // Inside WeChat neither works from a page: a long press on the picture does both.
  function dialog(cv, text, o) {
    var en = isEn(), wx = /MicroMessenger/i.test(navigator.userAgent);
    var old = document.getElementById('ck-dlg'); if (old) old.remove();
    if (!document.getElementById('ck-css')) { var st = document.createElement('style'); st.id = 'ck-css'; st.textContent = '#ck-dlg{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgba(0,0,0,.55)}#ck-dlg>div{max-width:22rem;width:100%;max-height:100%;overflow:auto;padding:1rem;border-radius:14px;background:var(--card-bg,#fff);color:var(--text,#222);text-align:center}#ck-dlg img{display:block;width:100%;border-radius:8px;border:1px solid var(--border,#ddd)}#ck-dlg p{margin:.7rem 0 0;display:flex;flex-wrap:wrap;gap:.5rem;justify-content:center}#ck-dlg button{font:inherit;font-size:.92rem;padding:.5rem .9rem;border:1px solid var(--border,#ccc);border-radius:8px;background:none;color:var(--ui,#2f5fd0);font-weight:600;cursor:pointer}#ck-dlg button.on{background:var(--ui,#2f5fd0);border-color:var(--ui,#2f5fd0);color:var(--ui-on,#fff)}'; document.head.appendChild(st); }
    var dlg = document.createElement('div'), file = null, name = 'jpnotes-' + day(new Date()) + '.png';
    dlg.id = 'ck-dlg'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', o.label);
    dlg.innerHTML = '<div><img alt="' + text.replace(/"/g, '&quot;') + '">' + (wx ? '<p>' + (en ? 'Press and hold the picture to send or save it' : '长按图片，可以发送给朋友或保存') + '</p>' : '') + '<p><button type="button" class="on" data-ck="send" hidden>' + (en ? 'Send picture' : '发送图片') + '</button><button type="button" data-ck="save"' + (wx ? ' hidden' : '') + '>' + (en ? 'Save picture' : '保存图片') + '</button><button type="button" data-ck="text">' + (en ? 'Share as text' : '分享文字和链接') + '</button><button type="button" data-ck="x">' + (en ? 'Close' : '关闭') + '</button></p></div>';
    dlg.querySelector('img').src = cv.toDataURL('image/png');
    document.body.appendChild(dlg); o.ga('open');
    if (!wx) try { cv.toBlob(function (b) { if (!b || !window.File) return; file = new File([b], name, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) dlg.querySelector('[data-ck="send"]').hidden = false; else dlg.querySelector('[data-ck="save"]').className = 'on'; }, 'image/png'); } catch (e) {}
    var close = function () { dlg.remove(); document.removeEventListener('keydown', key, true); window.removeEventListener('popstate', close); if (o.anchor && document.contains(o.anchor)) o.anchor.focus({ preventScroll: true }); };
    // while it is open the keys are its own: the page behind has shortcuts too (Esc leaves the kana quiz)
    var key = function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } };
    document.addEventListener('keydown', key, true); window.addEventListener('popstate', close);
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'), k = b && b.getAttribute('data-ck');
      if (e.target === dlg || k === 'x') return close();
      if (k === 'send' && file) { o.ga('send'); navigator.share({ files: [file], text: o.sendText || text }).catch(function () {}); }
      if (k === 'save') { o.ga('save'); var a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
      if (k === 'text') { e.stopPropagation(); o.ga('text'); close(); if (window.jpShare) window.jpShare({ text: text, src: o.src, url: o.url, anchor: o.anchor }); }
    });
    dlg.querySelector('button:not([hidden])').focus();
  }
  function isEn() { return document.body.classList.contains('lang-en') || document.documentElement.lang === 'en'; }
  // 分享打卡
  function share(p, from) {
    var en = isEn(), P = period(p || 'week');
    dialog(card(P, en), words(P, en), { label: en ? 'Share your study log' : '分享打卡', src: 'checkin', url: location.origin + (en ? '/' : '/zh/') + 'progress/',
      ga: function (how) { if (window.gaEvent) window.gaEvent('checkin_share', { p: P.p, how: how, from: from || '' }); } });
  }
  // o = { k: 'words' | 'kana', n, sub, label, big, unit, facts: [[figure, unit]], tiles: [{ t, r | ok }], bar: [label, n, of], text, anchor }
  function result(o) {
    var en = isEn(), c = document.querySelector('link[rel="canonical"]'), url = c ? c.href : location.origin + location.pathname;
    dialog(resCard(o, en), o.text, { label: en ? 'Share your result' : '分享成绩', src: o.k, url: url, anchor: o.anchor, sendText: o.text + ' ' + url + '?utm_source=share&utm_medium=image',
      ga: function (how) { if (window.gaEvent) window.gaEvent('result_share', { k: o.k, how: how, n: o.n }); } });
  }
  window.jpTime = { CATS: CATS, period: period, fmt: fmt, pname: pname, kind: kind, share: share, card: card, result: result, seal: seal };

  var K = '', last = 0, at = Date.now(), pend = 0, pushed = 0, media = [];
  function touch() { last = Date.now(); }
  function playing() { for (var i = 0; i < media.length; i++) if (!media[i].paused && !media[i].ended) return true; return false; }
  function flush() {
    if (!pend || !K) return;
    var t = read(), d = day(new Date()), cut = new Date(), c, k;
    if (!t.id) t.id = Math.random().toString(36).slice(2, 8);
    c = t.d[d] = t.d[d] || {}; c[K] = Math.round((+c[K] || 0) + pend); pushed += pend; pend = 0;
    cut.setDate(cut.getDate() - KEEP); cut = day(cut);
    for (k in t.d) if (k < cut) delete t.d[k];
    try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) {}
    // the account's copy: after ten minutes of study, and when the page is left
    if (pushed >= 600 || document.hidden) { pushed = 0; if (window.jpSync && window.jpSync.changed) window.jpSync.changed(); }
  }
  function start() {
    K = kind(); if (!K) return;
    try {   // sound started by a script (new Audio()) is not in the page: note every element that plays
      var play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { if (media.indexOf(this) < 0) media.push(this); return play.apply(this, arguments); };
    } catch (e) {}
    ['pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart', 'pointermove'].forEach(function (ev) { window.addEventListener(ev, touch, { passive: true, capture: true }); });
    touch();
    var n = 0;
    setInterval(function () {
      var now = Date.now(), gap = Math.min((now - at) / 1000, TICK * 2); at = now;
      if ((!document.hidden && now - last < (K === 'speak' ? 180 : IDLE) * 1000) || playing()) pend += gap;
      if (++n % 3 === 0) flush();
    }, TICK * 1000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); else { at = Date.now(); touch(); } });
    window.addEventListener('pagehide', flush);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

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

// A notice from the owner: one line at the top of the page, until its last day or until the reader closes it (2026-12-25).
// Written in the admin (社区 → 公告) into app/notice.json on the audio host, which the app reads too:
//   { list: [{ id, from, to (ms), on: ['site', 'app'], sys: [app systems], lv: ['N2'], zh, zhUrl, en, enUrl }] }
// No text in the page's language = not shown there. Asked at most every 10 minutes (jp_notice); closed ones: jp_notice_off.
// GA notice_show / notice_click / notice_close {id}.
(function () {
  var main = document.getElementById('content');
  if (!main || /^\/(anki|app|bridge|cram|past)\//.test(location.pathname.replace(/^\/zh/, ''))) return;
  var URL_ = 'https://audio.jpnotes.dev/app/notice.json', told = {}, box = null;
  var read = function (k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  var keep = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var ga = function (ev, id) { if (window.gaEvent) window.gaEvent(ev, { id: id }); };
  function pick(list, zh) {
    var now = Date.now(), off = read('jp_notice_off'), lv = null;
    try { lv = localStorage.getItem('jp_sb_lv'); } catch (e) {}
    return (Array.isArray(list) ? list : []).filter(function (n) {
      return n && n.id && !off[n.id] && now >= n.from && now < n.to && (n.on || []).indexOf('site') >= 0 && n[zh ? 'zh' : 'en'] &&
        (!(n.lv || []).length || n.lv.indexOf(lv) >= 0);
    })[0];
  }
  function draw() {
    var zh = /^zh/.test(document.documentElement.lang || ''), n = pick(read('jp_notice').list, zh);
    if (box) { box.remove(); box = null; }
    if (!n) return;
    var url = n[zh ? 'zhUrl' : 'enUrl'], x = document.createElement('button'), t = document.createElement('span'), p = document.createElement('p');
    box = document.createElement('div'); box.className = 'jp-notice'; box.setAttribute('role', 'status');
    t.textContent = n[zh ? 'zh' : 'en']; p.appendChild(t); box.appendChild(p);
    if (url && /^(https:\/\/|\/(?!\/))/.test(url)) {
      var a = document.createElement('a'); a.href = url; a.textContent = zh ? '查看' : 'Read more';
      if (/^https:/.test(url)) { a.target = '_blank'; a.rel = 'noopener'; }
      a.addEventListener('click', function () { ga('notice_click', n.id); });
      p.appendChild(document.createTextNode(' ')); p.appendChild(a);
    }
    x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', zh ? '关闭公告' : 'Close this notice');
    x.addEventListener('click', function () { var off = read('jp_notice_off'); off[n.id] = Date.now(); keep('jp_notice_off', off); ga('notice_close', n.id); draw(); });
    box.appendChild(x);
    main.insertBefore(box, main.firstChild);
    if (!told[n.id] && box.getClientRects().length) { told[n.id] = 1; ga('notice_show', n.id); }
  }
  draw();
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  if (Date.now() - (read('jp_notice').t || 0) < 6e5) return;
  fetch(URL_, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    var was = JSON.stringify(read('jp_notice').list || []), list = (d && d.list) || [];
    keep('jp_notice', { t: Date.now(), list: list });
    if (JSON.stringify(list) !== was) draw();
  }).catch(function () {});
})();
