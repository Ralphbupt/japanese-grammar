// /settings-modal.js, on every page: one script written in parts. DIALOG are pieces of one function (they share their
// names, no import, no export, like site/quiz/); each file of OWN is a function by itself.
const fs = require("fs"), path = require("path");
const { sameNames } = require("../join");

const DIALOG = [
  "look",             // theme, furigana, language
  "ads",              // the tutor cards (italki, Preply)
  "controls",         // the buttons that are on more than one page
  "share",            // window.jpShare
  "bar-dialog",       // the top bar, the language menu, the settings dialog
  "survey-invite",    // the survey's invitation under a finished set
  "start",            // the account button, a one-line notice, the start
];
const OWN = [
  "word-audio",       // the speaker beside a word
  "study-time",       // window.jpTime: study time, check-in and result pictures
  "extension-hint",   // the browser extension, where it is not installed
  "notice",           // the owner's notice at the top of the page
];

function settingsSource() {
  const read = (p) => fs.readFileSync(path.join(__dirname, p + ".js"), "utf-8"), parts = DIALOG.map(read);
  sameNames("site/settings", DIALOG, parts);
  return "(function () {\n" + parts.join("") + "})();\n" + OWN.map(read).join("");
}

module.exports = { settingsSource };
