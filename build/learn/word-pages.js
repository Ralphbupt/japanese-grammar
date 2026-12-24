const fs = require("fs");
const path = require("path");
const { ROOT } = require("../config");
const { WORD_STATE_JS, TODAY_JS_SRC, PLAN_JS_SRC } = require("../frame/scripts");

const VL_JS = WORD_STATE_JS + fs.readFileSync(path.join(ROOT, "site", "vocab-list.js"), "utf-8");
const VL_JS_HASH = require("crypto").createHash("md5").update(VL_JS).digest("hex").slice(0, 8);
const WL_JS = TODAY_JS_SRC + fs.readFileSync(path.join(ROOT, "site", "word-list.js"), "utf-8");
const WL_JS_HASH = require("crypto").createHash("md5").update(WL_JS).digest("hex").slice(0, 8);

function run(site) {
  fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "dist", "vocab-list.js"), VL_JS, "utf-8");
  fs.writeFileSync(path.join(ROOT, "dist", "word-list.js"), WL_JS, "utf-8");
  fs.writeFileSync(path.join(ROOT, "dist", "plan.js"), PLAN_JS_SRC, "utf-8");
}

module.exports = { VL_JS_HASH, WL_JS_HASH, run };
