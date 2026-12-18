// The word list of a JLPT level (/n3-words/): every word usually listed for the level, plus the
// words the real tests of that level asked that no list has.
//
// There is no official list since 2010. The range is the community list (Jonathan Waller,
// tanos.co.uk, CC BY; extension/data/jlpt-tanos.csv — the same one the extension takes its levels
// from; a word with several level tags counts at the easiest). Meanings are this site's own where
// it has them — questions/words/{LV}.json (written for the practice questions), the tested-word
// lists (questions/vocab-list/{lv}.json), extension/basic.json — matched on word AND reading, so
// 市場 しじょう does not get the gloss of いちば. A word with none keeps the list's English and
// has `nozh` set: its Chinese (and an English gloss in the site's form) is still to be written
// into questions/word-list/{lv}.json, which wins over everything else.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const LEVELS = ["n5", "n4", "n3", "n2", "n1"];
const read = (...p) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), "utf-8"));
const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const KANA = /^[぀-ヿー〜]+$/, HAS_KANJI = /[㐀-鿿々]/;

function csvRows(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

// One row of the list → { w, r, alt, en }, or null for a row that is not a word (×).
// The list writes 結婚 / けっこん (する), ございます (かん), うそ / 嘘 (columns swapped),
// 足; 脚 / あし, (花を〜) 生ける, 活ける: notes in brackets go, the first form is the headword.
function clean(expr, reading, meaning) {
  const strip = (s) => s.replace(/[（(][^）)]*[）)]/g, " ").replace(/[～~]/g, "〜").replace(/\s+/g, " ").trim();
  let ws = strip(expr).split(/\s*[;；、,，]\s*/).filter(Boolean), rs = strip(reading).split(/\s*[;；、,，]\s*/).filter(Boolean);
  if (!ws.length || !rs.length) return null;
  if (KANA.test(ws[0]) && HAS_KANJI.test(rs[0])) [ws, rs] = [rs, ws];   // うそ | 嘘
  let w = ws[0], r = rs[0];
  if (!/^[぀-ヿ㐀-鿿々ー〜]+$/.test(w)) return null;
  if (/する$/.test(r) && !/する$/.test(w) && HAS_KANJI.test(w)) r = r.slice(0, -2);   // 運動 | うんどうする
  if (/する$/.test(w) && !/する$/.test(r) && HAS_KANJI.test(w) && r) w = w.slice(0, -2);
  if (w.includes("〜") !== r.includes("〜")) { w = w.replace(/〜/g, ""); r = r.replace(/〜/g, ""); }   // 我 | が〜
  if (!KANA.test(r)) return null;
  const en = meaning.replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return { w, r, alt: ws.slice(1).filter((x) => x !== w), en };
}

