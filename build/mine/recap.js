// /2026/ (2026-12-31, the owner: 我的 2026 日语小结): the reader's year in a few screens and a picture to share. Script: site/recap.js,
// all counted in the browser. noindex, in no menu; the home panel leads here until January 10 (site/home-dash.js yearHtml), the
// page sends to the home page after January 31: take both out in February. RECAP=0 builds without it.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { ROOT, SITE, SITE_PATH, PAGE_LANGS } = require("../config");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { WORD_STATE_JS } = require("../frame/scripts");

const CSS = `<style>html.rc-on{overflow:hidden}#rc-app{position:fixed;inset:0;z-index:10000;background:#0b1026;color:#fff;line-height:1.6}#rc-app *{box-sizing:border-box}html[lang^=zh] #rc-app{font-family:-apple-system,"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif}html[lang^=zh] #rc-app .rc-t{font-family:"Songti SC","Noto Serif SC","Noto Serif CJK SC",SimSun,serif}
.rc-v{height:100%;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none;outline:0}.rc-v::-webkit-scrollbar{display:none}
.rc-s{position:relative;min-height:100%;display:flex;align-items:center;justify-content:center;padding:4rem 1.5rem 5rem;scroll-snap-align:start;text-align:center}.rc-s>div{width:100%;max-width:40rem}
.rc-s:first-child::before,.rc-s:nth-child(2)::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(1.5px 1.5px at 12% 18%,#fff,transparent),radial-gradient(1px 1px at 28% 9%,#fffc,transparent),radial-gradient(1.5px 1.5px at 47% 22%,#fffa,transparent),radial-gradient(1px 1px at 66% 12%,#fff,transparent),radial-gradient(2px 2px at 83% 26%,#fffb,transparent),radial-gradient(1px 1px at 91% 8%,#fff,transparent),radial-gradient(1px 1px at 8% 62%,#fff9,transparent),radial-gradient(1.5px 1.5px at 92% 70%,#fff8,transparent),radial-gradient(1px 1px at 74% 84%,#fff9,transparent),radial-gradient(1px 1px at 20% 88%,#fff8,transparent)}
#rc-app h1,#rc-app h2{margin:0;padding:0;border:0;background:none;color:inherit}#rc-app h2{font-size:clamp(1.1rem,2.6vh + .3rem,1.5rem);font-weight:400;text-wrap:balance;line-height:1.6}#rc-app p{margin:0;color:inherit}
.rc-t,.rc-big b,.rc-sheet,.rc-ws,.rc-pk b{font-family:"Hiragino Mincho ProN","Yu Mincho",YuMincho,"Noto Serif JP","Noto Serif CJK JP",serif}
#rc-app .rc-t{font-size:clamp(2.3rem,10.5vw,4.6rem);line-height:1.25;font-weight:600}.rc-t small{display:block;font-size:.36em;font-weight:400;opacity:.8;margin-bottom:.5em;letter-spacing:.04em}
#rc-app .rc-lead{margin-top:1.8rem;font-size:clamp(1.05rem,2.2vh + .2rem,1.3rem);line-height:1.9;opacity:.92;text-wrap:balance}.rc-lead b{font-size:1.25em;font-weight:600}
.rc-big{margin:.4rem 0 0!important;line-height:1.15!important}.rc-big b{font-size:clamp(5rem,26vw,10rem);font-weight:600;font-variant-numeric:lining-nums tabular-nums;letter-spacing:-.02em}.rc-big span{font-size:1.4rem;margin-left:.4rem}
.rc-wk{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,1fr);grid-template-columns:repeat(var(--c),1fr);gap:clamp(2px,.5vw,4px);max-width:min(100%,calc(var(--c)*1.1rem));margin:1.4rem auto 0}.rc-wk i{aspect-ratio:1;border-radius:22%;background:#ffffff1c}.rc-wk .on{background:#ffd9a0}.rc-wk .o{visibility:hidden}
.rc-hr{display:flex;align-items:flex-end;gap:3px;height:22vh;max-width:32rem;margin:1.6rem auto 0;border-bottom:1px solid #ffffff40}.rc-hr i{flex:1;border-radius:3px 3px 0 0;background:#ffffff59}.rc-hr .m{background:#ffd9a0}
#rc-app .rc-ends{display:flex;justify-content:space-between;max-width:32rem;margin:.5rem auto 0;font-size:.82rem;opacity:.75;font-variant-numeric:tabular-nums}
#rc-app .rc-ws{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.7rem;list-style:none;margin:1.6rem auto 0;padding:0;max-width:30rem}#rc-app .rc-ws li{display:flex;align-items:center;justify-content:center;margin:0;min-height:4.4rem;padding:.5rem .3rem;border:1px solid #ffffff4d;border-radius:4px;font-size:1.3rem;line-height:1.9;overflow-wrap:anywhere}.rc-s rt{color:inherit;opacity:.85}
.rc-sheet{display:flex;flex-direction:column;align-items:center;justify-content:center;width:min(66vw,44vh);aspect-ratio:9/10;margin:1.6rem auto 0;background:#fbf7ec;color:#1f2140;box-shadow:0 1.2rem 3rem #0006}.rc-sheet b{font-size:min(46vw,31vh);line-height:1.1;font-weight:700}.rc-sheet small{font-size:1rem;opacity:.7}
.rc-dawn{background:linear-gradient(#864268,#d98360 52%,#f8d6a2)}.rc-pk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.7rem;margin:1.6rem auto 0;max-width:34rem}
.rc-pk button{display:flex;flex-direction:column;align-items:center;gap:.15rem;padding:.7rem .2rem .6rem;border:3px solid transparent;border-radius:4px;background:#fbf7ec;color:#1f2140;font:inherit;cursor:pointer;box-shadow:0 .3rem .9rem #0003}.rc-pk b{font-size:clamp(2.1rem,9vw,3.2rem);line-height:1.2;font-weight:700}.rc-pk small{font-size:.8rem;line-height:1.3;color:#4a4f6b}.rc-pk [aria-pressed=true]{border-color:#b8283f}.rc-pk [aria-pressed=true] b{color:#b8283f}.rc-need .rc-pk button{border-color:#fff}
#rc-app .rc-act{display:flex;flex-wrap:wrap;gap:.8rem;justify-content:center;margin-top:1.6rem}#rc-app .rc-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 1.5rem;border:1.5px solid #1f2140;border-radius:10px;background:none;color:#1f2140;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}#rc-app .rc-btn.on{background:#1f2140;color:#fff}
#rc-app .rc-fine{margin-top:1.2rem;font-size:.82rem;color:#1f2140}
#rc-app .rc-x{position:absolute;top:max(.6rem,env(safe-area-inset-top));right:.8rem;display:flex;align-items:center;justify-content:center;width:44px;height:44px;color:#fff;font-size:1.9rem;line-height:1;text-decoration:none}
.rc-dots{position:absolute;right:.85rem;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:.55rem}.rc-dots i{width:6px;height:6px;border-radius:50%;background:#ffffff59}.rc-dots .on{background:#fff;transform:scale(1.4)}
.rc-dn{position:absolute;left:50%;bottom:max(1rem,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;min-height:44px;padding:0 1rem;border:0;background:none;color:#fff;font:inherit;font-size:.9rem;line-height:1.2;cursor:pointer}.rc-dn[hidden]{display:none}.rc-dn span{font-size:1.4rem;line-height:.8}
#rc-app :focus-visible{outline:2px solid #ffd9a0;outline-offset:3px}.rc-v:focus-visible{outline:0!important}
@media(prefers-reduced-motion:no-preference){.rc-s>div{opacity:0;transform:translateY(1.4rem);transition:opacity .7s,transform .7s}.rc-in>div{opacity:1;transform:none}.rc-sheet b{transform:scale(1.25);opacity:0;transition:transform .5s .5s cubic-bezier(.2,.9,.3,1),opacity .35s .5s}.rc-in .rc-sheet b{transform:none;opacity:1}}
@media(max-height:700px){.rc-pk button{padding:.35rem .1rem}.rc-pk b{font-size:1.9rem}.rc-pk small{font-size:.74rem;line-height:1.2}#rc-app .rc-act{gap:.6rem;margin-top:.9rem}#rc-app .rc-btn{min-height:44px;padding:0 1rem;font-size:.95rem}#rc-app .rc-fine{margin-top:.8rem;font-size:.76rem;line-height:1.45}.rc-dawn{padding-bottom:1.2rem!important;padding-top:3.2rem!important}.rc-pk{gap:.5rem;margin-top:.9rem}}@media(max-height:620px){.rc-s{padding-top:2.6rem;padding-bottom:3.6rem}#rc-app .rc-lead{margin-top:.9rem;line-height:1.6}.rc-big b{font-size:4.5rem}.rc-sheet,.rc-pk,.rc-hr,#rc-app .rc-act{margin-top:.8rem}}</style>`;

