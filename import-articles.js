#!/usr/bin/env node
"use strict";
// The 新闻 tab of the reading / listening pages (/n5-news/, /n5-news-audio/ …): the news text of
// each episode of our podcast (podcast.jpnotes.dev), brought over as questions/articles/<id>.json.
//   node import-articles.js [path of japanese-daily-news]     (default ~/japanese-daily-news)
// Taken: the first reading of the news (sentences with furigana, zh + en, start / end in the mp3) and the
// episode's word list; from the all-Japanese show (nh…, N3 and up) also the talk about the story that
// follows (`talk` = index of its first sentence) and the three questions (`quiz`). The mp3 stays where it is (audio.jpnotes.dev/podcast/<id>.mp3); pages play from
// the first sentence's start to the last one's end. CI runs this before every build, the daily one included,
// on a fresh copy of the podcast repo (.github/workflows/deploy.yml), so new episodes need no commit here;
// the committed files are what a build falls back on. An episode that is not in order is left out.
const fs = require("fs"), path = require("path"), os = require("os");
const SRC = path.join(process.argv[2] || path.join(os.homedir(), "japanese-daily-news"), "scripts"), OUT = path.join(__dirname, "questions", "articles");
const read = (f) => JSON.parse(fs.readFileSync(f, "utf-8"));
const isKana = (c) => /[ぁ-ゖァ-ー]/.test(c);
// <ruby>生まれ<rt>うまれ</rt></ruby> → <ruby>生<rt>う</rt></ruby>まれ: the reading sits on the kanji only, as everywhere on the site.
// Kana between two kanji (食べ物) splits the word too, when the reading can be cut in one way only.
function trim(_, base, rt) {
  const runs = base.match(/[\u3041-\u3096\u30a1-\u30fc]+|[^\u3041-\u3096\u30a1-\u30fc]+/g) || [base], kana = (r) => isKana(r[0]);
  const re = (lazy) => new RegExp("^" + runs.map((r) => (kana(r) ? `(${r})` : `(.+${lazy})`)).join("") + "$");
  const m = rt.match(re("?")), g = rt.match(re(""));
  if (!m || m.join("|") !== g.join("|")) return `<ruby>${base}<rt>${rt}</rt></ruby>`;
  return runs.map((r, i) => (kana(r) ? r : `<ruby>${r}<rt>${m[i + 1]}</rt></ruby>`)).join("");
}
const plain = (h) => h.replace(/<rt>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const clean = (h) => h.replace(/<\/?span[^>]*>/g, "").replace(/<ruby>([^<]*)<rt>([^<]*)<\/rt><\/ruby>/g, trim);

// A new episode is taken once its mp3 is there (the podcast uploads it on its own).
const hasAudio = async (id) => { try { return (await fetch(`https://audio.jpnotes.dev/podcast/${id}.mp3`, { method: "HEAD", signal: AbortSignal.timeout(10000) })).ok; } catch { return false; } };
const onlyRuby = (h) => !/[<>&]/.test(h.replace(/<\/?(?:ruby|rt)>/g, ""));

(async () => {
fs.mkdirSync(OUT, { recursive: true });
let n = 0, wrote = 0; const skipped = [];
for (const f of fs.readdirSync(SRC).filter((x) => /^(ep|nh)\d+\.json$/.test(x)).sort()) {
  const id = f.slice(0, -5);
  try {
  const d = read(path.join(SRC, f)), tf = path.join(SRC, `${id}.timing.json`);
  if (!fs.existsSync(tf)) { skipped.push(`${id}: no timing`); continue; }
  const time = new Map(read(tf).segments.map((t) => [t.index, t])), zhOf = new Map((d.practiceZh || []).map((p) => p.split("\n").map((l) => l.trim())).map((l) => [l[0], l[1]]));
  let i = d.segments.findIndex((s) => s.speaker === "news"); const s = [];
  const nh = /^nh/.test(id); let talk = 0;
  for (; i >= 0 && i < d.segments.length; i++) {
    if (d.segments[i].speaker !== "news") { if (!nh || d.segments[i].speaker !== "guide" || d.segments[i].break) break; talk = talk || s.length; }
    const g = d.segments[i], t = time.get(i);
    if (!s.length && /^今日のニュースです/.test(g.text)) continue;
    s.push({ ja: clean(g.ruby || g.text), zh: g.zh || zhOf.get(g.text) || "", en: g.en || "", t: t ? [+t.start.toFixed(2), +t.end.toFixed(2)] : null });
    if (plain(s[s.length - 1].ja) !== g.text) s[s.length - 1].bad = true;
  }
  const why = s.length < 5 ? "too short" : s.some((x) => !x.zh || !x.en) ? "a translation is missing" : s.some((x) => !x.t) ? "no time" : s.some((x) => x.bad) ? "furigana differs from the text" : s.some((x) => !onlyRuby(x.ja)) || !onlyRuby(d.title || "") ? "markup in the text" : !/^\d{4}-\d\d-\d\d$/.test(d.date) ? "no date" : !/^N\d-N\d$/.test(d.level) ? "no level" : !d.titleZh || !d.titleEn ? "no title translation" : "";
  if (why) { skipped.push(`${id}: ${why}`); continue; }
  const o = { id, lv: d.level, date: d.date, title: d.title, zh: d.titleZh, en: d.titleEn, words: (d.vocabulary || []).filter((w) => w.zh && w.en).map((w) => [w.ja, w.reading, w.zh, w.en]), ...(talk ? { talk } : {}), ...(nh && d.quiz ? { quiz: d.quiz.map((q) => [q.q, q.a]) } : {}), s };
  const text = JSON.stringify(o, null, 1).replace(/\n {3}"t": \[\n\s+([\d.]+),\n\s+([\d.]+)\n\s+\]/g, '\n   "t": [$1, $2]').replace(/\[\n {3}("[^\n]*"),\n {3}("[^\n]*"),\n {3}("[^\n]*"),\n {3}("[^\n]*")\n {2}\]/g, "[$1, $2, $3, $4]") + "\n";
  const out = path.join(OUT, `${id}.json`);
  if (!fs.existsSync(out) && !(await hasAudio(id))) { skipped.push(`${id}: no mp3 yet`); continue; }
  n++;
  if (!fs.existsSync(out) || fs.readFileSync(out, "utf-8") !== text) { fs.writeFileSync(out, text); wrote++; }
  } catch (e) { skipped.push(`${id}: ${e.message}`); }
}
console.log(`${n} articles, ${wrote} written${skipped.length ? `, skipped:\n  ${skipped.join("\n  ")}` : ""}`);
if (!n) process.exit(1);
})();
