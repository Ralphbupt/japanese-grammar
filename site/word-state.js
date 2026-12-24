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
 * studied): t moves by 1 ms, enough for merge() in sync.js to see a newer copy. */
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
  window.jpWords = { fresh: fresh, begun: begun, inList: inList, save: save, unsave: unsave, start: start };
})();
