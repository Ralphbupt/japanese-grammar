/* 学习计划 (aileen, Phase 5.3.3-B1, 2026-12-24): the one dialog for how many new words and grammar cards a day, or none
 * (仅复习), with the day the level's new ones run out. Opened from 今日学习 on the home page, the word pages and the cards
 * pages; loaded on the first use (plan.js?v=). It draws and asks only: the settings (goal(), setGoal()), what is left
 * (outlook()) and the dates (forecast()) are in site/today.js, for any level.
 * jpPlan.open({ lv: 'N2', en, index: address of the cards' index, from: home | words | cards, done: f })
 * With an exam ahead at this level (Phase 5.3.3-B2, 2026-12-25): the days to it, how long before it the new ones should be
 * through (prefs.ld), what the amounts lead to and the fewest a day that would do (aim() in today.js). It only advises: nothing
 * is taken over or saved without the reader's click, and an amount is never proposed lower than it is.
 * open() also takes exam: f = the page's own way to set the exam (home); elsewhere it is a link to /#goal.
 * GA: plan_open {from, lv, st} / plan_save {from, lv, w, g, wp, gp, ld, st} / plan_reset / plan_cancel {ch: something had been
 * changed} / plan_lead {ld} / plan_adopt {st, w, g} / plan_resume / plan_exam {from}. st = aim()'s state, or the exam's when it isn't used. */