async function run(site) {
  if (process.env.RECAP === "0") return;
  const js = WORD_STATE_JS + fs.readFileSync(path.join(ROOT, "site", "recap.js"), "utf-8"), hash = crypto.createHash("md5").update(js).digest("hex").slice(0, 8);
  fs.writeFileSync(path.join(ROOT, "dist", "recap.js"), js, "utf-8");
  for (const lang of PAGE_LANGS) {
    const en = lang.code === "en", h1 = en ? "My Japanese, 2026" : "我的 2026 日语小结", v = langVariant("2026", lang);
    writeLangPage("2026", lang, localizePage(site.renderQuiz(lang, {
      title: h1 + " | jpnotes.dev", desc: en ? "Your year of Japanese in a few screens, your kanji of the year, and one to pick for 2027. Free, no sign-up." : "这一年学了多少天日语？看看你的「今年の漢字」是哪个，再给 2027 年选一个字。免费，不用注册。", h1, crumb: h1, lead: "", nav: "", ogImage: "og-image.png", noindex: true,
      body: `${CSS}<div id="rc-app"></div><script src="${SITE_PATH}recap.js?v=${hash}" defer></script>`, about: "",
      schema: JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: h1, item: v.url }] }]).replace(/</g, "\\u003c"),
    }, v, "", null), lang, site.localizedPageIds));
  }
  console.log("  Generated dist/2026/ (noindex)");
}
module.exports = { run };
