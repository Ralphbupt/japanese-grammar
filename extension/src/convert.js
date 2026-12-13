/* jpnotes extension — what a number on a Japanese page says in plain figures.
 * jpnConvert(text, off) → { i, len, kind, main, note, r } for the piece of text around
 * offset `off`, or null:
 *   era   令和7年 → 2025 (元年, kanji numerals, 年度 — the fiscal year, April to March)
 *   year  2025年 → 令和7年; a year in which the era changed gives both, unless the month
 *         and day that follow settle it (2019年4月30日 → 平成31年)
 *   area  6畳 / 6帖 → 9.72 m², 30坪 → 99.2 m²; 25㎡ → 15.4畳 · 7.56坪
 *   vol   3合 → 540 mL, 1升 → 1.8 L (not 5合目, the station on a mountain)
 *   num   1億2000万 → 120,000,000; 3万5千円 → ¥35,000; 12.5万 → 125,000
 * i / len: where the piece lies in `text`; main: the answer; note: what it rests on
 * (language-neutral: figures and Japanese); r: a reading (era names). Money is not
 * turned into other currencies: that would need exchange rates from the network. */
(function () {
  // [name, first year, reading, the day it began (y, m, d)]
  var ERAS = [['明治', 1868, 'めいじ', 18681023], ['大正', 1912, 'たいしょう', 19120730], ['昭和', 1926, 'しょうわ', 19261225], ['平成', 1989, 'へいせい', 19890108], ['令和', 2019, 'れいわ', 20190501]];
  var KD = { '〇': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 }, SMALL = { '十': 10, '百': 100, '千': 1000 }, BIG = { '万': 1e4, '億': 1e8, '兆': 1e12 };
  // full-width digits and punctuation → ASCII, one character for one (offsets stay the same)
  function norm(s) { return s.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/．/g, '.').replace(/，/g, ','); }
  // below 10,000: 2000, 12.5, 三千五百, 3千5百, 二〇二五
  function small(p) {
    if (/^\d+(\.\d+)?$/.test(p)) return parseFloat(p);
    var total = 0, cur = null, last = 1e4, i, c, m;
    for (i = 0; i < p.length; i++) {
      c = p[i];
      if (/\d/.test(c)) { m = p.slice(i).match(/^\d+/)[0]; if (cur !== null) return NaN; cur = +m; i += m.length - 1; }
      else if (c in KD) cur = cur === null ? KD[c] : cur * 10 + KD[c];
      else if (c in SMALL) { if (SMALL[c] >= last) return NaN; total += (cur === null ? 1 : cur) * SMALL[c]; last = SMALL[c]; cur = null; }
      else return NaN;
    }
    return total + (cur || 0);
  }
  function number(s) {
    s = s.replace(/,/g, '');
    if (!s) return NaN;
    var total = 0, last = 1e16, rest = s, m, v;
    while (rest) {
      m = rest.match(/^([^万億兆]*)([万億兆])/);
      if (!m) { v = small(rest); if (isNaN(v) || (total && v >= last)) return NaN; return total + v; }
      if (BIG[m[2]] >= last) return NaN;
      v = m[1] ? small(m[1]) : 1;
      if (isNaN(v) || v >= 1e4) return NaN;
      total += v * BIG[m[2]]; last = BIG[m[2]]; rest = rest.slice(m[0].length);
    }
    return total;
  }
  function fmt(n, dp) { var p = Math.pow(10, dp == null ? 2 : dp); return (Math.round(n * p) / p).toLocaleString('en-US', { maximumFractionDigits: 6 }); }
  function span(e) { var i = ERAS.indexOf(e), nx = ERAS[i + 1]; return e[0] + ' ' + e[1] + '–' + (nx ? nx[1] : ''); }
  function eraOf(y, md) {   // md: month * 100 + day, or 0 when not known → the eras that year can be in
    var out = [];
    ERAS.forEach(function (e, i) {
      var nx = ERAS[i + 1], from = e[3], to = nx ? nx[3] - 1 : 99991231;
      var a = md ? y * 10000 + md : y * 10000 + 1231, b = md ? y * 10000 + md : y * 10000 + 101;
      if (a >= from && b <= to) out.push(e[0] + (y - e[1] + 1 === 1 ? '元' : y - e[1] + 1) + '年');
    });
    return out;
  }
  // Each: a global pattern over the normalised text and what a match says (null = nothing).
  var NUMK = '[一二三四五六七八九十百千]+';
  var RULES = [
    ['era', /(明治|大正|昭和|平成|令和)\s?(元|\d{1,2}|[一二三四五六七八九十]{1,3})\s?年(度)?/g, function (m) {
      var e = ERAS.filter(function (x) { return x[0] === m[1]; })[0], n = m[2] === '元' ? 1 : number(m[2]);
      if (!(n >= 1 && n <= 99)) return null;
      var y = e[1] + n - 1;
      return { main: String(y), y: y, note: (m[3] ? y + '.4 – ' + (y + 1) + '.3 · ' : '') + span(e), r: e[2] };
    }],
    ['year', /(1[89]\d\d|20\d\d)\s?年(度)?(?:\s?(\d{1,2})\s?月(?:\s?(\d{1,2})\s?日)?)?/g, function (m, s, at) {
      if (/[\d.,]/.test(s[at - 1] || '')) return null;
      var y = +m[1], md = m[3] ? +m[3] * 100 + (m[4] ? +m[4] : 0) : 0;
      // a month without its day settles it unless it is the month of the change
      var es = eraOf(y, md && m[4] ? md : 0);
      if (md && !m[4] && es.length > 1) { var a = eraOf(y, md + 1), b = eraOf(y, md + 28); if (a[0] === b[0]) es = a; }
      if (!es.length) return null;
      return { main: es.join(' / '), len: m[0].indexOf('年') + 1 + (m[2] ? 1 : 0), note: m[2] ? y + '.4 – ' + (y + 1) + '.3' : '' };
    }],
    ['area', new RegExp('(\\d+(?:\\.\\d+)?|' + NUMK + ')\\s?(畳|帖|坪)(?!目)', 'g'), function (m) {
      var n = number(m[1]), u = m[2] === '坪' ? 3.30579 : 1.62;
      if (!(n > 0) || n > 1e6) return null;
      return { main: '≈ ' + fmt(n * u) + ' m²', note: '1' + m[2] + ' ≈ ' + (m[2] === '坪' ? '3.31' : '1.62') + ' m²' };
    }],
    ['area', /(\d+(?:\.\d+)?)\s?(㎡|m²|m2|平米|平方メートル)/g, function (m, s, at) {
      var n = +m[1];
      if (!(n > 0) || n > 1e6 || /[\d.,]/.test(s[at - 1] || '')) return null;
      return { main: '≈ ' + fmt(n / 1.62, 1) + '畳 · ' + fmt(n / 3.30579) + '坪', note: '1畳 ≈ 1.62 m² · 1坪 ≈ 3.31 m²' };
    }],
    ['vol', /(\d+(?:\.\d+)?)\s?(合|升)(?!目)/g, function (m, s, at) {
      var n = +m[1], ml = n * (m[2] === '升' ? 1800 : 180);
      if (!(n > 0) || n > 1000 || /[\d.,]/.test(s[at - 1] || '')) return null;
      return { main: '≈ ' + (ml >= 1000 ? fmt(ml / 1000) + ' L' : fmt(ml) + ' mL'), note: '1' + m[2] + ' ≈ ' + (m[2] === '升' ? '1.8 L' : '180 mL') };
    }],
    // figures with 万 / 億 / 兆 (or 3千): led by a digit, or all in kanji before a counter
    ['num', /[\d〇一二三四五六七八九十百千][\d,.〇一二三四五六七八九十百千万億兆]*[\d〇一二三四五六七八九十百千万億兆]/g, function (m, s, at) {
      var t = m[0], after = s.slice(at + t.length, at + t.length + 4);
      if (!/[万億兆]/.test(t) && !/\d千/.test(t)) return null;
      if (!/\d/.test(t) && !/^(円|人|件|個|台|本|回|名|社|戸|票|枚|頭|匹|歳|年|倍|点|ドル|ユーロ|元|ウォン|キロ|トン|メートル)/.test(after)) return null;
      var n = number(t);
      if (!(n >= 1000) || n > 9e15) return null;
      var yen = after[0] === '円';
      return { main: (yen ? '¥' : '') + fmt(n, 0), len: t.length + (yen ? 1 : 0), n: n };
    }]
  ];
  window.jpnConvert = function (text, off) {
    var a = Math.max(0, off - 30), s = norm(text.slice(a, off + 30)), o = off - a, r, re, m, x;
    for (r = 0; r < RULES.length; r++) {
      re = RULES[r][1]; re.lastIndex = 0;
      while ((m = re.exec(s))) {
        if (m.index > o) break;
        x = m.index + m[0].length > o ? RULES[r][2](m, s, m.index) : null;
        if (x && m.index + (x.len || m[0].length) > o) { x.kind = RULES[r][0]; x.i = a + m.index; x.len = x.len || m[0].length; x.note = x.note || ''; x.r = x.r || ''; return x; }
        if (!m[0].length) re.lastIndex++;
      }
    }
    return null;
  };
})();
