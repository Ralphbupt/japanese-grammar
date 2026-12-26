  // ─── Survey invite (2026-12-03) ───
  // Under the result of a finished practice set: readers who practised on 1+ day (2+ until 2026-12-21), not yet
  // answered, shown at most 3 times (× = never again). The survey itself: /survey/ (survey.js).
  (function () {
    var app = document.getElementById('quiz-app');
    if (!app || app.getAttribute('data-mode') === 'wrong' || !('MutationObserver' in window)) return;   // 错题本: its result only leads back to the list
    function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function eligible() {
      var st = ls('jp_survey'); if (st === 'done' || st === 'no') return false;
      if ((+ls('jp_survey_n') || 0) >= 3) return false;
      try { var q = JSON.parse(ls('jp_quiz_v1') || '{}'); return Object.keys(q.days || {}).length >= 1; } catch (e) { return false; }
    }
    var shownHere = false;
    new MutationObserver(function () {
      if (shownHere) return;
      var sum = app.querySelector('.q-summary'); if (!sum || !eligible()) return;
      shownHere = true;
      var en = isEnUi(), c = document.createElement('div');
      c.className = 'sv-invite';
      // 2026-12-19 (aileen): the last block of the result page, a quiet row — neutral box, the
      // link as text. On the other result screens (daily challenge, sprint) it stays under the card.
      var rs = app.querySelector('.q-rs');
      c.setAttribute('style', 'margin:' + (rs ? '0' : '1rem 0') + ';padding:.7rem .5rem .7rem 1rem;border:1px solid var(--border);border-radius:var(--radius-xl,12px);background:var(--card-bg);display:flex;gap:.3rem .9rem;align-items:center;flex-wrap:wrap');
      c.innerHTML = '<div style="flex:1;min-width:11rem"><b style="font-size:.95rem">' + (en ? 'Help us improve jpnotes' : '帮助我们改进 jpnotes') + '</b><div style="font-size:.85rem;color:var(--text-muted);margin-top:.1rem">' +
        (en ? 'Tell us what you need for your study — about 1 minute' : '分享你的学习需求，约 1 分钟') + '</div></div>' +
        '<a href="' + (en ? '/survey/' : '/zh/survey/') + '" data-sv="go" style="padding:.35rem .3rem;color:var(--ui);text-decoration:none;font-weight:600;white-space:nowrap">' + (en ? 'Take the survey' : '填写问卷') + '</a>' +
        '<button type="button" data-sv="no" aria-label="' + (en ? 'No thanks' : '不了') + '" style="font:inherit;border:0;background:none;color:var(--text-muted);cursor:pointer;padding:.3rem .5rem">✕</button>';
      if (rs) rs.appendChild(c); else
      sum.after(c);
      ls('jp_survey_n', String((+ls('jp_survey_n') || 0) + 1));
      if (window.gaEvent) window.gaEvent('survey_show', {});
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

