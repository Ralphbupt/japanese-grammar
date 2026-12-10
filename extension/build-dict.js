// Builds extension/src/dict.json from the site's word lists (dist/quiz/{lv}-words.{zh,en}.json,
// written by build-words.js via build-quiz.js — run `npm run build` first).
// Entry: word → [reading, zh, en, level]; a kana spelling that is an alias of a kanji
// entry → the kanji word (string). A word in several levels keeps the lowest (N5 first).
const fs = require('fs'), path = require('path');
const Q = path.join(__dirname, '..', 'dist', 'quiz');
const out = {};
for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
  const zh = JSON.parse(fs.readFileSync(path.join(Q, `${lv}-words.zh.json`), 'utf8'));
  const en = JSON.parse(fs.readFileSync(path.join(Q, `${lv}-words.en.json`), 'utf8'));
  for (const [k, v] of Object.entries(zh)) {
    if (k in out) continue;
    if (typeof v === 'string') { out[k] = v; continue; }
    const e = en[k];
    const zhM = (v[1] || {}).zh || '', enM = (Array.isArray(e) && e[1] && e[1].en) || '';
    if (!zhM && !enM) continue;   // a word the site has no meaning for yet: leave it to the full dictionary
    out[k] = [v[0], zhM, enM, lv.toUpperCase()];
  }
}
// Levels from the community JLPT list (Jonathan Waller, tanos.co.uk, CC BY; via
// elzup/jlpt-word-list): a word our banks first meet at N1 may be N3 there (政府).
// The easiest tag wins when a word has several; words not in it keep our level.
// Tags are JLPT_1 … JLPT_5, but the N4 rows carry only JLPT_N4.
function csvRows(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const tanos = {}, tanosR = {};
for (const [w, r, , tags] of csvRows(fs.readFileSync(path.join(__dirname, 'data', 'jlpt-tanos.csv'), 'utf8')).slice(1)) {
  const lv = Math.max(...((tags || '').match(/JLPT_N?([1-5])/g) || []).map((x) => +x.slice(-1)));
  if (!isFinite(lv)) continue;
  for (const k of [w, ...String(w).split(/[;、,]/)]) { const kk = k.trim(); if (kk && !(tanos[kk] >= lv)) tanos[kk] = lv; }
  if (r && !(tanosR[r] >= lv)) tanosR[r] = lv;
}
let fixed = 0, kept = 0;
for (const [k, v] of Object.entries(out)) {
  if (!Array.isArray(v)) continue;
  const lv = tanos[k] || (/^[\u3040-\u30ff]+$/.test(k) ? tanosR[k] : 0);
  if (lv) { const L = 'N' + lv; if (v[3] !== L) fixed++; v[3] = L; } else { v[4] = 1; kept++; }   // [4] = 1: our estimate, shown as 约 N2
}
console.log('levels: community list for', Object.values(out).filter(Array.isArray).length - kept, 'words (' + fixed + ' changed),', kept, 'keep our estimate');
// lv.json, for words outside the core (the full dictionary has no levels of its own):
// w: the community list's other words → level number (5 = N5); k: each kanji → the
// easiest level of a list word written with it, from which hint.js guesses how hard a
// word with no level is (朝ごはん: 朝 is N5 → easy; 閣議: 閣 is in no list → hard).
const lvW = {}, lvK = {};
for (const [k, lv] of Object.entries(tanos)) {
  if (!Array.isArray(out[k]) && typeof out[k] !== 'string') lvW[k] = lv;
  for (const ch of k) if (/[\u3400-\u9fff\uf900-\ufaff]/.test(ch) && !(lvK[ch] >= lv)) lvK[ch] = lv;
}
fs.writeFileSync(path.join(__dirname, 'src', 'lv.json'), JSON.stringify({ w: lvW, k: lvK }));
console.log('lv.json:', Object.keys(lvW).length, 'list words outside the core,', Object.keys(lvK).length, 'kanji');
// Very common words the site leaves out of its lists (extension/basic.json) — they win.
const basic = JSON.parse(fs.readFileSync(path.join(__dirname, 'basic.json'), 'utf8'));
for (const [k, v] of Object.entries(basic)) if (k !== '_note') out[k] = v;
// Aliases must point at an entry.
for (const [k, v] of Object.entries(out)) if (typeof v === 'string' && !Array.isArray(out[v])) delete out[k];
// Practice questions that use each word (question `wd`, build-words.js): the lowest
// level that has one, its first question and how many there are on that level →
// the card links to /{lv}-practice/#q=<id>. Written to qidx.json: word → [lv, id, n].
const qidx = {};
for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
  const qs = JSON.parse(fs.readFileSync(path.join(Q, `${lv}.zh.json`), 'utf8')).questions || [];
  const seen = {};
  for (const q of qs) for (const w of q.wd || []) {
    const k = typeof w === 'string' ? w : w[0];
    if (qidx[k] && qidx[k][0] !== lv) continue;
    if (!qidx[k]) qidx[k] = [lv, q.id, 0];
    if (!seen[k + q.id]) { seen[k + q.id] = 1; qidx[k][2]++; }
  }
}
// Example sentences from the vocabulary lists (questions/vocab-list/src): word → [ja, zh, en].
const ex = {};
for (const lv of ['n5', 'n4', 'n3', 'n2', 'n1']) {
  const f = path.join(__dirname, '..', 'questions', 'vocab-list', 'src', `${lv}.json`);
  if (!fs.existsSync(f)) continue;
  for (const x of JSON.parse(fs.readFileSync(f, 'utf8'))) if (!x.skip && x.ex && !ex[x.w]) ex[x.w] = [x.ex.ja.replace(/\*\*/g, ''), x.ex.zh || '', x.ex.en || ''];
}
fs.writeFileSync(path.join(__dirname, 'src', 'qidx.json'), JSON.stringify(qidx));
fs.writeFileSync(path.join(__dirname, 'src', 'ex.json'), JSON.stringify(ex));
console.log('qidx.json:', Object.keys(qidx).length, 'words; ex.json:', Object.keys(ex).length, 'examples,', Math.round(fs.statSync(path.join(__dirname, 'src', 'ex.json')).size / 1024), 'KB');
fs.writeFileSync(path.join(__dirname, 'src', 'dict.json'), JSON.stringify(out));
console.log('dict.json:', Object.keys(out).length, 'entries,', Math.round(fs.statSync(path.join(__dirname, 'src', 'dict.json')).size / 1024), 'KB');
