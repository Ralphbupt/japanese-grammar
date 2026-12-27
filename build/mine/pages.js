const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const SEO_TITLES = require("../../seo-titles");
const {
  ROOT, EXT_STORE_URL, WORDS_LIVE, HOME_FILES, SITE, SITE_PATH, AUDIO_BASE, NOTES_SRC, PAGE_LANGS, extCard,
} = require("../config");
const { COMMENT_PAGES } = require("../frame/comments");
const { mineRow } = require("../frame/nav");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { minifyCss, TODAY_JS_SRC } = require("../frame/scripts");
const { HOME_DASH_SLOT, homeDashHtml } = require("../home");
const { writeQuizData } = require("../practice/data");
const { dsThreads, dsDate, dsName, dsAuthor, dsRich, DISCUSS_THREADS, DS_DATA } = require("../talk/threads");
const { QREFS } = require("../text/refs");

async function run(site) {
  const { localizedPageIds, quizBundles, partSrc, pgSrc, renderQuiz } = site;

  // /words/: the reader's word list on its own page, all levels (site/words.js;
  // the same jp_quiz_v1 words every page adds to). word-levels.json: lemma → the
  // lowest level whose meanings file has it, for words saved without a level.
  {
    const order = ["N5", "N4", "N3", "N2", "N1"], levels = {};
    for (const lv of order) {
      const f = path.join(ROOT, "questions", "words", `${lv}.json`);
      if (!fs.existsSync(f)) continue;
      for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(f, "utf-8")))) if (v && !v.skip && !levels[k]) levels[k] = lv;
    }
    const levelsSrc = writeQuizData("word-levels.json", levels);
    const WB_JS = TODAY_JS_SRC + fs.readFileSync(path.join(ROOT, "site", "words.js"), "utf-8") + "\n;\n" + fs.readFileSync(path.join(ROOT, "site", "word-add.js"), "utf-8");
    fs.writeFileSync(path.join(ROOT, "dist", "words.js"), WB_JS, "utf-8");
    const wbHash = require("crypto").createHash("md5").update(WB_JS).digest("hex").slice(0, 8);
    const wbCss = `<style>#wb-app,#mg-app{margin-top:1rem}
.wb-tabs{display:flex;flex-wrap:wrap;gap:.4rem;margin:0 0 1rem}.wb-tabs button{font:inherit;font-size:.9rem;padding:.3rem .85rem;border-radius:var(--radius-pill,16px);border:1px solid var(--border);background:var(--card-bg);color:var(--ui);cursor:pointer}.wb-tabs button small{color:var(--text-muted)}.wb-tabs button[aria-selected=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wb-tabs button[aria-selected=true] small{color:inherit;opacity:.8}
.wb-gone{position:sticky;top:calc(var(--head-h,0px) + .5rem);z-index:5;padding:.6rem .9rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--bg)}@media (max-width:768px){.wb-gone{top:calc(var(--mbar-h,52px) + .5rem)}}.wb-sum{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem;padding:.7rem .9rem;border-radius:var(--radius);background:var(--chip-bg);margin:0 0 1rem}
.wb-btn{font:inherit;font-size:.88rem;padding:.35rem .8rem;border-radius:8px;border:1px solid var(--border);background:var(--card-bg);color:var(--ui);cursor:pointer;white-space:nowrap}.wb-primary{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wb-big{font-size:1.05rem;padding:.6rem 1.6rem}
.wb-list{list-style:none;padding:0;margin:0}.wb-list li{display:grid;grid-template-columns:minmax(6rem,auto) 1fr auto;gap:.3rem 1rem;align-items:center;padding:.65rem .2rem;border-bottom:1px solid var(--border)}
.wb-w{font-size:1.25rem;font-weight:600}.wb-w rt{font-size:.55em;font-weight:400}.wb-meta{font-size:.8rem;color:var(--text-muted);margin-top:.15rem}.wb-lv{display:inline-block;font-size:.72rem;padding:0 .4rem;margin-right:.45rem;border:1px solid var(--border);border-radius:6px}
.wb-acts{display:flex;gap:.35rem}.wb-pages{display:flex;flex-wrap:wrap;gap:.35rem;margin:1rem 0}.wb-pages button:disabled{opacity:.4;cursor:default}.wb-pg.on{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.wb-done{margin-top:1.4rem}.wb-done summary{cursor:pointer;font-weight:600;margin-bottom:.4rem}.wb-muted{color:var(--text-muted)}.wb-empty{padding:1.2rem 1rem;border:1px dashed var(--border);border-radius:var(--radius)}
.wb-top{display:flex;gap:1rem;align-items:center;margin-bottom:1rem;color:var(--text-muted)}.wb-link{font:inherit;border:0;background:none;color:var(--ui);cursor:pointer;padding:0}
.wb-card{text-align:center;padding:2rem 1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}.wb-card-w{font-size:2.4rem;font-weight:700;margin:.4rem 0 1rem}.wb-card-w rt{font-size:.45em;font-weight:400}.wb-card-m{font-size:1.1rem;margin:0 0 1.2rem}.wb-card-acts{display:flex;justify-content:center;gap:.6rem;flex-wrap:wrap}.wb-card kbd{font-size:.7rem;opacity:.6}
@media (max-width:600px){.wb-list li{grid-template-columns:1fr auto}.wb-list.mg-list li{grid-template-columns:minmax(0,1fr)}.wb-acts{grid-column:1/-1}}
#wb-add{margin:0 0 1.2rem}#wb-add:has(+#wb-app .wb-card){display:none}.wa-q{display:flex;gap:.5rem}#wb-add input{font:inherit;min-width:0;min-height:44px;padding:.4rem .8rem;border:1px solid var(--border);border-radius:10px;background:var(--card-bg);color:inherit}.wa-q input{flex:1}.wa-q .wb-btn{min-height:44px;padding:.35rem 1.1rem}#wb-add input:focus-visible{outline:2px solid var(--ui);outline-offset:1px}
.wa-out>*{margin:.7rem 0 0}.wa-said{color:var(--ui);font-weight:600}.wa-hits{list-style:none;padding:.1rem 1rem;border:1px solid var(--border);border-radius:var(--radius)}.wa-hits li{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin:0;padding:.65rem 0;border-bottom:1px solid var(--border)}.wa-hits li:last-child{border-bottom:0}.wa-hits b{font-size:1.15rem}.wa-r{color:var(--text-muted);margin:0 .4rem}.wa-m{font-size:.94rem;overflow-wrap:anywhere}.wa-hits .wb-btn{flex:none;min-height:40px}.wa-hits .wb-btn:disabled{color:var(--text-muted);cursor:default}
.wa-foot{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.3rem 1rem}.wa-foot .wb-link{min-height:40px}.wa-foot small{color:var(--text-muted)}.wa-own{display:grid;grid-template-columns:1fr 1fr;gap:.7rem 1rem;padding:1rem;border:1px solid var(--border);border-radius:var(--radius)}.wa-own label{display:grid;gap:.25rem;font-size:.88rem;color:var(--text-muted)}.wa-own input{color:var(--text)}.wa-own .wa-wide{grid-column:1/-1}.wa-own .wb-btn{justify-self:start;min-height:44px}@media(max-width:480px){.wa-own{grid-template-columns:1fr}}</style>`;
    const meta = {
      en: { title: "Word List — Review the Japanese Words You Saved", desc: "Every Japanese word you saved on jpnotes.dev, from lessons, practice questions and audio pages, sorted by JLPT level, with spaced-repetition flashcards.", h1: mineRow("words").en, crumb: mineRow("words").en,
        lead: "Every word you save while you study and practise is kept here." },
      zh: { title: "生词本 - 全站收藏的日语单词，按级别背", desc: "你在 jpnotes.dev 课文、练习题、语法听读页加入的所有日语单词，按 JLPT 级别分开，用间隔重复的单词卡背。", h1: mineRow("words").zh, crumb: mineRow("words").zh,
        lead: "你在学习和练习过程中收藏的单词都会保存在这里。" },
    };
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", v = langVariant("words", lang), m = meta[lang.code];
      writeLangPage("words", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler (2026-11-24, AdSense thin pages)
        body: `${wbCss}<div id="wb-add"></div><div id="wb-app" data-levels="${levelsSrc}"${WORDS_LIVE ? ' data-lvw="1"' : ""}><p class="wb-muted">${en ? "Loading…" : "加载中…"}</p></div>${extCard("wordlist", !en, SITE_PATH)}<script src="${SITE_PATH}words.js?v=${wbHash}" defer></script>`,
        about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    console.log("  Generated dist/words/ (word list)");

    // /messages/: 消息 — replies to my posts and comments, moderation results, and what I posted
    // (notes.js messagesPage(), #jp-messages; 2026-12-03). noindex: empty for a crawler.
    if (NOTES_SRC) {
      const meta = {
        en: { title: "Messages — Replies to Your Posts", desc: "Replies to your posts and comments on jpnotes.dev, and everything you have posted.", h1: "Messages", crumb: "Messages", lead: "Replies to your threads, replies and comments, whether they were published, and everything you have posted." },
        zh: { title: "消息 - 别人对你帖子的回复", desc: "别人对你在 jpnotes.dev 发的帖子、评论的回复，以及你发过的所有内容。", h1: "消息", crumb: "消息", lead: "别人对你的帖子、回复和评论的回复，审核结果，以及你发过的所有内容。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("messages", lang), m = meta[lang.code];
        writeLangPage("messages", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: true,
          body: `<div id="jp-messages" style="margin-top:1rem"><p>${en ? "Loading…" : "加载中…"}</p></div>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log("  Generated dist/messages/");
    }

    // /survey/: reader survey (site/survey.js; 2026-12-03). noindex, not in the sitemap; readers
    // reach it from the card under a finished practice set (settings-modal.js).
    {
      const SV_JS = fs.readFileSync(path.join(ROOT, "site", "survey.js"), "utf-8");
      fs.writeFileSync(path.join(ROOT, "dist", "survey.js"), SV_JS, "utf-8");
      const svHash = require("crypto").createHash("md5").update(SV_JS).digest("hex").slice(0, 8);
      const svCss = `<style>#survey-app{margin-top:1rem}.sv-q{border:0;padding:0;margin:0 0 1.6rem}.sv-q legend{font-weight:600;margin-bottom:.6rem;line-height:1.5}.sv-q legend small{font-weight:400;color:var(--text-muted);font-size:.82rem}
.sv-n{display:inline-grid;place-items:center;width:1.5rem;height:1.5rem;margin-right:.5rem;border-radius:50%;background:var(--chip-bg);font-size:.8rem;vertical-align:1px}
.sv-opts{display:flex;flex-wrap:wrap;gap:.45rem}.sv-opts button{font:inherit;font-size:.92rem;padding:.45rem .9rem;border-radius:var(--radius-pill,16px);border:1px solid var(--border);background:var(--card-bg);color:var(--text);cursor:pointer}.sv-opts button[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.sv-scale{gap:.3rem}.sv-scale button{min-width:2.4rem;padding:.45rem .5rem;text-align:center}
.sv-q textarea,.sv-q input{width:100%;box-sizing:border-box;font:inherit;padding:.55rem .7rem;border:1px solid var(--border);border-radius:8px;background:var(--card-bg);color:var(--text)}
.sv-go{margin:1rem 0 2rem}.sv-send{font:inherit;font-size:1.05rem;padding:.65rem 2rem;border-radius:8px;border:1px solid var(--ui);background:var(--ui);color:var(--ui-on);cursor:pointer}.sv-send:disabled{opacity:.6}
.sv-msg{padding:.6rem .8rem;border-radius:var(--radius);background:var(--chip-bg)}.sv-card{padding:1rem 1.1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}</style>`;
      const meta = {
        en: { title: "Reader Survey", desc: "One or two minutes: what you study for, what you use, and what jpnotes.dev should build next.", h1: "Help shape jpnotes.dev", crumb: "Survey", lead: "One or two minutes. What you study for, what you use here, and what we should build next — AI speaking practice, lesson videos, a podcast. Every answer is read." },
        zh: { title: "读者问卷", desc: "花一两分钟告诉我们：你为什么学日语、常用什么、希望本站接下来做什么。", h1: "帮我们决定接下来做什么", crumb: "问卷", lead: "大约一两分钟。你为什么学日语、在本站常用什么、希望接下来做什么——AI 口语陪练、讲解视频、播客。每一份回答都会认真看。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("survey", lang), m = meta[lang.code];
        writeLangPage("survey", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: true,
          body: `${svCss}<div id="survey-app"><p>${en ? "Loading…" : "加载中…"}</p></div><script src="${SITE_PATH}survey.js?v=${svHash}" defer></script>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log("  Generated dist/survey/ (reader survey)");
    }

    // /extension/ and /extension/welcome/ (2026-12-11): what the browser extension does and
    // where to get it, and the page the extension opens once after it is installed (the
    // reader tries it there: site/ext-page.js ticks the steps). Until EXT_STORE_URL is
    // set the first is noindex, unlinked, out of the sitemap, and says "not in the store
    // yet"; the welcome page is always noindex. Pictures are cut from images/ext-shots/.
    {
      const EP_JS = fs.readFileSync(path.join(ROOT, "site", "ext-page.js"), "utf-8");
      fs.writeFileSync(path.join(ROOT, "dist", "ext-page.js"), EP_JS, "utf-8");
      const epHash = require("crypto").createHash("md5").update(EP_JS).digest("hex").slice(0, 8);
      const shots = path.join(ROOT, "images", "ext-shots"), imgDir = path.join(ROOT, "dist", "images", "ext");
      fs.mkdirSync(imgDir, { recursive: true });
      const CUT = { left: 154, top: 96, width: 972, height: 410 };   // the article in the 1280×800 store pictures
      const IMG = {};
      for (const [name, src, cut, w] of [
        ["hover-en", "1-hover-en.png", CUT], ["hover-zh", "1-hover-zh.png", CUT], ["marks", "2-levels-furigana-en.png", CUT],
        ["popup-en", "3-popup-en.png", { left: 700, top: 0, width: 420, height: 800 }], ["popup-zh", "3-popup-zh.png", { left: 700, top: 0, width: 420, height: 800 }],
        ["words-en", "4-wordlist-en.png", null, 1000], ["words-zh", "4-wordlist-zh.png", null, 1000],
      ]) {
        let im = sharp(path.join(shots, src));
        if (cut) im = im.extract(cut);
        if (w) im = im.resize({ width: w });
        const { data, info } = await im.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
        fs.writeFileSync(path.join(imgDir, `${name}.webp`), data);
        IMG[name] = { w: info.width, h: info.height, v: require("crypto").createHash("md5").update(data).digest("hex").slice(0, 8) };
      }
      const img = (name, alt, cls) => `<img${cls ? ` class="${cls}"` : ""} src="${SITE_PATH}images/ext/${name}.webp?v=${IMG[name].v}" width="${IMG[name].w}" height="${IMG[name].h}" alt="${alt}" loading="lazy" decoding="async">`;
      const LV_CHIPS = `<ul class="ext-lv" aria-hidden="true">${[["N5", "#b9ecd0"], ["N4", "#b8dcff"], ["N3", "#ffe072"], ["N2", "#ffbe94"], ["N1", "#dcc2ff"]].map(([l, c]) => `<li style="background:${c}">${l}</li>`).join("")}</ul>`;
      const epCss = `<style>#ext-app{margin-top:.4rem}#ext-app:not([data-ext=on]) .ext-when-on,#ext-app:not([data-ext=off]) .ext-when-off,#ext-app[data-ext=on] .ext-get{display:none}
.ext-cta{display:flex;flex-wrap:wrap;align-items:center;gap:.7rem 1.2rem;margin:1.1rem 0 .3rem}.ext-btn{display:inline-flex;align-items:center;gap:.5rem;font-weight:600;font-size:1.05rem;padding:.7rem 1.4rem;border-radius:10px;background:var(--ui);color:var(--ui-on);border:1px solid var(--ui);text-decoration:none}.ext-btn:hover{filter:brightness(1.1);color:var(--ui-on)}
.ext-soon{display:inline-block;padding:.65rem 1.1rem;border-radius:10px;border:1px dashed var(--border);background:var(--card-bg);font-weight:600}.ext-ok{display:inline-block;padding:.65rem 1.1rem;border-radius:10px;background:var(--ui-soft);font-weight:600}.ext-warn{padding:.7rem 1rem;border-radius:var(--radius);border:1px solid var(--border);background:var(--chip-bg);line-height:1.7}
.ext-sub{color:var(--text-muted);font-size:.88rem;line-height:1.7;margin:.2rem 0 0}
.ext-f{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:1.4rem 2.4rem;align-items:start;margin:2.8rem 0}.ext-f:nth-of-type(even) figure{order:-1}.ext-f h2{font-size:1.3rem;margin:0 0 .6rem;border:0;padding:0}.ext-f p,.ext-f li,.ext-more li,.ext-more p,.ext-steps p,.ext-steps li li{line-height:1.8}.ext-f ul{padding-left:1.2rem;margin:.5rem 0 0}
.ext-f figure{margin:0}.ext-f img{display:block;width:100%;height:auto;border:1px solid var(--border);border-radius:var(--radius);background:#fff}.ext-f img.tall{max-width:290px;margin:0 auto}
@media(max-width:820px){.ext-f{grid-template-columns:1fr;margin:2rem 0}.ext-f:nth-of-type(even) figure{order:0}}
.ext-lv{display:flex;flex-wrap:wrap;gap:.4rem;margin:.7rem 0 0!important;padding:0!important;list-style:none}.ext-lv li{font:700 .72rem/1 system-ui,sans-serif;letter-spacing:.04em;color:#16203a;border-radius:3px;padding:.32em .5em .26em}
.ext-more h2{font-size:1.2rem;margin:2.4rem 0 .6rem}.ext-more h3{font-size:1rem;margin:1.2rem 0 .2rem}.ext-more h3+p{margin-top:0}
.ext-steps{list-style:none;counter-reset:s;padding:0;margin:1.4rem 0 0}.ext-steps>li{counter-increment:s;position:relative;padding:0 0 1.6rem 2.9rem;border-left:0}.ext-steps>li::before{content:counter(s);position:absolute;left:0;top:.05rem;width:1.9rem;height:1.9rem;display:grid;place-items:center;border-radius:50%;background:var(--chip-bg);font-weight:700;font-size:.95rem}
.ext-steps>li.done::before{content:"✓";background:var(--ui);color:var(--ui-on)}.ext-steps h2{font-size:1.15rem;margin:0 0 .3rem;border:0;padding:0;line-height:1.9rem}.ext-steps p{margin:.2rem 0 .5rem}.ext-steps ul{margin:.3rem 0 .5rem;padding-left:1.2rem}
#ext-try{margin:.8rem 0 .2rem;padding:1.3rem 1.4rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg);font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif;font-size:1.3rem;line-height:2.5}#ext-try p{margin:0}
.ext-ico{vertical-align:-3px;border-radius:4px}
kbd{font:600 .82em/1 system-ui,sans-serif;padding:.2em .45em;border:1px solid var(--border);border-bottom-width:2px;border-radius:5px;background:var(--card-bg)}</style>`;
      const live = !!EXT_STORE_URL;
      const ICO = `<img class="ext-ico" src="${SITE_PATH}favicon-48.png" width="18" height="18" alt="jpnotes">`;   // the toolbar icon, as a picture (text would get the extension's own furigana)
      const meta = {
        en: { title: "jpnotes Extension — JLPT Hover Dictionary & Furigana for Chrome", desc: "A free Chrome extension for reading real Japanese: hover over a word for its reading, meaning and JLPT level, get furigana only where you need it, and save words to your jpnotes word list.",
          h1: "Read real Japanese with a JLPT hover dictionary", crumb: "Browser extension",
          lead: "The jpnotes extension works on any web page. Hover over a word to see its reading, meaning and JLPT level; get furigana only on the words you probably don't know; save words to your jpnotes word list. It is free, and nothing you read leaves your browser." },
        zh: { title: "jpnotes 浏览器插件 | 悬停查词、JLPT 级别、注音（Chrome）", desc: "免费的 Chrome 插件，用来读真实的日语网页：鼠标停在词上就看到读音、释义和 JLPT 级别，只给你大概不认识的词加注音，查到的词一键存进 jpnotes 生词本。",
          h1: "读真实的日语网页：带 JLPT 级别的悬停词典", crumb: "浏览器插件",
          lead: "jpnotes 插件在任何网页上都能用。鼠标停在词上，就看到读音、释义和 JLPT 级别；注音只加在你大概不认识的词上；查到的词可以存进 jpnotes 生词本。免费，你看的内容不会离开浏览器。" },
      };
      const wmeta = {
        en: { title: "jpnotes Extension — Quick Start", desc: "The jpnotes browser extension is installed: try the hover dictionary here and set it up in a minute.", h1: "It's installed. Try it right here", crumb: "Quick start",
          lead: "Four small steps, about a minute. Each one gets a tick when you've done it." },
        zh: { title: "jpnotes 插件 | 上手指南", desc: "jpnotes 浏览器插件已装好：在这一页试试悬停查词，一分钟设置好。", h1: "插件装好了，就在这一页试一下", crumb: "上手指南",
          lead: "四小步，大约一分钟。做完一步，前面会打上勾。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", L = lang.code, T = (zh, e) => (en ? e : zh), base = `${SITE_PATH}${lang.dir}`;
        const crumbs = (v, extra) => JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, ...extra.map(([name, item], i) => ({ "@type": "ListItem", position: i + 2, name, item }))] },
          ...(live && v.id === "extension" ? [{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "jpnotes — JLPT Hover Dictionary & Furigana", applicationCategory: "BrowserApplication", operatingSystem: "Chrome", url: v.url, installUrl: EXT_STORE_URL, inLanguage: lang.htmlLang, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }] : [])]).replace(/</g, "\\u003c");
        // ── /extension/ ──
        const cta = `<div class="ext-cta ext-get">${live
          ? `<a class="ext-btn" href="${EXT_STORE_URL}" target="_blank" rel="noopener" data-ext-install="page">${T("添加到 Chrome（免费）", "Add to Chrome — free")}</a>`
          : `<span class="ext-soon">${T("还没上架 Chrome 应用商店", "Not in the Chrome Web Store yet")}</span>`}</div>
<div class="ext-cta ext-when-on"><span class="ext-ok">✓ ${T("已安装", "Installed")} <span data-ext-ver></span></span><a href="${base}extension/welcome/">${T("看上手指南 →", "Open the quick start →")}</a></div>
<p class="ext-sub ext-get">${live ? "" : T("上架后，安装按钮会出现在这里。", "The install button will be here once it is.") + " "}${T("支持 Chrome、Edge、Brave 等电脑版 Chromium 浏览器。界面和释义：简体中文、繁體中文、English、Tiếng Việt、한국어。", "For Chrome, Edge, Brave and other desktop Chromium browsers. Interface and meanings in English, 简体中文, 繁體中文, Tiếng Việt and 한국어.")}</p>`;
        const body = `${epCss}<div id="ext-app" data-page="page">${cta}
<section class="ext-f"><div><h2>${T("鼠标一停，答案就在", "Hover over a word, get the answer")}</h2>
<p>${T("读音、释义、JLPT 级别、一句例句，还有一道用到这个词的 jpnotes 练习题。变形也认得：行かなかった 会按 行く 来查。", "Reading, meaning, JLPT level, an example sentence, and a jpnotes practice question that uses the word. Conjugated forms are understood: 行かなかった is looked up as 行く.")}</p>
<ul><li>${T("约 30 万词，外加 15 万个人名、地名；下载一次后离线可用", "About 300,000 words plus 150,000 names of people and places; works offline after the first download")}</li><li>${T("觉得卡片太多？可以设成按住 Shift、Alt 或 Ctrl 才出", "Too many pop-ups? Have the card appear only while you hold Shift, Alt or Ctrl")}</li><li>${T("一个快捷键开关，不想用的网站可以单独关闭", "One shortcut turns it on and off, and you can switch it off per site")}</li>
<li>${T("卡片上还有声调（东京音）、这个写法的其他读音、复合词由哪些词组成", "The card also shows the pitch accent (Tokyo), a spelling's other readings, and the words a compound is made of")}</li>
<li>${T("年号、大数、面积直接换算：<span lang=\"ja\">令和7年</span> → 2025 年，<span lang=\"ja\">1億2000万</span> → 120,000,000，<span lang=\"ja\">6畳</span> → 9.72 m²", "Era years, big numbers and room sizes come in plain figures: 令和7年 → 2025, 1億2000万 → 120,000,000, 6畳 → 9.72 m²")}</li>
<li>${T("页面内嵌框架和输入框里的日文也能查；图片的文字说明，按住 Shift 把鼠标停在图片上", "Japanese inside frames and text boxes is looked up too; for a picture's description, hold Shift with the pointer on the picture")}</li>
<li>${T("卡片出现时可以用键盘：<kbd>S</kbd> 存词，<kbd>P</kbd> 朗读，<kbd>C</kbd> 复制，<kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> 看前后的词", "With a card up, use the keyboard: <kbd>S</kbd> save, <kbd>P</kbd> read aloud, <kbd>C</kbd> copy, <kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> for the word before and after")}</li></ul></div>
<figure>${img("hover-" + L, T("悬停在「期待されて」上出现的卡片：读音、N3、释义、例句", "The card over 期待されて: reading, N3, meaning and an example sentence"))}</figure></section>
<section class="ext-f"><div><h2>${T("只在需要的地方提示", "Help only where you need it")}</h2>
<p>${T("打开「标出级别」或「注音」，插件会标出这一页的一部分词，最难的优先。标多少由你定：拖滑块，或者交给「自动」，它只标你大概不认识的词，依据是你在学的级别、查过和存过的词，以及你的 jpnotes 生词本。", "Turn on Mark levels or Furigana and the extension marks a share of the page's words, hardest first. You choose how much: drag the slider, or leave it on Auto, which marks only the words you probably don't know, judged from the level you study for, the words you looked up and saved, and your jpnotes word list.")}</p>
<p>${T("在卡片上点「已会」，这个词以后不再标出。颜色和本站一致：", "Press “I know it” on a card and that word is never marked again. The colours are the ones this site uses:")}</p>${LV_CHIPS}</div>
<figure>${img("marks", T("一篇新闻：自动模式下，只有较难的词带下划线和注音", "A news article on Auto: only the harder words carry an underline and furigana"))}</figure></section>
<section class="ext-f"><div><h2>${T("读之前，先看这一页有多难", "See how hard a page is before you read it")}</h2>
<p>${T("点工具栏图标：这一页各级别的词占多少，你大概认识其中百分之几。同一个面板里还有今天查过的词的小测验。", "Click the toolbar icon: the page's words by JLPT level, and the share you probably know. The same panel has a short quiz on the words you looked up today.")}</p></div>
<figure>${img("popup-" + L, T("工具栏面板：提示多少、这一页的级别分布、今天的小测验", "The toolbar panel: how much help, the page's words by level, today's quiz"), "tall")}</figure></section>
<section class="ext-f"><div><h2>${T("查到的词，进你的生词本", "The words you find go to your word list")}</h2>
<p>${T("在卡片上点「＋ 生词本」。下次打开 jpnotes.dev，这些词已经在<a href=\"" + base + "words/\">生词本</a>里，按间隔复习；登录的话会同步到你的其他设备。", "Press “＋ Word list” on a card. The next time you open jpnotes.dev the words are in your <a href=\"" + base + "words/\">word list</a>, ready for spaced review; if you are signed in they sync to your other devices.")}</p></div>
<figure>${img("words-" + L, T("jpnotes 生词本里从网页上存下的词", "Words saved from a web page, in the jpnotes word list"))}</figure></section>
<div class="ext-more">
<h2>${T("隐私", "Privacy")}</h2>
<ul><li>${T("查词、标注、注音都在你的浏览器里完成。你看的网页、网址和查过的词不会发给本站，也不会发给任何人。", "Lookups, marks and furigana all happen in your browser. The pages you read, their addresses and the words you look up are never sent to this site or to anyone else.")}</li>
<li>${T("插件里没有统计代码。它只在本机记着你查过、存过、标为「已会」的词，用来决定该提示哪些词。", "The extension has no analytics. On your device it remembers the words you looked up, saved or marked “I know it”, to decide which words to give a hint for.")}</li>
<li>${T("完整说明：", "The full text: ")}<a href="${base}about/#extension-privacy">${T("浏览器插件的隐私", "Browser extension privacy")}</a></li></ul>
<h2>${T("常见问题", "Questions")}</h2>
<h3>${T("要钱吗？", "Is it free?")}</h3><p>${T("不要钱，也不需要注册账号。", "Yes. No account is needed either.")}</p>
<h3>${T("支持哪些浏览器？", "Which browsers does it work in?")}</h3><p>${T("电脑上的 Chrome、Edge、Brave 等 Chromium 浏览器。Firefox、Safari 和手机浏览器暂时不支持。", "Chrome, Edge, Brave and other Chromium browsers on a computer. Not Firefox, Safari or phone browsers for now.")}</p>
<h3>${T("和别的悬停词典有什么不同？", "How is it different from other hover dictionaries?")}</h3><p>${T("10ten、Yomitan 这类通用词典做得很好。这个插件是给备考 JLPT 的人做的：每个词标出级别，只提示超出你水平的词，存下的词直接进入带复习安排的生词本，还能跳到用到这个词的练习题。", "General dictionaries such as 10ten and Yomitan are very good. This one is made for people studying for the JLPT: every word shows its level, hints go only to words above your level, saved words land in a word list with spaced review, and a card links to a practice question that uses the word.")}</p>
<h3>${T("级别准吗？", "How reliable are the levels?")}</h3><p>${T("JLPT 官方不公布词表。级别来自学习者普遍使用的 Jonathan Waller 词表；不在词表里的词按本站题库估算，显示为「约 N2」。", "The JLPT publishes no official word lists. Levels come from Jonathan Waller's lists, the ones learners commonly use; a word outside them shows a level estimated from this site's questions, marked “~N2”.")}</p>
<h2>${T("来源", "Credits")}</h2>
<p>${T("词典：", "Dictionary: ")}<a href="https://www.edrdg.org/jmdict/j_jmdict.html" rel="noopener">JMdict</a>${T("、", ", ")}<a href="https://www.edrdg.org/enamdict/enamdict_doc.html" rel="noopener">JMnedict</a>${T("、", ", ")}<a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project" rel="noopener">KANJIDIC</a> (EDRDG, CC BY-SA 4.0)${T("。声调：", ". Pitch accent: ")}<a href="https://github.com/mifunetoshiro/kanjium" rel="noopener">Kanjium</a> (CC BY-SA 4.0)${T("。JLPT 级别：", ". JLPT levels: ")}Jonathan Waller, <a href="http://www.tanos.co.uk/jlpt/" rel="noopener">tanos.co.uk</a> (CC BY)${T("。JLPT 核心词的中文释义由本站编写。", ". The Chinese meanings of the JLPT core words are written by this site.")}</p>
</div></div><script src="${SITE_PATH}ext-page.js?v=${epHash}" defer></script>`;
        const v = langVariant("extension", lang), m = meta[L];
        writeLangPage("extension", lang, localizePage(renderQuiz(lang, { ...m, nav: "", ogImage: "og-image.png", noindex: !live, body, about: "", schema: crumbs(v, [[m.crumb, v.url]]) }, v, "", null), lang, localizedPageIds));
        // ── /extension/welcome/ ──
        const wm = wmeta[L], wv = langVariant("extension/welcome", lang);
        const wbody = `${epCss}<div id="ext-app" data-page="welcome">
<p class="ext-warn ext-when-off">${T("这一页没有检测到插件。刚装好的话，刷新一下这一页；还没装的话，", "This page can't see the extension. If you have just installed it, reload this page; if you haven't installed it yet, ")}<a href="${base}extension/">${T("先看看它能做什么", "see what it does")}</a>${T("。", ".")}</p>
<p class="ext-when-on"><span class="ext-ok">✓ ${T("插件正在这一页上运行", "The extension is running on this page")} <span data-ext-ver></span></span></p>
<ol class="ext-steps">
<li data-step="hover"><h2>${T("把鼠标停在一个词上", "Rest the mouse on a word")}</h2><p>${T("在下面这段话里随便挑一个词，停半秒，卡片就出来：读音、释义、JLPT 级别。", "Pick any word in the text below and wait half a second. A card comes up with its reading, meaning and JLPT level.")}</p>
<div id="ext-try" lang="ja"><p>週末、友だちと京都へ旅行に行きました。紅葉の季節だったので、有名な寺はどこも観光客で混雑していました。それでも、静かな庭園を眺めながらお茶を飲む時間は、とても贅沢に感じられました。伝統を守り続ける職人の話も聞けて、忘れられない思い出になりました。</p></div></li>
<li data-step="pin"><h2>${T("把图标固定到工具栏", "Pin the icon to the toolbar")}</h2><p>${T("点浏览器右上角的拼图图标，再点 jpnotes 旁边的图钉。" + ICO + " 就会一直留在工具栏上。", "Click the puzzle-piece icon at the top right of the browser, then the pin next to jpnotes. The " + ICO + " icon then stays on the toolbar.")}</p></li>
<li data-step="marks"><h2>${T("告诉它你的级别，再打开标注", "Tell it your level, then turn on the marks")}</h2><p>${T("点 " + ICO + " 图标，选「我在学的级别」，然后打开「标出级别」或「注音」。上面那段话里，超出你水平的词会带上下划线和假名。", "Click the " + ICO + " icon, choose “I'm studying for”, then switch on Mark levels or Furigana. In the text above, the words beyond your level get an underline and a reading.")}</p>
<p>${T("标多少可以调：「自动」只标你大概不认识的词，也可以关掉自动，自己拖滑块。颜色对应级别：", "You can change how much is marked: Auto marks only the words you probably don't know, or switch Auto off and drag the slider. Each colour is a level:")}</p>${LV_CHIPS}</li>
<li data-step="save"><h2>${T("存一个词", "Save a word")}</h2><p>${T("在卡片上点「＋ 生词本」。这个词会出现在你的 jpnotes <a href=\"" + base + "words/\">生词本</a>里，到时间会提醒你复习。已经认识的词点「已会」，以后不再标出。", "Press “＋ Word list” on a card. The word appears in your jpnotes <a href=\"" + base + "words/\">word list</a> and comes up for review when it is due. For a word you already know, press “I know it” and it is never marked again.")}</p></li>
</ol>
<div class="ext-more"><h2>${T("还可以这样用", "Good to know")}</h2>
<ul><li>${T("<kbd>Alt</kbd> + <kbd>J</kbd>（Mac 是 <kbd>⌥</kbd> + <kbd>J</kbd>）：开关悬停查词。", "<kbd>Alt</kbd> + <kbd>J</kbd> (<kbd>⌥</kbd> + <kbd>J</kbd> on a Mac) turns the hover dictionary on and off.")}</li>
<li>${T("卡片出得太勤？在面板的「查词方式」里改成按住 Shift、Alt 或 Ctrl 才出。", "Cards coming up too often? Under “Look up” in the panel, choose to show them only while you hold Shift, Alt or Ctrl.")}</li>
<li>${T("卡片出现时可以用键盘：<kbd>S</kbd> 存词，<kbd>P</kbd> 朗读，<kbd>C</kbd> 复制这个词，<kbd>E</kbd> 连读音和释义一起复制，<kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> 看前一个、后一个词，<kbd>Esc</kbd> 关闭。和某个网站自己的快捷键冲突的话，在面板里关掉「卡片快捷键」。", "With a card up, the keyboard works on it: <kbd>S</kbd> save, <kbd>P</kbd> read aloud, <kbd>C</kbd> copy the word, <kbd>E</kbd> copy it with reading and meaning, <kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> the word before and after, <kbd>Esc</kbd> close. If that clashes with a site's own shortcuts, switch off “Keys on the card” in the panel.")}</li>
<li>${T("数字也能查：年号、几亿几万这样的大数、几畳几坪，卡片会换算成数字。图片的文字说明：按住 Shift 把鼠标停在图片上。", "Numbers get a card too: era years, figures written with 万 and 億, room sizes in 畳 and 坪. For a picture's description, hold Shift with the pointer on the picture.")}</li>
<li>${T("某个网站上不想用：在那个网站上打开面板，勾上「在这个网站上关闭」。", "Don't want it on some site? Open the panel there and tick “Off on this site”.")}</li>
<li>${T("想在别的设备上也看到存下的词：在 jpnotes.dev 右上角登录，生词本会自动同步。", "To see your saved words on other devices, sign in at the top right of jpnotes.dev; the word list syncs by itself.")}</li>
<li>${T("插件不上传你看的内容，", "The extension sends nothing you read anywhere: ")}<a href="${base}about/#extension-privacy">${T("隐私说明在这里", "the privacy text is here")}</a>${T("。", ".")}</li></ul>
<p>${T("哪里不好用、哪个词查错了，在下面留言就行。", "If something doesn't work or a word comes up wrong, leave a note below.")}</p></div></div><script src="${SITE_PATH}ext-page.js?v=${epHash}" defer></script>`;
        writeLangPage("extension/welcome", lang, localizePage(renderQuiz(lang, { ...wm, nav: "", ogImage: "og-image.png", noindex: true, body: wbody, about: "", schema: crumbs(wv, [[m.crumb, v.url], [wm.crumb, wv.url]]) }, wv, "", null), lang, localizedPageIds));
      }
      console.log(`  Generated dist/extension/ and dist/extension/welcome/ (${live ? "live" : "not in the store yet: noindex, unlinked"})`);
    }

    // /speak/: an invite-only page; its script comes from the notes Worker (private), this is only the shell.
    if (NOTES_SRC) {
      const SPEAK_SRC = new URL(NOTES_SRC).origin + "/speak.js?v=5";
      // The partners' intro clips are audio/speak/intro-<id>.mp3 on the audio host, like every other mp3 (no portraits since 12-09).
      const spCss = `<style>#speak-app{margin-top:1rem}#speak-app:has(>.sp-loading)~#quiz-feedback,#speak-app:has(>.sp-loading)~.site-footer{display:none}#speak-app h2{font-size:1.05rem;margin:1.4rem 0 .6rem}
.sp-levels{display:flex;flex-wrap:wrap;gap:.4rem}.sp-levels button{font:inherit;font-weight:600;padding:.45rem 1.1rem;border-radius:var(--radius-pill,16px);border:1px solid var(--border);background:var(--card-bg);color:var(--ui);cursor:pointer}.sp-levels button[aria-checked=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.sp-scenes{display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:.5rem}.sp-scenes button{font:inherit;text-align:left;padding:.7rem .85rem;border-radius:var(--radius);border:1px solid var(--border);background:var(--card-bg);color:var(--text);cursor:pointer}.sp-scenes button b{display:block;color:var(--ui)}.sp-scenes button span{font-size:.82rem;color:var(--text-muted)}.sp-scenes button[aria-pressed=true]{border-color:var(--ui);box-shadow:0 0 0 1px var(--ui);background:var(--ui-soft)}
.sp-btn{font:inherit;font-size:.92rem;padding:.45rem 1rem;border-radius:8px;border:1px solid var(--border);background:var(--card-bg);color:var(--ui);cursor:pointer}.sp-btn:disabled{opacity:.5}.sp-primary{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.sp-big{font-size:1.1rem;padding:.7rem 1.8rem}.sp-danger{color:var(--accent)}
.sp-go{margin:1.4rem 0;display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}.sp-go .sp-hint{flex-basis:100%}.sp-hint{font-size:.85rem;color:var(--text-muted);margin:.4rem 0}.sp-msg{padding:.6rem .8rem;border-radius:var(--radius);background:var(--chip-bg)}.sp-card{padding:1rem 1.1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}
.sp-bar{position:sticky;top:calc(var(--mbar-h,0px) + 8px);z-index:5;display:flex;align-items:center;gap:.6rem;padding:.6rem .8rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}.sp-state{flex:1;min-width:0}.sp-time{font-variant-numeric:tabular-nums;color:var(--text-muted);font-size:.9rem;white-space:nowrap}@media(max-width:480px){.sp-bar{gap:.45rem;padding:.5rem .65rem}.sp-bar .sp-state{font-size:.9rem;line-height:1.35}.sp-bar .sp-meter{width:28px}.sp-bar .sp-time{font-size:.82rem}.sp-bar .sp-btn{padding:.4rem .8rem}}
.sp-dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--border)}.sp-dot.sp-on{background:#2e8b57;animation:sp-pulse 1.4s infinite}.sp-dot.sp-think{background:#d6a12f;animation:sp-pulse .7s infinite}.sp-dot.sp-ai{background:var(--ui)}@keyframes sp-pulse{50%{opacity:.35}}
.sp-meter{flex:none;width:44px;height:6px;border-radius:3px;background:var(--chip-bg);overflow:hidden}.sp-meter i{display:block;height:100%;width:0;background:#2e8b57;transition:width .08s}
.sp-tools{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;margin:.6rem 0 0}.sp-sm{font-size:.82rem;padding:.3rem .7rem}.sp-check{display:inline-flex;gap:.35rem;align-items:center;font-size:.88rem;color:var(--text-muted);margin:.4rem 0}
.sp-ptt{position:sticky;bottom:calc(12px + env(safe-area-inset-bottom));display:flex;justify-content:center;margin:1rem 0}.sp-ptt .sp-btn{min-width:14rem;box-shadow:0 4px 16px rgba(0,0,0,.18)}.sp-ptt .sp-talking{background:#2e8b57;border-color:#2e8b57}
.sp-log{margin:1rem 0;display:flex;flex-direction:column;gap:.6rem}.sp-line{display:flex;gap:.6rem;align-items:flex-start}.sp-line>span{flex:none;font-size:.75rem;color:var(--text-muted);padding-top:.35rem;width:2rem}.sp-line p{margin:0;padding:.5rem .8rem;border-radius:12px;background:var(--chip-bg);font-size:1.05rem;line-height:1.7}.sp-me{flex-direction:row-reverse}.sp-me>p{background:var(--ui-soft)}.sp-me>span{text-align:right}
.sp-review h3{font-size:1rem;margin:1rem 0 .4rem}.sp-review ul{padding-left:1.2rem}.sp-review li{margin:.3rem 0}</style>`;
      const meta = {
        en: { title: "AI Japanese Speaking Practice", desc: "Talk with an AI partner in Japanese at your JLPT level, in everyday scenes, then get feedback on what you said.", h1: "AI speaking practice", crumb: "Speaking", lead: "Pick your level and a scene, talk with an AI partner out loud, and get feedback afterwards." },
        zh: { title: "AI 日语口语陪练", desc: "按你的 JLPT 级别，在日常场景里和 AI 用日语对话，结束后给你讲评。", h1: "AI 口语陪练", crumb: "口语", lead: "选好级别和场景，开口和 AI 用日语对话，结束后给你讲评。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("speak", lang), m = meta[lang.code];
        writeLangPage("speak", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: true,
          body: `${spCss}<div id="speak-app" data-audio="${AUDIO_BASE}"><p class="sp-hint sp-loading">${en ? "Loading…" : "加载中…"}</p></div><script src="${SPEAK_SRC}" defer></script>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log("  Generated dist/speak/ (invited)");
    }

    // /my-grammar/: the reader's grammar cards (site/my-grammar.js): points added
    // on lesson pages or missed in practice (quiz/qrefs.json), learned = "got it";
    // the card index and card files come from build-anki.js (run after this in CI).
    const qrefsSrc = writeQuizData("qrefs.json", QREFS);
    const MG_JS = TODAY_JS_SRC + fs.readFileSync(path.join(ROOT, "site", "my-grammar.js"), "utf-8");
    fs.writeFileSync(path.join(ROOT, "dist", "my-grammar.js"), MG_JS, "utf-8");
    const mgHash = require("crypto").createHash("md5").update(MG_JS).digest("hex").slice(0, 8);
    const mgCss = `<style>.mg-term{font-size:1.1rem}.mg-card-lv{font-size:.8rem;color:var(--text-muted);margin:0}.mg-back{text-align:left;max-width:40rem;margin:0 auto 1.2rem;line-height:1.75}.mg-back table{border-collapse:collapse;font-size:.9rem;display:block;max-width:100%;overflow-x:auto}.mg-back td,.mg-back th{border:1px solid var(--border);padding:.25rem .5rem}.mg-ex{padding-left:1.2rem}.mg-ex li{margin:.5rem 0}.mg-form{display:flex;gap:.6rem;align-items:baseline;margin:0 0 .6rem}.mg-form>span{flex:none;font-size:.88em}.mg-refs{margin:.8rem 0 0;font-size:.9rem}.mg-refs a{display:inline-block;padding:.35rem 0}.mg-muted{color:var(--text-muted)}
.mg-jump{margin:0 0 .8rem;font-size:.92rem}.mg-plan{margin:2rem 0 1.6rem;scroll-margin-top:calc(var(--mbar-h,0px) + 1rem);padding:1rem 1.1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}.mg-plan h2{font-size:1.15rem;margin:0 0 .7rem}
.mg-plan-row{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .5rem;margin-bottom:.8rem}.mg-lv.on{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.mg-lv small{opacity:.7}.mg-newsel{margin-left:auto}.mg-newsel select{font:inherit;padding:.2rem .4rem;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:inherit}
.mg-prog{display:grid;gap:.4rem;margin:0 0 .8rem}.mg-prog-r{display:grid;grid-template-columns:auto 1fr auto;gap:.6rem;align-items:center;font-size:.85rem}.mg-bar{height:8px;border-radius:4px;background:var(--chip-bg);overflow:hidden}.mg-bar span{display:block;height:100%;background:var(--ui)}
.mg-plan .wb-sum{margin:0}</style>`;
    const mgMeta = {
      en: { title: "My Grammar — Japanese Points You Saved or Missed", desc: "The grammar points you saved or keep missing in practice on jpnotes.dev, sorted by JLPT level, with flashcards; the ones you've learned in a list of their own.", h1: mineRow("my-grammar").en, crumb: mineRow("my-grammar").en,
        lead: "The grammar points you saved, and the ones collected from questions you missed." },
      zh: { title: "语法本 - 收藏和做错的日语语法，按级别背", desc: "你在 jpnotes.dev 课文里加入的语法点、练习里常做错的语法点，按 JLPT 级别分开，用卡片背；标了已掌握的单独列出。", h1: mineRow("my-grammar").zh, crumb: mineRow("my-grammar").zh,
        lead: "收录你收藏的语法，以及从错题中整理的语法点。" },
    };
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", v = langVariant("my-grammar", lang), m = mgMeta[lang.code];
      writeLangPage("my-grammar", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler (2026-11-24, AdSense thin pages)
        body: `${wbCss}${mgCss}<div id="mg-app" data-index="${SITE_PATH}quiz/grammar-index.json" data-cards="${SITE_PATH}quiz/{lv}-cards.json" data-qrefs="${qrefsSrc}"><p class="mg-muted">${en ? "Loading…" : "加载中…"}</p></div><script src="${SITE_PATH}my-grammar.js?v=${mgHash}" defer></script>`,
        about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    console.log("  Generated dist/my-grammar/ (grammar cards)");

    // /my-notes/: every note the reader wrote under lesson grammar points and
    // practice questions. An empty shell: the notes script (NOTES_SRC, not in
    // this repo) fills #jp-my-notes, using the grammar index and the level's
    // question file for what each note belongs to.
    if (NOTES_SRC) {
      const mnMeta = {
        en: { title: "My Japanese Study Notes — Grammar Points and Practice Questions", desc: "The notes you wrote on jpnotes.dev under lesson grammar points and practice questions, private or shared, in one list you can search.", h1: mineRow("my-notes").en, crumb: mineRow("my-notes").en,
          lead: "The notes you wrote in lessons and practice; open one to edit or delete it where you wrote it. Notes are visible only to you. What you posted publicly, on the discussion board for example, is listed here too." },
        zh: { title: "学习笔记 - 课文语法点和练习题下写的笔记", desc: "你在 jpnotes.dev 课文语法点和练习题下面写的笔记，私有和公开的都在这里，可以搜索。", h1: mineRow("my-notes").zh, crumb: mineRow("my-notes").zh,
          lead: "查看你在课程与练习中记录的笔记，点一条回到原处，可以修改或删除。笔记只有你自己看得到；你公开发表过的内容（比如讨论区的帖子）也列在这里。" },
      };
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("my-notes", lang), m = mnMeta[lang.code];
        writeLangPage("my-notes", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler (2026-11-24, AdSense thin pages)
          body: `${wbCss}<div id="jp-my-notes" data-index="${SITE_PATH}quiz/grammar-index.json" data-quiz="${SITE_PATH}quiz/{lv}.{lang}.json"><p class="wb-muted">${en ? "Loading…" : "加载中…"}</p></div>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log("  Generated dist/my-notes/ (notes)");
    }

    // /discuss/: the guide pages that have a public discussion at the bottom
    // (data-nt="p:<slug>" in the markdown), and the latest approved comments
    // across them — the list is here, the comments come from the notes script
    // (GET /pub-recent). noindex while there are few comments.
    if (NOTES_SRC) {
      // Board threads, fetched at build time from the notes API (GET /pub/p-discuss[-zh]),
      // become pages of their own so search engines can find them; notes.js then
      // replaces the static copy with the live thread (replies, reply box). A
      // thread posted after the last deploy only exists as /discuss/?t=<id>.
      // DISCUSS_FETCH=0 (or a failed fetch) builds without them.
      const dsData = DS_DATA;
      const gdir = path.join(ROOT, "grammar", "guides");
      const escD = (t) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
      const dpages = fs.readdirSync(gdir).filter((f) => f.endsWith(".md") && fs.readFileSync(path.join(gdir, f), "utf-8").includes('data-nt="p:'))
        .map((f) => f.replace(/\.md$/, "")).sort();
      const dMeta = {
        en: { title: "Discussion — Ask About Japanese, Share What You Learned", desc: "Public discussions on jpnotes.dev: ask how to say something in Japanese, add what you know, and read the site owner's answers.", h1: "Discussion", crumb: "Discussion",
          lead: "Ask anything about Japanese or studying it — start a thread below. Posts are public once approved, and every one gets read. Pages with their own discussion are in the same list. The Chinese side of the site has its own board." },
        zh: { title: "讨论区 - 日语问题、学习心得", desc: "jpnotes.dev 的公开讨论：问某句话日语怎么说、补充你知道的、看大家的回答。", h1: "讨论区", crumb: "讨论区",
          lead: "关于日语、关于备考，想问什么都可以在下面发帖。帖子审核后公开，每条都会有人看。开了讨论区的页面也在同一个列表里。英文版有自己单独的讨论区。" },
      };
      const dCss = `<style>.ds-pages{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:.6rem;margin:0 0 1.6rem}.ds-page{display:block;padding:.8rem 1rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg);color:var(--text);text-decoration:none}.ds-page:hover{border-color:var(--ui)}.ds-page b{display:block;color:var(--text-strong);margin-bottom:.2rem}.ds-page small{color:var(--text-muted)}.ds-feed h2{font-size:1.1rem;margin:1.2rem 0 .4rem}.ds-c{padding:.7rem 0;border-bottom:1px solid var(--border)}.ds-c .ds-where{font-size:.85rem;color:var(--text-muted)}.ds-c .ds-body{margin:.25rem 0;white-space:pre-wrap;overflow-wrap:anywhere}.ds-board{margin:0 0 1.8rem}</style>`;
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", v = langVariant("discuss", lang), m = dMeta[lang.code];
        const cards = dpages.map((id) => { const t = SEO_TITLES[id] || {}; const name = (en ? t.en : t.zh) || id; return `<a class="ds-page" href="${SITE_PATH}${id}/#discuss" data-ds="${id}"><b>${escD(name.split(/ [—-] |[:：]/)[0])}</b><small data-ds-n>${en ? "Discussion" : "讨论"}</small></a>`; }).join("");
        // The threads as plain links too (notes.js replaces this box): what a crawler follows to the thread pages.
        const dsList = dsThreads(dsData[lang.code] || []).map((x) => `<li><a href="${SITE_PATH}${lang.dir}discuss/t/${x.th.id}/">${escD(x.th.ti)}</a></li>`).join("");
        writeLangPage("discuss", lang, localizePage(renderQuiz(lang, {
          ...m, nav: "", ogImage: "og-image.png", noindex: !dsList,
          // The pages' own discussions are rows of the same list (notes.js reads data-pages); no JS: plain links.
          body: `${dCss}<div class="jp-nt jp-nt-page ds-board" id="discuss" data-nt="p:discuss" data-pages="${escD(JSON.stringify(dpages.map((id) => { const t = SEO_TITLES[id] || {}; return [id, ((en ? t.en : t.zh) || id).split(/ [—-] |[:：]/)[0]]; })))}" data-more="${escD(JSON.stringify(Object.keys(COMMENT_PAGES).filter((id) => !dpages.includes(id)).map((id) => [id, COMMENT_PAGES[id][lang.code] || id])))}"><div class="ds-pages">${cards}</div>${dsList ? `<ul class="ds-static">${dsList}</ul>` : ""}</div>`,
          about: "",
          schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
        }, v, "", null), lang, localizedPageIds));
      }
      console.log(`  Generated dist/discuss/ (${dpages.length} pages with a discussion)`);
      let dsN = 0;
      for (const lang of PAGE_LANGS) {
        const en = lang.code === "en", m = dMeta[lang.code], boardUrl = `${SITE}${lang.dir}discuss/`;
        for (const { th, rs } of dsThreads(dsData[lang.code] || [])) {
          const id = `discuss/t/${th.id}`, url = `${SITE}${lang.dir}${id}/`;
          // A reader's question nobody else has answered yet stays out of search (thin page); the owner's posts are articles.
          const index = !!(th.by && th.by.o) || rs.some((r) => r.by && (r.by.o || JSON.stringify(r.by) !== JSON.stringify(th.by)));
          const last = Math.max(th.up || th.at, ...rs.map((r) => r.up || r.at));
          // A short thread is thin on its own: kept out of Google only (Bing and the others still index it).
          const short = [th, ...rs].reduce((n, x) => n + String(x.b).replace(/\s+/g, " ").trim().length, 0) < (en ? 1500 : 700);
          const plain = String(th.b).replace(/\[([^\]\n]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim();
          const desc = plain.length > 150 ? plain.slice(0, 148) + "…" : plain;
          const post = (n) => `<div class="ds-post"><div class="ds-by">${dsName(n.by, en)} · ${dsDate(n.at)}</div><div class="ds-body">${dsRich(n)}</div></div>`;
          const schema = [
            { "@context": "https://schema.org", "@type": "DiscussionForumPosting", headline: th.ti, text: String(th.b), url, datePublished: new Date(th.at).toISOString(), ...(th.up ? { dateModified: new Date(th.up).toISOString() } : {}),
              author: dsAuthor(th.by, en), inLanguage: lang.htmlLang,
              interactionStatistic: { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: rs.length },
              comment: rs.map((r) => ({ "@type": "Comment", text: String(r.b), datePublished: new Date(r.at).toISOString(), author: dsAuthor(r.by, en) })) },
            { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: boardUrl }, { "@type": "ListItem", position: 3, name: th.ti, item: url }] },
          ];
          // Its own language only: the two boards are different conversations, so no hreflang pair and no language switch target.
          const lv = { id, url, htmlAttrs: ` data-force-lang="${lang.code}"`, hreflang: "" };
          writeLangPage(id, lang, localizePage(renderQuiz(lang, {
            title: escD(`${th.ti} - ${m.h1} | jpnotes`), desc: escD(desc), h1: m.h1, crumb: m.crumb, lead: "",
            nav: "", ogImage: "og-image.png", noindex: !index, noGoogle: short,
            body: `${dCss}<div class="jp-nt jp-nt-page ds-board" id="discuss" data-nt="p:discuss"><p><a href="${SITE_PATH}${lang.dir}discuss/">← ${en ? "Back to the board" : "返回讨论区"}</a></p><h2 class="bd-title">${escD(th.ti)}</h2>${post(th)}<h3>${rs.length ? (en ? `${rs.length} ${rs.length === 1 ? "reply" : "replies"}` : `${rs.length} 条回复`) : en ? "No replies yet" : "还没有回复"}</h3>${rs.map(post).join("")}</div>`,
            about: "", schema: JSON.stringify(schema).replace(/</g, "\\u003c"),
          }, lv, "", null), lang, localizedPageIds));
          if (index) DISCUSS_THREADS.push([`${lang.dir}${id}/`, new Date(last + 9 * 3600e3).toISOString().slice(0, 10)]);
          dsN++;
        }
      }
      if (dsN) console.log(`  Generated ${dsN} /discuss/ thread pages (${DISCUSS_THREADS.length} indexable)`);
    }

    // /progress/: 学习进度 — every level and skill on one page (site/progress.js; asked for on 2026-12-17: progress
    // was split over the practice pages, the review pages and the account dialog).
    const PG_JS = TODAY_JS_SRC + fs.readFileSync(path.join(ROOT, "site", "progress.js"), "utf-8");
    fs.writeFileSync(path.join(ROOT, "dist", "progress.js"), PG_JS, "utf-8");
    const pgHash = require("crypto").createHash("md5").update(PG_JS).digest("hex").slice(0, 8);
    {
      // How many questions each practice page has — the same lists as progress-index.json, so the home page, the
      // practice pages and /progress/ say one number (the home page counted source files: a 文章の文法 question was
      // "reading" there and grammar on its page, and the questions shared with the level below were left out).
      const homeCounts = (h) => h.replace(/%%QN:(N[1-5]):(\w+)%%/g, (m0, L, g) => {
        const b = quizBundles[L]; if (!b) throw new Error(`build.js: no question bank for ${m0}`);
        const qs = b.practice.questions.filter((x) => !x.pre);
        return String(g === "all" ? qs.length : qs.filter((x) => b.practice.types[x.type].g === g).length);
      });
      for (const f of HOME_FILES) {
        const p = path.join(ROOT, f), h = homeCounts(fs.readFileSync(p, "utf-8").replace(HOME_DASH_SLOT, () => homeDashHtml(pgSrc)));
        if (/%%QN:/.test(h)) throw new Error("build.js: a question count on the home page was not filled in");
        fs.writeFileSync(p, h, "utf-8");
      }
    }
    const pgMeta = {
      en: { title: "Progress — Every JLPT Level and Skill on One Page", desc: "What you have done on jpnotes.dev: questions answered and accuracy by level and skill, grammar points, mock tests, streak and reviews due.", h1: mineRow("progress").en, crumb: mineRow("progress").en, lead: "" },
      zh: { title: "学习进度 - 各级别、各项目学到哪了", desc: "在 jpnotes.dev 学到哪了：各级别词汇、语法、听力、阅读做了多少题、正确率多少，掌握了多少语法点，模拟题几分，今天该复习什么。", h1: mineRow("progress").zh, crumb: mineRow("progress").zh, lead: "" },
    };
    const pgCss = `<style>.pg-sum{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.6rem;margin:0 0 1.6rem}
.pg-sum>*{display:block;padding:.7rem .9rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg);color:var(--text-muted);font-size:.84rem;line-height:1.45;text-decoration:none}
.pg-sum b{display:block;font-size:1.7rem;line-height:1.25;color:var(--text-strong);font-variant-numeric:tabular-nums}.pg-sum a:hover{border-color:var(--ui)}.pg-sum a b{color:var(--ui)}
.pg-lv{margin:0 0 1.6rem}.pg-lv h2{margin:0 0 .3rem;font-size:1.25rem}.pg-lv h2 small{font-size:.82rem;font-weight:400;color:var(--text-muted);margin-left:.4rem}
.pg-lv ul{list-style:none;margin:0;padding:0}.pg-lv li{margin:0;border-bottom:1px solid var(--border)}
.pg-lv a{display:grid;grid-template-columns:5.6rem minmax(0,1fr) 7.6rem 7.2rem;align-items:center;gap:.2rem 1rem;padding:.6rem .3rem;color:var(--text);text-decoration:none}html[lang="en"] .pg-lv a{grid-template-columns:9.4rem minmax(0,1fr) 5.6rem 7.6rem}
.pg-tm{display:grid;grid-template-columns:5.6rem minmax(0,1fr) 7.6rem 3.4rem;align-items:center;gap:.2rem 1rem;padding:.6rem .3rem}.pg-tm b{font-weight:600}.pg-time h2 small{margin-left:.6rem}html[lang="en"] .pg-tm{grid-template-columns:6.4rem minmax(0,1fr) 6rem 3.4rem}.pg-ck{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem 1.4rem;margin:.6rem 0 1rem;color:var(--text-muted);font-size:.9rem}.pg-lv .pg-ck li{border:0}.pg-ck .wb-btn{min-height:44px}.pg-ck>span:empty{display:none}
.pg-lv ul.pg-seals{display:grid;grid-template-columns:repeat(auto-fill,minmax(7.4rem,1fr));gap:1rem .4rem;margin:.8rem 0}.pg-lv .pg-seals li{border:0}.pg-seals li>*{display:flex;flex-direction:column;align-items:center;gap:.25rem;width:100%;padding:.7rem .2rem;border:0;border-radius:var(--radius);background:none;color:var(--text-muted);font:inherit;text-align:center}.pg-seals button{cursor:pointer}.pg-seals button:hover{background:var(--ui-soft)}.pg-seals b{margin-top:.3rem;font-size:.92rem;font-weight:600}.pg-seals button b{color:var(--text-strong)}.pg-seals small{font-size:.8rem}.pg-seals .sl{width:6.4rem;height:6.4rem}.pg-seals .rd small{padding:.15rem .9rem;border:1.5px solid var(--ui);border-radius:var(--radius);color:var(--ui);font-weight:600}#seals{scroll-margin-top:1rem}
.pg-tp{display:flex;flex-wrap:wrap;gap:.4rem;margin:.6rem 0 .9rem}.pg-tp button{font:inherit;font-size:.9rem;padding:.3rem .9rem;border:1px solid var(--border);border-radius:999px;background:none;color:var(--text-muted);cursor:pointer}.pg-tp button[aria-pressed="true"]{background:var(--ui);border-color:var(--ui);color:var(--ui-on);font-weight:600}.pg-tp .pg-sh{margin-left:auto;border-radius:var(--radius);color:var(--ui);font-weight:600}.pg-tp .pg-sh:hover{border-color:var(--ui)}
.pg-th{display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem 1.2rem;margin:0 0 1rem;color:var(--text-muted);font-size:.92rem}.pg-th>b{font-size:1.9rem;line-height:1.2;color:var(--text-strong);font-variant-numeric:tabular-nums}.pg-th span b{font-size:1.15rem;color:var(--text-strong)}.pg-th small{flex-basis:100%;font-size:.85rem}
.pg-wk{display:grid;grid-template-columns:repeat(7,1fr);gap:.5rem;max-width:26rem;margin:0 0 1.1rem}.pg-wk.pg-mo{grid-template-columns:repeat(12,1fr);max-width:none}.pg-wk>span{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:7rem}.pg-wk small{font-size:.72rem;line-height:1.5;color:var(--text-muted);font-variant-numeric:tabular-nums}.pg-wk i{flex:none;width:100%;border-radius:3px 3px 0 0;background:var(--ui);opacity:.6}.pg-wk .now i{opacity:1}.pg-wk em{width:100%;padding-top:.2rem;border-top:1px solid var(--border);text-align:center;font-style:normal;font-size:.76rem;line-height:1.4;color:var(--text-muted)}.pg-wk u{height:1.1rem;font-size:.74rem;line-height:1.1rem;text-decoration:none;color:var(--ui);white-space:nowrap}.pg-wk .now em{color:var(--text-strong);font-weight:700}.pg-wk .f em{opacity:.5}
.pg-cal{display:grid;grid-template-columns:repeat(7,2.3rem);gap:.35rem;margin:0 0 1.1rem;font-size:.85rem;font-variant-numeric:tabular-nums}.pg-cal em{font-style:normal;font-size:.74rem;text-align:center;color:var(--text-muted)}.pg-cal span{display:flex;align-items:center;justify-content:center;height:2.3rem;border-radius:50%;color:var(--text-muted)}.pg-cal .ok{background:var(--ui);color:var(--ui-on);font-weight:600}.pg-cal .l1{opacity:.55}.pg-cal .l2{opacity:.8}.pg-cal .now{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--ui)}.pg-cal .f{opacity:.4}
@media(max-width:600px){.pg-tm{grid-template-columns:4.6rem minmax(0,1fr) auto}.pg-tm .pg-r{display:none}.pg-cal{grid-template-columns:repeat(7,2rem)}.pg-cal span{height:2rem}.pg-wk.pg-mo{gap:.2rem}.pg-wk.pg-mo small,.pg-wk.pg-mo u{font-size:.62rem}}
.pg-lv a:hover{background:var(--ui-soft)}.pg-lv a b{font-weight:600}.pg-bar{height:8px;border-radius:4px;background:var(--border);overflow:hidden}.pg-bar i{display:block;height:100%;background:var(--ui);border-radius:4px}
.pg-n,.pg-r{font-size:.88rem;color:var(--text-muted);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}.pg-note{font-size:.85rem}.pg-lv .pg-done{margin:.5rem .3rem 0;font-size:.9rem}.pg-lv .pg-done a{display:inline;padding:0;color:var(--link)}.pg-lv .pg-done a:hover{background:none;text-decoration:underline}
@media(max-width:600px){.pg-sum{grid-template-columns:repeat(2,minmax(0,1fr))}.pg-lv a,html[lang="en"] .pg-lv a{grid-template-columns:1fr auto;gap:.15rem .8rem}.pg-lv a b{grid-row:1}.pg-bar{grid-row:2;grid-column:1/-1;height:6px}.pg-n{grid-row:1;grid-column:2}.pg-r{grid-row:3;grid-column:1/-1;text-align:left}.pg-r:empty{display:none}}</style>`;
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", v = langVariant("progress", lang), m = pgMeta[lang.code];
      writeLangPage("progress", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler
        body: `${wbCss}${pgCss}<div id="pg-app" data-src="${pgSrc}" data-index="${SITE_PATH}quiz/grammar-index.json"><p class="wb-muted">${en ? "Loading…" : "加载中…"}</p></div><script src="${SITE_PATH}progress.js?v=${pgHash}" defer></script>`,
        about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }

    // /review/#go: the review itself — words, grammar cards and missed questions due, in one run (site/review.js); the
    // questions are done on the practice pages (#today). It is started from the home page's 今日学习 (aileen, 2026-12-24:
    // Phase 5.3): without #go the page leads there, #wrong to /wrong-questions/, below. No title or breadcrumb to see: the
    // card is the page; the way out is in its top row.
    const RV_JS = TODAY_JS_SRC + fs.readFileSync(path.join(ROOT, "site", "review.js"), "utf-8");
    fs.writeFileSync(path.join(ROOT, "dist", "review.js"), RV_JS, "utf-8");
    const rvHash = require("crypto").createHash("md5").update(RV_JS).digest("hex").slice(0, 8);
    const rvMeta = {
      en: { title: "Today’s Review — Words, Grammar and Missed Questions Due", desc: "The words, grammar cards and missed questions due for review on jpnotes.dev, done in one run.", h1: "Today’s review", crumb: "Today’s review", lead: "" },
      zh: { title: "今日复习 - 到期的单词、语法和错题一次做完", desc: "jpnotes.dev 上到期要复习的单词、语法卡和错题，一次做完。", h1: "今日复习", crumb: "今日复习", lead: "" },
    };
    const rvCss = `<style>#rv-app{margin-top:0}#quiz-feedback{display:none}.gram.mine>.breadcrumb,.gram.mine>.quiz-head{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.rv-au{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;vertical-align:middle;margin-left:.4rem;border:1px solid var(--border,#ccc);border-radius:50%;background:transparent;color:var(--ui);cursor:pointer;padding:0}
.td-bar{height:6px;border-radius:3px;background:var(--chip-bg);overflow:hidden;margin:0 0 1rem}.td-bar i{display:block;height:100%;background:var(--ui)}#rv-app .wb-top{justify-content:space-between;font-variant-numeric:tabular-nums}#rv-app .wb-top .wb-link{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}#rv-app .wb-top .wb-link:hover{text-decoration:underline}
.rv-end{padding:2.6rem 1.2rem}.rv-end h2{margin:0 0 .5rem;padding:0;border:0;background:none;font-size:1.35rem;color:var(--text-strong)}.rv-end p{margin:0 0 1.5rem;color:var(--text-muted)}.rv-end p b{color:var(--text-strong)}.rv-end .hd-n{white-space:nowrap}.rv-end .wb-btn{min-height:44px}.rv-ok{margin-right:.4rem;color:var(--ui)}
.rv-cl{margin:1.2rem 0 .2rem;font-size:1.35rem;line-height:2.2}.rv-cl b.cl{color:var(--accent)}.rv-gap{display:inline-block;min-width:3em;padding:0 .4em;border-bottom:2px solid var(--accent);color:var(--accent);text-align:center}.rv-clt{margin:0 0 1rem}
.rv-sk i{display:block;width:8rem;height:1.2rem;margin:.6rem 0 1.4rem;border-radius:6px;background:var(--chip-bg)}.rv-sk b{display:block;height:16rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--chip-bg);opacity:.6}</style>`;
    for (const lang of PAGE_LANGS) {
      const en = lang.code === "en", v = langVariant("review", lang), m = rvMeta[lang.code];
      writeLangPage("review", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler (2026-11-24, AdSense thin pages)
        body: `<script>(function(){function go(){var h=location.hash;if(/^#go(=(words|grammar|questions))?(&lv=(n[1-5]|x))?(&b=[\\w-]+)?$/.test(h))return;document.documentElement.style.visibility="hidden";location.replace(h==="#wrong"?"${SITE_PATH}${lang.dir}wrong-questions/"+location.search:"${SITE_PATH}"+location.search+"#today")}go();window.addEventListener("hashchange",go)})()</script>${wbCss}${mgCss}${rvCss}<div id="rv-app" data-ids="${pgSrc}" data-index="${SITE_PATH}quiz/grammar-index.json" data-cards="${SITE_PATH}quiz/{lv}-cards.json" data-audio="${AUDIO_BASE}/words/"><div class="rv-sk" role="status" aria-label="${en ? "Loading" : "载入中"}"><i></i><b></b></div></div><script src="${SITE_PATH}review.js?v=${rvHash}" defer></script>`,
        about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", null), lang, localizedPageIds));
    }
    console.log("  Generated dist/review/ (the review)");

    // /wrong-questions/: 错题本 — every question missed, of all levels, to look up, filter and practise again (aileen,
    // 2026-12-24: Phase 5.2). The practice app in its mode `wrong` (site/quiz.js) on the same record (jp_quiz_v1 answers /
    // review): nothing of its own is stored. The list is drawn from a light index per level of the question ids (quiz/wq-n2:
    // id → [part, revision, line, second line, level when it isn't the id's]); a question itself comes with its part's data
    // file (partSrc) once it is opened or practised.
    const WQ_PARTS = ["moji", "bunpou", "dokkai", "choukai"];
    const wqBare = (h) => String(h).replace(/<rt>[\s\S]*?<\/rt>|<rp>[\s\S]*?<\/rp>|<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const wqLight = (h) => String(h).replace(/<rp>[\s\S]*?<\/rp>/g, "").replace(/\n/g, " ");
    // What stands in the list for a question: the stem; a passage's question over the passage's first words; the sentence
    // around the blank (文章の文法); for listening the question asked, or the line that is answered.
    const wqLine = (q, P, isCkQ) => {
      if (isCkQ) return [wqLight(q.type === "hatsuwa" ? q.ck.scene : q.ck.question || (q.ck.lines[0] || [])[1] || ""), ""];
      const lines = P ? String(P.html).split("\n").map((l) => l.trim()).filter((l) => l && !/^\|/.test(l)) : [];
      if (q.type === "bunshou") {
        const line = lines.find((l) => l.includes(`[[${q.blank}]]`)) || lines[0] || "", s = (line.match(/[^。！？]*[。！？]?」?/g) || [line]).find((x) => x.includes(`[[${q.blank}]]`)) || line;
        return [wqLight(s).replace(`[[${q.blank}]]`, '<span class="q-blank">（　）</span>').replace(/\[\[(\d+)\]\]/g, "（$1）"), ""];
      }
      if (P) { const x = [...wqBare(lines.join(" "))]; return [wqLight(q.q || ""), x.slice(0, 46).join("") + (x.length > 46 ? "…" : "")]; }
      return [wqLight(q.stem || q.q || "").replace(/（　）/, '<span class="q-blank">（　）</span>').replace(/\[(_|★)\]/g, (m, s) => (s === "★" ? " ★ " : " ＿ ")), ""];
    };
    const wqIx = {};   // by the id's prefix: the reader's record knows only ids
    for (const [L, b] of Object.entries(quizBundles)) for (const q of b.practice.questions) {
      if (q.pre) continue;   // a question two banks share belongs to the level it tests (its other copy is marked 预习)
      const p = q.id.slice(0, 2), g = b.practice.types[q.type].g, [h, x] = wqLine(q, q.passage && b.practice.passages[q.passage], g === "choukai");
      if (!h || WQ_PARTS.indexOf(g) < 0) throw new Error(`build.js: no line for ${q.id} on /wrong-questions/`);
      (wqIx[p] = wqIx[p] || {})[q.id] = [WQ_PARTS.indexOf(g), q.rev || 1, h, x].concat("N" + p[1] !== L ? [L] : []);
    }
    const wqSrc = Object.fromEntries(Object.entries(wqIx).map(([p, o]) => [p, writeQuizData(`wq-${p}.json`, o)]));
    const wqMeta = {
      en: { title: "Missed Questions — Look Up, Filter and Practise Again", desc: "Every practice question you have missed on jpnotes.dev, from all levels: filter by level and part, open the explanation, redo them." },
      zh: { title: "错题本 - 查看、筛选、重练做错的题", desc: "在 jpnotes.dev 练习中答错的题都在这里：按级别和题型筛选，查看解析，错题重练。" },
    };
    for (const lang of PAGE_LANGS) {
      const v = langVariant("wrong-questions", lang), m = { ...wqMeta[lang.code], h1: mineRow("wrong-questions")[lang.code], crumb: mineRow("wrong-questions")[lang.code], lead: '<span id="wq-n"></span>' };
      const parts = Object.fromEntries(Object.entries(partSrc).map(([L, o]) => [L, Object.fromEntries(Object.entries(o).map(([g, s]) => [g, s[lang.code]]))]));
      writeLangPage("wrong-questions", lang, localizePage(renderQuiz(lang, {
        ...m, nav: "", ogImage: "og-image.png", noindex: true,   // personal: empty for a crawler
        pre: `<style>${minifyCss(fs.readFileSync(path.join(ROOT, "site", "wrong-questions.css"), "utf-8"))}</style>`, about: "",
        schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] }]).replace(/</g, "\\u003c"),
      }, v, "", `data-mode="wrong" data-ix='${JSON.stringify(wqSrc)}' data-parts='${JSON.stringify(parts)}'`), lang, localizedPageIds));
    }
    console.log("  Generated dist/wrong-questions/");
  }
}

module.exports = { run };
