// Meanings in other languages for the core (JLPT) words → src/m-<lang>.json { word: meaning }
// and example translations → src/ex-<lang>.json { word: translation }.
// zh-TW: OpenCC (cn → twp, Taiwan usage) from the Chinese meanings. vi / ko: translations
// written by Claude subagents into i18n/out/<lang>-<batch>-<part>.json (from i18n/in/batch*.json).
const fs = require('fs'), path = require('path');
const OpenCC = require('opencc-js');
const src = path.join(__dirname, 'src');
const dict = JSON.parse(fs.readFileSync(path.join(src, 'dict.json'), 'utf8'));
const ex = JSON.parse(fs.readFileSync(path.join(src, 'ex.json'), 'utf8'));
const tw = OpenCC.Converter({ from: 'cn', to: 'twp' });
const core = Object.entries(dict).filter(([, v]) => Array.isArray(v));
const mTW = {}, exTW = {};
for (const [k, v] of core) if (v[1]) mTW[k] = tw(v[1]);
for (const [k, v] of Object.entries(ex)) if (v[1]) exTW[k] = tw(v[1]);
fs.writeFileSync(path.join(src, 'm-zh-TW.json'), JSON.stringify(mTW));
fs.writeFileSync(path.join(src, 'ex-zh-TW.json'), JSON.stringify(exTW));
console.log('zh-TW:', Object.keys(mTW).length, 'meanings,', Object.keys(exTW).length, 'examples');
for (const lang of ['vi', 'ko']) {
  const dir = path.join(__dirname, 'i18n', 'out'), out = {};
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (f.startsWith(lang + '-') && f.endsWith('.json')) Object.assign(out, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const keep = {}; for (const [k, v] of core) if (out[k]) keep[k] = String(out[k]).trim();
  if (!Object.keys(keep).length) { console.log(lang + ': no translations yet'); continue; }
  fs.writeFileSync(path.join(src, 'm-' + lang + '.json'), JSON.stringify(keep));
  console.log(lang + ':', Object.keys(keep).length, '/', core.length, 'core words');
}
