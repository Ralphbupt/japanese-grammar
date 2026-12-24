const fs = require("fs");
const path = require("path");
const { ROOT, SITE, DAY_TO_LESSON } = require("../config");

// Settings used to be a standalone page; it is now a modal on every page.
const settingsStubDir = path.join(ROOT, "dist", "settings");

function run(site) {
  fs.mkdirSync(settingsStubDir, { recursive: true });
  fs.writeFileSync(path.join(settingsStubDir, "index.html"), `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta http-equiv="refresh" content="0;url=${SITE}">
<link rel="canonical" href="${SITE}">
<meta name="robots" content="noindex">
<title>设置已移至弹窗 — ${SITE}</title>
</head>
<body>
<p>设置已改为页面内弹窗，正在跳转到 <a href="${SITE}">首页</a>…</p>
<script>location.replace(${JSON.stringify(SITE)})</script>
</body>
</html>`, "utf-8");

  // After renaming day → lesson, previously-indexed /dayNN/ URLs would 404.
  // After renaming day → lesson, previously-indexed /dayNN/ URLs would 404.
  // Generate a tiny page at each /dayNN/ that meta-refreshes to /lessonNN/.
  // Google's docs explicitly call <meta http-equiv="refresh" content="0;url=">
  // a 301-equivalent — old links and search results transition cleanly.
  let stubCount = 0;
  for (const [oldId, newId] of Object.entries(DAY_TO_LESSON)) {
    const newUrl = `${SITE}${newId}/`;
    const stubDir = path.join(ROOT, "dist", oldId);
    fs.mkdirSync(stubDir, { recursive: true });
    fs.writeFileSync(path.join(stubDir, "index.html"), `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta http-equiv="refresh" content="0;url=${newUrl}">
<link rel="canonical" href="${newUrl}">
<meta name="robots" content="noindex">
<title>已移动 — ${newUrl}</title>
</head>
<body>
<p>本页已迁移至 <a href="${newUrl}">${newUrl}</a></p>
<script>location.replace(${JSON.stringify(newUrl)})</script>
</body>
</html>`, "utf-8");
    stubCount++;
  }
  console.log(`  Generated ${stubCount} day → lesson redirect stubs`);
}

module.exports = { run };
