/* jpnotes extension — service worker: keeps the full dictionary offline.
 * The extension ships only the JLPT core (dict.json, with Chinese and levels). The full
 * dictionary — JMdict (EDRDG, CC BY-SA 4.0) + the core, ~290k words — is served as 256
 * shards from audio.jpnotes.dev/ext/dict/<version>/ (extension/build-jmdict.js). It is
 * downloaded once, in the background, into IndexedDB, and checked for a new version
 * once a day; lookups never go to the network, so no word or page is ever sent.
 * Content scripts ask for one shard at a time: { op: 'shard', b: '3f' } → the shard
 * object, or null while it isn't downloaded (they fall back to the core).
 * Also here: the bundled data files for content scripts, the keyboard shortcut, the
 * "off" badge and the quick-start tab after a fresh install. */
var BASE = 'https://audio.jpnotes.dev/ext/dict/';
var DB = null, MEM = {}, busy = false;

function db() {
  return DB || (DB = new Promise(function (res, rej) {
    var r = indexedDB.open('jpn', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('shards'); };
    r.onsuccess = function () { res(r.result); };
    r.onerror = function () { rej(r.error); };
  }));
}
function idb(mode, fn) {
  return db().then(function (d) { return new Promise(function (res, rej) {
    var tx = d.transaction('shards', mode), st = tx.objectStore('shards'), out = fn(st);
    tx.oncomplete = function () { res(out && 'result' in out ? out.result : undefined); };
    tx.onerror = function () { rej(tx.error); };
  }); });
}
function getShard(b) {
  if (MEM[b]) return Promise.resolve(MEM[b]);
  return idb('readonly', function (st) { return st.get(b); }).then(function (v) { if (v) MEM[b] = v; return v || null; });
}

// Download a new version when there is one: all shards into a fresh set, then switch.
function update() {
  if (busy) return Promise.resolve();
  busy = true;
  return chrome.storage.local.get({ dictVer: '', dictDone: 0 }).then(function (st) {
    return fetch(BASE + 'index.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (ix) {
      if (ix.version === st.dictVer && st.dictDone >= ix.shards.length) return;
      var i = 0, n = ix.shards.length;
      chrome.storage.local.set({ dictState: { ver: ix.version, done: 0, total: n, words: ix.words } });
      function next() {
        if (i >= n) return null;
        var b = ix.shards[i++];
        return fetch(BASE + ix.version + '/' + b + '.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (obj) { MEM[b] = obj; return idb('readwrite', function (s) { s.put(obj, b); }); })
          .then(function () { if (i % 16 === 0 || i === n) chrome.storage.local.set({ dictState: { ver: ix.version, done: i, total: n, words: ix.words } }); return next(); });
      }
      // four downloads at a time
      return Promise.all([next(), next(), next(), next()]).then(function () {
        return chrome.storage.local.set({ dictVer: ix.version, dictDone: n, dictState: { ver: ix.version, done: n, total: n, words: ix.words, at: Date.now() } });
      });
    });
  }).catch(function (e) { chrome.storage.local.set({ dictErr: String(e && e.message || e).slice(0, 120) }); })
    .finally(function () { busy = false; });
}

// The bundled data (JLPT core, examples, question index, meanings in other languages) for
// content scripts: a script running in a web page cannot fetch the extension's own files
// unless they are declared web-accessible — and that would let any site see that the
// extension is installed. So pages ask for a file by message: { op: 'file', f: 'dict.json' }.
var FILES = { 'dict.json': 1, 'qidx.json': 1, 'ex.json': 1, 'lv.json': 1, 'ex-zh-TW.json': 1, 'm-zh-TW.json': 1, 'm-vi.json': 1, 'm-ko.json': 1 }, FMEM = {};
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
  if (m && m.op === 'shard') { getShard(String(m.b)).then(reply).catch(function () { reply(null); }); return true; }
  if (m && m.op === 'update') { update().then(function () { reply(true); }); return true; }
});
