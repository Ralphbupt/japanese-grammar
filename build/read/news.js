const fs = require("fs");
const path = require("path");
const { fixReadings } = require("../../lib/ruby-fixes");
const { ROOT, extHint, NEWS_RATE, ARTICLE_LEVELS, SITE, SITE_PATH, PAGE_LANGS } = require("../config");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { minifyCss } = require("../frame/scripts");
const { gaEsc } = require("../learn/audio-page");
const { WORDS_LIB, WT_JS_HASH } = require("../learn/word-tip");
const { furiganaText } = require("../text/furigana");

// The tag shows the page's own level when the point was tested there, else
// the nearest higher one (examLevels order).
// Tap-a-word on lesson pages (since 2026-11-23): example sentences carry
// data-wsp (audio pass), the vocabulary table's words are tappable with the
// table's own reading and meaning, and each lesson gets a dictionary per
// language (dist/quiz/w-lessonNN.{zh,en}.json) for site/word-tip.js. Words
// with no meaning yet are listed in dist/.lesson-words-todo.json (write them
// into questions/words/{level}.json, then rebuild).
// a loanword's origin note in one language, as a list to append to a word entry
// The podcast's news texts (import-articles.js), newest first.
const loadArticles = () => {
  const dir = path.join(ROOT, "questions", "articles");
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => /^(ep|nh)\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1));
};
const AR_CSS = `
.ar-f{display:flex;flex-wrap:wrap;gap:.4rem;margin:1.2rem 0 .8rem}.ar-f button,.ar-bar button,.ar-bar select,.ar-more{font:inherit;font-size:.9rem;padding:.35rem .9rem;border:1px solid var(--border);border-radius:99px;background:var(--card-bg);color:var(--text);cursor:pointer}
.ar-f button[aria-pressed=true],.ar-bar button[aria-pressed=true]{background:var(--ui);border-color:var(--ui);color:var(--ui-on)}
.ar-l{list-style:none;margin:0;padding:0}.ar-l li{display:flex;align-items:center;gap:.5rem;margin:0;border-bottom:1px solid var(--border)}.ar-pb{flex:none;width:2.7rem;height:2.7rem;border:1px solid var(--border);border-radius:50%;background:var(--card-bg);color:var(--ui);font-size:.95rem;padding:0 0 0 .15rem;cursor:pointer}.ar-pb:hover{background:var(--ui);color:var(--ui-on)}.ar-l a{display:block;flex:1;min-width:0;padding:.85rem .4rem;color:inherit;text-decoration:none;border-radius:8px}.ar-l a:hover{background:var(--ui-soft)}
.ar-l span{display:block}.ar-t{font-size:1.12rem;font-weight:600;line-height:1.9}.ar-s{font-size:.95rem;line-height:1.5}.ar-m{font-size:.82rem;color:var(--text-muted);margin-top:.15rem}.ar-l li.ar-done .ar-m::after{content:" · " attr(data-x);color:var(--ui);font-weight:600}
.ar-more{display:block;margin:1rem auto 0}.ar-none{color:var(--text-muted);padding:1.5rem 0}
#ar-view{margin-top:1rem}.ar-back{display:inline-block;border:0;background:none;color:var(--link);font:inherit;cursor:pointer;padding:.3rem 0}#ar-view h2{font-size:1.5rem;line-height:1.8;margin:.3rem 0 0;border:0;padding:0}.ar-sub{color:var(--text-muted);margin:.1rem 0 0}
.ar-bar{position:sticky;top:0;z-index:20;display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;margin:1rem 0 .6rem;padding:.6rem 0;background:var(--bg);border-bottom:1px solid var(--border)}.ar-bar .ar-play{background:var(--ui);border-color:var(--ui);color:var(--ui-on);font-weight:600;min-width:6.5rem}.ar-bar .ar-time{font-size:.82rem;color:var(--text-muted);font-variant-numeric:tabular-nums}
.ar-p{display:grid;grid-template-columns:2rem 1fr;gap:0 .5rem;padding:.45rem .5rem;border-radius:10px;scroll-margin:6rem}.ar-p.ar-on{background:var(--ui-soft)}.ar-p .ar-ja{font-size:1.16rem;line-height:2.15;margin:0}
.ar-p .ar-b{width:2rem;height:2rem;margin-top:.45rem;border:0;border-radius:50%;background:none;color:var(--ui);font-size:.8rem;cursor:pointer}.ar-p .ar-b:hover{background:var(--ui-soft)}
.ar-p .ar-tr{grid-column:2;margin:0 0 .2rem;font-size:.95rem;line-height:1.6;color:var(--text-muted)}.ar-p .ar-tb{border:0;background:none;color:var(--link);font:inherit;font-size:.82rem;cursor:pointer;padding:.1rem 0}
#ar-view.ar-cover .ar-p:not(.ar-open) .ar-ja{filter:blur(7px);opacity:.55;user-select:none;cursor:pointer}#ar-view.ar-cover .ar-p:not(.ar-open) .ar-q{pointer-events:none}#ar-view.ar-cover .ar-p:not(.ar-open) .ar-tr{display:none}
.ar-end{margin:1.6rem 0 0;padding-top:1.1rem;border-top:1px solid var(--border)}.ar-end h3{font-size:1.05rem;margin:0 0 .5rem}.ar-v{list-style:none;margin:0 0 1.2rem;padding:0;columns:2;column-gap:2rem}.ar-v li{display:flex;align-items:center;gap:.6rem;break-inside:avoid;margin:0;padding:.25rem 0;line-height:1.7}.ar-v li>span{flex:none}.ar-v li>span+span{flex:1;min-width:0;color:var(--text-muted);font-size:.92rem;line-height:1.5}.ar-wb{flex:none;width:2.1rem;height:2.1rem;border:1px solid var(--ui);border-radius:50%;background:none;color:var(--ui);font-size:1rem;line-height:1;padding:0;cursor:pointer}.ar-wb.on{background:var(--ui-soft);border-color:transparent}.ar-wall{float:right;font:inherit;font-size:.85rem;font-weight:400;border:1px solid var(--border);border-radius:99px;background:var(--card-bg);color:var(--ui);padding:.25rem .8rem;cursor:pointer}.ar-wall:disabled{color:var(--text-muted);cursor:default}
.ar-h{font-size:1.05rem;font-weight:700;margin:1.4rem 0 .3rem;padding:0 .5rem}.ar-qz{margin:0 0 1.4rem;padding-left:1.4rem}.ar-qz li{margin:.5rem 0;line-height:1.8}.ar-qz button{border:0;background:none;color:var(--link);font:inherit;font-size:.9rem;cursor:pointer;padding:0 0 0 .5rem}.ar-qz b:not([hidden]){display:block;font-weight:600;color:var(--ui)}
.ar-go{display:flex;flex-wrap:wrap;gap:.6rem 1.2rem;align-items:center}.ar-go button{font:inherit;font-weight:600;border:0;border-radius:10px;background:var(--ui);color:var(--ui-on);padding:.65rem 1.3rem;cursor:pointer}
@media (min-width:769px){.ar-bar{top:calc(3.7rem + var(--sat))}}@media (max-width:768px){.ar-bar{transition:top var(--transition-slow)}html:not(.mbar-hidden) .ar-bar{top:calc(var(--mbar-h, 48px) + var(--sat))}html.mbar-hidden .ar-bar{top:var(--sat)}.ar-v{columns:1}.ar-p{padding:.4rem 0;grid-template-columns:1.7rem 1fr;gap:0 .3rem}.ar-p .ar-b{width:1.7rem}.ar-bar{gap:.35rem}.ar-bar button,.ar-bar select{font-size:.84rem;padding:.35rem .6rem}.ar-bar .ar-play{min-width:5.2rem}.ar-bar select{width:4.2rem}.ar-listen .ar-time{display:none}.ar-listen .ar-bar{gap:.3rem}.ar-listen .ar-bar button,.ar-listen .ar-bar select{font-size:.8rem;padding:.35rem .5rem}.ar-listen .ar-bar .ar-play{min-width:4.6rem}.ar-listen .ar-bar select{width:3.7rem}}@media (max-width:380px){.ar-bar .ar-time{display:none}}`;
// The 新闻 tab: one page per level and skill with the list of articles; an article opens in the page
// (#ep120, site/articles.js) from dist/articles/<id>.<lang>.json. Reading shows the text and keeps the
// translation folded; listening (…-news-audio, noindex: the same list) covers the text first.
const ARTICLES = loadArticles();
const AR_JS = fs.readFileSync(path.join(ROOT, "site", "articles.js"), "utf-8"), AR_HASH = require("crypto").createHash("md5").update(AR_JS).digest("hex").slice(0, 8);