window.jpPlan = (function () {
  var T = window.jpToday, SET = { w: { xs: [10, 20, 30, 50], max: 100 }, g: { xs: [1, 3, 5, 10], max: 30 } }, box = null, WL = {};
  var CSS = '.pl-bg{position:fixed;inset:0;z-index:400;display:grid;place-items:center;padding:1rem;background:rgba(0,0,0,.45)}' +
    '.pl{display:flex;flex-direction:column;width:100%;max-width:520px;max-height:calc(100dvh - 2rem);border-radius:16px;background:var(--bg);color:var(--text);font-size:14px;line-height:1.6;box-shadow:0 18px 50px rgba(0,0,0,.25);overflow:hidden}' +
    '.pl *{box-sizing:border-box}.pl-h{display:flex;align-items:center;gap:10px;padding:20px 16px 0 24px}#pl-t{margin:0;padding:0;border:0;font-size:20px;font-weight:600;line-height:1.4;color:var(--text-strong,var(--text))}' +
    '.pl-lv{padding:1px 10px;border-radius:999px;background:var(--ui-soft);color:var(--ui);font-size:13px;font-weight:600}' +
    '.pl-x{display:grid;place-items:center;width:44px;height:44px;margin:-6px 0 -6px auto;padding:0;border:0;border-radius:8px;background:none;color:var(--text-muted);cursor:pointer}.pl-x:hover{color:var(--ui)}.pl-x svg{width:20px;height:20px}' +
    '.pl-b{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 24px 20px}.pl-b p{margin:0}.pl-mut{color:var(--text-muted);font-size:13px}' +
    '.pl-f{margin:24px 0 0;padding:0;border:0;min-width:0}.pl-f legend{display:flex;justify-content:space-between;gap:1rem;width:100%;margin:0 0 10px;padding:0;font-size:16px;font-weight:500;color:var(--text-strong,var(--text))}.pl-f legend span:last-child{color:var(--ui);font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '.pl-o{display:grid;grid-template-columns:repeat(6,auto);gap:8px}.pl-o label{position:relative;display:flex;margin:0;cursor:pointer}.pl-o input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}' +
    '.pl-o span{display:grid;place-items:center;width:100%;min-height:40px;padding:0 6px;border:1px solid var(--border);border-radius:8px;background:var(--card-bg);font-size:14px;white-space:nowrap}.pl-o label:hover span{border-color:var(--ui)}' +
    '.pl-o input:checked+span{border-color:var(--ui);background:var(--ui-soft);color:var(--ui);font-weight:600}.pl-o input:focus-visible+span,.pl button:focus-visible,.pl-n input:focus-visible{outline:2px solid var(--ui);outline-offset:2px}' +
    '.pl-n{display:flex;align-items:center;gap:8px;margin-top:10px}.pl-n[hidden]{display:none}.pl-n button{width:44px;height:44px;padding:0;border:1px solid var(--border);border-radius:8px;background:var(--card-bg);color:var(--text);font-size:20px;line-height:1;cursor:pointer}.pl-n button:disabled{opacity:.4;cursor:default}' +
    '.pl-n input{width:84px;height:44px;padding:0 8px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);font:inherit;font-size:16px;text-align:center}.pl-n input[aria-invalid="true"]{border-color:var(--accent)}' +
    '.pl-e{margin-top:6px!important;color:var(--accent);font-size:13px}.pl-e:empty{display:none}.pl-r{margin-top:8px!important;min-height:21px;color:var(--text-muted);font-size:13px}' +
    '.pl-all{margin-top:24px;padding-top:18px;border-top:1px solid var(--border)}.pl-all h3{margin:0 0 4px;padding:0;border:0;font-size:15px;font-weight:500;color:var(--text-strong,var(--text))}.pl-all p+p{margin-top:8px}.pl-sum{font-size:15px;min-height:24px}.pl-sum b{color:var(--ui);font-weight:600}' +
    '.pl-ex{margin-top:2px;font-size:14px}.pl-ex>div{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:2px 12px;min-height:30px}.pl-ex b{font-weight:600;color:var(--text-strong,var(--text))}.pl-ex small{font-size:13px;color:var(--text-muted)}.pl-cd b{color:var(--ui);font-size:17px;font-variant-numeric:tabular-nums}.pl-ld{justify-content:flex-start!important;gap:6px!important}' +
    '.pl select{min-height:36px;padding:0 8px;border:1px solid var(--border);border-radius:8px;background:var(--card-bg);color:var(--text);font:inherit;font-size:14px}.pl select:focus-visible,.pl a:focus-visible{outline:2px solid var(--ui);outline-offset:2px}.pl-ho{font-size:13px;color:var(--text-muted)}' +
    '.pl-all .pl-big{font-size:16px;font-weight:600;color:var(--text-strong,var(--text))}.pl-all .pl-big+p{margin-top:4px}.pl-big b{font-weight:600}.pl .pl-warm,.pl .pl-warm b{color:#95561b}.pl-rows{display:grid;grid-template-columns:max-content 1fr;gap:2px 14px;margin:6px 0 0;font-size:14px}.pl-rows dt,.pl-rows dd{margin:0;padding:0;font-weight:400}' +
    '.pl-lk{display:inline-flex;align-items:center;min-height:36px;margin:2px 0 0;padding:0;border:0;background:none;color:var(--ui);font:inherit;font-size:14px;font-weight:500;text-decoration:none;cursor:pointer}.pl-lk:hover{text-decoration:underline}.pl-all .pl-lk{font-size:15px;font-weight:600}.pl-foot{margin-top:14px!important;padding-top:12px;border-top:1px solid var(--border)}.pl-foot+p{margin-top:2px!important}' +
    'html.theme-dark .pl .pl-warm,html.theme-dark .pl .pl-warm b{color:#e2a96f}@media(prefers-color-scheme:dark){html:not(.theme-light) .pl .pl-warm,html:not(.theme-light) .pl .pl-warm b{color:#e2a96f}}' +
    '.pl-sk{display:inline-block;width:13rem;max-width:80%;height:13px;border-radius:6px;background:var(--chip-bg,var(--border));vertical-align:middle}' +
    '.pl-a{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:14px 24px;border-top:1px solid var(--border)}.pl-a button{min-height:44px;padding:0 16px;border:1px solid var(--border);border-radius:8px;background:none;color:var(--text);font:inherit;font-size:15px;cursor:pointer}.pl-a button:hover{border-color:var(--ui)}' +
    '.pl-a .pl-rs{margin-right:auto;padding:0;border-color:transparent!important;color:var(--text-muted)}.pl-a .pl-rs:hover{color:var(--ui)}.pl-a .pl-ok{border-color:var(--ui);background:var(--ui);color:var(--ui-on,#fff);font-weight:600}.pl-a .pl-ok:disabled{opacity:.45;cursor:default}' +
    '.pl-err{flex:1 0 100%;margin:0;color:var(--accent);font-size:13px}.pl-err:empty{display:none}' +
    '.pl-toast{position:fixed;left:50%;bottom:calc(2rem + env(safe-area-inset-bottom));z-index:401;transform:translateX(-50%);padding:10px 18px;border-radius:8px;background:var(--text);color:var(--bg);font-size:14px;white-space:nowrap}' +
    '@media(max-width:600px){.pl-bg{place-items:end stretch;padding:0;bottom:var(--pl-kb,0px)}.pl{max-width:none;max-height:min(90dvh,100%);border-radius:16px 16px 0 0}.pl-h{padding:16px 10px 0 20px}.pl-b{padding:4px 20px 28px}.pl select,.pl-lk{min-height:44px}.pl-o{grid-template-columns:repeat(3,minmax(0,1fr))}.pl-o span{min-height:44px}.pl-a{padding:12px 20px calc(12px + env(safe-area-inset-bottom))}.pl-a .pl-ok{flex:1}}';

  function ev(n, p) { if (window.gaEvent) window.gaEvent(n, p); }
  function toast(s) { var d = document.createElement('div'); d.className = 'pl-toast'; d.setAttribute('role', 'status'); document.body.appendChild(d); d.textContent = s; setTimeout(function () { d.remove(); }, 2600); }

  function open(o) {
    if (box) return;
    var en = !!o.en, lv = o.lv, t = function (z, e) { return en ? e : z; }, S = T.state(), c = T.kinds(S).c, back = document.activeElement;
    // e = what the reader has set so far: k → { n: the amount as typed, off: 仅复习, own: 自定义 open }. Nothing is saved before 保存计划.
    var G = T.goal(S), e = {}, was, M = null, bad = false;
    var NM = { w: { h: t('每日新学单词', 'New words a day'), u: t('个', ''), z: '单词', en: 'words', out: t('已学完全部新词。', 'You have started every new word.') },
      g: { h: c ? t('每日新学语法卡', 'New grammar cards a day') : t('每日新学语法点', 'New grammar points a day'), u: c ? t('张', '') : t('个', ''), z: c ? '语法卡' : '语法点', en: c ? 'grammar cards' : 'grammar points', out: t(c ? '已学完全部语法卡。' : '已学完全部语法点。', 'You have started all of the grammar.') } };
    function take(g) { e = { ld: g.ld, w: { n: String(g.w), off: g.wp, own: SET.w.xs.indexOf(g.w) < 0 }, g: { n: String(g.g), off: g.gp, own: SET.g.xs.indexOf(g.g) < 0 } }; }
    function ok(k) { return e[k].off || (/^\d{1,3}$/.test(e[k].n) && +e[k].n >= 1 && +e[k].n <= SET[k].max); }
    function goalNow() { return { w: ok('w') && +e.w.n ? +e.w.n : G.w, g: ok('g') && +e.g.n ? +e.g.n : G.g, wp: e.w.off, gp: e.g.off, ld: e.ld }; }
    function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
    // The exam: what is said about it at the top, and, with one ahead at this level, the advice at the foot.
    var X = T.exam(S), own = X.lv === lv, ex = own && X.st === 'ahead', AM = null, nm = { w: t('单词', 'words'), g: c ? t('语法卡', 'grammar cards') : t('语法', 'grammar points') };
    function exName() { var m = X.at.getMonth() + 1, y = X.at.getFullYear(); return t(y + ' 年 ' + m + ' 月', (m === 7 ? 'July ' : 'December ') + y); }
    function exDay() { var m = X.at.getMonth() + 1, d = X.at.getDate(); return t(m + ' 月 ' + d + ' 日', (m === 7 ? 'July ' : 'December ') + d); }
    function dn(n) { return t(n + ' 天', n + ' day' + (n === 1 ? '' : 's')); }
    function amt(k, n) { return en ? n + ' ' + (n === 1 ? nm[k].replace(/s$/, '') : nm[k]) : nm[k] + ' ' + n + ' ' + NM[k].u; }
    function examLink() { return !T.studied(S) && !o.exam ? '' : '<button type="button" class="pl-lk" data-a="exam">' + (X.st === 'over' ? t('更新考试目标', 'Choose the next exam') : t('设置考试目标，获取每日学习建议', 'Set your exam to get a daily amount')) + ' →</button>'; }
    function headHtml() {
      if (ex) return '<div class="pl-ex"><div><span>' + t('目标考试', 'Exam') + '&ensp;<b>' + exName() + '</b> <small>' + (X.sure ? '' : t('预计 ', 'expected ')) + exDay() + '</small></span><span class="pl-cd">' + t('还有 <b>' + X.days + '</b> 天', '<b>' + X.days + '</b> day' + (X.days === 1 ? '' : 's') + ' left') + '</span></div>' +
        '<div class="pl-ld"><label for="pl-lds">' + t('希望提前', 'Finish') + '</label><select id="pl-lds"></select><span>' + t('学完新内容', 'before the exam') + '</span></div><p class="pl-ho" aria-live="polite"></p></div>';
      var pace = '<p class="pl-mut">' + t('根据自己的节奏，安排每天的学习量。', 'Set how much to learn each day, at your own pace.') + '</p>', say = function (s) { return '<p class="pl-mut pl-say">' + s + '</p>'; };
      return X.st === 'over' ? say(t('本次考试已结束，可更新考试目标。', 'That exam is over. You can choose the next one.')) + examLink() :
        X.st === 'none' || X.st === 'bad' ? pace + examLink() :
        !own ? say(t('当前备考目标为 ' + X.lv + '，以下为 ' + lv + ' 的学习计划。', 'Your exam is ' + X.lv + '. This is your ' + lv + ' plan.')) : say(t('今天就是考试的日子，加油！', 'The exam is today. Good luck!'));
    }
    // What the amounts lead to: one sentence, one line under it, at most one thing to press.
    function verdict(A) {
      var big = function (s, warm) { return '<p class="pl-big' + (warm ? ' pl-warm' : '') + '">' + s + '</p>'; }, p = function (s, cl) { return s ? '<p class="' + (cl || 'pl-mut') + '">' + s + '</p>' : ''; }, btn = function (a, s) { return '<button type="button" class="pl-lk" data-a="' + a + '">' + s + ' →</button>'; };
      var P = A.plan.paused, on = A.on || [], st = A.state, low = on.filter(function (k) { return A[k].short && A[k].need; }), over = on.filter(function (k) { return A[k].need == null; });
      var held = function (k) { return t(nm[k].replace('语法', c ? '语法' : '语法点') + '新学已暂停', 'New ' + nm[k] + ' are paused'); };
      if (st === 'loading') return p(t('暂时无法准确预计完成时间。', 'The finish date can’t be worked out right now.'));
      if (st === 'none') return p(t('当前级别暂无可学习内容。', 'Nothing to learn at this level yet.'));
      if (st === 'done') return big(t('已完成全部新内容学习', 'You have finished the new material')) + p(t('接下来可以集中复习，结合综合练习和模拟考试进行巩固。', 'From here on: reviews, mixed practice and mock tests.'));
      if (st === 'paused') return big(P.length > 1 || ['w', 'g'].some(function (k) { return A.plan[k].st === 'empty'; }) ? t('新内容学习已暂停', 'New ones are paused') : held(P[0])) + p(t('系统将继续安排到期复习。', 'What falls due still comes back for review.')) + btn('resume', t('恢复新学计划', 'Start new ones again'));
      // One of the two paused: the day is of the other only, and says so.
      var note = P.length ? p(t(held(P[0]) + '，以下预计时间仅包含' + (on[0] === 'g' && !c ? '语法点' : nm[on[0]]) + '。', held(P[0]) + '; this is about ' + nm[on[0]] + ' only.')) : '', what = P.length ? t(on[0] === 'g' && !c ? '语法点' : nm[on[0]], 'the ' + nm[on[0]]) : t('新内容', 'the new material');
      var min = function (w) { var xs = on.filter(function (k) { return A[k].need; }).map(function (k) { return amt(k, A[k].need); }); return xs.length ? p(w + xs.join(' · '), 'pl-mut pl-min') : ''; };
      if (st === 'unsure') return note + big(t('暂时无法准确预计完成日期', 'The finish date can’t be worked out exactly today')) + p(t('今天在别的设备上也学过单词，这里不知道学了几个。', 'You also studied words on another device today, and the number isn’t known here.')) + min(t('估算每天大约需要：', 'A rough daily amount: '));
      var aim = A.eff === 1 ? t('在考试前一天学完', '') : t('为考前复习预留 ' + A.eff + ' 天', '');
      if (st === 'ok') return note + big(t('预计考前 <b>' + A.gap + ' 天</b>学完' + what, 'You’ll finish ' + what + ' <b>' + dn(A.gap) + '</b> before the exam')) +
        p(A.gap >= 14 ? t('按当前计划，可以为考前复习留出充足时间。', 'This plan leaves plenty of time for review before the exam.') : t('按当前计划，可以在希望的日期之前学完。', 'This plan gets you there by the day you wished for.')) + min(t('每日最低建议：', 'Fewest a day that would do: '));
      if (st === 'limit') {
        var k = over[0], ks = low;
        return note + big(A.eff === 1 ? t('按当前剩余时间，较难在考前学完', 'It will be hard to finish before the exam') : t('按当前剩余时间，较难提前 ' + A.eff + ' 天学完', 'It will be hard to finish ' + A.eff + ' days early'), 1) +
          p(A.eff === 1 ? t('可以先学最需要的，根据自己的节奏继续学习。', 'Take what you need most first, and go on at your own pace.') : t('可以减少预留的复习天数，或根据自己的节奏继续学习。', 'You can leave fewer days for review, or go on at your own pace.')) +
          p(t('每天最多学习 ' + SET[k].max + (k === 'w' ? ' 个新词' : ' ' + NM.g.u + NM.g.z) + '，预计仍需 ' + A[k].most + ' 个学习日。', 'At the most, ' + SET[k].max + ' ' + nm[k] + ' a day, it still takes ' + A[k].most + ' study day' + (A[k].most === 1 ? '' : 's') + '.')) + (ks.length ? btn('adopt', t(nm[low[0]] + '调整为每天 ' + A[low[0]].need + ' ' + NM[low[0]].u, 'Make it ' + amt(low[0], A[low[0]].need) + ' a day')) : '');
      }
      if (low.length > 1) return big(t('当前学习量可能无法按计划完成', 'These amounts may not get you there in time'), 1) + '<dl class="pl-rows">' + low.map(function (k) { return '<dt>' + nm[k] + '</dt><dd>' + e[k].n + ' ' + NM[k].u + ' → <b>' + A[k].need + '</b> ' + NM[k].u + '</dd>'; }).join('') + '</dl>' + btn('adopt', t('采用建议数量', 'Use these amounts'));
      var z = low[0], n = A[z].need, more = n - e[z].n, gap = Math.abs(A.gap), one = function (n) { return z === 'w' ? (n === 1 ? 'word' : 'words') : c ? (n === 1 ? 'grammar card' : 'grammar cards') : (n === 1 ? 'grammar point' : 'grammar points'); };
      if (st === 'short') return note + big(t('预计考前 <b class="pl-warm">' + A.gap + ' 天</b>学完' + what, 'You’ll finish ' + what + ' <b class="pl-warm">' + dn(A.gap) + '</b> before the exam')) +
        p(t('每天多学 ' + more + ' ' + NM[z].u + (z === 'w' ? '单词' : NM.g.z) + '，即可' + aim + '。', more + ' more ' + one(more) + ' a day ' + (A.eff === 1 ? 'gets you there the day before the exam.' : 'leaves ' + A.eff + ' days for review.'))) + btn('adopt', t('调整为每天 ' + n + ' ' + NM[z].u, 'Make it ' + n + ' a day'));
      return note + big(A.gap ? t('预计考试后 ' + gap + ' 天学完' + what, 'You’ll finish ' + what + ' ' + dn(gap) + ' after the exam') : t('预计考试当天学完' + what, 'You’ll finish ' + what + ' on the day of the exam'), 1) +
        p(t('建议将每日' + (z === 'w' ? '新词' : '新学' + NM.g.z) + '调整为 ' + n + ' ' + NM[z].u + '，以便' + (A.eff === 1 ? '在考试前一天' : '在考前 ' + A.eff + ' 天') + '完成新学。', n + ' ' + one(n) + ' a day would get you there ' + (A.eff === 1 ? 'the day before the exam.' : A.eff + ' days before the exam.'))) + btn('adopt', t('采用建议数量', 'Use this amount'));
    }
    // on = a full date with the year; short = without it unless it is another year
    function date(f, full) {
      if (f.off === 0) return t('今天', 'today'); if (f.off === 1) return t('明天', 'tomorrow');
      var d = f.at, y = full || (ex ? d > X.at || f.off > 300 : d.getFullYear() !== new Date().getFullYear());   // with an exam ahead: only where the year could be mistaken
      return en ? 'on ' + d.toLocaleDateString('en-US', y ? { month: 'long', day: 'numeric', year: 'numeric' } : { month: 'long', day: 'numeric' }) : (y ? ' ' + d.getFullYear() + ' 年' : '') + ' ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
    }
    function line(k, f) {
      var left = t('剩余 ' + num(f.R) + ' ' + NM[k].u, num(f.R) + ' left') + ' · ', days = t('约' + (f.st === 'about' ? '需' : '') + ' ' + num(f.days) + ' 个学习日', 'about ' + num(f.days) + ' study day' + (f.days === 1 ? '' : 's'));
      return f.st === 'empty' ? t('当前级别暂无可学习内容。', 'Nothing to learn at this level yet.') : f.st === 'done' ? NM[k].out : f.st === 'paused' ? t('已暂停新学，到期内容仍会正常安排复习。', 'New ones are paused; what falls due still comes back for review.') :
        f.st === 'about' ? left + days : f.st === 'unknown' ? t('暂时无法准确预计完成时间。', 'The finish date can’t be worked out right now.') :
        left + t('预计' + date(f) + '学完', 'done ' + date(f)) + (ex || f.off < 2 ? '' : t('（' + days + '）', ' (' + days + ')'));
    }
    function sum(A) {
      var nz = function (ks) { return ks.map(function (k) { return NM[k].z; }).join('和'); }, ne = function (ks) { return ks.map(function (k) { return NM[k].en; }).join(' and '); }, P = A.paused, on = P.length ? A.on : ['w', 'g'].filter(function (k) { return A[k].st !== 'empty'; });
      var held = P.length ? t(nz(P) + '已暂停新学，未计入。', ' New ' + ne(P) + ' are paused and not counted.') : '';
      if (A.st === 'empty') return t('当前级别暂无可学习内容。', 'Nothing to learn at this level yet.');
      if (A.st === 'done') return t(lv + ' ' + nz(on) + '已全部完成首次学习。', 'You have started all ' + lv + ' ' + ne(on) + '.');
      if (A.st === 'paused') return P.length > 1 ? t(nz(P) + '都已暂停新学，暂不预计完成时间。', 'New ' + ne(P) + ' are paused, so there is no finish date.') : t(nz(P) + '已暂停新学，暂不预计完成时间。', 'New ' + ne(P) + ' are paused, so there is no finish date.');
      if (A.st === 'unknown') return t('暂时无法准确预计完成时间。', 'The finish date can’t be worked out right now.');
      return t('预计<b>' + date(A, true) + '</b>学完 ' + lv + ' ' + nz(on) + '。', 'You will have started all ' + lv + ' ' + ne(on) + ' <b>' + date(A, true) + '</b>.') + held;
    }
    function field(k) {
      var x = SET[k], opt = function (v, s) { return '<label><input type="radio" name="pl-' + k + '" value="' + v + '"><span>' + s + '</span></label>'; };
      return '<fieldset class="pl-f" data-k="' + k + '"><legend><span>' + NM[k].h + '</span><span class="pl-v"></span></legend><div class="pl-o">' + opt('off', t('仅复习', 'Review only')) + x.xs.map(function (n) { return opt(n, n); }).join('') + opt('own', t('自定义', 'Custom')) + '</div>' +
        '<div class="pl-n" hidden><button type="button" data-d="-1" aria-label="' + t('减 1', 'One less') + '">−</button><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="' + NM[k].h + '" aria-describedby="pl-e-' + k + '"><button type="button" data-d="1" aria-label="' + t('加 1', 'One more') + '">+</button><span>' + NM[k].u + '</span></div>' +
        '<p class="pl-e" id="pl-e-' + k + '" role="alert"></p><p class="pl-r" aria-live="polite"></p></fieldset>';
    }
    if (!document.getElementById('pl-css')) { var st = document.createElement('style'); st.id = 'pl-css'; st.textContent = CSS; document.head.appendChild(st); }
    box = document.createElement('div'); box.className = 'pl-bg';
    box.innerHTML = '<div class="pl" role="dialog" aria-modal="true" aria-labelledby="pl-t" tabindex="-1"><div class="pl-h"><h2 id="pl-t">' + t('学习计划', 'Study plan') + '</h2><span class="pl-lv">' + lv + '</span><button type="button" class="pl-x" data-a="x" aria-label="' + t('关闭', 'Close') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="pl-b">' + headHtml() + field('w') + field('g') +
      '<div class="pl-all">' + (ex ? '<div class="pl-sum" aria-live="polite"></div>' : '<h3>' + t('预计完成时间', 'Expected finish') + '</h3><p class="pl-sum" aria-live="polite"></p>') +
      '<p class="pl-mut pl-foot">' + (ex && !X.sure ? t('按预计考试日期和每天完成学习目标估算，实际进度可能有所变化。', 'An estimate: for the expected exam date, and as if you meet the amounts every day.') : t('按每天完成学习目标估算，实际进度可能有所变化。', 'An estimate, as if you meet the amounts every day.')) + '</p><p class="pl-mut">' + t('复习由系统自动安排，不占用每日新学数量。各级别共用每日目标，学习进度分别记录。', 'Reviews are planned for you and don’t use up these amounts. All levels share the amounts; progress is kept for each level.') + '</p></div></div>' +
      '<div class="pl-a"><p class="pl-err" role="alert"></p><button type="button" class="pl-rs" data-a="reset">' + t('恢复默认', 'Reset') + '</button><button type="button" data-a="x">' + t('取消', 'Cancel') + '</button><button type="button" class="pl-ok" data-a="save">' + t('保存计划', 'Save plan') + '</button></div></div>';
    var dlg = box.firstChild, q = function (s, r) { return (r || box).querySelector(s); };
    function draw() {
      var g = goalNow(), A = M ? T.outlook(lv, g, M) : null, valid = ok('w') && ok('g');
      AM = ex && M ? T.aim(lv, g, M) : null;
      if (ex) {
        var L = T.aim(lv, g, null), sl = q('#pl-lds'), h = L.leads.map(function (n) { return '<option value="' + n + '">' + (n === 1 ? t('考试前一天', 'the day before') : t(n + ' 天', n + ' days')) + '</option>'; }).join('');
        if (sl._h !== h) { sl._h = h; sl.innerHTML = h; }
        sl.value = L.eff; q('.pl-ld label').textContent = L.eff === 1 ? t('希望在', 'Finish') : t('希望提前', 'Finish');
        q('.pl-ld span').textContent = L.eff === 1 ? t('学完新内容', 'the exam') : t('学完新内容', 'before the exam');
        q('.pl-ho').textContent = L.eff === L.lead ? '' : t('距离考试只有 ' + X.days + ' 天，暂按' + (L.eff === 1 ? '考试前一天' : '提前 ' + L.eff + ' 天') + '计算，你设的 ' + L.lead + ' 天会保留。', dn(X.days).replace(/^/, 'Only ') + ' to the exam: for now it counts with ' + dn(L.eff) + '. Your setting is kept.');
      }
      ['w', 'g'].forEach(function (k) {
        var f = q('[data-k="' + k + '"]'), x = e[k], good = ok(k), inp = q('.pl-n input', f);
        q('input[value="' + (x.off ? 'off' : x.own ? 'own' : x.n) + '"]', f).checked = true;
        q('.pl-n', f).hidden = x.off || !x.own;
        if (inp.value !== x.n) inp.value = x.n;
        inp.setAttribute('aria-invalid', !good);
        q('[data-d="-1"]', f).disabled = good && +x.n <= 1; q('[data-d="1"]', f).disabled = good && +x.n >= SET[k].max;
        q('.pl-v', f).textContent = x.off ? t('仅复习', 'Review only') : good ? +x.n + ' ' + NM[k].u : '–';
        q('.pl-e', f).textContent = good ? '' : t('请输入 1～' + SET[k].max + ' 的整数', 'Enter a whole number from 1 to ' + SET[k].max);
        q('.pl-r', f).innerHTML = !good ? '' : A ? line(k, A[k]) : bad ? t('暂时无法准确预计完成时间。', 'The finish date can’t be worked out right now.') : '<span class="pl-sk"></span>';
      });
      q('.pl-sum').innerHTML = !valid ? '–' : A ? (ex ? verdict(AM) : sum(A)) : bad ? t('暂时无法准确预计完成时间。', 'The finish date can’t be worked out right now.') : '<span class="pl-sk"></span>';
      q('.pl-ok').disabled = !valid;
    }
    function close(how) {
      if (how) ev('plan_cancel', { ch: JSON.stringify(e) === was ? 0 : 1 });
      document.removeEventListener('keydown', keys, true); if (vv) { vv.removeEventListener('resize', kb); vv.removeEventListener('scroll', kb); }
      document.documentElement.style.overflow = lock; box.remove(); box = null;
      if (o.focus) back = document.querySelector(o.focus) || back;
      if (back && back.isConnected) back.focus({ preventScroll: true });
    }
    function save() {
      if (!ok('w') || !ok('g')) return;
      var g = goalNow();
      if (!T.setGoal(g)) { q('.pl-err').textContent = t('没有保存成功，你的修改还在，请再试一次。', 'It wasn’t saved. Your changes are still here; please try again.'); q('.pl-ok').textContent = t('重试', 'Try again'); return; }
      ev('plan_save', { from: o.from, lv: lv, w: g.w, g: g.g, wp: g.wp ? 1 : 0, gp: g.gp ? 1 : 0, ld: g.ld, st: AM ? AM.state : X.st });
      if (o.done) o.done();
      close(); toast(t('学习计划已更新', 'Study plan updated'));
    }
    function keys(x) {
      if (x.key === 'Escape') { x.preventDefault(); x.stopPropagation(); return close(1); }
      if (x.key === 'Enter' && x.target.matches && x.target.matches('.pl input')) { x.preventDefault(); return save(); }
      if (x.key === 'Tab') {
        var xs = [].filter.call(dlg.querySelectorAll('button,input,select'), function (b) { return !b.disabled && b.offsetParent && (b.type !== 'radio' || b.checked); }), a = xs[0], z = xs[xs.length - 1], at = document.activeElement;
        if (x.shiftKey && (at === a || at === dlg)) { x.preventDefault(); z.focus(); } else if (!x.shiftKey && at === z) { x.preventDefault(); a.focus(); }
      }
      x.stopPropagation();   // the page's own shortcuts stay out of it
    }
    // A phone's keyboard covers the page's foot: the sheet stands on top of it.
    var vv = window.visualViewport;
    function kb() { if (box) box.style.setProperty('--pl-kb', Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) + 'px'); }
    box.addEventListener('pointerdown', function (x) { box._down = x.target === box; });
    box.addEventListener('click', function (x) {
      if (x.target === box) { if (box._down) close(1); return; }
      var b = x.target.closest('button'); if (!b) return;
      var a = b.getAttribute('data-a'), d = +b.getAttribute('data-d'), f = b.closest('[data-k]');
      if (a === 'x') close(1);
      else if (a === 'save') save();
      else if (a === 'reset') { take(T.DEF); ev('plan_reset', {}); draw(); }
      else if (a === 'adopt') {   // only what is too small goes up; nothing is saved yet
        ev('plan_adopt', { st: AM.state, w: AM.w && AM.w.short ? AM.w.need : 0, g: AM.g && AM.g.short ? AM.g.need : 0 });
        ['w', 'g'].forEach(function (k) { if (AM[k] && AM[k].short && AM[k].need) { e[k].n = String(AM[k].need); e[k].own = SET[k].xs.indexOf(AM[k].need) < 0; } });
        draw(); dlg.focus({ preventScroll: true });
      }
      else if (a === 'resume') { ev('plan_resume', {}); AM.plan.paused.forEach(function (k) { e[k].off = false; }); draw(); dlg.focus({ preventScroll: true }); }
      else if (a === 'exam') {
        if (JSON.stringify(e) !== was) { q('.pl-err').textContent = t('有修改还没保存：先保存或取消，再去设置考试目标。', 'You have changes that aren’t saved: save or cancel them first, then set your exam.'); return; }
        ev('plan_exam', { from: o.from }); if (!o.exam) { location.href = (en ? '/' : '/zh/') + '#goal'; return; }
        close(); o.exam();
      }
      else if (d) { var k = f.getAttribute('data-k'), n = parseInt(e[k].n, 10); e[k].n = String(Math.min(SET[k].max, Math.max(1, (isNaN(n) ? 0 : n) + d))); draw(); }
    });
    box.addEventListener('change', function (x) {
      if (x.target.id === 'pl-lds') { e.ld = +x.target.value; ev('plan_lead', { ld: e.ld }); return draw(); }
      if (x.target.type !== 'radio') return;
      var k = x.target.closest('[data-k]').getAttribute('data-k'), v = x.target.value;
      if (!ok(k)) e[k].n = String(G[k]);
      e[k].off = v === 'off';
      if (v === 'own') e[k].own = true; else if (v !== 'off') { e[k].own = false; e[k].n = v; }
      draw();
    });
    box.addEventListener('input', function (x) { if (x.target.type === 'text') { e[x.target.closest('[data-k]').getAttribute('data-k')].n = x.target.value.trim(); draw(); } });
    box.addEventListener('focusin', function (x) { if (x.target.type === 'text' && window.innerWidth <= 600) setTimeout(function () { if (box && document.activeElement === x.target) x.target.scrollIntoView({ block: 'center' }); }, 350); });   // clear of the keyboard
    take(G); was = JSON.stringify(e);
    var lock = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(box); draw(); dlg.focus({ preventScroll: true });
    document.addEventListener('keydown', keys, true);
    if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); kb(); }
    ev('plan_open', { from: o.from, lv: lv, st: X.st === 'ahead' && !own ? 'other' : X.st });
    // What is left can only be said from the level's own word list and the cards' index.
    var u = '/quiz/' + lv.toLowerCase() + '-wl.zh.json', mine = box;
    Promise.all([WL[lv] || fetch(u).then(function (r) { if (r.status === 404) return {}; if (!r.ok) throw 0; return r.json(); }).then(function (d) { return (WL[lv] = d); }), T.cards() ? 0 : T.load(null, o.index)])
      .then(function (r) { M = { ids: r[0] }; }, function () { bad = true; }).then(function () { if (box === mine) draw(); });
  }
  return { open: open };
})();
