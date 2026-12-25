const GUIDE_GROUPS = require("../../guide-groups");
const { LEVELS: QUIZ_LEVELS, QUIZ_LINKS } = require("../../build-quiz");
const { SITE_PATH, EXT_STORE_URL, APP_LIVE } = require("../config");
const { ICON_SEARCH, ICON_USER, ICON_SIDEBAR, ICON_CHAT } = require("./icons");
const { quizPages } = require("./links");
const { GUIDE_AT, NAV, sbIco, sbTx, sbHead, sbRow, HOME_PICK_LV } = require("./nav");
const { TTS_JS } = require("./play-button");
const { FEEDBACK_JS_HASH, SETTINGS_SCRIPT } = require("./scripts");
const { SEARCH_JS } = require("./search");
const { podcastUrl } = require("../text/describe");
const { escT } = require("../text/titles");

// 做题 group, like 专题: the practice hub, then each level's practice, mock test and flashcards.
const practiceItems = QUIZ_LINKS ? QUIZ_LEVELS.flatMap((lv) => quizPages(lv).map((q) => ({ ...q, lv }))) : [];
// 学习工具: closed until it is opened or the page is one of its own.
// 考试信息 (dates, results, score calculator) has a row of its own: folded in here the owner did not find it.
const tools = GUIDE_GROUPS.filter((g) => g.side && g.id !== "exam").map((g) => `<a class="sb-link" data-nav="guide" data-k="g-${g.id}" data-p="${g.pages.map((p) => p[0]).filter((x) => x !== "ai-japanese-speaking-prompts").join(" ")}" href="${SITE_PATH}guides/#${g.id}">${sbTx(g.zh, g.en)}</a>`);

// ─── Shared sidebar markup ───
// Used on home, lesson, and level pages so the directory is reachable
// from anywhere. Sidebar links are root-relative so they work from any
// subpath (e.g. clicking from /day01/ correctly navigates to /day05/).
// Page footer, last thing inside <main> on every page (so localizePage()
// strips the other language and points 关于 at /zh/about/ on zh copies).
// Four short columns and one line (owner, 2026-12-26: 大段的文字，不专业); the licence's terms are on /about/ and /terms/.
const footLink = (href, zh, en, attrs = "") => `<a href="${href}"${attrs}><span class="lang-zh">${zh}</span><span class="lang-en">${en}</span></a>`;
const siteFooterHtml = `<footer class="site-footer">
    <div class="sf-cols">
      <nav aria-label="jpnotes"><b>jpnotes</b>
        ${footLink(`${SITE_PATH}about/`, "关于", "About")}
        ${footLink(`${SITE_PATH}changelog/`, "更新日志", "What's new")}
        ${footLink(`${SITE_PATH}for-educators/`, "给老师", "For teachers")}
      </nav>
      <nav aria-label="more"><b><span class="lang-zh">更多</span><span class="lang-en">More</span></b>
        <span class="lang-zh"><a href="${podcastUrl(false, "footer")}" target="_blank">播客</a></span><span class="lang-en"><a href="${podcastUrl(true, "footer")}" target="_blank">Podcast</a></span>
${EXT_STORE_URL ? `        ${footLink(`${SITE_PATH}extension/`, "浏览器插件", "Browser extension")}
` : ""}        <a href="https://github.com/Ralphbupt" target="_blank">GitHub</a>
      </nav>
      <nav aria-label="contact"><b><span class="lang-zh">联系</span><span class="lang-en">Contact</span></b>
        ${footLink("#feedback", "评论 / 反馈", "Comments &amp; feedback", ' class="fb-open"')}
        ${footLink(`${SITE_PATH}contact/`, "联系我们", "Contact us")}
      </nav>
      <nav class="sf-legal" aria-label="legal"><b><span class="lang-zh">条款</span><span class="lang-en">Legal</span></b>
        ${footLink(`${SITE_PATH}pricing/`, "价格", "Pricing")}
        ${footLink(`${SITE_PATH}terms/`, "使用条款", "Terms")}
        ${footLink(`${SITE_PATH}privacy/`, "隐私政策", "Privacy")}
        ${footLink(`${SITE_PATH}refund/`, "退款", "Refunds")}
        ${footLink(`${SITE_PATH}acceptable-use/`, "使用规范", "Acceptable use")}
      </nav>
    </div>
    <p>© ${new Date().getFullYear()} <a href="https://jpnotes.dev/">jpnotes.dev</a> · <span class="lang-zh"><a href="https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans" rel="license">CC BY-NC 4.0</a></span><span class="lang-en"><a href="https://creativecommons.org/licenses/by-nc/4.0/" rel="license">CC BY-NC 4.0</a></span> · <a href="https://liko.page/" target="_blank" rel="author">liko.page</a></p>
  </footer>
  <script src="${SITE_PATH}feedback.js?v=${FEEDBACK_JS_HASH}" defer></script>`;
