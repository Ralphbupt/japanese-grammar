// /team/ (2026-12-27, the owner: 组队打卡 / 组队打卡做好): 2 to 5 readers who check in together, by team code or put together by level. Script:
// site/team.js; server: worker/src/account/team.js. Live since 2026-12-27; TEAM_PAGE=0 builds
// without it. The preview talks to the test server. noindex: nothing here for a searcher.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { ROOT, SITE, SITE_PATH, PAGE_LANGS } = require("../config");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { TODAY_JS_SRC } = require("../frame/scripts");

const CSS = `<style>#tm-app{margin-top:1.2rem}.tm-note{margin:1rem 0 1.2rem;padding:.7rem 1rem;border-radius:var(--radius);background:var(--ui-soft);font-size:.9rem;line-height:1.6}
.tm-card{margin:0 0 1.2rem;padding:1.2rem 1.4rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}
.tm-card h2{margin:0;padding:0;border:0;background:none;font-size:1.25rem;color:var(--text-strong)}.tm-card p{margin:.3rem 0 0;color:var(--text-muted);line-height:1.7}
.tm-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.8rem 1.5rem}.tm-run{text-align:right;line-height:1.3;color:var(--text-muted);font-size:.88rem}.tm-run b{font-size:1.9rem;color:var(--text-strong);font-variant-numeric:tabular-nums}
.tm-list{list-style:none;margin:1rem 0 0;padding:0}.tm-list li.tm-m{display:grid;grid-template-columns:2.6rem minmax(0,1fr) auto 6.6rem;align-items:center;gap:.5rem 1rem;margin:0;padding:.85rem 0;border-top:1px solid var(--border)}
.tm-av{display:flex;align-items:center;justify-content:center;width:2.5rem;height:2.5rem;border-radius:8px;background:var(--chip-bg);color:var(--text-strong);font:700 1.15rem/1 "Hiragino Mincho ProN","Yu Mincho",YuMincho,"Noto Serif JP",serif}
.tm-n b{display:block;color:var(--text-strong);overflow-wrap:anywhere}.tm-n small{color:var(--text-muted);font-size:.85rem}.tm-a{justify-self:end;text-align:right;font-size:.88rem;color:var(--text-muted)}
.tm-b{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 1.1rem;border:1px solid var(--border);border-radius:10px;background:none;color:var(--ui);font:inherit;font-weight:600;cursor:pointer}.tm-b:hover{border-color:var(--ui)}.tm-b.on{background:var(--ui);border-color:var(--ui);color:var(--ui-on)}.tm-b:disabled{opacity:.55;cursor:default}
.tm-n i{margin-left:.45rem;padding:.05rem .4rem;border-radius:5px;background:var(--chip-bg);color:var(--text-muted);font:500 .75rem/1.5 inherit;font-style:normal}
.tm-in{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}.tm-in input{flex:1 1 12rem;min-width:0}.tm-link{display:grid;grid-template-columns:auto minmax(0,1fr);gap:1.4rem;align-items:center;padding-top:1.1rem}.tm-qr{width:11rem}.tm-qr:empty{display:none}.tm-qr svg{display:block;width:100%;height:auto;border-radius:10px}.tm-ways{display:flex;flex-wrap:wrap;gap:.6rem;margin:.8rem 0 0!important}@media(max-width:640px){.tm-link{grid-template-columns:1fr}.tm-qr{margin:0 auto}}.tm-link input{width:100%;box-sizing:border-box;margin-top:.8rem;min-height:44px;padding:0 .8rem;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text);font:inherit;font-size:.9rem}
.tm-set summary{margin:0;padding:0;border:0;background:none;font-weight:600;color:var(--text-strong);cursor:pointer;min-height:1.8rem}.tm-set .tm-in .tm-b,.tm-ppl .tm-b{margin-top:0}.tm-set h3{margin:1.2rem 0 .2rem;font-size:1rem}.tm-ppl{list-style:none;margin:0;padding:0;max-width:34rem}.tm-ppl li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem;margin:0;padding:.5rem 0;border-top:1px solid var(--border)}.tm-end{margin-top:1.3rem}.tm-sure{display:inline-flex;flex-wrap:wrap;align-items:center;gap:.5rem;color:var(--text-strong);font-size:.92rem}.tm-b.no{border-color:var(--accent);color:var(--accent)}
.tm-lv{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0 0;padding:0;border:0}.tm-lv legend{margin:0 0 .3rem;padding:0;font-weight:600}.tm-lv label{position:relative;margin:0!important}.tm-lv input{position:absolute;opacity:0;width:100%!important;height:100%;min-height:0!important;margin:0;cursor:pointer}.tm-lv span{display:flex;align-items:center;justify-content:center;min-width:3.4rem;min-height:44px;border:1px solid var(--border);border-radius:10px;font-weight:600}.tm-lv input:checked+span{border-color:var(--ui);color:var(--ui);background:var(--ui-soft)}.tm-lv input:focus-visible+span{outline:2px solid var(--ui);outline-offset:2px}
.tm-two{display:grid;grid-template-columns:1fr 1fr;gap:1.2rem;align-items:start;margin-bottom:1.2rem}.tm-two .tm-card{margin:0;height:100%}@media(max-width:760px){.tm-two{grid-template-columns:1fr}}.tm-code{margin:0 0 .8rem!important}.tm-code b{margin-left:.5rem;font-size:1.5rem;letter-spacing:.06em;color:var(--text-strong);font-variant-numeric:tabular-nums}.tm-sm{font-size:.88rem}
.tm-seal .sl{flex:none}.tm-seal{display:flex;align-items:center;gap:.8rem;padding:1rem 0;border-top:1px solid var(--border)}.tm-seal p{margin:0;font-size:.9rem}
.tm-foot{display:flex;flex-wrap:wrap;align-items:center;gap:.7rem;padding-top:1rem;border-top:1px solid var(--border)}.tm-foot p{margin:0;flex:1 1 14rem;font-size:.9rem}
.tm-f label{display:block;margin:1rem 0 .3rem;font-weight:600}.tm-f input{width:100%;max-width:24rem;min-height:44px;padding:0 .8rem;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text);font:inherit}.tm-f>.tm-b{margin-top:1.1rem}
.tm-see{margin:.6rem 0 0;padding-left:1.2rem;line-height:1.8}.tm-say{min-height:1.6em;margin:.6rem 0 0;color:var(--text-strong)}
@media(max-width:640px){.tm-lv{flex-wrap:nowrap}.tm-lv legend{float:none}.tm-lv label{flex:1 1 0}.tm-lv span{min-width:0}.tm-card{padding:1rem}.tm-list li.tm-m{grid-template-columns:2.6rem minmax(0,1fr) auto}.tm-list .ck-row{grid-column:1/-1;grid-row:2;justify-content:space-between}.tm-run{text-align:left}}</style>`;

