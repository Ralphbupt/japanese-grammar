/* 生词本 → 加一个词 (2026-12-28, a reader on Threads: look a word up, then save it as a card oneself). #wb-add, above the list:
 * type a word as it stands in a text (kana, kanji, an inflected form) → what the dictionaries have, each with ＋; or write
 * reading and meaning oneself. Two dictionaries, both fetched on first use: quiz/dict.json (the words of the lessons and
 * questions, Chinese and English), then the browser extension's full one on the audio host (JMdict, English only) — one file
 * by the first character (H below = the hash in extension/build-jmdict.js). Saved like everywhere else: jpWords.save(),
 * src 'own'. GA word_find { n, full } (never the word itself), word_add { level, via: 'own', how: dict | full | own }. */
(function () {
  var box = document.getElementById('wb-add'); if (!box) return;
  var EN = (document.documentElement.lang || '').indexOf('zh') !== 0, FULL = 'https://audio.jpnotes.dev/ext/dict/';
  function t(z, e) { return EN ? e : z; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ev(n, p) { if (window.gaEvent) window.gaEvent(n, p); }
  var JA = /[\u3040-\u30ff\u3400-\u9fff々]/, D = null, dP = null, ixP = null, SH = {}, run = 0, hits = [], q = '', own = false, said = '', full = 0, sure = 0;
  var hira = function (s) { return s.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }); };
  var H = function (ch) { return (ch.codePointAt(0) % 256).toString(16).padStart(2, '0'); };
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  function script(u) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function load() {
    return dP || (dP = Promise.all([get('/quiz/dict.json'), window.jpnDeinflect ? 0 : script('/jpn-lookup.js').catch(function () {})])
      .then(function (a) { D = a[0]; }).catch(function (e) { dP = null; throw e; }));
  }
  function shard(ch) {
    var b = H(ch);
    // list.json = index.json under a name of its own: index.json is asked for by the extension only, whose users are counted by it
    ixP = ixP || get(FULL + 'list.json').catch(function (e) { ixP = null; throw e; });
    return SH[b] || (SH[b] = ixP.then(function (ix) { return ix.shards.indexOf(b) < 0 ? {} : get(FULL + ix.version + '/' + b + '.json'); }).catch(function (e) { delete SH[b]; throw e; }));
  }
  // The typed text and the dictionary forms it can come from (食べた → 食べる), as { form: 1 }
  function forms(w) {
    var o = {}; o[w] = 1;
    if (window.jpnDeinflect) try { window.jpnDeinflect(w).forEach(function (x) { o[typeof x === 'string' ? x : x[0] || x.w] = 1; }); } catch (e) {}
    return o;
  }
  function find(w) {
    var F = forms(w), h = hira(w), kana = !/[\u3400-\u9fff々]/.test(w), z = [], a = [], b = [], c = [];
    for (var k in D) {
      var e = D[k]; if (typeof e === 'string') continue;   // another spelling of an entry that is found by its reading
      var x = { k: k, r: e[0], m: e[EN ? 2 : 1], lv: e[3] || '', how: 'dict' };
      if (k === w) z.unshift(x);
      else if (hira(k) === h || (kana && hira(e[0] || '') === h)) z.push(x);
      else if (F[k] || (kana && F[e[0]])) a.push(x);
      else if (w.length > 1 && (k.indexOf(w) === 0 || (kana && hira(e[0] || '').indexOf(h) === 0))) b.push(x);
      else if (!kana && k.indexOf(w) >= 0) c.push(x);
    }
    sure = z.length + a.length; return z.concat(a, b, c).slice(0, 8);
  }
  function more(w, S) {
    var out = [], F = forms(w), have = {}; hits.forEach(function (x) { have[x.k] = 1; });
    var put = function (k, r, m, lv) { if (!k || !m || have[k]) return; have[k] = 1; out.push({ k: k, r: r, m: m, lv: lv || '', how: 'full' }); };
    Object.keys(F).forEach(function (f) {
      var e = S[f]; if (!e || !Array.isArray(e) || e[7]) return;   // [7]: a name
      put(e[6] || f, e[0], e[EN ? 2 : 1] || e[2], e[4] ? '' : e[3]);
      if (!/[\u3400-\u9fff々]/.test(f)) (e[8] || []).forEach(function (o) { put(o[0], f, o[1]); });
    });
    return out.slice(0, 5);
  }
  function has(k) { return jpWords.inList(jpRecord.read().words[k]); }
  function save(x) {
    var s = jpRecord.read();
    jpWords.save(s.words, x.k, { r: x.r && x.r !== x.k ? x.r : '', m: x.m, lv: x.lv || '', src: 'own' });
    jpRecord.save(s); if (window.jpSync && window.jpSync.changed) window.jpSync.changed();
    ev('word_add', { level: x.lv || '-', via: 'own', how: x.how });
    said = t('「' + x.k + '」已加入生词本。', '“' + x.k + '” is in your word list.');
    try { dispatchEvent(new Event('jp-words')); } catch (e) {}
  }
  var out;
  function draw(state) {
    var h = said ? '<p class="wa-said" role="status">' + esc(said) + '</p>' : '';
    if (q) {
      h += hits.length && state !== 'wait' ? '<ul class="wa-hits">' + hits.map(function (x, i) {
        var on = has(x.k);
        return '<li><div><b class="vw" lang="ja">' + esc(x.k) + '</b>' + (x.r && x.r !== x.k ? ' <span class="wa-r vw" lang="ja">' + esc(x.r) + '</span>' : '') + (x.lv ? ' <span class="wb-lv">' + esc(x.lv) + '</span>' : '') +
          '<div class="wa-m">' + esc(x.m) + '</div></div><button type="button" class="wb-btn' + (on ? '' : ' wb-primary') + '" data-i="' + i + '"' + (on ? ' disabled' : '') + '>' + (on ? t('已在生词本', 'In your list') : t('＋ 加入', '+ Add')) + '</button></li>';
      }).join('') + '</ul>' : '';
      if (state === 'wait') h += '<p class="wb-muted">' + t('查词典中…', 'Looking it up…') + '</p>';
      else if (state === 'off') h += '<p class="wb-muted">' + t('词典没有加载出来，可以稍后再试，或者自己写。', 'The dictionary did not load. Try again later, or write it yourself.') + '</p>';
      else if (state === 'ja') h += '<p class="wb-muted">' + t('请输入日语单词（假名或汉字）。', 'Type a Japanese word, in kana or kanji.') + '</p>';
      else if (!hits.length) h += '<p class="wb-muted">' + t('词典里没有「' + esc(q) + '」，可以自己写。', '“' + esc(q) + '” is not in the dictionary. You can write it yourself.') + '</p>';
      if (state !== 'wait' && state !== 'ja') {
        var f = hits[0] && (hits[0].k === q) ? hits[0] : null;
        h += own ? '<form class="wa-own"><label>' + t('单词', 'Word') + '<input name="k" lang="ja" maxlength="30" required value="' + esc(q) + '"></label><label>' + t('读音（可不填）', 'Reading (optional)') + '<input name="r" lang="ja" maxlength="40" value="' + esc(f && f.r || '') + '"></label><label class="wa-wide">' + t('意思', 'Meaning') + '<input name="m" maxlength="120" required value=""></label><button class="wb-btn wb-primary">' + t('加入生词本', 'Add to word list') + '</button></form>'
          : '<p class="wa-foot"><button type="button" class="wb-link" data-own>' + t('自己写读音和意思', 'Write the reading and meaning yourself') + '</button>' + (full ? '<small>' + t('英文释义来自 JMdict（EDRDG）', 'Some entries from JMdict (EDRDG)') + '</small>' : '') + '</p>';
      }
    }
    out.innerHTML = h;
  }
  function look(w) {
    var me = ++run; q = w; hits = []; own = false; full = 0; said = '';
    if (!w) return draw();
    if (!JA.test(w)) return draw('ja');
    draw('wait');
    load().then(function () { if (me !== run) return; hits = find(w); draw(sure ? 'more' : 'wait'); }, function () {}).then(function () {
      if (me !== run) return;
      var cs = {}; Object.keys(forms(w)).forEach(function (f) { cs[f[0]] = 1; });
      return shard(Object.keys(cs)[0]).then(function (S) { if (me !== run) return; var m = more(w, S); full = m.length; hits = sure ? hits.concat(m) : m.concat(hits); });   // what is on the screen already keeps its place
    }).then(function () { return ''; }, function () { return D ? '' : 'off'; }).then(function (st) { if (me === run && !own) { draw(st); ev('word_find', { n: hits.length, full: full }); } });
  }
  box.innerHTML = '<form class="wa-q" role="search"><input type="search" lang="ja" maxlength="30" enterkeyhint="search" autocomplete="off" aria-label="' + t('查一个词，加入生词本', 'Look up a word to add') + '" placeholder="' + t('查一个词，加入生词本', 'Look up a word to add') + '"><button class="wb-btn wb-primary">' + t('查词', 'Look up') + '</button></form><div class="wa-out" aria-live="polite"></div>';
  out = box.querySelector('.wa-out');
  var inp = box.querySelector('input'), tm = 0, ime = false;
  function go() { clearTimeout(tm); var w = inp.value.trim().replace(/\s+/g, ''); if (w !== q || !w) look(w); }
  function soon() { clearTimeout(tm); if (!ime) tm = setTimeout(go, 450); }
  inp.addEventListener('focus', function () { load().catch(function () {}); }, { once: true });
  inp.addEventListener('compositionstart', function () { ime = true; }); inp.addEventListener('compositionend', function () { ime = false; soon(); });
  inp.addEventListener('input', soon);
  box.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.className === 'wa-q') { if (!D) q = ''; return go(); }
    var v = function (n) { return f.elements[n].value.trim(); };
    if (!JA.test(v('k'))) { f.elements.k.focus(); return; }
    if (!v('m')) { f.elements.m.focus(); return; }
    var x = { k: v('k'), r: v('r'), m: v('m'), lv: (hits.filter(function (y) { return y.k === v('k'); })[0] || {}).lv, how: 'own' };
    own = false; save(x); inp.value = q = ''; hits = []; draw(); inp.focus();
  });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-own')) { own = true; said = ''; draw(); var m = out.querySelector('[name=m]'); if (m) m.focus(); }
    else if (b.hasAttribute('data-i')) { save(hits[+b.getAttribute('data-i')]); draw(); }
  });
})();
