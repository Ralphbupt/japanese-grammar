// Reader survey (/survey/, 2026-12-03): what readers study for, use, want, and would pay for
// (AI speaking practice, lesson videos, a podcast). Answers go to the AI relay
// (POST ai.jpnotes.dev/survey → D1 jpnotes-feedback, table survey); keys and values must
// match SURVEY in ~/jpnotes-ops/worker/src/index.js. Read on admin.jpnotes.dev → 反馈.
// The invite card under finished practice sets lives in settings-modal.js.
(function () {
  var root = document.getElementById('survey-app');
  if (!root) return;
  var EN = document.documentElement.getAttribute('data-force-lang') === 'en';
  function t(zh, en) { return EN ? en : zh; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ga(n, p) { if (window.gaEvent) window.gaEvent(n, p || {}); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var URL_ = /[?&]ai=local\b/.test(location.search) ? 'http://localhost:8787/survey' : 'https://ai.jpnotes.dev/survey';

  // [key, type, question zh, en, options [[value, zh, en]], max picks, shown-when]
  var Q = [
    ['goal', 'multi', '你学日语主要为了什么？', 'Why are you learning Japanese?', [['exam', '考 JLPT', 'The JLPT'], ['life', '在日本生活', 'Living in Japan'], ['work', '工作', 'Work'], ['fun', '兴趣（动漫、游戏、音乐…）', 'Fun (anime, games, music…)'], ['travel', '旅行', 'Travel'], ['other', '其他', 'Something else']]],
    ['level', 'single', '你现在大概是什么水平？', 'Roughly what level are you?', [['n5', 'N5', 'N5'], ['n4', 'N4', 'N4'], ['n3', 'N3', 'N3'], ['n2', 'N2', 'N2'], ['n1', 'N1', 'N1'], ['above', '已过 N1', 'Past N1'], ['none', '刚开始', 'Just starting']]],
    ['source', 'single', '你是怎么知道本站的？', 'How did you find this site?', [['google', 'Google 等搜索', 'Google or another search engine'], ['ai', 'ChatGPT 等 AI', 'ChatGPT or another AI'], ['xhs', '小红书', 'Xiaohongshu (RED)'], ['friend', '朋友推荐', 'A friend'], ['other', '其他', 'Somewhere else']]],
    ['improve', 'multi', '你最想提高哪两项？', 'Which two skills do you most want to improve?', [['listen', '听', 'Listening'], ['speak', '说', 'Speaking'], ['read', '读', 'Reading'], ['write', '写', 'Writing'], ['vocab', '词汇', 'Vocabulary'], ['grammar', '语法', 'Grammar']], 2],
    ['spend', 'single', '你现在每月在学日语上大概花多少钱？', 'About how much do you spend on learning Japanese a month?', [['0', '不花钱', 'Nothing'], ['s1', '50 元以内', 'Under $7'], ['s2', '50–200 元', '$7–30'], ['s3', '200–500 元', '$30–70'], ['s4', '500 元以上', 'Over $70']]],
    ['speak', 'single', '如果有「AI 口语陪练」——按你的级别和场景（便利店、面试、区役所…）用日语对话，结束后逐句讲评——你每月最多愿意付多少？', 'If there were AI speaking practice — talk in Japanese at your level, in everyday scenes (a shop, an interview, the city office…), with feedback on every sentence afterwards — what is the most you would pay a month?', [['no', '不会付钱', 'I wouldn’t pay'], ['p3', '约 20 元', 'About $3'], ['p5', '约 35 元', 'About $5'], ['p9', '约 65 元', 'About $9'], ['p15', '100 元以上', '$15 or more']]],
    ['video', 'single', '如果每课有一集讲解视频，你会看吗？', 'If each lesson had a video explaining it, would you watch?', [['often', '会经常看', 'Often'], ['some', '偶尔看', 'Sometimes'], ['no', '不看', 'No']]],
    ['videoWhere', 'multi', '在哪里看？', 'Where?', [['youtube', 'YouTube', 'YouTube'], ['bilibili', 'B 站', 'Bilibili'], ['site', '就在本站', 'Here on the site'], ['other', '其他', 'Elsewhere']], 4, function (a) { return a.video && a.video !== 'no'; }],
    ['videoLen', 'single', '一集多长合适？', 'How long should one be?', [['l5', '5 分钟以内', 'Under 5 min'], ['l10', '5–10 分钟', '5–10 min'], ['l20', '10–20 分钟', '10–20 min']], 0, function (a) { return a.video && a.video !== 'no'; }],
    ['pod', 'single', '学日语的播客（边走路边听那种）你会听吗？', 'Would you listen to a Japanese-learning podcast (on a walk, on the train)?', [['often', '会经常听', 'Often'], ['some', '偶尔听', 'Sometimes'], ['no', '不听', 'No']]],
    ['podKind', 'multi', '想听什么内容？', 'What would you want in it?', [['grammar', '语法讲解', 'Grammar explained'], ['news', '简单日语新闻', 'News in easy Japanese'], ['talk', '日常对话', 'Everyday conversations'], ['exam', '考试技巧', 'Exam tips'], ['life', '在日本生活', 'Life in Japan']], 5, function (a) { return a.pod && a.pod !== 'no'; }],
    ['podWhere', 'multi', '在哪里听？', 'Where would you listen?', [['apple', 'Apple 播客', 'Apple Podcasts'], ['spotify', 'Spotify', 'Spotify'], ['youtube', 'YouTube', 'YouTube'], ['xyz', '小宇宙', 'Xiaoyuzhou'], ['site', '就在本站', 'Here on the site']], 5, function (a) { return a.pod && a.pod !== 'no'; }],
    ['nps', 'scale', '你会把本站推荐给学日语的朋友吗？（0 = 完全不会，10 = 一定会）', 'How likely are you to recommend this site to a friend learning Japanese? (0 = not at all, 10 = definitely)', [0,1,2,3,4,5,6,7,8,9,10].map(function (n) { return ['n' + n, String(n), String(n)]; })],
    ['fix', 'text', '现在有哪些地方用着不顺、可以改进？（选填）', 'What is awkward or could be better right now? (optional)'],
    ['wish', 'text', '你希望本站再加什么？（选填）', 'What would you like this site to add? (optional)'],
  ];
  var A = {}, sent = store('jp_survey') === 'done';

  function draw(msg) {
    if (sent) { root.innerHTML = '<div class="sv-card"><p><b>' + t('谢谢！问卷已经收到了。', 'Thank you — we got your answers.') + '</b></p><p>' + t('结果会用来决定接下来做什么。', 'They will decide what gets built next.') + '</p></div>'; return; }
    var h = '', n = 0;
    Q.forEach(function (q) {
      if (q[6] && !q[6](A)) return;
      n++;
      h += '<fieldset class="sv-q"><legend><span class="sv-n">' + n + '</span>' + esc(t(q[2], q[3])) + (q[1] === 'multi' ? ' <small>' + (q[5] && q[5] < q[4].length ? t('最多选 ' + q[5] + ' 项', 'pick up to ' + q[5]) : t('可多选', 'pick any')) + '</small>' : '') + '</legend>';
      if (q[1] === 'text') h += '<textarea data-k="' + q[0] + '" rows="3" maxlength="500">' + esc(A[q[0]] || '') + '</textarea>';
      else h += '<div class="sv-opts' + (q[1] === 'scale' ? ' sv-scale' : '') + '">' + q[4].map(function (o) {
        var on = q[1] === 'multi' ? (A[q[0]] || []).indexOf(o[0]) >= 0 : A[q[0]] === o[0];
        return '<button type="button" data-k="' + q[0] + '" data-v="' + o[0] + '" aria-pressed="' + on + '">' + esc(t(o[1], o[2])) + '</button>';
      }).join('') + '</div>';
      h += '</fieldset>';
    });
    h += '<fieldset class="sv-q"><legend><span class="sv-n">+</span>' + t('想优先内测 AI 口语陪练？留个邮箱（选填，只用来发内测邀请）', 'Want early access to AI speaking practice? Leave an email (optional, only for the invite)') + '</legend>' +
      '<input type="email" data-k="email" autocomplete="email" placeholder="' + t('邮箱地址', 'Email address') + '" value="' + esc(A.email || '') + '"></fieldset>';
    root.innerHTML = h + (msg ? '<p class="sv-msg">' + esc(msg) + '</p>' : '') + '<div class="sv-go"><button type="button" class="sv-send" data-sv="send">' + t('提交', 'Send') + '</button></div>';
  }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.getAttribute('data-sv') === 'send') return send(b);
    var k = b.getAttribute('data-k'), v = b.getAttribute('data-v'); if (!k) return;
    var q = Q.filter(function (x) { return x[0] === k; })[0];
    keepText();
    if (q[1] === 'single' || q[1] === 'scale') A[k] = A[k] === v ? undefined : v;
    else {
      var l = A[k] || [], i = l.indexOf(v);
      if (i >= 0) l.splice(i, 1); else { if (q[5] && l.length >= q[5]) l.shift(); l.push(v); }
      A[k] = l;
    }
    if (!started) { started = true; ga('survey_start', {}); }
    var y = window.scrollY; draw(); window.scrollTo(0, y);
  });
  var started = false;
  function keepText() { root.querySelectorAll('textarea[data-k], input[data-k]').forEach(function (el) { A[el.getAttribute('data-k')] = el.value; }); }
  function send(b) {
    keepText();
    var a = {}, n = 0;
    Q.forEach(function (q) { if (q[6] && !q[6](A)) return; var v = A[q[0]]; if (v && (!Array.isArray(v) || v.length)) { a[q[0]] = v; n++; } });
    if (n < 3) { draw(t('请至少回答 3 题。', 'Please answer at least 3 questions.')); return; }
    b.disabled = true; b.textContent = t('提交中…', 'Sending…');
    fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: a, email: (A.email || '').trim() || undefined, lang: EN ? 'en' : 'zh' }) })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (!x.r.ok && x.r.status !== 429) throw new Error((x.j && x.j.message) || x.r.status);
        store('jp_survey', 'done'); sent = true;
        ga('survey_submit', { n: n, speak: a.speak || '', email: A.email ? 1 : 0 });
        draw(); window.scrollTo(0, root.getBoundingClientRect().top + window.scrollY - 80);
      })
      .catch(function (e) { draw(t('没能提交：', 'Could not send: ') + (e.message || e) + t('。请再试一次。', '. Please try again.')); });
  }
  ga('survey_open', { done: sent ? 1 : 0 });
  draw();
})();
