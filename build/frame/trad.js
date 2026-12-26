// 繁體中文: dist/trad.js (site/trad/trad.js + its dictionary) and the line in <head> that fetches it for the readers who
// want it, before the first paint. The page's texts wait for it 0.8 s at most.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const DIR = path.join(__dirname, "..", "..", "site", "trad");
const TRAD_JS = "var TRAD_DICT=" + JSON.stringify(fs.readFileSync(path.join(DIR, "dict.txt"), "utf-8").trim()) + ";\n" + fs.readFileSync(path.join(DIR, "trad.js"), "utf-8");
const TRAD_URL = "/trad.js?v=" + crypto.createHash("md5").update(TRAD_JS).digest("hex").slice(0, 8);
// jp_grammar_prefs.tw: 1 = 繁體, 0 = 简体, absent = what the browser says (zh-TW, zh-HK, zh-MO, zh-Hant).
const TRAD_HEAD_JS = `(function(){var h=document.documentElement,p={};window.jpTradUrl='${TRAD_URL}';
try{p=JSON.parse(localStorage.getItem('jp_grammar_prefs'))||{}}catch(e){}
var f=h.getAttribute('data-force-lang'),want='tw' in p?p.tw:/^zh-(tw|hk|mo|hant)/i.test(navigator.language||'');
if(!want||(f?f==='en':p.isEn))return;
h.setAttribute('data-trad','');h.classList.add('trad-wait');
var c=document.createElement('style');c.textContent='.trad-wait body{visibility:hidden}';document.head.appendChild(c);
var s=document.createElement('script');s.src=window.jpTradUrl;s.onerror=function(){h.classList.remove('trad-wait')};document.head.appendChild(s);
setTimeout(function(){h.classList.remove('trad-wait')},800)})();`;
module.exports = { TRAD_JS, TRAD_HEAD_JS };
