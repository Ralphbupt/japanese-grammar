// The guides (grammar/guides/) by what a reader comes for. One list for everything that shows
// them: the /guides/ hub, the sidebar's 更多 links (`side`), previous / next, breadcrumbs.
// [page id, Chinese name, English name, Chinese note, English note]; order = shown order.
// A new guide goes into a group here — the build stops if one is missing.
// `levels`: the group is a row per level instead (two pages each).
module.exports = [
  { id: "exam", side: true, zh: "考试信息", en: "The exam", pages: [
    ["jlpt-july-2027", "2027 年 7 月考试", "July 2027 test", "日期、各级时间、报名", "Date, times by level, registration"],
    ["jlpt-results", "查成绩", "Results", "什么时候出分、怎么查、怎么看", "When they come out, how to check and read them"],
    ["jlpt-score-calculator", "估分器", "Score calculator", "填答对的题数，估算分数和能否合格", "Enter your correct answers, see your estimated score"],
    ["jlpt-december-2026", "2026 年 12 月考试", "December 2026 test", "出分时间、合格线", "Results date, pass marks"],
    ["jlpt-past-papers", "官方样题在哪下载", "Official sample questions", "官方免费公开的题目和录音", "What the JLPT itself publishes for free"],
    ["jlpt", "JLPT 是什么", "What is the JLPT?", "五个级别、题型、分数", "Five levels, test format, scores"],
  ] },
  { id: "tips", side: true, zh: "做题技巧", en: "Test tips", pages: [
    ["jlpt-test-tips", "各级别通用技巧", "Tips for every level", "常听到的技巧，用真题验证过", "Common tips, checked against real tests"],
    ["jlpt-vocabulary-grammar-tips", "文字词汇、语法", "Vocabulary and grammar", "每种题型怎么做", "How to do each question type"],
    ["jlpt-reading-tips", "阅读", "Reading", "时间分配、答案在哪", "Timing, where the answer hides"],
    ["jlpt-listening-tips", "听力", "Listening", "每种题型听什么", "What to listen for in each type"],
  ] },
  { id: "points", zh: "语法考点", en: "Grammar on the test", levels: [
    ["jlpt-{l}-key-grammar", "最常考的语法", "Most tested"],
    ["jlpt-{l}-past-exam-grammar", "历年真题考点", "All past-test points"],
  ] },
  { id: "compare", side: true, zh: "易混语法", en: "Easily confused", pages: [
    ["wa-vs-ga", "は 和 が", "は vs が", "主题还是主语", "Topic or subject"],
    ["ni-vs-de", "に 和 で", "に vs で", "场所、时间", "Places and times"],
    ["kara-vs-node", "から 和 ので", "から vs ので", "两种“因为”", "Two ways to say because"],
    ["teiru-vs-tearu", "ている・てある・ておく", "ている vs てある vs ておく", "动作进行、结果、事先准备", "In progress, result, done in advance"],
    ["ageru-kureru-morau", "あげる・くれる・もらう", "あげる vs くれる vs もらう", "谁给谁", "Who gives to whom"],
    ["to-ba-tara-nara", "と・ば・たら・なら", "と vs ば vs たら vs なら", "四种“如果”", "Four ways to say if"],
    ["tame-ni-vs-you-ni", "ために 和 ように", "ために vs ように", "两种“为了”", "Two ways to say in order to"],
    ["you-da-rashii-sou-da-mitai", "ようだ・らしい・そうだ・みたいだ", "ようだ vs らしい vs そうだ vs みたいだ", "四种“好像”", "Four ways to say it seems"],
    ["aida-ni-vs-uchi-ni", "あいだ・あいだに・うちに", "あいだ vs あいだに vs うちに", "在……期间、趁着", "During, while, before it changes"],
    ["hazu-vs-wake", "はずだ 和 わけだ", "はずだ vs わけだ", "“应该”和“难怪”", "Should be, and no wonder"],
  ] },
  { id: "more", side: true, zh: "入门和其他", en: "Basics and more", pages: [
    ["japanese-alphabet", "平假名、片假名、汉字", "The Japanese alphabet", "日语的三种文字", "Three scripts used together"],
    ["japanese-conjunctions", "接续词", "Conjunctions", "だから、それで、そこで……按级别整理", "だから, それで, そこで … by level"],
    ["i-love-you-in-japanese", "“我爱你”怎么说", "“I love you” in Japanese", "好き、大好き、愛してる", "好き, 大好き, 愛してる"],
    ["ai-japanese-speaking-prompts", "AI 口语提示词", "AI speaking prompts", "用 ChatGPT、Gemini 练口语", "Practise speaking with ChatGPT or Gemini"],
  ] },
];
