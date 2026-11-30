/* jpnotes extension — turns an inflected Japanese word back into dictionary forms
 * (食べました → 食べる, 行かなかった → 行く, 高くて → 高い). Rules are suffix swaps
 * applied up to three times (書かせられた → 書かせられる → 書かせる → 書く); every
 * result is only a candidate, kept if the dictionary has it. Good enough for a hover
 * dictionary over JLPT words; not a full morphological analyser. */
(function () {
  // godan: the u-row ending for each row's kana
  var A = { 'か': 'く', 'が': 'ぐ', 'さ': 'す', 'た': 'つ', 'な': 'ぬ', 'ば': 'ぶ', 'ま': 'む', 'ら': 'る', 'わ': 'う' };
  var I = { 'き': 'く', 'ぎ': 'ぐ', 'し': 'す', 'ち': 'つ', 'に': 'ぬ', 'び': 'ぶ', 'み': 'む', 'り': 'る', 'い': 'う' };
  var E = { 'け': 'く', 'げ': 'ぐ', 'せ': 'す', 'て': 'つ', 'ね': 'ぬ', 'べ': 'ぶ', 'め': 'む', 'れ': 'る', 'え': 'う' };
  var O = { 'こ': 'く', 'ご': 'ぐ', 'そ': 'す', 'と': 'つ', 'の': 'ぬ', 'ぼ': 'ぶ', 'も': 'む', 'ろ': 'る', 'お': 'う' };
  var R = [];   // [suffix, [replacements]]
  function rule(suf, reps) { R.push([suf, reps]); }
  // Endings that follow a godan row: (row kana + ending) → u-row kana (+ ichidan: stem + る)
  function rowRule(row, ending, ichidan) {
    Object.keys(row).forEach(function (k) { rule(k + ending, [row[k]]); });
    if (ichidan) rule(ichidan, ['る']);
  }
  // masu-stem endings
  ['ます', 'ました', 'ません', 'ませんでした', 'ましょう', 'たい', 'たかった', 'たくない', 'たくなかった', 'たくて', 'ながら', 'なさい', 'そう', 'すぎる', 'すぎた', 'やすい', 'にくい', 'に'].forEach(function (end) {
    rowRule(I, end, end);
    rule('し' + end, ['する']); rule('き' + end, ['くる']);
  });
  // suru verbs: the noun the dictionary lists (説明する → 説明, 勉強した → 勉強する → 勉強)
  rule('する', ['']);
  // bare continuative (連用形) in the middle of a sentence: 書き、 → 書く, 開かれ、 → 開かれる
  rowRule(I, ''); rule('', ['る']);
  // negative / passive / causative / a-row endings
  ['ない', 'なかった', 'なくて', 'なければ', 'なきゃ', 'ず', 'ずに', 'れる', 'れた', 'せる', 'せた'].forEach(function (end) { rowRule(A, end); });
  ['ない', 'なかった', 'なくて', 'なければ', 'なきゃ', 'ず', 'ずに', 'られる', 'られた', 'させる', 'させた'].forEach(function (end) { rule(end, ['る']); });
  rule('しない', ['する']); rule('しなかった', ['する']); rule('こない', ['くる']); rule('こなかった', ['くる']);
  rule('される', ['する']); rule('させる', ['する']); rule('できる', ['する']);
  // potential (e-row + る) and conditional (e-row + ば)
  rowRule(E, 'る'); rowRule(E, 'ば', 'れば'); rule('すれば', ['する']); rule('くれば', ['くる']);
  // volitional
  rowRule(O, 'う', 'よう'); rule('しよう', ['する']); rule('こよう', ['くる']);
  // te / ta forms
  [['て', 'た'], ['で', 'だ']].forEach(function (p) { p.forEach(function (x) {
    if (x === 'て' || x === 'た') {
      rule('っ' + x, ['う', 'つ', 'る']); rule('い' + x, ['く']); rule('し' + x, ['す', 'する']); rule(x, ['る']);
      rule('行っ' + x, ['行く']); rule('来' + x, ['来る']); rule('き' + x, ['くる']);
    } else { rule('ん' + x, ['む', 'ぶ', 'ぬ']); rule('い' + x, ['ぐ']); }
  }); });
  // progressive / perfective helpers after te-form: 〜ている, 〜ていた, 〜てる, 〜ちゃう …
  ['いる', 'いた', 'います', 'いました', 'いない', 'る', 'た', 'おく', 'おいた', 'しまう', 'しまった', 'みる', 'みた'].forEach(function (aux) {
    rule('て' + aux, ['て']); rule('で' + aux, ['で']);
  });
  rule('ちゃう', ['て']); rule('ちゃった', ['た']); rule('じゃう', ['で']); rule('じゃった', ['だ']);
  // i-adjectives
  ['かった', 'くない', 'くなかった', 'くて', 'く', 'ければ', 'さ', 'そう', 'すぎる', 'すぎた', 'かったら'].forEach(function (end) { rule(end, ['い']); });
  rule('よかった', ['いい']); rule('よくない', ['いい']); rule('よくて', ['いい']);
  // polite copula after nouns / na-adjectives: handled by the longest match on the word itself

  // → [[candidate, steps], …] in order of steps (fewer first)
  window.jpnDeinflect = function (s) {
    var seen = {}, out = [], q = [s];
    seen[s] = 1;
    for (var depth = 0; depth < 3 && q.length; depth++) {
      var next = [];
      q.forEach(function (w) {
        R.forEach(function (r) {
          var suf = r[0];
          // The stem may be empty only when the whole word is the ending (して → する).
          if (w.length >= suf.length && w.slice(w.length - suf.length) === suf) {
            r[1].forEach(function (rep) {
              var c = w.slice(0, w.length - suf.length) + rep;
              if (c.length > 1 && !seen[c]) { seen[c] = 1; out.push([c, depth + 1]); next.push(c); }
            });
          }
        });
      });
      q = next;
    }
    return out;
  };
})();
