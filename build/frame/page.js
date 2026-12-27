const fs = require("fs");
const path = require("path");
const { ROOT, SITE, SITE_PATH, PAGE_LANGS } = require("../config");
const { COMMENT_PAGES } = require("./comments");
const { speakDev, skillTabs, moduleHead, mineHead } = require("./heads");
const { crumbs } = require("./nav");
const { kanaPage } = require("../learn/kana");
const { PROMPT_COPY_JS } = require("../learn/prompts");

function stripLangBlocks(html, lang) {
  const open = new RegExp(`<(span|div|p)\\b[^>]*\\bclass="(?:[^"]*\\s)?lang-${lang}(?:\\s[^"]*)?"[^>]*>`, "g");
  let out = "", i = 0, m;
  while ((m = open.exec(html))) {
    const tags = new RegExp(`<${m[1]}\\b[^>]*>|</${m[1]}>`, "g");
    tags.lastIndex = m.index + m[0].length;
    let depth = 1, t;
    while (depth && (t = tags.exec(html))) depth += t[0][1] === "/" ? -1 : 1;
    if (depth) break; // unbalanced markup: leave the rest untouched
    out += html.slice(i, m.index);
    i = open.lastIndex = tags.lastIndex;
  }
  return out + html.slice(i);
}

// ─── Lesson page presentation ───
// Last pass over a lesson's HTML before it is written: markup for layout only.
// Every visible character stays where it was (textContent is unchanged), so
// ids, search, cross-links, the AI panel's section reading and SEO see the
// same text; earlier passes (search index, cross-link index) already ran.

// Call fn(inner, lang) for each top-level <span class="lang-xx"> in `html`
// (nested spans inside are kept whole); with none, fn(html, null).
function mapLangSpans(html, fn) {
  const open = /<span class="lang-(zh|en)">/g;
  let out = "", i = 0, m, any = false;
  while ((m = open.exec(html))) {
    const tags = /<span\b[^>]*>|<\/span>/g;
    tags.lastIndex = m.index + m[0].length;
    let depth = 1, t;
    while (depth && (t = tags.exec(html))) depth += t[0][1] === "/" ? -1 : 1;
    if (depth) return any ? out + html.slice(i) : fn(html, null);
    const inner = html.slice(m.index + m[0].length, t.index);
    out += html.slice(i, m.index) + m[0] + fn(inner, m[1]) + "</span>";
    i = open.lastIndex = tags.lastIndex;
    any = true;
  }
  return any ? out + html.slice(i) : fn(html, null);
}

