// jpnotes.dev: the static site generator. This file is the order of the work; the work is in build/ (build/README.md).
// Each step takes what it needs from `site` (the data gathered so far) and adds what later steps need.
const path = require("path");
const { OUT } = require("./build/config");
const { minifyDistScripts } = require("./build/frame/scripts");

const STEPS = [
  "start",                    // the reader for Japanese (kuromoji), the discussion's threads, the list of lesson files
  "learn/read-lessons",       // markdown → html: furigana, audio ids, word tables; lessonPages
  "frame/sidebar",            // the sidebar, phone bar and footer every page has
  "learn/cross-links",        // links between related grammar points; the search index
  "learn/point-links",        // practice links at the end of a grammar point
  "home",                     // / and /zh/
  "out/shared-files",         // scripts, icons and small shells copied as they are
  "learn/checklist",          // /N5_grammar_list/ …
  "learn/lesson-end",         // what stands below a lesson
  "learn/lesson-page",        // /lessonNN/ and the guides
  "learn/level-page",         // /N5/ …
  "learn/grammar-table",      // /grammar/: every point in one table
  "read/guides",              // /guides/
  "read/about",               // /about/, /changelog/, /privacy/ …
  "practice/data",            // the question bank → dist/quiz
  "learn/word-tip",           // tap a word: its card, its clips
  "learn/word-pages",         // scripts of the word pages
  "read/writing",             // script of the writing pages
  "learn/audio-page",         // grammar and vocabulary audio: page body and player
  "practice/quiz-page",       // the shell of a practice page
  "practice/about",           // the text under it
  "read/life",                // /n5-news/ … (生活日语)
  "practice/levels",          // /n5-practice/ … every page a level has
  "practice/past",            // /past/ (invited readers)
  "practice/hubs",            // /practice/, /listening/, /reading/ …
  "mine/pages",               // /words/, /progress/, /review/ … the reader's own pages
  "mine/app",                 // /app/: the app for computers and phones
  "mine/recap",               // /2026/: the reader's year, until the end of January 2027
  "mine/team",                // /team/: checking in together (TEAM_PAGE=0: without)
  "out/stubs",                // old addresses
  "out/sitemap",              // sitemap.xml, robots.txt
  "out/feeds",                // feed.xml, llms.txt, manifest.json
  "out/not-found",            // 404.html
  "out/images",               // pictures for shared links
  "out/headers",              // _redirects and _headers for Cloudflare
];

async function main() {
  const site = {};
  for (const step of STEPS) await require(`./build/${step}`).run(site);
  minifyDistScripts(path.join(__dirname, "dist"));
  console.log(`Done! Output: ${OUT}, sitemap.xml, robots.txt, feed.xml, llms.txt, manifest.json, 404.html, og-image.png`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
