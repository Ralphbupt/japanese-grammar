// Full dictionary for the extension, served from jpnotes.dev (dist/ext/dict/), downloaded
// once by the extension and kept offline. Source: JMdict (EDRDG, CC BY-SA 4.0) via
// scriptin/jmdict-simplified (English). Usage: node extension/build-jmdict.js <jmdict-eng.json> [<jmnedict-all.json> [<accents.txt>]]
// Output: extension/out/dict/{00..ff}.json shards by a hash of the first character —
// key → [reading, zh, en, level, est, common, headword, name kind, other, pitch] — plus index.json
// {version, shards, words}. other ([8]): what else this spelling can be — under a kanji
// headword its other readings ([reading, meaning]; 市場 いちば → しじょう, 方 かた → ほう; a
// reading with the same meaning has ''), under a kana spelling other words that sound
// the same ([headword, meaning]; はし 橋 → 箸, 端). At most three.
// Words in the extension's own dict.json (JLPT, with Chinese) win over JMdict.
const fs = require('fs'), path = require('path');
const src = process.argv[2];
if (!src) { console.error('usage: node extension/build-jmdict.js <jmdict-eng.json>'); process.exit(1); }
const J = JSON.parse(fs.readFileSync(src, 'utf8'));
const core = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'dict.json'), 'utf8'));
const LVW = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'lv.json'), 'utf8')).w;   // list levels of words outside the core
const out = {}, rank = {}, own = {};   // own: the entry under this kana key is a word written in kana (no kanji, or usually not used)
const gloss = (w) => w.sense.slice(0, 3).map((s) => s.gloss.filter((g) => g.lang === 'eng').slice(0, 3).map((g) => g.text).join('; ')).filter(Boolean).join(' / ').slice(0, 160);
const brief = (w) => ((w.sense[0] || { gloss: [] }).gloss.filter((g) => g.lang === 'eng').slice(0, 2).map((g) => g.text).join('; ')).slice(0, 60);
const alts = {};   // kanji headword → [[reading, meaning, common], …] from every entry written so
const rare = (x, re) => (x.tags || []).some((t) => re.test(t));
const pos = (w) => { const p = (w.sense[0] || {}).partOfSpeech || []; return p.length ? '(' + p.slice(0, 2).join(', ') + ') ' : ''; };
for (const w of J.words) {
  const en = gloss(w); if (!en) continue;
  const common = w.kanji.some((k) => k.common) || w.kana.some((k) => k.common);
  const uk = w.sense.some((s) => (s.misc || []).includes('uk'));
  const r = (w.kana[0] || {}).text || '';
  const e = [r, '', pos(w) + en, '', 0, common ? 1 : 0];
  const score = common ? 2 : 1;
  const keys = w.kanji.filter((k) => !(k.tags || []).some((t) => /^(iK|oK|rK|sK)$/.test(t))).map((k) => k.text);
  // Kana spellings are headwords too when the word has no kanji, is usually written in
  // kana, or only has kanji nobody writes (それから: 其れから is a rare form).
  const kana = !keys.length || uk ? w.kana.filter((k) => !(k.tags || []).some((t) => /^(ik|ok|sk)$/.test(t))) : [];
  for (const k of keys) {
    // the readings this spelling has in this entry (明日: あした, あす, みょうにち), the first as its reading
    const rs = w.kana.filter((x) => !rare(x, /^(ik|ok|sk)$/) && (x.appliesToKanji[0] === '*' || x.appliesToKanji.includes(k)));
    const rk = (rs[0] || w.kana[0] || {}).text || '';
    (alts[k] || (alts[k] = [])).push([rk, brief(w), common ? 1 : 0]);
    rs.slice(1).forEach((x) => alts[k].push([x.text, '', x.common ? 1 : 0, rk]));
    if (core[k] !== undefined) continue;
    if (!(k in out) || score > rank[k]) { out[k] = rk === r ? e : Object.assign(e.slice(), { 0: rk }); rank[k] = score; }
  }
  // Under a kana spelling the reading is that spelling (はし, not the entry's first
  // reading) and "common" is that spelling's own flag; of two words spelled alike the one
  // with no kanji at all goes first (ます the ending, not 升).
  for (const kn of kana) {
    const k = kn.text, sc = (kn.common ? 2 : 1) + (w.kanji.length ? 0 : 0.5);
    if (core[k] !== undefined) continue;
    if (!(k in out) || sc > rank[k]) {
      out[k] = e.slice(); out[k][0] = k; out[k][5] = kn.common ? 1 : 0;
      // the JLPT lists give the word in kanji (程 N4): its usual kana spelling is the same word
      const lk = keys.find((x) => (Array.isArray(core[x]) && core[x][3] && !core[x][4]) || LVW[x]);
      if (lk) out[k][3] = Array.isArray(core[lk]) && core[lk][3] ? core[lk][3] : 'N' + LVW[lk];
      rank[k] = sc; if (!w.kanji.length || uk) own[k] = 1; else delete own[k];
    }
  }
}
// The core JLPT entries (with Chinese, levels) go in as they are.
for (const [k, v] of Object.entries(core)) out[k] = v;
// A word written in kana that the dictionary lists under kanji (あす → 明日, いのち → 命,
// おどろく → 驚く): the kana spelling gets a copy of the entry that names its headword in
// [6] — a copy, not a pointer, because a page only holds the shards of the characters it
// shows. Only for words a reader meets (common, or in a JLPT list), so that rare homophones
// don't turn every run of hiragana into "words"; among homophones the JLPT word wins, the
// easier level first, then the common one. The reading shown is the kana as written.
const lvOf = (k) => { const e = out[k]; return Array.isArray(e) && e[3] ? +e[3].slice(1) : LVW[k] || 0; };
const alias = {}, aliasS = {}, sound = {};   // sound: kana → [[headword, score], …] every word a reader meets that sounds so
for (const w of J.words) {
  if (!w.kanji.length) continue;
  const heads = w.kanji.filter((k) => !(k.tags || []).some((t) => /^(iK|oK|rK|sK)$/.test(t)));
  const kanas = w.kana.map((k) => k.text);
  for (const kn of w.kana) {
    const k = kn.text;
    if ((kn.tags || []).some((t) => /^(ik|ok|sk|rk)$/.test(t)) || core[k] !== undefined) continue;
    const head = heads.find((h) => (kn.appliesToKanji[0] === '*' || kn.appliesToKanji.includes(h.text)) && Array.isArray(out[h.text]) && kanas.includes(out[h.text][0]));
    if (!head) continue;
    const lv = lvOf(head.text), common = kn.common || head.common;
    if (!lv && !common) continue;
    const s = (lv ? 10 + lv : 0) + (kn.common ? 2 : 0) + (head.common ? 1 : 0);
    (sound[k] || (sound[k] = [])).push([head.text, s, brief(w)]);
    if (!(aliasS[k] >= s)) { aliasS[k] = s; alias[k] = head.text; }
  }
}
// A kana headword already there (a word usually written in kana) stays unless the kanji
// word is clearly the better-known one: はし is 橋 (N5) before it is 嘴 "beak". A common
// word that is written in kana always stays (から the particle, not 殻; よう, not 用).
let nAlias = 0;
for (const [k, h] of Object.entries(alias)) {
  const have = out[k];
  if (have !== undefined) { const hl = lvOf(k), hs = (hl ? 10 + hl : 0) + (have[5] ? 2 : 0) + 1.5; if ((own[k] && have[5]) || hs >= aliasS[k]) continue; }
  const e = out[h].slice(0, 6); e[0] = k;
  for (let i = 0; i < 6; i++) if (e[i] === undefined) e[i] = i < 4 ? '' : 0;
  if (!e[3] && LVW[h]) e[3] = 'N' + LVW[h];
  e[6] = h; out[k] = e; nAlias++;
}
// What else a spelling can be ([8]). Other readings of a kanji headword: those with a
// meaning of their own first (another word), the commoner first; a same-meaning reading
// is listed once. Under a kana spelling: the other words that sound the same.
const pad = (e) => { const x = e.slice(); for (let i = 0; i < 8; i++) if (x[i] === undefined || x[i] === null) x[i] = i < 4 ? '' : 0; return x; };
let nAlt = 0;
for (const k of Object.keys(alts)) {
  const e = out[k]; if (!Array.isArray(e) || e[6]) continue;
  const seen = new Set([e[0]]), list = [];
  alts[k].filter((a) => a[1]).concat(alts[k].filter((a) => !a[1] && a[3] === e[0])).sort((a, b) => (b[1] ? 2 : 0) + b[2] - (a[1] ? 2 : 0) - a[2])
    .forEach((a) => { if (a[0] && !seen.has(a[0]) && list.length < 3) { seen.add(a[0]); list.push([a[0], a[1]]); } });
  if (list.length) { out[k] = pad(e); out[k][8] = list; nAlt++; }
}
let nSound = 0;
for (const k of Object.keys(sound)) {
  const e = out[k]; if (!Array.isArray(e)) continue;
  const seen = new Set([e[6] || k]), list = [];
  sound[k].sort((a, b) => b[1] - a[1]).forEach((a) => { if (!seen.has(a[0]) && list.length < 3) { seen.add(a[0]); list.push([a[0], a[2]]); } });
  if (list.length) { out[k] = pad(e); out[k][8] = list; nSound++; }
}
console.log('other readings:', nAlt, 'kana spellings with other words:', nSound);
// Pitch accent ([9]; Kanjium's accents.txt, optional third file — build-pitch.js): after
// which mora the voice drops, "0" or "2,0". By word and reading; under a kana spelling of a
// kanji word, the headword's pattern in that reading. The core's own words are in
// src/pitch.json (they are bundled), so they carry none here.
const pitchSrc = process.argv[4];
let nPitch = 0;
if (pitchSrc) {
  const P = require('./build-pitch.js'), M = P.load(pitchSrc);
  for (const k of Object.keys(out)) {
    const e = out[k]; if (!Array.isArray(e) || core[k] !== undefined) continue;
    const p = P.find(M, e[6] || k, e[0] || k);
    if (p) { const x = pad(e); if (x[8] === undefined) x[8] = 0; x[9] = p; out[k] = x; nPitch++; }
  }
  console.log('pitch accent:', nPitch);
}
console.log('kana spellings of kanji words:', nAlias);
// Names (JMnedict, EDRDG, CC BY-SA 4.0 — optional second file): places, stations, people,
// companies. A text is full of them and the dictionary has none (新宿, 夏目漱石); the
// card shows the reading and says it is a name. JMnedict lists every reading a name can
// have and not which is usual, so a name goes in only when the reading is not in doubt:
// IPADIC (the kuromoji dictionary the site already uses) reads it as one proper noun
// with one of JMnedict's readings, or JMnedict has a single reading and the name is a
// station, a person's full name, a company, an organisation, a product or a work.
// Entry: [reading, '', romanised, '', 0, 0, 0, kind] — kind: f full name, u surname, g given
// name, s station, p place, c company / organisation, w work / product, n other; two
// letters where JMnedict has it as a person and a place and IPADIC doesn't say which.
// Never over a dictionary word (日本, 東京 stay words).
const nameSrc = process.argv[3];
let nNames = 0;
const namesDone = !nameSrc ? Promise.resolve() : new Promise((resolve, reject) => {
  const N = JSON.parse(fs.readFileSync(nameSrc, 'utf8'));
  const KIND = [['station', 's'], ['place', 'p'], ['person', 'f'], ['surname', 'u'], ['given', 'g'], ['fem', 'g'], ['masc', 'g'], ['company', 'c'], ['organization', 'c'], ['product', 'w'], ['work', 'w']];
  const SURE = /^[sfcw]$/;
  const by = {};
  for (const w of N.words) {
    const types = new Set(); let en = '';
    for (const t of w.translation) { for (const ty of t.type) types.add(ty); if (!en && t.translation[0]) en = t.translation[0].text; }
    const ks = [...new Set(KIND.filter(([ty]) => types.has(ty)).map(([, c]) => c))];
    for (const k of w.kanji) {
      const t = k.text;
      if (t.length < 2 || t.length > 10 || !/[\u3400-\u9fff]/.test(t) || /[^\u3040-\u30ff\u3400-\u9fff々ヶ]/.test(t) || out[t] !== undefined) continue;
      for (const kn of w.kana) if (kn.appliesToKanji[0] === '*' || kn.appliesToKanji.includes(t)) (by[t] ||= []).push({ r: kn.text, ks, en });
    }
  }
  const kuromoji = require(path.join(__dirname, '..', 'node_modules', 'kuromoji'));
  kuromoji.builder({ dicPath: path.join(__dirname, '..', 'node_modules', 'kuromoji', 'dict') }).build((err, tk) => {
    if (err) return reject(err);
    const hira = (x) => x.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
    const kinds = {};
    for (const [t, list] of Object.entries(by)) {
      const tok = tk.tokenize(t);
      let pick = null, ipa = '';
      if (tok.length === 1 && tok[0].pos_detail_1 === '固有名詞' && tok[0].reading) { const r = hira(tok[0].reading); pick = list.find((x) => hira(x.r) === r) || null; if (pick) ipa = tok[0].pos_detail_2 + '/' + tok[0].pos_detail_3; }
      if (!pick) { const rs = new Set(list.map((x) => x.r)); if (rs.size === 1) pick = list.find((x) => x.ks.some((c) => SURE.test(c))) || null; }
      if (!pick) continue;
      // the kind: the most telling one among this reading's entries (a station before a surname)
      const same = list.filter((x) => x.r === pick.r), has = (c) => same.some((x) => x.ks.includes(c));
      // what it names: a person (full name, surname or given name) and / or a place (station, place) — 田中 is both
      let kind = (['f', 'u', 'g'].find(has) || '') + (['s', 'p'].find(has) || '') || ['c', 'w'].find(has) || 'n';
      // where a spelling is several things, IPADIC says which it mostly is (新宿 a place, 田中 a surname)
      if (/^地域/.test(ipa)) kind = has('s') && !has('p') ? 's' : 'p';
      else if (/^人名\/姓/.test(ipa)) kind = 'u'; else if (/^人名\/名/.test(ipa)) kind = 'g'; else if (/^組織/.test(ipa)) kind = 'c';
      out[t] = [pick.r, '', pick.en, '', 0, 0, 0, kind]; nNames++; kinds[kind] = (kinds[kind] || 0) + 1;
    }
    console.log('names:', nNames, JSON.stringify(kinds));
    resolve();
  });
});
namesDone.then(() => {
const H = (ch) => { let h = 0; for (const c of ch) h = (h * 31 + c.codePointAt(0)) >>> 0; return (h % 256).toString(16).padStart(2, '0'); };
const shards = {};
for (const [k, v] of Object.entries(out)) { const b = H([...k][0]); (shards[b] ||= {})[k] = v; }
const dir = path.join(__dirname, 'out', 'dict');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
let bytes = 0;
for (const [b, d] of Object.entries(shards)) { const s = JSON.stringify(d); bytes += s.length; fs.writeFileSync(path.join(dir, b + '.json'), s); }
const version = J.dictDate + '-' + require('crypto').createHash('md5').update(JSON.stringify(out)).digest('hex').slice(0, 6);
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ version, shards: Object.keys(shards).sort(), words: Object.keys(out).length - nNames, names: nNames, source: 'JMdict' + (nNames ? ' + JMnedict' : '') + ' (EDRDG, CC BY-SA 4.0) ' + J.dictDate + (nPitch ? ' + Kanjium pitch accents (CC BY-SA 4.0)' : '') + ' + jpnotes JLPT core' }));
console.log('entries', Object.keys(out).length, 'shards', Object.keys(shards).length, 'raw MB', (bytes / 1e6).toFixed(1), 'version', version);
}).catch((e) => { console.error(e); process.exit(1); });
