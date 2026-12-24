// /app/ (2026-12-25): the app for computers and phones — what it does, where to get it, how to open
// it the first time. APP in build/config.js holds the packages: while none is given the page is
// noindex, unlinked and out of the sitemap, and says that the app isn't out yet.
const { SITE, SITE_PATH, APP, APP_LIVE, PAGE_LANGS } = require("../config");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");

const CSS = `<style>.ap-get{display:grid;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));gap:1rem;margin:1.4rem 0 .6rem;padding:0;list-style:none}
.ap-get>li{display:flex;flex-direction:column;gap:.35rem;margin:0;padding:1.1rem 1.2rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}
.ap-get b{font-size:1.08rem}.ap-get span{color:var(--text-muted);font-size:.88rem;line-height:1.6}.ap-get>li>:last-child{margin-top:auto}
.ap-btn{align-self:flex-start;display:inline-flex;align-items:center;min-height:44px;padding:0 1.2rem;border-radius:10px;font-weight:600;background:var(--ui);color:var(--ui-on);text-decoration:none}.ap-btn:hover{filter:brightness(1.1);color:var(--ui-on)}
.ap-get .ap-soon{padding-top:.5rem;font-weight:600}.ap h2{font-size:1.2rem;margin:2.4rem 0 .6rem}.ap li,.ap p{line-height:1.8}.ap-sub{color:var(--text-muted);font-size:.88rem}</style>`;

async function run(site) {
  const { localizedPageIds, renderQuiz } = site;
  for (const lang of PAGE_LANGS) {
    const en = lang.code === "en", T = (zh, e) => (en ? e : zh), base = `${SITE_PATH}${lang.dir}`, v = langVariant("app", lang);
    const m = {
      title: T("jpnotes 应用 | Windows、Mac、手机上学日语（JLPT N5–N1）", "jpnotes App — JLPT N5–N1 Study for Windows, Mac and Phones"),
      desc: T("jpnotes 的桌面和手机应用：课文、练习、听力、背单词、模拟题都能离线用，登录后和网站同步进度。", "The jpnotes app for computers and phones: lessons, practice, listening, vocabulary and mock tests that work offline and sync with the site."),
      h1: T("jpnotes 应用", "The jpnotes app"), crumb: T("应用", "App"),
      lead: T("网站上的课文、练习、听力、单词和模拟题，装在电脑或手机里，没有网络也能学。", "The site's lessons, practice, listening, vocabulary and mock tests on your computer or phone, also without a connection."),
    };
    const get = [
      ["windows", "Windows", T("Windows 10 或 11，64 位", "Windows 10 or 11, 64-bit")],
      ["mac", "Mac", T("macOS 12 或更新，苹果芯片和英特尔都行", "macOS 12 or later, Apple silicon and Intel")],
      ["android", T("安卓手机和平板", "Android phones and tablets"), T("Android 7 或更新", "Android 7 or later")],
      ["ios", T("iPhone 和 iPad", "iPhone and iPad"), T("iOS 15 或更新", "iOS 15 or later")],
    ].map(([k, name, need]) => `<li><b>${name}</b><span>${need}</span>${APP[k]
      ? `<a class="ap-btn" href="${APP[k]}" rel="noopener" onclick="window.gaEvent&&gaEvent('app_get',{os:'${k}'})">${T("下载", "Download")}</a>`
      : `<span class="ap-soon">${T("还没发布", "Not out yet")}</span>`}</li>`).join("");
    const first = APP.windows && !/microsoft\.com/.test(APP.windows) || APP.mac && !APP.macSigned ? `<h2 id="first">${T("第一次打开", "Opening it the first time")}</h2><ul>${
      APP.windows && !/microsoft\.com/.test(APP.windows) ? `<li>${T("Windows 可能显示「Windows 已保护你的电脑」，因为这个安装包还没有付费的签名证书。确认文件是从 jpnotes.dev 下载的，再点「更多信息」→「仍要运行」。", "Windows may say “Windows protected your PC”, because the installer has no paid signing certificate yet. Make sure the file came from jpnotes.dev, then choose More info → Run anyway.")}</li>` : ""}${
      APP.mac && !APP.macSigned ? `<li>${T("Mac 会说无法验证开发者，因为应用还没有经过苹果公证。确认文件是从 jpnotes.dev 下载的，再到「系统设置」→「隐私与安全性」，在页面下方点「仍要打开」。", "A Mac says it can't verify the developer, because the app isn't notarized by Apple yet. Make sure the file came from jpnotes.dev, then go to System Settings → Privacy & Security and choose Open Anyway near the bottom.")}</li>` : ""}</ul>` : "";
    const body = `${CSS}<div class="ap"><ul class="ap-get">${get}</ul>${APP.version ? `<p class="ap-sub">${T("版本", "Version")} ${APP.version}</p>` : ""}${first}
<h2>${T("和网站有什么不同", "What it adds to the site")}</h2>
<ul><li>${T("课文、练习题、单词和语法都在应用里，不用等网页打开。录音可以按级别下载。", "Lessons, questions, words and grammar are inside the app, so there is no page to wait for. Recordings can be downloaded level by level.")}</li>
<li>${T("每天到点提醒你复习；手机桌面上可以放小组件。", "A daily reminder to review, and a widget for your phone's home screen.")}</li>
<li>${T("用同一个邮箱登录，网站和应用的进度是同一份。", "Sign in with the same email and your progress is the same in the app and on the site.")}</li></ul>
<h2>${T("要登录吗", "Do I need an account?")}</h2>
<p>${T("学习功能都不用登录。问 AI、写作批改、口语、评论和同步需要登录。", "Not for studying. Ask AI, writing correction, speaking, comments and sync need one.")}</p>
<h2>${T("怎么更新", "How it updates")}</h2>
<p>${T("题目和课文的改动会自动下载，下次打开就是新的。应用本身有新版本时，会在顶部提示你。", "Changes to questions and lessons download by themselves and are there the next time you open it. When there is a new version of the app itself, a line at the top tells you.")}</p></div>`;
    const schema = JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] },
      ...(APP_LIVE ? [{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "jpnotes", applicationCategory: "EducationalApplication", operatingSystem: [APP.windows && "Windows", APP.mac && "macOS", APP.android && "Android", APP.ios && "iOS"].filter(Boolean).join(", "), softwareVersion: APP.version, url: v.url, inLanguage: lang.htmlLang, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }] : [])]).replace(/</g, "\\u003c");
    writeLangPage("app", lang, localizePage(renderQuiz(lang, { ...m, nav: "", ogImage: "og-image.png", noindex: !APP_LIVE, body, about: "", schema }, v, "", null), lang, localizedPageIds));
  }
  console.log(`  Generated dist/app/ (${APP_LIVE ? APP.version : "no packages yet: noindex, unlinked"})`);
}

module.exports = { run };
