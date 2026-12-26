const { SITE, SITE_PATH, NOTES_SRC } = require("../config");

// /discuss/ thread pages: helpers for the static copy (notes.js renders the live one).
// Threads = top-level notes with a title; replies in time order, the best answer first.
function dsThreads(list) {
  const kids = {};
  for (const n of list) if (n.re && !n.gone) (kids[n.re] = kids[n.re] || []).push(n);
  return list.filter((n) => !n.re && n.ti && !n.gone && /^[A-Za-z0-9_-]{6,24}$/.test(n.id))
    .map((th) => ({ th, rs: (kids[th.id] || []).sort((a, b) => (b.id === th.best) - (a.id === th.best) || a.at - b.at) }));
}
const dsEsc = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dsDate = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
function dsName(by, en) {
  by = by || {};
  if (by.o) return `<b>jpnotes</b>`;
  if (by.a) return `<b>${en ? "A reader" : "一位读者"}</b>`;
  return `<b>${dsEsc(by.n || (en ? "Reader " : "读者 ") + (by.tag || ""))}</b>${by.gh ? (en ? " (from GitHub)" : "（GitHub 旧评论）") : ""}`;
}
function dsAuthor(by, en) {
  by = by || {};
  if (by.o) return { "@type": "Organization", name: "jpnotes", url: SITE + (en ? "" : "zh/") + "about/" };
  return { "@type": "Person", name: by.a ? (en ? "A reader" : "一位读者") : by.n || (en ? "Reader " : "读者 ") + (by.tag || "") };
}
// Same rules as notes.js rich(): only the owner's posts carry links.
const DS_LINK_RE = /\[([^\]\n]{1,80})\]\(((?:https?:\/\/|\/)[^\s)]+)\)|(https?:\/\/[^\s<>()（）「」、。，]+)|\b((?:[a-z0-9-]+\.)+(?:com|dev|jp|net|org|io)(?:\/[^\s<>()（）「」、。，]*)?)/gi;
function dsRich(n) {
  // 〔题目 n3-l40-005〕 → a link that opens the question (as notes.js qref()).
  const text = (t) => dsEsc(t).replace(/〔(题目|Question) (n([1-5])-[a-z0-9-]{3,30})〕/g, (m, w, id, lv) => `<a href="${SITE_PATH}${w === "题目" ? "zh/" : ""}n${lv}-practice/#q=${id}">${w === "题目" ? "看这道题" : "See the question"}</a>`).replace(/\n/g, "<br>");
  if (!n.by || !n.by.o) return text(n.b);
  const b = String(n.b); let out = "", last = 0, m; DS_LINK_RE.lastIndex = 0;
  while ((m = DS_LINK_RE.exec(b))) {
    let label = m[1], href = m[2], end = DS_LINK_RE.lastIndex;
    if (!href) { const raw = m[3] || m[4], tr = raw.replace(/[.,;:!?]+$/, ""); end -= raw.length - tr.length; label = tr; href = m[3] ? tr : "https://" + tr; }
    const ext = !/^\/(?!\/)/.test(href);
    out += text(b.slice(last, m.index)) + `<a href="${dsEsc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${dsEsc(label)}</a>`;
    last = end; DS_LINK_RE.lastIndex = end;
  }
  return out + text(b.slice(last));
}
// /discuss/ threads with their own page (/discuss/t/<id>/, /zh/discuss/t/<id>/), for the sitemap: [path, lastmod, lang].
const DISCUSS_THREADS = [];
// The public /discuss/ notes per board language, fetched once at the start of main() (fetchDiscuss).
const DS_DATA = {};
async function fetchDiscuss() {
  const notesApi = (NOTES_SRC.match(/^https?:\/\/[^/]+/) || [])[0];
  if (!notesApi || process.env.DISCUSS_FETCH === "0") return;
  for (const code of ["en", "zh"]) {
    try {
      const r = await fetch(`${notesApi}/pub/p-discuss${code === "zh" ? "-zh" : ""}`, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      DS_DATA[code] = (await r.json()).notes || [];
    } catch (e) { console.warn(`  ⚠ /discuss/ threads (${code}) not fetched: ${e.message}`); }
  }
}
// Under every lesson, practice page and guide: three threads worth reading (the owner, 2026-12-27: useful things, less chat).
// First what readers asked since DS_SINCE, the last post first; then the hand-picked list in its order. Never the boards
// chat and site, nor our own notices. A useful new thread of ours: put its id in front here. Both languages; localizePage keeps one.
// Written at build time; site/settings/ads.js draws it again from the board when it is seen, by the same rules.
const DS_PICKS = {
  zh: ["tMEsXsKvpM7L", "7b1q81Gmevk3", "-Udw7HVxhUK3", "QKPmOmmdMPk7", "biqUbppAKdiZ"],   // past papers; the extension; coming to Japan; forms in apps; job sites
  en: ["1ybJaq63D8aV", "6_4_zRFmuJXS", "pS3oBVClU9CG", "jPUcwUjBIgS4"],
};
const DS_SINCE = Date.UTC(2026, 11, 27), DS_NOT = ["chat", "site"];
const DS_BOARD_NAMES = { say: ["怎么说", "How do you say…"], natural: ["这句自然吗", "Does this sound natural?"], nihongo: ["用日语写", "Write in Japanese"], grammar: ["语法问题", "Grammar"], jlpt: ["JLPT 备考", "JLPT prep"], work: ["在日本工作", "Working in Japan"], life: ["在日本生活", "Life in Japan"], chat: ["闲聊", "Free talk"], site: ["本站反馈", "Site feedback"] };
function dsLatestHtml(line) {   // line: under a grammar lesson, one link + the threads folded
  const part = (code) => {
    const en = code === "en", dir = en ? "" : "zh/";
    const all = dsThreads(DS_DATA[code] || []).map((x) => ({ ...x, last: Math.max(x.th.at, ...x.rs.map((r) => r.at)) })), pick = DS_PICKS[code];
    const asked = all.filter(({ th }) => !DS_NOT.includes(th.bd) && !(th.by && th.by.o) && th.at > DS_SINCE).sort((a, b) => b.last - a.last);
    const items = [...asked, ...pick.map((id) => all.find((x) => x.th.id === id)).filter((x) => x && !asked.includes(x))].slice(0, 3);
    if (!items.length) return "";
    const names = dsEsc(JSON.stringify(Object.fromEntries(Object.entries(DS_BOARD_NAMES).map(([k, v]) => [k, v[en ? 1 : 0]])))), box = `<ul data-ds-box="${code}" data-bd="${names}" data-pick="${pick.join(" ")}" data-since="${DS_SINCE}" data-at="${Math.max(...(DS_DATA[code] || []).map((n) => n.at))}">`;
    const li = items.map(({ th, rs }) => `<li><a href="${SITE_PATH}${dir}discuss/t/${th.id}/" data-ds-latest>${dsEsc(th.ti)}</a><small>${(DS_BOARD_NAMES[th.bd] || DS_BOARD_NAMES.chat)[en ? 1 : 0]}${rs.length ? ` · ${en ? `${rs.length} ${rs.length === 1 ? "reply" : "replies"}` : `${rs.length} 条回复`}` : ""}</small></li>`).join("");
    if (line) return `<div class="lang-${code}"><a class="ds-more" href="${SITE_PATH}${dir}discuss/" data-ds-latest>${en ? "Questions about Japanese? Go to the discussion board →" : "前往讨论区，交流日语学习问题 →"}</a><details class="le-fold" data-le="board"><summary>${en ? "Threads worth reading" : "推荐的帖子"}</summary>${box}${li}</ul></details></div>`;
    return `<div class="lang-${code}"><h2>${en ? "From the discussion board" : "讨论区推荐"}</h2>${box}${li}</ul><a class="ds-more" href="${SITE_PATH}${dir}discuss/" data-ds-latest>${en ? "Ask a question or join in →" : "去讨论区提问、聊聊 →"}</a></div>`;
  };
  const h = part("zh") + part("en");
  return h ? `<style>body.quiz-busy .ds-latest{display:none}.ds-latest{margin:2rem 0 1rem;padding:1rem 1.2rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}.ds-latest h2{font-size:1.05rem;margin:0 0 .5rem}.ds-latest ul{list-style:none;margin:0 0 .6rem;padding:0}.ds-latest li{padding:.35rem 0;border-bottom:1px solid var(--border)}.ds-latest li:last-child{border-bottom:0}.ds-latest li a{color:var(--text-strong);text-decoration:none}.ds-latest li a:hover{color:var(--link)}.ds-latest small{display:block;color:var(--text-muted);font-size:.82rem}.ds-latest .ds-more{font-size:.92rem;color:var(--link);text-underline-offset:2px}</style><section class="ds-latest${line ? " ds-line" : ""}">${h}</section>` : "";
}

module.exports = {
  dsLatestHtml, fetchDiscuss, dsThreads, dsDate, dsName, dsAuthor, dsRich, DISCUSS_THREADS, DS_DATA,
};
