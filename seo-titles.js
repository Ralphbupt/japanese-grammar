// Hand-written <title> tags per page, phrased the way learners actually search.
//
// en — the main /lessonNN/ page. English-first for Google: the Japanese pattern
//      up front, its romaji in parens (learners type "you ni naru meaning",
//      not ようになる), then "vs" / "meaning" / "difference" wording.
// zh — the /zh/lessonNN/ page, for Bing China: "用法" / "区别" / "总结" wording.
//
// Pages missing here fall back to the templated title in build.js. Rewrite a
// title when Search Console shows a page with many impressions but few clicks
// (Search Console lists them), and keep each one under ~65 characters.
module.exports = {
  lesson00: {
    en: "Hiragana & Katakana Chart with Audio — Printable PDF (Gojūon)",
    zh: "日语五十音图：平假名片假名对照表（罗马音・浊音・拗音）",
    desc: "Hiragana and katakana chart with romaji: tap any of the 46 basic kana, voiced sounds or yōon (きゃ) to hear it and see the stroke order. Free printable A4 PDF and a kana quiz.",
    descZh: "日语五十音图（50音图）完整对照表：平假名、片假名、浊音・半浊音、拗音，每个假名标罗马音，点一下听发音、看笔顺；可免费下载 A4 打印版 PDF，还有认假名小测验和长音、促音、拨音的发音规则。",
  },
  lesson01: {
    en: "です, は vs が (wa vs ga) — Basic Japanese Particles | JLPT N5",
    zh: "です・は和が的区别 — 日语判断句与基础助词 | JLPT N5 语法",
  },
  lesson02: {
    en: "を, に vs で, へ, と (wo, ni, de) — Japanese Particles | JLPT N5",
    zh: "に和で的区别・へ・と・から・まで — 日语核心助词用法 | JLPT N5",
    desc: "What を, に, で, へ, と, から and まで mean in Japanese and when to use each: を as the object marker, に vs で for place and time, with example sentences and audio.",
  },
  lesson03: {
    en: "Japanese Verb Groups & ます-form (masu form) Conjugation | JLPT N5",
    zh: "日语动词三类分类与ます形变形规则 | JLPT N5 语法",
  },
  lesson04: {
    en: "て形 (Te-Form) Rules & Chart — How to Make the Japanese Te Form | N5",
    zh: "て形变形规则与音便对照表 | JLPT N5 日语语法",
  },
  lesson05: {
    en: "ている, てください, てもいい (te iru / te kudasai) | JLPT N5",
    zh: "ている・てください・てもいい 用法详解 | JLPT N5 日语语法",
  },
  lesson06: {
    en: "“Must” & “Must Not” in Japanese — なければならない, ない-form | N5",
    zh: "ない形变形与なければならない（必须）用法 | JLPT N5 语法",
    desc: "How to say must, have to, don't have to and must not in Japanese: the ない-form, なければならない, なくてもいい and てはいけない, with examples and a quick reference table.",
  },
  lesson07: {
    en: "た-form (ta form) & たことがある (Have Done) | JLPT N5 Grammar",
    zh: "た形变形・たことがある（经历）・たり〜たり | JLPT N5 语法",
  },
  lesson08: {
    en: "Japanese Adjective Conjugation (い/な) & Comparison | JLPT N5",
    zh: "い形容词・な形容词活用与比较句 | JLPT N5 日语语法",
  },
  lesson09: {
    en: "と, ば, たら (to / ba form) — How to Say “If” in Japanese | JLPT N5",
    zh: "と和ば的区别 — 日语条件句详解（含例句）| JLPT N5",
    desc: "How to say “if” in Japanese with と, ば and たら: how to make the ba-form, when と means “whenever”, and how the three conditionals differ, with examples.",
  },
  lesson10: {
    en: "たら vs なら (tara vs nara) — Japanese Conditionals Explained | N5",
    zh: "たら和なら的区别 — と・ば・たら・なら 条件句总结 | JLPT",
    desc: "The tara-form and なら in Japanese: how to conjugate たら, when なら means “if that's the case”, and a chart comparing と, ば, たら and なら, with common mistakes.",
  },
  lesson11: {
    en: "Potential vs Passive Form in Japanese (rareru) | JLPT N5",
    zh: "可能形与受身形（被动）变形规则和用法 | JLPT N5 语法",
    desc: "Potential vs passive form in Japanese (可能形 vs 受身形): why both use 〜られる, how to tell them apart in context, and particles が vs を / に.",
  },
  lesson12: {
    en: "Volitional Form (ou/you) & つもり (tsumori) — Intentions | JLPT N5",
    zh: "意向形（よう/おう）・つもり・たい 用法 | JLPT N5 语法",
  },
  lesson13: {
    en: "でしょう vs かもしれない (deshou / kamoshirenai) | JLPT N5",
    zh: "でしょう・だろう・かもしれない・そうだ 推测表达区别 | JLPT N5",
  },
  lesson14: {
    en: "Seems Like in Japanese: ようだ vs らしい vs みたい | N5",
    zh: "ようだ・らしい・みたい・っぽい 的区别 | JLPT 日语语法",
    desc: "How to say “seems like”, “looks like” and “apparently” in Japanese: ようだ, みたいだ, らしい and っぽい compared side by side, with example sentences for each.",
  },
  lesson15: {
    en: "ことができる, ので vs から, のに, ために — N5 Grammar | JLPT",
    zh: "ことができる・ので和から的区别・のに・ために | JLPT N5 语法",
  },
  lesson16: {
    en: "すぎる, やすい/にくい, ながら, 方 (kata) + N5 Review | JLPT N5",
    zh: "すぎる・やすい/にくい・ながら・方 ＋ N5 语法总复习 | JLPT N5",
  },
  lesson17: {
    en: "ある vs いる (aru vs iru), に行く, のが好き, くらい | JLPT N5",
    zh: "ある和いる的区别・に行く・のが好き・くらい | JLPT N5 语法",
  },
  lesson18: {
    en: "Causative Form させる (saseru) — Make / Let Someone | JLPT N4",
    zh: "使役形（させる）变形规则与用法 | JLPT N4 日语语法",
  },
  lesson19: {
    en: "受身形 Passive vs Causative-Passive (rareru / saserareru) | JLPT N4",
    zh: "受身形与使役受身形（させられる）详解 | JLPT N4 语法",
  },
  lesson20: {
    en: "てあげる・てくれる・てもらう (ageru / kureru / morau) | JLPT N4",
    zh: "てあげる・てくれる・てもらう 授受动词的区别 | JLPT N4 语法",
  },
  lesson21: {
    en: "ようにする vs ようになる (you ni suru / naru) | JLPT N4",
    zh: "ようにする和ようになる的区别・ように（目的）| JLPT N4",
    desc: "ようにする vs ようになる explained: deliberate effort vs natural change over time, plus ように for purpose, with JLPT N4 examples and audio.",
  },
  lesson22: {
    en: "ことにする vs ことになる (koto ni suru / naru), はずだ | JLPT N4",
    zh: "ことにする和ことになる的区别・はずだ | JLPT N4 语法",
  },
  lesson23: {
    en: "“Just Did” in Japanese — たばかり vs たところ, てしまう | JLPT N4",
    zh: "ばかり和ところだ的区别・てしまう | JLPT N4 日语语法",
    desc: "How to say “just did” in Japanese: たばかり vs たところ, ところだ for “about to” and “in the middle of”, and てしまう for completion or regret, with examples.",
  },
  lesson24: {
    en: "ておく vs てある (te oku / te aru), て以来 | JLPT N4 Grammar",
    zh: "ておく和てある的区别・て以来 | JLPT N4 日语语法",
  },
  lesson25: {
    en: "という Meaning (to iu) — ということ, というのは, というより | N4",
    zh: "という・ということ 用法详解 | JLPT N4 日语语法",
  },
  lesson26: {
    en: "わけだ, わけがない, わけではない (wake da) | JLPT N4 Grammar",
    zh: "わけだ・わけがない・わけではない・ものだ 的区别 | JLPT N4",
  },
  lesson27: {
    en: "Sonkeigo (Respectful Keigo) — Honorific Verbs List | JLPT N4",
    zh: "尊敬语入门 — 敬语动词对照表与れる尊敬 | JLPT N4 敬语",
  },
  lesson28: {
    en: "Kenjougo (Humble Keigo) & させていただく | JLPT N4",
    zh: "谦让语入门・させていただきます 用法 | JLPT N4 敬语",
  },
  lesson29: {
    en: "Business Japanese Keigo — Phone, Email & Meeting Phrases | JLPT",
    zh: "商务日语敬语实用 — 电话・邮件・会议常用表达 | JLPT 敬语",
  },
  lesson30: {
    en: "ても (temo), てほしい (te hoshii), ていく vs てくる | JLPT N4",
    zh: "ても・てほしい・ていく和てくる的区别・がる | JLPT N4 语法",
  },
  lesson31: {
    en: "すぎる, やすい/にくい, ことはない, Compound Verbs | JLPT N4",
    zh: "すぎる・やすい/にくい・ことはない・复合动词 | JLPT N4 语法",
  },
  lesson32: {
    en: "と思う vs と思っている (to omou / omotte iru) | JLPT N4",
    zh: "と思う和と思っている的区别・かどうか・のように | JLPT N4",
    desc: "思う vs と思っている (omotteru) explained: one-time opinion vs ongoing belief and third-person thoughts, plus かどうか and のように with examples.",
  },
  lesson33: {
    en: "あいだ vs あいだに (aida vs aida ni) Meaning, までに vs まで | JLPT N4",
    zh: "あいだ和あいだに・まで和までに的区别・場合は | JLPT N4",
    desc: "あいだ vs あいだに (“while” / “during”) and までに vs まで (“by” vs “until”) in Japanese, plus おきに, 場合は, たらどう and てよかった, with example sentences.",
  },
  lesson34: {
    en: "JLPT N4 Grammar Review — All N4 Grammar Summary",
    zh: "JLPT N4 语法总复习 — N4 语法总结 | 日语语法",
  },
  N4_grammar_list: {
    en: "JLPT N4 Grammar List — All N4 Grammar Points (Checklist)",
    zh: "JLPT N4 语法清单 — 全部 N4 语法点一览（可打勾）",
  },
  lesson35: {
    en: "において vs について vs における Difference | JLPT N3",
    zh: "において、について、における的区别・に対して・によって | JLPT N3",
    desc: "において vs について vs における (ni oite / ni tsuite / ni okeru) 違い: formal location/time vs topic, plus に対して and によって with N3 examples.",
  },
  lesson36: {
    en: "に関して, にとって, に基づいて, にわたって | JLPT N3 Grammar",
    zh: "に関して・にとって・に基づいて・にわたって 用法 | JLPT N3",
  },
  lesson37: {
    en: "おかげで vs せいで (okage de / sei de), からには | JLPT N3",
    zh: "おかげで和せいで的区别・ために・からには | JLPT N3 语法",
  },
  lesson38: {
    en: "“Although” in Japanese: ながらも, にもかかわらず, くせに | N3",
    zh: "にもかかわらず・ながらも・くせに・としても 的区别 | JLPT N3",
    desc: "How to say “although” in Japanese (JLPT N3): ながらも, にもかかわらず, くせに and としても compared by tone and usage, with examples and audio.",
  },
  lesson39: {
    en: "“Even If” & “Even So” in Japanese — にしても, ものの, とはいえ | N3",
    zh: "にしても・ものの・とはいえ・どころか 的区别 | JLPT N3 语法",
    desc: "How to say even if, even so and although in Japanese: にしても, ものの, とはいえ and どころか (“far from”), with nuance notes and JLPT N3 example sentences.",
  },
  lesson40: {
    en: "ほど vs くらい (hodo vs kurai) Difference | JLPT N3",
    zh: "ほど和くらい的区别・ば〜ほど・さえ〜ば | JLPT N3 语法",
    desc: "ほど vs くらい (gurai) 違い explained: how they differ for degree and comparison, plus ば〜ほど (“the more…”) and さえ〜ば with N3 examples.",
  },
  lesson41: {
    en: "“Only” in Japanese — だけ vs しか〜ない (dake vs shika) | JLPT N3",
    zh: "だけ和しか〜ない的区别・ばかりか・に限って | JLPT N3",
    desc: "How to say “only” in Japanese: だけ vs しか〜ない, ばかりか (“not only… but also”), に限って and に限らず, with examples and the traps the JLPT N3 sets.",
  },
  lesson42: {
    en: "がちだ vs っぽい vs 気味 (gachi / ppoi / gimi) | JLPT N3",
    zh: "がちだ・っぽい・気味・つつある・一方だ 的区别 | JLPT N3",
  },
  lesson43: {
    en: "に違いない vs に決まっている, おそれがある | JLPT N3",
    zh: "に違いない・に決まっている・おそれがある 的区别 | JLPT N3",
  },
  lesson44: {
    en: "ようとする, ざるを得ない, かねる vs かねない | JLPT N3",
    zh: "ようとする・ざるを得ない・かねる和かねない的区别 | JLPT N3",
  },
  lesson45: {
    en: "きる / きれない, っこない, 得る (uru / eru) | JLPT N3 Grammar",
    zh: "きる・きれない・っこない・得る・得ない 用法 | JLPT N3 语法",
  },
  lesson46: {
    en: "上に, だけでなく, はもちろん, をはじめ, とともに | JLPT N3",
    zh: "上に・だけでなく・はもちろん・をはじめ・とともに | JLPT N3",
  },
  lesson47: {
    en: "として, にしては vs 割に (wari ni), 向け vs 向き | JLPT N3",
    zh: "として・にしては和割に・向け和向き的区别 | JLPT N3 语法",
  },
  lesson48: {
    en: "たとたん, 次第, うちに, 最中に (totan / shidai) | JLPT N3",
    zh: "たとたん・次第・うちに・最中に・際に 的区别 | JLPT N3",
    desc: "JLPT N3 timing grammar: たとたん (totan, “the moment”), 次第 (shidai), うちに, 最中に vs 際中に and 際に compared, with examples and audio.",
  },
  lesson49: {
    en: "まま, だらけ, っぱなし, ずに (mama / darake) | JLPT N3",
    zh: "まま・だらけ・っぱなし・ずに・ように見える | JLPT N3 语法",
  },
  lesson50: {
    en: "Instead Of in Japanese — 代わりに (kawari ni) | JLPT N3",
    zh: "代わりに・ついでに・に比べて・によると・たびに | JLPT N3",
    desc: "How to say “instead of” in Japanese with 代わりに (kawari ni), plus ついでに, に比べて, によると, たびに and て初めて, with examples and audio.",
  },
  lesson51: {
    en: "というより, といっても, といえば, とおり | JLPT N3 Grammar",
    zh: "というより・といっても・というと/といえば・とおり | JLPT N3",
  },
  lesson52: {
    en: "How to Say “Pretend” in Japanese — ふりをする | JLPT N3",
    zh: "ふりをする・こそ・ことに・ごとに 用法 | JLPT N3 语法",
    desc: "How to say “pretend” in Japanese: ふりをする (furi wo suru) conjugation and examples, plus こそ, ことに, ごとに (“every”) and かのように (“as if”).",
  },
  lesson53: {
    en: "Never & Rarely in Japanese — 決して〜ない, めったに〜ない",
    zh: "ないことはない・ずにはいられない・そうもない | JLPT N3",
    desc: "How to say “never” and “rarely” in Japanese: 決して〜ない, めったに〜ない and 別に〜ない, plus ずにはいられない (“can't help but”) and ないことはない.",
  },
  lesson54: {
    en: "たらいい vs ばいい vs といい, ばよかった, 〜込む | JLPT N3",
    zh: "たらいい・ばいい・といい的区别・ばよかった・〜込む | JLPT N3",
  },
  lesson55: {
    en: "からこそ, ことになっている, とは限らない | JLPT N3 Grammar",
    zh: "からこそ・ことになっている・ような気がする・とは限らない | N3",
  },
  lesson56: {
    en: "わけにはいかない vs しかない, べきだ, ものだ | JLPT N3",
    zh: "わけにはいかない・しかない・べきだ・ものだ 的区别 | JLPT N3",
  },
  lesson57: {
    en: "ことか, てたまらない vs てならない, てもかまわない | JLPT N3",
    zh: "ことか・てたまらない和てならない的区别 | JLPT N3 语法",
  },
  lesson58: {
    en: "JLPT N3 Grammar Review — All N3 Grammar Summary by Topic",
    zh: "JLPT N3 语法总复习 — N3 语法分类总结",
  },
  N3_grammar_list: {
    en: "JLPT N3 Grammar List — All N3 Grammar Points (Checklist)",
    zh: "JLPT N3 语法清单 — 全部 N3 语法点一览（可打勾）",
  },
  lesson59: {
    en: "からといって, つつも, にしろ, たところで, どころではない | N2",
    zh: "からといって・つつも・にしろ・たところで 的区别 | JLPT N2",
  },
  lesson60: {
    en: "あまり, ばこそ, だけに vs だけあって, ものだから | JLPT N2",
    zh: "あまり・ばこそ・だけに和だけあって的区别 | JLPT N2 语法",
  },
  lesson61: {
    en: "に過ぎない, にほかならない, に限る, をものともせず | JLPT N2",
    zh: "に過ぎない・にほかならない・に限る・もかまわず | JLPT N2",
  },
  lesson62: {
    en: "はもとより vs のみならず (wa moto yori) | JLPT N2 Grammar",
    zh: "はもとより和のみならず的区别 | JLPT N2 日语语法",
  },
  lesson63: {
    en: "にあたって, に先立って, を機に vs をきっかけに | JLPT N2",
    zh: "にあたって・に先立って・を機に和をきっかけに | JLPT N2",
  },
  lesson64: {
    en: "わけがない vs はずがない — Difference & Usage | JLPT N2",
    zh: "わけがない和はずがない的区别・に相違ない | JLPT N2 语法",
    desc: "わけがない vs はずがない 違い explained: logical impossibility vs unmet expectation, plus に相違ない, with JLPT N2 examples and audio.",
  },
  lesson65: {
    en: "ということだ, ないものか, としては (to iu koto da) | JLPT N2",
    zh: "ということだ・ないものか・としては/としても | JLPT N2 语法",
  },
  lesson66: {
    en: "に反して, 一方で vs 反面, につれて vs にしたがって | JLPT N2",
    zh: "に反して・一方で和反面・につれて和にしたがって的区别 | N2",
  },
  lesson67: {
    en: "をめぐって, を問わず, を中心に, に応じて, はともかく | N2",
    zh: "をめぐって・を問わず・を中心に・に応じて 用法 | JLPT N2",
  },
  lesson68: {
    en: "てしょうがない vs てしかたがない, てはいられない | JLPT N2",
    zh: "てしょうがない・てしかたがない・ないことには | JLPT N2",
  },
  lesson69: {
    en: "に沿って, を踏まえて, を除いて, 上で, 末に | JLPT N2 Grammar",
    zh: "に沿って・を踏まえて・を除いて・上で・末に | JLPT N2 语法",
  },
  lesson70: {
    en: "ものなら vs ようものなら, ことだ, に越したことはない | N2",
    zh: "ものなら和ようものなら的区别・に越したことはない | JLPT N2",
  },
  lesson71: {
    en: "にかけては, あげく, ことなく, ずに済む, ところだった | N2",
    zh: "にかけては・あげく・ことなく・ずに済む・ところだった | N2",
  },
  lesson72: {
    en: "だけのことはある, だけまし, まい (mai) | JLPT N2 Grammar",
    zh: "だけのことはある・だけは・だけまし・まい 用法 | JLPT N2",
  },
  lesson73: {
    en: "それにしても, それなのに, しかも, すなわち — Connectives | N2",
    zh: "それにしても・それなのに・しかも・すなわち 接续词 | JLPT N2",
  },
  lesson74: {
    en: "げ, 抜く, 次第だ, きり, ぶりに, につき | JLPT N2 Grammar",
    zh: "げ・抜く・次第だ・きり・ぶりに・につき 用法 | JLPT N2",
  },
  lesson75: {
    en: "JLPT N2 Grammar Review — All N2 Grammar Summary by Topic",
    zh: "JLPT N2 语法总复习 — N2 语法分类总结",
  },
  lesson76: {
    en: "が早いか vs や否や vs なり (ga hayai ka, ya ina ya) | JLPT N1",
    zh: "が早いか・や否や・なり・そばから・を皮切りに 区别 | JLPT N1",
    desc: "が早いか, や否や and なり all mean “as soon as” in JLPT N1 Japanese — how they differ, plus そばから, てからというもの, を皮切りに and に至って, with examples and audio.",
  },
  lesson77: {
    en: "ならでは, はおろか, もさることながら (naradewa, wa oroka) | N1",
    zh: "をおいて・ならでは・はおろか・もさることながら 用法 | JLPT N1",
    desc: "N1 grammar for limits and scope: をおいて〜ない, ならでは (unique to), にとどまらず, はおろか (let alone), もさることながら, に限ったことではない and を限りに, with examples.",
  },
  lesson78: {
    en: "といい〜といい vs といわず, であれ (to ii, de are) | JLPT N1",
    zh: "といい・といわず・なり〜なり・であれ 区别 | JLPT N1",
    desc: "Listing examples in N1 Japanese: といい〜といい, といわず〜といわず, なり〜なり, であれ〜であれ, だの〜だの and (よ)うが〜まいが (whether or not), compared.",
  },
  lesson79: {
    en: "たりとも, すら, にして, からある, あっての (taritomo) | JLPT N1",
    zh: "たりとも・すら・にして・からある・の極み 用法 | JLPT N1",
    desc: "N1 emphasis and extremes: たりとも (not even one), すら／ですら (even), にして, からある／からする (as much as), あっての and の極み／の至り, with examples.",
  },
  lesson80: {
    en: "ものを vs ものの, といえども, ところを (to iedomo) | JLPT N1",
    zh: "ものを・といえども・ところを・ながらも 区别 | JLPT N1",
    desc: "N1 concession grammar: ものを (if only), といえども (even though), ところを, ながらも, とはいうものの, (よ)うが／(よ)うと and にしたって — how they differ.",
  },
  lesson81: {
    en: "なくして, ともなると, とあれば, たら最後 (tara saigo) | JLPT N1",
    zh: "なくして・ともなると・とあれば・たら最後 用法 | JLPT N1",
    desc: "N1 conditionals: なくして(は) (without), ともなると／ともなれば, とあれば, たら最後／が最後 (once…there's no going back), ようでは and ないまでも, with examples.",
  },
  lesson82: {
    en: "べく vs んがため, ゆえに, とあって, こととて (beku) | JLPT N1",
    zh: "べく・んがため・ゆえ・とあって・こととて 区别 | JLPT N1",
    desc: "Purpose and cause in N1 Japanese: べく and んがため (in order to), ゆえ(に) (because), とあって, こととて and にかこつけて (on the pretext of), compared.",
  },
  lesson83: {
    en: "いかんで, いかんにかかわらず, をよそに (ikan, yoso ni) | N1",
    zh: "いかん・をよそに・によらず・に即して 用法 | JLPT N1",
    desc: "N1 grammar for depending on / regardless of: いかんで, いかんにかかわらず／によらず, をよそに (ignoring), によらず, に即して and にかかわる, with examples.",
  },
  lesson84: {
    en: "ずにはおかない, を余儀なくされる, を禁じ得ない | JLPT N1",
    zh: "ずにはおかない・ずにはすまない・を余儀なくされる 区别 | JLPT N1",
    desc: "N1 grammar: なしに／ことなしに (without), ずにはおかない, ずにはすまない, を禁じ得ない (can't help feeling) and を余儀なくされる (be forced to), with examples.",
  },
  lesson85: {
    en: "までもない, には及ばない, に足る, に堪えない (made mo nai) | N1",
    zh: "までもない・に足る・に堪えない・にかたくない 用法 | JLPT N1",
    desc: "N1 evaluation grammar: までもない (needless to), までだ, には及ばない, に足る／に足りない (worth), に堪える／に堪えない and にかたくない (easy to imagine).",
  },
  lesson86: {
    en: "べくもない, てしかるべきだ, ばそれまでだ (beku mo nai) | N1",
    zh: "べくもない・てしかるべきだ・ばそれまでだ 用法 | JLPT N1",
    desc: "N1 judgement grammar: べくもない (no way to), てしかるべきだ (ought to), でなくてなんだろう, ないではすまない, ないものでもない and ばそれまでだ, with examples.",
  },
  lesson87: {
    en: "てやまない, 極まりない, といったらない (te yamanai) | JLPT N1",
    zh: "てやまない・極まりない・といったらない・限りだ 用法 | JLPT N1",
    desc: "Emotion and emphasis in N1 Japanese: てやまない, 極まりない／極まる, といったらない, 限りだ, とは (to think that) and てはばからない, with examples.",
  },
  lesson88: {
    en: "ずくめ vs まみれ vs だらけ, ぐるみ, めく (zukume) | JLPT N1",
    zh: "ずくめ・まみれ・ぐるみ・めく・ともなく 区别 | JLPT N1",
    desc: "N1 suffixes: ずくめ, まみれ (covered in) vs だらけ, ぐるみ, めく (-ish), ともなく and ながらに(して) — what each means and how they differ, with examples.",
  },
  lesson89: {
    en: "かたがた vs がてら vs かたわら (katagata, gatera) | JLPT N1",
    zh: "かたがた・がてら・かたわら 区别 | JLPT N1",
    desc: "かたがた, がてら and かたわら all mean doing one thing along with another — how they differ at JLPT N1, plus つ〜つ, なりに and とばかりに, with examples.",
  },
  lesson90: {
    en: "べからず, ごとき, ずとも, んばかり, をもって | JLPT N1",
    zh: "べからず・ごとき・ずとも・んばかり・をもって 用法 | JLPT N1",
    desc: "Classical and written N1 grammar: (よ)うにも〜ない, べからず (must not), ごとき／ごとく, ずとも, んばかり (as if about to) and をもって, with examples.",
  },
  lesson91: {
    en: "にひきかえ, ともあろう, たるもの, ではあるまいし | JLPT N1",
    zh: "にひきかえ・ともあろう・たる・ではあるまいし 用法 | JLPT N1",
    desc: "N1 grammar: にひきかえ (in contrast to), ともあろう者が, たる(もの), ではあるまいし (it's not as if), と相まって and に則って, with examples.",
  },
  lesson92: {
    en: "JLPT N1 Grammar Review — All N1 Grammar Summary by Topic",
    zh: "JLPT N1 语法总复习 — N1 语法分类总结",
    desc: "All JLPT N1 grammar in one review: every pattern from lessons 76–91 by function, the most confusable pairs side by side, and tips for the grammar section.",
  },
  N1_grammar_list: {
    en: "JLPT N1 Grammar List — All N1 Grammar Points (Checklist)",
    zh: "JLPT N1 语法清单 — 全部 N1 语法点一览（可打勾）",
  },
  N2_grammar_list: {
    en: "JLPT N2 Grammar List — All N2 Grammar Points (Checklist)",
    zh: "JLPT N2 语法清单 — 全部 N2 语法点一览（可打勾）",
  },
  N5_grammar_list: {
    en: "JLPT N5 Grammar List — All N5 Grammar Points (Checklist)",
    zh: "JLPT N5 语法清单 — 全部 N5 语法点一览（可打勾）",
  },

  // ─── Guides (grammar/guides/) — also need a JA_TITLES entry in build.js.
  // desc / descZh feed the meta description and the /guides/ hub card;
  // level is the JLPT level shown on the card and OG image.
  "wa-vs-ga": {
    en: "は vs が (wa vs ga) — Difference Explained with Examples",
    zh: "は和が的区别 — 用法总结、判断流程与自测题",
    desc: "The difference between は (wa) and が (ga): one-line rule, comparison table, six typical situations, a decision flow and a 10-question self-test with answers.",
    descZh: "日语助词は和が到底怎么区分？一句话结论＋对比总表＋6 种典型场景＋判断流程，最后 10 道自测题带解析。",
    level: "N5",
  },
  "jlpt-n5-key-grammar": {
    en: "JLPT N5 Key Grammar — Top 30 Points That Come Up Most",
    zh: "日语N5语法高频考点整理 — Top 30 语法总结与易混辨析",
    desc: "The 30 JLPT N5 grammar points that come up most: how each attaches, meaning, an example, the pairs learners confuse, exam tips and a 10-question test.",
    descZh: "日语 N5 语法高频考点整理：最常考的 30 个语法点（接续、意思、例句），最容易混的几组辨析，考试技巧，最后 10 道自测题带答案。",
    level: "N5",
  },
  "jlpt-n4-key-grammar": {
    en: "JLPT N4 Key Grammar — Top 30 Points That Come Up Most",
    zh: "日语N4语法高频考点整理 — Top 30 语法总结与易混辨析",
    desc: "The 30 JLPT N4 grammar points that come up most: how each attaches, meaning, an example, the pairs learners confuse, exam tips and a 10-question test.",
    descZh: "日语 N4 语法高频考点整理：最常考的 30 个语法点（接续、意思、例句），最容易混的几组辨析，考试技巧，最后 10 道自测题带答案。",
    level: "N4",
  },
  "jlpt-n3-key-grammar": {
    en: "JLPT N3 Key Grammar — Top 40 Points That Come Up Most",
    zh: "日语N3语法高频考点整理 — Top 40 语法总结与易混辨析",
    desc: "The 40 JLPT N3 grammar points that come up most: how each attaches, meaning, an example, the pairs learners confuse, exam tips and a 10-question test.",
    descZh: "日语 N3 语法高频考点整理：最常考的 40 个语法点（接续、意思、例句），最容易混的几组辨析，考试技巧，最后 10 道自测题带答案。",
    level: "N3",
  },
  "jlpt-n2-key-grammar": {
    en: "JLPT N2 Key Grammar — Top 40 Points That Come Up Most",
    zh: "日语N2语法高频考点整理 — Top 40 语法总结与易混辨析",
    desc: "The 40 JLPT N2 grammar points that come up most: how each attaches, meaning, an example, the pairs learners confuse, exam tips and a 10-question test.",
    descZh: "日语 N2 语法高频考点整理：最常考的 40 个语法点（接续、意思、例句），最容易混的几组辨析，考试技巧，最后 10 道自测题带答案。",
    level: "N2",
  },
  "jlpt-n1-key-grammar": {
    en: "JLPT N1 Key Grammar — Top 40 Points That Come Up Most",
    zh: "日语N1语法高频考点整理 — Top 40 语法总结与易混辨析",
    desc: "The 40 JLPT N1 grammar points that come up most: how each attaches, meaning, an example, the pairs learners confuse, exam tips and a 10-question test.",
    descZh: "日语 N1 语法高频考点整理：最常考的 40 个语法点（接续、意思、例句），最容易混的几组辨析，考试技巧，最后 10 道自测题带答案。",
    level: "N1",
  },
  "i-love-you-in-japanese": {
    en: "How to Say I Love You in Japanese — Suki, Daisuki, Aishiteru (with Audio)",
    zh: "日语我爱你怎么说 — 好き、大好き、愛してる的区别和发音",
    desc: "How to say I love you in Japanese: suki (好き), daisuki (大好き) and aishiteru (愛してる) — how strong each is and when to use it, how to confess and answer, the 'moon is beautiful' story, with audio.",
    descZh: "日语的\"我爱你\"：好き、大好き、愛してる 分量有多重、什么场合用，怎么告白、怎么回答，「月が綺麗ですね」的来历，每句都有发音。",
    level: "N5",
  },
  "japanese-alphabet": {
    en: "Japanese Alphabet: Hiragana & Katakana Charts with Romaji and Audio",
    zh: "日语字母表：平假名、片假名、汉字有什么区别，各用在哪里",
    desc: "The Japanese alphabet explained: hiragana and katakana charts with romaji and audio for every row, dakuten and combined sounds, how kanji fit in, the rules for small っ, long vowels and は / へ / を, and how to learn kana in two weeks.",
    descZh: "日语没有一个字母表，而是平假名、片假名、汉字三种文字一起用：它们各是什么、怎么分工、为什么一句话里三种都有，促音长音和助词は・へ・を的读法，以及两周记住假名的方法。",
    level: "N5",
  },
  "jlpt": {
    en: "What Is the JLPT? Levels N5–N1, Format, Pass Marks, Dates",
    zh: "JLPT 日本语能力考试是什么 — N5–N1 级别、题型、合格线、报名和出成绩时间",
    desc: "The JLPT explained: what N5, N4, N3, N2 and N1 mean, what's on the test and how long each part takes, pass marks, July and December test dates, registration (MyJLPT, overseas), results — and free practice for every level.",
    descZh: "日本语能力考试（JLPT）一页看懂：N5 到 N1 各是什么水平、考什么、每科多长时间、合格线和单科最低分、7 月和 12 月考试、怎么报名、什么时候出成绩，以及每一级的免费练习。",
    level: "JLPT",
  },
  "jlpt-past-papers": {
    en: "JLPT Past Papers & Free Online Mock Tests (N5–N1) — Official PDFs & Audio",
    zh: "JLPT 真题与在线模拟（N5–N1）— 官方免费样题、历年高频语法与计时模拟卷",
    desc: "Free official JLPT past-test sample sets (N5–N1, real questions since 2010) from jlpt.jp with answers and audio — plus free timed online mock tests with listening and instant score estimates.",
    descZh: "JLPT 官方不公开历年全卷：本页整理 jlpt.jp 免费官方样题（选自 2010 年后真实考试）的直链、答案和听力，并提供 N5–N1 免费在线计时模拟卷（含听力与自动估分）及历年高频真题语法。",
    level: "JLPT",
  },
  "jlpt-test-tips": {
    en: "JLPT Test Tips (N5–N1) — Which Tricks Work on Real Past Papers",
    zh: "JLPT 做题技巧（N5–N1）— 哪些技巧在真题里真的灵",
    desc: "The JLPT test-taking tricks you hear most, checked level by level (N5 to N1) against 2010–2026 past papers: which work (pick the apology, follow まず), which don't (options with 必ず are wrong), and what to guess.",
    descZh: "最常听到的 JLPT 做题技巧，按 N5–N1 每个级别用 2010–2026 年真题核对：道歉的选项要选、听「まず」……哪些真灵、哪些不灵（带「必ず」的选项大多错），排序题★、阅读、听力的做法和不会时猜哪个。",
    level: "JLPT",
  },
  "ai-japanese-speaking-prompts": {
    en: "ChatGPT & Gemini Prompts for Japanese Speaking Practice (Copy-Paste, N5–N1)",
    zh: "用 ChatGPT、Gemini 练日语口语的提示词 — 可直接复制，按 JLPT 级别",
    desc: "Six copy-paste prompts that turn ChatGPT voice or Gemini Live into a Japanese speaking partner at your JLPT level: everyday talk, role-play scenes, finding missing expressions, grammar practice, one-minute talks, and a recap for your notes.",
    descZh: "6 段可以直接复制的提示词，把 ChatGPT 语音、Gemini Live 变成按你 JLPT 级别说话的日语口语陪练：日常对话、场景角色扮演、找出缺的表达、把语法说出口、连着说一分钟、整理成笔记，附每天 15 分钟的练法。",
    level: "JLPT",
  },
  "jlpt-listening-tips": {
    en: "JLPT Listening Tips — How to Answer Each Question Type (N5–N1)",
    zh: "JLPT 听力技巧 — 各题型怎么听、先看什么、常见陷阱（N5–N1）",
    desc: "How to answer every JLPT listening item type, N5 to N1: what to read before the audio, what to listen for, the usual traps, and how to practise.",
    descZh: "JLPT 听力各题型怎么做：课题理解、要点理解、概要理解、发话表现、即时应答、综合理解，听前看什么、听什么、常见陷阱和练习方法。",
    level: "JLPT",
  },
  "jlpt-reading-tips": {
    en: "JLPT Reading Tips — Time per Passage & How to Find the Answer (N5–N1)",
    zh: "JLPT 阅读技巧 — 时间分配、先看题还是先看文章、常见陷阱（N5–N1）",
    desc: "How to answer every JLPT reading item type, N5 to N1: time per passage, question first or passage first, where the answer hides, and the usual traps.",
    descZh: "JLPT 阅读各题型怎么做：每篇文章花多少时间、先看题还是先看文章、答案藏在哪里、信息检索怎么找、常见陷阱。",
    level: "JLPT",
  },
  "jlpt-vocabulary-grammar-tips": {
    en: "JLPT Vocabulary & Grammar Tips — Kanji Traps, Usage & Sentence Order ★ (N5–N1)",
    zh: "JLPT 文字词汇与语法技巧 — 读音陷阱、用法题、排序题★（N5–N1）",
    desc: "How to answer JLPT vocabulary and grammar items, N5 to N1: kanji reading traps, usage questions, choosing the grammar form, and the ★ sentence-order item.",
    descZh: "JLPT 文字词汇和语法各题型怎么做：汉字读音的浊音促音长音陷阱、用法题、语法形式判断、排序题★的解法和时间分配。",
    level: "JLPT",
  },
  "jlpt-score-calculator": {
    en: "JLPT Score Calculator — Estimate Your N1–N5 Score & Pass/Fail",
    zh: "JLPT 估分器 — 按答对题数估算 N1–N5 分数，看能不能过",
    desc: "Enter how many questions you got right in each part and see your estimated JLPT section scores, total and pass/fail, with every section minimum. N1 to N5.",
    descZh: "填上每部分答对的题数，估算 JLPT N1–N5 各科分数、总分，以及是否过总分线和单科线。考完对答案、做模拟题都能用。",
    level: "JLPT",
  },
  "jlpt-n2-past-exam-grammar": {
    en: "JLPT N2 Grammar from Past Tests: 247 Patterns by Frequency",
    zh: "JLPT N2 历年真题语法（2010–2026）— 32 场真题考过的 247 个语法按次数排序",
    desc: "Every grammar pattern the 32 real JLPT N2 tests of 2010–2026 asked, most-tested first: form, meaning, the sittings it came up in, and a lesson for each.",
    descZh: "逐场统计 2010–2026 年 32 场 JLPT N2 真题语法题考过的 247 个语法，按次数排序：接续、意思、哪几次考过，并链接到讲解。N2 高频必考语法一页看完。",
    level: "N2",
  },
  "jlpt-n3-past-exam-grammar": {
    en: "JLPT N3 Grammar from Past Tests: 145 Patterns by Frequency",
    zh: "JLPT N3 历年真题语法（2010–2026）— 31 场真题考过的 145 个语法按次数排序",
    desc: "Every grammar pattern the 31 real JLPT N3 tests of 2010–2026 asked, most-tested first: form, meaning, the sittings it came up in, and a lesson for each.",
    descZh: "逐场统计 2010–2026 年 31 场 JLPT N3 真题语法题考过的 145 个语法，按次数排序：接续、意思、哪几次考过，并链接到讲解。N3 高频必考语法一页看完。",
    level: "N3",
  },
  "jlpt-n1-past-exam-grammar": {
    en: "JLPT N1 Grammar from Past Tests: 294 Patterns by Frequency",
    zh: "JLPT N1 历年真题语法（2010–2026）— 32 场真题考过的 294 个语法按次数排序",
    desc: "Every grammar pattern the 32 real JLPT N1 tests of 2010–2026 asked, most-tested first: form, meaning, the sittings it came up in, and a lesson for each.",
    descZh: "逐场统计 2010–2026 年 32 场 JLPT N1 真题语法题考过的 294 个语法，按次数排序：接续、意思、哪几次考过，并链接到讲解。N1 高频必考语法一页看完。",
    level: "N1",
  },
  "jlpt-n4-past-exam-grammar": {
    en: "JLPT N4 Grammar from Past Tests: 96 Points by Frequency",
    zh: "JLPT N4 历年真题语法 — 10 场真题考过的 96 个语法考点按次数排序",
    desc: "The grammar points 10 real JLPT N4 tests (2013–2025) asked — patterns, particle uses, conjunctions, forms — most-tested first, with form, meaning, sittings and lessons.",
    descZh: "逐场统计 10 场 JLPT N4 真题（2013–2025）语法题考过的 96 个考点（句型、助词用法、接续词、变形），按次数排序：接续、意思、哪几次考过，并链接到讲解。",
    level: "N4",
  },
  "jlpt-n5-past-exam-grammar": {
    en: "JLPT N5 Grammar from Past Tests: 57 Points by Frequency",
    zh: "JLPT N5 历年真题语法 — 7 场真题考过的 57 个语法考点按次数排序",
    desc: "The grammar points 7 real JLPT N5 tests (2012–2025) asked — patterns, particle uses, conjunctions, forms — most-tested first, with form, meaning, sittings and lessons.",
    descZh: "逐场统计 7 场 JLPT N5 真题（2012–2025）语法题考过的 57 个考点（句型、助词用法、接续词、变形），按次数排序：接续、意思、哪几次考过，并链接到讲解。",
    level: "N5",
  },
  "jlpt-december-2026": {
    en: "JLPT December 2026: Results Date, Pass Marks & Score Calculator",
    zh: "2026年12月JLPT — 出成绩时间、合格线、估分",
    desc: "The December 6, 2026 JLPT is over: results go online in late January 2027. Result dates for Japan and overseas, pass marks for N5–N1, a score calculator, and the next test.",
    descZh: "2026 年 12 月 6 日 JLPT 已考完：成绩 2027 年 1 月下旬可以上网查。日本国内和海外的出分时间、各级别合格线、估分器，以及下一场考试。",
  },
  "jlpt-results": {
    en: "JLPT Results (Dec 2026): Late Jan 2027 Date & How to Check",
    zh: "JLPT 成绩查询（2026年12月）— 什么时候出分、怎么查、成绩单和 CEFR 怎么看",
    desc: "December 2026 JLPT results release online in late January 2027. How to check in Japan and overseas, score report A/B/C marks, and CEFR level.",
    descZh: "2026 年 12 月 JLPT 成绩 2027 年 1 月下旬出：日本国内和海外怎么查、官网关闭期间怎么办、成绩单上的参考信息 A/B/C 和 CEFR 等级怎么看、证书和成绩证明、没过怎么办。",
    level: "JLPT",
  },
  "jlpt-july-2027": {
    en: "JLPT July 2027: Registration & Last Date, Exam Schedule",
    zh: "JLPT考试时间（2027年7月4日）：N1–N5各级时间安排、报名时间、出成绩时间",
    desc: "JLPT July 2027 exam is expected July 4. Registration dates are not announced yet (July 2026 ran Mar 17–Apr 7 in Japan). Test times, fee and results.",
    descZh: "JLPT 下次考试 2027 年 7 月 4 日（星期日）。中国大陆 N1、N2 上午 9:15 开考，N3、N4、N5 下午 15:00 开考；日本上午 9:10、下午 15:10。各级各科考试时间、截止入场、报名时间、出成绩时间和备考计划。",
    level: "JLPT",
  },
  "ni-vs-de": {
    en: "に vs で (ni vs de) — Place, Time & Means Explained | JLPT N5",
    zh: "に和で的区别 — 用法总结、判断方法与自测题",
    desc: "に vs で (ni vs de): where things are vs where actions happen, plus time, transport, causes and に vs へ. Clear rules, examples and a 10-question self-test.",
    descZh: "に和で的区别：存在场所与动作场所、时间点与所需时间、交通工具、原因，以及に和へ。附判断流程和10道自测题。",
    level: "N5",
  },
  "kara-vs-node": {
    en: "から vs ので (kara vs node) — Difference & Usage Explained | JLPT N5",
    zh: "から和ので的区别 — 用法总结、判断方法与自测题",
    desc: "から vs ので (kara vs node): subjective vs objective reasons, politeness, commands vs requests, 〜からです and んです. Clear rules, examples and a self-test.",
    descZh: "から和ので的区别：主观与客观理由、礼貌程度、能否接命令和请求、〜からです、ので与んです。附判断流程和自测题。",
    level: "N5",
  },
  "to-ba-tara-nara": {
    en: "と・ば・たら・なら (to, ba, tara, nara) — Japanese Conditionals | JLPT N4",
    zh: "と・ば・たら・なら的区别 — 四种条件用法总结与自测题",
    desc: "と, ば, たら, なら compared: which take requests, rules vs one-off events, なら for advice, たら for \"when\", plus a decision flow and a self-test.",
    descZh: "と・ば・たら・なら四种条件的区别：能否接请求、规律与一次性、なら给建议、たら表示之后。附判断流程和自测题。",
    level: "N4",
  },
  "you-da-rashii-sou-da-mitai": {
    en: "ようだ vs らしい vs そうだ vs みたいだ (you da, rashii, sou da, mitai)",
    zh: "ようだ・らしい・そうだ・みたいだ 的区别 — 推测与传闻总结与自测题",
    desc: "ようだ, らしい, そうだ and みたいだ all mean \"it seems\". Learn which to use by evidence source, the two そうだ, conjugation rules, plus a JLPT N4 self-test.",
    descZh: "ようだ、らしい、そうだ、みたいだ 怎么区分？按判断根据对比样态与传闻两种そうだ、接续规则和らしい的「典型」用法，附自测题。",
    level: "N4",
  },
  "ageru-kureru-morau": {
    en: "あげる vs くれる vs もらう (ageru, kureru, morau) Explained",
    zh: "あげる・くれる・もらう 的区别 — 授受动词总结与自测题",
    desc: "When to use あげる, くれる or もらう and てあげる / てくれる / てもらう: direction, in-group, に vs から, keigo (くださる, いただく) and a JLPT N4 self-test.",
    descZh: "あげる、くれる、もらう 怎么选？按方向和视角讲清授受动词、てあげる等动作版、もらう用に还是から、敬语版本，附自测题。",
    level: "N4",
  },
  "teiru-vs-tearu": {
    en: "ている vs てある vs ておく (te iru, te aru, te oku) Explained",
    zh: "ている・てある・ておく 的区别 — 自他动词与状态表达总结",
    desc: "ている vs てある vs ておく: ongoing action vs resulting state, transitive/intransitive pairs like 開く/開ける, が vs を, and a JLPT N4 self-test.",
    descZh: "ている、てある、ておく 怎么区分？讲清进行与结果状态、自动词/他动词（開く・開ける）、が和を的用法，附自测题。",
    level: "N4",
  },
  "tame-ni-vs-you-ni": {
    en: "ために vs ように (tame ni vs you ni) — Purpose Explained | JLPT",
    zh: "ために和ように的区别 — 表目的用法总结与自测题",
    desc: "ために vs ように (tame ni vs you ni): when to use each for purpose — volitional vs potential and negative verbs, different subjects, ために for cause, plus a quiz.",
    descZh: "ために和ように表目的有什么区别？意志动词与可能形・ない形、前后主语是否相同、ために表原因，附例句对比和10道自测题。",
    level: "N4",
  },
  "hazu-vs-wake": {
    en: "はずだ vs わけだ (hazu da vs wake da) — Meaning & Negatives | JLPT",
    zh: "はずだ和わけだ的区别 — はずがない・わけがない・わけではない对比与自测题",
    desc: "はずだ vs わけだ (hazu da vs wake da): expectation vs \"no wonder\", plus はずがない, わけがない and わけではない compared, with examples and a self-test.",
    descZh: "はずだ和わけだ的区别：根据依据推测 vs \"难怪/也就是说\"，再对比はずがない・わけがない・わけではない，附例句和10道自测题。",
    level: "N4/N3",
  },
  "aida-ni-vs-uchi-ni": {
    en: "あいだ vs あいだに vs うちに (aida vs uchi ni) — Explained | JLPT",
    zh: "あいだ・あいだに・うちに的区别 — 用法总结与自测题",
    desc: "あいだ vs あいだに vs うちに (aida, aida ni, uchi ni): whole period vs a point in it, \"while it lasts\", ないうちに and ているうちに, with examples and a quiz.",
    descZh: "あいだ・あいだに・うちに的区别：整段期间 vs 期间中的某一点 vs 趁状态未变，含ないうちに・ているうちに，附例句和自测题。",
    level: "N4/N3",
  },
  "japanese-conjunctions": {
    en: "Japanese Conjunctions List by JLPT Level (N5–N1) — dakara, sorede, sokode",
    zh: "日语接续词用法与区别 — N5到N1按级别整理（だから・それで・そこで・すると）",
    desc: "Japanese conjunctions list by JLPT level: dakara vs sorede, sokode, suruto, shikashi vs demo, jitsu wa, kou shite — meanings, example pairs, a summary table and a quiz.",
    descZh: "日语接续词按 N5–N1 级别整理：だから和それで、そこで、すると、しかし和でも的区别，含义、例句、按功能总表和自测题，对应 JLPT 文章の文法。",
    level: "N5–N1",
  },
};
