const { TYPES: QUIZ_TYPES } = require("../../build-quiz");
const { AUDIO_BASE } = require("../config");

// A few real questions written into the page, under the app: a crawler (or a
// reader without JS) gets actual questions and answers, not just the shell.
// In the page's language only; answers folded in <details>. Mock pages show
// practice questions, never the mock's own. Furigana as in the quiz data.
const SAMPLE_TYPES = {
  practice: ["kanji", "bunpou", "narabe", "short", "kadai|point|sokuji"],
  vocabulary: ["kanji", "hyouki", "bunmyaku", "iikae", "youhou"],
  grammar: ["bunpou", "joshi", "narabe", "bunpou"],
  reading: ["short", "mid", "info"],
  listening: ["kadai", "point", "sokuji", "hatsuwa|gaiyou"],
  mock: ["bunmyaku", "bunpou", "narabe", "iikae", "short"],
};
const quizSamples = (kind, bundle) => {
  const pr = bundle.practice, used = new Set(), out = [];
  const ok = (q) => !q.pre && q.why && Array.isArray(q.options) && q.answer != null && !(q.pic && q.pic.opts) && !(q.ck && q.ck.questions)
    && (!q.passage || (pr.passages[q.passage] && pr.passages[q.passage].html.length <= 1800 && !/\[\[\d+\]\]/.test(pr.passages[q.passage].html)));
  for (const spec of SAMPLE_TYPES[kind] || []) {
    if (out.length >= 5) break;
    for (const type of spec.split("|")) {
      const list = pr.questions.filter((q) => q.type === type && ok(q) && !used.has(q.passage || q.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
      if (!list.length) continue;
      const q = list[Math.floor(list.length * (kind === "mock" ? 0.71 : kind === "grammar" ? 0.55 : 0.37))];
      used.add(q.passage || q.id); out.push(q); break;
    }
  }
  return out;
};
const sEsc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sText = (o, code) => (o && typeof o === "object" ? o[code] : o) || "";
const sExpl = (s) => sEsc(s).replace(/「[^「」\n]*」/g, (m) => `<span lang="ja">${m}</span>`).replace(/\n/g, "<br>");
const sPlain = (h) => String(h || "").replace(/<rt>[\s\S]*?<\/rt>|<rp>[\s\S]*?<\/rp>/g, "").replace(/<u>([\s\S]*?)<\/u>/g, "「$1」").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/\[★\]/g, "＿★＿").replace(/\[_\]/g, "＿＿").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const sTextHtml = (src) => {
  let rows = [], out = "";
  const flush = () => { if (rows.length) out += `<div class="table-scroll"><table class="q-table">${rows.map((r, i) => `<tr>${r.map((c) => `<${i ? "td" : "th"}>${c.trim()}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table></div>`; rows = []; };
  for (const line of String(src).split("\n")) {
    if (/^\|/.test(line)) { rows.push(line.replace(/^\||\|$/g, "").split("|")); continue; }
    flush(); if (line) out += `<p>${line}</p>`;
  }
  flush();
  return out;
};
// Sample questions: pick → right/wrong, explanation opens, a link to a set
// of that type. GA: sample_try (id, type, ok, n = which sample), sample_open
// (explanation opened without picking), sample_next (went on to the set).
const QS_JS = (en) => `<script>(function(){var r=document.currentScript.parentNode;function ev(n,p){try{if(window.gaEvent)window.gaEvent(n,p)}catch(e){}}
r.addEventListener('click',function(e){var b=e.target.closest('.qs-opt');if(b){var it=b.closest('.qs-item');if(it.classList.contains('qs-done'))return;var i=+b.getAttribute('data-i'),a=+it.getAttribute('data-ans'),ok=i===a;it.classList.add('qs-done');
it.querySelectorAll('.qs-opt').forEach(function(x){var k=+x.getAttribute('data-i');x.disabled=true;if(k===a)x.classList.add('qs-right');else if(k===i)x.classList.add('qs-wrong');});
var v=it.querySelector('.qs-verdict');v.hidden=false;v.className='qs-verdict '+(ok?'qs-v-ok':'qs-v-bad');v.textContent=ok?${JSON.stringify(en ? "✓ Right" : "✓ 答对了")}:${JSON.stringify(en ? "✗ The answer is " : "✗ 正确答案是 ")}+(a+1);
it.querySelectorAll('details').forEach(function(d){d.setAttribute('data-auto','1');d.open=true;});it.querySelectorAll('.qs-st').forEach(function(x){x.hidden=false;});it.querySelectorAll('.qs-sp').forEach(function(x){x.hidden=true;});var au=it.querySelector('audio');if(au&&!au.paused)au.pause();var nx=it.querySelector('.qs-next');if(nx)nx.hidden=false;
ev('sample_try',{id:it.getAttribute('data-id'),type:it.getAttribute('data-type'),ok:ok,n:[].indexOf.call(r.querySelectorAll('.qs-item'),it)+1});return;}
var l=e.target.closest('.qs-next a');if(l){ev('sample_next',{type:l.getAttribute('data-type')});}});
r.addEventListener('toggle',function(e){var d=e.target;if(d.tagName!=='DETAILS'||!d.open||d.getAttribute('data-auto'))return;var it=d.closest('.qs-item');if(it&&!it.classList.contains('qs-done'))ev(d.classList.contains('qs-ck-fold')?'sample_script':'sample_open',{id:it.getAttribute('data-id'),type:it.getAttribute('data-type')});},true);
r.addEventListener('play',function(e){var it=e.target.closest&&e.target.closest('.qs-item');if(it)ev('sample_listen',{id:it.getAttribute('data-id'),type:it.getAttribute('data-type')});},true);})();</script>`;
const quizSamplesHtml = (qs, en, bundle, fold) => {
  if (!qs.length) return "";
  const L = (zh, e) => (en ? e : zh), code = en ? "en" : "zh", pr = bundle.practice;
  const items = qs.map((q, n) => {
    const ty = QUIZ_TYPES[q.type] || pr.types[q.type] || {};
    let body = "";
    if (q.ck) {
      const who = (s) => (en ? s : s.replace(/^M/, "男").replace(/^F/, "女"));
      // Listening (2026-11-26): the recording first, the transcript folded
      // until the reader answers (it gave the answer away when shown up front).
      const script = `<div class="qs-ck" lang="ja">${q.ck.scene ? `<p class="qs-nar">${q.ck.scene}</p>` : ""}${q.ck.question ? `<p class="qs-nar">${q.ck.question}</p>` : ""}<ul>${q.ck.lines.map((l) => `<li><b>${sEsc(who(l[0]))}</b> ${l[1]}</li>`).join("")}</ul></div>`;
      body += q.au && q.au.f
        ? `<audio class="qs-audio" controls preload="none" src="${AUDIO_BASE}/choukai/${sEsc(q.au.f)}"></audio><details class="qs-ck-fold"><summary>${L("听力原文", "Transcript")} <span class="qs-muted">${L("先听，答完会自动展开", "listen first — it opens once you answer")}</span></summary>${script}</details>`
        : script;
    } else {
      const P = q.passage && pr.passages[q.passage];
      if (P) body += `<div class="qs-passage" lang="ja">${P.intro ? `<p class="qs-nar">${P.intro}</p>` : ""}${sTextHtml(P.html)}</div>`;
      const stem = q.stem ? q.stem.replace(/\n/g, "<br>").replace(/\[★\]/g, '<span class="qs-slot">★</span>').replace(/\[_\]/g, '<span class="qs-slot"></span>') : q.q || "";
      if (stem) body += `<p class="qs-stem" lang="ja">${stem}</p>`;
    }
    // Options are buttons: pick one to see right/wrong and the explanation (QS_JS).
    // Spoken options (即時応答, 発話表現) are only heard: their text shows after answering.
    body += `<ol class="qs-opts" lang="ja">${q.options.map((o, i) => `<li><button type="button" class="qs-opt" data-i="${i}">${q.spoken && q.au ? `<span class="qs-sp">${L("选这个", "This one")}</span><span class="qs-st" hidden>${o}</span>` : o}</button></li>`).join("")}</ol>`;
    const okj = (i) => (q.okj && q.okj[i] ? `（${q.okj[i]}）` : "");
    let ans = q.type === "narabe"
      ? `<p><b>${L("★ 处：", "★ is ")}${q.answer + 1}</b> <span lang="ja">${q.options[q.answer]}</span></p>${q.order ? `<p lang="ja">${L("顺序：", "Order: ")}${q.order.map((i) => q.options[i]).join(" → ")}</p>` : ""}`
      : `<p><b>${L("答案：", "Answer: ")}${q.answer + 1}</b> <span lang="ja">${q.options[q.answer]}${okj(q.answer)}</span></p>`;
    if (q.full) ans += `<p class="qs-full" lang="ja">${q.full}</p>`;
    const tr = q.ck ? "" : typeof sText(q.tr, code) === "string" ? sText(q.tr, code) : "";
    if (tr) ans += `<p class="qs-tr">${sEsc(tr)}</p>`;
    ans += `<p>${sExpl(sText(q.why, code))}</p>`;
    const wrong = (q.wrong || []).map((w, i) => (w && sText(w, code) ? `<li><b lang="ja">${i + 1} ${q.options[i]}</b> — ${sExpl(sText(w, code))}</li>` : "")).join("");
    if (wrong && q.type !== "narabe") ans += `<ul>${wrong}</ul>`;
    const next = `<p class="qs-next" hidden><a href="?from=sample#type=${sEsc(q.type)}" data-type="${sEsc(q.type)}">${L(`再做一组「${sEsc(ty.zh || "")}」题 →`, `A set of ${sEsc(ty.en || "")} questions →`)}</a></p>`;
    const item = `<div class="qs-item" data-id="${sEsc(q.id)}" data-type="${sEsc(q.type)}" data-ans="${q.answer}"><p class="qs-type">${n + 1}. ${sEsc(en ? ty.en : ty.zh)} · <span lang="ja">${sEsc(ty.ja)}</span></p>${body}<p class="qs-verdict" hidden></p><details class="qs-ans"><summary>${L("看答案和解析", "Answer and explanation")}</summary>${ans}</details>${next}</div>`;
    // Folded (the practice page's guide): one row per sample, named by its item type.
    return fold ? `<details class="q-gd-row q-gd-s"><summary>${sEsc(en ? ty.en : ty.zh)} · <span lang="ja">${sEsc(ty.ja)}</span> <span class="q-gd-eg">${L("例题", "sample")}</span></summary>${item}</details>` : item;
  }).join("");
  if (fold) return items;
  return `<section class="quiz-about quiz-samples"><h2>${L("例题（附答案和解析）", "Sample questions with answers")}</h2><p>${L("从题库里抽的几道题：点一个选项，马上看对错和解析。完整的练习在上面开始。", "A few questions from the bank: pick an option to see if it's right and why. Start the full practice above.")}</p>${items}${QS_JS(en)}</section>`;
};
// schema.org Question for each sample (plain text, no furigana), with the
// fields Google's Education Q&A report recommends.
const quizSampleSchema = (qs, en, level) => qs.map((q, n) => {
  const code = en ? "en" : "zh", text = q.ck ? sPlain(q.ck.question || "") || (en ? "Choose the right reply." : "选出合适的回应。") : sPlain(q.stem || q.q || "");
  const ty = QUIZ_TYPES[q.type] || {}, tyName = (en ? ty.en : ty.zh) || q.type;
  const comment = (t) => ({ "@type": "Comment", text: String(t).replace(/\s+/g, " ").trim() });
  const why = sText(q.why, code), right = sPlain(q.options[q.answer]);
  const wrongWhy = (i) => (q.wrong && q.wrong[i] && sText(q.wrong[i], code)) || (en ? `Not this one: the answer is ${q.answer + 1} ${right}.` : `不对：正确答案是 ${q.answer + 1} ${right}。`);
  const ans = (i, why) => ({ "@type": "Answer", position: i, encodingFormat: "text/html", text: sPlain(q.options[i]), comment: comment(why) });
  return { "@type": "Question", name: `JLPT ${level} ${tyName} ${n + 1}`, eduQuestionType: "Multiple choice", encodingFormat: "text/html",
    text: text || sPlain(q.options.join(" / ")),
    comment: comment(`${tyName}${ty.ja ? ` · ${ty.ja}` : ""}`),
    assesses: `${tyName}${ty.ja ? ` (${ty.ja})` : ""}`,
    educationalAlignment: [
      { "@type": "AlignmentObject", alignmentType: "educationalSubject", targetName: en ? "Japanese language" : "日语" },
      { "@type": "AlignmentObject", alignmentType: "educationalLevel", educationalFramework: "JLPT", targetName: `JLPT ${level}` }],
    typicalAgeRange: "12-",
    suggestedAnswer: q.options.map((_, i) => i).filter((i) => i !== q.answer).map((i) => ans(i, wrongWhy(i))),
    acceptedAnswer: { ...ans(q.answer, why), answerExplanation: comment(why) } };
});

module.exports = { QS_JS, quizSamples, quizSamplesHtml, quizSampleSchema };
