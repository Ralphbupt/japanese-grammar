// The nine seals as drawings (2026-12-27): one ink, a 100 × 100 sheet, an ordered list of strokes.
// ['f', d] ink a shape, ['s', d, w] ink a line, ['x', d] / ['y', d, w] take ink away again,
// ['t', text, x, y, size, gone] a character in Mincho, centred on x, y (gone = 1: cut out of the ink).
// Paths use M L C Z with absolute numbers only: the app paints the same list (its lib/rules/seal_art.dart is written by
// tool/parity.js). The site gets one small file a seal, /seals/<id>.svg, used as a mask, so the page's own colour is the ink.
const ART = (function () {
  function n(v) { return Math.round(v * 10) / 10; }
  function arc(cx, cy, rx, ry, a, b, go) { // degrees, 0 = right, clockwise
    var k = Math.max(1, Math.ceil(Math.abs(b - a) / 90)), s = (b - a) / k * Math.PI / 180, t = 4 / 3 * Math.tan(s / 4), o = '', i, p = a * Math.PI / 180, q;
    if (go !== 0) o = (go || 'M') + n(cx + rx * Math.cos(p)) + ' ' + n(cy + ry * Math.sin(p));
    for (i = 0; i < k; i++, p = q) { q = p + s; o += 'C' + [cx + rx * (Math.cos(p) - t * Math.sin(p)), cy + ry * (Math.sin(p) + t * Math.cos(p)), cx + rx * (Math.cos(q) + t * Math.sin(q)), cy + ry * (Math.sin(q) - t * Math.cos(q)), cx + rx * Math.cos(q), cy + ry * Math.sin(q)].map(n).join(' '); }
    return o;
  }
  function dot(x, y, r, ry) { return arc(x, y, r, ry || r, 0, 360) + 'Z'; }
  function line() { return 'M' + [].slice.call(arguments).map(function (p) { return p.join(' '); }).join('L'); }
  function leaf(x, y, len, deg, w) { // a pointed leaf growing from x, y
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), P = function (u, v) { return n(x + u * c - v * s) + ' ' + n(y + u * s + v * c); };
    return 'M' + P(0, 0) + 'C' + P(len * .3, -w) + ' ' + P(len * .7, -w * .7) + ' ' + P(len, 0) + 'C' + P(len * .7, w * .7) + ' ' + P(len * .3, w) + ' ' + P(0, 0) + 'Z';
  }
  // square: cut-in corners, the hours in a column at the right
  function box(a, c) { var b = 100 - a; return 'M' + [[a + c, a], [b - c, a]].map(function (p) { return p.join(' '); }).join('L') + arc(b, a, c, c, 180, 90, 0) + 'L' + b + ' ' + (b - c) + arc(b, b, c, c, 270, 180, 0) + 'L' + (a + c) + ' ' + b + arc(a, b, c, c, 360, 270, 0) + 'L' + a + ' ' + (a + c) + arc(a, a, c, c, 90, 0, 0) + 'Z'; }
  var ALL = 'M-20 -20L-20 120L120 120L120 -20Z';   // the other way round: with a shape in it, everything outside that shape
  function square(ja, art, full) {
    var o = [], k = ja.length, h = k > 3 ? 18 : 21, y = 50 - (k - 1) * h / 2;
    if (full) o.push(['f', box(3, 7)]);
    o = o.concat(art, full ? [['f', ALL + box(7, 6.5)], ['x', ALL + box(3, 7)]] : [], [['y', box(7, 6.5), full ? 1.4 : 0], ['f', 'M71 10L88 10L88 90L71 90Z']].filter(function (x) { return x[0] !== 'y' || x[2]; }));
    if (full) o.push(['y', line([70.5, 9], [70.5, 91]), 1.6]); else o.push(['s', box(3.6, 7), 3.2]);
    ja.split('').forEach(function (c, i) { o.push(['t', c, 79.5, n(y + i * h), k > 3 ? 15 : 16, 1]); });
    return o;
  }
  // round: a band at the foot with the days
  function round(ja, art, full) {
    var o = full ? [['f', dot(50, 50, 47)]] : [], y = 73, r = 41.5, a = Math.asin((y - 50) / r) * 180 / Math.PI;
    o = o.concat(art);
    if (full) o.push(['f', ALL + dot(50, 50, 43.2)], ['x', ALL + dot(50, 50, 47)], ['f', arc(50, 50, 43.2, 43.2, 32.2, 147.8) + 'Z'], ['y', dot(50, 50, 43.2), 1.4], ['y', line([14.5, y - .7], [85.5, y - .7]), 1.6]); else o.push(['f', arc(50, 50, r, r, a, 180 - a) + 'Z'], ['s', dot(50, 50, 45.4), 3.2]);
    var g = ja.length > 2 ? 14 : 16; ja.split('').forEach(function (c, i) { o.push(['t', c, n(50 + (i - (ja.length - 1) / 2) * g), 81.6, 13.5, 1]); });
    return o;
  }
  function plum(x, y, r, t) {
    var o = [], i, a, u; for (i = 0; i < 5; i++) { a = (i * 72 - 90 + t) * Math.PI / 180; o.push(['f', dot(n(x + r * .58 * Math.cos(a)), n(y + r * .58 * Math.sin(a)), n(r * .43))]); }
    o.push(['f', dot(x, y, n(r * .4))]);
    if (r > 12) { for (i = 0; i < 5; i++) { a = (i * 72 - 90 + t) * Math.PI / 180; u = function (k) { return [n(x + r * k * Math.cos(a)), n(y + r * k * Math.sin(a))]; }; o.push(['y', line([x, y], u(.55)), 1.3], ['x', dot(u(.6)[0], u(.6)[1], 1.7)]); } }
    o.push(['x', dot(x, y, n(r * .2))]); return o;
  }
  function pine(x, y, w, h) { // one flat cloud of needles
    var d = 'M' + n(x - w) + ' ' + y + 'C' + [x - w * 1.12, y - h * .55, x - w * .75, y - h * .75, x - w * .55, y - h * .6].map(n).join(' ') + 'C' + [x - w * .4, y - h * 1.15, x + w * .4, y - h * 1.15, x + w * .55, y - h * .6].map(n).join(' ') + 'C' + [x + w * .75, y - h * .75, x + w * 1.12, y - h * .55, x + w, y].map(n).join(' ') + 'C' + [x + w * .5, y + h * .16, x - w * .5, y + h * .16, x - w, y].map(n).join(' ') + 'Z', o = [['f', d]];
    [-.6, -.3, 0, .3, .6].forEach(function (k) { o.push(['y', line([n(x + w * k * .75), n(y - h * .12)], [n(x + w * k), n(y - h * (.62 - Math.abs(k) * .35))]), 1.1]); }); return o;
  }
  function waves(y0, rows, r) { // seigaiha, cut out of the ink
    var o = [], j, i, x, y; for (j = 0; j < rows; j++) for (i = -1; i < 5; i++) { x = 10 + i * r * 2 + (j % 2 ? r : 0); y = y0 + j * r * .55; if (x < 10 - r || x >= 70 + r) continue; o.push(['f', dot(n(x), n(y), r)]); [.96, .62, .28].forEach(function (k) { o.push(['y', dot(n(x), n(y), n(r * k)), 1.3]); }); } return o;
  }
  var rays = [], i, a; for (i = 0; i < 13; i++) { a = (180 + i * 15) * Math.PI / 180; rays.push(['y', line([n(40 + 20 * Math.cos(a)), n(55 + 20 * Math.sin(a))], [n(40 + (i % 2 ? 27 : 32) * Math.cos(a)), n(55 + (i % 2 ? 27 : 32) * Math.sin(a))]), 2]); }
  return {
    h1: square('一時間', [ // a sprout
      ['s', 'M40 74C40 62 40.5 55 39.5 45', 3.4], ['f', 'M39.5 50C28 51 16 43 14 25C30 25 39 35 39.5 50Z'], ['f', 'M40 43C39 27 48 16 65 15C66 32 55 43 40 43Z'],
      ['y', 'M20 31C27 34 33 39 37 46', 1.4], ['y', 'M59 21C52 25 46 31 42.5 39', 1.4], ['f', 'M12 80C22 71 32 69.5 40 69.5C48 69.5 58 71 67 80Z'], ['s', line([18, 86], [34, 86]), 2], ['s', line([42, 86], [60, 86]), 2]]),
    h10: square('十時間', [ // plum blossom, the first of the year
      ['s', 'M12 88C22 80 28 76 36 70C46 63 54 62 66 50', 4], ['s', 'M30 74C27 66 24 62 18 57', 2.6], ['s', 'M50 63C54 70 58 73 64 76', 2.4]].concat(plum(38, 36, 24, 8), plum(17, 58, 9, 0), plum(61, 78, 9, 20), [['f', dot(64, 50, 3.4)]])),
    h30: square('三十時間', [ // bamboo: a joint at a time
      ['f', 'M17 90L18 12L27 12L28 90Z'], ['f', 'M37 90L38 12L49 12L50 90Z'], ['y', line([14, 36], [31, 36]), 2], ['y', line([14, 64], [31, 64]), 2], ['y', line([34, 27], [53, 27]), 2], ['y', line([34, 52], [53, 52]), 2], ['y', line([34, 77], [53, 77]), 2],
      ['y', leaf(48, 27, 23, 40, 5), 2.4], ['y', leaf(48, 27, 21, 5, 5), 2.4], ['y', leaf(48, 27, 23, 75, 5), 2.4], ['f', leaf(48, 27, 21, 5, 4.6)], ['f', leaf(48, 27, 23, 40, 4.6)], ['f', leaf(48, 27, 23, 75, 4.6)],
      ['y', leaf(27, 64, 19, -20, 4.4), 2.4], ['y', leaf(27, 64, 19, 20, 4.4), 2.4], ['f', leaf(27, 64, 19, -20, 4)], ['f', leaf(27, 64, 19, 20, 4)], ['f', leaf(50, 77, 17, -30, 4)], ['f', leaf(50, 77, 17, 8, 4)]]),
    h50: square('五十時間', [ // an old pine
      ['f', 'M33 88C41 76 35 68 40 58C44 49 36 42 38 30L43 30C42 42 50 49 46 60C43 70 48 78 52 88Z'], ['s', 'M42 62C34 58 30 56 25 56', 3], ['s', 'M45 52C52 50 54 47 56 44', 3], ['s', line([14, 88], [66, 88]), 2.4]].concat(pine(40, 30, 17, 19), pine(25, 57, 13, 14), pine(56, 46, 11.5, 13))),
    h100: square('百時間', [ // Mount Fuji
      ['x', dot(53, 25, 8)], ['x', 'M9 78C22 70 29 52 34 38L37 40L40 37.5L43 40L46 38C51 52 58 70 71 78Z'],
      ['f', 'M14 78C23 71 28 60 31.5 51L35 56L38 50L41 57L44 50.5L48.5 52C52 61 57 71 66 78Z'], ['y', line([12, 80], [68, 80]), 2], ['y', line([12, 85.5], [40, 85.5]), 1.8], ['y', line([48, 85.5], [62, 85.5]), 1.8], ['y', line([14, 30], [28, 30]), 2.2], ['y', line([20, 35], [31, 35]), 2.2]], 1),
    h300: square('三百時間', [['x', dot(40, 55, 16)]].concat(rays, waves(68, 4, 10)), 1), // sunrise over the sea
    d7: round('七日', [ // daruma: seven times down, eight times up
      ['f', 'M50 13C68 13 77 27 77 44C77 60 68 69.5 50 69.5C32 69.5 23 60 23 44C23 27 32 13 50 13Z'], ['x', 'M50 25C59 20 69 26 69 37C69 48 61 52 50 52C39 52 31 48 31 37C31 26 41 20 50 25Z'],
      ['f', dot(41.5, 37, 4.6)], ['f', dot(58.5, 37, 4.6)], ['x', dot(41.5, 37, 1.6)], ['x', dot(58.5, 37, 1.6)], ['s', 'M34.5 32C37 27 43 27 46.5 30.5', 2.6], ['s', 'M65.5 32C63 27 57 27 53.5 30.5', 2.6], ['s', 'M44 46.5C47 44.5 53 44.5 56 46.5', 2], ['s', line([50, 39], [50, 42]), 1.8],
      ['y', 'M33 57C36 63 41 65 44 65', 1.8], ['y', 'M67 57C64 63 59 65 56 65', 1.8], ['y', 'M50 56L50 65', 1.8]]),
    d30: round('三十日', [ // the full moon and its rabbit
      ['x', dot(50, 38, 25)], ['f', dot(47, 50, 11, 8.5)], ['f', dot(60, 41, 6.6, 5.6)], ['f', leaf(58, 38, 18, -112, 3.4)], ['f', leaf(61, 37, 17, -86, 3.2)], ['f', dot(36.5, 48, 3.4)], ['f', dot(57, 56, 5, 2.4)], ['f', dot(43, 57, 7, 2.4)], ['x', dot(61.5, 40.4, 1.2)],
      ['y', 'M17 71C17 58 15 50 11 42', 1.4], ['y', 'M21 71C22 56 21 44 17 32', 1.4], ['x', leaf(11.5, 45, 11, -115, 2.4)], ['x', leaf(18, 36, 13, -108, 2.6)], ['y', 'M83 71C83 62 85 55 88 49', 1.4], ['x', leaf(87.5, 51, 10, -68, 2.2)]], 1),
    d100: round('百日', [ // a paper crane, one fold a day
      ['x', 'M33 56L43 20L60 54Z'], ['s', 'M36 58L62 13L70 57', 2.6], ['x', 'M37 57L62 13L69 57Z'], ['s', 'M53 57L62 13', 1.3],
      ['x', 'M29 58L22.5 25L27.5 22L40 58Z'], ['x', 'M22.5 25L27.5 22L25.5 31L13.5 36Z'], ['s', 'M23.4 29.5L26.6 28', 1.2], ['x', 'M63 58L85 27L73 58Z'],
      ['s', 'M26 57.5L76 57.5L50 70.5Z', 2.4], ['x', 'M27 58L75 58L50 70Z'], ['s', 'M50 70L42 58', 1.3], ['s', 'M50 70L60 58', 1.3]], 1)
  };
})();
const FONT = "'Hiragino Mincho ProN','Yu Mincho',YuMincho,'Noto Serif CJK JP','Noto Serif JP',serif";
function svg(id) {
  const line = ' fill="none" stroke-linecap="round" stroke-linejoin="round"';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400"><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">' + ART[id].map((o) =>
    o[0] === 't' ? `<text x="${o[2]}" y="${o[3]}" dy=".36em" text-anchor="middle" font-size="${o[4]}" font-weight="700" font-family="${FONT}" fill="${o[5] ? '#000' : '#fff'}">${o[1]}</text>`
      : `<path d="${o[1]}"` + (o[0] === 'f' || o[0] === 'x' ? ` fill="${o[0] === 'f' ? '#fff' : '#000'}"` : `${line} stroke="${o[0] === 's' ? '#fff' : '#000'}" stroke-width="${o[2]}"`) + '/>').join('') + '</mask><rect width="100" height="100" mask="url(#m)"/></svg>';
}
const V = require('crypto').createHash('sha1').update(Object.keys(ART).map(svg).join('')).digest('hex').slice(0, 8);
module.exports = { ART, svg, V };
