const GUIDE_GROUPS = require("../../guide-groups");
const { GUIDE_LEVELS, SITE, SITE_PATH, PAGE_LANGS } = require("../config");
const { GTAG_DEFERRED } = require("../frame/analytics");
const { pageTalk } = require("../frame/comments");
const {
  CSP_META, CLONE_GUARD, THEME_INIT_SCRIPT, APP_PREFS_JS, LANG_REDIRECT_JS, SW_REGISTER, SPECULATION_RULES,
} = require("../frame/head");
const { GUIDES_TABS_JS } = require("../frame/heads");
const { A2HS_JS } = require("../frame/install");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { AI_SCRIPT } = require("../frame/scripts");
const { siteFooterHtml } = require("../frame/sidebar");
const { CSS } = require("../frame/styles");
const { OVERVIEW_CSS } = require("../learn/level-page");

function run(site) {
  const { lessonPages, sidebarMarkupHtml, localizedPageIds, levelPageIds } = site;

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
}

module.exports = { run };
