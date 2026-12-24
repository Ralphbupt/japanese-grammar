const fs = require("fs");
const path = require("path");
const { ROOT, SITE_PATH, AUDIO_BASE } = require("../config");
const { WORDS_LIB, WT_JS_HASH } = require("./word-tip");
const { EXAM_TOTAL } = require("../text/exam-seen");
const { ORIG } = require("../text/refs");

// Grammar audio pages (see "Grammar audio" in the level loop): the list is in the
// HTML (readable without JS, and by search engines); each line carries data-l,
// its index in the track's timing, which is the same order for both languages.
const GA_JS = fs.readFileSync(path.join(ROOT, "site", "grammar-audio.js"), "utf-8");
const GA_JS_HASH = require("crypto").createHash("md5").update(GA_JS).digest("hex").slice(0, 8);
const pageWords = async (page, items, extra = {}) => {
  await WORDS_LIB.init();
  const key = `page:${page}`, plainJa = (h) => h.replace(/<rt>.*?<\/rt>|<rp>.*?<\/rp>/g, "").replace(/<[^>]+>/g, "");
  for (const it of items) for (const e of it.ex || []) {
    const t = plainJa(e.ja);
    WORDS_LIB.wordsOf(key, [t]);
    const sp = WORDS_LIB.spansOf(t);
    if (sp.length) e.wsp = sp;
  }
  const d = WORDS_LIB.dictionary(key), src = {};
  for (const code of ["zh", "en"]) {
    const out = {};
    for (const [k, v] of Object.entries(d)) out[k] = typeof v === "string" ? v : extra[k] ? [extra[k].r, extra[k][code]].concat(ORIG(k, code)) : v[1] ? [v[0], v[1][code]].concat(v[2] ? [v[2][code]] : []) : [v[0]];
    const file = `w-${page}.${code}.json`;
    fs.mkdirSync(path.join(ROOT, "dist", "quiz"), { recursive: true });
    fs.writeFileSync(path.join(ROOT, "dist", "quiz", file), JSON.stringify(out));
    src[code] = `${SITE_PATH}quiz/${file}?v=${require("crypto").createHash("md5").update(JSON.stringify(out)).digest("hex").slice(0, 8)}`;
  }
  return src;
};
const gaEsc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// `o` (vocabulary list pages): group(it) → { id, label, sub } instead of lessons,
// itemHead(it, g) for the item's first line, tocLabel / groupMode / note texts.
const grammarAudioBody = (ga, code, page, o = {}) => {
  const zh = code === "zh", t = (a, b) => (zh ? a : b), tr = ga.tracks[code];
  // Grouped by lesson, with a row of lesson chips on top (tap = jump there and play).
  const lessonTitle = (id) => {
    for (const lvl of ["N5", "N4", "N3", "N2", "N1"]) {
      const dir = path.join(ROOT, "grammar", lvl), f = fs.existsSync(dir) && fs.readdirSync(dir).find((x) => x.startsWith(id + "_"));
      if (!f) continue;
      const h = fs.readFileSync(path.join(dir, f), "utf-8").split("\n")[0].replace(/^#\s*Lesson\s*\d+\s*[–-]\s*/, "").split("||");
      return (zh ? h[0] : h[1] || h[0]).split(/\s+—\s+/)[0].trim();
    }
    return "";
  };
  // Per point: pattern (+ N2 exam years), connection, meaning, the examples read
  // in the track (`read`, each with its translation as a line of its own), a
  // confusables line, and the lesson's other examples folded (own lesson mp3s).
  // Line order = the track's: g, m, then e, t per read example.
  let l = 0, lastLesson = "", no = 0;
  const toc = [];
  const exHtml = (e, ja, tr) => `<div class="ga-ex"><p${ja}><span lang="ja"${e.wsp ? ` data-wsp="${gaEsc(JSON.stringify(e.wsp))}"` : ""}>${e.ja}</span></p><p class="ga-tr"${tr}>${gaEsc(e[code])}</p></div>`;
  const rows = ga.items.map((it) => {
    const g = l++, m = l++;
    let head = "";
    if (it.lesson !== lastLesson) {
      lastLesson = it.lesson;
      const gr = o.group ? o.group(it) : null;
      const num = +it.lesson.replace(/\D/g, ""), title = gr ? gr.sub : lessonTitle(it.lesson);
      toc.push(`<a href="#ga-${it.lesson}" data-go="${g}">${gr ? gr.chip : num}</a>`);
      head = `<h2 class="ga-lh" id="ga-${it.lesson}" data-go="${g}">${gr ? gr.label : t(`第 ${num} 课`, `Lesson ${num}`)}<small>${gaEsc(title)}</small><span class="ga-pl" data-go="${g}" data-lesson="1">▶ ${gr ? t("播放本组", "Play group") : t("播放本课", "Play lesson")}</span></h2>`;
    }
    const more = it.ex.slice(it.read), vs = it.vs ? it.vs[code] : "", exam = it.exam || [];
    // Every level the point was tested at (the page's own first), the first
    // level's sittings written out (a tooltip is invisible on phones), and a
    // link to that level's past-test list. N4 / N5: "of the 7 tests we have".
    const all = it.examAll || (exam.length ? [{ lv: it.examLv || "", years: exam }] : []);
    const short = (lv) => (EXAM_TOTAL[lv] < 30 ? t(`（${EXAM_TOTAL[lv]} 场中）`, ` (of ${EXAM_TOTAL[lv]})`) : "");
    const ys = (y) => y.map((x) => (zh ? `${x.slice(0, 4)}.${+x.slice(5)}` : `${+x.slice(5) === 7 ? "Jul" : "Dec"} ${x.slice(0, 4)}`)).join(zh ? "、" : ", ");
    const examTag = all.length ? `<a class="ga-exam" href="${SITE_PATH}${zh ? "zh/" : ""}jlpt-${all[0].lv.toLowerCase()}-past-exam-grammar/" title="${gaEsc(all.map((x) => `${x.lv}: ${ys(x.years)}`).join(" / "))}">` +
      all.map((x, k) => k === 0 ? t(`${x.lv} 真题考过 ${x.years.length} 次${short(x.lv)}`, `On the real ${x.lv} test ${x.years.length}×${short(x.lv)}`) : t(`${x.lv} ${x.years.length} 次`, `${x.lv} ${x.years.length}×`)).join(" · ") +
      `</a><span class="ga-exam-y">${ys(all[0].years)}</span>` : "";
    return head + `<section class="ga-it"${o.itemAttr ? o.itemAttr(it) : ""}>` + (o.itemHead ? o.itemHead(it, g, ++no) : `<p class="ga-hd"><span class="ga-no">${++no}</span><span class="ga-ln ga-g" data-l="${g}" lang="ja">${gaEsc(it.term.replace(/^〜/, ""))}</span>${examTag}<a class="ga-ls" href="${SITE_PATH}${it.lesson}/">${t("讲解", "Lesson")} →</a></p>`) +
      (it.form && it.form[code] && it.form[code].length ? `<p class="ga-form">${it.form[code].map((f) => `<code>${gaEsc(f)}</code>`).join("")}</p>` : "") +
      // it.meanJa: a Japanese explanation with furigana (questions/grammar-audio/src/ja.json),
      // shown instead of the meaning when the reader picks 日本語 (#ga.ga-ja); not read aloud.
      `<p class="ga-ln ga-m${it.meanJa ? " ga-hasja" : ""}" data-l="${m}"><span class="ga-mn">${gaEsc(it.mean[code])}</span>${it.meanJa ? `<span class="ga-mj" lang="ja">${it.meanJa}</span>` : ""}</p>` +
      it.ex.slice(0, it.read).map((e) => { const a = l++, b = l++; return exHtml(e, ` class="ga-ln" data-l="${a}"`, ` data-l="${b}" data-k="t"`).replace('class="ga-tr" data-l', 'class="ga-tr ga-ln" data-l'); }).join("") +
      (vs ? `<p class="ga-vs"><span>${t("易混", "Don't confuse")}</span>${gaEsc(vs)}</p>` : "") +
      (more.length ? `<details class="ga-more"><summary>${t(`更多例句（${more.length}）`, `More examples (${more.length})`)}</summary>` +
        more.map((e) => exHtml(e, e.audio && fs.existsSync(path.join(ROOT, "audio", e.audio)) ? ` data-mp3="${AUDIO_BASE}/${e.audio}"` : "", "")).join("") + `</details>` : "") +
      `</section>`;
  });
  if (l !== tr.lines.length) throw new Error(`grammar audio ${page}: ${l} lines on the page, ${tr.lines.length} in the ${code} track — rerun tools/grammar-audio.py`);
  return `<style>
.ga-set{margin:.6rem 0 0;border:1px solid var(--border,#ccc);border-radius:9px;padding:.15rem .7rem}.ga-set>summary{cursor:pointer;font-size:.85rem;color:var(--text-muted);padding:.4rem 0}.ga-set[open]{padding-bottom:.6rem}.ga-groups select{font:inherit;font-size:.9rem;padding:.3rem .5rem;border:1px solid var(--border,#ccc);border-radius:8px;background:var(--card-bg);color:var(--text)}.ga-groups [data-gtog]{margin-left:auto}@media(max-width:600px){.ga-lg{display:none}#ga-ctl .ga-groups button{flex:none}#ga-ctl .ga-groups{flex-wrap:nowrap;margin-top:.8rem}#ga-ctl .ga-groups button,.ga-groups select{padding:.3rem .5rem;font-size:.85rem;white-space:nowrap}}
#ga-ctl{padding:.2rem 0 .6rem;border-bottom:1px solid var(--border,#ddd);margin-bottom:.4rem}
#ga-bar{position:fixed;left:0;right:0;bottom:0;z-index:60;background:var(--bg);border-top:1px solid var(--border,#ddd);box-shadow:0 -4px 16px rgba(0,0,0,.06);padding:.5rem max(calc(1rem + var(--sar)),calc((100vw - 760px) / 2)) calc(.5rem + var(--sab)) max(calc(1rem + var(--sal)),calc((100vw - 760px) / 2))}
#ga{padding-bottom:5rem}.site-footer{padding-bottom:calc(4.5rem + var(--sab))}.ga-it,.ga-lh{scroll-margin-top:4rem}
.ga-row{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}.ga-row+.ga-row{margin-top:.45rem}
#ga-play{width:2.6rem;height:2.2rem;border-radius:8px;border:0;background:var(--ui);color:var(--ui-on);font-size:1rem;cursor:pointer}
#ga-play::before{content:"▶"}#ga-play.on::before{content:"❚❚"}
#ga-seek{flex:1;min-width:5rem;accent-color:var(--ui)}#ga-time{font-size:.8rem;color:var(--text-muted);font-variant-numeric:tabular-nums}
.ga-row button,.ga-row select{font:inherit;font-size:.82rem;padding:.25rem .6rem;border-radius:7px;border:1px solid var(--border,#ccc);background:var(--surface-2,transparent);color:inherit;cursor:pointer}
.ga-row button[aria-pressed=true]{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}
.ga-it{background:var(--surface-2,transparent);border:1px solid var(--border,#e5e5e5);border-radius:12px;padding:.8rem 1rem;margin:.6rem 0}
.ga-hd{display:flex;align-items:baseline;gap:.6rem;flex-wrap:wrap;margin:0}
.ga-no{color:var(--text-muted);font-size:.8rem}
.ga-ln{cursor:pointer;border-radius:6px;padding:.1rem .3rem;margin-left:-.3rem;margin-right:-.3rem}
.ga-ln:hover{background:var(--ui-soft)}.ga-ln.ga-cur{background:var(--chip-bg,#fff3c4);box-shadow:inset 3px 0 0 var(--ui)}
.ga-g{font-size:1.35rem;font-weight:700}.ga-ls{margin-left:auto;font-size:.8rem;white-space:nowrap}
.ga-groups{align-items:center}.ga-groups .ga-gl{font-size:.85rem;color:var(--text-muted)}.ga-groups button.on{background:var(--ui);color:var(--ui-on);border-color:var(--ui)}.ga-groups .ga-gplay{font-weight:600}
.ga-only #ga h2.ga-lh,.ga-only #ga-ctl .ga-toc,.ga-only #ga-ctl .ga-groups,.ga-only .quiz-head .quiz-nav,.ga-only .gh-sub,.ga-only [data-ga-mode=lesson]{display:none}
.ga-one{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.4rem 1.2rem;margin:.7rem 0;font-size:.95rem}.ga-one a{color:var(--link);text-decoration:none;padding:.3rem 0}.ga-one a:hover{text-decoration:underline}
#ga.ga-grouped h2.ga-lh,#ga-ctl.ga-grouped .ga-toc{display:none}#ga .ga-it[hidden]{display:none}
.ga-exam{font-size:.72rem;border-radius:10px;padding:.05rem .5rem;background:var(--accent);color:#fff;white-space:nowrap;text-decoration:none;max-width:100%}@media (max-width:480px){.ga-exam{white-space:normal}}.ga-exam:hover{color:#fff;opacity:.88}.ga-exam-y{font-size:.72rem;color:var(--text-muted)}
.ga-form{display:flex;flex-wrap:wrap;gap:.35rem;margin:.35rem 0 .1rem}.ga-form code{font:inherit;font-size:.85rem;background:var(--chip-bg);border-radius:6px;padding:.05rem .5rem}
.ga-m{margin:.4rem 0 .2rem}.ga-mj{display:none}#ga.ga-ja .ga-hasja .ga-mj{display:inline}#ga.ga-ja .ga-hasja .ga-mn{display:none}.ga-mj rt{font-size:.6em}
.ga-ex{margin:.55rem 0 0;padding-left:.6rem;border-left:3px solid var(--border,#ddd)}.ga-ex p{margin:0}
.ga-ex span[lang]{font-size:1.08rem}#ga b.cl{color:var(--accent);font-weight:700}
.ga-tr{font-size:.88rem;color:var(--text-muted)}
.ga-vs{font-size:.86rem;background:var(--chip-bg);border-radius:8px;padding:.4rem .6rem;margin:.7rem 0 0}.ga-vs span{color:var(--text-muted);margin-right:.5rem}
.ga-toc{display:flex;flex-wrap:wrap;gap:.3rem;margin:.45rem 0 0;font-size:.8rem;align-items:center}.ga-toc>span{color:var(--text-muted);margin-right:.2rem}
.ga-toc a{padding:.05rem .45rem;border:1px solid var(--border,#ccc);border-radius:6px;text-decoration:none;color:var(--ui)}.ga-toc a.on{background:var(--ui);color:var(--ui-on)}
.ga-lh{display:flex;align-items:baseline;gap:.6rem;font-size:1.1rem;margin:1.6rem 0 .3rem;scroll-margin-top:10rem}.ga-lh small{font-weight:400;color:var(--text-muted);font-size:.88rem}
.ga-pl{margin-left:auto;font-size:.8rem;font-weight:400;color:var(--ui);cursor:pointer;border:1px solid var(--border,#ccc);border-radius:14px;padding:.05rem .7rem;white-space:nowrap}
.ga-more{margin-top:.5rem}.ga-more summary{font-size:.82rem;color:var(--text-muted);cursor:pointer}
.ga-more .ga-ex{border-color:transparent}.ga-more p[data-mp3]{cursor:pointer;border-radius:6px}.ga-more p[data-mp3]:hover{background:var(--ui-soft)}.ga-more p.ga-cur{background:var(--chip-bg,#fff3c4)}
#ga.ga-notr .ga-tr[data-k]{opacity:.55}
#ga.ga-hidden .ga-m,#ga.ga-hidden .ga-tr{filter:blur(5px)}#ga.ga-hidden .ga-m:hover,#ga.ga-hidden .ga-tr:hover{filter:none}
.ga-note{color:var(--text-muted);font-size:.82rem;margin-top:1.2rem}
</style>
${(() => {
const modes = `<button type="button" data-ga-mode="all" aria-pressed="true">${t("整体连播", "Play all")}</button><button type="button" data-ga-mode="one" aria-pressed="false">${t("一句一停", "One line")}</button><button type="button" data-ga-mode="loop" aria-pressed="false">${t("单句循环", "Loop line")}</button><button type="button" data-ga-mode="lesson" aria-pressed="false">${o.groupMode || t("本课连播", "This lesson")}</button>`;
const trs = `<button type="button" id="ga-trs" aria-pressed="true">${t("念翻译", "Read translations")}</button>`, hide = `<button type="button" id="ga-hide" aria-pressed="false">${t("遮住意思", "Hide meanings")}</button>`;
const tocNav = `<nav class="ga-toc" aria-label="${t("按课跳转", "Jump to a lesson")}"${o.settings ? " hidden" : ""}><span>${o.tocLabel || t("课：", "Lesson:")}</span>${toc.join("")}</nav>`;
// A page with more controls (vocabulary list) keeps its own on top and folds the reading settings away
if (o.settings) return `<div id="ga-ctl">${o.ctlExtra || ""}${o.settings({ modes, trs, hide })}${tocNav}</div>`;
// Grammar audio (not the vocabulary list): what is read — everything, only the
// Japanese (pattern + examples, no meaning / translation), or only the examples
// (translations still follow 念翻译). site/grammar-audio.js data-ga-say.
const say = o.itemHead ? "" : `<div class="ga-row ga-say" role="group" aria-label="${t("朗读内容", "What to read")}"><button type="button" data-ga-say="all" aria-pressed="true">${t("全部朗读", "Read everything")}</button><button type="button" data-ga-say="ja" aria-pressed="false">${t("只读日语", "Japanese only")}</button><button type="button" data-ga-say="ex" aria-pressed="false">${t("只读例句", "Examples only")}</button></div>`;
// Ten points at a time (site/grammar-audio.js fills it): group chips, play
// this group, next group, and back to the lesson view.
const groups = o.itemHead ? "" : `<div class="ga-row ga-groups" id="ga-groups" data-zh="${zh ? 1 : 0}"></div>`;
// 意思：中文 / 日本語 (English / 日本語): which meaning line shows. Text only — the
// track still reads the page's language. Kept in localStorage ga_mja.
const mja = ga.items.some((it) => it.meanJa) ? `<span class="ga-row ga-mjrow" role="group" aria-label="${t("意思用哪种语言", "Meaning in")}" style="display:inline-flex;margin-left:.2rem"><span class="sub" style="font-size:.82rem;color:var(--text-muted)">${t("意思：", "Meaning:")}</span><button type="button" data-ga-mja="0" aria-pressed="true">${t("中文", "English")}</button><button type="button" data-ga-mja="1" aria-pressed="false">日本語</button></span>
<script>(function(){var g=document.getElementById('ga'),on=false;try{on=localStorage.getItem('ga_mja')==='1'}catch(e){}
function set(v,user){on=v;var el=document.getElementById('ga');if(el)el.classList.toggle('ga-ja',v);document.querySelectorAll('[data-ga-mja]').forEach(function(b){b.setAttribute('aria-pressed',String((b.getAttribute('data-ga-mja')==='1')===v))});if(user){try{localStorage.setItem('ga_mja',v?'1':'0')}catch(e){}if(window.gaEvent)window.gaEvent('grammar_audio_ja',{on:v?1:0})}}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-ga-mja]');if(b)set(b.getAttribute('data-ga-mja')==='1',true)});
document.addEventListener('DOMContentLoaded',function(){set(on,false)});if(document.readyState!=='loading')set(on,false);})();</script>` : "";
return `<div id="ga-ctl">${groups}${tocNav}<details class="ga-set"><summary>${t("⚙ 朗读与显示", "⚙ Playback & display")}</summary><div class="ga-row">${modes}</div>\n${say}<div class="ga-row">${trs}${hide}${mja}</div></details>${o.ctlExtra || ""}</div>`;
})()}
<div id="ga-bar"><div class="ga-row"><button type="button" id="ga-play" aria-label="${t("播放", "Play")}" data-play="${t("播放", "Play")}" data-pause="${t("暂停", "Pause")}"></button>
<input id="ga-seek" type="range" min="0" max="1000" value="0" aria-label="${t("进度", "Position")}"><span id="ga-time">0:00 / ${Math.floor(tr.duration / 60)}:${String(Math.floor(tr.duration % 60)).padStart(2, "0")}</span>
<select id="ga-rate" aria-label="${t("语速", "Speed")}"><option value="0.8">0.8×</option><option value="1" selected>1×</option><option value="1.2">1.2×</option><option value="1.5">1.5×</option></select></div></div>
<audio id="ga-a" preload="none" src="${AUDIO_BASE}/${tr.src}"></audio>
<div id="ga" data-page="${page}" data-dur="${tr.duration}">${rows.join("\n")}</div>
<p class="ga-note">${o.note || t("点任意一行从那里开始听。空格键播放 / 暂停，← → 上一句 / 下一句。「念翻译」关掉后只听日语。朗读：Gemini TTS；「更多例句」是课程里的发音。", "Tap any line to start there. Space plays / pauses, ← → go to the previous / next line. Turn off “Read translations” to hear only the Japanese. Voices: Gemini TTS; “More examples” use the lessons’ audio.")}</p>${o.extra || ""}
<script type="application/json" id="ga-t">${JSON.stringify(tr.lines.map((x) => [x[1], x[2], x[0]]))}</script>
<script src="${SITE_PATH}grammar-audio.js?v=${GA_JS_HASH}" defer></script>` +
    (ga.words ? `<div id="wt" hidden data-src="${ga.words[code]}" data-en="${zh ? 0 : 1}" data-lv="${gaEsc(page.split("-")[0])}"></div><script src="${SITE_PATH}word-tip.js?v=${WT_JS_HASH}" defer></script>` : "");
};

function run(site) {
  fs.writeFileSync(path.join(ROOT, "dist", "grammar-audio.js"), GA_JS, "utf-8");
}

module.exports = { gaEsc, pageWords, grammarAudioBody, run };
