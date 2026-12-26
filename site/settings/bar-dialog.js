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
          '<button type="button" role="menuitemradio" data-lang="zh" data-trad="no" lang="zh-Hans" aria-checked="false"><span>简体中文</span>' + CHECK_ICON + '</button>' +
          '<button type="button" role="menuitemradio" data-lang="tw" data-trad="no" lang="zh-Hant" aria-checked="false"><span>繁體中文</span>' + CHECK_ICON + '</button>' +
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
  // arrow keys move between the languages.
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
      setLang(it.getAttribute('data-lang'));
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
              '<div class="settings-seg" role="group"><button type="button" class="js-lang-set" data-lang="zh" data-trad="no">简体</button><button type="button" class="js-lang-set" data-lang="tw" data-trad="no">繁體</button><button type="button" class="js-lang-set" data-lang="en">English</button></div>' +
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
      b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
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

  // Signed in from a page that asked for it with a reason (team.js): back to that page.
  document.addEventListener('jp-acct', function () { if (window.jpSignWhy) { window.jpSignWhy = ''; setTimeout(close, 0); } });
  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.classList.remove('settings-open');
  }

