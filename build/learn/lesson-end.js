const { QUIZ_LINKS } = require("../../build-quiz");
const { SITE, SITE_PATH } = require("../config");
const { quizPages, quizLinkText, gaLesson, T2 } = require("../frame/links");
const { listenPages } = require("../frame/listen");

// A lesson's i-th grammar point, one label per language when they differ.
const pointLabel = (l, i) => {
  const zh = l.cleanPoints[i], en = (l.cleanPointsEn || [])[i] || zh;
  return zh === en ? zh : `<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>`;
};
const LE_ICON = (d) => `<svg class="le-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LE_IC = { audio: LE_ICON('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>') };
const lessonSplit = (html, id) => {
  const at = html.lastIndexOf("<h2");
  if (!/^<h2[^>]*\bid="复习计划"/.test(html.slice(at))) throw new Error(`${id}: the review schedule is not its last section`);
  // what the build put behind the schedule stays (the word cards: #wt and its script)
  const tail = html.slice(at).replace(/^<h2[\s\S]*?<\/h2>\s*<ul>[\s\S]*?<\/ul>\s*/, "");
  if (/<li|<h2/.test(tail)) throw new Error(`${id}: something else follows the review schedule`);
  let body = html.slice(0, at);
  const r = body.lastIndexOf('<div class="related-grammar">');
  const rel = r < 0 ? [] : body.slice(r).match(/<a [^>]*class="cross-link"[\s\S]*?<\/a>/g) || [];
  if (r >= 0) body = body.slice(0, r);
  return { body: body.replace(/(?:\s*<hr\s*\/?>)+\s*$/, "\n") + tail, rel };
};
const lessonName = (l, en) => {
  const zh = l.title.split("||")[0], t = (en ? l.title.split("||")[1] || zh : zh).replace(/^\s*Lesson\s+\d+\s*[–—-]\s*/, "").split(" — ");
  // "核心助词详解（に・で・へ…）": patterns in brackets are the patterns too
  const br = !t[1] && t[0].match(/^(.+?)\s*[（(]([^（）()]*[\u3041-\u30ff][^（）()]*)[）)]\s*$/);
  return br ? { t: br[1].trim(), p: br[2].trim() } : { t: t[0].trim(), p: /[\u3041-\u30ff\u4e00-\u9fff]/.test(t[1] || "") ? t[1].trim() : "" };
};

function run(site) {
  const { lessonPages, quizLessonCount } = site;

  // The one order of a course (aileen, 2026-12-22: Phase 4): the lessons of the level as its overview lists them,
  // without the kana chart, the checklists and the guides. A lesson's top, its end, <link rel="prev / next"> and the
  // home panel's next lesson all read it; the first has nothing before it, the last nothing after it.
  const course = (lv) => lessonPages.filter((l) => l.level === lv && /^lesson\d+$/.test(l.id) && l.id !== "lesson00");
  const courseStep = (lesson, step) => { const c = course(lesson.level), i = c.indexOf(lesson); return i < 0 ? null : c[i + step] || null; };
  const lessonEnd = (lesson, prev, next, split) => {
    const lv = lesson.level, l = lv.toLowerCase(), id = lesson.id, num = (x) => +(x.id.match(/\d+/) || [0])[0];
    const total = QUIZ_LINKS ? quizLessonCount[`${lv}:${id}`] || 0 : 0, gl = gaLesson(id), rank = { N5: 1, N4: 2, N3: 3, N2: 4, N1: 5 };
    const quiz = !total ? "" : `<div class="le-quiz"><div><h3>${T2("本课练习", "Lesson practice")}</h3><p>${T2(`${total} 道题 · 巩固本课所学知识`, `${total} question${total > 1 ? "s" : ""} on what this lesson taught`)}</p></div><a class="le-btn" href="${SITE_PATH}${l}-practice/#lesson=${id}" data-ql="end">${T2("开始本课练习", "Start practice")}</a></div>`;
    const audio = !gl ? "" : `<a class="le-row" href="${SITE_PATH}${gl.lv}-grammar-audio/#ga-${id}" data-ql="audio">${LE_IC.audio}<span class="le-row-t"><b>${T2("本课听读", "Listen to this lesson")}</b><small>${T2("语法讲解与例句朗读", "Grammar points and examples, read aloud")}</small></span><span class="le-go" aria-hidden="true"></span></a>`;
    const card = (en) => {
      if (!next) return en
        ? `<small>${lv} · Lesson ${num(lesson)}</small><b>This is the last grammar lesson</b><span class="le-go-t">See all ${lv} lessons →</span>`
        : `<small>${lv} · 第 ${num(lesson)} 课</small><b>这是最后一篇语法课</b><span class="le-go-t">返回课程目录 →</span>`;
      const n = lessonName(next, en);
      return `<small>${en ? `Next · ${next.level} Lesson ${num(next)}` : `下一课 · ${next.level} 第 ${num(next)} 课`}</small><b>${n.t}</b>${n.p ? `<span class="le-pts" lang="ja">${n.p.split("/").join("・")}</span>` : ""}<span class="le-go-t">${en ? "Start the next lesson →" : "开始下一课 →"}</span>`;
    };
    const nextCard = `<a class="le-next${next ? " pn-next" : ""}" href="${SITE}${next ? next.id : lv}/">${["zh", "en"].map((c) => `<span class="lang-${c}"><span class="le-nx">${card(c === "en")}</span></span>`).join("")}</a>`;
    const back = `<p class="le-back">${prev ? `<a class="pn-prev" href="${SITE}${prev.id}/">← ${T2(`上一课：${lessonName(prev, false).t}`, `Previous: ${lessonName(prev, true).t}`)}</a>` : ""}<a href="${SITE}${lv}/">${T2("返回课程目录", "All lessons")}</a></p>`;
    // Links to this level and below first; patterns not taught yet come after them.
    const up = (a) => ((rank[(a.match(/cross-link-level">(N\d)/) || [])[1]] || 0) > rank[lv] ? 1 : 0);
    const rel = split.rel.map((a, i) => ({ a, i })).sort((x, y) => up(x.a) - up(y.a) || x.i - y.i).map((x) => `<li>${x.a.replace('<span class="cross-link-level">guides</span>', `<span class="cross-link-level">${T2("专题", "Guide")}</span>`)}</li>`);
    const related = !rel.length ? "" : `<details class="le-fold" data-le="related"><summary><h3>${T2("相关语法", "Related grammar")}</h3><span>${rel.length}</span></summary><ul class="le-rel">${rel.join("")}</ul></details>`;
    const p = listenPages(lv), q = (k) => quizPages(lv).find((x) => x.href.endsWith(`-${k}/`));
    const side = (en) => [
      p.ga && `<a href="${SITE_PATH}${l}-grammar-audio/" data-listen="ga" data-where="lesson">${en ? `${lv} grammar audio` : `${lv} 语法听读`}</a>`,
      p.vl.includes(en ? "en" : "zh") && `<a href="${SITE_PATH}${l}-vocabulary-list/" data-listen="vl" data-where="lesson">${en ? `${lv} vocabulary audio` : `${lv} 词汇听读`}</a>`,
      ...["listening", "reading", "vocabulary", "mock-test"].map((k) => q(k) && `<a href="${q(k).href}" data-ql="more">${quizLinkText(q(k), lv, en).replace(/^\S+ /, "")}</a>`),
    ].filter(Boolean).map((a) => `<li>${a}</li>`).join("");
    const material = !side(false) ? "" : `<details class="le-fold" data-le="material"><summary><h3>${T2(`${lv} 学习资料`, `More ${lv} material`)}</h3></summary>${["zh", "en"].map((c) => `<div class="lang-${c}"><ul class="le-mat">${side(c === "en")}</ul></div>`).join("")}</details>`;
    const more = !(related || material) ? "" : `<section><h2>${T2("延伸学习", "Explore more")}</h2>${related}${material}%%B%%</section>`;
    // The kana page has its own practice and its own way on (.kn-next, the page's solid button).
    if (id === "lesson00") return `<div class="ls-end">
  ${more.replace("%%B%%", `<p class="le-back"><a href="${SITE}N5_grammar_list/">${T2("N5 语法清单", "N5 grammar checklist")}</a><a href="${SITE}${lv}/">${T2("返回课程目录", "All lessons")}</a></p>`)}
  </div>`;
    return `<div class="ls-end${total ? "" : " le-noq"}">
  ${quiz || audio ? `<section id="le-practise"><h2>${T2("课后巩固", "Practise")}</h2>${quiz}${audio}</section>` : ""}
  <section><h2>${T2("继续学习", "Keep going")}</h2>${nextCard}${back}</section>
  ${more.replace("%%B%%", "")}
  </div>`;
  };

  Object.assign(site, { course, courseStep, lessonEnd });
}

module.exports = { pointLabel, lessonSplit, LE_IC, run };