// Phones: a top bar (☰ stays the sidebar's own button, at its left end). Since 2026-12-19 (aileen's page-frame
// note, its phone part): logo, the level (its own small menu), then search, the furigana button on practice
// pages and the account — nothing else. The page's title, 讨论 and 复习 left the bar (the drawer has both
// links), the AI button is in the open drawer's top row.
const mobileBarHtml = `<div id="m-bar"><a id="m-logo" data-nav="logo" href="${SITE_PATH}" aria-label="jpnotes"><span class="seal-mark" aria-hidden="true" lang="ja">合格</span><span class="m-logo-t">jpnotes</span></a>
    <div id="m-lv"><button type="button" id="m-lvb" aria-expanded="false" aria-controls="m-lvs" aria-label="当前级别 / Your level"><b>N5</b><span class="nav-caret" aria-hidden="true">▾</span></button>
    <div id="m-lvs" hidden>${HOME_PICK_LV.map(([L, zh, , en]) => `<button type="button" data-lv="${L}" aria-pressed="false"><b>${L}</b> <span class="lang-zh">${zh}</span><span class="lang-en">${en}</span></button>`).join("")}</div></div>
    <span class="m-sp"></span>
    <button type="button" class="m-btn" data-m="search" aria-label="搜索 / Search">${ICON_SEARCH}</button>
    <button type="button" class="m-btn js-ruby-btn" aria-label="汉字注音 / Furigana"><span class="ruby-ico" aria-hidden="true"><span>あ</span>漢</span></button>
    <button type="button" class="m-btn" data-m="settings" aria-label="账号与设置 / Account & settings">${ICON_USER}</button>
  </div>`;

