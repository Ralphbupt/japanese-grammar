// Regression cases for deinflect.js + lookup.js. `node extension/test-lookup.js`
// Uses the full dictionary shards in extension/out/dict when built (build-jmdict.js), else the core.
global.window = {};
require('./src/deinflect.js'); require('./src/lookup.js');
const fs = require('fs'), path = require('path');
const core = require('./src/dict.json'), dir = path.join(__dirname, 'out', 'dict'), full = fs.existsSync(dir);
const sh = {}, LV = require('./src/lv.json');   // list levels for words outside the core, as content.js applies them
const get = (k) => { if (!full) return core[k]; const b = (k.codePointAt(0) % 256).toString(16).padStart(2, '0'); sh[b] ||= fs.existsSync(path.join(dir, b + '.json')) ? JSON.parse(fs.readFileSync(path.join(dir, b + '.json'), 'utf8')) : {}; let v = sh[b][k]; if (v === undefined) v = core[k]; if (Array.isArray(v) && !v[3] && LV.w[k]) v[3] = 'N' + LV.w[k]; return v; };
const cases = { '説明した': '説明', '勉強しています': '勉強', 'してしまった': 'する', 'いきます': '行く', '見ています': '見る', '食べました': '食べる', '行かなかった': '行く', '高くて': '高い', '言っていた': '言う', '来ました': '来る', 'できない': 'できる', '書き、': '書く', 'やっぱり': 'やっぱり', '読み': '読み', '争っている': '争う', '食べちゃった': '食べる', '寂しかった': '寂しい', '書かれた': '書く', '話しましょう': '話す', 'わかりません': '分かる' };
if (full) Object.assign(cases, { '開かれ、': '開かれる', '東京に': '東京', '新型コロナ': '新型コロナ' });
let bad = 0;
for (const [t, want] of Object.entries(cases)) { const r = window.jpnLookup(get, t); if (!r || r.key !== want) { bad++; console.log('MISS', t, r && r.key, '→ want', want); } }
console.log((full ? 'full' : 'core') + ' dictionary:', Object.keys(cases).length, 'cases,', bad, 'wrong');
process.exit(bad ? 1 : 0);
