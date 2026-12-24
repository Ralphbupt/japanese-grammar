

  // ─── Daily challenge (?play=chal, 2026-11-22) ───
  // Five questions a day per level, the same for everyone (seeded by the Tokyo
  // date): three vocabulary items of different types, then two grammar ones.
  // Played like any set (answers, explanations, review list); the result is a
  // line of ⭕/❌ to share, with a link back to the same day's five. One go per
  // day; the results stay in this browser (localStorage jp_chal, not synced).
  var CHAL_KEY = 'jp_chal';
  function jstDay() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
  function seeded(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  }
  function chalPick(day) {
    if (!D) return [];
    var rnd = seeded(LEVEL + ':' + (day || jstDay()));
    var pool = D.questions.filter(function (q) { return !q.pre && !q.passage && D.types[q.type] && !isCk(q); })
      .sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    function from(g, n) {
      var byType = {};
      pool.forEach(function (q) { if (D.types[q.type].g === g) (byType[q.type] = byType[q.type] || []).push(q); });
      var types = Object.keys(byType).sort(), out = [];
      for (var i = types.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = types[i]; types[i] = types[j]; types[j] = x; }
      for (var k = 0; out.length < n && k < n * 4 && types.length; k++) {
        var list = byType[types[k % types.length]], q = list[Math.floor(rnd() * list.length)];
        if (out.indexOf(q) < 0) out.push(q);
      }
      return out;
    }
    var picked = from('moji', 3).concat(from('bunpou', 2));
    return picked.length >= 4 ? picked : [];
  }
  function chalAll() { try { return JSON.parse(localStorage.getItem(CHAL_KEY)) || {}; } catch (e) { return {}; } }
  function chalGet(day) { var a = chalAll(); return a[LEVEL] && a[LEVEL][day]; }
  function chalSave(day, marks) {
    var a = chalAll(), m = a[LEVEL] = a[LEVEL] || {};
    m[day] = marks;
    Object.keys(m).sort().slice(0, -90).forEach(function (k) { delete m[k]; });   // keep about three months
    try { localStorage.setItem(CHAL_KEY, JSON.stringify(a)); } catch (e) {}
    track('chal_finish', { level: LEVEL, ok: marks.reduce(function (x, y) { return x + y; }, 0), n: marks.length });
  }
  function chalDays() { var m = chalAll()[LEVEL] || {}; return Object.keys(m).length; }
  function chalMarks(day) { return (chalGet(day) || []).map(function (x) { return x ? '⭕' : '❌'; }).join(''); }
  function chalUrl() { return location.origin + location.pathname.replace(/-(listening|reading|vocabulary|grammar)\/$/, '-practice/') + '?play=chal'; }
  function chalShare(day) {
    var m = chalGet(day) || [], ok = m.reduce(function (x, y) { return x + y; }, 0), d = day.slice(5).replace('-', '/');
    return { url: chalUrl(), src: 'chal',
      text: t('JLPT ' + LEVEL + ' 每日挑战 ' + d + '\n' + chalMarks(day) + ' ' + ok + '/' + m.length + '\n每天 5 题，人人同一组，你能全对吗？',
        'JLPT ' + LEVEL + ' daily challenge ' + d + '\n' + chalMarks(day) + ' ' + ok + '/' + m.length + '\nFive questions a day, the same for everyone. Can you get them all?') };
  }
  function chalResult(day) {
    var m = chalGet(day) || [], ok = m.reduce(function (x, y) { return x + y; }, 0);
    return '<p class="q-chal-k">' + t('JLPT ' + LEVEL + ' 每日挑战 · ', 'JLPT ' + LEVEL + ' daily challenge · ') + day.slice(5).replace('-', '/') + '</p>' +
      '<p class="q-chal-marks" aria-label="' + ok + ' / ' + m.length + '">' + chalMarks(day) + '</p><p class="q-score">' + ok + ' / ' + m.length + '</p>' +
      '<p class="q-muted">' + (ok === m.length ? t('全对！', 'All right!') + ' ' : '') + t('明天有新的 5 题（东京时间 0 点更新）。已挑战 ' + chalDays() + ' 天。', 'Five new ones tomorrow (midnight Tokyo time). Days played: ' + chalDays() + '.') + '</p>' +
      (shareBtn() ? '<p class="q-share">' + shareBtn().replace(t('分享成绩', 'Share my score'), t('分享结果', 'Share the result')) + '</p>' : '');
  }
  // Today's challenge: start it, or (already played) show the result again.
  function chalOpen() {
    var day = jstDay(), s = kept(LEVEL + ':chal');
    if (s && s.label === day) { use(s); return ask(); }
    if (!chalGet(day)) return chalStart();
    view(false);
    app._share = chalShare(day);
    app._last = { kind: 'chal', label: day, bad: [] };
    app.innerHTML = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button></div><div class="q-card q-summary">' + chalResult(day) +
      '<p class="q-muted">' + t('今天的已经做过了。', 'You’ve played today’s.') + '</p><div class="q-actions"><button class="q-btn q-btn-primary" data-act="daily">' + t('做今日练习', 'Today’s practice') + '</button>' +
      (spPool().length >= 8 ? '<button class="q-btn" data-act="sp-intro">⚡ ' + t('60 秒速答', '60-second sprint') + '</button>' : '') + '</div></div>';
    toTop();
  }
  function chalStart() {
    var day = jstDay(), list = chalPick(day);
    if (!list.length) return home();
    track('chal_start', { level: LEVEL });
    start('chal', list, day);
  }
