  // ─── 生词本 ───
  // After answering, a question lists its words (q.wd, build-words.js); a tap
  // shows reading + meaning from the level's dictionary (D.wsrc, fetched on
  // the first tap) and adds the word. S.words[word] = { t: added (ms), or
  // −removed (kept so the removal syncs), q: the question, r, m: reading and
  // meaning as shown then, so the list works on every level's page }.
  var WD = null, wdP = null;
  function loadWords() {
    var src = D.wsrc && typeof D.wsrc === 'object' ? bi(D.wsrc) : D.wsrc;   // one language's copy after langOnly()
    if (!wdP) wdP = src ? fetch(src).then(function (r) { return r.json(); }).then(function (d) { WD = d; return d; }) : Promise.resolve(WD = {});
    return wdP.catch(function () { wdP = null; WD = null; return {}; });
  }
  // A kana spelling that is an alias (へや → 部屋) resolves to its entry.
  function wordOf(w) { var e = WD && WD[w]; return typeof e === 'string' ? e : w; }
  function hasWord(w) { return jpWords.inList((S.words || {})[w]); }
  // Spaced repetition: a new word is due at once (study it the same day); x.k =
  // reviews remembered in a row, each 记得 schedules the next one WIV[k] days
  // later (当天 → 1 → 3 → 7 → 14 → 30); remembering the 30-day one, or 太简单,
  // makes it mastered (x.ok). 忘了: k back to 0, due tomorrow. t is the last
  // change, a when added.
  var WIV = [1, 3, 7, 14, 30], WDAY = 864e5;   // a day in ms — its own name: as a second `var DAY` it replaced the DAY (seconds) of the review schedule, 2026-11-17 → 12-19
  function myWords() { var W = S.words || {}; return Object.keys(W).filter(function (k) { return jpWords.inList(W[k]); }).sort(function (a, b) { return (W[b].a || W[b].t) - (W[a].a || W[a].t); }); }
  function learning() { return myWords().filter(function (k) { return jpWords.begun(S.words[k]) && !S.words[k].ok; }); }
  function unread() { return myWords().filter(function (k) { return jpWords.fresh(S.words[k]); }); }   // saved, not studied yet
  function mastered() { return myWords().filter(function (k) { return S.words[k].ok; }); }
  function wordsDue() { var n = Date.now(); return learning().filter(function (k) { return (S.words[k].due || 0) <= n; }).sort(function (a, b) { return (S.words[a].due || 0) - (S.words[b].due || 0); }); }
  function setWord(k, ch) { var x = jpWords.start(S.words[k]); for (var g in ch) x[g] = ch[g]; x.t = Date.now(); S.words[k] = x; save(); }
  function whenDue(x) {
    var d = Math.round(((x.due || 0) - Date.now()) / WDAY);
    return d <= 0 ? t('今天', 'today') : d === 1 ? t('明天', 'tomorrow') : t(d + ' 天后', 'in ' + d + ' days');
  }
  // Words show two ways: marked in the sentence itself (q.wsp → linkWords(),
  // a dotted underline) and as chips (the options' words, passages,
  // transcripts; words met at a lower level, q.wde, folded as 简单词). One
  // card (.q-wtip) explains a word: on a mouse it follows hover and a click
  // adds the word; on touch a tap opens it as a sheet at the bottom.
  var HOVER = !/[?&]touch\b/.test(location.search) && !!window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;   // ?touch: test the touch sheet with a mouse
  function chip(w) { return '<span class="q-wc"><button class="q-wchip' + (hasWord(wordOf(w)) ? ' q-won' : '') + '" data-act="word" data-k="' + esc(w) + '" lang="ja">' + esc(w) + '</button></span>'; }
  // A speaker beside each word (2026-12-27: readers asked for word audio, they hadn't found it on the card). The recording goes by
  // word + reading, so the level's words are fetched first — once a list is really on the screen, not for a folded one.
  // settings/word-audio.js shows the button only where there is a recording.
  function wordSounds(list) {
    loadWords().then(function () {
      list.querySelectorAll('.q-wc').forEach(function (c) {
        if (c.querySelector('.wa-btn')) return;
        var e = wordEntry(c.firstChild.getAttribute('data-k'));
        c.insertAdjacentHTML('beforeend', waBtn(e.k, e.r, 1).trim().replace('data-wav="tip"', 'data-wav="chip"'));
        c.lastChild.setAttribute('aria-label', t('听读音：', 'Hear it: ') + e.k);
      });
    });
  }
  if ('MutationObserver' in window && 'IntersectionObserver' in window) {
    var wsIo = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { wsIo.unobserve(e.target); wordSounds(e.target); } }); });
    new MutationObserver(function () { app.querySelectorAll('.q-wlist:not([data-ws])').forEach(function (l) { l.setAttribute('data-ws', ''); wsIo.observe(l); }); }).observe(app, { childList: true, subtree: true });
  }
  function wordChips(list, easyList, qid, label, folded) {
    var n = (list || []).length, ne = (easyList || []).length;
    if (!n && !ne) return '';
    var main = n ? '<span class="q-wlist">' + list.map(chip).join('') + '</span>' : '';
    var ez = ne ? '<details class="q-weasy"><summary>' + t('简单词 ', 'Easier words ') + ne + '</summary><span class="q-wlist">' + easyList.map(chip).join('') + '</span></details>' : '';
    if (folded) return '<details class="q-words q-wmore"' + (folded === 'open' ? ' open' : '') + ' data-q="' + qid + '"><summary>' + label + '</summary>' + main + ez + '</details>';
    return '<div class="q-words" data-q="' + qid + '">' + (label ? '<span class="q-box-k">' + label + '</span>' : '') + main + ez + '</div>';
  }
  var HINT = function () { return HOVER ? t('鼠标停在带虚线的词上看意思，点一下加入生词本', 'Hover a dotted word for its meaning; click to add it to your word list') : t('点带虚线的词看意思、加入生词本', 'Tap a dotted word for its meaning and to save it'); };
  // The "hover a dotted word" line: only the first few explanations a reader sees.
  var hintShown = 0;
  function hintOnce() {
    var n = 0; try { n = +localStorage.getItem('jp_whint') || 0; } catch (e) {}
    if (n >= 5 && !hintShown) return '';
    if (!hintShown) { hintShown = 1; try { localStorage.setItem('jp_whint', String(n + 1)); } catch (e) {} }
    return '<p class="q-whint q-muted">' + HINT() + '</p>';
  }
  function wordsHtml(q) {
    if (isCk(q) || (!q.wd && !q.wde)) return '';
    if (q.wsp && q.wsp.length) return hintOnce() + wordChips(q.wd, q.wde, q.id, t('本题全部生词（含选项）', 'All words in this question (options too)') + ' <span class="q-muted">' + ((q.wd || []).length + (q.wde || []).length) + '</span>', 'open');
    return wordChips(q.wd, q.wde, q.id, t('生词', 'Words') + ' <span class="q-muted">' + (HOVER ? t('鼠标停上去看意思，点一下加入生词本', 'hover for meaning · click to save') : t('点词看意思、加入生词本', 'tap for meaning · save')) + '</span>');
  }
  // Listening: the words go inside the transcript, so they show with it.
  function ckWords(q) { return (q.wd || q.wde) ? wordChips(q.wd, q.wde, q.id, t('原文生词', 'Words in the transcript'), true) : ''; }
  function passageWords(q) {
    var P = q.passage && D.passages[q.passage];
    if (!P || (!P.wd && !P.wde)) return '';
    return wordChips(P.wd, P.wde, q.id, (isCk(q) ? t('原文生词', 'Words in the transcript') : t('本文生词', 'Words in the text')) + ' <span class="q-muted">' + ((P.wd || []).length + (P.wde || []).length) + '</span>', true);
  }
  // Wrap each [surface, lemma] of q.wsp in the shown sentence, in order; a
  // boundary inside a <ruby> moves out to the whole ruby.
  function linkWords(el, q) {
    if (!el || !q.wsp) return;
    var from = 0;
    q.wsp.forEach(function (sp) {
      var nodes = [], text = '', w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentNode.closest('rt, rp, button, .q-kj-label') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
      for (var n; (n = w.nextNode());) { nodes.push([n, text.length]); text += n.nodeValue; }
      var at = text.indexOf(sp[0], from);
      if (at < 0) return;
      from = at + sp[0].length;
      var find = function (pos, end) {
        for (var i = 0; i < nodes.length; i++) { var a = nodes[i][1], b = a + nodes[i][0].nodeValue.length; if (end ? pos > a && pos <= b : pos >= a && pos < b) return [nodes[i][0], pos - a]; }
        return null;
      };
      var s = find(at, false), e = find(from, true);
      if (!s || !e || s[0].parentNode.closest('.q-w') || e[0].parentNode.closest('.q-w')) return;
      var r = document.createRange();
      var rs = s[0].parentNode.closest('ruby'), re = e[0].parentNode.closest('ruby');
      if (rs && el.contains(rs)) r.setStartBefore(rs); else r.setStart(s[0], s[1]);
      if (re && el.contains(re)) r.setEndAfter(re); else r.setEnd(e[0], e[1]);
      var span = document.createElement('span');
      span.className = 'q-w' + (hasWord(wordOf(sp[1])) ? ' q-won' : '');
      span.setAttribute('data-act', 'word'); span.setAttribute('data-k', sp[1]); span.setAttribute('data-q', q.id);
      span.setAttribute('role', 'button'); span.setAttribute('tabindex', '0');
      try { span.appendChild(r.extractContents()); r.insertNode(span); } catch (x) {}
    });
  }
  // Listening transcripts (2026-11-26): each line carries its words (data-wsp,
  // from q.cksp); they are marked once the line is on the page, wherever the
  // transcript was rendered (after answering, review list, mock review).
  function ckLinkAll() {
    app.querySelectorAll('.q-ck-script li[data-wsp]').forEach(function (li) {
      var sc = li.closest('.q-ck-script'), sp = null;
      try { sp = JSON.parse(li.getAttribute('data-wsp')).map(function (x) { return typeof x === 'string' ? [x, x] : x; }); } catch (e) {}
      li.removeAttribute('data-wsp');
      if (sp) linkWords(li.querySelector('span[lang="ja"]'), { id: sc && sc.getAttribute('data-q'), wsp: sp });
    });
  }
  var ckLinkPending = false;
  if ('MutationObserver' in window) new MutationObserver(function () {
    if (ckLinkPending || !app.querySelector('.q-ck-script li[data-wsp]')) return;
    ckLinkPending = true;
    requestAnimationFrame(function () { ckLinkPending = false; ckLinkAll(); });
  }).observe(app, { childList: true, subtree: true });
  function wordEntry(w) {
    var k = wordOf(w), e = WD && WD[k], saved = (S.words || {})[k];
    var r = e && typeof e === 'object' ? e[0] : saved && saved.r, m = e && typeof e === 'object' && e[1] ? (typeof e[1] === 'object' ? bi(e[1]) : e[1]) : saved && saved.m;
    var o = e && typeof e === 'object' && e[2] ? (typeof e[2] === 'object' ? bi(e[2]) : e[2]) : saved && saved.o;   // a loanword's origin
    return { k: k, r: r && r !== k ? r : '', m: m || '', o: o || '' };
  }
  var tip = null, tipFor = null, tipHide = 0, looked = {};
  function tipEl() {
    if (tip && app.contains(tip)) return tip;
    tip = document.createElement('div'); tip.className = 'q-wtip' + (HOVER ? '' : ' q-wsheet'); tip.hidden = true; tip.setAttribute('role', 'dialog');
    tip.addEventListener('mouseenter', function () { clearTimeout(tipHide); });
    tip.addEventListener('mouseleave', function () { hideTipSoon(); });
    app.appendChild(tip);
    return tip;
  }
  function hideTip() { if (tip) { tip.hidden = true; } if (tipFor) tipFor.classList.remove('q-wsel'); tipFor = null; }
  function hideTipSoon() { clearTimeout(tipHide); tipHide = setTimeout(hideTip, 250); }
  function showTip(el) {
    clearTimeout(tipHide);
    var w = el.getAttribute('data-k'), box = tipEl();
    if (tipFor && tipFor !== el) tipFor.classList.remove('q-wsel');
    tipFor = el; el.classList.add('q-wsel');
    box.setAttribute('data-k', w); box.setAttribute('data-q', el.getAttribute('data-q') || (el.closest('.q-words') || {}).getAttribute && el.closest('.q-words').getAttribute('data-q') || '');
    box.hidden = false; box.innerHTML = '<span class="q-muted">…</span>';
    place(box, el);
    loadWords().then(function () {
      if (tipFor !== el) return;
      var e = wordEntry(w), on = hasWord(e.k);
      box.innerHTML = (HOVER ? '' : '<button class="q-wtip-x" data-act="word-close" aria-label="' + t('关闭', 'Close') + '">×</button>') +
        '<div class="q-wtip-w" lang="ja">' + (e.r ? '<ruby>' + esc(e.k) + '<rp>(</rp><rt>' + esc(e.r) + '</rt><rp>)</rp></ruby>' : esc(e.k)) + waBtn(e.k, e.r, 1) + '</div>' +
        (e.m ? '<div class="q-wtip-m">' + esc(e.m) + '</div>' : '<div class="q-muted">' + t('释义还在补充中', 'Meaning coming soon') + '</div>') +
        (e.o ? '<div class="q-wtip-o">' + t('词源：', 'Origin: ') + esc(e.o) + '</div>' : '') +
        '<button class="q-btn' + (on ? '' : ' q-btn-primary') + ' q-wtip-add" data-act="word-add" data-k="' + esc(w) + '">' + (on ? t('✓ 已在生词本（点击移除）', '✓ In your word list (remove)') : t('＋ 加入生词本', '＋ Add to word list')) + '</button>' +
        (HOVER && !on ? '<div class="q-wtip-hint q-muted">' + t('也可以直接点这个词', 'or just click the word') + '</div>' : '');
      place(box, el);
      // A look-up, saved or not (2026-12-13): the first card per question on this page.
      // On a mouse one click both shows and saves a word, on touch saving is a second
      // tap, so word_add alone can't compare phones with computers.
      var lq = box.getAttribute('data-q') || '?';
      if (!looked[lq]) { looked[lq] = 1; track('word_look', { level: LEVEL, via: HOVER ? 'mouse' : 'touch' }); }
    });
  }
  // Mouse: a card under (or above) the word. Touch: a sheet at the bottom (CSS).
  function place(box, el) {
    if (!HOVER) return;
    var r = el.getBoundingClientRect(), h = box.offsetHeight || 120, w = Math.min(320, innerWidth - 16);
    var top = r.bottom + 6 + h > innerHeight ? r.top - h - 6 : r.bottom + 6;
    box.style.width = w + 'px';
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    box.style.top = Math.max(8, top) + 'px';
  }
  function toggleWord(w, qid) {
    var e = wordEntry(w), on = hasWord(e.k);
    S.words = S.words || {};
    if (on) jpWords.unsave(S.words, e.k); else jpWords.save(S.words, e.k, { q: qid || '', r: e.r, m: e.m, o: e.o || undefined, lv: LEVEL });   // o: the word list shows it too
    save();
    track(on ? 'word_remove' : 'word_add', { level: LEVEL, via: HOVER ? 'mouse' : 'touch' });
    app.querySelectorAll('.q-wchip, .q-w').forEach(function (c) { if (wordOf(c.getAttribute('data-k')) === e.k) c.classList.toggle('q-won', !on); });
    return !on;
  }
  // Clicks: a word (chip or in the sentence) → mouse: add/remove at once,
  // touch: open the sheet; the card's button adds/removes (the sheet closes
  // itself a moment after adding).
  function wordClick(el) {
    if (!HOVER) { if (tipFor === el && tip && !tip.hidden) hideTip(); else showTip(el); return; }
    loadWords().then(function () { toggleWord(el.getAttribute('data-k'), el.getAttribute('data-q') || (el.closest('.q-words') && el.closest('.q-words').getAttribute('data-q'))); showTip(el); });
  }
  function wordAdd(btn) {
    var box = btn.closest('.q-wtip'), added = toggleWord(btn.getAttribute('data-k'), box && box.getAttribute('data-q'));
    if (tipFor) showTip(tipFor);
    if (added && !HOVER) setTimeout(function () { if (tip && !tip.hidden && tip.getAttribute('data-k') === btn.getAttribute('data-k')) hideTip(); }, 700);
  }
  // The card waits until the pointer rests on a word (HOVER_WAIT ms), so
  // reading with the mouse over the sentence doesn't pop cards up (owner
  // 11-18). Once one is open, moving to the next word swaps it at once.
  var HOVER_WAIT = 600, hoverT = null;
  if (HOVER) {
    app.addEventListener('mouseover', function (e) {
      var el = e.target.closest && e.target.closest('.q-w, .q-wchip');
      if (!el) return;
      clearTimeout(hoverT);
      if (tip && !tip.hidden) { showTip(el); return; }
      hoverT = setTimeout(function () { showTip(el); }, HOVER_WAIT);
    });
    app.addEventListener('mouseout', function (e) { var el = e.target.closest && e.target.closest('.q-w, .q-wchip'); if (el && !(e.relatedTarget && tip && tip.contains(e.relatedTarget))) { clearTimeout(hoverT); hideTipSoon(); } });
  }
  window.addEventListener('scroll', function () { if (HOVER && tip && !tip.hidden) hideTip(); }, { passive: true });
  // A tap or click anywhere else closes the card.
  document.addEventListener('click', function (e) { if (tip && !tip.hidden && !e.target.closest('.q-wtip, .q-w, .q-wchip')) hideTip(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && tip && !tip.hidden) hideTip();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('q-w')) { e.preventDefault(); e.target.click(); }
  });
  function wordRow(k, done) {
    var x = S.words[k], q = x.q && Q[x.q];
    return '<li><div class="q-wb-w" lang="ja">' + (x.r ? '<ruby>' + esc(k) + '<rp>(</rp><rt>' + esc(x.r) + '</rt><rp>)</rp></ruby>' : esc(k)) + '</div>' +
      '<div class="q-wb-m">' + esc(x.m || '') + (q && (q.kj || q.full) ? '<div class="q-wb-ctx" lang="ja">' + (q.kj || q.full) + '</div>' : '') +
      (done ? '' : '<div class="q-wb-due">' + (jpWords.fresh(x) ? t('还没学', 'Not studied yet') : t('下次复习：', 'Next review: ') + whenDue(x)) + '</div>') + '</div>' +
      '<span class="q-wb-acts">' + (done ? '<button class="q-btn q-btn-sm" data-act="word-back" data-k="' + esc(k) + '">' + t('放回在学', 'Learn again') + '</button>'
        : '<button class="q-btn q-btn-sm" data-act="word-ok" data-k="' + esc(k) + '">' + t('✓ 掌握了', '✓ Know it') + '</button>') +
      '<button class="q-btn q-btn-sm" data-act="word-del" data-k="' + esc(k) + '">' + t('移除', 'Remove') + '</button></span></li>';
  }
  function wordList() {
    var F = unread(), L = learning(), M = mastered(), d = wordsDue().length;
    track('word_list', { level: LEVEL, n: F.length + L.length + M.length });
    var h = '<div class="q-top"><button class="q-link" data-act="home">‹ ' + t('返回', 'Back') + '</button><span>' + t('生词本', 'Word list') + '</span><span></span></div>';
    if (!F.length && !L.length && !M.length) h += '<p class="q-muted">' + t('还是空的：答完题后，点句子下面的单词，再点“加入生词本”。', 'Empty: after answering, tap a word under the sentence, then “Add to word list”.') + '</p>';
    else {
      if (F.length + L.length) h += '<p><button class="q-btn q-btn-primary" data-act="word-study"' + (d + F.length ? '' : ' data-early="1"') + '>' + (d && F.length ? t('开始 · 复习 ' + d + ' 个，新学 ' + F.length + ' 个', 'Start · ' + d + ' to review, ' + F.length + ' new') : d ? t('开始复习 · ' + d + ' 个', 'Start reviewing · ' + d) : F.length ? t('开始学习 · ' + F.length + ' 个', 'Start studying · ' + F.length) : t('提前背', 'Study early')) + '</button></p>';
      if (F.length) h += '<h3 class="q-wb-h">' + t('还没学 ', 'Not studied yet ') + F.length + '</h3><ul class="q-wordbook">' + F.map(function (k) { return wordRow(k, false); }).join('') + '</ul>';
      h += '<h3 class="q-wb-h">' + t('在学 ', 'Learning ') + L.length + '</h3>' + (L.length ? '<ul class="q-wordbook">' + L.map(function (k) { return wordRow(k, false); }).join('') + '</ul>' : '<p class="q-muted">' + t('都掌握了。', 'All learned.') + '</p>');
      if (M.length) h += '<details class="q-wb-done"><summary class="q-wb-h">' + t('已掌握 ', 'Learned ') + M.length + '</summary><ul class="q-wordbook">' + M.map(function (k) { return wordRow(k, true); }).join('') + '</ul></details>';
    }
    app.innerHTML = '<div class="q-card">' + h + '</div>';
    toTop();
  }
  // 背单词: one card at a time; 忘了 puts the word back at the end of this round.
  var WS = null;
  function wordStudy(early) {
    var list = early ? learning().slice().sort(function (a, b) { return (S.words[a].due || 0) - (S.words[b].due || 0); }) : wordsDue().concat(unread());
    WS = { list: list.slice(0, 30), i: 0, flip: false, ok: 0, miss: 0, seen: {} };
    track('word_study', { level: LEVEL, n: WS.list.length, early: early ? 1 : 0 });
    wordCard();
  }
  // a speaker that says the word (the click is handled in settings-modal.js)
  function waBtn(k, r, sm) { return ' <button type="button" class="wa-btn' + (sm ? ' wa-sm' : '') + '" data-wa="' + esc(k) + '" data-war="' + esc(r || '') + '" data-wav="tip" aria-label="' + t('听读音', 'Hear it') + '" title="' + t('听读音', 'Hear it') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>'; }
  function wordCard() {
    var h = '<div class="q-top"><button class="q-link" data-act="word-list">‹ ' + t('生词本', 'Word list') + '</button><span>' + t('背单词', 'Study') + (WS.i < WS.list.length ? ' · ' + (WS.i + 1) + ' / ' + WS.list.length : '') + '</span><span></span></div>';
    if (WS.i >= WS.list.length) {
      h += '<div class="q-wcard"><p class="q-wcard-w">' + t('这一轮背完了', 'Round done') + '</p><p class="q-muted">' + t('记得 ' + WS.ok + ' · 忘了 ' + WS.miss, WS.ok + ' remembered · ' + WS.miss + ' forgotten') + '</p>' +
        '<p><button class="q-btn q-btn-primary" data-act="word-list">' + t('回生词本', 'Back to word list') + '</button></p></div>';
    } else {
      var k = WS.list[WS.i], x = S.words[k], q = x.q && Q[x.q];
      h += '<div class="q-wcard"><p class="q-wcard-w" lang="ja">' + (WS.flip && x.r ? '<ruby>' + esc(k) + '<rp>(</rp><rt>' + esc(x.r) + '</rt><rp>)</rp></ruby>' : esc(k)) + (WS.flip ? waBtn(k, x.r).replace('data-wav="tip"', 'data-wav="study"') : '') + '</p>';
      if (!WS.flip) h += '<p><button class="q-btn q-btn-primary q-btn-big" data-act="word-flip">' + t('看答案', 'Show answer') + '</button></p><p class="q-muted">' + t('先想想读音和意思', 'Recall the reading and meaning first') + '</p>';
      else h += '<p class="q-wcard-m">' + esc(x.m || '') + '</p>' + (q && (q.kj || q.full) ? '<p class="q-wb-ctx" lang="ja">' + (q.kj || q.full) + '</p>' : '') +
        '<div class="q-wcard-acts"><button class="q-btn" data-act="word-grade" data-k="0">' + t('忘了', 'Forgot') + '</button><button class="q-btn q-btn-primary" data-act="word-grade" data-k="1">' + t('记得', 'Remembered') + '</button><button class="q-btn" data-act="word-grade" data-k="2">' + t('太简单', 'Too easy') + '</button></div>';
      h += '</div>';
    }
    app.innerHTML = '<div class="q-card">' + h + '</div>';
  }
  function wordGrade(g) {
    var k = WS.list[WS.i], x = S.words[k], step = x.k || 0;
    if (g === 0) { WS.miss++; if (!WS.seen[k]) WS.list.push(k); WS.seen[k] = 1; setWord(k, { k: 0, due: Date.now() + WDAY }); }
    else if (g === 2 || step >= WIV.length) { WS.ok++; setWord(k, { ok: 1 }); }
    else { WS.ok++; setWord(k, { k: step + 1, due: Date.now() + WIV[step] * WDAY }); }
    track('word_grade', { g: g, level: LEVEL });
    WS.i++; WS.flip = false; wordCard();
  }

  // Icon + label; on narrow phones the label hides (CSS), so the name is also in aria-label/title.
  // ✎ 笔记 next to ☆ 收藏 (2026-11-24): the notes block at the foot of the
  // explanation got no clicks, so the entry sits where every reader looks. It
  // opens that block's editor (the notes script, notes.jpnotes.dev).
  // No 笔记 button on a build without the notes script (the collaborator's preview): it had nothing to open.
  var HAS_NOTES = !!document.querySelector('script[src*="/notes.js"]');
  function noteBtn(q) { return HAS_NOTES && /^[a-z0-9][a-z0-9-]{2,40}$/.test(q.id) ? '<button class="q-btn q-fav q-note" data-act="note" data-k="' + q.id + '" title="' + t('记笔记', 'Add a note') + '"><span aria-hidden="true">✎</span><span class="q-fav-l">' + t('笔记', 'Note') + '</span></button>' : ''; }
  // 考考朋友: share this one question; the link opens it on its own (#q=<id>).
  function quizShareBtn(q) {
    if (!window.jpShare || !/^[a-z0-9][a-z0-9-]{2,40}$/.test(q.id)) return '';
    var url = location.origin + (WRONG ? LESSON_BASE + LEVEL.toLowerCase() + '-practice/' : location.pathname) + '#q=' + q.id;
    return '<button class="q-btn q-fav q-qshare" data-jp-share="question" data-url="' + url + '" data-text="' + esc(t('这道 JLPT ' + LEVEL + ' 题你会吗？', 'Can you get this JLPT ' + LEVEL + ' question?')) + '" title="' + t('把这道题发给朋友', 'Send this question to a friend') + '"><span aria-hidden="true">↗</span><span class="q-fav-l">' + t('考考朋友', 'Quiz a friend') + '</span></button>';
  }
