
/* Word audio: any <button class="wa-btn" data-wa="word" data-war="reading"> on any page says the
 * word. A clip made for the level word lists (tools/word-audio.py; quiz/wa/<n>.json = { "word|reading":
 * clip id }, n = first character's code % 32, "" = where the clips are). No clip, no button: it is shown (.wa-ok) once
 * its clip is known. Until 2026-12-25 the browser's own voice read those words; it sounds bad (the owner) and is gone.
 * Pages only write the button (waBtn in their script). GA word_audio {src: clip | none, via}. */
(function () {
  var shard = {}, player = null;
  var css = '.wa-btn:not(.wa-ok){display:none!important}.wa-btn{display:inline-flex;align-items:center;justify-content:center;width:1.9rem;height:1.9rem;vertical-align:middle;margin-left:.35rem;border:1px solid var(--border,#ccc);border-radius:50%;background:transparent;color:var(--ui,#2563d9);cursor:pointer;padding:0;font-size:1rem;line-height:1}.wa-btn:hover{border-color:var(--ui,#2563d9);background:var(--ui-soft,rgba(37,99,217,.08))}.wa-btn svg{width:16px;height:16px}.wa-btn.wa-none{opacity:.35;cursor:default}.wa-btn.wa-sm{width:1.6rem;height:1.6rem}.wa-btn.wa-sm svg{width:14px;height:14px}';
  try { var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); } catch (e) {}
  function load(w) {
    var n = w.codePointAt(0) % 32;
    return shard[n] || (shard[n] = fetch('/quiz/wa/' + n + '.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }));
  }
  function say(w, r, btn) {
    var via = (btn && btn.getAttribute('data-wav')) || '', done = function (src) {
      if (src === 'none' && btn) { btn.classList.add('wa-none'); btn.title = document.body.classList.contains('lang-en') ? 'No audio for this word yet' : '这个词暂时没有发音'; }
      try { if (window.gaEvent) window.gaEvent('word_audio', { src: src, via: via }); } catch (e) {}
    };
    load(w).then(function (d) {
      var id = d[w + '|' + (r || w)] || '';
      if (id && d['']) {
        try { if (player) player.pause(); } catch (e) {}
        player = new Audio(d[''] + id + '.mp3');
        var p = player.play(); if (p && p.catch) p.catch(function () {});
        return done('clip');
      }
      done('none');
    });
  }
  function show() {
    [].forEach.call(document.querySelectorAll('.wa-btn[data-wa]:not([data-wk])'), function (b) {
      var w = b.getAttribute('data-wa');
      b.setAttribute('data-wk', '1');
      if (w) load(w).then(function (d) { if (d[''] && d[w + '|' + (b.getAttribute('data-war') || w)]) b.classList.add('wa-ok'); });
    });
  }
  var due = false;
  function soon() { if (due) return; due = true; setTimeout(function () { due = false; show(); }, 30); }
  try { new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  soon();
  window.jpWordAudio = { say: say };
  // capture: the button sits inside cards and rows that have click handlers of their own
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.wa-btn[data-wa]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    say(b.getAttribute('data-wa'), b.getAttribute('data-war') || '', b);
  }, true);
})();

