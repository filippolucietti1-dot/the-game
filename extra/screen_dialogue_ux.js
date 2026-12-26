// ==========================================
// EXTRA/SCREEN_DIALOGUE_UX.JS
// Modalità Schermo Grande (⛶ / tasto F) + Tap/Click diretto su Dialoghi e Scelte
// ==========================================
(function () {
  const BIG_SCREEN_KEY = "the_game_big_screen_v1";
  const shell = document.getElementById("console-shell");
  const topRightBtns = document.querySelector(".top-right-btns") || document.querySelector(".controls-right");

  // ----------------------------------------
  // 1. MODALITÀ SCHERMO GRANDE (NASCONDI PAD & ESPANDI)
  // ----------------------------------------


  const isCoarsePointer = () =>
    typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

  const canUseBigScreen = () =>
    !isCoarsePointer() || Boolean(window.GAMEPAD_CONNECTED);

  let bigScreen = false;
  try {
    bigScreen = !isCoarsePointer() && localStorage.getItem(BIG_SCREEN_KEY) === "1";
  } catch (e) {}
  let expandBtn = null;

  function applyBigScreen(save = false) {
    if (!canUseBigScreen()) bigScreen = false;
    if (shell) {
      shell.classList.toggle("big-screen", bigScreen);
    }
    if (expandBtn) {
      expandBtn.textContent = bigScreen ? "🎮" : "⛶";
      expandBtn.classList.toggle("is-big", bigScreen);
      expandBtn.title = bigScreen ? "Mostra comandi (F)" : "Schermo grande (F)";
      expandBtn.setAttribute("aria-label", bigScreen ? "Mostra comandi" : "Schermo grande");
    }
    if (save) {
      try {
        localStorage.setItem(BIG_SCREEN_KEY, bigScreen ? "1" : "0");
      } catch (e) {}
    }
  }

  function toggleBigScreen() {
    if (!canUseBigScreen()) return;
    bigScreen = !bigScreen;
    applyBigScreen(true);
    if (typeof initAudio === "function") initAudio();
    if (typeof playBeep === "function") {
      playBeep(bigScreen ? 680 : 480, 0.045, "triangle", 0.035);
    }
  }

  if (topRightBtns) {
    const oldBtn = document.getElementById("btn-bigscreen");
    if (oldBtn) oldBtn.remove();

    expandBtn = document.createElement("button");
    expandBtn.id = "btn-bigscreen";
    expandBtn.type = "button";
    expandBtn.className = "expand-btn";
    expandBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleBigScreen();
    });
    topRightBtns.appendChild(expandBtn);
  }

    // Scorciatoia da tastiera PC: premi F per attivare/disattivare Schermo Grande
  window.addEventListener("keydown", (e) => {
    if (window.LEADERBOARD_TYPING) return;
    if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      toggleBigScreen();
    }
  });

  applyBigScreen(false);


  // ----------------------------------------
  // 2. TOCCA / CLICCA DIRETTAMENTE DIALOGHI E SCELTE
  // ----------------------------------------
  if (typeof canvas !== "undefined" && canvas && typeof ctx !== "undefined" && ctx) {
    function toLogicalCoords(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
        y: ((e.clientY - rect.top) / rect.height) * VIEW_H
      };
    }

    // Calcola l'esatta geometria del riquadro scelte disegnato da game.js
    function getChoiceBoxRect() {
      if (typeof dialogue === "undefined" || !dialogue.choices || dialogue.choices.length === 0) {
        return null;
      }
      const boxX = 12;
      const boxY = VIEW_H - 88;
      const boxW = VIEW_W - 24;

      ctx.save();
      ctx.font = "bold 12px monospace";
      let maxW = 160;
      dialogue.choices.forEach((c) => {
        const w = ctx.measureText(c.text).width + 36;
        if (w > maxW) maxW = w;
      });
      ctx.restore();

      const cW = Math.min(maxW, VIEW_W - 36);
      const cH = dialogue.choices.length * 24 + 14;
      const cX = boxX + boxW - cW;
      const cY = boxY - cH - 8;
      return { x: cX, y: cY, w: cW, h: cH };
    }

    function getChoiceIndexAt(px, py, pad = 4) {
      const box = getChoiceBoxRect();
      if (!box) return -1;
      if (
        px < box.x - pad ||
        px > box.x + box.w + pad ||
        py < box.y - pad ||
        py > box.y + box.h + pad
      ) {
        return -1;
      }
      const raw = Math.floor((py - (box.y + 7)) / 24);
      return Math.max(0, Math.min(dialogue.choices.length - 1, raw));
    }

    function canTapDialogue() {
      return (
        typeof gameStarted !== "undefined" &&
        gameStarted &&
        typeof menuOpen !== "undefined" &&
        !menuOpen &&
        typeof transition !== "undefined" &&
        !transition.active &&
        typeof dialogue !== "undefined" &&
        dialogue.active
      );
    }

    // Tap / Click su #gameCanvas durante un dialogo
    canvas.addEventListener("pointerdown", (e) => {
      if (!canTapDialogue()) return;
      e.preventDefault();
      if (typeof initAudio === "function") initAudio();

      const pt = toLogicalCoords(e);

      // Se sono visibili le opzioni di risposta, seleziona quella toccata
      if (typeof isChoiceVisible === "function" && isChoiceVisible()) {
        const idx = getChoiceIndexAt(pt.x, pt.y, 5);
        if (idx >= 0) {
          dialogue.choiceIndex = idx;
          advanceDialogue();
        }
        return;
      }

      // Altrimenti manda avanti (o completa la battitura) toccando ovunque sullo schermo
      if (typeof advanceDialogue === "function") {
        advanceDialogue();
      }
    });

    // Su PC: muovendo il mouse sulle scelte sposta subito il cursore ▶ e mostra il puntatore
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;

      if (!canTapDialogue()) {
        if (canvas.style.cursor) canvas.style.cursor = "";
        return;
      }

      const pt = toLogicalCoords(e);
      if (typeof isChoiceVisible === "function" && isChoiceVisible()) {
        const idx = getChoiceIndexAt(pt.x, pt.y, 2);
        canvas.style.cursor = idx >= 0 ? "pointer" : "default";
        if (idx >= 0 && idx !== dialogue.choiceIndex) {
          dialogue.choiceIndex = idx;
          if (typeof playBeep === "function") playBeep(640, 0.025, "square", 0.025);
        }
      } else {
        canvas.style.cursor = "pointer";
      }
    });
  }

  window.SCREEN_UX = {
    toggleBigScreen,
    syncBigScreen: () => applyBigScreen(false),
    isBigScreen: () => bigScreen
  };
})();