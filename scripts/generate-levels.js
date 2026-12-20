// Drafts new Bazaar levels with the Gemini API, validates them in code,
// and appends the valid ones to levels.json. Never publishes: a pull request does that.
// Env: GEMINI_API_KEY (required), GEMINI_MODEL, COUNT, DIFFICULTY, THEME
const fs = require("fs");
const path = require("path");
const { validateLevel } = require("./validate-levels");

const LEVELS_FILE = path.join(__dirname, "..", "games", "bazaar-change-lab", "levels.json");
const DEFAULT_MODEL = "gemini-3.8-flash"; // override with the GEMINI_MODEL repo variable
const MAX_ATTEMPTS = 4;

const DIFFICULTY = {
  easy: "wallet ₹100, 2 items needed, savings goal 1-10, notes [100] or [50,50]",
  medium: "wallet ₹150 or ₹200, 2-3 items needed, savings goal 10-30, notes such as [100,50] or [200]",
  hard: "wallet ₹500, at least 3 items needed, savings goal 50-100, notes such as [500]",
  mixed: "a spread of easy, medium and hard levels",
};

function buildPrompt({ count, startNumber, theme, difficulty, examples, existingMissions, errors }) {
  return `You write levels for a children's maths game (Indian Grades 3-5, ages 8-11, rupees).
Return ONLY JSON of the form {"levels":[...]} containing exactly ${count} NEW levels.

Each level has exactly these fields:
mission (string), wallet (integer), minItems (integer), minSavings (integer >= 1), notes (array of integers),
items (array of 4 objects: id, emoji, name, price (integer), required (boolean)), recap (string).

Hard rules (a program checks every one):
- notes are Indian notes that add up EXACTLY to wallet; allowed values 500, 200, 100, 50, 20, 10, 5, 2, 1
- 4 items with short unique ids; exactly one item has required: true
- mission: 1-2 short sentences like "Shop ${startNumber} (Place Name): You have ₹X. Buy the NAME (₹P) plus 1 more item while saving at least ₹S!" It MUST state the wallet with the ₹ sign and the required item's price with the ₹ sign. Number the shops ${startNumber}, ${startNumber + 1}, ...
- at least one valid basket must exist: the required item plus others, at least minItems items, total bill <= wallet - minSavings. Include 1-2 tempting items that would break the budget.
- prices are whole rupees, realistic for India, not all multiples of 10
- recap: one friendly sentence teaching the maths strategy (adding, subtracting, count-up to the next ten)
- safe, age-appropriate, no brand names

Difficulty: ${DIFFICULTY[difficulty] || DIFFICULTY.mixed}
${theme ? `Setting/theme: ${theme}` : "Use varied everyday Indian settings (market, canteen, sports shop, book fair, mela, bakery)."}
Do not reuse these missions: ${JSON.stringify(existingMissions)}

Style examples (do not copy):
${JSON.stringify(examples)}
${errors.length ? `\nYour previous attempt had these problems. Fix them:\n- ${errors.join("\n- ")}` : ""}`;
}

