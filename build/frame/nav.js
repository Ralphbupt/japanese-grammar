const fs = require("fs");
const path = require("path");
const GUIDE_GROUPS = require("../../guide-groups");
const { ROOT, SITE_PATH, GROUP_NAMES, WORDS_LIVE, GUIDE_LEVELS } = require("../config");

// The sidebar's rows, the pages that belong to each and how a shared practice page picks its row: nav-config.js.
// Order: the level on top, 首页, 我的, 系统学习, 专项练习, 考试信息, 讨论区, 学习工具. Settings are the account
// button at the top right. SB_KINDS stays the list behind the tabs at the top of a skill's pages.
const NAV = require("../../nav-config");
const SB_ICO = {   // Lucide: house, book-open, dumbbell, refresh-cw, chart-column, calendar, wrench
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  learn: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  drill: '<path d="M6.5 6.5v11"/><path d="M17.5 6.5v11"/><path d="M3 9v6"/><path d="M21 9v6"/><path d="M6.5 12h11"/>',
  review: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  progress: '<path d="M6 20v-5"/><path d="M12 20V10"/><path d="M18 20V4"/>',
  exam: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  discuss: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',   // messages-square
  talk: '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',   // mic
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
const pageBuilt = (x, L) => /-grammar-audio$/.test(x) ? fs.existsSync(path.join(ROOT, "questions", "grammar-audio", `${L.toLowerCase()}.json`)) : /^N\d_grammar_list$/.test(x) ? fs.existsSync(path.join(ROOT, "grammar", L, `${x}.md`)) : /^jlpt-/.test(x) ? fs.existsSync(path.join(ROOT, "grammar", "guides", `${x}.md`)) : true;
// The reader's own pages (我的; aileen, 2026-12-23: Phase 5.1): breadcrumb, title, the page's own action and one line about
// it, in the same column and type as the study modules. The name comes from nav-config.js, so sidebar, breadcrumb and
// title are one. `data-lvgo` = a link that follows the level picked (the sidebar's script fills it in).
const mineRow = (id) => NAV.mine.find((r) => r.href === `${id}/`);
const NAV_SEC = { mine: ["我的", "Mine"], learn: ["系统学习", "Learn"], drill: ["专项练习", "Practise"] };
const HOME_CRUMB = (en) => `<a href="${SITE_PATH}${en ? "" : "zh/"}">${en ? "Home" : "首页"}</a>`;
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
if (!WORDS_LIVE) {
  NAV.wordTabs = NAV.wordTabs.filter((t) => !t.v);
  Object.assign(NAV.learn.find((r) => r.k === "word"), { href: "{l}-vocabulary-list/", own: "{l}-kanji" });
}
const GUIDE_AT = {};
for (const g of GUIDE_GROUPS) {
  for (const p of g.pages || GUIDE_LEVELS.flatMap((L) => g.levels.map((x) => [x[0].replace("{l}", L.toLowerCase()), `${L} ${x[1]}`, `${L}: ${x[2].toLowerCase()}`]))) {
    GUIDE_AT[p[0]] = { g: g.id, zh: p[1], en: p[2], n: Object.keys(GUIDE_AT).length };
  }
}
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

module.exports = {
  sbPages, sbFill, MODULES, pageBuilt, HOME_CRUMB, mineRow, HOME_PICK_LV, sbTx, crumbs, NAV, sbHead, sbRow,
  groupName, GUIDE_AT, sbIco,
};
