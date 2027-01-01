const fs = require("fs");
const path = require("path");
const { loadLevel: loadQuizLevel, LEVELS: QUIZ_LEVELS } = require("../build-quiz");
const { ROOT, SITE_PATH, NOTES_SRC, EXT_STORE_URL, extCard, SITE, PAGE_LANGS } = require("./config");
const { GTAG_DEFERRED } = require("./frame/analytics");
const {
  CSP_META, CLONE_GUARD, THEME_INIT_SCRIPT, APP_PREFS_JS, LANG_REDIRECT_JS, SW_REGISTER, SPECULATION_RULES,
} = require("./frame/head");
const { A2HS_JS } = require("./frame/install");
const { quizPages, quizLinkText } = require("./frame/links");
const { HOME_PICK_LV, sbTx } = require("./frame/nav");
const { localizePage, langVariant, writeLangPage } = require("./frame/page");
const { TODAY_JS_SRC, AI_SCRIPT } = require("./frame/scripts");
const { siteFooterHtml } = require("./frame/sidebar");
const { CSS } = require("./frame/styles");
const { gitLastModTime } = require("./text/dates");
const { podcastUrl } = require("./text/describe");
const { EN_TITLES } = require("./text/titles");

// 继续第 N 课 beside 课程目录 on a level's lessons page (aileen, 2026-12-22: Phase 4.1): the lesson last read (jp_last_lesson,
// written by lesson pages; this browser only) at the point reached, the next one when it was read to its end; hidden
// when nothing was read at this level, or its last lesson is done.
const goOnHtml = (level, ids) => `<a class="gh-go" id="gh-go" data-nav="continue" data-ids="${ids.join(" ")}" href="${SITE_PATH}${level}/" hidden><span class="lang-zh">继续第 <span data-n></span> 课 →</span><span class="lang-en">Continue lesson <span data-n></span> →</span></a><script>(function(){
  var a = document.getElementById('gh-go'), ids = a.getAttribute('data-ids').split(' '), L;
  try { L = JSON.parse(localStorage.getItem('jp_last_lesson')); } catch (e) {}
  var i = L && L.lv === '${level}' ? ids.indexOf(L.id) : -1;
  if (i < 0) return;
  var to = L.done ? ids[i + 1] : L.id;
  if (!to) return;
  a.setAttribute('href', '${SITE_PATH}' + (document.documentElement.getAttribute('data-force-lang') === 'zh' ? 'zh/' : '') + to + '/' + (!L.done && L.h ? '#' + encodeURIComponent(L.h) : ''));
  [].forEach.call(a.querySelectorAll('[data-n]'), function (n) { n.textContent = parseInt(to.slice(6), 10); });
  a.hidden = false;
})();</script>`;
// Home page, first screen: a reader with no practice history gets one real
// question to answer in place (GA 2026-11: half of the new readers landing on
// the home page left without opening anything, while 41% of those landing on a
// practice page answered a question). One short grammar question per level,
// taken from the built bank so options and furigana match the practice page;
// filled in after buildQuiz() (HOME_TRY_SLOT → homeTryHtml()). Not recorded
// as progress. A reader with history keeps the example sentence, and
// 开始做题 takes them straight to their last level.
const HOME_TRY_SLOT = "<!--home-try-->";
// The returning reader's home (site/home-dash.js) with what is due (site/today.js), inline before
// the hero; progress-index.json's address is known only after the question banks are built.
const WORD_COUNT = {};   // N5: how many different words its study page (/n5-words/) has
const HOME_DASH_SLOT = "<!--home-dash-->";
// Today's story (每日日语) on the home page: both are filled in by build/read/life.js, which knows the stories.
const HOME_STORY_SLOT = "<!--home-story-->", HOME_STORY_DATA = "<!--home-story-data-->";
const homeDashHtml = (ids) => `<section id="home-dash" hidden data-ids="${ids}" data-index="${SITE_PATH}quiz/grammar-index.json"${process.env.TEAM_PAGE === "0" ? "" : " data-team"} data-words='${JSON.stringify(WORD_COUNT)}'></section><script>${(TODAY_JS_SRC + fs.readFileSync(path.join(ROOT, "site", "home-dash.js"), "utf-8")).replace(/^\/\*[\s\S]*?\*\/\n/gm, "")}</script>`;
// Lesson pages: which lesson, and how far, for 继续学习 on the home page (jp_last_lesson, this
// browser only; jp_lessons = the same, the last one of each level). Written when the page is left, after ten seconds on it.
const lessonSeenHtml = (l, next, ids) => {
  const one = (x) => ({ id: x.id, ti: { zh: x.jaTitle, en: EN_TITLES[x.id] || x.jaTitle } });
  return `<script>(function(L){
  var t0 = Date.now();
  function rec() {
    if (Date.now() - t0 < 1e4) return;
    var art = document.querySelector('article.lesson'), hs = art ? [].slice.call(art.querySelectorAll('h2.gp-head')) : [], k = 0;
    hs.forEach(function (h, i) { if (h.getBoundingClientRect().top < innerHeight * .6) k = i + 1; });
    // done = its end was reached (being at the last grammar point is not that). ds = the lessons of the level read to their end;
    // all = kept from the reader's first lesson here on, so a lesson not in it wasn't read.
    var end = art && art.getBoundingClientRect().bottom <= innerHeight + 60;
    L.t = Date.now(); L.k = k; L.n = hs.length; L.h = k ? hs[k - 1].id : ''; L.done = end ? 1 : 0;
    try {
      var last = JSON.parse(localStorage.getItem('jp_last_lesson')), M = JSON.parse(localStorage.getItem('jp_lessons')) || {}, P = M[L.lv] || (last && last.lv === L.lv ? last : null);
      L.ds = P ? P.ds || (P.done ? [P.id] : []) : []; if (end && L.ds.indexOf(L.id) < 0) L.ds.push(L.id);
      L.all = P ? P.all || 0 : 1;
      localStorage.setItem('jp_last_lesson', JSON.stringify(L)); M[L.lv] = L; localStorage.setItem('jp_lessons', JSON.stringify(M)); } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) rec(); });
  addEventListener('pagehide', rec);
})(${JSON.stringify({ ...one(l), lv: l.level, ls: ids, nx: next ? one(next) : null }).replace(/</g, "\\u003c")});</script>`;
};
const HOME_TRY_IDS = { N5: "n5-l08-007", N4: "n4-l31-016", N3: "n3-l58-023", N2: "n2-l59-001", N1: "n1-l83-011" };
const homePickHtml = () => {
  const B = (zh, en) => `<span class="lang-zh">${zh}</span><span class="lang-en">${en}</span>`;
  return `<div class="pick"><p class="pick-q">${B("今天学点什么？先选一个级别", "What’s on for today? Pick your level")}</p><div class="pick-lvs">` +
    HOME_PICK_LV.map((l) => `<a class="pick-lv" data-lv="${l[0]}" href="${SITE_PATH}${l[0].toLowerCase()}-practice/#start=daily"><b>${l[0]}</b><span class="pick-n">${B(l[1], l[3])}</span><span class="pick-d">${B(l[2], l[4])}</span></a>`).join("") +
    `</div><p class="pick-more">${B(`背单词、背语法、做题都可以，不用注册，每天学多少自己定。还不确定？`, `Words, grammar or questions, no account needed, and you set how much a day. Not sure? `)}<a href="#home-try" class="pick-try">${B("先试一道", "Try one first")}</a> · <a href="${SITE_PATH}lesson01/">${B("从第 1 课学语法", "Learn from lesson 1")}</a><br>${B("还不认识假名？", "Can't read kana yet? ")}<a href="${SITE_PATH}lesson00/">${B("看五十音图，点一下听发音", "Open the kana chart and tap to hear each sound")}</a></p></div>`;
};
// Runs inline right after the buttons (before first paint): marks the level
// the reader practised last.
const HOME_PICK_JS = `(function(){
  var box = document.currentScript.previousElementSibling;
  var S = null, last = null, lt = 0;
  try { S = JSON.parse(localStorage.getItem('jp_quiz_v1')); } catch (e) {}
  var A = (S && S.answers) || {};
  for (var id in A) { var a = A[id], x = a && a[a.length - 1], m = /^n([1-5])-/.exec(id); if (m && x && x.t > lt) { lt = x.t; last = 'N' + m[1]; } }
  var b = box.querySelector('.pick-lv[data-lv="' + last + '"]');
  if (b) { b.classList.add('pick-last'); b.insertAdjacentHTML('beforeend', '<span class="pick-tag"><span class="lang-zh">上次</span><span class="lang-en">Last time</span></span>'); }
  box.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    if (a.classList.contains('pick-lv')) {
      var lv = a.getAttribute('data-lv');
      try { localStorage.setItem('jp_home_lv', lv); } catch (x) {}
      if (window.gaEvent) window.gaEvent('home_pick', { level: lv });
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      // the day's tasks of that level, on this page (home-dash.js startHtml); without it, the level's questions
      e.preventDefault();
      try { localStorage.setItem('jp_start', lv); localStorage.setItem('jp_sb_lv', lv); } catch (x) { location.href = a.href; return; }
      dispatchEvent(new CustomEvent('jp-lv')); dispatchEvent(new CustomEvent('jp-start'));
    } else if (a.classList.contains('pick-try')) {
      var t = document.getElementById('home-try');
      if (t && !t.hidden) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }
  });
})();`;
const HOME_TRY_JS = `(function(){
  var box = document.getElementById('home-try'), note = document.getElementById('hero-note'), go = document.getElementById('home-start');
  if (!box) return;
  // Also on the exam-guide pages (A/B tryq, 2026-12-13): data-base = site root of
  // the page's language, data-where = page id for GA, data-lv = the page's level,
  // data-ab = drawn only when ab.js calls window.jpTryShow().
  var base = box.getAttribute('data-base') || '', where = box.getAttribute('data-where') || 'home';
  var S = null, last = null, lt = 0;
  try { S = JSON.parse(localStorage.getItem('jp_quiz_v1')); } catch (e) {}
  var A = (S && S.answers) || {};
  for (var id in A) { var a = A[id], x = a && a[a.length - 1], m = /^n([1-5])-/.exec(id); if (m && x && x.t > lt) { lt = x.t; last = 'n' + m[1]; } }
  if (last) { if (go) go.href = last + '-practice/'; return; }
  var Q = JSON.parse(document.getElementById('home-try-data').textContent), lv = null, done = false;
  try { lv = localStorage.getItem('jp_home_lv'); } catch (e) {}
  if (!Q[lv]) lv = box.getAttribute('data-lv');
  if (!Q[lv]) lv = Q.N5 ? 'N5' : Object.keys(Q)[0];
  var b = function (zh, en) { return '<span class="lang-zh">' + zh + '</span><span class="lang-en">' + en + '</span>'; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ev = function (n, p) { try { if (window.gaEvent) window.gaEvent(n, p); } catch (e) {} };
  var lines = function (s) { return String(s).split('\\n').filter(function (l) { return l.trim(); }); };
  var why = function (q) {
    var z = lines(q.why.zh), e = lines(q.why.en), h = '';
    var row = function (l, cls, re) { var m = l.match(re); return m ? '<span class="try-k ' + cls + '">' + esc(m[1]) + '</span><span class="' + cls + '">' + esc(m[2]) + '</span>' : '<span class="try-all ' + cls + '">' + esc(l) + '</span>'; };
    z.forEach(function (l) { h += row(l, 'lang-zh', /^([^：:「」，。\\s]{1,6})[：:]\\s*(.+)$/); });
    e.forEach(function (l) { h += row(l, 'lang-en', /^([A-Za-z][A-Za-z ]{1,13}):\\s*(.+)$/); });
    return '<div class="try-why">' + h + '</div>';
  };
  function draw(pick) {
    var q = Q[lv], lo = lv.toLowerCase(), h = '<div class="try-top"><span class="try-lead">' + b('先试一道', 'Try one') + '</span><span class="try-lvs">';
    for (var k in Q) h += '<button type="button" class="try-lv" data-lv="' + k + '" aria-pressed="' + (k === lv) + '">' + k + '</button>';
    h += '</span></div>';
    h += '<p class="try-stem" lang="ja">' + (pick == null ? q.stem.replace('（　）', '<span class="try-blank">（　　）</span>') : q.full) + '</p>';
    if (pick != null) h += '<p class="try-tr">' + b(esc(q.tr.zh), esc(q.tr.en)) + '</p>';
    var long = q.options.some(function (o) { return o.replace(/<rt>.*?<\\/rt>|<rp>.*?<\\/rp>|<[^>]+>/g, '').length > 5; });
    h += '<div class="try-opts' + (long ? ' try-opts-1' : '') + '">';
    q.options.forEach(function (o, i) {
      var c = pick == null ? '' : i === q.answer ? ' try-ok' : i === pick ? ' try-bad' : ' try-off';
      h += '<button type="button" class="try-opt' + c + '" data-i="' + i + '"' + (pick == null ? '' : ' disabled') + '><span class="try-num">' + (i + 1) + '</span><span lang="ja">' + o + '</span></button>';
    });
    h += '</div>';
    if (pick != null) {
      var ok = pick === q.answer;
      h += '<div class="try-res" aria-live="polite"><p class="try-verdict ' + (ok ? 'ok' : 'bad') + '">' + (ok ? b('答对了', 'Correct') : b('不对，答案是 ' + (q.answer + 1), 'Not quite — it’s ' + (q.answer + 1))) + '</p>';
      if (!ok && q.wrong[pick]) h += '<p class="try-mine"><b>' + b('你选的 ' + (pick + 1), 'Your pick, ' + (pick + 1)) + '</b>' + b(esc(q.wrong[pick].zh), esc(q.wrong[pick].en)) + '</p>';
      h += why(q);
      h += '<p class="try-next"><a class="btn-primary" id="try-go" href="' + base + lo + '-practice/#start=daily">' + b('再做一组 ' + lv + ' 题 →', 'Do a set of ' + lv + ' questions →') + '</a>' +
        (q.lesson ? '<a class="try-lesson" href="' + base + q.lesson + '/">' + b('第 ' + q.n + ' 课讲解', 'Lesson ' + q.n + ' explains it') + '</a>' : '') + '</p></div>';
    }
    box.innerHTML = h;
    if (go) go.href = base + lo + '-practice/';
  }
  box.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button,a') : null;
    if (!t) return;
    if (t.className.indexOf('try-lv') === 0) {
      if (t.getAttribute('data-lv') === lv) return;
      lv = t.getAttribute('data-lv'); done = false;
      try { localStorage.setItem('jp_home_lv', lv); } catch (e2) {}
      ev('home_try_level', { level: lv, where: where });
      draw(null);
    } else if (t.className.indexOf('try-opt') === 0 && !done) {
      done = true;
      var i = +t.getAttribute('data-i');
      ev('home_try', { level: lv, id: Q[lv].id, ok: i === Q[lv].answer, where: where });
      draw(i);
    } else if (t.id === 'try-go') ev('home_try_next', { level: lv, where: where });
  });
  function show() { if (!box.hidden) return; draw(null); if (note) note.hidden = true; box.hidden = false; }
  if (box.hasAttribute('data-ab')) window.jpTryShow = show; else show();
})();`;
// bundles = buildQuiz()'s result
function homeTryHtml(bundles, attrs = "") {
  const data = {};
  for (const [lv, id] of Object.entries(HOME_TRY_IDS)) {
    const q = bundles[lv] && bundles[lv].practice.questions.find((x) => x.id === id);
    if (!q) { console.warn(`  ⚠ Home page: question ${id} is not in the ${lv} bank; that level is left out of the try-one card.`); continue; }
    const m = /^lesson(\d+)/.exec((q.refs || [])[0] || "");
    // The finished sentence with the filled-in part marked. The stem and the
    // sentence carry different furigana, so the blank is located in the text
    // without ruby and mapped back to a position in the HTML.
    const plain = (h) => h.replace(/<rp>.*?<\/rp>|<rt>.*?<\/rt>|<[^>]+>/g, "");
    const [pre, post = ""] = q.stem.split("（　）").map((x) => plain(x).trim()), text = plain(q.full);
    let full = q.full;
    if (text.startsWith(pre) && text.endsWith(post) && text.length > pre.length + post.length) {
      const at = [];   // HTML index of each character of `text`, and whether it sits inside a <ruby>
      for (let i = 0, inRuby = false; i < q.full.length;) {
        const m = /^(<rp>.*?<\/rp>|<rt>.*?<\/rt>|<[^>]+>)/.exec(q.full.slice(i));
        if (m) { if (m[0] === "<ruby>") inRuby = true; else if (m[0] === "</ruby>") inRuby = false; i += m[0].length; }
        else { at.push([i, inRuby]); i++; }
      }
      let from = pre.length, to = text.length - post.length;
      while (text[from] === " ") from++;
      while (text[to - 1] === " ") to--;
      const rubyStart = (k) => q.full.lastIndexOf("<ruby>", at[k][0]), rubyEnd = (k) => q.full.indexOf("</ruby>", at[k][0]) + 7;
      const i0 = at[from][1] ? rubyStart(from) : at[from][0], i1 = at[to - 1][1] ? rubyEnd(to - 1) : at[to - 1][0] + 1;
      full = `${q.full.slice(0, i0)}<strong class="try-fill">${q.full.slice(i0, i1)}</strong>${q.full.slice(i1)}`;
    }
    data[lv] = { id, stem: q.stem, options: q.options, answer: q.answer, full, tr: q.tr, why: q.why, wrong: q.wrong, lesson: m ? m[0] : "", n: m ? +m[1] : 0 };
  }
  if (!Object.keys(data).length) return "";
  return `<section class="home-try" id="home-try"${attrs} hidden></section><script type="application/json" id="home-try-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script><script>${HOME_TRY_JS}</script>`;
}
// Practice first: what readers actually use (GA, 2026-11). One row per level
// with its question / listening counts and the practice pages.
const practiceKinds = [["practice", "全部", "All"], ["listening", "听力", "Listen"], ["reading", "阅读", "Read"], ["vocabulary", "词汇", "Vocab"], ["mock-test", "模拟考", "Mock"], ["cards", "卡片", "Cards"]];
const homePracticeHtml = !quizPages("N5").length ? "" : `
  <section class="home-practice">
    <h2><span class="lang-zh">做题备考</span><span class="lang-en">Practise for the JLPT</span></h2>
    <p class="home-practice-lead"><span class="lang-zh">按真题题型出的练习题、听力和计时模拟考。每题都讲清楚正确答案为什么对、每个错误选项错在哪；做错的题进错题本，自动安排复习。</span><span class="lang-en">Exam-style questions, listening and timed mock tests. Every question explains why the answer is right and what is wrong with each other option; missed ones are scheduled for review automatically.</span></p>
    <div class="table-scroll"><table class="practice-index">
      <thead><tr><th scope="col"><span class="visually-hidden"><span class="lang-zh">级别</span><span class="lang-en">Level</span></span></th>${practiceKinds.map((k) => { const name = `<span class="lang-zh">${k[1]}</span><span class="lang-en">${k[2]}</span>`; return `<th scope="col">${k[0] === "cards" ? name : `<a href="${SITE_PATH}${k[0]}/">${name}</a>`}</th>`; }).join("")}</tr></thead>
      <tbody>${QUIZ_LEVELS.filter((lv) => quizPages(lv).length).map((lv) => {
      const qs = loadQuizLevel(lv).qs, pages = quizPages(lv);
      // Each cell says how much is behind the link: questions, or test sets.
      const n = (kind) => qs.filter((q) => q._kind === kind).length;
      const mocks = fs.readdirSync(path.join(ROOT, "questions", lv)).filter((d) => /^mock-\d+$/.test(d) && fs.existsSync(path.join(ROOT, "questions", lv, d, "bunpou.json"))).length;
      const tk = (g) => `%%QN:${lv}:${g}%%`;   // → homeCounts(), the numbers the practice pages show
      const label = { practice: [qs.length && tk("all"), tk("all")], listening: [n("choukai") && tk("choukai"), tk("choukai")], reading: [n("dokkai") && tk("dokkai"), tk("dokkai")], vocabulary: [n("moji-goi") && tk("moji"), tk("moji")],
        "mock-test": [`${mocks} 套`, String(mocks)], cards: ["开始", "Go"] };
      const cell = (kind) => { const pg = pages.find((q) => q.href.endsWith(`-${kind}/`)); return pg && label[kind][0] ? `<td><a href="${pg.href}"><span class="visually-hidden"><span class="lang-zh">${quizLinkText(pg, lv, false).replace(/^\S+ /, "")}：</span><span class="lang-en">${quizLinkText(pg, lv, true).replace(/^\S+ /, "")}: </span></span><span class="lang-zh">${label[kind][0]}</span><span class="lang-en">${label[kind][1]}</span></a></td>` : `<td class="none">–</td>`; };
      return `
        <tr><th scope="row"><span class="level-tag">${lv}</span></th>${practiceKinds.map((k) => cell(k[0])).join("")}</tr>`;
    }).join("")}
      </tbody>
    </table></div>
  </section>`;
