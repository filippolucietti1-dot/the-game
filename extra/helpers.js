// ==========================================
// EXTRA/HELPERS.JS - Toolkit condiviso per Quest, Secondarie e Boss
// ==========================================
const EXTRA = {
  // ----------------------------------------
  // 1. OGGETTI INVENTARIO
  // ----------------------------------------
  addItem(id, name, description = "") {
    ITEMS_DB[id] = { id, name, description };
  },

  // ----------------------------------------
  // 2. GESTIONE ENTITÀ SULLE MAPPE
  // ----------------------------------------
  getEntity(mapId, entityId) {
    const map = MAPS[mapId];
    if (!map || !map.entities) return null;
    return map.entities.find((e) => e.id === entityId) || null;
  },

  upsertEntity(mapId, entity) {
    const map = MAPS[mapId];
    if (!map) {
      console.warn(`[EXTRA] Mappa inesistente: ${mapId}`);
      return;
    }
    if (!map.entities) map.entities = [];
    const idx = map.entities.findIndex((e) => e.id === entity.id);
    if (idx >= 0) {
      map.entities[idx] = entity;
    } else {
      map.entities.push(entity);
    }
  },

  patchEntity(mapId, entityId, patch) {
    const ent = this.getEntity(mapId, entityId);
    if (!ent) {
      console.warn(`[EXTRA] Entità "${entityId}" non trovata in "${mapId}"`);
      return false;
    }
    Object.assign(ent, patch);
    return true;
  },

  setInteract(mapId, entityId, interactFn) {
    return this.patchEntity(mapId, entityId, { interact: interactFn });
  },

  removeEntity(mapId, entityId) {
    const map = MAPS[mapId];
    if (!map || !map.entities) return;
    map.entities = map.entities.filter((e) => e.id !== entityId);
  },

  // ----------------------------------------
  // 3. GESTIONE MAPPA E PORTALI
  // ----------------------------------------
  setTile(mapId, x, y, char) {
    const map = MAPS[mapId];
    if (!map || !map.layout) return false;
    if (y < 0 || y >= map.layout.length) return false;
    const row = map.layout[y];
    if (x < 0 || x >= row.length) return false;
    map.layout[y] = row.slice(0, x) + char + row.slice(x + 1);
    return true;
  },

  upsertPortal(mapId, portal) {
    const map = MAPS[mapId];
    if (!map) {
      console.warn(`[EXTRA] Mappa inesistente: ${mapId}`);
      return;
    }
    if (!map.portals) map.portals = [];
    const idx = map.portals.findIndex((p) => p.x === portal.x && p.y === portal.y);
    if (idx >= 0) {
      map.portals[idx] = portal;
    } else {
      map.portals.push(portal);
    }
  },

  // ----------------------------------------
  // 4. DIALOGHI, AMICI & NPC
  // ----------------------------------------
  sayPortrait(speaker, lines, portrait, onEnd = null) {
    g.say(speaker, lines, onEnd);
    if (portrait) {
      dialogue.portrait = portrait;
    }
  },

  isDone(questKey) {
    return g.getFlag(questKey) === "done";
  },

  recruitedCount() {
    return state.party.length;
  },

  teleport(toMap, toX, toY, toDir = "down") {
    startTransition({ toMap, toX, toY, toDir });
  },

  unlockFriend(friendId) {
    g.setFlag(`unlock_${friendId}`, true);
  },

  isFriendUnlocked(friendId) {
    return Boolean(g.getFlag(`unlock_${friendId}`));
  },

  addNpc(mapId, cfg) {
    const speaker = cfg.speaker || cfg.name || cfg.id.toUpperCase();
    const shirtColor = cfg.shirtColor || "#6c757d";
    const hairColor = cfg.hairColor || "#2b2d42";
    const hairStyle = cfg.hairStyle || "parted";

    PORTRAITS_DB[speaker.toLowerCase()] = {
      kind: "human",
      shirtColor,
      hairColor,
      hairStyle
    };

    this.upsertEntity(mapId, {
      id: cfg.id,
      type: "npc",
      x: cfg.x,
      y: cfg.y,
      dir: cfg.dir || "down",
      shirtColor,
      hairColor,
      hairStyle,
      questMarker: cfg.questMarker,
      hidden: cfg.hidden,
      interact: cfg.interact || ((game) => {
        game.say(speaker, cfg.lines || ["..."]);
      })
    });
  },

  // ----------------------------------------
  // 5. SISTEMA QUEST (RIQUADRO HUD + MENU)
  // ----------------------------------------
  _quests: [],

  // resolver(g) restituisce null se nascosta, oppure:
  // { title, short, details, done, priority }
  registerQuest(id, resolver) {
    const idx = this._quests.findIndex((q) => q.id === id);
    if (idx >= 0) this._quests[idx].resolver = resolver;
    else this._quests.push({ id, resolver });
  },

  getQuests() {
    return this._quests
      .map((q) => {
        const res = q.resolver(g);
        return res ? { id: q.id, priority: 0, done: false, ...res } : null;
      })
      .filter(Boolean);
  },

  getActiveQuest() {
    const active = this.getQuests()
      .filter((q) => !q.done)
      .sort((a, b) => b.priority - a.priority);
    return active[0] || null;
  },

  // ----------------------------------------
  // 6. AUDIO RETRO
  // ----------------------------------------
  playJingle(notes, stepSec = 0.09, type = "square", volume = 0.045) {
    notes.forEach((freq, i) => {
      if (!freq) return;
      setTimeout(() => {
        playBeep(freq, stepSec + 0.03, type, volume);
      }, i * stepSec * 1000);
    });
  },

  playSuccess() {
    this.playJingle([523, 659, 784, 1046], 0.08, "square", 0.05);
  },

  playError() {
    this.playJingle([220, 175], 0.11, "sawtooth", 0.045);
  },

  playItem() {
    this.playJingle([659, 880], 0.08, "triangle", 0.05);
  },

// ----------------------------------------
  // 7. OVERLAY PER MINIGIOCHI E BOSS FIGHT
  // ----------------------------------------
  _overlayLatch: {
    up: false, down: false, left: false, right: false,
    a: false, b: false, menu: false
  },

  createOverlay(id = "minigameCanvas", zIndex = 20) {
    const bezel = document.querySelector(".screen-bezel");
    if (!bezel) return null;

    const existing = document.getElementById(id);
    if (existing) {
      if (typeof existing._forceClose === "function") {
        existing._forceClose();
      } else {
        if (typeof existing._cleanup === "function") existing._cleanup();
        existing.remove();
        if (existing._wasStarted) gameStarted = true;
      }
    }

    for (const k in inputDown) inputDown[k] = false;
    for (const k in inputJustPressed) inputJustPressed[k] = false;
    for (const k in this._overlayLatch) this._overlayLatch[k] = false;

    const wasStarted = gameStarted;
    gameStarted = false;

    const overlayCanvas = document.createElement("canvas");
    overlayCanvas.id = id;
    overlayCanvas.width = VIEW_W;
    overlayCanvas.height = VIEW_H;
    Object.assign(overlayCanvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      display: "block",
      zIndex: String(zIndex),
      imageRendering: "pixelated",
      touchAction: "none"
    });
    bezel.appendChild(overlayCanvas);

    const overlayCtx = overlayCanvas.getContext("2d");
    const latch = this._overlayLatch;
    const prevDown = {
      up: true, down: true, left: true, right: true,
      a: true, b: true, menu: true
    };
    let exitArmTimer = 0;

    let escHeld = false;
    const onEscDown = (e) => {
  if (window.LEADERBOARD_TYPING || e.code !== "Escape" || id === "partySleepCutscene") return;

      e.preventDefault();
      if (!e.repeat) {
        escHeld = true;
        inputDown.b = true;
        inputJustPressed.b = true;
      }
    };
    const onEscUp = (e) => {
      if (e.code !== "Escape" || !escHeld) return;
      escHeld = false;
      inputDown.b = false;
    };
    const cleanupEsc = () => {
      window.removeEventListener("keydown", onEscDown);
      window.removeEventListener("keyup", onEscUp);
    };
    overlayCanvas._cleanup = cleanupEsc;
    overlayCanvas._wasStarted = wasStarted;
    overlayCanvas._forceClose = null;
    window.addEventListener("keydown", onEscDown);
    window.addEventListener("keyup", onEscUp);

    return {
      onForceClose(fn) {
        overlayCanvas._forceClose = fn;
      },
      canvas: overlayCanvas,
      ctx: overlayCtx,

      justPressed(k) {
        return Boolean(latch[k] || (inputDown[k] && !prevDown[k]));
      },

      endFrame() {
        for (const k in prevDown) {
          prevDown[k] = Boolean(inputDown[k]);
          latch[k] = false;
        }
      },

      tickExit(dt) {
        if (exitArmTimer > 0) exitArmTimer = Math.max(0, exitArmTimer - dt);
      },

      resetExit() {
        exitArmTimer = 0;
      },

      tryExit(armSec = 2.0) {
        if (exitArmTimer > 0) {
          exitArmTimer = 0;
          return true;
        }
        exitArmTimer = armSec;
        if (typeof playBeep === "function") playBeep(320, 0.05, "triangle", 0.04);
        return false;
      },

      drawExitPrompt(targetCtx = overlayCtx) {
        if (exitArmTimer <= 0) return;
        const bw = 256;
        const bh = 22;
        const bx = Math.round((VIEW_W - bw) / 2);
        const by = VIEW_H - bh - 6;

        targetCtx.save();
        targetCtx.fillStyle = "rgba(14, 12, 24, 0.95)";
        targetCtx.fillRect(bx, by, bw, bh);
        targetCtx.strokeStyle = "#ffd166";
        targetCtx.lineWidth = 2;
        targetCtx.strokeRect(bx, by, bw, bh);
        targetCtx.font = "bold 10px monospace";
        targetCtx.textAlign = "center";
        targetCtx.fillStyle = "#ffd166";
        targetCtx.fillText("PREMI DI NUOVO [B] PER USCIRE", VIEW_W / 2, by + 14);
        targetCtx.restore();
      },

      close() {
        cleanupEsc();
        exitArmTimer = 0;
        for (const k in inputDown) inputDown[k] = false;
        for (const k in inputJustPressed) inputJustPressed[k] = false;
        for (const k in latch) latch[k] = false;
        overlayCanvas.remove();
        gameStarted = wasStarted;
      }
    };
  }
};

