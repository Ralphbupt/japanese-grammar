// Regression cases for deinflect.js + lookup.js. `node extension/test-lookup.js`
// Uses the full dictionary shards in extension/out/dict when built (build-jmdict.js), else the core.
global.window = {};
require('./src/deinflect.js'); require('./src/lookup.js');
const fs = require('fs'), path = require('path');
const core = require('./src/dict.json'), dir = path.join(__dirname, 'out', 'dict'), full = fs.existsSync(dir);
const sh = {}, LV = require('./src/lv.json');   // list levels for words outside the core, as content.js applies them
const get = (k) => { if (!full) return core[k]; const b = (k.codePointAt(0) % 256).toString(16).padStart(2, '0'); sh[b] ||= fs.existsSync(path.join(dir, b + '.json')) ? JSON.parse(fs.readFileSync(path.join(dir, b + '.json'), 'utf8')) : {}; let v = sh[b][k]; if (v === undefined) v = core[k]; if (Array.isArray(v) && !v[3] && LV.w[k]) v[3] = 'N' + LV.w[k]; return v; };
const cases = { '説明した': '説明', '勉強しています': '勉強', 'してしまった': 'する', 'いきます': '行く', '見ています': '見る', '食べました': '食べる', '行かなかった': '行く', '高くて': '高い', '言っていた': '言う', '来ました': '来る', 'できない': 'できる', '書き、': '書く', 'やっぱり': 'やっぱり', '読み': '読み', '争っている': '争う', '食べちゃった': '食べる', '寂しかった': '寂しい', '書かれた': '書く', '話しましょう': '話す', 'わかりません': '分かる' };
// conjugation table (the typed rules in deinflect.js)
Object.assign(cases, {
  '書きます': '書く', '書いて': '書く', '書いた': '書く', '書かない': '書く', '書けば': '書く', '書こう': '書く', '書かせる': '書く', '書かれる': '書く', '書かせられた': '書く', '書いている': '書く', '書いていました': '書く', '書いてしまった': '書く', '書きたい': '書く', '書きたくなかった': '書く', '書きながら': '書く', '書きすぎた': '書く', '書かなければ': '書く', '書かずに': '書く', '書いたら': '書く', '書いたり': '書く', '書きやすい': '書く',
  '食べます': '食べる', '食べて': '食べる', '食べた': '食べる', '食べない': '食べる', '食べれば': '食べる', '食べよう': '食べる', '食べられる': '食べる', '食べさせる': '食べる', '食べさせられた': '食べる', '食べている': '食べる', '食べてしまいました': '食べる', '食べたい': '食べる', '食べたくない': '食べる', '食べろ': '食べる', '食べたら': '食べる', '食べなかった': '食べる', '食べなきゃ': '食べる',
  '読んで': '読む', '読んだ': '読む', '読んでいる': '読む', '読んでいなかった': '読む', '泳いで': '泳ぐ', '話して': '話す', '待って': '待つ', '買った': '買う', '死んだ': '死ぬ', '遊んで': '遊ぶ', '取った': '取る', '行って': '行く', '行ったら': '行く', '行っております': '行く',
  '高かった': '高い', '高くない': '高い', '高くなかった': '高い', '高ければ': '高い', '高さ': '高い', '高そう': '高い', '高すぎる': '高い',
  '勉強します': '勉強', '勉強しない': '勉強', '勉強している': '勉強', '勉強できる': '勉強', '勉強させる': '勉強', '勉強しなきゃ': '勉強', '構成されている': '構成', '説明し、': '説明',
  'した': 'する', 'して': 'する', 'しない': 'する', 'します': 'する', 'しよう': 'する', 'きた': '来る', 'きて': '来る', 'こない': '来る', '来ない': '来る', '来て': '来る', 'いた': 'いる', 'あった': 'ある', 'あり、': 'ある', 'なって': 'なる', 'みて': '見る',
  'わからない': '分かる', 'わからぬ': '分かる', 'おどろいた': '驚く', 'うたい、': '歌う', '聞かぬ': '聞く', 'かまいません': '構いません',
  'のに': 'のに', 'ので': 'ので', 'として': 'として', 'について': 'について',
});
if (full) Object.assign(cases, { '開かれ、': '開かれる', '東京に': '東京', '新型コロナ': '新型コロナ', 'あす、': '明日', 'いのち': '命', 'それから': 'それから', 'および': '及び', 'ネギ': 'ネギ', 'タレ': 'タレ' });
let bad = 0;
for (const [t, want] of Object.entries(cases)) { const r = window.jpnLookup(get, t); if (!r || r.key !== want) { bad++; console.log('MISS', t, r && r.key, '→ want', want); } }
console.log((full ? 'full' : 'core') + ' dictionary:', Object.keys(cases).length, 'cases,', bad, 'wrong');
process.exit(bad ? 1 : 0);