const homeQuestionCount = (Math.floor(QUIZ_LEVELS.reduce((n, lv) => n + loadQuizLevel(lv).qs.length, 0) / 100) * 100).toLocaleString("en-US") + "+";

function run(site) {
  const { lessonPages, sidebarMarkupHtml } = site;

  // ─── Home page main content ───
  // Don't inline every lesson article into index.html (3.98MB → ~50KB).
  // Replace with a landing-page layout: hero + level cards + how-to.
  // Sidebar links already point to standalone /dayXX/ pages.
  const levelCounts = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };
  const levelRange = { N5: {}, N4: {}, N3: {}, N2: {}, N1: {} };
  let totalPoints = 0;
  let totalLessons = 0;
  for (const l of lessonPages) {
    totalPoints += (l.cleanPoints || []).length;
    if (/^lesson\d+/.test(l.id) && levelCounts.hasOwnProperty(l.level)) {
      levelCounts[l.level]++;
      totalLessons++;
      const n = l.id.match(/^lesson(\d+)/)[1];
      const r = levelRange[l.level];
      if (!r.first || n < r.first) r.first = n;
      if (!r.last || n > r.last) r.last = n;
    }
  }
  const rangeLabel = (lv, lang) => lang === "zh"
    ? `第 ${levelRange[lv].first}–${levelRange[lv].last} 课`
    : `Lessons ${levelRange[lv].first}–${levelRange[lv].last}`;
  // The lower half for a reader who has a level: 自主学习, four ways in of that level. All five levels are in the page;
  // home-dash.js names the one to show (html[data-hlv]) and CSS shows it in place of the all-level table, the level
  // cards and 使用方法. New readers and crawlers keep the page as it was.
  const homeLvHtml = !quizPages("N5").length ? "" : (() => {
    // four ways in with what the sidebar's rows don't need repeating for (aileen, B11, 2026-12-25; before: a directory of all of them)
    const LI = { lesson: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
      hear: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
      read: '<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
      mock: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>' };
    const tile = (grp, ic, href, zh, en, nzh, nen) => `<a class="hl-c" data-g="${grp}" data-h="${href}" href="${SITE_PATH}${href}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LI[ic]}</svg><span><b>${sbTx(zh, en)}</b><small>${sbTx(nzh, nen)}</small></span></a>`;
    const levels = QUIZ_LEVELS.filter((lv) => quizPages(lv).length).map((lv) => {
      const l = lv.toLowerCase(), mocks = fs.readdirSync(path.join(ROOT, "questions", lv)).filter((d) => /^mock-\d+$/.test(d) && fs.existsSync(path.join(ROOT, "questions", lv, d, "bunpou.json"))).length;
      return `
    <div class="hl" data-lv="${lv}">${tile("learn", "lesson", `${lv}/`, "语法课程", "Grammar lessons", `${levelCounts[lv]} 课`, `${levelCounts[lv]} lessons`)}${
      // counted as the practice pages count (by question type, in the built bank): %%QN…%% → homeCounts()
      tile("drill", "hear", `${l}-listening/`, "听力训练", "Listening", `%%QN:${lv}:choukai%% 题`, `%%QN:${lv}:choukai%% questions`)}${tile("drill", "read", `${l}-reading/`, "阅读训练", "Reading", `%%QN:${lv}:dokkai%% 题`, `%%QN:${lv}:dokkai%% questions`)}${
      tile("drill", "mock", `${l}-mock-test/`, "模拟考试", "Mock tests", `${mocks} 套`, `${mocks} test${mocks === 1 ? "" : "s"}`)}</div>`;
    }).join("");
    return `
  <section class="home-lv" id="home-lv"><h2>${sbTx("自主学习", "Study on your own")}</h2>${levels}
  </section>`;
  })();
  // The hero shows what the site is by being it: one sentence, marked the way
  // a teacher marks a notebook (the grammar point in red, a note beside it).
  const homeMainHtml = `${quizPages("N5").length ? HOME_STORY_DATA + HOME_DASH_SLOT : ""}<header class="home-hero${quizPages("N5").length ? " has-pick" : ""}">
    <div class="hero-copy">
      <h1><span class="lang-zh">免费学日语、备考 JLPT：N5～N1 练习题、语法和听力</span><span class="lang-en">Free JLPT practice and Japanese lessons, N5 to N1</span></h1>
      <p class="home-sub"><span class="lang-zh">从 N5 到 N1，按自己的节奏学。制定每日学习计划，安排单词、语法、练习与复习，一步步完成 JLPT 备考。</span><span class="lang-en">At your own pace: a daily plan of words, grammar, practice and reviews, step by step to the JLPT.</span></p>
      <p class="home-intro">
        <span class="lang-zh"><strong>${homeQuestionCount} 道题</strong>，每题都有解析 · 听力、阅读、模拟考 · <strong>${totalLessons} 课</strong>语法讲解</span>
        <span class="lang-en"><strong>${homeQuestionCount} questions</strong>, each one explained · listening, reading, mock tests · <strong>${totalLessons} grammar lessons</strong></span>
      </p>
      ${quizPages("N5").length ? `${homePickHtml()}<script>${HOME_PICK_JS}</script>${HOME_STORY_SLOT}` : ""}
    </div>
    <div class="home-actions">${quizPages("N5").length ? `
        <a class="btn-primary" id="home-start" href="${SITE_PATH}practice/"><span class="lang-zh">开始做题</span><span class="lang-en">Start practising</span></a>
        <a class="btn-secondary" href="${SITE_PATH}lesson01/"><span class="lang-zh">从第 1 课学语法</span><span class="lang-en">Learn from lesson 1</span></a>` : `
        <a class="btn-primary" href="${SITE_PATH}lesson01/"><span class="lang-zh">从第 1 课开始</span><span class="lang-en">Start with lesson 1</span></a>`}
        <a class="btn-quiet" href="${SITE_PATH}anki/"><span class="lang-zh">Anki 卡组</span><span class="lang-en">Anki decks</span></a>
    </div>
    <figure class="hero-note" id="hero-note">
      <p class="hero-ja" lang="ja"><ruby>薬<rp>(</rp><rt>くすり</rt><rp>)</rp></ruby>を<ruby>飲<rp>(</rp><rt>の</rt><rp>)</rp></ruby>んだ<strong>のに</strong>、まだ<ruby>痛<rp>(</rp><rt>いた</rt><rp>)</rp></ruby>い。</p>
      <p class="hero-tr"><span class="lang-zh">明明吃了药，还是疼。</span><span class="lang-en">I took the medicine, and it still hurts.</span></p>
      <figcaption><b lang="ja">〜のに</b><span class="lang-zh">明明……却……：结果和预想的相反，带着意外或不满。</span><span class="lang-en">even though …: the result goes against what you expected, with surprise or complaint.</span> <a href="${SITE_PATH}lesson15/"><span class="lang-zh">第 15 课</span><span class="lang-en">Lesson 15</span></a></figcaption>
    </figure>${HOME_TRY_SLOT}
  </header>${homeLvHtml}${homePracticeHtml}
  <section class="home-levels">
    <h2><span class="lang-zh">按级别学习</span><span class="lang-en">Browse by JLPT level</span></h2>
    <div class="level-grid">
      <a class="level-card" href="${SITE_PATH}N5/">
        <span class="level-head"><span class="level-tag">N5</span><span class="level-range"><span class="lang-zh">${rangeLabel("N5", "zh")}</span><span class="lang-en">${rangeLabel("N5", "en")}</span></span></span>
        <h3><span class="lang-zh">入门基础</span><span class="lang-en">Beginner foundations</span></h3>
        <p>
          <span class="lang-zh">判断句、助词、动词分类、て形、ない形、た形、形容词、条件、可能/受身。共 ${levelCounts.N5} 课。</span>
          <span class="lang-en">Copula sentences, particles, verb groups, て-form, ない-form, た-form, adjectives, conditionals, potential/passive. ${levelCounts.N5} lessons.</span>
        </p>
      </a>
      <a class="level-card" href="${SITE_PATH}N4/">
        <span class="level-head"><span class="level-tag">N4</span><span class="level-range"><span class="lang-zh">${rangeLabel("N4", "zh")}</span><span class="lang-en">${rangeLabel("N4", "en")}</span></span></span>
        <h3><span class="lang-zh">日常进阶</span><span class="lang-en">Everyday intermediate</span></h3>
        <p>
          <span class="lang-zh">使役、受身、授受表现、ように系列、ことにする/なる、わけだ/ものだ 等核心日常语法。共 ${levelCounts.N4} 课。</span>
          <span class="lang-en">Causative, passive, giving/receiving, ように patterns, ことにする/なる, わけだ/ものだ, and other daily-use grammar. ${levelCounts.N4} lessons.</span>
        </p>
      </a>
      <a class="level-card" href="${SITE_PATH}N3/">
        <span class="level-head"><span class="level-tag">N3</span><span class="level-range"><span class="lang-zh">${rangeLabel("N3", "zh")}</span><span class="lang-en">${rangeLabel("N3", "en")}</span></span></span>
        <h3><span class="lang-zh">书面分水岭</span><span class="lang-en">Written-Japanese watershed</span></h3>
        <p>
          <span class="lang-zh">书面助词、原因理由、逆接让步、程度范围、状态样态、否定与复合表达。共 ${levelCounts.N3} 课。</span>
          <span class="lang-en">Formal particles, cause/reason, concession, degree/range, state/appearance, negation, and compound expressions. ${levelCounts.N3} lessons.</span>
        </p>
      </a>
      <a class="level-card" href="${SITE_PATH}N2/">
        <span class="level-head"><span class="level-tag">N2</span><span class="level-range"><span class="lang-zh">${rangeLabel("N2", "zh")}</span><span class="lang-en">${rangeLabel("N2", "en")}</span></span></span>
        <h3><span class="lang-zh">商务・学术</span><span class="lang-en">Business · academic</span></h3>
        <p>
          <span class="lang-zh">高阶逆接、程度限定、判断主张、对比关系、感情表达、书面专用语法。共 ${levelCounts.N2} 课。</span>
          <span class="lang-en">Advanced concession, degree/limit, assertion, contrast, emotional expressions, and written-only grammar. ${levelCounts.N2} lessons.</span>
        </p>
      </a>${levelCounts.N1 ? `
      <a class="level-card" href="${SITE_PATH}N1/">
        <span class="level-head"><span class="level-tag">N1</span><span class="level-range"><span class="lang-zh">${rangeLabel("N1", "zh")}</span><span class="lang-en">${rangeLabel("N1", "en")}</span></span></span>
        <h3><span class="lang-zh">报刊・论说文</span><span class="lang-en">News · essays · literature</span></h3>
        <p>
          <span class="lang-zh">时点、限定、强调极限、文语与书面表达、评价判断、感情强调——报刊和论说文里的高阶语法。共 ${levelCounts.N1} 课。</span>
          <span class="lang-en">Timing, limits, extremes, classical and written forms, evaluation, emphatic emotion — the grammar of newspapers, essays and literature. ${levelCounts.N1} lessons.</span>
        </p>
      </a>` : ""}
    </div>
  </section>
  <section class="home-howto">
    <h2><span class="lang-zh">使用方法</span><span class="lang-en">How to use</span></h2>
    <p>
      <span class="lang-zh">每节课包含 <strong>接续 / 含义 / 例句 / 辨析 / 易错点</strong> 五个部分，配套练习题与语法听读。</span>
      <span class="lang-en">Each lesson covers <strong>conjugation / meaning / examples / comparisons / common mistakes</strong>, plus practice questions and an audio track.</span>
    </p>
    <p>
      <span class="lang-zh">从级别概览页（<a href="${SITE_PATH}N5/">N5</a> · <a href="${SITE_PATH}N4/">N4</a> · <a href="${SITE_PATH}N3/">N3</a> · <a href="${SITE_PATH}N2/">N2</a>${levelCounts.N1 ? ` · <a href="${SITE_PATH}N1/">N1</a>` : ""}）查看完整语法清单，在 <a href="${SITE_PATH}grammar/">日语语法大全</a> 一页看全部语法点，或从侧栏直接进入任意一课。</span>
      <span class="lang-en">Browse the per-level index pages (<a href="${SITE_PATH}N5/">N5</a> · <a href="${SITE_PATH}N4/">N4</a> · <a href="${SITE_PATH}N3/">N3</a> · <a href="${SITE_PATH}N2/">N2</a>${levelCounts.N1 ? ` · <a href="${SITE_PATH}N1/">N1</a>` : ""}), see every grammar point on one page in the <a href="${SITE_PATH}grammar/">Japanese grammar list</a>, or jump to any lesson via the sidebar.</span>
    </p>
    <p>
      <span class="lang-zh">总分不清 <a href="${SITE_PATH}wa-vs-ga/">は和が</a>、<a href="${SITE_PATH}kara-vs-node/">から和ので</a>？<a href="${SITE_PATH}guides/">专题页</a>把最容易混的语法放在一起对比；12 月考完等成绩，看 <a href="${SITE_PATH}jlpt-results/">JLPT 成绩查询</a>；下一场是 <a href="${SITE_PATH}jlpt-july-2027/">2027 年 7 月</a>。</span>
      <span class="lang-en">Mixing up <a href="${SITE_PATH}wa-vs-ga/">は vs が</a> or <a href="${SITE_PATH}kara-vs-node/">から vs ので</a>? The <a href="${SITE_PATH}guides/">guides</a> put confusable patterns side by side; waiting for December results? See <a href="${SITE_PATH}jlpt-results/">JLPT results</a>; the next test is in <a href="${SITE_PATH}jlpt-july-2027/">July 2027</a>.</span>
    </p>
    ${NOTES_SRC ? `<p>
      <span class="lang-zh">学日语、备考遇到问题？去 <a href="${SITE_PATH}zh/discuss/">讨论区</a> 发帖：某句话日语怎么说、这句话自然吗、语法和 JLPT 备考，每条都会有人看。</span>
      <span class="lang-en">Stuck on something? Ask in the <a href="${SITE_PATH}discuss/">discussion board</a> — how to say something in Japanese, whether a sentence sounds natural, grammar, JLPT prep. Every post gets read.</span>
    </p>` : ""}
    <p>
      <span class="lang-zh">用 Anki 复习？下载 <a href="${SITE_PATH}anki/">免费 JLPT N5–N1 文法卡组</a>（共 {{ANKI_CARDS}} 张，原生 TSV 一键导入）。</span>
      <span class="lang-en">Use Anki for review? Download the <a href="${SITE_PATH}anki/">free JLPT N5–N1 grammar decks</a> ({{ANKI_CARDS}} cards, native TSV one-click import).</span>
    </p>
    <p>
      <span class="lang-zh">想练听力？试试 <a href="${podcastUrl(false, "home")}" target="_blank">Japanese Daily News 播客</a>——每天一则真实日语新闻（N5–N3），逐句讲解，附振假名和中文翻译，也能切到纯日语模式只听新闻。</span>
      <span class="lang-en">Want listening practice? Try the <a href="${podcastUrl(true, "home")}" target="_blank">Japanese Daily News podcast</a> — a real Japanese news story every day (N5–N3), explained sentence by sentence with furigana, plus a Japanese-only mode for plain listening.</span>
    </p>
  </section>`;

  // ─── Assemble: / in English, /zh/ in Chinese (one bilingual page at / until 2026-12-28; a Chinese search showed an English title) ───
  const HOME_META = {
    en: { title: "Free JLPT Practice Tests & Grammar Lessons, N5–N1 | jpnotes", desc: `Free JLPT N5–N1 practice: ${homeQuestionCount} questions with every answer explained, listening, timed mock tests, words and ${totalLessons} grammar lessons. No sign-up.`,
      course: "Free structured Japanese course for JLPT N5 to N1: grammar lessons with audio, practice questions with explanations, listening and mock tests." },
    zh: { title: "JLPT 日语能力考免费练习题、语法讲解与听力（N5–N1）- jpnotes", desc: `免费的 JLPT N5～N1 日语学习网站：${homeQuestionCount} 道题每题都有解析，听力、阅读、计时模拟考、背单词，${totalLessons} 课语法讲解带发音。不用注册。`,
      course: "免费的 JLPT N5～N1 日语课程：带发音的语法讲解、每题都有解析的练习题、听力和模拟考。" },
  };
  // when the page last changed: the code that writes it and the question bank it counts
  const homeMod = [gitLastModTime("build"), gitLastModTime("questions")].filter(Boolean).sort((x, y) => Date.parse(y) - Date.parse(x))[0] || new Date().toISOString().slice(0, 10);
  const renderHome = (lang, m, v) => `<!DOCTYPE html>
<html lang="${lang.htmlLang}"${v.htmlAttrs}>
<head>
<meta charset="UTF-8">
<script>${LANG_REDIRECT_JS}</script>
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${m.title.replace(/&/g, "&amp;")}</title>
<meta name="description" content="${m.desc}">
<link rel="canonical" href="${v.url}">${v.hreflang}

<!-- Open Graph -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="jpnotes">
<meta property="og:title" content="${m.title.replace(/&/g, "&amp;")}">
<meta property="og:description" content="${m.desc}">
<meta property="og:url" content="${v.url}">
<meta property="og:image" content="${SITE}og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${lang.ogLocale}">

<!-- Twitter Card -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${m.title.replace(/&/g, "&amp;")}">
<meta name="twitter:description" content="${m.desc}">
<meta name="twitter:image" content="${SITE}og-image.png">

<!-- Structured Data -->
<script type="application/ld+json">
[{
  "@context": "https://schema.org",
  "@type": "Course",
  "name": "jpnotes – JLPT N5 to N1",
  "description": ${JSON.stringify(m.course)},
  "provider": { "@id": "${SITE}#org" },
  "inLanguage": ${JSON.stringify(lang.code === "zh" ? ["zh-CN", "zh-Hant"] : ["en"])},
  "educationalLevel": "Beginner to Advanced (JLPT N5–N1)",
  "about": { "@type": "Thing", "name": "Japanese Language Grammar" },
  "isAccessibleForFree": true,
  "image": "${SITE}og-image.png",
  "url": "${v.url}",
  "hasCourseInstance": {
    "@type": "CourseInstance",
    "courseMode": "online",
    "courseWorkload": "P8W"
  },
  "numberOfLessons": ${totalLessons}
},
{
  "@context": "https://schema.org",
  "@type": "WebPage",
  "name": ${JSON.stringify(m.title)},
  "url": "${v.url}",
  "inLanguage": "${lang.htmlLang}",
  "dateModified": "${homeMod}",
  "publisher": { "@id": "${SITE}#org" }
},
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "jpnotes.dev",
  "alternateName": ["jpnotes", "jp notes", "JPNotes", "日语语法笔记"],
  "url": "${SITE}",
  "inLanguage": ["en", "zh-CN", "zh-Hant"],
  "publisher": { "@id": "${SITE}#org" }
},
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "${SITE}#org",
  "name": "jpnotes.dev",
  "alternateName": "jpnotes",
  "url": "${SITE}",
  "logo": "${SITE}favicon-192.png",
  "email": "hello@jpnotes.dev",
  "sameAs": ${JSON.stringify(["https://podcast.jpnotes.dev/", "https://github.com/Ralphbupt", ...(EXT_STORE_URL ? [EXT_STORE_URL] : [])])}
}]
</script>

<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">
<link rel="alternate" type="application/rss+xml" title="jpnotes.dev RSS" href="${SITE}feed.xml">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14141e" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="jpnotes">

${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content" class="home">
  ${homeMainHtml}
  ${extCard("home", lang.code === "zh", `${SITE_PATH}${lang.dir}`)}
  ${siteFooterHtml}
</main>
${AI_SCRIPT}
</body>
</html>`;

  fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
  for (const lang of PAGE_LANGS) writeLangPage("", lang, localizePage(renderHome(lang, HOME_META[lang.code], langVariant("", lang)), lang, site.localizedPageIds));
  // The home panel's daily slip (site/home-dash.js): questions/slips/slips.json → dist/quiz/slips.json,
  // rows [id, kind, ja, reading, zh, en, note zh, note en]. Ids are kept in readers' browsers: never reuse one.
  {
    const slips = JSON.parse(fs.readFileSync(path.join(ROOT, "questions", "slips", "slips.json"), "utf-8")), ids = new Set();
    for (const x of slips) {
      if (!/^[pykh]\d{3}$/.test(x.id) || ids.has(x.id)) throw new Error(`slips.json: bad or repeated id ${x.id}`);
      if (!["kotowaza", "yoji", "kanyou", "hitokoto"].includes(x.k) || !x.ja || !x.zh || !x.en || !/^[ぁ-んァ-ヶー、]+$/.test(x.r || "") || (x.note && !(x.note.zh && x.note.en))) throw new Error(`slips.json: ${x.id} is incomplete`);
      ids.add(x.id);
    }
    fs.writeFileSync(path.join(ROOT, "dist", "quiz", "slips.json"), JSON.stringify(slips.map((x) => [x.id, x.k, x.ja, x.r, x.zh, x.en].concat(x.note ? [x.note.zh, x.note.en] : []))), "utf-8");
    console.log(`  Generated dist/quiz/slips.json (${slips.length} slips)`);
  }

  Object.assign(site, { totalPoints, totalLessons, levelCounts });
}

module.exports = {
  lessonSeenHtml, goOnHtml, HOME_TRY_SLOT, homeTryHtml, WORD_COUNT, HOME_DASH_SLOT, homeDashHtml, run,
};
