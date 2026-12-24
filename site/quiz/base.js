  'use strict';
  var app = document.getElementById('quiz-app');
  if (!app || !window.fetch) return;

  var LEVEL = app.getAttribute('data-level');
  var EN = document.documentElement.getAttribute('data-force-lang') !== 'zh';
  var LESSON_BASE = '/' + (EN ? '' : 'zh/');
  var KEY = jpRecord.KEY;
  // Line icons (the site's one set; .ico is styled globally) for text built here.
  function ico(d) { return '<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICO_BOOK = ico('<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>');
  var ICO_OK = ico('<path d="M20 6 9 17l-5-5"/>').replace('class="ico"', 'class="ico q-st"'), ICO_NO = ico('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>').replace('class="ico"', 'class="ico q-st"');
  var ICO_BOT = ico('<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>');
  var ICO_EAR = ico('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>');
  // mp3s come from the audio host the build names (R2), or /audio on a local build.
  var AUDIO_BASE = app.getAttribute('data-audio') || '/audio';
  var DAY = 86400;
  var KEEP_ANSWERS = 5;          // per question
  var RECENT = 20;               // answers that make up a type's accuracy
  var REVIEW_DAYS = [0, 3, 7];   // review level → days until due; past the last level it's learned

  function t(zh, en) { return EN ? en : zh; }
  function bi(o) { return o ? (EN ? o.en : o.zh) || '' : ''; }
  // The translation line under an explanation's sentence. A reading question's
  // tr is the question itself (2026-11-24, reader feedback), so it is labelled.
  // Listening tr is an object of parts, shown with the transcript instead.
  function trLine(q, tr) {
    var s = bi(tr || q.tr);
    if (!s || typeof s !== 'string') return '';
    return '<p class="q-muted">' + (q.passage && !isCk(q) ? t('题目：', 'Question: ') : '') + esc(s) + '</p>';
  }
  function now() { return Math.floor(Date.now() / 1000); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // Explanation text: escaped, with each 「…」 quote marked as Japanese so a
  // Chinese page can set the prose in a Chinese font and the quotes in a Japanese one.
  function ex(o) { return esc(typeof o === 'string' ? o : bi(o)).replace(/「[^「」\n]*」/g, function (m) { return '<span lang="ja">' + m + '</span>'; }); }
  // An explanation is a few labelled lines ("线索：…" / "Clue: …"): the label
  // goes in its own muted column so the eye finds each part; other lines stay whole.
  function whyHtml(o) {
    return '<div class="q-why">' + String(typeof o === 'string' ? o : bi(o) || '').split('\n').filter(function (l) { return l.trim(); }).map(function (l) {
      var m = l.match(EN ? /^([A-Za-z][A-Za-z ]{1,13}):\s*(.+)$/ : /^([^：:「」，。\s]{1,6})[：:]\s*(.+)$/);
      return m ? '<span class="q-why-k">' + esc(m[1]) + '</span><span>' + ex(m[2]) + '</span>' : '<span class="q-why-all">' + ex(l) + '</span>';
    }).join('') + '</div>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function track(name, p) { try { if (window.gaEvent) window.gaEvent(name, p); } catch (e) {} }
  // Entries to the discussion board (2026-11-28): under an explanation and on the result page.
  var DISCUSS = (EN ? '/' : '/zh/') + 'discuss/';
  app.addEventListener('click', function (e) { var a = e.target.closest('a[data-ask]'); if (a) track('discuss_entry', { where: a.getAttribute('data-ask'), el: a.getAttribute('data-ask'), level: LEVEL.toLowerCase() }); }, true);
  function askLink(id, where, txt) { return MOCK || PAST || CARDS ? '' : '<a class="q-ask" href="' + DISCUSS + (id ? '?ask=' + encodeURIComponent(id) : '') + '" data-ask="' + where + '">' + txt + '</a>'; }
  app.addEventListener('click', function (e) { var a = e.target.closest('a[data-gm]'); if (a) track('game_click', { to: a.getAttribute('data-gm'), level: LEVEL.toLowerCase() }); }, true);
  // Which folded parts of an explanation readers open (words, the transcript,
  // 这题有问题？, the other options…): one quiz_more per open, `what` = its class.
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || d.tagName !== 'DETAILS' || !d.open || !d.closest || !d.closest('#quiz-app')) return;
    var what = (String(d.className || '').match(/\bq-[a-z-]+/) || [String(d.className || '').split(' ')[0] || 'other'])[0].slice(0, 24);
    track('quiz_more', { what: what, level: LEVEL });
    if (d.classList.contains('fd')) track('fold_open', {});
  }, true);
