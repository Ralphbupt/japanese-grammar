

  // ─── Listening (聴解) ───
  // An item carries `au` (its mp3 in /audio/choukai/, the whole item in test
  // order, and where each segment starts: scene, q, line, num, opt …), `ck`
  // (the transcript and its translations, shown after answering; in a mock
  // test it's in the key) and maybe `pic` (picture options, or the 発話表現
  // scene and the box of the person who speaks). `spoken`: the options are only
  // heard, so the page shows 1 / 2 / 3 until the answer is in.
  // One <audio> element plays everything. iOS starts audio only from a tap;
  // once that element has played, it may go on to the next file by itself,
  // which the mock test's back-to-back items rely on.
  var CK_AUDIO = AUDIO_BASE + '/choukai/', CK_IMG = '/images/choukai/';
  // Private past papers (/past/) give whole signed addresses instead of file names.
  function ckSrc(f) { return /^(https?:)?\//.test(f) ? f : CK_AUDIO + f; }
  function ckImg(f) { return /^(https?:)?\//.test(f) ? f : CK_IMG + f; }
  var ck = { el: null, mode: 'all', end: null, from: 0, loop: false, onEnd: null };
  // Practice speed (0.75× / 1× / 1.25×), kept in prefs; the mock sitting is always 1×.
  var CK_RATES = [0.75, 1, 1.25];
  function ckRate() { return CK_RATES.indexOf(S.prefs.rate) >= 0 ? S.prefs.rate : 1; }
  function ckSetRate(a, r) { a.defaultPlaybackRate = r; a.playbackRate = r; }
  function ckEl() {
    if (ck.el) return ck.el;
    var a = ck.el = new Audio();
    a.preload = 'auto';
    a.addEventListener('timeupdate', function () {
      if (ck.end != null && a.currentTime >= ck.end) {
        // 单句循环: a line played on its own starts again until stopped.
        if (ck.loop && ck.mode === 'seg') a.currentTime = ck.from;
        else { a.pause(); ck.end = null; }
      }
      ckShow();
    });
    a.addEventListener('play', ckShow);
    a.addEventListener('pause', ckShow);
    a.addEventListener('ended', function () { ckShow(); var f = ck.onEnd; ck.onEnd = null; if (f) f(); });
    a.addEventListener('error', function () { if (CK && CK.on) ckFail(); });
    return a;
  }
  // Before the file has loaded, a seek can be lost: set it again once it can play.
  function ckSeek(a, at) {
    if (a.readyState >= 1) a.currentTime = at;
    else a.addEventListener('canplay', function () { if (Math.abs(a.currentTime - at) > 0.3) a.currentTime = at; }, { once: true });
  }
  // Practice and review: ▶ plays the whole item (tap again to pause, once more
  // to go on); a transcript line's ▶ plays just that segment.
  function ckPlay(file, from, len, via) {
    if (player) player.pause();
    var a = ckEl(), src = ckSrc(file), same = a.src.indexOf(src) >= 0;
    if (!same) a.src = src;
    ckSetRate(a, ckRate());
    if (from == null) {
      if (same && ck.mode === 'all' && !a.paused) { a.pause(); return; }
      var resume = same && ck.mode === 'all' && !a.ended && a.currentTime > 0;
      ck.mode = 'all'; ck.end = null;
      if (!resume) ckSeek(a, 0);
    } else { ck.mode = 'seg'; ck.from = from; ck.end = from + len; ckSeek(a, from); }
    a.play().catch(function () {});
    track('quiz_listen_play', { level: LEVEL, part: from == null ? 'all' : 'line', via: via || '' });
  }
  // Jump within an item (tap on the bar, or ↺ 5 s back): plays the whole item from there.
  function ckJump(file, at) {
    if (player) player.pause();
    var a = ckEl(), src = ckSrc(file);
    if (a.src.indexOf(src) < 0) a.src = src;
    ckSetRate(a, ckRate());
    ck.mode = 'all'; ck.end = null;
    ckSeek(a, Math.max(0, at));
    a.play().catch(function () {});
  }
  function ckPlaying(file) { return ck.el && ck.el.src.indexOf(ckSrc(file)) >= 0 ? ck.el.currentTime : 0; }
  function ckStop() {
    ck.onEnd = null; ck.end = null;
    if (ck.el) ck.el.pause();
    if (CK) { clearInterval(CK.timer); CK = null; }
  }
  // Every player on screen: progress of the file playing, ▶ / ⏸.
  function ckAllLabel(file) {
    var a = ck.el, on = a && a.src.indexOf(ckSrc(file)) >= 0 && ck.mode === 'all';
    return on && !a.paused ? '⏸ ' + t('暂停', 'Pause') : on && !a.ended && a.currentTime > 0 ? '▶ ' + t('继续', 'Resume') : '▶ ' + t('全文播放', 'Play all');
  }
  function ckShow() {
    var a = ck.el;
    if (!a) return;
    app.querySelectorAll('.q-ck-all').forEach(function (b) { var l = ckAllLabel(b.getAttribute('data-k')); if (b.textContent !== l) b.textContent = l; });
    app.querySelectorAll('.q-ck-player').forEach(function (p) {
      var on = a.src.indexOf(ckSrc(p.getAttribute('data-k'))) >= 0, dur = +p.getAttribute('data-dur'), at = on ? a.currentTime : 0;
      p.querySelector('.q-ck-bar span').style.width = Math.min(100, at * 100 / dur) + '%';
      p.querySelector('.q-ck-time').textContent = fmt(at * 1000) + ' / ' + fmt(dur * 1000);
      var b = p.querySelector('.q-ck-play');
      if (b) b.textContent = on && !a.paused && ck.mode === 'all' ? '⏸' : '▶';
      var r = p.querySelector('.q-ck-rate');
      if (r) r.textContent = ckRate() + '×';
    });
    // The transcript line being heard, while the item plays.
    app.querySelectorAll('.q-ck-script li[data-t]').forEach(function (li) {
      var on = !a.paused && a.src.indexOf(ckSrc(li.getAttribute('data-k'))) >= 0, t0 = +li.getAttribute('data-t');
      li.classList.toggle('q-ck-cur', on && a.currentTime >= t0 && a.currentTime < t0 + +li.getAttribute('data-d'));
    });
  }
  // The progress bar; practice has a ▶ button, the mock test only the bar.
  function ckPlayer(q, mock) {
    return '<div class="q-ck-player" data-k="' + q.au.f + '" data-dur="' + q.au.dur + '">' +
      (mock ? '' : '<button class="q-btn q-ck-play" data-act="ck-play" data-k="' + q.au.f + '" aria-label="' + t('播放 / 暂停', 'Play / pause') + '">▶</button>' +
        '<button class="q-ck-tool" data-act="ck-back" data-k="' + q.au.f + '" aria-label="' + t('后退 5 秒', 'Back 5 seconds') + '" title="' + t('后退 5 秒', 'Back 5 seconds') + '">↺5</button>') +
      '<span class="q-ck-bar"' + (mock ? '' : ' data-act="ck-seek" data-k="' + q.au.f + '" title="' + t('点一下跳到这里', 'Tap to jump here') + '"') + '><span></span></span><span class="q-ck-time">0:00 / ' + fmt(q.au.dur * 1000) + '</span>' +
      (mock ? '' : '<button class="q-ck-tool q-ck-rate" data-act="ck-rate" aria-label="' + t('语速', 'Speed') + '" title="' + t('语速', 'Speed') + '">' + ckRate() + '×</button>') + '</div>';
  }
  // The 発話表現 scene, with an arrow pointing down at the top of the speaker's
  // box (box = [ymin, xmin, ymax, xmax] on 0–1000) — drawn here, not in the picture.
  function ckScene(q) {
    var b = q.pic.box;
    if (!b) return '<figure class="q-ck-scene q-ck-print"><img src="' + ckImg(q.pic.scene) + '" alt="' + t('题目图', 'The picture') + '"></figure>';
    return '<figure class="q-ck-scene"><img src="' + ckImg(q.pic.scene) + '" alt="' + t('场景图', 'The scene') + '" width="720" height="538">' +
      '<svg class="q-ck-arrow" style="left:' + (b[1] + b[3]) / 20 + '%;top:' + b[0] / 10 + '%" viewBox="0 0 40 60" aria-hidden="true"><path d="M13 1h14v31h11L20 58 2 32h11z"/></svg></figure>';
  }
  var CK_HOW = {
    kadai: ['听对话，回答录音里的问题。', 'Listen to the conversation and answer the question in the recording.'],
    point: ['先听问题，再听对话，选出答案。', 'Hear the question, then the conversation, and pick the answer.'],
    gaiyou: ['听完整段，问题和选项都在录音最后。', 'Listen to the end: the question and the options come last.'],
    hatsuwa: ['看图，听场景说明：箭头指的人该说哪一句？', 'Look at the picture and listen: what does the person with the arrow say?'],
    sokuji: ['听一句话和三个回应，选最合适的回应。', 'Hear a line and three replies; pick the one that fits.'],
    last: ['听完整段，问题在录音最后。', 'Listen to the end: the question comes last.'],
    several: ['先听说明，再听两个人的讨论；最后有两个问题，选项印在下面。', 'First an explanation, then two people discuss it; two questions come at the end, their options are printed below.'],
  };
  // The item as the test booklet prints it: printed options or pictures, the
  // scene picture, or just the numbers of the spoken options. One of several
  // questions on a recording (`passage`) is headed 質問1, 質問2 … as in the booklet.
  function ckQuestion(q, mock, picked) { return (mock ? '' : ckIntro(q)) + (q.passage ? ckSubNo(q) : '') + ckOpts(q, mock, picked); }
  // Practice: the player and what to do.
  function ckIntro(q) {
    var how = CK_HOW[q.type !== 'ctougou' ? q.type : q.passage ? 'several' : q.spoken ? 'gaiyou' : 'last'] || CK_HOW.kadai;
    // In a set: "can't listen now" — skip the set's listening questions, or keep a
    // listening-only set for later (noAudio()).
    var s = S.session, rest = s && s.ids ? s.ids.slice(s.i) : [], text = rest.some(function (id) { return Q[id] && !isCk(Q[id]); });
    var na = s && s.ids ? '<p class="q-noaudio"><button class="q-link" data-act="no-audio">' + (text ? t('现在不方便听？跳过这组的听力题', 'Can’t listen now? Skip the listening in this set') : t('现在不方便听？先存着，回头再听', 'Can’t listen now? Keep this set for later')) + '</button></p>' : '';
    // Until the reader has answered a listening question: say it needs sound (2026-12-01 —
    // many who left a listening page without answering had landed on an audio question).
    var firstCk = !Object.keys(S.answers).some(function (id) { return Q[id] && isCk(Q[id]) && (S.answers[id] || []).length; });
    var tip = firstCk ? '<p class="q-ck-tip">' + t('🎧 这题要听声音，戴上耳机效果更好。', '🎧 This one needs sound — headphones help.') + '</p>' : '';
    return tip + ckPlayer(q) + '<p class="q-muted q-hint">' + t(how[0], how[1]) + t('可以重听。', ' Replay as often as you like.') + '</p>' + na;
  }
  // "Can't listen now": the set's remaining listening questions leave it (the
  // rest goes on); a set of listening only stays saved and the reader goes home
  // (继续 brings it back). GA quiz_no_audio.
  // A saved set taken up again (继续 on the practice home): how far in and how
  // long the reader was away, and the set remembers it for quiz_finish, so a
  // quiz_quit that came back later can be told from one that didn't.
  // A saved set is this browser's own (session is never synced): the questions
  // it still holds may have been answered in another browser or device since it
  // was picked (feedback 2026-11-30 / 12-01: "做对的题在另一个浏览器又推送").
  // Those leave it; a set left with nothing to do is dropped.
  // live: the set is on screen (progress arrived mid-set, e.g. the pull before it
  // took longer than its 4 s): the question or passage on screen stays.
  function trimSession(live) {
    // The daily challenge is the same five for everyone: left whole.
    var s = S.session; if (!s || !s.ids || !s.t || s.kind === 'chal' || (s.level || LEVEL) !== LEVEL) return;
    var from = s.i;
    if (live && from < s.ids.length) {
      var q0 = Q[s.ids[from]]; from++;
      while (q0 && q0.passage && from < s.ids.length && Q[s.ids[from]] && Q[s.ids[from]].passage === q0.passage) from++;
    }
    var rest = s.ids.slice(from), keep = rest.filter(function (id) { return !(lastT(id) > s.t); });
    if (keep.length === rest.length) return;
    track('quiz_trim', { kind: s.kind, level: LEVEL, gone: rest.length - keep.length, left: keep.length, live: live ? 1 : 0 });
    if (!keep.length && !from) S.session = null;
    else s.ids = s.ids.slice(0, from).concat(keep);
    save();
  }
  function resumed() {
    trimSession();
    var s = S.session; if (!s || !s.ids || !T.begun(s)) return;   // opened again, nothing answered yet: that is a start
    var last = 0; (s.res || []).forEach(function (r) { last = Math.max(last, lastT(r.id || r)); });
    var h = last ? (Date.now() / 1000 - last) / 3600 : -1;   // answer t is in seconds
    s.resumed = 1; save();
    track('quiz_resume', { kind: s.kind, level: LEVEL, pos: (s.res || []).length, size: s.ids.length, away: h < 0 ? 'unknown' : h < 1 ? '<1h' : h < 24 ? '1-24h' : h < 72 ? '1-3d' : '3d+' });
  }
  function noAudio() {
    var s = S.session; if (!s || !s.ids) return home();
    var rest = s.ids.slice(s.i), keep = rest.filter(function (id) { return !(Q[id] && isCk(Q[id])); });
    track('quiz_no_audio', { kind: s.kind, level: LEVEL, pos: s.res.length, skipped: rest.length - keep.length, left: keep.length });
    if (!keep.length) { quit('no_audio'); save(); return home(); }
    s.ids = s.ids.slice(0, s.i).concat(keep); save(); ask();
  }
  function ckSubNo(q) { return '<p class="q-subno" lang="ja">質問' + (q.part + 1) + '</p>'; }
  function ckOpts(q, mock, picked) {
    var act = mock ? 'm-opt' : 'opt', cls = function (i) { return 'q-opt' + (picked === i ? ' q-picked' : ''); }, h = '';
    if (q.pic && q.pic.scene) h += ckScene(q);
    if (q.pic && q.pic.opts) h += '<ol class="q-ck-pics">' + q.pic.opts.map(function (f, i) {
      return '<li><button class="' + cls(i) + ' q-ck-pic" data-act="' + act + '" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><img src="' + ckImg(f) + '" alt="' + esc(plainJa(q.options[i])) + '" width="304" height="343"></button></li>';
    }).join('') + '</ol>';
    else if (q.spoken) h += '<ol class="q-ck-nums">' + q.options.map(function (o, i) { return '<li><button class="' + cls(i) + '" data-act="' + act + '" data-i="' + i + '" aria-label="' + (i + 1) + '"><span class="q-num">' + (i + 1) + '</span></button></li>'; }).join('') + '</ol>';
    else h += '<ol class="q-opts" lang="ja">' + q.options.map(function (o, i) { return '<li><button class="' + cls(i) + '" data-act="' + act + '" data-i="' + i + '"><span class="q-num">' + (i + 1) + '</span><span class="q-otext">' + o + '</span></button></li>'; }).join('') + '</ol>';
    return h;
  }
  function ckTr(q) { return (q.ck.tr && q.ck.tr[EN ? 'en' : 'zh']) || {}; }
  function ckWho(s) { return EN ? s : s.replace(/^M/, '男').replace(/^F/, '女'); }
  // A spoken option revealed after answering: its text and translation.
  function ckOptText(q, i) { var tr = (ckTr(q).options || [])[i]; return '<span class="q-ck-otext"><span lang="ja">' + q.options[i] + '</span>' + (tr ? '<small>' + esc(tr) + '</small>' : '') + '</span>'; }
  function ckSegBtn(q, k, i) {
    var sg = (q.au.segs || []).filter(function (x) { return x.k === k && x.i === i; })[0];
    return sg ? '<button class="q-say" data-act="ck-seg" data-k="' + q.au.f + '" data-t="' + sg.t + '" data-d="' + sg.d + '" aria-label="' + t('听这句', 'Play this line') + '" title="' + t('听这句', 'Play this line') + '">▶</button>' : '';
  }
  // Where the words quoted as evidence are heard: each 「…」 of the line found in a part of the recording
  // (a line, the scene, a spoken option). The audio is timed per part, so the moment inside a part is
  // estimated from how far into its text the quote stands — it starts a little early and runs a little long.
  function ckEvAt(q, ev) {
    var segs = (q.au && q.au.segs) || [], parts = ckParts(q), out = [], seen = {};
    var bare = function (x) { return plainJa(x).replace(/[「」『』\s]/g, ''); };
    var re = /「((?:[^「」]|「[^「」]*」)+)」/g, m;
    while ((m = re.exec(ev))) {
      var qt = String(m[1]).replace(/[「」『』\s]/g, '').replace(/[。、！？]+$/, '');
      if (qt.length < 4) continue;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i], tx = bare(p.ja), at = tx.indexOf(qt);
        if (at < 0) continue;
        var sg = segs.filter(function (x) { return x.k === p.k && x.i === p.i; })[0];
        if (sg) {
          var from = Math.max(sg.t, sg.t + sg.d * at / tx.length - 1), len = Math.min(sg.t + sg.d - from, sg.d * qt.length / tx.length + 2.4), key = Math.round(from);
          if (!seen[key]) { seen[key] = 1; out.push({ t: Math.round(from * 100) / 100, d: Math.round(len * 100) / 100 }); }
        }
        break;
      }
    }
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function ckEvBtns(q, ev) {
    var at = ckEvAt(q, ev), clock = function (s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
    if (!at.length) return '';
    return '<div class="q-ckev">' + at.map(function (x, i) {
      return '<button class="q-btn q-ckev-b" data-act="ck-seg" data-via="ev" data-k="' + q.au.f + '" data-t="' + x.t + '" data-d="' + x.d + '">▶ ' +
        (at.length > 1 ? t('再听第 ' + (i + 1) + ' 句', 'Hear quote ' + (i + 1)) : t('再听这一句', 'Hear it again')) + '<span>' + clock(x.t) + '</span></button>';
    }).join('') + '</div>';
  }
  // The transcript in the order it is heard (the segments of `au`): narrator's
  // scene and question(s), each line with its speaker, the spoken options; a ▶
  // per segment and the translation under each.
  // `fold`: behind 显示原文 (after a miss, so the reader listens again before reading).
  function ckScript(q, fold) {
    var segs = (q.au && q.au.segs) || [];
    var row = function (who, ja, sub, btn, cls, sg, wsp) { return '<li' + (cls ? ' class="' + cls + '"' : '') + (sg ? ' data-k="' + q.au.f + '" data-t="' + sg.t + '" data-d="' + sg.d + '"' : '') + (wsp ? ' data-wsp="' + esc(JSON.stringify(wsp)) + '"' : '') + '>' + (who ? '<b class="q-ck-who">' + esc(who) + '</b>' : '') + '<span><span lang="ja">' + ja + '</span>' + btn + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></li>'; };
    var open = fold ? '<details class="q-ck-fold"><summary>' + t('显示原文', 'Show the transcript') + ' <span class="q-muted">' + t('先再听一遍，看能不能听出来', 'listen once more first') + '</span></summary>' : '';
    return open + '<div class="q-ck-script" data-q="' + esc(q.id) + '"><p class="q-ck-head">' + t('听力原文', 'Transcript') +
      // 全文播放 (2026-11-26): the whole item from here, the line being heard lit up.
      (q.au && q.au.f ? ' <button class="q-ck-tool q-ck-all" data-act="ck-play" data-via="script" data-k="' + q.au.f + '">' + ckAllLabel(q.au.f) + '</button>' : '') +
      (segs.length ? ' <button class="q-ck-tool q-ck-loop' + (ck.loop ? ' q-on' : '') + '" data-act="ck-loop" aria-pressed="' + ck.loop + '" title="' + t('点 ▶ 听一句时反复播放，适合跟读', 'Repeat a line played with ▶, for shadowing') + '">🔁 ' + t('单句循环', 'Repeat line') + '</button>' : '') +
      '</p><ol>' + ckParts(q).map(function (p) {
      return row(p.who, p.ja, p.tr, ckSegBtn(q, p.k, p.i), p.who ? '' : 'q-ck-nar', segs.filter(function (x) { return x.k === p.k && x.i === p.i; })[0], q.cksp && q.cksp[p.k + p.i]);
    }).join('') + '</ol>' + ckWords(q) + '</div>' + (fold ? '</details>' : '');
  }
  // Plain text of the transcript for the AI context.
  function ckPlain(q) {
    return ckParts(q).map(function (p) { return (p.who ? p.who + '：' : '') + plainJa(p.ja) + (p.tr ? '（' + p.tr + '）' : ''); }).join('\n');
  }
  // The transcript's parts { k, i, who, ja, tr }: scene, question(s), lines,
  // spoken options, ordered like the recording (a question asked after the talk
  // comes after it; the repeated question and the numbers are left out).
  function ckParts(q) {
    var tr = ckTr(q), c = q.ck, out = [], add = function (k, i, who, ja, sub) { out.push({ k: k, i: i, who: who, ja: ja, tr: sub }); };
    if (c.scene) add('scene', 0, '', c.scene, tr.scene);
    if (c.questions) c.questions.forEach(function (x, i) { add('q', i, '', x, (tr.questions || [])[i]); });
    else if (c.question) add('q', 0, '', c.question, tr.question);
    c.lines.forEach(function (l, i) { add('line', i, ckWho(l[0]), l[1], (tr.lines || [])[i]); });
    if (q.spoken) q.options.forEach(function (o, i) { add('opt', i, String(i + 1), o, (tr.options || [])[i]); });
    var segs = (q.au && q.au.segs) || [], at = function (p) { for (var k = 0; k < segs.length; k++) if (segs[k].k === p.k && segs[k].i === p.i) return k; return 1e9; };
    return out.map(function (p, n) { return { p: p, n: n }; }).sort(function (a, b) { return at(a.p) - at(b.p) || a.n - b.n; }).map(function (x) { return x.p; });
  }
  // A mock test's listening item in the review: replayable, then as in practice.
  // `again`: another question on a recording already shown above (no player or transcript).
  function ckShown(q, a, again) {
    var mark = function (i) { return i === q.answer ? ' q-ok' : i === a.c ? ' q-bad' : ''; };
    var h = (again ? '' : ckPlayer(q)) + (q.passage ? ckSubNo(q) : '') + (q.pic && q.pic.scene ? ckScene(q) : '');
    if (q.pic && q.pic.opts) h += '<ol class="q-ck-pics">' + q.pic.opts.map(function (f, i) { return '<li><div class="q-opt q-ck-pic' + mark(i) + '"><span class="q-num">' + (i + 1) + '</span><img src="' + ckImg(f) + '" alt="' + esc(plainJa(q.options[i])) + '" width="304" height="343" loading="lazy"></div></li>'; }).join('') + '</ol>';
    else h += '<ol class="q-opts' + (q.spoken ? ' q-ck-nums q-ck-shown' : '') + '" lang="ja">' + q.options.map(function (o, i) { return '<li><div class="q-opt' + mark(i) + '"><span class="q-num">' + (i + 1) + '</span>' + (q.spoken ? ckOptText(q, i) : o) + '</div></li>'; }).join('') + '</ol>';
    return h;
  }
  function ckReview(q, a, again, why) {
    var ok = a.c === q.answer, h = ckShown(q, a, again);
    h += '<p class="q-verdict ' + (ok ? 'q-v-ok' : 'q-v-bad') + '">' + (a.c == null ? t('没答', 'Not answered') : ok ? (a.g ? t('✓ 猜对了', '✓ Guessed right') : '✓ ' + t('正确', 'Correct')) : '✗ ' + t('你选了 ', 'You chose ') + (a.c + 1)) + '</p>' + (why || '');
    return h + '<div class="q-explain">' + whySecs(q, a.c == null ? null : a.c, ok, '').h + (again ? '' : '<div class="q-sec q-sec-script">' + ckScript(q, !ok) + '</div>') + '</div>';
  }

  // The mock test's listening sitting, like the real one: one tap starts it,
  // then every item plays once, in order, with no replay or seeking, and a
  // silent pause to answer after it (sec.pause[type] seconds, with a
  // countdown). The current item's options are on screen; the answer sheet
  // keeps every item heard so far answerable until the sitting ends.
  // c.ckAt (saved) is the item playing, so a reload can go on from there.
  // A recording with several questions (統合理解) is one item: its questions are
  // on screen together, it plays once, and the pause is the type's for each.
  var CK = null;   // { ids, i, n (questions in item i), on, wait (deadline ms), left (ms, while paused), timer }
  // The ids heard in the recording that starts at CK.ids[i].
  function ckGroup(i) {
    var p = Q[CK.ids[i]].passage, out = [CK.ids[i]];
    for (var j = i + 1; p && j < CK.ids.length && Q[CK.ids[j]].passage === p; j++) out.push(CK.ids[j]);
    return out;
  }
  // The 番 of a listening question within its もんだい: recordings, not questions, are counted.
  function ckNo(p, id) {
    var n = 0, last = null;
    for (var k = 0; k <= p.ids.indexOf(id); k++) { var r = Q[p.ids[k]].passage || p.ids[k]; if (r !== last) { n++; last = r; } }
    return n;
  }
  function ckSitting() {
    view(false);
    var c = cur2(), sec = curSec(), ids = secIds(sec);
    cur = null; curs = null;
    CK = { ids: ids, i: Math.min(c.ckAt || 0, ids.length - 1), n: 1, on: false, wait: null, left: null, timer: null };
    app.innerHTML = '<div class="q-mockbar"><span class="q-clock">' + fmt(remaining()) + '</span><span>' + esc(sec.ja) + '</span><span class="q-muted q-answered"></span>' +
      '<button class="q-btn" data-act="m-sheet">' + t('答题卡', 'Answer sheet') + '</button><button class="q-btn" data-act="m-pause">' + t('暂停', 'Pause') + '</button></div>' +
      '<div class="q-mgrid"><div class="q-sheet q-ck-sheet" hidden></div><div class="q-card q-ck-now"><h2>' + esc(sec.ja) + ' <small class="q-muted">' + esc(bi(sec)) + '</small></h2><ul class="q-rules">' +
      '<li>' + t('一共 ' + ids.length + ' 题，按顺序播放，每题只放一次，不能回放。', ids.length + ' items, played in order, each once, no replay.') + '</li>' +
      '<li>' + t('每题播完后有几秒作答时间，倒计时结束自动播下一题。', 'After each one there are a few seconds to answer; then the next one starts by itself.') + '</li>' +
      '<li>' + t('听过的题可以在答题卡上改答案，直到听力结束。', 'Until the end you can change any answer so far on the answer sheet.') + '</li>' +
      '<li>' + t('请打开声音，最好戴耳机。', 'Turn the sound on; headphones help.') + '</li></ul>' +
      '<div class="q-actions q-start"><button class="q-btn q-btn-primary q-btn-big" data-act="ck-start">▶ ' + (CK.i ? t('从第 ' + (CK.i + 1) + ' 题接着听', 'Go on from item ' + (CK.i + 1)) : t('开始听力', 'Start listening')) + '</button></div></div></div>';
    ckSheet();
    if (!M.timer) M.timer = setInterval(tick, 1000);
    toTop();
  }
  // Plays item i (called from a tap the first time, then from the countdown).
  function ckItem(i) {
    var c = cur2(), sec = curSec();
    if (i >= CK.ids.length) { c.ckAt = CK.ids.length; save(); return endSection(true); }
    var group = ckGroup(i);
    CK.i = c.ckAt = i; CK.n = group.length; CK.on = true; save();
    var id = CK.ids[i], q = Q[id], prob = problemOf(sec, id);
    var guess = function (a) { return '<div class="q-actions"><label class="q-guess"><input type="checkbox" data-act="m-guess"' + (a.g ? ' checked' : '') + '> ' + t('猜的', 'Guessing') + '</label></div>'; };
    app.querySelector('.q-ck-now').innerHTML = '<p class="q-prob"><b>' + t('问题 ', 'もんだい') + prob.no + '</b> ' + esc(D.types[prob.type].ja) + ' <small class="q-muted">' + esc(bi(D.types[prob.type])) + '</small><span class="q-qno">' + ckNo(prob, id) + '番 · ' + (i + group.length) + '/' + CK.ids.length + '</span></p>' +
      ckPlayer(q, true) + '<p class="q-ck-wait q-muted">' + ICO_EAR + t('正在播放…', 'Playing…') + '</p>' +
      group.map(function (x) { var a = c.answers[x] || {}; return group.length > 1 ? '<div class="q-sub" data-q="' + x + '">' + ckQuestion(Q[x], true, a.c) + guess(a) + '</div>' : ckQuestion(Q[x], true, a.c) + guess(a); }).join('');
    // Each question its own state (cur is the one a tap is in, as for a passage).
    curs = group.length > 1 ? {} : null;
    group.forEach(function (x) {
      var st = { q: Q[x], start: Date.now(), picked: [], guess: !!(c.answers[x] || {}).g, done: false, mock: true, root: curs ? app.querySelector('.q-ck-now .q-sub[data-q="' + x + '"]') : null };
      if (curs) curs[x] = st; else cur = st;
    });
    if (curs) cur = curs[id];
    ckSheet();
    var el = ckEl();
    ck.mode = 'all'; ck.end = null;
    el.src = ckSrc(q.au.f);
    ckSetRate(el, 1);
    ck.onEnd = function () { ckWait(group.length * ((sec.pause || {})[q.type] || 10) * 1000); };
    el.play().catch(ckFail);
  }
  function ckWait(ms) {
    CK.wait = Date.now() + ms;
    ckCount();
    CK.timer = setInterval(ckCount, 250);
  }
  function ckCount() {
    var c = cur2();
    if (!CK || !c || c.pauseAt) return;
    var left = CK.wait - Date.now(), el = app.querySelector('.q-ck-wait');
    // The countdown, with a way on for a reader who has answered (the real test has none).
    if (el && left > 0) {
      if (!el.querySelector('.q-ck-left')) el.innerHTML = '✎ ' + t('作答时间 ', 'Time to answer: ') + '<span class="q-ck-left"></span>' + t(' 秒', ' s') +
        ' <button class="q-btn" data-act="ck-skip">' + (CK.i + CK.n < CK.ids.length ? t('下一题', 'Next') + ' →' : t('结束听力', 'Finish listening') + ' →') + '</button>';
      el.querySelector('.q-ck-left').textContent = Math.ceil(left / 1000);
    }
    if (left > 0) return;
    clearInterval(CK.timer); CK.timer = null; CK.wait = null;
    ckItem(CK.i + CK.n);
  }
  // The audio wouldn't play (no tap yet after a reload, or a network error): a tap retries.
  function ckFail() {
    var el = app.querySelector('.q-ck-wait');
    if (el) el.innerHTML = '<button class="q-btn q-btn-primary" data-act="ck-start">▶ ' + t('点这里播放', 'Tap to play') + '</button> <span class="q-muted">' + t('录音没能播放', 'The recording didn’t start') + '</span>';
  }
  function ckHold() { if (!CK || !CK.on) return; if (ck.el) ck.el.pause(); if (CK.wait) CK.left = CK.wait - Date.now(); }
  function ckGo() {
    if (!CK || !CK.on) return;
    if (CK.wait) CK.wait = Date.now() + CK.left;
    else if (ck.el && !ck.el.ended) ck.el.play().catch(ckFail);
  }
  // The answer sheet: every item, numbers to mark; items not played yet are locked.
  function ckSheet() {
    var c = cur2(), sec = curSec(), sh = app.querySelector('.q-ck-sheet');
    if (!sh || !CK) return;
    sh.innerHTML = sec.problems.map(function (p) {
      return '<div class="q-sheet-row"><span>' + t('问题', 'もんだい') + p.no + '</span>' + p.ids.map(function (x) {
        var at = CK.ids.indexOf(x), open = at < CK.i + CK.n && CK.on, now = at >= CK.i && open, aa = c.answers[x];
        return '<span class="q-ck-mark"><small>' + ckNo(p, x) + (Q[x].passage ? '-' + (Q[x].part + 1) : '') + '</small>' + Q[x].options.map(function (o, i) {
          return '<button class="q-cell' + (aa && aa.c === i ? ' q-cell-done' : '') + (now ? ' q-cell-on' : '') + '" data-act="ck-mark" data-k="' + x + '" data-i="' + i + '"' + (open ? '' : ' disabled') + '>' + (i + 1) + '</button>';
        }).join('') + '</span>';
      }).join('') + '</div>';
    }).join('') + '<button class="q-btn" data-act="m-end">' + t('交卷', 'Submit') + '</button>';
    var n = CK.ids.filter(function (x) { return c.answers[x] && c.answers[x].c != null; }).length, el = app.querySelector('.q-answered');
    if (el) el.textContent = n + '/' + CK.ids.length;
  }
  function ckMark(id, i) {
    var c = cur2(), a = c.answers[id] || (c.answers[id] = {});
    a.c = a.c === i ? null : i;   // tapping the marked number again clears it
    save();
    ckSheet();
    var blk = curs ? curs[id] && curs[id].root : cur && cur.q.id === id && app.querySelector('.q-ck-now');
    if (blk) blk.querySelectorAll('.q-opt').forEach(function (b, k) { b.classList.toggle('q-picked', k === a.c); });
  }
