/* Atom & Axis — Universal Voice Read-Aloud & Endless Practice Enhancements */
(function () {
  // 1. Voice Read-Aloud Helper (Web Speech API - 100% Offline & Free)
  function speakText(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/[^\w\s.,!?₹\-+×÷=()]/g, " ").replace(/\s+/g, " ").trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 0.92; // Slightly slower, clearer pace for Grades 3–5
    utter.pitch = 1.05;
    window.speechSynthesis.speak(utter);
  }

  window.AAVoice = { speak: speakText };

  // 2. Inject "Listen 🔊" Button inside Mission Box & "Portal 🏠" in Header
  function enhanceUI() {
    const headerStats = document.querySelector("header .stats");
    if (headerStats && !document.getElementById("aaPortalBackBtn")) {
      const backBtn = document.createElement("a");
      backBtn.id = "aaPortalBackBtn";
      backBtn.href = "../../index.html";
      backBtn.textContent = "🏠 Portal";
      backBtn.style.cssText =
        "background:#0f172a;color:#38bdf8;border:1px solid #38bdf8;padding:7px 12px;border-radius:999px;font-weight:800;font-size:0.85rem;text-decoration:none;";
      headerStats.prepend(backBtn);
    }

    const missionBox = document.querySelector(".mission-box");
    const missionText = document.getElementById("missionText");
    if (missionBox && missionText && !document.getElementById("aaListenBtn")) {
      const btn = document.createElement("button");
      btn.id = "aaListenBtn";
      btn.type = "button";
      btn.innerHTML = "🔊 Listen";
      btn.title = "Read mission aloud";
      btn.style.cssText =
        "background:rgba(56,189,248,0.18);color:#38bdf8;border:1px solid #38bdf8;border-radius:12px;padding:8px 13px;font-weight:800;font-size:0.88rem;cursor:pointer;white-space:nowrap;";
      btn.onclick = () => speakText(missionText.textContent);
      missionBox.appendChild(btn);
    }

    // 3. Add "Endless Practice Shuffle ♾️" button inside Recap Modal
    const modalCard = document.querySelector(".modal-card");
    if (modalCard && !document.getElementById("aaEndlessBtn")) {
      const endlessBtn = document.createElement("button");
      endlessBtn.id = "aaEndlessBtn";
      endlessBtn.type = "button";
      endlessBtn.textContent = "♾️ Endless Practice Round";
      endlessBtn.style.cssText =
        "margin-top:10px;width:100%;padding:12px;border-radius:12px;border:1px solid #a78bfa;background:rgba(167,139,250,0.18);color:#e9d5ff;font-weight:800;font-size:0.98rem;cursor:pointer;";
      endlessBtn.onclick = () => {
        const modal = document.getElementById("recapModal");
        if (modal) modal.classList.remove("open");
        if (typeof window.startEndlessRound === "function") {
          window.startEndlessRound();
        } else if (typeof LEVELS !== "undefined" && typeof loadLevel === "function") {
          const randIdx = Math.floor(Math.random() * LEVELS.length);
          loadLevel(randIdx);
          const pill = document.getElementById("levelPill");
          if (pill) pill.textContent = "♾️ Practice";
        }
      };
      modalCard.appendChild(endlessBtn);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enhanceUI);
  } else {
    enhanceUI();
  }
})();
