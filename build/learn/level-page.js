const fs = require("fs");
const path = require("path");
const { LESSON_GROUPS } = require("../../lesson-groups");
const { ROOT, SITE, SITE_PATH, PAGE_LANGS } = require("../config");
const { GTAG_DEFERRED } = require("../frame/analytics");
const { pageTalk } = require("../frame/comments");
const {
  CSP_META, CLONE_GUARD, THEME_INIT_SCRIPT, APP_PREFS_JS, LANG_REDIRECT_JS, SW_REGISTER, SPECULATION_RULES,
} = require("../frame/head");
const { A2HS_JS } = require("../frame/install");
const { quizPages, quizLinkText } = require("../frame/links");
const { listenPages } = require("../frame/listen");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { AI_SCRIPT } = require("../frame/scripts");
const { siteFooterHtml } = require("../frame/sidebar");
const { CSS } = require("../frame/styles");
const { goOnHtml } = require("../home");
const { pointLabel, LE_IC } = require("./lesson-end");
const { escT } = require("../text/titles");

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
#content { --col: calc(1100px * var(--big)); margin: 0 auto !important; max-width: var(--col); padding: 2rem max(1.5rem, var(--sar)) 4rem max(1.5rem, var(--sal)); }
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
@media (min-width: 1880px) { .overview-grid { grid-template-columns: repeat(3, 1fr); } } /* three a row, as in a small window */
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

function run(site) {
  const { lessonPages, sidebarMarkupHtml, localizedPageIds } = site;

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
  <p class="ov-quiz">${quizPages(level).map((q) => `<a href="${q.href}"><span class="lang-zh">${quizLinkText(q, level, false)}</span><span class="lang-en">${quizLinkText(q, level, true)}</span></a>`).join("")}${fs.existsSync(path.join(ROOT, "questions", "kanji", `${level.toLowerCase()}.json`)) ? `<a href="${SITE_PATH}${level.toLowerCase()}-kanji/"><span class="lang-zh">漢 JLPT ${level} 汉字表</span><span class="lang-en">漢 JLPT ${level} kanji list</span></a>` : ""}</p>` : ""}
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

  Object.assign(site, { levelPageIds });
}

module.exports = { OVERVIEW_CSS, run };
