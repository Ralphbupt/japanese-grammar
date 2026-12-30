const fs = require("fs");
const path = require("path");
const { studyTiers } = require("../../lib/word-list");
const { QUIZ_PUBLIC } = require("../../build-quiz");
const { fixReadings } = require("../../lib/ruby-fixes");
const {
  ROOT, extHint, WORDS_PUBLIC, WORDS_LIVE, WRITING_PUBLIC, SITE, SITE_PATH, AUDIO_BASE,
  SUBSET_PAGES, PAGE_LANGS,
} = require("../config");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { WORD_STATE_JS } = require("../frame/scripts");
const { WORD_COUNT } = require("../home");
const { gitLastMod } = require("../text/dates");
const { pageWords, gaEsc, grammarAudioBody } = require("../learn/audio-page");
const { VL_JS_HASH, WL_JS_HASH } = require("../learn/word-pages");
const { plus } = require("./about");
const { writeQuizDataByLang } = require("./data");
const { TOPICS } = require("../read/life");
const { WR_JS_HASH } = require("../read/writing");
const { gaExam } = require("../text/exam-seen");
const { furiganaText, markWord, wordReading } = require("../text/furigana");
const { QREFS } = require("../text/refs");

async function run(site) {
  const {
    kuro, localizedPageIds, quizBundles, ckLevels, partSrc, quizPageIds, renderQuiz, withAbout, writeArticlePages,
  } = site;

  for (const [level, { practice, mocks }] of Object.entries(quizBundles)) {
    const lv = level.toLowerCase();
    const practiceId = `${lv}-practice`, mockId = `${lv}-mock-test`, cardsId = `${lv}-cards`, listeningId = `${lv}-listening`;
    const hasCk = ckLevels.includes(level);
    const gaId = `${lv}-grammar-audio`, gaFile = path.join(ROOT, "questions", "grammar-audio", `${lv}.json`), hasGa = fs.existsSync(gaFile);
    const vlId = `${lv}-vocabulary-list`, vlFile = path.join(ROOT, "questions", "vocab-list", `${lv}.json`), hasVl = fs.existsSync(vlFile);
    const kjId = `${lv}-kanji`, kjFile = path.join(ROOT, "questions", "kanji", `${lv}.json`), hasKj = fs.existsSync(kjFile);
    const wlId = `${lv}-words`;
    // A language whose track isn't made yet (tools/vocab-audio.py --lang=…) gets no page and no link.
    const vlLangs = hasVl ? Object.keys(JSON.parse(fs.readFileSync(vlFile, "utf-8")).tracks) : [];
    // The pages link to each other (when the other one exists).
    const navLinks = (here, en) => [
      here !== practiceId && `<a href="${SITE_PATH}${practiceId}/">✍ ${en ? "Practice by question type" : "按题型练习"}</a>`,
      here !== listeningId && hasCk && `<a href="${SITE_PATH}${listeningId}/">🎧 ${en ? `${level} listening practice` : `${level} 听力练习`}</a>`,
      ...SUBSET_PAGES.filter((p) => p.levels.includes(level) && here !== `${lv}-${p.id}`).map((p) => `<a href="${SITE_PATH}${lv}-${p.id}/">${p.ic} ${en ? `${level} ${p.en.toLowerCase()} practice` : `${level} ${p.zh}练习`}</a>`),
      here !== mockId && mocks.length && `<a href="${SITE_PATH}${mockId}/">⏱ ${en ? `Timed ${level} mock test` : `${level} 模拟题（计时）`}</a>`,
      here !== cardsId && `<a href="${SITE_PATH}${cardsId}/">🗂 ${en ? "Grammar flashcards" : "语法卡片（在线背）"}</a>`,
      here !== gaId && hasGa && `<a href="${SITE_PATH}${gaId}/">🎧 ${en ? `${level} grammar audio` : `${level} 语法听读`}</a>`,
      here !== vlId && vlLangs.includes(en ? "en" : "zh") && `<a href="${SITE_PATH}${vlId}/">📚 ${en ? `${level} vocabulary list` : `${level} 高频词汇`}</a>`,
      here !== wlId && WORDS_LIVE && `<a href="${SITE_PATH}${wlId}/?tab=list">🔤 ${en ? `All ${level} words` : `${level} 单词表`}</a>`,
      here !== kjId && hasKj && `<a href="${SITE_PATH}${kjId}/">漢 ${en ? `${level} kanji list` : `${level} 汉字表`}</a>`,
    ].filter(Boolean).join(" ");
    // 生词本 dictionary (build-words.js) in its own file, fetched on the first
    // word tap; each page language's bundle carries its own copy's address.
    if (practice.words) { practice.wsrc = writeQuizDataByLang(`${lv}-words.json`, practice.words); delete practice.words; }
    const src = writeQuizDataByLang(`${lv}.json`, practice);
    // question id → its grammar point (first non-vocabulary ref), every level in
    // one small file: /my-grammar/ finds the points a reader keeps missing.
    for (const q of practice.questions) { const r = (q.refs || []).find((x) => !/#vocab$/.test(x)); if (r) QREFS[q.id] = r; }
    // As the app and the home page count: a question lent to the level below (`pre`) belongs to its own level.
    const own = (qs) => qs.filter((q) => !q.pre).length, count = own(practice.questions), num1 = (n) => n.toLocaleString("en-US");
    // The opening line of a practice page says what is there in one sentence that can be quoted: how many, free, no
    // sign-up, explained, when it last changed (owner, 2026-12-26). All counted here; the month = the last change of
    // the level's questions.
    const upd = new Date((gitLastMod(`questions/${level}`) || new Date().toISOString().slice(0, 10)) + "T00:00:00Z");
    const updZh = `${upd.getUTCFullYear()} 年 ${upd.getUTCMonth() + 1} 月更新。`, updEn = `Updated ${upd.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}.`;
    const meta = {
      en: {
        title: `JLPT ${level} Practice Test — ${plus(count)} Free Questions, No Sign-up`,
        desc: `Free JLPT ${level} practice: ${count} exam-style questions — ${ckLevels.includes(level) ? "listening with audio, " : ""}kanji, vocabulary, grammar and reading — with an explanation for every option.`,
        h1: `JLPT ${level} Practice Test`, crumb: `${level} Practice`,
        lead: `Free ${level} practice: ${num1(count)} exam-style questions in every format of the test${hasCk ? ", listening included" : " except listening"}. No sign-up. Every question is explained, and the ones you miss are kept for review. ${updEn}`,
        nav: navLinks(practiceId, true),
      },
      zh: {
        title: `JLPT ${level} 练习题在线做（免费 ${plus(count)} 道）- 题型同真题${ckLevels.includes(level) ? "，含听力" : ""}，免注册`,
        desc: `免费 JLPT ${level} 练习：${count} 道仿真题，覆盖${ckLevels.includes(level) ? "听力（带音频）、" : ""}汉字读音、词汇、语法、句子排序和阅读，即时判分，每个错误选项都有解析，错题本按间隔重复自动复习。`,
        h1: `JLPT ${level} 练习题`, crumb: `${level} 练习`,
        lead: `免费 ${level} 练习，${num1(count)} 道题，${hasCk ? "覆盖" : "除听力外覆盖"}考试的全部题型${hasCk ? "（含听力）" : ""}，不用注册。每题都有解析，答错的会收进错题本。${updZh}`,
        nav: navLinks(practiceId, false),
      },
    };
    for (const lang of PAGE_LANGS) {
      writeLangPage(practiceId, lang, localizePage(renderQuiz(lang, withAbout(meta[lang.code], level, "practice", lang.code === "en", quizBundles[level], langVariant(practiceId, lang).url), langVariant(practiceId, lang), level, `data-src="${src[lang.code]}"`, src[lang.code]), lang, localizedPageIds));
    }
    quizPageIds.push(practiceId);
    console.log(`  Generated dist/${practiceId}/ (${count} questions${QUIZ_PUBLIC ? "" : ", not public"})`);
    // Listening practice: the same app on the listening questions only, a page of
    // its own because "JLPT N5 listening" is what people search for.
    if (hasCk) {
      const ckTypes = Object.fromEntries(Object.entries(practice.types).filter(([, t]) => t.g === "choukai"));
      const ckQs = practice.questions.filter((q) => ckTypes[q.type]);
      const ckIds = new Set(ckQs.map((q) => q.passage).filter(Boolean));
      const ckSrc = writeQuizDataByLang(`${lv}-listening.json`, { ...practice, types: ckTypes, questions: ckQs,
        passages: Object.fromEntries(Object.entries(practice.passages || {}).filter(([id]) => ckIds.has(id))) });
      (partSrc[level] = partSrc[level] || {}).choukai = ckSrc;
      const recs = new Set(ckQs.map((q) => q.passage || q.id)).size;
      const ckMeta = {
        en: {
          title: `JLPT ${level} Listening Practice — ${recs} Free Audio Questions`,
          desc: `Free JLPT ${level} listening practice: ${recs} recordings in every test format, with replayable audio, transcripts with furigana, and every option explained. No sign-up.`,
          h1: `JLPT ${level} Listening Practice`, crumb: `${level} Listening`,
          lead: `Free ${level} listening practice: ${recs} recordings in every test format. No sign-up. Every question has a transcript, a translation and an explanation. ${updEn}`,
          nav: navLinks(listeningId, true),
        },
        zh: {
          title: `JLPT ${level} 听力练习 - ${recs} 段在线听力题，带音频、原文和解析`,
          desc: `免费 JLPT ${level} 听力在线练习：${recs} 段录音，覆盖真考的全部听力题型，可反复播放，答完看带振假名和翻译的原文，每个选项都有解析。`,
          h1: `JLPT ${level} 听力练习`, crumb: `${level} 听力`,
          lead: `免费 ${level} 听力练习，${recs} 段录音，覆盖全部题型，不用注册。每题都有原文、翻译和解析。${updZh}`,
          nav: navLinks(listeningId, false),
        },
      };
      for (const lang of PAGE_LANGS) {
        writeLangPage(listeningId, lang, localizePage(renderQuiz(lang, withAbout(ckMeta[lang.code], level, "listening", lang.code === "en", quizBundles[level], langVariant(listeningId, lang).url), langVariant(listeningId, lang), level, `data-src="${ckSrc[lang.code]}"`, ckSrc[lang.code]), lang, localizedPageIds));
      }
      quizPageIds.push(listeningId);
      console.log(`  Generated dist/${listeningId}/ (${ckQs.length} listening questions)`);
    }
    for (const p of SUBSET_PAGES.filter((x) => x.levels.includes(level))) {
      const pageId = `${lv}-${p.id}`, reading = p.id === "reading";
      const subTypes = Object.fromEntries(Object.entries(practice.types).filter(([, t]) => t.g === p.group));
      const subQs = practice.questions.filter((q) => subTypes[q.type]);
      const pIds = new Set(subQs.map((q) => q.passage).filter(Boolean));
      const subSrc = writeQuizDataByLang(`${pageId}.json`, { ...practice, page: p.id, types: subTypes, questions: subQs,
        passages: Object.fromEntries(Object.entries(practice.passages || {}).filter(([id]) => pIds.has(id))) });
      (partSrc[level] = partSrc[level] || {})[p.group] = subSrc;
      const pageMeta = p.id === "grammar" ? {
        en: { title: `JLPT ${level} Grammar Practice — ${plus(own(subQs))} Free Questions, Explained`,
          desc: `Free JLPT ${level} grammar practice: ${own(subQs)} exam-style questions — fill in the blank, ${level === "N1" ? "" : "particles, "}sentence order (★), text grammar — every option explained. No sign-up.`,
          h1: `JLPT ${level} Grammar Practice`, crumb: `${level} Grammar practice`,
          lead: `Free ${level} grammar practice: ${own(subQs)} questions in every test format. No sign-up. Each is explained and linked to its lesson. ${updEn}`, nav: navLinks(pageId, true) },
        zh: { title: `JLPT ${level} 语法练习 - ${plus(own(subQs))} 道在线语法题，附详细解析`,
          desc: `免费 JLPT ${level} 语法在线练习：${own(subQs)} 道仿真题，覆盖语法选择、${level === "N1" ? "" : "助词填空、"}句子排序（★）和文章语法，每个选项都有解析，并链到对应课文。`,
          h1: `JLPT ${level} 语法练习`, crumb: `${level} 语法练习`,
          lead: `免费 ${level} 语法练习，${own(subQs)} 道题，覆盖全部题型，不用注册。每题都有解析，并链到对应的课文。${updZh}`, nav: navLinks(pageId, false) },
      } : reading ? {
        en: { title: `JLPT ${level} Reading Practice — ${pIds.size} Free Passages, Translated`,
          desc: `Free JLPT ${level} reading practice: ${pIds.size} original passages in every test format, with full translations and every option explained. No sign-up.`,
          h1: `JLPT ${level} Reading Practice`, crumb: `${level} Reading`,
          lead: `Free ${level} reading practice: ${pIds.size} original passages in every test format. No sign-up. Each has a full translation, and every question is explained. ${updEn}`, nav: navLinks(pageId, true) },
        zh: { title: `JLPT ${level} 阅读练习 - ${pIds.size} 篇在线阅读题，带全文翻译和解析`,
          desc: `免费 JLPT ${level} 阅读在线练习：${pIds.size} 篇原创文章，覆盖真考的全部阅读题型，答完看全文翻译，每个选项都有解析。`,
          h1: `JLPT ${level} 阅读练习`, crumb: `${level} 阅读`,
          lead: `免费 ${level} 阅读练习，${pIds.size} 篇原创文章，覆盖全部题型，不用注册。每篇都有全文翻译，每题都有解析。${updZh}`, nav: navLinks(pageId, false) },
      } : {
        en: { title: `JLPT ${level} Vocabulary Practice — ${plus(own(subQs))} Free Kanji & Word Quizzes`,
          desc: `Free JLPT ${level} vocabulary practice: ${own(subQs)} exam-style questions on kanji readings, writing and word use, with every option explained. No sign-up.`,
          h1: `JLPT ${level} Vocabulary Practice`, crumb: `${level} Vocabulary`,
          lead: `Free ${level} vocabulary practice: ${own(subQs)} questions on kanji readings, writing and word choice. No sign-up. Every option is explained. ${updEn}`, nav: navLinks(pageId, true) },
        zh: { title: `JLPT ${level} 词汇练习 - ${plus(own(subQs))} 道文字词汇在线题，附详细解析`,
          desc: `免费 JLPT ${level} 文字词汇在线练习：${own(subQs)} 道仿真题，覆盖汉字读音、汉字写法和词语运用，每个选项都有解析。`,
          h1: `JLPT ${level} 词汇练习`, crumb: `${level} 词汇`,
          lead: `免费 ${level} 词汇练习，${own(subQs)} 道题，包括汉字读音、写法、选词等题型，不用注册。每题都有解析。${updZh}`, nav: navLinks(pageId, false) },
      };
      for (const lang of PAGE_LANGS) {
        writeLangPage(pageId, lang, localizePage(renderQuiz(lang, withAbout(pageMeta[lang.code], level, p.id, lang.code === "en", quizBundles[level], langVariant(pageId, lang).url), langVariant(pageId, lang), level, `data-src="${subSrc[lang.code]}"`, subSrc[lang.code]), lang, localizedPageIds));
      }
      quizPageIds.push(pageId);
      console.log(`  Generated dist/${pageId}/ (${subQs.length} questions)`);
    }
    // Flashcards: the data is written by build-anki.js (it runs after this).
    const cardsMeta = {
      en: {
        title: `JLPT ${level} Grammar Flashcards Online — Spaced Repetition, Free`,
        desc: `Free JLPT ${level} grammar flashcards: meaning, examples with furigana and audio, and Anki-style spaced repetition in your browser. No app or account.`,
        h1: `JLPT ${level} Grammar Flashcards`, crumb: `${level} Flashcards`,
        lead: `One card per grammar point. They come back just before you'd forget them.`,
        nav: navLinks(cardsId, true),
      },
      zh: {
        title: `JLPT ${level} 语法卡片在线背 - 间隔重复，免费`,
        desc: `在线背 JLPT ${level} 全部语法点：含义、带振假名和发音的例句，按 Anki 式间隔重复安排复习，浏览器里直接用，无需下载 App、无需注册。`,
        h1: `JLPT ${level} 语法卡片`, crumb: `${level} 卡片`,
        lead: `每个语法点一张卡，快忘的时候会再出现。`,
        nav: navLinks(cardsId, false),
      },
    };
    for (const lang of PAGE_LANGS) {
      writeLangPage(cardsId, lang, localizePage(renderQuiz(lang, withAbout(cardsMeta[lang.code], level, "cards", lang.code === "en", quizBundles[level], langVariant(cardsId, lang).url), langVariant(cardsId, lang), level, `data-mode="cards" data-src="${SITE_PATH}quiz/${lv}-cards.json"`), lang, localizedPageIds));
    }
    quizPageIds.push(cardsId);
    // Grammar audio: every grammar point of the lessons read aloud — pattern,
    // meaning (in the page's language), two examples — as one mp3 per language on
    // the audio host. Text + timing: questions/grammar-audio/{lv}.json, written by
    // tools/grammar-audio.py from the flashcard data; player: site/grammar-audio.js.
    if (hasGa) {
      const ga = JSON.parse(fs.readFileSync(gaFile, "utf-8")), n = ga.items.length;
      gaExam(ga.items, level);
      // Japanese explanations of each point ({ key: text }, written by Claude
      // subagents 2026-11-24), shown by the 意思：日本語 switch, with furigana.
      const gaJaFile = path.join(ROOT, "questions", "grammar-audio", "src", "ja.json");
      const gaJa = fs.existsSync(gaJaFile) ? JSON.parse(fs.readFileSync(gaJaFile, "utf-8")) : {};
      // A key used by two points (two senses of 〜そうだ) takes "key#2" for the second.
      const gaSeen = {};
      for (const it of ga.items) {
        const n = (gaSeen[it.key] = (gaSeen[it.key] || 0) + 1), text = gaJa[n > 1 ? `${it.key}#${n}` : it.key] || gaJa[it.key];
        if (text) it.meanJa = fixReadings(await furiganaText(kuro, text));   // same corrections as the lessons
      }
      ga.words = await pageWords(gaId, ga.items);
      const gaMeta = {
        en: {
          title: `JLPT ${level} Grammar Audio — All ${n} Patterns with Examples, Free`,
          desc: `Listen to every JLPT ${level} grammar point: pattern, English meaning and two translated examples, read aloud. Play it like a podcast or line by line. Free.`,
          h1: `JLPT ${level} Grammar Audio`, crumb: `${level} Grammar audio`,
          lead: `${n} grammar points, read aloud with examples. Tap any line to start there.`,
          more: `All ${n} grammar points of the ${level} lessons, read aloud: pattern → meaning → example → translation, two examples each, with how it attaches and what it's confused with. Play it all on the way to work, or tap any line to hear just that one.`,
          nav: navLinks(gaId, true),
        },
        zh: {
          title: `JLPT ${level} 语法听读 - ${n} 个语法点带例句朗读，可整体播放`,
          desc: `JLPT ${level} 全部 ${n} 个语法点的朗读：语法、中文意思、两个例句和翻译，像播客一样整体连播，也可以一句一句听、单句循环。免费，无需注册。`,
          h1: `JLPT ${level} 语法听读`, crumb: `${level} 语法听读`,
          lead: `${n} 个语法点，连例句一起朗读。点任意一行，从那里开始听。`,
          more: `${level} 课程里的全部 ${n} 个语法点，按「语法 → 意思 → 例句 → 翻译」朗读，每个语法点两个例句，附接续和易混语法。通勤时整体连播，或者点任意一句只听那一句。`,
          nav: navLinks(gaId, false),
        },
      };
      for (const lang of PAGE_LANGS) {
        const code = lang.code === "zh" ? "zh" : "en", en = code === "en", m = gaMeta[lang.code], v = langVariant(gaId, lang), tr = ga.tracks[code];
        const body = grammarAudioBody(ga, code, gaId);
        const dur = Math.round(tr.duration), iso = `PT${Math.floor(dur / 60)}M${dur % 60}S`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Audio", timeRequired: iso,
            teaches: ga.items.slice(0, 30).map((it) => it.term).join(", "),
            about: { "@type": "Thing", name: "Japanese grammar" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE },
            audio: { "@type": "AudioObject", name: m.h1, contentUrl: /^https?:/.test(AUDIO_BASE) ? `${AUDIO_BASE}/${tr.src}` : `${SITE}${AUDIO_BASE.replace(/^\//, "")}/${tr.src}`, encodingFormat: "audio/mpeg", duration: iso, inLanguage: ["ja", en ? "en" : "zh-Hans"] } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        const nav = `${m.nav} <a href="${SITE_PATH}grammar-audio/">🎧 ${en ? "Grammar audio for every level" : "各级别语法听读"}</a>`;
        writeLangPage(gaId, lang, localizePage(renderQuiz(lang, { ...m, nav, body, schema }, v, level, null), lang, localizedPageIds));
      }
      quizPageIds.push(gaId);
      console.log(`  Generated dist/${gaId}/ (${n} grammar points)`);
    }
    // Vocabulary list: the words the real JLPT tested at this level, most-tested
    // first (questions/vocab-list/{lv}.json from tools/vocab-audio.py: meaning,
    // an original example, timing), read aloud with the grammar-audio player;
    // ＋ puts a word into the reader's word list (jp_quiz_v1.words, synced).
    if (hasVl) {
      const vl = JSON.parse(fs.readFileSync(vlFile, "utf-8")), n = vl.items.length;
      const items = [];
      for (const w of vl.items) {
        const ja = fixReadings(await furiganaText(kuro, w.ex.ja.replace(/\*\*/g, "")));
        const html = markWord(ja, (w.ex.ja.match(/\*\*(.+?)\*\*/) || [])[1] || "");
        items.push({ lesson: `g${w.group}`.replace("+", "p"), term: w.w, r: w.r, n: w.n, mean: w.mean, read: 1, exam: [],
          ex: [{ ja: html, zh: w.ex.zh, en: w.ex.en }] });
      }
      const ga = { items, tracks: vl.tracks };
      ga.words = await pageWords(vlId, items, Object.fromEntries(vl.items.map((w) => [w.w, { r: w.r, zh: w.mean.zh, en: w.mean.en }])));
      const gN = (g) => items.filter((x) => x.lesson === g).length;
      const groupOf = (en) => (it) => it.lesson === "g3p"
        ? { chip: en ? "3+×" : "3 次+", label: en ? "Tested 3+ times" : "真题考过 3 次以上", sub: en ? `${gN("g3p")} words` : `${gN("g3p")} 个词` }
        : it.lesson === "g2" ? { chip: en ? "2×" : "2 次", label: en ? "Tested twice" : "真题考过 2 次", sub: en ? `${gN("g2")} words` : `${gN("g2")} 个词` }
          : { chip: en ? "1×" : "1 次", label: en ? "Tested once" : "真题考过 1 次", sub: en ? `${gN("g1")} words` : `${gN("g1")} 个词` };
      const head = (en) => (it, g, no) => `<p class="ga-hd"><span class="ga-no">${no}</span><span class="ga-ln ga-g" data-l="${g}" lang="ja">${gaEsc(it.term)}</span><span class="vl-r" lang="ja">${gaEsc(it.r)}</span>` +
        `<span class="ga-exam">${en ? `${it.n}× on the test` : `考过 ${it.n} 次`}</span>` +
        `<button type="button" class="vl-add" data-w="${gaEsc(it.term)}" data-r="${gaEsc(it.r)}" data-m="${gaEsc(it.mean[en ? "en" : "zh"])}" aria-pressed="false">${en ? "＋ Word list" : "＋ 生词本"}</button></p>`;
      const vlMeta = {
        en: {
          title: `JLPT ${level} Vocabulary List — ${n} Words from Past Tests, Audio`,
          desc: `The ${n} words asked in real JLPT ${level} vocabulary sections (2010–2026), most-tested first, with reading, meaning, a translated example and audio.`,
          h1: `JLPT ${level} Vocabulary List`, crumb: `${level} Vocabulary list`,
          lead: `All ${n} words the real ${level} tests have asked since 2010, most frequent first.`,
          more: `Every word the ${level} vocabulary section has tested since 2010, ${n} in all, grouped by how often it came up. Each has its reading, meaning and an example sentence, all read aloud. Start with Quick sort: one card per word, the ones you don't know go into your word list. Then play only those, like a podcast, and review them with flashcards.`,
          nav: navLinks(vlId, true),
        },
        zh: {
          title: `JLPT ${level} 高频词汇表 - 历年真题考过的 ${n} 个词，带例句朗读`,
          desc: `JLPT ${level} 文字词汇部分 2010–2026 年真题考过的 ${n} 个词，按考过次数排序：读音、中文意思、例句和翻译，全部可以朗读连播，一键加入生词本背诵。`,
          h1: `JLPT ${level} 高频词汇`, crumb: `${level} 高频词汇`,
          lead: `2010 年以来真题考过的 ${n} 个词，考得多的在前。`,
          more: `2010 年以来 ${level} 文字词汇部分考过的全部 ${n} 个词，按考过的次数分组。每个词有读音、意思和例句，全部朗读。先用「快速筛词」一张卡一张卡过，不认识的自动进生词本；再只连播这些生词，像听播客一样，最后用背单词巩固。`,
          nav: navLinks(vlId, false),
        },
      };
      const vlCss = `<style>.vl-r{color:var(--text-muted);font-size:.95rem}.vl-add{margin-left:auto;font:inherit;font-size:.8rem;padding:.15rem .65rem;border-radius:14px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer;white-space:nowrap}.vl-add[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.vl-wl{font-size:.85rem;margin:.55rem 0 0;color:var(--text-muted)}#vl-pages select{flex:1;min-width:0}#vl-pages [data-pgt]{min-width:2.2rem;font-size:1rem;line-height:1}#vl-sort,#vl-mine{flex:1;white-space:nowrap}.vl-badge{display:inline-block;margin-left:.3rem;padding:0 .45rem;border-radius:10px;background:rgba(0,0,0,.14);font-weight:600}.ga-toc[hidden]{display:none}#vl-q-in,#vl-f,#vl-pages select,#vl-pages button,#vl-sort,#vl-mine{min-height:2.3rem}
.vl-set{margin:.6rem 0 0;border:1px solid var(--border,#ccc);border-radius:9px;padding:.15rem .7rem}.vl-set>summary{cursor:pointer;font-size:.85rem;color:var(--text-muted);padding:.4rem 0;list-style-position:inside}.vl-set[open]{padding-bottom:.6rem}.vl-set .ga-row{flex-wrap:wrap}.vl-lb{font-size:.78rem;color:var(--text-muted);width:2.4rem;flex:0 0 auto}#vl .ga-row{margin-top:.55rem}#vl-sort{background:var(--ui)!important;color:var(--ui-on)!important;border-color:var(--ui)!important;font-weight:600}
#vl-q-in{flex:1;min-width:8rem;font:inherit;font-size:.85rem;padding:.3rem .6rem;border-radius:7px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit}.ga-it.vl-hit{box-shadow:0 0 0 2px var(--ui)}#vl-pnav{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin:1rem 0}#vl-pnav[hidden]{display:none}#vl-pnav button{font:inherit;font-size:.9rem;padding:.45rem .9rem;border-radius:8px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:var(--ui);cursor:pointer}#vl-pnav button:disabled{opacity:.4;cursor:default}#vl-pinfo{font-size:.85rem;color:var(--text-muted)}.ga-lh small{white-space:nowrap}
#vl-msg{font-size:.85rem;background:var(--chip-bg);border-radius:8px;padding:.4rem .6rem;margin:.5rem 0 0}#vl-empty{color:var(--text-muted);text-align:center;padding:2rem 0}
.ga-it.vl-kn{opacity:.6}.ga-it.vl-kn .ga-hd::after{content:"${"✓"}";color:var(--text-muted);font-size:.8rem;order:9}
#ga.vl-hr .vl-r,#ga.vl-hr .ga-ex rt{filter:blur(4px)}#ga.vl-hr .vl-r:hover,#ga.vl-hr .ga-ex:hover rt{filter:none}
html.vl-open{overflow:hidden}#vl-q{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:1rem}#vl-q[hidden]{display:none}
#vl-qbox{background:var(--bg);border-radius:16px;width:100%;max-width:460px;padding:1rem 1.1rem 1.1rem;box-shadow:0 10px 40px rgba(0,0,0,.25)}
.vl-qtop{display:flex;align-items:center;gap:.6rem;font-size:.85rem;color:var(--text-muted)}.vl-qtop button{font:inherit;border:0;background:none;color:inherit;font-size:1.2rem;cursor:pointer}#vl-qp{margin-right:auto}#vl-qsay{display:none}.vl-flip:not(.vl-done) #vl-qsay{display:inline}
#vl-qcard{display:block;width:100%;min-height:15rem;margin:.6rem 0 .8rem;border:1px solid var(--border,#ddd);border-radius:12px;background:var(--surface-2,transparent);color:inherit;font:inherit;cursor:pointer;padding:1.2rem 1rem;text-align:center}
#vl-qcard{font-weight:400}#vl-qb b.cl{color:var(--accent);font-weight:700}#vl-qw{font-size:2.2rem;font-weight:700;margin:.6rem 0}.vl-done #vl-qw{font-size:1.3rem}#vl-qb{display:none;text-align:left}.vl-flip #vl-qb{display:block}.vl-flip .vl-qhint{display:none}
.vl-qhint{color:var(--text-muted);font-size:.85rem;margin-top:2.5rem}.vl-qr{text-align:center;font-size:1.15rem;margin:.2rem 0}.vl-qm{text-align:center;margin:.3rem 0 .6rem}
.vl-qbtn{display:flex;gap:.6rem}.vl-qbtn button{flex:1;font:inherit;font-size:1rem;padding:.7rem;border-radius:10px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit;cursor:pointer}
#vl-qno{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.vl-done .vl-qbtn{display:none}#vl-qundo{flex:0 0 auto}.vl-qkeys{font-size:.75rem;color:var(--text-muted);text-align:center;margin:.6rem 0 0}</style>`;
      for (const lang of PAGE_LANGS) {
        const code = lang.code === "zh" ? "zh" : "en", en = code === "en", m = vlMeta[lang.code], v = langVariant(vlId, lang), tr = ga.tracks[code];
        if (!tr) continue;
        const t2 = (z, e) => (en ? e : z);
        const ctlExtra = `<div id="vl" data-lv="${lv}" data-en="${en ? 1 : 0}"><div class="ga-row"><button type="button" id="vl-sort">${t2("⚡ 快速筛词", "⚡ Quick sort")} <small class="vl-badge" title="${t2("还没筛过的词", "Words not sorted yet")}"><span id="vl-todo">${n}</span></small></button>` +
          `<button type="button" id="vl-mine" aria-pressed="false">${t2("只听我的生词", "Only my words")}</button></div>` +
          `<div class="ga-row"><input id="vl-q-in" type="search" placeholder="${t2("搜索词、读音、意思", "Search words")}" aria-label="${t2("搜索", "Search")}">` +
          `<select id="vl-f" aria-label="${t2("筛选", "Filter")}"><option value="all">${t2("全部词", "All words")}</option><option value="todo">${t2("没筛过的", "Not sorted yet")}</option><option value="in">${t2("生词本里的", "In my word list")}</option><option value="n2">${t2("考过 2 次以上", "Tested 2+ times")}</option></select></div>` +
          `<div class="ga-row" id="vl-pages"><button type="button" data-pgt="-1" aria-label="${t2("上一页", "Previous page")}">‹</button><select id="vl-pg" aria-label="${t2("分页", "Page")}">${Array.from({ length: Math.ceil(n / 50) }, (_, k) => `<option value="${k}">${k * 50 + 1}–${Math.min(n, k * 50 + 50)}</option>`).join("")}</select><button type="button" data-pgt="1" aria-label="${t2("下一页", "Next page")}">›</button>` +
          `<button type="button" id="vl-seg">${t2("▶ 播放本页", "▶ Play this page")}</button></div>` +
          `<p id="vl-msg" hidden></p><p class="vl-wl">${t2("生词本里：", "In your word list: ")}<b id="vl-n">0</b> · <a id="vl-go" href="${SITE_PATH}words/">${t2("查看生词本 →", "Open my word list →")}</a><a id="vl-st" href="${SITE_PATH}${WORDS_LIVE ? wlId : practiceId}/" hidden>${t2("去背单词 →", "Study them →")}</a></p></div>`;
        const settings = ({ modes, trs, hide }) => `<details class="vl-set" id="vl-set"><summary>${t2("⚙ 朗读与显示", "⚙ Playback & display")}</summary>` +
          `<div class="ga-row"><span class="vl-lb">${t2("播放", "Play")}</span>${modes}</div>` +
          `<div class="ga-row"><span class="vl-lb">${t2("朗读", "Read")}</span><button type="button" id="ga-ms" aria-pressed="true">${t2("意思", "Meanings")}</button>${trs.replace(/>[^<]*<\/button>$/, `>${t2("例句翻译", "Translations")}</button>`)}${ga.tracks.ja ? `<button type="button" id="vl-jam" aria-pressed="false" title="${t2("意思换成日语解释，朗读也换成全日语（不念翻译）", "Meanings in Japanese, and an all-Japanese track (no translations)")}">${t2("日语释义", "Japanese definitions")}</button>` : ""}</div>` +
          `<div class="ga-row"><span class="vl-lb">${t2("自测", "Test")}</span>${hide}<button type="button" id="vl-hr" aria-pressed="false">${t2("遮住读音", "Hide readings")}</button></div></details>`;
        const dialog = `<p id="vl-pnav" hidden><button type="button" data-pgo="-1">${t2("← 上一页", "← Previous page")}</button><span id="vl-pinfo"></span><button type="button" data-pgo="1">${t2("下一页 →", "Next page →")}</button></p>
<p id="vl-empty" hidden>${t2("没有符合筛选的词。", "No words match this filter.")}</p>
<div id="vl-q" hidden role="dialog" aria-modal="true" aria-label="${t2("快速筛词", "Quick sort")}"><div id="vl-qbox"><div class="vl-qtop"><span id="vl-qp"></span><button type="button" id="vl-qsay" aria-label="${t2("再听一遍", "Play again")}">🔊</button><button type="button" id="vl-qx" aria-label="${t2("关闭", "Close")}">✕</button></div>
<button type="button" id="vl-qcard"><div id="vl-qw" lang="ja"></div><div class="vl-qhint">${t2("先想想读音和意思，点一下看答案", "Think of the reading and meaning, then tap to check")}</div><div id="vl-qb"></div></button>
<div class="vl-qbtn"><button type="button" id="vl-qundo" aria-label="${t2("撤销", "Undo")}">↶</button><button type="button" id="vl-qno">${t2("不认识 → 生词本", "Don’t know → list")}</button><button type="button" id="vl-qyes">${t2("认识", "Know it")}</button></div>
<p class="vl-qkeys">${t2("键盘：空格翻面 · ← 不认识 · → 认识 · Backspace 撤销", "Keys: space flips · ← don’t know · → know · Backspace undo")}</p></div></div>
${ga.tracks.ja ? `<script type="application/json" id="vl-ja">${JSON.stringify({ src: `${AUDIO_BASE}/${ga.tracks.ja.src}`, dur: ga.tracks.ja.duration, lines: ga.tracks.ja.lines.map((x) => [x[1], x[2], x[0]]), mean: items.map((it) => it.mean.ja || "") }).replace(/</g, "\\u003c")}</script>` : ""}
<script src="${SITE_PATH}vocab-list.js?v=${VL_JS_HASH}" defer></script>`;
        const body = vlCss +
          grammarAudioBody(ga, code, vlId, { group: groupOf(en), itemHead: head(en), tocLabel: en ? "Tested:" : "考过：", groupMode: en ? "This group" : "本组连播", ctlExtra, settings,
            itemAttr: (it) => ` data-w="${gaEsc(it.term)}" data-n="${it.n}"`,
            note: en ? "Tap any line to start there. Space plays / pauses, ← → previous / next line. Start with “Quick sort”: one card per word — the ones you don’t know go into your word list, the ones you know drop out — then turn on “Only my words” and the player skips everything else. “Hide meanings” / “Hide readings” blur them for self-testing. The words come from the vocabulary sections of the 2010–2026 JLPT papers; meanings and example sentences are ours. Voices: Gemini TTS." : "点任意一行从那里开始听。空格键播放 / 暂停，← → 上一句 / 下一句。建议先用「快速筛词」：一张卡一个词，不认识的进生词本，认识的不再出现；再打开「只听我的生词」，播放器会跳过其他词。「遮住意思」「遮住读音」可以自测。词表取自 2010–2026 年 JLPT 真题的文字词汇部分；释义和例句是本站编写的。朗读：Gemini TTS。",
            extra: dialog });
        const dur = Math.round(tr.duration), iso = `PT${Math.floor(dur / 60)}M${dur % 60}S`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Vocabulary list", timeRequired: iso,
            teaches: items.slice(0, 30).map((it) => it.term).join(", "),
            about: { "@type": "Thing", name: "Japanese vocabulary" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        writeLangPage(vlId, lang, localizePage(renderQuiz(lang, { ...m, body, schema }, v, level, null), lang, localizedPageIds));
      }
      if (PAGE_LANGS.every((l) => ga.tracks[l.code === "zh" ? "zh" : "en"])) quizPageIds.push(vlId);   // sitemap once every language has its page
      console.log(`  Generated dist/${vlId}/ (${n} words)`);
    }
    // Kanji list (questions/kanji/{lv}.json: the usual JLPT list for the level —
    // there is no official one since 2010 — with readings, meanings and example
    // words written for this site), each kanji marked with the past-test words
    // (questions/vocab-list/src, this level and below) it appeared in.
    if (hasKj) {
      const KJ = JSON.parse(fs.readFileSync(kjFile, "utf-8"));
      const ORDER5 = ["n5", "n4", "n3", "n2", "n1"], upTo = ORDER5.slice(0, ORDER5.indexOf(lv) + 1);
      const examWords = upTo.flatMap((l) => { const f = path.join(ROOT, "questions", "vocab-list", "src", `${l}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")).map((w) => ({ ...w, lv: l.toUpperCase() })) : []; });
      const kjEsc = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const rb = (w, r) => `<ruby>${kjEsc(w)}<rp>(</rp><rt>${kjEsc(r)}</rt><rp>)</rp></ruby>`;
      const rows = KJ.map((k) => { const by = new Map(); for (const w of examWords) if (w.w.includes(k.k)) by.set(w.w, { w: w.w, n: (by.get(w.w)?.n || 0) + (w.n || 1) });   // a word two levels asked is one word
        const ex = [...by.values()].sort((a, b) => b.n - a.n); return { ...k, ex, exN: ex.reduce((t, w) => t + (w.n || 1), 0) }; });
      const n = rows.length, tested = rows.filter((r) => r.ex.length).length, lower = !/^N[45]$/.test(level), long = n > 200;   // lower: N3 and up, the lists only add what the easier ones lack
      const meta = {
        en: { title: `JLPT ${level} Kanji List — All ${n} Kanji with Readings & Meanings`,
          desc: `The ${n} JLPT ${level} kanji with on'yomi, kun'yomi, meaning and example words, plus which ones real ${level} tests used (2010–2026). Free, printable.`,
          h1: `JLPT ${level} Kanji List`, crumb: `${level} Kanji`,
          lead: `${n} kanji. The ${tested} that real tests have used are marked — learn those first.`,
          more: `${level === "N1" ? `The ${n} kanji of N1 words and tests that the N5 to N2 lists do not have` : lower ? `The ${n} kanji usually listed for ${level} that are not in the lists below it` : `All ${n} kanji usually listed for ${level}`}, each with its readings, meaning and ${level === "N1" ? "up to three" : "three everyday"} example words. ${tested} of them appear in words the real tests have asked since 2010 — marked with the words and how often. Learn those first.`,
          nav: navLinks(kjId, true) },
        zh: { title: `JLPT ${level} 汉字表 - 全部 ${n} 个汉字：音读训读、意思和例词`,
          desc: `JLPT ${level} 的 ${n} 个汉字：音读、训读、中文意思和三个常用例词，并标出哪些字出现在 2010–2026 年 ${level} 真题的词汇里。免费，可打印。`,
          h1: `JLPT ${level} 汉字表`, crumb: `${level} 汉字表`,
          lead: `共 ${n} 个字，其中 ${tested} 个真题考过，已经标出来，先背这些。`,
          more: `${level === "N1" ? `N1 单词和真题里用到、N5～N2 汉字表里没有的 ${n} 个字，每个字有读音、意思和例词` : lower ? `通行 ${level} 汉字表里的 ${n} 个字（N5、N4 表里已有的不重复），每个字有读音、意思和三个常用例词` : `通行 ${level} 汉字表里的全部 ${n} 个字，每个字有读音、意思和三个常用例词`}。其中 ${tested} 个字出现在 2010 年以来真题考过的词里，标出了是哪些词、考过几次，建议先背这些。`,
          nav: navLinks(kjId, false) },
      };
      const kjCss = `<style>.kj-tools{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0}.kj-tools button{font:inherit;font-size:.85rem;padding:.3rem .8rem;border-radius:14px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer}.kj-tools button[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.kj-t td,.kj-t th{vertical-align:top}.kj-k{font-size:2.1rem;line-height:1.1;font-family:"Hiragino Mincho ProN","Yu Mincho",YuMincho,serif;text-align:center;white-space:nowrap}.kj-k a{color:inherit;text-decoration:none}.kj-rd{white-space:nowrap}.kj-rd span{display:block}.kj-on{color:var(--text-strong)}.kj-kun{color:var(--text-muted)}
.kj-w{margin:0;padding:0;list-style:none}.kj-w li{margin:.1rem 0}.kj-w small{color:var(--text-muted)}.kj-x{font-size:.82rem;color:var(--text-muted);margin:.35rem 0 0}.kj-x b{color:var(--text-strong);font-weight:600}.kj-t th:nth-child(1){width:4.6rem}.kj-b{display:flex;flex-direction:column;gap:.25rem;margin-top:.35rem;font-family:var(--font-sans,system-ui)}.kj-b button{font:inherit;font-size:.7rem;line-height:1.2;padding:.15rem .3rem;border-radius:10px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer;white-space:nowrap}.kj-b button[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}@media (pointer:coarse){.kj-b button{position:relative}.kj-b button::after{content:"";position:absolute;inset:-2px -4px}.kj-b .kj-got::after{top:-10px}.kj-b .kj-add::after{bottom:-12px}}.kj-sum{font-size:.82rem;color:var(--text-muted);align-self:center}.kj-sum b{color:var(--text-strong)}.kj-idx a.kj-kn{opacity:.35}tr.kj-done .kj-k>a{opacity:.45}.kj-t th:nth-child(2){width:8.5rem}.kj-t th:nth-child(3){width:9rem}.kj-w li{white-space:nowrap}
#kj.kj-hr rt,#kj.kj-hr .kj-rd{filter:blur(4px)}#kj.kj-hm .kj-m,#kj.kj-hm .kj-w small{filter:blur(4px)}#kj.kj-only tr.kj-nt{display:none}
.kj-idx{display:flex;flex-wrap:wrap;gap:.25rem;margin:.6rem 0 1rem}.kj-idx a{display:inline-flex;align-items:center;justify-content:center;width:2.1rem;height:2.1rem;border-radius:6px;border:1px solid var(--border,#ccc);color:inherit;text-decoration:none;font-size:1.15rem;font-family:"Hiragino Mincho ProN","Yu Mincho",YuMincho,serif}.kj-idx a:hover{background:var(--ui-soft)}.kj-idx a.kj-cur{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.kj-pg{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem;margin:.6rem 0}.kj-pg[hidden]{display:none}.kj-pg button{font:inherit;font-size:.85rem;min-width:2.2rem;padding:.25rem .55rem;border-radius:7px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer}.kj-pg button[aria-current=page]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.kj-pg button:disabled{opacity:.4;cursor:default}.kj-pg span{font-size:.82rem;color:var(--text-muted);margin-left:.3rem}
.kj-idx{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(min(20rem,100%),1fr));gap:.25rem .8rem}.kj-ir{display:flex;gap:.25rem;align-items:center;padding:.15rem .25rem;border-radius:8px;cursor:pointer}.kj-ir.kj-irc{background:var(--ui-soft)}.kj-ir a{flex:1 1 0;min-width:0;max-width:1.9rem;width:auto;height:1.9rem;font-size:1.05rem}.kj-ir .kj-in{width:1.6rem;flex:0 0 auto;text-align:right;font-size:.75rem;color:var(--text-muted);margin-right:.2rem}.kj-ir.kj-irc .kj-in{color:var(--ui);font-weight:700}#kj-find{font:inherit;font-size:.85rem;width:7.5rem;padding:.3rem .6rem;border-radius:14px;border:1px solid var(--border,#ccc);background:transparent;color:inherit}#kj.kj-paged tr.kj-off{display:none}tr.kj-hit td{background:var(--ui-soft)}.kj-long{max-height:21rem;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--border,#ccc);border-radius:10px;padding:.4rem}
/* Phones: the four columns stand under each other beside the kanji; as a table, meaning and words were off the screen. */
@media screen and (max-width:640px){.kj-t{display:block;border:0}.kj-t thead{display:none}.kj-t tbody{display:block}.kj-t tr{display:grid;grid-template-columns:5.4rem minmax(0,1fr);column-gap:.8rem;padding:.8rem .2rem;border-top:1px solid var(--border,#ccc)}.kj-t td{border:0!important;padding:0;background:none}.kj-t tr td:first-child{grid-row:1/span 4;grid-column:1}.kj-t tr td:not(:first-child){grid-column:2}.kj-rd{white-space:normal}.kj-m{margin:.15rem 0 .35rem;font-weight:600}tr.kj-hit{background:var(--ui-soft)}}
@media print{.kj-b,.kj-tools,.kj-idx,.kj-pg,.quiz-nav,#m-bar,.sidebar{display:none!important}.kj-t{font-size:10pt}#kj.kj-paged tr.kj-off{display:table-row!important}}</style>`;
      for (const lang of PAGE_LANGS) {
        const en = lang.code !== "zh", m = meta[lang.code], v = langVariant(kjId, lang), t2 = (z, e) => (en ? e : z);
        const tr = rows.map((r, i) => `<tr id="k-${r.k}"${r.ex.length ? "" : ' class="kj-nt"'}><td class="kj-k"><a href="#k-${r.k}" lang="ja">${r.k}</a><span class="kj-b"><button type="button" class="kj-got" data-k="${r.k}" aria-pressed="false">${t2("已掌握", "Got it")}</button><button type="button" class="kj-add" data-k="${r.k}" data-r="${kjEsc([...r.on, ...r.kun.map((x) => x.replace(/\./g, ""))].join("・"))}" data-m="${kjEsc(en ? r.en : r.zh)}" aria-pressed="false">${t2("＋生词本", "＋ Word list")}</button></span></td>` +
          `<td class="kj-rd" lang="ja">${r.on.length ? `<span class="kj-on">${r.on.map(kjEsc).join("・")}</span>` : ""}${r.kun.length ? `<span class="kj-kun">${r.kun.map(kjEsc).join("・")}</span>` : ""}</td>` +
          `<td class="kj-m">${kjEsc(en ? r.en : r.zh)}</td>` +
          `<td><ul class="kj-w">${r.words.map((w) => `<li><span lang="ja">${rb(w.w, w.r)}</span> <small>${kjEsc(en ? w.en : w.zh)}</small></li>`).join("")}</ul>` +
          (r.ex.length ? `<p class="kj-x">${t2("真题：", "On the test: ")}${r.ex.slice(0, 4).map((w) => `<span lang="ja">${kjEsc(w.w)}</span>${w.n > 1 ? `<b>×${w.n}</b>` : ""}`).join("、")}${r.ex.length > 4 ? t2(` 等 ${r.ex.length} 个词`, ` and ${r.ex.length - 4} more`) : ""}</p>` : "") + `</td></tr>`).join("\n");
        const body = kjCss + `<div class="kj-tools" id="kj-tools"><button type="button" data-kj="kj-only" aria-pressed="false">${t2(`只看真题出现过的（${tested}）`, `Only kanji seen on the test (${tested})`)}</button><button type="button" id="kj-hk" aria-pressed="false">${t2("隐藏已掌握的", "Hide the ones I know")}</button><span id="kj-sum" class="kj-sum"></span><button type="button" data-kj="kj-hr" aria-pressed="false">${t2("遮住读音", "Hide readings")}</button><button type="button" data-kj="kj-hm" aria-pressed="false">${t2("遮住意思", "Hide meanings")}</button><button type="button" onclick="print()">${t2("打印", "Print")}</button><input id="kj-find" type="search" maxlength="1" lang="ja" placeholder="${t2("查一个字", "Find a kanji")}" aria-label="${t2("查一个字", "Find a kanji")}"></div>
<div id="kj"><nav class="kj-idx${long ? " kj-long" : ""}" aria-label="${t2("汉字索引", "Kanji index")}">${rows.map((r) => `<a href="#k-${r.k}" lang="ja" title="${kjEsc(en ? r.en : r.zh)}">${r.k}</a>`).join("")}</nav>
<div class="kj-pg" hidden></div><div class="table-scroll"><table class="kj-t"><thead><tr><th>${t2("汉字", "Kanji")}</th><th>${t2("音读 / 训读", "On / kun")}</th><th>${t2("意思", "Meaning")}</th><th>${t2("例词", "Example words")}</th></tr></thead><tbody>
${tr}
</tbody></table></div><div class="kj-pg" hidden></div></div>
<script>(function(){
var b=document.getElementById('kj-tools'),k=document.getElementById('kj'),PER=10,page=0,EN=${en ? 1 : 0};
var rows=[].slice.call(k.querySelectorAll('tbody tr')),pgs=[].slice.call(k.querySelectorAll('.kj-pg'));
var HK=false;try{HK=localStorage.getItem('jp_kj_hk')==='1';}catch(x){}
function vis(){return rows.filter(function(r){return !(k.classList.contains('kj-only')&&r.classList.contains('kj-nt'))&&!(HK&&r.classList.contains('kj-done'));});}
// 已掌握: jp_grammar_checks 'k:<kanji>' (±ms, synced like the grammar points); ＋生词本: progress words (背单词).
${WORD_STATE_JS}var GK='jp_grammar_checks',QK=jpRecord.KEY;
function lj(key){try{return JSON.parse(localStorage.getItem(key))||null;}catch(x){return null;}}
function paint(){var c=lj(GK)||{},q=lj(QK)||{},w=(q&&q.words)||{},done=0;
rows.forEach(function(r){var ch=r.id.slice(2),on=(c['k:'+ch]||0)>0,inw=jpWords.inList(w[ch]);if(on)done++;r.classList.toggle('kj-done',on);
var g=r.querySelector('.kj-got'),a=r.querySelector('.kj-add');g.setAttribute('aria-pressed',on);g.textContent=on?(EN?'✓ Got it':'✓ 已掌握'):(EN?'Got it':'已掌握');a.setAttribute('aria-pressed',!!inw);a.textContent=inw?(EN?'✓ In list':'✓ 生词本'):(EN?'＋ Word list':'＋生词本');
var ia=k.querySelector('.kj-idx a[href="#k-'+ch+'"]');if(ia)ia.classList.toggle('kj-kn',on);});
document.getElementById('kj-sum').innerHTML=(EN?'Got ':'已掌握 ')+'<b>'+done+'</b> / '+rows.length;document.getElementById('kj-hk').setAttribute('aria-pressed',HK);}
k.addEventListener('click',function(e){var g=e.target.closest('.kj-got'),a=e.target.closest('.kj-add');if(!g&&!a)return;e.stopPropagation();var ch=(g||a).getAttribute('data-k'),n=Date.now();
if(g){var c=lj(GK)||{},on=(c['k:'+ch]||0)>0;c['k:'+ch]=on?-n:n;try{localStorage.setItem(GK,JSON.stringify(c));}catch(x){}if(window.jpSync)window.jpSync.changed();try{if(window.gaEvent)window.gaEvent(on?'kanji_unmastered':'kanji_mastered',{k:ch,level:'${level}'})}catch(x){}}
else{var q=jpRecord.read();var inw=jpWords.inList(q.words[ch]);
if(inw)jpWords.unsave(q.words,ch);else jpWords.save(q.words,ch,{r:a.getAttribute('data-r'),m:a.getAttribute('data-m')});jpRecord.save(q);try{dispatchEvent(new Event('jp-words'));if(window.gaEvent)window.gaEvent(inw?'word_remove':'word_add',{via:'kanji_list',level:'${level}'})}catch(x){}}
paint();if(HK){draw();}},true);
document.getElementById('kj-hk').addEventListener('click',function(){HK=!HK;try{localStorage.setItem('jp_kj_hk',HK?'1':'0');}catch(x){}page=0;paint();draw();});
window.addEventListener('storage',function(e){if(e.key===GK||e.key===QK){paint();draw();}});
// Pages over the rows the filter shows; every row stays in the HTML (search engines, print).
function draw(){var v=vis(),n=Math.ceil(v.length/PER)||1;if(page>=n)page=n-1;
rows.forEach(function(r){r.classList.add('kj-off');});v.slice(page*PER,page*PER+PER).forEach(function(r){r.classList.remove('kj-off');});
var h='<button type="button" data-p="'+(page-1)+'"'+(page?'':' disabled')+' aria-label="'+(EN?'Previous page':'上一页')+'">‹</button>';
h+='<span>'+(EN?'Page ':'第 ')+(page+1)+(EN?' of '+n:' / '+n+' 页')+'</span>';
h+='<button type="button" data-p="'+(page+1)+'"'+(page<n-1?'':' disabled')+' aria-label="'+(EN?'Next page':'下一页')+'">›</button><span>'+(page*PER+1)+'–'+Math.min(v.length,page*PER+PER)+' / '+v.length+'</span>';
pgs.forEach(function(p){p.innerHTML=h;p.hidden=n<2;});k.classList.add('kj-paged');
// The index: one row per page (PER = kanji that fit on a row), this page's row tinted.
var idx=k.querySelector('.kj-idx'),all=[].slice.call(idx.querySelectorAll('a'));all.forEach(function(a){idx.appendChild(a);});
[].forEach.call(idx.querySelectorAll('.kj-ir'),function(x){x.remove();});
var shown=all.filter(function(a){return v.indexOf(document.getElementById(a.getAttribute('href').slice(1)))>=0;});
all.forEach(function(a){a.hidden=shown.indexOf(a)<0;});
for(var j=0;j<n;j++){var row=document.createElement('div');row.className='kj-ir'+(j===page?' kj-irc':'');row.setAttribute('data-p',j);row.innerHTML='<span class="kj-in">'+(j+1)+'</span>';shown.slice(j*PER,j*PER+PER).forEach(function(a){row.appendChild(a);});idx.appendChild(row);}
// A long index scrolls in its own box: keep this page's row in sight.
var cr=idx.querySelector('.kj-irc');if(cr&&idx.classList.contains('kj-long')){var y=cr.getBoundingClientRect().top-idx.getBoundingClientRect().top;if(y<0||y>idx.clientHeight-cr.offsetHeight)idx.scrollTop+=y-idx.clientHeight/2;}}
function go(ch,scroll){var r=document.getElementById('k-'+ch);if(!r)return;var v=vis(),i=v.indexOf(r);if(i<0){k.classList.remove('kj-only');var o=b.querySelector('[data-kj=kj-only]');if(o)o.setAttribute('aria-pressed','false');v=vis();i=v.indexOf(r);}
page=Math.floor(i/PER);draw();rows.forEach(function(x){x.classList.remove('kj-hit');});r.classList.add('kj-hit');
[].forEach.call(k.querySelectorAll('.kj-idx a'),function(a){a.classList.toggle('kj-cur',a.getAttribute('href')==='#k-'+ch);});if(scroll)r.scrollIntoView({block:'center'});}
k.addEventListener('click',function(e){var p=e.target.closest('.kj-pg [data-p]')||(!e.target.closest('a')&&e.target.closest('.kj-ir'));if(p){page=+p.getAttribute('data-p');draw();var t=k.querySelector('.kj-pg');if(t&&e.target.closest('.kj-pg')!==t)t.scrollIntoView({block:'start'});return;}
var a=e.target.closest('.kj-idx a');if(a){e.preventDefault();var ch=a.getAttribute('href').slice(3);history.replaceState(null,'','#k-'+ch);go(ch,true);try{if(window.gaEvent)window.gaEvent('kanji_tool',{t:'index'})}catch(x){}}});
b.addEventListener('click',function(e){var t=e.target.closest('[data-kj]');if(!t)return;var on=t.getAttribute('aria-pressed')!=='true';t.setAttribute('aria-pressed',on);k.classList.toggle(t.getAttribute('data-kj'),on);if(t.getAttribute('data-kj')==='kj-only'){page=0;draw();}try{if(window.gaEvent)window.gaEvent('kanji_tool',{t:t.getAttribute('data-kj'),on:on})}catch(x){}});
function fit(){PER=10;}
paint();fit();var lw=window.innerWidth;window.addEventListener('resize',function(){if(Math.abs(window.innerWidth-lw)<40)return;lw=window.innerWidth;var first=vis()[page*PER];fit();if(first){var i=vis().indexOf(first);page=Math.floor(i/PER);}draw();});
var f=document.getElementById('kj-find');f.addEventListener('input',function(){var c=f.value.trim().slice(-1);if(!c)return;if(document.getElementById('k-'+c)){go(c,true);history.replaceState(null,'','#k-'+c);f.style.borderColor='';try{if(window.gaEvent)window.gaEvent('kanji_tool',{t:'find'})}catch(x){}}else f.style.borderColor='var(--accent)';});
draw();var hm=decodeURIComponent(location.hash).match(/^#k-(.)$/);if(hm)go(hm[1],true);
window.addEventListener('hashchange',function(){var m=decodeURIComponent(location.hash).match(/^#k-(.)$/);if(m)go(m[1],true);});
})();</script>
<section class="quiz-about"><h2>${t2("关于这份汉字表", "About this list")}</h2>
<p>${t2(`JLPT 从 2010 年起没有公布官方汉字表。${level === "N1" ? "N1 考的字最多，各家的表差别也最大。这里收的是 N1 及以下的单词表和真题里用到、N5～N2 的表里没有的字，所以每个字都有用得上的词；" : lower ? `这里按通行的 ${level} 汉字表收字（各家略有出入），本站 ${level === "N3" ? "N5、N4" : "N5～N3"} 表里已有的不重复；` : `这里按通行的 ${level} 汉字表收字（各家略有出入，比如 飲、駅、店、花、魚、口、手、言、会 等字，有的表放在 N5，这里和多数 80 字的 N5 表一样放在 N4），`}读音只列学习者常见的；释义是本站编写的。「真题」一栏来自本站整理的 2010–2026 年 ${level} 及以下级别真题文字词汇部分考过的词，×2 表示这个词考过 2 次。`, `The JLPT has published no official kanji list since 2010. ${level === "N1" ? "N1 has the most kanji, and lists differ most here. This page has the kanji used in the words and real tests up to N1 that our N5 to N2 lists lack, so each comes with words worth knowing;" : lower ? `This page follows the commonly used ${level} list (lists differ slightly), without the kanji already in our ${level === "N3" ? "N5 and N4" : "N5 to N3"} lists;` : `This page follows the commonly used ${level} list (lists differ slightly: some put 飲, 駅, 店, 花, 魚, 口, 手, 言, 会 and a few others at N5; here, as in the 80-kanji N5 lists, they are N4);`} readings are the ones learners actually meet; meanings and example words are written for this site. "On the test" lists words containing the kanji that the vocabulary section of real ${level}-and-below tests asked (2010–2026, collected by this site); ×2 means asked twice.`)}</p>
<p>${t2(`练汉字读音和写法：<a href="${SITE_PATH}${lv}-vocabulary/">${level} 词汇练习</a>（汉字读音、表记题）${hasVl ? ` · <a href="${SITE_PATH}${vlId}/">${level} 高频词汇</a>` : ""} · <a href="${SITE_PATH}${practiceId}/">${level} 练习题</a>。`, `Practise readings and spellings: <a href="${SITE_PATH}${lv}-vocabulary/">${level} vocabulary practice</a> (kanji reading and writing questions)${hasVl ? ` · <a href="${SITE_PATH}${vlId}/">${level} vocabulary list</a>` : ""} · <a href="${SITE_PATH}${practiceId}/">${level} practice test</a>.`)}</p></section>`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Kanji list", teaches: rows.map((r) => r.k).join(""),
            about: { "@type": "Thing", name: "Kanji" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        writeLangPage(kjId, lang, localizePage(renderQuiz(lang, { ...m, body, schema }, v, level, null), lang, localizedPageIds));
      }
      quizPageIds.push(kjId);
      console.log(`  Generated dist/${kjId}/ (${n} kanji, ${tested} seen on the test)`);
    }
    // Words of the level as a study page (lib/word-list.js, site/word-list.js): every word usually
    // listed for the level + the words its real tests asked that no list has, in the order to
    // learn them — asked on real tests (most asked first), used by our practice questions, the
    // rest — in groups of 20. Reading and meaning are in the HTML; the definition in Japanese
    // and the example of each word go to dist/quiz/wx/{lv}-{chunk}.{lang}.json (WL_CH words a
    // file, in study order), and dist/quiz/{lv}-wl.{lang}.json = { word: [reading, meaning] } is
    // for the pages that show a word started here (its progress entry carries neither).
    // WORDS_PUBLIC = false keeps it out of search engines; without WORDS_LIVE there is no such page at all.
    if (WORDS_LIVE) {
      const TIERS = studyTiers(lv), WL = TIERS.flat(), n = WL.length, askedN = TIERS[0].length, testOnly = WL.filter((x) => x.src === "test").length, noZh = WL.filter((x) => x.nozh).length;
      const WL_CH = 200, WL_G = 20;
      WORD_COUNT[level] = new Set(WL.map((x) => x.w)).size;
      const num = (x) => x.toLocaleString("en-US");
      const wEsc = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const meta = {
        en: { title: `JLPT ${level} Vocabulary — ${num(n)} Words in Study Order, Examples`,
          desc: `All ${num(n)} JLPT ${level} words in study order, the ${num(askedN)} asked on real tests first: reading, meaning, example and audio. Learn a few a day, with spaced review.`,
          h1: `JLPT ${level} Words`, crumb: `${level} Words`,
          lead: `${num(n)} words in groups of 20, the ${num(askedN)} that real tests asked first.`,
          nav: navLinks(wlId, true) },
        zh: { title: `JLPT ${level} 单词 - ${num(n)} 个词按考频分组背，有例句和日文释义`,
          desc: `JLPT ${level} 的 ${num(n)} 个词，按该先学哪些排好：真题考过的 ${num(askedN)} 个在最前面，每 20 个一组。每个词有读音、意思、日文释义和例句。每天学几个，到日子自动回来复习。`,
          h1: `JLPT ${level} 单词`, crumb: `${level} 单词`,
          lead: `共 ${num(n)} 个词，每 20 个一组，真题考过的 ${num(askedN)} 个排在最前面。`,
          nav: navLinks(wlId, false) },
      };
      const wlCss = `<style>#wl{margin-top:1rem}.wl-card{border:1px solid var(--border,#ccc);border-radius:12px;padding:1rem 1.1rem;background:var(--surface-2,transparent)}.wl-card p{margin:.55rem 0}.wl-intro{color:var(--text-muted);font-size:.92rem}
.wl-prog{display:flex;height:8px;border-radius:4px;background:var(--chip-bg);overflow:hidden}.wl-prog i{display:block;height:100%;background:var(--ui)}.wl-prog i+i{opacity:.35}.wl-ps{display:flex;flex-wrap:wrap;gap:.3rem 1.2rem;font-size:.85rem;color:var(--text-muted)}.wl-ps b{color:var(--text-strong);font-size:1rem}.wl-ps button{font:inherit;color:inherit;background:none;border:0;border-radius:7px;padding:.4rem .5rem;margin:-.3rem -.5rem;cursor:pointer}.wl-ps button:disabled{cursor:default}.wl-ps button:not(:disabled):hover{color:var(--ui);background:var(--ui-soft)}.wl-ps i{font-style:normal;margin-left:.3rem;color:var(--ui)}#wl-fs:not([hidden]){display:flex;flex-wrap:wrap;gap:.45rem;margin:0 0 .8rem}.wl-fb{font:inherit;font-size:.86rem;min-height:2.3rem;padding:.25rem .85rem;border-radius:999px;border:1px solid var(--border,#ccc);background:transparent;color:var(--text);cursor:pointer}.wl-fb small{color:var(--text-muted)}@media(max-width:768px){#wl-fs:not([hidden]){gap:.35rem}.wl-fb{padding:.25rem .6rem}}.wl-fb[aria-pressed=true]{background:var(--ui);border-color:var(--ui);color:var(--ui-on)}.wl-fb[aria-pressed=true] small{color:inherit}.wl-td{font-size:1.02rem}
.wl-btn{font:inherit;font-size:.9rem;line-height:1.3;padding:.45rem 1.1rem;border-radius:9px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer}.wl-btn.wl-main{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wl-btn.wl-big{font-size:1rem;padding:.6rem 1.6rem;min-width:11rem}.wl-btn.wl-sm{font-size:.8rem;padding:.25rem .8rem}.wl-btn small{display:block;font-size:.7rem;opacity:.75;font-weight:400}
.wl-link{font:inherit;font-size:.85rem;background:none;border:0;color:var(--text-muted);cursor:pointer;padding:.2rem 0;white-space:nowrap}.wl-mut{color:var(--text-muted);font-size:.85rem}
.wl-pace{display:flex;flex-wrap:wrap;align-items:center;gap:.35rem;font-size:.82rem;color:var(--text-muted);border-top:1px solid var(--border,#ddd);padding-top:.7rem;margin-top:.8rem!important}.wl-pace button{display:inline-flex;align-items:center;gap:.35rem;font:inherit;min-height:2.3rem;padding:.2rem .5rem;border-radius:7px;border:1px solid var(--border,#ccc);background:var(--bg);color:var(--text);cursor:pointer}.wl-pace button:hover{border-color:var(--ui);color:var(--ui)}.wl-pace button i{font-style:normal}.wl-pace span:last-child{margin-left:.4rem}
.wl-find{margin:1.4rem 0 .6rem}#wl-q{width:100%;box-sizing:border-box;font:inherit;font-size:.92rem;padding:.5rem .8rem;border-radius:9px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit}.wl-searching .wl-tier{display:none}
.wl-tier{margin:1.1rem 0}.wl-tier>summary{cursor:pointer;font-weight:600;font-size:1.05rem;padding:.3rem 0}.wl-tier>summary small{font-weight:400;color:var(--text-muted);font-size:.82rem;margin-left:.5rem}
.wl-us{display:grid;grid-template-columns:repeat(auto-fill,minmax(8.6rem,1fr));gap:.5rem;margin-top:.6rem}.wl-u{border:1px solid var(--border,#ccc);border-radius:10px;overflow:hidden;min-width:0}
.wl-u>summary{list-style:none;cursor:pointer;padding:.5rem .65rem .5rem}.wl-u>summary::-webkit-details-marker{display:none}.wl-u>summary b{font-size:.76rem;color:var(--text-muted);font-weight:500;display:block}.wl-u>summary span{display:block;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wl-u>summary::after{content:"";display:block;height:3px;margin-top:.4rem;border-radius:2px;background:linear-gradient(90deg,var(--ui) var(--p,0%),var(--ui-soft) var(--p,0%),var(--ui-soft) var(--q,0%),var(--chip-bg) var(--q,0%))}.wl-u.wl-done>summary b::after{content:" ✓"}.wl-u[open]{grid-column:1/-1}.wl-u:hover{border-color:var(--ui)}
.wl-ws{list-style:none;margin:0;padding:0}.wl-ws li{display:grid;grid-template-columns:minmax(5.5rem,auto) minmax(5rem,auto) 1fr auto;gap:.1rem .9rem;align-items:baseline;padding:.5rem .7rem;border-top:1px solid var(--border,#e5e5e5);cursor:pointer;margin:0}
.wl-ws li>b{font-size:1.1rem;font-weight:500}.wl-ws li>i{font-style:normal;color:var(--text-muted);font-size:.88rem}.wl-ws li>span{font-size:.9rem}.wl-ws li>em{font-style:normal;font-size:.75rem;color:var(--text-muted);white-space:nowrap}
.wl-ws li.s1>b::after{content:"";display:inline-block;width:.42rem;height:.42rem;border-radius:50%;background:var(--ui);opacity:.5;margin-left:.4rem;vertical-align:middle}.wl-ws li.s2>b::after{content:"✓";font-size:.75rem;color:var(--text-muted);margin-left:.35rem}.wl-ws li.s2>span{color:var(--text-muted)}
.wl-d{grid-column:1/-1;padding:.4rem 0 .2rem;cursor:default}.wl-d p{margin:.3rem 0}.wl-ua{margin:0;padding:.7rem;border-top:1px solid var(--border,#e5e5e5)}#wl-res .wl-ws{border:1px solid var(--border,#ccc);border-radius:10px}#wl-res .wl-ws li:first-child{border-top:0}
#wl.wl-running #wl-top,#wl.wl-running #wl-list{display:none}.wl-resume{display:none}html.wv-study #wl-list,html.wv-list #wl-top,html.wv-list #wl-run,html.wv-study #content .quiz-head>p{display:none}html.wv-list #wl.wl-running #wl-list{display:block}html.wv-list #wl.wl-running .wl-resume{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.4rem 1rem;margin:0 0 1rem;padding:.6rem .9rem;border:1px solid var(--border,#ccc);border-radius:10px;font-size:.9rem}#wl.wl-running .wl-ua .wl-btn{display:none}html.wv-list .wl-find{margin-top:0}html.wv-study [data-wv=list],html.wv-list [data-wv=study]{display:none!important}.wl-rh{display:flex;align-items:center;justify-content:space-between;gap:.6rem;margin-bottom:.7rem;font-size:.85rem;color:var(--text-muted)}.wl-steps{display:flex;gap:.3rem;list-style:none;margin:0;padding:0}.wl-steps li{padding:.15rem .6rem;border-radius:12px;background:var(--chip-bg);font-size:.78rem;margin:0}.wl-steps li.on{background:var(--ui);color:var(--ui-on)}.wl-steps li.done{opacity:.55}
.wl-c{border:1px solid var(--border,#ccc);border-radius:14px;padding:1.6rem 1.2rem;text-align:center;min-height:17rem;display:flex;flex-direction:column;justify-content:center}.wl-c p{margin:.35rem 0}.wl-cw{font-size:2.3rem;line-height:1.6;font-weight:500}
.wl-cw.wl-tt{font-family:inherit;font-size:1.45rem;font-weight:700;line-height:1.5}.wl-cw rt{font-size:.9rem;color:var(--text-muted);font-weight:400}.wl-cm{font-size:1.1rem}.wl-cj{font-size:.95rem;color:var(--text-muted)}
.wl-ce{margin-top:.7rem!important;padding-top:.7rem;border-top:1px dashed var(--border,#ddd)}.wl-ce span{display:block}.wl-ce span[lang]{font-size:1.08rem}.wl-ct{font-size:.86rem;color:var(--text-muted)}#wl b.cl{color:var(--accent);font-weight:700}.wl-cn{font-size:.78rem;color:var(--text-muted)}
.wl-ca{display:flex;gap:.5rem;justify-content:center;margin-top:1rem}.wl-ca .wl-btn{flex:1 1 0;max-width:10rem}.wl-d .wl-ce{border:0;padding:0;margin:.3rem 0!important}
.wl-cpre{text-align:left;justify-content:flex-start}.wl-ph{font-size:1.1rem;font-weight:600}.wl-pre{list-style:none;margin:.5rem 0;padding:0}.wl-pre li{margin:0}.wl-pre button{display:grid;grid-template-columns:minmax(5rem,auto) minmax(4.5rem,auto) 1fr auto;gap:.1rem .8rem;align-items:baseline;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;border-top:1px solid var(--border,#e5e5e5);padding:.55rem .2rem;cursor:pointer}
.wl-pre b{font-size:1.1rem;font-weight:500}.wl-pre i{font-style:normal;font-size:.86rem;color:var(--text-muted)}.wl-pre span{font-size:.9rem}.wl-pre em{font-style:normal;font-size:.75rem;padding:.1rem .55rem;border-radius:12px;border:1px solid var(--border,#ccc);color:var(--text-muted);white-space:nowrap}
.wl-pre button[aria-pressed=true] b,.wl-pre button[aria-pressed=true] span,.wl-pre button[aria-pressed=true] i{text-decoration:line-through;opacity:.5}.wl-pre button[aria-pressed=true] em{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wl-sgo{position:sticky;bottom:0;margin:.4rem -.2rem 0!important;padding:.7rem 0;text-align:center;background:var(--bg)}.wl-siftb{color:var(--ui);text-decoration:underline;min-height:44px;padding:.4rem .6rem;white-space:normal}
.wl-btn.wl-know{font-size:.92rem;border-color:transparent;color:var(--ui)}.wl-undo{margin-top:.6rem!important}.wl-undo .wl-link{color:var(--ui);text-decoration:underline;padding:.5rem .3rem}.wl-cend .wl-prog{margin:.6rem auto .2rem;width:min(20rem,100%)}.wl-sum b{font-size:1.4rem}
.wl-au{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;vertical-align:middle;border:1px solid var(--border,#ccc);border-radius:50%;background:transparent;color:var(--ui);cursor:pointer;padding:0}.wl-au:hover{border-color:var(--ui);background:var(--ui-soft)}.wl-cw .wl-au{margin-left:.5rem}.wl-ce span[lang] .wl-au{width:1.7rem;height:1.7rem;margin-left:.3rem}.wl-ce span[lang] .wl-au svg{width:15px;height:15px}.wl-auto{display:inline-flex;align-items:center;gap:.25rem;vertical-align:middle;margin-right:.5rem}.wl-auto svg{width:15px;height:15px}.wl-auto[data-act=auto][aria-pressed=false]{opacity:.45;text-decoration:line-through}.wl-auto[data-act=mix]{border-radius:8px;padding:.3rem .5rem}.wl-auto[data-act=mix][aria-pressed=true]{color:var(--ui);background:var(--ui-soft)}.wl-um{margin:0;padding:.2rem .3rem;border-top:1px solid var(--border,#e5e5e5);text-align:right}.wl-um .wl-auto{margin:0}@media(pointer:coarse){.wl-auto[data-act=mix]{min-height:44px;min-width:44px;justify-content:center}}@media(max-width:480px){.wl-rh .wl-auto[data-act=mix] span{display:none}.wl-rh .wl-auto{margin-right:.2rem}}@media(max-width:360px){.wl-rh>span{display:inline-flex;align-items:center}.wl-rh .wl-auto[data-act=auto]{font-size:0;min-width:36px;justify-content:center}}.wl-dw{display:flex;align-items:center;gap:.4rem}
.wl-opts{list-style:none;margin:1rem auto .4rem;padding:0;max-width:30rem;width:100%;text-align:left}.wl-opts li{margin:.45rem 0}.wl-opts button{display:flex;align-items:baseline;gap:.7rem;width:100%;font:inherit;font-size:1rem;line-height:1.45;text-align:left;padding:.7rem .9rem;border:1px solid var(--border,#ccc);border-radius:10px;background:transparent;color:inherit;cursor:pointer}.wl-opts button:hover{border-color:var(--ui);background:var(--ui-soft)}.wl-opts kbd{flex:none;font:inherit;font-size:.8rem;font-weight:600;color:var(--ui);min-width:1.1rem}
.wl-v{font-weight:600}.wl-vy{margin:-.5rem 0 1rem;color:var(--text-muted)}.wl-vy span[lang]{font-size:1.25rem;color:var(--text-strong)}.wl-vok{color:#1a7f4b}.wl-vno{color:#c0263e}html.theme-dark .wl-vok{color:#4cc98a}html.theme-dark .wl-vno{color:#ff6b81}@media(prefers-color-scheme:dark){:root:not(.theme-light) .wl-vok{color:#4cc98a}:root:not(.theme-light) .wl-vno{color:#ff6b81}}
.wl-qx{font-size:.85rem;color:var(--text-muted)}.wl-ca .wl-big{max-width:16rem}
.wl-sum{font-size:1.05rem}.wl-ea{display:flex;flex-wrap:wrap;gap:.6rem;justify-content:center;margin-top:1rem!important}.wl-btn.wl-share{display:flex;align-items:center;justify-content:center;gap:.35rem;flex:1 0 100%;border:0}
@media(max-width:600px){.wl-ws li,.wl-pre button{grid-template-columns:auto 1fr auto}.wl-ws li>span,.wl-pre span{grid-column:1/-1;grid-row:2}.wl-cw{font-size:2rem}.wl-us{grid-template-columns:repeat(auto-fill,minmax(7.2rem,1fr))}.wl-rh .wl-steps li:not(.on){display:none}.wl-c{padding:1.2rem .8rem}}</style>`;
      // details of every word, in study order: the definition and the example with furigana
      // clips of the word and of its example, where they exist (tools/word-audio.py → R2 words/)
      const wlAuP = path.join(ROOT, "questions", "word-list", "audio", `${lv}.json`);
      const wlAu = fs.existsSync(wlAuP) ? JSON.parse(fs.readFileSync(wlAuP, "utf-8")) : {};
      const auOf = (x) => wlAu[x.w + "|" + x.r] || [null, null];
      const wx = [];
      let forced = 0;
      for (const x of WL) {
        const ja = x.ja ? fixReadings(await furiganaText(kuro, x.ja)) : "";
        let ex = "";
        if (x.ex && x.ex.ja) {
          const marked = (x.ex.ja.match(/\*\*(.+?)\*\*/) || [])[1] || "";
          const plain = markWord(fixReadings(await furiganaText(kuro, x.ex.ja.replace(/\*\*/g, ""))), marked);
          ex = wordReading(plain, marked, x.w, x.r);
          if (ex !== plain) forced++;
        }
        wx.push({ ja, ex, zh: (x.ex && x.ex.zh) || "", en: (x.ex && x.ex.en) || "", au: auOf(x) });
      }
      const wxDir = path.join(ROOT, "dist", "quiz", "wx");
      fs.mkdirSync(wxDir, { recursive: true });
      for (const lang of PAGE_LANGS) {
        const en = lang.code !== "zh", m = meta[lang.code], v = langVariant(wlId, lang), t2 = (z, e) => (en ? e : z);
        const mean = (x) => (en ? x.en : (x.zh || x.en));
        for (let c = 0; c * WL_CH < n; c++) fs.writeFileSync(path.join(wxDir, `${lv}-${c}.${lang.code}.json`), JSON.stringify(wx.slice(c * WL_CH, (c + 1) * WL_CH).map((d) => (d.au[0] || d.au[1] ? [d.ja, d.ex, en ? d.en : d.zh, d.au[0] || "", d.au[1] || ""] : [d.ja, d.ex, en ? d.en : d.zh]))), "utf-8");
        const dict = {}; for (const x of WL) if (!dict[x.w]) dict[x.w] = auOf(x)[0] ? [x.r, mean(x), auOf(x)[0]] : [x.r, mean(x)];
        fs.writeFileSync(path.join(ROOT, "dist", "quiz", `${lv}-wl.${lang.code}.json`), JSON.stringify(dict), "utf-8");
        fs.writeFileSync(path.join(ROOT, "dist", "quiz", `${lv}-wk.json`), JSON.stringify(Object.keys(dict)), "utf-8");   // the words alone: T.keys() (site/today.js)
        const li = (x, i) => `<li data-i="${i}"${x.n ? ` data-n="${x.n}"` : ""}${x.alt.length ? ` data-a="${wEsc(x.alt.join(" "))}"` : ""}><b lang="ja">${wEsc(x.w)}</b><i lang="ja">${x.r === x.w ? "" : wEsc(x.r)}</i><span>${wEsc(mean(x))}</span>${x.n ? `<em>×${x.n}</em>` : ""}</li>`;
        const tierName = [
          [t2("真题考过的词", "Asked on real tests"), t2("按考过的次数排，最常考的在前", "most asked first")],
          [t2("练习题里用到的词", "Used in our practice questions"), ""],
          [t2("词表里其余的词", "The rest of the list"), ""]];
        let i0 = 0, u = 0;
        const tiers = TIERS.map((T, ti) => {
          if (!T.length) return "";
          const groups = [];
          for (let g = 0; g < T.length; g += WL_G) {
            const xs = T.slice(g, g + WL_G); u++;
            groups.push(`<details class="wl-u" id="u${u}" data-u="${u}"><summary><b>${t2(`第 ${u} 组`, `Group ${u}`)}</b><span lang="ja">${xs.slice(0, 3).map((x) => wEsc(x.w)).join("・")}</span></summary><ol class="wl-ws">${xs.map((x, k) => li(x, i0 + g + k)).join("")}</ol></details>`);
          }
          i0 += T.length;
          return `<details class="wl-tier"${ti === 0 || !TIERS[0].length ? " open" : ""}><summary>${tierName[ti][0]}<small>${t2(`${num(T.length)} 个`, `${num(T.length)} words`)}${tierName[ti][1] ? " · " + tierName[ti][1] : ""}</small></summary><div class="wl-us">\n${groups.join("\n")}\n</div></details>`;
        }).join("\n");
        const body = wlCss + `<div id="wl" data-lv="${lv}" data-en="${en ? 1 : 0}" data-ch="${WL_CH}" data-base="${SITE_PATH}"${Object.keys(wlAu).length ? ` data-audio="${AUDIO_BASE}/words/"` : ""}>
<div id="wl-top"></div><div id="wl-run" hidden></div>
<div id="wl-list"><p class="wl-resume"><span>${t2("有一轮单词还没学完。", "You have a round under way.")}</span><button type="button" class="wl-btn" data-act="resume">${t2("继续背单词", "Back to it")}</button></p><div class="wl-find"><input id="wl-q" type="search" placeholder="${t2("查一个词：词、读音或意思", "Look a word up: word, reading or meaning")}" aria-label="${t2("搜索", "Search")}"></div><div id="wl-fs" role="group" aria-label="${t2("按状态看", "Show by state")}" hidden></div>${extHint("words", !en, SITE_PATH)}<div id="wl-res" hidden></div>
${tiers}
</div></div>
<script src="${SITE_PATH}word-list.js?v=${WL_JS_HASH}" defer></script>
<section class="quiz-about" data-wv="study"><h2>${t2("学过的词怎么复习", "How words come back")}</h2>
<p>${t2(`学过的词会在 1、3、7、14、30 天后回来复习，都记得就算掌握。复习会自动安排好，在首页的<a href="${SITE_PATH}#today">背单词</a>里就能接着学。进度存在这个浏览器里，登录后在各设备间同步。`, `A word you have learned comes back after 1, 3, 7, 14 and 30 days; remembered every time, it counts as learned. Reviews are planned for you: carry on from <a href="${SITE_PATH}#today">Words</a> on the home page. Progress is kept in this browser and synced across devices when you sign in.`)}</p></section>
<section class="quiz-about" data-wv="list"><h2>${t2("这些词是怎么排的", "How the words are ordered")}</h2>
<p>${t2(`先学真题考过的 ${num(askedN)} 个（2010–2026 年 ${level} 真题的文字词汇部分，考得多的在前，×2 表示考过 2 次），再学本站练习题里用到的，最后是词表里其余的。同一段里的顺序是打乱的，免得一组全是あ开头的词。每个词有读音、意思、一句日文释义和一个例句；点一下词可以看。`, `First the ${num(askedN)} words that real tests asked (the vocabulary sections of the 2010–2026 ${level} tests, most asked first; ×2 = asked twice), then the ones our practice questions use, then the rest of the list. Inside a part the order is mixed, so a group is not twenty words starting with あ. Every word has its reading, meaning, a one-line definition in Japanese and an example; tap a word to see them.`)}</p>
<p>${t2(`JLPT 从 2010 年起不再公布官方词表。范围用的是通行的 ${level} 词表（Jonathan Waller 整理，<a href="https://www.tanos.co.uk/jlpt/" rel="noopener">tanos.co.uk</a>，CC BY），共 ${num(n - testOnly)} 个，一个词在几个级别都出现时算在最容易的那一级；另外加上 ${level} 真题考过、词表里没有的 ${num(testOnly)} 个。释义和例句是本站编写的。`, `The JLPT has published no official word list since 2010. The range is the commonly used ${level} list (compiled by Jonathan Waller, <a href="https://www.tanos.co.uk/jlpt/" rel="noopener">tanos.co.uk</a>, CC BY), ${num(n - testOnly)} words — a word listed for several levels counts at the easiest — plus ${num(testOnly)} that real ${level} tests asked and the list does not have. Meanings and examples are written for this site.`)}</p></section>`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Vocabulary list",
            about: { "@type": "Thing", name: "Japanese vocabulary" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        writeLangPage(wlId, lang, localizePage(renderQuiz(lang, { ...m, body, schema, noindex: !WORDS_PUBLIC }, v, level, null), lang, localizedPageIds));
      }
      if (WORDS_PUBLIC) quizPageIds.push(wlId);
      console.log(`  Generated dist/${wlId}/ (${n} words: ${TIERS.map((t) => t.length).join(" / ")}; ${noZh} without a Chinese meaning; ${forced} example readings set from the word's own${WORDS_PUBLIC ? "" : "; not public"})`);
    }
    // Writing: fixed prompts of the level (questions/writing/{lv}.json, written by Claude Opus from
    // docs/writing-brief.md), each with what a good answer does, expressions to use and a model
    // answer. The list is in the HTML; the rest in dist/quiz/{lv}-writing.{lang}.json (furigana
    // added here). site/writing.js; correction by the AI panel's writing mode. Not public yet.
    const wrFile = path.join(ROOT, "questions", "writing", `${lv}.json`);
    if (fs.existsSync(wrFile)) {
      const WR = JSON.parse(fs.readFileSync(wrFile, "utf-8")), wrId = `${lv}-writing`;
      const KINDS = { self: ["自己和身边", "About me"], diary: ["发生的事", "What happened"], describe: ["介绍 · 推荐", "Describe"], message: ["消息 · 邮件", "Message"], opinion: ["观点", "Opinion"], explain: ["说明数据", "Explain figures"], apply: ["申请材料", "Applications"] };
      // 实用场景 (messages, mails, application papers) / 作文 (the rest): the list page's filter
      const wrUse = (p) => p.kind === "message" || p.kind === "apply";
      const wEsc = (x) => String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const ruby = async (s) => fixReadings(await furiganaText(kuro, s));
      const paras = (s) => String(s || "").split(/\n+/).map((p) => p.trim()).filter(Boolean);
      const rich = [];
      for (const p of WR) {
        if (!KINDS[p.kind]) throw new Error(`questions/writing/${lv}.json ${p.id}: kind ${p.kind}`);
        rich.push({ ja: p.ja ? await ruby(p.ja) : "", hints: await Promise.all(p.hints.map((h) => ruby(h.ja))), model: await Promise.all(paras(p.model.ja).map(ruby)) });
      }
      const lens = `${WR[0].len[0]}–${WR[0].len[1]}`;
      const meta = {
        en: { title: `JLPT ${level} Writing Practice — ${WR.length} Prompts with Model Answers`,
          desc: `${WR.length} Japanese writing prompts for ${level}: real-life messages and mails (school, housing, part-time work, applications) and short essays. Write ${lens} characters, then compare with a model answer and its translation, or have the AI correct your text.`,
          h1: `JLPT ${level} Writing Practice`, crumb: `${level} Writing`,
          lead: `${WR.length} prompts, ${lens} characters each. Write, then check against a model answer or have the AI correct it.`,
          nav: navLinks(wrId, true) },
        zh: { title: `JLPT ${level} 写作练习 - ${WR.length} 道题，有参考范文和 AI 批改`,
          desc: `${level} 日语写作题 ${WR.length} 道：一半是实用场景（和老师沟通、租房、打工、申请学校的消息和邮件），一半是作文。每篇 ${lens} 字，写完对照参考范文和翻译，或者让 AI 批改。`,
          h1: `JLPT ${level} 写作练习`, crumb: `${level} 写作`,
          lead: `${WR.length} 道题，每篇 ${lens} 字。写完对照参考范文，或者让 AI 批改。`,
          nav: navLinks(wrId, false) },
      };
      const wrCss = `<style>#wr-app{margin-top:1rem}.wr-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(17rem,1fr));gap:.7rem}.wr-list li{margin:0}
.wr-list a{display:block;height:100%;box-sizing:border-box;border:1px solid var(--border,#ccc);border-radius:12px;padding:.8rem .95rem;color:inherit;text-decoration:none}.wr-list a:hover{border-color:var(--ui)}.wr-list b{display:block;font-size:1.02rem;margin:.15rem 0 .3rem}.wr-list small{display:flex;justify-content:space-between;gap:.5rem;font-size:.76rem;color:var(--text-muted)}.wr-list p{margin:0;font-size:.86rem;color:var(--text-muted);line-height:1.6}
.wr-flt{display:flex;flex-wrap:wrap;gap:.45rem;margin:0 0 .9rem}.wr-flt button{font:inherit;font-size:.88rem;padding:.35rem .9rem;border-radius:999px;border:1px solid var(--border,#ccc);background:transparent;color:inherit;cursor:pointer}.wr-flt button.on{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wr-list li[hidden]{display:none}#wr-app.wr-one .wr-flt{display:none}
.wr-st.s1{color:var(--text-strong)}.wr-st.s2{color:var(--ui)}#wr-app.wr-one .wr-list{display:none}
#wr-one h2{margin:.3rem 0 .5rem;font-size:1.35rem;border:0;padding:0}.wr-back{display:flex;justify-content:space-between;font-size:.85rem;color:var(--text-muted);margin:0 0 .6rem}.wr-back a{color:var(--text-muted);text-decoration:none}
.wr-task{font-size:1.02rem;line-height:1.8;margin:.3rem 0}.wr-ja{color:var(--text-muted);font-size:.95rem;line-height:2;margin:.2rem 0}.wr-meta{font-size:.8rem;color:var(--text-muted);margin:.3rem 0 .9rem}
.wr-pts{background:var(--chip-bg);border-radius:10px;padding:.6rem .9rem;font-size:.9rem}.wr-pts ul{margin:.3rem 0 0;padding-left:1.2rem}.wr-pts li{margin:.15rem 0}
.wr-hints{margin:.7rem 0;font-size:.9rem}.wr-hints summary{cursor:pointer;color:var(--ui)}.wr-hints ul{list-style:none;margin:.5rem 0 0;padding:0}.wr-hints li{display:grid;grid-template-columns:minmax(9rem,auto) 1fr;gap:.2rem 1rem;padding:.35rem 0;border-top:1px solid var(--border,#e5e5e5);margin:0}.wr-hints li span[lang]{font-size:1rem}.wr-hints li span+span{color:var(--text-muted)}
#wr-text{display:block;width:100%;box-sizing:border-box;margin-top:.9rem;font:inherit;font-size:1.08rem;line-height:1.9;padding:.8rem .9rem;border-radius:12px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit;resize:vertical}#wr-text:focus{outline:2px solid var(--ui);outline-offset:1px}
.wr-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem;margin:.6rem 0 .2rem}#wr-n{font-size:.85rem;color:var(--text-muted)}#wr-n.ok{color:var(--ui)}#wr-n.over{color:var(--accent)}.wr-acts{display:flex;gap:.5rem}
.wr-btn{display:inline-block;font:inherit;font-size:.92rem;line-height:1.3;padding:.5rem 1.1rem;border-radius:9px;border:1px solid var(--border,#ccc);background:transparent;color:var(--ui);cursor:pointer;text-decoration:none}.wr-btn.wr-main{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.wr-saved,.wr-mut{font-size:.8rem;color:var(--text-muted);margin:.2rem 0}.wr-sync{display:inline-flex;align-items:center;gap:.4rem;font-size:.88rem;color:var(--text-strong,inherit);cursor:pointer;margin-right:.6rem}.wr-sync input{width:1rem;height:1rem;accent-color:var(--ui)}#wr-model{margin-top:1.4rem;border-top:1px solid var(--border,#ddd);padding-top:.4rem}#wr-model h3{margin:.8rem 0 .4rem}
.wr-mj p{font-size:1.08rem;line-height:2.2;margin:.4rem 0}.wr-mt p{font-size:.9rem;color:var(--text-muted);line-height:1.8;margin:.4rem 0}.wr-note{background:var(--chip-bg);border-radius:10px;padding:.6rem .9rem;font-size:.9rem}.wr-note b{display:block;font-size:.8rem;color:var(--text-muted);font-weight:500}
@media(max-width:600px){.wr-hints li{grid-template-columns:1fr}.wr-bar{flex-direction:column;align-items:stretch}.wr-acts .wr-btn{flex:1 1 0;text-align:center}}</style>`;
      for (const lang of PAGE_LANGS) {
        const en = lang.code !== "zh", m = meta[lang.code], v = langVariant(wrId, lang), t2 = (z, e) => (en ? e : z), bi = (o) => (en ? o.en : o.zh);
        fs.writeFileSync(path.join(ROOT, "dist", "quiz", `${wrId}.${lang.code}.json`), JSON.stringify(WR.map((p, i) => ({
          id: p.id, kind: p.kind, title: bi(p.title), task: bi(p.task), ja: rich[i].ja, jaPlain: p.ja || "", len: p.len, points: bi(p.points),
          hints: p.hints.map((h, k) => ({ ja: rich[i].hints[k], m: bi(h) })),
          model: { ja: rich[i].model, plain: p.model.ja, tr: paras(bi(p.model)) }, note: p.note ? bi(p.note) : "" }))), "utf-8");
        const body = wrCss + `<div id="wr-app" data-lv="${lv}" data-en="${en ? 1 : 0}" data-src="${SITE_PATH}quiz/${wrId}.${lang.code}.json">
<p class="wr-flt"><button type="button" class="on" data-f="all">${t2("全部", "All")} ${WR.length}</button><button type="button" data-f="use">${t2("实用场景", "Real-life")} ${WR.filter(wrUse).length}</button><button type="button" data-f="essay">${t2("作文", "Essays")} ${WR.filter((p) => !wrUse(p)).length}</button></p>
<ol class="wr-list">
${WR.map((p, i) => `<li data-g="${wrUse(p) ? "use" : "essay"}"><a href="#${p.id.split("-")[1]}" data-id="${p.id}"><small><span>${i + 1} · ${KINDS[p.kind][en ? 1 : 0]}</span><span class="wr-st"></span></small><b>${wEsc(bi(p.title))}</b><p>${wEsc(bi(p.task))}</p></a></li>`).join("\n")}
</ol><div id="wr-one"></div></div>
<script src="${SITE_PATH}writing.js?v=${WR_JS_HASH}" defer></script>
<section class="quiz-about"><h2>${t2("怎么用", "How to use it")}</h2>
<p>${t2(`挑一道题，先不看提示写一遍，长度大致在 ${lens} 字。写完有两种对照方式：看参考范文和它的翻译，或者点「AI 批改」（需要登录，每天 20 次），AI 会指出要改的地方并给出改好的版本，保留你自己的内容。题目从容易到难排。`, `Pick a prompt and write it once without the hints, about ${lens} characters. Then check it two ways: read the model answer and its translation, or press “Correct with AI” (signed in, 20 a day) — the AI shows what to fix and gives your text corrected, keeping your own content. The prompts run from easier to harder.`)}</p>
<p>${t2("JLPT 不考写作，但能写出来的语法和词才是真的会了。写的内容默认只存在你这个浏览器里；登录后可以勾选「保存到我的账号」，换设备也能看到，取消勾选会从账号里删除。点「AI 批改」时，题目和你写的内容会发给本站的 AI。", "The JLPT has no writing section, but the grammar and words you can write with are the ones you really know. By default what you write stays in this browser; signed in, you can tick “Save to my account” to see it on other devices, and unticking deletes it from the account. When you press “Correct with AI”, the task and your text are sent to the site's AI.")}</p></section>`;
        const schema = JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans",
            educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, learningResourceType: "Writing practice",
            about: { "@type": "Thing", name: "Japanese writing" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
            { "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE },
            { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
            { "@type": "ListItem", position: 3, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c");
        writeLangPage(wrId, lang, localizePage(renderQuiz(lang, { ...m, body, schema, noindex: !WRITING_PUBLIC }, v, level, null), lang, localizedPageIds));
      }
      if (WRITING_PUBLIC) quizPageIds.push(wrId);
      console.log(`  Generated dist/${wrId}/ (${WR.length} writing prompts${WRITING_PUBLIC ? "" : ", not public"})`);
    }
    if (TOPICS.length) await writeArticlePages(level, { navLinks, renderQuiz });
    if (!mocks.length) continue;
    // Mock tests: the test file, and its answer key loaded only after submitting.
    // The level's word dictionary: transcript words are tappable in the review (2026-11-26).
    for (const { test } of mocks) if (practice.wsrc) test.wsrc = practice.wsrc;
    const sets = mocks.map(({ test, key }) => ({ id: test.id, n: test.n, src: writeQuizDataByLang(`${test.id}.json`, test), key: writeQuizDataByLang(`${test.id}.key.json`, key) }));
    // sections: what each test is, for the mock list's one-line summary (setWhat() in quiz.js).
    // test.sections are the sittings actually written, so a listening sitting left out for missing audio isn't listed.
    const secsOf = mocks.map(({ test }) => test.sections.map((sec) => ({ ja: sec.ja, zh: sec.zh, en: sec.en, minutes: sec.minutes, n: sec.problems.reduce((a, p) => a + p.ids.length, 0) })));
    // A set with a name of its own (quiz.js setName() shows it instead of "第 N 套").
    const MOCK_NAMES = { 3: { zh: "第 3 套 · 考前冲刺", en: "Test 3 · Final sprint" } };
    const setsFor = (code) => JSON.stringify(sets.map((x, i) => ({ ...x, src: x.src[code], key: x.key[code], sections: secsOf[i], ...(MOCK_NAMES[x.n] ? { title: MOCK_NAMES[x.n][code === "zh" ? "zh" : "en"] } : {}) }))).replace(/'/g, "\\u0027");
    // "3 Free Full-Length Timed Tests, Scored" (60 characters at most in all); the Chinese title also has the minutes.
    const mockMin = mocks[0].test.sections.reduce((a, x) => a + (x.minutes || 0), 0);
    const mockFull = mocks.every(({ test }) => test.sections.some((x) => x.listening));
    const mockTitle = (en) => en
      ? `${mocks.length} Free ${mockFull ? "Full-Length " : ""}Timed Test${mocks.length > 1 ? "s" : ""}, Scored`
      : `${mocks.length} 套${mockFull ? "完整" : ""}模拟（共 ${mockMin} 分钟，计时估分${hasCk ? "，含听力" : ""}）`;
    const mockMeta = {
      en: {
        title: `JLPT ${level} Mock Test — ${mockTitle(true)}`,
        desc: `Free timed JLPT ${level} mock test in the real format${hasCk ? ", listening included" : ""}: an estimated score against the pass marks and every question explained.`,
        h1: `JLPT ${level} Mock Test`, crumb: `${level} Mock test`,
        lead: `${mocks.length} free timed ${level} mock tests in the real order and timing${mockFull ? ", listening included" : ""}. No sign-up. Submit for an estimated score and an explanation of every question. ${updEn}`,
        nav: navLinks(mockId, true),
      },
      zh: {
        title: `JLPT ${level} 模拟题在线测试（免费）- ${mockTitle(false)}`,
        desc: `免费 JLPT ${level} 在线模拟考：按真题结构和时间出题（文字词汇、语法、阅读${hasCk ? "、听力" : ""}），交卷后估算分数、对照合格线，按题型分析，每道题都有解析。`,
        h1: `JLPT ${level} 模拟题`, crumb: `${level} 模拟题`,
        lead: `免费 ${level} 模拟题 ${mocks.length} 套，按真考的顺序和时间作答${mockFull ? "，含听力" : ""}，不用注册。交卷后估分，每题都有解析。${updZh}`,
        nav: navLinks(mockId, false),
      },
    };
    for (const lang of PAGE_LANGS) {
      writeLangPage(mockId, lang, localizePage(renderQuiz(lang, withAbout(mockMeta[lang.code], level, "mock", lang.code === "en", quizBundles[level], langVariant(mockId, lang).url), langVariant(mockId, lang), level, `data-mode="mock" data-sets='${setsFor(lang.code)}'`), lang, localizedPageIds));
    }
    quizPageIds.push(mockId);
    console.log(`  Generated dist/${mockId}/ (${mocks.length} sets${QUIZ_PUBLIC ? "" : ", not public"})`);
  }
}

module.exports = { run };
