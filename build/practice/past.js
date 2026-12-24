const fs = require("fs");
const path = require("path");
const { ROOT, SITE, ACCOUNT_API, PAGE_LANGS } = require("../config");
const { ldGraph, iconize } = require("../frame/page");

function run(site) {
  const { renderQuiz } = site;

  // /past/: JLPT past papers as timed mock tests, for invited accounts only
  // (PAST_ALLOW in the account Worker). The page is the mock-test app with no
  // sets; quiz.js asks api.jpnotes.dev/past/list for them (data-past) and every
  // file comes through a signed, expiring address. Content: private R2, built by
  // ~/jlpt-past/mock/build.js. noindex, not in the sitemap, linked only from the
  // invited reader's account card. Chinese only.
  {
    const zhLang = PAGE_LANGS.find((l) => l.code === "zh");
    const lv = { id: "past", url: `${SITE}past/`, htmlAttrs: ' data-force-lang="zh"', hreflang: "" };
    const m = { title: "JLPT 真题模考（受邀）", desc: "受邀账号专用。", noindex: true, crumb: "真题模考", h1: "JLPT 真题模考",
      lead: "历年真题，按真考的顺序和时间作答，听力用考试原音。交卷后估分、逐题看答案和解析。仅限受邀账号，请勿外传。", nav: "" };
    const html = renderQuiz(zhLang, m, lv, "", `data-mode="mock" data-sets='[]' data-past="${ACCOUNT_API}"`)
      .replace(/img-src 'self' data: blob:/, `img-src 'self' data: blob: ${ACCOUNT_API} http://localhost:*`)
      .replace(/media-src 'self' blob:/, `media-src 'self' blob: ${ACCOUNT_API} http://localhost:*`);
    fs.mkdirSync(path.join(ROOT, "dist", "past"), { recursive: true });
    fs.writeFileSync(path.join(ROOT, "dist", "past", "index.html"), ldGraph(iconize(html)), "utf-8");
  }
}

module.exports = { run };
