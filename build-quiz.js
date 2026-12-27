#!/usr/bin/env node
/**
 * Practice questions: questions/N{level}/*.json → dist/quiz/{level}.json
 *
 * Three kinds of file per level (authoring rules: questions/README.md):
 *
 *   lessonNN.json   grammar questions on one lesson's grammar points
 *     bunpou    文の文法1  stem has one （　）
 *     narabe    文の文法2  stem has four slots, three [_] and one [★]; `order`
 *                         lists option indices in sentence order, the answer is
 *                         whatever lands on ★
 *   joshi.json      particle fill-in (type joshi, ids n5-js-001): one （　）, four
 *                   particles as options (1–4 hiragana), full + tr like bunpou,
 *                   refs optional (verb–particle pairings have no lesson point)
 *   moji-goi*.json  vocabulary (no furigana anywhere, like the real section)
 *     kanji     漢字読み    <<漢字>> underlined in the stem, options are readings
 *     hyouki    表記       <<かな>> underlined, options are spellings
 *     bunmyaku  文脈規定   stem has one （　）, options are words
 *     iikae     言い換え    <<…>> underlined, options are whole sentences
 *   dokkai*.json    passages, each with its own questions
 *     bunshou   文章の文法  blanks [[1]] [[2]] … in the passage, one question
 *                         per blank in order (no `q` text)
 *     short / mid / info  内容理解（短文）/（中文）/ 情報検索; each question has `q`.
 *                         Passage lines starting with | are a table.
 *   choukai-*.json  listening scripts (format: docs/quiz-listening-spec.md §8)
 *     kadai / point / gaiyou / hatsuwa / sokuji / tougou (→ `ctougou` here, as
 *                         `tougou` is the reading one). Options keep their file
 *                         order (the audio speaks them in it). A recording with
 *                         several questions (`questions`, 統合理解 2番 on) becomes
 *                         one question each, n2-ck-602-1, -2 …, kept together
 *                         like a passage's (`passage` = the item's id). An item is used
 *                         only while audio/choukai/index.json has audio made
 *                         from its current script; pictures likewise from
 *                         images/choukai/index.json (tools/choukai-*.py).
 *
 * Every question: options (4), answer (index, except narabe), why {zh,en},
 * wrong (one {zh,en} per option, null for the right one), difficulty 1–3.
 * Grammar questions also need refs ("lessonNN#K" = grammar point K), full
 * (the finished sentence) and tr {zh,en}; vocabulary questions need tr (of the
 * stem sentence) and may cite "lessonNN#vocab". Passages carry tr {zh,en} for
 * the whole text. Ids are permanent (progress is keyed on them):
 * n5-l05-001, n5-mg-001, n5-dk-001 (its questions become n5-dk-001-1, -2 …).
 *
 * build.js calls buildQuiz() with kuroshiro's furigana helper; on its own
 * (`node build-quiz.js`) this only validates the files.
 */
const { audioId } = require("./lib/audio-id");
const fs = require("fs");
const path = require("path");
const WORDS = require("./build-words.js");

const ROOT = __dirname;
// The practice / mock test / flashcard pages: until they're public they are
// built and reachable by URL, but noindex, out of the sitemap and unlinked.
// Links to them (sidebar, home, level pages, lessons, guides, /anki/) show
// once they're public, or in a local preview build (QUIZ_PREVIEW=1).
const QUIZ_PUBLIC = true;
const QUIZ_LINKS = QUIZ_PUBLIC || process.env.QUIZ_PREVIEW === "1";
const LEVELS = ["N5", "N4", "N3", "N2", "N1"].filter((l) => fs.existsSync(path.join(ROOT, "questions", l)));
const GROUPS = {
  moji: { zh: "文字・语汇", en: "Vocabulary", ja: "文字・語彙" },
  bunpou: { zh: "语法", en: "Grammar", ja: "文法" },
  dokkai: { zh: "阅读", en: "Reading", ja: "読解" },
  choukai: { zh: "听力", en: "Listening", ja: "聴解" },
};
const TYPES = {
  kanji: { g: "moji", zh: "汉字读音", en: "Kanji reading", ja: "漢字読み" },
  hyouki: { g: "moji", zh: "汉字写法", en: "Writing", ja: "表記" },
  gokeisei: { g: "moji", zh: "构词", en: "Word formation", ja: "語形成" },
  bunmyaku: { g: "moji", zh: "选词填空", en: "Word in context", ja: "文脈規定" },
  iikae: { g: "moji", zh: "同义句", en: "Paraphrase", ja: "言い換え類義" },
  youhou: { g: "moji", zh: "词语用法", en: "Usage", ja: "用法" },
  bunpou: { g: "bunpou", zh: "文法形式", en: "Grammar form", ja: "文の文法1" },
  joshi: { g: "bunpou", zh: "助词填空", en: "Particles", ja: "助詞" },
  narabe: { g: "bunpou", zh: "句子排序 ★", en: "Sentence order ★", ja: "文の文法2" },
  bunshou: { g: "bunpou", zh: "文章语法", en: "Grammar in a text", ja: "文章の文法" },
  short: { g: "dokkai", zh: "短文阅读", en: "Short passages", ja: "内容理解（短文）" },
  mid: { g: "dokkai", zh: "中篇阅读", en: "Mid-length passages", ja: "内容理解（中文）" },
  long: { g: "dokkai", zh: "长篇阅读", en: "Long passages", ja: "内容理解（長文）" },
  tougou: { g: "dokkai", zh: "综合理解", en: "Comparing two texts", ja: "統合理解" },
  shuchou: { g: "dokkai", zh: "主张理解", en: "The author's argument", ja: "主張理解（長文）" },
  info: { g: "dokkai", zh: "信息检索", en: "Finding information", ja: "情報検索" },
  kadai: { g: "choukai", zh: "课题理解", en: "Task-based listening", ja: "課題理解" },
  point: { g: "choukai", zh: "要点理解", en: "Listening for the point", ja: "ポイント理解" },
  gaiyou: { g: "choukai", zh: "概要理解", en: "Listening for the gist", ja: "概要理解" },
  hatsuwa: { g: "choukai", zh: "说话表达", en: "What do you say?", ja: "発話表現" },
  sokuji: { g: "choukai", zh: "即时应答", en: "Quick response", ja: "即時応答" },
  ctougou: { g: "choukai", zh: "综合理解（听力）", en: "Integrated listening", ja: "統合理解" },
};
const FILE_TYPES = {
  lesson: ["bunpou", "narabe"],
  joshi: ["joshi"],
  "moji-goi": ["kanji", "hyouki", "gokeisei", "bunmyaku", "iikae", "youhou"],
  dokkai: ["bunshou", "short", "mid", "long", "tougou", "shuchou", "info"],
  choukai: ["kadai", "point", "gaiyou", "hatsuwa", "sokuji", "ctougou"],
};
// Options spoken in the audio, not printed: shown only after answering.
const SPOKEN = new Set(["gaiyou", "hatsuwa", "sokuji"]);
// Furigana like the real test: never in the vocabulary section, and from N3
// up not in grammar or reading either. The finished sentence and the
// explanations shown after answering keep it at every level.
const NO_RUBY = new Set(FILE_TYPES["moji-goi"]);
const RUBY_LEVELS = new Set(["N5", "N4"]);
// N3, like the real test, has furigana only on words with kanji above N4: a
// word written entirely in N5/N4 kanji (the usual JLPT lists) goes bare.
const ABOVE_N4_RUBY = new Set(["N3"]);
const BASIC_KANJI = new Set([..."日一国人年大十二本中長出三時行見月分後前生五間上東四今金九入学高円子外八六下来気小七山話女北午百書先名川千水半男西電校語土木聞食車何南万毎白天母火右読友左休父雨" +
  "会同事自社発者地業方新場員立開手力問代明動京目通言理体田主題意不作用度強公持野以思家世多正安院心界教文元重近考画海売知道集別物使品計死特私始朝運終台広住真有口少町料工建空急止送切転研足究楽起着店病質待試族銀早映親験英医仕去味写字答夜音注帰古歌買悪図週室歩風紙黒花春赤青館屋色走秋夏習駅洋旅服夕借曜飲肉貸堂鳥飯勉冬昼茶弟牛魚兄犬妹姉漢光声達部合遅乗寝晩降洗窓雪耳々"]);
const dropBasicRuby = (html) => html.replace(/<ruby>([^<]+)<rp>\(<\/rp><rt>[^<]*<\/rt><rp>\)<\/rp><\/ruby>/g, (m, k) => ([...k].every((c) => BASIC_KANJI.has(c) || !/[一-龯]/.test(c)) ? k : m));
const rubyMode = (level) => (RUBY_LEVELS.has(level) ? true : ABOVE_N4_RUBY.has(level) ? "above" : false);

// Grammar the lessons teach earlier than the JLPT tests it: the N5 lessons
// cover conditionals, potential/passive, そうだ/ようだ … which the usual lists
// put at N4. Their questions carry `pre` ("N4"): practice by lesson and the
// review list keep them; daily sets, practice by type and the analysis of
// the level leave them out. A whole lesson or one grammar point (lessonNN#K);
// only points every common list puts higher (つもり, 予定, でしょう stay N5).
// Question types whose wrong options are real words too, so all options feed
// the word list (kanji / hyouki / bunpou / bunshou options can be made up).
const REAL_OPTIONS = new Set(["bunmyaku", "iikae", "youhou", "gokeisei", "short", "mid", "long", "info", "tougou", "shuchou"]);

