// Checks for src/hint.js (which words get a hint). `node extension/test-hint.js`
global.window = {};
require('./src/hint.js');
const H = window.jpnHint, dict = require('./src/dict.json');
let bad = 0, n = 0;
function ok(c, name, extra) { n++; if (!c) { bad++; console.log('✗', name, extra === undefined ? '' : JSON.stringify(extra)); } }
const E = (lv, common) => ['よみ', '', '', lv || '', 0, common ? 1 : 0];
const today = 20000;
const sc = (key, e, ctx) => H.score(key, e, Object.assign({ me: 'N3', today }, ctx));

// 1. harder levels score higher; the reader's own level is "probably unknown", one below is not
const byLv = ['N5', 'N4', 'N3', 'N2', 'N1'].map((l) => sc('漢字', E(l)));
ok(byLv.every((v, i) => i === 0 || v > byLv[i - 1]), 'order by level', byLv);
ok(byLv[2] >= H.UNK && byLv[1] < H.UNK, 'own level unknown, one below known', byLv);
ok(sc('漢字', E('')) > byLv[4] - 1e-3 && sc('漢字', E('', 1)) < byLv[4], 'no level, no kanji map: rare ≥ N1, common below N1');
// a word with no level is as hard as its hardest kanji (one step harder when not common)
const kl = require('./src/lv.json').k, R = (k, common) => H.rank(k, E('', common), kl);
ok(R('朝ごはん', 1) === 1 && R('朝ごはん') === 2, '朝ごはん: an N5 kanji → N5 (common) / N4', [R('朝ごはん', 1), R('朝ごはん')]);
ok(R('閣議', 1) >= 5 && R('人々', 1) === 1 && H.rank('誕生', E('N3'), kl) === 3, '閣議 hard, 々 ignored, a levelled word keeps its level', [R('閣議', 1), R('人々', 1)]);
ok(H.rank('寺', ['てら', '', '', 'N1', 1], kl) < 5 && H.rank('寺', ['てら', '', '', 'N1', 0], kl) === 5, 'an estimated level is pulled towards the kanji’s, a listed one is not', H.rank('寺', ['てら', '', '', 'N1', 1], kl));
ok(sc('朝ごはん', E('', 1), { kl }) < H.UNK && sc('閣議決定', E(''), { kl }) > 0.85, 'scores follow: 朝ごはん known to an N3 reader, 閣議決定 not');
ok(sc('漢字', E('N3'), { me: 'N1' }) < H.UNK && sc('漢字', E('N3'), { me: 'N5' }) > 0.85, 'the same word for an N1 and an N5 reader');
ok(sc('かな', E('N3')) < sc('漢字', E('N3')), 'a kana word is easier than a kanji word of its level');
// 2. what the reader did
ok(sc('漢字', E('N5'), { known: { 漢字: 1 } }) === 0 && sc('漢字', E('N1'), { site: { 漢字: 2 } }) === 0, 'known / mastered on the site: never');
ok(sc('漢字', E('N5'), { saved: { 漢字: { t: 5 } } }) > 0.9 && sc('漢字', E('N5'), { site: { 漢字: 1 } }) > 0.9, 'saved / in the site list: being learned');
ok(sc('漢字', E('N5'), { saved: { 漢字: { t: -5 } } }) < 0.1, 'a removed word is no signal');
const look = (age) => sc('漢字', E('N5'), { mem: { 漢字: [1, today - age, 0, today - age] } });
ok(look(1) > 0.85 && look(60) > 0.7 && look(60) < look(1) && look(300) < look(60) && look(300) >= H.UNK, 'a lookup: strong, weaker with age', [look(1), look(60), look(300)]);
const seen = (d, lv) => sc('漢字', E(lv), { mem: { 漢字: [0, 0, d, today] } });
ok(seen(2, 'N3') >= H.UNK && seen(6, 'N3') < H.UNK, 'own-level word fades after some days seen and never looked up', [seen(2, 'N3'), seen(6, 'N3')]);
ok(seen(200, 'N2') >= H.UNK && seen(200, 'N1') >= H.UNK, 'harder words never fade below the line', [seen(200, 'N2'), seen(200, 'N1')]);
ok(sc('漢字', E('N3'), { mem: { 漢字: [1, today, 0, today] } }) > seen(6, 'N3'), 'a lookup ends the fade');
ok(sc('甲', E('N3')) !== sc('乙', E('N3')) && sc('甲', E('N3')) === sc('甲', E('N3')), 'equal words: a stable order');

// 3. where the line falls
const words = [{ s: 0.9, n: 10 }, { s: 0.8, n: 10 }, { s: 0.5, n: 30 }, { s: 0.2, n: 50 }, { s: 0, n: 100 }];
let r = H.cut(words, { pct: 5 });
ok(r.cut === 0.9 && r.marked === 10 && r.total === 200, 'pct 5 of 200 → the hardest word only', r);
r = H.cut(words, { pct: 16 }); ok(r.marked === 20 && r.cut === 0.8, 'pct 16 of 200 = 32 → 20, not 50 (nearest)', r);
r = H.cut(words, { pct: 20 }); ok(r.marked === 50 && r.cut === 0.5, 'pct 20 of 200 = 40 → 50, not 20 (nearest)', r);
r = H.cut(words, { pct: 0 }); ok(r.cut === Infinity && r.marked === 0, 'pct 0 → nothing', r);
r = H.cut(words, { pct: 100 }); ok(r.cut === 0.2 && r.marked === 100, 'pct 100 → everything but the known words', r);
r = H.cut(words, { pct: 5, total: 400 }); ok(r.marked === 20 && r.cut === 0.8, 'the share is of all the page’s words', r);
r = H.cut(words, { auto: true }); ok(r.cut === 0.5 && r.marked === 50 && !r.hard && r.unk === 50, 'auto: every probably-unknown word', r);
r = H.cut(words, { auto: true, cap: 5 }); ok(r.cut === 0.9 && r.marked === 10 && r.hard, 'auto: capped → hard', r);
r = H.cut([{ s: 0.2, n: 50 }], { auto: true }); ok(r.cut === Infinity && r.marked === 0 && !r.hard, 'auto on an easy page: nothing', r);

// 4. on the real dictionary: an N3 reader's unknown words are N3 and up
const keys = Object.keys(dict).filter((k) => Array.isArray(dict[k]));
const unk = keys.filter((k) => H.score(k, dict[k], { me: 'N3', today }) >= H.UNK);
const low = unk.filter((k) => /N[45]/.test(dict[k][3]));
ok(unk.length > 3000 && low.length === 0, 'dictionary: N3 reader → no N4 / N5 word above the line', [unk.length, low.slice(0, 5)]);

console.log(n + ' checks, ' + bad + ' wrong');
process.exit(bad ? 1 : 0);
