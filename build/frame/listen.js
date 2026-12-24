const fs = require("fs");
const path = require("path");
const { ROOT, AFF_ITALKI, ARTICLE_LEVELS, SITE_PATH } = require("../config");

const affLessonCard = () => `<aside class="aff" data-aff-card="lesson"><div class="lang-zh"><p class="aff-h"><span class="aff-pr">PR</span>首单返 10 美元课时积分</p><p>在 italki 上可以按价格和时间挑日语老师，一对一练口语、用这一课的语法造句、陪你备考。可以先上一节便宜的体验课。</p><p class="aff-offer">新用户经这个链接注册，第一次购课后 48 小时内会收到 10 美元的 italki 课时积分。</p><p><a class="aff-btn" href="${AFF_ITALKI}" target="_blank" rel="sponsored noopener" data-aff="italki" data-where="lesson">看看 italki 上的日语老师 →</a></p><p class="aff-note">广告：通过这个链接购课，本站会得到一笔佣金。</p></div><div class="lang-en"><p class="aff-h"><span class="aff-pr">PR</span>$10 lesson credit on your first purchase</p><p>On italki you can pick a Japanese tutor by price and schedule for one-on-one speaking practice, sentences with this lesson's grammar, or exam prep — start with a cheap trial lesson.</p><p class="aff-offer">New to italki? Sign up through this link and you get $10 in italki credit within 48 hours of your first purchase.</p><p><a class="aff-btn" href="${AFF_ITALKI}" target="_blank" rel="sponsored noopener" data-aff="italki" data-where="lesson">Browse Japanese tutors on italki →</a></p><p class="aff-note">Ad: if you book through this link, jpnotes earns a commission.</p></div></aside>`;
// "Study on the go" links (2026-11-30): the level's grammar audio and vocabulary
// list pages, under a lesson (listenLine) and on a finished practice set (quiz.js
// reads #quiz-app data-listen). A vocabulary page exists per language only once its
// track is made (questions/vocab-list/{lv}.json "tracks"). GA listen_link {el, to}.
// "news" = the level has news stories: a finished set with reading or listening in it links them.
const listenPages = (level) => {
  const lv = String(level || "").toLowerCase();
  if (!/^n[1-5]$/.test(lv)) return { ga: false, vl: [] };
  let vl = [];
  try { vl = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "questions", "vocab-list", `${lv}.json`), "utf-8")).tracks || {}); } catch (e) {}
  return { ga: fs.existsSync(path.join(ROOT, "questions", "grammar-audio", `${lv}.json`)), vl };
};
const listenAttr = (level) => { const p = listenPages(level), lv = String(level || "").toLowerCase(); return [p.ga && "ga", ARTICLE_LEVELS[lv] && fs.existsSync(path.join(ROOT, "questions", "articles")) && "news", ...p.vl.filter((l) => l !== "ja").map((l) => "vl-" + l)].filter(Boolean).join(" "); };
const listenLine = (level) => {
  const p = listenPages(level), lv = String(level || "").toLowerCase();
  const side = (lang) => [
    p.ga && `<a href="${SITE_PATH}${lv}-grammar-audio/" data-listen="ga" data-where="lesson">${lang === "zh" ? `${level} 语法听读` : `${level} grammar audio`}</a>`,
    p.vl.includes(lang) && `<a href="${SITE_PATH}${lv}-vocabulary-list/" data-listen="vl" data-where="lesson">${lang === "zh" ? `${level} 词汇听读（真题考过的词）` : `${level} vocabulary audio (words the real tests used)`}</a>`,
  ].filter(Boolean).join(" · ");
  const zh = side("zh"), en = side("en");
  return zh || en ? `<p class="listen-line">${zh ? `<span class="lang-zh">🎧 通勤、走路时也能学：${zh}</span>` : ""}${en ? `<span class="lang-en">🎧 Study on the go: ${en}</span>` : ""}</p>` : "";
};

module.exports = { listenPages, affLessonCard, listenLine, listenAttr };
