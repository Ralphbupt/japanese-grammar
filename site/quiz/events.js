
  // ─── Events ───
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act');
    if (HOME_CLICK && !MOCK && !CARDS && !WRONG && act !== 'size') track('home_click', { act: act, k: String(el.getAttribute('data-k') || '').slice(0, 40), level: LEVEL });
    HOME_CLICK = false;
    if (act === 'home') quit('back'); else if (act === 'drop') quit('discard');
    var sub = curs && el.closest('.q-sub');
    if (sub && curs[sub.getAttribute('data-q')]) cur = curs[sub.getAttribute('data-q')];
    if (act === 'daily' || act === 'type' || act === 'lesson' || act === 'review' || act === 'pre' || act === 'ck') startKind(act, el.getAttribute('data-k'));
    else if (act === 'resume') { use(ownSet()); if (S.session) resumed(); if (S.session) { fromSet(); ask(); } else home(); }
    else if (act === 'fresh') { var fk = el.getAttribute('data-k').split(' '); S.session = null; save(); startKind(fk[0], fk[1]); }
    else if (act === 'no-audio') noAudio();
    else if (act === 'analysis') analysis();
    else if (act === 'share') shareScore(el);
    else if (act === 'weak') startKind('weak');
    else if (act === 'slip') startKind('slip');
    else if (act === 'fav-list') favList();
    else if (act === 'done-list') doneList(el.getAttribute('data-k') || 'home');
    else if (act === 'dn-group') { dnGroup = el.getAttribute('data-k') || ''; dnShow = 40; doneList(); }
    else if (act === 'dn-miss') { dnMiss = !!el.getAttribute('data-k'); dnShow = 40; track('done_filter', { level: LEVEL, miss: dnMiss ? 1 : 0 }); doneList(); }
    else if (act === 'dn-more') { dnShow += 40; var dy = window.scrollY; doneList(); window.scrollTo(0, dy); }
    else if (act === 'word') wordClick(el);
    else if (act === 'word-add') wordAdd(el);
    else if (act === 'word-close') hideTip();
    else if (act === 'word-list') wordList();
    else if (act === 'word-del') { var wk = el.getAttribute('data-k'); jpWords.unsave(S.words, wk); save(); track('word_remove', { level: LEVEL }); wordList(); }
    else if (act === 'word-ok') { setWord(el.getAttribute('data-k'), { ok: 1 }); track('word_mastered', { level: LEVEL }); wordList(); }
    else if (act === 'word-back') { setWord(el.getAttribute('data-k'), { ok: 0, k: 0, due: Date.now() }); wordList(); }
    else if (act === 'word-study') { if (el.getAttribute('data-from')) track('word_due_click', { from: el.getAttribute('data-from'), n: wordsDue().length, level: LEVEL }); wordStudy(!!el.getAttribute('data-early')); }
    else if (act === 'word-flip') { WS.flip = true; wordCard(); }
    else if (act === 'word-grade') wordGrade(+el.getAttribute('data-k'));
    else if (act === 'fav-group') { favGroup = el.getAttribute('data-k') || ''; favList(); }
    else if (act === 'fav-start') startKind('fav', el.getAttribute('data-k') || '');
    else if (act === 'fav') {
      var fid = el.getAttribute('data-k'), on = !isFav(fid);
      if (!S.fav) S.fav = {};
      S.fav[fid] = on ? Date.now() : -Date.now();
      save();
      track('quiz_fav', { on: on ? 1 : 0, type: Q[fid] ? Q[fid].type : '' });
      el.outerHTML = favBtn(Q[fid]);
    }
    else if (act === 'unfav') { S.fav[el.getAttribute('data-k')] = -Date.now(); save(); var fy = window.scrollY; favList(); window.scrollTo(0, fy); }
    else if (act === 'drop') { S.session = null; save(); home(); }
    else if (act === 'rev-retry') { homeRev.on = 0; home(); }
    else if (act === 'lost-go') startKind(app._lost[0], app._lost[1]);
    else if (act === 'home') { if (!leave()) home(); }
    else if (act === 'opt') { if (curs && !cur.done) pickInGroup(+el.getAttribute('data-i')); else submit(+el.getAttribute('data-i')); }
    else if (act === 'group-submit') submitGroup();
    else if (act === 'piece' && !cur.done) { var k = cur.picked.indexOf(null); if (k >= 0) { cur.picked[k] = +el.getAttribute('data-i'); fillSlots(); } }
    else if (act === 'slot' && !cur.done) { cur.picked[+el.getAttribute('data-k')] = null; fillSlots(); }
    else if (act === 'submit') { var star = [].indexOf.call(app.querySelectorAll('.q-slot'), app.querySelector('.q-star')); submit(cur.picked[star]); }
    else if (act === 'next') ask(el.hasAttribute('data-k') ? +el.getAttribute('data-k') : undefined);
    else if (act === 'prev') ask(+el.getAttribute('data-k'));
    else if (act === 'tip-hint') { var op = !el.parentNode.open; S.prefs.tip = op; save(); if (op) track('tip_hint', { type: el.getAttribute('data-k'), level: LEVEL }); }
    else if (act === 'tip-more') track('tip_more', { type: el.getAttribute('data-k'), level: LEVEL });
    else if (act === 'side') { sideOn(!sideOn()); track('rd_side', { on: sideOn() ? 1 : 0 }); el.outerHTML = sideBtn(); el = app.querySelector('.q-side'); if (el) el.focus({ preventScroll: true }); }
    else if (act === 'idk') { if (curs && !cur.done) pickInGroup(null); else submit(null); }
    else if (act === 'note') {
      var nb = root().querySelector('.jp-nt[data-nt="q:' + el.getAttribute('data-k') + '"]'), add = nb && nb.querySelector('[data-nt-act="new"]');
      track('quiz_note_btn', { level: LEVEL });
      if (!add) return;
      var open = nb.querySelector('.nt-slot[data-slot="new"] .nt-form');
      if (!open) add.click();
      setTimeout(function () { var ta = nb.querySelector('.nt-slot[data-slot="new"] textarea'); nb.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (ta) ta.focus({ preventScroll: true }); }, 60);
    }
    else if (act === 'miss-why') missWhyPick(el);
    else if (act === 'miss-why-chg') { var myr = el.closest('.q-my'); myr.classList.remove('q-my-done'); myr.querySelector('.q-my-k').textContent = t('记录错因', 'Why you missed it'); }
    else if (act === 'miss-note') missNote(el);
    else if (act === 'why-set') startKind('why', el.getAttribute('data-k'));
    else if (act === 'was-guess') {
      var gq = cur.q, ans = S.answers[gq.id], last = ans && ans[ans.length - 1];
      if (last) last.g = true;
      cur.guess = true;
      if (S.session) for (var ri = S.session.res.length - 1; ri >= 0; ri--) if (S.session.res[ri].id === gq.id) { S.session.res[ri].g = true; break; }
      again(gq.id, now() + DAY);
      save();
      track('quiz_guess', { type: gq.type });
      el.outerHTML = '<small class="q-muted">' + t('已加入错题本，明天再考一次', 'On your review list for tomorrow') + '</small>';
    }
    else if (act === 'ai') aiExplain(cur.q, cur.choice, cur.guess, D.types[cur.q.type].ja, D.passages, el.getAttribute('data-mode'));
    else if (act === 'listen') listen(el);
    else if (act === 'say') say(el);
    else if (act === 'ck-play') ckPlay(el.getAttribute('data-k'), null, null, el.getAttribute('data-via'));
    else if (act === 'ck-seg') ckPlay(el.getAttribute('data-k'), +el.getAttribute('data-t'), +el.getAttribute('data-d'), el.getAttribute('data-via') || '');
    else if (act === 'ck-back') ckJump(el.getAttribute('data-k'), ckPlaying(el.getAttribute('data-k')) - 5);
    else if (act === 'ck-seek') {
      var box = el.getBoundingClientRect(), dur = +el.closest('.q-ck-player').getAttribute('data-dur');
      ckJump(el.getAttribute('data-k'), Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * dur);
    }
    else if (act === 'ck-rate') {
      S.prefs.rate = CK_RATES[(CK_RATES.indexOf(ckRate()) + 1) % CK_RATES.length]; save();
      if (ck.el && !CK) ckSetRate(ck.el, ckRate());
      ckShow(); track('quiz_listen_rate', { rate: S.prefs.rate });
    }
    else if (act === 'ck-loop') {
      ck.loop = !ck.loop;
      app.querySelectorAll('.q-ck-loop').forEach(function (b) { b.classList.toggle('q-on', ck.loop); b.setAttribute('aria-pressed', ck.loop); });
      if (!ck.loop && ck.el && ck.mode === 'seg') { ck.el.pause(); ck.end = null; }
    }
    // "这题有问题？": pick a reason, optionally say more, send.
    else if (act === 'report') {
      el.parentNode.querySelectorAll('[data-act="report"]').forEach(function (b) { b.classList.toggle('q-picked', b === el); });
      el.closest('details').setAttribute('data-reason', el.getAttribute('data-k'));
      var more = el.closest('details').querySelector('.q-report-more'); more.hidden = false; more.querySelector('textarea').focus();
    }
    else if (act === 'report-send') {
      el.disabled = true;   // one report per tap: the box only goes away once the request is back
      var det = el.closest('details'), id = cur.q.id, reason = det.getAttribute('data-reason');
      var last = (S.answers[id] || []).slice(-1)[0];
      if (S.reported.indexOf(id) < 0) S.reported.push(id);
      save();
      track('quiz_report', { id: id, reason: reason });
      var emIn = det.querySelector('.fb-email input'), email = emIn ? emIn.value.trim() : '';
      var done = function (ok) { det.outerHTML = '<p class="q-muted q-report">' + (ok ? t('谢谢！这题之后不会再出给你，我会检查。', 'Thanks — you won’t see this one again, and it’ll be checked.') + (window.jpFeedback.sentNote ? ' ' + window.jpFeedback.sentNote(email).replace(/^[^！!]*[！!—]\s*/, '') : '') : t('没发出去，但这题之后不会再出给你。', 'Couldn’t send it, but you won’t see this one again.')) + '</p>'; };
      if (window.jpFeedback) window.jpFeedback.send({ kind: 'question', qid: id, reason: reason, choice: last ? last.c : null, text: det.querySelector('textarea').value.trim(), email: email }).then(function () { done(true); }, function () { done(false); });
      else done(false);
    }
    else if (act === 'rs-f' || act === 'rs-jump') {
      // The result's list: 全部 / 错题 / 猜对 / 答对 only hides rows; a mark in the result card goes to its question.
      var rl = app.querySelector('.q-rs-list'); if (!rl) return;
      var f = act === 'rs-f' ? el.getAttribute('data-k') : 'all';
      rl.setAttribute('data-f', f);
      [].forEach.call(app.querySelectorAll('[data-act="rs-f"]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === f)); });
      if (act === 'rs-f') track('result_filter', { level: LEVEL, f: f });
      else { var li = document.getElementById('q-rs-' + el.getAttribute('data-k')); if (li) { li.scrollIntoView({ block: 'start' }); li.classList.remove('q-rs-hit'); void li.offsetWidth; li.classList.add('q-rs-hit'); } track('result_jump', { level: LEVEL }); }
    }
    else if (act === 'retry') start('retry', arrange(app._last.bad.map(function (id) { return Q[id]; })), '', app._last.base);
    else if (act.indexOf('wq-') === 0) wqAct(act, el);
    else if (act === 'again' && WRONG) wqGo();
    else if (act === 'again') { var lb = app._last.base || app._last; if (lb.kind === 'retry' || lb.kind === 'chal' || lb.kind === 'one') startKind('daily'); else startKind(lb.kind, lb.label); }
    else if (act === 'chal') chalOpen();
    else if (act === 'chal-go') chalStart();
    else if (act === 'sp-intro') spIntro();
    else if (act === 'sp-go') spGo();
    else if (act === 'sp-opt') spAnswer(+el.getAttribute('data-i'));
  });
  // Links of the review (todayNext) and into it (homeRev).
  app.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-rvgo], a[data-rev]');
    if (!a) return;
    if (a.hasAttribute('data-rev')) return track('home_click', { act: 'review', k: a.getAttribute('data-rev'), level: LEVEL });
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); rvGo(a.getAttribute('href'));
  });
  app.addEventListener('change', function (e) {
    var act = e.target.getAttribute('data-act');
    var sub = curs && e.target.closest('.q-sub');
    if (sub && curs[sub.getAttribute('data-q')]) cur = curs[sub.getAttribute('data-q')];
    if (act === 'guess') cur.guess = e.target.checked;
    else if (/^wq-(lv|g|s)$/.test(act || '')) wqFilter(act.slice(3), e.target.value);
    else if (act === 'size') { S.prefs.size = +e.target.value; save(); home(); }
    else if (act === 'revmix') { S.prefs[revKey()] = e.target.checked; save(); track('review_mix', { on: e.target.checked ? 1 : 0, page: D.page || 'all', level: LEVEL }); }
  });
  document.addEventListener('keydown', function (e) {
    if (!cur || cur.mock || (SP && SP.timer) || e.target.matches('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!document.body.contains(app.querySelector('.q-card'))) return;
    var answer = curs ? pickInGroup : submit;
    if (!cur.done && cur.q.type !== 'narabe' && /^[1-4]$/.test(e.key) && +e.key <= cur.q.options.length) answer(shownOf(cur.q)[+e.key - 1]);
    else if (!cur.done && cur.q.type !== 'narabe' && e.key === '0') answer(null);
    else if (e.key === 'ArrowLeft' && app.querySelector('[data-act="prev"]')) { e.preventDefault(); app.querySelector('[data-act="prev"]').click(); }
    else if (e.key === 'Enter') {
      var b = app.querySelector('[data-act="next"]') || app.querySelector('[data-act="submit"]:not([disabled])') || app.querySelector('[data-act="group-submit"]:not([disabled])');
      if (b) { e.preventDefault(); b.click(); }
    }
  });
  T.watch(reread);
  boot();
