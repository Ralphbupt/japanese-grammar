const fs = require("fs");
const path = require("path");
const { ROOT } = require("../config");
const { CHECKLIST_LANG } = require("../frame/heads");
const { T2 } = require("../frame/links");

// 历年考点 as a tool page (aileen, 2026-12-22: Phase 4.6), made from the tables of grammar/guides/jlpt-nX-past-exam-grammar.md
// (tools/exam-grammar-page.py) the way checklistPage() is made from the checklist: progress, search, how-often filter,
// order, one row per point — pattern | meaning | N 场 | tick | arrow — with 接续, the sittings and the lesson folded under
// it. A row's tick is the store the tables' 掌握 buttons and the lessons use (data-g). Counts are read from
// questions/exam-grammar/ and compared with the tables and the opening line: the build stops when they differ.
const PAST_GRAMMAR_JS = fs.readFileSync(path.join(ROOT, "site", "past-grammar.js"), "utf-8").replace(/^\/\*[\s\S]*?\*\/\n/, "");
const PAST_PAGE = /^jlpt-n([1-5])-past-exam-grammar$/, KEY_PAGE = /^jlpt-n([1-5])-key-grammar$/;
const footMeta = (html, id) => (html.match(/<div class="lesson-meta">[\s\S]*?<\/div>/) || [])[0] || (() => { throw new Error(`${id}: no date line`); })();
const noMinutes = (meta) => meta.replace(/ · (?:<svg[\s\S]*?<\/svg>|⏱)\s*(?:阅读约 \d+ 分钟|\d+ min read)/g, "");
const pastPage = (html, lesson) => {
  const lv = "N" + lesson.id.match(PAST_PAGE)[1], l = lv.toLowerCase(), die = (m) => { throw new Error(`${lesson.id}: ${m}`); };
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "questions", "exam-grammar", `${l}.json`), "utf-8"));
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

module.exports = { PAST_PAGE, KEY_PAGE, pastPage, keyPage };
