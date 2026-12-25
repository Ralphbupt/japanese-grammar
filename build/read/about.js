const fs = require("fs");
const path = require("path");
const { ROOT, SITE, SITE_PATH, PAGE_LANGS } = require("../config");
const { GTAG_DEFERRED } = require("../frame/analytics");
const {
  CSP_META, CLONE_GUARD, THEME_INIT_SCRIPT, APP_PREFS_JS, LANG_REDIRECT_JS, SW_REGISTER, SPECULATION_RULES,
} = require("../frame/head");
const { A2HS_JS } = require("../frame/install");
const { localizePage, langVariant, writeLangPage } = require("../frame/page");
const { AI_SCRIPT } = require("../frame/scripts");
const { siteFooterHtml } = require("../frame/sidebar");
const { CSS } = require("../frame/styles");

// ─── About page (E-E-A-T signal: who built this and why) ───
const aboutMdPath = path.join(ROOT, "pages/about.md");

// ─── Changelog (/changelog/, pages/changelog.md): notable updates, newest first ───
const changelogMdPath = path.join(ROOT, "pages/changelog.md");

// A folded section (.ab-fold) opens when its address is asked for.
const FOLD_JS = `<script>(function(){function o(){var d=document.getElementById(decodeURIComponent(location.hash.slice(1)));d=d&&d.closest('.ab-fold');if(d){d.open=true;d.scrollIntoView()}}o();addEventListener('hashchange',o)})()</script>`;
// The changelog shows its newest entries, the older ones are folded one by one (owner, 2026-12-26).
const CHANGES_OPEN = 3;

