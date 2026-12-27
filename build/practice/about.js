const fs = require("fs");
const path = require("path");
const { TYPES: QUIZ_TYPES, MOCK: QUIZ_MOCK } = require("../../build-quiz");
const { ROOT, SITE_PATH, SUBSET_PAGES, SITE } = require("../config");
const { ICO_SVG } = require("../frame/page");
const { QS_JS, quizSamples, quizSamplesHtml, quizSampleSchema } = require("./samples");
const { gitLastModTime } = require("../text/dates");
const { podcastBlock } = require("../text/describe");
const { EN_TITLES, escT, JA_TITLES } = require("../text/titles");

// Readable text under each practice / mock / flashcard page (like a game
// page's "how to play" + FAQ): what the level's exam tests, how the page
// works, and links to every lesson of the level. Without it the pages are an
// empty app shell to a search engine. Figures come from MOCK and the bundles.
const listeningPace = (L) => ({ N5: L("比平时说话慢，一字一句很清楚", "slower than everyday speech, every word clear"), N4: L("稍慢、清楚", "a little slow and clear"), N3: L("接近自然语速，发音清楚", "close to natural speed, clearly spoken"), N2: L("自然语速，口语缩略多", "natural speed, with everyday contractions"), N1: L("自然语速，内容更长更抽象", "natural speed, longer and more abstract") });
// Schema: what the page is, and where it sits (Home › level › page).
const quizSchema = (level, kind, m, url, samples) => JSON.stringify([   // dateModified: when the level's questions last changed (the sitemap's date)
  { "@context": "https://schema.org", "@type": kind === "cards" ? "LearningResource" : "Quiz", name: m.h1, description: m.desc, url, inLanguage: m.lang,
    educationalLevel: `JLPT ${level}`, isAccessibleForFree: true, dateModified: gitLastModTime(kind === "cards" ? `grammar/${level}` : `questions/${level}`) || undefined, learningResourceType: kind === "mock" ? "Practice test" : kind === "cards" ? "Flashcards" : kind === "listening" ? "Listening practice" : "Practice questions",
    about: { "@type": "Thing", name: "Japanese language" }, provider: { "@type": "Organization", name: "jpnotes.dev", url: SITE }, ...(samples && samples.length ? { hasPart: samples } : {}) },
  { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: m.home, item: SITE },
    { "@type": "ListItem", position: 2, name: level, item: `${SITE}${level}/` },
    { "@type": "ListItem", position: 3, name: m.crumb, item: url }] },
]).replace(/</g, "\\u003c");
// Counts in titles ("800+ Free Questions"): the pages ranking above ours name
// their size (2026-11-27); rounded down so a few new questions don't churn titles.
const plus = (n) => (n >= 100 ? `${Math.floor(n / 50) * 50}+` : String(n));

