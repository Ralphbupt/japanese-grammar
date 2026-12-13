/* jpnotes extension — service worker: keeps the full dictionary offline.
 * The extension ships only the JLPT core (dict.json, with Chinese and levels). The full
 * dictionary — JMdict + names from JMnedict (EDRDG, CC BY-SA 4.0) + the core — is served as 256
 * shards from audio.jpnotes.dev/ext/dict/<version>/ (extension/build-jmdict.js). It is
 * downloaded once, in the background, into IndexedDB, and checked for a new version
 * once a day; lookups never go to the network, so no word or page is ever sent.
 * Content scripts ask for the words that start with the characters of the text in front
 * of them: { op: 'chars', cs: '政府は…' } → { d: { 政: {…}, 府: {…}, は: null }, n, ready } —
 * null while a character's words aren't here (they fall back to the core).
 * Also here: the bundled data files for content scripts, the keyboard shortcut, the
 * "off" badge and the quick-start tab after a fresh install. */
var HOME = 'https://audio.jpnotes.dev/ext/dict/';
var DB = null, MEM = {}, memN = 0, busy = false, FMT = 2;   // FMT: how the dictionary is kept here (2 = by first character)

// The download comes as 256 files; here the words are kept by their first character
// (one record per character), so a page is handed only the words that can start where
// its text does — a hover costs a few kilobytes, not a 100 KB file per character.
function db() {
  return DB || (DB = new Promise(function (res, rej) {
    var r = indexedDB.open('jpn', 2);
    r.onupgradeneeded = function () {
      var d = r.result;
      if (d.objectStoreNames.contains('shards')) d.deleteObjectStore('shards');   // the layout before 0.8
      if (!d.objectStoreNames.contains('chars')) d.createObjectStore('chars');
    };
    r.onsuccess = function () { res(r.result); };
    r.onerror = function () { DB = null; rej(r.error); };
  }));
}
function first(k) { return String.fromCodePoint(k.codePointAt(0)); }
function putFile(obj) {
  var g = {}, k, c;
  for (k in obj) { c = first(k); (g[c] || (g[c] = {}))[k] = obj[k]; }
  return db().then(function (d) { return new Promise(function (res, rej) {
    var tx = d.transaction('chars', 'readwrite'), st = tx.objectStore('chars');
    for (var c in g) { st.put(g[c], c); delete MEM[c]; delete CNT[c]; }
    tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
  }); });
}
// → { d: { character: its words, or null }, n: { character: how many } }. What is kept in
// memory here is capped (a tenth of the dictionary); the worker is unloaded when idle anyway.
var CNT = {};
function getChars(cs) {
  var need = cs.filter(function (c) { return !(c in MEM); });
  var have = function () { var d = {}, n = {}; cs.forEach(function (c) { d[c] = MEM[c] || null; if (MEM[c]) n[c] = CNT[c] || (CNT[c] = Object.keys(MEM[c]).length); }); return { d: d, n: n }; };
  if (!need.length) return Promise.resolve(have());
  if (memN > 1500) { MEM = {}; memN = 0; need = cs; }
  return db().then(function (d) { return new Promise(function (res, rej) {
    var tx = d.transaction('chars', 'readonly'), st = tx.objectStore('chars');
    need.forEach(function (c) { var r = st.get(c); r.onsuccess = function () { MEM[c] = r.result || null; memN++; }; });
    tx.oncomplete = function () { res(have()); }; tx.onerror = function () { rej(tx.error); };
  }); });
}
// Is the whole dictionary here? (Then a character without a record has no words, and a page may remember that.)
function ready() {
  return chrome.storage.local.get({ dictDone: 0, dictFmt: 0, dictState: null }).then(function (s) { return s.dictFmt === FMT && !!s.dictState && s.dictDone >= s.dictState.total; });
}

