const { NOTES_SRC, SITE_PATH } = require("../config");
const { dsLatestHtml } = require("../talk/threads");

const commentBox = (id, kind, has) => NOTES_SRC && !has && /^[a-z0-9][a-z0-9-]{1,60}$/.test(id) ? `<div class="jp-nt jp-nt-page jp-nt-cm" id="discuss" data-nt="p:${id}" data-fb="${kind}"></div>` : "";

// Pages with a comment section, and their short names per language (from
// <title>): /discuss/ lists the ones that have public comments.
const COMMENT_PAGES = {};
// The end of a page that is neither a lesson nor a practice page (level overviews, lists): comments + the board.
function pageTalk(id) { return `${commentBox(id.toLowerCase(), "general")}<div id="quiz-feedback"></div>${NOTES_SRC ? dsLatestHtml() : ""}`; }
// Who made the questions and how they were checked: one line under a practice page (Google's "who / how", 2026-12-22).
function quizByline(en) {
  const u = `${SITE_PATH}${en ? "" : "zh/"}about/`;
  return `<p class="q-by">${en ? `Questions by <a href="${u}#author" rel="author">jpnotes</a>, written with AI assistance · <a href="${u}#how">how they were made and checked</a>` : `题目作者：<a href="${u}#author" rel="author">jpnotes</a>，由 AI 辅助编写 · <a href="${u}#how">怎么写、怎么检查</a>`}</p>`;
}

module.exports = { COMMENT_PAGES, commentBox, pageTalk, quizByline };
