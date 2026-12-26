// For scripts written as pieces of one function (site/quiz/, site/settings/): one name declared twice at the top of the
// function would silently replace the other, so the build stops.
function sameNames(dir, names, texts) {
  const seen = {};
  texts.forEach((text, i) => {
    for (const m of text.matchAll(/^  (?:async )?function (\w+)\(/gm)) {
      if (seen[m[1]]) throw new Error(`${dir}: ${m[1]}() is in ${seen[m[1]]}.js and ${names[i]}.js`);
      seen[m[1]] = names[i];
    }
  });
}
module.exports = { sameNames };