let cache = null;
function load() {
  if (cache) return cache;
  // our own meanings: word → [{ r, zh, en }] (a spelling can have several readings across the files)
  const own = new Map(), bank = new Set();   // bank: the words our practice questions use
  const put = (w, r, zh, en, more) => { if (!w || !(zh || en)) return; const a = own.get(w) || [], o = a.find((x) => x.r === r); if (o) { if (more && !o.ex) Object.assign(o, more); } else a.push({ r, zh: zh || "", en: en || "", ...more }); own.set(w, a); };
  for (const lv of LEVELS) for (const [w, v] of Object.entries(read("questions", "words", `${lv.toUpperCase()}.json`))) if (!v.skip) { put(w, v.r || w, v.zh, v.en); bank.add(`${w}|${hira(v.r || w)}`); }
  const fixF = path.join(ROOT, "questions", "word-list", "fix.json"), FIX = fs.existsSync(fixF) ? JSON.parse(fs.readFileSync(fixF, "utf-8")) : {};
  const fixed = (t) => { const f = FIX[`${t.w}|${t.r}`]; if (f && f.w) t.w = f.w; if (f && f.r) t.r = f.r; return t; };   // a tested word spelled or read wrongly in its list
  const tested = {};   // level → [{ w, r, n, zh, en }]
  for (const lv of LEVELS) {
    const f = path.join(ROOT, "questions", "vocab-list", `${lv}.json`);
    tested[lv] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")).items.map((it) => ({ w: it.w, r: it.r, n: it.n || 1, zh: it.mean.zh, en: it.mean.en, ja: it.mean.ja || "", ex: it.ex || null })).map(fixed) : [];
    for (const t of tested[lv]) put(t.w, t.r, t.zh, t.en, { ja: t.ja, ex: t.ex });
  }
  for (const [w, v] of Object.entries(read("extension", "basic.json"))) if (Array.isArray(v)) put(w, v[0], v[1], v[2]);
  // written for this page (questions/word-list/{lv}.json: [{ w, r, zh?, en?, ja?, ex? }]): the meanings
  // of the words that had none, and a Japanese definition (ja) + one example (ex: { ja, zh, en },
  // the word between ** **) for every word the tested-word lists do not already give them to.
  // questions/word-list/fix.json: rows of the list whose spelling or reading is wrong (落る → 落ちる).
  const written = new Map();
  for (const lv of LEVELS) {
    const f = path.join(ROOT, "questions", "word-list", `${lv}.json`);
    if (!fs.existsSync(f)) continue;
    const d = JSON.parse(fs.readFileSync(f, "utf-8"));
    for (const e of Array.isArray(d) ? d : Object.entries(d).map(([k, v]) => ({ w: k.split("|")[0], r: k.split("|")[1], ...v }))) written.set(`${e.w}|${e.r}`, { ...written.get(`${e.w}|${e.r}`), ...e });   // a word written in two levels' files: fields add up
  }
  const meaning = (w, r) => {
    const m = written.get(`${w}|${r}`), a = own.get(w) || [];
    const o = a.find((x) => hira(x.r) === hira(r)) || (KANA.test(w) && a.length === 1 && !HAS_KANJI.test(a[0].r) ? a[0] : null);
    if (!m) return o;
    const base = m.zh || m.en ? m : o || {};   // a written meaning wins whole; ja / ex are taken from whoever has them
    return { zh: base.zh || "", en: base.en || "", ja: m.ja || (o && o.ja) || "", ex: m.ex || (o && o.ex) || null };
  };
  // the list, by level
  const byLv = Object.fromEntries(LEVELS.map((l) => [l, new Map()])), listed = new Set();
  for (const [expr, reading, mean, tags] of csvRows(fs.readFileSync(path.join(ROOT, "extension", "data", "jlpt-tanos.csv"), "utf-8")).slice(1)) {
    const n = Math.max(...((tags || "").match(/JLPT_N?([1-5])/g) || []).map((x) => +x.slice(-1)));
    if (!isFinite(n)) continue;
    const c = clean(expr || "", reading || "", mean || "");
    if (!c) continue;
    Object.assign(c, FIX[`${c.w}|${c.r}`]);
    if (c.drop) continue;   // fix.json { drop: true }: not a word of its own (a duplicate, a misprint)
    const key = `${c.w}|${hira(c.r)}`, m = byLv[`n${n}`];
    if (!m.has(key)) m.set(key, { ...c, src: "list" });
    listed.add(c.w); for (const a of c.alt) listed.add(a);
  }
  // a word of an easier level is not listed again on a harder one
  const seen = new Set();
  for (const lv of LEVELS) { for (const k of [...byLv[lv].keys()]) { if (seen.has(k)) byLv[lv].delete(k); else seen.add(k); } }
  // how often each word was asked, on which level's tests. A test that wrote the word in kana
  // (あいまい) counts for the list's kanji entry (曖昧) when that is the only word read so and
  // the meaning is the same one.
  const byReading = new Map();
  for (const lv of LEVELS) for (const x of byLv[lv].values()) { const k = hira(x.r); (byReading.get(k) || byReading.set(k, []).get(k)).push(x); }
  const asked = new Map(), folded = new Set();
  for (const lv of LEVELS) for (const t of tested[lv]) {
    let k = `${t.w}|${hira(t.r)}`;
    if (KANA.test(t.w) && !seen.has(k)) {
      const c = byReading.get(hira(t.w)) || [], m = c.length === 1 && meaning(c[0].w, c[0].r);
      if (m && m.zh === t.zh) { folded.add(k); k = `${c[0].w}|${hira(c[0].r)}`; }
    }
    (asked.get(k) || asked.set(k, []).get(k)).push([lv, t.n]);
  }
  const out = {};
  for (const lv of LEVELS) {
    const rows = [...byLv[lv].values()];
    // asked on this level's tests and in no list at any level: it belongs here
    for (const t of tested[lv]) if (!listed.has(t.w) && !seen.has(`${t.w}|${hira(t.r)}`) && !folded.has(`${t.w}|${hira(t.r)}`) && !(FIX[`${t.w}|${t.r}`] || {}).drop) { seen.add(`${t.w}|${hira(t.r)}`); rows.push({ w: t.w, r: t.r, alt: [], en: "", src: "test" }); }
    for (const x of rows) {
      const m = meaning(x.w, x.r);
      x.zh = (m && m.zh) || ""; x.listEn = x.en; x.en = (m && m.en) || x.en;
      x.nozh = !x.zh; x.ownEn = !!(m && m.en);
      x.ja = (m && m.ja) || ""; x.ex = (m && m.ex) || null;
      x.asked = [];
      for (const [l, n] of asked.get(`${x.w}|${hira(x.r)}`) || []) { const o = x.asked.find((y) => y[0] === l); if (o) o[1] += n; else x.asked.push([l, n]); }
      x.n = x.asked.reduce((s, a) => s + a[1], 0);
      x.affix = x.w.includes("〜"); x.bank = bank.has(`${x.w}|${hira(x.r)}`);
    }
    const key = (x) => hira(x.r).replace(/〜/g, "");
    rows.sort((a, b) => key(a).localeCompare(key(b), "ja") || a.w.localeCompare(b.w, "ja"));
    out[lv] = rows;
  }
  return (cache = out);
}

