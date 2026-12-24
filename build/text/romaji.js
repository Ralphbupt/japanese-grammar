// Romaji the way English-speaking learners type it in a search box: no
// long-vowel macrons (shou, saichuu), を as "wo", particles split off
// (ni taishite, koto ni) but conjugated endings kept on their word
// (mashou, kamoshirenai, kagirazu). A kana gloss after kanji is its reading
// (方（かた） → kata); other kana in （） is optional (以上（は） → ijou (wa)).
const ROMAJI_PARTICLES = new Set(["wa", "ga", "wo", "o", "ni", "de", "to", "mo", "ka", "no", "ya", "ba", "e", "yori", "kara", "made", "koso", "dake"]);
const ROMAJI_FIXES = [
  [/\btoyuu\b/g, "to iu"], [/\bkotoni\b/g, "koto ni"], [/\btotomoni\b/g, "to tomo ni"],
  [/\bkaraniwa\b/g, "kara ni wa"], [/\batode\b/g, "ato de"], [/\bwarini\b/g, "wari ni"],
  [/\bkano you\b/g, "ka no you"], [/\bo sore\b/g, "osore"], [/\bni kui\b/g, "nikui"],
  [/\bbetsuni\b/g, "betsu ni"], [/\bsorenishitemo\b/g, "sore ni shite mo"], [/\bsorenanoni\b/g, "sore na no ni"],
  [/datsuta/g, "datta"], // the converter spells out the っ of だった
  // 2026-11-09 audit of every heading's romaji (kuromoji splits or misreads these):
  [/\(yo\) u(?= |$)/g, "(y)ou"], [/\(yo\) uto\b/g, "(y)ou to"], [/\(yo\) uni\b/g, "(y)ou ni"],
  [/\bzuku me\b/g, "zukume"], [/\bga tera\b/g, "gatera"], [/~tabakari\b/g, "~ta bakari"],
  [/\bteka ra\b/g, "te kara"], [/\btomo a rousha\b/g, "tomo arou mono"], [/\btari to mo\b/g, "taritomo"],
  [/\bni kotae/g, "ni tae"], [/\bsa seru\b/g, "saseru"], [/\bbekara zaru\b/g, "bekarazaru"],
  [/\bittaranai\b/g, "ittara nai"], [/\bnai demonai\b/g, "nai de mo nai"], [/\bshita tte\b/g, "shitatte"],
  [/\( /g, "("], [/ \)/g, ")"], [/\btosureba\b/g, "to sureba"], [/\bto mo naru\b/g, "tomo naru"],
  [/\bnara dewa\b/g, "nara de wa"], [/(^|[~ ])e nai\b/g, "$1enai"], [/\bkinji e nai\b/g, "kinji enai"],
  [/\bkoto to te\b/g, "koto tote"], [/~touri\b/g, "~toori"], [/\bsouinai\b/g, "soui nai"],
  [/\btomo nak/g, "tomonak"], [/\btomo nashi\b/g, "tomonashi"],
  [/\b(\w*e) ba\b/g, "$1ba"], // conditional: sureba, ieba, areba, nakereba
];
async function romajiOf(kuro, ja) {
  ja = ja.replace(/[一-鿿]+（([ぁ-ゟ]{2,})）/g, "$1");
  const parts = [];
  for (const seg of ja.split(/(（[ぁ-ゟ]+）|を|[〜～]|\s*[\/／・]\s*|\s+vs\s+)/).filter(s => s && s.trim())) {
    const opt = seg.match(/^（(.+)）$/);
    if (opt) parts.push(`(${await romajiOf(kuro, opt[1])})`);
    else if (seg === "を") parts.push("wo");
    else if (/^[〜～]$/.test(seg)) parts.push("~");
    else if (/^\s*[\/／・]\s*$/.test(seg)) parts.push("/");
    else if (/vs/.test(seg)) parts.push("vs");
    else {
      const sokuon = seg.startsWith("っ");
      let r = await kuro.convert(sokuon ? seg.slice(1) : seg, { to: "romaji", mode: "spaced", romajiSystem: "hepburn" });
      if (sokuon) r = r[0] + r;
      r = r.replace(/ō/g, "ou").replace(/ū/g, "uu").replace(/ā/g, "aa").replace(/ē/g, "ee").replace(/ī/g, "ii");
      // Glue conjugation endings back onto their stem unless it is a particle.
      const toks = r.split(/\s+/);
      const out = [];
      for (const t of toks) {
        const prev = out[out.length - 1];
        if (prev && !ROMAJI_PARTICLES.has(prev) && /^(te|ta|tara|tari|nai|zu|n|u|masu|mase|rare|reru|se)$/.test(t)) out[out.length - 1] = prev + t;
        else out.push(t);
      }
      r = out.join(" ");
      if (/^に/.test(seg) && /^ni\S/.test(r)) r = "ni " + r.slice(2);
      parts.push(r);
    }
  }
  let r = parts.join(" ").replace(/\s+/g, " ").replace(/~\s+/g, "~").trim();
  for (const [re, to] of ROMAJI_FIXES) r = r.replace(re, to);
  return r;
}

// English side of a numbered grammar-point heading ("3. 〜だけに (Precisely
// because…)") gets the pattern's romaji after it — learners search
// "dake ni grammar", not だけに. Only when the heading starts with the
// Japanese pattern and it ends at "(", "—" or the end of the heading.
async function addRomaji(kuro, html) {
  const JA = "[〜～ぁ-ゟ゠-ヿ一-鿿（）①-⑩]";
  const re = new RegExp(`(<h2\\b[^>]*>.*?<span class="lang-en">)(\\d+\\.\\s*)(${JA}+(?:\\s*(?:[\\/／・]|vs)\\s*${JA}+)*)(?=\\s*(?:\\(|—|</span>))`, "g");
  const pats = [];
  html.replace(re, (m, pre, num, pat) => { pats.push(pat); return m; });
  const out = [];
  for (const pat of pats) out.push(/[ぁ-ゟ゠-ヿ]/.test(pat) ? await romajiOf(kuro, pat) : "");
  let i = 0;
  return html.replace(re, (m, pre, num, pat) => {
    const r = out[i++];
    return r ? `${pre}${num}${pat} <span class="romaji">${r}</span>` : m;
  });
}

module.exports = { addRomaji };
