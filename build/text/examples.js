const fs = require("fs");
const path = require("path");
const { ROOT } = require("../config");
const { hasSC } = require("./furigana");

// ─── Audio eligibility ───

// Audio files are named after a hash of the sentence they speak, so editing
// or reordering examples never points a 🔊 at the wrong mp3, and a sentence
// shared by the zh and en blocks has one file.
function audioIdFor(text) {
  return "s" + require("crypto").createHash("sha1").update(text).digest("hex").slice(0, 12);
}
const AUDIO_FILES = new Set(
  (fs.existsSync(path.join(ROOT, "audio")) ? fs.readdirSync(path.join(ROOT, "audio")) : [])
    .filter((f) => f.endsWith(".mp3"))
    .map((f) => f.slice(0, -4))
);

const PRACTICE_HEADING = /练习|練習|Practice|Quiz|测验|改错|Error Correction|填空|Fill in|翻译|Translat|答案|Answers|选择|(?<!How to )Choose/i;

// The text to speak for an example <li>, or "" if it isn't a model Japanese
// sentence. Translations in （…）/(…) are dropped.
function audioText(content) {
  const raw = content
    .replace(/<ruby>([^<]*)<rp>[^<]*<\/rp><rt>[^<]*<\/rt><rp>[^<]*<\/rp><\/ruby>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  // Fill-in blanks.
  if (/（[\s　]*）|\([\s　]*\)|＿|_{2,}/.test(raw)) return "";
  const outside = raw
    .replace(/（[^）]*）|\([^)]*\)|\[[^\]]*\]/g, "")
    .replace(/^\s*[A-Za-z][A-Za-z ]*[:：]\s*/, "");  // "Plain past: …"
  if (
    /[❌✗✕×△]/.test(outside) ||               // wrong / questionable examples
    /[→⇒=＝+＋]/.test(outside) ||              // glosses, answers, formulas
    /[a-z]{3,}/.test(outside) ||               // English notes (ABC, SNS are fine)
    /(^|\s)[a-dａ-ｄ][.．)）]/.test(outside) || // a. b. c. options
    /，/.test(outside) ||                       // Chinese comma (Japanese uses 、)
    /^[^：:぀-ヿ]*[、…"“][^：:぀-ヿ]*[：:]/.test(outside) || // Chinese list label 手段、方法：
    hasSC(outside)                            // Chinese
  ) return "";
  const plain = outside
    .replace(/(^|\s)[A-ZＡ-Ｚ][：:]\s*/g, "$1")  // dialogue labels A： B：
    .replace(/^[\u4e00-\u9fff]{1,4}[：:]\s*/, "")  // scene labels 面接：
    .replace(/[→❌✓✗⚠️📖↑↓←→●■□▶︎•·…✅⭕○◯]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // A real sentence: ends in 。！？ and has kana.
  if (plain.length < 2 || !/[。！？]/.test(plain)) return "";
  if (!/[぀-ゟ゠-ヿ]/.test(plain)) return "";
  return plain;
}

module.exports = { audioIdFor, AUDIO_FILES, PRACTICE_HEADING, audioText };
