  function bindBtn() {
    document.querySelectorAll('#settings-btn, [data-open-settings]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        if (b.tagName === 'A') e.preventDefault();
        open();
      });
    });
  }

  // One-time notice (2026-12-02 → the 12-06 JLPT): mock test 3, 考前冲刺, is out.
  // Once per browser (jp_notice = list of ids shown), not after exam day, not
  // in frames (podcast bridge / comments), not on the mock pages themselves,
  // not while a practice set is on screen, not for a reader who has already
  // started that set. The link goes to the page's level, else the level last
  // practised, else the mock hub. GA notice_show / notice_click / notice_close.
  function notice() {
    var ID = 'mock3', END = Date.parse('2026-12-06T23:59:59+09:00');
    if (Date.now() > END || window.top !== window.self || window.jpEmbed) return;
    var path = location.pathname;
    if (/mock-test\/$|^\/(zh\/)?(bridge|cram|past)\//.test(path)) return;
    if (document.body.classList.contains('quiz-busy')) return;
    var seen = []; try { seen = JSON.parse(localStorage.getItem('jp_notice')) || []; } catch (e) {}
    // 'mock3' sat at the bottom left, under the desktop sidebar (12-02 afternoon):
    // desktop readers who got that one see it once more, now at the bottom right.
    var wide = window.matchMedia && window.matchMedia('(min-width: 769px)').matches;
    if (seen.indexOf(ID) >= 0 && (!wide || seen.indexOf(ID + 'r') >= 0)) return;
    var st = null; try { st = JSON.parse(localStorage.getItem('jp_quiz_v1')); } catch (e) {}
    var lv = (path.match(/\/(n[1-5])-/) || [])[1];
    var ls = path.match(/\/lesson(\d+)\//);
    if (!lv && ls) { var n = +ls[1]; lv = n <= 17 ? 'n5' : n <= 34 ? 'n4' : n <= 58 ? 'n3' : n <= 75 ? 'n2' : 'n1'; }
    if (!lv && st && st.answers) {
      var best = 0;
      for (var id in st.answers) { var a = st.answers[id], t = a.length ? a[a.length - 1].t : 0; if (t > best && /^n[1-5]-/.test(id)) { best = t; lv = id.slice(0, 2); } }
    }
    var m = lv && st && st.mock && st.mock[lv + '-mock-3'];
    var mark = function () { seen.push(ID, ID + 'r'); try { localStorage.setItem('jp_notice', JSON.stringify(seen)); } catch (e) {} };
    if (m && (m.current || (m.attempts || []).length)) { mark(); return; }
    var en = isEnUi(), L = lv ? lv.toUpperCase() : '';
    var href = (en ? '/' : '/zh/') + (lv ? lv + '-' : '') + 'mock-test/?utm_source=notice';
    var css = document.createElement('style');
    css.textContent = '.jp-notice{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:59;width:min(380px,calc(100vw - 32px));box-sizing:border-box;padding:.9rem 2.4rem .95rem 1.05rem;border:1px solid var(--border);border-radius:var(--radius,8px);background:var(--surface-2,var(--bg));color:var(--text);box-shadow:0 8px 28px rgba(0,0,0,.22);font-size:.92rem;line-height:1.55}' +
      '.jp-notice b{display:block;font-size:1rem;margin-bottom:.2rem}.jp-notice p{margin:0 0 .65rem;color:var(--text-muted)}' +
      '.jp-notice a.jp-notice-go{display:inline-block;padding:.4rem .9rem;border-radius:6px;background:var(--ui);color:var(--ui-on);text-decoration:none;font-weight:600}' +
      '.jp-notice button{position:absolute;top:.35rem;right:.4rem;border:0;background:none;color:var(--text-muted);font-size:1.3rem;line-height:1;padding:.3rem .45rem;cursor:pointer}';
    document.head.appendChild(css);
    var d = document.createElement('div');
    d.className = 'jp-notice'; d.setAttribute('role', 'status');
    d.innerHTML = en
      ? '<b>Mock test 3 — Final sprint — is out</b><p>Full JLPT length and timing, listening recorded at real-test speed. One last timed run before Sunday’s exam.</p><a class="jp-notice-go" href="' + href + '">' + (L ? 'Take ' + L + ' test 3' : 'See the mock tests') + ' →</a><button type="button" aria-label="Close">×</button>'
      : '<b>第 3 套模考「考前冲刺」上线了</b><p>题量、时长和真题一样，听力按真题语速录制。周日考试前，限时完整做一遍吧。</p><a class="jp-notice-go" href="' + href + '">' + (L ? '去做 ' + L + ' 第 3 套' : '看看模考') + ' →</a><button type="button" aria-label="关闭">×</button>';
    var ga = function (e) { if (window.gaEvent) window.gaEvent(e, { id: ID, level: lv || '' }); };
    d.querySelector('a').addEventListener('click', function () { ga('notice_click'); });
    d.querySelector('button').addEventListener('click', function () { ga('notice_close'); d.remove(); });
    document.body.appendChild(d); mark(); ga('notice_show');
  }

  function init() {
    buildTopBar(); bindBtn();
    // A moment after the page has settled, so it doesn't compete with the content.
    setTimeout(function () { try { notice(); } catch (e) {} }, 2500);
  }
  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
