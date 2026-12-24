const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { Marked } = require("marked");
const sharp = require("sharp");
const KuroshiroMod = require("kuroshiro");
const Kuroshiro = KuroshiroMod.default || KuroshiroMod;
const KuromojiMod = require("kuroshiro-analyzer-kuromoji");
const KuromojiAnalyzer = KuromojiMod.default || KuromojiMod;

// ─── Config ───
const GRAMMAR_DIRS = [
  { dir: "grammar/N5", label: "N5" },
  { dir: "grammar/N4", label: "N4" },
  { dir: "grammar/N3", label: "N3" },
  { dir: "grammar/N2", label: "N2" },
  { dir: "grammar/N1", label: "N1" },
  // Standalone topic pages (A vs B comparisons, exam guides). Served at the
  // site root like lessons (/wa-vs-ga/), with a hub at /guides/. Not a JLPT
  // level: build-anki.js only reads grammar/N*, so no flashcards come from here.
  { dir: "grammar/guides", label: "guides" },
];
// Display names for non-level groups (sidebar header, breadcrumb, hub page).
const GROUP_NAMES = { guides: { zh: "专题", en: "Guides" } };
// The browser extension's Chrome Web Store listing. Empty = not published yet: /extension/ is
// built but noindex, out of the sitemap and the footer, and says so instead of an install button.
// One line where a reader is already tapping words (owner, 2026-12-21): news pages and the level word pages.
// settings-modal.js shows it on desktop Chrome / Edge only, when the extension is not there, until closed.
const extHint = (where, zh, base) => !EXT_STORE_URL ? "" : `<p class="ext-hint" data-ext-hint="${where}" hidden>${zh
  ? `<span>在别的日语网站上也想这样点词查意思？</span><a href="${base}extension/">装上 jpnotes 浏览器插件（免费）</a>`
  : `<span>Want this on other Japanese sites too?</span><a href="${base}extension/">Get the free jpnotes browser extension</a>`}<button type="button" class="ext-hint-x" aria-label="${zh ? "不再显示" : "Don't show again"}">×</button></p>`;
const EXT_STORE_URL = "https://chromewebstore.google.com/detail/jpnotes-%E2%80%94-jlpt-hover-dict/bipgehdjloafaemgjnnlfakijddkbicd";
// The skills whose pages switch between each other with a row of tabs at their top (skillTabs()).
// 语法 and 单词 have a header of their own: moduleHead().
// {l} = n5, {L} = N5; a page's 4th item = the levels that have it. The sidebar's own rows: nav-config.js.
const SB_KINDS = [
  { href: "{l}-listening/", zh: "听力", en: "Listening", pages: [["{l}-listening/", "练习题", "Questions"], ["{l}-news-audio/", "新闻", "News"]] },
  { href: "{l}-reading/", zh: "阅读", en: "Reading", pages: [["{l}-reading/", "练习题", "Questions"], ["{l}-news/", "新闻", "News"]] },
];
// The 新闻 tab of 阅读 and 听力: our podcasts' texts (questions/articles/, import-articles.js), by the band
// they are written for. N3 and up read the all-Japanese show (news + talk + questions; owner, 2026-12-17).
// Not 每日新闻: that is the name of a newspaper (毎日新聞).
// NEWS_RATE: how fast a level's recording is played at what the page calls 1×. As recorded the easy stories run at 241 (N5) and 257 (N4) kana a
// minute and the all-Japanese show at 412: with these, about 300, 320, 370, 410 and 475
// (1.25 for N5: the owner's ear, 2026-12-17).
const NEWS_RATE = { n5: 1.25, n4: 1.25, n3: 0.9, n2: 1, n1: 1.15 };
const ARTICLE_LEVELS = { n5: "N5-N4", n4: "N4-N3", n3: "N3-N2", n2: "N3-N2", n1: "N3-N2" };
// The sidebar's rows, the pages that belong to each and how a shared practice page picks its row: nav-config.js.
// Order: the level on top, 首页, 我的, 系统学习, 专项练习, 考试信息, 讨论区, 学习工具. Settings are the account
// button at the top right. SB_KINDS stays the list behind the tabs at the top of a skill's pages.
const NAV = require("./nav-config");
const SB_ICO = {   // Lucide: house, book-open, dumbbell, refresh-cw, chart-column, calendar, wrench
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  learn: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  drill: '<path d="M6.5 6.5v11"/><path d="M17.5 6.5v11"/><path d="M3 9v6"/><path d="M21 9v6"/><path d="M6.5 12h11"/>',
  review: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  progress: '<path d="M6 20v-5"/><path d="M12 20V10"/><path d="M18 20V4"/>',
  exam: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  discuss: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',   // messages-square
};
const sbIco = (k) => `<svg class="sb-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SB_ICO[k]}</svg>`;
const sbTx = (zh, en) => `<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>`;
const sbHead = (k, zh, en) => `<div class="sb-h">${sbIco(k)}${sbTx(zh, en)}</div>`;
// One row (nav-config.js); L = null for the rows that belong to no level. data-k = the row, data-p = its pages.
function sbRow(nav, r, L) {
  const f = (t) => (L ? t.replace(/\{l\}/g, L.toLowerCase()).replace(/\{L\}/g, L) : t);
  const own = [r.href.includes("#") ? "" : f(r.href).slice(0, -1), f(r.own || "")].filter(Boolean).join(" ");
  return `<a class="sb-k" data-nav="${nav}" data-k="${r.k}" data-p="${own}" href="${SITE_PATH}${f(r.href)}">${sbTx(r.zh, r.en)}</a>`;
}
const sbFill = (t, L) => t.replace("{l}", L.toLowerCase()).replace("{L}", L);
const sbPages = (k, L) => (k.pages || []).filter((m) => !m[3] || m[3].includes(L)).map((m) => [sbFill(m[0], L).slice(0, -1), m[1], m[2]]);
// Our own speaking practice is not open yet (owner, 2026-12-16: "写成开发中"): a card at the top of
// the page the 口语 row leads to, and the row's `tag`. When it opens: point the row at /speak/, drop both.
const SPEAK_DEV = true;
function speakDev(id, lang, html) {
  if (!SPEAK_DEV || id !== "ai-japanese-speaking-prompts") return html;
  const card = `<aside class="sp-soon">${lang.code === "en" ? "<b>Our own AI speaking practice is in development</b> and not open yet. For now, use the prompts below." : "<b>本站的 AI 口语陪练正在开发中</b>，还没有开放。现在可以先用下面的提示词。"}</aside>`;
  const at = html.indexOf("</h1>", html.indexOf("<main"));
  if (at < 0) throw new Error("speakDev: no h1");
  // Mostly folded prompts to copy: a reading time says nothing here.
  html = html.replace(/ · ⏱ (?:阅读约 \d+ 分钟|\d+ min read)/g, "");
  return html.slice(0, at + 5) + "\n" + card + html.slice(at + 5);
}
// The tabs of a skill's pages, under the breadcrumb; the same links leave the page's flat link row.
function skillTabs(id, lang, html) {
  const L = "N" + ((id.match(/^(?:jlpt-)?n([1-5])-/i) || id.match(/^N([1-5])$/) || [])[1] || ""), en = lang.code === "en";
  const k = L.length === 2 && SB_KINDS.find((x) => sbPages(x, L).some((m) => m[0] === id));
  if (!k || sbPages(k, L).length < 2) return html;
  const pages = sbPages(k, L), base = SITE_PATH + lang.dir;
  const tabs = `<nav class="sk-tabs" aria-label="${L} ${en ? k.en : k.zh}">${pages.map((m) => `<a data-nav="tab" href="${base}${m[0]}/"${m[0] === id ? ' aria-current="page"' : ""}>${en ? m[2] : m[1]}</a>`).join("")}</nav>`;
  const at = html.indexOf("</nav>", html.indexOf('<nav class="breadcrumb"', html.indexOf("<main")));
  if (at < 0) throw new Error(`skillTabs: no breadcrumb on ${id}`);
  html = html.slice(0, at + 6) + "\n  " + tabs + html.slice(at + 6);
  return html.replace(/<p class="(?:quiz-nav|ov-quiz)">.*?<\/p>/s, (row) => pages.reduce((r, m) => r.replace(new RegExp(`<a [^>]*href="${base}${m[0]}/"[^>]*>.*?</a>\\s*`, "s"), ""), row));
}
// The one header of a module of 系统学习 (aileen, 2026-12-22): breadcrumb, module title with the way to its questions,
// tabs — the same on all its pages at every level (a level gets the tabs whose page is built). The page's own H1
// stays below it as the title of its content; its row of links to other pages moves to the end. The questions' own
// page (/n5-grammar/, /n5-vocabulary/) has no tabs, only a link back to the module.
// `flat` (语法学习; aileen, 2026-12-22: Phase 4.1): its tabs are one level, so the breadcrumb of all of them ends at the
// module — the current tab says the rest — and the first tab's page has the module's name as its H1.
const MODULES = [
  { tabs: () => NAV.grammarTabs, sub: NAV.grammarSub, flat: true, home: "{L}/", zh: "语法学习", en: "grammar", q: "{l}-grammar", qzh: "语法专项练习", qen: "Grammar questions" },
  { tabs: () => NAV.wordTabs, home: "", zh: "单词学习", en: "words", q: "{l}-vocabulary", qzh: "词汇专项练习", qen: "Vocabulary questions" },
];
const pageBuilt = (x, L) => /-grammar-audio$/.test(x) ? fs.existsSync(path.join(__dirname, "questions", "grammar-audio", `${L.toLowerCase()}.json`)) : /^N\d_grammar_list$/.test(x) ? fs.existsSync(path.join(__dirname, "grammar", L, `${x}.md`)) : /^jlpt-/.test(x) ? fs.existsSync(path.join(__dirname, "grammar", "guides", `${x}.md`)) : true;
const CHECKLIST_LANG = {};   // checklistPage(): the parts of a 语法清单 page that are attributes, per language
function moduleHead(id, lang, html) {
  if (CHECKLIST_LANG[id]) { const c = CHECKLIST_LANG[id][lang.code === "en" ? "en" : "zh"]; html = html.replace("<!--gx-tool-->", () => c.tool).replace("<!--gx-names-->", () => c.names); }
  const en = lang.code === "en", base = SITE_PATH + lang.dir;
  const L = "N" + ((id.match(/^(?:jlpt-)?n([1-5])-/) || id.match(/^N([1-5])(?:_grammar_list)?$/) || [])[1] || "");
  if (L.length !== 2) return html;
  const M = MODULES.find((m) => sbFill(m.q, L) === id || m.tabs().concat(m.sub || []).some((t) => sbFill(t.href, L).split("/")[0] === id));
  if (!M) return html;
  const tabs = M.tabs().filter((t) => !t.levels || t.levels.includes(L)).map((t) => ({ ...t, url: sbFill(t.href, L), id: sbFill(t.href, L).split("/")[0] }));
  const qid = sbFill(M.q, L), mod = en ? `${L} ${M.en}` : `${L} ${M.zh}`, home = `${base}${tabs[0].url}`;
  if (qid === id) return html.replace(/(<header class="quiz-head"><h1>.*?<\/h1><p>.*?<\/p>)/s, (m) => `${m}<p class="gh-back"><a data-nav="learn_link" href="${home}">${en ? `Learn ${L} ${M.en}` : `前往${M.zh}`} →</a></p>`);
  // a page in two views names both; WORD_VIEW_JS shows the one the address asks for
  const subs = (M.sub || []).map((x) => ({ ...x, id: sbFill(x.href, L).slice(0, -1), up: sbFill(x.under, L) })).filter((x) => pageBuilt(x.id, L));
  const sub = subs.find((x) => x.id === id);
  const mine = tabs.filter((t) => t.id === (sub ? sub.up.slice(0, -1) : id)), views = mine.length > 1, cur = mine[0], first = cur === tabs[0] && !views && !sub;
  const end = M.flat && !sub ? `<span class="breadcrumb-current">${mod}</span>` : "";
  const last = sub ? `${cur === tabs[0] ? "" : `<a href="${base}${sub.up}">${en ? cur.en : cur.zh}</a><span class="sep">/</span>`}<span class="breadcrumb-current">${en ? sub.en : sub.zh}</span>` : mine.map((t) => `<span class="breadcrumb-current"${views ? ` data-wv="${t.v}"` : ""}>${en ? t.en : t.zh}</span>`).join("");
  const head = `<nav class="breadcrumb" aria-label="breadcrumb">
    ${HOME_CRUMB(en)}<span class="sep">/</span><span>${en ? "Learn" : "系统学习"}</span><span class="sep">/</span>${end || `${first && M.home ? `<span>${mod}</span>` : `<a href="${home}">${mod}</a>`}<span class="sep">/</span>${last}`}
  </nav>
  <div class="gh">${id === L ? `<h1 class="gh-t">${mod}</h1>` : `<p class="gh-t">${mod}</p>`}<a class="gh-q" data-nav="drill_link" href="${base}${qid}/#home">${en ? M.qen : M.qzh} →</a></div>
  <nav class="sk-tabs gh-tabs"${M.flat ? " data-fade" : ""} aria-label="${mod}">${tabs.filter((t) => pageBuilt(t.id, L)).map((t) => `<a data-nav="tab"${views && t.v ? ` data-v="${t.v}"` : ""} href="${base}${t.url}"${t === cur ? ' aria-current="page"' : ""}>${en ? t.en : t.zh}</a>`).join("")}</nav>${views ? `<script>${WORD_VIEW_JS}</script>` : ""}${sub ? `
  <p class="gh-sub"><a data-nav="tab" href="${base}${sub.up}">← ${en ? sub.backEn : sub.backZh}</a></p>` : ""}`;
  const a = html.indexOf('<nav class="breadcrumb"', html.indexOf("<main")), b = html.indexOf("</nav>", a);
  if (a < 0) throw new Error(`moduleHead: no breadcrumb on ${id}`);
  html = html.slice(0, a) + head + html.slice(b + 6);
  html = html.replace('<main id="content"', `<main id="content" class="gram"`);
  // previous / next led to its neighbours among the guides
  html = html.replace(/\s*<nav class="prev-next[^>]*>.*?<\/nav>/gs, "");
  let row = "";
  html = html.replace(/\s*<p class="(?:quiz-nav|ov-quiz)">(.*?)<\/p>/s, (m, x) => { row = x; return ""; });
  if (row && !/^n\d-cards$/.test(id)) {   // 背语法 is two parts and nothing under them
    row = tabs.concat(subs.map((x) => ({ url: `${x.id}/` })), { url: `${qid}/` }).reduce((r, t) => r.replace(new RegExp(`<a [^>]*href="${base}${t.url.replace("?", "\\?")}"[^>]*>.*?</a>\\s*`, "s"), ""), row);
    const m = html.indexOf("<main"), at = Math.min(...['<div class="jp-nt', '<p class="q-by"', '<div id="quiz-feedback"', '<footer class="site-footer"'].map((x) => html.indexOf(x, m)).filter((x) => x > 0));
    html = html.slice(0, at) + `<nav class="gh-more" aria-label="${en ? `More for ${L}` : `${L} 其他内容`}"><p class="quiz-nav">${row}</p></nav>\n  ` + html.slice(at);
  }
  return html;
}
// The reader's own pages (我的; aileen, 2026-12-23: Phase 5.1): breadcrumb, title, the page's own action and one line about
// it, in the same column and type as the study modules. The name comes from nav-config.js, so sidebar, breadcrumb and
// title are one. `data-lvgo` = a link that follows the level picked (the sidebar's script fills it in).
const mineRow = (id) => NAV.mine.find((r) => r.href === `${id}/`);
const MINE_ACT = {
  "my-grammar": { lvgo: "{l}-cards/", href: "n5-cards/", zh: "去背语法", en: "Memorize grammar" },
  "my-notes": { href: "messages/", zh: "消息：别人的回复", en: "Messages: replies to you" },
  "wrong-questions": { id: "wq-go", zh: "错题重练", en: "Redo missed questions" },   // a button: quiz.js shows it once there is something to practise
};
function mineHead(id, lang, html) {
  if (id === "review") return html.replace('<main id="content"', '<main id="content" class="gram mine"');   // the review runs in the same column
  const r = mineRow(id);
  if (!r) return html;
  const en = lang.code === "en", x = MINE_ACT[id];
  const act = x && x.id ? `<button type="button" class="q-btn q-btn-primary" id="${x.id}" hidden>${en ? x.en : x.zh}</button>` : x ? `<a class="gh-q" data-nav="learn_link"${x.lvgo ? ` data-lvgo="${x.lvgo}"` : ""} href="${SITE_PATH}${lang.dir}${x.href}">${en ? x.en : x.zh} →</a>` : "";
  let n = 0;
  html = html.replace(/<header class="quiz-head"><h1>.*?<\/h1><p>(.*?)<\/p><p class="quiz-nav">.*?<\/p><\/header>/s, (m, lead) => { n++; return `<header class="quiz-head"><div class="gh"><h1 class="gh-t">${en ? r.en : r.zh}</h1>${act}</div>${lead ? `<p>${lead}</p>` : ""}</header>`; });
  if (n !== 1) throw new Error(`mineHead: no header on ${id}`);
  return html.replace('<main id="content"', '<main id="content" class="gram mine"');
}
// /n5-words/ has two views: 背单词 (the day's card and the session) and 单词表 (?tab=list; a group's address #u12 too).
// The tabs switch them in place, so a session under way stays as it is behind the list; the address, back / forward
// and a reload keep the view. site/word-list.js asks jpWordView which one is showing.
const WORD_VIEW_JS = `(function(){var H=document.documentElement,T=document.querySelectorAll('.gh-tabs a[data-v]');
function isList(){return /[?&]tab=list(&|$)/.test(location.search)||/^#u\\d+$/.test(location.hash)}
function show(){var v=isList()?'list':'study';H.classList.toggle('wv-list',v==='list');H.classList.toggle('wv-study',v==='study');[].forEach.call(T,function(a){if(a.getAttribute('data-v')===v){a.setAttribute('aria-current','page');var b=a.parentNode;if(a.offsetLeft+a.offsetWidth>b.scrollLeft+b.clientWidth||a.offsetLeft<b.scrollLeft)b.scrollLeft=a.offsetLeft-16}else a.removeAttribute('aria-current')})}
function go(v){if((v==='list')===isList())return;history.pushState(null,'',document.querySelector('.gh-tabs a[data-v="'+v+'"]').getAttribute('href'));show();if(window.scrollY>200)window.scrollTo(0,0)}
[].forEach.call(T,function(a){a.addEventListener('click',function(e){if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;e.preventDefault();go(a.getAttribute('data-v'))})});
window.addEventListener('popstate',show);window.addEventListener('hashchange',show);show();window.jpWordView={list:isList,go:go}})();`;
// On a lesson opened from 历年考点, 高频考点 or 语法清单 (any level: N2's points lead into N3 lessons): a line back to that
// page. It is the browser's own Back, so search, filters, open rows and the place on it return; steps made inside the
// lesson (its contents) are counted in history.state.lsd and skipped.
const LESSON_FROM_JS = `(function(){var m;try{var r=new URL(document.referrer);m=r.origin===location.origin&&r.pathname.match(/^\\/(?:zh\\/)?(?:jlpt-n([1-5])-(past-exam|key)-grammar|N([1-5])_grammar_list)\\/$/)}catch(e){}if(!m)return;
var zh=document.documentElement.getAttribute('data-force-lang')!=='en',L='N'+(m[1]||m[3]),k=m[2]==='past-exam'?'past':m[2]||'list',p=document.querySelector('.ls-from'),a=p.firstChild,d;
function at(n){var s=history.state||{};if(typeof s.lsd==='number'){d=s.lsd;return}var o={};for(var x in s)o[x]=s[x];o.lsd=d=n;try{history.replaceState(o,'')}catch(e){}}
at(0);window.addEventListener('hashchange',function(){at(d+1)});
a.href=r.pathname;a.textContent='← '+(zh?'返回 '+L+' '+{past:'历年考点',key:'高频考点',list:'语法清单'}[k]:'Back to '+L+' '+{past:'past-test points',key:'key points',list:'checklist'}[k]);a.setAttribute('data-s',a.textContent.replace(/^← (?:返回 N. |Back to N. )/,''));p.hidden=false;
a.addEventListener('click',function(e){if(window.gaEvent)window.gaEvent('lesson_back',{from:k,lv:L});if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button||history.length<d+2)return;e.preventDefault();history.go(-d-1)})})();`;
// The breadcrumb of every page (aileen, 2026-12-22), named and nested like the sidebar's rows (nav-config.js):
// 首页 / 系统学习 / N5 语法学习 / 第 2 课. A page that is a row ends in the row's name; one that belongs to a row
// (own, the lessons) stands under it with its own short name; a guide stands under its group. Other pages: 首页 / name.
// What stands in #quiz-app until its data is there: grey shapes the size of what comes (site/quiz.css .q-sk).
// A practice page shows a first visitor a question, everyone else its home: quiz.js's rule (firstQ), told by one line.
function quizSkeleton(attrs) {
  const mode = (attrs.match(/data-mode="([a-z]+)"/) || [])[1] || "practice", i = (c) => `<i class="${c}"></i>`;
  if (/data-past=/.test(attrs)) return "";
  const wrap = (k, x) => `<div class="q-sk q-sk-${k}" aria-hidden="true">${x}</div>`;
  if (mode === "cards") return wrap("cards", i("k-task") + i("k-h") + i("k-line") + i("k-bar") + i("k-line"));
  if (mode === "mock") return wrap("mock", i("k-set").repeat(3));
  if (mode === "wrong") return wrap("wrong", i("k-line") + i("k-wq").repeat(6));
  if (mode !== "practice") return "";
  return wrap("home", i("k-h") + i("k-day") + i("k-h") + `<div class="k-tiles">${i("k-tile").repeat(6)}</div>`) + wrap("q", i("k-line") + i("k-stem") + i("k-opt").repeat(4) + i("k-btn"));
}
const NAV_SEC = { mine: ["我的", "Mine"], learn: ["系统学习", "Learn"], drill: ["专项练习", "Practise"] };
const HOME_CRUMB = (en) => `<a href="${SITE_PATH}">${en ? "Home" : "首页"}</a>`;
function crumbs(id, lang, html) {
  const en = lang.code === "en", base = SITE_PATH + lang.dir, sep = '<span class="sep">/</span>', T = (r) => (en ? r.en : r.zh);
  const a = html.indexOf('<nav class="breadcrumb', html.indexOf("<main")), b = html.indexOf("</nav>", a);
  if (a < 0 || html.indexOf("<main") < 0) return html;
  const old = html.slice(a, b), last = old.slice(old.lastIndexOf('<span class="sep">') + 1).replace(/^.*?<\/span>/s, "").trim();
  const name = /^<span[^>]*>[\s\S]*<\/span>$/.test(last) ? last.replace(/^<span[^>]*>/, "").replace(/<\/span>$/, "") : last;
  const les = id.match(/^lesson(\d+)$/), L = les ? (old.match(/\/N([1-5])\//) || [])[1] : (id.match(/^(?:jlpt-)?n([1-5])-/) || id.match(/^N([1-5])(?:_|$)/) || [])[1];
  let parts = null;
  for (const [sec, rows] of [["mine", NAV.mine], ["learn", NAV.learn], ["drill", NAV.drill]]) for (const r of rows) {
    if (parts || r.href.includes("#")) continue;
    const f = (t) => (L ? sbFill(t, "N" + L) : t), main = f(r.href).slice(0, -1), lv = /\{l\}/i.test(r.href);
    const own = (r.own || "").split(" ").filter(Boolean).map(f).includes(id) || (r.lessons && les && id !== "lesson00");
    if (id !== main && !own) continue;
    const row = (lv && L ? `N${L} ` : "") + (en && lv && L ? T(r).replace(/^Learn (.)/, (m, c) => c).replace(/^./, (c) => c.toLowerCase()) : T(r));
    parts = [`<span>${NAV_SEC[sec][en ? 1 : 0]}</span>`];
    if (id === main) parts.push(`<span class="breadcrumb-current">${row}</span>`);
    else parts.push(lv && !L ? "" : `<a href="${base}${main}/">${row}</a>`, `<span class="breadcrumb-current">${les ? (en ? `Lesson ${+les[1]}` : `第 ${+les[1]} 课`) : name}</span>`);
  }
  const g = GUIDE_AT[id] && GUIDE_GROUPS.find((x) => x.id === GUIDE_AT[id].g);
  if (!parts && g) parts = [`<a href="${base}guides/#${g.id}">${T(g)}</a>`, `<span class="breadcrumb-current">${name}</span>`];
  if (!parts) parts = [`<span class="breadcrumb-current">${name}</span>`];
  return html.slice(0, a) + old.match(/^<nav[^>]*>/)[0] + `\n    ${[HOME_CRUMB(en), ...parts.filter(Boolean)].join(sep)}\n  ` + html.slice(b);
}
const groupName = (label, lang) => (GROUP_NAMES[label] ? GROUP_NAMES[label][lang] : label);
// The guides by purpose (guide-groups.js): page id → { g: group, zh, en, n: place in the order }.
const GUIDE_GROUPS = require("./guide-groups");
// /guides/ shows one group at a time (tabs; #exam, #tips …), and the sidebar row of that group is lit. Without the script every group shows.
const GUIDES_TABS_JS = `(function(){var T=document.querySelectorAll('#gd-tabs a'),S=document.querySelectorAll('.gd-sec');
function show(user){var id=location.hash.slice(1),ok=[].some.call(S,function(s){return s.getAttribute('data-g')===id});if(!ok)id=S[0].getAttribute('data-g');
[].forEach.call(S,function(s){s.hidden=s.getAttribute('data-g')!==id});
[].forEach.call(T,function(a){if(a.getAttribute('href')==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
[].forEach.call(document.querySelectorAll('#sidebar a[href*="guides/#"]'),function(a){a.classList.toggle(a.classList.contains('sb-top')?'on':'active',a.getAttribute('href').split('#')[1]===id)});
if(user)window.scrollTo(0,0)}
document.documentElement.classList.add('gd-on');show();window.addEventListener('hashchange',function(){show(true)});
document.addEventListener('DOMContentLoaded',function(){show()})})();`;
const GUIDE_LEVELS = ["N5", "N4", "N3", "N2", "N1"];
// A level's whole word list (/n3-words/, lib/word-list.js). false = built, linked from the sidebar and the
// vocabulary tabs, but noindex and out of the sitemap: set it once every word has a meaning of our own.
const { studyTiers } = require("./lib/word-list");
const WORDS_PUBLIC = false;
// On the live site since 2026-12-19 (the owner's OK after the blind review and the listening check
// of every clip). WORDS_LIVE=0 builds the site without them: no /{lv}-words/ page or data, the
// sidebar's 单词学习 row goes to the tested-word list, and /words/ has no line of
// level links.
const WORDS_LIVE = process.env.WORDS_LIVE !== "0";
if (!WORDS_LIVE) {
  NAV.wordTabs = NAV.wordTabs.filter((t) => !t.v);
  Object.assign(NAV.learn.find((r) => r.k === "word"), { href: "{l}-vocabulary-list/", own: "{l}-kanji" });
}
// Writing prompts (/n3-writing/, questions/writing/): false = built and in the sidebar, but noindex and out of the sitemap.
const WRITING_PUBLIC = false;
const GUIDE_AT = {};
for (const g of GUIDE_GROUPS) {
  for (const p of g.pages || GUIDE_LEVELS.flatMap((L) => g.levels.map((x) => [x[0].replace("{l}", L.toLowerCase()), `${L} ${x[1]}`, `${L}: ${x[2].toLowerCase()}`]))) {
    GUIDE_AT[p[0]] = { g: g.id, zh: p[1], en: p[2], n: Object.keys(GUIDE_AT).length };
  }
}
// Hand-written per-page <title>s (and optional descriptions) — see seo-titles.js.
const SEO_TITLES = require("./seo-titles");
const OUT = "dist/index.html";
const SITE = "https://jpnotes.dev/";
// Derived from SITE — change SITE in one place to migrate domains.
const SITE_PATH = new URL(SITE).pathname;             // "/japanese-grammar/" or "/"
const SITE_HOST = SITE.replace(/^https?:\/\//, "").replace(/\/$/, ""); // "ralphbupt.github.io/japanese-grammar" or "jpnotes.dev"
// IndexNow key — proves domain ownership to Bing/Yandex/etc. MUST stay stable
// (changing it breaks verification). Kept in sync with indexnow.mjs (CI ping).
const INDEXNOW_KEY = "b5c13368abbfcdaf25ed104808caeca9";

// Conservative CSS minifier for the inline stylesheet: drops comments and
// collapses whitespace around { } ; , — never touches ':' or '>' (descendant
// selectors like ".a :not(.b)" depend on that space).
// Site scripts are served minified (PageSpeed "minify JavaScript"). Only
// whitespace, local names and syntax are squeezed; top-level names stay, as
// pages and other scripts call them. ?v= hashes come from the sources.
function minifyDistScripts(dir) {
  const esbuild = require("esbuild");
  let before = 0, after = 0;
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".js"))) {
    const p = path.join(dir, f), src = fs.readFileSync(p, "utf-8");
    const out = esbuild.transformSync(src, { minify: true, charset: "utf8", legalComments: "none" }).code;
    before += Buffer.byteLength(src); after += Buffer.byteLength(out);
    fs.writeFileSync(p, out, "utf-8");
  }
  console.log(`  Minified dist/*.js: ${Math.round(before / 1024)} → ${Math.round(after / 1024)} KiB`);
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{};,])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

// Comments: giscus (GitHub Discussions) was removed on 2026-11-23 — 12 comments
// from 3 readers in three months, none from the page since 09-18 (it needs a
// GitHub login). Readers use the 💬 feedback box; the old threads stay in the
// repo's Discussions.

// AI tutor side panel (问 AI / Ask AI) — reader-supplied API key, browser
// calls the provider directly. Source lives in site/ai-assistant.{js,css};
// the build prepends the CSS to the JS (as an injected <style>), so its ~16 KB
// ships once in the cached script instead of inline on every page. Loaded
// with defer on lesson pages only (the panel needs an article.lesson).
const AI_JS_SRC = fs.readFileSync(path.join(__dirname, "site", "ai-assistant.js"), "utf-8");
const AI_CSS = fs.readFileSync(path.join(__dirname, "site", "ai-assistant.css"), "utf-8");
const AI_JS_BUNDLE = `(function(){var s=document.createElement('style');s.textContent=${JSON.stringify(minifyCss(AI_CSS))};document.head.appendChild(s);})();\n` + AI_JS_SRC;
const AI_JS_HASH = require("crypto").createHash("md5").update(AI_JS_BUNDLE).digest("hex").slice(0, 8);
const AI_SCRIPT = `<script src="${SITE_PATH}ai-assistant.js?v=${AI_JS_HASH}" defer></script>`;  // ?v= busts browser caches on every change
// What there is to review and which sets are unfinished: one count for the whole site, in front of every script that shows it.
const PLAN_JS_SRC = fs.readFileSync(path.join(__dirname, "site", "plan.js"), "utf-8");   // 学习计划, fetched by today.js openPlan()
const WORD_STATE_JS = fs.readFileSync(path.join(__dirname, "site", "word-state.js"), "utf-8").replace(/^\/\*[\s\S]*?\*\/\n/, "");   // window.jpWords, in front of every script that touches words
const TODAY_JS_SRC = WORD_STATE_JS + fs.readFileSync(path.join(__dirname, "site", "today.js"), "utf-8").replace("%%PLAN_JS%%", `${SITE_PATH}plan.js?v=${require("crypto").createHash("sha1").update(PLAN_JS_SRC).digest("hex").slice(0, 8)}`);
const QUIZ_JS_SRC = TODAY_JS_SRC + fs.readFileSync(path.join(__dirname, "site", "quiz.js"), "utf-8");
const QUIZ_JS_HASH = require("crypto").createHash("md5").update(QUIZ_JS_SRC).digest("hex").slice(0, 8);
const QUIZ_CSS = fs.readFileSync(path.join(__dirname, "site", "quiz.css"), "utf-8");
// Optional sign-in + progress sync, on every page
// (site/sync.js → api.jpnotes.dev, worker/src/account.js). The Google client id
// is public; the same value is in worker/wrangler.account.toml.
const SYNC_JS_SRC = fs.readFileSync(path.join(__dirname, "site", "sync.js"), "utf-8");
const SYNC_JS_HASH = require("crypto").createHash("md5").update(SYNC_JS_SRC).digest("hex").slice(0, 8);
const GOOGLE_CLIENT_ID = "128997752412-49bo0pmc3ncp8n5esbvcgdsr7ifsg3l3.apps.googleusercontent.com";
const ACCOUNT_API = "https://api.jpnotes.dev";
// Staging copy of the account Worker (worker/wrangler.account-staging.toml). Only a local
// build made with ACCT_STAGING=1 may talk to it (pages then use ?acct=staging); the live
// pages' CSP never lists it.
const ACCOUNT_API_STAGING = process.env.ACCT_STAGING === "1" ? " https://api-staging.jpnotes.dev" : "";
// The speaking page's voice connection when it goes through the account Worker (server-side metering):
// an https source does not cover wss in every browser, so the WebSocket addresses are listed too.
const ACCOUNT_WS = (ACCOUNT_API + ACCOUNT_API_STAGING).replace(/https:\/\//g, "wss://").replace(/^(?=\S)/, " ");
// Sign-in by emailed code (Resend, via the account Worker). Open to everyone since
// 2026-11-11; delivery to QQ / 163 mailboxes was not tested first, so watch
// account_code_sent against email sign-ins (account-report.sh).
const EMAIL_LOGIN = true;
const FEEDBACK_JS_SRC = fs.readFileSync(path.join(__dirname, "site", "feedback.js"), "utf-8");
const FEEDBACK_JS_HASH = require("crypto").createHash("md5").update(FEEDBACK_JS_SRC).digest("hex").slice(0, 8);
// Practice / mock test / flashcard pages; QUIZ_PUBLIC and QUIZ_LINKS are set in build-quiz.js.
const { buildQuiz, loadLevel: loadQuizLevel, LEVELS: QUIZ_LEVELS, TYPES: QUIZ_TYPES, MOCK: QUIZ_MOCK, QUIZ_PUBLIC, QUIZ_LINKS, AUDIO_REQUESTS: QUIZ_AUDIO_REQUESTS, ABOVE_LEVEL, aboveLevel, CK_IMG_DIR: QUIZ_CK_IMG_DIR } = require("./build-quiz");
const SETTINGS_JS_HASH = require("crypto").createHash("md5").update(fs.readFileSync(path.join(__dirname, "site", "settings-modal.js"))).digest("hex").slice(0, 8);
// With it, on every page: sign-in and progress sync (site/sync.js), which fills
// the account part of the settings dialog.
const SETTINGS_SCRIPT = `<script src="${SITE_PATH}settings-modal.js?v=${SETTINGS_JS_HASH}" defer></script><script src="${SITE_PATH}sync.js?v=${SYNC_JS_HASH}" data-gclient="${GOOGLE_CLIENT_ID}"${EMAIL_LOGIN ? ' data-email="1"' : ""} defer></script>`;
// Where pages fetch mp3s from: the R2 bucket behind audio.jpnotes.dev (uploaded
// by tools/audio-sync.py; keys mirror audio/). AUDIO_BASE=/audio builds a site
// that plays the local copies instead (rsync audio/ into dist/audio/ first),
// for audio that isn't uploaded yet.
const AUDIO_BASE = (process.env.AUDIO_BASE || "https://audio.jpnotes.dev").replace(/\/$/, "");
const AUDIO_ORIGIN = /^https?:/.test(AUDIO_BASE) ? " " + new URL(AUDIO_BASE).origin : "";
// Experiments: a small script from ab.jpnotes.dev (its source is not in this
// repo). It may register hooks (window.jpQuizHooks) and reports its groups to
// GA (window.jpAB.up()). Loaded deferred, before quiz.js; if it fails to load,
// every page works as without it. AB_SRC= (empty) builds without it,
// AB_SRC=http://localhost:8767/ab.js tests a local copy.
// ?v= only to step past copies browsers cached before 2026-11-16 18:30, when the zone
// stretched ab.js's cache to 4 h; the Worker ignores the query.
const AB_SRC = process.env.AB_SRC !== undefined ? process.env.AB_SRC : "https://ab.jpnotes.dev/ab.js?v=2";
const AB_ORIGIN = AB_SRC ? " " + new URL(AB_SRC).origin : "";
const AB_LOADER = AB_SRC ? `<script src="${AB_SRC}" defer></script>` : "";
// Notes under grammar points and practice questions: a script from
// notes.jpnotes.dev (its source is not in this repo either). Lesson pages give
// it the "已掌握" buttons to hang a block under, practice pages an empty
// <div class="jp-nt" data-nt="q:<id>"> in each explanation (site/quiz.js).
// NOTES_SRC= (empty) builds without it; ?notes=local on a page talks to wrangler dev.
const NOTES_SRC = process.env.NOTES_SRC !== undefined ? process.env.NOTES_SRC : "https://notes.jpnotes.dev/notes.js?v=32";
// Comments (2026-11-26): the end-of-page 反馈 box became 评论 — the page's
// discussion (notes.js, p:<page id>), whose composer sends privately to the
// site owner by default (feedback.js, no sign-in) or publicly when ticked.
// Personal pages keep the private box only; a guide whose markdown already
// holds its discussion keeps that one. id="discuss" is where /discuss/ links.
// Affiliate (2026-11-26): the italki tutor card at the end of lessons and
// guides, both languages (localizePage keeps one). Same card as quiz.js's
// affCard(); PR-labelled, rel="sponsored"; aff_show / aff_click from settings-modal.js.
const AFF_ITALKI = "https://www.italki.com/affshare?ref=af34594643";
const affLessonCard = () => `<aside class="aff" data-aff-card="lesson"><div class="lang-zh"><p class="aff-h"><span class="aff-pr">PR</span>首单返 10 美元课时积分</p><p>在 italki 上可以按价格和时间挑日语老师，一对一练口语、用这一课的语法造句、陪你备考。可以先上一节便宜的体验课。</p><p class="aff-offer">新用户经这个链接注册，第一次购课后 48 小时内会收到 10 美元的 italki 课时积分。</p><p><a class="aff-btn" href="${AFF_ITALKI}" target="_blank" rel="sponsored noopener" data-aff="italki" data-where="lesson">看看 italki 上的日语老师 →</a></p><p class="aff-note">广告：通过这个链接购课，本站会得到一笔佣金。</p></div><div class="lang-en"><p class="aff-h"><span class="aff-pr">PR</span>$10 lesson credit on your first purchase</p><p>On italki you can pick a Japanese tutor by price and schedule for one-on-one speaking practice, sentences with this lesson's grammar, or exam prep — start with a cheap trial lesson.</p><p class="aff-offer">New to italki? Sign up through this link and you get $10 in italki credit within 48 hours of your first purchase.</p><p><a class="aff-btn" href="${AFF_ITALKI}" target="_blank" rel="sponsored noopener" data-aff="italki" data-where="lesson">Browse Japanese tutors on italki →</a></p><p class="aff-note">Ad: if you book through this link, jpnotes earns a commission.</p></div></aside>`;
// "Study on the go" links (2026-11-30): the level's grammar audio and vocabulary
// list pages, under a lesson (listenLine) and on a finished practice set (quiz.js
// reads #quiz-app data-listen). A vocabulary page exists per language only once its
// track is made (questions/vocab-list/{lv}.json "tracks"). GA listen_link {el, to}.
// "news" = the level has news stories: a finished set with reading or listening in it links them.
const listenPages = (level) => {
  const lv = String(level || "").toLowerCase();
  if (!/^n[1-5]$/.test(lv)) return { ga: false, vl: [] };
  let vl = [];
  try { vl = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, "questions", "vocab-list", `${lv}.json`), "utf-8")).tracks || {}); } catch (e) {}
  return { ga: fs.existsSync(path.join(__dirname, "questions", "grammar-audio", `${lv}.json`)), vl };
};
const listenAttr = (level) => { const p = listenPages(level), lv = String(level || "").toLowerCase(); return [p.ga && "ga", ARTICLE_LEVELS[lv] && fs.existsSync(path.join(__dirname, "questions", "articles")) && "news", ...p.vl.filter((l) => l !== "ja").map((l) => "vl-" + l)].filter(Boolean).join(" "); };
const listenLine = (level) => {
  const p = listenPages(level), lv = String(level || "").toLowerCase();
  const side = (lang) => [
    p.ga && `<a href="${SITE_PATH}${lv}-grammar-audio/" data-listen="ga" data-where="lesson">${lang === "zh" ? `${level} 语法听读` : `${level} grammar audio`}</a>`,
    p.vl.includes(lang) && `<a href="${SITE_PATH}${lv}-vocabulary-list/" data-listen="vl" data-where="lesson">${lang === "zh" ? `${level} 词汇听读（真题考过的词）` : `${level} vocabulary audio (words the real tests used)`}</a>`,
  ].filter(Boolean).join(" · ");
  const zh = side("zh"), en = side("en");
  return zh || en ? `<p class="listen-line">${zh ? `<span class="lang-zh">🎧 通勤、走路时也能学：${zh}</span>` : ""}${en ? `<span class="lang-en">🎧 Study on the go: ${en}</span>` : ""}</p>` : "";
};
const NO_COMMENTS = new Set(["discuss", "my-notes", "my-grammar", "words", "review", "wrong-questions", "progress", "past", "speak", "survey", "messages", "extension/welcome"]);
const commentBox = (id, kind, has) => NOTES_SRC && !has && /^[a-z0-9][a-z0-9-]{1,60}$/.test(id) ? `<div class="jp-nt jp-nt-page jp-nt-cm" id="discuss" data-nt="p:${id}" data-fb="${kind}"></div>` : "";
const NOTES_ORIGIN = NOTES_SRC ? " " + new URL(NOTES_SRC).origin : "";
const NOTES_LOADER = NOTES_SRC ? `<script src="${NOTES_SRC}" defer></script>` : "";
// Content-Security-Policy connect-src allowlist: the browser itself refuses
// fetch/XHR/beacon to any origin not listed here, even if a script on the page
// were compromised. The AI host is parsed from site/ai-assistant.js (only the
// site's own relay since the own-key providers were removed, 2026-11-10);
// localhost/127.0.0.1 on any port covers the local relay and account worker.
// cloudflareinsights.com: Cloudflare Web Analytics, which the zone injects into
// every page (static.cloudflareinsights.com beacon script, allowed in script-src).
const AI_PROVIDER_HOSTS = [...new Set(
  [...AI_JS_SRC.matchAll(/(?:base|altBase): '(https?:\/\/[^'/]+)/g)]
    .map(m => m[1]).filter(h => !/localhost|127\.0\.0\.1/.test(h))
)];
const ADSENSE_PUB = "ca-pub-8454405576477743";
// The rest of the policy: scripts, styles, images, audio, frames only from
// this site (comments via giscus removed 2026-11-23); no plugins, no <base> or form tricks.
// Inline scripts stay allowed — the pages are built with many of them — but a
// script or image from any other host is refused, so an injected tag can't
// load code or leak data (an <img> beacon) elsewhere.
// Preply's official banner (settings-modal.js) loads from Impact: the image, its view pixel and the pixel's redirect.
const AFF_IMG_HOSTS = " https://a.impactradius-go.com https://imp.pxf.io https://preply.sjv.io";
const CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/client https://static.cloudflareinsights.com${AB_ORIGIN}${NOTES_ORIGIN}; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: blob:${AFF_IMG_HOSTS}; media-src 'self' blob:${AUDIO_ORIGIN}; font-src 'self' data:; frame-src https://accounts.google.com/gsi/; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; connect-src 'self' ${ACCOUNT_API}${ACCOUNT_API_STAGING}${ACCOUNT_WS}${AB_ORIGIN}${NOTES_ORIGIN} https://cloudflareinsights.com https://accounts.google.com/gsi/ https://*.google-analytics.com https://*.analytics.google.com ${AI_PROVIDER_HOSTS.join(" ")}${AUDIO_ORIGIN} wss://generativelanguage.googleapis.com http://localhost:* https://localhost:* http://127.0.0.1:* https://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*">` +
  // Google AdSense site verification (applied 2026-11-18). Only this tag: no
  // ad script is loaded, so the CSP above stays as it is. dist/ads.txt names
  // the same publisher.
  `\n<meta name="google-adsense-account" content="${ADSENSE_PUB}">` +
  // Impact (Preply's affiliate network) site verification, 2026-11-26.
  `\n<meta name="impact-site-verification" value="14490140-b467-4166-8ba6-2526a16e30d6">`;
// Copies of the site (someone rebuilding the repo on their own domain): the
// host is checked against jpnotes.dev itself — not SITE, which a copy changes —
// and a copy gets a banner pointing to the original, a canonical link back to
// it and noindex. Local and LAN previews are left alone.
const CLONE_GUARD = `<script>(function(){var h=location.hostname;if(/(^|\\.)jpnotes\\.dev$/.test(h)||/^(localhost|127\\.0\\.0\\.1|\\[::1\\]|10\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[01])\\.)|\\.(local|localhost|test)$/.test(h)||location.protocol==='file:')return;var u='https://jpnotes.dev'+location.pathname;var c=document.querySelector('link[rel=canonical]');if(c)c.href=u;else{c=document.createElement('link');c.rel='canonical';c.href=u;document.head.appendChild(c);}var r=document.createElement('meta');r.name='robots';r.content='noindex';document.head.appendChild(r);document.addEventListener('DOMContentLoaded',function(){var zh=/^\\/zh\\//.test(location.pathname),d=document.createElement('div');d.setAttribute('style','position:sticky;top:0;z-index:9999;padding:.55rem 1rem;background:#e94560;color:#fff;font:14px/1.5 sans-serif;text-align:center');d.innerHTML=(zh?'这是 jpnotes.dev 的副本，内容可能已过时。最新版：':'This is a copy of jpnotes.dev and may be out of date. The original: ')+'<a style="color:#fff;font-weight:700" href="'+u+'">jpnotes.dev'+location.pathname+'</a>';document.body.insertBefore(d,document.body.firstChild);});})();</script>`;

// Theme init script — runs synchronously in <head> before CSS evaluates,
// so the saved theme class is on <html> before paint (no flash of wrong theme).
// Default (no class) follows @media (prefers-color-scheme: dark).
const THEME_INIT_SCRIPT = `<script>
(function() {
  try {
    // 'light' is the paper theme; white and sepia are light themes with a tone.
    var t = localStorage.getItem('theme'), c = document.documentElement.classList;
    if (t === 'dark') c.add('theme-dark');
    else if (t === 'light' || t === 'white' || t === 'sepia' || t === 'blue') c.add('theme-light');
    if (t === 'white' || t === 'sepia' || t === 'blue') c.add('tone-' + t);
  } catch (e) {}
  // Experiments (ab.jpnotes.dev) that change the look keep their classes and
  // CSS in jp_ab_early, put on here before the first paint. "pending" hides
  // what the experiment script will still rebuild, for at most 1.5 s.
  try {
    var x = JSON.parse(localStorage.getItem('jp_ab_early') || 'null'), h = document.documentElement;
    if (x && x.cls) {
      h.className += ' ' + x.cls;
      if (x.css) { var st = document.createElement('style'); st.id = 'ab-early'; st.textContent = x.css; document.head.appendChild(st); }
      if (x.wait) { h.classList.add('ab-pending'); setTimeout(function() { h.classList.remove('ab-pending'); }, 1500); }
    }
  } catch (e) {}
})();
</script>`;

// Theme toggle button + click handler. Three-state cycle:
// auto (no class, follows system) → dark → light → auto.
const THEME_TOGGLE_HTML = `<div id="theme-toggle"><button id="theme-btn" aria-label="切换主题 / Toggle theme">🌓</button></div>`;
const THEME_TOGGLE_JS = `(function(){
  var btn = document.getElementById('theme-btn');
  if (!btn) return;
  var html = document.documentElement;
  function current() {
    if (html.classList.contains('theme-dark')) return 'dark';
    if (html.classList.contains('theme-light')) return 'light';
    return 'auto';
  }
  function paintIcon() {
    var c = current();
    btn.textContent = c === 'dark' ? '🌙' : c === 'light' ? '☀️' : '🌓';
    btn.title = c === 'dark' ? '当前: 深色 (点击切浅色)' : c === 'light' ? '当前: 浅色 (点击切自动)' : '当前: 跟随系统 (点击切深色)';
  }
  paintIcon();
  btn.addEventListener('click', function() {
    var next = { auto: 'dark', dark: 'light', light: 'auto' }[current()];
    html.classList.remove('theme-dark', 'theme-light');
    if (next === 'dark') html.classList.add('theme-dark');
    else if (next === 'light') html.classList.add('theme-light');
    try {
      if (next === 'auto') localStorage.removeItem('theme');
      else localStorage.setItem('theme', next);
    } catch (e) {}
    paintIcon();
    if (window.gaEvent) window.gaEvent('theme_toggle', { to: next });
  });
})();`;

// Language preference (zh/en) — applies the saved isEn pref and wires the
// EN/中 toggle button. Shared by lesson, level-overview and about pages so a
// language choice persists across every page. Stores under the same
// 'jp_grammar_prefs' key the homepage SPA uses.
const LANG_PREF_JS = `(function(){
  var langBtn = document.getElementById('lang-btn');
  var STORE_KEY = 'jp_grammar_prefs';
  function loadPrefs() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch(e) { return {}; } }
  function savePrefs(patch) { var p = loadPrefs(); for (var k in patch) p[k] = patch[k]; p.uiT = Date.now(); localStorage.setItem(STORE_KEY, JSON.stringify(p)); if (window.jpSync) window.jpSync.changed(); }
  var prefs = loadPrefs();
  var isEn = ('isEn' in prefs) ? prefs.isEn : !/^zh/i.test(navigator.language || '');
  if (isEn) document.body.classList.add('lang-en');
  if (langBtn) {
    langBtn.textContent = isEn ? '中文' : 'EN';
    langBtn.addEventListener('click', function(){
      isEn = !isEn;
      document.body.classList.toggle('lang-en', isEn);
      langBtn.textContent = isEn ? '中文' : 'EN';
      savePrefs({ isEn: isEn });
      if (window.gaEvent) window.gaEvent('language_toggle', { to: isEn ? 'en' : 'zh' });
    });
  }
})();`;

// Apply saved furigana + language prefs without toggle UI (non-settings pages).
// Runs first thing in <body>: at the end it ran after first paint and the
// hidden language collapsed under the reader (home CLS 0.27).
const APP_PREFS_JS = `(function(){
  var STORE_KEY = 'jp_grammar_prefs';
  function loadPrefs() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch(e) { return {}; } }
  var prefs = loadPrefs();
  if (prefs.hideRuby) document.body.classList.add('hide-ruby');
  var forced = document.documentElement.getAttribute('data-force-lang');  // /zh/ pages
  // Nothing chosen yet and a browser that isn't Chinese: who comes here from a /zh/ page stays in Chinese,
  // on this page and the ones opened next (this tab only; LANG_REDIRECT_JS reads it too).
  function fromZh() { try { if (document.referrer.indexOf(location.origin + '/zh/') === 0) sessionStorage.setItem('jp_tab_zh', '1'); return sessionStorage.getItem('jp_tab_zh') === '1'; } catch(e) { return false; } }
  var isEn = forced ? forced === 'en' : ('isEn' in prefs) ? prefs.isEn : !/^zh/i.test(navigator.language || '') && !fromZh();
  if (isEn) document.body.classList.add('lang-en');
  // A page that carries both languages (the home page) says which one is showing: scripts that ask
  // the page's language (notes, the install card, the check-in picture) and browser extensions
  // read <html lang>, which the file gives as "en".
  if (!forced) document.documentElement.lang = isEn ? 'en' : 'zh-CN';
})();`;

// 继续第 N 课 beside 课程目录 on a level's lessons page (aileen, 2026-12-22: Phase 4.1): the lesson last read (jp_last_lesson,
// written by lesson pages; this browser only) at the point reached, the next one when it was read to its end; hidden
// when nothing was read at this level, or its last lesson is done.
const goOnHtml = (level, ids) => `<a class="gh-go" id="gh-go" data-nav="continue" data-ids="${ids.join(" ")}" href="${SITE_PATH}${level}/" hidden><span class="lang-zh">继续第 <span data-n></span> 课 →</span><span class="lang-en">Continue lesson <span data-n></span> →</span></a><script>(function(){
  var a = document.getElementById('gh-go'), ids = a.getAttribute('data-ids').split(' '), L;
  try { L = JSON.parse(localStorage.getItem('jp_last_lesson')); } catch (e) {}
  var i = L && L.lv === '${level}' ? ids.indexOf(L.id) : -1;
  if (i < 0) return;
  var to = L.done ? ids[i + 1] : L.id;
  if (!to) return;
  a.setAttribute('href', '${SITE_PATH}' + (document.documentElement.getAttribute('data-force-lang') === 'zh' ? 'zh/' : '') + to + '/' + (!L.done && L.h ? '#' + encodeURIComponent(L.h) : ''));
  [].forEach.call(a.querySelectorAll('[data-n]'), function (n) { n.textContent = parseInt(to.slice(6), 10); });
  a.hidden = false;
})();</script>`;
// Home page, first screen: a reader with no practice history gets one real
// question to answer in place (GA 2026-11: half of the new readers landing on
// the home page left without opening anything, while 41% of those landing on a
// practice page answered a question). One short grammar question per level,
// taken from the built bank so options and furigana match the practice page;
// filled in after buildQuiz() (HOME_TRY_SLOT → homeTryHtml()). Not recorded
// as progress. A reader with history keeps the example sentence, and
// 开始做题 takes them straight to their last level.
const HOME_TRY_SLOT = "<!--home-try-->";
// The returning reader's home (site/home-dash.js) with what is due (site/today.js), inline before
// the hero; progress-index.json's address is known only after the question banks are built.
const WORD_COUNT = {};   // N5: how many different words its study page (/n5-words/) has
const HOME_DASH_SLOT = "<!--home-dash-->";
const homeDashHtml = (ids) => `<section id="home-dash" hidden data-ids="${ids}" data-index="${SITE_PATH}quiz/grammar-index.json" data-words='${JSON.stringify(WORD_COUNT)}'></section><script>${(TODAY_JS_SRC + fs.readFileSync(path.join(__dirname, "site", "home-dash.js"), "utf-8")).replace(/^\/\*[\s\S]*?\*\/\n/gm, "")}</script>`;
// Lesson pages: which lesson, and how far, for 继续学习 on the home page (jp_last_lesson, this
// browser only; jp_lessons = the same, the last one of each level). Written when the page is left, after ten seconds on it.
const lessonSeenHtml = (l, next, ids) => {
  const one = (x) => ({ id: x.id, ti: { zh: x.jaTitle, en: EN_TITLES[x.id] || x.jaTitle } });
  return `<script>(function(L){
  var t0 = Date.now();
  function rec() {
    if (Date.now() - t0 < 1e4) return;
    var art = document.querySelector('article.lesson'), hs = art ? [].slice.call(art.querySelectorAll('h2.gp-head')) : [], k = 0;
    hs.forEach(function (h, i) { if (h.getBoundingClientRect().top < innerHeight * .6) k = i + 1; });
    // done = its end was reached (being at the last grammar point is not that). ds = the lessons of the level read to their end;
    // all = kept from the reader's first lesson here on, so a lesson not in it wasn't read.
    var end = art && art.getBoundingClientRect().bottom <= innerHeight + 60;
    L.t = Date.now(); L.k = k; L.n = hs.length; L.h = k ? hs[k - 1].id : ''; L.done = end ? 1 : 0;
    try {
      var last = JSON.parse(localStorage.getItem('jp_last_lesson')), M = JSON.parse(localStorage.getItem('jp_lessons')) || {}, P = M[L.lv] || (last && last.lv === L.lv ? last : null);
      L.ds = P ? P.ds || (P.done ? [P.id] : []) : []; if (end && L.ds.indexOf(L.id) < 0) L.ds.push(L.id);
      L.all = P ? P.all || 0 : 1;
      localStorage.setItem('jp_last_lesson', JSON.stringify(L)); M[L.lv] = L; localStorage.setItem('jp_lessons', JSON.stringify(M)); } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) rec(); });
  addEventListener('pagehide', rec);
})(${JSON.stringify({ ...one(l), lv: l.level, ls: ids, nx: next ? one(next) : null }).replace(/</g, "\\u003c")});</script>`;
};
const HOME_TRY_IDS = { N5: "n5-l08-007", N4: "n4-l31-016", N3: "n3-l58-023", N2: "n2-l59-001", N1: "n1-l83-011" };
// Home page, first screen: "Which level?" with a button per level straight
// into the day's tasks of that level, on the same page (B7, 2026-12-25; before: into its daily set. A/B `pick`, launched 2026-11-25; was drawn by
// ab.js after first paint, which moved the whole page: CLS 0.27).
const HOME_PICK_LV = [
  ["N5", "入门", "五十音、基础句型", "Beginner", "kana and basic sentences"],
  ["N4", "初级", "日常会话", "Elementary", "everyday conversation"],
  ["N3", "中级", "日常文章、生活场景", "Intermediate", "everyday texts"],
  ["N2", "中高级", "新闻、职场", "Upper-intermediate", "news and work"],
  ["N1", "高级", "论说文、抽象话题", "Advanced", "essays and abstract topics"],
];
const homePickHtml = () => {
  const B = (zh, en) => `<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>`;
  return `<div class="pick"><p class="pick-q">${B("今天学点什么？先选一个级别", "What’s on for today? Pick your level")}</p><div class="pick-lvs">` +
    HOME_PICK_LV.map((l) => `<a class="pick-lv" data-lv="${l[0]}" href="${l[0].toLowerCase()}-practice/#start=daily"><b>${l[0]}</b><span class="pick-n">${B(l[1], l[3])}</span><span class="pick-d">${B(l[2], l[4])}</span></a>`).join("") +
    `</div><p class="pick-more">${B(`背单词、背语法、做题都可以，不用注册，每天学多少自己定。还不确定？`, `Words, grammar or questions, no account needed, and you set how much a day. Not sure? `)}<a href="#home-try" class="pick-try">${B("先试一道", "Try one first")}</a> · <a href="lesson01/">${B("从第 1 课学语法", "Learn from lesson 1")}</a><br>${B("还不认识假名？", "Can't read kana yet? ")}<a href="lesson00/">${B("看五十音图，点一下听发音", "Open the kana chart and tap to hear each sound")}</a></p></div>`;
};
// Runs inline right after the buttons (before first paint): marks the level
// the reader practised last; clicks go to the /zh/ pages for Chinese readers.
const HOME_PICK_JS = `(function(){
  var box = document.currentScript.previousElementSibling;
  var S = null, last = null, lt = 0;
  try { S = JSON.parse(localStorage.getItem('jp_quiz_v1')); } catch (e) {}
  var A = (S && S.answers) || {};
  for (var id in A) { var a = A[id], x = a && a[a.length - 1], m = /^n([1-5])-/.exec(id); if (m && x && x.t > lt) { lt = x.t; last = 'N' + m[1]; } }
  var b = box.querySelector('.pick-lv[data-lv="' + last + '"]');
  if (b) { b.classList.add('pick-last'); b.insertAdjacentHTML('beforeend', '<span class="pick-tag"><span class="lang-zh">上次</span><span class="lang-en">Last time</span></span>'); }
  box.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    var en = document.body.classList.contains('lang-en');
    if (a.classList.contains('pick-lv')) {
      var lv = a.getAttribute('data-lv');
      try { localStorage.setItem('jp_home_lv', lv); } catch (x) {}
      if (window.gaEvent) window.gaEvent('home_pick', { level: lv });
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      // the day's tasks of that level, on this page (home-dash.js startHtml); without it, the level's questions
      e.preventDefault();
      try { localStorage.setItem('jp_start', lv); localStorage.setItem('jp_sb_lv', lv); } catch (x) { location.href = a.href; return; }
      dispatchEvent(new CustomEvent('jp-lv')); dispatchEvent(new CustomEvent('jp-start'));
    } else if (a.classList.contains('pick-try')) {
      var t = document.getElementById('home-try');
      if (t && !t.hidden) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    } else if (!en && a.getAttribute('href') === 'lesson01/') { e.preventDefault(); location.href = '/zh/lesson01/'; }
  });
})();`;
const HOME_TRY_JS = `(function(){
  var box = document.getElementById('home-try'), note = document.getElementById('hero-note'), go = document.getElementById('home-start');
  if (!box) return;
  // Also on the exam-guide pages (A/B tryq, 2026-12-13): data-base = site root of
  // the page's language, data-where = page id for GA, data-lv = the page's level,
  // data-ab = drawn only when ab.js calls window.jpTryShow().
  var base = box.getAttribute('data-base') || '', where = box.getAttribute('data-where') || 'home';
  var S = null, last = null, lt = 0;
  try { S = JSON.parse(localStorage.getItem('jp_quiz_v1')); } catch (e) {}
  var A = (S && S.answers) || {};
  for (var id in A) { var a = A[id], x = a && a[a.length - 1], m = /^n([1-5])-/.exec(id); if (m && x && x.t > lt) { lt = x.t; last = 'n' + m[1]; } }
  if (last) { if (go) go.href = last + '-practice/'; return; }
  var Q = JSON.parse(document.getElementById('home-try-data').textContent), lv = null, done = false;
  try { lv = localStorage.getItem('jp_home_lv'); } catch (e) {}
  if (!Q[lv]) lv = box.getAttribute('data-lv');
  if (!Q[lv]) lv = Q.N5 ? 'N5' : Object.keys(Q)[0];
  var b = function (zh, en) { return '<span class="lang-zh">' + zh + '</span><span class="lang-en">' + en + '</span>'; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ev = function (n, p) { try { if (window.gaEvent) window.gaEvent(n, p); } catch (e) {} };
  var lines = function (s) { return String(s).split('\\n').filter(function (l) { return l.trim(); }); };
  var why = function (q) {
    var z = lines(q.why.zh), e = lines(q.why.en), h = '';
    var row = function (l, cls, re) { var m = l.match(re); return m ? '<span class="try-k ' + cls + '">' + esc(m[1]) + '</span><span class="' + cls + '">' + esc(m[2]) + '</span>' : '<span class="try-all ' + cls + '">' + esc(l) + '</span>'; };
    z.forEach(function (l) { h += row(l, 'lang-zh', /^([^：:「」，。\\s]{1,6})[：:]\\s*(.+)$/); });
    e.forEach(function (l) { h += row(l, 'lang-en', /^([A-Za-z][A-Za-z ]{1,13}):\\s*(.+)$/); });
    return '<div class="try-why">' + h + '</div>';
  };
  function draw(pick) {
    var q = Q[lv], lo = lv.toLowerCase(), h = '<div class="try-top"><span class="try-lead">' + b('先试一道', 'Try one') + '</span><span class="try-lvs">';
    for (var k in Q) h += '<button type="button" class="try-lv" data-lv="' + k + '" aria-pressed="' + (k === lv) + '">' + k + '</button>';
    h += '</span></div>';
    h += '<p class="try-stem" lang="ja">' + (pick == null ? q.stem.replace('（　）', '<span class="try-blank">（　　）</span>') : q.full) + '</p>';
    if (pick != null) h += '<p class="try-tr">' + b(esc(q.tr.zh), esc(q.tr.en)) + '</p>';
    var long = q.options.some(function (o) { return o.replace(/<rt>.*?<\\/rt>|<rp>.*?<\\/rp>|<[^>]+>/g, '').length > 5; });
    h += '<div class="try-opts' + (long ? ' try-opts-1' : '') + '">';
    q.options.forEach(function (o, i) {
      var c = pick == null ? '' : i === q.answer ? ' try-ok' : i === pick ? ' try-bad' : ' try-off';
      h += '<button type="button" class="try-opt' + c + '" data-i="' + i + '"' + (pick == null ? '' : ' disabled') + '><span class="try-num">' + (i + 1) + '</span><span lang="ja">' + o + '</span></button>';
    });
    h += '</div>';
    if (pick != null) {
      var ok = pick === q.answer;
      h += '<div class="try-res" aria-live="polite"><p class="try-verdict ' + (ok ? 'ok' : 'bad') + '">' + (ok ? b('答对了', 'Correct') : b('不对，答案是 ' + (q.answer + 1), 'Not quite — it’s ' + (q.answer + 1))) + '</p>';
      if (!ok && q.wrong[pick]) h += '<p class="try-mine"><b>' + b('你选的 ' + (pick + 1), 'Your pick, ' + (pick + 1)) + '</b>' + b(esc(q.wrong[pick].zh), esc(q.wrong[pick].en)) + '</p>';
      h += why(q);
      h += '<p class="try-next"><a class="btn-primary" id="try-go" href="' + base + lo + '-practice/#start=daily">' + b('再做一组 ' + lv + ' 题 →', 'Do a set of ' + lv + ' questions →') + '</a>' +
        (q.lesson ? '<a class="try-lesson" href="' + base + q.lesson + '/">' + b('第 ' + q.n + ' 课讲解', 'Lesson ' + q.n + ' explains it') + '</a>' : '') + '</p></div>';
    }
    box.innerHTML = h;
    if (go) go.href = base + lo + '-practice/';
  }
  box.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button,a') : null;
    if (!t) return;
    if (t.className.indexOf('try-lv') === 0) {
      if (t.getAttribute('data-lv') === lv) return;
      lv = t.getAttribute('data-lv'); done = false;
      try { localStorage.setItem('jp_home_lv', lv); } catch (e2) {}
      ev('home_try_level', { level: lv, where: where });
      draw(null);
    } else if (t.className.indexOf('try-opt') === 0 && !done) {
      done = true;
      var i = +t.getAttribute('data-i');
      ev('home_try', { level: lv, id: Q[lv].id, ok: i === Q[lv].answer, where: where });
      draw(i);
    } else if (t.id === 'try-go') ev('home_try_next', { level: lv, where: where });
  });
  function show() { if (!box.hidden) return; draw(null); if (note) note.hidden = true; box.hidden = false; }
  if (box.hasAttribute('data-ab')) window.jpTryShow = show; else show();
})();`;
// bundles = buildQuiz()'s result
function homeTryHtml(bundles, attrs = "") {
  const data = {};
  for (const [lv, id] of Object.entries(HOME_TRY_IDS)) {
    const q = bundles[lv] && bundles[lv].practice.questions.find((x) => x.id === id);
    if (!q) { console.warn(`  ⚠ Home page: question ${id} is not in the ${lv} bank; that level is left out of the try-one card.`); continue; }
    const m = /^lesson(\d+)/.exec((q.refs || [])[0] || "");
    // The finished sentence with the filled-in part marked. The stem and the
    // sentence carry different furigana, so the blank is located in the text
    // without ruby and mapped back to a position in the HTML.
    const plain = (h) => h.replace(/<rp>.*?<\/rp>|<rt>.*?<\/rt>|<[^>]+>/g, "");
    const [pre, post = ""] = q.stem.split("（　）").map((x) => plain(x).trim()), text = plain(q.full);
    let full = q.full;
    if (text.startsWith(pre) && text.endsWith(post) && text.length > pre.length + post.length) {
      const at = [];   // HTML index of each character of `text`, and whether it sits inside a <ruby>
      for (let i = 0, inRuby = false; i < q.full.length;) {
        const m = /^(<rp>.*?<\/rp>|<rt>.*?<\/rt>|<[^>]+>)/.exec(q.full.slice(i));
        if (m) { if (m[0] === "<ruby>") inRuby = true; else if (m[0] === "</ruby>") inRuby = false; i += m[0].length; }
        else { at.push([i, inRuby]); i++; }
      }
      let from = pre.length, to = text.length - post.length;
      while (text[from] === " ") from++;
      while (text[to - 1] === " ") to--;
      const rubyStart = (k) => q.full.lastIndexOf("<ruby>", at[k][0]), rubyEnd = (k) => q.full.indexOf("</ruby>", at[k][0]) + 7;
      const i0 = at[from][1] ? rubyStart(from) : at[from][0], i1 = at[to - 1][1] ? rubyEnd(to - 1) : at[to - 1][0] + 1;
      full = `${q.full.slice(0, i0)}<strong class="try-fill">${q.full.slice(i0, i1)}</strong>${q.full.slice(i1)}`;
    }
    data[lv] = { id, stem: q.stem, options: q.options, answer: q.answer, full, tr: q.tr, why: q.why, wrong: q.wrong, lesson: m ? m[0] : "", n: m ? +m[1] : 0 };
  }
  if (!Object.keys(data).length) return "";
  return `<section class="home-try" id="home-try"${attrs} hidden></section><script type="application/json" id="home-try-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script><script>${HOME_TRY_JS}</script>`;
}

// <head> of single-language pages: a reader whose language is another one
// (saved preference, or a zh browser with none saved landing on the root
// English page) goes to that language's copy before anything paints. Only the
// root page follows the browser language, so a /zh/ link always shows
// Chinese. The language button (settings-modal.js) saves the choice and goes
// to the other copy.
const LANG_REDIRECT_JS = `(function(){
  var html = document.documentElement, page = html.getAttribute('data-force-lang');
  var prefs; try { prefs = JSON.parse(localStorage.getItem('jp_grammar_prefs')) || {}; } catch(e) { prefs = {}; }
  var tabZh; try { tabZh = sessionStorage.getItem('jp_tab_zh') === '1'; } catch(e) {}   // came by a Chinese home page (APP_PREFS_JS)
  var want = ('isEn' in prefs) ? (prefs.isEn ? 'en' : 'zh')
    : (page === 'en' && (tabZh || /^zh/i.test(navigator.language || ''))) ? 'zh' : page;
  var alt = want !== page && html.getAttribute('data-alt-' + want);
  // A board thread (/discuss/?t=<id>) exists in one language only: stay on its board.
  if (/\\/discuss\\/$/.test(location.pathname) && /[?&]t=/.test(location.search)) alt = null;
  if (alt) location.replace(alt + location.search + location.hash);   // keep ?utm_… for GA
})();`;

const RUBY_PREF_JS = `(function(){
  var rubyToggle = document.getElementById('ruby-toggle');
  if (!rubyToggle) return;
  var STORE_KEY = 'jp_grammar_prefs';
  function loadPrefs() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch(e) { return {}; } }
  function savePrefs(patch) { var p = loadPrefs(); for (var k in patch) p[k] = patch[k]; p.uiT = Date.now(); localStorage.setItem(STORE_KEY, JSON.stringify(p)); if (window.jpSync) window.jpSync.changed(); }
  var prefs = loadPrefs();
  if (prefs.hideRuby) { rubyToggle.checked = false; document.body.classList.add('hide-ruby'); }
  rubyToggle.addEventListener('change', function(){
    var hide = !this.checked;
    document.body.classList.toggle('hide-ruby', hide);
    savePrefs({ hideRuby: hide });
    if (window.gaEvent) window.gaEvent('furigana_toggle', { visible: !hide });
  });
})();`;

function loadIcon(file) {
  return fs.readFileSync(path.join(__dirname, "assets/icons", file), "utf-8")
    .replace(/\s*class="[^"]*"/g, "")
    .replace(/\s*width="24"/g, "")
    .replace(/\s*height="24"/g, "");
}

// TTS for Japanese example sentences: adds a 🔊 button to every <li> that has
// a pre-generated Edge TTS mp3 (data-audio). The mp3 starts downloading when
// the pointer reaches the button (hover, or the touch itself), so playback
// starts almost as soon as the click lands.
const TTS_JS = `document.addEventListener('DOMContentLoaded', function(){
  // Only one sentence plays at a time. Clicking a second button stops the
  // first; clicking the button that is already playing stops it (toggle),
  // so repeated clicks never stack up overlapping playback.
  var current = null;      // the Audio currently playing
  var currentBtn = null;   // the button that started it

  function stopCurrent() {
    if (current) { current.pause(); current = null; }
    if (currentBtn) { currentBtn.classList.remove('playing'); currentBtn = null; }
  }

  // Inject 🔊 button ONLY on sentences with pre-generated Edge TTS audio.
  // No browser TTS fallback — quality is too poor to show.
  document.querySelectorAll('li[data-audio]').forEach(function(el) {
    var audioId = el.getAttribute('data-audio');
    var btn = document.createElement('button');
    btn.className = 'speak-btn';
    btn.textContent = '🔊';
    btn.title = '朗読';
    btn.setAttribute('aria-label', 'Read aloud');
    var ready = null;   // Audio already loading from a hover, consumed by the next click
    btn.addEventListener('pointerenter', function() {
      if (!ready) { ready = new Audio('${AUDIO_BASE}/' + audioId + '.mp3'); ready.preload = 'auto'; }
    });
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      if (currentBtn === btn) { stopCurrent(); return; }
      stopCurrent();
      var audio = ready || new Audio('${AUDIO_BASE}/' + audioId + '.mp3');
      ready = null;
      current = audio;
      currentBtn = btn;
      btn.classList.add('playing');
      function done() { if (current === audio) stopCurrent(); }
      audio.addEventListener('ended', done);
      audio.addEventListener('error', done);
      var p = audio.play();
      if (p && p.catch) p.catch(done);
      if (window.gaEvent) window.gaEvent('audio_play', { audio_id: audioId, page_path: location.pathname });
    });
    // Loose-list items wrap their text in a <p>; appending to the <li> would
    // drop the inline button below that block. Append inside the trailing <p>
    // so the 🔊 sits inline at the end of the sentence.
    var last = el.lastElementChild;
    var box = last && last.tagName === 'P' ? last : el;
    // Glue the 🔊 to the sentence's last character, so a full line wraps the
    // two together instead of leaving the button alone on the next line. The
    // translation line (.ex-tr) comes after the button, so skip its text.
    var tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, { acceptNode: function(n) {
      return /\\S/.test(n.data) && !n.parentNode.closest('rt, rp, .ex-tr') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    } });
    var tail = null, n;
    while ((n = tw.nextNode())) tail = n;
    if (!tail) { box.appendChild(btn); return; }
    var ruby = tail.parentNode.closest('ruby');
    if (ruby) tail = ruby;
    else {
      tail.data = tail.data.replace(/\\s+$/, '');
      if (tail.data.length > 1) tail = tail.splitText(tail.data.length - 1);
    }
    var glue = document.createElement('span');
    glue.style.whiteSpace = 'nowrap';
    tail.parentNode.insertBefore(glue, tail);
    glue.appendChild(tail);
    glue.appendChild(btn);
  });
});`;

// Lightweight GA4 hit sender — replaces gtag.js (~200 KB gzip / 600 KB of JS
// that every visitor used to download and parse). Hits go straight to GA4's
// /g/collect endpoint, the same one gtag.js uses, so page_view, referrer,
// custom events (window.gaEvent) and the GSC link keep working; sessions and
// engagement time are tracked here (30-min idle session; _et = focused, non-idle time).
// The client id is reused from an existing gtag `_ga` cookie, so returning
// visitors are not counted as new users after the switch.
//
// Hits are still engagement-gated: nothing is sent until the first real
// scroll / pointer / key / touch, or ~3s of continuous foreground visibility.
// Headless crawlers that fake their UA and load-and-leave never trip it, so
// they don't inflate user / session / page_view counts. Add ?ga_debug to a
// URL to see its hits in GA4 DebugView.
// Practice pages for one part of the test: the same app on one group of question
// types, a page of its own because that's what people look for ("JLPT N3 reading
// practice"). To drop a level, take it out of `levels`.
const SUBSET_PAGES = [
  { id: "reading", group: "dokkai", ic: "📖", zh: "阅读", en: "Reading", levels: ["N5", "N4", "N3", "N2", "N1"] },
  { id: "vocabulary", group: "moji", ic: "🔤", zh: "词汇", en: "Vocabulary", levels: ["N5", "N4", "N3", "N2", "N1"] },
  { id: "grammar", group: "bunpou", ic: "✍", zh: "语法", en: "Grammar", levels: ["N5", "N4", "N3", "N2", "N1"] },
];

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
      dl: location.href, dt: document.title, ul: (navigator.language || '').toLowerCase(),
      sr: screen.width + 'x' + screen.height, en: name
    };
    if (!sess.t) q._ss = 1;                       // first hit of the session
    if (document.referrer && seq === 1) {
      q.dr = document.referrer;
      // A link inside the site: the previous page stays the page_referrer, but GA
      // must not take jpnotes.dev itself as the session's source (a session
      // restarted after 30 min on an internal link came out as "(not set)":
      // ~6% of sessions, 11-18…25). gtag marks these the same way.
      if (document.referrer.split('/')[2] === location.host) q['ep.ignore_referrer'] = 'true';
    }
    // Apps that open links in their own browser (WeChat, Douyin, Doubao, LINE …) send
    // no referrer, so GA files those readers under "direct". Name the app as the
    // referrer instead (wechat.inapp …): GA then reports it as the source, and the
    // admin's channel table groups *.inapp. Only when nothing else names a source.
    // (No backslashes in these regexes: this script sits in a template literal.)
    else if (seq === 1 && !/[?&](utm_|gclid=|fbclid=)/.test(location.search)) {
      var ua = navigator.userAgent, app = [['doubao', /doubao/i], ['wecom', /wxwork/i], ['wechat', /MicroMessenger/], ['qq', /[ ;)]QQ[/]|MQQBrowser/],
        ['tiktok', /musical_ly|TikTok/], ['douyin', /aweme|BytedanceWebview|NewsArticle|TTWebView/], ['quark', /Quark[/]/], ['uc', /UCBrowser/],
        ['baidu', /baiduboxapp/], ['xiaohongshu', /xhsdiscover/], ['weibo', /Weibo/], ['zhihu', /ZhihuHybrid/], ['dingtalk', /DingTalk/], ['feishu', /Lark|Feishu/],
        ['line', / Line[/]/], ['facebook', /FBAN|FBAV|FB_IAB/], ['instagram', /Instagram/], ['threads', /Barcelona/], ['kakaotalk', /KAKAOTALK/i],
        ['naver', /NAVER[(]inapp/], ['zalo', /Zalo/], ['discord', /Discord/], ['telegram', /Telegram/], ['snapchat', /Snapchat/], ['google-app', /GSA[/]/]]
        .filter(function(a) { return a[1].test(ua); })[0];
      if (app) q.dr = 'https://' + app[0] + '.inapp/';
    }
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
    send('page_view', {}, extra);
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
    return /\\/lesson\\d+\\/$/.test(p) ? 'lesson' : (m = p.match(/\\/n[1-5]-(practice|listening|reading|vocabulary-list|vocabulary|words|grammar|kanji|mock-test|cards|grammar-audio|news-audio|news)\\/$/)) ? m[1]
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

// Speculation Rules (Chromium; ignored elsewhere): prefetch an internal page
// once the reader hovers a link for ~200ms, and prerender it on pointerdown,
// so the next lesson usually opens instantly. File URLs (audio, Anki decks,
// feed) are excluded — only directory-style pages are fetched.
// Service worker (site/sw.js → dist/sw.js): long-lived caching for audio and
// versioned scripts, plus offline reading of pages already visited.
const SW_REGISTER = `<script>
if ('serviceWorker' in navigator) window.addEventListener('load', function() {
  navigator.serviceWorker.register('/sw.js').catch(function() {});
});
</script>`;

// Add-to-home-screen card (2026-11-26): on a reader's second visit (a new
// visit = 30+ minutes since the last page), a small card offers to put jpnotes
// on the home screen — the browser's own install dialog where Chromium offers
// one (beforeinstallprompt), steps for iPhone Safari, a bookmark shortcut on
// other desktops. Once shown it stays away for 7 days whatever the reader did
// (until 11-26 only 以后再说 did, so a card left alone came back in every new
// tab), and after 3 showings never again; an install hides it for good.
// Not in app browsers (they can't), not when already installed, not in mock
// tests. GA: a2hs_show / a2hs_click / a2hs_later / a2hs_prompt / a2hs_installed.
const A2HS_JS = `<script>
(function() {
  var KEY = 'jp_a2hs', now = Date.now(), st;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function ev(n, p) { try { if (window.gaEvent) window.gaEvent(n, p || {}); } catch (e) {} }
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function(e) { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', function() { st = load() || {}; st.done = 1; save(); ev('a2hs_installed'); var c = document.getElementById('a2hs'); if (c) c.remove(); });
  st = load();
  if (!st) {
    // Readers from before this card: the GA client id holds their first visit's time.
    var cid = null; try { cid = localStorage.getItem('jp_ga_cid'); } catch (e) {}
    var t0 = cid ? +cid.split('.')[1] * 1000 : 0;
    st = { n: t0 && now - t0 > 1800e3 ? 1 : 0, last: 0 };
  }
  if (now - (st.last || 0) > 1800e3) st.n = (st.n || 0) + 1;
  st.last = now; save();
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  var ua = navigator.userAgent || '';
  if (st.done || standalone || st.n < 2 || (st.snooze || 0) > now || (st.shows || 0) >= 3 || now - (st.seen || 0) < 7 * 864e5) return;
  if (/MicroMessenger|QQ\\/|Weibo|aweme|Bytedance|NewsArticle|Quark|UCBrowser|baiduboxapp|xhsdiscover|DingTalk|Lark|Feishu| Line\\/|FBAN|FBAV|Instagram|KAKAOTALK|GSA\\//i.test(ua)) return;
  if (/mock|cram/.test(location.pathname)) return;
  try { if (sessionStorage.getItem('jp_a2hs_shown')) return; } catch (e) {}
  var zh = /^\\/zh(\\/|$)/.test(location.pathname) || (document.documentElement.lang || '').indexOf('zh') === 0;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var mobile = ios || /Android|Mobile/.test(ua), mac = /Mac/.test(ua);
  function show() {
    if (document.getElementById('a2hs')) return;
    var how = deferred ? 'prompt' : ios ? (/CriOS|FxiOS|EdgiOS/.test(ua) ? 'ios_other' : 'ios') : mobile ? 'android' : 'bookmark';
    if (how === 'ios_other') return;   // only Safari adds to the iPhone home screen
    var T = zh ? {
      title: how === 'bookmark' ? '把 jpnotes 加到书签，下次一键打开' : '把 jpnotes 放到主屏幕，下次一键打开',
      btn: '添加到主屏幕',
      ios: '点浏览器的「分享」按钮，再选「添加到主屏幕」',
      android: '点浏览器右上角的菜单 ⋮，选「添加到主屏幕」或「安装应用」',
      bookmark: '按 ' + (mac ? '⌘D' : 'Ctrl+D') + ' 把本站加到书签',
      later: '以后再说'
    } : {
      title: how === 'bookmark' ? 'Bookmark jpnotes — one click next time' : 'Put jpnotes on your home screen — one tap next time',
      btn: 'Add to Home Screen',
      ios: 'Tap the browser\\u2019s Share button, then \\u201cAdd to Home Screen\\u201d',
      android: 'Open the browser menu ⋮ and choose \\u201cAdd to Home screen\\u201d or \\u201cInstall app\\u201d',
      bookmark: 'Press ' + (mac ? '⌘D' : 'Ctrl+D') + ' to bookmark this site',
      later: 'Later'
    };
    var c = document.createElement('div');
    c.id = 'a2hs'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', T.title);
    c.innerHTML = '<img src="/favicon-192.png" alt="" width="40" height="40"><div class="a2hs-body"><b>' + T.title + '</b>' +
      (how === 'prompt' ? '' : '<p>' + T[how] + '</p>') +
      '<div class="a2hs-acts">' + (how === 'prompt' ? '<button type="button" class="a2hs-go">' + T.btn + '</button>' : '') +
      '<button type="button" class="a2hs-later">' + T.later + '</button></div></div>';
    document.body.appendChild(c);
    try { sessionStorage.setItem('jp_a2hs_shown', '1'); } catch (e) {}
    st = load() || st; st.seen = Date.now(); st.shows = (st.shows || 0) + 1; save();   // other tabs and later visits see it too
    ev('a2hs_show', { how: how, n: st.n });
    var go = c.querySelector('.a2hs-go');
    if (go) go.addEventListener('click', function() {
      ev('a2hs_click', { how: how });
      var d = deferred; deferred = null; c.remove();
      if (!d) return;
      d.prompt();
      d.userChoice.then(function(r) { ev('a2hs_prompt', { outcome: r && r.outcome }); if (r && r.outcome === 'dismissed') { st.snooze = Date.now() + 7 * 864e5; save(); } }).catch(function() {});
    });
    c.querySelector('.a2hs-later').addEventListener('click', function() {
      ev('a2hs_later', { how: how }); st.snooze = Date.now() + 7 * 864e5; save(); c.remove();
    });
  }
  // A few seconds in, so it never covers the page as it opens (and Chromium has
  // had time to offer beforeinstallprompt).
  // On the kana chart (a page people land on from a search) it waits until the reader has used the
  // page — a round of the quiz or a handful of kana (kana.js fires jp-engaged) — and then for a pause.
  window.addEventListener('load', function() {
    if (document.getElementById('kana-quiz')) document.addEventListener('jp-engaged', function() { setTimeout(show, 2500); }, { once: true });
    else setTimeout(show, 5000);
  });
})();
</script>
<style>
#a2hs { position: fixed; z-index: 900; left: 50%; transform: translateX(-50%); bottom: calc(16px + env(safe-area-inset-bottom)); width: min(420px, calc(100vw - 32px)); box-sizing: border-box; display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; background: var(--card-bg, #fff); color: var(--text, #222); border: 1px solid var(--border, #ddd); border-radius: 14px; box-shadow: 0 8px 28px rgba(0,0,0,.18); font-size: .95rem; line-height: 1.5; }
#a2hs img { border-radius: 9px; flex: none; }
#a2hs b { color: var(--text-strong, inherit); display: block; }
#a2hs p { margin: 4px 0 0; color: var(--text-muted, #555); font-size: .9rem; }
#a2hs .a2hs-acts { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
#a2hs button { font: inherit; font-size: .9rem; border-radius: 8px; padding: 6px 12px; min-height: 36px; cursor: pointer; border: 1px solid var(--border, #ddd); background: transparent; color: var(--text-muted, #555); }
#a2hs .a2hs-go { background: var(--ui, #2463d6); color: var(--ui-on, #fff); border-color: transparent; }
@media print { #a2hs { display: none; } }
</style>`;

const SPECULATION_RULES = `<script type="speculationrules">
{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/*.*"}}]},"eagerness":"moderate"}],
 "prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/*.*"}}]},"eagerness":"conservative"}]}
</script>`;

// Old /dayNN/ → new /lessonNN/ map for redirect stubs. Used to generate
// meta-refresh pages at the old URLs so previously-shared / Google-indexed
// /dayNN/ links continue to work after the rename. Google treats <meta
// http-equiv="refresh" content="0;url="> as a 301 equivalent.
// Pages renamed after they went live: old id → new id. _redirects answers the
// old address (en and /zh/, with and without the slash) with a 301.
const MOVED_PAGES = {
  "jlpt-n2-n1-tips": "jlpt-test-tips",   // 2026-11-27: the tips cover N5–N1 now
  "tokushoho": "terms",                  // 2026-12-09: the Japanese commercial-disclosure page was taken down
};

const DAY_TO_LESSON = {
  day00:"lesson00",day01:"lesson01",day02:"lesson02",day03:"lesson03",
  day04:"lesson04",day05:"lesson05",day06:"lesson06",day07:"lesson07",
  day08:"lesson08",day09:"lesson09",day10:"lesson10",day11:"lesson11",
  day12:"lesson12",day13:"lesson13",day14:"lesson14",day15:"lesson15",
  day16:"lesson16",day17:"lesson17",day18:"lesson18",day19:"lesson19",
  day20:"lesson20",day21:"lesson21",day22:"lesson22",day23:"lesson23",
  day24:"lesson24",day25:"lesson25",day26:"lesson26",
  // N4 reordered: review moved to end, supplementary content gets sequential ids
  day27:"lesson34",day28:"lesson30",day29:"lesson31",day30:"lesson32",day31:"lesson33",
  // N3 shifted +3 to make room for new keigo lessons in N4
  day32:"lesson35",day33:"lesson36",day34:"lesson37",day35:"lesson38",
  day36:"lesson39",day37:"lesson40",day38:"lesson41",day39:"lesson42",
  day40:"lesson43",day41:"lesson44",day42:"lesson45",day43:"lesson46",
  day44:"lesson47",day45:"lesson48",day46:"lesson49",day47:"lesson50",
  day48:"lesson51",day49:"lesson52",day50:"lesson53",day51:"lesson54",
  day52:"lesson55",day53:"lesson56",day54:"lesson57",day55:"lesson58",
  // N2 shifted +3
  day56:"lesson59",day57:"lesson60",day58:"lesson61",day59:"lesson62",
  day60:"lesson63",day61:"lesson64",day62:"lesson65",day63:"lesson66",
  day64:"lesson67",day65:"lesson68",day66:"lesson69",day67:"lesson70",
  day68:"lesson71",day69:"lesson72",day70:"lesson73",day71:"lesson74",
  day72:"lesson75",
};

// Japanese sidebar titles (keyed by file id)
// English names for the same places (sidebar, previous / next, level overviews, lesson
// lists): a reader starting N5 cannot read 判断句・は/が・基礎助詞 yet (a reader's note,
// 2026-12-14). Taken from the English side of each page's H1 ("# 中文||English"), cut
// short where it is long; filled as the pages are read. Chinese pages keep the Japanese.
const { LESSON_GROUPS, POINT_TOPICS } = require("./lesson-groups");
const EN_TITLES = {};
function navEn(h1) {
  let t = (String(h1).split("||")[1] || "").replace(/^Lesson\s+\d+\s*[–—-]\s*/i, "").trim();
  if (t.length > 46) { const c = t.split(/\s+[—–]\s+|\s*[:：]\s+/)[0]; if (c.length >= 6) t = c; }
  if (t.length > 46) { const c = t.replace(/\s*\([^)]*\)\s*$/, ""); if (c.length >= 6) t = c; }
  if (t.length > 46) { const m = t.match(/^[^?]{6,}\?(?=\s)/); if (m) t = m[0]; }
  return t;
}
// The sidebar's column is narrow (about 18 letters a line): there the English name loses
// its list of patterns after the dash and a long bracket, so most fit on one or two lines.
// The fuller name stays in previous / next, the breadcrumb and the overviews.
const SIDE_EN_FIX = {
  lesson04: "The て-form 1: Making It",
  lesson05: "The て-form 2: Using It",
  lesson06: "The ない-form & “Must”",
  lesson09: "Conditionals 1: と・ば",
  lesson10: "Conditionals 2: たら・なら",
  lesson08: "Adjectives & Comparison",
  lesson13: "Conjecture: でしょう・そうだ",
  "ai-japanese-speaking-prompts": "AI Speaking Prompts",
  "japanese-conjunctions": "Japanese Conjunctions",
  "jlpt-past-papers": "JLPT Past Papers",
  "i-love-you-in-japanese": "“I Love You” in Japanese",
};
function sideEn(id, t) {
  if (SIDE_EN_FIX[id]) return SIDE_EN_FIX[id];
  const dash = t.split(/\s+[—–]\s+/)[0]; if (dash.length >= 6) t = dash;
  const m = t.match(/^(.{6,}?)\s*\(([^)]*)\)\s*$/);
  if (m && (t.length > 24 || /^(N\d|\d{4})/.test(m[2]))) t = m[1];
  return t.replace(/\bGrammar Comprehensive Review\b/, "Grammar Review").replace(/\bComprehensive Review\b/, "Review").replace(/^JLPT (N\d) Grammar from Past Tests$/, "$1 Past-Test Grammar");
}
const SIDE_EN = {};
const escT = (t) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// A page's name for both readers: Japanese for the Chinese page, English for the English one.
function biTitle(id, ja) {
  ja = ja || JA_TITLES[id] || id;
  return EN_TITLES[id] ? `<span class="lang-zh">${ja}</span><span class="lang-en">${escT(EN_TITLES[id])}</span>` : ja;
}
const JA_TITLES = {
  N5_grammar_list: "N5 语法清单",
  N4_grammar_list: "N4 语法清单",
  N3_grammar_list: "N3 语法清单",
  N2_grammar_list: "N2 语法清单",
  N1_grammar_list: "N1 语法清单",
  // guides (grammar/guides/)
  "wa-vs-ga": "は vs が",
  "jlpt-december-2026": "JLPT 2026年12月",
  "jlpt-july-2027": "JLPT 2027年7月 試験ガイド",
  "jlpt-results": "JLPT 結果発表・成績の見かた",
  "jlpt-score-calculator": "JLPT 自己採点",
  "jlpt-n2-past-exam-grammar": "N2 過去問の文法",
  "jlpt-n3-past-exam-grammar": "N3 過去問の文法",
  "jlpt-n1-past-exam-grammar": "N1 過去問の文法",
  "jlpt-n4-past-exam-grammar": "N4 過去問の文法",
  "jlpt-n5-past-exam-grammar": "N5 過去問の文法",
  "jlpt-test-tips": "JLPT 直前のコツ（N5–N1）",
  "jlpt-listening-tips": "JLPT 聴解のコツ",
  "ai-japanese-speaking-prompts": "AI 会話練習のプロンプト",
  "jlpt-past-papers": "JLPT 過去問・公式問題集",
  "jlpt": "JLPT とは（レベル・試験・申込）",
  "japanese-alphabet": "ひらがな・カタカナ・漢字",
  "i-love-you-in-japanese": "好き・大好き・愛してる",
  "jlpt-reading-tips": "JLPT 読解のコツ",
  "jlpt-vocabulary-grammar-tips": "JLPT 文字・語彙・文法のコツ",
  "jlpt-n5-key-grammar": "N5 高频考点",
  "jlpt-n4-key-grammar": "N4 高频考点",
  "jlpt-n3-key-grammar": "N3 高频考点",
  "jlpt-n2-key-grammar": "N2 高频考点",
  "jlpt-n1-key-grammar": "N1 高频考点",
  "ni-vs-de": "に vs で",
  "kara-vs-node": "から vs ので",
  "to-ba-tara-nara": "と・ば・たら・なら",
  "you-da-rashii-sou-da-mitai": "ようだ・らしい・そうだ・みたいだ",
  "ageru-kureru-morau": "あげる・くれる・もらう",
  "teiru-vs-tearu": "ている・てある・ておく",
  "tame-ni-vs-you-ni": "ために vs ように",
  "hazu-vs-wake": "はずだ vs わけだ",
  "aida-ni-vs-uchi-ni": "あいだ vs あいだに vs うちに",
  "japanese-conjunctions": "接続詞 — だから・それで・そこで",
  lesson00: "五十音图（平假名・片假名）",
  lesson01: "名詞文と助詞① — です/は/が",
  lesson02: "助詞② — を/に/で/へ/と/から/まで",
  lesson03: "動詞分類とます形",
  lesson04: "て形① — 作り方と基本用法",
  lesson05: "て形② — ている/てください/てもいい",
  lesson06: "ない形と義務表現",
  lesson07: "た形と経験・列挙表現",
  lesson08: "形容詞活用と比較表現",
  lesson09: "条件表現① — と/ば",
  lesson10: "条件表現② — たら/なら",
  lesson11: "可能形と受身形",
  lesson12: "意向形と願望表現",
  lesson13: "推測表現 — でしょう/かもしれない/そうだ",
  lesson14: "様態表現 — ようだ/らしい/みたいだ",
  lesson15: "説明・理由・時間 — のだ/ので/とき",
  lesson16: "程度・同時 — すぎる/ながら＋総復習",
  lesson18: "使役形 — させる/させてあげる",
  lesson19: "受身形と使役受身形 — られる/させられる",
  lesson20: "授受表現 — あげる/もらう/くれる",
  lesson21: "「ように」表現 — ようにする/ようになる",
  lesson22: "決定・予定 — ことにする/ことになる/はずだ",
  lesson23: "動作の段階 — ばかり/ところだ/てしまう",
  lesson24: "準備と結果状態 — ておく/てある/たまま",
  lesson25: "引用・定義 — という/ということ/といえば",
  lesson26: "説明・感慨 — わけだ/ものだ",
  lesson27: "敬語① — 尊敬語",
  lesson28: "敬語② — 謙譲語",
  lesson29: "敬語③ — ビジネス場面",
  lesson34: "N4文法総復習",
  lesson30: "譲歩・希望・変化 — ても/てほしい/ていく",
  lesson31: "程度・難易・複合動詞 — すぎる/やすい/出す",
  lesson17: "存在・好み・限定 — がある/だけ",
  lesson32: "思考・比況・命令 — と思う/かどうか/なさい",
  lesson33: "時間と場面 — あいだ/までに/場合は",
  lesson35: "N3書面助詞 — において/に対して",
  lesson36: "書面助詞② — に関して/にとって/に基づいて",
  lesson37: "原因・理由 — おかげで/せいで/からには",
  lesson38: "逆接・譲歩① — にもかかわらず/くせに",
  lesson39: "逆接・譲歩② — ものの/とはいえ/どころか",
  lesson40: "程度・範囲① — ほど/さえ〜ば",
  lesson41: "程度・範囲② — ばかりか/に限らず",
  lesson42: "傾向・状態 — がちだ/つつある/一方だ",
  lesson43: "判断・推量 — に違いない/おそれがある",
  lesson44: "動作関連① — ようとする/ざるを得ない",
  lesson45: "動作関連② — きる/得る/っこない",
  lesson46: "並列・添加 — 上に/とともに/に伴い",
  lesson47: "話題・立場 — として/にしては/向け",
  lesson48: "時間 — たとたんに/次第/うちに/際に",
  lesson49: "状態・様態 — まま/だらけ/っぱなし",
  lesson50: "附加・対比 — 代わりに/たびに/て初めて",
  lesson51: "表現方式① — というより/といっても/とおり",
  lesson52: "表現方式② — こそ/ふりをする/ごとに",
  lesson53: "否定関連 — ずにはいられない/めったに〜ない",
  lesson54: "助言・複合① — たらいい/〜込む/〜合う",
  lesson55: "複合表現 — からこそ/とは限らない",
  lesson56: "常用文法① — べきだ/わけにはいかない",
  lesson57: "常用文法② — てたまらない/てならない",
  lesson58: "N3文法総復習",
  lesson59: "逆接 — からといって/つつも/にしろ",
  lesson60: "原因・理由 — あまり/ばこそ/だけに",
  lesson61: "程度・限定① — に過ぎない/にほかならない",
  lesson62: "程度・限定② — はもとより/のみならず",
  lesson63: "時間 — にあたって/に先立って/を機に",
  lesson64: "主張・判断① — わけがない/はずがない",
  lesson65: "主張・判断② — ということだ/ないものか",
  lesson66: "対比・関係 — に反して/一方で/につれて",
  lesson67: "話題・立場 — をめぐって/を問わず/に応じて",
  lesson68: "感情・不可抗 — てしょうがない/てはいられない",
  lesson69: "書面表現 — に沿って/を踏まえて/上で",
  lesson70: "仮定・条件 — ものなら/ことだ/に越したことはない",
  lesson71: "関係・結果 — あげくに/ところだった",
  lesson72: "強調・限定 — だけのことはある/まい",
  lesson73: "接続・転折 — それにしても/したがって",
  lesson74: "高頻出 — げ/抜く/次第/きり/ぶりに",
  lesson75: "N2文法総復習",
  lesson76: "時間・時点 — が早いか/や否や/なり/そばから",
  lesson77: "限定・範囲 — をおいて/ならでは/はおろか",
  lesson78: "例示・並列 — といい/といわず/であれ",
  lesson79: "強調・極限 — たりとも/すら/にして",
  lesson80: "逆接・譲歩 — ものを/といえども/ところを",
  lesson81: "条件・仮定 — なくして/ともなると/たら最後",
  lesson82: "目的・原因 — べく/んがため/ゆえ",
  lesson83: "関連・無関係 — いかんで/をよそに",
  lesson84: "付随・強制 — ずにはおかない/を余儀なくされる",
  lesson85: "評価・判断 — までもない/に足る/に堪えない",
  lesson86: "評価・判断 — べくもない/てしかるべきだ",
  lesson87: "感情・強調 — てやまない/極まりない",
  lesson88: "様子・状態 — ずくめ/まみれ/めく",
  lesson89: "並行・付帯 — かたがた/がてら/かたわら",
  lesson90: "書き言葉 — べからず/ごとき/んばかり",
  lesson91: "立場・対比 — にひきかえ/ともあろう/たる",
  lesson92: "N1文法総復習",
};

// SEO keywords per lesson (Japanese, Chinese, English)
const LESSON_KEYWORDS = {
  N5_grammar_list: "N5文法一覧, N5语法列表, JLPT N5 grammar list, checklist, 文法チェックリスト",
  N4_grammar_list: "N4文法一覧, N4语法列表, JLPT N4 grammar list, checklist, 文法チェックリスト",
  N3_grammar_list: "N3文法一覧, N3语法列表, JLPT N3 grammar list, checklist, 文法チェックリスト",
  N2_grammar_list: "N2文法一覧, N2语法列表, JLPT N2 grammar list, checklist, 文法チェックリスト",
  lesson00: "五十音図, 五十音图, hiragana, katakana, Japanese alphabet, 平仮名, 片仮名, 日语入门",
  lesson01: "です, は, が, 助詞, 基础句型, Japanese particles, desu, basic sentence patterns, JLPT N5",
  lesson02: "に, で, へ, と, から, まで, 助词详解, core particles, JLPT N5",
  lesson03: "ます形, 动词分类, masu form, verb groups, 一类动词, 二类动词, 三类动词, JLPT N5",
  lesson04: "て形, te form, verb conjugation, 音便, te form rules, 动词变形, JLPT N5",
  lesson05: "ている, てください, てもいい, てはいけない, て形応用, te form usage, JLPT N5",
  lesson06: "ない形, なければならない, なくてもいい, negative form, obligation, JLPT N5",
  lesson07: "た形, たことがある, たり, たばかり, ta form, experience, JLPT N5",
  lesson08: "い形容词, な形容词, より, 一番, adjective conjugation, comparison, JLPT N5",
  lesson09: "と, ば, 条件表現, conditional と, conditional ば, JLPT N5",
  lesson10: "たら, なら, 条件表現, conditional たら, conditional なら, JLPT N5",
  lesson11: "可能形, 受身形, potential form, passive form, られる, JLPT N5",
  lesson12: "意向形, つもり, 予定, たい, volitional form, intention, desire, JLPT N5",
  lesson13: "でしょう, かもしれない, そうだ, 推測, conjecture, hearsay, JLPT N5",
  lesson14: "ようだ, らしい, みたいだ, っぽい, 様態, appearance, seems like, JLPT N5",
  lesson15: "ことができる, のだ, のに, ので, 前に, とき, ために, reason, contrast, time clauses, JLPT N5",
  lesson16: "N5文法, N5 grammar review, 総復習, すぎる, やすい, にくい, ながら, JLPT N5",
  lesson18: "使役形, させる, させてあげる, させてもらう, causative, JLPT N4",
  lesson19: "受身形, 使役受身形, させられる, passive, causative passive, JLPT N4",
  lesson20: "あげる, もらう, くれる, 授受表現, てあげる, てもらう, てくれる, giving receiving, JLPT N4",
  lesson21: "ようにする, ようになる, ように, ないようにする, so that, JLPT N4",
  lesson22: "ことにする, ことになる, はずだ, decide to, expected to, JLPT N4",
  lesson23: "ばかり, ところだ, てしまう, ちゃう, just did, about to, regret, JLPT N4",
  lesson24: "ておく, てある, て以来, にかけて, advance preparation, result state, JLPT N4",
  lesson25: "という, ということ, というより, といえば, called, means that, JLPT N4",
  lesson26: "わけだ, ものだ, わけがない, わけではない, ものだから, JLPT N4",
  lesson27: "敬語, 尊敬語, いらっしゃる, 召し上がる, ご覧になる, お〜になる, られる, honorific Japanese, JLPT N4",
  lesson28: "敬語, 謙譲語, 参る, 申す, 拝見する, お〜する, 〜せていただく, humble Japanese, JLPT N4",
  lesson29: "敬語実用, 商務日本語, ビジネス敬語, 商务日语, business Japanese keigo, JLPT N4",
  lesson34: "N4文法, N4 grammar review, 総復習, JLPT N4 summary",
  lesson30: "ても, てほしい, ていく, てくる, がる, even if, want someone to, JLPT N4",
  lesson31: "すぎる, やすい, にくい, ことはない, 方, 出す, 始める, too much, easy to, JLPT N4",
  lesson17: "がある, がいる, に行く, のが好き, くらい, だけ, や, existence, JLPT N5",
  lesson32: "と思う, かどうか, のように, なさい, がする, 必要がある, I think, whether, JLPT N4",
  lesson33: "あいだ, までに, おきに, 場合は, たらどう, てよかった, during, by, in case, JLPT N4",
  lesson35: "において, に対して, について, によって, 書面助詞, formal particles, JLPT N3",
  lesson36: "に関して, にとって, に基づいて, にかけて, にわたって, 書面助詞, formal particles, JLPT N3",
  lesson37: "おかげで, せいで, ために, 以上は, からには, ことから, 原因理由, cause reason, JLPT N3",
  lesson38: "にもかかわらず, ながらも, くせに, としても, 逆接, 譲歩, concession, JLPT N3",
  lesson39: "にしても, ものの, とはいえ, どころか, 逆接, concession, nevertheless, JLPT N3",
  lesson40: "ほど, くらい, ば〜ほど, さえ〜ば, 程度, 範囲, degree extent, JLPT N3",
  lesson41: "だけ, しか〜ない, ばかりか, に限って, に限らず, 程度, 限定, only, not limited to, JLPT N3",
  lesson42: "がちだ, っぽい, 気味, つつある, 一方だ, かけ, 傾向, tendency, state, JLPT N3",
  lesson43: "に違いない, に決まっている, おそれがある, っけ, ものか, 判断, 推量, must be, JLPT N3",
  lesson44: "ようとする, ようがない, ざるを得ない, かねる, かねない, 動作, action, JLPT N3",
  lesson45: "きる, きれない, っこない, 得る, 得ない, 可能, possibility, completely, JLPT N3",
  lesson46: "上に, だけでなく, はもちろん, をはじめ, とともに, に伴い, 並列, addition, JLPT N3",
  lesson47: "として, にしては, 割に, 向け, 向き, 話題, 立場, as, considering, JLPT N3",
  lesson48: "たとたんに, 次第, うちに, 最中に, 際に, 時間, time, as soon as, JLPT N3",
  lesson49: "まま, だらけ, っぱなし, ずに, ように見える, 状態, 様態, state, appearance, JLPT N3",
  lesson50: "代わりに, ついでに, に比べて, によると, たびに, て初めて, 対比, comparison, JLPT N3",
  lesson51: "というより, といっても, というと, といえば, とおり, 表現, expression, rather than, JLPT N3",
  lesson52: "ふりをする, こそ, ことに, ごとに, 表現, emphasis, every, pretend, JLPT N3",
  lesson53: "ないことはない, ずにはいられない, そうもない, 決して〜ない, めったに〜ない, 否定, negation, JLPT N3",
  lesson54: "たらいい, ばいい, ばよかった, てごらん, 込む, 合う, 助言, advice, compound verb, JLPT N3",
  lesson55: "からこそ, ことは〜が, ことになっている, ような気がする, とは限らない, ところが, 複合, compound, JLPT N3",
  lesson56: "わけにはいかない, しかない, ことはない, べきだ, べきではない, ものだ, 義務, should, JLPT N3",
  lesson57: "ことか, てたまらない, てならない, てもかまわない, ことがある, 結果, feeling, JLPT N3",
  lesson58: "N3文法, N3 grammar review, 総復習, JLPT N3 summary",
  lesson59: "からといって, つつも, にしろ, にせよ, たところで, どころではない, たとえ〜ても, 逆接, concession, JLPT N2",
  lesson60: "あまり, ばこそ, だけに, だけあって, ものだから, ことだから, 原因, cause, precisely because, JLPT N2",
  lesson61: "に過ぎない, にほかならない, に限る, もかまわず, をものともせず, 程度, 限定, merely, JLPT N2",
  lesson62: "はもとより, のみならず, も〜ば〜も, でさえ, 程度, 限定, not only, let alone, JLPT N2",
  lesson63: "にあたって, に先立って, を機に, をきっかけに, 時間, occasion, prior to, JLPT N2",
  lesson64: "ないわけにはいかない, に相違ない, わけがない, はずがない, ほかない, よりほかない, 主張, 判断, impossible, JLPT N2",
  lesson65: "ということだ, ないものか, としては, としても, というものだ, というものではない, 主張, 判断, it means, JLPT N2",
  lesson66: "に反して, 一方で, かわりに, 反面, につれて, にしたがって, 対比, contrast, as, JLPT N2",
  lesson67: "にしても〜にしても, はともかく, をめぐって, を問わず, を中心に, に応じて, からすると, からすれば, にしたら, にすれば, のもとで, 話題, topic, JLPT N2",
  lesson68: "てしょうがない, てはいられない, ないことには, てからでないと, 感情, 不可抗, unbearable, JLPT N2",
  lesson69: "に沿って, を踏まえて, を除いて, に加えて, 上で, 末に, 書面, formal written, JLPT N2",
  lesson70: "ものなら, ようものなら, ことだ, に越したことはない, としたら, とすれば, とすると, 仮定, 条件, if, best to, JLPT N2",
  lesson71: "にかけては, に当たらない, あげくに, ことなく, ずに済む, ところだった, 結果, result, JLPT N2",
  lesson72: "だけのことはある, だけは, だけまし, まい, 強調, 限定, worth, at least, JLPT N2",
  lesson73: "それにしても, それなのに, しかも, したがって, すなわち, 接続, 転折, however, therefore, JLPT N2",
  lesson74: "げ, 抜く, 次第だ, 次第で, きり, ぶりに, つき, 高頻出, suffix, JLPT N2",
  lesson75: "N2文法, N2 grammar review, 総復習, JLPT N2 summary",
  N1_grammar_list: "N1文法一覧, N1语法列表, JLPT N1 grammar list, checklist, 文法チェックリスト",
  lesson76: "が早いか, や否や, なり, そばから, てからというもの, を皮切りに, に至って, 時間, as soon as, JLPT N1",
  lesson77: "をおいて, ならでは, にとどまらず, はおろか, もさることながら, に限ったことではない, を限りに, 限定, JLPT N1",
  lesson78: "といい〜といい, といわず〜といわず, なり〜なり, であれ〜であれ, だの〜だの, うが〜まいが, 例示, JLPT N1",
  lesson79: "たりとも, すら, ですら, にして, からある, からする, あっての, の極み, の至り, 強調, JLPT N1",
  lesson80: "ものを, といえども, ところを, ながらも, とはいうものの, うが, うと, にしたって, 逆接, 譲歩, JLPT N1",
  lesson81: "なくして, ともなると, ともなれば, とあれば, たら最後, が最後, ようでは, ないまでも, 条件, JLPT N1",
  lesson82: "べく, んがため, ゆえに, とあって, こととて, にかこつけて, 目的, 原因, JLPT N1",
  lesson83: "いかんで, いかんによっては, いかんにかかわらず, いかんによらず, をよそに, によらず, に即して, にかかわる, JLPT N1",
  lesson84: "なしに, なしには, ことなしに, ずにはおかない, ずにはすまない, を禁じ得ない, を余儀なくされる, JLPT N1",
  lesson85: "までもない, までだ, までのことだ, には及ばない, に足る, に足りない, に堪える, に堪えない, にかたくない, JLPT N1",
  lesson86: "べくもない, てしかるべきだ, でなくてなんだろう, ないではすまない, ないものでもない, ないでもない, ばそれまでだ, JLPT N1",
  lesson87: "てやまない, 極まりない, 極まる, といったらない, 限りだ, とは, てはばからない, 感情, JLPT N1",
  lesson88: "ずくめ, まみれ, ぐるみ, めく, ともなく, ともなしに, ながらに, 様子, JLPT N1",
  lesson89: "かたがた, がてら, かたわら, つ〜つ, なりに, とばかりに, 並行, JLPT N1",
  lesson90: "うにも〜ない, べからず, べからざる, ごとき, ごとく, ずとも, んばかり, をもって, 文語, JLPT N1",
  lesson91: "にひきかえ, ともあろう, たるもの, ではあるまいし, と相まって, に則って, JLPT N1",
  lesson92: "N1文法, N1 grammar review, 総復習, JLPT N1 summary",
};

// ─── Helpers ───
function gitLastMod(filePath) {
  const t = gitLastModTime(filePath);
  return t ? t.slice(0, 10) : null;
}

// Full ISO timestamp of the last commit. The sitemap uses this rather than the
// bare date so indexnow.mjs can tell a second edit on the same day apart from
// no edit at all when it diffs the new sitemap against the deployed one.
// Commits whose subject starts with [typo] don't count: a corrected character is no new version of a page.
function gitLastModTime(filePath) { return gitTimes(filePath).last; }

// First commit date for a file (when it was added). Used as datePublished
// for Schema.org Article — Google differentiates published vs modified.
function gitFirstMod(filePath) { const t = gitTimes(filePath).first; return t ? t.slice(0, 10) : null; }

// path (file or folder) → { last, first }, read from the whole history in one call: a call a page took 6 s of a build.
let gitPaths = null;
function gitTimes(filePath) {
  if (!gitPaths) {
    gitPaths = new Map();
    try {
      const log = execSync("git -c core.quotepath=off log --no-renames --format=%x01%aI%x02%s --name-only -- grammar questions pages site build.js", { encoding: "utf-8", cwd: __dirname, maxBuffer: 1 << 28 });
      for (const c of log.split("\x01").slice(1)) {   // newest first
        const [head, ...files] = c.split("\n"), [at, subject] = head.split("\x02"), typo = subject.startsWith("[typo]"), seen = new Set();
        for (const f of files) for (let p = f; p && p !== "." && !seen.has(p); p = path.posix.dirname(p)) {
          seen.add(p);
          const x = gitPaths.get(p) || { last: null, first: null };
          if (!typo && !x.last) x.last = at;
          x.first = at; gitPaths.set(p, x);
        }
      }
    } catch (e) { console.warn("  no git dates: " + e.message.split("\n")[0]); }
  }
  return gitPaths.get(path.relative(__dirname, path.resolve(__dirname, filePath)).split(path.sep).join("/")) || { last: null, first: null };
}

// Estimate reading time in minutes from HTML content. Counts CJK characters
// only (Chinese + hiragana + katakana + CJK ext) — Latin tokens contribute
// little to reading load on a Chinese-language Japanese grammar page.
// 250 chars/min is a conservative pace for educational content with kanji.
function computeReadingTime(html) {
  const text = html.replace(/<[^>]+>/g, "");
  const cjk = (text.match(/[一-鿿぀-ヿ㐀-䶿]/g) || []).length;
  return Math.max(1, Math.ceil(cjk / 250));
}

function discoverFiles() {
  const groups = [];
  for (const { dir, label } of GRAMMAR_DIRS) {
    const abs = path.join(__dirname, dir);
    if (!fs.existsSync(abs)) continue;
    const files = fs
      .readdirSync(abs)
      .filter((f) => f.endsWith(".md"))
      // Plain code-unit order (lessons, then N*_grammar_list), except that
      // exam guides (jlpt-*) lead the guides group.
      .sort((a, b) => ((b === 'jlpt.md') - (a === 'jlpt.md')) || (/^jlpt-/.test(b) - /^jlpt-/.test(a)) || (a < b ? -1 : a > b ? 1 : 0));   // the JLPT hub, then the other JLPT guides
    if (files.length === 0) continue;
    groups.push({
      label,
      files: files.map((f) => ({
        id: f.replace(/\.md$/, "").replace(/^(lesson\d+).*/, "$1"),
        path: path.join(abs, f),
      })),
    });
  }
  return groups;
}

// Extract title from first heading
function extractTitle(md) {
  const m = md.match(/^#\s+(.+)/m);
  return m ? m[1].replace(/[#*]/g, "").trim() : "Untitled";
}

// Extract top-of-file :::zh block (before any ## heading).
// Used as the unique per-lesson SEO lead + meta description, replacing the
// templated "本课讲解 X 的接续规则…" boilerplate that triggers Google's
// "已抓取-未编入索引" judgement.
function extractTopLead(md) {
  const beforeH2 = md.split(/^## /m)[0];
  const m = beforeH2.match(/^:::zh\s*\n([\s\S]*?)^:::\s*$/m);
  if (!m) return null;
  return m[1].trim();
}

// For lessons without a hand-written top :::zh, fall back to the first
// prose :::zh block inside the first real grammar-point section. Each
// grammar point has a "接续/Conjugation" subsection with bullet-point
// rules — we skip those since they make awful meta descriptions. We
// also skip "本课单词表"-style vocabulary headings. What remains is
// usually the meaning/usage paragraph, which is unique per lesson.
function extractFirstMeaningZh(md) {
  const sections = md.split(/^## /m);
  for (let i = 1; i < sections.length; i++) {
    const sec = sections[i];
    const headerLine = sec.split("\n")[0];
    if (/单词表|単語表|Vocabulary/i.test(headerLine)) continue;
    const subSections = sec.split(/^### /m);
    for (let j = 1; j < subSections.length; j++) {
      const sub = subSections[j];
      const subHeader = sub.split("\n")[0];
      if (/^(接[续続]|Conjugation)/i.test(subHeader)) continue;
      const m = sub.match(/^:::zh\s*\n([\s\S]*?)^:::\s*$/m);
      if (m) return m[1].trim();
    }
  }
  return null;
}

// English counterparts of the two extractors above. The site targets English
// learners for SEO, so the meta description hook is taken from the lesson's
// :::en lead (or the first grammar point's :::en meaning) rather than :::zh.
function extractTopLeadEn(md) {
  const beforeH2 = md.split(/^## /m)[0];
  const m = beforeH2.match(/^:::en\s*\n([\s\S]*?)^:::\s*$/m);
  if (!m) return null;
  return m[1].trim();
}

function extractFirstMeaningEn(md) {
  const sections = md.split(/^## /m);
  for (let i = 1; i < sections.length; i++) {
    const sec = sections[i];
    const headerLine = sec.split("\n")[0];
    if (/单词表|単語表|Vocabulary/i.test(headerLine)) continue;
    const subSections = sec.split(/^### /m);
    for (let j = 1; j < subSections.length; j++) {
      const sub = subSections[j];
      const subHeader = sub.split("\n")[0];
      if (/^(接[续続]|Conjugation)/i.test(subHeader)) continue;
      const m = sub.match(/^:::en\s*\n([\s\S]*?)^:::\s*$/m);
      if (m) return m[1].trim();
    }
  }
  return null;
}

// Strip markdown formatting from extracted lead text for meta description use.
// Strips a leading "接续：…" line that some lessons put inside their first
// :::zh block before the actual examples/meaning.
function leadToPlainText(text, maxLen = 160) {
  let s = text;
  s = s.replace(/^\s*接[续続][:：][^\n]*\n+/, "");
  // A lesson may open with a direct answer for searchers (see lesson53); its
  // label is for the page, not for the search snippet.
  s = s.replace(/^\s*\*\*(Quick answer:|一句话答案：)\*\*\s*/, "");
  s = s
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > maxLen) s = s.slice(0, maxLen - 1) + "…";
  return s;
}

// Build a unique, keyword-bearing supplement from a lesson's actual grammar
// points + level. Used to lengthen meta descriptions that would otherwise be
// too short for SEO (Bing flags very short descriptions). Stays unique per
// page because every lesson covers different grammar points.
function buildDescSupplement(cleanPoints, level) {
  if (cleanPoints.length >= 2) {
    return `This lesson covers JLPT ${level} grammar ${cleanPoints.slice(0, 4).join(", ")}: conjugation, meaning, example sentences, and how to tell similar forms apart, with practice questions.`;
  }
  if (cleanPoints.length === 1) {
    return `This lesson explains the JLPT ${level} grammar point ${cleanPoints[0]} — its conjugation, meaning, and usage with example sentences, plus practice questions and answers.`;
  }
  return `Free JLPT ${level} Japanese grammar notes covering conjugation rules, meaning, usage, example sentences, and commonly confused points, with practice questions and answers.`;
}

// Generic, keyword-rich tail appended only when the combined description is
// still too short for SEO (Bing flags short descriptions). Leads with site
// features (单词表 / TTS 音频 / 间隔复习 / 在线学习) and the level so even lessons
// with one or two short grammar points reach Bing's recommended length. The
// unique hook + per-lesson supplement still carry the page's uniqueness.
function buildDescTail(level) {
  return `Includes a vocabulary list, native TTS audio on every example, and practice questions — study JLPT ${level} Japanese grammar online for free.`;
}

// Combine a (possibly short) hand-written hook with the templated supplement so
// the final meta description is descriptive enough for SEO without losing the
// unique lead. A hook already long enough is kept as-is; otherwise the
// supplement is appended. If the result is still below targetMin (Bing flags
// short meta descriptions), a keyword-rich tail is appended. Capped at maxLen
// with an ellipsis.
function buildLessonDesc(hook, cleanPoints, level, minLen = 110, maxLen = 158, targetMin = 135) {
  const cap = (s) => (s.length > maxLen ? s.slice(0, maxLen - 1) + "…" : s);
  // English-first separator: add ". " unless the hook already ends with
  // sentence-ending punctuation (English or CJK, since hooks may quote 日本語).
  const join = (a, b) => a + (/[.!?。！？…:：]$/.test(a) ? " " : ". ") + b;
  const supp = buildDescSupplement(cleanPoints, level);
  let out;
  if (!hook) out = supp;
  else if (hook.length >= minLen) out = hook;
  else out = join(hook, supp);
  if (out.length < targetMin) out = join(out, buildDescTail(level));
  return cap(out);
}

// Chinese <title> for a /zh/ page that has no hand-written seo-titles.js entry.
function buildLessonTitleZh(lesson, cleanPoints, level) {
  if (cleanPoints.length >= 2) return `${cleanPoints.slice(0, 2).join("・")} 用法与区别 | JLPT ${level} 日语语法`;
  if (cleanPoints.length === 1) return `${cleanPoints[0]} 用法详解 | JLPT ${level} 日语语法`;
  const zh = lesson.title.split("||")[0].replace(/^Lesson\s+\d+\s*[–—-]\s*/i, "").trim();
  return `${zh} | JLPT ${level} 日语语法笔记`;
}

// Chinese meta description: the lesson's own :::zh lead (or first meaning
// paragraph), topped up with a templated sentence when it runs short.
function buildLessonDescZh(lesson, cleanPoints, level) {
  const src = lesson.topLead || lesson.firstMeaningZh || "";
  let out = src ? leadToPlainText(src, 110) : "";
  if (out.length < 60) {
    const pts = cleanPoints.slice(0, 4).join("、");
    const supp = pts
      ? `本课讲解 JLPT ${level} 语法 ${pts} 的接续、含义、例句与易混辨析，附练习题和答案。`
      : `JLPT ${level} 日语语法笔记：接续规则、例句、辨析与练习题，免费在线学习。`;
    out = out ? out.replace(/[。.]?$/, "。") + supp : supp;
  }
  return out.length > 120 ? out.slice(0, 119) + "…" : out;
}

// Remove every element whose class list has `lang-<lang>`, matching nested
// tags of the same name so a <div class="lang-en"> takes its inner <div>s
// with it. Only call it on content markup, not on <script> bodies.
// Links to the companion podcast (podcast.jpnotes.dev): the reader's language
// copy (English at /, Chinese at /zh/), optionally pre-filtered by level, and
// tagged so the podcast's GA shows what jpnotes sends and from where
// (utm_content). Returned HTML-escaped, ready for an href.
function podcastUrl(en, content, level, show) {
  const p = new URLSearchParams();
  if (level) p.set("level", level);
  p.set("utm_source", "jpnotes");
  p.set("utm_medium", "web");
  p.set("utm_campaign", "listening");
  p.set("utm_content", content);
  // show "nihongo" = the all-Japanese second show, 日本語で聞くニュース (N3–N2)
  return `https://podcast.jpnotes.dev/${en ? "" : "zh/"}${show === "nihongo" ? "nihongo/" : ""}?${p}`.replace(/&/g, "&amp;");
}

// The two podcasts at the bottom of each listening page, easier show first
// for N5–N3, the all-Japanese one first for N2/N1.
function podcastBlock(L, level) {
  const lv = /^N[45]$/.test(level) ? "N5-N4" : "N4-N3", lvTxt = lv.replace("-", "–");
  const c = `listening-${level.toLowerCase()}`;
  const main = `<li>${L(`<a href="${podcastUrl(false, c, lv)}" target="_blank" rel="noopener"><b>Japanese Daily News</b></a>（${lvTxt}）：每天一则日语新闻，逐句讲解，附振假名和中文翻译。`, `<a href="${podcastUrl(true, c, lv)}" target="_blank" rel="noopener"><b>Japanese Daily News</b></a> (${lvTxt}): a Japanese news story every day, explained sentence by sentence, with furigana and a translation.`)}</li>`;
  const ja = `<li>${L(`<a href="${podcastUrl(false, c, null, "nihongo")}" target="_blank" rel="noopener"><b>日本語で聞くニュース</b></a>（N3–N2）：全日语播客，新闻用日语读一遍再用日语讲解，适合练整段听懂。${/^N[45]$/.test(level) ? "等你到了 N3 再来。" : ""}`, `<a href="${podcastUrl(true, c, null, "nihongo")}" target="_blank" rel="noopener"><b>日本語で聞くニュース</b></a> (N3–N2): an all-Japanese show — the news read and then talked through in Japanese, for following longer stretches.${/^N[45]$/.test(level) ? " One for when you reach N3." : ""}`)}</li>`;
  return `<ul>${/^N[12]$/.test(level) ? ja + main : main + ja}</ul>`;
}

function stripLangBlocks(html, lang) {
  const open = new RegExp(`<(span|div|p)\\b[^>]*\\bclass="(?:[^"]*\\s)?lang-${lang}(?:\\s[^"]*)?"[^>]*>`, "g");
  let out = "", i = 0, m;
  while ((m = open.exec(html))) {
    const tags = new RegExp(`<${m[1]}\\b[^>]*>|</${m[1]}>`, "g");
    tags.lastIndex = m.index + m[0].length;
    let depth = 1, t;
    while (depth && (t = tags.exec(html))) depth += t[0][1] === "/" ? -1 : 1;
    if (depth) break; // unbalanced markup: leave the rest untouched
    out += html.slice(i, m.index);
    i = open.lastIndex = tags.lastIndex;
  }
  return out + html.slice(i);
}

// Languages a lesson / checklist / guide is published in, one page each. The
// first is the default and lives at the root (/lessonNN/); the others at
// /<dir>lessonNN/. A page keeps only its own :::xx blocks (lang-xx), and the
// pages are tied together with hreflang. Adding a language: an entry here,
// :::xx blocks in the markdown, and its lang-xx CSS + preference handling.
const PAGE_LANGS = [
  { code: "en", dir: "", htmlLang: "en", hreflang: "en", ogLocale: "en_US" },
  { code: "zh", dir: "zh/", htmlLang: "zh-CN", hreflang: "zh-Hans", ogLocale: "zh_CN" },
];

// ─── Lesson page presentation ───
// Last pass over a lesson's HTML before it is written: markup for layout only.
// Every visible character stays where it was (textContent is unchanged), so
// ids, search, cross-links, the AI panel's section reading and SEO see the
// same text; earlier passes (search index, cross-link index) already ran.

// Call fn(inner, lang) for each top-level <span class="lang-xx"> in `html`
// (nested spans inside are kept whole); with none, fn(html, null).
function mapLangSpans(html, fn) {
  const open = /<span class="lang-(zh|en)">/g;
  let out = "", i = 0, m, any = false;
  while ((m = open.exec(html))) {
    const tags = /<span\b[^>]*>|<\/span>/g;
    tags.lastIndex = m.index + m[0].length;
    let depth = 1, t;
    while (depth && (t = tags.exec(html))) depth += t[0][1] === "/" ? -1 : 1;
    if (depth) return any ? out + html.slice(i) : fn(html, null);
    const inner = html.slice(m.index + m[0].length, t.index);
    out += html.slice(i, m.index) + m[0] + fn(inner, m[1]) + "</span>";
    i = open.lastIndex = tags.lastIndex;
    any = true;
  }
  return any ? out + html.slice(i) : fn(html, null);
}

const plainOf = (h) => h.replace(/<(rt|rp)>[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "");
const KANA_RE = /[぀-ゟ゠-ヿ]/;

// H1 "Lesson 61 – 程度・限定 — に過ぎない/にほかならない/…": a kicker line
// (第 61 课 · N2 / Lesson 61 · N2, outside the h1), the topic as the title and
// the patterns after " — " as chips. "Lesson NN – " and the " — " and "/"
// separators stay in the h1, visually hidden.
function presentLessonH1(html, lesson) {
  const num = (lesson.id.match(/^lesson(\d+)/) || [])[1];
  if (!num || !/^N[1-5]$/.test(lesson.level || "")) return html;
  const kana = num === "00";   // the kana chart is a reference page with its own sidebar row, not a lesson: no number
  return html.replace(/<h1>([\s\S]*?)<\/h1>/, (whole, content) => {
    if (!/^\s*(<span class="lang-zh">)?Lesson\s+\d+\s*[–—-]/.test(content)) return whole;
    const h1 = mapLangSpans(content, (inner) => {
      const pre = inner.match(/^Lesson\s+\d+\s*[–—-]\s*/);
      let rest = pre ? inner.slice(pre[0].length) : inner;
      const head = pre && !kana ? `<span class="visually-hidden">${pre[0]}</span>` : "";
      const sep = rest.indexOf(" — ");
      if (sep < 0 || !KANA_RE.test(plainOf(rest.slice(sep + 3)))) return `${head}<span class="h1-topic">${rest}</span>`;
      const topic = rest.slice(0, sep);
      let pats = rest.slice(sep + 3), sub = "";
      // "… — patterns — “Even If” in Japanese": the part after a second dash stays text.
      const sep2 = pats.indexOf(" — ");
      if (sep2 >= 0) { sub = `<span class="visually-hidden"> — </span><span class="h1-sub">${pats.slice(sep2 + 3)}</span>`; pats = pats.slice(0, sep2); }
      const chips = pats.split(/(\s*[/／]\s*)/).map((p, k) => (k % 2
        ? `<span class="visually-hidden">${p}</span>`
        : `<span class="h1-pat">${p}</span>`)).join("");
      return `${head}<span class="h1-topic">${topic}</span><span class="visually-hidden"> — </span><span class="h1-pats" lang="ja">${chips}</span>${sub}`;
    });
    const n = String(+num);
    const kicker = `<p class="lesson-kicker"><span class="lang-zh">${kana ? `${lesson.level} 入门` : `第 ${n} 课 · ${lesson.level}`}</span><span class="lang-en">${kana ? `${lesson.level} basics` : `Lesson ${n} · ${lesson.level}`}</span></p>`;
    return `${kicker}<h1 class="lesson-h1">${h1}</h1>`;
  });
}

// "## N. 〜pattern（gloss）": number, pattern, gloss as separate pieces.
function presentPointHeadings(html) {
  return html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (whole, attrs, content) => {
    let hit = false;
    const out = mapLangSpans(content, (inner) => {
      const nm = inner.match(/^(\d+[.．、])(\s*)/);
      if (!nm) return inner;
      hit = true;
      let body = inner.slice(nm[0].length), gloss = "";
      const gm = body.match(/(\s*)(（[^（）]*）|\([^()]*\))\s*$/);
      if (gm && gm.index > 0) { gloss = body.slice(gm.index + gm[1].length); body = body.slice(0, gm.index + gm[1].length); }
      // English side: the build's romaji follows the pattern.
      const ri = body.indexOf('<span class="romaji">');
      let pat = ri >= 0 ? body.slice(0, ri) : body, tail = ri >= 0 ? body.slice(ri) : "";
      const ws = pat.match(/\s*$/)[0];
      pat = pat.slice(0, pat.length - ws.length);
      const ja = !hasSC(plainOf(pat)) && KANA_RE.test(plainOf(pat)) ? ' lang="ja"' : "";
      return `<span class="gp-num">${nm[1]}</span>${nm[2]}<span class="gp-pat"${ja}>${pat}</span>${ws}${tail}`
        + (gloss ? `<span class="gp-gloss">${gloss}</span>` : "");
    });
    return hit ? `<h2${attrs.includes("class=") ? attrs.replace(/class="/, 'class="gp-head ') : attrs + ' class="gp-head"'}>${out}</h2>` : whole;
  });
}

// The vocabulary table folds away under a one-line summary (closed by
// default), the heading itself inside the summary so its anchor still works.
function presentVocab(html) {
  return html.replace(/<h2([^>]*\bid="[^"]*单词表[^"]*"[^>]*)>([\s\S]*?)<\/h2>\s*(<div class="table-scroll"><table class="word-table">[\s\S]*?<\/table><\/div>)/,
    (whole, attrs, content, table) => {
      const n = (table.match(/<tbody>([\s\S]*?)<\/tbody>/) || ["", ""])[1].split("<tr>").length - 1;
      if (!n) return whole;
      const count = `<span class="vocab-count"><span class="lang-zh">（${n} 个词）</span><span class="lang-en"> (${n} words)</span></span>`;
      return `<details class="vocab-fold"><summary><h2${attrs}>${content}</h2>${count}</summary>\n${table}\n</details>`;
    });
}

// A short bold pattern in a model sentence (≤ 8 characters) never breaks
// across lines.
function presentExamples(html) {
  return html.replace(/<li data-ja data-ex[^>]*>[\s\S]*?<\/li>/g, (li) =>
    li.replace(/<strong>([\s\S]*?)<\/strong>/g, (m, inner) => {
      const len = [...plainOf(inner).trim()].length;
      return len && len <= 8 ? `<strong class="nobr">${inner}</strong>` : m;
    }));
}

function presentLesson(html, lesson) {
  return presentExamples(presentVocab(presentPointHeadings(presentLessonH1(html, lesson))));
}

// Turn a rendered multilingual page into its `lang` copy: drop the other
// languages' blocks inside <main>, and (outside the root language) point
// links to pages that have a copy in this language at /<dir>… so readers and
// crawlers stay on the same side.
function localizePage(html, lang, ids) {
  const a = html.indexOf('<main id="content">');
  const b = html.indexOf("</main>", a);
  if (a >= 0 && b > a) {
    let main = html.slice(a, b);
    for (const other of PAGE_LANGS) if (other.code !== lang.code) main = stripLangBlocks(main, other.code);
    html = html.slice(0, a) + main + html.slice(b);
  }
  if (!lang.dir) return html;
  const origin = SITE.replace(/^(https?:\/\/[^/]+).*$/, "$1").replace(/[.]/g, "\\.");
  const link = new RegExp(`(<a\\b[^>]*?\\bhref=")(?:${origin})?${SITE_PATH}([A-Za-z0-9_-]+)/(?=[#"?])`, "g");
  return html.replace(link, (m, pre, id) => (ids.has(id) ? `${pre}${SITE_PATH}${lang.dir}${id}/` : m));
}

// URL bits for page `id` in language `lang`: canonical url, the <html>
// attributes (data-force-lang pins the UI language, data-alt-xx is where
// switching to xx goes) and hreflang links.
function langVariant(id, lang) {
  const others = PAGE_LANGS.filter(o => o !== lang);
  const at = (o) => `${SITE}${o.dir}${id}/`;
  return {
    id,
    url: at(lang),
    htmlAttrs: ` data-force-lang="${lang.code}"` + others.map(o => ` data-alt-${o.code}="${SITE_PATH}${o.dir}${id}/"`).join(""),
    hreflang: PAGE_LANGS.map(o => `\n<link rel="alternate" hreflang="${o.hreflang}" href="${at(o)}">`).join("")
      + `\n<link rel="alternate" hreflang="x-default" href="${at(PAGE_LANGS[0])}">`,
  };
}

// Write a page's copy in `lang` to dist/<dir><id>/index.html.
// One icon set: the emoji that label practice kinds and dates in generated
// text become Lucide line icons (the toolbar's set). Only text between tags in
// <body> is touched, never attributes, <head>, scripts or styles.
const ICO_SVG = (d) => `<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  "✍": ICO_SVG('<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>'),
  "🎧": ICO_SVG('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>'),
  "⏱": ICO_SVG('<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>'),
  "📖": ICO_SVG('<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>'),
  "🔤": ICO_SVG('<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>'),
  "🗂": ICO_SVG('<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>'),
  "📚": ICO_SVG('<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>'),
  "📅": ICO_SVG('<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>'),
  // notebook-pen: the 笔记 tab of the review bar (/my-notes/)
  "✎": ICO_SVG('<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>'),
};
const ICON_RE = new RegExp(`(${Object.keys(ICONS).join("|")})\\uFE0F?\\s?`, "gu");
// Structured data as one object: a list of schema objects becomes
// { "@context", "@graph": [...] } (2026-11-26). Same meaning for search
// engines, but some in-app / Safari scripts read r["@context"] from each
// ld+json block and threw on a bare array (GA js_error on the home page).
function ldGraph(html) {
  return html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (m, a, json, b) => {
    let v; try { v = JSON.parse(json); } catch (e) { return m; }
    if (!Array.isArray(v)) return m;
    const graph = v.map((o) => { const { ["@context"]: _c, ...rest } = o; return rest; });
    return a + JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") + b;
  });
}
function iconize(html) {
  const at = html.search(/<body[\s>]/i);
  if (at < 0) return html;
  const body = html.slice(at).replace(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)|>([^<]+)</gi,
    (m, block, text) => (block ? block : ">" + text.replace(ICON_RE, (x, e) => ICONS[e]) + "<"));
  return html.slice(0, at) + body;
}

// /discuss/ thread pages: helpers for the static copy (notes.js renders the live one).
// Threads = top-level notes with a title; replies in time order, the best answer first.
function dsThreads(list) {
  const kids = {};
  for (const n of list) if (n.re && !n.gone) (kids[n.re] = kids[n.re] || []).push(n);
  return list.filter((n) => !n.re && n.ti && !n.gone && /^[A-Za-z0-9_-]{6,24}$/.test(n.id))
    .map((th) => ({ th, rs: (kids[th.id] || []).sort((a, b) => (b.id === th.best) - (a.id === th.best) || a.at - b.at) }));
}
const dsEsc = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dsDate = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
function dsName(by, en) {
  by = by || {};
  if (by.o) return `<b>jpnotes</b>`;
  if (by.a) return `<b>${en ? "A reader" : "一位读者"}</b>`;
  return `<b>${dsEsc(by.n || (en ? "Reader " : "读者 ") + (by.tag || ""))}</b>${by.gh ? (en ? " (from GitHub)" : "（GitHub 旧评论）") : ""}`;
}
function dsAuthor(by, en) {
  by = by || {};
  if (by.o) return { "@type": "Organization", name: "jpnotes", url: SITE + (en ? "" : "zh/") + "about/" };
  return { "@type": "Person", name: by.a ? (en ? "A reader" : "一位读者") : by.n || (en ? "Reader " : "读者 ") + (by.tag || "") };
}
// Same rules as notes.js rich(): only the owner's posts carry links.
const DS_LINK_RE = /\[([^\]\n]{1,80})\]\(((?:https?:\/\/|\/)[^\s)]+)\)|(https?:\/\/[^\s<>()（）「」、。，]+)|\b((?:[a-z0-9-]+\.)+(?:com|dev|jp|net|org|io)(?:\/[^\s<>()（）「」、。，]*)?)/gi;
function dsRich(n) {
  // 〔题目 n3-l40-005〕 → a link that opens the question (as notes.js qref()).
  const text = (t) => dsEsc(t).replace(/〔(题目|Question) (n([1-5])-[a-z0-9-]{3,30})〕/g, (m, w, id, lv) => `<a href="${SITE_PATH}${w === "题目" ? "zh/" : ""}n${lv}-practice/#q=${id}">${w === "题目" ? "看这道题" : "See the question"}</a>`).replace(/\n/g, "<br>");
  if (!n.by || !n.by.o) return text(n.b);
  const b = String(n.b); let out = "", last = 0, m; DS_LINK_RE.lastIndex = 0;
  while ((m = DS_LINK_RE.exec(b))) {
    let label = m[1], href = m[2], end = DS_LINK_RE.lastIndex;
    if (!href) { const raw = m[3] || m[4], tr = raw.replace(/[.,;:!?]+$/, ""); end -= raw.length - tr.length; label = tr; href = m[3] ? tr : "https://" + tr; }
    const ext = !/^\/(?!\/)/.test(href);
    out += text(b.slice(last, m.index)) + `<a href="${dsEsc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${dsEsc(label)}</a>`;
    last = end; DS_LINK_RE.lastIndex = end;
  }
  return out + text(b.slice(last));
}

// Pages with a comment section, and their short names per language (from
// <title>): /discuss/ lists the ones that have public comments.
const COMMENT_PAGES = {};
// /discuss/ threads with their own page (/discuss/t/<id>/, /zh/discuss/t/<id>/), for the sitemap: [path, lastmod, lang].
const DISCUSS_THREADS = [];
// The public /discuss/ notes per board language, fetched once at the start of main() (fetchDiscuss).
const DS_DATA = {};
async function fetchDiscuss() {
  const notesApi = (NOTES_SRC.match(/^https?:\/\/[^/]+/) || [])[0];
  if (!notesApi || process.env.DISCUSS_FETCH === "0") return;
  for (const code of ["en", "zh"]) {
    try {
      const r = await fetch(`${notesApi}/pub/p-discuss${code === "zh" ? "-zh" : ""}`, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      DS_DATA[code] = (await r.json()).notes || [];
    } catch (e) { console.warn(`  ⚠ /discuss/ threads (${code}) not fetched: ${e.message}`); }
  }
}
// Under every lesson: the board's latest threads (both languages; localizePage keeps one). Site-feedback threads left out.
const DS_BOARD_NAMES = { say: ["怎么说", "How do you say…"], natural: ["这句自然吗", "Does this sound natural?"], nihongo: ["用日语写", "Write in Japanese"], grammar: ["语法问题", "Grammar"], jlpt: ["JLPT 备考", "JLPT prep"], work: ["在日本工作", "Working in Japan"], life: ["在日本生活", "Life in Japan"], chat: ["闲聊", "Free talk"], site: ["本站反馈", "Site feedback"] };
function dsLatestHtml(line) {   // line: under a grammar lesson, one link + the threads folded
  const part = (code) => {
    const en = code === "en", dir = en ? "" : "zh/";
    const items = dsThreads(DS_DATA[code] || []).filter((x) => x.th.bd !== "site")
      .map((x) => ({ ...x, last: Math.max(x.th.at, ...x.rs.map((r) => r.at)) })).sort((a, b) => b.last - a.last).slice(0, 3);
    if (!items.length) return "";
    const li = items.map(({ th, rs }) => `<li><a href="${SITE_PATH}${dir}discuss/t/${th.id}/" data-ds-latest>${dsEsc(th.ti)}</a><small>${(DS_BOARD_NAMES[th.bd] || DS_BOARD_NAMES.chat)[en ? 1 : 0]}${rs.length ? ` · ${en ? `${rs.length} ${rs.length === 1 ? "reply" : "replies"}` : `${rs.length} 条回复`}` : ""}</small></li>`).join("");
    if (line) return `<div class="lang-${code}"><a class="ds-more" href="${SITE_PATH}${dir}discuss/" data-ds-latest>${en ? "Questions about Japanese? Go to the discussion board →" : "前往讨论区，交流日语学习问题 →"}</a><details class="le-fold" data-le="board"><summary>${en ? "Recent threads" : "最近的帖子"}</summary><ul>${li}</ul></details></div>`;
    return `<div class="lang-${code}"><h2>${en ? "Latest on the discussion board" : "讨论区最新"}</h2><ul>${li}</ul><a class="ds-more" href="${SITE_PATH}${dir}discuss/" data-ds-latest>${en ? "Ask a question or join in →" : "去讨论区提问、聊聊 →"}</a></div>`;
  };
  const h = part("zh") + part("en");
  return h ? `<style>body.quiz-busy .ds-latest{display:none}.ds-latest{margin:2rem 0 1rem;padding:1rem 1.2rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}.ds-latest h2{font-size:1.05rem;margin:0 0 .5rem}.ds-latest ul{list-style:none;margin:0 0 .6rem;padding:0}.ds-latest li{padding:.35rem 0;border-bottom:1px solid var(--border)}.ds-latest li:last-child{border-bottom:0}.ds-latest li a{color:var(--text-strong);text-decoration:none}.ds-latest li a:hover{color:var(--link)}.ds-latest small{display:block;color:var(--text-muted);font-size:.82rem}.ds-latest .ds-more{font-size:.92rem}</style><section class="ds-latest${line ? " ds-line" : ""}">${h}</section>` : "";
}
// The end of a page that is neither a lesson nor a practice page (level overviews, lists): comments + the board.
function pageTalk(id) { return `${commentBox(id.toLowerCase(), "general")}<div id="quiz-feedback"></div>${NOTES_SRC ? dsLatestHtml() : ""}`; }
// Who made the questions and how they were checked: one line under a practice page (Google's "who / how", 2026-12-22).
function quizByline(en) {
  const u = `${SITE_PATH}${en ? "" : "zh/"}about/`;
  return `<p class="q-by">${en ? `Questions by <a href="${u}#author" rel="author">jpnotes</a>, written with AI assistance · <a href="${u}#how">how they were made and checked</a>` : `题目作者：<a href="${u}#author" rel="author">jpnotes</a>，由 AI 辅助编写 · <a href="${u}#how">怎么写、怎么检查</a>`}</p>`;
}
function writeLangPage(id, lang, html) {
  const cid = id.toLowerCase();
  if (html.includes(`data-nt="p:${cid}"`) && id !== "discuss") {
    const tt = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || id;
    (COMMENT_PAGES[cid] = COMMENT_PAGES[cid] || {})[lang.code] = id === "guides" ? (lang.code === "en" ? "Guides" : "专题") : tt.replace(/&amp;/g, "&").split(/ [—|–-] | \| |[:：]/)[0].trim().slice(0, 60);
  }
  const dir = path.join(__dirname, "dist", lang.dir, id);
  fs.mkdirSync(dir, { recursive: true });
  // Bing mostly ignores hreflang and goes by the declared language, so every
  // copy also states it here (without this, Chinese queries landed on the
  // English /N2/ etc. in Bing, shown with a "Translate this result" link).
  if (!/http-equiv="Content-Language"/i.test(html)) {
    const meta = `<meta http-equiv="Content-Language" content="${lang.htmlLang}">`;
    html = /<meta charset="[^"]*">/i.test(html)
      ? html.replace(/<meta charset="[^"]*">/i, (m) => `${m}\n${meta}`)
      : html.replace(/<head>/i, `<head>\n${meta}`);
  }
  html = speakDev(id, lang, mineHead(id, lang, moduleHead(id, lang, skillTabs(id, lang, crumbs(id, lang, html)))));
  // Links inside the site carry no host: a preview copy (pre.jpnotes.dev, localhost) must not send its reader to the live site.
  html = html.replace(new RegExp(`(<a\\b[^>]*?\\bhref=")${SITE.replace(/[.]/g, "\\.")}`, "g"), (m, pre) => pre + SITE_PATH);
  // The test-tips guide: level chips + practice links (site/tips-level.js, inlined after iconize so its strings stay as written).
  let out = ldGraph(iconize(html));
  if (id === "jlpt-test-tips") out = out.replace(/<\/body>/i, () => `<script>${fs.readFileSync(path.join(__dirname, "site", "tips-level.js"), "utf-8")}</script>\n</body>`);
  // ```prompt blocks (text to paste into another app, e.g. the AI speaking prompts guide): wrapped lines and a copy button.
  if (out.includes('<pre><code class="language-prompt">')) {
    out = out.replace(/<pre><code class="language-prompt">/g, () => `<pre class="prompt"><button type="button" class="prompt-copy">${lang.code === "en" ? "Copy" : "复制"}</button><code>`)
      .replace(/<div class="pp-lv" data-pp hidden>/, `<div class="pp-lv" data-pp="${lang.code}" hidden>`)
      .replace(/<\/body>/i, () => `<script>${PROMPT_COPY_JS}</script>\n</body>`);
  }
  // The speaking prompts page: the copy button sits in each way's row, the prompt opens on demand.
  if (out.includes('<details class="pp"')) out = out
    .replace(/(<details class="pp"[^>]*><summary>[\s\S]*?)(<\/summary>\s*<pre class="prompt">)(<button[^>]*>[^<]*<\/button>)/g, (m, a, b, btn) => `${a}${btn}${b}`);
  if (out.includes('<pre><code class="language-kana">')) out = kanaPage(out, lang);
  fs.writeFileSync(path.join(dir, "index.html"), out, "utf-8");
}

// ```kana blocks (the syllabary page, lesson00): `seion` / `seion-kata` /
// `dakuon` / `yoon` → a chart of buttons (tap = hear it, row label = hear the
// row, あ / ア switch, romaji on / off), `quiz` → the kana quiz. Real tables of
// real kana, so the page reads the same without its script. Data: lib/kana.js;
// sounds: audio/kana/index.json (tools/kana-audio.py), a cell gets no sound
// while its file is missing. Script site/kana.js.
const KANA = require("./lib/kana.js");
const KANA_SPK = '<svg class="kr-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
// The reader's saved choice of script and romaji (site/kana.js, localStorage jp_kana) before the first paint.
const KANA_EARLY = `try{var s=JSON.parse(localStorage.getItem('jp_kana'))||{},d=document.documentElement;d.setAttribute('data-km',s.m==='h'||s.m==='k'?s.m:'b');if(s.r===0)d.setAttribute('data-kr','0')}catch(e){document.documentElement.setAttribute('data-km','b')}`;
// The kana page's own frame (2026-12-19, aileen's layout for the page searchers land on): a short head
// with the two things to do, a bar of in-page links that stays under the site's header, the verb section
// as further reading after the questions, and a card that leads on to lesson 1. Everything stays in the
// HTML under the addresses it had — the headings keep their ids, which come from the Chinese text.
const KANA_IDS = { seion: "平假名表：清音（基本_46_个）", daku: "浊音・半浊音表", yoon: "拗音表", quiz: "认假名小测验", rules: "特殊发音规则", verbs: "五十音图与动词变形的关系", faq: "五十音图常见问题" };
function kanaFrame(html, lang, o) {
  const T = o.T, zh = lang.code !== "en", pre = zh ? "/zh" : "";
  const must = (cond, what) => { if (!cond) throw new Error("kana page: " + what + " not found — the lesson template changed"); };
  // 1. previous / next only at the page's end
  must(/<nav class="prev-next prev-next-top"/.test(html), "the top previous / next");
  html = html.replace(/\s*<nav class="prev-next prev-next-top"[\s\S]*?<\/nav>/, "");
  // 2. updated / reading time go to the foot of the lesson; share is an icon beside the title
  const meta = html.match(/<div class="lesson-meta">([\s\S]*?)<\/div>\n?/);
  must(meta, "the lesson's date line");
  html = html.replace(meta[0], "");
  const metaFoot = `<p class="lesson-meta kn-meta">${meta[1].replace(/\s*<button type="button" class="lesson-share"[\s\S]*?<\/button>/, "")}</p>`;
  const share = `<button type="button" class="lesson-share kn-share" data-jp-share="lesson" aria-label="${T("分享这一页", "Share this page")}" title="${T("分享这一页", "Share this page")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/></svg></button>`;
  // the title: the name people search for, large; the rest of it as a second, quieter line
  must(/<h1 class="lesson-h1">[\s\S]*?<span class="h1-topic">[^<]*<\/span>[\s\S]*?<\/h1>/.test(html), "the title");
  html = html.replace(/(<h1 class="lesson-h1">[\s\S]*?)<span class="h1-topic">[^<]*<\/span>/, (m, a) => `${a}<span class="h1-topic">${T("日语五十音图", "Hiragana & Katakana Chart")}</span> <span class="kn-h1s">${T("平假名・片假名对照表", "Gojūon, the kana table")}</span>`)
    .replace(/(<h1 class="lesson-h1">[\s\S]*?<\/h1>)/, (m) => `<div class="kn-h">${m}%%KN_CTA%%${share}</div>`);
  must(html.includes('<div id="wt"'), "the end of the lesson");
  html = html.replace('<div id="wt"', () => metaFoot + '\n<div id="wt"');
  // 3. the two things to do, then the in-page links (the rule under the lead goes)
  const link = (id, t) => `<a href="#${id}">${t}</a>`;
  const cta = `<p class="kn-cta"><a class="kn-btn kn-btn-1" href="#${KANA_IDS.quiz}" data-kn="quiz">${T("开始假名测验", "Start the quiz")}</a>`
    + `<a class="kn-btn" href="/kana/${o.sf}.pdf" download data-ks="pdf" data-kn="pdf">${T("下载打印版", "Printable PDF")}</a></p>`;
  const nav = `<nav class="kn-nav" aria-label="${T("本页内容", "On this page")}"><div class="kn-nav-in">`
    + link(KANA_IDS.seion, T("清音", "Basic 46")) + link(KANA_IDS.daku, T("浊音・半浊音", "Voiced")) + link(KANA_IDS.yoon, T("拗音", "Combined"))
    + link(KANA_IDS.rules, T("发音规则", "Pronunciation")) + link(KANA_IDS.faq, T("常见问题", "Questions")) + `</div></nav>`
    // One display setting for every chart (V1.2, aileen 12-20): under the links, sticky with them on a wide screen
    // while a chart is in view, in the page's flow on a phone. kana.js keeps <html data-km / data-kr> and jp_kana.
    + `<div class="kn-set" role="group" aria-label="${T("假名显示设置", "How the kana are shown")}"><span class="kc-seg" role="group" aria-label="${T("显示哪种文字", "Script shown")}">`
    + [["h", T("平假名", "Hiragana")], ["k", T("片假名", "Katakana")], ["b", T("对照", "Both")]].map(([v, t]) => `<button type="button" data-act="mode" data-k="${v}" aria-pressed="${v === "b"}">${t}</button>`).join("")
    + `</span><label class="kc-sw"><input type="checkbox" data-act="romaji" checked><i aria-hidden="true"></i>${T("罗马音", "Romaji")}</label></div>`;
  const lead = html.match(/(<div class="lang-(?:zh|en) seo-lead"[^>]*>[\s\S]*?<\/div>)\s*<hr>\s*(?=<h2 id=")/);
  must(lead, "the opening paragraph");
  html = html.replace(lead[0], () => `${lead[1]}\n${nav}\n`).replace("%%KN_CTA%%", () => cta);   // the buttons sit beside the title on a wide screen, under it on a phone
  // 4. the first chart's heading names the script on show (kana.js rewrites .kn-ht with the choice)
  const h2 = new RegExp(`(<h2 id="${KANA_IDS.seion}">\\s*<span class="lang-(?:zh|en)">)[^：—<]*`);
  must(h2.test(html), "the first chart's heading");
  html = html.replace(h2, (m, a) => `${a}<span class="kn-ht">${o.heads.b}</span>${zh ? "" : " "}`);
  // the katakana chart had a section of its own until 12-20 (#片假名表): its address now lands on this chart
  html = html.replace(`<h2 id="${KANA_IDS.seion}">`, (m) => `<span id="片假名表" class="kn-old" aria-hidden="true"></span>\n${m}`);
  // 5. the verb section moves behind the questions, folded, as further reading; then the way on
  // (a section starts at the rule above its heading when the source has one)
  const at = (id) => { const i = html.indexOf(`<h2 id="${id}">`); must(i >= 0, "section " + id); const j = html.lastIndexOf("<hr>", i); return j >= 0 && i - j < 12 ? j : i; };
  const v0 = at(KANA_IDS.verbs), f0 = at(KANA_IDS.faq), f1 = html.indexOf('<p class="lesson-meta kn-meta">');
  must(v0 < f0 && f1 > f0, "the order of the last sections");
  const verbs = html.slice(v0, f0).replace(/^<hr>\s*/, ""), faq = html.slice(f0, f1).replace(/^(?!<hr>)/, "<hr>\n");
  const vh = verbs.match(/^<h2 id="[^"]*">[\s\S]*?<\/h2>/);
  must(vh, "the verb section's heading");
  const adv = `<details class="kn-adv"><summary><span class="kn-adv-k">${T("进阶", "Further reading")}</span>${vh[0]}<span class="kn-adv-n">${T("学到动词变形时再看也不迟", "worth coming back to when you reach verb forms")}</span></summary>\n<div class="kn-adv-b">${verbs.slice(vh[0].length)}</div></details>\n`;
  // (.next-step: clicks are counted as next_step {to}, as for the box this card replaces)
  const next = `<aside class="kn-next next-step" aria-label="${T("下一步", "Next step")}"><div class="kn-next-t"><p class="kn-next-k">${T("下一步", "Next step")}</p>`
    + `<p class="kn-next-h">${T("学习你的第一个日语句子", "Learn your first Japanese sentence")}</p>`
    + `<p class="kn-next-d">${T("开始认识 です、は、が 和基础助词。假名能慢慢读出来就可以开始，课文里每个汉字都标了读音。", "Meet です, は, が and the basic particles. Start as soon as you can sound the kana out slowly — every kanji in the lessons has its reading.")}</p></div>`
    // the second action opens the kana quiz's settings dialog (kana.js catches [data-kn="quiz"])
    + `<p class="kn-next-a"><a class="kn-btn kn-btn-1" href="${pre}/lesson01/">${T("开始 N5 第 1 课", "Start N5 Lesson 1")}</a><a class="kn-btn" href="#${KANA_IDS.quiz}" data-kn="quiz" data-kn-via="next">${T("继续巩固假名", "Keep practising kana")}</a></p></aside>\n`;
  html = html.slice(0, v0) + faq + "<hr>\n" + adv + next + html.slice(f1);
  // 6. the level: this page is the start of Japanese, whatever level the reader prepares for (the kicker only;
  // the sidebar's level is the reader's own and is not changed by this page)
  must(/<p class="lesson-kicker"><span class="lang-(?:zh|en)">[^<]*<\/span><\/p>/.test(html), "the kicker");
  html = html.replace(/(<p class="lesson-kicker"><span class="lang-(?:zh|en)">)[^<]*/, (m, a) => a + T("日语基础", "Japanese basics"));
  // what comes after the article (related grammar, material) is lessonEnd()'s, as on every lesson (12-22)
  return html;
}
function kanaPage(html, lang) {
  const en = lang.code === "en";
  const T = (zh, e) => (en ? e : zh);
  let files = {};
  try { files = JSON.parse(fs.readFileSync(path.join(__dirname, "audio", "kana", "index.json"), "utf-8")); } catch (e) {}
  const cell = (c, k) => {
    if (!c) return "<td></td>";
    const s = KANA.sound(c[0], c[1]);
    // Both scripts are in the page: the chart's own on top (.kc-k), the other beside it (.kc-k2); which
    // of them shows is CSS on <html data-km> (b both, h hiragana, k katakana), set before the first paint.
    const kk = KANA.kata(c[0]);
    return `<td><button type="button" class="kc" data-h="${c[0]}" data-s="${s}"${files[s] ? "" : " disabled"}><span class="kc-kk" lang="ja"><span class="kc-k">${k ? kk : c[0]}</span><span class="kc-k2">${k ? c[0] : kk}</span></span><span class="kc-r">${c[1]}</span></button></td>`;
  };
  const chart = (name) => {
    const k = name === "seion-kata";
    const grid = name === "dakuon" ? KANA.DAKUON : name === "yoon" ? KANA.YOON : KANA.SEION;
    const w = name === "yoon" ? 3 : 5;
    const head = name === "yoon"
      ? ["ya", "yu", "yo"].map((v, i) => `<th scope="col">${T("ゃゅょ"[i], v)}</th>`).join("")
      : ["a", "i", "u", "e", "o"].map((v, i) => `<th scope="col">${T("あいうえお"[i] + "段", v)}</th>`).join("");
    let rows = "";
    for (let i = 0; i < grid.length; i += w) {
      const r = grid.slice(i, i + w), first = r.find(Boolean);
      const isN = first[0] === "ん";
      const h = isN ? "" : name === "yoon" ? first[0] : first[0].slice(0, 1);
      const label = isN ? T("拨音", "n") : `${k ? KANA.kata(h) : `<span class="km-nk">${h}</span><span class="km-k">${KANA.kata(h)}</span>`}${T("行", "")}`;
      rows += `<tr><th scope="row"><button type="button" class="kr" data-h="${h}" title="${T("听这一行", "Play this row")}" aria-label="${T("听这一行：", "Play this row: ")}${isN ? "ん" : h}"><span class="kr-k" lang="ja">${label}</span>${KANA_SPK}</button></th>${(isN ? r.slice(0, 1) : r).map((c) => cell(c, k)).join("")}${isN ? `<td colspan="${w - 1}"></td>` : ""}</tr>`;
    }
    // The script and romaji are set once for the page (.kn-set, kanaFrame). Above the first chart, one line
    // says how a cell reads in the mode on show (CSS picks the line by <html data-km>).
    const hint = name === "seion" ? `<p class="kc-tip"><span class="kt-b">${T("对照模式：左边平假名，右边片假名，下面是罗马音。", "Both: hiragana on the left, katakana on the right, romaji below.")}</span>`
      + `${T("点假名看卡片、听发音，点行名听整行。", "Tap a kana for its card and sound, a row label for the whole row.")}</p>` : "";
    return `<div class="kana-chart${name === "yoon" ? " kc-yoon" : ""}" data-script="h">${hint}`
      + `<div class="table-scroll"><table class="kc-t"><thead><tr><td></td>${head}</tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };
  const quiz = `<div id="kana-quiz" class="kana-quiz"><p class="kq-note">${T("小测验要开启 JavaScript。", "The quiz needs JavaScript.")}</p></div>`;
  // The A4 chart (site/kana/, drawn by tools/kana-sheet.js from the same lib/kana.js).
  const sf = T("gojuon-chart-zh", "hiragana-katakana-chart"), salt = T("日语五十音图：平假名、片假名、罗马音对照表，含浊音、半浊音和拗音（A4 打印版）", "Hiragana and katakana chart with romaji, including dakuten, handakuten and yōon (printable A4)");
  const sheet = `<figure id="kana-sheet" class="kana-sheet"><a href="/kana/${sf}.png" data-ks="view"><img src="/kana/${sf}.png" alt="${salt}" width="1588" height="2244" loading="lazy" decoding="async"></a>`
    + `<figcaption><p>${T("一张 A4 纸，平假名、片假名、罗马音都有，手写体字形。可以自由打印，给学生用也行。", "One A4 page with hiragana, katakana and romaji, in letter shapes as written by hand. Print it freely, for a class too.")}</p>`
    + `<p><a class="ks-btn" href="/kana/${sf}.pdf" download data-ks="pdf">${T("下载 PDF", "Download PDF")}</a> <a href="/kana/${sf}.png" download data-ks="png">${T("下载图片", "Download image")}</a></p></figcaption></figure>`;
  let cards = {};
  try { cards = JSON.parse(fs.readFileSync(path.join(__dirname, "lib", "kana-cards.json"), "utf-8")); } catch (e) {}
  // Only this page's language goes to the page.
  const pick = (o) => (o && typeof o === "object" && "zh" in o && "en" in o ? (en ? o.en : o.zh) : o);
  for (const k in cards) {
    const c = cards[k];
    if (c.t) c.t = pick(c.t);
    if (c.w) c.w = c.w.map((w) => ({ k: w.k, j: w.j, m: en ? w.en : w.zh, pos: w.pos }));
  }
  Object.assign(files, require('./audio/kana/words.json'));
  // Words of the pronunciation rules (V1.2): the level word lists' clips (tools/word-audio.py, each heard by a
  // listener before it was kept), played from the audio host's words/. A word without a clip gets no button.
  const wa = {};
  for (const lv of ["n5", "n4", "n3", "n2", "n1"]) { try { const j = JSON.parse(fs.readFileSync(path.join(__dirname, "questions", "word-list", "audio", lv + ".json"), "utf-8")); for (const k in j) if (!(k in wa) && j[k] && j[k][0]) wa[k] = j[k][0]; } catch (e) {} }
  const ruleClip = (key) => { const id = wa[key]; if (!id) return null; files["r:" + key] = "/words/" + id + ".mp3"; return "r:" + key; };
  const KSAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
  // pairs that differ in one beat: [shown with the beat in [], word|reading of the clip, zh, en]
  const PAIRS = {
    long: [[["おばさん", "おばさん|おばさん", "阿姨", "aunt"], ["おば[あ]さん", "おばあさん|おばあさん", "奶奶", "grandmother"]],
           [["おじさん", "おじさん|おじさん", "叔叔", "uncle"], ["おじ[い]さん", "おじいさん|おじいさん", "爷爷", "grandfather"]],
           [["ビル", "ビル|ビル", "大楼", "building"], ["ビ[ー]ル", "ビール|ビール", "啤酒", "beer"]]],
    soku: [[["おと", "音|おと", "声音", "sound"], ["お[っ]と", "夫|おっと", "丈夫", "husband"]]],
  };
  const pairWord = ([w, key, zh, e]) => {
    const id = ruleClip(key), shown = w.replace(/\[([^\]]+)\]/, '<mark>$1</mark>');
    return id ? `<button type="button" class="kp-w" data-s="${id}" aria-label="${T("听 ", "Play ")}${w.replace(/[\[\]]/g, "")}"><span class="kp-i">${KSAY}</span><span class="kp-j" lang="ja">${shown}</span><span class="kp-m">${T(zh, e)}</span></button>`
      : `<span class="kp-w kp-none"><span class="kp-j" lang="ja">${shown}</span><span class="kp-m">${T(zh, e)}</span></span>`;
  };
  const pairs = (k) => `<div class="kp" role="list" aria-label="${T("听一听区别", "Hear the difference")}">` + (PAIRS[k] || []).map((pr) => `<div class="kp-row" role="listitem">${pairWord(pr[0])}<span class="kp-vs" aria-hidden="true">≠</span>${pairWord(pr[1])}</div>`).join("") + `</div>`;
  // the rules' own examples: a play button before each word that has a clip
  const RULE_WORDS = [["おかあさん", "お母さん|おかあさん"], ["おにいさん", "お兄さん|おにいさん"], ["コーヒー", "コーヒー|コーヒー"], ["きって", "切手|きって"], ["がっこう", "学校|がっこう"], ["ざっし", "雑誌|ざっし"], ["いっぱい", "いっぱい|いっぱい"], ["にほん", "日本|にほん"], ["せんせい", "先生|せんせい"], ["しんぶん", "新聞|しんぶん"]];
  const data = { base: AUDIO_BASE, files, strokes: require('./lib/kana-strokes.json').paths, seion: KANA.SEION, dakuon: KANA.DAKUON, yoon: KANA.YOON, cards,
    heads: { b: T("平假名・片假名表", "Hiragana & Katakana"), h: T("平假名表", "Hiragana Chart"), k: T("片假名表", "Katakana Chart") } };
  html = kanaFrame(html, lang, { T, sf, heads: data.heads });
  // The notes under the charts are Chinese explanations (in the page's Chinese block): no furigana there —
  // the build had read 半浊音 = は行… as Japanese because of its kana (行 came out as あるき).
  const qAt = html.indexOf(`<h2 id="${KANA_IDS.quiz}">`);
  if (qAt > 0) html = html.slice(0, qAt).replace(/(<div class="lang-zh"[^>]*>\s*)<blockquote data-ja>([\s\S]*?)<\/blockquote>/g, (m, a, b) => `${a}<blockquote>${b.replace(/<ruby>([^<]*)<rp>[^<]*<\/rp><rt>[^<]*<\/rt><rp>[^<]*<\/rp><\/ruby>/g, "$1")}</blockquote>`) + html.slice(qAt);
  // The rules' examples: a play button where a clip exists
  const r0 = html.indexOf(`<h2 id="${KANA_IDS.rules}">`), r1 = html.indexOf(`<h2 id="${KANA_IDS.faq}">`);
  if (r0 > 0 && r1 > r0) html = html.slice(0, r0) + html.slice(r0, r1).replace(/<li data-ja>([\s\S]*?)<\/li>/g, (m, body) => {
    const txt = body.replace(/<[^>]+>/g, ""), hit = RULE_WORDS.find(([w]) => txt.includes(w)), id = hit && ruleClip(hit[1]);
    return id ? `<li data-ja class="kp-li"><button type="button" class="kp-say" data-s="${id}" aria-label="${T("听 ", "Play ")}${hit[0]}">${KSAY}</button><span>${body}</span></li>` : `<li data-ja class="kp-li"><span class="kp-say kp-none" aria-hidden="true"></span><span>${body}</span></li>`;
  }) + html.slice(r1);
  return html
    .replace(/<pre><code class="language-kana">\s*([\w-]+)\s*<\/code><\/pre>/g, (m, name) => (name === "quiz" ? quiz : name === "sheet" ? sheet : name.startsWith("pairs-") ? pairs(name.slice(6)) : chart(name)))
    .replace(/<\/head>/i, () => `<style>${minifyCss(KANA_CSS)}</style>\n<script>${KANA_EARLY}</script>\n</head>`)
    .replace(/<\/body>/i, () => `<script>window.JP_KANA=${JSON.stringify(data)};\n${fs.readFileSync(path.join(__dirname, "site", "kana.js"), "utf-8")}</script>\n</body>`);
}
const KANA_CSS = `
.kana-sheet{display:flex;gap:1.2rem;align-items:center;margin:1rem 0;scroll-margin-top:5rem}
.kana-sheet img{display:block;width:210px;height:auto;border:1px solid var(--border);border-radius:6px;background:#fff}
.kana-sheet figcaption{flex:1;min-width:0}
.ks-btn{display:inline-block;padding:.45rem 1rem;border-radius:8px;background:var(--ui);color:var(--ui-on)!important;text-decoration:none;font-weight:600}
.kana-sheet figcaption a{white-space:nowrap}
.kana-sheet figcaption p:last-child{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .8rem}
@media (max-width:520px){.kana-sheet{gap:.9rem}.kana-sheet img{width:130px}.ks-btn{padding:.45rem .7rem}}
@media (max-width:350px){.kana-sheet img{width:96px}}
.kc-card-row td{padding:0!important}
/* The card lines up with the kana cells, not with the row labels; on a narrow screen it needs the whole width. */
.kana-chart{container-type:inline-size}
@container (min-width:521px){.kc-card-row td{padding-left:calc(4.6rem + 6px)!important}}
/* Chinese notes in a Chinese font: the page's Japanese font lacks simplified characters, which then came out bolder. */
html[lang^="zh"] .kcard{font-family:"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif}
.kcard [lang="ja"]{font-family:"Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif}
.k-writing{display:flex;gap:.5rem}
.k-write{position:relative;font:inherit;color:var(--ui);background:none;padding:0;border:none;cursor:pointer;min-width:0;flex:1;max-width:6rem}
.k-write span{display:flex;background:var(--surface-2);border:1px solid var(--border);border-radius:9px;overflow:hidden}
.k-write svg{min-width:0;width:100%;max-height:6rem;fill:none;stroke:currentColor;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.k-write i{position:absolute;right:.3rem;bottom:.15rem;font-style:normal;font-size:.8rem;line-height:1;opacity:.55}
.k-write:hover i{opacity:1}
.k-write:hover span{border-color:var(--ui)}
.k-write .guides{stroke-dasharray:3 4;stroke-width:1;opacity:.28}
.k-write .ink{stroke-dasharray:1;stroke-dashoffset:0}
.k-word{display:grid;place-items:center;cursor:pointer;background:var(--surface-2);border:0;border-radius:50%;width:2rem;height:2rem;color:var(--ui);padding:0}
.k-word svg{width:1.05rem;height:1.05rem}
/* Sound buttons (cell, row label, the card's sound, example words): one set of states — at rest a quiet
   ground, pointer over it a tint, its card open a ring (cells), playing filled with the ink colour. */
.k-word:hover,.kcard-say:hover{background:var(--ui-soft);color:var(--ui)}
.k-word.playing,.kcard-say.playing{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.kcard{position:relative;margin:.2rem 0 .5rem;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.06);padding:.7rem 1rem .5rem;text-align:left;font-size:1rem}
/* ① the kana, romaji, sound, close */
.kcard-top{display:flex;align-items:center;gap:.7rem;min-width:0}
.kcard-kk{display:flex;align-items:baseline;gap:.55rem}
.kcard-kk strong{color:var(--text-strong);font-size:2rem;font-weight:500;line-height:1.2}
.kcard-rom{color:var(--text-muted);font-size:1rem}
.kcard-x{margin-left:auto;flex:none;width:2.4rem;height:2.4rem;border:0;border-radius:50%;background:none;color:var(--text-muted);font:inherit;font-size:1.5rem;line-height:1;cursor:pointer}
.kcard-x:hover{background:var(--surface-2);color:var(--text)}
/* ② strokes | words; ③ look-alikes | origin, quieter, under a rule; side by side on a wide card */
.kcard-main,.kcard-aux{display:grid;grid-template-columns:minmax(12.5rem,auto) minmax(0,1fr);column-gap:1.6rem;align-items:start}
.kcard-aux{margin-top:.6rem;padding-top:.15rem;border-top:1px solid var(--border);color:var(--text-muted)}
.kcard-aux .kcard-x2{grid-column:1}.kcard-aux .kcard-oc{grid-column:2}
.kcard-aux .kcard-oc:only-child{grid-column:1/-1}
.kcard-aux h4{font-weight:500}
/* ④ previous / place in this chart / next */
.kcard-nav{display:flex;align-items:center;justify-content:space-between;gap:.6rem;margin-top:.6rem;padding-top:.5rem;border-top:1px solid var(--border)}
.kcard-pos{color:var(--text-muted);font-size:.86rem;font-variant-numeric:tabular-nums}
.kcard-nav button{font:inherit;font-size:.95rem;line-height:1;min-width:4.2rem;height:2.4rem;padding:0 .7rem;border-radius:999px;border:1px solid var(--border);background:var(--surface-2);color:var(--ui);cursor:pointer;white-space:nowrap}
.kcard-nav button [lang="ja"]{font-size:1.15rem}
.kcard-nav button:hover{border-color:var(--ui)}
.kcard-say:focus:not(:focus-visible),.kcard-x:focus:not(:focus-visible),.kcard-nav button:focus:not(:focus-visible){outline:none}
.kcard-say{flex:none;margin-left:.1rem;width:2.5rem;height:2.5rem;border-radius:50%;border:1px solid var(--border);background:var(--surface-2);color:var(--ui);cursor:pointer;display:flex;align-items:center;justify-content:center}
.kcard-say svg{width:1.25rem;height:1.25rem}
.kcard h4{margin:.55rem 0 .3rem;font-size:.78rem;font-weight:600;letter-spacing:.04em;color:var(--text-muted);text-transform:uppercase}
.kcard-s{min-width:12.5rem}
.kcard-tip{margin:.55rem 0 .1rem;padding:.45rem .8rem;border-radius:10px;background:var(--surface-2);font-size:.92rem;line-height:1.55}
.kcard-tip b{color:var(--ui)}
.kcard-w{display:flex;flex-direction:column}
.kcard-w div{display:flex;align-items:center;gap:.1rem .5rem;flex-wrap:wrap;padding:.25rem 0;border-bottom:1px solid var(--border)}
.kcard-w div:last-child{border-bottom:0}
.kcard-w .wj{font-size:1.2rem}
.kcard-w .wk{color:var(--text-muted);font-size:.9rem}
.kcard-w .wm{font-size:.92rem}
.kcard-w mark{background:none;color:var(--accent);font-weight:600}
.kcard-o{font-size:.9rem;line-height:1.65}
.kcard-o .oj{font-size:1.1rem}
.kcard-x2{display:flex;align-items:center;gap:.4rem;flex-wrap:wrap;margin-top:.45rem}
.kcard-x2 h4{margin:0 .2rem 0 0}
.kcard-x2 button{font:inherit;font-size:1.15rem;line-height:1.2;min-width:2.3rem;padding:.2rem .5rem;border-radius:9px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);cursor:pointer}
.kcard-x2 button:hover{border-color:var(--ui)}
/* A narrow card: one layer under the other, ② and ③ in one column. */
@container (max-width:560px){.kcard{padding:.55rem .7rem .45rem}.kcard-main,.kcard-aux{grid-template-columns:minmax(0,1fr)}.kcard-aux .kcard-x2,.kcard-aux .kcard-oc{grid-column:1}.kcard-kk strong{font-size:1.8rem}.kcard-top{gap:.5rem}.kcard-top .kcard-say{width:2.3rem;height:2.3rem}.k-write svg{max-height:5.2rem}.k-write{max-width:5.2rem}.kcard-2 .k-write{max-width:8.6rem}.kcard-nav button{min-width:3.6rem}.kcard-s{min-width:0}}
.kcard-nav button:disabled{opacity:.35;cursor:default;border-color:var(--border)}
/* A middle-sized card: smaller stroke boxes, so words keep one line each. */
@container (min-width:561px) and (max-width:859px){.kcard-main{grid-template-columns:auto minmax(0,1fr)}.kcard-s{min-width:0}.k-write{max-width:4.6rem}}
/* A wide card (a desktop): ③ is a column beside ② instead of a layer under it, so the card stays low. */
@container (min-width:860px){.kcard{display:grid;grid-template-columns:minmax(0,1fr) minmax(11rem,15rem);column-gap:1.3rem;align-items:start}.kcard-top,.kcard-tip,.kcard-nav{grid-column:1/-1}.kcard-main{grid-column:1}.kcard-aux{grid-column:2;display:block;margin-top:.2rem;padding:0 0 0 1.2rem;border-top:0;border-left:1px solid var(--border);align-self:stretch}.kcard-aux .kcard-x2{margin-top:.55rem}.kcard-tip{margin-bottom:0}}
.kana-chart{margin:1rem 0 1.4rem}
.kc-seg,.kq-seg{display:inline-flex;border:1px solid var(--border);border-radius:999px;overflow:hidden;background:var(--bg)}
.kn-set button,.kq-seg button,.kq-acts button,.kq-quit{font:inherit;font-size:.86rem;padding:.32rem .9rem;border:0;background:transparent;color:var(--text);cursor:pointer}
.kn-set button[aria-pressed=true],.kq-seg button[aria-pressed=true]{background:var(--ui);color:var(--ui-on)}
/* romaji: a switch of its own, beside the choice of script */
.kc-sw{display:inline-flex;align-items:center;gap:.45rem;cursor:pointer;color:var(--text);font-size:.86rem;user-select:none}
.kc-sw input{position:absolute;opacity:0;width:1px;height:1px}
.kc-sw i{position:relative;flex:none;width:2.1rem;height:1.2rem;border-radius:999px;background:var(--border);transition:background .15s}
.kc-sw i::after{content:"";position:absolute;left:2px;top:2px;width:calc(1.2rem - 4px);height:calc(1.2rem - 4px);border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
.kc-sw input:checked+i{background:var(--ui)}
.kc-sw input:checked+i::after{transform:translateX(.9rem)}
.kc-sw input:focus-visible+i{outline:2px solid var(--ui);outline-offset:2px}
.kc-tip{margin:0 0 .4rem;color:var(--text-muted);font-size:.84rem}
.kt-b{display:none}
html[data-km=b] .kt-b,html:not([data-km]) .kt-b{display:inline}
/* Which script shows: <html data-km> — b both (as the page is written), h hiragana, k katakana. In both,
   the two scripts are equals (V1.2): same size, weight and colour, hiragana left, katakana right. */
.kc-kk{display:flex;align-items:baseline;justify-content:center;gap:.45rem;font-family:var(--font-ja,inherit);line-height:1.15}
.kc-k,.kc-k2{font-size:1.55rem;color:inherit;font-weight:500}
html[data-km=h] .kc-k2,html[data-km=k] .kc-k{display:none}
html[data-km=h] .kc-k,html[data-km=k] .kc-k2{font-size:1.9rem}
.km-k{display:none}
html[data-km=k] .km-k{display:inline}
html[data-km=k] .km-nk{display:none}
html[data-kr="0"] .kana-chart .kc-r{visibility:hidden}
.table-scroll:has(>.kc-t){margin-left:-6px;margin-right:-6px}
.kc-t{border-collapse:separate;border-spacing:6px;margin:0;width:100%;max-width:none;table-layout:fixed}
.kc-t th:first-child,.kc-t td:first-child{width:4.6rem}
.kc-t tr,.kc-t th,.kc-t td{border:0;padding:0;background:none!important;text-align:center;font-weight:500}
.kc-t thead th{font-size:.78rem;color:var(--text-muted);padding-bottom:.1rem}
/* A cell: the kana is what one sees; a quiet ground, no line around it. Three states that do not look
   alike — pointer over it (a tint), its card open (a ring), its sound playing (filled). */
.kana-chart .kc,.kana-quiz .kc{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;height:4.6rem;padding:0;border:0;border-radius:10px;background:var(--surface-2,var(--card-bg));color:var(--text-strong);cursor:pointer;font:inherit;transition:background .12s,color .12s,box-shadow .12s,transform .08s}
.kc-yoon .kc{height:4.2rem}
.kc-yoon .kc-k,.kc-yoon .kc-k2{font-size:1.4rem}
.kc:hover{background:var(--ui-soft)}
.kc:active{transform:scale(.95)}
.kana-chart .kc.sel{background:var(--bg);box-shadow:0 0 0 2px var(--ui)}
.kana-chart .kc.playing,.kana-quiz .kc.playing{background:var(--ui);color:var(--ui-on);box-shadow:none}
.kc.playing .kc-k2,.kc.playing .kc-r{color:inherit;opacity:.85}
.kc:focus-visible{outline:2px solid var(--ui);outline-offset:2px}
.kc:disabled{cursor:default;opacity:.85}
.kc-r{font-size:.78rem;color:var(--text-muted);line-height:1.1}
.kr{display:inline-flex;align-items:center;gap:.3rem;font:inherit;font-size:.85rem;font-weight:400;color:var(--text-muted);background:none;border:0;padding:.35rem .4rem;cursor:pointer;white-space:nowrap;border-radius:8px}
.kr:hover{color:var(--ui);background:var(--ui-soft)}
.kr.playing{background:var(--ui);color:var(--ui-on)}
.kr.playing .kr-i{color:inherit}
.kr.playing .kr-i path{display:none}
.kr.playing .kr-i{background:currentColor;border-radius:2px;transform:scale(.62)}
.kr-i{flex:none;width:.95rem;height:.95rem;color:var(--ui)}
@media (max-width:480px){.kana-chart .kc{height:3.5rem;gap:.05rem;border-radius:8px}.kc-yoon .kc{height:3.4rem}.kc-k,.kc-k2,.kc-yoon .kc-k,.kc-yoon .kc-k2{font-size:1.12rem}.kc-kk{gap:.25rem}html[data-km=h] .kc-k,html[data-km=k] .kc-k2{font-size:1.35rem}html[data-km=h] .kc-yoon .kc-k,html[data-km=k] .kc-yoon .kc-k2{font-size:1.25rem}.kc-r{font-size:.68rem}.table-scroll:has(>.kc-t){margin-left:-3px;margin-right:-3px}.kc-t{border-spacing:3px}.kc-t th:first-child,.kc-t td:first-child{width:3rem}.kr{flex-direction:column;gap:.05rem;font-size:.72rem;padding:.15rem .1rem}.kr-i{width:.8rem;height:.8rem}}
/* The page's head: title with the share icon, one line of what the page does, the two things to do. */
.kn-h{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .8rem;margin-bottom:.5rem}
.kn-h .lesson-h1{flex:1 1 0;min-width:0;margin:0;font-size:1.75rem;line-height:1.25}
.kn-h1s{display:block;margin-top:.15rem;font-size:.95rem;font-weight:600;color:var(--text-muted);letter-spacing:.01em}
.kn-nav+h2{margin-top:1.3rem}
.kn-share{flex:none;display:grid;place-items:center;width:2.4rem;height:2.4rem;margin:0;padding:0;border-radius:50%;border:1px solid var(--border);color:var(--text-muted)}
.kn-share svg{width:1.05rem;height:1.05rem}
.kn-share:hover{color:var(--ui);border-color:var(--ui)}
article.lesson>.seo-lead{margin-bottom:.8rem;font-size:.95rem;line-height:1.6;max-width:none}
.kn-cta{flex:none;display:flex;flex-wrap:wrap;gap:.6rem;margin:0}
.kn-btn{display:inline-flex;align-items:center;justify-content:center;min-height:2.6rem;padding:.4rem 1.2rem;border-radius:999px;border:1px solid var(--border);background:var(--bg);color:var(--ui)!important;font-size:.95rem;font-weight:600;text-decoration:none!important;white-space:nowrap}
.kn-btn:hover{border-color:var(--ui);background:var(--ui-soft)}
.kn-btn-1{background:var(--ui);border-color:var(--ui);color:var(--ui-on)!important}
.kn-btn-1:hover{background:var(--ui);filter:brightness(1.08)}
/* In-page links: under the site's header once the page scrolls (the phone's top bar slides away, the links take its place). */
.kn-nav{position:sticky;top:var(--head-h,0px);z-index:20;margin:0;background:var(--bg);border-bottom:1px solid var(--border)}
/* The display setting: one row under the links. Wide screens: it sticks under them while a chart is in
   view and slides away over the other parts (.kn-set-off, kana.js). Phones: in the page's flow, not sticky. */
.kn-set{position:sticky;top:calc(var(--head-h,0px) + var(--kn-nav-h,2.9rem));z-index:19;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1.1rem;margin:0 0 1.2rem;padding:.5rem 0;background:var(--bg);font-size:.88rem;transition:opacity .15s,transform .15s}
.kn-set.kn-set-off{opacity:0;transform:translateY(-.6rem);pointer-events:none}
.kn-set.kn-set-stuck{border-bottom:1px solid var(--border)}
.kn-old{display:block;height:0;scroll-margin-top:calc(var(--head-h,0px) + 6.6rem)}
.kn-nav-in{display:flex;gap:.2rem;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.kn-nav-in::-webkit-scrollbar{display:none}
.kn-nav a{flex:none;padding:.75rem .85rem .6rem;border-bottom:2px solid transparent;color:var(--text-muted);font-size:.92rem;text-decoration:none;white-space:nowrap}
.kn-nav a:first-child{padding-left:.1rem}
.kn-nav a:hover{color:var(--text)}
.kn-nav a[aria-current]{color:var(--ui);border-bottom-color:var(--ui);font-weight:600}
html:has(.kn-nav){scroll-padding-top:calc(var(--head-h,0px) + 3.6rem)}
.kn-nav+.kn-set+h2{margin-top:1.1rem}
@media (max-width:768px){.kn-set{position:static;padding:.6rem 0 .2rem;flex-wrap:nowrap;gap:.8rem}.kn-set .kc-seg button{padding:.32rem .75rem}.kn-set.kn-set-off{opacity:1;transform:none;pointer-events:auto}.kn-old{scroll-margin-top:calc(var(--mbar-h,52px) + 3.4rem)}.kn-nav{top:var(--sat,0px);transition:top var(--transition-slow,.25s)}html:not(.mbar-hidden) .kn-nav{top:calc(var(--mbar-h,52px) + var(--sat,0px))}html:has(.kn-nav){scroll-padding-top:calc(var(--mbar-h,52px) + var(--sat,0px) + 3.4rem)}}
.kn-meta{margin:1.4rem 0 0}
/* Further reading (the verb section), folded; and the way on to lesson 1. */
.kn-adv{margin:1.6rem 0;padding:0;border:1px solid var(--border);border-radius:var(--radius,12px);background:none}
.kn-adv>summary{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem .8rem;padding:.9rem 1.1rem;cursor:pointer;list-style:none;background:none;border:0;font-weight:400;color:var(--text)}
.kn-adv>summary::-webkit-details-marker{display:none}
.kn-adv>summary::after{content:"";flex:none;margin-left:auto;width:.5rem;height:.5rem;border-right:2px solid var(--text-muted);border-bottom:2px solid var(--text-muted);transform:rotate(45deg);transition:transform .15s}
.kn-adv[open]>summary::after{transform:rotate(-135deg)}
.kn-adv>summary h2{margin:0;padding:0;border:0;font-size:1.1rem;line-height:1.4}
.kn-adv-k{flex:none;padding:.1rem .55rem;border-radius:999px;background:var(--chip-bg,var(--surface-2));color:var(--text-muted);font-size:.74rem;font-weight:600;letter-spacing:.04em}
.kn-adv-n{color:var(--text-muted);font-size:.86rem}
.kn-adv-b{padding:0 1.1rem 1rem;border-top:1px solid var(--border)}
.kn-next{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem 1.6rem;margin:1.8rem 0;padding:1.2rem 1.4rem;border:1px solid var(--border);border-radius:var(--radius,12px);background:var(--surface-2,var(--card-bg))}
.kn-next-t{flex:1 1 18rem;min-width:0}
.kn-next p{margin:0}
.kn-next-k{font-size:.76rem;font-weight:600;letter-spacing:.06em;color:var(--text-muted)}
.kn-next-h{margin:.2rem 0 .3rem!important;font-size:1.15rem;font-weight:700;color:var(--text-strong)}
.kn-next-d{font-size:.9rem;color:var(--text-muted);line-height:1.6}
.kn-next-a{display:flex;flex-wrap:wrap;gap:.6rem}
@media (max-width:700px){.kn-h .lesson-h1{flex-basis:calc(100% - 3.4rem)}.kn-cta{order:3;flex:1 1 100%}}
@media (max-width:520px){.kn-cta .kn-btn,.kn-next-a .kn-btn{flex:1 1 auto;padding:.4rem .9rem}.kn-next{padding:1rem}.kn-h .lesson-h1{font-size:1.45rem}.kn-h1s{font-size:.86rem}.kn-nav+h2{margin-top:1.1rem;font-size:1.2rem}.kc-tip{font-size:.78rem}}
/* Pronunciation rules (V1.2): pairs that differ in one beat — the Japanese word first, the meaning quieter,
   the speaker always at the same place; the rules' own examples get the same button at the line's start. */
.kp{display:flex;flex-direction:column;gap:.5rem;margin:.6rem 0 1.2rem}
.kp-row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:.6rem;max-width:34rem}
.kp-w{display:flex;align-items:center;gap:.6rem;min-height:3.2rem;padding:.45rem .8rem;border:0;border-radius:10px;background:var(--surface-2,var(--card-bg));color:var(--text-strong);font:inherit;text-align:left;cursor:pointer;transition:background .12s,color .12s}
.kp-w:hover{background:var(--ui-soft)}
.kp-w.playing{background:var(--ui);color:var(--ui-on)}
.kp-w.playing .kp-m,.kp-w.playing mark{color:inherit}
.kp-i{flex:none;display:grid;place-items:center;width:1.9rem;height:1.9rem;border-radius:50%;color:var(--ui)}
.kp-w.playing .kp-i{color:inherit}
.kp-i svg,.kp-say svg{width:1.05rem;height:1.05rem}
.kp-j{font-size:1.3rem;line-height:1.2}
.kp-j mark{background:none;color:var(--accent);font-weight:700}
.kp-m{margin-left:auto;color:var(--text-muted);font-size:.86rem}
.kp-none{cursor:default}
.kp-vs{color:var(--text-muted);font-size:.9rem}
li.kp-li{display:flex;align-items:center;gap:.5rem;list-style:none;margin-left:-1.4rem}
.kp-say{flex:none;display:grid;place-items:center;width:2.2rem;height:2.2rem;padding:0;border:0;border-radius:50%;background:var(--surface-2,var(--card-bg));color:var(--ui);cursor:pointer;transition:background .12s,color .12s}
.kp-say:hover{background:var(--ui-soft)}
.kp-say.playing{background:var(--ui);color:var(--ui-on)}
span.kp-say.kp-none{background:none}
@media (max-width:520px){.kp-row{gap:.35rem}.kp-w{position:relative;flex-direction:column;align-items:flex-start;gap:.15rem;padding:.5rem 2.1rem .5rem .65rem}.kp-i{position:absolute;right:.25rem;top:50%;margin-top:-.8rem;width:1.6rem;height:1.6rem}.kp-m{margin-left:0}.kp-j{font-size:1.15rem;white-space:nowrap}}
@media (max-width:400px){.kn-set{flex-wrap:wrap;gap:.5rem .9rem}.kn-set .kc-seg{flex:1 1 100%}.kn-set .kc-seg button{flex:1 1 0;padding:.4rem .3rem}.kp-w{padding-right:1.9rem}.kp-j{font-size:1.05rem}}
/* After the way on: related lessons, the higher levels folded; then the rest, quieter. */
/* A narrow phone in 对照: the two scripts one above the other instead of shrinking them (V1.2 §11). */
@media (max-width:380px){html[data-km=b] .kana-chart:not(.kc-yoon) .kc-kk,html:not([data-km]) .kana-chart:not(.kc-yoon) .kc-kk{flex-direction:column;align-items:center;gap:0;line-height:1.05}html[data-km=b] .kana-chart:not(.kc-yoon) .kc,html:not([data-km]) .kana-chart:not(.kc-yoon) .kc{height:4.1rem}.kana-chart:not(.kc-yoon) .kc-k,.kana-chart:not(.kc-yoon) .kc-k2{font-size:1.15rem}html[data-km=b] .kc-yoon .kc-kk{flex-direction:column;gap:0;line-height:1.05}html[data-km=b] .kc-yoon .kc{height:4.1rem}.kc-yoon .kc-k,.kc-yoon .kc-k2{font-size:1.1rem}}
@media print{.kn-set,.kn-nav,.kn-cta,.kn-share,.kn-next{display:none}}
.kana-quiz{margin:1rem 0 1.6rem;padding:1.1rem 1.2rem;border:1px solid var(--border);border-radius:var(--radius,12px);background:var(--card-bg)}
/* The quiz's settings: a column of labels, the choices beside them, one main button under them. */
.kq-setup{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.7rem 1rem}
.kq-row{display:contents}
.kq-lab{font-size:.86rem;color:var(--text-muted);white-space:nowrap}
.kq-setup .kq-seg{justify-self:start;flex-wrap:wrap;border-radius:14px}
.kq-setup .kq-seg button{padding:.42rem 1rem;min-height:2.2rem}
.kq-setup .kq-go,.kq-setup .kq-note{grid-column:1/-1;justify-self:start}
.kq-go{font:inherit;margin-top:.5rem;min-height:2.7rem;padding:.55rem 2.2rem;border:0;border-radius:999px;background:var(--ui);color:var(--ui-on);font-size:1rem;font-weight:600;cursor:pointer}
.kq-go:hover{filter:brightness(1.08)}
.kq-note{font-size:.86rem;color:var(--text-muted);margin:.2rem 0 0}
@media (max-width:520px){.kq-setup{grid-template-columns:minmax(0,1fr);gap:.3rem}.kq-lab{margin-top:.5rem}.kq-setup .kq-seg{display:flex;justify-self:stretch}.kq-setup .kq-seg button{flex:1 1 auto;padding:.42rem .5rem}.kq-setup .kq-go{justify-self:stretch;margin-top:.9rem}}
.kq-weak{font-size:1.05rem;color:var(--text-strong);letter-spacing:.1em}
.kq-top{display:flex;align-items:center;gap:.7rem;font-size:.85rem;color:var(--text-muted)}
.kq-bar{flex:1;height:4px;border-radius:2px;background:var(--border);overflow:hidden}
.kq-bar i{display:block;height:100%;background:var(--ui)}
.kq-quit{border:1px solid var(--border)!important;border-radius:999px}
.kq-big{display:block;margin:1rem auto;font-size:4.2rem;line-height:1.2;text-align:center;color:var(--text-strong);font-family:var(--font-ja,inherit)}
button.kq-big{font-size:2.6rem;width:5.5rem;height:5.5rem;border-radius:50%;border:1px solid var(--border);background:var(--surface-2,transparent);cursor:pointer}
button.kq-big.playing{box-shadow:0 0 0 3px var(--ui)}
.kq-opts{display:grid;grid-template-columns:repeat(2,1fr);gap:.6rem;max-width:26rem;margin:0 auto}
.kq-opt{position:relative;font:inherit;font-size:1.35rem;padding:.7rem .5rem;border:1px solid var(--border);border-radius:10px;background:var(--surface-2,transparent);color:var(--text-strong);cursor:pointer}
.kq-opt small{position:absolute;left:.5rem;top:.3rem;font-size:.68rem;color:var(--text-muted)}
.kq-opt:hover:not(:disabled){border-color:var(--ui)}
.kq-opt:disabled{cursor:default;opacity:1}
.kq-opt:disabled:not(.ok):not(.no){color:var(--text-muted)}
.kq-ic{position:absolute;right:.55rem;top:50%;width:1.15rem;height:1.15rem;margin-top:-.575rem}
.kq-ic-ok{color:#2e8b57}
.kq-ic-no{color:#c0392b}
.kq-opt.ok{border-color:var(--border);background:var(--surface-2,transparent);color:var(--text-strong);font-weight:600}
.kq-opt.no{border-color:rgba(192,57,43,.35);background:rgba(192,57,43,.09)}
.kq-fb{min-height:3.2rem;margin:.9rem auto 0;max-width:26rem;text-align:center;font-size:.95rem}
.kq-fb .ok{display:inline-flex;align-items:center;gap:.4rem;color:var(--text);font-weight:600;line-height:3.2rem}
.kq-fb .ok .kq-ic{position:static;margin:0}
.kq-ans{display:flex;align-items:center;gap:.6rem;padding:.55rem .6rem .55rem 1rem;border-radius:10px;background:var(--q-note,rgba(128,128,128,.09));color:var(--text);text-align:left}
.kq-ans-l{font-size:.86rem;color:var(--text)}
.kq-ans b{font-size:1.35rem;font-weight:600;color:var(--text-strong)}
.kq-ans-r{color:var(--text-muted)}
.kq-next{font:inherit;margin-left:auto;min-height:2.3rem;padding:.35rem 1.1rem;border:0;border-radius:999px;background:var(--ui);color:var(--ui-on);font-weight:600;cursor:pointer;white-space:nowrap}
.kq-score{font-size:1.2rem;margin:.2rem 0 .6rem}
.kq-missed{display:flex;flex-wrap:wrap;gap:.45rem;margin:.4rem 0 .8rem}
.kq-missed .kc{width:auto;min-width:4.6rem;height:3.6rem;padding:0 .5rem}
.kq-missed .kc-k{font-size:1.15rem}
.kq-acts{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}
.kq-acts button:not(.kq-go){border:1px solid var(--border);border-radius:999px;margin-top:.7rem;padding:.5rem 1.1rem}
.kana-quiz{padding:1rem 1.2rem}
.kq-card{display:flex;align-items:center;gap:1rem;flex-wrap:wrap}
.kq-card-t{display:flex;flex-direction:column;gap:.2rem;flex:1 1 14rem;min-width:0}
.kq-card-t b{font-size:1.02rem;color:var(--text-strong)}
.kq-card-t>span:not(.kq-note){font-size:.9rem;color:var(--text-muted)}
.kq-card .kq-go{margin-top:0}
html.kq-lock,html.kq-lock body{overflow:hidden}
.kq-modal{position:fixed;inset:0;z-index:2100;display:flex;align-items:center;justify-content:center;padding:1rem}
.kq-modal[hidden],.kq-stage[hidden]{display:none}
.kq-mbg{position:absolute;inset:0;background:rgba(0,0,0,.42)}
.kq-panel{position:relative;width:min(34rem,100%);max-height:calc(100vh - 2rem);overflow:auto;background:var(--card-bg,var(--bg));color:var(--text);border:1px solid var(--border);border-radius:16px;box-shadow:0 18px 48px rgba(0,0,0,.22)}
.kq-mh{display:flex;align-items:center;justify-content:space-between;padding:.9rem .7rem .4rem 1.3rem}
.kq-mh b{font-size:1.08rem;color:var(--text-strong)}
.kq-x{display:inline-flex;align-items:center;justify-content:center;width:2.6rem;height:2.6rem;border:0;border-radius:50%;background:transparent;color:var(--text-muted);cursor:pointer}
.kq-x:hover{background:var(--ui-soft,rgba(128,128,128,.12));color:var(--text)}
.kq-mb{padding:.4rem 1.3rem 1.2rem}
.kq-mf{display:flex;align-items:center;justify-content:flex-end;gap:1rem;margin-top:1.2rem;padding-top:1rem;border-top:1px solid var(--border)}
.kq-est{font-size:.88rem;color:var(--text-muted)}
.kq-mf .kq-go{margin-top:0}
@media (max-width:640px){.kq-modal{align-items:flex-end;padding:0}.kq-panel{width:100%;max-height:92vh;border-radius:16px 16px 0 0;border-bottom:0;padding-bottom:env(safe-area-inset-bottom)}.kq-mf{justify-content:space-between}.kq-mf .kq-go{flex:1;max-width:14rem}}
.kq-stage{position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;background:var(--bg);color:var(--text)}
.kq-sh{display:flex;align-items:center;gap:.8rem;min-height:3.4rem;padding:.3rem .6rem .3rem 1.2rem;border-bottom:1px solid var(--border)}
.kq-sh b{font-size:1rem;color:var(--text-strong);white-space:nowrap}
.kq-kind{flex:1;min-width:0;font-size:.86rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kq-sb{position:relative;flex:1;overflow:auto;padding:1.4rem 1rem calc(2rem + env(safe-area-inset-bottom))}
.kq-area{max-width:30rem;margin:0 auto}
.kq-stage .kq-big{font-size:5rem;margin:1.6rem auto 1.4rem}
.kq-stage button.kq-big{font-size:2.8rem;width:6.4rem;height:6.4rem}
.kq-stage .kq-opt{min-height:3.6rem}
.kq-confirm{position:absolute;left:50%;top:1rem;transform:translateX(-50%);width:min(26rem,calc(100% - 2rem));padding:1rem 1.1rem;border:1px solid var(--border);border-radius:14px;background:var(--card-bg,var(--bg));box-shadow:0 12px 32px rgba(0,0,0,.2);z-index:2}
.kq-confirm p{margin:0 0 .3rem;color:var(--text-strong)}
.kq-confirm .kq-go{margin-top:.7rem}
.kq-end{text-align:center;padding-top:1rem}
.kq-end-h{margin:0;font-size:.95rem;color:var(--text-muted)}
.kq-end .kq-score{display:flex;flex-direction:column;align-items:center;gap:.2rem;margin:.4rem 0 1.2rem}
.kq-end .kq-score b{font-size:2.6rem;color:var(--text-strong);line-height:1.1}
.kq-end .kq-score span{font-size:.92rem;color:var(--text-muted)}
.kq-end-l{margin:.2rem 0;font-size:.9rem;color:var(--text-muted)}
.kq-end .kq-missed{justify-content:center}
.kq-end .kq-acts{flex-direction:column;align-items:stretch;max-width:18rem;margin:1.2rem auto 0;gap:.6rem}
.kq-end .kq-acts button{margin-top:0!important}
.kq-acts .kq-go,.kq-confirm .kq-go{background:var(--ui);color:var(--ui-on);border:0;font-weight:600;min-height:2.7rem}
.kq-end .kq-acts button:not(.kq-go){min-height:2.7rem}
.kq-end .kq-acts .kq-share{display:flex;align-items:center;justify-content:center;gap:.4rem;border:0!important;color:var(--ui)}
.kq-end .kq-missed .kc{background:var(--surface-2,var(--card-bg));border:0;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;font:inherit;color:var(--text-strong)}
`;

// Copy button of a ```prompt block: the block's text to the clipboard, GA prompt_copy { i, page }.
const PROMPT_COPY_JS = `document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.prompt-copy');if(!b)return;var pre=b.closest('.pp')?b.closest('.pp').querySelector('pre'):b.parentNode,t=pre.querySelector('code').textContent.replace(/\\n$/,''),o=b.textContent;function ok(){b.textContent='\u2713';setTimeout(function(){b.textContent=o},1500)}function old(){try{var a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}catch(x){}}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,old);else old();if(window.gaEvent)window.gaEvent('prompt_copy',{i:[].indexOf.call(document.querySelectorAll('pre.prompt'),pre)+1,lv:(document.querySelector('.pp-lv [aria-pressed=true]')||{}).textContent||'',page:location.pathname})});` + `
(function(){
  // The speaking prompts page: the level buttons fill in the prompts' [JLPT N…] slot; other [slots] are marked as the reader's to change.
  var box=document.querySelector('.pp-lv');if(!box)return;
  var L=box.getAttribute('data-pp')==='en'?{
    N5:'JLPT N5. Use only the most basic words and です・ます, one short sentence per turn, and speak very slowly and clearly',
    N4:'JLPT N4. Use basic words and grammar, one or two sentences per turn, a little slowly',
    N3:'JLPT N3. Ordinary everyday Japanese, no difficult kanji compounds or idioms, two or three sentences per turn, slightly slower than normal',
    N2:'JLPT N2. Normal speed and vocabulary; keigo and slightly formal expressions are fine',
    N1:'JLPT N1. Talk as Japanese people do with each other: idioms, keigo and casual speech are all fine'}:{
    N5:'JLPT N5。只用最基本的词和「です・ます」，每次只说一句短句，说得很慢、很清楚',
    N4:'JLPT N4。用基本的词和语法，每次 1～2 句，说慢一点',
    N3:'JLPT N3。用日常会话的普通说法，不用难的汉语词和惯用语，每次 2～3 句，比正常语速稍慢',
    N2:'JLPT N2。正常的语速和用词，可以用敬语和稍微正式的说法',
    N1:'JLPT N1。像日本人之间聊天一样说，惯用语、敬语、口语体都可以用'};
  document.querySelectorAll('pre.prompt code').forEach(function(c){
    var parts=c.textContent.split(/(\\[[^\\]]+\\])/);c.textContent='';
    parts.forEach(function(p){if(p.charAt(0)!=='['){c.appendChild(document.createTextNode(p));return}var s=document.createElement('span'),lv=/^\\[JLPT N\\d/.test(p);s.className=lv?'pp-lvl':'pp-slot';s.textContent=p;c.appendChild(s)});
  });
  function set(v){box.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-lv')===v?'true':'false')});document.querySelectorAll('.pp-lvl').forEach(function(s){s.textContent=L[v]})}
  var v=null;try{v=localStorage.getItem('jp_sb_lv')||(JSON.parse(localStorage.getItem('jp_up')||'null')||{}).lv}catch(e){}
  set(L[v]?v:'N4');box.hidden=false;
  box.addEventListener('click',function(e){var b=e.target.closest('button');if(b)set(b.getAttribute('data-lv'))});
})();`;

// ─── Furigana via kuroshiro ───
async function initKuroshiro() {
  const k = new Kuroshiro();
  await k.init(new KuromojiAnalyzer());
  return k;
}

// ─── Furigana via element-level tagging ───

// Simplified Chinese chars that never appear in Japanese text.
// Simplified Chinese characters not used in Japanese (JP has different kanji).
// Shared chars like 点画声断残温条礼 are NOT here.
const SC_CHARS = new Set(
  "词讲语调证试诉该详请谢议论识记设访许评读书" +
  "买卖贵费资质购赢赶够辑辩辨边达远连运" +
  "闪闭闻间阅队阳阶际陆险难须频颜飘馆驾验骑" +
  "问题马头车东两关门见贝页鱼鸟齿风飞鞋韩" +
  "进发现实应虽选择认输环让错绝谓释练确义务" +
  "则规变对赞类纯陈简罗辑处叹做并" +
  "组细网终编继续绍纷绕缘缺缩织" +
  "获奖妆庄严丧" +
  "从给过还这为说" +
  "们它哪怎谁吗呢吧啊哦嘛呀嗯啦么" +
  "举护坏态惯样欢决热经结动听观传师预报转" +
  "离单复图场园约计长换历办银铁镇脑较亲价" +
  "强录厅婴宽异弯张扬杂笔脸构标灭虑综级" +
  "岁带怀戏执坚杀产仅优储兰创势华币" +
  "响团块奋妇宁宪审岛帐广庆恼悬惊愿战" +
  "扩拟拥拨择损摇撑权枪" +
  "另啤" +
  "吃刚觉满别开时个种习气负况针划于也掉罚适跑步过后只译搭填或看很"
);

function hasSC(text) {
  for (const ch of text) {
    if (SC_CHARS.has(ch)) return true;
  }
  return false;
}

// Japanese = has kana and no simplified-Chinese chars. A Chinese note that
// only quotes Japanese — 常与「たとえ」搭配 — has its kana inside 「」 and
// kanji (but no kana) outside them, so it doesn't count.
function isJapaneseText(text) {
  const kana = /[\u3040-\u309f\u30a0-\u30ff]/;
  if (!kana.test(text) || hasSC(text)) return false;
  const outsideQuotes = text.replace(/「[^」]*」|『[^』]*』/g, "");
  return !(/[\u4e00-\u9fff]/.test(outsideQuotes) && !kana.test(outsideQuotes));
}

// Tag block elements as data-ja if their content (outside parens) is Japanese.
// Japanese = has kana + no SC chars (after removing parenthetical Chinese).
function tagElements(html) {
  // Match block elements: li, p, td, th, blockquote, summary, dt, dd
  return html.replace(
    /(<(li|p|td|th|blockquote|summary|dt|dd)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi,
    (match, openTag, tagName, content, closeTag) => {
      // Extract plain text, stripping HTML tags
      const plain = content.replace(/<[^>]+>/g, "");
      // Remove text inside （…） for language detection
      const outsideParens = plain.replace(/（[^）]*）/g, "");
      // Japanese if any =/→/： segment is Japanese: 「これはつまらないだった。
      // → ❌ 错！…」 keeps its furigana; stripChineseSegments later drops the
      // readings from the Chinese segment.
      if (outsideParens.split(/[=＝→：—]/).some(isJapaneseText)) {
        // Japanese element → tag it
        const tagged = openTag.replace(/^<(\w+)/, '<$1 data-ja');
        return tagged + content + closeTag;
      }
      return match;
    }
  );
}

// Romaji the way English-speaking learners type it in a search box: no
// long-vowel macrons (shou, saichuu), を as "wo", particles split off
// (ni taishite, koto ni) but conjugated endings kept on their word
// (mashou, kamoshirenai, kagirazu). A kana gloss after kanji is its reading
// (方（かた） → kata); other kana in （） is optional (以上（は） → ijou (wa)).
const ROMAJI_PARTICLES = new Set(["wa", "ga", "wo", "o", "ni", "de", "to", "mo", "ka", "no", "ya", "ba", "e", "yori", "kara", "made", "koso", "dake"]);
const ROMAJI_FIXES = [
  [/\btoyuu\b/g, "to iu"], [/\bkotoni\b/g, "koto ni"], [/\btotomoni\b/g, "to tomo ni"],
  [/\bkaraniwa\b/g, "kara ni wa"], [/\batode\b/g, "ato de"], [/\bwarini\b/g, "wari ni"],
  [/\bkano you\b/g, "ka no you"], [/\bo sore\b/g, "osore"], [/\bni kui\b/g, "nikui"],
  [/\bbetsuni\b/g, "betsu ni"], [/\bsorenishitemo\b/g, "sore ni shite mo"], [/\bsorenanoni\b/g, "sore na no ni"],
  [/datsuta/g, "datta"], // the converter spells out the っ of だった
  // 2026-11-09 audit of every heading's romaji (kuromoji splits or misreads these):
  [/\(yo\) u(?= |$)/g, "(y)ou"], [/\(yo\) uto\b/g, "(y)ou to"], [/\(yo\) uni\b/g, "(y)ou ni"],
  [/\bzuku me\b/g, "zukume"], [/\bga tera\b/g, "gatera"], [/~tabakari\b/g, "~ta bakari"],
  [/\bteka ra\b/g, "te kara"], [/\btomo a rousha\b/g, "tomo arou mono"], [/\btari to mo\b/g, "taritomo"],
  [/\bni kotae/g, "ni tae"], [/\bsa seru\b/g, "saseru"], [/\bbekara zaru\b/g, "bekarazaru"],
  [/\bittaranai\b/g, "ittara nai"], [/\bnai demonai\b/g, "nai de mo nai"], [/\bshita tte\b/g, "shitatte"],
  [/\( /g, "("], [/ \)/g, ")"], [/\btosureba\b/g, "to sureba"], [/\bto mo naru\b/g, "tomo naru"],
  [/\bnara dewa\b/g, "nara de wa"], [/(^|[~ ])e nai\b/g, "$1enai"], [/\bkinji e nai\b/g, "kinji enai"],
  [/\bkoto to te\b/g, "koto tote"], [/~touri\b/g, "~toori"], [/\bsouinai\b/g, "soui nai"],
  [/\btomo nak/g, "tomonak"], [/\btomo nashi\b/g, "tomonashi"],
  [/\b(\w*e) ba\b/g, "$1ba"], // conditional: sureba, ieba, areba, nakereba
];
async function romajiOf(kuro, ja) {
  ja = ja.replace(/[一-鿿]+（([ぁ-ゟ]{2,})）/g, "$1");
  const parts = [];
  for (const seg of ja.split(/(（[ぁ-ゟ]+）|を|[〜～]|\s*[\/／・]\s*|\s+vs\s+)/).filter(s => s && s.trim())) {
    const opt = seg.match(/^（(.+)）$/);
    if (opt) parts.push(`(${await romajiOf(kuro, opt[1])})`);
    else if (seg === "を") parts.push("wo");
    else if (/^[〜～]$/.test(seg)) parts.push("~");
    else if (/^\s*[\/／・]\s*$/.test(seg)) parts.push("/");
    else if (/vs/.test(seg)) parts.push("vs");
    else {
      const sokuon = seg.startsWith("っ");
      let r = await kuro.convert(sokuon ? seg.slice(1) : seg, { to: "romaji", mode: "spaced", romajiSystem: "hepburn" });
      if (sokuon) r = r[0] + r;
      r = r.replace(/ō/g, "ou").replace(/ū/g, "uu").replace(/ā/g, "aa").replace(/ē/g, "ee").replace(/ī/g, "ii");
      // Glue conjugation endings back onto their stem unless it is a particle.
      const toks = r.split(/\s+/);
      const out = [];
      for (const t of toks) {
        const prev = out[out.length - 1];
        if (prev && !ROMAJI_PARTICLES.has(prev) && /^(te|ta|tara|tari|nai|zu|n|u|masu|mase|rare|reru|se)$/.test(t)) out[out.length - 1] = prev + t;
        else out.push(t);
      }
      r = out.join(" ");
      if (/^に/.test(seg) && /^ni\S/.test(r)) r = "ni " + r.slice(2);
      parts.push(r);
    }
  }
  let r = parts.join(" ").replace(/\s+/g, " ").replace(/~\s+/g, "~").trim();
  for (const [re, to] of ROMAJI_FIXES) r = r.replace(re, to);
  return r;
}

// English side of a numbered grammar-point heading ("3. 〜だけに (Precisely
// because…)") gets the pattern's romaji after it — learners search
// "dake ni grammar", not だけに. Only when the heading starts with the
// Japanese pattern and it ends at "(", "—" or the end of the heading.
async function addRomaji(kuro, html) {
  const JA = "[〜～ぁ-ゟ゠-ヿ一-鿿（）①-⑩]";
  const re = new RegExp(`(<h2\\b[^>]*>.*?<span class="lang-en">)(\\d+\\.\\s*)(${JA}+(?:\\s*(?:[\\/／・]|vs)\\s*${JA}+)*)(?=\\s*(?:\\(|—|</span>))`, "g");
  const pats = [];
  html.replace(re, (m, pre, num, pat) => { pats.push(pat); return m; });
  const out = [];
  for (const pat of pats) out.push(/[ぁ-ゟ゠-ヿ]/.test(pat) ? await romajiOf(kuro, pat) : "");
  let i = 0;
  return html.replace(re, (m, pre, num, pat) => {
    const r = out[i++];
    return r ? `${pre}${num}${pat} <span class="romaji">${r}</span>` : m;
  });
}

// Core: add furigana to a text node via kuroshiro
async function furiganaText(kuro, text) {
  if (!/[\u4e00-\u9faf\u3400-\u4dbf]/.test(text)) return text;
  try {
    return await kuro.convert(text, { to: "hiragana", mode: "furigana" });
  } catch {
    return text;
  }
}

// Context-sensitive reading corrections (RUBY_FIXES, RUBY_MERGES, DAY_COUNTS)
// live in lib/ruby-fixes.js, shared with build-anki.js so the cards and the
// grammar-audio pages read the way the lesson pages do.
const { fixReadings } = require("./lib/ruby-fixes");

// A furigana'd sentence with one word marked: the bold goes around the word's first occurrence,
// widened to whole <ruby> elements so the tag doesn't cut one in half.
function markWord(ja, word) {
  if (!word) return ja;
  const start = ja.replace(/<rt>.*?<\/rt>|<rp>.*?<\/rp>|<\/?ruby>/g, "").indexOf(word);
  if (start < 0) return ja;
  let vis = 0, i = 0, a = -1, b = -1;   // walk the html, counting only visible base characters
  while (i < ja.length && b < 0) {
    if (ja.startsWith("<rt>", i)) { i = ja.indexOf("</rt>", i) + 5; continue; }
    if (ja.startsWith("<rp>", i)) { i = ja.indexOf("</rp>", i) + 5; continue; }
    if (ja[i] === "<") { i = ja.indexOf(">", i) + 1; continue; }
    if (vis === start && a < 0) a = i;
    vis++; i++;
    if (vis === start + word.length) b = i;
  }
  if (a < 0 || b <= a) return ja;
  const ra = ja.lastIndexOf("<ruby>", a), rae = ja.lastIndexOf("</ruby>", a);
  if (ra > rae) a = ra;
  const rb = ja.indexOf("</ruby>", b - 1), rbs = ja.indexOf("<ruby>", b - 1);
  if (rb >= 0 && (rbs < 0 || rb < rbs) && ja.lastIndexOf("<ruby>", b - 1) > ja.lastIndexOf("</ruby>", b - 1)) b = rb + 7;
  return `${ja.slice(0, a)}<b class="cl">${ja.slice(a, b)}</b>${ja.slice(b)}`;
}
// The marked word of an example is the entry's word, so its reading is known: where the
// dictionary read it another way (人気 ひとけ → にんき, 歪んで ひずんで → ゆがんで), the entry's
// reading goes over the stem. Only when the marked form begins like the headword and what
// follows is kana (歪む → 歪んで); 来る changes its stem and is left alone.
function wordReading(html, marked, w, r) {
  const m = /<b class="cl">([\s\S]*?)<\/b>/.exec(html);
  if (!m || !marked) return html;
  const KJ = /[一-龯㐀-䶿々]/, hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
  w = w.replace(/〜/g, ""); r = hira(r.replace(/〜/g, ""));
  let p = 0; while (p < w.length && p < marked.length && w[p] === marked[p]) p++;
  const tail = w.slice(p), rest = marked.slice(p);
  if (!p || !KJ.test(w.slice(0, p)) || KJ.test(tail) || KJ.test(rest) || !r.endsWith(hira(tail)) || (tail === "る" && w[p - 1] === "来")) return html;
  let rd = r.slice(0, r.length - tail.length);
  // the bold was widened to a whole compound (時半, 世界中): that reading is the compound's
  if (m[1].replace(/<rt>.*?<\/rt>|<rp>.*?<\/rp>|<[^>]+>/g, "") !== marked) return html;
  const got = hira(m[1].replace(/<ruby>([^<]*)<rp>\(<\/rp><rt>([^<]*)<\/rt><rp>\)<\/rp><\/ruby>/g, "$2").replace(/<[^>]+>/g, ""));
  if (got === rd + hira(rest) || !rd) return html;
  let base = w.slice(0, p), pre = "", suf = "";
  while (base && !KJ.test(base.slice(-1)) && rd.endsWith(hira(base.slice(-1)))) { suf = base.slice(-1) + suf; base = base.slice(0, -1); rd = rd.slice(0, -1); }
  while (base && !KJ.test(base[0]) && rd.startsWith(hira(base[0]))) { pre += base[0]; base = base.slice(1); rd = rd.slice(1); }
  if (!base || !rd) return html;
  return html.replace(m[0], `<b class="cl">${pre}<ruby>${base}<rp>(</rp><rt>${rd}</rt><rp>)</rp></ruby>${suf}${rest}</b>`);
}

// Strip ruby from Chinese text inside full-width parens （…）
function stripParensChinese(html) {
  return html.replace(/（([\s\S]*?)）/g, (match, inner) => {
    const stripped = inner.replace(
      /<ruby>([\u4e00-\u9fff]+)<rp>\(<\/rp><rt>[^<]*<\/rt><rp>\)<\/rp><\/ruby>/g,
      "$1"
    );
    return "（" + stripped + "）";
  });
}

// Split on =, →, ： outside （…）/(…) and outside tags. Delimiters are kept
// as their own (odd-index) entries.
function splitGloss(str) {
  const out = [];
  let depth = 0, inTag = false, cur = "";
  for (const ch of str) {
    if (cur.endsWith("<rp>")) { cur += ch; continue; }  // ruby's own (…)
    if (ch === "<") inTag = true;
    else if (ch === ">") inTag = false;
    else if (!inTag && (ch === "（" || ch === "(")) depth++;
    else if (!inTag && (ch === "）" || ch === ")")) depth = Math.max(0, depth - 1);
    else if (!inTag && depth === 0 && "=＝→：—".includes(ch)) {
      out.push(cur, ch);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

// Strip ruby from Chinese glosses inside a Japanese element: a segment after
// =, →, ： or — that is Chinese (〜ものを — 本来就好了，可是却) (ようにしている = 一直在注意, → ❌ 错！…).
// Quoted 「…」 Japanese doesn't count as kana.
function stripChineseSegments(html) {
  return html.replace(/(<(li|p|td|th|dd|dt|blockquote|summary)\b[^>]*\bdata-ja\b[^>]*>)([\s\S]*?)(<\/\2>)/g,
    (m, open, tag, content, close) => open + content.split(/(<\/span>\s*<span class="lang-(?:zh|en)"[^>]*>)/).map((piece, k) => (k % 2 ? piece : stripPiece(piece))).join("") + close);
}
// One language's half of an element (「中文 // English」 items are two spans).
function stripPiece(content) {
      const parts = splitGloss(content);
      if (parts.length === 1) return content;
      const out = parts.map((seg, i) => {
        if (i % 2) return seg;
        const plain = seg
          .replace(/<rt>[^<]*<\/rt>|<rp>[^<]*<\/rp>/g, "")
          .replace(/<[^>]+>/g, "")
          .replace(/（[^）]*）|\([^)]*\)|「[^」]*」|『[^』]*』/g, "");
        if (/[\u4e00-\u9fff]/.test(plain) && (hasSC(plain) || !/[\u3040-\u309f\u30a0-\u30ff]/.test(plain))) {
          return seg.replace(/<ruby>([^<]*)<rp>\(<\/rp><rt>[^<]*<\/rt><rp>\)<\/rp><\/ruby>/g, "$1");
        }
        return seg;
      });
      return out.join("");
}

// Process HTML:
//  1. Tag elements as data-ja (Japanese) based on content analysis
//  2. Add furigana only inside data-ja elements
//  3. Strip ruby from parenthetical Chinese
async function addFurigana(kuro, html) {
  // Step 1: tag elements
  html = tagElements(html);

  // Step 2: add furigana only inside data-ja elements.
  //
  // Text nodes and <strong> tags are buffered into "runs" and converted as a
  // single unit, then the bold ranges are re-applied on top of the result.
  // Converting each fragment separately would let a bold marker split a word
  // from its okurigana — 話**せます** tokenizes as the noun 話（はなし）plus
  // せます, instead of the verb 話せます（はなせます）. Any other tag (<br>,
  // <a>, <em>, a nested list) ends the current run, so nothing is reordered
  // or dropped.
  const parts = html.split(/(<[^>]+>)/);
  const result = [];
  let jaDepth = 0;    // > 0 = inside a data-ja element
  let skipDepth = 0;  // > 0 = inside code/pre/rt/word-table/heading
  let inColloc = false; // inside a word table's <span class="colloc-ja">
  let run = [];       // buffered text nodes + <strong> tags

  // Convert the buffered run as one unit and re-apply its bold ranges.
  async function flushRun() {
    if (!run.length) return;
    const chunk = run;
    run = [];

    // Flatten to plain text, remembering which character offsets were bold.
    // Offsets are UTF-16 units throughout (here and in the walker below) so
    // surrogate pairs stay intact.
    let plain = "";
    const boldChars = new Set();
    let inBold = false;
    for (const p of chunk) {
      if (/^<strong\b/i.test(p)) { inBold = true; continue; }
      if (/^<\/strong>/i.test(p)) { inBold = false; continue; }
      for (let c = 0; c < p.length; c++) {
        if (inBold) boldChars.add(plain.length + c);
      }
      plain += p;
    }

    // No kanji → nothing to annotate, keep the original markup untouched.
    if (!/[一-龯㐀-䶿]/.test(plain)) {
      result.push(...chunk);
      return;
    }

    const furiganaHtml = await furiganaText(kuro, plain);

    // Walk the furigana HTML and wrap the bold ranges in <strong> again.
    // A ruby whose kanji overlaps a bold range is bolded as a whole.
    let finalHtml = "";
    let srcIdx = 0;
    let fi = 0;
    while (fi < furiganaHtml.length) {
      const rubyMatch = furiganaHtml.slice(fi).match(/^<ruby>([\s\S]*?)<rp>\(<\/rp><rt>([\s\S]*?)<\/rt><rp>\)<\/rp><\/ruby>/);
      if (rubyMatch) {
        const kanji = rubyMatch[1];
        const reading = rubyMatch[2];
        let anyBold = false;
        for (let k = 0; k < kanji.length; k++) {
          if (boldChars.has(srcIdx + k)) anyBold = true;
        }
        if (anyBold) {
          finalHtml += `<strong><ruby>${kanji}<rp>(</rp><rt>${reading}</rt><rp>)</rp></ruby></strong>`;
        } else {
          finalHtml += rubyMatch[0];
        }
        srcIdx += kanji.length;
        fi += rubyMatch[0].length;
      } else if (furiganaHtml[fi] === "<") {
        // Some other tag, pass through
        const tagEnd = furiganaHtml.indexOf(">", fi);
        finalHtml += furiganaHtml.slice(fi, tagEnd + 1);
        fi = tagEnd + 1;
      } else if (boldChars.has(srcIdx)) {
        // Collect consecutive bold chars
        let boldRun = "";
        while (fi < furiganaHtml.length && furiganaHtml[fi] !== "<" && boldChars.has(srcIdx)) {
          boldRun += furiganaHtml[fi];
          srcIdx++; fi++;
        }
        finalHtml += `<strong>${boldRun}</strong>`;
      } else {
        finalHtml += furiganaHtml[fi];
        srcIdx++; fi++;
      }
    }
    // Each bolded ruby gets its own wrapper above; collapse the seams.
    result.push(finalHtml.replace(/<\/strong><strong>/g, ""));
  }

  for (const part of parts) {
    const isTag = /^</.test(part);

    // Skip zones
    if (isTag && /^<(code|pre|rt|h[1-6])\b/i.test(part)) {
      await flushRun(); skipDepth++; result.push(part);
    } else if (isTag && /^<\/(code|pre|rt|h[1-6])>/i.test(part)) {
      await flushRun(); skipDepth--; result.push(part);
    } else if (isTag && /^<table\b[^>]*class="word-table"/i.test(part)) {
      await flushRun(); skipDepth++; result.push(part);
    } else if (isTag && skipDepth > 0 && /^<\/table>/i.test(part)) {
      await flushRun(); skipDepth--; result.push(part);
    }
    // data-ja zones
    else if (isTag && /\bdata-ja\b/.test(part) && /^<(li|p|td|th|blockquote|summary|dt|dd)\b/i.test(part)) {
      await flushRun(); jaDepth++; result.push(part);
    } else if (isTag && jaDepth > 0 && /^<\/(li|p|td|th|blockquote|summary|dt|dd)>/i.test(part)) {
      await flushRun(); jaDepth--; result.push(part);
    }
    // <strong> inside a data-ja zone: buffer it with the surrounding text
    else if (isTag && jaDepth > 0 && skipDepth === 0 && /^<\/?strong\b/i.test(part)) {
      run.push(part);
    }
    // Word-table collocations are annotated although the table is skipped
    else if (isTag && /^<span class="colloc-ja"/.test(part)) {
      await flushRun(); inColloc = true; result.push(part);
    } else if (isTag && inColloc && /^<\/span>/.test(part)) {
      await flushRun(); inColloc = false; result.push(part);
    }
    // Any other tag ends the current run
    else if (isTag) {
      await flushRun(); result.push(part);
    }
    // Text nodes
    else if (inColloc || (jaDepth > 0 && skipDepth === 0)) {
      run.push(part);
    } else {
      result.push(part);
    }
  }
  await flushRun();

  // Step 3: patch known kuromoji misreadings, then strip ruby from
  // parenthetical Chinese
  return stripChineseSegments(stripParensChinese(fixReadings(result.join(""))));
}

// ─── Audio eligibility ───

// Audio files are named after a hash of the sentence they speak, so editing
// or reordering examples never points a 🔊 at the wrong mp3, and a sentence
// shared by the zh and en blocks has one file.
function audioIdFor(text) {
  return "s" + require("crypto").createHash("sha1").update(text).digest("hex").slice(0, 12);
}
const AUDIO_FILES = new Set(
  (fs.existsSync(path.join(__dirname, "audio")) ? fs.readdirSync(path.join(__dirname, "audio")) : [])
    .filter((f) => f.endsWith(".mp3"))
    .map((f) => f.slice(0, -4))
);

// h2/h3 titles of practice/answer sections: their items get no audio.
// Real-test sittings per lesson grammar point, from our own count of the past
// papers (questions/exam-grammar/{n1,n2,n3}.json, rows with lesson { id, no },
// `also` and years). Keyed "lessonNN#K" → { N2: Set(years), N3: … }: one point
// can be tested at several levels (〜うちに at N3 and N2); several rows on one
// point (〜ばかりか, 〜ばかりでなく) give the union of their sittings.
const EXAM_SEEN = (() => {
  const dir = path.join(__dirname, "questions", "exam-grammar"), out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => /^n\d\.json$/.test(f)).sort()) {
    const lv = f.slice(0, 2).toUpperCase();
    for (const r of JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"))) {
      if (!r.lesson) continue;
      for (const k of [`${r.lesson.id}#${r.lesson.no}`, ...(r.also || [])]) {
        const e = (out[k] = out[k] || {});
        e[lv] = e[lv] || new Set();
        r.years.forEach((y) => e[lv].add(y));
      }
    }
  }
  return out;
})();
// Sittings we have per level; under 30 the set is partial (N4 / N5) and the
// tags say "of the N tests we have".
const EXAM_TOTAL = (() => {
  const dir = path.join(__dirname, "questions", "exam-grammar"), out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => /^n\d\.json$/.test(f)))
    out[f.slice(0, 2).toUpperCase()] = new Set(JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")).flatMap((r) => r.years)).size;
  return out;
})();
const examOf = (lv, en) => (EXAM_TOTAL[lv] < 30 ? (en ? ` (of the ${EXAM_TOTAL[lv]} tests we have)` : `（收录的 ${EXAM_TOTAL[lv]} 场里）`) : "");
// The levels a point was tested at, the reader's own level first, then the
// higher ones (N3 → N2 → N1), then lower: [{ lv, years (sorted) }].
const EXAM_ORDER = ["N5", "N4", "N3", "N2", "N1"];
function examLevels(seen, own) {
  if (!seen) return [];
  const o = EXAM_ORDER.indexOf(own), rank = (lv) => { const i = EXAM_ORDER.indexOf(lv); return i === o ? -1 : i > o ? i : 10 + (o - i); };
  return Object.keys(seen).sort((a, b) => rank(a) - rank(b)).map((lv) => ({ lv, years: [...seen[lv]].sort() }));
}
// Grammar-audio items carry lesson + term, not the point number: find the
// numbered heading of that lesson whose zh pattern is the term (or starts
// with it, "〜からすると／〜からすれば"), then take its EXAM_SEEN entry.
let LESSON_POINTS = null;
function examSeenFor(lesson, term) {
  if (!LESSON_POINTS) {
    LESSON_POINTS = {};
    for (const lv of ["N5", "N4", "N3", "N2", "N1"]) {
      const dir = path.join(__dirname, "grammar", lv);
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) {
        const id = (f.match(/^(lesson\d+)/) || [])[1];
        if (!id) continue;
        LESSON_POINTS[id] = [...fs.readFileSync(path.join(dir, f), "utf-8").matchAll(/^## (\d+)\. (.+?)(?:\|\||$)/gm)]
          .map((m) => ({ no: m[1], term: m[2].split(/[（(]/)[0].trim() }));
      }
    }
  }
  const t = (term || "").trim(), pts = LESSON_POINTS[lesson] || [];
  const p = pts.find((x) => x.term === t) || pts.find((x) => x.term.split(/\s*[／\/]\s*/).includes(t));
  return p ? EXAM_SEEN[`${lesson}#${p.no}`] || null : null;
}
// The tag shows the page's own level when the point was tested there, else
// the nearest higher one (examLevels order).
// Tap-a-word on lesson pages (since 2026-11-23): example sentences carry
// data-wsp (audio pass), the vocabulary table's words are tappable with the
// table's own reading and meaning, and each lesson gets a dictionary per
// language (dist/quiz/w-lessonNN.{zh,en}.json) for site/word-tip.js. Words
// with no meaning yet are listed in dist/.lesson-words-todo.json (write them
// into questions/words/{level}.json, then rebuild).
// a loanword's origin note in one language, as a list to append to a word entry
// The podcast's news texts (import-articles.js), newest first.
const loadArticles = () => {
  const dir = path.join(__dirname, "questions", "articles");
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => /^(ep|nh)\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1));
};
const AR_CSS = `
.ar-f{display:flex;flex-wrap:wrap;gap:.4rem;margin:1.2rem 0 .8rem}.ar-f button,.ar-bar button,.ar-bar select,.ar-more{font:inherit;font-size:.9rem;padding:.35rem .9rem;border:1px solid var(--border);border-radius:99px;background:var(--card-bg);color:var(--text);cursor:pointer}
.ar-f button[aria-pressed=true],.ar-bar button[aria-pressed=true]{background:var(--ui);border-color:var(--ui);color:var(--ui-on)}
.ar-l{list-style:none;margin:0;padding:0}.ar-l li{display:flex;align-items:center;gap:.5rem;margin:0;border-bottom:1px solid var(--border)}.ar-pb{flex:none;width:2.7rem;height:2.7rem;border:1px solid var(--border);border-radius:50%;background:var(--card-bg);color:var(--ui);font-size:.95rem;padding:0 0 0 .15rem;cursor:pointer}.ar-pb:hover{background:var(--ui);color:var(--ui-on)}.ar-l a{display:block;flex:1;min-width:0;padding:.85rem .4rem;color:inherit;text-decoration:none;border-radius:8px}.ar-l a:hover{background:var(--ui-soft)}
.ar-l span{display:block}.ar-t{font-size:1.12rem;font-weight:600;line-height:1.9}.ar-s{font-size:.95rem;line-height:1.5}.ar-m{font-size:.82rem;color:var(--text-muted);margin-top:.15rem}.ar-l li.ar-done .ar-m::after{content:" · " attr(data-x);color:var(--ui);font-weight:600}
.ar-more{display:block;margin:1rem auto 0}.ar-none{color:var(--text-muted);padding:1.5rem 0}
#ar-view{margin-top:1rem}.ar-back{display:inline-block;border:0;background:none;color:var(--link);font:inherit;cursor:pointer;padding:.3rem 0}#ar-view h2{font-size:1.5rem;line-height:1.8;margin:.3rem 0 0;border:0;padding:0}.ar-sub{color:var(--text-muted);margin:.1rem 0 0}
.ar-bar{position:sticky;top:0;z-index:20;display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;margin:1rem 0 .6rem;padding:.6rem 0;background:var(--bg);border-bottom:1px solid var(--border)}.ar-bar .ar-play{background:var(--ui);border-color:var(--ui);color:var(--ui-on);font-weight:600;min-width:6.5rem}.ar-bar .ar-time{font-size:.82rem;color:var(--text-muted);font-variant-numeric:tabular-nums}
.ar-p{display:grid;grid-template-columns:2rem 1fr;gap:0 .5rem;padding:.45rem .5rem;border-radius:10px;scroll-margin:6rem}.ar-p.ar-on{background:var(--ui-soft)}.ar-p .ar-ja{font-size:1.16rem;line-height:2.15;margin:0}
.ar-p .ar-b{width:2rem;height:2rem;margin-top:.45rem;border:0;border-radius:50%;background:none;color:var(--ui);font-size:.8rem;cursor:pointer}.ar-p .ar-b:hover{background:var(--ui-soft)}
.ar-p .ar-tr{grid-column:2;margin:0 0 .2rem;font-size:.95rem;line-height:1.6;color:var(--text-muted)}.ar-p .ar-tb{border:0;background:none;color:var(--link);font:inherit;font-size:.82rem;cursor:pointer;padding:.1rem 0}
#ar-view.ar-cover .ar-p:not(.ar-open) .ar-ja{filter:blur(7px);opacity:.55;user-select:none;cursor:pointer}#ar-view.ar-cover .ar-p:not(.ar-open) .ar-q{pointer-events:none}#ar-view.ar-cover .ar-p:not(.ar-open) .ar-tr{display:none}
.ar-end{margin:1.6rem 0 0;padding-top:1.1rem;border-top:1px solid var(--border)}.ar-end h3{font-size:1.05rem;margin:0 0 .5rem}.ar-v{list-style:none;margin:0 0 1.2rem;padding:0;columns:2;column-gap:2rem}.ar-v li{display:flex;align-items:center;gap:.6rem;break-inside:avoid;margin:0;padding:.25rem 0;line-height:1.7}.ar-v li>span{flex:none}.ar-v li>span+span{flex:1;min-width:0;color:var(--text-muted);font-size:.92rem;line-height:1.5}.ar-wb{flex:none;width:2.1rem;height:2.1rem;border:1px solid var(--ui);border-radius:50%;background:none;color:var(--ui);font-size:1rem;line-height:1;padding:0;cursor:pointer}.ar-wb.on{background:var(--ui-soft);border-color:transparent}.ar-wall{float:right;font:inherit;font-size:.85rem;font-weight:400;border:1px solid var(--border);border-radius:99px;background:var(--card-bg);color:var(--ui);padding:.25rem .8rem;cursor:pointer}.ar-wall:disabled{color:var(--text-muted);cursor:default}
.ar-h{font-size:1.05rem;font-weight:700;margin:1.4rem 0 .3rem;padding:0 .5rem}.ar-qz{margin:0 0 1.4rem;padding-left:1.4rem}.ar-qz li{margin:.5rem 0;line-height:1.8}.ar-qz button{border:0;background:none;color:var(--link);font:inherit;font-size:.9rem;cursor:pointer;padding:0 0 0 .5rem}.ar-qz b:not([hidden]){display:block;font-weight:600;color:var(--ui)}
.ar-go{display:flex;flex-wrap:wrap;gap:.6rem 1.2rem;align-items:center}.ar-go button{font:inherit;font-weight:600;border:0;border-radius:10px;background:var(--ui);color:var(--ui-on);padding:.65rem 1.3rem;cursor:pointer}
@media (min-width:769px){.ar-bar{top:calc(3.7rem + var(--sat))}}@media (max-width:768px){.ar-bar{transition:top var(--transition-slow)}html:not(.mbar-hidden) .ar-bar{top:calc(var(--mbar-h, 48px) + var(--sat))}html.mbar-hidden .ar-bar{top:var(--sat)}.ar-v{columns:1}.ar-p{padding:.4rem 0;grid-template-columns:1.7rem 1fr;gap:0 .3rem}.ar-p .ar-b{width:1.7rem}.ar-bar{gap:.35rem}.ar-bar button,.ar-bar select{font-size:.84rem;padding:.35rem .6rem}.ar-bar .ar-play{min-width:5.2rem}.ar-bar select{width:4.2rem}.ar-listen .ar-time{display:none}.ar-listen .ar-bar{gap:.3rem}.ar-listen .ar-bar button,.ar-listen .ar-bar select{font-size:.8rem;padding:.35rem .5rem}.ar-listen .ar-bar .ar-play{min-width:4.6rem}.ar-listen .ar-bar select{width:3.7rem}}@media (max-width:380px){.ar-bar .ar-time{display:none}}`;
const ORIG = (k, code) => { const o = require("./build-words.js").origin(k); return o ? [o[code]] : []; };
const LESSON_WORDS = (() => {
  const lib = require("./build-words.js"), crypto = require("crypto"), todo = {};
  const WT_HASH = crypto.createHash("md5").update(WORD_STATE_JS + fs.readFileSync(path.join(__dirname, "site", "word-tip.js"), "utf-8")).digest("hex").slice(0, 8);
  const vocab = (md) => {
    const sec = (md.split(/^## 本课单词表.*$/m)[1] || "").split(/^## /m)[0], out = {};
    for (const line of sec.split("\n")) {
      const c = line.split("|").map((x) => x.trim());
      if (c.length < 5 || !c[1] || /^-+$/.test(c[1]) || c[1] === "单词") continue;
      const w = c[1].replace(/[*`]/g, ""), [zhRaw, enRaw = ""] = c[3].split("//");
      if (!/[぀-ヿ一-鿿]/.test(w)) continue;
      out[w] = { r: c[2].replace(/[*`]/g, ""), zh: zhRaw.split(/（|——/)[0].trim(), en: enRaw.replace(/^\s*\([^)]*\)\s*/, "").split(/\s+—\s+/)[0].trim() };
    }
    return out;
  };
  const page = (id, level, md, html) => {
    const extra = vocab(md), key = `page:${id}`;
    // the table's word cell (no furigana there): a word button
    html = html.replace(/(<table class="word-table">[\s\S]*?<\/table>)/, (t) => t.replace(/<tr>\n<td>([^<]+)<\/td>/g, (m, w) =>
      extra[w.trim()] ? `<tr>\n<td><span class="q-w" data-k="${w.trim()}" role="button" tabindex="0">${w}</span></td>` : m));
    const d = lib.dictionary(key), seen = lib.SEEN[key] || new Map(), src = {};
    for (const code of ["zh", "en"]) {
      const out = {};
      for (const [k, v] of Object.entries(d)) out[k] = typeof v === "string" ? v : extra[k] ? [extra[k].r, extra[k][code]].concat(ORIG(k, code)) : v[1] ? [v[0], v[1][code]].concat(v[2] ? [v[2][code]] : []) : [v[0]];
      for (const [k, x] of Object.entries(extra)) if (!out[k] || typeof out[k] === "string") out[k] = [x.r, x[code]].concat(ORIG(k, code));
      const file = `w-${id}.${code}.json`, body = JSON.stringify(out);
      fs.mkdirSync(path.join(__dirname, "dist", "quiz"), { recursive: true });
      fs.writeFileSync(path.join(__dirname, "dist", "quiz", file), body);
      src[code] = `${SITE_PATH}quiz/${file}?v=${crypto.createHash("md5").update(body).digest("hex").slice(0, 8)}`;
    }
    for (const [k, v] of Object.entries(d)) if (typeof v !== "string" && !v[1] && !extra[k]) {
      (todo[level] = todo[level] || {})[k] = todo[level][k] || { w: k, r: v[0], lesson: id, ctx: (seen.get(k) || {}).ctx || "" };
    }
    fs.writeFileSync(path.join(__dirname, "dist", ".lesson-words-todo.json"), JSON.stringify(Object.fromEntries(Object.entries(todo).map(([lv, m]) => [lv, Object.values(m)])), null, 1));
    return html + `\n<div id="wt" hidden data-src-zh="${src.zh}" data-src-en="${src.en}" data-lv="${level}" data-via="lesson"></div><script src="${SITE_PATH}word-tip.js?v=${WT_HASH}" defer></script>`;
  };
  return { lib, page };
})();

// Practice question id → grammar point, filled while the levels' banks are
// written, saved as quiz/qrefs.json for /my-grammar/.
const QREFS = {};

// Checklist items → lesson points (questions/grammar-list-map.json:
// { N5_grammar_list: { "<item zh text>": "lessonNN#K" } }).
const GL_MAP = (() => {
  const f = path.join(__dirname, "questions", "grammar-list-map.json");
  const raw = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")) : {}, out = {};
  for (const [page, m] of Object.entries(raw)) out[page] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k.replace(/\s+/g, " ").trim(), v]));
  return out;
})();
// The id build.js gives a lesson h2 (zh side, marked-escaped, spaces → _,
// [<>"'&] dropped), for links to "lessonNN#K".
let POINT_SLUGS = null;
function pointSlug(ref) {
  if (!POINT_SLUGS) {
    POINT_SLUGS = {};
    for (const lv of ["N5", "N4", "N3", "N2", "N1"]) {
      const dir = path.join(__dirname, "grammar", lv);
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) {
        const id = (f.match(/^(lesson\d+)/) || [])[1];
        if (!id) continue;
        for (const m of fs.readFileSync(path.join(dir, f), "utf-8").matchAll(/^## (\d+)\. (.+?)(?:\|\||$)/gm)) {
          const zh = `${m[1]}. ${m[2]}`.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
          POINT_SLUGS[`${id}#${m[1]}`] = zh.replace(/[\s　]+/g, "_").replace(/[<>"'&]/g, "");
        }
      }
    }
  }
  return POINT_SLUGS[ref] || "";
}
function gaExam(items, level) {
  for (const it of items) {
    const s = examSeenFor(it.lesson, it.term) || (it.key ? examSeenFor(it.lesson, it.key.slice(it.key.indexOf(":") + 1)) : null);
    const lvs = examLevels(s, level), top = lvs[0];
    it.exam = top ? top.years : [];
    if (top) { it.examLv = top.lv; it.examAll = lvs; }
  }
  return items;
}

const PRACTICE_HEADING = /练习|練習|Practice|Quiz|测验|改错|Error Correction|填空|Fill in|翻译|Translat|答案|Answers|选择|(?<!How to )Choose/i;

// The text to speak for an example <li>, or "" if it isn't a model Japanese
// sentence. Translations in （…）/(…) are dropped.
function audioText(content) {
  const raw = content
    .replace(/<ruby>([^<]*)<rp>[^<]*<\/rp><rt>[^<]*<\/rt><rp>[^<]*<\/rp><\/ruby>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  // Fill-in blanks.
  if (/（[\s　]*）|\([\s　]*\)|＿|_{2,}/.test(raw)) return "";
  const outside = raw
    .replace(/（[^）]*）|\([^)]*\)|\[[^\]]*\]/g, "")
    .replace(/^\s*[A-Za-z][A-Za-z ]*[:：]\s*/, "");  // "Plain past: …"
  if (
    /[❌✗✕×△]/.test(outside) ||               // wrong / questionable examples
    /[→⇒=＝+＋]/.test(outside) ||              // glosses, answers, formulas
    /[a-z]{3,}/.test(outside) ||               // English notes (ABC, SNS are fine)
    /(^|\s)[a-dａ-ｄ][.．)）]/.test(outside) || // a. b. c. options
    /，/.test(outside) ||                       // Chinese comma (Japanese uses 、)
    /^[^：:぀-ヿ]*[、…"“][^：:぀-ヿ]*[：:]/.test(outside) || // Chinese list label 手段、方法：
    hasSC(outside)                            // Chinese
  ) return "";
  const plain = outside
    .replace(/(^|\s)[A-ZＡ-Ｚ][：:]\s*/g, "$1")  // dialogue labels A： B：
    .replace(/^[\u4e00-\u9fff]{1,4}[：:]\s*/, "")  // scene labels 面接：
    .replace(/[→❌✓✗⚠️📖↑↓←→●■□▶︎•·…✅⭕○◯]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // A real sentence: ends in 。！？ and has kana.
  if (plain.length < 2 || !/[。！？]/.test(plain)) return "";
  if (!/[぀-ゟ゠-ヿ]/.test(plain)) return "";
  return plain;
}

// ─── Build ───
async function main() {
  console.log("Initializing kuroshiro...");
  const kuro = await initKuroshiro();
  console.log("Kuroshiro ready.");
  if (NOTES_SRC) await fetchDiscuss();

  const today = new Date().toISOString().slice(0, 10);
  const groups = discoverFiles();
  const marked = new Marked({ gfm: true, breaks: false });
  // No strikethrough: the notes write ranges as 越~越~ / 别说~就连~也, which GFM
  // would turn into <del>. Put the tildes back.
  marked.use({ renderer: { del(token) { const t = token.raw.startsWith("~~") ? "~~" : "~"; return t + this.parser.parseInline(token.tokens) + t; } } });

  const sidebarHtml = [];
  // Practice / mock test / flashcard links for a level that has questions.
  // Asked for on every lesson page: the level's whole bank is read from disk once, not each time (138 s of a 186 s build).
  const quizPagesOf = {}, quizPages = (level) => (quizPagesOf[level] = quizPagesOf[level] || quizPagesRead(level)).map((x) => ({ ...x }));
  const quizPagesRead = (level) => {
    if (!QUIZ_LINKS || !/^N[1-5]$/.test(level) || !loadQuizLevel(level).qs.length) return [];
    const lv = level.toLowerCase();
    return [
      { href: `${SITE_PATH}${lv}-practice/`, zh: "✍ 练习题", en: "✍ Practice questions" },
      loadQuizLevel(level).qs.some((q) => q._kind === "choukai") && { href: `${SITE_PATH}${lv}-listening/`, zh: "🎧 听力练习", en: "🎧 Listening practice" },
      fs.existsSync(path.join(__dirname, "questions", level, "mock-1")) && { href: `${SITE_PATH}${lv}-mock-test/`, zh: "⏱ 模拟题", en: "⏱ Mock test" },
      ...SUBSET_PAGES.filter((p) => p.levels.includes(level)).map((p) => ({ href: `${SITE_PATH}${lv}-${p.id}/`, zh: `${p.ic} ${p.zh}练习`, en: `${p.ic} ${p.en} practice` })),
      { href: `${SITE_PATH}${lv}-cards/`, zh: "🗂 语法卡片", en: "🗂 Grammar flashcards" },
      fs.existsSync(path.join(__dirname, "questions", "grammar-audio", `${lv}.json`)) && { href: `${SITE_PATH}${lv}-grammar-audio/`, zh: "🎧 语法听读", en: "🎧 Grammar audio" },
    ].filter(Boolean);
  };
  // Link text that says what the page is, the way people search for it
  // ("JLPT N5 listening practice"), for links outside the sidebar.
  const quizLinkText = (q, level, en) => {
    const kind = (q.href.match(/-([a-z-]+)\/$/) || [])[1];
    const T = { practice: ["✍ JLPT " + level + " 练习题", "✍ JLPT " + level + " practice test"], listening: ["🎧 JLPT " + level + " 听力练习", "🎧 JLPT " + level + " listening practice"],
      reading: ["📖 JLPT " + level + " 阅读练习", "📖 JLPT " + level + " reading practice"], vocabulary: ["🔤 JLPT " + level + " 词汇练习", "🔤 JLPT " + level + " vocabulary practice"],
      grammar: ["✍ JLPT " + level + " 语法练习", "✍ JLPT " + level + " grammar practice"],
      "mock-test": ["⏱ JLPT " + level + " 模拟题", "⏱ JLPT " + level + " mock test"], cards: ["🗂 " + level + " 语法卡片", "🗂 " + level + " grammar flashcards"],
      "grammar-audio": ["🎧 " + level + " 语法听读", "🎧 " + level + " grammar audio"] }[kind];
    return T ? T[en ? 1 : 0] : en ? q.en : q.zh;
  };
  // Grammar audio: lesson id → { level page, points } (questions/grammar-audio/{lv}.json).
  let gaLessonMap = null;
  const gaLesson = (id) => {
    if (!gaLessonMap) {
      gaLessonMap = {};
      for (const lv of ["n5", "n4", "n3", "n2", "n1"]) {
        const f = path.join(__dirname, "questions", "grammar-audio", `${lv}.json`);
        if (!fs.existsSync(f)) continue;
        for (const it of JSON.parse(fs.readFileSync(f, "utf-8")).items) {
          const e = gaLessonMap[it.lesson] = gaLessonMap[it.lesson] || { lv, n: 0 };
          e.n++;
        }
      }
    }
    return gaLessonMap[id];
  };
  const articlesHtml = [];
  const audioRequests = [];
  const audioSeen = new Set();
  const lessonPages = []; // for individual page generation
  await LESSON_WORDS.lib.init();   // kuromoji for the lessons' tap-a-word spans
  let firstId = null;

  for (const group of groups) {
    const groupItems = [];
    for (const file of group.files) {
      const md = fs.readFileSync(file.path, "utf-8");
      const title = extractTitle(md);
      const shortTitle = title.length > 40 ? title.slice(0, 38) + "…" : title;
      const topLead = extractTopLead(md);
      const firstMeaningZh = topLead ? null : extractFirstMeaningZh(md);
      // English equivalents, used for the English-first SEO meta description.
      const topLeadEn = extractTopLeadEn(md);
      const firstMeaningEn = topLeadEn ? null : extractFirstMeaningEn(md);
      if (!firstId) firstId = file.id;

      // Pre-process bilingual blocks: :::zh ... ::: / :::en ... :::
      // Use HTML comments to avoid markdown parser issues, then replace after parsing
      const bilingualMd = md.replace(
        /^:::(zh|en)\s*\n([\s\S]*?)^:::\s*$/gm,
        (_, lang, content) => `<!--lang:${lang}:start-->\n${content.trim()}\n\n<!--lang:${lang}:end-->`
      );

      // Parse markdown to HTML
      let html = await marked.parse(bilingualMd);

      // Convert language markers to divs (with lang attribute for SEO)
      html = html.replace(/<!--lang:(zh|en):start-->/g, (_, lang) =>
        lang === "zh" ? '<div class="lang-zh" lang="zh-CN">' : '<div class="lang-en" lang="en">'
      );
      html = html.replace(/<!--lang:(zh|en):end-->/g, '</div>');

      // Bilingual headings: <h2>中文||English</h2>
      html = html.replace(
        /(<h[1-6][^>]*>)(.+?)\|\|(.+?)(<\/h[1-6]>)/g,
        (_, open, zh, en, close) =>
          `${open}<span class="lang-zh">${zh.trim()}</span><span class="lang-en">${en.trim()}</span>${close}`
      );

      // Bilingual table cells and list items: 中文//English. Inline markup is
      // fine on either side as long as it doesn't straddle the //; a "://"
      // (URL) never splits, and a task-list checkbox stays in front.
      html = html.replace(
        /(<(td|th|li)\b[^>]*>(?:<input[^>]*>\s*)?)([\s\S]*?)(<\/\2>)/g,
        (m, open, tag, body, close) => {
          if (tag === "li" && /<(ul|ol|li)\b/.test(body)) return m;
          const re = /(?<!:)\/\//g;
          let hit;
          while ((hit = re.exec(body))) {
            const before = body.slice(0, hit.index);
            if (before.lastIndexOf("<") <= before.lastIndexOf(">")) break;
          }
          if (!hit) return m;
          const zh = body.slice(0, hit.index).trim(), en = body.slice(hit.index + 2).trim();
          return `${open}<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>${close}`;
        }
      );

      // Add class to word tables (tables whose first row has 单词)
      html = html.replace(
        /(<table>[\s\S]*?<th>单词<\/th>[\s\S]*?<\/table>)/g,
        (match) => match.replace("<table>", '<table class="word-table">')
          .replace(/<th>单词<\/th>/, '<th><span class="lang-zh">单词</span><span class="lang-en">Word</span></th>')
          .replace(/<th>读音<\/th>/, '<th><span class="lang-zh">读音</span><span class="lang-en">Reading</span></th>')
          .replace(/<th>含义<\/th>/, '<th><span class="lang-zh">含义</span><span class="lang-en">Meaning</span></th>')
          // Meaning cells: "(POS) senses — note; 「搭配」 gloss; 「搭配」 gloss"
          // (zh: "senses（POS）——note；「搭配」gloss"). The part of speech gets
          // a tag, the note a muted line, and each 「…」 collocation its own
          // line; 「…」 becomes a colloc-ja span, which addFurigana annotates
          // even though the rest of the word table is skipped.
          .replace(/(<span class="lang-(?:zh|en)">)([^<]*)(<\/span>)/g, (m, open, text, close) => {
            const ja = (s) => s.replace(/「([^」]+)」/g, '<span class="colloc-ja" lang="ja">$1</span>');
            const note = text.match(/^(.*?)\s*(?: — |——)\s*(.+)$/);
            let head = note ? note[1] : text;
            head = head.replace(/^\(([^)]+)\)\s*/, '<span class="pos">$1</span> ')
              .replace(/（([^）]*(?:词|语|名)[^）]*)）$/, ' <span class="pos">$1</span>');
            if (!note) return `${open}${head}${close}`;
            const parts = note[2].split(/\s*[;；]\s*(?=「)/);
            const gloss = /^「/.test(parts[0]) ? "" : parts.shift();
            const collocs = parts.map((p) => `<span class="colloc">${ja(p.replace(/」\s*/, "」 "))}</span>`).join("");
            return open + head
              + (gloss ? `<span class="gloss-note">${ja(gloss)}</span>` : "")
              + (collocs ? `<span class="collocs">${collocs}</span>` : "") + close;
          })
      );
      // Answer toggles: "答案 / Answers" → one label per language; a bare
      // "答案" gets the English one.
      html = html.replace(/<summary>([^<\/]*?)\s*\/\s*([A-Za-z][^<]*)<\/summary>/g,
        (_, zh, en) => `<summary><span class="lang-zh">${zh.trim()}</span><span class="lang-en">${en.trim()}</span></summary>`);
      html = html.replace(/<summary>答案<\/summary>/g,
        '<summary><span class="lang-zh">答案</span><span class="lang-en">Answers</span></summary>');

      // a11y: marked emits <th> without scope, which Lighthouse flags on
      // large tables. All lesson tables are column-major (header row),
      // so scope="col" is always correct.
      html = html.replace(/<th(\s[^>]*)?>/g, (m, attrs) =>
        attrs && /\bscope=/.test(attrs) ? m : `<th${attrs || ""} scope="col">`
      );

      // a11y: dual-header tables — when the first <th> in <thead> is empty,
      // the first <td> in each <tbody> row is actually a row label
      // (e.g. "现在"/"过去" in conjugation tables). Promote those to
      // <th scope="row"> so screen readers can associate body cells with
      // both the column and row header.
      html = html.replace(/<table\b[^>]*>[\s\S]*?<\/table>/g, (tableHtml) => {
        const thead = tableHtml.match(/<thead>([\s\S]*?)<\/thead>/);
        if (!thead) return tableHtml;
        const firstTh = thead[1].match(/<th[^>]*>([\s\S]*?)<\/th>/);
        if (!firstTh || firstTh[1].trim() !== "") return tableHtml;
        return tableHtml.replace(/<tbody>([\s\S]*?)<\/tbody>/, (m, body) => {
          const newBody = body.replace(
            /<tr>(\s*)<td(\s[^>]*)?>([\s\S]*?)<\/td>/g,
            (mm, ws, attrs, content) => `<tr>${ws}<th scope="row"${attrs || ""}>${content}</th>`
          );
          return `<tbody>${newBody}</tbody>`;
        });
      });
      // Wide tables scroll sideways inside their own box on phones instead of
      // widening the whole page.
      html = html.replace(/<table\b[\s\S]*?<\/table>/g, (t) => `<div class="table-scroll">${t}</div>`);

      // Enable checklist checkboxes (remove disabled, add data attributes)
      let checkIdx = 0;
      html = html.replace(
        /<input (checked="" )?disabled="" type="checkbox">/g,
        (match, checked) => {
          const idx = checkIdx++;
          return `<input type="checkbox" data-lesson="${file.id}" data-idx="${idx}"${checked ? ' checked' : ''}>`;
        }
      );
      // Wrap each item in a <label> so the text names its checkbox (a11y) and
      // clicking the text ticks it. Checklist pages (N5_grammar_list …): an item
      // that a lesson teaches (questions/grammar-list-map.json, keyed by the
      // item's zh text) ticks that grammar point — data-g, the same 'g:lessonNN#K'
      // state as the lesson's "got it" — and gets a → link to it.
      const glMap = GL_MAP[file.id];
      html = html.replace(/<li>(<input type="checkbox" data-lesson[^>]*>)([\s\S]*?)<\/li>/g, (m, input, body) => {
        const zh = ((body.match(/<span class="lang-zh">([\s\S]*?)<\/span>/) || [])[1] || body).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
        const ref = glMap && glMap[zh];
        if (!ref) return `<li><label>${input}${body}</label></li>`;
        const slug = pointSlug(ref), [lid] = ref.split("#");
        return `<li><label>${input.replace("<input ", `<input data-g="${ref}" `)}${body}</label> <a class="gl-go" href="${SITE_PATH}${lid}/${slug ? "#" + encodeURI(slug) : ""}" aria-label="${lid}">→</a></li>`;
      });

      // Extract grammar points from h2 headings — feeds the per-level 速查表,
      // lesson pills, RSS descriptions, and SEO titles/descriptions.
      //
      // A heading "## N. <name>（中文释义）||English" becomes a grammar point
      // when its <name> (numbering + （…） gloss stripped) is one of:
      //   (a) a 〜/～ tilde pattern — the canonical grammar-pattern marker;
      //   (b) a standard conjugation-form name written in kanji
      //       (使役形 / 受身形 / 可能形 …) — these carry no kana of their own,
      //       so the old tilde/kana test silently dropped whole lessons
      //       (N4 18–20, N5 11, …) from the 速查表;
      //   (c) a kana 文型 tucked inside the （…） gloss
      //       (e.g. 动作的授受（〜てあげる/てもらう/てくれる）);
      //   (d) a short kana-dominant pattern like て形 / ます形.
      // Boilerplate / non-grammar sections (单词表・练习・复习计划・辨析・对比・
      // 图解・模板 …) are rejected via SECTION_NOISE. Tilde patterns are kept
      // unconditionally so a noise word in their gloss never drops them.
      const FORM_TERMS = /(使役受身形|使役形|受身形|受動形|可能形|意向形|意志形|命令形|禁止形|形容词副词化|形容詞副詞化)/;
      const SECTION_NOISE = /(单词表|本课单词|今日|练习|練習|复习计划|复习|总复习|总復習|总结|总览|総覧|辨析|对照表|对照|对比|三者|\bvs\b|图解|常见错误|整理|汇总|卡片|模板|套路|清单|策略|过渡指南|考点|考试策略|切换规则|不同表达|完整活用表|高頻)/i;
      const grammarPoints = [];
      const cleanPoints = [];
      // Same points for English pages: a label with Chinese in it
      // (形容词副词化, 〜そうだ ①— "看起来……") takes the heading's English
      // side instead, minus its numbering, (…) gloss and "— …" tail.
      const cleanPointsEn = [];
      const mdH2Regex = /^##\s+(.+)$/gm;
      let mdH2Match;
      while ((mdH2Match = mdH2Regex.exec(md)) !== null) {
        const headingText = mdH2Match[1].replace(/[#*`]/g, "").trim();
        // Use text before || on bilingual headings, then strip "1. " numbering.
        const rawName = (headingText.includes("||") ? headingText.split("||")[0] : headingText).trim();
        const name = rawName.replace(/^\d+[.、．]\s*/, "").trim();
        if (!name) continue;
        const outside = name.replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "").trim();
        const parenKana = name.match(/[（(]\s*([^（）()]*[〜～][^（）()]*?)\s*[）)]/);
        let label = null;
        if (/[〜～]/.test(outside)) {
          label = outside;                                  // (a) tilde pattern
        } else if (SECTION_NOISE.test(name)) {
          continue;                                         // boilerplate / non-grammar section
        } else if (FORM_TERMS.test(outside)) {
          label = outside;                                  // (b) kanji conjugation-form name
        } else if (parenKana) {
          label = parenKana[1].trim();                      // (c) kana 文型 lifted from （…）
        } else if (outside.length <= 8) {                   // (d) short kana-dominant pattern
          const kanaCount = (outside.match(/[぀-ゟ゠-ヿ]/g) || []).length;
          if (kanaCount >= 1 && kanaCount >= outside.length / 2 &&
              !/[的与和及或]/.test(outside) && !/(用法|应用|基本|形式)/.test(outside)) {
            label = outside;
          }
        }
        if (!label) continue;
        grammarPoints.push(name);
        cleanPoints.push(label);
        const enName = headingText.includes("||") ? headingText.split("||").pop() : "";
        const enLabel = enName.replace(/^\d+[.、．]\s*/, "").replace(/（[^）]*）|\([^)]*\)/g, "").split(/\s*[—–:]\s*/)[0].trim();
        cleanPointsEn.push(hasSC(label) && enLabel ? enLabel : label);
      }

      // Lesson meta line: last-updated date + reading time. Inserted right
      // after H1 so the freshness signal is visible to readers and Google
      // can extract it for the SERP snippet. Also fuels datePublished /
      // dateModified in the Article schema below.
      const lessonLastMod = gitLastMod(file.path) || today;
      const lessonFirstMod = gitFirstMod(file.path) || lessonLastMod;
      const readingMin = computeReadingTime(html);
      const lessonMetaHtml = `<div class="lesson-meta"><span class="lang-zh">📅 最后更新 <time datetime="${lessonLastMod}">${lessonLastMod}</time> · ⏱ 阅读约 ${readingMin} 分钟 · <span class="by">作者：<a href="${SITE_PATH}about/#author" rel="author">jpnotes</a></span></span><span class="lang-en">📅 Updated <time datetime="${lessonLastMod}">${lessonLastMod}</time> · ⏱ ${readingMin} min read · <span class="by">By <a href="${SITE_PATH}about/#author" rel="author">jpnotes</a></span></span>` +
        // share this lesson (settings-modal.js handles [data-jp-share])
        (/^lesson\d/.test(file.id) ? ` <button type="button" class="lesson-share" data-jp-share="lesson"><span class="lang-zh">↗ 分享这一课</span><span class="lang-en">↗ Share this lesson</span></button></div>` : ` <button type="button" class="lesson-share" data-jp-share="page"><span class="lang-zh">↗ 分享这一页</span><span class="lang-en">↗ Share this page</span></button></div>`);
      html = html.replace(/(<\/h1>)/, `$1\n${lessonMetaHtml}`);

      // SEO lead paragraph: keyword-rich summary inserted after h1.
      // If the lesson markdown has its own top-of-file :::zh / :::en block,
      // mark those rendered divs with the seo-lead class instead of adding
      // a templated paragraph — this prevents lesson pages from starting with
      // near-identical "本课讲解 X 的接续规则…" boilerplate, which is what
      // makes Google flag pages as 已抓取-未编入索引.
      const groupLevel = group.label;
      if (topLead) {
        html = html.replace(
          /(<div class=")lang-zh(" lang="zh-CN">)/,
          "$1lang-zh seo-lead$2"
        );
        html = html.replace(
          /(<div class=")lang-en(" lang="en">)/,
          "$1lang-en seo-lead$2"
        );
      } else if (cleanPoints.length > 0) {
        const pointsZh = cleanPoints.slice(0, 6).map(p => `<strong>${p}</strong>`).join("、");
        const pointsEn = cleanPointsEn.slice(0, 6).map(p => `<strong>${p}</strong>`).join(", ");
        const seoLead = `<p class="seo-lead"><span class="lang-zh">本课讲解 ${groupLevel} 语法 ${pointsZh} 的接续规则、含义、例句辨析与易错点对比，配套练习题与 JLPT ${groupLevel} 备考要点。</span><span class="lang-en">This lesson covers the ${groupLevel} grammar points ${pointsEn}: how they conjugate, what they mean, example sentences, comparisons and common mistakes, plus practice questions for the JLPT ${groupLevel}.</span></p>`;
        html = html.replace(/(<\/h1>)/, `$1\n${seoLead}`);
      }

      // Add id attributes to h2 elements for direct linking (#5)
      html = html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/gi, (match, attrs, content) => {
        // If bilingual (has lang-zh span), use only the zh text for slug
        const zhMatch = content.match(/<span class="lang-zh">([\s\S]*?)<\/span>/);
        let slugSource;
        if (zhMatch) {
          slugSource = zhMatch[1].replace(/<[^>]+>/g, "").trim();
        } else {
          slugSource = content.replace(/<[^>]+>/g, "").trim();
        }
        // Generate a clean id from the text
        const slug = slugSource.replace(/[\s\u3000]+/g, "_").replace(/[<>"'&]/g, "");
        return `<h2${attrs} id="${slug}">${content}</h2>`;
      });

      // Grammar points the real test has asked (EXAM_SEEN): a line under the
      // numbered heading with the sittings and a link to the level's list.
      html = html.replace(/(<h2\b[^>]*>)([\s\S]*?)(<\/h2>)/g, (m, open, content) => {
        const no = (content.replace(/<[^>]+>/g, "").match(/^\s*(\d+)\./) || [])[1];
        const lvs = no ? examLevels(EXAM_SEEN[`${file.id}#${no}`], groupLevel) : [];
        if (!lvs.length) return m;
        const ZH = (ys) => ys.map((y) => `${y.slice(0, 4)}年${+y.slice(5)}月`).join("、");
        const EN = (ys) => ys.map((y) => `${+y.slice(5) === 7 ? "Jul" : "Dec"} ${y.slice(0, 4)}`).join(", ");
        const href = (lv) => `${SITE_PATH}jlpt-${lv.toLowerCase()}-past-exam-grammar/`;
        if (lvs.length === 1) {
          const { lv, years } = lvs[0];
          return `${m}\n<p class="exam-seen"><span class="lang-zh">📝 ${lv} 真题考过 ${years.length} 次${examOf(lv, false)}：${ZH(years)}（<a href="${href(lv)}">${lv} 历年真题语法</a>）</span><span class="lang-en">📝 On past JLPT ${lv} tests ${years.length === 1 ? "once" : `${years.length} times`}${examOf(lv, true)}: ${EN(years)} (<a href="${href(lv)}">${lv} grammar from past tests</a>)</span></p>`;
        }
        // tested at several levels: counts per level, the sittings on hover
        const zh = lvs.map(({ lv, years }) => `<a href="${href(lv)}" title="${ZH(years)}">${lv} 考过 ${years.length} 次${examOf(lv, false)}</a>`).join(" · ");
        const en = lvs.map(({ lv, years }) => `<a href="${href(lv)}" title="${EN(years)}">${lv} ${years.length}×${examOf(lv, true)}</a>`).join(" · ");
        return `${m}\n<p class="exam-seen"><span class="lang-zh">📝 真题：${zh}</span><span class="lang-en">📝 On past JLPT tests: ${en}</span></p>`;
      });
      // "Got it" on every numbered grammar point (not practice / comparison /
      // review headings), first in the exam line when there is one. State: the
      // gm script in the page (jp_grammar_checks 'g:lessonNN#K').
      if (/^lesson\d/.test(file.id)) {
        html = html.replace(/(<h2\b[^>]*>([\s\S]*?)<\/h2>)(\n<p class="exam-seen">)?/g, (m, h2, content, exam) => {
          const text = content.replace(/<[^>]+>/g, "");
          const no = (text.match(/^\s*(\d+)\./) || [])[1];
          // comparison tables and reviews are not points; "比较表达" (comparatives) is
          if (!no || PRACTICE_HEADING.test(text) || /比较表(?!达)|比較表(?!現)|对比表|辨析|复习|总结|\svs\s|Review|Summary/i.test(text)) return m;
          // + the "add to my grammar cards" toggle (/my-grammar/, 'gs:lessonNN#K')
          const btn = `<button type="button" class="gotit" data-g="${file.id}#${no}" aria-pressed="false"><span class="lang-zh">标记掌握</span><span class="lang-en">Mark as learned</span></button><button type="button" class="gotit gotit-add" data-ga="${file.id}#${no}" aria-pressed="false"><span class="lang-zh">加入语法本</span><span class="lang-en">Add to My grammar</span></button>` +
            // share this grammar point: the link goes to its section (data-sec: the heading
            // just above; settings-modal.js reads its id when clicked)
            `<button type="button" class="gotit gotit-share" data-jp-share="point" data-sec="1" title="分享这个语法点 / Share this grammar point"><span class="lang-zh">↗ 分享</span><span class="lang-en">↗ Share</span></button>`;
          // What the reader does (.gp-acts) and what the tests asked (.exam-seen) are two lines.
          return `${h2}\n<p class="gp-acts">${btn}</p>${exam || ""}`;
        });
      }

      // Add furigana (kana-based detection)
      console.log(`  Processing ${file.id}...`);
      html = await addRomaji(kuro, html);
      html = await addFurigana(kuro, html);

      // Tag <li data-ja> example sentences with audio IDs. Practice sections
      // (and anything that isn't a model sentence: blanks, ❌ examples,
      // options, glosses, formulas, English) get no audio.
      let practiceH2 = false, practiceH3 = false;
      html = html.replace(/<h([23])\b[^>]*>([\s\S]*?)<\/h\1>|<li data-ja([^>]*)>([\s\S]*?)<\/li>/g, (match, hLevel, hContent, attrs, content) => {
        if (hLevel) {
          const isPractice = PRACTICE_HEADING.test(hContent.replace(/<[^>]+>/g, ""));
          if (hLevel === "2") { practiceH2 = isPractice; practiceH3 = false; }
          else practiceH3 = isPractice;
          return match;
        }
        if (/word-table/.test(attrs) || practiceH2 || practiceH3) return match;
        const plain = audioText(content);
        if (!plain) return match;
        const audioId = audioIdFor(plain);
        if (!audioSeen.has(audioId)) {
          audioSeen.add(audioId);
          audioRequests.push({ id: audioId, text: plain });
        }
        // The trailing (translation) goes on its own line under the sentence;
        // the brackets stay in the text (copy, AI quote cleaning) but are hidden.
        content = content.replace(/\s*([（(])([^（()）]+)([)）])\s*$/, (m, open, inner, close) =>
          `<span class="ex-tr"><span class="ex-p">${open}</span>${inner}<span class="ex-p">${close}</span></span>`);
        // Tap-a-word (site/word-tip.js): the sentence's [surface, lemma] pairs,
        // and the words go into this lesson's dictionary (LESSON_WORDS below).
        let wsp = "";
        if (/^lesson\d/.test(file.id)) {
          LESSON_WORDS.lib.wordsOf(`page:${file.id}`, [plain]);
          const sp = LESSON_WORDS.lib.spansOf(plain);
          if (sp.length) wsp = ` data-wsp="${JSON.stringify(sp).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`;
        }
        // Only show 🔊 once the mp3 exists (build-audio.py fills the gaps).
        if (!AUDIO_FILES.has(audioId)) return `<li data-ja data-ex${attrs}${wsp}>${content}</li>`;
        return `<li data-ja data-ex${attrs}${wsp} data-audio="${audioId}">${content}</li>`;
      });

      const lessonMatch = file.id.match(/^lesson(\d+)/);
      const lessonNum = lessonMatch ? lessonMatch[1] : "";
      const jaTitle = JA_TITLES[file.id];
      const enNav = navEn(title);
      if (jaTitle && enNav) { EN_TITLES[file.id] = enNav; SIDE_EN[file.id] = sideEn(file.id, enNav); }
      const navTitle = jaTitle ? biTitle(file.id, jaTitle) : shortTitle;
      const sideTitle = jaTitle && enNav ? `<span class="lang-zh">${jaTitle}</span><span class="lang-en">${escT(SIDE_EN[file.id])}</span>` : navTitle;
      // Lessons: the number in its own column, so titles align and wrap
      // under themselves instead of under "Lesson".
      const sidebarTitle = jaTitle
        ? (lessonNum ? `<span class="nav-num">${lessonNum}</span><span class="nav-title">${sideTitle}</span>` : sideTitle)
        : shortTitle;
      groupItems.push(
        `<a class="nav-item" href="${SITE_PATH}${file.id}/" data-target="${file.id}">${sidebarTitle}</a>`
      );
      articlesHtml.push(
        `<article id="${file.id}" class="lesson">${html}</article>`
      );
      // Lesson pages: the vocabulary table's words are tappable too (their own
      // reading and meaning win in the dictionary), and the page gets the
      // word-tip script with this lesson's dictionary (one per language).
      if (/^lesson\d/.test(file.id)) html = LESSON_WORDS.page(file.id, group.label, md, html);
      lessonPages.push({ id: file.id, title, sidebarTitle, navTitle, html, jaTitle: jaTitle || shortTitle, filePath: file.path, grammarPoints, cleanPoints, cleanPointsEn, level: group.label, md, topLead, firstMeaningZh, topLeadEn, firstMeaningEn, lastMod: lessonLastMod, firstMod: lessonFirstMod, readingMin });
    }
    // A level's panel: the rows of SB_KINDS (语法 = the level's
    // overview page, all lessons on it; the phone bar's title links there). The lesson list under them shows on lesson pages only
    // (a collaborator's request, 12-16). The level buttons above the panels choose which one shows. The checklist is linked from the overview page.
    if (/^N[1-5]$/.test(group.label)) {
      const L = group.label, l = L.toLowerCase();
      const learn = NAV.learn.map((r) => sbRow("learn", r, L));
      const gAt = learn.findIndex((r) => r.includes(`href="${SITE_PATH}${L}/"`)) + 1;   // the lesson list sits under 语法学习
      sidebarHtml.push(
        `<div class="sb-panel${L === "N5" ? " on" : ""}" data-level="${L}">
  ${sbHead("learn", "系统学习", "Learn")}
  ${learn.slice(0, gAt).join("\n  ")}
  <div class="nav-group-wrap" data-level="${L}">
    <button type="button" class="nav-group" aria-expanded="false"><span class="nav-group-label"><span class="lang-zh">${L} 课程目录</span><span class="lang-en">All ${L} lessons</span></span><span class="nav-caret" aria-hidden="true">▸</span></button>
    <div class="nav-group-items">
      ${groupItems.filter((x) => !x.includes("_grammar_list/")).map((x) => {
        // N5 / N4: a small heading where each block of lessons starts (lesson-groups.js).
        const id = (x.match(/data-target="([^"]+)"/) || [])[1], g = (LESSON_GROUPS[L] || []).find((g) => g.ids[0] === id);
        return g ? `<div class="sb-grp"><span class="lang-zh">${escT(g.zh)}</span><span class="lang-en">${escT(g.en)}</span></div>\n      ${x}` : x;
      }).join("\n      ")}
    </div>
  </div>
  ${learn.slice(gAt).join("\n  ")}
  ${sbHead("drill", "专项练习", "Practise")}
  ${NAV.drill.map((r) => sbRow("drill", r, L)).join("\n  ")}
  </div>`
      );
      continue;
    }
    // Accordion group: clickable header toggles its list (专题). The first
    // item is an "overview" link to the group's own page.
    sidebarHtml.push(
      `<div class="nav-group-wrap" data-level="${group.label}">
    <button type="button" class="nav-group" aria-expanded="false"><span class="nav-group-label">${GROUP_NAMES[group.label] ? `<span class="lang-zh">${groupName(group.label, "zh")}</span><span class="lang-en">${groupName(group.label, "en")}</span>` : group.label}</span><span class="nav-caret" aria-hidden="true">▸</span></button>
    <div class="nav-group-items">
      <a class="nav-item nav-overview" href="${SITE_PATH}${group.label}/"><span class="lang-zh">${groupName(group.label, "zh")} 总览</span><span class="lang-en">${groupName(group.label, "en")} Overview</span></a>
      ${groupItems.join("\n      ")}
    </div>
  </div>`
    );
  }
  // 做题 group, like 专题: the practice hub, then each level's practice, mock test and flashcards.
  const practiceItems = QUIZ_LINKS ? QUIZ_LEVELS.flatMap((lv) => quizPages(lv).map((q) => ({ ...q, lv }))) : [];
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
  // 学习工具: closed until it is opened or the page is one of its own.
  // 考试信息 (dates, results, score calculator) has a row of its own: folded in here the owner did not find it.
  const tools = GUIDE_GROUPS.filter((g) => g.side && g.id !== "exam").map((g) => `<a class="sb-link" data-nav="guide" data-k="g-${g.id}" data-p="${g.pages.map((p) => p[0]).filter((x) => x !== "ai-japanese-speaking-prompts").join(" ")}" href="${SITE_PATH}guides/#${g.id}">${sbTx(g.zh, g.en)}</a>`);
  tools.push(`<a class="sb-link" data-nav="tools" data-k="speak" data-p="ai-japanese-speaking-prompts speak" href="${SITE_PATH}ai-japanese-speaking-prompts/">${sbTx("口语", "Speaking")}<i class="sb-tag">${sbTx("开发中", "Soon")}</i></a>`);
  // The browser extension, once it is in the store (owner, 2026-12-21: beside 口语 and the board)
  tools.push(`<a class="sb-link" data-nav="tools" data-k="anki" data-p="anki" href="${SITE_PATH}anki/">${sbTx("Anki 卡组", "Anki decks")}</a>`);
  if (EXT_STORE_URL) tools.push(`<a class="sb-link" data-nav="tools" data-k="ext" data-p="extension welcome" href="${SITE_PATH}extension/">${sbTx("浏览器插件", "Browser extension")}</a>`);
  sidebarHtml.push(
    ...GUIDE_GROUPS.filter((g) => g.id === "exam").map((g) => `<a class="sb-h sb-top" data-nav="guide" data-k="g-${g.id}" data-p="${g.pages.map((p) => p[0]).join(" ")}" href="${SITE_PATH}guides/#${g.id}">${sbIco("exam")}${sbTx(g.zh, g.en)}</a>`),
    // 讨论区: a row of its own after the study rows (aileen, 2026-12-19: out of the header, into the
    // sidebar's secondary part). Inside the folded 学习工具 it would be the board's only way in and unseen.
    `<a class="sb-h sb-top" data-nav="discuss" data-k="discuss" data-p="discuss" href="${SITE_PATH}discuss/">${sbIco("discuss")}${sbTx("讨论区", "Discussion")}</a>`,
    `<button type="button" class="sb-h sb-tb" aria-expanded="false" aria-controls="sb-tools">${sbIco("tools")}${sbTx("学习工具", "Guides and tools")}<span class="nav-caret" aria-hidden="true">▸</span></button>
  <div id="sb-tools" hidden>
  ${tools.join("\n  ")}
  </div>`);

  // ─── Cross-link related grammar points between lessons ───
  // Build an index: grammar term → { lessonId, slug }
  const grammarIndex = new Map(); // term → [{ id, slug }]
  const searchPoints = [];        // one entry per grammar-point section (for search)
  for (const lesson of lessonPages) {
    // Extract h2 ids from the lesson HTML
    const h2Regex = /<h2[^>]*id="([^"]*)"[^>]*>([\s\S]*?)<\/h2>/gi;
    let h2Match;
    let lessonPointCount = 0;
    while ((h2Match = h2Regex.exec(lesson.html)) !== null) {
      const slug = h2Match[1];
      // Prefer Chinese variant when bilingual heading (<span class="lang-zh">).
      let rawContent = h2Match[2];
      const zhSpan = rawContent.match(/<span class="lang-zh">([\s\S]*?)<\/span>/);
      const content = (zhSpan ? zhSpan[1] : rawContent).replace(/<[^>]+>/g, "").trim();
      // Description: first parenthesized note, used as anchor text suffix.
      const descMatch = content.match(/[（(]([^）)]+)[）)]/);
      const description = descMatch ? descMatch[1].trim() : null;
      const enSpan = rawContent.match(/<span class="lang-en">([\s\S]*?)<\/span>/);
      const descEnMatch = enSpan && enSpan[1].replace(/<[^>]+>/g, "").match(/[（(]([^）)]+)[）)]/);
      const descriptionEn = descEnMatch ? descEnMatch[1].trim() : null;
      // Grammar-point sections start with "N." per the lesson template.
      // Index each as one searchable point that deep-links to its anchor.
      if (/^\d+[.\．、]/.test(content)) {
        searchPoints.push({
          id: lesson.id,
          s: slug,
          t: content.replace(/^\d+[.\．、]\s*/, ""),
          l: lesson.level || "",
          c: lesson.jaTitle || "",
        });
        lessonPointCount++;
      }
      // Extract the grammar pattern (〜xxx or Japanese term)
      const patterns = content.match(/[〜～]?[\u3040-\u309f\u30a0-\u30ffー\u4e00-\u9fff]+/g) || [];
      for (const pat of patterns) {
        const hadTilde = /^[〜～]/.test(pat);
        const term = pat.replace(/^[〜～]/, "");
        if (term.length < 2) continue;
        // "て形应用" — a Japanese term run into the Chinese words after it.
        if (hasSC(term)) continue;
        // Filter to actual grammar terms: must have 〜 OR contain kana.
        // Pure-kanji words like "辨析" / "将来" / "状态" are noise — they're
        // Chinese vocabulary the page happens to use, not Japanese grammar.
        const hasKana = /[぀-ゟ゠-ヿ]/.test(term);
        if (!hadTilde && !hasKana) continue;
        // Skip generic section labels that show up across every lesson.
        if (/^(辨析|含义|用法|接続|接续|例句|練習|练习|本课|总结|计划|易错点)$/.test(term)) continue;
        // In an N1 heading, a bit in brackets (〜を皮切りに（して）, （よ）うが) is an optional part, not a pattern.
        if (lesson.level === "N1" && (/[（(]$/.test(content.slice(0, content.indexOf(pat))) || term.length < 2 || /^(して|うが|うと|よう)$/.test(term))) continue;
        if (!grammarIndex.has(term)) grammarIndex.set(term, []);
        // N1 patterns are often short kana (なり, べく, うが, して from 〜を皮切りに（して）)
        // that turn up in ordinary sentences, so links to them need the
        // pattern written as a pattern on the citing page (「なり」, 〜なり).
        grammarIndex.get(term).push({ id: lesson.id, slug, description, descriptionEn, level: lesson.level, strict: lesson.level === "N1" });
      }
    }
    // Lessons with no numbered points (checklists, 五十音, 总复习) stay
    // findable as a single lesson-level entry that jumps to the page top.
    if (lessonPointCount === 0) {
      searchPoints.push({ id: lesson.id, s: "", t: lesson.jaTitle || lesson.id, l: lesson.level || "", c: "" });
    }
  }

  // Guide pages link a pattern to its lesson ([〜たとたん](/lesson48/)); point
  // the link at that grammar point's heading when the lesson has one by that name.
  for (const g of lessonPages.filter((l) => l.level === "guides")) {
    g.html = g.html.replace(/<a href="\/(lesson\d+)\/">([^<]+)<\/a>/g, (m, id, text) => {
      const names = text.replace(/^[〜～]/, "").replace(/[（(][^）)]*[）)]/g, "").split(/[／/・、]/).map((t) => t.replace(/^[〜～]/, "").trim()).filter(Boolean);
      for (const n of names) {
        const loc = (grammarIndex.get(n) || []).find((l) => l.id === id);
        if (loc) return `<a href="/${id}/#${loc.slug}">${text}</a>`;
      }
      return m;
    });
  }

  // Insert cross-links: for each lesson, find references to grammar in other
  // lessons. Cap at 25 per lesson (up from 8) for denser internal linking —
  // Google's SEO guide treats internal links as a primary discovery signal.
  for (let li = 0; li < lessonPages.length; li++) {
    let html = lessonPages[li].html;
    const relatedLinks = new Set();
    const seenTerms = new Set();
    const candidates = [];
    const plainText = html.replace(/<h2[\s\S]*?<\/h2>/g, "").replace(/<(rt|rp)>[^<]*<\/\1>/g, "").replace(/<\/(td|th|li|p)>/g, " ").replace(/<[^>]+>/g, "");
    for (const [term, locations] of grammarIndex) {
      if (seenTerms.has(term)) continue;
      const otherLocs = locations.filter(l => l.id !== lessonPages[li].id);
      if (otherLocs.length === 0) continue;
      const loc = otherLocs[0];
      // A lesson that teaches a same-looking pattern itself (N3 〜といい) doesn't link to the N1 one.
      if (loc.strict && locations.some(l => l.id === lessonPages[li].id && !l.strict)) continue;
      const cited = loc.strict ? new RegExp(`(?:^|[「〜～\\s])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[」〜～、／/（(\\s]|$)`).test(plainText) : plainText.includes(term);
      if (cited) { candidates.push({ term, loc }); seenTerms.add(term); }
    }
    // Up to 25, nearest level first (an N1 page links N1/N2 grammar before
    // N5 basics; otherwise long pages fill up with だ・て・に); index order breaks ties.
    const LV = { N5: 5, N4: 4, N3: 3, N2: 2, N1: 1 }, here = LV[lessonPages[li].level];
    const dist = (c) => (here && LV[c.loc.level] ? Math.abs(here - LV[c.loc.level]) : 0);
    for (const { term, loc } of candidates.map((c, i) => ({ ...c, i, d: dist(c) })).sort((a, b) => a.d - b.d || a.i - b.i).slice(0, 25)) {
      {
        // Descriptive anchor: pattern + (description + level tag) so the
        // link text tells readers and Google what the target page contains.
        const levelTag = loc.level ? `<span class="cross-link-level">${loc.level}</span>` : "";
        const short = (d, max) => (d && d.length > max ? d.slice(0, max - 1) + "…" : d || "");
        const descZh = short(loc.description, 14), descEn = short(loc.descriptionEn, 28);
        const descPart = (descZh ? `<span class="cross-link-desc lang-zh">${descZh}</span>` : "")
          + (descEn ? `<span class="cross-link-desc lang-en">${descEn}</span>` : "");
        const titleAttr = (loc.description
          ? `${loc.description} — ${loc.level || ""} ${loc.id}`
          : `${loc.level || ""} ${loc.id}`).trim();
        relatedLinks.add(`<a href="${SITE}${loc.id}/#${loc.slug}" class="cross-link" data-target="${loc.id}" data-scroll="${loc.slug}" title="${titleAttr.replace(/"/g, "&quot;")}"><span class="cross-link-term">${term}</span>${descPart}${levelTag}</a>`);
      }
    }
    if (relatedLinks.size > 0) {
      // 8 shown (nearest level first), the rest folded (2026-12-03: 25 chips were a wall; 6% of readers clicked
      // any). Folded links stay in the HTML, so crawlers still see every one.
      const rl = [...relatedLinks], SHOW = 8;
      const relatedHtml = `<div class="related-grammar"><span class="related-label">関連文法:</span> ${rl.slice(0, SHOW).join(" ")}` +
        (rl.length > SHOW ? ` <details class="related-more"><summary><span class="lang-zh">更多相关语法（${rl.length - SHOW}）</span><span class="lang-en">More related grammar (${rl.length - SHOW})</span></summary>${rl.slice(SHOW).join(" ")}</details>` : "") + `</div>`;
      // Insert before the last section (review schedule) or at the end
      const reviewIdx = html.lastIndexOf('<h2');
      if (reviewIdx > 0) {
        html = html.slice(0, reviewIdx) + relatedHtml + html.slice(reviewIdx);
      } else {
        html += relatedHtml;
      }
    }
    lessonPages[li].html = html;
    articlesHtml[li] = `<article id="${lessonPages[li].id}" class="lesson">${html}</article>`;
  }

  // ─── Site search (command palette) ───
  // The #search-btn in the sidebar toolbar and the "/" shortcut open a modal
  // that lazy-fetches search-index.json and filters lessons by title /
  // grammar-point term / level. Self-contained; relies only on window.gaEvent
  // (optional) and the prebuilt index.
  const SEARCH_JS = `<script>
(function() {
  var PATH = ${JSON.stringify(SITE_PATH)};
  var idx = null, loading = false, overlay, input, results, sel = -1;
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function ensureIndex() {
    if (idx || loading) return;
    loading = true;
    fetch(PATH + 'search-index.json').then(function(r){ return r.json(); })
      .then(function(d){ idx = d; loading = false; if (overlay && !overlay.hidden) render(input.value); })
      .catch(function(){ loading = false; });
  }
  function buildUI() {
    overlay = document.createElement('div');
    overlay.id = 'search-overlay';
    overlay.hidden = true;
    overlay.innerHTML = '<div id="search-box" role="dialog" aria-modal="true" aria-label="搜索课程">' +
      '<input id="search-input" type="search" autocomplete="off" spellcheck="false" placeholder="搜索语法点或课程… / Search grammar or lessons…" aria-label="搜索">' +
      '<ul id="search-results"></ul>' +
      '<div id="search-hint">↑↓ 选择 · Enter 打开 · Esc 关闭</div></div>';
    document.body.appendChild(overlay);
    input = overlay.querySelector('#search-input');
    results = overlay.querySelector('#search-results');
    overlay.addEventListener('click', function(e){ if (e.target === overlay) close(); });
    input.addEventListener('input', function(){ render(input.value); });
    input.addEventListener('keydown', onKey);
    results.addEventListener('click', function(e){
      var a = e.target.closest && e.target.closest('a');
      if (a && window.gaEvent) window.gaEvent('search_select', { to: new URL(a.href).pathname });
    });
  }
  function render(q) {
    q = (q || '').trim().toLowerCase();
    sel = -1;
    if (!idx) { results.innerHTML = '<li class="search-empty">加载中… / Loading…</li>'; return; }
    var m;
    if (!q) { m = idx.slice(0, 12); }
    else {
      // Rank point-title (and level) hits above parent-lesson-context hits,
      // so the exact grammar point leads and its siblings follow.
      var inT = [], inC = [];
      for (var i = 0; i < idx.length; i++) {
        var r = idx[i];
        if ((r.t + ' ' + r.l).toLowerCase().indexOf(q) !== -1) inT.push(r);
        else if ((r.c || '').toLowerCase().indexOf(q) !== -1) inC.push(r);
      }
      m = inT.concat(inC).slice(0, 40);
    }
    if (!m.length) { results.innerHTML = '<li class="search-empty">无结果 / No results</li>'; return; }
    results.innerHTML = m.map(function(r){
      return '<li><a href="' + PATH + r.id + '/' + (r.s ? '#' + r.s : '') + '">' +
        '<span class="sr-lvl">' + esc(r.l) + '</span>' +
        '<span class="sr-title">' + esc(r.t) + '</span>' +
        (r.c ? '<span class="sr-pts">' + esc(r.c) + '</span>' : '') + '</a></li>';
    }).join('');
  }
  function setSel(n) {
    var as = results.querySelectorAll('a');
    if (!as.length) return;
    sel = (n + as.length) % as.length;
    for (var i=0;i<as.length;i++) as[i].classList.toggle('sel', i===sel);
    as[sel].scrollIntoView({ block: 'nearest' });
  }
  function onKey(e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel(sel+1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(sel-1); }
    else if (e.key === 'Enter') { var as = results.querySelectorAll('a'); var a = sel >= 0 ? as[sel] : as[0]; if (a) location.href = a.href; }
  }
  function open() {
    if (window.jpnotesCloseSettings) window.jpnotesCloseSettings();
    if (!overlay) buildUI();
    ensureIndex();
    overlay.hidden = false;
    document.body.classList.add('search-open');
    input.value = ''; render('');
    setTimeout(function(){ input.focus(); }, 0);
    if (window.gaEvent) window.gaEvent('search_open', {});
  }
  function close() { if (overlay) { overlay.hidden = true; document.body.classList.remove('search-open'); } }
  document.addEventListener('keydown', function(e) {
    if (e.key === '/' && !/^(input|textarea|select)$/i.test(e.target.tagName || '') && !e.target.isContentEditable) { e.preventDefault(); open(); }
  });
  function bindBtn() {
    var b = document.getElementById('search-btn');
    if (!b) return;
    b.addEventListener('click', open);
    b.addEventListener('pointerenter', ensureIndex);
  }
  if (document.readyState !== 'loading') bindBtn();
  else document.addEventListener('DOMContentLoaded', bindBtn);
})();
</script>`;

  const ICON_SIDEBAR = loadIcon("sidebar.svg");
  const ICON_SEARCH = loadIcon("search.svg");
  const ICON_SHARE = loadIcon("share.svg");
  // Ask AI: sparkles, not a speech bubble — the bubble read as the discussion board (2026-11-26).
  const ICON_CHAT = loadIcon("sparkles.svg");
  const ICON_SETTINGS = loadIcon("settings.svg");
  const ICON_USER = loadIcon("user.svg");

  // ─── Shared sidebar markup ───
  // Used on home, lesson, and level pages so the directory is reachable
  // from anywhere. Sidebar links are root-relative so they work from any
  // subpath (e.g. clicking from /day01/ correctly navigates to /day05/).
  // Page footer, last thing inside <main> on every page (so localizePage()
  // strips the other language and points 关于 at /zh/about/ on zh copies).
  const siteFooterHtml = `<footer class="site-footer">
    <nav aria-label="footer">
      <a href="${SITE_PATH}about/"><span class="lang-zh">关于</span><span class="lang-en">About</span></a>
      <a href="${SITE_PATH}changelog/"><span class="lang-zh">更新日志</span><span class="lang-en">What's new</span></a>
      <span class="lang-zh"><a href="${podcastUrl(false, "footer")}" target="_blank">播客</a></span><span class="lang-en"><a href="${podcastUrl(true, "footer")}" target="_blank">Podcast</a></span>
${EXT_STORE_URL ? `      <a href="${SITE_PATH}extension/"><span class="lang-zh">浏览器插件</span><span class="lang-en">Browser extension</span></a>
` : ""}      <a href="${SITE_PATH}contact/"><span class="lang-zh">联系我们</span><span class="lang-en">Contact</span></a>
      <a href="${SITE_PATH}for-educators/"><span class="lang-zh">给老师</span><span class="lang-en">For teachers</span></a>
      <a href="#feedback" class="fb-open"><span class="lang-zh">💬 评论 / 反馈</span><span class="lang-en">💬 Comments &amp; feedback</span></a>
    </nav>
    <nav class="sf-legal" aria-label="legal">
      <a href="${SITE_PATH}pricing/"><span class="lang-zh">价格</span><span class="lang-en">Pricing</span></a>
      <a href="${SITE_PATH}terms/"><span class="lang-zh">使用条款</span><span class="lang-en">Terms</span></a>
      <a href="${SITE_PATH}privacy/"><span class="lang-zh">隐私政策</span><span class="lang-en">Privacy</span></a>
      <a href="${SITE_PATH}refund/"><span class="lang-zh">退款</span><span class="lang-en">Refunds</span></a>
      <a href="${SITE_PATH}acceptable-use/"><span class="lang-zh">使用规范</span><span class="lang-en">Acceptable use</span></a>
    </nav>
    <p>© ${new Date().getFullYear()} <a href="https://jpnotes.dev/">jpnotes.dev</a> · <span class="lang-zh">内容采用 <a href="https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans" rel="license">CC BY-NC 4.0</a> 授权，转载请注明出处 jpnotes.dev，禁止商用</span><span class="lang-en">Content licensed <a href="https://creativecommons.org/licenses/by-nc/4.0/" rel="license">CC BY-NC 4.0</a> — credit jpnotes.dev, non-commercial use only</span> · <a href="https://github.com/Ralphbupt" target="_blank">GitHub</a> · <a href="https://liko.page/" target="_blank" rel="author">liko.page</a></p>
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

  // ─── Home page main content ───
  // Don't inline every lesson article into index.html (3.98MB → ~50KB).
  // Replace with a landing-page layout: hero + level cards + how-to.
  // Sidebar links already point to standalone /dayXX/ pages.
  const levelCounts = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };
  const levelRange = { N5: {}, N4: {}, N3: {}, N2: {}, N1: {} };
  let totalPoints = 0;
  let totalLessons = 0;
  for (const l of lessonPages) {
    totalPoints += (l.cleanPoints || []).length;
    if (/^lesson\d+/.test(l.id) && levelCounts.hasOwnProperty(l.level)) {
      levelCounts[l.level]++;
      totalLessons++;
      const n = l.id.match(/^lesson(\d+)/)[1];
      const r = levelRange[l.level];
      if (!r.first || n < r.first) r.first = n;
      if (!r.last || n > r.last) r.last = n;
    }
  }
  const rangeLabel = (lv, lang) => lang === "zh"
    ? `第 ${levelRange[lv].first}–${levelRange[lv].last} 课`
    : `Lessons ${levelRange[lv].first}–${levelRange[lv].last}`;
  // Practice first: what readers actually use (GA, 2026-11). One row per level
  // with its question / listening counts and the practice pages.
  const roundDown = (n) => (n >= 20 ? Math.floor(n / 10) * 10 + "+" : String(n));
  const practiceKinds = [["practice", "全部", "All"], ["listening", "听力", "Listen"], ["reading", "阅读", "Read"], ["vocabulary", "词汇", "Vocab"], ["mock-test", "模拟考", "Mock"], ["cards", "卡片", "Cards"]];
  const homePracticeHtml = !quizPages("N5").length ? "" : `
  <section class="home-practice">
    <h2><span class="lang-zh">做题备考</span><span class="lang-en">Practise for the JLPT</span></h2>
    <p class="home-practice-lead"><span class="lang-zh">按真题题型出的练习题、听力和计时模拟考。每题都讲清楚正确答案为什么对、每个错误选项错在哪；做错的题进错题本，自动安排复习。</span><span class="lang-en">Exam-style questions, listening and timed mock tests. Every question explains why the answer is right and what is wrong with each other option; missed ones are scheduled for review automatically.</span></p>
    <div class="table-scroll"><table class="practice-index">
      <thead><tr><th scope="col"><span class="visually-hidden"><span class="lang-zh">级别</span><span class="lang-en">Level</span></span></th>${practiceKinds.map((k) => { const name = `<span class="lang-zh">${k[1]}</span><span class="lang-en">${k[2]}</span>`; return `<th scope="col">${k[0] === "cards" ? name : `<a href="${SITE_PATH}${k[0]}/">${name}</a>`}</th>`; }).join("")}</tr></thead>
      <tbody>${QUIZ_LEVELS.filter((lv) => quizPages(lv).length).map((lv) => {
        const qs = loadQuizLevel(lv).qs, pages = quizPages(lv);
        // Each cell says how much is behind the link: questions, or test sets.
        const n = (kind) => qs.filter((q) => q._kind === kind).length;
        const mocks = fs.readdirSync(path.join(__dirname, "questions", lv)).filter((d) => /^mock-\d+$/.test(d) && fs.existsSync(path.join(__dirname, "questions", lv, d, "bunpou.json"))).length;
        const tk = (g) => `%%QN:${lv}:${g}%%`;   // → homeCounts(), the numbers the practice pages show
        const label = { practice: [qs.length && tk("all"), tk("all")], listening: [n("choukai") && tk("choukai"), tk("choukai")], reading: [n("dokkai") && tk("dokkai"), tk("dokkai")], vocabulary: [n("moji-goi") && tk("moji"), tk("moji")],
          "mock-test": [`${mocks} 套`, String(mocks)], cards: ["开始", "Go"] };
        const cell = (kind) => { const pg = pages.find((q) => q.href.endsWith(`-${kind}/`)); return pg && label[kind][0] ? `<td><a href="${pg.href}"><span class="visually-hidden"><span class="lang-zh">${quizLinkText(pg, lv, false).replace(/^\S+ /, "")}：</span><span class="lang-en">${quizLinkText(pg, lv, true).replace(/^\S+ /, "")}: </span></span><span class="lang-zh">${label[kind][0]}</span><span class="lang-en">${label[kind][1]}</span></a></td>` : `<td class="none">–</td>`; };
        return `
        <tr><th scope="row"><span class="level-tag">${lv}</span></th>${practiceKinds.map((k) => cell(k[0])).join("")}</tr>`;
      }).join("")}
      </tbody>
    </table></div>
  </section>`;
  // The lower half for a reader who has a level: 自主学习, four ways in of that level. All five levels are in the page;
  // home-dash.js names the one to show (html[data-hlv]) and CSS shows it in place of the all-level table, the level
  // cards and 使用方法. New readers and crawlers keep the page as it was.
  const homeLvHtml = !quizPages("N5").length ? "" : (() => {
    // four ways in with what the sidebar's rows don't need repeating for (aileen, B11, 2026-12-25; before: a directory of all of them)
    const LI = { lesson: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
      hear: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
      read: '<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
      mock: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>' };
    const tile = (grp, ic, href, zh, en, nzh, nen) => `<a class="hl-c" data-g="${grp}" data-h="${href}" href="${SITE_PATH}${href}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LI[ic]}</svg><span><b>${sbTx(zh, en)}</b><small>${sbTx(nzh, nen)}</small></span></a>`;
    const levels = QUIZ_LEVELS.filter((lv) => quizPages(lv).length).map((lv) => {
      const l = lv.toLowerCase(), mocks = fs.readdirSync(path.join(__dirname, "questions", lv)).filter((d) => /^mock-\d+$/.test(d) && fs.existsSync(path.join(__dirname, "questions", lv, d, "bunpou.json"))).length;
      return `
    <div class="hl" data-lv="${lv}">${tile("learn", "lesson", `${lv}/`, "语法课程", "Grammar lessons", `${levelCounts[lv]} 课`, `${levelCounts[lv]} lessons`)}${
      // counted as the practice pages count (by question type, in the built bank): %%QN…%% → homeCounts()
      tile("drill", "hear", `${l}-listening/`, "听力训练", "Listening", `%%QN:${lv}:choukai%% 题`, `%%QN:${lv}:choukai%% questions`)}${tile("drill", "read", `${l}-reading/`, "阅读训练", "Reading", `%%QN:${lv}:dokkai%% 题`, `%%QN:${lv}:dokkai%% questions`)}${
      tile("drill", "mock", `${l}-mock-test/`, "模拟考试", "Mock tests", `${mocks} 套`, `${mocks} test${mocks === 1 ? "" : "s"}`)}</div>`;
    }).join("");
    return `
  <section class="home-lv" id="home-lv"><h2>${sbTx("自主学习", "Study on your own")}</h2>${levels}
  </section>`;
  })();
  const homeQuestionCount = (Math.floor(QUIZ_LEVELS.reduce((n, lv) => n + loadQuizLevel(lv).qs.length, 0) / 100) * 100).toLocaleString("en-US") + "+";
  // The hero shows what the site is by being it: one sentence, marked the way
  // a teacher marks a notebook (the grammar point in red, a note beside it).
  const homeMainHtml = `${quizPages("N5").length ? HOME_DASH_SLOT : ""}<header class="home-hero${quizPages("N5").length ? " has-pick" : ""}">
    <div class="hero-copy">
      <h1><span class="lang-zh">从 N5 到 N1，按自己的节奏学日语</span><span class="lang-en">Learn Japanese from N5 to N1, at your own pace</span></h1>
      <p class="home-sub"><span class="lang-zh">制定每日学习计划，安排单词、语法、练习与复习，一步步完成 JLPT 备考。</span><span class="lang-en">A daily plan of words, grammar, practice and reviews, step by step to the JLPT.</span></p>
      <p class="home-intro">
        <span class="lang-zh">免费的 JLPT N5～N1 语法讲解与题库 · <strong>${homeQuestionCount} 道题</strong>，每题都有解析 · 听力、阅读、模拟考 · <strong>${totalLessons} 课</strong>语法讲解</span>
        <span class="lang-en">Free JLPT N5–N1 grammar and practice · <strong>${homeQuestionCount} questions</strong>, each one explained · listening, reading, mock tests · <strong>${totalLessons} grammar lessons</strong></span>
      </p>
      ${quizPages("N5").length ? `${homePickHtml()}<script>${HOME_PICK_JS}</script>` : ""}
    </div>
    <div class="home-actions">${quizPages("N5").length ? `
        <a class="btn-primary" id="home-start" href="practice/"><span class="lang-zh">开始做题</span><span class="lang-en">Start practising</span></a>
        <a class="btn-secondary" href="lesson01/"><span class="lang-zh">从第 1 课学语法</span><span class="lang-en">Learn from lesson 1</span></a>` : `
        <a class="btn-primary" href="lesson01/"><span class="lang-zh">从第 1 课开始</span><span class="lang-en">Start with lesson 1</span></a>`}
        <a class="btn-quiet" href="anki/"><span class="lang-zh">Anki 卡组</span><span class="lang-en">Anki decks</span></a>
    </div>
    <figure class="hero-note" id="hero-note">
      <p class="hero-ja" lang="ja"><ruby>薬<rp>(</rp><rt>くすり</rt><rp>)</rp></ruby>を<ruby>飲<rp>(</rp><rt>の</rt><rp>)</rp></ruby>んだ<strong>のに</strong>、まだ<ruby>痛<rp>(</rp><rt>いた</rt><rp>)</rp></ruby>い。</p>
      <p class="hero-tr"><span class="lang-zh">明明吃了药，还是疼。</span><span class="lang-en">I took the medicine, and it still hurts.</span></p>
      <figcaption><b lang="ja">〜のに</b><span class="lang-zh">明明……却……：结果和预想的相反，带着意外或不满。</span><span class="lang-en">even though …: the result goes against what you expected, with surprise or complaint.</span> <a href="lesson15/"><span class="lang-zh">第 15 课</span><span class="lang-en">Lesson 15</span></a></figcaption>
    </figure>${HOME_TRY_SLOT}
  </header>${homeLvHtml}${homeLvHtml ? '<div id="home-dash2" hidden></div><script>window.jpDashLow && jpDashLow()</script>' : ""}${homePracticeHtml}
  <section class="home-levels">
    <h2><span class="lang-zh">按级别学习</span><span class="lang-en">Browse by JLPT level</span></h2>
    <div class="level-grid">
      <a class="level-card" href="N5/">
        <span class="level-head"><span class="level-tag">N5</span><span class="level-range"><span class="lang-zh">${rangeLabel("N5", "zh")}</span><span class="lang-en">${rangeLabel("N5", "en")}</span></span></span>
        <h3><span class="lang-zh">入门基础</span><span class="lang-en">Beginner foundations</span></h3>
        <p>
          <span class="lang-zh">判断句、助词、动词分类、て形、ない形、た形、形容词、条件、可能/受身。共 ${levelCounts.N5} 课。</span>
          <span class="lang-en">Copula sentences, particles, verb groups, て-form, ない-form, た-form, adjectives, conditionals, potential/passive. ${levelCounts.N5} lessons.</span>
        </p>
      </a>
      <a class="level-card" href="N4/">
        <span class="level-head"><span class="level-tag">N4</span><span class="level-range"><span class="lang-zh">${rangeLabel("N4", "zh")}</span><span class="lang-en">${rangeLabel("N4", "en")}</span></span></span>
        <h3><span class="lang-zh">日常进阶</span><span class="lang-en">Everyday intermediate</span></h3>
        <p>
          <span class="lang-zh">使役、受身、授受表现、ように系列、ことにする/なる、わけだ/ものだ 等核心日常语法。共 ${levelCounts.N4} 课。</span>
          <span class="lang-en">Causative, passive, giving/receiving, ように patterns, ことにする/なる, わけだ/ものだ, and other daily-use grammar. ${levelCounts.N4} lessons.</span>
        </p>
      </a>
      <a class="level-card" href="N3/">
        <span class="level-head"><span class="level-tag">N3</span><span class="level-range"><span class="lang-zh">${rangeLabel("N3", "zh")}</span><span class="lang-en">${rangeLabel("N3", "en")}</span></span></span>
        <h3><span class="lang-zh">书面分水岭</span><span class="lang-en">Written-Japanese watershed</span></h3>
        <p>
          <span class="lang-zh">书面助词、原因理由、逆接让步、程度范围、状态样态、否定与复合表达。共 ${levelCounts.N3} 课。</span>
          <span class="lang-en">Formal particles, cause/reason, concession, degree/range, state/appearance, negation, and compound expressions. ${levelCounts.N3} lessons.</span>
        </p>
      </a>
      <a class="level-card" href="N2/">
        <span class="level-head"><span class="level-tag">N2</span><span class="level-range"><span class="lang-zh">${rangeLabel("N2", "zh")}</span><span class="lang-en">${rangeLabel("N2", "en")}</span></span></span>
        <h3><span class="lang-zh">商务・学术</span><span class="lang-en">Business · academic</span></h3>
        <p>
          <span class="lang-zh">高阶逆接、程度限定、判断主张、对比关系、感情表达、书面专用语法。共 ${levelCounts.N2} 课。</span>
          <span class="lang-en">Advanced concession, degree/limit, assertion, contrast, emotional expressions, and written-only grammar. ${levelCounts.N2} lessons.</span>
        </p>
      </a>${levelCounts.N1 ? `
      <a class="level-card" href="N1/">
        <span class="level-head"><span class="level-tag">N1</span><span class="level-range"><span class="lang-zh">${rangeLabel("N1", "zh")}</span><span class="lang-en">${rangeLabel("N1", "en")}</span></span></span>
        <h3><span class="lang-zh">报刊・论说文</span><span class="lang-en">News · essays · literature</span></h3>
        <p>
          <span class="lang-zh">时点、限定、强调极限、文语与书面表达、评价判断、感情强调——报刊和论说文里的高阶语法。共 ${levelCounts.N1} 课。</span>
          <span class="lang-en">Timing, limits, extremes, classical and written forms, evaluation, emphatic emotion — the grammar of newspapers, essays and literature. ${levelCounts.N1} lessons.</span>
        </p>
      </a>` : ""}
    </div>
  </section>
  <section class="home-howto">
    <h2><span class="lang-zh">使用方法</span><span class="lang-en">How to use</span></h2>
    <p>
      <span class="lang-zh">每节课包含 <strong>接续 / 含义 / 例句 / 辨析 / 易错点</strong> 五个部分，配套练习题与语法听读。</span>
      <span class="lang-en">Each lesson covers <strong>conjugation / meaning / examples / comparisons / common mistakes</strong>, plus practice questions and an audio track.</span>
    </p>
    <p>
      <span class="lang-zh">从级别概览页（<a href="N5/">N5</a> · <a href="N4/">N4</a> · <a href="N3/">N3</a> · <a href="N2/">N2</a>${levelCounts.N1 ? ` · <a href="N1/">N1</a>` : ""}）查看完整语法清单，在 <a href="grammar/">日语语法大全</a> 一页看全部语法点，或从侧栏直接进入任意一课。</span>
      <span class="lang-en">Browse the per-level index pages (<a href="N5/">N5</a> · <a href="N4/">N4</a> · <a href="N3/">N3</a> · <a href="N2/">N2</a>${levelCounts.N1 ? ` · <a href="N1/">N1</a>` : ""}), see every grammar point on one page in the <a href="grammar/">Japanese grammar list</a>, or jump to any lesson via the sidebar.</span>
    </p>
    <p>
      <span class="lang-zh">总分不清 <a href="wa-vs-ga/">は和が</a>、<a href="kara-vs-node/">から和ので</a>？<a href="guides/">专题页</a>把最容易混的语法放在一起对比；12 月考完等成绩，看 <a href="jlpt-results/">JLPT 成绩查询</a>；下一场是 <a href="jlpt-july-2027/">2027 年 7 月</a>。</span>
      <span class="lang-en">Mixing up <a href="wa-vs-ga/">は vs が</a> or <a href="kara-vs-node/">から vs ので</a>? The <a href="guides/">guides</a> put confusable patterns side by side; waiting for December results? See <a href="jlpt-results/">JLPT results</a>; the next test is in <a href="jlpt-july-2027/">July 2027</a>.</span>
    </p>
    ${NOTES_SRC ? `<p>
      <span class="lang-zh">学日语、备考遇到问题？去 <a href="zh/discuss/">讨论区</a> 发帖：某句话日语怎么说、这句话自然吗、语法和 JLPT 备考，每条都会有人看。</span>
      <span class="lang-en">Stuck on something? Ask in the <a href="discuss/">discussion board</a> — how to say something in Japanese, whether a sentence sounds natural, grammar, JLPT prep. Every post gets read.</span>
    </p>` : ""}
    <p>
      <span class="lang-zh">用 Anki 复习？下载 <a href="anki/">免费 JLPT N5–N1 文法卡组</a>（共 {{ANKI_CARDS}} 张，原生 TSV 一键导入）。</span>
      <span class="lang-en">Use Anki for review? Download the <a href="anki/">free JLPT N5–N1 grammar decks</a> ({{ANKI_CARDS}} cards, native TSV one-click import).</span>
    </p>
    <p>
      <span class="lang-zh">想练听力？试试 <a href="${podcastUrl(false, "home")}" target="_blank">Japanese Daily News 播客</a>——每天一则真实日语新闻（N5–N3），逐句讲解，附振假名和中文翻译，也能切到纯日语模式只听新闻。</span>
      <span class="lang-en">Want listening practice? Try the <a href="${podcastUrl(true, "home")}" target="_blank">Japanese Daily News podcast</a> — a real Japanese news story every day (N5–N3), explained sentence by sentence with furigana, plus a Japanese-only mode for plain listening.</span>
    </p>
  </section>`;

  // ─── Assemble ───
  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>jpnotes.dev — Free JLPT N5–N1 Grammar, Practice Tests & Listening</title>
<meta name="description" content="Free JLPT N5–N1 grammar lessons, listening practice and mock tests: examples with audio, explanations for every answer, Anki decks. No sign-up. 中文版免费。">
<meta name="keywords" content="Japanese grammar, JLPT N2, N5, N4, N3, 日语语法, 日本語文法, grammar notes, spaced repetition, 语法笔记">
<link rel="canonical" href="${SITE}">

<!-- Open Graph -->
<meta property="og:type" content="website">
<meta property="og:title" content="jpnotes.dev — Free JLPT N5–N1 Grammar, Practice Tests & Listening">
<meta property="og:description" content="Free JLPT N5–N1 practice questions, listening with audio, timed mock tests and grammar lessons. Every answer explained, no sign-up.">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${SITE}og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="ja_JP">
<meta property="og:locale:alternate" content="zh_CN">

<!-- Twitter Card -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="jpnotes.dev — Free JLPT N5–N1 Grammar, Practice Tests & Listening">
<meta name="twitter:description" content="Free JLPT N5–N1 practice questions, listening, mock tests and grammar lessons. Every answer explained.">
<meta name="twitter:image" content="${SITE}og-image.png">

<!-- Structured Data -->
<meta http-equiv="Content-Language" content="en, zh-CN">
<script type="application/ld+json">
[{
  "@context": "https://schema.org",
  "@type": "Course",
  "name": "jpnotes – JLPT N5 to N1",
  "description": "Free structured Japanese grammar notes covering JLPT N5 to N1, with bilingual explanations, example sentences, and spaced repetition.",
  "provider": { "@id": "${SITE}#org" },
  "inLanguage": ["en", "zh-CN"],
  "educationalLevel": "Beginner to Advanced (JLPT N5–N1)",
  "about": { "@type": "Thing", "name": "Japanese Language Grammar" },
  "isAccessibleForFree": true,
  "image": "${SITE}og-image.png",
  "url": "${SITE}",
  "hasCourseInstance": {
    "@type": "CourseInstance",
    "courseMode": "online",
    "courseWorkload": "P8W"
  },
  "numberOfLessons": ${totalLessons}
},
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "jpnotes.dev",
  "alternateName": ["jpnotes", "jp notes", "JPNotes", "日语语法笔记"],
  "url": "${SITE}",
  "inLanguage": ["en", "zh-CN"],
  "publisher": { "@id": "${SITE}#org" }
},
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "${SITE}#org",
  "name": "jpnotes.dev",
  "alternateName": "jpnotes",
  "url": "${SITE}",
  "logo": "${SITE}favicon-192.png",
  "email": "hello@jpnotes.dev",
  "sameAs": ${JSON.stringify(["https://podcast.jpnotes.dev/", "https://github.com/Ralphbupt", ...(EXT_STORE_URL ? [EXT_STORE_URL] : [])])}
}]
</script>

<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">
<link rel="alternate" type="application/rss+xml" title="jpnotes.dev RSS" href="${SITE}feed.xml">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14141e" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="jpnotes">

${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content" class="home">
  ${homeMainHtml}
  ${siteFooterHtml}
</main>
${AI_SCRIPT}
</body>
</html>`;

  fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, OUT), ldGraph(iconize(fullHtml)), "utf-8");

  // Write audio request list for build-audio.py
  fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
  fs.writeFileSync(
    path.join(__dirname, "dist", ".audio-requests.json"),
    JSON.stringify(audioRequests),
    "utf-8"
  );
  console.log(`  Tagged ${audioRequests.length} sentences with audio IDs.`);

  // ─── Search index ───
  // Lazy-fetched by the search modal on first open (keeps every page light).
  // One record per grammar point: id + slug (deep-link anchor), point title,
  // level, and the parent lesson title as context. Built in the h2 loop above.
  fs.writeFileSync(
    path.join(__dirname, "dist", "search-index.json"),
    JSON.stringify(searchPoints),
    "utf-8"
  );
  console.log(`  Wrote search-index.json (${searchPoints.length} grammar points).`);
  fs.writeFileSync(path.join(__dirname, "dist", "ai-assistant.js"), AI_JS_BUNDLE, "utf-8");
  fs.copyFileSync(path.join(__dirname, "site", "settings-modal.js"), path.join(__dirname, "dist", "settings-modal.js"));
  // QR codes for the share menu's 微信扫一扫 (loaded only when it's opened).
  fs.copyFileSync(require.resolve("qrcode-generator/qrcode.js"), path.join(__dirname, "dist", "qrcode.js"));
  fs.cpSync(path.join(__dirname, "site", "kana"), path.join(__dirname, "dist", "kana"), { recursive: true });
  fs.copyFileSync(path.join(__dirname, "site", "sw.js"), path.join(__dirname, "dist", "sw.js"));
  // The browser extension's core dictionary + longest-match lookup (2026-12-08), for
  // tap-a-word on pages: dist/quiz/dict.json as is, dist/jpn-lookup.js = deinflect.js
  // + lookup.js (window.jpnDeinflect, window.jpnLookup). Loaded on demand only.
  {
    const ext = path.join(__dirname, "data", "lookup");
    fs.mkdirSync(path.join(__dirname, "dist", "quiz"), { recursive: true });
    fs.copyFileSync(path.join(ext, "dict.json"), path.join(__dirname, "dist", "quiz", "dict.json"));
    fs.writeFileSync(path.join(__dirname, "dist", "jpn-lookup.js"),
      fs.readFileSync(path.join(ext, "deinflect.js"), "utf-8") + "\n;\n" + fs.readFileSync(path.join(ext, "lookup.js"), "utf-8"), "utf-8");
  }
  // /bridge/ (2026-11-30): the podcast site (podcast.jpnotes.dev) loads this page in a
  // hidden iframe to save words into the reader's 生词本 and to know whether they are
  // signed in (site/bridge.js says how). Only podcast.jpnotes.dev may frame it (_headers).
  {
    const bjs = WORD_STATE_JS + fs.readFileSync(path.join(__dirname, "site", "bridge.js"), "utf-8");
    const bh = require("crypto").createHash("md5").update(bjs).digest("hex").slice(0, 8);
    fs.writeFileSync(path.join(__dirname, "dist", "bridge.js"), bjs, "utf-8");
    fs.mkdirSync(path.join(__dirname, "dist", "bridge"), { recursive: true });
    fs.writeFileSync(path.join(__dirname, "dist", "bridge", "index.html"), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="robots" content="noindex">${CSP_META.match(/<meta[^>]*>/)[0]}<title>jpnotes</title></head><body><script src="${SITE_PATH}sync.js?v=${SYNC_JS_HASH}" data-gclient="${GOOGLE_CLIENT_ID}"></script><script src="${SITE_PATH}bridge.js?v=${bh}"></script></body></html>`, "utf-8");
    // /bridge/comments/ (2026-11-30): an episode's comment section, framed by the
    // podcast page (site/podcomments.js says how): the site's own comment box —
    // notes.js, feedback.js for the private path — in the podcast's colours.
    const cjs = fs.readFileSync(path.join(__dirname, "site", "podcomments.js"), "utf-8");
    const ch = require("crypto").createHash("md5").update(cjs).digest("hex").slice(0, 8);
    fs.writeFileSync(path.join(__dirname, "dist", "podcomments.js"), cjs, "utf-8");
    fs.mkdirSync(path.join(__dirname, "dist", "bridge", "comments"), { recursive: true });
    const ccss = ":root{--bg:#f6f4ef;--text:#2b2a27;--text-muted:#605c55;--border:#e3dfd5;--ui:#b8283f;--ui-on:#fff;--ui-soft:#f4dfde;--link:#b8283f;--accent:#b8283f;--surface-2:#efece5;--chip-bg:#efece5;--card-bg:#efece5;--radius:8px;color-scheme:light}html,body{margin:0;padding:0;background:var(--bg)}#nt-toast{position:relative!important;right:auto!important;bottom:auto!important;margin-top:10px;max-width:none!important;box-shadow:none!important}body{color:var(--text);font:16px/1.6 Outfit,'PingFang SC','Hiragino Sans GB','Noto Sans SC','Microsoft YaHei',sans-serif;padding:2px}.jp-nt-cm{margin:0!important}";
    fs.writeFileSync(path.join(__dirname, "dist", "bridge", "comments", "index.html"), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">${CSP_META.match(/<meta[^>]*>/)[0]}<title>jpnotes comments</title><style>${ccss}</style></head><body><script src="${SITE_PATH}podcomments.js?v=${ch}"></script><script src="${SITE_PATH}feedback.js?v=${FEEDBACK_JS_HASH}" defer></script>${NOTES_LOADER}</body></html>`, "utf-8");
  }
  // /cram/: a private page for invited Google accounts (noindex, not in the sitemap,
  // linked only from their account card). An empty shell; the content comes from
  // api.jpnotes.dev (worker/src/account.js, "Private extras").
  fs.mkdirSync(path.join(__dirname, "dist", "cram"), { recursive: true });
  fs.copyFileSync(path.join(__dirname, "site", "cram.html"), path.join(__dirname, "dist", "cram", "index.html"));
  // Real icon files: Google's result favicon needs a crawlable URL, not a data: URI
  for (const f of fs.readdirSync(path.join(__dirname, "site", "icons"))) {
    fs.copyFileSync(path.join(__dirname, "site", "icons", f), path.join(__dirname, "dist", f));
  }

  // ─── Generate individual lesson pages ───
  // Pages published once per language (PAGE_LANGS); links to them on a
  // non-root copy point at that language's copy.
  const localizedPageIds = new Set([...lessonPages.map(l => l.id), "N5", "N4", "N3", "N2", "N1", "guides", "grammar", "about", "changelog", "privacy", "terms", "contact", "pricing", "refund", "acceptable-use", "for-educators", "practice", "listening", "reading", "vocabulary", "mock-test", "grammar-audio", "words", "my-grammar", "my-notes", "discuss", "review", "wrong-questions", "progress", "speak", "survey", "messages", "extension", ...["n5", "n4", "n3", "n2", "n1"].flatMap((l) => [`${l}-practice`, `${l}-listening`, `${l}-mock-test`, `${l}-cards`, `${l}-grammar-audio`, `${l}-vocabulary-list`, `${l}-words`, `${l}-writing`, ...(ARTICLE_LEVELS[l] ? [`${l}-news`, `${l}-news-audio`] : []), ...(fs.existsSync(path.join(__dirname, "questions", "kanji", `${l}.json`)) ? [`${l}-kanji`] : [])]), ...SUBSET_PAGES.flatMap((p) => p.levels.map((l) => `${l.toLowerCase()}-${p.id}`))]);
  // "Practice this point" at the end of every grammar point that has practice
  // questions (questions/N*/lessonNN.json refs), linking to the practice page.
  const quizRefCount = {};
  if (QUIZ_LINKS) for (const lv of QUIZ_LEVELS) {
    for (const q of loadQuizLevel(lv).qs) for (const r of q.refs || []) if (/#\d+$/.test(r)) quizRefCount[`${lv}:${r}`] = (quizRefCount[`${lv}:${r}`] || 0) + 1;
  }
  const quizLessonCount = {};
  if (QUIZ_LINKS) for (const lv of QUIZ_LEVELS) {
    for (const q of loadQuizLevel(lv).qs) {
      // Grammar questions, and vocabulary questions on a word from the lesson's table.
      const ref = q._kind === "lesson" ? q.refs[0] : (q.refs || []).find((r) => /#vocab$/.test(r));
      if (ref) { const l = ref.split("#")[0]; quizLessonCount[`${lv}:${l}`] = (quizLessonCount[`${lv}:${l}`] || 0) + 1; if (q._kind !== "lesson") quizLessonCount[`${lv}:${l}:vocab`] = 1; }
      // Also practice questions of the level its grammar belongs to (ABOVE_LEVEL).
      const up = q._kind === "lesson" && aboveLevel(lv, q);
      if (up) { const l = q.refs[0].split("#")[0]; quizLessonCount[`${up}:${l}`] = (quizLessonCount[`${up}:${l}`] || 0) + 1; }
    }
  }
  const mockLevels = QUIZ_LEVELS.filter((lv) => fs.existsSync(path.join(__dirname, "questions", lv, "mock-1")));
  const addQuizLinks = (html, id, level) => {
    if (!QUIZ_LINKS) return html;
    // JLPT guide: after "时间分配", a pointer to the timed mock tests.
    if (/^jlpt-/.test(id) && mockLevels.length) {
      return html.split(/(?=<h2[\s>])/).map((part) => {
        if (!/^<h2[^>]*\bid="时间分配/.test(part)) return part;
        const links = mockLevels.map((lv) => `<a href="${SITE_PATH}${lv.toLowerCase()}-mock-test/">⏱ ${lv} <span class="lang-zh">模拟题</span><span class="lang-en">mock test</span></a>`).join(" ");
        const link = `<p class="quiz-link"><span class="lang-zh">用计时模拟题练时间分配：</span><span class="lang-en">Practise your timing with a timed mock test:</span> ${links}</p>\n`;
        const hr = part.match(/<hr\s*\/?>\s*$/);
        return hr ? part.slice(0, hr.index) + link + hr[0] : part + link;
      }).join("");
    }
    if (!/^N[1-5]$/.test(level)) return html;
    const total = quizLessonCount[`${level}:${id}`];
    const lessonHref = `${SITE_PATH}${level.toLowerCase()}-practice/#lesson=${id}`;
    // Lessons that teach a higher level's grammar early (ABOVE_LEVEL in
    // build-quiz.js) say so, and point to that level's practice, which has
    // these questions as ordinary ones.
    const above = ABOVE_LEVEL[level] || {};
    const byLevel = {};
    if (above[id]) byLevel[above[id]] = ["all"];
    for (const [ref, lv] of Object.entries(above)) {
      const [lid, k] = ref.split("#");
      if (lid === id && k && lv !== above[id]) (byLevel[lv] = byLevel[lv] || []).push(k);
    }
    const notes = Object.entries(byLevel).map(([lv, ks]) => {
      const href = `${SITE_PATH}${lv.toLowerCase()}-practice/#lesson=${id}`;
      const zh = ks[0] === "all" ? `本课的语法在 JLPT 里属于 ${lv}，这里提前学` : `本课第 ${ks.join("、")} 点在 JLPT 里属于 ${lv}，这里提前学`;
      const en = ks[0] === "all" ? `This lesson's grammar is JLPT ${lv} level, taught early here` : `Point${ks.length > 1 ? "s" : ""} ${ks.join(", ")} of this lesson ${ks.length > 1 ? "are" : "is"} JLPT ${lv} level, taught early here`;
      return `<span class="lang-zh">${zh}${quizLessonCount[`${lv}:${id}`] ? `，<a href="${href}">${lv} 练习题</a>里也有本课的题` : ""}。</span><span class="lang-en">${en}${quizLessonCount[`${lv}:${id}`] ? `; its questions are in the <a href="${href}">${lv} practice</a> too` : ""}.</span>`;
    });
    if (notes.length) html = html.replace(/(<div class="lesson-meta">[\s\S]*?<\/div>\n?)/, `$1<p class="level-note">${notes.join(" ")}</p>\n`);
    const out = html.split(/(?=<h2[\s>])/).map((part) => {
      // 今日练习: at the end of each opened answer, the lesson's online questions
      // (just checked your answers — here's the next thing to do).
      if (/^<h2[^>]*\bid="(练习|今日练|今日練)/.test(part)) {
        // Answers written out under the questions (N3–N1 lessons: a **答案** /
        // ### 答案 block at the end of each language block) are folded like the
        // N5/N4 ones, so they don't give the exercise away.
        part = part.replace(/(?:<p><strong>(答案|Answers)<\/strong><\/p>|<h3[^>]*>(答案|Answers)<\/h3>)\n?([\s\S]*?)(?=<\/div>)/g,
          (m, a, b, body) => `<details class="ans-fold"><summary>${a || b}</summary>\n${body}</details>\n`);
      }
      if (total && /^<h2[^>]*\bid="(练习|今日练|今日練)/.test(part)) {
        part = part.replace(/<\/details>/g, `<p class="quiz-link quiz-link-ans"><a href="${lessonHref}" data-ql="answers">✍ <span class="lang-zh">做本课的选择题（${total} 题，自动判分）</span><span class="lang-en">Try this lesson's multiple-choice questions (${total}, marked for you)</span> →</a></p></details>`);
      }
      const k = (part.match(/^<h2[^>]*\bid="(\d+)\._/) || [])[1];
      const n = k && quizRefCount[`${level}:${id}#${k}`];
      if (!n) return part;
      // Before the section's closing <hr>, so it reads as part of the point.
      // + the reader's note on the same row: notes.js fills this box (it adds its own only
      // under headings without data-nt-done).
      const note = NOTES_SRC && part.includes(`data-g="${id}#${k}"`);
      const link = `<div class="gp-end"><p class="quiz-link" id="ql-${k}"><a href="${SITE_PATH}${level.toLowerCase()}-practice/#ref=${id}.${k}" data-ql="point">✍ <span class="lang-zh">练习本语法点（${n} 题）</span><span class="lang-en">Practice this point (${n} question${n > 1 ? "s" : ""})</span></a></p>${note ? `<div class="jp-nt jp-nt-lesson" data-nt="g:${id}#${k}"></div>` : ""}</div>\n`;
      if (note) part = part.replace(/^<h2/, '<h2 data-nt-done="1"');
      const hr = part.match(/<hr\s*\/?>\s*$/);
      return hr ? part.slice(0, hr.index) + link + hr[0] : part + link;
    }).join("");
    return out;
  };
  // The end of a grammar lesson (aileen, 2026-12-21: 语法课程课后区域). After the last section, in this order:
  // 课后巩固 (this lesson's questions, its audio) → 继续学习 (the next lesson) →
  // 延伸学习 (related grammar and the level's material, both folded) → comments → the board → the ad.
  // lessonSplit() takes the related links and the review schedule off the lesson's html (the schedule is not
  // shown on any page for now: the boxes and their ticks are kept for the daily plan), lessonEnd() writes the rest below it. One solid button in the whole block. GA: quiz_link {where: end | audio | more},
  // next_lesson / prev_lesson, cross_link_click as before; lesson_end_open {k} for the folds.
  const T2 = (zh, en) => `<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>`;
  // A lesson's i-th grammar point, one label per language when they differ.
  const pointLabel = (l, i) => {
    const zh = l.cleanPoints[i], en = (l.cleanPointsEn || [])[i] || zh;
    return zh === en ? zh : `<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>`;
  };
  // Under a level's checklist: the other two ways into the same points, folded (aileen, 2026-12-22: Phase 4.1; both were
  // on the level's lessons page, whose #by-function / #grammar-index still lead here). Three lists because they are
  // three data sets: the checklist's own items (ticks), POINT_TOPICS (N5 / N4), and the lessons' headings.
  // A level's checklist as a tool page (aileen, 2026-12-22: Phase 4.2). Its article as rendered (H1, date line, intro, H2 +
  // tick list per function) becomes: 全部语法 N 条 with 已掌握 n / N, search, filter and order, then one row per item —
  // box | pattern | meaning | lesson. The inputs are taken over as they are (data-g / data-idx = the reader's ticks), the
  // H2 ids too; the words stay in the .md. The level's one-line description, date, author and share go below the list.
  const GRAMMAR_LIST_JS = fs.readFileSync(path.join(__dirname, "site", "grammar-list.js"), "utf-8").replace(/^\/\*[\s\S]*?\*\/\n/, "");
  const checklistPage = (html, lesson) => {
    const lv = lesson.level, die = (m) => { throw new Error(`${lesson.id}: ${m}`); };
    const meta = (html.match(/<div class="lesson-meta">[\s\S]*?<\/div>/) || die("no date line"))[0].replace(/ · ⏱ (?:阅读约 \d+ 分钟|\d+ min read)/g, "");
    const about = (html.match(/<div class="lang-(?:zh|en)"[^>]*>\s*<blockquote>[\s\S]*?<\/blockquote>\s*<\/div>/g) || []).map((x) => x.replace(/<\/?blockquote>\s*/g, "")).join("\n");
    const cats = [...html.matchAll(/<h2 id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>\s*<ul>([\s\S]*?)<\/ul>/g)];
    const les = {}; let total = 0;
    const row = (li) => {
      const [, attrs, input, body, tail] = li.match(/^<li([^>]*)><label>(<input[^>]*>)([\s\S]*?)<\/label>([\s\S]*)<\/li>$/) || die(`row not understood: ${li.slice(0, 200)}`);
      const href = (tail.match(/href="([^"]+)"/) || [])[1], ref = (input.match(/data-g="lesson(\d+)#(\d+)"/) || []);
      const side = (c) => { const t = (body.match(new RegExp(`<span class="lang-${c}">([\\s\\S]*?)</span>\\s*(?=<span class="lang-|$)`)) || die(`no ${c} side: ${body}`))[1], i = t.indexOf("—"); if (i < 1) die(`no meaning: ${t}`); return [t.slice(0, i).trim(), t.slice(i + 1).trim()]; };
      const z = side("zh"), e = side("en"), f = T2(z[0], e[0]);
      total++; if (ref[1]) les[+ref[1]] = 1;
      return `<li${attrs}${ref[1] ? ` data-r="${+ref[1]}.${ref[2]}"` : ""}><label class="gx-cb">${input}<span class="gx-vh">${T2("已掌握", "Learned: ")}${T2(z[0], e[0])}</span></label>${href ? `<a class="gx-f" lang="ja" href="${href}">${f}</a>` : `<span class="gx-f" lang="ja">${f}</span>`}<span class="gx-m">${T2(z[1], e[1])}</span>${href ? `<a class="gx-go" href="${href}">${ref[1] ? T2(`第 ${+ref[1]} 课`, `Lesson ${+ref[1]}`) : T2("查看讲解", "Read more")} →</a>` : ""}</li>`;
    };
    const list = cats.map(([, id, name, ul], i) => {
      const lis = ul.match(/<li[\s\S]*?<\/li>/g) || [];
      return `<section class="gx-s" id="gx-${i + 1}"><h2 id="${id}"><button type="button" aria-expanded="true" aria-controls="gx-${i + 1}-u"><span class="gx-i">${String(i + 1).padStart(2, "0")}</span><span class="gx-n">${name}</span><span class="gx-c">${T2(`${lis.length} 条`, String(lis.length))}</span></button></h2><ul class="gx-u" id="gx-${i + 1}-u">${lis.map(row).join("\n")}</ul></section>`;
    }).join("\n");
    if (total !== (html.match(/<input type="checkbox"|type="checkbox"/g) || []).length) die(`${total} rows made, not all tick boxes`);
    const names = (en) => JSON.stringify(Object.fromEntries(Object.keys(les).map((n) => { const l = lessonPages.find((x) => x.id === `lesson${n.padStart(2, "0")}`) || die(`no lesson ${n}`); return [n, (en ? EN_TITLES[l.id] || l.jaTitle : l.jaTitle)]; }))).replace(/&/g, "&amp;").replace(/'/g, "&#39;");
    const tool = (en) => `<form class="gx-tools" role="search"><div class="gx-sb"><input class="gx-q" type="search" enterkeyhint="search" autocomplete="off" aria-label="${en ? `Search ${lv} grammar` : `搜索 ${lv} 语法`}" placeholder="${en ? "Search a pattern or a meaning" : "搜索语法或中文含义"}"><button type="button" class="gx-clr" hidden aria-label="${en ? "Clear" : "清空搜索"}">×</button></div>
<div class="gx-row"><div class="gx-fs" role="group" aria-label="${en ? "Show" : "显示"}">${[["all", "全部", "All"], ["no", "未掌握", "Not yet"], ["yes", "已掌握", "Learned"]].map(([f, a, b]) => `<button type="button" data-f="${f}" aria-pressed="${f === "all"}">${en ? b : a}</button>`).join("")}</div><select class="gx-ord" aria-label="${en ? "Order" : "排列方式"}"><option value="fn">${en ? "By function" : "按功能分类"}</option><option value="les">${en ? "By lesson" : "按课程顺序"}</option></select></div></form>`;
    // attributes cannot carry both languages: writeLangPage() fills these two in
    CHECKLIST_LANG[lesson.id] = { zh: { tool: tool(false), names: names(false) }, en: { tool: tool(true), names: names(true) } };
    return `<div id="gx" data-lv="${lv}" data-l='<!--gx-names-->'><div class="gx-head"><h1>${T2(`${lv} 全部语法`, `All ${lv} grammar`)} <small>${T2(`${total} 条`, `${total} points`)}</small></h1><div class="checklist-progress gx-prog"><span class="progress-label">${T2("已掌握", "Learned")}</span><span class="progress-text" data-short>0 / ${total}</span><div class="progress-bar"><div class="progress-fill"></div></div></div></div>
<!--gx-tool--><p class="gx-vh gx-live" aria-live="polite"></p>
<div class="gx-list">${list}</div>
<div class="gx-none" hidden><b></b><p></p><button type="button">${T2("清空搜索", "Clear search")}</button></div></div>
<script>document.addEventListener("DOMContentLoaded",function(){${GRAMMAR_LIST_JS}});</script>
${levelIndex(lv)}
<div class="gx-foot">${about}
${meta}</div>`;
  };
  // 历年考点 as a tool page (aileen, 2026-12-22: Phase 4.6), made from the tables of grammar/guides/jlpt-nX-past-exam-grammar.md
  // (tools/exam-grammar-page.py) the way checklistPage() is made from the checklist: progress, search, how-often filter,
  // order, one row per point — pattern | meaning | N 场 | tick | arrow — with 接续, the sittings and the lesson folded under
  // it. A row's tick is the store the tables' 掌握 buttons and the lessons use (data-g). Counts are read from
  // questions/exam-grammar/ and compared with the tables and the opening line: the build stops when they differ.
  const PAST_GRAMMAR_JS = fs.readFileSync(path.join(__dirname, "site", "past-grammar.js"), "utf-8").replace(/^\/\*[\s\S]*?\*\/\n/, "");
  const PAST_PAGE = /^jlpt-n([1-5])-past-exam-grammar$/, KEY_PAGE = /^jlpt-n([1-5])-key-grammar$/;
  const footMeta = (html, id) => (html.match(/<div class="lesson-meta">[\s\S]*?<\/div>/) || [])[0] || (() => { throw new Error(`${id}: no date line`); })();
  const noMinutes = (meta) => meta.replace(/ · (?:<svg[\s\S]*?<\/svg>|⏱)\s*(?:阅读约 \d+ 分钟|\d+ min read)/g, "");
  const pastPage = (html, lesson) => {
    const lv = "N" + lesson.id.match(PAST_PAGE)[1], l = lv.toLowerCase(), die = (m) => { throw new Error(`${lesson.id}: ${m}`); };
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, "questions", "exam-grammar", `${l}.json`), "utf-8"));
    const main = data.filter((r) => !r.sec), other = data.filter((r) => r.sec), sits = [...new Set(data.flatMap((r) => r.years))].sort(), hi = main.filter((r) => r.years.length >= 3).length;
    const lead = (html.match(/<div class="lang-zh seo-lead"[^>]*>\s*<p>[\s\S]*?<\/p>\s*<\/div>\s*<div class="lang-en seo-lead"[^>]*>\s*<p>[\s\S]*?<\/p>\s*<\/div>/) || html.match(/<div class="lang-zh[^>]*>\s*<p>[\s\S]*?<\/p>\s*<\/div>\s*<div class="lang-en[^>]*>\s*<p>[\s\S]*?<\/p>\s*<\/div>/) || die("no opening line"))[0];
    const [y0, y1] = [sits[0].slice(0, 4), sits[sits.length - 1].slice(0, 4)], [leadZh, leadEn] = [...lead.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1].trim());
    if (leadZh !== `根据 ${y0}–${y1} 年收录的 ${sits.length} 场 ${lv} 真题统计，共整理 ${main.length} 个语法考点。` || leadEn !== `Counted from the ${sits.length} ${lv} tests we have, ${y0}–${y1}: ${main.length} grammar points.`) die(`the opening line does not match questions/exam-grammar/${l}.json (${sits.length} sittings, ${main.length} points)`);
    // several uses of one word can be one lesson point (に: the person, the arrival point …): such a row has a tick of its
    // own (data-own, the key a point without a lesson has) and follows the lesson's until it is ticked itself
    const refN = {}; data.forEach((r) => { if (r.lesson) { const x = `${r.lesson.id}#${r.lesson.no}`; refN[x] = (refN[x] || 0) + 1; } });
    let k = 0;
    const ym = (y) => T2(`${y.slice(0, 4)}.${y.slice(5)}`, `${y.slice(5) === "07" ? "Jul" : "Dec"} ${y.slice(0, 4)}`);
    const row = (tr, src) => {
      const td = [...tr.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map((m) => ({ a: m[1], h: m[2].trim() })), i = ++k;
      if (td.length !== 7) die(`row ${i}: ${td.length} cells`);
      const g = (td[6].h.match(/data-g="([^"]+)"/) || die(`row ${i}: no tick`))[1], n = +(td[6].h.match(/data-n="(\d+)"/) || [])[1];
      const dates = (td[4].h.match(/<span class="lang-zh">([\s\S]*?)<\/span>/) || [, td[4].h])[1].split("、").map((d) => d.trim().replace(/^(\d{4})\.(\d+)$/, (m, y, x) => `${y}-${x.padStart(2, "0")}`));
      const r = src.find((x) => !x.used && x.years.length === n && [...x.years].sort().join() === dates.join() && (g.startsWith("x:") ? !x.lesson : x.lesson && g === `${x.lesson.id}#${x.lesson.no}`)) || die(`row ${i} (${g}) is not in questions/exam-grammar/${l}.json`);
      r.used = 1;
      const a = td[5].h.match(/href="([^"]+)"[^>]*>\s*(N\d) · L(\d+)/); if (!a !== !r.lesson) die(`row ${i}: lesson link`);
      const ja = / data-ja/.test(td[1].a) ? " data-ja" : "";
      return `<li data-n="${n}" data-l="${dates[dates.length - 1].replace("-", "")}"><div class="px-h"><button type="button" class="px-b" aria-expanded="false" aria-controls="px-${i}"><span class="px-f" lang="ja"${ja}>${td[1].h}</span><span class="px-m">${td[3].h}</span><span class="px-n">${T2(`${n} 场`, `${n}×`)}</span></button><label class="px-t"><input type="checkbox" data-lesson="${lesson.id}" data-idx="${i - 1}" data-g="${g}"${refN[g] > 1 ? ` data-own="x:${lv}:${r.g.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"` : ""}><span class="gx-vh">${T2("已掌握", "Learned: ")}${td[1].h}</span></label></div>
<div class="px-d" id="px-${i}" hidden><dl><dt>${T2("含义", "Meaning")}</dt><dd>${td[3].h}</dd>${td[2].h === "—" ? "" : `<dt>${T2("接续", "Form")}</dt><dd lang="ja">${td[2].h}</dd>`}<dt>${T2(`历年考查记录（考过 ${n} 场）`, `Tested in ${n} sitting${n > 1 ? "s" : ""}`)}</dt><dd class="px-y">${dates.map((d) => `<span>${ym(d)}</span>`).join(" ")}</dd></dl>${a ? `<p class="px-go"><a href="${a[1]}">${T2(`查看讲解 · ${a[2]} 第 ${+a[3]} 课`, `Open the lesson · ${a[2]} Lesson ${+a[3]}`)} →</a></p>` : ""}</div></li>`;
    };
    const at = html.search(/<h2 id="数据来源与统计说明"/), rel = html.search(/<h2 id="相关页面"/); if (at < 0 || rel < at) die("sections");
    const secs = html.slice(0, at).split(/(?=<h2[\s>])/).slice(1), oi = secs.findIndex((x) => /<h2 id="其他考点/.test(x));
    const trs = (x) => (x.match(/<tr>\s*<td[\s\S]*?<\/tr>/g) || []);
    const rows = secs.filter((x, i) => i !== oi).flatMap(trs).map((x) => row(x, main)), oth = oi < 0 ? [] : trs(secs[oi]).map((x) => row(x, other));
    if (rows.length !== main.length || oth.length !== other.length) die(`${rows.length} + ${oth.length} rows, ${main.length} + ${other.length} in the data`);
    const has = [["3", (n) => n >= 3], ["2", (n) => n === 2], ["1", (n) => n === 1]].filter(([, f]) => main.some((r) => f(r.years.length)) && !main.every((r) => f(r.years.length))).map(([x]) => x);
    const tool = (en) => { const NM = { all: en ? "All" : "全部", 3: en ? "3+ times" : "3 场及以上", 2: en ? "Twice" : "2 场", 1: en ? "Once" : "1 场" };
      return `<form class="gx-tools" role="search"><div class="gx-sb"><input class="gx-q" type="search" enterkeyhint="search" autocomplete="off" aria-label="${en ? `Search ${lv} past-test points` : `搜索 ${lv} 历年考点`}" placeholder="${en ? "Search a pattern or a meaning" : "搜索语法或中文释义"}"><button type="button" class="gx-clr" hidden aria-label="${en ? "Clear" : "清空搜索"}">×</button></div>
<div class="gx-row"><div class="gx-fs" role="group" aria-label="${en ? "How often tested" : "考频"}">${["all", ...has].map((f) => `<button type="button" data-f="${f}" aria-pressed="${f === "all"}">${NM[f]}</button>`).join("")}</div><button type="button" class="px-no" aria-pressed="false">${en ? "Not learned yet" : "只看未掌握"}</button><select class="gx-ord" aria-label="${en ? "Order" : "排列方式"}"><option value="n">${en ? "Most tested first" : "考频从高到低"}</option><option value="l">${en ? "Most recently tested" : "最近考过"}</option></select></div></form>`; };
    CHECKLIST_LANG[lesson.id] = { zh: { tool: tool(false), names: "" }, en: { tool: tool(true), names: "" } };
    const src = html.slice(at, rel).replace(/<h2[\s\S]*?<\/h2>/, "").replace(/<div class="related-grammar">[\s\S]*$/, "").replace('<div class="px-sit"></div>', `<p class="px-y">${sits.map((y) => `<span>${ym(y)}</span>`).join(" ")}</p>`);
    if (!src.includes("px-y") ) die("no list of sittings");
    let h = 0; const srcHtml = src.replace(/<h3([^>]*)>/g, (m, x) => `<h3${x}><span class="px-i">${++h}.</span> `); if (h !== 5) die(`${h} parts under the source notes`);
    const relHtml = html.slice(rel).replace(/<h2[\s\S]*?<\/h2>/, "").replace(/<div class="related-grammar">[\s\S]*$/, "");
    const cols = (zh, en) => `<div class="px-cols" aria-hidden="true"><span>${T2(zh, en)}</span><span>${T2("含义", "Meaning")}</span><span>${T2("考频", "Tested")}</span><span>${T2("掌握", "Learned")}</span></div>`;
    return `<div id="px" data-lv="${lv}"><div class="px-top"><h1><span class="gx-vh">JLPT ${lv} </span>${T2("历年考点", "Past-test points")}</h1></div>
<div class="px-lead">${T2(leadZh, leadEn)} <button type="button" class="px-ib" aria-expanded="false" aria-controls="px-info"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg><span class="gx-vh">${T2("统计口径和收录范围", "How this was counted")}</span></button></div>
<p id="px-info" hidden>${T2(`只统计本站收录的 ${sits.length} 场，不是全部历史考试。同一个语法在同一场里考了几次，也只算 1 场。`, `Only the ${sits.length} sittings we have are counted, not every test ever held. A pattern asked several times in one sitting counts once.`)} <a href="#source">${T2("收录场次和统计方法", "Sittings and method")}</a></p>
<div class="px-pg"><div class="checklist-progress gx-prog"><span class="progress-label">${T2("已掌握", "Learned")}</span><span class="progress-text" data-short>0 / ${main.length}</span><div class="progress-bar"><div class="progress-fill"></div></div></div>${hi ? `<p class="px-hi">${T2(`考过 3 场及以上的 ${hi} 个考点中，已掌握 <span class="px-hd">0</span> 个。`, `Of the ${hi} tested three times or more, you’ve learned <span class="px-hd">0</span>.`)}</p>` : ""}</div>
<!--gx-tool--><p class="px-found" aria-live="polite" hidden><span></span> <button type="button">${T2("重置筛选", "Reset")}</button></p>
${cols("语法", "Pattern")}<ol class="px-u" id="px-main">${rows.join("\n")}</ol>
<div class="gx-none" hidden><b></b><button type="button">${T2("清空搜索", "Clear search")}</button></div>
${oth.length ? `<section class="px-oth"><h2 id="other"><button type="button" aria-expanded="false" aria-controls="px-other"><span class="gx-n">${T2(`其他考点（${oth.length} 个）`, `Other points (${oth.length})`)}</span><span class="gx-c">${T2("已掌握", "Learned")} <span class="px-od">0</span> / ${oth.length}</span></button></h2><div id="px-other" hidden><p class="px-on">${T2("助词的某个用法、接续词、动词和形容词的变形、副词等，单独统计。", "Uses of particles, conjunctions, conjugation forms, adverbs: counted apart.")}</p>${cols("考点", "Point")}<ol class="px-u">${oth.join("\n")}</ol></div></section>` : ""}
<details class="le-fold gl-fold px-src" id="source"><summary><h2>${T2("数据来源与统计说明", "Sources and method")}</h2></summary>${srcHtml}</details></div>
<script>document.addEventListener("DOMContentLoaded",function(){${PAST_GRAMMAR_JS}});</script>
<div class="gx-foot">${relHtml}
${noMinutes(footMeta(html, lesson.id))}</div>`;
  };
  // 高频考点: the header only (Phase 4.6; its body is a later step): short title, the date line at the end
  const keyPage = (html, lesson) => {
    const lv = "N" + lesson.id.match(KEY_PAGE)[1], meta = footMeta(html, lesson.id), n = (html.split(/(?=<h2[\s>])/).find((x) => /高频考点 Top/.test(x)) || "").replace(/<div class="lang-en"[\s\S]*?(?=<div class="lang-zh"|<h3|$)/g, "").match(/<tr>\s*<td/g) || [];
    if (!html.includes(`精选 ${n.length} 个重点语法`)) throw new Error(`${lesson.id}: the opening line should say ${n.length}`);
    return html.replace(meta, "").replace(/<h1[^>]*>[\s\S]*?<\/h1>/, `<h1><span class="gx-vh">JLPT ${lv} </span>${T2("高频考点", "Key points")}</h1>`) + `\n<div class="gx-foot">${noMinutes(meta)}</div>`;
  };
  const levelIndex = (level) => {
    const lessons = lessonPages.filter((l) => l.level === level && /^lesson\d+/.test(l.id)), topics = POINT_TOPICS[level];
    const fold = (id, zh, en, n, body) => `<details class="le-fold gl-fold" id="${id}"><summary><h3>${T2(zh, en)}</h3><span>${n}</span></summary>${body}</details>`;
    const topicsHtml = !topics ? "" : `<p class="ov-topics-lead">${T2("同样的语法点，按“用来表达什么”归类；点一下跳到它在课里的位置。同一个语法点可能出现在两类里（比如 〜ために 既是目的也是意志）。", "The same grammar points, sorted by what they express; each one opens its place in a lesson. A point can appear under two headings.")}</p>
  <dl class="ov-topics">${topics.map((t) => `<div><dt>${T2(escT(t.zh), escT(t.en))}</dt><dd>${t.items.map(([label, ref]) => {
      const [id, k] = ref.split("#"), slug = k ? pointSlug(ref) : "";
      if (!lessons.some((l) => l.id === id) || (k && !slug)) throw new Error(`lesson-groups.js ${level} "${t.zh}": ${ref} matches no lesson heading`);
      const text = Array.isArray(label) ? T2(escT(label[0]), escT(label[1])) : `<span lang="ja">${escT(label)}</span>`;
      return `<a href="${SITE}${id}/${k ? "#" + encodeURI(slug) : ""}" data-ov-topic>${text}<span class="ov-topic-n">${+id.replace("lesson", "")}</span></a>`;
    }).join("")}</dd></div>`).join("\n")}</dl>`;
    const rows = lessons.flatMap((l) => (l.cleanPoints || []).map((p, i) => `<tr><td><a href="${SITE}${l.id}/">${pointLabel(l, i)}</a></td><td>Lesson ${l.id.match(/\d+/)[0]}</td><td>${l.navTitle}</td></tr>`));
    return `<div class="gl-more"><h2>${T2("更多查阅方式", "More ways to look things up")}</h2>${topics ? fold("by-function", `按功能查 ${level} 语法`, `${level} grammar by function`, T2(`${topics.length} 类`, `${topics.length} groups`), topicsHtml) : ""}${rows.length ? fold("grammar-index", `${level} 全部语法点速查表（按课次）`, `All ${level} grammar points, lesson by lesson`, T2(`${rows.length} 条`, `${rows.length} points`), `<div class="table-scroll"><table class="overview-table">
<thead><tr><th scope="col">${T2("语法点", "Grammar point")}</th><th scope="col">${T2("课次", "Lesson")}</th><th scope="col">${T2("课题", "Topic")}</th></tr></thead>
<tbody>${rows.join("\n")}</tbody>
</table></div>`) : ""}</div>
  <script>(function(){
  function at(){var d=/^#(by-function|grammar-index)$/.test(location.hash)&&document.getElementById(location.hash.slice(1));if(d){d.open=true;d.scrollIntoView()}}
  window.addEventListener('hashchange',at);at();
  [].forEach.call(document.querySelectorAll('.gl-fold'),function(d){d.addEventListener('toggle',function(){if(d.open&&window.gaEvent)window.gaEvent('gl_fold',{k:d.id,lv:'${level}'})})});
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-ov-topic]');if(a&&window.gaEvent)window.gaEvent('ov_topic',{lv:'${level}',to:(a.getAttribute('href').match(/lesson\\d+/)||[''])[0]})});
})();</script>`;
  };
  const LE_ICON = (d) => `<svg class="le-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LE_IC = { audio: LE_ICON('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>') };
  const lessonSplit = (html, id) => {
    const at = html.lastIndexOf("<h2");
    if (!/^<h2[^>]*\bid="复习计划"/.test(html.slice(at))) throw new Error(`${id}: the review schedule is not its last section`);
    // what the build put behind the schedule stays (the word cards: #wt and its script)
    const tail = html.slice(at).replace(/^<h2[\s\S]*?<\/h2>\s*<ul>[\s\S]*?<\/ul>\s*/, "");
    if (/<li|<h2/.test(tail)) throw new Error(`${id}: something else follows the review schedule`);
    let body = html.slice(0, at);
    const r = body.lastIndexOf('<div class="related-grammar">');
    const rel = r < 0 ? [] : body.slice(r).match(/<a [^>]*class="cross-link"[\s\S]*?<\/a>/g) || [];
    if (r >= 0) body = body.slice(0, r);
    return { body: body.replace(/(?:\s*<hr\s*\/?>)+\s*$/, "\n") + tail, rel };
  };
  // The one order of a course (aileen, 2026-12-22: Phase 4): the lessons of the level as its overview lists them,
  // without the kana chart, the checklists and the guides. A lesson's top, its end, <link rel="prev / next"> and the
  // home panel's next lesson all read it; the first has nothing before it, the last nothing after it.
  const course = (lv) => lessonPages.filter((l) => l.level === lv && /^lesson\d+$/.test(l.id) && l.id !== "lesson00");
  const courseStep = (lesson, step) => { const c = course(lesson.level), i = c.indexOf(lesson); return i < 0 ? null : c[i + step] || null; };
  const lessonName = (l, en) => {
    const zh = l.title.split("||")[0], t = (en ? l.title.split("||")[1] || zh : zh).replace(/^\s*Lesson\s+\d+\s*[–—-]\s*/, "").split(" — ");
    // "核心助词详解（に・で・へ…）": patterns in brackets are the patterns too
    const br = !t[1] && t[0].match(/^(.+?)\s*[（(]([^（）()]*[\u3041-\u30ff][^（）()]*)[）)]\s*$/);
    return br ? { t: br[1].trim(), p: br[2].trim() } : { t: t[0].trim(), p: /[\u3041-\u30ff\u4e00-\u9fff]/.test(t[1] || "") ? t[1].trim() : "" };
  };
  const lessonEnd = (lesson, prev, next, split) => {
    const lv = lesson.level, l = lv.toLowerCase(), id = lesson.id, num = (x) => +(x.id.match(/\d+/) || [0])[0];
    const total = QUIZ_LINKS ? quizLessonCount[`${lv}:${id}`] || 0 : 0, gl = gaLesson(id), rank = { N5: 1, N4: 2, N3: 3, N2: 4, N1: 5 };
    const quiz = !total ? "" : `<div class="le-quiz"><div><h3>${T2("本课练习", "Lesson practice")}</h3><p>${T2(`${total} 道题 · 巩固本课所学知识`, `${total} question${total > 1 ? "s" : ""} on what this lesson taught`)}</p></div><a class="le-btn" href="${SITE_PATH}${l}-practice/#lesson=${id}" data-ql="end">${T2("开始本课练习", "Start practice")}</a></div>`;
    const audio = !gl ? "" : `<a class="le-row" href="${SITE_PATH}${gl.lv}-grammar-audio/#ga-${id}" data-ql="audio">${LE_IC.audio}<span class="le-row-t"><b>${T2("本课听读", "Listen to this lesson")}</b><small>${T2("语法讲解与例句朗读", "Grammar points and examples, read aloud")}</small></span><span class="le-go" aria-hidden="true"></span></a>`;
    const card = (en) => {
      if (!next) return en
        ? `<small>${lv} · Lesson ${num(lesson)}</small><b>This is the last grammar lesson</b><span class="le-go-t">See all ${lv} lessons →</span>`
        : `<small>${lv} · 第 ${num(lesson)} 课</small><b>这是最后一篇语法课</b><span class="le-go-t">返回课程目录 →</span>`;
      const n = lessonName(next, en);
      return `<small>${en ? `Next · ${next.level} Lesson ${num(next)}` : `下一课 · ${next.level} 第 ${num(next)} 课`}</small><b>${n.t}</b>${n.p ? `<span class="le-pts" lang="ja">${n.p.split("/").join("・")}</span>` : ""}<span class="le-go-t">${en ? "Start the next lesson →" : "开始下一课 →"}</span>`;
    };
    const nextCard = `<a class="le-next${next ? " pn-next" : ""}" href="${SITE}${next ? next.id : lv}/">${["zh", "en"].map((c) => `<span class="lang-${c}"><span class="le-nx">${card(c === "en")}</span></span>`).join("")}</a>`;
    const back = `<p class="le-back">${prev ? `<a class="pn-prev" href="${SITE}${prev.id}/">← ${T2(`上一课：${lessonName(prev, false).t}`, `Previous: ${lessonName(prev, true).t}`)}</a>` : ""}<a href="${SITE}${lv}/">${T2("返回课程目录", "All lessons")}</a></p>`;
    // Links to this level and below first; patterns not taught yet come after them.
    const up = (a) => ((rank[(a.match(/cross-link-level">(N\d)/) || [])[1]] || 0) > rank[lv] ? 1 : 0);
    const rel = split.rel.map((a, i) => ({ a, i })).sort((x, y) => up(x.a) - up(y.a) || x.i - y.i).map((x) => `<li>${x.a.replace('<span class="cross-link-level">guides</span>', `<span class="cross-link-level">${T2("专题", "Guide")}</span>`)}</li>`);
    const related = !rel.length ? "" : `<details class="le-fold" data-le="related"><summary><h3>${T2("相关语法", "Related grammar")}</h3><span>${rel.length}</span></summary><ul class="le-rel">${rel.join("")}</ul></details>`;
    const p = listenPages(lv), q = (k) => quizPages(lv).find((x) => x.href.endsWith(`-${k}/`));
    const side = (en) => [
      p.ga && `<a href="${SITE_PATH}${l}-grammar-audio/" data-listen="ga" data-where="lesson">${en ? `${lv} grammar audio` : `${lv} 语法听读`}</a>`,
      p.vl.includes(en ? "en" : "zh") && `<a href="${SITE_PATH}${l}-vocabulary-list/" data-listen="vl" data-where="lesson">${en ? `${lv} vocabulary audio` : `${lv} 词汇听读`}</a>`,
      ...["listening", "reading", "vocabulary", "mock-test"].map((k) => q(k) && `<a href="${q(k).href}" data-ql="more">${quizLinkText(q(k), lv, en).replace(/^\S+ /, "")}</a>`),
    ].filter(Boolean).map((a) => `<li>${a}</li>`).join("");
    const material = !side(false) ? "" : `<details class="le-fold" data-le="material"><summary><h3>${T2(`${lv} 学习资料`, `More ${lv} material`)}</h3></summary>${["zh", "en"].map((c) => `<div class="lang-${c}"><ul class="le-mat">${side(c === "en")}</ul></div>`).join("")}</details>`;
    const more = !(related || material) ? "" : `<section><h2>${T2("延伸学习", "Explore more")}</h2>${related}${material}%%B%%</section>`;
    // The kana page has its own practice and its own way on (.kn-next, the page's solid button).
    if (id === "lesson00") return `<div class="ls-end">
  ${more.replace("%%B%%", `<p class="le-back"><a href="${SITE}N5_grammar_list/">${T2("N5 语法清单", "N5 grammar checklist")}</a><a href="${SITE}${lv}/">${T2("返回课程目录", "All lessons")}</a></p>`)}
  </div>`;
    return `<div class="ls-end${total ? "" : " le-noq"}">
  ${quiz || audio ? `<section id="le-practise"><h2>${T2("课后巩固", "Practise")}</h2>${quiz}${audio}</section>` : ""}
  <section><h2>${T2("继续学习", "Keep going")}</h2>${nextCard}${back}</section>
  ${more.replace("%%B%%", "")}
  </div>`;
  };
  for (let li = 0; li < lessonPages.length; li++) {
    const lesson = lessonPages[li];
    // Prev/next stay inside the course or inside the guide's group, never across.
    const sameKind = (l) => l && (l.level === "guides") === (lesson.level === "guides") && l.guideGroup === lesson.guideGroup;
    const inGuides = lesson.level === "guides";
    const prevLesson = !inGuides ? courseStep(lesson, -1) : sameKind(lessonPages[li - 1]) ? lessonPages[li - 1] : null;
    const nextLesson = !inGuides ? courseStep(lesson, 1) : sameKind(lessonPages[li + 1]) ? lessonPages[li + 1] : null;
    // SEO-friendly English-first title & description targeting English-speaking
    // JLPT learners. The Japanese grammar terms (cleanPoints) are kept verbatim
    // since learners search them directly (e.g. "おかげで grammar"); the wrapper
    // copy around them is English.
    const lessonLevel = lesson.level || "";
    const cleanPoints = lesson.cleanPoints || [];
    const cleanPointsEn = lesson.cleanPointsEn || cleanPoints;
    // English side of the bilingual "日本語||English" H1, for the no-points title.
    const enTitle = (lesson.title.includes("||")
      ? lesson.title.split("||").pop()
      : lesson.jaTitle).replace(/^Lesson\s+\d+\s*[–—-]\s*/i, "").trim();
    const seo = SEO_TITLES[lesson.id] || {};
    // Guides aren't a JLPT level; their seo entry may name the level they target.
    const schemaLevel = seo.level || (GROUP_NAMES[lessonLevel] ? "N5–N1" : lessonLevel);
    let lessonTitle, lessonDesc;
    if (seo.en) {
      lessonTitle = seo.en;
    } else if (cleanPointsEn.length >= 2) {
      const titlePoints = cleanPointsEn.slice(0, 2).join(", ");
      lessonTitle = `${titlePoints} — JLPT ${lessonLevel} Japanese Grammar | Usage & Examples`;
    } else if (cleanPointsEn.length === 1) {
      lessonTitle = `${cleanPointsEn[0]} — JLPT ${lessonLevel} Japanese Grammar Explained with Examples`;
    } else {
      lessonTitle = `${enTitle} | JLPT ${lessonLevel} Grammar | jpnotes.dev`;
    }
    // Prefer the lesson's hand-written :::en lead as the unique hook, then
    // fall back to the first Meaning section's :::en content. Whichever we get is
    // lengthened with a per-lesson templated supplement when it would be too
    // short for SEO — Bing flags very short meta descriptions.
    const descHook = lesson.topLeadEn
      ? leadToPlainText(lesson.topLeadEn, 158)
      : lesson.firstMeaningEn
      ? leadToPlainText(lesson.firstMeaningEn, 158)
      : "";
    lessonDesc = seo.desc || buildLessonDesc(descHook, cleanPointsEn, schemaLevel);

    // Auto-generate English-first keywords (override hardcoded LESSON_KEYWORDS).
    // Japanese grammar terms are retained as keywords — learners search them.
    const autoKeywords = [
      `JLPT ${schemaLevel} grammar`,
      `${schemaLevel} grammar`,
      `JLPT ${schemaLevel}`,
      `learn Japanese ${schemaLevel}`,
      ...cleanPointsEn.slice(0, 4).flatMap(p => [`${p} grammar`, `${p} meaning`, `${p} examples`]),
      cleanPointsEn.length >= 2 ? `${cleanPointsEn[0]} vs ${cleanPointsEn[1]}` : null,
      "Japanese grammar",
      "Japanese grammar notes",
    ].filter(Boolean);
    // Append any hand-curated English keywords for extra coverage.
    const existingKw = LESSON_KEYWORDS[lesson.id] || "";
    const lessonKeywords = [...autoKeywords, existingKw].filter(Boolean).join(", ");

    const ogImageUrl = `${SITE}${lesson.id}/og-image.png`;

    // Prev/next navigation HTML
    const prevHtml = prevLesson
      ? `<a class="pn-link pn-prev" href="${SITE}${prevLesson.id}/">← ${prevLesson.navTitle}</a>`
      : `<span class="pn-link pn-prev"></span>`;
    const nextHtml = nextLesson
      ? `<a class="pn-link pn-next" href="${SITE}${nextLesson.id}/">${nextLesson.navTitle} →</a>`
      : `<span class="pn-link pn-next"></span>`;
    // A grammar lesson (not the kana chart, not a guide) — aileen, 2026-12-20: the sidebar is the site's
    // navigation; the lesson's own sits in the page: breadcrumb 首页 / N5 / 语法课程 / 第 2 课, previous ·
    // all lessons · next, a 本课目录 button beside the title (site/lesson-toc.js: popover, bottom sheet, the
    // slim bar under the header, scrollspy). The previous / next at the lesson's end stay.
    const lsPage = /^lesson\d+$/.test(lesson.id) && lesson.id !== "lesson00" && !lesson.guideGroup;
    const lsNum = String(+(lesson.id.match(/\d+/) || [0])[0]);
    const lsSide = (l, cls, zh, en) => l
      ? `<a class="ls-pn ${cls}" href="${SITE}${l.id}/"><small><span class="lang-zh">${zh}</span><span class="lang-en">${en}</span></small><span class="ls-pn-t">${l.navTitle}</span></a>`
      : `<span class="ls-pn ${cls} ls-none" aria-hidden="true"></span>`;
    const lsTop = !lsPage ? "" : `<nav class="breadcrumb ls-crumb" aria-label="breadcrumb">
    <a href="${SITE}"><span class="lang-zh">首页</span><span class="lang-en">Home</span></a><span class="sep">/</span><a href="${SITE}${lesson.level}/">${lesson.level}</a><span class="sep">/</span><a href="${SITE}${lesson.level}/"><span class="lang-zh">语法课程</span><span class="lang-en">Grammar lessons</span></a><span class="sep">/</span><span class="breadcrumb-current"><span class="lang-zh">第 ${lsNum} 课</span><span class="lang-en">Lesson ${lsNum}</span></span>
  </nav>
  <p class="ls-from" hidden><a></a></p><script>${LESSON_FROM_JS}</script>
  <nav class="ls-nav" aria-label="lesson navigation top">${lsSide(prevLesson, "ls-prev", "← 上一课", "← Previous")}<a class="ls-all" href="${SITE}${lesson.level}/"><span class="lang-zh">课程目录</span><span class="lang-en">All lessons</span></a>${lsSide(nextLesson, "ls-next", "下一课 →", "Next →")}</nav>`;
    const lsSplit = lsPage || lesson.id === "lesson00" ? lessonSplit(lesson.html, lesson.id) : null;
    const LS_BTN = `<button type="button" class="ls-toc-btn" data-ls="head" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg><span><span class="lang-zh">本课目录</span><span class="lang-en">Contents</span></span><i aria-hidden="true"></i></button>`;

    // #3: rel prev/next links
    const prevLink = prevLesson ? `\n<link rel="prev" href="${SITE}${prevLesson.id}/">` : "";
    const nextLink = nextLesson ? `\n<link rel="next" href="${SITE}${nextLesson.id}/">` : "";

    const renderLessonPage = (v) => `<!DOCTYPE html>
<html lang="${v.htmlLang}"${v.htmlAttrs}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<script>${LANG_REDIRECT_JS}</script>
<title>${v.title}</title>
<meta name="description" content="${v.desc.replace(/"/g, '&quot;')}">
<meta name="keywords" content="${v.keywords.replace(/"/g, '&quot;')}">
<link rel="canonical" href="${v.url}">${v.headLinks}
<meta property="og:type" content="article">
<meta property="og:title" content="${v.title.replace(/"/g, '&quot;')}">
<meta property="og:description" content="${v.desc.replace(/"/g, '&quot;')}">
<meta property="og:url" content="${v.url}">
<meta property="og:image" content="${ogImageUrl}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${v.ogLocale}">
<meta property="og:locale:alternate" content="${v.ogLocaleAlt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${v.title.replace(/"/g, '&quot;')}">
<meta name="twitter:description" content="${v.desc.replace(/"/g, '&quot;')}">
<meta name="twitter:image" content="${ogImageUrl}">
<script type="application/ld+json">
[{
  "@context": "https://schema.org",
  "@type": ["Article", "LearningResource"],
  "name": "${v.heading.replace(/"/g, '\\"')}",
  "headline": "${v.title.replace(/"/g, '\\"')}",
  "description": "${v.desc.replace(/"/g, '\\"')}",
  "inLanguage": ${v.inLanguage},
  "isAccessibleForFree": true,
  "url": "${v.url}",
  "image": "${ogImageUrl}",
  "datePublished": "${lesson.firstMod}",
  "dateModified": "${lesson.lastMod}",
  "timeRequired": "PT${lesson.readingMin}M",
  "learningResourceType": "Lesson",
  "educationalLevel": "JLPT ${schemaLevel}",
  "educationalAlignment": {
    "@type": "AlignmentObject",
    "alignmentType": "educationalLevel",
    "educationalFramework": "JLPT",
    "targetName": "${schemaLevel}"
  },
  "teaches": [${v.points.slice(0, 5).map(p => `"${p.replace(/"/g, '\\"')}"`).join(", ") || '""'}],
  "audience": { "@type": "EducationalAudience", "educationalRole": "student" },
  "author": { "@type": "Person", "name": "jpnotes", "alternateName": "Ralphbupt", "url": "${SITE}about/#author", "sameAs": ["https://github.com/Ralphbupt"] },
  "isPartOf": { "@type": "Course", "name": "jpnotes – JLPT N5 to N1", "url": "${SITE}" }
},
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "${v.home}", "item": "${SITE}" },
    { "@type": "ListItem", "position": 2, "name": "${v.heading.replace(/"/g, '\\"')}", "item": "${v.url}" }
  ]
}]
</script>
<link rel="alternate" type="application/rss+xml" title="jpnotes.dev RSS" href="${SITE}feed.xml">
<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">
${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
/* Hide chrome that requires JS (menu toggle, settings overlay) but
   keep the sidebar — it works on hover via pure CSS and links are root-
   relative so they navigate from any standalone page. */
#content { --col: 1000px; margin: 0 auto !important; max-width: var(--col); }
/* Wide screens: a little more room for tables; prose stays readable. */
@media (min-width: 1500px) { #content { --col: 1120px; } }
/* Sidebar open: centre in the space to its right, so it never covers the text. */
@media (min-width: 769px) {
  body:not(.sidebar-collapsed) #content {
    margin-left: calc(var(--sidebar-w) + max(0px, (100vw - var(--sidebar-w) - var(--col)) / 2)) !important;
  }
}
.back-link { display: block; margin-bottom: 1.5rem; color: var(--link); text-decoration: none; font-size: 0.9rem; }
.back-link:hover { text-decoration: underline; }
.breadcrumb { font-size: 0.85rem; color: var(--text-muted); margin-bottom: 0.5rem; }
.breadcrumb a { color: var(--text-muted); text-decoration: none; }
.breadcrumb a:hover { color: var(--link); text-decoration: underline; }
.breadcrumb .sep { margin: 0 0.4em; }
.prev-next { display: flex; justify-content: space-between; align-items: flex-start; margin: 2.5rem 0 1.5rem; padding-top: 1.5rem; border-top: 1px solid var(--border); gap: 1rem; }
.prev-next-top { margin: 0 0 1.75rem; padding: 0 0 1rem; border-top: none; border-bottom: 1px solid var(--border); }
/* A grammar lesson's own navigation (aileen, 2026-12-20; site/lesson-toc.js) */
.ls-from { margin: 0 0 .6rem; font-size: .92rem; }
.ls-from[hidden] { display: none; }
.ls-from a { color: var(--ui); text-decoration: none; }
.ls-from a:hover { text-decoration: underline; }
.ls-nav { display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); align-items: center; gap: .8rem; margin: .2rem 0 1.4rem; padding: 0 0 .9rem; border-bottom: 1px solid var(--border); font-size: .88rem; }
.ls-pn { display: flex; flex-direction: column; gap: .05rem; min-width: 0; color: var(--link); text-decoration: none; }
.ls-pn small { color: var(--text-muted); font-size: .76rem; }
.ls-pn-t { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ls-pn:hover .ls-pn-t { text-decoration: underline; }
.ls-next { text-align: right; align-items: flex-end; }
.ls-all { padding: .35rem .9rem; border: 1px solid var(--border); border-radius: 999px; color: var(--text); text-decoration: none; white-space: nowrap; font-size: .85rem; }
.ls-all:hover { border-color: var(--ui); color: var(--ui); }
.ls-h { display: flex; align-items: flex-start; gap: .4rem 1rem; }
.ls-h .lesson-h1 { flex: 1 1 auto; min-width: 0; }
.ls-h + .lesson-meta { margin-top: .7rem; }
.ls-toc-btn { flex: none; display: inline-flex; align-items: center; gap: .4rem; min-height: 2.4rem; margin-top: .25rem; padding: 0 .8rem 0 .7rem; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); color: var(--text); font: inherit; font-size: .86rem; cursor: pointer; white-space: nowrap; }
.ls-toc-btn svg { width: 1rem; height: 1rem; color: var(--text-muted); }
.ls-toc-btn i { width: .4rem; height: .4rem; margin: -.2rem 0 0 .1rem; border-right: 1.5px solid var(--text-muted); border-bottom: 1.5px solid var(--text-muted); transform: rotate(45deg); transition: transform .15s; }
.ls-toc-btn[aria-expanded="true"] i { transform: rotate(-135deg); margin-top: .2rem; }
.ls-toc-btn:hover, .ls-toc-btn[aria-expanded="true"] { border-color: var(--ui); background: var(--ui-soft); }
.ls-toc-btn:focus-visible { outline: 2px solid var(--ui); outline-offset: 2px; }
.ls-bar { position: fixed; z-index: 90; left: 0; right: 0; top: var(--head-h, 0px); height: 46px; background: var(--bg); border-bottom: 1px solid var(--border); transform: translateY(-110%); opacity: 0; visibility: hidden; transition: transform .18s, opacity .18s, visibility 0s .18s; }
.ls-bar.on { transform: none; opacity: 1; visibility: visible; transition: transform .18s, opacity .18s; }
.ls-bar-in { display: flex; align-items: center; gap: 1rem; height: 100%; max-width: var(--content-max, 860px); margin: 0 auto; padding: 0 1.5rem; }
.ls-bar-b { flex: none; color: var(--ui); font-size: .88rem; text-decoration: none; white-space: nowrap; padding: .3rem 0; }
.ls-bar-b:hover { text-decoration: underline; }
.ls-bar-t { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .88rem; color: var(--text); }
.ls-bar-t b { margin-right: .6rem; color: var(--text-muted); font-weight: 600; }
.ls-bar .ls-toc-btn { margin: 0; min-height: 2.1rem; }
.ls-toc { position: fixed; z-index: 1200; display: flex; flex-direction: column; background: var(--bg); color: var(--text); border: 1px solid var(--border); border-radius: 12px; box-shadow: 0 8px 28px rgba(0,0,0,.14); overflow: hidden; }
.ls-toc[hidden] { display: none; }
.ls-toc-h { flex: none; display: flex; align-items: center; justify-content: space-between; padding: .55rem .5rem .45rem .9rem; border-bottom: 1px solid var(--border); font-size: .82rem; font-weight: 600; color: var(--text-muted); }
.ls-toc-x { width: 2rem; height: 2rem; border: 0; border-radius: 50%; background: none; color: var(--text-muted); font-size: 1.3rem; line-height: 1; cursor: pointer; }
.ls-toc-x:hover { background: var(--surface-2); color: var(--text); }
.ls-toc-l { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; list-style: none; margin: 0; padding: .3rem; }
.ls-toc-l li { margin: 0; padding: 0; }
.ls-toc-l a { display: flex; flex-wrap: wrap; gap: 0 .45rem; padding: .45rem .6rem .45rem .7rem; border-left: 3px solid transparent; border-radius: 6px; color: var(--text); text-decoration: none; font-size: .88rem; line-height: 1.4; overflow-wrap: anywhere; }
.ls-toc-l a:hover { background: var(--surface-2); }
.ls-toc-l a:focus-visible { outline: 2px solid var(--ui); outline-offset: -2px; }
.ls-toc-l a[aria-current] { color: var(--ui); background: var(--ui-soft); border-left-color: var(--ui); font-weight: 600; }
.ls-toc-l .ls-n { flex: none; min-width: 1.1rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.ls-toc-l .ls-p { flex: 1 1 0; min-width: 0; }
.ls-toc-l .ls-g { flex-basis: 100%; padding-left: 1.55rem; color: var(--text-muted); font-size: .78rem; font-weight: 400; }
.ls-shade { position: fixed; inset: 0; z-index: 1190; background: rgba(0,0,0,.28); }
.ls-shade[hidden] { display: none; }
html.ls-lock, html.ls-lock body { overflow: hidden; }
.ls-toc.ls-sheet { left: 0 !important; right: 0; bottom: 0 !important; top: auto !important; width: auto !important; max-height: 72vh !important; border-radius: 16px 16px 0 0; border-bottom: 0; padding-bottom: env(safe-area-inset-bottom, 0); }
.ls-toc.ls-sheet .ls-toc-h { padding: .7rem .6rem .6rem 1.1rem; font-size: .95rem; color: var(--text); }
.ls-toc.ls-sheet .ls-toc-l a { min-height: 44px; align-items: center; padding: .55rem .8rem .55rem 1rem; font-size: .95rem; }
html:has(.ls-h) { scroll-padding-top: calc(var(--head-h, 0px) + 46px + 1rem); }
@media (max-width: 768px) {
  .ls-bar { top: var(--sat, 0px); height: 44px; transition: transform .18s, opacity .18s, top var(--transition-slow, .25s); }
  html:not(.mbar-hidden) .ls-bar { top: calc(var(--mbar-h, 52px) + var(--sat, 0px)); }
  .ls-bar-in { padding: 0 1rem; }
  html:has(.ls-h) { scroll-padding-top: calc(var(--mbar-h, 52px) + var(--sat, 0px) + 44px + .8rem); }
}
@media (max-width: 560px) {
  .ls-h { flex-direction: column; }
  .ls-h .ls-toc-btn { margin-top: 0; }
  .ls-nav { gap: .5rem; font-size: .82rem; }
  .ls-all { padding: .3rem .7rem; }
  .ls-bar-t b { margin-right: .4rem; }
  .ls-bar .ls-toc-btn span { display: none; }
  .ls-bar .ls-toc-btn { padding: 0 .6rem; min-height: 2.2rem; min-width: 2.75rem; }
}
@media print { .ls-from, .ls-nav, .ls-toc-btn, .ls-bar, .ls-toc { display: none !important; } }
.pn-link { font-size: 0.9rem; color: var(--link); text-decoration: none; max-width: 48%; }
.pn-link:hover { text-decoration: underline; }
.pn-prev { text-align: left; }
.pn-next { text-align: right; margin-left: auto; }
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content">
  ${lsPage ? lsTop : `<nav class="breadcrumb" aria-label="breadcrumb">
    <a href="${SITE}">jpnotes.dev</a><span class="sep">›</span><a href="${SITE}${lesson.level}/${lesson.guideGroup ? `#${lesson.guideGroup}` : ""}">${GROUP_NAMES[lesson.level] ? `<span class="lang-zh">${groupName(lesson.level, "zh")}</span><span class="lang-en">${groupName(lesson.level, "en")}</span>` : `JLPT ${lesson.level}`}</a><span class="sep">›</span><span class="breadcrumb-current">${lesson.navTitle}</span>
  </nav>
  <nav class="prev-next prev-next-top" aria-label="lesson navigation top">
    ${prevHtml}
    ${nextHtml}
  </nav>`}
  <article class="lesson active">${/^N\d_grammar_list$/.test(lesson.id) ? checklistPage(lesson.html, lesson) : PAST_PAGE.test(lesson.id) ? pastPage(lesson.html, lesson) : KEY_PAGE.test(lesson.id) ? keyPage(presentLesson(addQuizLinks(lesson.html, lesson.id, lessonLevel), lesson), lesson) : lsPage ? presentLesson(addQuizLinks(lsSplit.body, lesson.id, lessonLevel), lesson).replace(/(<h1 class="lesson-h1">[\s\S]*?<\/h1>)/, (m) => `<div class="ls-h">${m}${LS_BTN}</div>`) : presentLesson(addQuizLinks(lsSplit ? lsSplit.body : lesson.html, lesson.id, lessonLevel), lesson)}</article>${lsPage ? `<script>${fs.readFileSync(path.join(__dirname, "site", "lesson-toc.js"), "utf-8")}</script>` : ""}
  ${lsSplit ? lessonEnd(lesson, prevLesson, nextLesson, lsSplit) : `<nav class="prev-next" aria-label="lesson navigation">
    ${prevHtml}
    ${nextHtml}
  </nav>
  ${listenLine(lessonLevel)}`}
  ${commentBox(lesson.id, "lesson", /class="jp-nt jp-nt-page"/.test(lesson.html))}<div id="quiz-feedback" data-fb="lesson"></div>${NOTES_SRC ? dsLatestHtml(!!lsSplit) : ""}${affLessonCard()}
  ${siteFooterHtml}
</main>
${AI_SCRIPT}${/^lesson\d/.test(lesson.id) && lesson.id !== "lesson00" ? lessonSeenHtml(lesson, nextLesson && /^lesson\d/.test(nextLesson.id) ? nextLesson : null, course(lesson.level).map((l) => l.id)) : ""}
<script>
(function(){
  // Learning-progression events: prev/next lesson + cross-link clicks.
  document.addEventListener('click', function(e) {
    var prev = e.target.closest && e.target.closest('.pn-prev');
    var next = e.target.closest && e.target.closest('.pn-next');
    var cross = e.target.closest && e.target.closest('.cross-link');
    if (next && next.href && window.gaEvent) window.gaEvent('next_lesson', { from: location.pathname, to: new URL(next.href).pathname });
    else if (prev && prev.href && window.gaEvent) window.gaEvent('prev_lesson', { from: location.pathname, to: new URL(prev.href).pathname });
    else if (cross && cross.href && window.gaEvent) window.gaEvent('cross_link_click', { from: location.pathname, to: new URL(cross.href).pathname, term: (cross.querySelector('.cross-link-term') || {}).textContent || '' });
  });
  // A link to something inside a folded <details> (the vocabulary table) opens it.
  function openHash() {
    var id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
    var el = id && document.getElementById(id), d = el && el.closest('details');
    if (d && !d.open) { d.open = true; el.scrollIntoView(); }
  }
  openHash();
  window.addEventListener('hashchange', openHash);
  document.addEventListener('toggle', function (e) {
    var k = e.target.open && e.target.getAttribute && e.target.getAttribute('data-le');
    if (k && window.gaEvent) window.gaEvent('lesson_end_open', { k: k, page: location.pathname });
  }, true);
})();
// Checklist persistence — the spaced-repetition / mastery checkboxes are
// keyed by 'lesson:idx' and stored under CHECK_KEY so a tick survives page
// reloads and navigation. A small progress bar shows how many are ticked.
(function(){
  var CHECK_KEY = 'jp_grammar_checks';
  function loadChecks() { try { return JSON.parse(localStorage.getItem(CHECK_KEY)) || {}; } catch(e) { return {}; } }
  function saveChecks(data) { try { localStorage.setItem(CHECK_KEY, JSON.stringify(data)); } catch(e) {} }
  var boxes = document.querySelectorAll('input[type="checkbox"][data-lesson]');
  if (!boxes.length) return;
  function updateProgress() {
    var bar = document.querySelector('.progress-fill');
    var text = document.querySelector('.progress-text');
    if (!bar || !text) return;
    var done = 0;
    boxes.forEach(function(cb){ if (cb.checked) done++; });
    var pct = boxes.length ? Math.round(done / boxes.length * 100) : 0;
    bar.style.width = pct + '%';
    text.textContent = done + ' / ' + boxes.length + (text.hasAttribute('data-short') ? '' : ' (' + pct + '%)');
  }
  // A value is the time of the tick (ms; 1 before 2026-11-18), negative once
  // unticked, so sync.js can merge two devices' boxes by whichever was later.
  // A checklist item a lesson teaches carries data-g: its state is that grammar
  // point's 'g:lessonNN#K' (the lessons' "got it"). Ticks saved before 2026-11-23
  // were by position ('N5_grammar_list:7'); they move to the point once.
  // data-own (past-test points): one of several rows on that lesson point. Its tick is kept under its own key; until it
  // has one, and whenever the lesson's was changed later, it shows the lesson's.
  function isOn(c, cb) { var o = cb.getAttribute('data-own'), g = c[o ? 'g:' + cb.getAttribute('data-g') : keyOf(cb)] || 0, v = o ? c['g:' + o] || 0 : 0; return (v && Math.abs(v) >= Math.abs(g) ? v : g) > 0; }
  function keyOf(cb) { var g = cb.getAttribute('data-own') || cb.getAttribute('data-g'); return g ? 'g:' + g : cb.getAttribute('data-lesson') + ':' + cb.getAttribute('data-idx'); }
  (function migrate() {
    var c = loadChecks(), moved = false;
    boxes.forEach(function(cb){
      var g = cb.getAttribute('data-g'), old = cb.getAttribute('data-lesson') + ':' + cb.getAttribute('data-idx');
      if (g && c[old] && c['g:' + g] == null) { c['g:' + g] = c[old]; moved = true; }
    });
    if (moved) { saveChecks(c); if (window.jpSync) window.jpSync.changed(); }
  })();
  function applyChecks() {
    var checks = loadChecks();
    boxes.forEach(function(cb){
      var on = isOn(checks, cb);
      cb.checked = on; cb.closest('li').classList.toggle('checked', on);
    });
    updateProgress();
    document.dispatchEvent(new Event('gl-checks'));   // site/grammar-list.js
  }
  boxes.forEach(function(cb){
    cb.addEventListener('change', function(){
      var c = loadChecks();
      var k = keyOf(this);
      c[k] = this.checked ? Date.now() : -Date.now();
      saveChecks(c);
      applyChecks();   // other items on the same grammar point follow
      if (window.jpSync) window.jpSync.changed();
    });
  });
  document.addEventListener('jp-checks', applyChecks);   // ticks from another device arrived
  // Checklist pages: a bar for the whole page, under the H1. Two review lessons have lists of their own: no bar.
  var anchor = /^lesson\\d/.test(boxes[0].getAttribute('data-lesson')) ? null : document.querySelector('#content h1');
  if (anchor && !document.querySelector('.checklist-progress')) {
    var div = document.createElement('div');
    div.className = 'checklist-progress';
    div.innerHTML = '<span class="progress-label"><span class="lang-zh">已掌握</span><span class="lang-en">Learned</span></span><div class="progress-bar"><div class="progress-fill"></div></div><span class="progress-text">0 / 0</span>';
    anchor.after(div);
  }
  applyChecks();
})();
// "Got it" per grammar point (button.gotit[data-g] under lesson headings and in
// the past-test grammar tables): the same jp_grammar_checks store as the boxes,
// key 'g:lessonNN#K' (or 'g:x:N2:pattern' for patterns without a lesson),
// value ±ms, so sync.js carries and merges it. #gotit-sum (past-test pages) shows
// how many are done and can hide the done rows.
(function(){
  var btns = document.querySelectorAll('button.gotit[data-g]');
  if (!btns.length) return;
  var K = 'jp_grammar_checks', zh = (document.documentElement.lang || '').indexOf('zh') === 0;
  function load() { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } }
  function save(c) { try { localStorage.setItem(K, JSON.stringify(c)); } catch (e) {} }
  var sum = document.getElementById('gotit-sum'), hide = false;
  try { hide = localStorage.getItem('jp_gm_hide') === '1'; } catch (e) {}
  function others(b) {
    var e = b.closest('.table-scroll') || b.closest('table');
    while (e && e.tagName !== 'H2') e = e.previousElementSibling;
    return !!e && /^(其他考点|Other Test Points)/.test(e.textContent.trim());
  }
  function summary() {
    if (!sum) return;
    // the text above counts the grammar; the last table (其他考点: particles, conjunctions …) is counted apart
    var all = 0, done = 0, hi = 0, hiDone = 0, ot = 0, otDone = 0;
    btns.forEach(function (b) {
      var on = b.getAttribute('aria-pressed') === 'true', n = +b.getAttribute('data-n') || 0;
      if (others(b)) { ot++; if (on) otDone++; return; }
      all++; if (on) done++;
      if (n >= 3) { hi++; if (on) hiDone++; }
    });
    sum.innerHTML = '<span class="gotit-sum-t">' + (zh
        ? '已掌握语法 <b>' + done + '</b> / ' + all + (hi ? '（其中考过 3 次以上的 <b>' + hiDone + '</b> / ' + hi + '）' : '') + (ot ? ' · 其他考点 <b>' + otDone + '</b> / ' + ot : '')
        : 'Grammar: got <b>' + done + '</b> of ' + all + (hi ? ' (tested 3+ times: <b>' + hiDone + '</b> of ' + hi + ')' : '') + (ot ? ' · other points: <b>' + otDone + '</b> of ' + ot : '')) +
      '</span><button type="button" class="gotit-hide" aria-pressed="' + hide + '">' + (zh ? '只看没掌握的' : 'Hide the ones I know') + '</button>';
    document.documentElement.classList.toggle('gotit-hiding', hide);
  }
  function apply() {
    var c = load();
    btns.forEach(function (b) {
      var on = (c['g:' + b.getAttribute('data-g')] || 0) > 0;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.title = on ? (zh ? '已掌握（再点一下取消）' : 'Got it (tap again to undo)') : (zh ? '标记为已掌握' : 'Mark as learned');
      if (b.closest('.gp-acts')) b.textContent = on ? (zh ? '已掌握' : 'Got it') : (zh ? '标记掌握' : 'Mark as learned');
      var row = b.closest('tr'); if (row) row.classList.toggle('gotit-on', on);
    });
    // 加入语法本 (button.gotit-add[data-ga]): in /my-grammar/'s review list ('gs:…' > 0)
    adds.forEach(function (b) {
      var on = (c['gs:' + b.getAttribute('data-ga')] || 0) > 0;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = on ? (zh ? '已加入语法本' : 'In My grammar') : (zh ? '加入语法本' : 'Add to My grammar');
      b.title = on ? (zh ? '再点一下，从语法本移除' : 'Tap again to remove it from My grammar') : (zh ? '加入语法本，之后在「语法本」里复习' : 'Add it to My grammar, to review it there');
    });
    summary();
  }
  var adds = document.querySelectorAll('button.gotit-add[data-ga]');
  document.addEventListener('click', function (e) {
    var h = e.target.closest && e.target.closest('.gotit-hide');
    if (h) { hide = !hide; try { localStorage.setItem('jp_gm_hide', hide ? '1' : '0'); } catch (x) {} summary(); return; }
    var ad = e.target.closest && e.target.closest('button.gotit-add[data-ga]');
    if (ad) {
      var c2 = load(), k2 = 'gs:' + ad.getAttribute('data-ga'), on2 = !((c2[k2] || 0) > 0);
      c2[k2] = on2 ? Date.now() : -Date.now();
      save(c2); apply();
      if (window.jpSync) window.jpSync.changed();
      if (window.gaEvent) window.gaEvent('grammar_card_add', { g: ad.getAttribute('data-ga'), on: on2 ? 1 : 0 });
      return;
    }
    var b = e.target.closest && e.target.closest('button.gotit[data-g]');
    if (!b) return;
    var c = load(), k = 'g:' + b.getAttribute('data-g'), on = !((c[k] || 0) > 0);
    c[k] = on ? Date.now() : -Date.now();
    save(c); apply();
    if (window.jpSync) window.jpSync.changed();
    if (window.gaEvent) window.gaEvent('grammar_mastered', { g: b.getAttribute('data-g'), on: on ? 1 : 0, page: location.pathname });
  });
  document.addEventListener('jp-checks', apply);   // ticks from another device arrived
  apply();
})();
</script>
</body>
</html>`;

    // One URL per language (PAGE_LANGS): /lessonNN/ in English with an
    // English <title> for Google, /zh/lessonNN/ in Chinese with a Chinese
    // <title> for Bing China, tied together with hreflang. Each copy keeps only
    // its own language's blocks, so they are genuinely different documents.
    const zhTitle = seo.zh || buildLessonTitleZh(lesson, cleanPoints, schemaLevel);
    const zhDesc = seo.descZh || buildLessonDescZh(lesson, cleanPoints, schemaLevel);
    const zhKeywords = [...cleanPoints.slice(0, 4).flatMap(p => [`${p} 用法`, `${p} 意思`]),
      cleanPoints.length >= 2 ? `${cleanPoints[0]}和${cleanPoints[1]}的区别` : null,
      `JLPT ${schemaLevel} 语法`, `日语 ${schemaLevel} 语法总结`, "日语语法笔记"].filter(Boolean).join(", ");
    // The H1's two sides ("中文||English"), minus the "Lesson NN –" prefix:
    // a page's name in its JSON-LD and breadcrumb schema.
    const [h1Zh, h1En = h1Zh] = lesson.title.split("||").map(t => t.replace(/^Lesson\s+\d+\s*[–—-]\s*/i, "").trim());
    const pageMeta = {
      en: { title: lessonTitle, desc: lessonDesc, keywords: lessonKeywords, heading: h1En, home: "jpnotes.dev", points: cleanPointsEn },
      zh: { title: zhTitle, desc: zhDesc, keywords: zhKeywords, heading: h1Zh, home: "jpnotes.dev", points: cleanPoints },
    };
    for (const lang of PAGE_LANGS) {
      const lv = langVariant(lesson.id, lang);
      const rel = (r, l) => (l ? `\n<link rel="${r}" href="${SITE}${lang.dir}${l.id}/">` : "");
      writeLangPage(lesson.id, lang, localizePage(renderLessonPage({
        ...pageMeta[lang.code], htmlLang: lang.htmlLang, url: lv.url, htmlAttrs: lv.htmlAttrs,
        headLinks: rel("prev", prevLesson) + rel("next", nextLesson) + lv.hreflang,
        ogLocale: lang.ogLocale, ogLocaleAlt: PAGE_LANGS.find(o => o !== lang).ogLocale, inLanguage: `["${lang.htmlLang}", "ja"]`,
      }), lang, localizedPageIds));
    }
  }

  // ─── Level overview pages (/N5/, /N4/, /N3/, /N2/) ───
  const LEVEL_INTRO = {
    N5: "JLPT N5 是日语入门级别，覆盖基础句型、助词、动词三类、ます形/て形/ない形/た形、形容词活用、条件表达、可能/受身/意向形与基础推测样态。",
    N4: "JLPT N4 在 N5 基础上深化使役、受身、使役受身、授受表现、ように系列、ことにする/なる、ばかり/ところ/てしまう、ておく/てある、わけだ/ものだ 等核心日常语法。",
    N3: "JLPT N3 是日语进阶分水岭，覆盖书面助词（において/に対して/について）、原因理由、逆接让步、程度范围、动作相关、并列添加、状态样态、否定与复合表达等核心语法点。",
    N1: "JLPT N1 是最高级别，语法多见于报刊社论、论说文和文学作品：时点（が早いか/や否や）、限定范围（をおいて/ならでは）、强调极限（たりとも/すら）、文语书面表达（べく/ごとき/んばかり）、评价判断（までもない/に足る）与感情强调（てやまない/極まりない）。",
    N2: "JLPT N2 是商务/学术级别语法，覆盖高阶逆接（からといって/つつも）、程度限定（に過ぎない/はもとより）、判断主张（わけがない/ということだ）、对比关系、感情不可抗、书面表达、仮定条件等高频考点。",
  };
  const LEVEL_INTRO_EN = {
    N5: "JLPT N5 is the beginner level — basic sentence patterns, particles, the three verb groups, ます/て/ない/た forms, adjective conjugation, conditionals, and the potential/passive/volitional forms plus basic conjecture and appearance expressions.",
    N4: "Building on N5, JLPT N4 deepens causative, passive, causative-passive, giving/receiving expressions, the ように series, ことにする/なる, ばかり/ところ/てしまう, ておく/てある, and わけだ/ものだ — the core grammar of everyday Japanese.",
    N3: "JLPT N3 is the watershed into advanced Japanese — written-language particles (において/に対して/について), cause and reason, concession, degree and range, action-related patterns, addition, state and appearance, negation, and compound expressions.",
    N1: "JLPT N1 is the top level, and its grammar lives in editorials, essays and literature — timing (が早いか/や否や), limits and scope (をおいて/ならでは), extremes (たりとも/すら), classical and written forms (べく/ごとき/んばかり), evaluation (までもない/に足る) and emphatic emotion (てやまない/極まりない).",
    N2: "JLPT N2 is business/academic-level grammar — advanced concession (からといって/つつも), degree and limitation (に過ぎない/はもとより), judgment and assertion (わけがない/ということだ), contrast, involuntary emotion, written expression, and hypothetical conditionals — all high-frequency exam points.",
  };
  const LEVEL_KEYWORDS = {
    N5: "JLPT N5 语法清单, 日语 N5 语法总结, N5 文法一覧, N5 grammar list, 日语入门语法, JLPT N5 备考",
    N4: "JLPT N4 语法清单, 日语 N4 语法总结, N4 文法一覧, N4 grammar list, JLPT N4 备考, 日语进阶语法",
    N3: "JLPT N3 语法清单, 日语 N3 语法总结, N3 文法一覧, N3 grammar list, JLPT N3 备考, 日语进阶语法, N3 语法速查",
    N1: "JLPT N1 语法清单, 日语 N1 语法总结, N1 文法一覧, N1 grammar list, JLPT N1 备考, 日语高级语法, N1 语法速查",
    N2: "JLPT N2 语法清单, 日语 N2 语法总结, N2 文法一覧, N2 grammar list, JLPT N2 备考, 日语商务语法, N2 语法速查",
  };
  // Shared by the level overview pages and the /guides/ hub.
  const OVERVIEW_CSS = `/* Keep sidebar (pure-CSS hover navigation); hide other JS-dependent chrome. */
#content { --col: 1100px; margin: 0 auto !important; max-width: var(--col); padding: 2rem max(1.5rem, var(--sar)) 4rem max(1.5rem, var(--sal)); }
/* Sidebar open: centre in the space to its right, as on the lessons. */
@media (min-width: 769px) {
  body:not(.sidebar-collapsed) #content {
    margin-left: calc(var(--sidebar-w) + max(0px, (100vw - var(--sidebar-w) - var(--col)) / 2)) !important;
  }
}
.breadcrumb { font-size: .85rem; color: var(--text-muted); margin-bottom: 1rem; }
.breadcrumb a { color: var(--text-muted); text-decoration: none; }
.breadcrumb .sep { margin: 0 .4em; }
.overview-intro { font-size: 1rem; line-height: 1.8; color: var(--text); margin: 1rem 0 2rem; padding: 1rem 1.2rem; background: var(--card-bg); border-left: 3px solid var(--word-border); border-radius: 0 var(--radius) var(--radius) 0; }
.overview-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; margin: 1.5rem 0 2.5rem; }
.overview-card { display: block; padding: 1rem 1.2rem; background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-lg); text-decoration: none; color: inherit; transition: all var(--transition); }
.overview-card:hover { border-color: var(--ui); box-shadow: var(--shadow-hover); transform: translateY(-1px); }
.overview-card-head { display: flex; align-items: baseline; gap: .6rem; margin-bottom: .5rem; }
.overview-day { font-size: .75rem; font-weight: 700; color: var(--link); white-space: nowrap; }
.overview-title { font-size: .95rem; font-weight: 600; color: var(--text-strong); }
.overview-points { display: flex; flex-wrap: wrap; gap: .3rem; }
.grammar-pill { font-size: .75rem; background: var(--chip-bg); color: var(--text-muted); padding: .15rem .5rem; border-radius: var(--radius-sm); }
.ov-group { display: flex; align-items: baseline; gap: .55rem; margin: 1.6rem 0 0; font-size: 1rem; color: var(--text-strong); }
.ov-group-n { flex: none; width: 1.45rem; height: 1.45rem; border-radius: 50%; background: var(--ui-soft); color: var(--ui); font-size: .78rem; font-weight: 700; line-height: 1.45rem; text-align: center; }
.ov-group + .overview-grid { margin: .7rem 0 0; }
.overview-table { width: 100%; border-collapse: collapse; margin: 1rem 0 2rem; font-size: .9rem; }
.overview-table th { background: var(--word-bg); font-weight: 600; padding: .5rem .8rem; text-align: left; border: 1px solid var(--border); }
.overview-table td { padding: .4rem .8rem; border: 1px solid var(--border); }
.overview-table td:first-child { font-weight: 500; }
.overview-table a { color: var(--link); text-decoration: none; }
.overview-table a:hover { text-decoration: underline; }
`;
  const lessonsByLevel = { N5: [], N4: [], N3: [], N2: [], N1: [] };
  for (const lesson of lessonPages) {
    if (lessonsByLevel[lesson.level]) lessonsByLevel[lesson.level].push(lesson);
  }
  const levelPageIds = [];
  for (const level of ["N5", "N4", "N3", "N2", "N1"]) {
    const lessons = lessonsByLevel[level].filter(l => /^lesson\d+/.test(l.id));
    if (lessons.length === 0) continue;
    const totalPoints = lessons.reduce((sum, l) => sum + (l.cleanPoints || []).length, 0);
    const ovMeta = {
      en: {
        title: `JLPT ${level} Grammar — ${lessons.length} Free Lessons, ${totalPoints}+ Grammar Points with Examples`,
        desc: `Every JLPT ${level} grammar point in ${lessons.length} free lessons: conjugation, meaning, examples with audio, comparisons of confusable grammar, and practice questions.`,
        name: `JLPT ${level} Grammar`, home: "jpnotes.dev", keywords: `JLPT ${level} grammar, ${level} grammar list, JLPT ${level} grammar points, ${level} Japanese grammar lessons`,
      },
      zh: {
        title: `JLPT ${level} 语法清单 | ${lessons.length} 课 ${totalPoints}+ 语法点速查 - 日语 ${level} 语法总结`,
        desc: `JLPT ${level} 语法总览：${lessons.length} 课、${totalPoints}+ 个语法点按课排好，每个点有接续、意思、带发音的例句和易混语法辨析；配套 ${level} 练习题、听力和限时模拟题，免费，不用注册。`,
        name: `JLPT ${level} 语法清单`, home: "jpnotes.dev", keywords: LEVEL_KEYWORDS[level],
      },
    };
    const ovOgImage = `${SITE}${level}/og-image.png`;

    // Lesson cards: each shows day, title, grammar points, link
    const lessonCard = (l) => {
      const lessonMatch = l.id.match(/^lesson(\d+)/);
      const dayLabel = lessonMatch ? `Lesson ${lessonMatch[1]}` : l.id;
      const points = (l.cleanPoints || []).slice(0, 4);
      const pointsHtml = points.length > 0
        ? `<div class="overview-points">${points.map((p, i) => `<span class="grammar-pill">${pointLabel(l, i)}</span>`).join("")}</div>`
        : "";
      return `<a class="overview-card" href="${SITE}${l.id}/">
        <div class="overview-card-head">
          <span class="overview-day">${dayLabel}</span>
          <span class="overview-title">${l.navTitle}</span>
        </div>
        ${pointsHtml}
      </a>`;
    };
    // N5 / N4: the lessons in their blocks (lesson-groups.js), so the level reads as six
    // steps instead of seventeen names; other levels as one grid.
    const ovGroups = LESSON_GROUPS[level];
    if (ovGroups) {
      const inGroup = new Set(ovGroups.flatMap((g) => g.ids));
      const miss = lessons.filter((l) => !inGroup.has(l.id)).map((l) => l.id), gone = [...inGroup].filter((id) => !lessons.some((l) => l.id === id));
      if (miss.length || gone.length) throw new Error(`lesson-groups.js ${level}: not in a group: ${miss.join(", ") || "—"}; no such lesson: ${gone.join(", ") || "—"}`);
    }
    const cardsHtml = ovGroups
      ? ovGroups.map((g, k) => `<h3 class="ov-group"><span class="ov-group-n">${k + 1}</span><span class="lang-zh">${escT(g.zh)}</span><span class="lang-en">${escT(g.en)}</span></h3>
  <div class="overview-grid">${g.ids.map((id) => lessonCard(lessons.find((l) => l.id === id))).join("\n")}</div>`).join("\n  ")
      : `<div class="overview-grid">${lessons.map(lessonCard).join("\n")}</div>`;

    const renderOv = (lang, m, lv) => `<!DOCTYPE html>
<html lang="${lang.htmlLang}"${lv.htmlAttrs}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<script>${LANG_REDIRECT_JS}</script>
<title>${m.title}</title>
<meta name="description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta name="keywords" content="${m.keywords}">
<link rel="canonical" href="${lv.url}">${lv.hreflang}
<meta property="og:type" content="website">
<meta property="og:title" content="${m.title.replace(/"/g, '&quot;')}">
<meta property="og:description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta property="og:url" content="${lv.url}">
<meta property="og:locale" content="${lang.ogLocale}">
<meta property="og:image" content="${ovOgImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${m.title.replace(/"/g, '&quot;')}">
<meta name="twitter:description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta name="twitter:image" content="${ovOgImage}">
<script type="application/ld+json">
[{
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "name": "${m.name}",
  "description": "${m.desc.replace(/"/g, '\\"')}",
  "url": "${lv.url}",
  "inLanguage": ["${lang.htmlLang}", "ja"],
  "isPartOf": { "@type": "Course", "name": "jpnotes – JLPT N5 to N1", "url": "${SITE}" },
  "hasPart": [${lessons.map(l => `{"@type": "Article", "name": "${l.jaTitle.replace(/"/g, '\\"')}", "url": "${SITE}${l.id}/"}`).join(",")}]
},
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "${m.home}", "item": "${SITE}" },
    { "@type": "ListItem", "position": 2, "name": "JLPT ${level}", "item": "${lv.url}" }
  ]
}]
</script>
<link rel="alternate" type="application/rss+xml" title="jpnotes.dev RSS" href="${SITE}feed.xml">
<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">
${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
${OVERVIEW_CSS}
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content">
  <nav class="breadcrumb" aria-label="breadcrumb">
    <a href="${SITE}">jpnotes.dev</a><span class="sep">›</span><span>JLPT ${level}</span>
  </nav>
  <script>if(/^#(by-function|grammar-index)$/.test(location.hash))location.replace(location.pathname.replace(/[^\\/]+\\/$/,'${level}_grammar_list/')+location.search+location.hash)</script>${quizPages(level).length ? `
  <p class="ov-quiz">${quizPages(level).map((q) => `<a href="${q.href}"><span class="lang-zh">${quizLinkText(q, level, false)}</span><span class="lang-en">${quizLinkText(q, level, true)}</span></a>`).join("")}${fs.existsSync(path.join(__dirname, "questions", "kanji", `${level.toLowerCase()}.json`)) ? `<a href="${SITE_PATH}${level.toLowerCase()}-kanji/"><span class="lang-zh">漢 JLPT ${level} 汉字表</span><span class="lang-en">漢 JLPT ${level} kanji list</span></a>` : ""}</p>` : ""}
  <div class="gh-dir"><div class="gh-dir-t"><h2><span class="lang-zh">课程目录</span><span class="lang-en">Lessons</span></h2><p><span class="lang-zh">${lessons.length} 课${ovGroups ? ` · ${ovGroups.length} 个阶段` : ""}</span><span class="lang-en">${lessons.length} lessons${ovGroups ? ` · ${ovGroups.length} stages` : ""}</span></p></div>${listenPages(level).ga ? `<a class="gh-listen" data-nav="listen" data-listen="ga" data-where="catalog" href="${SITE_PATH}${level.toLowerCase()}-grammar-audio/">${LE_IC.audio}<span class="lang-zh">例句听读</span><span class="lang-en">Listen &amp; repeat</span></a>` : ""}${goOnHtml(level, lessons.map((l) => l.id))}</div>
  ${cardsHtml}
  <p class="overview-intro" style="margin-top:2.5rem"><span class="lang-zh">${LEVEL_INTRO[level]}</span><span class="lang-en">${LEVEL_INTRO_EN[level]}</span></p>
  ${pageTalk(level)}
  ${siteFooterHtml}
</main>
${AI_SCRIPT}
</body>
</html>`;
    for (const lang of PAGE_LANGS) {
      writeLangPage(level, lang, localizePage(renderOv(lang, ovMeta[lang.code], langVariant(level, lang)), lang, localizedPageIds));
    }
    levelPageIds.push(level);
  }
  console.log(`  Generated ${levelPageIds.length} level overview pages: ${levelPageIds.join(", ")}`);

  // ─── All grammar on one page (/grammar/) ───
  // Every numbered grammar point of every N5–N1 lesson in one table per level
  // (pattern · meaning · lesson), for "日语语法大全 / Japanese grammar list"
  // searches and as one page that links to every point. Built from the lesson
  // headings, so it never drifts from the lessons.
  let grammarListTotal = 0;
  {
    const esc = (t) => (t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    const strip = (h) => h.replace(/<[^>]+>/g, "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    const rows = { N5: [], N4: [], N3: [], N2: [], N1: [] };
    // "〜なり（一……就（出人意料地）……）" → ["〜なり", "一……就（出人意料地）……"]: the last balanced bracket group.
    const gloss = (t) => {
      if (!/[）)]$/.test(t)) return null;
      for (let i = t.length - 1, d = 0; i >= 0; i--) {
        if (/[）)]/.test(t[i])) d++;
        else if (/[（(]/.test(t[i]) && --d === 0) return i > 0 ? [t.slice(0, i).trim(), t.slice(i + 1, -1)] : null;
      }
      return null;
    };
    for (const l of lessonPages) {
      if (!rows[l.level] || !/^lesson\d+/.test(l.id) || /总复习|総復習|五十音/.test(l.jaTitle || "")) continue;
      for (const m of l.html.matchAll(/<h2[^>]*id="([^"]*)"[^>]*>([\s\S]*?)<\/h2>/g)) {
        const zh = (m[2].match(/<span class="lang-zh">([\s\S]*?)<\/span>/) || [])[1];
        const i = m[2].indexOf('<span class="lang-en">'), enRaw = i < 0 ? "" : m[2].slice(i);
        if (!zh || !/^\d+[.．]/.test(strip(zh))) continue;
        // 「は — 主题助词」 and 「〜に過ぎない（只不过是……）」: pattern, then its gloss.
        const z = strip(zh).replace(/^\d+[.．]\s*/, ""), pz = gloss(z) || z.match(/^(.+?) — (.+)$/)?.slice(1);
        const pattern = (pz ? pz[0] : z).trim();
        // Section headings that aren't a pattern (「初学者常见错误」, 「い形容词 完整活用表」) have Chinese in them.
        if (hasSC(pattern) || !/[\u3040-\u30ff]/.test(pattern) || /用法|速览|汇总|対比|模板|区分|\bvs\b/.test(pattern)) continue;
        const romaji = strip((enRaw.match(/<span class="romaji">([\s\S]*?)<\/span>/) || [])[1] || "");
        const e = strip(enRaw.replace(/<span class="romaji">[\s\S]*?<\/span>/, "")).replace(/^\d+[.．]\s*/, ""), pe = gloss(e) || e.match(/^(.+?) — (.+)$/)?.slice(1);
        rows[l.level].push({ id: l.id, slug: m[1], pattern, zh: pz ? pz[1] : "", en: pe ? pe[1] : "", romaji, lesson: l.id.replace("lesson", "") });
      }
    }
    const levels = Object.keys(rows).filter((k) => rows[k].length);
    const total = levels.reduce((a, k) => a + rows[k].length, 0);
    grammarListTotal = total;
    const table = (k) => `<div class="table-scroll"><table class="gl-table"><thead><tr><th><span class="lang-zh">语法</span><span class="lang-en">Pattern</span></th><th><span class="lang-zh">意思</span><span class="lang-en">Meaning</span></th><th><span class="lang-zh">课</span><span class="lang-en">Lesson</span></th></tr></thead><tbody>${rows[k].map((r) =>
      `<tr><td><a href="${SITE}${r.id}/#${encodeURIComponent(r.slug)}" lang="ja">${esc(r.pattern)}</a>${r.romaji ? `<span class="gl-romaji lang-en">${esc(r.romaji)}</span>` : ""}</td><td><span class="lang-zh">${esc(r.zh)}</span><span class="lang-en">${esc(r.en)}</span></td><td><a href="${SITE}${r.id}/">${r.lesson}</a></td></tr>`).join("")}</tbody></table></div>`;
    const glMeta = {
      en: { title: `Japanese Grammar List — All ${total} JLPT N5 to N1 Grammar Points`, desc: `Every Japanese grammar point from JLPT N5 to N1 on one page: ${total} patterns with romaji and meaning, by level, each linking to a full lesson with audio.`, h1: "Japanese Grammar List: JLPT N5 to N1", crumb: "Grammar list", home: "jpnotes.dev",
        lead: `All ${total} grammar points from N5 to N1. Click one for its lesson.` },
      zh: { title: `日语语法大全 — JLPT N5 到 N1 全部 ${total} 个语法点总结`, desc: `日语语法大全：JLPT N5、N4、N3、N2、N1 全部 ${total} 个语法点一页看完，按级别分组，每个语法点附意思并链接到详细讲解（接续、例句带发音、易混辨析）。`, h1: "日语语法大全：JLPT N5 到 N1", crumb: "语法大全", home: "jpnotes.dev",
        lead: `N5 到 N1 的全部 ${total} 个语法点，点语法名看讲解。` },
    };
    const renderGl = (lang, m, lv) => `<!DOCTYPE html>
<html lang="${lang.htmlLang}"${lv.htmlAttrs}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<script>${LANG_REDIRECT_JS}</script>
<title>${esc(m.title)}</title>
<meta name="description" content="${esc(m.desc)}">
<link rel="canonical" href="${lv.url}">${lv.hreflang}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(m.title)}">
<meta property="og:description" content="${esc(m.desc)}">
<meta property="og:url" content="${lv.url}">
<meta property="og:locale" content="${lang.ogLocale}">
<meta property="og:image" content="${SITE}og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify([
  { "@context": "https://schema.org", "@type": "CollectionPage", name: m.h1, description: m.desc, url: lv.url, inLanguage: lang.htmlLang,
    isPartOf: { "@type": "Course", name: "jpnotes – JLPT N5 to N1", url: SITE } },
  { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: m.home, item: SITE },
    { "@type": "ListItem", position: 2, name: m.crumb, item: lv.url }] },
]).replace(/</g, "\\u003c")}</script>
<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">
${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
${OVERVIEW_CSS}
.gl-jump { display: flex; flex-wrap: wrap; gap: .5rem 1rem; margin: 0 0 1.5rem; }
.gl-table { width: 100%; border-collapse: collapse; font-size: .92rem; margin: .5rem 0 2rem; }
.gl-table th, .gl-table td { border: 1px solid var(--border); padding: .35rem .6rem; text-align: left; vertical-align: top; }
.gl-table th { background: var(--word-bg); }
.gl-table td:first-child { width: 45%; }
.gl-table td:last-child { text-align: center; width: 3.5rem; }
.gl-table .gl-romaji { display: block; font-size: .78rem; color: var(--text-muted); }
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content">
  <nav class="breadcrumb" aria-label="breadcrumb">
    <a href="${SITE}">jpnotes.dev</a><span class="sep">›</span><span><span class="lang-zh">语法大全</span><span class="lang-en">Grammar list</span></span>
  </nav>
  <h1><span class="lang-zh">${zhOr(glMeta, "h1")}</span><span class="lang-en">${glMeta.en.h1}</span></h1>
  <p class="overview-intro"><span class="lang-zh">${glMeta.zh.lead}</span><span class="lang-en">${glMeta.en.lead}</span></p>
  <p class="gl-jump">${levels.map((k) => `<a href="#${k}">${k}（${rows[k].length}）</a>`).join("")}</p>
  ${levels.map((k) => `<h2 id="${k}">JLPT ${k} <span class="lang-zh">语法（${rows[k].length} 个）</span><span class="lang-en">grammar (${rows[k].length})</span></h2>
  <p><a href="${SITE}${k}/"><span class="lang-zh">${k} 总览</span><span class="lang-en">${k} overview</span></a> · <a href="${SITE}${k}_grammar_list/"><span class="lang-zh">${k} 语法清单（可打勾）</span><span class="lang-en">${k} checklist</span></a>${quizPages(k).length ? ` · <a href="${SITE_PATH}${k.toLowerCase()}-practice/"><span class="lang-zh">${k} 练习题</span><span class="lang-en">${k} practice</span></a>` : ""}${fs.existsSync(path.join(__dirname, "grammar", "guides", `jlpt-${k.toLowerCase()}-key-grammar.md`)) ? ` · <a href="${SITE}jlpt-${k.toLowerCase()}-key-grammar/"><span class="lang-zh">${k} 高频考点</span><span class="lang-en">${k} key grammar</span></a>` : ""}</p>
  ${table(k)}`).join("\n  ")}
  ${pageTalk("grammar")}
  ${siteFooterHtml}
</main>
${AI_SCRIPT}
</body>
</html>`;
    const zhOr = (o, k) => o.zh[k];
    for (const lang of PAGE_LANGS) writeLangPage("grammar", lang, localizePage(renderGl(lang, glMeta[lang.code], langVariant("grammar", lang)), lang, localizedPageIds));
    levelPageIds.push("grammar");
    console.log(`  Generated /grammar/ (${total} grammar points)`);
  }

  // ─── Guides hub (/guides/) ───
  // Every page in grammar/guides/ by purpose (guide-groups.js), one short row each.
  const guidePages = lessonPages.filter(l => l.level === "guides");
  if (guidePages.length > 0) {
    const esc = (t) => (t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    // One row per page: a short name and what it answers; 语法考点 = a row per level.
    const L2 = (zh, en) => `<span class="lang-zh">${esc(zh)}</span><span class="lang-en">${esc(en)}</span>`;
    const groupHtml = (g) => `<h2 id="${g.id}">${L2(g.zh, g.en)}</h2>
  <ul class="gd-list${g.levels ? " gd-lv" : ""}">${g.levels
    ? GUIDE_LEVELS.map((L) => `<li><b>${L}</b>${g.levels.map((x) => `<a href="${SITE}${x[0].replace("{l}", L.toLowerCase())}/">${L2(x[1], x[2])}</a>`).join("")}</li>`).join("")
    : g.pages.map((p) => `<li><a href="${SITE}${p[0]}/"><b>${L2(p[1], p[2])}</b><small>${L2(p[3], p[4])}</small></a></li>`).join("")}</ul>`;
    const compareGuides = guidePages.filter((l) => l.guideGroup === "compare");
    const guidesMeta = {
      en: {
        title: "Japanese Grammar Guides (は vs が, に vs で) & JLPT Exam Tips",
        desc: `Free side-by-side guides to the Japanese grammar learners mix up most (は vs が, に vs で, から vs ので …) plus a JLPT December exam guide. ${compareGuides.length} comparisons.`,
        name: "Guides", home: "jpnotes.dev",
      },
      zh: {
        title: "日语易混语法对比（は和が、に和で的区别…）& JLPT 考试指南",
        desc: `把最容易混的日语语法放在同一页对比：は和が、に和で、から和ので、ように和ために……每页有判断口诀和自测题，另附 12 月 JLPT 考前指南。共 ${compareGuides.length} 篇对比，免费。`,
        name: "专题", home: "jpnotes.dev",
      },
    };
    const renderGuides = (lang, m, lv) => `<!DOCTYPE html>
<html lang="${lang.htmlLang}"${lv.htmlAttrs}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<script>${LANG_REDIRECT_JS}</script>
<title>${esc(m.title)}</title>
<meta name="description" content="${esc(m.desc)}">
<link rel="canonical" href="${lv.url}">${lv.hreflang}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(m.title)}">
<meta property="og:description" content="${esc(m.desc)}">
<meta property="og:url" content="${lv.url}">
<meta property="og:locale" content="${lang.ogLocale}">
<meta property="og:image" content="${SITE}guides/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">
[{
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "name": "${m.title.replace(/"/g, '\\"')}",
  "description": "${m.desc.replace(/"/g, '\\"')}",
  "url": "${lv.url}",
  "inLanguage": ["${lang.htmlLang}", "ja"],
  "isPartOf": { "@type": "Course", "name": "jpnotes – JLPT N5 to N1", "url": "${SITE}" },
  "hasPart": [${guidePages.map(l => `{"@type": "Article", "name": "${l.jaTitle.replace(/"/g, '\\"')}", "url": "${SITE}${l.id}/"}`).join(",")}]
},
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "${m.home}", "item": "${SITE}" },
    { "@type": "ListItem", "position": 2, "name": "${m.name}", "item": "${lv.url}" }
  ]
}]
</script>
<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">
${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
${OVERVIEW_CSS}
.gd-on .gd-sec > h2 { display: none; }
.gd-sec[hidden] { display: none; }
#content h2[id] { scroll-margin-top: 4rem; }
.gd-list { list-style: none; margin: .4rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: .5rem; }
.gd-list li { margin: 0; }
.gd-list:not(.gd-lv) a { display: block; height: 100%; padding: .65rem .9rem; border: 1px solid var(--border); border-radius: var(--radius); color: var(--text); text-decoration: none; }
.gd-list:not(.gd-lv) a:hover { border-color: var(--ui); }
.gd-list a b { display: block; color: var(--text-strong); font-size: .98rem; line-height: 1.5; }
.gd-list a small { display: block; color: var(--text-muted); font-size: .84rem; line-height: 1.5; }
.gd-lv { display: block; }
.gd-lv li { display: flex; flex-wrap: wrap; align-items: baseline; gap: .2rem 1.2rem; padding: .5rem 0; border-bottom: 1px solid var(--border); }
.gd-lv li > b { width: 2rem; }
.gd-lv a { color: var(--link); text-decoration: none; }
.gd-lv a:hover { text-decoration: underline; }
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content">
  <nav class="breadcrumb" aria-label="breadcrumb">
    <a href="${SITE}">jpnotes.dev</a><span class="sep">›</span><span><span class="lang-zh">专题</span><span class="lang-en">Guides</span></span>
  </nav>
  <h1><span class="lang-zh">专题</span><span class="lang-en">Guides</span></h1>
  <nav class="sk-tabs" id="gd-tabs" aria-label="${lang.code === "en" ? "Guides" : "专题"}">${GUIDE_GROUPS.map((g) => `<a data-nav="tab" href="#${g.id}">${L2(g.zh, g.en)}</a>`).join("")}</nav>
  ${GUIDE_GROUPS.map((g) => `<section class="gd-sec" data-g="${g.id}">${groupHtml(g)}</section>`).join("\n  ")}
  <script>${GUIDES_TABS_JS}</script>
  ${pageTalk("guides")}
  ${siteFooterHtml}
</main>
${AI_SCRIPT}
</body>
</html>`;
    for (const lang of PAGE_LANGS) {
      writeLangPage("guides", lang, localizePage(renderGuides(lang, guidesMeta[lang.code], langVariant("guides", lang)), lang, localizedPageIds));
    }
    levelPageIds.push("guides");
    console.log(`  Generated /guides/ hub (${guidePages.length} pages)`);
  }

  // ─── About page (E-E-A-T signal: who built this and why) ───
  const aboutMdPath = path.join(__dirname, "pages/about.md");
  let aboutPageGenerated = false;
  if (fs.existsSync(aboutMdPath)) {
    // {{LESSONS}} / {{POINTS}}: the same counts the home page shows.
    const aboutMd = fs.readFileSync(aboutMdPath, "utf-8")
      .replace(/\{\{LESSONS\}\}/g, totalLessons).replace(/\{\{POINTS\}\}/g, totalPoints);
    // Process :::zh / :::en bilingual blocks (same pattern as lesson md);
    // also used for pages/changelog.md below.
    var bilingualMdHtml = async (md) => {
      let html = await marked.parse(md.replace(
        /^:::(zh|en)\s*\n([\s\S]*?)^:::\s*$/gm,
        (_, lang, content) => `<!--lang:${lang}:start-->\n${content.trim()}\n\n<!--lang:${lang}:end-->`
      ));
      html = html.replace(/<!--lang:(zh|en):start-->/g, (_, lang) =>
        lang === "zh" ? '<div class="lang-zh" lang="zh-CN">' : '<div class="lang-en" lang="en">'
      );
      html = html.replace(/<!--lang:(zh|en):end-->/g, '</div>');
      // Bilingual headings: <h2>中文||English</h2>
      return html.replace(
        /(<h[1-6][^>]*>)(.+?)\|\|(.+?)(<\/h[1-6]>)/g,
        (_, open, zh, en, close) =>
          `${open}<span class="lang-zh">${zh.trim()}</span><span class="lang-en">${en.trim()}</span>${close}`
      );
    };
    const aboutHtml = await bilingualMdHtml(aboutMd);
    const aboutMeta = {
      en: {
        title: "About jpnotes.dev — Who Makes It, Sources & License",
        desc: "Who makes jpnotes.dev, why, which references it uses, and how to report a mistake or contribute. Free JLPT N5–N1 notes and practice under CC BY-NC 4.0.",
        keywords: "about jpnotes.dev, Japanese grammar notes, JLPT self-study, open source",
        name: "About jpnotes.dev", site: "jpnotes.dev", crumb: "About",
      },
      zh: {
        title: "关于 jpnotes.dev | 作者、内容来源与开源协议",
        desc: "了解 jpnotes.dev 是谁做的、为什么做、参考了哪些资料、如何反馈错误与参与贡献。免费、开源、采用 CC BY-NC 4.0 许可的 JLPT N5–N1 语法讲解和题库，含接续规则、例句、辨析、练习题、听力与模拟考。",
        keywords: "jpnotes.dev, 关于, 作者, 日语学习, JLPT 自学, 中文母语者",
        name: "关于 jpnotes.dev", site: "jpnotes.dev", crumb: "关于本站",
      },
    };
    const aboutOgImage = `${SITE}about/og-image.png`;

    // `p` lets other markdown pages reuse this shell (changelog): html,
    // schema type, og image, breadcrumb label; nothing given = the About page.
    var renderAbout = (lang, m, lv, p = {}) => `<!DOCTYPE html>
<html lang="${lang.htmlLang}"${lv.htmlAttrs}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<script>${LANG_REDIRECT_JS}</script>
<title>${m.title}</title>
<meta name="description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta name="keywords" content="${m.keywords}">
<link rel="canonical" href="${lv.url}">${lv.hreflang}
<meta property="og:type" content="website">
<meta property="og:title" content="${m.title}">
<meta property="og:description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta property="og:url" content="${lv.url}">
<meta property="og:locale" content="${lang.ogLocale}">
<meta property="og:image" content="${p.og || aboutOgImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${m.title}">
<meta name="twitter:description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta name="twitter:image" content="${p.og || aboutOgImage}">
<script type="application/ld+json">
[{
  "@context": "https://schema.org",
  "@type": "${p.type || "AboutPage"}",
  "name": "${m.name}",
  "description": "${m.desc.replace(/"/g, '\\"')}",
  "url": "${lv.url}",
  "inLanguage": "${lang.htmlLang}",
  "isPartOf": { "@type": "WebSite", "name": "${m.site}", "url": "${SITE}" }${p.type ? "" : `,
  "mainEntity": {
    "@type": "Person",
    "name": "Ralphbupt",
    "url": "https://github.com/Ralphbupt",
    "email": "hello@jpnotes.dev",
    "sameAs": ["https://github.com/Ralphbupt"]
  }`}
},
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "${m.site}", "item": "${SITE}" },
    { "@type": "ListItem", "position": 2, "name": "${m.crumb}", "item": "${lv.url}" }
  ]
}]
</script>
<link rel="alternate" type="application/rss+xml" title="jpnotes.dev RSS" href="${SITE}feed.xml">
<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">
${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
/* Keep sidebar (pure-CSS hover); hide other JS-dependent chrome. */
#content { --col: 800px; margin: 0 auto !important; max-width: var(--col); padding: 2rem max(2rem, var(--sar)) 4rem max(2rem, var(--sal)); }
/* Sidebar open: centre in the space to its right, as on the lessons. */
@media (min-width: 769px) {
  body:not(.sidebar-collapsed) #content {
    margin-left: calc(var(--sidebar-w) + max(0px, (100vw - var(--sidebar-w) - var(--col)) / 2)) !important;
  }
}
.breadcrumb { font-size: .85rem; color: var(--text-muted); margin-bottom: 1rem; }
.breadcrumb a { color: var(--text-muted); text-decoration: none; }
.breadcrumb .sep { margin: 0 .4em; }
.about-content h1 { font-size: var(--text-2xl); margin: 0 0 1.2rem; }
.about-content h2 { font-size: var(--text-xl); margin: 2.2rem 0 .9rem; color: var(--text-strong); }
.about-content p, .about-content li { line-height: 1.85; }
.about-content ul { margin: .6rem 0 .6rem 1.4rem; }
.about-content li { margin: .3rem 0; }
.about-content blockquote { background: var(--card-bg); border-left: 3px solid var(--word-border); padding: .7rem 1.1rem; margin: 1rem 0; color: var(--text-muted); }
.about-content a { color: var(--link); text-decoration: none; }
.about-content a:hover { text-decoration: underline; }
.about-content p a, .about-content li a, .about-content td a { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .18em; text-decoration-color: color-mix(in srgb, currentColor 45%, transparent); }
.about-content p a:hover, .about-content li a:hover, .about-content td a:hover { text-decoration-color: currentColor; }
.about-content code { background: var(--code-bg); padding: .1rem .3rem; border-radius: var(--radius-sm); font-size: .9em; }
.about-content strong { color: var(--text-strong); }
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content">
  <nav class="breadcrumb" aria-label="breadcrumb">
    <a href="${SITE}">jpnotes.dev</a><span class="sep">›</span><span><span class="lang-zh">${p.crumbZh || "关于本站"}</span><span class="lang-en">${p.crumbEn || "About"}</span></span>
  </nav>
  <article class="about-content">${p.html || aboutHtml}</article>
  ${siteFooterHtml}
</main>
${AI_SCRIPT}
</body>
</html>`;
    for (const lang of PAGE_LANGS) {
      writeLangPage("about", lang, localizePage(renderAbout(lang, aboutMeta[lang.code], langVariant("about", lang)), lang, localizedPageIds));
    }
    aboutPageGenerated = true;
    console.log("  Generated dist/about/index.html");
  }

  // ─── Changelog (/changelog/, pages/changelog.md): notable updates, newest first ───
  const changelogMdPath = path.join(__dirname, "pages/changelog.md");
  let changelogGenerated = false;
  if (aboutPageGenerated && fs.existsSync(changelogMdPath)) {
    const html = await bilingualMdHtml(fs.readFileSync(changelogMdPath, "utf-8"));
    const meta = {
      en: { title: "What's New on jpnotes.dev — Changelog", desc: "Notable updates to jpnotes.dev, newest first: new lessons and grammar points, practice questions, mock tests, listening and study tools for JLPT N5–N1.",
        keywords: "jpnotes.dev changelog, what's new, JLPT practice updates", name: "What's New on jpnotes.dev", site: "jpnotes.dev", crumb: "What's New" },
      zh: { title: "更新日志 | jpnotes.dev 最近更新了什么", desc: "jpnotes.dev 的重要更新记录（最新在前）：新增的语法课与语法点、练习题、模拟考、听力和学习工具，覆盖 JLPT N5–N1。",
        keywords: "jpnotes.dev 更新日志, 最近更新, JLPT 题库更新", name: "jpnotes.dev 更新日志", site: "jpnotes.dev", crumb: "更新日志" },
    };
    for (const lang of PAGE_LANGS) {
      writeLangPage("changelog", lang, localizePage(renderAbout(lang, meta[lang.code], langVariant("changelog", lang),
        { html, type: "WebPage", og: `${SITE}og-image.png`, crumbZh: "更新日志", crumbEn: "What's New" }), lang, localizedPageIds));
    }
    changelogGenerated = true;
    console.log("  Generated dist/changelog/index.html");
  }

  // ─── Privacy policy, terms of use, contact (pages/{id}.md; 2026-11-24, AdSense
  // trust pages): the same shell as About, linked from every page's footer. ───
  const policyPages = [];
  if (aboutPageGenerated) {
    const POLICY = {
      privacy: {
        en: { title: "Privacy Policy — jpnotes.dev", desc: "What jpnotes.dev collects, why, where it is kept and how to delete it: analytics, cookies, accounts and progress sync, notes, Ask AI, feedback and advertising.", keywords: "jpnotes.dev privacy policy, cookies", name: "Privacy Policy", site: "jpnotes.dev", crumb: "Privacy" },
        zh: { title: "隐私政策 | jpnotes.dev", desc: "jpnotes.dev 收集什么、为什么收集、存在哪里、怎么删除：访问统计、Cookie、登录与同步、笔记、问 AI、反馈和广告。", keywords: "jpnotes.dev 隐私政策, Cookie", name: "隐私政策", site: "jpnotes.dev", crumb: "隐私政策" },
        crumbZh: "隐私政策", crumbEn: "Privacy",
      },
      terms: {
        en: { title: "Terms of Use — jpnotes.dev", desc: "The terms for using jpnotes.dev: the CC BY-NC content licence, accuracy, accounts and public posts, and the service as is.", keywords: "jpnotes.dev terms of use", name: "Terms of Use", site: "jpnotes.dev", crumb: "Terms" },
        zh: { title: "使用条款 | jpnotes.dev", desc: "使用 jpnotes.dev 的条款：CC BY-NC 内容授权、内容准确性、账号与公开内容的规则、服务说明。", keywords: "jpnotes.dev 使用条款", name: "使用条款", site: "jpnotes.dev", crumb: "使用条款" },
        crumbZh: "使用条款", crumbEn: "Terms",
      },
      pricing: {
        en: { title: "Pricing — jpnotes.dev (free, plus AI speaking practice plans)", desc: "Everything on jpnotes.dev is free. The one paid feature is jpnotes Speaking, AI Japanese speaking practice: plans, prices, AI models used and payment.", keywords: "jpnotes.dev pricing, AI Japanese speaking practice price", name: "Pricing", site: "jpnotes.dev", crumb: "Pricing" },
        zh: { title: "价格 | jpnotes.dev（免费 + AI 口语陪练套餐）", desc: "jpnotes.dev 的内容全部免费，唯一收费的是 AI 口语陪练 jpnotes Speaking：套餐、价格、用到的 AI 模型和付款方式。", keywords: "jpnotes.dev 价格, AI 日语口语陪练 价格", name: "价格", site: "jpnotes.dev", crumb: "价格" },
        crumbZh: "价格", crumbEn: "Pricing",
      },
      refund: {
        en: { title: "Refund Policy — jpnotes.dev", desc: "14-day money-back guarantee on jpnotes Speaking subscriptions and minute packs, how to cancel, and how to ask for a refund.", keywords: "jpnotes.dev refund policy", name: "Refund Policy", site: "jpnotes.dev", crumb: "Refunds" },
        zh: { title: "退款政策 | jpnotes.dev", desc: "jpnotes Speaking 订阅和分钟包的 14 天无理由退款、取消订阅和申请退款的方法。", keywords: "jpnotes.dev 退款政策", name: "退款政策", site: "jpnotes.dev", crumb: "退款政策" },
        crumbZh: "退款政策", crumbEn: "Refunds",
      },
      "acceptable-use": {
        en: { title: "Acceptable Use Policy — jpnotes.dev", desc: "What the AI features of jpnotes.dev (AI speaking practice, Ask AI) and public posts may not be used for, how they are moderated, and how to report misuse.", keywords: "jpnotes.dev acceptable use policy", name: "Acceptable Use Policy", site: "jpnotes.dev", crumb: "Acceptable use" },
        zh: { title: "可接受使用政策 | jpnotes.dev", desc: "jpnotes.dev 的 AI 功能（AI 口语陪练、问 AI）和公开的帖子、评论不能用来做什么、怎么审核、如何举报。", keywords: "jpnotes.dev 可接受使用政策", name: "可接受使用政策", site: "jpnotes.dev", crumb: "可接受使用政策" },
        crumbZh: "可接受使用政策", crumbEn: "Acceptable use",
      },
      contact: {
        en: { title: "Contact jpnotes.dev", desc: "How to reach jpnotes.dev: email hello@jpnotes.dev, the feedback box on every page, or GitHub issues for mistakes in the lessons.", keywords: "contact jpnotes.dev", name: "Contact", site: "jpnotes.dev", crumb: "Contact" },
        zh: { title: "联系我们 | jpnotes.dev", desc: "联系 jpnotes.dev：邮件 hello@jpnotes.dev、每页底部的反馈框，或在 GitHub 提交错误。", keywords: "jpnotes.dev 联系方式", name: "联系我们", site: "jpnotes.dev", crumb: "联系我们" },
        crumbZh: "联系我们", crumbEn: "Contact",
      },
      // What a teacher or librarian wants to know before listing the site (2026-12-21); outreach mails link to it.
      "for-educators": {
        en: { title: "For Teachers & Librarians: Free JLPT Practice | jpnotes.dev", desc: "Free Japanese study site for JLPT N5–N1, no sign-up: what students get, how the content is made, the licence, and a description to copy into your guide.", keywords: "free JLPT resources for teachers, Japanese library guide, Japanese learning resources", name: "For Teachers and Librarians", site: "jpnotes.dev", crumb: "For teachers" },
        zh: { title: "给老师和图书馆员 | jpnotes.dev 免费 JLPT 练习", desc: "免费、不用注册的 JLPT N5–N1 日语学习网站：学生能用到什么、内容怎么来的、授权方式，以及可以直接复制到资源列表的介绍。", keywords: "日语教学资源, JLPT 免费练习, 图书馆 日语资源", name: "给老师和图书馆员", site: "jpnotes.dev", crumb: "给老师" },
        crumbZh: "给老师和图书馆员", crumbEn: "For teachers",
      },
    };
    for (const [id, pm] of Object.entries(POLICY)) {
      const md = path.join(__dirname, "pages", `${id}.md`);
      if (!fs.existsSync(md)) continue;
      const html = await bilingualMdHtml(fs.readFileSync(md, "utf-8"));
      for (const lang of PAGE_LANGS) {
        writeLangPage(id, lang, localizePage(renderAbout(lang, pm[lang.code], langVariant(id, lang),
          { html, type: id === "contact" ? "ContactPage" : "WebPage", og: `${SITE}og-image.png`, crumbZh: pm.crumbZh, crumbEn: pm.crumbEn }), lang, localizedPageIds));
      }
      policyPages.push(id);
      console.log(`  Generated dist/${id}/index.html`);
    }
  }

  // ─── Practice question pages (build-quiz.js → dist/quiz/*.json, site/quiz.js) ───
  const quizBundles = await buildQuiz(async (text) => fixReadings(await furiganaText(kuro, text)));
  {
    const homePath = path.join(__dirname, "dist", "index.html");
    fs.writeFileSync(homePath, fs.readFileSync(homePath, "utf-8").replace(HOME_TRY_SLOT, () => homeTryHtml(quizBundles)), "utf-8");
    // Exam-guide pages (/jlpt…/): the same card before the article's second
    // section, shown only to the `new` arm of A/B tryq (ab.js calls jpTryShow)
    // and only to readers without practice history. GA 11-16 → 12-11: 1,424 new
    // readers landed on these pages and 7% of them answered a question.
    let n = 0;
    for (const g of lessonPages.filter((l) => l.level === "guides" && /^jlpt(-|$)/.test(l.id))) {
      const lvAttr = (/^jlpt-(n[1-5])-/.exec(g.id) || [])[1];
      for (const lang of PAGE_LANGS) {
        const f = path.join(__dirname, "dist", lang.dir, g.id, "index.html");
        if (!fs.existsSync(f)) continue;
        const html = fs.readFileSync(f, "utf-8"), a = html.indexOf("<article");
        const h2 = a < 0 ? -1 : html.indexOf("<h2", html.indexOf("<h2", a) + 3);
        if (h2 < 0 || html.includes('id="home-try"')) continue;
        const attrs = ` data-ab="tryq" data-where="${g.id}" data-base="${SITE_PATH}${lang.dir}"${lvAttr ? ` data-lv="${lvAttr.toUpperCase()}"` : ""}`;
        fs.writeFileSync(f, html.slice(0, h2) + homeTryHtml(quizBundles, attrs) + html.slice(h2), "utf-8");
        n++;
      }
    }
    console.log(`  Try-one card (A/B tryq) on ${n} exam-guide pages.`);
  }
  // Reading passages' read-aloud audio goes in the same request list as the examples.
  {
    const reqPath = path.join(__dirname, "dist", ".audio-requests.json");
    const reqs = JSON.parse(fs.readFileSync(reqPath, "utf-8"));
    fs.writeFileSync(reqPath, JSON.stringify(reqs.concat(QUIZ_AUDIO_REQUESTS)), "utf-8");
    console.log(`  Requested audio for ${QUIZ_AUDIO_REQUESTS.length} reading passages and question sentences.`);
  }
  // Levels whose practice has listening (choukai) questions.
  const ckLevels = Object.keys(quizBundles).filter((l) => Object.values(quizBundles[l].practice.types).some((t) => t.g === "choukai"));
  // Listening pictures (tools/choukai-images.py): the ones the questions use. Their
  // mp3s are in audio/choukai/, which CI copies with the rest of audio/.
  {
    const files = new Set();
    for (const { practice, mocks } of Object.values(quizBundles)) for (const q of [...practice.questions, ...mocks.flatMap((m) => m.test.questions)]) {
      if (q.pic) for (const f of q.pic.opts || [q.pic.scene]) files.add(f);
    }
    const out = path.join(__dirname, "dist", "images", "choukai");
    fs.mkdirSync(out, { recursive: true });
    for (const f of files) fs.copyFileSync(path.join(QUIZ_CK_IMG_DIR, f), path.join(out, f));
    if (files.size) console.log(`  Copied ${files.size} listening pictures.`);
  }
  const partSrc = {};   // { N2: { moji | bunpou | dokkai | choukai: { en, zh } } }: the data file of one part of a level (错题本 loads only those it needs)
  const quizPageIds = [], newsDate = {};   // newsDate: date of the newest story on a 新闻 page
  // Grammar audio pages (see "Grammar audio" in the level loop): the list is in the
  // HTML (readable without JS, and by search engines); each line carries data-l,
  // its index in the track's timing, which is the same order for both languages.
  const GA_JS = fs.readFileSync(path.join(__dirname, "site", "grammar-audio.js"), "utf-8");
  const GA_JS_HASH = require("crypto").createHash("md5").update(GA_JS).digest("hex").slice(0, 8);
  // Tap-a-word on the audio pages' example sentences (site/word-tip.js, the
  // practice pages' 生词本 card): each example gets its [surface, lemma] pairs
  // (`wsp`, build-words.js), and the page a small dictionary per language
  // (lemma → [reading, meaning] or → "部屋" alias), fetched on the first tap.
  // `extra` = { lemma: { r, zh, en } } that win (a vocabulary list's own words).
  const WORDS_LIB = require("./build-words.js");
  const WT_JS = WORD_STATE_JS + fs.readFileSync(path.join(__dirname, "site", "word-tip.js"), "utf-8");
  const WT_JS_HASH = require("crypto").createHash("md5").update(WT_JS).digest("hex").slice(0, 8);
  fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "dist", "word-tip.js"), WT_JS, "utf-8");
  // Word clips by word, for the speaker beside a word anywhere on the site (settings-modal.js):
  // dist/quiz/wa/<first character's code % 32>.json = { "word|reading": clip id, "": clips' folder }.
  {
    const waDir = path.join(__dirname, "questions", "word-list", "audio"), shards = Array.from({ length: 32 }, () => ({ "": `${AUDIO_BASE}/words/` }));
    let waN = 0;
    for (const f of fs.existsSync(waDir) ? fs.readdirSync(waDir).filter((f) => /^n[1-5]\.json$/.test(f)).sort().reverse() : []) {
      for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(waDir, f), "utf-8")))) {
        const key = k.replace(/[〜～]/g, "");
        if (v[0] && key.length > 1 && !shards[key.codePointAt(0) % 32][key]) { shards[key.codePointAt(0) % 32][key] = v[0]; waN++; }
      }
    }
    fs.mkdirSync(path.join(__dirname, "dist", "quiz", "wa"), { recursive: true });
    shards.forEach((d, i) => fs.writeFileSync(path.join(__dirname, "dist", "quiz", "wa", `${i}.json`), JSON.stringify(d), "utf-8"));
    console.log(`  Generated dist/quiz/wa/ (${waN} word clips in 32 files)`);
  }
  // The home panel's daily slip (site/home-dash.js): questions/slips/slips.json → dist/quiz/slips.json,
  // rows [id, kind, ja, reading, zh, en, note zh, note en]. Ids are kept in readers' browsers: never reuse one.
  {
    const slips = JSON.parse(fs.readFileSync(path.join(__dirname, "questions", "slips", "slips.json"), "utf-8")), ids = new Set();
    for (const x of slips) {
      if (!/^[pykh]\d{3}$/.test(x.id) || ids.has(x.id)) throw new Error(`slips.json: bad or repeated id ${x.id}`);
      if (!["kotowaza", "yoji", "kanyou", "hitokoto"].includes(x.k) || !x.ja || !x.zh || !x.en || !/^[ぁ-んァ-ヶー、]+$/.test(x.r || "") || (x.note && !(x.note.zh && x.note.en))) throw new Error(`slips.json: ${x.id} is incomplete`);
      ids.add(x.id);
    }
    fs.writeFileSync(path.join(__dirname, "dist", "quiz", "slips.json"), JSON.stringify(slips.map((x) => [x.id, x.k, x.ja, x.r, x.zh, x.en].concat(x.note ? [x.note.zh, x.note.en] : []))), "utf-8");
    console.log(`  Generated dist/quiz/slips.json (${slips.length} slips)`);
  }
  const pageWords = async (page, items, extra = {}) => {
    await WORDS_LIB.init();
    const key = `page:${page}`, plainJa = (h) => h.replace(/<rt>.*?<\/rt>|<rp>.*?<\/rp>/g, "").replace(/<[^>]+>/g, "");
    for (const it of items) for (const e of it.ex || []) {
      const t = plainJa(e.ja);
      WORDS_LIB.wordsOf(key, [t]);
      const sp = WORDS_LIB.spansOf(t);
      if (sp.length) e.wsp = sp;
    }
    const d = WORDS_LIB.dictionary(key), src = {};
    for (const code of ["zh", "en"]) {
      const out = {};
      for (const [k, v] of Object.entries(d)) out[k] = typeof v === "string" ? v : extra[k] ? [extra[k].r, extra[k][code]].concat(ORIG(k, code)) : v[1] ? [v[0], v[1][code]].concat(v[2] ? [v[2][code]] : []) : [v[0]];
      const file = `w-${page}.${code}.json`;
      fs.mkdirSync(path.join(__dirname, "dist", "quiz"), { recursive: true });
      fs.writeFileSync(path.join(__dirname, "dist", "quiz", file), JSON.stringify(out));
      src[code] = `${SITE_PATH}quiz/${file}?v=${require("crypto").createHash("md5").update(JSON.stringify(out)).digest("hex").slice(0, 8)}`;
    }
    return src;
  };
  const VL_JS = WORD_STATE_JS + fs.readFileSync(path.join(__dirname, "site", "vocab-list.js"), "utf-8");
  const VL_JS_HASH = require("crypto").createHash("md5").update(VL_JS).digest("hex").slice(0, 8);
  fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "dist", "vocab-list.js"), VL_JS, "utf-8");
  const WL_JS = TODAY_JS_SRC + fs.readFileSync(path.join(__dirname, "site", "word-list.js"), "utf-8");
  const WL_JS_HASH = require("crypto").createHash("md5").update(WL_JS).digest("hex").slice(0, 8);
  fs.writeFileSync(path.join(__dirname, "dist", "word-list.js"), WL_JS, "utf-8");
  fs.writeFileSync(path.join(__dirname, "dist", "plan.js"), PLAN_JS_SRC, "utf-8");
  const WR_JS = fs.readFileSync(path.join(__dirname, "site", "writing.js"), "utf-8");
  const WR_JS_HASH = require("crypto").createHash("md5").update(WR_JS).digest("hex").slice(0, 8);
  fs.writeFileSync(path.join(__dirname, "dist", "writing.js"), WR_JS, "utf-8");
  const gaEsc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  // `o` (vocabulary list pages): group(it) → { id, label, sub } instead of lessons,
  // itemHead(it, g) for the item's first line, tocLabel / groupMode / note texts.
  const grammarAudioBody = (ga, code, page, o = {}) => {
    const zh = code === "zh", t = (a, b) => (zh ? a : b), tr = ga.tracks[code];
    // Grouped by lesson, with a row of lesson chips on top (tap = jump there and play).
    const lessonTitle = (id) => {
      for (const lvl of ["N5", "N4", "N3", "N2", "N1"]) {
        const dir = path.join(__dirname, "grammar", lvl), f = fs.existsSync(dir) && fs.readdirSync(dir).find((x) => x.startsWith(id + "_"));
        if (!f) continue;
        const h = fs.readFileSync(path.join(dir, f), "utf-8").split("\n")[0].replace(/^#\s*Lesson\s*\d+\s*[–-]\s*/, "").split("||");
        return (zh ? h[0] : h[1] || h[0]).split(/\s+—\s+/)[0].trim();
      }
      return "";
    };
    // Per point: pattern (+ N2 exam years), connection, meaning, the examples read
    // in the track (`read`, each with its translation as a line of its own), a
    // confusables line, and the lesson's other examples folded (own lesson mp3s).
    // Line order = the track's: g, m, then e, t per read example.
    let l = 0, lastLesson = "", no = 0;
    const toc = [];
    const exHtml = (e, ja, tr) => `<div class="ga-ex"><p${ja}><span lang="ja"${e.wsp ? ` data-wsp="${gaEsc(JSON.stringify(e.wsp))}"` : ""}>${e.ja}</span></p><p class="ga-tr"${tr}>${gaEsc(e[code])}</p></div>`;
    const rows = ga.items.map((it) => {
      const g = l++, m = l++;
      let head = "";
      if (it.lesson !== lastLesson) {
        lastLesson = it.lesson;
        const gr = o.group ? o.group(it) : null;
        const num = +it.lesson.replace(/\D/g, ""), title = gr ? gr.sub : lessonTitle(it.lesson);
        toc.push(`<a href="#ga-${it.lesson}" data-go="${g}">${gr ? gr.chip : num}</a>`);
        head = `<h2 class="ga-lh" id="ga-${it.lesson}" data-go="${g}">${gr ? gr.label : t(`第 ${num} 课`, `Lesson ${num}`)}<small>${gaEsc(title)}</small><span class="ga-pl" data-go="${g}" data-lesson="1">▶ ${gr ? t("播放本组", "Play group") : t("播放本课", "Play lesson")}</span></h2>`;
      }
      const more = it.ex.slice(it.read), vs = it.vs ? it.vs[code] : "", exam = it.exam || [];
      // Every level the point was tested at (the page's own first), the first
      // level's sittings written out (a tooltip is invisible on phones), and a
      // link to that level's past-test list. N4 / N5: "of the 7 tests we have".
      const all = it.examAll || (exam.length ? [{ lv: it.examLv || "", years: exam }] : []);
      const short = (lv) => (EXAM_TOTAL[lv] < 30 ? t(`（${EXAM_TOTAL[lv]} 场中）`, ` (of ${EXAM_TOTAL[lv]})`) : "");
      const ys = (y) => y.map((x) => (zh ? `${x.slice(0, 4)}.${+x.slice(5)}` : `${+x.slice(5) === 7 ? "Jul" : "Dec"} ${x.slice(0, 4)}`)).join(zh ? "、" : ", ");
      const examTag = all.length ? `<a class="ga-exam" href="${SITE_PATH}${zh ? "zh/" : ""}jlpt-${all[0].lv.toLowerCase()}-past-exam-grammar/" title="${gaEsc(all.map((x) => `${x.lv}: ${ys(x.years)}`).join(" / "))}">` +
        all.map((x, k) => k === 0 ? t(`${x.lv} 真题考过 ${x.years.length} 次${short(x.lv)}`, `On the real ${x.lv} test ${x.years.length}×${short(x.lv)}`) : t(`${x.lv} ${x.years.length} 次`, `${x.lv} ${x.years.length}×`)).join(" · ") +
        `</a><span class="ga-exam-y">${ys(all[0].years)}</span>` : "";
      return head + `<section class="ga-it"${o.itemAttr ? o.itemAttr(it) : ""}>` + (o.itemHead ? o.itemHead(it, g, ++no) : `<p class="ga-hd"><span class="ga-no">${++no}</span><span class="ga-ln ga-g" data-l="${g}" lang="ja">${gaEsc(it.term.replace(/^〜/, ""))}</span>${examTag}<a class="ga-ls" href="${SITE_PATH}${it.lesson}/">${t("讲解", "Lesson")} →</a></p>`) +
        (it.form && it.form[code] && it.form[code].length ? `<p class="ga-form">${it.form[code].map((f) => `<code>${gaEsc(f)}</code>`).join("")}</p>` : "") +
        // it.meanJa: a Japanese explanation with furigana (questions/grammar-audio/src/ja.json),
        // shown instead of the meaning when the reader picks 日本語 (#ga.ga-ja); not read aloud.
        `<p class="ga-ln ga-m${it.meanJa ? " ga-hasja" : ""}" data-l="${m}"><span class="ga-mn">${gaEsc(it.mean[code])}</span>${it.meanJa ? `<span class="ga-mj" lang="ja">${it.meanJa}</span>` : ""}</p>` +
        it.ex.slice(0, it.read).map((e) => { const a = l++, b = l++; return exHtml(e, ` class="ga-ln" data-l="${a}"`, ` data-l="${b}" data-k="t"`).replace('class="ga-tr" data-l', 'class="ga-tr ga-ln" data-l'); }).join("") +
        (vs ? `<p class="ga-vs"><span>${t("易混", "Don't confuse")}</span>${gaEsc(vs)}</p>` : "") +
        (more.length ? `<details class="ga-more"><summary>${t(`更多例句（${more.length}）`, `More examples (${more.length})`)}</summary>` +
          more.map((e) => exHtml(e, e.audio && fs.existsSync(path.join(__dirname, "audio", e.audio)) ? ` data-mp3="${AUDIO_BASE}/${e.audio}"` : "", "")).join("") + `</details>` : "") +
        `</section>`;
    });
    if (l !== tr.lines.length) throw new Error(`grammar audio ${page}: ${l} lines on the page, ${tr.lines.length} in the ${code} track — rerun tools/grammar-audio.py`);
    return `<style>
.ga-set{margin:.6rem 0 0;border:1px solid var(--border,#ccc);border-radius:9px;padding:.15rem .7rem}.ga-set>summary{cursor:pointer;font-size:.85rem;color:var(--text-muted);padding:.4rem 0}.ga-set[open]{padding-bottom:.6rem}.ga-groups select{font:inherit;font-size:.9rem;padding:.3rem .5rem;border:1px solid var(--border,#ccc);border-radius:8px;background:var(--card-bg);color:var(--text)}.ga-groups [data-gtog]{margin-left:auto}@media(max-width:600px){.ga-lg{display:none}#ga-ctl .ga-groups button{flex:none}#ga-ctl .ga-groups{flex-wrap:nowrap;margin-top:.8rem}#ga-ctl .ga-groups button,.ga-groups select{padding:.3rem .5rem;font-size:.85rem;white-space:nowrap}}
#ga-ctl{padding:.2rem 0 .6rem;border-bottom:1px solid var(--border,#ddd);margin-bottom:.4rem}
#ga-bar{position:fixed;left:0;right:0;bottom:0;z-index:60;background:var(--bg);border-top:1px solid var(--border,#ddd);box-shadow:0 -4px 16px rgba(0,0,0,.06);padding:.5rem max(calc(1rem + var(--sar)),calc((100vw - 760px) / 2)) calc(.5rem + var(--sab)) max(calc(1rem + var(--sal)),calc((100vw - 760px) / 2))}
#ga{padding-bottom:5rem}.site-footer{padding-bottom:calc(4.5rem + var(--sab))}.ga-it,.ga-lh{scroll-margin-top:4rem}
.ga-row{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}.ga-row+.ga-row{margin-top:.45rem}
#ga-play{width:2.6rem;height:2.2rem;border-radius:8px;border:0;background:var(--ui);color:var(--ui-on);font-size:1rem;cursor:pointer}
#ga-play::before{content:"▶"}#ga-play.on::before{content:"❚❚"}
#ga-seek{flex:1;min-width:5rem;accent-color:var(--ui)}#ga-time{font-size:.8rem;color:var(--text-muted);font-variant-numeric:tabular-nums}
.ga-row button,.ga-row select{font:inherit;font-size:.82rem;padding:.25rem .6rem;border-radius:7px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit;cursor:pointer}
.ga-row button[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.ga-it{background:var(--surface-2,transparent);border:1px solid var(--border,#e5e5e5);border-radius:12px;padding:.8rem 1rem;margin:.6rem 0}
.ga-hd{display:flex;align-items:baseline;gap:.6rem;flex-wrap:wrap;margin:0}
.ga-no{color:var(--text-muted);font-size:.8rem}
.ga-ln{cursor:pointer;border-radius:6px;padding:.1rem .3rem;margin-left:-.3rem;margin-right:-.3rem}
.ga-ln:hover{background:var(--ui-soft)}.ga-ln.ga-cur{background:var(--chip-bg,#fff3c4);box-shadow:inset 3px 0 0 var(--ui)}
.ga-g{font-size:1.35rem;font-weight:700}.ga-ls{margin-left:auto;font-size:.8rem;white-space:nowrap}
.ga-groups{align-items:center}.ga-groups .ga-gl{font-size:.85rem;color:var(--text-muted)}.ga-groups button.on{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.ga-groups .ga-gplay{font-weight:600}
.ga-only #ga h2.ga-lh,.ga-only #ga-ctl .ga-toc,.ga-only #ga-ctl .ga-groups,.ga-only .quiz-head .quiz-nav,.ga-only .gh-sub,.ga-only [data-ga-mode=lesson]{display:none}
.ga-one{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.4rem 1.2rem;margin:.7rem 0;font-size:.95rem}.ga-one a{color:var(--link);text-decoration:none;padding:.3rem 0}.ga-one a:hover{text-decoration:underline}
#ga.ga-grouped h2.ga-lh,#ga-ctl.ga-grouped .ga-toc{display:none}#ga .ga-it[hidden]{display:none}
.ga-exam{font-size:.72rem;border-radius:10px;padding:.05rem .5rem;background:var(--accent);color:#fff;white-space:nowrap;text-decoration:none;max-width:100%}@media (max-width:480px){.ga-exam{white-space:normal}}.ga-exam:hover{color:#fff;opacity:.88}.ga-exam-y{font-size:.72rem;color:var(--text-muted)}
.ga-form{display:flex;flex-wrap:wrap;gap:.35rem;margin:.35rem 0 .1rem}.ga-form code{font:inherit;font-size:.85rem;background:var(--chip-bg);border-radius:6px;padding:.05rem .5rem}
.ga-m{margin:.4rem 0 .2rem}.ga-mj{display:none}#ga.ga-ja .ga-hasja .ga-mj{display:inline}#ga.ga-ja .ga-hasja .ga-mn{display:none}.ga-mj rt{font-size:.6em}
.ga-ex{margin:.55rem 0 0;padding-left:.6rem;border-left:3px solid var(--border,#ddd)}.ga-ex p{margin:0}
.ga-ex span[lang]{font-size:1.08rem}#ga b.cl{color:var(--accent);font-weight:700}
.ga-tr{font-size:.88rem;color:var(--text-muted)}
.ga-vs{font-size:.86rem;background:var(--chip-bg);border-radius:8px;padding:.4rem .6rem;margin:.7rem 0 0}.ga-vs span{color:var(--text-muted);margin-right:.5rem}
.ga-toc{display:flex;flex-wrap:wrap;gap:.3rem;margin:.45rem 0 0;font-size:.8rem;align-items:center}.ga-toc>span{color:var(--text-muted);margin-right:.2rem}
.ga-toc a{padding:.05rem .45rem;border:1px solid var(--border,#ccc);border-radius:6px;text-decoration:none;color:var(--ui)}.ga-toc a.on{background:var(--ui);color:var(--ui-on)}
.ga-lh{display:flex;align-items:baseline;gap:.6rem;font-size:1.1rem;margin:1.6rem 0 .3rem;scroll-margin-top:10rem}.ga-lh small{font-weight:400;color:var(--text-muted);font-size:.88rem}
.ga-pl{margin-left:auto;font-size:.8rem;font-weight:400;color:var(--ui);cursor:pointer;border:1px solid var(--border,#ccc);border-radius:14px;padding:.05rem .7rem;white-space:nowrap}
.ga-more{margin-top:.5rem}.ga-more summary{font-size:.82rem;color:var(--text-muted);cursor:pointer}
.ga-more .ga-ex{border-color:transparent}.ga-more p[data-mp3]{cursor:pointer;border-radius:6px}.ga-more p[data-mp3]:hover{background:var(--ui-soft)}.ga-more p.ga-cur{background:var(--chip-bg,#fff3c4)}
#ga.ga-notr .ga-tr[data-k]{opacity:.55}
#ga.ga-hidden .ga-m,#ga.ga-hidden .ga-tr{filter:blur(5px)}#ga.ga-hidden .ga-m:hover,#ga.ga-hidden .ga-tr:hover{filter:none}
.ga-note{color:var(--text-muted);font-size:.82rem;margin-top:1.2rem}
</style>
${(() => {
  const modes = `<button type="button" data-ga-mode="all" aria-pressed="true">${t("整体连播", "Play all")}</button><button type="button" data-ga-mode="one" aria-pressed="false">${t("一句一停", "One line")}</button><button type="button" data-ga-mode="loop" aria-pressed="false">${t("单句循环", "Loop line")}</button><button type="button" data-ga-mode="lesson" aria-pressed="false">${o.groupMode || t("本课连播", "This lesson")}</button>`;
  const trs = `<button type="button" id="ga-trs" aria-pressed="true">${t("念翻译", "Read translations")}</button>`, hide = `<button type="button" id="ga-hide" aria-pressed="false">${t("遮住意思", "Hide meanings")}</button>`;
  const tocNav = `<nav class="ga-toc" aria-label="${t("按课跳转", "Jump to a lesson")}"${o.settings ? " hidden" : ""}><span>${o.tocLabel || t("课：", "Lesson:")}</span>${toc.join("")}</nav>`;
  // A page with more controls (vocabulary list) keeps its own on top and folds the reading settings away
  if (o.settings) return `<div id="ga-ctl">${o.ctlExtra || ""}${o.settings({ modes, trs, hide })}${tocNav}</div>`;
  // Grammar audio (not the vocabulary list): what is read — everything, only the
  // Japanese (pattern + examples, no meaning / translation), or only the examples
  // (translations still follow 念翻译). site/grammar-audio.js data-ga-say.
  const say = o.itemHead ? "" : `<div class="ga-row ga-say" role="group" aria-label="${t("朗读内容", "What to read")}"><button type="button" data-ga-say="all" aria-pressed="true">${t("全部朗读", "Read everything")}</button><button type="button" data-ga-say="ja" aria-pressed="false">${t("只读日语", "Japanese only")}</button><button type="button" data-ga-say="ex" aria-pressed="false">${t("只读例句", "Examples only")}</button></div>`;
  // Ten points at a time (site/grammar-audio.js fills it): group chips, play
  // this group, next group, and back to the lesson view.
  const groups = o.itemHead ? "" : `<div class="ga-row ga-groups" id="ga-groups" data-zh="${zh ? 1 : 0}"></div>`;
  // 意思：中文 / 日本語 (English / 日本語): which meaning line shows. Text only — the
  // track still reads the page's language. Kept in localStorage ga_mja.
  const mja = ga.items.some((it) => it.meanJa) ? `<span class="ga-row ga-mjrow" role="group" aria-label="${t("意思用哪种语言", "Meaning in")}" style="display:inline-flex;margin-left:.2rem"><span class="sub" style="font-size:.82rem;color:var(--text-muted)">${t("意思：", "Meaning:")}</span><button type="button" data-ga-mja="0" aria-pressed="true">${t("中文", "English")}</button><button type="button" data-ga-mja="1" aria-pressed="false">日本語</button></span>
<script>(function(){var g=document.getElementById('ga'),on=false;try{on=localStorage.getItem('ga_mja')==='1'}catch(e){}
function set(v,user){on=v;var el=document.getElementById('ga');if(el)el.classList.toggle('ga-ja',v);document.querySelectorAll('[data-ga-mja]').forEach(function(b){b.setAttribute('aria-pressed',String((b.getAttribute('data-ga-mja')==='1')===v))});if(user){try{localStorage.setItem('ga_mja',v?'1':'0')}catch(e){}if(window.gaEvent)window.gaEvent('grammar_audio_ja',{on:v?1:0})}}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-ga-mja]');if(b)set(b.getAttribute('data-ga-mja')==='1',true)});
document.addEventListener('DOMContentLoaded',function(){set(on,false)});if(document.readyState!=='loading')set(on,false);})();</script>` : "";
  return `<div id="ga-ctl">${groups}${tocNav}<details class="ga-set"><summary>${t("⚙ 朗读与显示", "⚙ Playback & display")}</summary><div class="ga-row">${modes}</div>\n${say}<div class="ga-row">${trs}${hide}${mja}</div></details>${o.ctlExtra || ""}</div>`;
})()}
<div id="ga-bar"><div class="ga-row"><button type="button" id="ga-play" aria-label="${t("播放", "Play")}" data-play="${t("播放", "Play")}" data-pause="${t("暂停", "Pause")}"></button>
<input id="ga-seek" type="range" min="0" max="1000" value="0" aria-label="${t("进度", "Position")}"><span id="ga-time">0:00 / ${Math.floor(tr.duration / 60)}:${String(Math.floor(tr.duration % 60)).padStart(2, "0")}</span>
<select id="ga-rate" aria-label="${t("语速", "Speed")}"><option value="0.8">0.8×</option><option value="1" selected>1×</option><option value="1.2">1.2×</option><option value="1.5">1.5×</option></select></div></div>
<audio id="ga-a" preload="none" src="${AUDIO_BASE}/${tr.src}"></audio>
<div id="ga" data-page="${page}" data-dur="${tr.duration}">${rows.join("\n")}</div>
<p class="ga-note">${o.note || t("点任意一行从那里开始听。空格键播放 / 暂停，← → 上一句 / 下一句。「念翻译」关掉后只听日语。朗读：Gemini TTS；「更多例句」是课程里的发音。", "Tap any line to start there. Space plays / pauses, ← → go to the previous / next line. Turn off “Read translations” to hear only the Japanese. Voices: Gemini TTS; “More examples” use the lessons’ audio.")}</p>${o.extra || ""}
<script type="application/json" id="ga-t">${JSON.stringify(tr.lines.map((x) => [x[1], x[2], x[0]]))}</script>
<script src="${SITE_PATH}grammar-audio.js?v=${GA_JS_HASH}" defer></script>` +
      (ga.words ? `<div id="wt" hidden data-src="${ga.words[code]}" data-en="${zh ? 0 : 1}" data-lv="${gaEsc(page.split("-")[0])}"></div><script src="${SITE_PATH}word-tip.js?v=${WT_JS_HASH}" defer></script>` : "");
  };
  fs.writeFileSync(path.join(__dirname, "dist", "grammar-audio.js"), GA_JS, "utf-8");
  fs.mkdirSync(path.join(__dirname, "dist", "quiz"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "dist", "quiz.js"), QUIZ_JS_SRC, "utf-8");
  fs.writeFileSync(path.join(__dirname, "dist", "sync.js"), SYNC_JS_SRC, "utf-8");
  fs.writeFileSync(path.join(__dirname, "dist", "feedback.js"), FEEDBACK_JS_SRC, "utf-8");
  // Each data file gets a content-hash ?v= (the service worker caches it for good).
  const writeQuizData = (name, obj) => {
    const json = JSON.stringify(obj);
    fs.writeFileSync(path.join(__dirname, "dist", "quiz", name), json, "utf-8");
    return `${SITE_PATH}quiz/${name}?v=${require("crypto").createHash("md5").update(json).digest("hex").slice(0, 8)}`;
  };
  // Every question by level and part, the mock tests, and the revision of the questions that were changed (rev, when it
  // isn't 1: a miss from before the change is off the list): what site/today.js and /progress/ count by.
  const pgSrc = writeQuizData("progress-index.json", Object.fromEntries(Object.entries(quizBundles).map(([L, b]) => {
    const q = {}, rev = {};
    for (const x of b.practice.questions) if (!x.pre) {   // 预习 questions count on the level they belong to
      (q[b.practice.types[x.type].g] = q[b.practice.types[x.type].g] || []).push(x.id);
      if ((x.rev || 1) > 1) rev[x.id] = x.rev;
    }
    return [L, { q, rev, m: b.mocks.map((m) => m.test.id) }];
  })));
  // One copy per page language: every { zh, en } text pair keeps only that
  // language (a page shows one language, data-force-lang), so /n3-practice/
  // doesn't download the Chinese explanations too. Ids and shape are unchanged.
  const langOnly = (o, code) => {
    if (Array.isArray(o)) return o.map((x) => langOnly(x, code));
    if (!o || typeof o !== "object") return o;
    const pair = "zh" in o && "en" in o, out = {};
    for (const [k, v] of Object.entries(o)) if (!(pair && k !== code && PAGE_LANGS.some((l) => l.code === k))) out[k] = langOnly(v, code);
    return out;
  };
  // name "n3.json" → { en: "/quiz/n3.en.json?v=…", zh: "/quiz/n3.zh.json?v=…" }
  const writeQuizDataByLang = (name, obj) => Object.fromEntries(PAGE_LANGS.map((l) => [l.code, writeQuizData(name.replace(/\.json$/, `.${l.code}.json`), langOnly(obj, l.code))]));
  const renderQuiz = (lang, m, lv, level, appAttrs, preload) => `<!DOCTYPE html>
<html lang="${lang.htmlLang}"${lv.htmlAttrs}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<script>${LANG_REDIRECT_JS}</script>
<title>${m.title}</title>
<meta name="description" content="${m.desc.replace(/"/g, '&quot;')}">${QUIZ_PUBLIC && !m.noindex ? "" : '\n<meta name="robots" content="noindex">'}${m.noGoogle ? '\n<meta name="googlebot" content="noindex">' : ""}
<link rel="canonical" href="${lv.url}">${lv.hreflang}
<meta property="og:type" content="website">
<meta property="og:title" content="${m.title}">
<meta property="og:description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta property="og:url" content="${lv.url}">
<meta property="og:locale" content="${lang.ogLocale}">${level || m.ogImage ? `\n<meta property="og:image" content="${SITE}${level ? `${level}/og-image.png` : m.ogImage}">\n<meta name="twitter:card" content="summary_large_image">` : ""}${m.schema ? `\n<script type="application/ld+json">${m.schema}</script>` : ""}
<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">${preload ? `\n<link rel="preload" href="${preload}" as="fetch" crossorigin>` : ""}
${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
/* Same column as the lessons, so the site doesn't narrow when you start practising. */
#content { --col: 1000px; margin: 0 auto !important; max-width: var(--col); padding: 2rem max(1.5rem, var(--sar)) 4rem max(1.5rem, var(--sal)); }
@media (min-width: 1500px) { #content { --col: 1120px; } }
@media (min-width: 769px) {
  body:not(.sidebar-collapsed) #content {
    margin-left: calc(var(--sidebar-w) + max(0px, (100vw - var(--sidebar-w) - var(--col)) / 2)) !important;
  }
}
.breadcrumb { font-size: .85rem; color: var(--text-muted); margin-bottom: 1rem; }
.breadcrumb a { color: var(--text-muted); text-decoration: none; }
.breadcrumb .sep { margin: 0 .4em; }
.quiz-head h1 { font-size: var(--text-2xl); margin: 0 0 .6rem; }
.quiz-head p { color: var(--text-muted); line-height: 1.7; margin: 0; }
.quiz-more { margin: 2rem 0 0; padding-top: 1rem; border-top: 1px solid var(--border); color: var(--text-muted); font-size: .9rem; line-height: 1.7; }
/* Sibling pages: a row of quiet chips; one scrollable line on phones. */
.quiz-head .quiz-nav { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .8rem; font-size: .8rem; line-height: 1.3; }
/* The same pages are in the sidebar: the row is for narrow screens only, where the sidebar starts closed. */
@media (min-width: 1100px) { .quiz-head .quiz-nav { display: none !important; } }
.quiz-head .quiz-nav a { display: inline-flex; align-items: center; flex: none; padding: .3rem .7rem; border: 1px solid var(--border); border-radius: var(--radius-pill); background: var(--card-bg); color: var(--text); text-decoration: none; white-space: nowrap; }
.quiz-head .quiz-nav a:hover { border-color: var(--ui); color: var(--link); }
.quiz-head .quiz-nav .ico { margin-right: .3em; }
@media (max-width: 768px) {
  .quiz-head .quiz-nav { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-right: -1rem; padding-right: 1rem; }
  .quiz-head .quiz-nav::-webkit-scrollbar { display: none; }
}
.quiz-about { margin-top: 3rem; padding-top: 1.5rem; border-top: 1px solid var(--border); line-height: 1.75; }
.quiz-about h2 { font-size: var(--text-xl); margin: 1.8rem 0 .6rem; }
.quiz-about table { border-collapse: collapse; margin: .6rem 0 1rem; font-size: .92rem; }
.quiz-about th, .quiz-about td { border: 1px solid var(--border); padding: .35rem .7rem; text-align: left; }
.quiz-about dt { font-weight: 600; margin-top: .9rem; }
.quiz-about dd { margin: .2rem 0 0; color: var(--text-muted); }
.qs-item { margin: 1rem 0; padding: .8rem 1rem; border: 1px solid var(--border); border-radius: var(--radius); }
.qs-type { font-size: .85rem; color: var(--text-muted); margin: 0 0 .4rem; }
.qs-stem { font-size: 1.05rem; margin: .4rem 0; }
.qs-opts { margin: .4rem 0 .5rem; padding-left: 1.6rem; }
.qs-opts li { margin: .25rem 0; }
.qs-opt { font: inherit; color: inherit; text-align: left; background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius); padding: .3rem .8rem; cursor: pointer; min-width: 9rem; }
.qs-opt:hover:not(:disabled) { border-color: var(--ui); background: var(--ui-soft); }
.qs-opt:disabled { cursor: default; opacity: .75; }
.qs-opt.qs-right { opacity: 1; border-color: #1a7f4b; box-shadow: inset 0 0 0 1px #1a7f4b; }
.qs-opt.qs-wrong { opacity: 1; border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); text-decoration: line-through; }
.qs-verdict { font-weight: 700; margin: .3rem 0 .4rem; }
.qs-v-ok { color: #1a7f4b; } .qs-v-bad { color: var(--accent); }
@media (prefers-color-scheme: dark) { :root:not(.theme-light) .qs-v-ok { color: #4cc98a; } :root:not(.theme-light) .qs-opt.qs-right { border-color: #4cc98a; box-shadow: inset 0 0 0 1px #4cc98a; } }
html.theme-dark .qs-v-ok { color: #4cc98a; } html.theme-dark .qs-opt.qs-right { border-color: #4cc98a; box-shadow: inset 0 0 0 1px #4cc98a; }
.qs-next { margin: .6rem 0 0; font-weight: 600; }
.qs-slot { display: inline-block; min-width: 2.2em; border-bottom: 1px solid currentColor; text-align: center; margin: 0 .15em; }
.qs-passage, .qs-ck { font-size: .95rem; padding: .5rem .8rem; background: var(--surface-2); border-radius: var(--radius); margin: .4rem 0 .6rem; }
.qs-passage p, .qs-ck p { margin: .3rem 0; }
.qs-ck ul { list-style: none; padding: 0; margin: .3rem 0; }
.qs-audio { display: block; width: 100%; max-width: 32rem; margin: .5rem 0; }
.qs-ck-fold { margin: .3rem 0 .6rem; }
.qs-ck-fold summary { cursor: pointer; font-weight: 600; }
.qs-ck-fold .qs-muted { font-weight: 400; color: var(--text-muted); font-size: .9em; }
.qs-nar, .qs-tr { color: var(--text-muted); }
.quiz-samples summary { cursor: pointer; color: var(--link); }
.quiz-samples details p { margin: .4rem 0; }
.quiz-about .lesson-list { columns: 2; column-gap: 2rem; padding-left: 1.2rem; }
/* The practice page's guide: its reading matter in four folded parts (one bordered list, no cards inside cards). */
.q-guide > h2 { margin: 0 0 .2rem; }
.q-guide-sub { margin: 0 0 1rem; color: var(--text-muted); font-size: .92rem; }
.q-gd-list { border: 1px solid var(--border); border-radius: 12px; background: var(--card-bg); overflow: hidden; }
.q-guide details.q-gd, .q-guide details.q-gd-row { margin: 0; padding: 0; border: 0; border-radius: 0; background: none; box-shadow: none; }
.q-guide details.q-gd + details.q-gd { border-top: 1px solid var(--border); }
.q-gd > summary { display: flex; align-items: center; gap: .85rem; margin: 0; padding: .85rem 1rem; border: 0; border-radius: 0; background: none; font-weight: 400; cursor: pointer; list-style: none; }
.q-gd > summary::-webkit-details-marker, .q-gd-row > summary::-webkit-details-marker { display: none; }
.q-gd > summary:hover { background: color-mix(in srgb, var(--text) 3%, transparent); }
.q-gd > summary:focus-visible, .q-gd-row > summary:focus-visible { outline: 2px solid var(--ui); outline-offset: -2px; }
.q-gd-ic { flex: none; display: grid; place-items: center; width: 2.1rem; height: 2.1rem; border-radius: 8px; background: color-mix(in srgb, var(--text) 5%, transparent); color: var(--text-muted); }
.q-gd-ic .ico { width: 1.1rem; height: 1.1rem; margin: 0; }
.q-gd-hd { flex: 1; min-width: 0; display: grid; gap: .1rem; }
.q-gd-hd h3 { margin: 0; font-size: 1rem; font-weight: 600; line-height: 1.4; }
.q-gd-sub { font-size: .84rem; line-height: 1.45; color: var(--text-muted); }
.q-gd-chev { flex: none; display: grid; color: var(--text-muted); transition: transform .15s; }
.q-gd-chev .ico { width: 1.1rem; height: 1.1rem; margin: 0; }
.q-gd[open] > summary .q-gd-chev { transform: rotate(90deg); }
.q-gd-body { padding: .3rem 1rem 1.1rem; border-top: 1px solid var(--border); }
.q-gd-body h4 { margin: 1.2rem 0 .4rem; font-size: .95rem; }
.q-gd-body > p { margin: .7rem 0; }
.q-gd-lead { color: var(--text-muted); font-size: .92rem; }
.q-guide details.q-gd-row { border-bottom: 1px solid var(--border); }
.q-guide details.q-gd-row:last-child { border-bottom: 0; }
.q-gd-row > summary { position: relative; margin: 0; padding: .7rem 1.6rem .7rem 0; border: 0; border-radius: 0; background: none; cursor: pointer; list-style: none; font-weight: 600; }
.q-gd-row > summary::after { content: ""; position: absolute; right: .3rem; top: 50%; width: .45rem; height: .45rem; margin-top: -.35rem; border-right: 1.5px solid var(--text-muted); border-bottom: 1.5px solid var(--text-muted); transform: rotate(45deg); transition: transform .15s; }
.q-gd-row[open] > summary::after { transform: rotate(-135deg); margin-top: -.1rem; }
.q-gd-a { padding: 0 0 .8rem; color: var(--text-muted); }
.q-gd-eg { margin-left: .4rem; font-size: .78rem; font-weight: 400; color: var(--text-muted); }
.q-gd-s .qs-item { margin: 0; padding: 0 0 .9rem; border: 0; border-radius: 0; }
.q-gd-s .qs-type { display: none; }
.q-guide .qs-ans > summary, .q-guide .qs-ck-fold > summary { cursor: pointer; }
.q-guide .qs-ans > summary { color: var(--link); background: none; }
.q-guide details.qs-ans, .q-guide details.qs-ck-fold { background: color-mix(in srgb, var(--text) 4.5%, transparent); border: 0; border-radius: 8px; box-shadow: none; }
.q-guide .qs-ck-fold > summary { background: none; }
.q-gd-body table { width: 100%; }
.q-gd-body th { background: color-mix(in srgb, var(--text) 4.5%, transparent); font-weight: 600; }
.q-gd-body tr:nth-child(n) td { background: none; }
.q-guide .qs-ans p { margin: .4rem 0; }
.q-gd-types { columns: 3; column-gap: 2rem; padding-left: 1.2rem; margin: .4rem 0 0; font-size: .92rem; }
.q-gd-types li { break-inside: avoid; margin: .15rem 0; }
.q-gd-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: .6rem; margin: .9rem 0 .4rem; }
.q-gd-stats div { padding: .6rem .8rem; border-radius: 8px; background: color-mix(in srgb, var(--text) 4.5%, transparent); }
.q-gd-stats dt { margin: 0; font-size: .8rem; font-weight: 400; color: var(--text-muted); }
.q-gd-stats dd { margin: .1rem 0 0; font-size: 1.3rem; font-weight: 700; color: var(--text); line-height: 1.3; }
.q-gd-stats small { font-size: .8rem; font-weight: 400; color: var(--text-muted); }
.q-gd-links { display: flex; flex-wrap: wrap; gap: .6rem; margin: .9rem 0 .2rem; }
.q-gd-links a { padding: .5rem .9rem; border: 1px solid var(--border); border-radius: 8px; color: var(--text); text-decoration: none; font-weight: 600; font-size: .92rem; }
.q-gd-links a:hover { border-color: var(--ui); color: var(--ui); }
@media (max-width: 700px) { .q-gd-types { columns: 2; } .q-gd-stats { grid-template-columns: repeat(2, 1fr); } .q-gd > summary { padding: .8rem .85rem; gap: .7rem; } .q-gd-body { padding: .3rem .85rem 1rem; } }
@media (max-width: 420px) { .q-gd-types { columns: 1; } }
@media (max-width: 600px) { .quiz-about .lesson-list { columns: 1; } }
@media (max-width: 600px) { #content { padding: 1.2rem max(1rem, var(--sar)) 3rem max(1rem, var(--sal)); } }
${minifyCss(QUIZ_CSS)}
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content">
  <nav class="breadcrumb" aria-label="breadcrumb">
    <a href="${SITE}">jpnotes.dev</a><span class="sep">›</span>${level ? `<a href="${SITE_PATH}${level}/">${level}</a><span class="sep">›</span>` : ""}<span>${m.crumb}</span>
  </nav>
  <header class="quiz-head"><h1>${m.h1}</h1><p>${m.lead}</p><p class="quiz-nav">${m.nav}</p></header>
  ${appAttrs === null ? m.body : `${m.pre || ""}<div id="quiz-app" data-level="${level}" data-audio="${AUDIO_BASE}" data-listen="${listenAttr(level)}" data-ids="${pgSrc}" ${appAttrs}>${quizSkeleton(appAttrs)}</div>`}${m.about || ""}${m.more ? `<p class="quiz-more">${m.more}</p>` : ""}
  ${appAttrs === null || NO_COMMENTS.has(lv.id) ? "" : quizByline(lang.htmlLang === "en")}${NO_COMMENTS.has(lv.id) ? "" : commentBox(lv.id, "general", /class="jp-nt jp-nt-page/.test(m.body || ""))}<div id="quiz-feedback"${NO_COMMENTS.has(lv.id) ? ' data-fb="private"' : ""}></div>${NOTES_SRC && !NO_COMMENTS.has(lv.id) ? dsLatestHtml() : ""}
  ${siteFooterHtml}
</main>
${appAttrs === null ? "" : `<script src="${SITE_PATH}quiz.js?v=${QUIZ_JS_HASH}" defer></script>`}
${AI_SCRIPT}
</body>
</html>`;
  // Readable text under each practice / mock / flashcard page (like a game
  // page's "how to play" + FAQ): what the level's exam tests, how the page
  // works, and links to every lesson of the level. Without it the pages are an
  // empty app shell to a search engine. Figures come from MOCK and the bundles.
  const listeningPace = (L) => ({ N5: L("比平时说话慢，一字一句很清楚", "slower than everyday speech, every word clear"), N4: L("稍慢、清楚", "a little slow and clear"), N3: L("接近自然语速，发音清楚", "close to natural speed, clearly spoken"), N2: L("自然语速，口语缩略多", "natural speed, with everyday contractions"), N1: L("自然语速，内容更长更抽象", "natural speed, longer and more abstract") });
  const quizAbout = (level, kind, en, bundle, samples) => {
    const L = (zh, e) => (en ? e : zh), cfg = QUIZ_MOCK[level], lv = level.toLowerCase();
    const tName = (k) => `${en ? QUIZ_TYPES[k].en : QUIZ_TYPES[k].zh} · ${QUIZ_TYPES[k].ja}`;
    const lessons = lessonPages.filter((l) => l.level === level && /^lesson\d+/.test(l.id));
    const lessonList = `<ul class="lesson-list">${lessons.map((l) => `<li><a href="${SITE_PATH}${l.id}/">${l.id.replace("lesson", "Lesson ")} — ${(en && escT(EN_TITLES[l.id])) || JA_TITLES[l.id] || l.id}</a></li>`).join("")}</ul>`;
    const minutes = cfg.sections.filter((x) => !x.listening).reduce((a, x) => a + x.minutes, 0);
    const ck = ckLevels.includes(level), ckSec = cfg.sections.find((x) => x.listening);
    const scoreRows = cfg.scoring.map((x) => `<tr><td>${en ? x.en : x.zh}</td><td>0–${x.max}</td><td>${x.min}</td></tr>`).join("")
      + `<tr><td>${L("听力", "Listening")}</td><td>0–${cfg.listening.max}</td><td>${cfg.listening.min}</td></tr>`;
    const split = cfg.scoring.length > 1;
    const format = `<h2>${L(`JLPT ${level} 考什么`, `What the JLPT ${level} tests`)}</h2>
<p>${L(`${level} 考言语知识（文字・词汇・语法）、阅读和听力。${split ? "计分分三科：言语知识、阅读、听力" : "计分分两科：言语知识和阅读合为一科，听力一科"}。言语知识和阅读${cfg.sections.length > 2 ? `分两场，共 ${minutes} 分钟` : `在同一场考，${minutes} 分钟`}，之后是听力。总分 180，合格要同时满足总分 ≥ ${cfg.pass}，以及每科不低于最低分：`,
  `The ${level} tests language knowledge (vocabulary and grammar), reading and listening. ${split ? "They are scored as three parts" : "They are scored as two parts: language knowledge and reading together, and listening"}. Language knowledge and reading ${cfg.sections.length > 2 ? `are two sittings, ${minutes} minutes in all` : `are one ${minutes}-minute sitting`}, then comes listening. Out of 180, you pass with a total of at least ${cfg.pass} and every part at or above its minimum:`)}</p>
<table><tr><th>${L("科目", "Part")}</th><th>${L("分数", "Score")}</th><th>${L("最低分", "Minimum")}</th></tr>${scoreRows}</table>`;
    // One line of technique per item type, and the guide that has the rest.
    // What the pages ranking above these had and ours didn't (2026-11-11).
    const TYPE_TIPS = {
      kanji: ["读画线汉字的读音。陷阱在长音和短音、促音「っ」、清音和浊音：先在心里读一遍，再看选项。", "Read the underlined kanji. The traps are long and short vowels, small っ and voiced sounds — say the word to yourself before you look at the options."],
      hyouki: ["给画线的假名选汉字。选项里是形近字或同音字，靠句子的意思来定。", "Pick the kanji for the underlined kana. The options are look-alike kanji or words with the same reading; the meaning of the sentence decides."],
      gokeisei: ["填前缀、后缀或复合词的一部分（再〜、〜化、〜的）。连同它常接的词一起记。", "Fill in a prefix, suffix or part of a compound (再〜, 〜化, 〜的). Learn each one together with the words it attaches to."],
      bunmyaku: ["选能填进空格的词。空格前后的词决定答案，所以背单词要连搭配的助词和动词一起背。", "Choose the word that fits the blank. The words right next to the blank decide it, so learn words with the particles and verbs they go with."],
      iikae: ["选和画线部分意思最接近的说法。看选项之前，先自己换一种说法。", "Choose the option closest in meaning to the underlined part. Put it in your own words before you read the options."],
      youhou: ["四个句子用了同一个词，只有一句自然。看它和什么搭配（主语、宾语、场合），不只看词典释义。", "Four sentences use the same word and one is natural. Check what the word combines with (subject, object, situation), not just its dictionary meaning."],
      bunpou: ["选能填进空格的语法。先看空格前后：前面是什么形（て形、辞书形、名词），往往能先排除一部分选项；剩下的再看意思。", "Choose the grammar that fits the blank. Look at what comes right before it (て-form, dictionary form, noun): that often rules out some options. Then decide by meaning."],
      joshi: ["填助词。看后面的动词要什么助词（〜に会う、〜を出る），再看空格前的词是地点、对象还是工具。", "Fill in the particle. Check which particle the verb takes (〜に会う, 〜を出る), then whether the word before the blank is a place, an object or a tool."],
      narabe: ["四块排成一句，答★那一格。先把能固定接在一起的两块连上，再看哪块能接句尾，最后通读一遍。", "Put four pieces in order and answer with the one on ★. Join the two that must go together, find the one that fits the end of the sentence, then read it through."],
      bunshou: ["一篇短文里有几个空格。选项单看都说得通，要看前后句的关系：接续词、指示词和句尾的说法。", "A short text with several blanks. Each option can look right alone; the sentences around it decide: connectives, これ / それ, and sentence endings."],
      short: ["一篇一问。先看问题；答案通常落在一句话上，多半靠近结尾。", "One question per text. Read the question first; the answer usually rests on a single sentence, often near the end."],
      mid: ["几道题按文章顺序出。画线部分和「これ・それ」指的是刚说过的内容，回到前一句去找。", "Several questions, in the order of the text. Underlined words and これ / それ point back to what was just said — reread the sentence before."],
      long: ["先扫一眼问题，再从头读一遍。题目顺着文章走，最后一题多半问作者最想说的话。", "Skim the questions, then read once from the top. The questions follow the text, and the last one usually asks for the writer's main point."],
      tougou: ["同一话题的两篇短文。先分别记下两人的立场，题目问的是相同点和不同点。", "Two texts on one topic. Note each writer's position first; the questions ask what they share and where they differ."],
      shuchou: ["一篇长的议论文。作者的主张多在最后一段，以及「しかし」这类转折词之后。", "A long opinion piece. The writer's claim tends to sit in the last paragraph and after contrast words such as しかし."],
      info: ["通知、时刻表或价目表。先看题目里的条件，只找符合条件的部分，不要通读；别漏掉「※」后面的注意事项。", "A notice, timetable or price list. Read the conditions in the question first and scan only for those — don't read the whole page, and check the notes marked ※."],
      kadai: level === "N5" || level === "N4"
        ? ["对话前先播问题：这个人接下来要做什么。计划会在对话里改变，听到最后，最后定下来的那件事多半就是答案。", "You hear the question before the talk: what will this person do next? Plans change as they speak — listen to the end; what gets settled last is usually the answer."]
        : ["对话前先播问题，问的多是「最先做什么」。盯住「まず」「先に」「〜てから」，不要只等最后的决定——在 N2・N1 真题里，最后的决定只在大约三分之一的题里是答案。", "You hear the question before the talk, and it usually asks what to do first. Listen for まず, 先に, 〜てから rather than waiting for the last decision — on N2 and N1 past papers the last decision was the answer in only about a third of items."],
      point: ["先播问题，并留时间看选项。只听被问的那一点（多半是理由），其余的放过。", "The question comes first and you get time to read the options. Listen for that one thing — usually a reason — and let the rest go."],
      gaiyou: ["事先不播问题，试卷上什么都不印。抓整体的话题或说话人的看法，不追细节。", "No question beforehand and nothing printed. Follow the overall topic or the speaker's opinion, not the details."],
      hatsuwa: ["看图和箭头：箭头指的人是说话的人。三个选项播出之前，先想他是在请求、提议还是道歉。", "Look at the picture and the arrow: the person with the arrow is the one speaking. Before the three options play, decide whether they are asking, offering or apologising."],
      sokuji: ["一句短话、三个回应，试卷上不印。马上决定，然后放下这题；重复了原句里某个词的选项常常是陷阱。", "One short line and three replies, nothing printed. Decide at once and let it go — an option that repeats a word from the line is often the trap."],
      ctougou: ["较长的对话或说明，常常要比较几个选择。边听边用表格记下每个选择的特点。", "Longer talks, often comparing several choices. Note each choice's features in a grid as you listen."],
    };
    const typeTips = (keys, slug, zh, e) => {
      const li = keys.filter((k) => TYPE_TIPS[k]).map((k) => `<li><b>${tName(k)}</b> — ${L(...TYPE_TIPS[k])}</li>`).join("");
      const more = fs.existsSync(path.join(__dirname, "grammar/guides", `${slug}.md`)) ? `<p>${L("完整的做法和例子：", "The full method, with examples: ")}<a href="${SITE_PATH}${slug}/">${L(zh, e)}</a>${L("。", ".")}</p>` : "";
      return li ? `<h2>${L("每种题型怎么做", "How to answer each item type")}</h2>\n<ul>${li}</ul>${more}` : "";
    };
    const officialQA = [L("哪里有官方样题？", "Where are the official sample questions?"), L(`JLPT 官网免费提供每个级别的样题（含听力录音和答案）：<a href="https://www.jlpt.jp/cn/samples/forlearners.html" rel="noopener">jlpt.jp 样题</a>。量不大，适合考前按真考时间完整做一遍；平时的练习用这里的题。`, `The JLPT site has a free sample paper for each level, with listening audio and answers: <a href="https://www.jlpt.jp/e/samples/forlearners.html" rel="noopener">jlpt.jp sample questions</a>. It is short — keep it for one timed run before the exam, and use the questions here for everyday practice.`)];
    const officialFaq = `<dt>${officialQA[0]}</dt><dd>${officialQA[1]}</dd>`;
    if (kind === "practice") {
      // The practice page's reading matter as one module, folded (aileen, 2026-12-19): a learner who
      // comes every day scrolls past none of it, and all of it stays in the HTML for a first
      // visitor and a crawler. Four parts, each a <details>; nothing is fetched on opening.
      const types = Object.entries(bundle.practice.types).map(([k]) => ({ k, n: bundle.practice.questions.filter((q) => q.type === k).length }));
      const total = bundle.practice.questions.length, allMin = cfg.sections.reduce((a, x) => a + x.minutes, 0), nS = (samples.match(/class="qs-item"/g) || []).length;
      const part = (k, ico, title, sub, body) => `<details class="q-gd" data-k="${k}"><summary><span class="q-gd-ic" aria-hidden="true">${ICO_SVG(ico)}</span><span class="q-gd-hd"><h3>${title}</h3><span class="q-gd-sub">${sub}</span></span><span class="q-gd-chev" aria-hidden="true">${ICO_SVG('<path d="m9 18 6-6-6-6"/>')}</span></summary><div class="q-gd-body">${body}</div></details>`;
      const row = (q, a) => `<details class="q-gd-row"><summary>${q}</summary><div class="q-gd-a">${a}</div></details>`;
      const early = Object.keys(bundle.practice.lessons || {}).filter((id) => !lessons.some((l) => l.id === id)).sort();
      const earlyHtml = early.length ? `<p>${L(`另外，下面这几课在更早的阶段提前教了 ${level} 的语法，它们的题也在这里：`, `These earlier lessons teach some ${level} grammar ahead of time; their questions are here too:`)}</p><ul class="lesson-list">${early.map((id) => `<li><a href="${SITE_PATH}${id}/">${id.replace("lesson", "Lesson ")} — ${(en && escT(EN_TITLES[id])) || JA_TITLES[id] || id}</a></li>`).join("")}</ul>` : "";
      const pSamples = `${nS ? `<p class="q-gd-lead">${L("从题库里抽的几道题：展开一种题型，点一个选项，马上看对错和解析。完整的练习在上面开始。", "A few questions from the bank: open a type, pick an option and see if it's right and why. Start the full practice above.")}</p>${samples}` : ""}
<h4>${L(`题库里的全部题型（${total} 道）`, `Every item type in the bank (${total} questions)`)}</h4>
<p>${ck ? L("考试的全部题型（含听力），题目原创，格式和真题一致：", "Every item type on the test, listening included, written from scratch in the real format:") : L("除听力外的全部题型，题目原创，格式和真题一致：", "Every item type on the test except listening, written from scratch in the real format:")}</p>
<ul class="q-gd-types">${types.map((t) => `<li>${tName(t.k)} — ${t.n}</li>`).join("")}</ul>`;
      const pExam = `<dl class="q-gd-stats"><div><dt>${L("总分", "Total")}</dt><dd>180</dd></div><div><dt>${L("合格分数", "Pass mark")}</dt><dd>${cfg.pass}</dd></div><div><dt>${L("考试时间", "Test time")}</dt><dd>${allMin}<small> ${L("分钟", "min")}</small></dd></div><div><dt>${L("计分科目", "Scored parts")}</dt><dd>${cfg.scoring.length + 1}</dd></div></dl>
<h4>${L("各科分数和最低分", "Score and minimum of each part")}</h4>
<table><tr><th>${L("科目", "Part")}</th><th>${L("分数", "Score")}</th><th>${L("最低分", "Minimum")}</th></tr>${scoreRows}</table>
<h4>${L("考试科目和时间", "Sittings and time")}</h4>
<table><tr><th>${L("场次", "Sitting")}</th><th>${L("时间", "Time")}</th></tr>${cfg.sections.map((x) => `<tr><td>${en ? x.en : x.zh}</td><td>${x.minutes} ${L("分钟", "min")}</td></tr>`).join("")}</table>
${format.replace(/^<h2>[\s\S]*?<\/h2>\n/, "").replace(/<table>[\s\S]*<\/table>$/, "").replace(/[：:]<\/p>\s*$/, L("。</p>", ".</p>"))}`;
      const faq = [
        [L("免费吗？要注册吗？", "Is it free? Do I need an account?"), L("完全免费，也不用注册。进度保存在这个浏览器里；想在手机和电脑之间同步，可以在右上角登录。", "It is free and needs no sign-up. Progress stays in this browser; sign in (top right) to sync it across your devices.")],
        [L("今日练习是什么？", "What is the daily set?"), L("每天一组，词汇、语法、阅读混着来。", "A short mixed set of vocabulary, grammar and reading each day.")],
        [L("可以只练一种题型吗？", "Can I drill one question type?"), L("可以。按题型练：专攻一种题型，比如排序题（★）或信息检索。", "Yes — practise by question type: drill one format, such as sentence order (★) or information retrieval.")],
        [L("答完能看到什么解析？", "What do I see after answering?"), L("答完立刻看正确答案为什么对、每个错误选项为什么错，并链到讲这个语法点的课文；还可以让 AI 针对你选的选项讲解。", "After each answer: why the right option is right and why each wrong one is wrong, with a link to the lesson that teaches the point — and an AI explanation of the option you picked.")],
        [L("错题本怎么用？", "How does the review list work?"), L("答错、点了「不会」或答对后点「其实是猜的」的题，都会进错题本，系统会自动安排复习：答错和不会的马上就可以复习，猜对的过一天。复习时答对，隔 3 天、再隔 7 天各考一次，都答对才移出；又答错就从头来。", "Questions you miss, mark “I don’t know”, or flag “I guessed” go on the list and their review is scheduled for you: a miss can be reviewed at once, a guess a day later. Right at review, a question is asked again after 3 days and then after 7 more, and leaves the list once all are right; a new miss starts it over.")],
        officialQA,
        [L("和真题有多像？", "How close is it to the real JLPT?"), L(`题型、题干格式和难度按 ${level} 真题设计，${level === "N5" || level === "N4" ? "语法和阅读带振假名" : "和真考一样不带振假名"}。题目全部原创，不是真题。`, `Item types, layout and difficulty follow the real ${level}; ${level === "N5" || level === "N4" ? "grammar and reading carry furigana, as on the test" : "there's no furigana, as on the test"}. All questions are original, not past papers.`)],
        [L("有听力吗？", "Is there listening?"), ck ? L("有。点播放听一段录音（可以重听），答完看带振假名和翻译的原文，每句都能单独重播。", "Yes. Play the recording (as often as you like), answer, then read the transcript with furigana and a translation, and replay any line on its own.") : L("还没有，听力题在规划中。", "Not yet; listening questions are planned.")],
        [L("想计时考一次？", "Want a timed run?"), bundle.mocks.length ? L(`做 <a href="${SITE_PATH}${lv}-mock-test/">${level} 模拟题</a>：按真考的结构和时间，交卷后估分。`, `Take the <a href="${SITE_PATH}${lv}-mock-test/">${level} mock test</a>: the real structure and timing, with an estimated score.`) : L("模拟题准备中。", "A mock test is on the way.")],
      ];
      const pMore = `<p class="q-gd-links">${lessons.length ? `<a href="${SITE_PATH}${lessons[0].id}/">${L(`${level} 语法课程 · 从第一课开始`, `${level} grammar course · start at the first lesson`)}</a>` : ""}<a href="${SITE_PATH}${level}/">${L(`${level} 学习总览`, `${level} overview`)}</a></p>
<h4>${L(`${level} 语法课文`, `${level} grammar lessons`)}</h4>
<p>${L(`每道语法题都对应下面某一课的一个语法点。完整清单见 <a href="${SITE_PATH}${level}/">${level} 总览</a>。`, `Every grammar question is tied to a grammar point in one of these lessons. Full list: <a href="${SITE_PATH}${level}/">${level} overview</a>.`)}</p>
${lessonList}${earlyHtml}`;
      return `<section class="quiz-about q-guide" id="guide"><h2>${L(`${level} 备考指南`, `${level} study guide`)}</h2>
<p class="q-guide-sub">${L("例题、考试信息和常见问题，用到的时候再展开。", "Sample questions, exam facts and common questions — open what you need.")}</p>
<div class="q-gd-list">
${part("samples", '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>', L("题型与例题", "Question types and samples"), L(`${nS ? `${nS} 道例题 · ` : ""}${types.length} 种题型 · ${total} 道`, `${nS ? `${nS} sample questions · ` : ""}${types.length} item types, ${total} questions`), pSamples)}
${part("exam", '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>', L("JLPT 考试信息", "About the JLPT exam"), L(`总分 180 · 合格 ${cfg.pass} · ${allMin} 分钟`, `180 points · pass at ${cfg.pass} · ${allMin} minutes`), pExam)}
${part("faq", '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>', L("常见问题", "Common questions"), L("怎么用、是否免费、和真题有多像", "How it works, what it costs, how close it is to the real test"), faq.map((x) => row(x[0], x[1])).join(""))}
${part("more", '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>', L("相关学习资源", "Related study material"), L(`${level} 语法课文 ${lessons.length} 课、学习总览`, `${lessons.length} ${level} grammar lessons and the level overview`), pMore)}
</div>${nS ? QS_JS(en) : ""}<script>(function(){var r=document.currentScript.parentNode;r.addEventListener('toggle',function(e){var d=e.target;if(d.classList&&d.classList.contains('q-gd')&&d.open){try{if(window.gaEvent)window.gaEvent('guide_open',{k:d.getAttribute('data-k'),level:${JSON.stringify(level)}})}catch(x){}}},true);})();</script></section>`;
    }
    if (kind === "reading" || kind === "vocabulary" || kind === "grammar") {
      const reading = kind === "reading", gram = kind === "grammar", group = reading ? "dokkai" : gram ? "bunpou" : "moji", t = bundle.practice.types;
      const qs = bundle.practice.questions.filter((q) => t[q.type] && t[q.type].g === group);
      const keys = Object.keys(t).filter((k) => t[k].g === group && qs.some((q) => q.type === k));
      const nP = new Set(qs.map((q) => q.passage).filter(Boolean)).size;
      const easy = level === "N5" || level === "N4";
      const others = SUBSET_PAGES.find((p) => p.id === kind).levels.filter((l) => l !== level).map((l) => `<a href="${SITE_PATH}${l.toLowerCase()}-${kind}/">${l}</a>`).join(" · ");
      // The real test's count per type, from the mock (it follows the official layout).
      const onTest = {};
      for (const q of bundle.mocks[0]?.test.questions || []) if (keys.includes(q.type)) onTest[q.type] = (onTest[q.type] || 0) + 1;
      const sit = cfg.sections.find((x) => x.types.includes(keys[0])), alone = cfg.sections.length > 2 && !reading;
      const sitName = en ? sit.en : sit.zh;
      return `<section class="quiz-about">
<h2>${L(`JLPT ${level} ${reading ? "阅读" : gram ? "语法" : "文字词汇"}考什么`, `What the JLPT ${level} ${kind} section tests`)}</h2>
<p>${reading
  ? L(`阅读在「${sitName}」这一场里，${cfg.sections.length > 2 ? "和语法一起" : "和文字词汇、语法一起"}共 ${sit.minutes} 分钟，时间自己分配，所以要给阅读留够时间。${split ? "阅读单独计分。" : "阅读和言语知识合并计分。"}真考的题型和题数：`,
      `Reading is part of the “${sitName}” sitting: ${sit.minutes} minutes shared with ${cfg.sections.length > 2 ? "grammar" : "vocabulary and grammar"}, and how you divide them is up to you — leave enough for the passages. ${split ? "Reading gets its own score." : "Reading is scored together with language knowledge."} The item types and how many of each are on the test:`)
  : gram ? L(`语法在「${sitName}」这一场里，${cfg.sections.length > 2 ? "和阅读" : "和文字词汇、阅读"}共 ${sit.minutes} 分钟。语法做得快，阅读才有时间。真考的题型和题数：`,
      `Grammar is part of the “${sitName}” sitting: ${sit.minutes} minutes shared with ${cfg.sections.length > 2 ? "reading" : "vocabulary and reading"}. Quick grammar answers are what buys time for the passages. The item types and how many of each are on the test:`)
  : L(`文字词汇${alone ? `是第一场，单独 ${sit.minutes} 分钟` : `在「${sitName}」这一场里，和语法、阅读共 ${sit.minutes} 分钟，排在最前面`}。每题只有一个词或一句话，做得快才能把时间留给后面。真考的题型和题数：`,
      `Vocabulary ${alone ? `is the first sitting, ${sit.minutes} minutes on its own` : `opens the “${sitName}” sitting, ${sit.minutes} minutes shared with grammar and reading`}. Each item is one word or one sentence; answering fast is what leaves time for the rest. The item types and how many of each are on the test:`)}</p>
<table><tr><th>${L("题型", "Item type")}</th><th>${L("真考题数", "On the test")}</th><th>${L("这里的题", "Questions here")}</th></tr>${keys.map((k) => `<tr><td>${tName(k)}</td><td>${onTest[k] || "—"}</td><td>${qs.filter((q) => q.type === k).length}</td></tr>`).join("")}</table>
<p>${reading
  ? L(`这里一共 ${qs.length} 道题、${nP} 篇原创文章，格式和真题一致，每题都有答案和解析。`, `Here: ${qs.length} questions on ${nP} original passages, laid out like the real test, each with its answer and an explanation.`)
  : L(`这里一共 ${qs.length} 道原创题，格式和真题一致，每题都有答案和解析。`, `Here: ${qs.length} original questions in the real format, each with its answer and an explanation.`)}</p>
${typeTips(keys, reading ? "jlpt-reading-tips" : "jlpt-vocabulary-grammar-tips", reading ? "JLPT 阅读做题技巧" : "JLPT 文字词汇・语法做题技巧", reading ? "JLPT reading tips" : "JLPT vocabulary and grammar tips")}
<h2>${L("怎么用", "How it works")}</h2>
<ul>
<li>${L(reading ? "每天一组，或者按题型专练。一篇文章的题连在一起做。" : gram ? "每天一组，或者按题型专练，比如只练排序题（★）。" : "每天一组，或者按题型专练，比如只练汉字读音。", reading ? "A daily set, or drill one format. All the questions on a passage come together." : gram ? "A daily set, or drill one format, such as sentence order (★)." : "A daily set, or drill one format, such as kanji readings.")}</li>
<li>${L("答完马上看正确答案为什么对、每个错误选项为什么错，还可以让 AI 针对你选的选项讲解。", "After each answer, see why the right option is right and why each wrong one is wrong, and ask the AI about the option you picked.")}</li>
${gram ? `<li>${L(`解析里有链接，直接到讲这个语法点的课文。想先学再练，从 <a href="${SITE_PATH}${level}/">${level} 语法课程</a>开始。`, `Each explanation links to the lesson that teaches the point. To study first, start with the <a href="${SITE_PATH}${level}/">${level} grammar lessons</a>.`)}</li>` : ""}
${reading ? `<li>${L("做完一篇的最后一题后，可以看全文翻译。短文、中篇和长篇还能听全文朗读。", "After the last question on a passage, read the full translation. Most passages can also be played aloud.")}</li>` : ""}
<li>${L("答错或点了「不会」的题会进错题本，系统会自动安排复习。", "Questions you miss or mark “I don’t know” go on a review list, and their review is scheduled for you.")}</li>
<li>${L("进度保存在这个浏览器里，不用注册；想在手机和电脑之间同步，可以在右上角登录。", "Progress stays in this browser, no account needed; sign in (top right) to sync it across your devices.")}</li>
</ul>
<h2>${L("常见问题", "Questions")}</h2>
<dl>
<dt>${L("免费吗？", "Is it free?")}</dt><dd>${L("完全免费，也不用注册。", "Yes — and no sign-up.")}</dd>
<dt>${L("是真题吗？", "Are these past papers?")}</dt><dd>${L(`不是。题目全部原创，题型和难度按 ${level} 真题设计。`, `No. Every question is original, written to the real ${level}'s formats and difficulty.`)}</dd>
<dt>${L("有振假名吗？", "Is there furigana?")}</dt><dd>${reading || gram
  ? (easy ? L("有，和真考一样。", "Yes, as on the real test.") : level === "N3" ? L("只给基础汉字以外的词加，和真考的做法接近。", "Only on words with less common kanji, close to the real test.") : L("没有，和真考一样。", "No, as on the real test."))
  : L("词汇题没有，和真考一样。", "No, as on the real test.")}</dd>
${officialFaq}
<dt>${L("想计时考一次？", "Want a timed run?")}</dt><dd>${bundle.mocks.length ? L(`做 <a href="${SITE_PATH}${lv}-mock-test/">${level} 模拟题</a>：按真考的结构和时间，交卷后估分。`, `Take the <a href="${SITE_PATH}${lv}-mock-test/">${level} mock test</a>: the real structure and timing, with an estimated score.`) : L("模拟题还在准备中。", "A mock test is on its way.")}</dd>
</dl>
<h2>${L("相关", "More")}</h2>
<p>${L(`全部题型混合练：<a href="${SITE_PATH}${lv}-practice/">${level} 练习题</a>。${others ? `其他级别：${others}。` : ""}考试安排和备考计划：<a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月 JLPT 指南</a>。`, `All item types mixed: <a href="${SITE_PATH}${lv}-practice/">${level} practice questions</a>. ${others ? `Other levels: ${others}. ` : ""}Exam day and a study plan: <a href="${SITE_PATH}jlpt-july-2027/">July 2027 JLPT guide</a>.`)}</p>
</section>`;
    }
    if (kind === "listening") {
      const ckTypes = Object.entries(bundle.practice.types).filter(([, t]) => t.g === "choukai").map(([k]) => k);
      const qs = bundle.practice.questions.filter((q) => ckTypes.includes(q.type));
      const recs = (k) => new Set(qs.filter((q) => q.type === k).map((q) => q.passage || q.id)).size;
      const onTest = {};
      for (const q of bundle.mocks[0]?.test.questions || []) if (ckTypes.includes(q.type)) onTest[q.type] = (onTest[q.type] || 0) + 1;
      const pace = listeningPace(L)[level];
      const others = ckLevels.filter((l) => l !== level).map((l) => `<a href="${SITE_PATH}${l.toLowerCase()}-listening/">${l}</a>`).join(" · ");
      return `<section class="quiz-about">
<h2>${L(`JLPT ${level} 听力考什么`, `What the JLPT ${level} listening section tests`)}</h2>
<p>${L(`听力是单独一场，约 ${ckSec.minutes} 分钟，单独计分（0–${cfg.listening.max} 分，最低 ${cfg.listening.min} 分）。每段录音只放一次，题目和选项大多不印在试卷上，要边听边记。真考的题型和题数：`, `Listening is its own sitting, about ${ckSec.minutes} minutes, scored on its own (0–${cfg.listening.max}, minimum ${cfg.listening.min}). Each recording plays once, and most questions and options aren't printed, so you take notes as you listen. The item types and how many of each are on the test:`)}</p>
<table><tr><th>${L("题型", "Item type")}</th><th>${L("真考题数", "On the test")}</th><th>${L("这里的录音", "Recordings here")}</th></tr>${ckTypes.map((k) => `<tr><td>${tName(k)}</td><td>${onTest[k] || "—"}</td><td>${recs(k)}</td></tr>`).join("")}</table>
${typeTips(ckTypes, "jlpt-listening-tips", "JLPT 听力做题技巧", "JLPT listening tips")}
<h2>${L("怎么练", "How it works")}</h2>
<ul>
<li>${L("点播放听录音，练习时可以重听；想模拟真考，就只听一遍再作答。", "Play the recording; in practice you can replay it — to train for the real thing, listen once and answer.")}</li>
<li>${L(`语速：${pace}。`, `Speed: ${pace}.`)}</li>
<li>${L("答完显示原文：日语带振假名，附中文翻译，每一句都能单独重播，听不出来的地方对着原文再听。", "After answering, the transcript appears: Japanese with furigana and a translation, and any line can be replayed on its own, so you can match what you missed to the text.")}</li>
<li>${L("每个选项都有解析：为什么对，错的选项错在哪里（常见的陷阱是先说的答案被后面推翻）。", "Every option is explained: why the answer is right and where each wrong one goes wrong (a favourite trap is an answer given first and changed later).")}</li>
<li>${L("答错或猜对的题进错题本，系统会自动安排复习。进度保存在这个浏览器里，不用注册。", "Questions you miss or guess go on a review list, and their review is scheduled for you. Progress stays in this browser; no account needed.")}</li>
</ul>
<h2>${L("常见问题", "Questions")}</h2>
<dl>
<dt>${L("免费吗？", "Is it free?")}</dt><dd>${L("完全免费，也不用注册。", "Yes — and no sign-up.")}</dd>
<dt>${L("录音是真题吗？", "Are these past-paper recordings?")}</dt><dd>${L(`不是。剧本全部原创，题型、长度、语速按 ${level} 真题设计；声音由 AI 语音合成（Google Gemini），每段都逐句检查过读音和说话人。`, `No. Every script is original, written to the real ${level}'s formats, length and speed; the voices are AI speech (Google Gemini), and every recording was checked line by line for readings and speakers.`)}</dd>
<dt>${L("可以下载 MP3 吗？", "Can I download the MP3s?")}</dt><dd>${L("目前只能在线播放；页面打开过的录音会缓存，之后网络不好也能放。", "Not for now — they play online, and recordings you've opened are cached so they still play on a weak connection.")}</dd>
${officialFaq}
<dt>${L("想按真考计时做一遍？", "Want a timed run like the real test?")}</dt><dd>${bundle.mocks.length ? L(`<a href="${SITE_PATH}${lv}-mock-test/">${level} 模拟题</a>的最后一场就是听力：每段只放一次，题间留作答时间，交卷后和其他科目一起估分。`, `The last sitting of the <a href="${SITE_PATH}${lv}-mock-test/">${level} mock test</a> is listening: each recording once, time to answer after it, scored with the other parts.`) : L("模拟题准备中。", "A mock test is on the way.")}</dd>
</dl>
<h2>${L("做完题，多听真实的日语", "After the questions: real Japanese to listen to")}</h2>
${podcastBlock(L, level)}
<h2>${L("相关", "More")}</h2>
<p>${L(`全部题型混合练：<a href="${SITE_PATH}${lv}-practice/">${level} 练习题</a>。${others ? `其他级别的听力：${others}（<a href="${SITE_PATH}listening/">JLPT 听力总览</a>）。` : ""}考试安排和备考计划：<a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月 JLPT 指南</a>。`, `All item types mixed: <a href="${SITE_PATH}${lv}-practice/">${level} practice questions</a>.${others ? ` Listening at other levels: ${others} (<a href="${SITE_PATH}listening/">all JLPT listening practice</a>).` : ""} Exam day and a study plan: <a href="${SITE_PATH}jlpt-july-2027/">July 2027 JLPT guide</a>.`)}</p>
</section>`;
    }
    if (kind === "mock") {
      const t = bundle.mocks[0].test, n = {};
      for (const k of cfg.sections.flatMap((x) => x.types)) n[k] = 0;   // the real test's order
      for (const q of t.questions) n[q.type] = (n[q.type] || 0) + 1;
      for (const k of Object.keys(n)) if (!n[k]) delete n[k];
      return `<section class="quiz-about">${format}
<h2>${L("模拟题的结构", "How the mock test is laid out")}</h2>
<table><tr><th>${L("题型", "Item type")}</th><th>${L("题数", "Questions")}</th></tr>${Object.keys(n).map((k) => `<tr><td>${tName(k)}</td><td>${n[k]}</td></tr>`).join("")}</table>
${(() => {
      const nl = t.sections.filter((x) => x.listening).reduce((a, x) => a + x.problems.reduce((b, p) => b + p.ids.length, 0), 0);
      return nl ? `<p>${L(`言语知识和阅读 ${t.questions.length - nl} 道，限时 ${minutes} 分钟；之后是听力 ${nl} 道（${ckSec.minutes} 分钟），像真考一样每段只播一次，题与题之间留作答时间。题目顺序和真考一致。`, `${t.questions.length - nl} language knowledge and reading questions in ${minutes} minutes, then ${nl} listening questions (${ckSec.minutes} minutes), each recording played once with time to answer after it, as on the day. In the real test's order.`)}</p>`
        : `<p>${L(`一共 ${t.questions.length} 道，限时 ${minutes} 分钟，题目顺序和真考一致。听力不在其中。`, `${t.questions.length} questions in ${minutes} minutes, in the real test's order. Listening isn't included.`)}</p>`;
    })()}
<h2>${L("交卷后", "After you submit")}</h2>
<ul>
<li>${t.sections.some((x) => x.listening) ? L("每科（含听力）的估算分数，和最低分、合格线对照，估计能不能合格。", "An estimated score for each part, listening included, against its minimum and the pass mark — and whether that would pass.") : L("每科的估算分数，和最低分、合格线对照；还会算出听力至少要拿几分才能合格。", "An estimated score for each part against its minimum and the pass mark, and the listening score you'd still need to pass.")}</li>
<li>${L("按题型的正确率，以及时间花在哪里。", "Accuracy by item type, and where your time went.")}</li>
<li>${L("每道题的解析，可以只看错题。", "An explanation for every question, or just the ones you missed.")}</li>
</ul>
<p>${L("估分按答对比例换算。真考是等化计分，实际分数会有出入。离开页面超过 1 分钟会自动暂停，成绩标为“非正式”。", "Scores are estimated from the share of questions right; the real test is equated, so your actual score will differ. Leaving the page for over a minute pauses the clock and marks the attempt informal.")}</p>
<h2>${L("相关", "More")}</h2>
<p>${L(`想按题型慢慢练：<a href="${SITE_PATH}${lv}-practice/">${level} 练习题</a>。背语法：<a href="${SITE_PATH}${lv}-cards/">${level} 语法卡片</a>。考试安排和备考计划：<a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月 JLPT 指南</a>。`, `Drill by item type: <a href="${SITE_PATH}${lv}-practice/">${level} practice questions</a>. Learn the grammar: <a href="${SITE_PATH}${lv}-cards/">${level} grammar flashcards</a>. Exam day and a study plan: <a href="${SITE_PATH}jlpt-july-2027/">July 2027 JLPT guide</a>.`)}</p>
${lessonList}</section>`;
    }
    // The deck's home has two parts, both drawn by quiz.js (cardsHome()): today's work and the progress. No list of the
    // points, no help, no links under them (aileen, 2026-12-23: Phase 4.3.1; the help's text: docs/cards-help.md).
    return "";
  };
  // A few real questions written into the page, under the app: a crawler (or a
  // reader without JS) gets actual questions and answers, not just the shell.
  // In the page's language only; answers folded in <details>. Mock pages show
  // practice questions, never the mock's own. Furigana as in the quiz data.
  const SAMPLE_TYPES = {
    practice: ["kanji", "bunpou", "narabe", "short", "kadai|point|sokuji"],
    vocabulary: ["kanji", "hyouki", "bunmyaku", "iikae", "youhou"],
    grammar: ["bunpou", "joshi", "narabe", "bunpou"],
    reading: ["short", "mid", "info"],
    listening: ["kadai", "point", "sokuji", "hatsuwa|gaiyou"],
    mock: ["bunmyaku", "bunpou", "narabe", "iikae", "short"],
  };
  const quizSamples = (kind, bundle) => {
    const pr = bundle.practice, used = new Set(), out = [];
    const ok = (q) => !q.pre && q.why && Array.isArray(q.options) && q.answer != null && !(q.pic && q.pic.opts) && !(q.ck && q.ck.questions)
      && (!q.passage || (pr.passages[q.passage] && pr.passages[q.passage].html.length <= 1800 && !/\[\[\d+\]\]/.test(pr.passages[q.passage].html)));
    for (const spec of SAMPLE_TYPES[kind] || []) {
      if (out.length >= 5) break;
      for (const type of spec.split("|")) {
        const list = pr.questions.filter((q) => q.type === type && ok(q) && !used.has(q.passage || q.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
        if (!list.length) continue;
        const q = list[Math.floor(list.length * (kind === "mock" ? 0.71 : kind === "grammar" ? 0.55 : 0.37))];
        used.add(q.passage || q.id); out.push(q); break;
      }
    }
    return out;
  };
  const sEsc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sText = (o, code) => (o && typeof o === "object" ? o[code] : o) || "";
  const sExpl = (s) => sEsc(s).replace(/「[^「」\n]*」/g, (m) => `<span lang="ja">${m}</span>`).replace(/\n/g, "<br>");
  const sPlain = (h) => String(h || "").replace(/<rt>[\s\S]*?<\/rt>|<rp>[\s\S]*?<\/rp>/g, "").replace(/<u>([\s\S]*?)<\/u>/g, "「$1」").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/\[★\]/g, "＿★＿").replace(/\[_\]/g, "＿＿").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const sTextHtml = (src) => {
    let rows = [], out = "";
    const flush = () => { if (rows.length) out += `<div class="table-scroll"><table class="q-table">${rows.map((r, i) => `<tr>${r.map((c) => `<${i ? "td" : "th"}>${c.trim()}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table></div>`; rows = []; };
    for (const line of String(src).split("\n")) {
      if (/^\|/.test(line)) { rows.push(line.replace(/^\||\|$/g, "").split("|")); continue; }
      flush(); if (line) out += `<p>${line}</p>`;
    }
    flush();
    return out;
  };
  // Sample questions: pick → right/wrong, explanation opens, a link to a set
  // of that type. GA: sample_try (id, type, ok, n = which sample), sample_open
  // (explanation opened without picking), sample_next (went on to the set).
  const QS_JS = (en) => `<script>(function(){var r=document.currentScript.parentNode;function ev(n,p){try{if(window.gaEvent)window.gaEvent(n,p)}catch(e){}}
r.addEventListener('click',function(e){var b=e.target.closest('.qs-opt');if(b){var it=b.closest('.qs-item');if(it.classList.contains('qs-done'))return;var i=+b.getAttribute('data-i'),a=+it.getAttribute('data-ans'),ok=i===a;it.classList.add('qs-done');
it.querySelectorAll('.qs-opt').forEach(function(x){var k=+x.getAttribute('data-i');x.disabled=true;if(k===a)x.classList.add('qs-right');else if(k===i)x.classList.add('qs-wrong');});
var v=it.querySelector('.qs-verdict');v.hidden=false;v.className='qs-verdict '+(ok?'qs-v-ok':'qs-v-bad');v.textContent=ok?${JSON.stringify(en ? "✓ Right" : "✓ 答对了")}:${JSON.stringify(en ? "✗ The answer is " : "✗ 正确答案是 ")}+(a+1);
it.querySelectorAll('details').forEach(function(d){d.setAttribute('data-auto','1');d.open=true;});it.querySelectorAll('.qs-st').forEach(function(x){x.hidden=false;});it.querySelectorAll('.qs-sp').forEach(function(x){x.hidden=true;});var au=it.querySelector('audio');if(au&&!au.paused)au.pause();var nx=it.querySelector('.qs-next');if(nx)nx.hidden=false;
ev('sample_try',{id:it.getAttribute('data-id'),type:it.getAttribute('data-type'),ok:ok,n:[].indexOf.call(r.querySelectorAll('.qs-item'),it)+1});return;}
var l=e.target.closest('.qs-next a');if(l){ev('sample_next',{type:l.getAttribute('data-type')});}});
r.addEventListener('toggle',function(e){var d=e.target;if(d.tagName!=='DETAILS'||!d.open||d.getAttribute('data-auto'))return;var it=d.closest('.qs-item');if(it&&!it.classList.contains('qs-done'))ev(d.classList.contains('qs-ck-fold')?'sample_script':'sample_open',{id:it.getAttribute('data-id'),type:it.getAttribute('data-type')});},true);
r.addEventListener('play',function(e){var it=e.target.closest&&e.target.closest('.qs-item');if(it)ev('sample_listen',{id:it.getAttribute('data-id'),type:it.getAttribute('data-type')});},true);})();</script>`;
  const quizSamplesHtml = (qs, en, bundle, fold) => {
    if (!qs.length) return "";
    const L = (zh, e) => (en ? e : zh), code = en ? "en" : "zh", pr = bundle.practice;
    const items = qs.map((q, n) => {
      const ty = QUIZ_TYPES[q.type] || pr.types[q.type] || {};
      let body = "";
      if (q.ck) {
        const who = (s) => (en ? s : s.replace(/^M/, "男").replace(/^F/, "女"));
        // Listening (2026-11-26): the recording first, the transcript folded
        // until the reader answers (it gave the answer away when shown up front).
        const script = `<div class="qs-ck" lang="ja">${q.ck.scene ? `<p class="qs-nar">${q.ck.scene}</p>` : ""}${q.ck.question ? `<p class="qs-nar">${q.ck.question}</p>` : ""}<ul>${q.ck.lines.map((l) => `<li><b>${sEsc(who(l[0]))}</b> ${l[1]}</li>`).join("")}</ul></div>`;
        body += q.au && q.au.f
          ? `<audio class="qs-audio" controls preload="none" src="${AUDIO_BASE}/choukai/${sEsc(q.au.f)}"></audio><details class="qs-ck-fold"><summary>${L("听力原文", "Transcript")} <span class="qs-muted">${L("先听，答完会自动展开", "listen first — it opens once you answer")}</span></summary>${script}</details>`
          : script;
      } else {
        const P = q.passage && pr.passages[q.passage];
        if (P) body += `<div class="qs-passage" lang="ja">${P.intro ? `<p class="qs-nar">${P.intro}</p>` : ""}${sTextHtml(P.html)}</div>`;
        const stem = q.stem ? q.stem.replace(/\n/g, "<br>").replace(/\[★\]/g, '<span class="qs-slot">★</span>').replace(/\[_\]/g, '<span class="qs-slot"></span>') : q.q || "";
        if (stem) body += `<p class="qs-stem" lang="ja">${stem}</p>`;
      }
      // Options are buttons: pick one to see right/wrong and the explanation (QS_JS).
      // Spoken options (即時応答, 発話表現) are only heard: their text shows after answering.
      body += `<ol class="qs-opts" lang="ja">${q.options.map((o, i) => `<li><button type="button" class="qs-opt" data-i="${i}">${q.spoken && q.au ? `<span class="qs-sp">${L("选这个", "This one")}</span><span class="qs-st" hidden>${o}</span>` : o}</button></li>`).join("")}</ol>`;
      const okj = (i) => (q.okj && q.okj[i] ? `（${q.okj[i]}）` : "");
      let ans = q.type === "narabe"
        ? `<p><b>${L("★ 处：", "★ is ")}${q.answer + 1}</b> <span lang="ja">${q.options[q.answer]}</span></p>${q.order ? `<p lang="ja">${L("顺序：", "Order: ")}${q.order.map((i) => q.options[i]).join(" → ")}</p>` : ""}`
        : `<p><b>${L("答案：", "Answer: ")}${q.answer + 1}</b> <span lang="ja">${q.options[q.answer]}${okj(q.answer)}</span></p>`;
      if (q.full) ans += `<p class="qs-full" lang="ja">${q.full}</p>`;
      const tr = q.ck ? "" : typeof sText(q.tr, code) === "string" ? sText(q.tr, code) : "";
      if (tr) ans += `<p class="qs-tr">${sEsc(tr)}</p>`;
      ans += `<p>${sExpl(sText(q.why, code))}</p>`;
      const wrong = (q.wrong || []).map((w, i) => (w && sText(w, code) ? `<li><b lang="ja">${i + 1} ${q.options[i]}</b> — ${sExpl(sText(w, code))}</li>` : "")).join("");
      if (wrong && q.type !== "narabe") ans += `<ul>${wrong}</ul>`;
      const next = `<p class="qs-next" hidden><a href="?from=sample#type=${sEsc(q.type)}" data-type="${sEsc(q.type)}">${L(`再做一组「${sEsc(ty.zh || "")}」题 →`, `A set of ${sEsc(ty.en || "")} questions →`)}</a></p>`;
      const item = `<div class="qs-item" data-id="${sEsc(q.id)}" data-type="${sEsc(q.type)}" data-ans="${q.answer}"><p class="qs-type">${n + 1}. ${sEsc(en ? ty.en : ty.zh)} · <span lang="ja">${sEsc(ty.ja)}</span></p>${body}<p class="qs-verdict" hidden></p><details class="qs-ans"><summary>${L("看答案和解析", "Answer and explanation")}</summary>${ans}</details>${next}</div>`;
      // Folded (the practice page's guide): one row per sample, named by its item type.
      return fold ? `<details class="q-gd-row q-gd-s"><summary>${sEsc(en ? ty.en : ty.zh)} · <span lang="ja">${sEsc(ty.ja)}</span> <span class="q-gd-eg">${L("例题", "sample")}</span></summary>${item}</details>` : item;
    }).join("");
    if (fold) return items;
    return `<section class="quiz-about quiz-samples"><h2>${L("例题（附答案和解析）", "Sample questions with answers")}</h2><p>${L("从题库里抽的几道题：点一个选项，马上看对错和解析。完整的练习在上面开始。", "A few questions from the bank: pick an option to see if it's right and why. Start the full practice above.")}</p>${items}${QS_JS(en)}</section>`;
  };
  // schema.org Question for each sample (plain text, no furigana), with the
  // fields Google's Education Q&A report recommends.
  const quizSampleSchema = (qs, en, level) => qs.map((q, n) => {
    const code = en ? "en" : "zh", text = q.ck ? sPlain(q.ck.question || "") || (en ? "Choose the right reply." : "选出合适的回应。") : sPlain(q.stem || q.q || "");
    const ty = QUIZ_TYPES[q.type] || {}, tyName = (en ? ty.en : ty.zh) || q.type;
    const comment = (t) => ({ "@type": "Comment", text: String(t).replace(/\s+/g, " ").trim() });
    const why = sText(q.why, code), right = sPlain(q.options[q.answer]);
    const wrongWhy = (i) => (q.wrong && q.wrong[i] && sText(q.wrong[i], code)) || (en ? `Not this one: the answer is ${q.answer + 1} ${right}.` : `不对：正确答案是 ${q.answer + 1} ${right}。`);
    const ans = (i, why) => ({ "@type": "Answer", position: i, encodingFormat: "text/html", text: sPlain(q.options[i]), comment: comment(why) });
    return { "@type": "Question", name: `JLPT ${level} ${tyName} ${n + 1}`, eduQuestionType: "Multiple choice", encodingFormat: "text/html",
      text: text || sPlain(q.options.join(" / ")),
      comment: comment(`${tyName}${ty.ja ? ` · ${ty.ja}` : ""}`),
      assesses: `${tyName}${ty.ja ? ` (${ty.ja})` : ""}`,
      educationalAlignment: [
        { "@type": "AlignmentObject", alignmentType: "educationalSubject", targetName: en ? "Japanese language" : "日语" },
        { "@type": "AlignmentObject", alignmentType: "educationalLevel", educationalFramework: "JLPT", targetName: `JLPT ${level}` }],
      typicalAgeRange: "12-",
      suggestedAnswer: q.options.map((_, i) => i).filter((i) => i !== q.answer).map((i) => ans(i, wrongWhy(i))),
      acceptedAnswer: { ...ans(q.answer, why), answerExplanation: comment(why) } };
  });
  // Schema: what the page is, and where it sits (Home › level › page).
  const quizSchema = (level, kind, m, url, samples) => JSON.stringify([
    { "@context": "https://schema.org", "@type": kind === "cards" ? "LearningResource" : "Quiz", name: m.h1, description: m.desc, url, inLanguage: m.lang,
      educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: kind === "mock" ? "Practice test" : kind === "cards" ? "Flashcards" : kind === "listening" ? "Listening practice" : "Practice questions",
      about: { "@type": "Thing", name: "Japanese language" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE }, ...(samples && samples.length ? { hasPart: samples } : {}) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: m.home, item: SITE },
      { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
      { "@type": "ListItem", position: 3, name: m.crumb, item: url }] },
  ]).replace(/</g, "\\u003c");
  const withAbout = (m, level, kind, en, bundle, url) => {
    const qs = quizSamples(kind, bundle);
    return { ...m, about: kind === "practice" ? quizAbout(level, kind, en, bundle, quizSamplesHtml(qs, en, bundle, true)) : quizSamplesHtml(qs, en, bundle) + quizAbout(level, kind, en, bundle), schema: quizSchema(level, kind, { ...m, lang: en ? "en" : "zh-Hans", home: "jpnotes.dev" }, url, quizSampleSchema(qs, en, level)) };
  };
  // Counts in titles ("800+ Free Questions"): the pages ranking above ours name
  // their size (2026-11-27); rounded down so a few new questions don't churn titles.
  const plus = (n) => (n >= 100 ? `${Math.floor(n / 50) * 50}+` : String(n));
  // The 新闻 tab: one page per level and skill with the list of articles; an article opens in the page
  // (#ep120, site/articles.js) from dist/articles/<id>.<lang>.json. Reading shows the text and keeps the
  // translation folded; listening (…-news-audio, noindex: the same list) covers the text first.
  const ARTICLES = loadArticles();
  const AR_JS = fs.readFileSync(path.join(__dirname, "site", "articles.js"), "utf-8"), AR_HASH = require("crypto").createHash("md5").update(AR_JS).digest("hex").slice(0, 8);
  if (ARTICLES.length) {
    fs.mkdirSync(path.join(__dirname, "dist", "articles"), { recursive: true });
    fs.writeFileSync(path.join(__dirname, "dist", "articles.js"), AR_JS, "utf-8");
    await WORDS_LIB.init();
    for (const a of ARTICLES) {
      a.titleHtml = await furiganaText(kuro, a.title).then((h) => fixReadings(h).replace(/<rp>.*?<\/rp>/g, ""));
      // Words: the article's own list first (its meanings fit the story), then the site's dictionary.
      const key = `article:${a.id}`, own = new Map(a.words.map((w) => [w[0], w])), text = (h) => h.replace(/<rt>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
      const lines = a.s.map((x) => text(x.ja)); WORDS_LIB.wordsOf(key, lines);
      const dict = WORDS_LIB.dictionary(key), known = (k) => { const e = dict[k]; return own.has(k) || (typeof e === "string" ? Array.isArray(dict[e]) && !!dict[e][1] : !!(e && e[1])); };
      a.wsp = lines.map((line) => {
        const hit = [];
        for (const w of a.words) for (let at = -1; (at = line.indexOf(w[0], at + 1)) >= 0;) hit.push([at, w[0], w[0]]);
        let from = 0;
        for (const [sf, lemma] of WORDS_LIB.spansOf(line)) { const at = line.indexOf(sf, from); if (at < 0) continue; from = at + sf.length; if (known(lemma)) hit.push([at, sf, lemma]); }
        hit.sort((x, y) => x[0] - y[0] || y[1].length - x[1].length);
        let end = 0; return hit.filter((h) => h[0] >= end && ((end = h[0] + h[1].length), true)).map((h) => [h[1], h[2]]);
      });
      const used = new Set(a.wsp.flat().map((w) => w[1]).concat(a.words.map((w) => w[0])));
      for (const code of ["zh", "en"]) {
        const w = {}, put = (k) => { const o = own.get(k), e = dict[k]; if (w[k]) return; if (o) w[k] = [o[1], o[code === "zh" ? 2 : 3]]; else if (typeof e === "string") { w[k] = e; put(e); } else if (e) w[k] = [e[0], e[1][code]].concat(e[2] ? [e[2][code]] : []); };
        used.forEach(put);
        fs.writeFileSync(path.join(__dirname, "dist", "articles", `${a.id}.${code}.json`), JSON.stringify({ id: a.id, t: a.titleHtml, tr: a[code], v: a.words.map((x) => x[0]), k: a.talk || 0, q: a.quiz || [], s: a.s.map((x, i) => [x.ja, x[code], x.t[0], x.t[1], a.wsp[i]]), w }));
      }
    }
    console.log(`  Generated dist/articles/ (${ARTICLES.length} articles)`);
  }
  const writeArticlePages = async (level, { navLinks, renderQuiz }) => {
    const lv = level.toLowerCase(), list = ARTICLES.filter((a) => a.lv === ARTICLE_LEVELS[lv]), n = list.length, FIRST = 20, jaOnly = /^N[123]$/.test(level);
    if (!n) throw new Error(`no articles for ${level}`);
    for (const mode of ["read", "listen"]) for (const lang of PAGE_LANGS) {
      const listen = mode === "listen", id = listen ? `${lv}-news-audio` : `${lv}-news`, en = lang.code !== "zh", code = en ? "en" : "zh", T = (a, b) => (en ? b : a), v = langVariant(id, lang);
      const min = (a) => { const s = Math.round((a.s[a.s.length - 1].t[1] - a.s[0].t[0]) / NEWS_RATE[lv]); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
      const chars = (a) => a.s.reduce((c, x) => c + x.ja.replace(/<rt>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "").length, 0);
      const rowOf = (a) => `<li data-id="${a.id}" data-at="${a.s[0].t[0]}"><a href="#${a.id}"><span class="ar-t" lang="ja">${a.titleHtml}</span><span class="ar-s">${gaEsc(a[code])}</span><span class="ar-m">${[a.date.replace(/-/g, "."), listen ? min(a) : T(`${chars(a)} 字`, `${chars(a)} characters`)].join(" · ")}</span></a><button type="button" class="ar-pb" aria-label="${T("播放", "Play")}">▶</button></li>`;
      fs.writeFileSync(path.join(__dirname, "dist", "articles", `${id}.${code}.json`), JSON.stringify(list.map((a) => [a.id, rowOf(a)])));
      const hash = require("crypto").createHash("md5").update(list.map(rowOf).join("")).digest("hex").slice(0, 8);
      const aud = T(jaOnly ? "全日语" : "慢速朗读", jaOnly ? "all in Japanese" : "read slowly");
      const N = n >= 20 ? `${Math.floor(n / 10) * 10}+` : n;   // the list grows every day; the titles shouldn't change with it
      const m = listen ? {
        title: T(`${level} 日语新闻听力 - ${N} 篇，${aud}，先听再看原文`, `${level} Japanese News Listening — ${N} Stories with Text and Audio`),
        desc: T(`${N} 篇适合 ${level} 的日语新闻，${aud}，每篇${jaOnly ? "三四" : "两"}分钟左右。先听，再对照带假名的原文和中文翻译。`, `${N} Japanese news stories for ${level}, ${aud}, about ${jaOnly ? "four" : "two"} minutes each. Listen first, then check the text with furigana and English.`),
        h1: T(`${level} 听新闻`, `${level} news listening`), crumb: T(`${level} 听新闻`, `${level} news (audio)`),
        lead: jaOnly ? T("新闻加解说，全程日语，三四分钟一篇。先听一遍，再打开文字对照。", "The news and a talk about it, all in Japanese, about four minutes each. Listen once, then open the text.") : T("每篇两分钟左右。先听一遍，再打开文字对照。", "About two minutes each. Listen once, then open the text."),
      } : {
        title: T(`${level} 日语新闻阅读 - ${N} 篇，带假名、翻译和朗读`, `${jaOnly ? "" : "Easy "}Japanese News for ${level} Reading — ${N} Stories with Furigana & Audio`),
        desc: T(`${N} 篇适合 ${level} 的日语新闻：汉字标假名，逐句中文翻译，有朗读，生词点一下就能查、能收藏。${jaOnly ? "每篇还有日语解说和三道问答。" : ""}免费。`, `${N} Japanese news stories for ${level}: furigana, a translation for every sentence, audio, and tap-to-look-up words.${jaOnly ? " Each comes with a talk in Japanese and three questions." : ""} Free.`),
        h1: T(`${level} 读新闻`, `${level} news reading`), crumb: T(`${level} 读新闻`, `${level} news`),
        lead: jaOnly ? T("真实新闻加日语解说，最后用日语答三道题。", "Real news with a talk about it in Japanese, then three questions to answer.") : T("用简单日语写的真实新闻，两三分钟读完一篇。", "Real news in easy Japanese, two or three minutes each."),
      };
      const chips = [["", T("全部", "All")], ["new", T("没读过", "Unread")]];
      const body = `<div id="ar" data-mode="${mode}" data-lv="${level}" data-rate="${NEWS_RATE[lv]}" data-en="${en ? 1 : 0}" data-src="${SITE_PATH}articles/" data-list="${SITE_PATH}articles/${id}.${code}.json?v=${hash}" data-mp3="https://audio.jpnotes.dev/podcast/" data-pod="https://podcast.jpnotes.dev/${en ? "" : "zh/"}" data-n="${n}">
<div id="ar-list"><div class="ar-f" role="group" aria-label="${T("筛选", "Filter")}">${chips.map((c, i) => `<button type="button" data-f="${c[0]}" aria-pressed="${i === 0}">${c[1]}</button>`).join("")}</div>
<ol class="ar-l">${list.slice(0, FIRST).map(rowOf).join("\n")}</ol>${n > FIRST ? `<button type="button" class="ar-more">${T("再显示 20 篇", "Show 20 more")}</button>` : ""}</div>
<article id="ar-view" hidden></article></div>${extHint("news", !en, SITE_PATH)}
<div id="wt" hidden data-src="${SITE_PATH}articles/none.json" data-en="${en ? 1 : 0}" data-lv="${lv}" data-via="article"></div><script src="${SITE_PATH}word-tip.js?v=${WT_JS_HASH}" defer></script><script src="${SITE_PATH}articles.js?v=${AR_HASH}" defer></script>`;
      const more = T(`文章来自本站的播客 <a href="https://podcast.jpnotes.dev/zh/${jaOnly ? "nihongo/" : ""}">${jaOnly ? "日本語で聞くニュース" : "Japanese Daily News"}</a>。${jaOnly ? "" : "想听逐句讲解，点文章末尾的链接。"}`, `The stories come from our podcast <a href="https://podcast.jpnotes.dev/${jaOnly ? "nihongo/" : ""}">${jaOnly ? "日本語で聞くニュース" : "Japanese Daily News"}</a>.${jaOnly ? "" : " Each one links to its episode, which explains it sentence by sentence."}`);
      const schema = JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["jpnotes.dev", SITE], [level, `${SITE}${level}/`], [m.crumb, v.url]].map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x[0], item: x[1] })) });
      writeLangPage(id, lang, localizePage(renderQuiz(lang, { ...m, nav: navLinks(id, en), body, more, schema, noindex: true }, v, level, null).replace("</style>", `${minifyCss(AR_CSS)}</style>`), lang, localizedPageIds));
      // All news pages (read + listen, all levels) stay noindex and out of sitemap.xml / llms.txt.
    }
    console.log(`  Generated dist/${lv}-news/ + ${lv}-news-audio/ (${n} articles)`);
  };
  for (const [level, { practice, mocks }] of Object.entries(quizBundles)) {
    const lv = level.toLowerCase();
    const practiceId = `${lv}-practice`, mockId = `${lv}-mock-test`, cardsId = `${lv}-cards`, listeningId = `${lv}-listening`;
    const hasCk = ckLevels.includes(level);
    const gaId = `${lv}-grammar-audio`, gaFile = path.join(__dirname, "questions", "grammar-audio", `${lv}.json`), hasGa = fs.existsSync(gaFile);
    const vlId = `${lv}-vocabulary-list`, vlFile = path.join(__dirname, "questions", "vocab-list", `${lv}.json`), hasVl = fs.existsSync(vlFile);
    const kjId = `${lv}-kanji`, kjFile = path.join(__dirname, "questions", "kanji", `${lv}.json`), hasKj = fs.existsSync(kjFile);
    const wlId = `${lv}-words`;
    // A language whose track isn't made yet (tools/vocab-audio.py --lang=…) gets no page and no link.
    const vlLangs = hasVl ? Object.keys(JSON.parse(fs.readFileSync(vlFile, "utf-8")).tracks) : [];
    // The pages link to each other (when the other one exists).
    const navLinks = (here, en) => [
      here !== practiceId && `<a href="${SITE_PATH}${practiceId}/">✍ ${en ? "Practice by question type" : "按题型练习"}</a>`,
      here !== listeningId && hasCk && `<a href="${SITE_PATH}${listeningId}/">🎧 ${en ? `${level} listening practice` : `${level} 听力练习`}</a>`,
      ...SUBSET_PAGES.filter((p) => p.levels.includes(level) && here !== `${lv}-${p.id}`).map((p) => `<a href="${SITE_PATH}${lv}-${p.id}/">${p.ic} ${en ? `${level} ${p.en.toLowerCase()} practice` : `${level} ${p.zh}练习`}</a>`),
      here !== mockId && mocks.length && `<a href="${SITE_PATH}${mockId}/">⏱ ${en ? `Timed ${level} mock test` : `${level} 模拟题（计时）`}</a>`,
      here !== cardsId && `<a href="${SITE_PATH}${cardsId}/">🗂 ${en ? "Grammar flashcards" : "语法卡片（在线背）"}</a>`,
      here !== gaId && hasGa && `<a href="${SITE_PATH}${gaId}/">🎧 ${en ? `${level} grammar audio` : `${level} 语法听读`}</a>`,
      here !== vlId && vlLangs.includes(en ? "en" : "zh") && `<a href="${SITE_PATH}${vlId}/">📚 ${en ? `${level} vocabulary list` : `${level} 高频词汇`}</a>`,
      here !== wlId && WORDS_LIVE && `<a href="${SITE_PATH}${wlId}/?tab=list">🔤 ${en ? `All ${level} words` : `${level} 单词表`}</a>`,
      here !== kjId && hasKj && `<a href="${SITE_PATH}${kjId}/">漢 ${en ? `${level} kanji list` : `${level} 汉字表`}</a>`,
    ].filter(Boolean).join(" ");
    // 生词本 dictionary (build-words.js) in its own file, fetched on the first
    // word tap; each page language's bundle carries its own copy's address.
    if (practice.words) { practice.wsrc = writeQuizDataByLang(`${lv}-words.json`, practice.words); delete practice.words; }
    const src = writeQuizDataByLang(`${lv}.json`, practice);
    // question id → its grammar point (first non-vocabulary ref), every level in
    // one small file: /my-grammar/ finds the points a reader keeps missing.
    for (const q of practice.questions) { const r = (q.refs || []).find((x) => !/#vocab$/.test(x)); if (r) QREFS[q.id] = r; }
    const count = practice.questions.length;
    const meta = {
      en: {
        title: `JLPT ${level} Practice Test — ${plus(count)} Free Questions, No Sign-up`,
        desc: `Free JLPT ${level} practice: ${count} exam-style questions — ${ckLevels.includes(level) ? "listening with audio, " : ""}kanji, vocabulary, grammar and reading — with an explanation for every option.`,
        h1: `JLPT ${level} Practice Test`, crumb: `${level} Practice`,
        lead: `Exam-style ${level} questions in every format of the test${ckLevels.includes(level) ? ", listening included" : " except listening"}. Each comes with a full explanation, and the ones you miss are scheduled for review automatically.`,
        nav: navLinks(practiceId, true),
      },
      zh: {
        title: `JLPT ${level} 练习题在线做（免费 ${plus(count)} 道）- 题型同真题${ckLevels.includes(level) ? "，含听力" : ""}，免注册`,
        desc: `免费 JLPT ${level} 练习：${count} 道仿真题，覆盖${ckLevels.includes(level) ? "听力（带音频）、" : ""}汉字读音、词汇、语法、句子排序和阅读，即时判分，每个错误选项都有解析，错题本按间隔重复自动复习。`,
        h1: `JLPT ${level} 练习题`, crumb: `${level} 练习`,
        lead: `${ckLevels.includes(level) ? "覆盖 " : "除听力外覆盖 "}${level} 考试的全部题型${ckLevels.includes(level) ? "（含听力）" : ""}，配有详细解析。系统会根据你的答题情况，自动安排错题复习。`,
        nav: navLinks(practiceId, false),
      },
    };
    for (const lang of PAGE_LANGS) {
      writeLangPage(practiceId, lang, localizePage(renderQuiz(lang, withAbout(meta[lang.code], level, "practice", lang.code === "en", quizBundles[level], langVariant(practiceId, lang).url), langVariant(practiceId, lang), level, `data-src="${src[lang.code]}"`, src[lang.code]), lang, localizedPageIds));
    }
    quizPageIds.push(practiceId);
    console.log(`  Generated dist/${practiceId}/ (${count} questions${QUIZ_PUBLIC ? "" : ", not public"})`);
    // Listening practice: the same app on the listening questions only, a page of
    // its own because "JLPT N5 listening" is what people search for.
    if (hasCk) {
      const ckTypes = Object.fromEntries(Object.entries(practice.types).filter(([, t]) => t.g === "choukai"));
      const ckQs = practice.questions.filter((q) => ckTypes[q.type]);
      const ckIds = new Set(ckQs.map((q) => q.passage).filter(Boolean));
      const ckSrc = writeQuizDataByLang(`${lv}-listening.json`, { ...practice, types: ckTypes, questions: ckQs,
        passages: Object.fromEntries(Object.entries(practice.passages || {}).filter(([id]) => ckIds.has(id))) });
      (partSrc[level] = partSrc[level] || {}).choukai = ckSrc;
      const recs = new Set(ckQs.map((q) => q.passage || q.id)).size;
      const ckMeta = {
        en: {
          title: `JLPT ${level} Listening Practice — ${recs} Free Audio Questions`,
          desc: `Free JLPT ${level} listening practice: ${recs} recordings in every test format, with replayable audio, transcripts with furigana, and every option explained. No sign-up.`,
          h1: `JLPT ${level} Listening Practice`, crumb: `${level} Listening`,
          lead: `Every listening format of the ${level}, with transcripts and explanations.`,
          nav: navLinks(listeningId, true),
        },
        zh: {
          title: `JLPT ${level} 听力练习 - ${recs} 段在线听力题，带音频、原文和解析`,
          desc: `免费 JLPT ${level} 听力在线练习：${recs} 段录音，覆盖真考的全部听力题型，可反复播放，答完看带振假名和翻译的原文，每个选项都有解析。`,
          h1: `JLPT ${level} 听力练习`, crumb: `${level} 听力`,
          lead: `${level} 听力的全部题型，答完看原文和解析。`,
          nav: navLinks(listeningId, false),
        },
      };
      for (const lang of PAGE_LANGS) {
        writeLangPage(listeningId, lang, localizePage(renderQuiz(lang, withAbout(ckMeta[lang.code], level, "listening", lang.code === "en", quizBundles[level], langVariant(listeningId, lang).url), langVariant(listeningId, lang), level, `data-src="${ckSrc[lang.code]}"`, ckSrc[lang.code]), lang, localizedPageIds));
      }
      quizPageIds.push(listeningId);
      console.log(`  Generated dist/${listeningId}/ (${ckQs.length} listening questions)`);
    }
    for (const p of SUBSET_PAGES.filter((x) => x.levels.includes(level))) {
      const pageId = `${lv}-${p.id}`, reading = p.id === "reading";
      const subTypes = Object.fromEntries(Object.entries(practice.types).filter(([, t]) => t.g === p.group));
      const subQs = practice.questions.filter((q) => subTypes[q.type]);
      const pIds = new Set(subQs.map((q) => q.passage).filter(Boolean));
      const subSrc = writeQuizDataByLang(`${pageId}.json`, { ...practice, page: p.id, types: subTypes, questions: subQs,
        passages: Object.fromEntries(Object.entries(practice.passages || {}).filter(([id]) => pIds.has(id))) });
      (partSrc[level] = partSrc[level] || {})[p.group] = subSrc;
      const pageMeta = p.id === "grammar" ? {
        en: { title: `JLPT ${level} Grammar Practice — ${plus(subQs.length)} Free Questions with Explanations`,
          desc: `Free JLPT ${level} grammar practice: ${subQs.length} exam-style questions — fill in the blank, ${level === "N1" ? "" : "particles, "}sentence order (★) and text grammar — with every option explained. No sign-up.`,
          h1: `JLPT ${level} Grammar Practice`, crumb: `${level} Grammar practice`,
          lead: `Every grammar item type of the ${level}, each explained and linked to its lesson.`, nav: navLinks(pageId, true) },
        zh: { title: `JLPT ${level} 语法练习 - ${plus(subQs.length)} 道在线语法题，附详细解析`,
          desc: `免费 JLPT ${level} 语法在线练习：${subQs.length} 道仿真题，覆盖语法选择、${level === "N1" ? "" : "助词填空、"}句子排序（★）和文章语法，每个选项都有解析，并链到对应课文。`,
          h1: `JLPT ${level} 语法练习`, crumb: `${level} 语法练习`,
          lead: `${level} 语法的全部题型，每题都有解析，并链到对应的课文。`, nav: navLinks(pageId, false) },
      } : reading ? {
        en: { title: `JLPT ${level} Reading Practice — ${pIds.size} Free Passages with Translations`,
          desc: `Free JLPT ${level} reading practice: ${pIds.size} original passages in every test format, with full translations and every option explained. No sign-up.`,
          h1: `JLPT ${level} Reading Practice`, crumb: `${level} Reading`,
          lead: `Every reading format of the ${level}, with explanations and full translations.`, nav: navLinks(pageId, true) },
        zh: { title: `JLPT ${level} 阅读练习 - ${pIds.size} 篇在线阅读题，带全文翻译和解析`,
          desc: `免费 JLPT ${level} 阅读在线练习：${pIds.size} 篇原创文章，覆盖真考的全部阅读题型，答完看全文翻译，每个选项都有解析。`,
          h1: `JLPT ${level} 阅读练习`, crumb: `${level} 阅读`,
          lead: `${level} 阅读的全部题型，答完看解析和全文翻译。`, nav: navLinks(pageId, false) },
      } : {
        en: { title: `JLPT ${level} Vocabulary Practice — ${plus(subQs.length)} Free Kanji & Word Questions`,
          desc: `Free JLPT ${level} vocabulary practice: ${subQs.length} exam-style questions on kanji readings, writing and word use, with every option explained. No sign-up.`,
          h1: `JLPT ${level} Vocabulary Practice`, crumb: `${level} Vocabulary`,
          lead: `Kanji readings, writing, word choice and more, every option explained.`, nav: navLinks(pageId, true) },
        zh: { title: `JLPT ${level} 词汇练习 - ${plus(subQs.length)} 道文字词汇在线题，附详细解析`,
          desc: `免费 JLPT ${level} 文字词汇在线练习：${subQs.length} 道仿真题，覆盖汉字读音、汉字写法和词语运用，每个选项都有解析。`,
          h1: `JLPT ${level} 词汇练习`, crumb: `${level} 词汇`,
          lead: `汉字读音、写法、选词等全部题型，每题都有解析。`, nav: navLinks(pageId, false) },
      };
      for (const lang of PAGE_LANGS) {
        writeLangPage(pageId, lang, localizePage(renderQuiz(lang, withAbout(pageMeta[lang.code], level, p.id, lang.code === "en", quizBundles[level], langVariant(pageId, lang).url), langVariant(pageId, lang), level, `data-src="${subSrc[lang.code]}"`, subSrc[lang.code]), lang, localizedPageIds));
      }
      quizPageIds.push(pageId);
      console.log(`  Generated dist/${pageId}/ (${subQs.length} questions)`);
    }
    // Flashcards: the data is written by build-anki.js (it runs after this).
    const cardsMeta = {
      en: {
        title: `JLPT ${level} Grammar Flashcards Online — Spaced Repetition, Free`,
        desc: `Free JLPT ${level} grammar flashcards: meaning, examples with furigana and audio, and Anki-style spaced repetition in your browser. No app or account.`,
        h1: `JLPT ${level} Grammar Flashcards`, crumb: `${level} Flashcards`,
        lead: `One card per grammar point. They come back just before you'd forget them.`,
        nav: navLinks(cardsId, true),
      },
      zh: {
        title: `JLPT ${level} 语法卡片在线背 - 间隔重复，免费`,
        desc: `在线背 JLPT ${level} 全部语法点：含义、带振假名和发音的例句，按 Anki 式间隔重复安排复习，浏览器里直接用，无需下载 App、无需注册。`,
        h1: `JLPT ${level} 语法卡片`, crumb: `${level} 卡片`,
        lead: `每个语法点一张卡，快忘的时候会再出现。`,
        nav: navLinks(cardsId, false),
      },
    };
    for (const lang of PAGE_LANGS) {
      writeLangPage(cardsId, lang, localizePage(renderQuiz(lang, withAbout(cardsMeta[lang.code], level, "cards", lang.code === "en", quizBundles[level], langVariant(cardsId, lang).url), langVariant(cardsId, lang), level, `data-mode="cards" data-src="${SITE_PATH}quiz/${lv}-cards.json"`), lang, localizedPageIds));
    }
    quizPageIds.push(cardsId);
    // Grammar audio: every grammar point of the lessons read aloud — pattern,
    // meaning (in the page's language), two examples — as one mp3 per language on
    // the audio host. Text + timing: questions/grammar-audio/{lv}.json, written by
    // tools/grammar-audio.py from the flashcard data; player: site/grammar-audio.js.
    if (hasGa) {
      const ga = JSON.parse(fs.readFileSync(gaFile, "utf-8")), n = ga.items.length;
      gaExam(ga.items, level);
      // Japanese explanations of each point ({ key: text }, written by Claude
      // subagents 2026-11-24), shown by the 意思：日本語 switch, with furigana.
      const gaJaFile = path.join(__dirname, "questions", "grammar-audio", "src", "ja.json");
      const gaJa = fs.existsSync(gaJaFile) ? JSON.parse(fs.readFileSync(gaJaFile, "utf-8")) : {};
      // A key used by two points (two senses of 〜そうだ) takes "key#2" for the second.
      const gaSeen = {};
      for (const it of ga.items) {
        const n = (gaSeen[it.key] = (gaSeen[it.key] || 0) + 1), text = gaJa[n > 1 ? `${it.key}#${n}` : it.key] || gaJa[it.key];
        if (text) it.meanJa = fixReadings(await furiganaText(kuro, text));   // same corrections as the lessons
      }
      ga.words = await pageWords(gaId, ga.items);
      const gaMeta = {
        en: {
          title: `JLPT ${level} Grammar Audio — All ${n} Patterns with Example Sentences, Free`,
          desc: `Listen to every JLPT ${level} grammar point: the pattern, its meaning in English and two example sentences with translations, read aloud. Play it all like a podcast, or one sentence at a time.`,
          h1: `JLPT ${level} Grammar Audio`, crumb: `${level} Grammar audio`,
          lead: `${n} grammar points, read aloud with examples. Tap any line to start there.`,
          more: `All ${n} grammar points of the ${level} lessons, read aloud: pattern → meaning → example → translation, two examples each, with how it attaches and what it's confused with. Play it all on the way to work, or tap any line to hear just that one.`,
          nav: navLinks(gaId, true),
        },
        zh: {
          title: `JLPT ${level} 语法听读 - ${n} 个语法点带例句朗读，可整体播放`,
          desc: `JLPT ${level} 全部 ${n} 个语法点的朗读：语法、中文意思、两个例句和翻译，像播客一样整体连播，也可以一句一句听、单句循环。免费，无需注册。`,
          h1: `JLPT ${level} 语法听读`, crumb: `${level} 语法听读`,
          lead: `${n} 个语法点，连例句一起朗读。点任意一行，从那里开始听。`,
          more: `${level} 课程里的全部 ${n} 个语法点，按「语法 → 意思 → 例句 → 翻译」朗读，每个语法点两个例句，附接续和易混语法。通勤时整体连播，或者点任意一句只听那一句。`,
          nav: navLinks(gaId, false),
        },
      };
      for (const lang of PAGE_LANGS) {
        const code = lang.code === "zh" ? "zh" : "en", en = code === "en", m = gaMeta[lang.code], v = langVariant(gaId, lang), tr = ga.tracks[code];
        const body = grammarAudioBody(ga, code, gaId);
        const dur = Math.round(tr.duration), iso = `PT${Math.floor(dur / 60)}M${dur % 60}S`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Audio", timeRequired: iso,
            teaches: ga.items.slice(0, 30).map((it) => it.term).join(", "),
            about: { "@type": "Thing", name: "Japanese grammar" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE },
            audio: { "@type": "AudioObject", name: m.h1, contentUrl: /^https?:/.test(AUDIO_BASE) ? `${AUDIO_BASE}/${tr.src}` : `${SITE}${AUDIO_BASE.replace(/^\//, "")}/${tr.src}`, encodingFormat: "audio/mpeg", duration: iso, inLanguage: ["ja", en ? "en" : "zh-Hans"] } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        const nav = `${m.nav} <a href="${SITE_PATH}grammar-audio/">🎧 ${en ? "Grammar audio for every level" : "各级别语法听读"}</a>`;
        writeLangPage(gaId, lang, localizePage(renderQuiz(lang, { ...m, nav, body, schema }, v, level, null), lang, localizedPageIds));
      }
      quizPageIds.push(gaId);
      console.log(`  Generated dist/${gaId}/ (${n} grammar points)`);
    }
    // Vocabulary list: the words the real JLPT tested at this level, most-tested
    // first (questions/vocab-list/{lv}.json from tools/vocab-audio.py: meaning,
    // an original example, timing), read aloud with the grammar-audio player;
    // ＋ puts a word into the reader's word list (jp_quiz_v1.words, synced).
    if (hasVl) {
      const vl = JSON.parse(fs.readFileSync(vlFile, "utf-8")), n = vl.items.length;
      const items = [];
      for (const w of vl.items) {
        const ja = fixReadings(await furiganaText(kuro, w.ex.ja.replace(/\*\*/g, "")));
        const html = markWord(ja, (w.ex.ja.match(/\*\*(.+?)\*\*/) || [])[1] || "");
        items.push({ lesson: `g${w.group}`.replace("+", "p"), term: w.w, r: w.r, n: w.n, mean: w.mean, read: 1, exam: [],
          ex: [{ ja: html, zh: w.ex.zh, en: w.ex.en }] });
      }
      const ga = { items, tracks: vl.tracks };
      ga.words = await pageWords(vlId, items, Object.fromEntries(vl.items.map((w) => [w.w, { r: w.r, zh: w.mean.zh, en: w.mean.en }])));
      const gN = (g) => items.filter((x) => x.lesson === g).length;
      const groupOf = (en) => (it) => it.lesson === "g3p"
        ? { chip: en ? "3+×" : "3 次+", label: en ? "Tested 3+ times" : "真题考过 3 次以上", sub: en ? `${gN("g3p")} words` : `${gN("g3p")} 个词` }
        : it.lesson === "g2" ? { chip: en ? "2×" : "2 次", label: en ? "Tested twice" : "真题考过 2 次", sub: en ? `${gN("g2")} words` : `${gN("g2")} 个词` }
          : { chip: en ? "1×" : "1 次", label: en ? "Tested once" : "真题考过 1 次", sub: en ? `${gN("g1")} words` : `${gN("g1")} 个词` };
      const head = (en) => (it, g, no) => `<p class="ga-hd"><span class="ga-no">${no}</span><span class="ga-ln ga-g" data-l="${g}" lang="ja">${gaEsc(it.term)}</span><span class="vl-r" lang="ja">${gaEsc(it.r)}</span>` +
        `<span class="ga-exam">${en ? `${it.n}× on the test` : `考过 ${it.n} 次`}</span>` +
        `<button type="button" class="vl-add" data-w="${gaEsc(it.term)}" data-r="${gaEsc(it.r)}" data-m="${gaEsc(it.mean[en ? "en" : "zh"])}" aria-pressed="false">${en ? "＋ Word list" : "＋ 生词本"}</button></p>`;
      const vlMeta = {
        en: {
          title: `JLPT ${level} Vocabulary List — ${n} Words from Real Past Tests, with Audio`,
          desc: `The ${n} words real JLPT ${level} tests have asked in the vocabulary section (2010–2026), most-tested first: reading, meaning, an example sentence with translation, all read aloud. Add any word to your word list.`,
          h1: `JLPT ${level} Vocabulary List`, crumb: `${level} Vocabulary list`,
          lead: `All ${n} words the real ${level} tests have asked since 2010, most frequent first.`,
          more: `Every word the ${level} vocabulary section has tested since 2010, ${n} in all, grouped by how often it came up. Each has its reading, meaning and an example sentence, all read aloud. Start with Quick sort: one card per word, the ones you don't know go into your word list. Then play only those, like a podcast, and review them with flashcards.`,
          nav: navLinks(vlId, true),
        },
        zh: {
          title: `JLPT ${level} 高频词汇表 - 历年真题考过的 ${n} 个词，带例句朗读`,
          desc: `JLPT ${level} 文字词汇部分 2010–2026 年真题考过的 ${n} 个词，按考过次数排序：读音、中文意思、例句和翻译，全部可以朗读连播，一键加入生词本背诵。`,
          h1: `JLPT ${level} 高频词汇`, crumb: `${level} 高频词汇`,
          lead: `2010 年以来真题考过的 ${n} 个词，考得多的在前。`,
          more: `2010 年以来 ${level} 文字词汇部分考过的全部 ${n} 个词，按考过的次数分组。每个词有读音、意思和例句，全部朗读。先用「快速筛词」一张卡一张卡过，不认识的自动进生词本；再只连播这些生词，像听播客一样，最后用背单词巩固。`,
          nav: navLinks(vlId, false),
        },
      };
      const vlCss = `<style>.vl-r{color:var(--text-muted);font-size:.95rem}.vl-add{margin-left:auto;font:inherit;font-size:.8rem;padding:.15rem .65rem;border-radius:14px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer;white-space:nowrap}.vl-add[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.vl-wl{font-size:.85rem;margin:.55rem 0 0;color:var(--text-muted)}#vl-pages select{flex:1;min-width:0}#vl-pages [data-pgt]{min-width:2.2rem;font-size:1rem;line-height:1}#vl-sort,#vl-mine{flex:1;white-space:nowrap}.vl-badge{display:inline-block;margin-left:.3rem;padding:0 .45rem;border-radius:10px;background:rgba(0,0,0,.14);font-weight:600}.ga-toc[hidden]{display:none}#vl-q-in,#vl-f,#vl-pages select,#vl-pages button,#vl-sort,#vl-mine{min-height:2.3rem}
.vl-set{margin:.6rem 0 0;border:1px solid var(--border,#ccc);border-radius:9px;padding:.15rem .7rem}.vl-set>summary{cursor:pointer;font-size:.85rem;color:var(--text-muted);padding:.4rem 0;list-style-position:inside}.vl-set[open]{padding-bottom:.6rem}.vl-set .ga-row{flex-wrap:wrap}.vl-lb{font-size:.78rem;color:var(--text-muted);width:2.4rem;flex:0 0 auto}#vl .ga-row{margin-top:.55rem}#vl-sort{background:var(--ui)!important;color:var(--ui-on)!important;border-color:var(--ui)!important;font-weight:600}
#vl-q-in{flex:1;min-width:8rem;font:inherit;font-size:.85rem;padding:.3rem .6rem;border-radius:7px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit}.ga-it.vl-hit{box-shadow:0 0 0 2px var(--ui)}#vl-pnav{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin:1rem 0}#vl-pnav[hidden]{display:none}#vl-pnav button{font:inherit;font-size:.9rem;padding:.45rem .9rem;border-radius:8px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:var(--ui);cursor:pointer}#vl-pnav button:disabled{opacity:.4;cursor:default}#vl-pinfo{font-size:.85rem;color:var(--text-muted)}.ga-lh small{white-space:nowrap}
#vl-msg{font-size:.85rem;background:var(--chip-bg);border-radius:8px;padding:.4rem .6rem;margin:.5rem 0 0}#vl-empty{color:var(--text-muted);text-align:center;padding:2rem 0}
.ga-it.vl-kn{opacity:.6}.ga-it.vl-kn .ga-hd::after{content:"${"✓"}";color:var(--text-muted);font-size:.8rem;order:9}
#ga.vl-hr .vl-r,#ga.vl-hr .ga-ex rt{filter:blur(4px)}#ga.vl-hr .vl-r:hover,#ga.vl-hr .ga-ex:hover rt{filter:none}
html.vl-open{overflow:hidden}#vl-q{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:1rem}#vl-q[hidden]{display:none}
#vl-qbox{background:var(--bg);border-radius:16px;width:100%;max-width:460px;padding:1rem 1.1rem 1.1rem;box-shadow:0 10px 40px rgba(0,0,0,.25)}
.vl-qtop{display:flex;align-items:center;gap:.6rem;font-size:.85rem;color:var(--text-muted)}.vl-qtop button{font:inherit;border:0;background:none;color:inherit;font-size:1.2rem;cursor:pointer}#vl-qp{margin-right:auto}#vl-qsay{display:none}.vl-flip:not(.vl-done) #vl-qsay{display:inline}
#vl-qcard{display:block;width:100%;min-height:15rem;margin:.6rem 0 .8rem;border:1px solid var(--border,#ddd);border-radius:12px;background:var(--surface-2,transparent);color:inherit;font:inherit;cursor:pointer;padding:1.2rem 1rem;text-align:center}
#vl-qcard{font-weight:400}#vl-qb b.cl{color:var(--accent);font-weight:700}#vl-qw{font-size:2.2rem;font-weight:700;margin:.6rem 0}.vl-done #vl-qw{font-size:1.3rem}#vl-qb{display:none;text-align:left}.vl-flip #vl-qb{display:block}.vl-flip .vl-qhint{display:none}
.vl-qhint{color:var(--text-muted);font-size:.85rem;margin-top:2.5rem}.vl-qr{text-align:center;font-size:1.15rem;margin:.2rem 0}.vl-qm{text-align:center;margin:.3rem 0 .6rem}
.vl-qbtn{display:flex;gap:.6rem}.vl-qbtn button{flex:1;font:inherit;font-size:1rem;padding:.7rem;border-radius:10px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit;cursor:pointer}
#vl-qno{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.vl-done .vl-qbtn{display:none}#vl-qundo{flex:0 0 auto}.vl-qkeys{font-size:.75rem;color:var(--text-muted);text-align:center;margin:.6rem 0 0}</style>`;
      for (const lang of PAGE_LANGS) {
        const code = lang.code === "zh" ? "zh" : "en", en = code === "en", m = vlMeta[lang.code], v = langVariant(vlId, lang), tr = ga.tracks[code];
        if (!tr) continue;
        const t2 = (z, e) => (en ? e : z);
        const ctlExtra = `<div id="vl" data-lv="${lv}" data-en="${en ? 1 : 0}"><div class="ga-row"><button type="button" id="vl-sort">${t2("⚡ 快速筛词", "⚡ Quick sort")} <small class="vl-badge" title="${t2("还没筛过的词", "Words not sorted yet")}"><span id="vl-todo">${n}</span></small></button>` +
          `<button type="button" id="vl-mine" aria-pressed="false">${t2("只听我的生词", "Only my words")}</button></div>` +
          `<div class="ga-row"><input id="vl-q-in" type="search" placeholder="${t2("搜索词、读音、意思", "Search words")}" aria-label="${t2("搜索", "Search")}">` +
          `<select id="vl-f" aria-label="${t2("筛选", "Filter")}"><option value="all">${t2("全部词", "All words")}</option><option value="todo">${t2("没筛过的", "Not sorted yet")}</option><option value="in">${t2("生词本里的", "In my word list")}</option><option value="n2">${t2("考过 2 次以上", "Tested 2+ times")}</option></select></div>` +
          `<div class="ga-row" id="vl-pages"><button type="button" data-pgt="-1" aria-label="${t2("上一页", "Previous page")}">‹</button><select id="vl-pg" aria-label="${t2("分页", "Page")}">${Array.from({ length: Math.ceil(n / 50) }, (_, k) => `<option value="${k}">${k * 50 + 1}–${Math.min(n, k * 50 + 50)}</option>`).join("")}</select><button type="button" data-pgt="1" aria-label="${t2("下一页", "Next page")}">›</button>` +
          `<button type="button" id="vl-seg">${t2("▶ 播放本页", "▶ Play this page")}</button></div>` +
          `<p id="vl-msg" hidden></p><p class="vl-wl">${t2("生词本里：", "In your word list: ")}<b id="vl-n">0</b> · <a id="vl-go" href="${SITE_PATH}words/">${t2("查看生词本 →", "Open my word list →")}</a><a id="vl-st" href="${SITE_PATH}${WORDS_LIVE ? wlId : practiceId}/" hidden>${t2("去背单词 →", "Study them →")}</a></p></div>`;
        const settings = ({ modes, trs, hide }) => `<details class="vl-set" id="vl-set"><summary>${t2("⚙ 朗读与显示", "⚙ Playback & display")}</summary>` +
          `<div class="ga-row"><span class="vl-lb">${t2("播放", "Play")}</span>${modes}</div>` +
          `<div class="ga-row"><span class="vl-lb">${t2("朗读", "Read")}</span><button type="button" id="ga-ms" aria-pressed="true">${t2("意思", "Meanings")}</button>${trs.replace(/>[^<]*<\/button>$/, `>${t2("例句翻译", "Translations")}</button>`)}${ga.tracks.ja ? `<button type="button" id="vl-jam" aria-pressed="false" title="${t2("意思换成日语解释，朗读也换成全日语（不念翻译）", "Meanings in Japanese, and an all-Japanese track (no translations)")}">${t2("日语释义", "Japanese definitions")}</button>` : ""}</div>` +
          `<div class="ga-row"><span class="vl-lb">${t2("自测", "Test")}</span>${hide}<button type="button" id="vl-hr" aria-pressed="false">${t2("遮住读音", "Hide readings")}</button></div></details>`;
        const dialog = `<p id="vl-pnav" hidden><button type="button" data-pgo="-1">${t2("← 上一页", "← Previous page")}</button><span id="vl-pinfo"></span><button type="button" data-pgo="1">${t2("下一页 →", "Next page →")}</button></p>
<p id="vl-empty" hidden>${t2("没有符合筛选的词。", "No words match this filter.")}</p>
<div id="vl-q" hidden role="dialog" aria-modal="true" aria-label="${t2("快速筛词", "Quick sort")}"><div id="vl-qbox"><div class="vl-qtop"><span id="vl-qp"></span><button type="button" id="vl-qsay" aria-label="${t2("再听一遍", "Play again")}">🔊</button><button type="button" id="vl-qx" aria-label="${t2("关闭", "Close")}">✕</button></div>
<button type="button" id="vl-qcard"><div id="vl-qw" lang="ja"></div><div class="vl-qhint">${t2("先想想读音和意思，点一下看答案", "Think of the reading and meaning, then tap to check")}</div><div id="vl-qb"></div></button>
<div class="vl-qbtn"><button type="button" id="vl-qundo" aria-label="${t2("撤销", "Undo")}">↶</button><button type="button" id="vl-qno">${t2("不认识 → 生词本", "Don’t know → list")}</button><button type="button" id="vl-qyes">${t2("认识", "Know it")}</button></div>
<p class="vl-qkeys">${t2("键盘：空格翻面 · ← 不认识 · → 认识 · Backspace 撤销", "Keys: space flips · ← don’t know · → know · Backspace undo")}</p></div></div>
${ga.tracks.ja ? `<script type="application/json" id="vl-ja">${JSON.stringify({ src: `${AUDIO_BASE}/${ga.tracks.ja.src}`, dur: ga.tracks.ja.duration, lines: ga.tracks.ja.lines.map((x) => [x[1], x[2], x[0]]), mean: items.map((it) => it.mean.ja || "") }).replace(/</g, "\\u003c")}</script>` : ""}
<script src="${SITE_PATH}vocab-list.js?v=${VL_JS_HASH}" defer></script>`;
        const body = vlCss +
          grammarAudioBody(ga, code, vlId, { group: groupOf(en), itemHead: head(en), tocLabel: en ? "Tested:" : "考过：", groupMode: en ? "This group" : "本组连播", ctlExtra, settings,
            itemAttr: (it) => ` data-w="${gaEsc(it.term)}" data-n="${it.n}"`,
            note: en ? "Tap any line to start there. Space plays / pauses, ← → previous / next line. Start with “Quick sort”: one card per word — the ones you don’t know go into your word list, the ones you know drop out — then turn on “Only my words” and the player skips everything else. “Hide meanings” / “Hide readings” blur them for self-testing. The words come from the vocabulary sections of the 2010–2026 JLPT papers; meanings and example sentences are ours. Voices: Gemini TTS." : "点任意一行从那里开始听。空格键播放 / 暂停，← → 上一句 / 下一句。建议先用「快速筛词」：一张卡一个词，不认识的进生词本，认识的不再出现；再打开「只听我的生词」，播放器会跳过其他词。「遮住意思」「遮住读音」可以自测。词表取自 2010–2026 年 JLPT 真题的文字词汇部分；释义和例句是本站编写的。朗读：Gemini TTS。",
            extra: dialog });
        const dur = Math.round(tr.duration), iso = `PT${Math.floor(dur / 60)}M${dur % 60}S`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Vocabulary list", timeRequired: iso,
            teaches: items.slice(0, 30).map((it) => it.term).join(", "),
            about: { "@type": "Thing", name: "Japanese vocabulary" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        writeLangPage(vlId, lang, localizePage(renderQuiz(lang, { ...m, body, schema }, v, level, null), lang, localizedPageIds));
      }
      if (PAGE_LANGS.every((l) => ga.tracks[l.code === "zh" ? "zh" : "en"])) quizPageIds.push(vlId);   // sitemap once every language has its page
      console.log(`  Generated dist/${vlId}/ (${n} words)`);
    }
    // Kanji list (questions/kanji/{lv}.json: the usual JLPT list for the level —
    // there is no official one since 2010 — with readings, meanings and example
    // words written for this site), each kanji marked with the past-test words
    // (questions/vocab-list/src, this level and below) it appeared in.
    if (hasKj) {
      const KJ = JSON.parse(fs.readFileSync(kjFile, "utf-8"));
      const ORDER5 = ["n5", "n4", "n3", "n2", "n1"], upTo = ORDER5.slice(0, ORDER5.indexOf(lv) + 1);
      const examWords = upTo.flatMap((l) => { const f = path.join(__dirname, "questions", "vocab-list", "src", `${l}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")).map((w) => ({ ...w, lv: l.toUpperCase() })) : []; });
      const kjEsc = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const rb = (w, r) => `<ruby>${kjEsc(w)}<rp>(</rp><rt>${kjEsc(r)}</rt><rp>)</rp></ruby>`;
      const rows = KJ.map((k) => { const ex = examWords.filter((w) => w.w.includes(k.k)).sort((a, b) => (b.n || 1) - (a.n || 1)); return { ...k, ex, exN: ex.reduce((t, w) => t + (w.n || 1), 0) }; });
      const n = rows.length, tested = rows.filter((r) => r.ex.length).length;
      const meta = {
        en: { title: `JLPT ${level} Kanji List — All ${n} Kanji with Readings, Meanings & Example Words`,
          desc: `The ${n} JLPT ${level} kanji: on'yomi and kun'yomi, meaning and three example words each, and which kanji appeared in real ${level} test vocabulary (2010–2026). Free, printable.`,
          h1: `JLPT ${level} Kanji List`, crumb: `${level} Kanji`,
          lead: `${n} kanji. The ${tested} that real tests have used are marked — learn those first.`,
          more: `All ${n} kanji usually listed for ${level}, each with its readings, meaning and three everyday example words. ${tested} of them appear in words the real tests have asked since 2010 — marked with the words and how often. Learn those first.`,
          nav: navLinks(kjId, true) },
        zh: { title: `JLPT ${level} 汉字表 - 全部 ${n} 个汉字：音读训读、意思和例词`,
          desc: `JLPT ${level} 的 ${n} 个汉字：音读、训读、中文意思和三个常用例词，并标出哪些字出现在 2010–2026 年 ${level} 真题的词汇里。免费，可打印。`,
          h1: `JLPT ${level} 汉字表`, crumb: `${level} 汉字表`,
          lead: `共 ${n} 个字，其中 ${tested} 个真题考过，已经标出来，先背这些。`,
          more: `通行 ${level} 汉字表里的全部 ${n} 个字，每个字有读音、意思和三个常用例词。其中 ${tested} 个字出现在 2010 年以来真题考过的词里，标出了是哪些词、考过几次，建议先背这些。`,
          nav: navLinks(kjId, false) },
      };
      const kjCss = `<style>.kj-tools{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0}.kj-tools button{font:inherit;font-size:.85rem;padding:.3rem .8rem;border-radius:14px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer}.kj-tools button[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.kj-t td,.kj-t th{vertical-align:top}.kj-k{font-size:2.1rem;line-height:1.1;font-family:"Hiragino Mincho ProN","Yu Mincho",YuMincho,serif;text-align:center;white-space:nowrap}.kj-k a{color:inherit;text-decoration:none}.kj-rd{white-space:nowrap}.kj-rd span{display:block}.kj-on{color:var(--text-strong)}.kj-kun{color:var(--text-muted)}
.kj-w{margin:0;padding:0;list-style:none}.kj-w li{margin:.1rem 0}.kj-w small{color:var(--text-muted)}.kj-x{font-size:.82rem;color:var(--text-muted);margin:.35rem 0 0}.kj-x b{color:var(--text-strong);font-weight:600}.kj-t th:nth-child(1){width:4.6rem}.kj-b{display:flex;flex-direction:column;gap:.25rem;margin-top:.35rem;font-family:var(--font-sans,system-ui)}.kj-b button{font:inherit;font-size:.7rem;line-height:1.2;padding:.15rem .3rem;border-radius:10px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer;white-space:nowrap}.kj-b button[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}@media (pointer:coarse){.kj-b button{position:relative}.kj-b button::after{content:"";position:absolute;inset:-2px -4px}.kj-b .kj-got::after{top:-10px}.kj-b .kj-add::after{bottom:-12px}}.kj-sum{font-size:.82rem;color:var(--text-muted);align-self:center}.kj-sum b{color:var(--text-strong)}.kj-idx a.kj-kn{opacity:.35}tr.kj-done .kj-k>a{opacity:.45}.kj-t th:nth-child(2){width:8.5rem}.kj-t th:nth-child(3){width:9rem}.kj-w li{white-space:nowrap}
#kj.kj-hr rt,#kj.kj-hr .kj-rd{filter:blur(4px)}#kj.kj-hm .kj-m,#kj.kj-hm .kj-w small{filter:blur(4px)}#kj.kj-only tr.kj-nt{display:none}
.kj-idx{display:flex;flex-wrap:wrap;gap:.25rem;margin:.6rem 0 1rem}.kj-idx a{display:inline-flex;align-items:center;justify-content:center;width:2.1rem;height:2.1rem;border-radius:6px;border:1px solid var(--border,#ccc);color:inherit;text-decoration:none;font-size:1.15rem;font-family:"Hiragino Mincho ProN","Yu Mincho",YuMincho,serif}.kj-idx a:hover{background:var(--ui-soft)}.kj-idx a.kj-cur{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.kj-pg{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem;margin:.6rem 0}.kj-pg[hidden]{display:none}.kj-pg button{font:inherit;font-size:.85rem;min-width:2.2rem;padding:.25rem .55rem;border-radius:7px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer}.kj-pg button[aria-current=page]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.kj-pg button:disabled{opacity:.4;cursor:default}.kj-pg span{font-size:.82rem;color:var(--text-muted);margin-left:.3rem}
.kj-idx{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(min(20rem,100%),1fr));gap:.25rem .8rem}.kj-ir{display:flex;gap:.25rem;align-items:center;padding:.15rem .25rem;border-radius:8px;cursor:pointer}.kj-ir.kj-irc{background:var(--ui-soft)}.kj-ir a{flex:1 1 0;min-width:0;max-width:1.9rem;width:auto;height:1.9rem;font-size:1.05rem}.kj-ir .kj-in{width:1.6rem;flex:0 0 auto;text-align:right;font-size:.75rem;color:var(--text-muted);margin-right:.2rem}.kj-ir.kj-irc .kj-in{color:var(--ui);font-weight:700}#kj-find{font:inherit;font-size:.85rem;width:7.5rem;padding:.3rem .6rem;border-radius:14px;border:1px solid var(--border,#ccc);background:transparent;color:inherit}#kj.kj-paged tr.kj-off{display:none}tr.kj-hit td{background:var(--ui-soft)}
@media print{.kj-b,.kj-tools,.kj-idx,.kj-pg,.quiz-nav,#m-bar,.sidebar{display:none!important}.kj-t{font-size:10pt}#kj.kj-paged tr.kj-off{display:table-row!important}}</style>`;
      for (const lang of PAGE_LANGS) {
        const en = lang.code !== "zh", m = meta[lang.code], v = langVariant(kjId, lang), t2 = (z, e) => (en ? e : z);
        const tr = rows.map((r, i) => `<tr id="k-${r.k}"${r.ex.length ? "" : ' class="kj-nt"'}><td class="kj-k"><a href="#k-${r.k}" lang="ja">${r.k}</a><span class="kj-b"><button type="button" class="kj-got" data-k="${r.k}" aria-pressed="false">${t2("已掌握", "Got it")}</button><button type="button" class="kj-add" data-k="${r.k}" data-r="${kjEsc([...r.on, ...r.kun.map((x) => x.replace(/\./g, ""))].join("・"))}" data-m="${kjEsc(en ? r.en : r.zh)}" aria-pressed="false">${t2("＋生词本", "＋ Word list")}</button></span></td>` +
          `<td class="kj-rd" lang="ja">${r.on.length ? `<span class="kj-on">${r.on.map(kjEsc).join("・")}</span>` : ""}${r.kun.length ? `<span class="kj-kun">${r.kun.map(kjEsc).join("・")}</span>` : ""}</td>` +
          `<td class="kj-m">${kjEsc(en ? r.en : r.zh)}</td>` +
          `<td><ul class="kj-w">${r.words.map((w) => `<li><span lang="ja">${rb(w.w, w.r)}</span> <small>${kjEsc(en ? w.en : w.zh)}</small></li>`).join("")}</ul>` +
          (r.ex.length ? `<p class="kj-x">${t2("真题：", "On the test: ")}${r.ex.slice(0, 4).map((w) => `<span lang="ja">${kjEsc(w.w)}</span>${w.n > 1 ? `<b>×${w.n}</b>` : ""}`).join("、")}${r.ex.length > 4 ? t2(` 等 ${r.ex.length} 个词`, ` and ${r.ex.length - 4} more`) : ""}</p>` : "") + `</td></tr>`).join("\n");
        const body = kjCss + `<div class="kj-tools" id="kj-tools"><button type="button" data-kj="kj-only" aria-pressed="false">${t2(`只看真题出现过的（${tested}）`, `Only kanji seen on the test (${tested})`)}</button><button type="button" id="kj-hk" aria-pressed="false">${t2("隐藏已掌握的", "Hide the ones I know")}</button><span id="kj-sum" class="kj-sum"></span><button type="button" data-kj="kj-hr" aria-pressed="false">${t2("遮住读音", "Hide readings")}</button><button type="button" data-kj="kj-hm" aria-pressed="false">${t2("遮住意思", "Hide meanings")}</button><button type="button" onclick="print()">${t2("打印", "Print")}</button><input id="kj-find" type="search" maxlength="1" lang="ja" placeholder="${t2("查一个字", "Find a kanji")}" aria-label="${t2("查一个字", "Find a kanji")}"></div>
<div id="kj"><nav class="kj-idx" aria-label="${t2("汉字索引", "Kanji index")}">${rows.map((r) => `<a href="#k-${r.k}" lang="ja" title="${kjEsc(en ? r.en : r.zh)}">${r.k}</a>`).join("")}</nav>
<div class="kj-pg" hidden></div><div class="table-scroll"><table class="kj-t"><thead><tr><th>${t2("汉字", "Kanji")}</th><th>${t2("音读 / 训读", "On / kun")}</th><th>${t2("意思", "Meaning")}</th><th>${t2("例词", "Example words")}</th></tr></thead><tbody>
${tr}
</tbody></table></div><div class="kj-pg" hidden></div></div>
<script>(function(){
var b=document.getElementById('kj-tools'),k=document.getElementById('kj'),PER=10,page=0,EN=${en ? 1 : 0};
var rows=[].slice.call(k.querySelectorAll('tbody tr')),pgs=[].slice.call(k.querySelectorAll('.kj-pg'));
var HK=false;try{HK=localStorage.getItem('jp_kj_hk')==='1';}catch(x){}
function vis(){return rows.filter(function(r){return !(k.classList.contains('kj-only')&&r.classList.contains('kj-nt'))&&!(HK&&r.classList.contains('kj-done'));});}
// 已掌握: jp_grammar_checks 'k:<kanji>' (±ms, synced like the grammar points); ＋生词本: progress words (背单词).
var GK='jp_grammar_checks',QK='jp_quiz_v1';
${WORD_STATE_JS}function lj(key){try{return JSON.parse(localStorage.getItem(key))||null;}catch(x){return null;}}
function paint(){var c=lj(GK)||{},q=lj(QK)||{},w=(q&&q.words)||{},done=0;
rows.forEach(function(r){var ch=r.id.slice(2),on=(c['k:'+ch]||0)>0,inw=jpWords.inList(w[ch]);if(on)done++;r.classList.toggle('kj-done',on);
var g=r.querySelector('.kj-got'),a=r.querySelector('.kj-add');g.setAttribute('aria-pressed',on);g.textContent=on?(EN?'✓ Got it':'✓ 已掌握'):(EN?'Got it':'已掌握');a.setAttribute('aria-pressed',!!inw);a.textContent=inw?(EN?'✓ In list':'✓ 生词本'):(EN?'＋ Word list':'＋生词本');
var ia=k.querySelector('.kj-idx a[href="#k-'+ch+'"]');if(ia)ia.classList.toggle('kj-kn',on);});
document.getElementById('kj-sum').innerHTML=(EN?'Got ':'已掌握 ')+'<b>'+done+'</b> / '+rows.length;document.getElementById('kj-hk').setAttribute('aria-pressed',HK);}
k.addEventListener('click',function(e){var g=e.target.closest('.kj-got'),a=e.target.closest('.kj-add');if(!g&&!a)return;e.stopPropagation();var ch=(g||a).getAttribute('data-k'),n=Date.now();
if(g){var c=lj(GK)||{},on=(c['k:'+ch]||0)>0;c['k:'+ch]=on?-n:n;try{localStorage.setItem(GK,JSON.stringify(c));}catch(x){}if(window.jpSync)window.jpSync.changed();try{if(window.gaEvent)window.gaEvent(on?'kanji_unmastered':'kanji_mastered',{k:ch,level:'${level}'})}catch(x){}}
else{var q=lj(QK);if(!q||q.v!==1)q={v:1,answers:{},review:{},reported:[],session:null,days:{},prefs:{},mock:{},cards:{},cardDays:{},fav:{},words:{}};q.words=q.words||{};var inw=jpWords.inList(q.words[ch]);
if(inw)jpWords.unsave(q.words,ch);else jpWords.save(q.words,ch,{r:a.getAttribute('data-r'),m:a.getAttribute('data-m')});q.at=n;try{localStorage.setItem(QK,JSON.stringify(q));}catch(x){}if(window.jpSync)window.jpSync.changed();try{dispatchEvent(new Event('jp-words'));if(window.gaEvent)window.gaEvent(inw?'word_remove':'word_add',{via:'kanji_list',level:'${level}'})}catch(x){}}
paint();if(HK){draw();}},true);
document.getElementById('kj-hk').addEventListener('click',function(){HK=!HK;try{localStorage.setItem('jp_kj_hk',HK?'1':'0');}catch(x){}page=0;paint();draw();});
window.addEventListener('storage',function(e){if(e.key===GK||e.key===QK){paint();draw();}});
// Pages over the rows the filter shows; every row stays in the HTML (search engines, print).
function draw(){var v=vis(),n=Math.ceil(v.length/PER)||1;if(page>=n)page=n-1;
rows.forEach(function(r){r.classList.add('kj-off');});v.slice(page*PER,page*PER+PER).forEach(function(r){r.classList.remove('kj-off');});
var h='<button type="button" data-p="'+(page-1)+'"'+(page?'':' disabled')+' aria-label="'+(EN?'Previous page':'上一页')+'">‹</button>';
h+='<span>'+(EN?'Page ':'第 ')+(page+1)+(EN?' of '+n:' / '+n+' 页')+'</span>';
h+='<button type="button" data-p="'+(page+1)+'"'+(page<n-1?'':' disabled')+' aria-label="'+(EN?'Next page':'下一页')+'">›</button><span>'+(page*PER+1)+'–'+Math.min(v.length,page*PER+PER)+' / '+v.length+'</span>';
pgs.forEach(function(p){p.innerHTML=h;p.hidden=n<2;});k.classList.add('kj-paged');
// The index: one row per page (PER = kanji that fit on a row), this page's row tinted.
var idx=k.querySelector('.kj-idx'),all=[].slice.call(idx.querySelectorAll('a'));all.forEach(function(a){idx.appendChild(a);});
[].forEach.call(idx.querySelectorAll('.kj-ir'),function(x){x.remove();});
var shown=all.filter(function(a){return v.indexOf(document.getElementById(a.getAttribute('href').slice(1)))>=0;});
all.forEach(function(a){a.hidden=shown.indexOf(a)<0;});
for(var j=0;j<n;j++){var row=document.createElement('div');row.className='kj-ir'+(j===page?' kj-irc':'');row.setAttribute('data-p',j);row.innerHTML='<span class="kj-in">'+(j+1)+'</span>';shown.slice(j*PER,j*PER+PER).forEach(function(a){row.appendChild(a);});idx.appendChild(row);}}
function go(ch,scroll){var r=document.getElementById('k-'+ch);if(!r)return;var v=vis(),i=v.indexOf(r);if(i<0){k.classList.remove('kj-only');var o=b.querySelector('[data-kj=kj-only]');if(o)o.setAttribute('aria-pressed','false');v=vis();i=v.indexOf(r);}
page=Math.floor(i/PER);draw();rows.forEach(function(x){x.classList.remove('kj-hit');});r.classList.add('kj-hit');
[].forEach.call(k.querySelectorAll('.kj-idx a'),function(a){a.classList.toggle('kj-cur',a.getAttribute('href')==='#k-'+ch);});if(scroll)r.scrollIntoView({block:'center'});}
k.addEventListener('click',function(e){var p=e.target.closest('.kj-pg [data-p]')||(!e.target.closest('a')&&e.target.closest('.kj-ir'));if(p){page=+p.getAttribute('data-p');draw();var t=k.querySelector('.kj-pg');if(t&&e.target.closest('.kj-pg')!==t)t.scrollIntoView({block:'start'});return;}
var a=e.target.closest('.kj-idx a');if(a){e.preventDefault();var ch=a.getAttribute('href').slice(3);history.replaceState(null,'','#k-'+ch);go(ch,true);try{if(window.gaEvent)window.gaEvent('kanji_tool',{t:'index'})}catch(x){}}});
b.addEventListener('click',function(e){var t=e.target.closest('[data-kj]');if(!t)return;var on=t.getAttribute('aria-pressed')!=='true';t.setAttribute('aria-pressed',on);k.classList.toggle(t.getAttribute('data-kj'),on);if(t.getAttribute('data-kj')==='kj-only'){page=0;draw();}try{if(window.gaEvent)window.gaEvent('kanji_tool',{t:t.getAttribute('data-kj'),on:on})}catch(x){}});
function fit(){PER=10;}
paint();fit();var lw=window.innerWidth;window.addEventListener('resize',function(){if(Math.abs(window.innerWidth-lw)<40)return;lw=window.innerWidth;var first=vis()[page*PER];fit();if(first){var i=vis().indexOf(first);page=Math.floor(i/PER);}draw();});
var f=document.getElementById('kj-find');f.addEventListener('input',function(){var c=f.value.trim().slice(-1);if(!c)return;if(document.getElementById('k-'+c)){go(c,true);history.replaceState(null,'','#k-'+c);f.style.borderColor='';try{if(window.gaEvent)window.gaEvent('kanji_tool',{t:'find'})}catch(x){}}else f.style.borderColor='var(--accent)';});
draw();var hm=decodeURIComponent(location.hash).match(/^#k-(.)$/);if(hm)go(hm[1],true);
window.addEventListener('hashchange',function(){var m=decodeURIComponent(location.hash).match(/^#k-(.)$/);if(m)go(m[1],true);});
})();</script>
<section class="quiz-about"><h2>${t2("关于这份汉字表", "About this list")}</h2>
<p>${t2(`JLPT 从 2010 年起没有公布官方汉字表。这里按通行的 ${level} 汉字表收字（各家略有出入，比如 飲、駅、店、花、魚、口、手、言、会 等字，有的表放在 N5，这里和多数 80 字的 N5 表一样放在 N4），读音只列学习者常见的；释义和例词是本站编写的。「真题」一栏来自本站整理的 2010–2026 年 ${level} 及以下级别真题文字词汇部分考过的词，×2 表示这个词考过 2 次。`, `The JLPT has published no official kanji list since 2010. This page follows the commonly used ${level} list (lists differ slightly: some put 飲, 駅, 店, 花, 魚, 口, 手, 言, 会 and a few others at N5; here, as in the 80-kanji N5 lists, they are N4), with the readings learners actually meet; meanings and example words are written for this site. "On the test" lists words containing the kanji that the vocabulary section of real ${level}-and-below tests asked (2010–2026, collected by this site); ×2 means asked twice.`)}</p>
<p>${t2(`练汉字读音和写法：<a href="${SITE_PATH}${lv}-vocabulary/">${level} 词汇练习</a>（汉字读音、表记题）${hasVl ? ` · <a href="${SITE_PATH}${vlId}/">${level} 高频词汇</a>` : ""} · <a href="${SITE_PATH}${practiceId}/">${level} 练习题</a>。`, `Practise readings and spellings: <a href="${SITE_PATH}${lv}-vocabulary/">${level} vocabulary practice</a> (kanji reading and writing questions)${hasVl ? ` · <a href="${SITE_PATH}${vlId}/">${level} vocabulary list</a>` : ""} · <a href="${SITE_PATH}${practiceId}/">${level} practice test</a>.`)}</p></section>`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Kanji list", teaches: rows.map((r) => r.k).join(""),
            about: { "@type": "Thing", name: "Kanji" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        writeLangPage(kjId, lang, localizePage(renderQuiz(lang, { ...m, body, schema }, v, level, null), lang, localizedPageIds));
      }
      quizPageIds.push(kjId);
      console.log(`  Generated dist/${kjId}/ (${n} kanji, ${tested} seen on the test)`);
    }
    // Words of the level as a study page (lib/word-list.js, site/word-list.js): every word usually
    // listed for the level + the words its real tests asked that no list has, in the order to
    // learn them — asked on real tests (most asked first), used by our practice questions, the
    // rest — in groups of 20. Reading and meaning are in the HTML; the definition in Japanese
    // and the example of each word go to dist/quiz/wx/{lv}-{chunk}.{lang}.json (WL_CH words a
    // file, in study order), and dist/quiz/{lv}-wl.{lang}.json = { word: [reading, meaning] } is
    // for the pages that show a word started here (its progress entry carries neither).
    // Not public yet (WORDS_PUBLIC), and not on the live site at all without WORDS_LIVE.
    if (WORDS_LIVE) {
      const TIERS = studyTiers(lv), WL = TIERS.flat(), n = WL.length, askedN = TIERS[0].length, testOnly = WL.filter((x) => x.src === "test").length, noZh = WL.filter((x) => x.nozh).length;
      const WL_CH = 200, WL_G = 20;
      WORD_COUNT[level] = new Set(WL.map((x) => x.w)).size;
      const num = (x) => x.toLocaleString("en-US");
      const wEsc = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const meta = {
        en: { title: `JLPT ${level} Vocabulary — ${num(n)} Words in Study Order, with Examples`,
          desc: `All ${num(n)} JLPT ${level} words in the order to learn them: the ${num(askedN)} that real tests asked first, in groups of 20. Each has its reading, meaning, a definition in easy Japanese and an example sentence. Learn a few a day; they come back for review.`,
          h1: `JLPT ${level} Words`, crumb: `${level} Words`,
          lead: `${num(n)} words in groups of 20, the ${num(askedN)} that real tests asked first.`,
          nav: navLinks(wlId, true) },
        zh: { title: `JLPT ${level} 单词 - ${num(n)} 个词按考频分组背，有例句和日文释义`,
          desc: `JLPT ${level} 的 ${num(n)} 个词，按该先学哪些排好：真题考过的 ${num(askedN)} 个在最前面，每 20 个一组。每个词有读音、意思、日文释义和例句。每天学几个，到日子自动回来复习。`,
          h1: `JLPT ${level} 单词`, crumb: `${level} 单词`,
          lead: `共 ${num(n)} 个词，每 20 个一组，真题考过的 ${num(askedN)} 个排在最前面。`,
          nav: navLinks(wlId, false) },
      };
      const wlCss = `<style>#wl{margin-top:1rem}.wl-card{border:1px solid var(--border,#ccc);border-radius:12px;padding:1rem 1.1rem;background:var(--surface-2,transparent)}.wl-card p{margin:.55rem 0}.wl-intro{color:var(--text-muted);font-size:.92rem}
.wl-prog{display:flex;height:8px;border-radius:4px;background:var(--chip-bg);overflow:hidden}.wl-prog i{display:block;height:100%;background:var(--ui)}.wl-prog i+i{opacity:.35}.wl-ps{display:flex;flex-wrap:wrap;gap:.3rem 1.2rem;font-size:.85rem;color:var(--text-muted)}.wl-ps b{color:var(--text-strong);font-size:1rem}.wl-td{font-size:1.02rem}
.wl-btn{font:inherit;font-size:.9rem;line-height:1.3;padding:.45rem 1.1rem;border-radius:9px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer}.wl-btn.wl-main{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wl-btn.wl-big{font-size:1rem;padding:.6rem 1.6rem;min-width:11rem}.wl-btn.wl-sm{font-size:.8rem;padding:.25rem .8rem}.wl-btn small{display:block;font-size:.7rem;opacity:.75;font-weight:400}
.wl-link{font:inherit;font-size:.85rem;background:none;border:0;color:var(--text-muted);cursor:pointer;padding:.2rem 0;white-space:nowrap}.wl-mut{color:var(--text-muted);font-size:.85rem}
.wl-pace{display:flex;flex-wrap:wrap;align-items:center;gap:.35rem;font-size:.82rem;color:var(--text-muted);border-top:1px solid var(--border,#ddd);padding-top:.7rem;margin-top:.8rem!important}.wl-pace button{display:inline-flex;align-items:center;gap:.35rem;font:inherit;min-height:2.3rem;padding:.2rem .5rem;border-radius:7px;border:1px solid var(--border,#ccc);background:var(--bg);color:var(--text);cursor:pointer}.wl-pace button:hover{border-color:var(--ui);color:var(--ui)}.wl-pace button i{font-style:normal}.wl-pace span:last-child{margin-left:.4rem}
.wl-find{margin:1.4rem 0 .6rem}#wl-q{width:100%;box-sizing:border-box;font:inherit;font-size:.92rem;padding:.5rem .8rem;border-radius:9px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit}.wl-searching .wl-tier{display:none}
.wl-tier{margin:1.1rem 0}.wl-tier>summary{cursor:pointer;font-weight:600;font-size:1.05rem;padding:.3rem 0}.wl-tier>summary small{font-weight:400;color:var(--text-muted);font-size:.82rem;margin-left:.5rem}
.wl-us{display:grid;grid-template-columns:repeat(auto-fill,minmax(8.6rem,1fr));gap:.5rem;margin-top:.6rem}.wl-u{border:1px solid var(--border,#ccc);border-radius:10px;overflow:hidden;min-width:0}
.wl-u>summary{list-style:none;cursor:pointer;padding:.5rem .65rem .5rem}.wl-u>summary::-webkit-details-marker{display:none}.wl-u>summary b{font-size:.76rem;color:var(--text-muted);font-weight:500;display:block}.wl-u>summary span{display:block;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wl-u>summary::after{content:"";display:block;height:3px;margin-top:.4rem;border-radius:2px;background:linear-gradient(90deg,var(--ui) var(--p,0%),var(--ui-soft) var(--p,0%),var(--ui-soft) var(--q,0%),var(--chip-bg) var(--q,0%))}.wl-u.wl-done>summary b::after{content:" ✓"}.wl-u[open]{grid-column:1/-1}.wl-u:hover{border-color:var(--ui)}
.wl-ws{list-style:none;margin:0;padding:0}.wl-ws li{display:grid;grid-template-columns:minmax(5.5rem,auto) minmax(5rem,auto) 1fr auto;gap:.1rem .9rem;align-items:baseline;padding:.5rem .7rem;border-top:1px solid var(--border,#e5e5e5);cursor:pointer;margin:0}
.wl-ws li>b{font-size:1.1rem;font-weight:500}.wl-ws li>i{font-style:normal;color:var(--text-muted);font-size:.88rem}.wl-ws li>span{font-size:.9rem}.wl-ws li>em{font-style:normal;font-size:.75rem;color:var(--text-muted);white-space:nowrap}
.wl-ws li.s1>b::after{content:"";display:inline-block;width:.42rem;height:.42rem;border-radius:50%;background:var(--ui);opacity:.5;margin-left:.4rem;vertical-align:middle}.wl-ws li.s2>b::after{content:"✓";font-size:.75rem;color:var(--text-muted);margin-left:.35rem}.wl-ws li.s2>span{color:var(--text-muted)}
.wl-d{grid-column:1/-1;padding:.4rem 0 .2rem;cursor:default}.wl-d p{margin:.3rem 0}.wl-ua{margin:0;padding:.7rem;border-top:1px solid var(--border,#e5e5e5)}#wl-res .wl-ws{border:1px solid var(--border,#ccc);border-radius:10px}#wl-res .wl-ws li:first-child{border-top:0}
#wl.wl-running #wl-top,#wl.wl-running #wl-list{display:none}.wl-resume{display:none}html.wv-study #wl-list,html.wv-list #wl-top,html.wv-list #wl-run,html.wv-study #content .quiz-head>p{display:none}html.wv-list #wl.wl-running #wl-list{display:block}html.wv-list #wl.wl-running .wl-resume{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.4rem 1rem;margin:0 0 1rem;padding:.6rem .9rem;border:1px solid var(--border,#ccc);border-radius:10px;font-size:.9rem}#wl.wl-running .wl-ua .wl-btn{display:none}html.wv-list .wl-find{margin-top:0}html.wv-study [data-wv=list],html.wv-list [data-wv=study]{display:none!important}.wl-rh{display:flex;align-items:center;justify-content:space-between;gap:.6rem;margin-bottom:.7rem;font-size:.85rem;color:var(--text-muted)}.wl-steps{display:flex;gap:.3rem;list-style:none;margin:0;padding:0}.wl-steps li{padding:.15rem .6rem;border-radius:12px;background:var(--chip-bg);font-size:.78rem;margin:0}.wl-steps li.on{background:var(--ui);color:var(--ui-on)}.wl-steps li.done{opacity:.55}
.wl-c{border:1px solid var(--border,#ccc);border-radius:14px;padding:1.6rem 1.2rem;text-align:center;min-height:17rem;display:flex;flex-direction:column;justify-content:center}.wl-c p{margin:.35rem 0}.wl-cw{font-size:2.3rem;line-height:1.6;font-weight:500}.wl-cw rt{font-size:.9rem;color:var(--text-muted);font-weight:400}.wl-cm{font-size:1.1rem}.wl-cj{font-size:.95rem;color:var(--text-muted)}
.wl-ce{margin-top:.7rem!important;padding-top:.7rem;border-top:1px dashed var(--border,#ddd)}.wl-ce span{display:block}.wl-ce span[lang]{font-size:1.08rem}.wl-ct{font-size:.86rem;color:var(--text-muted)}#wl b.cl{color:var(--accent);font-weight:700}.wl-cn{font-size:.78rem;color:var(--text-muted)}
.wl-ca{display:flex;gap:.5rem;justify-content:center;margin-top:1rem}.wl-ca .wl-btn{flex:1 1 0;max-width:10rem}.wl-d .wl-ce{border:0;padding:0;margin:.3rem 0!important}
.wl-cpre{text-align:left;justify-content:flex-start}.wl-ph{font-size:1.1rem;font-weight:600}.wl-pre{list-style:none;margin:.5rem 0;padding:0}.wl-pre li{margin:0}.wl-pre button{display:grid;grid-template-columns:minmax(5rem,auto) minmax(4.5rem,auto) 1fr auto;gap:.1rem .8rem;align-items:baseline;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;border-top:1px solid var(--border,#e5e5e5);padding:.55rem .2rem;cursor:pointer}
.wl-pre b{font-size:1.1rem;font-weight:500}.wl-pre i{font-style:normal;font-size:.86rem;color:var(--text-muted)}.wl-pre span{font-size:.9rem}.wl-pre em{font-style:normal;font-size:.75rem;padding:.1rem .55rem;border-radius:12px;border:1px solid var(--border,#ccc);color:var(--text-muted);white-space:nowrap}
.wl-pre button[aria-pressed=true] b,.wl-pre button[aria-pressed=true] span,.wl-pre button[aria-pressed=true] i{text-decoration:line-through;opacity:.5}.wl-pre button[aria-pressed=true] em{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wl-cpre>p:last-child{text-align:center;margin-top:.8rem}
.wl-au{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;vertical-align:middle;border:1px solid var(--border,#ccc);border-radius:50%;background:transparent;color:var(--ui);cursor:pointer;padding:0}.wl-au:hover{border-color:var(--ui);background:var(--ui-soft)}.wl-cw .wl-au{margin-left:.5rem}.wl-ce span[lang] .wl-au{width:1.7rem;height:1.7rem;margin-left:.3rem}.wl-ce span[lang] .wl-au svg{width:15px;height:15px}.wl-auto{display:inline-flex;align-items:center;gap:.25rem;vertical-align:middle;margin-right:.5rem}.wl-auto svg{width:15px;height:15px}.wl-auto[aria-pressed=false]{opacity:.45;text-decoration:line-through}.wl-dw{display:flex;align-items:center;gap:.4rem}
.wl-opts{list-style:none;margin:1rem auto .4rem;padding:0;max-width:30rem;width:100%;text-align:left}.wl-opts li{margin:.45rem 0}.wl-opts button{display:flex;align-items:baseline;gap:.7rem;width:100%;font:inherit;font-size:1rem;line-height:1.45;text-align:left;padding:.7rem .9rem;border:1px solid var(--border,#ccc);border-radius:10px;background:transparent;color:inherit;cursor:pointer}.wl-opts button:hover{border-color:var(--ui);background:var(--ui-soft)}.wl-opts kbd{flex:none;font:inherit;font-size:.8rem;font-weight:600;color:var(--ui);min-width:1.1rem}
.wl-v{font-weight:600}.wl-vok{color:#1a7f4b}.wl-vno{color:#c0263e}html.theme-dark .wl-vok{color:#4cc98a}html.theme-dark .wl-vno{color:#ff6b81}@media(prefers-color-scheme:dark){:root:not(.theme-light) .wl-vok{color:#4cc98a}:root:not(.theme-light) .wl-vno{color:#ff6b81}}
.wl-qx{font-size:.85rem;color:var(--text-muted)}.wl-ca .wl-big{max-width:16rem}
.wl-sum{font-size:1.05rem}.wl-ea{display:flex;flex-wrap:wrap;gap:.6rem;justify-content:center;margin-top:1rem!important}.wl-btn.wl-share{display:flex;align-items:center;justify-content:center;gap:.35rem;flex:1 0 100%;border:0}
@media(max-width:600px){.wl-ws li,.wl-pre button{grid-template-columns:auto 1fr auto}.wl-ws li>span,.wl-pre span{grid-column:1/-1;grid-row:2}.wl-cw{font-size:2rem}.wl-us{grid-template-columns:repeat(auto-fill,minmax(7.2rem,1fr))}.wl-rh .wl-steps li:not(.on){display:none}.wl-c{padding:1.2rem .8rem}}</style>`;
      // details of every word, in study order: the definition and the example with furigana
      // clips of the word and of its example, where they exist (tools/word-audio.py → R2 words/)
      const wlAuP = path.join(__dirname, "questions", "word-list", "audio", `${lv}.json`);
      const wlAu = fs.existsSync(wlAuP) ? JSON.parse(fs.readFileSync(wlAuP, "utf-8")) : {};
      const auOf = (x) => wlAu[x.w + "|" + x.r] || [null, null];
      const wx = [];
      let forced = 0;
      for (const x of WL) {
        const ja = x.ja ? fixReadings(await furiganaText(kuro, x.ja)) : "";
        let ex = "";
        if (x.ex && x.ex.ja) {
          const marked = (x.ex.ja.match(/\*\*(.+?)\*\*/) || [])[1] || "";
          const plain = markWord(fixReadings(await furiganaText(kuro, x.ex.ja.replace(/\*\*/g, ""))), marked);
          ex = wordReading(plain, marked, x.w, x.r);
          if (ex !== plain) forced++;
        }
        wx.push({ ja, ex, zh: (x.ex && x.ex.zh) || "", en: (x.ex && x.ex.en) || "", au: auOf(x) });
      }
      const wxDir = path.join(__dirname, "dist", "quiz", "wx");
      fs.mkdirSync(wxDir, { recursive: true });
      for (const lang of PAGE_LANGS) {
        const en = lang.code !== "zh", m = meta[lang.code], v = langVariant(wlId, lang), t2 = (z, e) => (en ? e : z);
        const mean = (x) => (en ? x.en : (x.zh || x.en));
        for (let c = 0; c * WL_CH < n; c++) fs.writeFileSync(path.join(wxDir, `${lv}-${c}.${lang.code}.json`), JSON.stringify(wx.slice(c * WL_CH, (c + 1) * WL_CH).map((d) => (d.au[0] || d.au[1] ? [d.ja, d.ex, en ? d.en : d.zh, d.au[0] || "", d.au[1] || ""] : [d.ja, d.ex, en ? d.en : d.zh]))), "utf-8");
        const dict = {}; for (const x of WL) if (!dict[x.w]) dict[x.w] = auOf(x)[0] ? [x.r, mean(x), auOf(x)[0]] : [x.r, mean(x)];
        fs.writeFileSync(path.join(__dirname, "dist", "quiz", `${lv}-wl.${lang.code}.json`), JSON.stringify(dict), "utf-8");
        fs.writeFileSync(path.join(__dirname, "dist", "quiz", `${lv}-wk.json`), JSON.stringify(Object.keys(dict)), "utf-8");   // the words alone: T.keys() (site/today.js)
        const li = (x, i) => `<li data-i="${i}"${x.n ? ` data-n="${x.n}"` : ""}${x.alt.length ? ` data-a="${wEsc(x.alt.join(" "))}"` : ""}><b lang="ja">${wEsc(x.w)}</b><i lang="ja">${x.r === x.w ? "" : wEsc(x.r)}</i><span>${wEsc(mean(x))}</span>${x.n ? `<em>×${x.n}</em>` : ""}</li>`;
        const tierName = [
          [t2("真题考过的词", "Asked on real tests"), t2("按考过的次数排，最常考的在前", "most asked first")],
          [t2("练习题里用到的词", "Used in our practice questions"), ""],
          [t2("词表里其余的词", "The rest of the list"), ""]];
        let i0 = 0, u = 0;
        const tiers = TIERS.map((T, ti) => {
          if (!T.length) return "";
          const groups = [];
          for (let g = 0; g < T.length; g += WL_G) {
            const xs = T.slice(g, g + WL_G); u++;
            groups.push(`<details class="wl-u" id="u${u}" data-u="${u}"><summary><b>${t2(`第 ${u} 组`, `Group ${u}`)}</b><span lang="ja">${xs.slice(0, 3).map((x) => wEsc(x.w)).join("・")}</span></summary><ol class="wl-ws">${xs.map((x, k) => li(x, i0 + g + k)).join("")}</ol></details>`);
          }
          i0 += T.length;
          return `<details class="wl-tier"${ti === 0 || !TIERS[0].length ? " open" : ""}><summary>${tierName[ti][0]}<small>${t2(`${num(T.length)} 个`, `${num(T.length)} words`)}${tierName[ti][1] ? " · " + tierName[ti][1] : ""}</small></summary><div class="wl-us">\n${groups.join("\n")}\n</div></details>`;
        }).join("\n");
        const body = wlCss + `<div id="wl" data-lv="${lv}" data-en="${en ? 1 : 0}" data-ch="${WL_CH}" data-base="${SITE_PATH}"${Object.keys(wlAu).length ? ` data-audio="${AUDIO_BASE}/words/"` : ""}>
<div id="wl-top"></div><div id="wl-run" hidden></div>
<div id="wl-list"><p class="wl-resume"><span>${t2("有一轮单词还没学完。", "You have a round under way.")}</span><button type="button" class="wl-btn" data-act="resume">${t2("继续背单词", "Back to it")}</button></p><div class="wl-find"><input id="wl-q" type="search" placeholder="${t2("查一个词：词、读音或意思", "Look a word up: word, reading or meaning")}" aria-label="${t2("搜索", "Search")}"></div>${extHint("words", !en, SITE_PATH)}<div id="wl-res" hidden></div>
${tiers}
</div></div>
<script src="${SITE_PATH}word-list.js?v=${WL_JS_HASH}" defer></script>
<section class="quiz-about" data-wv="study"><h2>${t2("学过的词怎么复习", "How words come back")}</h2>
<p>${t2(`学过的词会在 1、3、7、14、30 天后回来复习，都记得就算掌握。复习会自动安排好，在首页的<a href="${SITE_PATH}#today">背单词</a>里就能接着学。进度存在这个浏览器里，登录后在各设备间同步。`, `A word you have learned comes back after 1, 3, 7, 14 and 30 days; remembered every time, it counts as learned. Reviews are planned for you: carry on from <a href="${SITE_PATH}#today">Words</a> on the home page. Progress is kept in this browser and synced across devices when you sign in.`)}</p></section>
<section class="quiz-about" data-wv="list"><h2>${t2("这些词是怎么排的", "How the words are ordered")}</h2>
<p>${t2(`先学真题考过的 ${num(askedN)} 个（2010–2026 年 ${level} 真题的文字词汇部分，考得多的在前，×2 表示考过 2 次），再学本站练习题里用到的，最后是词表里其余的。同一段里的顺序是打乱的，免得一组全是あ开头的词。每个词有读音、意思、一句日文释义和一个例句；点一下词可以看。`, `First the ${num(askedN)} words that real tests asked (the vocabulary sections of the 2010–2026 ${level} tests, most asked first; ×2 = asked twice), then the ones our practice questions use, then the rest of the list. Inside a part the order is mixed, so a group is not twenty words starting with あ. Every word has its reading, meaning, a one-line definition in Japanese and an example; tap a word to see them.`)}</p>
<p>${t2(`JLPT 从 2010 年起不再公布官方词表。范围用的是通行的 ${level} 词表（Jonathan Waller 整理，<a href="https://www.tanos.co.uk/jlpt/" rel="noopener">tanos.co.uk</a>，CC BY），共 ${num(n - testOnly)} 个，一个词在几个级别都出现时算在最容易的那一级；另外加上 ${level} 真题考过、词表里没有的 ${num(testOnly)} 个。释义和例句是本站编写的。`, `The JLPT has published no official word list since 2010. The range is the commonly used ${level} list (compiled by Jonathan Waller, <a href="https://www.tanos.co.uk/jlpt/" rel="noopener">tanos.co.uk</a>, CC BY), ${num(n - testOnly)} words — a word listed for several levels counts at the easiest — plus ${num(testOnly)} that real ${level} tests asked and the list does not have. Meanings and examples are written for this site.`)}</p></section>`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Vocabulary list",
            about: { "@type": "Thing", name: "Japanese vocabulary" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        writeLangPage(wlId, lang, localizePage(renderQuiz(lang, { ...m, body, schema, noindex: !WORDS_PUBLIC }, v, level, null), lang, localizedPageIds));
      }
      if (WORDS_PUBLIC) quizPageIds.push(wlId);
      console.log(`  Generated dist/${wlId}/ (${n} words: ${TIERS.map((t) => t.length).join(" / ")}; ${noZh} without a Chinese meaning; ${forced} example readings set from the word's own${WORDS_PUBLIC ? "" : "; not public"})`);
    }
    // Writing: fixed prompts of the level (questions/writing/{lv}.json, written by Claude Opus from
    // docs/writing-brief.md), each with what a good answer does, expressions to use and a model
    // answer. The list is in the HTML; the rest in dist/quiz/{lv}-writing.{lang}.json (furigana
    // added here). site/writing.js; correction by the AI panel's writing mode. Not public yet.
    const wrFile = path.join(__dirname, "questions", "writing", `${lv}.json`);
    if (fs.existsSync(wrFile)) {
      const WR = JSON.parse(fs.readFileSync(wrFile, "utf-8")), wrId = `${lv}-writing`;
      const KINDS = { self: ["自己和身边", "About me"], diary: ["发生的事", "What happened"], describe: ["介绍 · 推荐", "Describe"], message: ["消息 · 邮件", "Message"], opinion: ["观点", "Opinion"], explain: ["说明数据", "Explain figures"], apply: ["申请材料", "Applications"] };
      // 实用场景 (messages, mails, application papers) / 作文 (the rest): the list page's filter
      const wrUse = (p) => p.kind === "message" || p.kind === "apply";
      const wEsc = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const ruby = async (s) => fixReadings(await furiganaText(kuro, s));
      const paras = (s) => String(s || "").split(/\n+/).map((p) => p.trim()).filter(Boolean);
      const rich = [];
      for (const p of WR) {
        if (!KINDS[p.kind]) throw new Error(`questions/writing/${lv}.json ${p.id}: kind ${p.kind}`);
        rich.push({ ja: p.ja ? await ruby(p.ja) : "", hints: await Promise.all(p.hints.map((h) => ruby(h.ja))), model: await Promise.all(paras(p.model.ja).map(ruby)) });
      }
      const lens = `${WR[0].len[0]}–${WR[0].len[1]}`;
      const meta = {
        en: { title: `JLPT ${level} Writing Practice — ${WR.length} Prompts with Model Answers`,
          desc: `${WR.length} Japanese writing prompts for ${level}: real-life messages and mails (school, housing, part-time work, applications) and short essays. Write ${lens} characters, then compare with a model answer and its translation, or have the AI correct your text.`,
          h1: `JLPT ${level} Writing Practice`, crumb: `${level} Writing`,
          lead: `${WR.length} prompts, ${lens} characters each. Write, then check against a model answer or have the AI correct it.`,
          nav: navLinks(wrId, true) },
        zh: { title: `JLPT ${level} 写作练习 - ${WR.length} 道题，有参考范文和 AI 批改`,
          desc: `${level} 日语写作题 ${WR.length} 道：一半是实用场景（和老师沟通、租房、打工、申请学校的消息和邮件），一半是作文。每篇 ${lens} 字，写完对照参考范文和翻译，或者让 AI 批改。`,
          h1: `JLPT ${level} 写作练习`, crumb: `${level} 写作`,
          lead: `${WR.length} 道题，每篇 ${lens} 字。写完对照参考范文，或者让 AI 批改。`,
          nav: navLinks(wrId, false) },
      };
      const wrCss = `<style>#wr-app{margin-top:1rem}.wr-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(17rem,1fr));gap:.7rem}.wr-list li{margin:0}
.wr-list a{display:block;height:100%;box-sizing:border-box;border:1px solid var(--border,#ccc);border-radius:12px;padding:.8rem .95rem;color:inherit;text-decoration:none}.wr-list a:hover{border-color:var(--ui)}.wr-list b{display:block;font-size:1.02rem;margin:.15rem 0 .3rem}.wr-list small{display:flex;justify-content:space-between;gap:.5rem;font-size:.76rem;color:var(--text-muted)}.wr-list p{margin:0;font-size:.86rem;color:var(--text-muted);line-height:1.6}
.wr-flt{display:flex;flex-wrap:wrap;gap:.45rem;margin:0 0 .9rem}.wr-flt button{font:inherit;font-size:.88rem;padding:.35rem .9rem;border-radius:999px;border:1px solid var(--border,#ccc);background:transparent;color:inherit;cursor:pointer}.wr-flt button.on{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wr-list li[hidden]{display:none}#wr-app.wr-one .wr-flt{display:none}
.wr-st.s1{color:var(--text-strong)}.wr-st.s2{color:var(--ui)}#wr-app.wr-one .wr-list{display:none}
#wr-one h2{margin:.3rem 0 .5rem;font-size:1.35rem;border:0;padding:0}.wr-back{display:flex;justify-content:space-between;font-size:.85rem;color:var(--text-muted);margin:0 0 .6rem}.wr-back a{color:var(--text-muted);text-decoration:none}
.wr-task{font-size:1.02rem;line-height:1.8;margin:.3rem 0}.wr-ja{color:var(--text-muted);font-size:.95rem;line-height:2;margin:.2rem 0}.wr-meta{font-size:.8rem;color:var(--text-muted);margin:.3rem 0 .9rem}
.wr-pts{background:var(--chip-bg);border-radius:10px;padding:.6rem .9rem;font-size:.9rem}.wr-pts ul{margin:.3rem 0 0;padding-left:1.2rem}.wr-pts li{margin:.15rem 0}
.wr-hints{margin:.7rem 0;font-size:.9rem}.wr-hints summary{cursor:pointer;color:var(--ui)}.wr-hints ul{list-style:none;margin:.5rem 0 0;padding:0}.wr-hints li{display:grid;grid-template-columns:minmax(9rem,auto) 1fr;gap:.2rem 1rem;padding:.35rem 0;border-top:1px solid var(--border,#e5e5e5);margin:0}.wr-hints li span[lang]{font-size:1rem}.wr-hints li span+span{color:var(--text-muted)}
#wr-text{display:block;width:100%;box-sizing:border-box;margin-top:.9rem;font:inherit;font-size:1.08rem;line-height:1.9;padding:.8rem .9rem;border-radius:12px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit;resize:vertical}#wr-text:focus{outline:2px solid var(--ui);outline-offset:1px}
.wr-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem;margin:.6rem 0 .2rem}#wr-n{font-size:.85rem;color:var(--text-muted)}#wr-n.ok{color:var(--ui)}#wr-n.over{color:var(--accent)}.wr-acts{display:flex;gap:.5rem}
.wr-btn{display:inline-block;font:inherit;font-size:.92rem;line-height:1.3;padding:.5rem 1.1rem;border-radius:9px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer;text-decoration:none}.wr-btn.wr-main{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.wr-saved,.wr-mut{font-size:.8rem;color:var(--text-muted);margin:.2rem 0}.wr-sync{display:inline-flex;align-items:center;gap:.4rem;font-size:.88rem;color:var(--text-strong,inherit);cursor:pointer;margin-right:.6rem}.wr-sync input{width:1rem;height:1rem;accent-color:var(--ui)}#wr-model{margin-top:1.4rem;border-top:1px solid var(--border,#ddd);padding-top:.4rem}#wr-model h3{margin:.8rem 0 .4rem}
.wr-mj p{font-size:1.08rem;line-height:2.2;margin:.4rem 0}.wr-mt p{font-size:.9rem;color:var(--text-muted);line-height:1.8;margin:.4rem 0}.wr-note{background:var(--chip-bg);border-radius:10px;padding:.6rem .9rem;font-size:.9rem}.wr-note b{display:block;font-size:.8rem;color:var(--text-muted);font-weight:500}
@media(max-width:600px){.wr-hints li{grid-template-columns:1fr}.wr-bar{flex-direction:column;align-items:stretch}.wr-acts .wr-btn{flex:1 1 0;text-align:center}}</style>`;
      for (const lang of PAGE_LANGS) {
        const en = lang.code !== "zh", m = meta[lang.code], v = langVariant(wrId, lang), t2 = (z, e) => (en ? e : z), bi = (o) => (en ? o.en : o.zh);
        fs.writeFileSync(path.join(__dirname, "dist", "quiz", `${wrId}.${lang.code}.json`), JSON.stringify(WR.map((p, i) => ({
          id: p.id, kind: p.kind, title: bi(p.title), task: bi(p.task), ja: rich[i].ja, jaPlain: p.ja || "", len: p.len, points: bi(p.points),
          hints: p.hints.map((h, k) => ({ ja: rich[i].hints[k], m: bi(h) })),
          model: { ja: rich[i].model, plain: p.model.ja, tr: paras(bi(p.model)) }, note: p.note ? bi(p.note) : "" }))), "utf-8");
        const body = wrCss + `<div id="wr-app" data-lv="${lv}" data-en="${en ? 1 : 0}" data-src="${SITE_PATH}quiz/${wrId}.${lang.code}.json">
<p class="wr-flt"><button type="button" class="on" data-f="all">${t2("全部", "All")} ${WR.length}</button><button type="button" data-f="use">${t2("实用场景", "Real-life")} ${WR.filter(wrUse).length}</button><button type="button" data-f="essay">${t2("作文", "Essays")} ${WR.filter((p) => !wrUse(p)).length}</button></p>
<ol class="wr-list">
${WR.map((p, i) => `<li data-g="${wrUse(p) ? "use" : "essay"}"><a href="#${p.id.split("-")[1]}" data-id="${p.id}"><small><span>${i + 1} · ${KINDS[p.kind][en ? 1 : 0]}</span><span class="wr-st"></span></small><b>${wEsc(bi(p.title))}</b><p>${wEsc(bi(p.task))}</p></a></li>`).join("\n")}
</ol><div id="wr-one"></div></div>
<script src="${SITE_PATH}writing.js?v=${WR_JS_HASH}" defer></script>
<section class="quiz-about"><h2>${t2("怎么用", "How to use it")}</h2>
<p>${t2(`挑一道题，先不看提示写一遍，长度大致在 ${lens} 字。写完有两种对照方式：看参考范文和它的翻译，或者点「AI 批改」（需要登录，每天 20 次），AI 会指出要改的地方并给出改好的版本，保留你自己的内容。题目从容易到难排。`, `Pick a prompt and write it once without the hints, about ${lens} characters. Then check it two ways: read the model answer and its translation, or press “Correct with AI” (signed in, 20 a day) — the AI shows what to fix and gives your text corrected, keeping your own content. The prompts run from easier to harder.`)}</p>
<p>${t2("JLPT 不考写作，但能写出来的语法和词才是真的会了。写的内容默认只存在你这个浏览器里；登录后可以勾选「保存到我的账号」，换设备也能看到，取消勾选会从账号里删除。点「AI 批改」时，题目和你写的内容会发给本站的 AI。", "The JLPT has no writing section, but the grammar and words you can write with are the ones you really know. By default what you write stays in this browser; signed in, you can tick “Save to my account” to see it on other devices, and unticking deletes it from the account. When you press “Correct with AI”, the task and your text are sent to the site's AI.")}</p></section>`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Writing practice",
            about: { "@type": "Thing", name: "Japanese writing" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        writeLangPage(wrId, lang, localizePage(renderQuiz(lang, { ...m, body, schema, noindex: !WRITING_PUBLIC }, v, level, null), lang, localizedPageIds));
      }
      if (WRITING_PUBLIC) quizPageIds.push(wrId);
      console.log(`  Generated dist/${wrId}/ (${WR.length} writing prompts${WRITING_PUBLIC ? "" : ", not public"})`);
    }
    if (ARTICLE_LEVELS[lv] && ARTICLES.length) await writeArticlePages(level, { navLinks, renderQuiz });
    if (!mocks.length) continue;
    // Mock tests: the test file, and its answer key loaded only after submitting.
    // The level's word dictionary: transcript words are tappable in the review (2026-11-26).
    for (const { test } of mocks) if (practice.wsrc) test.wsrc = practice.wsrc;
    const sets = mocks.map(({ test, key }) => ({ id: test.id, n: test.n, src: writeQuizDataByLang(`${test.id}.json`, test), key: writeQuizDataByLang(`${test.id}.key.json`, key) }));
    // sections: what each test is, for the mock list's one-line summary (setWhat() in quiz.js).
    // test.sections are the sittings actually written, so a listening sitting left out for missing audio isn't listed.
    const secsOf = mocks.map(({ test }) => test.sections.map((sec) => ({ ja: sec.ja, zh: sec.zh, en: sec.en, minutes: sec.minutes, n: sec.problems.reduce((a, p) => a + p.ids.length, 0) })));
    // A set with a name of its own (quiz.js setName() shows it instead of "第 N 套").
    const MOCK_NAMES = { 3: { zh: "第 3 套 · 考前冲刺", en: "Test 3 · Final sprint" } };
    const setsFor = (code) => JSON.stringify(sets.map((x, i) => ({ ...x, src: x.src[code], key: x.key[code], sections: secsOf[i], ...(MOCK_NAMES[x.n] ? { title: MOCK_NAMES[x.n][code === "zh" ? "zh" : "en"] } : {}) }))).replace(/'/g, "\\u0027");
    // "2 Free Full Exams, 140 Min, Scored out of 180": count, the whole timing (listening included) and the score.
    const mockMin = mocks[0].test.sections.reduce((a, x) => a + (x.minutes || 0), 0);
    const mockFull = mocks.every(({ test }) => test.sections.some((x) => x.listening));
    const mockTitle = (en) => en
      ? `${mocks.length} Free ${mockFull ? "Full " : ""}Exam${mocks.length > 1 ? "s" : ""}, ${mockMin} Min Timed, Scored /180`
      : `${mocks.length} 套${mockFull ? "完整" : ""}模拟（共 ${mockMin} 分钟，计时估分${hasCk ? "，含听力" : ""}）`;
    const mockMeta = {
      en: {
        title: `JLPT ${level} Mock Test — ${mockTitle(true)}`,
        desc: `Free timed JLPT ${level} mock test in the real format${hasCk ? ", listening included" : ""}: an estimated score against the pass marks and every question explained.`,
        h1: `JLPT ${level} Mock Test`, crumb: `${level} Mock test`,
        lead: `The real test's order and timing. Submit for an estimated score and every explanation.`,
        nav: navLinks(mockId, true),
      },
      zh: {
        title: `JLPT ${level} 模拟题在线测试（免费）- ${mockTitle(false)}`,
        desc: `免费 JLPT ${level} 在线模拟考：按真题结构和时间出题（文字词汇、语法、阅读${hasCk ? "、听力" : ""}），交卷后估算分数、对照合格线，按题型分析，每道题都有解析。`,
        h1: `JLPT ${level} 模拟题`, crumb: `${level} 模拟题`,
        lead: `按真考的顺序和时间作答，交卷后估分、看解析。`,
        nav: navLinks(mockId, false),
      },
    };
    for (const lang of PAGE_LANGS) {
      writeLangPage(mockId, lang, localizePage(renderQuiz(lang, withAbout(mockMeta[lang.code], level, "mock", lang.code === "en", quizBundles[level], langVariant(mockId, lang).url), langVariant(mockId, lang), level, `data-mode="mock" data-sets='${setsFor(lang.code)}'`), lang, localizedPageIds));
    }
    quizPageIds.push(mockId);
    console.log(`  Generated dist/${mockId}/ (${mocks.length} sets${QUIZ_PUBLIC ? "" : ", not public"})`);
  }

  // /past/: JLPT past papers as timed mock tests, for invited accounts only
  // (PAST_ALLOW in the account Worker). The page is the mock-test app with no
  // sets; quiz.js asks api.jpnotes.dev/past/list for them (data-past) and every
  // file comes through a signed, expiring address. Content: private R2, built by
  // ~/jlpt-past/mock/build.js. noindex, not in the sitemap, linked only from the
  // invited reader's account card. Chinese only.
  {
    const zhLang = PAGE_LANGS.find((l) => l.code === "zh");
    const lv = { id: "past", url: `${SITE}past/`, htmlAttrs: ' data-force-lang="zh"', hreflang: "" };
    const m = { title: "JLPT 真题模考（受邀）", desc: "受邀账号专用。", noindex: true, crumb: "真题模考", h1: "JLPT 真题模考",
      lead: "历年真题，按真考的顺序和时间作答，听力用考试原音。交卷后估分、逐题看答案和解析。仅限受邀账号，请勿外传。", nav: "" };
    const html = renderQuiz(zhLang, m, lv, "", `data-mode="mock" data-sets='[]' data-past="${ACCOUNT_API}"`)
      .replace(/img-src 'self' data: blob:/, `img-src 'self' data: blob: ${ACCOUNT_API} http://localhost:*`)
      .replace(/media-src 'self' blob:/, `media-src 'self' blob: ${ACCOUNT_API} http://localhost:*`);
    fs.mkdirSync(path.join(__dirname, "dist", "past"), { recursive: true });
    fs.writeFileSync(path.join(__dirname, "dist", "past", "index.html"), ldGraph(iconize(html)), "utf-8");
  }

  // Hub for everything you can do rather than read: /practice/, one card per
  // level (practice, mock tests, flashcards), levels without questions yet greyed out.
  // One row per level (practice · mock test · flashcards); what each mode is,
  // said once above the table. "已做" comes from this browser's progress.
  const hubRow = (level, en) => {
    const b = quizBundles[level], lv = level.toLowerCase(), L = (zh, e) => (en ? e : zh);
    if (!b) return `<tr class="hub-soon"><th scope="row"><span class="level-tag">${level}</span></th><td colspan="3">${L("准备中", "Coming soon")}</td></tr>`;
    const n = b.practice.questions.length, types = Object.keys(b.practice.types).length;
    const minutes = b.mocks.length ? b.mocks[0].test.sections.reduce((a, x) => a + x.minutes, 0) : 0;
    return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-practice/"><b>${L("练习题", "Practice")}</b><span>${L(`${n} 题 · ${types} 种题型`, `${n} questions · ${types} types`)}<span class="hub-done" data-lv="${lv}" data-t="${L(" · 已做 N", " · N done")}" hidden></span></span></a></td>
      ${ckLevels.length ? `<td>${ckLevels.includes(level) ? `<a class="hub-go" href="${SITE_PATH}${lv}-listening/"><b>${L("听力", "Listening")}</b><span>${L(`${new Set(b.practice.questions.filter((q) => b.practice.types[q.type].g === "choukai").map((q) => q.passage || q.id)).size} 段录音`, `${new Set(b.practice.questions.filter((q) => b.practice.types[q.type].g === "choukai").map((q) => q.passage || q.id)).size} recordings`)}</span></a>` : ""}</td>` : ""}
      <td>${b.mocks.length ? `<a class="hub-go" href="${SITE_PATH}${lv}-mock-test/"><b>${L("模拟题", "Mock test")}</b><span>${L(`${b.mocks.length} 套 · ${minutes} 分钟`, `${b.mocks.length} test${b.mocks.length > 1 ? "s" : ""} · ${minutes} min`)}</span></a>` : ""}</td>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-cards/"><b>${L("语法卡片", "Flashcards")}</b><span>${L("每个语法点一张", "one per grammar point")}</span></a></td></tr>`;
  };
  // Answered-question counts per level, from this browser's localStorage.
  const HUB_PROGRESS_JS = `(function(){try{var a=(JSON.parse(localStorage.getItem('jp_quiz_v1'))||{}).answers||{},c={};Object.keys(a).forEach(function(id){var l=id.slice(0,2);c[l]=(c[l]||0)+1;});document.querySelectorAll('.hub-done').forEach(function(el){var n=c[el.getAttribute('data-lv')];if(n){el.textContent=el.getAttribute('data-t').replace('N',n);el.hidden=false;}});}catch(e){}})();`;
  const hubMeta = {
    en: {
      title: "JLPT Practice Tests Online — N5 to N1 Questions, Mock Tests & Flashcards",
      desc: "Free JLPT practice in your browser: exam-style questions with listening, timed mock tests with estimated scores, and grammar flashcards. No sign-up.",
      h1: "Practice", crumb: "Practice", nav: "",
      lead: "Pick your level.",
    },
    zh: {
      title: "JLPT 在线练习题 - N5 到 N1 练习、模拟题、语法卡片",
      desc: "免费在线做 JLPT 题：含听力的全部题型仿真练习题、计时模拟题（交卷估分）、语法卡片间隔复习，打开即用，无需注册。",
      h1: "做题", crumb: "做题", nav: "",
      lead: "选你的级别开始。",
    },
  };
  // Readable text under the hubs (2026-11-24): what each level's pages hold,
  // counted from the bundles, and how to choose. GROUPS: the test's four parts.
  const HUB_GROUPS = [["moji", "文字词汇", "Vocabulary"], ["bunpou", "语法", "Grammar"], ["dokkai", "阅读", "Reading"], ["choukai", "听力", "Listening"]];
  const HUB_LEVELS = ["N5", "N4", "N3", "N2", "N1"].filter((l) => quizBundles[l]);
  // A type's levels, when it isn't on every level: "（N3 N2 N1）".
  const typeLevels = (k, L) => { const ls = HUB_LEVELS.filter((l) => quizBundles[l].practice.types[k]); return ls.length === HUB_LEVELS.length ? "" : L(`（${ls.join(" ")}）`, ` (${ls.join(" ")})`); };
  const LEVEL_CAN_DO = (L) => ({
    N5: L("能读懂用平假名、片假名和基础汉字写的常见句子；能听懂课堂和日常生活中说得很慢的简短对话。", "Reads typical phrases and sentences in hiragana, katakana and basic kanji; follows short, slowly spoken conversations about the classroom and daily life."),
    N4: L("能读懂用基础词汇和汉字写的、关于日常话题的文章；能基本听懂说得稍慢的日常对话。", "Reads passages on familiar daily topics in basic vocabulary and kanji; mostly follows everyday conversations spoken a little slowly."),
    N3: L("能在一定程度上理解日常场景里的日语：读懂日常话题的具体文章、报纸标题；听懂接近自然语速的日常对话。", "Understands everyday Japanese to a certain degree: concrete texts on daily topics, newspaper headlines, and conversations at near-natural speed."),
    N2: L("除日常场景外，也能在较广的场合理解日语：读懂报刊上各种话题的报道和评论；听懂自然语速的对话和新闻。", "Beyond everyday situations, understands Japanese in a wider range of settings: newspaper and magazine articles and commentary, conversations and news at natural speed."),
    N1: L("能理解各种场合的日语：读懂社论等逻辑较复杂、内容抽象的文章；听懂自然语速的深入对话、新闻和讲座。", "Understands Japanese in a broad range of circumstances: logically complex, abstract writing such as editorials, and in-depth conversations, news and lectures at natural speed."),
  });
  const practiceHubAbout = (en) => {
    const L = (zh, e) => (en ? e : zh);
    const cnt = (l, g) => quizBundles[l].practice.questions.filter((q) => (quizBundles[l].practice.types[q.type] || {}).g === g).length;
    const pre = HUB_LEVELS.some((l) => quizBundles[l].practice.questions.some((q) => q.pre));
    const allTypes = [...new Set(HUB_LEVELS.flatMap((l) => Object.keys(quizBundles[l].practice.types)))];
    const typesOf = (g) => allTypes.filter((k) => QUIZ_TYPES[k] && QUIZ_TYPES[k].g === g).map((k) => `${L(QUIZ_TYPES[k].zh, QUIZ_TYPES[k].en)}${typeLevels(k, L)}`).join(L("、", ", "));
    return `<section class="quiz-about">
<h2>${L("各级别的题库", "What each level has")}</h2>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th>${HUB_GROUPS.map(([, z, e]) => `<th>${L(z, e)}</th>`).join("")}<th>${L("合计", "Total")}</th></tr>${HUB_LEVELS.map((l) => `<tr><td><a href="${SITE_PATH}${l.toLowerCase()}-practice/">${l}</a></td>${HUB_GROUPS.map(([g]) => `<td>${cnt(l, g) || "—"}</td>`).join("")}<td>${quizBundles[l].practice.questions.length}</td></tr>`).join("")}</table></div>
<p>${L("表里是各级别练习页现有的题数，按真考的四个部分分开；阅读和听力按题算，一篇文章或一段录音常常带几道题。新题上线后数字自动更新。", "These are the questions on each level's practice page, split by the test's four parts. Reading and listening count questions, and one passage or recording often carries several. The numbers update as new questions go live.")}${pre ? L("低一级课文里提前教的语法，题目在高一级的题库里也有；在低一级的页面上标为「预习」，不计入进度。", " Grammar that a lower level's lessons teach early has its questions in the higher level's bank too; on the lower level's page they're marked as a preview and kept out of your progress.") : ""}</p>
<h2>${L("题型和真考一样", "The real test's item types")}</h2>
<ul>${HUB_GROUPS.map(([g, z, e]) => `<li><b>${L(z, e)}</b>${L("：", ": ")}${typesOf(g)}</li>`).join("")}</ul>
<p>${L("括号里是只在部分级别出现的题型。题目全部原创，格式、长度和难度按各级别真题设计。", "Brackets mark item types that only some levels have. Every question is original, written to each level's format, length and difficulty.")}</p>
<h2>${L("怎么用", "How it works")}</h2>
<p>${L("选好级别后，可以做「今日练习」（每天一组，各部分混合），也可以按题型专练。每题答完马上判分：正确答案为什么对、每个错误选项错在哪里都有解析，语法题还链到讲这个语法点的课。答错、点了「不会」或标为猜的题进错题本，系统会自动安排复习：复习时答对，隔 3 天、再隔 7 天各考一次，都答对才移出。进度保存在这个浏览器里；登录后可以在手机和电脑之间同步。", "Pick a level, then do the daily set (a short mix of every part) or drill one item type. Each answer is marked at once, with why the right option is right and where each wrong one goes wrong; grammar questions link to the lesson that teaches the point. Questions you miss, mark “I don’t know” or flag as a guess go to a review list, and their review is scheduled for you: right at review, a question is asked again after 3 days and then after 7 more, and leaves the list once all are right. Progress stays in this browser; sign in to sync it between phone and computer.")}</p>
<h2>${L("选哪个级别", "Which level is yours")}</h2>
<p>${L("JLPT 官方对各级别的描述（概括）：", "How the JLPT describes each level (summarised):")}</p>
<ul>${HUB_LEVELS.map((l) => `<li><b>${l}</b> — ${LEVEL_CAN_DO(L)[l]}</li>`).join("")}</ul>
<p>${L("拿不准的话，先在比目标低一级的页面做一组今日练习：大部分都能答对，就往上一级。", "Not sure? Do a daily set one level below your goal; if you get most of it right, move up a level.")}</p>
</section>`;
  };
  for (const lang of PAGE_LANGS) {
    const en = lang.code === "en";
    const v = langVariant("practice", lang);
    const m = { ...hubMeta[lang.code], ogImage: "practice/og-image.png", body: `<div class="table-scroll"><table class="hub-table"><tbody>${["N5", "N4", "N3", "N2", "N1"].map((l) => hubRow(l, en)).join("")}</tbody></table></div>
      <script>${HUB_PROGRESS_JS}</script>
      <p class="hub-listen">${en
        ? ckLevels.length ? `🎧 <b><a href="${SITE_PATH}listening/">Listening practice for every level</a>.</b> For real Japanese, the <a href="${podcastUrl(true, "practice-hub")}" target="_blank">Japanese Daily News podcast</a> has a real Japanese news story every day, with transcripts.` : `🎧 <b>Listening questions are planned, not built yet.</b> If you want them, <a href="#feedback" class="fb-open">say so</a> — demand decides what comes first. Meanwhile the <a href="${podcastUrl(true, "practice-hub")}" target="_blank">Japanese Daily News podcast</a> has a real Japanese news story every day, with transcripts.`
        : ckLevels.length ? `🎧 <b><a href="${SITE_PATH}listening/">各级别的听力练习</a>。</b>想听真实的日语，可以用 <a href="${podcastUrl(false, "practice-hub")}" target="_blank">Japanese Daily News 播客</a>练听力（每天一则日语新闻，附原文和中文翻译）。` : `🎧 <b>听力题在规划中，还没做。</b>想要的话<a href="#feedback" class="fb-open">告诉我们</a>，想要的人多就先做。现在可以先用 <a href="${podcastUrl(false, "practice-hub")}" target="_blank">Japanese Daily News 播客</a>练听力（每天一则日语新闻，附原文和中文翻译）。`}</p>
      <p class="hub-listen">${en ? `By section: <a href="${SITE_PATH}listening/">listening</a> · <a href="${SITE_PATH}reading/">reading</a> · <a href="${SITE_PATH}vocabulary/">vocabulary</a> · <a href="${SITE_PATH}mock-test/">mock tests</a>. 💡 Tips: <a href="${SITE_PATH}jlpt-vocabulary-grammar-tips/">vocabulary &amp; grammar</a> · <a href="${SITE_PATH}jlpt-reading-tips/">reading</a> · <a href="${SITE_PATH}jlpt-listening-tips/">listening</a>. 📄 <a href="${SITE_PATH}jlpt-past-papers/">JLPT past papers (official, free)</a>.` : `按部分练：<a href="${SITE_PATH}listening/">听力</a> · <a href="${SITE_PATH}reading/">阅读</a> · <a href="${SITE_PATH}vocabulary/">词汇</a> · <a href="${SITE_PATH}mock-test/">模拟题</a>。💡 做题技巧：<a href="${SITE_PATH}jlpt-vocabulary-grammar-tips/">文字词汇与语法</a> · <a href="${SITE_PATH}jlpt-reading-tips/">阅读</a> · <a href="${SITE_PATH}jlpt-listening-tips/">听力</a>。📄 <a href="${SITE_PATH}jlpt-past-papers/">JLPT 真题（官方免费）</a>。`}</p>` };
    const hubSchema = JSON.stringify([
      { "@context": "https://schema.org", "@type": "CollectionPage", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans", isPartOf: { "@type": "WebSite", name: "jpnotes.dev", url: SITE }, provider: { "@id": `${SITE}#org` }, isAccessibleForFree: true },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] },
    ]);
    writeLangPage("practice", lang, localizePage(renderQuiz(lang, { ...m, about: practiceHubAbout(en), schema: hubSchema }, v, "", null), lang, localizedPageIds));
  }
  quizPageIds.push("practice");

  const tipsLink = (slug, L, zh, en) => fs.existsSync(path.join(__dirname, "grammar/guides", `${slug}.md`)) ? `<p class="hub-listen">💡 <b><a href="${SITE_PATH}${slug}/">${L(zh, en)}</a></b></p>` : "";
  // /listening/: the one page for "jlpt listening practice" with no level in the
  // query. The level pages stay the ones with the questions.
  if (ckLevels.length) {
    const ckStats = (level) => {
      const b = quizBundles[level], types = Object.keys(b.practice.types).filter((k) => b.practice.types[k].g === "choukai");
      const qs = b.practice.questions.filter((q) => types.includes(q.type));
      return { types, qs: qs.length, recs: new Set(qs.map((q) => q.passage || q.id)).size, minutes: QUIZ_MOCK[level].sections.find((x) => x.listening).minutes, min: QUIZ_MOCK[level].listening.min, max: QUIZ_MOCK[level].listening.max, mock: b.mocks.length > 0 };
    };
    const stats = Object.fromEntries(ckLevels.map((l) => [l, ckStats(l)]));
    const total = Object.values(stats).reduce((a, x) => a + x.recs, 0);
    const allTypes = [...new Set(ckLevels.flatMap((l) => stats[l].types))];
    const ORDER = ["N5", "N4", "N3", "N2", "N1"].filter((l) => stats[l]);
    const row = (level, L) => {
      const x = stats[level], lv = level.toLowerCase();
      return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-listening/"><b>${L("听力练习", "Listening practice")}</b><span>${L(`${x.recs} 段录音 · ${x.types.length} 种题型`, `${x.recs} recordings · ${x.types.length} item types`)}</span></a></td>
      <td>${x.mock ? `<a class="hub-go" href="${SITE_PATH}${lv}-mock-test/"><b>${L("模拟题", "Mock test")}</b><span>${L("听力在最后一场", "Listening is the last sitting")}</span></a>` : ""}</td></tr>`;
    };
    const about = (L) => `${tipsLink("jlpt-listening-tips", L, "听力做题技巧：每种题型先看什么、听什么，常见陷阱", "Listening tips: what to read first and listen for in each item type, and the usual traps")}<p class="hub-listen">🎧 <b><a href="${SITE_PATH}grammar-audio/">${L("语法听读：N5–N1 每个语法点带例句朗读，可以当播客连播", "Grammar audio: every N5–N1 grammar point read aloud with examples, playable like a podcast")}</a></b></p><section class="quiz-about">
<h2>${L("这里能练什么", "What you get")}</h2>
<ul>
<li>${L(`${total} 段原创录音，覆盖 N5 到 N1 的全部听力题型。`, `${total} original recordings, covering every listening item type from N5 to N1.`)}</li>
<li>${L("答完看带振假名和翻译的原文，每一句都能单独重播。", "After answering, read a transcript with furigana and a translation, and replay any line on its own.")}</li>
<li>${L("每个选项都有解析：为什么对，错的选项错在哪里。", "Every option is explained: why the answer is right and where each wrong one goes wrong.")}</li>
<li>${L("完全免费，不用注册，打开网页就能练。", "Completely free, with no sign-up. It runs in your browser.")}</li>
</ul>
<h2>${L("JLPT 听力有哪些题型", "JLPT listening item types")}</h2>
<table><tr><th>${L("题型", "Item type")}</th><th>${L("级别", "Levels")}</th></tr>${allTypes.map((k) => `<tr><td>${L(QUIZ_TYPES[k].zh, QUIZ_TYPES[k].en)} · ${QUIZ_TYPES[k].ja}</td><td>${ORDER.filter((l) => stats[l].types.includes(k)).join(" ")}</td></tr>`).join("")}</table>
<h2>${L("各级别的听力有什么不同", "How listening differs by level")}</h2>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th><th>${L("语速", "Speed")}</th><th>${L("考试时长", "Time on the test")}</th><th>${L("听力最低分", "Minimum score")}</th><th>${L("这里的录音", "Recordings here")}</th></tr>${ORDER.map((l) => `<tr><td>${l}</td><td>${listeningPace(L)[l]}</td><td>${L(`约 ${stats[l].minutes} 分钟`, `about ${stats[l].minutes} min`)}</td><td>${stats[l].min} / ${stats[l].max}</td><td><a href="${SITE_PATH}${l.toLowerCase()}-listening/">${L(`${stats[l].recs} 段 · ${stats[l].qs} 题`, `${stats[l].recs} · ${stats[l].qs} questions`)}</a></td></tr>`).join("")}</table></div>
<p>${L("总分过线还不够，听力低于最低分同样不合格，所以听力要单独准备。", "A passing total isn't enough: scoring below the listening minimum fails the test, so listening needs its own practice.")}</p>
<h2>${L("适合谁", "Who it's for")}</h2>
<p>${L("主要是准备 JLPT 的人：选你要考的级别，把每种听力题型都练到，再用模拟题按真考节奏做一遍。也适合想提高听力、但还听不太懂日剧和新闻的人：N4、N3 的对话语速稍慢、说得清楚，答完能对着原文逐句重听，比直接听原声材料容易起步。级别拿不准，就从低一级开始：大部分能听懂再往上。", "Mainly for people preparing for the JLPT: pick the level you're taking, cover every listening item type, then sit a mock test at the real pace. It also suits anyone who wants better listening but can't yet follow dramas or the news: the N4 and N3 dialogues are a little slower and clearly spoken, and after answering you can replay them line by line against the transcript — an easier start than native material. Unsure of your level? Start one below and move up once you follow most of it.")}</p>
<h2>${L("怎么练", "How to practise")}</h2>
<ol>
<li>${L("选你要考的级别。听一遍就作答，和真考一样。", "Pick the level you're taking. Listen once and answer, as on the real test.")}</li>
<li>${L("看原文，找出没听出来的地方，单句重播，跟着读。", "Read the transcript, find what you missed, replay those lines and read along.")}</li>
<li>${L("答错或猜对的题进错题本，系统会自动安排复习。", "Questions you miss or guess go on a review list, and their review is scheduled for you.")}</li>
<li>${L("考前用模拟题完整做一遍，练习时间分配和作答节奏。", "Before the exam, take a full mock test to practise timing and pacing.")}</li>
</ol>
<h2>${L("常见问题", "Questions")}</h2>
<dl>
<dt>${L("免费吗？要注册吗？", "Is it free? Do I need an account?")}</dt><dd>${L("完全免费，不用注册。进度保存在这个浏览器里。", "It's free, with no sign-up. Progress stays in this browser.")}</dd>
<dt>${L("录音是真题吗？", "Are these past-paper recordings?")}</dt><dd>${L("不是。剧本全部原创，题型、长度和语速按各级别真题设计；声音由 AI 语音合成（Google Gemini），每段都检查过读音和说话人。", "No. Every script is original, written to each level's formats, length and speed; the voices are AI speech (Google Gemini), and every recording was checked for readings and speakers.")}</dd>
<dt>${L("手机上能用吗？", "Does it work on a phone?")}</dt><dd>${L("可以，用手机浏览器打开就行，不用下载 App。", "Yes. Open it in your phone's browser; there's no app to install.")}</dd>
<dt>${L("可以下载 MP3 吗？", "Can I download the MP3s?")}</dt><dd>${L("目前只能在线播放；打开过的录音会缓存，之后网络不好也能放。", "Not for now. They play online, and recordings you've opened are cached so they still play on a weak connection.")}</dd>
<dt>${L("想听真实的日语？", "Want real-world Japanese too?")}</dt><dd>${L(`可以配合两档播客：<a href="${podcastUrl(false, "listening-hub")}" target="_blank">Japanese Daily News</a>（N5–N3），每天一则日语新闻，逐句讲解，附原文和翻译；<a href="${podcastUrl(false, "listening-hub", null, "nihongo")}" target="_blank">日本語で聞くニュース</a>（N3–N2），全日语，新闻读一遍再用日语讲解。`, `Pair it with two podcasts: <a href="${podcastUrl(true, "listening-hub")}" target="_blank">Japanese Daily News</a> (N5–N3), a Japanese news story every day explained sentence by sentence, with a transcript and translation; and <a href="${podcastUrl(true, "listening-hub", null, "nihongo")}" target="_blank">日本語で聞くニュース</a> (N3–N2), all in Japanese: the news read and then talked through.`)}</dd>
</dl>
</section>`;
    const ckHubMeta = {
      en: {
        title: "JLPT Listening Practice: Free N5–N1 Audio with Transcripts",
        desc: `Free JLPT listening practice website: ${total} original recordings from N5 to N1, every item type, with transcripts, translations and explanations. No sign-up.`,
        h1: "JLPT Listening Practice", crumb: "Listening", nav: "",
        lead: "Choose your level. Listen, answer, then read the transcript and see why each option is right or wrong.",
      },
      zh: {
        title: "JLPT 听力练习网站 - N5 到 N1 免费在线听力题，带音频和原文",
        desc: `免费 JLPT 听力练习网站：N5 到 N1 共 ${total} 段原创录音，覆盖全部听力题型，带原文、翻译和解析，打开即用，无需注册。`,
        h1: "JLPT 听力练习", crumb: "听力", nav: "",
        lead: "选择你的级别。听完作答，再看原文和每个选项为什么对、为什么错。",
      },
    };
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", L = (zh, e) => (en ? e : zh), v = langVariant("listening", lang);
      const m = ckHubMeta[lang.code];
      writeLangPage("listening", lang, localizePage(renderQuiz(lang, {
        ...m, ogImage: "listening/og-image.png",
        body: `<div class="table-scroll"><table class="hub-table"><tbody>${ORDER.map((l) => row(l, L)).join("")}</tbody></table></div>`,
        about: about(L),
        schema: JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans", educationalLevel: "JLPT N5–N1", isAccessibleForFree: true, learningResourceType: "Listening practice", about: { "@type": "Thing", name: "Japanese language" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    quizPageIds.push("listening");
  }

  // /reading/, /vocabulary/, /mock-test/: level-less hubs like /listening/, for
  // "jlpt reading practice" style searches and the sidebar's 做题 group.
  const ORDER5 = ["N5", "N4", "N3", "N2", "N1"].filter((l) => quizBundles[l]);
  const typeNames = (types, L) => types.map((k) => L(QUIZ_TYPES[k].zh, QUIZ_TYPES[k].en)).join(L("、", ", "));
  const subStats = (level, group) => {
    const b = quizBundles[level], types = Object.keys(b.practice.types).filter((k) => b.practice.types[k].g === group);
    const qs = b.practice.questions.filter((q) => types.includes(q.type));
    return { types, qs: qs.length, passages: new Set(qs.map((q) => q.passage).filter(Boolean)).size };
  };
  const hubPage = (id, metaBy, rowsFor, aboutFor, resourceType) => {
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", L = (zh, e) => (en ? e : zh), v = langVariant(id, lang), m = metaBy[lang.code];
      writeLangPage(id, lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: `${id}/og-image.png`,
        body: `<div class="table-scroll"><table class="hub-table"><tbody>${ORDER5.map((l) => rowsFor(l, L)).join("")}</tbody></table></div>`,
        about: aboutFor(L),
        schema: JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans", educationalLevel: "JLPT N5–N1", isAccessibleForFree: true, learningResourceType: resourceType, about: { "@type": "Thing", name: "Japanese language" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    quizPageIds.push(id);
    console.log(`  Generated dist/${id}/ (hub)`);
  };
  // /words/: the reader's word list on its own page, all levels (site/words.js;
  // the same jp_quiz_v1 words every page adds to). word-levels.json: lemma → the
  // lowest level whose meanings file has it, for words saved without a level.
  {
    const order = ["N5", "N4", "N3", "N2", "N1"], levels = {};
    for (const lv of order) {
      const f = path.join(__dirname, "questions", "words", `${lv}.json`);
      if (!fs.existsSync(f)) continue;
      for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(f, "utf-8")))) if (v && !v.skip && !levels[k]) levels[k] = lv;
    }
    const levelsSrc = writeQuizData("word-levels.json", levels);
    const WB_JS = TODAY_JS_SRC + fs.readFileSync(path.join(__dirname, "site", "words.js"), "utf-8");
    fs.writeFileSync(path.join(__dirname, "dist", "words.js"), WB_JS, "utf-8");
    const wbHash = require("crypto").createHash("md5").update(WB_JS).digest("hex").slice(0, 8);
    const wbCss = `<style>#wb-app,#mg-app{margin-top:1rem}
.wb-tabs{display:flex;flex-wrap:wrap;gap:.4rem;margin:0 0 1rem}.wb-tabs button{font:inherit;font-size:.9rem;padding:.3rem .85rem;border-radius:var(--radius-pill,16px);border:1px solid var(--border);background:var(--card-bg);color:var(--ui);cursor:pointer}.wb-tabs button small{color:var(--text-muted)}.wb-tabs button[aria-selected=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wb-tabs button[aria-selected=true] small{color:inherit;opacity:.8}
.wb-gone{position:sticky;top:calc(var(--head-h,0px) + .5rem);z-index:5;padding:.6rem .9rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--bg)}@media (max-width:768px){.wb-gone{top:calc(var(--mbar-h,52px) + .5rem)}}.wb-sum{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem;padding:.7rem .9rem;border-radius:var(--radius);background:var(--chip-bg);margin:0 0 1rem}
.wb-btn{font:inherit;font-size:.88rem;padding:.35rem .8rem;border-radius:8px;border:1px solid var(--border);background:var(--card-bg);color:var(--ui);cursor:pointer;white-space:nowrap}.wb-primary{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wb-big{font-size:1.05rem;padding:.6rem 1.6rem}
.wb-list{list-style:none;padding:0;margin:0}.wb-list li{display:grid;grid-template-columns:minmax(6rem,auto) 1fr auto;gap:.3rem 1rem;align-items:center;padding:.65rem .2rem;border-bottom:1px solid var(--border)}
.wb-w{font-size:1.25rem;font-weight:600}.wb-w rt{font-size:.55em;font-weight:400}.wb-meta{font-size:.8rem;color:var(--text-muted);margin-top:.15rem}.wb-lv{display:inline-block;font-size:.72rem;padding:0 .4rem;margin-right:.45rem;border:1px solid var(--border);border-radius:6px}
.wb-acts{display:flex;gap:.35rem}.wb-pages{display:flex;flex-wrap:wrap;gap:.35rem;margin:1rem 0}.wb-pages button:disabled{opacity:.4;cursor:default}.wb-pg.on{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wb-done{margin-top:1.4rem}.wb-done summary{cursor:pointer;font-weight:600;margin-bottom:.4rem}.wb-muted{color:var(--text-muted)}.wb-empty{padding:1.2rem 1rem;border:1px dashed var(--border);border-radius:var(--radius)}
.wb-top{display:flex;gap:1rem;align-items:center;margin-bottom:1rem;color:var(--text-muted)}.wb-link{font:inherit;border:0;background:none;color:var(--ui);cursor:pointer;padding:0}
.wb-card{text-align:center;padding:2rem 1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}.wb-card-w{font-size:2.4rem;font-weight:700;margin:.4rem 0 1rem}.wb-card-w rt{font-size:.45em;font-weight:400}.wb-card-m{font-size:1.1rem;margin:0 0 1.2rem}.wb-card-acts{display:flex;justify-content:center;gap:.6rem;flex-wrap:wrap}.wb-card kbd{font-size:.7rem;opacity:.6}
@media (max-width:600px){.wb-list li{grid-template-columns:1fr auto}.wb-list.mg-list li{grid-template-columns:minmax(0,1fr)}.wb-acts{grid-column:1/-1}}</style>`;
    const meta = {
      en: { title: "Word List — Review the Japanese Words You Saved", desc: "Every Japanese word you saved on jpnotes.dev, from lessons, practice questions and audio pages, sorted by JLPT level, with spaced-repetition flashcards.", h1: mineRow("words").en, crumb: mineRow("words").en,
        lead: "Every word you save while you study and practise is kept here." },
      zh: { title: "生词本 - 全站收藏的日语单词，按级别背", desc: "你在 jpnotes.dev 课文、练习题、语法听读页加入的所有日语单词，按 JLPT 级别分开，用间隔重复的单词卡背。", h1: mineRow("words").zh, crumb: mineRow("words").zh,
        lead: "你在学习和练习过程中收藏的单词都会保存在这里。" },
    };
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", v = langVariant("words", lang), m = meta[lang.code];
      writeLangPage("words", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler (2026-11-24, AdSense thin pages)
        body: `${wbCss}<div id="wb-app" data-levels="${levelsSrc}"${WORDS_LIVE ? ' data-lvw="1"' : ""}><p class="wb-muted">${en ? "Loading…" : "加载中…"}</p></div><script src="${SITE_PATH}words.js?v=${wbHash}" defer></script>`,
        about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    console.log("  Generated dist/words/ (word list)");

    // /messages/: 消息 — replies to my posts and comments, moderation results, and what I posted
    // (notes.js messagesPage(), #jp-messages; 2026-12-03). noindex: empty for a crawler.
    if (NOTES_SRC) {
      const meta = {
        en: { title: "Messages — Replies to Your Posts", desc: "Replies to your posts and comments on jpnotes.dev, and everything you have posted.", h1: "Messages", crumb: "Messages", lead: "Replies to your threads, replies and comments, whether they were published, and everything you have posted." },
        zh: { title: "消息 - 别人对你帖子的回复", desc: "别人对你在 jpnotes.dev 发的帖子、评论的回复，以及你发过的所有内容。", h1: "消息", crumb: "消息", lead: "别人对你的帖子、回复和评论的回复，审核结果，以及你发过的所有内容。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("messages", lang), m = meta[lang.code];
        writeLangPage("messages", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: true,
          body: `<div id="jp-messages" style="margin-top:1rem"><p>${en ? "Loading…" : "加载中…"}</p></div>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log("  Generated dist/messages/");
    }

    // /survey/: reader survey (site/survey.js; 2026-12-03). noindex, not in the sitemap; readers
    // reach it from the card under a finished practice set (settings-modal.js).
    {
      const SV_JS = fs.readFileSync(path.join(__dirname, "site", "survey.js"), "utf-8");
      fs.writeFileSync(path.join(__dirname, "dist", "survey.js"), SV_JS, "utf-8");
      const svHash = require("crypto").createHash("md5").update(SV_JS).digest("hex").slice(0, 8);
      const svCss = `<style>#survey-app{margin-top:1rem}.sv-q{border:0;padding:0;margin:0 0 1.6rem}.sv-q legend{font-weight:600;margin-bottom:.6rem;line-height:1.5}.sv-q legend small{font-weight:400;color:var(--text-muted);font-size:.82rem}
.sv-n{display:inline-grid;place-items:center;width:1.5rem;height:1.5rem;margin-right:.5rem;border-radius:50%;background:var(--chip-bg);font-size:.8rem;vertical-align:1px}
.sv-opts{display:flex;flex-wrap:wrap;gap:.45rem}.sv-opts button{font:inherit;font-size:.92rem;padding:.45rem .9rem;border-radius:var(--radius-pill,16px);border:1px solid var(--border);background:var(--card-bg);color:var(--text);cursor:pointer}.sv-opts button[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.sv-scale{gap:.3rem}.sv-scale button{min-width:2.4rem;padding:.45rem .5rem;text-align:center}
.sv-q textarea,.sv-q input{width:100%;box-sizing:border-box;font:inherit;padding:.55rem .7rem;border:1px solid var(--border);border-radius:8px;background:var(--card-bg);color:var(--text)}
.sv-go{margin:1rem 0 2rem}.sv-send{font:inherit;font-size:1.05rem;padding:.65rem 2rem;border-radius:8px;border:1px solid var(--ui);background:var(--ui);color:var(--ui-on);cursor:pointer}.sv-send:disabled{opacity:.6}
.sv-msg{padding:.6rem .8rem;border-radius:var(--radius);background:var(--chip-bg)}.sv-card{padding:1rem 1.1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}</style>`;
      const meta = {
        en: { title: "Reader Survey", desc: "One or two minutes: what you study for, what you use, and what jpnotes.dev should build next.", h1: "Help shape jpnotes.dev", crumb: "Survey", lead: "One or two minutes. What you study for, what you use here, and what we should build next — AI speaking practice, lesson videos, a podcast. Every answer is read." },
        zh: { title: "读者问卷", desc: "花一两分钟告诉我们：你为什么学日语、常用什么、希望本站接下来做什么。", h1: "帮我们决定接下来做什么", crumb: "问卷", lead: "大约一两分钟。你为什么学日语、在本站常用什么、希望接下来做什么——AI 口语陪练、讲解视频、播客。每一份回答都会认真看。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("survey", lang), m = meta[lang.code];
        writeLangPage("survey", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: true,
          body: `${svCss}<div id="survey-app"><p>${en ? "Loading…" : "加载中…"}</p></div><script src="${SITE_PATH}survey.js?v=${svHash}" defer></script>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log("  Generated dist/survey/ (reader survey)");
    }

    // /extension/ and /extension/welcome/ (2026-12-11): what the browser extension does and
    // where to get it, and the page the extension opens once after it is installed (the
    // reader tries it there: site/ext-page.js ticks the steps). Until EXT_STORE_URL is
    // set the first is noindex, unlinked, out of the sitemap, and says "not in the store
    // yet"; the welcome page is always noindex. Pictures are cut from images/ext-shots/.
    {
      const EP_JS = fs.readFileSync(path.join(__dirname, "site", "ext-page.js"), "utf-8");
      fs.writeFileSync(path.join(__dirname, "dist", "ext-page.js"), EP_JS, "utf-8");
      const epHash = require("crypto").createHash("md5").update(EP_JS).digest("hex").slice(0, 8);
      const shots = path.join(__dirname, "images", "ext-shots"), imgDir = path.join(__dirname, "dist", "images", "ext");
      fs.mkdirSync(imgDir, { recursive: true });
      const CUT = { left: 154, top: 96, width: 972, height: 410 };   // the article in the 1280×800 store pictures
      const IMG = {};
      for (const [name, src, cut, w] of [
        ["hover-en", "1-hover-en.png", CUT], ["hover-zh", "1-hover-zh.png", CUT], ["marks", "2-levels-furigana-en.png", CUT],
        ["popup-en", "3-popup-en.png", { left: 700, top: 0, width: 420, height: 800 }], ["popup-zh", "3-popup-zh.png", { left: 700, top: 0, width: 420, height: 800 }],
        ["words-en", "4-wordlist-en.png", null, 1000], ["words-zh", "4-wordlist-zh.png", null, 1000],
      ]) {
        let im = sharp(path.join(shots, src));
        if (cut) im = im.extract(cut);
        if (w) im = im.resize({ width: w });
        const { data, info } = await im.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
        fs.writeFileSync(path.join(imgDir, `${name}.webp`), data);
        IMG[name] = { w: info.width, h: info.height, v: require("crypto").createHash("md5").update(data).digest("hex").slice(0, 8) };
      }
      const img = (name, alt, cls) => `<img${cls ? ` class="${cls}"` : ""} src="${SITE_PATH}images/ext/${name}.webp?v=${IMG[name].v}" width="${IMG[name].w}" height="${IMG[name].h}" alt="${alt}" loading="lazy" decoding="async">`;
      const LV_CHIPS = `<ul class="ext-lv" aria-hidden="true">${[["N5", "#b9ecd0"], ["N4", "#b8dcff"], ["N3", "#ffe072"], ["N2", "#ffbe94"], ["N1", "#dcc2ff"]].map(([l, c]) => `<li style="background:${c}">${l}</li>`).join("")}</ul>`;
      const epCss = `<style>#ext-app{margin-top:.4rem}#ext-app:not([data-ext=on]) .ext-when-on,#ext-app:not([data-ext=off]) .ext-when-off,#ext-app[data-ext=on] .ext-get{display:none}
.ext-cta{display:flex;flex-wrap:wrap;align-items:center;gap:.7rem 1.2rem;margin:1.1rem 0 .3rem}.ext-btn{display:inline-flex;align-items:center;gap:.5rem;font-weight:600;font-size:1.05rem;padding:.7rem 1.4rem;border-radius:10px;background:var(--ui);color:var(--ui-on);border:1px solid var(--ui);text-decoration:none}.ext-btn:hover{filter:brightness(1.1);color:var(--ui-on)}
.ext-soon{display:inline-block;padding:.65rem 1.1rem;border-radius:10px;border:1px dashed var(--border);background:var(--card-bg);font-weight:600}.ext-ok{display:inline-block;padding:.65rem 1.1rem;border-radius:10px;background:var(--ui-soft);font-weight:600}.ext-warn{padding:.7rem 1rem;border-radius:var(--radius);border:1px solid var(--border);background:var(--chip-bg);line-height:1.7}
.ext-sub{color:var(--text-muted);font-size:.88rem;line-height:1.7;margin:.2rem 0 0}
.ext-f{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:1.4rem 2.4rem;align-items:start;margin:2.8rem 0}.ext-f:nth-of-type(even) figure{order:-1}.ext-f h2{font-size:1.3rem;margin:0 0 .6rem;border:0;padding:0}.ext-f p,.ext-f li,.ext-more li,.ext-more p,.ext-steps p,.ext-steps li li{line-height:1.8}.ext-f ul{padding-left:1.2rem;margin:.5rem 0 0}
.ext-f figure{margin:0}.ext-f img{display:block;width:100%;height:auto;border:1px solid var(--border);border-radius:var(--radius);background:#fff}.ext-f img.tall{max-width:290px;margin:0 auto}
@media(max-width:820px){.ext-f{grid-template-columns:1fr;margin:2rem 0}.ext-f:nth-of-type(even) figure{order:0}}
.ext-lv{display:flex;flex-wrap:wrap;gap:.4rem;margin:.7rem 0 0!important;padding:0!important;list-style:none}.ext-lv li{font:700 .72rem/1 system-ui,sans-serif;letter-spacing:.04em;color:#16203a;border-radius:3px;padding:.32em .5em .26em}
.ext-more h2{font-size:1.2rem;margin:2.4rem 0 .6rem}.ext-more h3{font-size:1rem;margin:1.2rem 0 .2rem}.ext-more h3+p{margin-top:0}
.ext-steps{list-style:none;counter-reset:s;padding:0;margin:1.4rem 0 0}.ext-steps>li{counter-increment:s;position:relative;padding:0 0 1.6rem 2.9rem;border-left:0}.ext-steps>li::before{content:counter(s);position:absolute;left:0;top:.05rem;width:1.9rem;height:1.9rem;display:grid;place-items:center;border-radius:50%;background:var(--chip-bg);font-weight:700;font-size:.95rem}
.ext-steps>li.done::before{content:"✓";background:var(--ui);color:var(--ui-on)}.ext-steps h2{font-size:1.15rem;margin:0 0 .3rem;border:0;padding:0;line-height:1.9rem}.ext-steps p{margin:.2rem 0 .5rem}.ext-steps ul{margin:.3rem 0 .5rem;padding-left:1.2rem}
#ext-try{margin:.8rem 0 .2rem;padding:1.3rem 1.4rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg);font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif;font-size:1.3rem;line-height:2.5}#ext-try p{margin:0}
.ext-ico{vertical-align:-3px;border-radius:4px}
kbd{font:600 .82em/1 system-ui,sans-serif;padding:.2em .45em;border:1px solid var(--border);border-bottom-width:2px;border-radius:5px;background:var(--card-bg)}</style>`;
      const live = !!EXT_STORE_URL;
      const ICO = `<img class="ext-ico" src="${SITE_PATH}favicon-48.png" width="18" height="18" alt="jpnotes">`;   // the toolbar icon, as a picture (text would get the extension's own furigana)
      const meta = {
        en: { title: "jpnotes Extension — JLPT Hover Dictionary & Furigana for Chrome", desc: "A free Chrome extension for reading real Japanese: hover over a word for its reading, meaning and JLPT level, get furigana only where you need it, and save words to your jpnotes word list.",
          h1: "Read real Japanese with a JLPT hover dictionary", crumb: "Browser extension",
          lead: "The jpnotes extension works on any web page. Hover over a word to see its reading, meaning and JLPT level; get furigana only on the words you probably don't know; save words to your jpnotes word list. It is free, and nothing you read leaves your browser." },
        zh: { title: "jpnotes 浏览器插件 | 悬停查词、JLPT 级别、注音（Chrome）", desc: "免费的 Chrome 插件，用来读真实的日语网页：鼠标停在词上就看到读音、释义和 JLPT 级别，只给你大概不认识的词加注音，查到的词一键存进 jpnotes 生词本。",
          h1: "读真实的日语网页：带 JLPT 级别的悬停词典", crumb: "浏览器插件",
          lead: "jpnotes 插件在任何网页上都能用。鼠标停在词上，就看到读音、释义和 JLPT 级别；注音只加在你大概不认识的词上；查到的词可以存进 jpnotes 生词本。免费，你看的内容不会离开浏览器。" },
      };
      const wmeta = {
        en: { title: "jpnotes Extension — Quick Start", desc: "The jpnotes browser extension is installed: try the hover dictionary here and set it up in a minute.", h1: "It's installed. Try it right here", crumb: "Quick start",
          lead: "Four small steps, about a minute. Each one gets a tick when you've done it." },
        zh: { title: "jpnotes 插件 | 上手指南", desc: "jpnotes 浏览器插件已装好：在这一页试试悬停查词，一分钟设置好。", h1: "插件装好了，就在这一页试一下", crumb: "上手指南",
          lead: "四小步，大约一分钟。做完一步，前面会打上勾。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", L = lang.code, T = (zh, e) => (en ? e : zh), base = `${SITE_PATH}${lang.dir}`;
        const crumbs = (v, extra) => JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, ...extra.map(([name, item], i) => ({ "@type": "ListItem", position: i + 2, name, item }))] },
          ...(live && v.id === "extension" ? [{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "jpnotes — JLPT Hover Dictionary & Furigana", applicationCategory: "BrowserApplication", operatingSystem: "Chrome", url: v.url, installUrl: EXT_STORE_URL, inLanguage: lang.htmlLang, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }] : [])]).replace(/</g, "\\u003c");
        // ── /extension/ ──
        const cta = `<div class="ext-cta ext-get">${live
          ? `<a class="ext-btn" href="${EXT_STORE_URL}" target="_blank" rel="noopener" data-ext-install="page">${T("添加到 Chrome（免费）", "Add to Chrome — free")}</a>`
          : `<span class="ext-soon">${T("还没上架 Chrome 应用商店", "Not in the Chrome Web Store yet")}</span>`}</div>
<div class="ext-cta ext-when-on"><span class="ext-ok">✓ ${T("已安装", "Installed")} <span data-ext-ver></span></span><a href="${base}extension/welcome/">${T("看上手指南 →", "Open the quick start →")}</a></div>
<p class="ext-sub ext-get">${live ? "" : T("上架后，安装按钮会出现在这里。", "The install button will be here once it is.") + " "}${T("支持 Chrome、Edge、Brave 等电脑版 Chromium 浏览器。界面和释义：简体中文、繁體中文、English、Tiếng Việt、한국어。", "For Chrome, Edge, Brave and other desktop Chromium browsers. Interface and meanings in English, 简体中文, 繁體中文, Tiếng Việt and 한국어.")}</p>`;
        const body = `${epCss}<div id="ext-app" data-page="page">${cta}
<section class="ext-f"><div><h2>${T("鼠标一停，答案就在", "Hover over a word, get the answer")}</h2>
<p>${T("读音、释义、JLPT 级别、一句例句，还有一道用到这个词的 jpnotes 练习题。变形也认得：行かなかった 会按 行く 来查。", "Reading, meaning, JLPT level, an example sentence, and a jpnotes practice question that uses the word. Conjugated forms are understood: 行かなかった is looked up as 行く.")}</p>
<ul><li>${T("约 30 万词，外加 15 万个人名、地名；下载一次后离线可用", "About 300,000 words plus 150,000 names of people and places; works offline after the first download")}</li><li>${T("觉得卡片太多？可以设成按住 Shift、Alt 或 Ctrl 才出", "Too many pop-ups? Have the card appear only while you hold Shift, Alt or Ctrl")}</li><li>${T("一个快捷键开关，不想用的网站可以单独关闭", "One shortcut turns it on and off, and you can switch it off per site")}</li>
<li>${T("卡片上还有声调（东京音）、这个写法的其他读音、复合词由哪些词组成", "The card also shows the pitch accent (Tokyo), a spelling's other readings, and the words a compound is made of")}</li>
<li>${T("年号、大数、面积直接换算：<span lang=\"ja\">令和7年</span> → 2025 年，<span lang=\"ja\">1億2000万</span> → 120,000,000，<span lang=\"ja\">6畳</span> → 9.72 m²", "Era years, big numbers and room sizes come in plain figures: 令和7年 → 2025, 1億2000万 → 120,000,000, 6畳 → 9.72 m²")}</li>
<li>${T("页面内嵌框架和输入框里的日文也能查；图片的文字说明，按住 Shift 把鼠标停在图片上", "Japanese inside frames and text boxes is looked up too; for a picture's description, hold Shift with the pointer on the picture")}</li>
<li>${T("卡片出现时可以用键盘：<kbd>S</kbd> 存词，<kbd>P</kbd> 朗读，<kbd>C</kbd> 复制，<kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> 看前后的词", "With a card up, use the keyboard: <kbd>S</kbd> save, <kbd>P</kbd> read aloud, <kbd>C</kbd> copy, <kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> for the word before and after")}</li></ul></div>
<figure>${img("hover-" + L, T("悬停在「期待されて」上出现的卡片：读音、N3、释义、例句", "The card over 期待されて: reading, N3, meaning and an example sentence"))}</figure></section>
<section class="ext-f"><div><h2>${T("只在需要的地方提示", "Help only where you need it")}</h2>
<p>${T("打开「标出级别」或「注音」，插件会标出这一页的一部分词，最难的优先。标多少由你定：拖滑块，或者交给「自动」，它只标你大概不认识的词，依据是你在学的级别、查过和存过的词，以及你的 jpnotes 生词本。", "Turn on Mark levels or Furigana and the extension marks a share of the page's words, hardest first. You choose how much: drag the slider, or leave it on Auto, which marks only the words you probably don't know, judged from the level you study for, the words you looked up and saved, and your jpnotes word list.")}</p>
<p>${T("在卡片上点「已会」，这个词以后不再标出。颜色和本站一致：", "Press “I know it” on a card and that word is never marked again. The colours are the ones this site uses:")}</p>${LV_CHIPS}</div>
<figure>${img("marks", T("一篇新闻：自动模式下，只有较难的词带下划线和注音", "A news article on Auto: only the harder words carry an underline and furigana"))}</figure></section>
<section class="ext-f"><div><h2>${T("读之前，先看这一页有多难", "See how hard a page is before you read it")}</h2>
<p>${T("点工具栏图标：这一页各级别的词占多少，你大概认识其中百分之几。同一个面板里还有今天查过的词的小测验。", "Click the toolbar icon: the page's words by JLPT level, and the share you probably know. The same panel has a short quiz on the words you looked up today.")}</p></div>
<figure>${img("popup-" + L, T("工具栏面板：提示多少、这一页的级别分布、今天的小测验", "The toolbar panel: how much help, the page's words by level, today's quiz"), "tall")}</figure></section>
<section class="ext-f"><div><h2>${T("查到的词，进你的生词本", "The words you find go to your word list")}</h2>
<p>${T("在卡片上点「＋ 生词本」。下次打开 jpnotes.dev，这些词已经在<a href=\"" + base + "words/\">生词本</a>里，按间隔复习；登录的话会同步到你的其他设备。", "Press “＋ Word list” on a card. The next time you open jpnotes.dev the words are in your <a href=\"" + base + "words/\">word list</a>, ready for spaced review; if you are signed in they sync to your other devices.")}</p></div>
<figure>${img("words-" + L, T("jpnotes 生词本里从网页上存下的词", "Words saved from a web page, in the jpnotes word list"))}</figure></section>
<div class="ext-more">
<h2>${T("隐私", "Privacy")}</h2>
<ul><li>${T("查词、标注、注音都在你的浏览器里完成。你看的网页、网址和查过的词不会发给本站，也不会发给任何人。", "Lookups, marks and furigana all happen in your browser. The pages you read, their addresses and the words you look up are never sent to this site or to anyone else.")}</li>
<li>${T("插件里没有统计代码。它只在本机记着你查过、存过、标为「已会」的词，用来决定该提示哪些词。", "The extension has no analytics. On your device it remembers the words you looked up, saved or marked “I know it”, to decide which words to give a hint for.")}</li>
<li>${T("完整说明：", "The full text: ")}<a href="${base}about/#extension-privacy">${T("浏览器插件的隐私", "Browser extension privacy")}</a></li></ul>
<h2>${T("常见问题", "Questions")}</h2>
<h3>${T("要钱吗？", "Is it free?")}</h3><p>${T("不要钱，也不需要注册账号。", "Yes. No account is needed either.")}</p>
<h3>${T("支持哪些浏览器？", "Which browsers does it work in?")}</h3><p>${T("电脑上的 Chrome、Edge、Brave 等 Chromium 浏览器。Firefox、Safari 和手机浏览器暂时不支持。", "Chrome, Edge, Brave and other Chromium browsers on a computer. Not Firefox, Safari or phone browsers for now.")}</p>
<h3>${T("和别的悬停词典有什么不同？", "How is it different from other hover dictionaries?")}</h3><p>${T("10ten、Yomitan 这类通用词典做得很好。这个插件是给备考 JLPT 的人做的：每个词标出级别，只提示超出你水平的词，存下的词直接进入带复习安排的生词本，还能跳到用到这个词的练习题。", "General dictionaries such as 10ten and Yomitan are very good. This one is made for people studying for the JLPT: every word shows its level, hints go only to words above your level, saved words land in a word list with spaced review, and a card links to a practice question that uses the word.")}</p>
<h3>${T("级别准吗？", "How reliable are the levels?")}</h3><p>${T("JLPT 官方不公布词表。级别来自学习者普遍使用的 Jonathan Waller 词表；不在词表里的词按本站题库估算，显示为「约 N2」。", "The JLPT publishes no official word lists. Levels come from Jonathan Waller's lists, the ones learners commonly use; a word outside them shows a level estimated from this site's questions, marked “~N2”.")}</p>
<h2>${T("来源", "Credits")}</h2>
<p>${T("词典：", "Dictionary: ")}<a href="https://www.edrdg.org/jmdict/j_jmdict.html" rel="noopener">JMdict</a>${T("、", ", ")}<a href="https://www.edrdg.org/enamdict/enamdict_doc.html" rel="noopener">JMnedict</a>${T("、", ", ")}<a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project" rel="noopener">KANJIDIC</a> (EDRDG, CC BY-SA 4.0)${T("。声调：", ". Pitch accent: ")}<a href="https://github.com/mifunetoshiro/kanjium" rel="noopener">Kanjium</a> (CC BY-SA 4.0)${T("。JLPT 级别：", ". JLPT levels: ")}Jonathan Waller, <a href="http://www.tanos.co.uk/jlpt/" rel="noopener">tanos.co.uk</a> (CC BY)${T("。JLPT 核心词的中文释义由本站编写。", ". The Chinese meanings of the JLPT core words are written by this site.")}</p>
</div></div><script src="${SITE_PATH}ext-page.js?v=${epHash}" defer></script>`;
        const v = langVariant("extension", lang), m = meta[L];
        writeLangPage("extension", lang, localizePage(renderQuiz(lang, { ...m, nav: "", ogImage: "og-image.png", noindex: !live, body, about: "", schema: crumbs(v, [[m.crumb, v.url]]) }, v, "", null), lang, localizedPageIds));
        // ── /extension/welcome/ ──
        const wm = wmeta[L], wv = langVariant("extension/welcome", lang);
        const wbody = `${epCss}<div id="ext-app" data-page="welcome">
<p class="ext-warn ext-when-off">${T("这一页没有检测到插件。刚装好的话，刷新一下这一页；还没装的话，", "This page can't see the extension. If you have just installed it, reload this page; if you haven't installed it yet, ")}<a href="${base}extension/">${T("先看看它能做什么", "see what it does")}</a>${T("。", ".")}</p>
<p class="ext-when-on"><span class="ext-ok">✓ ${T("插件正在这一页上运行", "The extension is running on this page")} <span data-ext-ver></span></span></p>
<ol class="ext-steps">
<li data-step="hover"><h2>${T("把鼠标停在一个词上", "Rest the mouse on a word")}</h2><p>${T("在下面这段话里随便挑一个词，停半秒，卡片就出来：读音、释义、JLPT 级别。", "Pick any word in the text below and wait half a second. A card comes up with its reading, meaning and JLPT level.")}</p>
<div id="ext-try" lang="ja"><p>週末、友だちと京都へ旅行に行きました。紅葉の季節だったので、有名な寺はどこも観光客で混雑していました。それでも、静かな庭園を眺めながらお茶を飲む時間は、とても贅沢に感じられました。伝統を守り続ける職人の話も聞けて、忘れられない思い出になりました。</p></div></li>
<li data-step="pin"><h2>${T("把图标固定到工具栏", "Pin the icon to the toolbar")}</h2><p>${T("点浏览器右上角的拼图图标，再点 jpnotes 旁边的图钉。" + ICO + " 就会一直留在工具栏上。", "Click the puzzle-piece icon at the top right of the browser, then the pin next to jpnotes. The " + ICO + " icon then stays on the toolbar.")}</p></li>
<li data-step="marks"><h2>${T("告诉它你的级别，再打开标注", "Tell it your level, then turn on the marks")}</h2><p>${T("点 " + ICO + " 图标，选「我在学的级别」，然后打开「标出级别」或「注音」。上面那段话里，超出你水平的词会带上下划线和假名。", "Click the " + ICO + " icon, choose “I'm studying for”, then switch on Mark levels or Furigana. In the text above, the words beyond your level get an underline and a reading.")}</p>
<p>${T("标多少可以调：「自动」只标你大概不认识的词，也可以关掉自动，自己拖滑块。颜色对应级别：", "You can change how much is marked: Auto marks only the words you probably don't know, or switch Auto off and drag the slider. Each colour is a level:")}</p>${LV_CHIPS}</li>
<li data-step="save"><h2>${T("存一个词", "Save a word")}</h2><p>${T("在卡片上点「＋ 生词本」。这个词会出现在你的 jpnotes <a href=\"" + base + "words/\">生词本</a>里，到时间会提醒你复习。已经认识的词点「已会」，以后不再标出。", "Press “＋ Word list” on a card. The word appears in your jpnotes <a href=\"" + base + "words/\">word list</a> and comes up for review when it is due. For a word you already know, press “I know it” and it is never marked again.")}</p></li>
</ol>
<div class="ext-more"><h2>${T("还可以这样用", "Good to know")}</h2>
<ul><li>${T("<kbd>Alt</kbd> + <kbd>J</kbd>（Mac 是 <kbd>⌥</kbd> + <kbd>J</kbd>）：开关悬停查词。", "<kbd>Alt</kbd> + <kbd>J</kbd> (<kbd>⌥</kbd> + <kbd>J</kbd> on a Mac) turns the hover dictionary on and off.")}</li>
<li>${T("卡片出得太勤？在面板的「查词方式」里改成按住 Shift、Alt 或 Ctrl 才出。", "Cards coming up too often? Under “Look up” in the panel, choose to show them only while you hold Shift, Alt or Ctrl.")}</li>
<li>${T("卡片出现时可以用键盘：<kbd>S</kbd> 存词，<kbd>P</kbd> 朗读，<kbd>C</kbd> 复制这个词，<kbd>E</kbd> 连读音和释义一起复制，<kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> 看前一个、后一个词，<kbd>Esc</kbd> 关闭。和某个网站自己的快捷键冲突的话，在面板里关掉「卡片快捷键」。", "With a card up, the keyboard works on it: <kbd>S</kbd> save, <kbd>P</kbd> read aloud, <kbd>C</kbd> copy the word, <kbd>E</kbd> copy it with reading and meaning, <kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> the word before and after, <kbd>Esc</kbd> close. If that clashes with a site's own shortcuts, switch off “Keys on the card” in the panel.")}</li>
<li>${T("数字也能查：年号、几亿几万这样的大数、几畳几坪，卡片会换算成数字。图片的文字说明：按住 Shift 把鼠标停在图片上。", "Numbers get a card too: era years, figures written with 万 and 億, room sizes in 畳 and 坪. For a picture's description, hold Shift with the pointer on the picture.")}</li>
<li>${T("某个网站上不想用：在那个网站上打开面板，勾上「在这个网站上关闭」。", "Don't want it on some site? Open the panel there and tick “Off on this site”.")}</li>
<li>${T("想在别的设备上也看到存下的词：在 jpnotes.dev 右上角登录，生词本会自动同步。", "To see your saved words on other devices, sign in at the top right of jpnotes.dev; the word list syncs by itself.")}</li>
<li>${T("插件不上传你看的内容，", "The extension sends nothing you read anywhere: ")}<a href="${base}about/#extension-privacy">${T("隐私说明在这里", "the privacy text is here")}</a>${T("。", ".")}</li></ul>
<p>${T("哪里不好用、哪个词查错了，在下面留言就行。", "If something doesn't work or a word comes up wrong, leave a note below.")}</p></div></div><script src="${SITE_PATH}ext-page.js?v=${epHash}" defer></script>`;
        writeLangPage("extension/welcome", lang, localizePage(renderQuiz(lang, { ...wm, nav: "", ogImage: "og-image.png", noindex: true, body: wbody, about: "", schema: crumbs(wv, [[m.crumb, v.url], [wm.crumb, wv.url]]) }, wv, "", null), lang, localizedPageIds));
      }
      console.log(`  Generated dist/extension/ and dist/extension/welcome/ (${live ? "live" : "not in the store yet: noindex, unlinked"})`);
    }

    // /speak/: an invite-only page; its script comes from the notes Worker (private), this is only the shell.
    if (NOTES_SRC) {
      const SPEAK_SRC = new URL(NOTES_SRC).origin + "/speak.js?v=5";
      // The partners' intro clips are audio/speak/intro-<id>.mp3 on the audio host, like every other mp3 (no portraits since 12-09).
      const spCss = `<style>#speak-app{margin-top:1rem}#speak-app:has(>.sp-loading)~#quiz-feedback,#speak-app:has(>.sp-loading)~.site-footer{display:none}#speak-app h2{font-size:1.05rem;margin:1.4rem 0 .6rem}
.sp-levels{display:flex;flex-wrap:wrap;gap:.4rem}.sp-levels button{font:inherit;font-weight:600;padding:.45rem 1.1rem;border-radius:var(--radius-pill,16px);border:1px solid var(--border);background:var(--card-bg);color:var(--ui);cursor:pointer}.sp-levels button[aria-checked=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.sp-scenes{display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:.5rem}.sp-scenes button{font:inherit;text-align:left;padding:.7rem .85rem;border-radius:var(--radius);border:1px solid var(--border);background:var(--card-bg);color:var(--text);cursor:pointer}.sp-scenes button b{display:block;color:var(--ui)}.sp-scenes button span{font-size:.82rem;color:var(--text-muted)}.sp-scenes button[aria-pressed=true]{border-color:var(--ui);box-shadow:0 0 0 1px var(--ui);background:var(--ui-soft)}
.sp-btn{font:inherit;font-size:.92rem;padding:.45rem 1rem;border-radius:8px;border:1px solid var(--border);background:var(--card-bg);color:var(--ui);cursor:pointer}.sp-btn:disabled{opacity:.5}.sp-primary{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.sp-big{font-size:1.1rem;padding:.7rem 1.8rem}.sp-danger{color:var(--accent)}
.sp-go{margin:1.4rem 0;display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}.sp-go .sp-hint{flex-basis:100%}.sp-hint{font-size:.85rem;color:var(--text-muted);margin:.4rem 0}.sp-msg{padding:.6rem .8rem;border-radius:var(--radius);background:var(--chip-bg)}.sp-card{padding:1rem 1.1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}
.sp-bar{position:sticky;top:calc(var(--mbar-h,0px) + 8px);z-index:5;display:flex;align-items:center;gap:.6rem;padding:.6rem .8rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}.sp-state{flex:1;min-width:0}.sp-time{font-variant-numeric:tabular-nums;color:var(--text-muted);font-size:.9rem;white-space:nowrap}@media(max-width:480px){.sp-bar{gap:.45rem;padding:.5rem .65rem}.sp-bar .sp-state{font-size:.9rem;line-height:1.35}.sp-bar .sp-meter{width:28px}.sp-bar .sp-time{font-size:.82rem}.sp-bar .sp-btn{padding:.4rem .8rem}}
.sp-dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--border)}.sp-dot.sp-on{background:#2e8b57;animation:sp-pulse 1.4s infinite}.sp-dot.sp-think{background:#d6a12f;animation:sp-pulse .7s infinite}.sp-dot.sp-ai{background:var(--ui)}@keyframes sp-pulse{50%{opacity:.35}}
.sp-meter{flex:none;width:44px;height:6px;border-radius:3px;background:var(--chip-bg);overflow:hidden}.sp-meter i{display:block;height:100%;width:0;background:#2e8b57;transition:width .08s}
.sp-tools{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;margin:.6rem 0 0}.sp-sm{font-size:.82rem;padding:.3rem .7rem}.sp-check{display:inline-flex;gap:.35rem;align-items:center;font-size:.88rem;color:var(--text-muted);margin:.4rem 0}
.sp-ptt{position:sticky;bottom:calc(12px + env(safe-area-inset-bottom));display:flex;justify-content:center;margin:1rem 0}.sp-ptt .sp-btn{min-width:14rem;box-shadow:0 4px 16px rgba(0,0,0,.18)}.sp-ptt .sp-talking{background:#2e8b57;border-color:#2e8b57}
.sp-log{margin:1rem 0;display:flex;flex-direction:column;gap:.6rem}.sp-line{display:flex;gap:.6rem;align-items:flex-start}.sp-line>span{flex:none;font-size:.75rem;color:var(--text-muted);padding-top:.35rem;width:2rem}.sp-line p{margin:0;padding:.5rem .8rem;border-radius:12px;background:var(--chip-bg);font-size:1.05rem;line-height:1.7}.sp-me{flex-direction:row-reverse}.sp-me>p{background:var(--ui-soft)}.sp-me>span{text-align:right}
.sp-review h3{font-size:1rem;margin:1rem 0 .4rem}.sp-review ul{padding-left:1.2rem}.sp-review li{margin:.3rem 0}</style>`;
      const meta = {
        en: { title: "AI Japanese Speaking Practice", desc: "Talk with an AI partner in Japanese at your JLPT level, in everyday scenes, then get feedback on what you said.", h1: "AI speaking practice", crumb: "Speaking", lead: "Pick your level and a scene, talk with an AI partner out loud, and get feedback afterwards." },
        zh: { title: "AI 日语口语陪练", desc: "按你的 JLPT 级别，在日常场景里和 AI 用日语对话，结束后给你讲评。", h1: "AI 口语陪练", crumb: "口语", lead: "选好级别和场景，开口和 AI 用日语对话，结束后给你讲评。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("speak", lang), m = meta[lang.code];
        writeLangPage("speak", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: true,
          body: `${spCss}<div id="speak-app" data-audio="${AUDIO_BASE}"><p class="sp-hint sp-loading">${en ? "Loading…" : "加载中…"}</p></div><script src="${SPEAK_SRC}" defer></script>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log("  Generated dist/speak/ (invited)");
    }

    // /my-grammar/: the reader's grammar cards (site/my-grammar.js): points added
    // on lesson pages or missed in practice (quiz/qrefs.json), learned = "got it";
    // the card index and card files come from build-anki.js (run after this in CI).
    const qrefsSrc = writeQuizData("qrefs.json", QREFS);
    const MG_JS = TODAY_JS_SRC + fs.readFileSync(path.join(__dirname, "site", "my-grammar.js"), "utf-8");
    fs.writeFileSync(path.join(__dirname, "dist", "my-grammar.js"), MG_JS, "utf-8");
    const mgHash = require("crypto").createHash("md5").update(MG_JS).digest("hex").slice(0, 8);
    const mgCss = `<style>.mg-term{font-size:1.1rem}.mg-card-lv{font-size:.8rem;color:var(--text-muted);margin:0}.mg-back{text-align:left;max-width:40rem;margin:0 auto 1.2rem;line-height:1.75}.mg-back table{border-collapse:collapse;font-size:.9rem;display:block;max-width:100%;overflow-x:auto}.mg-back td,.mg-back th{border:1px solid var(--border);padding:.25rem .5rem}.mg-ex{padding-left:1.2rem}.mg-ex li{margin:.5rem 0}.mg-form{display:flex;gap:.6rem;align-items:baseline;margin:0 0 .6rem}.mg-form>span{flex:none;font-size:.88em}.mg-refs{margin:.8rem 0 0;font-size:.9rem}.mg-refs a{display:inline-block;padding:.35rem 0}.mg-muted{color:var(--text-muted)}
.mg-jump{margin:0 0 .8rem;font-size:.92rem}.mg-plan{margin:2rem 0 1.6rem;scroll-margin-top:calc(var(--mbar-h,0px) + 1rem);padding:1rem 1.1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}.mg-plan h2{font-size:1.15rem;margin:0 0 .7rem}
.mg-plan-row{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .5rem;margin-bottom:.8rem}.mg-lv.on{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.mg-lv small{opacity:.7}.mg-newsel{margin-left:auto}.mg-newsel select{font:inherit;padding:.2rem .4rem;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:inherit}
.mg-prog{display:grid;gap:.4rem;margin:0 0 .8rem}.mg-prog-r{display:grid;grid-template-columns:auto 1fr auto;gap:.6rem;align-items:center;font-size:.85rem}.mg-bar{height:8px;border-radius:4px;background:var(--chip-bg);overflow:hidden}.mg-bar span{display:block;height:100%;background:var(--ui)}
.mg-plan .wb-sum{margin:0}</style>`;
    const mgMeta = {
      en: { title: "My Grammar — Japanese Points You Saved or Missed", desc: "The grammar points you saved or keep missing in practice on jpnotes.dev, sorted by JLPT level, with flashcards; the ones you've learned in a list of their own.", h1: mineRow("my-grammar").en, crumb: mineRow("my-grammar").en,
        lead: "The grammar points you saved, and the ones collected from questions you missed." },
      zh: { title: "语法本 - 收藏和做错的日语语法，按级别背", desc: "你在 jpnotes.dev 课文里加入的语法点、练习里常做错的语法点，按 JLPT 级别分开，用卡片背；标了已掌握的单独列出。", h1: mineRow("my-grammar").zh, crumb: mineRow("my-grammar").zh,
        lead: "收录你收藏的语法，以及从错题中整理的语法点。" },
    };
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", v = langVariant("my-grammar", lang), m = mgMeta[lang.code];
      writeLangPage("my-grammar", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler (2026-11-24, AdSense thin pages)
        body: `${wbCss}${mgCss}<div id="mg-app" data-index="${SITE_PATH}quiz/grammar-index.json" data-cards="${SITE_PATH}quiz/{lv}-cards.json" data-qrefs="${qrefsSrc}"><p class="mg-muted">${en ? "Loading…" : "加载中…"}</p></div><script src="${SITE_PATH}my-grammar.js?v=${mgHash}" defer></script>`,
        about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    console.log("  Generated dist/my-grammar/ (grammar cards)");

    // /my-notes/: every note the reader wrote under lesson grammar points and
    // practice questions. An empty shell: the notes script (NOTES_SRC, not in
    // this repo) fills #jp-my-notes, using the grammar index and the level's
    // question file for what each note belongs to.
    if (NOTES_SRC) {
      const mnMeta = {
        en: { title: "My Japanese Study Notes — Grammar Points and Practice Questions", desc: "The notes you wrote on jpnotes.dev under lesson grammar points and practice questions, private or shared, in one list you can search.", h1: mineRow("my-notes").en, crumb: mineRow("my-notes").en,
          lead: "The notes you wrote in lessons and practice; open one to edit or delete it where you wrote it. Notes are visible only to you. What you posted publicly, on the discussion board for example, is listed here too." },
        zh: { title: "学习笔记 - 课文语法点和练习题下写的笔记", desc: "你在 jpnotes.dev 课文语法点和练习题下面写的笔记，私有和公开的都在这里，可以搜索。", h1: mineRow("my-notes").zh, crumb: mineRow("my-notes").zh,
          lead: "查看你在课程与练习中记录的笔记，点一条回到原处，可以修改或删除。笔记只有你自己看得到；你公开发表过的内容（比如讨论区的帖子）也列在这里。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("my-notes", lang), m = mnMeta[lang.code];
        writeLangPage("my-notes", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler (2026-11-24, AdSense thin pages)
          body: `${wbCss}<div id="jp-my-notes" data-index="${SITE_PATH}quiz/grammar-index.json" data-quiz="${SITE_PATH}quiz/{lv}.{lang}.json"><p class="wb-muted">${en ? "Loading…" : "加载中…"}</p></div>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log("  Generated dist/my-notes/ (notes)");
    }

    // /discuss/: the guide pages that have a public discussion at the bottom
    // (data-nt="p:<slug>" in the markdown), and the latest approved comments
    // across them — the list is here, the comments come from the notes script
    // (GET /pub-recent). noindex while there are few comments.
    if (NOTES_SRC) {
      // Board threads, fetched at build time from the notes API (GET /pub/p-discuss[-zh]),
      // become pages of their own so search engines can find them; notes.js then
      // replaces the static copy with the live thread (replies, reply box). A
      // thread posted after the last deploy only exists as /discuss/?t=<id>.
      // DISCUSS_FETCH=0 (or a failed fetch) builds without them.
      const dsData = DS_DATA;
      const gdir = path.join(__dirname, "grammar", "guides");
      const escD = (t) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
      const dpages = fs.readdirSync(gdir).filter((f) => f.endsWith(".md") && fs.readFileSync(path.join(gdir, f), "utf-8").includes('data-nt="p:'))
        .map((f) => f.replace(/\.md$/, "")).sort();
      const dMeta = {
        en: { title: "Discussion — Ask About Japanese, Share What You Learned", desc: "Public discussions on jpnotes.dev: ask how to say something in Japanese, add what you know, and read the site owner's answers.", h1: "Discussion", crumb: "Discussion",
          lead: "Ask anything about Japanese or studying it — start a thread below. Posts are public once approved, and every one gets read. Pages with their own discussion are in the same list. The Chinese side of the site has its own board." },
        zh: { title: "讨论区 - 日语问题、学习心得", desc: "jpnotes.dev 的公开讨论：问某句话日语怎么说、补充你知道的、看大家的回答。", h1: "讨论区", crumb: "讨论区",
          lead: "关于日语、关于备考，想问什么都可以在下面发帖。帖子审核后公开，每条都会有人看。开了讨论区的页面也在同一个列表里。英文版有自己单独的讨论区。" },
      };
      const dCss = `<style>.ds-pages{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:.6rem;margin:0 0 1.6rem}.ds-page{display:block;padding:.8rem 1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg);color:var(--text);text-decoration:none}.ds-page:hover{border-color:var(--ui)}.ds-page b{display:block;color:var(--text-strong);margin-bottom:.2rem}.ds-page small{color:var(--text-muted)}.ds-feed h2{font-size:1.1rem;margin:1.2rem 0 .4rem}.ds-c{padding:.7rem 0;border-bottom:1px solid var(--border)}.ds-c .ds-where{font-size:.85rem;color:var(--text-muted)}.ds-c .ds-body{margin:.25rem 0;white-space:pre-wrap;overflow-wrap:anywhere}.ds-board{margin:0 0 1.8rem}</style>`;
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("discuss", lang), m = dMeta[lang.code];
        const cards = dpages.map((id) => { const t = SEO_TITLES[id] || {}; const name = (en ? t.en : t.zh) || id; return `<a class="ds-page" href="${SITE_PATH}${id}/#discuss" data-ds="${id}"><b>${escD(name.split(/ [—-] |[:：]/)[0])}</b><small data-ds-n>${en ? "Discussion" : "讨论"}</small></a>`; }).join("");
        // The threads as plain links too (notes.js replaces this box): what a crawler follows to the thread pages.
        const dsList = dsThreads(dsData[lang.code] || []).map((x) => `<li><a href="${SITE_PATH}${lang.dir}discuss/t/${x.th.id}/">${escD(x.th.ti)}</a></li>`).join("");
        writeLangPage("discuss", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: !dsList,
          // The pages' own discussions are rows of the same list (notes.js reads data-pages); no JS: plain links.
          body: `${dCss}<div class="jp-nt jp-nt-page ds-board" id="discuss" data-nt="p:discuss" data-pages="${escD(JSON.stringify(dpages.map((id) => { const t = SEO_TITLES[id] || {}; return [id, ((en ? t.en : t.zh) || id).split(/ [—-] |[:：]/)[0]]; })))}" data-more="${escD(JSON.stringify(Object.keys(COMMENT_PAGES).filter((id) => !dpages.includes(id)).map((id) => [id, COMMENT_PAGES[id][lang.code] || id])))}"><div class="ds-pages">${cards}</div>${dsList ? `<ul class="ds-static">${dsList}</ul>` : ""}</div>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log(`  Generated dist/discuss/ (${dpages.length} pages with a discussion)`);
      let dsN = 0;
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", m = dMeta[lang.code], boardUrl = `${SITE}${lang.dir}discuss/`;
        for (const { th, rs } of dsThreads(dsData[lang.code] || [])) {
          const id = `discuss/t/${th.id}`, url = `${SITE}${lang.dir}${id}/`;
          // A reader's question nobody else has answered yet stays out of search (thin page); the owner's posts are articles.
          const index = !!(th.by && th.by.o) || rs.some((r) => r.by && (r.by.o || JSON.stringify(r.by) !== JSON.stringify(th.by)));
          const last = Math.max(th.up || th.at, ...rs.map((r) => r.up || r.at));
          // A short thread is thin on its own: kept out of Google only (Bing and the others still index it).
          const short = [th, ...rs].reduce((n, x) => n + String(x.b).replace(/\s+/g, " ").trim().length, 0) < (en ? 1500 : 700);
          const plain = String(th.b).replace(/\[([^\]\n]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim();
          const desc = plain.length > 150 ? plain.slice(0, 148) + "…" : plain;
          const post = (n) => `<div class="ds-post"><div class="ds-by">${dsName(n.by, en)} · ${dsDate(n.at)}</div><div class="ds-body">${dsRich(n)}</div></div>`;
          const schema = [
            { "@context": "https://schema.org", "@type": "DiscussionForumPosting", headline: th.ti, text: String(th.b), url, datePublished: new Date(th.at).toISOString(), ...(th.up ? { dateModified: new Date(th.up).toISOString() } : {}),
              author: dsAuthor(th.by, en), inLanguage: lang.htmlLang,
              interactionStatistic: { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: rs.length },
              comment: rs.map((r) => ({ "@type": "Comment", text: String(r.b), datePublished: new Date(r.at).toISOString(), author: dsAuthor(r.by, en) })) },
            { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: boardUrl }, { "@type": "ListItem", position: 3, name: th.ti, item: url }] },
          ];
          // Its own language only: the two boards are different conversations, so no hreflang pair and no language switch target.
          const lv = { id, url, htmlAttrs: ` data-force-lang="${lang.code}"`, hreflang: "" };
          writeLangPage(id, lang, localizePage(renderQuiz(lang, {
            title: escD(`${th.ti} - ${m.h1} | jpnotes`), desc: escD(desc), h1: m.h1, crumb: m.crumb, lead: "",
            nav: "", ogImage: "og-image.png", noindex: !index, noGoogle: short,
            body: `${dCss}<div class="jp-nt jp-nt-page ds-board" id="discuss" data-nt="p:discuss"><p><a href="${SITE_PATH}${lang.dir}discuss/">← ${en ? "Back to the board" : "返回讨论区"}</a></p><h2 class="bd-title">${escD(th.ti)}</h2>${post(th)}<h3>${rs.length ? (en ? `${rs.length} ${rs.length === 1 ? "reply" : "replies"}` : `${rs.length} 条回复`) : en ? "No replies yet" : "还没有回复"}</h3>${rs.map(post).join("")}</div>`,
            about: "", schema: JSON.stringify(schema).replace(/</g, "\\u003c"),
          }, lv, "", null), lang, localizedPageIds));
          if (index) DISCUSS_THREADS.push([`${lang.dir}${id}/`, new Date(last + 9 * 3600e3).toISOString().slice(0, 10)]);
          dsN++;
        }
      }
      if (dsN) console.log(`  Generated ${dsN} /discuss/ thread pages (${DISCUSS_THREADS.length} indexable)`);
    }

    // /progress/: 学习进度 — every level and skill on one page (site/progress.js; asked for on 2026-12-17: progress
    // was split over the practice pages, the review pages and the account dialog).
    const PG_JS = TODAY_JS_SRC + fs.readFileSync(path.join(__dirname, "site", "progress.js"), "utf-8");
    fs.writeFileSync(path.join(__dirname, "dist", "progress.js"), PG_JS, "utf-8");
    const pgHash = require("crypto").createHash("md5").update(PG_JS).digest("hex").slice(0, 8);
    {
      const homeFile = path.join(__dirname, OUT);
      // How many questions each practice page has — the same lists as progress-index.json, so the home page, the
      // practice pages and /progress/ say one number (the home page counted source files: a 文章の文法 question was
      // "reading" there and grammar on its page, and the questions shared with the level below were left out).
      const homeCounts = (h) => h.replace(/%%QN:(N[1-5]):(\w+)%%/g, (m0, L, g) => {
        const b = quizBundles[L]; if (!b) throw new Error(`build.js: no question bank for ${m0}`);
        const qs = b.practice.questions.filter((x) => !x.pre);
        return String(g === "all" ? qs.length : qs.filter((x) => b.practice.types[x.type].g === g).length);
      });
      const homeOut = homeCounts(fs.readFileSync(homeFile, "utf-8").replace(HOME_DASH_SLOT, () => homeDashHtml(pgSrc)));
      if (/%%QN:/.test(homeOut)) throw new Error("build.js: a question count on the home page was not filled in");
      fs.writeFileSync(homeFile, homeOut, "utf-8");
    }
    const pgMeta = {
      en: { title: "Progress — Every JLPT Level and Skill on One Page", desc: "What you have done on jpnotes.dev: questions answered and accuracy by level and skill, grammar points, mock tests, streak and reviews due.", h1: mineRow("progress").en, crumb: mineRow("progress").en, lead: "" },
      zh: { title: "学习进度 - 各级别、各项目学到哪了", desc: "在 jpnotes.dev 学到哪了：各级别词汇、语法、听力、阅读做了多少题、正确率多少，掌握了多少语法点，模拟题几分，今天该复习什么。", h1: mineRow("progress").zh, crumb: mineRow("progress").zh, lead: "" },
    };
    const pgCss = `<style>.pg-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.6rem;margin:0 0 1.6rem}
.pg-sum>*{display:block;padding:.7rem .9rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg);color:var(--text-muted);font-size:.84rem;line-height:1.45;text-decoration:none}
.pg-sum b{display:block;font-size:1.7rem;line-height:1.25;color:var(--text-strong);font-variant-numeric:tabular-nums}.pg-sum a:hover{border-color:var(--ui)}.pg-sum a b{color:var(--ui)}
.pg-lv{margin:0 0 1.6rem}.pg-lv h2{margin:0 0 .3rem;font-size:1.25rem}.pg-lv h2 small{font-size:.82rem;font-weight:400;color:var(--text-muted);margin-left:.4rem}
.pg-lv ul{list-style:none;margin:0;padding:0}.pg-lv li{margin:0;border-bottom:1px solid var(--border)}
.pg-lv a{display:grid;grid-template-columns:5.6rem minmax(0,1fr) 7.6rem 7.2rem;align-items:center;gap:.2rem 1rem;padding:.6rem .3rem;color:var(--text);text-decoration:none}html[lang="en"] .pg-lv a{grid-template-columns:9.4rem minmax(0,1fr) 5.6rem 7.6rem}
.pg-tm{display:grid;grid-template-columns:5.6rem minmax(0,1fr) 7.6rem 3.4rem;align-items:center;gap:.2rem 1rem;padding:.6rem .3rem}.pg-tm b{font-weight:600}.pg-time h2 small{margin-left:.6rem}html[lang="en"] .pg-tm{grid-template-columns:6.4rem minmax(0,1fr) 6rem 3.4rem}
.pg-tp{display:flex;flex-wrap:wrap;gap:.4rem;margin:.6rem 0 .9rem}.pg-tp button{font:inherit;font-size:.9rem;padding:.3rem .9rem;border:1px solid var(--border);border-radius:999px;background:none;color:var(--text-muted);cursor:pointer}.pg-tp button[aria-pressed="true"]{background:var(--ui);border-color:var(--ui);color:var(--ui-on);font-weight:600}.pg-tp .pg-sh{margin-left:auto;border-radius:var(--radius);color:var(--ui);font-weight:600}.pg-tp .pg-sh:hover{border-color:var(--ui)}
.pg-th{display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem 1.2rem;margin:0 0 1rem;color:var(--text-muted);font-size:.92rem}.pg-th>b{font-size:1.9rem;line-height:1.2;color:var(--text-strong);font-variant-numeric:tabular-nums}.pg-th span b{font-size:1.15rem;color:var(--text-strong)}.pg-th small{flex-basis:100%;font-size:.85rem}
.pg-wk{display:grid;grid-template-columns:repeat(7,1fr);gap:.5rem;max-width:26rem;margin:0 0 1.1rem}.pg-wk.pg-mo{grid-template-columns:repeat(12,1fr);max-width:none}.pg-wk>span{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:7rem}.pg-wk small{font-size:.72rem;line-height:1.5;color:var(--text-muted);font-variant-numeric:tabular-nums}.pg-wk i{flex:none;width:100%;border-radius:3px 3px 0 0;background:var(--ui);opacity:.6}.pg-wk .now i{opacity:1}.pg-wk em{width:100%;padding-top:.2rem;border-top:1px solid var(--border);text-align:center;font-style:normal;font-size:.76rem;line-height:1.4;color:var(--text-muted)}.pg-wk u{height:1.1rem;font-size:.74rem;line-height:1.1rem;text-decoration:none;color:var(--ui);white-space:nowrap}.pg-wk .now em{color:var(--text-strong);font-weight:700}.pg-wk .f em{opacity:.5}
.pg-cal{display:grid;grid-template-columns:repeat(7,2.3rem);gap:.35rem;margin:0 0 1.1rem;font-size:.85rem;font-variant-numeric:tabular-nums}.pg-cal em{font-style:normal;font-size:.74rem;text-align:center;color:var(--text-muted)}.pg-cal span{display:flex;align-items:center;justify-content:center;height:2.3rem;border-radius:50%;color:var(--text-muted)}.pg-cal .ok{background:var(--ui);color:var(--ui-on);font-weight:600}.pg-cal .l1{opacity:.55}.pg-cal .l2{opacity:.8}.pg-cal .now{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--ui)}.pg-cal .f{opacity:.4}
@media(max-width:600px){.pg-tm{grid-template-columns:4.6rem minmax(0,1fr) auto}.pg-tm .pg-r{display:none}.pg-cal{grid-template-columns:repeat(7,2rem)}.pg-cal span{height:2rem}.pg-wk.pg-mo{gap:.2rem}.pg-wk.pg-mo small,.pg-wk.pg-mo u{font-size:.62rem}}
.pg-lv a:hover{background:var(--ui-soft)}.pg-lv a b{font-weight:600}.pg-bar{height:8px;border-radius:4px;background:var(--border);overflow:hidden}.pg-bar i{display:block;height:100%;background:var(--ui);border-radius:4px}
.pg-n,.pg-r{font-size:.88rem;color:var(--text-muted);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}.pg-note{font-size:.85rem}.pg-lv .pg-done{margin:.5rem .3rem 0;font-size:.9rem}.pg-lv .pg-done a{display:inline;padding:0;color:var(--link)}.pg-lv .pg-done a:hover{background:none;text-decoration:underline}
@media(max-width:600px){.pg-sum{grid-template-columns:repeat(2,minmax(0,1fr))}.pg-lv a,html[lang="en"] .pg-lv a{grid-template-columns:1fr auto;gap:.15rem .8rem}.pg-lv a b{grid-row:1}.pg-bar{grid-row:2;grid-column:1/-1;height:6px}.pg-n{grid-row:1;grid-column:2}.pg-r{grid-row:3;grid-column:1/-1;text-align:left}.pg-r:empty{display:none}}</style>`;
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", v = langVariant("progress", lang), m = pgMeta[lang.code];
      writeLangPage("progress", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler
        body: `${wbCss}${pgCss}<div id="pg-app" data-src="${pgSrc}" data-index="${SITE_PATH}quiz/grammar-index.json"><p class="wb-muted">${en ? "Loading…" : "加载中…"}</p></div><script src="${SITE_PATH}progress.js?v=${pgHash}" defer></script>`,
        about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }

    // /review/#go: the review itself — words, grammar cards and missed questions due, in one run (site/review.js); the
    // questions are done on the practice pages (#today). It is started from the home page's 今日学习 (aileen, 2026-12-24:
    // Phase 5.3): without #go the page leads there, #wrong to /wrong-questions/, below. No title or breadcrumb to see: the
    // card is the page; the way out is in its top row.
    const RV_JS = TODAY_JS_SRC + fs.readFileSync(path.join(__dirname, "site", "review.js"), "utf-8");
    fs.writeFileSync(path.join(__dirname, "dist", "review.js"), RV_JS, "utf-8");
    const rvHash = require("crypto").createHash("md5").update(RV_JS).digest("hex").slice(0, 8);
    const rvMeta = {
      en: { title: "Today’s Review — Words, Grammar and Missed Questions Due", desc: "The words, grammar cards and missed questions due for review on jpnotes.dev, done in one run.", h1: "Today’s review", crumb: "Today’s review", lead: "" },
      zh: { title: "今日复习 - 到期的单词、语法和错题一次做完", desc: "jpnotes.dev 上到期要复习的单词、语法卡和错题，一次做完。", h1: "今日复习", crumb: "今日复习", lead: "" },
    };
    const rvCss = `<style>#rv-app{margin-top:0}#quiz-feedback{display:none}.gram.mine>.breadcrumb,.gram.mine>.quiz-head{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.rv-au{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;vertical-align:middle;margin-left:.4rem;border:1px solid var(--border,#ccc);border-radius:50%;background:transparent;color:var(--ui);cursor:pointer;padding:0}
.td-bar{height:6px;border-radius:3px;background:var(--chip-bg);overflow:hidden;margin:0 0 1rem}.td-bar i{display:block;height:100%;background:var(--ui)}#rv-app .wb-top{justify-content:space-between;font-variant-numeric:tabular-nums}#rv-app .wb-top .wb-link{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}#rv-app .wb-top .wb-link:hover{text-decoration:underline}
.rv-end{padding:2.6rem 1.2rem}.rv-end h2{margin:0 0 .5rem;padding:0;border:0;background:none;font-size:1.35rem;color:var(--text-strong)}.rv-end p{margin:0 0 1.5rem;color:var(--text-muted)}.rv-end p b{color:var(--text-strong)}.rv-end .hd-n{white-space:nowrap}.rv-end .wb-btn{min-height:44px}.rv-ok{margin-right:.4rem;color:var(--ui)}
.rv-cl{margin:1.2rem 0 .2rem;font-size:1.35rem;line-height:2.2}.rv-cl b.cl{color:var(--accent)}.rv-gap{display:inline-block;min-width:3em;padding:0 .4em;border-bottom:2px solid var(--accent);color:var(--accent);text-align:center}.rv-clt{margin:0 0 1rem}
.rv-sk i{display:block;width:8rem;height:1.2rem;margin:.6rem 0 1.4rem;border-radius:6px;background:var(--chip-bg)}.rv-sk b{display:block;height:16rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--chip-bg);opacity:.6}</style>`;
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", v = langVariant("review", lang), m = rvMeta[lang.code];
      writeLangPage("review", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler (2026-11-24, AdSense thin pages)
        body: `<script>(function(){function go(){var h=location.hash;if(/^#go(=(words|grammar|questions))?(&lv=(n[1-5]|x))?(&b=[\\w-]+)?$/.test(h))return;document.documentElement.style.visibility="hidden";location.replace(h==="#wrong"?"${SITE_PATH}${lang.dir}wrong-questions/"+location.search:"${SITE_PATH}"+location.search+"#today")}go();window.addEventListener("hashchange",go)})()</script>${wbCss}${mgCss}${rvCss}<div id="rv-app" data-ids="${pgSrc}" data-index="${SITE_PATH}quiz/grammar-index.json" data-cards="${SITE_PATH}quiz/{lv}-cards.json" data-audio="${AUDIO_BASE}/words/"><div class="rv-sk" role="status" aria-label="${en ? "Loading" : "载入中"}"><i></i><b></b></div></div><script src="${SITE_PATH}review.js?v=${rvHash}" defer></script>`,
        about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    console.log("  Generated dist/review/ (the review)");

    // /wrong-questions/: 错题本 — every question missed, of all levels, to look up, filter and practise again (aileen,
    // 2026-12-24: Phase 5.2). The practice app in its mode `wrong` (site/quiz.js) on the same record (jp_quiz_v1 answers /
    // review): nothing of its own is stored. The list is drawn from a light index per level of the question ids (quiz/wq-n2:
    // id → [part, revision, line, second line, level when it isn't the id's]); a question itself comes with its part's data
    // file (partSrc) once it is opened or practised.
    const WQ_PARTS = ["moji", "bunpou", "dokkai", "choukai"];
    const wqBare = (h) => String(h).replace(/<rt>[\s\S]*?<\/rt>|<rp>[\s\S]*?<\/rp>|<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const wqLight = (h) => String(h).replace(/<rp>[\s\S]*?<\/rp>/g, "").replace(/\n/g, " ");
    // What stands in the list for a question: the stem; a passage's question over the passage's first words; the sentence
    // around the blank (文章の文法); for listening the question asked, or the line that is answered.
    const wqLine = (q, P, isCkQ) => {
      if (isCkQ) return [wqLight(q.type === "hatsuwa" ? q.ck.scene : q.ck.question || (q.ck.lines[0] || [])[1] || ""), ""];
      const lines = P ? String(P.html).split("\n").map((l) => l.trim()).filter((l) => l && !/^\|/.test(l)) : [];
      if (q.type === "bunshou") {
        const line = lines.find((l) => l.includes(`[[${q.blank}]]`)) || lines[0] || "", s = (line.match(/[^。！？]*[。！？]?」?/g) || [line]).find((x) => x.includes(`[[${q.blank}]]`)) || line;
        return [wqLight(s).replace(`[[${q.blank}]]`, '<span class="q-blank">（　）</span>').replace(/\[\[(\d+)\]\]/g, "（$1）"), ""];
      }
      if (P) { const x = [...wqBare(lines.join(" "))]; return [wqLight(q.q || ""), x.slice(0, 46).join("") + (x.length > 46 ? "…" : "")]; }
      return [wqLight(q.stem || q.q || "").replace(/（　）/, '<span class="q-blank">（　）</span>').replace(/\[(_|★)\]/g, (m, s) => (s === "★" ? " ★ " : " ＿ ")), ""];
    };
    const wqIx = {};   // by the id's prefix: the reader's record knows only ids
    for (const [L, b] of Object.entries(quizBundles)) for (const q of b.practice.questions) {
      if (q.pre) continue;   // a question two banks share belongs to the level it tests (its other copy is marked 预习)
      const p = q.id.slice(0, 2), g = b.practice.types[q.type].g, [h, x] = wqLine(q, q.passage && b.practice.passages[q.passage], g === "choukai");
      if (!h || WQ_PARTS.indexOf(g) < 0) throw new Error(`build.js: no line for ${q.id} on /wrong-questions/`);
      (wqIx[p] = wqIx[p] || {})[q.id] = [WQ_PARTS.indexOf(g), q.rev || 1, h, x].concat("N" + p[1] !== L ? [L] : []);
    }
    const wqSrc = Object.fromEntries(Object.entries(wqIx).map(([p, o]) => [p, writeQuizData(`wq-${p}.json`, o)]));
    const wqMeta = {
      en: { title: "Missed Questions — Look Up, Filter and Practise Again", desc: "Every practice question you have missed on jpnotes.dev, from all levels: filter by level and part, open the explanation, redo them." },
      zh: { title: "错题本 - 查看、筛选、重练做错的题", desc: "在 jpnotes.dev 练习中答错的题都在这里：按级别和题型筛选，查看解析，错题重练。" },
    };
    for (const lang of PAGE_LANGS) {
      const v = langVariant("wrong-questions", lang), m = { ...wqMeta[lang.code], h1: mineRow("wrong-questions")[lang.code], crumb: mineRow("wrong-questions")[lang.code], lead: '<span id="wq-n"></span>' };
      const parts = Object.fromEntries(Object.entries(partSrc).map(([L, o]) => [L, Object.fromEntries(Object.entries(o).map(([g, s]) => [g, s[lang.code]]))]));
      writeLangPage("wrong-questions", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler
        pre: `<style>${minifyCss(fs.readFileSync(path.join(__dirname, "site", "wrong-questions.css"), "utf-8"))}</style>`, about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", `data-mode="wrong" data-ix='${JSON.stringify(wqSrc)}' data-parts='${JSON.stringify(parts)}'`), lang, localizedPageIds));
    }
    console.log("  Generated dist/wrong-questions/");
  }
  const faqFree = (L) => `<dt>${L("免费吗？要注册吗？", "Is it free? Do I need an account?")}</dt><dd>${L("完全免费，不用注册。进度保存在这个浏览器里。", "It's free, with no sign-up. Progress stays in this browser.")}</dd>
<dt>${L("是真题吗？", "Are these past-paper questions?")}</dt><dd>${L("不是。题目全部原创，按各级别真题的题型和难度设计。", "No. Every question is original, written to each level's formats and difficulty.")}</dd>`;

  {
    const st = Object.fromEntries(ORDER5.map((l) => [l, subStats(l, "dokkai")]));
    const total = ORDER5.reduce((a, l) => a + st[l].passages, 0);
    hubPage("reading", {
      en: { title: "JLPT Reading Practice Online — Free N5 to N1 Passages with Translations", desc: `Free JLPT reading practice: ${total} original passages from N5 to N1 in every test format, with full translations and every option explained. No sign-up.`, h1: "JLPT Reading Practice", crumb: "Reading", lead: "Choose your level. Read, answer, then see why each option is right or wrong and read the full translation." },
      zh: { title: "JLPT 阅读练习 - N5 到 N1 免费在线阅读题，带全文翻译", desc: `免费 JLPT 阅读在线练习：N5 到 N1 共 ${total} 篇原创文章，覆盖全部阅读题型，带全文翻译和逐项解析，打开即用，无需注册。`, h1: "JLPT 阅读练习", crumb: "阅读", lead: "选择你的级别。读完作答，再看每个选项为什么对、为什么错，以及全文翻译。" },
    }, (level, L) => { const x = st[level], lv = level.toLowerCase(); return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-reading/"><b>${L("阅读练习", "Reading practice")}</b><span>${L(`${x.passages} 篇文章 · ${x.qs} 题`, `${x.passages} passages · ${x.qs} questions`)}</span></a></td>
      <td class="hub-types">${typeNames(x.types, L)}</td></tr>`; },
    (L) => `${tipsLink("jlpt-reading-tips", L, "阅读做题技巧：每篇花多少时间、先看题还是先看文章", "Reading tips: time per passage, and whether to read the question first")}<section class="quiz-about">
<h2>${L("这里能练什么", "What you get")}</h2>
<ul>
<li>${L(`${total} 篇原创文章，覆盖 N5 到 N1 的全部阅读题型：短文、中文、长文、综合理解、论点理解、信息检索。`, `${total} original passages covering every reading format from N5 to N1: short, mid-length and long passages, comparison, argument and information retrieval.`)}</li>
<li>${L("答完看每个选项的解析和全文翻译。", "After answering, every option is explained and the whole passage is translated.")}</li>
<li>${L("答错的题进错题本，系统会自动安排复习。", "Questions you miss go on a review list, and their review is scheduled for you.")}</li>
</ul>
<h2>${L("各级别的阅读有什么不同", "How reading differs by level")}</h2>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th><th>${L("考试时间", "Time on the test")}</th><th>${L("振假名", "Furigana")}</th><th>${L("计分", "Scored")}</th><th>${L("这里的题", "Here")}</th></tr>${ORDER5.map((l) => {
      const cfg = QUIZ_MOCK[l], sit = cfg.sections.find((x) => x.types.includes("short")) || cfg.sections[cfg.sections.length - 2];
      const fu = l === "N5" || l === "N4" ? L("有", "Yes") : l === "N3" ? L("只标基础汉字以外的词", "Only on less common kanji") : L("没有", "None");
      return `<tr><td>${l}</td><td>${L(`和${cfg.sections.length > 2 ? "语法" : "文字词汇、语法"}共用 ${sit.minutes} 分钟`, `${sit.minutes} min shared with ${cfg.sections.length > 2 ? "grammar" : "vocabulary and grammar"}`)}</td><td>${fu}</td><td>${cfg.scoring.length > 1 ? L("单独一科", "On its own") : L("和言语知识合并", "With language knowledge")}</td><td><a href="${SITE_PATH}${l.toLowerCase()}-reading/">${L(`${st[l].passages} 篇 · ${st[l].qs} 题`, `${st[l].passages} passages · ${st[l].qs} questions`)}</a></td></tr>`;
    }).join("")}</table></div>
<p>${L("阅读和语法在同一场考，时间要自己分配；文章越往上越长、越抽象。练习时可以先不计时，把每种题型的读法练熟，再用模拟题按真考时间做。答完一篇的最后一题后看全文翻译，对照找出读错的句子；短文、中篇和长篇还能听全文朗读。", "Reading shares its sitting with grammar, so you divide the time yourself, and the passages grow longer and more abstract at each level. Practise untimed at first until each item type feels familiar, then take a mock test at the real pace. After the last question on a passage, read the full translation to find the sentences you misread; short, mid-length and long passages can also be played aloud.")}</p>
<p>${L("适合准备 JLPT 的人，也适合想用短文章练阅读的人：从 N5、N4 带振假名的短文开始，能读懂大部分再往上。", "For JLPT candidates, and for anyone who wants short texts to build reading: start with the furigana passages of N5 and N4, and move up once you follow most of them.")}</p>
<h2>${L("常见问题", "Questions")}</h2>
<dl>${faqFree(L)}
<dt>${L("阅读有最低分吗？", "Is there a minimum score for reading?")}</dt><dd>${L("N3 到 N1 的阅读单独计分，低于 19/60 即使总分过线也不合格；N4、N5 的阅读和文字词汇、语法合在一起计分。", "From N3 to N1 reading is scored on its own, and below 19/60 fails the test even with a passing total; at N4 and N5 it shares a score with vocabulary and grammar.")}</dd>
</dl>
</section>`, "Reading practice");
  }

  {
    const st = Object.fromEntries(ORDER5.map((l) => [l, subStats(l, "moji")]));
    const total = ORDER5.reduce((a, l) => a + st[l].qs, 0);
    hubPage("vocabulary", {
      en: { title: "JLPT Vocabulary Practice Online — Free N5 to N1 Kanji & Word Questions", desc: `Free JLPT vocabulary practice: ${total} exam-style questions from N5 to N1 on kanji readings, writing, word choice and usage, every option explained. No sign-up.`, h1: "JLPT Vocabulary Practice", crumb: "Vocabulary", lead: "Choose your level. Kanji readings, writing, word choice and usage, each with an explanation for every option." },
      zh: { title: "JLPT 词汇练习 - N5 到 N1 文字词汇在线做题，附解析", desc: `免费 JLPT 文字词汇在线练习：N5 到 N1 共 ${total} 道仿真题，覆盖汉字读音、汉字写法、选词和用法，每个选项都有解析，无需注册。`, h1: "JLPT 词汇练习", crumb: "词汇", lead: "选择你的级别。汉字读音、写法、选词、用法，每个选项都有解析。" },
    }, (level, L) => { const x = st[level], lv = level.toLowerCase(); return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-vocabulary/"><b>${L("词汇练习", "Vocabulary practice")}</b><span>${L(`${x.qs} 题 · ${x.types.length} 种题型`, `${x.qs} questions · ${x.types.length} types`)}</span></a></td>
      ${(() => {   // the level's vocabulary list (words the real tests asked) when its track in this language exists
        const f = path.join(__dirname, "questions", "vocab-list", `${lv}.json`), vl = fs.existsSync(f) && JSON.parse(fs.readFileSync(f, "utf-8"));
        return vl && vl.tracks[L("zh", "en")]
          ? `<td><a class="hub-go" href="${SITE_PATH}${lv}-vocabulary-list/"><b>${L("📚 高频词汇", "📚 Vocabulary list")}</b><span>${L(`真题考过的 ${vl.items.length} 个词 · 朗读`, `${vl.items.length} words from real tests · audio`)}</span></a></td>`
          : `<td><a class="hub-go" href="${SITE_PATH}${lv}-cards/"><b>${L("语法卡片", "Grammar flashcards")}</b><span>${L("每个语法点一张", "one per grammar point")}</span></a></td>`;
      })()}</tr>`; },
    (L) => `${tipsLink("jlpt-vocabulary-grammar-tips", L, "文字词汇与语法做题技巧：读音陷阱、用法题、排序题★", "Vocabulary & grammar tips: reading traps, usage items, sentence order ★")}<section class="quiz-about">
<h2>${L("这里能练什么", "What you get")}</h2>
<ul>
<li>${L(`${total} 道原创文字词汇题，题型和真考一致：汉字读音、汉字写法、构词、选词填空、近义替换、用法。`, `${total} original vocabulary questions in the real test's item types: kanji reading, writing, word formation, word in context, paraphrase and usage.`)}</li>
<li>${L("和真考一样，题目不标振假名。答完看每个选项为什么对、为什么错。", "As on the real test, no furigana on the questions. After answering, see why each option is right or wrong.")}</li>
<li>${L("语法题在各级别的「练习题」里；语法卡片按课复习每个语法点。", "Grammar questions are in each level's practice page; the flashcards drill every grammar point by lesson.")}</li>
</ul>
<h2>${L("各级别有哪些题", "Questions per level and item type")}</h2>
${(() => {
      const keys = Object.keys(QUIZ_TYPES).filter((k) => QUIZ_TYPES[k].g === "moji" && ORDER5.some((l) => st[l].types.includes(k)));
      const n = (l, k) => quizBundles[l].practice.questions.filter((q) => q.type === k).length;
      return `<div class="table-scroll"><table><tr><th>${L("题型", "Item type")}</th>${ORDER5.map((l) => `<th><a href="${SITE_PATH}${l.toLowerCase()}-vocabulary/">${l}</a></th>`).join("")}</tr>${keys.map((k) => `<tr><td>${L(QUIZ_TYPES[k].zh, QUIZ_TYPES[k].en)} · <span lang="ja">${QUIZ_TYPES[k].ja}</span></td>${ORDER5.map((l) => `<td>${st[l].types.includes(k) ? n(l, k) : "—"}</td>`).join("")}</tr>`).join("")}</table></div>`;
    })()}
<p>${L("「—」表示这个级别的真考没有这种题型。汉字读音和写法考的是认字；选词填空、同义句和用法考的是词的意思和搭配，越往上占比越大。", "“—” means the level's real test has no such item. Kanji reading and writing test whether you know the characters; word in context, paraphrase and usage test meaning and collocation, and weigh more at higher levels.")}</p>
<h2>${L("怎么用", "How it works")}</h2>
<p>${L("每天做一组，或者只练一种题型（比如只练汉字读音）。答完马上看每个选项为什么对、为什么错。题目里不认识的词可以点开看读音和意思，加入生词本；生词本用单词卡按 1、3、7、14、30 天的间隔复习。答错的题进错题本，系统会自动安排复习。", "Do a daily set, or drill one item type — kanji readings only, say. After each answer, see why every option is right or wrong. Tap a word you don't know in the question to see its reading and meaning and add it to your word list, which you review with flashcards at 1, 3, 7, 14 and 30 days. Questions you miss go on a review list, and their review is scheduled for you.")}</p>
<p>${L("适合考前补文字词汇的人：这部分题多、每题只有一个词或一句话，做得快才能把时间留给阅读。也适合想检验自己某个级别词汇量的人。", "For anyone shoring up vocabulary before the exam: it's many short items, and answering them quickly leaves time for reading. It also works as a check on your vocabulary at a level.")}</p>
<h2>${L("常见问题", "Questions")}</h2>
<dl>${faqFree(L)}</dl>
</section>`, "Practice questions");
  }

  {
    const withMock = ORDER5.filter((l) => quizBundles[l].mocks.length);
    if (withMock.length) hubPage("mock-test", {
      en: { title: "JLPT Mock Test Online — Free Timed N5 to N1 Practice Tests with Scores", desc: "Free timed JLPT mock tests from N5 to N1 in the real format, listening included: an estimated score against the pass marks and every question explained. No sign-up.", h1: "JLPT Mock Tests", crumb: "Mock tests", lead: "A full test in the real order and timing. No answers until you submit; then an estimated score per section against the pass marks." },
      zh: { title: "JLPT 模拟题在线测试 - N5 到 N1 免费计时模考，交卷估分", desc: "免费 JLPT 在线模拟考：N5 到 N1，按真题结构和时间计时，含听力，交卷后估算分数、对照合格线，每道题都有解析，无需注册。", h1: "JLPT 模拟题", crumb: "模拟题", lead: "按真考的顺序和时间完整做一套。交卷前不显示答案；交卷后按科目估分，对照合格线。" },
    }, (level, L) => { const b = quizBundles[level], lv = level.toLowerCase(), cfg = QUIZ_MOCK[level];
      if (!b.mocks.length) return `<tr class="hub-soon"><th scope="row"><span class="level-tag">${level}</span></th><td colspan="2">${L("准备中", "Coming soon")}</td></tr>`;
      const minutes = b.mocks[0].test.sections.reduce((a, x) => a + x.minutes, 0);
      return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-mock-test/"><b>${L("模拟题", "Mock test")}</b><span>${L(`${b.mocks.length} 套 · ${minutes} 分钟`, `${b.mocks.length} test${b.mocks.length > 1 ? "s" : ""} · ${minutes} min`)}</span></a></td>
      <td class="hub-types">${L(`合格线 ${cfg.pass}/180`, `Pass mark ${cfg.pass}/180`)}</td></tr>`; },
    (L) => `<section class="quiz-about">
<h2>${L("模拟题和练习题有什么不同", "How a mock test differs from practice")}</h2>
<ul>
<li>${L("题目不在练习题库里，按真考的科目顺序出题，每一科单独计时，听力在最后一场。", "The questions aren't in the practice bank. Sections come in the real order, each timed on its own, with listening last.")}</li>
<li>${L("交卷后才显示答案：估算各科得分，对照总分合格线和每科最低分，再逐题看解析。", "Answers appear only after you submit: an estimated score per section against the pass mark and each section's minimum, then every question explained.")}</li>
<li>${L("新的一套审完、录好音后会加在这里。", "New sets are added here once they have been reviewed and recorded.")}</li>
</ul>
<h2>${L("考前怎么用", "How to use them before the exam")}</h2>
<ol>
<li>${L("先用练习题按题型把薄弱的地方补上，再做模拟题。", "Shore up weak item types in practice first, then take a mock.")}</li>
<li>${L("一次做完整套，不暂停、不查词典，练时间分配。", "Do a whole set in one go, without pausing or a dictionary, to practise timing.")}</li>
<li>${L("交卷后看哪一科离最低分最近，回去专练那一科。", "After submitting, see which section is closest to its minimum and practise that.")}</li>
</ol>
<p>${L(`各部分的做题技巧：<a href="${SITE_PATH}jlpt-vocabulary-grammar-tips/">文字词汇与语法</a> · <a href="${SITE_PATH}jlpt-reading-tips/">阅读</a> · <a href="${SITE_PATH}jlpt-listening-tips/">听力</a>。考试安排：<a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月 JLPT 指南</a>。官方真题：<a href="${SITE_PATH}jlpt-past-papers/">JLPT 真题与官方样题（N5–N1 免费下载）</a>。`, `Tips for each part: <a href="${SITE_PATH}jlpt-vocabulary-grammar-tips/">vocabulary &amp; grammar</a> · <a href="${SITE_PATH}jlpt-reading-tips/">reading</a> · <a href="${SITE_PATH}jlpt-listening-tips/">listening</a>. Exam day: <a href="${SITE_PATH}jlpt-july-2027/">July 2027 JLPT guide</a>. Official tests: <a href="${SITE_PATH}jlpt-past-papers/">JLPT past papers and official sample tests (N5–N1, free)</a>.`)}</p>
<h2>${L("各级别的模拟题", "The mock tests by level")}</h2>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th><th>${L("套数", "Sets")}</th><th>${L("言语知识・阅读", "Vocabulary, grammar, reading")}</th><th>${L("听力", "Listening")}</th><th>${L("合格线", "Pass mark")}</th><th>${L("各科最低分", "Section minimums")}</th></tr>${withMock.map((l) => {
      const b = quizBundles[l], cfg = QUIZ_MOCK[l], t = b.mocks[0].test;
      const nl = t.sections.filter((x) => x.listening).reduce((a, x) => a + x.problems.reduce((c, p) => c + p.ids.length, 0), 0);
      const mr = t.sections.filter((x) => !x.listening), mMin = mr.reduce((a, x) => a + x.minutes, 0), lMin = t.sections.filter((x) => x.listening).reduce((a, x) => a + x.minutes, 0);
      const mins = [...cfg.scoring.map((x) => `${L(x.zh, x.en)} ${x.min}/${x.max}`), `${L("听力", "Listening")} ${cfg.listening.min}/${cfg.listening.max}`].join(L("；", "; "));
      return `<tr><td><a href="${SITE_PATH}${l.toLowerCase()}-mock-test/">${l}</a></td><td>${b.mocks.length}</td><td>${L(`${t.questions.length - nl} 题 · ${mMin} 分钟`, `${t.questions.length - nl} questions · ${mMin} min`)}</td><td>${nl ? L(`${nl} 题 · ${lMin} 分钟`, `${nl} questions · ${lMin} min`) : L("不含", "Not included")}</td><td>${cfg.pass}/180</td><td>${mins}</td></tr>`;
    }).join("")}</table></div>
<p>${L("题数和时间按每级的第一套算，结构和真考一致。合格要同时满足两条：总分达到合格线，并且每一科都不低于最低分——总分够了、某一科没过最低分，照样不合格。", "Question counts and times are for each level's first set, laid out like the real test. To pass you need both: a total at or above the pass mark, and every section at or above its minimum — a good total with one section under its minimum still fails.")}</p>
<p>${L("可以整套做，也可以只做其中一节。每节单独计时，时间到自动结束；作答中能前后翻题、改答案、给拿不准的题做标记，但不显示对错。听力和真考一样每段只放一次。可以暂停，离开页面超过 1 分钟也会自动暂停，暂停过的成绩记为“非正式”。适合考前几周、已经按题型练过一轮的人，用来检查时间够不够、哪一科最危险。还没开始系统练习的话，先去各级别的练习题。", "Take the whole test or a single section. Each section has its own clock and ends when time is up; meanwhile you can move back and forth, change answers and flag the ones you're unsure of, but nothing is marked. Listening plays each recording once, as on the day. You can pause, and leaving the page for over a minute pauses too; a paused attempt is marked informal. Best a few weeks before the exam, once you've worked through the item types in practice — to see whether your time holds out and which section is most at risk. If you haven't practised yet, start with the level's practice questions.")}</p>
<h2>${L("常见问题", "Questions")}</h2>
<dl>${faqFree(L)}
<dt>${L("估分准吗？", "How accurate is the score?")}</dt><dd>${L("只是粗略估计。真考用等化计分，不是按答对题数直接换算。", "It's a rough estimate. The real test uses scaled scoring, not a straight count of correct answers.")}</dd>
</dl>
</section>`, "Practice test");
  }

  // /grammar-audio/: the level-less page for "japanese grammar audio" searches;
  // the level pages (questions/grammar-audio/{lv}.json) hold the player.
  {
    const gaStats = Object.fromEntries(ORDER5.map((l) => {
      const f = path.join(__dirname, "questions", "grammar-audio", `${l.toLowerCase()}.json`);
      if (!fs.existsSync(f)) return [l, null];
      const ga = JSON.parse(fs.readFileSync(f, "utf-8"));
      gaExam(ga.items, l);
      return [l, { n: ga.items.length, lessons: new Set(ga.items.map((it) => it.lesson)).size, exam: ga.items.filter((it) => (it.exam || []).length).length, min: { en: Math.round(ga.tracks.en.duration / 60), zh: Math.round(ga.tracks.zh.duration / 60) } }];
    }));
    const gaLevels = ORDER5.filter((l) => gaStats[l]);
    const gaJaOn = fs.existsSync(path.join(__dirname, "questions", "grammar-audio", "src", "ja.json"));   // the 意思：日本語 switch on the level pages
    const total = gaLevels.reduce((a, l) => a + gaStats[l].n, 0);
    if (gaLevels.length) hubPage("grammar-audio", {
      en: { title: "JLPT Grammar Audio — Free N5 to N1 Grammar Read Aloud with Examples", desc: `Listen to all ${total} JLPT grammar points from N5 to N1: each pattern, its meaning in English and two example sentences with translations, read aloud. Free, no sign-up, works on your phone.`, h1: "JLPT Grammar Audio", crumb: "Grammar audio", lead: "Choose your level. Every grammar point is read as pattern → meaning → example → translation; play a whole level like a podcast, or one lesson or one line at a time." },
      zh: { title: "JLPT 语法听读 - N5 到 N1 语法朗读，带例句和翻译，免费", desc: `免费 JLPT 语法朗读：N5 到 N1 共 ${total} 个语法点，每个都按「语法 → 中文意思 → 例句 → 翻译」读出来，可以像播客一样连播，也能单句循环，无需注册。`, h1: "JLPT 语法听读", crumb: "语法听读", lead: "选择你的级别。每个语法点按「语法 → 意思 → 例句 → 翻译」朗读；可以整级连播，也可以只听一课、一句。" },
    }, (level, L) => { const x = gaStats[level], lv = level.toLowerCase();
      if (!x) return "";
      return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-grammar-audio/"><b>${L("语法听读", "Grammar audio")}</b><span>${L(`${x.n} 个语法点 · ${x.lessons} 课 · 约 ${x.min.zh} 分钟`, `${x.n} grammar points · ${x.lessons} lessons · about ${x.min.en} min`)}</span></a></td>
      <td class="hub-types"><a href="${SITE_PATH}${lv}-cards/">${L("语法卡片", "Flashcards")}</a> · <a href="${SITE_PATH}${lv}-practice/">${L("练习题", "Practice")}</a></td></tr>`; },
    (L) => `<section class="quiz-about">
<h2>${L("每个语法点读什么", "What each grammar point sounds like")}</h2>
<ol>
<li>${L("语法本身（日语）", "The pattern, in Japanese")}</li>
<li>${L("意思：一句话说清楚，中文页用中文，英文页用英文", "Its meaning in one sentence, in the page's language")}</li>
<li>${L("两个例句（日语），每句后面跟它的翻译", "Two example sentences in Japanese, each followed by its translation")}</li>
</ol>
<p>${L("页面上同时列出接续方式和易混语法，还有课程里的更多例句。每个语法点都链接到详细讲解的课。", "The page also shows how each pattern attaches and what it gets confused with, plus more examples from the lessons. Every point links to the lesson that explains it.")}</p>
<h2>${L("怎么用", "How to use it")}</h2>
<ul>
<li>${L("通勤、散步时整级连播，当播客听，熟悉每个语法的声音。", "On the commute or a walk, play a whole level like a podcast to get used to how each pattern sounds.")}</li>
<li>${L("关掉「念翻译」只听日语，检查自己能不能马上听懂。", "Turn off the translations and listen to the Japanese alone, to check you understand it straight away.")}</li>
<li>${L("「遮住意思」后先自己说出意思，再点开核对。", "Hide the meanings, say each one yourself, then reveal it to check.")}</li>
<li>${L("听不熟的那一句用单句循环，跟着读几遍。", "Loop a line you don't know yet and shadow it a few times.")}</li>
</ul>
${((ex) => ex.length ? `<p>${L(`标着「真题考过 N 次」的语法在往年真题里出现过（${ex.map((l) => `${l} ${gaStats[l].exam} 个`).join("、")}），考前可以优先听。`, `Patterns marked "on the real test N×" have appeared on past tests (${ex.map((l) => `${l}: ${gaStats[l].exam}`).join(", ")}) — worth hearing first before the exam.`)}</p>` : "")(gaLevels.filter((l) => gaStats[l] && gaStats[l].exam))}
<h2>${L("播放器能做什么", "What the player does")}</h2>
<ul>
<li>${L("<b>播放方式：</b>整体连播、一句一停、单句循环、本课连播；点任意一行从那里开始。", "<b>Play modes:</b> play all, one line at a time, loop a line, or this lesson only; tap any line to start there.")}</li>
<li>${L("<b>朗读内容：</b>全部朗读、只读日语（语法和例句，不念意思和翻译）、只读例句；「念翻译」可以单独关掉。", "<b>What is read:</b> everything, Japanese only (patterns and examples, no meanings or translations), or examples only; “Read translations” switches off on its own.")}</li>
<li>${L("<b>自测：</b>「遮住意思」把意思和翻译模糊掉，鼠标移上去才显示。", "<b>Self-test:</b> “Hide meanings” blurs the meanings and translations until you point at them.")}</li>
${gaJaOn ? `<li>${L("<b>日语释义：</b>「意思：日本語」把每个语法点的意思换成一句简短的日语解释，带振假名（朗读不变）。", "<b>Japanese definitions:</b> “Meaning: 日本語” swaps each meaning for a short Japanese explanation with furigana (the audio stays the same).")}</li>` : ""}
<li>${L("<b>语速：</b>0.8× 到 1.5×；空格键播放 / 暂停，← → 上一句 / 下一句。播放时页面跟着当前这一句滚动。", "<b>Speed:</b> 0.8× to 1.5×; Space plays / pauses, ← → go to the previous / next line. The page scrolls along with the line being read.")}</li>
</ul>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th><th>${L("语法点", "Grammar points")}</th><th>${L("课", "Lessons")}</th><th>${L("时长", "Length")}</th><th>${L("真考出现过的", "Seen on past tests")}</th></tr>${gaLevels.map((l) => { const x = gaStats[l]; return `<tr><td><a href="${SITE_PATH}${l.toLowerCase()}-grammar-audio/">${l}</a></td><td>${x.n}</td><td>${x.lessons}</td><td>${L(`约 ${x.min.zh} 分钟`, `about ${x.min.en} min`)}</td><td>${x.exam || "—"}</td></tr>`; }).join("")}</table></div>
<p>${L("适合已经学过、想反复复习语法的人：碎片时间听一遍，比翻笔记省事；也适合考前快速过一遍整个级别。第一次学某个语法，最好先看课文里的接续说明和辨析，再用这里巩固。", "For learners who have met the grammar and want to keep it fresh: a run-through in spare minutes is easier than rereading notes, and a whole level makes a quick pre-exam review. Meeting a pattern for the first time? Read its lesson first — how it attaches, and how it differs from look-alikes — then use this to keep it.")}</p>
<h2>${L("常见问题", "Questions")}</h2>
<dl>
<dt>${L("免费吗？要注册吗？", "Is it free? Do I need an account?")}</dt><dd>${L("完全免费，不用注册，用手机浏览器打开就能听。", "It's free, with no sign-up. Open it in your phone's browser.")}</dd>
<dt>${L("是谁读的？", "Who is reading?")}</dt><dd>${L("AI 语音合成（Google Gemini）。每个日语例句都转写回文字核对过读音。", "AI speech (Google Gemini). Every Japanese example was transcribed back to text to check its reading.")}</dd>
<dt>${L("可以下载吗？", "Can I download it?")}</dt><dd>${L("目前只能在线播放。想离线复习可以用 <a href=\"" + SITE_PATH + "anki/\">Anki 卡组</a>。", "Not for now; it plays online. To review offline, use the <a href=\"" + SITE_PATH + "anki/\">Anki decks</a>.")}</dd>
</dl>
</section>`, "Audio");
  }

  // Settings used to be a standalone page; it is now a modal on every page.
  const settingsStubDir = path.join(__dirname, "dist", "settings");
  fs.mkdirSync(settingsStubDir, { recursive: true });
  fs.writeFileSync(path.join(settingsStubDir, "index.html"), `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta http-equiv="refresh" content="0;url=${SITE}">
<link rel="canonical" href="${SITE}">
<meta name="robots" content="noindex">
<title>设置已移至弹窗 — ${SITE}</title>
</head>
<body>
<p>设置已改为页面内弹窗，正在跳转到 <a href="${SITE}">首页</a>…</p>
<script>location.replace(${JSON.stringify(SITE)})</script>
</body>
</html>`, "utf-8");

  // After renaming day → lesson, previously-indexed /dayNN/ URLs would 404.
  // After renaming day → lesson, previously-indexed /dayNN/ URLs would 404.
  // Generate a tiny page at each /dayNN/ that meta-refreshes to /lessonNN/.
  // Google's docs explicitly call <meta http-equiv="refresh" content="0;url=">
  // a 301-equivalent — old links and search results transition cleanly.
  let stubCount = 0;
  for (const [oldId, newId] of Object.entries(DAY_TO_LESSON)) {
    const newUrl = `${SITE}${newId}/`;
    const stubDir = path.join(__dirname, "dist", oldId);
    fs.mkdirSync(stubDir, { recursive: true });
    fs.writeFileSync(path.join(stubDir, "index.html"), `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta http-equiv="refresh" content="0;url=${newUrl}">
<link rel="canonical" href="${newUrl}">
<meta name="robots" content="noindex">
<title>已移动 — ${newUrl}</title>
</head>
<body>
<p>本页已迁移至 <a href="${newUrl}">${newUrl}</a></p>
<script>location.replace(${JSON.stringify(newUrl)})</script>
</body>
</html>`, "utf-8");
    stubCount++;
  }
  console.log(`  Generated ${stubCount} day → lesson redirect stubs`);


  // ─── Sitemap ───
  const homeMod = gitLastModTime("build.js") || today;  // the home page is generated by build.js
  const sitemapUrls = [`  <url>
    <loc>${SITE}</loc>
    <lastmod>${homeMod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>`];
  // A page published once per language (PAGE_LANGS): one <url> per copy,
  // each listing all of them (hreflang).
  const pushLangUrls = (id, lastmod, changefreq, priority) => {
    const alternates = PAGE_LANGS.map(lang => `
    <xhtml:link rel="alternate" hreflang="${lang.hreflang}" href="${SITE}${lang.dir}${id}/"/>`).join("") + `
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${id}/"/>`;
    for (const lang of PAGE_LANGS) {
      sitemapUrls.push(`  <url>
    <loc>${SITE}${lang.dir}${id}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>${alternates}
  </url>`);
    }
  };
  // About page (E-E-A-T page, lower priority since not browsed often)
  if (aboutPageGenerated) pushLangUrls("about", gitLastModTime("pages/about.md") || today, "yearly", "0.5");
  if (changelogGenerated) pushLangUrls("changelog", gitLastModTime("pages/changelog.md") || today, "weekly", "0.4");
  for (const id of policyPages) pushLangUrls(id, gitLastModTime(`pages/${id}.md`) || today, "yearly", id === "for-educators" ? "0.5" : "0.2");
  if (EXT_STORE_URL) pushLangUrls("extension", gitLastModTime("site/ext-page.js") || today, "monthly", "0.6");
  const quizLastMod = (id) => {
    if (newsDate[id]) return newsDate[id];
    let m;
    if ((m = id.match(/^n([1-5])-kanji$/))) return gitLastModTime(`questions/kanji/n${m[1]}.json`) || today;
    if ((m = id.match(/^n([1-5])-vocabulary-list$/))) return gitLastModTime(`questions/vocab-list/n${m[1]}.json`) || today;
    if (/^n[1-5]-grammar-audio$/.test(id) || id === "grammar-audio") return gitLastModTime("questions/grammar-audio") || today;
    if ((m = id.match(/^n([1-5])-cards$/))) return gitLastModTime(`grammar/N${m[1]}`) || today;
    if ((m = id.match(/^n([1-5])-(?:practice|listening|reading|vocabulary|grammar|mock-test)$/))) return gitLastModTime(`questions/N${m[1]}`) || today;
    return gitLastModTime("questions") || today;
  };
  if (QUIZ_PUBLIC) for (const id of quizPageIds) pushLangUrls(id, quizLastMod(id), newsDate[id] ? "daily" : "weekly", "0.8");
  // Anki landing page (downloadable flashcards). Decks are derived from lesson
  // content, so the page effectively changes when any lesson last changed.
  sitemapUrls.push(`  <url>
    <loc>${SITE}anki/</loc>
    <lastmod>${gitLastModTime("grammar") || today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`);
  // Level overview pages and the guides hub (major landing pages). Each
  // aggregates its lessons, so its lastmod is the directory's last commit.
  for (const level of levelPageIds) {
    pushLangUrls(level, gitLastModTime(`grammar/${level}`) || today, "weekly", "0.9");
  }
  for (const lesson of lessonPages) {
    pushLangUrls(lesson.id, gitLastModTime(lesson.filePath) || today, "monthly", "0.8");
  }
  // The /discuss/ boards (en and zh are separate conversations, no hreflang pair) and their threads.
  if (DISCUSS_THREADS.length) {
    const newest = {};
    for (const [loc, mod] of DISCUSS_THREADS) { const k = loc.startsWith("zh/") ? "zh/" : ""; if (!newest[k] || mod > newest[k]) newest[k] = mod; }
    for (const [k, mod] of Object.entries(newest)) sitemapUrls.push(`  <url>
    <loc>${SITE}${k}discuss/</loc>
    <lastmod>${mod}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.5</priority>
  </url>`);
    for (const [loc, mod] of DISCUSS_THREADS) sitemapUrls.push(`  <url>
    <loc>${SITE}${loc}</loc>
    <lastmod>${mod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.5</priority>
  </url>`);
  }
  fs.writeFileSync(path.join(__dirname, "dist/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemapUrls.join("\n").replace(/<loc>[^<]*\/lesson00\/<\/loc>/g, (m) => `${m}\n    <image:image><image:loc>${SITE}kana/${m.includes("/zh/") ? "gojuon-chart-zh" : "hiragana-katakana-chart"}.png</image:loc></image:image>`)}
</urlset>
`, "utf-8");

  // The /anki/ download assets are data files, not pages: crawlers fetch the
  // text/plain TSVs, find no <title>, and report them as broken HTML pages.
  // The TSV content also duplicates the lesson pages, so there is nothing to
  // gain from having them indexed.
  fs.writeFileSync(path.join(__dirname, "dist/robots.txt"), `User-agent: *
Allow: /
Disallow: /anki/*.txt$
Disallow: /anki/*.apkg$

Sitemap: ${SITE}sitemap.xml
# A summary for language models: ${SITE}llms.txt
`, "utf-8");

  // IndexNow ownership key — must be reachable at https://<host>/<key>.txt and
  // contain exactly the key. CI (indexnow.mjs) submits URLs referencing it.
  fs.writeFileSync(path.join(__dirname, `dist/${INDEXNOW_KEY}.txt`), INDEXNOW_KEY + "\n", "utf-8");

  // CNAME for GitHub Pages custom domain. Skipped while SITE points at
  // *.github.io (no custom domain in use); written automatically once
  // SITE is changed to e.g. https://jpnotes.dev/.
  const cnameHost = new URL(SITE).hostname;
  if (!cnameHost.endsWith(".github.io")) {
    fs.writeFileSync(path.join(__dirname, "dist/CNAME"), cnameHost + "\n", "utf-8");
  }

  // ─── RSS Feed ───
  const rssItems = lessonPages.map(lesson => {
    const mod = gitLastMod(lesson.filePath) || today;
    const pubDate = new Date(mod + "T00:00:00Z").toUTCString();
    const lessonDescRss = lesson.grammarPoints && lesson.grammarPoints.length > 0
      ? `Learn ${lesson.grammarPoints.slice(0, 4).join(", ")} – Japanese grammar lesson with examples.`
      : `${lesson.title} – Japanese grammar lesson with conjugation rules and examples.`;
    return `    <item>
      <title>${lesson.jaTitle.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</title>
      <link>${SITE}${lesson.id}/</link>
      <description>${lessonDescRss.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</description>
      <pubDate>${pubDate}</pubDate>
      <guid>${SITE}${lesson.id}/</guid>
    </item>`;
  });
  fs.writeFileSync(path.join(__dirname, "dist/feed.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>jpnotes.dev — Japanese Grammar Notes | 日语语法笔记</title>
    <link>${SITE}</link>
    <description>Free structured Japanese grammar notes from N5 to N1. Bilingual with examples and spaced repetition.</description>
    <language>ja</language>
    <atom:link href="${SITE}feed.xml" rel="self" type="application/rss+xml"/>
${rssItems.join("\n")}
  </channel>
</rss>
`, "utf-8");

  const guidePagesLlms = lessonPages.filter(l => l.level === "guides");
  const llmsVocabList = ["n5", "n4", "n3", "n2", "n1"].filter((v) => quizPageIds.includes(`${v}-vocabulary-list`));
  const llmsKanji = ["n5", "n4", "n3", "n2", "n1"].filter((v) => quizPageIds.includes(`${v}-kanji`));
  const llmsNews = ["n5", "n4", "n3", "n2", "n1"].filter((v) => quizPageIds.includes(`${v}-news`));
  fs.writeFileSync(path.join(__dirname, "dist/llms.txt"), `# jpnotes.dev — Japanese Grammar Notes / 日语语法笔记

> jpnotes.dev is a JLPT N5–N1 Japanese learning site: ${totalLessons} structured grammar lessons (${grammarListTotal || totalPoints} grammar patterns in the master index), ${guidePagesLlms.length} comparison and exam-prep guides, explained practice questions with audio listening, timed mock tests, spaced-repetition flashcards, and past-exam frequency tables compiled from 2010–2026 JLPT tests. All grammar, practice, listening, reading, mock tests and Anki decks are free with no sign-up; only one upcoming feature (AI speaking practice, in development) will be paid. English pages live at ${SITE}; Chinese equivalents live under ${SITE}zh/ (for example ${SITE}zh/practice/ or ${SITE}zh/n2-listening/).

Key facts:
- Free core site with no sign-up required; study progress (checklists, practice history, saved words) stays in the browser, with optional account sync.
- Grammar lessons: ${totalLessons} lessons — N5 (lessons 0–17), N4 (18–34), N3 (35–58), N2 (59–75), N1 (76–92). Every example sentence has furigana and a recording.
- Practice: ${Object.entries(quizBundles).map(([l, b]) => `${l} ${b.practice.questions.length}`).join(", ")} exam-style questions covering every JLPT item type (listening included), each option explained; missed questions enter a spaced-repetition review list. Timed full mock tests (${Object.entries(quizBundles).map(([l, b]) => `${l} ${b.mocks.length}`).join(", ")}) follow real exam structure and estimate pass/fail scores. Listening practice with transcripts and translations: ${ckLevels.length ? ckLevels.join(", ") : "not built yet"}.
- Ask AI: a side panel on every lesson and after every practice question answers questions about that page; free without setup, or with the reader's own API key (kept in the browser).
- Anki decks (.apkg with audio, and TSV) per level at ${SITE}anki/.

Site: ${SITE}
Author: Ralphbupt (https://github.com/Ralphbupt)
License: content CC BY-NC 4.0 (attribution, non-commercial); code MIT

## Main pages

- [Home](${SITE}): Site overview, level cards, getting started.
- [All grammar list (${grammarListTotal || totalPoints} patterns)](${SITE}grammar/): Every JLPT N5–N1 grammar point on one page, linking to its lesson.
- [About](${SITE}about/): Author bio, content sources, methodology, contact, license details.
- [Discussion board](${SITE}discuss/): Learner Q&A on Japanese grammar, usage and JLPT prep.${EXT_STORE_URL ? `
- [Browser extension](${SITE}extension/): Free Chrome hover dictionary showing JLPT levels, readings and meanings on any Japanese page.` : ""}

## JLPT levels (lesson groups)

- [N5 overview](${SITE}N5/): Basic sentence patterns, particles, verb groups, て-form, ない-form, た-form, adjectives, conditionals, potential, passive, volitional, conjecture. ${levelCounts.N5} lessons.
- [N4 overview](${SITE}N4/): Causative, passive, giving/receiving, ように, ことにする/なる, わけだ/ものだ. ${levelCounts.N4} lessons.
- [N3 overview](${SITE}N3/): Formal particles, cause/reason, concession, degree/extent, state, negation, compound expressions. ${levelCounts.N3} lessons.
- [N2 overview](${SITE}N2/): Advanced concession, degree/limitation, judgment, contrast, written-formal grammar. ${levelCounts.N2} lessons.${levelCounts.N1 ? `
- [N1 overview](${SITE}N1/): Timing, limits, extremes, classical and written forms, evaluation, emphatic emotion. ${levelCounts.N1} lessons.` : ""}

## Grammar checklists, vocabulary lists and kanji

- [N5 grammar checklist](${SITE}N5_grammar_list/): All ~70 N5 grammar points with progress checkboxes.
- [N4 grammar checklist](${SITE}N4_grammar_list/): All ~79 N4 grammar points (excluding N5 overlap).
- [N3 grammar checklist](${SITE}N3_grammar_list/): All 120+ N3 grammar points.
- [N2 grammar checklist](${SITE}N2_grammar_list/): All ~130 N2 grammar points.${levelCounts.N1 ? `
- [N1 grammar checklist](${SITE}N1_grammar_list/): All ~100 N1 grammar points.` : ""}
${llmsVocabList.map((v) => `- [JLPT ${v.toUpperCase()} vocabulary list](${SITE}${v}-vocabulary-list/): High-frequency words from real ${v.toUpperCase()} past tests (2010–2026) with readings, meanings and counts.`).join("\n")}
${llmsKanji.map((v) => `- [JLPT ${v.toUpperCase()} kanji list](${SITE}${v}-kanji/): On/kun readings, meanings, example words and past-test appearances.`).join("\n")}${llmsNews.length ? "\n" + llmsNews.map((v) => `- [JLPT ${v.toUpperCase()} graded news](${SITE}${v}-news/): Short Japanese news stories adapted for ${v.toUpperCase()} learners.`).join("\n") : ""}

## Practice, mock tests and flashcards

- [Practice hub](${SITE}practice/): Every level's practice questions, mock test and flashcards.
- [JLPT listening practice](${SITE}listening/): Free N5 to N1 listening questions with audio, transcripts and explanations.
- [JLPT reading practice](${SITE}reading/): Free N5 to N1 reading passages with translations and explanations.
- [JLPT vocabulary practice](${SITE}vocabulary/): Free N5 to N1 kanji and vocabulary questions with explanations.
- [JLPT mock tests](${SITE}mock-test/): Free timed N5 to N1 mock tests with estimated scores.
- [JLPT grammar audio](${SITE}grammar-audio/): Every N5 to N1 grammar point read aloud: pattern, meaning, two examples with translations.
${Object.entries(quizBundles).map(([l, b]) => { const v = l.toLowerCase(); return `- [JLPT ${l} practice questions](${SITE}${v}-practice/): ${b.practice.questions.length} questions by item type, with explanations.${SUBSET_PAGES.filter((p) => p.levels.includes(l)).map((p) => `\n- [JLPT ${l} ${p.id} practice](${SITE}${v}-${p.id}/): ${p.id} questions only, with explanations.`).join("")}${ckLevels.includes(l) ? `\n- [JLPT ${l} listening practice](${SITE}${v}-listening/): listening questions with audio, transcripts and explanations.` : ""}${b.mocks.length ? `\n- [JLPT ${l} mock test](${SITE}${v}-mock-test/): timed, real format, estimated score.` : ""}\n- [JLPT ${l} grammar flashcards](${SITE}${v}-cards/): one card per grammar point, spaced repetition.`; }).join("\n")}

## Guides (comparisons and exam prep)

- [Guides hub](${SITE}guides/): All comparison pages and the JLPT exam guide.
${guidePagesLlms.map(l => { const s = SEO_TITLES[l.id] || {}; return `- [${s.en || l.jaTitle}](${SITE}${l.id}/): ${s.desc || ""}`; }).join("\n")}

## Chinese-only copies

Every lesson, checklist, guide and practice page has an English page at \`${SITE}<page>/\` and a Chinese one at \`${SITE}zh/<page>/\` (hreflang en / zh-Hans).

## Feeds and metadata

- [RSS feed](${SITE}feed.xml): Lesson update feed.
- [Sitemap](${SITE}sitemap.xml): Full list of indexable URLs.
- [Source code](https://github.com/Ralphbupt/japanese-grammar): Markdown content and build scripts (Node.js + marked + kuroshiro).

## Lesson page structure

Each \`/lessonNN/\` page contains:
- Conjugation rules (接続)
- Meaning and usage notes
- 3+ example sentences with furigana and audio
- Comparisons with similar grammar patterns
- Common mistakes and learner traps
- Practice questions with explanations
`, "utf-8");

  fs.writeFileSync(path.join(__dirname, "dist/manifest.json"), JSON.stringify({
    name: "jpnotes – JLPT N5→N1",
    short_name: "jpnotes",
    start_url: SITE_PATH,
    scope: SITE_PATH,
    display: "standalone",
    background_color: "#fafaf8",
    theme_color: "#1a1a2e",
    id: SITE_PATH,
    description: "JLPT N5–N1 grammar notes, 4,600+ explained practice questions, listening, mock tests and a word list. 日语语法笔记、练习题、听力、模拟题和生词本。",
    categories: ["education"],
    icons: [
      { src: `${SITE_PATH}favicon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${SITE_PATH}favicon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      // Android crops icons to a circle or squircle: a full-bleed copy with the 文 inside the safe zone.
      { src: `${SITE_PATH}icon-maskable-192.png`, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: `${SITE_PATH}icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" }
    ],
    // Long-press / right-click on the installed icon. One manifest for both languages, so the names
    // carry both; LANG_REDIRECT_JS sends a Chinese reader to the /zh/ copy of each page.
    shortcuts: [
      { name: "Today's practice · 今日练习", short_name: "Practice", url: `${SITE_PATH}practice/?utm_source=pwa_shortcut`, icons: [{ src: `${SITE_PATH}favicon-192.png`, sizes: "192x192" }] },
      { name: "Word list · 背单词", short_name: "Words", url: `${SITE_PATH}words/?utm_source=pwa_shortcut`, icons: [{ src: `${SITE_PATH}favicon-192.png`, sizes: "192x192" }] }
    ],
    // The richer install dialog (Chrome / Edge): one wide and one narrow screenshot of the live site.
    screenshots: [
      { src: `${SITE_PATH}screen-wide.png`, sizes: "1280x800", type: "image/png", form_factor: "wide", label: "Pick a JLPT level and start practising" },
      { src: `${SITE_PATH}screen-narrow.png`, sizes: "780x1688", type: "image/png", form_factor: "narrow", label: "A practice question" }
    ]
  }, null, 2), "utf-8");

  // 404: first try to fix the URL (AI tools and people type /n2/ for /N2/, or
  // /zh/ for the Chinese home), then offer the pages readers actually look for.
  fs.writeFileSync(path.join(__dirname, "dist/404.html"), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>Page not found – jpnotes.dev</title>
<script>
(function() {
  var p = location.pathname, q = location.search + location.hash;
  if (/^\/zh\/?$/.test(p)) {
    try { var pr = JSON.parse(localStorage.getItem('jp_grammar_prefs')) || {}; pr.isEn = false; localStorage.setItem('jp_grammar_prefs', JSON.stringify(pr)); } catch (e) {}
    return location.replace('${SITE_PATH}' + q);
  }
  // Level overviews are /N1/…/N5/ (also under /zh/); every other path is lower case.
  var fixed = p.toLowerCase().replace(/^(\/zh)?\/n([1-5])(\/|$)/, '$1/N$2$3');
  if (!/\/$/.test(fixed) && !/\.[a-z0-9]+$/.test(fixed)) fixed += '/';
  if (fixed !== p) location.replace(fixed + q);
})();
</script>
<style>
  body { font-family: -apple-system, "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; padding: env(safe-area-inset-top, 0px) max(16px, env(safe-area-inset-right, 0px)) env(safe-area-inset-bottom, 0px) max(16px, env(safe-area-inset-left, 0px)); background: #f6f4ef; color: #2b2a27; }
  @media (prefers-color-scheme: dark) { body { background: #14141e; color: #d4d4dc; } }
  .box { text-align: center; max-width: 30rem; }
  h1 { font-size: 3.5rem; margin: 0; }
  p { font-size: 1.1rem; margin: .8rem 0; }
  ul { list-style: none; padding: 0; margin: 1.2rem 0 0; line-height: 2; }
  a { color: #1f3d63; text-decoration: none; }
  @media (prefers-color-scheme: dark) { a { color: #a9c7ee; } }
</style>
</head>
<body>
<div class="box">
  <h1>404</h1>
  <p>Page not found · 页面不存在</p>
  <ul>
    <li><a href="${SITE_PATH}practice/">JLPT practice questions · 练习题</a></li>
    <li><a href="${SITE_PATH}listening/">Listening practice · 听力练习</a></li>
    <li><a href="${SITE_PATH}">Home · 首页</a></li>
  </ul>
</div>
</body>
</html>`, "utf-8");

  // ─── OG Image (SVG → PNG via sharp) ───
  const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#f6f4ef"/>
      <stop offset="100%" style="stop-color:#ece8de"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="40" y="40" width="1120" height="550" rx="20" fill="none" stroke="#b8283f" stroke-width="2" opacity="0.3"/>
  <text x="600" y="220" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="96" fill="#1a1a2e" font-weight="bold">jpnotes.dev</text>
  <text x="600" y="320" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="42" fill="#4a4740">JLPT grammar &amp; practice</text>
  <text x="600" y="400" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="36" fill="#b8283f">N5 → N4 → N3 → N2 → N1</text>
  <text x="600" y="470" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="24" fill="#605c55">Free · Bilingual · N5 → N1 · Audio</text>
  <text x="600" y="550" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="20" fill="#605c55">${SITE_HOST}</text>
</svg>`;
  fs.writeFileSync(path.join(__dirname, "dist/og-image.svg"), ogSvg, "utf-8");

  // Convert main OG SVG to PNG using sharp (#1)
  await sharp(Buffer.from(ogSvg))
    .resize(1200, 630)
    .png()
    .toFile(path.join(__dirname, "dist/og-image.png"));
  console.log("  Generated dist/og-image.png (1200x630)");

  // ─── Per-lesson OG Images (#7) ───
  console.log("Generating per-lesson OG images...");
  for (const lesson of lessonPages) {
    const lessonDir = path.join(__dirname, "dist", lesson.id);
    fs.mkdirSync(lessonDir, { recursive: true });
    // Escape special XML characters in text
    const escJaTitle = (lesson.jaTitle || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const ogSeo = SEO_TITLES[lesson.id] || {};
    const level = GROUP_NAMES[lesson.level] ? (ogSeo.level || "Guide") : (lesson.level || "N5");
    const lessonOgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#f6f4ef"/>
      <stop offset="100%" style="stop-color:#ece8de"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="40" y="40" width="1120" height="550" rx="20" fill="none" stroke="#b8283f" stroke-width="2" opacity="0.3"/>
  <text x="600" y="180" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="48" fill="#b8283f" font-weight="bold">JLPT ${level}</text>
  <text x="600" y="310" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="64" fill="#1a1a2e" font-weight="bold">${escJaTitle}</text>
  <text x="600" y="430" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="32" fill="#4a4740">JLPT grammar &amp; practice</text>
  <text x="600" y="550" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="20" fill="#605c55">${SITE_HOST}</text>
</svg>`;
    await sharp(Buffer.from(lessonOgSvg))
      .resize(1200, 630)
      .png()
      .toFile(path.join(lessonDir, "og-image.png"));
  }
  console.log(`  Generated ${lessonPages.length} per-lesson OG images`);

  // ─── Index-page OG Images (N5–N1 level pages, about, anki) ───
  // Each shareable index page gets a tailored 1200×630 social preview so a
  // share to XHS / X / Threads / WeChat surfaces a distinctive image rather
  // than the generic site-wide one.
  const ogLevelCounts = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };
  for (const lp of lessonPages) {
    if (lp.level && ogLevelCounts.hasOwnProperty(lp.level)) ogLevelCounts[lp.level]++;
  }
  const indexOgPages = [
    { slug: "N5", topLabel: "JLPT N5", mainTitle: "N5 文法チェックリスト", sub: `${ogLevelCounts.N5} 课 · 53+ 语法点`, accent: "#b8283f" },
    { slug: "N4", topLabel: "JLPT N4", mainTitle: "N4 文法チェックリスト", sub: `${ogLevelCounts.N4} 课 · 54+ 语法点`, accent: "#b8283f" },
    { slug: "N3", topLabel: "JLPT N3", mainTitle: "N3 文法チェックリスト", sub: `${ogLevelCounts.N3} 课 · 100+ 语法点`, accent: "#b8283f" },
    { slug: "N2", topLabel: "JLPT N2", mainTitle: "N2 文法チェックリスト", sub: `${ogLevelCounts.N2} 课 · 75+ 语法点`, accent: "#b8283f" },
    ...(ogLevelCounts.N1 ? [{ slug: "N1", topLabel: "JLPT N1", mainTitle: "N1 文法チェックリスト", sub: `${ogLevelCounts.N1} 课 · 100+ 语法点`, accent: "#b8283f" }] : []),
    { slug: "about", topLabel: "About · 关于", mainTitle: "jpnotes.dev", sub: "N5 → N1 · Free · Bilingual", accent: "#b8283f" },
    { slug: "anki", topLabel: "Anki Decks", mainTitle: "JLPT 文法 卡组", sub: "N5 · N4 · N3 · N2 · N1", accent: "#b8283f" },
    { slug: "practice", topLabel: "JLPT Practice · 做题", mainTitle: "JLPT 練習問題", sub: "N5 → N1 · Listening · Mock tests · Free", accent: "#b8283f" },
    { slug: "listening", topLabel: "JLPT Listening · 听力", mainTitle: "JLPT 聴解練習", sub: "N5 → N1 · 650+ questions · Transcripts", accent: "#b8283f" },
    { slug: "reading", topLabel: "JLPT Reading · 阅读", mainTitle: "JLPT 読解練習", sub: "N5 → N1 · Every format · Translations", accent: "#b8283f" },
    { slug: "vocabulary", topLabel: "JLPT Vocabulary · 词汇", mainTitle: "JLPT 文字・語彙", sub: "N5 → N1 · Kanji · Words · Usage", accent: "#b8283f" },
    { slug: "mock-test", topLabel: "JLPT Mock Tests · 模拟题", mainTitle: "JLPT 模擬試験", sub: "N5 → N1 · Timed · Estimated score", accent: "#b8283f" },
    { slug: "grammar-audio", topLabel: "JLPT Grammar Audio · 语法听读", mainTitle: "JLPT 文法 音声", sub: "N5 → N1 · Every pattern read aloud · Free", accent: "#b8283f" },
    { slug: "guides", topLabel: "Guides · 专题", mainTitle: "易混語法 対比", sub: "は vs が · から vs ので · JLPT 12月", accent: "#b8283f" },
  ];
  for (const p of indexOgPages) {
    const dir = path.join(__dirname, "dist", p.slug);
    fs.mkdirSync(dir, { recursive: true });
    const esc = (s) => (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#f6f4ef"/>
      <stop offset="100%" style="stop-color:#ece8de"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="40" y="40" width="1120" height="550" rx="20" fill="none" stroke="${p.accent}" stroke-width="2" opacity="0.3"/>
  <text x="600" y="200" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="48" fill="${p.accent}" font-weight="bold">${esc(p.topLabel)}</text>
  <text x="600" y="330" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="80" fill="#1a1a2e" font-weight="bold">${esc(p.mainTitle)}</text>
  <text x="600" y="430" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="32" fill="#4a4740">${esc(p.sub)}</text>
  <text x="600" y="550" text-anchor="middle" font-family="Hiragino Kaku Gothic ProN, Noto Sans CJK SC, sans-serif" font-size="20" fill="#605c55">${SITE_HOST}</text>
</svg>`;
    await sharp(Buffer.from(svg))
      .resize(1200, 630)
      .png()
      .toFile(path.join(dir, "og-image.png"));
  }
  console.log(`  Generated ${indexOgPages.length} index-page OG images (N5/N4/N3/N2/about/anki)`);

  // Cloudflare (deploy/wrangler.site.toml serves dist/ as static assets) reads
  // these two files and does not publish them.
  // _redirects, answered before any file is looked up:
  //   - the old /dayNN/ addresses as real 301s (the meta-refresh stubs above
  //     only matter on hosts without redirect rules, i.e. the mirror);
  //   - every page without its trailing slash, as a 301 like GitHub Pages gave
  //     (Cloudflare's own redirect for that is a temporary 307).
  // _headers: nothing may be sniffed as another type or framed, HTTPS only,
  // COOP that still lets the Google sign-in popup talk back; the Anki packages
  // (an extension Cloudflare has no type for) download as files. Caching stays
  // at Cloudflare's default, revalidating with an ETag on every request, which
  // is always fresh; long-lived caching of ?v= files is the service worker's job.
  {
    const dist = path.join(__dirname, "dist"), rules = [], moved = new Set(Object.keys(DAY_TO_LESSON));
    for (const [oldId, newId] of Object.entries(DAY_TO_LESSON)) rules.push(`/${oldId} /${newId}/ 301`, `/${oldId}/ /${newId}/ 301`);
    // Pages renamed after going live: both language copies, with and without the
    // slash; a copy left in dist/ by an earlier local build is removed.
    for (const [oldId, newId] of Object.entries(MOVED_PAGES))
      for (const pre of ["", "/zh"]) {
        rules.push(`${pre}/${oldId} ${pre}/${newId}/ 301`, `${pre}/${oldId}/ ${pre}/${newId}/ 301`);
        moved.add(`${pre.slice(1)}${pre ? "/" : ""}${oldId}`);
        fs.rmSync(path.join(dist, pre.slice(1), oldId), { recursive: true, force: true });
      }
    const walk = (rel) => {
      for (const e of fs.readdirSync(path.join(dist, rel), { withFileTypes: true })) {
        if (!e.isDirectory()) continue;
        const sub = rel ? `${rel}/${e.name}` : e.name;
        if (!moved.has(sub) && fs.existsSync(path.join(dist, sub, "index.html"))) rules.push(`/${sub} /${sub}/ 301`);
        walk(sub);
      }
    };
    walk("");
    if (!rules.includes("/anki /anki/ 301")) rules.push("/anki /anki/ 301");   // written later, by build-anki.js
    // The home page is one bilingual page at /; there is no /zh/ copy of it, but
    // people trim a /zh/… address down to /zh/ and should not land on the 404.
    rules.push("/zh / 302", "/zh/ / 302");
    // A level overview typed (or linked from its comments, whose ids are lower-case) as /n2/.
    for (const l of ["5", "4", "3", "2", "1"]) for (const z of ["", "/zh"]) rules.push(`${z}/n${l} ${z}/N${l}/ 301`, `${z}/n${l}/ ${z}/N${l}/ 301`);
    if (rules.length > 2000) throw new Error(`_redirects: ${rules.length} rules, Cloudflare allows 2,000 static ones`);
    fs.writeFileSync(path.join(dist, "_redirects"), rules.join("\n") + "\n", "utf-8");
    // Pages say UTF-8 in the header too: Cloudflare sends a bare "text/html", and
    // crawlers that don't read <meta charset> (OER Commons' tag import, ad
    // previews) then decode as Latin-1 — 日本語 and emoji came out as mojibake / "??".
    // Pages live at /, /x/ and /x/y/; a placeholder never matches a file with an extension.
    const HTML_UTF8 = ["/", "/:a/", "/:a/:b/"].map((p) => `${p}\n  Content-Type: text/html; charset=utf-8\n`).join("\n");
    fs.writeFileSync(path.join(dist, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n  Strict-Transport-Security: max-age=31536000; includeSubDomains\n  Cross-Origin-Opener-Policy: same-origin-allow-popups\n  X-Frame-Options: DENY\n  Content-Security-Policy: frame-ancestors 'none'\n\n" + HTML_UTF8 + "\n/anki/*.apkg\n  Content-Type: application/octet-stream\n  Content-Disposition: attachment\n\n/cram/*\n  X-Robots-Tag: noindex, nofollow\n\n/past/*\n  X-Robots-Tag: noindex, nofollow\n\n/speak/*\n  X-Robots-Tag: noindex, nofollow\n\n/zh/speak/*\n  X-Robots-Tag: noindex, nofollow\n\n/bridge/\n  ! X-Frame-Options\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors https://podcast.jpnotes.dev\n  X-Robots-Tag: noindex, nofollow\n\n/bridge/comments/\n  ! X-Frame-Options\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors https://podcast.jpnotes.dev\n  X-Robots-Tag: noindex, nofollow\n", "utf-8");
    // AdSense: the publisher authorised to sell ads on this site (the head meta tag is the verification).
    fs.writeFileSync(path.join(dist, "ads.txt"), `google.com, ${ADSENSE_PUB.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`, "utf-8");
    console.log(`  Generated dist/_redirects (${rules.length} rules), dist/_headers, dist/ads.txt`);
  }
  minifyDistScripts(path.join(__dirname, "dist"));
  console.log(`Done! Output: ${OUT}, sitemap.xml, robots.txt, feed.xml, llms.txt, manifest.json, 404.html, og-image.png`);
}

// ─── CSS ───
// Dark theme tokens ("sumi": warm ink black, paper text, vermilion pen).
// Contrast on --bg / --card-bg: text ≥ 11:1, muted ≥ 6:1, accent ≥ 4.9:1.
const DARK_VARS = `
  --bg: #14141e;
  --sidebar-bg: #0a0a14;
  --sidebar-text: #b8b8c4;
  --sidebar-heading: #f0f0f5;
  --sidebar-border: rgba(255,255,255,.08);
  --sidebar-hover-bg: rgba(255,255,255,.06);
  --sidebar-hover-text: #fff;
  --card-bg: #1f1f2e;
  --border: #2d2d44;
  --text: #d4d4dc;
  --text-strong: #f0f0f5;
  --text-muted: #a8a8b8;
  --text-subtle: #888;
  --word-bg: #25253a;
  --surface-2: #25253a;
  --row-alt: rgba(255,255,255,.025);
  --panel-bg: #1b1b28;
  --chip-bg: #25253a;
  --chip-text: #e4e4ec;
  --word-border: #3a3a55;
  --code-bg: #1f1f2e;
  --ruby-color: #a8a8b8;
  --accent: #ee5a70;
  --accent-soft: rgba(233,69,96,.14);
  --ui: #a9c7ee; --ui-on: #10131c; --ui-soft: rgba(169,199,238,.14);
  --link: #a9c7ee;
  --selection-bg: #3b6fd6;
  --selection-fg: #fff;
  --shadow-sm: 0 1px 3px rgba(0,0,0,.3);
  --shadow-md: 0 2px 12px rgba(0,0,0,.35);
  --shadow-hover: 0 4px 18px rgba(0,0,0,.4);
`;
// The few dark rules tokens can't express, for one theme selector prefix.
function darkRules(p) {
  return `
${p} .breadcrumb { color: var(--text-muted) !important; }
${p} blockquote { background: rgba(233, 69, 96, 0.08); }
`;
}
const CSS = minifyCss(`
/* Study-on-the-go line under a lesson (listenLine) */
.listen-line { margin: 1.6rem 0 0; color: var(--text-muted); font-size: .95rem; }
.listen-line a { color: var(--link); }
/* Level picker written into a guide's markdown (<div class="go-lv">, /jlpt-past-papers/) */
.go-lv { margin: 1.2rem 0 1.6rem; padding: .9rem 1rem; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); }
.go-lv p { margin: 0 0 .7rem; }
.go-lv-rows { display: flex; flex-wrap: wrap; gap: .55rem 1.4rem; }
.go-lv-row { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.go-lv-n { font-weight: 700; min-width: 1.9em; }
.go-lv a { display: inline-block; white-space: nowrap; padding: .25rem .6rem; border-radius: 6px; text-decoration: none; font-size: .92rem; border: 1px solid var(--ui); color: var(--ui); }
.go-lv a.go-main { background: var(--ui); color: var(--ui-on); }
.go-lv a:hover { background: var(--ui-soft); color: var(--ui); }
/* Affiliate card (PR) */
.aff-side { position: fixed; right: 16px; top: auto; bottom: calc(16px + var(--sab, env(safe-area-inset-bottom, 0px))); z-index: 30; width: 210px; box-sizing: border-box; margin: 0; padding: .75rem .85rem; font-size: .84rem; border-style: solid; box-shadow: 0 2px 10px rgba(0,0,0,.06); }
.aff-side .aff-btn { padding: .35rem .75rem; font-size: .82rem; }
.aff-side .aff-note { font-size: .72rem; }
.aff-narrow p:not(.aff-h):not(.aff-note):not(:has(.aff-btn)) { display: none; }
.aff-narrow { padding: .65rem .55rem; }
.aff-narrow .aff-h { font-size: .8rem; line-height: 1.45; padding-right: .2rem; white-space: nowrap; }
.aff-narrow .aff-note { font-size: .66rem; white-space: nowrap; margin-bottom: 0; }
.aff-narrow .aff-pr { font-size: .66rem; }
.aff-narrow .aff-btn { display: block; text-align: center; padding: .3rem .3rem; border-radius: 8px; white-space: nowrap; font-size: .76rem; }
.aff-narrow .aff-pr { display: table; margin: 0 0 .25rem; }
.aff-x { position: absolute; top: -11px; right: -11px; width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: 50%; background: var(--bg); color: var(--text-muted); font-size: 1.05rem; line-height: 1; cursor: pointer; padding: 0; box-shadow: 0 1px 4px rgba(0,0,0,.12); }
.aff-x::before { content: ''; position: absolute; inset: -9px; }
.aff-x:hover, .aff-x:focus-visible { color: var(--text); border-color: var(--ui); }
@media (max-width: 600px) { .aff:not(.aff-side) p:not(.aff-h):not(.aff-note):not(.aff-offer):not(:has(.aff-btn)) { display: none; } }
.aff { margin: 1.4rem 0 .6rem; padding: .9rem 1.1rem; border: 1px dashed var(--border); border-radius: 12px; background: var(--card-bg, transparent); font-size: .94rem; }
.aff p { margin: .35rem 0; }
.aff-h { font-weight: 600; color: var(--text-strong, var(--text)); }
.aff-pr { display: inline-block; margin-right: .45rem; padding: 0 .35rem; border: 1px solid var(--text-muted); border-radius: 4px; font-size: .72rem; font-weight: 600; color: var(--text-muted); vertical-align: .1em; }
.aff-btn { display: inline-block; padding: .45rem .9rem; border: 1px solid var(--ui); border-radius: var(--radius-pill, 999px); color: var(--ui); text-decoration: none; font-weight: 600; }
.aff-btn:hover { background: var(--ui-soft); }
.aff-note { color: var(--text-muted); font-size: .8rem; }
.aff-offer { font-weight: 600; }
/* Chinese pages: the cards hold no Japanese, so a Chinese font sets their full-width punctuation tight (Hiragino leaves a gap after ，). */
html[lang="zh-CN"] .aff { font-family: "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif; }
.aff-pp { text-align: center; padding: .7rem; }
.aff-pp .aff-note { text-align: left; margin-top: 0; }
.aff-banner { display: inline-block; line-height: 0; }
.aff-banner img { display: block; width: 300px; height: 250px; max-width: none; border-radius: 0; }
.aff-px { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
@media (max-width: 360px) { .aff-pp { margin-left: -16px; margin-right: -16px; padding: .6rem 0; border-left: 0; border-right: 0; border-radius: 0; } .aff-pp .aff-note { padding: 0 16px; } }


html.ab-pending #sidebar .nav-scroll { visibility: hidden; }
:root {
  /* Safe areas (viewport-fit=cover): notch, home indicator, rounded corners —
     0 everywhere else. Fixed and sticky things edge-to-edge add these. */
  --sat: env(safe-area-inset-top, 0px);
  --sar: env(safe-area-inset-right, 0px);
  --sab: env(safe-area-inset-bottom, 0px);
  --sal: env(safe-area-inset-left, 0px);
  --sidebar-w: calc(230px + var(--sal));
  /* Light theme is "paper": a warm off-white instead of screen white, about
     91% luminance; body text stays ~13:1. */
  --bg: #f6f4ef;
  --sidebar-bg: #efece5;
  --sidebar-text: #5a5a6a;
  --sidebar-heading: var(--text-strong);
  --sidebar-border: var(--border);
  --sidebar-hover-bg: rgba(0,0,0,.05);
  --sidebar-hover-text: var(--text-strong);
  /* Light themes use a deeper red so red text passes 4.5:1 on every light
     surface; dark mode switches back to the brighter #ee5a70 (4.5:1 on the dark card colour; #e94560 was 4.2). */
  --accent: #b8283f;
  --accent-soft: rgba(233,69,96,.12);
  /* Red is the teacher's pen: the grammar point being taught, right/wrong
     marks, the seal. Everything you can click is ink instead: blue-black,
     the fountain-pen colour, with --ui-on for text set on it. */
  --ui: #1f3d63;
  --ui-on: #ffffff;
  --ui-soft: rgba(31,61,99,.10);
  --card-bg: #fbfaf7;
  --border: #e3dfd5;
  /* Furigana is a reading aid, not emphasis: muted, so red stays on the
     grammar point itself. */
  --ruby-color: var(--text-muted);
  --link: var(--ui);
  --selection-bg: #b8d4fb;
  --selection-fg: #1a1a2e;
  --word-bg: var(--surface-2);
  --word-border: #cfc8ba;   /* warm grey rule beside lead paragraphs (no yellow) */
  --code-bg: #efece5;
  --surface-2: #efece5;   /* table heads, details, hovered checklist rows */
  --row-alt: #f9f8f4;     /* zebra rows */
  --panel-bg: #f0ede5;    /* related-grammar box */
  --chip-bg: #e8e3d7;     /* cross-link chips */
  --chip-text: var(--text-strong);
  --text: #2b2a27;
  --text-strong: #1a1a2e;
  --text-muted: #605c55;
  --text-subtle: #7a7a7a;

  /* ── Design tokens ──────────────────────────────────────────────
     A small, fixed vocabulary for spacing, type, radius, shadow and
     motion. Prefer these over ad-hoc px/rem so the UI stays consistent. */
  --space-1: .25rem;
  --space-2: .5rem;
  --space-3: .75rem;
  --space-4: 1rem;
  --space-5: 1.5rem;
  --space-6: 2rem;
  --space-8: 3rem;

  --text-xs: .75rem;
  --text-sm: .85rem;
  --text-base: 1rem;
  --text-lg: 1.2rem;
  --text-xl: 1.5rem;
  --text-md: 1.05rem;
  --text-2xl: 2rem;

  --radius-sm: 4px;
  --radius: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;
  --radius-pill: 999px;

  --shadow-sm: 0 1px 3px rgba(0,0,0,.06);
  --shadow-md: 0 2px 12px rgba(0,0,0,.08);
  --shadow-lg: 0 12px 40px rgba(0,0,0,.3);
  --shadow-hover: 0 4px 18px rgba(31,61,99,.14);

  --transition: .15s ease;
  --transition-slow: .25s ease;
}
/* Light theme tones (settings → 主题). Paper is the default light theme;
   these ride on .theme-light so every dark-mode rule keeps excluding them. */
html.tone-white {
  --bg: #ffffff; --card-bg: #ffffff; --sidebar-bg: #f7f7f8; --border: #e4e4e7;
  --text: #2d2d2d; --word-bg: #f2f2f3; --word-border: #d4d4d8; --code-bg: #f4f4f5;
  --surface-2: #f2f2f3; --row-alt: #fafafa; --panel-bg: #f4f6f8; --chip-bg: #eceef1;
}
html.tone-sepia {
  --ui: #2a3f5f;
  --bg: #ece3cf; --card-bg: #f3ecdd; --sidebar-bg: #e3d8c0; --border: #d8ccb2;
  --text: #3a3025; --text-strong: #2a2118; --text-muted: #665846; --text-subtle: #6e604c;
  --sidebar-text: #594c39; --word-bg: #e3d8c0; --word-border: #c2b393; --code-bg: #e3d8c0;
  --surface-2: #e3d8c0; --row-alt: #f0e8d7; --panel-bg: #e6dcc6; --chip-bg: #e0d4ba;
  --accent: #a52238;
}
/* Blue-white: cool white with blue ink. The auto theme on a light system uses
   it (A/B "look", launched 2026-11-18), and it can be chosen as a tone. Paper
   stays available as 纸张. */
html.tone-blue {
  --bg: #fff; --card-bg: #fff; --surface-2: #eaf2fe; --word-bg: #f1f6fd; --code-bg: #f1f6fd; --row-alt: #f6f9fe; --panel-bg: #f1f6fd; --chip-bg: #eef4fd;
  --border: #dfe7f3; --word-border: #cfdbee; --text: #16203a; --text-strong: #16203a; --text-muted: #55607a; --text-subtle: #7a849b; --ruby-color: #55607a;
  --ui: #2463d6; --ui-on: #fff; --ui-soft: #e6effd; --link: #1f5bc8; --sidebar-bg: #eaf2fe; --sidebar-text: #55607a; --sidebar-heading: #16203a; --sidebar-border: #dfe7f3; --sidebar-hover-bg: #e2ecfc; --sidebar-hover-text: #16203a; --selection-bg: #cfe1ff; --selection-fg: #16203a;
}
@media (prefers-color-scheme: light) {
  html:not(.theme-dark):not(.theme-light) {
    --bg: #fff; --card-bg: #fff; --surface-2: #eaf2fe; --word-bg: #f1f6fd; --code-bg: #f1f6fd; --row-alt: #f6f9fe; --panel-bg: #f1f6fd; --chip-bg: #eef4fd;
    --border: #dfe7f3; --word-border: #cfdbee; --text: #16203a; --text-strong: #16203a; --text-muted: #55607a; --text-subtle: #7a849b; --ruby-color: #55607a;
    --ui: #2463d6; --ui-on: #fff; --ui-soft: #e6effd; --link: #1f5bc8; --sidebar-bg: #eaf2fe; --sidebar-text: #55607a; --sidebar-heading: #16203a; --sidebar-border: #dfe7f3; --sidebar-hover-bg: #e2ecfc; --sidebar-hover-text: #16203a; --selection-bg: #cfe1ff; --selection-fg: #16203a;
  }
  html:not(.theme-dark):not(.theme-light) .td-card { background: #f1f6fd; border-color: transparent; }
}
html.tone-blue .td-card { background: #f1f6fd; border-color: transparent; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html { font-size: 19px; }
body {
  font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", "PingFang SC", sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.9;
}

/* Breadcrumb current page: keep it short per Arco's guidance — truncate long
   lesson titles with an ellipsis; the full title shows in the title tooltip. */
.breadcrumb-current {
  display: inline-block; max-width: 34ch;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  vertical-align: bottom;
}
@media (max-width: 768px) { .breadcrumb-current { max-width: 16ch; } }

/* Visible keyboard-focus ring for all interactive controls (complete states,
   accessibility). Mouse clicks don't trigger :focus-visible, so this only
   shows for keyboard users. */
a:focus-visible, button:focus-visible,
input:focus-visible, summary:focus-visible {
  outline: 2px solid var(--ui);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

/* Sidebar */
#sidebar {
  position: fixed; top: 0; left: 0; bottom: 0;
  width: var(--sidebar-w);
  background: var(--sidebar-bg);
  color: var(--sidebar-text);
  overflow: hidden;
  display: flex; flex-direction: column;
  z-index: 100;
  transition: width var(--transition-slow);
}
.nav-tools {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 201;
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-shrink: 0;
  height: calc(var(--mbar-h, 48px) + var(--sat));
  padding: calc(4px + var(--sat)) 4px 4px calc(4px + var(--sal));
  width: var(--sidebar-w);
  box-sizing: border-box;
  transition: width var(--transition-slow);
}
#sidebar:not(.collapsed) .nav-tools {
  background: var(--sidebar-bg);
}
#sidebar.collapsed .nav-tools {
  width: calc(48px + var(--sal));
}
.nav-tool-extra {
  overflow: hidden;
  max-width: 40px;
  opacity: 1;
  transition: max-width var(--transition-slow), opacity var(--transition-slow);
}
#sidebar.collapsed .nav-tool-extra {
  max-width: 0;
  opacity: 0;
  pointer-events: none;
}
#menu-toggle {
  background: var(--sidebar-bg);
  box-shadow: var(--shadow-md);
}
#sidebar:not(.collapsed) #menu-toggle {
  background: transparent;
  box-shadow: none;
}
.nav-tool-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--sidebar-text);
  cursor: pointer;
  text-decoration: none;
  flex-shrink: 0;
  line-height: 0;
}
.nav-tool-btn svg {
  width: 20px;
  height: 20px;
}
.nav-tool-btn:hover,
.nav-tool-btn.active {
  color: var(--sidebar-hover-text);
  background: var(--sidebar-hover-bg);
}
body.settings-open #settings-btn {
  color: var(--ui);
  background: var(--ui-soft);
}
body.ai-open #ai-btn {
  color: var(--ui);
  background: var(--ui-soft);
  filter: drop-shadow(0 0 3px var(--ui));
}
/* Shown once ai-assistant.js has run on the page (it adds .has-ai). */
body:not(.has-ai) .nav-tool-ai {
  display: none;
}
#sidebar .nav-scroll {
  flex: 1; overflow-y: auto; overflow-x: hidden;
  padding: calc(var(--mbar-h, 48px) + var(--sat)) 0 var(--sab) var(--sal);
}
#sidebar.collapsed {
  width: 0;
  min-width: 0;
  overflow: hidden;
}
#sidebar.collapsed .nav-scroll {
  pointer-events: none;
}
/* The logo shares the top row with the sidebar button, so it stays in view while
   the list scrolls. Sidebar closed: it stands at the top of the page and goes away
   once the reader scrolls (text would run under it); phones have the top bar instead. */
.nav-header { font-size: 1.1rem; font-weight: 700; color: var(--sidebar-heading); margin-left: .25rem; white-space: nowrap; transition: opacity var(--transition); }
.nav-header a { display: flex; align-items: center; color: inherit; text-decoration: none; }
.nav-header .seal-mark { margin-right: .5rem; }
#sidebar:not(.collapsed) .nav-tools { border-bottom: 1px solid var(--sidebar-border); }
#sidebar.collapsed .nav-header { color: var(--text-strong); }
html.pg-scrolled #sidebar.collapsed .nav-header { opacity: 0; visibility: hidden; pointer-events: none; }
@media (max-width: 768px) {
  #sidebar.collapsed .nav-header { display: none; }
}
/* Accordion level header (a <button> spanning the row) */
.nav-group {
  display: flex; align-items: center; justify-content: space-between; gap: .5rem;
  width: 100%; box-sizing: border-box;
  background: none; border: none; text-align: left; cursor: pointer;
  font-family: inherit;
  font-size: .75rem; text-transform: uppercase; letter-spacing: .08em;
  color: var(--sidebar-heading); padding: .8rem 1.2rem .4rem;
  font-weight: 700; white-space: nowrap;
}
.nav-group:hover { color: var(--ui); }
.nav-caret { font-size: .65rem; opacity: .75; transition: transform var(--transition); }
.nav-group-wrap.expanded .nav-caret { transform: rotate(90deg); }
.nav-group-items { display: none; }
.nav-group-wrap.expanded .nav-group-items { display: block; }
/* Overview entries: italic in English only — CJK fonts have no italic, the browser just slants them */
.nav-overview .lang-en { font-style: italic; }
.nav-overview.active .lang-en, .nav-overview:hover .lang-en { font-style: normal; }
.nav-item {
  display: block; padding: .3rem 1rem;
  color: var(--sidebar-text); text-decoration: none;
  font-size: .75rem; border-left: 3px solid transparent;
  transition: all var(--transition);
  line-height: 1.4;
}
.nav-item:hover { color: var(--sidebar-hover-text); background: var(--sidebar-hover-bg); }
.nav-item:has(.nav-num) { display: flex; gap: .55rem; }
/* an English name with kana in it: break at the spaces, inside the kana only when a word alone is too long */
.nav-title .lang-en { word-break: keep-all; overflow-wrap: anywhere; }
.nav-num { flex: none; width: 1.3rem; text-align: right; font-variant-numeric: tabular-nums; }
.nav-item.active {
  color: var(--sidebar-hover-text); background: var(--ui-soft);
  border-left-color: var(--ui);
}
/* The current lesson's grammar points, under its sidebar entry. */
#sidebar .nav-sub { list-style: none; margin: .1rem 0 .45rem; padding: 0 0 0 .75rem; border-left: 0; }
/* A point's row is its number and its pattern, on two lines when long; the bracketed gloss stays in the tooltip (cut to "（" it said nothing, and the heading beside the list has it). */
#sidebar .nav-sub a { display: flex; gap: .4rem; align-items: baseline; padding: .22rem .35rem .22rem .5rem; font-size: .78rem; line-height: 1.35; color: var(--sidebar-text); text-decoration: none; border-left: 2px solid var(--sidebar-border, var(--border)); }
#sidebar .nav-sub a:hover { color: var(--sidebar-hover-text); background: var(--sidebar-hover-bg); }
/* the point being read is heavier by a stroke, not by weight: bold is wider, and a row that wrapped only while current made the list jump */
#sidebar .nav-sub a.on { color: var(--sidebar-heading); border-left-color: var(--ui); background: var(--ui-soft); -webkit-text-stroke: .5px currentColor; }
#sidebar .nav-sub .ns-n { flex: none; min-width: .8rem; text-align: right; opacity: .7; font-variant-numeric: tabular-nums; }
#sidebar .nav-sub .ns-p { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
#sidebar .nav-sub .ns-g { display: none; }
#sidebar.collapsed .nav-sub { display: none; }
/* Home table: a column's name leads to that kind's page for all levels. */
.practice-index thead a { color: inherit; text-decoration: none; }
.practice-index thead a:hover { color: var(--ui); text-decoration: underline; }
/* Sidebar: continue row, the reader's lists, the level buttons and the chosen
   level's list, then 更多. */
#sidebar .nav-group { font-size: .8rem; letter-spacing: .02em; text-transform: none; padding: .55rem 1.2rem .35rem; }
#sidebar .nav-group-wrap + .nav-group-wrap { border-top: 1px solid var(--sidebar-border, var(--border)); }
#sidebar .sb-lvl { margin: .7rem .8rem .5rem; border-radius: var(--radius-lg); background: var(--card-bg); box-shadow: 0 0 0 1px var(--sidebar-border, var(--border)); }
#sidebar .sb-lvb { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: .55rem .8rem; border: 0; border-radius: inherit; background: none; color: var(--sidebar-heading); font: inherit; text-align: left; cursor: pointer; }
#sidebar .sb-lvb small { display: block; font-size: .7rem; line-height: 1.4; color: var(--sidebar-text); }
#sidebar .sb-lvb b { font-size: 1.02rem; line-height: 1.4; }
#sidebar .sb-lvb .nav-caret { font-size: .8rem; color: var(--sidebar-text); }
#sidebar .sb-lvb[aria-expanded="true"] .nav-caret { transform: rotate(180deg); }
#sidebar .sb-tabs { padding: 0 .4rem .4rem; }
#sidebar .sb-tabs button { display: block; width: 100%; padding: .42rem .5rem; border: 0; border-radius: var(--radius-sm); background: none; color: var(--sidebar-text); font: inherit; font-size: .84rem; text-align: left; cursor: pointer; }
#sidebar .sb-tabs button:hover { background: var(--sidebar-hover-bg); color: var(--sidebar-heading); }
#sidebar .sb-tabs [aria-pressed="true"] { color: var(--ui); background: var(--ui-soft); }
#sidebar .sb-h { display: flex; align-items: center; gap: .6rem; width: 100%; box-sizing: border-box; margin: 0; padding: .55rem 1.2rem .25rem; border: 0; background: none; color: var(--sidebar-heading); font: inherit; font-size: .88rem; font-weight: 700; line-height: 1.4; text-align: left; text-decoration: none; white-space: nowrap; }
#sidebar .sb-ic { flex: none; width: 17px; height: 17px; opacity: .85; }
#sidebar a.sb-h, #sidebar button.sb-h { width: auto; min-width: calc(100% - 1.6rem); margin: .1rem .8rem; padding: .45rem .4rem; border-radius: var(--radius); cursor: pointer; }
#sidebar a.sb-h:hover, #sidebar button.sb-h:hover { background: var(--sidebar-hover-bg); }
#sidebar a.sb-h.on { background: var(--ui); color: var(--ui-on); }
#sidebar .sb-tb .nav-caret { margin-left: auto; }
#sidebar .sb-tb[aria-expanded="true"] .nav-caret { transform: rotate(90deg); }
#sidebar .sb-panel + .sb-h, #sidebar .sb-panel ~ .sb-h { margin-top: .15rem; }
#sidebar #sb-tools, #sidebar .sb-tb[aria-expanded="false"] { margin-bottom: 1rem; }
#sidebar .sb-m { display: flex; flex-wrap: wrap; align-items: baseline; padding: 0 0 0 2.75rem; color: var(--sidebar-text); font-size: .84rem; white-space: nowrap; }
#sidebar .sb-m i { margin: 0; font-style: normal; opacity: .5; }
#sidebar .sb-m .sb-k { padding: .3rem .25rem; border-radius: var(--radius-sm); }
body.lang-en #sidebar .sb-m .sb-k { font-size: .78rem; padding: .3rem .14rem; }
#sidebar .sb-m .sb-k:first-child { margin-left: -.25rem; }
#sidebar .sb-m .sb-k.on { box-shadow: none; }
#sidebar .sb-panel { display: none; }
#sidebar .sb-panel.on { display: block; }
#sidebar .sb-k { display: block; padding: .3rem 1.2rem .3rem 2.75rem; font-size: .84rem; line-height: 1.4; color: var(--sidebar-text); text-decoration: none; }
#sidebar .sb-k:hover { color: var(--sidebar-hover-text); background: var(--sidebar-hover-bg); }
#sidebar .sb-k.on { font-weight: 600; color: var(--ui); background: var(--ui-soft); box-shadow: inset 3px 0 0 var(--ui); }
#sidebar .sb-tag { margin-left: .5rem; padding: .1rem .4rem; border: 1px solid var(--ui); border-radius: 999px; color: var(--ui); font-size: .64rem; font-style: normal; font-weight: 600; vertical-align: .08em; white-space: nowrap; }
#sidebar .sb-panel .nav-group-wrap { display: none; }
#sidebar .sb-panel .nav-group-wrap.here { display: block; margin: 0 0 .4rem; }
#sidebar .sb-panel .here:not(.expanded) .nav-group-items { display: block; }
#sidebar .sb-panel .here:not(.expanded) .nav-group-items > :not(.active):not(.nav-sub) { display: none; }
#sidebar .sb-k.in { color: var(--ui); }
#sidebar .sb-panel .nav-group { padding: .3rem 1.2rem .3rem 2.75rem; font-size: .8rem; font-weight: 400; color: var(--sidebar-text); }
#sidebar .sb-link { display: block; padding: .3rem 1.2rem .3rem 2.75rem; font-size: .84rem; line-height: 1.4; color: var(--sidebar-text); text-decoration: none; }
#sidebar .sb-link:hover, #sidebar .sb-link.active { color: var(--ui); }
#sidebar .sb-grp { margin: .5rem 1rem .1rem 1.2rem; padding-top: .45rem; border-top: 1px dashed var(--sidebar-border, var(--border)); font-size: .7rem; font-weight: 600; line-height: 1.35; color: var(--sidebar-heading); opacity: .85; }
#sidebar .nav-group-items > .sb-grp:first-child { margin-top: .15rem; padding-top: .1rem; border-top: 0; }
#sidebar .nav-group-items .nav-item { padding-top: .22rem; padding-bottom: .22rem; }
/* On a lesson page the lessons hang under 语法课程 (the owner, 12-18: the lesson sat left of its parent): one rail at
   that row's text edge and everything further in; the lesson being read is the bold one, marked on the rail, its grammar
   points one more step in. */
#sidebar .sb-panel .nav-group-wrap.here { margin: .1rem 0 .55rem 2.75rem; border-left: 1px solid var(--sidebar-border, var(--border)); }
#sidebar .sb-panel .here .nav-group { padding: .15rem .8rem .2rem .6rem; font-size: .72rem; opacity: .85; outline-offset: -2px; }
#sidebar .sb-panel .here .nav-item { margin-left: -1px; padding-left: .55rem; padding-right: .5rem; border-left-width: 2px; font-size: .8rem; }
#sidebar .sb-panel .here .nav-item:has(.nav-num) { gap: .4rem; }
#sidebar .sb-panel .here .nav-num { width: auto; min-width: 1.15rem; }
#sidebar .sb-panel .here .nav-item.active { background: none; color: var(--sidebar-heading); font-weight: 700; }
#sidebar .sb-panel .here .sb-grp { margin: .5rem .6rem .1rem; }

/* Main */
#content {
  margin-left: var(--sidebar-w);
  margin-right: 220px;
  padding: 2rem max(3rem, var(--sar)) 4rem max(3rem, var(--sal));
  max-width: 1050px;
  transition: margin-left var(--transition-slow);
}
body.sidebar-collapsed #content {
  margin-left: 0;
  padding-top: calc(3.5rem + var(--sat));
}
.lesson { display: none; content-visibility: auto; contain-intrinsic-size: 0 500px; }
.lesson.active { display: block; content-visibility: visible; }

/* Bilingual toggle */
:not(body).lang-en { display: none; }
body.lang-en .lang-zh { display: none; }
body.lang-en span.lang-en { display: inline; }
body.lang-en div.lang-en { display: block; }

/* Typography */
h1 { font-size: var(--text-2xl); line-height: 1.35; margin: 0 0 1.1rem; color: var(--text-strong); }
/* Prose keeps to about 42 characters a line; tables and diagrams may run the full column. */
.lesson > p, .lesson > ul, .lesson > ol, .lesson > blockquote, .lesson > h2, .lesson > h3, .lesson > h4 { max-width: 42em; }
h2 { font-size: var(--text-xl); margin: 2.2rem 0 .9rem; color: var(--text-strong); }
/* Arriving from a practice question's 📖 link: the grammar point clears the
   phone top bar and flashes once so the eye finds it. */
h2[id], h3[id] { scroll-margin-top: 4.5rem; }
h2:target { animation: target-flash 2.4s ease-out; border-radius: 4px; }
@keyframes target-flash { 0%, 30% { background: color-mix(in srgb, var(--ui) 18%, transparent); } 100% { background: transparent; } }
@media (prefers-reduced-motion: reduce) { h2:target { animation: none; background: color-mix(in srgb, var(--ui) 12%, transparent); } }
h3 { font-size: var(--text-lg); margin: 1.6rem 0 .6rem; }
h4 { font-size: var(--text-md); margin: 1.3rem 0 .5rem; }
p { margin: .6rem 0; }
ul, ol { margin: .5rem 0 .5rem 1.5rem; }
li { margin: .2rem 0; }
hr { border: none; border-top: 1px solid var(--border); margin: 1.5rem 0; }
/* A note in the margin: quiet, so the red in the examples around it keeps its meaning */
blockquote {
  border-left: 3px solid var(--word-border);
  background: var(--card-bg);
  padding: .6rem 1rem; margin: .8rem 0;
  font-size: .95rem;
}

/* Ruby / Furigana */
ruby { ruby-align: center; }
rt {
  font-size: .6em; color: var(--ruby-color);
  font-weight: 400;
  /* Furigana is decoration, not content: keep it out of text selection so
     highlighting a sentence paints one clean bar instead of a row of detached
     boxes floating above the kanji. Copied text stays reading-free too. */
  -webkit-user-select: none; user-select: none;
}
rp { -webkit-user-select: none; user-select: none; }
/* Chrome paints a selected ruby base as tall as base + annotation, but plain
   text only as tall as the line box, so the bar stepped up over every kanji.
   Give furigana lines enough line-height for the annotation to fit inside the
   line box; then both rects share one top edge. rt line-height: 1 keeps the
   annotation box tight so 2.2 is enough. */
li[data-ja], p[data-ja], td[data-ja], th[data-ja], blockquote[data-ja], dt[data-ja], dd[data-ja], summary[data-ja] { line-height: 2.2; }
rt { line-height: 1; }
/* Model sentences are set in Mincho, like a textbook's example lines, so the
   Japanese being studied reads apart from the explanation around it. System
   fonts only (Mac/iOS, Windows, Android/Linux): nothing to download. */
li[data-ex] {
  font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", "Noto Serif CJK JP", "Source Han Serif JP", serif;
  font-size: 1.05em;
}
li[data-ex] strong { color: var(--accent); }
li[data-ex] button { font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", "PingFang SC", sans-serif; }
li .ex-tr {
  display: block; line-height: 1.6; margin: -.15rem 0 .55rem;
  font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", "PingFang SC", sans-serif;
  font-size: .78em; color: var(--text-muted);
}
li .ex-tr .ex-p { display: none; }
/* Opaque selection colour: Chrome's translucent default double-paints where
   the ruby rect and its neighbour overlap, leaving a bright 1px seam. */
::selection { background: var(--selection-bg); color: var(--selection-fg); }
body.hide-ruby rt { visibility: hidden; }
body.hide-ruby ruby:hover rt { visibility: visible; }

/* Tables */
table {
  border-collapse: collapse; width: 100%;
  margin: .8rem 0; font-size: .9rem;
}
th, td {
  border: 1px solid var(--border);
  padding: .4rem .7rem; text-align: left;
}
th { background: var(--surface-2); font-weight: 600; font-size: .85rem; }
tr:nth-child(even) { background: var(--row-alt); }
/* Plain links in page content: the theme's link colour, not browser blue. */
:where(#content a:not([class])) { color: var(--link); text-underline-offset: 2px; }
/* Long URLs / inline code break instead of widening the page on phones. */
#content { overflow-wrap: break-word; }
.table-scroll { overflow-x: auto; margin: .8rem 0; }
.table-scroll > table { margin: 0; }
/* Phones: tighter cells, but never narrower than a two-character word, so
   知る / 进入 / 动词 don't break one character per line. */
@media (max-width: 640px) {
  th, td { padding: .4rem .45rem; min-width: 2.9em; }
}

/* Word table highlight */
table.word-table th { background: var(--word-bg); }
table.word-table td { padding-top: .3rem; padding-bottom: .3rem; vertical-align: top; }
table.word-table td:first-child { font-size: 1.1rem; font-weight: 500; white-space: nowrap; }
table.word-table td:nth-child(2) { color: var(--text-muted); }
table.word-table .pos { font-size: .75em; color: var(--text-muted); border: 1px solid currentColor; border-radius: 3px; padding: 0 .3em; white-space: nowrap; }
table.word-table .gloss-note { display: block; font-size: .85em; color: var(--text-muted); margin-top: .15em; }
table.word-table .collocs { display: block; margin-top: .25em; }
table.word-table .colloc { display: block; font-size: .85em; color: var(--text-muted); line-height: 1.7; }
table.word-table .colloc-ja { font-size: 1.1em; color: var(--text); margin-right: .2em; }

/* Checklist */
.checklist-progress {
  background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-lg);
  padding: .8rem 1.2rem; margin: 1rem 0 1.5rem; display: flex; align-items: center; gap: 1rem;
  font-size: .85rem; color: var(--text-muted);
}
.checklist-progress .progress-label { white-space: nowrap; }
.checklist-progress .progress-bar {
  flex: 1; height: 6px; background: var(--border); border-radius: var(--radius-sm); overflow: hidden;
}
.checklist-progress .progress-fill {
  height: 100%; background: var(--ui); border-radius: var(--radius-sm); transition: width .3s;
}
.checklist-progress .progress-text { white-space: nowrap; font-weight: 500; min-width: 80px; text-align: right; }
ul:has(input[type="checkbox"]) {
  list-style: none; padding-left: 0;
}
ul:has(input[type="checkbox"]) li {
  padding: .4rem .6rem; border-radius: var(--radius); margin: .2rem 0;
  transition: background .2s;
}
ul:has(input[type="checkbox"]) li > label { display: block; cursor: pointer; }
ul:has(input[type="checkbox"]) li:hover { background: var(--surface-2); }
ul:has(input[type="checkbox"]) li.checked {
  text-decoration: line-through; color: var(--text-subtle);
}
ul:has(input[type="checkbox"]) li.checked input[type="checkbox"] { accent-color: var(--ui); }
input[type="checkbox"] {
  width: 1.1em; height: 1.1em; margin-right: .5em; cursor: pointer;
  vertical-align: middle; accent-color: var(--ui);
}

/* Code */
pre {
  background: var(--code-bg); padding: 1rem; border-radius: var(--radius);
  overflow-x: auto; margin: .8rem 0; font-size: .85rem;
  line-height: 1.6;
}
code {
  font-family: "JetBrains Mono", "Fira Code", "SF Mono", monospace;
  background: var(--code-bg); padding: .1rem .3rem; border-radius: var(--radius-sm);
  font-size: .88em;
}
pre code { background: none; padding: 0; }
.next-step { margin: 2rem 0 1.5rem; padding: 1rem 1.1rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); }
.next-step .ns-h { margin: 0 0 .6rem; font-size: .85rem; color: var(--text-muted); }
.next-step .ns-a { display: block; padding: .7rem .9rem; margin-top: .5rem; border: 1px solid var(--border); border-radius: 10px; text-decoration: none; color: var(--text-strong); }
.next-step .ns-a:hover { border-color: var(--ui); background: var(--ui-soft); }
.next-step .ns-a b { display: block; font-size: 1.02rem; }
.next-step .ns-a span { display: block; font-size: .85rem; color: var(--text-muted); margin-top: .15rem; }
/* The speaking prompts page: level buttons, one way to practise open at a time. */
.pp-lv { display: flex; align-items: center; flex-wrap: wrap; gap: .4rem; margin: .2rem 0 1rem; }
.pp-lv[hidden] { display: none; }
.pp-lv span { margin-right: .3rem; font-size: .9rem; color: var(--text-muted); }
.pp-lv button { min-width: 3rem; padding: .4rem .6rem; border: 1px solid var(--border); border-radius: var(--radius-sm); background: none; color: var(--text); font: 700 .88rem/1.2 system-ui, sans-serif; cursor: pointer; }
.pp-lv button:hover { border-color: var(--ui); }
@media (max-width: 480px) { .pp-lv span { flex-basis: 100%; } .pp-lv button { flex: 1; min-width: 0; } }
.pp-lv [aria-pressed="true"] { background: var(--ui); border-color: var(--ui); color: var(--ui-on); }
.lesson details.pp { margin: 0 0 .5rem; padding: 0; border: 1px solid var(--border); border-radius: var(--radius); background: none; box-shadow: none; }
.lesson details.pp > summary { display: flex; flex-wrap: wrap; align-items: baseline; gap: .1rem .7rem; padding: .7rem 1rem; cursor: pointer; list-style: none; font-weight: 400; }
.lesson details.pp > summary::-webkit-details-marker { display: none; }
.lesson details.pp > summary::before { content: none; }
.lesson details.pp > summary b { color: var(--text-strong); }
.lesson details.pp > summary span { font-size: .88rem; color: var(--text-muted); }
.lesson details.pp[open] > summary { color: var(--ui); }
.lesson details.pp[open] > summary b { color: var(--ui); }
.lesson details.pp > :not(summary) { margin-left: 1rem; margin-right: 1rem; }
.lesson .pp pre.prompt, .lesson .pp pre.prompt code, .lesson .pp pre.prompt code span { font-family: inherit; }
.pp pre.prompt { margin-top: 0; padding-top: 1rem; }
.lesson details.pp:not(.pp-more) > summary { position: relative; flex-direction: column; padding-right: 6.5rem; }
.pp .prompt-copy { top: 50%; right: .9rem; transform: translateY(-50%); padding: .35rem 1.1rem; background: var(--ui); border-color: var(--ui); color: var(--ui-on); font-weight: 700; }
.pp-lvl, .pp-slot { color: var(--ui); font-weight: 600; }
pre.prompt { position: relative; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .92rem; line-height: 1.75; padding-top: 2.3rem; }
pre.prompt code { font-family: inherit; font-size: inherit; white-space: inherit; }
.about-content pre.prompt, .about-content pre.prompt code { font-family: inherit; }
.about-content pre.prompt code { padding: 0; background: none; }
.prompt-copy { position: absolute; top: .45rem; right: .5rem; font: inherit; font-size: .8rem; line-height: 1.4; padding: .15rem .7rem; border-radius: 12px; border: 1px solid var(--border, #ccc); background: var(--card-bg, transparent); color: var(--ui); cursor: pointer; }
.prompt-copy:hover { border-color: var(--ui); }

/* SEO lead paragraph (keyword-rich summary after h1) */
.seo-lead { font-size: 1rem; color: var(--text-muted); margin: 0 0 1.6rem; line-height: 1.75; max-width: 42em; }
.exam-seen { font-size: .88rem; color: var(--text-muted); margin: -.3rem 0 .9rem; }
.gp-acts { display: flex; flex-wrap: wrap; gap: .45rem .5rem; margin: -.3rem 0 .8rem; }
.gp-acts .gotit { margin: 0; }
.gp-acts + .exam-seen { margin-top: -.2rem; }
.exam-seen a { white-space: nowrap; }
/* The end of a grammar point: its questions, then the note (a full row once there is one or the box is open) */
.gp-end { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem 1.1rem; margin: 1.4rem 0 .6rem; }
.gp-end .quiz-link { margin: 0; }
.gp-end .jp-nt.jp-nt-lesson { margin: 0; padding: 0; border: 0; flex: 0 1 auto; min-width: 0; }
.gp-end .jp-nt.jp-nt-lesson:is(:has(.nt-bar:not(.nt-empty)), :has(.nt-slot > *)) { flex: 1 0 100%; }
/* The end of a lesson (lessonEnd): three parts, told apart by a rule and space rather than boxes */
.ls-end { margin-top: 3rem; }
.ls-end > section { padding: 1.7rem 0 .4rem; margin: 0 0 1.4rem; border-top: 1px solid var(--border); }
.ls-end h2 { margin: 0 0 1rem; padding: 0; border: 0; font-size: 1.25rem; color: var(--text-strong, var(--text)); }
.ls-end h3 { margin: 0; padding: 0; border: 0; font-size: 1rem; font-weight: 600; color: var(--text-strong, var(--text)); }
.le-quiz { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .9rem 1.5rem; padding: 1.15rem 1.25rem; border-radius: var(--radius-lg); background: var(--ui-soft); }
.le-quiz h3 { font-size: 1.1rem; }
.le-quiz p { margin: .25rem 0 0; color: var(--text-muted); font-size: .92rem; }
.le-btn { padding: .6rem 1.4rem; border-radius: 999px; background: var(--ui); color: var(--ui-on); font-weight: 700; text-decoration: none; text-align: center; }
.le-btn:hover { filter: brightness(1.1); }
.le-ic { flex: none; width: 1.2rem; height: 1.2rem; color: var(--ui); }
.le-row, .le-fold > summary { display: flex; align-items: center; gap: .3rem .8rem; padding: .95rem .2rem; margin: 0; border: 0; background: none; color: var(--text); font-weight: 400; text-decoration: none; cursor: pointer; list-style: none; }
.le-quiz + .le-row { margin-top: .5rem; }
.le-row-t { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: .1rem .8rem; }
.le-row-t b { font-weight: 600; color: var(--text-strong, var(--text)); }
.le-row small { color: var(--text-muted); font-size: .88rem; }
.le-go, .le-fold > summary::after { content: ""; position: static; flex: none; width: .45rem; height: .45rem; margin: 0 .4rem 0 auto; border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); transform: rotate(-45deg); transition: transform .15s; }
.le-fold > summary::after { transform: translateY(-.12rem) rotate(45deg); }
.le-fold[open] > summary::after { transform: translateY(.12rem) rotate(-135deg); }
.le-fold > summary::-webkit-details-marker { display: none; }
.le-row:hover b, .ls-end summary:hover h3, .ls-end .le-fold > summary:hover { color: var(--ui); }
.ls-end .le-fold { margin: 0; padding: 0; border: 0; border-radius: 0; background: none; box-shadow: none; }
.ls-end .le-fold + .le-fold { border-top: 1px solid var(--border); }
.le-fold > summary > span { color: var(--text-muted); font-size: .88rem; }
a.le-next { display: block; max-width: none; text-align: left; margin: 0; padding: 1.05rem 1.25rem; border: 1px solid var(--border); border-radius: var(--radius-lg); color: var(--text); text-decoration: none; overflow-wrap: anywhere; }
.le-next:hover { border-color: var(--ui); }
.le-nx { display: flex; flex-direction: column; gap: .3rem; }
.le-next small { color: var(--text-muted); font-size: .86rem; }
.le-next b { font-size: 1.12rem; line-height: 1.5; color: var(--text-strong, var(--text)); }
.le-pts { color: var(--text-muted); font-size: .95rem; line-height: 1.6; }
.le-go-t { margin-top: .25rem; color: var(--link); font-weight: 600; font-size: .95rem; }
.le-noq .le-next { background: var(--ui-soft); border-color: transparent; }
.le-back { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1.5rem; margin: .9rem .2rem 0; font-size: .92rem; }
.le-back a { padding: .3rem 0; color: var(--link); text-decoration: none; }
.le-back a:hover { text-decoration: underline; }
.le-back .pn-prev { flex: 0 1 auto; min-width: 0; }
.le-rel, .le-mat { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr)); gap: 0 1.6rem; list-style: none; margin: 0 .2rem 1rem; padding: 0; }
.ls-end .le-rel li, .ls-end .le-mat li { margin: 0; padding: 0; }
.ls-end .le-rel .cross-link { display: flex; align-items: baseline; gap: .5rem; margin: 0; padding: .5rem 0; border: 0; border-radius: 0; background: none; font-size: .92rem; white-space: normal; }
.ls-end .le-rel .cross-link-level { margin-left: auto; }
.ls-end .le-rel .cross-link-desc::before { content: none; }
.le-mat a { display: block; padding: .5rem 0; color: var(--link); text-decoration: none; font-size: .95rem; }
.le-mat a:hover { text-decoration: underline; }
.ds-latest.ds-line { margin: 1.6rem 0; padding: 1rem 0 0; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: none; }
.ds-line .ds-more { color: var(--link); text-decoration: none; }
.ds-line .ds-more:hover { text-decoration: underline; }
.ds-line .le-fold { margin: 0; padding: 0; border: 0; background: none; box-shadow: none; }
.ds-line .le-fold > summary { display: inline-flex; padding: .5rem 0; color: var(--text-muted); font-size: .88rem; }
@media (max-width: 600px) {
  .le-quiz { padding: 1rem; } .le-btn { flex: 1 0 100%; box-sizing: border-box; padding: .75rem 1rem; }
}
@media print { .ls-end, .gp-end, .gp-acts { display: none; } }
/* An example's two buttons: one height, line icons, a clear pressed state */
.lesson .speak-btn, .lesson .ai-ex-btn { height: 1.7rem; box-sizing: border-box; vertical-align: middle; opacity: 1; color: var(--text-muted); }
.lesson .speak-btn { display: inline-flex; align-items: center; justify-content: center; width: 1.7rem; font-size: 0; }
.lesson .speak-btn::before { content: ""; width: .95rem; height: .95rem; background: currentColor; -webkit-mask: var(--spk) center / contain no-repeat; mask: var(--spk) center / contain no-repeat; --spk: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M11 5 6 9H2v6h4l5 4V5z'/%3E%3Cpath d='M15.5 8.5a5 5 0 0 1 0 7'/%3E%3C/svg%3E"); }
.lesson .ai-ex-btn { font-size: .78rem; padding: 0 .65rem; }
.lesson .speak-btn:hover, .lesson .speak-btn.playing { color: var(--ui); border-color: var(--ui); }
.lesson .speak-btn.playing, .lesson .speak-btn:active, .lesson .ai-ex-btn:active { background: var(--ui-soft); color: var(--ui); border-color: var(--ui); }
.gotit { font: inherit; font-size: .8rem; line-height: 1.4; padding: .1rem .6rem .1rem .45rem; margin-right: .5rem; border-radius: 12px; border: 1px solid var(--border, #ccc); background: transparent; color: var(--ui); cursor: pointer; white-space: nowrap; vertical-align: baseline; }
.gotit::before { content: "○ "; }
.gotit-add::before { content: none; }
.gotit-share::before { content: none; }
.gotit-add[aria-pressed="true"]::before { content: "✓ "; }
.gotit[aria-pressed="true"] { background: var(--ui); color: var(--ui-on); border-color: var(--ui); }
.gotit[aria-pressed="true"]::before { content: "✓ "; }
td .gotit { margin: 0; padding: .1rem .45rem; }
td .gotit::before { content: "○"; }
td .gotit[aria-pressed="true"]::before { content: "✓"; }
/* Touch: a finger's height to hit, same look (side by side in a row, so mostly up/down) */
@media (pointer: coarse) {
  .gotit { position: relative; }
  .gotit::after { content: ""; position: absolute; inset: -7px -3px; }
}
tr.gotit-on td { opacity: .55; }
html.gotit-hiding tr.gotit-on { display: none; }
#gotit-sum { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; margin: .8rem 0 1.2rem; padding: .55rem .8rem; border-radius: 10px; background: var(--chip-bg); font-size: .92rem; }
.gotit-hide { font: inherit; font-size: .85rem; padding: .2rem .7rem; border-radius: 14px; border: 1px solid var(--border, #ccc); background: transparent; color: var(--ui); cursor: pointer; }
.gotit-hide[aria-pressed="true"] { background: var(--ui); color: var(--ui-on); border-color: var(--ui); }
.seo-lead strong { color: var(--text-strong); font-weight: 600; }

.lesson-share { font: inherit; font-size: .8rem; margin-left: .6rem; padding: .1rem .6rem; border-radius: 12px; border: 1px solid var(--border, #ccc); background: transparent; color: var(--ui); cursor: pointer; }
.lesson-share:hover, .gotit-share:hover { background: var(--ui-soft); }
/* Lesson meta line (last-updated, reading time) — sits between h1 and seo-lead */
.lesson-meta {
  font-size: .82rem; color: var(--text-muted);
  margin: -.6rem 0 1.2rem;
}
.lesson-meta time { color: var(--text-muted); }
.lesson-meta .by { white-space: nowrap; }
.lesson-meta a[rel="author"], .q-by a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
.lesson-meta a[rel="author"]:hover, .q-by a:hover { color: var(--ui); }

/* TTS speak button on example sentences */
.speak-btn {
  display: inline-block;
  background: none; border: 1px solid var(--border);
  border-radius: 50%; width: 1.6em; height: 1.6em;
  font-size: .75rem; line-height: 1.5em;
  cursor: pointer; margin-left: .4em;
  vertical-align: middle; padding: 0;
  opacity: .5; transition: opacity .2s, border-color .2s;
  -webkit-user-select: none; user-select: none;  /* keep 🔊 out of selections and copies */
}
.speak-btn:hover { opacity: 1; border-color: var(--ui); }
.speak-btn.playing { opacity: 1; border-color: var(--ui); }
/* Small to look at, a finger's height to hit (🔊 and 讲解 sit side by side, so only up/down) */
@media (pointer: coarse) {
  .speak-btn, .ai-ex-btn { position: relative; }
  .speak-btn::after, .ai-ex-btn::after { content: ""; position: absolute; inset: -9px -2px; }
}

/* Cross-links */
.related-grammar {
  background: var(--panel-bg); border: 1px solid var(--border); border-radius: var(--radius-lg);
  padding: .6rem 1rem; margin: 1.5rem 0; font-size: .85rem;
}
.related-label { font-weight: 600; color: var(--text-muted); margin-right: .5rem; }
.related-grammar details.related-more { display: block; margin: .4rem 0 0; padding: 0; border: 0; background: none; box-shadow: none; }
.related-grammar .related-more summary { cursor: pointer; color: var(--link); font-size: .95em; font-weight: 400; padding: .2rem 0; margin: 0; list-style: none; background: none; border: 0; }
.related-more summary::-webkit-details-marker { display: none; }
.related-more summary::after { content: " ›"; }
.related-more[open] summary::after { content: " ⌄"; }
.related-more[open] summary { margin-bottom: .3rem; }
.quiz-link { margin: 1.4rem 0 .4rem; }
.level-note { margin: .2rem 0 1rem; font-size: .9em; color: var(--text-muted); }
.nav-hub { margin: .2rem .6rem .6rem; font-weight: 600; }
/* The notice that our speaking practice is in development (speakDev()). */
.sp-soon { margin: 1rem 0 1.4rem; padding: .9rem 1.1rem; border-left: 3px solid var(--ui); border-radius: var(--radius-sm); background: var(--ui-soft); }
.sp-soon b { font-size: 1.05rem; color: var(--text-strong); }
.sp-soon p { margin: .4rem 0 0; font-size: .94rem; line-height: 1.7; }
/* A skill's pages (词汇, 语法): tabs under the breadcrumb. */
.sk-tabs { display: flex; width: fit-content; max-width: 100%; box-sizing: border-box; gap: 4px; margin: .4rem 0 1.5rem; padding: 4px; border: 1px solid var(--border); border-radius: 14px; background: var(--card-bg); overflow-x: auto; scrollbar-width: none; }
.sk-tabs::-webkit-scrollbar { display: none; }
.sk-tabs a { flex: none; padding: .5rem 1.35rem; border-radius: 10px; font-size: 1.02rem; font-weight: 600; line-height: 1.5; color: var(--ui); text-decoration: none; white-space: nowrap; }
.sk-tabs a:hover { background: var(--ui-soft); }
.sk-tabs + .prev-next-top { display: none; }
.sk-tabs a[aria-current] { background: var(--ui); color: var(--ui-on); }
@media (max-width: 768px) { .sk-tabs { width: auto; } .sk-tabs a { flex: 1 0 auto; text-align: center; padding: .5rem .55rem; font-size: .95rem; } }
/* 语法学习: one header, one column on its four pages (moduleHead()). */
body #content.gram { --col: 1000px; padding-left: max(1.5rem, var(--sal)); padding-right: max(1.5rem, var(--sar)); padding-top: 2rem; box-sizing: border-box; width: auto; /* 100% ran past the edge beside the open sidebar */ }
@media (min-width: 1500px) { body #content.gram { --col: 1120px; } }
html:has(#content.gram) { scrollbar-gutter: stable; }
#content.gram > .breadcrumb { margin: 0 0 .9rem; font-size: .85rem; line-height: 1.6; }
.gh { display: flex; align-items: baseline; justify-content: space-between; gap: .5rem 1rem; margin: 0 0 .5rem; }
#content .gh-t { margin: 0; font-size: 1.55rem; font-weight: 700; line-height: 1.4; color: var(--heading, var(--text)); }
.gh-q { flex: none; padding: .3rem 0; font-size: .95rem; font-weight: 600; color: var(--ui); text-decoration: none; white-space: nowrap; }
.gh-q:hover, .gh-back a:hover { text-decoration: underline; }
.sk-tabs.gh-tabs { width: auto; gap: 1.8rem; margin: 0 0 1.6rem; padding: 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: none; }
.sk-tabs.gh-tabs a { flex: none; padding: .55rem .1rem; border-radius: 0; border-bottom: 2px solid transparent; font-size: 1rem; font-weight: 500; color: var(--text-muted); }
.sk-tabs.gh-tabs a:hover { background: none; color: var(--ui); }
.sk-tabs.gh-tabs a[aria-current] { background: none; color: var(--ui); font-weight: 700; border-bottom-color: var(--ui); }
.sk-tabs.gh-tabs a:focus-visible { outline: 2px solid var(--ui); outline-offset: -2px; }
#content.gram h1 { font-size: 1.05rem; font-weight: 600; line-height: 1.5; margin: 0 0 .3rem; padding: 0; border: 0; color: var(--text); }
#content.gram h1.gh-t { margin: 0; font-size: 1.55rem; font-weight: 700; line-height: 1.4; color: var(--heading, var(--text)); }
.gh-dir { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem 1rem; margin: 0 0 1rem; }
.gh-dir-t { flex: 1 1 7rem; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .8rem; min-width: 0; }
#content .gh-dir h2 { margin: 0; padding: 0; border: 0; background: none; font-size: 1.15rem; line-height: 1.5; }
#content .gh-dir p { margin: 0; font-size: .88rem; color: var(--text-muted); }
.gh-listen { flex: none; display: inline-flex; align-items: center; gap: .4rem; padding: .35rem 0; color: var(--ui); font-size: .92rem; line-height: 1.5; text-decoration: none; white-space: nowrap; }
.gh-listen .le-ic { flex: none; width: 1.1em; height: 1.1em; }
.gh-listen:hover { text-decoration: underline; }
.gh-go { flex: none; padding: .35rem .95rem; border: 1px solid var(--ui); border-radius: 999px; color: var(--ui); font-size: .92rem; font-weight: 600; line-height: 1.5; text-decoration: none; white-space: nowrap; }
.gh-go:hover { background: var(--ui-soft); }
.gh-go[hidden] { display: none; }
#content.gram .gh-dir + .ov-group { margin-top: 0; }
#content.gram .gh-dir + .overview-grid { margin-top: 0; }
.gh-tabs.more-r { -webkit-mask-image: linear-gradient(to left, transparent, #000 2.6rem); mask-image: linear-gradient(to left, transparent, #000 2.6rem); }
.gh-tabs.more-l { -webkit-mask-image: linear-gradient(to right, transparent, #000 2.6rem); mask-image: linear-gradient(to right, transparent, #000 2.6rem); }
.gh-tabs.more-l.more-r { -webkit-mask-image: linear-gradient(to right, transparent, #000 2.6rem calc(100% - 2.6rem), transparent); mask-image: linear-gradient(to right, transparent, #000 2.6rem calc(100% - 2.6rem), transparent); }
.gl-more { margin: 2.6rem 0 1.5rem; }
#content .gl-more > h2 { margin: 0; padding: 0 0 .6rem; border: 0; border-bottom: 1px solid var(--border); background: none; font-size: 1.1rem; line-height: 1.5; }
/* 语法清单 (checklistPage(), site/grammar-list.js) */
.gx-vh { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.gx-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .3rem 1.2rem; margin: 0 0 .8rem; }
#content.gram .gx-head h1 { margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--heading, var(--text)); }
.gx-head small { margin-left: .4rem; font-size: .88rem; font-weight: 400; color: var(--text-muted); }
.checklist-progress.gx-prog { flex: none; gap: .5rem; margin: 0; padding: 0; border: 0; background: none; font-size: .88rem; }
.gx-prog .progress-text { min-width: 0; color: var(--text); font-variant-numeric: tabular-nums; }
.gx-prog .progress-bar { flex: none; width: 5.5rem; height: 4px; }
.gx-tools { margin: 0 0 .4rem; }
.gx-sb { position: relative; }
.gx-q { width: 100%; box-sizing: border-box; min-height: 2.5rem; padding: .45rem 2.6rem .45rem .9rem; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); color: var(--text); font: inherit; font-size: max(16px, .92rem); -webkit-appearance: none; appearance: none; }
.gx-q::-webkit-search-cancel-button { display: none; }
.gx-q:focus-visible { outline: 2px solid var(--ui); outline-offset: -1px; }
.gx-clr { position: absolute; right: .2rem; top: 0; bottom: 0; width: 2.3rem; border: 0; background: none; color: var(--text-muted); font-size: 1.25rem; line-height: 1; cursor: pointer; }
.gx-clr[hidden], .gx-none[hidden], .gx-none button[hidden], .gx-s[hidden], .gx-u[hidden], .gx-u li[hidden] { display: none !important; }
.gx-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1rem; margin: .7rem 0 0; }
.gx-fs { display: flex; gap: .15rem; }
.gx-fs button { padding: .3rem .75rem; border: 0; border-radius: 999px; background: none; color: var(--text-muted); font: inherit; font-size: .88rem; cursor: pointer; }
.gx-fs button:hover { color: var(--ui); }
.gx-fs button[aria-pressed="true"] { background: var(--ui-soft); color: var(--ui); font-weight: 600; }
.gx-ord { padding: .3rem .5rem; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--text); font: inherit; font-size: .88rem; cursor: pointer; }
#content .gx-s > h2 { margin: 0; padding: 0; border: 0; background: none; font-size: 1rem; line-height: 1.5; }
.gx-s > h2 button { display: flex; align-items: baseline; gap: .6rem; width: 100%; padding: 1.15rem .3rem .55rem; border: 0; border-bottom: 1px solid var(--border); background: none; color: var(--text-strong, var(--text)); font: inherit; font-weight: 700; text-align: left; cursor: pointer; }
.gx-s > h2 button::after { content: ""; align-self: center; flex: none; width: .42rem; height: .42rem; margin: .2rem .4rem 0 auto; border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); transform: rotate(-135deg); }
.gx-s > h2 button[aria-expanded="false"]::after { transform: translateY(-.2rem) rotate(45deg); }
.gx-s > h2 button:hover .gx-n { color: var(--ui); }
.gx-s > h2 button:focus-visible, .gx-fs button:focus-visible, .gx-ord:focus-visible { outline: 2px solid var(--ui); outline-offset: -2px; }
.gx-i { flex: none; color: var(--text-muted); font-size: .82rem; font-weight: 500; font-variant-numeric: tabular-nums; }
.gx-c { flex: none; color: var(--text-muted); font-size: .82rem; font-weight: 400; }
#content .gx-u { list-style: none; margin: 0; padding: 0; }
#content .gx-u li { display: grid; grid-template-columns: 2.4rem minmax(0, 5fr) minmax(0, 6fr) auto; align-items: baseline; gap: 0 .8rem; margin: 0; padding: .5rem .3rem .5rem 0; border-radius: 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent); line-height: 1.7; text-decoration: none; color: var(--text); }
#content .gx-u li > .gx-cb { position: relative; display: flex; align-self: stretch; align-items: center; justify-content: center; margin: -.5rem 0; cursor: pointer; }
.gx-cb input { margin: 0; }
.gx-f { min-width: 0; color: var(--text-strong, var(--text)); font-weight: 600; text-decoration: none; overflow-wrap: anywhere; }
a.gx-f:hover { color: var(--ui); text-decoration: underline; }
.gx-m { min-width: 0; font-size: .95rem; overflow-wrap: anywhere; }
.gx-go { font-size: .88rem; color: var(--ui); text-decoration: none; white-space: nowrap; }
.gx-go:hover { text-decoration: underline; }
.gx-none { padding: 2.2rem 1rem; text-align: center; }
.gx-none b { font-weight: 600; }
.gx-none p { margin: .3rem 0 0; font-size: .92rem; color: var(--text-muted); }
.gx-none button { margin-top: .9rem; padding: .35rem 1.1rem; border: 1px solid var(--ui); border-radius: 999px; background: none; color: var(--ui); font: inherit; font-size: .9rem; cursor: pointer; }
.gx-foot { margin: 1.6rem 0 0; font-size: .88rem; color: var(--text-muted); }
.gx-foot p { margin: 0 0 .5rem; }
@media (max-width: 640px) {
  #content .gx-u li { grid-template-columns: 2.75rem minmax(0, 1fr) auto; gap: 0 .5rem; padding: .55rem 0; }
  #content .gx-u li > .gx-cb { grid-row: 1 / 3; margin: -.55rem 0; min-height: 2.75rem; }
  .gx-m { grid-column: 2 / 4; grid-row: 2; font-size: .9rem; color: var(--text-muted); }
  .gx-go { padding: .15rem 0 .15rem .6rem; }
  .gx-row { gap: .4rem; margin-top: .55rem; }
  .gx-fs { gap: 0; }
  .gx-fs button { padding: .4rem .55rem; font-size: .85rem; white-space: nowrap; }
  .gx-ord { max-width: 8rem; padding: .3rem .25rem; font-size: .85rem; }
  .gx-prog .progress-bar { display: none; }
}
@media print { .gx-tools, .gl-more, .gx-foot .lesson-share, .gx-prog .progress-bar { display: none !important; } #content .gx-u li { padding: .15rem 0; break-inside: avoid; } }
.gl-more .gl-fold { margin: 0; padding: 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: none; box-shadow: none; }
.gl-fold > summary > span { flex: none; }
#content .gl-fold > summary h3 { margin: 0; padding: 0; border: 0; background: none; font-size: 1.02rem; line-height: 1.5; }
.ov-topics-lead { color: var(--text-muted); font-size: .9rem; margin: .4rem 0 1rem; }
.ov-topics { margin: 0 0 2.5rem; }
.ov-topics > div { display: grid; grid-template-columns: 11.5rem 1fr; gap: .2rem 1rem; padding: .7rem 0; border-top: 1px solid var(--border); }
.ov-topics dt { font-weight: 600; font-size: .92rem; color: var(--text-strong); padding-top: .2rem; }
.ov-topics dd { margin: 0; display: flex; flex-wrap: wrap; gap: .35rem; }
.ov-topics a { display: inline-flex; align-items: baseline; gap: .35rem; font-size: .88rem; padding: .22rem .6rem; border: 1px solid var(--border); border-radius: 999px; background: var(--card-bg); color: var(--text-strong); text-decoration: none; }
.ov-topics a:hover { border-color: var(--ui); color: var(--ui); }
.ov-topic-n { font-size: .7rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
@media (max-width: 640px) { .ov-topics > div { grid-template-columns: 1fr; } }
.overview-table { width: 100%; border-collapse: collapse; margin: 1rem 0 2rem; font-size: .9rem; }
.overview-table th { background: var(--word-bg); font-weight: 600; padding: .5rem .8rem; text-align: left; border: 1px solid var(--border); }
.overview-table td { padding: .4rem .8rem; border: 1px solid var(--border); }
.overview-table td:first-child { font-weight: 500; }
.overview-table a { color: var(--link); text-decoration: none; }
.overview-table a:hover { text-decoration: underline; }
#content.gram .lesson-meta { margin-top: .3rem; }
#content.gram .quiz-head { margin-bottom: 1rem; }
#content.mine .gh { margin-bottom: .2rem; }
#content.mine .quiz-head { margin-bottom: 1.4rem; }
#content.mine :is(#wb-app, #mg-app, #rv-app, #pg-app, #jp-my-notes, #quiz-app) { margin-top: 0; }
#content.gram .quiz-head > p, #content.gram .seo-lead p { margin: 0; font-size: .92rem; color: var(--text-muted); }
.quiz-head .gh-back { margin-top: .5rem; font-size: .92rem; }
.gh-back a, .gh-sub a { color: var(--ui); text-decoration: none; }
.gh-sub { margin: -.6rem 0 1.1rem; font-size: .92rem; line-height: 1.6; }
.gh-sub a:hover { text-decoration: underline; }
/* 历年考点 (pastPage(), site/past-grammar.js): the checklist's search, chips and progress; rows that open */
.px-top { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin: 0 0 .35rem; }
#content.gram .px-top h1 { margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--heading, var(--text)); }
.px-lead { font-size: .92rem; line-height: 1.7; color: var(--text-muted); }
.px-ib { display: inline-flex; align-items: center; justify-content: center; vertical-align: -.28em; width: 1.6rem; height: 1.6rem; margin: -.2rem 0; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--text-muted); cursor: pointer; }
.px-ib:hover, .px-ib[aria-expanded="true"] { color: var(--ui); }
#px-info { margin: .3rem 0 0; padding: .5rem .8rem; border-radius: 8px; background: color-mix(in srgb, var(--text) 4.5%, transparent); font-size: .88rem; line-height: 1.7; }
#px-info[hidden], .px-d[hidden], .px-u li[hidden], .px-found[hidden], #px-other[hidden], .px-cols[hidden], .px-oth[hidden] { display: none !important; }
.px-pg { display: flex; flex-wrap: wrap; align-items: center; gap: .1rem 1.2rem; margin: .8rem 0; }
.px-pg .gx-prog .progress-bar { width: 9rem; }
.px-hi { margin: 0; font-size: .88rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
#px .gx-row { justify-content: flex-start; }
#px .gx-ord { margin-left: auto; }
.px-no { padding: .3rem .75rem; border: 1px solid var(--border); border-radius: 999px; background: none; color: var(--text-muted); font: inherit; font-size: .88rem; cursor: pointer; }
.px-no:hover { color: var(--ui); }
.px-no[aria-pressed="true"] { border-color: var(--ui); background: var(--ui-soft); color: var(--ui); font-weight: 600; }
.px-found { margin: .7rem 0 0; font-size: .9rem; color: var(--text-muted); }
.px-found button { margin-left: .5rem; padding: 0; border: 0; background: none; color: var(--ui); font: inherit; cursor: pointer; }
.px-found button:hover { text-decoration: underline; }
.px-cols, .px-b { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr) 3.6rem; gap: 0 .9rem; padding-right: 5.4rem; }
.px-cols { position: relative; margin-top: 1rem; padding-left: .3rem; padding-bottom: .4rem; border-bottom: 1px solid var(--border); font-size: .82rem; color: var(--text-muted); }
.px-cols span:nth-child(3) { text-align: right; }
.px-cols span:nth-child(4) { position: absolute; right: 1.7rem; width: 3.6rem; text-align: center; }
#content .px-u { list-style: none; margin: 0; padding: 0; }
#content .px-u li { margin: 0; padding: 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent); }
.px-h { position: relative; }
.px-b { position: relative; align-items: baseline; width: 100%; padding-top: .5rem; padding-bottom: .5rem; padding-left: .3rem; border: 0; background: none; color: var(--text); font: inherit; line-height: 1.7; text-align: left; cursor: pointer; }
.px-b::after { content: ""; position: absolute; right: .7rem; top: 50%; width: .42rem; height: .42rem; margin-top: -.36rem; border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); transform: rotate(45deg); }
.px-b[aria-expanded="true"]::after { margin-top: -.1rem; transform: rotate(-135deg); }
.px-b:hover .px-f { color: var(--ui); }
.px-b:focus-visible, .px-no:focus-visible, .px-ib:focus-visible, .px-oth h2 button:focus-visible { outline: 2px solid var(--ui); outline-offset: -2px; }
.px-f { min-width: 0; color: var(--text-strong, var(--text)); font-weight: 600; overflow-wrap: anywhere; }
.px-m { min-width: 0; font-size: .95rem; overflow-wrap: anywhere; }
.px-n { font-size: .9rem; color: var(--text-muted); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.px-t { position: absolute; top: 0; bottom: 0; right: 1.9rem; display: flex; align-items: center; justify-content: center; width: 3.2rem; cursor: pointer; }
.px-t input { margin: 0; }
.px-d { margin: 0 0 .6rem; padding: .7rem 1rem .8rem; border-radius: 8px; background: color-mix(in srgb, var(--text) 4.5%, transparent); font-size: .92rem; line-height: 1.75; }
.px-d dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .35rem 1.2rem; margin: 0; }
.px-d dt { color: var(--text-muted); font-size: .88rem; font-weight: 400; }
.px-d dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.px-y { font-variant-numeric: tabular-nums; }
.px-y span { white-space: nowrap; }
.px-y > span { display: inline-block; margin-right: .7rem; }
.px-go { margin: .5rem 0 0; }
.px-go a { color: var(--ui); text-decoration: none; }
.px-go a:hover { text-decoration: underline; }
#content .px-oth > h2 { margin: 1.6rem 0 0; padding: 0; border: 0; background: none; font-size: 1rem; line-height: 1.5; }
.px-oth h2 button { display: flex; align-items: baseline; gap: .8rem; width: 100%; padding: .9rem .3rem .7rem; border: 0; border-bottom: 1px solid var(--border); background: none; color: var(--text-strong, var(--text)); font: inherit; font-weight: 700; text-align: left; cursor: pointer; }
.px-oth h2 button::after { content: ""; align-self: center; flex: none; width: .42rem; height: .42rem; margin: 0 .4rem 0 auto; border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); transform: translateY(-.1rem) rotate(45deg); }
.px-oth h2 button[aria-expanded="true"]::after { transform: translateY(.1rem) rotate(-135deg); }
.px-on { margin: .7rem .3rem 0; font-size: .88rem; color: var(--text-muted); }
#content .px-src { margin: 1.6rem 0 0; padding: 0 .3rem; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: none; box-shadow: none; }
#content .px-src > summary { padding-left: 0; padding-right: 0; background: none; }
#content .px-src > summary h2 { margin: 0; padding: 0; border: 0; background: none; font-size: 1rem; line-height: 1.5; }
#content .px-src h3 { margin: 1.2rem 0 .4rem; padding: 0; border: 0; background: none; font-size: .95rem; }
.px-src p, .px-src li { font-size: .9rem; }
.px-i { color: var(--text-muted); font-weight: 500; }
#content .gx-foot ul { margin: 0 0 .8rem; padding-left: 1.1rem; }
@media (max-width: 640px) {
  .px-cols { display: none; }
  .px-u { border-top: 1px solid var(--border); }
  #px-main { margin-top: .8rem !important; }
  .px-b { grid-template-columns: minmax(0, 1fr) auto; gap: 0 .6rem; padding: .6rem 4.7rem .6rem 0; }
  .px-m { grid-column: 1 / 3; grid-row: 2; font-size: .9rem; color: var(--text-muted); }
  .px-n { grid-column: 2; grid-row: 1; }
  .px-b::after { right: .4rem; }
  .px-t { right: 1.4rem; width: 3rem; }
  .px-pg { margin: .6rem 0 .7rem; }
  .px-pg .gx-prog .progress-bar { display: block; width: 6rem; }
  .px-no { padding: .35rem .7rem; font-size: .85rem; }
  #px .gx-fs { width: 100%; }
  .px-d { padding: .7rem .8rem; }
  .px-d dl { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .px-d dd { margin-bottom: .5rem; }
  .px-go a { display: inline-block; padding: .3rem 0; }
}
@media print { .px-found, .px-ib { display: none !important; } }
.gh-more { margin: 2.4rem 0 0; padding-top: 1rem; border-top: 1px solid var(--border); }
.gh-more .quiz-nav { display: flex; flex-wrap: wrap; gap: .3rem 1.1rem; margin: 0; font-size: .85rem; line-height: 1.8; }
.gh-more .quiz-nav a { color: var(--text-muted); text-decoration: none; }
.gh-more .quiz-nav a:hover { color: var(--ui); text-decoration: underline; }
@media (max-width: 768px) {
  body #content.gram { padding: calc(var(--mbar-h) + .5rem + var(--sat)) max(1rem, var(--sar)) calc(4rem + var(--sab)) max(1rem, var(--sal)); }
  #content .gh-t, #content.gram h1.gh-t { font-size: 1.3rem; }
  .gh-q { font-size: .88rem; }
  .gh { flex-wrap: wrap; gap: 0 1rem; }
  .sk-tabs.gh-tabs { gap: .95rem; }
  #content.gram .overview-table { display: block; overflow-x: auto; }
  #content.gram .ga-groups { flex-wrap: wrap; }
  .sk-tabs.gh-tabs a { flex: none; padding: .6rem .05rem; font-size: .95rem; }
}
/* five tabs of a level's grammar on a phone: all of them in sight in Chinese (the names are longer in English: that row scrolls) */
@media (max-width: 480px) {
  .gh-dir { column-gap: .5rem; }
  #content .gh-dir p { font-size: .8rem; }
  .gh-listen { padding: .45rem 0; font-size: .86rem; }
  html[lang^="zh"] .sk-tabs.gh-tabs[data-fade] { gap: .3rem; justify-content: space-between; }
  html[lang^="zh"] .sk-tabs.gh-tabs[data-fade] a { padding: .7rem 0; font-size: .79rem; }
}
.quiz-link a, .ov-quiz a { display: inline-block; padding: .35em .95em; border: 1px solid var(--ui); border-radius: 999px; color: var(--ui); text-decoration: none; font-size: .92em; }
.quiz-link a:hover, .ov-quiz a:hover { background: var(--ui); color: var(--ui-on); }
.ov-quiz { display: flex; flex-wrap: wrap; gap: .5rem; margin: .8rem 0 1.2rem; }
@media (min-width: 1100px) { .ov-quiz { display: none; } }
@media (max-width: 768px) { .ov-quiz { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; } .ov-quiz a { flex: none; } }
.cross-link {
  display: inline-block; background: var(--chip-bg); color: var(--chip-text);
  padding: .15rem .55rem; border-radius: var(--radius-sm); margin: .15rem .2rem;
  text-decoration: none; font-size: .82rem;
  line-height: 1.5;
}
.cross-link:hover { background: var(--ui); color: var(--ui-on); }
.cross-link:hover .cross-link-desc,
.cross-link:hover .cross-link-level { color: inherit; opacity: .85; background: none; border-color: currentColor; }
.cross-link-term { font-weight: 600; }
.cross-link-desc { font-size: .88em; margin-left: .35em; color: var(--text-muted); font-weight: 400; }
h2 .romaji { font-weight: 400; font-size: .7em; color: var(--text-muted); letter-spacing: .01em; }
.cross-link-desc::before { content: "· "; opacity: .55; }
.cross-link-level {
  display: inline-block; margin-left: .4em;
  font-size: .68em; font-weight: 700; letter-spacing: .03em;
  border: 1px solid var(--border); color: var(--text-muted);
  padding: 0 .35em; border-radius: var(--radius-sm);
  vertical-align: 1px;
}

/* Lesson header (presentLessonH1): a small kicker, the topic as the title,
   the lesson's patterns as a row of chips. */
.ext-hint { display: flex; flex-wrap: wrap; align-items: center; gap: .2rem .6rem; margin: .8rem 0; padding: .5rem .5rem .5rem .9rem; border: 1px solid var(--border); border-radius: 10px; font-size: .86rem; color: var(--text-muted); }
.ext-hint[hidden] { display: none; }
.ext-hint a { color: var(--link); font-weight: 600; }
.ext-hint-x { margin-left: auto; width: 1.9rem; height: 1.9rem; border: 0; border-radius: 50%; background: none; color: var(--text-muted); font-size: 1.15rem; line-height: 1; cursor: pointer; }
.ext-hint-x:hover { background: var(--surface-2); color: var(--text); }
@media print { .ext-hint { display: none !important; } }
.lesson-kicker { margin: 0 0 .3rem; font-size: .78rem; font-weight: 600; letter-spacing: .06em; color: var(--text-muted); }
.h1-topic { display: block; }
.h1-pats { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .7rem; font-size: .9rem; font-weight: 500; line-height: 1.4; }
.h1-sub { display: block; margin-top: .45rem; font-size: .9rem; font-weight: 400; color: var(--text-muted); }
.h1-pat { display: inline-block; padding: .2rem .65rem; border: 1px solid var(--border); border-radius: var(--radius-pill); background: var(--card-bg); color: var(--text-strong); }
/* Grammar point headings (presentPointHeadings): number in red pen, the
   pattern at heading size, its gloss smaller and muted. */
.gp-num { color: var(--accent); font-variant-numeric: tabular-nums; }
.gp-pat { font-weight: 700; }
.gp-gloss { font-size: .66em; font-weight: 400; color: var(--text-muted); margin-left: .25em; letter-spacing: 0; }
@media (max-width: 768px) {
  .gp-gloss { display: block; margin: .15rem 0 0; line-height: 1.5; }
}
/* Vocabulary folded under one quiet row (presentVocab) */
details.vocab-fold { background: none; border-radius: 0; padding: 0; margin: 1.4rem 0 1rem; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
details.vocab-fold > summary { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 .3rem; padding: .55rem .15rem; list-style: none; font-weight: 400; color: var(--text-muted); }
details.vocab-fold > summary::-webkit-details-marker { display: none; }
details.vocab-fold > summary::before { content: "›"; display: inline-block; width: .9em; color: var(--text-muted); transition: transform var(--transition); }
details.vocab-fold[open] > summary::before { transform: rotate(90deg); }
details.vocab-fold > summary h2 { display: inline; margin: 0; font-size: .95rem; font-weight: 600; color: var(--text-strong); }
details.vocab-fold > summary:hover h2 { color: var(--link); }
.vocab-count { font-size: .85rem; }
details.vocab-fold > .table-scroll { margin-top: 0; }
/* A short taught pattern in an example never splits across lines */
li[data-ex] strong.nobr { white-space: nowrap; }

/* Details */
details {
  background: var(--surface-2); border-radius: var(--radius);
  padding: .5rem 1rem; margin: .8rem 0;
}
summary {
  cursor: pointer; font-weight: 600; color: var(--text-strong);
  padding: .2rem 0;
}

summary::marker { color: var(--ui); }
summary:hover { color: var(--link); }

/* Page footer */
.site-footer {
  margin-top: 3rem; padding-top: 1.2rem;
  border-top: 1px solid var(--border);
  text-align: center; font-size: .8rem; color: var(--text-muted);
}
.site-footer nav { display: flex; flex-wrap: wrap; justify-content: center; gap: .3rem 1.2rem; }
.site-footer .sf-legal { margin-top: .45rem; font-size: .72rem; gap: .25rem 1rem; opacity: .85; }
.site-footer a { color: inherit; text-decoration: none; white-space: nowrap; }
.site-footer a:hover { color: var(--link); }
.site-footer p { margin: .5rem 0 0; }

/* Narrow screens: no right margin on content */
@media (max-width: 900px) {
  #content { margin-right: 0; }
}

/* Mobile: sidebar expands as overlay; content stays full width. */
#sb-backdrop, #m-bar { display: none; }
@media (max-width: 768px) {
  /* The phone bar (2026-12-19): 52px; ☰ (the sidebar's own button, laid over its left end), logo, level,
     then search / furigana on practice pages / account at the right. Every target is 44px. */
  :root { --mbar-h: 52px; }
  #m-bar {
    display: flex; align-items: center; gap: 0;
    position: fixed; top: 0; left: 0; right: 0; height: calc(var(--mbar-h) + var(--sat)); z-index: 90; box-sizing: border-box;
    padding: var(--sat) calc(4px + var(--sar)) 0 calc(50px + var(--sal)); background: var(--bg); border-bottom: 1px solid var(--border);
    transition: transform var(--transition-slow);
  }
  #m-logo { display: flex; align-items: center; flex: none; min-height: 44px; padding: 0 .35rem 0 .15rem; color: var(--text-strong); font-size: 1.02rem; font-weight: 700; letter-spacing: -.01em; text-decoration: none; }
  #m-logo .seal-mark { flex: none; margin-right: .4rem; }
  #m-lv { position: relative; flex: none; margin-left: .2rem; }
  #m-lvb { position: relative; display: flex; align-items: center; gap: .3rem; height: 34px; padding: 0 .5rem 0 .65rem; border: 1px solid var(--border); border-radius: var(--radius); background: none; color: var(--text-strong); font: inherit; font-size: .9rem; line-height: 1; cursor: pointer; }
  #m-lvb::before { content: ""; position: absolute; inset: -5px -2px; }
  #m-lvb .nav-caret { font-size: .72rem; color: var(--text-muted); transition: transform var(--transition-fast, .15s); }
  #m-lvb[aria-expanded="true"] { border-color: var(--ui); }
  #m-lvb[aria-expanded="true"] .nav-caret { transform: rotate(180deg); }
  #m-lvs { position: absolute; top: calc(100% + .55rem); left: 0; min-width: 11.5rem; padding: .35rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); box-shadow: var(--shadow-md); }
  #m-lvs[hidden] { display: none; }
  #m-lvs button { display: block; width: 100%; min-height: 44px; padding: 0 .7rem; border: 0; border-radius: var(--radius); background: none; color: var(--text); font: inherit; font-size: .92rem; text-align: left; white-space: nowrap; cursor: pointer; }
  #m-lvs button b { display: inline-block; min-width: 1.9rem; }
  #m-lvs [aria-pressed="true"] { color: var(--ui); background: var(--ui-soft); }
  .m-sp { flex: 1; min-width: 0; }
  .m-btn { display: flex; align-items: center; justify-content: center; flex: none; width: 44px; height: 44px; padding: 0; border: 0; border-radius: var(--radius-sm); background: none; color: var(--text-muted); cursor: pointer; }
  .m-btn[hidden] { display: none; }
  .m-btn svg { width: 21px; height: 21px; }
  .m-btn:active { background: var(--chip-bg); }
  /* ☰ sits in the bar's left end: flat, and slides away with it. */
  #sidebar.collapsed #menu-toggle { background: transparent; box-shadow: none; }
  #sidebar #menu-toggle { width: 44px; height: 44px; }
  .nav-tools { padding: var(--sat) 4px 0 calc(4px + var(--sal)); transition: width var(--transition-slow), transform var(--transition-slow); }
  #sidebar.collapsed .nav-tools { width: calc(52px + var(--sal)); }
  .nav-tool-extra { display: none !important; }
  /* the open drawer's top row: ☰, the logo, and 问 AI at its right end on pages that have the panel */
  body.has-ai #sidebar:not(.collapsed) .nav-tool-ai { display: flex !important; width: 44px; height: 44px; max-width: none; margin-left: auto; }
  #sidebar .nav-header .logo-tld { display: none; }
  html.mbar-hidden #m-bar, html.mbar-hidden #sidebar.collapsed .nav-tools { transform: translateY(-100%); }
  html .q-mockbar { transition: top var(--transition-slow); }
  html:not(.mbar-hidden) .q-mockbar { top: calc(var(--mbar-h) + var(--sat)); }
  html.mbar-hidden .q-mockbar { top: var(--sat); }
  #sidebar:not(.collapsed) {
    box-shadow: 2px 0 16px rgba(0,0,0,.25);
  }
  body:not(.sidebar-collapsed) #sb-backdrop { display: block; position: fixed; inset: 0; z-index: 99; background: rgba(0,0,0,.35); }
  html.sb-lock, html.sb-lock body { overflow: hidden; }
  #content { margin-left: 0 !important; margin-right: 0; padding: calc(var(--mbar-h) + .5rem + var(--sat)) max(1rem, var(--sar)) calc(4rem + var(--sab)) max(1rem, var(--sal)); }
}
/* a narrow phone: the logo is its seal alone — below 380px on practice pages, which have a third button */
@media (max-width: 379px) { body:has(#quiz-app) #m-logo .m-logo-t { display: none; } body:has(#quiz-app) #m-logo .seal-mark { margin-right: 0; } }
@media (max-width: 349px) { #m-logo .m-logo-t { display: none; } #m-logo .seal-mark { margin-right: 0; }
}

/* Home page landing layout (no lesson articles inlined).
   Hide the right-hand TOC panel (no lessons to navigate within) and
   center the directory horizontally: across the viewport with the sidebar
   closed, in the space to its right with it open (it is position: fixed). */
#content.home,
body.sidebar-collapsed #content.home {
  max-width: 1100px;
  margin-left: auto;
  margin-right: auto;
}
@media (min-width: 769px) {
  body:not(.sidebar-collapsed) #content.home {
    margin-left: calc(var(--sidebar-w) + max(0px, (100vw - var(--sidebar-w) - 1100px) / 2));
  }
}
/* The returning reader's home (site/home-dash.js) */
.home-lv, .home-lv .hl { display: none; }
html.has-dash[data-hlv] .home-lv { display: block; margin: 0 0 2rem; }
html.has-dash[data-hlv] :is(.home-practice, .home-levels, .home-howto) { display: none; }
html[data-hlv="N5"] .hl[data-lv="N5"], html[data-hlv="N4"] .hl[data-lv="N4"], html[data-hlv="N3"] .hl[data-lv="N3"], html[data-hlv="N2"] .hl[data-lv="N2"], html[data-hlv="N1"] .hl[data-lv="N1"] { display: grid; }
.home-lv h2 { font-size: 1.05rem; margin: 0 0 .5rem; padding: 0; border: 0; color: var(--text-strong); }
/* 自主学习: four light entries, two columns on phones (B11) */
html[data-hlv] .hl { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0 1.2rem; }
.hd-cont { padding-top: .2rem; }
.hl-c { display: flex; align-items: center; gap: .65rem; min-height: 3.4rem; color: inherit; text-decoration: none; }
.hl-c svg { flex: none; width: 1.25rem; height: 1.25rem; color: var(--ui); }
.hl-c:is(:hover, :focus-visible) b { color: var(--ui); text-decoration: underline; }
.hl-c b { display: block; font-size: .95rem; font-weight: 600; line-height: 1.4; color: var(--text-strong); }
.hl-c small { display: block; font-size: .8rem; line-height: 1.4; color: var(--text-muted); font-variant-numeric: tabular-nums; }
@media (max-width: 700px) { html[data-hlv] .hl { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem .8rem; } .hl-c { min-height: 3.1rem; } }
.hd-rest.off { display: none; }
.hd-restb { padding: 0; border: 0; background: none; cursor: pointer; font: inherit; font-size: .9rem; min-height: 2.4rem; }
.home-sub { margin: 0 0 .5rem; font-size: 1.05rem; line-height: 1.75; color: var(--text); }
html.has-dash .home-hero { display: none; }
@media (max-width: 340px) { #home-dash h1 { margin-bottom: .5rem !important; } #home-dash .hd-grid { gap: 1rem; } #home-dash .hd-card { padding: .85rem .9rem; } }
@media (max-width: 380px) { .hd-j2 { display: none; } html[lang="en"] #home-dash .hd-when { gap: 0 .6rem; } html[lang="en"] #home-dash h1 { font-size: 1.15rem; } html[lang="en"] #home-dash .hd-today [data-plan] { gap: .25rem; font-size: .78rem !important; } #home-dash .hd-lv { margin-left: .1rem; } #home-dash .hd-goal-t h2 { white-space: nowrap; } #home-dash .hd-cd b { margin: 0 .15rem; font-size: 1.9rem; } #home-dash .hd-cd { font-size: .8rem; } #home-dash .hd-goal-t { gap: 0 .6rem; } #home-dash .hd-ex strong { font-size: 1.35rem; } #home-dash .hd-ex { gap: 0 .45rem; font-size: .92rem; } #home-dash .hd-ex span { white-space: nowrap; } #home-dash .hd-when { gap: 0 .8rem; font-size: .8rem; } #home-dash .hd-cast { font-size: .82rem; } #home-dash .hd-today h2 { white-space: nowrap; } #home-dash .hd-today [data-plan] { font-size: .84rem; } #home-dash h1 { font-size: 1.25rem; } }
/* fingers, at any width (a phone on its side, a tablet): 44px */
@media (pointer: coarse) { :is(.hl-c, .hd-more, .hd-navc, button.hd-share, .hd-btn, .hd-again, .hd-pick button, .hd-when a, .hd-when button, .hd-adj, .hd-first a, .hd-first button) { min-height: 44px !important; } .hd-first a { display: inline-flex; align-items: center; } }
#home-dash h1:focus { outline: 0; }
.hd-first { margin: 0 0 .7rem; font-size: .95rem; color: var(--text-muted); }
.hd-first button { padding: .2rem 0; border: 0; background: none; color: var(--ui); font: inherit; cursor: pointer; }
.hd-first :is(a, button) { min-height: 2rem; white-space: nowrap; }
#home-dash { padding: 2rem 0 .6rem; }
html:not(.has-dash) #home-dash { padding-bottom: 0; max-width: 36rem; }
#home-dash h1 { font-size: 1.75rem; line-height: 1.35; margin: 0 0 1.1rem; border: 0; padding: 0; color: var(--text-strong); }
.hd-grid { display: flex; flex-direction: column; gap: 1.5rem; margin-bottom: 1.6rem; }
.hd-card { padding: 1.1rem 1.25rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); }
.hd-card h2, .hd-today > h2 { font-size: 1.05rem; margin: 0 0 .7rem; padding: 0; border: 0; color: var(--text-strong); }
/* 学习进度, 每日一签: under a rule, no frame — the cards are the exam and the day's tasks only (B8) */
:is(#home-dash .hd-prog, #home-dash2 .hd-card) { padding: 1.4rem 0 0; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: none; }
#home-dash2 .hd-grid { gap: 1.8rem; margin-bottom: 2.4rem; }
/* 每日一签: closed, a line and the button; drawn, the slip — a paper strip with the phrase in Mincho */
.hd-slip-h { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin-bottom: .7rem; }
.hd-slip-h h2 { margin: 0; }
.hd-slip-h small { font-size: .8rem; color: var(--text-muted); }
.hd-slip-0 { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .7rem 1.5rem; }
.hd-slip-0 .hd-sub { flex: 1 1 16rem; margin: 0; }
.hd-slip-b { padding: 1.1rem 1.25rem 1rem; border-radius: var(--radius); background: var(--panel-bg); border-top: 3px double var(--border); border-bottom: 3px double var(--border); text-align: center; }
.hd-slip-ja { display: flex; align-items: center; justify-content: center; gap: .2rem; margin: 0; font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", serif; font-size: 1.55rem; font-weight: 600; line-height: 1.5; color: var(--text-strong); }
.hd-slip-ja .wa-btn { flex: none; }
.hd-slip-r { margin: .15rem 0 0; font-size: .86rem; letter-spacing: .04em; color: var(--text-muted); }
.hd-slip-m { margin: .8rem 0 0; font-size: 1rem; font-weight: 600; line-height: 1.6; color: var(--text); }
.hd-slip-n { margin: .3rem auto 0; max-width: 34rem; font-size: .88rem; line-height: 1.65; color: var(--text-muted); }
.hd-slip-f { margin: .7rem 0 0; font-size: .8rem; text-align: center; color: var(--text-muted); }
.hd-slip.new .hd-slip-b { animation: hd-slip-in .5s ease-out; transform-origin: top center; }
@keyframes hd-slip-in { from { opacity: 0; transform: scaleY(.2) translateY(-.4rem); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .hd-slip.new .hd-slip-b { animation: none; } }
@media (max-width: 600px) { .hd-slip-ja { font-size: 1.3rem; } .hd-slip-b { padding: 1rem .8rem .9rem; } .hd-slip-0 .hd-btn { flex: 1 1 100%; } }
/* 目标考试: name and date left, the countdown right, the bank's progress and the two actions on one line below */
.hd-goal { border-color: transparent; background: var(--panel-bg); }
.hd-goal:has(> .hd-pick) { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .8rem 2rem; }
.hd-goal-t { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 2rem; }
.hd-card.hd-goal h2 { margin: 0; font-size: .85rem; font-weight: 600; color: var(--text-muted); }
.hd-goal .hd-ex { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .7rem; margin: .1rem 0 0; font-size: 1.1rem; line-height: 1.4; color: var(--text-strong); }
.hd-ex strong { font-size: 1.7rem; font-weight: 700; line-height: 1.3; }
.hd-ex span { font-weight: 600; }
.hd-when { display: flex; flex-wrap: wrap; align-items: center; gap: 0 1.1rem; margin: 0; font-size: .88rem; color: var(--text-muted); }
.hd-when a, .hd-when button, .hd-adj { display: inline-flex; align-items: center; min-height: 2rem; padding: 0; border: 0; background: none; color: var(--link); font: inherit; text-decoration: none; white-space: nowrap; cursor: pointer; }
.hd-when a:hover, .hd-when button:hover, .hd-adj:hover { text-decoration: underline; }
.hd-cd { grid-column: 2; grid-row: 1 / span 2; margin: 0; font-size: .95rem; color: var(--text-muted); white-space: nowrap; }
.hd-cd b { margin: 0 .25rem; font-size: 2.9rem; line-height: 1; font-weight: 700; letter-spacing: -.01em; color: var(--text-strong); font-variant-numeric: tabular-nums; }
/* the exam's level: words and grammar begun (light) and, of them, known (full) */
.hd-prep { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: .4rem 2.4rem; margin-top: .9rem; }
.hd-prep > div { display: grid; grid-template-columns: auto 1fr; align-items: baseline; gap: .35rem .9rem; }
.hd-prep h3 { margin: 0; padding: 0; border: 0; font-size: .9rem; font-weight: 600; line-height: 1.6; color: var(--text); white-space: nowrap; }
.hd-prep p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .35rem; margin: 0; font-size: .9rem; line-height: 1.6; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.hd-prep p b { font-size: 1.05rem; color: var(--text-strong); }
.hd-prep p small { margin-left: auto; font-size: .82rem; }
.hd-prep .hd-bar { grid-column: 1 / -1; }
.hd-bar { display: block; height: 6px; border-radius: 3px; background: var(--border); overflow: hidden; }
.hd-bar i { display: block; height: 100%; min-width: 3px; background: var(--ui); }
.hd-prep .hd-bar i { background: color-mix(in srgb, var(--ui) 45%, transparent); }
.hd-prep .hd-bar u { display: block; height: 100%; background: var(--ui); }
.hd-cast { display: grid; min-height: calc(2.9rem + 1px); grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 0 1rem; margin-top: .8rem; padding-top: .5rem; border-top: 1px solid var(--border); font-size: .92rem; line-height: 1.6; }
.hd-cast p { margin: 0; color: var(--text-strong); }
.hd-cast p b { font-variant-numeric: tabular-nums; }
.hd-cast small { grid-column: 2; font-size: .86rem; color: var(--text-muted); }
.hd-cast .hd-adj { grid-column: 3; }
@media (max-width: 1100px) { .hd-cast { grid-template-columns: minmax(0, 1fr) auto; } .hd-cast small { grid-column: 1; grid-row: 2; } .hd-cast .hd-adj { grid-column: 2; } }
.hd-adj { min-height: 2.4rem; }
.hd-bank { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .7rem; font-size: .88rem; color: var(--text-muted); }
.hd-bank small { font-size: .8rem; }
.hd-prog-0 { margin: 0 0 .5rem; }
.hd-prog-h h2 small { margin-left: .3rem; font-size: .8rem; font-weight: 400; color: var(--text-muted); }
button.hd-share { border: 0; background: none; font: inherit; font-size: .9rem; font-weight: 600; min-height: 2.2rem; padding: 0; cursor: pointer; }
.hd-bank b { color: var(--text-strong); }
.hd-pick { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.hd-pick button { padding: .42rem .85rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); color: var(--text); font: inherit; font-size: .92rem; cursor: pointer; }
.hd-pick button:hover { border-color: var(--ui); }
.hd-pick button[aria-pressed="true"] { border-color: var(--ui); background: var(--ui); color: var(--ui-on); }
.hd-pick hr { flex: 0 0 100%; height: 0; margin: 0; border: 0; }
.hd-pick .hd-x { border-color: transparent; background: none; color: var(--text-muted); }
/* 今日学习: one card, a row a task — icon and name, what there is, the button; the kinds of the review open under
   its row. Then small entries. */
.hd-today { scroll-margin-top: 1rem; }
#home-dash ul.hd-tasks { list-style: none; margin: 0; padding: 0; }
.hd-task { display: grid; grid-template-columns: 10.5rem minmax(0, 1fr) auto; align-items: center; gap: 0 1.4rem; margin: 0; padding: .8rem 0; }
html[lang="en"] .hd-task { grid-template-columns: 13.2rem minmax(0, 1fr) auto; }
.hd-task h3 { white-space: nowrap; }
/* the whole day done: one quiet line over the rows */
.hd-all { margin: 0 0 .5rem; padding: .5rem .8rem; border-radius: var(--radius); background: var(--ui-soft); font-size: .92rem; color: var(--text-strong); }
.hd-task + .hd-task { border-top: 1px solid var(--border); }
.hd-task:first-child { padding-top: .1rem; }
.hd-task:last-child { padding-bottom: 0; }
.hd-task h3 { display: flex; align-items: center; gap: .65rem; margin: 0; padding: 0; border: 0; font-size: 1rem; line-height: 1.5; color: var(--text-strong); }
.hd-th { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: .7rem; }
.hd-th h2 { margin: 0; }
.hd-plan { display: inline-flex; align-items: center; gap: .35rem; min-height: 2.5rem; margin: -.5rem 0; padding: 0; border: 0; background: none; color: var(--text-muted); font: inherit; font-size: .9rem; white-space: nowrap; cursor: pointer; }
.hd-plan:hover { color: var(--ui); }
.hd-plan svg { width: 1.05rem; height: 1.05rem; }
.hd-lv { margin-left: .35rem; padding: .05rem .5rem; border-radius: 999px; background: var(--ui-soft); color: var(--ui); font-size: .75rem; font-weight: 600; vertical-align: .12em; }
/* Due outside the level studied: folded under the list. */
.hd-oth { margin-top: .8rem; padding-top: .35rem; border-top: 1px solid var(--border); font-size: .9rem; color: var(--text-muted); }
.hd-oth button { display: inline-flex; align-items: center; gap: .3rem; min-height: 2.5rem; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.hd-oth button:hover { color: var(--link); }
.hd-oth b { font-weight: 600; font-variant-numeric: tabular-nums; }
.hd-oth svg { flex: none; width: 1rem; height: 1rem; transition: transform .15s; }
.hd-oth [aria-expanded="true"] svg { transform: rotate(180deg); }
#home-dash .hd-oth ul { list-style: none; margin: 0; padding: 0; }
#home-dash .hd-oth ul[hidden] { display: none; }
.hd-oth li { display: grid; grid-template-columns: minmax(5.2rem, auto) minmax(0, 1fr) auto; align-items: center; gap: 0 1rem; margin: 0; }
.hd-oth li + li { border-top: 1px solid var(--border); }
.hd-oth strong { font-weight: 600; color: var(--text-strong); }
.hd-oth li a { display: inline-flex; align-items: center; min-height: 2.5rem; color: var(--link); text-decoration: none; white-space: nowrap; }
.hd-oth li a:hover { text-decoration: underline; }
.hd-info { min-width: 0; font-size: .95rem; line-height: 1.6; color: var(--text-muted); overflow-wrap: anywhere; }
.hd-info b { color: var(--text-strong); font-variant-numeric: tabular-nums; }
.hd-info .hd-n, .hd-oth .hd-n { white-space: nowrap; }
.hd-info small { display: block; font-size: .82rem; line-height: 1.5; color: var(--text-muted); }
.hd-act { display: flex; align-items: center; gap: 1.1rem; justify-self: end; }
.hd-act .hd-btn { white-space: nowrap; }
.hd-okay { display: inline-flex; align-items: center; gap: .3rem; font-size: .92rem; font-weight: 600; color: var(--text-strong); white-space: nowrap; }
.hd-ck-i { width: 1.1rem; height: 1.1rem; color: var(--ui); }
.hd-again { display: inline-flex; align-items: center; min-height: 2.5rem; font-size: .92rem; color: var(--link); text-decoration: none; white-space: nowrap; }
.hd-again:hover { text-decoration: underline; }
.hd-sk { display: block; width: 11rem; max-width: 100%; height: 1.1rem; border-radius: 6px; background: var(--chip-bg); }
.hd-sk-b { width: 7.4rem; height: 2.5rem; border-radius: var(--radius); }
.hd-sub { margin: 0 0 .9rem; font-size: .88rem; line-height: 1.6; color: var(--text-muted); }
/* Buttons: solid = the one thing to do next, outlined = the others, plain links = the rest */
.hd-btn { display: inline-flex; align-items: center; justify-content: center; gap: .3rem; min-height: 2.5rem; padding: 0 1.1rem; border: 1px solid var(--border); border-radius: var(--radius); background: none; color: var(--ui); font: inherit; font-size: .92rem; font-weight: 600; text-decoration: none; cursor: pointer; }
.hd-btn:hover { border-color: var(--ui); }
.hd-btn.on { background: var(--ui); border-color: var(--ui); color: var(--ui-on); }
.hd-cont h2 { font-size: 1.05rem; margin: 0 0 .3rem; padding: 0; border: 0; color: var(--text-strong); }
.hd-navc { display: flex; align-items: center; gap: .65rem; min-height: 3.6rem; padding: .55rem 0; color: var(--text); text-decoration: none; }
.hd-navc + .hd-navc { border-top: 1px solid var(--border); }
.hd-navc:hover b, .hd-navc:hover > i { color: var(--ui); text-decoration: underline; }
.hd-ic { flex: none; width: 1.25rem; height: 1.25rem; color: var(--ui); }
.hd-navc > span { flex: 1; min-width: 0; }
.hd-navc b { display: block; font-size: .98rem; line-height: 1.5; color: var(--text-strong); }
.hd-navc small { display: block; overflow: hidden; font-size: .82rem; color: var(--text-muted); text-overflow: ellipsis; white-space: nowrap; }
.hd-navc > i { flex: none; font-size: .92rem; font-style: normal; font-weight: 600; color: var(--ui); }
/* 学习进度: figures left, the week's bars right, the question bank and the share button below */
.hd-prog-h { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin-bottom: .8rem; }
.hd-prog-h h2 { margin: 0; }
.hd-more { display: inline-flex; align-items: center; gap: .3rem; font-size: .9rem; font-weight: 600; color: var(--ui); text-decoration: none; white-space: nowrap; }
.hd-more:hover { text-decoration: underline; }
.hd-prog-b { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 14rem); gap: 1rem 2rem; align-items: end; }
.hd-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(6.4rem, auto)); justify-content: start; gap: .8rem 2.2rem; margin: 0; }
.hd-stats dt { font-size: .82rem; color: var(--text-muted); }
.hd-stats dd { white-space: nowrap; margin: .1rem 0 0; font-size: 1rem; font-weight: 600; line-height: 1.6; color: var(--text-strong); }
.hd-stats dd b { font-size: 1.5rem; font-variant-numeric: tabular-nums; }
.hd-stats small { display: block; font-size: .8rem; color: var(--text-muted); }
.hd-ck { color: var(--text-muted); font-weight: 400; }
.hd-ck.on { color: var(--text-strong); font-weight: 600; }
.hd-week { display: grid; grid-template-columns: repeat(7, 1fr); gap: .4rem; margin: 0 0 .3rem; }
.hd-week > span { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 3.8rem; }
.hd-week small { font-size: .7rem; line-height: 1.5; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.hd-week i { flex: none; width: 100%; border-radius: 3px 3px 0 0; background: var(--ui); opacity: .6; }
.hd-week .now i { opacity: 1; }
.hd-week .now em, .hd-week .now small { color: var(--text-strong); font-weight: 700; }
.hd-week em { width: 100%; padding-top: .2rem; border-top: 1px solid var(--border); text-align: center; font-style: normal; font-size: .72rem; line-height: 1.3; color: var(--text-muted); }
.hd-cap { margin: 0; font-size: .78rem; color: var(--text-muted); }
.hd-prog-f { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .8rem 1.5rem; margin-top: .9rem; padding-top: .8rem; border-top: 1px solid var(--border); }
/* A reader who has only opened lessons: one card above the introduction */
.hd-go ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .6rem; }
.hd-go li { margin: 0; }
.hd-go a { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .8rem 1rem; border: 1px solid var(--border); border-radius: var(--radius); color: var(--text); text-decoration: none; }
.hd-go a b { display: block; font-size: 1.02rem; line-height: 1.5; color: var(--text-strong); }
.hd-go a small { display: block; margin-top: .15rem; font-size: .85rem; color: var(--text-muted); }
.hd-go a i { flex: none; font-style: normal; color: var(--ui); }
.hd-go a.hd-first { background: var(--ui-soft); border-color: transparent; padding: 1.1rem 1rem; }
.hd-go a.hd-first:hover { border-color: var(--ui); }
.hd-go a.hd-first i { padding: .5rem 1rem; border-radius: var(--radius); background: var(--ui); color: var(--ui-on); font-weight: 600; font-size: .92rem; white-space: nowrap; }
@media (max-width: 1100px) { .hd-prog-b { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .hd-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
/* Phones: a task's name over what there is of it, its button at the side; the question about the exam, while unanswered, goes last. Things to tap: 44px. */
@media (max-width: 768px) { #home-dash { padding-top: .8rem; } #home-dash h1 { font-size: 1.4rem; margin-bottom: .8rem; } .hd-grid { gap: 1.25rem; } .hd-card { padding: 1rem; } .hd-go a, .hd-go a.hd-first { gap: .6rem; padding: .8rem; } .hd-go a b { font-size: .98rem; } .hd-go a.hd-first i { padding: .45rem .75rem; } }
@media (max-width: 600px) {
  .hd-btn, .hd-pick button, .hd-again, button.hd-share { min-height: 44px; }
  .hd-ask .hd-pick:has(> :nth-child(5)):not(:has(> hr)) { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); flex: 1 1 100%; width: 100%; min-width: 0; }
  .hd-ask .hd-pick button { min-width: 0; padding-inline: 0; }
  .hd-task, html[lang="en"] .hd-task { grid-template-columns: minmax(0, 1fr) auto; gap: .1rem .8rem; }
  .hd-act { grid-column: 2; grid-row: 1; }
  .hd-info { grid-column: 1 / -1; }
  .hd-act .hd-btn { padding: 0 .9rem; }
  .hd-task h3 { white-space: normal; line-height: 1.3; }
  .hd-task h3 span { min-width: 0; }
  .hd-oth button, .hd-oth li a { min-height: 44px; }
  .hd-oth li { grid-template-columns: minmax(0, 1fr) auto; padding: .35rem 0; }
  .hd-oth li span { grid-column: 1; }
  .hd-oth li a { grid-column: 2; grid-row: 1 / span 2; }
  html[lang="en"] .hd-task { column-gap: .5rem; }
  html[lang="en"] .hd-task h3 { gap: .5rem; font-size: .92rem; }
  html[lang="en"] .hd-ar { display: none; }
  html[lang="en"] .hd-act .hd-btn { padding: 0 .75rem; }
  .hd-task:has(.hd-again) .hd-act { display: contents; }   /* done: the tick beside the name, the link under it */
  .hd-task:has(.hd-again) .hd-info { grid-column: 1; }
  .hd-task .hd-okay { grid-column: 2; grid-row: 1; justify-self: end; }
  .hd-task .hd-again { grid-column: 2; grid-row: 2; justify-self: end; }
  @media (max-width: 350px) { .hd-task h3 { gap: .45rem; font-size: .92rem; } .hd-act .hd-btn { padding: 0 .65rem; } }
  .hd-goal-t > div { min-width: 0; }
  .hd-goal .hd-ex { gap: 0 .45rem; margin: 0; font-size: .88rem; }
  .hd-ex strong { font-size: 1.35rem; }
  .hd-j { display: none; }
  .hd-when { gap: 0 .9rem; font-size: .84rem; }
  .hd-when a, .hd-when button { min-height: 44px; }
  .hd-goal-t { gap: 0 .8rem; }
  .hd-cd { grid-row: 1; font-size: .74rem; }
  .hd-when { grid-column: 1 / -1; }
  .hd-prep { grid-template-columns: minmax(0, 1fr); gap: .5rem; margin-top: 0; }
  .hd-prep > div { gap: .1rem .6rem; }
  .hd-prep h3, .hd-prep p { font-size: .86rem; line-height: 1.5; }
  html[lang="en"] .hd-prep :is(h3, p) { font-size: .78rem; }
  html[lang="en"] .hd-prep small { font-size: .7rem; }
  .hd-cast { min-height: 0; grid-template-columns: minmax(0, 1fr) auto; gap: 0 .5rem; margin-top: .6rem; padding-top: .1rem; font-size: .83rem; line-height: 1.45; }
  .hd-cast small { grid-column: 1 / -1; grid-row: 2; font-size: .82rem; line-height: 1.5; }
  .hd-cast .hd-adj { grid-column: 2; min-height: 44px; }
  .hd-navc small { white-space: normal; }
  .hd-cd b { margin: 0 .05rem; font-size: 1.9rem; }
  .hd-more { display: inline-flex; align-items: center; min-height: 44px; }
  .hd-prog-h { align-items: center; margin-bottom: .3rem; }
}
.home-hero {
  display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr); grid-template-areas: "copy note" "actions note"; grid-template-rows: auto 1fr; gap: 0 2.6rem; align-items: start;
  padding: 2.2rem 0 2.4rem; border-bottom: 1px solid var(--border); margin-bottom: 2.2rem;
}
.home-hero h1 { font-size: 1.75rem; line-height: 1.35; margin: 0 0 .9rem; border: none; padding: 0; color: var(--text-strong); }
.home-intro { font-size: .98rem; color: var(--text-muted); margin: 0 0 1.4rem; line-height: 1.75; }
.home-intro strong { color: var(--text-strong); font-weight: 600; }
.hero-copy { grid-area: copy; }
.hero-note, .home-try { grid-area: note; }
.hero-note[hidden], .home-try[hidden] { display: none; }
article .home-try { margin: 1.6rem 0; }
.home-try { --try-ok: #1a7f4b; --try-ok-bg: rgba(26,127,75,.10); --try-bad: #c0263e; --try-bad-bg: rgba(192,38,62,.08); padding: 1rem 1.2rem 1.1rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); }
html.theme-dark .home-try { --try-ok: #4cc98a; --try-ok-bg: rgba(76,201,138,.14); --try-bad: #ff6b81; --try-bad-bg: rgba(255,107,129,.12); }
@media (prefers-color-scheme: dark) { :root:not(.theme-light) .home-try { --try-ok: #4cc98a; --try-ok-bg: rgba(76,201,138,.14); --try-bad: #ff6b81; --try-bad-bg: rgba(255,107,129,.12); } }
.try-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .3rem .8rem; margin-bottom: .7rem; }
.try-lead { font-size: .85rem; color: var(--text-muted); white-space: nowrap; }
.try-fill { color: var(--accent); font-weight: 700; }
.try-lvs { display: flex; gap: .25rem; }
.try-lv { min-width: 2.3rem; min-height: 2rem; padding: 0 .4rem; border: 1px solid transparent; border-radius: var(--radius); background: none; color: var(--text-muted); font: inherit; font-size: .82rem; font-weight: 600; cursor: pointer; }
.try-lv:hover { color: var(--ui); }
.try-lv[aria-pressed="true"] { border-color: var(--ui); color: var(--ui); }
.try-stem { margin: 0 0 .2rem; font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", "Noto Serif CJK JP", "Source Han Serif JP", serif; font-size: 1.3rem; line-height: 2.5rem; color: var(--text-strong); }
.try-stem rt { font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif; font-size: .45em; }
.try-blank { color: var(--accent); white-space: nowrap; }
.try-tr { margin: 0 0 .5rem; font-size: .92rem; color: var(--text-muted); }
.try-opts { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; margin-top: .6rem; }
.try-opts-1 { grid-template-columns: 1fr; }
.try-opt { display: flex; align-items: center; gap: .6rem; min-height: 46px; padding: .4rem .7rem; border: 1.5px solid var(--border); border-radius: var(--radius); background: var(--bg); color: var(--text); font: inherit; font-size: 1.02rem; text-align: left; cursor: pointer; }
.try-opt:hover:not(:disabled) { border-color: var(--ui); }
.try-opt:disabled { cursor: default; }
.try-num { flex: none; width: 1.5rem; height: 1.5rem; border: 1px solid var(--border); border-radius: 50%; font-size: .78rem; line-height: 1.45rem; text-align: center; color: var(--text-muted); }
.try-opt.try-ok { border-color: var(--try-ok); background: var(--try-ok-bg); }
.try-opt.try-ok .try-num { background: var(--try-ok); border-color: var(--try-ok); color: var(--card-bg); }
.try-opt.try-bad { border-color: var(--try-bad); background: var(--try-bad-bg); }
.try-opt.try-bad .try-num { background: var(--try-bad); border-color: var(--try-bad); color: var(--card-bg); }
.try-opt.try-off { opacity: .6; }
.try-res { margin-top: .9rem; font-size: .92rem; line-height: 1.7; }
.try-verdict { margin: 0 0 .4rem; font-weight: 700; }
.try-verdict.ok { color: var(--try-ok); }
.try-verdict.bad { color: var(--try-bad); }
.try-mine { margin: 0 0 .6rem; padding: .5rem .7rem; border-left: 3px solid var(--try-bad); background: var(--try-bad-bg); border-radius: 0 var(--radius) var(--radius) 0; }
.try-mine b { margin-right: .6em; font-weight: 600; }
.try-why { display: grid; grid-template-columns: max-content 1fr; gap: .35rem .8rem; margin: 0 0 .9rem; }
.try-k { color: var(--text-muted); font-size: .85em; padding-top: .12em; white-space: nowrap; }
.try-all { grid-column: 1 / -1; }
.try-next { display: flex; align-items: center; flex-wrap: wrap; gap: .6rem 1rem; margin: 0; }
.try-next .btn-primary { display: inline-block; padding: .55rem 1.1rem; border-radius: var(--radius); background: var(--ui); color: var(--ui-on); font-weight: 600; text-decoration: none; }
.try-next .btn-primary:hover { opacity: .9; }
.try-lesson { color: var(--link); text-underline-offset: 3px; }
.home-actions { grid-area: actions; display: flex; align-items: center; gap: .7rem; flex-wrap: wrap; }
.home-actions a { display: inline-block; padding: .55rem 1.25rem; border-radius: var(--radius); font-size: .95rem; font-weight: 600; text-decoration: none; border: 1px solid transparent; }
.home-actions .btn-primary { background: var(--ui); border-color: var(--ui); color: var(--ui-on); }
.home-actions .btn-primary:hover { opacity: .9; }
.home-actions .btn-secondary { border-color: var(--border); color: var(--text-strong); }
.home-actions .btn-secondary:hover { border-color: var(--ui); }
.home-actions .btn-quiet { padding-left: .4rem; padding-right: .4rem; color: var(--link); font-weight: 500; text-decoration: underline; text-underline-offset: 3px; }
.has-pick.home-hero { grid-template-columns: minmax(0, 1fr); grid-template-areas: "copy" "note"; gap: 1.4rem; }
.has-pick .home-actions { display: none; }
.has-pick .home-try, .has-pick .hero-note { max-width: 36rem; }
.pick { margin: 1.3rem 0 .4rem; }
.pick-q { font-size: 1.15rem; font-weight: 700; color: var(--text-strong); margin: 0 0 .7rem; }
.pick-lvs { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .5rem; }
.pick-lv { display: flex; flex-direction: column; align-items: flex-start; gap: .15rem; padding: .75rem .8rem .7rem; border: 1.5px solid var(--border); border-radius: 12px; background: var(--card-bg); color: var(--text); text-decoration: none; min-height: 44px; position: relative; }
.pick-lv:hover, .pick-lv:focus-visible { border-color: var(--ui); box-shadow: 0 0 0 1px var(--ui) inset; }
.pick-lv b { font-size: 1.35rem; line-height: 1.1; color: var(--text-strong); }
.pick-lv .pick-n { font-size: .85rem; font-weight: 600; color: var(--text); }
.pick-lv .pick-d { font-size: .75rem; line-height: 1.35; color: var(--text-muted); }
.pick-lv.pick-last { border-color: var(--ui); }
.pick-tag { position: absolute; top: .45rem; right: .5rem; font-size: .68rem; font-weight: 600; color: var(--ui); }
.pick-more { margin: .7rem 0 0; font-size: .88rem; color: var(--text-muted); }
.pick-more a { color: var(--link); text-underline-offset: 3px; }
@media (max-width: 860px) {
  .has-pick.home-hero { grid-template-areas: "copy" "note"; }
  .pick-lvs { grid-template-columns: 1fr; }
  .pick-lv { flex-direction: row; align-items: baseline; gap: .7rem; padding: .8rem 1rem; }
  .pick-lv b { font-size: 1.25rem; min-width: 2.2rem; }
  .pick-lv .pick-d { margin-left: auto; text-align: right; }
  .pick-tag { position: static; order: 5; }
}
/* The sentence, on ruled paper, marked in red pen */
.hero-note { margin: 0; padding: 1.1rem 1.5rem 1.2rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); }
.hero-ja, .hero-tr { margin: 0; background-image: linear-gradient(to bottom, transparent calc(100% - 1px), var(--border) calc(100% - 1px)); background-repeat: repeat-y; }
.hero-ja { font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", "Noto Serif CJK JP", "Source Han Serif JP", serif; font-size: 1.45rem; line-height: 3.1rem; background-size: 100% 3.1rem; color: var(--text-strong); }
.hero-ja rt { font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif; font-size: .42em; }
.hero-ja strong { color: var(--accent); font-weight: 700; text-decoration: underline wavy var(--accent); text-decoration-thickness: 1.5px; text-underline-offset: .3em; }
.hero-tr { font-size: .95rem; line-height: 2.3rem; background-size: 100% 2.3rem; color: var(--text-muted); }
.hero-note figcaption { margin-top: .9rem; font-size: .88rem; line-height: 1.65; color: var(--text); }
.hero-note figcaption b { color: var(--accent); margin-right: .5em; font-size: 1.05em; }
@media (max-width: 860px) {
  .home-hero { grid-template-columns: minmax(0, 1fr); grid-template-areas: "copy" "note" "actions"; gap: 1rem; padding: .6rem 0 1.6rem; margin-bottom: 1.6rem; }
  .home-hero h1 { margin-bottom: .5rem; }
  .home-try { padding: .8rem .9rem 1rem; }
  .try-stem { font-size: 1.18rem; line-height: 2.3rem; }
  .home-hero h1 { font-size: 1.4rem; }
  .home-intro { font-size: .9rem; margin-bottom: 0; }
  .hero-note { padding: .8rem 1.1rem 1rem; }
  .hero-ja { font-size: 1.18rem; line-height: 2.7rem; background-size: 100% 2.7rem; }
  table.practice-index { font-size: .86rem; table-layout: fixed; width: 100%; }
  table.practice-index th, table.practice-index td { padding: .55rem .15rem; }
  table.practice-index thead th { font-size: .68rem; }
  table.practice-index tbody th, table.practice-index thead th:first-child { width: 2.9rem; }
}
/* Phones, every page: the top bar already says where you are */
@media (max-width: 768px) {
  h1 { font-size: 1.45rem; margin-bottom: .8rem; }
  h2 { font-size: 1.25rem; margin-top: 1.8rem; }
  .breadcrumb, .prev-next-top { display: none !important; }
  .seo-lead { font-size: .95rem; margin-bottom: 1.2rem; }
  table.word-table { font-size: .85rem; }
  table.word-table td:first-child { font-size: 1rem; }
  table.word-table td:nth-child(2) { white-space: nowrap; font-size: .8rem; }
  table.word-table th, table.word-table td { padding-left: .45rem; padding-right: .45rem; }
  /* Word tables stack: word + reading on one line, the meaning below it. */
  table.word-table, table.word-table tbody { display: block; }
  table.word-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  table.word-table tr { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: .7rem; align-items: baseline; padding: .55rem .15rem; border-bottom: 1px solid var(--border); background: none; }
  table.word-table td { border: 0; padding: 0; min-width: 0; }
  table.word-table td:nth-child(2) { white-space: normal; }
  table.word-table td:nth-child(3) { grid-column: 1 / -1; margin-top: .15rem; }
}
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.home-practice h2 { font-size: 1.35rem; margin: 0 0 .5rem; color: var(--text-strong); }
.home-practice-lead { color: var(--text-muted); margin: 0 0 1rem; line-height: 1.7; max-width: 46em; }
/* Practice as the contents page of a workbook: levels down, kinds across */
table.practice-index { margin: 0 0 2.4rem; font-size: .92rem; border: 0; }
table.practice-index th, table.practice-index td { border: 0; border-bottom: 1px solid var(--border); padding: .6rem .8rem; background: none !important; text-align: left; white-space: nowrap; }
table.practice-index thead th { font-size: .8rem; font-weight: 500; color: var(--text-muted); border-bottom-color: var(--text-muted); }
table.practice-index tbody th { width: 1%; padding-left: 0; }
table.practice-index .num { text-align: right; font-variant-numeric: tabular-nums; color: var(--text-muted); }
table.practice-index td a { text-decoration: none; font-weight: 500; }
table.practice-index td a:hover { text-decoration: underline; text-underline-offset: 3px; }
table.practice-index td.none { color: var(--text-subtle); }
table.practice-index .level-tag { margin: 0; }
table.practice-index tbody tr:hover td, table.practice-index tbody tr:hover th { background: var(--ui-soft) !important; }
.home-levels h2, .home-howto h2 {
  font-size: 1.35rem; margin: 2rem 0 1rem; color: var(--text-strong);
}
/* Levels: the next page of the same index, a line each */
.level-grid { display: grid; grid-template-columns: 1fr; margin: .6rem 0 2.4rem; border-top: 1px solid var(--text-muted); }
.level-card { display: grid; grid-template-columns: 10.5rem 1fr; gap: .1rem 1.2rem; align-items: baseline; padding: 1rem .2rem; border-bottom: 1px solid var(--border); text-decoration: none; color: inherit; }
.level-card:hover { background: var(--ui-soft); }
.level-card:hover h3 { text-decoration: underline; text-underline-offset: 3px; }
.level-head { grid-row: 1 / span 2; display: flex; align-items: center; gap: .6rem; }
.level-head .level-tag { margin-bottom: 0; }
.level-range { font-size: .8rem; color: var(--text-muted); white-space: nowrap; }
@media (max-width: 640px) {
  .level-card { grid-template-columns: 1fr; }
  .level-head { grid-row: auto; margin-bottom: .2rem; }
}
/* The seal: a level, stamped in vermilion. The one loud mark on a page. */
.level-tag, .seal-mark {
  display: inline-block; border: 1.5px solid var(--accent); color: var(--accent); background: none;
  border-radius: 3px; font-weight: 700; line-height: 1;
}
.level-tag { padding: .22rem .42rem .2rem; font-size: .8rem; letter-spacing: .04em; margin-bottom: .9rem; }
.seal-mark {
  writing-mode: vertical-rl; margin-right: .55rem; padding: .22rem .16rem; font-size: .62rem; letter-spacing: .08em; vertical-align: -.5em;
  font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", serif;
}
.ico { width: 1em; height: 1em; vertical-align: -.13em; margin-right: .35em; color: var(--text-muted); flex: none; }

.level-card h3 { font-size: 1.05rem; margin: 0; color: var(--link); }
.level-card p { font-size: .9rem; color: var(--text-muted); line-height: 1.6; margin: 0; }
.home-howto p {
  color: var(--text-muted); line-height: 1.75;
  margin: .6rem 0;
}
.home-howto a {
  color: var(--link); text-decoration: underline;
  text-underline-offset: 2px;
}
.home-howto a:hover { text-decoration: underline; text-decoration-thickness: 2px; }

/* ─── Dark mode: "sumi" ───
   Ink-black paper, paper-coloured text, the same vermilion pen and an ink
   that turns into paper: primary buttons are paper on ink, links a washed
   indigo so they still read apart from body text. Everything else follows
   from the tokens, so the rules below stay few. Written once (DARK_VARS /
   darkRules) for both the OS preference and the manual choice. */
@media (prefers-color-scheme: dark) {
  :root:not(.theme-light) {${DARK_VARS}}
${darkRules(':root:not(.theme-light)')}
}
html.theme-dark {${DARK_VARS}}
${darkRules('html.theme-dark')}

/* ─── Search (command palette) ─── */
#search-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,.45); display: flex; align-items: flex-start; justify-content: center; padding: max(12vh, calc(1rem + var(--sat))) calc(1rem + var(--sar)) calc(1rem + var(--sab)) calc(1rem + var(--sal)); }
#search-overlay[hidden] { display: none; }
#search-box { width: 100%; max-width: 560px; max-height: 70vh; display: flex; flex-direction: column; overflow: hidden; background: var(--card-bg); color: inherit; border: 1px solid var(--border); border-radius: var(--radius-xl); box-shadow: var(--shadow-lg); }
#search-input { border: none; outline: none; background: transparent; color: inherit; font-size: 1.05rem; padding: 1rem 1.2rem; border-bottom: 1px solid var(--border); }
#search-results { list-style: none; margin: 0; padding: .4rem; overflow-y: auto; }
#search-results a { display: flex; align-items: baseline; gap: .6rem; padding: .55rem .7rem; border-radius: var(--radius-lg); text-decoration: none; color: inherit; }
#search-results a.sel, #search-results a:hover { background: var(--ui); color: var(--ui-on); }
#search-results a.sel .sr-lvl, #search-results a:hover .sr-lvl { background: color-mix(in srgb, var(--ui-on) 25%, transparent); color: var(--ui-on); }
.sr-lvl { flex-shrink: 0; font-size: .7rem; font-weight: 700; background: var(--ui); color: var(--ui-on); padding: .1rem .4rem; border-radius: var(--radius-sm); }
.sr-title { font-weight: 600; }
.sr-pts { font-size: .8rem; opacity: .6; margin-left: auto; text-align: right; }
.search-empty { padding: 1rem 1.2rem; opacity: .6; }
#search-hint { font-size: .72rem; opacity: .55; padding: .5rem 1.2rem; border-top: 1px solid var(--border); }
@media (max-width: 600px) { #search-hint { display: none; } #search-overlay { padding: max(6vh, calc(.6rem + var(--sat))) calc(.6rem + var(--sar)) calc(1rem + var(--sab)) calc(.6rem + var(--sal)); } }

/* Desktop top-right quick controls (injected by settings-modal.js). On
   mobile the sidebar toolbar + settings modal take over, so the bar hides and
   the toolbar's search / AI / settings buttons only show there. */
/* The cluster sits on its own frosted backing so page text scrolling under
   it never shows through between the pills. */
#top-controls {
  position: fixed; top: calc(.5rem + var(--sat)); right: calc(1rem + var(--sar));
  display: flex; align-items: center; gap: .4rem; z-index: 200;
  padding: .3rem; border-radius: var(--radius-xl);
  background: color-mix(in srgb, var(--bg) 90%, transparent);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  border: 1px solid var(--border); box-shadow: var(--shadow-sm);
}
#top-controls .tc-pill { box-shadow: none; }
.tc-pill {
  background: var(--card-bg); color: inherit; font: inherit; font-size: .8rem;
  padding: .4rem .8rem; border-radius: var(--radius);
  border: 1px solid var(--border); box-shadow: var(--shadow-sm);
  cursor: pointer; line-height: 1.2;
}
.tc-pill:hover { border-color: var(--ui); }
.tc-pill input { margin: 0 .3rem 0 0; vertical-align: -1px; }
.tc-icon { padding: .38rem .55rem; display: inline-flex; align-items: center; }
.tc-icon svg, #settings-box .js-theme-btn svg { width: 17px; height: 17px; display: block; }
/* Furigana button: the word itself in the top bar, a kana over a kanji in the phone bar. Off = struck through / kana faded. */
.tc-ruby[aria-pressed="true"] { color: var(--ui); border-color: var(--ui); }
.tc-ruby[aria-pressed="false"] { color: var(--text-muted); }
.tc-ruby[aria-pressed="false"] .ruby-ico > span { opacity: .2; }
.tc-ruby.tc-icon { padding-top: .22rem; padding-bottom: .22rem; }
.tc-ruby .ruby-ico { font-size: 13px; }
.tc-ruby .ruby-ico > span { font-size: 8px; margin-bottom: 0; }
/* the furigana button stays in the bars on practice pages only; everywhere else the switch is in the settings dialog */
body:not(:has(#quiz-app)) .m-btn.js-ruby-btn { display: none; }
.ruby-ico { display: inline-flex; flex-direction: column; align-items: center; font-size: 15px; line-height: 1; font-weight: 600; }
.ruby-ico > span { font-size: 9px; line-height: 1; margin-bottom: 1px; font-weight: 400; }
.m-btn.js-ruby-btn[aria-pressed="true"] { color: var(--ui); }
.m-btn.js-ruby-btn[aria-pressed="false"] .ruby-ico > span { opacity: .2; }
/* Theme picker: five swatch buttons, in the settings modal and in the
   top-bar menu. Swatches show each theme's own page and text colours. */
.settings-row-theme > div { flex: 1; }
.theme-choices { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .6rem; }
.theme-choice {
  display: inline-flex; align-items: center; gap: .4rem;
  padding: .3rem .65rem .3rem .4rem; font: inherit; font-size: .82rem; color: inherit;
  background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-pill); cursor: pointer;
}
.theme-choice:hover { border-color: var(--ui); }
.theme-choice[aria-checked="true"] { border-color: var(--ui); box-shadow: 0 0 0 1px var(--ui); }
.theme-swatch { width: 1.05rem; height: 1.05rem; border-radius: 50%; border: 1px solid rgba(0,0,0,.25); flex: none; }
.sw-auto { background: linear-gradient(135deg, #eaf2fe 50%, #14141e 50%); }
.sw-blue { background: linear-gradient(135deg, #ffffff 50%, #2463d6 50%); }
.sw-white { background: #ffffff; }
.sw-light { background: #f6f4ef; }
.sw-sepia { background: #ece3cf; }
.sw-dark { background: #14141e; }
#theme-menu {
  position: absolute; top: calc(100% + .4rem); right: 0;
  background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md); padding: .5rem;
}
#theme-menu .theme-choices { flex-direction: column; margin: 0; }
#theme-menu .theme-choice { border-color: transparent; border-radius: var(--radius); }
#theme-menu .theme-choice[aria-checked="true"] { border-color: var(--ui); box-shadow: none; }
.tc-lang { font-weight: 700; }
/* Share menu (settings-modal.js jpShare): copy link + a few networks; on
   touch devices the system share sheet is used instead. */
#share-menu { position: fixed; z-index: 2100; /* over the kana quiz (2000) */ min-width: 11rem; background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-md); padding: .35rem; display: flex; flex-direction: column; }
#share-menu button, #share-menu a { display: block; text-align: left; padding: .45rem .7rem; border-radius: var(--radius); font: inherit; font-size: .88rem; color: inherit; background: none; border: 0; cursor: pointer; text-decoration: none; }
#share-menu button:hover, #share-menu a:hover { background: rgba(127,127,127,.16); }
#share-menu .sm-ok { color: var(--ui); }
#share-menu .sm-hint { font-size: .8rem; color: var(--text-muted); padding: .45rem .7rem; max-width: 15rem; line-height: 1.5; }
#share-menu .sm-qr { width: 13rem; margin: .5rem auto .2rem; padding: .4rem; background: #fff; border-radius: var(--radius); }
#share-menu .sm-qr svg { display: block; width: 100%; height: auto; }
#share-menu .sm-manual { font: inherit; font-size: .8rem; margin: .3rem; padding: .3rem; width: 15rem; }
body.ai-open #tc-ai { border-color: var(--ui); box-shadow: 0 0 0 2px var(--ui-soft); }
@media (min-width: 769px) { .nav-tool-extra { display: none; } }
@media (max-width: 768px) { #top-controls { display: none; } }
/* The frame on a wide screen (aileen, 2026-12-18): a header across the whole page with room of its own —
   sidebar button, logo and level selector at the left (the sidebar's .nav-tools row, which is position:
   fixed already), search / language / furigana / discussion / account at the right (#top-controls, no
   longer a floating capsule over the text). The sidebar and the page both start below it; nothing is laid
   over the text. Before this the controls floated over the top right corner and each page left room by
   hand. Phones keep their own top bar (#m-bar). Pages without the sidebar are untouched. */
@media (min-width: 769px) {
  :root { --head-h: calc(60px + var(--sat)); }
  html { scroll-padding-top: calc(var(--head-h) + .5rem); }
  body:has(#sidebar) { padding-top: var(--head-h); }
  /* below the sidebar (z 100): its .nav-tools row, which is the header's left end, lives in that layer */
  body:has(#sidebar)::before { content: ""; position: fixed; top: 0; left: 0; right: 0; z-index: 95; height: var(--head-h); box-sizing: border-box; background: var(--bg); border-bottom: 1px solid var(--border); }
  #sidebar { top: var(--head-h); }
  #sidebar .nav-scroll { padding-top: .5rem; }
  #sidebar .nav-tools, #sidebar.collapsed .nav-tools, #sidebar:not(.collapsed) .nav-tools { width: auto; height: var(--head-h); padding: var(--sat) .5rem 0 calc(.75rem + var(--sal)); gap: .25rem; background: none; border-bottom: 0; transition: none; }
  #sidebar #menu-toggle { background: transparent; box-shadow: none; }
  #sidebar #menu-toggle:hover { background: var(--sidebar-hover-bg); }
  #sidebar .nav-header, #sidebar.collapsed .nav-header, html.pg-scrolled #sidebar.collapsed .nav-header { margin: 0 .6rem 0 .35rem; color: var(--text-strong); opacity: 1; visibility: visible; pointer-events: auto; }
  /* the level selector in the header: one button, its list dropping down */
  #sidebar .nav-tools .sb-lvl { position: relative; margin: 0 0 0 .4rem; border-radius: var(--radius); background: none; box-shadow: none; }
  #sidebar .nav-tools .sb-lvb { gap: .5rem; width: auto; min-height: 2.5rem; padding: 0 .7rem 0 .8rem; border: 1px solid var(--border); border-radius: var(--radius); white-space: nowrap; }
  #sidebar .nav-tools .sb-lvb:hover, #sidebar .nav-tools .sb-lvb[aria-expanded="true"] { border-color: var(--ui); }
  #sidebar .nav-tools .sb-lvb[aria-expanded="true"] { outline: none; }   /* the ink border says it already */
  #sidebar .nav-tools .sb-lvb small { display: none; }
  #sidebar .nav-tools .sb-lvb b { font-size: .95rem; }
  #sidebar .nav-tools .sb-tabs { position: absolute; top: calc(100% + .4rem); left: 0; min-width: 100%; box-sizing: border-box; padding: .3rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); box-shadow: var(--shadow-md); }
  #sidebar .nav-tools .sb-tabs button { padding: .3rem .5rem; font-size: .9rem; white-space: nowrap; }
  /* the right end: plain buttons in the header, not a capsule */
  #top-controls { top: 0; right: calc(1rem + var(--sar)); height: var(--head-h); box-sizing: border-box; padding: var(--sat) 0 0; gap: .25rem; border: 0; border-radius: 0; background: none; -webkit-backdrop-filter: none; backdrop-filter: none; box-shadow: none; }
  #top-controls .tc-pill { display: inline-flex; align-items: center; min-height: 2.5rem; box-sizing: border-box; border-color: transparent; background: none; font-size: .86rem; }
  #top-controls .tc-pill:hover { border-color: transparent; background: var(--ui-soft); }
  #top-controls .tc-icon { min-width: 2.5rem; justify-content: center; }
  #top-controls .tc-ruby[aria-pressed="true"] { border-color: transparent; background: var(--ui-soft); }
  #top-controls .tc-ruby .ruby-ico { font-size: 16px; }
  #top-controls .tc-ruby .ruby-ico > span { font-size: 9px; margin-bottom: 1px; }
  /* the language selector: globe, the language the page is in, a chevron; its menu drops under it */
  #top-controls .tc-langsel { position: relative; display: inline-flex; }
  #top-controls .tc-lang { gap: .4rem; padding: 0 .65rem; font-weight: 600; white-space: nowrap; }
  #top-controls .tc-lang svg { flex: none; width: 17px; height: 17px; }
  #top-controls .tc-lang .tc-chev { width: 13px; height: 13px; opacity: .65; transition: transform var(--transition-fast, .15s); }
  #top-controls .tc-lang[aria-expanded="true"] { background: var(--ui-soft); }
  #top-controls .tc-lang[aria-expanded="true"] .tc-chev { transform: rotate(180deg); }
  .tc-lang-menu { position: absolute; top: calc(100% + .1rem); right: 0; z-index: 5; min-width: 10.5rem; padding: .35rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); box-shadow: var(--shadow-md); }
  .tc-lang-menu[hidden] { display: none; }
  .tc-lang-menu button { display: flex; align-items: center; justify-content: space-between; gap: 1rem; width: 100%; min-height: 2.5rem; padding: 0 .7rem; border: 0; border-radius: var(--radius); background: none; color: var(--text); font: inherit; font-size: .9rem; text-align: left; white-space: nowrap; cursor: pointer; }
  .tc-lang-menu button:hover, .tc-lang-menu button:focus-visible { background: var(--ui-soft); outline: none; }
  .tc-lang-menu .tc-check { visibility: hidden; color: var(--ui); }
  .tc-lang-menu [aria-checked="true"] { font-weight: 600; }
  .tc-lang-menu [aria-checked="true"] .tc-check { visibility: visible; }
  /* the page no longer leaves room for the floating logo while the sidebar is closed */
  body.sidebar-collapsed #content { padding-top: 2rem; }
  #content h2[id] { scroll-margin-top: .5rem; }
  /* bars that stick while the page scrolls stop under the header */
  html .q-mockbar, html .ar-bar { top: var(--head-h); }
  html .q-mgrid > .q-sheet, html .q-mgrid > .q-sheet[hidden] { top: calc(var(--head-h) + 4.4rem); }
  html .sp-bar { top: calc(var(--head-h) + 8px); }
}
/* between a tablet and a small laptop both ends are short of room: the level shows as its code, the links as icons */
@media (min-width: 769px) and (max-width: 940px) {
  #sidebar .nav-tools .sb-lvb b span { display: none; }
  #sidebar .nav-header, #sidebar.collapsed .nav-header, html.pg-scrolled #sidebar.collapsed .nav-header { margin-right: .2rem; }
  #top-controls { right: calc(.5rem + var(--sar)); gap: 0; }
}

/* Settings modal */
#settings-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,.45); display: flex; align-items: flex-start; justify-content: center; padding: max(10vh, calc(1rem + var(--sat))) calc(1rem + var(--sar)) calc(1rem + var(--sab)) calc(1rem + var(--sal)); }
#settings-overlay[hidden] { display: none; }
#settings-box { width: 100%; max-width: 500px; max-height: 84vh; overflow-y: auto; background: var(--card-bg); color: inherit; border: 1px solid var(--border); border-radius: var(--radius-xl); box-shadow: var(--shadow-lg); padding: 1.1rem 1.2rem 1.1rem; }
.settings-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: .9rem; }
.settings-head h2 { margin: 0; font-size: 1.15rem; border: none; padding: 0; color: var(--text-strong); }
.settings-x { flex: none; width: 2rem; height: 2rem; border: 0; border-radius: 50%; background: none; color: var(--text-muted); font-size: .95rem; cursor: pointer; }
.settings-x:hover { background: var(--word-bg); color: var(--text-strong); }
/* Display: a card like the account ones, its rows separated by hairlines */
.settings-card { margin-top: .8rem; }
#settings-box .settings-list { list-style: none; margin: .5rem 0 0; padding: 0; }
#settings-box .settings-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin: 0; padding: .75rem 0; border-radius: 0; background: none; border-top: 1px solid var(--border); }
#settings-box .settings-row:last-child { padding-bottom: .1rem; }
#settings-box .settings-row-theme { display: block; }
#settings-box .theme-choices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .35rem; }
#settings-box .theme-choice { justify-content: center; padding: .38rem .2rem; font-size: .82rem; gap: .35rem; min-width: 0; }
#settings-box .acct-levels li, #settings-box .acct-versions li { margin: 0; }
.settings-label { font-weight: 600; color: var(--text-strong); font-size: .9rem; }
.settings-desc { font-weight: 400; font-size: .78rem; color: var(--text-muted); margin-left: .6em; }
.settings-demo { margin-top: .35rem; font-size: .95rem; line-height: 2; color: var(--text-muted); }
.settings-switch { flex: none; position: relative; width: 2.6rem; height: 1.5rem; cursor: pointer; }
.settings-switch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.settings-switch span { position: absolute; inset: 0; border-radius: 999px; background: var(--border); transition: background .15s; }
.settings-switch span::after { content: ""; position: absolute; top: 2px; left: 2px; width: calc(1.5rem - 4px); height: calc(1.5rem - 4px); border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: transform .15s; }
.settings-switch input:checked + span { background: var(--ui); }
.settings-switch input:checked + span::after { transform: translateX(1.1rem); background: var(--ui-on); }
.settings-switch input:focus-visible + span { outline: 2px solid var(--ui); outline-offset: 2px; }
.settings-seg { flex: none; display: inline-flex; padding: 2px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); }
.settings-seg button { border: 0; background: none; color: var(--text-muted); padding: .3rem .8rem; border-radius: calc(var(--radius) - 2px); font: inherit; font-size: .85rem; cursor: pointer; }
.settings-seg button[aria-pressed="true"] { background: var(--word-bg); color: var(--text-strong); font-weight: 600; box-shadow: 0 0 0 1px var(--border); }
.settings-more { display: flex; justify-content: center; margin-top: .9rem; }
.settings-more button { display: inline-flex; align-items: center; gap: .45rem; border: 1px solid var(--border); border-radius: 999px; background: none; color: inherit; padding: .4rem 1rem; font: inherit; font-size: .88rem; cursor: pointer; }
.settings-more button:hover { border-color: var(--ui); }
.settings-more svg { width: 15px; height: 15px; }
@media (max-width: 600px) { #settings-overlay { padding: max(5vh, calc(.6rem + var(--sat))) calc(.6rem + var(--sar)) calc(1rem + var(--sab)) calc(.6rem + var(--sal)); } }
/* Account and progress cards at the top of the settings dialog (filled by site/sync.js) */
/* Analytics consent bar for readers in Europe (GTAG_DEFERRED, 2026-12-03) */
#jp-consent { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 9990; width: min(560px, calc(100% - 24px)); display: flex; gap: .8rem; align-items: center; padding: .7rem .9rem; border: 1px solid var(--border); border-radius: 12px; background: var(--card-bg); color: var(--text); box-shadow: 0 6px 24px rgba(0,0,0,.18); font-size: .85rem; line-height: 1.5; }
#jp-consent p { margin: 0; flex: 1; }
#jp-consent a { color: var(--link); margin-left: .3em; }
#jp-consent div { display: flex; gap: .4rem; flex: none; }
#jp-consent button { font: inherit; padding: .35rem .9rem; border-radius: 8px; border: 1px solid var(--border); background: var(--card-bg); color: var(--ui); cursor: pointer; }
#jp-consent button[data-c="y"] { background: var(--ui); color: var(--ui-on); border-color: var(--ui); }
@media (max-width: 600px) { #jp-consent { flex-direction: column; align-items: stretch; } #jp-consent div { justify-content: flex-end; } }
.acct { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: .8rem; }
.acct-card { padding: 1rem 1.1rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--word-bg); }
.acct-title { font-weight: 700; font-size: 1rem; color: var(--text-strong); margin: 0; }
.acct-card p { margin: .25rem 0 0; font-size: .88rem; line-height: 1.55; }
.acct-card p.acct-title { font-size: 1rem; margin: 0; }
.acct-muted { color: var(--text-muted); }
.acct-fine { color: var(--text-muted); font-size: .8rem !important; margin-top: .8rem !important; }
.acct-err { color: var(--accent); }
.acct-ok { color: #3fb950; font-weight: 700; }
.acct a { color: var(--text-muted); text-decoration: underline; text-underline-offset: 2px; }
.acct a:hover, .acct-link:hover { color: var(--link); }
.acct-link { background: none; border: 0; padding: 0; color: var(--text-muted); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; font: inherit; }
/* Sign in: Google's button, a rule with "or", then one field with its button inside */
.acct-g { margin-top: .9rem; min-height: 40px; color-scheme: light; }
.acct-wide { width: 100%; }
.acct-or { display: flex; align-items: center; gap: .7rem; margin: .8rem 0; color: var(--text-muted); font-size: .8rem; }
.acct-or::before, .acct-or::after { content: ""; flex: 1; height: 1px; background: var(--border); }
.acct-field { display: flex; margin-top: .5rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); overflow: hidden; }
.acct-field:focus-within { border-color: var(--ui); }
.acct-field input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; padding: .6rem .8rem; font: inherit; font-size: .92rem; }
.acct-field input.acct-code { letter-spacing: .25em; font-variant-numeric: tabular-nums; }
.acct-field button { flex: none; border: 0; border-left: 1px solid var(--border); background: none; color: var(--text-strong); padding: 0 1rem; font: inherit; font-size: .88rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
.acct-field button:hover { color: var(--ui); }
.acct-field button.acct-primary { background: var(--ui); color: var(--ui-on); border-left-color: var(--ui); }
.acct-field button[disabled] { opacity: .55; cursor: default; }
/* Signed in */
.acct-id { display: flex; align-items: center; gap: .8rem; }
.acct-id > div { min-width: 0; }
.acct-id .acct-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.acct-avatar { flex: none; width: 2.4rem; height: 2.4rem; border-radius: 50%; display: grid; place-items: center; background: var(--card-bg); border: 1px solid var(--border); font-weight: 700; color: var(--text-strong); }
.acct-avatar.acct-seal { border: 0; background: none; border-radius: 0; }
.acct-id .acct-mail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.acct-links a { color: var(--link); }
.acct-actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .8rem; }
.acct-btn, .settings-control button { background: var(--card-bg); border: 1px solid var(--border); color: inherit; border-radius: var(--radius); padding: .42rem .85rem; cursor: pointer; font: inherit; font-size: .88rem; }
.acct-btn:hover, .settings-control button:hover { border-color: var(--ui); }
.acct-btn[disabled] { opacity: .5; cursor: default; }
.acct-sm { padding: .25rem .65rem; font-size: .82rem; }
.acct-danger:hover { color: var(--accent); }
.settings-foot { margin: .8rem 0 0; font-size: .78rem; line-height: 1.6; color: var(--text-muted); text-align: center; }
.settings-foot a { color: var(--link); }
/* Progress */
.acct-head { display: flex; align-items: baseline; justify-content: space-between; gap: .8rem; }
.acct-head .acct-muted { font-size: .82rem; }
#settings-box .acct-go { flex: none; font-size: .85rem; font-weight: 600; color: var(--ui); text-decoration: none; white-space: nowrap; }
#settings-box .acct-go:hover { text-decoration: underline; }
.acct-head .acct-title { min-width: 0; }
.acct-levels { list-style: none; margin: .6rem 0 0; padding: 0; font-size: .9rem; }
.acct-levels li { display: flex; align-items: baseline; gap: .8rem; padding: .32rem 0; border-top: 1px solid var(--border); }
.acct-levels li:first-child { border-top: 0; }
.acct-levels b { flex: none; min-width: 2.2em; white-space: nowrap; color: var(--text-strong); }
.acct-levels span { color: var(--text-muted); }
/* (#settings-box: the site-wide details and checklist styles must not reach in here) */
#settings-box .acct-manage { margin: .7rem 0 0; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: none; padding: .6rem 0 0; }
.acct-manage summary { cursor: pointer; font-size: .85rem; font-weight: 400; color: var(--text-muted); list-style: none; background: none; border: 0; padding: 0; margin: 0; }
.acct-manage summary::-webkit-details-marker { display: none; }
.acct-manage summary::after { content: " ›"; }
.acct-manage[open] summary::after { content: " ⌄"; }
.acct-manage summary:hover { color: var(--ui); }
.acct-versions { margin-top: .7rem; }
.acct-versions ul { list-style: none; margin: .4rem 0 0; padding: 0; }
.acct-versions li { display: flex; align-items: center; justify-content: space-between; gap: .8rem; padding: .35rem 0; border-top: 1px solid var(--border); font-size: .86rem; }
.acct-clear { display: flex; align-items: center; gap: .5rem; margin-top: .8rem; font-size: .85rem; }
.acct-scope { background: var(--card-bg); color: inherit; border: 1px solid var(--border); border-radius: var(--radius); padding: .25rem .4rem; font: inherit; font-size: .82rem; }
/* The account buttons carry a dot only when syncing has failed (html.acct-warn,
   set by sync.js): signed in and working shows nothing, so it never nags. */
html.acct-warn #tc-acct, html.acct-warn #settings-btn, html.acct-warn .m-btn[data-m="settings"] { position: relative; }
html.acct-warn #tc-acct::after, html.acct-warn #settings-btn::after, html.acct-warn .m-btn[data-m="settings"]::after { content: ""; position: absolute; top: 5px; right: 5px; width: 7px; height: 7px; border-radius: 50%; background: #d29922; }
`);

// ─── JS ───

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