const ABOVE_LEVEL = {
  N5: {
    "lesson07#4": "N4",                                   // たばかり
    lesson09: "N4", lesson10: "N4", lesson11: "N4",       // と・ば・たら・なら; 可能形・受身形
    "lesson12#1": "N4", "lesson12#4": "N4",               // 意向形; つもり vs 予定 vs ようと思う
    "lesson13#2": "N4", "lesson13#3": "N4", "lesson13#4": "N4",   // かもしれない; そうだ ×2
    lesson14: "N4", "lesson14#4": "N3",                   // ようだ・みたいだ・らしい; っぽい
    "lesson15#2": "N4", "lesson15#4": "N4", "lesson15#6": "N4", "lesson15#8": "N4",   // ことがある/ことはない, のに, し, ために
    "lesson16#2": "N4", "lesson16#3": "N4", "lesson16#5": "N4",   // すぎる, やすい/にくい, 方
  },
  N3: {
    "lesson37#5": "N2",                                   // 上は
    "lesson44#3": "N2", "lesson44#4": "N2", "lesson44#5": "N2",   // ざるを得ない, かねる, かねない
    "lesson45#3": "N2",                                   // 得る/得ない
  },
};
function aboveLevel(level, q) {
  const map = ABOVE_LEVEL[level];
  const ref = map && (q.refs || []).find((r) => !/#vocab$/.test(r));
  return ref ? map[ref] || map[ref.split("#")[0]] || null : null;
}

// Grammar points the real JLPT has asked (questions/exam-grammar/{n1,n2,n3}.json,
// our own count of the papers: rows with `lesson: { id, no }`, `also`, `years`).
// A grammar question whose first ref is one of them gets `zt` =
// [{ lv, n, last }, …], the page's own level first, then higher, then lower:
// shown after answering ("N3 真题考过 8 次 · N2 考过 3 次").
const EXAM_POINTS = (() => {
  const dir = path.join(__dirname, "questions", "exam-grammar"), out = new Map();
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => /^n\d\.json$/.test(f))) {
    const lv = f.slice(0, 2).toUpperCase();
    for (const r of JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"))) {
      if (!r.lesson) continue;
      for (const key of [`${r.lesson.id}#${r.lesson.no}`, ...(r.also || [])]) {
        // several rows on one lesson point: count every sitting once
        const e = out.get(key) || {};
        (e[lv] = e[lv] || new Set()); r.years.forEach((y) => e[lv].add(y));
        out.set(key, e);
      }
    }
  }
  return out;
})();
const EXAM_ORDER = ["N5", "N4", "N3", "N2", "N1"];
function examTag(q, level) {
  if (!GRAMMAR_TYPES.includes(q.type)) return null;
  const ref = (q.refs || []).find((r) => !/#vocab$/.test(r)), e = ref && EXAM_POINTS.get(ref);
  if (!e) return null;
  const o = EXAM_ORDER.indexOf(level), rank = (lv) => { const i = EXAM_ORDER.indexOf(lv); return i === o ? -1 : i > o ? i : 10 + (o - i); };
  // of: sittings we have at that level, only when the set is partial (N4 / N5)
  return Object.keys(e).sort((a, b) => rank(a) - rank(b)).map((lv) => ({ lv, n: e[lv].size, last: [...e[lv]].sort().pop(), ...(EXAM_TOTAL[lv] < 30 ? { of: EXAM_TOTAL[lv] } : {}) }));
}
const EXAM_TOTAL = (() => {
  const dir = path.join(__dirname, "questions", "exam-grammar"), out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => /^n\d\.json$/.test(f)))
    out[f.slice(0, 2).toUpperCase()] = new Set(JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")).flatMap((r) => r.years)).size;
  return out;
})();

// Mock test layout per level: sittings (minutes, types in order; each type
// is one もんだい) and scoring (official sections, each a set of types).
// The listening sitting is used only by a mock that has listening files; its
// score part (max/min from `listening`) is added then. `pause`: seconds to
// answer after each item (docs/quiz-listening-spec.md §6, mock column).
// Item counts per type: questions/README.md.
const MOJI = { key: "moji", zh: "言语知识（文字・语汇）", en: "Language knowledge (vocabulary)", ja: "言語知識（文字・語彙）" };
const BUNPOU = { key: "bunpou", zh: "言语知识（语法）・阅读", en: "Language knowledge (grammar) & reading", ja: "言語知識（文法）・読解" };
const GENGO_ALL = { key: "gengo", zh: "言语知识・阅读", en: "Language knowledge & reading", ja: "言語知識（文字・語彙・文法）・読解" };
const GENGO = { key: "gengo", zh: "言语知识（文字・语汇・语法）", en: "Language knowledge", ja: "言語知識（文字・語彙・文法）" };
const DOKKAI = { key: "dokkai", zh: "阅读", en: "Reading", ja: "読解" };
const LISTENING = { max: 60, min: 19 };
const CHOUKAI = { key: "choukai", zh: "听力", en: "Listening", ja: "聴解", listening: true, pause: { kadai: 16, point: 16, gaiyou: 16, ctougou: 16, hatsuwa: 6.5, sokuji: 6.5 } };
const CK_SHORT = ["kadai", "point", "hatsuwa", "sokuji"], CK_LONG = ["kadai", "point", "gaiyou", "sokuji", "ctougou"];
const GRAMMAR_TYPES = ["bunpou", "joshi", "narabe", "bunshou"];
const MOCK = {
  N5: {
    sections: [{ ...MOJI, minutes: 20, types: ["kanji", "hyouki", "bunmyaku", "iikae"] }, { ...BUNPOU, minutes: 40, types: [...GRAMMAR_TYPES, "short", "mid", "info"] }, { ...CHOUKAI, minutes: 30, types: CK_SHORT }],
    scoring: [{ ...GENGO_ALL, max: 120, min: 38, types: ["kanji", "hyouki", "bunmyaku", "iikae", ...GRAMMAR_TYPES, "short", "mid", "info"] }],
    listening: LISTENING, pass: 80,
  },
  N4: {
    sections: [{ ...MOJI, minutes: 25, types: ["kanji", "hyouki", "bunmyaku", "iikae", "youhou"] }, { ...BUNPOU, minutes: 55, types: [...GRAMMAR_TYPES, "short", "mid", "info"] }, { ...CHOUKAI, minutes: 35, types: CK_SHORT }],
    scoring: [{ ...GENGO_ALL, max: 120, min: 38, types: ["kanji", "hyouki", "bunmyaku", "iikae", "youhou", ...GRAMMAR_TYPES, "short", "mid", "info"] }],
    listening: LISTENING, pass: 90,
  },
  N3: {
    sections: [{ ...MOJI, minutes: 30, types: ["kanji", "hyouki", "bunmyaku", "iikae", "youhou"] }, { ...BUNPOU, minutes: 70, types: [...GRAMMAR_TYPES, "short", "mid", "long", "info"] }, { ...CHOUKAI, minutes: 40, types: ["kadai", "point", "gaiyou", "hatsuwa", "sokuji"] }],
    scoring: [
      { ...GENGO, max: 60, min: 19, types: ["kanji", "hyouki", "bunmyaku", "iikae", "youhou", ...GRAMMAR_TYPES] },
      { ...DOKKAI, max: 60, min: 19, types: ["short", "mid", "long", "info"] },
    ],
    listening: LISTENING, pass: 95,
  },
  N2: {
    sections: [{ key: "all", zh: "言语知识（文字・语汇・语法）・阅读", en: "Language knowledge & reading", ja: "言語知識（文字・語彙・文法）・読解", minutes: 105,
      types: ["kanji", "hyouki", "gokeisei", "bunmyaku", "iikae", "youhou", ...GRAMMAR_TYPES, "short", "mid", "tougou", "shuchou", "info"] }, { ...CHOUKAI, minutes: 50, types: CK_LONG }],
    scoring: [
      { ...GENGO, max: 60, min: 19, types: ["kanji", "hyouki", "gokeisei", "bunmyaku", "iikae", "youhou", ...GRAMMAR_TYPES] },
      { ...DOKKAI, max: 60, min: 19, types: ["short", "mid", "tougou", "shuchou", "info"] },
    ],
    listening: LISTENING, pass: 90,
  },
  // N1: one 110-minute sitting; no 表記 / 語形成 in the vocabulary part.
  N1: {
    sections: [{ key: "all", zh: "言语知识（文字・语汇・语法）・阅读", en: "Language knowledge & reading", ja: "言語知識（文字・語彙・文法）・読解", minutes: 110,
      types: ["kanji", "bunmyaku", "iikae", "youhou", ...GRAMMAR_TYPES, "short", "mid", "long", "tougou", "shuchou", "info"] }, { ...CHOUKAI, minutes: 55, types: CK_LONG }],
    scoring: [
      { ...GENGO, max: 60, min: 19, types: ["kanji", "bunmyaku", "iikae", "youhou", ...GRAMMAR_TYPES] },
      { ...DOKKAI, max: 60, min: 19, types: ["short", "mid", "long", "tougou", "shuchou", "info"] },
    ],
    listening: LISTENING, pass: 100,
  },
};
const SLOT = /\[(_|★)\]/g;
const RUBY = /<ruby>([^<]+)<rp>\(<\/rp><rt>([^<]*)<\/rt><rp>\)<\/rp><\/ruby>/g;
const KANJI = /[一-龯㐀-䶿々]/;
// A table cell that is only weekday abbreviations (月〜金, 土・日, 水): kuromoji
// reads a lone 水 as みず and 金 as きむ, so these get the weekday readings.
const WEEKDAYS = /^[月火水木金土日](\s*[・〜～、]\s*[月火水木金土日])*$/;
// Readings kuromoji gets wrong in the question texts (lessons have their own
// list, RUBY_FIXES in build.js). Each: [regex on the furigana'd HTML, replacement].
const R = (k, r) => `<ruby>${k}<rp>(</rp><rt>${r}</rt><rp>)</rp></ruby>`;
const RX = (k, r) => R(k, r).replace(/[()]/g, "\\$&");
// Kanji numerals + 日 read as dates / day counts: kuromoji gives 八(はち)日(にち),
// 二十(にじゅう)日(にち). 一日 is left alone (ついたち or いちにち).
const DAY_KANJI = { 二: "ふつか", 三: "みっか", 四: "よっか", 五: "いつか", 六: "むいか", 七: "なのか", 八: "ようか", 九: "ここのか", 十: "とおか", 十四: "じゅうよっか", 二十: "はつか", 二十四: "にじゅうよっか" };
const NUM_RUBY = /((?:<ruby>[一二三四五六七八九十]+<rp>\(<\/rp><rt>[^<]*<\/rt><rp>\)<\/rp><\/ruby>)+)<ruby>日<rp>\(<\/rp><rt>にち<\/rt><rp>\)<\/rp><\/ruby>/g;
const fixDays = (html) => html.replace(NUM_RUBY, (m, nums) => {
  const k = nums.replace(/<rp>[^<]*<\/rp>|<rt>[^<]*<\/rt>|<\/?ruby>/g, "");
  return DAY_KANJI[k] ? R(k + "日", DAY_KANJI[k]) : m;
});
const QUIZ_RUBY_FIXES = [
  [new RegExp(RX("管理人", "かんりじん") + "|" + RX("管理", "かんり") + RX("人", "じん"), "g"), R("管理人", "かんりにん")],
  [new RegExp(RX("土", "ど") + "(?=[にをがのは])", "g"), R("土", "つち")],
  // A weekday in brackets or a range: （月）, 月〜金.
  [new RegExp("(?<=[（(])" + RX("月", "つき") + "(?=[）)])|" + RX("月", "つき") + "(?=[〜～・])", "g"), R("月", "げつ")],
  // 角を曲がる is かど; 先々週 is せんせんしゅう.
  [new RegExp(RX("角", "かく") + "(?=を)", "g"), R("角", "かど")],
  [new RegExp(RX("先々", "さきざき") + RX("週", "しゅう"), "g"), R("先々週", "せんせんしゅう")],
  [new RegExp(RX("富士山", "ふじやま"), "g"), R("富士山", "ふじさん")],
  [new RegExp(RX("日本人", "にっぽんじん"), "g"), R("日本人", "にほんじん")],
  // A date's 1日 (3月1日) is ついたち; 1日で / 1日おきに stay いちにち.
  [new RegExp("(" + RX("月", "がつ") + ")([1１])" + RX("日", "にち"), "g"), (m, month, one) => month + R(one + "日", "ついたち")],
  // 市場 いちば / しじょう is decided in context by lib/ruby-fixes.js (a blanket いちば here
  // turned 市場を開拓 / 市場では円が急落 into the market place).
  // 何 before a counter or です is なん (何ばん, 何まい, 何ですか); 何も / 何を stay なに.
  // がい / かい (何階, 何回 in kana) not when it is the particle: 何がいる, 何がいちばん, 何かいい.
  [new RegExp(RX("何", "なに") + "(?=\\s*(?:ばん|まい|(?:が|か)い(?![るいちまた])|さい|ほん|ぼん|ぽん|にん|です))", "g"), R("何", "なん")],
  // 九時 is くじ (九時間 くじかん is fixed in lib/ruby-fixes.js); in dates 十七日 / 十九日 are じゅうしちにち / じゅうくにち.
  [new RegExp(RX("九", "きゅう") + "(?=" + RX("時", "じ") + "(?!間)|" + RX("時半", "じはん") + ")", "g"), R("九", "く")],
  // 七時 is しちじ, as the test audio says it.
  [new RegExp(RX("七", "なな") + "(?=" + RX("時", "じ") + "(?!間)|" + RX("時半", "じはん") + ")", "g"), R("七", "しち")],
  [new RegExp("(" + RX("十", "じゅう") + ")" + RX("七", "なな") + "(?=" + RX("日", "にち") + ")", "g"), (m, ten) => ten + R("七", "しち")],
  [new RegExp("(" + RX("十", "じゅう") + ")" + RX("九", "きゅう") + "(?=" + RX("日", "にち") + ")", "g"), (m, ten) => ten + R("九", "く")],
  // 十分 / 二十分 as minutes (ぐらい・かかる・歩いて…) — not じゅうぶん / じゅうふん
  // ("十分です" / "十分で" alone is mostly "enough": それで十分です, 字数は十分です.)
  [new RegExp(RX("十分", "じゅうぶん") + "(?=\\s*(ぐらい|くらい|ほど|かか|前|後))", "g"), R("十分", "じゅっぷん")],
  // kuromoji also cuts "enough" into 十(じゅう)分(ふん): 十分とれる, 十分楽しめる.
  [new RegExp(RX("十", "じゅう") + RX("分", "ふん") + "(?=\\s*(?:とれ|<ruby>楽))", "g"), R("十分", "じゅうぶん")],
  [new RegExp(RX("十", "じゅう") + RX("分", "ふん"), "g"), R("十", "じゅっ") + R("分", "ぷん")],
  // 一 / 六 / 八 / 十 before a counter read with p- (本 ぽん, 杯 ぱい, 匹 ぴき, 分 ぷん …) take
  // a small っ: kuromoji gave 六(ろく)本(ぽん) for ろっぽん (reader feedback 2026-11-23, n5-mg-157).
  [new RegExp("<ruby>([一六八十])<rp>\\(</rp><rt>(?:いち|ろく|はち|じゅう)</rt><rp>\\)</rp></ruby>(?=<ruby>[^<]+<rp>\\(</rp><rt>[ぱぴぷぺぽ])", "g"), (m, k) => R(k, { 一: "いっ", 六: "ろっ", 八: "はっ", 十: "じゅっ" }[k])],
  // お腹が空く is すく
  [new RegExp("(" + RX("腹", "なか") + "が\\s*)" + RX("空", "あ"), "g"), "$1" + R("空", "す")],
  [new RegExp("(この\\s*)" + RX("間", "ま") + "(?=\\s*[、は])", "g"), "$1" + R("間", "あいだ")],
  [new RegExp("(り)" + RX("紙", "し"), "g"), "$1" + R("紙", "がみ")],                 // 張り紙・貼り紙
  [new RegExp("(を\\s*)" + RX("書", "が") + "(?=き)", "g"), "$1" + R("書", "か")],       // 名前を書きさえすれば
  [new RegExp("(" + RX("洗濯", "せんたく") + ")" + RX("物", "ぶつ"), "g"), "$1" + R("物", "もの")],
  [new RegExp("(" + RX("何", "なに") + ")" + RX("色", "しょく"), "g"), "$1" + R("色", "いろ")],
  // 3階 / 三階 / 何階 are さんがい / なんがい; kuroshiro reads the counter alone as かい.
  [new RegExp("([3３三]|" + RX("何", "なん") + "|" + RX("何", "なに") + ")" + RX("階", "かい"), "g"), "$1" + R("階", "がい")],
  [new RegExp("(" + RX("直接", "ちょくせつ") + ")" + RX("話", "ばなし"), "g"), "$1" + R("話", "はなし")],
  // A blank stands for ある / その: [[1]] 日、 is ひ (the blank is outside the furigana run).
  [new RegExp("(\\[\\[\\d+\\]\\]\\s*)" + RX("日", "にち") + "(?=、)", "g"), "$1" + R("日", "ひ")],
];
const WEEKDAY_READING = { 月: "げつ", 火: "か", 水: "すい", 木: "もく", 金: "きん", 土: "ど", 日: "にち" };

