/* jpnotes extension — finding the words in a piece of Japanese text.
 * `get(word)` returns the entry (an array), a kana alias (the kanji word, a string) or
 * undefined — an object works too (the bundled core dictionary in tests).
 * Entry: [reading, zh, en, level, est, common, headword?, name?] — [6] is set on a kana
 * spelling of a kanji word (あす → 明日), [7] on a name (place, person …).
 *
 * jpnLookup(get, text) → { len, key, e, form } or null: the longest word at the start of
 *   the text. Tries the text cut to 12, 11 … 1 characters; each cut as written and as
 *   every dictionary form jpnDeinflect() gives back. Kana-only one-character matches are
 *   skipped (particles like は, を, に would match nouns otherwise).
 * jpnSegment(get, text) → [{ i, len, key, e, form }]: the words of a whole text, chosen
 *   together — each run of Japanese is cut so that the words cover as much of it as
 *   they can, longer words first (が|わからない, not がわ|からない; 朝|食べる, not
 *   朝食|べる). What the page modes mark, and how the hover finds the word around the
 *   pointer when it rests in the middle of one.
 * jpnLookupReset(): forget what was looked up (more of the dictionary has arrived). */
(function () {
  var JA = /[぀-ヿ㐀-鿿豈-﫿々〆ヶ]/, KANJI = /[㐀-鿿豈-﫿々]/, KANJI1 = /[㐀-鿿豈-﫿]/, HAN = /[㐀-鿿]/;
  var KATA = /[ァ-ヺー]/, PRT = /[はがをにでとものへやかねよわ]/;
  var SUF = /[市区町村県府都道郡州国駅線島山川湖港橋寺社店屋家者人員長氏様君局部課科省庁署所館園場室会校院学的性化用式型製系派風内外中間前後上下等類費額量数率度代年月日時分式法案論権法界層側側方面点]/;
  var PRE = /[新旧全各同本当前元副総再未非不無超大小中高低約第両諸現故同他]/;
  // A kana spelling of a kanji word is either a pointer (the bundled core: a string) or a
  // copy of the entry that names its headword in e[6] (the full dictionary).
  function entry(get, k) {
    var e = get(k);
    if (typeof e === 'string') { var k2 = e; e = get(k2); return Array.isArray(e) ? { key: k2, e: e } : null; }
    if (!Array.isArray(e)) return null;
    return e[6] ? { key: e[6], e: e } : { key: k, e: e };
  }
  // How good a match is: a JLPT word (6), else a common one (2); the headword itself and
  // not a kana spelling of another word (+1).
  // The verbs every text is full of, also where they share a form with another (あった: ある before 会う).
  var BASICV = { 'する': 1, 'いる': 1, 'ある': 1, 'なる': 1, '来る': 1, 'できる': 1, 'くれる': 1, 'やる': 1, 'おく': 1, '見る': 1, 'しまう': 1, '行く': 1, 'もらう': 1, 'あげる': 1, '言う': 1, 'おる': 1, 'よる': 1 };
  function rate(hit, w) { return (hit.e[3] ? 6 : hit.e[5] ? 2 : 0) + (hit.key === w ? 1 : 0) + (BASICV[hit.key] ? 0.5 : 0); }
  // Particles, endings and set phrases: as written they are what they are (のに, ので, です).
  function func(hit, w) { return hit.key === w && /^\((prt|conj|aux|cop|exp)\b/.test(hit.e[2] || ''); }

  // One cut of the text, as a word: as written, or as a dictionary form of it.
  var memo = {}, memoN = 0;
  function cut(get, part) {
    if (part in memo) return memo[part];
    if (memoN > 20000) { memo = {}; memoN = 0; }
    memoN++;
    return (memo[part] = cut1(get, part));
  }
  function hira(s) { return s.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }); }
  // A native word written in katakana (ネギ, ダメ, キレイな): looked up as its hiragana.
  function cut1(get, part) {
    var h = cut2(get, part);
    if (!h && !/[^ァ-ヶー]/.test(part) && part.length > 1) { h = cut2(get, hira(part)); if (h) h.form = part; }
    return h;
  }
  function cut2(get, part) {
    var len = part.length;
    // As written: kept unless a dictionary form of it is a better-known word (説明し as
    // written is a rare spelling of 説き明かし; 説明する, a JLPT word, wins).
    var hit = entry(get, part), exactS = hit ? rate(hit, part) : -1;
    if (hit && (exactS >= 7 || func(hit, part) || hit.e[7])) return { len: len, key: hit.key, e: hit.e, form: part, x: 1 };
    var exact = hit;
    // Several dictionary forms can fit. Fewer steps first (いきます → いく, not → いく →
    // いい); among forms with the same number of steps the better-known word (して → する,
    // not しる → 知る; 説明し → 説明する, not the rare 説明す), and of two alike the one from
    // the longer ending (きた → くる before きる).
    var cands = window.jpnDeinflect(part), best = null, bestD = 99, bestS = -1, why = null;
    for (var c = 0; c < cands.length; c++) {
      var w = cands[c][0], d = cands[c][1];
      if (d > bestD) break;
      // て / で / た / だ forms are steps on the way, never a dictionary form (して ≠ the noun して).
      if (/[てでただ]$/.test(w)) continue;
      hit = entry(get, w);
      if (!hit || hit.e[7]) continue;   // a name does not inflect
      var sc = rate(hit, w);
      if (sc > bestS) { best = hit; bestD = d; bestS = sc; best.hw = hit.key === w; why = cands[c][2]; }
    }
    // した, きた, いた: a て / た form of a verb before a noun that merely sounds the same (下, 北, 板).
    if (best && (bestS > exactS || (bestS === exactS && exact.key !== part && /[てでただ]$/.test(part)))) return { len: len, key: best.key, e: best.e, form: part, x: 0, hw: best.hw, why: why };
    if (exact) return { len: len, key: exact.key, e: exact.e, form: part, x: 1 };
    if (best) return { len: len, key: best.key, e: best.e, form: part, x: 0, hw: best.hw, why: why };
    return null;
  }
  function getter(dict) { return typeof dict === 'function' ? dict : function (k) { return dict[k]; }; }
  function out(h) { return h && { len: h.len, key: h.key, e: h.e, form: h.form, why: h.why || null }; }

  window.jpnLookupReset = function () { memo = {}; memoN = 0; };
  window.jpnLookup = function (dict, text) {
    var get = getter(dict), s = '';
    for (var i = 0; i < text.length && s.length < 12; i++) { if (!JA.test(text[i])) break; s += text[i]; }
    if (!s) return null;
    for (var len = s.length; len >= 1; len--) {
      var part = s.slice(0, len);
      if (len === 1 && !KANJI1.test(part)) continue;
      // One kanji followed by more kanji is part of a compound the dictionary
      // doesn't have (a name, mostly): showing the single character would mislead.
      if (len === 1 && HAN.test(s[1] || '')) return null;
      var hit = cut(get, part);
      if (hit) return out(hit);
    }
    return null;
  };

  // What a word is worth when a run is cut: its length squared (one long word over two
  // short ones), a little more for a known word. Less for what is rarely a word where it
  // stands:
  //  · two particles in a row (をも, には) — under を + もと;
  //  · a kana spelling of a noun that is written in kanji (とかい 都会, がわ 川) — the
  //    text would have used the kanji; verbs and adjectives are written in kana freely;
  //  · two kana that are an inflected form (かり → 刈る), unless of one of the verbs every
  //    text is full of (して, いた, あり), or a word outside the JLPT lists (いが "burr");
  //  · a phrase the dictionary lists (事がある, 雨が降る) — under its own words;
  //  · a kanji with a particle after it that the dictionary happens to list (物の, 所で);
  //  · a lone kanji with another kanji beside it (near: probably a piece of a compound).
  function worth(h, near) {
    var L = h.len, f = h.form, kana = !KANJI.test(f) && !KATA.test(f);
    var b = h.e[3] ? 2 : h.e[5] ? 1 : 0;
    if (kana && func(h, f) && !h.e[3]) return L === 2 && PRT.test(f[0]) && PRT.test(f[1]) ? 2.1 : L * L + 2.25;   // など, として: as sure as a JLPT word
    var noun = /^\((n|pn|num|ctr|adj-na|adj-no)\b/.test(h.e[2] || '');
    if (kana && L <= 2 && !h.x) return BASICV[h.key] ? L * L + b : L * 0.4 + b * 0.1;
    if (kana && !h.x && noun) return L * L * 0.3 + b * 0.5;   // ようとします is not 用途 + します
    if (kana && h.x && h.key !== f && noun) return L * L * 0.6 + b * 0.5;
    if (kana && L <= 2 && !h.e[3]) return 0.8 + b * 0.4;
    if (L === 2 && KANJI.test(f[0]) && PRT.test(f[1]) && !h.e[3]) return 1.4 + b * 0.1;
    if (!h.e[3] && /^\(exp\b/.test(h.e[2] || '')) return L * L * 0.5 + b;
    if (h.e[7]) return L * L + 0.5;   // a name: over the same span cut into words, under one word
    if (L === 1) return near ? 0.4 + b * 0.1 : 1 + b * 0.3;   // two lone kanji never beat the two-kanji word (東京, not 東 + 京)
    return L * L + b + (h.x ? 0.25 : 0);
  }
  // max: no word longer than this (the parts of a compound: the compound itself left out)
  window.jpnSegment = function (dict, text, max) {
    var get = getter(dict), toks = [], n = text.length, a = 0;
    while (a < n) {
      if (!JA.test(text[a])) { a++; continue; }
      var b = a; while (b < n && JA.test(text[b])) b++;
      run(a, b); a = b;
    }
    function run(a, b) {
      var m = b - a, best = new Array(m + 1), pick = new Array(m), i, len, h;
      best[m] = 0;
      for (i = m - 1; i >= 0; i--) {
        var ch = text[a + i];
        // Kana right after a kanji is its ending far more often than a new word: a lone
        // kanji followed by a kana word (多 + いかなって, 笑 + おうと) gives most of that word's worth back.
        var nx = pick[i + 1], lone = KANJI1.test(ch) && nx && !KANJI.test(nx.form) && !KATA.test(nx.form) && !func(nx, nx.form) ? 0.8 * worth(nx) : 0;
        best[i] = best[i + 1] + (PRT.test(ch) ? 0.3 : 0) - lone; pick[i] = null;
        for (len = Math.min(12, m - i, max || 12); len >= 1; len--) {
          var part = text.slice(a + i, a + i + len);
          if (len === 1 && !KANJI1.test(part)) continue;
          h = cut(get, part);
          if (!h) continue;
          // a short piece of a longer katakana word is a word only if it is a well-known one (メロ|ス is not)
          if (len <= 2 && KATA.test(part[0]) && !(h.e[3] || h.e[5]) && ((i > 0 && KATA.test(text[a + i - 1])) || KATA.test(text[a + i + len] || ''))) continue;
          // near: a lone kanji with a kanji beside it — unless it is one that is often a word
          // on its own there: after a word (京都|市, 新宿|駅) or before one (新|大阪, 各|地域)
          var near = false;
          if (len === 1) {
            var pk = i > 0 && HAN.test(text[a + i - 1]), nk = HAN.test(text[a + i + 1] || '');
            near = (pk || nk) && !((pk && SUF.test(part)) || (nk && PRE.test(part)));
          }
          var v = worth(h, near) + best[i + len] - (len === 1 ? lone : 0);
          if (v > best[i]) { best[i] = v; pick[i] = h; }
        }
      }
      var got = [], cov = new Array(m);   // cov: 0 not in a word, 1 a one-character word, 2 a longer one
      for (i = 0; i < m;) { h = pick[i]; if (h) { got.push({ i: a + i, len: h.len, key: h.key, e: h.e, form: h.form, why: h.why || null }); for (len = 0; len < h.len; len++) cov[i + len] = h.len > 1 ? 2 : 1; i += h.len; } else { cov[i] = 0; i++; } }
      // A run of katakana is one word or several whole ones — never a word plus leftovers
      // (メロス is not メロ + ス): if part of it found no word, the rest of it is none either.
      var drop = {}, j, k;
      for (i = 0; i < m; i = j) {
        j = i + 1;
        if (!KATA.test(text[a + i]) || text[a + i] === 'ー') continue;
        while (j < m && KATA.test(text[a + j])) j++;
        var hole = false; for (k = i; k < j; k++) if (!cov[k]) hole = true;
        if (hole) for (k = i; k < j; k++) drop[a + k] = 1;
      }
      // A one-kanji word beside a kanji that belongs to no word, or to another lone kanji,
      // is a piece of a compound the dictionary doesn't have (a name, mostly).
      for (i = 0; i < m; i++) {
        if (cov[i] !== 1) continue;
        var p = i > 0 && HAN.test(text[a + i - 1]) && cov[i - 1] !== 2, q = i + 1 < m && HAN.test(text[a + i + 1]) && cov[i + 1] !== 2;
        if (p || q) drop[a + i] = 1;
      }
      got.forEach(function (t) { for (var x = t.i; x < t.i + t.len; x++) if (drop[x] && (t.len === 1 || KATA.test(text[x]))) return; toks.push(t); });
    }
    return toks;
  };
})();
