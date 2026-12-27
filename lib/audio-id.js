// Names of the spoken sentences: a letter (s lessons, q questions, p passages, o options) + a hash of the text.
// Browsers keep an mp3 for good, so a clip that said it wrong gets a new name when it is recorded again:
// put its first name here, delete the old mp3, build, run build-audio.py.
const AGAIN = new Set(["q1709081b1510", "sd4828042416c",   // 2026-12-25: 辛い / 辛そう was read つらい
  "s0fa5621bcdc1", "s667c4d5e83d9", "q37e2734eda60", "q67ba9911dd67", "pec92e54cd729", "o5b6eec334c4d"]);   // 2026-12-27: 町 was read ちょう, 間に合う あいだにあう

function audioId(kind, text) {
  const name = (t) => kind + require("crypto").createHash("sha1").update(t).digest("hex").slice(0, 12);
  const id = name(text);
  return AGAIN.has(id) ? name(text + "\n2") : id;
}
module.exports = { audioId };