// The 接続 lines and the first example of the grammar point whose heading
// ends at `from`, for the box under a practice question's explanation:
// { conj: { zh: [lines], en: [lines] }, ex: { zh, en } }. Lists and plain
// lines only, notes (※) and tables left out, at most 4 lines.
function pointSummary(md, from) {
  const end = md.slice(from).search(/^## /m);
  const sec = md.slice(from, end < 0 ? undefined : from + end);
  const block = (sub, lang) => {
    const m = sec.match(new RegExp("^### " + sub + "[^\\n]*\\n([\\s\\S]*?)(?=^### |(?![\\s\\S]))", "m"));
    const b = m && m[1].match(new RegExp(":::" + lang + "\\s*\\n([\\s\\S]*?)\\n:::"));
    return b ? b[1].split("\n").map((l) => l.trim()) : [];
  };
  const clean = (l) => l.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  const conjLines = (ls) => {
    const out = [];
    for (const l of ls) {
      if (!l) { if (out.length) break; continue; }
      if (/^[※|>]/.test(l) || /^\d+\.\s/.test(l)) break;
      out.push(clean(l.replace(/^[-*]\s+/, "")));
    }
    return out.slice(0, 4);
  };
  const firstEx = (ls) => { const l = ls.find((x) => /^\d+\.\s/.test(x)); return l ? clean(l.replace(/^\d+\.\s*/, "")) : ""; };
  const out = {};
  const cz = conjLines(block("接[続续]", "zh")), ce = conjLines(block("接[続续]", "en"));
  if (cz.length) out.conj = { zh: cz, en: ce.length ? ce : cz };
  const ez = firstEx(block("例句", "zh")), ee = firstEx(block("例句", "en"));
  if (ez) out.ex = { zh: ez, en: ee || ez };
  return out;
}

// Grammar points per lesson from the markdown: { lesson05: { title, 1: {zh, en, slug, conj?, ex?}, …, vocab } }
// The id build.js gives the lesson's <h2>: it is made from the rendered HTML, where
// marked has already escaped & < > " ', so 「"为了……"」 ends up as quot;为了……quot;.
// Has to match exactly, or 回课文看这个语法 lands at the top of the lesson.
function pointSlug(text) {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  return esc.replace(/[\s\u3000]+/g, "_").replace(/[<>"'&]/g, "");
}
function lessonPoints(level) {
  const dir = path.join(ROOT, "grammar", level);
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir)) {
    const m = f.match(/^(lesson\d+)_.*\.md$/);
    if (!m) continue;
    const md = fs.readFileSync(path.join(dir, f), "utf-8");
    const points = {};
    const h1 = (md.match(/^# (.+)$/m) || [])[1] || m[1];
    const [t1zh, t1en] = h1.split("||").map((x) => x.trim());
    points.title = { zh: t1zh.replace(/^Lesson\s*\d+\s*[–-]\s*/, ""), en: (t1en || t1zh).replace(/^Lesson\s*\d+\s*[–-]\s*/, "") };
    for (const h of md.matchAll(/^## (\d+)\.\s*(.+)$/gm)) {
      const [zh, en] = h[2].split("||").map((s) => s.trim());
      points[h[1]] = { zh, en: en ? en.replace(/^\d+\.\s*/, "") : zh, slug: pointSlug(`${h[1]}. ${zh}`), ...pointSummary(md, h.index + h[0].length) };
    }
    if (/^## 本课单词表/m.test(md)) points.vocab = { zh: "本课单词表", en: "Vocabulary", slug: "本课单词表" };
    out[m[1]] = points;
  }
  return out;
}

// All questions in a folder, flat; passage questions carry `passage` (its id).
// A mock test folder (questions/N5/mock-1/) has the same kinds of file, with
// the grammar in bunpou.json.
function loadDir(dir, label) {
  const qs = [], passages = [];
  if (!fs.existsSync(dir)) return { qs, passages };
  const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"));
  const level = label;
  // A mock's listening sitting is all or nothing: one item without audio leaves the whole sitting out.
  const ckFiles = fs.readdirSync(dir).filter((f) => /^choukai-[a-z]+\.json$/.test(f));
  const ckLacking = /mock-\d+$/.test(dir) ? ckFiles.flatMap((f) => read(f).filter((q) => !ckAudio(q)).map((q) => q.id)) : [];
  if (ckLacking.length) CHOUKAI_WARNINGS.set(`${level}-listening`, `${level}: listening sitting left out, no audio yet for ${ckLacking.length} item(s) (${ckLacking.slice(0, 3).join(", ")}…)`);
  for (const f of fs.readdirSync(dir).sort()) {
    if (/^(lesson\d+|bunpou)\.json$/.test(f)) for (const q of read(f)) qs.push({ ...q, _file: `${level}/${f}`, _kind: "lesson" });
    else if (f === "joshi.json") for (const q of read(f)) qs.push({ ...q, _file: `${level}/${f}`, _kind: "joshi" });
    else if (/^moji-goi(-[a-z]+)?\.json$/.test(f)) for (const q of read(f)) qs.push({ ...q, _file: `${level}/${f}`, _kind: "moji-goi" });
    else if (/^dokkai(-[a-z]+)?\.json$/.test(f)) for (const p of read(f)) {
      passages.push({ ...p, _file: `${level}/${f}` });
      (p.questions || []).forEach((q, i) => qs.push({ ...q, id: `${p.id}-${i + 1}`, type: p.type, passage: p.id, difficulty: q.difficulty || p.difficulty, _file: `${level}/${f}`, _kind: "dokkai", _blank: i + 1 }));
    }
    // Listening: never shown without its audio.
    else if (/^choukai-[a-z]+\.json$/.test(f)) for (const q of ckLacking.length ? [] : read(f)) {
      if (!ckAudio(q)) { CHOUKAI_WARNINGS.set(q.id, `${level}/${f} ${q.id}: left out, no audio made from the current script`); continue; }
      if ((q.optionImages || q.picture) && !ckPic(q)) CHOUKAI_WARNINGS.set(q.id, `${level}/${f} ${q.id}: no up-to-date picture${q.optionImages ? ", shown with text options" : ""}`);
      const type = q.type === "tougou" ? "ctougou" : q.type, at = { _file: `${level}/${f}`, _kind: "choukai" };
      // Several questions on one recording: each its own question/answer/why/wrong,
      // the rest shared; `_rec` is the item as written (audio, all question texts).
      if (q.questions) { const { questions, ...rest } = q; questions.forEach((s, i) => qs.push({ ...rest, ...s, id: `${q.id}-${i + 1}`, type, passage: q.id, _part: i, _rec: q, ...at })); }
      else qs.push({ ...q, type, ...at });
    }
  }
  return { qs, passages };
}

// Listening media, read at build time (tools/choukai-audio.py and
// choukai-images.py may still be adding entries). Each manifest entry keeps the
// script it was made from (`src`); an entry for an older script is ignored.
const CK_AUDIO_DIR = path.join(ROOT, "audio", "choukai"), CK_IMG_DIR = path.join(ROOT, "images", "choukai");
const CHOUKAI_WARNINGS = new Map();   // id → message, printed once per run
let ckManifests = null;
const readManifest = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")) : {});
const manifests = () => ckManifests || (ckManifests = { audio: readManifest(path.join(CK_AUDIO_DIR, "index.json")), images: readManifest(path.join(CK_IMG_DIR, "index.json")) });
// JSON with object keys sorted, so the comparison doesn't depend on key order.
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));
// `src` as tools/choukai-audio.py source() writes it.
function ckAudio(q) {
  const a = manifests().audio[q.id];
  const src = Object.fromEntries(["scene", "question", "lines", "options", "respond"].filter((k) => q[k] != null).map((k) => [k, q[k]]));
  if (q.questions) src.questions = q.questions.map((p) => p.question);
  if (["gaiyou", "tougou", "ctougou"].includes(q.type) && q.spokenOptions && !q.questions) src.spoken = true;   // the narrator reads the options
  // `hold`: made but not yet passed the checks (a voice in the wrong sex, a misread word).
  if (!a || a.hold || canon(a.src) !== canon(src) || !fs.existsSync(path.join(CK_AUDIO_DIR, a.file))) return null;
  return { f: a.file, dur: a.dur, segs: a.segs };
}
// { opts: [4 files] } for picture options, { scene, box } for a 発話表現 scene.
function ckPic(q) {
  const m = manifests().images[q.id], ok = (f) => fs.existsSync(path.join(CK_IMG_DIR, f));
  if (!m) return null;
  if (q.optionImages) return m.opts && canon(m.src) === canon(q.optionImages) && m.opts.every(ok) ? { opts: m.opts } : null;
  if (q.picture) return m.scene && canon(m.src) === canon(q.picture) && ok(m.scene) ? { scene: m.scene, box: m.box } : null;
  return null;
}
// Every word in a level's lesson vocabulary tables (本课单词表): word and
// reading → the lesson it's taught in (the first one, if several).
function lessonVocab(level) {
  const dir = path.join(ROOT, "grammar", level), out = new Map();
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).sort()) {
    const m = f.match(/^(lesson\d+)_.*\.md$/);
    if (!m) continue;
    const md = fs.readFileSync(path.join(dir, f), "utf-8");
    const table = (md.split(/^## 本课单词表.*$/m)[1] || "").split(/^## /m)[0];
    for (const row of table.split("\n")) {
      const cells = row.split("|").map((c) => c.trim());
      if (cells.length < 4 || /^[-:]*$/.test(cells[1]) || cells[1] === "单词") continue;
      for (const w of [cells[1], cells[2]]) if (w && !out.has(w)) out.set(w, m[1]);
    }
  }
  return out;
}
// Practice questions of a level. A vocabulary question with no lesson ref
// gets one when the word it tests is in a lesson's vocabulary table, so
// "practise this lesson" includes it.
function loadLevel(level) {
  const data = loadDir(path.join(ROOT, "questions", level), level);
  const vocab = lessonVocab(level);
  for (const q of data.qs) {
    if (q._kind !== "moji-goi" || (q.refs || []).some((r) => /#vocab$/.test(r))) continue;
    const words = [...underlined(q.stem), q.options && q.options[q.answer]].filter(Boolean)
      .flatMap((w) => [w, w.replace(/ます$/, "る")]);   // 読みます → 読む isn't covered, but 来ます → 来る is
    const lesson = words.map((w) => vocab.get(w.trim())).find(Boolean);
    if (lesson) q.refs = [...(q.refs || []), `${lesson}#vocab`];
  }
  return data;
}
const mockSets = (level) => {
  const dir = path.join(ROOT, "questions", level);
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^mock-\d+$/.test(f)).sort((a, b) => a.split("-")[1] - b.split("-")[1]) : [];
};

const isBi = (o) => o && typeof o.zh === "string" && o.zh.trim() && typeof o.en === "string" && o.en.trim();
const underlined = (s) => [...String(s).matchAll(/<<([^<>]+)>>/g)].map((m) => m[1]);

// A kanji outside JIS X 0208 in a stem, option, script line or passage is a
// typo, almost always simplified Chinese (话 for 話, 门 for 門): every character
// the question bank uses is in it (checked 2026-11-08), so no allow-list yet.
let JIS;
function chineseIn(texts) {
  if (!JIS) {
    JIS = new Set();
    const dec = new TextDecoder("shift_jis");
    for (let a = 0x81; a <= 0xfc; a++) if (a <= 0x9f || a >= 0xe0) for (let b = 0x40; b <= 0xfc; b++) {
      const ch = dec.decode(new Uint8Array([a, b]));
      if (ch.length === 1 && ch !== "\ufffd") JIS.add(ch);
    }
  }
  const bad = new Set();
  for (const t of texts) if (typeof t === "string") for (const c of t) if (/[\u3400-\u9fff\uf900-\ufaff]/.test(c) && !JIS.has(c)) bad.add(c);
  return [...bad].join("");
}

// `mock`: the set number when validating a mock test folder (its ids are
// n5-m1-001 for questions and n5-m1-p1 for passages).
function validate(level, { qs, passages }, points, mock) {
  const errors = [];
  const seen = new Set();
  const lv = level.toLowerCase();
  const m = mock ? `${lv}-m${mock}` : null;
  for (const p of passages) {
    const err = (msg) => errors.push(`${p._file} ${p.id || "(no id)"}: ${msg}`);
    if (m ? !new RegExp(`^${m}-p\\d+$`).test(p.id || "") : !new RegExp(`^${lv}-dk-\\d{3}$`).test(p.id || "")) err(`passage id must look like ${m ? m + "-p1" : lv + "-dk-001"}`);
    if (seen.has(p.id)) err("duplicate id");
    seen.add(p.id);
    if (!FILE_TYPES.dokkai.includes(p.type)) err(`unknown passage type "${p.type}"`);
    if (typeof p.passage !== "string" || !p.passage.trim()) err("missing passage");
    if (!isBi(p.tr)) err("tr (translation of the passage) needs zh and en");
    if (!Array.isArray(p.questions) || !p.questions.length) err("needs questions");
    if (p.type === "bunshou" && typeof p.passage === "string") {
      const blanks = [...p.passage.matchAll(/\[\[(\d+)\]\]/g)].map((m) => +m[1]);
      if (blanks.join() !== (p.questions || []).map((_, i) => i + 1).join()) err("bunshou blanks must be [[1]] [[2]] … in order, one per question");
    }
  }
  for (const p of passages) {
    const zh = chineseIn([p.passage, p.kj, p.intro]);
    if (zh) errors.push(`${p._file} ${p.id}: not a Japanese character (${zh}) — simplified Chinese?`);
  }
  for (const q of qs) {
    const err = (msg) => errors.push(`${q._file} ${q.id || "(no id)"}: ${msg}`);
    const zh = chineseIn([q.stem, q.full, q.kj, q.scene, q.question, ...(q.options || []), ...(q.lines || []).map((l) => l[1]), ...(q.questions || []).flatMap((x) => [x.question, ...(x.options || [])])]);
    if (zh) err(`not a Japanese character (${zh}) — simplified Chinese, e.g. 话 for 話?`);
    if (q._kind === "choukai") {
      if (seen.has(q.id)) err("duplicate id");
      seen.add(q.id);
      for (const e of validateChoukai(q, m || lv)) err(e);
      continue;
    }
    if (m && q._kind !== "dokkai" && !new RegExp(`^${m}-\\d{3}$`).test(q.id || "")) err(`id must look like ${m}-001`);
    if (!m && q._kind === "lesson" && !new RegExp(`^${lv}-l\\d{2}-\\d{3}$`).test(q.id || "")) err(`id must look like ${lv}-l05-001`);
    if (!m && q._kind === "moji-goi" && !new RegExp(`^${lv}-mg-\\d{3}$`).test(q.id || "")) err(`id must look like ${lv}-mg-001`);
    if (!m && q._kind === "joshi" && !new RegExp(`^${lv}-js-\\d{3}$`).test(q.id || "")) err(`id must look like ${lv}-js-001`);
    if (q._kind === "joshi" && Array.isArray(q.options) && q.options.some((o) => !/^[ぁ-ゖー]{1,4}$/.test(String(o).trim()))) err("particle options are 1–4 hiragana");
    if (seen.has(q.id)) err("duplicate id");
    seen.add(q.id);
    if (!FILE_TYPES[q._kind].includes(q.type)) err(`type "${q.type}" doesn't belong in this file`);
    if (!Array.isArray(q.options) || q.options.length !== 4) err("needs exactly 4 options");
    else if (new Set(q.options.map((o) => o.trim())).size !== 4) err("options must be distinct");
    if (![1, 2, 3].includes(q.difficulty)) err("difficulty must be 1, 2 or 3");
    if (!isBi(q.why)) err("why needs zh and en");
    if (!Array.isArray(q.wrong) || q.wrong.length !== 4) err("wrong needs 4 entries (null for the right option)");
    if ("okj" in q && (!Array.isArray(q.okj) || q.okj.length !== 4)) err("okj needs 4 entries (null where the option has no kanji form)");
    if ("kj" in q && (typeof q.kj !== "string" || !/[一-龯]/.test(q.kj))) err("kj must be the sentence written with kanji");
    const refs = q.refs || [];
    if (q._kind === "lesson" && !refs.length) err("needs at least one ref");
    for (const r of refs) {
      const m = String(r).match(/^(lesson\d+)#(\d+|vocab)$/);
      if (!m) err(`bad ref "${r}" (want lessonNN#K or lessonNN#vocab)`);
      else if (!points[m[1]] || !points[m[1]][m[2]]) err(`ref ${r} points at nothing`);
    }
    if (q._kind !== "dokkai" && !isBi(q.tr)) err("tr needs zh and en");
    if ((q._kind === "lesson" || q._kind === "joshi") && (typeof q.full !== "string" || !q.full.trim())) err("missing full sentence");
    // N3 and up write sentences without spaces (N5/N4 space words like the real test); a space left from joining pieces shows in the answer view and changes the audio hash.
    if (!["n5", "n4"].includes(lv) && typeof q.full === "string" && /[^\x00-\x7f？！][ 　]+[^\x00-\x7f]/.test(q.full)) err("space inside the full sentence (N3+ write without spaces)");
    if (q.type === "narabe") {
      const slots = [...String(q.stem).matchAll(SLOT)].map((m) => m[1]);
      if (slots.length !== 4 || slots.filter((s) => s === "★").length !== 1) err("narabe stem needs three [_] and one [★]");
      const o = q.order;
      if (!Array.isArray(o) || o.length !== 4 || [...o].sort().join() !== "0,1,2,3") err("order must be a permutation of 0–3");
      if ("answer" in q) err("narabe takes `order`, not `answer`");
      else if (Array.isArray(o) && o.length === 4 && typeof q.full === "string" && !q.full.replace(/[\s、]/g, "").includes(o.map((i) => q.options[i]).join("").replace(/[\s、]/g, ""))) err("options in `order` don't spell out a part of `full`");   // a 、 in the stem between slots is fine
      continue;
    }
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) { err("answer must be 0–3"); continue; }
    if (Array.isArray(q.wrong)) q.wrong.forEach((w, i) => {
      if (i === q.answer && w !== null) err("wrong[answer] must be null");
      if (i !== q.answer && !isBi(w)) err(`wrong[${i}] needs zh and en`);
    });
    const stem = String(q.stem || "");
    if (["bunpou", "joshi", "bunmyaku", "gokeisei"].includes(q.type) && (stem.match(/（　）/g) || []).length !== 1) err(`${q.type} stem needs exactly one （　）`);
    if (["kanji", "hyouki", "iikae", "youhou"].includes(q.type) && underlined(stem).length !== 1) err(`${q.type} stem needs exactly one <<underlined>> part`);
    if (q.type === "kanji" && Array.isArray(q.options) && q.options.some((o) => KANJI.test(o))) err("kanji options are readings — no kanji in them");
    if (q.type === "kanji" && underlined(stem).length === 1 && !KANJI.test(underlined(stem)[0])) err("kanji: the underlined word must contain kanji");
    if (q.type === "hyouki" && underlined(stem).length === 1 && KANJI.test(underlined(stem)[0])) err("hyouki: the underlined word must be kana");
    if (q._kind === "dokkai" && q.type !== "bunshou" && (typeof q.q !== "string" || !q.q.trim())) err("reading questions need `q`");
  }
  return errors;
}
// What the page needs from a listening item; tools/choukai-check.js checks the rest.
function validateChoukai(q, prefix) {
  const out = [], n = q.type === "hatsuwa" || q.type === "sokuji" ? 3 : 4;
  if (!new RegExp(`^${prefix}-ck-\\d{3}${q._rec ? "-\\d" : ""}$`).test(q.id || "")) out.push(`id must look like ${prefix}-ck-101`);
  if (!Array.isArray(q.lines)) out.push("lines must be a list");
  if (!Array.isArray(q.options) || q.options.length !== n) out.push(`needs exactly ${n} options`);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= n) out.push(`answer must be 0–${n - 1}`);
  if (!isBi(q.why)) out.push("why needs zh and en");
  if (!Array.isArray(q.wrong) || q.wrong.length !== n || q.wrong.some((w, i) => (i === q.answer ? w !== null : !isBi(w)))) out.push(`wrong needs ${n} entries, null for the right one`);
  for (const l of ["zh", "en"]) if (!q.tr || !q.tr[l] || (q.tr[l].lines || []).length !== (q.lines || []).length) out.push(`tr.${l}.lines must match lines`);
  if (q._rec) for (const l of ["zh", "en"]) if (((q.tr || {})[l] || {}).questions?.length !== q._rec.questions.length) out.push(`tr.${l}.questions must match questions`);
  return out;
}

// Authors tend to put the right option first, so the published order is a
// fixed shuffle seeded by the question id: the same on every build (saved
// answers keep pointing at the same option) and independent of the author.
function shuffled(q) {
  if (q._kind === "choukai") return q;   // spoken in this order
  // Options that are only labels (A–D from a table, ①–④) stay in order, as on the real test.
  if (Array.isArray(q.options) && q.options.every((o) => /^\s*[A-DＡ-Ｄ①-④]\s*$/.test(String(o)))) return q;
  const h = require("crypto").createHash("sha1").update(q.id).digest();
  const p = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) { const j = h[i] % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  const at = (old) => p.indexOf(old);
  return {
    ...q,
    options: p.map((o) => q.options[o]),
    wrong: Array.isArray(q.wrong) && q.wrong.length === 4 ? p.map((o) => q.wrong[o]) : q.wrong,
    ...(Array.isArray(q.okj) ? { okj: p.map((o) => q.okj[o]) } : {}),
    ...(q.type === "narabe" ? { order: q.order.map(at) } : { answer: at(q.answer) }),
  };
}

// The ★ answer for narabe; the option index for everything else.
function answerOf(q) {
  if (q.type !== "narabe") return q.answer;
  const star = [...q.stem.matchAll(SLOT)].findIndex((m) => m[1] === "★");
  return q.order[star];
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Validated, furigana'd bundle for one level's practice questions, or for
// one of its mock tests (`mock` = set number). `ruby(text)` → HTML.
async function bundleLevel(level, ruby, mock) {
  let points = lessonPoints(level);
  const data = mock ? loadDir(path.join(ROOT, "questions", level, `mock-${mock}`), `${level}/mock-${mock}`) : loadLevel(level);
  const errors = validate(level, data, points, mock);
  if (errors.length) throw new Error(`Invalid questions:\n  ${errors.join("\n  ")}`);
  // The questions a lower level marks as this level's grammar (ABOVE_LEVEL)
  // are practice questions here too, as ordinary ones: same ids, so progress
  // is shared between the two pages.
  if (!mock) for (const from of Object.keys(ABOVE_LEVEL)) {
    const borrowed = loadLevel(from).qs.filter((q) => aboveLevel(from, q) === level);
    if (!borrowed.length) continue;
    points = { ...lessonPoints(from), ...points };
    data.qs.push(...borrowed);
  }
  // Furigana each run of text between markers (slots, blanks, underlines,
  // newlines, table bars), keeping the markers. <<…>> becomes <u>; a
  // vocabulary question gets no furigana at all.
  const MARK = /(\[(?:_|★)\]|\[\[\d+\]\]|（　）|\n|\||<<|>>)/;
  const render = async (text, withRuby) => {
    let html = "";
    for (const part of String(text).split(MARK)) {
      if (part === "<<") html += "<u>";
      else if (part === ">>") html += "</u>";
      else if (MARK.test(part) && part.match(MARK)[0] === part) html += part;
      else if (withRuby && WEEKDAYS.test(part.trim())) html += part.replace(/[月火水木金土日]/g, (k) => `<ruby>${k}<rp>(</rp><rt>${WEEKDAY_READING[k]}</rt><rp>)</rp></ruby>`);
      // A cell that starts with a weekday and a time (火 14:00〜15:00)
      else if (withRuby && /^\s*[月火水木金土日](?=\s*[0-9０-９])/.test(part)) html += part.replace(/^(\s*)([月火水木金土日])/, (m, sp, k) => `${sp}<ruby>${k}<rp>(</rp><rt>${WEEKDAY_READING[k]}</rt><rp>)</rp></ruby>`) .replace(/^(.*?<\/ruby>)([\s\S]*)$/, (m, a, rest) => a + rest);
      else html += withRuby ? await ruby(part) : esc(part);
    }
    if (withRuby === "above") html = dropBasicRuby(html);
    for (const [re, to] of QUIZ_RUBY_FIXES) html = html.replace(re, to);
    html = fixDays(html);
    return html;
  };
  const refsUsed = {}, lessons = {};
  const out = [];
  // 生词本: the content words a question shows after answering (practice only).
  // wd: the words offered, wde: ones met at a lower level (folded), wsp:
  // [surface, lemma] of every word (easy ones too) in the sentence shown.
  const wd = (texts, sentence) => {
    if (mock) return {};
    const w = WORDS.wordsOf(level, texts.filter(Boolean)), hard = w.filter((x) => !WORDS.easy(level, x)), ez = w.filter((x) => WORDS.easy(level, x));
    const sp = sentence ? WORDS.spansOf(sentence).filter(([, l]) => w.includes(l)) : [];
    return { ...(hard.length ? { wd: hard } : {}), ...(ez.length ? { wde: ez } : {}), ...(sp.length ? { wsp: sp } : {}) };
  };
  for (const q0 of data.qs) {
    if (q0._kind === "choukai") {
      const it = await choukaiItem(q0, render, rubyMode(level)), rec = q0._rec;
      const ckTexts = [q0.scene, q0.question, ...(rec ? rec.questions.map((p) => p.question) : []), ...q0.lines.map((l) => l[1]), ...q0.options];
      // cksp: [surface, lemma] per transcript part (key = part + index, as
      // quiz.js's ckParts), so the words are tappable in the transcript itself.
      // Mock tests too (they go into the key, so nothing shows before submitting).
      let cksp;
      {
        const all = WORDS.wordsOf(level, ckTexts.filter(Boolean)), sp = (x) => (x ? WORDS.spansOf(x).filter(([, l]) => all.includes(l)).map(([w, l]) => (w === l ? w : [w, l])) : []);   // a word already in its dictionary form: just the string
        cksp = {};
        const put = (k, x) => { const v = sp(x); if (v.length) cksp[k] = v; };
        put("scene0", q0.scene);
        if (rec) rec.questions.forEach((p, i) => put("q" + i, p.question)); else put("q0", q0.question);
        q0.lines.forEach((l, i) => put("line" + i, l[1]));
        if (it.spoken) q0.options.forEach((o, i) => put("opt" + i, o));
      }
      out.push({ ...it, ...wd(ckTexts), ...(cksp && Object.keys(cksp).length ? { cksp } : {}) });
      continue;
    }
    const q = shuffled(q0);
    const withRuby = !NO_RUBY.has(q.type) && rubyMode(level);
    const fullRuby = !NO_RUBY.has(q.type);
    for (const r of q.refs || []) {
      const [lesson, k] = r.split("#");
      refsUsed[r] = { lesson, ...points[lesson][k] };
      if (q._kind === "lesson") lessons[lesson] = points[lesson].title;
    }
    // Readings come from the finished sentence. A stem cut off at the blank
    // (高（　）) or a deliberately misconjugated option (帰えます, 飲って) gives
    // kuromoji nothing to go on, so a kanji followed by kana or a blank takes
    // the reading the same kanji has in `full`, when that one is unambiguous.
    const full = q.full ? await render(q.full, fullRuby) : null;
    const readings = {};
    if (full && withRuby) for (const [, k, r] of full.matchAll(RUBY)) (readings[k] = readings[k] || new Set()).add(r);
    const fix = (html) => html.replace(/<ruby>([^<])<rp>\(<\/rp><rt>([^<]*)<\/rt><rp>\)<\/rp><\/ruby>(?=[ぁ-ゖ（\[])/g, (m, k, r) =>
      readings[k] && readings[k].size === 1 && !readings[k].has(r) && !(k === "何" && r === "なん") ? `<ruby>${k}<rp>(</rp><rt>${[...readings[k]][0]}</rt><rp>)</rp></ruby>` : m);
    // (何(なん)でも / 何(なん)ですか: the なん comes from the kana after it, keep it.)
    // An option that is a lone kanji (方) has no context at all either.
    const opt = async (o) => fix((await render(o, withRuby)).replace(/^(<ruby>[^<]<rp>\(<\/rp><rt>[^<]*<\/rt><rp>\)<\/rp><\/ruby>)$/, "$1（")).replace(/（$/, "");
    out.push({
      id: q.id, type: q.type, d: q.difficulty,
      ...(q.refs && q.refs.length ? { refs: q.refs } : {}),
      ...(q.passage ? { passage: q.passage, blank: q.type === "bunshou" ? q._blank : undefined } : {}),
      ...(q.stem ? { stem: fix(await render(q.stem, withRuby)) } : {}),
      ...(q.q ? { q: await render(q.q, rubyMode(level)) } : {}),
      options: await Promise.all(q.options.map(opt)),
      answer: answerOf(q),
      ...(q.type === "narabe" ? { order: q.order } : {}),
      ...(full ? { full } : {}),
      // N5/N4 write words above the level in kana, like the real test; after
      // answering, the sentence in kanji (with furigana) and each option's kanji.
      ...(q.kj ? { kj: await render(q.kj, true) } : {}),
      ...(q.okj && q.okj.some(Boolean) ? { okj: q.okj } : {}),
      ...((sa) => sa ? { sa } : {})(sentenceAudio(q)),
      ...((oa) => oa ? { oa } : {})(optionAudio(q)),
      ...(q.tr ? { tr: q.tr } : {}),
      why: q.why, wrong: q.wrong,
      rev: q.rev || 1,
      ...(!mock && aboveLevel(level, q) ? { pre: aboveLevel(level, q) } : {}),
      ...((zt) => zt ? { zt } : {})(examTag(q, level)),
      // Wrong options can be made-up spellings or forms (来遇, かいしい) in the
      // reading / writing / grammar types: there only the right one, the kanji
      // forms (okj, real words) and 排序's pieces. Elsewhere (文脈規定, 言い換え,
      // 用法, 語形成, reading questions) every option is real Japanese, and the
      // words of the wrong ones are often the ones a reader didn't know (owner 11-18).
      ...wd([q.passage ? q.q || q.stem : q.kj || q.full || q.stem, ...(q.okj || []), ...(q.type === "narabe" || REAL_OPTIONS.has(q.type) ? q.options : [q.options[q.answer]])], q.passage ? null : q.kj || q.full),
    });
  }
  const passages = {};
  // Each passage's right answer per blank, for the read-aloud text.
  const blanks = {};
  for (const q of data.qs) if (q.type === "bunshou") (blanks[q.passage] = blanks[q.passage] || {})[q._blank] = q.options[q.answer];
  // A question about a phrase quotes it (「X」とあるが / 「X」とは / 筆者が「X」と
  // 述べるのは …); on the real test that phrase is underlined in the passage, so
  // mark it with <<…>> (the source passage stays plain). Only the stem's first
  // quote, at least 4 characters and found exactly once — a short or repeated
  // one (「旬」, 「すみません」) is a term the passage keeps using, not a line to find.
  // Short but asked about as a place in the text: a こ/そ/あ word (「それ」は どんな ことですか; それから is another word), or
  // 「X」…とあるが. A reader looked for それ in vain (2026-12-26).
  // A 「X」とあるが quote that isn't in the passage verbatim is a build warning.
  const quoted = {};
  for (const q of data.qs) {
    if (!q.passage || q._kind === "choukai") continue;
    const st = String(q.q || q.stem || ""), m = st.match(/「([^」]+)」/);
    if (m && (m[1].length >= 4 || /^[こそあ][れこのちんう]/.test(m[1]) || /とあるが/.test(st))) (quoted[q.passage] = quoted[q.passage] || []).push([m[1], q.id, st.includes(m[0] + "とあるが")]);
  }
  const underline = (text, pid) => {
    let t = String(text || "");
    for (const [x, qid, must] of quoted[pid] || []) {
      const at = [...t.matchAll(new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (/^[こそあ]れ$/.test(x) ? "(?!から|ぞれ|では|でも)" : ""), "g"))].map((k) => k.index), i = at.length ? at[0] : -1;
      if (at.length > 1 && !/^[こそあ]の/.test(x)) continue;   // その手間 again later: the first is the one asked about
      if (i < 0) { if (text && must) console.warn(`  warning: ${qid}: 「${x}」 not found verbatim in passage ${pid}, so it can't be underlined`); continue; }
      t = t.slice(0, i) + "<<" + x + ">>" + t.slice(i + x.length);
    }
    return t;
  };
  for (const p of data.passages) {
    const pr = rubyMode(level);
    const au = passageAudio(p, blanks[p.id] || {});
    passages[p.id] = { type: p.type, ...(p.intro ? { intro: await render(p.intro, pr) } : {}), html: await render(underline(p.passage, p.id), pr), tr: p.tr, ...(p.kj ? { kj: await render(underline(p.kj, p.id), true) } : {}), ...(au ? { au } : {}), ...wd([p.intro, p.kj || p.passage]) };
  }
  // The example under a question's explanation: Japanese with furigana, the
  // translation (written in the lesson as a trailing （…）/(…)) apart.
  for (const v of Object.values(refsUsed)) {
    if (!v.ex || v.ex.ja) continue;
    const tail = (s, rx) => { const m = s.match(rx); return m ? [m[1].trim(), m[2].trim()] : [s, ""]; };
    const [ja, zh] = tail(v.ex.zh, /^(.*?)（([^（）]*)）\s*(?:（[^（）]*）)?\s*$/); // a tag may follow: （推测） / [conjecture]
    const en = tail(v.ex.en, /^(.*?)\s*\((.*)\)\s*(?:\[[^\]]*\])?\s*$/)[1];
    v.ex = { ja: await render(ja, rubyMode(level)), zh, en };
  }
  const used = new Set(out.map((q) => q.type));
  const types = {};
  for (const k of Object.keys(TYPES)) if (used.has(k)) types[k] = TYPES[k];
  return { level, groups: GROUPS, types, lessons, refs: refsUsed, passages, questions: out };
}

// A listening item. Printed options get the level's furigana; spoken ones
// (`spoken`), the transcript (`ck`, shown after answering) always have it.
// `au`: the mp3 in audio/choukai/ and where each segment starts (spec §8);
// `pic`: picture options or the 発話表現 scene, files in images/choukai/.
// One of several questions on a recording has `passage` (the recording's id)
// and `part` (0, 1 …); its transcript lists every question (`ck.questions`).
async function choukaiItem(q, render, optRuby) {
  const rec = q._rec, spoken = (SPOKEN.has(q.type) || !!q.spokenOptions) && !rec, pic = ckPic(q), all = (s) => render(s, true);
  return {
    id: q.id, type: q.type,
    ...(q.difficulty ? { d: q.difficulty } : {}),
    ...(rec ? { passage: q.passage, part: q._part } : {}),
    options: await Promise.all(q.options.map((o) => render(o, spoken || optRuby))),
    ...(spoken ? { spoken: true } : {}),
    answer: q.answer,
    au: ckAudio(rec || q),
    ...(pic ? { pic } : {}),
    ck: {
      ...(q.scene ? { scene: await all(q.scene) } : {}),
      ...(q.question ? { question: await all(q.question) } : {}),
      ...(rec ? { questions: await Promise.all(rec.questions.map((p) => all(p.question))) } : {}),
      lines: await Promise.all(q.lines.map(async ([who, text]) => [who, await all(text)])),
      tr: q.tr,
    },
    why: q.why, wrong: q.wrong,
    rev: q.rev || 1,
  };
}

// Read-aloud audio for a passage (played after its questions are answered):
// the text in kanji when there is a kanji version, blanks filled with the right
// answers, without table lines (信息检索 passages aren't read). The id hashes the
// text, like the lesson examples; build.js adds the request for build-audio.py,
// and the page gets the id only once audio/{id}.mp3 exists.
const AUDIO_REQUESTS = [];
function passageAudio(p, answers) {
  if (p.type === "info") return null;
  const text = String(p.kj || p.passage)
    .replace(/\[\[(\d+)\]\]/g, (m, n) => answers[n] || "")
    .split("\n").filter((l) => !/^\s*\|/.test(l)).join("\n")
    .replace(/<<|>>/g, "")
    .replace(/(?<=[^\x00-\x7f])[ \u3000]+(?=[^\x00-\x7f])/g, "")
    .replace(/\n{2,}/g, "\n").trim();
  if (!text) return null;
  const id = audioId("p", text);
  if (!AUDIO_REQUESTS.some((r) => r.id === id)) AUDIO_REQUESTS.push({ id, text });
  return fs.existsSync(path.join(ROOT, "audio", `${id}.mp3`)) ? id : null;
}

// Read-aloud audio for a question's finished sentence (🔊 after answering):
// the kanji version when there is one, else `full`; dialogue labels (A「…」)
// dropped. Not for reading questions (the passage has its own) or 用法 (four
// separate sentences).
function sentenceAudio(q) {
  if (q.passage || q.type === "youhou") return null;
  const text = String(q.kj || q.full || "")
    .replace(/<<|>>/g, "")
    // Stage directions （…で）, then speaker labels: 「…」 that ends a line or
    // is followed by a space is a turn (A「…」 / 受付「…」), not a quote (「…」と).
    .replace(/(^|\n)（[^）]*）/g, "$1")
    .replace(/(^|\s)[^\s「」。、]{1,6}[:：]?「([^「」]*)」(?=\s|$)/g, "$1$2\n")
    .replace(/[「」]/g, "")
    .replace(/(?<=[^\x00-\x7f])[ \u3000]+(?=[^\x00-\x7f])/g, "")
    .replace(/\n+/g, "\n").trim();
  if (!text || /（\s*）|＿/.test(text)) return null;
  const id = audioId("q", text);
  if (!AUDIO_REQUESTS.some((r) => r.id === id)) AUDIO_REQUESTS.push({ id, text });
  return fs.existsSync(path.join(ROOT, "audio", `${id}.mp3`)) ? id : null;
}

// Read-aloud audio per option (🔊 beside each option after answering, owner
// 2026-11-18) for the vocabulary types whose options are all correct Japanese
// (言い換え, 文脈規定); in 用法 only the right option is used correctly, so only
// it. The kanji version (okj) is what gets spoken, so 易しい isn't misread.
const OPTION_AUDIO = new Set(["iikae", "bunmyaku", "youhou"]);
function optionAudio(q) {
  if (q.passage || !OPTION_AUDIO.has(q.type)) return null;
  const ids = q.options.map((o, i) => {
    if (q.type === "youhou" && i !== q.answer) return null;
    const text = String((q.okj && q.okj[i]) || o).replace(/<[^>]+>|<<|>>/g, "")
      .replace(/(?<=[^\x00-\x7f])[ 　]+(?=[^\x00-\x7f])/g, "").trim();
    if (text.length < 2 || /（\s*）|＿/.test(text)) return null;
    const id = audioId("o", text);
    if (!AUDIO_REQUESTS.some((r) => r.id === id)) AUDIO_REQUESTS.push({ id, text });
    return fs.existsSync(path.join(ROOT, "audio", `${id}.mp3`)) ? id : null;
  });
  return ids.some(Boolean) ? ids : null;
}

// A mock test: the questions without anything that gives the answer away,
// in test order and grouped into sittings and もんだい, plus a separate key
// (answers, explanations, translations) that the page loads after submitting.
async function bundleMock(level, ruby, n) {
  const b = await bundleLevel(level, ruby, n);
  const cfg = MOCK[level];
  const SECRET = ["answer", "order", "why", "wrong", "full", "tr", "kj", "okj", "sa", "ck", "cksp"];
  const key = { questions: {}, passages: {} };
  const qs = b.questions.map((q) => {
    key.questions[q.id] = Object.fromEntries(SECRET.filter((k) => k in q).map((k) => [k, q[k]]));
    // Spoken options are part of the transcript: the test keeps only how many.
    if (q.spoken) { key.questions[q.id].options = q.options; q = { ...q, options: q.options.map(() => "") }; }
    return Object.fromEntries(Object.entries(q).filter(([k]) => !SECRET.includes(k)));
  });
  for (const [id, p] of Object.entries(b.passages)) { key.passages[id] = { tr: p.tr, ...(p.kj ? { kj: p.kj } : {}), ...(p.au ? { au: p.au } : {}) }; delete p.tr; delete p.kj; delete p.au; }
  const sections = cfg.sections.map((s) => ({
    ...s,
    problems: s.types.map((t, i) => ({ no: i + 1, type: t, ids: qs.filter((q) => q.type === t).map((q) => q.id) })).filter((p) => p.ids.length),
  })).filter((s) => s.problems.length);   // the listening sitting, when this mock has none
  const order = sections.flatMap((s) => s.problems.flatMap((p) => p.ids));
  const missing = qs.filter((q) => !order.includes(q.id)).map((q) => q.id);
  if (missing.length) throw new Error(`mock-${n}: questions of a type the ${level} test doesn't have: ${missing.join(", ")}`);
  return {
    test: { level, n, id: `${level.toLowerCase()}-mock-${n}`, groups: b.groups, types: b.types, refs: b.refs, sections, scoring: withListening(cfg, sections), listening: cfg.listening, pass: cfg.pass, passages: b.passages, questions: qs },
    key,
  };
}

// Score parts, plus listening when `sections` (or a practice bundle's types) has it.
function withListening(cfg, sections) {
  const ck = cfg.sections.find((s) => s.listening);
  const has = Array.isArray(sections) ? sections.some((s) => s.listening) : ck.types.some((t) => sections[t]);
  return has ? [...cfg.scoring, { key: ck.key, zh: ck.zh, en: ck.en, ja: ck.ja, max: cfg.listening.max, min: cfg.listening.min, types: ck.types }] : cfg.scoring;
}

// Every level that has questions → { N5: { practice, mocks: [{ test, key }] }, … }.
async function buildQuiz(ruby) {
  await WORDS.init();
  const out = {};
  for (const level of LEVELS) {
    if (!loadLevel(level).qs.length) continue;
    const mocks = [];
    if (MOCK[level]) for (const d of mockSets(level)) mocks.push(await bundleMock(level, ruby, +d.split("-")[1]));
    const practice = await bundleLevel(level, ruby);
    practice.words = WORDS.dictionary(level);
    // For the analysis page: how the real test is scored, and the pace of the
    // language knowledge and reading sittings.
    if (MOCK[level]) {
      const cfg = MOCK[level], m = mocks.length && mocks[0].test;
      practice.exam = { scoring: withListening(cfg, practice.types), listening: cfg.listening, pass: cfg.pass,
        minutes: cfg.sections.filter((x) => !x.listening).reduce((a, x) => a + x.minutes, 0), items: m ? m.questions.filter((q) => m.types[q.type].g !== "choukai").length : null };
    }
    out[level] = { practice, mocks };
  }
  for (const w of CHOUKAI_WARNINGS.values()) console.warn(`  warning: ${w}`);
  return out;
}

// Test-taking cues, reported as warnings (2026-10-30 audit against the
// official samples): (1) per type, how often the right option is the one
// clearly longest (or clearly shortest) — a test-wise reader just picks it;
// chance is about 25%. (2) 並べ替え: ★ piling up in one slot. (3) mock
// questions and passages that are near copies of practice ones, so the mock
// score isn't inflated by having seen them. (4) mock files whose right answers
// fall in a rhythm (found 2026-11-08 in agent-rebalanced mock-2 files).
const plainText = (s) => String(s || "").replace(/<[^>]+>|\[\[\d+\]\]|<<|>>|\s/g, "");
const bigrams = (s) => { const b = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); b.set(k, (b.get(k) || 0) + 1); } return b; };
function similarity(a, b) {
  const x = bigrams(a), y = bigrams(b);
  let common = 0;
  for (const [k, n] of x) common += Math.min(n, y.get(k) || 0);
  return (2 * common) / Math.max(1, a.length - 1 + b.length - 1);
}
const LONGEST_MAX = 0.4;   // warn above this share, given at least 8 questions of the type
const SIMILAR_MAX = 0.8;
function cues(practice, mocks) {
  const out = [];
  const longest = {}, stars = {};
  for (const [name, d] of [["practice", practice], ...mocks]) for (const q of d.qs) {
    if (q._kind === "choukai") continue;   // tools/choukai-check.js
    const k = `${q.type}${name === "practice" ? "" : " (mock)"}`;
    if (q.type === "narabe") {
      const s = [...String(q.stem).matchAll(SLOT)].findIndex((m) => m[1] === "★");
      (stars[k] = stars[k] || [0, 0, 0, 0])[s]++;
      continue;
    }
    if (!Number.isInteger(q.answer) || !Array.isArray(q.options)) continue;
    const len = q.options.map((o) => plainText(o).length), top = Math.max(...len), low = Math.min(...len);
    const t = (longest[k] = longest[k] || [0, 0, 0]);
    t[2]++;
    if (len[q.answer] === top && len.filter((n) => n >= top * 0.9).length === 1) t[0]++;
    if (len[q.answer] === low && len.filter((n) => n <= low * 1.1).length === 1) t[1]++;
  }
  // (5) Okurigana give the answer away (reader feedback 2026-11-26): 漢字読み
  // whose underlined word ends in kana (弄んで, 賑わう) where a wrong option
  // doesn't end the same way, and 表記 where the right option's trailing kana
  // fit the kana in the stem but a wrong one's don't. On the real test all
  // four options share the ending, so only the stem part is tested.
  for (const [name, d] of [["practice", practice], ...mocks]) for (const q of d.qs) {
    if ((q.type !== "kanji" && q.type !== "hyouki") || !Number.isInteger(q.answer) || !Array.isArray(q.options)) continue;
    const target = plainText(underlined(q.stem)[0] || "");
    if (!target) continue;
    const opts = q.options.map(plainText), tail = (x) => (x.match(/[ぁ-ゖ]+$/) || [""])[0];
    const fits = q.type === "kanji"
      ? ((t) => (o) => o.endsWith(t))(tail(target))
      : (o) => { const t = tail(o); return !t || target.endsWith(t); };
    if (q.type === "kanji" && !tail(target)) continue;
    const bad = opts.map((o, i) => i !== q.answer && !fits(o) ? i + 1 : 0).filter(Boolean);
    if (fits(opts[q.answer]) && bad.length) out.push(`${name} ${q.id} (${q.type}): option ${bad.join(", ")} doesn't end like 「${target}」 — the ending gives the answer away`);
  }
  const pct = (n, all) => `${n}/${all} (${Math.round((100 * n) / all)}%)`;
  for (const [k, [n, m, all]] of Object.entries(longest)) {
    if (all >= 8 && n / all > LONGEST_MAX) out.push(`${k}: the right option is clearly the longest in ${pct(n, all)}`);
    if (all >= 8 && m / all > LONGEST_MAX) out.push(`${k}: the right option is clearly the shortest in ${pct(m, all)}`);
  }
  for (const [k, slots] of Object.entries(stars)) {
    const all = slots.reduce((a, b) => a + b, 0), top = Math.max(...slots);
    if (all >= 8 && top / all > LONGEST_MAX) out.push(`${k}: ★ is in slot ${slots.indexOf(top) + 1} in ${pct(top, all)}`);
  }
  const text = (q) => plainText(q.stem || q.full);
  const after = [];
  const base = practice.qs.map((q) => [q.id, text(q)]).filter(([, t]) => t.length >= 12)
    .concat(practice.passages.map((p) => [p.id, plainText(p.passage)]));
  const poolOf = () => base.concat(after);
  // Each mock is compared with practice and with the mocks before it (a weekly
  // set must not repeat last week's), so the pool grows as we go.
  for (const [name, d] of mocks) {
    const pool = poolOf();
    const items = d.qs.filter((q) => q._kind !== "dokkai" && q._kind !== "choukai").map((q) => [q.id, text(q)]).filter(([, t]) => t.length >= 12)
      .concat(d.passages.map((p) => [p.id, plainText(p.passage)]));
    for (const [id, t] of items) {
      let best = [0, ""];
      for (const [pid, pt] of pool) {
        if (Math.abs(pt.length - t.length) > t.length / 2) continue;
        const s = similarity(t, pt);
        if (s > best[0]) best = [s, pid];
      }
      if (best[0] >= SIMILAR_MAX) out.push(`${name} ${id} is a near copy of ${/-m\d+-/.test(best[1]) ? "" : "practice "}${best[1]} (${best[0].toFixed(2)})`);
    }
    after.push(...items);
    // Vocabulary: the same tested word, or three of the same options, is the
    // same question even when the sentence differs (用法's stem is just the
    // word). Grammar items share forms legitimately; they're compared above.
    const target = (q) => plainText(underlined(q.stem)[0] || "");
    const opts = (q) => new Set((q.options || []).map(plainText));
    for (const q of d.qs.filter((x) => x._kind === "moji-goi")) {
      const twin = practice.qs.find((p) => p.type === q.type && (
        (target(q) && target(q) === target(p)) || [...opts(q)].filter((o) => opts(p).has(o)).length >= 3));
      if (twin && !out.some((w) => w.includes(` ${q.id} `))) out.push(`${name} ${q.id} tests the same as practice ${twin.id} (same word or options)`);
    }
    // (4) A rhythm in where the right answers land, file by file in test order
    // (e.g. a rebalancing script cycling 0-1-2-3): a repeating block, or the
    // same run of four answers three times.
    const seqs = {};
    for (const q of d.qs) if (q._kind !== "choukai" && q.type !== "narabe") (seqs[q._file] = seqs[q._file] || []).push(answerOf(shuffled(q)));
    for (const [f, sq] of Object.entries(seqs)) {
      let period = 0;
      for (let p = 2; p <= 8 && !period && sq.length >= p * 2.5; p++) {
        let same = 0;
        for (let i = p; i < sq.length; i++) if (sq[i] === sq[i - p]) same++;
        if (same / (sq.length - p) >= 0.85) period = p;
      }
      const runs = {};
      for (let i = 0; i + 4 <= sq.length; i++) { const g = sq.slice(i, i + 4).join(""); runs[g] = (runs[g] || 0) + 1; }
      const rep = Object.entries(runs).find(([, n]) => n >= 3);
      if (period || rep) out.push(`${f}: right answers fall in a pattern (${sq.map((x) => x + 1).join("")}${period ? `, repeats every ${period}` : `, ${rep[0].split("").map((x) => +x + 1).join("")} ×${rep[1]}`}) — move right options in the source`);
    }
  }
  return out;
}

// Mock grammar/vocabulary items whose finished sentence `full` shares too many
// character bigrams with a practice item of the same level (set Jaccard; a
// 2026-11-09 review found mock items at 0.43–0.71 that cues()'s 0.8 Dice on
// the stem missed: same situation, a word or two swapped).
const FULL_JACCARD_MAX = 0.45;
function fullCopies(practice, mocks) {
  const grams = (s) => { const t = plainText(s), g = new Set(); for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2)); return g; };
  const base = practice.qs.filter((q) => q.full && q._kind !== "choukai").map((q) => [q.id, grams(q.full)]).filter(([, g]) => g.size >= 8);
  const out = [];
  for (const [name, d] of mocks) for (const q of d.qs) {
    if (!q.full || q._kind === "choukai" || q._kind === "dokkai") continue;
    const g = grams(q.full);
    if (g.size < 8) continue;
    let best = [0, ""];
    for (const [pid, pg] of base) {
      let common = 0;
      for (const k of g) if (pg.has(k)) common++;
      const j = common / (g.size + pg.size - common);
      if (j > best[0]) best = [j, pid];
    }
    if (best[0] > FULL_JACCARD_MAX) out.push(`${name} ${q.id} reads like practice ${best[1]} (full, bigram Jaccard ${best[0].toFixed(2)})`);
  }
  return out;
}

