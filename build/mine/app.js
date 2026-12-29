// /app/ (2026-12-25): the app for computers and phones — what it does, where to get it, how to open
// it the first time. APP in build/config.js holds the packages: while none is given the page is
// not written at all; APP_PAGE=1 writes it anyway (the preview), noindex and out of the sitemap, with packages of its own.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { ROOT, SITE, SITE_PATH, APP, APP_LIVE, APP_OLD, PAGE_LANGS } = require("../config");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");

const CSS = `<style>.ap-get{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;max-width:46rem;margin:1.4rem 0 .6rem;padding:0;list-style:none}
.ap-get>li{display:flex;flex-direction:column;gap:.35rem;margin:0;padding:1.1rem 1.2rem;border:1px solid var(--border);border-radius:var(--radius);background:var(--card-bg)}
@media(max-width:600px){.ap-get{grid-template-columns:1fr}}
.ap-get b{font-size:1.08rem}.ap-get span{color:var(--text-muted);font-size:.88rem;line-height:1.6}.ap-get>li>:last-child{margin-top:auto}
.ap-btn{align-self:flex-start;display:inline-flex;align-items:center;min-height:44px;padding:0 1.2rem;border-radius:10px;font-weight:600;background:var(--ui);color:var(--ui-on);text-decoration:none}.ap-btn:hover{filter:brightness(1.1);color:var(--ui-on)}
.ap-get .ap-soon{padding-top:.5rem;font-weight:600}.ap h2{font-size:1.2rem;margin:2.4rem 0 .6rem}.ap li,.ap p{line-height:1.8}.ap-sub{color:var(--text-muted);font-size:.88rem}.ap-sum{max-width:46rem;margin:.4rem 0 1.2rem;font-size:.92rem}.ap-sum summary{cursor:pointer;color:var(--ui);font-weight:600;padding:.5rem 0}.ap-sum li{margin:.8rem 0}.ap-sum code{overflow-wrap:anywhere}.ap-sum li>code{display:block;margin:.3rem 0}.ap-sum h3{font-size:1rem;margin:1rem 0 .3rem}.ap-sum small{color:var(--text-muted);font-weight:400;margin-left:.4rem}.ap-sum p{margin:.3rem 0}.ap-sum span{color:var(--text-muted)}</style>`;

