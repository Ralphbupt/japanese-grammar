const fs = require("fs");
const path = require("path");
const { POINT_TOPICS } = require("../../lesson-groups");
const { ROOT, SITE } = require("../config");
const { CHECKLIST_LANG } = require("../frame/heads");
const { T2 } = require("../frame/links");
const { pointLabel } = require("./lesson-end");
const { pointSlug } = require("../text/refs");
const { EN_TITLES, escT } = require("../text/titles");

// Under a level's checklist: the other two ways into the same points, folded (aileen, 2026-12-22: Phase 4.1; both were
// on the level's lessons page, whose #by-function / #grammar-index still lead here). Three lists because they are
// three data sets: the checklist's own items (ticks), POINT_TOPICS (N5 / N4), and the lessons' headings.
// A level's checklist as a tool page (aileen, 2026-12-22: Phase 4.2). Its article as rendered (H1, date line, intro, H2 +
// tick list per function) becomes: 全部语法 N 条 with 已掌握 n / N, search, filter and order, then one row per item —
// box | pattern | meaning | lesson. The inputs are taken over as they are (data-g / data-idx = the reader's ticks), the
// H2 ids too; the words stay in the .md. The level's one-line description, date, author and share go below the list.
const GRAMMAR_LIST_JS = fs.readFileSync(path.join(ROOT, "site", "grammar-list.js"), "utf-8").replace(/^\/\*[\s\S]*?\*\/\n/, "");

function run(site) {
  const { lessonPages } = site;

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

  Object.assign(site, { checklistPage });
}

module.exports = { run };
