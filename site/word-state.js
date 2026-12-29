/* A word's record (jp_quiz_v1.words[word]) says two things that are kept apart (aileen, B12, 2026-12-25): is it in the reader's
 * word list 生词本 (saved), and has it been studied (begun). build.js puts this in front of every script that reads or writes
 * words: window.jpWords.
 *   record  { t: last change (ms; < 0 = nothing left of it but the removal), a: saved, r, m, q, o, src, lv,
 *             s: 1 = first studied in a plan or from 生词本, k / due / ok: the review schedule, kn: sorted as known,
 *             l: ±ms when it was put into / taken out of 生词本 — only where that happened apart from studying }
 *   fresh   only saved, never studied. Records from before B12 tell it by themselves: saving writes k 0 and due = t, while
 *           every grade moves due a day or more past t, raises k, or sets ok (放回在学 leaves ok: 0). Nothing is migrated.
 *   begun   anything else that isn't removed: it counts as studied and keeps its schedule.
 * Saving a studied word, or taking it out of the list, changes neither the schedule nor t's meaning (when it was last
 * studied): t moves by 1 ms, enough for merge() in sync.js to see a newer copy.
 * ruby(w, r): a word with its reading over the kanji only (お菓子: かし over 菓子), for every card and list that shows words. */
(function () {
  if (window.jpWords) return;
  function copy(o) { var x = {}; for (var f in o) x[f] = o[f]; return x; }
  function fresh(x) { return !!x && x.t > 0 && !x.s && !x.k && x.ok === undefined && (x.due || 0) <= x.t + 1000; }
  function begun(x) { return !!x && x.t > 0 && !fresh(x); }
  // Before `l` a word begun on a level's page was told by s without a meaning.
  function inList(x) { return !!x && x.t > 0 && (x.l ? x.l > 0 : !(x.s && !x.m)); }
  // x = { q, r, m, o, lv, src } as shown where it was saved
  function save(W, k, x) {
    var o = W[k], n = Date.now(), y, f;
    if (begun(o)) {
      y = copy(o); for (f in x) if (x[f] && (f !== 'lv' || !y.lv)) y[f] = x[f];
      y.a = n; y.l = n; y.t = o.t + 1;
    } else { y = { t: n, a: n, q: '', k: 0, due: n }; for (f in x) if (x[f] !== undefined) y[f] = x[f]; if (o && o.kn) y.kn = 1; }
    W[k] = y;
  }
  function unsave(W, k) {
    var o = W[k], n = Date.now(), y; if (!o || !(o.t > 0)) return;
    if (fresh(o)) { y = { t: -n, q: o.q }; if (o.kn) y.kn = 1; } else { y = copy(o); y.l = -n; y.t = o.t + 1; }
    W[k] = y;
  }
  // The record to grade: of a word only saved, a begun one (still in the list); lv = the level it is studied at.
  function start(o, lv) {
    var x = copy(o || {}); if (!fresh(o)) return x;
    x.l = o.a || o.t; x.s = 1; if (lv) x.lv = lv; return x;
  }
  // The word cut into kana and the rest (kanji, 々, ヶ, digits); the kana are found again in the reading and what lies between
  // belongs to the kanji. Two ways (好き嫌い): the one with the shorter first reading. No way: the reading over the whole word.
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hira(s) { return s.replace(/[\u30a1-\u30f4]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }); }
  function cut(P, H, r, i, at) {
    if (i === P.length) return at === r.length ? [] : null;
    var p = P[i], n, z;
    if (/^[\u3041-\u3094\u30a1-\u30f4\u30fb\u30fc]/.test(p)) return H.substr(at, p.length) === hira(p) && (z = cut(P, H, r, i + 1, at + p.length)) ? [[p]].concat(z) : null;
    if (/^[っんーゃゅょぁぃぅぇぉ]/.test(H.slice(at))) return null;
    for (n = p.length; at + n <= r.length; n++) if ((z = cut(P, H, r, i + 1, at + n))) return [[p, r.substr(at, n)]].concat(z);
    return null;
  }
  function ruby(w, r) {
    if (!r || r === w) return esc(w);
    var P = w.match(/[\u3041-\u3094\u30a1-\u30f4\u30fb\u30fc]+|[^\u3041-\u3094\u30a1-\u30f4\u30fb\u30fc]+/g) || [];
    return (cut(P, hira(r), r, 0, 0) || [[w, r]]).map(function (x) { return x[1] ? '<ruby>' + esc(x[0]) + '<rp>(</rp><rt>' + esc(x[1]) + '</rt><rp>)</rp></ruby>' : esc(x[0]); }).join('');
  }
  window.jpWords = { ruby: ruby, fresh: fresh, begun: begun, inList: inList, save: save, unsave: unsave, start: start };
})();
