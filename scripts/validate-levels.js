// Validates Bazaar levels against the rules the game itself enforces.
// Usage: node scripts/validate-levels.js [path/to/levels.json]
const fs = require("fs");
const path = require("path");

const file = process.argv[2] || path.join(__dirname, "..", "games", "bazaar-change-lab", "levels.json");
const DENOMS = [500, 200, 100, 50, 20, 10, 5, 2, 1];
const isInt = (n) => Number.isInteger(n);

function validateLevel(lvl, n) {
  const errs = [];
  const e = (m) => errs.push(`Level ${n}: ${m}`);

  if (typeof lvl.mission !== "string" || lvl.mission.length < 20) e("mission text missing or too short");
  if (typeof lvl.recap !== "string" || lvl.recap.length < 20) e("recap text missing or too short");
  if (!isInt(lvl.wallet) || lvl.wallet <= 0) e("wallet must be a positive integer");
  if (!isInt(lvl.minItems) || lvl.minItems < 1) e("minItems must be an integer >= 1");
  if (!isInt(lvl.minSavings) || lvl.minSavings < 1) e("minSavings must be an integer >= 1");
  if (!Array.isArray(lvl.notes) || !lvl.notes.length || !lvl.notes.every((x) => DENOMS.includes(x)))
    e(`notes must be a non-empty list of valid denominations ${DENOMS.join("/")}`);
  if (!Array.isArray(lvl.items) || lvl.items.length < 3 || lvl.items.length > 6) {
    e("items must be a list of 3 to 6");
    return errs;
  }

  const ids = new Set();
  lvl.items.forEach((it) => {
    if (!it.id || ids.has(it.id)) e(`duplicate or missing item id "${it.id}"`);
    ids.add(it.id);
    if (!it.emoji || !it.name) e(`item "${it.id}" needs emoji and name`);
    if (!isInt(it.price) || it.price <= 0) e(`item "${it.id}" price must be a positive integer`);
    if (typeof it.required !== "boolean") e(`item "${it.id}" needs required: true/false`);
  });
  if (errs.length) return errs;

  const required = lvl.items.filter((i) => i.required);
  if (required.length < 1) e("needs at least one required item");

  // The wallet notes must add up to the wallet amount
  const notesSum = lvl.notes.reduce((a, b) => a + b, 0);
  if (notesSum !== lvl.wallet) e(`notes add up to ₹${notesSum} but wallet is ₹${lvl.wallet}`);

  // Mission text must state the facts the child needs
  if (!lvl.mission.includes(`₹${lvl.wallet}`)) e(`mission must mention the wallet amount ₹${lvl.wallet}`);
  required.forEach((r) => {
    if (!lvl.mission.includes(`₹${r.price}`)) e(`mission must mention the price ₹${r.price} of "${r.name}"`);
  });

  // Solvability: count valid baskets (all required, enough items, within budget and savings)
  const optional = lvl.items.filter((i) => !i.required);
  const maxBill = lvl.wallet - lvl.minSavings;
  let valid = 0;
  for (let mask = 0; mask < 1 << optional.length; mask++) {
    const chosen = optional.filter((_, i) => mask & (1 << i));
    const basket = required.concat(chosen);
    const bill = basket.reduce((a, i) => a + i.price, 0);
    if (basket.length >= lvl.minItems && bill <= maxBill) valid++;
  }
  if (valid === 0) e("UNSOLVABLE: no basket satisfies required items, minItems, budget and minSavings");
  else if (valid === 1) console.warn(`Level ${n}: note: only one valid basket (fine for a puzzle level)`);
  return errs;
}

module.exports = { validateLevel };

if (require.main === module) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const levels = Array.isArray(data) ? data : data.levels;
  if (!Array.isArray(levels) || !levels.length) {
    console.error("No levels found");
    process.exit(1);
  }
  const all = levels.flatMap((l, i) => validateLevel(l, i + 1));
  if (all.length) {
    console.error(all.join("\n"));
    process.exit(1);
  }
  console.log(`OK: ${levels.length} levels valid (${file})`);
}