async function callGemini({ apiKey, model, prompt }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
    }),
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 400);
    const hint =
      res.status === 404 ? " (model not found or not available to this project: set the GEMINI_MODEL repo variable to a current model name from AI Studio)"
      : res.status === 429 ? " (quota or rate limit hit: wait and retry, or check your quota in AI Studio)"
      : res.status === 400 || res.status === 403 ? " (check the API key secret)" : "";
    const err = new Error(`Gemini API error ${res.status}${hint}: ${body}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
  if (!text) throw new Error("Gemini returned no text: " + JSON.stringify(data).slice(0, 300));
  return text;
}

const TRANSIENT = [429, 500, 502, 503, 504];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Retry busy/overloaded responses with growing waits
async function callWithRetry(args, delays) {
  for (let i = 0; ; i++) {
    try {
      return await callGemini(args);
    } catch (e) {
      if (!TRANSIENT.includes(e.status) || i >= delays.length) throw e;
      console.log(`  Gemini says ${e.status} (busy). Retrying in ${delays[i] / 1000}s (${i + 1}/${delays.length})`);
      await sleep(delays[i]);
    }
  }
}

// Try the main model, then the backup model if the main one stays busy
async function generateText({ apiKey, models, prompt, delays }) {
  for (let m = 0; m < models.length; m++) {
    try {
      return await callWithRetry({ apiKey, model: models[m], prompt }, delays);
    } catch (e) {
      if (m === models.length - 1 || !TRANSIENT.includes(e.status)) throw e;
      console.log(`  ${models[m]} stayed busy. Trying backup model ${models[m + 1]}`);
    }
  }
}

function parseLevels(text) {
  const clean = text.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim();
  const data = JSON.parse(clean);
  const levels = Array.isArray(data) ? data : data.levels;
  if (!Array.isArray(levels)) throw new Error('Response JSON has no "levels" array');
  return levels;
}

async function main(opts = {}) {
  const {
    levelsFile = LEVELS_FILE,
    apiKey = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_MODEL || DEFAULT_MODEL,
    count = Math.min(10, Math.max(1, parseInt(process.env.COUNT || "3", 10) || 3)),
    difficulty = (process.env.DIFFICULTY || "mixed").toLowerCase(),
    theme = (process.env.THEME || "").trim(),
    fallbackModel = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite",
    retryDelays = [5000, 15000, 30000, 60000],
    summaryFile = path.join(process.cwd(), "generated-summary.md"),
  } = opts;
  const models = [...new Set([model, fallbackModel].filter(Boolean))];
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set (add it as a GitHub repository secret)");

  const data = JSON.parse(fs.readFileSync(levelsFile, "utf8"));
  const existing = data.levels;
  const existingMissions = existing.map((l) => l.mission);
  const examples = existing.slice(0, 2);
  const accepted = [];
  let errors = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS && accepted.length < count; attempt++) {
    const need = count - accepted.length;
    const startNumber = existing.length + accepted.length + 1;
    console.log(`Attempt ${attempt}: asking ${models[0]} for ${need} level(s)`);
    const prompt = buildPrompt({ count: need, startNumber, theme, difficulty, examples, existingMissions, errors });
    errors = [];
    let levels;
    try {
      levels = parseLevels(await generateText({ apiKey, models, prompt, delays: retryDelays }));
    } catch (e) {
      if (/Gemini API error/.test(e.message)) throw e; // config problem: retrying will not help
      errors.push("Output was not valid JSON in the required shape: " + e.message);
      continue;
    }
    levels.forEach((lvl, i) => {
      const n = startNumber + i;
      const errs = validateLevel(lvl, n);
      const all = existingMissions.concat(accepted.map((a) => a.mission));
      if (all.includes(lvl.mission)) errs.push(`Level ${n}: mission duplicates an existing one`);
      if (errs.length) errors.push(...errs);
      else if (accepted.length < count) accepted.push(lvl);
    });
    console.log(`  accepted so far: ${accepted.length}/${count}; problems: ${errors.length}`);
  }

  if (!accepted.length) throw new Error("No valid levels after all attempts. Last problems:\n- " + errors.join("\n- "));

  data.levels = existing.concat(accepted);
  fs.writeFileSync(levelsFile, JSON.stringify(data, null, 2) + "\n");

  const lines = [
    `Drafted by ${model}. Every level passed the automatic maths checks (answers recomputed in code).`,
    accepted.length < count ? `\n**Note:** only ${accepted.length} of ${count} requested levels passed.` : "",
    "\n## Please review before merging",
    "- Is the language clear and age-appropriate for Grades 3-5?",
    "- Are the prices realistic and the shop settings sensible?",
    "- Play each new shop on the preview link if one is shown.",
    "\n## New levels",
    ...accepted.map((l, i) => `${existing.length + i + 1}. ${l.mission}`),
    "\nNote: the portal's 15 stars are shared across all story shops, so each shop is now worth proportionally less.",
  ];
  fs.writeFileSync(summaryFile, lines.join("\n") + "\n");
  console.log(`Added ${accepted.length} level(s) to ${levelsFile}`);
  return accepted;
}

module.exports = { main, buildPrompt, parseLevels };

if (require.main === module) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
