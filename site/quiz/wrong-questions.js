  // ─── 错题本 (/wrong-questions/; aileen, 2026-12-24: Phase 5.2) ───
  // Everything missed, of every level, to look up, filter and practise again. It is the practice pages' own record
  // (S.review = what is in the list and when it is due, S.answers = the last KEEP_ANSWERS answers): nothing is stored
  // here, record() alone decides what a redo does to the schedule, and opening an explanation writes nothing.
  // The list is drawn from quiz/wq-n2.json (WIX: id → [part, rev, line, second line, level]); a question itself comes
  // with its level's file for that part (PARTS) the first time it is opened or practised.
  // Address: ?lv=N2&g=bunpou&s=most = the filter; #redo = a set started here (S.session, see store()).
  var WQL = false, WIX = {}, PARTS = {}, WQ_P = ['moji', 'bunpou', 'dokkai', 'choukai'], WQ_LV = ['N1', 'N2', 'N3', 'N4', 'N5'];
  var WQ_NM = { moji: ['词汇', 'Vocabulary'], bunpou: ['语法', 'Grammar'], dokkai: ['阅读', 'Reading'], choukai: ['听力', 'Listening'] };
  var WQ_POS = 'jp_wq_pos', WQ_PAGE = 20;
  var wqN = WQ_PAGE, wqOpen = {}, wqGone = {}, wqSig = '', wqGot = {}, wqSrc = {};
  function wqLv(id) { return WIX[id][4] || 'N' + id.charAt(1); }   // the level whose test it belongs to (some N4 grammar is asked under an n5- id)
  function setLv(id) {
    var l = WIX[id] && wqLv(id); if (!l || l === LEVEL) return;
    LEVEL = l; WD = null; wdP = null; if (D) D.wsrc = wqSrc[l];
  }
  function wqBoot() {
    WIX = {}; PARTS = JSON.parse(app.getAttribute('data-parts'));
    try { history.scrollRestoration = 'manual'; } catch (e) {}
    var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    wqIndex().then(function () {
      fixReview();
      app._booted = 1;
      wqRoute(!!nav && (nav.type === 'reload' || nav.type === 'back_forward'));
      track('wrong_view', { n: wqAll().length });
    }).catch(loadFail);
    addEventListener('popstate', function () {
      if (location.hash !== '#redo') { if (WQL) return; quit('back'); }
      wqRoute(true);
    });
    // Another tab, or this page kept by the browser: the record may have moved on.
    // The row under the pointer or the focus says which level's word meanings a tap asks for.
    ['pointerover', 'pointerdown', 'focusin'].forEach(function (ev) { app.addEventListener(ev, function (e) { var li = WQL && e.target.closest && e.target.closest('.wq-i'); if (li) setLv(li.getAttribute('data-id')); }, true); });
    document.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.wq-mb')) wqMenu(null); });
    document.addEventListener('keydown', function (e) { var b = e.key === 'Escape' && app.querySelector('.wq-dots[aria-expanded="true"]'); if (b) { wqMenu(null); b.focus(); } });
    var go = document.getElementById('wq-go');
    if (go) go.addEventListener('click', wqAsk);
  }
  // The index of each level the record has questions of (a level that comes with a sync is fetched then).
  function wqIndex() {
    var src = JSON.parse(app.getAttribute('data-ix')), need = {};
    Object.keys(S.review).concat(S.session ? S.session.ids : []).forEach(function (id) { var p = id.slice(0, 2); if (src[p] && !WIX[id]) need[p] = 1; });
    return Promise.all(Object.keys(need).filter(function (p) { return !wqGot[p]; }).map(function (p) {
      return fetch(src[p]).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) { wqGot[p] = 1; for (var k in d) WIX[k] = d[k]; });
    }));
  }
  // The last wrong pick of a question: its answer, or what record() kept of it. null = none is known.
  function wqMiss(id) {
    var a = (S.answers[id] || []).filter(function (x) { return !x.ok; });
    return a[a.length - 1] || (S.review[id] || {}).w || null;
  }
  // n = times missed; of / x: how far that number can be trusted (wqTimes).
  function wqAll() {
    return T.alive(S, function (id) { return WIX[id] ? WIX[id][1] : 0; }).map(function (id) {
      var a = S.answers[id] || [], v = S.review[id], l = wqMiss(id) || a[a.length - 1];
      return { id: id, lv: wqLv(id), g: WQ_P[WIX[id][0]], n: a.filter(function (x) { return !x.ok; }).length + (v.m || 0), of: a.length, x: v.m == null ? 0 : v.p ? 2 : 1, t: l ? l.t : 0, gs: l && l.ok && l.g, due: v.due || 0 };
    });
  }
  // Every miss is counted since 2026-12-24 (record()); before that only the last KEEP_ANSWERS answers told, so an older
  // question says how many of those, or at least how many.
  function wqTimes(x) {
    var once = x.n === 1;
    if (!x.of) return '';
    if (!x.n) return x.gs ? t('猜对', 'Guessed right') : t('最近都答对', 'Right lately');
    if (x.x === 2) return t('至少答错 ' + x.n + ' 次', once ? 'Missed at least once' : 'Missed at least ' + x.n + ' times');
    if (!x.x && x.of >= KEEP_ANSWERS) return t('近 ' + x.of + ' 次答错 ' + x.n + ' 次', 'Missed ' + x.n + ' of the last ' + x.of);
    return t('答错 ' + x.n + ' 次', once ? 'Missed once' : 'Missed ' + x.n + ' times');
  }
  function wqF() {
    var p = new URLSearchParams(location.search), lv = p.get('lv'), g = p.get('g');
    return { lv: WQ_LV.indexOf(lv) >= 0 ? lv : '', g: WQ_NM[g] ? g : '', s: p.get('s') === 'most' ? 'most' : '' };
  }
  function wqPick(all) {
    var f = wqF();
    return all.filter(function (x) { return (!f.lv || x.lv === f.lv) && (!f.g || x.g === f.g); })
      .sort(function (a, b) { return (f.s && b.n - a.n) || b.t - a.t || (a.id < b.id ? -1 : 1); });
  }
  function wqSigOf(all) { return all.map(function (x) { return x.id + x.n + x.t; }).join(); }
  // Where the reader is in the list, for the way back from a set, a lesson or a reload.
  function wqPos() { try { sessionStorage.setItem(WQ_POS, JSON.stringify({ q: location.search, n: wqN, y: Math.round(window.scrollY), o: Object.keys(wqOpen) })); } catch (e) {} }
  function wqRoute(back) {
    var s = S.session;
    if (location.hash === '#redo') {
      if (s && s.ids && s.ids.length && s.ids.every(function (id) { return WIX[id]; }) && (s.i < s.ids.length || s.ids.length > 1)) {
        return wqNeed(s.ids).then(function () {
          if (s.i < s.ids.length) resumed();
          if (!S.session || !S.session.ids.every(function (id) { return Q[id]; })) return wqBack();
          WQL = false; ask();
        }).catch(loadFail);
      }
      history.replaceState(null, '', location.pathname + location.search);
    }
    var pos = null;
    if (back) try { pos = JSON.parse(sessionStorage.getItem(WQ_POS)); } catch (e) {}
    if (!pos || pos.q !== location.search) return wqList();
    // The rows that were open open again first: the place on the page depends on their height.
    var show = function () { wqN = pos.n || WQ_PAGE; wqOpen = {}; (pos.o || []).forEach(function (id) { if (Q[id]) wqOpen[id] = 1; }); wqList(pos.y || 0); };
    return pos.o && pos.o.length ? wqNeed(pos.o.filter(function (id) { return WIX[id]; })).then(show, show) : show();
  }
  function wqBack() {
    if (history.state && history.state.wq) return history.back();   // → popstate
    history.replaceState(null, '', location.pathname + location.search);
    wqRoute(true);
  }
  function wqList(y) {
    S.session = null; try { sessionStorage.removeItem(WQ_SET); } catch (e) {}   // a set left half-way is put down; its answers are kept
    WQL = true; cur = null; curs = null; wqGone = {};
    if (y == null) { wqN = WQ_PAGE; wqOpen = {}; }
    view(true);
    var all = wqAll();
    if (!all.length) app.innerHTML = '<div class="wq-none"><h2>' + t('暂时还没有错题', 'No missed questions yet') + '</h2><p>' + t('练习中答错的题目会自动收录到这里，方便你随时回顾和巩固。', 'Questions you miss in practice are collected here, so you can look them up and practise them any time.') +
      '</p><p><a class="q-btn q-btn-primary" data-lvgo="{l}-practice/" href="' + LESSON_BASE + (window.jpLevel ? window.jpLevel() : 'N5').toLowerCase() + '-practice/">' + t('去做练习', 'Go to practice') + '</a></p></div>';
    else {
      var f = wqF(), sel = function (k, label, xs) {
        return '<select class="wq-sel" data-act="wq-' + k + '" aria-label="' + label + '">' + xs.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === f[k] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
      };
      app.innerHTML = '<div class="wq-bar" role="group" aria-label="' + t('筛选和排序', 'Filter and sort') + '">' +
        sel('lv', t('JLPT 级别', 'JLPT level'), [['', t('全部级别', 'All levels')]].concat(WQ_LV.map(function (l) { return [l, l]; }))) +
        sel('g', t('题型', 'Part'), [['', t('全部题型', 'All parts')]].concat(WQ_P.map(function (g) { return [g, t(WQ_NM[g][0], WQ_NM[g][1])]; }))) +
        sel('s', t('排序', 'Sort'), [['', t('最近答错', 'Latest miss')], ['most', t('错误次数最多', 'Most missed')]]) +
        '</div><div class="wq-body"></div>';
      wqDraw(all);
    }
    wqHead(all);
    window.scrollTo(0, y || 0);
  }
  // keep: the last one was just taken off and can still be put back.
  function wqHead(all, keep) {
    var go = document.getElementById('wq-go'), n = document.getElementById('wq-n'), has = keep || all.length > 0;
    if (go) { go.hidden = !has; go.disabled = !wqPick(all).length; }
    if (!n) return;
    n.closest('p').hidden = !has;
    if (!has) { n.innerHTML = ''; return; }
    n.innerHTML = t('共 <b>' + all.length + '</b> 道错题', '<b>' + all.length + '</b> missed question' + (all.length === 1 ? '' : 's'));
  }
  // The rows (the filter row above stays, so a select keeps the focus).
  function wqDraw(all) {
    all = all || wqAll(); wqSig = wqSigOf(all);
    var f = wqF(), list = wqPick(all), box = app.querySelector('.wq-body'), h = '';
    if (!list.length) h = '<div class="wq-none"><h2>' + t('没有符合条件的错题', 'No missed questions match') + '</h2><p>' + t('试试调整筛选条件。', 'Try a different filter.') + '</p><p><button class="q-btn" data-act="wq-clear">' + t('清除筛选', 'Clear the filter') + '</button></p></div>';
    else {
      if (f.lv || f.g) h = '<p class="wq-found"><span role="status">' + t('筛选后显示 <b>' + list.length + '</b> 道', 'Showing <b>' + list.length + '</b>') + '</span><button class="q-link" data-act="wq-clear">' + t('清除筛选', 'Clear the filter') + '</button></p>';
      h += '<ul class="wq-list">' + list.slice(0, wqN).map(wqRow).join('') + '</ul>';
      if (list.length > wqN) h += wqNext(list.length - wqN);
    }
    box.innerHTML = h;
    [].forEach.call(box.querySelectorAll('.wq-i.on'), wqAfter);
  }
  function wqRow(x) {
    var d = WIX[x.id], on = !!wqOpen[x.id] && !!Q[x.id], ck = x.g === 'choukai', n = wqTimes(x);
    return '<li class="wq-i' + (on ? ' on' : '') + '" data-id="' + x.id + '"><div class="wq-h"><span class="wq-k">' + x.lv + ' · ' + t(WQ_NM[x.g][0], WQ_NM[x.g][1]) + '</span><span class="wq-t">' + n + (x.t ? (n ? ' · ' : '') + dnDay(x.t).replace(/ (?=[年月日])|([年月]) /g, '$1') : '') + '</span></div>' +
      '<div class="wq-q"><div class="wq-s" lang="ja">' + (ck ? ICO_EAR : '') + d[2] + '</div>' + (d[3] ? '<div class="wq-x" lang="ja">' + d[3] + '</div>' : '') + '</div>' +
      '<div class="wq-a"><button class="q-link" data-act="wq-open" aria-expanded="' + on + '">' + (on ? t('收起解析', 'Hide') : t('查看解析', 'Explanation')) + '</button>' +
      '<button class="q-link" data-act="wq-redo">' + t('重做此题', 'Redo this one') + '</button>' +
      '<span class="wq-mb"><button class="wq-dots" data-act="wq-menu" aria-expanded="false" aria-label="' + t('更多', 'More') + '"><span aria-hidden="true">···</span></button></span></div>' +
      '<div class="wq-b q-feedback"' + (on ? '>' + wqWhole(Q[x.id]) : ' hidden>') + '</div></li>';
  }
  // What goes under a row's buttons: the options and the explanation, as after answering (whySecs, moreSec) — a long
  // passage stays folded. The question itself stands in the row already and stays where it is (aileen, 2026-12-24).
  // It is about the last wrong pick, also once the question was got right since.
  function wqWhole(q) {
    setLv(q.id);
    var l = (S.answers[q.id] || []).slice(-1)[0], m = wqMiss(q.id), a = m || l, c = a && a.c != null ? a.c : null, ok = !m && !!l, P = q.passage && D.passages[q.passage], h;
    if (isCk(q)) h = ckShown(q, { c: c }, false);
    else {
      h = P ? '<details class="q-revpass"' + (plainJa(P.html).length <= 420 ? ' open' : '') + '><summary>' + t('原文', 'Text') + '</summary>' + passageHtml(q) + (P.au ? listenBtn(P.au) : '') + '</details>' : '';
      h += '<ol class="q-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><div class="q-opt' + (i === q.answer ? ' q-ok' : i === c ? ' q-bad' : '') + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span>' + okjOf(q, i) + '</div></li>'; }).join('') + '</ol>';
    }
    h += '<div class="q-verdict q-vd-plain"><span class="q-vtext">' + t('答案解析', 'Explanation') + '</span>' +
      ((m && m.c == null) || (m && l && l.ok && !l.g) ? '<span class="q-vtools"><small>' + [m.c == null ? t('上次错选：不会', 'Your last miss: “I don’t know”') : '', l && l.ok && !l.g ? t('最近一次重练已答对', 'Right the last time you redid it') : ''].filter(Boolean).join(' · ') + '</small></span>' : '') + '</div>';
    if (q.type === 'narabe') h += '<p class="q-order" lang="ja">' + t('正确顺序：', 'Right order: ') + q.order.map(function (i) { return q.options[i]; }).join(' → ') + '</p>';
    var W = whySecs(q, c, ok, m && whyRecord(q.id) ? missWhy(q, m.y) : '');
    return h + '<div class="q-explain">' + W.h + (W.lq ? '<div class="q-sec q-sec-script">' + ckScript(q, true) + '</div>' : '') + moreSec(q, W, true) +
      '<div class="q-acts">' + aiActs('wq-ai', q.id, ok, W.mineI) + '<span class="q-acts-r">' + noteBtn(q) + quizShareBtn(q) + favBtn(q) + '</span></div>' +
      (HAS_NOTES ? '<div class="q-tools">' + notesMount(q, ok) + '</div>' : '') + '</div>';
  }
  function wqAfter(li) {
    var q = Q[li.getAttribute('data-id')], my = li.querySelector('.q-my-done'), a = q && wqMiss(q.id);
    if (!q) return;
    linkWords(li.querySelector('.q-sent .q-full'), q);
    if (my && a) whyAfter(my, q, a.y, false);
  }
  function wqToggle(li, then) {
    var id = li.getAttribute('data-id'), b = li.querySelector('.wq-b'), btn = li.querySelector('[data-act="wq-open"]'), on = !wqOpen[id];
    var set = function (o) { li.classList.toggle('on', o); btn.setAttribute('aria-expanded', o); btn.textContent = o ? t('收起解析', 'Hide') : t('查看解析', 'Explanation'); };
    if (!on) { delete wqOpen[id]; ckStop(); set(false); b.hidden = true; b.innerHTML = ''; return; }
    wqOpen[id] = 1; b.hidden = false; b.innerHTML = '<p class="q-muted">' + t('载入中…', 'Loading…') + '</p>'; btn.setAttribute('aria-expanded', 'true');
    wqNeed([id]).then(function () {
      if (!wqOpen[id] || !li.isConnected) return;
      if (!Q[id]) throw 0;
      b.innerHTML = wqWhole(Q[id]); set(true); wqAfter(li);
      track('wrong_open', { type: Q[id].type, level: LEVEL });
      if (then) then();
    }).catch(function () { delete wqOpen[id]; set(false); b.innerHTML = '<p class="q-muted">' + t('载入失败，再点一次试试。', 'Couldn’t load it — try again.') + '</p>'; });
  }
  // The data of the questions asked for: each level's file of that part, once.
  var wqP = {};
  function wqNeed(ids) {
    var ks = {};
    ids.forEach(function (id) { if (!Q[id] && WIX[id]) ks[wqLv(id) + ' ' + WQ_P[WIX[id][0]]] = 1; });
    return Promise.all(Object.keys(ks).map(function (k) {
      var p = k.split(' ');
      return wqP[k] || (wqP[k] = fetch(PARTS[p[0]][p[1]]).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) {
        if (!D) D = { types: {}, groups: {}, refs: {}, passages: {}, questions: [] };
        ['types', 'groups', 'refs', 'passages'].forEach(function (x) { for (var y in d[x]) D[x][y] = d[x][y]; });
        wqSrc[p[0]] = d.wsrc; if (LEVEL === p[0]) D.wsrc = d.wsrc;
        d.questions.forEach(function (q) { if (!q.pre && !Q[q.id]) { Q[q.id] = q; D.questions.push(q); } });   // its copy in the lower level's file is marked 预习
      }).catch(function (e) { delete wqP[k]; throw e; }));
    })).then(function () {
      prune();
      ALL = D ? D.questions.filter(function (q) { return S.reported.indexOf(q.id) < 0; }) : [];
    });
  }
  // 错题重练 asks how many first (aileen, 2026-12-24): the numbers there are questions for, at most 50 as everywhere;
  // up to five are simply begun. The choice is kept for the next time (prefs.wqn), apart from the practice pages' own.
  function wqAsk() {
    var f = wqF(), n = wqPick(wqAll()).length, xs = [5, 10, 20, 50].filter(function (x) { return x < n; }), was = S.prefs.wqn || setSize();
    if (n <= 5) return wqGo(null, n);
    if (n <= 50) xs.push(n);
    var on = xs.filter(function (x) { return x <= was; }).pop() || xs[0];
    if (was >= n && n <= 50) on = n;
    var scope = [f.lv, f.g && t(WQ_NM[f.g][0], WQ_NM[f.g][1])].filter(Boolean).join(' · ') || t('全部错题', 'All missed questions');
    var box = askBox('', t('开始练习', 'Start'), function () {
      var v = +box.querySelector('input:checked').value;
      if (v !== S.prefs.wqn) { S.prefs.wqn = v; save(); }
      wqGo(null, v);
    }, '<h2>' + t('错题重练', 'Redo missed questions') + '</h2><dl class="wq-ask"><div><dt>' + t('当前范围', 'From') + '</dt><dd>' + scope + '</dd></div><div><dt>' + t('可练习', 'There are') + '</dt><dd>' + t(n + ' 道', n) + '</dd></div></dl>' +
      '<fieldset class="wq-n"><legend>' + t('练习题量', 'How many') + '</legend>' + xs.map(function (x) { return '<label><input type="radio" name="wq-n" value="' + x + '"' + (x === on ? ' checked' : '') + '><span>' + (x === n ? t('全部 ' + n + ' 题', 'All ' + n) : t(x + ' 题', x)) + '</span></label>'; }).join('') + '</fieldset>');
    track('wrong_ask', { n: n, lv: f.lv || 'all', g: f.g || 'all' });
  }
  // One question, or a set of what the filter shows — due ones first, then those answered longest ago, a passage's
  // missed questions together.
  function wqGo(one, n) {
    var go = document.getElementById('wq-go'); if (go) go.disabled = true;
    if (WQL) wqPos();
    if (n) app._wqn = n; else n = app._wqn || S.prefs.wqn || setSize();
    var slow = setTimeout(function () { app.setAttribute('aria-busy', 'true'); }, 250), xs, ids;
    (window.jpSync && window.jpSync.fresh ? window.jpSync.fresh(30000, 4000) : Promise.resolve()).then(function () {
      xs = one ? [] : wqPick(wqAll()); var at = now();
      xs.sort(function (a, b) { var x = a.due <= at, y = b.due <= at; return x !== y ? (x ? -1 : 1) : x ? a.due - b.due : lastT(a.id) - lastT(b.id); });
      ids = one ? [one] : xs.slice(0, n).map(function (x) { return x.id; });
      return wqNeed(ids);
    }).then(function () {
      clearTimeout(slow); app.removeAttribute('aria-busy'); if (go) go.disabled = false;
      var all = xs.map(function (x) { return x.id; }), out = [];
      ids.forEach(function (id) {
        var q = Q[id]; if (!q || out.length >= n || out.indexOf(q) >= 0) return;
        if (one || !q.passage) out.push(q);
        else ALL.forEach(function (y) { if (y.passage === q.passage && all.indexOf(y.id) >= 0) out.push(y); });
      });
      if (!out.length) return wqList(window.scrollY);
      track('wrong_redo', { how: one ? 'one' : 'set', n: out.length, lv: wqF().lv || 'all', g: wqF().g || 'all' });
      WQL = false;
      if (!(history.state && history.state.wq)) history.pushState({ wq: 1 }, '', location.pathname + location.search + '#redo');
      start('redo', one ? out : arrange(out));
    }).catch(function () { clearTimeout(slow); app.removeAttribute('aria-busy'); if (go) go.disabled = false; wqFail(one); });
  }
  function wqFilter(k, v) {
    var p = new URLSearchParams(location.search);
    if (k === 'clear') { p.delete('lv'); p.delete('g'); } else if (v) p.set(k, v); else p.delete(k);
    var qs = p.toString();
    history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : ''));
    wqN = WQ_PAGE; wqOpen = {}; wqGone = {}; ckStop();
    var all = wqAll(), f = wqF();
    ['lv', 'g', 's'].forEach(function (x) { var el = app.querySelector('[data-act="wq-' + x + '"]'); if (el) el.value = f[x]; });
    wqDraw(all); wqHead(all);
    track('wrong_filter', { k: k, lv: f.lv || 'all', g: f.g || 'all', s: f.s || 'last', n: wqPick(all).length });
  }
  // ··· : what is used seldom.
  function wqMenu(btn) {
    var open = app.querySelector('.wq-menu'), was = open && open.parentNode.querySelector('.wq-dots');
    if (open) { open.remove(); was.setAttribute('aria-expanded', 'false'); }
    if (!btn || btn === was) return;
    var id = btn.closest('.wq-i').getAttribute('data-id'), it = function (a, tx) { return '<button data-act="' + a + '">' + tx + '</button>'; };
    btn.setAttribute('aria-expanded', 'true');
    btn.insertAdjacentHTML('afterend', '<div class="wq-menu">' + it('wq-fav', isFav(id) ? t('取消收藏', 'Remove from saved') : t('收藏', 'Save')) + (HAS_NOTES ? it('wq-note', t('添加笔记', 'Add a note')) : '') + it('wq-del', t('已经会了，移出错题本', 'I’ve got it — remove')) + '</div>');
    var m = btn.nextSibling, r = m.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 8 && btn.getBoundingClientRect().top > r.height + 80) m.classList.add('up');
    m.firstChild.focus({ preventScroll: true });
  }
  function wqAct(act, el) {
    var li = el.closest('.wq-i'), id = li && li.getAttribute('data-id');
    if (id) setLv(id);
    if (act === 'wq-open') wqToggle(li);
    else if (act === 'wq-redo') wqGo(id);
    else if (act === 'wq-menu') wqMenu(el);
    else if (act === 'wq-clear') { wqFilter('clear'); var s0 = app.querySelector('.wq-sel'); if (s0) s0.focus({ preventScroll: true }); }
    else if (act === 'wq-page') wqMore();
    else if (act === 'wq-ai') { var a = wqMiss(id) || (S.answers[id] || []).slice(-1)[0] || {}, q = Q[id]; aiExplain(q, a.c, a.g, D.types[q.type].ja, D.passages, el.getAttribute('data-mode')); }
    else if (act === 'wq-fav') {
      var on = !isFav(id), fb = li.querySelector('.q-fav[data-act="fav"]');
      S.fav[id] = on ? Date.now() : -Date.now(); save(); wqMenu(null);
      if (fb) fb.outerHTML = favBtn({ id: id });
      wqSay(li, on ? t('已收藏', 'Saved') : t('已取消收藏', 'Removed from saved'));
      track('quiz_fav', { on: on ? 1 : 0, type: Q[id] ? Q[id].type : '' });
    }
    else if (act === 'wq-note') {
      wqMenu(null);
      var nt = function () { var nb = li.querySelector('[data-act="note"]'); if (nb) setTimeout(function () { nb.click(); }, 150); };
      if (wqOpen[id]) nt(); else wqToggle(li, nt);
    }
    // Taken off the list: the answers stay, and it can be put back until the list is drawn again.
    else if (act === 'wq-del') {
      if (wqOpen[id]) wqToggle(li);
      wqGone[id] = S.review[id]; delete S.review[id]; save(); wqSig = wqSigOf(wqAll());
      li.className = 'wq-i wq-gone'; li.innerHTML = '<span role="status">' + t('已移出错题本，做题记录还在。', 'Taken off the list. Your answers are kept.') + '</span> <button class="q-link" data-act="wq-undo">' + t('撤销', 'Undo') + '</button>';
      li.querySelector('button').focus({ preventScroll: true });
      wqCount(); track('wrong_remove', { level: LEVEL });
    }
    else if (act === 'wq-undo') {
      if (!wqGone[id]) return;
      S.review[id] = wqGone[id]; delete wqGone[id]; save();
      var all = wqAll(), x = all.filter(function (y) { return y.id === id; })[0]; wqSig = wqSigOf(all);
      if (x) li.outerHTML = wqRow(x);
      wqCount(); track('wrong_undo', { level: LEVEL });
    }
  }
  function wqCount() { var all = wqAll(), b = app.querySelector('.wq-found b'); wqHead(all, true); if (b) b.textContent = wqPick(all).length; }
  // The next rows go under the ones there: what is open or playing stays as it is.
  function wqMore() {
    var ul = app.querySelector('.wq-list'), have = {}, list = wqPick(wqAll());
    [].forEach.call(ul.children, function (li) { have[li.getAttribute('data-id')] = 1; });
    var rest = list.filter(function (x) { return !have[x.id]; }), add = rest.slice(0, WQ_PAGE);
    wqN += WQ_PAGE;
    if (add.length) { ul.insertAdjacentHTML('beforeend', add.map(wqRow).join('')); ul.querySelector('[data-id="' + add[0].id + '"] button').focus({ preventScroll: true }); }
    var p = app.querySelector('.wq-next'); if (rest.length > add.length) p.outerHTML = wqNext(rest.length - add.length); else p.remove();
    track('wrong_page', { n: wqN });
  }
  function wqNext(n) { return '<p class="wq-next"><button class="q-btn" data-act="wq-page">' + t('加载更多', 'Load more') + ' <span class="q-muted">' + t('还有 ' + n + ' 道', n + ' left') + '</span></button></p>'; }
  function wqFail(id) {
    var li = id && app.querySelector('.wq-i[data-id="' + id + '"]'), tx = t('题目载入失败，再点一次试试。', 'Couldn’t load the questions — try again.');
    if (li) return wqSay(li, tx);
    var box = WQL && app.querySelector('.wq-body'); if (!box) return loadFail();
    box.insertAdjacentHTML('afterbegin', '<p class="wq-err" role="alert">' + tx + '</p>');
    setTimeout(function () { var e = app.querySelector('.wq-err'); if (e) e.remove(); }, 5000);
  }
  function wqSay(li, tx) {
    var old = li.querySelector('.wq-say'); if (old) old.remove();
    li.querySelector('.wq-mb').insertAdjacentHTML('beforebegin', '<span class="wq-say" role="status">' + tx + '</span>');
    var s = li.querySelector('.wq-say'); setTimeout(function () { s.remove(); }, 2500);
  }
  // Progress from the account, an import, or another tab: the list is drawn again only when it says something else.
  function wqTakeState(s) {
    // epoch = the progress was cleared or replaced: the set here goes too.
    var mine = S.session, gone = (s.epoch || 0) !== (S.epoch || 0);
    S = s; S.session = gone ? null : mine; store();
    if (!app._booted) return;
    wqIndex().then(function () {
      prune();
      if (D) ALL = D.questions.filter(function (q) { return S.reported.indexOf(q.id) < 0; });
      if (WQL) { if (wqSigOf(wqAll()) !== wqSig) wqList(window.scrollY); }
      else if (!S.session && mine) wqBack();
      else trimSession(true);
    }, function () {});
  }
  // Saved questions, newest first, with a filter by part.
  var favGroup = '';
