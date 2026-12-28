
  /* ── 🤖 AI 讲解: hand the answered question to the AI panel (ai-assistant.js) ──
   * Only after answering (in a mock test: only in the review after submitting).
   * The context is plain text: passage, question, options, the right answer,
   * the reader's choice, the fixed explanation and the linked lesson section
   * (fetched from the lesson page). Nothing time- or reader-specific goes in,
   * so the same question + choice is the same request and can come from cache. */
  // A quiet row near the end of the feedback (AI is used on ~2% of answers):
  // two small secondary buttons and a short hint.
  // Right under the explanation, as a tinted bar: GA after 11/13 showed that a
  // small row at the bottom of the answer screen was close to never clicked
  // (13–15 readers a day before, 2 after). ok = the reader answered right.
  // top: after a wrong answer the bar sits right under the verdict and asks
  // about the reader's own pick (A/B aiq, launched 2026-11-19: readers asking
  // the AI among those answering 4.9 % → 29 %); `top` is that question.
  function plainJa(html) {
    var d = document.createElement('div');
    d.innerHTML = String(html || '').replace(/<br\s*\/?>/g, '\n').replace(/<<([^<>]+)>>/g, '「$1」');
    d.querySelectorAll('rt, rp').forEach(function (n) { n.remove(); });
    d.querySelectorAll('u, .q-ul').forEach(function (n) { n.textContent = '「' + n.textContent + '」'; });
    return d.textContent.trim();
  }
  var lessonText = {};
  function refText(ref) {
    var p = D.refs && D.refs[ref];
    if (!p) return Promise.resolve('');
    var key = p.lesson + '#' + p.slug;
    if (lessonText[key] != null) return Promise.resolve(lessonText[key]);
    return fetch(LESSON_BASE + p.lesson + '/').then(function (r) { return r.text(); }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html'), h = doc.getElementById(p.slug), out = [];
      if (h && /^H[23]$/.test(h.tagName)) {
        for (var n = h; n && !(n !== h && n.tagName === h.tagName); n = n.nextElementSibling) {
          n.querySelectorAll('rt, rp, .speak-btn, .gp-acts, .gp-end, .quiz-link, script').forEach(function (x) { x.remove(); });
          out.push(n.textContent.replace(/[ \t]+/g, ' ').trim());
        }
      }
      return (lessonText[key] = out.join('\n').replace(/\n{2,}/g, '\n').slice(0, 6000));
    }).catch(function () { return (lessonText[key] = ''); });
  }
  function aiExplain(q, choice, guess, typeJa, passages, mode) {
    var L = [], P = q.passage && passages && passages[q.passage];
    L.push(t('【级别】', '[Level]') + ' JLPT ' + LEVEL);
    if (P) L.push(t('【文章】', '[Text]') + '\n' + plainJa((P.intro ? P.intro + '<br>' : '') + P.html).replace(/\[\[(\d+)\]\]/g, '（$1）'));
    if (q.ck) L.push(t('【听力原文】', '[Transcript]') + '\n' + ckPlain(q));
    L.push(t('【题型】', '[Question type]') + ' ' + typeJa + (q.ck ? t('（听力）', ' (listening)') : ''));
    L.push(t('【题目】', '[Question]') + ' ' + (q.ck ? plainJa(q.ck.question || '') || t('听一句话，选出合适的回应', 'pick the right reply to the line') : q.type === 'bunshou' ? t('文章里的空格 ', 'blank ') + q.blank : plainJa(q.stem || q.q).replace(/\[_\]/g, '＿＿').replace(/\[★\]/g, '＿★＿')));
    L.push(t('【选项】', '[Options]') + '\n' + shownOf(q).map(function (i, k) { return (k + 1) + '. ' + plainJa(q.options[i]); }).join('\n'));
    if (q.type === 'narabe') L.push(t('【正确顺序】', '[Correct order]') + ' ' + q.order.map(function (i) { return plainJa(q.options[i]); }).join(' / '));
    L.push(t('【正确答案】', '[Correct answer]') + ' ' + numOf(q, q.answer) + '. ' + plainJa(q.options[q.answer]));
    L.push(t('【学习者选的】', '[Learner chose]') + ' ' + (choice == null ? t('没答', 'no answer') : numOf(q, choice) + '. ' + plainJa(q.options[choice])) + (guess ? t('（标了"猜的"）', ' (marked as a guess)') : ''));
    if (q.full) L.push(t('【完整句子】', '[Full sentence]') + ' ' + plainJa(q.full));
    L.push(t('【固定解析】', '[Explanation]') + ' ' + bi(q.why) + (q.wrong ? '\n' + shownOf(q).map(function (i, k) { var w = q.wrong[i]; return w ? (k + 1) + '. ' + bi(w) : ''; }).filter(Boolean).join('\n') : ''));
    var ok = choice === q.answer, n = numOf(q, q.answer), mine = choice == null ? '' : numOf(q, choice) + '「' + plainJa(q.options[choice]) + '」';
    // What shows in the chat: one plain line. How to explain goes to the model
    // with the question (【讲解要求】), so the bubble doesn't show instructions.
    var prompt = choice == null ? t('这题我不会，帮我讲讲。', 'I didn’t know this one — explain it, please.')
      : !ok ? t('我选了 ' + mine + '，正确答案是 ' + n + '，帮我讲讲。', 'I chose ' + mine + '; the answer is ' + n + '. Explain, please.')
      : guess ? t('这题我是猜对的，帮我讲讲。', 'I got this right by guessing — explain it, please.')
      : t('这题我答对了，帮我确认一下思路。', 'I got this right — check my reasoning, please.');
    var focus = {
      kanji: t('读音的关键点：我选的读音错在浊音、长音、促音、拗音，还是音读训读搞混', 'the reading: whether mine goes wrong on voicing, long vowels, small っ/ゃゅょ, or on/kun'),
      hyouki: t('形近或同音汉字各自的意思，为什么这个词用这个字', 'what each look-alike / same-sound kanji means and why this word uses this one'),
      gokeisei: t('这个词缀的意思和它常接的词', 'what the affix means and what it usually attaches to'),
      bunmyaku: t('句子里决定答案的线索和常见搭配', 'the clue in the sentence and the usual collocations'),
      iikae: t('划线部分的意思，为什么正确选项和它等价', 'what the underlined part means and why the answer is equivalent'),
      youhou: t('这个词的正确用法，错误句子分别错在哪', 'how the word is really used and what is wrong in each other sentence'),
      bunpou: t('正确答案的接续和意思，和其他选项在意思、接续、语气上的区别', 'how the answer attaches and what it means, versus the others on meaning, attachment and tone'),
      narabe: t('哪些片段因为接续必须连在一起，由此排出顺序，★ 为什么是这个', 'which pieces must join because of how they attach, the order that follows, and why ★ is this piece'),
      bunshou: t('空格前后的逻辑关系（转折、因果、举例、总结等）', 'the logic around the blank (contrast, cause, example, summary…)'),
      kadai: t('对话里决定答案的那句（引用日语原文），每个错误选项是哪种陷阱（已经做了、别人负责、改到以后、提到了但不是问的那一点）', 'the line of the dialogue that settles it (quoted in Japanese), and the trap in each other option (already done, someone else does it, moved to later, mentioned but not what was asked)'),
      point: t('对话里给出答案的那句（引用日语原文），说话人否定了哪个表面理由，每个错误选项是哪种陷阱', 'the line that gives the answer (quoted in Japanese), which surface reason the speaker rejects, and the trap in each other option'),
      hatsuwa: t('这个场景里说话人想做什么，正确的说法为什么合适，其他说法错在立场、时机还是意图', 'what the speaker wants to do in this scene, why the right phrase fits, and whether each other one is wrong on who says it, timing or intent'),
      sokuji: t('这句话的真正意图，正确回应为什么自然，其他回应错在哪（照搬关键词、时态、答非所问、时机）', 'what the line really means, why the right reply is natural, and what is wrong with each other one (echoing a word, tense, answering a different question, timing)')
    }[q.type] || t('引用文章里给出答案的那一句（日语原文），其他选项各是哪种陷阱（文中没说 / 说反了 / 只对一半）', 'the sentence of the text that gives the answer (quoted in Japanese), and the trap in each other option (not in the text / the opposite / half right)');
    var rule = t('不要表格、不要标题、不要 emoji，不要复述题目和固定解析。', ' No tables, headings or emoji; don’t restate the question or the fixed explanation.');
    var how = t('先一句话给结论。再逐个讲选项，每个一行：这个词或形式 — 意思，放进这句为什么对或不对（汉字词后面注读音，如 昨夜（ゆうべ）；假名写的词有常用汉字就写出来，如 ゆうべ（昨夜）；没有汉字的不加括号）。重点讲' + focus + '。然后补 1 个和正确答案有关、本级别常用的搭配或例句（附翻译）。最后一句说下次怎么快速判断。共 150–250 字，可以用短列表。',
      'Start with a one-line conclusion. Then each option on its own line: the word or form — meaning, and why it does or doesn’t fit here (kanji words get their reading, e.g. 昨夜（ゆうべ）; kana words that have a common kanji spelling get it, e.g. ゆうべ（昨夜）; otherwise no brackets). Focus on ' + focus + '. Then one common collocation or example at this level related to the answer (with translation). End with one line on how to spot it next time. 100–180 words; short lists are fine.') + rule;
    if (mode === 'parse') {
      prompt = t('帮我拆解这个句子。', 'Break down the sentence for me.');
      how = (q.ck ? t('拆解对话里决定答案的那一两句。', 'Break down the one or two lines of the dialogue the answer turns on. ') : q.passage ? t('拆解文章里和这道题有关的那一两句。', 'Break down the one or two sentences of the text this question turns on. ') : t('拆解这道题的完整句子。', 'Break down this question’s full sentence. ')) +
        t('每个意群一行：日语（汉字注读音）— 意思，动词写原形和变形名称；变形要写带汉字的形式再注读音，如 引いた（ひいた），有音便或不规则变化时用半句话说明规则（如 く → いた）；并用半句话说明这里为什么用这个形（意思上的原因，或后面的词要求的接续，如「ので」前接普通形，事情已经发生所以用た形）；关键语法加粗并说明它在句中的作用。标点符号不单独成行，日语原文不加引号。最后一行给自然的翻译。', 'One line per chunk: Japanese (reading) — meaning; verbs with dictionary form and the form’s name; write the inflected form with its kanji and then the reading, e.g. 引いた（ひいた）, and where there is a sound change or an irregular form say the rule in a few words (e.g. く → いた); and say in a few words why this form is used here (the meaning, or what the following word requires — e.g. ので takes the plain form, and the event has already happened, hence the た-form); key grammar in bold with what it does here. No line for punctuation alone, no quotation marks around the Japanese. Last line: a natural translation.') + rule;
    }
    L.push(t('【讲解要求】', '[How to explain]') + ' ' + how);
    track('quiz_ai', { id: q.id, ok: ok, guess: !!guess, mode: mode || 'why' });
    Promise.all((q.refs || []).filter(function (r) { return !/#vocab$/.test(r); }).slice(0, 2).map(refText)).then(function (secs) {
      secs = secs.filter(Boolean);
      if (secs.length) L.push(t('【对应课文】', '[Lesson section]') + '\n' + secs.join('\n---\n'));
      window.jpAI.explain(L.join('\n\n'), prompt, q.id);
    });
  }

  function submit(choice) {
    if (cur.done) return;
    cur.done = true;
    var q = cur.q, ms = Date.now() - cur.start;
    var ok = record(q, choice, cur.guess, ms);
    S.session.res.push({ id: q.id, c: choice, ok: ok, g: cur.guess, ms: ms, p: q.type === 'narabe' ? cur.picked.slice() : undefined });
    S.session.i++;
    save();
    feedback(q, choice, ok);
  }

  // Why — the answer, the reader's own pick, the other options (a reading question: its own parts) —
  // and the finished sentence. One block for the practice answer area and the mock test's review.
  // miss = the 为什么错了 row, if any.
  function whySecs(q, choice, ok, miss) {
    var sent = (kjHtml(q) || stemSent(q)) + trLine(q);
    var rows = q.type === 'narabe' ? [] : shownOf(q).map(function (i) { var w = q.wrong[i]; return w ? { i: i, w: w } : null; }).filter(Boolean);
    var mineRow = rows.filter(function (r) { return r.i === choice; })[0];
    var optB = function (i) { return '<b lang="ja">' + numOf(q, i) + ' ' + q.options[i] + okjOf(q, i) + '</b>'; };
    // A reading question has its own layout (aileen, 2026-12-18: "没有选项分析", "没有阅读理解的精髓"; her six
    // parts): the verdict · 题目解析 (the question in the reader's language, the answer, the reasoning) ·
    // 原文定位 (the evidence, with the paragraph it stands in) · 选项分析 (every option, open) · 相关知识.
    // No 阅读技巧 part: the only tip there is belongs to the kind of question, the same sentence under every one.
    var rd = !!q.passage && !isCk(q) && q.type !== 'bunshou', trq = rd && bi(q.tr), pn = rd ? paraOf(q) : 0;
    // A listening question is laid out like a reading one (2026-12-19): 题目解析 — the question, which was
    // only heard, and the reasoning · 录音定位 — the words the answer hangs on, each with a button that
    // plays that moment again · 选项分析 — every option, open. Its explanations all start with 依据 / 推理.
    var lq = isCk(q) && !!q.ck, lay = rd || lq;
    var h = '<div class="q-sec q-sec-why">';
    if (lay) {
      var ev = '', rest = [];
      String(bi(q.why) || '').split('\n').forEach(function (l) { var m = !ev && l.match(/^\s*(?:依据|Evidence)[：:]\s*(.+)$/); if (m) ev = m[1]; else if (l.trim()) rest.push(l); });
      // What was asked: a reading question stands above in Japanese, so its translation; a listening one was
      // only heard, so the Japanese and its translation (発話表現: the situation; 即時応答 has no question).
      var lk = lq && (q.type === 'hatsuwa' ? 'scene' : 'question'), lj = lk && q.ck[lk], lt = lk && ckTr(q)[lk];
      h += '<div class="q-sec-h">' + t('题目解析', 'The question') + '</div>' + (trq && typeof trq === 'string' ? '<p class="q-rdq">' + esc(trq) + '</p>' : '') +
        (lj ? '<p class="q-rdq q-ckq"><span lang="ja">' + lj + '</span>' + (lt ? '<small>' + esc(lt) + '</small>' : '') + '</p>' : '') +
        '<div class="q-okbox"><div class="q-box-k q-box-ok">' + t('正确答案 ', 'The answer: ') + ICO_OK + optB(q.answer) + '</div>' + whyHtml(rest.join('\n')) + '</div></div>';
      if (ev) h += '<div class="q-sec"><div class="q-sec-h">' + (lq ? t('录音定位', 'In the recording') : t('原文定位', 'In the text')) + (pn ? '<span class="q-para">' + t('第 ' + pn + ' 段', 'Paragraph ' + pn) + '</span>' : '') + '</div><p class="q-rdq" lang="ja">' + ex(ev) + '</p>' + (lq ? ckEvBtns(q, ev) : '') + '</div>';
      h += '<div class="q-sec"><div class="q-sec-h">' + t('选项分析', 'Each option') + '</div><ul class="q-wrong q-optall">' + shownOf(q).map(function (i) {
          var w = q.wrong[i], tag = i === q.answer ? '<span class="q-otag q-otag-ok">' + t('正确', 'Correct') + '</span>' : i === choice ? '<span class="q-otag q-otag-bad">' + (WQL ? t('上次错选', 'Your last wrong pick') : t('你的答案', 'Your answer')) + '</span>' : '';
          return '<li class="' + (i === q.answer ? 'q-o-ok' : i === choice ? 'q-o-mine' : '') + '">' + (i === q.answer ? ICO_OK : i === choice ? ICO_NO : '') + optB(i) + tag + (w ? '<div>' + ex(w) + '</div>' : '') + '</li>';
        }).join('') + '</ul>';
      rows = []; mineRow = null;
    }
    var mineI = lay ? (choice != null && choice !== q.answer ? choice : -1) : mineRow ? mineRow.i : -1;
    if (!lay) h += '<div class="q-okbox"><div class="q-box-k q-box-ok">' + (q.type === 'narabe' ? t('为什么这样排', 'Why this order') : t('正确答案 ', 'The answer: ') + ICO_OK + optB(q.answer)) + '</div>' + whyHtml(q.why) + '</div>';
    if (mineRow) h += '<div class="q-minebox"><div class="q-box-k">' + (WQL ? t('上次错选 ', 'Your last wrong pick: ') : t('你的答案 ', 'Your answer: ')) + ICO_NO + optB(mineRow.i) + '</div><div>' + ex(mineRow.w) + '</div></div>';
    rows = rows.filter(function (r) { return r !== mineRow; });
    // The other options folded, one tap to open (A/B fold, launched 2026-11-24).
    if (rows.length) h += '<details class="fd"><summary>' + t('其他选项解析', 'The other options') + '</summary><ul class="q-wrong">' + rows.map(function (r) { return '<li>' + optB(r.i) + ' — ' + ex(r.w) + '</li>'; }).join('') + '</ul></details>';
    h += (miss || '') + '</div>';
    if (sent && !lay) h += '<div class="q-sec"><div class="q-sec-h">' + t('句子', 'The sentence') + '</div><div class="q-sent">' + sent + '</div></div>';
    return { h: h, rd: rd, lq: lq, mineI: mineI, mineN: mineI < 0 ? 0 : numOf(q, mineI) };
  }
  // 问 AI and 拆解句子, as the first buttons of the row under an explanation (act 'ai', or 'm-ai' + the question's id in a mock review).
  function aiActs(act, k, ok, mineN) {   // mineN = the number of the reader's wrong pick on the screen, 0 = none
    if (!window.jpAI) return '';
    var at = ' data-act="' + act + '"' + (k ? ' data-k="' + k + '"' : '');
    return '<button class="q-btn q-act q-act-ai"' + at + '>' + ICO_BOT + ' ' + (ok ? t('AI 讲解', 'Explain with AI') : mineN ? t('问 AI：为什么不能选 ' + mineN, 'Ask AI: why not ' + mineN + '?') : t('问 AI：为什么选这个', 'Ask AI: why this answer?')) + '</button>' +
      '<button class="q-btn q-act"' + at + ' data-mode="parse">' + t('拆解句子', 'Break down the sentence') + '</button>';
  }
  // Words, the passage as a whole (whole = its questions are all answered), the grammar points.
  function moreSec(q, W, whole) {
    var more = wordsHtml(q) + (whole ? wholeHtml(q, D.passages) + passageWords(q) : '') + pointsHtml(q);
    return more ? '<div class="q-sec">' + (W.rd || W.lq ? '<div class="q-sec-h">' + t('相关知识', 'Words and the text') + '</div>' : '') + more + '</div>' : '';
  }
  function feedback(q, choice, ok) {
    var opts = root().querySelectorAll('.q-opt');
    for (var k = 0; k < opts.length; k++) {
      var i = +opts[k].getAttribute('data-i');
      opts[k].disabled = true;
      opts[k].classList.remove('q-picked');   // a passage's questions are picked first (blue), then marked right / wrong
      if (i === q.answer) opts[k].classList.add('q-ok');
      else if (i === choice) opts[k].classList.add('q-bad');
      if (okjOf(q, i)) opts[k].insertAdjacentHTML('beforeend', okjOf(q, i));
      if (q.spoken) opts[k].insertAdjacentHTML('beforeend', ckOptText(q, i));
      // 🔊 beside the option (not inside: the option button is disabled now).
      if (q.oa && q.oa[i] && !opts[k].parentNode.querySelector('.q-osay')) {
        opts[k].parentNode.classList.add('q-has-say');
        opts[k].insertAdjacentHTML('afterend', '<button class="q-say q-osay" data-act="say" data-k="' + q.oa[i] + '" aria-label="' + t('听这个选项', 'Play this option') + '" title="' + t('听这个选项', 'Play this option') + '">🔊</button>');
      }
    }
    if (q.spoken && opts.length) opts[0].closest('ol').classList.add('q-ck-shown');
    if (q.type === 'narabe') {
      app.querySelectorAll('.q-piece').forEach(function (b) { b.disabled = true; });
      // Keep the reader's own order in the blanks, each marked right or wrong
      // (the right order is spelled out below when it differs).
      var mine = cur.picked && cur.picked.every(function (p) { return p != null; }) ? cur.picked : null;
      app.querySelectorAll('.q-slot').forEach(function (b, k) {
        b.disabled = true;
        b.innerHTML = q.options[mine ? mine[k] : q.order[k]];
        b.classList.add('q-filled');
        if (mine) b.classList.add(mine[k] === q.order[k] ? 'q-ok' : 'q-bad');
        else if (b.classList.contains('q-star')) b.classList.add(ok ? 'q-ok' : 'q-bad');
      });
    } else {
      var blank = root().querySelector('.q-blank') || (curs ? app.querySelector('.q-pblank[data-n="' + q.blank + '"]') : app.querySelector('.q-pblank-on'));
      if (blank) { blank.innerHTML = '<span class="q-fill">' + q.options[q.answer] + '</span>'; blank.classList.add('q-filled'); }
    }
    var g = root().querySelector('[data-act="idk"]'); if (g) g.remove();
    var sb = root().querySelector('[data-act="submit"]'); if (sb) sb.remove();

    cur.choice = choice;
    // 不会 before answering; 其实是猜的 after a right answer (both go on the review list).
    // The verdict line: the verdict on the left, 其实是猜的 / ☆ on the right of the same line.
    // The heading of the answer area is the same after a right and a wrong answer (aileen, 2026-12-19:
    // the options above already say which it was; no status colour here). The result stays in the
    // markup for scripts (data-ok) and for a screen reader (the options' marks are CSS only).
    var h = '<div class="q-verdict q-vd-plain" data-ok="' + (ok ? 1 : 0) + '"><span class="q-vtext">' + t('答案解析', 'Explanation') +
      '<span class="visually-hidden">' + (ok ? t('（答对了）', ' (correct)') : choice == null ? t('（不会）', ' (didn’t know)') : t('（答错了）', ' (wrong)')) + '</span></span>' +
      '<span class="q-vtools">' + (ok ? '<button class="q-btn q-was-guess" data-act="was-guess">' + t('其实是猜的', 'I guessed') + '</button>' : '') + '</span></div>';
    if (q.type === 'narabe' && !ok) h += '<p class="q-order" lang="ja">' + t('正确顺序：', 'Right order: ') + q.order.map(function (i) { return q.options[i]; }).join(' → ') + '</p>';
    var wy = !ok && (whyRecord(q.id) || {}).y;
    var left = curs ? Object.keys(curs).filter(function (id) { return !curs[id].done; }) : [];
    // A recording with several questions: the transcript (it has every question
    // and its answer) once all of them are answered, under the last one.
    // After a miss the transcript stays folded: listen once more first, then read.
    var ckMiss = !ok || (curs && S.session.res.some(function (r) { return curs[r.id] && !r.ok; }));
    var script = isCk(q) && !left.length ? ckScript(q, ckMiss) : '';
    // The order of the answer area (2026-12-18, after aileen's review: it read as a pile of
    // coloured boxes): 1 the heading · 2 why — the answer first, then the reader's own pick (12-19),
    // the other options folded, the reason chips · 3 the sentence and its translation ·
    // 4 words, the passage, the grammar point · 5 what to do with it (AI, note, share, save).
    // Colour: green right, soft red wrong, ink blue for the one main action; the sections
    // are told apart by rules and space, not by backgrounds.
    // Vocabulary questions carry no finished sentence in their data (only its translation):
    // build it from the stem, so the Japanese stands above the Chinese (aileen, 2026-12-18).
    var W = whySecs(q, choice, ok, ok ? '' : missWhy(q, wy)), mineI = W.mineI;
    // A listening question: the analysis first, the transcript under it (it used to stand above the answer's reason).
    h += (W.lq ? '' : script) + '<div class="q-explain">' + W.h + (W.lq && script ? '<div class="q-sec q-sec-script">' + script + '</div>' : '');
    h += moreSec(q, W, !left.length);
    // One row of actions: the AI first (for a miss it names the reader's pick), then note / share / save.
    var ai = aiActs('ai', '', ok, W.mineN);
    h += '<div class="q-acts">' + ai + '<span class="q-acts-r">' + noteBtn(q) + quizShareBtn(q) + favBtn(q) + '</span></div>';
    // The tools under an explanation, one quiet row: notes (list opens below) · 这题有问题？
    h += '<div class="q-tools">' + notesMount(q, ok) + askLink(q.id, 'expl', t('在讨论区问这题', 'Ask about it on the board'));
    h += '<details class="q-report"><summary>⚑ ' + t('这题有问题？', 'Something wrong with this question?') + '</summary>' +
      [['answer', '答案不对', 'The answer is wrong'], ['two', '有两个对的', 'Two options work'], ['stem', '题目不通顺', 'The question reads badly'], ['other', '其他', 'Something else']]
        .map(function (r) { return '<button class="q-btn" data-act="report" data-k="' + r[0] + '">' + t(r[1], r[2]) + '</button>'; }).join(' ') +
      '<div class="q-report-more" hidden><textarea maxlength="1000" rows="3" placeholder="' + t('哪里不对？可以不写', 'What’s wrong? (optional)') + '"></textarea>' + (window.jpFeedback && window.jpFeedback.emailField ? window.jpFeedback.emailField() : '') +
      '<button class="q-btn q-btn-primary" data-act="report-send">' + t('提交', 'Send') + '</button></div></details></div></div>';
    var P = q.passage && D.passages[q.passage];
    if (!left.length && P && P.au) h += listenBtn(P.au);
    var past = cur.past;
    if (!left.length) h += '<div class="q-next"><button class="q-btn q-btn-primary q-btn-big" data-act="next"' + (past != null ? ' data-k="' + past + '"' : '') + '>' +
      (past != null && past >= S.session.i ? (S.session.i >= S.session.ids.length ? t('看结果', 'See results') : t('回到当前题', 'Back to where I was')) : S.session.i >= S.session.ids.length && past == null ? (WRONG && S.session.ids.length === 1 ? backTx() : t('看结果', 'See results')) : t('下一题', 'Next')) + ' →</button></div>';
    root().querySelector('.q-feedback').innerHTML = h;
    linkWords(root().querySelector('.q-feedback .q-sent .q-full'), q);
    if (wy) whyAfter(root().querySelector('.q-feedback .q-my'), q, wy, false);
    keepAiInView();
    if (left.length) cur = curs[left[0]];   // the keyboard moves on to the next question of the passage
  }

  // One line for a question in a list: the stem, blanks shown as ＿ / ★.
  function sumLabel(q) {
    if (isCk(q)) return ICO_EAR + (q.type === 'hatsuwa' ? q.ck.scene : q.ck.question || (q.ck.lines[0] || [])[1] || '');
    return q.type === 'bunshou' ? '<span class="q-pblank">' + q.blank + '</span> ' + D.passages[q.passage].html.split('\n')[0].slice(0, 60) + '…' : stemHtml(q).replace(/<button[^>]*>(★)?<\/button>/g, function (m, st) { return st ? '★' : '＿'; });
  }

  function grpOf(q) { return D.types[q.type] ? D.types[q.type].g : ''; }
