/* jpnotes extension — turns an inflected Japanese word back into dictionary forms
 * (食べました → 食べる, 行かなかった → 行く, 高くて → 高い). Rules are suffix swaps
 * applied up to three times (書かせられた → 書かせる → 書く); every result is only a
 * candidate, kept if the dictionary has it. Not a full morphological analyser, but each
 * step knows what kind of form it made, so that only chains a real word can take are
 * followed:
 *   S  the text as written (anything)
 *   D  a dictionary form a step produced (食べたい, 書かせる, 見られる …)
 *   T  a て / た form a step produced (食べて from 食べている)
 * An ending that is itself a dictionary form (〜たい, 〜れる, 〜ない, 〜すぎる, 〜する) may
 * be taken off S or D; an ending that only finishes a word (〜ます, 〜ば, 〜よう, the bare
 * continuative) only off S — so のもい is not のもう "→" のむ; a て / た ending off S or
 * T. Two more checks keep runs of hiragana from turning into verbs: a る-verb ending
 * needs a stem that can be one (kanji, or kana of the い / え rows: 食べ, 起き, 見 — not
 * の + た → のる), and a few endings that look like something else (〜さ, 〜ん, the
 * imperative) are only taken off a stem written with kanji. 〜に (飲みに行く) is not an
 * ending here at all: 飲み is found as 飲む, and に is nearly always the particle. */
