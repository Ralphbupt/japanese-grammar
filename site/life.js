/* 每日日语 (/n5-news/; build/read/life.js writes the page). One short story a day, of its own per level, laid out like a page of a
 * magazine: date, title, picture, player, the whole text with its translation, then words, grammar and two questions. The newest is
 * open; #<id> (konbini-n5) opens another, from /life-data/<id>.<lang>.json: { id, day, tp topic, t title (ja html), tr its translation,
 * n culture note, who { 女, 男: name (ja html) }, img, av recording's version, len, s: [[ja html, translation, start, end, words, speaker] …], q: [[question, options, right (0-3),
 * why] …], v: words taught (dictionary form), g: [[pattern, its lesson, what it does here] …], w: dictionary }. Topics are written ahead: the list holds
 * all of them with their day, and a day's story shows from 0:00 Japan time. One recording, two sets of controls: the player under the
 * title, and a small bar at the bottom once that one has scrolled away; the lock screen has them too (mediaSession). Hidden text:
 * bars in place of the lines, each a button that opens it. Tomorrow's title stands under the text if tomorrow has a story.
 * Done (heard to the end, or the end of the text seen after 20 seconds): localStorage jp_articles. GA: article_open {id, lv, from},
 * article_play {mode: read, or listen with the text hidden}, article_rate, article_tr {on}, article_show {on}, article_quiz {ok},
 * article_words, article_grammar, article_done. */
