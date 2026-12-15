// The kana of the syllabary page (lesson00): one source for the charts that
// build.js draws, the quiz in site/kana.js and the audio tools/kana-audio.py
// records. A cell is [hiragana, romaji]; null is an empty slot of the grid.
// Katakana is derived (code point + 0x60), so the two scripts never disagree.
// `snd` = the sound file a cell plays when it differs from its romaji
// (ぢ / づ sound like じ / ず, を like お).

const SEION = [
  ["あ", "a"], ["い", "i"], ["う", "u"], ["え", "e"], ["お", "o"],
  ["か", "ka"], ["き", "ki"], ["く", "ku"], ["け", "ke"], ["こ", "ko"],
  ["さ", "sa"], ["し", "shi"], ["す", "su"], ["せ", "se"], ["そ", "so"],
  ["た", "ta"], ["ち", "chi"], ["つ", "tsu"], ["て", "te"], ["と", "to"],
  ["な", "na"], ["に", "ni"], ["ぬ", "nu"], ["ね", "ne"], ["の", "no"],
  ["は", "ha"], ["ひ", "hi"], ["ふ", "fu"], ["へ", "he"], ["ほ", "ho"],
  ["ま", "ma"], ["み", "mi"], ["む", "mu"], ["め", "me"], ["も", "mo"],
  ["や", "ya"], null, ["ゆ", "yu"], null, ["よ", "yo"],
  ["ら", "ra"], ["り", "ri"], ["る", "ru"], ["れ", "re"], ["ろ", "ro"],
  ["わ", "wa"], null, null, null, ["を", "wo"],
  ["ん", "n"], null, null, null, null,
];

const DAKUON = [
  ["が", "ga"], ["ぎ", "gi"], ["ぐ", "gu"], ["げ", "ge"], ["ご", "go"],
  ["ざ", "za"], ["じ", "ji"], ["ず", "zu"], ["ぜ", "ze"], ["ぞ", "zo"],
  ["だ", "da"], ["ぢ", "ji"], ["づ", "zu"], ["で", "de"], ["ど", "do"],
  ["ば", "ba"], ["び", "bi"], ["ぶ", "bu"], ["べ", "be"], ["ぼ", "bo"],
  ["ぱ", "pa"], ["ぴ", "pi"], ["ぷ", "pu"], ["ぺ", "pe"], ["ぽ", "po"],
];

const YOON = [
  ["きゃ", "kya"], ["きゅ", "kyu"], ["きょ", "kyo"],
  ["しゃ", "sha"], ["しゅ", "shu"], ["しょ", "sho"],
  ["ちゃ", "cha"], ["ちゅ", "chu"], ["ちょ", "cho"],
  ["にゃ", "nya"], ["にゅ", "nyu"], ["にょ", "nyo"],
  ["ひゃ", "hya"], ["ひゅ", "hyu"], ["ひょ", "hyo"],
  ["みゃ", "mya"], ["みゅ", "myu"], ["みょ", "myo"],
  ["りゃ", "rya"], ["りゅ", "ryu"], ["りょ", "ryo"],
  ["ぎゃ", "gya"], ["ぎゅ", "gyu"], ["ぎょ", "gyo"],
  ["じゃ", "ja"], ["じゅ", "ju"], ["じょ", "jo"],
  ["びゃ", "bya"], ["びゅ", "byu"], ["びょ", "byo"],
  ["ぴゃ", "pya"], ["ぴゅ", "pyu"], ["ぴょ", "pyo"],
];

// The sound a cell plays: ぢ = じ, づ = ず, を = お.
const SOUND = { ぢ: "ji", づ: "zu", を: "o" };

const kata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const sound = (h, r) => SOUND[h] || r;

// Every distinct sound, with the text spoken for it (hiragana; see kana-audio.py
// for the ones read from katakana because a lone hiragana is read as a particle).
function sounds() {
  const out = new Map();
  for (const c of [...SEION, ...DAKUON, ...YOON]) if (c && !out.has(sound(c[0], c[1]))) out.set(sound(c[0], c[1]), c[0]);
  return [...out].map(([id, text]) => ({ id, text }));
}

module.exports = { SEION, DAKUON, YOON, SOUND, kata, sound, sounds };
