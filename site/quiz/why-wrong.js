  // ─── 为什么错了 (2026-11-25) ───
  // 16 readers opened the note box under a miss in two days and none wrote;
  // one-tap marks (生词本, 已掌握, 其实是猜的) do get used. So a miss asks for
  // the reason in one tap, kept on the answer (S.answers[id][last].y; a mock
  // answer's .y), and offers a note started with it. Keys are stored and
  // synced: short, never renamed. Up to 5 per kind of question.
  var WHY_SLIP = ['slip', '粗心看错', 'Misread it'], WHY_GUESS = ['guess', '猜的', 'Guessed'];
  var WHY = {
    grammar: [['new', '这个语法没学过', 'Not learned yet'], ['mix', '和别的语法搞混了', 'Mixed it up with another'], ['conj', '接续/变形不会', 'Form / conjugation'], WHY_SLIP, WHY_GUESS],
    vocab: [['word', '不认识这个词', 'Didn’t know the word'], ['spell', '认识但读音或写法记错', 'Wrong reading / spelling'], ['syn', '近义词分不清', 'Similar words'], WHY_SLIP, WHY_GUESS],
    reading: [['word', '有词不认识', 'Unknown words'], ['sent', '没读懂句子', 'Lost in a sentence'], ['find', '没找到依据', 'Couldn’t find it in the text'], ['time', '时间不够', 'Out of time'], WHY_GUESS],
    listening: [['hear', '没听清', 'Didn’t catch it'], ['vocab', '听清了但有词不懂', 'Heard it, unknown word'], ['ask', '没抓住问的是什么', 'Missed the question'], ['mem', '记不住细节', 'Lost the details'], WHY_GUESS]
  };
  // Short names for the review list tags and the analysis, where kinds mix.
  var WHY_SHORT = { new: ['没学过', 'Not learned yet'], mix: ['语法搞混', 'Mixed up patterns'], conj: ['接续/变形', 'Form / conjugation'], slip: ['粗心', 'Misread'], guess: ['猜的', 'Guessed'],
    word: ['生词', 'Unknown words'], spell: ['读音/写法记错', 'Reading / spelling'], syn: ['近义词', 'Similar words'], sent: ['没读懂句子', 'Sentence not understood'], find: ['没找到依据', 'Couldn’t find it in the text'],
    time: ['时间不够', 'Out of time'], hear: ['没听清', 'Didn’t catch it'], vocab: ['听到生词', 'Unknown word heard'], ask: ['没抓住问题', 'Missed the question'], mem: ['记不住细节', 'Details'] };
  var WHY_GROUP = { moji: 'vocab', bunpou: 'grammar', dokkai: 'reading', choukai: 'listening' };
  function whyCat(q) { var ty = q && D && D.types && D.types[q.type]; return ty ? WHY_GROUP[ty.g] || null : null; }
  function whyLabel(q, y) { var r = (WHY[whyCat(q)] || []).filter(function (x) { return x[0] === y; })[0]; return r ? t(r[1], r[2]) : WHY_SHORT[y] ? t(WHY_SHORT[y][0], WHY_SHORT[y][1]) : ''; }
  function whyTag(y) { return y && WHY_SHORT[y] ? '<span class="q-ytag">' + t(WHY_SHORT[y][0], WHY_SHORT[y][1]) + '</span> ' : ''; }
  // The row under the verdict of a miss; y = the reason already picked (re-shown answers, mock review).
  function missWhy(q, y) {
    var cat = whyCat(q);
    if (!cat) return '';
    return '<div class="q-my' + (y ? ' q-my-done' : '') + '" data-q="' + q.id + '"><span class="q-my-k">' + (y ? t('错因', 'Why') : t('记录错因', 'Why you missed it')) + '</span>' +
      WHY[cat].map(function (r) { return '<button class="q-btn q-my-b" data-act="miss-why" data-k="' + r[0] + '" aria-pressed="' + (r[0] === y) + '">' + t(r[1], r[2]) + '</button>'; }).join('') +
      '<button class="q-link q-my-chg" data-act="miss-why-chg">' + t('改', 'Change') + '</button><div class="q-my-after"></div></div>';
  }
  // The answer record that a reason goes on: the last practice answer, or the
  // mock answer in the stored attempt (M.att may be a copy from before a sync).
  function whyRecord(id, make) {
    if (!MOCK) { var a = S.answers[id] || []; if (WQL) a = a.filter(function (x) { return !x.ok; }); return a.length ? a[a.length - 1] : null; }   // 错题本 shows the last miss
    if (!M || !M.att) return null;
    var att = (mstate(M.set.id).attempts || []).filter(function (x) { return x.start === M.att.start; })[0] || M.att;
    if (!att.answers[id] && make) att.answers[id] = { c: null };
    return att.answers[id] || null;
  }
  function missWhyPick(el) {
    var row = el.closest('.q-my'), id = row.getAttribute('data-q'), q = Q[id], y = el.getAttribute('data-k'), rec = whyRecord(id, true);
    if (!q || !rec) return;
    var prev = rec.y;
    rec.y = y;
    if (MOCK && M.att.answers[id] !== rec) M.att.answers[id] = rec;   // M.att a stale copy: keep the review in step
    save();
    track('miss_why', { y: y, type: q.type, level: LEVEL, id: id, re: prev ? 1 : 0 });
    row.querySelectorAll('.q-my-b').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); });
    row.classList.add('q-my-done');
    row.querySelector('.q-my-k').textContent = t('错因', 'Why');
    whyAfter(row, q, y, true);
  }
  // What follows a reason: the words to save (unknown word), the lesson
  // section (grammar), then a note started with the reason. act: just picked
  // (open the word lists and bring them into view), not re-shown.
  function whyAfter(row, q, y, act) {
    var box = row.querySelector('.q-my-after'), h = '';
    if (y === 'word' || y === 'vocab') {
      // Reading / listening words sit under the passage's last question or in the transcript.
      var card = row.closest('.q-card, .wq-b') || app, scope = q.passage || isCk(q) ? card : row.closest('.q-feedback') || card;
      var lists = [].slice.call(scope.querySelectorAll('.q-words'));
      if (lists.length) {
        h += '<p class="q-my-line q-muted">' + (HOVER ? t('生词已展开：点一下词加入生词本，鼠标停留看意思', 'Words opened: click one to add it to your word list, hover for its meaning') : t('生词已展开：点词看意思、加入生词本', 'Words opened: tap one for its meaning and to save it')) + '</p>';
        if (act) {
          lists.forEach(function (l) { for (var d = l; d && d !== card; d = d.parentNode) if (d.tagName === 'DETAILS') d.open = true; });
          setTimeout(function () { (scope.querySelector('.q-sent .q-w') || lists[0]).scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 30);
        }
      } else if (q.wd || q.wde) h += wordChips(q.wd, q.wde, q.id, t('生词', 'Words') + ' <span class="q-muted">' + t('点词加入生词本', 'tap to save') + '</span>');
    }
    if (y === 'new' || y === 'mix' || y === 'conj') {
      // No map from grammar points to the comparison guides yet, so the lesson only (its 辨析 part for mix).
      var refs = (q.refs || []).filter(function (r) { return !/#vocab$/.test(r) && D.refs && D.refs[r]; }).slice(0, 2);
      if (refs.length) h += '<p class="q-my-line">' + refs.map(function (r) { var p = D.refs[r]; return ICO_BOOK + (y === 'mix' ? t('回课文看辨析：', 'Compare in the lesson: ') : t('回课文看：', 'Read it in the lesson: ') ) + pointLink(p, esc(EN ? p.en : p.zh)); }).join('<br>') + '</p>';
    }
    // Only with the notes script (build.js NOTES_SRC) and one new enough to have compose().
    if (window.jpNotes && window.jpNotes.compose && /^[a-z0-9][a-z0-9-]{2,40}$/.test(q.id)) h += '<p class="q-my-line"><button class="q-btn q-btn-sm q-my-note" data-act="miss-note" data-k="' + y + '">✎ ' + t('记一句笔记', 'Add a note') + '</button></p>';
    box.innerHTML = h;
  }
  // The note: the question's block under the explanation, or (mock review,
  // which has none) one added under this row; its editor starts with the reason.
  function missNote(el) {
    var row = el.closest('.q-my'), id = row.getAttribute('data-q'), q = Q[id], y = el.getAttribute('data-k');
    var scope = row.closest('.q-feedback') || row.closest('.q-revcard') || app, nb = scope.querySelector('.jp-nt[data-nt="q:' + id + '"]');
    if (!nb) { nb = document.createElement('div'); nb.className = 'jp-nt'; nb.setAttribute('data-nt', 'q:' + id); nb.setAttribute('data-nt-miss', '1'); row.parentNode.insertBefore(nb, row.nextSibling); }
    track('miss_note', { y: y, type: q ? q.type : '', level: LEVEL, id: id });
    window.jpNotes.compose(nb, t('错因：', 'Why I missed it: ') + whyLabel(q, y) + t(' —— ', ' — '), 'why');
  }
  function favBtn(q) { var on = isFav(q.id), l = on ? t('已收藏', 'Saved') : t('收藏', 'Save'); return '<button class="q-btn q-fav" data-act="fav" data-k="' + q.id + '" aria-pressed="' + on + '" aria-label="' + t('收藏', 'Save') + '" title="' + l + '"><span aria-hidden="true">' + (on ? '★' : '☆') + '</span><span class="q-fav-l">' + l + '</span></button>'; }
