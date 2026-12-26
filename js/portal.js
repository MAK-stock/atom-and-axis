/* Atom & Axis portal: everything is rendered from games.json */
const MAX_PER_GAME = 15;
let GAMES = [];
let MAX_TOTAL = 0;
let currentFilter = "all";
let currentGrade = "all";

const SUBJECTS = { maths: "📐 Maths", science: "🔬 Science" };
const TAG_CLASS = { maths: "tag-maths", science: "tag-science" };
const GRADE_LABELS = {
  all: "All Grades",
  "3-5": "Grades 3–5",
  "6-8": "Grades 6–8"
};

// "at" = fraction of the maximum total stars (equals 15/30/50/75 of 90 today)
const RANKS = [
  { at: 0,   tier: "Level 1", name: "Lab Apprentice" },
  { at: 1/6, tier: "Level 2", name: "Junior Explorer" },
  { at: 1/3, tier: "Level 3", name: "Circuit Inventor" },
  { at: 5/9, tier: "Level 4", name: "Master Investigator" },
  { at: 5/6, tier: "Level 5", name: "Grand Atom & Axis Champion" }
];
const AVATARS = [
  { emoji: "🧪", at: 0 }, { emoji: "🤖", at: 0 }, { emoji: "🚀", at: 1/6 },
  { emoji: "🦉", at: 1/3 }, { emoji: "🐉", at: 5/9 }, { emoji: "👑", at: 5/6 }
];

const need = (f) => Math.round(f * MAX_TOTAL);
const maxFor = (subj) => GAMES.filter((g) => g.subject === subj).length * MAX_PER_GAME;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const $ = (id) => document.getElementById(id);

function getGameStars(game) {
  for (const k of game.keys) {
    const val = Number(localStorage.getItem(k));
    if (!isNaN(val) && val > 0) return Math.min(val, MAX_PER_GAME);
  }
  return 0;
}

function gamesInGrade(grade) {
  return grade === "all" ? GAMES : GAMES.filter((g) => g.grade === grade);
}

function renderTabs() {
  const grades = ["all", ...new Set(GAMES.map((g) => g.grade))].sort((a, b) =>
    a === "all" ? -1 : b === "all" ? 1 : a.localeCompare(b)
  );
  const gradeBtn = (key) => {
    const count = gamesInGrade(key).length;
    const label = GRADE_LABELS[key] || `Grades ${key}`;
    return `<button class="tab-btn ${currentGrade === key ? "active" : ""}" onclick="filterByGrade('${key}')">${label} (${count})</button>`;
  };

  const inGrade = gamesInGrade(currentGrade);
  const subjects = [...new Set(GAMES.map((g) => g.subject))];
  const subjBtn = (key, label) =>
    `<button class="tab-btn ${currentFilter === key ? "active" : ""}" onclick="filterGames('${key}')">${label}</button>`;

  $("tabs").innerHTML =
    `<div style="display:flex;gap:8px;flex-wrap:wrap;width:100%;margin-bottom:8px;">` +
      grades.map(gradeBtn).join("") +
    `</div>` +
    `<div style="display:flex;gap:8px;flex-wrap:wrap;width:100%;">` +
      subjBtn("all", `All Labs (${inGrade.length})`) +
      subjects
        .map((s) =>
          subjBtn(
            s,
            `${SUBJECTS[s] || "📚 " + cap(s)} (${inGrade.filter((g) => g.subject === s).length})`
          )
        )
        .join("") +
    `</div>`;
}

function applyFilter() {
  let visible = 0;
  document.querySelectorAll(".game-card").forEach((card) => {
    const matchGrade = currentGrade === "all" || card.dataset.grade === currentGrade;
    const matchSubj = currentFilter === "all" || card.dataset.subject === currentFilter;
    const show = matchGrade && matchSubj;
    card.classList.toggle("hidden", !show);
    if (show) visible++;
  });

  let emptyNote = $("aaEmptyFilterMsg");
  if (visible === 0) {
    if (!emptyNote) {
      emptyNote = document.createElement("div");
      emptyNote.id = "aaEmptyFilterMsg";
      emptyNote.style.cssText =
        "grid-column:1/-1;text-align:center;padding:28px;border:2px dashed #334155;border-radius:18px;color:#94a3b8;font-weight:700;";
      $("gamesGrid").appendChild(emptyNote);
    }
    emptyNote.textContent = "More labs for this grade & subject are coming soon! Try switching filters above.";
    emptyNote.style.display = "block";
  } else if (emptyNote) {
    emptyNote.style.display = "none";
  }
}

