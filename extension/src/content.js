/* jpnotes extension — JLPT hover dictionary + page marking, on any page.
 * Hover: rest the mouse on Japanese text (or, by choice, only while Shift / Alt / Ctrl
 * is held); the longest word starting there is
 * marked and a card shows reading, meaning (中文 / English), level, 🔊 (the
 * browser's own Japanese voice), an example sentence, how many jpnotes practice
 * questions use the word (link), and ＋ 生词本.
 * Page modes (toolbar popup): 标出级别 underlines JLPT words in a colour per level,
 * 注音 adds furigana over their kanji — for a share of the page's words: the reader's
 * slider (the hardest N %), or auto (the words this reader probably doesn't know;
 * hint.js). What that judgement rests on — lookups, saved words, words marked known,
 * the jpnotes.dev word list — is kept in chrome.storage.local, in this browser only.
 * Saved words wait in chrome.storage.local; on jpnotes.dev (or the local build at
 * localhost:8765) they go into the site's own word list (localStorage jp_quiz_v1 →
 * words) and the page is told, so a signed-in reader's account syncs.
 * Also looked up: text in frames (the script runs in each one), the text of a text box
 * (not while it is being typed in), a picture's description (alt text — with Shift, or the
 * reader's lookup key, held). Numbers get a card of their own (convert.js): 令和7年 → 2025,
 * 1億2000万 → 120,000,000, 6畳 → 9.72 m². With a card up, keys work on it: S save, P read
 * aloud, C copy the word, E copy the entry, Shift + ← → the word before / after, Esc close.
 * Nothing leaves the browser: no analytics, no page text or address is sent. */
