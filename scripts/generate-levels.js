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

const existingData = JSON.parse(fs.readFileSync(LEVELS_PATH, "utf8"));
const existingLevels = existingData.levels || [];
const nextShopNum = existingLevels.length + 1;

const prompt = `
You are designing Grades 3-5 Indian Maths levels for "Bazaar Change & Budget Lab".
Generate ${COUNT} brand-new shop levels starting at "Shop ${nextShopNum}".

STRICT RULES (must pass automated validation):
1. "wallet" must be a positive integer (e.g., 100, 150, 200, 250, or 500).
2. "notes" must be an array of valid Indian Rupee notes/coins from [500, 200, 100, 50, 20, 10, 5, 2, 1] whose sum equals "wallet" EXACTLY.
3. "items" must have 4 unique objects, each with:
   - "id": short unique lowercase string (e.g. "s6_book")
   - "emoji": single relevant emoji
   - "name": kid-friendly Indian shop item name
   - "price": positive integer
   - "required": boolean (EXACTLY ONE item must have "required": true; the other 3 must have "required": false)
4. "mission" MUST explicitly include "₹" + wallet amount AND "₹" + required item's price, plus the item's name, minItems, and minSavings.
   Example format: "Shop ${nextShopNum} (Book Fair): You have ₹200. Buy the Story Book (₹85) and 1 more item, keeping at least ₹20 left in your wallet."
5. SOLVABILITY: At least one combination of items (including the required item, with total items >= minItems) MUST have a total price <= (wallet - minSavings). Include at least 1 expensive decoy item so kids must budget carefully.
6. "recap": 1-2 encouraging sentences explaining the mental addition/subtraction trick for that level.

Existing shop themes (avoid repeating exact themes):
${existingLevels.map((l) => "- " + l.mission).join("\n")}
`;

const responseSchema = {
  type: "OBJECT",
  properties: {
    newLevels: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          mission: { type: "STRING" },
          wallet: { type: "INTEGER" },
          minItems: { type: "INTEGER" },
          minSavings: { type: "INTEGER" },
          notes: { type: "ARRAY", items: { type: "INTEGER" } },
          items: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                id: { type: "STRING" },
                emoji: { type: "STRING" },
                name: { type: "STRING" },
                price: { type: "INTEGER" },
                required: { type: "BOOLEAN" }
              },
              required: ["id", "emoji", "name", "price", "required"]
            }
          },
          recap: { type: "STRING" }
        },
        required: ["mission", "wallet", "minItems", "minSavings", "notes", "items", "recap"]
      }
    }
  },
  required: ["newLevels"]
};

async function run() {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0.7
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
  const parsed = JSON.parse(rawText);

  if (!Array.isArray(parsed.newLevels) || parsed.newLevels.length === 0) {
    throw new Error("Gemini returned no levels.");
  }

  const updated = { levels: [...existingLevels, ...parsed.newLevels] };
  fs.writeFileSync(LEVELS_PATH, JSON.stringify(updated, null, 2) + "\n");
  console.log(`Added ${parsed.newLevels.length} new level(s). Total levels: ${updated.levels.length}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