async function run(site) {
  const { kuro, localizedPageIds } = site;

  if (ARTICLES.length) {
    fs.mkdirSync(path.join(ROOT, "dist", "articles"), { recursive: true });
    fs.writeFileSync(path.join(ROOT, "dist", "articles.js"), AR_JS, "utf-8");
    await WORDS_LIB.init();
    for (const a of ARTICLES) {
      a.titleHtml = await furiganaText(kuro, a.title).then((h) => fixReadings(h).replace(/<rp>.*?<\/rp>/g, ""));
      // Words: the article's own list first (its meanings fit the story), then the site's dictionary.
      const key = `article:${a.id}`, own = new Map(a.words.map((w) => [w[0], w])), text = (h) => h.replace(/<rt>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
      const lines = a.s.map((x) => text(x.ja)); WORDS_LIB.wordsOf(key, lines);
      const dict = WORDS_LIB.dictionary(key), known = (k) => { const e = dict[k]; return own.has(k) || (typeof e === "string" ? Array.isArray(dict[e]) && !!dict[e][1] : !!(e && e[1])); };
      a.wsp = lines.map((line) => {
        const hit = [];
        for (const w of a.words) for (let at = -1; (at = line.indexOf(w[0], at + 1)) >= 0;) hit.push([at, w[0], w[0]]);
        let from = 0;
        for (const [sf, lemma] of WORDS_LIB.spansOf(line)) { const at = line.indexOf(sf, from); if (at < 0) continue; from = at + sf.length; if (known(lemma)) hit.push([at, sf, lemma]); }
        hit.sort((x, y) => x[0] - y[0] || y[1].length - x[1].length);
        let end = 0; return hit.filter((h) => h[0] >= end && ((end = h[0] + h[1].length), true)).map((h) => [h[1], h[2]]);
      });
      const used = new Set(a.wsp.flat().map((w) => w[1]).concat(a.words.map((w) => w[0])));
      for (const code of ["zh", "en"]) {
        const w = {}, put = (k) => { const o = own.get(k), e = dict[k]; if (w[k]) return; if (o) w[k] = [o[1], o[code === "zh" ? 2 : 3]]; else if (typeof e === "string") { w[k] = e; put(e); } else if (e) w[k] = [e[0], e[1][code]].concat(e[2] ? [e[2][code]] : []); };
        used.forEach(put);
        fs.writeFileSync(path.join(ROOT, "dist", "articles", `${a.id}.${code}.json`), JSON.stringify({ id: a.id, t: a.titleHtml, tr: a[code], v: a.words.map((x) => x[0]), k: a.talk || 0, q: a.quiz || [], s: a.s.map((x, i) => [x.ja, x[code], x.t[0], x.t[1], a.wsp[i]]), w }));
      }
    }
    console.log(`  Generated dist/articles/ (${ARTICLES.length} articles)`);
  }
  const writeArticlePages = async (level, { navLinks, renderQuiz }) => {
    const lv = level.toLowerCase(), list = ARTICLES.filter((a) => a.lv === ARTICLE_LEVELS[lv]), n = list.length, FIRST = 20, jaOnly = /^N[123]$/.test(level);
    if (!n) throw new Error(`no articles for ${level}`);
    for (const mode of ["read", "listen"]) for (const lang of PAGE_LANGS) {
      const listen = mode === "listen", id = listen ? `${lv}-news-audio` : `${lv}-news`, en = lang.code !== "zh", code = en ? "en" : "zh", T = (a, b) => (en ? b : a), v = langVariant(id, lang);
      const min = (a) => { const s = Math.round((a.s[a.s.length - 1].t[1] - a.s[0].t[0]) / NEWS_RATE[lv]); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
      const chars = (a) => a.s.reduce((c, x) => c + x.ja.replace(/<rt>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "").length, 0);
      const rowOf = (a) => `<li data-id="${a.id}" data-at="${a.s[0].t[0]}"><a href="#${a.id}"><span class="ar-t" lang="ja">${a.titleHtml}</span><span class="ar-s">${gaEsc(a[code])}</span><span class="ar-m">${[a.date.replace(/-/g, "."), listen ? min(a) : T(`${chars(a)} 字`, `${chars(a)} characters`)].join(" · ")}</span></a><button type="button" class="ar-pb" aria-label="${T("播放", "Play")}">▶</button></li>`;
      fs.writeFileSync(path.join(ROOT, "dist", "articles", `${id}.${code}.json`), JSON.stringify(list.map((a) => [a.id, rowOf(a)])));
      const hash = require("crypto").createHash("md5").update(list.map(rowOf).join("")).digest("hex").slice(0, 8);
      const aud = T(jaOnly ? "全日语" : "慢速朗读", jaOnly ? "all in Japanese" : "read slowly");
      const N = n >= 20 ? `${Math.floor(n / 10) * 10}+` : n;   // the list grows every day; the titles shouldn't change with it
      const m = listen ? {
        title: T(`${level} 日语新闻听力 - ${N} 篇，${aud}，先听再看原文`, `${level} Japanese News Listening — ${N} Stories with Text and Audio`),
        desc: T(`${N} 篇适合 ${level} 的日语新闻，${aud}，每篇${jaOnly ? "三四" : "两"}分钟左右。先听，再对照带假名的原文和中文翻译。`, `${N} Japanese news stories for ${level}, ${aud}, about ${jaOnly ? "four" : "two"} minutes each. Listen first, then check the text with furigana and English.`),
        h1: T(`${level} 听新闻`, `${level} news listening`), crumb: T(`${level} 听新闻`, `${level} news (audio)`),
        lead: jaOnly ? T("新闻加解说，全程日语，三四分钟一篇。先听一遍，再打开文字对照。", "The news and a talk about it, all in Japanese, about four minutes each. Listen once, then open the text.") : T("每篇两分钟左右。先听一遍，再打开文字对照。", "About two minutes each. Listen once, then open the text."),
      } : {
        title: T(`${level} 日语新闻阅读 - ${N} 篇，带假名、翻译和朗读`, `${jaOnly ? "" : "Easy "}Japanese News for ${level} Reading — ${N} Stories with Furigana & Audio`),
        desc: T(`${N} 篇适合 ${level} 的日语新闻：汉字标假名，逐句中文翻译，有朗读，生词点一下就能查、能收藏。${jaOnly ? "每篇还有日语解说和三道问答。" : ""}免费。`, `${N} Japanese news stories for ${level}: furigana, a translation for every sentence, audio, and tap-to-look-up words.${jaOnly ? " Each comes with a talk in Japanese and three questions." : ""} Free.`),
        h1: T(`${level} 读新闻`, `${level} news reading`), crumb: T(`${level} 读新闻`, `${level} news`),
        lead: jaOnly ? T("真实新闻加日语解说，最后用日语答三道题。", "Real news with a talk about it in Japanese, then three questions to answer.") : T("用简单日语写的真实新闻，两三分钟读完一篇。", "Real news in easy Japanese, two or three minutes each."),
      };
      const chips = [["", T("全部", "All")], ["new", listen ? T("没听过", "Not heard yet") : T("没读过", "Unread")]];
      const body = `<div id="ar" data-mode="${mode}" data-lv="${level}" data-rate="${NEWS_RATE[lv]}" data-en="${en ? 1 : 0}" data-src="${SITE_PATH}articles/" data-list="${SITE_PATH}articles/${id}.${code}.json?v=${hash}" data-mp3="https://audio.jpnotes.dev/podcast/" data-pod="https://podcast.jpnotes.dev/${en ? "" : "zh/"}" data-n="${n}">
<div id="ar-list"><div class="ar-f" role="group" aria-label="${T("筛选", "Filter")}">${chips.map((c, i) => `<button type="button" data-f="${c[0]}" aria-pressed="${i === 0}">${c[1]}</button>`).join("")}</div>
<ol class="ar-l">${list.slice(0, FIRST).map(rowOf).join("\n")}</ol>${n > FIRST ? `<button type="button" class="ar-more">${T("再显示 20 篇", "Show 20 more")}</button>` : ""}</div>
<article id="ar-view" hidden></article></div>${extHint("news", !en, SITE_PATH)}
<div id="wt" hidden data-src="${SITE_PATH}articles/none.json" data-en="${en ? 1 : 0}" data-lv="${lv}" data-via="article"></div><script src="${SITE_PATH}word-tip.js?v=${WT_JS_HASH}" defer></script><script src="${SITE_PATH}articles.js?v=${AR_HASH}" defer></script>`;
      const more = T(`文章来自本站的播客 <a href="https://podcast.jpnotes.dev/zh/${jaOnly ? "nihongo/" : ""}">${jaOnly ? "日本語で聞くニュース" : "Japanese Daily News"}</a>。${jaOnly ? "" : "想听逐句讲解，点文章末尾的链接。"}`, `The stories come from our podcast <a href="https://podcast.jpnotes.dev/${jaOnly ? "nihongo/" : ""}">${jaOnly ? "日本語で聞くニュース" : "Japanese Daily News"}</a>.${jaOnly ? "" : " Each one links to its episode, which explains it sentence by sentence."}`);
      const schema = JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["jpnotes.dev", SITE], [level, `${SITE}${level}/`], [m.crumb, v.url]].map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x[0], item: x[1] })) });
      writeLangPage(id, lang, localizePage(renderQuiz(lang, { ...m, nav: navLinks(id, en), body, more, schema, noindex: true }, v, level, null).replace("</style>", `${minifyCss(AR_CSS)}</style>`), lang, localizedPageIds));
      // All news pages (read + listen, all levels) stay noindex and out of sitemap.xml / llms.txt.
    }
    console.log(`  Generated dist/${lv}-news/ + ${lv}-news-audio/ (${n} articles)`);
  };

  Object.assign(site, { writeArticlePages });
}

module.exports = { ARTICLES, run };
