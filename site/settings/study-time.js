// ── Study time (since 2026-12-18, the owner's request: 我的学习时长，花了多少时间在什么上) ──
// Seconds of active study per day and activity, kept in localStorage jp_time =
// { id, d: { 'YYYY-MM-DD': { quiz: 420, words: 95 } }, o: { <other device>: { day: { … } } } }:
// `d` is this browser's own count, `o` what the reader's other devices counted (sync.js
// carries both as `time`, merged per device, so nothing is counted twice). A 5-second tick
// counts while the page is on screen and the reader did something in the last minute, or
// while sound is playing (listening with the screen off). Pages that are not study — the
// home page, settings, the forum — count nothing. 400 days are kept. window.jpTime: period(p) for
// the progress page and the home card, share(p) = 分享打卡 (a picture drawn in the browser),
// result(o) = the same for what was just finished: a round of words (word-list.js), the kana quiz (kana.js).
// GA checkin_share {p, how: open | send | save | text, from}, result_share {k: words | kana, how, n}.
(function () {
  var KEY = 'jp_time', TICK = 5, IDLE = 60, KEEP = 400;
  var CATS = [['lesson', '语法课', 'Lessons'], ['quiz', '做题', 'Practice'], ['mock', '模拟考试', 'Mock tests'], ['words', '单词', 'Words'], ['review', '复习', 'Review'],
    ['listen', '听力', 'Listening'], ['read', '阅读', 'Reading'], ['speak', '口语', 'Speaking'], ['write', '写作', 'Writing']];
  function day(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function read() { var t; try { t = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} t = t && typeof t === 'object' ? t : {}; t.d = t.d || {}; return t; }
  function kind() {
    var p = location.pathname.replace(/^\/zh(?=\/)/, ''), q = document.getElementById('quiz-app'), m = q && q.getAttribute('data-mode');
    if (document.getElementById('speak-app')) return 'speak';
    if (document.getElementById('wr-app')) return 'write';
    if (document.getElementById('rv-app') || document.getElementById('mg-app') || document.getElementById('jp-my-notes') || m === 'cards' || m === 'wrong') return 'review';
    if (document.getElementById('wl-list') || document.getElementById('wb-app') || /-(vocabulary-list|kanji)\/$/.test(p)) return 'words';
    if (m === 'mock') return 'mock';
    if (/-(grammar|news)-audio\/$/.test(p) || (q && /-listening\/$/.test(p))) return 'listen';
    if (/-news\/([a-z0-9]+\/)?$/.test(p)) return 'read';
    if (q) return 'quiz';
    if (/^\/lesson\d+\/$/.test(p) || document.querySelector('#content [data-ex]')) return 'lesson';
    return '';
  }
  // Every day on record: { 'YYYY-MM-DD': { s: seconds (all devices), by: { quiz: s }, q: answers } }.
  // Answers come from the progress (jp_quiz_v1.days), so days before the clock existed still count.
  function all() {
    var t = read(), devs = [t.d], m = {}, k, j, key, x, Q = {};
    try { Q = ((window.jpQuizState && window.jpQuizState.get && window.jpQuizState.get()) || JSON.parse(localStorage.getItem('jp_quiz_v1')) || {}).days || {}; } catch (e) {}
    for (k in (t.o || {})) devs.push(t.o[k] || {});
    for (j = 0; j < devs.length; j++) for (key in devs[j]) {
      x = m[key] = m[key] || { s: 0, q: 0, by: {} };
      for (k in devs[j][key]) { x.s += +devs[j][key][k] || 0; x.by[k] = (x.by[k] || 0) + (+devs[j][key][k] || 0); }
    }
    for (key in Q) if (Q[key] > 0) (m[key] = m[key] || { s: 0, q: 0, by: {} }).q = Q[key];
    return m;
  }
  // A day counts once a question was answered or a minute was studied. (打卡 itself is pressed: today.js stamp().)
  function done(x) { return !!x && (x.q > 0 || x.s >= 60); }
  // Days made good (补签, today.js makeup()) hold the run together.
  function streak(m) { var d = new Date(), n = 0, mk = {}, ok; try { mk = JSON.parse(localStorage.getItem('jp_quiz_v1')).mk || {}; } catch (e) {} ok = function () { return done(m[day(d)]) || !!mk[day(d)]; }; if (!ok()) d.setDate(d.getDate() - 1); while (ok()) { n++; d.setDate(d.getDate() - 1); } return n; }
  function stat(from, to, m) {
    var out = { total: 0, q: 0, n: 0, by: {}, days: [] }, d, x, k, ks;
    if (!from) { ks = Object.keys(m).sort(); from = ks.length ? new Date(ks[0] + 'T00:00:00') : new Date(to); }
    for (d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
      x = m[day(d)] || { s: 0, q: 0, by: {} };
      out.days.push({ key: day(d), wd: d.getDay(), dd: d.getDate(), mo: d.getMonth() + 1, yr: d.getFullYear(), s: x.s, q: x.q, ok: done(x) });
      out.total += x.s; out.q += x.q; if (done(x)) out.n++;
      for (k in x.by) out.by[k] = (out.by[k] || 0) + x.by[k];
    }
    out.cats = CATS.filter(function (c) { return (out.by[c[0]] || 0) >= 30; }).sort(function (a, z) { return out.by[z[0]] - out.by[a[0]]; });
    return out;
  }
  // p = day | week (from Monday) | month | all: the period so far, the one before it (prev), the streak
  function period(p) {
    var m = all(), to = new Date(), from = new Date(), pf = null, pt = null, cur;
    to.setHours(0, 0, 0, 0); from.setHours(0, 0, 0, 0);
    if (p === 'week') { from.setDate(from.getDate() - (from.getDay() + 6) % 7); pf = new Date(from); pf.setDate(pf.getDate() - 7); pt = new Date(from); pt.setDate(pt.getDate() - 1); }
    else if (p === 'month') { from.setDate(1); pt = new Date(from); pt.setDate(0); pf = new Date(pt); pf.setDate(1); }
    else if (p === 'all') from = null;
    else { pf = new Date(from); pf.setDate(pf.getDate() - 1); pt = new Date(pf); }
    cur = stat(from, to, m); cur.p = p; cur.streak = streak(m); cur.prev = pf ? stat(pf, pt, m) : null; cur.today = done(m[day(new Date())]);
    return cur;
  }
  // 95 → 2 分钟, 4200 → 1 小时 10 分
  function fmt(s, en) { if (s < 30) return en ? '0 min' : '0 分钟'; var m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60); m -= h * 60; return h ? (en ? h + ' h' + (m ? ' ' + m + ' min' : '') : h + ' 小时' + (m ? ' ' + m + ' 分' : '')) : (en ? m + ' min' : m + ' 分钟'); }
  function pname(p, en) { return { day: en ? 'Today' : '今天', week: en ? 'This week' : '本周', month: en ? 'This month' : '本月', all: en ? 'So far' : '累计' }[p]; }

  // The pictures are drawn here, so they can be saved or sent without anything leaving the browser.
  // paper(): the sheet all share — ground, seal and name on top, at the foot the site's address and a QR code of `url`
  // (where the picture leads whoever sees it; left out when the QR maker could not be fetched).
  var W = 1080, ink = '#1f2a44', mute = '#6b7385', line = '#e4e0d6', ui = '#2f5fd0', red = '#b8283f';
  var F = '-apple-system, "PingFang SC", "Hiragino Sans", "Noto Sans SC", "Microsoft YaHei", "Segoe UI", sans-serif', FJ = '"Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", "Meiryo", sans-serif';
  // the code's modules drawn as squares, z wide with its white margin
  function qr(g, url, x, y, z) {
    var q = window.qrcode(0, 'M'), n, k, i, j; q.addData(url); q.make(); n = q.getModuleCount(); k = z / (n + 4);
    g.fillStyle = '#fff'; g.fillRect(x, y, z, z); g.fillStyle = ink;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (q.isDark(i, j)) { var l = Math.round(x + (j + 2) * k), t = Math.round(y + (i + 2) * k); g.fillRect(l, t, Math.round(x + (j + 3) * k) - l, Math.round(y + (i + 3) * k) - t); }
  }
  function tw(s) { return window.jpTrad ? window.jpTrad.text(s) : s; }   // 繁體中文, where it is on
  // cta = what the one who gets the picture is asked to do; every picture asks something
  function paper(H, sub, right, en, url, cta) {
    var c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H;
    var T = function (t, x, y, size, color, weight, align) { g.font = (weight || 400) + ' ' + size + 'px ' + F; g.fillStyle = color; g.textAlign = align || 'left'; t = tw(t); g.fillText(t, x, y); return g.measureText(t).width; };
    var R = function (x, y, w, h, r, color) { g.fillStyle = color; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
    // Japanese: a Japanese face, made smaller until it fits the width
    var J = function (t, x, y, size, max, color, weight, align) { do { g.font = (weight || 400) + ' ' + size + 'px ' + FJ; } while (g.measureText(t).width > max && (size -= 2) > 14); g.fillStyle = color; g.textAlign = align || 'left'; g.fillText(t, x, y); };
    g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, W, H); R(48, 48, W - 96, H - 96, 36, '#fffdf8');
    R(110, 112, 76, 76, 12, red); T('文', 148, 168, 50, '#fff', 700, 'center');
    T('jpnotes.dev', 206, 146, 38, ink, 700); T(sub, 206, 186, 28, mute);
    T(right, W - 110, 160, 30, mute, 400, 'right');
    var free = en ? 'Free Japanese · JLPT N5–N1' : '免费学日语 · JLPT N5–N1', way = url && window.qrcode; T(free, 110, H - 112, 28, mute);
    if (way) { qr(g, url, W - 104 - 236, H - 84 - 236, 236); T(cta || (en ? 'Pick a level and start today' : '选个级别，今天就能开始'), 110, H - 226, 42, ink, 700); T(en ? 'Scan to try. No sign-up.' : '扫码试试，不用注册', 110, H - 174, 32, ui, 600); }
    else T('jpnotes.dev', W - 110, H - 112, 30, ink, 700, 'right');
    return { c: c, g: g, T: T, R: R, J: J };
  }

  // The check-in card: a picture of the period (time, answers, days, streak, what the time went on).
  function card(P, en, url) {
    var H = 1500, y, i, x, w, d = P.days;
    x = d.length ? d[0].mo + '.' + d[0].dd + (d.length > 1 ? ' – ' + d[d.length - 1].mo + '.' + d[d.length - 1].dd : '') : '';
    var S = paper(H, en ? 'Japanese study log' : '日语学习打卡', pname(P.p, en) + (x ? ' · ' + x : ''), en, url), c = S.c, g = S.g, T = S.T, R = S.R;
    // the time
    T(en ? 'Studied' : '学习时长', 110, 300, 34, mute);
    T(fmt(P.total, en), 110, 410, 104, ink, 700);
    var facts = [[P.q, en ? 'answers' : '题'], [P.n, en ? (P.n === 1 ? 'day' : 'days') : '天学习'], [P.streak, en ? 'in a row' : '天连续']];
    for (i = 0, x = 110; i < 3; i++) { w = T(String(facts[i][0]), x, 520, 64, i === 2 ? red : ink, 700); T(facts[i][1], x + w + 12, 520, 30, mute); x += 290; }
    g.fillStyle = line; g.fillRect(110, 572, W - 220, 2);
    // the days: bars for up to a fortnight, dots for a month and more (the last 35 days)
    y = 640;
    if (d.length <= 14) {
      var top = 1, bw = Math.min(110, (W - 220) / Math.max(d.length, 7) - 18); for (i = 0; i < d.length; i++) top = Math.max(top, d[i].s, d[i].q * 30);
      for (i = 0; i < d.length; i++) {
        var v = d[i].s || d[i].q * 30, bh = v ? Math.max(10, v * 170 / top) : 0, bx = 110 + i * (bw + 18);
        if (bh) R(bx, y + 190 - bh, bw, bh, 8, d[i].ok ? ui : line); else { g.fillStyle = line; g.fillRect(bx, y + 186, bw, 4); }
        T(en ? 'SMTWTFS'.charAt(d[i].wd) : '日一二三四五六'.charAt(d[i].wd), bx + bw / 2, y + 236, 28, mute, 400, 'center');
      }
      y += 300;
    } else {
      var dd = d.slice(-35), per = 7, cell = (W - 220) / per, first = (dd[0].wd + 6) % 7, rows = Math.ceil((dd.length + first) / per);
      for (i = 0; i < dd.length; i++) {
        var cx = 110 + ((i + first) % per) * cell + cell / 2, cy = y + Math.floor((i + first) / per) * 64 + 24;
        g.beginPath(); g.arc(cx, cy, 20, 0, Math.PI * 2); g.fillStyle = dd[i].ok ? ui : line; g.globalAlpha = dd[i].ok ? (dd[i].s >= 3600 ? 1 : dd[i].s >= 1200 ? .8 : .55) : 1; g.fill(); g.globalAlpha = 1;
        T(String(dd[i].dd), cx, cy + 9, 22, dd[i].ok ? '#fff' : mute, 400, 'center');
      }
      y += rows * 64 + 40;
    }
    // what the time went on
    for (i = 0; i < Math.min(P.cats.length, 4) && y < H - 380; i++, y += 74) {
      var k = P.cats[i], s = P.by[k[0]];
      T(en ? k[2] : k[1], 110, y + 30, 32, ink, 600); R(330, y + 12, 440, 16, 8, line); R(330, y + 12, Math.max(16, 440 * s / P.by[P.cats[0][0]]), 16, 8, ui);
      T(fmt(s, en), W - 110, y + 30, 30, mute, 400, 'right');
    }
    return c;
  }
  // What was just finished (result()): a headline figure, up to three facts, then the words of the round
  // (tiles with a reading: 3 a row, 12 at most) or the kana asked (blue = right), and a progress bar.
  function resCard(o, en, url) {
    var ts = o.tiles, big = !!(ts[0] && ts[0].r != null), more = big && ts.length > 12 ? ts.length - 11 : 0, i, x, y = 620, n = new Date();
    if (more) ts = ts.slice(0, 11).concat([{ t: '+' + more, r: '', n: 1 }]);
    var cols = big ? 3 : ts.length <= 20 ? 5 : 10, gap = cols === 10 ? 12 : 20, w = (W - 220 - gap * (cols - 1)) / cols, h = big ? 122 : cols === 10 ? 84 : 124, rows = Math.ceil(ts.length / cols), miss = !big && ts.some(function (k) { return !k.ok; });
    var end = y + rows * (h + gap) - gap, S = paper(Math.max(1080, end + (miss ? 56 : 0) + (o.bar ? 130 : 0) + 380), o.sub, pname('day', en) + ' · ' + (n.getMonth() + 1) + '.' + n.getDate(), en, url, o.cta), T = S.T, R = S.R;
    T(o.label, 110, 300, 34, mute); x = 110 + T(o.big, 110, 410, 104, ink, 700); if (o.unit) T(o.unit, x + 18, 410, 44, ink, 600);
    for (i = 0, x = 110; i < o.facts.length; i++) { x += T(String(o.facts[i][0]), x, 520, 64, ink, 700) + 12; x += T(o.facts[i][1], x, 520, 30, mute) + 64; }
    S.g.fillStyle = line; S.g.fillRect(110, 572, W - 220, 2);
    ts.forEach(function (k, i) {
      var tx = 110 + (i % cols) * (w + gap), ty = y + Math.floor(i / cols) * (h + gap);
      R(tx, ty, w, h, 14, big ? '#f3efe4' : k.ok ? ui : line);
      if (!big) S.J(k.t, tx + w / 2, ty + h / 2 + (cols === 10 ? 15 : 23), cols === 10 ? 42 : 64, w - 12, k.ok ? '#fff' : mute, 600, 'center');
      else if (k.n || !k.r) S.J(k.t, tx + w / 2, ty + h / 2 + 15, 42, w - 32, k.n ? mute : ink, 600, 'center');
      else { S.J(k.t, tx + w / 2, ty + 60, 42, w - 32, ink, 600, 'center'); S.J(k.r, tx + w / 2, ty + 98, 25, w - 32, mute, 400, 'center'); }
    });
    if (miss) { T(en ? 'Blue: right. Grey: missed.' : '蓝色答对，灰色答错', 110, end + 48, 26, mute); end += 56; }
    if (o.bar) { T(o.bar[0], 110, end + 76, 30, mute); T(o.bar[1] + ' / ' + o.bar[2], W - 110, end + 76, 30, ink, 600, 'right'); R(110, end + 98, W - 220, 16, 8, line); R(110, end + 98, Math.max(16, (W - 220) * o.bar[1] / o.bar[2]), 16, 8, ui); }
    return S.c;
  }
  // A seal of the collection (progress.js): o = { id, src, name, got, run, n, anchor }; im = its drawing, coloured here
  function sealCard(o, en, im, url) {
    var S = paper(1240, en ? 'Japanese study log' : '日语学习打卡', '', en, url), g = S.g, d = new Date(o.got), z = 460, c = document.createElement('canvas'), h = c.getContext('2d');
    c.width = c.height = z * 2; h.drawImage(im, 0, 0, z * 2, z * 2); h.globalCompositeOperation = 'source-in'; h.fillStyle = red; h.fillRect(0, 0, z * 2, z * 2);
    g.save(); g.translate(W / 2, 455); g.rotate(-.05); g.drawImage(c, -z / 2, -z / 2, z, z); g.restore();
    S.T(o.name, W / 2, 790, 64, ink, 700, 'center');
    S.T(d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + (en ? ' · seal no. ' + o.n : ' · 第 ' + o.n + ' 枚印章'), W / 2, 848, 32, mute, 400, 'center');
    return S.c;
  }
  function seal(o) {
    var en = isEn(), url = location.origin + (en ? '/' : '/zh/'), tx = en ? 'A seal for my Japanese: ' + o.name + '.' : '日语打卡｜得到一枚印章：' + o.name + '。';
    var im = new Image(); im.onload = function () { dialog(function (u) { return sealCard(o, en, im, u); }, tx, { label: en ? 'Share your seal' : '分享印章', src: 'seal', url: url, anchor: o.anchor, ga: function (how) { if (window.gaEvent) window.gaEvent('seal_share', { id: o.id, how: how }); } }); }; im.src = o.src;
  }
  function words(P, en) {
    var c = P.cats.slice(0, 3).map(function (k) { return (en ? k[2] : k[1]) + ' ' + fmt(P.by[k[0]], en); }).join(en ? ', ' : '、');
    return en ? pname(P.p, 1) + ' on jpnotes.dev: ' + fmt(P.total, 1) + ' of Japanese' + (c ? ' (' + c + ')' : '') + ', ' + P.q + ' questions, ' + P.streak + ' days in a row.'
      : '日语打卡｜' + pname(P.p) + '学了 ' + fmt(P.total) + (c ? '（' + c + '）' : '') + '，做了 ' + P.q + ' 题，连续 ' + P.streak + ' 天。';
  }
  // 小队邀请 (team.js): a big code to scan, the team code to type, who asks. o = { name, by, code, url, n, anchor, ga }
  function inviteCard(o, en, url) {
    var S = paper(1290, en ? 'Study Japanese together' : '组队学日语', '', en), z = 470;
    S.J(en ? o.by + ' invites you to study together' : o.by + ' 邀请你一起打卡', W / 2, 300, 40, W - 260, mute, 400, 'center'); S.J(o.name, W / 2, 392, 76, W - 260, ink, 700, 'center');
    if (url && window.qrcode) { S.R(W / 2 - z / 2 - 14, 440, z + 28, z + 28, 20, line); qr(S.g, url, W / 2 - z / 2, 454, z); }
    S.T(en ? 'Scan to join, or type the team code' : '扫码加入，或者输入组队码', W / 2, 1000, 32, mute, 400, 'center'); S.T(o.code, W / 2, 1072, 58, ink, 700, 'center');
    return S.c;
  }
  function invite(o) {
    var en = isEn(), tx = en ? 'I study Japanese on jpnotes.dev. Join my team “' + o.name + '” and check in with me. Team code ' + o.code + ', or tap to join:' : '我在 jpnotes.dev 学日语，来加入我的小队「' + o.name + '」一起打卡吧。组队码 ' + o.code + '，或者点开链接加入：';
    dialog(function (u) { return inviteCard(o, en, u); }, tx, { label: en ? 'Invite a friend' : '邀请朋友', src: 'team', url: o.url, anchor: o.anchor, ga: o.ga });
  }
  // The picture in a small dialog — send it (phones), save it, copy the words with the link, or the share menu (more).
  // Whatever is sent carries the way in: the link in the words, its QR code in the picture. draw(url) → canvas.
  // Inside WeChat neither works from a page: a long press on the picture does both.
  function dialog(draw, text, o) { window.jpShare.qr(function () { show(draw(window.jpShare.link(o.url, 'image')), text, o); }); }
  function show(cv, text, o) {
    var en = isEn(), wx = /MicroMessenger/i.test(navigator.userAgent);
    var old = document.getElementById('ck-dlg'); if (old) old.remove();
    if (!document.getElementById('ck-css')) { var st = document.createElement('style'); st.id = 'ck-css'; st.textContent = '#ck-dlg{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgba(0,0,0,.55)}#ck-dlg>div{max-width:22rem;width:100%;max-height:100%;overflow:auto;padding:1rem;border-radius:14px;background:var(--card-bg,#fff);color:var(--text,#222);text-align:center}#ck-dlg img{display:block;width:100%;border-radius:8px;border:1px solid var(--border,#ddd)}#ck-dlg p{margin:.7rem 0 0;display:flex;flex-wrap:wrap;gap:.5rem;justify-content:center}#ck-dlg button{font:inherit;font-size:.92rem;padding:.5rem .9rem;border:1px solid var(--border,#ccc);border-radius:8px;background:none;color:var(--ui,#2f5fd0);font-weight:600;cursor:pointer}#ck-dlg button.on{background:var(--ui,#2f5fd0);border-color:var(--ui,#2f5fd0);color:var(--ui-on,#fff)}'; document.head.appendChild(st); }
    var dlg = document.createElement('div'), file = null, name = 'jpnotes-' + day(new Date()) + '.png';
    dlg.id = 'ck-dlg'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', o.label);
    dlg.innerHTML = '<div><img alt="' + text.replace(/"/g, '&quot;') + '">' + (wx ? '<p>' + (en ? 'Press and hold the picture to send or save it' : '长按图片，可以发送给朋友或保存') + '</p>' : '') + '<p><button type="button" class="on" data-ck="send" hidden>' + (en ? 'Send picture' : '发送图片') + '</button><button type="button" data-ck="save"' + (wx ? ' hidden' : '') + '>' + (en ? 'Save picture' : '保存图片') + '</button><button type="button" data-ck="text">' + (en ? 'Copy text and link' : '复制文字和链接') + '</button><button type="button" data-ck="more"' + (wx ? ' hidden' : '') + '>' + (en ? 'More' : '更多') + '</button><button type="button" data-ck="x">' + (en ? 'Close' : '关闭') + '</button></p></div>';
    dlg.querySelector('img').src = cv.toDataURL('image/png');
    document.body.appendChild(dlg); o.ga('open');
    if (!wx) try { cv.toBlob(function (b) { if (!b || !window.File) return; file = new File([b], name, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) dlg.querySelector('[data-ck="send"]').hidden = false; else dlg.querySelector('[data-ck="save"]').className = 'on'; }, 'image/png'); } catch (e) {}
    var close = function () { dlg.remove(); document.removeEventListener('keydown', key, true); window.removeEventListener('popstate', close); if (o.anchor && document.contains(o.anchor)) o.anchor.focus({ preventScroll: true }); };
    // while it is open the keys are its own: the page behind has shortcuts too (Esc leaves the kana quiz)
    var key = function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } };
    document.addEventListener('keydown', key, true); window.addEventListener('popstate', close);
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'), k = b && b.getAttribute('data-ck');
      if (e.target === dlg || k === 'x') return close();
      if (k === 'send' && file) { o.ga('send'); navigator.share({ files: [file], text: text + ' ' + window.jpShare.link(o.url, 'image') }).catch(function () {}); }
      if (k === 'save') { o.ga('save'); var a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
      if (k === 'text') { o.ga('text'); var str = text + ' ' + window.jpShare.link(o.url, 'text'); window.jpShare.copy(str, function () { b.textContent = en ? '✓ Copied' : '✓ 已复制'; }, function () { b.outerHTML = '<textarea readonly rows="3" style="width:100%;font:inherit"></textarea>'; var x = dlg.querySelector('textarea'); x.value = str; x.focus(); x.select(); }); }
      if (k === 'more') { e.stopPropagation(); o.ga('more'); close(); if (window.jpShare) window.jpShare({ text: text, src: o.src, url: o.url, anchor: o.anchor }); }
    });
    dlg.querySelector('button:not([hidden])').focus();
  }
  function isEn() { return document.body.classList.contains('lang-en') || document.documentElement.lang === 'en'; }
  // 分享打卡
  function share(p, from, anchor) {
    var en = isEn(), P = period(p || 'week');
    dialog(function (u) { return card(P, en, u); }, words(P, en), { label: en ? 'Share your study log' : '分享打卡', src: 'checkin', url: location.origin + (en ? '/' : '/zh/'), anchor: anchor,
      ga: function (how) { if (window.gaEvent) window.gaEvent('checkin_share', { p: P.p, how: how, from: from || '' }); } });
  }
  // o = { k: 'words' | 'kana', n, sub, label, big, unit, facts: [[figure, unit]], tiles: [{ t, r | ok }], bar: [label, n, of], text, anchor, cta, way }
  function result(o) {
    // way = the round itself, after the # (kana.js, word-list.js): whoever scans it gets the same questions
    var en = isEn(), url = location.origin + location.pathname + (o.way ? '#' + o.way : '');
    dialog(function (u) { return resCard(o, en, u); }, o.text, { label: en ? 'Share your result' : '分享成绩', src: o.k, url: url, anchor: o.anchor,
      ga: function (how) { if (window.gaEvent) window.gaEvent('result_share', { k: o.k, how: how, n: o.n }); } });
  }
  window.jpTime = { CATS: CATS, period: period, fmt: fmt, pname: pname, kind: kind, share: share, card: card, result: result, seal: seal, invite: invite, pic: { dialog: dialog, qr: qr, tw: tw, F: F } };

  var K = '', last = 0, at = Date.now(), pend = 0, pushed = 0, media = [];
  function touch() { last = Date.now(); }
  function playing() { for (var i = 0; i < media.length; i++) if (!media[i].paused && !media[i].ended) return true; return false; }
  function flush() {
    if (!pend || !K) return;
    var t = read(), d = day(new Date()), cut = new Date(), c, k;
    if (!t.id) t.id = Math.random().toString(36).slice(2, 8);
    c = t.d[d] = t.d[d] || {}; c[K] = Math.round((+c[K] || 0) + pend); pushed += pend; pend = 0;
    cut.setDate(cut.getDate() - KEEP); cut = day(cut);
    for (k in t.d) if (k < cut) delete t.d[k];
    try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) {}
    // the account's copy: after ten minutes of study, and when the page is left
    if (pushed >= 600 || document.hidden) { pushed = 0; if (window.jpSync && window.jpSync.changed) window.jpSync.changed(); }
  }
  function start() {
    K = kind(); if (!K) return;
    try {   // sound started by a script (new Audio()) is not in the page: note every element that plays
      var play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { if (media.indexOf(this) < 0) media.push(this); return play.apply(this, arguments); };
    } catch (e) {}
    ['pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart', 'pointermove'].forEach(function (ev) { window.addEventListener(ev, touch, { passive: true, capture: true }); });
    touch();
    var n = 0;
    setInterval(function () {
      var now = Date.now(), gap = Math.min((now - at) / 1000, TICK * 2); at = now;
      if ((!document.hidden && now - last < (K === 'speak' ? 180 : IDLE) * 1000) || playing()) pend += gap;
      if (++n % 3 === 0) flush();
    }, TICK * 1000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); else { at = Date.now(); touch(); } });
    window.addEventListener('pagehide', flush);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