function filterGames(subject) {
  currentFilter = subject;
  renderTabs();
  applyFilter();
}

function filterByGrade(grade) {
  currentGrade = grade;
  renderTabs();
  applyFilter();
}

function renderPortal() {
  const starsMap = {};
  const bySubject = {};
  let totalStars = 0;
  GAMES.forEach((g) => {
    const s = getGameStars(g);
    starsMap[g.id] = s;
    bySubject[g.subject] = (bySubject[g.subject] || 0) + s;
    totalStars += s;
  });
  const mathsStars = bySubject.maths || 0;
  const scienceStars = bySubject.science || 0;

  // 1. Header stars
  $("totalStarsPill").textContent = `⭐ ${totalStars} / ${MAX_TOTAL} Stars`;

  // 2. Rank + progress bar
  let rankIdx = 0;
  RANKS.forEach((r, i) => { if (totalStars >= need(r.at)) rankIdx = i; });
  const rank = RANKS[rankIdx];
  const nextAt = rankIdx + 1 < RANKS.length ? need(RANKS[rankIdx + 1].at) : MAX_TOTAL;
  $("rankTierLabel").textContent = `Explorer Rank • ${rank.tier}`;
  $("rankTitle").textContent = rank.name;
  $("rankProgressFill").style.width = `${Math.min(100, Math.round((totalStars / MAX_TOTAL) * 100))}%`;
  $("rankNextHint").textContent =
    totalStars >= MAX_TOTAL
      ? `Maximum rank achieved! All ${MAX_TOTAL} stars collected!`
      : `Total Progress: ${totalStars}/${MAX_TOTAL} ⭐ • Next milestone at ${nextAt} ⭐`;

  // 3. Avatars
  const savedAvatar = localStorage.getItem("aa_selected_avatar") || "🧪";
  $("activeAvatarBtn").textContent = savedAvatar;
  $("avatarChoices").innerHTML = AVATARS.map((av) => {
    const req = need(av.at);
    const unlocked = totalStars >= req;
    return `
      <button class="av-choice ${savedAvatar === av.emoji ? "selected" : ""} ${unlocked ? "" : "locked"}"
        onclick="selectAvatar('${av.emoji}', ${req}, ${totalStars})">
        <span>${av.emoji}</span>
        <span class="av-req">${unlocked ? "Ready" : req + " ⭐"}</span>
      </button>`;
  }).join("");

  // 4. Trophy vault
  const mathsGoal = Math.round(maxFor("maths") / 3);
  const sciGoal = Math.round(maxFor("science") * 0.4);
  const halfGoal = Math.round(MAX_TOTAL / 2);
  const badges = [
    { emoji: "⚡", name: "First Spark", desc: "Earn 3+ stars", ok: totalStars >= 3 },
    { emoji: "🏪", name: "Bazaar Boss", desc: "6+ stars in Money", ok: (starsMap.bazaar || 0) >= 6 },
    { emoji: "📐", name: "Maths Whiz", desc: `${mathsGoal}+ Maths stars`, ok: mathsGoal > 0 && mathsStars >= mathsGoal },
    { emoji: "🔬", name: "Lab Genius", desc: `${sciGoal}+ Science stars`, ok: sciGoal > 0 && scienceStars >= sciGoal },
    { emoji: "🔥", name: "Halfway Hero", desc: `${halfGoal}+ total stars`, ok: totalStars >= halfGoal },
    { emoji: "👑", name: `${MAX_TOTAL}-Star Legend`, desc: "Complete all labs", ok: totalStars >= MAX_TOTAL }
  ];
  $("badgeCountLabel").textContent = `${badges.filter((b) => b.ok).length} / 6 Unlocked`;
  $("badgesGrid").innerHTML = badges.map((b) => `
    <div class="badge-item ${b.ok ? "unlocked" : ""}">
      <div class="badge-emoji">${b.emoji}</div>
      <div class="badge-name">${b.name}</div>
      <div class="badge-desc">${b.desc}</div>
    </div>`).join("");

  // 5. Daily featured lab (rotates by day number)
  const featured = GAMES[Math.floor(Date.now() / 86400000) % GAMES.length];
  $("spotTitle").textContent = `${featured.icon} ${featured.title}`;
  $("spotDesc").textContent = featured.desc;
  $("spotLink").href = featured.url;

  // 6. Cards
  $("gamesGrid").innerHTML = GAMES.map((g) => {
    const s = starsMap[g.id];
    return `
      <article class="game-card" data-subject="${g.subject}" data-grade="${g.grade}">
        <div>
          <div class="card-top">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span class="subject-tag ${TAG_CLASS[g.subject] || "tag-maths"}">${cap(g.subject)}</span>
              <span class="diff-badge">Gr ${g.grade}</span>
            </div>
            <span class="diff-badge">${g.difficulty}</span>
          </div>
          <div class="game-icon">${g.icon}</div>
          <h2>${g.title}</h2>
          <div class="topic-line">${g.topic}</div>
          <p class="game-desc">${g.desc}</p>
        </div>
        <div>
          <div class="card-progress-wrap">
            <div class="card-progress-head">
              <span>Lab Mastery</span>
              <span style="color:var(--gold);">⭐ ${s} / ${MAX_PER_GAME}</span>
            </div>
            <div class="mini-track"><div class="mini-fill" style="width:${Math.round((s / MAX_PER_GAME) * 100)}%;"></div></div>
          </div>
          <a class="play-link" href="${g.url}">${s > 0 ? "Continue Lab ➡️" : "Start Lab ➡️"}</a>
        </div>
      </article>`;
  }).join("");

  renderTabs();
  applyFilter();

  $("parentSummaryText").textContent =
    `Current Learner Progress: ${totalStars} out of ${MAX_TOTAL} Stars earned (${rank.name}) — Maths: ${mathsStars}/${maxFor("maths")} ⭐ | Science: ${scienceStars}/${maxFor("science")} ⭐.`;
}

