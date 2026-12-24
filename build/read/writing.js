const fs = require("fs");
const path = require("path");
const { ROOT } = require("../config");

const WR_JS = fs.readFileSync(path.join(ROOT, "site", "writing.js"), "utf-8");
const WR_JS_HASH = require("crypto").createHash("md5").update(WR_JS).digest("hex").slice(0, 8);

function run(site) {
  fs.writeFileSync(path.join(ROOT, "dist", "writing.js"), WR_JS, "utf-8");
}

module.exports = { WR_JS_HASH, run };
