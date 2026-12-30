/* /n3-words/ — a level's words as something to study, not a table to look things up in
 * (lib/word-list.js; build.js writes every word into the HTML in study order: the words real
 * tests asked first, in groups of 20 — <details class="wl-u"> with <ol class="wl-ws"><li data-i>).
 *
 * On top: today's card — words due for review + today's new words (prefs.wn a day, synced) →
 * one button. A session: ① review what is due, ② the new words in groups (since 2026-12-27: of 97 people who
 * began a first round 60 never reached a question, 20 cards came before it): the cards of one group — reading, meaning,
 * a definition in easy Japanese, an example; 已经会了 on the card passes it by —, then at once the recall of that group,
 * each word right twice, a missed one once more; between groups a stop with 已背 5 / 20, ③ summary.
 * Words in a group: groupSize() = the experiment `wgroup` (5 / 10 / 20, window.jpQuizHooks.wordGroup), else 10; ?wg=5 to look at one.
 *
 * Progress is the reader's word list: jp_quiz_v1.words[word] (synced; schedule of words.js —
 * k = reviews remembered in a row, due; 1 / 3 / 7 / 14 / 30 days, then ok = learned). A word
 * started here is kept small: { t, lv, k, due, s: 1 } — no reading or meaning (a level has
 * thousands of words and the synced progress has a size limit); pages that show such a word get
 * them from /quiz/{lv}-wl.{lang}.json. /words/ lists only the words saved by hand (no s).
 * Details (definition, example) come in chunks of data-ch words: /quiz/wx/{lv}-{c}.{lang}.json.
 * How many new words were started today: localStorage jp_wl_day { d, n3: 12 } (this browser).
 * Audio (tools/word-audio.py): a clip of the word and one of its example, where the chunk has
 * their ids (4th and 5th item) — played from data-audio + id + '.mp3'; the word is read by itself
 * when its card shows the reading (switch 自动朗读, localStorage jp_wl_auto = '0' for off).
 * GA wl_audio {k: w|x, auto} / wl_auto {on}.
 * 打乱顺序 (a reader, 2026-12-25): one switch for two places, localStorage jp_wl_mix = '1' for on, GA wl_mix {on, via: list|learn} —
 * the rows of an opened group, mixed anew each time it is opened, and the new words of a round not shown yet. Which words the
 * day brings stays as it was: the ones real tests ask most come first.
 * Review and recall are four-option questions (pick the meaning); only a right answer counts
 * as remembered (owner, 2026-12-18: the answer decides, no self-judging). The wrong meanings
 * come from the same level and part of speech, never one that shares a sense with the answer.
 * On Chinese pages a word with kanji is asked by its reading (and its sound): the characters
 * would give the meaning away. After the answer the card shows the word in full; 不认识 counts
 * as missed. GA word_grade {g, via, step, ok, q: k|w}.
 * #today (aileen, Phase 5.3.2, 2026-12-24) = 背单词 of the home page's 今日学习: the same session, begun at once.
 * First what is due of this level — begun here, or saved by hand and known to be of it (T.wordLv; Phase 5.3.3) —:
 * T.take('w') in today.js, at most 30 at a time, then today's new words, then the recall, with the words shown earlier today
 * and not asked yet. A word that isn't on this level's list has no example here: { i: -1, w, r, m }. Leaving it leads back to where
 * it was opened from; a reload, or opening it again, goes on with what is left. The page's own start counts the same words.
 * GA wl_view {n, l, k} / wl_start {how: today | home | …, rev, fresh, g: words in a group} / wl_known {n} / wl_sift {n, of} / wl_group {i, g, done, of} /
 * wl_finish {rev, fresh, min, g} /
 * wl_stop {step} / result_share {k: words, how, n} (the picture of a finished round: jpTime.result) / wl_unit {u} / wl_word / wl_search; word_grade via = level. */