// A blank must not split a word: the real test never leaves a verb's 未然形 /
// 連用形 in the stem and its ending (ず, ない, て, かねない, a compound's second
// half …) in the options (reader feedback 2026-12-07). Warns on bunpou items
// whose blank falls inside a verb/adjective token, or right after a 未然/連用
// form that the next token (auxiliary, 接続助詞, 非自立 verb) continues.
function splitBlanks(tk, qs, name) {
  const out = [];
  for (const q of qs) {
    if (q.type !== "bunpou" || !q.stem || !q.full) continue;
    const s = q.stem.replace(/\n/g, ""), i = s.indexOf("（　）");
    if (i < 1) continue;
    const pre = s.slice(0, i), full = q.full.replace(/\n/g, "");
    if (!full.startsWith(pre)) continue;
    let pos = 0, prev = null, next = null, inside = null;
    for (const t of tk.tokenize(full)) {
      const end = pos + t.surface_form.length;
      if (pos < pre.length && end > pre.length) inside = t;
      if (end === pre.length) prev = t;
      if (pos === pre.length) next = t;
      pos = end;
    }
    const pred = (t) => t && ["動詞", "形容詞", "助動詞"].includes(t.pos);
    let why = "";
    if (inside && pred(inside)) why = `inside 「${inside.surface_form}」`;
    else if (pred(prev) && /未然|連用/.test(prev.conjugated_form || "") && next && (next.pos === "助動詞" || (next.pos === "助詞" && next.pos_detail_1 === "接続助詞") || (next.pos === "動詞" && next.pos_detail_1 === "非自立")))
      why = `「${prev.surface_form}（　）${next.surface_form}」`;
    // noun + suffix (男らしい, 春めく, 昔ながら) and kana nouns kuromoji misreads are fine
    const last = tk.tokenize(pre).pop();
    if (why && last && last.pos === "名詞") why = "";
    if (why) out.push(`${name} ${q.id}: blank splits a word, ${why} — put the whole predicate in the options`);
  }
  return out;
}

