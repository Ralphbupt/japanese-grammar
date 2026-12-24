
  // ─── Recording an answer ───
  // Onto the list of misses, or back to its start: due then. What is counted for 错题本 stays.
  function again(id, due) {
    var o = S.review[id] || {}, r = S.review[id] = { lv: 0, due: due, src: 'bank' };
    ['m', 'p', 'w'].forEach(function (k) { if (o[k] != null) r[k] = o[k]; });
  }
  function record(q, choice, guess, ms) {
    var ok = choice === q.answer, n = now();
    var a = S.answers[q.id] || (S.answers[q.id] = []);
    a.push({ t: n, c: choice, ok: ok, ms: ms, g: guess, rev: q.rev });
    var cut = a.length > KEEP_ANSWERS ? a.splice(0, a.length - KEEP_ANSWERS) : [], full = cut.length > 0;
    S.days[today()] = (S.days[today()] || 0) + 1;
    var r = S.review[q.id];
    if (!ok) again(q.id, n);
    else if (guess) again(q.id, n + DAY);
    else if (r && r.due <= n) {
      r.lv++;
      if (r.lv >= REVIEW_DAYS.length) delete S.review[q.id];
      else r.due = n + REVIEW_DAYS[r.lv] * DAY;
    }
    // Only the last answers are kept, but 错题本 goes on counting (aileen, 2026-12-24): m = the misses no longer among
    // them (p: there were more before this was counted), w = the last wrong pick once no kept answer has it.
    r = S.review[q.id];
    if (r) {
      if (r.m == null && a.length >= KEEP_ANSWERS) { r.m = 0; if (full) r.p = 1; }
      cut.forEach(function (x) { if (!x.ok) { r.m++; r.w = { c: x.c, t: x.t }; if (x.y) r.w.y = x.y; } });
      if (r.w && a.some(function (x) { return !x.ok; })) delete r.w;
    }
    // id + choice (1-based, published option order) give per-question accuracy
    // and the distractor readers pick — register both as GA custom dimensions.
    track('quiz_answer', { id: q.id, choice: String(choice + 1), level: LEVEL, type: q.type, ok: ok, guess: guess, ms: ms < 10000 ? '<10s' : ms < 30000 ? '10-30s' : ms < 60000 ? '30-60s' : '60s+' });
    return ok;
  }

  // GA user properties (read by the sender in build.js): the level last
  // practised and the current streak, as a band. Nothing else.
  function upSummary() {
    if (MOCK || CARDS || WRONG || !LEVEL) return;
    try { var k = streak(); localStorage.setItem('jp_up', JSON.stringify({ lv: LEVEL, sk: k === 0 ? '0' : k === 1 ? '1' : k <= 3 ? '2-3' : k <= 7 ? '4-7' : '8+' })); } catch (e) {}
  }
  // A set left before its last question: where, and how (back / discard / leave).
  var quitSent = '';
  function quit(how) {
    var s = S.session;
    if (MOCK || CARDS || !s || !s.ids || s.i >= s.ids.length || (s.level || LEVEL) !== LEVEL) return;
    var key = s.ids[0] + ':' + s.res.length;
    if (quitSent === key) return;
    quitSent = key;
    var q = Q[s.ids[s.i]];
    track('quiz_quit', { kind: s.kind, level: LEVEL, pos: s.res.length, size: s.ids.length, type: q ? q.type : '', how: how });
  }
  window.addEventListener('pagehide', function () { if (WRONG && WQL) wqPos(); else if (!AT_HOME && !MOCK && !CARDS) quit('leave'); });
