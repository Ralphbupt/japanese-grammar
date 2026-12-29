const {
  ACCOUNT_API, ACCOUNT_API_STAGING, ACCOUNT_WS, AUDIO_ORIGIN, AB_ORIGIN, NOTES_ORIGIN, ADSENSE_PUB, AFF_IMG_HOSTS,
} = require("../config");
const { AI_JS_SRC } = require("./scripts");

// Content-Security-Policy connect-src allowlist: the browser itself refuses
// fetch/XHR/beacon to any origin not listed here, even if a script on the page
// were compromised. The AI host is parsed from site/ai-assistant.js (only the
// site's own relay since the own-key providers were removed, 2026-11-10);
// localhost/127.0.0.1 on any port covers the local relay and account worker.
// cloudflareinsights.com: Cloudflare Web Analytics, which the zone injects into
// every page (static.cloudflareinsights.com beacon script, allowed in script-src).
const AI_PROVIDER_HOSTS = [...new Set(
  [...AI_JS_SRC.matchAll(/(?:base|altBase): '(https?:\/\/[^'/]+)/g)]
    .map(m => m[1]).filter(h => !/localhost|127\.0\.0\.1/.test(h))
)];
const CSP_META = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/client https://static.cloudflareinsights.com${AB_ORIGIN}${NOTES_ORIGIN}; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: blob:${AFF_IMG_HOSTS}; media-src 'self' blob:${AUDIO_ORIGIN}; font-src 'self' data:; frame-src https://accounts.google.com/gsi/; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; connect-src 'self' ${ACCOUNT_API}${ACCOUNT_API_STAGING}${ACCOUNT_WS}${AB_ORIGIN}${NOTES_ORIGIN} https://cloudflareinsights.com https://accounts.google.com/gsi/ https://*.google-analytics.com https://*.analytics.google.com ${AI_PROVIDER_HOSTS.join(" ")}${AUDIO_ORIGIN} wss://generativelanguage.googleapis.com http://localhost:* https://localhost:* http://127.0.0.1:* https://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*">` +
  // Google AdSense site verification (applied 2026-11-18). Only this tag: no
  // ad script is loaded, so the CSP above stays as it is. dist/ads.txt names
  // the same publisher.
  `\n<meta name="google-adsense-account" content="${ADSENSE_PUB}">` +
  // Impact (Preply's affiliate network) site verification, 2026-11-26.
  `\n<meta name="impact-site-verification" value="14490140-b467-4166-8ba6-2526a16e30d6">`;
// Copies of the site (someone rebuilding the repo on their own domain): the
// host is checked against jpnotes.dev itself — not SITE, which a copy changes —
// and a copy gets a banner pointing to the original, a canonical link back to
// it and noindex. Local and LAN previews are left alone.
const CLONE_GUARD = `<script>(function(){var h=location.hostname;if(/(^|\\.)jpnotes\\.dev$/.test(h)||/^(localhost|127\\.0\\.0\\.1|\\[::1\\]|10\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[01])\\.)|\\.(local|localhost|test)$/.test(h)||location.protocol==='file:')return;var u='https://jpnotes.dev'+location.pathname;var c=document.querySelector('link[rel=canonical]');if(c)c.href=u;else{c=document.createElement('link');c.rel='canonical';c.href=u;document.head.appendChild(c);}var r=document.createElement('meta');r.name='robots';r.content='noindex';document.head.appendChild(r);document.addEventListener('DOMContentLoaded',function(){var zh=/^\\/zh\\//.test(location.pathname),d=document.createElement('div');d.setAttribute('style','position:sticky;top:0;z-index:9999;padding:.55rem 1rem;background:#e94560;color:#fff;font:14px/1.5 sans-serif;text-align:center');d.innerHTML=(zh?'这是 jpnotes.dev 的副本，内容可能已过时。最新版：':'This is a copy of jpnotes.dev and may be out of date. The original: ')+'<a style="color:#fff;font-weight:700" href="'+u+'">jpnotes.dev'+location.pathname+'</a>';document.body.insertBefore(d,document.body.firstChild);});})();</script>`;

const { TRAD_HEAD_JS } = require("./trad");
// Theme init script — runs synchronously in <head> before CSS evaluates,
// so the saved theme class is on <html> before paint (no flash of wrong theme).
// Default (no class) follows @media (prefers-color-scheme: dark).
const THEME_INIT_SCRIPT = `<script>
(function() {
  try {
    // 'light' is the paper theme; white and sepia are light themes with a tone.
    var t = localStorage.getItem('theme'), c = document.documentElement.classList;
    if (t === 'dark') c.add('theme-dark');
    else if (t === 'light' || t === 'white' || t === 'sepia' || t === 'blue') c.add('theme-light');
    if (t === 'white' || t === 'sepia' || t === 'blue') c.add('tone-' + t);
  } catch (e) {}
  // Experiments (ab.jpnotes.dev) that change the look keep their classes and
  // CSS in jp_ab_early, put on here before the first paint. "pending" hides
  // what the experiment script will still rebuild, for at most 1.5 s.
  try {
    var x = JSON.parse(localStorage.getItem('jp_ab_early') || 'null'), h = document.documentElement;
    if (x && x.cls) {
      h.className += ' ' + x.cls;
      if (x.css) { var st = document.createElement('style'); st.id = 'ab-early'; st.textContent = x.css; document.head.appendChild(st); }
      if (x.wait) { h.classList.add('ab-pending'); setTimeout(function() { h.classList.remove('ab-pending'); }, 1500); }
    }
  } catch (e) {}
})();
${TRAD_HEAD_JS}
</script>`;