module.exports = { buildQuiz, loadLevel, loadDir, shuffled, answerOf, LEVELS, TYPES, MOCK, QUIZ_PUBLIC, QUIZ_LINKS, AUDIO_REQUESTS, ABOVE_LEVEL, aboveLevel, CK_IMG_DIR };

if (require.main === module) {
  let total = 0, bad = 0;
  for (const level of LEVELS) {
    const data = loadLevel(level);
    if (!data.qs.length) continue;
    const errors = validate(level, data, lessonPoints(level));
    total += data.qs.length;
    bad += errors.length;
    const byType = {};
    for (const q of data.qs) byType[q.type] = (byType[q.type] || 0) + 1;
    console.log(`${level}: ${data.qs.length} questions (${Object.entries(byType).map(([k, n]) => `${k} ${n}`).join(", ")})${errors.length ? `, ${errors.length} problems` : ", ok"}`);
    for (const e of errors) console.log("  " + e);
    const mocks = [];
    for (const d of mockSets(level)) {
      const md = loadDir(path.join(ROOT, "questions", level, d), `${level}/${d}`);
      const me = validate(level, md, lessonPoints(level), +d.split("-")[1]);
      bad += me.length;
      mocks.push([d, md]);
      console.log(`${level} ${d}: ${md.qs.length} questions${me.length ? `, ${me.length} problems` : ", ok"}`);
      for (const e of me) console.log("  " + e);
    }
    for (const w of cues(data, mocks)) console.log(`  warning: ${w}`);
    for (const w of fullCopies(data, mocks)) console.log(`  warning: ${level} ${w}`);
  }
  for (const w of CHOUKAI_WARNINGS.values()) console.log(`  warning: ${w}`);
  if (!total) console.log("No questions yet.");
  WORDS.init().then((tk) => {
    for (const level of LEVELS) {
      const data = loadLevel(level);
      for (const w of splitBlanks(tk, data.qs, level)) console.log(`  warning: ${w}`);
      for (const d of mockSets(level)) for (const w of splitBlanks(tk, loadDir(path.join(ROOT, "questions", level, d), `${level}/${d}`).qs, `${level}/${d}`)) console.log(`  warning: ${w}`);
    }
    process.exit(bad ? 1 : 0);
  });
}
