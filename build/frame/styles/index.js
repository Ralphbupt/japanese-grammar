const fs = require("fs"), path = require("path");
const { minifyCss } = require("../scripts");

// ─── CSS ───
// Dark theme tokens ("sumi": warm ink black, paper text, vermilion pen).
// Contrast on --bg / --card-bg: text ≥ 11:1, muted ≥ 6:1, accent ≥ 4.9:1.
const DARK_VARS = `
  --bg: #14141e;
  --sidebar-bg: #0a0a14;
  --sidebar-text: #b8b8c4;
  --sidebar-heading: #f0f0f5;
  --sidebar-border: rgba(255,255,255,.08);
  --sidebar-hover-bg: rgba(255,255,255,.06);
  --sidebar-hover-text: #fff;
  --card-bg: #1f1f2e;
  --border: #2d2d44;
  --text: #d4d4dc;
  --text-strong: #f0f0f5;
  --text-muted: #a8a8b8;
  --text-subtle: #888;
  --word-bg: #25253a;
  --surface-2: #25253a;
  --row-alt: rgba(255,255,255,.025);
  --panel-bg: #1b1b28;
  --chip-bg: #25253a;
  --chip-text: #e4e4ec;
  --word-border: #3a3a55;
  --code-bg: #1f1f2e;
  --ruby-color: #a8a8b8;
  --accent: #ee5a70;
  --accent-soft: rgba(233,69,96,.14);
  --ui: #a9c7ee; --ui-on: #10131c; --ui-soft: rgba(169,199,238,.14);
  --link: #a9c7ee;
  --selection-bg: #3b6fd6;
  --selection-fg: #fff;
  --shadow-sm: 0 1px 3px rgba(0,0,0,.3);
  --shadow-md: 0 2px 12px rgba(0,0,0,.35);
  --shadow-hover: 0 4px 18px rgba(0,0,0,.4);
`;
// The few dark rules tokens can't express, for one theme selector prefix.
function darkRules(p) {
  return `
${p} .breadcrumb { color: var(--text-muted) !important; }
${p} blockquote { background: rgba(233, 69, 96, 0.08); }
`;
}
// The stylesheet of every page, inline. Order counts: of two rules as strong as each other the later file wins.
const PARTS = [
  "cards",          // lines and cards under a page: listening, the level picker, the italki card
  "themes",         // colours of the light themes; the focus ring
  "sidebar",        // the sidebar
  "text",           // headings, furigana, examples, tables, checklists, code
  "lesson",         // a lesson: lead, the end of a point and of the lesson, 🔊 buttons, links
  "modules",        // the header and tabs of the study modules
  "checklist",      // 语法清单
  "past-grammar",   // 历年考点
  "lesson-head",    // a lesson's title, point headings, folded word table, footer
  "narrow",         // phones: the sidebar as a drawer, the top bar
  "home",           // the home page
  "dark",           // the dark theme
  "search",         // search
  "top-bar",        // the header on wide screens, theme and share menus
  "settings",       // the settings dialog, account, consent bar
];
const CSS = minifyCss("\n" + PARTS.map((p) => fs.readFileSync(path.join(__dirname, p + ".css"), "utf-8")).join("")
  .replaceAll("%%DARK_VARS%%", DARK_VARS).replace(/%%DARK_RULES (.+?)%%/g, (m, sel) => darkRules(sel)));

module.exports = { CSS };
