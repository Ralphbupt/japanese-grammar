
  // Accuracy over the last RECENT answers to questions matching `pick`.
  function accuracy(pick) {
    var xs = [];
    ALL.forEach(function (q) { if (onLevel(q) && pick(q)) (S.answers[q.id] || []).forEach(function (a) { xs.push(a); }); });
    xs.sort(function (a, b) { return b.t - a.t; });
    xs = xs.slice(0, RECENT);
    if (!xs.length) return null;
    var ok = xs.filter(function (a) { return a.ok && !a.g; }).length;
    return { pct: Math.round(ok * 100 / xs.length), n: xs.length, g: xs.filter(function (a) { return a.ok && a.g; }).length };
  }

  // Answers given today to this page's questions (S.days counts every level and page together).
  function todayHere() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    var t0 = d.getTime() / 1000, n = 0;
    ALL.forEach(function (q) { (S.answers[q.id] || []).forEach(function (a) { if (a.t >= t0) n++; }); });
    return n;
  }

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  // Order a set: questions on one passage stay together and in passage order
  // (all of them, even if only one was picked); the rest is shuffled, keeping
  // two questions on the same grammar point apart where possible.
  function arrange(list) {
    var pool = WRONG ? ALL.filter(function (q) { return list.indexOf(q) >= 0; }) : ALL;   // 错题本: only what was missed, not the passage's other questions
    var units = [], seenP = {};
    list.forEach(function (q) {
      if (!q.passage) units.push([q]);
      else if (!seenP[q.passage]) { seenP[q.passage] = 1; units.push(pool.filter(function (x) { return x.passage === q.passage; })); }
    });
    shuffle(units);
    var out = [], key = function (u) { return u.length === 1 && u[0].refs ? u[0].refs[0] : null; };
    while (units.length) {
      var prev = out.length ? out[out.length - 1] : null, i = 0;
      while (i < units.length && prev && key(units[i]) && key(units[i]) === key(prev)) i++;
      out.push(units.splice(i < units.length ? i : 0, 1)[0]);
    }
    return [].concat.apply([], out);
  }
  // Unseen first (in lesson order), then the ones seen longest ago.
  function freshFirst(list) {
    var unseen = list.filter(function (q) { return !seen(q.id); });
    var old = list.filter(function (q) { return seen(q.id); }).sort(function (a, b) { return lastT(a.id) - lastT(b.id); });
    return unseen.concat(old);
  }

  // 今日练习: due reviews, then the weakest types, then new questions.
  // Whether today's set mixes in due review questions: the reader's choice per
  // page, by default yes except on reading pages, where a review brings back a
  // whole passage the reader has already read (feedback 2026-11-17).
  function revKey() { return 'revMix_' + (D.page || 'all'); }
  function mixReview() { var p = S.prefs[revKey()]; return p == null ? D.page !== 'reading' : !!p; }
  function daily(n) {
    // A passage brings all of its questions, so it counts as that many, and a
    // set has at most one — the rest stays single questions. A recording with
    // several questions (統合理解, `passage` = its id) is the same, one per set.
    var pick = [], has = {}, size = 0, one = {}, texts = {}, perType = {};
    // No question type takes more than 30% of the set — otherwise a weak type
    // (due misses + the weak-type boost) fills the whole set and feeds itself.
    var typeCap = Math.max(2, Math.ceil(n * 0.3));
    function cost(q) { return ALL.filter(function (x) { return x.passage === q.passage; }).length; }
    function add(q) {
      if (has[q.id]) return false;
      if (!q.passage && (perType[q.type] || 0) >= typeCap) return false;
      if (q.passage) {
        // A mixed set has one passage of each kind; a reading-only set fills up with them.
        var u = isCk(q) ? 'ck' : 'text', inSet = D.page === 'reading' ? texts[q.passage] : one[u] === q.passage;
        if (!inSet && ((D.page !== 'reading' && one[u]) || size + cost(q) > n)) return false;
        if (!inSet) { one[u] = q.passage; texts[q.passage] = 1; size += cost(q); }
      } else if (size >= n) return false;
      else size++;
      has[q.id] = 1; pick.push(q); perType[q.type] = (perType[q.type] || 0) + 1; return true;
    }
    if (mixReview()) due().sort(function (a, b) { return S.review[a.id].due - S.review[b.id].due; }).slice(0, Math.ceil(n * 0.4)).forEach(add);
    var weak = Object.keys(D.types).map(function (k) { return { k: k, a: accuracy(function (q) { return q.type === k; }) }; })
      .filter(function (x) { return x.a; }).sort(function (a, b) { return a.a.pct - b.a.pct; }).slice(0, 2);
    var cap = size + Math.ceil(n * 0.25);
    weak.forEach(function (w) {
      ALL.filter(function (q) { return onLevel(q) && q.type === w.k && !seen(q.id); }).forEach(function (q) { if (size < cap) add(q); });
    });
    // Then new questions taken in turn: vocabulary, grammar (single questions,
    // in lesson order), one passage — 文章の文法 or reading, at random — and listening.
    var queues = [
      // vocabulary has no natural order: unseen ones at random, then the oldest
      shuffle(ALL.filter(function (q) { return onLevel(q) && !q.passage && groupOf(q) === 'moji' && !seen(q.id); })).concat(freshFirst(ALL.filter(function (q) { return onLevel(q) && !q.passage && groupOf(q) === 'moji' && seen(q.id); }))),
      freshFirst(ALL.filter(function (q) { return onLevel(q) && !q.passage && groupOf(q) === 'bunpou'; })),
      shuffle(ALL.filter(function (q) { return q.passage && !isCk(q) && !seen(q.id); })).concat(D.page === 'reading' ? freshFirst(ALL.filter(function (q) { return q.passage && seen(q.id); })) : []),
      shuffle(ALL.filter(function (q) { return onLevel(q) && isCk(q) && !seen(q.id); })).concat(freshFirst(ALL.filter(function (q) { return onLevel(q) && isCk(q) && seen(q.id); }))),
    ];
    for (var k = 0; size < n && queues.some(function (x) { return x.length; }); k++) {
      var qu = queues[k % queues.length];
      while (qu.length && !add(qu.shift())) {}
    }
    return lightFirst(arrange(pick));
  }
  // A set opens with two short questions, not a recording or a passage: most
  // sets left unanswered were left on a listening or reading first question
  // (GA quiz_quit, 2026-11-23: 56% at question 1, half of them listening / reading).
  // Passage / recording groups stay whole; listening-only and reading-only sets as they are.
  function lightFirst(list) {
    var units = [];
    list.forEach(function (q) { var u = units[units.length - 1]; if (q.passage && u && u[0].passage === q.passage) u.push(q); else units.push([q]); });
    var light = function (u) { return !u[0].passage && !isCk(u[0]); }, front = [];
    for (var i = 0; i < units.length && front.length < 2; i++) if (light(units[i])) front.push(units.splice(i--, 1)[0]);
    return [].concat.apply([], front.concat(units));
  }
  // The last few new questions of a type / lesson make a short set of their
  // own instead of being padded with old ones; once none are new, the oldest.
  function subset(pickFn, n) {
    var list = freshFirst(ALL.filter(pickFn)), fresh = list.filter(function (q) { return !seen(q.id); }).length;
    return arrange(list.slice(0, fresh && fresh < n ? fresh : n));
  }
