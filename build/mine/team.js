// /team/ (2026-12-27, the owner: 组队打卡): a small team that checks in together. Only a look at the page so far: the
// teammates are examples and nothing is sent, so it is written with TEAM_PAGE=1 (the preview) and never on the live
// site. The reader's own row is real (site/today.js stamp()). Script: site/team.js.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { ROOT, SITE, SITE_PATH, PAGE_LANGS } = require("../config");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { TODAY_JS_SRC } = require("../frame/scripts");

const CSS = `<style>.tm-note{margin:1rem 0 1.2rem;padding:.7rem 1rem;border-radius:var(--radius);background:var(--ui-soft);font-size:.9rem;line-height:1.6}
.tm-views{display:flex;flex-wrap:wrap;gap:.4rem;margin:.5rem 0 0}.tm-views button{font:inherit;font-size:.88rem;min-height:2.4rem;padding:0 .9rem;border:1px solid var(--border);border-radius:999px;background:var(--card-bg);color:var(--text-muted);cursor:pointer}.tm-views [aria-pressed="true"]{border-color:var(--ui);color:var(--ui);font-weight:600}
.tm-card{margin:0 0 1.2rem;padding:1.2rem 1.4rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}
.tm-card h2{margin:0;padding:0;border:0;background:none;font-size:1.25rem;color:var(--text-strong)}.tm-card p{margin:.3rem 0 0;color:var(--text-muted);line-height:1.7}
.tm-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.8rem 1.5rem}.tm-run{text-align:right;line-height:1.3;color:var(--text-muted);font-size:.88rem}.tm-run b{font-size:1.9rem;color:var(--text-strong);font-variant-numeric:tabular-nums}
.tm-list{list-style:none;margin:1rem 0 0;padding:0}.tm-list li.tm-m{display:grid;grid-template-columns:2.6rem minmax(0,1fr) auto 6.6rem;align-items:center;gap:.5rem 1rem;margin:0;padding:.85rem 0;border-top:1px solid var(--border)}
.tm-av{display:flex;align-items:center;justify-content:center;width:2.5rem;height:2.5rem;border-radius:8px;background:var(--chip-bg);color:var(--text-strong);font:700 1.15rem/1 "Hiragino Mincho ProN","Yu Mincho",YuMincho,"Noto Serif JP",serif}
.tm-n b{display:block;color:var(--text-strong);overflow-wrap:anywhere}.tm-n small{color:var(--text-muted);font-size:.85rem}.tm-a{justify-self:end;text-align:right;font-size:.88rem;color:var(--text-muted)}
.tm-b{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 1.1rem;border:1px solid var(--border);border-radius:10px;background:none;color:var(--ui);font:inherit;font-weight:600;cursor:pointer}.tm-b:hover{border-color:var(--ui)}.tm-b.on{background:var(--ui);border-color:var(--ui);color:var(--ui-on)}.tm-b:disabled{opacity:.55;cursor:default}
.tm-seal{display:flex;align-items:center;gap:.8rem;padding:1rem 0;border-top:1px solid var(--border)}.tm-seal p{margin:0;font-size:.9rem}
.tm-foot{display:flex;flex-wrap:wrap;align-items:center;gap:.7rem;padding-top:1rem;border-top:1px solid var(--border)}.tm-foot p{margin:0;flex:1 1 14rem;font-size:.9rem}
.tm-f label{display:block;margin:1rem 0 .3rem;font-weight:600}.tm-f input{width:100%;max-width:24rem;min-height:44px;padding:0 .8rem;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text);font:inherit}.tm-f .tm-b{margin-top:1.1rem}
.tm-see{margin:.6rem 0 0;padding-left:1.2rem;line-height:1.8}.tm-say{min-height:1.6em;margin:.6rem 0 0;color:var(--text-strong)}
@media(max-width:640px){.tm-card{padding:1rem}.tm-list li.tm-m{grid-template-columns:2.6rem minmax(0,1fr) auto}.tm-list .ck-row{grid-column:1/-1;grid-row:2;justify-content:space-between}.tm-run{text-align:left}}</style>`;

async function run(site) {
  if (!process.env.TEAM_PAGE) return;
  const js = TODAY_JS_SRC + fs.readFileSync(path.join(ROOT, "site", "team.js"), "utf-8"), hash = crypto.createHash("md5").update(js).digest("hex").slice(0, 8);
  fs.writeFileSync(path.join(ROOT, "dist", "team.js"), js, "utf-8");
  for (const lang of PAGE_LANGS) {
    const en = lang.code === "en", h1 = en ? "Check in together" : "组队打卡", v = langVariant("team", lang);
    writeLangPage("team", lang, localizePage(site.renderQuiz(lang, {
      title: h1 + " | jpnotes", desc: h1, h1, crumb: h1, lead: en ? "A team of 2 to 5. See who has studied today, and keep each other going." : "2～5 人一个小队，看得到今天谁学了，互相带着学下去。", nav: "", ogImage: "og-image.png", noindex: true,
      body: `${CSS}<div id="tm-app"></div><script src="${SITE_PATH}team.js?v=${hash}" defer></script>`, about: "",
      schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: h1, item: v.url }] }]).replace(/</g, "\\u003c"),
    }, v, "", null), lang, site.localizedPageIds));
  }
  console.log("  Generated dist/team/ (a look at the page: example teammates, noindex)");
}
module.exports = { run };
