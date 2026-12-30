/* /2026/ : 我的 2026 日语小结 (2026-12-31, the owner). One screen after another, from the night of 大晦日 to the first sunrise.
 * Everything is counted here, in the browser, from the reader's own record (jp_quiz_v1, jp_time, jp_grammar_checks); nothing is
 * sent. Only days of 2026 count, so it stays the same when it is opened in January. A screen with nothing to say is left out.
 * The heart: 今年の漢字, as Japan chooses one every December — KANJI below, the one the record goes furthest beyond (score());
 * and one the reader picks for 2027, which works without any record, so that a friend who scans the picture can take part.
 * Home shows the way in until END_HOME (home-dash.js), the page sends to the home page after END.
 * GA recap_open {n: screens, data}, recap_end {kanji}, recap_pick {k}, recap_share {how, kanji, k}, recap_go {to}. */
(function () {
  var el = document.getElementById('rc-app'); if (!el) return;
  var EN = document.documentElement.lang === 'en' || document.body.classList.contains('lang-en'), HOME = EN ? '/' : '/zh/', END = '2027-01-31';
  var Y = '2026-', T0 = +new Date(2026, 0, 1), T1 = +new Date(2027, 0, 1), PK = 'jp_recap_27';
  function t(zh, en) { return EN ? en : zh; }
  function ga(n, p) { if (window.gaEvent) window.gaEvent(n, p || {}); }
  function lsJ(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function p2(n) { return ('0' + n).slice(-2); }
  function key(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function date(k) { return new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8)); }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(k) { var d = date(k); return EN ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; }
  if (key(new Date()) > END) { location.replace(HOME); return; }

  // ─── The year, counted ───
  function count() {
    var S = window.jpRecord.read(), tm = lsJ('jp_time'), C = lsJ('jp_grammar_checks'), D = {}, k, i, o = { days: 0, q: 0, hours: [], lv: {}, back: 0, ck: 0, dk: 0, n: 0 };
    for (i = 0; i < 24; i++) o.hours.push(0);
    var on = function (d, q) { if (d.slice(0, 5) === Y) D[d] = Math.max(D[d] || 0, q || 1); };
    for (k in S.days) if (S.days[k] > 0) { on(k, S.days[k]); if (k.slice(0, 5) === Y) o.q += S.days[k]; }
    for (k in S.cardDays || {}) if (S.cardDays[k]) on(k);
    for (k in S.mk || {}) if (/^\d{4}-/.test(k)) on(k);
    var secs = 0; [tm.d || {}].concat(Object.keys(tm.o || {}).map(function (x) { return tm.o[x] || {}; })).forEach(function (m) {
      for (var d in m) { var s = 0; for (var c in m[d]) s += +m[d][c] || 0; if (s >= 60) on(d); if (d.slice(0, 5) === Y) secs += s; } });
    o.secs = secs;
    for (k in S.answers) {
      var a = (S.answers[k] || []).filter(function (x) { return x.t * 1000 >= T0 && x.t * 1000 < T1; }); if (!a.length) continue;
      o.n++; a.forEach(function (x) { var d = new Date(x.t * 1000); o.hours[d.getHours()]++; on(key(d)); });
      var L = (/^n([1-5])-/.exec(k) || [])[1]; if (L) o.lv['N' + L] = (o.lv['N' + L] || 0) + 1;
      if (/-ck-/.test(k)) o.ck++; if (/-dk-/.test(k)) o.dk++;
      if (a[a.length - 1].ok && a.some(function (x) { return !x.ok; })) o.back++;
    }
    var hs = o.hours.reduce(function (x, y) { return x + y; }, 0); o.hs = hs; if (o.q < hs) o.q = hs;
    var part = function (l) { return hs ? l.reduce(function (x, h) { return x + o.hours[h]; }, 0) / hs : 0; };
    o.night = part([22, 23, 0, 1, 2, 3]); o.morning = part([5, 6, 7, 8]);
    o.words = []; for (k in S.words) if (window.jpWords.begun(S.words[k]) && !(S.words[k].t >= T1 && (S.words[k].k || 0) <= 1)) o.words.push(k);
    o.best = o.words.filter(function (w) { return S.words[w].r && w.length <= 6; }).sort(function (x, y) { return (S.words[y].k || 0) - (S.words[x].k || 0); }).slice(0, 6).map(function (w) { return [w, S.words[w].r]; });
    o.gram = Object.keys(C).filter(function (x) { return x.slice(0, 2) === 'g:' && C[x] && !(+C[x] < 0) && !(+C[x] >= T1); }).length;
    o.mock = 0; for (k in S.mock) o.mock += ((S.mock[k] || {}).attempts || []).filter(function (x) { return x.start >= T0 && x.start < T1; }).length;
    var ds = Object.keys(D).sort(), run = 0, last = ''; o.D = D; o.days = ds.length; o.first = ds[0] || ''; o.run = 0; o.top = ''; 
    ds.forEach(function (d) { var y = date(d); y.setDate(y.getDate() - 1); run = key(y) === last ? run + 1 : 1; last = d; if (run > o.run) { o.run = run; o.runTo = d; } if (!o.top || D[d] > D[o.top]) o.top = d; });
    o.topQ = o.top ? S.days[o.top] || 0 : 0;
    o.lvTop = Object.keys(o.lv).sort(function (x, y) { return o.lv[y] - o.lv[x]; })[0] || '';
    o.any = o.days > 0 || o.words.length > 0;
    return o;
  }

  // ─── 今年の漢字 ───   [kanji, reading, how far beyond its mark, why]
  function score(o) {
    var L = [
      ['継', 'けい・つぐ', o.run / 7, t('最长连续学了 ' + o.run + ' 天。「継続は力なり」，坚持就是力量。', 'Your longest run was ' + o.run + ' days. 継続は力なり: keeping at it is strength.')],
      ['夜', 'よる', o.hs >= 30 ? o.night / .45 : 0, t('有 ' + Math.round(o.night * 100) + '% 的题，是晚上 10 点以后做的。夜深了，你还在学。', Math.round(o.night * 100) + '% of your answers came after 10 at night. The town was asleep and you were not.')],
      ['朝', 'あさ', o.hs >= 30 ? o.morning / .3 : 0, t('有 ' + Math.round(o.morning * 100) + '% 的题，是早上 9 点前做的。一天从日语开始。', Math.round(o.morning * 100) + '% of your answers came before 9 in the morning. Your day began with Japanese.')],
      ['聴', 'ちょう・きく', o.n >= 30 ? o.ck / o.n / .4 : 0, t('做了 ' + num(o.ck) + ' 道听力题。听得多，耳朵就熟了。', 'You answered ' + num(o.ck) + ' listening questions. Ears learn by listening.')],
      ['読', 'どく・よむ', o.n >= 30 ? o.dk / o.n / .35 : 0, t('做了 ' + num(o.dk) + ' 道阅读题，一篇一篇读过来的。', 'You answered ' + num(o.dk) + ' reading questions, one text after another.')],
      ['語', 'ご・かたる', o.words.length / 100, t('背过 ' + num(o.words.length) + ' 个单词。会的词越多，能说的话越多。', 'You studied ' + num(o.words.length) + ' words. Every one of them is something you can now say.')],
      ['挑', 'ちょう・いどむ', o.mock / 2, t('做了 ' + o.mock + ' 次模拟考试。「挑む」就是迎上去。', 'You sat ' + o.mock + ' mock tests. 挑む means to take on a challenge.')],
      ['克', 'こく', o.back / 20, t('有 ' + num(o.back) + ' 道以前答错的题，后来答对了。这就叫「克服」。', num(o.back) + ' questions you once missed, you later got right. That is 克服, overcoming.')],
      ['解', 'かい・とく', o.q / 500, t('一共答了 ' + num(o.q) + ' 次题，一道一道解开的。', 'You answered ' + num(o.q) + ' times, untangling them one by one.')]
    ].filter(function (x) { return x[2] >= 1; }).sort(function (a, b) { return Math.min(b[2], 6) - Math.min(a[2], 6); });
    return L[0] || ['始', 'し・はじまる', 1, t('这一年，你开始学日语了。最难的一步已经迈出去了。', 'This is the year you began. The hardest step is behind you.')];
  }
  var PICK = [['合', 'ごう', '考过', 'pass the exam'], ['進', 'すすむ', '往前走', 'move forward'], ['続', 'つづく', '不断掉', 'keep going'], ['話', 'はなす', '开口说', 'speak up'],
    ['聴', 'きく', '听得懂', 'hear it all'], ['読', 'よむ', '读原文', 'read more'], ['旅', 'たび', '去日本', 'go to Japan'], ['楽', 'たのしむ', '开心学', 'enjoy it']];

  // ─── The screens ───
  function big(n, unit) { return '<p class="rc-big"><b>' + n + '</b><span>' + unit + '</span></p>'; }
  function weeks(o) {   // the days as a field of small squares, a column a week, from the month of the first day
    var d = date(o.first), h = '', lead; d.setDate(1); lead = (d.getDay() + 6) % 7; d.setDate(d.getDate() - lead);
    var end = new Date(2026, 11, 31), max = 1, k, n = 0; for (k in o.D) max = Math.max(max, Math.min(60, o.D[k]));
    while (d <= end) { k = key(d); h += '<i' + (k.slice(0, 5) !== Y ? ' class="o"' : o.D[k] ? ' class="on" style="opacity:' + (.45 + .55 * Math.min(1, o.D[k] / max)).toFixed(2) + '"' : '') + '></i>'; d.setDate(d.getDate() + 1); n++; }
    return '<div class="rc-wk" style="--c:' + Math.max(12, Math.ceil(n / 7)) + '" aria-hidden="true">' + h + '</div><p class="rc-ends" style="max-width:' + Math.max(12, Math.ceil(n / 7)) * 1.1 + 'rem"><span>' + md(o.first) + '</span><span>' + t('12 月 31 日', 'December 31') + '</span></p>';
  }
  function clock(o) {
    var m = Math.max.apply(null, o.hours), h = o.hours.map(function (v, i) { return '<i style="height:' + Math.max(2, v / m * 100).toFixed(1) + '%"' + (v === m ? ' class="m"' : '') + '></i>'; }).join('');
    return '<div class="rc-hr" aria-hidden="true">' + h + '</div><p class="rc-ends"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>24:00</span></p>';
  }
  function sheet(k, r, cls) { return '<div class="rc-sheet ' + (cls || '') + '" lang="ja"><b>' + k + '</b><small>' + r + '</small></div>'; }
  var O = count(), K = O.any ? score(O) : null, pick = lsJ(PK).k || '', xs = [];
  if (!PICK.some(function (p) { return p[0] === pick; })) pick = '';
  if (O.any) {
    xs.push('<h1 class="rc-t"><small>' + t('我的', 'My year in') + '</small>' + t('2026 日语小结', 'Japanese, 2026') + '</h1><p class="rc-lead">' +
      (O.first ? t('从 ' + md(O.first) + '开始。', 'It began here on ' + md(O.first) + '.') + '<br>' : '') + t('翻翻这一年吧。', 'Here is how it went.') + '</p>');
    if (O.days > 1) xs.push('<h2>' + t('这一年，你学日语的日子有', 'Days you studied Japanese') + '</h2>' + big(num(O.days), t('天', 'days')) + weeks(O) + '<p class="rc-lead">' +
      (O.run > 1 ? t('最长连续 <b>' + O.run + '</b> 天。', 'Longest run: <b>' + O.run + '</b> days. ') : '') + (O.topQ >= 10 ? t('最拼的是 ' + md(O.top) + '，一天答了 <b>' + O.topQ + '</b> 题。', 'Your biggest day was ' + md(O.top) + ', with <b>' + O.topQ + '</b> answers.') : '') + '</p>');
    if (O.q >= 5) xs.push('<h2>' + t('你答题', 'You answered') + '</h2>' + big(num(O.q), t('次', 'times')) + '<p class="rc-lead">' + (O.lvTop ? t('做得最多的是 <b>' + O.lvTop + '</b>。', 'Mostly at <b>' + O.lvTop + '</b>. ') : '') +
      (O.back ? t('有 <b>' + num(O.back) + '</b> 道一开始答错的题，后来答对了。', '<b>' + num(O.back) + '</b> questions you missed at first, you later got right.') : '') + (O.mock ? '<br>' + t('还做了 <b>' + O.mock + '</b> 次模拟考试。', 'And you sat <b>' + O.mock + '</b> mock test' + (O.mock > 1 ? 's' : '') + '.') : '') + '</p>');
    if (O.hs >= 20) { var ph = O.hours.indexOf(Math.max.apply(null, O.hours)); xs.push('<h2>' + t('你最常学日语的时间', 'Your hour for Japanese') + '</h2>' + big(ph + ':00', '') + clock(O) + '<p class="rc-lead">' +
      (ph >= 22 || ph < 5 ? t('日语里，这样的人叫<ruby>夜型<rt>よるがた</rt></ruby>。', 'In Japanese you are a <ruby>夜型<rt>よるがた</rt></ruby>, a night owl.') : ph < 9 ? t('日语里，这样的人叫<ruby>朝型<rt>あさがた</rt></ruby>。', 'In Japanese you are an <ruby>朝型<rt>あさがた</rt></ruby>, a morning person.') : ph < 18 ? t('白天抽空学一点，日语叫<ruby>隙間時間<rt>すきまじかん</rt></ruby>。', 'Study squeezed into the day: <ruby>隙間時間<rt>すきまじかん</rt></ruby>, spare moments.') : t('忙完一天再学，说一声<ruby>お疲<rt>つか</rt></ruby>れさま。', 'After a full day, too: <ruby>お疲<rt>つか</rt></ruby>れさま, well done.')) + '</p>'); }
    if (O.words.length >= 5) xs.push('<h2>' + t('你背过的单词', 'Words you studied') + '</h2>' + big(num(O.words.length), t('个', 'words')) + (O.best.length >= 3 ? '<ul class="rc-ws" lang="ja">' + O.best.map(function (w) { return '<li>' + (window.jpWords.ruby ? window.jpWords.ruby(w[0], w[1]) : esc(w[0])) + '</li>'; }).join('') + '</ul><p class="rc-lead">' + t('这几个，你记得最牢。', 'These are the ones you know best.') : '<p class="rc-lead">') + (O.gram ? (O.best.length >= 3 ? '<br>' : '') + t('还学会了 <b>' + O.gram + '</b> 个语法。', 'You also learned <b>' + O.gram + '</b> grammar point' + (O.gram > 1 ? 's' : '') + '.') : '') + '</p>');
    xs.push('<h2>' + t('日本每年 12 月选一个字，代表这一年', 'Each December Japan picks one kanji for the year') + '<br>' + t('你的<span lang="ja">「今年の漢字」</span>是', 'Yours for 2026') + '</h2>' + sheet(K[0], K[1]) + '<p class="rc-lead">' + K[3] + '</p>');
  } else xs.push('<h1 class="rc-t"><small>' + t('日本每年 12 月选一个字，代表这一年', 'Each December Japan picks one kanji for the year') + '</small>' + t('给 2027 年选一个字', 'Pick your kanji for 2027') + '</h1><p class="rc-lead">' + t('想把日语学成什么样？选一个字，做成图送给自己。', 'What should your Japanese become? Pick one and keep it as a picture.') + '</p>');
  xs.push('<h2>' + t('2027 年，你想要哪个字？', 'Your kanji for 2027?') + '</h2><div class="rc-pk" role="group" aria-label="2027">' + PICK.map(function (p) { return '<button type="button" data-pk="' + p[0] + '" aria-pressed="' + (p[0] === pick) + '"><b lang="ja">' + p[0] + '</b><small>' + t(p[2], p[3]) + '</small></button>'; }).join('') + '</div>' +
    '<p class="rc-act"><button type="button" class="rc-btn on" data-rc="share">' + t('生成分享图', 'Make my picture') + '</button><a class="rc-btn" href="' + (O.any ? HOME : (EN ? '/' : '/zh/') + 'n5-practice/') + '" data-rc="go">' + (O.any ? t('继续学习', 'Back to studying') : t('从 N5 的 5 道题开始', 'Start with 5 N5 questions')) + '</a></p>' +
    '<p class="rc-fine">' + (O.any ? t('按这个浏览器和账号里的学习记录算。', 'From the record in this browser and your account. ') + t('在你的浏览器里完成，不会上传。', 'Counted on your device, never sent.') : t('jpnotes.dev 免费学日语，不用注册。', 'jpnotes.dev is free. No sign-up.')) + '</p>');
  el.innerHTML = '<div class="rc-v" tabindex="0">' + xs.map(function (h, i) { return '<section class="rc-s' + (i === xs.length - 1 ? ' rc-dawn' : '') + (i === 0 ? ' rc-in' : '') + '"><div>' + h + '</div></section>'; }).join('') + '</div>' +
    '<a class="rc-x" href="' + HOME + '" aria-label="' + t('关闭', 'Close') + '">×</a><nav class="rc-dots" aria-hidden="true">' + xs.map(function (_, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</nav><button type="button" class="rc-dn">' + t('往下翻', 'Next') + '<span aria-hidden="true">⌄</span></button>';
  document.documentElement.classList.add('rc-on');

  // The sky: one long fade over all screens, each has its piece of it.
  var SKY = [[0, 11, 16, 38], [.4, 27, 32, 80], [.72, 66, 48, 108], [1, 134, 66, 104]], v = el.querySelector('.rc-v'), ss = [].slice.call(v.children), N = ss.length;
  function sky(x) { for (var i = 1; i < SKY.length; i++) if (x <= SKY[i][0]) { var a = SKY[i - 1], b = SKY[i], f = (x - a[0]) / (b[0] - a[0]); return 'rgb(' + [1, 2, 3].map(function (j) { return Math.round(a[j] + (b[j] - a[j]) * f); }) + ')'; } return 'rgb(134,66,104)'; }
  ss.forEach(function (s, i) { if (i < N - 1) s.style.background = 'linear-gradient(' + sky(i / (N - 1)) + ',' + sky((i + 1) / (N - 1)) + ')'; });

  var at = 0, ended = false, dots = el.querySelectorAll('.rc-dots i'), dn = el.querySelector('.rc-dn');
  function go(i) { i = Math.max(0, Math.min(N - 1, i)); v.scrollTo({ top: ss[i].offsetTop, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  v.addEventListener('scroll', function () {
    var i = 0; ss.forEach(function (s, j) { if (s.offsetTop <= v.scrollTop + v.clientHeight * .5) i = j; }); if (i === at) return; at = i; ss[i].classList.add('rc-in');
    [].forEach.call(dots, function (d, j) { d.className = j === i ? 'on' : ''; }); dn.hidden = i === N - 1; el.classList.toggle('rc-last', i === N - 1);
    if (i === N - 1 && !ended) { ended = true; ga('recap_end', { kanji: K ? K[0] : '-' }); }
  }, { passive: true });
  dn.addEventListener('click', function () { go(at + 1); });
  document.addEventListener('keydown', function (e) {
    if (document.getElementById('ck-dlg') || e.metaKey || e.ctrlKey || e.altKey) return; var b = /^(BUTTON|A)$/.test((e.target || {}).tagName || '');
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !b)) { e.preventDefault(); go(at + 1); } else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(at - 1); } else if (e.key === 'Escape') location.href = HOME;
  });

  // ─── The picture ───
  function draw(url) {
    var W = 1080, H = 1620, P = window.jpTime.pic, c = document.createElement('canvas'), g = c.getContext('2d'), M = '"Hiragino Mincho ProN","Yu Mincho",YuMincho,"Noto Serif JP","Noto Serif CJK JP",serif', F = P.F, tw = P.tw, r, i;
    c.width = W; c.height = H; r = g.createLinearGradient(0, 0, 0, H); [[0, '#0b1026'], [.34, '#1b2050'], [.6, '#43306c'], [.78, '#864268'], [.92, '#d98360'], [1, '#f6c98d']].forEach(function (s) { r.addColorStop(s[0], s[1]); }); g.fillStyle = r; g.fillRect(0, 0, W, H);
    var T = function (s, x, y, z, col, w, al, f) { s = f ? s : tw(s); do { g.font = (w || 400) + ' ' + z + 'px ' + (f || F); } while (g.measureText(s).width > W - 160 && (z -= 2) > 18); g.fillStyle = col; g.textAlign = al || 'center'; g.fillText(s, x, y); };
    var paper = function (x, y, w, h, k, z, col) { g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.fillStyle = '#fbf7ec'; g.fillRect(x, y, w, h); g.restore(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + z + 'px ' + M; g.fillText(k, x + w / 2, y + h / 2 + z * .04); g.textBaseline = 'alphabetic'; };
    var nx = pick || '', pk = PICK.filter(function (p) { return p[0] === nx; })[0], white = '#fff', soft = 'rgba(255,255,255,.78)', ink = '#1f2140';
    T(K ? t('我的 2026 日语小结', 'My Japanese, 2026') : t('我的 2027 年汉字', 'My kanji for 2027'), W / 2, 150, 60, white, 700);
    if (K) {
      T(t('今年の漢字', 'My kanji of the year'), W / 2, 218, 34, soft); paper(290, 262, 500, 560, K[0], 400, ink); T(K[1], W / 2, 884, 36, soft, 400, 'center', M);
      var f = [[O.days, t('天学习', 'days')], [O.q, t('次答题', 'answers')], [O.words.length, t('个单词', 'words')], [O.run, t('天连续', 'in a row')]].filter(function (x) { return x[0] > 0; }).slice(0, 3), sp = 860 / f.length;
      f.forEach(function (x, i) { var X = 110 + sp * (i + .5); T(num(x[0]), X, 1000, 82, white, 700); T(x[1], X, 1050, 30, soft); });
      if (pk) { T(t('2027 年，我选', 'For 2027 I pick'), 660, 1206, 40, white, 600, 'right'); paper(700, 1110, 160, 160, nx, 116, '#b8283f'); }
    } else if (pk) { paper(260, 290, 560, 640, nx, 450, '#b8283f'); T(pk[1], W / 2, 1000, 40, soft, 400, 'center', M); T(t(pk[2], pk[3]), W / 2, 1080, 54, white, 700); }
    var way = url && window.qrcode; g.fillStyle = '#fbf7ec'; g.fillRect(0, H - 270, W, 270);
    T(t('你的字是哪个？', 'Which kanji is yours?'), 80, H - 172, 46, ink, 700, 'left'); T(way ? t('扫码看看，不用注册', 'Scan to find out. No sign-up.') : t('免费学日语', 'Free Japanese'), 80, H - 118, 32, '#4a4f6b', 400, 'left'); T('jpnotes.dev', 80, H - 60, 34, ink, 700, 'left');
    if (way) P.qr(g, url, W - 80 - 206, H - 238, 206);
    return c;
  }
  el.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pk],[data-rc]'); if (!b) return;
    if (b.dataset.pk) { pick = b.dataset.pk; try { localStorage.setItem(PK, JSON.stringify({ k: pick })); } catch (x) {} [].forEach.call(el.querySelectorAll('[data-pk]'), function (z) { z.setAttribute('aria-pressed', z === b); }); el.classList.remove('rc-need'); ga('recap_pick', { k: pick }); return; }
    if (b.dataset.rc === 'go') return ga('recap_go', { to: b.getAttribute('href') });
    if (!K && !pick) { el.classList.add('rc-need'); el.querySelector('[data-pk]').focus(); return; }
    var p = PICK.filter(function (x) { return x[0] === pick; })[0];
    var tx = (K ? t('我的 2026 日语小结：学了 ' + O.days + ' 天，今年的汉字是「' + K[0] + '」。', 'My Japanese in 2026: ' + O.days + ' day' + (O.days === 1 ? '' : 's') + ' of study, and my kanji of the year is ' + K[0] + '. ') : '') + (p ? t('2027 年我选「' + p[0] + '」：' + p[2] + '。', 'For 2027 I pick ' + p[0] + ': ' + p[3] + '. ') : '') + t('你的字是哪个？', 'Which kanji is yours?');
    window.jpTime.pic.dialog(draw, tx, { label: t('分享我的小结', 'Share my year'), src: 'recap', url: location.origin + location.pathname, anchor: b, ga: function (how) { ga('recap_share', { how: how, kanji: K ? K[0] : '-', k: pick || '-' }); } });
  });
  ga('recap_open', { n: N, data: O.any ? 1 : 0 });
})();