async function run(site) {
  if (process.env.TEAM_PAGE === "0") return;
  const js = TODAY_JS_SRC + fs.readFileSync(path.join(ROOT, "site", "team.js"), "utf-8"), hash = crypto.createHash("md5").update(js).digest("hex").slice(0, 8);
  fs.writeFileSync(path.join(ROOT, "dist", "team.js"), js, "utf-8");
  for (const lang of PAGE_LANGS) {
    const en = lang.code === "en", h1 = en ? "Check in together" : "组队打卡", v = langVariant("team", lang);
    writeLangPage("team", lang, localizePage(site.renderQuiz(lang, {
      title: h1 + " | jpnotes", desc: en ? "Study Japanese with friends, free: a team of 2 to 5 where everyone sees who has studied today." : "和朋友一起学日语，免费：2～5 人一个小队，看得到今天谁学了，互相带着学下去。", h1, crumb: h1, lead: en ? "A team of 2 to 5. See who has studied today and keep each other going." : "2～5 人一个小队，看得到今天谁学了，互相带着学下去。", nav: "", ogImage: "og-image.png", noindex: true,
      body: `${CSS}<div id="tm-app"></div><script src="${SITE_PATH}team.js?v=${hash}" defer></script>`, about: "",
      schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: h1, item: v.url }] }]).replace(/</g, "\\u003c"),
    }, v, "", null), lang, site.localizedPageIds));
  }
  console.log("  Generated dist/team/ (noindex)");
}
module.exports = { run };
