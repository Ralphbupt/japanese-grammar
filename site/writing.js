/* /n3-writing/ — fixed writing prompts of a level (questions/writing/{lv}.json; build.js writes the
 * list into the HTML and everything else into /quiz/{lv}-writing.{lang}.json).
 * A prompt: the task, what a good answer does, expressions worth using, a box to write in (saved as
 * you type), then two ways to check it: the model answer with its translation, and 「AI 批改」 —
 * the AI panel in its writing mode (ai-assistant.js: window.jpAI.explain(context, first message)),
 * which corrects the text and keeps the reader's own content.
 * What the reader wrote stays in this browser: localStorage jp_writing { id: { t, text, m, ai } }
 * (m = model answer opened, ai = times corrected); not synced, not sent anywhere but to the AI when
 * the reader presses the button.
 * GA writing_view {n, done} / writing_open {id} / writing_type {id} / writing_ai {id, n} /
 * writing_model {id, n} / writing_hints {id} / writing_filter {f: all|use|essay}. */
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
  function put(id, ch) { var s = ld(), x = s[id] || {}; for (var k in ch) x[k] = ch[k]; x.t = Date.now(); s[id] = x; try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} }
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
      '<textarea id="wr-text" lang="ja" rows="' + (p.len[1] > 300 ? 14 : p.len[1] > 150 ? 9 : 6) + '" placeholder="' + t('在这里用日语写…', 'Write here, in Japanese…') + '" spellcheck="false" autocapitalize="off"></textarea>' +
      '<p class="wr-bar"><span id="wr-n"></span><span class="wr-acts">' + (window.jpAI ? '<button type="button" class="wr-btn wr-main" data-act="ai">' + t('AI 批改', 'Correct with AI') + '</button>' : '') +
      '<button type="button" class="wr-btn' + (window.jpAI ? '' : ' wr-main') + '" data-act="model">' + t('看参考范文', 'Show a model answer') + '</button></span></p>' +
      '<p class="wr-saved">' + t('写的内容只存在这个浏览器里，随写随存。', 'What you write is saved as you type, in this browser only.') + '</p>' +
      '<div id="wr-model" hidden><h3>' + t('参考范文', 'Model answer') + '</h3><div class="wr-mj" lang="ja">' + para(p.model.ja) + '</div><div class="wr-mt">' + para(p.model.tr.map(esc)) + '</div>' +
      (p.note ? '<p class="wr-note"><b>' + t('可以学的地方', 'What to take from it') + '</b>' + esc(p.note) + '</p>' : '') +
      '<p class="wr-mut">' + t('范文只是一种写法。内容不同没关系，对照的是结构、长度和用到的表达。', 'This is one way to write it. Different content is fine: compare the structure, the length and the expressions.') + '</p>' +
      (nx ? '<p><a class="wr-btn" href="#' + nx.id.split('-')[1] + '">' + t('下一题：', 'Next: ') + esc(nx.title) + ' →</a></p>' : '') + '</div>';
    var one = document.getElementById('wr-one'); one.innerHTML = h;
    var ta = document.getElementById('wr-text'); ta.value = x.text || '';
    meter();
    if (x.m && count(x.text)) document.getElementById('wr-model').hidden = false;
    var y = app.getBoundingClientRect().top; if (y < 0 || y > innerHeight / 2) window.scrollTo(0, Math.max(0, scrollY + y - 70));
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
  app.addEventListener('toggle', function (e) { if (cur && e.target.classList && e.target.classList.contains('wr-hints') && e.target.open) ev('writing_hints', { id: cur.id }); }, true);
  addEventListener('hashchange', route);
  addEventListener('pagehide', function () { var ta = document.getElementById('wr-text'); if (ta && cur) put(cur.id, { text: ta.value }); });

  app.classList.add('wr-js');
  ev('writing_view', { n: app.querySelectorAll('.wr-list a').length, done: marks() });
  fetch(app.getAttribute('data-src')).then(function (r) { return r.json(); }).then(function (d) { D = d; route(); }).catch(function () {});
})();