async function run(site) {
  const signinJs = fs.readFileSync(path.join(ROOT, "site", "app-signin.js"), "utf-8"), signinHash = crypto.createHash("sha1").update(signinJs).digest("hex").slice(0, 8);
  fs.writeFileSync(path.join(ROOT, "dist", "app-signin.js"), signinJs, "utf-8");
  const { localizedPageIds, renderQuiz } = site;
  for (const lang of PAGE_LANGS) {
    const en = lang.code === "en", T = (zh, e) => (en ? e : zh), base = `${SITE_PATH}${lang.dir}`, v = langVariant("app", lang);
    const m = {
      title: T("下载 jpnotes.dev App | Windows、Mac、安卓上学日语（JLPT N5–N1）", "jpnotes.dev App for Windows, Mac & Android — JLPT N5–N1"),
      desc: T("jpnotes.dev 的桌面和手机 App：课文、练习、听力、背单词、模拟题都能离线用，登录后和网站同步进度。", "The jpnotes.dev app for computers and phones: lessons, practice, listening, vocabulary and mock tests that work offline and sync with the site."),
      h1: T("下载 jpnotes.dev App（试用版）", "Download the jpnotes.dev app (trial version)"), crumb: T("下载 App", "Download"),
      lead: T("网站上的课文、练习、听力、单词和模拟题，装在电脑或手机里，没有网络也能学。现在是试用版，遇到问题请告诉我们。", "The site's lessons, practice, listening, vocabulary and mock tests on your computer or phone, also without a connection. This is a trial version: please tell us what goes wrong."),
    };
    const get = [
      ["windows", "Windows", T("Windows 10 或 11，64 位", "Windows 10 or 11, 64-bit")],
      ["mac", "Mac", T("macOS 12 或更新，苹果芯片和英特尔用同一个", "macOS 12 or later, one file for Apple silicon and Intel")],
      ["android", T("安卓", "Android"), T("手机、平板通用，Android 7 或更新", "Phones and tablets, Android 7 or later")],
      ["ios", T("iPhone 和 iPad", "iPhone and iPad"), T("iOS 15 或更新", "iOS 15 or later")],
    ].map(([k, name, need]) => `<li><b>${name}</b><span>${need}${APP.mb && APP.mb[k] ? `<br>${APP.mb[k]} MB` : ""}</span>${APP[k]
      ? `<a class="ap-btn" href="${APP[k]}" rel="noopener" download onclick="window.gaEvent&&gaEvent('app_get',{os:'${k}'})">${T("下载", "Download")}</a>`
      : `<span class="ap-soon">${k === "ios" ? T("App Store 准备中", "Coming to the App Store") : T("还没发布", "Not out yet")}</span>`}</li>`).join("");
    const first = APP.windows && !/microsoft\.com/.test(APP.windows) || APP.mac && !APP.macSigned || /\.apk$/.test(APP.android) ? `<h2 id="first">${T("第一次打开", "Opening it the first time")}</h2><ul>${
      APP.windows && !/microsoft\.com/.test(APP.windows) ? `<li>${T("Windows 可能显示「Windows 已保护你的电脑」，因为这个安装包还没有付费的签名证书。确认文件是从 jpnotes.dev 下载的，再点「更多信息」→「仍要运行」。", "Windows may say “Windows protected your PC”, because the installer has no paid signing certificate yet. Make sure the file came from jpnotes.dev, then choose More info → Run anyway.")}</li>` : ""}${
      APP.mac && !APP.macSigned ? `<li>${T("Mac 会说无法验证开发者，因为 App 还没有经过苹果公证。确认文件是从 jpnotes.dev 下载的，再到「系统设置」→「隐私与安全性」，在页面下方点「仍要打开」。", "A Mac says it can't verify the developer, because the app isn't notarized by Apple yet. Make sure the file came from jpnotes.dev, then go to System Settings → Privacy & Security and choose Open Anyway near the bottom.")}</li>` : ""}${
      /\.apk$/.test(APP.android) ? `<li>${T("安卓第一次会问是否允许浏览器安装应用。确认文件是从 jpnotes.dev 下载的，选「允许」，再点「安装」。", "Android asks once whether your browser may install apps. Make sure the file came from jpnotes.dev, allow it, then tap Install.")}</li>` : ""}</ul>` : "";
    // For those who want to be sure of the file (no paid signature yet, and files get passed on in chats).
    const sums = [["windows", "Windows", (f) => `certutil -hashfile ${f} SHA256`], ["mac", "Mac", (f) => `shasum -a 256 ${f}`], ["android", T("安卓", "Android"), null]].filter(([k]) => APP[k] && APP.sha && APP.sha[k]);
    const check = !sums.length ? "" : `<details class="ap-sum" id="sha256"><summary>${T("核对安装包（SHA-256）", "Check the file (SHA-256)")}</summary>
<p>${T("下载后算一下文件的 SHA-256，和下面一样，就说明文件完整、和我们发布的是同一个。不一样就不要安装，请从这一页重新下载。", "Work out the SHA-256 of the file you downloaded. If it is the same as below, the file is complete and the one we published. If not, don't install it: download it again from this page.")}</p>
<ul>${sums.map(([k, name, cmd]) => { const f = APP[k].split("/").pop(); return `<li><b>${name}</b> ${f}<code>${APP.sha[k]}</code>${cmd ? `<span>${T("在「下载」文件夹里打开终端，输入：", "In a terminal opened in your Downloads folder:")} <code>${cmd(f)}</code></span>` : ""}</li>`; }).join("")}</ul></details>`;
    const older = !APP_OLD.length ? "" : `<details class="ap-sum" id="versions"><summary>${T("历史版本", "Earlier versions")}</summary>
<p>${T(`一般用最新版就好。每一版改了什么，见<a href="${base}changelog/">更新日志</a>。安卓不能直接装回旧版，要先卸载；卸载会删掉没同步的学习记录，请先登录同步或导出备份。`, `The newest version is the one to use; what changed in each is in the <a href="${base}changelog/">changelog</a>. Android can't go back to an older version without uninstalling first, which deletes progress that isn't synced: sign in to sync it, or export a backup before.`)}</p>
${APP_OLD.map((o) => `<h3>${o.version} <small>${o.date}</small></h3><p>${T(o.zh, o.en)}</p><ul>${[["windows", "Windows"], ["mac", "Mac"], ["android", T("安卓", "Android")]].filter(([k]) => o.files[k]).map(([k, name]) => `<li><b>${name}</b> <a href="${o.files[k]}" rel="nofollow noopener" download onclick="window.gaEvent&&gaEvent('app_get',{os:'${k}',old:'${o.version}'})">${o.files[k].split("/").pop()}</a><code>${o.sha[k]}</code></li>`).join("")}</ul>`).join("")}</details>`;
    const body = `${CSS}<div class="ap"><ul class="ap-get">${get}</ul>${APP.version ? `<p class="ap-sub">${T("试用版", "Trial version")} ${APP.version}</p>` : ""}${check}${older}
<p class="ap-store">${T("商店版正在准备，预计 2027 年 2 月起在 Microsoft Store、Google Play 和 App Store 逐步上架。Windows、Mac 和安卓可以先用上面的安装包，iPhone 和 iPad 要等 App Store。", "Store versions are on the way: we expect them on the Microsoft Store, Google Play and the App Store one by one from February 2027. Until then, use the files above for Windows, Mac and Android; iPhone and iPad have to wait for the App Store.")}</p>${first}
<h2>${T("和网站有什么不同", "What it adds to the site")}</h2>
<ul><li>${T("课文、练习题、单词和语法都在 App 里，不用等网页打开。录音可以按级别下载。", "Lessons, questions, words and grammar are inside the app, so there is no page to wait for. Recordings can be downloaded level by level.")}</li>
<li>${T("翻译：拍下菜单、招牌、说明书，或者输入日文，逐句看中文；也能把想说的话翻成日文。每天 5 次，免费，由 AI 翻译。", "Translation: photograph a menu, a sign or instructions, or type Japanese, and read it line by line in English; or put what you want to say into Japanese. Free, 5 times a day, made by AI.")}</li>
<li>${T("每天到点提醒你复习；手机桌面上可以放小组件。", "A daily reminder to review, and a widget for your phone's home screen.")}</li>
<li>${T("用 Google 或同一个邮箱登录，网站和 App 的进度是同一份。", "Sign in with Google or the same email and your progress is the same in the app and on the site.")}</li></ul>
<h2>${T("要登录吗", "Do I need an account?")}</h2>
<p>${T("学习功能都不用登录。要和网站、别的设备同步进度，或者用翻译、AI 讲解、学习笔记和讨论区发帖，再登录。", "Not for studying. Sign in to have the same progress on the site and your other devices, and for translation, AI explanations, study notes and posting on the board.")}</p>
<h2>${T("怎么更新", "How it updates")}</h2>
<p>${T("题目和课文的改动会自动下载，下次打开就是新的。App 本身有新版本时，Windows 和 Mac 会在后台下载，关掉再打开就是新版；安卓连着 Wi-Fi 时会先下好，再问你要不要安装。学习记录都会保留。", "Changes to questions and lessons download by themselves and are there the next time you open it. A new version of the app itself is downloaded in the background on Windows and Mac and is there after you close and reopen it; Android downloads it on Wi-Fi and then asks whether to install it. Your progress is kept.")}</p>
<h2>${T("删除或换设备", "Removing it or changing devices")}</h2>
<p>${T("没有登录时，学习记录只存在这台设备上。删除 App 或换设备之前，先登录同步，或者在「设置」里导出备份。", "Without an account your progress is only on that device. Before you remove the app or change devices, sign in to sync it, or export a backup in the settings.")}</p>
<h2>${T("遇到问题", "If something goes wrong")}</h2>
<p>${T(`在 App 里写反馈，或者写信到 <a href="mailto:hello@jpnotes.dev">hello@jpnotes.dev</a>，说一下用的是什么设备、在哪一步出的问题，有截图更好。App 收集什么、怎么关掉统计，见<a href="${base}privacy/">隐私政策</a>；使用规则见<a href="${base}terms/">使用条款</a>。`, `Send feedback in the app, or write to <a href="mailto:hello@jpnotes.dev">hello@jpnotes.dev</a> with your device and the step where it happened; a screenshot helps. What the app records and how to switch it off is in the <a href="${base}privacy/">privacy policy</a>; the rules are in the <a href="${base}terms/">terms of use</a>.`)}</p></div>`;
    const schema = JSON.stringify([{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "jpnotes.dev", item: SITE }, { "@type": "ListItem", position: 2, name: m.crumb, item: v.url }] },
      ...(APP_LIVE ? [{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "jpnotes.dev", alternateName: "jpnotes", applicationCategory: "EducationalApplication", operatingSystem: [APP.windows && "Windows", APP.mac && "macOS", APP.android && "Android", APP.ios && "iOS"].filter(Boolean).join(", "), softwareVersion: APP.version, url: v.url, inLanguage: lang.htmlLang, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }] : [])]).replace(/</g, "\\u003c");
    // /app/signin/: where the app's "Sign in with Google" lands (site/app-signin.js). Always noindex, linked nowhere.
    const sv = langVariant("app/signin", lang), sh1 = T("登录 jpnotes App", "Sign in to the jpnotes app");
    const sbody = `<style>.as{max-width:26rem;margin:1.5rem 0}.as p{line-height:1.7;margin:.4rem 0}.as .as-mail{font-weight:600;font-size:1.1rem;overflow-wrap:anywhere}.as-btn{display:inline-flex;align-items:center;text-decoration:none;min-height:48px;padding:0 1.6rem;margin:1rem 0 .4rem;border:0;border-radius:10px;font:inherit;font-weight:600;background:var(--ui);color:var(--ui-on);cursor:pointer}.as-btn:disabled{opacity:.6}.as .as-err{color:var(--accent)}.as .as-sub{color:var(--text-muted);font-size:.85rem}</style><div class="as" id="app-signin" data-lang="${lang.code}"></div><script src="${SITE_PATH}app-signin.js?v=${signinHash}" defer></script>`;
    writeLangPage("app/signin", lang, localizePage(renderQuiz(lang, { title: sh1 + " | jpnotes", desc: sh1, h1: sh1, crumb: T("登录 App", "App sign-in"), lead: "", nav: "", ogImage: "og-image.png", noindex: true, body: sbody, about: "", schema: "[]" }, sv, "", null), lang, localizedPageIds));
    if (APP_LIVE || process.env.APP_PAGE) writeLangPage("app", lang, localizePage(renderQuiz(lang, { ...m, nav: "", ogImage: "og-image.png", noindex: !APP_LIVE, body, about: "", schema }, v, "", null), lang, localizedPageIds));
  }
  console.log(`  Generated dist/app/ (${APP_LIVE ? APP.version : process.env.APP_PAGE ? "no packages yet: noindex, unlinked" : "sign-in page only"})`);
}

module.exports = { run };