async function run(site) {
  const { marked, sidebarMarkupHtml, totalPoints, totalLessons, localizedPageIds } = site;

  let aboutPageGenerated = false;
  if (fs.existsSync(aboutMdPath)) {
    // {{LESSONS}} / {{POINTS}}: the same counts the home page shows.
    const aboutMd = fs.readFileSync(aboutMdPath, "utf-8")
      .replace(/\{\{LESSONS\}\}/g, totalLessons).replace(/\{\{POINTS\}\}/g, totalPoints);
    // Process :::zh / :::en bilingual blocks (same pattern as lesson md);
    // also used for pages/changelog.md below.
    var bilingualMdHtml = async (md) => {
      let html = await marked.parse(md.replace(
        /^:::(zh|en)\s*\n([\s\S]*?)^:::\s*$/gm,
        (_, lang, content) => `<!--lang:${lang}:start-->\n${content.trim()}\n\n<!--lang:${lang}:end-->`
      ));
      html = html.replace(/<!--lang:(zh|en):start-->/g, (_, lang) =>
        lang === "zh" ? '<div class="lang-zh" lang="zh-CN">' : '<div class="lang-en" lang="en">'
      );
      html = html.replace(/<!--lang:(zh|en):end-->/g, '</div>');
      // Bilingual headings: <h2>中文||English</h2>
      return html.replace(
        /(<h[1-6][^>]*>)(.+?)\|\|(.+?)(<\/h[1-6]>)/g,
        (_, open, zh, en, close) =>
          `${open}<span class="lang-zh">${zh.trim()}</span><span class="lang-en">${en.trim()}</span>${close}`
      );
    };
    // The how-it-works and privacy sections are long: folded, whole text in the page, opened by their address
    // (#ai-privacy … — the extension's store page and the settings dialog link them).
    const FOLD = ["ai-setup", "ai-privacy", "account-privacy", "notes-privacy", "extension-privacy"];
    let folded = 0;
    const aboutHtml = (await bilingualMdHtml(aboutMd)).replace(
      /(?:<p>)?<a id="([a-z-]+)"><\/a>(?:<\/p>)?\s*(<h2[\s\S]*?<\/h2>)([\s\S]*?)(?=(?:<p>)?<a id="|<h2|$)/g,
      (all, id, h2, body) => FOLD.includes(id) ? (folded++, `<details class="ab-fold" id="${id}"><summary>${h2}</summary>${body}</details>\n`) : all
    ) + FOLD_JS;
    if (folded !== FOLD.length) throw new Error(`about.md: ${folded} of ${FOLD.length} folded sections found`);
    const aboutMeta = {
      en: {
        title: "About jpnotes.dev — Who Makes It, Sources & License",
        desc: "Who makes jpnotes.dev, why, which references it uses, and how to report a mistake or contribute. Free JLPT N5–N1 notes and practice under CC BY-NC 4.0.",
        keywords: "about jpnotes.dev, Japanese grammar notes, JLPT self-study, open source",
        name: "About jpnotes.dev", site: "jpnotes.dev", crumb: "About",
      },
      zh: {
        title: "关于 jpnotes.dev | 作者、内容来源与开源协议",
        desc: "了解 jpnotes.dev 是谁做的、为什么做、参考了哪些资料、如何反馈错误与参与贡献。免费、开源、采用 CC BY-NC 4.0 许可的 JLPT N5–N1 语法讲解和题库，含接续规则、例句、辨析、练习题、听力与模拟考。",
        keywords: "jpnotes.dev, 关于, 作者, 日语学习, JLPT 自学, 中文母语者",
        name: "关于 jpnotes.dev", site: "jpnotes.dev", crumb: "关于本站",
      },
    };
    const aboutOgImage = `${SITE}about/og-image.png`;

    // `p` lets other markdown pages reuse this shell (changelog): html,
    // schema type, og image, breadcrumb label; nothing given = the About page.
    var renderAbout = (lang, m, lv, p = {}) => `<!DOCTYPE html>
<html lang="${lang.htmlLang}"${lv.htmlAttrs}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<script>${LANG_REDIRECT_JS}</script>
<title>${m.title}</title>
<meta name="description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta name="keywords" content="${m.keywords}">
<link rel="canonical" href="${lv.url}">${lv.hreflang}
<meta property="og:type" content="website">
<meta property="og:title" content="${m.title}">
<meta property="og:description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta property="og:url" content="${lv.url}">
<meta property="og:locale" content="${lang.ogLocale}">
<meta property="og:image" content="${p.og || aboutOgImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${m.title}">
<meta name="twitter:description" content="${m.desc.replace(/"/g, '&quot;')}">
<meta name="twitter:image" content="${p.og || aboutOgImage}">
<script type="application/ld+json">
[{
  "@context": "https://schema.org",
  "@type": "${p.type || "AboutPage"}",
  "name": "${m.name}",
  "description": "${m.desc.replace(/"/g, '\\"')}",
  "url": "${lv.url}",
  "inLanguage": "${lang.htmlLang}",
  "isPartOf": { "@type": "WebSite", "name": "${m.site}", "url": "${SITE}" }${p.type ? "" : `,
  "mainEntity": {
    "@type": "Person",
    "name": "Ralphbupt",
    "url": "https://github.com/Ralphbupt",
    "email": "hello@jpnotes.dev",
    "sameAs": ["https://github.com/Ralphbupt"]
  }`}
},
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "${m.site}", "item": "${SITE}" },
    { "@type": "ListItem", "position": 2, "name": "${m.crumb}", "item": "${lv.url}" }
  ]
}]
</script>
<link rel="alternate" type="application/rss+xml" title="jpnotes.dev RSS" href="${SITE}feed.xml">
<link rel="icon" href="${SITE_PATH}favicon.ico" sizes="32x32">
<link rel="icon" href="${SITE_PATH}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${SITE_PATH}favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${SITE_PATH}apple-touch-icon.png">
<link rel="manifest" href="${SITE_PATH}manifest.json">
${CSP_META}
${CLONE_GUARD}
${THEME_INIT_SCRIPT}
${GTAG_DEFERRED}
${SPECULATION_RULES}
${SW_REGISTER}
${A2HS_JS}
<style>
${CSS}
/* Keep sidebar (pure-CSS hover); hide other JS-dependent chrome. */
#content { --col: calc(800px * var(--big)); margin: 0 auto !important; max-width: var(--col); padding: 2rem max(2rem, var(--sar)) 4rem max(2rem, var(--sal)); }
/* Sidebar open: centre in the space to its right, as on the lessons. */
@media (min-width: 769px) {
  body:not(.sidebar-collapsed) #content {
    margin-left: calc(var(--sidebar-w) + max(0px, (100vw - var(--sidebar-w) - var(--col)) / 2)) !important;
  }
}
.breadcrumb { font-size: .85rem; color: var(--text-muted); margin-bottom: 1rem; }
.breadcrumb a { color: var(--text-muted); text-decoration: none; }
.breadcrumb .sep { margin: 0 .4em; }
.about-content h1 { font-size: var(--text-2xl); margin: 0 0 1.2rem; }
.about-content h2 { font-size: var(--text-xl); margin: 2.2rem 0 .9rem; color: var(--text-strong); }
.about-content p, .about-content li { line-height: 1.85; }
.about-content ul { margin: .6rem 0 .6rem 1.4rem; }
.about-content li { margin: .3rem 0; }
.about-content blockquote { background: var(--card-bg); border-left: 3px solid var(--word-border); padding: .7rem 1.1rem; margin: 1rem 0; color: var(--text-muted); }
.about-content a { color: var(--link); text-decoration: none; }
.about-content a:hover { text-decoration: underline; }
.about-content p a, .about-content li a, .about-content td a { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .18em; text-decoration-color: color-mix(in srgb, currentColor 45%, transparent); }
.about-content p a:hover, .about-content li a:hover, .about-content td a:hover { text-decoration-color: currentColor; }
.about-content code { background: var(--code-bg); padding: .1rem .3rem; border-radius: var(--radius-sm); font-size: .9em; }
.about-content strong { color: var(--text-strong); }
</style>
</head>
<body class="sidebar-collapsed">
<script>${APP_PREFS_JS}</script>
${sidebarMarkupHtml}
<main id="content">
  <nav class="breadcrumb" aria-label="breadcrumb">
    <a href="${SITE}">jpnotes.dev</a><span class="sep">›</span><span><span class="lang-zh">${p.crumbZh || "关于本站"}</span><span class="lang-en">${p.crumbEn || "About"}</span></span>
  </nav>
  <article class="about-content">${p.html || aboutHtml}</article>
  ${siteFooterHtml}
</main>
${AI_SCRIPT}
</body>
</html>`;
    for (const lang of PAGE_LANGS) {
      writeLangPage("about", lang, localizePage(renderAbout(lang, aboutMeta[lang.code], langVariant("about", lang)), lang, localizedPageIds));
    }
    aboutPageGenerated = true;
    console.log("  Generated dist/about/index.html");
  }
  let changelogGenerated = false;
  if (aboutPageGenerated && fs.existsSync(changelogMdPath)) {
    let nth = 0;
    const html = (await bilingualMdHtml(fs.readFileSync(changelogMdPath, "utf-8"))).replace(
      /(<h2[\s\S]*?<\/h2>)([\s\S]*?)(?=<h2|$)/g,
      (all, h2, body) => ++nth <= CHANGES_OPEN ? all : `<details class="ab-fold"><summary>${h2}</summary>${body}</details>\n`
    ) + FOLD_JS;
    const meta = {
      en: { title: "What's New on jpnotes.dev — Changelog", desc: "Notable updates to jpnotes.dev, newest first: new lessons and grammar points, practice questions, mock tests, listening and study tools for JLPT N5–N1.",
        keywords: "jpnotes.dev changelog, what's new, JLPT practice updates", name: "What's New on jpnotes.dev", site: "jpnotes.dev", crumb: "What's New" },
      zh: { title: "更新日志 | jpnotes.dev 最近更新了什么", desc: "jpnotes.dev 的重要更新记录（最新在前）：新增的语法课与语法点、练习题、模拟考、听力和学习工具，覆盖 JLPT N5–N1。",
        keywords: "jpnotes.dev 更新日志, 最近更新, JLPT 题库更新", name: "jpnotes.dev 更新日志", site: "jpnotes.dev", crumb: "更新日志" },
    };
    for (const lang of PAGE_LANGS) {
      writeLangPage("changelog", lang, localizePage(renderAbout(lang, meta[lang.code], langVariant("changelog", lang),
        { html, type: "WebPage", og: `${SITE}og-image.png`, crumbZh: "更新日志", crumbEn: "What's New" }), lang, localizedPageIds));
    }
    changelogGenerated = true;
    console.log("  Generated dist/changelog/index.html");
  }

  // ─── Privacy policy, terms of use, contact (pages/{id}.md; 2026-11-24, AdSense
  // trust pages): the same shell as About, linked from every page's footer. ───
  const policyPages = [];
  if (aboutPageGenerated) {
    const POLICY = {
      privacy: {
        en: { title: "Privacy Policy — jpnotes.dev", desc: "What jpnotes.dev collects, why, where it is kept and how to delete it: analytics, cookies, accounts and progress sync, notes, Ask AI, feedback and advertising.", keywords: "jpnotes.dev privacy policy, cookies", name: "Privacy Policy", site: "jpnotes.dev", crumb: "Privacy" },
        zh: { title: "隐私政策 | jpnotes.dev", desc: "jpnotes.dev 收集什么、为什么收集、存在哪里、怎么删除：访问统计、Cookie、登录与同步、笔记、问 AI、反馈和广告。", keywords: "jpnotes.dev 隐私政策, Cookie", name: "隐私政策", site: "jpnotes.dev", crumb: "隐私政策" },
        crumbZh: "隐私政策", crumbEn: "Privacy",
      },
      terms: {
        en: { title: "Terms of Use — jpnotes.dev", desc: "The terms for using jpnotes.dev: the CC BY-NC content licence, accuracy, accounts and public posts, and the service as is.", keywords: "jpnotes.dev terms of use", name: "Terms of Use", site: "jpnotes.dev", crumb: "Terms" },
        zh: { title: "使用条款 | jpnotes.dev", desc: "使用 jpnotes.dev 的条款：CC BY-NC 内容授权、内容准确性、账号与公开内容的规则、服务说明。", keywords: "jpnotes.dev 使用条款", name: "使用条款", site: "jpnotes.dev", crumb: "使用条款" },
        crumbZh: "使用条款", crumbEn: "Terms",
      },
      pricing: {
        en: { title: "Pricing — jpnotes.dev (free, plus AI speaking practice plans)", desc: "Everything on jpnotes.dev is free. The one paid feature is jpnotes Speaking, AI Japanese speaking practice: plans, prices, AI models used and payment.", keywords: "jpnotes.dev pricing, AI Japanese speaking practice price", name: "Pricing", site: "jpnotes.dev", crumb: "Pricing" },
        zh: { title: "价格 | jpnotes.dev（免费 + AI 口语陪练套餐）", desc: "jpnotes.dev 的内容全部免费，唯一收费的是 AI 口语陪练 jpnotes Speaking：套餐、价格、用到的 AI 模型和付款方式。", keywords: "jpnotes.dev 价格, AI 日语口语陪练 价格", name: "价格", site: "jpnotes.dev", crumb: "价格" },
        crumbZh: "价格", crumbEn: "Pricing",
      },
      refund: {
        en: { title: "Refund Policy — jpnotes.dev", desc: "14-day money-back guarantee on jpnotes Speaking subscriptions and minute packs, how to cancel, and how to ask for a refund.", keywords: "jpnotes.dev refund policy", name: "Refund Policy", site: "jpnotes.dev", crumb: "Refunds" },
        zh: { title: "退款政策 | jpnotes.dev", desc: "jpnotes Speaking 订阅和分钟包的 14 天无理由退款、取消订阅和申请退款的方法。", keywords: "jpnotes.dev 退款政策", name: "退款政策", site: "jpnotes.dev", crumb: "退款政策" },
        crumbZh: "退款政策", crumbEn: "Refunds",
      },
      "acceptable-use": {
        en: { title: "Acceptable Use Policy — jpnotes.dev", desc: "What the AI features of jpnotes.dev (AI speaking practice, Ask AI) and public posts may not be used for, how they are moderated, and how to report misuse.", keywords: "jpnotes.dev acceptable use policy", name: "Acceptable Use Policy", site: "jpnotes.dev", crumb: "Acceptable use" },
        zh: { title: "可接受使用政策 | jpnotes.dev", desc: "jpnotes.dev 的 AI 功能（AI 口语陪练、问 AI）和公开的帖子、评论不能用来做什么、怎么审核、如何举报。", keywords: "jpnotes.dev 可接受使用政策", name: "可接受使用政策", site: "jpnotes.dev", crumb: "可接受使用政策" },
        crumbZh: "可接受使用政策", crumbEn: "Acceptable use",
      },
      contact: {
        en: { title: "Contact jpnotes.dev", desc: "How to reach jpnotes.dev: email hello@jpnotes.dev, the feedback box on every page, or GitHub issues for mistakes in the lessons.", keywords: "contact jpnotes.dev", name: "Contact", site: "jpnotes.dev", crumb: "Contact" },
        zh: { title: "联系我们 | jpnotes.dev", desc: "联系 jpnotes.dev：邮件 hello@jpnotes.dev、每页底部的反馈框，或在 GitHub 提交错误。", keywords: "jpnotes.dev 联系方式", name: "联系我们", site: "jpnotes.dev", crumb: "联系我们" },
        crumbZh: "联系我们", crumbEn: "Contact",
      },
      // What a teacher or librarian wants to know before listing the site (2026-12-21); outreach mails link to it.
      "for-educators": {
        en: { title: "For Teachers & Librarians: Free JLPT Practice | jpnotes.dev", desc: "Free Japanese study site for JLPT N5–N1, no sign-up: what students get, how the content is made, the licence, and a description to copy into your guide.", keywords: "free JLPT resources for teachers, Japanese library guide, Japanese learning resources", name: "For Teachers and Librarians", site: "jpnotes.dev", crumb: "For teachers" },
        zh: { title: "给老师和图书馆员 | jpnotes.dev 免费 JLPT 练习", desc: "免费、不用注册的 JLPT N5–N1 日语学习网站：学生能用到什么、内容怎么来的、授权方式，以及可以直接复制到资源列表的介绍。", keywords: "日语教学资源, JLPT 免费练习, 图书馆 日语资源", name: "给老师和图书馆员", site: "jpnotes.dev", crumb: "给老师" },
        crumbZh: "给老师和图书馆员", crumbEn: "For teachers",
      },
    };
    for (const [id, pm] of Object.entries(POLICY)) {
      const md = path.join(ROOT, "pages", `${id}.md`);
      if (!fs.existsSync(md)) continue;
      const html = await bilingualMdHtml(fs.readFileSync(md, "utf-8"));
      for (const lang of PAGE_LANGS) {
        writeLangPage(id, lang, localizePage(renderAbout(lang, pm[lang.code], langVariant(id, lang),
          { html, type: id === "contact" ? "ContactPage" : "WebPage", og: `${SITE}og-image.png`, crumbZh: pm.crumbZh, crumbEn: pm.crumbEn }), lang, localizedPageIds));
      }
      policyPages.push(id);
      console.log(`  Generated dist/${id}/index.html`);
    }
  }

  Object.assign(site, { aboutPageGenerated, changelogGenerated, policyPages });
}

module.exports = { run };
