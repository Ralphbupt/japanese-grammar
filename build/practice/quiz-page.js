const { QUIZ_PUBLIC } = require("../../build-quiz");
const { SITE, SITE_PATH, AUDIO_BASE, NOTES_SRC, NO_COMMENTS } = require("../config");
const { GTAG_DEFERRED } = require("../frame/analytics");
const { commentBox, quizByline } = require("../frame/comments");
const {
  CSP_META, CLONE_GUARD, THEME_INIT_SCRIPT, APP_PREFS_JS, LANG_REDIRECT_JS, SW_REGISTER, SPECULATION_RULES,
} = require("../frame/head");
const { quizSkeleton } = require("../frame/heads");
const { A2HS_JS } = require("../frame/install");
const { listenAttr } = require("../frame/listen");
const { minifyCss, AI_SCRIPT, QUIZ_JS_HASH, QUIZ_CSS } = require("../frame/scripts");
const { siteFooterHtml } = require("../frame/sidebar");
const { CSS } = require("../frame/styles");
const { dsLatestHtml } = require("../talk/threads");

function run(site) {
  const { sidebarMarkupHtml, pgSrc } = site;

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
#content { --col: calc(1000px * var(--big)); margin: 0 auto !important; max-width: var(--col); padding: 2rem max(1.5rem, var(--sar)) 4rem max(1.5rem, var(--sal)); }
@media (min-width: 1500px) { #content { --col: calc(1120px * var(--big)); } }
@media (min-width: 1880px) { body:not(.quiz-busy) #content { --col: min(1600px * var(--big), 100vw - var(--sidebar-w) - 2rem); } } /* its home; a question keeps the narrower column */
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

  Object.assign(site, { renderQuiz });
}

module.exports = { run };
