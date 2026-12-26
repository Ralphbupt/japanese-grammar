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
    document.querySelectorAll('.js-lang-cur').forEach(function (b) { b.textContent = en ? 'EN' : isTrad() ? '繁體' : '中文'; });
    document.querySelectorAll('#tc-lang-menu [role="menuitemradio"]').forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-lang') === uiLang() ? 'true' : 'false'); });
    document.querySelectorAll('.js-lang-set').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lang') === uiLang() ? 'true' : 'false'); });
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

  // 繁體中文 (site/trad/trad.js, build/frame/trad.js): the Chinese page in Taiwan's characters, in place.
  function isTrad() { return document.documentElement.hasAttribute('data-trad'); }
  function uiLang() { return isEnUi() ? 'en' : isTrad() ? 'tw' : 'zh'; }
  function setTrad(on, done) {
    var h = document.documentElement;
    if (on) h.setAttribute('data-trad', ''); else h.removeAttribute('data-trad');
    if (window.jpTrad) { window.jpTrad.set(on); return done && done(); }
    if (!on) return done && done();
    var s = document.createElement('script'); s.src = window.jpTradUrl;
    s.onload = function () { if (window.jpTrad && isTrad()) window.jpTrad.set(true); if (done) done(); };
    s.onerror = function () { h.removeAttribute('data-trad'); s.remove(); sync(); };
    document.head.appendChild(s);
  }
  // to = zh | tw | en, from the header's menu or the settings dialog
  function setLang(to) {
    var from = uiLang(); if (to === from) return;
    if (to === 'en') { if (isTrad() && !document.documentElement.getAttribute('data-alt-en')) setTrad(false); return toggleLang(); }
    savePrefs({ tw: to === 'tw' ? 1 : 0 });
    if (from === 'en') { if (!document.documentElement.getAttribute('data-alt-zh')) setTrad(to === 'tw', sync); return toggleLang(to); }
    setTrad(to === 'tw', sync); sync();
    if (window.gaEvent) window.gaEvent('language_toggle', { to: to });
  }

  function toggleLang(zh) {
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
      if (window.gaEvent) window.gaEvent('language_toggle', { to: zh === 'tw' ? 'tw' : to, keep: keep ? keep.replace(/[=0-9].*$/, '').slice(1) : window.scrollY > 300 ? 'pos' : '' });
      // the address's own parameters go along (a thread on the board, a campaign tag)
      location.href = alt + (location.search || '') + keep;
      return;
    }
    document.body.classList.toggle('lang-en', isEn);
    document.documentElement.lang = isEn ? 'en' : isTrad() ? 'zh-Hant' : 'zh-CN';   // a two-language page: <html lang> follows the switch
    sync();
    // The home page's SPA script translates the active lesson's headings.
    document.dispatchEvent(new CustomEvent('jpnotes:lang', { detail: { isEn: isEn } }));
    if (window.gaEvent) window.gaEvent('language_toggle', { to: isEn ? 'en' : zh === 'tw' ? 'tw' : 'zh' });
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
