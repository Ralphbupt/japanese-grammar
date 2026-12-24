const { Marked } = require("marked");
const { NOTES_SRC } = require("./config");
const { fetchDiscuss } = require("./talk/threads");
const { discoverFiles } = require("./text/files");
const { initKuroshiro } = require("./text/furigana");

async function run(site) {
  console.log("Initializing kuroshiro...");
  const kuro = await initKuroshiro();
  console.log("Kuroshiro ready.");
  if (NOTES_SRC) await fetchDiscuss();

  const today = new Date().toISOString().slice(0, 10);
  const groups = discoverFiles();
  const marked = new Marked({ gfm: true, breaks: false });
  // No strikethrough: the notes write ranges as 越~越~ / 别说~就连~也, which GFM
  // would turn into <del>. Put the tildes back.
  marked.use({ renderer: { del(token) { const t = token.raw.startsWith("~~") ? "~~" : "~"; return t + this.parser.parseInline(token.tokens) + t; } } });

  Object.assign(site, { kuro, today, groups, marked });
}

module.exports = { run };
