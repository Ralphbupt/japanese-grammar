// Pitch accent for the extension's card: after which mora the voice drops (0 = it doesn't).
// Source: Kanjium's accents.txt (mifunetoshiro/kanjium, data/source_files/raw — pitch
// notation by Uros O., CC BY-SA 4.0): word <tab> reading <tab> accent, the accent a list
// ("0", "2,0", "(副)0,(名)3"); the reading is empty for a word written in kana.
// Usage: node extension/build-pitch.js <accents.txt>  →  extension/src/pitch.json
//   { word: "0" | "2,0" } for the bundled core (dict.json), by word and its reading there.
// build-jmdict.js uses load() for the rest of the dictionary (entry [9]).
const fs = require('fs'), path = require('path');
const hira = (x) => x.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
// → Map "word\treading" (reading in hiragana; "" for kana words) → "2,0": at most three
// patterns, the first the usual one.
function load(file) {
  const M = new Map();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const [w, r, a] = line.replace(/\r$/, '').split('\t');
    if (!w || a === undefined) continue;
    const ns = (a.replace(/\([^)]*\)/g, '').match(/\d+/g) || []).filter((v, i, x) => x.indexOf(v) === i).slice(0, 3);
    if (ns.length) M.set(w + '\t' + hira(r || ''), ns.join(','));
  }
  return M;
}
// The pattern of a word read so; a kana word is listed with no reading, in either script.
function find(M, word, reading) {
  const r = hira(reading || '');
  return M.get(word + '\t' + (r === hira(word) ? '' : r)) || M.get(word + '\t' + r) || (r === hira(word) ? M.get(hira(word) + '\t') : undefined) || '';
}
module.exports = { load, find };
if (require.main === module) {
  const src = process.argv[2];
  if (!src) { console.error('usage: node extension/build-pitch.js <accents.txt>'); process.exit(1); }
  const M = load(src), core = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'dict.json'), 'utf8')), out = {};
  let n = 0, all = 0;
  for (const [k, e] of Object.entries(core)) {
    if (!Array.isArray(e)) continue;
    all++;
    const p = find(M, k, e[0] || k);
    if (p) { out[k] = p; n++; }
  }
  const f = path.join(__dirname, 'src', 'pitch.json');
  fs.writeFileSync(f, JSON.stringify(out));
  console.log('pitch: core words', n, 'of', all, 'KB', Math.round(fs.statSync(f).size / 1024), out['食べる'], out['橋'], out['箸'], out['学校'], out['コーヒー']);
}
