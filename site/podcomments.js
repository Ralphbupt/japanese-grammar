/* Podcast comments (2026-11-30): podcast.jpnotes.dev shows each episode's comment
 * section by framing /bridge/comments/?s=pod-284[-zh]&ep=/zh/ep/284/ — this page,
 * which runs the site's own comment box (notes.js, plus feedback.js for the private
 * 不公开 path). Being jpnotes.dev, it signs in, posts and is moderated exactly like a
 * lesson page's comments; the podcast page never sees the account.
 *
 * Messages with the parent (postMessage, only podcast.jpnotes.dev / localhost):
 *   out { jpc: 1, op: 'h', h }            content height, so the parent sizes the frame
 *   out { jpc: 1, op: 'ga', n, p }        notes.js / feedback.js events, sent by the podcast's GA
 *   in  { jpc: 1, op: 'theme', v: {...} } the podcast's colours (bg, text, muted, border, accent …)
 * Scope: p:pod-NNN (main show) / p:pod-n-NNN (all-Japanese show), '-zh' on Chinese pages,
 * like the site's own /zh/ copies. Notes record the page as /podcast<episode path>.
 */
(function () {
  if (window.parent === window) return;
  var q = new URLSearchParams(location.search);
  var s = q.get('s') || '', ep = q.get('ep') || '';
  if (!/^pod-(n-)?\d{1,4}(-zh)?$/.test(s) || !/^\/[\w\-\/]{1,60}$/.test(ep)) return;
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  function okOrigin(o) { return o === 'https://podcast.jpnotes.dev' || (LOCAL && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)); }
  var parentOrigin = null;
  try { var ref = document.referrer && new URL(document.referrer).origin; if (ref && okOrigin(ref)) parentOrigin = ref; } catch (e) {}
  function post(m) { if (parentOrigin) window.parent.postMessage(m, parentOrigin); }

  var zh = /-zh$/.test(s);
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  document.documentElement.setAttribute('data-force-lang', zh ? 'zh' : 'en');   // feedback.js reads this
  window.jpEmbed = 1;
  window.jpNotesPage = '/podcast' + ep;
  window.gaEvent = function (n, p) { post({ jpc: 1, op: 'ga', n: String(n), p: p || {} }); };
  // Sign-in happens on jpnotes.dev itself, in a new tab (a dialog inside this frame
  // would be cramped); notes.js notices the account once that tab has signed in.
  window.jpnotesOpenSettings = function () { window.open((LOCAL ? location.origin : 'https://jpnotes.dev') + '/?signin=podcast', '_blank', 'noopener'); };

  var box = document.createElement('div');
  box.className = 'jp-nt jp-nt-page jp-nt-cm';
  box.id = 'discuss';
  box.setAttribute('data-nt', 'p:' + s);
  box.setAttribute('data-fb', 'podcast');
  document.body.appendChild(box);

  // The frame paints its own background (a dark page with a light frame — or the
  // other way round — would show an opaque box), so it takes the page's --bg.
  // Links (owner replies may hold some) leave the frame.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && !/^#/.test(a.getAttribute('href'))) a.target = '_blank', a.rel = 'noopener';
  }, true);

  var VARS = { bg: '--bg', text: '--text', muted: '--text-muted', border: '--border', accent: '--ui', accentSoft: '--ui-soft', onAccent: '--ui-on', alt: '--surface-2' };
  window.addEventListener('message', function (e) {
    if (!okOrigin(e.origin) || e.source !== window.parent) return;
    var m = e.data;
    if (!m || m.jpc !== 1) return;
    parentOrigin = e.origin;
    if (m.op === 'theme' && m.v) {
      var st = document.documentElement.style;
      Object.keys(VARS).forEach(function (k) { var v = m.v[k]; if (typeof v === 'string' && /^[#\w(),.\s%-]{1,40}$/.test(v)) st.setProperty(VARS[k], v); });
      if (m.v.accent) st.setProperty('--link', m.v.accent), st.setProperty('--accent', m.v.accent);
      if (m.v.alt) st.setProperty('--chip-bg', m.v.alt), st.setProperty('--card-bg', m.v.alt), st.setProperty('--panel-bg', m.v.alt), st.setProperty('--row-alt', m.v.alt);
      st.colorScheme = m.v.dark ? 'dark' : 'light';
    }
  });

  var lastH = 0;
  function size() { var h = Math.ceil(document.documentElement.getBoundingClientRect().height); if (h !== lastH) { lastH = h; post({ jpc: 1, op: 'h', h: h }); } }
  if (window.ResizeObserver) new ResizeObserver(size).observe(document.documentElement);
  window.addEventListener('load', size);
  post({ jpc: 1, op: 'ready' });
})();
