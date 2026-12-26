const fs = require("fs");
const path = require("path");
const { ROOT, SITE_PATH, GOOGLE_CLIENT_ID, NOTES_LOADER } = require("../config");
const { CSP_META } = require("../frame/head");
const { AI_JS_BUNDLE, WORD_STATE_JS, SYNC_JS_HASH, FEEDBACK_JS_HASH } = require("../frame/scripts");

function run(site) {
  const { audioRequests, searchPoints } = site;

  // Write audio request list for build-audio.py
  fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, "dist", ".audio-requests.json"),
    JSON.stringify(audioRequests),
    "utf-8"
  );
  console.log(`  Tagged ${audioRequests.length} sentences with audio IDs.`);

  // ─── Search index ───
  // Lazy-fetched by the search modal on first open (keeps every page light).
  // One record per grammar point: id + slug (deep-link anchor), point title,
  // level, and the parent lesson title as context. Built in the h2 loop above.
  fs.writeFileSync(
    path.join(ROOT, "dist", "search-index.json"),
    JSON.stringify(searchPoints),
    "utf-8"
  );
  console.log(`  Wrote search-index.json (${searchPoints.length} grammar points).`);
  fs.writeFileSync(path.join(ROOT, "dist", "ai-assistant.js"), AI_JS_BUNDLE, "utf-8");
  fs.writeFileSync(path.join(ROOT, "dist", "settings-modal.js"), require("../../site/settings").settingsSource(), "utf-8");
  fs.writeFileSync(path.join(ROOT, "dist", "trad.js"), require("../frame/trad").TRAD_JS, "utf-8");
  // QR codes for the share menu's 微信扫一扫 (loaded only when it's opened).
  fs.copyFileSync(require.resolve("qrcode-generator/qrcode.js"), path.join(ROOT, "dist", "qrcode.js"));
  fs.cpSync(path.join(ROOT, "site", "kana"), path.join(ROOT, "dist", "kana"), { recursive: true });
  fs.copyFileSync(path.join(ROOT, "site", "sw.js"), path.join(ROOT, "dist", "sw.js"));
  // The browser extension's core dictionary + longest-match lookup (2026-12-08), for
  // tap-a-word on pages: dist/quiz/dict.json as is, dist/jpn-lookup.js = deinflect.js
  // + lookup.js (window.jpnDeinflect, window.jpnLookup). Loaded on demand only.
  {
    const ext = path.join(ROOT, "data", "lookup");
    fs.mkdirSync(path.join(ROOT, "dist", "quiz"), { recursive: true });
    fs.copyFileSync(path.join(ext, "dict.json"), path.join(ROOT, "dist", "quiz", "dict.json"));
    fs.writeFileSync(path.join(ROOT, "dist", "jpn-lookup.js"),
      fs.readFileSync(path.join(ext, "deinflect.js"), "utf-8") + "\n;\n" + fs.readFileSync(path.join(ext, "lookup.js"), "utf-8"), "utf-8");
  }
  // /bridge/ (2026-11-30): the podcast site (podcast.jpnotes.dev) loads this page in a
  // hidden iframe to save words into the reader's 生词本 and to know whether they are
  // signed in (site/bridge.js says how). Only podcast.jpnotes.dev may frame it (_headers).
  {
    const bjs = WORD_STATE_JS + fs.readFileSync(path.join(ROOT, "site", "bridge.js"), "utf-8");
    const bh = require("crypto").createHash("md5").update(bjs).digest("hex").slice(0, 8);
    fs.writeFileSync(path.join(ROOT, "dist", "bridge.js"), bjs, "utf-8");
    fs.mkdirSync(path.join(ROOT, "dist", "bridge"), { recursive: true });
    fs.writeFileSync(path.join(ROOT, "dist", "bridge", "index.html"), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="robots" content="noindex">${CSP_META.match(/<meta[^>]*>/)[0]}<title>jpnotes</title></head><body><script src="${SITE_PATH}sync.js?v=${SYNC_JS_HASH}" data-gclient="${GOOGLE_CLIENT_ID}"></script><script src="${SITE_PATH}bridge.js?v=${bh}"></script></body></html>`, "utf-8");
    // /bridge/comments/ (2026-11-30): an episode's comment section, framed by the
    // podcast page (site/podcomments.js says how): the site's own comment box —
    // notes.js, feedback.js for the private path — in the podcast's colours.
    const cjs = fs.readFileSync(path.join(ROOT, "site", "podcomments.js"), "utf-8");
    const ch = require("crypto").createHash("md5").update(cjs).digest("hex").slice(0, 8);
    fs.writeFileSync(path.join(ROOT, "dist", "podcomments.js"), cjs, "utf-8");
    fs.mkdirSync(path.join(ROOT, "dist", "bridge", "comments"), { recursive: true });
    const ccss = ":root{--bg:#f6f4ef;--text:#2b2a27;--text-muted:#605c55;--border:#e3dfd5;--ui:#b8283f;--ui-on:#fff;--ui-soft:#f4dfde;--link:#b8283f;--accent:#b8283f;--surface-2:#efece5;--chip-bg:#efece5;--card-bg:#efece5;--radius:8px;color-scheme:light}html,body{margin:0;padding:0;background:var(--bg)}#nt-toast{position:relative!important;right:auto!important;bottom:auto!important;margin-top:10px;max-width:none!important;box-shadow:none!important}body{color:var(--text);font:16px/1.6 Outfit,'PingFang SC','Hiragino Sans GB','Noto Sans SC','Microsoft YaHei',sans-serif;padding:2px}.jp-nt-cm{margin:0!important}";
    fs.writeFileSync(path.join(ROOT, "dist", "bridge", "comments", "index.html"), `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">${CSP_META.match(/<meta[^>]*>/)[0]}<title>jpnotes comments</title><style>${ccss}</style></head><body><script src="${SITE_PATH}podcomments.js?v=${ch}"></script><script src="${SITE_PATH}feedback.js?v=${FEEDBACK_JS_HASH}" defer></script>${NOTES_LOADER}</body></html>`, "utf-8");
  }
  // /cram/: a private page for invited Google accounts (noindex, not in the sitemap,
  // linked only from their account card). An empty shell; the content comes from
  // api.jpnotes.dev (worker/src/account.js, "Private extras").
  fs.mkdirSync(path.join(ROOT, "dist", "cram"), { recursive: true });
  fs.copyFileSync(path.join(ROOT, "site", "cram.html"), path.join(ROOT, "dist", "cram", "index.html"));
  // Real icon files: Google's result favicon needs a crawlable URL, not a data: URI
  const seals = require(path.join(ROOT, "lib", "seal-art.js"));   // the seals to collect: today.js sealMark()
  fs.mkdirSync(path.join(ROOT, "dist", "seals"), { recursive: true });
  for (const id of Object.keys(seals.ART)) fs.writeFileSync(path.join(ROOT, "dist", "seals", id + ".svg"), seals.svg(id));
  for (const f of fs.readdirSync(path.join(ROOT, "site", "icons"))) {
    fs.copyFileSync(path.join(ROOT, "site", "icons", f), path.join(ROOT, "dist", f));
  }
}

module.exports = { run };
