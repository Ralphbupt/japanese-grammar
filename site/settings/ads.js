  function affSwap(card) {
    if (affProg === 'italki' || card.hasAttribute('data-aff-p') || card.getAttribute('data-aff-card') === 'side') return;
    card.setAttribute('data-aff-p', 'wait');
    if (ppIo) ppIo.observe(card); else ppLoad(card);
  }
  function ppLoad(card) {
    var test = new Image();
    test.onerror = function () { card.setAttribute('data-aff-p', 'italki'); };
    test.onload = function () {
      card.setAttribute('data-aff-p', 'preply');
      var a0 = card.querySelector('a[data-aff]'), where = a0 ? a0.getAttribute('data-where') || '' : '';
      var en = !AFF_ZH_PAGE;
      // Only Preply's banner, untouched, under the disclosure its contract (6.1) asks for.
      card.classList.add('aff-pp');
      card.innerHTML = '<p class="aff-note"><span class="aff-pr">PR</span>' + (en ? 'Ad: if you book through this banner, jpnotes earns a commission at no extra cost to you.' : '广告：通过这个横幅购课，本站会得到一笔佣金，你付的价格不变。') + '</p>' +
        '<a class="aff-banner" href="' + PREPLY_BANNER.href + '" target="_blank" rel="sponsored noopener" data-aff="preply" data-where="' + where + '">' +
        '<img src="' + PREPLY_BANNER.img + '" width="300" height="250" alt="Preply: ' + (en ? 'online language tutors' : '在线语言老师') + '" decoding="async"></a>' +
        '<img class="aff-px" src="' + PREPLY_BANNER.pixel + '" width="1" height="1" alt="">';
    };
    test.src = PREPLY_BANNER.img;
  }
  (function () {
    var page = location.pathname, seen = typeof WeakSet === 'function' ? new WeakSet() : null;
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var l = e.target.querySelector('a[data-aff]');
        if (window.gaEvent) window.gaEvent('aff_show', { where: e.target.getAttribute('data-aff-card'), prog: l ? l.getAttribute('data-aff') : '', page: page });
      });
    }, { threshold: 0.5 }) : null;
    function scan() { document.querySelectorAll('[data-aff-card]').forEach(function (c) { affSwap(c); if (!io || (seen && seen.has(c))) return; if (seen) seen.add(c); io.observe(c); }); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
    if ('MutationObserver' in window) new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].addedNodes.length) { scan(); return; } }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-aff]');
      if (a && window.gaEvent) window.gaEvent('aff_click', { prog: a.getAttribute('data-aff'), where: a.getAttribute('data-where') || '', page: page });
    }, true);
  })();
  // "Study on the go" links to the grammar audio / vocabulary list pages (2026-11-30;
  // build.js listenLine under lessons, quiz.js listenLine on a finished set).
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-listen]');
    if (a && window.gaEvent) window.gaEvent('listen_link', { el: a.getAttribute('data-where') || '', to: a.getAttribute('data-listen') });
  }, true);
  // Calls to action written into a guide's markdown (2026-12-04: the level picker at
  // the top of /jlpt-past-papers/): <a data-cta="<name>"> → cta_click {cta, to, page}.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-cta]');
    if (a && window.gaEvent) window.gaEvent('cta_click', { cta: a.getAttribute('data-cta'), to: (a.getAttribute('href') || '').replace(/^\/zh\//, '/'), page: location.pathname });
  }, true);
  // jpnotes browser extension (2026-12-01, ~/japanese/extension): its content script
  // writes the words saved on other sites into jp_quiz_v1 → words and posts this.
  // Reload the practice app's state from storage (or it would save over them),
  // send the change to the account, and redraw the word list page.
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (e.source !== window || e.origin !== location.origin || !m || m.jpext !== 1 || m.op !== 'words') return;
    try {
      var st = JSON.parse(localStorage.getItem('jp_quiz_v1'));
      if (st && window.jpQuizState) window.jpQuizState.set(st);
    } catch (x) {}
    if (window.jpSync) window.jpSync.changed();
    if (window.gaEvent && m.n) window.gaEvent('ext_words', { n: m.n });
    if (m.n && /\/words\/$/.test(location.pathname)) { try { if (!sessionStorage.getItem('jp_ext_rl')) { sessionStorage.setItem('jp_ext_rl', '1'); location.reload(); } } catch (x) {} }
  });
  // Discussion entries (2026-11-30): discuss_entry_seen when half of an entry is
  // on screen, once per page and kind (where = expl 解析下 / result 结果页 /
  // lesson 课文底部「讨论区推荐」/ sidebar 侧栏标签), so clicks (discuss_entry)
  // can be read against views. A sidebar click also sends discuss_entry; the
  // other entries already do (quiz.js, notes.js). The sidebar counts only when
  // it is really on screen (a closed phone drawer is not). `el` repeats where:
  // `where` isn't a registered GA dimension, `el` is (admin reads it).
  (function () {
    if (!('IntersectionObserver' in window) || /\/discuss\//.test(location.pathname)) return;
    var SEL = 'a[data-ask], a[data-ds-latest], a[data-nav="discuss"]', sent = {}, seen = typeof WeakSet === 'function' ? new WeakSet() : null;
    function where(a) { return a.getAttribute('data-ask') || (a.hasAttribute('data-ds-latest') ? 'lesson' : 'sidebar'); }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var w = where(e.target);
        io.unobserve(e.target);
        if (sent[w]) return;
        sent[w] = 1;
        if (window.gaEvent) window.gaEvent('discuss_entry_seen', { where: w, el: w });
      });
    }, { threshold: 0.5 });
    function scan() { document.querySelectorAll(SEL).forEach(function (a) { if (sent[where(a)] || (seen && seen.has(a))) return; if (seen) seen.add(a); io.observe(a); }); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
    if ('MutationObserver' in window) new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].addedNodes.length) { scan(); return; } }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-nav="discuss"]');
      if (a && window.gaEvent) window.gaEvent('discuss_entry', { where: 'sidebar', el: 'sidebar', to: 'board' });
    }, true);
  })();
  // 讨论区推荐 (build/talk/threads.js, the rules are there): written when the site was built, so a question of today would
  // wait for the next build. Once the box is on the screen the board is asked, at most every 10 minutes a tab; no answer =
  // what is there stays. A thread newer than the build has no page of its own yet: it opens at /discuss/?t=<id>.
  (function () {
    if (!('IntersectionObserver' in window) || !window.fetch) return;
    function draw(ul, list) {
      var en = ul.getAttribute('data-ds-box') === 'en', bd = JSON.parse(ul.getAttribute('data-bd')), at = +ul.getAttribute('data-at'), base = en ? '/discuss/' : '/zh/discuss/', last = {}, n = {};
      list.forEach(function (x) { if (x.gone) return; var k = x.re || x.id; last[k] = Math.max(last[k] || 0, x.at); if (x.re) n[k] = (n[k] || 0) + 1; });
      var pick = ul.getAttribute('data-pick').split(' '), since = +ul.getAttribute('data-since');
      var all = list.filter(function (x) { return !x.re && x.ti && !x.gone && /^[A-Za-z0-9_-]{6,24}$/.test(x.id); });
      var top = all.filter(function (x) { return x.bd !== 'chat' && x.bd !== 'site' && !x.own && x.at > since; }).sort(function (a, b) { return last[b.id] - last[a.id]; });
      pick.forEach(function (id) { all.forEach(function (x) { if (x.id === id && top.indexOf(x) < 0) top.push(x); }); });
      top = top.slice(0, 3);
      if (!top.length) return;
      ul.textContent = '';
      top.forEach(function (x) {
        var li = document.createElement('li'), a = document.createElement('a'), sm = document.createElement('small'), c = n[x.id];
        a.href = base + (x.at > at ? '?t=' + x.id : 't/' + x.id + '/'); a.setAttribute('data-ds-latest', ''); a.textContent = x.ti;
        sm.textContent = [bd[x.bd] || bd.chat].concat(c ? [en ? c + (c === 1 ? ' reply' : ' replies') : c + ' 条回复'] : []).join(' · ');
        li.appendChild(a); li.appendChild(sm); ul.appendChild(li);
      });
    }
    function ask(ul) {
      var s = 'p-discuss' + (ul.getAttribute('data-ds-box') === 'en' ? '' : '-zh'), KEY = 'jp_ds_' + s, had = null;
      try { had = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
      if (had && Date.now() - had.t < 6e5) { draw(ul, had.l); return; }
      fetch('https://notes.jpnotes.dev/pub/' + s).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.notes) return;
        var l = j.notes.map(function (x) { return { id: x.id, re: x.re, ti: x.ti, at: x.at, bd: x.bd, gone: x.gone, own: x.by && x.by.o ? 1 : 0 }; });
        try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), l: l })); } catch (e) {}
        draw(ul, l);
      }).catch(function () {});
    }
    function start() {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); ask(e.target); } }); }, { rootMargin: '300px' });
      document.querySelectorAll('ul[data-ds-box]').forEach(function (u) { io.observe(u); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  })();
  // Side card (2026-11-26, owner: "大量的空白区域，放一个小窗口；手机要克制"):
  // on wide desktops a small italki card sits in the empty gutter right of the
  // text, bottom right (owner 11-26: 右下角) — only while that gutter has room (card 128–210 px)
  // (never on phones), hidden while the AI panel is open, × hides it for 7 days.
  // Lessons, guides and the practice pages only. GA where=side.
  (function () {
    var path = location.pathname;
    if (/\/(my-notes|my-grammar|words|review|wrong-questions|discuss|cram)\//.test(path)) return;
    // Always italki (2026-12-04): no approved Preply format fits the gutter, so
    // Preply readers get the italki side card instead of none. prog = italki.
    var KEY = 'jp_aff_side_off', zh = document.documentElement.getAttribute('data-force-lang') === 'zh' || /^\/zh\//.test(path);
    try { if ((+localStorage.getItem(KEY) || 0) > Date.now()) return; } catch (e) {}
    function t2(a, b) { return zh ? a : b; }
    var el = null, SP = 'italki', NAME = 'italki', inlineOn = false;
    function build() {
      el = document.createElement('aside');
      el.className = 'aff aff-side'; el.setAttribute('data-aff-card', 'side'); el.hidden = true;
      el.innerHTML = '<button type="button" class="aff-x" aria-label="' + t2('关闭', 'Close') + '">×</button>' +
        '<p class="aff-h"><span class="aff-pr">PR</span>' + t2('找日语老师一对一练', '1-on-1 Japanese tutors') + '</p>' +
        '<p>' + t2('按价格和时间挑老师，先上一节便宜的体验课。', 'Pick by price and schedule; start with a cheap trial.') + '</p>' +
        '<p class="aff-offer">' + t2('新用户首次购课送 10 美元积分', 'New users: $10 credit on first purchase') + '</p>' +
        '<p><a class="aff-btn" href="' + AFF[SP] + '" target="_blank" rel="sponsored noopener" data-aff="' + SP + '" data-where="side">' + t2('看看 ' + NAME + ' →', 'Browse ' + NAME + ' →') + '</a></p>' +
        '<p class="aff-note">' + t2('广告：经此链接购课本站得佣金。', 'Ad: jpnotes earns a commission.') + '</p>';
      el.querySelector('.aff-x').addEventListener('click', function () {
        try { localStorage.setItem(KEY, String(Date.now() + 7 * 86400e3)); } catch (e) {}
        el.remove(); el = null;
        if (window.gaEvent) window.gaEvent('aff_close', { where: 'side', prog: SP, bucket: affProg, page: path });
      });
      document.body.appendChild(el);
    }
    function place() {
      if (!el) return;
      var main = document.querySelector('article.lesson, #quiz-app');
      var c = document.getElementById('content');
      if (!main || !c) { el.hidden = true; return; }
      // The card takes the gutter's width less a margin (at most 210 px, more in a wide window); under
      // 180 px it drops its sentence, under 128 px it doesn't show at all.
      var gutter = window.innerWidth - c.getBoundingClientRect().right, big = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1, w = Math.min(210 * big, gutter - 26);
      // Not twice on one screen: hidden while an in-page card (lesson end, result) is in view.
      el.hidden = w < 128 || inlineOn || document.body.classList.contains('ai-open');
      if (!el.hidden) { el.style.width = w + 'px'; el.style.right = Math.max(16, Math.round((gutter - w) / 2)) + 'px'; var nar = w < 180; el.classList.toggle('aff-narrow', nar);
        el.querySelector('.aff-h').lastChild.nodeValue = nar ? t2('一对一日语老师', '1-on-1 tutors') : t2('找日语老师一对一练', '1-on-1 Japanese tutors');
        el.querySelector('.aff-btn').textContent = nar ? NAME + ' →' : t2('看看 ' + NAME + ' →', 'Browse ' + NAME + ' →');
        el.querySelector('.aff-note').textContent = nar ? t2('广告 · 本站得佣金', 'Ad · we earn a commission') : t2('广告：经此链接购课本站得佣金。', 'Ad: jpnotes earns a commission.'); }
    }
    function start() {
      if (!document.querySelector('article.lesson, #quiz-app')) return;
      build(); place();
      if ('IntersectionObserver' in window) {
        var vis = new Set();
        var io2 = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target); }); inlineOn = vis.size > 0; place(); });
        var watchInline = function () { document.querySelectorAll('.aff:not(.aff-side)').forEach(function (c) { if (!c._affW) { c._affW = 1; io2.observe(c); } }); };
        watchInline();
        if ('MutationObserver' in window) new MutationObserver(watchInline).observe(document.getElementById('content') || document.body, { childList: true, subtree: true });
      }
      window.addEventListener('resize', place);
      // The column settles after load (sidebar, fonts): measure again then.
      window.addEventListener('load', function () { place(); setTimeout(place, 500); });
      setTimeout(place, 800);
      // The sidebar opening / closing and the AI panel change the room.
      if ('MutationObserver' in window) new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  })();
