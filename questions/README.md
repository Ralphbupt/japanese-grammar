# Practice questions

Question files live in `questions/N{level}/`: grammar per lesson, vocabulary and reading in their own files (below). `node build-quiz.js` validates every file (the build runs the same check and stops on errors). Product spec: `docs/quiz-practice-spec.md`.

## Files and types

Field-level format: the header comment in `build-quiz.js`. Reference examples: `N5/lesson05.json` (grammar), `N5/moji-goi.json` (one of each vocabulary type), `N5/dokkai.json` (文章の文法, 短文, 情報検索).

| file | `type` | JLPT item | stem | answer |
|---|---|---|---|---|
| `lessonNN.json` | `bunpou` | 文の文法1 | one `（　）` | `answer` 0–3 |
| | `narabe` | 文の文法2 | `[_] [_] [★] [_]` (★ in any slot) | `order`; the answer is what lands on ★ |
| `joshi.json` | `joshi` | 助詞 (文の文法1's particle items; since 2026-12-04, N5–N2) | one `（　）` | `answer` 0–3; options 1–4 hiragana (は / が / には / への …); ids `n5-js-001`; `refs` optional (only a lesson point that teaches the use); `full`, `tr` as in `bunpou`. Few questions, every use covered: plan in `docs/joshi-plan.md` |
| `moji-goi*.json` | `kanji` | 漢字読み | `<<漢字>>` underlined | readings (kana only) |
| | `hyouki` | 表記 | `<<かな>>` underlined | spellings (kanji or katakana) |
| | `gokeisei` | 語形成 (N2) | one `（　）` next to a word: `（　）社会`, `会議（　）` | prefixes / suffixes / compound parts |
| | `bunmyaku` | 文脈規定 | one `（　）` | words |
| | `iikae` | 言い換え類義 | `<<whole sentence or phrase>>` | whole sentences |
| | `youhou` | 用法 (N4+) | just the word: `<<けしき>>` | four sentences using it; one uses it correctly |
| `dokkai*.json` | `bunshou` | 文章の文法 | passage with `[[1]] [[2]] …`, one question per blank | |
| | `short` / `mid` / `long` / `info` | 内容理解（短文 / 中文 / 長文 (N3)）/ 情報検索 | passage (+ optional `intro` line); each question has `q` | |
| | `tougou` | 統合理解 (N2) | two texts in one passage, headed `A` and `B` on their own lines | |
| | `shuchou` | 主張理解（長文）(N2) | one argumentative text | |
| `choukai-*.json` | `kadai` / `point` / `gaiyou` / `hatsuwa` / `sokuji` / `tougou` | 聴解 | a listening script (format: `docs/quiz-listening-spec.md` §8; checked by `tools/choukai-check.js`) | `answer`; options not shuffled |

Furigana follows the real test: none in vocabulary; N5/N4 grammar and reading have it; N3 grammar and reading have it only on words with kanji above N4 (`BASIC_KANJI` in `build-quiz.js` lists the N5/N4 kanji that go bare); N2/N1 have none in the question (the finished sentence and explanations shown after answering keep it). Never write readings yourself.

Several files of the same kind (`moji-goi-kanji.json`, `dokkai-info.json` …) are fine; ids must be unique per level. Ranges used for N5: `n5-mg-1xx` kanji, `2xx` hyouki, `3xx` bunmyaku, `4xx` iikae; `n5-dk-1xx` bunshou, `2xx` short, `3xx` mid, `4xx` info.

## Kanji after answering (N5/N4)

N5/N4 write words above the level in kana, like the real test, so a learner can't see what the kanji is. Two optional fields are shown only after answering:

- `kj`: the finished sentence written normally with kanji (the build adds furigana). For grammar it's `full` in kanji; for vocabulary, the stem with the right option filled in (`iikae`: the stem; `youhou`: none). Reading passages carry `kj` for the whole text, blanks filled.
- `okj`: 4 entries in option order, each option's kanji spelling or `null` (already kanji, a grammar ending, or a word normally written in kana — ある, こと, ください, とても…).

Standard newspaper spellings; words normally written in kana stay kana.

## Mock tests

`questions/N{level}/mock-N/` holds one test: `moji-goi.json`, `bunpou.json` (grammar, same shape as a lesson file), `dokkai.json` and optionally `choukai-*.json` (listening: N5 kadai 7, point 6, hatsuwa 5, sokuji 6; ids `n5-m1-ck-101…`), with as many questions of each type as the real test:

| | vocabulary | grammar | reading |
|---|---|---|---|
| N5 | kanji 7, hyouki 5, bunmyaku 6, iikae 3 | bunpou 9, narabe 4, bunshou 1×4 | short 2×1, mid 1×2, info 1×1 |
| N4 | kanji 7, hyouki 5, bunmyaku 8, iikae 4, youhou 4 | bunpou 13, narabe 4, bunshou 1×4 | short 3×1, mid 1×3, info 1×2 |
| N3 | kanji 8, hyouki 6, bunmyaku 11, iikae 5, youhou 5 | bunpou 13, narabe 5, bunshou 1×4 | short 4×1, mid 2×3, long 1×4, info 1×2 |
| N2 | kanji 5, hyouki 5, gokeisei 3, bunmyaku 7, iikae 5, youhou 5 | bunpou 12, narabe 5, bunshou 1×4 | short 5×1, mid 4×2, tougou 1×2, shuchou 1×3, info 1×2 |
| N1 | kanji 6, bunmyaku 7, iikae 6, youhou 6 | bunpou 10, narabe 5, bunshou 1×4 | short 4×1, mid 4×2, long 1×3, tougou 1×2, shuchou 1×3, info 1×2 |

(N5/N4 from the JLPT's 2020 revision notice; N3/N2/N1 counted from the 2022–2026 papers, 2026-11-21: N1/N2 lost a 語形成 pair, a 文章の文法 blank and a reading/listening item or two in the 2020s; 中文 is now 4 passages × 2.) Ids `n5-m1-001…` (passages `n5-m1-p1…`). Mock questions are new — never copied from or into the practice bank — and go through the same blind review (`node tools/quiz-blind.js sheet N5/mock-1 moji-goi`). The test's sittings, times and pass marks come from `MOCK` in `build-quiz.js`.

A new set every week per level (since 2026-11-08). Checks per set, in order: `node build-quiz.js` (errors; cue warnings, incl. answers falling in a rhythm — fix with `node tools/quiz-derhythm.js <file>`, never by cycling positions by hand), `node tools/choukai-check.js N…`, a blind solve by a reviewer who hasn't seen the key; then pictures (`tools/choukai-images.py`, look at every set), audio (`tools/choukai-audio.py`), `tools/choukai-audio-check.py` twice (it is nondeterministic), `tools/choukai-pitch.py` and, for what it flags, `tools/choukai-voice-check.py`; `python build-audio.py` for the passages' read-aloud and answer sentences.

## How many

- Each numbered grammar point (`## N.` in the lesson) gets **3 questions**: 2 `bunpou` + 1 `narabe`. A point that is a big reference topic (e.g. particles, conjugation tables) may get up to 5.
- Skip `## N.` sections that are not a testable pattern (pure reference tables, "common mistakes" lists) — or test the mistakes they list, if they make good distractors.
- `refs`: `"lessonNN#K"` where K is the `## K.` number. A question may also cite a second point it contrasts with.

## Vocabulary (文字・語彙)

Like the real section there is no furigana, so write stems **in kana** except the tested word and words the level writes in kanji anyway — N5: none (the real N5 section is all kana apart from the tested word); N4: words written only with N5 kanji (友だち, 来週, 新聞, 右, 休む), while a word with any N4 kanji stays kana (わたし, まち, しゃしん, みち, しごと), as in the real N4 papers. The kana spelling and `kj` / `okj` must agree. The tested word is underlined with `<<…>>`.

- `kanji`: the underlined word uses kanji from the level's list (N5 ≈ 100 kanji: 日 月 火 水 木 金 土 山 川 田 人 子 女 男 目 口 耳 手 足 上 下 中 外 右 左 前 後 午 今 先 生 学 校 年 時 間 分 半 毎 何 週 曜 一〜十 百 千 万 円 大 小 長 高 安 新 古 多 少 白 父 母 友 名 国 語 本 天 気 雨 電 車 道 駅 社 店 食 飲 見 聞 読 書 話 言 行 来 出 入 休 会 買 立 東 西 南 北 花 魚 …). Distractors are the classic confusions: long vs short vowel (こうこう/こうこ), voicing (てんき/でんき), small っ, ゃゅょ, on vs kun reading, the reading of a look-alike word.
- `hyouki`: the underlined word is in hiragana (or a katakana loanword written in hiragana); options are look-alike kanji (外/夕/名/多) or wrong katakana (ホテル/ホテハ/ホラル).
- `bunmyaku`: options are four words of the same part of speech; only one fits the meaning (no grammar trick — that's the 文法 section).
- `iikae`: options are four full sentences; exactly one means the same as the underlined part. Typical: a word and its definition (つとめています → しごとをしています), opposites, おととい/きのう, time words.
- `refs`: optional, `lessonNN#vocab` when the word is in that lesson's 本课单词表.

Vocabulary ranges: N4 word ids `n4-mg-1xx` kanji, `2xx` hyouki, `3xx` bunmyaku, `4xx` iikae, `5xx` youhou (N2 adds `6xx` gokeisei); same pattern at each level. Reading: `nX-dk-1xx` bunshou, `2xx` short, `3xx` mid, `4xx` info, `5xx` long, `6xx` tougou, `7xx` shuchou.

- `youhou`: four sentences, each using the word; exactly one uses it in the right meaning/collocation. The wrong three must be clearly wrong (a word that would fit there instead is a good guide), not just a little odd.
- `gokeisei` (N2): prefixes/suffixes (未・非・不・無・再・〜的・〜化・〜性・〜感・〜済み・〜付き …) and compound parts; only one forms a real word with that meaning.

## Reading (読解) and 文章の文法

- Passages are original, everyday, at the level (N5: a note, a short diary/essay, a message, a timetable/menu/notice). Use furigana-free text — the build adds it.
- Lengths follow the real papers (medians of the 2010–2026 tests, measured 2026-11-21; Japanese characters without spaces): N5 short ~90, mid ~300, bunshou ~200; N4 short ~120, mid ~400, bunshou ~300; N3 short ~200, mid ~400, long ~600, bunshou ~430; N2 short ~220, mid ~600, tougou 2×~280, shuchou ~900, bunshou ~550, info ~650; N1 short ~210, mid ~600, long ~1000, tougou 2×~320, shuchou ~1000, bunshou ~620, info ~650. Our older passages run 10–20% shorter than this — write new ones at these lengths. Grammar and vocabulary at the level; topics adult and varied at N3/N2 (work, society, essays, notices).
- `short`: ~80–150 characters, 1 question. `mid`: ~250–350 characters, 2 questions. `info`: a table (`|` lines) plus a few notes and an `intro` saying who wants what; 1–2 questions that need two conditions combined. `bunshou`: an essay/letter of ~200 characters with 3–4 blanks testing connectors, tense, particles and set phrases in context.
- Each wrong option must be wrong *because of something in the text* (and `wrong[i]` says what). Avoid questions answerable without reading.
- `tr` on the passage: a full translation (zh + en), shown after answering.

## Writing rules

**One right answer, provably.** Every question must have exactly one option that a careful native speaker accepts. For each distractor, ask: "is there any reading of this sentence where this works?" If yes, change the context until it doesn't (add a reply, a time word, a preceding sentence). This is the most common failure — e.g. 「図書館で大きい声で話して（　）」: both 「はいけません」 and 「います」 are grammatical; adding 「静かにしてください。」 before it makes only the prohibition fit.

**Distractors a learner would actually pick.** Use forms that look plausible: a neighbouring grammar point from the same or an earlier lesson, the wrong conjugation of the right word, the wrong particle, a near-synonym. Not nonsense. All four options roughly the same length and shape.

**`narabe` has exactly one valid order.** Check that no other arrangement of the four pieces is also a correct sentence (adverbs and 「〜を」「〜に」 phrases often swap freely — avoid making two such phrases separate pieces). The pieces plus the stem must produce `full`.

**Level.** (Grammar questions.) Grammar and vocabulary at or below the question's level; for N5 only N5 grammar (lessons 00–17) and common N5 words. Write like the real test: N5/N4 put spaces between phrases (分かち書き); N3 and above use none (spaces only around the narabe `[_]` slots), kanji the level would use (N5: basic kanji like 学校・先生・行く・食べる; otherwise kana). Furigana is added by the build — never write readings in the text. Natural, everyday situations; dialogues as `A「…」\nB「…」`.

**Explanations.** The answer view shows the finished sentence and its translation first, then `why`, then `wrong`, then the grammar point's 接続 + example (from the lesson). So `why` never restates the translation or the answer; it says *how to get there*, in labelled lines (`\n` between them; the page keeps the breaks):
- zh `线索：` / en `Clue: ` — the word or structure in the sentence that decides it.
- zh `规则：` / en `Rule: ` — the rule it triggers, in plain words. If a term like 辞书形 / ます形 is unavoidable, give a two-word example with it (「する」「食べる」).
- 排序 only: zh `怎么排：` / en `Order: ` — which pieces must join (fixed patterns first, then what modifies what) and the resulting order, ending with which piece is ★.
- optional zh `容易错：` / en `Trap: ` — the typical mistake, when there is one (always worth it for 排序, which has no `wrong`).
- optional zh `技巧：` / en `Tip: ` — only when this question is a genuinely good example of a reusable trick; not on most questions.
- N3 / N2 / N1 (and N4 where useful): zh `辨析：` / en `Contrast: ` — how the answer differs in meaning or nuance from the distractor a learner is most likely to pick, ideally with a short contrasting pair (「〜はずだ」＝根据推断应该…；「〜わけだ」＝由前面的事实自然得出…).
About 60–120 Chinese characters at N5/N4, up to ~180 at N3 and above (排序 up to ~150 / ~200). No invented rules: if unsure, leave it out. `wrong[i]`: one sentence per distractor saying *why it's wrong here* (meaning / connection / doesn't fit the context) — not just "wrong". For vocabulary, a pair worth learning together can go in `why` (でんき：つける／けす). `tr`: natural translation of `full`. Chinese is simplified, no romaji anywhere. Japanese inside explanations goes in 「」.

Reading and listening `why`: zh `依据：` / en `Evidence: ` — the sentence of the text or the line of the dialogue that settles it, quoted in Japanese in 「」 (for listening, who says it); zh `推理：` / en `Reasoning: ` — how that leads to the answer, especially when the text paraphrases the option or the speaker corrects an earlier statement (「でも」「やっぱり」…). Optional `容易错：` / `Trap: ` for the pattern of trap the item uses. About 60–150 characters.

Vocabulary `why` (文脈規定・言い換え類義・用法・語形成; 漢字読み / 表記 keep their short form): zh `线索：` / en `Clue: ` — what in the sentence decides it; zh `词义：` / en `Meaning: ` — the word's meaning and one or two real collocations (「〜を 引き受ける」); add `辨析：` / `Contrast: ` when the best distractor is a near-synonym. About 50–120 characters.

Example (排序, n5-l07-006):
```
线索：看到「こと」「が」「あります」，先想到句型「〜たことがある」（做过……）。
怎么排：「こと」前面放修饰它的动词「食べた」；「こと＋が＋ある」中间不插别的词。顺序：食べた → こと → が → あります，★ 是「が」。
容易错：把「こと」放到动词前面。修饰语总在名词前面：「食べたこと」，不是「こと食べた」。
```

**ids.** `n5-l05-001`, numbered in file order, never reused or renumbered once published (progress is keyed on them). If you change a published question's answer, bump `rev`.

## Review (before a question ships)

1. Write the questions.
2. **Blind solve**: someone who hasn't seen the answers takes the questions (stem + options only) and answers each, flagging anything ambiguous or unnatural.
3. Any disagreement or flag → fix or drop the question.
4. `node build-quiz.js` passes.
