/* jpnotes extension — which words on a page get a hint (level underline, furigana).
 * Two questions, kept apart:
 *   how much — a share of the page's words: the reader's slider (pct), or "auto";
 *   which    — the words this reader most probably doesn't know (score, below).
 * jpnHint.score(key, e, ctx) → 0 … <1, "probably unknown". 0 = never marked.
 *   e    the dictionary entry [reading, zh, en, level, est, common]
 *   ctx  { me: 'N5'…'N1' (the level the reader is studying for), today: day number,
 *          known: { word: 1 }      marked "I know it" on a card,
 *          site:  { word: 1 | 2 }  in the jpnotes.dev word list: 1 learning, 2 mastered,
 *          saved: { word: { t } }  saved in the extension,
 *          mem:   { word: [lookups, day of the last one, days seen marked since, last day seen] },
 *          kl:    { kanji: 5…1 }   the easiest JLPT level of a list word written with it (lv.json) }
 *   Start: the word's level against the reader's (two below: surely known … two above:
 *   surely not). A word with no level is as hard as its hardest kanji, one step harder if
 *   it is not a common word (朝ごはん ≈ N5, 予算案 ≈ N2, 閣議 above N1); an estimated level
 *   is averaged with that. A lookup says "didn't know it" (less so as it ages); a word in the word
 *   list is being learned; a word that was marked on several days and never looked up
 *   fades a little (never below 60 %). All of it is in this browser only.
 * jpnHint.cut(list, opts) → { cut, marked, total, unk, hard }
 *   list  [{ s: score, n: occurrences on the page }] per markable word;
 *   opts  { auto, pct, cap, total: all the page's words (default: the list's) }
 *   Words with score ≥ cut (and > 0) are marked. pct: the hardest words up to that share
 *   of the occurrences (to the nearest word). auto: every probably-unknown word (score ≥ UNK), but
 *   at most cap % of the page — hard = the cap was hit, the text is above the reader. */
(function () {
  var LV = { N5: 1, N4: 2, N3: 3, N2: 4, N1: 5 }, UNK = 0.45, KANJI = /[㐀-鿿豈-﫿々]/;
  // A stable fraction per word, so equal scores always fall the same way.
  function frac(k) { var h = 2166136261; for (var i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 9973) / 9973; }
  // 1 (N5) … 5 (N1), 6 = beyond the lists.
  function rank(key, e, kl) {
    var own = e[3] ? LV[e[3]] || 3 : 0;
    if (own && !e[4]) return own;
    var r = 0;
    if (kl) for (var i = 0; i < key.length; i++) if (KANJI.test(key[i]) && key[i] !== '々') r = Math.max(r, kl[key[i]] ? 6 - kl[key[i]] : 6);
    // A level that is only our estimate (the word is in no public list: e[4]) is the level
    // of the first jpnotes question that uses it, which can be far too high for a plain
    // word (寺 first shows up in an N1 question): meet the kanji's answer halfway.
    if (own) return r ? Math.round((own + Math.min(6, r + 1)) / 2) : own;
    if (!r) return e[5] ? 4 : 6;   // no kanji, or no map: a common word sits around N2, a rare one above N1
    return Math.min(6, r + (e[5] ? 0 : 1));
  }
  function base(key, e, ctx) {
    var d = rank(key, e, ctx.kl) - (LV[ctx.me] || 3);
    return d <= -2 ? 0.06 : d === -1 ? 0.18 : d === 0 ? 0.55 : d === 1 ? 0.78 : 0.9;
  }
  function score(key, e, ctx) {
    ctx = ctx || {};
    if ((ctx.known && ctx.known[key]) || (ctx.site && ctx.site[key] === 2)) return 0;
    var p = base(key, e, ctx);
    if (!KANJI.test(key)) p *= 0.8;   // kana words: nothing to read wrong
    var learning = (ctx.saved && ctx.saved[key] && ctx.saved[key].t > 0) || (ctx.site && ctx.site[key] === 1);
    if (learning) p = Math.max(p, 0.92);
    else {
      var m = ctx.mem && ctx.mem[key];
      if (m) {
        if (m[0] > 0) { var age = (ctx.today || 0) - m[1]; p = Math.max(p, age <= 30 ? 0.9 : age <= 120 ? 0.75 : 0.6); }
        if (m[2] > 0) p *= Math.max(0.6, Math.pow(0.96, m[2]));
      }
    }
    return Math.min(0.97, p) + frac(key) * 1e-4;
  }
  function cut(list, opts) {
    var total = 0, unk = 0, i;
    for (i = 0; i < list.length; i++) { total += list[i].n; if (list[i].s >= UNK) unk += list[i].n; }
    if (opts.total > total) total = opts.total;
    var auto = !!opts.auto, share = auto ? (opts.cap == null ? 25 : opts.cap) : Math.max(0, Math.min(100, +opts.pct || 0));
    var target = total * share / 100, acc = 0, c = Infinity, hard = false;
    var by = list.filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
    for (i = 0; i < by.length; i++) {
      if (auto && by[i].s < UNK) break;
      if (acc + by[i].n / 2 > target) { hard = auto; break; }   // the word that would overshoot goes in only if that lands nearer
      acc += by[i].n; c = by[i].s;
    }
    return { cut: c, marked: acc, total: total, unk: unk, hard: hard };
  }
  window.jpnHint = { score: score, cut: cut, rank: rank, UNK: UNK };
})();
