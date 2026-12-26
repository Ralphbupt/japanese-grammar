/* /team/ — 组队打卡, a look at the page (2026-12-27; preview only, build/mine/team.js). The teammates are examples made up here;
 * nothing is sent or kept but the reader's own check-in (today.js press()). Three views: in a team, without one, invited. */
(function () {
  var app = document.getElementById('tm-app'), T = window.jpToday; if (!app) return;
  var EN = (document.documentElement.lang || '').indexOf('zh') !== 0, view = 'team', fresh = false, poked = {}, inv = false, said = '';
  function t(z, e) { return EN ? e : z; }
  // o = days ago checked in, for the last seven; run = in a row
  var MATES = [
    { n: 'Mika', c: '花', run: 12, o: [1, 1, 1, 1, 1, 1, 1] },
    { n: t('小林', 'Leo'), c: '山', run: 15, o: [1, 1, 1, 1, 2, 1, 1] },
    { n: t('阿树', 'Anna'), c: '木', run: 9, o: [0, 1, 1, 1, 1, 1, 1] },
  ];
  function row(m, x, act) {
    return '<li class="tm-m"><span class="tm-av" aria-hidden="true">' + m.c + '</span><span class="tm-n"><b>' + m.n + '</b><small>' + (m.run ? t('连续 ' + m.run + ' 天', m.run + (m.run > 1 ? ' days' : ' day') + ' in a row') : t('还没开始', 'Not started yet')) + '</small></span>' + T.stampRow(x, m.me && fresh) + '<span class="tm-a">' + act + '</span></li>';
  }
  function team() {
    var me = T.stamp(), done = t('已打卡', 'Checked in'), on = MATES.filter(function (m) { return m.o[0]; }).length + (me.st === 'on' ? 1 : 0), all = MATES.length + 1;
    var left = all - on;
    return '<section class="tm-card"><div class="tm-top"><div><h2>' + t('冲刺小队', 'The night shift') + '</h2><p>' + t('今天 ' + on + ' / ' + all + ' 人打卡' + (left ? '，还差 ' + left + ' 人' : '，全队到齐'), on + ' of ' + all + ' checked in today' + (left ? '' : ': everyone is here')) + '</p></div>' +
      '<div class="tm-run"><b>9</b> ' + t('天', 'days') + '<br>' + t('全队连续打卡', 'whole team in a row') + '</div></div><ul class="tm-list">' +
      row({ n: t('我', 'Me'), c: '私', run: me.run, me: 1 }, me, me.st === 'on' ? done : me.st === 'can' ? '<button type="button" class="tm-b on" data-stamp>' + t('打卡', 'Check in') + '</button>' : t('学过再打卡', 'Study first')) +
      MATES.map(function (m, i) {
        var w = me.week.map(function (d, k) { return { d: d.d, wd: d.wd, on: m.o[6 - k] === 1, mk: m.o[6 - k] === 2, did: false }; });
        return row(m, { week: w }, m.o[0] ? done : '<button type="button" class="tm-b" data-poke="' + i + '"' + (poked[i] ? ' disabled' : '') + '>' + (poked[i] ? t('戳过了', 'Nudged') : t('戳一下', 'Nudge')) + '</button>');
      }).join('') + '</ul>' +
      '<div class="tm-seal"><span class="sl sl-d on" lang="ja" aria-hidden="true">七日</span><p>' + t('小队印章：全队连续 7 天。下一枚是 30 天，还差 21 天。', 'Team seal: 7 days together. The next is 30 days, 21 to go.') + '</p></div><div class="tm-foot"><p>' + t('全队都打卡，连续天数加一。谁漏了一天，用自己的补签接上。', 'The count goes up when everyone checks in. Whoever misses a day can make it good.') + '</p><button type="button" class="tm-b" data-inv aria-expanded="' + inv + '">' + t('邀请朋友', 'Invite a friend') + '</button></div>' +
      (inv ? '<p>' + t('这里会出现邀请链接，发给朋友，点开就能加入。还可以再加 1 人。', 'The invitation link will be here: send it, and whoever opens it can join. There is room for 1 more.') + '</p>' : '') + '<p class="tm-say" role="status">' + said + '</p></section>';
  }
  var SEE = '<ul class="tm-see"><li>' + t('队友能看到：你的昵称、哪天打了卡、连续几天', 'Teammates see: your nickname, the days you checked in, your days in a row') + '</li><li>' + t('队友看不到：邮箱、正确率、错题、学了多久', 'They don’t see: your email, accuracy, missed questions or study time') + '</li></ul>';
  function none() {
    return '<section class="tm-card tm-f"><h2>' + t('建一个小队', 'Start a team') + '</h2><p>' + t('建好以后把邀请链接发给朋友，最多 5 人。', 'Then send the invitation link to friends. Up to 5 people.') + '</p>' +
      '<label for="tm-name">' + t('小队名字', 'Team name') + '</label><input id="tm-name" maxlength="16" autocomplete="off" placeholder="' + t('比如：七月一起过', 'e.g. July together') + '"><label for="tm-nick">' + t('你的昵称', 'Your nickname') + '</label><input id="tm-nick" maxlength="16" autocomplete="off"><br><button type="button" class="tm-b on" data-make>' + t('建小队', 'Start') + '</button><p class="tm-say" role="status">' + said + '</p>' + SEE + '</section>';
  }
  function asked() {
    return '<section class="tm-card"><h2>' + t('Mika 邀请你加入「冲刺小队」', 'Mika invites you to “The night shift”') + '</h2><p>' + t('队里现在有 3 人，已经全队连续打卡 9 天。', '3 people so far, 9 days in a row together.') + '</p>' + SEE + '<div class="tm-foot" style="margin-top:1rem"><button type="button" class="tm-b on" data-make>' + t('登录并加入', 'Sign in and join') + '</button><button type="button" class="tm-b" data-v="team">' + t('先不加入', 'Not now') + '</button></div><p class="tm-say" role="status">' + said + '</p></section>';
  }
  function draw() {
    app.innerHTML = '<div class="tm-note">' + t('这是页面的样子：队友是示例，还不能真的建队和邀请。只有你自己的打卡是真的。', 'This is a look at the page: the teammates are examples, and teams can’t be made yet. Only your own check-in is real.') +
      '<div class="tm-views">' + [['team', t('已有小队', 'In a team')], ['none', t('还没有小队', 'No team yet')], ['asked', t('收到邀请', 'Invited')]].map(function (x) { return '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (x[0] === view) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' + (view === 'team' ? team() : view === 'none' ? none() : asked());
  }
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'), k, sel; if (!b) return; said = '';
    if ((k = b.getAttribute('data-v'))) { view = k; sel = '.tm-views [data-v="' + k + '"]'; }
    else if (b.hasAttribute('data-stamp')) { fresh = T.press('team'); sel = '.tm-foot button'; }
    else if ((k = b.getAttribute('data-poke'))) { poked[k] = 1; said = t('戳了' + MATES[k].n + '一下，TA 下次打开网站时会看到。（示例，没有真的发出）', MATES[k].n + ' will see it on their next visit. (An example: nothing was sent.)'); sel = '[data-inv]'; }
    else if (b.hasAttribute('data-inv')) { inv = !inv; sel = '[data-inv]'; }
    else if (b.hasAttribute('data-make')) { said = t('这一步还没做：现在只看样子。', 'Not built yet: this is only a look at the page.'); sel = '[data-make]'; }
    // what was typed stays
    var keep = {}; app.querySelectorAll('input').forEach(function (i) { keep[i.id] = i.value; });
    draw(); fresh = false;
    Object.keys(keep).forEach(function (id) { var i = document.getElementById(id); if (i) i.value = keep[id]; });
    if (sel && (sel = app.querySelector(sel))) sel.focus({ preventScroll: true });
  });
  T.watch(draw); document.addEventListener('jp-time', draw);
  draw();
})();