// あ か さ た な は ま や ら わ: the row of the syllabary a reading starts in.
const GOJUON = [["あ", "あ"], ["か", "か"], ["さ", "さ"], ["た", "た"], ["な", "な"], ["は", "は"], ["ま", "ま"], ["や", "や"], ["ら", "ら"], ["わ", "わ"]];
function gojuonRow(r) {
  const c = hira(r).replace(/〜/g, "").normalize("NFD")[0] || "";   // が → か + ゛
  const small = { "ぁ": "あ", "ぃ": "い", "ぅ": "う", "ぇ": "え", "ぉ": "お", "っ": "つ", "ゃ": "や", "ゅ": "ゆ", "ょ": "よ", "ゎ": "わ" }[c] || c;
  const order = "あかさたなはまやらわ";
  let row = "あ";
  for (const h of order) if (small.localeCompare(h, "ja") >= 0) row = h;
  return row;
}

// The order to study a level in: the words its real tests asked first (most asked first), then
// the ones our practice questions use, then the rest. Inside a tier the order is a hash of the
// word, so a group of 20 is not twenty words that all start with あ.
function fnv(s) { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function studyTiers(lv) {
  const t = [[], [], []];
  for (const x of load()[lv] || []) t[x.n ? 0 : x.bank ? 1 : 2].push(x);
  const mix = (a, b) => fnv(a.w + a.r) - fnv(b.w + b.r);
  t[0].sort((a, b) => b.n - a.n || mix(a, b)); t[1].sort(mix); t[2].sort(mix);
  return t;
}

module.exports = { levelWords: (lv) => load()[lv] || [], studyTiers, gojuonRow, GOJUON, LEVELS };

if (require.main === module) {
  // node lib/word-list.js            → counts per level
  // node lib/word-list.js todo n3    → the words of a level that still have no Chinese meaning (JSON)
  // node lib/word-list.js todo-ex n3 → the words without a Japanese definition or an example (JSON)
  const [cmd, lv] = process.argv.slice(2);
  if (cmd === "todo-ex") { console.log(JSON.stringify(load()[lv].filter((x) => !x.ja || !x.ex).map((x) => ({ w: x.w, r: x.r, zh: x.zh, en: x.en })), null, 0)); }
  else if (cmd === "todo") { console.log(JSON.stringify(load()[lv].filter((x) => x.nozh).map((x) => ({ w: x.w, r: x.r, en: x.listEn })), null, 0)); }
  else for (const l of LEVELS) { const r = load()[l]; console.log(l, r.length, "words;", r.filter((x) => x.src === "test").length, "only on tests;", r.filter((x) => x.n).length, "asked on a real test;", r.filter((x) => x.nozh).length, "without a Chinese meaning;", r.filter((x) => x.affix).length, "affixes"); }
}
