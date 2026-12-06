// ==========================================
// EXTRA/UI_PLUS.JS - Notifiche Toast + Scheda Completamento 100% & Record nel Menu
// ==========================================
(function () {
  if (typeof g === "undefined" || typeof state === "undefined") return;

  let readyForToasts = false;
  setTimeout(() => { readyForToasts = true; }, 350);

  // Pulizia automatica se un vecchio salvataggio aveva già i trofei nello zaino
  (function migrateOldTrophiesFromBag() {
    if (!Array.isArray(state.inventory)) return;
    if (!state.flags) state.flags = {};
    const legacy = [
      ["fascia_noi", "basket_reward_claimed"],
      ["stella_latta", "saloon_reward_claimed"],
      ["vinile_dub", "reggae_reward_claimed"]
    ];
    let changed = false;
    legacy.forEach(([itemId, flag]) => {
      if (state.inventory.includes(itemId)) {
        state.flags[flag] = true;
        state.inventory = state.inventory.filter((id) => id !== itemId);
        changed = true;
      }
    });
    if (changed && typeof saveGame === "function") saveGame();
  })();

  // ----------------------------------------
  // 1. SISTEMA NOTIFICHE TOAST (BANNER IN ALTO)
  // ----------------------------------------
  const bezel = document.querySelector(".screen-bezel");
  const toastQueue = [];
  let toastActive = false;
  let toastEl = null;

  if (bezel) {
    const oldToast = document.getElementById("game-toast");
    if (oldToast) oldToast.remove();

    toastEl = document.createElement("div");
    toastEl.id = "game-toast";
    bezel.appendChild(toastEl);
  }

  function processToastQueue() {
    if (!toastEl || toastActive || toastQueue.length === 0) return;
    toastActive = true;
    const item = toastQueue.shift();

    toastEl.className = `toast-${item.tone}`;
    toastEl.innerHTML =
      `<span class="toast-icon">${item.icon}</span>` +
      `<span class="toast-text">${item.text}</span>`;

    // Forza il reflow per animare sempre l'entrata
    void toastEl.offsetWidth;
    toastEl.classList.add("show");

    setTimeout(() => {
      toastEl.classList.remove("show");
      setTimeout(() => {
        toastActive = false;
        processToastQueue();
      }, 280);
    }, item.duration);
  }

  function showToast(text, opts = {}) {
    if (!toastEl || !text) return;
    const entry = {
      text: String(text),
      icon: opts.icon || "★",
      tone: opts.tone || "gold", // "gold" | "green" | "cyan" | "pink"
      duration: opts.duration || 2400
    };
    // Evita duplicati identici consecutivi in coda
    const last = toastQueue[toastQueue.length - 1];
    if (last && last.text === entry.text) return;

    toastQueue.push(entry);
    processToastQueue();
  }

  // ----------------------------------------
  // 2. CALCOLO COMPLETAMENTO 100% & RECORD ARCADE
  // ----------------------------------------
  function getCompletion() {
    const partyCount = Array.isArray(state.party) ? state.party.length : 0;
    const friendsRecruited = Math.min(6, partyCount); // 6 amici reclutabili -> 60%
    const bossDone = Boolean(state.flags && state.flags.boss_defeated); // 16%

    const hasBasket = Boolean(state.flags && state.flags.basket_reward_claimed);
    const hasSaloon = Boolean(state.flags && state.flags.saloon_reward_claimed);
    const hasReggae = Boolean(state.flags && state.flags.reggae_reward_claimed);
    const trophies = (hasBasket ? 1 : 0) + (hasSaloon ? 1 : 0) + (hasReggae ? 1 : 0); // 3 * 8% = 24%

    const totalSecrets = 5;
    const secretsFound = state.flags
      ? Object.keys(state.flags).filter(
          (k) => k.startsWith("ee_secret_") && Boolean(state.flags[k])
        ).length
      : 0;

    const percent = Math.min(
      100,
      friendsRecruited * 10 + (bossDone ? 16 : 0) + trophies * 8
    );

    return {
      percent,
      isComplete: percent >= 100,
      friendsRecruited,
      totalFriends: 6,
      bossDone,
      trophies,
      totalTrophies: 3,
      secrets: {
        found: Math.min(totalSecrets, secretsFound),
        total: totalSecrets,
        allFound: secretsFound >= totalSecrets
      },
      arcade: {
        basket: {
          trophy: hasBasket,
          best45: Number(g.getFlag("basket_best_45") || 0),
          best10: Number(g.getFlag("basket_best_10") || 0)
        },
        saloon: {
          trophy: hasSaloon,
          best: Number(g.getFlag("saloon_best_score") || 0)
        },
        reggae: {
          trophy: hasReggae,
          best: Number(g.getFlag("reggae_best_score") || 0)
        }
      }
    };
  }

  function check100Milestone() {
    if (!readyForToasts) return;
    const comp = getCompletion();
    if (comp.isComplete && !state.flags.completed_100_notified) {
      state.flags.completed_100_notified = true;
      if (typeof saveGame === "function") saveGame();
      showToast("COMPLETAMENTO 100%! SEI UNA LEGGENDA DI VALLÀ!", {
        icon: "👑",
        tone: "gold",
        duration: 3600
      });
    }
  }

  // ----------------------------------------
  // 3. HOOK AUTOMATICI SU AMICI, OGGETTI, RECORD & CHECKPOINT
  // ----------------------------------------
  const origRecruit = g.recruitFriend.bind(g);
  g.recruitFriend = function (id) {
    const already = g.hasFriend(id);
    origRecruit(id);
    if (!already && readyForToasts && g.hasFriend(id)) {
      const f = typeof FRIENDS_DB !== "undefined" ? FRIENDS_DB[id] : null;
      const name = f ? f.name : id;
      showToast(`${name} è nella compagnia! (${1 + state.party.length}/7)`, {
        icon: "★",
        tone: "green",
        duration: 2700
      });
      check100Milestone();
    }
  };

  const origGiveItem = g.giveItem.bind(g);
  g.giveItem = function (id) {
    const already = g.hasItem(id);
    origGiveItem(id);
    if (!already && readyForToasts && g.hasItem(id)) {
      const item = typeof ITEMS_DB !== "undefined" ? ITEMS_DB[id] : null;
      const label = item && item.name ? item.name : id;
      showToast(`Ottieni: ${label}`, {
        icon: "🎒",
        tone: "cyan",
        duration: 2200
      });
    }
  };

  const RECORD_LABELS = {
    basket_best_45: "Basket 45s",
    basket_best_10: "Basket 10 Tiri",
    saloon_best_score: "Saloon Vedelago",
    reggae_best_score: "DJ Set Reggae"
  };

  const TROPHY_FLAGS = {
    basket_reward_claimed: "Fascia del Noi",
    saloon_reward_claimed: "Stella di Latta",
    reggae_reward_claimed: "Vinile Dub Infernale"
  };

  const origSetFlag = g.setFlag.bind(g);
  g.setFlag = function (key, val) {
    const prevVal = g.getFlag(key);
    origSetFlag(key, val);
    if (!readyForToasts) return;

    // Sblocco trofeo arcade (solo nei Progressi, non nello zaino)
    if (TROPHY_FLAGS[key] && val && !prevVal) {
      showToast(`TROFEO SBLOCCATO: ${TROPHY_FLAGS[key]}!`, {
        icon: "🏆",
        tone: "gold",
        duration: 3000
      });
      check100Milestone();
      return;
    }

    // Nuovo record nei minigiochi arcade
    if (RECORD_LABELS[key] && Number(val) > Number(prevVal || 0)) {
      showToast(`Nuovo Record ${RECORD_LABELS[key]}: ${val} PT!`, {
        icon: "🔥",
        tone: "pink",
        duration: 2600
      });
      return;
    }

    // Sconfitta Boss Finale
    if (key === "boss_defeated" && val && !prevVal) {
      showToast("BOSS SCONFITTO! VALLÀ È SALVA!", {
        icon: "🏆",
        tone: "gold",
        duration: 3200
      });
      check100Milestone();
      return;
    }

    // Checkpoint nei minigiochi delle quest
    if (
      (key === "albi_ch_cleared" && Number(val) > Number(prevVal || 0) && Number(val) < 3) ||
      (key === "face_garments_done" && Number(val) > Number(prevVal || 0) && Number(val) < 3) ||
      (key === "cri_run_done" && val && !prevVal) ||
      (key === "cri_gym_done" && val && !prevVal)
    ) {
      showToast("Checkpoint salvato!", {
        icon: "💾",
        tone: "green",
        duration: 2000
      });
    }
  };

  // ----------------------------------------
  // 4. SCHEDA PROGRESSI & RECORD NEL MENU DI PAUSA (2 TAB)
  // ----------------------------------------
  (function initMenuTabsAndStats() {
    const menuOverlay = document.getElementById("menu-overlay");
    const menuPanels = menuOverlay ? menuOverlay.querySelector(".menu-panels") : null;
    if (!menuOverlay || !menuPanels) return;

    let currentTab = "travel"; // "travel" | "stats"

    // Barra Tab compatta
    const tabBar = document.createElement("div");
    tabBar.className = "menu-tabs";
    tabBar.innerHTML =
      `<button type="button" class="menu-tab active" data-tab="travel">VIAGGIO</button>` +
      `<button type="button" class="menu-tab" data-tab="stats">PROGRESSI <span id="tab-pct-badge">0%</span></button>`;

    const questBox = document.getElementById("menu-quest-box");
    menuOverlay.insertBefore(tabBar, questBox || menuPanels);

    // Pannello Progressi & Record
    const statsPanel = document.createElement("div");
    statsPanel.id = "menu-stats-panel";
    statsPanel.className = "menu-stats-panel hidden";
    menuOverlay.insertBefore(statsPanel, menuPanels.nextSibling);

    const btnTravel = tabBar.querySelector('[data-tab="travel"]');
    const btnStats = tabBar.querySelector('[data-tab="stats"]');
    const pctBadge = tabBar.querySelector("#tab-pct-badge");

    function renderStatsPanel() {
      const c = getCompletion();
      if (pctBadge) pctBadge.textContent = `${c.percent}%`;

      const b = c.arcade.basket;
      const s = c.arcade.saloon;
      const r = c.arcade.reggae;
      const sec = c.secrets;

      statsPanel.innerHTML =
        `<div class="stats-progress-card">` +
          `<div class="stats-progress-head">` +
            `<span>${c.isComplete ? "👑 COMPLETAMENTO TOTALE!" : "★ COMPLETAMENTO"}</span>` +
            `<strong style="color:${c.isComplete ? "#ffd166" : "#06d6a0"}">${c.percent}%</strong>` +
          `</div>` +
          `<div class="stats-bar-track">` +
            `<div class="stats-bar-fill${c.isComplete ? " complete" : ""}" style="width:${c.percent}%"></div>` +
          `</div>` +
          `<div class="stats-milestones">` +
            `<span>Amici: <b>${1 + c.friendsRecruited}/7</b></span>` +
            `<span>Boss: <b style="color:${c.bossDone ? "#06d6a0" : "#8d99ae"}">${c.bossDone ? "BATTUTO ✓" : "—"}</b></span>` +
            `<span>Trofei: <b>${c.trophies}/${c.totalTrophies}</b></span>` +
          `</div>` +
        `</div>` +
        `<div class="stats-arcade-list">` +
          `<div class="stats-arcade-row">` +
            `<span class="arcade-name">🏀 Campetto «Noi»</span>` +
            `<span class="arcade-rec">45s: <b>${b.best45}</b> • 10T: <b>${b.best10}</b></span>` +
            `<span class="arcade-trophy ${b.trophy ? "won" : ""}">${b.trophy ? "🏆 Fascia" : "🔒 20/18 PT"}</span>` +
          `</div>` +
          `<div class="stats-arcade-row">` +
            `<span class="arcade-name">🤠 Saloon Vedelago</span>` +
            `<span class="arcade-rec">Rec: <b>${s.best} PT</b></span>` +
            `<span class="arcade-trophy ${s.trophy ? "won" : ""}">${s.trophy ? "⭐ Stella" : "🔒 12.000"}</span>` +
          `</div>` +
          `<div class="stats-arcade-row">` +
            `<span class="arcade-name">💿 DJ Casetta Riese</span>` +
            `<span class="arcade-rec">Rec: <b>${r.best} PT</b></span>` +
            `<span class="arcade-trophy ${r.trophy ? "won" : ""}">${r.trophy ? "💿 Vinile" : "🔒 20.000"}</span>` +
          `</div>` +
          `<div class="stats-arcade-row stats-secret-row">` +
            `<span class="arcade-name">🕵️ Segreti</span>` +
            `<span class="arcade-rec">Trovati: <b>${sec.found}/${sec.total}</b></span>` +
            `<span class="arcade-trophy ${sec.allFound ? "won-secret" : ""}">${sec.allFound ? "🔍 Lente" : "Bonus"}</span>` +
          `</div>` +
        `</div>`;
    }

    function applyTab(tab) {
      currentTab = tab;
      const isTravel = tab === "travel";
      btnTravel.classList.toggle("active", isTravel);
      btnStats.classList.toggle("active", !isTravel);

      const qb = document.getElementById("menu-quest-box");
      if (qb) qb.style.display = isTravel ? "" : "none";
      menuPanels.style.display = isTravel ? "" : "none";
      statsPanel.classList.toggle("hidden", isTravel);

      if (!isTravel) renderStatsPanel();
    }

    btnTravel.addEventListener("click", () => {
      if (typeof playBeep === "function") playBeep(520, 0.03, "square", 0.03);
      applyTab("travel");
    });

    btnStats.addEventListener("click", () => {
      if (typeof playBeep === "function") playBeep(600, 0.03, "square", 0.03);
      applyTab("stats");
    });

    // Su PC puoi cambiare tab anche con Freccia Sinistra / Destra dentro il Menu
    window.addEventListener("keydown", (e) => {
      if (typeof menuOpen === "undefined" || !menuOpen) return;
      if (e.code === "ArrowRight" || e.code === "KeyD") {
        if (currentTab !== "stats") {
          if (typeof playBeep === "function") playBeep(600, 0.03, "square", 0.03);
          applyTab("stats");
        }
      } else if (e.code === "ArrowLeft" || e.code === "KeyA") {
        if (currentTab !== "travel") {
          if (typeof playBeep === "function") playBeep(520, 0.03, "square", 0.03);
          applyTab("travel");
        }
      }
    });

    // Su mobile consente di cambiare tab nel Menu sia con tap sia con swipe sul D-Pad
    const switchMenuTab = (dir) => {
      if (typeof menuOpen === "undefined" || !menuOpen) return;
      if (dir === "left" && currentTab !== "travel") {
        if (typeof playBeep === "function") playBeep(520, 0.03, "square", 0.03);
        applyTab("travel");
      } else if (dir === "right" && currentTab !== "stats") {
        if (typeof playBeep === "function") playBeep(600, 0.03, "square", 0.03);
        applyTab("stats");
      }
    };

    window.addEventListener("dpad-dir", (e) => switchMenuTab(e.detail));

    const dpadLeftBtn = document.querySelector('[data-action="left"]');
    const dpadRightBtn = document.querySelector('[data-action="right"]');
    if (dpadLeftBtn) {
      dpadLeftBtn.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch" && window.__dpadSwipeEnabled) return;
        switchMenuTab("left");
      });
    }
    if (dpadRightBtn) {
      dpadRightBtn.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch" && window.__dpadSwipeEnabled) return;
        switchMenuTab("right");
      });
    }

    // Quando si apre il menu aggiorna subito la percentuale e torna alla tab Viaggio
    const obs = new MutationObserver(() => {
      if (!menuOverlay.classList.contains("hidden")) {
        renderStatsPanel();
        applyTab("travel");
      }
    });
    obs.observe(menuOverlay, { attributes: true, attributeFilter: ["class"] });
    renderStatsPanel();
  })();

  if (window.EXTRA) {
    EXTRA.toast = showToast;
  }

  window.UI_PLUS = {
    toast: showToast,
    getCompletion,
    isComplete100: () => getCompletion().isComplete
  };
})();