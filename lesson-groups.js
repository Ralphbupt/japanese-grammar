// How the N5 and N4 lessons are grouped, and the same grammar points sorted by what
// they are for. (A reader's note, 2026-12-15: N5 / N4 read as a list of patterns, while
// N3–N1 lesson names already say the function — 原因・理由, 逆接 ….)
//
// Nothing here moves a grammar point: lessons, point numbers and addresses stay as they
// are (notes, 已掌握 marks, practice questions and Anki cards hang on "lessonNN#K").
//
// LESSON_GROUPS[level]: blocks of lessons in reading order — small headings in the
//   sidebar and on the level's overview page. Every lesson of the level must be in one.
// POINT_TOPICS[level]: the level's grammar points by function, for the overview page.
//   An item is [label, "lessonNN#K"] (or "lessonNN" for a whole lesson); the label is
//   a string, or [zh, en] where the two pages need different words. A point may sit
//   under several topics (〜ために: purpose and intention). build.js stops if a
//   reference no longer matches a "## K." heading.

const LESSON_GROUPS = {
  N5: [
    { zh: "入门与助词", en: "Kana, sentences & particles", ids: ["lesson00", "lesson01", "lesson02"] },
    { zh: "动词变形 ①　ます・て・ない・た", en: "Verb forms 1: ます・て・ない・た", ids: ["lesson03", "lesson04", "lesson05", "lesson06", "lesson07"] },
    { zh: "形容词与条件", en: "Adjectives & conditionals", ids: ["lesson08", "lesson09", "lesson10"] },
    { zh: "动词变形 ②　可能・被动・意向", en: "Verb forms 2: potential, passive, volitional", ids: ["lesson11", "lesson12"] },
    { zh: "推测与样态", en: "Conjecture & appearance", ids: ["lesson13", "lesson14"] },
    { zh: "接续・时间・程度与总复习", en: "Linking, time, degree & review", ids: ["lesson15", "lesson16", "lesson17"] },
  ],
  N4: [
    { zh: "动词的态　使役・被动・授受", en: "Voice: causative, passive, giving & receiving", ids: ["lesson18", "lesson19", "lesson20"] },
    { zh: "变化与决定　ように・こと", en: "Change & decisions: ように・こと", ids: ["lesson21", "lesson22"] },
    { zh: "动作的阶段与状态", en: "Stages of an action & states", ids: ["lesson23", "lesson24"] },
    { zh: "引用与说明", en: "Quoting & explaining", ids: ["lesson25", "lesson26"] },
    { zh: "敬语", en: "Keigo", ids: ["lesson27", "lesson28", "lesson29"] },
    { zh: "更多句型与总复习", en: "More patterns & review", ids: ["lesson30", "lesson31", "lesson32", "lesson33", "lesson34"] },
  ],
};

