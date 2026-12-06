// Generates new Bazaar Change & Budget Lab levels using Gemini API
// Usage: GEMINI_API_KEY=... node scripts/generate-levels.js [count]
const fs = require("fs");
const path = require("path");

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error("Missing GEMINI_API_KEY environment variable.");
  process.exit(1);
}

const COUNT = Number(process.argv[2] || 2);
const LEVELS_PATH = path.join(__dirname, "..", "games", "bazaar-change-lab", "levels.json");
const ROOT_FALLBACK_PATH = path.join(__dirname, "..", "levels.json");

// Self-healing: load from games/bazaar-change-lab/levels.json, or fallback to root levels.json, or start empty
let existingLevels = [];
if (fs.existsSync(LEVELS_PATH)) {
  const data = JSON.parse(fs.readFileSync(LEVELS_PATH, "utf8"));
  existingLevels = Array.isArray(data) ? data : (data.levels || []);
} else if (fs.existsSync(ROOT_FALLBACK_PATH)) {
  const data = JSON.parse(fs.readFileSync(ROOT_FALLBACK_PATH, "utf8"));
  existingLevels = Array.isArray(data) ? data : (data.levels || []);
  console.log("Bootstrapped levels from root levels.json");
} else {
  console.log("No existing levels.json found; initializing fresh levels array.");
}

const nextShopNum = existingLevels.length + 1;

const prompt = `
You are designing Grades 3-5 Indian Maths levels for "Bazaar Change & Budget Lab".
Generate ${COUNT} brand-new shop levels starting at "Shop ${nextShopNum}".

STRICT RULES (must pass automated validation):
1. "wallet" must be a positive integer (e.g., 100, 150, 200, 250, or 500).
2. "notes" must be an array of valid Indian Rupee notes/coins from [500, 200, 100, 50, 20, 10, 5, 2, 1] whose sum equals "wallet" EXACTLY.
3. "items" must have 4 unique objects, each with:
   - "id": short unique lowercase string (e.g. "s${nextShopNum}_book")
   - "emoji": single relevant emoji
   - "name": kid-friendly Indian shop item name
   - "price": positive integer
   - "required": boolean (EXACTLY ONE item must have "required": true; the other 3 must have "required": false)
4. "mission" MUST explicitly include "₹" + wallet amount AND "₹" + required item's price, plus the item's name, minItems, and minSavings.
   Example format: "Shop ${nextShopNum} (Book Fair): You have ₹200. Buy the Story Book (₹85) and 1 more item, keeping at least ₹20 left in your wallet."
5. SOLVABILITY: At least one combination of items (including the required item, with total items >= minItems) MUST have a total price <= (wallet - minSavings). Include at least 1 expensive decoy item so kids must budget carefully.
6. "recap": 1-2 encouraging sentences
