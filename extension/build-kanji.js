// Kanji for the extension's card: on / kun readings and an English keyword per character.
// Source: KANJIDIC2 (EDRDG, CC BY-SA 4.0) via scriptin/jmdict-simplified.
// Usage: node extension/build-kanji.js <kanjidic2-en.json>  →  extension/src/kanji.json
//   { 字: [on, kun, meaning] } — the school and common-use characters and those with a
//   newspaper frequency (about 3,000); at most two on, two kun readings, three meanings.
const fs = require('fs'), path = require('path');
const src = process.argv[2];
if (!src) { console.error('usage: node extension/build-kanji.js <kanjidic2-en.json>'); process.exit(1); }
const J = JSON.parse(fs.readFileSync(src, 'utf8')), out = {};
for (const c of J.characters) {
  if (!c.misc.grade && !c.misc.frequency) continue;
  const g = (c.readingMeaning && c.readingMeaning.groups) || [], rd = [].concat(...g.map((x) => x.readings)), mn = [].concat(...g.map((x) => x.meanings));
  const pick = (t) => rd.filter((r) => r.type === t).map((r) => r.value.replace(/-/g, '')).filter((v, i, a) => a.indexOf(v) === i).slice(0, 2).join('、');
  const m = mn.filter((x) => x.lang === 'en').slice(0, 3).map((x) => x.value).join(', ');
  if (!m) continue;
  out[c.literal] = [pick('ja_on'), pick('ja_kun'), m];
}
fs.writeFileSync(path.join(__dirname, 'src', 'kanji.json'), JSON.stringify(out));
console.log('kanji', Object.keys(out).length, 'KB', Math.round(fs.statSync(path.join(__dirname, 'src', 'kanji.json')).size / 1024), JSON.stringify(out['期']), JSON.stringify(out['待']));
