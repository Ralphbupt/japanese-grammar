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
  // o.w: what the ending says, as tags for the card ("pol neg past"; names in i18n.js, why_…).
  function rule(suf, reps, o) {
    o = o || {};
    // an ending that ends in て / た is a て / た form itself: it also comes off one a helper left (構成されて + いる)
    var te = !o.d && !o.to && /[てでただ]$/.test(suf);
    var r = { suf: suf, reps: reps, from: o.t || te ? S | T : o.d ? S | D : S, to: o.to || D, ichi: !!o.ichi, kj: !!o.kj, low: !!o.low, w: o.w ? o.w.split(' ') : [] };
    var c = suf ? suf[suf.length - 1] : '';   // by last character, so a word only meets the endings it could have
    (BY[c] || (BY[c] = [])).push(r);
  }
  function ext(o, more) { var x = {}, k; for (k in o) x[k] = o[k]; for (k in more) x[k] = more[k]; return x; }
  // An ending after a godan row: (row kana + ending) → u-row kana; ichidan: stem + ending → stem + る
  function rowRule(row, ending, o, ichidan) {
    Object.keys(row).forEach(function (k) { rule(k + ending, [row[k]], o); });
    if (ichidan !== undefined) rule(ichidan, ['る'], ext(o || {}, { ichi: true }));
  }
  function each(map, fn) { Object.keys(map).forEach(function (end) { fn(end, map[end]); }); }
  // ── after the masu-stem (連用形) ──
  each({ 'ます': 'pol', 'ました': 'pol past', 'ません': 'pol neg', 'ませんでした': 'pol neg past', 'ましょう': 'pol vol', 'ませ': 'pol', 'たかった': 'want past', 'たくない': 'want neg', 'たくなかった': 'want neg past', 'たくて': 'want te', 'たく': 'want',
    'ながら': 'while', 'なさい': 'req', 'そう': 'seem', 'すぎた': 'too past', 'すぎて': 'too te', 'つつ': 'while' }, function (end, w) {
    rowRule(I, end, { w: w }, end); rule('し' + end, ['する'], { w: w }); rule('き' + end, ['くる'], { w: w });
  });
  each({ 'たい': 'want', 'すぎる': 'too', 'やすい': 'easy', 'にくい': 'hard', 'たがる': 'want' }, function (end, w) {
    rowRule(I, end, { d: 1, w: w }, end); rule('し' + end, ['する'], { d: 1, w: w }); rule('き' + end, ['くる'], { d: 1, w: w });
  });
  // the bare continuative in the middle of a sentence: 書き、 → 書く, 開かれ、 → 開かれる, 説明し、 → 説明する
  rowRule(I, '', { w: 'stem' }, ''); rule('し', ['する'], { w: 'stem' });
  // ── after the a-row (未然形): negative, passive, causative ──
  var NEG = { 'なかった': 'neg past', 'なくて': 'neg te', 'なく': 'neg', 'なければ': 'neg cond', 'なきゃ': 'must', 'なくちゃ': 'must', 'ず': 'without', 'ずに': 'without' };
  each(ext(NEG, { 'れた': 'pass past', 'れて': 'pass te', 'せた': 'caus past', 'せて': 'caus te', 'された': 'cpass past', 'されて': 'cpass te' }), function (end, w) { rowRule(A, end, { w: w }); });
  each({ 'ない': 'neg', 'れる': 'pass', 'せる': 'caus', 'される': 'cpass' }, function (end, w) { rowRule(A, end, { d: 1, w: w }); });
  rowRule(A, 'ぬ', { w: 'neg' }); rowRule(A, 'ん', { kj: 1, w: 'neg' });
  each(ext(NEG, { 'られた': 'pp past', 'られて': 'pp te', 'させた': 'caus past', 'させて': 'caus te' }), function (end, w) { rule(end, ['る'], { ichi: 1, w: w }); });
  each({ 'ない': 'neg', 'られる': 'pp', 'させる': 'caus' }, function (end, w) { rule(end, ['る'], { ichi: 1, d: 1, w: w }); });
  rule('ぬ', ['る'], { ichi: 1, kj: 1, w: 'neg' });
  each({ 'しなかった': 'neg past', 'しなくて': 'neg te', 'しなく': 'neg', 'しなければ': 'neg cond', 'しなきゃ': 'must', 'しなくちゃ': 'must', 'せず': 'without', 'せずに': 'without',
    'された': 'pass past', 'されて': 'pass te', 'させた': 'caus past', 'させて': 'caus te', 'できた': 'pot past', 'できて': 'pot te' }, function (x, w) { rule(x, ['する'], { w: w }); });
  each({ 'しない': 'neg', 'される': 'pass', 'させる': 'caus', 'できる': 'pot' }, function (x, w) { rule(x, ['する'], { d: 1, w: w }); });
  rule('こない', ['くる'], { d: 1, w: 'neg' }); rule('こなかった', ['くる'], { w: 'neg past' }); rule('こなくて', ['くる'], { w: 'neg te' });
  // ── potential (e-row + る), conditional (e-row + ば), imperative ──
  rowRule(E, 'る', { d: 1, w: 'pot' }); rowRule(E, 'ば', { w: 'cond' }, 'れば'); rule('すれば', ['する'], { w: 'cond' }); rule('くれば', ['くる'], { w: 'cond' });
  // low: 開かれ、 is 開かれる before it is an order
  rowRule(E, '', { kj: 1, low: 1, w: 'imp' }); rule('ろ', ['る'], { ichi: 1, w: 'imp' });
  rule('しろ', ['する'], { w: 'imp' }); rule('せよ', ['する'], { w: 'imp' }); rule('来い', ['来る'], { w: 'imp' }); rule('こい', ['くる'], { w: 'imp' });
  // ── volitional ──
  rowRule(O, 'う', { w: 'vol' }, 'よう'); rule('しよう', ['する'], { w: 'vol' }); rule('こよう', ['くる'], { w: 'vol' });
  // ── て / た forms (and 〜たら, 〜たり, which are the た form plus one kana) ──
  [['て', 'te'], ['た', 'past']].forEach(function (p) {
    var x = p[0], o = { t: 1, w: p[1] };
    rule('っ' + x, ['う', 'つ', 'る'], o); rule('い' + x, ['く'], o); rule('し' + x, ['す', 'する'], o);
    rule(x, ['る'], ext(o, { ichi: 1 }));
    rule('行っ' + x, ['行く'], o); rule('き' + x, ['くる'], o);
  });
  [['で', 'te'], ['だ', 'past']].forEach(function (p) { rule('ん' + p[0], ['む', 'ぶ', 'ぬ'], { t: 1, w: p[1] }); rule('い' + p[0], ['ぐ'], { t: 1, w: p[1] }); });
  rule('たら', ['た'], { to: T, w: 'cond' }); rule('たり', ['た'], { to: T, w: 'list' }); rule('だら', ['だ'], { to: T, w: 'cond' }); rule('だり', ['だ'], { to: T, w: 'list' });
  // ── helpers after the て form: 〜ている, 〜ておく, 〜てしまう, 〜ちゃう … ──
  each({ 'いる': 'prog', 'る': 'prog', 'おく': 'prep', 'しまう': 'done', 'みる': 'try', 'おる': 'prog' }, function (aux, w) { rule('て' + aux, ['て'], { d: 1, to: T, w: w }); rule('で' + aux, ['で'], { d: 1, to: T, w: w }); });
  each({ 'いた': 'prog past', 'いて': 'prog te', 'います': 'prog pol', 'いました': 'prog pol past', 'いない': 'prog neg', 'いません': 'prog pol neg', 'た': 'prog past', 'おいた': 'prep past', 'おいて': 'prep te',
    'しまった': 'done past', 'しまって': 'done te', 'みた': 'try past', 'みて': 'try te', 'おり': 'prog', 'おります': 'prog pol', 'おりました': 'prog pol past' }, function (aux, w) {
    rule('て' + aux, ['て'], { to: T, w: w }); rule('で' + aux, ['で'], { to: T, w: w });
  });
  rule('ちゃう', ['て'], { d: 1, to: T, w: 'done' }); rule('じゃう', ['で'], { d: 1, to: T, w: 'done' });
  rule('ちゃった', ['た'], { to: T, w: 'done past' }); rule('じゃった', ['だ'], { to: T, w: 'done past' }); rule('ちゃって', ['て'], { to: T, w: 'done te' }); rule('じゃって', ['で'], { to: T, w: 'done te' });
  // ── i-adjectives ──
  each({ 'かった': 'past', 'くなかった': 'neg past', 'くて': 'te', 'く': 'adv', 'ければ': 'cond', 'そう': 'seem', 'すぎた': 'too past', 'かったら': 'cond', 'かったり': 'list' }, function (end, w) { rule(end, ['い'], { w: w }); });
  each({ 'くない': 'neg', 'すぎる': 'too' }, function (end, w) { rule(end, ['い'], { d: 1, w: w }); });
  rule('さ', ['い'], { kj: 1, w: 'noun' });   // 高さ; off kana it would make かさ → かい
  rule('よかった', ['いい'], { w: 'past' }); rule('よくない', ['いい'], { d: 1, w: 'neg' }); rule('よくて', ['いい'], { w: 'te' }); rule('よければ', ['いい'], { w: 'cond' });
  // ── する verbs: the noun the dictionary lists (説明する → 説明, 勉強した → 勉強する → 勉強) ──
  rule('する', [''], { d: 1 });

  // → [[candidate, steps, why], …]: fewer steps first; within a step count the candidate from
  // the longer ending first (きた → くる before きる). て / た forms on the way are not
  // candidates. why: the endings' tags from the dictionary form outwards (食べさせられ
  // なかった → 食べる: caus, pp, neg, past). An ending taken off a て / た form a helper
  // left says nothing more about て / た (食べていた: prog, past — not te as well).
  window.jpnDeinflect = function (s) {
    var seen = {}, out = [], q = [[s, S, []]];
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
          var tags = st === T ? r.w.filter(function (x) { return x !== 'te' && x !== 'past'; }) : r.w, why = tags.concat(it[2]);
          for (var j = 0; j < r.reps.length; j++) {
            // The stem may be empty only when the whole word is the ending (して → する).
            var c = stem + r.reps[j];
            if (c.length < 2 || seen[c + r.to]) continue;
            seen[c + r.to] = 1; next.push([c, r.to, why]);
            if (r.to === D) found.push([c, depth + 1, r.low ? -1 : suf.length, why]);
          }
        }
      });
      found.sort(function (a, b) { return b[2] - a[2]; });
      for (var k = 0; k < found.length; k++) out.push([found[k][0], found[k][1], found[k][3]]);
      q = next;
    }
    // one word can be reached twice (as two kinds of form): the first, shorter way counts
    var once = {}; return out.filter(function (c) { if (once[c[0]]) return false; once[c[0]] = 1; return true; });
  };
})();