(function () {
  // godan: the u-row ending for each row's kana
  var A = { 'か': 'く', 'が': 'ぐ', 'さ': 'す', 'た': 'つ', 'な': 'ぬ', 'ば': 'ぶ', 'ま': 'む', 'ら': 'る', 'わ': 'う' };
  var I = { 'き': 'く', 'ぎ': 'ぐ', 'し': 'す', 'ち': 'つ', 'に': 'ぬ', 'び': 'ぶ', 'み': 'む', 'り': 'る', 'い': 'う' };
  var E = { 'け': 'く', 'げ': 'ぐ', 'せ': 'す', 'て': 'つ', 'ね': 'ぬ', 'べ': 'ぶ', 'め': 'む', 'れ': 'る', 'え': 'う' };
  var O = { 'こ': 'く', 'ご': 'ぐ', 'そ': 'す', 'と': 'つ', 'の': 'ぬ', 'ぼ': 'ぶ', 'も': 'む', 'ろ': 'る', 'お': 'う' };
  var S = 1, D = 2, T = 4;
  var KANJI = /[㐀-鿿豈-﫿々]/, ICHI = /[㐀-鿿豈-﫿いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ]$/;
  var BY = {};   // last character of the ending ('' = no ending) → [{ suf, reps, from, to, ichi, kj, low }]
  // o: d = the ending is itself a dictionary form (off S or D); t = a て / た ending (off S
  // or T); to = what the step makes (D unless given); ichi = る-verb stem; kj = kanji stem;
  // low = tried last among the candidates of a step.
  function rule(suf, reps, o) {
    o = o || {};
    // an ending that ends in て / た is a て / た form itself: it also comes off one a helper left (構成されて + いる)
    var te = !o.d && !o.to && /[てでただ]$/.test(suf);
    var r = { suf: suf, reps: reps, from: o.t || te ? S | T : o.d ? S | D : S, to: o.to || D, ichi: !!o.ichi, kj: !!o.kj, low: !!o.low };
    var c = suf ? suf[suf.length - 1] : '';   // by last character, so a word only meets the endings it could have
    (BY[c] || (BY[c] = [])).push(r);
  }
  function ext(o, more) { var x = {}, k; for (k in o) x[k] = o[k]; for (k in more) x[k] = more[k]; return x; }
  // An ending after a godan row: (row kana + ending) → u-row kana; ichidan: stem + ending → stem + る
  function rowRule(row, ending, o, ichidan) {
    Object.keys(row).forEach(function (k) { rule(k + ending, [row[k]], o); });
    if (ichidan !== undefined) rule(ichidan, ['る'], ext(o || {}, { ichi: true }));
  }
  // ── after the masu-stem (連用形) ──
  ['ます', 'ました', 'ません', 'ませんでした', 'ましょう', 'ませ', 'たかった', 'たくない', 'たくなかった', 'たくて', 'たく', 'ながら', 'なさい', 'そう', 'すぎた', 'すぎて', 'つつ'].forEach(function (end) {
    rowRule(I, end, null, end); rule('し' + end, ['する']); rule('き' + end, ['くる']);
  });
  ['たい', 'すぎる', 'やすい', 'にくい', 'たがる'].forEach(function (end) {
    rowRule(I, end, { d: 1 }, end); rule('し' + end, ['する'], { d: 1 }); rule('き' + end, ['くる'], { d: 1 });
  });
  // the bare continuative in the middle of a sentence: 書き、 → 書く, 開かれ、 → 開かれる, 説明し、 → 説明する
  rowRule(I, '', null, ''); rule('し', ['する']);
  // ── after the a-row (未然形): negative, passive, causative ──
  ['なかった', 'なくて', 'なく', 'なければ', 'なきゃ', 'なくちゃ', 'ず', 'ずに', 'れた', 'れて', 'せた', 'せて', 'された', 'されて'].forEach(function (end) { rowRule(A, end); });
  ['ない', 'れる', 'せる', 'される'].forEach(function (end) { rowRule(A, end, { d: 1 }); });
  rowRule(A, 'ぬ'); rowRule(A, 'ん', { kj: 1 });
  ['なかった', 'なくて', 'なく', 'なければ', 'なきゃ', 'なくちゃ', 'ず', 'ずに', 'られた', 'られて', 'させた', 'させて'].forEach(function (end) { rule(end, ['る'], { ichi: 1 }); });
  ['ない', 'られる', 'させる'].forEach(function (end) { rule(end, ['る'], { ichi: 1, d: 1 }); });
  rule('ぬ', ['る'], { ichi: 1, kj: 1 });
  ['しなかった', 'しなくて', 'しなく', 'しなければ', 'しなきゃ', 'しなくちゃ', 'せず', 'せずに', 'された', 'されて', 'させた', 'させて', 'できた', 'できて'].forEach(function (x) { rule(x, ['する']); });
  ['しない', 'される', 'させる', 'できる'].forEach(function (x) { rule(x, ['する'], { d: 1 }); });
  rule('こない', ['くる'], { d: 1 }); rule('こなかった', ['くる']); rule('こなくて', ['くる']);
  // ── potential (e-row + る), conditional (e-row + ば), imperative ──
  rowRule(E, 'る', { d: 1 }); rowRule(E, 'ば', null, 'れば'); rule('すれば', ['する']); rule('くれば', ['くる']);
  rowRule(E, '', { kj: 1, low: 1 }); rule('ろ', ['る'], { ichi: 1 });   // low: 開かれ、 is 開かれる before it is an order rule('しろ', ['する']); rule('せよ', ['する']); rule('来い', ['来る']); rule('こい', ['くる']);
  // ── volitional ──
  rowRule(O, 'う', null, 'よう'); rule('しよう', ['する']); rule('こよう', ['くる']);
  // ── て / た forms (and 〜たら, 〜たり, which are the た form plus one kana) ──
  ['て', 'た'].forEach(function (x) {
    rule('っ' + x, ['う', 'つ', 'る'], { t: 1 }); rule('い' + x, ['く'], { t: 1 }); rule('し' + x, ['す', 'する'], { t: 1 });
    rule(x, ['る'], { t: 1, ichi: 1 });
    rule('行っ' + x, ['行く'], { t: 1 }); rule('き' + x, ['くる'], { t: 1 });
  });
  ['で', 'だ'].forEach(function (x) { rule('ん' + x, ['む', 'ぶ', 'ぬ'], { t: 1 }); rule('い' + x, ['ぐ'], { t: 1 }); });
  rule('たら', ['た'], { to: T }); rule('たり', ['た'], { to: T }); rule('だら', ['だ'], { to: T }); rule('だり', ['だ'], { to: T });
  // ── helpers after the て form: 〜ている, 〜ておく, 〜てしまう, 〜ちゃう … ──
  ['いる', 'る', 'おく', 'しまう', 'みる', 'おる'].forEach(function (aux) { rule('て' + aux, ['て'], { d: 1, to: T }); rule('で' + aux, ['で'], { d: 1, to: T }); });
  ['いた', 'いて', 'います', 'いました', 'いない', 'いません', 'た', 'おいた', 'おいて', 'しまった', 'しまって', 'みた', 'みて', 'おり', 'おります', 'おりました'].forEach(function (aux) {
    rule('て' + aux, ['て'], { to: T }); rule('で' + aux, ['で'], { to: T });
  });
  rule('ちゃう', ['て'], { d: 1, to: T }); rule('じゃう', ['で'], { d: 1, to: T });
  rule('ちゃった', ['た'], { to: T }); rule('じゃった', ['だ'], { to: T }); rule('ちゃって', ['て'], { to: T }); rule('じゃって', ['で'], { to: T });
  // ── i-adjectives ──
  ['かった', 'くなかった', 'くて', 'く', 'ければ', 'そう', 'すぎた', 'かったら', 'かったり'].forEach(function (end) { rule(end, ['い']); });
  ['くない', 'すぎる'].forEach(function (end) { rule(end, ['い'], { d: 1 }); });
  rule('さ', ['い'], { kj: 1 });   // 高さ; off kana it would make かさ → かい
  rule('よかった', ['いい']); rule('よくない', ['いい'], { d: 1 }); rule('よくて', ['いい']); rule('よければ', ['いい']);
  // ── する verbs: the noun the dictionary lists (説明する → 説明, 勉強した → 勉強する → 勉強) ──
  rule('する', [''], { d: 1 });

  // → [[candidate, steps], …]: fewer steps first; within a step count the candidate from the
  // longer ending first (きた → くる before きる). て / た forms on the way are not candidates.
  window.jpnDeinflect = function (s) {
    var seen = {}, out = [], q = [[s, S]];
    seen[s + S] = 1;
    for (var depth = 0; depth < 3 && q.length; depth++) {
      var next = [], found = [];
      q.forEach(function (it) {
        var w = it[0], st = it[1], R = (BY[w[w.length - 1]] || []).concat(BY['']);
        for (var i = 0; i < R.length; i++) {
          var r = R[i], suf = r.suf, n = w.length - suf.length;
          if (!(r.from & st) || n < 0 || w.slice(n) !== suf) continue;
          var stem = w.slice(0, n);
          if (r.ichi && !ICHI.test(stem)) continue;
          if (r.kj && !KANJI.test(stem)) continue;
          for (var j = 0; j < r.reps.length; j++) {
            // The stem may be empty only when the whole word is the ending (して → する).
            var c = stem + r.reps[j];
            if (c.length < 2 || seen[c + r.to]) continue;
            seen[c + r.to] = 1; next.push([c, r.to]);
            if (r.to === D) found.push([c, depth + 1, r.low ? -1 : suf.length]);
          }
        }
      });
      found.sort(function (a, b) { return b[2] - a[2]; });
      for (var k = 0; k < found.length; k++) out.push([found[k][0], found[k][1]]);
      q = next;
    }
    // one word can be reached twice (as two kinds of form): the first, shorter way counts
    var once = {}; return out.filter(function (c) { if (once[c[0]]) return false; once[c[0]] = 1; return true; });
  };
})();