// Download a new version when there is one: every file, then mark it done.
function update() {
  if (busy) return Promise.resolve();
  busy = true;
  return chrome.storage.local.get({ dictVer: '', dictDone: 0, dictFmt: 0, dictBase: '' }).then(function (st) {
    // tests serve the dictionary from this machine (tools/ext-test.js); nothing else may stand in for the real address
    var BASE = /^http:\/\/localhost:\d+\//.test(st.dictBase) ? st.dictBase : HOME;
    return fetch(BASE + 'index.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (ix) {
      if (ix.version === st.dictVer && st.dictDone >= ix.shards.length && st.dictFmt === FMT) return;
      var i = 0, n = ix.shards.length, done = 0;
      var state = function (d, at) { var o = { ver: ix.version, done: d, total: n, words: ix.words, names: ix.names || 0 }; if (at) o.at = at; return o; };
      chrome.storage.local.set({ dictDone: 0, dictState: state(0) });
      function next() {
        if (i >= n) return null;
        var b = ix.shards[i++];
        return fetch(BASE + ix.version + '/' + b + '.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(putFile)
          .then(function () { done++; if (done % 16 === 0 || done === n) chrome.storage.local.set({ dictState: state(done) }); return next(); });
      }
      // four downloads at a time
      return Promise.all([next(), next(), next(), next()]).then(function () {
        MEM = {}; memN = 0;
        return chrome.storage.local.set({ dictVer: ix.version, dictDone: n, dictFmt: FMT, dictErr: '', dictState: state(n, Date.now()) });
      });
    });
  }).catch(function (e) { chrome.storage.local.set({ dictErr: String(e && e.message || e).slice(0, 120) }); })
    .finally(function () { busy = false; });
}

// The bundled data (JLPT core, examples, question index, meanings in other languages) for
// content scripts: a script running in a web page cannot fetch the extension's own files
// unless they are declared web-accessible — and that would let any site see that the
// extension is installed. So pages ask for a file by message: { op: 'file', f: 'dict.json' }.
var FILES = { 'dict.json': 1, 'qidx.json': 1, 'ex.json': 1, 'lv.json': 1, 'ex-zh-TW.json': 1, 'm-zh-TW.json': 1, 'm-vi.json': 1, 'm-ko.json': 1, 'kanji.json': 1, 'pitch.json': 1 }, FMEM = {};
function file(f) {
  if (!FILES[f]) return Promise.resolve(null);
  return FMEM[f] || (FMEM[f] = fetch(chrome.runtime.getURL(f)).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .catch(function () { delete FMEM[f]; return null; }));
}

// The keyboard shortcut (manifest "commands", Alt+J unless the reader changed it) turns the
// hover dictionary on and off; the toolbar icon says "off" while it is off.
function badge() { chrome.storage.sync.get({ on: true }, function (o) { try { chrome.action.setBadgeText({ text: o.on ? '' : 'off' }); chrome.action.setBadgeBackgroundColor({ color: '#6b7280' }); } catch (e) {} }); }
chrome.commands.onCommand.addListener(function (c) { if (c === 'toggle-hover') chrome.storage.sync.get({ on: true }, function (o) { chrome.storage.sync.set({ on: !o.on }); }); });
chrome.storage.onChanged.addListener(function (ch, area) { if (area === 'sync' && ch.on) badge(); });
// A fresh install opens the quick start on the site once (the reader tries the card there).
// Not on updates, and not for an unpacked copy loaded by a developer (or the tests).
function welcomeUrl() {
  var zh = /^zh\b/i.test(chrome.i18n.getUILanguage() || '');
  return 'https://jpnotes.dev/' + (zh ? 'zh/' : '') + 'extension/welcome/?utm_source=ext&utm_medium=install';
}
function openWelcome() { chrome.tabs.create({ url: welcomeUrl() }); }
chrome.runtime.onInstalled.addListener(function (d) {
  update(); badge(); chrome.alarms.create('dict', { periodInMinutes: 24 * 60 });
  if (d && d.reason === 'install') chrome.management.getSelf(function (me) { if (!me || me.installType !== 'development') openWelcome(); });
});
chrome.runtime.onStartup.addListener(function () { update(); badge(); });
chrome.alarms.onAlarm.addListener(function (a) { if (a.name === 'dict') update(); });
chrome.runtime.onMessage.addListener(function (m, sender, reply) {
  if (m && m.op === 'file') { file(String(m.f)).then(reply).catch(function () { reply(null); }); return true; }
  // the words that start with these characters: { d: { character: words | null }, ready }
  if (m && m.op === 'chars') {
    var cs = Array.from(new Set(Array.from(String(m.cs || '')))).slice(0, 4000);
    Promise.all([getChars(cs), ready()]).then(function (a) { reply({ d: a[0].d, n: a[0].n, ready: a[1] }); }).catch(function () { reply(null); });
    return true;
  }
  if (m && m.op === 'update') { update().then(function () { reply(true); }); return true; }
});
