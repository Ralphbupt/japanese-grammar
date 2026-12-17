/* /n3-writing/ — fixed writing prompts of a level (questions/writing/{lv}.json; build.js writes the
 * list into the HTML and everything else into /quiz/{lv}-writing.{lang}.json).
 * A prompt: the task, what a good answer does, expressions worth using, a box to write in (saved as
 * you type), then two ways to check it: the model answer with its translation, and 「AI 批改」 —
 * the AI panel in its writing mode (ai-assistant.js: window.jpAI.explain(context, first message)),
 * which corrects the text and keeps the reader's own content.
 * What the reader wrote stays in this browser: localStorage jp_writing { id: { t, text, m, ai } }
 * (m = model answer opened, ai = times corrected), and goes to the AI only when the reader presses
 * the button. A signed-in reader can tick 保存到我的账号: localStorage jp_writing_on = ±ms (on / off,
 * the later switch wins on every device) and sync.js then carries the texts in the synced progress
 * (writingState() there); unticked, the texts leave the account's copy and stay here.
 * AI 批改 needs a sign-in: signed out, the button opens the account dialog (GA account_prompt from =
 * writing) and the text stays; the relay checks the session too.
 * GA writing_view {n, done} / writing_open {id} / writing_type {id} / writing_ai {id, n} /
 * writing_model {id, n} / writing_hints {id} / writing_filter {f: all|use|essay} /
 * writing_sync {on}. */
