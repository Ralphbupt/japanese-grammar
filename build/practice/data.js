const fs = require("fs");
const path = require("path");
const { buildQuiz, AUDIO_REQUESTS: QUIZ_AUDIO_REQUESTS, CK_IMG_DIR: QUIZ_CK_IMG_DIR } = require("../../build-quiz");
const { fixReadings } = require("../../lib/ruby-fixes");
const { ROOT, SITE_PATH, PAGE_LANGS, HOME_FILES } = require("../config");
const { QUIZ_JS_SRC, SYNC_JS_SRC, FEEDBACK_JS_SRC } = require("../frame/scripts");
const { HOME_TRY_SLOT, homeTryHtml } = require("../home");
const { furiganaText } = require("../text/furigana");

// Each data file gets a content-hash ?v= (the service worker caches it for good).
const writeQuizData = (name, obj) => {
  const json = JSON.stringify(obj);
  fs.writeFileSync(path.join(ROOT, "dist", "quiz", name), json, "utf-8");
  return `${SITE_PATH}quiz/${name}?v=${require("crypto").createHash("md5").update(json).digest("hex").slice(0, 8)}`;
};
// One copy per page language: every { zh, en } text pair keeps only that
// language (a page shows one language, data-force-lang), so /n3-practice/
// doesn't download the Chinese explanations too. Ids and shape are unchanged.
const langOnly = (o, code) => {
  if (Array.isArray(o)) return o.map((x) => langOnly(x, code));
  if (!o || typeof o !== "object") return o;
  const pair = "zh" in o && "en" in o, out = {};
  for (const [k, v] of Object.entries(o)) if (!(pair && k !== code && PAGE_LANGS.some((l) => l.code === k))) out[k] = langOnly(v, code);
  return out;
};
// name "n3.json" → { en: "/quiz/n3.en.json?v=…", zh: "/quiz/n3.zh.json?v=…" }
const writeQuizDataByLang = (name, obj) => Object.fromEntries(PAGE_LANGS.map((l) => [l.code, writeQuizData(name.replace(/\.json$/, `.${l.code}.json`), langOnly(obj, l.code))]));

async function run(site) {
  const { kuro, lessonPages } = site;

  // ─── Practice question pages (build-quiz.js → dist/quiz/*.json, site/quiz.js) ───
  const quizBundles = await buildQuiz(async (text) => fixReadings(await furiganaText(kuro, text)));
  {
    for (const f of HOME_FILES) { const p = path.join(ROOT, f); fs.writeFileSync(p, fs.readFileSync(p, "utf-8").replace(HOME_TRY_SLOT, () => homeTryHtml(quizBundles)), "utf-8"); }
    // Exam-guide pages (/jlpt…/): the same card before the article's second
    // section, shown only to the `new` arm of A/B tryq (ab.js calls jpTryShow)
    // and only to readers without practice history. GA 11-16 → 12-11: 1,424 new
    // readers landed on these pages and 7% of them answered a question.
    let n = 0;
    for (const g of lessonPages.filter((l) => l.level === "guides" && /^jlpt(-|$)/.test(l.id))) {
      const lvAttr = (/^jlpt-(n[1-5])-/.exec(g.id) || [])[1];
      for (const lang of PAGE_LANGS) {
        const f = path.join(ROOT, "dist", lang.dir, g.id, "index.html");
        if (!fs.existsSync(f)) continue;
        const html = fs.readFileSync(f, "utf-8"), a = html.indexOf("<article");
        const h2 = a < 0 ? -1 : html.indexOf("<h2", html.indexOf("<h2", a) + 3);
        if (h2 < 0 || html.includes('id="home-try"')) continue;
        const attrs = ` data-ab="tryq" data-where="${g.id}" data-base="${SITE_PATH}${lang.dir}"${lvAttr ? ` data-lv="${lvAttr.toUpperCase()}"` : ""}`;
        fs.writeFileSync(f, html.slice(0, h2) + homeTryHtml(quizBundles, attrs) + html.slice(h2), "utf-8");
        n++;
      }
    }
    console.log(`  Try-one card (A/B tryq) on ${n} exam-guide pages.`);
  }
  // Reading passages' read-aloud audio goes in the same request list as the examples.
  {
    const reqPath = path.join(ROOT, "dist", ".audio-requests.json");
    const reqs = JSON.parse(fs.readFileSync(reqPath, "utf-8"));
    fs.writeFileSync(reqPath, JSON.stringify(reqs.concat(QUIZ_AUDIO_REQUESTS)), "utf-8");
    console.log(`  Requested audio for ${QUIZ_AUDIO_REQUESTS.length} reading passages and question sentences.`);
  }
  // Levels whose practice has listening (choukai) questions.
  const ckLevels = Object.keys(quizBundles).filter((l) => Object.values(quizBundles[l].practice.types).some((t) => t.g === "choukai"));
  // Listening pictures (tools/choukai-images.py): the ones the questions use. Their
  // mp3s are in audio/choukai/, which CI copies with the rest of audio/.
  {
    const files = new Set();
    for (const { practice, mocks } of Object.values(quizBundles)) for (const q of [...practice.questions, ...mocks.flatMap((m) => m.test.questions)]) {
      if (q.pic) for (const f of q.pic.opts || [q.pic.scene]) files.add(f);
    }
    const out = path.join(ROOT, "dist", "images", "choukai");
    fs.mkdirSync(out, { recursive: true });
    for (const f of files) fs.copyFileSync(path.join(QUIZ_CK_IMG_DIR, f), path.join(out, f));
    if (files.size) console.log(`  Copied ${files.size} listening pictures.`);
  }
  const partSrc = {};   // { N2: { moji | bunpou | dokkai | choukai: { en, zh } } }: the data file of one part of a level (错题本 loads only those it needs)
  const quizPageIds = [], storyDate = {};   // storyDate: the day of the story a 每日日语 page opens with
  fs.mkdirSync(path.join(ROOT, "dist", "quiz"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "dist", "quiz.js"), QUIZ_JS_SRC, "utf-8");
  fs.writeFileSync(path.join(ROOT, "dist", "sync.js"), SYNC_JS_SRC, "utf-8");
  fs.writeFileSync(path.join(ROOT, "dist", "feedback.js"), FEEDBACK_JS_SRC, "utf-8");
  // Every question by level and part, the mock tests, and the revision of the questions that were changed (rev, when it
  // isn't 1: a miss from before the change is off the list): what site/today.js and /progress/ count by.
  const pgSrc = writeQuizData("progress-index.json", Object.fromEntries(Object.entries(quizBundles).map(([L, b]) => {
    const q = {}, rev = {};
    for (const x of b.practice.questions) if (!x.pre) {   // 预习 questions count on the level they belong to
      (q[b.practice.types[x.type].g] = q[b.practice.types[x.type].g] || []).push(x.id);
      if ((x.rev || 1) > 1) rev[x.id] = x.rev;
    }
    return [L, { q, rev, m: b.mocks.map((m) => m.test.id) }];
  })));

  Object.assign(site, { pgSrc, ckLevels, quizBundles, partSrc, quizPageIds, storyDate });
}

module.exports = { writeQuizDataByLang, writeQuizData, run };
