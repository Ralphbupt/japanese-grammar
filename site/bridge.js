/* jpnotes bridge (2026-11-30): lets the podcast site (podcast.jpnotes.dev) use
 * this site's word list and account. The podcast page loads /bridge/ in a
 * hidden iframe; being the same site (jpnotes.dev), the frame sees jpnotes.dev's
 * own localStorage — browsers partition storage by top-level *site*, and both
 * pages are on jpnotes.dev — so a word saved here is in the reader's 生词本 and,
 * when they are signed in, goes to their account through sync.js like any other.
 *
 * Messages (postMessage, only from PARENT_OK origins, answered to that origin):
 *   in  { jpb: 1, op: 'state' }                          → state
 *   in  { jpb: 1, op: 'add', k, r, en, lang, ep }        → added (then state)
 *   in  { jpb: 1, op: 'remove', k }                      → state
 *   out { jpb: 1, op: 'state', signedIn, words: [keys] } (also on load and when
 *       another tab signs in / out or changes the word list)
 * Never sent out: the account token, email, progress. The page can only add or
 * remove one word and learn which words are saved and whether someone is signed in.
 */
(function () {
  if (window.parent === window) return;
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  function okOrigin(o) { return o === 'https://podcast.jpnotes.dev' || (LOCAL && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)); }
  var parentOrigin = null;
  try { var ref = document.referrer && new URL(document.referrer).origin; if (ref && okOrigin(ref)) parentOrigin = ref; } catch (e) {}

  var K = 'jp_quiz_v1';
  function ld() {
    try { var s = JSON.parse(localStorage.getItem(K)); if (s && s.v === 1) { s.words = s.words || {}; return s; } } catch (e) {}
    return { v: 1, answers: {}, review: {}, reported: [], session: null, days: {}, prefs: {}, mock: {}, cards: {}, cardDays: {}, words: {} };
  }
  function sv(s) { try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} }
  function signedIn() { try { return !!(JSON.parse(localStorage.getItem('jp_acct')) || {}).token; } catch (e) { return false; } }
  function state() { var W = ld().words; return { jpb: 1, op: 'state', signedIn: signedIn(), words: Object.keys(W).filter(function (k) { return W[k] && W[k].t > 0; }) }; }
  function post(m) { if (parentOrigin) window.parent.postMessage(m, parentOrigin); }

  // Chinese meaning from the practice word lists (quiz/{lv}-words.zh.json), level
  // by level from N5 up, stopping at the first hit — podcast words are mostly
  // N4–N3, so N1 / N2 (the big files) are rarely fetched. Kana spellings that are
  // aliases of a kanji entry are stored as a string pointing at it.
  var LVS = ['n5', 'n4', 'n3', 'n2', 'n1'], dicts = {};
  function dict(lv) { return dicts[lv] || (dicts[lv] = fetch('/quiz/' + lv + '-words.zh.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })); }
  function lookup(k, i) {
    i = i || 0;
    if (i >= LVS.length) return Promise.resolve(null);
    return dict(LVS[i]).then(function (d) {
      var e = d[k];
      if (typeof e === 'string') { var key = e; e = d[e]; if (e) return { k: key, r: e[0], zh: e[1] && e[1].zh, lv: LVS[i].toUpperCase() }; }
      else if (e) return { k: k, r: e[0], zh: e[1] && e[1].zh, lv: LVS[i].toUpperCase() };
      return lookup(k, i + 1);
    });
  }

  function clean(v, n) { return String(v == null ? '' : v).slice(0, n); }
  function add(m) {
    var k = clean(m.k, 40).trim();
    if (!k) return;
    var p = m.lang === 'zh' ? lookup(k) : Promise.resolve(null);
    p.catch(function () { return null; }).then(function (hit) {
      var s = ld(), n = Date.now(), key = hit ? hit.k : k;
      var r = clean((hit && hit.r) || m.r, 40), mean = (hit && hit.zh) || clean(m.en, 200);
      s.words[key] = { t: n, a: n, q: '', r: r && r !== key ? r : '', m: mean, k: 0, due: n, lv: hit ? hit.lv : '', src: 'pod:' + clean(m.ep, 12) };
      sv(s);
      if (window.jpSync) window.jpSync.changed();
      post({ jpb: 1, op: 'added', k: k, key: key });
      post(state());
    });
  }
  function remove(m) {
    var k = clean(m.k, 40), s = ld(), x = s.words[k];
    if (x && x.t > 0) { s.words[k] = { t: -Date.now(), q: x.q || '' }; sv(s); if (window.jpSync) window.jpSync.changed(); }
    post(state());
  }

  window.addEventListener('message', function (e) {
    if (!okOrigin(e.origin) || e.source !== window.parent) return;
    var m = e.data;
    if (!m || m.jpb !== 1) return;
    parentOrigin = e.origin;
    if (m.op === 'state') post(state());
    else if (m.op === 'add') add(m);
    else if (m.op === 'remove') remove(m);
  });
  // Another tab signed in / out or changed the word list (also sync.js bringing
  // words down from the account): tell the podcast page.
  window.addEventListener('storage', function (e) { if (e.key === K || e.key === 'jp_acct') post(state()); });
  post(state());
})();
