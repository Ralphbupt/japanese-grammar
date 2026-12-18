// The characters Chinese writes and Japanese does not → src/zh.js (window.jpnZh, a RegExp). content.js
// uses it to tell a Chinese clause from a Japanese one where nothing else says so (no kana in the
// clause, no lang attribute):  node extension/build-zh.js
//   • simplified forms (a character OpenCC's cn → t table changes) that no Japanese word here is
//     written with — not a kanji of KANJIDIC's 3,100 (src/kanji.json), of the bundled dictionary
//     (src/dict.json) or of the level lists (src/lv.json): 国 学 会 体 万 与 stay Japanese;
//   • traditional forms (what those characters turn into) that are in no headword of the full
//     dictionary either, names included (extension/out/dict, built by build-jmdict.js): 說 沒 點 讀 寫
//     兩 … — old forms Japanese print no longer uses; 國 學 會 濱 邊 stay Japanese (names, old books);
//   • a short hand list of characters only Chinese uses in either script (你 們 嗎 很 …).
const fs = require('fs'), path = require('path');
const OpenCC = require('opencc-js');
const S = (f) => path.join(__dirname, 'src', f), FULL = path.join(__dirname, 'out', 'dict');
const HAN = /[㐀-鿿]/;
const ja = new Set();
const add = (s) => { for (const ch of String(s)) if (HAN.test(ch)) ja.add(ch); };
add(Object.keys(require(S('kanji.json'))).join(''));
add(Object.keys(require(S('dict.json'))).join(''));
const lv = require(S('lv.json'));
Object.keys(lv).forEach((k) => add(Object.keys(lv[k] || {}).join('')));
const toT = OpenCC.Converter({ from: 'cn', to: 't' });
const out = new Set(), trad = new Set();
for (let c = 0x4e00; c <= 0x9fff; c++) {
  const ch = String.fromCharCode(c), t = toT(ch);
  if (t === ch) continue;
  if (!ja.has(ch)) out.add(ch);
  for (const x of t) if (HAN.test(x) && !ja.has(x)) trad.add(x);
}
// Simplified forms that words of the full dictionary (JMdict) are written with as well (葱, 蝉, 吃音,
// 弯曲 …; counted 2026-12-19): they stay Japanese. Kept in the Chinese set although the dictionary
// has a few rare spellings with them: 么 麼 于 坏 挂 冲 游 烟.
const ALSO_JA = '葱蝉痒虱躯吃疱麸碍莱尸涛苧凭涌侭咤弯筝禀笋瓮抛弑蘖眦迹屡虬蝎昵仆咏粤';
for (const ch of ALSO_JA) out.delete(ch);
const nSimp = out.size;
if (fs.existsSync(FULL)) {
  const seen = new Set();
  for (const f of fs.readdirSync(FULL)) {
    if (!/^[0-9a-f]{2}\.json$/.test(f)) continue;
    for (const k of Object.keys(JSON.parse(fs.readFileSync(path.join(FULL, f), 'utf8')))) for (const ch of k) seen.add(ch);
  }
  for (const ch of trad) if (!seen.has(ch)) out.add(ch);
} else console.log('!! extension/out/dict is missing: the traditional forms are left out. Do not commit this src/zh.js.');
const HAND = '你您妳她它們哪嗎呢吧啊哦嘛呀嗯啦喔咧麼沒很份';
for (const ch of HAND) if (!ja.has(ch)) out.add(ch); else console.log('hand-list character is also Japanese here, left out:', ch);
const list = [...out].sort().join('');
fs.writeFileSync(S('zh.js'), '// Characters Chinese writes and Japanese does not. Written by extension/build-zh.js: do not edit.\nwindow.jpnZh = /[' + list + ']/;\n');
console.log(out.size + ' characters (' + nSimp + ' simplified forms), ' + fs.statSync(S('zh.js')).size + ' bytes; Japanese kanji known: ' + ja.size);
