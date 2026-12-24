const fs = require("fs");
const path = require("path");
const { ROOT, SITE_PATH } = require("../config");
const { WORD_STATE_JS } = require("../frame/scripts");

const ORIG = (k, code) => { const o = require("../../build-words.js").origin(k); return o ? [o[code]] : []; };
const LESSON_WORDS = (() => {
  const lib = require("../../build-words.js"), crypto = require("crypto"), todo = {};
  const WT_HASH = crypto.createHash("md5").update(WORD_STATE_JS + fs.readFileSync(path.join(ROOT, "site", "word-tip.js"), "utf-8")).digest("hex").slice(0, 8);
  const vocab = (md) => {
    const sec = (md.split(/^## 本课单词表.*$/m)[1] || "").split(/^## /m)[0], out = {};
    for (const line of sec.split("\n")) {
      const c = line.split("|").map((x) => x.trim());
      if (c.length < 5 || !c[1] || /^-+$/.test(c[1]) || c[1] === "单词") continue;
      const w = c[1].replace(/[*`]/g, ""), [zhRaw, enRaw = ""] = c[3].split("//");
      if (!/[぀-ヿ一-鿿]/.test(w)) continue;
      out[w] = { r: c[2].replace(/[*`]/g, ""), zh: zhRaw.split(/（|——/)[0].trim(), en: enRaw.replace(/^\s*\([^)]*\)\s*/, "").split(/\s+—\s+/)[0].trim() };
    }
    return out;
  };
  const page = (id, level, md, html) => {
    const extra = vocab(md), key = `page:${id}`;
    // the table's word cell (no furigana there): a word button
    html = html.replace(/(<table class="word-table">[\s\S]*?<\/table>)/, (t) => t.replace(/<tr>\n<td>([^<]+)<\/td>/g, (m, w) =>
      extra[w.trim()] ? `<tr>\n<td><span class="q-w" data-k="${w.trim()}" role="button" tabindex="0">${w}</span></td>` : m));
    const d = lib.dictionary(key), seen = lib.SEEN[key] || new Map(), src = {};
    for (const code of ["zh", "en"]) {
      const out = {};
      for (const [k, v] of Object.entries(d)) out[k] = typeof v === "string" ? v : extra[k] ? [extra[k].r, extra[k][code]].concat(ORIG(k, code)) : v[1] ? [v[0], v[1][code]].concat(v[2] ? [v[2][code]] : []) : [v[0]];
      for (const [k, x] of Object.entries(extra)) if (!out[k] || typeof out[k] === "string") out[k] = [x.r, x[code]].concat(ORIG(k, code));
      const file = `w-${id}.${code}.json`, body = JSON.stringify(out);
      fs.mkdirSync(path.join(ROOT, "dist", "quiz"), { recursive: true });
      fs.writeFileSync(path.join(ROOT, "dist", "quiz", file), body);
      src[code] = `${SITE_PATH}quiz/${file}?v=${crypto.createHash("md5").update(body).digest("hex").slice(0, 8)}`;
    }
    for (const [k, v] of Object.entries(d)) if (typeof v !== "string" && !v[1] && !extra[k]) {
      (todo[level] = todo[level] || {})[k] = todo[level][k] || { w: k, r: v[0], lesson: id, ctx: (seen.get(k) || {}).ctx || "" };
    }
    fs.writeFileSync(path.join(ROOT, "dist", ".lesson-words-todo.json"), JSON.stringify(Object.fromEntries(Object.entries(todo).map(([lv, m]) => [lv, Object.values(m)])), null, 1));
    return html + `\n<div id="wt" hidden data-src-zh="${src.zh}" data-src-en="${src.en}" data-lv="${level}" data-via="lesson"></div><script src="${SITE_PATH}word-tip.js?v=${WT_HASH}" defer></script>`;
  };
  return { lib, page };
})();

// Practice question id → grammar point, filled while the levels' banks are
// written, saved as quiz/qrefs.json for /my-grammar/.
const QREFS = {};

// Checklist items → lesson points (questions/grammar-list-map.json:
// { N5_grammar_list: { "<item zh text>": "lessonNN#K" } }).
const GL_MAP = (() => {
  const f = path.join(ROOT, "questions", "grammar-list-map.json");
  const raw = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")) : {}, out = {};
  for (const [page, m] of Object.entries(raw)) out[page] = Object.fromEntries(Object.entries(m).map(([k, v]) => [k.replace(/\s+/g, " ").trim(), v]));
  return out;
})();
// The id build.js gives a lesson h2 (zh side, marked-escaped, spaces → _,
// [<>"'&] dropped), for links to "lessonNN#K".
let POINT_SLUGS = null;
function pointSlug(ref) {
  if (!POINT_SLUGS) {
    POINT_SLUGS = {};
    for (const lv of ["N5", "N4", "N3", "N2", "N1"]) {
      const dir = path.join(ROOT, "grammar", lv);
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) {
        const id = (f.match(/^(lesson\d+)/) || [])[1];
        if (!id) continue;
        for (const m of fs.readFileSync(path.join(dir, f), "utf-8").matchAll(/^## (\d+)\. (.+?)(?:\|\||$)/gm)) {
          const zh = `${m[1]}. ${m[2]}`.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
          POINT_SLUGS[`${id}#${m[1]}`] = zh.replace(/[\s　]+/g, "_").replace(/[<>"'&]/g, "");
        }
      }
    }
  }
  return POINT_SLUGS[ref] || "";
}

module.exports = { LESSON_WORDS, GL_MAP, pointSlug, ORIG, QREFS };
