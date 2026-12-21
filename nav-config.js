// The sidebar in one place (aileen, 2026-12-22: 全站导航优化 Phase 1): its rows, their names, the pages that belong
// to each row, and which row a practice set opened from elsewhere belongs to. Desktop, phones, both languages and
// all five levels are written from this list, and the sidebar's script (build.js) lights the one row it names:
// a new page gets its row here, nowhere else.
//   k     the row's id
//   href  where it leads; {l} = n5, {L} = N5 (rows of a level)
//   own   the other pages it stands for, besides its own address. Pages without a level (/grammar/, the hubs
//         for searches) are the same row in every level; `lessons: true` = every /lessonNN/ but the kana chart
// 考试信息 and the groups inside 学习工具 come from guide-groups.js (their own pages belong to them).
module.exports = {
  // The reader's own things: the same whatever the level is.
  mine: [
    { k: "review", href: "review/", zh: "今日复习", en: "Today’s review" },
    { k: "wrong", href: "review/#wrong", zh: "错题本", en: "Missed questions" },
    { k: "words", href: "words/", zh: "生词本", en: "Word list" },
    { k: "mycards", href: "my-grammar/", zh: "我的语法卡", en: "My grammar cards" },
    { k: "notes", href: "my-notes/", zh: "学习笔记", en: "My notes" },
    { k: "progress", href: "progress/", zh: "学习进度", en: "Progress" },
  ],
  // 系统学习: what there is to learn from.
  learn: [
    { k: "kana", href: "lesson00/", zh: "五十音图", en: "Kana chart" },   // every level (aileen, 2026-12-19)
    { k: "word", href: "{l}-words/", zh: "单词学习", en: "Learn words", own: "{l}-vocabulary-list {l}-kanji" },
    { k: "grammar", href: "{L}/", zh: "语法学习", en: "Learn grammar", lessons: true,
      own: "{L}_grammar_list {l}-cards {l}-grammar-audio jlpt-{l}-past-exam-grammar jlpt-{l}-key-grammar grammar grammar-audio" },
    { k: "hear", href: "{l}-news-audio/", zh: "听力材料", en: "Listening: news" },
    { k: "read", href: "{l}-news/", zh: "阅读材料", en: "Reading: news" },
  ],
  // 专项练习: questions.
  drill: [
    { k: "q-mix", href: "{l}-practice/", zh: "综合练习", en: "Mixed practice", own: "practice" },
    { k: "q-word", href: "{l}-vocabulary/", zh: "词汇练习", en: "Vocabulary practice", own: "vocabulary" },
    { k: "q-grammar", href: "{l}-grammar/", zh: "语法练习", en: "Grammar practice" },
    { k: "q-listen", href: "{l}-listening/", zh: "听力练习", en: "Listening practice", own: "listening" },
    { k: "q-read", href: "{l}-reading/", zh: "阅读练习", en: "Reading practice", own: "reading" },
    // 写作 (/{l}-writing/) left the list 2026-12-21 (owner): 15 readers opened it in its first days, none wrote a line.
    // The pages stay at their addresses (noindex); put a row back here to link them again.
    { k: "q-mock", href: "{l}-mock-test/", zh: "模拟考试", en: "Mock tests", own: "mock-test" },
  ],
  // 语法学习 (aileen, 2026-12-22: Phase 2): the pages of the row `grammar`, switched with the tabs of their shared
  // header (moduleHead() in build.js). Only what there is to learn from: the questions are 专项练习's, one link away.
  grammarTabs: [
    { href: "{L}/", zh: "课程学习", en: "Lessons" },
    { href: "{l}-cards/", zh: "语法记忆", en: "Memorize" },
    { href: "{l}-grammar-audio/", zh: "例句听读", en: "Listen & repeat" },
    { href: "jlpt-{l}-past-exam-grammar/", zh: "历年考点", en: "Past-test points" },
  ],
  // Pages one step below a tab (aileen, 2026-12-22: Phase 4): the same header with that tab current, their name after it
  // in the breadcrumb, a way back to it — and a link to them on the tab's own page (go).
  grammarSub: [
    { href: "{L}_grammar_list/", under: "{L}/", zh: "语法清单", en: "Grammar checklist", goZh: "查看语法清单", goEn: "Grammar checklist", backZh: "返回课程目录", backEn: "Back to the lessons" },
    { href: "jlpt-{l}-key-grammar/", under: "jlpt-{l}-past-exam-grammar/", zh: "高频考点", en: "Key points", goZh: "查看高频考点", goEn: "Key grammar points", backZh: "返回历年考点", backEn: "Back to past-test points" },
  ],
  // 单词学习 (aileen, 2026-12-22: Phase 3.1): the pages of the row `word`, under the same header (moduleHead()). The first
  // two are one page, /{l}-words/, in two views (?tab=list, WORD_VIEW_JS): `v` = the view. `levels` = who has the page.
  wordTabs: [
    { href: "{l}-words/", v: "study", zh: "背单词", en: "Study" },
    { href: "{l}-words/?tab=list", v: "list", zh: "单词表", en: "Word list" },
    { href: "{l}-vocabulary-list/", zh: "真题高频词", en: "Tested words" },
    { href: "{l}-kanji/", zh: "汉字表", en: "Kanji", levels: ["N5", "N4"] },
  ],
  // The practice pages are shared: a set belongs to where it was opened from. quiz.js names the place
  // (body[data-qfrom], kept with the set); the row it means:
  from: { lesson: "grammar", today: "review", wrong: "wrong", progress: "progress", notes: "notes" },
  // … and what the address says about it before quiz.js has run, so the row is right from the first paint.
  hash: [["^#(lesson|ref)=lesson", "lesson"], ["^#today$", "today"], ["^#review(list)?$", "wrong"], ["^#done$", "progress"], ["^#q=", "notes"]],
};
