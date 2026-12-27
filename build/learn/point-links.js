const fs = require("fs");
const path = require("path");
const {
  loadLevel: loadQuizLevel, LEVELS: QUIZ_LEVELS, QUIZ_LINKS, ABOVE_LEVEL, aboveLevel,
} = require("../../build-quiz");
const { ROOT, ARTICLE_LEVELS, SUBSET_PAGES, SITE_PATH, NOTES_SRC } = require("../config");

const mockLevels = QUIZ_LEVELS.filter((lv) => fs.existsSync(path.join(ROOT, "questions", lv, "mock-1")));

function run(site) {
  const { lessonPages } = site;

  // ─── Generate individual lesson pages ───
  // Pages published once per language (PAGE_LANGS); links to them on a
  // non-root copy point at that language's copy.
  const localizedPageIds = new Set([...lessonPages.map(l => l.id), "N5", "N4", "N3", "N2", "N1", "guides", "grammar", "about", "changelog", "privacy", "terms", "contact", "pricing", "refund", "acceptable-use", "for-educators", "practice", "listening", "reading", "vocabulary", "mock-test", "grammar-audio", "words", "my-grammar", "my-notes", "discuss", "review", "wrong-questions", "progress", "speak", "survey", "messages", "extension", "app", "team", ...["n5", "n4", "n3", "n2", "n1"].flatMap((l) => [`${l}-practice`, `${l}-listening`, `${l}-mock-test`, `${l}-cards`, `${l}-grammar-audio`, `${l}-vocabulary-list`, `${l}-words`, `${l}-writing`, ...(ARTICLE_LEVELS[l] ? [`${l}-news`, `${l}-news-audio`] : []), ...(fs.existsSync(path.join(ROOT, "questions", "kanji", `${l}.json`)) ? [`${l}-kanji`] : [])]), ...SUBSET_PAGES.flatMap((p) => p.levels.map((l) => `${l.toLowerCase()}-${p.id}`))]);
  // "Practice this point" at the end of every grammar point that has practice
  // questions (questions/N*/lessonNN.json refs), linking to the practice page.
  const quizRefCount = {};
  if (QUIZ_LINKS) for (const lv of QUIZ_LEVELS) {
    for (const q of loadQuizLevel(lv).qs) for (const r of q.refs || []) if (/#\d+$/.test(r)) quizRefCount[`${lv}:${r}`] = (quizRefCount[`${lv}:${r}`] || 0) + 1;
  }
  const quizLessonCount = {};
  if (QUIZ_LINKS) for (const lv of QUIZ_LEVELS) {
    for (const q of loadQuizLevel(lv).qs) {
      // Grammar questions, and vocabulary questions on a word from the lesson's table.
      const ref = q._kind === "lesson" ? q.refs[0] : (q.refs || []).find((r) => /#vocab$/.test(r));
      if (ref) { const l = ref.split("#")[0]; quizLessonCount[`${lv}:${l}`] = (quizLessonCount[`${lv}:${l}`] || 0) + 1; if (q._kind !== "lesson") quizLessonCount[`${lv}:${l}:vocab`] = 1; }
      // Also practice questions of the level its grammar belongs to (ABOVE_LEVEL).
      const up = q._kind === "lesson" && aboveLevel(lv, q);
      if (up) { const l = q.refs[0].split("#")[0]; quizLessonCount[`${up}:${l}`] = (quizLessonCount[`${up}:${l}`] || 0) + 1; }
    }
  }
  const addQuizLinks = (html, id, level) => {
    if (!QUIZ_LINKS) return html;
    // JLPT guide: after "时间分配", a pointer to the timed mock tests.
    if (/^jlpt-/.test(id) && mockLevels.length) {
      return html.split(/(?=<h2[\s>])/).map((part) => {
        if (!/^<h2[^>]*\bid="时间分配/.test(part)) return part;
        const links = mockLevels.map((lv) => `<a href="${SITE_PATH}${lv.toLowerCase()}-mock-test/">⏱ ${lv} <span class="lang-zh">模拟题</span><span class="lang-en">mock test</span></a>`).join(" ");
        const link = `<p class="quiz-link"><span class="lang-zh">用计时模拟题练时间分配：</span><span class="lang-en">Practise your timing with a timed mock test:</span> ${links}</p>\n`;
        const hr = part.match(/<hr\s*\/?>\s*$/);
        return hr ? part.slice(0, hr.index) + link + hr[0] : part + link;
      }).join("");
    }
    if (!/^N[1-5]$/.test(level)) return html;
    const total = quizLessonCount[`${level}:${id}`];
    const lessonHref = `${SITE_PATH}${level.toLowerCase()}-practice/#lesson=${id}`;
    // Lessons that teach a higher level's grammar early (ABOVE_LEVEL in
    // build-quiz.js) say so, and point to that level's practice, which has
    // these questions as ordinary ones.
    const above = ABOVE_LEVEL[level] || {};
    const byLevel = {};
    if (above[id]) byLevel[above[id]] = ["all"];
    for (const [ref, lv] of Object.entries(above)) {
      const [lid, k] = ref.split("#");
      if (lid === id && k && lv !== above[id]) (byLevel[lv] = byLevel[lv] || []).push(k);
    }
    const notes = Object.entries(byLevel).map(([lv, ks]) => {
      const href = `${SITE_PATH}${lv.toLowerCase()}-practice/#lesson=${id}`;
      const zh = ks[0] === "all" ? `本课的语法在 JLPT 里属于 ${lv}，这里提前学` : `本课第 ${ks.join("、")} 点在 JLPT 里属于 ${lv}，这里提前学`;
      const en = ks[0] === "all" ? `This lesson's grammar is JLPT ${lv} level, taught early here` : `Point${ks.length > 1 ? "s" : ""} ${ks.join(", ")} of this lesson ${ks.length > 1 ? "are" : "is"} JLPT ${lv} level, taught early here`;
      return `<span class="lang-zh">${zh}${quizLessonCount[`${lv}:${id}`] ? `，<a href="${href}">${lv} 练习题</a>里也有本课的题` : ""}。</span><span class="lang-en">${en}${quizLessonCount[`${lv}:${id}`] ? `; its questions are in the <a href="${href}">${lv} practice</a> too` : ""}.</span>`;
    });
    if (notes.length) html = html.replace(/(<div class="lesson-meta">[\s\S]*?<\/div>\n?)/, `$1<p class="level-note">${notes.join(" ")}</p>\n`);
    const out = html.split(/(?=<h2[\s>])/).map((part) => {
      // 今日练习: at the end of each opened answer, the lesson's online questions
      // (just checked your answers — here's the next thing to do).
      if (/^<h2[^>]*\bid="(练习|今日练|今日練)/.test(part)) {
        // Answers written out under the questions (N3–N1 lessons: a **答案** /
        // ### 答案 block at the end of each language block) are folded like the
        // N5/N4 ones, so they don't give the exercise away.
        part = part.replace(/(?:<p><strong>(答案|Answers)<\/strong><\/p>|<h3[^>]*>(答案|Answers)<\/h3>)\n?([\s\S]*?)(?=<\/div>)/g,
          (m, a, b, body) => `<details class="ans-fold"><summary>${a || b}</summary>\n${body}</details>\n`);
      }
      if (total && /^<h2[^>]*\bid="(练习|今日练|今日練)/.test(part)) {
        part = part.replace(/<\/details>/g, `<p class="quiz-link quiz-link-ans"><a href="${lessonHref}" data-ql="answers">✍ <span class="lang-zh">做本课的选择题（${total} 题，自动判分）</span><span class="lang-en">Try this lesson's multiple-choice questions (${total}, marked for you)</span> →</a></p></details>`);
      }
      const k = (part.match(/^<h2[^>]*\bid="(\d+)\._/) || [])[1];
      const n = k && quizRefCount[`${level}:${id}#${k}`];
      if (!n) return part;
      // Before the section's closing <hr>, so it reads as part of the point.
      // + the reader's note on the same row: notes.js fills this box (it adds its own only
      // under headings without data-nt-done).
      const note = NOTES_SRC && part.includes(`data-g="${id}#${k}"`);
      const link = `<div class="gp-end"><p class="quiz-link" id="ql-${k}"><a href="${SITE_PATH}${level.toLowerCase()}-practice/#ref=${id}.${k}" data-ql="point">✍ <span class="lang-zh">练习本语法点（${n} 题）</span><span class="lang-en">Practice this point (${n} question${n > 1 ? "s" : ""})</span></a></p>${note ? `<div class="jp-nt jp-nt-lesson" data-nt="g:${id}#${k}"></div>` : ""}</div>\n`;
      if (note) part = part.replace(/^<h2/, '<h2 data-nt-done="1"');
      const hr = part.match(/<hr\s*\/?>\s*$/);
      return hr ? part.slice(0, hr.index) + link + hr[0] : part + link;
    }).join("");
    return out;
  };

  Object.assign(site, { localizedPageIds, quizLessonCount, addQuizLinks });
}

module.exports = { run };
