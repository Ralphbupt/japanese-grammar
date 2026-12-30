const path = require("path");
const ROOT = path.join(__dirname, "..");   // the repository

// ─── Config ───
const GRAMMAR_DIRS = [
  { dir: "grammar/N5", label: "N5" },
  { dir: "grammar/N4", label: "N4" },
  { dir: "grammar/N3", label: "N3" },
  { dir: "grammar/N2", label: "N2" },
  { dir: "grammar/N1", label: "N1" },
  // Standalone topic pages (A vs B comparisons, exam guides). Served at the
  // site root like lessons (/wa-vs-ga/), with a hub at /guides/. Not a JLPT
  // level: build-anki.js only reads grammar/N*, so no flashcards come from here.
  { dir: "grammar/guides", label: "guides" },
];
// Display names for non-level groups (sidebar header, breadcrumb, hub page).
const GROUP_NAMES = { guides: { zh: "专题", en: "Guides" } };
// The browser extension's Chrome Web Store listing. Empty = not published yet: /extension/ is
// built but noindex, out of the sitemap and the footer, and says so instead of an install button.
// One line where a reader is already tapping words (owner, 2026-12-21): news pages and the level word pages.
// settings-modal.js shows it on desktop Chrome / Edge only, when the extension is not there, until closed.
const extHint = (where, zh, base) => !EXT_STORE_URL ? "" : `<p class="ext-hint" data-ext-hint="${where}" hidden>${zh
  ? `<span>在别的日语网站上也想这样点词查意思？</span><a href="${base}extension/">装上 jpnotes 浏览器插件（免费）</a>`
  : `<span>Want this on other Japanese sites too?</span><a href="${base}extension/">Get the free jpnotes browser extension</a>`}<button type="button" class="ext-hint-x" aria-label="${zh ? "不再显示" : "Don't show again"}">×</button></p>`;
// The same as a card with a picture (owner, 2026-12-26: the line was seen by 145 readers and followed by 2): the end of
// the home page and of 生词本, where words are kept. Same rules, same ×; GA counts it once it is really on the screen.
// On since the store has 0.11.0, the version without the robotic system voice (owner, 2026-12-26: that first).
const EXT_CARD_ON = true;
const extCard = (where, zh, base) => !EXT_STORE_URL || !EXT_CARD_ON ? "" : `<aside class="ext-hint ext-card" data-ext-hint="${where}" hidden>
  <a class="ext-card-pic" href="${base}extension/" tabindex="-1" aria-hidden="true"><img src="${SITE_PATH}images/ext/hover-${zh ? "zh" : "en"}.webp" alt="" loading="lazy" decoding="async"></a>
  <div class="ext-card-tx"><strong>${zh ? "在别的网站上看日语，也能点词查意思" : "Look words up on any Japanese website"}</strong>
  <p>${zh ? "鼠标停在生词上，就显示读音、意思和 JLPT 级别；存下的词直接进你的生词本。" : "Point at a word to see its reading, meaning and JLPT level. Words you save go to your word list here."}</p>
  <a class="ext-card-go" href="${base}extension/">${zh ? "看看浏览器插件（免费）" : "See the browser extension (free)"}</a></div>
  <button type="button" class="ext-hint-x" aria-label="${zh ? "不再显示" : "Don't show again"}">×</button></aside>`;
