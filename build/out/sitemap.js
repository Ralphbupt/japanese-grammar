const fs = require("fs");
const path = require("path");
const { QUIZ_PUBLIC } = require("../../build-quiz");
const { ROOT, SITE, PAGE_LANGS, EXT_STORE_URL, APP_LIVE, INDEXNOW_KEY } = require("../config");
const { DISCUSS_THREADS } = require("../talk/threads");
const { gitLastModTime } = require("../text/dates");

// CNAME for GitHub Pages custom domain. Skipped while SITE points at
// *.github.io (no custom domain in use); written automatically once
// SITE is changed to e.g. https://jpnotes.dev/.
const cnameHost = new URL(SITE).hostname;

function run(site) {
  const {
    today, aboutPageGenerated, changelogGenerated, policyPages, storyDate, quizPageIds, levelPageIds, lessonPages,
  } = site;

  // ─── Sitemap ───
  const homeMod = [gitLastModTime("build.js"), gitLastModTime("build")].filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a))[0] || today;  // the home page is written by the code itself
  const sitemapUrls = [];
  // A page published once per language (PAGE_LANGS): one <url> per copy,
  // each listing all of them (hreflang).
  const pushLangUrls = (id, lastmod, changefreq, priority) => {   // id "" = the home page
    const tail = id ? `${id}/` : "";
    const alternates = PAGE_LANGS.flatMap(lang => [lang.hreflang, ...(lang.also || [])].map(h => `
    <xhtml:link rel="alternate" hreflang="${h}" href="${SITE}${lang.dir}${tail}"/>`)).join("") + `
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${tail}"/>`;
    for (const lang of PAGE_LANGS) {
      sitemapUrls.push(`  <url>
    <loc>${SITE}${lang.dir}${tail}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>${alternates}
  </url>`);
    }
  };
  pushLangUrls("", homeMod, "weekly", "1.0");
  // About page (E-E-A-T page, lower priority since not browsed often)
  if (aboutPageGenerated) pushLangUrls("about", gitLastModTime("pages/about.md") || today, "yearly", "0.5");
  if (changelogGenerated) pushLangUrls("changelog", gitLastModTime("pages/changelog.md") || today, "weekly", "0.4");
  for (const id of policyPages) pushLangUrls(id, gitLastModTime(`pages/${id}.md`) || today, "yearly", id === "for-educators" ? "0.5" : "0.2");
  if (APP_LIVE) pushLangUrls("app", gitLastModTime("build/config.js") || today, "monthly", "0.6");
  if (EXT_STORE_URL) pushLangUrls("extension", gitLastModTime("site/ext-page.js") || today, "monthly", "0.6");
  const quizLastMod = (id) => {
    if (storyDate[id]) return storyDate[id];
    let m;
    if ((m = id.match(/^n([1-5])-kanji$/))) return gitLastModTime(`questions/kanji/n${m[1]}.json`) || today;
    if ((m = id.match(/^n([1-5])-words$/))) return gitLastModTime(`questions/word-list/n${m[1]}.json`) || today;
    if ((m = id.match(/^n([1-5])-vocabulary-list$/))) return gitLastModTime(`questions/vocab-list/n${m[1]}.json`) || today;
    if (/^n[1-5]-grammar-audio$/.test(id) || id === "grammar-audio") return gitLastModTime("questions/grammar-audio") || today;
    if ((m = id.match(/^n([1-5])-cards$/))) return gitLastModTime(`grammar/N${m[1]}`) || today;
    if ((m = id.match(/^n([1-5])-(?:practice|listening|reading|vocabulary|grammar|mock-test)$/))) return gitLastModTime(`questions/N${m[1]}`) || today;
    return gitLastModTime("questions") || today;
  };
  if (QUIZ_PUBLIC) for (const id of quizPageIds) pushLangUrls(id, quizLastMod(id), id.includes("/") ? "monthly" : storyDate[id] ? "daily" : "weekly", id.includes("/") ? "0.6" : "0.8");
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
  fs.writeFileSync(path.join(ROOT, "dist/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemapUrls.join("\n").replace(/<loc>[^<]*\/lesson00\/<\/loc>/g, (m) => `${m}\n    <image:image><image:loc>${SITE}kana/${m.includes("/zh/") ? "gojuon-chart-zh" : "hiragana-katakana-chart"}.png</image:loc></image:image>`)}
</urlset>
`, "utf-8");

  // The /anki/ download assets are data files, not pages: crawlers fetch the
  // text/plain TSVs, find no <title>, and report them as broken HTML pages.
  // The TSV content also duplicates the lesson pages, so there is nothing to
  // gain from having them indexed.
  fs.writeFileSync(path.join(ROOT, "dist/robots.txt"), `User-agent: *
Allow: /
Disallow: /anki/*.txt$
Disallow: /anki/*.apkg$

Sitemap: ${SITE}sitemap.xml
# A summary for language models: ${SITE}llms.txt
`, "utf-8");

  // IndexNow ownership key — must be reachable at https://<host>/<key>.txt and
  // contain exactly the key. CI (indexnow.mjs) submits URLs referencing it.
  fs.writeFileSync(path.join(ROOT, `dist/${INDEXNOW_KEY}.txt`), INDEXNOW_KEY + "\n", "utf-8");
  if (!cnameHost.endsWith(".github.io")) {
    fs.writeFileSync(path.join(ROOT, "dist/CNAME"), cnameHost + "\n", "utf-8");
  }
}

module.exports = { run };
