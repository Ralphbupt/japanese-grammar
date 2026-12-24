const fs = require("fs");
const path = require("path");
const { loadLevel: loadQuizLevel, QUIZ_LINKS } = require("../../build-quiz");
const { ROOT, SITE_PATH, SUBSET_PAGES } = require("../config");

// Practice / mock test / flashcard links for a level that has questions.
// Asked for on every lesson page: the level's whole bank is read from disk once, not each time (138 s of a 186 s build).
const quizPagesOf = {}, quizPages = (level) => (quizPagesOf[level] = quizPagesOf[level] || quizPagesRead(level)).map((x) => ({ ...x }));
const quizPagesRead = (level) => {
  if (!QUIZ_LINKS || !/^N[1-5]$/.test(level) || !loadQuizLevel(level).qs.length) return [];
  const lv = level.toLowerCase();
  return [
    { href: `${SITE_PATH}${lv}-practice/`, zh: "✍ 练习题", en: "✍ Practice questions" },
    loadQuizLevel(level).qs.some((q) => q._kind === "choukai") && { href: `${SITE_PATH}${lv}-listening/`, zh: "🎧 听力练习", en: "🎧 Listening practice" },
    fs.existsSync(path.join(ROOT, "questions", level, "mock-1")) && { href: `${SITE_PATH}${lv}-mock-test/`, zh: "⏱ 模拟题", en: "⏱ Mock test" },
    ...SUBSET_PAGES.filter((p) => p.levels.includes(level)).map((p) => ({ href: `${SITE_PATH}${lv}-${p.id}/`, zh: `${p.ic} ${p.zh}练习`, en: `${p.ic} ${p.en} practice` })),
    { href: `${SITE_PATH}${lv}-cards/`, zh: "🗂 语法卡片", en: "🗂 Grammar flashcards" },
    fs.existsSync(path.join(ROOT, "questions", "grammar-audio", `${lv}.json`)) && { href: `${SITE_PATH}${lv}-grammar-audio/`, zh: "🎧 语法听读", en: "🎧 Grammar audio" },
  ].filter(Boolean);
};
// Link text that says what the page is, the way people search for it
// ("JLPT N5 listening practice"), for links outside the sidebar.
const quizLinkText = (q, level, en) => {
  const kind = (q.href.match(/-([a-z-]+)\/$/) || [])[1];
  const T = { practice: ["✍ JLPT " + level + " 练习题", "✍ JLPT " + level + " practice test"], listening: ["🎧 JLPT " + level + " 听力练习", "🎧 JLPT " + level + " listening practice"],
    reading: ["📖 JLPT " + level + " 阅读练习", "📖 JLPT " + level + " reading practice"], vocabulary: ["🔤 JLPT " + level + " 词汇练习", "🔤 JLPT " + level + " vocabulary practice"],
    grammar: ["✍ JLPT " + level + " 语法练习", "✍ JLPT " + level + " grammar practice"],
    "mock-test": ["⏱ JLPT " + level + " 模拟题", "⏱ JLPT " + level + " mock test"], cards: ["🗂 " + level + " 语法卡片", "🗂 " + level + " grammar flashcards"],
    "grammar-audio": ["🎧 " + level + " 语法听读", "🎧 " + level + " grammar audio"] }[kind];
  return T ? T[en ? 1 : 0] : en ? q.en : q.zh;
};
// Grammar audio: lesson id → { level page, points } (questions/grammar-audio/{lv}.json).
let gaLessonMap = null;
const gaLesson = (id) => {
  if (!gaLessonMap) {
    gaLessonMap = {};
    for (const lv of ["n5", "n4", "n3", "n2", "n1"]) {
      const f = path.join(ROOT, "questions", "grammar-audio", `${lv}.json`);
      if (!fs.existsSync(f)) continue;
      for (const it of JSON.parse(fs.readFileSync(f, "utf-8")).items) {
        const e = gaLessonMap[it.lesson] = gaLessonMap[it.lesson] || { lv, n: 0 };
        e.n++;
      }
    }
  }
  return gaLessonMap[id];
};
// The end of a grammar lesson (aileen, 2026-12-21: 语法课程课后区域). After the last section, in this order:
// 课后巩固 (this lesson's questions, its audio) → 继续学习 (the next lesson) →
// 延伸学习 (related grammar and the level's material, both folded) → comments → the board → the ad.
// lessonSplit() takes the related links and the review schedule off the lesson's html (the schedule is not
// shown on any page for now: the boxes and their ticks are kept for the daily plan), lessonEnd() writes the rest below it. One solid button in the whole block. GA: quiz_link {where: end | audio | more},
// next_lesson / prev_lesson, cross_link_click as before; lesson_end_open {k} for the folds.
const T2 = (zh, en) => `<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>`;

module.exports = { quizPages, quizLinkText, gaLesson, T2 };
