// Generates sw.js from sw.template.js + games.json.
// Precaches every file of every live game; cache name = hash of file contents.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = path.join(__dirname, "..");
const games = JSON.parse(fs.readFileSync(path.join(root, "games.json"), "utf8")).filter((g) => !g.draft);

function walk(rel) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith(".")) return [];
    const r = path.posix.join(rel.split(path.sep).join("/"), e.name);
    return e.isDirectory() ? walk(r) : [r];
  });
}

const files = new Set(["index.html", "manifest.json", "games.json"]);
walk("js").forEach((f) => files.add(f));
games.forEach((g) => {
  const folder = path.posix.dirname(g.url.replace(/^\.\//, ""));
  walk(folder).forEach((f) => files.add(f));
});

const list = [...files].filter((f) => fs.existsSync(path.join(root, f))).sort();
const hash = crypto.createHash("sha1");
list.forEach((f) => hash.update(f).update(fs.readFileSync(path.join(root, f))));
const cacheName = "atom-and-axis-" + hash.digest("hex").slice(0, 8);

const assets = ["./", ...list.map((f) => "./" + f)];
const out = fs
  .readFileSync(path.join(root, "sw.template.js"), "utf8")
  .replace("__CACHE_NAME__", cacheName)
  .replace("__ASSETS__", JSON.stringify(assets, null, 2));

fs.writeFileSync(path.join(root, "sw.js"), out);
console.log(`sw.js written: ${cacheName}, ${assets.length} assets`);
