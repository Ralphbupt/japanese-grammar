const fs = require("fs");
const path = require("path");
const SEO_TITLES = require("../../seo-titles");
const { ROOT, SITE, EXT_STORE_URL, APP_LIVE, SUBSET_PAGES, SITE_PATH } = require("../config");
const { gitLastMod } = require("../text/dates");

function run(site) {
  const {
    today, lessonPages, quizPageIds, levelCounts, totalPoints, totalLessons, grammarListTotal, quizBundles, ckLevels,
  } = site;

  // ─── RSS Feed ───
  const rssItems = lessonPages.map(lesson => {
    const mod = gitLastMod(lesson.filePath) || today;
    const pubDate = new Date(mod + "T00:00:00Z").toUTCString();
    const lessonDescRss = lesson.grammarPoints && lesson.grammarPoints.length > 0
      ? `Learn ${lesson.grammarPoints.slice(0, 4).join(", ")} – Japanese grammar lesson with examples.`
      : `${lesson.title} – Japanese grammar lesson with conjugation rules and examples.`;
    return `    <item>
      <title>${lesson.jaTitle.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</title>
      <link>${SITE}${lesson.id}/</link>
      <description>${lessonDescRss.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</description>
      <pubDate>${pubDate}</pubDate>
      <guid>${SITE}${lesson.id}/</guid>
    </item>`;
  });
  fs.writeFileSync(path.join(ROOT, "dist/feed.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>jpnotes.dev — Japanese Grammar Notes | 日语语法笔记</title>
    <link>${SITE}</link>
    <description>Free structured Japanese grammar notes from N5 to N1. Bilingual with examples and spaced repetition.</description>
    <language>ja</language>
    <atom:link href="${SITE}feed.xml" rel="self" type="application/rss+xml"/>
${rssItems.join("\n")}
  </channel>
</rss>
`, "utf-8");

  const guidePagesLlms = lessonPages.filter(l => l.level === "guides");
  const llmsWords = ["n5", "n4", "n3", "n2", "n1"].filter((v) => quizPageIds.includes(`${v}-words`));
  const llmsVocabList = ["n5", "n4", "n3", "n2", "n1"].filter((v) => quizPageIds.includes(`${v}-vocabulary-list`));
  const llmsKanji = ["n5", "n4", "n3", "n2", "n1"].filter((v) => quizPageIds.includes(`${v}-kanji`));
  const llmsNews = ["n5", "n4", "n3", "n2", "n1"].filter((v) => quizPageIds.includes(`${v}-news`));
  // What a level has, in sentences that can be quoted (owner, 2026-12-26). Every figure is counted from the built bank,
  // the month is the last change of that level's questions: nothing here is typed by hand, so nothing goes stale.
  const month = (dir) => { const d = gitLastMod(dir) || today; return new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }); };
  const cnt = {};
  for (const [l, b] of Object.entries(quizBundles)) {
    const qs = b.practice.questions.filter((q) => !q.pre);   // as the pages count: a question lent to the level below is counted once
    const c = cnt[l] = { all: qs.length, mocks: b.mocks.length, month: month(`questions/${l}`) };
    for (const q of qs) { const g = b.practice.types[q.type].g; c[g] = (c[g] || 0) + 1; }
  }
  const allQ = Object.values(cnt).reduce((n, c) => n + c.all, 0), allCk = Object.values(cnt).reduce((n, c) => n + (c.choukai || 0), 0);
  const levelFacts = Object.entries(cnt).map(([l, c]) => `- JLPT ${l}: ${c.all} free practice questions (${c.moji || 0} vocabulary, ${c.bunpou || 0} grammar, ${c.dokkai || 0} reading${c.choukai ? `, ${c.choukai} listening with audio and transcript` : ""}) and ${c.mocks} timed mock tests with a score estimate. No sign-up. Every question has an explanation in English and Chinese. Last updated: ${c.month}.`).join("\n");
  fs.writeFileSync(path.join(ROOT, "dist/llms.txt"), `# jpnotes.dev — Japanese Grammar Notes / 日语语法笔记

> jpnotes.dev is a JLPT N5–N1 Japanese learning site: ${totalLessons} structured grammar lessons (${grammarListTotal || totalPoints} grammar patterns in the master index), ${guidePagesLlms.length} comparison and exam-prep guides, explained practice questions with audio listening, timed mock tests, spaced-repetition flashcards, and past-exam frequency tables compiled from 2010–2026 JLPT tests. All grammar, practice, listening, reading, mock tests and Anki decks are free with no sign-up; only one upcoming feature (AI speaking practice, in development) will be paid. English pages live at ${SITE}; Chinese equivalents live under ${SITE}zh/ (for example ${SITE}zh/practice/ or ${SITE}zh/n2-listening/).

Key facts:
- Free core site with no sign-up required; study progress (checklists, practice history, saved words) stays in the browser, with optional account sync.
- Grammar lessons: ${totalLessons} lessons — N5 (lessons 0–17), N4 (18–34), N3 (35–58), N2 (59–75), N1 (76–92). Every example sentence has furigana and a recording.
- Practice: ${allQ.toLocaleString("en-US")} exam-style questions, ${allCk} of them listening questions with audio, covering every JLPT item type. All free, no sign-up, each one explained in English and Chinese. Missed questions enter a spaced-repetition review list. Timed mock tests follow the real exam structure and estimate a pass/fail score.
- Ask AI: a side panel on every lesson and after every practice question answers questions about that page; free, nothing to set up.
- Languages: English, Simplified Chinese and Traditional Chinese (繁體中文, for learners preparing for the 日本語能力試驗, also called 日檢) for the interface and all explanations.
- Anki decks (.apkg with audio, and TSV) per level at ${SITE}anki/.

Site: ${SITE} (English), ${SITE}zh/ (中文首页)
Author: jpnotes (${SITE}about/#author)
Contact: hello@jpnotes.dev
License: content CC BY-NC 4.0 (attribution, non-commercial); code MIT

## What each level has

${levelFacts}

## Main pages

- [Home](${SITE}): Site overview, level cards, getting started.
- [All grammar list (${grammarListTotal || totalPoints} patterns)](${SITE}grammar/): Every JLPT N5–N1 grammar point on one page, linking to its lesson.
- [About](${SITE}about/): Who makes the site, content sources, methodology, contact, license details.
- [Discussion board](${SITE}discuss/): Learner Q&A on Japanese grammar, usage and JLPT prep.${EXT_STORE_URL ? `
- [Browser extension](${SITE}extension/): Free Chrome hover dictionary showing JLPT levels, readings and meanings on any Japanese page.` : ""}${APP_LIVE ? `
- [App](${SITE}app/): Free app for Windows, Mac and Android (trial version): lessons, practice, listening, vocabulary and mock tests offline, progress synced with the site.` : ""}

## JLPT levels (lesson groups)

- [N5 overview](${SITE}N5/): Basic sentence patterns, particles, verb groups, て-form, ない-form, た-form, adjectives, conditionals, potential, passive, volitional, conjecture. ${levelCounts.N5} lessons.
- [N4 overview](${SITE}N4/): Causative, passive, giving/receiving, ように, ことにする/なる, わけだ/ものだ. ${levelCounts.N4} lessons.
- [N3 overview](${SITE}N3/): Formal particles, cause/reason, concession, degree/extent, state, negation, compound expressions. ${levelCounts.N3} lessons.
- [N2 overview](${SITE}N2/): Advanced concession, degree/limitation, judgment, contrast, written-formal grammar. ${levelCounts.N2} lessons.${levelCounts.N1 ? `
- [N1 overview](${SITE}N1/): Timing, limits, extremes, classical and written forms, evaluation, emphatic emotion. ${levelCounts.N1} lessons.` : ""}

## Grammar checklists, vocabulary lists and kanji

- [N5 grammar checklist](${SITE}N5_grammar_list/): All ~70 N5 grammar points with progress checkboxes.
- [N4 grammar checklist](${SITE}N4_grammar_list/): All ~79 N4 grammar points (excluding N5 overlap).
- [N3 grammar checklist](${SITE}N3_grammar_list/): All 120+ N3 grammar points.
- [N2 grammar checklist](${SITE}N2_grammar_list/): All ~130 N2 grammar points.${levelCounts.N1 ? `
- [N1 grammar checklist](${SITE}N1_grammar_list/): All ~100 N1 grammar points.` : ""}
${llmsWords.map((v) => `- [JLPT ${v.toUpperCase()} words to study](${SITE}${v}-words/): Every word of the level in the order to learn it, with reading, meaning, a definition in easy Japanese, an example and audio; new words each day and spaced review, free, no sign-up.`).join("\n")}
${llmsVocabList.map((v) => `- [JLPT ${v.toUpperCase()} vocabulary list](${SITE}${v}-vocabulary-list/): High-frequency words from real ${v.toUpperCase()} past tests (2010–2026) with readings, meanings and counts.`).join("\n")}
${llmsKanji.map((v) => `- [JLPT ${v.toUpperCase()} kanji list](${SITE}${v}-kanji/): On/kun readings, meanings, example words and past-test appearances.`).join("\n")}${llmsNews.length ? "\n" + llmsNews.map((v) => `- [JLPT ${v.toUpperCase()} daily Japanese](${SITE}${v}-news/): A new short story from life in Japan every day for ${v.toUpperCase()} learners, with audio, furigana, translation, words, grammar and two questions.`).join("\n") : ""}

## Practice, mock tests and flashcards

- [Practice hub](${SITE}practice/): Every level's practice questions, mock test and flashcards.
- [JLPT listening practice](${SITE}listening/): Free N5 to N1 listening questions with audio, transcripts and explanations.
- [JLPT reading practice](${SITE}reading/): Free N5 to N1 reading passages with translations and explanations.
- [JLPT vocabulary practice](${SITE}vocabulary/): Free N5 to N1 kanji and vocabulary questions with explanations.
- [JLPT mock tests](${SITE}mock-test/): Free timed N5 to N1 mock tests with estimated scores.
- [JLPT grammar audio](${SITE}grammar-audio/): Every N5 to N1 grammar point read aloud: pattern, meaning, two examples with translations.
${Object.entries(quizBundles).map(([l, b]) => { const v = l.toLowerCase(); return `- [JLPT ${l} practice questions](${SITE}${v}-practice/): ${cnt[l].all} free questions by item type, with explanations.${SUBSET_PAGES.filter((p) => p.levels.includes(l)).map((p) => `\n- [JLPT ${l} ${p.id} practice](${SITE}${v}-${p.id}/): ${cnt[l][p.group] || 0} free ${p.id} questions with explanations.`).join("")}${ckLevels.includes(l) ? `\n- [JLPT ${l} listening practice](${SITE}${v}-listening/): ${cnt[l].choukai || 0} free listening questions with audio, transcripts and explanations.` : ""}${b.mocks.length ? `\n- [JLPT ${l} mock test](${SITE}${v}-mock-test/): ${b.mocks.length} free timed tests in the real format, with an estimated score.` : ""}\n- [JLPT ${l} grammar flashcards](${SITE}${v}-cards/): one card per grammar point, spaced repetition.`; }).join("\n")}

## Guides (comparisons and exam prep)

- [Guides hub](${SITE}guides/): All comparison pages and the JLPT exam guide.
${guidePagesLlms.map(l => { const s = SEO_TITLES[l.id] || {}; return `- [${s.en || l.jaTitle}](${SITE}${l.id}/): ${s.desc || ""}`; }).join("\n")}

## English and Chinese pages

Every lesson, checklist, guide and practice page has an English page at \`${SITE}<page>/\` and a Chinese one at \`${SITE}zh/<page>/\` (hreflang en / zh-Hans, zh-Hant). The Chinese pages can also be read in Traditional Chinese (繁體中文, Taiwan wording) at the same address: browsers set to Traditional Chinese get it by themselves, anyone else picks it in the language menu.

## Feeds and metadata

- [RSS feed](${SITE}feed.xml): Lesson update feed.
- [Sitemap](${SITE}sitemap.xml): Full list of indexable URLs.
- [Source code](https://github.com/Ralphbupt/japanese-grammar): Markdown content and build scripts (Node.js + marked + kuroshiro).

## Lesson page structure

Each \`/lessonNN/\` page contains:
- Conjugation rules (接続)
- Meaning and usage notes
- 3+ example sentences with furigana and audio
- Comparisons with similar grammar patterns
- Common mistakes and learner traps
- Practice questions with explanations
`, "utf-8");

  fs.writeFileSync(path.join(ROOT, "dist/manifest.json"), JSON.stringify({
    name: "jpnotes – JLPT N5→N1",
    short_name: "jpnotes",
    start_url: SITE_PATH,
    scope: SITE_PATH,
    display: "standalone",
    background_color: "#fafaf8",
    theme_color: "#1a1a2e",
    id: SITE_PATH,
    description: "JLPT N5–N1 grammar notes, 4,600+ explained practice questions, listening, mock tests and a word list. 日语语法笔记、练习题、听力、模拟题和生词本。",
    categories: ["education"],
    icons: [
      { src: `${SITE_PATH}favicon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${SITE_PATH}favicon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      // Android crops icons to a circle or squircle: a full-bleed copy with the 文 inside the safe zone.
      { src: `${SITE_PATH}icon-maskable-192.png`, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: `${SITE_PATH}icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" }
    ],
    // Long-press / right-click on the installed icon. One manifest for both languages, so the names
    // carry both; LANG_REDIRECT_JS sends a Chinese reader to the /zh/ copy of each page.
    shortcuts: [
      { name: "Today's practice · 今日练习", short_name: "Practice", url: `${SITE_PATH}practice/?utm_source=pwa_shortcut`, icons: [{ src: `${SITE_PATH}favicon-192.png`, sizes: "192x192" }] },
      { name: "Word list · 背单词", short_name: "Words", url: `${SITE_PATH}words/?utm_source=pwa_shortcut`, icons: [{ src: `${SITE_PATH}favicon-192.png`, sizes: "192x192" }] }
    ],
    // The richer install dialog (Chrome / Edge): one wide and one narrow screenshot of the live site.
    screenshots: [
      { src: `${SITE_PATH}screen-wide.png`, sizes: "1280x800", type: "image/png", form_factor: "wide", label: "Pick a JLPT level and start practising" },
      { src: `${SITE_PATH}screen-narrow.png`, sizes: "780x1688", type: "image/png", form_factor: "narrow", label: "A practice question" }
    ]
  }, null, 2), "utf-8");
}

module.exports = { run };
