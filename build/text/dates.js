const path = require("path");
const { execSync } = require("child_process");
const { ROOT } = require("../config");

// ─── Helpers ───
function gitLastMod(filePath) {
  const t = gitLastModTime(filePath);
  return t ? t.slice(0, 10) : null;
}

// Full ISO timestamp of the last commit. The sitemap uses this rather than the
// bare date so indexnow.mjs can tell a second edit on the same day apart from
// no edit at all when it diffs the new sitemap against the deployed one.
// Commits whose subject starts with [typo] don't count: a corrected character is no new version of a page.
function gitLastModTime(filePath) { return gitTimes(filePath).last; }

// First commit date for a file (when it was added). Used as datePublished
// for Schema.org Article — Google differentiates published vs modified.
function gitFirstMod(filePath) { const t = gitTimes(filePath).first; return t ? t.slice(0, 10) : null; }

// path (file or folder) → { last, first }, read from the whole history in one call: a call a page took 6 s of a build.
let gitPaths = null;
function gitTimes(filePath) {
  if (!gitPaths) {
    gitPaths = new Map();
    try {
      const log = execSync("git -c core.quotepath=off log --no-renames --format=%x01%aI%x02%s --name-only -- grammar questions pages site build.js build", { encoding: "utf-8", cwd: ROOT, maxBuffer: 1 << 28 });
      for (const c of log.split("\x01").slice(1)) {   // newest first
        const [head, ...files] = c.split("\n"), [at, subject] = head.split("\x02"), typo = subject.startsWith("[typo]"), seen = new Set();
        for (const f of files) for (let p = f; p && p !== "." && !seen.has(p); p = path.posix.dirname(p)) {
          seen.add(p);
          const x = gitPaths.get(p) || { last: null, first: null };
          if (!typo && !x.last) x.last = at;
          x.first = at; gitPaths.set(p, x);
        }
      }
    } catch (e) { console.warn("  no git dates: " + e.message.split("\n")[0]); }
  }
  return gitPaths.get(path.relative(ROOT, path.resolve(ROOT, filePath)).split(path.sep).join("/")) || { last: null, first: null };
}

// Estimate reading time in minutes from HTML content. Counts CJK characters
// only (Chinese + hiragana + katakana + CJK ext) — Latin tokens contribute
// little to reading load on a Chinese-language Japanese grammar page.
// 250 chars/min is a conservative pace for educational content with kanji.
function computeReadingTime(html) {
  const text = html.replace(/<[^>]+>/g, "");
  const cjk = (text.match(/[一-鿿぀-ヿ㐀-䶿]/g) || []).length;
  return Math.max(1, Math.ceil(cjk / 250));
}

module.exports = { gitLastMod, gitFirstMod, computeReadingTime, gitLastModTime };
