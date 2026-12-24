const fs = require("fs");
const path = require("path");
const { ROOT } = require("../config");

// h2/h3 titles of practice/answer sections: their items get no audio.
// Real-test sittings per lesson grammar point, from our own count of the past
// papers (questions/exam-grammar/{n1,n2,n3}.json, rows with lesson { id, no },
// `also` and years). Keyed "lessonNN#K" → { N2: Set(years), N3: … }: one point
// can be tested at several levels (〜うちに at N3 and N2); several rows on one
// point (〜ばかりか, 〜ばかりでなく) give the union of their sittings.
const EXAM_SEEN = (() => {
  const dir = path.join(ROOT, "questions", "exam-grammar"), out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => /^n\d\.json$/.test(f)).sort()) {
    const lv = f.slice(0, 2).toUpperCase();
    for (const r of JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"))) {
      if (!r.lesson) continue;
      for (const k of [`${r.lesson.id}#${r.lesson.no}`, ...(r.also || [])]) {
        const e = (out[k] = out[k] || {});
        e[lv] = e[lv] || new Set();
        r.years.forEach((y) => e[lv].add(y));
      }
    }
  }
  return out;
})();
// Sittings we have per level; under 30 the set is partial (N4 / N5) and the
// tags say "of the N tests we have".
const EXAM_TOTAL = (() => {
  const dir = path.join(ROOT, "questions", "exam-grammar"), out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((f) => /^n\d\.json$/.test(f)))
    out[f.slice(0, 2).toUpperCase()] = new Set(JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")).flatMap((r) => r.years)).size;
  return out;
})();
const examOf = (lv, en) => (EXAM_TOTAL[lv] < 30 ? (en ? ` (of the ${EXAM_TOTAL[lv]} tests we have)` : `（收录的 ${EXAM_TOTAL[lv]} 场里）`) : "");
// The levels a point was tested at, the reader's own level first, then the
// higher ones (N3 → N2 → N1), then lower: [{ lv, years (sorted) }].
const EXAM_ORDER = ["N5", "N4", "N3", "N2", "N1"];
function examLevels(seen, own) {
  if (!seen) return [];
  const o = EXAM_ORDER.indexOf(own), rank = (lv) => { const i = EXAM_ORDER.indexOf(lv); return i === o ? -1 : i > o ? i : 10 + (o - i); };
  return Object.keys(seen).sort((a, b) => rank(a) - rank(b)).map((lv) => ({ lv, years: [...seen[lv]].sort() }));
}
// Grammar-audio items carry lesson + term, not the point number: find the
// numbered heading of that lesson whose zh pattern is the term (or starts
// with it, "〜からすると／〜からすれば"), then take its EXAM_SEEN entry.
let LESSON_POINTS = null;
function examSeenFor(lesson, term) {
  if (!LESSON_POINTS) {
    LESSON_POINTS = {};
    for (const lv of ["N5", "N4", "N3", "N2", "N1"]) {
      const dir = path.join(ROOT, "grammar", lv);
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) {
        const id = (f.match(/^(lesson\d+)/) || [])[1];
        if (!id) continue;
        LESSON_POINTS[id] = [...fs.readFileSync(path.join(dir, f), "utf-8").matchAll(/^## (\d+)\. (.+?)(?:\|\||$)/gm)]
          .map((m) => ({ no: m[1], term: m[2].split(/[（(]/)[0].trim() }));
      }
    }
  }
  const t = (term || "").trim(), pts = LESSON_POINTS[lesson] || [];
  const p = pts.find((x) => x.term === t) || pts.find((x) => x.term.split(/\s*[／\/]\s*/).includes(t));
  return p ? EXAM_SEEN[`${lesson}#${p.no}`] || null : null;
}
function gaExam(items, level) {
  for (const it of items) {
    const s = examSeenFor(it.lesson, it.term) || (it.key ? examSeenFor(it.lesson, it.key.slice(it.key.indexOf(":") + 1)) : null);
    const lvs = examLevels(s, level), top = lvs[0];
    it.exam = top ? top.years : [];
    if (top) { it.examLv = top.lv; it.examAll = lvs; }
  }
  return items;
}

module.exports = { EXAM_SEEN, examOf, examLevels, EXAM_TOTAL, gaExam };
