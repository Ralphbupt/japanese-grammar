/* jpnotes extension — toolbar popup: switches, meaning language, today's quiz, saved words.
 * Strings: i18n.js (jpnL). Meanings in zh-TW / vi / ko: m-<lang>.json (core words). */
(function () {
  var CFG = { on: true, lang: window.jpnLangOf(navigator.language), color: false, ruby: false, from: 'N3', auto: true, pct: 20, me: '', key: '', off: [], keys: true };
  var C = { N1: '#8b5bd6', N2: '#e07a2f', N3: '#c79a00', N4: '#3b82d6', N5: '#2e9e68' }, PG = null;   // the site's level colours, as in content.js
  var DICT = null, ML = {}, WORDS = {}, HIST = {}, Q = null, DS = null, ACCT = null;
  function L(k, v) { return window.jpnL(CFG.lang, k, v); }
  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function entry(k) { var e = DICT && DICT[k]; if (typeof e === 'string') e = DICT[e]; return Array.isArray(e) ? e : null; }
  function mean(k, e) { var l = CFG.lang; return (l === 'zh' ? e[1] : l === 'en' ? e[2] || e[1] : ML[k]) || e[2] || e[1] || ''; }
  function site() { return 'https://jpnotes.dev/' + (/^zh/.test(CFG.lang) ? 'zh/' : ''); }
  function loadML() {
    var l = CFG.lang; ML = {};
    if (l === 'zh' || l === 'en') return Promise.resolve();
    return fetch('m-' + l + '.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (m) { if (CFG.lang === l) ML = m; });
  }

  function labels() {
    el('t-on').textContent = L('hover'); el('t-color').textContent = L('color'); el('t-ruby').textContent = L('ruby');
    el('t-amount').textContent = L('amount'); el('t-auto').textContent = L('auto'); el('t-me').textContent = L('me');
    el('t-list').textContent = L('list'); el('open').textContent = L('open');
    el('t-trig').textContent = L('trig');
    var ko = el('key').options, optKey = /Mac/.test(navigator.platform) ? '⌥ Option' : 'Alt';
    ko[0].textContent = L('trigHover'); ko[1].textContent = L('trigKey', { k: 'Shift' }); ko[2].textContent = L('trigKey', { k: optKey }); ko[3].textContent = L('trigKey', { k: 'Ctrl' });
    try { chrome.commands.getAll(function (cs) { var c = (cs || []).filter(function (x) { return x.name === 'toggle-hover'; })[0]; el('t-short').textContent = c && c.shortcut ? L('shortcut', { s: c.shortcut }) : ''; }); } catch (e) {}
    el('t-keys').textContent = L('keysOn'); el('t-keyshelp').textContent = L('keysHelp'); el('t-keyshelp').hidden = CFG.keys === false;
    el('t-althelp').textContent = L('altHelp', { k: CFG.key === 'alt' ? optKey : CFG.key === 'ctrl' ? 'Ctrl' : 'Shift' });
    el('langnote').textContent = L('langNote');
    el('legend').innerHTML = Object.keys(C).map(function (k) { return '<span class="lg" style="background:' + C[k] + '"></span>' + k; }).join(' ');
    drawPage(); drawDict();
  }
  // How much of a page is marked: the slider, or auto (hint.js decides, at most a quarter).
  function drawAmount() {
    el('pct').disabled = !!CFG.auto;
    // On auto the number is what this page got (once the page has answered).
    el('pctv').textContent = !CFG.auto ? el('pct').value + '%' : PG && PG.on && PG.n ? Math.round(PG.marked / PG.n * 100) + '%' : '';
    el('t-note').textContent = CFG.auto ? L('autoNote', { c: 25 }) : L('pctNote', { p: el('pct').value });
  }
  // The page in the current tab: its words by level, and how many this reader probably knows.
  function drawPage() {
    var p = PG;
    drawAmount();
    // "Off on this site" needs the page's host name, which only the page can tell.
    el('r-off').hidden = !(p && p.host);
    if (p && p.host) { el('t-offsite').textContent = L('offSite', { h: p.host }); el('offsite').checked = (CFG.off || []).indexOf(p.host) >= 0; }
    el('page').hidden = !(p && p.n >= 10);
    if (!p || p.n < 10) return;
    var order = ['N5', 'N4', 'N3', 'N2', 'N1', 'x'];
    el('bar').innerHTML = order.map(function (k) { var w = p.lv[k] / p.n * 100; return w ? '<i style="width:' + w.toFixed(1) + '%;background:' + (C[k] || '#5b6270') + '" title="' + (k === 'x' ? esc(L('other')) : k) + ' ' + Math.round(w) + '%"></i>' : ''; }).join('');
    var v = { n: p.n, k: Math.round((1 - p.unk / p.n) * 100), m: Math.round(p.marked / p.n * 100) };
    el('t-page').textContent = L(p.on ? 'pageOn' : 'pageOff', v) + (p.hard ? ' ' + L('pageHard') : '');
  }
  // popup.html?tab=<id> names the tab (the end-to-end test opens the popup as a page).
  var askT = null, TAB = +new URLSearchParams(location.search).get('tab') || 0;
  function ask(delay) {
    clearTimeout(askT);
    askT = setTimeout(function () {
      function go(id) { try { chrome.tabs.sendMessage(id, { op: 'page' }, function (r) { void chrome.runtime.lastError; PG = r || null; drawPage(); }); } catch (e) {} }
      if (TAB) return go(TAB);
      chrome.tabs.query({ active: true, currentWindow: true }, function (t) { if (t && t[0] && t[0].id != null) go(t[0].id); });
    }, delay || 0);
  }
  function drawDict() {
    var d = DS;
    el('dict').textContent = !d ? L('dictWait') : d.done < d.total ? L('dictLoading', { p: Math.round(d.done / d.total * 100), w: Math.round(d.words / 1e4), k: Math.round(d.words / 1e3) }) : L('dictDone', { w: Math.round(d.words / 1e4), k: Math.round(d.words / 1e3) });
  }
  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area !== 'local') return;
    if (ch.dictState) { DS = ch.dictState.newValue; drawDict(); }
    if (ch.acct) { ACCT = ch.acct.newValue; drawAcct(); }
  });
  // Signed in on jpnotes.dev or not (the content script notes yes / no on the site's pages):
  // signed in, the word list follows the account; if not, a link to the site's sign-in.
  function drawAcct() {
    var box = el('t-acct'); box.textContent = '';
    if (ACCT === 1) { box.textContent = L('acctIn'); return; }
    var a = document.createElement('a');
    a.id = 'signin'; a.textContent = L('acctOut'); a.tabIndex = 0; a.setAttribute('role', 'link');
    // to the word list page: it exists in both languages (the home page has no /zh/ copy)
    a.onclick = function () { chrome.tabs.create({ url: site() + 'words/?signin=ext&utm_source=ext&utm_medium=popup' }); };
    a.onkeydown = function (ev) { if (ev.key === 'Enter') a.onclick(); };
    box.appendChild(a);
  }
  function drawList() {
    var keys = Object.keys(WORDS).filter(function (k) { return WORDS[k].t > 0; }).sort(function (a, b) { return WORDS[b].t - WORDS[a].t; });
    el('cnt').textContent = keys.length ? String(keys.length) : '';
    var pend = keys.filter(function (k) { return !WORDS[k].done; }).length;
    el('t-sync').textContent = pend ? L('pending', { n: pend, q: pend === 1 ? 'word goes' : 'words go' }) : '';
    drawAcct();
    el('list').innerHTML = '';
    keys.slice(0, 50).forEach(function (k) {
      var w = WORDS[k], li = document.createElement('li'), e = entry(k);
      var m = e ? mean(k, e) : (w.m || w.en || w.zh || '');
      li.innerHTML = '<span><b></b> <span class="mut"></span></span><button class="x" title="remove">×</button>';
      li.querySelector('b').textContent = k;
      li.querySelector('.mut').textContent = (w.lv ? w.lv + ' · ' : '') + m.slice(0, 26);
      li.querySelector('button').onclick = function () { WORDS[k] = { t: -Date.now() }; chrome.storage.local.set({ words: WORDS }); drawList(); };
      el('list').appendChild(li);
    });
    if (!keys.length) el('list').innerHTML = '<li class="mut">' + esc(L('none')) + '</li>';
  }

  // Today's quiz: up to 5 words looked up in the last 24 h (or saved), meaning from 4.
  function makeQuiz() {
    var since = Date.now() - 86400e3;
    var pool = Object.keys(HIST).filter(function (k) { return HIST[k] > since && entry(k); });
    Object.keys(WORDS).forEach(function (k) { if (WORDS[k].t > since && entry(k) && pool.indexOf(k) < 0) pool.push(k); });
    pool.sort(function () { return Math.random() - 0.5; });
    var all = Object.keys(DICT).filter(function (k) { return Array.isArray(DICT[k]) && (CFG.lang === 'zh' || CFG.lang === 'en' || ML[k]); });
    Q = { items: pool.slice(0, 5).map(function (k) {
      var e = entry(k), right = mean(k, e), lv = e[3], others = all.filter(function (o) { return o !== k && DICT[o][3] === lv; });
      var opts = [right];
      for (var g = 0; opts.length < 4 && others.length && g < 50; g++) { var o = others.splice(Math.floor(Math.random() * others.length), 1)[0], m = mean(o, DICT[o]); if (m && opts.indexOf(m) < 0) opts.push(m); }
      opts.sort(function () { return Math.random() - 0.5; });
      return { k: k, e: e, right: right, opts: opts };
    }), i: 0, ok: 0, done: false };
  }
  function drawQuiz() {
    var box = el('quiz');
    if (!Q || !Q.items.length) { box.innerHTML = '<b>' + esc(L('quiz')) + '</b><div class="mut">' + esc(L('quizEmpty')) + '</div>'; return; }
    if (Q.i >= Q.items.length) {
      box.innerHTML = '<b>' + esc(L('quiz')) + '</b><div>' + esc(L('right', { n: Q.ok, t: Q.items.length })) + '</div><button class="opt" id="q-again">' + esc(L('again')) + '</button><button class="opt" id="q-site">' + esc(L('study')) + '</button>';
      el('q-again').onclick = function () { makeQuiz(); drawQuiz(); };
      el('q-site').onclick = function () { chrome.tabs.create({ url: site() + 'words/?utm_source=ext&utm_medium=quiz' }); };
      return;
    }
    var it = Q.items[Q.i];
    box.innerHTML = '<div class="mut">' + esc(L('quiz')) + ' ' + (Q.i + 1) + ' / ' + Q.items.length + '</div><div class="qw">' + esc(it.k) + ' <span class="mut">' + esc(it.e[3] || '') + '</span></div>' +
      it.opts.map(function (o, j) { return '<button class="opt" data-j="' + j + '">' + esc(o.slice(0, 44)) + '</button>'; }).join('');
    box.querySelectorAll('.opt').forEach(function (b) {
      b.onclick = function () {
        if (Q.done) return; Q.done = true;
        var ok = it.opts[+b.getAttribute('data-j')] === it.right;
        if (ok) Q.ok++;
        box.querySelectorAll('.opt').forEach(function (x) { if (it.opts[+x.getAttribute('data-j')] === it.right) x.classList.add('ok'); });
        if (!ok) b.classList.add('no');
        var r = document.createElement('div'); r.className = 'mut'; r.textContent = it.e[0] !== it.k ? it.k + '（' + it.e[0] + '）' : it.k; box.appendChild(r);
        setTimeout(function () { Q.i++; Q.done = false; drawQuiz(); }, ok ? 700 : 1600);
      };
    });
  }
  function redraw() { labels(); drawList(); if (DICT) { makeQuiz(); drawQuiz(); } }

  el('lang').innerHTML = window.JPN_LANGS.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('');
  chrome.storage.sync.get(CFG, function (o) {
    CFG = o; el('on').checked = o.on; el('lang').value = o.lang; el('color').checked = o.color; el('ruby').checked = o.ruby;
    el('auto').checked = !!o.auto; el('pct').value = o.pct; el('me').value = o.me || o.from || 'N3'; el('key').value = o.key || ''; el('keys').checked = o.keys !== false;
    chrome.storage.local.get({ words: {}, hist: {}, dictState: null, acct: null }, function (x) {
      WORDS = x.words || {}; HIST = x.hist || {}; DS = x.dictState; ACCT = x.acct;
      Promise.all([fetch('dict.json').then(function (r) { return r.json(); }), loadML()]).then(function (a) { DICT = a[0]; redraw(); });
      labels(); drawList(); ask();
    });
  });
  // A change re-marks the page (content.js); the page line is asked for again once that is done.
  function put(o) { Object.assign(CFG, o); chrome.storage.sync.set(o); drawAmount(); ask(900); }
  el('keys').onchange = function () { put({ keys: el('keys').checked }); labels(); };
  ['on', 'color', 'ruby', 'auto'].forEach(function (k) { el(k).onchange = function () { var o = {}; o[k] = el(k).checked; put(o); }; });
  el('pct').oninput = function () { drawAmount(); };          // the number follows the thumb,
  el('pct').onchange = function () { put({ pct: +el('pct').value }); };   // the page when it is let go
  el('me').onchange = function () { put({ me: el('me').value }); };
  el('key').onchange = function () { put({ key: el('key').value }); labels(); };
  el('offsite').onchange = function () {
    if (!PG || !PG.host) return;
    var off = (CFG.off || []).filter(function (h) { return h !== PG.host; });
    if (el('offsite').checked) off.push(PG.host);
    put({ off: off.slice(-200) });
  };
  el('lang').onchange = function () { CFG.lang = el('lang').value; chrome.storage.sync.set({ lang: CFG.lang }); loadML().then(redraw); };
  el('open').onclick = function () { chrome.tabs.create({ url: site() + 'words/?utm_source=ext&utm_medium=popup' }); };
})();
