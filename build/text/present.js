const { mapLangSpans, plainOf } = require("../frame/page");
const { hasSC } = require("./furigana");

const KANA_RE = /[぀-ゟ゠-ヿ]/;

// H1 "Lesson 61 – 程度・限定 — に過ぎない/にほかならない/…": a kicker line
// (第 61 课 · N2 / Lesson 61 · N2, outside the h1), the topic as the title and
// the patterns after " — " as chips. "Lesson NN – " and the " — " and "/"
// separators stay in the h1, visually hidden.
function presentLessonH1(html, lesson) {
  const num = (lesson.id.match(/^lesson(\d+)/) || [])[1];
  if (!num || !/^N[1-5]$/.test(lesson.level || "")) return html;
  const kana = num === "00";   // the kana chart is a reference page with its own sidebar row, not a lesson: no number
  return html.replace(/<h1>([\s\S]*?)<\/h1>/, (whole, content) => {
    if (!/^\s*(<span class="lang-zh">)?Lesson\s+\d+\s*[–—-]/.test(content)) return whole;
    const h1 = mapLangSpans(content, (inner) => {
      const pre = inner.match(/^Lesson\s+\d+\s*[–—-]\s*/);
      let rest = pre ? inner.slice(pre[0].length) : inner;
      const head = pre && !kana ? `<span class="visually-hidden">${pre[0]}</span>` : "";
      const sep = rest.indexOf(" — ");
      if (sep < 0 || !KANA_RE.test(plainOf(rest.slice(sep + 3)))) return `${head}<span class="h1-topic">${rest}</span>`;
      const topic = rest.slice(0, sep);
      let pats = rest.slice(sep + 3), sub = "";
      // "… — patterns — “Even If” in Japanese": the part after a second dash stays text.
      const sep2 = pats.indexOf(" — ");
      if (sep2 >= 0) { sub = `<span class="visually-hidden"> — </span><span class="h1-sub">${pats.slice(sep2 + 3)}</span>`; pats = pats.slice(0, sep2); }
      const chips = pats.split(/(\s*[/／]\s*)/).map((p, k) => (k % 2
        ? `<span class="visually-hidden">${p}</span>`
        : `<span class="h1-pat">${p}</span>`)).join("");
      return `${head}<span class="h1-topic">${topic}</span><span class="visually-hidden"> — </span><span class="h1-pats" lang="ja">${chips}</span>${sub}`;
    });
    const n = String(+num);
    const kicker = `<p class="lesson-kicker"><span class="lang-zh">${kana ? `${lesson.level} 入门` : `第 ${n} 课 · ${lesson.level}`}</span><span class="lang-en">${kana ? `${lesson.level} basics` : `Lesson ${n} · ${lesson.level}`}</span></p>`;
    return `${kicker}<h1 class="lesson-h1">${h1}</h1>`;
  });
}

// "## N. 〜pattern（gloss）": number, pattern, gloss as separate pieces.
function presentPointHeadings(html) {
  return html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (whole, attrs, content) => {
    let hit = false;
    const out = mapLangSpans(content, (inner) => {
      const nm = inner.match(/^(\d+[.．、])(\s*)/);
      if (!nm) return inner;
      hit = true;
      let body = inner.slice(nm[0].length), gloss = "";
      const gm = body.match(/(\s*)(（[^（）]*）|\([^()]*\))\s*$/);
      if (gm && gm.index > 0) { gloss = body.slice(gm.index + gm[1].length); body = body.slice(0, gm.index + gm[1].length); }
      // English side: the build's romaji follows the pattern.
      const ri = body.indexOf('<span class="romaji">');
      let pat = ri >= 0 ? body.slice(0, ri) : body, tail = ri >= 0 ? body.slice(ri) : "";
      const ws = pat.match(/\s*$/)[0];
      pat = pat.slice(0, pat.length - ws.length);
      const ja = !hasSC(plainOf(pat)) && KANA_RE.test(plainOf(pat)) ? ' lang="ja"' : "";
      return `<span class="gp-num">${nm[1]}</span>${nm[2]}<span class="gp-pat"${ja}>${pat}</span>${ws}${tail}`
        + (gloss ? `<span class="gp-gloss">${gloss}</span>` : "");
    });
    return hit ? `<h2${attrs.includes("class=") ? attrs.replace(/class="/, 'class="gp-head ') : attrs + ' class="gp-head"'}>${out}</h2>` : whole;
  });
}

// The vocabulary table folds away under a one-line summary (closed by
// default), the heading itself inside the summary so its anchor still works.
function presentVocab(html) {
  return html.replace(/<h2([^>]*\bid="[^"]*单词表[^"]*"[^>]*)>([\s\S]*?)<\/h2>\s*(<div class="table-scroll"><table class="word-table">[\s\S]*?<\/table><\/div>)/,
    (whole, attrs, content, table) => {
      const n = (table.match(/<tbody>([\s\S]*?)<\/tbody>/) || ["", ""])[1].split("<tr>").length - 1;
      if (!n) return whole;
      const count = `<span class="vocab-count"><span class="lang-zh">（${n} 个词）</span><span class="lang-en"> (${n} words)</span></span>`;
      return `<details class="vocab-fold"><summary><h2${attrs}>${content}</h2>${count}</summary>\n${table}\n</details>`;
    });
}

// A short bold pattern in a model sentence (≤ 8 characters) never breaks
// across lines.
function presentExamples(html) {
  return html.replace(/<li data-ja data-ex[^>]*>[\s\S]*?<\/li>/g, (li) =>
    li.replace(/<strong>([\s\S]*?)<\/strong>/g, (m, inner) => {
      const len = [...plainOf(inner).trim()].length;
      return len && len <= 8 ? `<strong class="nobr">${inner}</strong>` : m;
    }));
}

function presentLesson(html, lesson) {
  return presentExamples(presentVocab(presentPointHeadings(presentLessonH1(html, lesson))));
}

module.exports = { presentLesson };