function toggleAvatarDrawer() { $("avatarDrawer").classList.toggle("open"); }

function selectAvatar(emoji, req, totalStars) {
  if (totalStars < req) return;
  localStorage.setItem("aa_selected_avatar", emoji);
  renderPortal();
}

// Parental gate
let gateExpected = 42;
function openParentGate() {
  const a = Math.floor(Math.random() * 8) + 12;
  const b = Math.floor(Math.random() * 4) + 3;
  gateExpected = a * b;
  $("gateQuestion").textContent = `Solve to unlock Parent Zone: ${a} × ${b} = ?`;
  $("gateAnswer").value = "";
  $("gateError").textContent = "";
  $("gateLockView").style.display = "block";
  $("parentToolsView").style.display = "none";
  $("parentModal").classList.add("open");
}
function verifyGate() {
  if (Number($("gateAnswer").value) === gateExpected) {
    $("gateLockView").style.display = "none";
    $("parentToolsView").style.display = "block";
  } else {
    $("gateError").textContent = "Incorrect answer. Please try again.";
  }
}
function closeParentModal() { $("parentModal").classList.remove("open"); }

async function shareProgress() {
  const shareText = `⚛️ Atom & Axis Learning Update!\n${$("parentSummaryText").textContent}\nPlay free at: ${window.location.href}`;
  if (navigator.share) {
    try { await navigator.share({ title: "Atom & Axis Progress", text: shareText }); return; } catch (e) {}
  }
  try {
    await navigator.clipboard.writeText(shareText);
    $("shareToast").textContent = "✅ Progress summary copied! Paste it into WhatsApp or Messages.";
  } catch (e) {
    $("shareToast").textContent = shareText;
  }
}

function resetAllProgress() {
  GAMES.forEach((g) => g.keys.forEach((k) => localStorage.removeItem(k)));
  localStorage.removeItem("aa_selected_avatar");
  renderPortal();
  closeParentModal();
}

// PWA
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
let deferredPrompt;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = $("installBtn");
  btn.style.display = "inline-block";
  btn.onclick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    btn.style.display = "none";
  };
});

// Boot: load manifest, then render
(async function init() {
  try {
    const res = await fetch("./games.json", { cache: "no-cache" });
    const list = await res.json();
    GAMES = list
      .filter((g) => !g.draft)
      .map((g) => ({
        ...g,
        grade: g.grade || "3-5",
        keys: g.keys || [`aa_${g.id}_stars`]
      }));
    MAX_TOTAL = GAMES.length * MAX_PER_GAME;
  } catch (e) {
    $("gamesGrid").textContent = "Could not load the labs. Please check your connection and reload.";
    return;
  }
  renderPortal();
  window.addEventListener("focus", renderPortal);
})();
