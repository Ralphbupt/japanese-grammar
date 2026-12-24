const fs = require("fs");
const path = require("path");
const { ROOT, AUDIO_BASE } = require("../config");
const { WORD_STATE_JS } = require("../frame/scripts");

// Tap-a-word on the audio pages' example sentences (site/word-tip.js, the
// practice pages' 生词本 card): each example gets its [surface, lemma] pairs
// (`wsp`, build-words.js), and the page a small dictionary per language
// (lemma → [reading, meaning] or → "部屋" alias), fetched on the first tap.
// `extra` = { lemma: { r, zh, en } } that win (a vocabulary list's own words).
const WORDS_LIB = require("../../build-words.js");
const WT_JS = WORD_STATE_JS + fs.readFileSync(path.join(ROOT, "site", "word-tip.js"), "utf-8");
const WT_JS_HASH = require("crypto").createHash("md5").update(WT_JS).digest("hex").slice(0, 8);

function run(site) {
  fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "dist", "word-tip.js"), WT_JS, "utf-8");
  // Word clips by word, for the speaker beside a word anywhere on the site (settings-modal.js):
  // slips.json = the daily slips' lines, bank.json = the words of the questions that no level list has.
  // dist/quiz/wa/<first character's code % 32>.json = { "word|reading": clip id, "": clips' folder }.
  {
    const waDir = path.join(ROOT, "questions", "word-list", "audio"), shards = Array.from({ length: 32 }, () => ({ "": `${AUDIO_BASE}/words/` }));
    let waN = 0;
    for (const f of fs.existsSync(waDir) ? fs.readdirSync(waDir).filter((f) => /^(n[1-5]|slips|bank)\.json$/.test(f)).sort().reverse() : []) {
      for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(waDir, f), "utf-8")))) {
        const key = k.replace(/[〜～]/g, "");
        if (v[0] && key.length > 1 && !shards[key.codePointAt(0) % 32][key]) { shards[key.codePointAt(0) % 32][key] = v[0]; waN++; }
      }
    }
    fs.mkdirSync(path.join(ROOT, "dist", "quiz", "wa"), { recursive: true });
    shards.forEach((d, i) => fs.writeFileSync(path.join(ROOT, "dist", "quiz", "wa", `${i}.json`), JSON.stringify(d), "utf-8"));
    console.log(`  Generated dist/quiz/wa/ (${waN} word clips in 32 files)`);
  }
}

module.exports = { WORDS_LIB, WT_JS_HASH, run };