(function () {
  var B = document.getElementById('lf'); if (!B) return;
  var D = function (k) { return B.getAttribute('data-' + k); }, EN = D('en') === '1', LV = D('lv'), K = 'jp_articles';
  var L = document.getElementById('lf-list'), V = document.getElementById('lf-view'), UL = L.querySelector('.lf-l');
  var t = function (z, e) { return EN ? e : z; }, esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ga = function (n, p) { if (window.gaEvent) { p = p || {}; p.lv = LV; window.gaEvent(n, p); } };
  var today = function () { return new Date(Date.now() + 324e5).toISOString().slice(0, 10); };
  var done = function () { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  function setDone(id) { var d = done(); if (d[id]) return; d[id] = Date.now(); try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) {} ga('article_done', { id: id }); }

  // ─── The list: what was due when the site was built is in the page; later days come from the list file ───
  var all = null, allP = null;
  function index() { return allP || (allP = fetch(D('list')).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { return (all = d); }).catch(function () { allP = null; throw 0; })); }
  var due = function () { var n = D('far') ? '9' : today(); return all.filter(function (x) { return x[2] <= n; }); };
  function marks() { var d = done(), n = today(); [].forEach.call(UL.children, function (li) { var on = !!d[li.getAttribute('data-id')], m = li.querySelector('.lf-m'); li.classList.toggle('lf-done', on); li.classList.toggle('lf-new', li.getAttribute('data-day') === n); if (m) m.setAttribute('data-x', on ? t('学过', 'done') : li.getAttribute('data-day') === n ? t('今天', 'today') : ''); }); }
  marks(); if (D('next') && D('next') <= today()) index().then(function () { UL.innerHTML = due().map(function (x) { return x[1]; }).join(''); marks(); }, function () {});
  var lost = function () { var p = L.querySelector('.lf-err') || L.appendChild(document.createElement('p')); p.className = 'lf-err'; p.textContent = t('没加载出来，请检查网络后再试。', 'Could not load. Check the connection and try again.'); };

  // ─── The recording ───
  var cur = null, A = null, at = -1, only = 0, from = 'auto', rate = 1, OWN = D('own'), RK = 'jp_lf_speed', RATES = [1, .9, .75, 1.25];
  // The two switches stay as the reader left them, on every story: jp_lf_view { h: text hidden, n: no translation }.
  var VK = 'jp_lf_view', view = {}; try { view = JSON.parse(localStorage.getItem(VK)) || {}; } catch (e) {}
  function keep(k, x) { view[k] = x ? 1 : 0; try { localStorage.setItem(VK, JSON.stringify(view)); } catch (e) {} }
  try { rate = +localStorage.getItem(RK) || 1; } catch (e) {} if (RATES.indexOf(rate) < 0) rate = 1;
  var $ = function (s) { return V.querySelector(s); }, all$ = function (s) { return [].slice.call(V.querySelectorAll(s)); }, clock = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  var svg = function (d, fill) { return '<svg viewBox="0 0 24 24" aria-hidden="true" ' + (fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"') + '>' + d + '</svg>'; };
  var PLAY = svg('<path d="M7 4.2v15.6a.8.8 0 0 0 1.2.7l12.4-7.8a.8.8 0 0 0 0-1.4L8.2 3.5a.8.8 0 0 0-1.2.7z"/>', 1), STOP = svg('<rect x="5.5" y="4" width="4.6" height="16" rx="1.2"/><rect x="13.9" y="4" width="4.6" height="16" rx="1.2"/>', 1);
  var EYE = svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'), SHUT = svg('<path d="M3 9.5c2 3 5.2 4.7 9 4.7s7-1.7 9-4.7M5.3 12.2l-1.8 2.6M9.6 14l-.7 3.1M14.4 14l.7 3.1M18.7 12.2l1.8 2.6"/>');
  var BACK = svg('<path d="M4.2 12.8a7.9 7.9 0 1 0 2.5-6.3L4.2 8.7"/><path d="M4.2 4v4.7h4.7"/><path d="M14 9.7h-3.3l-.3 3c1.7-.9 4-.3 4 1.5 0 1.9-2.7 2.4-4.2 1.1"/>');
  var len = function () { return A && isFinite(A.duration) && A.duration || cur.len; }, on = function () { return !!A && !A.paused; }, hid = function () { return $('.lf-tx').classList.contains('lf-hide'); };
  function paint() {
    var n = A ? A.currentTime : 0, p = on();
    all$('.lf-play').forEach(function (b) { if (b.getAttribute('data-on') === String(p)) return; b.setAttribute('data-on', p); b.innerHTML = p ? STOP : PLAY; b.setAttribute('aria-label', p ? t('暂停', 'Pause') : t('播放', 'Play')); });
    all$('.lf-time').forEach(function (x) { x.innerHTML = (n ? clock(n) + '<i> / ' + clock(len()) + '</i>' : '<i>0:00 / </i>' + clock(len())); });
    all$('.lf-seek').forEach(function (r) { r.value = n / len() * 1000; r.style.setProperty('--p', n / len() * 100 + '%'); r.setAttribute('aria-valuetext', clock(n)); }); bar();
  }
  // The small bar: once the player has gone off the top, while the text is on the screen or the recording runs.
  function bar() { var b = $('.lf-up'); if (b) b.classList.toggle('lf-in', $('.lf-pl').getBoundingClientRect().bottom < 60 && (on() || $('.lf-end').getBoundingClientRect().top > 0)); }
  window.addEventListener('scroll', function () { if (cur) bar(); }, { passive: true });
  function dark() { all$('.lf-on').forEach(function (p) { p.classList.remove('lf-on'); }); at = -1; }
  var seen = function (p) { var r = p && p.getBoundingClientRect(); return !!r && r.bottom > 60 && r.top < innerHeight - 60; };
  function tick() {
    if (!cur || !A) return; var n = A.currentTime, s = cur.s, i;
    if (only && n >= only) { A.pause(); only = 0; }
    for (i = s.length - 1; i >= 0 && n < s[i][2] - .1; i--);
    if (i !== at) { var P = all$('.lf-p'), old = P[at], p = P[i]; dark(); at = i; if (p) { p.classList.add('lf-on');   // the page follows only a reader who is at the line: not one who has scrolled on
      if (on() && seen(old)) { var r = p.getBoundingClientRect(); if (r.bottom > innerHeight - 90 || r.top < 110) p.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } } }
    paint();
  }
  function play(to, end) {
    if (!A) { A = new Audio(); A.preload = 'none'; A.addEventListener('timeupdate', tick); ['play', 'pause', 'loadedmetadata'].forEach(function (e) { A.addEventListener(e, function () { A.playbackRate = rate; if (cur) { paint(); lock(); } }); });
      A.addEventListener('ended', function () { dark(); A.currentTime = 0; paint(); finish(); });
      A.addEventListener('error', function () { if (A.getAttribute('src')) all$('.lf-time').forEach(function (x) { x.textContent = t('录音没加载出来', 'Audio could not load'); }); }); }
    if (!A.getAttribute('src')) { A.src = D('mp3') + cur.id + '.mp3?v=' + cur.av; ga('article_play', { id: cur.id, mode: hid() ? 'listen' : 'read' }); card(); }
    only = end || 0; A.defaultPlaybackRate = rate; if (to != null) A.currentTime = to; var p = A.play(); if (p && p.catch) p.catch(function () { if (!A.error) paint(); });
  }
  function seek(x) { if (!A || !A.getAttribute('src')) return; only = 0; A.currentTime = Math.max(0, Math.min(x, len() - .2)); tick(); lock(); }
  // The phone's lock screen and the keyboard's media keys.
  var MS = navigator.mediaSession;
  function lock() { if (MS && MS.setPositionState && A && isFinite(A.duration)) try { MS.playbackState = on() ? 'playing' : 'paused'; MS.setPositionState({ duration: A.duration, playbackRate: rate, position: Math.min(A.currentTime, A.duration) }); } catch (e) {} }
  function card() {
    if (!MS || !window.MediaMetadata) return; var x = document.createElement('div'); x.innerHTML = cur.t; [].forEach.call(x.querySelectorAll('rt'), function (r) { r.remove(); });
    MS.metadata = new MediaMetadata({ title: x.textContent, artist: 'jpnotes.dev Daily Japanese ' + LV, artwork: cur.img ? [{ src: new URL(D('img') + cur.img, location.href).href, sizes: '1200x800', type: 'image/jpeg' }] : [] });
    var f = { play: function () { play(); }, pause: function () { A.pause(); }, seekbackward: function (d) { seek(A.currentTime - (d.seekOffset || 5)); }, seekforward: function (d) { seek(A.currentTime + (d.seekOffset || 5)); }, seekto: function (d) { seek(d.seekTime); } };
    for (var k in f) try { MS.setActionHandler(k, f[k]); } catch (e) {}
  }
  function quiet() { if (A) { A.pause(); A.removeAttribute('src'); A.load(); } at = -1; only = 0; }

  // ─── One story ───
  var WHO = { '女': 'Woman', '男': 'Man' }, wait = 0, IO = null;
  function text() {
    return cur.s.map(function (s, i) { return '<div class="lf-p ' + (s[5] ? 'lf-say' : 'lf-n') + '" data-i="' + i + '">' + (s[5] ? '<b lang="ja" class="lf-who' + (s[5] === '女' ? ' lf-f' : '') + '" title="' + t(s[5], WHO[s[5]]) + '"><span>' + (cur.who[s[5]] || s[5]) + '</span></b>' : '') + '<p class="lf-ja" lang="ja"><span data-wsp="' + esc(JSON.stringify(s[4])) + '">' + s[0] + '</span>' + (cur.av ? '<button type="button" class="lf-b" aria-label="' + t('听这一句', 'Play this line') + '" title="' + t('听这一句', 'Play this line') + '">' + PLAY + '</button>' : '') + '</p><p class="lf-tr">' + esc(s[1]) + '</p><button type="button" class="lf-see" aria-label="' + t('显示这一句', 'Show this line') + '"></button></div>'; }).join('');
  }
  function quiz() { return cur.q.map(function (q, i) { return '<div class="lf-q" data-i="' + i + '"><p class="lf-qt" lang="ja"><b>' + (i + 1) + '</b><span>' + q[0] + '</span></p>' + q[1].map(function (o, n) { return '<button type="button" lang="ja" data-o="' + n + '"><i>' + (n + 1) + '</i><span>' + o + '</span></button>'; }).join('') + '<p class="lf-x" role="status" hidden></p></div>'; }).join(''); }
  var ctl = function (a) { return '<button type="button" class="lf-play"></button><button type="button" class="lf-back" aria-label="' + t('后退 5 秒', 'Back 5 seconds') + '" title="' + t('后退 5 秒', 'Back 5 seconds') + '">' + BACK + '</button><input type="range" class="lf-seek" min="0" max="1000" value="0" aria-label="' + t('进度', 'Position') + '"><span class="lf-time"></span>' + (a || ''); };
  var speed = function (l) { return '<button type="button" class="lf-rate" aria-label="' + t('语速', 'Speed') + ' ' + rate + '×">' + l + '<b>' + rate + '×</b></button>'; };
  function day(d) { var x = new Date(d + 'T00:00:00Z'), f = function (o) { o.timeZone = 'UTC'; return x.toLocaleDateString(EN ? 'en-US' : 'zh-CN', o); }; return '<p class="lf-day"><b>' + x.getUTCDate() + '</b><span>' + (EN ? f({ month: 'long' }) : x.getUTCMonth() + 1 + '月') + ' · ' + f({ weekday: 'long' }) + '<br>' + esc(cur.tp) + '</span></p>'; }
  function render(a, go) {
    quiet(); cur = a;
    V.innerHTML = '<header class="lf-hd' + (a.img ? ' lf-pd' : '') + '">' + day(a.day) + '<div class="lf-tl"><h2 lang="ja">' + a.t + '</h2><p class="lf-sub">' + esc(a.tr) + '</p></div>' + (a.img ? '<img class="lf-pic" src="' + D('img') + a.img + '" alt="' + esc(a.tr) + '" width="1200" height="800" fetchpriority="high">' : '') + (a.n ? '<p class="lf-nt">' + esc(a.n) + '</p>' : '') + '</header>' +
      '<div class="lf-pl">' + (a.av ? '<div class="lf-row">' + ctl() + '</div>' : '') + '<div class="lf-tools"><button type="button" class="lf-show"></button><button type="button" class="lf-trs"></button>' + (a.av ? speed('<span>' + t('语速', 'Speed') + '</span>') : '') + '</div></div>' +
      '<p class="lf-hint"></p><div class="lf-tx">' + text() + '</div><p class="lf-end"><span lang="ja">おわり</span><small></small></p>' + next() +
      '<div class="lf-xt"><section class="lf-ws"><h3>' + t('今天的词', 'Today’s words') + '<button type="button" class="lf-wall"></button></h3><ul>' + a.v.map(function (w) { var e = a.w[w] || ['', '']; return '<li><span lang="ja" data-wsp="' + esc(JSON.stringify([[w, w]])) + '">' + (e[0] && e[0] !== w ? '<ruby>' + esc(w) + '<rt>' + esc(e[0]) + '</rt></ruby>' : esc(w)) + '</span><span>' + esc(e[1]) + '</span><button type="button" class="lf-wb" data-w="' + esc(w) + '"></button></li>'; }).join('') + '</ul></section>' +
      '<section class="lf-gs"><h3>' + t('用到的语法', 'Grammar used') + '</h3><ul>' + a.g.map(function (g) { return '<li><a href="' + g[1] + '" lang="ja">' + esc(g[0]) + '</a><span>' + esc(g[2]) + '</span></li>'; }).join('') + '</ul></section></div>' +
      '<section class="lf-qs"><h3>' + t('读懂了吗', 'Did you follow the story?') + '</h3><p>' + t('两道小题，想做就做。', 'Two short questions, if you feel like it.') + '</p><div class="lf-qq">' + quiz() + '</div></section>' +
      (a.src ? '<p class="lf-src"><a href="' + a.src[0] + '" target="_blank" rel="noopener">' + esc(a.src[1]) + '</a></p>' : '') + (a.av ? '<div class="lf-up lf-row">' + ctl(speed('') + '<button type="button" class="lf-show"></button>') + '</div>' : '');
    [].forEach.call(UL.children, function (li) { li.hidden = li.getAttribute('data-id') === a.id; }); L.hidden = !UL.querySelector('li:not([hidden])'); hide(!!(view.h && a.av)); trans(!view.n); state(); paint(); watch();
    var words = function () { if (window.jpWordTip && cur === a) { window.jpWordTip.add(V, a.w); all$('.lf-tx .q-w').forEach(function (x) { x.classList.toggle('lf-k', a.v.indexOf(x.getAttribute('data-k')) >= 0); }); wpaint(); } };
    if (window.jpWordTip) words(); else window.addEventListener('load', words);
    if (go) { document.documentElement.classList.remove('mbar-hidden'); window.scrollTo(0, Math.max(0, V.getBoundingClientRect().top + pageYOffset - 80)); }
    ga('article_open', { id: a.id, from: from }); from = 'list';
  }
  function next() {   // named, not linked: it opens on its day
    var d = new Date(Date.now() + 324e5 + 864e5).toISOString().slice(0, 10), x = cur.id === due()[0][0] && all.filter(function (y) { return y[2] === d; })[0];
    return x ? '<p class="lf-nx">' + t('明天：', 'Tomorrow: ') + '<span lang="ja">' + x[3] + '</span> <span>' + esc(x[4]) + '</span></p>' : '';
  }
  function state() { marks(); $('.lf-end small').textContent = done()[cur.id] ? t('✓ 学过了', '✓ Done') : ''; }
  function finish() { if (cur) { setDone(cur.id); state(); } }
  function watch() {   // read: the end of the text on the screen, 20 seconds or more after the story was opened
    var t0 = Date.now(); clearTimeout(wait); if (IO) IO.disconnect(); if (!window.IntersectionObserver) return;
    IO = new IntersectionObserver(function (es) { clearTimeout(wait); if (es[es.length - 1].isIntersecting) wait = setTimeout(finish, Math.max(0, t0 + 2e4 - Date.now())); }); IO.observe($('.lf-end'));
  }
  var MOUSE = !!window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;   // as in word-tip.js, where a mouse's click saves the word
  function veil(p, h) { var s = p.querySelector('[lang=ja].lf-ja>span'); s.inert = h; if (h) s.setAttribute('aria-hidden', 'true'); else s.removeAttribute('aria-hidden'); p.querySelector('.lf-see').hidden = !h; p.classList.toggle('lf-peek', !h); }
  function hide(h) {
    $('.lf-tx').classList.toggle('lf-hide', h); all$('.lf-p').forEach(function (p) { veil(p, h); }); $('.lf-tools').classList.toggle('lf-hide', h);
    all$('.lf-show').forEach(function (b) { var l = h ? t('显示文字', 'Show text') : t('隐藏文字', 'Hide text'); var up = b.closest('.lf-up'); b.innerHTML = (h ? SHUT : EYE) + (up ? '' : t('原文', 'Text')); b.classList.toggle('on', !h); b.setAttribute('aria-label', l); b.title = l; });
    $('.lf-hint').textContent = h ? t('先听。没听清的那句，点一下就能看到。', 'Listen first. Tap a line you missed to see it.') : MOUSE ? t('鼠标停在词上看意思，点一下加入生词本。', 'Point at a word for its meaning, click to save it.') : t('点一个词，看读音和意思。', 'Tap a word for its reading and meaning.');
  }
  function trans(on) { $('.lf-tx').classList.toggle('lf-notr', !on); var b = $('.lf-trs'); b.innerHTML = (on ? EYE : SHUT) + t('译文', 'Translation'); b.classList.toggle('on', on); b.setAttribute('aria-label', b.title = on ? t('隐藏译文', 'Hide translation') : t('显示译文', 'Show translation')); }
  function wpaint() {
    var W = window.jpWordTip, b = V.querySelectorAll('.lf-wb'), left = 0, a = $('.lf-wall'); if (!W || !a) return;
    [].forEach.call(b, function (x) { var on = W.has(x.getAttribute('data-w')); if (!on) left++; x.textContent = on ? '✓' : '＋'; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); x.setAttribute('aria-label', x.title = on ? t('从生词本移除', 'Remove from word list') : t('加入生词本', 'Add to word list')); });
    a.textContent = left ? t('全部加入生词本', 'Add all to word list') : t('✓ 都在生词本里', '✓ All in your word list'); a.disabled = !left;
  }
  window.addEventListener('jp-words', function () { if (cur) wpaint(); }); window.addEventListener('storage', function () { if (cur) wpaint(); });
  // Nothing after # = the page's own story (/n5-news/<slug>/), else the newest; -l / -r at the end are the first days' links.
  function route() {
    var m = /^#([a-z0-9-]+-n[1-5])(-[lr])?$/.exec(location.hash); if (m && cur && cur.id === m[1]) return;
    index().then(function () { var a = due(), x = m && a.filter(function (y) { return y[0] === m[1]; })[0] || OWN && a.filter(function (y) { return y[0] === OWN; })[0] || a.filter(function (y) { return y[2] <= today(); })[0] || a[0]; if (!x || cur && cur.id === x[0]) return; if (!m) from = !OWN ? 'auto' : /-news\//.test(document.referrer) ? 'list' : 'link'; else if (!cur) from = 'link';
      return fetch(D('src') + x[0] + '.' + (EN ? 'en' : 'zh') + '.json?v=' + D('v')).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { render(d, !!cur); }); }).catch(function () { if (!cur) lost(); });
  }
  V.addEventListener('click', function (e) {
    var q = function (s) { return e.target.closest(s); }, b;
    if (q('.lf-play')) { if (on()) A.pause(); else play(); }
    else if (q('.lf-back')) { if (A) seek(A.currentTime - 5); }
    else if (q('.lf-b')) { var s = cur.s[+q('.lf-p').getAttribute('data-i')]; play(s[2], s[3]); }
    else if (q('.lf-rate')) { rate = RATES[(RATES.indexOf(rate) + 1) % 4]; if (A) A.playbackRate = rate; all$('.lf-rate').forEach(function (x) { x.querySelector('b').textContent = rate + '×'; x.setAttribute('aria-label', t('语速', 'Speed') + ' ' + rate + '×'); }); try { localStorage.setItem(RK, String(rate)); } catch (x) {} ga('article_rate', { rate: rate }); }
    else if (q('.lf-trs')) { var o = $('.lf-tx').classList.contains('lf-notr'); trans(o); keep('n', !o); ga('article_tr', { id: cur.id, on: o ? 1 : 0 }); }
    else if (q('.lf-show')) { var h = !hid(); hide(h); keep('h', h); ga('article_show', { id: cur.id, on: h ? 0 : 1 }); }
    else if ((b = q('.lf-hide .lf-p'))) { veil(b, false); if (q('.lf-see')) { b = b.querySelector('.lf-b'); if (b) b.focus({ preventScroll: true }); } }
    else if ((b = q('.lf-q [data-o]'))) {
      var Q = b.closest('.lf-q'), c = cur.q[+Q.getAttribute('data-i')], n = +b.getAttribute('data-o'), y = Q.querySelectorAll('[data-o]'), x = Q.querySelector('.lf-x');
      [].forEach.call(y, function (z) { z.disabled = true; }); y[c[2]].classList.add('ok'); if (n !== c[2]) b.classList.add('no');
      x.textContent = (n === c[2] ? t('答对了。', 'Right. ') : t('正确答案是 ' + (c[2] + 1) + '。', 'The answer is ' + (c[2] + 1) + '. ')) + c[3]; x.hidden = false; ga('article_quiz', { id: cur.id, ok: n === c[2] ? 1 : 0 });
    }
    else if ((b = q('.lf-wb'))) window.jpWordTip.toggle(b.getAttribute('data-w'));
    else if (q('.lf-wall')) { var add = all$('.lf-wb').filter(function (y) { return !window.jpWordTip.has(y.getAttribute('data-w')); }); add.forEach(function (y) { window.jpWordTip.toggle(y.getAttribute('data-w')); }); ga('article_words', { id: cur.id, n: add.length }); }
    else if (q('.lf-gs a')) ga('article_grammar', { id: cur.id });
  });
  V.addEventListener('input', function (e) { if (!e.target.matches('.lf-seek')) return; var x = e.target.value / 1000 * len(); if (!A || !A.getAttribute('src')) play(x); else seek(x); });
  window.addEventListener('hashchange', route); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route); else route();
})();
