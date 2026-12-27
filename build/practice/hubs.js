const fs = require("fs");
const path = require("path");
const { TYPES: QUIZ_TYPES, MOCK: QUIZ_MOCK } = require("../../build-quiz");
const { ROOT, SITE_PATH, SITE, PAGE_LANGS } = require("../config");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { listeningPace } = require("./about");
const { podcastUrl } = require("../text/describe");
const { gaExam } = require("../text/exam-seen");

// Answered-question counts per level, from this browser's localStorage.
const HUB_PROGRESS_JS = `(function(){try{var a=(JSON.parse(localStorage.getItem('jp_quiz_v1'))||{}).answers||{},c={};Object.keys(a).forEach(function(id){var l=id.slice(0,2);c[l]=(c[l]||0)+1;});if(Object.keys(c).length){var f=document.getElementById('hub-first');if(f)f.hidden=true;}document.querySelectorAll('.hub-done').forEach(function(el){var n=c[el.getAttribute('data-lv')];if(n){el.textContent=el.getAttribute('data-t').replace('N',n);el.hidden=false;}});}catch(e){}})();`;
const hubMeta = {
  en: {
    title: "JLPT Practice Tests Online — N5 to N1 Questions & Mock Tests",
    desc: "Free JLPT practice in your browser: exam-style questions with listening, timed mock tests with estimated scores, and grammar flashcards. No sign-up.",
    h1: "Practice", crumb: "Practice", nav: "",
    lead: "Pick your level.",
  },
  zh: {
    title: "JLPT 在线练习题 - N5 到 N1 练习、模拟题、语法卡片",
    desc: "免费在线做 JLPT（日檢）题：含听力的全部题型仿真练习题、计时模拟题（交卷估分）、语法卡片间隔复习，打开即用，无需注册。",
    h1: "做题", crumb: "做题", nav: "",
    lead: "选你的级别开始。",
  },
};
// Readable text under the hubs (2026-11-24): what each level's pages hold,
// counted from the bundles, and how to choose. GROUPS: the test's four parts.
const HUB_GROUPS = [["moji", "文字词汇", "Vocabulary"], ["bunpou", "语法", "Grammar"], ["dokkai", "阅读", "Reading"], ["choukai", "听力", "Listening"]];
const LEVEL_CAN_DO = (L) => ({
  N5: L("能读懂用平假名、片假名和基础汉字写的常见句子；能听懂课堂和日常生活中说得很慢的简短对话。", "Reads typical phrases and sentences in hiragana, katakana and basic kanji; follows short, slowly spoken conversations about the classroom and daily life."),
  N4: L("能读懂用基础词汇和汉字写的、关于日常话题的文章；能基本听懂说得稍慢的日常对话。", "Reads passages on familiar daily topics in basic vocabulary and kanji; mostly follows everyday conversations spoken a little slowly."),
  N3: L("能在一定程度上理解日常场景里的日语：读懂日常话题的具体文章、报纸标题；听懂接近自然语速的日常对话。", "Understands everyday Japanese to a certain degree: concrete texts on daily topics, newspaper headlines, and conversations at near-natural speed."),
  N2: L("除日常场景外，也能在较广的场合理解日语：读懂报刊上各种话题的报道和评论；听懂自然语速的对话和新闻。", "Beyond everyday situations, understands Japanese in a wider range of settings: newspaper and magazine articles and commentary, conversations and news at natural speed."),
  N1: L("能理解各种场合的日语：读懂社论等逻辑较复杂、内容抽象的文章；听懂自然语速的深入对话、新闻和讲座。", "Understands Japanese in a broad range of circumstances: logically complex, abstract writing such as editorials, and in-depth conversations, news and lectures at natural speed."),
});

// How many questions a set has until the reader picks another number (setSize() in site/quiz/home.js).
const QUIZ_SET_SIZE = (/return S\.prefs\.size \|\| (\d+);/.exec(fs.readFileSync(path.join(ROOT, "site/quiz/home.js"), "utf8")) || [])[1];
if (!QUIZ_SET_SIZE) throw new Error("hubs.js: setSize() in site/quiz/home.js has changed");
const tipsLink = (slug, L, zh, en) => fs.existsSync(path.join(ROOT, "grammar/guides", `${slug}.md`)) ? `<p class="hub-listen">💡 <b><a href="${SITE_PATH}${slug}/">${L(zh, en)}</a></b></p>` : "";
const typeNames = (types, L) => types.map((k) => L(QUIZ_TYPES[k].zh, QUIZ_TYPES[k].en)).join(L("、", ", "));
const faqFree = (L) => `<dt>${L("免费吗？要注册吗？", "Is it free? Do I need an account?")}</dt><dd>${L("完全免费，不用注册。进度保存在这个浏览器里。", "It's free, with no sign-up. Progress stays in this browser.")}</dd>
<dt>${L("是真题吗？", "Are these past-paper questions?")}</dt><dd>${L("不是。题目全部原创，按各级别真题的题型和难度设计。", "No. Every question is original, written to each level's formats and difficulty.")}</dd>`;

