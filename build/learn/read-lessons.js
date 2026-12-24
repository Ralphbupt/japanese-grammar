const fs = require("fs");
const { LESSON_GROUPS } = require("../../lesson-groups");
const { GROUP_NAMES, SITE_PATH } = require("../config");
const { NAV, sbHead, sbRow, groupName } = require("../frame/nav");
const { gitLastMod, gitFirstMod, computeReadingTime } = require("../text/dates");
const {
  extractTitle, extractTopLead, extractFirstMeaningZh, extractTopLeadEn, extractFirstMeaningEn,
} = require("../text/describe");
const { EXAM_SEEN, examOf, examLevels } = require("../text/exam-seen");
const { audioIdFor, AUDIO_FILES, PRACTICE_HEADING, audioText } = require("../text/examples");
const { hasSC, addFurigana } = require("../text/furigana");
const { LESSON_WORDS, GL_MAP, pointSlug } = require("../text/refs");
const { addRomaji } = require("../text/romaji");
const { EN_TITLES, navEn, sideEn, SIDE_EN, escT, biTitle, JA_TITLES } = require("../text/titles");

async function run(site) {
  const { kuro, today, groups, marked } = site;

  const sidebarHtml = [];
  const articlesHtml = [];
  const audioRequests = [];
  const audioSeen = new Set();
  const lessonPages = []; // for individual page generation
  await LESSON_WORDS.lib.init();   // kuromoji for the lessons' tap-a-word spans
  let firstId = null;

  for (const group of groups) {
    const groupItems = [];
    for (const file of group.files) {
      const md = fs.readFileSync(file.path, "utf-8");
      const title = extractTitle(md);
      const shortTitle = title.length > 40 ? title.slice(0, 38) + "…" : title;
      const topLead = extractTopLead(md);
      const firstMeaningZh = topLead ? null : extractFirstMeaningZh(md);
      // English equivalents, used for the English-first SEO meta description.
      const topLeadEn = extractTopLeadEn(md);
      const firstMeaningEn = topLeadEn ? null : extractFirstMeaningEn(md);
      if (!firstId) firstId = file.id;

      // Pre-process bilingual blocks: :::zh ... ::: / :::en ... :::
      // Use HTML comments to avoid markdown parser issues, then replace after parsing
      const bilingualMd = md.replace(
        /^:::(zh|en)\s*\n([\s\S]*?)^:::\s*$/gm,
        (_, lang, content) => `<!--lang:${lang}:start-->\n${content.trim()}\n\n<!--lang:${lang}:end-->`
      );

      // Parse markdown to HTML
      let html = await marked.parse(bilingualMd);

      // Convert language markers to divs (with lang attribute for SEO)
      html = html.replace(/<!--lang:(zh|en):start-->/g, (_, lang) =>
        lang === "zh" ? '<div class="lang-zh" lang="zh-CN">' : '<div class="lang-en" lang="en">'
      );
      html = html.replace(/<!--lang:(zh|en):end-->/g, '</div>');

      // Bilingual headings: <h2>中文||English</h2>
      html = html.replace(
        /(<h[1-6][^>]*>)(.+?)\|\|(.+?)(<\/h[1-6]>)/g,
        (_, open, zh, en, close) =>
          `${open}<span class="lang-zh">${zh.trim()}</span><span class="lang-en">${en.trim()}</span>${close}`
      );

      // Bilingual table cells and list items: 中文//English. Inline markup is
      // fine on either side as long as it doesn't straddle the //; a "://"
      // (URL) never splits, and a task-list checkbox stays in front.
      html = html.replace(
        /(<(td|th|li)\b[^>]*>(?:<input[^>]*>\s*)?)([\s\S]*?)(<\/\2>)/g,
        (m, open, tag, body, close) => {
          if (tag === "li" && /<(ul|ol|li)\b/.test(body)) return m;
          const re = /(?<!:)\/\//g;
          let hit;
          while ((hit = re.exec(body))) {
            const before = body.slice(0, hit.index);
            if (before.lastIndexOf("<") <= before.lastIndexOf(">")) break;
          }
          if (!hit) return m;
          const zh = body.slice(0, hit.index).trim(), en = body.slice(hit.index + 2).trim();
          return `${open}<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>${close}`;
        }
      );

      // Add class to word tables (tables whose first row has 单词)
      html = html.replace(
        /(<table>[\s\S]*?<th>单词<\/th>[\s\S]*?<\/table>)/g,
        (match) => match.replace("<table>", '<table class="word-table">')
          .replace(/<th>单词<\/th>/, '<th><span class="lang-zh">单词</span><span class="lang-en">Word</span></th>')
          .replace(/<th>读音<\/th>/, '<th><span class="lang-zh">读音</span><span class="lang-en">Reading</span></th>')
          .replace(/<th>含义<\/th>/, '<th><span class="lang-zh">含义</span><span class="lang-en">Meaning</span></th>')
          // Meaning cells: "(POS) senses — note; 「搭配」 gloss; 「搭配」 gloss"
          // (zh: "senses（POS）——note；「搭配」gloss"). The part of speech gets
          // a tag, the note a muted line, and each 「…」 collocation its own
          // line; 「…」 becomes a colloc-ja span, which addFurigana annotates
          // even though the rest of the word table is skipped.
          .replace(/(<span class="lang-(?:zh|en)">)([^<]*)(<\/span>)/g, (m, open, text, close) => {
            const ja = (s) => s.replace(/「([^」]+)」/g, '<span class="colloc-ja" lang="ja">$1</span>');
            const note = text.match(/^(.*?)\s*(?: — |——)\s*(.+)$/);
            let head = note ? note[1] : text;
            head = head.replace(/^\(([^)]+)\)\s*/, '<span class="pos">$1</span> ')
              .replace(/（([^）]*(?:词|语|名)[^）]*)）$/, ' <span class="pos">$1</span>');
            if (!note) return `${open}${head}${close}`;
            const parts = note[2].split(/\s*[;；]\s*(?=「)/);
            const gloss = /^「/.test(parts[0]) ? "" : parts.shift();
            const collocs = parts.map((p) => `<span class="colloc">${ja(p.replace(/」\s*/, "」 "))}</span>`).join("");
            return open + head
              + (gloss ? `<span class="gloss-note">${ja(gloss)}</span>` : "")
              + (collocs ? `<span class="collocs">${collocs}</span>` : "") + close;
          })
      );
      // Answer toggles: "答案 / Answers" → one label per language; a bare
      // "答案" gets the English one.
      html = html.replace(/<summary>([^<\/]*?)\s*\/\s*([A-Za-z][^<]*)<\/summary>/g,
        (_, zh, en) => `<summary><span class="lang-zh">${zh.trim()}</span><span class="lang-en">${en.trim()}</span></summary>`);
      html = html.replace(/<summary>答案<\/summary>/g,
        '<summary><span class="lang-zh">答案</span><span class="lang-en">Answers</span></summary>');

      // a11y: marked emits <th> without scope, which Lighthouse flags on
      // large tables. All lesson tables are column-major (header row),
      // so scope="col" is always correct.
      html = html.replace(/<th(\s[^>]*)?>/g, (m, attrs) =>
        attrs && /\bscope=/.test(attrs) ? m : `<th${attrs || ""} scope="col">`
      );

      // a11y: dual-header tables — when the first <th> in <thead> is empty,
      // the first <td> in each <tbody> row is actually a row label
      // (e.g. "现在"/"过去" in conjugation tables). Promote those to
      // <th scope="row"> so screen readers can associate body cells with
      // both the column and row header.
      html = html.replace(/<table\b[^>]*>[\s\S]*?<\/table>/g, (tableHtml) => {
        const thead = tableHtml.match(/<thead>([\s\S]*?)<\/thead>/);
        if (!thead) return tableHtml;
        const firstTh = thead[1].match(/<th[^>]*>([\s\S]*?)<\/th>/);
        if (!firstTh || firstTh[1].trim() !== "") return tableHtml;
        return tableHtml.replace(/<tbody>([\s\S]*?)<\/tbody>/, (m, body) => {
          const newBody = body.replace(
            /<tr>(\s*)<td(\s[^>]*)?>([\s\S]*?)<\/td>/g,
            (mm, ws, attrs, content) => `<tr>${ws}<th scope="row"${attrs || ""}>${content}</th>`
          );
          return `<tbody>${newBody}</tbody>`;
        });
      });
      // Wide tables scroll sideways inside their own box on phones instead of
      // widening the whole page.
      html = html.replace(/<table\b[\s\S]*?<\/table>/g, (t) => `<div class="table-scroll">${t}</div>`);

      // Enable checklist checkboxes (remove disabled, add data attributes)
      let checkIdx = 0;
      html = html.replace(
        /<input (checked="" )?disabled="" type="checkbox">/g,
        (match, checked) => {
          const idx = checkIdx++;
          return `<input type="checkbox" data-lesson="${file.id}" data-idx="${idx}"${checked ? ' checked' : ''}>`;
        }
      );
      // Wrap each item in a <label> so the text names its checkbox (a11y) and
      // clicking the text ticks it. Checklist pages (N5_grammar_list …): an item
      // that a lesson teaches (questions/grammar-list-map.json, keyed by the
      // item's zh text) ticks that grammar point — data-g, the same 'g:lessonNN#K'
      // state as the lesson's "got it" — and gets a → link to it.
      const glMap = GL_MAP[file.id];
      html = html.replace(/<li>(<input type="checkbox" data-lesson[^>]*>)([\s\S]*?)<\/li>/g, (m, input, body) => {
        const zh = ((body.match(/<span class="lang-zh">([\s\S]*?)<\/span>/) || [])[1] || body).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
        const ref = glMap && glMap[zh];
        if (!ref) return `<li><label>${input}${body}</label></li>`;
        const slug = pointSlug(ref), [lid] = ref.split("#");
        return `<li><label>${input.replace("<input ", `<input data-g="${ref}" `)}${body}</label> <a class="gl-go" href="${SITE_PATH}${lid}/${slug ? "#" + encodeURI(slug) : ""}" aria-label="${lid}">→</a></li>`;
      });

      // Extract grammar points from h2 headings — feeds the per-level 速查表,
      // lesson pills, RSS descriptions, and SEO titles/descriptions.
      //
      // A heading "## N. <name>（中文释义）||English" becomes a grammar point
      // when its <name> (numbering + （…） gloss stripped) is one of:
      //   (a) a 〜/～ tilde pattern — the canonical grammar-pattern marker;
      //   (b) a standard conjugation-form name written in kanji
      //       (使役形 / 受身形 / 可能形 …) — these carry no kana of their own,
      //       so the old tilde/kana test silently dropped whole lessons
      //       (N4 18–20, N5 11, …) from the 速查表;
      //   (c) a kana 文型 tucked inside the （…） gloss
      //       (e.g. 动作的授受（〜てあげる/てもらう/てくれる）);
      //   (d) a short kana-dominant pattern like て形 / ます形.
      // Boilerplate / non-grammar sections (单词表・练习・复习计划・辨析・对比・
      // 图解・模板 …) are rejected via SECTION_NOISE. Tilde patterns are kept
      // unconditionally so a noise word in their gloss never drops them.
      const FORM_TERMS = /(使役受身形|使役形|受身形|受動形|可能形|意向形|意志形|命令形|禁止形|形容词副词化|形容詞副詞化)/;
      const SECTION_NOISE = /(单词表|本课单词|今日|练习|練習|复习计划|复习|总复习|总復習|总结|总览|総覧|辨析|对照表|对照|对比|三者|\bvs\b|图解|常见错误|整理|汇总|卡片|模板|套路|清单|策略|过渡指南|考点|考试策略|切换规则|不同表达|完整活用表|高頻)/i;
      const grammarPoints = [];
      const cleanPoints = [];
      // Same points for English pages: a label with Chinese in it
      // (形容词副词化, 〜そうだ ①— "看起来……") takes the heading's English
      // side instead, minus its numbering, (…) gloss and "— …" tail.
      const cleanPointsEn = [];
      const mdH2Regex = /^##\s+(.+)$/gm;
      let mdH2Match;
      while ((mdH2Match = mdH2Regex.exec(md)) !== null) {
        const headingText = mdH2Match[1].replace(/[#*`]/g, "").trim();
        // Use text before || on bilingual headings, then strip "1. " numbering.
        const rawName = (headingText.includes("||") ? headingText.split("||")[0] : headingText).trim();
        const name = rawName.replace(/^\d+[.、．]\s*/, "").trim();
        if (!name) continue;
        const outside = name.replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "").trim();
        const parenKana = name.match(/[（(]\s*([^（）()]*[〜～][^（）()]*?)\s*[）)]/);
        let label = null;
        if (/[〜～]/.test(outside)) {
          label = outside;                                  // (a) tilde pattern
        } else if (SECTION_NOISE.test(name)) {
          continue;                                         // boilerplate / non-grammar section
        } else if (FORM_TERMS.test(outside)) {
          label = outside;                                  // (b) kanji conjugation-form name
        } else if (parenKana) {
          label = parenKana[1].trim();                      // (c) kana 文型 lifted from （…）
        } else if (outside.length <= 8) {                   // (d) short kana-dominant pattern
          const kanaCount = (outside.match(/[぀-ゟ゠-ヿ]/g) || []).length;
          if (kanaCount >= 1 && kanaCount >= outside.length / 2 &&
              !/[的与和及或]/.test(outside) && !/(用法|应用|基本|形式)/.test(outside)) {
            label = outside;
          }
        }
        if (!label) continue;
        grammarPoints.push(name);
        cleanPoints.push(label);
        const enName = headingText.includes("||") ? headingText.split("||").pop() : "";
        const enLabel = enName.replace(/^\d+[.、．]\s*/, "").replace(/（[^）]*）|\([^)]*\)/g, "").split(/\s*[—–:]\s*/)[0].trim();
        cleanPointsEn.push(hasSC(label) && enLabel ? enLabel : label);
      }

      // Lesson meta line: last-updated date + reading time. Inserted right
      // after H1 so the freshness signal is visible to readers and Google
      // can extract it for the SERP snippet. Also fuels datePublished /
      // dateModified in the Article schema below.
      const lessonLastMod = gitLastMod(file.path) || today;
      const lessonFirstMod = gitFirstMod(file.path) || lessonLastMod;
      const readingMin = computeReadingTime(html);
      const lessonMetaHtml = `<div class="lesson-meta"><span class="lang-zh">📅 最后更新 <time datetime="${lessonLastMod}">${lessonLastMod}</time> · ⏱ 阅读约 ${readingMin} 分钟 · <span class="by">作者：<a href="${SITE_PATH}about/#author" rel="author">jpnotes</a></span></span><span class="lang-en">📅 Updated <time datetime="${lessonLastMod}">${lessonLastMod}</time> · ⏱ ${readingMin} min read · <span class="by">By <a href="${SITE_PATH}about/#author" rel="author">jpnotes</a></span></span>` +
        // share this lesson (settings-modal.js handles [data-jp-share])
        (/^lesson\d/.test(file.id) ? ` <button type="button" class="lesson-share" data-jp-share="lesson"><span class="lang-zh">↗ 分享这一课</span><span class="lang-en">↗ Share this lesson</span></button></div>` : ` <button type="button" class="lesson-share" data-jp-share="page"><span class="lang-zh">↗ 分享这一页</span><span class="lang-en">↗ Share this page</span></button></div>`);
      html = html.replace(/(<\/h1>)/, `$1\n${lessonMetaHtml}`);

      // SEO lead paragraph: keyword-rich summary inserted after h1.
      // If the lesson markdown has its own top-of-file :::zh / :::en block,
      // mark those rendered divs with the seo-lead class instead of adding
      // a templated paragraph — this prevents lesson pages from starting with
      // near-identical "本课讲解 X 的接续规则…" boilerplate, which is what
      // makes Google flag pages as 已抓取-未编入索引.
      const groupLevel = group.label;
      if (topLead) {
        html = html.replace(
          /(<div class=")lang-zh(" lang="zh-CN">)/,
          "$1lang-zh seo-lead$2"
        );
        html = html.replace(
          /(<div class=")lang-en(" lang="en">)/,
          "$1lang-en seo-lead$2"
        );
      } else if (cleanPoints.length > 0) {
        const pointsZh = cleanPoints.slice(0, 6).map(p => `<strong>${p}</strong>`).join("、");
        const pointsEn = cleanPointsEn.slice(0, 6).map(p => `<strong>${p}</strong>`).join(", ");
        const seoLead = `<p class="seo-lead"><span class="lang-zh">本课讲解 ${groupLevel} 语法 ${pointsZh} 的接续规则、含义、例句辨析与易错点对比，配套练习题与 JLPT ${groupLevel} 备考要点。</span><span class="lang-en">This lesson covers the ${groupLevel} grammar points ${pointsEn}: how they conjugate, what they mean, example sentences, comparisons and common mistakes, plus practice questions for the JLPT ${groupLevel}.</span></p>`;
        html = html.replace(/(<\/h1>)/, `$1\n${seoLead}`);
      }

      // Add id attributes to h2 elements for direct linking (#5)
      html = html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/gi, (match, attrs, content) => {
        // If bilingual (has lang-zh span), use only the zh text for slug
        const zhMatch = content.match(/<span class="lang-zh">([\s\S]*?)<\/span>/);
        let slugSource;
        if (zhMatch) {
          slugSource = zhMatch[1].replace(/<[^>]+>/g, "").trim();
        } else {
          slugSource = content.replace(/<[^>]+>/g, "").trim();
        }
        // Generate a clean id from the text
        const slug = slugSource.replace(/[\s\u3000]+/g, "_").replace(/[<>"'&]/g, "");
        return `<h2${attrs} id="${slug}">${content}</h2>`;
      });

      // Grammar points the real test has asked (EXAM_SEEN): a line under the
      // numbered heading with the sittings and a link to the level's list.
      html = html.replace(/(<h2\b[^>]*>)([\s\S]*?)(<\/h2>)/g, (m, open, content) => {
        const no = (content.replace(/<[^>]+>/g, "").match(/^\s*(\d+)\./) || [])[1];
        const lvs = no ? examLevels(EXAM_SEEN[`${file.id}#${no}`], groupLevel) : [];
        if (!lvs.length) return m;
        const ZH = (ys) => ys.map((y) => `${y.slice(0, 4)}年${+y.slice(5)}月`).join("、");
        const EN = (ys) => ys.map((y) => `${+y.slice(5) === 7 ? "Jul" : "Dec"} ${y.slice(0, 4)}`).join(", ");
        const href = (lv) => `${SITE_PATH}jlpt-${lv.toLowerCase()}-past-exam-grammar/`;
        if (lvs.length === 1) {
          const { lv, years } = lvs[0];
          return `${m}\n<p class="exam-seen"><span class="lang-zh">📝 ${lv} 真题考过 ${years.length} 次${examOf(lv, false)}：${ZH(years)}（<a href="${href(lv)}">${lv} 历年真题语法</a>）</span><span class="lang-en">📝 On past JLPT ${lv} tests ${years.length === 1 ? "once" : `${years.length} times`}${examOf(lv, true)}: ${EN(years)} (<a href="${href(lv)}">${lv} grammar from past tests</a>)</span></p>`;
        }
        // tested at several levels: counts per level, the sittings on hover
        const zh = lvs.map(({ lv, years }) => `<a href="${href(lv)}" title="${ZH(years)}">${lv} 考过 ${years.length} 次${examOf(lv, false)}</a>`).join(" · ");
        const en = lvs.map(({ lv, years }) => `<a href="${href(lv)}" title="${EN(years)}">${lv} ${years.length}×${examOf(lv, true)}</a>`).join(" · ");
        return `${m}\n<p class="exam-seen"><span class="lang-zh">📝 真题：${zh}</span><span class="lang-en">📝 On past JLPT tests: ${en}</span></p>`;
      });
      // "Got it" on every numbered grammar point (not practice / comparison /
      // review headings), first in the exam line when there is one. State: the
      // gm script in the page (jp_grammar_checks 'g:lessonNN#K').
      if (/^lesson\d/.test(file.id)) {
        html = html.replace(/(<h2\b[^>]*>([\s\S]*?)<\/h2>)(\n<p class="exam-seen">)?/g, (m, h2, content, exam) => {
          const text = content.replace(/<[^>]+>/g, "");
          const no = (text.match(/^\s*(\d+)\./) || [])[1];
          // comparison tables and reviews are not points; "比较表达" (comparatives) is
          if (!no || PRACTICE_HEADING.test(text) || /比较表(?!达)|比較表(?!現)|对比表|辨析|复习|总结|\svs\s|Review|Summary/i.test(text)) return m;
          // + the "add to my grammar cards" toggle (/my-grammar/, 'gs:lessonNN#K')
          const btn = `<button type="button" class="gotit" data-g="${file.id}#${no}" aria-pressed="false"><span class="lang-zh">标记掌握</span><span class="lang-en">Mark as learned</span></button><button type="button" class="gotit gotit-add" data-ga="${file.id}#${no}" aria-pressed="false"><span class="lang-zh">加入语法本</span><span class="lang-en">Add to My grammar</span></button>` +
            // share this grammar point: the link goes to its section (data-sec: the heading
            // just above; settings-modal.js reads its id when clicked)
            `<button type="button" class="gotit gotit-share" data-jp-share="point" data-sec="1" title="分享这个语法点 / Share this grammar point"><span class="lang-zh">↗ 分享</span><span class="lang-en">↗ Share</span></button>`;
          // What the reader does (.gp-acts) and what the tests asked (.exam-seen) are two lines.
          return `${h2}\n<p class="gp-acts">${btn}</p>${exam || ""}`;
        });
      }

      // Add furigana (kana-based detection)
      console.log(`  Processing ${file.id}...`);
      html = await addRomaji(kuro, html);
      html = await addFurigana(kuro, html);

      // Tag <li data-ja> example sentences with audio IDs. Practice sections
      // (and anything that isn't a model sentence: blanks, ❌ examples,
      // options, glosses, formulas, English) get no audio.
      let practiceH2 = false, practiceH3 = false;
      html = html.replace(/<h([23])\b[^>]*>([\s\S]*?)<\/h\1>|<li data-ja([^>]*)>([\s\S]*?)<\/li>/g, (match, hLevel, hContent, attrs, content) => {
        if (hLevel) {
          const isPractice = PRACTICE_HEADING.test(hContent.replace(/<[^>]+>/g, ""));
          if (hLevel === "2") { practiceH2 = isPractice; practiceH3 = false; }
          else practiceH3 = isPractice;
          return match;
        }
        if (/word-table/.test(attrs) || practiceH2 || practiceH3) return match;
        const plain = audioText(content);
        if (!plain) return match;
        const audioId = audioIdFor(plain);
        if (!audioSeen.has(audioId)) {
          audioSeen.add(audioId);
          audioRequests.push({ id: audioId, text: plain });
        }
        // The trailing (translation) goes on its own line under the sentence;
        // the brackets stay in the text (copy, AI quote cleaning) but are hidden.
        content = content.replace(/\s*([（(])([^（()）]+)([)）])\s*$/, (m, open, inner, close) =>
          `<span class="ex-tr"><span class="ex-p">${open}</span>${inner}<span class="ex-p">${close}</span></span>`);
        // Tap-a-word (site/word-tip.js): the sentence's [surface, lemma] pairs,
        // and the words go into this lesson's dictionary (LESSON_WORDS below).
        let wsp = "";
        if (/^lesson\d/.test(file.id)) {
          LESSON_WORDS.lib.wordsOf(`page:${file.id}`, [plain]);
          const sp = LESSON_WORDS.lib.spansOf(plain);
          if (sp.length) wsp = ` data-wsp="${JSON.stringify(sp).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`;
        }
        // Only show 🔊 once the mp3 exists (build-audio.py fills the gaps).
        if (!AUDIO_FILES.has(audioId)) return `<li data-ja data-ex${attrs}${wsp}>${content}</li>`;
        return `<li data-ja data-ex${attrs}${wsp} data-audio="${audioId}">${content}</li>`;
      });

      const lessonMatch = file.id.match(/^lesson(\d+)/);
      const lessonNum = lessonMatch ? lessonMatch[1] : "";
      const jaTitle = JA_TITLES[file.id];
      const enNav = navEn(title);
      if (jaTitle && enNav) { EN_TITLES[file.id] = enNav; SIDE_EN[file.id] = sideEn(file.id, enNav); }
      const navTitle = jaTitle ? biTitle(file.id, jaTitle) : shortTitle;
      const sideTitle = jaTitle && enNav ? `<span class="lang-zh">${jaTitle}</span><span class="lang-en">${escT(SIDE_EN[file.id])}</span>` : navTitle;
      // Lessons: the number in its own column, so titles align and wrap
      // under themselves instead of under "Lesson".
      const sidebarTitle = jaTitle
        ? (lessonNum ? `<span class="nav-num">${lessonNum}</span><span class="nav-title">${sideTitle}</span>` : sideTitle)
        : shortTitle;
      groupItems.push(
        `<a class="nav-item" href="${SITE_PATH}${file.id}/" data-target="${file.id}">${sidebarTitle}</a>`
      );
      articlesHtml.push(
        `<article id="${file.id}" class="lesson">${html}</article>`
      );
      // Lesson pages: the vocabulary table's words are tappable too (their own
      // reading and meaning win in the dictionary), and the page gets the
      // word-tip script with this lesson's dictionary (one per language).
      if (/^lesson\d/.test(file.id)) html = LESSON_WORDS.page(file.id, group.label, md, html);
      lessonPages.push({ id: file.id, title, sidebarTitle, navTitle, html, jaTitle: jaTitle || shortTitle, filePath: file.path, grammarPoints, cleanPoints, cleanPointsEn, level: group.label, md, topLead, firstMeaningZh, topLeadEn, firstMeaningEn, lastMod: lessonLastMod, firstMod: lessonFirstMod, readingMin });
    }
    // A level's panel: the rows of SB_KINDS (语法 = the level's
    // overview page, all lessons on it; the phone bar's title links there). The lesson list under them shows on lesson pages only
    // (a collaborator's request, 12-16). The level buttons above the panels choose which one shows. The checklist is linked from the overview page.
    if (/^N[1-5]$/.test(group.label)) {
      const L = group.label, l = L.toLowerCase();
      const learn = NAV.learn.map((r) => sbRow("learn", r, L));
      const gAt = learn.findIndex((r) => r.includes(`href="${SITE_PATH}${L}/"`)) + 1;   // the lesson list sits under 语法学习
      sidebarHtml.push(
        `<div class="sb-panel${L === "N5" ? " on" : ""}" data-level="${L}">
  ${sbHead("learn", "系统学习", "Learn")}
  ${learn.slice(0, gAt).join("\n  ")}
  <div class="nav-group-wrap" data-level="${L}">
    <button type="button" class="nav-group" aria-expanded="false"><span class="nav-group-label"><span class="lang-zh">${L} 课程目录</span><span class="lang-en">All ${L} lessons</span></span><span class="nav-caret" aria-hidden="true">▸</span></button>
    <div class="nav-group-items">
      ${groupItems.filter((x) => !x.includes("_grammar_list/")).map((x) => {
        // N5 / N4: a small heading where each block of lessons starts (lesson-groups.js).
        const id = (x.match(/data-target="([^"]+)"/) || [])[1], g = (LESSON_GROUPS[L] || []).find((g) => g.ids[0] === id);
        return g ? `<div class="sb-grp"><span class="lang-zh">${escT(g.zh)}</span><span class="lang-en">${escT(g.en)}</span></div>\n      ${x}` : x;
      }).join("\n      ")}
    </div>
  </div>
  ${learn.slice(gAt).join("\n  ")}
  ${sbHead("drill", "专项练习", "Practise")}
  ${NAV.drill.map((r) => sbRow("drill", r, L)).join("\n  ")}
  </div>`
      );
      continue;
    }
    // Accordion group: clickable header toggles its list (专题). The first
    // item is an "overview" link to the group's own page.
    sidebarHtml.push(
      `<div class="nav-group-wrap" data-level="${group.label}">
    <button type="button" class="nav-group" aria-expanded="false"><span class="nav-group-label">${GROUP_NAMES[group.label] ? `<span class="lang-zh">${groupName(group.label, "zh")}</span><span class="lang-en">${groupName(group.label, "en")}</span>` : group.label}</span><span class="nav-caret" aria-hidden="true">▸</span></button>
    <div class="nav-group-items">
      <a class="nav-item nav-overview" href="${SITE_PATH}${group.label}/"><span class="lang-zh">${groupName(group.label, "zh")} 总览</span><span class="lang-en">${groupName(group.label, "en")} Overview</span></a>
      ${groupItems.join("\n      ")}
    </div>
  </div>`
    );
  }

  Object.assign(site, { lessonPages, sidebarHtml, articlesHtml, audioRequests });
}

module.exports = { run };