(function () {
  var box = document.getElementById('wl');
  if (!box) return;
  var EN = box.getAttribute('data-en') === '1', lv = box.getAttribute('data-lv'), LV = lv.toUpperCase(), K = jpRecord.KEY;
  var CH = +box.getAttribute('data-ch') || 200, BASE = box.getAttribute('data-base') || '/', DAY = 864e5, WIV = [1, 3, 7, 14, 30];
  var T = window.jpToday, TD = null;   // TD = the home page's task: { u, tx, live }
  function t(z, e) { return EN ? e : z; }
  // The page's two views (build.js WORD_VIEW_JS): 背单词, and 单词表 with ?tab=list. A session goes on behind the list.
  var VW = window.jpWordView || { list: function () { return false; }, go: function () {} };
  // ---- audio ----
  var AU = box.getAttribute('data-audio') || '', player = null, SPK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var SHR = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/></svg>';
  function autoOn() { try { return localStorage.getItem('jp_wl_auto') !== '0'; } catch (e) { return true; } }
  var MIX = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.97a4 4 0 0 0 3.3-1.7l5.46-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.97a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.04a4 4 0 0 1-3.3-1.8l-.36-.45"/></svg>';
  function mixOn() { try { return localStorage.getItem('jp_wl_mix') === '1'; } catch (e) { return false; } }
  function play(id, kind, auto) {
    if (!AU || !id) return;
    try {
      if (player) player.pause();
      player = new Audio(AU + id + '.mp3');
      var p = player.play(); if (p && p.catch) p.catch(function () {});
      if (!auto) ev('wl_audio', { k: kind, auto: 0 });
    } catch (e) {}
  }
  function auBtn(id, kind, label) { return AU && id ? ' <button type="button" class="wl-au" data-act="au" data-a="' + id + '" data-k="' + kind + '" aria-label="' + label + '" title="' + label + '">' + SPK + '</button>' : ''; }
  function wordAu(x) { var d = dx(x); return auBtn(d && d[3], 'w', t('读这个词', 'Hear the word')); }
  function autoPlay(x) { var d = dx(x); if (d && d[3] && autoOn()) play(d[3], 'w', true); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ev(n, p) { try { if (window.gaEvent) { p = p || {}; p.level = LV; window.gaEvent(n, p); } } catch (x) {} }
  function ld() { return T.tag(jpRecord.read()); }
  function sv(s) { jpRecord.save(s); try { dispatchEvent(new Event('jp-words')); } catch (x) {} }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayN(add) {
    var o = {}; try { o = JSON.parse(localStorage.getItem('jp_wl_day')) || {}; } catch (e) {}
    if (o.d !== today()) o = { d: today() };
    if (add) { o[lv] = (o[lv] || 0) + add; try { localStorage.setItem('jp_wl_day', JSON.stringify(o)); } catch (e) {} }
    return o[lv] || 0;
  }

  var top = document.getElementById('wl-top'), run = document.getElementById('wl-run'), listBox = document.getElementById('wl-list');
  var qIn = document.getElementById('wl-q'), res = document.getElementById('wl-res'), fBox = document.getElementById('wl-fs');
  var WD = [];
  // class vw = the page explains this word itself: our browser extension puts no card over it (its OWN list). A question not
  // answered yet carries it as a whole, or pointing at the word would show the answer.
  function fold(t) { return window.jpTrad ? jpTrad.fold(t) : t; }   // 繁體 typed or shown finds 简体
  [].forEach.call(listBox.querySelectorAll('.wl-ws li'), function (li) {
    var b = li.querySelector('b'), r = li.querySelector('i'), m = li.querySelector('span'), i = +li.getAttribute('data-i');
    b.classList.add('vw'); if (r) r.classList.add('vw');
    WD[i] = { i: i, w: b.textContent, r: r ? r.textContent : b.textContent, m: m ? m.textContent : '', n: +li.getAttribute('data-n') || 0,
      text: fold(b.textContent + ' ' + (r ? r.textContent : '') + ' ' + (li.getAttribute('data-a') || '') + ' ' + (m ? m.textContent : '')).toLowerCase() };
  });
  var units = [].slice.call(listBox.querySelectorAll('.wl-u'));
  var W = {}, R = null, DX = {};
  function live(w) { var e = W[w]; return jpWords.begun(e) ? e : null; }   // studied; a word only saved is still a new one
  function st(x) { var e = live(x.w); return e ? (e.ok ? 2 : 1) : 0; }
  function setWord(w, ch) {
    var s = ld(), o = s.words[w], x = {};
    if (o && o.t > 0) x = jpWords.start(o, lv); else { x.lv = lv; x.s = 1; }
    for (var g in ch) x[g] = ch[g];
    x.t = Date.now(); s.words[w] = x; sv(s); W = s.words;
  }
  // The study plan (T.goal()): new words a day; planLeft() = still planned for today here, none while new ones are paused.
  function pace() { return T.goal(ld()).w; }
  function planLeft() { var g = T.goal(ld()); return g.wp ? 0 : Math.max(0, g.w - dayN()); }
  function goalDays() {      // days to the reader's exam (prefs.goal { lv, ex: '2027-07' }), when it is this level's
    var x = T.exam(ld()); return x.st === 'ahead' && x.lv === LV ? x.days : 0;
  }
  function dateIn(days) { var d = new Date(); d.setDate(d.getDate() + days); return EN ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; }
  var ruby = jpWords.ruby;
  function uniq(xs) { var seen = {}; return xs.filter(function (x) { if (seen[x.w]) return false; seen[x.w] = 1; return true; }); }
  // Due of this level, and shown today but not asked yet: the numbers of the home page.
  function dueNow() { var D = T.due(ld(), LV); return { rev: D.w.map(byWord), pend: D.pw.map(byWord) }; }
  function go(how, n) { var D = dueNow(); start(how, D.rev.slice(0, 80), freshList(n == null ? planLeft() : n), D.pend); }
  // The new ones, those the reader saved first: saving changes which come next, not how many.
  function freshList(n) { var a = [], z = []; uniq(WD.filter(function (x) { return st(x) === 0; })).forEach(function (x) { (jpWords.fresh(W[x.w]) ? a : z).push(x); }); return a.concat(z).slice(0, n); }

  // ---- the list: states on rows, progress on the group tiles ----
  function paint() {
    W = ld().words;
    [].forEach.call(box.querySelectorAll('.wl-ws li'), function (li) { var x = WD[+li.getAttribute('data-i')], s = x ? st(x) : 0; li.classList.toggle('s1', s === 1); li.classList.toggle('s2', s === 2); });
    units.forEach(function (u) {
      var xs = [].map.call(u.querySelectorAll('li'), function (li) { return WD[+li.getAttribute('data-i')]; }), a = 0, b = 0;
      xs.forEach(function (x) { var s = st(x); if (s === 2) a++; else if (s === 1) b++; });
      u.style.setProperty('--p', Math.round(a / xs.length * 100) + '%'); u.style.setProperty('--q', Math.round((a + b) / xs.length * 100) + '%');
      u.classList.toggle('wl-done', a === xs.length); u.classList.toggle('wl-on', a + b > 0 && a < xs.length);
      var ua = u.querySelector('.wl-ua'), left = xs.length - a - b;
      if (ua) ua.innerHTML = left ? '<button type="button" class="wl-btn" data-act="unit" data-u="' + u.getAttribute('data-u') + '">' + t('学这一组' + (left < xs.length ? '剩下的 ' + left + ' 个' : ''), 'Study ' + (left < xs.length ? 'the ' + left + ' left in ' : '') + 'this group') + '</button>' : '<span class="wl-mut">' + t(a === xs.length ? '这一组都掌握了。' : '这一组都学过了，到日子会回来复习。', a === xs.length ? 'You know this whole group.' : 'All started. They come back for review when due.') + '</span>';
    });
  }
  function home() {
    var c = counts();
    chips();
    var all = c[0] + c[1] + c[2], D = dueNow(), due = D.rev.length, pn = D.pend.length, wn = pace(), off = T.goal(ld()).wp, fresh = Math.min(planLeft(), c[0]);
    var mins = Math.max(1, Math.round((due * 8 + fresh * 45 + pn * 16) / 60)), gd = goalDays();
    var h = '<div class="wl-card">';
    if (c[1] + c[2] === 0) h += '<p class="wl-intro">' + t('每天学习新词，适时巩固旧词。系统会根据你的记忆表现，为你安排个性化的复习计划。', 'Learn new words each day and refresh the old ones at the right time. Your review plan adapts to how well you remember each word.') + '</p>';
    else h += '<div class="wl-prog" role="img" aria-label="' + t('进度', 'Progress') + '"><i style="width:' + (c[2] / all * 100).toFixed(1) + '%"></i><i style="width:' + (c[1] / all * 100).toFixed(1) + '%"></i></div>' +
      '<p class="wl-ps">' + [[2, t('已掌握', 'learned')], [1, t('在学', 'learning')], [0, t('没学', 'not started')]].map(function (z) { return '<button type="button" data-act="see" data-s="' + z[0] + '"' + (c[z[0]] ? '' : ' disabled') + ' title="' + t('看这些词', 'See these words') + '"><b>' + c[z[0]] + '</b> ' + z[1] + (c[z[0]] ? '<i aria-hidden="true">›</i>' : '') + '</button>'; }).join('') + '</p>';
    if (due + fresh + pn > 0) {
      h += '<p class="wl-td">' + t('今天', 'Today') + t('：', ': ') + [due ? t('复习 <b>' + due + '</b> 个', '<b>' + due + '</b> to review') : '', fresh ? t('新词 <b>' + fresh + '</b> 个', '<b>' + fresh + '</b> new') : '', pn ? t('刚学的 <b>' + pn + '</b> 个还没测', '<b>' + pn + '</b> just met, to be recalled') : ''].filter(Boolean).join(' · ') + '</p>' +
        '<p><button type="button" class="wl-btn wl-main wl-big" data-act="go">' + t('开始 · 约 ' + mins + ' 分钟', 'Start · about ' + mins + ' min') + '</button></p>';
    } else if (c[0]) {
      var tm = Object.keys(W).filter(function (k) { var e = live(k); return e && !e.ok && T.wordLv(e) === LV && (e.due || 0) <= Date.now() + DAY; }).length;
      h += '<p class="wl-td">' + t((off ? '今天没有要复习的词了。' : '今天的学完了。') + (tm ? '明天有 ' + tm + ' 个要复习。' : ''), (off ? 'Nothing left to review today.' : 'Done for today.') + (tm ? ' ' + tm + ' to review tomorrow.' : '')) + '</p>' +
        '<p><button type="button" class="wl-btn" data-act="more">' + t('再学 ' + Math.min(wn, c[0]) + ' 个新词', 'Learn ' + Math.min(wn, c[0]) + ' more') + '</button></p>';
    } else h += '<p class="wl-td">' + t(c[1] ? '这一级的词都学过了，今天没有到期的。' : '这一级的词都掌握了。', c[1] ? 'Every word of this level is started; nothing is due today.' : 'You know every word of this level.') + '</p>';
    if (c[0]) {
      var f = T.forecast(c[0], wn, dayN(), off, !T.away('words')), need = gd > 1 ? T.least(c[0], dayN(), gd - 1, 100) : 0;
      h += '<p class="wl-pace"><span>' + t('每天新词', 'New words a day') + '</span><button type="button" id="wl-wn" data-act="plan" aria-label="' + t('每天新词：', 'New words a day: ') + (off ? t('仅复习', 'review only') : wn) + t('，修改学习计划', '. Change the study plan') + '">' + (off ? t('仅复习', 'Review only') : wn + t(' 个', '')) + '<i aria-hidden="true">›</i></button>' +
        '<span>' + (off ? t('已暂停新学', 'new words are paused') : f.st === 'about' ? t('约需 ' + f.days + ' 个学习日', 'about ' + f.days + ' study days') : t('照这样 ' + dateIn(f.off) + ' 学完', 'Done by ' + dateIn(f.off)) + (gd > 1 ? (f.off < gd ? t('，赶得上考试', ', in time for your exam') : need ? t('；考前学完要每天 ' + need + ' 个', '; to finish before your exam: ' + need + ' a day') : '') : '')) + '</span></p>';
    }
    top.innerHTML = h + '</div>';
    return { n: all, l: c[1], k: c[2] };
  }

  // ---- details of a word (definition in Japanese, example): loaded by chunk ----
  function chunks(xs, done) {
    var need = {}; xs.forEach(function (x) { if (x.i < 0) return; var c = Math.floor(x.i / CH); if (!DX[c]) need[c] = 1; });
    var ks = Object.keys(need); if (!ks.length) return done();
    var left = ks.length, fin = function () { if (!--left) done(); };
    ks.forEach(function (c) { fetch(BASE + 'quiz/wx/' + lv + '-' + c + '.' + (EN ? 'en' : 'zh') + '.json').then(function (r) { return r.json(); }).then(function (d) { DX[c] = d; }).catch(function () {}).then(fin); });
  }
  function dx(x) { if (x.i < 0) return null; var c = DX[Math.floor(x.i / CH)]; return (c && c[x.i % CH]) || null; }
  function more(x) {      // under the meaning: the definition in Japanese, the example, how often it was asked
    var d = dx(x) || [];
    return (d[0] ? '<p class="wl-cj" lang="ja">' + d[0] + '</p>' : '') +
      (d[1] ? '<p class="wl-ce"><span lang="ja">' + d[1] + auBtn(d[4], 'x', t('读例句', 'Hear the example')) + '</span><span class="wl-ct">' + esc(d[2] || '') + '</span></p>' : '') + (x.n ? '<p class="wl-cn">' + t('真题考过 ' + x.n + ' 次', 'Asked ' + x.n + '× on real tests') + '</p>' : '');
  }
  function back(x) { var o = (live(x.w) || {}).o; return '<p class="wl-cm">' + esc(x.m) + '</p>' + (o ? '<p class="wl-cn">' + t('词源：', 'Origin: ') + esc(o) + '</p>' : '') + more(x); }

  // ---- four options ----
  function gloss(m) { return String(m || '').replace(/^\s*[（(][^）)]*[）)]\s*/, ''); }
  function pos(m) { var a = /^\s*[（(]([^）)]*)[）)]/.exec(m || ''); return a ? a[1] : ''; }
  function senses(m) { return gloss(m).toLowerCase().split(/[；;，,、\/]/).map(function (x) { return x.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/^to\s+/, '').replace(/的$/, '').trim(); }).filter(Boolean); }
  function mix(xs) { for (var i = xs.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), y = xs[i]; xs[i] = xs[j]; xs[j] = y; } return xs; }
  // the rows of a group: mixed, or back in study order
  function orderUnit(u) {
    var ol = u.querySelector('.wl-ws'), xs = [].slice.call(ol.children).sort(function (a, b) { return a.getAttribute('data-i') - b.getAttribute('data-i'); });
    (mixOn() ? mix(xs) : xs).forEach(function (li) { ol.appendChild(li); });
  }
  // this round's new words that were not shown yet (from place n on)
  function orderFresh(n) { var z = R.fresh.splice(n); z.sort(function (a, b) { return R.plain.indexOf(a) - R.plain.indexOf(b); }); R.fresh = R.fresh.concat(mixOn() ? mix(z) : z); }
  function setMix(via) {
    var on = !mixOn(); try { localStorage.setItem('jp_wl_mix', on ? '1' : '0'); } catch (e) {}
    ev('wl_mix', { on: on ? 1 : 0, via: via });
    if (R && R.plain) orderFresh(R.step === 'learn' ? R.fi + 1 : R.fi);   // the card on the screen stays
    units.forEach(function (u) { if (u.open || !on) orderUnit(u); });
    [].forEach.call(box.querySelectorAll('[data-act="mix"]'), function (b) { b.setAttribute('aria-pressed', on); });
  }
  function hasKanji(w) { return /[\u3400-\u9fff\u3005]/.test(w); }
  // asked by its reading ('k') or as written ('w')
  function qKind(x) { return !EN && hasKanji(x.w) && x.r && x.r !== x.w ? 'k' : 'w'; }
  function options(x) {
    var mine = senses(x.m), p = pos(x.m), same = [], other = [], near = {};
    (R.learn || []).concat(R.rev || []).forEach(function (y) { near[y.w] = 1; });
    var clash = function (a) { return mine.some(function (b) { return a === b || (a.length > 1 && b.length > 1 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)); }); };
    uniq(WD.filter(Boolean)).forEach(function (y) {
      if (y.w === x.w || y.r === x.r || !gloss(y.m) || senses(y.m).some(clash)) return;
      (pos(y.m) === p ? same : other).push(y);
    });
    mix(same); mix(other);
    // up to two of this round's other words first: telling them apart is the point
    var fromRound = same.filter(function (y) { return near[y.w]; }).slice(0, 2), picks = [], seen = {};
    seen[gloss(x.m)] = 1;
    fromRound.concat(same, other).forEach(function (y) { var g = gloss(y.m); if (picks.length < 3 && !seen[g]) { seen[g] = 1; picks.push({ m: g, y: y }); } });
    picks.push({ m: gloss(x.m), ok: 1 });
    return mix(picks);
  }
  function choiceCard(x, s) {
    var list = s === 'rev' ? R.rev : R.q, kq = qKind(x), key = s + ':' + R.i, k = (live(x.w) || {}).k || 0;
    if (!gloss(x.m)) return bareCard(x, list.length);
    if (R.ck !== key) { R.ck = key; R.opts = options(x); R.ans = null; }
    var h = head(R.i + 1, list.length) + '<div class="wl-c wl-cq">';
    if (!R.ans) {
      h += '<p class="wl-cw" lang="ja">' + esc(kq === 'k' ? x.r : x.w) + (kq === 'k' || !hasKanji(x.w) ? wordAu(x) : '') + '</p>' +
        '<p class="wl-mut">' + (kq === 'k' ? t('听读音，选出它的意思', 'Pick the meaning') : t('选出它的意思', 'Pick the meaning')) + '</p><ol class="wl-opts">' +
        R.opts.map(function (o, i) { return '<li><button type="button" data-act="pick" data-o="' + i + '"><kbd>' + 'ABCD'.charAt(i) + '</kbd><span>' + esc(o.m) + '</span></button></li>'; }).join('') +
        '</ol><p class="wl-qx"><button type="button" class="wl-link" data-act="pick" data-o="-1">' + t('不认识，看答案', 'I don’t know: show it') + '</button></p>';
    } else {
      var ok = R.ans.ok, po = R.ans.o >= 0 ? R.opts[R.ans.o] : {}, mine = po.m || '';
      h += '<p class="wl-cw" lang="ja">' + ruby(x.w, x.r) + wordAu(x) + '</p>' +
        '<p class="wl-v ' + (ok ? 'wl-vok' : 'wl-vno') + '">' + (ok ? '✓ ' + t('答对了', 'Correct') : mine ? '✗ ' + t('你选的是：', 'You picked: ') + esc(mine) : t('记一下这个词', 'Take a look at this one')) + '</p>' +
        // the word that meaning belongs to, with its reading and sound (a reader, 2026-12-31)
        (!ok && po.y ? '<p class="wl-vy">' + t('这是', 'That is ') + ' <span lang="ja">' + ruby(po.y.w, po.y.r) + '</span> ' + wordAu(po.y) + t(' 的意思', '') + '</p>' : '') + back(x) +
        '<div class="wl-ca"><button type="button" class="wl-btn wl-main wl-big" data-act="grade" data-g="' + (ok ? 1 : 0) + '">' + t('下一个', 'Next') + '<small>' +
        (s === 'try' ? '' : s === 'rev' ? (ok ? (k >= WIV.length ? t('掌握', 'learned') : t(WIV[k] + ' 天后复习', 'again in ' + WIV[k] + ' d')) : t('明天再来', 'again tomorrow')) : (ok ? passes(x) ? t('明天复习', 'review tomorrow') : t('再答对一次就过', 'once more to pass') : t('等下再来', 'again in a moment'))) +
        '</small></button></div>' + (ok && s === 'rev' ? '<p class="wl-qx"><button type="button" class="wl-link" data-act="grade" data-g="2">' + t('太简单，不再出现', 'Too easy: no more') + '</button></p>' : '');
    }
    return h + '</div>';
  }
  // A word saved without a meaning (from a page that had none): nothing to choose from, so the reader says.
  function bareCard(x, of) {
    return head(R.i + 1, of) + '<div class="wl-c wl-cq"><p class="wl-cw" lang="ja">' + ruby(x.w, x.r) + '</p><p class="wl-mut">' + t('这个词保存时没有释义。还记得它的意思吗？', 'This word was saved without a meaning. Do you remember it?') + '</p><div class="wl-ca">' +
      '<button type="button" class="wl-btn wl-big" data-act="grade" data-g="0">' + t('不记得', 'No') + '</button> <button type="button" class="wl-btn wl-main wl-big" data-act="grade" data-g="1">' + t('记得', 'Yes') + '</button></div></div>';
  }
  function pick(o) {
    if (!R || R.ans || !R.opts) return;
    R.ans = { o: o, ok: o >= 0 && !!R.opts[o].ok }; draw();
  }

  // ---- a friend's words: #try=<how many the friend studied>-<three characters a word> ----
  // Shared pictures carry it (shareRound): up to ten words of the round, asked one by one. Nothing is kept from it.
  var TW = null;
  function trWay(n, xs) { xs = xs.filter(function (x) { return x.i >= 0; }).slice(0, 10); return xs.length < 4 ? '' : 'try=' + n + '-' + xs.map(function (x) { return ('00' + x.i.toString(36)).slice(-3); }).join(''); }
  function readTry() {
    var m = /^#try=(\d{1,3})-((?:[0-9a-z]{3}){4,10})$/.exec(location.hash); if (!m) return false;
    var xs = uniq(m[2].match(/.../g).map(function (x) { return WD[parseInt(x, 36)]; }).filter(Boolean)); if (xs.length < 4) return false;
    TW = { n: +m[1], xs: xs, way: location.hash.slice(1), ok: 0, miss: [] };
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
    R = { how: 'try', step: 'try0', q: mix(xs.slice()), i: 0, rev: [], fresh: [], pend: [], learn: [], again: {}, known: {}, nRev: 0, nNew: 0, nKnown: 0, t0: Date.now() };
    box.classList.add('wl-running'); run.hidden = false; ev('share_try', { k: 'words', how: 'open', n: xs.length });
    chunks(xs, function () { if (R && R.how === 'try') draw(); });
    return true;
  }
  function tryCard(end) {
    var n = R.q.length, b = function (act, tx, main) { return '<button type="button" class="wl-btn' + (main ? ' wl-main' : '') + '" data-act="' + act + '">' + tx + '</button>'; };
    if (!end) return '<div class="wl-c wl-cend"><p class="wl-cw wl-tt">' + t('朋友刚背了 ' + TW.n + ' 个 ' + LV + ' 单词', 'Your friend just studied ' + TW.n + ' ' + LV + ' words') + '</p><p class="wl-sum">' + t('其中 ' + n + ' 个，你认识几个？', 'Here are ' + n + ' of them. How many do you know?') + '</p><p class="wl-ea">' + b('try', t('开始', 'Start'), 1) + b('stop', t('先看看单词表', 'See the word list')) + '</p></div>';
    var low = TW.ok < n / 2 && lv === 'n5';
    return '<div class="wl-c wl-cend"><p class="wl-cw wl-tt">' + t('认识 ', 'You know ') + TW.ok + ' / ' + n + '</p>' + (TW.miss.length ? '<p class="wl-mut">' + t('没认出来的：', 'Not yet: ') + '<span lang="ja">' + TW.miss.map(function (x) { return esc(x.w); }).join('、') + '</span></p>' : '<p class="wl-mut">' + t('全都认识！', 'Every one of them!') + '</p>') +
      '<p class="wl-ea">' + (TW.miss.length ? b('trylearn', t('学会这 ' + TW.miss.length + ' 个', 'Learn these ' + TW.miss.length), 1) : b('done', t('去背 ' + LV + ' 单词', 'Study ' + LV + ' words'), 1)) +
      (window.jpTime && window.jpTime.result ? '<button type="button" class="wl-btn wl-share" data-act="share">' + SHR + t('分享', 'Share') + '</button>' : '') + (TW.miss.length ? b('done', t('看单词表', 'See the word list')) : '') + '</p>' +
      (low ? '<p class="wl-mut"><a href="' + (EN ? '/' : '/zh/') + 'lesson00/">' + t('还不认识假名？从五十音图开始', 'New to kana? Start with the chart') + ' →</a></p>' : '') + '</div>';
  }

  // ---- a session ----
  function groupSize(n) {
    var m = /[?&]wg=(5|10|20)\b/.exec(location.search), H = window.jpQuizHooks, g = 0;
    if (m) return +m[1];
    if (n > 5 && H && H.wordGroup) try { g = +H.wordGroup() || 0; } catch (e) {}   // up to five words every group is the same
    return g || 10;
  }
  // pend = shown earlier today, not asked yet: they join the recall
  function start(how, rev, fresh, pend) {
    pend = pend || [];
    if (!rev.length && !fresh.length && !pend.length) return;
    var G = groupSize(fresh.length);
    // fi = the new word whose card is up; grp = this group's words; base = begun today before this round (the day's own rounds)
    R = { how: how, rev: rev.slice(), fresh: fresh, pend: pend, left: pend.slice(), learn: [], q: [], grp: [], fi: 0, G: G, gn: 0, done: 0, right: {}, step: 'rev', i: 0, again: {}, nRev: rev.length, nNew: 0, nKnown: 0, kg: 0, t0: Date.now(),
      plain: how === 'unit' ? fresh.slice().sort(function (a, b) { return a.i - b.i; }) : fresh.slice(), base: how === 'today' || how === 'home' ? Math.max(0, dayN() - pend.length) : 0 };
    if (mixOn()) orderFresh(0);
    run.wlNew = R.fresh.map(function (x) { return x.w; });   // for the page checks: this round's new words, in order
    ev('wl_start', { how: how, rev: rev.length, fresh: fresh.length, g: G });
    box.classList.add('wl-running'); run.hidden = false; run.innerHTML = '<p class="wl-mut">…</p>';
    chunks(rev.concat(fresh, pend), function () { if (!R) return; if (R.rev.length) draw(true); else group(); });
  }
  function stop(end) {
    if (R && R.step === 'sift') { sifted(); R.step = 'sift'; }
    if (R) told();
    if (R && !end) ev('wl_stop', { step: R.step });
    if (TD) return leaveTd();
    R = null; box.classList.remove('wl-running'); run.hidden = true; run.innerHTML = ''; paint(); home();
    var y = box.getBoundingClientRect().top; window.scrollTo(0, Math.max(0, scrollY + y - 80));
  }
  // ---- 背单词 of the home page (#today) ----
  function leaveTd() { if (TD.live) history.back(); else location.href = TD.u; }
  var AT = null;   // word → its row in the list
  function byWord(k) {
    var e = W[k] || {}; if (!AT) { AT = {}; WD.forEach(function (x) { if (!AT[x.w]) AT[x.w] = x; }); }
    return Object.prototype.hasOwnProperty.call(AT, k) ? AT[k] : { i: -1, w: k, r: e.r || k, m: e.m || '' };
  }
  // next = false: what is left, without beginning another round of reviews
  function todayRun() {
    var q = T.take('w', true, LV); W = ld().words;
    return { rev: q.w.map(byWord), pend: q.pend.map(byWord), fresh: freshList(planLeft()) };
  }
  function goToday(first) {
    R = null; box.classList.add('wl-running'); run.hidden = false; run.innerHTML = '<p class="wl-mut">…</p>';
    return (first ? T.sync() : Promise.resolve()).then(todayRun).then(function (x) {
      if (x.rev.length + x.pend.length + x.fresh.length) start('home', x.rev, x.fresh, x.pend);
      else { R = { how: 'home', step: 'end', i: 0, ended: 1, rev: [], fresh: [], learn: [], q: [], nRev: 0, nNew: 0, nKnown: 0, t0: Date.now() }; draw(true); }
    });
  }
  // Words saved that no level's plan will bring (not on this level's list): they wait in 生词本.
  function savedLine() {
    var k = Object.keys(W).filter(function (w) { return jpWords.fresh(W[w]) && byWord(w).i < 0; }).length;
    return k ? '<p class="wl-mut"><a href="' + (EN ? '/' : '/zh/') + 'words/">' + t('生词本里还有 ' + k + ' 个没学过的词', k + ' more in your word list, not studied yet') + ' →</a></p>' : '';
  }
  // Its last card: what this round was, what is still due (another round), or that today's words are done.
  function endToday() {
    var L = T.take('w', false, LV), n = L.w.length + L.more, left = freshList(1).length, did = [R.nRev ? t('复习 ' + R.nRev + ' 个', R.nRev + ' reviewed') : '', R.nNew ? t('新学 ' + R.nNew + ' 个', R.nNew + ' new') : '', R.nKnown ? t('本来就会 ' + R.nKnown + ' 个', R.nKnown + ' already known') : ''].filter(Boolean).join(' · ');
    var b = function (act, tx, main) { return '<button type="button" class="wl-btn' + (main ? ' wl-main' : '') + '" data-act="' + act + '">' + tx + '</button>'; };
    return '<div class="wl-c wl-cend"><p class="wl-cw">' + (n ? t('这一轮学完了', 'Round done') : t('今日单词学习已完成', 'Today’s words are done')) + '</p>' + (did ? '<p class="wl-sum">' + did + '</p>' : '') +
      (n ? '<p class="wl-mut">' + t('还有 ' + n + ' 个单词待复习。', n + ' more word' + (n === 1 ? '' : 's') + ' to review.') + '</p>' : R.nNew ? '<p class="wl-mut">' + t('新学的词明天会回来复习。', 'The new words come back tomorrow.') + '</p>' : '') + (n ? '' : savedLine()) +
      '<p class="wl-ea">' + (n ? b('more', t('继续复习', 'Continue the review') + ' →', 1) : '') + b('done', TD.tx, !n) + (!n && left ? b('extra', t('再学 ' + pace() + ' 个', 'Learn ' + pace() + ' more')) : '') +
      (R.nNew + R.nRev && window.jpTime && window.jpTime.result ? '<button type="button" class="wl-btn wl-share" data-act="share">' + SHR + t('分享', 'Share') + '</button>' : '') + '</p></div>';
  }
  function steps() {
    var names = [['rev', t('复习', 'Review')], ['learn', t('学', 'Learn')], ['test', t('测', 'Recall')]], at = R.step === 'end' || R.step === 'rest' ? 9 : ['rev', 'learn', 'test'].indexOf(R.step === 'sift' ? 'learn' : R.step);
    return '<ol class="wl-steps">' + names.map(function (s, i) { return (s[0] === 'rev' && !R.nRev) || (s[0] !== 'rev' && !R.fresh.length && !(s[0] === 'test' && R.pend.length)) ? '' : '<li' + (i === at ? ' class="on"' : i < at ? ' class="done"' : '') + '>' + s[1] + '</li>'; }).join('') + '</ol>';
  }
  function head(n, of) { return '<div class="wl-rh"><button type="button" class="wl-link" data-act="stop">‹ ' + t('先到这里', 'Stop here') + '</button>' + steps() + '<span>' + (AU ? '<button type="button" class="wl-link wl-auto" data-act="auto" aria-pressed="' + autoOn() + '" title="' + t('翻开单词时自动读一遍', 'Read each word aloud when it is shown') + '">' + SPK + t('自动', 'Auto') + '</button> ' : '') + (R.step === 'learn' ? '<button type="button" class="wl-link wl-auto" data-act="mix" data-v="learn" aria-pressed="' + mixOn() + '" aria-label="' + t('打乱顺序', 'Shuffle') + '" title="' + t('打乱后面新词的顺序', 'Shuffle the new words still to come') + '">' + MIX + '<span>' + t('打乱', 'Shuffle') + '</span></button> ' : '') + (of ? n + ' / ' + of : '') + '</span></div>'; }
  function draw(toTop) {
    var h = '', x, s = R.step;
    if (s === 'rev') {
      if (R.i >= R.rev.length) return group();
      x = R.rev[R.i]; var k = (live(x.w) || {}).k || 0;
      h = choiceCard(x, s);
    } else if (s === 'learn') {
      x = R.fresh[R.fi]; var of = Math.min(R.G, R.grp.length + R.fresh.length - R.fi), last = R.grp.length + 1 >= of;
      h = head(R.grp.length + 1, of) + '<div class="wl-c"><p class="wl-cw" lang="ja">' + ruby(x.w, x.r) + wordAu(x) + '</p>' + back(x) +
        '<p><button type="button" class="wl-btn wl-main wl-big" data-act="next">' + (last ? t('看完了，测一测', 'Now recall them') : t('下一个', 'Next')) + '</button></p>' +
        '<p class="wl-qx"><button type="button" class="wl-btn wl-know" data-act="know">' + t('已经会了，跳过', 'I know it: skip') + '</button></p>' +
        (!R.grp.length && R.fresh.length - R.fi > 3 ? '<p class="wl-mut"><button type="button" class="wl-link wl-siftb" data-act="sift">' + t('会的词不少？先挑出来', 'Know many of them? Pick them out first') + '</button></p>' : '') +
        (R.undo ? '<p class="wl-mut wl-undo"><span lang="ja">' + esc(R.undo.w) + '</span> ' + t('已跳过', 'skipped') + ' · <button type="button" class="wl-link" data-act="undo">' + t('撤回', 'Undo') + '</button></p>' : '') + '</div>';
    } else if (s === 'sift') {
      h = head() + '<div class="wl-c wl-cpre"><p class="wl-ph">' + t('接下来的 ' + (R.fresh.length - R.fi) + ' 个新词', 'The next ' + (R.fresh.length - R.fi) + ' new words') + '</p><p class="wl-mut">' + t('已经会的点一下划掉，不用再学。', 'Tap the ones you already know; they are skipped.') + '</p><ul class="wl-pre">' +
        R.fresh.slice(R.fi).map(function (y) { return '<li><button type="button" data-act="mark" data-w="' + esc(y.w) + '" aria-pressed="' + !!R.sk[y.w] + '"><b lang="ja" class="vw">' + esc(y.w) + '</b><i lang="ja">' + (y.r !== y.w ? esc(y.r) : '') + '</i><span>' + esc(y.m) + '</span><em>' + t('会了', 'Know it') + '</em></button></li>'; }).join('') +
        '</ul><p class="wl-sgo"><button type="button" class="wl-btn wl-main wl-big" data-act="sifted">' + siftLabel() + '</button></p></div>';
    } else if (s === 'rest') {
      var al = total(), dn = R.base + R.done, nx = Math.min(R.G, R.left.length || R.fresh.length - R.fi);
      h = head() + '<div class="wl-c wl-cend"><p class="wl-cw wl-tt">' + t('这一组背完了', 'Group done') + '</p><p class="wl-sum">' + t('已背 ', '') + '<b>' + dn + '</b> / ' + al + t('', ' words') + '</p>' +
        '<div class="wl-prog" role="img" aria-label="' + dn + ' / ' + al + '"><i style="width:' + (dn / al * 100).toFixed(1) + '%"></i></div>' +
        '<p class="wl-ea"><button type="button" class="wl-btn wl-main" data-act="go-on">' + t('下一组（' + nx + ' 个）', 'Next group (' + nx + ')') + '</button><button type="button" class="wl-btn" data-act="stop">' + t('先到这里', 'Stop here') + '</button></p></div>';
    } else if (s === 'try0' || s === 'try9') { h = tryCard(s === 'try9');
    } else if (s === 'try') {
      if (R.i >= R.q.length) { R.step = 'try9'; ev('share_try', { k: 'words', how: 'finish', n: R.q.length, right: TW.ok }); return draw(true); }
      x = R.q[R.i]; h = choiceCard(x, s);
    } else if (s === 'test') {
      if (R.i >= R.q.length) return groupDone();
      x = R.q[R.i];
      h = choiceCard(x, s);
    } else {
      var min = R.min = R.min || Math.max(1, Math.round((Date.now() - R.t0) / 6e4)), left = freshList(1).length;
      if (!R.ended) { R.ended = 1; ev('wl_finish', { how: R.how, rev: R.nRev, fresh: R.nNew, known: R.nKnown, min: min, g: R.G || 0 }); }
      h = TD ? endToday() : '<div class="wl-c wl-cend"><p class="wl-cw">' + t('这一轮学完了', 'Round done') + '</p><p class="wl-sum">' +
        [R.nRev ? t('复习 ' + R.nRev + ' 个', R.nRev + ' reviewed') : '', R.nNew ? t('新学 ' + R.nNew + ' 个', R.nNew + ' new') : '', R.nKnown ? t('本来就会 ' + R.nKnown + ' 个', R.nKnown + ' already known') : ''].filter(Boolean).join(' · ') +
        '</p><p class="wl-mut">' + (R.nNew ? t('新学的词明天会回来复习一次，之后隔 3、7、14、30 天。', 'The new words come back tomorrow, then after 3, 7, 14 and 30 days.') : '') + '</p><p class="wl-ea">' +
        (left ? '<button type="button" class="wl-btn" data-act="more">' + t('再学 ' + pace() + ' 个', 'Learn ' + pace() + ' more') + '</button>' : '') + '<button type="button" class="wl-btn wl-main" data-act="done">' + t('好', 'OK') + '</button>' +
        (R.nNew + R.nRev && window.jpTime && window.jpTime.result ? '<button type="button" class="wl-btn wl-share" data-act="share">' + SHR + t('分享', 'Share') + '</button>' : '') + '</p></div>';
    }
    run.innerHTML = h;
    [].forEach.call(run.querySelectorAll('.wl-cw' + (R.ans ? '' : ',.wl-cq')), function (e) { e.classList.add('vw'); });
    // the word is read once when its card first shows the reading
    // (a question asked by its reading, or a kana word, is read with the question)
    var early = x && (qKind(x) === 'k' || !hasKanji(x.w)), sk = s + ':' + (s === 'learn' ? R.fi : R.gn + '.' + R.i) + ':' + (R.ans ? 'a' : 'q');
    if (x && (s === 'learn' || ((s === 'rev' || s === 'test' || s === 'try') && (R.ans ? !early : early))) && R.said !== sk) { R.said = sk; autoPlay(x); }
    if (toTop) { var y = run.getBoundingClientRect().top; if (y < 0 || y > innerHeight / 3) window.scrollTo(0, Math.max(0, scrollY + y - 70)); }
  }
  // 分享: the round as a picture — how many, the words themselves (new ones first), how far this level is
  function shareRound(b) {
    if (R.how === 'try') return window.jpTime.result({ k: 'words', n: R.q.length, sub: t('单词小测', 'Word check'), label: t('这些 ' + LV + ' 单词，我认识', LV + ' words I know'), big: TW.ok + ' / ' + R.q.length, anchor: b, way: TW.way, cta: t('你认识几个？', 'How many do you know?'),
      facts: [[Math.round(TW.ok / R.q.length * 100) + '%', t('答对', 'right')]], tiles: TW.xs.map(function (x) { return { t: x.w, r: x.r === x.w ? '' : x.r }; }),
      text: t('这 ' + R.q.length + ' 个 ' + LV + ' 单词，我认识 ' + TW.ok + ' 个。你认识几个？', 'I know ' + TW.ok + ' of these ' + R.q.length + ' ' + LV + ' words. How many do you know?') });
    var c = 0, all = uniq(WD), n = R.nNew + R.nRev, ws = uniq(R.learn.concat(R.rev)), facts = [], own = R.rev.every(function (x) { return x.i >= 0; }) ? LV + ' ' : '';
    all.forEach(function (x) { if (st(x)) c++; });
    if (R.nNew && R.nRev) facts.push([R.nNew, t('新学', 'new')], [R.nRev, t('复习', 'reviewed')]);
    facts.push([R.min, t('分钟', 'min')]);
    window.jpTime.result({ k: 'words', n: n, sub: t('日语学习打卡', 'Japanese study log'), label: t('背完一轮 ' + own + '单词', 'A round of ' + own + 'words'), big: String(n), unit: R.nNew && R.nRev ? t('个', 'words') : R.nNew ? t('个新词', n === 1 ? 'new word' : 'new words') : t('个词，复习', n === 1 ? 'word reviewed' : 'words reviewed'), facts: facts, anchor: b, way: trWay(n, ws), cta: trWay(n, ws) ? t('这些词，你认识几个？', 'How many do you know?') : '',
      tiles: ws.map(function (x) { return { t: x.w, r: x.r === x.w ? '' : x.r }; }), bar: [t(LV + ' 单词已经学了', LV + ' words so far'), c, all.length],
      text: t('日语打卡｜背完一轮 ' + own + '单词：' + [R.nNew ? '新学 ' + R.nNew + ' 个' : '', R.nRev ? '复习 ' + R.nRev + ' 个' : ''].filter(Boolean).join('，') + '，用了 ' + R.min + ' 分钟。你认识几个？',
        'Just finished a round of JLPT ' + own + 'words: ' + [R.nNew ? R.nNew + ' new' : '', R.nRev ? R.nRev + ' reviewed' : ''].filter(Boolean).join(', ') + ', ' + R.min + ' min. How many of them do you know?') });
  }
  function total() { return R.base + R.pend.length + R.fresh.length; }
  // The next group: first what was shown earlier today and never recalled to the end, then new words; none left = the summary.
  function group() {
    R.i = 0; R.grp = []; R.ck = ''; R.ans = null; R.undo = null;
    if (R.left.length) { R.grp = R.left.splice(0, R.G); return recall(); }
    if (R.fi < R.fresh.length) { R.step = 'learn'; seen(R.fresh[R.fi]); } else R.step = 'end';
    draw(true);
  }
  // Every word of the group twice, the second time round in another order and never twice in a row (unless it is alone).
  function recall() {
    told(); R.undo = null;
    if (!R.grp.length) return group();
    var a = mix(R.grp.slice()), b = mix(a.filter(function (x) { return gloss(x.m); }));   // no meaning saved: the reader's word once is enough
    if (b.length > 1 && b[0] === a[a.length - 1]) b.push(b.shift());
    R.q = a.concat(b); R.step = 'test'; R.i = 0; R.gn++; R.ck = ''; draw(true);
  }
  // A missed word is asked once more at the end, or as near to it as keeps it off its own second asking.
  function later(q, i, x) { for (var j = q.length; j > i + 1; j--) if (q[j - 1] !== x && q[j] !== x) { q.splice(j, 0, x); return; } q.push(x); }
  function groupDone() {
    ev('wl_group', { i: R.gn, g: R.G, done: R.base + R.done, of: total() });
    if (!R.left.length && R.fi >= R.fresh.length) return group();
    R.step = 'rest'; draw(true);
  }
  function told() { if (R.kg) { ev('wl_known', { n: R.kg }); R.kg = 0; } }
  // A new word counts as started the moment its card is shown: leaving half-way loses nothing,
  // it is simply due for review.
  function seen(x) { if (!live(x.w)) { setWord(x.w, { k: 0, due: Date.now() }); R.nNew++; dayN(1); } }
  function step() {
    if (R.grp.length >= R.G || R.fi >= R.fresh.length) return recall();
    seen(R.fresh[R.fi]); draw(true);
  }
  function next() { var x = R.fresh[R.fi++]; R.grp.push(x); if (R.learn.indexOf(x) < 0) R.learn.push(x); R.undo = null; step(); }
  // Known already: part of the day's share, but no question and no review.
  function know() { var x = R.fresh[R.fi++]; setWord(x.w, { ok: 1, k: undefined, due: undefined }); R.nNew--; R.nKnown++; R.kg++; R.done++; R.undo = x; step(); }
  // The list of the round's new words still to come, asked for on a group's first card (2026-12-28, a reader): the ones marked are
  // passed by together, as with 已经会了 on each card. Kept when the list is left, also with 先到这里.
  function siftLabel() { var n = R.fresh.length - R.fi - Object.keys(R.sk).length; return n ? t('开始背（' + n + ' 个）', 'Study the other ' + n) : t('都会，继续', 'I know them all'); }
  function sift() { R.step = 'sift'; R.sk = {}; R.undo = null; draw(true); }
  function mark(b) {
    var w = b.getAttribute('data-w'), on = !R.sk[w]; if (on) R.sk[w] = 1; else delete R.sk[w];
    b.setAttribute('aria-pressed', on); run.querySelector('[data-act="sifted"]').textContent = siftLabel();
  }
  function sifted() {
    var rest = R.fresh.splice(R.fi), known = rest.filter(function (x) { return R.sk[x.w]; });
    R.fresh = R.fresh.concat(known, rest.filter(function (x) { return !R.sk[x.w]; }));
    ev('wl_sift', { n: known.length, of: rest.length });
    known.forEach(function (x) { seen(x); setWord(x.w, { ok: 1, k: undefined, due: undefined }); R.nNew--; R.nKnown++; R.kg++; R.done++; R.fi++; });
    R.step = 'learn'; R.sk = {};
  }
  function undo() {
    if (!R.undo) return;
    setWord(R.undo.w, { ok: undefined, k: 0, due: Date.now() }); R.nNew++; R.nKnown--; R.kg--; R.done--; R.undo = null; R.fi--; draw(true);
  }
  // A new word is through for today when it was right twice.
  function passes(x) { return !gloss(x.m) || !!R.right[x.w]; }
  function grade(g) {
    if (R.step === 'try') { if (g) TW.ok++; else TW.miss.push(R.q[R.i]); R.i++; R.ans = null; R.ck = ''; return draw(); }
    var x = (R.step === 'rev' ? R.rev : R.q)[R.i], e = live(x.w) || {}, k = e.k || 0, now = Date.now(), through = 0;
    if (R.step === 'rev') {      // words.js grade()
      if (g === 0) { if (!R.again[x.w]) R.rev.push(x); R.again[x.w] = 1; setWord(x.w, { k: 0, due: now + DAY }); }
      else if (g === 2 || k >= WIV.length) { setWord(x.w, { ok: 1 }); ev('word_mastered', { via: 'level' }); }
      else setWord(x.w, { k: k + 1, due: now + WIV[k] * DAY });
    } else if (g === 0) { later(R.q, R.i, x); R.again[x.w] = 1; }
    else if (passes(x)) { setWord(x.w, R.again[x.w] ? { k: 0, due: now + DAY } : { k: 1, due: now + WIV[0] * DAY }); R.done++; through = 1; }
    else R.right[x.w] = 1;
    ev('word_grade', { g: g, via: 'level', step: R.step, ok: R.ans && R.ans.ok ? 1 : 0, q: qKind(x), p: through });
    R.i++; R.ans = null; R.ck = ''; draw();
  }

  // ---- search, and the words of one state ----
  // FS (2026-12-30, a reader: open the words being learned, or not learned yet, at a glance): 0 / 1 / 2 as in st(), '' = all in their groups.
  // Set by the three numbers over today's card and by the row under the search box; with both, the words that fit both.
  var qT = 0, FS = '', shown = 60, SN = [t('没学', 'Not started'), t('在学', 'Learning'), t('已掌握', 'Learned')];
  function counts() { var c = [0, 0, 0]; uniq(WD).forEach(function (x) { c[st(x)]++; }); return c; }
  function chips() {
    var c = counts();
    if (!fBox || !(c[1] + c[2])) { if (fBox) fBox.hidden = true; FS = ''; return; }
    fBox.hidden = false;
    fBox.innerHTML = ['', 0, 1, 2].map(function (s) { return '<button type="button" class="wl-fb" data-act="state" data-s="' + s + '" aria-pressed="' + (FS === s) + '">' + (s === '' ? t('全部', 'All') : SN[s] + ' <small>' + c[s] + '</small>') + '</button>'; }).join('');
  }
  function when(x) {      // on a word being learned: the day it comes back
    var d = Math.ceil((((live(x.w) || {}).due || 0) - Date.now()) / DAY);
    return d <= 0 ? t('该复习了', 'due now') : d === 1 ? t('明天复习', 'due tomorrow') : t(d + ' 天后复习', 'due in ' + d + ' days');
  }
  function byState(s) {
    var xs = uniq(WD).filter(function (x) { return st(x) === s; }), k = function (x) { var e = live(x.w) || {}; return s === 1 ? e.due || 0 : -(e.t || 0); };
    return s ? xs.sort(function (a, b) { return k(a) - k(b); }) : xs;      // the next to come back first; the last learned first
  }
  function state(s, via) {
    FS = s; shown = 60; if (via === 'home') qIn.value = '';
    search();
    if (s !== '') ev('wl_state', { s: ['new', 'learning', 'learned'][s], n: counts()[s], via: via });
  }
  function search() {
    var q = fold(qIn.value.trim().toLowerCase());
    chips();
    listBox.classList.toggle('wl-searching', !!q || FS !== '');
    if (!q && FS === '') { res.hidden = true; res.innerHTML = ''; return; }
    var hits = (FS === '' ? WD : byState(FS)).filter(function (x) { return !q || x.text.indexOf(q) >= 0; }), over = hits.length - shown;
    res.hidden = false;
    res.innerHTML = hits.length ? '<ol class="wl-ws">' + hits.slice(0, shown).map(function (x) {
      var c = listBox.querySelector('.wl-u li[data-i="' + x.i + '"]').cloneNode(true), d = c.querySelector('.wl-d'), e; if (d) d.remove();
      if (FS === 1) { e = c.querySelector('em') || c.appendChild(document.createElement('em')); e.textContent = when(x); }
      return c.outerHTML; }).join('') + '</ol>' +
      (over > 0 ? FS === '' ? '<p class="wl-mut">' + t('还有 ' + over + ' 个，再多打几个字。', over + ' more: type a little more.') + '</p>' : '<p><button type="button" class="wl-btn" data-act="state-more">' + t('再显示 ' + Math.min(over, 100) + ' 个（还有 ' + over + ' 个）', 'Show ' + Math.min(over, 100) + ' more (' + over + ' left)') + '</button></p>' : '')
      : '<p class="wl-mut">' + (q ? t('没有符合的词。', 'No words match.') : t('这里还没有词。', 'No words here yet.')) + '</p>';
    paint();
    if (!q) return;
    clearTimeout(qT); qT = setTimeout(function () { ev('wl_search', { n: hits.length }); }, 1500);
  }
  if (qIn) qIn.addEventListener('input', function () { shown = 60; search(); });

  // ---- an opened row ----
  function rowOpen(li) {
    var x = WD[+li.getAttribute('data-i')], d = li.querySelector('.wl-d');
    if (d) { d.remove(); return; }
    chunks([x], function () {
      if (li.querySelector('.wl-d')) return;
      var s = st(x), b = s === 0 ? ['ok', t('已经会了', 'I know it')] : s === 1 ? ['ok', t('掌握了', 'Learned')] : ['re', t('重新学', 'Learn again')];
      li.insertAdjacentHTML('beforeend', '<div class="wl-d">' + (wordAu(x) ? '<p class="wl-dw">' + wordAu(x) + ' <span class="wl-mut">' + t('读音', 'Pronunciation') + '</span></p>' : '') + more(x) + '<p><button type="button" class="wl-btn wl-sm" data-act="row-' + b[0] + '" data-i="' + x.i + '">' + b[1] + '</button>' +
        (s === 0 ? '' : ' <span class="wl-mut">' + (s === 2 ? t('已掌握', 'Learned') : t('在学', 'Learning')) + '</span>') + '</p></div>');
      ev('wl_word', { n: x.n ? 1 : 0 });
    });
  }

  box.addEventListener('click', function (e) {
    var b = e.target.closest('button'), a = b && b.getAttribute('data-act');
    if (a) {
      if (a === 'plan') T.openPlan({ lv: LV, en: EN, index: '/quiz/grammar-index.json', from: 'words', focus: '#wl-wn', done: function () { if (!R) home(); } });
      else if (a === 'go') go('today');
      else if (a === 'more' && TD) goToday();
      else if (a === 'extra') { R = null; start('more', [], freshList(pace())); }
      else if (a === 'more') { R = null; go('more', pace()); }
      else if (a === 'resume') VW.go('study');
      else if (a === 'unit') { if (R) return VW.go('study'); VW.go('study'); var u = listBox.querySelector('.wl-u[data-u="' + b.getAttribute('data-u') + '"]'); ev('wl_unit', { u: +b.getAttribute('data-u') }); start('unit', [], uniq([].map.call(u.querySelectorAll('li'), function (li) { return WD[+li.getAttribute('data-i')]; }).filter(function (x) { return st(x) === 0; }))); }
      else if (a === 'row-ok' || a === 'row-re') { var x = WD[+b.getAttribute('data-i')]; setWord(x.w, a === 'row-ok' ? { ok: 1 } : { ok: 0, k: 0, due: Date.now() }); var rl = b.closest('li'), d = rl && rl.querySelector('.wl-d'); if (d) d.remove(); paint(); home(); }
      else if (a === 'see') { VW.go('list'); state(+b.getAttribute('data-s'), 'home'); }
      else if (a === 'state') { var sv0 = b.getAttribute('data-s'); state(sv0 === '' ? '' : +sv0, 'list'); var nb = fBox.querySelector('[data-s="' + sv0 + '"]'); if (nb) nb.focus(); }
      else if (a === 'state-more') { shown += 100; search(); }
      else if (a === 'mix') setMix(b.getAttribute('data-v'));
      else if (a === 'au') play(b.getAttribute('data-a'), b.getAttribute('data-k'));
      else if (!R) return;
      else if (a === 'auto') { var on = !autoOn(); try { localStorage.setItem('jp_wl_auto', on ? '1' : '0'); } catch (x2) {} b.setAttribute('aria-pressed', on); if (!on && player) player.pause(); ev('wl_auto', { on: on ? 1 : 0 }); }
      else if (a === 'try') { R.step = 'try'; ev('share_try', { k: 'words', how: 'start', n: R.q.length }); draw(true); }
      else if (a === 'trylearn') { var ms = TW.miss.slice(); R = null; start('try', [], ms.filter(function (x) { return !live(x.w); }), ms.filter(function (x) { return live(x.w); })); }
      else if (a === 'stop') stop();
      else if (a === 'done') stop(true);
      else if (a === 'share') shareRound(b);
      else if (a === 'pick') pick(+b.getAttribute('data-o'));
      else if (a === 'grade') grade(+b.getAttribute('data-g'));
      else if (a === 'know') know();
      else if (a === 'undo') undo();
      else if (a === 'sift') sift();
      else if (a === 'mark') mark(b);
      else if (a === 'sifted') { sifted(); step(); }
      else if (a === 'go-on') group();
      else if (a === 'next') next();
      return;
    }
    var li = e.target.closest('.wl-ws li');
    if (li && !e.target.closest('.wl-d') && !e.target.closest('a')) rowOpen(li);
  });
  document.addEventListener('keydown', function (e) {
    if (!R || VW.list() || document.getElementById('share-menu') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    var sp = e.code === 'Space' || e.key === 'Enter', s = R.step, ci = '1234abcd'.indexOf(e.key.toLowerCase());
    if ((s === 'try0' || s === 'try9')) { if (e.key === 'Escape') stop(true); return; }
    if (s === 'rev' || s === 'test' || s === 'try') {
      if (!run.querySelector('.wl-opts') && !R.ans) { if (e.key === 'Escape') stop(); return; }
      if (!R.ans && ci >= 0 && R.opts && R.opts[ci % 4]) { e.preventDefault(); pick(ci % 4); }
      else if (R.ans && sp) { e.preventDefault(); grade(R.ans.ok ? 1 : 0); }
      else if ((e.key === 'p' || e.key === 'P')) { var pb0 = run.querySelector('.wl-cw .wl-au'); if (pb0) { e.preventDefault(); pb0.click(); } }
      else if (e.key === 'Escape') stop();
      return;
    }
    if (s === 'learn' && sp) { e.preventDefault(); next(); }
    else if (s === 'rest' && sp) { e.preventDefault(); group(); }
    else if (e.key === 'p' || e.key === 'P') { var pb = run.querySelector('.wl-cw .wl-au'); if (pb) { e.preventDefault(); pb.click(); } }
    else if (e.key === 'Escape') stop();
  });
  // one group open at a time; an opened group gets its button
  listBox.addEventListener('toggle', function (e) {
    var u = e.target; if (!u.classList || !u.classList.contains('wl-u') || !u.open) return;
    units.forEach(function (o) { if (o !== u && o.open) o.open = false; });
    if (!u.querySelector('.wl-um')) u.querySelector('.wl-ws').insertAdjacentHTML('beforebegin', '<p class="wl-um"><button type="button" class="wl-link wl-auto" data-act="mix" data-v="list" aria-pressed="' + mixOn() + '">' + MIX + '<span>' + t('打乱顺序', 'Shuffle') + '</span></button></p>');
    if (mixOn()) orderUnit(u);
    if (!u.querySelector('.wl-ua')) { u.insertAdjacentHTML('beforeend', '<p class="wl-ua"></p>'); paint(); }
  }, true);
  addEventListener('storage', function (e) { if (e.key === K && !R) { paint(); home(); } });

  box.classList.add('wl-js');
  // 首页 is the row lit in the sidebar meanwhile, as in a practice set begun there (nav-config.js from).
  function readTd() {
    if (location.hash !== '#today') return false;
    var k = T.back('', EN); TD = { u: k.u, tx: k.tx, live: T.came(k.u) };
    document.body.setAttribute('data-qfrom', 'today'); try { document.dispatchEvent(new CustomEvent('jp-qfrom')); } catch (e) {}
    goToday(true); return true;
  }
  paint();
  ev('wl_view', home());
  addEventListener('hashchange', function () { if (!R && !readTry()) readTd(); });
  addEventListener('pageshow', function (e) { if (e.persisted && TD && !VW.list()) goToday(true); });   // Forward to it: what is left now
  if (readTd() || readTry()) return;
  if (location.hash === '#study') go('link');
  else if (/^#u\d+$/.test(location.hash)) { var u0 = document.getElementById(location.hash.slice(1)); if (u0) { var t0 = u0.closest('.wl-tier'); if (t0) t0.open = true; u0.open = true; u0.scrollIntoView({ block: 'start' }); } }
})();
