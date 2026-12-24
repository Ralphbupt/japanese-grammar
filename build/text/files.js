const fs = require("fs");
const path = require("path");
const { ROOT, GRAMMAR_DIRS } = require("../config");

function discoverFiles() {
  const groups = [];
  for (const { dir, label } of GRAMMAR_DIRS) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    const files = fs
      .readdirSync(abs)
      .filter((f) => f.endsWith(".md"))
      // Plain code-unit order (lessons, then N*_grammar_list), except that
      // exam guides (jlpt-*) lead the guides group.
      .sort((a, b) => ((b === 'jlpt.md') - (a === 'jlpt.md')) || (/^jlpt-/.test(b) - /^jlpt-/.test(a)) || (a < b ? -1 : a > b ? 1 : 0));   // the JLPT hub, then the other JLPT guides
    if (files.length === 0) continue;
    groups.push({
      label,
      files: files.map((f) => ({
        id: f.replace(/\.md$/, "").replace(/^(lesson\d+).*/, "$1"),
        path: path.join(abs, f),
      })),
    });
  }
  return groups;
}

module.exports = { discoverFiles };