function run(site) {
  const { quizBundles, ckLevels, localizedPageIds, renderQuiz, quizPageIds } = site;

  // Hub for everything you can do rather than read: /practice/, one card per
  // level (practice, mock tests, flashcards), levels without questions yet greyed out.
  // One row per level (practice · mock test · flashcards); what each mode is,
  // said once above the table. "已做" comes from this browser's progress.
  const hubRow = (level, en) => {
    const b = quizBundles[level], lv = level.toLowerCase(), L = (zh, e) => (en ? e : zh);
    if (!b) return `<tr class="hub-soon"><th scope="row"><span class="level-tag">${level}</span></th><td colspan="3">${L("准备中", "Coming soon")}</td></tr>`;
    const n = b.practice.questions.length, types = Object.keys(b.practice.types).length;
    const minutes = b.mocks.length ? b.mocks[0].test.sections.reduce((a, x) => a + x.minutes, 0) : 0;
    return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-practice/"><b>${L("练习题", "Practice")}</b><span>${L(`${n} 题 · ${types} 种题型`, `${n} questions · ${types} types`)}<span class="hub-done" data-lv="${lv}" data-t="${L(" · 已做 N", " · N done")}" hidden></span></span></a></td>
      ${ckLevels.length ? `<td>${ckLevels.includes(level) ? `<a class="hub-go" href="${SITE_PATH}${lv}-listening/"><b>${L("听力", "Listening")}</b><span>${L(`${new Set(b.practice.questions.filter((q) => b.practice.types[q.type].g === "choukai").map((q) => q.passage || q.id)).size} 段录音`, `${new Set(b.practice.questions.filter((q) => b.practice.types[q.type].g === "choukai").map((q) => q.passage || q.id)).size} recordings`)}</span></a>` : ""}</td>` : ""}
      <td>${b.mocks.length ? `<a class="hub-go" href="${SITE_PATH}${lv}-mock-test/"><b>${L("模拟题", "Mock test")}</b><span>${L(`${b.mocks.length} 套 · ${minutes} 分钟`, `${b.mocks.length} test${b.mocks.length > 1 ? "s" : ""} · ${minutes} min`)}</span></a>` : ""}</td>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-cards/"><b>${L("语法卡片", "Flashcards")}</b><span>${L("每个语法点一张", "one per grammar point")}</span></a></td></tr>`;
  };
  const HUB_LEVELS = ["N5", "N4", "N3", "N2", "N1"].filter((l) => quizBundles[l]);
  // A type's levels, when it isn't on every level: "（N3 N2 N1）".
  const typeLevels = (k, L) => { const ls = HUB_LEVELS.filter((l) => quizBundles[l].practice.types[k]); return ls.length === HUB_LEVELS.length ? "" : L(`（${ls.join(" ")}）`, ` (${ls.join(" ")})`); };
  const practiceHubAbout = (en) => {
    const L = (zh, e) => (en ? e : zh);
    const cnt = (l, g) => quizBundles[l].practice.questions.filter((q) => (quizBundles[l].practice.types[q.type] || {}).g === g).length;
    const pre = HUB_LEVELS.some((l) => quizBundles[l].practice.questions.some((q) => q.pre));
    const allTypes = [...new Set(HUB_LEVELS.flatMap((l) => Object.keys(quizBundles[l].practice.types)))];
    const typesOf = (g) => allTypes.filter((k) => QUIZ_TYPES[k] && QUIZ_TYPES[k].g === g).map((k) => `${L(QUIZ_TYPES[k].zh, QUIZ_TYPES[k].en)}${typeLevels(k, L)}`).join(L("、", ", "));
    return `<section class="quiz-about">
<h2>${L("各级别的题库", "What each level has")}</h2>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th>${HUB_GROUPS.map(([, z, e]) => `<th>${L(z, e)}</th>`).join("")}<th>${L("合计", "Total")}</th></tr>${HUB_LEVELS.map((l) => `<tr><td><a href="${SITE_PATH}${l.toLowerCase()}-practice/">${l}</a></td>${HUB_GROUPS.map(([g]) => `<td>${cnt(l, g) || "—"}</td>`).join("")}<td>${quizBundles[l].practice.questions.length}</td></tr>`).join("")}</table></div>
<p>${L("表里是各级别练习页现有的题数，按真考的四个部分分开；阅读和听力按题算，一篇文章或一段录音常常带几道题。新题上线后数字自动更新。", "These are the questions on each level's practice page, split by the test's four parts. Reading and listening count questions, and one passage or recording often carries several. The numbers update as new questions go live.")}${pre ? L("低一级课文里提前教的语法，题目在高一级的题库里也有；在低一级的页面上标为「预习」，不计入进度。", " Grammar that a lower level's lessons teach early has its questions in the higher level's bank too; on the lower level's page they're marked as a preview and kept out of your progress.") : ""}</p>
<h2>${L("题型和真考一样", "The real test's item types")}</h2>
<ul>${HUB_GROUPS.map(([g, z, e]) => `<li><b>${L(z, e)}</b>${L("：", ": ")}${typesOf(g)}</li>`).join("")}</ul>
<p>${L("括号里是只在部分级别出现的题型。题目全部原创，格式、长度和难度按各级别真题设计。", "Brackets mark item types that only some levels have. Every question is original, written to each level's format, length and difficulty.")}</p>
<h2>${L("怎么用", "How it works")}</h2>
<p>${L("选好级别后，可以做「今日练习」（每天一组，各部分混合），也可以按题型专练。每题答完马上判分：正确答案为什么对、每个错误选项错在哪里都有解析，语法题还链到讲这个语法点的课。答错、点了「不会」或标为猜的题进错题本，系统会自动安排复习：复习时答对，隔 3 天、再隔 7 天各考一次，都答对才移出。进度保存在这个浏览器里；登录后可以在手机和电脑之间同步。", "Pick a level, then do the daily set (a short mix of every part) or drill one item type. Each answer is marked at once, with why the right option is right and where each wrong one goes wrong; grammar questions link to the lesson that teaches the point. Questions you miss, mark “I don’t know” or flag as a guess go to a review list, and their review is scheduled for you: right at review, a question is asked again after 3 days and then after 7 more, and leaves the list once all are right. Progress stays in this browser; sign in to sync it between phone and computer.")}</p>
<h2>${L("选哪个级别", "Which level is yours")}</h2>
<p>${L("JLPT 官方对各级别的描述（概括）：", "How the JLPT describes each level (summarised):")}</p>
<ul>${HUB_LEVELS.map((l) => `<li><b>${l}</b> — ${LEVEL_CAN_DO(L)[l]}</li>`).join("")}</ul>
<p>${L("拿不准的话，先在比目标低一级的页面做一组今日练习：大部分都能答对，就往上一级。", "Not sure? Do a daily set one level below your goal; if you get most of it right, move up a level.")}</p>
</section>`;
  };
  // Someone who has answered nothing yet (2026-12-28: 131 came from a post, three in four stopped at this page):
  // one button that starts the first questions; HUB_PROGRESS_JS takes it away once there are answers.
  const hubFirst = (en) => {
    const L = (zh, e) => (en ? e : zh), go = (l, cls, text) => `<a${cls} data-cta="hub-${l.toLowerCase()}" href="${SITE_PATH}${l.toLowerCase()}-practice/#start=daily">${text}</a>`;
    return `<div class="go-lv hub-first" id="hub-first"><p><b>${L("第一次来？先做几题试试", "New here? Try a few questions")}</b><span>${L("不用注册，每题答完就有解析。", "No sign-up. Every answer is explained.")}</span></p>
      ${go("N5", ' class="go-main"', L(`从 N5 开始，做 ${QUIZ_SET_SIZE} 题`, `Start with N5: ${QUIZ_SET_SIZE} questions`))}
      <p class="hub-first-lv"><span>${L("学过一些？", "Know some already?")}</span>${["N4", "N3", "N2", "N1"].map((l) => go(l, "", l)).join("")}</p></div>`;
  };
  for (const lang of PAGE_LANGS) {
    const en = lang.code === "en";
    const v = langVariant("practice", lang);
    const m = { ...hubMeta[lang.code], ogImage: "practice/og-image.png", body: `${hubFirst(en)}<div class="table-scroll"><table class="hub-table"><tbody>${["N5", "N4", "N3", "N2", "N1"].map((l) => hubRow(l, en)).join("")}</tbody></table></div>
      <script>${HUB_PROGRESS_JS}</script>
      <p class="hub-listen">${en
        ? ckLevels.length ? `🎧 <b><a href="${SITE_PATH}listening/">Listening practice for every level</a>.</b> For real Japanese, the <a href="${podcastUrl(true, "practice-hub")}" target="_blank">Japanese Daily News podcast</a> has a real Japanese news story every day, with transcripts.` : `🎧 <b>Listening questions are planned, not built yet.</b> If you want them, <a href="#feedback" class="fb-open">say so</a> — demand decides what comes first. Meanwhile the <a href="${podcastUrl(true, "practice-hub")}" target="_blank">Japanese Daily News podcast</a> has a real Japanese news story every day, with transcripts.`
        : ckLevels.length ? `🎧 <b><a href="${SITE_PATH}listening/">各级别的听力练习</a>。</b>想听真实的日语，可以用 <a href="${podcastUrl(false, "practice-hub")}" target="_blank">Japanese Daily News 播客</a>练听力（每天一则日语新闻，附原文和中文翻译）。` : `🎧 <b>听力题在规划中，还没做。</b>想要的话<a href="#feedback" class="fb-open">告诉我们</a>，想要的人多就先做。现在可以先用 <a href="${podcastUrl(false, "practice-hub")}" target="_blank">Japanese Daily News 播客</a>练听力（每天一则日语新闻，附原文和中文翻译）。`}</p>
      <p class="hub-listen">${en ? `By section: <a href="${SITE_PATH}listening/">listening</a> · <a href="${SITE_PATH}reading/">reading</a> · <a href="${SITE_PATH}vocabulary/">vocabulary</a> · <a href="${SITE_PATH}mock-test/">mock tests</a>. 💡 Tips: <a href="${SITE_PATH}jlpt-vocabulary-grammar-tips/">vocabulary &amp; grammar</a> · <a href="${SITE_PATH}jlpt-reading-tips/">reading</a> · <a href="${SITE_PATH}jlpt-listening-tips/">listening</a>. 📄 <a href="${SITE_PATH}jlpt-past-papers/">JLPT past papers (official, free)</a>.` : `按部分练：<a href="${SITE_PATH}listening/">听力</a> · <a href="${SITE_PATH}reading/">阅读</a> · <a href="${SITE_PATH}vocabulary/">词汇</a> · <a href="${SITE_PATH}mock-test/">模拟题</a>。💡 做题技巧：<a href="${SITE_PATH}jlpt-vocabulary-grammar-tips/">文字词汇与语法</a> · <a href="${SITE_PATH}jlpt-reading-tips/">阅读</a> · <a href="${SITE_PATH}jlpt-listening-tips/">听力</a>。📄 <a href="${SITE_PATH}jlpt-past-papers/">JLPT 真题（官方免费）</a>。`}</p>` };
    const hubSchema = JSON.stringify([
      { "@context": "https://schema.org", "@type": "CollectionPage", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans", isPartOf: { "@type": "WebSite", name: "jpnotes.dev", url: SITE }, provider: { "@id": `${SITE}#org` }, isAccessibleForFree: true },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] },
    ]);
    writeLangPage("practice", lang, localizePage(renderQuiz(lang, { ...m, about: practiceHubAbout(en), schema: hubSchema }, v, "", null), lang, localizedPageIds));
  }
  quizPageIds.push("practice");
  // /listening/: the one page for "jlpt listening practice" with no level in the
  // query. The level pages stay the ones with the questions.
  if (ckLevels.length) {
    const ckStats = (level) => {
      const b = quizBundles[level], types = Object.keys(b.practice.types).filter((k) => b.practice.types[k].g === "choukai");
      const qs = b.practice.questions.filter((q) => types.includes(q.type));
      return { types, qs: qs.length, recs: new Set(qs.map((q) => q.passage || q.id)).size, minutes: QUIZ_MOCK[level].sections.find((x) => x.listening).minutes, min: QUIZ_MOCK[level].listening.min, max: QUIZ_MOCK[level].listening.max, mock: b.mocks.length > 0 };
    };
    const stats = Object.fromEntries(ckLevels.map((l) => [l, ckStats(l)]));
    const total = Object.values(stats).reduce((a, x) => a + x.recs, 0);
    const allTypes = [...new Set(ckLevels.flatMap((l) => stats[l].types))];
    const ORDER = ["N5", "N4", "N3", "N2", "N1"].filter((l) => stats[l]);
    const row = (level, L) => {
      const x = stats[level], lv = level.toLowerCase();
      return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-listening/"><b>${L("听力练习", "Listening practice")}</b><span>${L(`${x.recs} 段录音 · ${x.types.length} 种题型`, `${x.recs} recordings · ${x.types.length} item types`)}</span></a></td>
      <td>${x.mock ? `<a class="hub-go" href="${SITE_PATH}${lv}-mock-test/"><b>${L("模拟题", "Mock test")}</b><span>${L("听力在最后一场", "Listening is the last sitting")}</span></a>` : ""}</td></tr>`;
    };
    const about = (L) => `${tipsLink("jlpt-listening-tips", L, "听力做题技巧：每种题型先看什么、听什么，常见陷阱", "Listening tips: what to read first and listen for in each item type, and the usual traps")}<p class="hub-listen">🎧 <b><a href="${SITE_PATH}grammar-audio/">${L("语法听读：N5–N1 每个语法点带例句朗读，可以当播客连播", "Grammar audio: every N5–N1 grammar point read aloud with examples, playable like a podcast")}</a></b></p><section class="quiz-about">
<h2>${L("这里能练什么", "What you get")}</h2>
<ul>
<li>${L(`${total} 段原创录音，覆盖 N5 到 N1 的全部听力题型。`, `${total} original recordings, covering every listening item type from N5 to N1.`)}</li>
<li>${L("答完看带振假名和翻译的原文，每一句都能单独重播。", "After answering, read a transcript with furigana and a translation, and replay any line on its own.")}</li>
<li>${L("每个选项都有解析：为什么对，错的选项错在哪里。", "Every option is explained: why the answer is right and where each wrong one goes wrong.")}</li>
<li>${L("完全免费，不用注册，打开网页就能练。", "Completely free, with no sign-up. It runs in your browser.")}</li>
</ul>
<h2>${L("JLPT 听力有哪些题型", "JLPT listening item types")}</h2>
<table><tr><th>${L("题型", "Item type")}</th><th>${L("级别", "Levels")}</th></tr>${allTypes.map((k) => `<tr><td>${L(QUIZ_TYPES[k].zh, QUIZ_TYPES[k].en)} · ${QUIZ_TYPES[k].ja}</td><td>${ORDER.filter((l) => stats[l].types.includes(k)).join(" ")}</td></tr>`).join("")}</table>
<h2>${L("各级别的听力有什么不同", "How listening differs by level")}</h2>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th><th>${L("语速", "Speed")}</th><th>${L("考试时长", "Time on the test")}</th><th>${L("听力最低分", "Minimum score")}</th><th>${L("这里的录音", "Recordings here")}</th></tr>${ORDER.map((l) => `<tr><td>${l}</td><td>${listeningPace(L)[l]}</td><td>${L(`约 ${stats[l].minutes} 分钟`, `about ${stats[l].minutes} min`)}</td><td>${stats[l].min} / ${stats[l].max}</td><td><a href="${SITE_PATH}${l.toLowerCase()}-listening/">${L(`${stats[l].recs} 段 · ${stats[l].qs} 题`, `${stats[l].recs} · ${stats[l].qs} questions`)}</a></td></tr>`).join("")}</table></div>
<p>${L("总分过线还不够，听力低于最低分同样不合格，所以听力要单独准备。", "A passing total isn't enough: scoring below the listening minimum fails the test, so listening needs its own practice.")}</p>
<h2>${L("适合谁", "Who it's for")}</h2>
<p>${L("主要是准备 JLPT 的人：选你要考的级别，把每种听力题型都练到，再用模拟题按真考节奏做一遍。也适合想提高听力、但还听不太懂日剧和新闻的人：N4、N3 的对话语速稍慢、说得清楚，答完能对着原文逐句重听，比直接听原声材料容易起步。级别拿不准，就从低一级开始：大部分能听懂再往上。", "Mainly for people preparing for the JLPT: pick the level you're taking, cover every listening item type, then sit a mock test at the real pace. It also suits anyone who wants better listening but can't yet follow dramas or the news: the N4 and N3 dialogues are a little slower and clearly spoken, and after answering you can replay them line by line against the transcript — an easier start than native material. Unsure of your level? Start one below and move up once you follow most of it.")}</p>
<h2>${L("怎么练", "How to practise")}</h2>
<ol>
<li>${L("选你要考的级别。听一遍就作答，和真考一样。", "Pick the level you're taking. Listen once and answer, as on the real test.")}</li>
<li>${L("看原文，找出没听出来的地方，单句重播，跟着读。", "Read the transcript, find what you missed, replay those lines and read along.")}</li>
<li>${L("答错或猜对的题进错题本，系统会自动安排复习。", "Questions you miss or guess go on a review list, and their review is scheduled for you.")}</li>
<li>${L("考前用模拟题完整做一遍，练习时间分配和作答节奏。", "Before the exam, take a full mock test to practise timing and pacing.")}</li>
</ol>
<h2>${L("常见问题", "Questions")}</h2>
<dl>
<dt>${L("免费吗？要注册吗？", "Is it free? Do I need an account?")}</dt><dd>${L("完全免费，不用注册。进度保存在这个浏览器里。", "It's free, with no sign-up. Progress stays in this browser.")}</dd>
<dt>${L("录音是真题吗？", "Are these past-paper recordings?")}</dt><dd>${L("不是。剧本全部原创，题型、长度和语速按各级别真题设计；声音由 AI 语音合成（Google Gemini），每段都检查过读音和说话人。", "No. Every script is original, written to each level's formats, length and speed; the voices are AI speech (Google Gemini), and every recording was checked for readings and speakers.")}</dd>
<dt>${L("手机上能用吗？", "Does it work on a phone?")}</dt><dd>${L("可以，用手机浏览器打开就行，不用下载 App。", "Yes. Open it in your phone's browser; there's no app to install.")}</dd>
<dt>${L("可以下载 MP3 吗？", "Can I download the MP3s?")}</dt><dd>${L("目前只能在线播放；打开过的录音会缓存，之后网络不好也能放。", "Not for now. They play online, and recordings you've opened are cached so they still play on a weak connection.")}</dd>
<dt>${L("想听真实的日语？", "Want real-world Japanese too?")}</dt><dd>${L(`可以配合两档播客：<a href="${podcastUrl(false, "listening-hub")}" target="_blank">Japanese Daily News</a>（N5–N3），每天一则日语新闻，逐句讲解，附原文和翻译；<a href="${podcastUrl(false, "listening-hub", null, "nihongo")}" target="_blank">日本語で聞くニュース</a>（N3–N2），全日语，新闻读一遍再用日语讲解。`, `Pair it with two podcasts: <a href="${podcastUrl(true, "listening-hub")}" target="_blank">Japanese Daily News</a> (N5–N3), a Japanese news story every day explained sentence by sentence, with a transcript and translation; and <a href="${podcastUrl(true, "listening-hub", null, "nihongo")}" target="_blank">日本語で聞くニュース</a> (N3–N2), all in Japanese: the news read and then talked through.`)}</dd>
</dl>
</section>`;
    const ckHubMeta = {
      en: {
        title: "JLPT Listening Practice: Free N5–N1 Audio with Transcripts",
        desc: `Free JLPT listening practice website: ${total} original recordings from N5 to N1, every item type, with transcripts, translations and explanations. No sign-up.`,
        h1: "JLPT Listening Practice", crumb: "Listening", nav: "",
        lead: "Choose your level. Listen, answer, then read the transcript and see why each option is right or wrong.",
      },
      zh: {
        title: "JLPT 听力练习网站 - N5 到 N1 免费在线听力题，带音频和原文",
        desc: `免费 JLPT（日檢）听力练习网站：N5 到 N1 共 ${total} 段原创录音，覆盖全部听力题型，带原文、翻译和解析，打开即用，无需注册。`,
        h1: "JLPT 听力练习", crumb: "听力", nav: "",
        lead: "选择你的级别。听完作答，再看原文和每个选项为什么对、为什么错。",
      },
    };
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", L = (zh, e) => (en ? e : zh), v = langVariant("listening", lang);
      const m = ckHubMeta[lang.code];
      writeLangPage("listening", lang, localizePage(renderQuiz(lang, {
        ...m, ogImage: "listening/og-image.png",
        body: `<div class="table-scroll"><table class="hub-table"><tbody>${ORDER.map((l) => row(l, L)).join("")}</tbody></table></div>`,
        about: about(L),
        schema: JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans", educationalLevel: "JLPT N5–N1", isAccessibleForFree: true, learningResourceType: "Listening practice", about: { "@type": "Thing", name: "Japanese language" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    quizPageIds.push("listening");
  }

  // /reading/, /vocabulary/, /mock-test/: level-less hubs like /listening/, for
  // "jlpt reading practice" style searches and the sidebar's 做题 group.
  const ORDER5 = ["N5", "N4", "N3", "N2", "N1"].filter((l) => quizBundles[l]);
  const subStats = (level, group) => {
    const b = quizBundles[level], types = Object.keys(b.practice.types).filter((k) => b.practice.types[k].g === group);
    const qs = b.practice.questions.filter((q) => types.includes(q.type));
    return { types, qs: qs.length, passages: new Set(qs.map((q) => q.passage).filter(Boolean)).size };
  };
  const hubPage = (id, metaBy, rowsFor, aboutFor, resourceType) => {
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", L = (zh, e) => (en ? e : zh), v = langVariant(id, lang), m = metaBy[lang.code];
      writeLangPage(id, lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: `${id}/og-image.png`,
        body: `<div class="table-scroll"><table class="hub-table"><tbody>${ORDER5.map((l) => rowsFor(l, L)).join("")}</tbody></table></div>`,
        about: aboutFor(L),
        schema: JSON.stringify([
          { "@context": "https://schema.org", "@type": "LearningResource", name: m.h1, description: m.desc, url: v.url, inLanguage: en ? "en" : "zh-Hans", educationalLevel: "JLPT N5–N1", isAccessibleForFree: true, learningResourceType: resourceType, about: { "@type": "Thing", name: "Japanese language" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] },
        ]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    quizPageIds.push(id);
    console.log(`  Generated dist/${id}/ (hub)`);
  };

  {
    const st = Object.fromEntries(ORDER5.map((l) => [l, subStats(l, "dokkai")]));
    const total = ORDER5.reduce((a, l) => a + st[l].passages, 0);
    hubPage("reading", {
      en: { title: "JLPT Reading Practice Online — Free N5 to N1 with Translations", desc: `Free JLPT reading practice: ${total} original passages from N5 to N1 in every test format, with full translations and every option explained. No sign-up.`, h1: "JLPT Reading Practice", crumb: "Reading", lead: "Choose your level. Read, answer, then see why each option is right or wrong and read the full translation." },
      zh: { title: "JLPT 阅读练习 - N5 到 N1 免费在线阅读题，带全文翻译", desc: `免费 JLPT（日檢）阅读在线练习：N5 到 N1 共 ${total} 篇原创文章，覆盖全部阅读题型，带全文翻译和逐项解析，打开即用，无需注册。`, h1: "JLPT 阅读练习", crumb: "阅读", lead: "选择你的级别。读完作答，再看每个选项为什么对、为什么错，以及全文翻译。" },
    }, (level, L) => { const x = st[level], lv = level.toLowerCase(); return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-reading/"><b>${L("阅读练习", "Reading practice")}</b><span>${L(`${x.passages} 篇文章 · ${x.qs} 题`, `${x.passages} passages · ${x.qs} questions`)}</span></a></td>
      <td class="hub-types">${typeNames(x.types, L)}</td></tr>`; },
    (L) => `${tipsLink("jlpt-reading-tips", L, "阅读做题技巧：每篇花多少时间、先看题还是先看文章", "Reading tips: time per passage, and whether to read the question first")}<section class="quiz-about">
<h2>${L("这里能练什么", "What you get")}</h2>
<ul>
<li>${L(`${total} 篇原创文章，覆盖 N5 到 N1 的全部阅读题型：短文、中文、长文、综合理解、论点理解、信息检索。`, `${total} original passages covering every reading format from N5 to N1: short, mid-length and long passages, comparison, argument and information retrieval.`)}</li>
<li>${L("答完看每个选项的解析和全文翻译。", "After answering, every option is explained and the whole passage is translated.")}</li>
<li>${L("答错的题进错题本，系统会自动安排复习。", "Questions you miss go on a review list, and their review is scheduled for you.")}</li>
</ul>
<h2>${L("各级别的阅读有什么不同", "How reading differs by level")}</h2>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th><th>${L("考试时间", "Time on the test")}</th><th>${L("振假名", "Furigana")}</th><th>${L("计分", "Scored")}</th><th>${L("这里的题", "Here")}</th></tr>${ORDER5.map((l) => {
      const cfg = QUIZ_MOCK[l], sit = cfg.sections.find((x) => x.types.includes("short")) || cfg.sections[cfg.sections.length - 2];
      const fu = l === "N5" || l === "N4" ? L("有", "Yes") : l === "N3" ? L("只标基础汉字以外的词", "Only on less common kanji") : L("没有", "None");
      return `<tr><td>${l}</td><td>${L(`和${cfg.sections.length > 2 ? "语法" : "文字词汇、语法"}共用 ${sit.minutes} 分钟`, `${sit.minutes} min shared with ${cfg.sections.length > 2 ? "grammar" : "vocabulary and grammar"}`)}</td><td>${fu}</td><td>${cfg.scoring.length > 1 ? L("单独一科", "On its own") : L("和言语知识合并", "With language knowledge")}</td><td><a href="${SITE_PATH}${l.toLowerCase()}-reading/">${L(`${st[l].passages} 篇 · ${st[l].qs} 题`, `${st[l].passages} passages · ${st[l].qs} questions`)}</a></td></tr>`;
    }).join("")}</table></div>
<p>${L("阅读和语法在同一场考，时间要自己分配；文章越往上越长、越抽象。练习时可以先不计时，把每种题型的读法练熟，再用模拟题按真考时间做。答完一篇的最后一题后看全文翻译，对照找出读错的句子；短文、中篇和长篇还能听全文朗读。", "Reading shares its sitting with grammar, so you divide the time yourself, and the passages grow longer and more abstract at each level. Practise untimed at first until each item type feels familiar, then take a mock test at the real pace. After the last question on a passage, read the full translation to find the sentences you misread; short, mid-length and long passages can also be played aloud.")}</p>
<p>${L("适合准备 JLPT 的人，也适合想用短文章练阅读的人：从 N5、N4 带振假名的短文开始，能读懂大部分再往上。", "For JLPT candidates, and for anyone who wants short texts to build reading: start with the furigana passages of N5 and N4, and move up once you follow most of them.")}</p>
<h2>${L("常见问题", "Questions")}</h2>
<dl>${faqFree(L)}
<dt>${L("阅读有最低分吗？", "Is there a minimum score for reading?")}</dt><dd>${L("N3 到 N1 的阅读单独计分，低于 19/60 即使总分过线也不合格；N4、N5 的阅读和文字词汇、语法合在一起计分。", "From N3 to N1 reading is scored on its own, and below 19/60 fails the test even with a passing total; at N4 and N5 it shares a score with vocabulary and grammar.")}</dd>
</dl>
</section>`, "Reading practice");
  }

  {
    const st = Object.fromEntries(ORDER5.map((l) => [l, subStats(l, "moji")]));
    const total = ORDER5.reduce((a, l) => a + st[l].qs, 0);
    hubPage("vocabulary", {
      en: { title: "JLPT Vocabulary Practice Online — Free N5 to N1 Kanji & Word Questions", desc: `Free JLPT vocabulary practice: ${total} exam-style questions from N5 to N1 on kanji readings, writing, word choice and usage, every option explained. No sign-up.`, h1: "JLPT Vocabulary Practice", crumb: "Vocabulary", lead: "Choose your level. Kanji readings, writing, word choice and usage, each with an explanation for every option." },
      zh: { title: "JLPT 词汇练习 - N5 到 N1 文字词汇在线做题，附解析", desc: `免费 JLPT（日檢）文字词汇在线练习：N5 到 N1 共 ${total} 道仿真题，覆盖汉字读音、汉字写法、选词和用法，每个选项都有解析，无需注册。`, h1: "JLPT 词汇练习", crumb: "词汇", lead: "选择你的级别。汉字读音、写法、选词、用法，每个选项都有解析。" },
    }, (level, L) => { const x = st[level], lv = level.toLowerCase(); return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-vocabulary/"><b>${L("词汇练习", "Vocabulary practice")}</b><span>${L(`${x.qs} 题 · ${x.types.length} 种题型`, `${x.qs} questions · ${x.types.length} types`)}</span></a></td>
      ${(() => {   // the level's vocabulary list (words the real tests asked) when its track in this language exists
        const f = path.join(ROOT, "questions", "vocab-list", `${lv}.json`), vl = fs.existsSync(f) && JSON.parse(fs.readFileSync(f, "utf-8"));
        return vl && vl.tracks[L("zh", "en")]
          ? `<td><a class="hub-go" href="${SITE_PATH}${lv}-vocabulary-list/"><b>${L("📚 高频词汇", "📚 Vocabulary list")}</b><span>${L(`真题考过的 ${vl.items.length} 个词 · 朗读`, `${vl.items.length} words from real tests · audio`)}</span></a></td>`
          : `<td><a class="hub-go" href="${SITE_PATH}${lv}-cards/"><b>${L("语法卡片", "Grammar flashcards")}</b><span>${L("每个语法点一张", "one per grammar point")}</span></a></td>`;
      })()}</tr>`; },
    (L) => `${tipsLink("jlpt-vocabulary-grammar-tips", L, "文字词汇与语法做题技巧：读音陷阱、用法题、排序题★", "Vocabulary & grammar tips: reading traps, usage items, sentence order ★")}<section class="quiz-about">
<h2>${L("这里能练什么", "What you get")}</h2>
<ul>
<li>${L(`${total} 道原创文字词汇题，题型和真考一致：汉字读音、汉字写法、构词、选词填空、近义替换、用法。`, `${total} original vocabulary questions in the real test's item types: kanji reading, writing, word formation, word in context, paraphrase and usage.`)}</li>
<li>${L("和真考一样，题目不标振假名。答完看每个选项为什么对、为什么错。", "As on the real test, no furigana on the questions. After answering, see why each option is right or wrong.")}</li>
<li>${L("语法题在各级别的「练习题」里；语法卡片按课复习每个语法点。", "Grammar questions are in each level's practice page; the flashcards drill every grammar point by lesson.")}</li>
</ul>
<h2>${L("各级别有哪些题", "Questions per level and item type")}</h2>
${(() => {
      const keys = Object.keys(QUIZ_TYPES).filter((k) => QUIZ_TYPES[k].g === "moji" && ORDER5.some((l) => st[l].types.includes(k)));
      const n = (l, k) => quizBundles[l].practice.questions.filter((q) => q.type === k).length;
      return `<div class="table-scroll"><table><tr><th>${L("题型", "Item type")}</th>${ORDER5.map((l) => `<th><a href="${SITE_PATH}${l.toLowerCase()}-vocabulary/">${l}</a></th>`).join("")}</tr>${keys.map((k) => `<tr><td>${L(QUIZ_TYPES[k].zh, QUIZ_TYPES[k].en)} · <span lang="ja">${QUIZ_TYPES[k].ja}</span></td>${ORDER5.map((l) => `<td>${st[l].types.includes(k) ? n(l, k) : "—"}</td>`).join("")}</tr>`).join("")}</table></div>`;
    })()}
<p>${L("「—」表示这个级别的真考没有这种题型。汉字读音和写法考的是认字；选词填空、同义句和用法考的是词的意思和搭配，越往上占比越大。", "“—” means the level's real test has no such item. Kanji reading and writing test whether you know the characters; word in context, paraphrase and usage test meaning and collocation, and weigh more at higher levels.")}</p>
<h2>${L("怎么用", "How it works")}</h2>
<p>${L("每天做一组，或者只练一种题型（比如只练汉字读音）。答完马上看每个选项为什么对、为什么错。题目里不认识的词可以点开看读音和意思，加入生词本；生词本用单词卡按 1、3、7、14、30 天的间隔复习。答错的题进错题本，系统会自动安排复习。", "Do a daily set, or drill one item type — kanji readings only, say. After each answer, see why every option is right or wrong. Tap a word you don't know in the question to see its reading and meaning and add it to your word list, which you review with flashcards at 1, 3, 7, 14 and 30 days. Questions you miss go on a review list, and their review is scheduled for you.")}</p>
<p>${L("适合考前补文字词汇的人：这部分题多、每题只有一个词或一句话，做得快才能把时间留给阅读。也适合想检验自己某个级别词汇量的人。", "For anyone shoring up vocabulary before the exam: it's many short items, and answering them quickly leaves time for reading. It also works as a check on your vocabulary at a level.")}</p>
<h2>${L("常见问题", "Questions")}</h2>
<dl>${faqFree(L)}</dl>
</section>`, "Practice questions");
  }

  {
    const withMock = ORDER5.filter((l) => quizBundles[l].mocks.length);
    if (withMock.length) hubPage("mock-test", {
      en: { title: "JLPT Mock Test Online — Free Timed N5 to N1 Practice Tests with Scores", desc: "Free timed JLPT mock tests from N5 to N1 in the real format, listening included: an estimated score against the pass marks and every question explained. No sign-up.", h1: "JLPT Mock Tests", crumb: "Mock tests", lead: "A full test in the real order and timing. No answers until you submit; then an estimated score per section against the pass marks." },
      zh: { title: "JLPT 模拟题在线测试 - N5 到 N1 免费计时模考，交卷估分", desc: "免费 JLPT（日檢）在线模拟考：N5 到 N1，按真题结构和时间计时，含听力，交卷后估算分数、对照合格线，每道题都有解析，无需注册。", h1: "JLPT 模拟题", crumb: "模拟题", lead: "按真考的顺序和时间完整做一套。交卷前不显示答案；交卷后按科目估分，对照合格线。" },
    }, (level, L) => { const b = quizBundles[level], lv = level.toLowerCase(), cfg = QUIZ_MOCK[level];
      if (!b.mocks.length) return `<tr class="hub-soon"><th scope="row"><span class="level-tag">${level}</span></th><td colspan="2">${L("准备中", "Coming soon")}</td></tr>`;
      const minutes = b.mocks[0].test.sections.reduce((a, x) => a + x.minutes, 0);
      return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-mock-test/"><b>${L("模拟题", "Mock test")}</b><span>${L(`${b.mocks.length} 套 · ${minutes} 分钟`, `${b.mocks.length} test${b.mocks.length > 1 ? "s" : ""} · ${minutes} min`)}</span></a></td>
      <td class="hub-types">${L(`合格线 ${cfg.pass}/180`, `Pass mark ${cfg.pass}/180`)}</td></tr>`; },
    (L) => `<section class="quiz-about">
<h2>${L("模拟题和练习题有什么不同", "How a mock test differs from practice")}</h2>
<ul>
<li>${L("题目不在练习题库里，按真考的科目顺序出题，每一科单独计时，听力在最后一场。", "The questions aren't in the practice bank. Sections come in the real order, each timed on its own, with listening last.")}</li>
<li>${L("交卷后才显示答案：估算各科得分，对照总分合格线和每科最低分，再逐题看解析。", "Answers appear only after you submit: an estimated score per section against the pass mark and each section's minimum, then every question explained.")}</li>
<li>${L("新的一套审完、录好音后会加在这里。", "New sets are added here once they have been reviewed and recorded.")}</li>
</ul>
<h2>${L("考前怎么用", "How to use them before the exam")}</h2>
<ol>
<li>${L("先用练习题按题型把薄弱的地方补上，再做模拟题。", "Shore up weak item types in practice first, then take a mock.")}</li>
<li>${L("一次做完整套，不暂停、不查词典，练时间分配。", "Do a whole set in one go, without pausing or a dictionary, to practise timing.")}</li>
<li>${L("交卷后看哪一科离最低分最近，回去专练那一科。", "After submitting, see which section is closest to its minimum and practise that.")}</li>
</ol>
<p>${L(`各部分的做题技巧：<a href="${SITE_PATH}jlpt-vocabulary-grammar-tips/">文字词汇与语法</a> · <a href="${SITE_PATH}jlpt-reading-tips/">阅读</a> · <a href="${SITE_PATH}jlpt-listening-tips/">听力</a>。考试安排：<a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月 JLPT 指南</a>。官方真题：<a href="${SITE_PATH}jlpt-past-papers/">JLPT 真题与官方样题（N5–N1 免费下载）</a>。`, `Tips for each part: <a href="${SITE_PATH}jlpt-vocabulary-grammar-tips/">vocabulary &amp; grammar</a> · <a href="${SITE_PATH}jlpt-reading-tips/">reading</a> · <a href="${SITE_PATH}jlpt-listening-tips/">listening</a>. Exam day: <a href="${SITE_PATH}jlpt-july-2027/">July 2027 JLPT guide</a>. Official tests: <a href="${SITE_PATH}jlpt-past-papers/">JLPT past papers and official sample tests (N5–N1, free)</a>.`)}</p>
<h2>${L("各级别的模拟题", "The mock tests by level")}</h2>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th><th>${L("套数", "Sets")}</th><th>${L("言语知识・阅读", "Vocabulary, grammar, reading")}</th><th>${L("听力", "Listening")}</th><th>${L("合格线", "Pass mark")}</th><th>${L("各科最低分", "Section minimums")}</th></tr>${withMock.map((l) => {
      const b = quizBundles[l], cfg = QUIZ_MOCK[l], t = b.mocks[0].test;
      const nl = t.sections.filter((x) => x.listening).reduce((a, x) => a + x.problems.reduce((c, p) => c + p.ids.length, 0), 0);
      const mr = t.sections.filter((x) => !x.listening), mMin = mr.reduce((a, x) => a + x.minutes, 0), lMin = t.sections.filter((x) => x.listening).reduce((a, x) => a + x.minutes, 0);
      const mins = [...cfg.scoring.map((x) => `${L(x.zh, x.en)} ${x.min}/${x.max}`), `${L("听力", "Listening")} ${cfg.listening.min}/${cfg.listening.max}`].join(L("；", "; "));
      return `<tr><td><a href="${SITE_PATH}${l.toLowerCase()}-mock-test/">${l}</a></td><td>${b.mocks.length}</td><td>${L(`${t.questions.length - nl} 题 · ${mMin} 分钟`, `${t.questions.length - nl} questions · ${mMin} min`)}</td><td>${nl ? L(`${nl} 题 · ${lMin} 分钟`, `${nl} questions · ${lMin} min`) : L("不含", "Not included")}</td><td>${cfg.pass}/180</td><td>${mins}</td></tr>`;
    }).join("")}</table></div>
<p>${L("题数和时间按每级的第一套算，结构和真考一致。合格要同时满足两条：总分达到合格线，并且每一科都不低于最低分——总分够了、某一科没过最低分，照样不合格。", "Question counts and times are for each level's first set, laid out like the real test. To pass you need both: a total at or above the pass mark, and every section at or above its minimum — a good total with one section under its minimum still fails.")}</p>
<p>${L("可以整套做，也可以只做其中一节。每节单独计时，时间到自动结束；作答中能前后翻题、改答案、给拿不准的题做标记，但不显示对错。听力和真考一样每段只放一次。可以暂停，离开页面超过 1 分钟也会自动暂停，暂停过的成绩记为“非正式”。适合考前几周、已经按题型练过一轮的人，用来检查时间够不够、哪一科最危险。还没开始系统练习的话，先去各级别的练习题。", "Take the whole test or a single section. Each section has its own clock and ends when time is up; meanwhile you can move back and forth, change answers and flag the ones you're unsure of, but nothing is marked. Listening plays each recording once, as on the day. You can pause, and leaving the page for over a minute pauses too; a paused attempt is marked informal. Best a few weeks before the exam, once you've worked through the item types in practice — to see whether your time holds out and which section is most at risk. If you haven't practised yet, start with the level's practice questions.")}</p>
<h2>${L("常见问题", "Questions")}</h2>
<dl>${faqFree(L)}
<dt>${L("估分准吗？", "How accurate is the score?")}</dt><dd>${L("只是粗略估计，所以给的是一个范围，不是一个分数：换一套同样难度的题，10 次里大约有 8 次会落在里面。真考用等化计分，不是按答对题数直接换算。", "It's a rough estimate, so you get a range, not one number: about 8 in 10 tests of the same difficulty would land in it. The real test uses scaled scoring, not a straight count of correct answers.")}</dd>
</dl>
</section>`, "Practice test");
  }

  // /grammar-audio/: the level-less page for "japanese grammar audio" searches;
  // the level pages (questions/grammar-audio/{lv}.json) hold the player.
  {
    const gaStats = Object.fromEntries(ORDER5.map((l) => {
      const f = path.join(ROOT, "questions", "grammar-audio", `${l.toLowerCase()}.json`);
      if (!fs.existsSync(f)) return [l, null];
      const ga = JSON.parse(fs.readFileSync(f, "utf-8"));
      gaExam(ga.items, l);
      return [l, { n: ga.items.length, lessons: new Set(ga.items.map((it) => it.lesson)).size, exam: ga.items.filter((it) => (it.exam || []).length).length, min: { en: Math.round(ga.tracks.en.duration / 60), zh: Math.round(ga.tracks.zh.duration / 60) } }];
    }));
    const gaLevels = ORDER5.filter((l) => gaStats[l]);
    const gaJaOn = fs.existsSync(path.join(ROOT, "questions", "grammar-audio", "src", "ja.json"));   // the 意思：日本語 switch on the level pages
    const total = gaLevels.reduce((a, l) => a + gaStats[l].n, 0);
    if (gaLevels.length) hubPage("grammar-audio", {
      en: { title: "JLPT Grammar Audio — Free N5 to N1 Grammar Read Aloud with Examples", desc: `Listen to all ${total} JLPT grammar points from N5 to N1: each pattern, its meaning in English and two example sentences with translations, read aloud. Free, no sign-up, works on your phone.`, h1: "JLPT Grammar Audio", crumb: "Grammar audio", lead: "Choose your level. Every grammar point is read as pattern → meaning → example → translation; play a whole level like a podcast, or one lesson or one line at a time." },
      zh: { title: "JLPT 语法听读 - N5 到 N1 语法朗读，带例句和翻译，免费", desc: `免费 JLPT 语法朗读：N5 到 N1 共 ${total} 个语法点，每个都按「语法 → 中文意思 → 例句 → 翻译」读出来，可以像播客一样连播，也能单句循环，无需注册。`, h1: "JLPT 语法听读", crumb: "语法听读", lead: "选择你的级别。每个语法点按「语法 → 意思 → 例句 → 翻译」朗读；可以整级连播，也可以只听一课、一句。" },
    }, (level, L) => { const x = gaStats[level], lv = level.toLowerCase();
      if (!x) return "";
      return `<tr><th scope="row"><span class="level-tag">${level}</span></th>
      <td><a class="hub-go" href="${SITE_PATH}${lv}-grammar-audio/"><b>${L("语法听读", "Grammar audio")}</b><span>${L(`${x.n} 个语法点 · ${x.lessons} 课 · 约 ${x.min.zh} 分钟`, `${x.n} grammar points · ${x.lessons} lessons · about ${x.min.en} min`)}</span></a></td>
      <td class="hub-types"><a href="${SITE_PATH}${lv}-cards/">${L("语法卡片", "Flashcards")}</a> · <a href="${SITE_PATH}${lv}-practice/">${L("练习题", "Practice")}</a></td></tr>`; },
    (L) => `<section class="quiz-about">
<h2>${L("每个语法点读什么", "What each grammar point sounds like")}</h2>
<ol>
<li>${L("语法本身（日语）", "The pattern, in Japanese")}</li>
<li>${L("意思：一句话说清楚，中文页用中文，英文页用英文", "Its meaning in one sentence, in the page's language")}</li>
<li>${L("两个例句（日语），每句后面跟它的翻译", "Two example sentences in Japanese, each followed by its translation")}</li>
</ol>
<p>${L("页面上同时列出接续方式和易混语法，还有课程里的更多例句。每个语法点都链接到详细讲解的课。", "The page also shows how each pattern attaches and what it gets confused with, plus more examples from the lessons. Every point links to the lesson that explains it.")}</p>
<h2>${L("怎么用", "How to use it")}</h2>
<ul>
<li>${L("通勤、散步时整级连播，当播客听，熟悉每个语法的声音。", "On the commute or a walk, play a whole level like a podcast to get used to how each pattern sounds.")}</li>
<li>${L("关掉「念翻译」只听日语，检查自己能不能马上听懂。", "Turn off the translations and listen to the Japanese alone, to check you understand it straight away.")}</li>
<li>${L("「遮住意思」后先自己说出意思，再点开核对。", "Hide the meanings, say each one yourself, then reveal it to check.")}</li>
<li>${L("听不熟的那一句用单句循环，跟着读几遍。", "Loop a line you don't know yet and shadow it a few times.")}</li>
</ul>
${((ex) => ex.length ? `<p>${L(`标着「真题考过 N 次」的语法在往年真题里出现过（${ex.map((l) => `${l} ${gaStats[l].exam} 个`).join("、")}），考前可以优先听。`, `Patterns marked "on the real test N×" have appeared on past tests (${ex.map((l) => `${l}: ${gaStats[l].exam}`).join(", ")}) — worth hearing first before the exam.`)}</p>` : "")(gaLevels.filter((l) => gaStats[l] && gaStats[l].exam))}
<h2>${L("播放器能做什么", "What the player does")}</h2>
<ul>
<li>${L("<b>播放方式：</b>整体连播、一句一停、单句循环、本课连播；点任意一行从那里开始。", "<b>Play modes:</b> play all, one line at a time, loop a line, or this lesson only; tap any line to start there.")}</li>
<li>${L("<b>朗读内容：</b>全部朗读、只读日语（语法和例句，不念意思和翻译）、只读例句；「念翻译」可以单独关掉。", "<b>What is read:</b> everything, Japanese only (patterns and examples, no meanings or translations), or examples only; “Read translations” switches off on its own.")}</li>
<li>${L("<b>自测：</b>「遮住意思」把意思和翻译模糊掉，鼠标移上去才显示。", "<b>Self-test:</b> “Hide meanings” blurs the meanings and translations until you point at them.")}</li>
${gaJaOn ? `<li>${L("<b>日语释义：</b>「意思：日本語」把每个语法点的意思换成一句简短的日语解释，带振假名（朗读不变）。", "<b>Japanese definitions:</b> “Meaning: 日本語” swaps each meaning for a short Japanese explanation with furigana (the audio stays the same).")}</li>` : ""}
<li>${L("<b>语速：</b>0.8× 到 1.5×；空格键播放 / 暂停，← → 上一句 / 下一句。播放时页面跟着当前这一句滚动。", "<b>Speed:</b> 0.8× to 1.5×; Space plays / pauses, ← → go to the previous / next line. The page scrolls along with the line being read.")}</li>
</ul>
<div class="table-scroll"><table><tr><th>${L("级别", "Level")}</th><th>${L("语法点", "Grammar points")}</th><th>${L("课", "Lessons")}</th><th>${L("时长", "Length")}</th><th>${L("真考出现过的", "Seen on past tests")}</th></tr>${gaLevels.map((l) => { const x = gaStats[l]; return `<tr><td><a href="${SITE_PATH}${l.toLowerCase()}-grammar-audio/">${l}</a></td><td>${x.n}</td><td>${x.lessons}</td><td>${L(`约 ${x.min.zh} 分钟`, `about ${x.min.en} min`)}</td><td>${x.exam || "—"}</td></tr>`; }).join("")}</table></div>
<p>${L("适合已经学过、想反复复习语法的人：碎片时间听一遍，比翻笔记省事；也适合考前快速过一遍整个级别。第一次学某个语法，最好先看课文里的接续说明和辨析，再用这里巩固。", "For learners who have met the grammar and want to keep it fresh: a run-through in spare minutes is easier than rereading notes, and a whole level makes a quick pre-exam review. Meeting a pattern for the first time? Read its lesson first — how it attaches, and how it differs from look-alikes — then use this to keep it.")}</p>
<h2>${L("常见问题", "Questions")}</h2>
<dl>
<dt>${L("免费吗？要注册吗？", "Is it free? Do I need an account?")}</dt><dd>${L("完全免费，不用注册，用手机浏览器打开就能听。", "It's free, with no sign-up. Open it in your phone's browser.")}</dd>
<dt>${L("是谁读的？", "Who is reading?")}</dt><dd>${L("AI 语音合成（Google Gemini）。每个日语例句都转写回文字核对过读音。", "AI speech (Google Gemini). Every Japanese example was transcribed back to text to check its reading.")}</dd>
<dt>${L("可以下载吗？", "Can I download it?")}</dt><dd>${L("目前只能在线播放。想离线复习可以用 <a href=\"" + SITE_PATH + "anki/\">Anki 卡组</a>。", "Not for now; it plays online. To review offline, use the <a href=\"" + SITE_PATH + "anki/\">Anki decks</a>.")}</dd>
</dl>
</section>`, "Audio");
  }
}

module.exports = { run };
