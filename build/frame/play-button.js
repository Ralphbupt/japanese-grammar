const { AUDIO_BASE } = require("../config");

// TTS for Japanese example sentences: adds a 🔊 button to every <li> that has
// a pre-generated Edge TTS mp3 (data-audio). The mp3 starts downloading when
// the pointer reaches the button (hover, or the touch itself), so playback
// starts almost as soon as the click lands.
const TTS_JS = `document.addEventListener('DOMContentLoaded', function(){
  // Only one sentence plays at a time. Clicking a second button stops the
  // first; clicking the button that is already playing stops it (toggle),
  // so repeated clicks never stack up overlapping playback.
  var current = null;      // the Audio currently playing
  var currentBtn = null;   // the button that started it

  function stopCurrent() {
    if (current) { current.pause(); current = null; }
    if (currentBtn) { currentBtn.classList.remove('playing'); currentBtn = null; }
  }

  // Inject 🔊 button ONLY on sentences with pre-generated Edge TTS audio.
  // No browser TTS fallback — quality is too poor to show.
  document.querySelectorAll('li[data-audio]').forEach(function(el) {
    var audioId = el.getAttribute('data-audio');
    var btn = document.createElement('button');
    btn.className = 'speak-btn';
    btn.textContent = '🔊';
    btn.title = '朗読';
    btn.setAttribute('aria-label', 'Read aloud');
    var ready = null;   // Audio already loading from a hover, consumed by the next click
    btn.addEventListener('pointerenter', function() {
      if (!ready) { ready = new Audio('${AUDIO_BASE}/' + audioId + '.mp3'); ready.preload = 'auto'; }
    });
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      if (currentBtn === btn) { stopCurrent(); return; }
      stopCurrent();
      var audio = ready || new Audio('${AUDIO_BASE}/' + audioId + '.mp3');
      ready = null;
      current = audio;
      currentBtn = btn;
      btn.classList.add('playing');
      function done() { if (current === audio) stopCurrent(); }
      audio.addEventListener('ended', done);
      audio.addEventListener('error', done);
      var p = audio.play();
      if (p && p.catch) p.catch(done);
      if (window.gaEvent) window.gaEvent('audio_play', { audio_id: audioId, page_path: location.pathname });
    });
    // Loose-list items wrap their text in a <p>; appending to the <li> would
    // drop the inline button below that block. Append inside the trailing <p>
    // so the 🔊 sits inline at the end of the sentence.
    var last = el.lastElementChild;
    var box = last && last.tagName === 'P' ? last : el;
    // Glue the 🔊 to the sentence's last character, so a full line wraps the
    // two together instead of leaving the button alone on the next line. The
    // translation line (.ex-tr) comes after the button, so skip its text.
    var tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, { acceptNode: function(n) {
      return /\\S/.test(n.data) && !n.parentNode.closest('rt, rp, .ex-tr') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    } });
    var tail = null, n;
    while ((n = tw.nextNode())) tail = n;
    if (!tail) { box.appendChild(btn); return; }
    var ruby = tail.parentNode.closest('ruby');
    if (ruby) tail = ruby;
    else {
      tail.data = tail.data.replace(/\\s+$/, '');
      if (tail.data.length > 1) tail = tail.splitText(tail.data.length - 1);
    }
    var glue = document.createElement('span');
    glue.style.whiteSpace = 'nowrap';
    tail.parentNode.insertBefore(glue, tail);
    glue.appendChild(tail);
    glue.appendChild(btn);
  });
});`;

module.exports = { TTS_JS };
