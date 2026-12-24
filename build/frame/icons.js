const fs = require("fs");
const path = require("path");
const { ROOT } = require("../config");

function loadIcon(file) {
  return fs.readFileSync(path.join(ROOT, "assets/icons", file), "utf-8")
    .replace(/\s*class="[^"]*"/g, "")
    .replace(/\s*width="24"/g, "")
    .replace(/\s*height="24"/g, "");
}

const ICON_SIDEBAR = loadIcon("sidebar.svg");
const ICON_SEARCH = loadIcon("search.svg");
const ICON_SHARE = loadIcon("share.svg");
// Ask AI: sparkles, not a speech bubble — the bubble read as the discussion board (2026-11-26).
const ICON_CHAT = loadIcon("sparkles.svg");
const ICON_SETTINGS = loadIcon("settings.svg");
const ICON_USER = loadIcon("user.svg");

module.exports = { ICON_SEARCH, ICON_USER, ICON_SIDEBAR, ICON_CHAT };
