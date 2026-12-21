/* Grammar audio pages (/{level}-grammar-audio/, build.js): one mp3 per level and
 * language. Every line on the page carries data-l, its index in the timing list
 * #ga-t ([start, end, kind] seconds; kinds g pattern, m meaning, e example,
 * t translation). Modes: play all, one line and stop, loop one line, play one
 * lesson. "Read translations" off = the player jumps over the t lines. Lesson
 * headings / chips (data-go) start a lesson; folded extra examples (data-mp3)
 * play their own lesson mp3. Position is remembered per page.
 * A page may set window.jpGaSkip(i, from) → true to jump over line i while
 * playing on (vocabulary list: words not in the word list, filtered-out words);
 * `from` is the line the reader last started by hand, so that one still plays.
 * #ga-lessonNN in the address (a lesson's "本课听读" row) = that lesson only: its
 * points, its stretch of the track on the bar, ▶ stops at its end (aileen, 2026-12-21). */
(function () {
  var root = document.getElementById('ga'), a = document.getElementById('ga-a'), T;
  if (!root || !a) return;
  try { T = JSON.parse(document.getElementById('ga-t').textContent); } catch (e) { return; }
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var page = root.getAttribute('data-page'), KEY = 'jp_ga_' + page;
  var els = {}, cur = -1, from = -1, stopAt = null, mode = 'all', played = false, readTr = ls.get('jp_ga_tr') !== '0', readM = ls.get('jp_ga_m') !== '0';
  // What is read (grammar audio pages, data-ga-say): all; ja = pattern + examples
  // (no meaning, no translation); ex = examples only (translations per readTr).
  var say = document.querySelector('[data-ga-say]') ? (ls.get('jp_ga_say') || 'all') : 'all';
  function skipK(k) {
    if (say === 'ja') return k === 'm' || k === 't';
    if (say === 'ex') return k === 'g' || k === 'm' || (k === 't' && !readTr);
    return (k === 't' && !readTr) || (k === 'm' && !readM);
  }
  [].forEach.call(root.querySelectorAll('[data-l]'), function (e) { els[e.getAttribute('data-l')] = e; });
  // Lesson starts (line indices), for "this lesson" and the chip that lights up.
  var starts = [].map.call(root.querySelectorAll('h2[data-go]'), function (h) { return +h.getAttribute('data-go'); });
  var chips = document.querySelectorAll('.ga-toc a[data-go]');
  var pb = document.getElementById('ga-play'), seek = document.getElementById('ga-seek'), time = document.getElementById('ga-time');
  var trBtn = document.getElementById('ga-trs');

  function fmt(s) { s = Math.max(0, s || 0); return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }
  function lineAt(t) { var lo = 0, hi = T.length - 1, r = -1; while (lo <= hi) { var m = (lo + hi) >> 1; if (T[m][0] <= t + 0.05) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
  function lessonOf(i) { var r = 0; for (var k = 0; k < starts.length; k++) if (starts[k] <= i) r = k; return r; }
  function lessonEnd(i) { var k = lessonOf(i); return k + 1 < starts.length ? starts[k + 1] - 1 : T.length - 1; }
  // The one lesson shown: { k, lo, hi, t0, t1 } (lines, seconds), null = the whole level.
  var only = null;
  function endAt(i) { return mode === 'one' || mode === 'loop' ? i : mode === 'lesson' ? lessonEnd(i) : only ? only.hi : null; }
  function clock(t) {
    var d = only ? only.t1 - only.t0 : a.duration || +root.getAttribute('data-dur'), x = only ? Math.min(d, Math.max(0, t - only.t0)) : t;
    if (d) seek.value = Math.round(x / d * 1000);
    time.textContent = fmt(x) + ' / ' + fmt(d);
  }
  var lastChip = -1;
  function mark(i, scroll) {
    if (i === cur) return;
    if (els[cur]) els[cur].classList.remove('ga-cur');
    cur = i;
    lyr(i);
    var k = i >= 0 ? lessonOf(i) : -1;
    if (k !== lastChip) { if (chips[lastChip]) chips[lastChip].classList.remove('on'); if (chips[k]) chips[k].classList.add('on'); lastChip = k; }
    var e = els[i]; if (!e) return;
    if (window.jpGaShowLine) window.jpGaShowLine(i);   // group view: turn to the line's group
    e.classList.add('ga-cur');
    // Follow the reading like the podcast pages: the current line in the middle,
    // except for 4 s after the reader scrolled themselves.
    if (scroll) follow(e);
  }
  // Not while the page is hidden (screen locked, another tab): iOS can drop or
  // stall a smooth scroll started then, and the line would never be followed
  // again until the next one; on coming back, jump to the current line instead.
  // A far jump is instant too (a long smooth scroll is easy to interrupt).
  function follow(e) {
    if (document.hidden || Date.now() - userScroll <= 4000) return;
    var r = e.getBoundingClientRect(), far = Math.abs(r.top + r.height / 2 - innerHeight / 2) > innerHeight * 1.5;
    e.scrollIntoView({ behavior: far ? 'auto' : 'smooth', block: 'center' });
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !a.paused && els[cur]) setTimeout(function () { if (els[cur]) follow(els[cur]); }, 300);
  });
  addEventListener('pageshow', function () { if (!a.paused && els[cur]) follow(els[cur]); });
  var userScroll = 0;
  ['wheel', 'touchmove', 'keydown'].forEach(function (ev) {
    addEventListener(ev, function (e) { if (ev !== 'keydown' || /^(Page|Arrow(Up|Down)|Home|End)/.test(e.key)) userScroll = Date.now(); }, { passive: true });
  });
  function first() {
    if (played) return; played = true;
    if (window.gaEvent) window.gaEvent('grammar_audio', only ? { page: page, one: only.id } : { page: page });
  }
  function go() { first(); var p = a.play(); if (p && p.catch) p.catch(function () {}); }
  function seekTo(i) { a.currentTime = T[i][0]; mark(i, true); }
  function playLine(i) {
    if (!T[i]) return;
    from = i;
    stopAt = endAt(i);
    seekTo(i); go();
  }
  function playFrom(i, lesson) {
    if (!T[i]) return;
    from = i;
    if (lesson) setMode('lesson');
    stopAt = mode === 'lesson' ? lessonEnd(i) : only ? only.hi : null;
    seekTo(i); go();
  }

  // For other scripts on the page (vocabulary quick sort): play lines i…j once.
  window.jpGaPlay = function (i, j) { if (!T[i]) return; from = i; seekTo(i); stopAt = Math.min(j, T.length - 1); go(); };
  window.jpGaPause = function () { a.pause(); stopAt = null; };
  // …or carry on from line i in the current mode (vocabulary list: a page picked while playing)
  window.jpGaFrom = function (i) { playFrom(i); };
  // Swap to another track with the same line layout (vocabulary list: Japanese-only
  // definitions); keeps the place by line, keeps playing if it was.
  window.jpGaTrack = function (src, lines, dur) {
    var at = cur, was = !a.paused;
    a.pause(); T = lines; root.setAttribute('data-dur', dur); a.src = src;
    a.addEventListener('loadedmetadata', function once() {
      a.removeEventListener('loadedmetadata', once);
      if (T[at]) a.currentTime = T[at][0];
      if (was) go();
    });
    a.load();
    time.textContent = fmt(at >= 0 && T[at] ? T[at][0] : 0) + ' / ' + fmt(dur);
  };

  a.addEventListener('timeupdate', function () {
    var t = a.currentTime, i = lineAt(t);
    if (stopAt != null && t >= T[stopAt][1]) {
      if (mode === 'loop') { a.currentTime = T[stopAt][0]; return; }
      a.pause(); stopAt = null; return;
    }
    // Skip a line that won't be played already in the silence before it (every
    // gap is ≥ 0.5 s, timeupdate comes every ~0.25 s): waiting for the line itself
    // let its first syllables through.
    if (i >= 0 && T[i + 1] && t >= T[i][1] && !a.paused && mode !== 'one' && mode !== 'loop' &&
        (skipK(T[i + 1][2]) || (window.jpGaSkip && window.jpGaSkip(i + 1, from)))) i = i + 1;
    // A line not read (translations / meanings off, Japanese or examples only):
    // jump from its start past it — and past the ones right after it that are skipped too.
    if (i >= 0 && skipK(T[i][2]) && t < T[i][1] - 0.15 && mode !== 'one' && mode !== 'loop') {
      var j = i + 1; while (T[j] && skipK(T[j][2])) j++;
      if ((stopAt != null && j > stopAt) || !T[j]) { a.pause(); stopAt = null; return; }
      a.currentTime = T[j][0]; i = j;
    }
    if (window.jpGaSkip && !a.paused && mode !== 'one' && mode !== 'loop' && i >= 0 && window.jpGaSkip(i, from)) {
      var j = i + 1; while (T[j] && window.jpGaSkip(j, from)) j++;
      // past the last line that plays: start over from the first one (a loop of
      // "my words"), unless a lesson/group is playing, which just ends
      if (!T[j] && stopAt == null) { j = 0; while (j < i && window.jpGaSkip(j, from)) j++; if (j >= i) j = T.length; }
      if (!T[j] || (stopAt != null && j > stopAt)) { a.pause(); stopAt = null; return; }
      a.currentTime = T[j][0]; i = j;
    }
    mark(i, !a.paused);
    clock(t);
  });
  a.addEventListener('play', function () { pb.classList.add('on'); pb.setAttribute('aria-label', pb.getAttribute('data-pause')); });
  a.addEventListener('pause', function () { pb.classList.remove('on'); pb.setAttribute('aria-label', pb.getAttribute('data-play')); if (!only) ls.set(KEY, String(a.currentTime)); });
  pb.addEventListener('click', function () {
    if (!a.paused) return a.pause();
    if (only && (cur < only.lo || cur > only.hi || a.currentTime >= only.t1 - 0.3)) return playLine(only.lo);
    if (mode !== 'all' && cur >= 0) return playLine(cur);
    if (only) stopAt = only.hi;
    go();
  });
  seek.addEventListener('input', function () { if (a.duration) { a.currentTime = only ? only.t0 + seek.value / 1000 * (only.t1 - only.t0 - 0.2) : seek.value / 1000 * a.duration; stopAt = only ? only.hi : null; } });

  function setMode(m) {
    mode = m;
    [].forEach.call(document.querySelectorAll('[data-ga-mode]'), function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-ga-mode') === m)); });
    stopAt = a.paused || cur < 0 ? null : endAt(cur);
  }
  [].forEach.call(document.querySelectorAll('[data-ga-mode]'), function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-ga-mode')); });
  });
  document.getElementById('ga-rate').addEventListener('change', function (e) { a.playbackRate = +e.target.value; extra.playbackRate = a.playbackRate; });
  function showTr() { trBtn.setAttribute('aria-pressed', String(readTr)); root.classList.toggle('ga-notr', !readTr); }
  trBtn.addEventListener('click', function () { readTr = !readTr; ls.set('jp_ga_tr', readTr ? '1' : '0'); showTr(); });
  var mBtn = document.getElementById('ga-ms');
  if (mBtn) {
    mBtn.setAttribute('aria-pressed', String(readM));
    mBtn.addEventListener('click', function () { readM = !readM; ls.set('jp_ga_m', readM ? '1' : '0'); mBtn.setAttribute('aria-pressed', String(readM)); });
  } else readM = true;
  showTr();
  function showSay() { [].forEach.call(document.querySelectorAll('[data-ga-say]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-ga-say') === say)); }); }
  [].forEach.call(document.querySelectorAll('[data-ga-say]'), function (b) {
    b.addEventListener('click', function () { say = b.getAttribute('data-ga-say'); ls.set('jp_ga_say', say); showSay(); if (window.gaEvent) window.gaEvent('grammar_audio_say', { say: say, page: page }); });
  });
  showSay();
  document.getElementById('ga-hide').addEventListener('click', function (e) {
    var on = root.classList.toggle('ga-hidden'); e.currentTarget.setAttribute('aria-pressed', String(on));
  });

  // Folded extra examples: not in the track; each plays its own lesson mp3.
  var extra = new Audio(), extraEl = null;
  function stopExtra() { extra.pause(); if (extraEl) extraEl.classList.remove('ga-cur'); extraEl = null; }
  extra.addEventListener('ended', stopExtra);
  a.addEventListener('play', stopExtra);

  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]');
    if (g) {
      e.preventDefault();
      var i = +g.getAttribute('data-go'), h = root.querySelector('h2[data-go="' + i + '"]');
      if (g.tagName === 'A' && h) h.scrollIntoView({ behavior: 'smooth' });
      playFrom(i, g.hasAttribute('data-lesson'));
      return;
    }
    if (!root.contains(e.target) || e.target.closest('a,summary')) return;
    var x = e.target.closest('[data-mp3]');
    if (x) {
      a.pause(); stopExtra(); extraEl = x; x.classList.add('ga-cur');
      extra.src = x.getAttribute('data-mp3'); extra.playbackRate = a.playbackRate; first();
      var p = extra.play(); if (p && p.catch) p.catch(function () {});
      return;
    }
    var l = e.target.closest('[data-l]'); if (l) playLine(+l.getAttribute('data-l'));
  });
  document.addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Space' && !e.target.closest('button,a,summary')) { e.preventDefault(); pb.click(); }
    else if (e.key === 'ArrowRight' && cur < (only ? only.hi : T.length - 1)) { e.preventDefault(); playLine(cur + 1); }
    else if (e.key === 'ArrowLeft' && cur > (only ? only.lo : 0)) { e.preventDefault(); playLine(cur - 1); }
  });

  // ─── Ten at a time (grammar audio pages, #ga-groups) ───
  // Only one group of 10 grammar points is shown; ▶ plays that group and stops;
  // playing on into the next group turns the page there. Off = the lesson view.
  var gbox = document.getElementById('ga-groups');
  if (gbox) (function () {
    var zh = gbox.getAttribute('data-zh') === '1', G = 10, its = [].slice.call(root.querySelectorAll('section.ga-it'));
    if (its.length <= G) { gbox.remove(); return; }
    var ng = Math.ceil(its.length / G), ranges = [], lineGroup = {};
    for (var g = 0; g < ng; g++) {
      var lo = Infinity, hi = -1;
      its.slice(g * G, g * G + G).forEach(function (s) {
        [].forEach.call(s.querySelectorAll('[data-l]'), function (x) { var l = +x.getAttribute('data-l'); lineGroup[l] = g; if (l < lo) lo = l; if (l > hi) hi = l; });
      });
      ranges.push([lo, hi]);
    }
    var on = ls.get('jp_ga_grp') !== '0', grp = Math.min(ng - 1, +ls.get(KEY + '_g') || 0), ctl = document.getElementById('ga-ctl');
    function T2(a, b) { return zh ? a : b; }
    window.jpGaDraw = draw;
    function draw() {
      if (only) return;
      root.classList.toggle('ga-grouped', on); if (ctl) ctl.classList.toggle('ga-grouped', on);
      its.forEach(function (s, k) { s.hidden = on && Math.floor(k / G) !== grp; });
      var h = '', tog = '<button type="button" data-gtog>' + (on ? T2('按课看', 'By lesson') : T2('每组 10 个', '10 at a time')) + '</button>';
      if (on) {
        h += '<button type="button" data-gstep="-1" aria-label="' + T2('上一组', 'Previous group') + '"' + (grp ? '' : ' disabled') + '>‹</button><select data-gsel aria-label="' + T2('选一组', 'Group') + '">';
        for (var k = 0; k < ng; k++) h += '<option value="' + k + '"' + (k === grp ? ' selected' : '') + '>' + (k * G + 1) + '–' + Math.min(its.length, k * G + G) + '</option>';
        h += '</select><button type="button" data-gstep="1" aria-label="' + T2('下一组', 'Next group') + '"' + (grp < ng - 1 ? '' : ' disabled') + '>›</button><button type="button" class="ga-gplay" data-gplay>▶ ' + T2('播放<span class="ga-lg">本组</span>', 'Play<span class="ga-lg"> this group</span>') + '</button>';
      }
      h += tog;
      gbox.innerHTML = h;
    }
    function turn(g, scroll) {
      grp = g; ls.set(KEY + '_g', String(g)); draw();
      if (scroll) root.scrollIntoView({ block: 'start' });
    }
    window.jpGaShowLine = function (i) { if (!only && on && lineGroup[i] != null && lineGroup[i] !== grp) turn(lineGroup[i], false); };
    gbox.addEventListener('change', function (e) { if (e.target.matches('[data-gsel]')) { a.pause(); turn(+e.target.value, true); } });
    gbox.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-gtog')) { on = !on; ls.set('jp_ga_grp', on ? '1' : '0'); if (on && cur >= 0 && lineGroup[cur] != null) grp = lineGroup[cur]; draw(); return; }
      if (b.hasAttribute('data-gstep')) { a.pause(); return turn(grp + +b.getAttribute('data-gstep'), true); }
      // play the group once: its first line … its last
      window.jpGaPlay(ranges[grp][0], ranges[grp][1]);
      if (window.gaEvent) window.gaEvent('grammar_audio_group', { page: page, g: grp + 1 });
    });
    draw();
  })();

  // ─── One lesson (#ga-lessonNN) ───
  var h1El = document.querySelector('.quiz-head h1'), leadEl = document.querySelector('.quiz-head h1 + p'), whole = h1El && leadEl && [h1El.innerHTML, leadEl.innerHTML];
  function oneNav(at) { var o = document.createElement('p'); o.className = 'ga-one'; o.innerHTML = at; return o; }
  function setOnly(id) {
    var h = id && root.querySelector('h2#ga-' + id + '[data-go]'), zh = /^zh/.test(document.documentElement.lang || ''), hs = [].slice.call(root.querySelectorAll('h2[data-go]'));
    if (!whole || (!h && !only) || (h && only && only.id === id)) return;
    a.pause(); stopAt = null;
    [].forEach.call(document.querySelectorAll('.ga-one'), function (x) { x.remove(); });
    var k = hs.indexOf(h), its = [], sm;
    if (h) {
      for (var e = h.nextElementSibling; e && !(e.tagName === 'H2' && e.hasAttribute('data-go')); e = e.nextElementSibling) if (e.classList.contains('ga-it')) its.push(e);
      var lo = +h.getAttribute('data-go'), hi = lessonEnd(lo), n = +id.replace(/\D/g, ''), dir = zh ? '/zh/' : '/';
      only = { id: id, k: k, lo: lo, hi: hi, t0: T[lo][0], t1: T[hi][1] };
      setMode('all');
      sm = h.querySelector('small');
      h1El.textContent = zh ? '第 ' + n + ' 课听读' : 'Lesson ' + n + ' audio';
      leadEl.textContent = (sm ? sm.textContent + (zh ? '。' : '. ') : '') + (zh ? '这一课的 ' + its.length + ' 个语法点，连例句一起朗读，' + fmt(only.t1 - only.t0) + '。点任意一行，从那里开始听。' : 'The ' + its.length + ' grammar point' + (its.length > 1 ? 's' : '') + ' of this lesson, examples read aloud, ' + fmt(only.t1 - only.t0) + '. Tap any line to start there.');
      var lv = page.replace(/^.*(n[1-5]).*$/i, '$1').toUpperCase();
      leadEl.after(oneNav('<a href="' + dir + id + '/#le-practise">' + (zh ? '← 回到第 ' + n + ' 课' : '← Back to lesson ' + n) + '</a><a href="' + location.pathname + '" data-gaall>' + (zh ? '看 ' + lv + ' 全部语法点' : 'All ' + lv + ' grammar points') + '</a>'));
      var nx = hs[k + 1], pv = hs[k - 1], ln = function (x, b) { var m = +x.id.replace(/\D/g, ''); return '<a href="#' + x.id + '">' + (zh ? (b ? '← 第 ' + m + ' 课听读' : '第 ' + m + ' 课听读 →') : (b ? '← Lesson ' + m : 'Lesson ' + m + ' →')) + '</a>'; };
      root.after(oneNav((pv ? ln(pv, true) : '<span></span>') + (nx ? ln(nx) : '')));
    } else { only = null; h1El.innerHTML = whole[0]; leadEl.innerHTML = whole[1]; }
    [].forEach.call(root.querySelectorAll('section.ga-it'), function (x) { x.hidden = !!only && its.indexOf(x) < 0; });
    document.body.classList.toggle('ga-only', !!only);
    if (!only && window.jpGaDraw) window.jpGaDraw();
    H1 = h1El.textContent;
    if (only) {
      if (a.readyState) a.currentTime = only.t0;
      else a.addEventListener('loadedmetadata', function once() { a.removeEventListener('loadedmetadata', once); if (only && a.currentTime < 1) a.currentTime = only.t0; });
      mark(only.lo, false); clock(only.t0);
    } else clock(a.currentTime);
    scrollTo(0, 0);
  }
  function hashLesson() { return (location.hash.match(/^#ga-(lesson\d+)$/) || [])[1]; }
  addEventListener('hashchange', function () { setOnly(hashLesson()); });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-gaall]') || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); history.pushState(null, '', location.pathname + location.search); setOnly(null);
  });
  addEventListener('popstate', function () { setOnly(hashLesson()); });
  if (hashLesson()) setOnly(hashLesson());

  var saved = only ? 0 : +ls.get(KEY);
  if (saved > 1) {
    var i0 = lineAt(saved);
    a.addEventListener('loadedmetadata', function once() { a.removeEventListener('loadedmetadata', once); if (a.currentTime < 1 && T[i0]) a.currentTime = T[i0][0]; });
    mark(i0, false);
    time.textContent = fmt(saved) + ' / ' + fmt(+root.getAttribute('data-dur'));
  }
  // ===== Lyrics (2026-11-30): the line being read outside the page =====
  // Lock screen / notification / the system's Now Playing (Media Session): the
  // Japanese line as the title and its meaning or translation as the artist,
  // prev / next = the previous / next word or example. Desktop Chrome / Edge also
  // get 浮窗字幕 (floating captions): an always-on-top little window (Document Picture-in-Picture)
  // showing the line with its furigana, the translation and play / prev / next —
  // like a music player's desktop lyrics, in dim fixed colours so it stays out of the
  // way over other windows. Other browsers don't show the button.
  function clean(e, keepRuby) {
    var c = e.cloneNode(true);
    // The meaning shown on the page only: 意思 中文 / 日本語 (#ga.ga-ja) picks .ga-mj or .ga-mn.
    var hide = root.classList.contains('ga-ja') && c.classList.contains('ga-hasja') ? '.ga-mn' : '.ga-mj';
    [].forEach.call(c.querySelectorAll('button, .ga-x, .ga-n, .ga-badge, [aria-hidden="true"], ' + hide + (keepRuby ? '' : ', rt, rp')), function (x) { x.remove(); });
    return keepRuby ? c.innerHTML : c.textContent.replace(/\s+/g, ' ').trim();
  }
  // The pair on screen for line i: the Japanese line (pattern / word, or example)
  // and the line that explains it (meaning, or translation).
  function pair(i) {
    if (!T[i]) return null;
    var k = T[i][2], base = (k === 'm' || k === 't') && T[i - 1] ? i - 1 : i, sub = T[base + 1] && /^[mt]$/.test(T[base + 1][2]) ? base + 1 : -1;
    return { base: base, sub: sub, on: i };
  }
  var H1 = (document.querySelector('h1') || {}).textContent || document.title, msLast = '';
  var ICON = [{ src: '/favicon-512.png', sizes: '512x512', type: 'image/png' }];
  function lyr(i) {
    var p = pair(i);
    if (!p || !els[p.base]) return;
    var main = clean(els[p.base]), sub = p.sub >= 0 && els[p.sub] ? clean(els[p.sub]) : '';
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined' && main + sub !== msLast) {
      msLast = main + sub;
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: main, artist: sub || H1, album: H1, artwork: ICON }); } catch (e) {}
    }
    if (pip) pipDraw(p);
  }
  // The next / previous Japanese line (word, pattern or example) that is read.
  function step(d) {
    var j = (pair(cur) || { base: cur }).base + d;
    while (T[j] && (/^[mt]$/.test(T[j][2]) || skipK(T[j][2]) || (window.jpGaSkip && window.jpGaSkip(j, from)))) j += d;
    if (!T[j] || (only && (j < only.lo || j > only.hi))) return;
    from = j; stopAt = only ? only.hi : null; seekTo(j); go();
  }
  if ('mediaSession' in navigator) {
    var msH = { play: function () { go(); }, pause: function () { a.pause(); }, previoustrack: function () { step(-1); }, nexttrack: function () { step(1); } };
    Object.keys(msH).forEach(function (k) { try { navigator.mediaSession.setActionHandler(k, msH[k]); } catch (e) {} });
  }

  var pip = null, zhUI = /^zh/.test(document.documentElement.lang || '');
  function pipDraw(p) {
    var d = pip.document, m = d.getElementById('m'), s2 = d.getElementById('s');
    m.innerHTML = els[p.base] ? clean(els[p.base], true) : '';
    s2.textContent = p.sub >= 0 && els[p.sub] ? clean(els[p.sub]) : '';
    m.classList.toggle('on', p.on === p.base); s2.classList.toggle('on', p.on === p.sub);
  }
  function pipPlay() { if (pip) pip.document.getElementById('pp').textContent = a.paused ? '▶' : '❚❚'; }
  a.addEventListener('play', pipPlay); a.addEventListener('pause', pipPlay);
  if ('documentPictureInPicture' in window) {
    var lb = document.createElement('button');
    lb.type = 'button'; lb.id = 'ga-lyr';
    lb.textContent = zhUI ? '浮窗字幕' : 'Floating captions';
    lb.title = zhUI ? '在桌面上浮一个小窗显示正在念的句子，切到别的窗口也看得到' : 'A small always-on-top window with the line being read, visible over other windows';
    var rate = document.getElementById('ga-rate');
    rate.parentNode.insertBefore(lb, rate.nextSibling);
    lb.addEventListener('click', function () {
      if (pip) { pip.close(); return; }
      documentPictureInPicture.requestWindow({ width: 480, height: 170 }).then(function (w) {
        pip = w;
        var st = w.document.createElement('style');
        st.textContent = 'html,body{margin:0;height:100%;background:#17171a;color:#a9a9b0;font-family:"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic","PingFang SC","Microsoft YaHei",sans-serif}' +
          'body{display:flex;flex-direction:column;justify-content:center;gap:.35rem;padding:.7rem 1rem;box-sizing:border-box}' +
          '#m{font-size:1.45rem;line-height:1.9;opacity:.6}#m.on{opacity:1}#m rt{font-size:.5em;opacity:.6}#m b,#m strong,#m .ga-hl{color:#b87878}' +
          '#s{font-size:1rem;color:#6e6e76;opacity:.7}#s.on{opacity:1}' +
          '.c{display:flex;gap:.5rem;margin-top:.2rem;opacity:.45}.c:hover{opacity:1}.c button{font:inherit;font-size:.9rem;padding:.2rem .7rem;border-radius:7px;border:1px solid #2c2c31;background:transparent;color:#8a8a92;cursor:pointer}';
        w.document.head.appendChild(st);
        w.document.title = H1;
        w.document.body.innerHTML = '<div id="m"></div><div id="s"></div><div class="c"><button id="pv" title="' + (zhUI ? '上一句' : 'Previous') + '">⏮</button><button id="pp"></button><button id="nx" title="' + (zhUI ? '下一句' : 'Next') + '">⏭</button></div>';
        w.document.getElementById('pv').onclick = function () { step(-1); };
        w.document.getElementById('nx').onclick = function () { step(1); };
        w.document.getElementById('pp').onclick = function () { if (a.paused) go(); else a.pause(); };
        lb.setAttribute('aria-pressed', 'true');
        w.addEventListener('pagehide', function () { pip = null; lb.setAttribute('aria-pressed', 'false'); });
        pipPlay();
        var p = pair(cur >= 0 ? cur : 0); if (p) pipDraw(p);
        if (window.gaEvent) window.gaEvent('lyrics_pip', { page: page });
      }).catch(function () {});
    });
  }
})();
