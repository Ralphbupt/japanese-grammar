/* /team/ — 组队打卡 (2026-12-27): 2 to 5 readers who see each other's check-ins. The account server keeps the team
 * (worker/src/account/team.js) and reads the days from the members' synced progress, so a check-in made anywhere counts; the
 * reader's own row is drawn from this browser and is right at once. Ways in: a friend's team code, typed here
 * or in the link /team/#j=<code> (behind the #, so it is in no server's log and no statistics), and 帮我找队友: the server puts the
 * reader into a team of the same level with a place free. No list of teams, no messages. A nudge (not checked in yet) or a cheer (checked in), one
 * of each a day, is seen on the other's home page and here, never mailed.
 * jp_team = what the home page says about the team { name, on: teammates checked in, n: members, run, nudges, cheers, d, at } (this browser).
 * GA team_view {st, n}, team_make, team_join, team_match {lv, n, again}, team_code_typed, team_invite {how: copy | open | send | save | text | more}, team_nudge {k: nudge | cheer}, team_leave, account_prompt {from: team}. */
(function () {
  var app = document.getElementById('tm-app'), T = window.jpToday; if (!app) return;
  var EN = (document.documentElement.lang || '').indexOf('zh') !== 0, D = null, nudges = [], cheers = [], inv = null, st = 'wait', fresh = false, open = {}, said = '', busy = false, asked = '', viewed = '', at = '';      // at: the card whose button was pressed, where an answer is told
  function t(z, e) { return EN ? e : z; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ev(n, p) { if (window.gaEvent) window.gaEvent(n, p || {}); }
  function code() { var m = /[#&]j=([\w-]{8,9})(?:&|$)/.exec(location.hash); return m ? plain(m[1]) : ''; }
  function plain(s) { return String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function show(c) { return c.slice(0, 4) + '-' + c.slice(4); }
  function signed() { return !!(window.jpAccount && window.jpAccount.email()); }
  function today() { return T.stamp().week[6].d; }
  function nm(n) { return /^N[1-5]$/.test(n) ? t(n + ' 小队', n + ' team') : n; }      // a team the server put together has its level for a name
  function days(n) { return EN ? n + (n === 1 ? ' day' : ' days') : n + ' 天'; }
  var WHY = {
    'name-empty': ['给小队起个名字', 'Give the team a name'], 'nick-empty': ['写上你的昵称', 'Enter your nickname'], 'name-long': ['名字最多 16 个字', 'At most 16 characters'], 'nick-long': ['昵称最多 16 个字', 'At most 16 characters'],
    'name-no': ['换一个名字吧，不能有网址或不合适的词', 'Please choose another name: no web addresses or offensive words'], 'nick-no': ['换一个昵称吧，不能有网址或不合适的词', 'Please choose another nickname: no web addresses or offensive words'],
    full: ['这个小队已经满 5 人了', 'This team already has 5 people'], 'no-invite': ['没有这个组队码，可能打错了，或者已经换了新的', 'No team has this code. It may be mistyped, or changed since.'],
    'in-team': ['你已经在一个小队里了，退出以后才能加入别的', 'You are in a team already. Leave it before joining another.'], 'no-team': ['你已经不在这个小队里了', 'You are not in this team any more'], 'no-member': ['TA 已经不在小队里了', 'They are not in the team any more'],
  };
  function why(e) { var w = WHY[e.code]; return w ? t(w[0], w[1]) : e.status === 503 ? t('组队还没开放，过几天再来看看', 'Teams are not open yet. Come back in a few days.') : e.status === 401 ? t('登录过期了，请重新登录', 'Please sign in again') : t('没连上服务器，稍后再试', 'Could not reach the server. Try again in a moment.'); }
  function take(r) {
    D = r.team; nudges = r.nudges || []; cheers = r.cheers || []; st = 'ok';
    try {
      if (D) localStorage.setItem('jp_team', JSON.stringify({ name: D.name, on: D.members.filter(function (m) { return m.on && !m.me; }).length, n: D.members.length, run: D.run, nudges: nudges, cheers: cheers, d: today(), at: Date.now() }));
      else localStorage.removeItem('jp_team');
    } catch (e) {}
  }
  function load() {
    var c = code(), A = window.jpAccount, ask = c && c !== asked ? A.call('GET', '/team/invite?c=' + c).then(function (r) { inv = r; }, function (e) { inv = { bad: why(e) }; }).then(function () { asked = c; }) : Promise.resolve();
    if (!c) inv = null;
    return ask.then(function () { return signed() ? A.call('GET', '/team?d=' + today()).then(take) : void (st = 'out', D = null); })
      .catch(function (e) { if (e.status === 401) st = 'out'; else if (!D) { st = 'bad'; said = why(e); } }).then(function () { draw(); var v = st + (D ? 1 : 0) + (inv ? 1 : 0); if (v !== viewed) { viewed = v; ev('team_view', { st: st === 'ok' ? (D ? 'in' : 'none') : st, n: D ? D.members.length : 0, inv: inv ? 1 : 0 }); } });
  }
  // op → the server; the answer is the team as it is now
  function send(op, x, name, p) {
    if (busy) return; busy = true; said = ''; draw(); x = x || {}; x.d = today();
    return window.jpAccount.call('POST', '/team' + (op ? '/' + op : ''), x).then(function (r) { take(r); open.sure = ''; if (name) ev(name, p); return true; }, function (e) { said = why(e); if (e.code === 'no-team') D = null; return false; })
      .then(function (ok) { busy = false; if (ok && (op === '' || op === 'join' || op === 'match')) { if (location.hash) history.replaceState(history.state, '', location.pathname + location.search); inv = null; open.inv = op === ''; } draw(); return ok; });
  }

  function av(n) { return '<span class="tm-av" aria-hidden="true">' + esc(Array.from(n)[0] || '?') + '</span>'; }
  function row(m, x, act) {
    return '<li class="tm-m">' + av(m.nick) + '<span class="tm-n"><b>' + esc(m.nick) + (m.me ? '<i>' + t('我', 'me') + '</i>' : '') + '</b><small>' + (m.run ? t('连续学习 ' + m.run + ' 天', days(m.run) + ' in a row') : t('还没开始', 'Not started yet')) + '</small></span>' + T.stampRow(x, m.me && fresh) + '<span class="tm-a">' + act + '</span></li>';
  }
  function link() { return location.origin + location.pathname + '#j=' + D.code; }
  function team() {
    var me = T.stamp(), done = t('已打卡', 'Checked in'), all = D.members.length, on = D.members.filter(function (m) { return m.me ? me.st === 'on' : m.on; }).length, left = all - on;
    var next = [7, 30, 100].filter(function (n) { return D.best < n; })[0], got = [100, 30, 7].filter(function (n) { return D.best >= n; })[0], sl = got || next;
    return (cheers.length ? '<p class="tm-note">' + esc(cheers.join(EN ? ', ' : '、')) + t(' 给你加油', cheers.length > 1 ? ' cheer you on' : ' cheers you on') + '</p>' : '') + (nudges.length && me.st !== 'on' ? '<p class="tm-note">' + esc(nudges.join(EN ? ', ' : '、')) + t(' 戳了你一下，等你今天打卡', ' nudged you: waiting for your check-in') + '</p>' : '') +
      '<section class="tm-card"><div class="tm-top"><div><h2>' + esc(nm(D.name)) + '</h2><p>' + (all < 2 ? (D.lv ? t('正在等队友。下一个找 ' + D.lv + ' 队友的人会进到这里，也可以自己邀请朋友。', 'Waiting for teammates: the next reader looking for an ' + D.lv + ' team comes in here. You can invite friends too.') : t('现在只有你一个人，把组队码发给朋友吧', 'Only you so far: send the team code to a friend')) : t('今天 ' + on + ' / ' + all + ' 人打卡' + (left ? '，还差 ' + left + ' 人' : '，全队到齐'), on + ' of ' + all + ' checked in today' + (left ? '' : ': everyone is here'))) + '</p></div>' +
      (all > 1 && D.run ? '<div class="tm-run"><b>' + D.run + '</b> ' + t('天', D.run === 1 ? 'day' : 'days') + '<br>' + t('全队连续学习', 'whole team in a row') + '</div>' : '') + '</div><ul class="tm-list">' +
      D.members.slice().sort(function (p, q) { return q.me - p.me; }).map(function (m) {
        if (m.me) return row({ nick: m.nick, run: me.run, me: 1 }, me, me.st === 'on' ? done : me.st === 'can' ? '<button type="button" class="tm-b on" data-stamp>' + t('打卡', 'Check in') + '</button>' : t('学过再打卡', 'Study first'));
        var w = me.week.map(function (d, k) { var v = m.week[k]; return { d: d.d, wd: d.wd, on: v === 1, mk: v === 2, did: v === 3 }; });
        return row(m, { week: w }, '<button type="button" class="tm-b" data-poke="' + m.i + '"' + ((m.on ? m.cheered : m.poked) || busy ? ' disabled' : '') + '>' + (m.on ? (m.cheered ? t('已加油', 'Cheered') : t('加油', 'Cheer')) : m.poked ? t('戳过了', 'Nudged') : t('戳一下', 'Nudge')) + '</button>');
      }).join('') + '</ul>' +
      (all > 1 && T.sealsOn ? '<div class="tm-seal">' + T.sealMark({ id: 'd' + sl, got: got ? 1 : 0, need: sl, have: 0 }) + '<p>' + (got ? t('小队印章：全队连续 ' + got + ' 天。', 'Team seal: ' + got + ' days together. ') : '') + (next ? t((got ? '下一枚是' : '小队印章：全队连续 ') + (got ? ' ' : '') + next + ' 天，还差 ' + (next - D.run) + ' 天。', (got ? 'The next is ' + next + ' days, ' : 'Team seal at ' + next + ' days together: ') + (next - D.run) + ' to go.') : '') + '</p></div>' : '') +
      '<div class="tm-foot"><p>' + t('一天里每个人都学过，全队连续天数就加一。漏了一天的人可以用自己的补签接上。', 'The count goes up on every day all of you studied. Whoever misses a day can make it good.') + '</p>' + (all < D.max ? '<button type="button" class="tm-b' + (all < 2 && me.st !== 'can' ? ' on' : '') + '" data-inv aria-expanded="' + !!open.inv + '">' + t('邀请朋友', 'Invite a friend') + '</button>' : '') + '</div>' +
      (open.inv && all < D.max ? '<div class="tm-link"><div class="tm-qr" id="tm-qr" aria-hidden="true"></div><div><p class="tm-code">' + t('组队码', 'Team code') + ' <b>' + show(D.code) + '</b></p><p>' + t('朋友扫码、点链接，或者在这一页输入组队码，都能进来（还能加 ' + (D.max - all) + ' 人）。', 'Friends scan the code, follow the link, or type the team code on this page (room for ' + (D.max - all) + ' more).') + '</p><input id="tm-link" readonly aria-label="' + t('邀请链接', 'Invitation link') + '" value="' + esc(link()) + '"><p class="tm-ways"><button type="button" class="tm-b on" data-card>' + t('发邀请', 'Send it') + '</button><button type="button" class="tm-b" data-copy>' + t('复制文字和链接', 'Copy text and link') + '</button></p></div></div>' : '') +
      '<p class="tm-say" role="status">' + esc(said) + '</p></section>' + manage();
  }
  function manage() {
    var f = function (id, lb, v, act) { return '<label for="' + id + '">' + lb + '</label><div class="tm-in"><input id="' + id + '" maxlength="16" autocomplete="off" value="' + esc(v) + '"><button type="button" class="tm-b" data-do="' + act + '">' + t('保存', 'Save') + '</button></div>'; };
    var me = D.members.filter(function (m) { return m.me; })[0], sure = function (k, tx, yes) { return open.sure === k ? '<span class="tm-sure">' + yes + ' <button type="button" class="tm-b no" data-yes="' + k + '">' + t('确定', 'Yes') + '</button><button type="button" class="tm-b" data-sure="">' + t('取消', 'Cancel') + '</button></span>' : '<button type="button" class="tm-b" data-sure="' + k + '">' + tx + '</button>'; };
    return '<details class="tm-card tm-f tm-set"' + (open.set ? ' open' : '') + '><summary>' + t('小队设置', 'Team settings') + '</summary>' + f('tm-nick', t('我的昵称', 'My nickname'), me.nick, 'me') + (D.boss ? f('tm-name', t('小队名字', 'Team name'), D.name, 'name') : '') +
      (D.boss && D.members.length > 1 ? '<h3>' + t('队友', 'Teammates') + '</h3><ul class="tm-ppl">' + D.members.filter(function (m) { return !m.me; }).map(function (m) { return '<li><span>' + esc(m.nick) + '</span>' + sure(m.i, t('移出', 'Remove'), t('移出小队？', 'Remove?')) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="tm-in tm-end">' + (D.boss ? sure('code', t('换一个组队码', 'New team code'), t('旧的码和链接会失效。', 'The old code and link stop working.')) : '') + (D.lv ? sure('match', t('换一个小队', 'Another team'), t('离开这队，重新找队友？', 'Leave this one and look again?')) : '') + sure('leave', t('退出小队', 'Leave the team'), t('退出后，队友就看不到你的打卡了。', 'Your teammates will no longer see you.')) + '</div>' + SEE + '</details>';
  }
  var SEE = '<ul class="tm-see"><li>' + t('队友能看到：你的昵称、哪天学过和打了卡、连续几天', 'Teammates see: your nickname, the days you studied and checked in, your days in a row') + '</li><li>' + t('队友看不到：邮箱、正确率、错题、学了多久', 'They don’t see: your email, accuracy, missed questions or study time') + '</li></ul>';
  function nick() { var v = ''; try { v = (JSON.parse(localStorage.getItem('jp_notes_me')) || {}).me.nick || ''; } catch (e) {} return v; }
  function say(k) { return k && k !== (at || 'match') ? '' : '<p class="tm-say" role="status">' + esc(said) + '</p>'; }
  function signIn(tx) { return '<button type="button" class="tm-b on" data-sign>' + tx + '</button>'; }
  function find(lv, nk, again) { send('match', { lv: lv, nick: nk }).then(function (ok) { if (ok) ev('team_match', { lv: lv, n: D.members.length, again: again }); }); }
  function field(id, lb, v, ph) { return '<label for="' + id + '">' + lb + '</label><input id="' + id + '" maxlength="' + (id === 'tm-c' ? 200 : 16) + '" autocomplete="off"' + (ph ? ' placeholder="' + ph + '"' : '') + ' value="' + esc(v || '') + '">'; }
  function go(act, tx, on) { return '<br><button type="button" class="tm-b' + (on ? ' on' : '') + '" data-do="' + act + '"' + (busy ? ' disabled' : '') + '>' + tx + '</button>'; }
  // Without a team: the three ways in. Signed out they are told, with one button.
  function none() {
    var lv = window.jpLevel ? window.jpLevel() : 'N3', nk = nick(), L = t('你的昵称', 'Your nickname');
    if (st === 'out') return '<section class="tm-card"><h2>' + t('三种方式进小队', 'Three ways into a team') + '</h2><ul class="tm-see"><li>' + t('帮我找队友：和同级别的人自动组队，不用认识', 'Find me teammates: a team of people at your level, no need to know anyone') + '</li><li>' + t('输入朋友的组队码', 'Enter a friend’s team code') + '</li><li>' + t('自己建一个，把组队码发给朋友', 'Start one and send the code to friends') + '</li></ul><p>' + t('打卡要在队友之间同步，所以需要先登录。', 'Check-ins are shared between accounts, so you need to sign in first.') + '</p><br>' + signIn(t('登录', 'Sign in')) + say() + SEE + '</section>';
    return '<section class="tm-card tm-f"><h2>' + t('帮我找队友', 'Find me teammates') + '</h2><p>' + t('按一下就进一个同级别的小队，最多 4 人。队友可能是你不认识的人；队里不能发消息，只能看到打卡、戳一下和加油。', 'One press puts you in a team of up to 4 at your level. You may not know them: there are no messages, only check-ins, nudges and cheers.') + '</p><fieldset class="tm-lv"><legend>' + t('在学的级别', 'Level') + '</legend>' + ['N5', 'N4', 'N3', 'N2', 'N1'].map(function (x) { return '<label><input type="radio" name="tm-lv" value="' + x + '"' + (x === lv ? ' checked' : '') + '><span>' + x + '</span></label>'; }).join('') + '</fieldset>' + field('tm-nick1', L, nk) + go('match', t('找队友', 'Find teammates'), 1) + '<p class="tm-sm">' + t('连续 10 天没学，会自动让出位置。', 'After 10 days without studying your place goes to someone else.') + '</p>' + say('match') + '</section>' +
      '<div class="tm-two"><section class="tm-card tm-f"><h2>' + t('有组队码', 'I have a code') + '</h2>' + field('tm-c', t('组队码', 'Team code'), '', 'K7M4-QX92') + go('code', t('下一步', 'Next')) + say('code') + '</section>' +
      '<section class="tm-card tm-f"><h2>' + t('和朋友建一个', 'Start one with friends') + '</h2>' + field('tm-name', t('小队名字', 'Team name'), '', t('比如：七月一起过', 'e.g. July together')) + field('tm-nick', L, nk) + go('make', t('建小队', 'Start')) + say('make') + '</section></div><section class="tm-card">' + SEE + '</section>';
  }
  function invited() {
    if (inv.bad) return '<section class="tm-card"><h2>' + t('这个邀请打不开', 'This invitation can’t be opened') + '</h2><p>' + esc(inv.bad) + '</p></section>' + (D ? '' : none());
    return '<section class="tm-card tm-f"><h2>' + (inv.by ? t(esc(inv.by) + ' 邀请你加入「' + esc(nm(inv.name)) + '」', esc(inv.by) + ' invites you to “' + esc(nm(inv.name)) + '”') : t('邀请你加入「' + esc(nm(inv.name)) + '」', 'Join “' + esc(nm(inv.name)) + '”')) + '</h2><p>' + t('队里现在有 ' + inv.n + ' 人' + (inv.run ? '，已经全队连续学习 ' + inv.run + ' 天。' : '。'), inv.n + (inv.n > 1 ? ' people' : ' person') + ' so far' + (inv.run ? ', ' + days(inv.run) + ' in a row together.' : '.')) + '</p>' +
      (st === 'out' ? '<p>' + t('jpnotes.dev 是免费的日语学习网站（JLPT N5～N1）。每天学一点，队友之间看得到谁学了。', 'jpnotes.dev is a free site for learning Japanese (JLPT N5–N1). Study a little each day; teammates see who did.') + '</p>' : '') +
      (D ? '<p>' + esc(t('你已经在「' + D.name + '」里了，退出以后才能加入别的小队。', 'You are in “' + D.name + '” already. Leave it before joining another.')) + '</p>' : inv.full ? '<p>' + esc(t(WHY.full[0], WHY.full[1])) + '</p>' :
        st === 'out' ? signIn(t('登录后加入', 'Sign in to join')) + '<p class="tm-how">' + t('邮箱收一个验证码就行，不用设密码。', 'A code by email is enough: no password to set.') + '</p>' : field('tm-nick', t('你的昵称', 'Your nickname'), nick()) + go('join', t('加入', 'Join'), 1)) + (D ? '' : say() + SEE) + '</section>';
  }
  function draw() {
    // what is being typed stays, with the cursor in it
    var keep = {}, a = document.activeElement, id = a && app.contains(a) && a.id;
    app.querySelectorAll('input:not([readonly])').forEach(function (i) { if (i.type !== 'radio' && i.value !== i.defaultValue) keep[i.id] = i.value; }); var pk = app.querySelector('[name="tm-lv"]:checked'); pk = pk && pk.value;
    app.innerHTML = st === 'wait' ? '<p class="tm-say">' + t('正在打开…', 'Opening…') + '</p>' : st === 'bad' ? '<section class="tm-card">' + say() + '<button type="button" class="tm-b" data-again>' + t('再试一次', 'Try again') + '</button></section>' : (inv && !(D && D.code === code()) ? invited() : '') + (D ? team() : inv && !inv.bad ? '' : inv ? '' : none());
    Object.keys(keep).forEach(function (k) { var i = document.getElementById(k); if (i) i.value = keep[k]; });
    if (pk && (pk = app.querySelector('[name="tm-lv"][value="' + pk + '"]'))) pk.checked = true;
    if (id && (id = document.getElementById(id))) id.focus({ preventScroll: true });
    fresh = false;
    if (document.getElementById('tm-qr')) jpShare.qr(function (ok) {
      var x = document.getElementById('tm-qr'); if (!x || !D) return; if (!ok) { x.remove(); return; }
      var q = qrcode(0, 'M'); q.addData(jpShare.link(link(), 'qr')); q.make(); x.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    });
  }
  function val(id) { var i = document.getElementById(id); return i ? i.value : ''; }
  function clear(id) { var i = document.getElementById(id); if (i) i.value = i.defaultValue; }
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'), k, sel; if (!b) return;
    if (b.hasAttribute('data-sign')) { ev('account_prompt', { from: 'team' }); try { sessionStorage.setItem('jp_login_from', 'team'); } catch (x) {} window.jpSignWhy = inv && !inv.bad ? t('登录后加入「' + nm(inv.name) + '」', 'Sign in to join “' + nm(inv.name) + '”') : ''; if (window.jpnotesOpenSettings) window.jpnotesOpenSettings(); return; }
    if (b.hasAttribute('data-again')) { said = ''; st = 'wait'; draw(); load(); return; }
    if (b.hasAttribute('data-stamp')) { fresh = T.press('team'); draw(); if (window.jpSync) window.jpSync.now().then(load); return; }
    if ((k = b.getAttribute('data-poke'))) { var m = D.members.filter(function (x) { return x.i === k; })[0]; send('nudge', { i: k }, 'team_nudge', { k: m.on ? 'cheer' : 'nudge' }).then(function (ok) { if (ok) { said = m.on ? t('给 ' + m.nick + ' 加油了，TA 打开首页就会看到', m.nick + ' will see your cheer on their home page') : t('戳了 ' + m.nick + ' 一下，TA 打开首页就会看到', m.nick + ' will see it on their home page'); draw(); } }); return; }
    if (b.hasAttribute('data-inv')) { open.inv = !open.inv; sel = '[data-inv]'; }
    else if (b.hasAttribute('data-copy')) {
      ev('team_invite', { how: 'copy' }); var i = document.getElementById('tm-link');
      jpShare.copy(t('我在 jpnotes.dev 学日语，来加入我的小队「' + nm(D.name) + '」一起打卡吧。组队码 ' + show(D.code) + '，或者点开链接加入：', 'I study Japanese on jpnotes.dev. Join my team “' + nm(D.name) + '” and check in with me. Team code ' + show(D.code) + ', or tap to join:') + ' ' + jpShare.link(link(), 'text'), function () { said = t('已复制，发给朋友就行', 'Copied: send it to a friend'); draw(); }, function () { i.focus(); i.select(); });
      return;
    }
    else if (b.hasAttribute('data-card')) { jpTime.invite({ name: nm(D.name), by: D.members.filter(function (m) { return m.me; })[0].nick, code: show(D.code), url: link(), anchor: b, ga: function (how) { ev('team_invite', { how: how }); } }); return; }
    else if (b.hasAttribute('data-sure')) { open.sure = b.getAttribute('data-sure'); sel = open.sure ? '[data-yes]' : '.tm-set summary'; }
    else if ((k = b.getAttribute('data-yes'))) { if (k === 'leave') send('leave', {}, 'team_leave'); else if (k === 'match') find(D.lv, D.members.filter(function (m) { return m.me; })[0].nick, 1); else if (k === 'code') send('code').then(function (ok) { if (ok) { open.inv = true; said = t('换好了，旧的码不能用了', 'Done: the old code no longer works'); draw(); } }); else send('remove', { i: k }, 'team_remove'); return; }
    else if ((k = b.getAttribute('data-do'))) {
      at = k;
      if (k === 'match') { var lv = app.querySelector('[name="tm-lv"]:checked'); find(lv ? lv.value : 'N3', val('tm-nick1'), 0); }
      else if (k === 'code') { var c = plain((/j=([\w-]+)/.exec(val('tm-c')) || [0, val('tm-c')])[1]); if (c.length !== 8) { said = t('组队码是 8 位，字母和数字', 'A team code has 8 letters and digits'); draw(); } else { ev('team_code_typed'); said = ''; if (c === code()) { asked = ''; again(); } else location.hash = 'j=' + c; } }
      else if (k === 'make') send('', { name: val('tm-name'), nick: val('tm-nick') }, 'team_make');
      else if (k === 'join') send('join', { c: code(), nick: val('tm-nick') }, 'team_join', { n: inv.n + 1 });
      else send(k, k === 'me' ? { nick: val('tm-nick') } : { name: val('tm-name') }).then(function (ok) { if (ok) { clear(k === 'me' ? 'tm-nick' : 'tm-name'); said = t('已保存', 'Saved'); draw(); } });
      return;
    }
    draw(); if (sel && (sel = app.querySelector(sel))) sel.focus({ preventScroll: true });
  });
  app.addEventListener('toggle', function (e) { if (e.target.classList.contains('tm-set')) open.set = e.target.open; }, true);
  app.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing && e.target.tagName === 'INPUT') { var b = e.target.closest('.tm-in, .tm-f, .tm-way').querySelector('[data-do]'); if (b) { e.preventDefault(); b.click(); } } });
  T.watch(draw); document.addEventListener('jp-time', draw);
  function again() { if (window.jpAccount) load(); }
  document.addEventListener('jp-acct', function () { D = null; said = ''; st = 'wait'; draw(); (signed() && window.jpSync ? window.jpSync.now() : Promise.resolve()).then(again, again); });
  addEventListener('hashchange', again);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !busy) again(); });
  draw();
  if (document.readyState === 'complete') again(); else addEventListener('load', again);      // the account script comes after this one
})();
