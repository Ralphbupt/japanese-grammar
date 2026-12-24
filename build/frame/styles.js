const { minifyCss } = require("./scripts");

// ─── CSS ───
// Dark theme tokens ("sumi": warm ink black, paper text, vermilion pen).
// Contrast on --bg / --card-bg: text ≥ 11:1, muted ≥ 6:1, accent ≥ 4.9:1.
const DARK_VARS = `
  --bg: #14141e;
  --sidebar-bg: #0a0a14;
  --sidebar-text: #b8b8c4;
  --sidebar-heading: #f0f0f5;
  --sidebar-border: rgba(255,255,255,.08);
  --sidebar-hover-bg: rgba(255,255,255,.06);
  --sidebar-hover-text: #fff;
  --card-bg: #1f1f2e;
  --border: #2d2d44;
  --text: #d4d4dc;
  --text-strong: #f0f0f5;
  --text-muted: #a8a8b8;
  --text-subtle: #888;
  --word-bg: #25253a;
  --surface-2: #25253a;
  --row-alt: rgba(255,255,255,.025);
  --panel-bg: #1b1b28;
  --chip-bg: #25253a;
  --chip-text: #e4e4ec;
  --word-border: #3a3a55;
  --code-bg: #1f1f2e;
  --ruby-color: #a8a8b8;
  --accent: #ee5a70;
  --accent-soft: rgba(233,69,96,.14);
  --ui: #a9c7ee; --ui-on: #10131c; --ui-soft: rgba(169,199,238,.14);
  --link: #a9c7ee;
  --selection-bg: #3b6fd6;
  --selection-fg: #fff;
  --shadow-sm: 0 1px 3px rgba(0,0,0,.3);
  --shadow-md: 0 2px 12px rgba(0,0,0,.35);
  --shadow-hover: 0 4px 18px rgba(0,0,0,.4);
`;
// The few dark rules tokens can't express, for one theme selector prefix.
function darkRules(p) {
  return `
${p} .breadcrumb { color: var(--text-muted) !important; }
${p} blockquote { background: rgba(233, 69, 96, 0.08); }
`;
}
const CSS = minifyCss(`
/* Study-on-the-go line under a lesson (listenLine) */
.listen-line { margin: 1.6rem 0 0; color: var(--text-muted); font-size: .95rem; }
.listen-line a { color: var(--link); }
/* Level picker written into a guide's markdown (<div class="go-lv">, /jlpt-past-papers/) */
.go-lv { margin: 1.2rem 0 1.6rem; padding: .9rem 1rem; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); }
.go-lv p { margin: 0 0 .7rem; }
.go-lv-rows { display: flex; flex-wrap: wrap; gap: .55rem 1.4rem; }
.go-lv-row { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.go-lv-n { font-weight: 700; min-width: 1.9em; }
.go-lv a { display: inline-block; white-space: nowrap; padding: .25rem .6rem; border-radius: 6px; text-decoration: none; font-size: .92rem; border: 1px solid var(--ui); color: var(--ui); }
.go-lv a.go-main { background: var(--ui); color: var(--ui-on); }
.go-lv a:hover { background: var(--ui-soft); color: var(--ui); }
/* Affiliate card (PR) */
.aff-side { position: fixed; right: 16px; top: auto; bottom: calc(16px + var(--sab, env(safe-area-inset-bottom, 0px))); z-index: 30; width: 210px; box-sizing: border-box; margin: 0; padding: .75rem .85rem; font-size: .84rem; border-style: solid; box-shadow: 0 2px 10px rgba(0,0,0,.06); }
.aff-side .aff-btn { padding: .35rem .75rem; font-size: .82rem; }
.aff-side .aff-note { font-size: .72rem; }
.aff-narrow p:not(.aff-h):not(.aff-note):not(:has(.aff-btn)) { display: none; }
.aff-narrow { padding: .65rem .55rem; }
.aff-narrow .aff-h { font-size: .8rem; line-height: 1.45; padding-right: .2rem; white-space: nowrap; }
.aff-narrow .aff-note { font-size: .66rem; white-space: nowrap; margin-bottom: 0; }
.aff-narrow .aff-pr { font-size: .66rem; }
.aff-narrow .aff-btn { display: block; text-align: center; padding: .3rem .3rem; border-radius: 8px; white-space: nowrap; font-size: .76rem; }
.aff-narrow .aff-pr { display: table; margin: 0 0 .25rem; }
.aff-x { position: absolute; top: -11px; right: -11px; width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: 50%; background: var(--bg); color: var(--text-muted); font-size: 1.05rem; line-height: 1; cursor: pointer; padding: 0; box-shadow: 0 1px 4px rgba(0,0,0,.12); }
.aff-x::before { content: ''; position: absolute; inset: -9px; }
.aff-x:hover, .aff-x:focus-visible { color: var(--text); border-color: var(--ui); }
@media (max-width: 600px) { .aff:not(.aff-side) p:not(.aff-h):not(.aff-note):not(.aff-offer):not(:has(.aff-btn)) { display: none; } }
.aff { margin: 1.4rem 0 .6rem; padding: .9rem 1.1rem; border: 1px dashed var(--border); border-radius: 12px; background: var(--card-bg, transparent); font-size: .94rem; }
.aff p { margin: .35rem 0; }
.aff-h { font-weight: 600; color: var(--text-strong, var(--text)); }
.aff-pr { display: inline-block; margin-right: .45rem; padding: 0 .35rem; border: 1px solid var(--text-muted); border-radius: 4px; font-size: .72rem; font-weight: 600; color: var(--text-muted); vertical-align: .1em; }
.aff-btn { display: inline-block; padding: .45rem .9rem; border: 1px solid var(--ui); border-radius: var(--radius-pill, 999px); color: var(--ui); text-decoration: none; font-weight: 600; }
.aff-btn:hover { background: var(--ui-soft); }
.aff-note { color: var(--text-muted); font-size: .8rem; }
.aff-offer { font-weight: 600; }
/* Chinese pages: the cards hold no Japanese, so a Chinese font sets their full-width punctuation tight (Hiragino leaves a gap after ，). */
html[lang="zh-CN"] .aff { font-family: "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif; }
.aff-pp { text-align: center; padding: .7rem; }
.aff-pp .aff-note { text-align: left; margin-top: 0; }
.aff-banner { display: inline-block; line-height: 0; }
.aff-banner img { display: block; width: 300px; height: 250px; max-width: none; border-radius: 0; }
.aff-px { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
@media (max-width: 360px) { .aff-pp { margin-left: -16px; margin-right: -16px; padding: .6rem 0; border-left: 0; border-right: 0; border-radius: 0; } .aff-pp .aff-note { padding: 0 16px; } }


html.ab-pending #sidebar .nav-scroll { visibility: hidden; }
:root {
  /* Safe areas (viewport-fit=cover): notch, home indicator, rounded corners —
     0 everywhere else. Fixed and sticky things edge-to-edge add these. */
  --sat: env(safe-area-inset-top, 0px);
  --sar: env(safe-area-inset-right, 0px);
  --sab: env(safe-area-inset-bottom, 0px);
  --sal: env(safe-area-inset-left, 0px);
  --sidebar-w: calc(230px + var(--sal));
  /* Light theme is "paper": a warm off-white instead of screen white, about
     91% luminance; body text stays ~13:1. */
  --bg: #f6f4ef;
  --sidebar-bg: #efece5;
  --sidebar-text: #5a5a6a;
  --sidebar-heading: var(--text-strong);
  --sidebar-border: var(--border);
  --sidebar-hover-bg: rgba(0,0,0,.05);
  --sidebar-hover-text: var(--text-strong);
  /* Light themes use a deeper red so red text passes 4.5:1 on every light
     surface; dark mode switches back to the brighter #ee5a70 (4.5:1 on the dark card colour; #e94560 was 4.2). */
  --accent: #b8283f;
  --accent-soft: rgba(233,69,96,.12);
  /* Red is the teacher's pen: the grammar point being taught, right/wrong
     marks, the seal. Everything you can click is ink instead: blue-black,
     the fountain-pen colour, with --ui-on for text set on it. */
  --ui: #1f3d63;
  --ui-on: #ffffff;
  --ui-soft: rgba(31,61,99,.10);
  --card-bg: #fbfaf7;
  --border: #e3dfd5;
  /* Furigana is a reading aid, not emphasis: muted, so red stays on the
     grammar point itself. */
  --ruby-color: var(--text-muted);
  --link: var(--ui);
  --selection-bg: #b8d4fb;
  --selection-fg: #1a1a2e;
  --word-bg: var(--surface-2);
  --word-border: #cfc8ba;   /* warm grey rule beside lead paragraphs (no yellow) */
  --code-bg: #efece5;
  --surface-2: #efece5;   /* table heads, details, hovered checklist rows */
  --row-alt: #f9f8f4;     /* zebra rows */
  --panel-bg: #f0ede5;    /* related-grammar box */
  --chip-bg: #e8e3d7;     /* cross-link chips */
  --chip-text: var(--text-strong);
  --text: #2b2a27;
  --text-strong: #1a1a2e;
  --text-muted: #605c55;
  --text-subtle: #7a7a7a;

  /* ── Design tokens ──────────────────────────────────────────────
     A small, fixed vocabulary for spacing, type, radius, shadow and
     motion. Prefer these over ad-hoc px/rem so the UI stays consistent. */
  --space-1: .25rem;
  --space-2: .5rem;
  --space-3: .75rem;
  --space-4: 1rem;
  --space-5: 1.5rem;
  --space-6: 2rem;
  --space-8: 3rem;

  --text-xs: .75rem;
  --text-sm: .85rem;
  --text-base: 1rem;
  --text-lg: 1.2rem;
  --text-xl: 1.5rem;
  --text-md: 1.05rem;
  --text-2xl: 2rem;

  --radius-sm: 4px;
  --radius: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;
  --radius-pill: 999px;

  --shadow-sm: 0 1px 3px rgba(0,0,0,.06);
  --shadow-md: 0 2px 12px rgba(0,0,0,.08);
  --shadow-lg: 0 12px 40px rgba(0,0,0,.3);
  --shadow-hover: 0 4px 18px rgba(31,61,99,.14);

  --transition: .15s ease;
  --transition-slow: .25s ease;
}
/* Light theme tones (settings → 主题). Paper is the default light theme;
   these ride on .theme-light so every dark-mode rule keeps excluding them. */
html.tone-white {
  --bg: #ffffff; --card-bg: #ffffff; --sidebar-bg: #f7f7f8; --border: #e4e4e7;
  --text: #2d2d2d; --word-bg: #f2f2f3; --word-border: #d4d4d8; --code-bg: #f4f4f5;
  --surface-2: #f2f2f3; --row-alt: #fafafa; --panel-bg: #f4f6f8; --chip-bg: #eceef1;
}
html.tone-sepia {
  --ui: #2a3f5f;
  --bg: #ece3cf; --card-bg: #f3ecdd; --sidebar-bg: #e3d8c0; --border: #d8ccb2;
  --text: #3a3025; --text-strong: #2a2118; --text-muted: #665846; --text-subtle: #6e604c;
  --sidebar-text: #594c39; --word-bg: #e3d8c0; --word-border: #c2b393; --code-bg: #e3d8c0;
  --surface-2: #e3d8c0; --row-alt: #f0e8d7; --panel-bg: #e6dcc6; --chip-bg: #e0d4ba;
  --accent: #a52238;
}
/* Blue-white: cool white with blue ink. The auto theme on a light system uses
   it (A/B "look", launched 2026-11-18), and it can be chosen as a tone. Paper
   stays available as 纸张. */
html.tone-blue {
  --bg: #fff; --card-bg: #fff; --surface-2: #eaf2fe; --word-bg: #f1f6fd; --code-bg: #f1f6fd; --row-alt: #f6f9fe; --panel-bg: #f1f6fd; --chip-bg: #eef4fd;
  --border: #dfe7f3; --word-border: #cfdbee; --text: #16203a; --text-strong: #16203a; --text-muted: #55607a; --text-subtle: #7a849b; --ruby-color: #55607a;
  --ui: #2463d6; --ui-on: #fff; --ui-soft: #e6effd; --link: #1f5bc8; --sidebar-bg: #eaf2fe; --sidebar-text: #55607a; --sidebar-heading: #16203a; --sidebar-border: #dfe7f3; --sidebar-hover-bg: #e2ecfc; --sidebar-hover-text: #16203a; --selection-bg: #cfe1ff; --selection-fg: #16203a;
}
@media (prefers-color-scheme: light) {
  html:not(.theme-dark):not(.theme-light) {
    --bg: #fff; --card-bg: #fff; --surface-2: #eaf2fe; --word-bg: #f1f6fd; --code-bg: #f1f6fd; --row-alt: #f6f9fe; --panel-bg: #f1f6fd; --chip-bg: #eef4fd;
    --border: #dfe7f3; --word-border: #cfdbee; --text: #16203a; --text-strong: #16203a; --text-muted: #55607a; --text-subtle: #7a849b; --ruby-color: #55607a;
    --ui: #2463d6; --ui-on: #fff; --ui-soft: #e6effd; --link: #1f5bc8; --sidebar-bg: #eaf2fe; --sidebar-text: #55607a; --sidebar-heading: #16203a; --sidebar-border: #dfe7f3; --sidebar-hover-bg: #e2ecfc; --sidebar-hover-text: #16203a; --selection-bg: #cfe1ff; --selection-fg: #16203a;
  }
  html:not(.theme-dark):not(.theme-light) .td-card { background: #f1f6fd; border-color: transparent; }
}
html.tone-blue .td-card { background: #f1f6fd; border-color: transparent; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html { font-size: 19px; }
body {
  font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", "PingFang SC", sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.9;
}

/* Breadcrumb current page: keep it short per Arco's guidance — truncate long
   lesson titles with an ellipsis; the full title shows in the title tooltip. */
.breadcrumb-current {
  display: inline-block; max-width: 34ch;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  vertical-align: bottom;
}
@media (max-width: 768px) { .breadcrumb-current { max-width: 16ch; } }

/* Visible keyboard-focus ring for all interactive controls (complete states,
   accessibility). Mouse clicks don't trigger :focus-visible, so this only
   shows for keyboard users. */
a:focus-visible, button:focus-visible,
input:focus-visible, summary:focus-visible {
  outline: 2px solid var(--ui);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

/* Sidebar */
#sidebar {
  position: fixed; top: 0; left: 0; bottom: 0;
  width: var(--sidebar-w);
  background: var(--sidebar-bg);
  color: var(--sidebar-text);
  overflow: hidden;
  display: flex; flex-direction: column;
  z-index: 100;
  transition: width var(--transition-slow);
}
.nav-tools {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 201;
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-shrink: 0;
  height: calc(var(--mbar-h, 48px) + var(--sat));
  padding: calc(4px + var(--sat)) 4px 4px calc(4px + var(--sal));
  width: var(--sidebar-w);
  box-sizing: border-box;
  transition: width var(--transition-slow);
}
#sidebar:not(.collapsed) .nav-tools {
  background: var(--sidebar-bg);
}
#sidebar.collapsed .nav-tools {
  width: calc(48px + var(--sal));
}
.nav-tool-extra {
  overflow: hidden;
  max-width: 40px;
  opacity: 1;
  transition: max-width var(--transition-slow), opacity var(--transition-slow);
}
#sidebar.collapsed .nav-tool-extra {
  max-width: 0;
  opacity: 0;
  pointer-events: none;
}
#menu-toggle {
  background: var(--sidebar-bg);
  box-shadow: var(--shadow-md);
}
#sidebar:not(.collapsed) #menu-toggle {
  background: transparent;
  box-shadow: none;
}
.nav-tool-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--sidebar-text);
  cursor: pointer;
  text-decoration: none;
  flex-shrink: 0;
  line-height: 0;
}
.nav-tool-btn svg {
  width: 20px;
  height: 20px;
}
.nav-tool-btn:hover,
.nav-tool-btn.active {
  color: var(--sidebar-hover-text);
  background: var(--sidebar-hover-bg);
}
body.settings-open #settings-btn {
  color: var(--ui);
  background: var(--ui-soft);
}
body.ai-open #ai-btn {
  color: var(--ui);
  background: var(--ui-soft);
  filter: drop-shadow(0 0 3px var(--ui));
}
/* Shown once ai-assistant.js has run on the page (it adds .has-ai). */
body:not(.has-ai) .nav-tool-ai {
  display: none;
}
#sidebar .nav-scroll {
  flex: 1; overflow-y: auto; overflow-x: hidden;
  padding: calc(var(--mbar-h, 48px) + var(--sat)) 0 var(--sab) var(--sal);
}
#sidebar.collapsed {
  width: 0;
  min-width: 0;
  overflow: hidden;
}
#sidebar.collapsed .nav-scroll {
  pointer-events: none;
}
/* The logo shares the top row with the sidebar button, so it stays in view while
   the list scrolls. Sidebar closed: it stands at the top of the page and goes away
   once the reader scrolls (text would run under it); phones have the top bar instead. */
.nav-header { font-size: 1.1rem; font-weight: 700; color: var(--sidebar-heading); margin-left: .25rem; white-space: nowrap; transition: opacity var(--transition); }
.nav-header a { display: flex; align-items: center; color: inherit; text-decoration: none; }
.nav-header .seal-mark { margin-right: .5rem; }
#sidebar:not(.collapsed) .nav-tools { border-bottom: 1px solid var(--sidebar-border); }
#sidebar.collapsed .nav-header { color: var(--text-strong); }
html.pg-scrolled #sidebar.collapsed .nav-header { opacity: 0; visibility: hidden; pointer-events: none; }
@media (max-width: 768px) {
  #sidebar.collapsed .nav-header { display: none; }
}
/* Accordion level header (a <button> spanning the row) */
.nav-group {
  display: flex; align-items: center; justify-content: space-between; gap: .5rem;
  width: 100%; box-sizing: border-box;
  background: none; border: none; text-align: left; cursor: pointer;
  font-family: inherit;
  font-size: .75rem; text-transform: uppercase; letter-spacing: .08em;
  color: var(--sidebar-heading); padding: .8rem 1.2rem .4rem;
  font-weight: 700; white-space: nowrap;
}
.nav-group:hover { color: var(--ui); }
.nav-caret { font-size: .65rem; opacity: .75; transition: transform var(--transition); }
.nav-group-wrap.expanded .nav-caret { transform: rotate(90deg); }
.nav-group-items { display: none; }
.nav-group-wrap.expanded .nav-group-items { display: block; }
/* Overview entries: italic in English only — CJK fonts have no italic, the browser just slants them */
.nav-overview .lang-en { font-style: italic; }
.nav-overview.active .lang-en, .nav-overview:hover .lang-en { font-style: normal; }
.nav-item {
  display: block; padding: .3rem 1rem;
  color: var(--sidebar-text); text-decoration: none;
  font-size: .75rem; border-left: 3px solid transparent;
  transition: all var(--transition);
  line-height: 1.4;
}
.nav-item:hover { color: var(--sidebar-hover-text); background: var(--sidebar-hover-bg); }
.nav-item:has(.nav-num) { display: flex; gap: .55rem; }
/* an English name with kana in it: break at the spaces, inside the kana only when a word alone is too long */
.nav-title .lang-en { word-break: keep-all; overflow-wrap: anywhere; }
.nav-num { flex: none; width: 1.3rem; text-align: right; font-variant-numeric: tabular-nums; }
.nav-item.active {
  color: var(--sidebar-hover-text); background: var(--ui-soft);
  border-left-color: var(--ui);
}
/* The current lesson's grammar points, under its sidebar entry. */
#sidebar .nav-sub { list-style: none; margin: .1rem 0 .45rem; padding: 0 0 0 .75rem; border-left: 0; }
/* A point's row is its number and its pattern, on two lines when long; the bracketed gloss stays in the tooltip (cut to "（" it said nothing, and the heading beside the list has it). */
#sidebar .nav-sub a { display: flex; gap: .4rem; align-items: baseline; padding: .22rem .35rem .22rem .5rem; font-size: .78rem; line-height: 1.35; color: var(--sidebar-text); text-decoration: none; border-left: 2px solid var(--sidebar-border, var(--border)); }
#sidebar .nav-sub a:hover { color: var(--sidebar-hover-text); background: var(--sidebar-hover-bg); }
/* the point being read is heavier by a stroke, not by weight: bold is wider, and a row that wrapped only while current made the list jump */
#sidebar .nav-sub a.on { color: var(--sidebar-heading); border-left-color: var(--ui); background: var(--ui-soft); -webkit-text-stroke: .5px currentColor; }
#sidebar .nav-sub .ns-n { flex: none; min-width: .8rem; text-align: right; opacity: .7; font-variant-numeric: tabular-nums; }
#sidebar .nav-sub .ns-p { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
#sidebar .nav-sub .ns-g { display: none; }
#sidebar.collapsed .nav-sub { display: none; }
/* Home table: a column's name leads to that kind's page for all levels. */
.practice-index thead a { color: inherit; text-decoration: none; }
.practice-index thead a:hover { color: var(--ui); text-decoration: underline; }
/* Sidebar: continue row, the reader's lists, the level buttons and the chosen
   level's list, then 更多. */
#sidebar .nav-group { font-size: .8rem; letter-spacing: .02em; text-transform: none; padding: .55rem 1.2rem .35rem; }
#sidebar .nav-group-wrap + .nav-group-wrap { border-top: 1px solid var(--sidebar-border, var(--border)); }
#sidebar .sb-lvl { margin: .7rem .8rem .5rem; border-radius: var(--radius-lg); background: var(--card-bg); box-shadow: 0 0 0 1px var(--sidebar-border, var(--border)); }
#sidebar .sb-lvb { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: .55rem .8rem; border: 0; border-radius: inherit; background: none; color: var(--sidebar-heading); font: inherit; text-align: left; cursor: pointer; }
#sidebar .sb-lvb small { display: block; font-size: .7rem; line-height: 1.4; color: var(--sidebar-text); }
#sidebar .sb-lvb b { font-size: 1.02rem; line-height: 1.4; }
#sidebar .sb-lvb .nav-caret { font-size: .8rem; color: var(--sidebar-text); }
#sidebar .sb-lvb[aria-expanded="true"] .nav-caret { transform: rotate(180deg); }
#sidebar .sb-tabs { padding: 0 .4rem .4rem; }
#sidebar .sb-tabs button { display: block; width: 100%; padding: .42rem .5rem; border: 0; border-radius: var(--radius-sm); background: none; color: var(--sidebar-text); font: inherit; font-size: .84rem; text-align: left; cursor: pointer; }
#sidebar .sb-tabs button:hover { background: var(--sidebar-hover-bg); color: var(--sidebar-heading); }
#sidebar .sb-tabs [aria-pressed="true"] { color: var(--ui); background: var(--ui-soft); }
#sidebar .sb-h { display: flex; align-items: center; gap: .6rem; width: 100%; box-sizing: border-box; margin: 0; padding: .55rem 1.2rem .25rem; border: 0; background: none; color: var(--sidebar-heading); font: inherit; font-size: .88rem; font-weight: 700; line-height: 1.4; text-align: left; text-decoration: none; white-space: nowrap; }
#sidebar .sb-ic { flex: none; width: 17px; height: 17px; opacity: .85; }
#sidebar a.sb-h, #sidebar button.sb-h { width: auto; min-width: calc(100% - 1.6rem); margin: .1rem .8rem; padding: .45rem .4rem; border-radius: var(--radius); cursor: pointer; }
#sidebar a.sb-h:hover, #sidebar button.sb-h:hover { background: var(--sidebar-hover-bg); }
#sidebar a.sb-h.on { background: var(--ui); color: var(--ui-on); }
#sidebar .sb-tb .nav-caret { margin-left: auto; }
#sidebar .sb-tb[aria-expanded="true"] .nav-caret { transform: rotate(90deg); }
#sidebar .sb-panel + .sb-h, #sidebar .sb-panel ~ .sb-h { margin-top: .15rem; }
#sidebar #sb-tools, #sidebar .sb-tb[aria-expanded="false"] { margin-bottom: 1rem; }
#sidebar .sb-m { display: flex; flex-wrap: wrap; align-items: baseline; padding: 0 0 0 2.75rem; color: var(--sidebar-text); font-size: .84rem; white-space: nowrap; }
#sidebar .sb-m i { margin: 0; font-style: normal; opacity: .5; }
#sidebar .sb-m .sb-k { padding: .3rem .25rem; border-radius: var(--radius-sm); }
body.lang-en #sidebar .sb-m .sb-k { font-size: .78rem; padding: .3rem .14rem; }
#sidebar .sb-m .sb-k:first-child { margin-left: -.25rem; }
#sidebar .sb-m .sb-k.on { box-shadow: none; }
#sidebar .sb-panel { display: none; }
#sidebar .sb-panel.on { display: block; }
#sidebar .sb-k { display: block; padding: .3rem 1.2rem .3rem 2.75rem; font-size: .84rem; line-height: 1.4; color: var(--sidebar-text); text-decoration: none; }
#sidebar .sb-k:hover { color: var(--sidebar-hover-text); background: var(--sidebar-hover-bg); }
#sidebar .sb-k.on { font-weight: 600; color: var(--ui); background: var(--ui-soft); box-shadow: inset 3px 0 0 var(--ui); }
#sidebar .sb-tag { margin-left: .5rem; padding: .1rem .4rem; border: 1px solid var(--ui); border-radius: 999px; color: var(--ui); font-size: .64rem; font-style: normal; font-weight: 600; vertical-align: .08em; white-space: nowrap; }
#sidebar .sb-panel .nav-group-wrap { display: none; }
#sidebar .sb-panel .nav-group-wrap.here { display: block; margin: 0 0 .4rem; }
#sidebar .sb-panel .here:not(.expanded) .nav-group-items { display: block; }
#sidebar .sb-panel .here:not(.expanded) .nav-group-items > :not(.active):not(.nav-sub) { display: none; }
#sidebar .sb-k.in { color: var(--ui); }
#sidebar .sb-panel .nav-group { padding: .3rem 1.2rem .3rem 2.75rem; font-size: .8rem; font-weight: 400; color: var(--sidebar-text); }
#sidebar .sb-link { display: block; padding: .3rem 1.2rem .3rem 2.75rem; font-size: .84rem; line-height: 1.4; color: var(--sidebar-text); text-decoration: none; }
#sidebar .sb-link:hover, #sidebar .sb-link.active { color: var(--ui); }
#sidebar .sb-grp { margin: .5rem 1rem .1rem 1.2rem; padding-top: .45rem; border-top: 1px dashed var(--sidebar-border, var(--border)); font-size: .7rem; font-weight: 600; line-height: 1.35; color: var(--sidebar-heading); opacity: .85; }
#sidebar .nav-group-items > .sb-grp:first-child { margin-top: .15rem; padding-top: .1rem; border-top: 0; }
#sidebar .nav-group-items .nav-item { padding-top: .22rem; padding-bottom: .22rem; }
/* On a lesson page the lessons hang under 语法课程 (the owner, 12-18: the lesson sat left of its parent): one rail at
   that row's text edge and everything further in; the lesson being read is the bold one, marked on the rail, its grammar
   points one more step in. */
#sidebar .sb-panel .nav-group-wrap.here { margin: .1rem 0 .55rem 2.75rem; border-left: 1px solid var(--sidebar-border, var(--border)); }
#sidebar .sb-panel .here .nav-group { padding: .15rem .8rem .2rem .6rem; font-size: .72rem; opacity: .85; outline-offset: -2px; }
#sidebar .sb-panel .here .nav-item { margin-left: -1px; padding-left: .55rem; padding-right: .5rem; border-left-width: 2px; font-size: .8rem; }
#sidebar .sb-panel .here .nav-item:has(.nav-num) { gap: .4rem; }
#sidebar .sb-panel .here .nav-num { width: auto; min-width: 1.15rem; }
#sidebar .sb-panel .here .nav-item.active { background: none; color: var(--sidebar-heading); font-weight: 700; }
#sidebar .sb-panel .here .sb-grp { margin: .5rem .6rem .1rem; }

/* Main */
#content {
  margin-left: var(--sidebar-w);
  margin-right: 220px;
  padding: 2rem max(3rem, var(--sar)) 4rem max(3rem, var(--sal));
  max-width: 1050px;
  transition: margin-left var(--transition-slow);
}
body.sidebar-collapsed #content {
  margin-left: 0;
  padding-top: calc(3.5rem + var(--sat));
}
.lesson { display: none; content-visibility: auto; contain-intrinsic-size: 0 500px; }
.lesson.active { display: block; content-visibility: visible; }

/* Bilingual toggle */
:not(body).lang-en { display: none; }
body.lang-en .lang-zh { display: none; }
body.lang-en span.lang-en { display: inline; }
body.lang-en div.lang-en { display: block; }

/* Typography */
h1 { font-size: var(--text-2xl); line-height: 1.35; margin: 0 0 1.1rem; color: var(--text-strong); }
/* Prose keeps to about 42 characters a line; tables and diagrams may run the full column. */
.lesson > p, .lesson > ul, .lesson > ol, .lesson > blockquote, .lesson > h2, .lesson > h3, .lesson > h4 { max-width: 42em; }
h2 { font-size: var(--text-xl); margin: 2.2rem 0 .9rem; color: var(--text-strong); }
/* Arriving from a practice question's 📖 link: the grammar point clears the
   phone top bar and flashes once so the eye finds it. */
h2[id], h3[id] { scroll-margin-top: 4.5rem; }
h2:target { animation: target-flash 2.4s ease-out; border-radius: 4px; }
@keyframes target-flash { 0%, 30% { background: color-mix(in srgb, var(--ui) 18%, transparent); } 100% { background: transparent; } }
@media (prefers-reduced-motion: reduce) { h2:target { animation: none; background: color-mix(in srgb, var(--ui) 12%, transparent); } }
h3 { font-size: var(--text-lg); margin: 1.6rem 0 .6rem; }
h4 { font-size: var(--text-md); margin: 1.3rem 0 .5rem; }
p { margin: .6rem 0; }
ul, ol { margin: .5rem 0 .5rem 1.5rem; }
li { margin: .2rem 0; }
hr { border: none; border-top: 1px solid var(--border); margin: 1.5rem 0; }
/* A note in the margin: quiet, so the red in the examples around it keeps its meaning */
blockquote {
  border-left: 3px solid var(--word-border);
  background: var(--card-bg);
  padding: .6rem 1rem; margin: .8rem 0;
  font-size: .95rem;
}

/* Ruby / Furigana */
ruby { ruby-align: center; }
rt {
  font-size: .6em; color: var(--ruby-color);
  font-weight: 400;
  /* Furigana is decoration, not content: keep it out of text selection so
     highlighting a sentence paints one clean bar instead of a row of detached
     boxes floating above the kanji. Copied text stays reading-free too. */
  -webkit-user-select: none; user-select: none;
}
rp { -webkit-user-select: none; user-select: none; }
/* Chrome paints a selected ruby base as tall as base + annotation, but plain
   text only as tall as the line box, so the bar stepped up over every kanji.
   Give furigana lines enough line-height for the annotation to fit inside the
   line box; then both rects share one top edge. rt line-height: 1 keeps the
   annotation box tight so 2.2 is enough. */
li[data-ja], p[data-ja], td[data-ja], th[data-ja], blockquote[data-ja], dt[data-ja], dd[data-ja], summary[data-ja] { line-height: 2.2; }
rt { line-height: 1; }
/* Model sentences are set in Mincho, like a textbook's example lines, so the
   Japanese being studied reads apart from the explanation around it. System
   fonts only (Mac/iOS, Windows, Android/Linux): nothing to download. */
li[data-ex] {
  font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", "Noto Serif CJK JP", "Source Han Serif JP", serif;
  font-size: 1.05em;
}
li[data-ex] strong { color: var(--accent); }
li[data-ex] button { font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", "PingFang SC", sans-serif; }
li .ex-tr {
  display: block; line-height: 1.6; margin: -.15rem 0 .55rem;
  font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", "PingFang SC", sans-serif;
  font-size: .78em; color: var(--text-muted);
}
li .ex-tr .ex-p { display: none; }
/* Opaque selection colour: Chrome's translucent default double-paints where
   the ruby rect and its neighbour overlap, leaving a bright 1px seam. */
::selection { background: var(--selection-bg); color: var(--selection-fg); }
body.hide-ruby rt { visibility: hidden; }
body.hide-ruby ruby:hover rt { visibility: visible; }

/* Tables */
table {
  border-collapse: collapse; width: 100%;
  margin: .8rem 0; font-size: .9rem;
}
th, td {
  border: 1px solid var(--border);
  padding: .4rem .7rem; text-align: left;
}
th { background: var(--surface-2); font-weight: 600; font-size: .85rem; }
tr:nth-child(even) { background: var(--row-alt); }
/* Plain links in page content: the theme's link colour, not browser blue. */
:where(#content a:not([class])) { color: var(--link); text-underline-offset: 2px; }
/* Long URLs / inline code break instead of widening the page on phones. */
#content { overflow-wrap: break-word; }
.table-scroll { overflow-x: auto; margin: .8rem 0; }
.table-scroll > table { margin: 0; }
/* Phones: tighter cells, but never narrower than a two-character word, so
   知る / 进入 / 动词 don't break one character per line. */
@media (max-width: 640px) {
  th, td { padding: .4rem .45rem; min-width: 2.9em; }
}

/* Word table highlight */
table.word-table th { background: var(--word-bg); }
table.word-table td { padding-top: .3rem; padding-bottom: .3rem; vertical-align: top; }
table.word-table td:first-child { font-size: 1.1rem; font-weight: 500; white-space: nowrap; }
table.word-table td:nth-child(2) { color: var(--text-muted); }
table.word-table .pos { font-size: .75em; color: var(--text-muted); border: 1px solid currentColor; border-radius: 3px; padding: 0 .3em; white-space: nowrap; }
table.word-table .gloss-note { display: block; font-size: .85em; color: var(--text-muted); margin-top: .15em; }
table.word-table .collocs { display: block; margin-top: .25em; }
table.word-table .colloc { display: block; font-size: .85em; color: var(--text-muted); line-height: 1.7; }
table.word-table .colloc-ja { font-size: 1.1em; color: var(--text); margin-right: .2em; }

/* Checklist */
.checklist-progress {
  background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-lg);
  padding: .8rem 1.2rem; margin: 1rem 0 1.5rem; display: flex; align-items: center; gap: 1rem;
  font-size: .85rem; color: var(--text-muted);
}
.checklist-progress .progress-label { white-space: nowrap; }
.checklist-progress .progress-bar {
  flex: 1; height: 6px; background: var(--border); border-radius: var(--radius-sm); overflow: hidden;
}
.checklist-progress .progress-fill {
  height: 100%; background: var(--ui); border-radius: var(--radius-sm); transition: width .3s;
}
.checklist-progress .progress-text { white-space: nowrap; font-weight: 500; min-width: 80px; text-align: right; }
ul:has(input[type="checkbox"]) {
  list-style: none; padding-left: 0;
}
ul:has(input[type="checkbox"]) li {
  padding: .4rem .6rem; border-radius: var(--radius); margin: .2rem 0;
  transition: background .2s;
}
ul:has(input[type="checkbox"]) li > label { display: block; cursor: pointer; }
ul:has(input[type="checkbox"]) li:hover { background: var(--surface-2); }
ul:has(input[type="checkbox"]) li.checked {
  text-decoration: line-through; color: var(--text-subtle);
}
ul:has(input[type="checkbox"]) li.checked input[type="checkbox"] { accent-color: var(--ui); }
input[type="checkbox"] {
  width: 1.1em; height: 1.1em; margin-right: .5em; cursor: pointer;
  vertical-align: middle; accent-color: var(--ui);
}

/* Code */
pre {
  background: var(--code-bg); padding: 1rem; border-radius: var(--radius);
  overflow-x: auto; margin: .8rem 0; font-size: .85rem;
  line-height: 1.6;
}
code {
  font-family: "JetBrains Mono", "Fira Code", "SF Mono", monospace;
  background: var(--code-bg); padding: .1rem .3rem; border-radius: var(--radius-sm);
  font-size: .88em;
}
pre code { background: none; padding: 0; }
.next-step { margin: 2rem 0 1.5rem; padding: 1rem 1.1rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); }
.next-step .ns-h { margin: 0 0 .6rem; font-size: .85rem; color: var(--text-muted); }
.next-step .ns-a { display: block; padding: .7rem .9rem; margin-top: .5rem; border: 1px solid var(--border); border-radius: 10px; text-decoration: none; color: var(--text-strong); }
.next-step .ns-a:hover { border-color: var(--ui); background: var(--ui-soft); }
.next-step .ns-a b { display: block; font-size: 1.02rem; }
.next-step .ns-a span { display: block; font-size: .85rem; color: var(--text-muted); margin-top: .15rem; }
/* The speaking prompts page: level buttons, one way to practise open at a time. */
.pp-lv { display: flex; align-items: center; flex-wrap: wrap; gap: .4rem; margin: .2rem 0 1rem; }
.pp-lv[hidden] { display: none; }
.pp-lv span { margin-right: .3rem; font-size: .9rem; color: var(--text-muted); }
.pp-lv button { min-width: 3rem; padding: .4rem .6rem; border: 1px solid var(--border); border-radius: var(--radius-sm); background: none; color: var(--text); font: 700 .88rem/1.2 system-ui, sans-serif; cursor: pointer; }
.pp-lv button:hover { border-color: var(--ui); }
@media (max-width: 480px) { .pp-lv span { flex-basis: 100%; } .pp-lv button { flex: 1; min-width: 0; } }
.pp-lv [aria-pressed="true"] { background: var(--ui); border-color: var(--ui); color: var(--ui-on); }
.lesson details.pp { margin: 0 0 .5rem; padding: 0; border: 1px solid var(--border); border-radius: var(--radius); background: none; box-shadow: none; }
.lesson details.pp > summary { display: flex; flex-wrap: wrap; align-items: baseline; gap: .1rem .7rem; padding: .7rem 1rem; cursor: pointer; list-style: none; font-weight: 400; }
.lesson details.pp > summary::-webkit-details-marker { display: none; }
.lesson details.pp > summary::before { content: none; }
.lesson details.pp > summary b { color: var(--text-strong); }
.lesson details.pp > summary span { font-size: .88rem; color: var(--text-muted); }
.lesson details.pp[open] > summary { color: var(--ui); }
.lesson details.pp[open] > summary b { color: var(--ui); }
.lesson details.pp > :not(summary) { margin-left: 1rem; margin-right: 1rem; }
.lesson .pp pre.prompt, .lesson .pp pre.prompt code, .lesson .pp pre.prompt code span { font-family: inherit; }
.pp pre.prompt { margin-top: 0; padding-top: 1rem; }
.lesson details.pp:not(.pp-more) > summary { position: relative; flex-direction: column; padding-right: 6.5rem; }
.pp .prompt-copy { top: 50%; right: .9rem; transform: translateY(-50%); padding: .35rem 1.1rem; background: var(--ui); border-color: var(--ui); color: var(--ui-on); font-weight: 700; }
.pp-lvl, .pp-slot { color: var(--ui); font-weight: 600; }
pre.prompt { position: relative; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .92rem; line-height: 1.75; padding-top: 2.3rem; }
pre.prompt code { font-family: inherit; font-size: inherit; white-space: inherit; }
.about-content pre.prompt, .about-content pre.prompt code { font-family: inherit; }
.about-content pre.prompt code { padding: 0; background: none; }
.prompt-copy { position: absolute; top: .45rem; right: .5rem; font: inherit; font-size: .8rem; line-height: 1.4; padding: .15rem .7rem; border-radius: 12px; border: 1px solid var(--border, #ccc); background: var(--card-bg, transparent); color: var(--ui); cursor: pointer; }
.prompt-copy:hover { border-color: var(--ui); }

/* SEO lead paragraph (keyword-rich summary after h1) */
.seo-lead { font-size: 1rem; color: var(--text-muted); margin: 0 0 1.6rem; line-height: 1.75; max-width: 42em; }
.exam-seen { font-size: .88rem; color: var(--text-muted); margin: -.3rem 0 .9rem; }
.gp-acts { display: flex; flex-wrap: wrap; gap: .45rem .5rem; margin: -.3rem 0 .8rem; }
.gp-acts .gotit { margin: 0; }
.gp-acts + .exam-seen { margin-top: -.2rem; }
.exam-seen a { white-space: nowrap; }
/* The end of a grammar point: its questions, then the note (a full row once there is one or the box is open) */
.gp-end { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem 1.1rem; margin: 1.4rem 0 .6rem; }
.gp-end .quiz-link { margin: 0; }
.gp-end .jp-nt.jp-nt-lesson { margin: 0; padding: 0; border: 0; flex: 0 1 auto; min-width: 0; }
.gp-end .jp-nt.jp-nt-lesson:is(:has(.nt-bar:not(.nt-empty)), :has(.nt-slot > *)) { flex: 1 0 100%; }
/* The end of a lesson (lessonEnd): three parts, told apart by a rule and space rather than boxes */
.ls-end { margin-top: 3rem; }
.ls-end > section { padding: 1.7rem 0 .4rem; margin: 0 0 1.4rem; border-top: 1px solid var(--border); }
.ls-end h2 { margin: 0 0 1rem; padding: 0; border: 0; font-size: 1.25rem; color: var(--text-strong, var(--text)); }
.ls-end h3 { margin: 0; padding: 0; border: 0; font-size: 1rem; font-weight: 600; color: var(--text-strong, var(--text)); }
.le-quiz { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .9rem 1.5rem; padding: 1.15rem 1.25rem; border-radius: var(--radius-lg); background: var(--ui-soft); }
.le-quiz h3 { font-size: 1.1rem; }
.le-quiz p { margin: .25rem 0 0; color: var(--text-muted); font-size: .92rem; }
.le-btn { padding: .6rem 1.4rem; border-radius: 999px; background: var(--ui); color: var(--ui-on); font-weight: 700; text-decoration: none; text-align: center; }
.le-btn:hover { filter: brightness(1.1); }
.le-ic { flex: none; width: 1.2rem; height: 1.2rem; color: var(--ui); }
.le-row, .le-fold > summary { display: flex; align-items: center; gap: .3rem .8rem; padding: .95rem .2rem; margin: 0; border: 0; background: none; color: var(--text); font-weight: 400; text-decoration: none; cursor: pointer; list-style: none; }
.le-quiz + .le-row { margin-top: .5rem; }
.le-row-t { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: .1rem .8rem; }
.le-row-t b { font-weight: 600; color: var(--text-strong, var(--text)); }
.le-row small { color: var(--text-muted); font-size: .88rem; }
.le-go, .le-fold > summary::after { content: ""; position: static; flex: none; width: .45rem; height: .45rem; margin: 0 .4rem 0 auto; border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); transform: rotate(-45deg); transition: transform .15s; }
.le-fold > summary::after { transform: translateY(-.12rem) rotate(45deg); }
.le-fold[open] > summary::after { transform: translateY(.12rem) rotate(-135deg); }
.le-fold > summary::-webkit-details-marker { display: none; }
.le-row:hover b, .ls-end summary:hover h3, .ls-end .le-fold > summary:hover { color: var(--ui); }
.ls-end .le-fold { margin: 0; padding: 0; border: 0; border-radius: 0; background: none; box-shadow: none; }
.ls-end .le-fold + .le-fold { border-top: 1px solid var(--border); }
.le-fold > summary > span { color: var(--text-muted); font-size: .88rem; }
a.le-next { display: block; max-width: none; text-align: left; margin: 0; padding: 1.05rem 1.25rem; border: 1px solid var(--border); border-radius: var(--radius-lg); color: var(--text); text-decoration: none; overflow-wrap: anywhere; }
.le-next:hover { border-color: var(--ui); }
.le-nx { display: flex; flex-direction: column; gap: .3rem; }
.le-next small { color: var(--text-muted); font-size: .86rem; }
.le-next b { font-size: 1.12rem; line-height: 1.5; color: var(--text-strong, var(--text)); }
.le-pts { color: var(--text-muted); font-size: .95rem; line-height: 1.6; }
.le-go-t { margin-top: .25rem; color: var(--link); font-weight: 600; font-size: .95rem; }
.le-noq .le-next { background: var(--ui-soft); border-color: transparent; }
.le-back { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1.5rem; margin: .9rem .2rem 0; font-size: .92rem; }
.le-back a { padding: .3rem 0; color: var(--link); text-decoration: none; }
.le-back a:hover { text-decoration: underline; }
.le-back .pn-prev { flex: 0 1 auto; min-width: 0; }
.le-rel, .le-mat { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr)); gap: 0 1.6rem; list-style: none; margin: 0 .2rem 1rem; padding: 0; }
.ls-end .le-rel li, .ls-end .le-mat li { margin: 0; padding: 0; }
.ls-end .le-rel .cross-link { display: flex; align-items: baseline; gap: .5rem; margin: 0; padding: .5rem 0; border: 0; border-radius: 0; background: none; font-size: .92rem; white-space: normal; }
.ls-end .le-rel .cross-link-level { margin-left: auto; }
.ls-end .le-rel .cross-link-desc::before { content: none; }
.le-mat a { display: block; padding: .5rem 0; color: var(--link); text-decoration: none; font-size: .95rem; }
.le-mat a:hover { text-decoration: underline; }
.ds-latest.ds-line { margin: 1.6rem 0; padding: 1rem 0 0; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: none; }
.ds-line .ds-more { color: var(--link); text-decoration: none; }
.ds-line .ds-more:hover { text-decoration: underline; }
.ds-line .le-fold { margin: 0; padding: 0; border: 0; background: none; box-shadow: none; }
.ds-line .le-fold > summary { display: inline-flex; padding: .5rem 0; color: var(--text-muted); font-size: .88rem; }
@media (max-width: 600px) {
  .le-quiz { padding: 1rem; } .le-btn { flex: 1 0 100%; box-sizing: border-box; padding: .75rem 1rem; }
}
@media print { .ls-end, .gp-end, .gp-acts { display: none; } }
/* An example's two buttons: one height, line icons, a clear pressed state */
.lesson .speak-btn, .lesson .ai-ex-btn { height: 1.7rem; box-sizing: border-box; vertical-align: middle; opacity: 1; color: var(--text-muted); }
.lesson .speak-btn { display: inline-flex; align-items: center; justify-content: center; width: 1.7rem; font-size: 0; }
.lesson .speak-btn::before { content: ""; width: .95rem; height: .95rem; background: currentColor; -webkit-mask: var(--spk) center / contain no-repeat; mask: var(--spk) center / contain no-repeat; --spk: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M11 5 6 9H2v6h4l5 4V5z'/%3E%3Cpath d='M15.5 8.5a5 5 0 0 1 0 7'/%3E%3C/svg%3E"); }
.lesson .ai-ex-btn { font-size: .78rem; padding: 0 .65rem; }
.lesson .speak-btn:hover, .lesson .speak-btn.playing { color: var(--ui); border-color: var(--ui); }
.lesson .speak-btn.playing, .lesson .speak-btn:active, .lesson .ai-ex-btn:active { background: var(--ui-soft); color: var(--ui); border-color: var(--ui); }
.gotit { font: inherit; font-size: .8rem; line-height: 1.4; padding: .1rem .6rem .1rem .45rem; margin-right: .5rem; border-radius: 12px; border: 1px solid var(--border, #ccc); background: transparent; color: var(--ui); cursor: pointer; white-space: nowrap; vertical-align: baseline; }
.gotit::before { content: "○ "; }
.gotit-add::before { content: none; }
.gotit-share::before { content: none; }
.gotit-add[aria-pressed="true"]::before { content: "✓ "; }
.gotit[aria-pressed="true"] { background: var(--ui); color: var(--ui-on); border-color: var(--ui); }
.gotit[aria-pressed="true"]::before { content: "✓ "; }
td .gotit { margin: 0; padding: .1rem .45rem; }
td .gotit::before { content: "○"; }
td .gotit[aria-pressed="true"]::before { content: "✓"; }
/* Touch: a finger's height to hit, same look (side by side in a row, so mostly up/down) */
@media (pointer: coarse) {
  .gotit { position: relative; }
  .gotit::after { content: ""; position: absolute; inset: -7px -3px; }
}
tr.gotit-on td { opacity: .55; }
html.gotit-hiding tr.gotit-on { display: none; }
#gotit-sum { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; margin: .8rem 0 1.2rem; padding: .55rem .8rem; border-radius: 10px; background: var(--chip-bg); font-size: .92rem; }
.gotit-hide { font: inherit; font-size: .85rem; padding: .2rem .7rem; border-radius: 14px; border: 1px solid var(--border, #ccc); background: transparent; color: var(--ui); cursor: pointer; }
.gotit-hide[aria-pressed="true"] { background: var(--ui); color: var(--ui-on); border-color: var(--ui); }
.seo-lead strong { color: var(--text-strong); font-weight: 600; }

.lesson-share { font: inherit; font-size: .8rem; margin-left: .6rem; padding: .1rem .6rem; border-radius: 12px; border: 1px solid var(--border, #ccc); background: transparent; color: var(--ui); cursor: pointer; }
.lesson-share:hover, .gotit-share:hover { background: var(--ui-soft); }
/* Lesson meta line (last-updated, reading time) — sits between h1 and seo-lead */
.lesson-meta {
  font-size: .82rem; color: var(--text-muted);
  margin: -.6rem 0 1.2rem;
}
.lesson-meta time { color: var(--text-muted); }
.lesson-meta .by { white-space: nowrap; }
.lesson-meta a[rel="author"], .q-by a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
.lesson-meta a[rel="author"]:hover, .q-by a:hover { color: var(--ui); }

/* TTS speak button on example sentences */
.speak-btn {
  display: inline-block;
  background: none; border: 1px solid var(--border);
  border-radius: 50%; width: 1.6em; height: 1.6em;
  font-size: .75rem; line-height: 1.5em;
  cursor: pointer; margin-left: .4em;
  vertical-align: middle; padding: 0;
  opacity: .5; transition: opacity .2s, border-color .2s;
  -webkit-user-select: none; user-select: none;  /* keep 🔊 out of selections and copies */
}
.speak-btn:hover { opacity: 1; border-color: var(--ui); }
.speak-btn.playing { opacity: 1; border-color: var(--ui); }
/* Small to look at, a finger's height to hit (🔊 and 讲解 sit side by side, so only up/down) */
@media (pointer: coarse) {
  .speak-btn, .ai-ex-btn { position: relative; }
  .speak-btn::after, .ai-ex-btn::after { content: ""; position: absolute; inset: -9px -2px; }
}

/* Cross-links */
.related-grammar {
  background: var(--panel-bg); border: 1px solid var(--border); border-radius: var(--radius-lg);
  padding: .6rem 1rem; margin: 1.5rem 0; font-size: .85rem;
}
.related-label { font-weight: 600; color: var(--text-muted); margin-right: .5rem; }
.related-grammar details.related-more { display: block; margin: .4rem 0 0; padding: 0; border: 0; background: none; box-shadow: none; }
.related-grammar .related-more summary { cursor: pointer; color: var(--link); font-size: .95em; font-weight: 400; padding: .2rem 0; margin: 0; list-style: none; background: none; border: 0; }
.related-more summary::-webkit-details-marker { display: none; }
.related-more summary::after { content: " ›"; }
.related-more[open] summary::after { content: " ⌄"; }
.related-more[open] summary { margin-bottom: .3rem; }
.quiz-link { margin: 1.4rem 0 .4rem; }
.level-note { margin: .2rem 0 1rem; font-size: .9em; color: var(--text-muted); }
.nav-hub { margin: .2rem .6rem .6rem; font-weight: 600; }
/* The notice that our speaking practice is in development (speakDev()). */
.sp-soon { margin: 1rem 0 1.4rem; padding: .9rem 1.1rem; border-left: 3px solid var(--ui); border-radius: var(--radius-sm); background: var(--ui-soft); }
.sp-soon b { font-size: 1.05rem; color: var(--text-strong); }
.sp-soon p { margin: .4rem 0 0; font-size: .94rem; line-height: 1.7; }
/* A skill's pages (词汇, 语法): tabs under the breadcrumb. */
.sk-tabs { display: flex; width: fit-content; max-width: 100%; box-sizing: border-box; gap: 4px; margin: .4rem 0 1.5rem; padding: 4px; border: 1px solid var(--border); border-radius: 14px; background: var(--card-bg); overflow-x: auto; scrollbar-width: none; }
.sk-tabs::-webkit-scrollbar { display: none; }
.sk-tabs a { flex: none; padding: .5rem 1.35rem; border-radius: 10px; font-size: 1.02rem; font-weight: 600; line-height: 1.5; color: var(--ui); text-decoration: none; white-space: nowrap; }
.sk-tabs a:hover { background: var(--ui-soft); }
.sk-tabs + .prev-next-top { display: none; }
.sk-tabs a[aria-current] { background: var(--ui); color: var(--ui-on); }
@media (max-width: 768px) { .sk-tabs { width: auto; } .sk-tabs a { flex: 1 0 auto; text-align: center; padding: .5rem .55rem; font-size: .95rem; } }
/* 语法学习: one header, one column on its four pages (moduleHead()). */
body #content.gram { --col: 1000px; padding-left: max(1.5rem, var(--sal)); padding-right: max(1.5rem, var(--sar)); padding-top: 2rem; box-sizing: border-box; width: auto; /* 100% ran past the edge beside the open sidebar */ }
@media (min-width: 1500px) { body #content.gram { --col: 1120px; } }
html:has(#content.gram) { scrollbar-gutter: stable; }
#content.gram > .breadcrumb { margin: 0 0 .9rem; font-size: .85rem; line-height: 1.6; }
.gh { display: flex; align-items: baseline; justify-content: space-between; gap: .5rem 1rem; margin: 0 0 .5rem; }
#content .gh-t { margin: 0; font-size: 1.55rem; font-weight: 700; line-height: 1.4; color: var(--heading, var(--text)); }
.gh-q { flex: none; padding: .3rem 0; font-size: .95rem; font-weight: 600; color: var(--ui); text-decoration: none; white-space: nowrap; }
.gh-q:hover, .gh-back a:hover { text-decoration: underline; }
.sk-tabs.gh-tabs { width: auto; gap: 1.8rem; margin: 0 0 1.6rem; padding: 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: none; }
.sk-tabs.gh-tabs a { flex: none; padding: .55rem .1rem; border-radius: 0; border-bottom: 2px solid transparent; font-size: 1rem; font-weight: 500; color: var(--text-muted); }
.sk-tabs.gh-tabs a:hover { background: none; color: var(--ui); }
.sk-tabs.gh-tabs a[aria-current] { background: none; color: var(--ui); font-weight: 700; border-bottom-color: var(--ui); }
.sk-tabs.gh-tabs a:focus-visible { outline: 2px solid var(--ui); outline-offset: -2px; }
#content.gram h1 { font-size: 1.05rem; font-weight: 600; line-height: 1.5; margin: 0 0 .3rem; padding: 0; border: 0; color: var(--text); }
#content.gram h1.gh-t { margin: 0; font-size: 1.55rem; font-weight: 700; line-height: 1.4; color: var(--heading, var(--text)); }
.gh-dir { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem 1rem; margin: 0 0 1rem; }
.gh-dir-t { flex: 1 1 7rem; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .8rem; min-width: 0; }
#content .gh-dir h2 { margin: 0; padding: 0; border: 0; background: none; font-size: 1.15rem; line-height: 1.5; }
#content .gh-dir p { margin: 0; font-size: .88rem; color: var(--text-muted); }
.gh-listen { flex: none; display: inline-flex; align-items: center; gap: .4rem; padding: .35rem 0; color: var(--ui); font-size: .92rem; line-height: 1.5; text-decoration: none; white-space: nowrap; }
.gh-listen .le-ic { flex: none; width: 1.1em; height: 1.1em; }
.gh-listen:hover { text-decoration: underline; }
.gh-go { flex: none; padding: .35rem .95rem; border: 1px solid var(--ui); border-radius: 999px; color: var(--ui); font-size: .92rem; font-weight: 600; line-height: 1.5; text-decoration: none; white-space: nowrap; }
.gh-go:hover { background: var(--ui-soft); }
.gh-go[hidden] { display: none; }
#content.gram .gh-dir + .ov-group { margin-top: 0; }
#content.gram .gh-dir + .overview-grid { margin-top: 0; }
.gh-tabs.more-r { -webkit-mask-image: linear-gradient(to left, transparent, #000 2.6rem); mask-image: linear-gradient(to left, transparent, #000 2.6rem); }
.gh-tabs.more-l { -webkit-mask-image: linear-gradient(to right, transparent, #000 2.6rem); mask-image: linear-gradient(to right, transparent, #000 2.6rem); }
.gh-tabs.more-l.more-r { -webkit-mask-image: linear-gradient(to right, transparent, #000 2.6rem calc(100% - 2.6rem), transparent); mask-image: linear-gradient(to right, transparent, #000 2.6rem calc(100% - 2.6rem), transparent); }
.gl-more { margin: 2.6rem 0 1.5rem; }
#content .gl-more > h2 { margin: 0; padding: 0 0 .6rem; border: 0; border-bottom: 1px solid var(--border); background: none; font-size: 1.1rem; line-height: 1.5; }
/* 语法清单 (checklistPage(), site/grammar-list.js) */
.gx-vh { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.gx-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .3rem 1.2rem; margin: 0 0 .8rem; }
#content.gram .gx-head h1 { margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--heading, var(--text)); }
.gx-head small { margin-left: .4rem; font-size: .88rem; font-weight: 400; color: var(--text-muted); }
.checklist-progress.gx-prog { flex: none; gap: .5rem; margin: 0; padding: 0; border: 0; background: none; font-size: .88rem; }
.gx-prog .progress-text { min-width: 0; color: var(--text); font-variant-numeric: tabular-nums; }
.gx-prog .progress-bar { flex: none; width: 5.5rem; height: 4px; }
.gx-tools { margin: 0 0 .4rem; }
.gx-sb { position: relative; }
.gx-q { width: 100%; box-sizing: border-box; min-height: 2.5rem; padding: .45rem 2.6rem .45rem .9rem; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); color: var(--text); font: inherit; font-size: max(16px, .92rem); -webkit-appearance: none; appearance: none; }
.gx-q::-webkit-search-cancel-button { display: none; }
.gx-q:focus-visible { outline: 2px solid var(--ui); outline-offset: -1px; }
.gx-clr { position: absolute; right: .2rem; top: 0; bottom: 0; width: 2.3rem; border: 0; background: none; color: var(--text-muted); font-size: 1.25rem; line-height: 1; cursor: pointer; }
.gx-clr[hidden], .gx-none[hidden], .gx-none button[hidden], .gx-s[hidden], .gx-u[hidden], .gx-u li[hidden] { display: none !important; }
.gx-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1rem; margin: .7rem 0 0; }
.gx-fs { display: flex; gap: .15rem; }
.gx-fs button { padding: .3rem .75rem; border: 0; border-radius: 999px; background: none; color: var(--text-muted); font: inherit; font-size: .88rem; cursor: pointer; }
.gx-fs button:hover { color: var(--ui); }
.gx-fs button[aria-pressed="true"] { background: var(--ui-soft); color: var(--ui); font-weight: 600; }
.gx-ord { padding: .3rem .5rem; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--text); font: inherit; font-size: .88rem; cursor: pointer; }
#content .gx-s > h2 { margin: 0; padding: 0; border: 0; background: none; font-size: 1rem; line-height: 1.5; }
.gx-s > h2 button { display: flex; align-items: baseline; gap: .6rem; width: 100%; padding: 1.15rem .3rem .55rem; border: 0; border-bottom: 1px solid var(--border); background: none; color: var(--text-strong, var(--text)); font: inherit; font-weight: 700; text-align: left; cursor: pointer; }
.gx-s > h2 button::after { content: ""; align-self: center; flex: none; width: .42rem; height: .42rem; margin: .2rem .4rem 0 auto; border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); transform: rotate(-135deg); }
.gx-s > h2 button[aria-expanded="false"]::after { transform: translateY(-.2rem) rotate(45deg); }
.gx-s > h2 button:hover .gx-n { color: var(--ui); }
.gx-s > h2 button:focus-visible, .gx-fs button:focus-visible, .gx-ord:focus-visible { outline: 2px solid var(--ui); outline-offset: -2px; }
.gx-i { flex: none; color: var(--text-muted); font-size: .82rem; font-weight: 500; font-variant-numeric: tabular-nums; }
.gx-c { flex: none; color: var(--text-muted); font-size: .82rem; font-weight: 400; }
#content .gx-u { list-style: none; margin: 0; padding: 0; }
#content .gx-u li { display: grid; grid-template-columns: 2.4rem minmax(0, 5fr) minmax(0, 6fr) auto; align-items: baseline; gap: 0 .8rem; margin: 0; padding: .5rem .3rem .5rem 0; border-radius: 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent); line-height: 1.7; text-decoration: none; color: var(--text); }
#content .gx-u li > .gx-cb { position: relative; display: flex; align-self: stretch; align-items: center; justify-content: center; margin: -.5rem 0; cursor: pointer; }
.gx-cb input { margin: 0; }
.gx-f { min-width: 0; color: var(--text-strong, var(--text)); font-weight: 600; text-decoration: none; overflow-wrap: anywhere; }
a.gx-f:hover { color: var(--ui); text-decoration: underline; }
.gx-m { min-width: 0; font-size: .95rem; overflow-wrap: anywhere; }
.gx-go { font-size: .88rem; color: var(--ui); text-decoration: none; white-space: nowrap; }
.gx-go:hover { text-decoration: underline; }
.gx-none { padding: 2.2rem 1rem; text-align: center; }
.gx-none b { font-weight: 600; }
.gx-none p { margin: .3rem 0 0; font-size: .92rem; color: var(--text-muted); }
.gx-none button { margin-top: .9rem; padding: .35rem 1.1rem; border: 1px solid var(--ui); border-radius: 999px; background: none; color: var(--ui); font: inherit; font-size: .9rem; cursor: pointer; }
.gx-foot { margin: 1.6rem 0 0; font-size: .88rem; color: var(--text-muted); }
.gx-foot p { margin: 0 0 .5rem; }
@media (max-width: 640px) {
  #content .gx-u li { grid-template-columns: 2.75rem minmax(0, 1fr) auto; gap: 0 .5rem; padding: .55rem 0; }
  #content .gx-u li > .gx-cb { grid-row: 1 / 3; margin: -.55rem 0; min-height: 2.75rem; }
  .gx-m { grid-column: 2 / 4; grid-row: 2; font-size: .9rem; color: var(--text-muted); }
  .gx-go { padding: .15rem 0 .15rem .6rem; }
  .gx-row { gap: .4rem; margin-top: .55rem; }
  .gx-fs { gap: 0; }
  .gx-fs button { padding: .4rem .55rem; font-size: .85rem; white-space: nowrap; }
  .gx-ord { max-width: 8rem; padding: .3rem .25rem; font-size: .85rem; }
  .gx-prog .progress-bar { display: none; }
}
@media print { .gx-tools, .gl-more, .gx-foot .lesson-share, .gx-prog .progress-bar { display: none !important; } #content .gx-u li { padding: .15rem 0; break-inside: avoid; } }
.gl-more .gl-fold { margin: 0; padding: 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: none; box-shadow: none; }
.gl-fold > summary > span { flex: none; }
#content .gl-fold > summary h3 { margin: 0; padding: 0; border: 0; background: none; font-size: 1.02rem; line-height: 1.5; }
.ov-topics-lead { color: var(--text-muted); font-size: .9rem; margin: .4rem 0 1rem; }
.ov-topics { margin: 0 0 2.5rem; }
.ov-topics > div { display: grid; grid-template-columns: 11.5rem 1fr; gap: .2rem 1rem; padding: .7rem 0; border-top: 1px solid var(--border); }
.ov-topics dt { font-weight: 600; font-size: .92rem; color: var(--text-strong); padding-top: .2rem; }
.ov-topics dd { margin: 0; display: flex; flex-wrap: wrap; gap: .35rem; }
.ov-topics a { display: inline-flex; align-items: baseline; gap: .35rem; font-size: .88rem; padding: .22rem .6rem; border: 1px solid var(--border); border-radius: 999px; background: var(--card-bg); color: var(--text-strong); text-decoration: none; }
.ov-topics a:hover { border-color: var(--ui); color: var(--ui); }
.ov-topic-n { font-size: .7rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
@media (max-width: 640px) { .ov-topics > div { grid-template-columns: 1fr; } }
.overview-table { width: 100%; border-collapse: collapse; margin: 1rem 0 2rem; font-size: .9rem; }
.overview-table th { background: var(--word-bg); font-weight: 600; padding: .5rem .8rem; text-align: left; border: 1px solid var(--border); }
.overview-table td { padding: .4rem .8rem; border: 1px solid var(--border); }
.overview-table td:first-child { font-weight: 500; }
.overview-table a { color: var(--link); text-decoration: none; }
.overview-table a:hover { text-decoration: underline; }
#content.gram .lesson-meta { margin-top: .3rem; }
#content.gram .quiz-head { margin-bottom: 1rem; }
#content.mine .gh { margin-bottom: .2rem; }
#content.mine .quiz-head { margin-bottom: 1.4rem; }
#content.mine :is(#wb-app, #mg-app, #rv-app, #pg-app, #jp-my-notes, #quiz-app) { margin-top: 0; }
#content.gram .quiz-head > p, #content.gram .seo-lead p { margin: 0; font-size: .92rem; color: var(--text-muted); }
.quiz-head .gh-back { margin-top: .5rem; font-size: .92rem; }
.gh-back a, .gh-sub a { color: var(--ui); text-decoration: none; }
.gh-sub { margin: -.6rem 0 1.1rem; font-size: .92rem; line-height: 1.6; }
.gh-sub a:hover { text-decoration: underline; }
/* 历年考点 (pastPage(), site/past-grammar.js): the checklist's search, chips and progress; rows that open */
.px-top { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin: 0 0 .35rem; }
#content.gram .px-top h1 { margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--heading, var(--text)); }
.px-lead { font-size: .92rem; line-height: 1.7; color: var(--text-muted); }
.px-ib { display: inline-flex; align-items: center; justify-content: center; vertical-align: -.28em; width: 1.6rem; height: 1.6rem; margin: -.2rem 0; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--text-muted); cursor: pointer; }
.px-ib:hover, .px-ib[aria-expanded="true"] { color: var(--ui); }
#px-info { margin: .3rem 0 0; padding: .5rem .8rem; border-radius: 8px; background: color-mix(in srgb, var(--text) 4.5%, transparent); font-size: .88rem; line-height: 1.7; }
#px-info[hidden], .px-d[hidden], .px-u li[hidden], .px-found[hidden], #px-other[hidden], .px-cols[hidden], .px-oth[hidden] { display: none !important; }
.px-pg { display: flex; flex-wrap: wrap; align-items: center; gap: .1rem 1.2rem; margin: .8rem 0; }
.px-pg .gx-prog .progress-bar { width: 9rem; }
.px-hi { margin: 0; font-size: .88rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
#px .gx-row { justify-content: flex-start; }
#px .gx-ord { margin-left: auto; }
.px-no { padding: .3rem .75rem; border: 1px solid var(--border); border-radius: 999px; background: none; color: var(--text-muted); font: inherit; font-size: .88rem; cursor: pointer; }
.px-no:hover { color: var(--ui); }
.px-no[aria-pressed="true"] { border-color: var(--ui); background: var(--ui-soft); color: var(--ui); font-weight: 600; }
.px-found { margin: .7rem 0 0; font-size: .9rem; color: var(--text-muted); }
.px-found button { margin-left: .5rem; padding: 0; border: 0; background: none; color: var(--ui); font: inherit; cursor: pointer; }
.px-found button:hover { text-decoration: underline; }
.px-cols, .px-b { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr) 3.6rem; gap: 0 .9rem; padding-right: 5.4rem; }
.px-cols { position: relative; margin-top: 1rem; padding-left: .3rem; padding-bottom: .4rem; border-bottom: 1px solid var(--border); font-size: .82rem; color: var(--text-muted); }
.px-cols span:nth-child(3) { text-align: right; }
.px-cols span:nth-child(4) { position: absolute; right: 1.7rem; width: 3.6rem; text-align: center; }
#content .px-u { list-style: none; margin: 0; padding: 0; }
#content .px-u li { margin: 0; padding: 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent); }
.px-h { position: relative; }
.px-b { position: relative; align-items: baseline; width: 100%; padding-top: .5rem; padding-bottom: .5rem; padding-left: .3rem; border: 0; background: none; color: var(--text); font: inherit; line-height: 1.7; text-align: left; cursor: pointer; }
.px-b::after { content: ""; position: absolute; right: .7rem; top: 50%; width: .42rem; height: .42rem; margin-top: -.36rem; border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); transform: rotate(45deg); }
.px-b[aria-expanded="true"]::after { margin-top: -.1rem; transform: rotate(-135deg); }
.px-b:hover .px-f { color: var(--ui); }
.px-b:focus-visible, .px-no:focus-visible, .px-ib:focus-visible, .px-oth h2 button:focus-visible { outline: 2px solid var(--ui); outline-offset: -2px; }
.px-f { min-width: 0; color: var(--text-strong, var(--text)); font-weight: 600; overflow-wrap: anywhere; }
.px-m { min-width: 0; font-size: .95rem; overflow-wrap: anywhere; }
.px-n { font-size: .9rem; color: var(--text-muted); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.px-t { position: absolute; top: 0; bottom: 0; right: 1.9rem; display: flex; align-items: center; justify-content: center; width: 3.2rem; cursor: pointer; }
.px-t input { margin: 0; }
.px-d { margin: 0 0 .6rem; padding: .7rem 1rem .8rem; border-radius: 8px; background: color-mix(in srgb, var(--text) 4.5%, transparent); font-size: .92rem; line-height: 1.75; }
.px-d dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .35rem 1.2rem; margin: 0; }
.px-d dt { color: var(--text-muted); font-size: .88rem; font-weight: 400; }
.px-d dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.px-y { font-variant-numeric: tabular-nums; }
.px-y span { white-space: nowrap; }
.px-y > span { display: inline-block; margin-right: .7rem; }
.px-go { margin: .5rem 0 0; }
.px-go a { color: var(--ui); text-decoration: none; }
.px-go a:hover { text-decoration: underline; }
#content .px-oth > h2 { margin: 1.6rem 0 0; padding: 0; border: 0; background: none; font-size: 1rem; line-height: 1.5; }
.px-oth h2 button { display: flex; align-items: baseline; gap: .8rem; width: 100%; padding: .9rem .3rem .7rem; border: 0; border-bottom: 1px solid var(--border); background: none; color: var(--text-strong, var(--text)); font: inherit; font-weight: 700; text-align: left; cursor: pointer; }
.px-oth h2 button::after { content: ""; align-self: center; flex: none; width: .42rem; height: .42rem; margin: 0 .4rem 0 auto; border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted); transform: translateY(-.1rem) rotate(45deg); }
.px-oth h2 button[aria-expanded="true"]::after { transform: translateY(.1rem) rotate(-135deg); }
.px-on { margin: .7rem .3rem 0; font-size: .88rem; color: var(--text-muted); }
#content .px-src { margin: 1.6rem 0 0; padding: 0 .3rem; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: none; box-shadow: none; }
#content .px-src > summary { padding-left: 0; padding-right: 0; background: none; }
#content .px-src > summary h2 { margin: 0; padding: 0; border: 0; background: none; font-size: 1rem; line-height: 1.5; }
#content .px-src h3 { margin: 1.2rem 0 .4rem; padding: 0; border: 0; background: none; font-size: .95rem; }
.px-src p, .px-src li { font-size: .9rem; }
.px-i { color: var(--text-muted); font-weight: 500; }
#content .gx-foot ul { margin: 0 0 .8rem; padding-left: 1.1rem; }
@media (max-width: 640px) {
  .px-cols { display: none; }
  .px-u { border-top: 1px solid var(--border); }
  #px-main { margin-top: .8rem !important; }
  .px-b { grid-template-columns: minmax(0, 1fr) auto; gap: 0 .6rem; padding: .6rem 4.7rem .6rem 0; }
  .px-m { grid-column: 1 / 3; grid-row: 2; font-size: .9rem; color: var(--text-muted); }
  .px-n { grid-column: 2; grid-row: 1; }
  .px-b::after { right: .4rem; }
  .px-t { right: 1.4rem; width: 3rem; }
  .px-pg { margin: .6rem 0 .7rem; }
  .px-pg .gx-prog .progress-bar { display: block; width: 6rem; }
  .px-no { padding: .35rem .7rem; font-size: .85rem; }
  #px .gx-fs { width: 100%; }
  .px-d { padding: .7rem .8rem; }
  .px-d dl { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .px-d dd { margin-bottom: .5rem; }
  .px-go a { display: inline-block; padding: .3rem 0; }
}
@media print { .px-found, .px-ib { display: none !important; } }
.gh-more { margin: 2.4rem 0 0; padding-top: 1rem; border-top: 1px solid var(--border); }
.gh-more .quiz-nav { display: flex; flex-wrap: wrap; gap: .3rem 1.1rem; margin: 0; font-size: .85rem; line-height: 1.8; }
.gh-more .quiz-nav a { color: var(--text-muted); text-decoration: none; }
.gh-more .quiz-nav a:hover { color: var(--ui); text-decoration: underline; }
@media (max-width: 768px) {
  body #content.gram { padding: calc(var(--mbar-h) + .5rem + var(--sat)) max(1rem, var(--sar)) calc(4rem + var(--sab)) max(1rem, var(--sal)); }
  #content .gh-t, #content.gram h1.gh-t { font-size: 1.3rem; }
  .gh-q { font-size: .88rem; }
  .gh { flex-wrap: wrap; gap: 0 1rem; }
  .sk-tabs.gh-tabs { gap: .95rem; }
  #content.gram .overview-table { display: block; overflow-x: auto; }
  #content.gram .ga-groups { flex-wrap: wrap; }
  .sk-tabs.gh-tabs a { flex: none; padding: .6rem .05rem; font-size: .95rem; }
}
/* five tabs of a level's grammar on a phone: all of them in sight in Chinese (the names are longer in English: that row scrolls) */
@media (max-width: 480px) {
  .gh-dir { column-gap: .5rem; }
  #content .gh-dir p { font-size: .8rem; }
  .gh-listen { padding: .45rem 0; font-size: .86rem; }
  html[lang^="zh"] .sk-tabs.gh-tabs[data-fade] { gap: .3rem; justify-content: space-between; }
  html[lang^="zh"] .sk-tabs.gh-tabs[data-fade] a { padding: .7rem 0; font-size: .79rem; }
}
.quiz-link a, .ov-quiz a { display: inline-block; padding: .35em .95em; border: 1px solid var(--ui); border-radius: 999px; color: var(--ui); text-decoration: none; font-size: .92em; }
.quiz-link a:hover, .ov-quiz a:hover { background: var(--ui); color: var(--ui-on); }
.ov-quiz { display: flex; flex-wrap: wrap; gap: .5rem; margin: .8rem 0 1.2rem; }
@media (min-width: 1100px) { .ov-quiz { display: none; } }
@media (max-width: 768px) { .ov-quiz { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; } .ov-quiz a { flex: none; } }
.cross-link {
  display: inline-block; background: var(--chip-bg); color: var(--chip-text);
  padding: .15rem .55rem; border-radius: var(--radius-sm); margin: .15rem .2rem;
  text-decoration: none; font-size: .82rem;
  line-height: 1.5;
}
.cross-link:hover { background: var(--ui); color: var(--ui-on); }
.cross-link:hover .cross-link-desc,
.cross-link:hover .cross-link-level { color: inherit; opacity: .85; background: none; border-color: currentColor; }
.cross-link-term { font-weight: 600; }
.cross-link-desc { font-size: .88em; margin-left: .35em; color: var(--text-muted); font-weight: 400; }
h2 .romaji { font-weight: 400; font-size: .7em; color: var(--text-muted); letter-spacing: .01em; }
.cross-link-desc::before { content: "· "; opacity: .55; }
.cross-link-level {
  display: inline-block; margin-left: .4em;
  font-size: .68em; font-weight: 700; letter-spacing: .03em;
  border: 1px solid var(--border); color: var(--text-muted);
  padding: 0 .35em; border-radius: var(--radius-sm);
  vertical-align: 1px;
}

/* Lesson header (presentLessonH1): a small kicker, the topic as the title,
   the lesson's patterns as a row of chips. */
.ext-hint { display: flex; flex-wrap: wrap; align-items: center; gap: .2rem .6rem; margin: .8rem 0; padding: .5rem .5rem .5rem .9rem; border: 1px solid var(--border); border-radius: 10px; font-size: .86rem; color: var(--text-muted); }
.ext-hint[hidden] { display: none; }
.ext-hint a { color: var(--link); font-weight: 600; }
.ext-hint-x { margin-left: auto; width: 1.9rem; height: 1.9rem; border: 0; border-radius: 50%; background: none; color: var(--text-muted); font-size: 1.15rem; line-height: 1; cursor: pointer; }
.ext-hint-x:hover { background: var(--surface-2); color: var(--text); }
@media print { .ext-hint { display: none !important; } }
.lesson-kicker { margin: 0 0 .3rem; font-size: .78rem; font-weight: 600; letter-spacing: .06em; color: var(--text-muted); }
.h1-topic { display: block; }
.h1-pats { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .7rem; font-size: .9rem; font-weight: 500; line-height: 1.4; }
.h1-sub { display: block; margin-top: .45rem; font-size: .9rem; font-weight: 400; color: var(--text-muted); }
.h1-pat { display: inline-block; padding: .2rem .65rem; border: 1px solid var(--border); border-radius: var(--radius-pill); background: var(--card-bg); color: var(--text-strong); }
/* Grammar point headings (presentPointHeadings): number in red pen, the
   pattern at heading size, its gloss smaller and muted. */
.gp-num { color: var(--accent); font-variant-numeric: tabular-nums; }
.gp-pat { font-weight: 700; }
.gp-gloss { font-size: .66em; font-weight: 400; color: var(--text-muted); margin-left: .25em; letter-spacing: 0; }
@media (max-width: 768px) {
  .gp-gloss { display: block; margin: .15rem 0 0; line-height: 1.5; }
}
/* Vocabulary folded under one quiet row (presentVocab) */
details.vocab-fold { background: none; border-radius: 0; padding: 0; margin: 1.4rem 0 1rem; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
details.vocab-fold > summary { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 .3rem; padding: .55rem .15rem; list-style: none; font-weight: 400; color: var(--text-muted); }
details.vocab-fold > summary::-webkit-details-marker { display: none; }
details.vocab-fold > summary::before { content: "›"; display: inline-block; width: .9em; color: var(--text-muted); transition: transform var(--transition); }
details.vocab-fold[open] > summary::before { transform: rotate(90deg); }
details.vocab-fold > summary h2 { display: inline; margin: 0; font-size: .95rem; font-weight: 600; color: var(--text-strong); }
details.vocab-fold > summary:hover h2 { color: var(--link); }
.vocab-count { font-size: .85rem; }
details.vocab-fold > .table-scroll { margin-top: 0; }
/* A short taught pattern in an example never splits across lines */
li[data-ex] strong.nobr { white-space: nowrap; }

/* Details */
details {
  background: var(--surface-2); border-radius: var(--radius);
  padding: .5rem 1rem; margin: .8rem 0;
}
summary {
  cursor: pointer; font-weight: 600; color: var(--text-strong);
  padding: .2rem 0;
}

summary::marker { color: var(--ui); }
summary:hover { color: var(--link); }

/* Page footer */
.site-footer {
  margin-top: 3rem; padding-top: 1.2rem;
  border-top: 1px solid var(--border);
  text-align: center; font-size: .8rem; color: var(--text-muted);
}
.site-footer nav { display: flex; flex-wrap: wrap; justify-content: center; gap: .3rem 1.2rem; }
.site-footer .sf-legal { margin-top: .45rem; font-size: .72rem; gap: .25rem 1rem; opacity: .85; }
.site-footer a { color: inherit; text-decoration: none; white-space: nowrap; }
.site-footer a:hover { color: var(--link); }
.site-footer p { margin: .5rem 0 0; }

/* Narrow screens: no right margin on content */
@media (max-width: 900px) {
  #content { margin-right: 0; }
}

/* Mobile: sidebar expands as overlay; content stays full width. */
#sb-backdrop, #m-bar { display: none; }
@media (max-width: 768px) {
  /* The phone bar (2026-12-19): 52px; ☰ (the sidebar's own button, laid over its left end), logo, level,
     then search / furigana on practice pages / account at the right. Every target is 44px. */
  :root { --mbar-h: 52px; }
  #m-bar {
    display: flex; align-items: center; gap: 0;
    position: fixed; top: 0; left: 0; right: 0; height: calc(var(--mbar-h) + var(--sat)); z-index: 90; box-sizing: border-box;
    padding: var(--sat) calc(4px + var(--sar)) 0 calc(50px + var(--sal)); background: var(--bg); border-bottom: 1px solid var(--border);
    transition: transform var(--transition-slow);
  }
  #m-logo { display: flex; align-items: center; flex: none; min-height: 44px; padding: 0 .35rem 0 .15rem; color: var(--text-strong); font-size: 1.02rem; font-weight: 700; letter-spacing: -.01em; text-decoration: none; }
  #m-logo .seal-mark { flex: none; margin-right: .4rem; }
  #m-lv { position: relative; flex: none; margin-left: .2rem; }
  #m-lvb { position: relative; display: flex; align-items: center; gap: .3rem; height: 34px; padding: 0 .5rem 0 .65rem; border: 1px solid var(--border); border-radius: var(--radius); background: none; color: var(--text-strong); font: inherit; font-size: .9rem; line-height: 1; cursor: pointer; }
  #m-lvb::before { content: ""; position: absolute; inset: -5px -2px; }
  #m-lvb .nav-caret { font-size: .72rem; color: var(--text-muted); transition: transform var(--transition-fast, .15s); }
  #m-lvb[aria-expanded="true"] { border-color: var(--ui); }
  #m-lvb[aria-expanded="true"] .nav-caret { transform: rotate(180deg); }
  #m-lvs { position: absolute; top: calc(100% + .55rem); left: 0; min-width: 11.5rem; padding: .35rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); box-shadow: var(--shadow-md); }
  #m-lvs[hidden] { display: none; }
  #m-lvs button { display: block; width: 100%; min-height: 44px; padding: 0 .7rem; border: 0; border-radius: var(--radius); background: none; color: var(--text); font: inherit; font-size: .92rem; text-align: left; white-space: nowrap; cursor: pointer; }
  #m-lvs button b { display: inline-block; min-width: 1.9rem; }
  #m-lvs [aria-pressed="true"] { color: var(--ui); background: var(--ui-soft); }
  .m-sp { flex: 1; min-width: 0; }
  .m-btn { display: flex; align-items: center; justify-content: center; flex: none; width: 44px; height: 44px; padding: 0; border: 0; border-radius: var(--radius-sm); background: none; color: var(--text-muted); cursor: pointer; }
  .m-btn[hidden] { display: none; }
  .m-btn svg { width: 21px; height: 21px; }
  .m-btn:active { background: var(--chip-bg); }
  /* ☰ sits in the bar's left end: flat, and slides away with it. */
  #sidebar.collapsed #menu-toggle { background: transparent; box-shadow: none; }
  #sidebar #menu-toggle { width: 44px; height: 44px; }
  .nav-tools { padding: var(--sat) 4px 0 calc(4px + var(--sal)); transition: width var(--transition-slow), transform var(--transition-slow); }
  #sidebar.collapsed .nav-tools { width: calc(52px + var(--sal)); }
  .nav-tool-extra { display: none !important; }
  /* the open drawer's top row: ☰, the logo, and 问 AI at its right end on pages that have the panel */
  body.has-ai #sidebar:not(.collapsed) .nav-tool-ai { display: flex !important; width: 44px; height: 44px; max-width: none; margin-left: auto; }
  #sidebar .nav-header .logo-tld { display: none; }
  html.mbar-hidden #m-bar, html.mbar-hidden #sidebar.collapsed .nav-tools { transform: translateY(-100%); }
  html .q-mockbar { transition: top var(--transition-slow); }
  html:not(.mbar-hidden) .q-mockbar { top: calc(var(--mbar-h) + var(--sat)); }
  html.mbar-hidden .q-mockbar { top: var(--sat); }
  #sidebar:not(.collapsed) {
    box-shadow: 2px 0 16px rgba(0,0,0,.25);
  }
  body:not(.sidebar-collapsed) #sb-backdrop { display: block; position: fixed; inset: 0; z-index: 99; background: rgba(0,0,0,.35); }
  html.sb-lock, html.sb-lock body { overflow: hidden; }
  #content { margin-left: 0 !important; margin-right: 0; padding: calc(var(--mbar-h) + .5rem + var(--sat)) max(1rem, var(--sar)) calc(4rem + var(--sab)) max(1rem, var(--sal)); }
}
/* a narrow phone: the logo is its seal alone — below 380px on practice pages, which have a third button */
@media (max-width: 379px) { body:has(#quiz-app) #m-logo .m-logo-t { display: none; } body:has(#quiz-app) #m-logo .seal-mark { margin-right: 0; } }
@media (max-width: 349px) { #m-logo .m-logo-t { display: none; } #m-logo .seal-mark { margin-right: 0; }
}

/* Home page landing layout (no lesson articles inlined).
   Hide the right-hand TOC panel (no lessons to navigate within) and
   center the directory horizontally: across the viewport with the sidebar
   closed, in the space to its right with it open (it is position: fixed). */
#content.home,
body.sidebar-collapsed #content.home {
  max-width: 1100px;
  margin-left: auto;
  margin-right: auto;
}
@media (min-width: 769px) {
  body:not(.sidebar-collapsed) #content.home {
    margin-left: calc(var(--sidebar-w) + max(0px, (100vw - var(--sidebar-w) - 1100px) / 2));
  }
}
/* The returning reader's home (site/home-dash.js) */
.home-lv, .home-lv .hl { display: none; }
html.has-dash[data-hlv] .home-lv { display: block; margin: 0 0 2rem; }
html.has-dash[data-hlv] :is(.home-practice, .home-levels, .home-howto) { display: none; }
html[data-hlv="N5"] .hl[data-lv="N5"], html[data-hlv="N4"] .hl[data-lv="N4"], html[data-hlv="N3"] .hl[data-lv="N3"], html[data-hlv="N2"] .hl[data-lv="N2"], html[data-hlv="N1"] .hl[data-lv="N1"] { display: grid; }
.home-lv h2 { font-size: 1.05rem; margin: 0 0 .5rem; padding: 0; border: 0; color: var(--text-strong); }
/* 自主学习: four light entries, two columns on phones (B11) */
html[data-hlv] .hl { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0 1.2rem; }
.hd-cont { padding-top: .2rem; }
.hl-c { display: flex; align-items: center; gap: .65rem; min-height: 3.4rem; color: inherit; text-decoration: none; }
.hl-c svg { flex: none; width: 1.25rem; height: 1.25rem; color: var(--ui); }
.hl-c:is(:hover, :focus-visible) b { color: var(--ui); text-decoration: underline; }
.hl-c b { display: block; font-size: .95rem; font-weight: 600; line-height: 1.4; color: var(--text-strong); }
.hl-c small { display: block; font-size: .8rem; line-height: 1.4; color: var(--text-muted); font-variant-numeric: tabular-nums; }
@media (max-width: 700px) { html[data-hlv] .hl { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem .8rem; } .hl-c { min-height: 3.1rem; } }
.hd-rest.off { display: none; }
.hd-restb { padding: 0; border: 0; background: none; cursor: pointer; font: inherit; font-size: .9rem; min-height: 2.4rem; }
.home-sub { margin: 0 0 .5rem; font-size: 1.05rem; line-height: 1.75; color: var(--text); }
html.has-dash .home-hero { display: none; }
@media (max-width: 340px) { #home-dash h1 { margin-bottom: .5rem !important; } #home-dash .hd-grid { gap: 1rem; } #home-dash .hd-card { padding: .85rem .9rem; } }
@media (max-width: 380px) { .hd-j2 { display: none; } html[lang="en"] #home-dash .hd-when { gap: 0 .6rem; } html[lang="en"] #home-dash h1 { font-size: 1.15rem; } html[lang="en"] #home-dash .hd-today [data-plan] { gap: .25rem; font-size: .78rem !important; } #home-dash .hd-lv { margin-left: .1rem; } #home-dash .hd-goal-t h2 { white-space: nowrap; } #home-dash .hd-cd b { margin: 0 .15rem; font-size: 1.9rem; } #home-dash .hd-cd { font-size: .8rem; } #home-dash .hd-goal-t { gap: 0 .6rem; } #home-dash .hd-ex strong { font-size: 1.35rem; } #home-dash .hd-ex { gap: 0 .45rem; font-size: .92rem; } #home-dash .hd-ex span { white-space: nowrap; } #home-dash .hd-when { gap: 0 .8rem; font-size: .8rem; } #home-dash .hd-cast { font-size: .82rem; } #home-dash .hd-today h2 { white-space: nowrap; } #home-dash .hd-today [data-plan] { font-size: .84rem; } #home-dash h1 { font-size: 1.25rem; } }
/* fingers, at any width (a phone on its side, a tablet): 44px */
@media (pointer: coarse) { :is(.hl-c, .hd-more, .hd-navc, button.hd-share, .hd-btn, .hd-again, .hd-pick button, .hd-when a, .hd-when button, .hd-adj, .hd-first a, .hd-first button) { min-height: 44px !important; } .hd-first a { display: inline-flex; align-items: center; } }
#home-dash h1:focus { outline: 0; }
.hd-first { margin: 0 0 .7rem; font-size: .95rem; color: var(--text-muted); }
.hd-first button { padding: .2rem 0; border: 0; background: none; color: var(--ui); font: inherit; cursor: pointer; }
.hd-first :is(a, button) { min-height: 2rem; white-space: nowrap; }
#home-dash { padding: 2rem 0 .6rem; }
html:not(.has-dash) #home-dash { padding-bottom: 0; max-width: 36rem; }
#home-dash h1 { font-size: 1.75rem; line-height: 1.35; margin: 0 0 1.1rem; border: 0; padding: 0; color: var(--text-strong); }
.hd-grid { display: flex; flex-direction: column; gap: 1.5rem; margin-bottom: 1.6rem; }
.hd-card { padding: 1.1rem 1.25rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); }
.hd-card h2, .hd-today > h2 { font-size: 1.05rem; margin: 0 0 .7rem; padding: 0; border: 0; color: var(--text-strong); }
/* 学习进度, 每日一签: under a rule, no frame — the cards are the exam and the day's tasks only (B8) */
:is(#home-dash .hd-prog, #home-dash2 .hd-card) { padding: 1.4rem 0 0; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: none; }
#home-dash2 .hd-grid { gap: 1.8rem; margin-bottom: 2.4rem; }
/* 每日一签: closed, a line and the button; drawn, the slip — a paper strip with the phrase in Mincho */
.hd-slip-h { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin-bottom: .7rem; }
.hd-slip-h h2 { margin: 0; }
.hd-slip-h small { font-size: .8rem; color: var(--text-muted); }
.hd-slip-0 { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .7rem 1.5rem; }
.hd-slip-0 .hd-sub { flex: 1 1 16rem; margin: 0; }
.hd-slip-b { padding: 1.1rem 1.25rem 1rem; border-radius: var(--radius); background: var(--panel-bg); border-top: 3px double var(--border); border-bottom: 3px double var(--border); text-align: center; }
.hd-slip-ja { display: flex; align-items: center; justify-content: center; gap: .2rem; margin: 0; font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", serif; font-size: 1.55rem; font-weight: 600; line-height: 1.5; color: var(--text-strong); }
.hd-slip-ja .wa-btn { flex: none; }
.hd-slip-r { margin: .15rem 0 0; font-size: .86rem; letter-spacing: .04em; color: var(--text-muted); }
.hd-slip-m { margin: .8rem 0 0; font-size: 1rem; font-weight: 600; line-height: 1.6; color: var(--text); }
.hd-slip-n { margin: .3rem auto 0; max-width: 34rem; font-size: .88rem; line-height: 1.65; color: var(--text-muted); }
.hd-slip-f { margin: .7rem 0 0; font-size: .8rem; text-align: center; color: var(--text-muted); }
.hd-slip.new .hd-slip-b { animation: hd-slip-in .5s ease-out; transform-origin: top center; }
@keyframes hd-slip-in { from { opacity: 0; transform: scaleY(.2) translateY(-.4rem); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .hd-slip.new .hd-slip-b { animation: none; } }
@media (max-width: 600px) { .hd-slip-ja { font-size: 1.3rem; } .hd-slip-b { padding: 1rem .8rem .9rem; } .hd-slip-0 .hd-btn { flex: 1 1 100%; } }
/* 目标考试: name and date left, the countdown right, the bank's progress and the two actions on one line below */
.hd-goal { border-color: transparent; background: var(--panel-bg); }
.hd-goal:has(> .hd-pick) { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .8rem 2rem; }
.hd-goal-t { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 2rem; }
.hd-card.hd-goal h2 { margin: 0; font-size: .85rem; font-weight: 600; color: var(--text-muted); }
.hd-goal .hd-ex { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .7rem; margin: .1rem 0 0; font-size: 1.1rem; line-height: 1.4; color: var(--text-strong); }
.hd-ex strong { font-size: 1.7rem; font-weight: 700; line-height: 1.3; }
.hd-ex span { font-weight: 600; }
.hd-when { display: flex; flex-wrap: wrap; align-items: center; gap: 0 1.1rem; margin: 0; font-size: .88rem; color: var(--text-muted); }
.hd-when a, .hd-when button, .hd-adj { display: inline-flex; align-items: center; min-height: 2rem; padding: 0; border: 0; background: none; color: var(--link); font: inherit; text-decoration: none; white-space: nowrap; cursor: pointer; }
.hd-when a:hover, .hd-when button:hover, .hd-adj:hover { text-decoration: underline; }
.hd-cd { grid-column: 2; grid-row: 1 / span 2; margin: 0; font-size: .95rem; color: var(--text-muted); white-space: nowrap; }
.hd-cd b { margin: 0 .25rem; font-size: 2.9rem; line-height: 1; font-weight: 700; letter-spacing: -.01em; color: var(--text-strong); font-variant-numeric: tabular-nums; }
/* the exam's level: words and grammar begun (light) and, of them, known (full) */
.hd-prep { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: .4rem 2.4rem; margin-top: .9rem; }
.hd-prep > div { display: grid; grid-template-columns: auto 1fr; align-items: baseline; gap: .35rem .9rem; }
.hd-prep h3 { margin: 0; padding: 0; border: 0; font-size: .9rem; font-weight: 600; line-height: 1.6; color: var(--text); white-space: nowrap; }
.hd-prep p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .35rem; margin: 0; font-size: .9rem; line-height: 1.6; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.hd-prep p b { font-size: 1.05rem; color: var(--text-strong); }
.hd-prep p small { margin-left: auto; font-size: .82rem; }
.hd-prep .hd-bar { grid-column: 1 / -1; }
.hd-bar { display: block; height: 6px; border-radius: 3px; background: var(--border); overflow: hidden; }
.hd-bar i { display: block; height: 100%; min-width: 3px; background: var(--ui); }
.hd-prep .hd-bar i { background: color-mix(in srgb, var(--ui) 45%, transparent); }
.hd-prep .hd-bar u { display: block; height: 100%; background: var(--ui); }
.hd-cast { display: grid; min-height: calc(2.9rem + 1px); grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 0 1rem; margin-top: .8rem; padding-top: .5rem; border-top: 1px solid var(--border); font-size: .92rem; line-height: 1.6; }
.hd-cast p { margin: 0; color: var(--text-strong); }
.hd-cast p b { font-variant-numeric: tabular-nums; }
.hd-cast small { grid-column: 2; font-size: .86rem; color: var(--text-muted); }
.hd-cast .hd-adj { grid-column: 3; }
@media (max-width: 1100px) { .hd-cast { grid-template-columns: minmax(0, 1fr) auto; } .hd-cast small { grid-column: 1; grid-row: 2; } .hd-cast .hd-adj { grid-column: 2; } }
.hd-adj { min-height: 2.4rem; }
.hd-bank { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .7rem; font-size: .88rem; color: var(--text-muted); }
.hd-bank small { font-size: .8rem; }
.hd-prog-0 { margin: 0 0 .5rem; }
.hd-prog-h h2 small { margin-left: .3rem; font-size: .8rem; font-weight: 400; color: var(--text-muted); }
button.hd-share { border: 0; background: none; font: inherit; font-size: .9rem; font-weight: 600; min-height: 2.2rem; padding: 0; cursor: pointer; }
.hd-bank b { color: var(--text-strong); }
.hd-pick { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.hd-pick button { padding: .42rem .85rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); color: var(--text); font: inherit; font-size: .92rem; cursor: pointer; }
.hd-pick button:hover { border-color: var(--ui); }
.hd-pick button[aria-pressed="true"] { border-color: var(--ui); background: var(--ui); color: var(--ui-on); }
.hd-pick hr { flex: 0 0 100%; height: 0; margin: 0; border: 0; }
.hd-pick .hd-x { border-color: transparent; background: none; color: var(--text-muted); }
/* 今日学习: one card, a row a task — icon and name, what there is, the button; the kinds of the review open under
   its row. Then small entries. */
.hd-today { scroll-margin-top: 1rem; }
#home-dash ul.hd-tasks { list-style: none; margin: 0; padding: 0; }
.hd-task { display: grid; grid-template-columns: 10.5rem minmax(0, 1fr) auto; align-items: center; gap: 0 1.4rem; margin: 0; padding: .8rem 0; }
html[lang="en"] .hd-task { grid-template-columns: 13.2rem minmax(0, 1fr) auto; }
.hd-task h3 { white-space: nowrap; }
/* the whole day done: one quiet line over the rows */
.hd-all { margin: 0 0 .5rem; padding: .5rem .8rem; border-radius: var(--radius); background: var(--ui-soft); font-size: .92rem; color: var(--text-strong); }
.hd-task + .hd-task { border-top: 1px solid var(--border); }
.hd-task:first-child { padding-top: .1rem; }
.hd-task:last-child { padding-bottom: 0; }
.hd-task h3 { display: flex; align-items: center; gap: .65rem; margin: 0; padding: 0; border: 0; font-size: 1rem; line-height: 1.5; color: var(--text-strong); }
.hd-th { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: .7rem; }
.hd-th h2 { margin: 0; }
.hd-plan { display: inline-flex; align-items: center; gap: .35rem; min-height: 2.5rem; margin: -.5rem 0; padding: 0; border: 0; background: none; color: var(--text-muted); font: inherit; font-size: .9rem; white-space: nowrap; cursor: pointer; }
.hd-plan:hover { color: var(--ui); }
.hd-plan svg { width: 1.05rem; height: 1.05rem; }
.hd-lv { margin-left: .35rem; padding: .05rem .5rem; border-radius: 999px; background: var(--ui-soft); color: var(--ui); font-size: .75rem; font-weight: 600; vertical-align: .12em; }
/* Due outside the level studied: folded under the list. */
.hd-oth { margin-top: .8rem; padding-top: .35rem; border-top: 1px solid var(--border); font-size: .9rem; color: var(--text-muted); }
.hd-oth button { display: inline-flex; align-items: center; gap: .3rem; min-height: 2.5rem; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.hd-oth button:hover { color: var(--link); }
.hd-oth b { font-weight: 600; font-variant-numeric: tabular-nums; }
.hd-oth svg { flex: none; width: 1rem; height: 1rem; transition: transform .15s; }
.hd-oth [aria-expanded="true"] svg { transform: rotate(180deg); }
#home-dash .hd-oth ul { list-style: none; margin: 0; padding: 0; }
#home-dash .hd-oth ul[hidden] { display: none; }
.hd-oth li { display: grid; grid-template-columns: minmax(5.2rem, auto) minmax(0, 1fr) auto; align-items: center; gap: 0 1rem; margin: 0; }
.hd-oth li + li { border-top: 1px solid var(--border); }
.hd-oth strong { font-weight: 600; color: var(--text-strong); }
.hd-oth li a { display: inline-flex; align-items: center; min-height: 2.5rem; color: var(--link); text-decoration: none; white-space: nowrap; }
.hd-oth li a:hover { text-decoration: underline; }
.hd-info { min-width: 0; font-size: .95rem; line-height: 1.6; color: var(--text-muted); overflow-wrap: anywhere; }
.hd-info b { color: var(--text-strong); font-variant-numeric: tabular-nums; }
.hd-info .hd-n, .hd-oth .hd-n { white-space: nowrap; }
.hd-info small { display: block; font-size: .82rem; line-height: 1.5; color: var(--text-muted); }
.hd-act { display: flex; align-items: center; gap: 1.1rem; justify-self: end; }
.hd-act .hd-btn { white-space: nowrap; }
.hd-okay { display: inline-flex; align-items: center; gap: .3rem; font-size: .92rem; font-weight: 600; color: var(--text-strong); white-space: nowrap; }
.hd-ck-i { width: 1.1rem; height: 1.1rem; color: var(--ui); }
.hd-again { display: inline-flex; align-items: center; min-height: 2.5rem; font-size: .92rem; color: var(--link); text-decoration: none; white-space: nowrap; }
.hd-again:hover { text-decoration: underline; }
.hd-sk { display: block; width: 11rem; max-width: 100%; height: 1.1rem; border-radius: 6px; background: var(--chip-bg); }
.hd-sk-b { width: 7.4rem; height: 2.5rem; border-radius: var(--radius); }
.hd-sub { margin: 0 0 .9rem; font-size: .88rem; line-height: 1.6; color: var(--text-muted); }
/* Buttons: solid = the one thing to do next, outlined = the others, plain links = the rest */
.hd-btn { display: inline-flex; align-items: center; justify-content: center; gap: .3rem; min-height: 2.5rem; padding: 0 1.1rem; border: 1px solid var(--border); border-radius: var(--radius); background: none; color: var(--ui); font: inherit; font-size: .92rem; font-weight: 600; text-decoration: none; cursor: pointer; }
.hd-btn:hover { border-color: var(--ui); }
.hd-btn.on { background: var(--ui); border-color: var(--ui); color: var(--ui-on); }
.hd-cont h2 { font-size: 1.05rem; margin: 0 0 .3rem; padding: 0; border: 0; color: var(--text-strong); }
.hd-navc { display: flex; align-items: center; gap: .65rem; min-height: 3.6rem; padding: .55rem 0; color: var(--text); text-decoration: none; }
.hd-navc + .hd-navc { border-top: 1px solid var(--border); }
.hd-navc:hover b, .hd-navc:hover > i { color: var(--ui); text-decoration: underline; }
.hd-ic { flex: none; width: 1.25rem; height: 1.25rem; color: var(--ui); }
.hd-navc > span { flex: 1; min-width: 0; }
.hd-navc b { display: block; font-size: .98rem; line-height: 1.5; color: var(--text-strong); }
.hd-navc small { display: block; overflow: hidden; font-size: .82rem; color: var(--text-muted); text-overflow: ellipsis; white-space: nowrap; }
.hd-navc > i { flex: none; font-size: .92rem; font-style: normal; font-weight: 600; color: var(--ui); }
/* 学习进度: figures left, the week's bars right, the question bank and the share button below */
.hd-prog-h { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin-bottom: .8rem; }
.hd-prog-h h2 { margin: 0; }
.hd-more { display: inline-flex; align-items: center; gap: .3rem; font-size: .9rem; font-weight: 600; color: var(--ui); text-decoration: none; white-space: nowrap; }
.hd-more:hover { text-decoration: underline; }
.hd-prog-b { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 14rem); gap: 1rem 2rem; align-items: end; }
.hd-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(6.4rem, auto)); justify-content: start; gap: .8rem 2.2rem; margin: 0; }
.hd-stats dt { font-size: .82rem; color: var(--text-muted); }
.hd-stats dd { white-space: nowrap; margin: .1rem 0 0; font-size: 1rem; font-weight: 600; line-height: 1.6; color: var(--text-strong); }
.hd-stats dd b { font-size: 1.5rem; font-variant-numeric: tabular-nums; }
.hd-stats small { display: block; font-size: .8rem; color: var(--text-muted); }
.hd-ck { color: var(--text-muted); font-weight: 400; }
.hd-ck.on { color: var(--text-strong); font-weight: 600; }
.hd-week { display: grid; grid-template-columns: repeat(7, 1fr); gap: .4rem; margin: 0 0 .3rem; }
.hd-week > span { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 3.8rem; }
.hd-week small { font-size: .7rem; line-height: 1.5; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.hd-week i { flex: none; width: 100%; border-radius: 3px 3px 0 0; background: var(--ui); opacity: .6; }
.hd-week .now i { opacity: 1; }
.hd-week .now em, .hd-week .now small { color: var(--text-strong); font-weight: 700; }
.hd-week em { width: 100%; padding-top: .2rem; border-top: 1px solid var(--border); text-align: center; font-style: normal; font-size: .72rem; line-height: 1.3; color: var(--text-muted); }
.hd-cap { margin: 0; font-size: .78rem; color: var(--text-muted); }
.hd-prog-f { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .8rem 1.5rem; margin-top: .9rem; padding-top: .8rem; border-top: 1px solid var(--border); }
/* A reader who has only opened lessons: one card above the introduction */
.hd-go ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .6rem; }
.hd-go li { margin: 0; }
.hd-go a { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .8rem 1rem; border: 1px solid var(--border); border-radius: var(--radius); color: var(--text); text-decoration: none; }
.hd-go a b { display: block; font-size: 1.02rem; line-height: 1.5; color: var(--text-strong); }
.hd-go a small { display: block; margin-top: .15rem; font-size: .85rem; color: var(--text-muted); }
.hd-go a i { flex: none; font-style: normal; color: var(--ui); }
.hd-go a.hd-first { background: var(--ui-soft); border-color: transparent; padding: 1.1rem 1rem; }
.hd-go a.hd-first:hover { border-color: var(--ui); }
.hd-go a.hd-first i { padding: .5rem 1rem; border-radius: var(--radius); background: var(--ui); color: var(--ui-on); font-weight: 600; font-size: .92rem; white-space: nowrap; }
@media (max-width: 1100px) { .hd-prog-b { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .hd-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
/* Phones: a task's name over what there is of it, its button at the side; the question about the exam, while unanswered, goes last. Things to tap: 44px. */
@media (max-width: 768px) { #home-dash { padding-top: .8rem; } #home-dash h1 { font-size: 1.4rem; margin-bottom: .8rem; } .hd-grid { gap: 1.25rem; } .hd-card { padding: 1rem; } .hd-go a, .hd-go a.hd-first { gap: .6rem; padding: .8rem; } .hd-go a b { font-size: .98rem; } .hd-go a.hd-first i { padding: .45rem .75rem; } }
@media (max-width: 600px) {
  .hd-btn, .hd-pick button, .hd-again, button.hd-share { min-height: 44px; }
  .hd-ask .hd-pick:has(> :nth-child(5)):not(:has(> hr)) { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); flex: 1 1 100%; width: 100%; min-width: 0; }
  .hd-ask .hd-pick button { min-width: 0; padding-inline: 0; }
  .hd-task, html[lang="en"] .hd-task { grid-template-columns: minmax(0, 1fr) auto; gap: .1rem .8rem; }
  .hd-act { grid-column: 2; grid-row: 1; }
  .hd-info { grid-column: 1 / -1; }
  .hd-act .hd-btn { padding: 0 .9rem; }
  .hd-task h3 { white-space: normal; line-height: 1.3; }
  .hd-task h3 span { min-width: 0; }
  .hd-oth button, .hd-oth li a { min-height: 44px; }
  .hd-oth li { grid-template-columns: minmax(0, 1fr) auto; padding: .35rem 0; }
  .hd-oth li span { grid-column: 1; }
  .hd-oth li a { grid-column: 2; grid-row: 1 / span 2; }
  html[lang="en"] .hd-task { column-gap: .5rem; }
  html[lang="en"] .hd-task h3 { gap: .5rem; font-size: .92rem; }
  html[lang="en"] .hd-ar { display: none; }
  html[lang="en"] .hd-act .hd-btn { padding: 0 .75rem; }
  .hd-task:has(.hd-again) .hd-act { display: contents; }   /* done: the tick beside the name, the link under it */
  .hd-task:has(.hd-again) .hd-info { grid-column: 1; }
  .hd-task .hd-okay { grid-column: 2; grid-row: 1; justify-self: end; }
  .hd-task .hd-again { grid-column: 2; grid-row: 2; justify-self: end; }
  @media (max-width: 350px) { .hd-task h3 { gap: .45rem; font-size: .92rem; } .hd-act .hd-btn { padding: 0 .65rem; } }
  .hd-goal-t > div { min-width: 0; }
  .hd-goal .hd-ex { gap: 0 .45rem; margin: 0; font-size: .88rem; }
  .hd-ex strong { font-size: 1.35rem; }
  .hd-j { display: none; }
  .hd-when { gap: 0 .9rem; font-size: .84rem; }
  .hd-when a, .hd-when button { min-height: 44px; }
  .hd-goal-t { gap: 0 .8rem; }
  .hd-cd { grid-row: 1; font-size: .74rem; }
  .hd-when { grid-column: 1 / -1; }
  .hd-prep { grid-template-columns: minmax(0, 1fr); gap: .5rem; margin-top: 0; }
  .hd-prep > div { gap: .1rem .6rem; }
  .hd-prep h3, .hd-prep p { font-size: .86rem; line-height: 1.5; }
  html[lang="en"] .hd-prep :is(h3, p) { font-size: .78rem; }
  html[lang="en"] .hd-prep small { font-size: .7rem; }
  .hd-cast { min-height: 0; grid-template-columns: minmax(0, 1fr) auto; gap: 0 .5rem; margin-top: .6rem; padding-top: .1rem; font-size: .83rem; line-height: 1.45; }
  .hd-cast small { grid-column: 1 / -1; grid-row: 2; font-size: .82rem; line-height: 1.5; }
  .hd-cast .hd-adj { grid-column: 2; min-height: 44px; }
  .hd-navc small { white-space: normal; }
  .hd-cd b { margin: 0 .05rem; font-size: 1.9rem; }
  .hd-more { display: inline-flex; align-items: center; min-height: 44px; }
  .hd-prog-h { align-items: center; margin-bottom: .3rem; }
}
.home-hero {
  display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr); grid-template-areas: "copy note" "actions note"; grid-template-rows: auto 1fr; gap: 0 2.6rem; align-items: start;
  padding: 2.2rem 0 2.4rem; border-bottom: 1px solid var(--border); margin-bottom: 2.2rem;
}
.home-hero h1 { font-size: 1.75rem; line-height: 1.35; margin: 0 0 .9rem; border: none; padding: 0; color: var(--text-strong); }
.home-intro { font-size: .98rem; color: var(--text-muted); margin: 0 0 1.4rem; line-height: 1.75; }
.home-intro strong { color: var(--text-strong); font-weight: 600; }
.hero-copy { grid-area: copy; }
.hero-note, .home-try { grid-area: note; }
.hero-note[hidden], .home-try[hidden] { display: none; }
article .home-try { margin: 1.6rem 0; }
.home-try { --try-ok: #1a7f4b; --try-ok-bg: rgba(26,127,75,.10); --try-bad: #c0263e; --try-bad-bg: rgba(192,38,62,.08); padding: 1rem 1.2rem 1.1rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); }
html.theme-dark .home-try { --try-ok: #4cc98a; --try-ok-bg: rgba(76,201,138,.14); --try-bad: #ff6b81; --try-bad-bg: rgba(255,107,129,.12); }
@media (prefers-color-scheme: dark) { :root:not(.theme-light) .home-try { --try-ok: #4cc98a; --try-ok-bg: rgba(76,201,138,.14); --try-bad: #ff6b81; --try-bad-bg: rgba(255,107,129,.12); } }
.try-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .3rem .8rem; margin-bottom: .7rem; }
.try-lead { font-size: .85rem; color: var(--text-muted); white-space: nowrap; }
.try-fill { color: var(--accent); font-weight: 700; }
.try-lvs { display: flex; gap: .25rem; }
.try-lv { min-width: 2.3rem; min-height: 2rem; padding: 0 .4rem; border: 1px solid transparent; border-radius: var(--radius); background: none; color: var(--text-muted); font: inherit; font-size: .82rem; font-weight: 600; cursor: pointer; }
.try-lv:hover { color: var(--ui); }
.try-lv[aria-pressed="true"] { border-color: var(--ui); color: var(--ui); }
.try-stem { margin: 0 0 .2rem; font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", "Noto Serif CJK JP", "Source Han Serif JP", serif; font-size: 1.3rem; line-height: 2.5rem; color: var(--text-strong); }
.try-stem rt { font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif; font-size: .45em; }
.try-blank { color: var(--accent); white-space: nowrap; }
.try-tr { margin: 0 0 .5rem; font-size: .92rem; color: var(--text-muted); }
.try-opts { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; margin-top: .6rem; }
.try-opts-1 { grid-template-columns: 1fr; }
.try-opt { display: flex; align-items: center; gap: .6rem; min-height: 46px; padding: .4rem .7rem; border: 1.5px solid var(--border); border-radius: var(--radius); background: var(--bg); color: var(--text); font: inherit; font-size: 1.02rem; text-align: left; cursor: pointer; }
.try-opt:hover:not(:disabled) { border-color: var(--ui); }
.try-opt:disabled { cursor: default; }
.try-num { flex: none; width: 1.5rem; height: 1.5rem; border: 1px solid var(--border); border-radius: 50%; font-size: .78rem; line-height: 1.45rem; text-align: center; color: var(--text-muted); }
.try-opt.try-ok { border-color: var(--try-ok); background: var(--try-ok-bg); }
.try-opt.try-ok .try-num { background: var(--try-ok); border-color: var(--try-ok); color: var(--card-bg); }
.try-opt.try-bad { border-color: var(--try-bad); background: var(--try-bad-bg); }
.try-opt.try-bad .try-num { background: var(--try-bad); border-color: var(--try-bad); color: var(--card-bg); }
.try-opt.try-off { opacity: .6; }
.try-res { margin-top: .9rem; font-size: .92rem; line-height: 1.7; }
.try-verdict { margin: 0 0 .4rem; font-weight: 700; }
.try-verdict.ok { color: var(--try-ok); }
.try-verdict.bad { color: var(--try-bad); }
.try-mine { margin: 0 0 .6rem; padding: .5rem .7rem; border-left: 3px solid var(--try-bad); background: var(--try-bad-bg); border-radius: 0 var(--radius) var(--radius) 0; }
.try-mine b { margin-right: .6em; font-weight: 600; }
.try-why { display: grid; grid-template-columns: max-content 1fr; gap: .35rem .8rem; margin: 0 0 .9rem; }
.try-k { color: var(--text-muted); font-size: .85em; padding-top: .12em; white-space: nowrap; }
.try-all { grid-column: 1 / -1; }
.try-next { display: flex; align-items: center; flex-wrap: wrap; gap: .6rem 1rem; margin: 0; }
.try-next .btn-primary { display: inline-block; padding: .55rem 1.1rem; border-radius: var(--radius); background: var(--ui); color: var(--ui-on); font-weight: 600; text-decoration: none; }
.try-next .btn-primary:hover { opacity: .9; }
.try-lesson { color: var(--link); text-underline-offset: 3px; }
.home-actions { grid-area: actions; display: flex; align-items: center; gap: .7rem; flex-wrap: wrap; }
.home-actions a { display: inline-block; padding: .55rem 1.25rem; border-radius: var(--radius); font-size: .95rem; font-weight: 600; text-decoration: none; border: 1px solid transparent; }
.home-actions .btn-primary { background: var(--ui); border-color: var(--ui); color: var(--ui-on); }
.home-actions .btn-primary:hover { opacity: .9; }
.home-actions .btn-secondary { border-color: var(--border); color: var(--text-strong); }
.home-actions .btn-secondary:hover { border-color: var(--ui); }
.home-actions .btn-quiet { padding-left: .4rem; padding-right: .4rem; color: var(--link); font-weight: 500; text-decoration: underline; text-underline-offset: 3px; }
.has-pick.home-hero { grid-template-columns: minmax(0, 1fr); grid-template-areas: "copy" "note"; gap: 1.4rem; }
.has-pick .home-actions { display: none; }
.has-pick .home-try, .has-pick .hero-note { max-width: 36rem; }
.pick { margin: 1.3rem 0 .4rem; }
.pick-q { font-size: 1.15rem; font-weight: 700; color: var(--text-strong); margin: 0 0 .7rem; }
.pick-lvs { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .5rem; }
.pick-lv { display: flex; flex-direction: column; align-items: flex-start; gap: .15rem; padding: .75rem .8rem .7rem; border: 1.5px solid var(--border); border-radius: 12px; background: var(--card-bg); color: var(--text); text-decoration: none; min-height: 44px; position: relative; }
.pick-lv:hover, .pick-lv:focus-visible { border-color: var(--ui); box-shadow: 0 0 0 1px var(--ui) inset; }
.pick-lv b { font-size: 1.35rem; line-height: 1.1; color: var(--text-strong); }
.pick-lv .pick-n { font-size: .85rem; font-weight: 600; color: var(--text); }
.pick-lv .pick-d { font-size: .75rem; line-height: 1.35; color: var(--text-muted); }
.pick-lv.pick-last { border-color: var(--ui); }
.pick-tag { position: absolute; top: .45rem; right: .5rem; font-size: .68rem; font-weight: 600; color: var(--ui); }
.pick-more { margin: .7rem 0 0; font-size: .88rem; color: var(--text-muted); }
.pick-more a { color: var(--link); text-underline-offset: 3px; }
@media (max-width: 860px) {
  .has-pick.home-hero { grid-template-areas: "copy" "note"; }
  .pick-lvs { grid-template-columns: 1fr; }
  .pick-lv { flex-direction: row; align-items: baseline; gap: .7rem; padding: .8rem 1rem; }
  .pick-lv b { font-size: 1.25rem; min-width: 2.2rem; }
  .pick-lv .pick-d { margin-left: auto; text-align: right; }
  .pick-tag { position: static; order: 5; }
}
/* The sentence, on ruled paper, marked in red pen */
.hero-note { margin: 0; padding: 1.1rem 1.5rem 1.2rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); }
.hero-ja, .hero-tr { margin: 0; background-image: linear-gradient(to bottom, transparent calc(100% - 1px), var(--border) calc(100% - 1px)); background-repeat: repeat-y; }
.hero-ja { font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", "Noto Serif CJK JP", "Source Han Serif JP", serif; font-size: 1.45rem; line-height: 3.1rem; background-size: 100% 3.1rem; color: var(--text-strong); }
.hero-ja rt { font-family: "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif; font-size: .42em; }
.hero-ja strong { color: var(--accent); font-weight: 700; text-decoration: underline wavy var(--accent); text-decoration-thickness: 1.5px; text-underline-offset: .3em; }
.hero-tr { font-size: .95rem; line-height: 2.3rem; background-size: 100% 2.3rem; color: var(--text-muted); }
.hero-note figcaption { margin-top: .9rem; font-size: .88rem; line-height: 1.65; color: var(--text); }
.hero-note figcaption b { color: var(--accent); margin-right: .5em; font-size: 1.05em; }
@media (max-width: 860px) {
  .home-hero { grid-template-columns: minmax(0, 1fr); grid-template-areas: "copy" "note" "actions"; gap: 1rem; padding: .6rem 0 1.6rem; margin-bottom: 1.6rem; }
  .home-hero h1 { margin-bottom: .5rem; }
  .home-try { padding: .8rem .9rem 1rem; }
  .try-stem { font-size: 1.18rem; line-height: 2.3rem; }
  .home-hero h1 { font-size: 1.4rem; }
  .home-intro { font-size: .9rem; margin-bottom: 0; }
  .hero-note { padding: .8rem 1.1rem 1rem; }
  .hero-ja { font-size: 1.18rem; line-height: 2.7rem; background-size: 100% 2.7rem; }
  table.practice-index { font-size: .86rem; table-layout: fixed; width: 100%; }
  table.practice-index th, table.practice-index td { padding: .55rem .15rem; }
  table.practice-index thead th { font-size: .68rem; }
  table.practice-index tbody th, table.practice-index thead th:first-child { width: 2.9rem; }
}
/* Phones, every page: the top bar already says where you are */
@media (max-width: 768px) {
  h1 { font-size: 1.45rem; margin-bottom: .8rem; }
  h2 { font-size: 1.25rem; margin-top: 1.8rem; }
  .breadcrumb, .prev-next-top { display: none !important; }
  .seo-lead { font-size: .95rem; margin-bottom: 1.2rem; }
  table.word-table { font-size: .85rem; }
  table.word-table td:first-child { font-size: 1rem; }
  table.word-table td:nth-child(2) { white-space: nowrap; font-size: .8rem; }
  table.word-table th, table.word-table td { padding-left: .45rem; padding-right: .45rem; }
  /* Word tables stack: word + reading on one line, the meaning below it. */
  table.word-table, table.word-table tbody { display: block; }
  table.word-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  table.word-table tr { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: .7rem; align-items: baseline; padding: .55rem .15rem; border-bottom: 1px solid var(--border); background: none; }
  table.word-table td { border: 0; padding: 0; min-width: 0; }
  table.word-table td:nth-child(2) { white-space: normal; }
  table.word-table td:nth-child(3) { grid-column: 1 / -1; margin-top: .15rem; }
}
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.home-practice h2 { font-size: 1.35rem; margin: 0 0 .5rem; color: var(--text-strong); }
.home-practice-lead { color: var(--text-muted); margin: 0 0 1rem; line-height: 1.7; max-width: 46em; }
/* Practice as the contents page of a workbook: levels down, kinds across */
table.practice-index { margin: 0 0 2.4rem; font-size: .92rem; border: 0; }
table.practice-index th, table.practice-index td { border: 0; border-bottom: 1px solid var(--border); padding: .6rem .8rem; background: none !important; text-align: left; white-space: nowrap; }
table.practice-index thead th { font-size: .8rem; font-weight: 500; color: var(--text-muted); border-bottom-color: var(--text-muted); }
table.practice-index tbody th { width: 1%; padding-left: 0; }
table.practice-index .num { text-align: right; font-variant-numeric: tabular-nums; color: var(--text-muted); }
table.practice-index td a { text-decoration: none; font-weight: 500; }
table.practice-index td a:hover { text-decoration: underline; text-underline-offset: 3px; }
table.practice-index td.none { color: var(--text-subtle); }
table.practice-index .level-tag { margin: 0; }
table.practice-index tbody tr:hover td, table.practice-index tbody tr:hover th { background: var(--ui-soft) !important; }
.home-levels h2, .home-howto h2 {
  font-size: 1.35rem; margin: 2rem 0 1rem; color: var(--text-strong);
}
/* Levels: the next page of the same index, a line each */
.level-grid { display: grid; grid-template-columns: 1fr; margin: .6rem 0 2.4rem; border-top: 1px solid var(--text-muted); }
.level-card { display: grid; grid-template-columns: 10.5rem 1fr; gap: .1rem 1.2rem; align-items: baseline; padding: 1rem .2rem; border-bottom: 1px solid var(--border); text-decoration: none; color: inherit; }
.level-card:hover { background: var(--ui-soft); }
.level-card:hover h3 { text-decoration: underline; text-underline-offset: 3px; }
.level-head { grid-row: 1 / span 2; display: flex; align-items: center; gap: .6rem; }
.level-head .level-tag { margin-bottom: 0; }
.level-range { font-size: .8rem; color: var(--text-muted); white-space: nowrap; }
@media (max-width: 640px) {
  .level-card { grid-template-columns: 1fr; }
  .level-head { grid-row: auto; margin-bottom: .2rem; }
}
/* The seal: a level, stamped in vermilion. The one loud mark on a page. */
.level-tag, .seal-mark {
  display: inline-block; border: 1.5px solid var(--accent); color: var(--accent); background: none;
  border-radius: 3px; font-weight: 700; line-height: 1;
}
.level-tag { padding: .22rem .42rem .2rem; font-size: .8rem; letter-spacing: .04em; margin-bottom: .9rem; }
.seal-mark {
  writing-mode: vertical-rl; margin-right: .55rem; padding: .22rem .16rem; font-size: .62rem; letter-spacing: .08em; vertical-align: -.5em;
  font-family: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", serif;
}
.ico { width: 1em; height: 1em; vertical-align: -.13em; margin-right: .35em; color: var(--text-muted); flex: none; }

.level-card h3 { font-size: 1.05rem; margin: 0; color: var(--link); }
.level-card p { font-size: .9rem; color: var(--text-muted); line-height: 1.6; margin: 0; }
.home-howto p {
  color: var(--text-muted); line-height: 1.75;
  margin: .6rem 0;
}
.home-howto a {
  color: var(--link); text-decoration: underline;
  text-underline-offset: 2px;
}
.home-howto a:hover { text-decoration: underline; text-decoration-thickness: 2px; }

/* ─── Dark mode: "sumi" ───
   Ink-black paper, paper-coloured text, the same vermilion pen and an ink
   that turns into paper: primary buttons are paper on ink, links a washed
   indigo so they still read apart from body text. Everything else follows
   from the tokens, so the rules below stay few. Written once (DARK_VARS /
   darkRules) for both the OS preference and the manual choice. */
@media (prefers-color-scheme: dark) {
  :root:not(.theme-light) {${DARK_VARS}}
${darkRules(':root:not(.theme-light)')}
}
html.theme-dark {${DARK_VARS}}
${darkRules('html.theme-dark')}

/* ─── Search (command palette) ─── */
#search-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,.45); display: flex; align-items: flex-start; justify-content: center; padding: max(12vh, calc(1rem + var(--sat))) calc(1rem + var(--sar)) calc(1rem + var(--sab)) calc(1rem + var(--sal)); }
#search-overlay[hidden] { display: none; }
#search-box { width: 100%; max-width: 560px; max-height: 70vh; display: flex; flex-direction: column; overflow: hidden; background: var(--card-bg); color: inherit; border: 1px solid var(--border); border-radius: var(--radius-xl); box-shadow: var(--shadow-lg); }
#search-input { border: none; outline: none; background: transparent; color: inherit; font-size: 1.05rem; padding: 1rem 1.2rem; border-bottom: 1px solid var(--border); }
#search-results { list-style: none; margin: 0; padding: .4rem; overflow-y: auto; }
#search-results a { display: flex; align-items: baseline; gap: .6rem; padding: .55rem .7rem; border-radius: var(--radius-lg); text-decoration: none; color: inherit; }
#search-results a.sel, #search-results a:hover { background: var(--ui); color: var(--ui-on); }
#search-results a.sel .sr-lvl, #search-results a:hover .sr-lvl { background: color-mix(in srgb, var(--ui-on) 25%, transparent); color: var(--ui-on); }
.sr-lvl { flex-shrink: 0; font-size: .7rem; font-weight: 700; background: var(--ui); color: var(--ui-on); padding: .1rem .4rem; border-radius: var(--radius-sm); }
.sr-title { font-weight: 600; }
.sr-pts { font-size: .8rem; opacity: .6; margin-left: auto; text-align: right; }
.search-empty { padding: 1rem 1.2rem; opacity: .6; }
#search-hint { font-size: .72rem; opacity: .55; padding: .5rem 1.2rem; border-top: 1px solid var(--border); }
@media (max-width: 600px) { #search-hint { display: none; } #search-overlay { padding: max(6vh, calc(.6rem + var(--sat))) calc(.6rem + var(--sar)) calc(1rem + var(--sab)) calc(.6rem + var(--sal)); } }

/* Desktop top-right quick controls (injected by settings-modal.js). On
   mobile the sidebar toolbar + settings modal take over, so the bar hides and
   the toolbar's search / AI / settings buttons only show there. */
/* The cluster sits on its own frosted backing so page text scrolling under
   it never shows through between the pills. */
#top-controls {
  position: fixed; top: calc(.5rem + var(--sat)); right: calc(1rem + var(--sar));
  display: flex; align-items: center; gap: .4rem; z-index: 200;
  padding: .3rem; border-radius: var(--radius-xl);
  background: color-mix(in srgb, var(--bg) 90%, transparent);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  border: 1px solid var(--border); box-shadow: var(--shadow-sm);
}
#top-controls .tc-pill { box-shadow: none; }
.tc-pill {
  background: var(--card-bg); color: inherit; font: inherit; font-size: .8rem;
  padding: .4rem .8rem; border-radius: var(--radius);
  border: 1px solid var(--border); box-shadow: var(--shadow-sm);
  cursor: pointer; line-height: 1.2;
}
.tc-pill:hover { border-color: var(--ui); }
.tc-pill input { margin: 0 .3rem 0 0; vertical-align: -1px; }
.tc-icon { padding: .38rem .55rem; display: inline-flex; align-items: center; }
.tc-icon svg, #settings-box .js-theme-btn svg { width: 17px; height: 17px; display: block; }
/* Furigana button: the word itself in the top bar, a kana over a kanji in the phone bar. Off = struck through / kana faded. */
.tc-ruby[aria-pressed="true"] { color: var(--ui); border-color: var(--ui); }
.tc-ruby[aria-pressed="false"] { color: var(--text-muted); }
.tc-ruby[aria-pressed="false"] .ruby-ico > span { opacity: .2; }
.tc-ruby.tc-icon { padding-top: .22rem; padding-bottom: .22rem; }
.tc-ruby .ruby-ico { font-size: 13px; }
.tc-ruby .ruby-ico > span { font-size: 8px; margin-bottom: 0; }
/* the furigana button stays in the bars on practice pages only; everywhere else the switch is in the settings dialog */
body:not(:has(#quiz-app)) .m-btn.js-ruby-btn { display: none; }
.ruby-ico { display: inline-flex; flex-direction: column; align-items: center; font-size: 15px; line-height: 1; font-weight: 600; }
.ruby-ico > span { font-size: 9px; line-height: 1; margin-bottom: 1px; font-weight: 400; }
.m-btn.js-ruby-btn[aria-pressed="true"] { color: var(--ui); }
.m-btn.js-ruby-btn[aria-pressed="false"] .ruby-ico > span { opacity: .2; }
/* Theme picker: five swatch buttons, in the settings modal and in the
   top-bar menu. Swatches show each theme's own page and text colours. */
.settings-row-theme > div { flex: 1; }
.theme-choices { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .6rem; }
.theme-choice {
  display: inline-flex; align-items: center; gap: .4rem;
  padding: .3rem .65rem .3rem .4rem; font: inherit; font-size: .82rem; color: inherit;
  background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-pill); cursor: pointer;
}
.theme-choice:hover { border-color: var(--ui); }
.theme-choice[aria-checked="true"] { border-color: var(--ui); box-shadow: 0 0 0 1px var(--ui); }
.theme-swatch { width: 1.05rem; height: 1.05rem; border-radius: 50%; border: 1px solid rgba(0,0,0,.25); flex: none; }
.sw-auto { background: linear-gradient(135deg, #eaf2fe 50%, #14141e 50%); }
.sw-blue { background: linear-gradient(135deg, #ffffff 50%, #2463d6 50%); }
.sw-white { background: #ffffff; }
.sw-light { background: #f6f4ef; }
.sw-sepia { background: #ece3cf; }
.sw-dark { background: #14141e; }
#theme-menu {
  position: absolute; top: calc(100% + .4rem); right: 0;
  background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md); padding: .5rem;
}
#theme-menu .theme-choices { flex-direction: column; margin: 0; }
#theme-menu .theme-choice { border-color: transparent; border-radius: var(--radius); }
#theme-menu .theme-choice[aria-checked="true"] { border-color: var(--ui); box-shadow: none; }
.tc-lang { font-weight: 700; }
/* Share menu (settings-modal.js jpShare): copy link + a few networks; on
   touch devices the system share sheet is used instead. */
#share-menu { position: fixed; z-index: 2100; /* over the kana quiz (2000) */ min-width: 11rem; background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-md); padding: .35rem; display: flex; flex-direction: column; }
#share-menu button, #share-menu a { display: block; text-align: left; padding: .45rem .7rem; border-radius: var(--radius); font: inherit; font-size: .88rem; color: inherit; background: none; border: 0; cursor: pointer; text-decoration: none; }
#share-menu button:hover, #share-menu a:hover { background: rgba(127,127,127,.16); }
#share-menu .sm-ok { color: var(--ui); }
#share-menu .sm-hint { font-size: .8rem; color: var(--text-muted); padding: .45rem .7rem; max-width: 15rem; line-height: 1.5; }
#share-menu .sm-qr { width: 13rem; margin: .5rem auto .2rem; padding: .4rem; background: #fff; border-radius: var(--radius); }
#share-menu .sm-qr svg { display: block; width: 100%; height: auto; }
#share-menu .sm-manual { font: inherit; font-size: .8rem; margin: .3rem; padding: .3rem; width: 15rem; }
body.ai-open #tc-ai { border-color: var(--ui); box-shadow: 0 0 0 2px var(--ui-soft); }
@media (min-width: 769px) { .nav-tool-extra { display: none; } }
@media (max-width: 768px) { #top-controls { display: none; } }
/* The frame on a wide screen (aileen, 2026-12-18): a header across the whole page with room of its own —
   sidebar button, logo and level selector at the left (the sidebar's .nav-tools row, which is position:
   fixed already), search / language / furigana / discussion / account at the right (#top-controls, no
   longer a floating capsule over the text). The sidebar and the page both start below it; nothing is laid
   over the text. Before this the controls floated over the top right corner and each page left room by
   hand. Phones keep their own top bar (#m-bar). Pages without the sidebar are untouched. */
@media (min-width: 769px) {
  :root { --head-h: calc(60px + var(--sat)); }
  html { scroll-padding-top: calc(var(--head-h) + .5rem); }
  body:has(#sidebar) { padding-top: var(--head-h); }
  /* below the sidebar (z 100): its .nav-tools row, which is the header's left end, lives in that layer */
  body:has(#sidebar)::before { content: ""; position: fixed; top: 0; left: 0; right: 0; z-index: 95; height: var(--head-h); box-sizing: border-box; background: var(--bg); border-bottom: 1px solid var(--border); }
  #sidebar { top: var(--head-h); }
  #sidebar .nav-scroll { padding-top: .5rem; }
  #sidebar .nav-tools, #sidebar.collapsed .nav-tools, #sidebar:not(.collapsed) .nav-tools { width: auto; height: var(--head-h); padding: var(--sat) .5rem 0 calc(.75rem + var(--sal)); gap: .25rem; background: none; border-bottom: 0; transition: none; }
  #sidebar #menu-toggle { background: transparent; box-shadow: none; }
  #sidebar #menu-toggle:hover { background: var(--sidebar-hover-bg); }
  #sidebar .nav-header, #sidebar.collapsed .nav-header, html.pg-scrolled #sidebar.collapsed .nav-header { margin: 0 .6rem 0 .35rem; color: var(--text-strong); opacity: 1; visibility: visible; pointer-events: auto; }
  /* the level selector in the header: one button, its list dropping down */
  #sidebar .nav-tools .sb-lvl { position: relative; margin: 0 0 0 .4rem; border-radius: var(--radius); background: none; box-shadow: none; }
  #sidebar .nav-tools .sb-lvb { gap: .5rem; width: auto; min-height: 2.5rem; padding: 0 .7rem 0 .8rem; border: 1px solid var(--border); border-radius: var(--radius); white-space: nowrap; }
  #sidebar .nav-tools .sb-lvb:hover, #sidebar .nav-tools .sb-lvb[aria-expanded="true"] { border-color: var(--ui); }
  #sidebar .nav-tools .sb-lvb[aria-expanded="true"] { outline: none; }   /* the ink border says it already */
  #sidebar .nav-tools .sb-lvb small { display: none; }
  #sidebar .nav-tools .sb-lvb b { font-size: .95rem; }
  #sidebar .nav-tools .sb-tabs { position: absolute; top: calc(100% + .4rem); left: 0; min-width: 100%; box-sizing: border-box; padding: .3rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); box-shadow: var(--shadow-md); }
  #sidebar .nav-tools .sb-tabs button { padding: .3rem .5rem; font-size: .9rem; white-space: nowrap; }
  /* the right end: plain buttons in the header, not a capsule */
  #top-controls { top: 0; right: calc(1rem + var(--sar)); height: var(--head-h); box-sizing: border-box; padding: var(--sat) 0 0; gap: .25rem; border: 0; border-radius: 0; background: none; -webkit-backdrop-filter: none; backdrop-filter: none; box-shadow: none; }
  #top-controls .tc-pill { display: inline-flex; align-items: center; min-height: 2.5rem; box-sizing: border-box; border-color: transparent; background: none; font-size: .86rem; }
  #top-controls .tc-pill:hover { border-color: transparent; background: var(--ui-soft); }
  #top-controls .tc-icon { min-width: 2.5rem; justify-content: center; }
  #top-controls .tc-ruby[aria-pressed="true"] { border-color: transparent; background: var(--ui-soft); }
  #top-controls .tc-ruby .ruby-ico { font-size: 16px; }
  #top-controls .tc-ruby .ruby-ico > span { font-size: 9px; margin-bottom: 1px; }
  /* the language selector: globe, the language the page is in, a chevron; its menu drops under it */
  #top-controls .tc-langsel { position: relative; display: inline-flex; }
  #top-controls .tc-lang { gap: .4rem; padding: 0 .65rem; font-weight: 600; white-space: nowrap; }
  #top-controls .tc-lang svg { flex: none; width: 17px; height: 17px; }
  #top-controls .tc-lang .tc-chev { width: 13px; height: 13px; opacity: .65; transition: transform var(--transition-fast, .15s); }
  #top-controls .tc-lang[aria-expanded="true"] { background: var(--ui-soft); }
  #top-controls .tc-lang[aria-expanded="true"] .tc-chev { transform: rotate(180deg); }
  .tc-lang-menu { position: absolute; top: calc(100% + .1rem); right: 0; z-index: 5; min-width: 10.5rem; padding: .35rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card-bg); box-shadow: var(--shadow-md); }
  .tc-lang-menu[hidden] { display: none; }
  .tc-lang-menu button { display: flex; align-items: center; justify-content: space-between; gap: 1rem; width: 100%; min-height: 2.5rem; padding: 0 .7rem; border: 0; border-radius: var(--radius); background: none; color: var(--text); font: inherit; font-size: .9rem; text-align: left; white-space: nowrap; cursor: pointer; }
  .tc-lang-menu button:hover, .tc-lang-menu button:focus-visible { background: var(--ui-soft); outline: none; }
  .tc-lang-menu .tc-check { visibility: hidden; color: var(--ui); }
  .tc-lang-menu [aria-checked="true"] { font-weight: 600; }
  .tc-lang-menu [aria-checked="true"] .tc-check { visibility: visible; }
  /* the page no longer leaves room for the floating logo while the sidebar is closed */
  body.sidebar-collapsed #content { padding-top: 2rem; }
  #content h2[id] { scroll-margin-top: .5rem; }
  /* bars that stick while the page scrolls stop under the header */
  html .q-mockbar, html .ar-bar { top: var(--head-h); }
  html .q-mgrid > .q-sheet, html .q-mgrid > .q-sheet[hidden] { top: calc(var(--head-h) + 4.4rem); }
  html .sp-bar { top: calc(var(--head-h) + 8px); }
}
/* between a tablet and a small laptop both ends are short of room: the level shows as its code, the links as icons */
@media (min-width: 769px) and (max-width: 940px) {
  #sidebar .nav-tools .sb-lvb b span { display: none; }
  #sidebar .nav-header, #sidebar.collapsed .nav-header, html.pg-scrolled #sidebar.collapsed .nav-header { margin-right: .2rem; }
  #top-controls { right: calc(.5rem + var(--sar)); gap: 0; }
}

/* Settings modal */
#settings-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,.45); display: flex; align-items: flex-start; justify-content: center; padding: max(10vh, calc(1rem + var(--sat))) calc(1rem + var(--sar)) calc(1rem + var(--sab)) calc(1rem + var(--sal)); }
#settings-overlay[hidden] { display: none; }
#settings-box { width: 100%; max-width: 500px; max-height: 84vh; overflow-y: auto; background: var(--card-bg); color: inherit; border: 1px solid var(--border); border-radius: var(--radius-xl); box-shadow: var(--shadow-lg); padding: 1.1rem 1.2rem 1.1rem; }
.settings-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: .9rem; }
.settings-head h2 { margin: 0; font-size: 1.15rem; border: none; padding: 0; color: var(--text-strong); }
.settings-x { flex: none; width: 2rem; height: 2rem; border: 0; border-radius: 50%; background: none; color: var(--text-muted); font-size: .95rem; cursor: pointer; }
.settings-x:hover { background: var(--word-bg); color: var(--text-strong); }
/* Display: a card like the account ones, its rows separated by hairlines */
.settings-card { margin-top: .8rem; }
#settings-box .settings-list { list-style: none; margin: .5rem 0 0; padding: 0; }
#settings-box .settings-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin: 0; padding: .75rem 0; border-radius: 0; background: none; border-top: 1px solid var(--border); }
#settings-box .settings-row:last-child { padding-bottom: .1rem; }
#settings-box .settings-row-theme { display: block; }
#settings-box .theme-choices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .35rem; }
#settings-box .theme-choice { justify-content: center; padding: .38rem .2rem; font-size: .82rem; gap: .35rem; min-width: 0; }
#settings-box .acct-levels li, #settings-box .acct-versions li { margin: 0; }
.settings-label { font-weight: 600; color: var(--text-strong); font-size: .9rem; }
.settings-desc { font-weight: 400; font-size: .78rem; color: var(--text-muted); margin-left: .6em; }
.settings-demo { margin-top: .35rem; font-size: .95rem; line-height: 2; color: var(--text-muted); }
.settings-switch { flex: none; position: relative; width: 2.6rem; height: 1.5rem; cursor: pointer; }
.settings-switch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.settings-switch span { position: absolute; inset: 0; border-radius: 999px; background: var(--border); transition: background .15s; }
.settings-switch span::after { content: ""; position: absolute; top: 2px; left: 2px; width: calc(1.5rem - 4px); height: calc(1.5rem - 4px); border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: transform .15s; }
.settings-switch input:checked + span { background: var(--ui); }
.settings-switch input:checked + span::after { transform: translateX(1.1rem); background: var(--ui-on); }
.settings-switch input:focus-visible + span { outline: 2px solid var(--ui); outline-offset: 2px; }
.settings-seg { flex: none; display: inline-flex; padding: 2px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); }
.settings-seg button { border: 0; background: none; color: var(--text-muted); padding: .3rem .8rem; border-radius: calc(var(--radius) - 2px); font: inherit; font-size: .85rem; cursor: pointer; }
.settings-seg button[aria-pressed="true"] { background: var(--word-bg); color: var(--text-strong); font-weight: 600; box-shadow: 0 0 0 1px var(--border); }
.settings-more { display: flex; justify-content: center; margin-top: .9rem; }
.settings-more button { display: inline-flex; align-items: center; gap: .45rem; border: 1px solid var(--border); border-radius: 999px; background: none; color: inherit; padding: .4rem 1rem; font: inherit; font-size: .88rem; cursor: pointer; }
.settings-more button:hover { border-color: var(--ui); }
.settings-more svg { width: 15px; height: 15px; }
@media (max-width: 600px) { #settings-overlay { padding: max(5vh, calc(.6rem + var(--sat))) calc(.6rem + var(--sar)) calc(1rem + var(--sab)) calc(.6rem + var(--sal)); } }
/* Account and progress cards at the top of the settings dialog (filled by site/sync.js) */
/* Analytics consent bar for readers in Europe (GTAG_DEFERRED, 2026-12-03) */
#jp-consent { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 9990; width: min(560px, calc(100% - 24px)); display: flex; gap: .8rem; align-items: center; padding: .7rem .9rem; border: 1px solid var(--border); border-radius: 12px; background: var(--card-bg); color: var(--text); box-shadow: 0 6px 24px rgba(0,0,0,.18); font-size: .85rem; line-height: 1.5; }
#jp-consent p { margin: 0; flex: 1; }
#jp-consent a { color: var(--link); margin-left: .3em; }
#jp-consent div { display: flex; gap: .4rem; flex: none; }
#jp-consent button { font: inherit; padding: .35rem .9rem; border-radius: 8px; border: 1px solid var(--border); background: var(--card-bg); color: var(--ui); cursor: pointer; }
#jp-consent button[data-c="y"] { background: var(--ui); color: var(--ui-on); border-color: var(--ui); }
@media (max-width: 600px) { #jp-consent { flex-direction: column; align-items: stretch; } #jp-consent div { justify-content: flex-end; } }
.acct { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: .8rem; }
.acct-card { padding: 1rem 1.1rem; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--word-bg); }
.acct-title { font-weight: 700; font-size: 1rem; color: var(--text-strong); margin: 0; }
.acct-card p { margin: .25rem 0 0; font-size: .88rem; line-height: 1.55; }
.acct-card p.acct-title { font-size: 1rem; margin: 0; }
.acct-muted { color: var(--text-muted); }
.acct-fine { color: var(--text-muted); font-size: .8rem !important; margin-top: .8rem !important; }
.acct-err { color: var(--accent); }
.acct-ok { color: #3fb950; font-weight: 700; }
.acct a { color: var(--text-muted); text-decoration: underline; text-underline-offset: 2px; }
.acct a:hover, .acct-link:hover { color: var(--link); }
.acct-link { background: none; border: 0; padding: 0; color: var(--text-muted); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; font: inherit; }
/* Sign in: Google's button, a rule with "or", then one field with its button inside */
.acct-g { margin-top: .9rem; min-height: 40px; color-scheme: light; }
.acct-wide { width: 100%; }
.acct-or { display: flex; align-items: center; gap: .7rem; margin: .8rem 0; color: var(--text-muted); font-size: .8rem; }
.acct-or::before, .acct-or::after { content: ""; flex: 1; height: 1px; background: var(--border); }
.acct-field { display: flex; margin-top: .5rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card-bg); overflow: hidden; }
.acct-field:focus-within { border-color: var(--ui); }
.acct-field input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; padding: .6rem .8rem; font: inherit; font-size: .92rem; }
.acct-field input.acct-code { letter-spacing: .25em; font-variant-numeric: tabular-nums; }
.acct-field button { flex: none; border: 0; border-left: 1px solid var(--border); background: none; color: var(--text-strong); padding: 0 1rem; font: inherit; font-size: .88rem; font-weight: 600; cursor: pointer; white-space: nowrap; }
.acct-field button:hover { color: var(--ui); }
.acct-field button.acct-primary { background: var(--ui); color: var(--ui-on); border-left-color: var(--ui); }
.acct-field button[disabled] { opacity: .55; cursor: default; }
/* Signed in */
.acct-id { display: flex; align-items: center; gap: .8rem; }
.acct-id > div { min-width: 0; }
.acct-id .acct-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.acct-avatar { flex: none; width: 2.4rem; height: 2.4rem; border-radius: 50%; display: grid; place-items: center; background: var(--card-bg); border: 1px solid var(--border); font-weight: 700; color: var(--text-strong); }
.acct-avatar.acct-seal { border: 0; background: none; border-radius: 0; }
.acct-id .acct-mail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.acct-links a { color: var(--link); }
.acct-actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .8rem; }
.acct-btn, .settings-control button { background: var(--card-bg); border: 1px solid var(--border); color: inherit; border-radius: var(--radius); padding: .42rem .85rem; cursor: pointer; font: inherit; font-size: .88rem; }
.acct-btn:hover, .settings-control button:hover { border-color: var(--ui); }
.acct-btn[disabled] { opacity: .5; cursor: default; }
.acct-sm { padding: .25rem .65rem; font-size: .82rem; }
.acct-danger:hover { color: var(--accent); }
.settings-foot { margin: .8rem 0 0; font-size: .78rem; line-height: 1.6; color: var(--text-muted); text-align: center; }
.settings-foot a { color: var(--link); }
/* Progress */
.acct-head { display: flex; align-items: baseline; justify-content: space-between; gap: .8rem; }
.acct-head .acct-muted { font-size: .82rem; }
#settings-box .acct-go { flex: none; font-size: .85rem; font-weight: 600; color: var(--ui); text-decoration: none; white-space: nowrap; }
#settings-box .acct-go:hover { text-decoration: underline; }
.acct-head .acct-title { min-width: 0; }
.acct-levels { list-style: none; margin: .6rem 0 0; padding: 0; font-size: .9rem; }
.acct-levels li { display: flex; align-items: baseline; gap: .8rem; padding: .32rem 0; border-top: 1px solid var(--border); }
.acct-levels li:first-child { border-top: 0; }
.acct-levels b { flex: none; min-width: 2.2em; white-space: nowrap; color: var(--text-strong); }
.acct-levels span { color: var(--text-muted); }
/* (#settings-box: the site-wide details and checklist styles must not reach in here) */
#settings-box .acct-manage { margin: .7rem 0 0; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: none; padding: .6rem 0 0; }
.acct-manage summary { cursor: pointer; font-size: .85rem; font-weight: 400; color: var(--text-muted); list-style: none; background: none; border: 0; padding: 0; margin: 0; }
.acct-manage summary::-webkit-details-marker { display: none; }
.acct-manage summary::after { content: " ›"; }
.acct-manage[open] summary::after { content: " ⌄"; }
.acct-manage summary:hover { color: var(--ui); }
.acct-versions { margin-top: .7rem; }
.acct-versions ul { list-style: none; margin: .4rem 0 0; padding: 0; }
.acct-versions li { display: flex; align-items: center; justify-content: space-between; gap: .8rem; padding: .35rem 0; border-top: 1px solid var(--border); font-size: .86rem; }
.acct-clear { display: flex; align-items: center; gap: .5rem; margin-top: .8rem; font-size: .85rem; }
.acct-scope { background: var(--card-bg); color: inherit; border: 1px solid var(--border); border-radius: var(--radius); padding: .25rem .4rem; font: inherit; font-size: .82rem; }
/* The account buttons carry a dot only when syncing has failed (html.acct-warn,
   set by sync.js): signed in and working shows nothing, so it never nags. */
html.acct-warn #tc-acct, html.acct-warn #settings-btn, html.acct-warn .m-btn[data-m="settings"] { position: relative; }
html.acct-warn #tc-acct::after, html.acct-warn #settings-btn::after, html.acct-warn .m-btn[data-m="settings"]::after { content: ""; position: absolute; top: 5px; right: 5px; width: 7px; height: 7px; border-radius: 50%; background: #d29922; }
`);

module.exports = { CSS };
