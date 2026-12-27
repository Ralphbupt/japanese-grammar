const fs = require("fs");
const path = require("path");
const { ROOT, SITE_PATH } = require("../config");

function run(site) {
  // (String.raw: without it the backslashes of the script are lost and none of it runs.)
  // 404: first try to fix the URL (AI tools and people type /n2/ for /N2/, or
  // /zh/ for the Chinese home), then offer the pages readers actually look for.
  fs.writeFileSync(path.join(ROOT, "dist/404.html"), String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>Page not found – jpnotes.dev</title>
<script>
(function() {
  var p = location.pathname, q = location.search + location.hash;
  if (/^\/zh\/?$/.test(p)) {
    try { var pr = JSON.parse(localStorage.getItem('jp_grammar_prefs')) || {}; pr.isEn = false; localStorage.setItem('jp_grammar_prefs', JSON.stringify(pr)); } catch (e) {}
    return location.replace('${SITE_PATH}' + q);
  }
  // Level overviews are /N1/…/N5/ (also under /zh/); every other path is lower case.
  // A link typed into a post takes the text after it along (/zh/n5-words/（N5～N1): no address here has such characters.
  var fixed = p.replace(/(%[89a-f][0-9a-f]|[^ -~]|%2[2c]|%3[bce]|[(),;"'<>]).*$/i, '').toLowerCase().replace(/^(\/zh)?\/n([1-5])(\/|$)/, '$1/N$2$3');
  if (!/\/$/.test(fixed) && !/\.[a-z0-9]+$/.test(fixed)) fixed += '/';
  if (fixed !== p) location.replace(fixed + q);
})();
</script>
<style>
  body { font-family: -apple-system, "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; padding: env(safe-area-inset-top, 0px) max(16px, env(safe-area-inset-right, 0px)) env(safe-area-inset-bottom, 0px) max(16px, env(safe-area-inset-left, 0px)); background: #f6f4ef; color: #2b2a27; }
  @media (prefers-color-scheme: dark) { body { background: #14141e; color: #d4d4dc; } }
  .box { text-align: center; max-width: 30rem; }
  h1 { font-size: 3.5rem; margin: 0; }
  p { font-size: 1.1rem; margin: .8rem 0; }
  ul { list-style: none; padding: 0; margin: 1.2rem 0 0; line-height: 2; }
  a { color: #1f3d63; text-decoration: none; }
  @media (prefers-color-scheme: dark) { a { color: #a9c7ee; } }
</style>
</head>
<body>
<div class="box">
  <h1>404</h1>
  <p>Page not found · 页面不存在</p>
  <ul>
    <li><a href="${SITE_PATH}practice/">JLPT practice questions · 练习题</a></li>
    <li><a href="${SITE_PATH}listening/">Listening practice · 听力练习</a></li>
    <li><a href="${SITE_PATH}">Home · 首页</a></li>
  </ul>
</div>
</body>
</html>`, "utf-8");
}

module.exports = { run };