function run(site) {
  const { sidebarHtml, lessonPages } = site;

  // Sidebar order (2026-12-16, a collaborator's requests): 我的, the level buttons with
  // 综合练习 (mixed practice of that level) and ONE list of what the chosen level has, 更多. There is no second
  // "by type" list: it led to the same pages. A new kind of page goes into SB_KINDS;
  // anything without a level goes under 更多.
  // The guides are not listed one by one (34 of them): a link per group that has `side`, to its part of /guides/.
  sidebarHtml.splice(sidebarHtml.findIndex((g) => g.includes('data-level="guides"')), 1);
  // They follow guide-groups.js from here on: order (previous / next stay in the group) and short names.
  const guideList = lessonPages.filter((l) => l.level === "guides");
  for (const l of guideList) {
    const at = GUIDE_AT[l.id];
    if (!at) throw new Error(`guide-groups.js: ${l.id} is in no group`);
    l.guideGroup = at.g;
    l.navTitle = `<span class="lang-zh">${escT(at.zh)}</span><span class="lang-en">${escT(at.en)}</span>`;
  }
  for (const id of Object.keys(GUIDE_AT)) if (!guideList.some((l) => l.id === id)) throw new Error(`guide-groups.js: no page ${id}`);
  guideList.sort((a, b) => GUIDE_AT[a.id].n - GUIDE_AT[b.id].n);
  lessonPages.splice(0, lessonPages.length, ...lessonPages.filter((l) => l.level !== "guides"), ...guideList);
  // One button with the level in it; the five levels open under it.
  sidebarHtml.unshift(
    `<div class="sb-lvl"><button type="button" class="sb-lvb" aria-expanded="false" aria-controls="sb-lvs"><span><small>${sbTx("当前级别", "Your level")}</small><b>N5</b></span><span class="nav-caret" aria-hidden="true">▾</span></button>
  <div class="sb-tabs" id="sb-lvs" hidden>${HOME_PICK_LV.map(([L, zh, , en]) => `<button type="button" data-lv="${L}" aria-pressed="false"><b>${L}</b> ${sbTx(zh, en)}</button>`).join("")}</div></div>`,
    `<a class="sb-h sb-home" data-nav="home" data-k="home" data-p="${NAV.home.own}" href="${SITE_PATH}">${sbIco("home")}${sbTx("首页", "Home")}</a>`,
    // 我的: the reader's own things, right under Home (the owner, 12-18: first, and called 我的, not 个人复习)
    sbHead("review", "我的", "Mine"),
    ...NAV.mine.map((r) => sbRow("mine", r)));
  tools.push(`<a class="sb-link" data-nav="tools" data-k="speak" data-p="ai-japanese-speaking-prompts speak" href="${SITE_PATH}ai-japanese-speaking-prompts/">${sbTx("口语", "Speaking")}<i class="sb-tag">${sbTx("开发中", "Soon")}</i></a>`);
  // The browser extension, once it is in the store (owner, 2026-12-21: beside 口语 and the board)
  tools.push(`<a class="sb-link" data-nav="tools" data-k="anki" data-p="anki" href="${SITE_PATH}anki/">${sbTx("Anki 卡组", "Anki decks")}</a>`);
  if (APP_LIVE) tools.push(`<a class="sb-link" data-nav="tools" data-k="app" data-p="app" href="${SITE_PATH}app/">${sbT("应用", "App")}</a>`);
  if (EXT_STORE_URL) tools.push(`<a class="sb-link" data-nav="tools" data-k="ext" data-p="extension welcome" href="${SITE_PATH}extension/">${sbTx("浏览器插件", "Browser extension")}</a>`);
  sidebarHtml.push(
    // 口语陪练: a row beside 专项练习, only for accounts that may use it (the owner, 2026-12-25). It waits in a template;
    // the sidebar script puts it in when the account's list (jp_acct.x, sync.js) names speaking, and takes 口语（开发中） away.
    `<template id="sb-talk"><a class="sb-h sb-top" data-nav="speak" data-k="talk" data-p="speak" href="${SITE_PATH}speak/">${sbIco("talk")}${sbTx("口语陪练", "Speaking practice")}</a></template>`,
    ...GUIDE_GROUPS.filter((g) => g.id === "exam").map((g) => `<a class="sb-h sb-top" data-nav="guide" data-k="g-${g.id}" data-p="${g.pages.map((p) => p[0]).join(" ")}" href="${SITE_PATH}guides/#${g.id}">${sbIco("exam")}${sbTx(g.zh, g.en)}</a>`),
    // 讨论区: a row of its own after the study rows (aileen, 2026-12-19: out of the header, into the
    // sidebar's secondary part). Inside the folded 学习工具 it would be the board's only way in and unseen.
    `<a class="sb-h sb-top" data-nav="discuss" data-k="discuss" data-p="discuss" href="${SITE_PATH}discuss/">${sbIco("discuss")}${sbTx("讨论区", "Discussion")}</a>`,
    `<button type="button" class="sb-h sb-tb" aria-expanded="false" aria-controls="sb-tools">${sbIco("tools")}${sbTx("学习工具", "Guides and tools")}<span class="nav-caret" aria-hidden="true">▸</span></button>
  <div id="sb-tools" hidden>
  ${tools.join("\n  ")}
  </div>`);
  const sidebarMarkupHtml = `${mobileBarHtml}
<nav id="sidebar" class="collapsed" data-ab-nav="1">
  <div class="nav-tools">
    <button id="menu-toggle" type="button" class="nav-tool-btn" aria-label="显示/收起侧栏 / Toggle sidebar" title="显示/收起侧栏 / Toggle sidebar">${ICON_SIDEBAR}</button>
    <div class="nav-header"><a data-nav="logo" href="${SITE_PATH}"><span class="seal-mark" aria-hidden="true" lang="ja">合格</span><span>jpnotes<span class="logo-tld">.dev</span></span></a></div>
    <button id="search-btn" type="button" class="nav-tool-btn nav-tool-extra" aria-label="搜索 / Search" title="搜索 / Search ( / )">${ICON_SEARCH}</button>
    <button id="ai-btn" type="button" class="nav-tool-btn nav-tool-extra nav-tool-ai" aria-label="问 AI / Ask AI" title="问 AI / Ask AI">${ICON_CHAT}</button>
    <button id="settings-btn" type="button" class="nav-tool-btn nav-tool-extra" aria-label="账号与设置 / Account & settings" title="账号与设置 / Account & settings">${ICON_USER}</button>
  </div>
  <div class="nav-scroll">
  ${sidebarHtml.join("\n  ")}
  </div>
</nav>
<script>
// Shared sidebar behaviour (runs on every page): level accordion, active-item
// highlight + auto-scroll, and the menu toggle.
(function() {
  var sidebar = document.getElementById('sidebar');
  if (!sidebar) return;

  // Initial state: expanded on wide screens (>=1100px), the home page included
  // (since 2026-12-17: the links at the top of pages went into the sidebar);
  // collapsed on narrower screens. A manual toggle is remembered across pages. HTML ships collapsed, so this only ever opens.
  try {
    var sbPref = localStorage.getItem('sb');          // '1' = collapsed, '0' = open
    // Phones (<=768px, where it overlays the page) always start closed.
    var startCollapsed = window.innerWidth <= 768 || (sbPref === null
      ? window.innerWidth < 1100
      : sbPref === '1');
    // Open it without the width animation: animating on load re-wraps every
    // item as the sidebar grows, which counts as layout shift (CLS).
    if (!startCollapsed) {
      sidebar.style.transition = 'none';
      requestAnimationFrame(function () { requestAnimationFrame(function () { sidebar.style.transition = ''; }); });
    }
    sidebar.classList.toggle('collapsed', startCollapsed);
    document.body.classList.toggle('sidebar-collapsed', startCollapsed);
  } catch (e) {}

  // 口语陪练, for invited accounts: from the first paint when the list is known, else when it arrives.
  function talkRow() {
    var x = null, tp = document.getElementById('sb-talk'), old = sidebar.querySelector('[data-k="speak"]');
    try { var a = JSON.parse(localStorage.getItem('jp_acct')) || {}; x = a.token && a.x && a.x.l; } catch (e) {}
    if (!tp || !x || x.indexOf('speak') < 0) return;
    tp.parentNode.replaceChild(tp.content.cloneNode(true), tp);
    if (old) old.remove();
  }
  talkRow();
  document.addEventListener('jp-extras', talkRow);

  var wraps = sidebar.querySelectorAll('.nav-group-wrap');
  var path = location.pathname.replace(/\\/$/, '');
  var slug = path.split('/').pop();

  // A level's own page (n3-reading, n3-vocabulary-list, jlpt-n3-past-exam-grammar …).
  var pl = (path.match(/\\/(?:jlpt-)?n([1-5])-/) || [])[1], curLv = pl ? 'N' + pl : null;
  // The current row (nav-config.js): always one, named by what the page is — or, on a practice page, by what the
  // set was opened from. A row of every level (the kana chart, the hubs) is lit in each level's list.
  var NAV = ${JSON.stringify({ from: NAV.from, hash: NAV.hash, lessons: NAV.learn.find((r) => r.lessons).k })};
  var rows = [].slice.call(sidebar.querySelectorAll('[data-k]'));
  var segs = path.split('/').filter(function (x) { return x && x !== 'zh'; }).reverse();   // the page itself first, then what it is in (/discuss/t/12/)
  function rowOf(id) { return rows.filter(function (r) { return (' ' + (r.getAttribute('data-p') || '') + ' ').indexOf(' ' + id + ' ') >= 0; })[0] || null; }
  var item = null;
  segs.some(function (id) { item = rowOf(id) || sidebar.querySelector('a[data-target="' + id + '"]'); return !!item; });
  function pageKey() {
    if (item && item.hasAttribute('data-k')) return item.getAttribute('data-k');
    if (/^lesson\\d+$/.test(slug)) return NAV.lessons;
    return !segs.length ? 'home' : '';
  }
  // Before quiz.js has run: what the address asks for (#start=… takes up the page's own set, so its own row).
  function hashFrom() {
    if (!curLv || !/^n[1-5]-(practice|vocabulary|grammar|listening|reading|words|cards)$/.test(slug)) return '';
    var h = location.hash;
    for (var i = 0; i < NAV.hash.length; i++) if (new RegExp(NAV.hash[i][0]).test(h)) return NAV.hash[i][1];
    return '';
  }
  function mark(from) {
    var k = NAV.from[from] || pageKey();
    rows.forEach(function (r) { r.classList.toggle(r.classList.contains('sb-link') ? 'active' : 'on', r.getAttribute('data-k') === k); });
  }
  if (item && !item.hasAttribute('data-k')) item.classList.add('active');
  mark(document.body.getAttribute('data-qfrom') || hashFrom());
  document.addEventListener('jp-qfrom', function () { mark(document.body.getAttribute('data-qfrom') || ''); });
  // The kana chart is a row of every level: its page keeps the level the reader has picked.
  // Lesson pages (aileen, 2026-12-20): the sidebar is the site's navigation only — no list of the lessons
  // and no grammar points under 语法学习; that row is lit. The lesson's contents are site/lesson-toc.js.
  var lsPage = !!(item && item.classList.contains('nav-item') && /^lesson(?!00)\\d+$/.test(item.getAttribute('data-target') || ''));
  function setExpanded(w, on) {
    w.classList.toggle('expanded', on);
    var btn = w.querySelector('.nav-group');
    if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  // Open the level of the page; else the group holding the active item; else
  // the level named in the URL (/N5/ or N5_grammar_list, both light 总览).
  var activeWrap = curLv ? sidebar.querySelector('.nav-group-wrap[data-level="' + curLv + '"]') : null;
  if (!activeWrap && item && slug !== 'lesson00') activeWrap = item.closest('.nav-group-wrap');
  if (!activeWrap) {
    var lvl = (path.match(/\\/(N[1-5])(?=\\b|\\/|_)/) || [])[1] || (slug && (slug.match(/^(N[1-5])/) || [])[1]);
    if (lvl) {
      activeWrap = sidebar.querySelector('.nav-group-wrap[data-level="' + lvl + '"]');
    }
  }
  // Which level's list shows: the page's own, else the one picked here before,
  // else the one last practised, else N5.
  var LV = /^N[1-5]$/, pageLv = activeWrap && activeWrap.getAttribute('data-level'), pick = null, lastLv = null;
  if (!LV.test(pageLv || '')) pageLv = null;
  try { pick = localStorage.getItem('jp_sb_lv'); lastLv = (JSON.parse(localStorage.getItem('jp_up') || 'null') || {}).lv; } catch (e) {}
  if (!LV.test(pick || '')) pick = null;
  var lvb = sidebar.querySelector('.sb-lvb'), lvs = document.getElementById('sb-lvs');
  // the phone bar's own level button and menu (they stand before the sidebar in the page); lvVia = picked there
  var mlvb = document.getElementById('m-lvb'), mlvs = document.getElementById('m-lvs'), lvVia = '';
  function openLv(on) { lvs.hidden = !on; lvb.setAttribute('aria-expanded', on ? 'true' : 'false'); }
  lvb.addEventListener('click', function () { openLv(lvs.hidden); });
  // Wide screens have a header across the page (CSS, from 769px): the level selector sits in it, after the
  // logo, and its list drops down; phones keep it at the top of the drawer. The node itself is moved, so
  // everything bound to it goes along.
  // (names of their own: this script uses lvl for the page's level further down)
  var lvBox = sidebar.querySelector('.sb-lvl'), lvHome = lvBox.parentNode, lvNext = lvBox.nextSibling, navTools = sidebar.querySelector('.nav-tools'), wideMq = window.matchMedia('(min-width: 769px)');
  function placeLv() {
    if (wideMq.matches) navTools.insertBefore(lvBox, navTools.querySelector('.nav-tool-extra')); else lvHome.insertBefore(lvBox, lvNext);
    openLv(false);
  }
  placeLv();
  if (wideMq.addEventListener) wideMq.addEventListener('change', placeLv); else if (wideMq.addListener) wideMq.addListener(placeLv);
  document.addEventListener('click', function (e) { if (!lvs.hidden && !(e.target.closest && e.target.closest('.sb-lvl'))) openLv(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lvs.hidden) { openLv(false); lvb.focus(); } });
  // Links on the page itself that lead to the picked level (a[data-lvgo]); a link of a given lesson or question has none.
  function lvLinks(lv) { document.querySelectorAll('a[data-lvgo]').forEach(function (a) { a.setAttribute('href', (/^\\/zh(\\/|$)/.test(path) ? '/zh/' : '/') + a.getAttribute('data-lvgo').replace('{l}', lv.toLowerCase())); }); }
  document.addEventListener('DOMContentLoaded', function () { lvLinks(window.jpLevel()); });
  function showLv(lv) {
    sidebar.querySelectorAll('.sb-panel').forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-level') === lv); });
    sidebar.querySelectorAll('.sb-tabs button').forEach(function (b) {
      var on = b.getAttribute('data-lv') === lv;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on) lvb.querySelector('b').innerHTML = b.innerHTML.replace(/<\\/?b>/g, '');
    });
    lvLinks(lv);
    if (mlvb) { mlvb.querySelector('b').textContent = lv; mlvs.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lv') === lv ? 'true' : 'false'); }); }
  }
  if (!LV.test(lastLv || '')) lastLv = null;
  // Where a pick in the level list leads: the same kind of page at that level; a lesson or a level overview →
  // that level's overview (its lessons). '' = stay: the page belongs to no level (the kana chart
  // too, which is in every level's list), or it is this level's already.
  function lvPage(lv) {
    if (lv === pageLv || slug === 'lesson00') return '';
    var n = lv.toLowerCase(), base = /^\\/zh(\\/|$)/.test(path) ? '/zh/' : '/', m = slug.match(/^(jlpt-)?n[1-5]-(.+)$/), sfx = m && (m[2] === 'kanji' && !/^N[45]$/.test(lv) ? 'words' : m[2]);
    if (m && ((m[1] && /^(key|past-exam)-grammar$/.test(sfx)) || (!m[1] && /^(practice|vocabulary|grammar|listening|reading|writing|mock-test|cards|words|kanji|vocabulary-list|grammar-audio|news|news-audio)$/.test(sfx)))) return base + (m[1] || '') + n + '-' + sfx + '/' + (m[2] === 'words' && window.jpWordView && window.jpWordView.list() ? '?tab=list' : '');
    if (/^N[1-5]_grammar_list$/.test(slug)) return base + lv + '_grammar_list/';
    return m || /^N[1-5]$/.test(slug) || /^lesson\\d+$/.test(slug) ? base + lv + '/' : '';
  }
  var curLevel = pageLv || pick || lastLv;
  window.jpLevel = function () { return curLevel || 'N5'; };   // for links a page draws later
  showLv(curLevel || 'N5');
  sidebar.addEventListener('click', function (e) {
    var b = e.target.closest('.sb-tabs button');
    if (!b) return;
    var lv = b.getAttribute('data-lv'), to = lvPage(lv), via = lvVia;
    // The page follows the level: its own page of the level picked. A timed mock test asks first (quiz.js).
    if (to) {
      openLv(false);
      var go = function () {
        try { localStorage.setItem('jp_sb_lv', lv); } catch (x) {}
        if (window.gaEvent) window.gaEvent('sb_level', { lv: lv, from: pageLv || '', via: via || 'head', go: 1 });
        location.href = to;
      };
      if (window.jpQuizLeave) window.jpQuizLeave(go); else go();
      return;
    }
    curLevel = lv; showLv(lv);
    try { localStorage.setItem('jp_sb_lv', lv); } catch (x) {}
    openLv(false); if (!lvVia) lvb.focus();
    // The home page's panel follows the level (home-dash.js).
    try { window.dispatchEvent(new CustomEvent('jp-lv')); } catch (x) {}
    if (window.gaEvent) window.gaEvent('sb_level', lvVia ? { lv: lv, from: pageLv || '', via: lvVia } : { lv: lv, from: pageLv || '' });
  });
  // A level picked on the page itself (the home page's 换一个级别) moves the sidebar too.
  function sameLv() { var v = null; try { v = localStorage.getItem('jp_sb_lv'); } catch (x) {} if (LV.test(v || '') && v !== curLevel && !pageLv) { curLevel = v; showLv(v); return true; } }
  window.addEventListener('jp-lv', sameLv);
  // back on a page the browser kept: the level may have been changed on the page in between
  window.addEventListener('pageshow', function (e) { if (e.persisted && sameLv()) try { window.dispatchEvent(new CustomEvent('jp-lv')); } catch (x) {} });
  // 学习工具: open on its own pages, else as this browser left it.
  var tb = sidebar.querySelector('.sb-tb'), tbox = document.getElementById('sb-tools');
  function openTools(on) { tbox.hidden = !on; tb.setAttribute('aria-expanded', on ? 'true' : 'false'); }
  var tOpen = !!(item && tbox.contains(item)) || slug === 'guides';
  try { tOpen = tOpen || localStorage.getItem('jp_sb_tools') === '1'; } catch (e) {}
  openTools(tOpen);
  tb.addEventListener('click', function () {
    var on = tbox.hidden; openTools(on);
    try { localStorage.setItem('jp_sb_tools', on ? '1' : '0'); } catch (e) {}
    if (window.gaEvent) window.gaEvent('sb_tools', { on: on ? 1 : 0 });
  });
  // The lessons open on a lesson page only; 专题 on its own pages.
  var tocOpen = false;
  try { tocOpen = localStorage.getItem('jp_sb_toc') === '1'; } catch (e) {}
  wraps.forEach(function(w){
    var here = w === activeWrap && (!pageLv || !!(item && w.contains(item))) && !lsPage;
    w.classList.toggle('here', here);
    // A lesson page shows the lesson being read and its grammar points under 语法; the whole list
    // opens on a tap and stays open in this browser (jp_sb_toc).
    setExpanded(w, here && tocOpen);
    if (here) { var gr = w.previousElementSibling; if (gr && gr.classList.contains('sb-k')) gr.classList.add('in'); }
  });
  wraps.forEach(function(w){
    var btn = w.querySelector('.nav-group');
    if (btn) btn.addEventListener('click', function(){
      var on = !w.classList.contains('expanded');
      setExpanded(w, on);
      try { localStorage.setItem('jp_sb_toc', on ? '1' : '0'); } catch (e) {}
      if (window.gaEvent) window.gaEvent('sb_toc_all', { on: on ? 1 : 0, lv: w.getAttribute('data-level') });
    });
  });

  // Menu toggle: expand/collapse sidebar + toolbar (same on desktop and mobile).
  var toggle = document.getElementById('menu-toggle');
  // On phones it works as a drawer: a backdrop that closes it, closed again
  // when a link is followed, no remembered state, and the back button closes
  // it (opening pushes a history entry).
  var phone = window.matchMedia ? matchMedia('(max-width: 768px)') : { matches: false };
  var backdrop = document.createElement('div');
  backdrop.id = 'sb-backdrop';
  document.body.appendChild(backdrop);
  function setOpen(open) {
    sidebar.classList.toggle('collapsed', !open);
    document.body.classList.toggle('sidebar-collapsed', !open);
    if (open && !sbSet) placeScroll();   // closed at load: placed when first opened
    document.documentElement.classList.toggle('sb-lock', open && phone.matches);
  }
  function closeDrawer() {
    if (history.state && history.state.sb) history.back();   // popstate closes it
    else setOpen(false);
  }
  if (toggle) toggle.addEventListener('click', function(){
    var collapse = !sidebar.classList.contains('collapsed');
    if (phone.matches) {
      if (collapse) return closeDrawer();
      setOpen(true);
      try { history.pushState({ sb: 1 }, ''); } catch (e) {}
      return;
    }
    setOpen(!collapse);
    try { localStorage.setItem('sb', collapse ? '1' : '0'); } catch (e) {}
    if (window.gaEvent) window.gaEvent('sb_toggle', { on: collapse ? 0 : 1, home: location.pathname === '${SITE_PATH}' ? 1 : 0 });
  });
  backdrop.addEventListener('click', closeDrawer);
  window.addEventListener('popstate', function () { if (phone.matches && !sidebar.classList.contains('collapsed')) setOpen(false); });
  window.addEventListener('pageshow', function (e) { if (e.persisted && phone.matches) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && phone.matches && !sidebar.classList.contains('collapsed')) closeDrawer(); });
  // Following a link: replace the drawer's history entry, so Back from the
  // next page goes straight to this one.
  sidebar.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (!a || !phone.matches || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    if (history.state && history.state.sb) { e.preventDefault(); location.replace(a.href); }
    else setOpen(false);
  });

  // Lesson → practice links: which one gets clicked (top / point / end).
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-ql]');
    if (a && window.gaEvent) window.gaEvent('quiz_link', { where: a.getAttribute('data-ql'), page: location.pathname });
  });
  // Lesson 今日练习: which exercise's answers get opened (sec = the A / B / C of
  // the heading above), to see whether readers do the static exercises.
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || d.tagName !== 'DETAILS' || !d.open || location.pathname.indexOf('/lesson') < 0) return;
    var s = d.querySelector('summary'), st = s ? s.textContent : '';
    if (st.indexOf('答案') < 0 && st.toLowerCase().indexOf('answer') < 0) return;
    var h = d.previousElementSibling;
    while (h && ['H2', 'H3', 'H4'].indexOf(h.tagName) < 0) h = h.previousElementSibling;
    var t = h ? h.textContent.trim() : '', sec = 'ABCDEFGH'.indexOf(t.charAt(0)) >= 0 && '.．'.indexOf(t.charAt(1)) >= 0 ? t.charAt(0) : '';
    if (window.gaEvent) window.gaEvent('lesson_answer_open', { sec: sec, page: location.pathname });
  }, true);

  // A skill's tabs wider than the screen (phones): bring the current one into view.
  document.addEventListener('DOMContentLoaded', function () {
    var t = document.querySelector('.sk-tabs'), c = t && t.querySelector('[aria-current]');
    if (c && t.scrollWidth > t.clientWidth) t.scrollLeft = c.offsetLeft - t.offsetLeft - (t.clientWidth - c.offsetWidth) / 2;
    if (!t || !t.hasAttribute('data-fade')) return;
    var fade = function () {
      t.classList.toggle('more-r', t.scrollLeft + t.clientWidth < t.scrollWidth - 4);
      t.classList.toggle('more-l', t.scrollLeft > 4);
    };
    t.addEventListener('scroll', fade, { passive: true }); window.addEventListener('resize', fade); fade();
  });

  // Sidebar closed: the logo shows only at the top of the page (CSS .pg-scrolled).
  var atTop = null, topMark = function () {
    var t = window.scrollY < 12;
    if (t !== atTop) { atTop = t; document.documentElement.classList.toggle('pg-scrolled', !t); }
  };
  window.addEventListener('scroll', topMark, { passive: true });
  topMark();

  // Phone top bar: where you are (links to the level overview), the tool
  // buttons, and it slides away while scrolling down.
  var mbar = document.getElementById('m-bar');
  if (mbar) {
    var mlogo = document.getElementById('m-logo'), head = sidebar.querySelector('.nav-header a');
    if (mlogo && head) mlogo.href = head.getAttribute('href');
    // The level: its own small menu. A pick goes through the sidebar's level button (state, the home panel,
    // counting), then the drawer opens on that level's pages — unless the page itself follows the level
    // (the returning reader's home), where the choice already shows.
    var openMlv = function (on) { mlvs.hidden = !on; mlvb.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    if (mlvb) {
      mlvb.addEventListener('click', function () { openMlv(mlvs.hidden); });
      mlvs.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-lv]'), to = b && sidebar.querySelector('.sb-tabs button[data-lv="' + b.getAttribute('data-lv') + '"]');
        if (!to) return;
        openMlv(false);
        var goes = !!lvPage(b.getAttribute('data-lv'));   // to that level's page: no drawer
        lvVia = 'mbar'; to.click(); lvVia = '';
        if (goes) return;
        var H = document.documentElement;
        if (!(H.classList.contains('has-dash') && H.hasAttribute('data-hlv')) && sidebar.classList.contains('collapsed') && toggle) {
          toggle.click();
          var sc = sidebar.querySelector('.nav-scroll'); if (sc) sc.scrollTop = 0;   // from its top: the level's name, then its pages
        }
      });
      document.addEventListener('click', function (e) { if (!mlvs.hidden && !(e.target.closest && e.target.closest('#m-lv'))) openMlv(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !mlvs.hidden) { openMlv(false); mlvb.focus(); } });
    }
    // 问 AI is in the open drawer's top row on phones: close the drawer first (its history entry), then open the panel.
    var aiB = document.getElementById('ai-btn');
    if (aiB) aiB.addEventListener('click', function (e) {
      if (!phone.matches || sidebar.classList.contains('collapsed')) return;
      e.stopImmediatePropagation();
      var go = function () { aiB.click(); };
      if (history.state && history.state.sb) { window.addEventListener('popstate', function once() { window.removeEventListener('popstate', once); setTimeout(go, 0); }); history.back(); }
      else { setOpen(false); go(); }
    }, true);
    mbar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]');
      if (!b) return;
      var m = b.getAttribute('data-m');
      if (m === 'share') { e.stopPropagation(); if (window.jpShare) window.jpShare({ src: 'mbar', anchor: b }); return; }
      var target = document.getElementById({ search: 'search-btn', settings: 'settings-btn' }[m]);
      if (target) target.click();
    });
    var lastY = window.scrollY;
    window.addEventListener('scroll', function () {
      var y = window.scrollY, dy = y - lastY;
      if (Math.abs(dy) < 6) return;
      lastY = y;
      var hide = phone.matches && dy > 0 && y > 120 && sidebar.classList.contains('collapsed') && !document.body.classList.contains('ai-open');
      if (hide && mlvs && !mlvs.hidden) openMlv(false);
      document.documentElement.classList.toggle('mbar-hidden', hide);
    }, { passive: true });
  }

  // The list stays where it was from page to page (this tab only, jp_sb_y); it moves only when the lit row is
  // out of sight, and then just far enough to show it (aileen, 2026-12-22). Saved while scrolling, not on
  // leaving: a page prepared ahead (prerender) reads it before this one is left.
  var sbScroll = sidebar.querySelector('.nav-scroll'), sbSet = false;
  function placeScroll() {
    if (!sbScroll || !sbScroll.clientHeight) return;
    var y = null, on = null, h = sbScroll.clientHeight;
    try { y = sessionStorage.getItem('jp_sb_y'); } catch (e) {}
    if (y !== null) sbScroll.scrollTop = +y || 0;
    sidebar.querySelectorAll('.sb-k.on, .sb-home.on, .sb-top.on, .sb-link.active').forEach(function (e) { if (!on && e.getClientRects().length) on = e; });
    if (on) {
      var t = on.getBoundingClientRect().top - sbScroll.getBoundingClientRect().top, b = t + on.offsetHeight;
      if (t < 8) sbScroll.scrollTop += t - 8; else if (b > h - 8) sbScroll.scrollTop += b - h + 8;
    }
    sbSet = true;
  }
  if (sbScroll) {
    placeScroll();
    sbScroll.addEventListener('scroll', function () { if (sbSet) try { sessionStorage.setItem('jp_sb_y', Math.round(sbScroll.scrollTop)); } catch (e) {} }, { passive: true });
  }
})();
${TTS_JS}
</script>
${SEARCH_JS}
${SETTINGS_SCRIPT}`;

  Object.assign(site, { sidebarMarkupHtml });
}

module.exports = { siteFooterHtml, run };