// Aggancia inputJustPressed per non perdere mai tap touch < 1 frame negli overlay
(function hookOverlayInputLatch() {
  if (typeof inputJustPressed === "undefined") return;
  Object.keys(EXTRA._overlayLatch).forEach((k) => {
    let val = Boolean(inputJustPressed[k]);
    Object.defineProperty(inputJustPressed, k, {
      enumerable: true,
      configurable: true,
      get() { return val; },
      set(next) {
        val = Boolean(next);
        if (val) EXTRA._overlayLatch[k] = true;
      }
    });
  });
})();

window.EXTRA = EXTRA;

// Inserisce e aggiorna automaticamente il riquadro Missioni nel Menu di pausa
(function initMenuQuestPanel() {
  const menuOverlay = document.getElementById("menu-overlay");
  const menuPanels = menuOverlay ? menuOverlay.querySelector(".menu-panels") : null;
  if (!menuOverlay || !menuPanels) return;

  const questBox = document.createElement("div");
  questBox.id = "menu-quest-box";
  Object.assign(questBox.style, {
    width: "100%",
    maxWidth: "420px",
    background: "#1b1b2e",
    border: "2px solid #ffd166",
    borderRadius: "6px",
    padding: "5px 8px",
    textAlign: "left",
    fontSize: "10px",
    lineHeight: "1.35",
    color: "#e8e8f5"
  });
  menuOverlay.insertBefore(questBox, menuPanels);

  function refreshQuestPanel() {
    const active = EXTRA.getActiveQuest();
    if (active) {
      questBox.innerHTML =
        `<div style="color:#ffd166;font-weight:bold;margin-bottom:2px;">★ OBIETTIVO: ${active.title}</div>` +
        `<div>${active.details || active.short}</div>`;
    } else {
      questBox.innerHTML =
        `<div style="color:#06d6a0;font-weight:bold;">★ OBIETTIVO</div>` +
        `<div>Esplora Vallà, Vedelago e Riese per riunire la compagnia!</div>`;
    }
  }

  const obs = new MutationObserver(() => {
    if (!menuOverlay.classList.contains("hidden")) {
      refreshQuestPanel();
    }
  });
  obs.observe(menuOverlay, { attributes: true, attributeFilter: ["class"] });
  refreshQuestPanel();
})();