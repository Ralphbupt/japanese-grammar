// Full dictionary for the extension, served from jpnotes.dev (dist/ext/dict/), downloaded
// once by the extension and kept offline. Source: JMdict (EDRDG, CC BY-SA 4.0) via
// scriptin/jmdict-simplified (English). Usage: node extension/build-jmdict.js <jmdict-eng.json>
// Output: extension/out/dict/{00..ff}.json shards by a hash of the first character —
// key → [reading, zh, en, level, est, common] — plus index.json {version, shards, words}.
// Words in the extension's own dict.json (JLPT, with Chinese) win over JMdict.
const fs = require('fs'), path = require('path');
const src = process.argv[2];
if (!src) { console.error('usage: node extension/build-jmdict.js <jmdict-eng.json>'); process.exit(1); }
const J = JSON.parse(fs.readFileSync(src, 'utf8'));
const core = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'dict.json'), 'utf8'));
const out = {}, rank = {};
const gloss = (w) => w.sense.slice(0, 3).map((s) => s.gloss.filter((g) => g.lang === 'eng').slice(0, 3).map((g) => g.text).join('; ')).filter(Boolean).join(' / ').slice(0, 160);
const pos = (w) => { const p = (w.sense[0] || {}).partOfSpeech || []; return p.length ? '(' + p.slice(0, 2).join(', ') + ') ' : ''; };
for (const w of J.words) {
  const en = gloss(w); if (!en) continue;
  const common = w.kanji.some((k) => k.common) || w.kana.some((k) => k.common);
  const uk = w.sense.some((s) => (s.misc || []).includes('uk'));
  const r = (w.kana[0] || {}).text || '';
  const e = [r, '', pos(w) + en, '', 0, common ? 1 : 0];
  const score = common ? 2 : 1;
  const keys = w.kanji.filter((k) => !(k.tags || []).some((t) => /^(iK|oK|rK|sK)$/.test(t))).map((k) => k.text);
  if (!w.kanji.length || uk) for (const k of w.kana) keys.push(k.text);
  for (const k of keys) {
    if (core[k] !== undefined) continue;
    if (!(k in out) || score > rank[k]) { out[k] = k === r || !w.kanji.length ? e : e; rank[k] = score; }
  }
}
// The core JLPT entries (with Chinese, levels) go in as they are.
for (const [k, v] of Object.entries(core)) out[k] = v;
const H = (ch) => { let h = 0; for (const c of ch) h = (h * 31 + c.codePointAt(0)) >>> 0; return (h % 256).toString(16).padStart(2, '0'); };
const shards = {};
for (const [k, v] of Object.entries(out)) { const b = H([...k][0]); (shards[b] ||= {})[k] = v; }
const dir = path.join(__dirname, 'out', 'dict');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
let bytes = 0;
for (const [b, d] of Object.entries(shards)) { const s = JSON.stringify(d); bytes += s.length; fs.writeFileSync(path.join(dir, b + '.json'), s); }
const version = J.dictDate + '-' + require('crypto').createHash('md5').update(JSON.stringify(out)).digest('hex').slice(0, 6);
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ version, shards: Object.keys(shards).sort(), words: Object.keys(out).length, source: 'JMdict (EDRDG, CC BY-SA 4.0) ' + J.dictDate + ' + jpnotes JLPT core' }));
console.log('entries', Object.keys(out).length, 'shards', Object.keys(shards).length, 'raw MB', (bytes / 1e6).toFixed(1), 'version', version);