(function () {
  if (window.__jpnExt || !document.body) return;
  window.__jpnExt = 1;
  var JA = /[぀-ヿ㐀-鿿豈-﫿々〆ヶ]/, KANJI = /[㐀-鿿豈-﫿々]/;
  var KATA = /[ァ-ヺー]/, DIGIT = /[0-9０-９㎡²]/;
  // In a frame the settings are the page's: "off on this site" goes by the top page's host.
  var TOPF = window === window.top, HOSTN = location.hostname;
  try { if (!TOPF && location.ancestorOrigins && location.ancestorOrigins.length) HOSTN = new URL(location.ancestorOrigins[location.ancestorOrigins.length - 1]).hostname; } catch (e) {}
  // jpnotes.dev and its podcast mark some words themselves — a tap or a hover there opens
  // the site's own card (reading, meaning, ＋ word list). On those sites such a word is the
  // site's: no card of ours over it, and the page modes leave it as it is.
  var SITE = /(^|\.)jpnotes\.dev$/.test(location.hostname) || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === '8765');
  var OWN = SITE ? '.q-w,.q-wchip,.vw,.spw' : '';
  // The site's questions and flashcards, until they are answered: a reading or a meaning
  // on hover would be the answer. A practice question, a mock test under way, the sprint
  // (a stem on screen and no explanation yet), a flashcard not turned over (its "show
  // answer" button is there), the quick sort's card before it is flipped. Once answered
  // — the explanation is on screen, the card is turned — everything can be looked up.
  function sealed(el) {
    if (!SITE || !el || !el.closest) return false;
    var a = el.closest('#quiz-app,#wb-app,#mg-app');
    if (a) return !!(a.querySelector('[data-act="c-show"],[data-act="flip"]') || (a.id === 'quiz-app' && a.querySelector('.q-stem,.q-sub,.q-mockbar') && !a.querySelector('.q-explain')));
    a = el.closest('#vl-qcard');
    return !!(a && !a.closest('.vl-flip'));
  }
  // a frame too small for a card (an ad slot, a button): no lookups in it
  function tiny() { return !TOPF && (innerWidth < 230 || innerHeight < 110); }
  var DICT = null, QIDX = {}, EX = {}, LVX = { w: {}, k: {} }, PT = {}, dictP = null;   // PT: pitch accent of the core words (pitch.json)
  // auto / pct: how much of a page is marked; me: the level the reader is studying for
  // ('' = the old "from" setting, N3 for a new install).
  // key: '' = look up on hover, or 'shift' / 'alt' / 'ctrl' = only while that key is held;
  // off: host names where the extension does nothing; keys: the card takes keys (S, P, C, E, ← →).
  var CFG = { on: true, lang: window.jpnLangOf(navigator.language), color: false, ruby: false, from: 'N3', auto: true, pct: 20, me: '', key: '', off: [], keys: true };
  function offHere() { return (CFG.off || []).indexOf(HOSTN) >= 0; }
  var SAVED = {}, HIST = {};
  // For hint.js: words marked "I know it", the site's word list (1 learning, 2 mastered),
  // and per word [lookups, day of the last one, days seen marked since, last day seen].
  var KNOWN = {}, SITE = {}, MEM = {};
  // The full dictionary (JMdict + names + core) lives in the service worker's IndexedDB,
  // kept by first character (background.js); a page asks for the characters of the text
  // in front of it and keeps what it was given. Until the dictionary is downloaded,
  // lookups use the bundled core (JLPT words only).
  // A page keeps only so much of it: reading a whole page for the page modes would
  // otherwise leave most of the dictionary (100 MB) in every tab.
  var SH = {}, shP = {}, shN = 0;   // character → its words ({} = none); shP: asked for, not here yet; shN: words held
  function shTrim(limit) { if (shN > limit) { SH = {}; shN = 0; window.jpnLookupReset(); } }
  function first(k) { return String.fromCodePoint(k.codePointAt(0)); }
  // A full-dictionary word that is in the community JLPT list gets its level here (lv.json:
  // the downloaded dictionary carries levels only for the core words).
  function getter(k) {
    var sh = SH[first(k)], v = sh ? sh[k] : undefined;
    if (v === undefined) v = DICT[k];
    if (Array.isArray(v) && !v[3] && !v[7] && LVX.w[k]) v[3] = 'N' + LVX.w[k];
    return v;
  }
  function withShards(text) {
    var need = [], wait = [], seen = {};
    Array.from(text).forEach(function (c) {
      if (seen[c] || !JA.test(c) || c in SH) return;
      seen[c] = 1;
      if (shP[c]) wait.push(shP[c]); else need.push(c);
    });
    if (need.length) {
      var p = new Promise(function (res) {
        var done = function (v) {
          var got = false;
          need.forEach(function (c) {
            delete shP[c];
            // a character with no words is remembered only once the whole dictionary is here
            if (v && v.d && (v.d[c] || v.ready) && !(c in SH)) { SH[c] = v.d[c] || {}; shN += (v.n && v.n[c]) || 0; got = true; }
          });
          if (got) { window.jpnLookupReset(); partsMemo = {}; }   // what was looked up without these words may now come out differently
          res();
        };
        try { chrome.runtime.sendMessage({ op: 'chars', cs: need.join('') }, function (v) { void chrome.runtime.lastError; done(v); }); }
        catch (e) { done(null); }
      });
      need.forEach(function (c) { shP[c] = p; });
      wait.push(p);
    }
    return Promise.all(wait);
  }
  // The extension's own data files come through the service worker (background.js, op 'file'):
  // a page script cannot fetch them, and making them web-accessible would let sites detect us.
  // null = it didn't answer (asleep mid-wake, reloaded): the caller tries again later.
  function getJson(p) {
    return new Promise(function (res) {
      try { chrome.runtime.sendMessage({ op: 'file', f: p }, function (v) { void chrome.runtime.lastError; res(v || null); }); }
      catch (e) { res(null); }
    });
  }
  function loadDict() {
    return dictP || (dictP = Promise.all([getJson('dict.json'), getJson('qidx.json'), getJson('ex.json'), getJson('lv.json'), getJson('pitch.json')]).then(function (a) {
      if (!a[0] || !a[1] || !a[2] || !a[3] || !a[4]) dictP = null;   // ask again on the next lookup
      DICT = a[0] || DICT || {}; QIDX = a[1] || QIDX; EX = a[2] || EX; if (a[3] && a[3].w && a[3].k) LVX = a[3]; PT = a[4] || PT; return DICT;
    }));
  }
  chrome.storage.sync.get(CFG, function (o) { CFG = o; loadLang(); if (modes()) annotateSoon(); });
  chrome.storage.local.get({ words: {}, hist: {}, known: {}, site: {}, mem: {} }, function (o) {
    SAVED = o.words || {}; HIST = o.hist || {}; KNOWN = o.known || {}; SITE = o.site || {}; MEM = o.mem || {};
    mergeIntoSite(); pullSite(); readAcct();
  });
  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area === 'sync') {
      var redo = false, was = modes();
      Object.keys(ch).forEach(function (k) { if (k in CFG) { if (/^(color|ruby|auto|pct|me)$/.test(k) && CFG[k] !== ch[k].newValue) redo = true; CFG[k] = ch[k].newValue; } });
      if (ch.lang) loadLang().then(render);
      if (!CFG.on || offHere()) hide();
      if (modes() !== was || (redo && was)) { unannotate(); if (modes()) annotateSoon(); }
    }
    if (area === 'local') {
      if (ch.words) SAVED = ch.words.newValue || {}; if (ch.hist) HIST = ch.hist.newValue || {};
      if (ch.known) KNOWN = ch.known.newValue || {}; if (ch.site) SITE = ch.site.newValue || {}; if (ch.mem) MEM = ch.mem.newValue || {};
    }
  });
  // The site has Chinese and English pages: zh / zh-TW readers get the Chinese ones.
  function site() { return 'https://jpnotes.dev/' + (/^zh/.test(CFG.lang) ? 'zh/' : ''); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ─── The card (closed shadow DOM, so the page's CSS can't touch it) ───
  var host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;left:0;top:0;display:none';
  var root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = '<style>' +
    ':host{all:initial}.c{font:14px/1.5 -apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Hiragino Sans","PingFang SC","Microsoft YaHei",sans-serif;max-width:min(340px,calc(100vw - 16px));min-width:200px;max-height:var(--jpn-mh,calc(100vh - 16px));overflow:auto;box-sizing:border-box;background:#1d1f24;color:#e8e8ea;border:1px solid #33363d;border-radius:10px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.3)}' +
    '.h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.w{font-size:20px;font-weight:600}.r{color:#a9acb3}.lv{font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;color:#16203a;background:#dfe3ea}.lv.N5{background:#b9ecd0}.lv.N4{background:#b8dcff}.lv.N3{background:#ffe072}.lv.N2{background:#ffbe94}.lv.N1{background:#dcc2ff}.lv.est{background:transparent;color:#a9acb3;border:1px solid #4a4e57}' +
    '.sp,.cp{border:0;padding:0 2px;cursor:pointer;background:none;color:inherit;opacity:.7;display:inline-flex;align-self:center}.sp:hover,.cp:hover{opacity:1}.sp svg,.cp svg{display:block}.cp{margin-left:-4px}' +
    // pitch accent: a line over the high morae, a hook where the voice drops
    '.pa i{font-style:normal;display:inline-block;line-height:1.25;border-top:1.5px solid transparent}.pa i.hi{border-top-color:currentColor}.pa i.dn{border-right:1.5px solid currentColor;padding-right:1px;margin-right:1px}.pn{font-size:10.5px;color:#a9acb3;margin-left:-5px;align-self:flex-start}' +
    '.cx{font-size:12.5px;color:#a9acb3;margin:3px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cx b{color:#e8e8ea;font-weight:600;background:rgba(255,196,0,.3);border-radius:3px;padding:0 1px}.cx .lb{font-size:11px;opacity:.85;margin-right:6px}' +
    '.cv{font-size:19px;font-weight:600;color:#e8e8ea}.cn{font-size:12px;color:#a9acb3}' +
    '.m{margin:6px 0 6px;color:#d6d7da}.ex{margin:0 0 8px;padding-left:8px;border-left:2px solid #3b4250;font-size:13px}.ex .j{color:#e8e8ea}.ex .t{color:#9aa0a8}' +
    '.inf{font-size:12px;color:#a9acb3;margin:1px 0 0}.inf b{font-weight:600;color:#e8e8ea}.alt,.pt{font-size:12.5px;margin:0 0 8px;color:#a9acb3}.alt .lb,.pt .lb{font-size:11px;opacity:.85;margin-right:6px}.alt div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.alt .a,.pt .a{color:#e8e8ea}' +
    '.pt .p{white-space:nowrap}.pt .l{font-size:10px;font-weight:700;margin-left:3px;opacity:.8}.kj{font-size:12px;margin:0 0 8px;color:#a9acb3;display:grid;grid-template-columns:auto auto 1fr;gap:1px 8px;align-items:baseline}.kj .k{font-size:15px;color:#e8e8ea}.kj span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.m .sn{display:flex;gap:6px}.m .sn i{font-style:normal;font-size:11px;opacity:.6;min-width:9px;padding-top:2px}' +
    '.q{font-size:12px;margin:0 0 8px}.q a{color:#8fb3ff;text-decoration:none}.q a:hover{text-decoration:underline}' +
    '.f{display:flex;align-items:center;justify-content:space-between;gap:8px}.sv{font:inherit;font-size:13px;padding:3px 10px;border-radius:7px;border:1px solid #4a4e57;background:transparent;color:#e8e8ea;cursor:pointer}.sv.on{background:#e8e8ea;color:#1d1f24;border-color:#e8e8ea}' +
    '.s{font-size:11px;color:#8a8d94}.s a{color:#8fb3ff;text-decoration:none}.g{display:flex;align-items:center;gap:4px}.kn{font:inherit;font-size:12px;border:0;background:none;color:#a9acb3;cursor:pointer;padding:3px 5px;border-radius:6px}.kn:hover{text-decoration:underline}.kn.on{color:#7fd19b}' +
    '@media (prefers-color-scheme:light){.c{background:#fff;color:#1f2329;border-color:#dcdfe5;box-shadow:0 8px 24px rgba(0,0,0,.12)}.r{color:#5f6672}.m{color:#30353d}.ex{border-color:#dcdfe5}.ex .j{color:#1f2329}.ex .t{color:#6b7280}.q a,.s a{color:#2463d6}.sv{border-color:#c9cdd4;color:#1f2329}.lv.est{color:#5f6672;border-color:#c9cdd4}.inf,.alt,.pt,.kj,.cx,.cn,.pn{color:#5f6672}.inf b,.alt .a,.pt .a,.kj .k,.cx b,.cv{color:#1f2329}.sv.on{background:#2463d6;color:#fff;border-color:#2463d6}.s{color:#7a808a}.kn{color:#5f6672}.kn.on{color:#1f7a45}}' +
    '</style><div class="c"><div class="h"><span class="w"></span><span class="r"></span><span class="pn"></span><span class="lv"></span><button type="button" class="sp"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg></button><button type="button" class="cp"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button></div><div class="cx"></div><div class="inf"></div><div class="m"></div><div class="alt"></div><div class="pt"></div><div class="ex"></div><div class="q"></div><div class="kj"></div><div class="f"><span class="g"><button type="button" class="sv"></button><button type="button" class="kn"></button></span><span class="s"></span></div></div>';
  var $ = function (sel) { return root.querySelector(sel); };
  // (the card joins the page with its first lookup — place() — and again if the page replaced its body)
  var cur = null, hideTimer = null, overCard = false;
  host.addEventListener('mouseenter', function () { overCard = true; clearTimeout(hideTimer); });
  host.addEventListener('mouseleave', function () { overCard = false; hideSoon(); });

  // The hovered word is marked with the CSS Custom Highlight API (no DOM changes).
  var HL = typeof Highlight === 'function' && window.CSS && CSS.highlights;
  var st = document.createElement('style');
  st.textContent = '::highlight(jpn-hover){background-color:rgba(255,196,0,.35)}' +
    '.jpn-w{text-decoration:underline dotted 2px;text-underline-offset:3px;text-decoration-skip-ink:none}.jpn-w.jpn-nc{text-decoration:none}' +
    // the site's level colours (sidebar chips: N5 green, N4 blue, N3 yellow, N2 orange, N1 purple), deep enough for a thin line
    '.jpn-N1{text-decoration-color:#8b5bd6}.jpn-N2{text-decoration-color:#e07a2f}.jpn-N3{text-decoration-color:#c79a00}.jpn-N4{text-decoration-color:#3b82d6}.jpn-N5{text-decoration-color:#2e9e68}' +
    'ruby.jpn-r rt{font-size:.5em;opacity:.8;user-select:none}';
  (document.head || document.documentElement).appendChild(st);
  function mark(range) { if (!HL) return; if (range) CSS.highlights.set('jpn-hover', new Highlight(range)); else CSS.highlights.delete('jpn-hover'); }

  function say(text) {
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; u.rate = 0.9;
      var v = speechSynthesis.getVoices().filter(function (x) { return /^ja/i.test(x.lang); })[0]; if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function speak() { if (cur) say(cur.meta ? cur.key : cur.e[0] || cur.key); }
  $('.sp').addEventListener('click', speak);
  // Copy: the word, or the whole entry (word, reading, meaning). The clipboard is written
  // to only on the reader's own key press or click.
  var flashT = null, note = '';
  function flash(t) { note = t; render(); clearTimeout(flashT); flashT = setTimeout(function () { note = ''; render(); }, 1400); }
  function copyOld(t) {
    var ta = document.createElement('textarea'), act = document.activeElement, ok = false;
    ta.value = t; ta.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0'; root.appendChild(ta);
    try { ta.select(); ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    try { if (act && act.focus) act.focus({ preventScroll: true }); } catch (e) {}
    return ok;
  }
  function copy(all) {
    if (!cur) return;
    var e = cur.e, k = cur.key, r = e[0] && e[0] !== k ? '（' + e[0] + '）' : '';
    var t = !all ? k : cur.meta ? k + ' = ' + cur.meta.main : k + r + ' ' + (e[7] ? e[2] : meaning(k, e));
    var done = function () { flash(L('copied')); };
    try { if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(t).then(done, function () { if (copyOld(t)) done(); }); return; } } catch (er) {}
    if (copyOld(t)) done();
  }
  $('.cp').addEventListener('click', function (ev) { copy(ev.shiftKey); });

  // Meanings in the chosen language: zh → the core's Chinese; zh-TW / vi / ko → m-<lang>.json
  // (core words; i18n.js); en → the core / JMdict English. Missing → English, labelled.
  var ML = {}, EXL = {}, mlFor = '';
  function loadLang() {
    var l = CFG.lang;
    if (mlFor === l) return Promise.resolve();
    mlFor = l; ML = {}; EXL = {};
    if (l === 'zh' || l === 'en') return Promise.resolve();
    return Promise.all([getJson('m-' + l + '.json'), l === 'zh-TW' ? getJson('ex-zh-TW.json') : Promise.resolve({})]).then(function (a) { if (mlFor === l) { ML = a[0] || {}; EXL = a[1] || {}; if (!a[0]) mlFor = ''; } });
  }
  function L(key, vars) { return window.jpnL(CFG.lang, key, vars); }
  function meaning(k, e) {
    var l = CFG.lang, own = l === 'zh' ? e[1] : l === 'en' ? e[2] || e[1] : ML[k];
    if (own) return own;
    return e[2] ? e[2] + L('enOnly') : e[1] || '';
  }
  var KJ = null, kjAsked = false;   // kanji.json, fetched with the first card that can use it
  // The words a compound is made of: the best cut of it without the compound itself —
  // only when it comes apart cleanly into two to four words.
  var partsMemo = {};
  function parts(k) {
    if (k in partsMemo) return partsMemo[k];
    var r = null;
    if (k.length >= 3 && (k.match(/[㐀-鿿豈-﫿々]/g) || []).length >= 2) {
      var seg = window.jpnSegment(getter, k, k.length - 1), n = 0;
      seg.forEach(function (x) { n += x.len; });
      if (seg.length >= 2 && seg.length <= 4 && n === k.length && seg.some(function (x) { return x.len > 1; }) && !seg.some(function (x) { return x.e[7]; })) r = seg;
    }
    return (partsMemo[k] = r);
  }
  function nameKind(c) { return Array.from(c).map(function (x) { return L('nm_' + x); }).join(L('nmSep')); }
  // Pitch accent (Tokyo): n = the mora after which the voice drops, 0 = it never does.
  // The first mora is low unless the drop comes right after it; everything up to the drop
  // is high. → the reading, mora by mora, with a line over the high ones.
  function pitchHtml(r, p) {
    var ms = r.match(/.[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]?/g) || [], n = parseInt(p, 10);
    if (!(n >= 0) || n > ms.length || ms.join('') !== r) return esc(r);
    var tip = L(n === 0 ? 'pitch0' : n === 1 ? 'pitch1' : n === ms.length ? 'pitchL' : 'pitchN', { n: n });
    return '<span class="pa" title="' + esc(tip) + '">' + ms.map(function (m, i) {
      var hi = n === 0 ? i > 0 : i < n && (i > 0 || n === 1);
      return '<i class="' + (hi ? 'hi' : '') + (i + 1 === n ? ' dn' : '') + '">' + esc(m) + '</i>';
    }).join('') + '</span>';
  }
  function show(sel, on) { var x = $(sel); x.style.display = on ? '' : 'none'; if (!on) x.innerHTML = ''; return x; }
  // draw the card, then put it where it fits now (its height changes with what has loaded)
  function render() { draw(); if (cur && placed && host.style.display === 'block') place(placed[0], placed[1], placed[2]); }
  function draw() {
    if (!cur) return;
    var e = cur.e, k = cur.key, saved = SAVED[k] && SAVED[k].t > 0, name = e[7] || '', meta = cur.meta || null, keys = CFG.keys !== false;
    var tipK = function (t, key) { return keys ? t + ' (' + key + ')' : t; };
    $('.sp').title = tipK(L('play'), 'P'); $('.sp').setAttribute('aria-label', L('play'));
    $('.cp').title = keys ? L('copyKeys') : L('copy'); $('.cp').setAttribute('aria-label', L('copy'));
    // where the text is when it is not on the page itself: a text box's value, a picture's description
    var src = cur.src, cx = show('.cx', !!(src && src.el));
    if (src && src.el) {
      var t = src.text, a = cur.at, b = a + cur.len;
      cx.innerHTML = (src.alt ? '<span class="lb">' + esc(L('fromAlt')) + '</span>' : '') + esc((a > 12 ? '…' : '') + t.slice(Math.max(0, a - 12), a)) + '<b>' + esc(t.slice(a, b)) + '</b>' + esc(t.slice(b, b + 18) + (t.length > b + 18 ? '…' : ''));
    }
    // a number said in plain figures (convert.js): no dictionary entry behind it
    if (meta) {
      $('.w').textContent = k; $('.r').textContent = meta.r; $('.pn').textContent = '';
      $('.lv').textContent = L('cv'); $('.lv').className = 'lv est'; $('.lv').title = ''; $('.lv').style.display = '';
      var more = meta.note;
      if (meta.kind === 'num' && /^(en|vi)$/.test(CFG.lang)) try { more = new Intl.NumberFormat(CFG.lang, { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 2 }).format(meta.n); } catch (er) {}
      $('.m').innerHTML = '<div class="cv">' + esc(meta.kind === 'era' ? L('cvY', { y: meta.main }) : meta.main) + '</div>' + (more ? '<div class="cn">' + esc(more) + '</div>' : '');
      ['.inf', '.alt', '.pt', '.ex', '.q', '.kj'].forEach(function (x) { show(x, false); });
      $('.sv').style.display = 'none'; $('.kn').style.display = 'none';
      $('.s').textContent = note || 'jpnotes.dev';
      return;
    }
    // the reading, with its pitch accent when the dictionary has it (over the word itself when it is written in kana)
    var rd = e[0] && e[0] !== k ? e[0] : '', pa = name ? '' : e[9] || PT[k] || '';
    if (pa && rd) { $('.w').textContent = k; $('.r').innerHTML = pitchHtml(rd, pa); }
    else if (pa && !KANJI.test(k)) { $('.w').innerHTML = pitchHtml(k, pa); $('.r').textContent = ''; }
    else { $('.w').textContent = k; $('.r').textContent = rd; pa = ''; }
    $('.pn').textContent = pa ? pa.replace(/,/g, '·') : ''; $('.pn').title = pa ? L('pitchNum') : '';
    // e[4]: level estimated from our question banks (word not in the community JLPT list)
    // a name (place, person …) says what it names where a word has its level
    $('.lv').textContent = name ? nameKind(name) : e[3] ? (e[4] ? L('est') + e[3] : e[3]) : '';
    $('.lv').className = 'lv' + (name || e[4] ? ' est' : e[3] ? ' ' + e[3] : '');
    $('.lv').title = name ? L('nmTip') : e[4] ? L('estTip') : L('lvTip');
    $('.lv').style.display = e[3] || name ? '' : 'none';
    // several senses (JMdict's, joined by " / "): one numbered line each
    var mt = name ? e[2] : meaning(k, e), sn = name ? [mt] : mt.split(' / ');
    if (sn.length > 1) $('.m').innerHTML = sn.map(function (x, i) { return '<div class="sn"><i>' + (i + 1) + '</i><span>' + esc(x) + '</span></div>'; }).join('');
    else $('.m').textContent = mt;
    // the form on the page and what its endings say: 行かなかった · negative · past
    var why = (cur.why || []).filter(function (t, i, a) { return a.indexOf(t) === i; }), inf = show('.inf', why.length && cur.form && cur.form !== k);
    if (inf.style.display !== 'none') inf.innerHTML = '<b>' + esc(cur.form) + '</b>' + L('whySep') + why.map(function (t) { return esc(L('why_' + t)); }).join(L('whySep'));
    // what else the spelling can be: other readings (市場 いちば / しじょう), or other words that sound the same (はし)
    var o = !name && e[8], alt = show('.alt', o && o.length);
    if (o && o.length) alt.innerHTML = '<span class="lb">' + esc(L(e[6] ? 'sameSound' : 'alsoRead')) + '</span>' + (o.every(function (a) { return !a[1]; })
      ? '<span class="a">' + o.map(function (a) { return esc(a[0]); }).join('、') + '</span>'
      : o.map(function (a) { return '<div><span class="a">' + esc(a[0]) + '</span>' + (a[1] ? '　' + esc(a[1]) : '') + '</div>'; }).join(''));
    // a compound's own words, with their levels (経済対策 = 経済 N3 ＋ 対策 N2)
    var ps = name ? null : parts(k), pt = show('.pt', ps);
    if (ps) pt.innerHTML = '<span class="lb">' + esc(L('madeOf')) + '</span>' + ps.map(function (x) { return '<span class="p"><span class="a">' + esc(x.key) + '</span>' + (x.e[3] ? '<span class="l">' + (x.e[4] ? esc(L('est')) : '') + x.e[3] + '</span>' : '') + '</span>'; }).join(' ＋ ');
    // each kanji's readings and a keyword — for readers who don't read Chinese characters already
    var ks = !name && !ps && !/^zh/.test(CFG.lang) && KJ ? Array.from(k).filter(function (c, i, a) { return KJ[c] && a.indexOf(c) === i; }).slice(0, 4) : [], kj = show('.kj', ks.length);
    kj.innerHTML = ks.map(function (c) { var x = KJ[c]; return '<span class="k">' + esc(c) + '</span><span>' + esc([x[0], x[1]].filter(Boolean).join(' ｜ ')) + '</span><span>' + esc(x[2]) + '</span>'; }).join('');
    if (!KJ && !kjAsked && !/^zh/.test(CFG.lang) && KANJI.test(k)) { kjAsked = true; getJson('kanji.json').then(function (v) { KJ = v || null; if (!v) kjAsked = false; render(); }); }
    var x = EX[k], ex = show('.ex', x);
    if (x) {
      var tr = CFG.lang === 'zh' ? x[1] : CFG.lang === 'zh-TW' ? EXL[k] || x[1] : x[2] || x[1];
      ex.innerHTML = '<div class="j">' + esc(x[0]) + '</div><div class="t">' + esc(tr || '') + '</div>';
    }
    var q = QIDX[k], qe = show('.q', q);
    if (q) qe.innerHTML = '<a href="' + site() + q[0] + '-practice/?utm_source=ext&utm_medium=card#q=' + encodeURIComponent(q[1]) + '" target="_blank" rel="noopener">' + esc(L('practice', { n: q[2], lv: q[0].toUpperCase(), q: q[2] === 1 ? 'question uses' : 'questions use' })) + '</a>';
    var bt = $('.sv');
    bt.textContent = saved ? L('saved') : L('save'); bt.title = keys ? 'S' : '';
    bt.classList.toggle('on', !!saved);
    if (note) $('.s').textContent = note;
    else $('.s').innerHTML = saved ? L('savedNote', { a: '<a href="' + site() + 'words/?utm_source=ext&utm_medium=card" target="_blank">', '/a': '</a>' }) : 'jpnotes.dev';
    // "I know it": the word is never marked again (a saved word is one being learned: no button).
    var kn = $('.kn'), known = !!KNOWN[k];
    kn.style.display = saved || name ? 'none' : '';
    bt.style.display = name ? 'none' : '';   // names are read, not learned as vocabulary
    kn.textContent = known ? L('knowOn') : L('know'); kn.title = L('knowTip');
    kn.classList.toggle('on', known);
  }
  $('.kn').addEventListener('click', function () {
    if (!cur || cur.meta) return;
    var k = cur.key, K = Object.assign({}, KNOWN);
    if (K[k]) delete K[k]; else { K[k] = Date.now(); unmark(k); }
    KNOWN = K; chrome.storage.local.set({ known: K }); render();
  });
  $('.sv').addEventListener('click', function () {
    if (!cur || cur.meta || cur.e[7]) return;
    var k = cur.key, e = cur.e, W = Object.assign({}, SAVED), n = Date.now();
    if (W[k] && W[k].t > 0) W[k] = { t: -n };
    else W[k] = { t: n, r: e[0] !== k ? e[0] : '', zh: e[1], en: e[2], m: meaning(k, e), lang: CFG.lang, lv: e[3], src: HOSTN.slice(0, 40) };
    SAVED = W; chrome.storage.local.set({ words: W }); render();
    if (W[k].t > 0) mergeIntoSite();   // saved on a jpnotes.dev page: into the site's list at once
  });

  // ─── What the reader probably knows (for hint.js) ───
  function day() { return Math.floor(Date.now() / 864e5); }
  function hctx() { return { me: CFG.me || CFG.from || 'N3', today: day(), known: KNOWN, site: SITE, saved: SAVED, mem: MEM, kl: LVX.k }; }
  function memWrite(fn) {
    chrome.storage.local.get({ mem: {} }, function (o) {
      var M = o.mem || {}; fn(M);
      var ks = Object.keys(M);   // at most 4,000 words: the ones untouched longest go
      if (ks.length > 4000) ks.sort(function (a, b) { return Math.max(M[a][1], M[a][3]) - Math.max(M[b][1], M[b][3]); }).slice(0, ks.length - 4000).forEach(function (k) { delete M[k]; });
      MEM = M; chrome.storage.local.set({ mem: M });
    });
  }
  // A lookup counts once the card has stayed up for a moment (a pointer passing over a
  // word is not one), once a day per word; it also ends the "seen, never looked up" count.
  var dwell = null;
  function learnSoon(k) {
    clearTimeout(dwell);
    dwell = setTimeout(function () {
      if (!cur || cur.key !== k || host.style.display !== 'block') return;
      var d = day(); if (MEM[k] && MEM[k][0] > 0 && MEM[k][1] === d) return;
      memWrite(function (M) { var m = M[k] || [0, 0, 0, 0]; m[0]++; m[1] = d; m[2] = 0; m[3] = d; M[k] = m; });
    }, 800);
  }
  // Words marked on a page the reader had in front of them: one "seen" a day each.
  function seenMarked(P) {
    if (P.seen || P.n < 30 || P !== PAGE) return;
    if (document.visibilityState !== 'visible') { document.addEventListener('visibilitychange', function once() { document.removeEventListener('visibilitychange', once); seenMarked(P); }); return; }
    P.seen = true;
    var d = day(), ks = Object.keys(P.dec).filter(function (k) { return P.dec[k] && !(MEM[k] && MEM[k][3] === d); });
    if (ks.length) memWrite(function (M) { ks.forEach(function (k) { var m = M[k] || [0, 0, 0, 0]; if (m[3] !== d) { m[2]++; m[3] = d; M[k] = m; } }); });
  }

  // Words looked up (for the popup's daily quiz): last time seen, at most 300.
  var histT = {};
  function remember(k) {
    var n = Date.now();
    if (histT[k] && n - histT[k] < 60000) return;
    histT[k] = n;
    var H = Object.assign({}, HIST); H[k] = n;
    var ks = Object.keys(H); if (ks.length > 300) ks.sort(function (a, b) { return H[a] - H[b]; }).slice(0, ks.length - 300).forEach(function (x) { delete H[x]; });
    HIST = H; chrome.storage.local.set({ hist: H });
  }

  // The card goes above the word when there is room: reading runs on to the right and
  // down, and a card under the word lies over the next line — the pointer moving on to
  // that line lands on the card instead of the text (measured on a Wikipedia page: 5 of
  // 12 lookups one line down got no card). Above, it covers what has been read, and going
  // up to it is going to the card. Held by its bottom edge there (translateY), so a card
  // that grows when the rest of its data arrives grows away from the word.
  var placed = null;
  function place(x, yTop, yBottom) {
    placed = [x, yTop, yBottom];
    if (!host.isConnected) (document.body || document.documentElement).appendChild(host);
    var was = host.style.display === 'block';
    host.style.display = 'block'; host.style.transform = 'none'; host.style.removeProperty('--jpn-mh');
    var r = host.getBoundingClientRect(), w = r.width, h = r.height;
    // h is the card's own height here (no cap): when the rest of its data arrives and it has
    // grown, render() places it again — above only while the whole card fits there
    var above = yTop - 14, below = innerHeight - yBottom - 14, up = above >= h || above > below;
    host.style.setProperty('--jpn-mh', Math.max(90, up ? above : below) + 'px');
    host.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px';
    host.style.top = (up ? yTop - 6 : yBottom + 6) + 'px';
    host.style.transform = up ? 'translateY(-100%)' : 'none';
    // a card that was not there comes in with a short fade; one that moves to the next word does not blink
    if (!was && host.animate && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, easing: 'ease-out' });
  }
  function hide() { host.style.display = 'none'; cur = null; placed = null; mark(null); }
  function hideSoon() { clearTimeout(hideTimer); hideTimer = setTimeout(function () { if (!overCard) hide(); }, 300); }

  // ─── Hover ───
  var timer = null, lastKey = '', px = -1, py = -1, lookN = 0, quiet = 0;
  var KEYS = { shift: 'Shift', alt: 'Alt', ctrl: 'Control' };
  // which of the lookup keys are down, and when the reader last typed (text being written is left alone)
  var mods = { shift: false, alt: false, ctrl: false }, typedAt = 0;
  function modsOf(ev) { mods.shift = ev.shiftKey; mods.alt = ev.altKey; mods.ctrl = ev.ctrlKey; }
  function editable(el) { return !!(el && el.closest && el.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]')); }
  // a digit, or the punctuation / unit inside a figure (1,200万, 25.5m2): convert.js may have something to say
  function numish(t, i) { var c = t[i] || ''; return DIGIT.test(c) || (/[,.，．m]/.test(c) && /[0-9０-９]/.test(t.slice(Math.max(0, i - 3), i))); }
  function isPic(el) { return !!el && (el.nodeName === 'IMG' || el.nodeName === 'AREA' || (el.nodeName === 'INPUT' && el.type === 'image')); }
  document.addEventListener('mousemove', function (ev) {
    px = ev.clientX; py = ev.clientY; modsOf(ev);
    if (!CFG.on || offHere() || overCard || ev.buttons || tiny()) return;
    clearTimeout(timer);
    // With a key chosen, nothing pops up unless it is held; a card already up goes when the pointer moves on.
    if (CFG.key && !ev[CFG.key + 'Key']) { if (cur) hideSoon(); return; }
    var x = px, y = py;
    timer = setTimeout(function () { look(x, y); }, 120);
  }, { passive: true });
  document.addEventListener('keydown', function (ev) {
    modsOf(ev);
    var key = ev.key || '';
    if (key === 'Escape') return hide();
    if ((key.length === 1 || key === 'Backspace' || key === 'Enter' || key === 'Process') && editable(document.activeElement)) typedAt = Date.now();
    if (!CFG.on || ev.repeat || px < 0 || overCard || offHere() || tiny()) return;
    // The lookup key pressed with the pointer already resting on a word; without one, Shift
    // pressed over a picture asks for its description.
    if (CFG.key ? key === KEYS[CFG.key] : key === 'Shift' && !editable(document.activeElement) && isPic(document.elementFromPoint(px, py))) look(px, py);
  });
  document.addEventListener('keyup', modsOf);
  document.addEventListener('input', function () { typedAt = Date.now(); }, true);
  document.addEventListener('scroll', function () { if (cur && !overCard && Date.now() > quiet) hide(); }, { passive: true, capture: true });
  // the pointer has left a frame: its card goes too
  if (!TOPF) document.documentElement.addEventListener('mouseleave', function () { clearTimeout(timer); if (cur && !overCard) hideSoon(); });

  // The text from a place on: the rest of this text node, then following text
  // in the same block (an annotation splits a word over nodes), up to max chars.
  var BLOCK = 'p,div,li,td,th,h1,h2,h3,h4,h5,h6,dd,dt,blockquote,section,article,body';
  function textFrom(node, off, max) {
    var s = node.data.slice(off), n = node;
    var block = node.parentElement && node.parentElement.closest(BLOCK);
    while (s.length < max && block) {
      n = nextText(n, block);
      if (!n) break;
      s += n.data;
    }
    return s.slice(0, max);
  }
  function nextText(n, block, dir) {
    var w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, { acceptNode: function (t) { return t.parentElement && t.parentElement.closest('rt,rp') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    w.currentNode = n;
    return dir < 0 ? w.previousNode() : w.nextNode();
  }
  // What is under the pointer: page text, the text of a text box, or a picture's description.
  function look(x, y) {
    var top = document.elementFromPoint(x, y);
    if (top && top.nodeName === 'TEXTAREA' || (top && top.nodeName === 'INPUT' && /^(text|search|url|email|tel)$/.test(top.type))) return lookField(top, x, y);
    if (isPic(top)) return lookAlt(top, x, y);
    var pos = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
    var node = pos && pos.startContainer, off = pos ? pos.startOffset : 0;
    if (!node || node.nodeType !== 3) return hideSoon();
    var el = node.parentElement;
    if (!el || el.closest('rt,rp') || host.contains(el) || (OWN && el.closest(OWN)) || sealed(el)) return hideSoon();
    if (editable(el) && Date.now() - typedAt < 1500) return hideSoon();   // being written right now
    var text = node.data;
    // caretRangeFromPoint gives the gap nearest the pointer: step back if the pointer is on the char before it.
    if (off > 0 && off <= text.length) {
      var probe = document.createRange(); probe.setStart(node, off - 1); probe.setEnd(node, off);
      var br = probe.getBoundingClientRect();
      if (x >= br.left && x <= br.right && y >= br.top && y <= br.bottom) off--;
    }
    if (!JA.test(text[off] || '') && !numish(text, off)) return hideSoon();
    if (!CFG.key && !jaMask(node)(off)) return hideSoon();   // Chinese text; with a lookup key held the reader asked for it
    var one = document.createRange(); one.setStart(node, off); one.setEnd(node, Math.min(off + 1, text.length));
    var b1 = one.getBoundingClientRect();
    if (x < b1.left - 2 || x > b1.right + 2 || y < b1.top - 2 || y > b1.bottom + 2) return hideSoon();
    showAt({ node: node, off: off }).then(function (ok) { if (ok === false) hideSoon(); });
  }
  // A text box has no text nodes to point at: a copy of it — same place, same type, same
  // text, invisible — is laid over it for the moment of the question, asked where the
  // pointer falls in its text, and taken away again. Never a password field.
  var MIRROR = ['font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'font-kerning', 'font-feature-settings', 'font-variant-ligatures', 'letter-spacing', 'word-spacing', 'line-height', 'text-transform', 'text-indent', 'direction', 'tab-size', 'writing-mode', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width'];
  function fieldPoint(el, v, x, y) {
    var cs = getComputedStyle(el), r = el.getBoundingClientRect(), m = document.createElement('div'), area = el.nodeName === 'TEXTAREA', out = null;
    var ta = cs.textAlign, css = 'all:initial;position:fixed;z-index:2147483646;opacity:0;box-sizing:border-box;overflow:hidden;border-style:solid;border-color:transparent;' +
      'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;' +
      (area ? 'display:block;white-space:pre-wrap;overflow-wrap:break-word;text-align:' + ta + ';' : 'display:flex;align-items:center;white-space:pre;justify-content:' + (/right|end/.test(ta) ? 'flex-end' : ta === 'center' ? 'center' : 'flex-start') + ';');
    MIRROR.forEach(function (p) { css += p + ':' + cs.getPropertyValue(p) + ';'; });
    m.style.cssText = css;
    // a scroll bar takes its width from the text
    var bar = el.offsetWidth - el.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
    if (area && bar > 0) m.style.paddingRight = (parseFloat(cs.paddingRight) + bar) + 'px';
    m.textContent = v;
    document.documentElement.appendChild(m);
    try {
      m.scrollTop = el.scrollTop; m.scrollLeft = el.scrollLeft;
      var pos = document.caretRangeFromPoint(x, y), t = m.firstChild, rg = document.createRange(), b;
      if (pos && pos.startContainer === t) {
        var off = pos.startOffset;
        if (off > 0) { rg.setStart(t, off - 1); rg.setEnd(t, off); b = rg.getBoundingClientRect(); if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) off--; }
        if (off < v.length) { rg.setStart(t, off); rg.setEnd(t, off + 1); b = rg.getBoundingClientRect(); if (x >= b.left - 2 && x <= b.right + 2 && y >= b.top - 2 && y <= b.bottom + 2) out = { off: off, x: b.left, y: b.bottom }; }
      }
    } catch (e) {}
    m.remove();
    return out;
  }
  function lookField(el, x, y) {
    var v = el.value || '';
    if (!v || v.length > 20000 || !(JA.test(v) || /\d/.test(v)) || (document.activeElement === el && Date.now() - typedAt < 1500)) return hideSoon();
    var at = fieldPoint(el, v, x, y);
    if (!at || !(JA.test(v[at.off]) || numish(v, at.off))) return hideSoon();
    showAt({ el: el, text: v, off: at.off }, { x: at.x, y: at.y }).then(function (ok) { if (ok === false) hideSoon(); });
  }
  // A picture's description (alt, else title) is text the reader cannot point at: it is
  // looked up from its first word, Shift + ← → step through the rest. Only when asked
  // for — Shift (or the reader's lookup key) held — since the pointer rests on pictures all the time.
  function lookAlt(el, x, y) {
    if (!mods[CFG.key || 'shift']) return hideSoon();
    var t = (el.getAttribute('alt') || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 300), i = t.search(JA);
    if (i < 0) return hideSoon();
    if (cur && cur.src && cur.src.el === el && host.style.display === 'block') return clearTimeout(hideTimer);   // already on it: stay on the word the reader stepped to
    showAt({ el: el, text: t, off: i, alt: 1 }, { x: x, y: y + 14 }).then(function (ok) { if (ok === false) hideSoon(); });
  }
  // The card for the word at a place. w: { node, off } — page text — or { el, text, off } — a
  // text box's value, a picture's description. anchor: where the card goes when the text
  // has no place of its own; nav: reached with Shift + ← → (the page may be scrolled to it).
  // → a promise: true shown, false nothing there, null overtaken by a newer lookup.
  function showAt(w, anchor, nav) {
    var text = w.node ? w.node.data : w.text, off = w.off, token = ++lookN;
    function up(hit, at) {
      var range = null, rb = null;
      if (w.node) {
        range = document.createRange(); range.setStart(w.node, at); range.setEnd(w.node, Math.min(at + hit.len, text.length));
        rb = range.getBoundingClientRect();
        if (nav && !rb.width && !rb.height) return false;   // text that is not shown
        if (nav && (rb.top < 0 || rb.bottom > innerHeight) && w.node.parentElement) { quiet = Date.now() + 400; w.node.parentElement.scrollIntoView({ block: 'center', behavior: 'instant' }); rb = range.getBoundingClientRect(); }
      }
      clearTimeout(hideTimer);
      mark(range);
      var id = hit.key + '@' + at, same = cur && cur.src && (cur.src.node || cur.src.el) === (w.node || w.el) && lastKey === id && host.style.display === 'block';
      cur = Object.assign({}, hit, { at: at, src: w });
      loadLang().then(render); render();
      if (!hit.e[7] && !hit.meta) { remember(hit.key); learnSoon(hit.key); }   // a name or a number is not a word looked up
      if (!same) {
        if (rb) {
          // furigana over the word is part of it: the card stays clear of that too
          var rub = w.node.parentElement && w.node.parentElement.closest('ruby'), rr = rub && rub.getBoundingClientRect();
          place(rb.left, rr ? Math.min(rr.top, rb.top) : rb.top, rr ? Math.max(rr.bottom, rb.bottom) : rb.bottom);
        } else if (anchor) place(anchor.x, anchor.y - 10, anchor.y + 10);
      }
      lastKey = id;
      return true;
    }
    // a number that says more in plain figures (令和7年, 1億2000万, 6畳)
    var cv = window.jpnConvert(text, off);
    if (cv) return Promise.resolve(up({ key: text.slice(cv.i, cv.i + cv.len), e: [cv.r, '', '', '', 0, 0], len: cv.len, meta: cv }, cv.i));
    if (!JA.test(text[off] || '')) return Promise.resolve(false);
    // The word the pointer is in, not the word that starts under it: the run of Japanese
    // around the pointer (back to its start in this text, at most 24 characters) is
    // cut into words together (lookup.js), and the one that holds the pointer is shown —
    // resting on the 通 of 交通 gives 交通. Where the cut leaves the pointer in no word,
    // the longest word from the pointer on.
    var a = off; while (a > 0 && off - a < 24 && JA.test(text[a - 1])) a--;
    var from = w.node ? textFrom(w.node, a, off - a + 16) : text.slice(a, off + 16);
    if (!(PAGE && PAGE.busy)) shTrim(40000);
    return loadDict().then(function () { return withShards(from); }).then(function () {
      if (token !== lookN) return null;   // the pointer has moved on
      var hit = null, at = off;
      window.jpnSegment(getter, from).forEach(function (t) { if (a + t.i <= off && off < a + t.i + t.len) { hit = t; at = a + t.i; } });
      if (!hit) {
        hit = window.jpnLookup(getter, from.slice(off - a)); at = off;
        // never a piece of a katakana word (メロス is not メロ, nor ロス)
        if (hit && KATA.test(text[off]) && ((off > 0 && KATA.test(text[off - 1])) || KATA.test(from[off - a + hit.len] || ''))) hit = null;
      }
      if (!hit || afterNumber(text, at, hit.len)) return false;
      return up(hit, at);
    });
  }

  // ─── Keys, while a card is up ───
  // S save / unsave, P read aloud, C copy the word, E copy the entry, Shift + ← → the word
  // before / after this one (on into the neighbouring text of the same paragraph; the bare
  // arrows stay the page's — players seek with them, quizzes go back). Not while the
  // reader is typing in a field, not with Ctrl / Alt / ⌘ (the browser's own shortcuts), and
  // not at all when switched off in the popup. A key the card takes does not reach the page.
  function step(dir) {
    if (!cur || !cur.src) return;
    var w = cur.src, node = w.node, text = node ? node.data : w.text, i = dir > 0 ? cur.at + cur.len : cur.at - 1, n = 0;
    (function go() {
      for (;; i += dir) {
        if (++n > 300) return;
        if (i < 0 || i >= text.length) {
          if (!node) return;
          var block = node.parentElement && node.parentElement.closest(BLOCK), nb = block && nextText(node, block, dir);
          if (!nb) return;
          node = nb; text = nb.data; i = dir > 0 ? 0 : text.length - 1;
          if (i < 0) continue;
        }
        if (JA.test(text[i]) || DIGIT.test(text[i])) break;
      }
      showAt(node ? { node: node, off: i } : { el: w.el, text: w.text, off: i, alt: w.alt }, null, dir).then(function (ok) { if (ok === false) { i += dir; go(); } });
    })();
  }
  window.addEventListener('keydown', function (ev) {
    if (!cur || host.style.display !== 'block' || CFG.keys === false || ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing) return;
    var t = ev.composedPath ? ev.composedPath()[0] : ev.target;
    if (t && t.nodeType === 1 && editable(t)) return;
    var act = { arrowright: 'next', arrowleft: 'prev', s: 'save', p: 'play', c: 'copy', e: 'entry' }[String(ev.key || '').toLowerCase()];
    if (!act || ((act === 'next' || act === 'prev') && !ev.shiftKey)) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (act === 'next' || act === 'prev') return step(act === 'next' ? 1 : -1);
    if (ev.repeat) return;
    if (act === 'save') $('.sv').click(); else if (act === 'play') speak(); else copy(act === 'entry');
  }, true);

  // ─── Page modes: 标出级别 (colour by level) and 注音 (furigana) ───
  // A page is read first (every word, counted), then the words to mark are chosen —
  // the hardest for this reader until the share asked for is reached (hint.js) — and
  // only then is the page changed. Content added later is judged by the same line, and
  // a word keeps its answer for as long as the page lives.
  // Furigana goes over the kanji only: the dictionary form's kana tail (送り仮名) is
  // stripped from its reading (食べる / たべる → 食 / た), and each run of kanji in what
  // is left gets its part of it (rubyParts). A word gets furigana the first two times it
  // appears on a page; the underline every time.
  // → [[text, reading or null], …] covering the form: each run of kanji with its part of
  // the reading, kana in between as it is (やって来た → やって, 来 / く, た; 刻み込む → 刻 /
  // きざ, み, 込 / こ, む). null when the reading cannot be laid over the form.
  function hira(x) { return x.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }); }
  function rubyParts(form, key, reading) {
    if (!reading || !KANJI.test(form)) return null;
    var k = key, r = reading;
    while (k.length && r.length && k[k.length - 1] === r[r.length - 1] && !KANJI.test(k[k.length - 1])) { k = k.slice(0, -1); r = r.slice(0, -1); }
    if (!k || !r || !form.startsWith(k)) {
      var m = form.match(/^[㐀-鿿豈-﫿々]+/);
      if (!m || m[0] !== k) return null;
    }
    var runs = k.match(/[㐀-鿿豈-﫿々]+|[^㐀-鿿豈-﫿々]+/g), segs = null;
    if (runs.length > 1) {
      var re = new RegExp('^' + runs.map(function (x) { return KANJI.test(x) ? '(.+?)' : hira(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('') + '$'), g = hira(r).match(re), n = 1;
      if (g) segs = runs.map(function (x) { return KANJI.test(x) ? [x, g[n++]] : [x, null]; });
    }
    if (!segs) segs = [[k, r]];
    if (form.length > k.length) segs.push([form.slice(k.length), null]);
    return segs;
  }
  var SKIP = 'script,style,noscript,textarea,input,select,code,pre,rt,rp,ruby,svg,math,[contenteditable=""],[contenteditable="true"]';
  // n / cnt / ent: every word found (what the popup's page line counts); ecnt: the
  // occurrences that could be marked under the current modes; sc: scores; dec: marked or
  // not, per word; rb: furigana given so far; done: text nodes already read.
  function newPage() { return { n: 0, cnt: {}, ecnt: {}, ent: {}, sc: {}, dec: {}, rb: {}, cut: null, nAt: 0, seen: false, busy: false, queue: [], done: new WeakSet() }; }
  var PAGE = null, mo = null, annT = null;
  function modes() { return (CFG.color || CFG.ruby) && !offHere(); }
  function annotateSoon() {
    clearTimeout(annT);
    annT = setTimeout(function () {
      // a frame with no Japanese in it (an ad, a widget) loads nothing; it is looked at again when text arrives
      if (!TOPF && !JA.test((document.body.textContent || '').slice(0, 200000))) return watch();
      loadDict().then(function () { if (!modes()) return; if (!PAGE) PAGE = newPage(); pass(PAGE, [document.body]); watch(); });
    }, 300);
  }
  function textNodes(rootEl, P, out) {
    var w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, { acceptNode: function (t) {
      if (!JA.test(t.data) || P.done.has(t)) return NodeFilter.FILTER_REJECT;
      var p = t.parentElement;
      if (!p || p.closest(SKIP) || p.closest('.jpn-w') || host.contains(p) || (OWN && p.closest(OWN)) || sealed(p)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    } });
    for (var t = w.nextNode(); t; t = w.nextNode()) { P.done.add(t); out.push(t); }
  }
  // ─── Chinese pages ───
  // Chinese is written with the same characters, and a Chinese sentence is full of "words"
  // the dictionary knows (了 りょう, 固定 こてい). On a page that is Chinese — it says so
  // (lang="zh…"), or its text does (hardly any kana among the characters) — a clause counts
  // as Japanese only if it has kana in it or sits inside lang="ja". This holds for the page
  // modes and for lookups on hover; a lookup with the key held is always answered.
  var KANA = /[ぁ-ゖァ-ヺ]/, BRK = /[\s、。，．,.!?！？：；:;「」『』（）()\[\]【】…—\/|・]/, INLINE = /^(A|B|I|EM|STRONG|SPAN|MARK|U|FONT|SMALL|RUBY|RB|CODE)$/, zhMemo = { at: 0, v: false, lang: '' };
  // Characters Chinese writes and Japanese does not (zh.js: simplified forms, old forms Japanese print
  // dropped, 你 們 嗎 …): what tells 备份与管理 from 管理 where the page does not say its language.
  var ZH = window.jpnZh || /[^\s\S]/, ZHG = new RegExp(ZH.source, 'g'), HAN = /[一-鿿]/;
  // Is this a Chinese page? Then only a clause with kana in it is Japanese. The page says so (lang),
  // or it looks so: hardly any kana — or Chinese notes on Japanese, kana and Chinese-only characters both.
  function zhPage() {
    var now = Date.now(), lang = (document.documentElement.getAttribute('lang') || '').toLowerCase(), v;
    if (now - zhMemo.at < 20000 && zhMemo.lang === lang) return zhMemo.v;   // the site's two-language pages change lang with their switch
    if (/^zh/.test(lang)) v = true;
    else if (/^ja/.test(lang)) v = false;
    else {
      var t = ((document.body && document.body.textContent) || '').slice(0, 30000), han = (t.match(/[一-鿿]/g) || []).length, kana = (t.match(/[ぁ-ゖァ-ヺ]/g) || []).length;
      v = han >= 200 && kana < han * 0.15;
      if (!v && han >= 200) { var zo = (t.match(ZHG) || []).length; v = zo >= 30 && zo * 4 >= kana; }
    }
    zhMemo = { at: now, v: v, lang: lang };
    return v;
  }
  // On a page that is not Chinese: is the text around this node Chinese all the same? The line it
  // stands in (its own text and the inline elements beside it) has Chinese-only characters and no kana.
  var zhLines = new WeakMap();
  function zhLine(node) {
    var el = node.parentElement, hops = 0;
    while (el && INLINE.test(el.nodeName) && hops++ < 4) el = el.parentElement;
    if (!el) return false;
    var m = zhLines.get(el), now = Date.now();
    if (m && now - m.at < 5000) return m.v;
    var t = '';
    for (var c = el.firstChild; c && t.length < 800; c = c.nextSibling) {
      if (c.nodeType === 3) t += c.data;
      else if (c.nodeType === 1 && INLINE.test(c.nodeName)) t += (c.textContent || '').slice(0, 200);
    }
    var v = ZH.test(t) && !KANA.test(t);
    zhLines.set(el, { at: now, v: v });
    return v;
  }
  // The part of a clause that lies in the neighbouring inline node (<b>政府</b>は…).
  function edge(node, dir) {
    var n = node, hops = 0, sib = function (x) { return dir > 0 ? x.nextSibling : x.previousSibling; };
    while (!sib(n)) { n = n.parentNode; if (!n || n.nodeType !== 1 || !INLINE.test(n.nodeName) || ++hops > 3) return ''; }
    n = sib(n);
    if (n.nodeType !== 3 && !(n.nodeType === 1 && INLINE.test(n.nodeName))) return '';
    var t = n.textContent || '';
    if (dir > 0) { t = t.slice(0, 40); var m = t.search(BRK); return m < 0 ? t : t.slice(0, m); }
    var parts = t.slice(-40).split(BRK);
    return parts[parts.length - 1];
  }
  // For one text node: is the character at k in a Japanese clause? A clause with kana is. Without
  // kana: on a Chinese page (or inside lang="zh") it is Chinese; elsewhere it is Japanese (東京都知事選挙)
  // unless it has a Chinese-only character or stands in a line of Chinese. Inside lang="ja" (an
  // element's, not the page's default) everything is Japanese.
  function jaMask(node) {
    var p = node.parentElement, l = p && p.closest('[lang]'), lang = l ? (l.getAttribute('lang') || '').toLowerCase() : '';
    if (/^ja/.test(lang) && l !== document.documentElement) return function () { return true; };
    var zone = /^zh/.test(lang) || zhPage(), line;
    var s = node.data, cl = [], a = 0;
    for (var i = 0; i <= s.length; i++) {
      if (i < s.length && !BRK.test(s[i])) continue;
      if (i > a) {
        var seg = s.slice(a, i), ja = KANA.test(seg) || (i === s.length && KANA.test(edge(node, 1))) || (a === 0 && KANA.test(edge(node, -1)));
        if (!ja && !zone && HAN.test(seg)) ja = !ZH.test(seg) && !(line === undefined ? (line = zhLine(node)) : line);
        else if (!ja && !zone) ja = true;   // no kanji in it: digits, Latin letters — nothing to keep away from
        cl.push([a, i, ja]);
      }
      a = i + 1;
    }
    return function (k) { for (var n = 0; n < cl.length; n++) if (k >= cl[n][0] && k < cl[n][1]) return cl[n][2]; return false; };
  }
  // A single kanji right after a number is a counter or a date part (1日 にち, 3人 にん):
  // its reading differs from the word alone, so it is neither marked nor looked up.
  var NUM = /[0-9０-９一二三四五六七八九十百千万何数]/;
  function afterNumber(s, i, len) { return len === 1 && i > 0 && NUM.test(s[i - 1]); }
  // The words of one piece of text, cut together (lookup.js: jpnSegment). A kana-only
  // match with no JLPT level is left out altogether: です, なので — grammar, not
  // vocabulary; so are names. el: could be marked under these modes — a levelled word when levels are
  // shown, a form with kanji when furigana is on (a word with no level gets furigana but
  // no colour).
  function toks(s, colour, ruby, node) {
    var out = [], ja = node ? jaMask(node) : null;
    window.jpnSegment(getter, s).forEach(function (hit) {
      var i = hit.i;
      if ((ja && !ja(i)) || afterNumber(s, i, hit.len) || hit.e[7]) return;   // a name is not vocabulary
      // two kana that could be a noun written in kanji (りん 鈴, はな 花): shown on hover, too unsure to mark
      if (hit.len <= 2 && hit.key !== hit.form && !KANJI.test(hit.form) && !KATA.test(hit.form)) return;
      if (hit.e[3] || KANJI.test(hit.key)) out.push({ i: i, len: hit.len, key: hit.key, e: hit.e, form: hit.form, el: (colour && !!hit.e[3]) || (ruby && KANJI.test(hit.form)) });
    });
    return out;
  }
  function count(P, tk) {
    tk.forEach(function (x) { P.n++; P.cnt[x.key] = (P.cnt[x.key] || 0) + 1; if (x.el) P.ecnt[x.key] = (P.ecnt[x.key] || 0) + 1; if (!P.ent[x.key]) P.ent[x.key] = x.e; });
  }
  function scoreOf(P, k, c) { return k in P.sc ? P.sc[k] : (P.sc[k] = window.jpnHint.score(k, P.ent[k], c || hctx())); }
  // Where the line falls: the share is of all the page's words, the candidates are the markable ones.
  function recut(P) {
    var c = hctx(), list = Object.keys(P.ecnt).map(function (k) { return { s: scoreOf(P, k, c), n: P.ecnt[k] }; });
    P.cut = window.jpnHint.cut(list, { auto: CFG.auto, pct: CFG.pct, total: P.n }).cut; P.nAt = P.n;
  }
  function chosen(P, k) { return k in P.dec ? P.dec[k] : (P.dec[k] = scoreOf(P, k) > 0 && P.sc[k] >= P.cut); }
  function pass(P, roots) {
    if (P !== PAGE) return;
    if (P.busy) { P.queue = P.queue.concat(roots); return; }
    P.busy = true;
    var nodes = [], plan = [], i = 0;
    roots.forEach(function (r) { if (r && r.isConnected) textNodes(r, P, nodes); });
    (function chunk() {
      if (P !== PAGE) return;
      if (i >= nodes.length) return apply(0);
      var part = nodes.slice(i, i + 100); i += 100;
      shTrim(320000);
      withShards(part.map(function (t) { return t.data; }).join('')).then(function () {
        if (P !== PAGE) return;
        part.forEach(function (t) { var s = t.data, tk = toks(s, CFG.color, CFG.ruby, t); if (tk.length) { plan.push([t, s, tk]); count(P, tk); } });
        setTimeout(chunk, 0);
      });
    })();
    function apply(j) {
      if (P !== PAGE) return;
      // The line is drawn once the page has been read, and again only when the page has
      // doubled (an endless feed); words already answered keep their answer.
      if (j === 0 && (P.cut === null || P.n >= P.nAt * 2)) recut(P);
      for (var end = Math.min(j + 150, plan.length); j < end; j++) wrap(P, plan[j][0], plan[j][1], plan[j][2]);
      if (j < plan.length) return setTimeout(function () { apply(j); }, 0);
      P.busy = false; seenMarked(P);
      if (P.queue.length) { var q = P.queue; P.queue = []; pass(P, q); } else shTrim(15000);
    }
  }
  function watch() {
    if (mo || !window.MutationObserver) return;
    mo = new MutationObserver(function (ms) {
      var P = PAGE, add = [];
      if (!modes()) return;
      ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && n !== host && !n.closest('.jpn-w')) add.push(n); }); });
      if (!P) { if (add.some(function (n) { return JA.test(n.textContent || ''); })) annotateSoon(); return; }
      if (add.length) pass(P, add);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  function wrap(P, node, s, tk) {
    if (!node.parentNode || node.data !== s) return;
    var out = [], last = 0;
    function plain(a, b) { var t = document.createTextNode(s.slice(a, b)); P.done.add(t); out.push(t); }
    tk.forEach(function (x) {
      if (!x.el || !chosen(P, x.key)) return;
      var colour = CFG.color && !!x.e[3], rp = null;
      if (CFG.ruby && (P.rb[x.key] || 0) < 2) { rp = rubyParts(x.form, x.key, x.e[0]); if (rp) P.rb[x.key] = (P.rb[x.key] || 0) + 1; }
      if (!colour && !rp) return;
      var span = document.createElement('span');
      span.className = 'jpn-w' + (x.e[3] ? ' jpn-' + x.e[3] : '') + (colour ? '' : ' jpn-nc');
      span.setAttribute('data-jpn', x.key);
      if (rp) rp.forEach(function (sg) {
        if (!sg[1]) return span.appendChild(document.createTextNode(sg[0]));
        var rb = document.createElement('ruby'); rb.className = 'jpn-r'; rb.appendChild(document.createTextNode(sg[0]));
        var rt = document.createElement('rt'); rt.textContent = sg[1]; rb.appendChild(rt); span.appendChild(rb);
      });
      else span.textContent = x.form;
      if (x.i > last) plain(last, x.i);
      out.push(span); last = x.i + x.len;
    });
    if (!last) return;
    if (last < s.length) plain(last, s.length);
    var frag = document.createDocumentFragment(); out.forEach(function (n) { frag.appendChild(n); });
    node.parentNode.replaceChild(frag, node);
  }
  function unwrap(sp) {
    var t = ''; sp.childNodes.forEach(function (c) { t += c.nodeName === 'RUBY' ? c.firstChild.data : c.textContent; });
    var tn = document.createTextNode(t); if (PAGE) PAGE.done.add(tn);
    sp.replaceWith(tn);
  }
  // One word off the page (the reader said they know it).
  function unmark(k) {
    if (PAGE) PAGE.dec[k] = false;
    document.querySelectorAll('span.jpn-w').forEach(function (sp) { if (sp.getAttribute('data-jpn') === k) unwrap(sp); });
  }
  function unannotate() {
    PAGE = null;
    document.querySelectorAll('span.jpn-w').forEach(unwrap);
    document.body.normalize();
  }

  // ─── The popup's page line: how many words, which levels, how many probably unknown ───
  function stats(P, on) {
    // unk: how many of the words the reader is expected not to know (the scores are
    // chances); above: words clearly over their level — a fifth of the page makes it hard.
    var lv = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0, x: 0 }, unk = 0, above = 0, marked = 0, c = hctx();
    Object.keys(P.cnt).forEach(function (k) {
      var n = P.cnt[k], l = P.ent[k][3], s = scoreOf(P, k, c);
      lv[l in lv ? l : 'x'] += n;
      unk += n * Math.min(1, s); if (s >= 0.7) above += n;
      if (on && P.ecnt[k] && chosen(P, k)) marked += P.ecnt[k];
    });
    return { n: P.n, lv: lv, unk: Math.round(unk), hard: P.n > 0 && above / P.n > 0.2, marked: marked, on: on, auto: CFG.auto, pct: CFG.pct, host: location.hostname, off: offHere() };
  }
  // The same count without touching the page (page modes off).
  function survey(done) {
    loadDict().then(function () {
      var P = newPage(), nodes = [], i = 0;
      textNodes(document.body, P, nodes);
      (function chunk() {
        if (i >= nodes.length) { shTrim(15000); return done(stats(P, false)); }
        var part = nodes.slice(i, i + 200); i += 200;
        shTrim(320000);
        withShards(part.map(function (t) { return t.data; }).join('')).then(function () { part.forEach(function (t) { count(P, toks(t.data, true, true, t)); }); setTimeout(chunk, 0); });
      })();
    });
  }
  chrome.runtime.onMessage.addListener(function (m, sender, reply) {
    if (!m || m.op !== 'page' || window !== window.top) return;
    readAcct();   // the popup is open: its line about the account is as of now
    if (!modes()) { survey(reply); return true; }
    // Marking may be under way (or about to start again after a setting changed): answer when it is done.
    (function wait(n) {
      var P = PAGE;
      if (P && P.cut !== null && !P.busy) return reply(stats(P, true));
      if (n > 50) return P ? reply(stats(P, P.cut !== null)) : survey(reply);
      setTimeout(function () { wait(n + 1); }, 100);
    })(0);
    return true;
  });

  // ─── On jpnotes.dev: hand the saved words to the site's word list ───
  function onSite() { return TOPF && (location.hostname === 'jpnotes.dev' || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === '8765')); }   // the page itself, not a frame of it elsewhere
  // The site's own pages can tell the extension is here (the /extension/ page shows "installed",
  // the welcome page its guide). Only on jpnotes.dev; no other site can see the extension.
  if (onSite()) try { document.documentElement.setAttribute('data-jpext', chrome.runtime.getManifest().version); } catch (e) {}
  // The other way round: which words the site's list holds (1 learning, 2 mastered), for
  // hint.js — read when a site page opens and again when it is left. Nothing is sent.
  function pullSite() {
    if (!onSite()) return;
    function read() {
      var s = null, S = {};
      try { s = JSON.parse(localStorage.getItem('jp_quiz_v1')); } catch (e) {}
      var W = (s && s.words) || {};
      Object.keys(W).sort().forEach(function (k) { if (W[k] && W[k].t > 0) S[k] = W[k].ok ? 2 : 1; });
      var old = {}; Object.keys(SITE).sort().forEach(function (k) { old[k] = SITE[k]; });
      if (JSON.stringify(S) === JSON.stringify(old)) return;
      SITE = S; try { chrome.storage.local.set({ site: S }); } catch (e) {}
    }
    read();
    window.addEventListener('pagehide', read);
  }
  // Whether the reader is signed in on the site: yes or no, for the popup's line saying
  // whether saved words follow an account to other devices. Only that — not the address,
  // not the session; kept in local storage, never sent. Read when a site page opens, when
  // it is left, when another tab signs in or out, and when the popup asks about this page.
  var ACCT = null;
  function readAcct() {
    if (!onSite()) return;
    var a = null; try { a = JSON.parse(localStorage.getItem('jp_acct')); } catch (e) {}
    var v = a && a.token ? 1 : 0;
    if (v === ACCT) return;
    ACCT = v; try { chrome.storage.local.set({ acct: v }); } catch (e) {}
  }
  if (onSite()) {
    window.addEventListener('storage', function (ev) { if (!ev.key || ev.key === 'jp_acct') readAcct(); });
    window.addEventListener('pagehide', readAcct);
    document.addEventListener('visibilitychange', readAcct);
  }
  function mergeIntoSite() {
    if (!onSite()) return;
    var pend = Object.keys(SAVED).filter(function (k) { return SAVED[k].t > 0 && !SAVED[k].done; });
    if (!pend.length) return;
    var K = 'jp_quiz_v1', s = null;
    try { s = JSON.parse(localStorage.getItem(K)); } catch (e) {}
    if (!s || s.v !== 1) s = { v: 1, answers: {}, review: {}, reported: [], session: null, days: {}, prefs: {}, mock: {}, cards: {}, cardDays: {}, words: {} };
    s.words = s.words || {};
    var zhPage = /^\/zh\//.test(location.pathname) || document.documentElement.getAttribute('data-force-lang') === 'zh';
    var n = 0, now = Date.now(), W = Object.assign({}, SAVED);
    pend.forEach(function (k) {
      var x = W[k], have = s.words[k];
      if (!(have && have.t > 0)) {
        s.words[k] = { t: now, a: x.t, q: '', r: x.r || '', m: (zhPage ? x.zh || x.en : x.en || x.zh) || '', k: 0, due: now, lv: x.lv || '', src: 'ext:' + (x.src || '') };
        n++;
      }
      W[k] = Object.assign({}, x, { done: now });
    });
    try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) { return; }
    SAVED = W; chrome.storage.local.set({ words: W });
    // site/settings-modal.js listens: reloads the practice app's state and syncs the account.
    window.postMessage({ jpext: 1, op: 'words', n: n }, location.origin);
  }
})();
