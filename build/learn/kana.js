const fs = require("fs");
const path = require("path");
const KANA = require("../../lib/kana.js");
const { ROOT, AUDIO_BASE } = require("../config");
const { minifyCss } = require("../frame/scripts");

// ```kana blocks (the syllabary page, lesson00): `seion` / `seion-kata` /
// `dakuon` / `yoon` → a chart of buttons (tap = hear it, row label = hear the
// row, あ / ア switch, romaji on / off), `quiz` → the kana quiz. Real tables of
// real kana, so the page reads the same without its script. Data: lib/kana.js;
// sounds: audio/kana/index.json (tools/kana-audio.py), a cell gets no sound
// while its file is missing. Script site/kana.js.
const KANA_SPK = '<svg class="kr-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
// The reader's saved choice of script and romaji (site/kana.js, localStorage jp_kana) before the first paint.
const KANA_EARLY = `try{var s=JSON.parse(localStorage.getItem('jp_kana'))||{},d=document.documentElement;d.setAttribute('data-km',s.m==='h'||s.m==='k'?s.m:'b');if(s.r===0)d.setAttribute('data-kr','0')}catch(e){document.documentElement.setAttribute('data-km','b')}`;
// The kana page's own frame (2026-12-19, aileen's layout for the page searchers land on): a short head
// with the two things to do, a bar of in-page links that stays under the site's header, the verb section
// as further reading after the questions, and a card that leads on to lesson 1. Everything stays in the
// HTML under the addresses it had — the headings keep their ids, which come from the Chinese text.
const KANA_IDS = { seion: "平假名表：清音（基本_46_个）", daku: "浊音・半浊音表", yoon: "拗音表", quiz: "认假名小测验", rules: "特殊发音规则", verbs: "五十音图与动词变形的关系", faq: "五十音图常见问题" };
function kanaFrame(html, lang, o) {
  const T = o.T, zh = lang.code !== "en", pre = zh ? "/zh" : "";
  const must = (cond, what) => { if (!cond) throw new Error("kana page: " + what + " not found — the lesson template changed"); };
  // 1. previous / next only at the page's end
  must(/<nav class="prev-next prev-next-top"/.test(html), "the top previous / next");
  html = html.replace(/\s*<nav class="prev-next prev-next-top"[\s\S]*?<\/nav>/, "");
  // 2. updated / reading time go to the foot of the lesson; share is an icon beside the title
  const meta = html.match(/<div class="lesson-meta">([\s\S]*?)<\/div>\n?/);
  must(meta, "the lesson's date line");
  html = html.replace(meta[0], "");
  const metaFoot = `<p class="lesson-meta kn-meta">${meta[1].replace(/\s*<button type="button" class="lesson-share"[\s\S]*?<\/button>/, "")}</p>`;
  const share = `<button type="button" class="lesson-share kn-share" data-jp-share="lesson" aria-label="${T("分享这一页", "Share this page")}" title="${T("分享这一页", "Share this page")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/></svg></button>`;
  // the title: the name people search for, large; the rest of it as a second, quieter line
  must(/<h1 class="lesson-h1">[\s\S]*?<span class="h1-topic">[^<]*<\/span>[\s\S]*?<\/h1>/.test(html), "the title");
  html = html.replace(/(<h1 class="lesson-h1">[\s\S]*?)<span class="h1-topic">[^<]*<\/span>/, (m, a) => `${a}<span class="h1-topic">${T("日语五十音图", "Hiragana & Katakana Chart")}</span> <span class="kn-h1s">${T("平假名・片假名对照表", "Gojūon, the kana table")}</span>`)
    .replace(/(<h1 class="lesson-h1">[\s\S]*?<\/h1>)/, (m) => `<div class="kn-h">${m}%%KN_CTA%%${share}</div>`);
  must(html.includes('<div id="wt"'), "the end of the lesson");
  html = html.replace('<div id="wt"', () => metaFoot + '\n<div id="wt"');
  // 3. the two things to do, then the in-page links (the rule under the lead goes)
  const link = (id, t) => `<a href="#${id}">${t}</a>`;
  const cta = `<p class="kn-cta"><a class="kn-btn kn-btn-1" href="#${KANA_IDS.quiz}" data-kn="quiz">${T("开始假名测验", "Start the quiz")}</a>`
    + `<a class="kn-btn" href="/kana/${o.sf}.pdf" download data-ks="pdf" data-kn="pdf">${T("下载打印版", "Printable PDF")}</a></p>`;
  const nav = `<nav class="kn-nav" aria-label="${T("本页内容", "On this page")}"><div class="kn-nav-in">`
    + link(KANA_IDS.seion, T("清音", "Basic 46")) + link(KANA_IDS.daku, T("浊音・半浊音", "Voiced")) + link(KANA_IDS.yoon, T("拗音", "Combined"))
    + link(KANA_IDS.rules, T("发音规则", "Pronunciation")) + link(KANA_IDS.faq, T("常见问题", "Questions")) + `</div></nav>`
    // One display setting for every chart (V1.2, aileen 12-20): under the links, sticky with them on a wide screen
    // while a chart is in view, in the page's flow on a phone. kana.js keeps <html data-km / data-kr> and jp_kana.
    + `<div class="kn-set" role="group" aria-label="${T("假名显示设置", "How the kana are shown")}"><span class="kc-seg" role="group" aria-label="${T("显示哪种文字", "Script shown")}">`
    + [["h", T("平假名", "Hiragana")], ["k", T("片假名", "Katakana")], ["b", T("对照", "Both")]].map(([v, t]) => `<button type="button" data-act="mode" data-k="${v}" aria-pressed="${v === "b"}">${t}</button>`).join("")
    + `</span><label class="kc-sw"><input type="checkbox" data-act="romaji" checked><i aria-hidden="true"></i>${T("罗马音", "Romaji")}</label></div>`;
  const lead = html.match(/(<div class="lang-(?:zh|en) seo-lead"[^>]*>[\s\S]*?<\/div>)\s*<hr>\s*(?=<h2 id=")/);
  must(lead, "the opening paragraph");
  html = html.replace(lead[0], () => `${lead[1]}\n${nav}\n`).replace("%%KN_CTA%%", () => cta);   // the buttons sit beside the title on a wide screen, under it on a phone
  // 4. the first chart's heading names the script on show (kana.js rewrites .kn-ht with the choice)
  const h2 = new RegExp(`(<h2 id="${KANA_IDS.seion}">\\s*<span class="lang-(?:zh|en)">)[^：—<]*`);
  must(h2.test(html), "the first chart's heading");
  html = html.replace(h2, (m, a) => `${a}<span class="kn-ht">${o.heads.b}</span>${zh ? "" : " "}`);
  // the katakana chart had a section of its own until 12-20 (#片假名表): its address now lands on this chart
  html = html.replace(`<h2 id="${KANA_IDS.seion}">`, (m) => `<span id="片假名表" class="kn-old" aria-hidden="true"></span>\n${m}`);
  // 5. the verb section moves behind the questions, folded, as further reading; then the way on
  // (a section starts at the rule above its heading when the source has one)
  const at = (id) => { const i = html.indexOf(`<h2 id="${id}">`); must(i >= 0, "section " + id); const j = html.lastIndexOf("<hr>", i); return j >= 0 && i - j < 12 ? j : i; };
  const v0 = at(KANA_IDS.verbs), f0 = at(KANA_IDS.faq), f1 = html.indexOf('<p class="lesson-meta kn-meta">');
  must(v0 < f0 && f1 > f0, "the order of the last sections");
  const verbs = html.slice(v0, f0).replace(/^<hr>\s*/, ""), faq = html.slice(f0, f1).replace(/^(?!<hr>)/, "<hr>\n");
  const vh = verbs.match(/^<h2 id="[^"]*">[\s\S]*?<\/h2>/);
  must(vh, "the verb section's heading");
  const adv = `<details class="kn-adv"><summary><span class="kn-adv-k">${T("进阶", "Further reading")}</span>${vh[0]}<span class="kn-adv-n">${T("学到动词变形时再看也不迟", "worth coming back to when you reach verb forms")}</span></summary>\n<div class="kn-adv-b">${verbs.slice(vh[0].length)}</div></details>\n`;
  // (.next-step: clicks are counted as next_step {to}, as for the box this card replaces)
  const next = `<aside class="kn-next next-step" aria-label="${T("下一步", "Next step")}"><div class="kn-next-t"><p class="kn-next-k">${T("下一步", "Next step")}</p>`
    + `<p class="kn-next-h">${T("学习你的第一个日语句子", "Learn your first Japanese sentence")}</p>`
    + `<p class="kn-next-d">${T("开始认识 です、は、が 和基础助词。假名能慢慢读出来就可以开始，课文里每个汉字都标了读音。", "Meet です, は, が and the basic particles. Start as soon as you can sound the kana out slowly — every kanji in the lessons has its reading.")}</p></div>`
    // the second action opens the kana quiz's settings dialog (kana.js catches [data-kn="quiz"])
    + `<p class="kn-next-a"><a class="kn-btn kn-btn-1" href="${pre}/lesson01/">${T("开始 N5 第 1 课", "Start N5 Lesson 1")}</a><a class="kn-btn" href="#${KANA_IDS.quiz}" data-kn="quiz" data-kn-via="next">${T("继续巩固假名", "Keep practising kana")}</a></p></aside>\n`;
  html = html.slice(0, v0) + faq + "<hr>\n" + adv + next + html.slice(f1);
  // 6. the level: this page is the start of Japanese, whatever level the reader prepares for (the kicker only;
  // the sidebar's level is the reader's own and is not changed by this page)
  must(/<p class="lesson-kicker"><span class="lang-(?:zh|en)">[^<]*<\/span><\/p>/.test(html), "the kicker");
  html = html.replace(/(<p class="lesson-kicker"><span class="lang-(?:zh|en)">)[^<]*/, (m, a) => a + T("日语基础", "Japanese basics"));
  // what comes after the article (related grammar, material) is lessonEnd()'s, as on every lesson (12-22)
  return html;
}
function kanaPage(html, lang) {
  const en = lang.code === "en";
  const T = (zh, e) => (en ? e : zh);
  let files = {};
  try { files = JSON.parse(fs.readFileSync(path.join(ROOT, "audio", "kana", "index.json"), "utf-8")); } catch (e) {}
  const cell = (c, k) => {
    if (!c) return "<td></td>";
    const s = KANA.sound(c[0], c[1]);
    // Both scripts are in the page: the chart's own on top (.kc-k), the other beside it (.kc-k2); which
    // of them shows is CSS on <html data-km> (b both, h hiragana, k katakana), set before the first paint.
    const kk = KANA.kata(c[0]);
    return `<td><button type="button" class="kc" data-h="${c[0]}" data-s="${s}"${files[s] ? "" : " disabled"}><span class="kc-kk" lang="ja"><span class="kc-k">${k ? kk : c[0]}</span><span class="kc-k2">${k ? c[0] : kk}</span></span><span class="kc-r">${c[1]}</span></button></td>`;
  };
  const chart = (name) => {
    const k = name === "seion-kata";
    const grid = name === "dakuon" ? KANA.DAKUON : name === "yoon" ? KANA.YOON : KANA.SEION;
    const w = name === "yoon" ? 3 : 5;
    const head = name === "yoon"
      ? ["ya", "yu", "yo"].map((v, i) => `<th scope="col">${T("ゃゅょ"[i], v)}</th>`).join("")
      : ["a", "i", "u", "e", "o"].map((v, i) => `<th scope="col">${T("あいうえお"[i] + "段", v)}</th>`).join("");
    let rows = "";
    for (let i = 0; i < grid.length; i += w) {
      const r = grid.slice(i, i + w), first = r.find(Boolean);
      const isN = first[0] === "ん";
      const h = isN ? "" : name === "yoon" ? first[0] : first[0].slice(0, 1);
      const label = isN ? T("拨音", "n") : `${k ? KANA.kata(h) : `<span class="km-nk">${h}</span><span class="km-k">${KANA.kata(h)}</span>`}${T("行", "")}`;
      rows += `<tr><th scope="row"><button type="button" class="kr" data-h="${h}" title="${T("听这一行", "Play this row")}" aria-label="${T("听这一行：", "Play this row: ")}${isN ? "ん" : h}"><span class="kr-k" lang="ja">${label}</span>${KANA_SPK}</button></th>${(isN ? r.slice(0, 1) : r).map((c) => cell(c, k)).join("")}${isN ? `<td colspan="${w - 1}"></td>` : ""}</tr>`;
    }
    // The script and romaji are set once for the page (.kn-set, kanaFrame). Above the first chart, one line
    // says how a cell reads in the mode on show (CSS picks the line by <html data-km>).
    const hint = name === "seion" ? `<p class="kc-tip"><span class="kt-b">${T("对照模式：左边平假名，右边片假名，下面是罗马音。", "Both: hiragana on the left, katakana on the right, romaji below.")}</span>`
      + `${T("点假名看卡片、听发音，点行名听整行。", "Tap a kana for its card and sound, a row label for the whole row.")}</p>` : "";
    return `<div class="kana-chart${name === "yoon" ? " kc-yoon" : ""}" data-script="h">${hint}`
      + `<div class="table-scroll"><table class="kc-t"><thead><tr><td></td>${head}</tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };
  const quiz = `<div id="kana-quiz" class="kana-quiz"><p class="kq-note">${T("小测验要开启 JavaScript。", "The quiz needs JavaScript.")}</p></div>`;
  // The A4 chart (site/kana/, drawn by tools/kana-sheet.js from the same lib/kana.js).
  const sf = T("gojuon-chart-zh", "hiragana-katakana-chart"), salt = T("日语五十音图：平假名、片假名、罗马音对照表，含浊音、半浊音和拗音（A4 打印版）", "Hiragana and katakana chart with romaji, including dakuten, handakuten and yōon (printable A4)");
  const pf = T("gojuon-practice-zh", "kana-practice");   // ten A4 pages to write on, drawn by tools/kana-practice.js
  const sheet = `<figure id="kana-sheet" class="kana-sheet"><a href="/kana/${sf}.png" data-ks="view"><img src="/kana/${sf}.png" alt="${salt}" width="1588" height="2244" loading="lazy" decoding="async"></a>`
    + `<figcaption><p>${T("一张 A4 纸，平假名、片假名、罗马音都有，手写体字形。可以自由打印，给学生用也行。", "One A4 page with hiragana, katakana and romaji, in letter shapes as written by hand. Print it freely, for a class too.")}</p>`
    + `<p><a class="ks-btn" href="/kana/${sf}.pdf" download data-ks="pdf">${T("下载 PDF", "Download PDF")}</a> <a href="/kana/${sf}.png" download data-ks="png">${T("下载图片", "Download image")}</a></p></figcaption></figure>`
    + `<figure class="kana-sheet" id="kana-practice-sheet"><a href="/kana/${pf}.pdf" target="_blank" data-ks="practice_view"><img src="/kana/${pf}.png" alt="${T("五十音描红练习纸：平假名第一页，有笔顺、描红格和空白格", "Kana writing practice sheet: first hiragana page with stroke order, letters to trace and empty boxes")}" width="794" height="1122" loading="lazy" decoding="async"></a>`
    + `<figcaption><p><b>${T("五十音描红练习纸", "Kana writing practice sheets")}</b></p><p>${T("平假名 5 页、片假名 5 页，46 个清音。每个假名先看笔顺，描四遍，再自己写四遍。", "Five pages of hiragana, five of katakana, the 46 basic kana. Follow the stroke order, trace each four times, then write it four times.")}</p>`
    + `<p><a class="ks-btn" href="/kana/${pf}.pdf" download data-ks="practice">${T("下载练习纸 PDF", "Download PDF")}</a></p></figcaption></figure>`;
  let cards = {};
  try { cards = JSON.parse(fs.readFileSync(path.join(ROOT, "lib", "kana-cards.json"), "utf-8")); } catch (e) {}
  // Only this page's language goes to the page.
  const pick = (o) => (o && typeof o === "object" && "zh" in o && "en" in o ? (en ? o.en : o.zh) : o);
  for (const k in cards) {
    const c = cards[k];
    if (c.t) c.t = pick(c.t);
    if (c.w) c.w = c.w.map((w) => ({ k: w.k, j: w.j, m: en ? w.en : w.zh, pos: w.pos }));
  }
  Object.assign(files, require("../../audio/kana/words.json"));
  // Words of the pronunciation rules (V1.2): the level word lists' clips (tools/word-audio.py, each heard by a
  // listener before it was kept), played from the audio host's words/. A word without a clip gets no button.
  const wa = {};
  for (const lv of ["n5", "n4", "n3", "n2", "n1"]) { try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, "questions", "word-list", "audio", lv + ".json"), "utf-8")); for (const k in j) if (!(k in wa) && j[k] && j[k][0]) wa[k] = j[k][0]; } catch (e) {} }
  const ruleClip = (key) => { const id = wa[key]; if (!id) return null; files["r:" + key] = "/words/" + id + ".mp3"; return "r:" + key; };
  const KSAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
  // pairs that differ in one beat: [shown with the beat in [], word|reading of the clip, zh, en]
  const PAIRS = {
    long: [[["おばさん", "おばさん|おばさん", "阿姨", "aunt"], ["おば[あ]さん", "おばあさん|おばあさん", "奶奶", "grandmother"]],
           [["おじさん", "おじさん|おじさん", "叔叔", "uncle"], ["おじ[い]さん", "おじいさん|おじいさん", "爷爷", "grandfather"]],
           [["ビル", "ビル|ビル", "大楼", "building"], ["ビ[ー]ル", "ビール|ビール", "啤酒", "beer"]]],
    soku: [[["おと", "音|おと", "声音", "sound"], ["お[っ]と", "夫|おっと", "丈夫", "husband"]]],
  };
  const pairWord = ([w, key, zh, e]) => {
    const id = ruleClip(key), shown = w.replace(/\[([^\]]+)\]/, '<mark>$1</mark>');
    return id ? `<button type="button" class="kp-w" data-s="${id}" aria-label="${T("听 ", "Play ")}${w.replace(/[\[\]]/g, "")}"><span class="kp-i">${KSAY}</span><span class="kp-j" lang="ja">${shown}</span><span class="kp-m">${T(zh, e)}</span></button>`
      : `<span class="kp-w kp-none"><span class="kp-j" lang="ja">${shown}</span><span class="kp-m">${T(zh, e)}</span></span>`;
  };
  const pairs = (k) => `<div class="kp" role="list" aria-label="${T("听一听区别", "Hear the difference")}">` + (PAIRS[k] || []).map((pr) => `<div class="kp-row" role="listitem">${pairWord(pr[0])}<span class="kp-vs" aria-hidden="true">≠</span>${pairWord(pr[1])}</div>`).join("") + `</div>`;
  // the rules' own examples: a play button before each word that has a clip
  const RULE_WORDS = [["おかあさん", "お母さん|おかあさん"], ["おにいさん", "お兄さん|おにいさん"], ["コーヒー", "コーヒー|コーヒー"], ["きって", "切手|きって"], ["がっこう", "学校|がっこう"], ["ざっし", "雑誌|ざっし"], ["いっぱい", "いっぱい|いっぱい"], ["にほん", "日本|にほん"], ["せんせい", "先生|せんせい"], ["しんぶん", "新聞|しんぶん"]];
  const data = { base: AUDIO_BASE, files, strokes: require("../../lib/kana-strokes.json").paths, seion: KANA.SEION, dakuon: KANA.DAKUON, yoon: KANA.YOON, cards,
    heads: { b: T("平假名・片假名表", "Hiragana & Katakana"), h: T("平假名表", "Hiragana Chart"), k: T("片假名表", "Katakana Chart") } };
  html = kanaFrame(html, lang, { T, sf, heads: data.heads });
  // The notes under the charts are Chinese explanations (in the page's Chinese block): no furigana there —
  // the build had read 半浊音 = は行… as Japanese because of its kana (行 came out as あるき).
  const qAt = html.indexOf(`<h2 id="${KANA_IDS.quiz}">`);
  if (qAt > 0) html = html.slice(0, qAt).replace(/(<div class="lang-zh"[^>]*>\s*)<blockquote data-ja>([\s\S]*?)<\/blockquote>/g, (m, a, b) => `${a}<blockquote>${b.replace(/<ruby>([^<]*)<rp>[^<]*<\/rp><rt>[^<]*<\/rt><rp>[^<]*<\/rp><\/ruby>/g, "$1")}</blockquote>`) + html.slice(qAt);
  // The rules' examples: a play button where a clip exists
  const r0 = html.indexOf(`<h2 id="${KANA_IDS.rules}">`), r1 = html.indexOf(`<h2 id="${KANA_IDS.faq}">`);
  if (r0 > 0 && r1 > r0) html = html.slice(0, r0) + html.slice(r0, r1).replace(/<li data-ja>([\s\S]*?)<\/li>/g, (m, body) => {
    const txt = body.replace(/<[^>]+>/g, ""), hit = RULE_WORDS.find(([w]) => txt.includes(w)), id = hit && ruleClip(hit[1]);
    return id ? `<li data-ja class="kp-li"><button type="button" class="kp-say" data-s="${id}" aria-label="${T("听 ", "Play ")}${hit[0]}">${KSAY}</button><span>${body}</span></li>` : `<li data-ja class="kp-li"><span class="kp-say kp-none" aria-hidden="true"></span><span>${body}</span></li>`;
  }) + html.slice(r1);
  return html
    .replace(/<pre><code class="language-kana">\s*([\w-]+)\s*<\/code><\/pre>/g, (m, name) => (name === "quiz" ? quiz : name === "sheet" ? sheet : name.startsWith("pairs-") ? pairs(name.slice(6)) : chart(name)))
    .replace(/<\/head>/i, () => `<style>${minifyCss(KANA_CSS)}</style>\n<script>${KANA_EARLY}</script>\n</head>`)
    .replace(/<\/body>/i, () => `<script>window.JP_KANA=${JSON.stringify(data)};\n${fs.readFileSync(path.join(ROOT, "site", "kana.js"), "utf-8")}</script>\n</body>`);
}
const KANA_CSS = `
.kana-sheet{display:flex;gap:1.2rem;align-items:center;margin:1rem 0;scroll-margin-top:5rem}
.kana-sheet img{display:block;width:210px;height:auto;border:1px solid var(--border);border-radius:6px;background:#fff}
.kana-sheet figcaption{flex:1;min-width:0}
.ks-btn{display:inline-block;padding:.45rem 1rem;border-radius:8px;background:var(--ui);color:var(--ui-on)!important;text-decoration:none;font-weight:600}
.kana-sheet figcaption a{white-space:nowrap}
.kana-sheet figcaption p:last-child{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .8rem}
@media (max-width:520px){.kana-sheet{gap:.9rem}.kana-sheet img{width:130px}.ks-btn{padding:.45rem .7rem}}
@media (max-width:350px){.kana-sheet img{width:96px}}
.kc-card-row td{padding:0!important}
/* The card lines up with the kana cells, not with the row labels; on a narrow screen it needs the whole width. */
.kana-chart{container-type:inline-size}
@container (min-width:521px){.kc-card-row td{padding-left:calc(4.6rem + 6px)!important}}
/* Chinese notes in a Chinese font: the page's Japanese font lacks simplified characters, which then came out bolder. */
html[lang^="zh"] .kcard{font-family:"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif}
.kcard [lang="ja"]{font-family:"Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif}
.k-writing{display:flex;gap:.5rem}
.k-write{position:relative;font:inherit;color:var(--ui);background:none;padding:0;border:none;cursor:pointer;min-width:0;flex:1;max-width:6rem}
.k-write span{display:flex;background:var(--surface-2);border:1px solid var(--border);border-radius:9px;overflow:hidden}
.k-write svg{min-width:0;width:100%;max-height:6rem;fill:none;stroke:currentColor;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.k-write i{position:absolute;right:.3rem;bottom:.15rem;font-style:normal;font-size:.8rem;line-height:1;opacity:.55}
.k-write:hover i{opacity:1}
.k-write:hover span{border-color:var(--ui)}
.k-write .guides{stroke-dasharray:3 4;stroke-width:1;opacity:.28}
.k-write .ink{stroke-dasharray:1;stroke-dashoffset:0}
.k-word{display:grid;place-items:center;cursor:pointer;background:var(--surface-2);border:0;border-radius:50%;width:2rem;height:2rem;color:var(--ui);padding:0}
.k-word svg{width:1.05rem;height:1.05rem}
/* Sound buttons (cell, row label, the card's sound, example words): one set of states — at rest a quiet
   ground, pointer over it a tint, its card open a ring (cells), playing filled with the ink colour. */
.k-word:hover,.kcard-say:hover{background:var(--ui-soft);color:var(--ui)}
.k-word.playing,.kcard-say.playing{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.kcard{position:relative;margin:.2rem 0 .5rem;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.06);padding:.7rem 1rem .5rem;text-align:left;font-size:1rem}
/* ① the kana, romaji, sound, close */
.kcard-top{display:flex;align-items:center;gap:.7rem;min-width:0}
.kcard-kk{display:flex;align-items:baseline;gap:.55rem}
.kcard-kk strong{color:var(--text-strong);font-size:2rem;font-weight:500;line-height:1.2}
.kcard-rom{color:var(--text-muted);font-size:1rem}
.kcard-x{margin-left:auto;flex:none;width:2.4rem;height:2.4rem;border:0;border-radius:50%;background:none;color:var(--text-muted);font:inherit;font-size:1.5rem;line-height:1;cursor:pointer}
.kcard-x:hover{background:var(--surface-2);color:var(--text)}
/* ② strokes | words; ③ look-alikes | origin, quieter, under a rule; side by side on a wide card */
.kcard-main,.kcard-aux{display:grid;grid-template-columns:minmax(12.5rem,auto) minmax(0,1fr);column-gap:1.6rem;align-items:start}
.kcard-aux{margin-top:.6rem;padding-top:.15rem;border-top:1px solid var(--border);color:var(--text-muted)}
.kcard-aux .kcard-x2{grid-column:1}.kcard-aux .kcard-oc{grid-column:2}
.kcard-aux .kcard-oc:only-child{grid-column:1/-1}
.kcard-aux h4{font-weight:500}
/* ④ previous / place in this chart / next */
.kcard-nav{display:flex;align-items:center;justify-content:space-between;gap:.6rem;margin-top:.6rem;padding-top:.5rem;border-top:1px solid var(--border)}
.kcard-pos{color:var(--text-muted);font-size:.86rem;font-variant-numeric:tabular-nums}
.kcard-nav button{font:inherit;font-size:.95rem;line-height:1;min-width:4.2rem;height:2.4rem;padding:0 .7rem;border-radius:999px;border:1px solid var(--border);background:var(--surface-2);color:var(--ui);cursor:pointer;white-space:nowrap}
.kcard-nav button [lang="ja"]{font-size:1.15rem}
.kcard-nav button:hover{border-color:var(--ui)}
.kcard-say:focus:not(:focus-visible),.kcard-x:focus:not(:focus-visible),.kcard-nav button:focus:not(:focus-visible){outline:none}
.kcard-say{flex:none;margin-left:.1rem;width:2.5rem;height:2.5rem;border-radius:50%;border:1px solid var(--border);background:var(--surface-2);color:var(--ui);cursor:pointer;display:flex;align-items:center;justify-content:center}
.kcard-say svg{width:1.25rem;height:1.25rem}
.kcard h4{margin:.55rem 0 .3rem;font-size:.78rem;font-weight:600;letter-spacing:.04em;color:var(--text-muted);text-transform:uppercase}
.kcard-s{min-width:12.5rem}
.kcard-tip{margin:.55rem 0 .1rem;padding:.45rem .8rem;border-radius:10px;background:var(--surface-2);font-size:.92rem;line-height:1.55}
.kcard-tip b{color:var(--ui)}
.kcard-w{display:flex;flex-direction:column}
.kcard-w div{display:flex;align-items:center;gap:.1rem .5rem;flex-wrap:wrap;padding:.25rem 0;border-bottom:1px solid var(--border)}
.kcard-w div:last-child{border-bottom:0}
.kcard-w .wj{font-size:1.2rem}
.kcard-w .wk{color:var(--text-muted);font-size:.9rem}
.kcard-w .wm{font-size:.92rem}
.kcard-w mark{background:none;color:var(--accent);font-weight:600}
.kcard-o{font-size:.9rem;line-height:1.65}
.kcard-o .oj{font-size:1.1rem}
.kcard-x2{display:flex;align-items:center;gap:.4rem;flex-wrap:wrap;margin-top:.45rem}
.kcard-x2 h4{margin:0 .2rem 0 0}
.kcard-x2 button{font:inherit;font-size:1.15rem;line-height:1.2;min-width:2.3rem;padding:.2rem .5rem;border-radius:9px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);cursor:pointer}
.kcard-x2 button:hover{border-color:var(--ui)}
/* A narrow card: one layer under the other, ② and ③ in one column. */
@container (max-width:560px){.kcard{padding:.55rem .7rem .45rem}.kcard-main,.kcard-aux{grid-template-columns:minmax(0,1fr)}.kcard-aux .kcard-x2,.kcard-aux .kcard-oc{grid-column:1}.kcard-kk strong{font-size:1.8rem}.kcard-top{gap:.5rem}.kcard-top .kcard-say{width:2.3rem;height:2.3rem}.k-write svg{max-height:5.2rem}.k-write{max-width:5.2rem}.kcard-2 .k-write{max-width:8.6rem}.kcard-nav button{min-width:3.6rem}.kcard-s{min-width:0}}
.kcard-nav button:disabled{opacity:.35;cursor:default;border-color:var(--border)}
/* A middle-sized card: smaller stroke boxes, so words keep one line each. */
@container (min-width:561px) and (max-width:859px){.kcard-main{grid-template-columns:auto minmax(0,1fr)}.kcard-s{min-width:0}.k-write{max-width:4.6rem}}
/* A wide card (a desktop): ③ is a column beside ② instead of a layer under it, so the card stays low. */
@container (min-width:860px){.kcard{display:grid;grid-template-columns:minmax(0,1fr) minmax(11rem,15rem);column-gap:1.3rem;align-items:start}.kcard-top,.kcard-tip,.kcard-nav{grid-column:1/-1}.kcard-main{grid-column:1}.kcard-aux{grid-column:2;display:block;margin-top:.2rem;padding:0 0 0 1.2rem;border-top:0;border-left:1px solid var(--border);align-self:stretch}.kcard-aux .kcard-x2{margin-top:.55rem}.kcard-tip{margin-bottom:0}}
.kana-chart{margin:1rem 0 1.4rem}
.kc-seg,.kq-seg{display:inline-flex;border:1px solid var(--border);border-radius:999px;overflow:hidden;background:var(--bg)}
.kn-set button,.kq-seg button,.kq-acts button,.kq-quit{font:inherit;font-size:.86rem;padding:.32rem .9rem;border:0;background:transparent;color:var(--text);cursor:pointer}
.kn-set button[aria-pressed=true],.kq-seg button[aria-pressed=true]{background:var(--ui);color:var(--ui-on)}
/* romaji: a switch of its own, beside the choice of script */
.kc-sw{display:inline-flex;align-items:center;gap:.45rem;cursor:pointer;color:var(--text);font-size:.86rem;user-select:none}
.kc-sw input{position:absolute;opacity:0;width:1px;height:1px}
.kc-sw i{position:relative;flex:none;width:2.1rem;height:1.2rem;border-radius:999px;background:var(--border);transition:background .15s}
.kc-sw i::after{content:"";position:absolute;left:2px;top:2px;width:calc(1.2rem - 4px);height:calc(1.2rem - 4px);border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
.kc-sw input:checked+i{background:var(--ui)}
.kc-sw input:checked+i::after{transform:translateX(.9rem)}
.kc-sw input:focus-visible+i{outline:2px solid var(--ui);outline-offset:2px}
.kc-tip{margin:0 0 .4rem;color:var(--text-muted);font-size:.84rem}
.kt-b{display:none}
html[data-km=b] .kt-b,html:not([data-km]) .kt-b{display:inline}
/* Which script shows: <html data-km> — b both (as the page is written), h hiragana, k katakana. In both,
   the two scripts are equals (V1.2): same size, weight and colour, hiragana left, katakana right. */
.kc-kk{display:flex;align-items:baseline;justify-content:center;gap:.45rem;font-family:var(--font-ja,inherit);line-height:1.15}
.kc-k,.kc-k2{font-size:1.55rem;color:inherit;font-weight:500}
html[data-km=h] .kc-k2,html[data-km=k] .kc-k{display:none}
html[data-km=h] .kc-k,html[data-km=k] .kc-k2{font-size:1.9rem}
.km-k{display:none}
html[data-km=k] .km-k{display:inline}
html[data-km=k] .km-nk{display:none}
html[data-kr="0"] .kana-chart .kc-r{visibility:hidden}
.table-scroll:has(>.kc-t){margin-left:-6px;margin-right:-6px}
.kc-t{border-collapse:separate;border-spacing:6px;margin:0;width:100%;max-width:none;table-layout:fixed}
.kc-t th:first-child,.kc-t td:first-child{width:4.6rem}
.kc-t tr,.kc-t th,.kc-t td{border:0;padding:0;background:none!important;text-align:center;font-weight:500}
.kc-t thead th{font-size:.78rem;color:var(--text-muted);padding-bottom:.1rem}
/* A cell: the kana is what one sees; a quiet ground, no line around it. Three states that do not look
   alike — pointer over it (a tint), its card open (a ring), its sound playing (filled). */
.kana-chart .kc,.kana-quiz .kc{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.15rem;width:100%;height:4.6rem;padding:0;border:0;border-radius:10px;background:var(--surface-2,var(--card-bg));color:var(--text-strong);cursor:pointer;font:inherit;transition:background .12s,color .12s,box-shadow .12s,transform .08s}
.kc-yoon .kc{height:4.2rem}
.kc-yoon .kc-k,.kc-yoon .kc-k2{font-size:1.4rem}
.kc:hover{background:var(--ui-soft)}
.kc:active{transform:scale(.95)}
.kana-chart .kc.sel{background:var(--bg);box-shadow:0 0 0 2px var(--ui)}
.kana-chart .kc.playing,.kana-quiz .kc.playing{background:var(--ui);color:var(--ui-on);box-shadow:none}
.kc.playing .kc-k2,.kc.playing .kc-r{color:inherit;opacity:.85}
.kc:focus-visible{outline:2px solid var(--ui);outline-offset:2px}
.kc:disabled{cursor:default;opacity:.85}
.kc-r{font-size:.78rem;color:var(--text-muted);line-height:1.1}
.kr{display:inline-flex;align-items:center;gap:.3rem;font:inherit;font-size:.85rem;font-weight:400;color:var(--text-muted);background:none;border:0;padding:.35rem .4rem;cursor:pointer;white-space:nowrap;border-radius:8px}
.kr:hover{color:var(--ui);background:var(--ui-soft)}
.kr.playing{background:var(--ui);color:var(--ui-on)}
.kr.playing .kr-i{color:inherit}
.kr.playing .kr-i path{display:none}
.kr.playing .kr-i{background:currentColor;border-radius:2px;transform:scale(.62)}
.kr-i{flex:none;width:.95rem;height:.95rem;color:var(--ui)}
@media (max-width:480px){.kana-chart .kc{height:3.5rem;gap:.05rem;border-radius:8px}.kc-yoon .kc{height:3.4rem}.kc-k,.kc-k2,.kc-yoon .kc-k,.kc-yoon .kc-k2{font-size:1.12rem}.kc-kk{gap:.25rem}html[data-km=h] .kc-k,html[data-km=k] .kc-k2{font-size:1.35rem}html[data-km=h] .kc-yoon .kc-k,html[data-km=k] .kc-yoon .kc-k2{font-size:1.25rem}.kc-r{font-size:.68rem}.table-scroll:has(>.kc-t){margin-left:-3px;margin-right:-3px}.kc-t{border-spacing:3px}.kc-t th:first-child,.kc-t td:first-child{width:3rem}.kr{flex-direction:column;gap:.05rem;font-size:.72rem;padding:.15rem .1rem}.kr-i{width:.8rem;height:.8rem}}
/* The page's head: title with the share icon, one line of what the page does, the two things to do. */
.kn-h{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .8rem;margin-bottom:.5rem}
.kn-h .lesson-h1{flex:1 1 0;min-width:0;margin:0;font-size:1.75rem;line-height:1.25}
.kn-h1s{display:block;margin-top:.15rem;font-size:.95rem;font-weight:600;color:var(--text-muted);letter-spacing:.01em}
.kn-nav+h2{margin-top:1.3rem}
.kn-share{flex:none;display:grid;place-items:center;width:2.4rem;height:2.4rem;margin:0;padding:0;border-radius:50%;border:1px solid var(--border);color:var(--text-muted)}
.kn-share svg{width:1.05rem;height:1.05rem}
.kn-share:hover{color:var(--ui);border-color:var(--ui)}
article.lesson>.seo-lead{margin-bottom:.8rem;font-size:.95rem;line-height:1.6;max-width:none}
.kn-cta{flex:none;display:flex;flex-wrap:wrap;gap:.6rem;margin:0}
.kn-btn{display:inline-flex;align-items:center;justify-content:center;min-height:2.6rem;padding:.4rem 1.2rem;border-radius:999px;border:1px solid var(--border);background:var(--bg);color:var(--ui)!important;font-size:.95rem;font-weight:600;text-decoration:none!important;white-space:nowrap}
.kn-btn:hover{border-color:var(--ui);background:var(--ui-soft)}
.kn-btn-1{background:var(--ui);border-color:var(--ui);color:var(--ui-on)!important}
.kn-btn-1:hover{background:var(--ui);filter:brightness(1.08)}
/* In-page links: under the site's header once the page scrolls (the phone's top bar slides away, the links take its place). */
.kn-nav{position:sticky;top:var(--head-h,0px);z-index:20;margin:0;background:var(--bg);border-bottom:1px solid var(--border)}
/* The display setting: one row under the links. Wide screens: it sticks under them while a chart is in
   view and slides away over the other parts (.kn-set-off, kana.js). Phones: in the page's flow, not sticky. */
.kn-set{position:sticky;top:calc(var(--head-h,0px) + var(--kn-nav-h,2.9rem));z-index:19;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1.1rem;margin:0 0 1.2rem;padding:.5rem 0;background:var(--bg);font-size:.88rem;transition:opacity .15s,transform .15s}
.kn-set.kn-set-off{opacity:0;transform:translateY(-.6rem);pointer-events:none}
.kn-set.kn-set-stuck{border-bottom:1px solid var(--border)}
.kn-old{display:block;height:0;scroll-margin-top:calc(var(--head-h,0px) + 6.6rem)}
.kn-nav-in{display:flex;gap:.2rem;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.kn-nav-in::-webkit-scrollbar{display:none}
.kn-nav a{flex:none;padding:.75rem .85rem .6rem;border-bottom:2px solid transparent;color:var(--text-muted);font-size:.92rem;text-decoration:none;white-space:nowrap}
.kn-nav a:first-child{padding-left:.1rem}
.kn-nav a:hover{color:var(--text)}
.kn-nav a[aria-current]{color:var(--ui);border-bottom-color:var(--ui);font-weight:600}
html:has(.kn-nav){scroll-padding-top:calc(var(--head-h,0px) + 3.6rem)}
.kn-nav+.kn-set+h2{margin-top:1.1rem}
@media (max-width:768px){.kn-set{position:static;padding:.6rem 0 .2rem;flex-wrap:nowrap;gap:.8rem}.kn-set .kc-seg button{padding:.32rem .75rem}.kn-set.kn-set-off{opacity:1;transform:none;pointer-events:auto}.kn-old{scroll-margin-top:calc(var(--mbar-h,52px) + 3.4rem)}.kn-nav{top:var(--sat,0px);transition:top var(--transition-slow,.25s)}html:not(.mbar-hidden) .kn-nav{top:calc(var(--mbar-h,52px) + var(--sat,0px))}html:has(.kn-nav){scroll-padding-top:calc(var(--mbar-h,52px) + var(--sat,0px) + 3.4rem)}}
.kn-meta{margin:1.4rem 0 0}
/* Further reading (the verb section), folded; and the way on to lesson 1. */
.kn-adv{margin:1.6rem 0;padding:0;border:1px solid var(--border);border-radius:var(--radius,12px);background:none}
.kn-adv>summary{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem .8rem;padding:.9rem 1.1rem;cursor:pointer;list-style:none;background:none;border:0;font-weight:400;color:var(--text)}
.kn-adv>summary::-webkit-details-marker{display:none}
.kn-adv>summary::after{content:"";flex:none;margin-left:auto;width:.5rem;height:.5rem;border-right:2px solid var(--text-muted);border-bottom:2px solid var(--text-muted);transform:rotate(45deg);transition:transform .15s}
.kn-adv[open]>summary::after{transform:rotate(-135deg)}
.kn-adv>summary h2{margin:0;padding:0;border:0;font-size:1.1rem;line-height:1.4}
.kn-adv-k{flex:none;padding:.1rem .55rem;border-radius:999px;background:var(--chip-bg,var(--surface-2));color:var(--text-muted);font-size:.74rem;font-weight:600;letter-spacing:.04em}
.kn-adv-n{color:var(--text-muted);font-size:.86rem}
.kn-adv-b{padding:0 1.1rem 1rem;border-top:1px solid var(--border)}
.kn-next{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem 1.6rem;margin:1.8rem 0;padding:1.2rem 1.4rem;border:1px solid var(--border);border-radius:var(--radius,12px);background:var(--surface-2,var(--card-bg))}
.kn-next-t{flex:1 1 18rem;min-width:0}
.kn-next p{margin:0}
.kn-next-k{font-size:.76rem;font-weight:600;letter-spacing:.06em;color:var(--text-muted)}
.kn-next-h{margin:.2rem 0 .3rem!important;font-size:1.15rem;font-weight:700;color:var(--text-strong)}
.kn-next-d{font-size:.9rem;color:var(--text-muted);line-height:1.6}
.kn-next-a{display:flex;flex-wrap:wrap;gap:.6rem}
@media (max-width:700px){.kn-h .lesson-h1{flex-basis:calc(100% - 3.4rem)}.kn-cta{order:3;flex:1 1 100%}}
@media (max-width:520px){.kn-cta .kn-btn,.kn-next-a .kn-btn{flex:1 1 auto;padding:.4rem .9rem}.kn-next{padding:1rem}.kn-h .lesson-h1{font-size:1.45rem}.kn-h1s{font-size:.86rem}.kn-nav+h2{margin-top:1.1rem;font-size:1.2rem}.kc-tip{font-size:.78rem}}
/* Pronunciation rules (V1.2): pairs that differ in one beat — the Japanese word first, the meaning quieter,
   the speaker always at the same place; the rules' own examples get the same button at the line's start. */
.kp{display:flex;flex-direction:column;gap:.5rem;margin:.6rem 0 1.2rem}
.kp-row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:.6rem;max-width:34rem}
.kp-w{display:flex;align-items:center;gap:.6rem;min-height:3.2rem;padding:.45rem .8rem;border:0;border-radius:10px;background:var(--surface-2,var(--card-bg));color:var(--text-strong);font:inherit;text-align:left;cursor:pointer;transition:background .12s,color .12s}
.kp-w:hover{background:var(--ui-soft)}
.kp-w.playing{background:var(--ui);color:var(--ui-on)}
.kp-w.playing .kp-m,.kp-w.playing mark{color:inherit}
.kp-i{flex:none;display:grid;place-items:center;width:1.9rem;height:1.9rem;border-radius:50%;color:var(--ui)}
.kp-w.playing .kp-i{color:inherit}
.kp-i svg,.kp-say svg{width:1.05rem;height:1.05rem}
.kp-j{font-size:1.3rem;line-height:1.2}
.kp-j mark{background:none;color:var(--accent);font-weight:700}
.kp-m{margin-left:auto;color:var(--text-muted);font-size:.86rem}
.kp-none{cursor:default}
.kp-vs{color:var(--text-muted);font-size:.9rem}
li.kp-li{display:flex;align-items:center;gap:.5rem;list-style:none;margin-left:-1.4rem}
.kp-say{flex:none;display:grid;place-items:center;width:2.2rem;height:2.2rem;padding:0;border:0;border-radius:50%;background:var(--surface-2,var(--card-bg));color:var(--ui);cursor:pointer;transition:background .12s,color .12s}
.kp-say:hover{background:var(--ui-soft)}
.kp-say.playing{background:var(--ui);color:var(--ui-on)}
span.kp-say.kp-none{background:none}
@media (max-width:520px){.kp-row{gap:.35rem}.kp-w{position:relative;flex-direction:column;align-items:flex-start;gap:.15rem;padding:.5rem 2.1rem .5rem .65rem}.kp-i{position:absolute;right:.25rem;top:50%;margin-top:-.8rem;width:1.6rem;height:1.6rem}.kp-m{margin-left:0}.kp-j{font-size:1.15rem;white-space:nowrap}}
@media (max-width:400px){.kn-set{flex-wrap:wrap;gap:.5rem .9rem}.kn-set .kc-seg{flex:1 1 100%}.kn-set .kc-seg button{flex:1 1 0;padding:.4rem .3rem}.kp-w{padding-right:1.9rem}.kp-j{font-size:1.05rem}}
/* After the way on: related lessons, the higher levels folded; then the rest, quieter. */
/* A narrow phone in 对照: the two scripts one above the other instead of shrinking them (V1.2 §11). */
@media (max-width:380px){html[data-km=b] .kana-chart:not(.kc-yoon) .kc-kk,html:not([data-km]) .kana-chart:not(.kc-yoon) .kc-kk{flex-direction:column;align-items:center;gap:0;line-height:1.05}html[data-km=b] .kana-chart:not(.kc-yoon) .kc,html:not([data-km]) .kana-chart:not(.kc-yoon) .kc{height:4.1rem}.kana-chart:not(.kc-yoon) .kc-k,.kana-chart:not(.kc-yoon) .kc-k2{font-size:1.15rem}html[data-km=b] .kc-yoon .kc-kk{flex-direction:column;gap:0;line-height:1.05}html[data-km=b] .kc-yoon .kc{height:4.1rem}.kc-yoon .kc-k,.kc-yoon .kc-k2{font-size:1.1rem}}
@media print{.kn-set,.kn-nav,.kn-cta,.kn-share,.kn-next{display:none}}
.kana-quiz{margin:1rem 0 1.6rem;padding:1.1rem 1.2rem;border:1px solid var(--border);border-radius:var(--radius,12px);background:var(--card-bg)}
/* The quiz's settings: a column of labels, the choices beside them, one main button under them. */
.kq-setup{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.7rem 1rem}
.kq-row{display:contents}
.kq-lab{font-size:.86rem;color:var(--text-muted);white-space:nowrap}
.kq-setup .kq-seg{justify-self:start;flex-wrap:wrap;border-radius:14px}
.kq-setup .kq-seg button{padding:.42rem 1rem;min-height:2.2rem}
.kq-setup .kq-go,.kq-setup .kq-note{grid-column:1/-1;justify-self:start}
.kq-go{font:inherit;margin-top:.5rem;min-height:2.7rem;padding:.55rem 2.2rem;border:0;border-radius:999px;background:var(--ui);color:var(--ui-on);font-size:1rem;font-weight:600;cursor:pointer}
.kq-go:hover{filter:brightness(1.08)}
.kq-note{font-size:.86rem;color:var(--text-muted);margin:.2rem 0 0}
@media (max-width:520px){.kq-setup{grid-template-columns:minmax(0,1fr);gap:.3rem}.kq-lab{margin-top:.5rem}.kq-setup .kq-seg{display:flex;justify-self:stretch}.kq-setup .kq-seg button{flex:1 1 auto;padding:.42rem .5rem}.kq-setup .kq-go{justify-self:stretch;margin-top:.9rem}}
.kq-weak{font-size:1.05rem;color:var(--text-strong);letter-spacing:.1em}
.kq-top{display:flex;align-items:center;gap:.7rem;font-size:.85rem;color:var(--text-muted)}
.kq-bar{flex:1;height:4px;border-radius:2px;background:var(--border);overflow:hidden}
.kq-bar i{display:block;height:100%;background:var(--ui)}
.kq-quit{border:1px solid var(--border)!important;border-radius:999px}
.kq-big{display:block;margin:1rem auto;font-size:4.2rem;line-height:1.2;text-align:center;color:var(--text-strong);font-family:var(--font-ja,inherit)}
button.kq-big{font-size:2.6rem;width:5.5rem;height:5.5rem;border-radius:50%;border:1px solid var(--border);background:var(--surface-2,transparent);cursor:pointer}
button.kq-big.playing{box-shadow:0 0 0 3px var(--ui)}
.kq-opts{display:grid;grid-template-columns:repeat(2,1fr);gap:.6rem;max-width:26rem;margin:0 auto}
.kq-opt{position:relative;font:inherit;font-size:1.35rem;padding:.7rem .5rem;border:1px solid var(--border);border-radius:10px;background:var(--surface-2,transparent);color:var(--text-strong);cursor:pointer}
.kq-opt small{position:absolute;left:.5rem;top:.3rem;font-size:.68rem;color:var(--text-muted)}
.kq-opt:hover:not(:disabled){border-color:var(--ui)}
.kq-opt:disabled{cursor:default;opacity:1}
.kq-opt:disabled:not(.ok):not(.no){color:var(--text-muted)}
.kq-ic{position:absolute;right:.55rem;top:50%;width:1.15rem;height:1.15rem;margin-top:-.575rem}
.kq-ic-ok{color:#2e8b57}
.kq-ic-no{color:#c0392b}
.kq-opt.ok{border-color:var(--border);background:var(--surface-2,transparent);color:var(--text-strong);font-weight:600}
.kq-opt.no{border-color:rgba(192,57,43,.35);background:rgba(192,57,43,.09)}
.kq-fb{min-height:3.2rem;margin:.9rem auto 0;max-width:26rem;text-align:center;font-size:.95rem}
.kq-fb .ok{display:inline-flex;align-items:center;gap:.4rem;color:var(--text);font-weight:600;line-height:3.2rem}
.kq-fb .ok .kq-ic{position:static;margin:0}
.kq-ans{display:flex;align-items:center;gap:.6rem;padding:.55rem .6rem .55rem 1rem;border-radius:10px;background:var(--q-note,rgba(128,128,128,.09));color:var(--text);text-align:left}
.kq-ans-l{font-size:.86rem;color:var(--text)}
.kq-ans b{font-size:1.35rem;font-weight:600;color:var(--text-strong)}
.kq-ans-r{color:var(--text-muted)}
.kq-next{font:inherit;margin-left:auto;min-height:2.3rem;padding:.35rem 1.1rem;border:0;border-radius:999px;background:var(--ui);color:var(--ui-on);font-weight:600;cursor:pointer;white-space:nowrap}
.kq-score{font-size:1.2rem;margin:.2rem 0 .6rem}
.kq-missed{display:flex;flex-wrap:wrap;gap:.45rem;margin:.4rem 0 .8rem}
.kq-missed .kc{width:auto;min-width:4.6rem;height:3.6rem;padding:0 .5rem}
.kq-missed .kc-k{font-size:1.15rem}
.kq-acts{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}
.kq-acts button:not(.kq-go){border:1px solid var(--border);border-radius:999px;margin-top:.7rem;padding:.5rem 1.1rem}
.kana-quiz{padding:1rem 1.2rem}
.kq-card{display:flex;align-items:center;gap:1rem;flex-wrap:wrap}
.kq-card-t{display:flex;flex-direction:column;gap:.2rem;flex:1 1 14rem;min-width:0}
.kq-card-t b{font-size:1.02rem;color:var(--text-strong)}
.kq-card-t>span:not(.kq-note){font-size:.9rem;color:var(--text-muted)}
.kq-card .kq-go{margin-top:0}
html.kq-lock,html.kq-lock body{overflow:hidden}
.kq-modal{position:fixed;inset:0;z-index:2100;display:flex;align-items:center;justify-content:center;padding:1rem}
.kq-modal[hidden],.kq-stage[hidden]{display:none}
.kq-mbg{position:absolute;inset:0;background:rgba(0,0,0,.42)}
.kq-panel{position:relative;width:min(34rem,100%);max-height:calc(100vh - 2rem);overflow:auto;background:var(--card-bg,var(--bg));color:var(--text);border:1px solid var(--border);border-radius:16px;box-shadow:0 18px 48px rgba(0,0,0,.22)}
.kq-mh{display:flex;align-items:center;justify-content:space-between;padding:.9rem .7rem .4rem 1.3rem}
.kq-mh b{font-size:1.08rem;color:var(--text-strong)}
.kq-x{display:inline-flex;align-items:center;justify-content:center;width:2.6rem;height:2.6rem;border:0;border-radius:50%;background:transparent;color:var(--text-muted);cursor:pointer}
.kq-x:hover{background:var(--ui-soft,rgba(128,128,128,.12));color:var(--text)}
.kq-mb{padding:.4rem 1.3rem 1.2rem}
.kq-mf{display:flex;align-items:center;justify-content:flex-end;gap:1rem;margin-top:1.2rem;padding-top:1rem;border-top:1px solid var(--border)}
.kq-est{font-size:.88rem;color:var(--text-muted)}
.kq-mf .kq-go{margin-top:0}
@media (max-width:640px){.kq-modal{align-items:flex-end;padding:0}.kq-panel{width:100%;max-height:92vh;border-radius:16px 16px 0 0;border-bottom:0;padding-bottom:env(safe-area-inset-bottom)}.kq-mf{justify-content:space-between}.kq-mf .kq-go{flex:1;max-width:14rem}}
.kq-stage{position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;background:var(--bg);color:var(--text)}
.kq-sh{display:flex;align-items:center;gap:.8rem;min-height:3.4rem;padding:.3rem .6rem .3rem 1.2rem;border-bottom:1px solid var(--border)}
.kq-sh b{font-size:1rem;color:var(--text-strong);white-space:nowrap}
.kq-kind{flex:1;min-width:0;font-size:.86rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kq-sb{position:relative;flex:1;overflow:auto;padding:1.4rem 1rem calc(2rem + env(safe-area-inset-bottom))}
.kq-area{max-width:30rem;margin:0 auto}
.kq-stage .kq-big{font-size:5rem;margin:1.6rem auto 1.4rem}
.kq-stage button.kq-big{font-size:2.8rem;width:6.4rem;height:6.4rem}
.kq-stage .kq-opt{min-height:3.6rem}
.kq-confirm{position:absolute;left:50%;top:1rem;transform:translateX(-50%);width:min(26rem,calc(100% - 2rem));padding:1rem 1.1rem;border:1px solid var(--border);border-radius:14px;background:var(--card-bg,var(--bg));box-shadow:0 12px 32px rgba(0,0,0,.2);z-index:2}
.kq-confirm p{margin:0 0 .3rem;color:var(--text-strong)}
.kq-confirm .kq-go{margin-top:.7rem}
.kq-end{text-align:center;padding-top:1rem}
.kq-end-h{margin:0;font-size:.95rem;color:var(--text-muted)}
.kq-vs{margin:-.6rem 0 1rem;color:var(--text-muted)}
.kq-end .kq-score{display:flex;flex-direction:column;align-items:center;gap:.2rem;margin:.4rem 0 1.2rem}
.kq-end .kq-score b{font-size:2.6rem;color:var(--text-strong);line-height:1.1}
.kq-end .kq-score span{font-size:.92rem;color:var(--text-muted)}
.kq-end-l{margin:.2rem 0;font-size:.9rem;color:var(--text-muted)}
.kq-end .kq-missed{justify-content:center}
.kq-end .kq-acts{flex-direction:column;align-items:stretch;max-width:18rem;margin:1.2rem auto 0;gap:.6rem}
.kq-end .kq-acts button{margin-top:0!important}
.kq-acts .kq-go,.kq-confirm .kq-go{background:var(--ui);color:var(--ui-on);border:0;font-weight:600;min-height:2.7rem}
.kq-end .kq-acts button:not(.kq-go){min-height:2.7rem}
.kq-end .kq-acts .kq-share{display:flex;align-items:center;justify-content:center;gap:.4rem;border:0!important;color:var(--ui)}
.kq-end .kq-missed .kc{background:var(--surface-2,var(--card-bg));border:0;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;font:inherit;color:var(--text-strong)}
`;

module.exports = { kanaPage };