const plainOf = (h) => h.replace(/<(rt|rp)>[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "");

// Turn a rendered multilingual page into its `lang` copy: drop the other
// languages' blocks inside <main>, and (outside the root language) point
// links to pages that have a copy in this language at /<dir>… so readers and
// crawlers stay on the same side.
function localizePage(html, lang, ids) {
  const a = html.indexOf('<main id="content"');
  const b = html.indexOf("</main>", a);
  if (a >= 0 && b > a) {
    let main = html.slice(a, b);
    for (const other of PAGE_LANGS) if (other.code !== lang.code) main = stripLangBlocks(main, other.code);
    html = html.slice(0, a) + main + html.slice(b);
  }
  if (!lang.dir) return html;
  const origin = SITE.replace(/^(https?:\/\/[^/]+).*$/, "$1").replace(/[.]/g, "\\.");
  const link = new RegExp(`(<a\\b[^>]*?\\bhref=")(?:${origin})?${SITE_PATH}([A-Za-z0-9_-]+)/(?=[#"?])`, "g");
  const home = new RegExp(`(<a\\b[^>]*?\\bhref=")(?:${origin})?${SITE_PATH}(?=[#"?])`, "g");
  return html.replace(link, (m, pre, id) => (ids.has(id) ? `${pre}${SITE_PATH}${lang.dir}${id}/` : m)).replace(home, (m, pre) => `${pre}${SITE_PATH}${lang.dir}`);
}

// URL bits for page `id` in language `lang`: canonical url, the <html>
// attributes (data-force-lang pins the UI language, data-alt-xx is where
// switching to xx goes) and hreflang links.
function langVariant(id, lang) {   // id "" = the home page (/ and /zh/, since 2026-12-28)
  const others = PAGE_LANGS.filter(o => o !== lang), tail = id ? `${id}/` : "";
  const at = (o) => `${SITE}${o.dir}${tail}`;
  return {
    id,
    url: at(lang),
    htmlAttrs: ` data-force-lang="${lang.code}"` + others.map(o => ` data-alt-${o.code}="${SITE_PATH}${o.dir}${tail}"`).join(""),
    hreflang: PAGE_LANGS.flatMap(o => [o.hreflang, ...(o.also || [])].map(h => `\n<link rel="alternate" hreflang="${h}" href="${at(o)}">`)).join("")
      + `\n<link rel="alternate" hreflang="x-default" href="${at(PAGE_LANGS[0])}">`,
  };
}

// Write a page's copy in `lang` to dist/<dir><id>/index.html.
// One icon set: the emoji that label practice kinds and dates in generated
// text become Lucide line icons (the toolbar's set). Only text between tags in
// <body> is touched, never attributes, <head>, scripts or styles.
const ICO_SVG = (d) => `<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  "✍": ICO_SVG('<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>'),
  "🎧": ICO_SVG('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>'),
  "⏱": ICO_SVG('<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>'),
  "📖": ICO_SVG('<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>'),
  "🔤": ICO_SVG('<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>'),
  "🗂": ICO_SVG('<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>'),
  "📚": ICO_SVG('<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>'),
  "📅": ICO_SVG('<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>'),
  // notebook-pen: the 笔记 tab of the review bar (/my-notes/)
  "✎": ICO_SVG('<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>'),
};
const ICON_RE = new RegExp(`(${Object.keys(ICONS).join("|")})\\uFE0F?\\s?`, "gu");
// Structured data as one object: a list of schema objects becomes
// { "@context", "@graph": [...] } (2026-11-26). Same meaning for search
// engines, but some in-app / Safari scripts read r["@context"] from each
// ld+json block and threw on a bare array (GA js_error on the home page).
function ldGraph(html, home) {   // home = the address of the home page in this language: the first step of a breadcrumb
  return html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (m, a, json, b) => {
    let v; try { v = JSON.parse(json); } catch (e) { return m; }
    let moved = false;
    if (home) for (const o of [].concat(v)) if (o && o["@type"] === "BreadcrumbList") for (const x of o.itemListElement || []) if (x.item === SITE && x.item !== home) { x.item = home; moved = true; }
    if (!Array.isArray(v) && moved) return a + JSON.stringify(v).replace(/</g, "\\u003c") + b;
    if (!Array.isArray(v)) return m;
    const graph = v.map((o) => { const { ["@context"]: _c, ...rest } = o; return rest; });
    return a + JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") + b;
  });
}
function iconize(html) {
  const at = html.search(/<body[\s>]/i);
  if (at < 0) return html;
  const body = html.slice(at).replace(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)|>([^<]+)</gi,
    (m, block, text) => (block ? block : ">" + text.replace(ICON_RE, (x, e) => ICONS[e]) + "<"));
  return html.slice(0, at) + body;
}
function writeLangPage(id, lang, html) {
  const cid = id.toLowerCase();
  if (html.includes(`data-nt="p:${cid}"`) && id !== "discuss") {
    const tt = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || id;
    (COMMENT_PAGES[cid] = COMMENT_PAGES[cid] || {})[lang.code] = id === "guides" ? (lang.code === "en" ? "Guides" : "专题") : tt.replace(/&amp;/g, "&").split(/ [—|–-] | \| |[:：]/)[0].trim().slice(0, 60);
  }
  const dir = path.join(ROOT, "dist", lang.dir, id);
  fs.mkdirSync(dir, { recursive: true });
  // Bing mostly ignores hreflang and goes by the declared language, so every
  // copy also states it here (without this, Chinese queries landed on the
  // English /N2/ etc. in Bing, shown with a "Translate this result" link).
  if (!/http-equiv="Content-Language"/i.test(html)) {
    const meta = `<meta http-equiv="Content-Language" content="${lang.htmlLang}">`;
    html = /<meta charset="[^"]*">/i.test(html)
      ? html.replace(/<meta charset="[^"]*">/i, (m) => `${m}\n${meta}`)
      : html.replace(/<head>/i, `<head>\n${meta}`);
  }
  html = speakDev(id, lang, mineHead(id, lang, moduleHead(id, lang, skillTabs(id, lang, crumbs(id, lang, html)))));
  // Links inside the site carry no host: a preview copy (pre.jpnotes.dev, localhost) must not send its reader to the live site.
  html = html.replace(new RegExp(`(<a\\b[^>]*?\\bhref=")${SITE.replace(/[.]/g, "\\.")}`, "g"), (m, pre) => pre + SITE_PATH);
  // The test-tips guide: level chips + practice links (site/tips-level.js, inlined after iconize so its strings stay as written).
  let out = ldGraph(iconize(html), SITE + lang.dir);
  if (id === "jlpt-test-tips") out = out.replace(/<\/body>/i, () => `<script>${fs.readFileSync(path.join(ROOT, "site", "tips-level.js"), "utf-8")}</script>\n</body>`);
  // ```prompt blocks (text to paste into another app, e.g. the AI speaking prompts guide): wrapped lines and a copy button.
  if (out.includes('<pre><code class="language-prompt">')) {
    out = out.replace(/<pre><code class="language-prompt">/g, () => `<pre class="prompt"><button type="button" class="prompt-copy">${lang.code === "en" ? "Copy" : "复制"}</button><code>`)
      .replace(/<div class="pp-lv" data-pp hidden>/, `<div class="pp-lv" data-pp="${lang.code}" hidden>`)
      .replace(/<\/body>/i, () => `<script>${PROMPT_COPY_JS}</script>\n</body>`);
  }
  // The speaking prompts page: the copy button sits in each way's row, the prompt opens on demand.
  if (out.includes('<details class="pp"')) out = out
    .replace(/(<details class="pp"[^>]*><summary>[\s\S]*?)(<\/summary>\s*<pre class="prompt">)(<button[^>]*>[^<]*<\/button>)/g, (m, a, b, btn) => `${a}${btn}${b}`);
  if (out.includes('<pre><code class="language-kana">')) out = kanaPage(out, lang);
  fs.writeFileSync(path.join(dir, "index.html"), out, "utf-8");
}

module.exports = { ldGraph, iconize, mapLangSpans, plainOf, localizePage, langVariant, writeLangPage, ICO_SVG };
