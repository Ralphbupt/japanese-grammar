  // ─── Survey invite (2026-12-03) ───
  // Under the result of a finished practice set: readers who practised on 1+ day (2+ until 2026-12-21), not yet
  // answered, seen at most 3 times (× = never again). The survey itself: /survey/ (survey.js).
  // Back in its first form on 2026-12-31 (owner): from 12-19 it was a quiet row at the very end of
  // the result page and nobody opened it (470 shows, 0 clicks; 799 shows, 30 clicks before). A show
  // counts once the card has been on the screen, so jp_survey_n2 starts again from 0.
  (function () {
    var app = document.getElementById('quiz-app');
    if (!app || app.getAttribute('data-mode') === 'wrong' || !('MutationObserver' in window)) return;   // 错题本: its result only leads back to the list
    function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function eligible() {
      var st = ls('jp_survey'); if (st === 'done' || st === 'no') return false;
      if ((+ls('jp_survey_n2') || 0) >= 3) return false;
      try { var q = JSON.parse(ls('jp_quiz_v1') || '{}'); return Object.keys(q.days || {}).length >= 1; } catch (e) { return false; }
    }
    var shownHere = false;
    new MutationObserver(function () {
      if (shownHere) return;
      var sum = app.querySelector('.q-summary'); if (!sum || !eligible()) return;
      if (app.querySelector('.q-came')) return;   // one question at a time: "where did you find us" is asked under this set
      shownHere = true;
      var en = isEnUi(), c = document.createElement('div');
      c.className = 'sv-invite';
      // The result page: between the score and the list of questions. Daily challenge and sprint: under the card.
      var rs = app.querySelector('.q-rs'), rev = rs && rs.querySelector('.q-rs-rev');
      c.setAttribute('style', 'margin:' + (rs ? '0' : '1rem 0') + ';padding:.9rem 1rem;border:1px solid var(--ui);border-radius:var(--radius-xl,12px);background:var(--ui-soft);display:flex;gap:.8rem;align-items:center;flex-wrap:wrap');
      c.innerHTML = '<div style="flex:1;min-width:12rem"><b>' + (en ? 'One minute to shape this site?' : '花 1 分钟，帮我们决定接下来做什么？') + '</b><div style="font-size:.88rem;color:var(--text-muted);margin-top:.2rem">' +
        (en ? 'A short survey: what you use, and whether you’d want AI speaking practice, videos or a podcast.' : '一份很短的问卷：你常用什么，想不想要 AI 口语陪练、讲解视频、播客。') + '</div></div>' +
        '<a href="' + (en ? '/survey/' : '/zh/survey/') + '" data-sv="go" style="padding:.45rem 1rem;border-radius:8px;background:var(--ui);color:var(--ui-on);text-decoration:none;font-weight:600;white-space:nowrap">' + (en ? 'Take the survey' : '去填问卷') + '</a>' +
        '<button type="button" data-sv="no" aria-label="' + (en ? 'No thanks' : '不了') + '" style="font:inherit;border:0;background:none;color:var(--text-muted);cursor:pointer;padding:.3rem .5rem">✕</button>';
      if (rev) rs.insertBefore(c, rev); else if (rs) rs.appendChild(c); else sum.after(c);
      var seen = function () {
        ls('jp_survey_n2', String((+ls('jp_survey_n2') || 0) + 1));
        if (window.gaEvent) window.gaEvent('survey_show', {});
      };
      if (!('IntersectionObserver' in window)) seen();
      else new IntersectionObserver(function (es, io) { if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); seen(); } }, { threshold: .6 }).observe(c);
      c.addEventListener('click', function (e) {
        var b = e.target.closest('[data-sv]'); if (!b) return;
        if (b.getAttribute('data-sv') === 'no') { ls('jp_survey', 'no'); c.remove(); if (window.gaEvent) window.gaEvent('survey_dismiss', {}); }
        else if (window.gaEvent) window.gaEvent('survey_click', {});
      });
    }).observe(app, { childList: true, subtree: true });
  })();

  window.jpnotesOpenSettings = open;
  window.jpnotesCloseSettings = close;
  // ?signin=podcast (2026-11-30): the podcast site sends signed-out readers here to
  // sign in; ?signin=ext (2026-12-14): the browser extension's popup does the same.
  // Open the account dialog at once; account_login's `from` says podcast / ext
  // (sync.js reads jp_login_from). The podcast tab notices the sign-in by itself
  // (its /bridge/ frame hears the storage change).
  (function () {
    var m = location.search.match(/[?&]signin=(podcast|ext)\b/);
    if (!m) return;
    try { sessionStorage.setItem('jp_login_from', m[1]); } catch (e) {}
    try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])signin=[^&]*&?/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) {}
    if (window.gaEvent) window.gaEvent('account_prompt', { from: m[1] });
    if (m[1] === 'ext' && window.gaEvent) window.gaEvent('ext_signin', {});
    // After load: sync.js (deferred, after this script) fills the account block on open.
    var go = function () { open(); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
  })();

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay && !overlay.hidden) close();
  });