const EXT_STORE_URL = "https://chromewebstore.google.com/detail/jpnotes-%E2%80%94-jlpt-hover-dict/bipgehdjloafaemgjnnlfakijddkbicd";
// The app (/app/, build/mine/app.js): its version and where each system's package is. All empty = not out yet:
// the page is built but noindex, out of the sidebar and the sitemap. macSigned: Apple has notarized the Mac package.
// sha = SHA-256 of each package (shasum -a 256), shown on the page: new with every version, like mb.
const APP_OUT = { version: "0.1.4", windows: "https://audio.jpnotes.dev/app/get/jpnotes-setup-0.1.4.exe", mac: "https://audio.jpnotes.dev/app/get/jpnotes-mac-0.1.4.dmg", macSigned: false, android: "https://audio.jpnotes.dev/app/get/jpnotes-android-0.1.4.apk", ios: "", mb: { windows: 33, mac: 51, android: 102 }, sha: { windows: "256c4b54b5d1c9f9774c0ad1f0056141da1da2ec9829baf5aa4820feebd71730", mac: "0464d8a33a914484633a8da404bcc99eba9c09542b1e40ce19c11106b467a382", android: "7c469cb6ad85ad58dba219ee69899bda8b57bb92383f9ae425e6056f8c9360bb" } };   // out since 2026-12-27, as a trial version
// Versions readers had before APP_OUT, newest first (their packages stay on the audio host): a new version moves the old one here.
const APP_OLD = [
  { version: "0.1.3", date: "2026-12-30", zh: "新增翻译、自己查单词；安卓能设每日提醒。", en: "Translation, looking words up yourself; the daily reminder on Android.",
    files: { windows: "https://audio.jpnotes.dev/app/get/jpnotes-setup-0.1.3.exe", mac: "https://audio.jpnotes.dev/app/get/jpnotes-mac-0.1.3.dmg", android: "https://audio.jpnotes.dev/app/get/jpnotes-android-0.1.3.apk" },
    sha: { windows: "8eb1e901816c9af7c05b86d912e731ee014b98073fd8d5e229c00e11894928e1", mac: "5a6d199a45083dd84d104ba9914e957c1982d3f37fb853b44bac1f0a5296112f", android: "a51efbbbc723078f53b951468293ce74c4a99feee837c2b8054de4ed5811341a" } },
  { version: "0.1.0", date: "2026-12-27", zh: "第一个试用版。", en: "The first trial version.",
    files: { windows: "https://audio.jpnotes.dev/app/get/jpnotes-setup-0.1.0.exe", mac: "https://audio.jpnotes.dev/app/get/jpnotes-mac-0.1.0.dmg", android: "https://audio.jpnotes.dev/app/get/jpnotes-android-0.1.0.apk" },
    sha: { windows: "695d0c359611563cff110de7154548656268206456c07b5b59a93fdba908d4ff", mac: "5120a8598733345aa5d35c2e84e6bb4a5c785370a5dee9a2f383a08e5d0490b2", android: "9c3f0edc9b74fb08e5e2eaa477698a39b8fea144d81ae8275374c3e4cd62685a" } },
];
const APP_LIVE = !!(APP_OUT.windows || APP_OUT.mac || APP_OUT.android || APP_OUT.ios);
// The preview (APP_PAGE=1) shows the page as it will be; its packages lie beside its builds (cobuild's extra/app/get/), never in dist/.
const APP = APP_LIVE || !process.env.APP_PAGE ? APP_OUT : { version: "0.1.4", windows: "/app/get/jpnotes-setup.exe", mac: "/app/get/jpnotes-mac.dmg", macSigned: false, android: "/app/get/jpnotes-android.apk", ios: "", mb: { windows: 33, mac: 51, android: 102 }, sha: { windows: "256c4b54b5d1c9f9774c0ad1f0056141da1da2ec9829baf5aa4820feebd71730", mac: "0464d8a33a914484633a8da404bcc99eba9c09542b1e40ce19c11106b467a382", android: "7c469cb6ad85ad58dba219ee69899bda8b57bb92383f9ae425e6056f8c9360bb" } };
// The skills whose pages switch between each other with a row of tabs at their top (skillTabs()).
// 语法 and 单词 have a header of their own: moduleHead().
// {l} = n5, {L} = N5; a page's 4th item = the levels that have it. The sidebar's own rows: nav-config.js.
const SB_KINDS = [
  { href: "{l}-listening/", zh: "听力", en: "Listening", pages: [["{l}-listening/", "练习题", "Questions"], ["{l}-news-audio/", "新闻", "News"]] },
  { href: "{l}-reading/", zh: "阅读", en: "Reading", pages: [["{l}-reading/", "练习题", "Questions"], ["{l}-news/", "新闻", "News"]] },
];
// The 新闻 tab of 阅读 and 听力: our podcasts' texts (questions/articles/, import-articles.js), by the band
// they are written for. N3 and up read the all-Japanese show (news + talk + questions; owner, 2026-12-17).
// Not 每日新闻: that is the name of a newspaper (毎日新聞).
// NEWS_RATE: how fast a level's recording is played at what the page calls 1×. As recorded the easy stories run at 241 (N5) and 257 (N4) kana a
// minute and the all-Japanese show at 412: with these, about 300, 320, 370, 410 and 475
// (1.25 for N5: the owner's ear, 2026-12-17).
const NEWS_RATE = { n5: 1.25, n4: 1.25, n3: 0.9, n2: 1, n1: 1.15 };
const ARTICLE_LEVELS = { n5: "N5-N4", n4: "N4-N3", n3: "N3-N2", n2: "N3-N2", n1: "N3-N2" };
// Our own speaking practice is not open yet (owner, 2026-12-16: "写成开发中"): a card at the top of
// the page the 口语 row leads to, and the row's `tag`. When it opens: point the row at /speak/, drop both.
const SPEAK_DEV = true;
const GUIDE_LEVELS = ["N5", "N4", "N3", "N2", "N1"];
// A level's whole word list (/n3-words/, lib/word-list.js): open to search engines since 2026-12-27 (the owner).
// false = built and linked, but noindex and out of the sitemap.
const WORDS_PUBLIC = true;
// On the live site since 2026-12-19 (the owner's OK after the blind review and the listening check
// of every clip). WORDS_LIVE=0 builds the site without them: no /{lv}-words/ page or data, the
// sidebar's 单词学习 row goes to the tested-word list, and /words/ has no line of
// level links.
// SEALS=1 (the preview): the seals of the check-in are shown. Off on the live site since 2026-12-27, until aileen has
// drawn them (build/frame/scripts.js puts it into site/today.js); check-in, make-up days and teams don't hang on it.
const WORDS_LIVE = process.env.WORDS_LIVE !== "0";
// Writing prompts (/n3-writing/, questions/writing/): false = built and in the sidebar, but noindex and out of the sitemap.
const WRITING_PUBLIC = false;
// Hand-written per-page <title>s (and optional descriptions) — see seo-titles.js.
const OUT = "dist/index.html", HOME_FILES = ["dist/index.html", "dist/zh/index.html"];   // the home page, one a language
const SITE = "https://jpnotes.dev/";
// Derived from SITE — change SITE in one place to migrate domains.
const SITE_PATH = new URL(SITE).pathname;             // "/japanese-grammar/" or "/"
const SITE_HOST = SITE.replace(/^https?:\/\//, "").replace(/\/$/, ""); // "ralphbupt.github.io/japanese-grammar" or "jpnotes.dev"
// IndexNow key — proves domain ownership to Bing/Yandex/etc. MUST stay stable
// (changing it breaks verification). Kept in sync with indexnow.mjs (CI ping).
const INDEXNOW_KEY = "b5c13368abbfcdaf25ed104808caeca9";
const GOOGLE_CLIENT_ID = "128997752412-49bo0pmc3ncp8n5esbvcgdsr7ifsg3l3.apps.googleusercontent.com";
const ACCOUNT_API = "https://api.jpnotes.dev";
// Staging copy of the account Worker (worker/wrangler.account-staging.toml). Only a local
// build made with ACCT_STAGING=1 may talk to it (pages then use ?acct=staging); the live
// pages' CSP never lists it.
const ACCOUNT_API_STAGING = process.env.ACCT_STAGING === "1" ? " https://api-staging.jpnotes.dev" : "";
// The speaking page's voice connection when it goes through the account Worker (server-side metering):
// an https source does not cover wss in every browser, so the WebSocket addresses are listed too.
const ACCOUNT_WS = (ACCOUNT_API + ACCOUNT_API_STAGING).replace(/https:\/\//g, "wss://").replace(/^(?=\S)/, " ");
// Sign-in by emailed code (Resend, via the account Worker). Open to everyone since
// 2026-11-11; delivery to QQ / 163 mailboxes was not tested first, so watch
// account_code_sent against email sign-ins (account-report.sh).
const EMAIL_LOGIN = true;
// Where pages fetch mp3s from: the R2 bucket behind audio.jpnotes.dev (uploaded
// by tools/audio-sync.py; keys mirror audio/). AUDIO_BASE=/audio builds a site
// that plays the local copies instead (rsync audio/ into dist/audio/ first),
// for audio that isn't uploaded yet.
const AUDIO_BASE = (process.env.AUDIO_BASE || "https://audio.jpnotes.dev").replace(/\/$/, "");
const AUDIO_ORIGIN = /^https?:/.test(AUDIO_BASE) ? " " + new URL(AUDIO_BASE).origin : "";
// Experiments: a small script from ab.jpnotes.dev (its source is not in this
// repo). It may register hooks (window.jpQuizHooks) and reports its groups to
// GA (window.jpAB.up()). Loaded deferred, before quiz.js; if it fails to load,
// every page works as without it. AB_SRC= (empty) builds without it,
// AB_SRC=http://localhost:8767/ab.js tests a local copy.
// ?v= only to step past copies browsers cached before 2026-11-16 18:30, when the zone
// stretched ab.js's cache to 4 h; the Worker ignores the query.
const AB_SRC = process.env.AB_SRC !== undefined ? process.env.AB_SRC : "https://ab.jpnotes.dev/ab.js?v=2";
const AB_ORIGIN = AB_SRC ? " " + new URL(AB_SRC).origin : "";
const AB_LOADER = AB_SRC ? `<script src="${AB_SRC}" defer></script>` : "";
// Notes under grammar points and practice questions: a script from
// notes.jpnotes.dev (its source is not in this repo either). Lesson pages give
// it the "已掌握" buttons to hang a block under, practice pages an empty
// <div class="jp-nt" data-nt="q:<id>"> in each explanation (site/quiz.js).
// NOTES_SRC= (empty) builds without it; ?notes=local on a page talks to wrangler dev.
const NOTES_SRC = process.env.NOTES_SRC !== undefined ? process.env.NOTES_SRC : "https://notes.jpnotes.dev/notes.js?v=32";
// Comments (2026-11-26): the end-of-page 反馈 box became 评论 — the page's
// discussion (notes.js, p:<page id>), whose composer sends privately to the
// site owner by default (feedback.js, no sign-in) or publicly when ticked.
// Personal pages keep the private box only; a guide whose markdown already
// holds its discussion keeps that one. id="discuss" is where /discuss/ links.
// Affiliate (2026-11-26): the italki tutor card at the end of lessons and
// guides, both languages (localizePage keeps one). Same card as quiz.js's
// affCard(); PR-labelled, rel="sponsored"; aff_show / aff_click from settings-modal.js.
const AFF_ITALKI = "https://www.italki.com/affshare?ref=af34594643";
const NO_COMMENTS = new Set(["discuss", "my-notes", "my-grammar", "words", "review", "wrong-questions", "progress", "past", "speak", "survey", "messages", "extension/welcome", "app/signin"]);
const NOTES_ORIGIN = NOTES_SRC ? " " + new URL(NOTES_SRC).origin : "";
const NOTES_LOADER = NOTES_SRC ? `<script src="${NOTES_SRC}" defer></script>` : "";
const ADSENSE_PUB = "ca-pub-8454405576477743";
// The rest of the policy: scripts, styles, images, audio, frames only from
// this site (comments via giscus removed 2026-11-23); no plugins, no <base> or form tricks.
// Inline scripts stay allowed — the pages are built with many of them — but a
// script or image from any other host is refused, so an injected tag can't
// load code or leak data (an <img> beacon) elsewhere.
// Preply's official banner (settings-modal.js) loads from Impact: the image, its view pixel and the pixel's redirect.
const AFF_IMG_HOSTS = " https://a.impactradius-go.com https://imp.pxf.io https://preply.sjv.io";

// Lightweight GA4 hit sender — replaces gtag.js (~200 KB gzip / 600 KB of JS
// that every visitor used to download and parse). Hits go straight to GA4's
// /g/collect endpoint, the same one gtag.js uses, so page_view, referrer,
// custom events (window.gaEvent) and the GSC link keep working; sessions and
// engagement time are tracked here (30-min idle session; _et = focused, non-idle time).
// The client id is reused from an existing gtag `_ga` cookie, so returning
// visitors are not counted as new users after the switch.
//
// Hits are still engagement-gated: nothing is sent until the first real
// scroll / pointer / key / touch, or ~3s of continuous foreground visibility.
// Headless crawlers that fake their UA and load-and-leave never trip it, so
// they don't inflate user / session / page_view counts. Add ?ga_debug to a
// URL to see its hits in GA4 DebugView.
// Practice pages for one part of the test: the same app on one group of question
// types, a page of its own because that's what people look for ("JLPT N3 reading
// practice"). To drop a level, take it out of `levels`.
const SUBSET_PAGES = [
  { id: "reading", group: "dokkai", ic: "📖", zh: "阅读", en: "Reading", levels: ["N5", "N4", "N3", "N2", "N1"] },
  { id: "vocabulary", group: "moji", ic: "🔤", zh: "词汇", en: "Vocabulary", levels: ["N5", "N4", "N3", "N2", "N1"] },
  { id: "grammar", group: "bunpou", ic: "✍", zh: "语法", en: "Grammar", levels: ["N5", "N4", "N3", "N2", "N1"] },
];

// Old /dayNN/ → new /lessonNN/ map for redirect stubs. Used to generate
// meta-refresh pages at the old URLs so previously-shared / Google-indexed
// /dayNN/ links continue to work after the rename. Google treats <meta
// http-equiv="refresh" content="0;url="> as a 301 equivalent.
// Pages renamed after they went live: old id → new id. _redirects answers the
// old address (en and /zh/, with and without the slash) with a 301.
const MOVED_PAGES = {
  "jlpt-n2-n1-tips": "jlpt-test-tips",   // 2026-11-27: the tips cover N5–N1 now
  "tokushoho": "terms",                  // 2026-12-09: the Japanese commercial-disclosure page was taken down
};

const DAY_TO_LESSON = {
  day00:"lesson00",day01:"lesson01",day02:"lesson02",day03:"lesson03",
  day04:"lesson04",day05:"lesson05",day06:"lesson06",day07:"lesson07",
  day08:"lesson08",day09:"lesson09",day10:"lesson10",day11:"lesson11",
  day12:"lesson12",day13:"lesson13",day14:"lesson14",day15:"lesson15",
  day16:"lesson16",day17:"lesson17",day18:"lesson18",day19:"lesson19",
  day20:"lesson20",day21:"lesson21",day22:"lesson22",day23:"lesson23",
  day24:"lesson24",day25:"lesson25",day26:"lesson26",
  // N4 reordered: review moved to end, supplementary content gets sequential ids
  day27:"lesson34",day28:"lesson30",day29:"lesson31",day30:"lesson32",day31:"lesson33",
  // N3 shifted +3 to make room for new keigo lessons in N4
  day32:"lesson35",day33:"lesson36",day34:"lesson37",day35:"lesson38",
  day36:"lesson39",day37:"lesson40",day38:"lesson41",day39:"lesson42",
  day40:"lesson43",day41:"lesson44",day42:"lesson45",day43:"lesson46",
  day44:"lesson47",day45:"lesson48",day46:"lesson49",day47:"lesson50",
  day48:"lesson51",day49:"lesson52",day50:"lesson53",day51:"lesson54",
  day52:"lesson55",day53:"lesson56",day54:"lesson57",day55:"lesson58",
  // N2 shifted +3
  day56:"lesson59",day57:"lesson60",day58:"lesson61",day59:"lesson62",
  day60:"lesson63",day61:"lesson64",day62:"lesson65",day63:"lesson66",
  day64:"lesson67",day65:"lesson68",day66:"lesson69",day67:"lesson70",
  day68:"lesson71",day69:"lesson72",day70:"lesson73",day71:"lesson74",
  day72:"lesson75",
};

// Languages a lesson / checklist / guide is published in, one page each. The
// first is the default and lives at the root (/lessonNN/); the others at
// /<dir>lessonNN/. A page keeps only its own :::xx blocks (lang-xx), and the
// pages are tied together with hreflang. Adding a language: an entry here,
// :::xx blocks in the markdown, and its lang-xx CSS + preference handling.
const PAGE_LANGS = [
  { code: "en", dir: "", htmlLang: "en", hreflang: "en", ogLocale: "en_US" },
  { code: "zh", dir: "zh/", htmlLang: "zh-CN", hreflang: "zh-Hans", also: ["zh-Hant"] /* the same address: a Traditional Chinese browser is shown 繁體 (frame/trad.js) */, ogLocale: "zh_CN" },
];

module.exports = {
  ROOT, SITE_PATH, GROUP_NAMES, WORDS_LIVE, GUIDE_LEVELS, SPEAK_DEV, SB_KINDS, GOOGLE_CLIENT_ID, EMAIL_LOGIN,
  AFF_ITALKI, ARTICLE_LEVELS, NOTES_SRC, ACCOUNT_API, ACCOUNT_API_STAGING, ACCOUNT_WS, AUDIO_ORIGIN, AB_ORIGIN,
  NOTES_ORIGIN, ADSENSE_PUB, AFF_IMG_HOSTS, EXT_STORE_URL, APP, APP_LIVE, APP_OLD, SITE, OUT, HOME_FILES, AUDIO_BASE, AB_LOADER, NOTES_LOADER,
  GRAMMAR_DIRS, PAGE_LANGS, extHint, extCard, NEWS_RATE, SUBSET_PAGES, NO_COMMENTS, WORDS_PUBLIC, WRITING_PUBLIC,
  DAY_TO_LESSON, INDEXNOW_KEY, SITE_HOST, MOVED_PAGES,
};
