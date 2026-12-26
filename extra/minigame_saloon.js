// ==========================================
// THE GAME - Minigioco Tiro alle Lattine (Saloon di Vedelago)
// ==========================================
(function () {
  if (typeof MAPS === "undefined" || !MAPS.vedelago) return;

  // 2. Piazza automaticamente il Cowboy davanti al Saloon di Vedelago
  function installSaloonNpc() {
    const map = MAPS.vedelago;
    if (!map || !map.layout) return;
    if (!Array.isArray(map.entities)) map.entities = [];
    if (map.entities.some((e) => e.id === "cowboy_saloon_npc")) return;

    const rows = map.layout.length;
    const cols = map.layout[0].length;

    const isFree = (tx, ty) => {
      if (ty < 0 || ty >= rows || tx < 0 || tx >= cols) return false;
      const ch = map.layout[ty][tx];
      if (typeof SOLID_CHARS !== "undefined" && SOLID_CHARS.has(ch)) return false;
      if (map.entities.some((e) => e.x === tx && e.y === ty)) return false;
      if ((map.portals || []).some((p) => p.x === tx && p.y === ty)) return false;
      return ch === "." || ch === "v" || ch === "d" || ch === "Q" || ch === "k";
    };

    const candidates = [];

    // Prima cerca un'entità o cartello legato al Saloon
    const saloonRef = map.entities.find((e) => /saloon/i.test(e.id || ""));
    if (saloonRef) {
      candidates.push(
        { x: saloonRef.x + 1, y: saloonRef.y + 1 },
        { x: saloonRef.x - 1, y: saloonRef.y + 1 },
        { x: saloonRef.x + 2, y: saloonRef.y + 1 },
        { x: saloonRef.x - 2, y: saloonRef.y + 1 },
        { x: saloonRef.x + 1, y: saloonRef.y },
        { x: saloonRef.x - 1, y: saloonRef.y },
        { x: saloonRef.x, y: saloonRef.y + 1 }
      );
    }

    // Poi cerca porte chiuse ('D') di edifici western ('J'/'I') come il Saloon
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const ch = map.layout[r][c];
        const left = map.layout[r][c - 1];
        const right = map.layout[r][c + 1];
        if (ch === "D" && (left === "I" || right === "I")) {
          candidates.push(
            { x: c - 1, y: r + 1 },
            { x: c + 1, y: r + 1 },
            { x: c, y: r + 1 },
            { x: c, y: r + 2 }
          );
        }
      }
    }

    // Fallback: una casella libera nella zona centrale di Vedelago
    const midC = Math.floor(cols / 2);
    const midR = Math.floor(rows / 2);
    for (let rad = 0; rad < 10; rad++) {
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          candidates.push({ x: midC + dx, y: midR + dy });
        }
      }
    }

    const spot = candidates.find((p) => isFree(p.x, p.y));
    if (!spot) return;

    if (typeof PORTRAITS_DB !== "undefined") {
      PORTRAITS_DB["billy del saloon"] = {
        kind: "human",
        shirtColor: "#9c4328",
        hairColor: "#4a2810",
        hairStyle: "cowboy"
      };
    }

    map.entities.push({
      id: "cowboy_saloon_npc",
      type: "npc",
      x: spot.x,
      y: spot.y,
      dir: "down",
      shirtColor: "#9c4328",
      hairColor: "#4a2810",
      hairStyle: "cowboy",
      interact(gameApi) {
        const best = gameApi.getFlag("saloon_best_score") || 0;
        const hasPrize = Boolean(gameApi.getFlag("saloon_reward_claimed"));
        const intro = hasPrize
          ? `Ehi pistolero! Il poligono nel retro del Saloon è sempre aperto. Record attuale: ${best} PT. Facciamo un altro giro?`
          : `Il Saloon è chiuso per siesta, ma sul retro ho montato il tiro alle lattine! Supera 12000 PT e ti becchi la mia Stella di Latta. (Tuo record: ${best} PT)`;

        gameApi.ask("BILLY DEL SALOON", intro, [
          {
            text: `Spara alle lattine (Rec: ${best})`,
            action: () => openSaloon()
          },
          {
            text: "🏆 Classifica Amici",
            action: () => window.LEADERBOARD && LEADERBOARD.openOverlay("saloon")
          },
          {
            text: "Come si gioca?",
            action: () => {
              gameApi.say("BILLY DEL SALOON", [
                "TOCCA o CLICCA direttamente sulle lattine per sparare! (Oppure usa Frecce/D-Pad per mirare e [A / SPAZIO] per fare fuoco).",
                "Lattina classica = 100 PT. Lattina d'ORO = 250 PT + 2 secondi extra! Le serie senza errori moltiplicano i punti fino a x3.",
                "Occhio alle bottiglie ROSSE con la croce: non sparargli! Hai 6 colpi nel tamburo (ricarica automatica o tasto R)."
              ]);
            }
          },
          {
            text: "Passo dopo",
            action: () => gameApi.say("BILLY DEL SALOON", ["Io resto all'ombra del Saloon, torna quando hai il grilletto caldo!"])
          }
        ]);
      }
    });
  }

  installSaloonNpc();

  // 3. Canvas dedicato sopra #gameCanvas
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  const sCanvas = document.createElement("canvas");
  sCanvas.id = "saloonCanvas";
  sCanvas.width = 480;
  sCanvas.height = 288;
  Object.assign(sCanvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    display: "none",
    zIndex: "18",
    imageRendering: "pixelated",
    touchAction: "none",
    cursor: "crosshair"
  });
  bezel.appendChild(sCanvas);

  const sctx = sCanvas.getContext("2d");
  const W = 480;
  const H = 288;

  // 12 postazioni fisse su 3 fasce (Scaffale alto, Bancone, Barili davanti)
  const SLOTS = [
    // Tier 0: Scaffale alto (lontano)
    { id: 0, tier: 0, x: 96,  baseY: 102, w: 16, h: 24 },
    { id: 1, tier: 0, x: 192, baseY: 102, w: 16, h: 24 },
    { id: 2, tier: 0, x: 288, baseY: 102, w: 16, h: 24 },
    { id: 3, tier: 0, x: 384, baseY: 102, w: 16, h: 24 },
    // Tier 1: Bancone del Saloon (medio)
    { id: 4, tier: 1, x: 74,  baseY: 168, w: 19, h: 28 },
    { id: 5, tier: 1, x: 184, baseY: 168, w: 19, h: 28 },
    { id: 6, tier: 1, x: 296, baseY: 168, w: 19, h: 28 },
    { id: 7, tier: 1, x: 406, baseY: 168, w: 19, h: 28 },
    // Tier 2: Barili in primo piano (vicino)
    { id: 8,  tier: 2, x: 98,  baseY: 234, w: 22, h: 32 },
    { id: 9,  tier: 2, x: 198, baseY: 234, w: 22, h: 32 },
    { id: 10, tier: 2, x: 298, baseY: 234, w: 22, h: 32 },
    { id: 11, tier: 2, x: 398, baseY: 234, w: 22, h: 32 }
  ];

  let active = false;
  let rafId = null;
  let lastTs = 0;

  const sm = {
    phase: "playing", // "playing" | "results"
    timeLeft: 35,
    score: 0,
    hits: 0,
    shotsFired: 0,
    goldHits: 0,
    penalties: 0,
    combo: 0,
    bestCombo: 0,

    // Revolver 6 colpi
    ammo: 6,
    maxAmmo: 6,
    reloading: false,
    reloadTimer: 0,
    reloadDuration: 0.68,

    // Mirino
    aimX: W / 2,
    aimY: H / 2,
    usingPad: false,
    move: { up: false, down: false, left: false, right: false },
    recoilT: 0,
    flashT: 0,
    shakeT: 0,

    // Entità dinamiche
    targets: [],
    flyingCans: [],
    bulletMarks: [],
    particles: [],
    floatingTexts: [],
    spawnTimer: 0.35,

    // Risultati
    prevBest: 0,
    isNewRecord: false,
    wonPrizeNow: false,
    resultsLockT: 0
  };

  function openRenameFromResults() {
    if (!window.LEADERBOARD) return;
    LEADERBOARD.askNickname((saved) => {
      if (saved && sm.score > 0) {
        LEADERBOARD.submit("saloon", sm.score);
      }
    });
  }

  // 4. Effetti audio Western (Web Audio)
    function playGunshotSfx() {
    if (window.AUDIO_MUTED || typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") return;
    try {
      const len = Math.floor(audioCtx.sampleRate * 0.12);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1600, audioCtx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(220, audioCtx.currentTime + 0.12);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
    } catch (e) {}
    if (typeof playBeep === "function") {
      playBeep(140, 0.06, "sawtooth", 0.05);
    }
  }


  function playCanPingSfx(isGold, combo) {
    if (typeof playBeep !== "function") return;
    const base = isGold ? 1120 : 780 + Math.min(combo, 10) * 45;
    playBeep(base, 0.06, "triangle", 0.06);
    setTimeout(() => playBeep(base * 1.32, 0.09, "sine", 0.05), 45);
  }

  function playPenaltySfx() {
    if (typeof playBeep !== "function") return;
    playBeep(180, 0.14, "sawtooth", 0.06);
    setTimeout(() => playBeep(125, 0.18, "sawtooth", 0.06), 95);
  }

  function playReloadSfx() {
    if (typeof playBeep !== "function") return;
    playBeep(340, 0.04, "square", 0.035);
    setTimeout(() => playBeep(520, 0.05, "square", 0.04), 180);
    setTimeout(() => playBeep(720, 0.06, "triangle", 0.045), 420);
  }

  // 5. Logica partita & bersagli
  function resetMatch() {
    sm.phase = "playing";
    sm.timeLeft = 35;
    sm.score = 0;
    sm.hits = 0;
    sm.shotsFired = 0;
    sm.goldHits = 0;
    sm.penalties = 0;
    sm.combo = 0;
    sm.bestCombo = 0;

    sm.ammo = sm.maxAmmo;
    sm.reloading = false;
    sm.reloadTimer = 0;

    sm.aimX = W / 2;
    sm.aimY = 160;
    sm.move = { up: false, down: false, left: false, right: false };
    sm.recoilT = 0;
    sm.flashT = 0;
    sm.shakeT = 0;

    sm.targets = [];
    sm.flyingCans = [];
    sm.bulletMarks = [];
    sm.particles = [];
    sm.floatingTexts = [];
    sm.spawnTimer = 0.25;

    sm.prevBest = (typeof g !== "undefined" && g.getFlag("saloon_best_score")) || 0;
    sm.isNewRecord = false;
    sm.resultsLockT = 0;

    // Fai spuntare subito 2 lattine iniziali
    spawnTarget("can");
    spawnTarget("can");

    if (typeof playBeep === "function") {
      playBeep(440, 0.06);
      setTimeout(() => playBeep(660, 0.1), 70);
    }
  }

  function getMultiplier() {
    if (sm.combo >= 8) return 3;
    if (sm.combo >= 4) return 2;
    return 1;
  }

  function spawnParticles(x, y, colors, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const spd = 45 + Math.random() * 115;
      sm.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        color: colors[i % colors.length],
        size: 2 + Math.floor(Math.random() * 2.5),
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    sm.floatingTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function spawnTarget(forcedKind = null) {
    const occupied = new Set(sm.targets.map((t) => t.slotId));
    const freeSlots = SLOTS.filter((s) => !occupied.has(s.id));
    if (freeSlots.length === 0) return;

    const slot = freeSlots[Math.floor(Math.random() * freeSlots.length)];

    let kind = forcedKind;
    if (!kind) {
      const r = Math.random();
      if (r < 0.17) kind = "gold";
      else if (r < 0.32 && sm.timeLeft < 32) kind = "bad";
      else kind = "can";
    }

    const progress = 1 - sm.timeLeft / 35; // 0 -> 1 man mano che passa il tempo
    let stayTime = 2.05 - progress * 0.55;
    if (kind === "gold") stayTime = 1.35 - progress * 0.25;
    if (kind === "bad") stayTime = 1.75;

    sm.targets.push({
      slotId: slot.id,
      tier: slot.tier,
      x: slot.x,
      baseY: slot.baseY,
      w: kind === "gold" ? Math.round(slot.w * 0.86) : slot.w,
      h: kind === "bad" ? slot.h + 4 : slot.h,
      kind, // "can" | "gold" | "bad"
      state: "rising", // "rising" | "up" | "falling"
      pop: 0,
      stayTimer: Math.max(0.85, stayTime),
      wobble: Math.random() * Math.PI * 2
    });
  }

  function startReload() {
    if (sm.reloading || sm.ammo === sm.maxAmmo || sm.phase !== "playing") return;
    sm.reloading = true;
    sm.reloadTimer = sm.reloadDuration;
    playReloadSfx();
  }

  function fireShot(sx, sy, isDirectPointer = false) {
    if (!active || sm.phase !== "playing") return;
    if (sm.reloading) return;
    if (sm.ammo <= 0) {
      startReload();
      return;
    }

    sm.ammo--;
    sm.shotsFired++;
    sm.recoilT = 0.14;
    sm.flashT = 0.08;
    sm.shakeT = 0.09;
    playGunshotSfx();

    const pad = isDirectPointer ? 8 : 11;
    let hitIndex = -1;

    // Controlla prima i bersagli in primo piano (tier più alto davanti!)
    for (let i = sm.targets.length - 1; i >= 0; i--) {
      const t = sm.targets[i];
      if (t.pop < 0.28) continue;
      const curH = t.h * t.pop;
      const left = t.x - t.w / 2 - pad;
      const right = t.x + t.w / 2 + pad;
      const top = t.baseY - curH - pad;
      const bottom = t.baseY + 4;

      if (sx >= left && sx <= right && sy >= top && sy <= bottom) {
        if (hitIndex === -1 || t.tier > sm.targets[hitIndex].tier) {
          hitIndex = i;
        }
      }
    }

    if (hitIndex !== -1) {
      const t = sm.targets.splice(hitIndex, 1)[0];
      const hitY = t.baseY - (t.h * t.pop) / 2;

      if (t.kind === "bad") {
        // Colpita la bottiglia "NO!" dello Sceriffo
        sm.penalties++;
        sm.combo = 0;
        sm.score = Math.max(0, sm.score - 100);
        sm.shakeT = 0.24;
        playPenaltySfx();
        spawnParticles(t.x, hitY, ["#ef476f", "#ffffff", "#9d0208"], 14);
        addFloatingText(t.x, hitY - 8, "-100 NO!", "#ef476f");
      } else {
        sm.hits++;
        sm.combo++;
        if (sm.combo > sm.bestCombo) sm.bestCombo = sm.combo;
        const mult = getMultiplier();
        const basePts = t.kind === "gold" ? 250 : 100;
        const pts = basePts * mult;
        sm.score += pts;

        if (t.kind === "gold") {
          sm.goldHits++;
          sm.timeLeft = Math.min(45, sm.timeLeft + 2);
          addFloatingText(t.x, hitY - 12, `+${pts} (+2s!)`, "#ffd166");
          spawnParticles(t.x, hitY, ["#ffd166", "#ffffff", "#ff9f1c"], 16);
        } else {
          const label = mult > 1 ? `+${pts} x${mult}` : `+${pts}`;
          addFloatingText(t.x, hitY - 10, label, mult >= 3 ? "#ff9f1c" : "#06d6a0");
          spawnParticles(t.x, hitY, ["#e9ecef", "#ffd166", "#ef476f"], 11);
        }

        playCanPingSfx(t.kind === "gold", sm.combo);

        // Fai volare via la lattina colpita!
        sm.flyingCans.push({
          x: t.x,
          y: hitY,
          w: t.w,
          h: t.h,
          kind: t.kind,
          vx: (t.x - sx) * 5 + (Math.random() - 0.5) * 140,
          vy: -220 - Math.random() * 90,
          rot: 0,
          vrot: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 7),
          life: 1.0
        });
      }
    } else {
      // Colpo a vuoto sul legno
      sm.combo = 0;
      sm.bulletMarks.push({ x: sx, y: sy, life: 2.2 });
      if (sm.bulletMarks.length > 14) sm.bulletMarks.shift();
      spawnParticles(sx, sy, ["#bc8a5f", "#6c462b", "#e9ecef"], 6);
    }

    if (sm.ammo === 0) {
      startReload();
    }
  }

  function finishMatch() {
    sm.phase = "results";
    sm.resultsLockT = 0.45;

    if (typeof g !== "undefined") {
      const played = (g.getFlag("saloon_games_played") || 0) + 1;
      g.setFlag("saloon_games_played", played);
      if (sm.score > sm.prevBest) {
        g.setFlag("saloon_best_score", sm.score);
        sm.isNewRecord = true;
      }
      if (sm.score >= 12000 && !g.getFlag("saloon_reward_claimed")) {
        g.setFlag("saloon_reward_claimed", true);
        sm.wonPrizeNow = true;
        sm.wonPrizeScore = sm.score;
      }
    }

    if (window.LEADERBOARD) {
      LEADERBOARD.submit("saloon", sm.score);
    }

    if (typeof playBeep === "function") {
      if (sm.isNewRecord || sm.wonPrizeNow) {
        playBeep(523, 0.08);
        setTimeout(() => playBeep(659, 0.08), 85);
        setTimeout(() => playBeep(784, 0.1), 170);
        setTimeout(() => playBeep(1046, 0.2), 265);
      } else {
        playBeep(392, 0.1, "triangle");
        setTimeout(() => playBeep(294, 0.16, "triangle"), 110);
      }
    }
  }

  // 6. Apertura / Chiusura sicura
  function clearRpgInputs() {
    document.querySelectorAll("[data-action].active").forEach((el) => el.classList.remove("active"));
    if (typeof inputDown !== "undefined") {
      for (const k in inputDown) inputDown[k] = false;
    }
    if (typeof clearJustPressed === "function") clearJustPressed();
  }

  function openSaloon() {
    if (active) return;
    if (typeof initAudio === "function") initAudio();
    if (typeof dialogue !== "undefined") dialogue.active = false;
    if (typeof gameStarted !== "undefined") gameStarted = false;
    clearRpgInputs();

    active = true;
    sm.wonPrizeNow = false;
    sm.wonPrizeScore = 0;
    resetMatch();
    sCanvas.style.display = "block";
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function closeSaloon() {
    if (!active) return;
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    sCanvas.style.display = "none";
    clearRpgInputs();
    if (typeof gameStarted !== "undefined") gameStarted = true;

    if (typeof g !== "undefined" && (sm.shotsFired > 0 || sm.wonPrizeNow)) {
      if (sm.wonPrizeNow) {
        g.say("BILLY DEL SALOON", [
          `PORCA MISERIA! ${sm.wonPrizeScore} punti: hai polverizzato il poligono del Saloon!`,
          "Questa STELLA DI LATTA è ufficialmente tua, sceriffo! (Trofeo aggiunto nei Progressi!)"
        ]);
      } else if (sm.isNewRecord) {
        g.say("BILLY DEL SALOON", [
          `Mano ferma Nick! Nuovo record al Saloon: ${sm.score} punti!`
        ]);
      }
    }
  }

  // 7. Controlli Tastiera + Mouse/Touch Canvas + Bottoni GameBoy
  window.addEventListener("keydown", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    const code = e.code;

    if ([
      "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
      "KeyA", "KeyD", "KeyW", "KeyS", "KeyR", "KeyN",
      "Space", "KeyZ", "Enter",
      "KeyB", "KeyX", "Escape", "Backspace", "ShiftLeft", "ShiftRight"
    ].includes(code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }

    if (sm.phase === "results") {
      if (sm.resultsLockT > 0 || e.repeat) return;
      if (["Space", "KeyZ", "Enter", "KeyA"].includes(code)) {
        resetMatch();
      } else if (code === "KeyN") {
        openRenameFromResults();
      } else if (["Escape", "KeyX", "KeyB", "Backspace", "ShiftLeft", "ShiftRight"].includes(code)) {
        closeSaloon();
      }
      return;
    }

    if (code === "ArrowLeft" || code === "KeyA") { sm.move.left = true; sm.usingPad = true; }
    else if (code === "ArrowRight" || code === "KeyD") { sm.move.right = true; sm.usingPad = true; }
    else if (code === "ArrowUp" || code === "KeyW") { sm.move.up = true; sm.usingPad = true; }
    else if (code === "ArrowDown" || code === "KeyS") { sm.move.down = true; sm.usingPad = true; }
    else if (code === "KeyR") { startReload(); }
    else if (["Space", "KeyZ", "Enter"].includes(code) && !e.repeat) {
      fireShot(sm.aimX, sm.aimY, false);
    } else if (code === "Escape") {
      closeSaloon();
    }
  }, true);

  window.addEventListener("keyup", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") sm.move.left = false;
    else if (code === "ArrowRight" || code === "KeyD") sm.move.right = false;
    else if (code === "ArrowUp" || code === "KeyW") sm.move.up = false;
    else if (code === "ArrowDown" || code === "KeyS") sm.move.down = false;
  }, true);

  window.addEventListener("blur", () => {
    document.querySelectorAll("[data-action].active").forEach((el) => el.classList.remove("active"));
    sm.move.up = false;
    sm.move.down = false;
    sm.move.left = false;
    sm.move.right = false;
  });

  function toCanvasCoords(e) {
    const rect = sCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  sCanvas.addEventListener("pointermove", (e) => {
    if (!active || sm.phase !== "playing" || window.LEADERBOARD_TYPING) return;
    const pt = toCanvasCoords(e);
    sm.aimX = Math.max(12, Math.min(W - 12, pt.x));
    sm.aimY = Math.max(34, Math.min(H - 30, pt.y));
    sm.usingPad = false;
  });

  sCanvas.addEventListener("pointerdown", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    e.preventDefault();
    if (typeof initAudio === "function") initAudio();

    const pt = toCanvasCoords(e);

    // Bottone ESCI in alto a destra (solo in partita)
    if (sm.phase !== "results" && pt.x >= W - 62 && pt.y <= 28) {
      closeSaloon();
      return;
    }

    if (sm.phase === "results") {
      if (sm.resultsLockT > 0) return;
      // Tocca il pannello classifica a destra per cambiare nickname
      if (pt.x >= 248 && pt.y >= 56 && pt.y <= 232 && window.LEADERBOARD) {
        openRenameFromResults();
        return;
      }
      if (pt.x > W / 2) closeSaloon();
      else resetMatch();
      return;
    }

    // Tocca il tamburo in basso a destra per ricaricare manualmente
    if (pt.x >= W - 128 && pt.y >= H - 32) {
      startReload();
      return;
    }

    sm.aimX = Math.max(12, Math.min(W - 12, pt.x));
    sm.aimY = Math.max(34, Math.min(H - 30, pt.y));
    sm.usingPad = false;
    fireShot(sm.aimX, sm.aimY, true);
  });

  // Bottoni touch GameBoy (mobile)
  const bindTouchBtn = (selector, onDown, onUp) => {
    const el = document.querySelector(selector);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => {
      if (!active || window.LEADERBOARD_TYPING) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof initAudio === "function") initAudio();
      if (e.pointerType === "touch" && typeof el.setPointerCapture === "function") {
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      }
      el.classList.add("active");
      onDown();
    }, true);
    const release = (e) => {
      if (!active) return;
      if (e.type === "pointerleave" && e.pointerType === "touch") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      el.classList.remove("active");
      if (onUp) onUp();
    };
    el.addEventListener("pointerup", release, true);
    el.addEventListener("pointercancel", release, true);
    el.addEventListener("lostpointercapture", release, true);
    el.addEventListener("pointerleave", release, true);
  };

  bindTouchBtn('[data-action="a"]', () => {
    if (sm.phase === "results") {
      if (sm.resultsLockT <= 0) resetMatch();
    } else {
      fireShot(sm.aimX, sm.aimY, false);
    }
  });
  bindTouchBtn('[data-action="b"]', () => {
    if (sm.phase === "results" && sm.resultsLockT <= 0) {
      closeSaloon();
    }
  });

  bindTouchBtn('[data-action="left"]',  () => { sm.move.left = true; sm.usingPad = true; },  () => { sm.move.left = false; });
  bindTouchBtn('[data-action="right"]', () => { sm.move.right = true; sm.usingPad = true; }, () => { sm.move.right = false; });
  bindTouchBtn('[data-action="up"]',    () => { sm.move.up = true; sm.usingPad = true; },    () => { sm.move.up = false; });
  bindTouchBtn('[data-action="down"]',  () => { sm.move.down = true; sm.usingPad = true; },  () => { sm.move.down = false; });

  // 8. Update Logica & Animazioni
  function updateSaloon(dt) {
    if (window.LEADERBOARD_TYPING) return;
    if (sm.recoilT > 0) sm.recoilT = Math.max(0, sm.recoilT - dt);
    if (sm.flashT > 0) sm.flashT = Math.max(0, sm.flashT - dt);
    if (sm.shakeT > 0) sm.shakeT = Math.max(0, sm.shakeT - dt);
    if (sm.resultsLockT > 0) sm.resultsLockT = Math.max(0, sm.resultsLockT - dt);

    // Particelle, fori, lattine che volano e testi
    for (let i = sm.particles.length - 1; i >= 0; i--) {
      const p = sm.particles[i];
      p.life -= dt;
      p.vy += 280 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) sm.particles.splice(i, 1);
    }
    for (let i = sm.floatingTexts.length - 1; i >= 0; i--) {
      const ft = sm.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) sm.floatingTexts.splice(i, 1);
    }
    for (let i = sm.bulletMarks.length - 1; i >= 0; i--) {
      sm.bulletMarks[i].life -= dt;
      if (sm.bulletMarks[i].life <= 0) sm.bulletMarks.splice(i, 1);
    }
    for (let i = sm.flyingCans.length - 1; i >= 0; i--) {
      const fc = sm.flyingCans[i];
      fc.life -= dt;
      fc.vy += 580 * dt;
      fc.x += fc.vx * dt;
      fc.y += fc.vy * dt;
      fc.rot += fc.vrot * dt;
      if (fc.life <= 0 || fc.y > H + 30) sm.flyingCans.splice(i, 1);
    }

    if (sm.phase === "results") return;

    // Timer partita
    sm.timeLeft = Math.max(0, sm.timeLeft - dt);
    if (sm.timeLeft <= 0) {
      finishMatch();
      return;
    }

    // Movimento mirino via tastiera / D-Pad
    const aimSpeed = 235;
    if (sm.move.left) sm.aimX = Math.max(14, sm.aimX - aimSpeed * dt);
    if (sm.move.right) sm.aimX = Math.min(W - 14, sm.aimX + aimSpeed * dt);
    if (sm.move.up) sm.aimY = Math.max(36, sm.aimY - aimSpeed * dt);
    if (sm.move.down) sm.aimY = Math.min(H - 32, sm.aimY + aimSpeed * dt);

    // Ricarica tamburo
    if (sm.reloading) {
      sm.reloadTimer -= dt;
      if (sm.reloadTimer <= 0) {
        sm.reloading = false;
        sm.ammo = sm.maxAmmo;
      }
    }

    // Aggiornamento bersagli (salita -> attesa -> discesa)
    for (let i = sm.targets.length - 1; i >= 0; i--) {
      const t = sm.targets[i];
      t.wobble += dt * 7;
      if (t.state === "rising") {
        t.pop += dt * 5.2;
        if (t.pop >= 1) {
          t.pop = 1;
          t.state = "up";
        }
      } else if (t.state === "up") {
        t.stayTimer -= dt;
        if (t.stayTimer <= 0) t.state = "falling";
      } else {
        t.pop -= dt * 4.5;
        if (t.pop <= 0) sm.targets.splice(i, 1);
      }
    }

    // Spawn progressivo di nuove lattine
    const progress = Math.max(0, Math.min(1, 1 - sm.timeLeft / 35));
    const maxTargets = progress > 0.65 ? 5 : progress > 0.3 ? 4 : 3;
    const interval = Math.max(0.45, 0.92 - progress * 0.42);

    sm.spawnTimer -= dt;
    if (sm.spawnTimer <= 0) {
      if (sm.targets.length < maxTargets) {
        spawnTarget();
      }
      sm.spawnTimer = interval;
    }
  }

  // 9. Rendering 16-bit del Saloon di Vedelago
  function drawSaloonWall() {
    // Parete in tavole di legno calde
    sctx.fillStyle = "#5a3219";
    sctx.fillRect(0, 30, W, H - 30);

    for (let x = 0; x < W; x += 24) {
      sctx.fillStyle = (x / 24) % 2 === 0 ? "#693b1e" : "#5e3419";
      sctx.fillRect(x, 30, 23, H - 30);
      sctx.fillStyle = "#3f200d";
      sctx.fillRect(x + 23, 30, 1, H - 30);
    }

    // Lampade ad olio appese in alto (luce calda)
    [138, 342].forEach((lx) => {
      sctx.fillStyle = "rgba(255, 209, 102, 0.14)";
      sctx.beginPath();
      sctx.arc(lx, 56, 38, 0, Math.PI * 2);
      sctx.fill();
      sctx.fillStyle = "#2b2d42";
      sctx.fillRect(lx - 2, 30, 4, 14);
      sctx.fillRect(lx - 7, 44, 14, 4);
      sctx.fillStyle = "#ffd166";
      sctx.fillRect(lx - 4, 48, 8, 9);
      sctx.fillStyle = "#ffffff";
      sctx.fillRect(lx - 2, 50, 4, 4);
    });

    // Manifesto WANTED decorativo al centro della parete
    sctx.fillStyle = "#3f200d";
    sctx.fillRect(216, 40, 48, 52);
    sctx.fillStyle = "#f4e4c1";
    sctx.fillRect(218, 42, 44, 48);
    sctx.fillStyle = "#5c3a21";
    sctx.font = "bold 7px monospace";
    sctx.textAlign = "center";
    sctx.fillText("WANTED", 240, 51);
    sctx.fillStyle = "#3b281c";
    sctx.fillRect(230, 56, 20, 18);
    sctx.fillStyle = "#8d5b3a";
    sctx.fillRect(234, 59, 12, 12);
    sctx.fillStyle = "#5c3a21";
    sctx.fillRect(224, 79, 32, 2);
    sctx.fillRect(228, 83, 24, 2);

    // Fori di proiettile sul legno
    sm.bulletMarks.forEach((m) => {
      sctx.globalAlpha = Math.min(1, m.life);
      sctx.fillStyle = "#1b0d06";
      sctx.beginPath();
      sctx.arc(m.x, m.y, 2.5, 0, Math.PI * 2);
      sctx.fill();
      sctx.fillStyle = "#a47148";
      sctx.fillRect(m.x - 4, m.y - 1, 2, 2);
      sctx.fillRect(m.x + 2, m.y, 2, 1);
    });
    sctx.globalAlpha = 1;
  }

  function drawTargetSprite(x, topY, w, h, kind, clipBottomY) {
    sctx.save();
    if (clipBottomY !== null) {
      sctx.beginPath();
      sctx.rect(0, 0, W, clipBottomY);
      sctx.clip();
    }

    const rx = Math.round(x - w / 2);
    const ry = Math.round(topY);

    if (kind === "bad") {
      // Bottiglia rossa "NO!" dello Sceriffo
      sctx.fillStyle = "#1d1e2c";
      sctx.fillRect(rx + Math.floor(w * 0.25), ry, Math.ceil(w * 0.5), 8);
      sctx.fillRect(rx, ry + 7, w, h - 7);

      sctx.fillStyle = "#d90429";
      sctx.fillRect(rx + Math.floor(w * 0.3), ry + 1, Math.ceil(w * 0.4), 7);
      sctx.fillRect(rx + 1, ry + 8, w - 2, h - 9);

      // Etichetta bianca con X rossa (chiarissima: NON sparare!)
      sctx.fillStyle = "#fdfcf8";
      sctx.fillRect(rx + 3, ry + 12, w - 6, Math.max(8, h - 18));
      sctx.strokeStyle = "#d90429";
      sctx.lineWidth = 2;
      sctx.beginPath();
      sctx.moveTo(rx + 5, ry + 14);
      sctx.lineTo(rx + w - 5, ry + h - 8);
      sctx.moveTo(rx + w - 5, ry + 14);
      sctx.lineTo(rx + 5, ry + h - 8);
      sctx.stroke();
    } else if (kind === "gold") {
      // Lattina d'ORO scintillante (+250 PT +2s)
      sctx.fillStyle = "#1d1e2c";
      sctx.fillRect(rx, ry, w, h);
      sctx.fillStyle = "#f4a261";
      sctx.fillRect(rx + 1, ry + 2, w - 2, h - 4);
      sctx.fillStyle = "#ffd166";
      sctx.fillRect(rx + 2, ry + 3, w - 5, h - 6);
      sctx.fillStyle = "#ffffff";
      sctx.fillRect(rx + 3, ry + 4, 3, h - 8);
      // Bordi metallici sopra e sotto
      sctx.fillStyle = "#fff3b0";
      sctx.fillRect(rx + 1, ry + 1, w - 2, 3);
      sctx.fillRect(rx + 1, ry + h - 4, w - 2, 3);
      // Stella al centro
      sctx.fillStyle = "#e63946";
      sctx.fillRect(Math.round(x - 2), Math.round(ry + h / 2 - 2), 4, 4);
    } else {
      // Lattina di latta western classica (+100 PT)
      sctx.fillStyle = "#1d1e2c";
      sctx.fillRect(rx, ry, w, h);
      sctx.fillStyle = "#adb5bd";
      sctx.fillRect(rx + 1, ry + 1, w - 2, h - 2);
      sctx.fillStyle = "#e9ecef";
      sctx.fillRect(rx + 3, ry + 2, 4, h - 4);
      // Fascia colorata centrale
      sctx.fillStyle = "#e63946";
      sctx.fillRect(rx + 1, ry + Math.floor(h * 0.3), w - 2, Math.floor(h * 0.4));
      sctx.fillStyle = "#ffd166";
      sctx.fillRect(rx + 3, ry + Math.floor(h * 0.44), w - 6, 3);
      // Anello superiore
      sctx.fillStyle = "#6c757d";
      sctx.fillRect(rx + 2, ry + 2, w - 4, 2);
    }

    sctx.restore();
  }

  function drawTierTargets(tier) {
    sm.targets.forEach((t) => {
      if (t.tier !== tier) return;
      const visibleH = t.h * t.pop;
      const topY = t.baseY - visibleH;
      drawTargetSprite(t.x, topY, t.w, t.h, t.kind, t.baseY);
    });
  }

  function drawTierCover(tier) {
    if (tier === 0) {
      // Scaffale alto in legno
      sctx.fillStyle = "#2b1508";
      sctx.fillRect(36, 102, W - 72, 12);
      sctx.fillStyle = "#8d5524";
      sctx.fillRect(38, 103, W - 76, 6);
      sctx.fillStyle = "#bc8a5f";
      sctx.fillRect(38, 103, W - 76, 2);
      // Mensole di supporto
      [70, 240, 410].forEach((mx) => {
        sctx.fillStyle = "#3f200d";
        sctx.fillRect(mx - 5, 114, 10, 12);
      });
    } else if (tier === 1) {
      // Bancone del Saloon (fascia centrale)
      sctx.fillStyle = "#2b1508";
      sctx.fillRect(0, 168, W, 38);
      sctx.fillStyle = "#9c6644";
      sctx.fillRect(0, 169, W, 9);
      sctx.fillStyle = "#c68642";
      sctx.fillRect(0, 169, W, 3);
      sctx.fillStyle = "#6c3f1d";
      sctx.fillRect(0, 178, W, 28);
      // Pannelli scolpiti del bancone
      for (let bx = 18; bx < W - 20; bx += 76) {
        sctx.strokeStyle = "#3f200d";
        sctx.lineWidth = 2;
        sctx.strokeRect(bx, 183, 56, 18);
      }
    } else if (tier === 2) {
      // Pavimento basso + 4 Barili western in primo piano
      sctx.fillStyle = "#331b0e";
      sctx.fillRect(0, 234, W, H - 234);

      [98, 198, 298, 398].forEach((bx) => {
        const bw = 58;
        const left = bx - bw / 2;
        sctx.fillStyle = "#1d1008";
        sctx.fillRect(left - 1, 233, bw + 2, 46);
        sctx.fillStyle = "#7f4f24";
        sctx.fillRect(left, 234, bw, 44);
        // Doghe verticali
        sctx.fillStyle = "#582f0e";
        for (let dx = 10; dx < bw; dx += 12) {
          sctx.fillRect(left + dx, 234, 2, 44);
        }
        // Cerchi in ferro del barile
        sctx.fillStyle = "#343a40";
        sctx.fillRect(left - 1, 241, bw + 2, 5);
        sctx.fillRect(left - 1, 263, bw + 2, 5);
        sctx.fillStyle = "#adb5bd";
        sctx.fillRect(left + 4, 242, 10, 2);
        sctx.fillRect(left + 4, 264, 10, 2);
      });
    }
  }

  function drawFlyingCans() {
    sm.flyingCans.forEach((fc) => {
      sctx.save();
      sctx.translate(Math.round(fc.x), Math.round(fc.y));
      sctx.rotate(fc.rot);
      drawTargetSprite(0, -fc.h / 2, fc.w, fc.h, fc.kind, null);
      sctx.restore();
    });
  }

  function drawCrosshair() {
    if (sm.phase !== "playing") return;
    const x = Math.round(sm.aimX);
    const y = Math.round(sm.aimY - sm.recoilT * 45);

    if (sm.flashT > 0) {
      sctx.fillStyle = "rgba(255, 234, 0, 0.72)";
      sctx.beginPath();
      sctx.arc(x, y, 14, 0, Math.PI * 2);
      sctx.fill();
    }

    const r = sm.reloading ? 14 : 10 + sm.recoilT * 30;
    sctx.strokeStyle = sm.reloading ? "#ffd166" : "#ffffff";
    sctx.lineWidth = 2;
    sctx.beginPath();
    sctx.arc(x, y, r, 0, Math.PI * 2);
    sctx.stroke();

    sctx.strokeStyle = "#1d1e2c";
    sctx.lineWidth = 1;
    sctx.beginPath();
    sctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
    sctx.stroke();

    // Tacche mirino
    sctx.fillStyle = sm.reloading ? "#ffd166" : "#ef476f";
    sctx.fillRect(x - 1, y - r - 4, 2, 6);
    sctx.fillRect(x - 1, y + r - 2, 2, 6);
    sctx.fillRect(x - r - 4, y - 1, 6, 2);
    sctx.fillRect(x + r - 2, y - 1, 6, 2);
    sctx.fillRect(x - 1, y - 1, 2, 2);
  }

  function drawHud() {
    // Barra superiore
    sctx.fillStyle = "rgba(20, 12, 8, 0.9)";
    sctx.fillRect(0, 0, W, 30);
    sctx.fillStyle = "#ffd166";
    sctx.fillRect(0, 29, W, 2);

    sctx.font = "bold 12px monospace";
    sctx.textAlign = "left";
    sctx.fillStyle = "#ffd166";
    sctx.fillText(`PUNTI: ${sm.score}`, 10, 19);

    sctx.textAlign = "center";
    sctx.fillStyle = sm.timeLeft <= 7 ? "#ef476f" : "#ffffff";
    sctx.fillText(`⏱ ${sm.timeLeft.toFixed(1)}s`, W / 2 - 22, 19);

    const mult = getMultiplier();
    sctx.font = "bold 11px monospace";
    sctx.fillStyle = mult >= 3 ? "#ff9f1c" : mult === 2 ? "#06d6a0" : "#cbd5e1";
    sctx.fillText(mult > 1 ? `COMBO ${sm.combo} (x${mult})` : `COMBO: ${sm.combo}`, W - 122, 19);

    // Bottone ESCI
    sctx.fillStyle = "#ef476f";
    sctx.fillRect(W - 58, 5, 50, 20);
    sctx.strokeStyle = "#ffffff";
    sctx.lineWidth = 1;
    sctx.strokeRect(W - 58, 5, 50, 20);
    sctx.fillStyle = "#ffffff";
    sctx.font = "bold 10px monospace";
    sctx.textAlign = "center";
    sctx.fillText("ESCI", W - 33, 18);

    // Barra inferiore (Suggerimenti + Tamburo 6 proiettili)
    sctx.fillStyle = "rgba(20, 12, 8, 0.86)";
    sctx.fillRect(0, H - 26, W, 26);

    sctx.textAlign = "left";
    sctx.font = "bold 9px monospace";
    sctx.fillStyle = "#e2e8f0";
    sctx.fillText("TOCCA / CLICCA O [A] SPARA • ORO = +2s • EVITA ROSSO", 10, H - 10);

    // Indicatore colpi / Ricarica in basso a destra
    if (sm.reloading) {
      const pct = 1 - sm.reloadTimer / sm.reloadDuration;
      sctx.fillStyle = "#334155";
      sctx.fillRect(W - 118, H - 19, 108, 12);
      sctx.fillStyle = "#ffd166";
      sctx.fillRect(W - 118, H - 19, Math.round(108 * pct), 12);
      sctx.fillStyle = "#11111e";
      sctx.font = "bold 9px monospace";
      sctx.textAlign = "center";
      sctx.fillText("RICARICA...", W - 64, H - 10);
    } else {
      for (let i = 0; i < sm.maxAmmo; i++) {
        const bx = W - 114 + i * 16;
        const by = H - 20;
        const full = i < sm.ammo;
        sctx.fillStyle = full ? "#ffd166" : "#475569";
        sctx.fillRect(bx, by + 4, 9, 11);
        sctx.fillStyle = full ? "#e76f51" : "#334155";
        sctx.fillRect(bx + 2, by, 5, 5);
      }
      sctx.fillStyle = "#cbd5e1";
      sctx.font = "bold 8px monospace";
      sctx.textAlign = "right";
      sctx.fillText("[R]", W - 6, H - 10);
    }
  }

  function drawResultsOverlay() {
    sctx.fillStyle = "rgba(15, 10, 8, 0.86)";
    sctx.fillRect(0, 0, W, H);

    const bx = 14, by = 22, bw = W - 28, bh = H - 44;
    sctx.fillStyle = "#2b1810";
    sctx.fillRect(bx, by, bw, bh);
    sctx.strokeStyle = "#ffd166";
    sctx.lineWidth = 3;
    sctx.strokeRect(bx, by, bw, bh);

    sctx.textAlign = "center";
    sctx.font = "bold 16px monospace";
    sctx.fillStyle = "#ffd166";
    sctx.fillText("FINE SFIDA • SALOON", W / 2, by + 24);

    // Colonna sinistra: statistiche partita
    const leftW = 212;
    if (sm.isNewRecord) {
      sctx.font = "bold 10.5px monospace";
      sctx.fillStyle = "#06d6a0";
      sctx.fillText("★ NUOVO RECORD AL SALOON! ★", bx + 12 + leftW / 2, by + 42);
    }

    const acc = sm.shotsFired > 0 ? Math.round((sm.hits / sm.shotsFired) * 100) : 0;
    const rows = [
      ["PUNTEGGIO", `${sm.score} PT`],
      ["PRECISIONE", `${sm.hits}/${sm.shotsFired} (${acc}%)`],
      ["LATTINE ORO", `${sm.goldHits}`],
      ["COMBO MAX", `${sm.bestCombo}`],
      ["TUO RECORD", `${Math.max(sm.prevBest, sm.score)} PT`]
    ];

    sctx.font = "bold 11px monospace";
    rows.forEach(([k, v], idx) => {
      const ry = by + 64 + idx * 21;
      sctx.textAlign = "left";
      sctx.fillStyle = "#e9d8c4";
      sctx.fillText(k, bx + 14, ry);
      sctx.textAlign = "right";
      sctx.fillStyle = idx === 0 ? "#ffd166" : "#ffffff";
      sctx.fillText(v, bx + 14 + leftW, ry);
    });

    if (sm.wonPrizeNow) {
      sctx.textAlign = "center";
      sctx.font = "bold 10px monospace";
      sctx.fillStyle = "#ff9f1c";
      sctx.fillText("⭐ SBLOCCATA: STELLA DI LATTA!", bx + 12 + leftW / 2, by + bh - 38);
    }

    // Colonna destra: Classifica Amici live
    if (window.LEADERBOARD) {
      LEADERBOARD.drawSideBoard(sctx, "saloon", bx + 236, by + 36, 204, bh - 72);
    }

    // Pulsanti in fondo
    sctx.fillStyle = "#06d6a0";
    sctx.fillRect(bx + 16, by + bh - 28, 196, 20);
    sctx.fillStyle = "#ef476f";
    sctx.fillRect(bx + bw - 212, by + bh - 28, 196, 20);

    sctx.textAlign = "center";
    sctx.font = "bold 10px monospace";
    sctx.fillStyle = "#11111e";
    sctx.fillText("A / SPAZIO: RIGIOCA", bx + 114, by + bh - 15);
    sctx.fillStyle = "#ffffff";
    sctx.fillText("B / ESC: ESCI", bx + bw - 114, by + bh - 15);
  }

  function renderSaloon() {
    sctx.save();
    if (sm.shakeT > 0) {
      sctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5);
    }

    drawSaloonWall();

    // Disegna ogni fascia in ordine di profondità (bersagli dietro la propria copertura)
    for (let tier = 0; tier <= 2; tier++) {
      drawTierTargets(tier);
      drawTierCover(tier);
    }

    drawFlyingCans();

    // Particelle & testi volanti
    sm.particles.forEach((p) => {
      sctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      sctx.fillStyle = p.color;
      sctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    sctx.globalAlpha = 1;

    sm.floatingTexts.forEach((ft) => {
      sctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      sctx.font = "bold 13px monospace";
      sctx.textAlign = "center";
      sctx.fillStyle = "#11111e";
      sctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      sctx.fillStyle = ft.color;
      sctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    });
    sctx.globalAlpha = 1;

    drawHud();
    drawCrosshair();
    if (sCanvas.dataset.phase !== sm.phase) sCanvas.dataset.phase = sm.phase;
    if (sm.phase === "results") drawResultsOverlay();

    sctx.restore();
  }

  function loop(ts) {
    if (!active) return;
    const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
    lastTs = ts;
    updateSaloon(dt);
    renderSaloon();
    rafId = requestAnimationFrame(loop);
  }

  window.SALOON_MINIGAME = {
    open: openSaloon,
    close: closeSaloon,
    isActive: () => active
  };
})();