const POINT_TOPICS = {
  N5: [
    { zh: "句子的基本", en: "Sentence basics", items: [
      ["〜です／〜ではありません", "lesson01#1"], ["は", "lesson01#2"], ["が", "lesson01#3"], ["は vs が", "lesson01#4"],
      ["〜がある／〜がいる", "lesson17#1"], [["敬体・简体", "Polite & plain style"], "lesson02#10"],
    ] },
    { zh: "助词", en: "Particles", items: [
      ["を", "lesson02#1"], ["に", "lesson02#2"], ["で", "lesson02#3"], ["の", "lesson02#4"], ["も", "lesson02#5"],
      ["から・まで", "lesson02#6"], ["へ", "lesson02#7"], ["と", "lesson02#8"], ["よ・ね・な", "lesson02#9"],
      ["〜や〜（など）", "lesson17#5"], ["〜だけ", "lesson17#6"], ["〜くらい／〜ぐらい", "lesson17#4"],
      [["疑问词＋か／も／でも", "Question word + か／も／でも"], "lesson16#1"],
    ] },
    { zh: "动词的变形", en: "Verb forms", items: [
      [["动词分类", "Verb groups"], "lesson03#0"], ["ます形", "lesson03#1"], ["て形", "lesson04#1"], ["ない形", "lesson06#1"],
      ["た形", "lesson07#1"], ["可能形", "lesson11#1"], ["受身形", "lesson11#2"], ["意向形", "lesson12#1"],
    ] },
    { zh: "请求・许可・禁止・义务", en: "Requests, permission, prohibition, obligation", items: [
      ["〜てください／〜ないでください", "lesson05#2"], ["〜てもいい", "lesson05#3"], ["〜てはいけない", "lesson05#4"],
      ["〜なければならない", "lesson06#2"], ["〜なくてもいい", "lesson06#3"], ["〜ないで／〜なくて", "lesson06#5"],
    ] },
    { zh: "时间与动作的阶段", en: "Time & stages of an action", items: [
      ["〜ている", "lesson05#1"], ["〜てから", "lesson05#5"], ["〜前に／〜後で", "lesson15#7"], ["〜とき", "lesson15#9"],
      ["〜ながら", "lesson16#4"], ["〜たばかり", "lesson07#4"], ["〜たことがある", "lesson07#2"], ["〜ことがある", "lesson15#2"],
    ] },
    { zh: "接续：原因・转折・并列", en: "Linking: reason, contrast, listing", items: [
      ["〜ので／〜から", "lesson15#5"], ["〜し", "lesson15#6"], ["〜のに", "lesson15#4"], ["〜のだ／〜んだ", "lesson15#3"],
      ["〜て（て形接续）", "lesson04#2"], ["〜たり〜たりする", "lesson07#3"], ["〜や〜（など）", "lesson17#5"],
    ] },
    { zh: "条件", en: "Conditionals", items: [
      ["〜と", "lesson09#1"], ["〜ば", "lesson09#2"], ["〜たら", "lesson10#1"], ["〜なら", "lesson10#2"],
      [["四种条件对比", "The four compared"], "lesson10#3"],
    ] },
    { zh: "形容词・比较・程度", en: "Adjectives, comparison, degree", items: [
      [["い形容词", "い-adjectives"], "lesson08#1"], [["な形容词", "な-adjectives"], "lesson08#2"],
      [["比较：より・ほう・一番", "Comparison: より・ほう・一番"], "lesson08#3"], [["形容词副词化 〜く／〜に", "Adjective → adverb 〜く／〜に"], "lesson08#4"],
      ["〜すぎる", "lesson16#2"], ["〜やすい／〜にくい", "lesson16#3"], ["〜のが好き／上手／下手", "lesson17#3"],
      ["〜くらい／〜ぐらい", "lesson17#4"], ["〜だけ", "lesson17#6"],
    ] },
    { zh: "能力与方法", en: "Ability & how-to", items: [
      ["可能形", "lesson11#1"], ["〜ことができる", "lesson15#1"], ["〜のが上手／得意", "lesson17#3"], ["〜方（かた）", "lesson16#5"],
    ] },
    { zh: "意志・愿望・目的", en: "Intention, desire, purpose", items: [
      ["意向形（〜よう）", "lesson12#1"], ["〜つもりだ", "lesson12#2"], ["〜予定だ", "lesson12#3"], ["〜ましょう／〜ましょうか", "lesson12#5"],
      ["〜たい／〜たがる／〜ほしい", "lesson12#6"], ["〜ために", "lesson15#8"], ["〜に行く／〜に来る", "lesson17#2"],
    ] },
    { zh: "推测・样态・传闻", en: "Conjecture, appearance, hearsay", items: [
      ["〜でしょう／〜だろう", "lesson13#1"], ["〜かもしれない", "lesson13#2"],
      [["〜そうだ（样态）", "〜そうだ (looks like)"], "lesson13#3"], [["〜そうだ（传闻）", "〜そうだ (I heard)"], "lesson13#4"],
      ["〜ようだ", "lesson14#1"], ["〜みたいだ", "lesson14#2"], ["〜らしい", "lesson14#3"], ["〜っぽい", "lesson14#4"],
    ] },
  ],
  N4: [
    { zh: "动词的变形（态）", en: "Verb forms (voice)", items: [
      ["使役形", "lesson18#1"], ["受身形", "lesson19#1"], ["使役受身形", "lesson19#2"], ["命令形・禁止形", "lesson32#7"],
      [["变形总对照表", "All forms in one table"], "lesson19#4"],
    ] },
    { zh: "授受", en: "Giving & receiving", items: [
      ["あげる・もらう・くれる", "lesson20#1"], ["〜てあげる／〜てもらう／〜てくれる", "lesson20#3"],
      ["〜させてあげる／〜させてもらう", "lesson18#2"], [["敬语版：さしあげる・いただく・くださる", "Honorific: さしあげる・いただく・くださる"], "lesson20#2"],
    ] },
    { zh: "变化与决定（なる・する）", en: "Change & decisions (なる・する)", items: [
      ["〜ようになる", "lesson21#2"], ["〜なくなる", "lesson21#6"], ["〜ことになる", "lesson22#2"], ["〜ていく／〜てくる", "lesson30#3"],
      ["〜ようにする", "lesson21#1"], ["〜ことにする", "lesson22#1"],
    ] },
    { zh: "目的与用途", en: "Purpose", items: [
      [["〜ように（目的）", "〜ように (so that)"], "lesson21#3"], [["〜のに（用途）", "〜のに (for doing)"], "lesson31#7"],
    ] },
    { zh: "愿望・劝告・命令", en: "Wishes, advice, commands", items: [
      ["〜てほしい", "lesson30#2"], ["〜たらどう（ですか）", "lesson33#5"], ["〜必要がある／〜必要はない", "lesson32#6"],
      ["〜ことはない", "lesson31#3"], ["〜なさい", "lesson32#4"], ["命令形・禁止形", "lesson32#7"], ["〜ように言う／〜ように頼む", "lesson21#4"],
    ] },
    { zh: "动作的阶段", en: "Stages of an action", items: [
      ["〜ところだ", "lesson23#2"], ["〜たばかり／〜ばかり", "lesson23#1"], ["〜てしまう", "lesson23#3"],
      ["〜出す／〜始める／〜続ける", "lesson31#5"], ["〜てみる", "lesson30#5"],
    ] },
    { zh: "准备与结果状态", en: "Preparation & resulting states", items: [
      ["〜ておく", "lesson24#1"], ["〜てある", "lesson24#2"], ["〜たまま", "lesson24#7"],
      [["ている／てある／ておく／てしまう 对比", "ている／てある／ておく／てしまう compared"], "lesson24#3"],
    ] },
    { zh: "时间・场合・数量", en: "Time, situations, amounts", items: [
      ["〜あいだ／〜あいだに", "lesson33#1"], ["〜までに", "lesson33#2"], ["〜て以来", "lesson24#5"], ["〜中（じゅう・ちゅう）", "lesson33#9"],
      ["〜おきに", "lesson33#3"], ["〜ずつ", "lesson33#8"], ["〜場合は", "lesson33#4"], ["〜ても", "lesson30#1"],
    ] },
    { zh: "引用与思考", en: "Quoting & thinking", items: [
      ["〜という", "lesson25#1"], ["〜ということ", "lesson25#2"], ["〜というのは〜ことだ", "lesson25#3"], ["〜といえば", "lesson25#4"],
      ["〜と思う／〜と思っている", "lesson32#1"], ["〜かどうか", "lesson32#2"],
    ] },
    { zh: "说明与判断（はず・わけ・もの）", en: "Explaining & judging (はず・わけ・もの)", items: [
      ["〜はずだ", "lesson22#5"], ["〜わけだ", "lesson26#1"], ["〜わけがない／わけではない／わけにはいかない", "lesson26#2"],
      ["〜ものだ", "lesson26#3"], ["〜ことがある", "lesson22#4"],
    ] },
    { zh: "程度・比喻・感觉", en: "Degree, likeness, senses", items: [
      ["〜すぎる", "lesson31#1"], ["〜やすい／〜にくい", "lesson31#2"], ["〜さ", "lesson31#6"], ["〜方（かた）", "lesson31#4"],
      ["〜のように／〜のような", "lesson32#3"], ["〜と同じ", "lesson32#8"], ["〜がする", "lesson32#5"],
    ] },
    { zh: "感情", en: "Feelings", items: [
      ["〜てよかった／〜なくてよかった", "lesson33#6"], ["〜てすみません", "lesson33#7"], ["〜がる", "lesson30#4"],
      [["〜てしまう（遗憾）", "〜てしまう (regret)"], "lesson23#3"],
    ] },
    { zh: "敬语", en: "Keigo", items: [
      [["敬语三类总览", "The three kinds of keigo"], "lesson27#1"], [["尊敬语特殊动词", "Special honorific verbs"], "lesson27#2"],
      ["お〜になる", "lesson27#3"], [["〜（ら）れる（尊敬）", "〜（ら）れる (honorific)"], "lesson27#4"], ["お〜です", "lesson27#6"],
      [["谦让语特殊动词", "Special humble verbs"], "lesson28#1"], ["お〜する", "lesson28#2"], ["〜（さ）せていただく", "lesson28#3"],
      ["お〜いただく", "lesson28#5"], ["承る", "lesson28#6"], [["商务场景", "Business scenes"], "lesson29"],
    ] },
  ],
};

module.exports = { LESSON_GROUPS, POINT_TOPICS };
