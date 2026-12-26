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
  // 首页: its other pages. The review is a task of the home page's 今日学习 (aileen, 2026-12-24: Phase 5.3); /review/ is
  // where it runs.
  home: { own: "review team" },
  // The reader's own things, what they have gathered: the same whatever the level is, evenly spaced (aileen, 2026-12-23:
  // Phase 5.1). These names are also the pages' H1 and the end of their breadcrumb (mineHead() in build.js); the pages
  // have no tabs of their own to each other. 错题本 = everything missed, a page of its own since Phase 5.2 (2026-12-24;
  // before, a part of /review/: /review/#wrong leads to it). 今日复习 left the list with Phase 5.3.
  mine: [
    { k: "progress", href: "progress/", zh: "学习进度", en: "Progress" },
    { k: "wrong", href: "wrong-questions/", zh: "错题本", en: "Missed questions" },
    { k: "words", href: "words/", zh: "生词本", en: "Word list" },
    { k: "mycards", href: "my-grammar/", zh: "语法本", en: "My grammar" },
    { k: "notes", href: "my-notes/", zh: "学习笔记", en: "My notes" },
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
  // 高频考点 is a tab beside 历年考点 and the audio belongs to 课程学习 since Phase 4.6.5 (2026-12-23).
  grammarTabs: [
    { href: "{L}/", zh: "课程学习", en: "Lessons" },
    { href: "{L}_grammar_list/", zh: "语法清单", en: "Checklist" },
    { href: "{l}-cards/", zh: "背语法", en: "Memorize" },
    { href: "jlpt-{l}-key-grammar/", zh: "高频考点", en: "Key points" },
    { href: "jlpt-{l}-past-exam-grammar/", zh: "历年考点", en: "Past-test points" },
  ],
  // Pages one step below a tab (aileen, 2026-12-22: Phase 4): the same header with that tab current, their name after it
  // in the breadcrumb, and a way back to it. The tab's own page links to them itself (.gh-listen beside 课程目录).
  grammarSub: [
    { href: "{l}-grammar-audio/", under: "{L}/", zh: "例句听读", en: "Listen & repeat", backZh: "返回课程目录", backEn: "Back to the lessons" },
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
  from: { lesson: "grammar", today: "home", wrong: "wrong", progress: "progress", notes: "notes" },
  // … and what the address says about it before quiz.js has run, so the row is right from the first paint.
  hash: [["^#(lesson|ref)=lesson", "lesson"], ["^#today(=|&|$)", "today"], ["^#review(list)?$", "wrong"], ["^#done$", "progress"], ["^#q=", "notes"]],
};
