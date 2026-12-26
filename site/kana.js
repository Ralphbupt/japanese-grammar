// The syllabary page (lesson00): tap a kana to hear it, tap a row's label to
// hear the row, show the charts in hiragana, katakana or both side by side
// (one choice for the page, kept in jp_kana.m), hide the romaji to test yourself;
// the in-page links under the header; and the kana quiz (#kana-quiz): see a kana → pick its
// reading, or hear a sound → pick the kana. Data from build.js (window.JP_KANA:
// { base, files: { sound id → mp3 }, seion, dakuon, yoon } as in lib/kana.js).
// Per-kana results stay in this browser (localStorage jp_kana), never synced.
// GA: kana_play {from chart|row|quiz}, kana_card {k, n}, kana_card_nav {via}, kana_script {k: h|k|b}, kana_romaji,
// kana_go {to: quiz|pdf} (the head's two buttons), kana_nav {to}, kana_adv {open}; the card to lesson 1 is next_step (build.js),
// kana_quiz_start / kana_quiz_finish {mode, set, script, n, right, sec}; result_share {k: kana, how, n}
// (the result as a picture: jpTime.result in settings-modal.js).
(function () {
  var D = window.JP_KANA;
  if (!D) return;
  var EN = !/^zh/.test(document.documentElement.lang);
  var T = function (zh, en) { return EN ? en : zh; };
  var ga = function (n, p) { if (window.gaEvent) window.gaEvent(n, p || {}); };
  var SND = { 'ぢ': 'ji', 'づ': 'zu', 'を': 'o' };
  var kata = function (s) { return s.replace(/[ぁ-ゖ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); }); };
  var soundOf = function (h, r) { return SND[h] || r; };

  // ── Store ──
  var KEY = 'jp_kana';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var store = load();
  store.s = store.s || {};

  // ── Audio: one clip at a time, Audio objects kept for reuse ──
  var cache = {}, cur = null, curEl = null, seq = 0;
  function clip(id) {
    var f = D.files[id];
    if (!f) return null;
    if (!cache[id]) { cache[id] = new Audio(D.base + (f.charAt(0) === '/' ? f : '/kana/' + f)); cache[id].preload = 'auto'; }   // '/words/…': a word-list clip (the rules' examples)
    return cache[id];
  }
  function mark(el, on) { if (el) el.classList.toggle('playing', on); }
  // A row being read: its label button shows it (.playing, a stop sign) and stops it when tapped again.
  var rowBtn = null;
  function rowOff() { if (rowBtn) { rowBtn.classList.remove('playing'); rowBtn.setAttribute('aria-pressed', 'false'); rowBtn = null; } }
  function stop() { seq++; if (cur) { cur.pause(); cur = null; } mark(curEl, false); curEl = null; rowOff(); }
  function play(id, el, done) {
    stop();
    var a = clip(id), my = seq;
    if (!a) { if (done) done(); return; }
    cur = a; curEl = el; mark(el, true);
    var fin = function () { a.removeEventListener('ended', fin); a.removeEventListener('error', fin); if (my !== seq) return; mark(curEl, false); cur = null; curEl = null; if (done) done(); };
    a.addEventListener('ended', fin);
    a.addEventListener('error', fin);
    try { a.currentTime = 0; } catch (e) {}
    var p = a.play();
    if (p && p.catch) p.catch(fin);
  }
  function playRow(cells, btn) {
    var i = 0;
    (function next() {
      if (i >= cells.length) { rowOff(); return; }
      var c = cells[i++];
      play(c.getAttribute('data-s'), c, function () {
        var finished = seq;
        setTimeout(function () { if (seq === finished) next(); }, 180);
      });
      if (btn) { rowBtn = btn; btn.classList.add('playing'); btn.setAttribute('aria-pressed', 'true'); }
    })();
  }

  // ── Charts ──
  // Script and romaji are the page's, not a chart's: <html data-km / data-kr> (CSS shows and hides; the
  // build's early script has set them from the saved choice before the first paint).
  var root = document.documentElement;
  var mode = store.m === 'h' || store.m === 'k' ? store.m : 'b', romaji = store.r !== 0;
  function applyMode() {
    root.setAttribute('data-km', mode);
    document.querySelectorAll('.kana-chart').forEach(function (c) { c.setAttribute('data-script', mode === 'k' ? 'k' : 'h'); });
    document.querySelectorAll('[data-act="mode"]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-k') === mode ? 'true' : 'false'); });
    var ht = document.querySelector('.kn-ht');   // the first chart's heading names what is on show
    if (ht && D.heads) ht.textContent = D.heads[mode];
  }
  function applyRomaji() {
    if (romaji) root.removeAttribute('data-kr'); else root.setAttribute('data-kr', '0');
    document.querySelectorAll('[data-act="romaji"]').forEach(function (b) { b.checked = romaji; });
  }
  var played = false;
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.kana-chart button, .kn-set button');
    if (!t) return;
    var chart = t.closest('.kana-chart');
    if (t.getAttribute('data-act') === 'mode') {
      // the open card follows the script and stays where it was on the screen
      var was = row && row.parentNode ? cardH : null, wc = was && row.closest('.kana-chart'), y0 = was ? box2.getBoundingClientRect().top : 0;
      mode = t.getAttribute('data-k'); store.m = mode; save(store);
      closeCard(true); applyMode();
      if (was) {
        var cl = cellFor(was, wc);
        if (cl) { openCard(was, mode === 'k', cl, true); var dy = box2.getBoundingClientRect().top - y0; if (dy) window.scrollBy({ top: dy, left: 0, behavior: 'instant' }); }
      }
      ga('kana_script', { k: mode });
      return;
    }
    if (!chart) return;
    if (t.classList.contains('kc')) {
      play(t.getAttribute('data-s'), t);
      openCard(t.getAttribute('data-h'), chart.getAttribute('data-script') === 'k', t);
      if (!played) { played = true; ga('kana_play', { from: 'chart' }); }
    } else if (t.classList.contains('kr')) {
      if (t === rowBtn) { stop(); return; }
      playRow([].slice.call(t.closest('tr').querySelectorAll('.kc')), t);
      ga('kana_play', { from: 'row' });
    }
  });
  // The pronunciation rules' words and pairs: one sound at a time, the same states as everywhere on the page.
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button.kp-w, button.kp-say');
    if (!b) return;
    if (b.classList.contains('playing')) { stop(); return; }
    play(b.getAttribute('data-s'), b);
    ga('kana_play', { from: b.classList.contains('kp-w') ? 'pair' : 'rule' });
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t.matches || !t.matches('[data-act="romaji"]')) return;
    romaji = t.checked; store.r = romaji ? 1 : 0; save(store); applyRomaji();
    ga('kana_romaji', { on: romaji ? 1 : 0 });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-ks], [data-kn]');
    if (!a) return;
    if (a.hasAttribute('data-ks')) ga('kana_sheet', { f: a.getAttribute('data-ks'), via: a.hasAttribute('data-kn') ? 'top' : 'sheet' });   // printable chart: view / pdf / png
    if (a.hasAttribute('data-kn')) ga('kana_go', { to: a.getAttribute('data-kn') });   // the head's two buttons
  });
  // Once the reader has used the page (six kana opened, or a round of the quiz), the page may offer
  // its bookmark / install card (build.js A2HS_JS waits for this here instead of a timer).
  var engaged = false;
  function engage() { if (engaged) return; engaged = true; try { document.dispatchEvent(new CustomEvent('jp-engaged')); } catch (e) {} }
  // ── Card: tap a kana → its sound, both scripts, a tip, two words, origin, look-alikes ──
  var CARDS = D.cards || {};
  var ORDER = [].concat(D.seion, D.dakuon, D.yoon).filter(Boolean);
  var ROM = {}; ORDER.forEach(function (c) { ROM[c[0]] = c[1]; });
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var SAY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>';
  var cardH = null, cardK = false, seen = {};
  function hl(word, h) {
    var i = word.indexOf(h), k = kata(h);
    if (i < 0) { i = word.indexOf(k); h = k; }
    return i < 0 ? esc(word) : esc(word.slice(0, i)) + '<mark>' + esc(h) + '</mark>' + esc(word.slice(i + h.length));
  }
  function writing(text) {
    var svg = Array.from(text).map(function (ch) {
      return '<svg viewBox="0 0 109 109" aria-hidden="true"><path class="guides" d="M54.5 0V109M0 54.5H109"/>' +
        D.strokes[ch].map(function (d) {
          return '<path opacity=".13" d="' + d + '"/><path class="ink" pathLength="1" d="' + d + '"/>';
        }).join('') + '</svg>';
    }).join('');
    return '<button type="button" class="k-write" data-c="write" title="' + T('重播笔顺', 'Replay the strokes') + '" aria-label="' + T('重播笔顺 ', 'Replay strokes for ') + text + '">' +
      '<span>' + svg + '</span><i aria-hidden="true">↻</i></button>';
  }
  function draw(btn) {
    var delay = 0;
    btn.querySelectorAll('.ink').forEach(function (path) {
      if (!path.animate) return;
      path.getAnimations().forEach(function (a) { a.cancel(); });
      var duration = Math.min(900, 200 + path.getTotalLength() * 3);
      path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: duration, delay: delay, fill: 'backwards', easing: 'ease-in-out' });
      delay += duration + 140;
    });
  }
  // The card, in four layers (V1.2, aileen 12-20): ① the kana in both scripts, romaji, sound, close;
  // ② strokes and example words; ③ look-alikes and where the kana comes from, quieter; ④ previous /
  // where it stands in this chart (3 / 46 — its place in the table, not how many are known) / next.
  // Previous / next stay inside the chart the card is in, across its rows, and stop at its ends.
  function tableOrder(cell) {
    var ch = cell && cell.closest('.kana-chart');
    return ch ? [].map.call(ch.querySelectorAll('.kc'), function (b) { return b.getAttribute('data-h'); }) : ORDER.map(function (o) { return o[0]; });
  }
  function cardHtml(h, cell) {
    var c = CARDS[h] || {}, r = ROM[h] || '', x = '';
    var first = cardK ? kata(h) : h, second = cardK ? h : kata(h);
    var list = tableOrder(cell), i = list.indexOf(h), p = i > 0 ? list[i - 1] : null, n = i >= 0 && i < list.length - 1 ? list[i + 1] : null;
    var kk = function (v) { return cardK ? kata(v) : v; };
    // ①
    x += '<div class="kcard-top"><span class="kcard-kk" lang="ja"><strong>' + first + '</strong><strong>' + second + '</strong></span><span class="kcard-rom">' + esc(r) + (SND[h] ? ' · ' + T('读作 ', 'said ') + esc(SND[h]) : '') + '</span>'
      + '<button type="button" class="kcard-say" data-c="say" aria-label="' + T('再听一遍', 'Play again') + '" title="' + T('再听一遍', 'Play again') + '">' + SAY_SVG + '</button>'
      + '<button type="button" class="kcard-x" data-c="close" aria-label="' + T('收起', 'Close') + '" title="' + T('收起', 'Close') + '">×</button></div>';
    if (c.t) x += '<p class="kcard-tip"><b>' + T('发音要点', 'How to say it') + '</b>　' + esc(c.t) + '</p>';
    // ②
    x += '<div class="kcard-main"><div class="kcard-s"><h4>' + T('笔顺', 'Stroke order') + '</h4><div class="k-writing">' + writing(first) + writing(second) + '</div></div>';
    if (c.w && c.w.length) {
      x += '<div class="kcard-wc"><h4>' + T('例词', 'Words') + '</h4><div class="kcard-w">' + c.w.map(function (w) {
        var head = w.j ? '<span class="wj" lang="ja">' + esc(w.j) + '</span><span class="wk" lang="ja">' + hl(w.k, h) + '</span>'
                       : '<span class="wj" lang="ja">' + hl(w.k, h) + '</span>';
        return '<div><button class="k-word" type="button" data-c="word" data-s="' + esc(w.k) + '" aria-label="' + T('听例词 ', 'Play word ') + esc(w.k) + '">' + SAY_SVG + '</button>' + head + '<span class="wm">' + esc(w.m) + '</span></div>';
      }).join('') + '</div></div>';
    }
    x += '</div>';
    // ③
    var look = (cardK ? c.xk : c.x) || [], lk = '';
    if (look.length) {
      lk = look.map(function (l) {
        var hh = cardK ? l.replace(/[ァ-ヶ]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x60); }) : l;
        return CARDS[hh] ? '<button type="button" data-c="go" data-h="' + hh + '" lang="ja">' + esc(l) + '</button>' : '';
      }).join('');
    }
    if (c.oh || c.d || lk) {
      x += '<div class="kcard-aux">';
      if (lk) x += '<div class="kcard-x2"><h4>' + T('容易认错', 'Look-alikes') + '</h4>' + lk + '</div>';
      if (c.oh || c.d) {
        x += '<div class="kcard-oc"><h4>' + T('来历', 'Where it comes from') + '</h4><div class="kcard-o">';
        if (c.oh) {
          x += '<span lang="ja"><span class="oj">' + esc(c.oh) + '</span> → ' + h + '</span>' + T('（平假名，草书简化）', ' (hiragana: its cursive form)');
          if (c.ok) x += '<br><span lang="ja"><span class="oj">' + esc(c.ok) + '</span> → ' + kata(h) + '</span>' + T('（片假名，取汉字的一部分）', ' (katakana: a part of it)');
        } else if (typeof c.d === 'string') {
          var mk = /[ぱぴぷぺぽ]/.test(h) ? '゜' : '゛';
          x += '<span lang="ja">' + c.d + ' + ' + mk + ' → ' + h + '</span>' + (mk === '゛' ? T('（加浊点：清音变浊音）', ' (two dots: the sound becomes voiced)') : T('（加半浊点：h 变 p）', ' (small circle: h becomes p)'));
        } else {
          x += '<span lang="ja">' + c.d[0] + ' + ' + c.d[1] + ' → ' + h + '</span>' + T('（小写的ゃゅょ，合成一拍）', ' (small ゃゅょ: one beat together)');
        }
        x += '</div></div>';
      }
      x += '</div>';
    }
    // ④
    x += '<div class="kcard-nav"><button type="button" data-c="go" data-h="' + (p || '') + '"' + (p ? '' : ' disabled') + ' aria-label="' + T('上一个', 'Previous') + (p ? ' ' + p : '') + '">← <span lang="ja">' + (p ? kk(p) : '') + '</span></button>'
      + '<span class="kcard-pos" title="' + T('在这张表里的位置', 'Its place in this chart') + '">' + (i + 1) + ' / ' + list.length + '</span>'
      + '<button type="button" data-c="go" data-h="' + (n || '') + '"' + (n ? '' : ' disabled') + ' aria-label="' + T('下一个', 'Next') + (n ? ' ' + n : '') + '"><span lang="ja">' + (n ? kk(n) : '') + '</span> →</button></div>';
    return x;
  }
  function sayBtn() { return box2 && box2.querySelector('.kcard-say'); }
  // The card opens inside the chart, as a row under the tapped kana: nothing is covered.
  var box2 = null, row = null, selEl = null;
  function cellFor(h, chart) {
    var sel = '.kc[data-h="' + h + '"]';
    if (chart && chart.querySelector(sel)) return chart.querySelector(sel);
    var all = [].slice.call(document.querySelectorAll('.kana-chart'));
    for (var i = 0; i < all.length; i++) if ((all[i].getAttribute('data-script') === 'k') === cardK && all[i].querySelector(sel)) return all[i].querySelector(sel);
    return document.querySelector(sel);
  }
  function openCard(h, k, from, stay) {
    if (!box2) {
      box2 = document.createElement('div');
      box2.className = 'kcard'; box2.setAttribute('role', 'region');
      box2.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-c]');
        if (!b) return;
        var c = b.getAttribute('data-c');
        if (c === 'close') closeCard();
        else if (c === 'write') draw(b);
        else if (c === 'word') play(b.dataset.s, b);
        else if (c === 'say') play(soundOf(cardH, ROM[cardH]), b);
        else if (c === 'go') goCard(b.getAttribute('data-h'), b.parentNode.className === 'kcard-x2' ? 'look' : 'nav', b.parentNode.className === 'kcard-nav');
      });
      document.addEventListener('keydown', function (e) {
        if (!row || !row.parentNode) return;
        var tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') closeCard();
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          var b = box2.querySelectorAll('.kcard-nav button')[e.key === 'ArrowLeft' ? 0 : 1];
          if (b && !b.disabled) { e.preventDefault(); goCard(b.getAttribute('data-h'), 'key', true); }
        }
      });
    }
    var cell = from || cellFor(h, row && row.closest('.kana-chart'));
    if (row && row.parentNode && selEl === cell) { closeCard(); return; }
    cardH = h; cardK = !!k;
    box2.innerHTML = cardHtml(h, cell);
    box2.classList.toggle('kcard-2', h.length > 1);
    box2.setAttribute('aria-label', h + ' ' + kata(h));
    if (selEl) selEl.classList.remove('sel');
    selEl = cell;
    if (cell) {
      cell.classList.add('sel');
      var tr = cell.closest('tr');
      if (!row) { row = document.createElement('tr'); row.className = 'kc-card-row'; row.innerHTML = '<td></td>'; }
      row.firstChild.colSpan = Math.max.apply(null, [].map.call(tr.parentNode.rows, function (x) { return x === row ? 1 : x.children.length; }));   // ん stands alone in its row
      row.firstChild.appendChild(box2);
      tr.parentNode.insertBefore(row, tr.nextSibling);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) draw(box2.querySelector('.k-write'));
      // A fresh card: bring it into sight together with the chart's next row (what the reader goes on
      // to), as far as that leaves the tapped row below the page's header.
      if (!stay) {
        var r = box2.getBoundingClientRect(), nx = row.nextElementSibling;
        // What covers the page's top once it has scrolled down: the sticky section strip under the header
        // (on a phone the top bar slides away, so only the strip); the page's scroll padding otherwise.
        var head = coverH();
        var dy = Math.min((nx ? nx.getBoundingClientRect().bottom : r.bottom) + 8 - innerHeight, tr.getBoundingClientRect().top - head - 6);
        // the whole card comes first: if keeping the tapped row in sight would leave the card's foot off the screen, let the row go under the bar
        if (r.bottom - Math.max(dy, 0) > innerHeight - 4) dy = Math.min(r.bottom + 8 - innerHeight, r.top - head - 6);
        if (r.top < head) box2.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        else if (dy > 0) window.scrollBy({ top: dy, left: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      }
    }
    if (curEl && curEl.classList.contains('kc')) { mark(curEl, false); curEl = sayBtn(); mark(curEl, true); }
    if (!seen[h]) { seen[h] = 1; var ns = Object.keys(seen).length; ga('kana_card', { k: h, n: ns }); if (ns >= 6) engage(); }
  }
  // Previous / next (button or arrow key): the card stays where it is on the screen, also when it
  // moves under another row or into the next chart, so the button stays under the pointer; the
  // focus stays on the button too, so Enter goes on.
  function goCard(h, via, stay) {
    if (!h || !ROM[h]) return;
    var up = row && row.parentNode, y0 = up ? box2.getBoundingClientRect().bottom : 0;
    var foc = stay && up && box2.contains(document.activeElement) ? [].indexOf.call(box2.querySelectorAll('.kcard-nav button'), document.activeElement) : -1;
    openCard(h, cardK, cellFor(h, row && row.closest('.kana-chart')), stay && up);
    if (stay && up) {
      var dy = box2.getBoundingClientRect().bottom - y0;
      if (dy) window.scrollBy({ top: dy, left: 0, behavior: 'instant' });
      var r = box2.getBoundingClientRect(), head = coverH();
      if (r.top < head + 4) window.scrollBy({ top: r.top - head - 6, left: 0, behavior: 'instant' });
      else if (r.bottom > innerHeight - 4) window.scrollBy({ top: Math.min(r.bottom - innerHeight + 8, r.top - head - 6), left: 0, behavior: 'instant' });
      var fb = box2.querySelectorAll('.kcard-nav button')[foc];
      if (fb) (fb.disabled ? box2.querySelector('.kcard-x') : fb).focus({ preventScroll: true });
    }
    play(soundOf(h, ROM[h]), sayBtn());
    ga('kana_card_nav', { via: via });
  }
  // Closing keeps the page where it was: the tapped kana stays at its place on the screen.
  function closeCard(quiet) {
    if (!row || !row.parentNode) return;
    stop();
    var y0 = selEl ? selEl.getBoundingClientRect().top : 0;
    row.parentNode.removeChild(row);
    if (selEl) {
      var dy = selEl.getBoundingClientRect().top - y0;
      if (dy && !quiet) window.scrollBy({ top: dy, left: 0, behavior: 'instant' });
      selEl.classList.remove('sel'); selEl.focus({ preventScroll: true }); selEl = null;
    }
  }
  // How much of the screen's top the page's sticky parts cover once it has scrolled down: the section
  // links (on a phone the top bar above them slides away), and on a wide screen the display row under them.
  function coverH() {
    var kn = document.querySelector('.kn-nav');
    if (!kn) return parseFloat(getComputedStyle(root).scrollPaddingTop) || 64;
    var narrow = innerWidth <= 768, h = (narrow ? parseFloat(getComputedStyle(root).getPropertyValue('--sat')) || 0 : parseFloat(getComputedStyle(kn).top) || 0) + kn.offsetHeight;
    var st = document.querySelector('.kn-set');
    if (st && !narrow && !st.classList.contains('kn-set-off')) h += st.offsetHeight;
    return h;
  }

  // Load a cell's clip when the pointer comes near, so the first tap plays at once.
  document.addEventListener('pointerover', function (e) {
    var t = e.target.closest && e.target.closest('.kc');
    if (t) clip(t.getAttribute('data-s'));
  });
  applyMode(); applyRomaji();

  // ── In-page links: which part of the page is under the header ──
  var nav = document.querySelector('.kn-nav');
  if (nav) (function () {
    var links = [].slice.call(nav.querySelectorAll('a')), strip = nav.firstElementChild;
    var byId = {}; links.forEach(function (a) { byId[decodeURIComponent(a.getAttribute('href').slice(1))] = a; });
    var heads = [].slice.call(document.querySelectorAll('article.lesson h2[id]')), cur, wait = false;
    // The display row (.kn-set) sticks under the links while a chart is on the screen and slides away
    // once the last chart has gone by (pronunciation rules, questions …); on a phone it stays in the flow.
    var set = document.querySelector('.kn-set'), charts = document.querySelectorAll('.kana-chart'), lastChart = charts[charts.length - 1];
    function navH() { root.style.setProperty('--kn-nav-h', nav.offsetHeight + 'px'); }
    function setSpy() {
      if (!set || !lastChart) return;
      var nb = nav.getBoundingClientRect().bottom, sr = set.getBoundingClientRect();
      set.classList.toggle('kn-set-off', innerWidth > 768 && lastChart.getBoundingClientRect().bottom < nb + sr.height + 24);
      var h0 = set.nextElementSibling; while (h0 && h0.tagName !== 'H2') h0 = h0.nextElementSibling;
      set.classList.toggle('kn-set-stuck', innerWidth > 768 && !!h0 && h0.getBoundingClientRect().top < sr.bottom - 2);
    }
    function spy() {
      wait = false;
      setSpy();
      // the line: a little under the links' strip (on phones the bar above it comes and goes)
      var line = Math.max(nav.getBoundingClientRect().bottom, 60) + 90, at = null;
      for (var i = 0; i < heads.length; i++) { if (heads[i].getBoundingClientRect().top <= line) at = heads[i]; else break; }
      var a = (at && byId[at.id]) || null;   // a part with no link of its own (the quiz, the printable chart) lights none
      if (a === cur) return;
      if (cur) cur.removeAttribute('aria-current');
      cur = a;
      if (a) {
        a.setAttribute('aria-current', 'true');
        var l = a.offsetLeft, r = l + a.offsetWidth;
        if (l < strip.scrollLeft || r > strip.scrollLeft + strip.clientWidth) strip.scrollTo({ left: Math.max(0, l - 24), behavior: 'smooth' });
      }
    }
    window.addEventListener('scroll', function () { if (!wait) { wait = true; requestAnimationFrame(spy); } }, { passive: true });
    window.addEventListener('resize', function () { navH(); spy(); });
    navH();
    // A link scrolls its heading to just under the strip itself: the browser's own jump uses one fixed padding,
    // and on phones the top bar slides away as the page moves down, which left the heading far down the screen.
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.kn-nav a, .kn-cta a[href^="#"]'); if (!a) return;
      var inNav = links.indexOf(a) >= 0;
      if (inNav) ga('kana_nav', { to: links.indexOf(a) });
      var id = decodeURIComponent(a.getAttribute('href').slice(1)), h = document.getElementById(id);
      if (!h || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      var y = h.getBoundingClientRect().top + scrollY, down = y > scrollY;
      var head = parseFloat(getComputedStyle(nav).top) || 0;
      if (down && innerWidth <= 768) head = parseFloat(getComputedStyle(root).getPropertyValue('--sat')) || 0;   // the phone bar will have slid away
      if (set && innerWidth > 768 && links.indexOf(a) >= 0 && links.indexOf(a) < 3) head += set.offsetHeight;   // a chart: the display row stays over it
      scrollTo({ top: Math.max(0, y - head - nav.offsetHeight - 12), behavior: 'smooth' });
      try { history.replaceState(history.state, '', '#' + encodeURIComponent(id)); } catch (er) {}
      if (!inNav) return;
      if (cur) cur.removeAttribute('aria-current');
      cur = a; a.setAttribute('aria-current', 'true');
    });
    spy();
  })();
  // The folded verb section opens for an address that points into it, and says when it is opened.
  var adv = document.querySelector('details.kn-adv');
  if (adv) {
    var advFor = function () {
      var id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
      var el = id && document.getElementById(id);
      if (el && adv.contains(el) && !adv.open) { adv.open = true; el.scrollIntoView(); }
    };
    advFor(); window.addEventListener('hashchange', advFor);
    adv.addEventListener('toggle', function () { ga('kana_adv', { open: adv.open ? 1 : 0 }); });
  }

  // ── Quiz ──
  var box = document.getElementById('kana-quiz');
  if (!box) return;
  var SETS = {
    seion: function () { return D.seion.filter(Boolean); },
    daku: function () { return D.seion.filter(Boolean).concat(D.dakuon); },
    all: function () { return D.seion.filter(Boolean).concat(D.dakuon, D.yoon); },
  };
  var opt = Object.assign({ mode: 'read', set: 'seion', script: 'h', n: 10 }, store.q || {});
  var q = null;   // the round: { list, i, right, missed, wrong set, t0, queue }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function show(k, script) { return script === 'k' || (script === 'm' && Math.random() < 0.5) ? kata(k) : k; }
  function weight(c) { var s = store.s[c[0]] || [0, 0]; return (s[1] + 1) / (s[0] + 1) + (s[0] + s[1] === 0 ? 1 : 0); }
  function pickRound(pool, n) {
    // Weighted draw without repeats: kana missed before and never seen come up more.
    var left = pool.slice(), out = [];
    n = Math.min(n, left.length);
    while (out.length < n) {
      var tot = 0, w = left.map(function (c) { var x = weight(c); tot += x; return x; }), r = Math.random() * tot, i = 0;
      while (i < left.length - 1 && (r -= w[i]) > 0) i++;
      out.push(left.splice(i, 1)[0]);
    }
    return out;
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // Three wrong options: kana of the same row or column first (か: き, さ, が …), never one that sounds the same.
  function options(c, pool) {
    var r = c[1], snd = soundOf(c[0], c[1]);
    var cons = r.replace(/[aiueo]$/, ''), vow = r.slice(-1);
    var near = [], far = [];
    pool.forEach(function (o) {
      if (o[0] === c[0] || soundOf(o[0], o[1]) === snd || o[1] === r) return;
      (o[1].replace(/[aiueo]$/, '') === cons || o[1].slice(-1) === vow ? near : far).push(o);
    });
    shuffle(near); shuffle(far);
    var got = [], seen = {};
    near.slice(0, 2).concat(far, near.slice(2)).forEach(function (o) { if (got.length < 3 && !seen[o[1]]) { seen[o[1]] = 1; got.push(o); } });
    return shuffle(got.concat([c]));
  }

  // The quiz is a task of its own (aileen, 2026-12-20): the head's 开始假名测验 and the card in the
  // page's quiz section open one settings dialog (bottom sheet on phones); 开始测验 opens a full-screen
  // layer with only the round in it; the result offers the missed kana, another round, back to the chart
  // (at the place the reader left it). The page itself never scrolls. Bank, draw and marking as before.
  var MODE = { read: T('看假名选读音', 'See kana → reading'), listen: T('听声音选假名', 'Hear it → kana') };
  var SCRIPT = { h: T('平假名', 'Hiragana'), k: T('片假名', 'Katakana'), m: T('混合', 'Mixed') };
  var IC_X = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  var modal = document.createElement('div'), stage = document.createElement('div'), area = null, back = 0, via = 'card', pushed = false;
  modal.className = 'kq-modal'; modal.hidden = true;
  modal.innerHTML = '<div class="kq-mbg" data-a="mclose"></div><div class="kq-panel" role="dialog" aria-modal="true" aria-labelledby="kq-mt">'
    + '<div class="kq-mh"><b id="kq-mt">' + T('假名测验', 'Kana quiz') + '</b><button type="button" class="kq-x" data-a="mclose" aria-label="' + T('关闭', 'Close') + '">' + IC_X + '</button></div>'
    + '<div class="kq-mb"></div></div>';
  stage.className = 'kq-stage'; stage.hidden = true; stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); stage.setAttribute('aria-label', T('假名测验', 'Kana quiz'));
  stage.innerHTML = '<div class="kq-sh"><b>' + T('假名测验', 'Kana quiz') + '</b><span class="kq-kind"></span>'
    + '<button type="button" class="kq-x" data-a="exit" aria-label="' + T('退出测验', 'Leave the quiz') + '">' + IC_X + '</button></div>'
    + '<div class="kq-sb"><div class="kq-area"></div></div>';
  document.body.appendChild(modal); document.body.appendChild(stage);
  area = stage.querySelector('.kq-area');

  function weakList() {
    var s = store.s;
    return Object.keys(s).filter(function (k) { return s[k][1] > 0; })
      .sort(function (a, b) { return (s[b][1] / (s[b][0] + s[b][1])) - (s[a][1] / (s[a][0] + s[a][1])) || s[b][1] - s[a][1]; }).slice(0, 8);
  }
  function minutes() { var m = Math.max(1, Math.round(+opt.n * (opt.mode === 'listen' ? 6 : 5) / 60)); return T('约 ' + m + ' 分钟', 'about ' + m + ' min'); }
  // The card in the page's quiz section.
  function card() {
    var tried = Object.keys(store.s).length, weak = weakList();
    box.innerHTML = '<div class="kq-card"><div class="kq-card-t"><b>' + T('认假名小测验', 'Kana quiz') + '</b>'
      + '<span>' + esc(MODE[opt.mode]) + ' · ' + esc(SCRIPT[opt.script]) + ' · ' + opt.n + T(' 题', ' questions') + '</span>'
      + (tried ? '<span class="kq-note">' + T('已练过 ' + tried + ' 个假名', tried + ' kana practised')
        + (weak.length ? T('，最容易错：', '; most missed: ') + '<span class="kq-weak" lang="ja">' + weak.map(esc).join(' ') + '</span>' : '') + '</span>' : '')
      + '</div><button type="button" class="kq-go" data-a="open">' + T('开始假名测验', 'Start the kana quiz') + '</button></div>';
  }
  function settings() {
    var seg = function (name, list) {
      return '<div class="kq-row"><span class="kq-lab">' + list[0] + '</span><div class="kq-seg" role="group">' + list.slice(1).map(function (o) {
        return '<button type="button" data-o="' + name + '" data-v="' + o[0] + '" aria-pressed="' + (String(opt[name]) === String(o[0])) + '">' + o[1] + '</button>';
      }).join('') + '</div></div>';
    };
    modal.querySelector('.kq-mb').innerHTML = '<div class="kq-setup">'
      + seg('mode', [T('题型', 'Mode'), ['read', MODE.read], ['listen', MODE.listen]])
      + seg('script', [T('文字', 'Script'), ['h', SCRIPT.h], ['k', SCRIPT.k], ['m', SCRIPT.m]])
      + seg('set', [T('范围', 'Kana'), ['seion', T('清音 46 个', 'Basic 46')], ['daku', T('+ 浊音、半浊音', '+ voiced')], ['all', T('全部（含拗音）', 'All, with combos')]])
      + seg('n', [T('题数', 'Questions'), [10, '10'], [20, '20'], [50, '50']])
      + '</div><div class="kq-mf"><span class="kq-est"></span><button type="button" class="kq-go" data-a="start">' + T('开始测验', 'Start') + '</button></div>';
    est();
  }
  function est() { var e = modal.querySelector('.kq-est'); if (e) e.textContent = opt.n + T(' 题 · ', ' questions · ') + minutes(); }
  var opener = null;
  function openModal(from) {
    via = from || 'card'; opener = document.activeElement;
    settings(); modal.hidden = false; document.documentElement.classList.add('kq-lock');
    var f = modal.querySelector('.kq-seg [aria-pressed=true]'); if (f) f.focus({ preventScroll: true });
  }
  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true; if (stage.hidden) document.documentElement.classList.remove('kq-lock');
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  function openStage() {
    if (!stage.hidden) return;
    back = window.scrollY; stage.hidden = false; document.documentElement.classList.add('kq-lock', 'kq-on');
    try { history.pushState({ kq: 1 }, ''); pushed = true; } catch (e) {}
  }
  // Close the layer; the page is where the reader left it.
  function closeStage(fromPop) {
    if (stage.hidden) return;
    stop(); if (q) { var x = q.list[q.i]; if (x) clearTimeout(x.timer); } q = null;
    stage.hidden = true; document.documentElement.classList.remove('kq-lock', 'kq-on');
    window.scrollTo(0, back); card();
    if (pushed && !fromPop) { pushed = false; restoreY = back; try { history.back(); } catch (e) {} }
    pushed = false;
    var b = via === 'top' ? document.querySelector('[data-kn="quiz"]') : box.querySelector('[data-a="open"]'); if (b) b.focus({ preventScroll: true });
  }
  function running() { return !!(q && !q.done && (q.i > 0 || (q.list[0] && q.list[0].done))); }
  // Leaving a round that is under way asks first (no browser dialog: a bar in the layer).
  function exit(fromPop) {
    if (!running()) return closeStage(fromPop);
    if (fromPop) { try { history.pushState({ kq: 1 }, ''); pushed = true; } catch (e) {} }
    if (stage.querySelector('.kq-confirm')) return;
    var c = document.createElement('div'); c.className = 'kq-confirm'; c.setAttribute('role', 'alertdialog');
    c.innerHTML = '<p>' + T('退出测验？这一轮的进度不会保留。', 'Leave the quiz? This round will not be kept.') + '</p>'
      + '<div class="kq-acts"><button type="button" class="kq-go" data-a="stay">' + T('继续答题', 'Keep going') + '</button><button type="button" data-a="leave">' + T('退出', 'Leave') + '</button></div>';
    stage.querySelector('.kq-sb').appendChild(c); c.querySelector('[data-a="stay"]').focus({ preventScroll: true });
  }
  function stay() { var cf = stage.querySelector('.kq-confirm'); if (cf) cf.remove(); if (q && q.pend) { q.pend = false; next(); } }
  // history.back() above makes the browser put back its own idea of the place: ours wins.
  var restoreY = null;
  window.addEventListener('popstate', function () {
    if (!stage.hidden) { pushed = false; exit(true); return; }
    if (restoreY != null) { var y = restoreY; restoreY = null; window.scrollTo(0, y); requestAnimationFrame(function () { window.scrollTo(0, y); }); }
  });

  // ---- the same round for a friend: #try=<script><mode><set>-<right>-<n>-<two characters a kana> ----
  // Shared pictures carry it (shareRound). It says how the friend did and asks for one tap; nothing to set, no sign-in.
  var TR = null, ABC = '0123456789abcdefghijklmnopqrstuvwxyz';
  function trWay(right, n, cs) {
    var all = SETS.all();
    return 'try=' + opt.script + opt.mode.charAt(0) + opt.set.charAt(0) + '-' + right + '-' + n + '-' + (n > 20 ? '' : cs.map(function (c) { var i = all.findIndex(function (o) { return o[0] === c[0]; }); return ABC.charAt(i / 36 | 0) + ABC.charAt(i % 36); }).join(''));
  }
  function readTry() {
    var m = /^#try=([hkm])([rl])([sda])-(\d{1,2})-(\d{1,2})-([0-9a-z]*)$/.exec(location.hash); if (!m) return;
    var all = SETS.all(), cs = (m[6].match(/../g) || []).map(function (x) { return all[parseInt(x, 36)]; }).filter(Boolean), n = +m[5];
    if (!n || +m[4] > n || (cs.length && cs.length !== n)) return;
    opt = { script: m[1], mode: m[2] === 'l' ? 'listen' : 'read', set: { s: 'seion', d: 'daku', a: 'all' }[m[3]], n: n };
    TR = { right: +m[4], n: n, cs: cs.length ? cs : null, way: location.hash.slice(1) };
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
    openStage();
    stage.querySelector('.kq-kind').textContent = MODE[opt.mode] + ' · ' + SCRIPT[opt.script];
    area.innerHTML = '<div class="kq-end kq-try"><p class="kq-end-h">' + T('朋友答对了', 'Your friend got') + '</p><p class="kq-score"><b>' + TR.right + ' / ' + n + '</b></p>'
      + '<p>' + (TR.cs ? T('同样这 ' + n + ' 个假名，你能对几个？', 'Same ' + n + ' kana. How many can you get?') : T('同样的 ' + n + ' 题，你能对几个？', 'The same ' + n + ' questions. How many can you get?')) + '</p>'
      + '<div class="kq-acts"><button type="button" class="kq-go" data-a="try">' + T('开始', 'Start') + '</button><button type="button" data-a="tochart">' + T('不认识假名，先看五十音图', 'New to kana? See the chart first') + '</button></div></div>';
    ga('share_try', { k: 'kana', how: 'open', n: n }); area.querySelector('.kq-go').focus({ preventScroll: true });
  }

  function start(list, tr) {
    if (!tr) TR = null;
    closeModal(); openStage();
    var cf = stage.querySelector('.kq-confirm'); if (cf) cf.remove();
    var pool = SETS[opt.set]();
    list = list || pickRound(pool, +opt.n);
    q = { pool: pool, list: list.map(function (c) { return { c: c, k: show(c[0], opt.script) }; }), i: 0, right: 0, missed: [], t0: Date.now(), again: [] };
    if (!tr) { store.q = opt; save(store); }
    stage.querySelector('.kq-kind').textContent = MODE[opt.mode] + ' · ' + SCRIPT[opt.script];
    // Load this round's clips now so each plays the moment it's needed.
    q.list.forEach(function (x) { clip(soundOf(x.c[0], x.c[1])); });
    ga('kana_quiz_start', { mode: opt.mode, set: opt.set, script: opt.script, n: q.list.length });
    ask();
  }

  function ask() {
    var x = q.list[q.i];
    if (!x) return finish();
    var c = x.c, snd = soundOf(c[0], c[1]);
    x.opts = options(c, q.pool).map(function (o) { return { c: o, k: opt.mode === 'listen' ? (x.k === c[0] ? o[0] : kata(o[0])) : o[1] }; });
    var total = q.list.length;
    area.innerHTML = '<div class="kq-q">'
      + '<div class="kq-top"><span>' + (q.i + 1) + ' / ' + total + '</span><span class="kq-bar"><i style="width:' + (q.i / total * 100) + '%"></i></span></div>'
      + (opt.mode === 'read'
        ? '<div class="kq-big" lang="ja">' + esc(x.k) + '</div>'
        : '<button type="button" class="kq-big kq-play" data-a="replay" aria-label="' + T('再听一遍', 'Play again') + '">🔊</button>')
      + '<div class="kq-opts">' + x.opts.map(function (o, i) {
        return '<button type="button" class="kq-opt" data-i="' + i + '"' + (opt.mode === 'listen' ? ' lang="ja"' : '') + '><small>' + (i + 1) + '</small>' + esc(o.k) + '</button>';
      }).join('') + '</div><div class="kq-fb" aria-live="polite"></div></div>';
    if (opt.mode === 'listen') play(snd, area.querySelector('.kq-play'));
  }

  var IC_OK = '<svg class="kq-ic kq-ic-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var IC_SH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/></svg>';
  var IC_NO = '<svg class="kq-ic kq-ic-no" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  // After an answer (aileen's rules, the same as on the practice pages): the wrong pick on pale red with
  // a cross, the right option on the neutral ground with a tick; the answer line in the text colour on grey.
  function answer(i) {
    var x = q.list[q.i];
    if (!x || x.done) return;
    x.done = true;
    var c = x.c, o = x.opts[i], ok = o.c[0] === c[0] || soundOf(o.c[0], o.c[1]) === soundOf(c[0], c[1]);
    var btns = area.querySelectorAll('.kq-opt');
    btns.forEach(function (b, j) {
      b.disabled = true;
      var oc = x.opts[j].c;
      if (oc[0] === c[0]) { b.classList.add('ok'); b.insertAdjacentHTML('beforeend', IC_OK); }
      else if (j === i) { b.classList.add('no'); b.insertAdjacentHTML('beforeend', IC_NO); }
    });
    var first = !x.retry;
    if (first) {
      var s = store.s[c[0]] = store.s[c[0]] || [0, 0];
      s[ok ? 0 : 1]++;
      save(store);
      if (ok) q.right++; else q.missed.push(c);
    }
    if (!ok && !x.retry) q.list.push({ c: c, k: x.k, retry: true });   // missed ones come back once at the end
    var fb = area.querySelector('.kq-fb'), snd = soundOf(c[0], c[1]);
    fb.innerHTML = ok ? '<span class="ok">' + IC_OK + T('对了', 'Correct') + '</span>'
      : '<div class="kq-ans"><span class="kq-ans-l">' + T('正确答案', 'Answer') + '</span><b lang="ja">' + esc(x.k) + '</b><span class="kq-ans-r">' + esc(c[1]) + '</span>'
        + '<button type="button" class="kq-next" data-a="next">' + T('下一题', 'Next') + ' →</button></div>';
    play(snd, null);
    if (ok) x.timer = setTimeout(next, opt.mode === 'read' ? 900 : 700);
    else { var nb = fb.querySelector('.kq-next'); if (nb) nb.focus({ preventScroll: true }); }
  }
  function next() { var x = q && q.list[q.i]; if (x) clearTimeout(x.timer); if (!q) return; if (stage.querySelector('.kq-confirm')) { q.pend = true; return; } q.i++; ask(); }

  function finish() {
    var n = q.list.filter(function (x) { return !x.retry; }).length, sec = Math.round((Date.now() - q.t0) / 1000);
    ga('kana_quiz_finish', { mode: opt.mode, set: opt.set, script: opt.script, n: n, right: q.right, sec: sec });
    if (TR) ga('share_try', { k: 'kana', how: 'finish', n: n, right: q.right });
    engage();
    var pct = Math.round(q.right / n * 100), weak = q.missed.length ? q.missed : [];
    var tm = sec < 60 ? sec + T(' 秒', ' s') : Math.floor(sec / 60) + T(' 分 ', ' min ') + (sec % 60) + T(' 秒', ' s');
    area.innerHTML = '<div class="kq-end"><p class="kq-end-h">' + T('本轮完成', 'Round done') + '</p>'
      + '<p class="kq-score"><b>' + q.right + ' / ' + n + '</b><span>' + pct + '% · ' + tm + '</span></p>'
      + (TR ? '<p class="kq-vs">' + T('朋友：', 'Your friend: ') + TR.right + ' / ' + TR.n + (q.right > TR.right ? T('，你赢了', '. You win!') : q.right === TR.right ? T('，打平', '. A draw.') : '') + '</p>' : '')
      + (weak.length ? '<p class="kq-end-l">' + T('这轮错了：', 'Missed this round:') + '</p><div class="kq-missed">' + weak.map(function (c) {
        return '<button type="button" class="kc" data-s="' + soundOf(c[0], c[1]) + '" data-a="say"><span class="kc-k" lang="ja">' + esc(c[0]) + ' ' + esc(kata(c[0])) + '</span><span class="kc-r">' + esc(c[1]) + '</span></button>';
      }).join('') + '</div>' : '<p>' + T('全对！可以试试更大的范围，或者换成听音选假名。', 'All correct! Try a bigger set, or the listening mode.') + '</p>')
      + '<div class="kq-acts">'
      + (weak.length ? '<button type="button" class="kq-go" data-a="missed">' + T('复习易错假名', 'Practise the missed kana') + '</button>' : '')
      + '<button type="button"' + (weak.length ? '' : ' class="kq-go"') + ' data-a="start">' + T('再练一组', 'Another round') + '</button>'
      + '<button type="button" data-a="tochart">' + T('返回五十音图', 'Back to the chart') + '</button>'
      + (window.jpTime && window.jpTime.result ? '<button type="button" class="kq-share" data-a="share">' + IC_SH + T('分享成绩', 'Share my score') + '</button>' : '') + '</div></div>';
    q.done = true; q.sec = sec;
    var g = area.querySelector('.kq-acts .kq-go'); if (g) g.focus({ preventScroll: true });
  }

  // 分享成绩: the round as a picture, each kana asked in its place (blue = right the first time)
  function shareRound(b) {
    var xs = q.list.filter(function (x) { return !x.retry; }), n = xs.length, m = Math.floor(q.sec / 60), sc = SCRIPT[opt.script];
    window.jpTime.result({ k: 'kana', n: n, sub: T('假名测验', 'Kana quiz'), label: sc + ' · ' + MODE[opt.mode], big: q.right + ' / ' + n, anchor: b,
      way: trWay(q.right, n, xs.map(function (x) { return x.c; })), cta: n > 20 ? T('你能对几个？', 'How many can you get?') : T('这 ' + n + ' 个假名，你能对几个？', 'Can you read these ' + n + '?'),
      facts: [[Math.round(q.right / n * 100) + '%', T('答对', 'right')], [m ? m + T(' 分 ', ' min ') + q.sec % 60 : q.sec, T('秒', 's')]],
      tiles: xs.map(function (x) { return { t: x.k, ok: q.missed.indexOf(x.c) < 0 }; }),
      text: T('假名测验（' + sc + '，' + MODE[opt.mode] + '）：' + n + ' 题答对 ' + q.right + ' 题。你能全对吗？', 'Kana quiz (' + sc.toLowerCase() + '): ' + q.right + ' out of ' + n + ' right. Can you get them all?') });
  }

  function click(e) {
    var b = e.target.closest('button, [data-a]');
    if (!b) return;
    var a = b.getAttribute('data-a');
    if (b.hasAttribute('data-o')) {
      var name = b.getAttribute('data-o');
      opt[name] = name === 'n' ? +b.getAttribute('data-v') : b.getAttribute('data-v');
      b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      store.q = opt; save(store); est();
    } else if (b.classList.contains('kq-opt')) answer(+b.getAttribute('data-i'));
    else if (a === 'open') openModal('card');
    else if (a === 'mclose') closeModal();
    else if (a === 'start') start();
    else if (a === 'try' && TR) { ga('share_try', { k: 'kana', how: 'start', n: TR.n }); start(TR.cs ? shuffle(TR.cs.slice()) : null, true); }
    else if (a === 'missed') { var m = q && q.missed.slice(); if (m && m.length) start(shuffle(m)); }
    else if (a === 'exit') exit(false);
    else if (a === 'stay') stay();
    else if (a === 'leave' || a === 'tochart') closeStage(false);
    else if (a === 'next') next();
    else if (a === 'share') { if (q && q.done) shareRound(b); }
    else if (a === 'replay') { var x = q.list[q.i]; play(soundOf(x.c[0], x.c[1]), b); }
    else if (a === 'say') play(b.getAttribute('data-s'), b);
  }
  box.addEventListener('click', click); modal.addEventListener('click', click); stage.addEventListener('click', click);
  setTimeout(readTry, 0); window.addEventListener('hashchange', readTry);
  // The head's 开始假名测验 opens the same dialog instead of jumping down the page.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-kn="quiz"]');
    if (!a) return;
    e.preventDefault(); e.stopImmediatePropagation(); openModal('top');
    ga('kana_go', { to: 'quiz' });
  }, true);
  // Keys: Esc closes the dialog / leaves the round; in a round 1–4 answer, Enter next, Space plays the sound again.
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (document.getElementById('share-menu')) return;   // Esc closes that menu first (settings-modal.js)
      if (!modal.hidden) { e.preventDefault(); closeModal(); return; }
      if (!stage.hidden) { e.preventDefault(); var cf = stage.querySelector('.kq-confirm'); if (cf) stay(); else exit(false); return; }
    }
    if (stage.hidden || !q || !area.querySelector('.kq-q') || stage.querySelector('.kq-confirm') || e.ctrlKey || e.metaKey || e.altKey) return;
    var x = q.list[q.i];
    if (/^[1-4]$/.test(e.key) && x && !x.done) { e.preventDefault(); answer(+e.key - 1); }
    else if (e.key === 'Enter' && x && x.done) { e.preventDefault(); next(); }
    else if (e.key === ' ' && x && opt.mode === 'listen') { e.preventDefault(); play(soundOf(x.c[0], x.c[1]), area.querySelector('.kq-play')); }
  });
  card();
})();
