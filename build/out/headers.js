const fs = require("fs");
const path = require("path");
const { ROOT, ADSENSE_PUB, MOVED_PAGES, DAY_TO_LESSON } = require("../config");

function run(site) {
  // Cloudflare (deploy/wrangler.site.toml serves dist/ as static assets) reads
  // these two files and does not publish them.
  // _redirects, answered before any file is looked up:
  //   - the old /dayNN/ addresses as real 301s (the meta-refresh stubs above
  //     only matter on hosts without redirect rules, i.e. the mirror);
  //   - every page without its trailing slash, as a 301 like GitHub Pages gave
  //     (Cloudflare's own redirect for that is a temporary 307).
  // _headers: nothing may be sniffed as another type or framed, HTTPS only,
  // COOP that still lets the Google sign-in popup talk back; the Anki packages
  // (an extension Cloudflare has no type for) download as files. Caching stays
  // at Cloudflare's default, revalidating with an ETag on every request, which
  // is always fresh; long-lived caching of ?v= files is the service worker's job.
  {
    const dist = path.join(ROOT, "dist"), rules = [], moved = new Set(Object.keys(DAY_TO_LESSON));
    for (const [oldId, newId] of Object.entries(DAY_TO_LESSON)) rules.push(`/${oldId} /${newId}/ 301`, `/${oldId}/ /${newId}/ 301`);
    // Pages renamed after going live: both language copies, with and without the
    // slash; a copy left in dist/ by an earlier local build is removed.
    for (const [oldId, newId] of Object.entries(MOVED_PAGES))
      for (const pre of ["", "/zh"]) {
        rules.push(`${pre}/${oldId} ${pre}/${newId}/ 301`, `${pre}/${oldId}/ ${pre}/${newId}/ 301`);
        moved.add(`${pre.slice(1)}${pre ? "/" : ""}${oldId}`);
        fs.rmSync(path.join(dist, pre.slice(1), oldId), { recursive: true, force: true });
      }
    const walk = (rel) => {
      for (const e of fs.readdirSync(path.join(dist, rel), { withFileTypes: true })) {
        if (!e.isDirectory()) continue;
        const sub = rel ? `${rel}/${e.name}` : e.name;
        if (!moved.has(sub) && fs.existsSync(path.join(dist, sub, "index.html"))) rules.push(`/${sub} /${sub}/ 301`);
        walk(sub);
      }
    };
    walk("");
    if (!rules.includes("/anki /anki/ 301")) rules.push("/anki /anki/ 301");   // written later, by build-anki.js
    // A level overview typed (or linked from its comments, whose ids are lower-case) as /n2/.
    for (const l of ["5", "4", "3", "2", "1"]) for (const z of ["", "/zh"]) rules.push(`${z}/n${l} ${z}/N${l}/ 301`, `${z}/n${l}/ ${z}/N${l}/ 301`);
    for (const l of ["5", "4", "3", "2", "1"]) for (const z of ["", "/zh"]) rules.push(`${z}/n${l}-news-audio ${z}/n${l}-news/ 301`, `${z}/n${l}-news-audio/ ${z}/n${l}-news/ 301`);   // one page since 2026-12-31
    if (rules.length > 2000) throw new Error(`_redirects: ${rules.length} rules, Cloudflare allows 2,000 static ones`);
    fs.writeFileSync(path.join(dist, "_redirects"), rules.join("\n") + "\n", "utf-8");
    // Pages say UTF-8 in the header too: Cloudflare sends a bare "text/html", and
    // crawlers that don't read <meta charset> (OER Commons' tag import, ad
    // previews) then decode as Latin-1 — 日本語 and emoji came out as mojibake / "??".
    // Pages live at /, /x/ and /x/y/; a placeholder never matches a file with an extension.
    const HTML_UTF8 = ["/", "/:a/", "/:a/:b/"].map((p) => `${p}\n  Content-Type: text/html; charset=utf-8\n`).join("\n");
    fs.writeFileSync(path.join(dist, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n  Strict-Transport-Security: max-age=31536000; includeSubDomains\n  Cross-Origin-Opener-Policy: same-origin-allow-popups\n  X-Frame-Options: DENY\n  Content-Security-Policy: frame-ancestors 'none'\n\n" + HTML_UTF8 + "\n/anki/*.apkg\n  Content-Type: application/octet-stream\n  Content-Disposition: attachment\n\n/cram/*\n  X-Robots-Tag: noindex, nofollow\n\n/past/*\n  X-Robots-Tag: noindex, nofollow\n\n/speak/*\n  X-Robots-Tag: noindex, nofollow\n\n/zh/speak/*\n  X-Robots-Tag: noindex, nofollow\n\n/bridge/\n  ! X-Frame-Options\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors https://podcast.jpnotes.dev\n  X-Robots-Tag: noindex, nofollow\n\n/bridge/comments/\n  ! X-Frame-Options\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors https://podcast.jpnotes.dev\n  X-Robots-Tag: noindex, nofollow\n", "utf-8");
    // AdSense: the publisher authorised to sell ads on this site (the head meta tag is the verification).
    fs.writeFileSync(path.join(dist, "ads.txt"), `google.com, ${ADSENSE_PUB.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`, "utf-8");
    console.log(`  Generated dist/_redirects (${rules.length} rules), dist/_headers, dist/ads.txt`);
  }
}

module.exports = { run };
