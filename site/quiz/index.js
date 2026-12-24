// The practice app is one script on the page (/quiz.js) written in parts: the files here in this order, inside one function.
// They share that function's scope: a name of one part is seen by all, so look for a name before adding it
// (two `var DAY` once made reviews wait a thousand days). They are pieces of a function, not modules: no import, no export.
const fs = require("fs"), path = require("path");

const PARTS = [
  "base",             // texts, icons, the explanation, folded parts
  "storage",          // the record jp_quiz_v1: load, save, repair
  "boot",             // the set waiting on this page, where the reader came from, loading the questions
  "words",            // saved words: tapping, cards, studying
  "why-wrong",        // why a question was missed
  "pick",             // which questions a set gets
  "record",           // an answer goes into the record
  "hooks",            // for the experiments script
  "home",             // the home of a practice page
  "analysis",         // level, weak types and points
  "set",              // starting a set, asking, passages with several questions
  "question",         // drawing a question
  "answer",           // AI, submitting, the explanation after an answer
  "wrong-questions",  // /wrong-questions/
  "done",             // saved questions, everything answered
  "result",           // the end of a set
  "challenge",        // ?play=chal
  "sprint",           // ?play=speed
  "mock",             // mock tests: list, sittings, the clock
  "mock-result",      // mock tests: score, result, review
  "listening",        // listening: player, transcript, the mock sitting
  "cards",            // flashcards
  "events",           // clicks and keys; the start
];

const HEAD = `/* Practice questions — /n5-practice/ and friends.
 *
 * Mounts on <div id="quiz-app" data-level="N5" data-src="/quiz/n5.en.json?v=…">.
 * The data is per page language (n5.en.json / n5.zh.json): each { zh, en }
 * pair carries only the page's language, so bi() reads one side.
 * The bundle comes from build-quiz.js (furigana already in the HTML).
 * Everything the reader does stays in this browser (localStorage
 * jp_quiz_v1): answer history, the review list (spaced repetition), the
 * set in progress, daily counts. Spec: docs/quiz-practice-spec.md; listening
 * (聴解) items: docs/quiz-listening-spec.md.
 * data-mode: mock (模拟考试), cards (背语法), wrong (错题本 /wrong-questions/, "─── 错题本" below).
 */`;

// One name declared twice at the top of the function would silently replace the other.
function sameNames(texts) {
  const seen = {};
  texts.forEach((text, i) => {
    for (const m of text.matchAll(/^  (?:async )?function (\w+)\(/gm)) {
      if (seen[m[1]]) throw new Error(`site/quiz: ${m[1]}() is in ${seen[m[1]]}.js and ${PARTS[i]}.js`);
      seen[m[1]] = PARTS[i];
    }
  });
}

function quizSource() {
  const texts = PARTS.map((p) => fs.readFileSync(path.join(__dirname, p + ".js"), "utf-8"));
  sameNames(texts);
  return HEAD + "\n(function () {\n" + texts.join("") + "})();\n";
}

module.exports = { quizSource, PARTS };
