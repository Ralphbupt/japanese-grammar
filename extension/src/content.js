/* jpnotes extension — JLPT hover dictionary + page marking, on any page.
 * Hover: rest the mouse on Japanese text; the longest JLPT word starting there is
 * marked and a card shows reading, meaning (中文 / English), level, 🔊 (the
 * browser's own Japanese voice), an example sentence, how many jpnotes practice
 * questions use the word (link), and ＋ 生词本.
 * Page modes (toolbar popup): 标出级别 underlines JLPT words in a colour per level,
 * 注音 adds furigana over their kanji — both from a chosen level up.
 * Saved words wait in chrome.storage.local; on jpnotes.dev (or the local build at
 * localhost:8765) they go into the site's own word list (localStorage jp_quiz_v1 →
 * words) and the page is told, so a signed-in reader's account syncs.
 * Nothing leaves the browser: no analytics, no page text or address is sent. */
(function () {
  if (window.__jpnExt) return;
  window.__jpnExt = 1;
  var JA = /[぀-ヿ㐀-鿿豈-﫿々〆ヶ]/, KANJI = /[㐀-鿿豈-﫿々]/;
  var LVN = { N5: 5, N4: 4, N3: 3, N2: 2, N1: 1 };
  var DICT = null, QIDX = {}, EX = {}, dictP = null;
  var CFG = { on: true, lang: window.jpnLangOf(navigator.language), color: false, ruby: false, from: 'N3' };
  var SAVED = {}, HIST = {};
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
  function getter(k) { var sh = SH[bucket(k)]; var v = sh ? sh[k] : undefined; return v !== undefined ? v : DICT[k]; }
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
    return dictP || (dictP = Promise.all([getJson('dict.json'), getJson('qidx.json'), getJson('ex.json')]).then(function (a) {
      if (!a[0] || !a[1] || !a[2]) dictP = null;   // ask again on the next lookup
      DICT = a[0] || DICT || {}; QIDX = a[1] || QIDX; EX = a[2] || EX; return DICT;
    }));
  }
  chrome.storage.sync.get(CFG, function (o) { CFG = o; loadLang(); if (CFG.color || CFG.ruby) annotateSoon(); });
  chrome.storage.local.get({ words: {}, hist: {} }, function (o) { SAVED = o.words || {}; HIST = o.hist || {}; mergeIntoSite(); });
  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area === 'sync') {
      var redo = false;
      Object.keys(ch).forEach(function (k) { if (k in CFG) { if (/^(color|ruby|from)$/.test(k) && CFG[k] !== ch[k].newValue) redo = true; CFG[k] = ch[k].newValue; } });
      if (ch.lang) loadLang().then(render);
      if (!CFG.on) hide();
      if (redo) { unannotate(); if (CFG.color || CFG.ruby) annotateSoon(); }
    }
    if (area === 'local') { if (ch.words) SAVED = ch.words.newValue || {}; if (ch.hist) HIST = ch.hist.newValue || {}; }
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
    '.h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.w{font-size:20px;font-weight:600}.r{color:#a9acb3}.lv{font-size:11px;font-weight:700;padding:1px 6px;border-radius:5px;color:#fff;background:#3b5b92}.lv.est{background:transparent;color:#a9acb3;border:1px solid #4a4e57}' +
    '.sp{border:0;padding:0 2px;font-size:15px;cursor:pointer;background:none;color:inherit;opacity:.75}.sp:hover{opacity:1}' +
    '.m{margin:6px 0 6px;color:#d6d7da}.ex{margin:0 0 8px;padding-left:8px;border-left:2px solid #3b4250;font-size:13px}.ex .j{color:#e8e8ea}.ex .t{color:#9aa0a8}' +
    '.q{font-size:12px;margin:0 0 8px}.q a{color:#8fb3ff;text-decoration:none}.q a:hover{text-decoration:underline}' +
    '.f{display:flex;align-items:center;justify-content:space-between;gap:8px}.sv{font:inherit;font-size:13px;padding:3px 10px;border-radius:7px;border:1px solid #4a4e57;background:transparent;color:#e8e8ea;cursor:pointer}.sv.on{background:#e8e8ea;color:#1d1f24;border-color:#e8e8ea}' +
    '.s{font-size:11px;color:#8a8d94}.s a{color:#8fb3ff;text-decoration:none}' +
    '@media (prefers-color-scheme:light){.c{background:#fff;color:#1f2329;border-color:#dcdfe5;box-shadow:0 8px 24px rgba(0,0,0,.12)}.r{color:#5f6672}.m{color:#30353d}.ex{border-color:#dcdfe5}.ex .j{color:#1f2329}.ex .t{color:#6b7280}.q a,.s a{color:#1f3a5f}.sv{border-color:#c9cdd4;color:#1f2329}.lv.est{color:#5f6672;border-color:#c9cdd4}.sv.on{background:#1f3a5f;color:#fff;border-color:#1f3a5f}.s{color:#7a808a}}' +
    '</style><div class="c"><div class="h"><span class="w"></span><span class="r"></span><span class="lv"></span><button type="button" class="sp" title="🔊">🔊</button></div><div class="m"></div><div class="ex"></div><div class="q"></div><div class="f"><button type="button" class="sv"></button><span class="s"></span></div></div>';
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
    '.jpn-N1{text-decoration-color:#d9534f}.jpn-N2{text-decoration-color:#e8912d}.jpn-N3{text-decoration-color:#3c9d5d}.jpn-N4{text-decoration-color:#3f7fd1}.jpn-N5{text-decoration-color:#9aa0a8}' +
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
    $('.lv').classList.toggle('est', !!e[4]);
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
    if (q) $('.q').innerHTML = '<a href="' + site() + q[0] + '-practice/#q=' + encodeURIComponent(q[1]) + '" target="_blank" rel="noopener">' + esc(L('practice', { n: q[2], lv: q[0].toUpperCase(), q: q[2] === 1 ? 'question uses' : 'questions use' })) + '</a>';
    var b = $('.sv');
    b.textContent = saved ? L('saved') : L('save');
    b.classList.toggle('on', !!saved);
    $('.s').innerHTML = saved ? L('savedNote', { a: '<a href="' + site() + 'words/" target="_blank">', '/a': '</a>' }) : 'jpnotes.dev';
  }
  $('.sv').addEventListener('click', function () {
    if (!cur) return;
    var k = cur.key, e = cur.e, W = Object.assign({}, SAVED), n = Date.now();
    if (W[k] && W[k].t > 0) W[k] = { t: -n };
    else W[k] = { t: n, r: e[0] !== k ? e[0] : '', zh: e[1], en: e[2], m: meaning(k, e), lang: CFG.lang, lv: e[3], src: location.hostname.slice(0, 40) };
    SAVED = W; chrome.storage.local.set({ words: W }); render();
  });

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
  var timer = null, lastKey = '';
  document.addEventListener('mousemove', function (ev) {
    if (!CFG.on || overCard || ev.buttons) return;
    clearTimeout(timer);
    var x = ev.clientX, y = ev.clientY;
    timer = setTimeout(function () { look(x, y); }, 120);
  }, { passive: true });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') hide(); });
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
      cur = hit; loadLang().then(render); render(); remember(hit.key);
      if (!same || lastKey !== hit.key + off) { var rb = range.getBoundingClientRect(); place(rb.left, rb.bottom); }
      lastKey = hit.key + off;
    });
  }

  // ─── Page modes: 标出级别 (colour by level) and 注音 (furigana), from CFG.from up ───
  // Furigana goes over the kanji part only: the dictionary form's kana tail (送り仮名)
  // is stripped from its reading (食べる / たべる → 食 / た), and the surface form's
  // leading kanji run gets that reading.
  function rubyParts(form, key, reading) {
    if (!reading || !KANJI.test(form)) return null;
    var k = key, r = reading;
    while (k.length && r.length && k[k.length - 1] === r[r.length - 1] && !KANJI.test(k[k.length - 1])) { k = k.slice(0, -1); r = r.slice(0, -1); }
    if (!k || !r || !form.startsWith(k)) {
      var m = form.match(/^[㐀-鿿豈-﫿々]+/);
      if (!m || m[0] !== k) return null;
    }
    return [k, r, form.slice(k.length)];
  }
  var SKIP = 'script,style,noscript,textarea,input,select,code,pre,rt,rp,ruby,svg,math,[contenteditable=""],[contenteditable="true"]';
  var annotating = false, mo = null, annT = null;
  function annotateSoon() { clearTimeout(annT); annT = setTimeout(function () { loadDict().then(function () { annotate(document.body); }); }, 300); }
  function annotate(rootEl) {
    if (!rootEl || !(CFG.color || CFG.ruby)) return;
    annotating = true;
    var min = LVN[CFG.from] || 3, todo = [];
    var w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, { acceptNode: function (t) {
      if (!JA.test(t.data)) return NodeFilter.FILTER_REJECT;
      var p = t.parentElement;
      if (!p || p.closest(SKIP) || p.closest('.jpn-w') || host.contains(p)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    } });
    for (var t = w.nextNode(); t; t = w.nextNode()) todo.push(t);
    var i = 0;
    (function chunk() {
      if (i >= todo.length) { annotating = false; return; }
      var part = todo.slice(i, i + 100); i += 100;
      withShards(part.map(function (t) { return t.data; }).join('')).then(function () {
        annotating = true;
        part.forEach(function (t) { one(t, min); });
        setTimeout(chunk, 0);
      });
    })();
    if (!mo && window.MutationObserver) {
      mo = new MutationObserver(function (ms) {
        if (annotating || !(CFG.color || CFG.ruby)) return;
        ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && n !== host && !n.classList.contains('jpn-w')) annotate(n); }); });
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }
  // A single kanji right after a number is a counter or a date part (1日 にち, 3人 にん):
  // its reading differs from the word alone, so it is neither marked nor looked up.
  var NUM = /[0-9０-９一二三四五六七八九十百千万何数]/;
  function afterNumber(s, i, len) { return len === 1 && i > 0 && NUM.test(s[i - 1]); }
  function one(node, min) {
    var s = node.data, out = [], last = 0, i = 0, any = false;
    while (i < s.length) {
      if (!JA.test(s[i])) { i++; continue; }
      var hit = window.jpnLookup(getter, s.slice(i, i + 16));
      if (!hit || afterNumber(s, i, hit.len)) { i++; continue; }
      // A word with no JLPT level (JMdict only) counts as harder than N1: furigana yes, colour no.
      var lv = hit.e[3] ? LVN[hit.e[3]] || 5 : 0, colour = CFG.color && !!hit.e[3];
      if (lv <= min && (colour || (CFG.ruby && KANJI.test(s.slice(i, i + hit.len))))) {
        var form = s.slice(i, i + hit.len), span = document.createElement('span');
        span.className = 'jpn-w' + (hit.e[3] ? ' jpn-' + hit.e[3] : '') + (colour ? '' : ' jpn-nc');
        var rp = CFG.ruby ? rubyParts(form, hit.key, hit.e[0]) : null;
        if (rp) { var rb = document.createElement('ruby'); rb.className = 'jpn-r'; rb.appendChild(document.createTextNode(rp[0])); var rt = document.createElement('rt'); rt.textContent = rp[1]; rb.appendChild(rt); span.appendChild(rb); if (rp[2]) span.appendChild(document.createTextNode(rp[2])); }
        else span.textContent = form;
        if (i > last) out.push(document.createTextNode(s.slice(last, i)));
        out.push(span); last = i + hit.len; any = true;
      }
      i += hit.len;
    }
    if (!any || !node.parentNode) return;
    if (last < s.length) out.push(document.createTextNode(s.slice(last)));
    var frag = document.createDocumentFragment(); out.forEach(function (n) { frag.appendChild(n); });
    node.parentNode.replaceChild(frag, node);
  }
  function unannotate() {
    annotating = true;
    document.querySelectorAll('span.jpn-w').forEach(function (sp) {
      var t = ''; sp.childNodes.forEach(function (c) { t += c.nodeName === 'RUBY' ? c.firstChild.data : c.textContent; });
      sp.replaceWith(document.createTextNode(t));
    });
    document.body.normalize();
    annotating = false;
  }

  // ─── On jpnotes.dev: hand the saved words to the site's word list ───
  function mergeIntoSite() {
    var siteHost = location.hostname === 'jpnotes.dev' || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === '8765');
    if (!siteHost) return;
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
