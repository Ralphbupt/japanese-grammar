const fs = require("fs");
const path = require("path");
const SEO_TITLES = require("../../seo-titles");
const { ROOT, GROUP_NAMES, SITE, SITE_PATH, NOTES_SRC, PAGE_LANGS } = require("../config");
const { GTAG_DEFERRED } = require("../frame/analytics");
const { commentBox } = require("../frame/comments");
const {
  CSP_META, CLONE_GUARD, THEME_INIT_SCRIPT, APP_PREFS_JS, LANG_REDIRECT_JS, SW_REGISTER, SPECULATION_RULES,
} = require("../frame/head");
const { LESSON_FROM_JS } = require("../frame/heads");
const { A2HS_JS } = require("../frame/install");
const { affLessonCard, listenLine } = require("../frame/listen");
const { groupName } = require("../frame/nav");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { AI_SCRIPT } = require("../frame/scripts");
const { siteFooterHtml } = require("../frame/sidebar");
const { CSS } = require("../frame/styles");
const { lessonSeenHtml } = require("../home");
const { lessonSplit } = require("./lesson-end");
const { PAST_PAGE, KEY_PAGE, pastPage, keyPage } = require("./past-grammar");
const { dsLatestHtml } = require("../talk/threads");
const { leadToPlainText, buildLessonDesc, buildLessonTitleZh, buildLessonDescZh } = require("../text/describe");
const { presentLesson } = require("../text/present");
const { LESSON_KEYWORDS } = require("../text/titles");

function run(site) {
  const {
    lessonPages, sidebarMarkupHtml, localizedPageIds, addQuizLinks, checklistPage, course, courseStep, lessonEnd,
  } = site;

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
#content { --col: calc(1000px * var(--big)); margin: 0 auto !important; max-width: var(--col); }
/* Wide screens: a little more room for tables; prose stays readable. */
@media (min-width: 1500px) { #content { --col: calc(1120px * var(--big)); } }
@media (min-width: 1880px) { #content { --col: min(1600px * var(--big), 100vw - var(--sidebar-w) - 2rem); } } /* as in a small window */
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
.ls-bar { position: fixed; z-index: 90; left: 0; right: 0; top: var(--head-h, 0px); height: calc(46px * var(--big)); background: var(--bg); border-bottom: 1px solid var(--border); transform: translateY(-110%); opacity: 0; visibility: hidden; transition: transform .18s, opacity .18s, visibility 0s .18s; }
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
html:has(.ls-h) { scroll-padding-top: calc(var(--head-h, 0px) + 46px * var(--big) + 1rem); }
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
  <article class="lesson active">${/^N\d_grammar_list$/.test(lesson.id) ? checklistPage(lesson.html, lesson) : PAST_PAGE.test(lesson.id) ? pastPage(lesson.html, lesson) : KEY_PAGE.test(lesson.id) ? keyPage(presentLesson(addQuizLinks(lesson.html, lesson.id, lessonLevel), lesson), lesson) : lsPage ? presentLesson(addQuizLinks(lsSplit.body, lesson.id, lessonLevel), lesson).replace(/(<h1 class="lesson-h1">[\s\S]*?<\/h1>)/, (m) => `<div class="ls-h">${m}${LS_BTN}</div>`) : presentLesson(addQuizLinks(lsSplit ? lsSplit.body : lesson.html, lesson.id, lessonLevel), lesson)}</article>${lsPage ? `<script>${fs.readFileSync(path.join(ROOT, "site", "lesson-toc.js"), "utf-8")}</script>` : ""}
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
}

module.exports = { run };
