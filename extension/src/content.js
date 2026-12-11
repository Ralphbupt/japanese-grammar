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
 * Nothing leaves the browser: no analytics, no page text or address is sent. */
(function () {
  if (window.__jpnExt) return;
  window.__jpnExt = 1;
  var JA = /[぀-ヿ㐀-鿿豈-﫿々〆ヶ]/, KANJI = /[㐀-鿿豈-﫿々]/;
  var DICT = null, QIDX = {}, EX = {}, LVX = { w: {}, k: {} }, dictP = null;
  // auto / pct: how much of a page is marked; me: the level the reader is studying for
  // ('' = the old "from" setting, N3 for a new install).
  // key: '' = look up on hover, or 'shift' / 'alt' / 'ctrl' = only while that key is held;
  // off: host names where the extension does nothing.
  var CFG = { on: true, lang: window.jpnLangOf(navigator.language), color: false, ruby: false, from: 'N3', auto: true, pct: 20, me: '', key: '', off: [] };
  function offHere() { return (CFG.off || []).indexOf(location.hostname) >= 0; }
  var SAVED = {}, HIST = {};
  // For hint.js: words marked "I know it", the site's word list (1 learning, 2 mastered),
  // and per word [lookups, day of the last one, days seen marked since, last day seen].
  var KNOWN = {}, SITE = {}, MEM = {};
  // The full dictionary (JMdict + core) lives in the service worker's IndexedDB, in 256
  // shards by first character (background.js); a page asks for the shards it needs.
  // Until they are downloaded, lookups use the bundled core (JLPT words only).
  var SH = {}, shP = {};
  function bucket(ch) { return (ch.codePointAt(0) % 256).toString(16).padStart(2, '0'); }
  function shard(b) {
    if (b in SH) return Promise.resolve(SH[b]);
    return shP[b] || (shP[b] = new Promise(function (res) {
      try { chrome.runtime.sendMessage({ op: 'shard', b: b }, function (v) { void chrome.runtime.lastError; if (v) SH[b] = v; delete shP[b]; res(v || null); }); }
      catch (e) { res(null); }
    }));
  }
  // A full-dictionary word that is in the community JLPT list gets its level here (lv.json:
  // the downloaded dictionary carries levels only for the core words).
  function getter(k) {
    var sh = SH[bucket(k)], v = sh ? sh[k] : undefined;
    if (v === undefined) v = DICT[k];
    if (Array.isArray(v) && !v[3] && LVX.w[k]) v[3] = 'N' + LVX.w[k];
    return v;
  }
  function withShards(text) {
    var bs = {}; for (var i = 0; i < text.length; i++) if (JA.test(text[i])) bs[bucket(text[i])] = 1;
    return Promise.all(Object.keys(bs).map(shard));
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
    return dictP || (dictP = Promise.all([getJson('dict.json'), getJson('qidx.json'), getJson('ex.json'), getJson('lv.json')]).then(function (a) {
      if (!a[0] || !a[1] || !a[2] || !a[3]) dictP = null;   // ask again on the next lookup
      DICT = a[0] || DICT || {}; QIDX = a[1] || QIDX; EX = a[2] || EX; if (a[3] && a[3].w && a[3].k) LVX = a[3]; return DICT;
    }));
  }
  chrome.storage.sync.get(CFG, function (o) { CFG = o; loadLang(); if (modes()) annotateSoon(); });
  chrome.storage.local.get({ words: {}, hist: {}, known: {}, site: {}, mem: {} }, function (o) {
    SAVED = o.words || {}; HIST = o.hist || {}; KNOWN = o.known || {}; SITE = o.site || {}; MEM = o.mem || {};
    mergeIntoSite(); pullSite();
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
    ':host{all:initial}.c{font:14px/1.5 -apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Hiragino Sans","PingFang SC","Microsoft YaHei",sans-serif;max-width:340px;min-width:200px;background:#1d1f24;color:#e8e8ea;border:1px solid #33363d;border-radius:10px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.3)}' +
    '.h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.w{font-size:20px;font-weight:600}.r{color:#a9acb3}.lv{font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;color:#16203a;background:#dfe3ea}.lv.N5{background:#b9ecd0}.lv.N4{background:#b8dcff}.lv.N3{background:#ffe072}.lv.N2{background:#ffbe94}.lv.N1{background:#dcc2ff}.lv.est{background:transparent;color:#a9acb3;border:1px solid #4a4e57}' +
    '.sp{border:0;padding:0 2px;cursor:pointer;background:none;color:inherit;opacity:.7;display:inline-flex;align-self:center}.sp:hover{opacity:1}.sp svg{display:block}' +
    '.m{margin:6px 0 6px;color:#d6d7da}.ex{margin:0 0 8px;padding-left:8px;border-left:2px solid #3b4250;font-size:13px}.ex .j{color:#e8e8ea}.ex .t{color:#9aa0a8}' +
    '.q{font-size:12px;margin:0 0 8px}.q a{color:#8fb3ff;text-decoration:none}.q a:hover{text-decoration:underline}' +
    '.f{display:flex;align-items:center;justify-content:space-between;gap:8px}.sv{font:inherit;font-size:13px;padding:3px 10px;border-radius:7px;border:1px solid #4a4e57;background:transparent;color:#e8e8ea;cursor:pointer}.sv.on{background:#e8e8ea;color:#1d1f24;border-color:#e8e8ea}' +
    '.s{font-size:11px;color:#8a8d94}.s a{color:#8fb3ff;text-decoration:none}.g{display:flex;align-items:center;gap:4px}.kn{font:inherit;font-size:12px;border:0;background:none;color:#a9acb3;cursor:pointer;padding:3px 5px;border-radius:6px}.kn:hover{text-decoration:underline}.kn.on{color:#7fd19b}' +
    '@media (prefers-color-scheme:light){.c{background:#fff;color:#1f2329;border-color:#dcdfe5;box-shadow:0 8px 24px rgba(0,0,0,.12)}.r{color:#5f6672}.m{color:#30353d}.ex{border-color:#dcdfe5}.ex .j{color:#1f2329}.ex .t{color:#6b7280}.q a,.s a{color:#2463d6}.sv{border-color:#c9cdd4;color:#1f2329}.lv.est{color:#5f6672;border-color:#c9cdd4}.sv.on{background:#2463d6;color:#fff;border-color:#2463d6}.s{color:#7a808a}.kn{color:#5f6672}.kn.on{color:#1f7a45}}' +
    '</style><div class="c"><div class="h"><span class="w"></span><span class="r"></span><span class="lv"></span><button type="button" class="sp"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg></button></div><div class="m"></div><div class="ex"></div><div class="q"></div><div class="f"><span class="g"><button type="button" class="sv"></button><button type="button" class="kn"></button></span><span class="s"></span></div></div>';
  var $ = function (sel) { return root.querySelector(sel); };
  (document.body || document.documentElement).appendChild(host);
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
  $('.sp').addEventListener('click', function () { if (cur) say(cur.e[0] || cur.key); });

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
  function render() {
    if (!cur) return;
    var e = cur.e, k = cur.key, saved = SAVED[k] && SAVED[k].t > 0;
    $('.w').textContent = k;
    $('.r').textContent = e[0] && e[0] !== k ? e[0] : '';
    // e[4]: level estimated from our question banks (word not in the community JLPT list)
    $('.lv').textContent = e[3] ? (e[4] ? L('est') + e[3] : e[3]) : '';
    $('.lv').className = 'lv' + (e[4] ? ' est' : e[3] ? ' ' + e[3] : '');
    $('.sp').title = L('play'); $('.sp').setAttribute('aria-label', L('play'));
    $('.lv').title = e[4] ? L('estTip') : L('lvTip');
    $('.lv').style.display = e[3] ? '' : 'none';
    $('.m').textContent = meaning(k, e);
    var x = EX[k];
    $('.ex').style.display = x ? '' : 'none';
    if (x) {
      var tr = CFG.lang === 'zh' ? x[1] : CFG.lang === 'zh-TW' ? EXL[k] || x[1] : x[2] || x[1];
      $('.ex').innerHTML = '<div class="j">' + esc(x[0]) + '</div><div class="t">' + esc(tr || '') + '</div>';
    }
    var q = QIDX[k];
    $('.q').style.display = q ? '' : 'none';
    if (q) $('.q').innerHTML = '<a href="' + site() + q[0] + '-practice/?utm_source=ext&utm_medium=card#q=' + encodeURIComponent(q[1]) + '" target="_blank" rel="noopener">' + esc(L('practice', { n: q[2], lv: q[0].toUpperCase(), q: q[2] === 1 ? 'question uses' : 'questions use' })) + '</a>';
    var b = $('.sv');
    b.textContent = saved ? L('saved') : L('save');
    b.classList.toggle('on', !!saved);
    $('.s').innerHTML = saved ? L('savedNote', { a: '<a href="' + site() + 'words/?utm_source=ext&utm_medium=card" target="_blank">', '/a': '</a>' }) : 'jpnotes.dev';
    // "I know it": the word is never marked again (a saved word is one being learned: no button).
    var kn = $('.kn'), known = !!KNOWN[k];
    kn.style.display = saved ? 'none' : '';
    kn.textContent = known ? L('knowOn') : L('know'); kn.title = L('knowTip');
    kn.classList.toggle('on', known);
  }
  $('.kn').addEventListener('click', function () {
    if (!cur) return;
    var k = cur.key, K = Object.assign({}, KNOWN);
    if (K[k]) delete K[k]; else { K[k] = Date.now(); unmark(k); }
    KNOWN = K; chrome.storage.local.set({ known: K }); render();
  });
  $('.sv').addEventListener('click', function () {
    if (!cur) return;
    var k = cur.key, e = cur.e, W = Object.assign({}, SAVED), n = Date.now();
    if (W[k] && W[k].t > 0) W[k] = { t: -n };
    else W[k] = { t: n, r: e[0] !== k ? e[0] : '', zh: e[1], en: e[2], m: meaning(k, e), lang: CFG.lang, lv: e[3], src: location.hostname.slice(0, 40) };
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

  function place(x, y) {
    host.style.display = 'block';
    var r = host.getBoundingClientRect(), w = r.width, h = r.height;
    var left = Math.min(x, innerWidth - w - 8), top = y + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, y - h - 30);
    host.style.left = Math.max(8, left) + 'px'; host.style.top = top + 'px';
  }
  function hide() { host.style.display = 'none'; cur = null; mark(null); }
  function hideSoon() { clearTimeout(hideTimer); hideTimer = setTimeout(function () { if (!overCard) hide(); }, 300); }

  // ─── Hover ───
  var timer = null, lastKey = '', px = -1, py = -1;
  var KEYS = { shift: 'Shift', alt: 'Alt', ctrl: 'Control' };
  document.addEventListener('mousemove', function (ev) {
    px = ev.clientX; py = ev.clientY;
    if (!CFG.on || offHere() || overCard || ev.buttons) return;
    clearTimeout(timer);
    // With a key chosen, nothing pops up unless it is held; a card already up goes when the pointer moves on.
    if (CFG.key && !ev[CFG.key + 'Key']) { if (cur) hideSoon(); return; }
    var x = px, y = py;
    timer = setTimeout(function () { look(x, y); }, 120);
  }, { passive: true });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') return hide();
    // The key pressed with the pointer already resting on a word.
    if (CFG.on && CFG.key && ev.key === KEYS[CFG.key] && !ev.repeat && px >= 0 && !overCard && !offHere()) look(px, py);
  });
  document.addEventListener('scroll', function () { if (cur && !overCard) hide(); }, { passive: true, capture: true });

  // The text from the pointer on: the rest of this text node, then following text
  // in the same block (an annotation splits a word over nodes), up to 16 chars.
  function textFrom(node, off) {
    var s = node.data.slice(off), n = node;
    var block = node.parentElement && node.parentElement.closest('p,div,li,td,th,h1,h2,h3,h4,h5,h6,dd,dt,blockquote,section,article,body');
    while (s.length < 16 && block) {
      n = nextText(n, block);
      if (!n) break;
      s += n.data;
    }
    return s.slice(0, 16);
  }
  function nextText(n, block) {
    var w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, { acceptNode: function (t) { return t.parentElement && t.parentElement.closest('rt,rp') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    w.currentNode = n;
    return w.nextNode();
  }
  function look(x, y) {
    var pos = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
    var node = pos && pos.startContainer, off = pos ? pos.startOffset : 0;
    if (!node || node.nodeType !== 3) return hideSoon();
    var el = node.parentElement;
    if (!el || el.closest('input,textarea,[contenteditable=""],[contenteditable="true"],rt,rp')) return hideSoon();
    var text = node.data;
    // caretRangeFromPoint gives the gap nearest the pointer: step back if the pointer is on the char before it.
    if (off > 0 && off <= text.length) {
      var probe = document.createRange(); probe.setStart(node, off - 1); probe.setEnd(node, off);
      var br = probe.getBoundingClientRect();
      if (x >= br.left && x <= br.right && y >= br.top && y <= br.bottom) off--;
    }
    if (!JA.test(text[off] || '')) return hideSoon();
    if (!CFG.key && zhPage() && !jaMask(node)(off)) return hideSoon();   // Chinese text; with a lookup key held the reader asked for it
    var one = document.createRange(); one.setStart(node, off); one.setEnd(node, Math.min(off + 1, text.length));
    var b1 = one.getBoundingClientRect();
    if (x < b1.left - 2 || x > b1.right + 2 || y < b1.top - 2 || y > b1.bottom + 2) return hideSoon();
    var from = textFrom(node, off);
    loadDict().then(function () { return withShards(from[0]); }).then(function () {
      var hit = window.jpnLookup(getter, from);
      if (!hit || afterNumber(text, off, hit.len)) return hideSoon();
      clearTimeout(hideTimer);
      var range = document.createRange(); range.setStart(node, off); range.setEnd(node, Math.min(off + hit.len, text.length));
      mark(range);
      var same = cur && cur.key === hit.key && host.style.display === 'block';
      cur = hit; loadLang().then(render); render(); remember(hit.key); learnSoon(hit.key);
      if (!same || lastKey !== hit.key + off) { var rb = range.getBoundingClientRect(); place(rb.left, rb.bottom); }
      lastKey = hit.key + off;
    });
  }

  // ─── Page modes: 标出级别 (colour by level) and 注音 (furigana) ───
  // A page is read first (every word, counted), then the words to mark are chosen —
  // the hardest for this reader until the share asked for is reached (hint.js) — and
  // only then is the page changed. Content added later is judged by the same line, and
  // a word keeps its answer for as long as the page lives.
  // Furigana goes over the kanji part only: the dictionary form's kana tail (送り仮名)
  // is stripped from its reading (食べる / たべる → 食 / た), and the surface form's
  // leading kanji run gets that reading. A word gets furigana the first two times it
  // appears on a page; the underline every time.
  function rubyParts(form, key, reading) {
    if (!reading || !KANJI.test(form)) return null;
    var k = key, r = reading;
    while (k.length && r.length && k[k.length - 1] === r[r.length - 1] && !KANJI.test(k[k.length - 1])) { k = k.slice(0, -1); r = r.slice(0, -1); }
    if (!k || !r || !form.startsWith(k)) {
      var m = form.match(/^[㐀-鿿豈-﫿々]+/);
      if (!m || m[0] !== k) return null;
    }
    return [k, r, form.slice(k.length)];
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
    annT = setTimeout(function () { loadDict().then(function () { if (!modes()) return; if (!PAGE) PAGE = newPage(); pass(PAGE, [document.body]); watch(); }); }, 300);
  }
  function textNodes(rootEl, P, out) {
    var w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, { acceptNode: function (t) {
      if (!JA.test(t.data) || P.done.has(t)) return NodeFilter.FILTER_REJECT;
      var p = t.parentElement;
      if (!p || p.closest(SKIP) || p.closest('.jpn-w') || host.contains(p)) return NodeFilter.FILTER_REJECT;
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
  var KANA = /[ぁ-ゖァ-ヺ]/, BRK = /[\s、。，．,.!?！？：；:;「」『』（）()\[\]【】…—\/|・]/, INLINE = /^(A|B|I|EM|STRONG|SPAN|MARK|U|FONT|SMALL|RUBY|RB|CODE)$/, zhMemo = { at: 0, v: false };
  function zhPage() {
    var now = Date.now();
    if (now - zhMemo.at < 20000) return zhMemo.v;
    var lang = (document.documentElement.getAttribute('lang') || '').toLowerCase(), v;
    if (/^zh/.test(lang)) v = true;
    else if (/^ja/.test(lang)) v = false;
    else {
      var t = ((document.body && document.body.textContent) || '').slice(0, 30000), han = (t.match(/[一-鿿]/g) || []).length;
      v = han >= 200 && (t.match(/[ぁ-ゖァ-ヺ]/g) || []).length < han * 0.15;
    }
    zhMemo = { at: now, v: v };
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
  // For one text node of a Chinese page: is the character at k in a Japanese clause?
  function jaMask(node) {
    var p = node.parentElement, l = p && p.closest('[lang]');
    if (l && /^ja/i.test(l.getAttribute('lang') || '')) return function () { return true; };
    var s = node.data, cl = [], a = 0;
    for (var i = 0; i <= s.length; i++) {
      if (i < s.length && !BRK.test(s[i])) continue;
      if (i > a) cl.push([a, i, KANA.test(s.slice(a, i)) || (i === s.length && KANA.test(edge(node, 1))) || (a === 0 && KANA.test(edge(node, -1)))]);
      a = i + 1;
    }
    return function (k) { for (var n = 0; n < cl.length; n++) if (k >= cl[n][0] && k < cl[n][1]) return cl[n][2]; return false; };
  }
  // A single kanji right after a number is a counter or a date part (1日 にち, 3人 にん):
  // its reading differs from the word alone, so it is neither marked nor looked up.
  var NUM = /[0-9０-９一二三四五六七八九十百千万何数]/;
  function afterNumber(s, i, len) { return len === 1 && i > 0 && NUM.test(s[i - 1]); }
  // The words of one piece of text. A kana-only match with no JLPT level is left out
  // altogether: です, なので, a wrong cut across two words — grammar and noise, not
  // vocabulary. el: could be marked under these modes — a levelled word when levels are
  // shown, a form with kanji when furigana is on (a word with no level gets furigana but
  // no colour).
  function toks(s, colour, ruby, node) {
    var out = [], i = 0, ja = node && zhPage() ? jaMask(node) : null;
    while (i < s.length) {
      if (!JA.test(s[i]) || (ja && !ja(i))) { i++; continue; }
      var hit = window.jpnLookup(getter, s.slice(i, i + 16));
      if (!hit || afterNumber(s, i, hit.len)) { i++; continue; }
      var form = s.slice(i, i + hit.len);
      if (hit.e[3] || KANJI.test(hit.key)) out.push({ i: i, len: hit.len, key: hit.key, e: hit.e, form: form, el: (colour && !!hit.e[3]) || (ruby && KANJI.test(form)) });
      i += hit.len;
    }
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
      if (P.queue.length) { var q = P.queue; P.queue = []; pass(P, q); }
    }
  }
  function watch() {
    if (mo || !window.MutationObserver) return;
    mo = new MutationObserver(function (ms) {
      var P = PAGE, add = [];
      if (!P || !modes()) return;
      ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && n !== host && !n.closest('.jpn-w')) add.push(n); }); });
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
      if (rp) { var rb = document.createElement('ruby'); rb.className = 'jpn-r'; rb.appendChild(document.createTextNode(rp[0])); var rt = document.createElement('rt'); rt.textContent = rp[1]; rb.appendChild(rt); span.appendChild(rb); if (rp[2]) span.appendChild(document.createTextNode(rp[2])); }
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
        if (i >= nodes.length) return done(stats(P, false));
        var part = nodes.slice(i, i + 200); i += 200;
        withShards(part.map(function (t) { return t.data; }).join('')).then(function () { part.forEach(function (t) { count(P, toks(t.data, true, true, t)); }); setTimeout(chunk, 0); });
      })();
    });
  }
  chrome.runtime.onMessage.addListener(function (m, sender, reply) {
    if (!m || m.op !== 'page' || window !== window.top) return;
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
  function onSite() { return location.hostname === 'jpnotes.dev' || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === '8765'); }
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
