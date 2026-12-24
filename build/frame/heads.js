const { SPEAK_DEV, SB_KINDS, SITE_PATH } = require("../config");
const { sbPages, sbFill, MODULES, pageBuilt, HOME_CRUMB, mineRow } = require("./nav");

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
// The guides by purpose (guide-groups.js): page id → { g: group, zh, en, n: place in the order }.
// /guides/ shows one group at a time (tabs; #exam, #tips …), and the sidebar row of that group is lit. Without the script every group shows.
const GUIDES_TABS_JS = `(function(){var T=document.querySelectorAll('#gd-tabs a'),S=document.querySelectorAll('.gd-sec');
function show(user){var id=location.hash.slice(1),ok=[].some.call(S,function(s){return s.getAttribute('data-g')===id});if(!ok)id=S[0].getAttribute('data-g');
[].forEach.call(S,function(s){s.hidden=s.getAttribute('data-g')!==id});
[].forEach.call(T,function(a){if(a.getAttribute('href')==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
[].forEach.call(document.querySelectorAll('#sidebar a[href*="guides/#"]'),function(a){a.classList.toggle(a.classList.contains('sb-top')?'on':'active',a.getAttribute('href').split('#')[1]===id)});
if(user)window.scrollTo(0,0)}
document.documentElement.classList.add('gd-on');show();window.addEventListener('hashchange',function(){show(true)});
document.addEventListener('DOMContentLoaded',function(){show()})})();`;

module.exports = {
  speakDev, skillTabs, moduleHead, mineHead, CHECKLIST_LANG, LESSON_FROM_JS, GUIDES_TABS_JS, quizSkeleton,
};
