  // ─── 你是怎么找到这里的？ (2026-12-29, the owner) ───
  // Under the result of a newcomer's first set, once, and only when nothing says where the reader came from
  // (analytics.js sets jp_came = ask on such a first visit). One tap answers; GA came_ask / came_from {v} / came_close.
  // ?came=ask shows it anywhere, for a look.
  var CAME = 'jp_came';
  function came(v) { try { if (v === undefined) return localStorage.getItem(CAME); localStorage.setItem(CAME, v); } catch (e) { return null; } }
  if (/[?&]came=ask\b/.test(location.search)) came('ask');
  function cameLine() {
    if (came() !== 'ask' || PAST || WRONG) return '';
    came('shown');
    var xs = EN ? [['friend', 'A friend'], ['reddit', 'Reddit or a forum'], ['x', 'X'], ['threads', 'Threads'], ['ai', 'ChatGPT or another AI'], ['search', 'A search engine']]
      : [['friend', '朋友发的'], ['group', '微信 / QQ 群'], ['xhs', '小红书'], ['threads', 'Threads'], ['x', 'X'], ['ai', 'ChatGPT 等 AI'], ['search', '搜索']];
    // Another order for every reader, so that the first place favours none; 其他 stays last.
    xs = shuffle(xs).concat([['other', t('其他', 'Somewhere else')]]);
    track('came_ask', { level: LEVEL });
    return '<section class="q-came" aria-label="' + t('你是怎么找到这里的？', 'How did you find us?') + '"><div class="q-came-h"><b>' + t('你是怎么找到这里的？', 'How did you find us?') + '</b>' +
      '<button class="q-came-x" data-came="" aria-label="' + t('关闭', 'Close') + '">✕</button></div><div class="q-came-b">' +
      xs.map(function (x) { return '<button class="q-btn" data-came="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></section>';
  }
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-came]'); if (!b) return;
    var v = b.getAttribute('data-came'), box = b.closest('.q-came');
    if (!v) { track('came_close', { level: LEVEL }); box.remove(); return; }
    came(v); track('came_from', { v: v, level: LEVEL });
    box.innerHTML = '<p class="q-came-ty" role="status">' + t('谢谢，记下了。', 'Thank you, noted.') + '</p>';
  });