function run(site) {
  const { lessonPages, ckLevels } = site;

  const quizAbout = (level, kind, en, bundle, samples) => {
    const L = (zh, e) => (en ? e : zh), cfg = QUIZ_MOCK[level], lv = level.toLowerCase();
    const tName = (k) => `${en ? QUIZ_TYPES[k].en : QUIZ_TYPES[k].zh} · ${QUIZ_TYPES[k].ja}`;
    const lessons = lessonPages.filter((l) => l.level === level && /^lesson\d+/.test(l.id));
    const lessonList = `<ul class="lesson-list">${lessons.map((l) => `<li><a href="${SITE_PATH}${l.id}/">${l.id.replace("lesson", "Lesson ")} — ${(en && escT(EN_TITLES[l.id])) || JA_TITLES[l.id] || l.id}</a></li>`).join("")}</ul>`;
    const minutes = cfg.sections.filter((x) => !x.listening).reduce((a, x) => a + x.minutes, 0);
    const ck = ckLevels.includes(level), ckSec = cfg.sections.find((x) => x.listening);
    const scoreRows = cfg.scoring.map((x) => `<tr><td>${en ? x.en : x.zh}</td><td>0–${x.max}</td><td>${x.min}</td></tr>`).join("")
      + `<tr><td>${L("听力", "Listening")}</td><td>0–${cfg.listening.max}</td><td>${cfg.listening.min}</td></tr>`;
    const split = cfg.scoring.length > 1;
    const format = `<h2>${L(`JLPT ${level} 考什么`, `What the JLPT ${level} tests`)}</h2>
<p>${L(`${level} 考言语知识（文字・词汇・语法）、阅读和听力。${split ? "计分分三科：言语知识、阅读、听力" : "计分分两科：言语知识和阅读合为一科，听力一科"}。言语知识和阅读${cfg.sections.length > 2 ? `分两场，共 ${minutes} 分钟` : `在同一场考，${minutes} 分钟`}，之后是听力。总分 180，合格要同时满足总分 ≥ ${cfg.pass}，以及每科不低于最低分：`,
  `The ${level} tests language knowledge (vocabulary and grammar), reading and listening. ${split ? "They are scored as three parts" : "They are scored as two parts: language knowledge and reading together, and listening"}. Language knowledge and reading ${cfg.sections.length > 2 ? `are two sittings, ${minutes} minutes in all` : `are one ${minutes}-minute sitting`}, then comes listening. Out of 180, you pass with a total of at least ${cfg.pass} and every part at or above its minimum:`)}</p>
<table><tr><th>${L("科目", "Part")}</th><th>${L("分数", "Score")}</th><th>${L("最低分", "Minimum")}</th></tr>${scoreRows}</table>`;
    // One line of technique per item type, and the guide that has the rest.
    // What the pages ranking above these had and ours didn't (2026-11-11).
    const TYPE_TIPS = {
      kanji: ["读画线汉字的读音。陷阱在长音和短音、促音「っ」、清音和浊音：先在心里读一遍，再看选项。", "Read the underlined kanji. The traps are long and short vowels, small っ and voiced sounds — say the word to yourself before you look at the options."],
      hyouki: ["给画线的假名选汉字。选项里是形近字或同音字，靠句子的意思来定。", "Pick the kanji for the underlined kana. The options are look-alike kanji or words with the same reading; the meaning of the sentence decides."],
      gokeisei: ["填前缀、后缀或复合词的一部分（再〜、〜化、〜的）。连同它常接的词一起记。", "Fill in a prefix, suffix or part of a compound (再〜, 〜化, 〜的). Learn each one together with the words it attaches to."],
      bunmyaku: ["选能填进空格的词。空格前后的词决定答案，所以背单词要连搭配的助词和动词一起背。", "Choose the word that fits the blank. The words right next to the blank decide it, so learn words with the particles and verbs they go with."],
      iikae: ["选和画线部分意思最接近的说法。看选项之前，先自己换一种说法。", "Choose the option closest in meaning to the underlined part. Put it in your own words before you read the options."],
      youhou: ["四个句子用了同一个词，只有一句自然。看它和什么搭配（主语、宾语、场合），不只看词典释义。", "Four sentences use the same word and one is natural. Check what the word combines with (subject, object, situation), not just its dictionary meaning."],
      bunpou: ["选能填进空格的语法。先看空格前后：前面是什么形（て形、辞书形、名词），往往能先排除一部分选项；剩下的再看意思。", "Choose the grammar that fits the blank. Look at what comes right before it (て-form, dictionary form, noun): that often rules out some options. Then decide by meaning."],
      joshi: ["填助词。看后面的动词要什么助词（〜に会う、〜を出る），再看空格前的词是地点、对象还是工具。", "Fill in the particle. Check which particle the verb takes (〜に会う, 〜を出る), then whether the word before the blank is a place, an object or a tool."],
      narabe: ["四块排成一句，答★那一格。先把能固定接在一起的两块连上，再看哪块能接句尾，最后通读一遍。", "Put four pieces in order and answer with the one on ★. Join the two that must go together, find the one that fits the end of the sentence, then read it through."],
      bunshou: ["一篇短文里有几个空格。选项单看都说得通，要看前后句的关系：接续词、指示词和句尾的说法。", "A short text with several blanks. Each option can look right alone; the sentences around it decide: connectives, これ / それ, and sentence endings."],
      short: ["一篇一问。先看问题；答案通常落在一句话上，多半靠近结尾。", "One question per text. Read the question first; the answer usually rests on a single sentence, often near the end."],
      mid: ["几道题按文章顺序出。画线部分和「これ・それ」指的是刚说过的内容，回到前一句去找。", "Several questions, in the order of the text. Underlined words and これ / それ point back to what was just said — reread the sentence before."],
      long: ["先扫一眼问题，再从头读一遍。题目顺着文章走，最后一题多半问作者最想说的话。", "Skim the questions, then read once from the top. The questions follow the text, and the last one usually asks for the writer's main point."],
      tougou: ["同一话题的两篇短文。先分别记下两人的立场，题目问的是相同点和不同点。", "Two texts on one topic. Note each writer's position first; the questions ask what they share and where they differ."],
      shuchou: ["一篇长的议论文。作者的主张多在最后一段，以及「しかし」这类转折词之后。", "A long opinion piece. The writer's claim tends to sit in the last paragraph and after contrast words such as しかし."],
      info: ["通知、时刻表或价目表。先看题目里的条件，只找符合条件的部分，不要通读；别漏掉「※」后面的注意事项。", "A notice, timetable or price list. Read the conditions in the question first and scan only for those — don't read the whole page, and check the notes marked ※."],
      kadai: level === "N5" || level === "N4"
        ? ["对话前先播问题：这个人接下来要做什么。计划会在对话里改变，听到最后，最后定下来的那件事多半就是答案。", "You hear the question before the talk: what will this person do next? Plans change as they speak — listen to the end; what gets settled last is usually the answer."]
        : ["对话前先播问题，问的多是「最先做什么」。盯住「まず」「先に」「〜てから」，不要只等最后的决定——在 N2・N1 真题里，最后的决定只在大约三分之一的题里是答案。", "You hear the question before the talk, and it usually asks what to do first. Listen for まず, 先に, 〜てから rather than waiting for the last decision — on N2 and N1 past papers the last decision was the answer in only about a third of items."],
      point: ["先播问题，并留时间看选项。只听被问的那一点（多半是理由），其余的放过。", "The question comes first and you get time to read the options. Listen for that one thing — usually a reason — and let the rest go."],
      gaiyou: ["事先不播问题，试卷上什么都不印。抓整体的话题或说话人的看法，不追细节。", "No question beforehand and nothing printed. Follow the overall topic or the speaker's opinion, not the details."],
      hatsuwa: ["看图和箭头：箭头指的人是说话的人。三个选项播出之前，先想他是在请求、提议还是道歉。", "Look at the picture and the arrow: the person with the arrow is the one speaking. Before the three options play, decide whether they are asking, offering or apologising."],
      sokuji: ["一句短话、三个回应，试卷上不印。马上决定，然后放下这题；重复了原句里某个词的选项常常是陷阱。", "One short line and three replies, nothing printed. Decide at once and let it go — an option that repeats a word from the line is often the trap."],
      ctougou: ["较长的对话或说明，常常要比较几个选择。边听边用表格记下每个选择的特点。", "Longer talks, often comparing several choices. Note each choice's features in a grid as you listen."],
    };
    const typeTips = (keys, slug, zh, e) => {
      const li = keys.filter((k) => TYPE_TIPS[k]).map((k) => `<li><b>${tName(k)}</b> — ${L(...TYPE_TIPS[k])}</li>`).join("");
      const more = fs.existsSync(path.join(ROOT, "grammar/guides", `${slug}.md`)) ? `<p>${L("完整的做法和例子：", "The full method, with examples: ")}<a href="${SITE_PATH}${slug}/">${L(zh, e)}</a>${L("。", ".")}</p>` : "";
      return li ? `<h2>${L("每种题型怎么做", "How to answer each item type")}</h2>\n<ul>${li}</ul>${more}` : "";
    };
    const officialQA = [L("哪里有官方样题？", "Where are the official sample questions?"), L(`JLPT 官网免费提供每个级别的样题（含听力录音和答案）：<a href="https://www.jlpt.jp/cn/samples/forlearners.html" rel="noopener">jlpt.jp 样题</a>。量不大，适合考前按真考时间完整做一遍；平时的练习用这里的题。`, `The JLPT site has a free sample paper for each level, with listening audio and answers: <a href="https://www.jlpt.jp/e/samples/forlearners.html" rel="noopener">jlpt.jp sample questions</a>. It is short — keep it for one timed run before the exam, and use the questions here for everyday practice.`)];
    const officialFaq = `<dt>${officialQA[0]}</dt><dd>${officialQA[1]}</dd>`;
    if (kind === "practice") {
      // The practice page's reading matter as one module, folded (aileen, 2026-12-19): a learner who
      // comes every day scrolls past none of it, and all of it stays in the HTML for a first
      // visitor and a crawler. Four parts, each a <details>; nothing is fetched on opening.
      const types = Object.entries(bundle.practice.types).map(([k]) => ({ k, n: bundle.practice.questions.filter((q) => q.type === k).length }));
      const total = bundle.practice.questions.length, allMin = cfg.sections.reduce((a, x) => a + x.minutes, 0), nS = (samples.match(/class="qs-item"/g) || []).length;
      const part = (k, ico, title, sub, body) => `<details class="q-gd" data-k="${k}"><summary><span class="q-gd-ic" aria-hidden="true">${ICO_SVG(ico)}</span><span class="q-gd-hd"><h3>${title}</h3><span class="q-gd-sub">${sub}</span></span><span class="q-gd-chev" aria-hidden="true">${ICO_SVG('<path d="m9 18 6-6-6-6"/>')}</span></summary><div class="q-gd-body">${body}</div></details>`;
      const row = (q, a) => `<details class="q-gd-row"><summary>${q}</summary><div class="q-gd-a">${a}</div></details>`;
      const early = Object.keys(bundle.practice.lessons || {}).filter((id) => !lessons.some((l) => l.id === id)).sort();
      const earlyHtml = early.length ? `<p>${L(`另外，下面这几课在更早的阶段提前教了 ${level} 的语法，它们的题也在这里：`, `These earlier lessons teach some ${level} grammar ahead of time; their questions are here too:`)}</p><ul class="lesson-list">${early.map((id) => `<li><a href="${SITE_PATH}${id}/">${id.replace("lesson", "Lesson ")} — ${(en && escT(EN_TITLES[id])) || JA_TITLES[id] || id}</a></li>`).join("")}</ul>` : "";
      const pSamples = `${nS ? `<p class="q-gd-lead">${L("从题库里抽的几道题：展开一种题型，点一个选项，马上看对错和解析。完整的练习在上面开始。", "A few questions from the bank: open a type, pick an option and see if it's right and why. Start the full practice above.")}</p>${samples}` : ""}
<h4>${L(`题库里的全部题型（${total} 道）`, `Every item type in the bank (${total} questions)`)}</h4>
<p>${ck ? L("考试的全部题型（含听力），题目原创，格式和真题一致：", "Every item type on the test, listening included, written from scratch in the real format:") : L("除听力外的全部题型，题目原创，格式和真题一致：", "Every item type on the test except listening, written from scratch in the real format:")}</p>
<ul class="q-gd-types">${types.map((t) => `<li>${tName(t.k)} — ${t.n}</li>`).join("")}</ul>`;
      const pExam = `<dl class="q-gd-stats"><div><dt>${L("总分", "Total")}</dt><dd>180</dd></div><div><dt>${L("合格分数", "Pass mark")}</dt><dd>${cfg.pass}</dd></div><div><dt>${L("考试时间", "Test time")}</dt><dd>${allMin}<small> ${L("分钟", "min")}</small></dd></div><div><dt>${L("计分科目", "Scored parts")}</dt><dd>${cfg.scoring.length + 1}</dd></div></dl>
<h4>${L("各科分数和最低分", "Score and minimum of each part")}</h4>
<table><tr><th>${L("科目", "Part")}</th><th>${L("分数", "Score")}</th><th>${L("最低分", "Minimum")}</th></tr>${scoreRows}</table>
<h4>${L("考试科目和时间", "Sittings and time")}</h4>
<table><tr><th>${L("场次", "Sitting")}</th><th>${L("时间", "Time")}</th></tr>${cfg.sections.map((x) => `<tr><td>${en ? x.en : x.zh}</td><td>${x.minutes} ${L("分钟", "min")}</td></tr>`).join("")}</table>
${format.replace(/^<h2>[\s\S]*?<\/h2>\n/, "").replace(/<table>[\s\S]*<\/table>$/, "").replace(/[：:]<\/p>\s*$/, L("。</p>", ".</p>"))}`;
      const faq = [
        [L("免费吗？要注册吗？", "Is it free? Do I need an account?"), L("完全免费，也不用注册。进度保存在这个浏览器里；想在手机和电脑之间同步，可以在右上角登录。", "It is free and needs no sign-up. Progress stays in this browser; sign in (top right) to sync it across your devices.")],
        [L("今日练习是什么？", "What is the daily set?"), L("每天一组，词汇、语法、阅读混着来。", "A short mixed set of vocabulary, grammar and reading each day.")],
        [L("可以只练一种题型吗？", "Can I drill one question type?"), L("可以。按题型练：专攻一种题型，比如排序题（★）或信息检索。", "Yes — practise by question type: drill one format, such as sentence order (★) or information retrieval.")],
        [L("答完能看到什么解析？", "What do I see after answering?"), L("答完立刻看正确答案为什么对、每个错误选项为什么错，并链到讲这个语法点的课文；还可以让 AI 针对你选的选项讲解。", "After each answer: why the right option is right and why each wrong one is wrong, with a link to the lesson that teaches the point — and an AI explanation of the option you picked.")],
        [L("错题本怎么用？", "How does the review list work?"), L("答错、点了「不会」或答对后点「其实是猜的」的题，都会进错题本，系统会自动安排复习：答错和不会的马上就可以复习，猜对的过一天。复习时答对，隔 3 天、再隔 7 天各考一次，都答对才移出；又答错就从头来。", "Questions you miss, mark “I don’t know”, or flag “I guessed” go on the list and their review is scheduled for you: a miss can be reviewed at once, a guess a day later. Right at review, a question is asked again after 3 days and then after 7 more, and leaves the list once all are right; a new miss starts it over.")],
        officialQA,
        [L("和真题有多像？", "How close is it to the real JLPT?"), L(`题型、题干格式和难度按 ${level} 真题设计，${level === "N5" || level === "N4" ? "语法和阅读带振假名" : "和真考一样不带振假名"}。题目全部原创，不是真题。`, `Item types, layout and difficulty follow the real ${level}; ${level === "N5" || level === "N4" ? "grammar and reading carry furigana, as on the test" : "there's no furigana, as on the test"}. All questions are original, not past papers.`)],
        [L("有听力吗？", "Is there listening?"), ck ? L("有。点播放听一段录音（可以重听），答完看带振假名和翻译的原文，每句都能单独重播。", "Yes. Play the recording (as often as you like), answer, then read the transcript with furigana and a translation, and replay any line on its own.") : L("还没有，听力题在规划中。", "Not yet; listening questions are planned.")],
        [L("想计时考一次？", "Want a timed run?"), bundle.mocks.length ? L(`做 <a href="${SITE_PATH}${lv}-mock-test/">${level} 模拟题</a>：按真考的结构和时间，交卷后估分。`, `Take the <a href="${SITE_PATH}${lv}-mock-test/">${level} mock test</a>: the real structure and timing, with an estimated score.`) : L("模拟题准备中。", "A mock test is on the way.")],
      ];
      const pMore = `<p class="q-gd-links">${lessons.length ? `<a href="${SITE_PATH}${lessons[0].id}/">${L(`${level} 语法课程 · 从第一课开始`, `${level} grammar course · start at the first lesson`)}</a>` : ""}<a href="${SITE_PATH}${level}/">${L(`${level} 学习总览`, `${level} overview`)}</a></p>
<h4>${L(`${level} 语法课文`, `${level} grammar lessons`)}</h4>
<p>${L(`每道语法题都对应下面某一课的一个语法点。完整清单见 <a href="${SITE_PATH}${level}/">${level} 总览</a>。`, `Every grammar question is tied to a grammar point in one of these lessons. Full list: <a href="${SITE_PATH}${level}/">${level} overview</a>.`)}</p>
${lessonList}${earlyHtml}`;
      return `<section class="quiz-about q-guide" id="guide"><h2>${L(`${level} 备考指南`, `${level} study guide`)}</h2>
<p class="q-guide-sub">${L("例题、考试信息和常见问题，用到的时候再展开。", "Sample questions, exam facts and common questions — open what you need.")}</p>
<div class="q-gd-list">
${part("samples", '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>', L("题型与例题", "Question types and samples"), L(`${nS ? `${nS} 道例题 · ` : ""}${types.length} 种题型 · ${total} 道`, `${nS ? `${nS} sample questions · ` : ""}${types.length} item types, ${total} questions`), pSamples)}
${part("exam", '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>', L("JLPT 考试信息", "About the JLPT exam"), L(`总分 180 · 合格 ${cfg.pass} · ${allMin} 分钟`, `180 points · pass at ${cfg.pass} · ${allMin} minutes`), pExam)}
${part("faq", '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>', L("常见问题", "Common questions"), L("怎么用、是否免费、和真题有多像", "How it works, what it costs, how close it is to the real test"), faq.map((x) => row(x[0], x[1])).join(""))}
${part("more", '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>', L("相关学习资源", "Related study material"), L(`${level} 语法课文 ${lessons.length} 课、学习总览`, `${lessons.length} ${level} grammar lessons and the level overview`), pMore)}
</div>${nS ? QS_JS(en) : ""}<script>(function(){var r=document.currentScript.parentNode;r.addEventListener('toggle',function(e){var d=e.target;if(d.classList&&d.classList.contains('q-gd')&&d.open){try{if(window.gaEvent)window.gaEvent('guide_open',{k:d.getAttribute('data-k'),level:${JSON.stringify(level)}})}catch(x){}}},true);})();</script></section>`;
    }
    if (kind === "reading" || kind === "vocabulary" || kind === "grammar") {
      const reading = kind === "reading", gram = kind === "grammar", group = reading ? "dokkai" : gram ? "bunpou" : "moji", t = bundle.practice.types;
      const qs = bundle.practice.questions.filter((q) => t[q.type] && t[q.type].g === group);
      const keys = Object.keys(t).filter((k) => t[k].g === group && qs.some((q) => q.type === k));
      const nP = new Set(qs.map((q) => q.passage).filter(Boolean)).size;
      const easy = level === "N5" || level === "N4";
      const others = SUBSET_PAGES.find((p) => p.id === kind).levels.filter((l) => l !== level).map((l) => `<a href="${SITE_PATH}${l.toLowerCase()}-${kind}/">${l}</a>`).join(" · ");
      // The real test's count per type, from the mock (it follows the official layout).
      const onTest = {};
      for (const q of bundle.mocks[0]?.test.questions || []) if (keys.includes(q.type)) onTest[q.type] = (onTest[q.type] || 0) + 1;
      const sit = cfg.sections.find((x) => x.types.includes(keys[0])), alone = cfg.sections.length > 2 && !reading;
      const sitName = en ? sit.en : sit.zh;
      return `<section class="quiz-about">
<h2>${L(`JLPT ${level} ${reading ? "阅读" : gram ? "语法" : "文字词汇"}考什么`, `What the JLPT ${level} ${kind} section tests`)}</h2>
<p>${reading
  ? L(`阅读在「${sitName}」这一场里，${cfg.sections.length > 2 ? "和语法一起" : "和文字词汇、语法一起"}共 ${sit.minutes} 分钟，时间自己分配，所以要给阅读留够时间。${split ? "阅读单独计分。" : "阅读和言语知识合并计分。"}真考的题型和题数：`,
      `Reading is part of the “${sitName}” sitting: ${sit.minutes} minutes shared with ${cfg.sections.length > 2 ? "grammar" : "vocabulary and grammar"}, and how you divide them is up to you — leave enough for the passages. ${split ? "Reading gets its own score." : "Reading is scored together with language knowledge."} The item types and how many of each are on the test:`)
  : gram ? L(`语法在「${sitName}」这一场里，${cfg.sections.length > 2 ? "和阅读" : "和文字词汇、阅读"}共 ${sit.minutes} 分钟。语法做得快，阅读才有时间。真考的题型和题数：`,
      `Grammar is part of the “${sitName}” sitting: ${sit.minutes} minutes shared with ${cfg.sections.length > 2 ? "reading" : "vocabulary and reading"}. Quick grammar answers are what buys time for the passages. The item types and how many of each are on the test:`)
  : L(`文字词汇${alone ? `是第一场，单独 ${sit.minutes} 分钟` : `在「${sitName}」这一场里，和语法、阅读共 ${sit.minutes} 分钟，排在最前面`}。每题只有一个词或一句话，做得快才能把时间留给后面。真考的题型和题数：`,
      `Vocabulary ${alone ? `is the first sitting, ${sit.minutes} minutes on its own` : `opens the “${sitName}” sitting, ${sit.minutes} minutes shared with grammar and reading`}. Each item is one word or one sentence; answering fast is what leaves time for the rest. The item types and how many of each are on the test:`)}</p>
<table><tr><th>${L("题型", "Item type")}</th><th>${L("真考题数", "On the test")}</th><th>${L("这里的题", "Questions here")}</th></tr>${keys.map((k) => `<tr><td>${tName(k)}</td><td>${onTest[k] || "—"}</td><td>${qs.filter((q) => q.type === k).length}</td></tr>`).join("")}</table>
<p>${reading
  ? L(`这里一共 ${qs.length} 道题、${nP} 篇原创文章，格式和真题一致，每题都有答案和解析。`, `Here: ${qs.length} questions on ${nP} original passages, laid out like the real test, each with its answer and an explanation.`)
  : L(`这里一共 ${qs.length} 道原创题，格式和真题一致，每题都有答案和解析。`, `Here: ${qs.length} original questions in the real format, each with its answer and an explanation.`)}</p>
${typeTips(keys, reading ? "jlpt-reading-tips" : "jlpt-vocabulary-grammar-tips", reading ? "JLPT 阅读做题技巧" : "JLPT 文字词汇・语法做题技巧", reading ? "JLPT reading tips" : "JLPT vocabulary and grammar tips")}
<h2>${L("怎么用", "How it works")}</h2>
<ul>
<li>${L(reading ? "每天一组，或者按题型专练。一篇文章的题连在一起做。" : gram ? "每天一组，或者按题型专练，比如只练排序题（★）。" : "每天一组，或者按题型专练，比如只练汉字读音。", reading ? "A daily set, or drill one format. All the questions on a passage come together." : gram ? "A daily set, or drill one format, such as sentence order (★)." : "A daily set, or drill one format, such as kanji readings.")}</li>
<li>${L("答完马上看正确答案为什么对、每个错误选项为什么错，还可以让 AI 针对你选的选项讲解。", "After each answer, see why the right option is right and why each wrong one is wrong, and ask the AI about the option you picked.")}</li>
${gram ? `<li>${L(`解析里有链接，直接到讲这个语法点的课文。想先学再练，从 <a href="${SITE_PATH}${level}/">${level} 语法课程</a>开始。`, `Each explanation links to the lesson that teaches the point. To study first, start with the <a href="${SITE_PATH}${level}/">${level} grammar lessons</a>.`)}</li>` : ""}
${reading ? `<li>${L("做完一篇的最后一题后，可以看全文翻译。短文、中篇和长篇还能听全文朗读。", "After the last question on a passage, read the full translation. Most passages can also be played aloud.")}</li>` : ""}
<li>${L("答错或点了「不会」的题会进错题本，系统会自动安排复习。", "Questions you miss or mark “I don’t know” go on a review list, and their review is scheduled for you.")}</li>
<li>${L("进度保存在这个浏览器里，不用注册；想在手机和电脑之间同步，可以在右上角登录。", "Progress stays in this browser, no account needed; sign in (top right) to sync it across your devices.")}</li>
</ul>
<h2>${L("常见问题", "Questions")}</h2>
<dl>
<dt>${L("免费吗？", "Is it free?")}</dt><dd>${L("完全免费，也不用注册。", "Yes — and no sign-up.")}</dd>
<dt>${L("是真题吗？", "Are these past papers?")}</dt><dd>${L(`不是。题目全部原创，题型和难度按 ${level} 真题设计。`, `No. Every question is original, written to the real ${level}'s formats and difficulty.`)}</dd>
<dt>${L("有振假名吗？", "Is there furigana?")}</dt><dd>${reading || gram
  ? (easy ? L("有，和真考一样。", "Yes, as on the real test.") : level === "N3" ? L("只给基础汉字以外的词加，和真考的做法接近。", "Only on words with less common kanji, close to the real test.") : L("没有，和真考一样。", "No, as on the real test."))
  : L("词汇题没有，和真考一样。", "No, as on the real test.")}</dd>
${officialFaq}
<dt>${L("想计时考一次？", "Want a timed run?")}</dt><dd>${bundle.mocks.length ? L(`做 <a href="${SITE_PATH}${lv}-mock-test/">${level} 模拟题</a>：按真考的结构和时间，交卷后估分。`, `Take the <a href="${SITE_PATH}${lv}-mock-test/">${level} mock test</a>: the real structure and timing, with an estimated score.`) : L("模拟题还在准备中。", "A mock test is on its way.")}</dd>
</dl>
<h2>${L("相关", "More")}</h2>
<p>${L(`全部题型混合练：<a href="${SITE_PATH}${lv}-practice/">${level} 练习题</a>。${others ? `其他级别：${others}。` : ""}考试安排和备考计划：<a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月 JLPT 指南</a>。`, `All item types mixed: <a href="${SITE_PATH}${lv}-practice/">${level} practice questions</a>. ${others ? `Other levels: ${others}. ` : ""}Exam day and a study plan: <a href="${SITE_PATH}jlpt-july-2027/">July 2027 JLPT guide</a>.`)}</p>
</section>`;
    }
    if (kind === "listening") {
      const ckTypes = Object.entries(bundle.practice.types).filter(([, t]) => t.g === "choukai").map(([k]) => k);
      const qs = bundle.practice.questions.filter((q) => ckTypes.includes(q.type));
      const recs = (k) => new Set(qs.filter((q) => q.type === k).map((q) => q.passage || q.id)).size;
      const onTest = {};
      for (const q of bundle.mocks[0]?.test.questions || []) if (ckTypes.includes(q.type)) onTest[q.type] = (onTest[q.type] || 0) + 1;
      const pace = listeningPace(L)[level];
      const others = ckLevels.filter((l) => l !== level).map((l) => `<a href="${SITE_PATH}${l.toLowerCase()}-listening/">${l}</a>`).join(" · ");
      return `<section class="quiz-about">
<h2>${L(`JLPT ${level} 听力考什么`, `What the JLPT ${level} listening section tests`)}</h2>
<p>${L(`听力是单独一场，约 ${ckSec.minutes} 分钟，单独计分（0–${cfg.listening.max} 分，最低 ${cfg.listening.min} 分）。每段录音只放一次，题目和选项大多不印在试卷上，要边听边记。真考的题型和题数：`, `Listening is its own sitting, about ${ckSec.minutes} minutes, scored on its own (0–${cfg.listening.max}, minimum ${cfg.listening.min}). Each recording plays once, and most questions and options aren't printed, so you take notes as you listen. The item types and how many of each are on the test:`)}</p>
<table><tr><th>${L("题型", "Item type")}</th><th>${L("真考题数", "On the test")}</th><th>${L("这里的录音", "Recordings here")}</th></tr>${ckTypes.map((k) => `<tr><td>${tName(k)}</td><td>${onTest[k] || "—"}</td><td>${recs(k)}</td></tr>`).join("")}</table>
${typeTips(ckTypes, "jlpt-listening-tips", "JLPT 听力做题技巧", "JLPT listening tips")}
<h2>${L("怎么练", "How it works")}</h2>
<ul>
<li>${L("点播放听录音，练习时可以重听；想模拟真考，就只听一遍再作答。", "Play the recording; in practice you can replay it — to train for the real thing, listen once and answer.")}</li>
<li>${L(`语速：${pace}。`, `Speed: ${pace}.`)}</li>
<li>${L("答完显示原文：日语带振假名，附中文翻译，每一句都能单独重播，听不出来的地方对着原文再听。", "After answering, the transcript appears: Japanese with furigana and a translation, and any line can be replayed on its own, so you can match what you missed to the text.")}</li>
<li>${L("每个选项都有解析：为什么对，错的选项错在哪里（常见的陷阱是先说的答案被后面推翻）。", "Every option is explained: why the answer is right and where each wrong one goes wrong (a favourite trap is an answer given first and changed later).")}</li>
<li>${L("答错或猜对的题进错题本，系统会自动安排复习。进度保存在这个浏览器里，不用注册。", "Questions you miss or guess go on a review list, and their review is scheduled for you. Progress stays in this browser; no account needed.")}</li>
</ul>
<h2>${L("常见问题", "Questions")}</h2>
<dl>
<dt>${L("免费吗？", "Is it free?")}</dt><dd>${L("完全免费，也不用注册。", "Yes — and no sign-up.")}</dd>
<dt>${L("录音是真题吗？", "Are these past-paper recordings?")}</dt><dd>${L(`不是。剧本全部原创，题型、长度、语速按 ${level} 真题设计；声音由 AI 语音合成（Google Gemini），每段都逐句检查过读音和说话人。`, `No. Every script is original, written to the real ${level}'s formats, length and speed; the voices are AI speech (Google Gemini), and every recording was checked line by line for readings and speakers.`)}</dd>
<dt>${L("可以下载 MP3 吗？", "Can I download the MP3s?")}</dt><dd>${L("目前只能在线播放；页面打开过的录音会缓存，之后网络不好也能放。", "Not for now — they play online, and recordings you've opened are cached so they still play on a weak connection.")}</dd>
${officialFaq}
<dt>${L("想按真考计时做一遍？", "Want a timed run like the real test?")}</dt><dd>${bundle.mocks.length ? L(`<a href="${SITE_PATH}${lv}-mock-test/">${level} 模拟题</a>的最后一场就是听力：每段只放一次，题间留作答时间，交卷后和其他科目一起估分。`, `The last sitting of the <a href="${SITE_PATH}${lv}-mock-test/">${level} mock test</a> is listening: each recording once, time to answer after it, scored with the other parts.`) : L("模拟题准备中。", "A mock test is on the way.")}</dd>
</dl>
<h2>${L("做完题，多听真实的日语", "After the questions: real Japanese to listen to")}</h2>
${podcastBlock(L, level)}
<h2>${L("相关", "More")}</h2>
<p>${L(`全部题型混合练：<a href="${SITE_PATH}${lv}-practice/">${level} 练习题</a>。${others ? `其他级别的听力：${others}（<a href="${SITE_PATH}listening/">JLPT 听力总览</a>）。` : ""}考试安排和备考计划：<a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月 JLPT 指南</a>。`, `All item types mixed: <a href="${SITE_PATH}${lv}-practice/">${level} practice questions</a>.${others ? ` Listening at other levels: ${others} (<a href="${SITE_PATH}listening/">all JLPT listening practice</a>).` : ""} Exam day and a study plan: <a href="${SITE_PATH}jlpt-july-2027/">July 2027 JLPT guide</a>.`)}</p>
</section>`;
    }
    if (kind === "mock") {
      const t = bundle.mocks[0].test, n = {};
      for (const k of cfg.sections.flatMap((x) => x.types)) n[k] = 0;   // the real test's order
      for (const q of t.questions) n[q.type] = (n[q.type] || 0) + 1;
      for (const k of Object.keys(n)) if (!n[k]) delete n[k];
      return `<section class="quiz-about">${format}
<h2>${L("模拟题的结构", "How the mock test is laid out")}</h2>
<table><tr><th>${L("题型", "Item type")}</th><th>${L("题数", "Questions")}</th></tr>${Object.keys(n).map((k) => `<tr><td>${tName(k)}</td><td>${n[k]}</td></tr>`).join("")}</table>
${(() => {
      const nl = t.sections.filter((x) => x.listening).reduce((a, x) => a + x.problems.reduce((b, p) => b + p.ids.length, 0), 0);
      return nl ? `<p>${L(`言语知识和阅读 ${t.questions.length - nl} 道，限时 ${minutes} 分钟；之后是听力 ${nl} 道（${ckSec.minutes} 分钟），像真考一样每段只播一次，题与题之间留作答时间。题目顺序和真考一致。`, `${t.questions.length - nl} language knowledge and reading questions in ${minutes} minutes, then ${nl} listening questions (${ckSec.minutes} minutes), each recording played once with time to answer after it, as on the day. In the real test's order.`)}</p>`
        : `<p>${L(`一共 ${t.questions.length} 道，限时 ${minutes} 分钟，题目顺序和真考一致。听力不在其中。`, `${t.questions.length} questions in ${minutes} minutes, in the real test's order. Listening isn't included.`)}</p>`;
    })()}
<h2>${L("交卷后", "After you submit")}</h2>
<ul>
<li>${t.sections.some((x) => x.listening) ? L("每科（含听力）和总分的估算范围，和最低分、合格线对照，看能不能合格。", "An estimated range for each part, listening included, and for the total, against the minimums and the pass mark — and whether that would pass.") : L("每科的估算分数，和最低分、合格线对照；还会算出听力至少要拿几分才能合格。", "An estimated score for each part against its minimum and the pass mark, and the listening score you'd still need to pass.")}</li>
<li>${L("按题型的正确率，以及时间花在哪里。", "Accuracy by item type, and where your time went.")}</li>
<li>${L("每道题的解析，可以只看错题。", "An explanation for every question, or just the ones you missed.")}</li>
</ul>
<p>${L("估分按答对比例换算，给的是一个范围：换一套同样难度的题，10 次里大约有 8 次会落在里面。真考的计分方式不公开，实际分数还可能有出入。离开页面超过 1 分钟会自动暂停，成绩标为“非正式”。", "Scores are estimated from the share of questions right and shown as a range: about 8 in 10 tests of the same difficulty would land in it. The real test's scoring isn't published, so your actual score may still differ. Leaving the page for over a minute pauses the clock and marks the attempt informal.")}</p>
<h2>${L("相关", "More")}</h2>
<p>${L(`想按题型慢慢练：<a href="${SITE_PATH}${lv}-practice/">${level} 练习题</a>。背语法：<a href="${SITE_PATH}${lv}-cards/">${level} 语法卡片</a>。考试安排和备考计划：<a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月 JLPT 指南</a>。`, `Drill by item type: <a href="${SITE_PATH}${lv}-practice/">${level} practice questions</a>. Learn the grammar: <a href="${SITE_PATH}${lv}-cards/">${level} grammar flashcards</a>. Exam day and a study plan: <a href="${SITE_PATH}jlpt-july-2027/">July 2027 JLPT guide</a>.`)}</p></section>`;
    }
    // The deck's home has two parts, both drawn by quiz.js (cardsHome()): today's work and the progress. No list of the
    // points, no help, no links under them (aileen, 2026-12-23: Phase 4.3.1; the help's text: docs/cards-help.md).
    return "";
  };
  const withAbout = (m, level, kind, en, bundle, url) => {
    const qs = quizSamples(kind, bundle);
    return { ...m, about: kind === "practice" ? quizAbout(level, kind, en, bundle, quizSamplesHtml(qs, en, bundle, true)) : quizSamplesHtml(qs, en, bundle) + quizAbout(level, kind, en, bundle), schema: quizSchema(level, kind, { ...m, lang: en ? "en" : "zh-Hans", home: "jpnotes.dev" }, url, quizSampleSchema(qs, en, level)) };
  };

  Object.assign(site, { withAbout });
}

module.exports = { plus, listeningPace, run };
