/* The 新闻 tab of 阅读 and 听力 (/n5-news/, /n5-news-audio/; build.js writes the list). An article
 * opens in the page at #<id> from /articles/<id>.<lang>.json: { t title, tr, v words taught, s: [[ja html,
 * translation, start, end, [[surface, lemma] …]] …], w: dictionary, k: first sentence of
 * the talk after the news (0 = none), q: [[question, answer] …] }. Audio = the podcast episode's mp3,
 * played from the first sentence to the last. Read marks: localStorage jp_articles { id: ms }.
 * GA: article_open {id, lv, mode, from}, article_play, article_rate, article_tr, article_show, article_quiz, article_words, article_done, article_podcast. */
(function () {
  var B = document.getElementById('ar'); if (!B) return;
  var D = function (k) { return B.getAttribute('data-' + k); }, EN = D('en') === '1', LISTEN = D('mode') === 'listen', LV = D('lv'), LANG = EN ? 'en' : 'zh', K = 'jp_articles';
  var L = document.getElementById('ar-list'), V = document.getElementById('ar-view'), UL = L.querySelector('.ar-l'), more = L.querySelector('.ar-more');
  var t = function (z, e) { return EN ? e : z; }, esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ga = function (n, p) { if (window.gaEvent) { p = p || {}; p.lv = LV; p.mode = LISTEN ? 'listen' : 'read'; window.gaEvent(n, p); } };
  var done = function () { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  function setDone(id) { var d = done(); if (d[id]) return; d[id] = Date.now(); try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) {} ga('article_done', { id: id }); }

  // ─── The list: the first 20 are in the page, the rest come with a tap ───
  var all = null, allP = null, filter = '', shown = 20;
  function index() { return allP || (allP = fetch(D('list')).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { return (all = d); }).catch(function () { allP = null; throw 0; })); }
  function marks() { var d = done(); [].forEach.call(UL.children, function (li) { var on = !!d[li.getAttribute('data-id')]; li.classList.toggle('ar-done', on); var m = li.querySelector('.ar-m'); if (m) m.setAttribute('data-x', LISTEN ? t('听过', 'done') : t('读过', 'read')); }); }
  function draw() {
    var d = done(), a = all.filter(function (x) { return !filter || !d[x[0]]; });
    UL.innerHTML = a.slice(0, shown).map(function (x) { return x[1]; }).join('') || '<li class="ar-none">' + (LISTEN ? t('这里的都听过了。', 'You have heard all of these.') : t('这里的都读过了。', 'You have read all of these.')) + '</li>';
    if (more) more.hidden = a.length <= shown; marks();
  }
  var lost = function () { var p = L.querySelector('.ar-err') || L.appendChild(document.createElement('p')); p.className = 'ar-err ar-none'; p.textContent = t('没加载出来，请检查网络后再试。', 'Could not load. Check the connection and try again.'); };
  L.addEventListener('click', function (e) {
    var f = e.target.closest('[data-f]');
    if (f) { filter = f.getAttribute('data-f'); shown = 20; [].forEach.call(L.querySelectorAll('[data-f]'), function (b) { b.setAttribute('aria-pressed', String(b === f)); }); index().then(draw, lost); ga('article_filter', { f: filter || 'all' }); }
    else if ((f = e.target.closest('.ar-pb'))) { startFrom(f.parentNode); location.hash = '#' + auto; }
    else if (LISTEN && (f = e.target.closest('.ar-l a')) && !e.metaKey && !e.ctrlKey && !e.shiftKey) startFrom(f.parentNode);   // listening: the tap that opens it plays it
    else if (more && e.target.closest('.ar-more')) { shown += 20; index().then(draw, lost); }
  });
  marks();

  // ─── One article ───
  var cur = null, A = null, at = -1, stopAt = 0, scroll0 = 0, rate = 1, BASE = +D('rate') || 1, RK = 'jp_ar_speed_' + LV.toLowerCase(), from = 'link';   // the level's own speed (BASE) is what readers see as 1×
  try { rate = +localStorage.getItem(RK) || rate; } catch (e) {}
  var clock = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  var total = function () { return clock((cur.s[cur.s.length - 1][3] - cur.s[0][2]) / BASE / rate); };   // at the speed chosen
  var play = function (on) { var b = V.querySelector('.ar-play'); if (b) { b.textContent = on ? t('❚❚ 暂停', '❚❚ Pause') : t('▶ 朗读', '▶ Listen'); b.setAttribute('aria-pressed', String(!!on)); } };
  function mark(i) { if (i === at) return; at = i; [].forEach.call(V.querySelectorAll('.ar-p'), function (p, k) { p.classList.toggle('ar-on', k === i); });
    var p = V.querySelectorAll('.ar-p')[i]; if (p && A && !A.paused) { var r = p.getBoundingClientRect(); if (r.bottom > innerHeight - 20 || r.top < 120) p.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
  function tick() {
    if (!cur || !A) return; var s = cur.s, n = A.currentTime, i;
    if (n >= stopAt) { A.pause(); var end = stopAt === s[s.length - 1][3]; mark(-1); if (end) { A.currentTime = s[0][2]; setDone(cur.id); } return; }
    for (i = s.length - 1; i > 0 && n < s[i][2] - .15; i--);
    mark(i); V.querySelector('.ar-time').textContent = clock((n - s[0][2]) / BASE / rate) + ' / ' + total();
  }
  // One Audio element for every article: once a tap has started it, phones let it go on to the next one.
  var want = 0, auto = '';   // auto: the article whose reading began with the tap that opens it
  function load(id, to) {
    if (!A) {
      A = new Audio(); A.preload = 'none';
      A.addEventListener('timeupdate', tick); A.addEventListener('play', function () { play(true); }); A.addEventListener('pause', function () { play(false); });
      A.addEventListener('loadedmetadata', function () { if (Math.abs(A.currentTime - want) > .3) A.currentTime = want; A.playbackRate = BASE * rate; });
      A.addEventListener('error', function () { play(false); var x = V.querySelector('.ar-time'); if (x && A.getAttribute('src')) x.textContent = t('朗读没加载出来', 'Audio could not load'); });
    }
    want = to; A.src = D('mp3') + id + '.mp3#t=' + to; A.defaultPlaybackRate = BASE * rate; ga('article_play', { id: id, auto: auto === id ? 1 : 0 });
  }
  function run() { A.playbackRate = BASE * rate; var p = A.play(); if (p && p.catch) p.catch(function () { if (A.paused) play(false); }); }
  function start(i) {
    var s = cur.s, to = i == null ? (A && A.currentTime >= s[0][2] && A.currentTime < s[s.length - 1][3] ? A.currentTime : s[0][2]) : s[i][2];
    stopAt = s[s.length - 1][3];
    if (!A || !A.getAttribute('src')) load(cur.id, to); else A.currentTime = want = to;
    run();
  }
  function startFrom(li) { if (A) A.pause(); auto = li.getAttribute('data-id'); load(auto, +li.getAttribute('data-at')); run(); }
  function quiet() { auto = ''; if (A) { A.pause(); A.removeAttribute('src'); A.load(); } at = -1; }
  function render(a) {
    cur = a; at = -1;
    var nh = /^nh/.test(a.id), no = a.id.slice(2), pod = D('pod') + (nh ? 'nihongo/ep/' : 'ep/') + no + '/?utm_source=jpnotes&utm_medium=web&utm_campaign=articles';
    V.className = LISTEN ? 'ar-cover ar-listen' : '';
    V.innerHTML = '<button type="button" class="ar-back">← ' + t('全部新闻', 'All news') + '</button><h2 lang="ja">' + a.t + '</h2><p class="ar-sub">' + esc(a.tr) + '</p>' +
      '<div class="ar-bar"><button type="button" class="ar-play"></button><select class="ar-rate" aria-label="' + t('语速', 'Speed') + '">' + [.75, .9, 1, 1.1, 1.25, 1.5].map(function (r) { return '<option value="' + r + '"' + (r === rate ? ' selected' : '') + '>' + r + '×</option>'; }).join('') + '</select>' +
      (LISTEN ? '<button type="button" class="ar-show" aria-pressed="false">' + t('显示文字', 'Text') + '</button>' : '') + '<button type="button" class="ar-trs" aria-pressed="false">' + (LISTEN ? t('翻译', 'Translate') : t('全部翻译', 'Translate all')) + '</button><span class="ar-time">' + total() + '</span></div>' +
      a.s.map(function (s, i) { return (a.k && i === a.k ? '<p class="ar-h" lang="ja">解説</p>' : '') + '<div class="ar-p"><button type="button" class="ar-b" data-i="' + i + '" aria-label="' + t('从这句开始听', 'Listen from here') + '">▶</button><p class="ar-ja" lang="ja"><span class="ar-q" data-wsp="' + esc(JSON.stringify(s[4])) + '">' + s[0] + '</span></p><div class="ar-tr"><button type="button" class="ar-tb">' + t('翻译', 'Translate') + '</button><span hidden>' + esc(s[1]) + '</span></div></div>'; }).join('') +
      '<div class="ar-end">' + (a.q.length ? '<h3>' + t('读懂了吗？用日语答一答', 'Did you get it? Answer in Japanese') + '</h3><ol class="ar-qz">' + a.q.map(function (q) { return '<li><span lang="ja">' + esc(q[0]) + '</span><button type="button" class="ar-ans">' + t('看答案', 'Answer') + '</button><b lang="ja" hidden>' + esc(q[1]) + '</b></li>'; }).join('') + '</ol>' : '') + (a.v.length ? '<h3>' + t('这篇的生词', 'Words in this article') + '<button type="button" class="ar-wall"></button></h3><ul class="ar-v">' + a.v.map(function (w) { var e = a.w[w] || ['', '']; return '<li><span lang="ja" data-wsp="' + esc(JSON.stringify([[w, w]])) + '">' + (e[0] && e[0] !== w ? '<ruby>' + esc(w) + '<rt>' + esc(e[0]) + '</rt></ruby>' : esc(w)) + '</span><span>' + esc(e[1]) + '</span><button type="button" class="ar-wb" data-w="' + esc(w) + '"></button></li>'; }).join('') + '</ul>' : '') +
      '<div class="ar-go"><button type="button" class="ar-next">' + (LISTEN ? t('听完了，下一篇 →', 'Done, next article →') : t('读完了，下一篇 →', 'Done, next article →')) + '</button><a class="ar-pod" href="' + pod + '" target="_blank" rel="noopener">' + (nh ? t('听这一期播客（全日语）', 'The podcast episode (all in Japanese)') : t('听播客逐句讲解（英语）', 'Sentence-by-sentence podcast episode')) + '</a></div></div>';
    if (auto === a.id) { stopAt = a.s[a.s.length - 1][3]; play(!A.paused); } else play(false);
    auto = ''; L.hidden = true; V.hidden = false;
    var words = function () { if (window.jpWordTip && cur === a) { window.jpWordTip.add(V, a.w); wpaint(); } };
    if (window.jpWordTip) words(); else window.addEventListener('load', words);
    document.documentElement.classList.remove('mbar-hidden'); window.scrollTo(0, Math.max(0, B.getBoundingClientRect().top + pageYOffset - 70));
    ga('article_open', { id: a.id, from: from }); from = 'link';
  }
  // ＋ beside each word at the end, and one button for all of them (word-tip.js saves into the 生词本)
  function wpaint() {
    var W = window.jpWordTip, b = V.querySelectorAll('.ar-wb'), left = 0, all = V.querySelector('.ar-wall'); if (!W || !all) return;
    [].forEach.call(b, function (x) { var on = W.has(x.getAttribute('data-w')); if (!on) left++; x.textContent = on ? '✓' : '＋'; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); x.setAttribute('aria-label', x.title = on ? t('从生词本移除', 'Remove from word list') : t('加入生词本', 'Add to word list')); });
    all.textContent = left ? t('全部加入生词本', 'Add all to word list') : t('✓ 都在生词本里', '✓ All in your word list'); all.disabled = !left;
  }
  window.addEventListener('jp-words', function () { if (cur) wpaint(); }); window.addEventListener('storage', function () { if (cur) wpaint(); });
  function route() {
    var m = /^#((?:ep|nh)\d+)$/.exec(location.hash);
    if (!m) { if (auto) quiet(); if (cur) { quiet(); cur = null; V.hidden = true; V.innerHTML = ''; L.hidden = false; if (filter === 'new' && all) draw(); else marks(); window.scrollTo(0, scroll0); } return; }
    if (cur && cur.id === m[1]) return;
    if (!cur) scroll0 = pageYOffset; if (auto !== m[1]) quiet(); else if (cur) at = -1;
    fetch(D('src') + m[1] + '.' + LANG + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (a) { if (location.hash === '#' + a.id) render(a); }).catch(function () { quiet(); if (!cur) lost(); });
  }
  function next() {
    var id = cur.id; setDone(id); from = 'next';
    index().then(function () { var d = done(), i = all.findIndex(function (x) { return x[0] === id; }), o = all.slice(i + 1).concat(all.slice(0, Math.max(0, i))).filter(function (x) { return !d[x[0]]; })[0]; if (o && LISTEN) { var x = document.createElement('ol'); x.innerHTML = o[1]; startFrom(x.firstChild); }
      location.hash = o ? '#' + o[0] : ''; }, function () { location.hash = ''; });
  }
  V.addEventListener('click', function (e) {
    var q = function (s) { return e.target.closest(s); }, p = q('.ar-p'), b;
    if (q('.ar-back')) location.hash = '';
    else if (q('.ar-play')) { if (A && !A.paused) A.pause(); else start(); }
    else if ((b = q('.ar-b'))) start(+b.getAttribute('data-i'));
    else if ((b = q('.ar-tb'))) { b.hidden = true; b.nextSibling.hidden = false; if (p) p.classList.add('ar-tron'); ga('article_tr', { id: cur.id, all: 0 }); }
    else if ((b = q('.ar-trs'))) { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); [].forEach.call(V.querySelectorAll('.ar-tb'), function (x) { x.hidden = on; x.nextSibling.hidden = !on; }); if (on && LISTEN) cover(false); if (on) ga('article_tr', { id: cur.id, all: 1 }); }
    else if ((b = q('.ar-show'))) cover(V.classList.contains('ar-cover') ? false : true);
    else if ((b = q('.ar-ans'))) { b.hidden = true; b.nextSibling.hidden = false; ga('article_quiz', { id: cur.id }); }
    else if ((b = q('.ar-wb'))) window.jpWordTip.toggle(b.getAttribute('data-w'));
    else if (q('.ar-wall')) { var add = [].filter.call(V.querySelectorAll('.ar-wb'), function (x) { return !window.jpWordTip.has(x.getAttribute('data-w')); }); add.forEach(function (x) { window.jpWordTip.toggle(x.getAttribute('data-w')); }); ga('article_words', { id: cur.id, n: add.length }); }
    else if (q('.ar-next')) next();
    else if (q('.ar-pod')) ga('article_podcast', { id: cur.id });
    else if (p && q('.ar-ja') && V.classList.contains('ar-cover')) p.classList.add('ar-open');
  });
  function cover(on) { if (V.classList.contains('ar-cover') === on) return; V.classList.toggle('ar-cover', on); var b = V.querySelector('.ar-show'); if (b) { b.setAttribute('aria-pressed', String(!on)); b.textContent = on ? t('显示文字', 'Text') : t('盖住文字', 'Text'); } if (!on) ga('article_show', { id: cur.id }); }
  V.addEventListener('change', function (e) { if (!e.target.matches('.ar-rate')) return; rate = +e.target.value; if (A && A.getAttribute('src')) { A.playbackRate = BASE * rate; tick(); } else V.querySelector('.ar-time').textContent = total(); try { localStorage.setItem(RK, String(rate)); } catch (x) {} ga('article_rate', { rate: rate }); });
  window.addEventListener('hashchange', route);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route); else route();
})();
