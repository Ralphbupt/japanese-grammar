/* 学习计划 (aileen, Phase 5.3.3-B1, 2026-12-24): the one dialog for how many new words and grammar cards a day, or none
 * (仅复习), with the day the level's new ones run out. Opened from 今日学习 on the home page, the word pages and the cards
 * pages; loaded on the first use (plan.js?v=). It draws and asks only: the settings (goal(), setGoal()), what is left
 * (outlook()) and the dates (forecast()) are in site/today.js, for any level.
 * jpPlan.open({ lv: 'N2', en, index: address of the cards' index, from: home | words | cards, done: f })
 * GA: plan_open {from, lv} / plan_save {from, lv, w, g, wp, gp} / plan_reset / plan_cancel {ch: something had been changed}. */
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
    '.pl-sk{display:inline-block;width:13rem;max-width:80%;height:13px;border-radius:6px;background:var(--chip-bg,var(--border));vertical-align:middle}' +
    '.pl-a{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:14px 24px;border-top:1px solid var(--border)}.pl-a button{min-height:44px;padding:0 16px;border:1px solid var(--border);border-radius:8px;background:none;color:var(--text);font:inherit;font-size:15px;cursor:pointer}.pl-a button:hover{border-color:var(--ui)}' +
    '.pl-a .pl-rs{margin-right:auto;padding:0;border-color:transparent!important;color:var(--text-muted)}.pl-a .pl-rs:hover{color:var(--ui)}.pl-a .pl-ok{border-color:var(--ui);background:var(--ui);color:var(--ui-on,#fff);font-weight:600}.pl-a .pl-ok:disabled{opacity:.45;cursor:default}' +
    '.pl-err{flex:1 0 100%;margin:0;color:var(--accent);font-size:13px}.pl-err:empty{display:none}' +
    '.pl-toast{position:fixed;left:50%;bottom:calc(2rem + env(safe-area-inset-bottom));z-index:401;transform:translateX(-50%);padding:10px 18px;border-radius:8px;background:var(--text);color:var(--bg);font-size:14px;white-space:nowrap}' +
    '@media(max-width:600px){.pl-bg{place-items:end stretch;padding:0;bottom:var(--pl-kb,0px)}.pl{max-width:none;max-height:min(90dvh,100%);border-radius:16px 16px 0 0}.pl-h{padding:16px 10px 0 20px}.pl-b{padding:4px 20px 18px}.pl-o{grid-template-columns:repeat(3,minmax(0,1fr))}.pl-o span{min-height:44px}.pl-a{padding:12px 20px calc(12px + env(safe-area-inset-bottom))}.pl-a .pl-ok{flex:1}}';

  function ev(n, p) { if (window.gaEvent) window.gaEvent(n, p); }
  function toast(s) { var d = document.createElement('div'); d.className = 'pl-toast'; d.setAttribute('role', 'status'); document.body.appendChild(d); d.textContent = s; setTimeout(function () { d.remove(); }, 2600); }

  function open(o) {
    if (box) return;
    var en = !!o.en, lv = o.lv, t = function (z, e) { return en ? e : z; }, S = T.state(), c = T.kinds(S).c, back = document.activeElement;
    // e = what the reader has set so far: k → { n: the amount as typed, off: 仅复习, own: 自定义 open }. Nothing is saved before 保存计划.
    var G = T.goal(S), e = {}, was, M = null, bad = false;
    var NM = { w: { h: t('每日新学单词', 'New words a day'), u: t('个', ''), z: '单词', en: 'words', out: t('已学完全部新词。', 'You have started every new word.') },
      g: { h: c ? t('每日新学语法卡', 'New grammar cards a day') : t('每日新学语法点', 'New grammar points a day'), u: c ? t('张', '') : t('个', ''), z: c ? '语法卡' : '语法点', en: c ? 'grammar cards' : 'grammar points', out: t(c ? '已学完全部语法卡。' : '已学完全部语法点。', 'You have started all of the grammar.') } };
    function take(g) { e = { w: { n: String(g.w), off: g.wp, own: SET.w.xs.indexOf(g.w) < 0 }, g: { n: String(g.g), off: g.gp, own: SET.g.xs.indexOf(g.g) < 0 } }; }
    function ok(k) { return e[k].off || (/^\d{1,3}$/.test(e[k].n) && +e[k].n >= 1 && +e[k].n <= SET[k].max); }
    function goalNow() { return { w: ok('w') && +e.w.n ? +e.w.n : G.w, g: ok('g') && +e.g.n ? +e.g.n : G.g, wp: e.w.off, gp: e.g.off }; }
    function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
    // on = a full date with the year; short = without it unless it is another year
    function date(f, full) {
      if (f.off === 0) return t('今天', 'today'); if (f.off === 1) return t('明天', 'tomorrow');
      var d = f.at, y = full || d.getFullYear() !== new Date().getFullYear();
      return en ? 'on ' + d.toLocaleDateString('en-US', y ? { month: 'long', day: 'numeric', year: 'numeric' } : { month: 'long', day: 'numeric' }) : (y ? ' ' + d.getFullYear() + ' 年' : '') + ' ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
    }
    function line(k, f) {
      var left = t('剩余 ' + num(f.R) + ' ' + NM[k].u, num(f.R) + ' left') + ' · ', days = t('约' + (f.st === 'about' ? '需' : '') + ' ' + num(f.days) + ' 个学习日', 'about ' + num(f.days) + ' study day' + (f.days === 1 ? '' : 's'));
      return f.st === 'empty' ? t('当前级别暂无可学习内容。', 'Nothing to learn at this level yet.') : f.st === 'done' ? NM[k].out : f.st === 'paused' ? t('已暂停新学，到期内容仍会正常安排复习。', 'New ones are paused; what falls due still comes back for review.') :
        f.st === 'about' ? left + days : f.st === 'unknown' ? t('暂时无法准确预计完成时间。', 'The finish date can’t be worked out right now.') :
        left + t('预计' + date(f) + '学完', 'done ' + date(f)) + (f.off < 2 ? '' : t('（' + days + '）', ' (' + days + ')'));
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
      '<div class="pl-b"><p class="pl-mut">' + t('根据自己的节奏，安排每天的学习量。', 'Set how much to learn each day, at your own pace.') + '</p>' + field('w') + field('g') +
      '<div class="pl-all"><h3>' + t('预计完成时间', 'Expected finish') + '</h3><p class="pl-sum" aria-live="polite"></p><p class="pl-mut">' + t('按每天完成学习目标计算，实际进度会随学习情况变化。复习由系统另外安排，不占用每日新学数量。', 'Worked out as if you meet the amounts every day; the real date moves with you. Reviews are planned separately and don’t use up these amounts.') + '</p><p class="pl-mut">' + t('各级别共用每日目标，学习进度分别记录。', 'All levels share these amounts; progress is kept for each level.') + '</p></div></div>' +
      '<div class="pl-a"><p class="pl-err" role="alert"></p><button type="button" class="pl-rs" data-a="reset">' + t('恢复默认', 'Reset') + '</button><button type="button" data-a="x">' + t('取消', 'Cancel') + '</button><button type="button" class="pl-ok" data-a="save">' + t('保存计划', 'Save plan') + '</button></div></div>';
    var dlg = box.firstChild, q = function (s, r) { return (r || box).querySelector(s); };
    function draw() {
      var g = goalNow(), A = M ? T.outlook(lv, g, M) : null, valid = ok('w') && ok('g');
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
      q('.pl-sum').innerHTML = !valid ? '–' : A ? sum(A) : bad ? t('暂时无法准确预计完成时间。', 'The finish date can’t be worked out right now.') : '<span class="pl-sk"></span>';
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
      ev('plan_save', { from: o.from, lv: lv, w: g.w, g: g.g, wp: g.wp ? 1 : 0, gp: g.gp ? 1 : 0 });
      if (o.done) o.done();
      close(); toast(t('学习计划已更新', 'Study plan updated'));
    }
    function keys(x) {
      if (x.key === 'Escape') { x.preventDefault(); x.stopPropagation(); return close(1); }
      if (x.key === 'Enter' && x.target.matches && x.target.matches('.pl input')) { x.preventDefault(); return save(); }
      if (x.key === 'Tab') {
        var xs = [].filter.call(dlg.querySelectorAll('button,input'), function (b) { return !b.disabled && b.offsetParent && (b.type !== 'radio' || b.checked); }), a = xs[0], z = xs[xs.length - 1], at = document.activeElement;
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
      else if (d) { var k = f.getAttribute('data-k'), n = parseInt(e[k].n, 10); e[k].n = String(Math.min(SET[k].max, Math.max(1, (isNaN(n) ? 0 : n) + d))); draw(); }
    });
    box.addEventListener('change', function (x) {
      if (x.target.type !== 'radio') return;
      var k = x.target.closest('[data-k]').getAttribute('data-k'), v = x.target.value;
      if (!ok(k)) e[k].n = String(G[k]);
      e[k].off = v === 'off';
      if (v === 'own') e[k].own = true; else if (v !== 'off') { e[k].own = false; e[k].n = v; }
      draw();
    });
    box.addEventListener('input', function (x) { if (x.target.type === 'text') { e[x.target.closest('[data-k]').getAttribute('data-k')].n = x.target.value.trim(); draw(); } });
    take(G); was = JSON.stringify(e);
    var lock = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(box); draw(); dlg.focus({ preventScroll: true });
    document.addEventListener('keydown', keys, true);
    if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); kb(); }
    ev('plan_open', { from: o.from, lv: lv });
    // What is left can only be said from the level's own word list and the cards' index.
    var u = '/quiz/' + lv.toLowerCase() + '-wl.zh.json', mine = box;
    Promise.all([WL[lv] || fetch(u).then(function (r) { if (r.status === 404) return {}; if (!r.ok) throw 0; return r.json(); }).then(function (d) { return (WL[lv] = d); }), T.cards() ? 0 : T.load(null, o.index)])
      .then(function (r) { M = { ids: r[0] }; }, function () { bad = true; }).then(function () { if (box === mine) draw(); });
  }
  return { open: open };
})();
