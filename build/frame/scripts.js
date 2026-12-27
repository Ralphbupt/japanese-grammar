const fs = require("fs");
const path = require("path");
const { ROOT, SITE_PATH, GOOGLE_CLIENT_ID, EMAIL_LOGIN } = require("../config");
const { quizSource } = require("../../site/quiz");

// Conservative CSS minifier for the inline stylesheet: drops comments and
// collapses whitespace around { } ; , — never touches ':' or '>' (descendant
// selectors like ".a :not(.b)" depend on that space).
// Site scripts are served minified (PageSpeed "minify JavaScript"). Only
// whitespace, local names and syntax are squeezed; top-level names stay, as
// pages and other scripts call them. ?v= hashes come from the sources.
function minifyDistScripts(dir) {
  const esbuild = require("esbuild");
  let before = 0, after = 0;
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".js"))) {
    const p = path.join(dir, f), src = fs.readFileSync(p, "utf-8");
    const out = esbuild.transformSync(src, { minify: true, charset: "utf8", legalComments: "none" }).code;
    before += Buffer.byteLength(src); after += Buffer.byteLength(out);
    fs.writeFileSync(p, out, "utf-8");
  }
  console.log(`  Minified dist/*.js: ${Math.round(before / 1024)} → ${Math.round(after / 1024)} KiB`);
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{};,])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

// Comments: giscus (GitHub Discussions) was removed on 2026-11-23 — 12 comments
// from 3 readers in three months, none from the page since 09-18 (it needs a
// GitHub login). Readers use the 💬 feedback box; the old threads stay in the
// repo's Discussions.

// AI tutor side panel (问 AI / Ask AI) — reader-supplied API key, browser
// calls the provider directly. Source lives in site/ai-assistant.{js,css};
// the build prepends the CSS to the JS (as an injected <style>), so its ~16 KB
// ships once in the cached script instead of inline on every page. Loaded
// with defer on lesson pages only (the panel needs an article.lesson).
const AI_JS_SRC = fs.readFileSync(path.join(ROOT, "site", "ai-assistant.js"), "utf-8");
const AI_CSS = fs.readFileSync(path.join(ROOT, "site", "ai-assistant.css"), "utf-8");
const AI_JS_BUNDLE = `(function(){var s=document.createElement('style');s.textContent=${JSON.stringify(minifyCss(AI_CSS))};document.head.appendChild(s);})();\n` + AI_JS_SRC;
const AI_JS_HASH = require("crypto").createHash("md5").update(AI_JS_BUNDLE).digest("hex").slice(0, 8);
const AI_SCRIPT = `<script src="${SITE_PATH}ai-assistant.js?v=${AI_JS_HASH}" defer></script>`;  // ?v= busts browser caches on every change
// What there is to review and which sets are unfinished: one count for the whole site, in front of every script that shows it.
const PLAN_JS_SRC = fs.readFileSync(path.join(ROOT, "site", "plan.js"), "utf-8");   // 学习计划, fetched by today.js openPlan()
// window.jpRecord, the one way to the reader's record; window.jpWords, a word in it. In front of every script that touches them.
const RECORD_JS = fs.readFileSync(path.join(ROOT, "site", "record.js"), "utf-8").replace(/^\/\*[\s\S]*?\*\/\n/, "");
// A script that keeps the record by itself is how nine copies of this came about.
(function scan(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) scan(p);
    else if (/\.js$/.test(f.name) && f.name !== "record.js" && /(setItem|ls\.set)\(\s*'jp_quiz_v1'|\bK(EY)? = 'jp_quiz_v1'/.test(fs.readFileSync(p, "utf-8"))) throw new Error(`${p}: write the reader's record through jpRecord (site/record.js)`);
  }
})(path.join(ROOT, "site"));
const WORD_STATE_JS = RECORD_JS + fs.readFileSync(path.join(ROOT, "site", "word-state.js"), "utf-8").replace(/^\/\*[\s\S]*?\*\/\n/, "");   // window.jpWords, in front of every script that touches words
const TODAY_JS_SRC = WORD_STATE_JS + fs.readFileSync(path.join(ROOT, "site", "today.js"), "utf-8").replace("%%SEALS_ON%%", process.env.SEALS === "1" ? "1" : "0").replace("%%SEALS%%", `${SITE_PATH}seals/`).replace("%%SEALS_V%%", require(path.join(ROOT, "lib", "seal-art.js")).V).replace("%%PLAN_JS%%", `${SITE_PATH}plan.js?v=${require("crypto").createHash("sha1").update(PLAN_JS_SRC).digest("hex").slice(0, 8)}`);
const QUIZ_JS_SRC = TODAY_JS_SRC + quizSource();
const QUIZ_JS_HASH = require("crypto").createHash("md5").update(QUIZ_JS_SRC).digest("hex").slice(0, 8);
const QUIZ_CSS = fs.readFileSync(path.join(ROOT, "site", "quiz.css"), "utf-8");
// Optional sign-in + progress sync, on every page
// (site/sync.js → api.jpnotes.dev, worker/src/account.js). The Google client id
// is public; the same value is in worker/wrangler.account.toml.
const SYNC_JS_SRC = RECORD_JS + fs.readFileSync(path.join(ROOT, "site", "sync.js"), "utf-8");
const SYNC_JS_HASH = require("crypto").createHash("md5").update(SYNC_JS_SRC).digest("hex").slice(0, 8);
const FEEDBACK_JS_SRC = RECORD_JS + fs.readFileSync(path.join(ROOT, "site", "feedback.js"), "utf-8");
const FEEDBACK_JS_HASH = require("crypto").createHash("md5").update(FEEDBACK_JS_SRC).digest("hex").slice(0, 8);
// Practice / mock test / flashcard pages; QUIZ_PUBLIC and QUIZ_LINKS are set in build-quiz.js.
const SETTINGS_JS_HASH = require("crypto").createHash("md5").update(require("../../site/settings").settingsSource()).digest("hex").slice(0, 8);
// With it, on every page: sign-in and progress sync (site/sync.js), which fills
// the account part of the settings dialog.
const SETTINGS_SCRIPT = `<script src="${SITE_PATH}settings-modal.js?v=${SETTINGS_JS_HASH}" defer></script><script src="${SITE_PATH}sync.js?v=${SYNC_JS_HASH}" data-gclient="${GOOGLE_CLIENT_ID}"${EMAIL_LOGIN ? ' data-email="1"' : ""} defer></script>`;

module.exports = {
  AI_JS_SRC, TODAY_JS_SRC, AI_SCRIPT, minifyCss, WORD_STATE_JS, FEEDBACK_JS_HASH, SETTINGS_SCRIPT, AI_JS_BUNDLE,
  SYNC_JS_HASH, QUIZ_JS_SRC, SYNC_JS_SRC, FEEDBACK_JS_SRC, PLAN_JS_SRC, QUIZ_JS_HASH, QUIZ_CSS, minifyDistScripts,
};
