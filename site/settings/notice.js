// A notice from the owner: one line at the top of the page, until its last day or until the reader closes it (2026-12-25).
// Written in the admin (社区 → 公告) into app/notice.json on the audio host, which the app reads too:
//   { list: [{ id, from, to (ms), on: ['site', 'app'], sys: [app systems], lv: ['N2'], zh, zhUrl, en, enUrl }] }
// No text in the page's language = not shown there. Asked at most every 10 minutes (jp_notice); closed ones: jp_notice_off.
// GA notice_show / notice_click / notice_close {id}.
(function () {
  var main = document.getElementById('content');
  if (!main || /^\/(anki|app|bridge|cram|past)\//.test(location.pathname.replace(/^\/zh/, ''))) return;
  var URL_ = 'https://audio.jpnotes.dev/app/notice.json', told = {}, box = null;
  var read = function (k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  var keep = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var ga = function (ev, id) { if (window.gaEvent) window.gaEvent(ev, { id: id }); };
  function pick(list, zh) {
    var now = Date.now(), off = read('jp_notice_off'), lv = null;
    try { lv = localStorage.getItem('jp_sb_lv'); } catch (e) {}
    return (Array.isArray(list) ? list : []).filter(function (n) {
      return n && n.id && !off[n.id] && now >= n.from && now < n.to && (n.on || []).indexOf('site') >= 0 && n[zh ? 'zh' : 'en'] &&
        (!(n.lv || []).length || n.lv.indexOf(lv) >= 0);
    })[0];
  }
  function draw() {
    var zh = /^zh/.test(document.documentElement.lang || ''), n = pick(read('jp_notice').list, zh);
    if (box) { box.remove(); box = null; }
    if (!n) return;
    var url = n[zh ? 'zhUrl' : 'enUrl'], x = document.createElement('button'), t = document.createElement('span'), p = document.createElement('p');
    box = document.createElement('div'); box.className = 'jp-notice'; box.setAttribute('role', 'status');
    t.textContent = n[zh ? 'zh' : 'en']; p.appendChild(t); box.appendChild(p);
    if (url && /^(https:\/\/|\/(?!\/))/.test(url)) {
      var a = document.createElement('a'); a.href = url; a.textContent = zh ? '查看' : 'Read more';
      if (/^https:/.test(url)) { a.target = '_blank'; a.rel = 'noopener'; }
      a.addEventListener('click', function () { ga('notice_click', n.id); });
      p.appendChild(document.createTextNode(' ')); p.appendChild(a);
    }
    x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', zh ? '关闭公告' : 'Close this notice');
    x.addEventListener('click', function () { var off = read('jp_notice_off'); off[n.id] = Date.now(); keep('jp_notice_off', off); ga('notice_close', n.id); draw(); });
    box.appendChild(x);
    main.insertBefore(box, main.firstChild);
    if (!told[n.id] && box.getClientRects().length) { told[n.id] = 1; ga('notice_show', n.id); }
  }
  draw();
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  if (Date.now() - (read('jp_notice').t || 0) < 6e5) return;
  fetch(URL_, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    var was = JSON.stringify(read('jp_notice').list || []), list = (d && d.list) || [];
    keep('jp_notice', { t: Date.now(), list: list });
    if (JSON.stringify(list) !== was) draw();
  }).catch(function () {});
})();
