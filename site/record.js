/* The reader's record, localStorage jp_quiz_v1: the one place that reads and writes it (2026-12-25; nine scripts had their own
 * copy of this). build.js puts it in front of every script that needs it: window.jpRecord. What the fields mean: site/quiz/,
 * site/word-state.js (words), merge() in site/sync.js. A new field that every script may count on goes into empty().
 *   read()   the record with every part there; an empty one when there is none
 *   raw()    as it is stored, or null: for sync.js, which must not see parts nobody wrote
 *   text()   the stored string: has another tab changed it?
 *   write(s, text)  keeps it (text = s as a string, when the caller has it); false = the browser did not take it
 *   save(s)  the reader changed something: stamps `at`, writes, and tells sync.js
 * On a practice page the record in use is quiz.js's own (window.jpQuizState); this is what is stored. */
(function () {
  if (window.jpRecord) return;
  var KEY = 'jp_quiz_v1';
  function empty() { return { v: 1, answers: {}, review: {}, reported: [], session: null, days: {}, prefs: {}, mock: {}, cards: {}, cardDays: {}, fav: {}, words: {} }; }
  function text() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function raw() { try { var s = JSON.parse(text()); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
  function read() {
    var f = empty(), s = raw(); if (!s) return f;
    for (var k in f) if (s[k] === undefined || (s[k] === null && k !== 'session')) s[k] = f[k];
    return s;
  }
  function write(s, str) { try { localStorage.setItem(KEY, str || JSON.stringify(s)); return true; } catch (e) { return false; } }
  function save(s) { s.at = Date.now(); var ok = write(s); if (window.jpSync) window.jpSync.changed(); return ok; }
  window.jpRecord = { KEY: KEY, empty: empty, text: text, raw: raw, read: read, write: write, save: save };
})();
