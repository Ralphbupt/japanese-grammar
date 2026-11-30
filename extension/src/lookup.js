/* jpnotes extension — the longest dictionary word at the start of a piece of text.
 * jpnLookup(get, text) → { len, key, e: [reading, zh, en, level, est, common], form } or null.
 * `get(word)` returns the entry (an array), a kana alias (the kanji word, a string) or
 * undefined — an object works too (the bundled core dictionary in tests).
 * Tries the text cut to 12, 11 … 1 characters; each cut as written and as every
 * dictionary form jpnDeinflect() gives back. Kana-only one-character matches are
 * skipped (particles like は, を, に would match nouns otherwise). */
(function () {
  var JA = /[぀-ヿ㐀-鿿豈-﫿々〆ヶ]/;
  function entry(get, k) {
    var e = get(k);
    if (typeof e === 'string') { var k2 = e; e = get(k2); return Array.isArray(e) ? { key: k2, e: e } : null; }
    return Array.isArray(e) ? { key: k, e: e } : null;
  }
  window.jpnLookup = function (dict, text) {
    var get = typeof dict === 'function' ? dict : function (k) { return dict[k]; };
    var s = '';
    for (var i = 0; i < text.length && s.length < 12; i++) { if (!JA.test(text[i])) break; s += text[i]; }
    if (!s) return null;
    for (var len = s.length; len >= 1; len--) {
      var part = s.slice(0, len);
      if (len === 1 && !/[㐀-鿿豈-﫿]/.test(part)) continue;
      // One kanji followed by more kanji is part of a compound the dictionary
      // doesn't have (東京, 大学…): showing the single character would mislead.
      if (len === 1 && /[\u3400-\u9fff]/.test(s[1] || '')) return null;
      // As written: kept unless a dictionary form of it is a better-known word (説明し as
      // written is a rare spelling of 説き明かし; 説明する, a JLPT word, wins).
      var hit = entry(get, part), exactS = hit ? 4 + (hit.e[3] ? 2 : 0) + (hit.e[5] ? 1 : 0) : -1;
      if (hit && exactS >= 6) return { len: len, key: hit.key, e: hit.e, form: part };
      var exact = hit;
      // Several dictionary forms can fit (して → する / しる → 知る): a form that is
      // itself a headword beats one that is only a kana alias of another word.
      // Fewer steps first (いきます → いく, not → いく → いい); within a step count a
      // headword beats a kana alias of another word (して → する, not しる → 知る).
      // Among forms with the same number of steps: a headword over a kana alias, then a
      // JLPT core word, then a common JMdict word (説明し → 説明する, not the rare 説明す).
      var cands = window.jpnDeinflect(part), best = null, bestD = 99, bestS = -1;
      for (var c = 0; c < cands.length; c++) {
        var w = cands[c][0], d = cands[c][1];
        if (d > bestD) break;
        // て / で / た / だ forms are steps on the way, never a dictionary form (して ≠ the noun して).
        if (/[てでただ]$/.test(w)) continue;
        hit = entry(get, w);
        if (!hit) continue;
        var sc = (hit.key === w ? 4 : 0) + (hit.e[3] ? 2 : 0) + (hit.e[5] ? 1 : 0);
        if (sc > bestS) { best = hit; bestD = d; bestS = sc; }
      }
      if (best && bestS > exactS) return { len: len, key: best.key, e: best.e, form: part };
      if (exact) return { len: len, key: exact.key, e: exact.e, form: part };
      if (best) return { len: len, key: best.key, e: best.e, form: part };
    }
    return null;
  };
})();