(function () {
  var app = document.getElementById('wr-app');
  if (!app) return;
  var EN = app.getAttribute('data-en') === '1', LV = app.getAttribute('data-lv').toUpperCase(), K = 'jp_writing';
  var D = null, cur = null, typed = {}, saveT = 0;
  var KIND = { self: ['自己和身边', 'About me'], diary: ['发生的事', 'What happened'], describe: ['介绍 · 推荐', 'Describe'], message: ['消息 · 邮件', 'Message'], opinion: ['观点', 'Opinion'], explain: ['说明数据', 'Explain figures'], apply: ['申请材料', 'Applications'] };
  function t(z, e) { return EN ? e : z; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ev(n, p) { try { if (window.gaEvent) { p = p || {}; p.level = LV; window.gaEvent(n, p); } } catch (x) {} }
  function ld() { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } }
  function put(id, ch) { var s = ld(), x = s[id] || {}; for (var k in ch) x[k] = ch[k]; x.t = Date.now(); s[id] = x; try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} if (syncOn() && window.jpSync) window.jpSync.changed(); }
  function signedIn() { try { return !!(JSON.parse(localStorage.getItem('jp_acct')) || {}).token; } catch (e) { return false; } }
  function syncOn() { try { return signedIn() && +localStorage.getItem('jp_writing_on') > 0; } catch (e) { return false; } }
  // AI correction is for signed-in readers (the relay checks it too, and counts 20 a day per account).
  function aiLabel() { return signedIn() ? t('AI 批改', 'Correct with AI') : t('登录后用 AI 批改', 'Sign in for AI correction'); }
  var watchT = 0;
  function watchLogin() {      // signed in from the dialog: the button and the line under the box follow
    clearInterval(watchT); if (signedIn()) return;
    watchT = setInterval(function () {
      if (!signedIn()) return;
      clearInterval(watchT);
      var b = app.querySelector('[data-act="ai"]'), sv = app.querySelector('.wr-saved');
      if (b) b.textContent = aiLabel(); if (sv) sv.innerHTML = savedHtml();
      if (window.jpSync && window.jpSync.now) window.jpSync.now();
    }, 1500);
  }
  // Where the text is kept: this browser, or — the reader's choice, signed in — the account too.
  function savedHtml() {
    return signedIn()
      ? '<label class="wr-sync"><input type="checkbox" id="wr-sync"' + (syncOn() ? ' checked' : '') + '> ' + t('保存到我的账号，换设备也能看到', 'Save to my account, so I can see it on other devices') + '</label>' +
        '<span>' + (syncOn() ? t('这个账号在各设备上写的内容都会保存；取消勾选后，账号里的会删除，浏览器里的留着。', 'Everything this account writes, on any device, is saved; untick and the account\u2019s copy is deleted, the browser\u2019s stays.') : t('不勾选：只存在这个浏览器里，随写随存。', 'Unticked: saved as you type, in this browser only.')) + '</span>'
      : t('写的内容只存在这个浏览器里，随写随存。登录后可以选择保存到账号。', 'What you write is saved as you type, in this browser only. Signed in, you can choose to save it to your account.');
  }
  function count(s) { return (s || '').replace(/\s/g, '').length; }
  function state(id) { var x = ld()[id]; return !x || !count(x.text) ? 0 : x.m || x.ai ? 2 : 1; }   // 0 nothing, 1 draft, 2 written and checked

  function marks() {
    var done = 0;
    [].forEach.call(app.querySelectorAll('.wr-list a'), function (a) {
      var s = state(a.getAttribute('data-id')), tag = a.querySelector('.wr-st');
      if (s === 2) done++;
      if (tag) { tag.textContent = s === 2 ? t('写过了 ✓', 'Done ✓') : s === 1 ? t('草稿', 'Draft') : ''; tag.className = 'wr-st' + (s ? ' s' + s : ''); }
    });
    return done;
  }
  function list() {
    cur = null; app.classList.remove('wr-one');
    var one = document.getElementById('wr-one'); if (one) one.innerHTML = '';
    marks();
  }
  function para(xs) { return xs.map(function (p) { return '<p>' + p + '</p>'; }).join(''); }
  function open(p, quiet) {
    cur = p; app.classList.add('wr-one');
    var x = ld()[p.id] || {}, i = D.indexOf(p), nx = D[i + 1];
    var h = '<p class="wr-back"><a href="#">‹ ' + t('全部题目', 'All prompts') + '</a><span>' + (i + 1) + ' / ' + D.length + '</span></p>' +
      '<h2>' + esc(p.title) + '</h2><p class="wr-task">' + esc(p.task) + '</p>' + (p.ja ? '<p class="wr-ja" lang="ja">' + p.ja + '</p>' : '') +
      '<p class="wr-meta">' + esc(t(KIND[p.kind][0], KIND[p.kind][1])) + ' · ' + t(p.len[0] + '–' + p.len[1] + ' 字', p.len[0] + '–' + p.len[1] + ' characters') + '</p>' +
      '<div class="wr-pts"><b>' + t('要写到', 'A good answer') + '</b><ul>' + p.points.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
      '<details class="wr-hints"><summary>' + t('可以用的表达（先自己想，想不出再看）', 'Expressions you can use (try first, then look)') + '</summary><ul>' +
      p.hints.map(function (hn) { return '<li><span lang="ja">' + hn.ja + '</span><span>' + esc(hn.m) + '</span></li>'; }).join('') + '</ul></details>' +
      '<textarea id="wr-text" lang="ja" rows="' + (p.len[1] > 300 ? 14 : p.len[1] > 150 ? 9 : 6) + '" placeholder="' + t('在这里用日语写…', 'Write here, in Japanese…') + '" maxlength="3000" spellcheck="false" autocapitalize="off"></textarea>' +
      '<p class="wr-bar"><span id="wr-n"></span><span class="wr-acts">' + (window.jpAI ? '<button type="button" class="wr-btn wr-main" data-act="ai">' + aiLabel() + '</button>' : '') +
      '<button type="button" class="wr-btn' + (window.jpAI ? '' : ' wr-main') + '" data-act="model">' + t('看参考范文', 'Show a model answer') + '</button></span></p>' +
      '<p class="wr-saved">' + savedHtml() + '</p>' +
      '<div id="wr-model" hidden><h3>' + t('参考范文', 'Model answer') + '</h3><div class="wr-mj" lang="ja">' + para(p.model.ja) + '</div><div class="wr-mt">' + para(p.model.tr.map(esc)) + '</div>' +
      (p.note ? '<p class="wr-note"><b>' + t('可以学的地方', 'What to take from it') + '</b>' + esc(p.note) + '</p>' : '') +
      '<p class="wr-mut">' + t('范文只是一种写法。内容不同没关系，对照的是结构、长度和用到的表达。', 'This is one way to write it. Different content is fine: compare the structure, the length and the expressions.') + '</p>' +
      (nx ? '<p><a class="wr-btn" href="#' + nx.id.split('-')[1] + '">' + t('下一题：', 'Next: ') + esc(nx.title) + ' →</a></p>' : '') + '</div>';
    var one = document.getElementById('wr-one'); one.innerHTML = h;
    var ta = document.getElementById('wr-text'); ta.value = x.text || '';
    meter();
    if (x.m && count(x.text)) document.getElementById('wr-model').hidden = false;
    var y = app.getBoundingClientRect().top; if (y < 0 || y > innerHeight / 2) window.scrollTo(0, Math.max(0, scrollY + y - 70));
    watchLogin();
    if (!quiet) ev('writing_open', { id: p.id });
  }
  function meter() {
    var ta = document.getElementById('wr-text'), n = count(ta.value), el = document.getElementById('wr-n'), p = cur;
    el.textContent = n + ' / ' + p.len[0] + '–' + p.len[1] + t(' 字', '');
    el.className = n >= p.len[0] && n <= p.len[1] ? 'ok' : n > p.len[1] ? 'over' : '';
    return n;
  }
  function tooShort(n) {
    var need = Math.min(20, Math.round(cur.len[0] / 3));
    if (n >= need) return false;
    var el = document.getElementById('wr-n'); el.textContent = t('先写几句再看（至少 ' + need + ' 个字）', 'Write a few sentences first (at least ' + need + ' characters)'); el.className = 'over';
    document.getElementById('wr-text').focus(); return true;
  }
  function route() {
    if (!D) return;
    var m = /^#(w\d+)$/.exec(location.hash), p = m && D.filter(function (x) { return x.id.split('-')[1] === m[1]; })[0];
    if (p) open(p); else list();
  }

  app.addEventListener('input', function (e) {
    if (e.target.id !== 'wr-text' || !cur) return;
    var id = cur.id, v = e.target.value; meter();
    if (!typed[id] && count(v) >= 5) { typed[id] = 1; ev('writing_type', { id: id }); }
    clearTimeout(saveT); saveT = setTimeout(function () { put(id, { text: v }); }, 400);
  });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || !cur) return;
    var ta = document.getElementById('wr-text'), n = count(ta.value), a = b.getAttribute('data-act'), p = cur, x = ld()[p.id] || {};
    if (tooShort(n)) return;
    clearTimeout(saveT);
    if (a === 'model') { put(p.id, { text: ta.value, m: 1 }); var md = document.getElementById('wr-model'); md.hidden = false; md.scrollIntoView({ behavior: 'smooth', block: 'start' }); ev('writing_model', { id: p.id, n: n }); }
    if (a === 'ai' && window.jpAI && !signedIn()) {
      put(p.id, { text: ta.value });
      try { sessionStorage.setItem('jp_login_from', 'writing'); } catch (e2) {}
      ev('account_prompt', { from: 'writing' });
      if (window.jpnotesOpenSettings) window.jpnotesOpenSettings();
      watchLogin(); return;
    }
    if (a === 'ai' && window.jpAI) {
      put(p.id, { text: ta.value, ai: (x.ai || 0) + 1 });
      var ctx = [t('【级别】', '[Level] ') + LV, t('【题目】', '[Task] ') + p.task + (p.jaPlain ? '\n' + p.jaPlain : ''), t('【长度】', '[Length] ') + p.len[0] + '–' + p.len[1] + t(' 字', ' characters'),
        t('【好答案要做到】', '[A good answer] ') + p.points.join(t('；', '; ')), t('【参考范文】', '[Model answer]') + '\n' + p.model.plain, t('【学习者写的】', '[The learner wrote]') + '\n' + ta.value.trim()].join('\n\n');
      window.jpAI.explain(ctx, t('请批改我写的这篇。', 'Please correct my text.'), p.id);
      ev('writing_ai', { id: p.id, n: n });
    }
  });
  // 全部 / 实用场景 / 作文: the list's filter (kept in this browser)
  var flt = app.querySelector('.wr-flt');
  function filter(f, quiet) {
    [].forEach.call(flt.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-f') === f); });
    [].forEach.call(app.querySelectorAll('.wr-list li'), function (li) { li.hidden = f !== 'all' && li.getAttribute('data-g') !== f; });
    try { localStorage.setItem('jp_writing_f', f); } catch (e) {}
    if (!quiet) ev('writing_filter', { f: f });
  }
  if (flt) {
    flt.addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (b) filter(b.getAttribute('data-f')); });
    var f0 = null; try { f0 = localStorage.getItem('jp_writing_f'); } catch (e) {}
    if (f0 === 'use' || f0 === 'essay') filter(f0, true);
  }
  app.addEventListener('change', function (e) {
    if (e.target.id !== 'wr-sync') return;
    var on = e.target.checked, ta = document.getElementById('wr-text');
    try { localStorage.setItem('jp_writing_on', String(on ? Date.now() : -Date.now())); } catch (x) {}
    if (ta && cur) { clearTimeout(saveT); put(cur.id, { text: ta.value }); }
    if (window.jpSync) window.jpSync.changed();
    e.target.closest('.wr-saved').innerHTML = savedHtml();
    ev('writing_sync', { on: on ? 1 : 0 });
  });
  // sync.js brought the switch or texts from another device
  document.addEventListener('jp-writing', function () {
    marks();
    var ta = document.getElementById('wr-text'), sv = app.querySelector('.wr-saved');
    if (sv) sv.innerHTML = savedHtml();
    if (ta && cur && document.activeElement !== ta) { var x = ld()[cur.id]; if (x && typeof x.text === 'string' && x.text !== ta.value) { ta.value = x.text; meter(); } }
  });
  app.addEventListener('toggle', function (e) { if (cur && e.target.classList && e.target.classList.contains('wr-hints') && e.target.open) ev('writing_hints', { id: cur.id }); }, true);
  addEventListener('hashchange', route);
  addEventListener('pagehide', function () { var ta = document.getElementById('wr-text'); if (ta && cur) put(cur.id, { text: ta.value }); });

  app.classList.add('wr-js');
  if (signedIn()) addEventListener('load', function () { if (window.jpSync && window.jpSync.now) window.jpSync.now(); });
  ev('writing_view', { n: app.querySelectorAll('.wr-list a').length, done: marks() });
  fetch(app.getAttribute('data-src')).then(function (r) { return r.json(); }).then(function (d) { D = d; route(); }).catch(function () {});
})();
