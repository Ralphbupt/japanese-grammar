  function tipOf(q) {
    var low = LEVEL === 'N5' || LEVEL === 'N4' || (LEVEL === 'N3' && q.type === 'sokuji');
    return (low && TIPS_LOW[q.type]) || TIPS[q.type];
  }
  // Which paragraph of the passage the evidence quoted in a reading explanation stands in
  // (0 = one paragraph, a table, two texts, or the quote was not found as written).
  function paraOf(q) {
    var P = q.passage && D.passages[q.passage];
    if (!P || !P.html || q.type === 'info' || q.type === 'tougou' || /^\|/m.test(P.html)) return 0;
    var bare = function (x) { return String(x).replace(/<rt>[\s\S]*?<\/rt>|<rp>[\s\S]*?<\/rp>|<[^>]+>/g, '').replace(/[「」『』\s]/g, ''); };
    var ps = P.html.split('\n').filter(function (l) { return l.trim(); }).map(bare);
    if (ps.length < 2) return 0;
    var first = String(bi(q.why) || '').split('\n')[0], re = /「((?:[^「」]|「[^「」]*」)+)」/g, m;
    while ((m = re.exec(first))) {
      var parts = bare(m[1]).split(/…+|\.{3,}|〜|～/).filter(function (x) { return x.length >= 6; });
      for (var k = 0; k < parts.length; k++) for (var i = 0; i < ps.length; i++) if (ps[i].indexOf(parts[k]) >= 0) return i + 1;
    }
    return 0;
  }
  function tipLine(q) {
    var tp = tipOf(q);
    if (!tp) return '';
    return '<details class="q-tiphint"' + (S.prefs.tip ? ' open' : '') + '><summary data-act="tip-hint" data-k="' + q.type + '">' + t('做题技巧', 'Test tip') + '</summary><p>' + esc(t(tp[0], tp[1])) +
      ' <a href="' + LESSON_BASE + 'jlpt-test-tips/" data-act="tip-more" data-k="' + q.type + '">' + t('各级别真题数据 ›', 'Past-paper figures ›') + '</a></p></details>';
  }
  // Back link, previous-question link, position, type, progress bar.
  function topBar(idx, n, q) {
    var s = S.session, p = idx - 1;
    while (p > 0 && Q[s.ids[p]].passage && Q[s.ids[p - 1]].passage === Q[s.ids[p]].passage) p--;
    return '<div class="q-top"><span><button class="q-link" data-act="home">‹ ' + backTx() + '</button>' +
      (idx > 0 ? ' <button class="q-link q-prev" data-act="prev" data-k="' + p + '" title="' + t('看上一题（←）', 'Previous question (←)') + '">' + t('上一题', 'Previous') + '</button>' : '') + '</span>' +
      '<span>' + (idx + 1) + (n > 1 ? '–' + (idx + n) : '') + ' / ' + s.ids.length + '</span><span class="q-muted">' + esc(bi(D.types[q.type])) + '</span></div>' +
      '<div class="q-progress"><span style="width:' + (s.i * 100 / s.ids.length) + '%"></span></div>';
  }
  // Re-show answered questions: their recorded choice, then the feedback.
  function replay(group, nextIdx) {
    group.forEach(function (g) {
      var r = null;
      for (var k = S.session.res.length - 1; k >= 0; k--) if (S.session.res[k].id === g.id) { r = S.session.res[k]; break; }
      if (curs) cur = curs[g.id];
      cur.done = true; cur.guess = r ? r.g : false; cur.past = nextIdx;
      if (r && r.p) cur.picked = r.p.slice();
      var box = root();   // feedback() moves cur on to the next open question of a group
      feedback(g, r ? r.c : null, r ? r.ok : false);
      var wg = box.querySelector('[data-act="was-guess"]'); if (wg) wg.remove();
    });
  }
  // Also the questions on one listening recording: one player, then 質問1, 質問2 …
  function askPassage(group, idx) {
    var s = S.session, q = group[0], ck = isCk(q);
    if (idx == null) idx = s.i;
    var h = topBar(idx, group.length, q) + freshLine() +
      '<div class="q-card">' + (ck ? ckIntro(q) : passageHtml({ passage: q.passage, blank: null }));
    group.forEach(function (g, k) {
      h += '<div class="q-sub" data-q="' + g.id + '">' + (ck ? ckSubNo(g) + ckOpts(g) : '<p class="q-subno">' + t('问题 ', 'Question ') + (k + 1) + '</p><div class="q-stem" lang="ja">' + stemHtml(g) + '</div>' +
        '<ol class="q-opts" lang="ja">' + optsHtml(g, ordOf(g), 'opt') + '</ol>') +
        '<div class="q-actions">' + '<button class="q-btn q-idk" data-act="idk">' + t('不会', 'I don’t know') + '</button>' + '</div>' +
        '<div class="q-feedback" aria-live="polite"></div></div>';
    });
    // As in the test, a passage's questions are answered first and checked
    // together: an answer shown early would give the next question away.
    if (idx >= s.i) h += '<div class="q-actions q-group-go"><span class="q-muted q-group-n">' + groupCount(0, group.length) + '</span>' +
      '<button class="q-btn q-btn-primary" data-act="group-submit" disabled>' + t('提交，看答案', 'Check my answers') + '</button></div>';
    app.innerHTML = h + tipLine(q) + '</div>';
    curs = {};
    group.forEach(function (g) { curs[g.id] = { q: g, start: Date.now(), picked: [null, null, null, null], guess: false, done: false, o: ordOf(g), root: app.querySelector('.q-sub[data-q="' + g.id + '"]') }; });
    cur = curs[group[0].id];
    if (idx < s.i) replay(group, idx + group.length);
    toTop();
  }
  // Computers: the text beside its questions or above them (quiz.css .q-side); kept in this browser.
  function sideOn(v) {
    var c = document.documentElement.classList;
    if (v !== undefined) { try { if (v) localStorage.setItem('jp_rd_side', '1'); else localStorage.removeItem('jp_rd_side'); } catch (e) {} c.toggle('rd-side', v); }
    return c.contains('rd-side');
  }
  try { if (localStorage.getItem('jp_rd_side')) document.documentElement.classList.add('rd-side'); } catch (e) {}
  function sideBtn() {
    var on = sideOn();
    return '<button type="button" class="q-side" data-act="side"><svg width="17" height="14" viewBox="0 0 17 14" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x=".7" y=".7" width="15.6" height="12.6" rx="2"/><path d="' + (on ? 'M.7 7h15.6' : 'M8.5.7v12.6') + '"/></svg>' + (on ? t('改回上下排列', 'Text above the questions') : t('左右对照', 'Text beside the questions')) + '</button>';
  }
  // The passage a question belongs to: intro line, then the text in a box.
  // Lines starting with | are a table; [[n]] is a numbered blank (文章の文法).
  function textHtml(src) {
    var rows = [], out = '';
    src.split('\n').forEach(function (line) {
      if (/^\|/.test(line)) { rows.push(line.replace(/^\||\|$/g, '').split('|')); return; }
      if (rows.length) { out += table(rows); rows = []; }
      out += line ? '<p>' + line + '</p>' : '';
    });
    if (rows.length) out += table(rows);
    return out;
  }
  // N5/N4: after answering, the kanji a kana word or sentence would be written with.
  // Read-aloud of a passage, offered once its questions are answered.
  function listenBtn(id) { return '<p class="q-listen"><button class="q-btn" data-act="listen" data-k="' + id + '">🔊 ' + t('听全文', 'Listen to the text') + '</button></p>'; }
  var player = null;
  // 🔊 next to a question's sentence: play it, tap again to stop.
  function say(el) {
    var src = AUDIO_BASE + '/' + el.getAttribute('data-k') + '.mp3';
    if (player && player.src.indexOf(src) >= 0 && !player.paused) { player.pause(); return; }
    if (player) player.pause();
    player = new Audio(src);
    player.play().catch(function () {});
    track('quiz_say', { level: LEVEL });
  }
  // 🔊 on a flashcard: one player for the page — another tap replays from the start
  // instead of starting a second copy on top of the first
  function sayCard(el) {
    var src = AUDIO_BASE + '/' + el.getAttribute('data-k');
    if (player && player.src.indexOf(src) >= 0) { player.currentTime = 0; player.play().catch(function () {}); return; }
    if (player) player.pause();
    player = new Audio(src);
    player.play().catch(function () {});
  }
  function listen(el) {
    var src = AUDIO_BASE + '/' + el.getAttribute('data-k') + '.mp3';
    if (player && player.src.indexOf(src) >= 0 && !player.paused) { player.pause(); el.textContent = '🔊 ' + t('继续听', 'Resume'); return; }
    if (!player || player.src.indexOf(src) < 0) { if (player) player.pause(); player = new Audio(src); player.onended = function () { el.textContent = '🔊 ' + t('再听一遍', 'Play again'); }; }
    el.textContent = '⏸ ' + t('暂停', 'Pause');
    var pr = player.play();
    if (pr && pr.catch) pr.catch(function () { el.textContent = '🔊 ' + t('听全文', 'Listen to the text'); });
    track('quiz_listen', { level: LEVEL });
  }
  function okjOf(q, i) { return q.okj && q.okj[i] ? '<span class="q-okj">（' + q.okj[i] + '）</span>' : ''; }
  // Under the explanation: the question's grammar point with its 接続 lines
  // and an example, taken from the lesson at build time (refs[].conj / .ex),
  // and a link straight to that section; other refs stay plain links.
  // Readers' notes on this question: an empty block the notes script from
  // notes.jpnotes.dev fills (build.js NOTES_SRC); without it, nothing shows.
  // data-nt-miss: answered wrong (or 不会); only for GA now — the 为什么错了 row asks for the note.
  function notesMount(q, ok) { return /^[a-z0-9][a-z0-9-]{2,40}$/.test(q.id) ? '<div class="jp-nt" data-nt="q:' + q.id + '"' + (ok === false ? ' data-nt-miss="1"' : '') + '></div>' : ''; }
  function pointLink(p, label) { return '<a href="' + LESSON_BASE + p.lesson + '/#' + encodeURI(p.slug) + '" target="_blank" rel="noopener">' + label + '</a>'; }
  function pointsHtml(q) {
    var refs = (q.refs || []).filter(function (r) { return D.refs[r]; });
    var main = refs.filter(function (r) { var p = D.refs[r]; return !/#vocab$/.test(r) && (p.conj || p.ex); })[0];
    var h = '', zt = '';
    // N2 真题考过 N 次 (build-quiz.js examTag): which grammar the real test keeps asking
    // zt: [{ lv, n, last }], the page's level first (older data: one object)
    var zts = q.zt ? [].concat(q.zt) : [];
    if (zts.length) {
      zt = '<div class="q-point-row"><span class="q-point-k">' + t('真题', 'Past tests') + '</span><span>' + zts.map(function (z, i) {
        var zm = +z.last.slice(5), zy = z.last.slice(0, 4), href = '/' + (EN ? '' : 'zh/') + 'jlpt-' + z.lv.toLowerCase() + '-past-exam-grammar/';
        var of = z.of ? t('（统计的 ' + z.of + ' 场里）', ' (of the ' + z.of + ' tests counted)') : '';
        var txt = i === 0
          ? t(z.lv + ' 真题考过 ' + z.n + ' 次' + of + '，最近一次 ' + zy + ' 年 ' + zm + ' 月', 'On the real ' + z.lv + ' test ' + (z.n === 1 ? 'once' : z.n + ' times') + of + ', most recently ' + (zm === 7 ? 'July' : 'December') + ' ' + zy)
          : t(z.lv + ' 考过 ' + z.n + ' 次' + of, z.lv + ' ' + (z.n === 1 ? 'once' : z.n + ' times') + of);
        return '<a href="' + href + '">' + txt + '</a>';
      }).join(' · ') + '</span></div>';
    }
    if (main) {
      var p = D.refs[main];
      h += '<div class="q-point"><div class="q-point-h"><b>' + ICO_BOOK + esc(EN ? p.en : p.zh) + '</b>' + pointLink(p, t('回课文看这个语法 →', 'Read it in the lesson →')) + '</div>' +
        (p.conj ? '<div class="q-point-row"><span class="q-point-k">' + t('接续', 'Form') + '</span><span>' + (EN ? p.conj.en : p.conj.zh).map(esc).join('<br>') + '</span></div>' : '') +
        (p.ex ? '<div class="q-point-row"><span class="q-point-k">' + t('例句', 'Example') + '</span><span><span lang="ja">' + p.ex.ja + '</span>' + ((EN ? p.ex.en : p.ex.zh) ? '<br><span class="q-muted">' + esc(EN ? p.ex.en : p.ex.zh) + '</span>' : '') + '</span></div>' : '') +
        zt + '</div>';
    } else if (zt) h += '<div class="q-point">' + zt + '</div>';
    var rest = refs.filter(function (r) { return r !== main; });
    if (rest.length) h += '<p class="q-refs">' + rest.map(function (r) { var p = D.refs[r]; return ICO_BOOK + pointLink(p, esc(EN ? p.en : p.zh)); }).join(' · ') + '</p>';
    return h;
  }
  function kjHtml(q, passages) {
    var say = q.sa ? ' <button class="q-say" data-act="say" data-k="' + q.sa + '" aria-label="' + t('听这句', 'Play this sentence') + '" title="' + t('听这句', 'Play this sentence') + '">🔊</button>' : '';
    var h = q.kj ? '<p class="q-full q-kj" lang="ja"><span class="q-kj-label">' + t('汉字写法', 'In kanji') + '</span>' + glue(q.kj, say) + '</p>' : q.full ? '<p class="q-full" lang="ja">' + glue(q.full, say) + '</p>' : '';
    return h;
  }
  // The 🔊 stays on the line of the sentence's last character (usually 。): a
  // long sentence used to leave the button alone on a line of its own.
  function glue(html, say) {
    if (!say) return html;
    var m = /(<ruby>(?:(?!<ruby>)[\s\S])*?<\/ruby>|[^<>\s])$/.exec(html);
    return m ? html.slice(0, m.index) + '<span class="q-nb">' + m[1] + say.replace(/^ /, '\u00a0') + '</span>' : html + say;
  }
  // The whole text in kanji and its translation, folded, after the explanation.
  // Shown once per passage (under its last question); withTr false where the
  // translation is already on screen (mock review shows it with the text).
  // A translation, one <p> per line of the original; a blank line becomes a wider gap.
  function trHtml(o) {
    var gap = false;
    return '<div class="q-trtext" lang="' + (EN ? 'en' : 'zh-CN') + '">' + bi(o).split('\n').map(function (line) {
      if (!line.trim()) { gap = true; return ''; }
      var p = '<p' + (gap ? ' class="q-gap"' : '') + '>' + esc(line) + '</p>'; gap = false; return p;
    }).join('') + '</div>';
  }
  function wholeHtml(q, passages, withTr) {
    var P = q.passage && passages && passages[q.passage];
    if (!P) return '';
    var h = '';
    if (P.kj) h += '<details class="q-tr"><summary>' + t('全文汉字写法', 'The text in kanji') + '</summary><div class="q-passage" lang="ja">' + textHtml(P.kj) + '</div></details>';
    if (withTr !== false && P.tr && !isCk(q)) h += '<details class="q-tr"><summary>' + t('全文翻译', 'Translation of the text') + '</summary>' + trHtml(P.tr) + '</details>';
    return h ? '<div class="q-whole">' + h + '</div>' : '';
  }
  function passageHtml(q) {
    if (!q.passage) return '';
    var P = D.passages[q.passage];
    var out = textHtml(P.html);
    out = out.replace(/\[\[(\d+)\]\]/g, function (m, n) { return '<span class="q-pblank' + (+n === q.blank ? ' q-pblank-on' : '') + '" data-n="' + n + '">' + n + '</span>'; });
    return sideBtn() + (P.intro ? '<p class="q-intro" lang="ja">' + P.intro + '</p>' : '') + '<div class="q-passage" lang="ja">' + out + '</div>';
  }
  function table(rows) {
    return '<div class="table-scroll"><table class="q-table">' + rows.map(function (r, i) {
      var tag = i === 0 ? 'th' : 'td';
      return '<tr>' + r.map(function (c) { return '<' + tag + '>' + c.trim() + '</' + tag + '>'; }).join('') + '</tr>';
    }).join('') + '</table></div>';
  }
  // The stem as a finished sentence: the blank filled, the kana spelled in kanji (表記), the
  // reading beside the underlined word (漢字読み); for 用法 the right option is the sentence.
  function stemSent(q) {
    if (q.passage || isCk(q) || !q.stem || q.type === 'narabe' || q.type === 'bunshou') return '';
    var a = q.options[q.answer], h;
    if (q.type === 'youhou') h = a;
    else if (/（　）/.test(q.stem)) h = q.stem.replace(/（　）/, '<b class="q-fill">' + a + '</b>');
    else if (q.type === 'hyouki') h = q.stem.replace(/<u>[^<]*<\/u>/, '<u>' + a + '</u>');
    else if (q.type === 'kanji') h = q.stem.replace(/(<u>[^<]*<\/u>)/, '$1<span class="q-muted">（' + a + '）</span>');
    else if (/<u>/.test(q.stem)) h = q.stem;
    else return '';
    return '<p class="q-full" lang="ja">' + h.replace(/\n/g, '<br>') + '</p>';
  }
  function stemHtml(q) {
    if (q.type === 'bunshou') return '<span class="q-pblank">' + q.blank + '</span> ' + t('处应填入什么？', 'What goes in this blank?');
    if (!q.stem) return q.q;
    var k = 0;
    return q.stem.replace(/\n/g, '<br>')
      .replace(/（　）/, '<span class="q-blank">（　）</span>')
      .replace(/\[(_|★)\]/g, function (m, s) { var i = k++; return '<button class="q-slot' + (s === '★' ? ' q-star' : '') + '" data-act="slot" data-k="' + i + '" aria-label="' + (s === '★' ? '★' : t('空格', 'blank')) + ' ' + (i + 1) + '">' + (s === '★' ? '★' : '') + '</button>'; });
  }

  function fillSlots() {
    var slots = app.querySelectorAll('.q-slot'), pieces = app.querySelectorAll('.q-piece');
    var used = {};
    cur.picked.forEach(function (p, k) {
      slots[k].innerHTML = p === null ? (slots[k].classList.contains('q-star') ? '★' : '') : cur.q.options[p];
      slots[k].classList.toggle('q-filled', p !== null);
      if (p !== null) used[p] = 1;
    });
    for (var i = 0; i < pieces.length; i++) pieces[i].disabled = !!used[+pieces[i].getAttribute('data-i')];
    var btn = app.querySelector('[data-act="submit"]');
    if (btn) btn.disabled = cur.picked.indexOf(null) >= 0;
  }