// Apply saved furigana + language prefs without toggle UI (non-settings pages).
// Runs first thing in <body>: at the end it ran after first paint and the
// hidden language collapsed under the reader (home CLS 0.27).
const APP_PREFS_JS = `(function(){
  var STORE_KEY = 'jp_grammar_prefs';
  function loadPrefs() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch(e) { return {}; } }
  var prefs = loadPrefs();
  if (prefs.hideRuby) document.body.classList.add('hide-ruby');
  var forced = document.documentElement.getAttribute('data-force-lang');  // /zh/ pages
  // Nothing chosen yet and a browser that isn't Chinese: who comes here from a /zh/ page stays in Chinese,
  // on this page and the ones opened next (this tab only; LANG_REDIRECT_JS reads it too).
  function fromZh() { try { if (document.referrer.indexOf(location.origin + '/zh/') === 0) sessionStorage.setItem('jp_tab_zh', '1'); return sessionStorage.getItem('jp_tab_zh') === '1'; } catch(e) { return false; } }
  var isEn = forced ? forced === 'en' : ('isEn' in prefs) ? prefs.isEn : !/^zh/i.test(navigator.language || '') && !fromZh();
  if (isEn) document.body.classList.add('lang-en');
  // A page that carries both languages (the home page) says which one is showing: scripts that ask
  // the page's language (notes, the install card, the check-in picture) and browser extensions
  // read <html lang>, which the file gives as "en".
  if (!forced) document.documentElement.lang = isEn ? 'en' : document.documentElement.hasAttribute('data-trad') ? 'zh-Hant' : 'zh-CN';
})();`;

// <head> of single-language pages: a reader whose language is another one
// (saved preference, or a zh browser with none saved landing on the root
// English page) goes to that language's copy before anything paints. Only the
// root page follows the browser language, so a /zh/ link always shows
// Chinese. The language button (settings-modal.js) saves the choice and goes
// to the other copy.
const LANG_REDIRECT_JS = `(function(){
  var html = document.documentElement, page = html.getAttribute('data-force-lang');
  var prefs; try { prefs = JSON.parse(localStorage.getItem('jp_grammar_prefs')) || {}; } catch(e) { prefs = {}; }
  var tabZh; try { tabZh = sessionStorage.getItem('jp_tab_zh') === '1'; } catch(e) {}   // came by a Chinese home page (APP_PREFS_JS)
  var want = ('isEn' in prefs) ? (prefs.isEn ? 'en' : 'zh')
    : (page === 'en' && (tabZh || /^zh/i.test(navigator.language || ''))) ? 'zh' : page;
  var alt = want !== page && html.getAttribute('data-alt-' + want);
  // A board thread (/discuss/?t=<id>) exists in one language only: stay on its board.
  if (/\\/discuss\\/$/.test(location.pathname) && /[?&]t=/.test(location.search)) alt = null;
  // The new page's referrer will be this one: keep where the reader really came from (analytics.js; not in Europe, where it asks first).
  if (alt) try {
    var r = document.referrer, u = location.search.slice(1).split('&').filter(function(x) { return /^utm_/.test(x); }).join('&');
    if (r.split('/')[2] === location.host) r = '';
    if ((r || u) && !/^(Europe|Atlantic)\\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '')) sessionStorage.setItem('jp_ent', JSON.stringify({ r: r, q: u }));
  } catch(e) {}
  if (alt) location.replace(alt + location.search + location.hash);   // keep ?utm_… for GA
})();`;

// Speculation Rules (Chromium; ignored elsewhere): prefetch an internal page
// once the reader hovers a link for ~200ms, and prerender it on pointerdown,
// so the next lesson usually opens instantly. File URLs (audio, Anki decks,
// feed) are excluded — only directory-style pages are fetched.
// Service worker (site/sw.js → dist/sw.js): long-lived caching for audio and
// versioned scripts, plus offline reading of pages already visited.
const SW_REGISTER = `<script>
if ('serviceWorker' in navigator) window.addEventListener('load', function() {
  navigator.serviceWorker.register('/sw.js').catch(function() {});
});
</script>`;

const SPECULATION_RULES = `<script type="speculationrules">
{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/*.*"}}]},"eagerness":"moderate"}],
 "prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/*.*"}}]},"eagerness":"conservative"}]}
</script>`;

module.exports = {
  CSP_META, CLONE_GUARD, THEME_INIT_SCRIPT, APP_PREFS_JS, SW_REGISTER, SPECULATION_RULES, LANG_REDIRECT_JS,
};
