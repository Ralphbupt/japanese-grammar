// 繁體中文 (2026-12-27): the Chinese pages shown in Taiwan's characters. Nothing is published twice: the page stays as it
// is, this script (fetched only by a reader who chose 繁體, or whose browser says zh-TW / zh-HK) changes its texts, and
// those that scripts add later. TRAD_DICT is put in front by build/frame/trad.js; tools/trad-dict.js writes it.
//
// Japanese must stay as it is (国 学 会 are Japanese too). Never touched: ruby, dotted words, text boxes. In a clause
// with kana or inside lang="ja", only a run of characters holding one that Japanese never writes (说 这 门). In 「」 without kana and in a
// data-ja line the same. A run holding a character that Simplified Chinese doesn't write (議 渋 験) is Japanese. Everything else on a Chinese page is Chinese.
// window.jpTrad = { on(), set(on), text(s): a string for a picture or the clipboard, fold(s): for searching }
(function () {
  var L = TRAD_DICT.split('\n'), C = {}, W = {}, BOTH = {}, MAX = 2, active = false, was = new WeakMap(), attrs = new WeakMap(), html = document.documentElement;
  L[0].split('|').forEach(function (x) { var p = x.split(' '); C[p[0]] = p[1]; });
  L[1].split('|').forEach(function (x) { var i = x.indexOf(' '), k = x.slice(0, i); W[k] = x.slice(i + 1); if (k.length > MAX) MAX = k.length; });
  L[2].split('').forEach(function (c) { BOTH[c] = 1; });
  function conv(s) {
    var o = '', i = 0, n, w;
    while (i < s.length) {
      for (n = Math.min(MAX, s.length - i), w = undefined; n > 1; n--) if ((w = W[s.substr(i, n)]) !== undefined) break;
      if (n > 1) { o += w; i += n; } else { o += C[s[i]] || s[i]; i++; }
    }
    return o;
  }
  var HAN = /[\u3400-\u9fff]+/g, KANA = /[ぁ-ゖァ-ヺ]/, CLAUSE = /[^\s、。，．,!?！？：；:;「」『』（）()\[\]【】…—\/|・·]+/g;
  function only(s) { for (var i = 0; i < s.length; i++) if (C[s[i]] && !BOTH[s[i]]) return true; return /[你您她们吗呢吧]|没有|小写的|写着|只能/.test(s); }
  // The characters of Simplified Chinese (GB 2312), read from the browser's own decoder.
  var GB = {};
  try { var b = [], h, l; for (h = 0xb0; h < 0xf8; h++) for (l = 0xa1; l < 0xff; l++) b.push(h, l); new TextDecoder('gbk').decode(new Uint8Array(b)).split('').forEach(function (c) { GB[c] = 1; }); } catch (e) { GB = null; }
  var KEEP = /^(株式会社|短期滞在|大学院)$/;
  function foreign(r) { if (KEEP.test(r)) return true; if (GB) for (var i = 0; i < r.length; i++) if (!GB[r[i]]) return true; return false; }
  // Words of Chinese spelled with shared characters only, beside kana or in 「」: 学会て形后, 「不会」.
  var HINT = /后|里|几|之|没有|不|已|最|很|更|礼貌|敬体|推断|依据|特点|考点|[称据]用|改写|会唱|学会|学完|看起|来表示|随意|尽管|本来是|^的|^或|附加|常与/;
  // ja = the text may be Japanese even without kana (a quoted word, an example line)
  function text(s, ja) {
    if (!s || !/[\u3400-\u9fff]/.test(s)) return s;
    return s.replace(CLAUSE, function (c, at) {
      var q = s[at - 1], shy = ja || KANA.test(c) || ((q === '「' || q === '『') && /[」』]/.test(s[at + c.length] || ''));
      return c.replace(HAN, function (r) { return only(r) || (!foreign(r) && (!shy || (!ja && HINT.test(r)))) ? conv(r) : r; });
    });
  }
  function skip(el) {
    if (!el || el.closest('script,style,textarea,ruby,.q-w,.q-wchip,noscript,[data-trad="no"],[contenteditable="true"]')) return 1;
    var l = el.closest('[lang]'), v = l && l !== html ? l.getAttribute('lang') : '';
    return /^en/i.test(v) ? 1 : /^ja/i.test(v) ? 2 : 0;
  }
  function node(n) {
    var s = n.data, o = was.get(n), el = n.parentElement; if (!/[\u3400-\u9fff]/.test(s) || (o && o[1] === s)) return;
    var k = skip(el); if (k === 1) return;
    if (o && s.indexOf(o[1]) === 0) s = o[0] + s.slice(o[1].length);   // the page was still loading: the parser added to a text already changed
    var t = text(s, k === 2 || !!el.closest('[data-ja]') && !el.closest('.ex-tr,[lang^="zh"],.lang-zh'));
    if (t !== s) { was.set(n, [s, t]); if (n.data !== t) n.data = t; }
  }
  var AT = ['title', 'aria-label', 'placeholder', 'alt', 'data-label'];
  function attr(el) {
    AT.forEach(function (k) {
      var s = el.getAttribute(k), m, t; if (!s || !/[\u3400-\u9fff]/.test(s)) return;
      m = attrs.get(el) || {}; if ((m[k] && m[k][1] === s) || skip(el) === 1) return;
      t = text(s, skip(el) === 2); if (t !== s) { m[k] = [s, t]; attrs.set(el, m); el.setAttribute(k, t); }
    });
  }
  var SEL = AT.map(function (k) { return '[' + k + ']'; }).join(',');
  function each(root, fn, fa) {
    if (root.nodeType === 3) return fn(root);
    if (root.nodeType !== 1) return;
    if (root.matches(SEL)) fa(root); root.querySelectorAll(SEL).forEach(fa);
    for (var w = document.createTreeWalker(root, 4), n; (n = w.nextNode());) fn(n);
  }
  var mo = new MutationObserver(function (ms) {
    if (!active) return;
    ms.forEach(function (m) {
      if (m.type === 'characterData') node(m.target);
      else if (m.type === 'attributes') { if (m.target !== html) attr(m.target); }
      else m.addedNodes.forEach(function (n) { each(n, node, attr); });
    });
  });
  function showsZh() { var f = html.getAttribute('data-force-lang'); return f ? f !== 'en' : !(document.body && document.body.classList.contains('lang-en')); }
  function set(on) {
    if (on === active) return; active = on;
    if (on) {
      each(html, node, attr); html.classList.add('is-trad');
      mo.observe(html, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: AT });
    } else {
      mo.disconnect(); html.classList.remove('is-trad');
      each(html, function (n) { var o = was.get(n); if (o && o[1] === n.data) n.data = o[0]; was.delete(n); },
        function (el) { var m = attrs.get(el), k; if (m) for (k in m) if (el.getAttribute(k) === m[k][1]) el.setAttribute(k, m[k][0]); attrs.delete(el); });
    }
    if (showsZh()) html.lang = on ? 'zh-Hant' : 'zh-CN';
  }
  var back = null;
  function fold(s) {
    if (!back) { back = {}; for (var k in C) if (!back[C[k]]) back[C[k]] = k; }
    return String(s).replace(/文法/g, '语法').replace(/單字/g, '单词').replace(HAN, function (r) { return r.replace(/[^]/g, function (c) { return back[c] || c; }); });
  }
  window.jpTrad = { on: function () { return active; }, set: set, text: function (s, ja) { return active && showsZh() ? text(String(s), ja) : s; }, fold: fold, conv: text };   // conv: whatever is shown (the app's tools)
  function start() { set(true); html.classList.remove('trad-wait'); }
  // Who reads in 繁體, once a day: picked it, or given it for the browser's language (which the menu's event doesn't tell).
  if (window.addEventListener) window.addEventListener('load', function () { setTimeout(function () {
    try {
      var d = new Date().toDateString(), p = JSON.parse(localStorage.getItem('jp_grammar_prefs') || '{}');
      if (!active || !showsZh() || !window.gaEvent || localStorage.getItem('jp_trad_d') === d) return;
      localStorage.setItem('jp_trad_d', d); window.gaEvent('trad_read', { how: p.tw ? 'pick' : 'auto' });
    } catch (e) {}
  }, 3000); });
  if (html.hasAttribute('data-trad')) start();
})();
