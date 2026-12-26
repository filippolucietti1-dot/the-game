// ==========================================
// THE GAME - Minigioco Basket al Campetto "Noi"
// ==========================================
(function () {
  if (typeof MAPS === "undefined" || !MAPS.valla) return;

  // 2. Inserisce automaticamente l'NPC al bordo del campetto "Noi" (tile 'b')
  function installCourtNpc() {
    const map = MAPS.valla;
    if (!map || !map.layout) return;
    if (!Array.isArray(map.entities)) map.entities = [];
    if (map.entities.some((e) => e.id === "hooper_noi_npc")) return;

    let minC = Infinity, maxC = -1, minR = Infinity, maxR = -1;
    for (let r = 0; r < map.layout.length; r++) {
      for (let c = 0; c < map.layout[r].length; c++) {
        if (map.layout[r][c] === "b") {
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
        }
      }
    }

    const midC = maxC >= 0 ? Math.floor((minC + maxC) / 2) : 23;
    const candidates = maxC >= 0
      ? [
          { x: midC, y: minR - 1 },
          { x: midC + 1, y: minR - 1 },
          { x: midC, y: minR },
          { x: minC, y: minR },
          { x: maxC, y: minR },
          { x: midC, y: maxR + 1 }
        ]
      : [{ x: 23, y: 23 }];

    const isFree = (tx, ty) => {
      if (ty < 0 || ty >= map.layout.length || tx < 0 || tx >= map.layout[0].length) return false;
      const ch = map.layout[ty][tx];
      if (typeof SOLID_CHARS !== "undefined" && SOLID_CHARS.has(ch)) return false;
      if (map.entities.some((e) => e.x === tx && e.y === ty)) return false;
      if ((map.portals || []).some((p) => p.x === tx && p.y === ty)) return false;
      return true;
    };

    const spot = candidates.find((p) => isFree(p.x, p.y)) || { x: 23, y: 24 };

    if (typeof PORTRAITS_DB !== "undefined") {
      PORTRAITS_DB["mattia del noi"] = {
        kind: "human",
        shirtColor: "#ff6b00",
        hairColor: "#2b211b",
        hairStyle: "spiky"
      };
    }

    map.entities.push({
      id: "hooper_noi_npc",
      type: "npc",
      x: spot.x,
      y: spot.y,
      dir: "down",
      shirtColor: "#ff6b00",
      hairColor: "#2b211b",
      hairStyle: "spiky",
      interact(gameApi) {
        const best45 = gameApi.getFlag("basket_best_45") || 0;
        const best10 = gameApi.getFlag("basket_best_10") || 0;
        const hasPrize = Boolean(gameApi.getFlag("basket_reward_claimed"));
        const introLine = hasPrize
          ? `Ehi campione! Record al Noi — 45s: ${best45} PT | 10 tiri: ${best10} PT. Vuoi scaldarti ancora la mano?`
          : `Ehi Nick! Il campetto del Noi è libero. Batti il mio record (20 PT in 45s o 18 PT in 10 tiri) e ti cedo la mia Fascia! (Tuoi record: ${best45} / ${best10})`;

        gameApi.ask("MATTIA DEL NOI", introLine, [
          {
            text: `Gara 45s (Rec: ${best45})`,
            action: () => openBasket("timed")
          },
          {
            text: `Sfida 10 tiri (Rec: ${best10})`,
            action: () => openBasket("rack10")
          },
          {
            text: "🏆 Classifica Amici",
            action: () => window.LEADERBOARD && LEADERBOARD.openOverlay("basket_45")
          },
          {
            text: "Come si gioca?",
            action: () => {
              gameApi.say("MATTIA DEL NOI", [
                "TIENI PREMUTO [A / SPAZIO] (o tocca lo schermo) per saltare e caricare il tiro, poi RILASCIA nella zona verde!",
                "Nella Gara 45s usa SINISTRA/DESTRA per scegliere la distanza: Area (2 PT), Tripla (3 PT) o Logo Shot (4 PT).",
                "Centro perfetto = SOLO RETE (+1 bonus)! 3 canestri di fila = ON FIRE! E la palla dorata vale DOPPIO!"
              ]);
            }
          },
          {
            text: "Magari dopo",
            action: () => gameApi.say("MATTIA DEL NOI", ["Quando vuoi fare due tiri sono qua!"])
          }
        ]);
      }
    });
  }

  installCourtNpc();

  // 3. Canvas dedicato al minigioco sopra #gameCanvas
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  const bCanvas = document.createElement("canvas");
  bCanvas.id = "basketCanvas";
  bCanvas.width = 480;
  bCanvas.height = 288;
  Object.assign(bCanvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    display: "none",
    zIndex: "18",
    imageRendering: "pixelated",
    touchAction: "none"
  });
  bezel.appendChild(bCanvas);

  const bctx = bCanvas.getContext("2d");
  const W = 480;
  const H = 288;

  // Costanti fisiche del campo (canestro a destra)
  const COURT_Y = 232;
  const RIM_X = 404;
  const RIM_Y = 114;
  const RIM_LEFT = 391;
  const RIM_RIGHT = 417;
  const BOARD_X = 420;
  const GRAVITY = 560;

  // 5 posizioni per la modalità 10 tiri (2 tiri per spot)
  const RACK_SPOTS = [
    { x: 312, label: "MEDIA DISTANZA", pts: 2 },
    { x: 276, label: "GOMITO", pts: 2 },
    { x: 214, label: "ARCO DA 3", pts: 3 },
    { x: 158, label: "TRIPLA LUNGA", pts: 3 },
    { x: 102, label: "LOGO SHOT!", pts: 4 }
  ];

  // Stato completo del minigioco
  let active = false;
  let rafId = null;
  let lastTs = 0;

  const bm = {
    mode: "timed",        // "timed" | "rack10"
    phase: "ready",       // "ready" | "charging" | "flying" | "results"
    timeLeft: 45,
    buzzerFired: false,
    score: 0,
    shotsTaken: 0,
    shotsMade: 0,
    swishes: 0,
    streak: 0,
    bestStreak: 0,
    onFire: false,
    isMoneyBall: false,
    isBuzzerShot: false,

    // Posizione di Nick
    nickX: 218,
    targetNickX: 218,
    moveLeft: false,
    moveRight: false,
    dribbleT: 0,
    jumpH: 0,
    followThroughT: 0,

    // Barra di tiro
    meter: 0,
    meterDir: 1,
    meterSpeed: 1.35,
    sweetCenter: 0.78,
    greenHalf: 0.065,
    yellowHalf: 0.145,

    // Fisica palla
    ball: {
      x: 226,
      y: 200,
      vx: 0,
      vy: 0,
      rot: 0,
      vrot: 0,
      outcome: "swish",   // "swish" | "bank" | "rim_in" | "miss_short" | "miss_long" | "airball"
      phase: "flight",    // "flight" | "rim_bounce" | "through_net" | "rebound"
      scored: false,
      timer: 0,
      ptsPending: 0,
      trail: []
    },

    // Effetti visivi
    netSwish: 0,
    shakeT: 0,
    bannerText: "",
    bannerColor: "#ffd166",
    bannerT: 0,
    crowdJumpT: 0,
    crowdBubble: "",
    crowdBubbleT: 0,
    crowdBubbleIdx: 0,
    particles: [],
    floatingTexts: [],

    // Risultati fine partita
    prevBest: 0,
    isNewRecord: false,
    wonPrizeNow: false,
    resultsLockT: 0
  };

  function openRenameFromResults() {
    if (!window.LEADERBOARD) return;
    const lbId = bm.mode === "timed" ? "basket_45" : "basket_10";
    LEADERBOARD.askNickname((saved) => {
      if (saved && bm.score > 0) {
        LEADERBOARD.submit(lbId, bm.score);
      }
    });
  }

  // 4. Effetti audio sintetizzati Web Audio
  function playSwishSfx() {
    if (window.AUDIO_MUTED || typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") return;
    try {
      const len = Math.floor(audioCtx.sampleRate * 0.14);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2400, audioCtx.currentTime);
      filter.Q.setValueAtTime(1.6, audioCtx.currentTime);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.11, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.14);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
    } catch (e) {}
    if (typeof playBeep === "function") {
      playBeep(660, 0.06, "triangle", 0.05);
      setTimeout(() => playBeep(990, 0.09, "triangle", 0.05), 55);
    }
  }

  function playRimClankSfx() {
    if (typeof playBeep !== "function") return;
    playBeep(195, 0.08, "square", 0.055);
    playBeep(318, 0.06, "triangle", 0.045);
  }

  function playBounceSfx() {
    if (typeof playBeep !== "function") return;
    playBeep(118, 0.05, "triangle", 0.05);
  }

  function playBuzzerSfx() {
    if (typeof playBeep !== "function") return;
    playBeep(146, 0.62, "sawtooth", 0.06);
    playBeep(151, 0.62, "sawtooth", 0.04);
  }

  // 5. Logica punteggio, zone e particelle
  function getZoneInfo(x) {
    if (x >= 274) {
      return { pts: 2, label: "AREA • 2 PT", speed: 1.32, sweet: 0.72, green: 0.052, yellow: 0.112 };
    }
    if (x >= 156) {
      return { pts: 3, label: "LINEA DA 3 • 3 PT", speed: 1.66, sweet: 0.80, green: 0.036, yellow: 0.078 };
    }
    return { pts: 4, label: "LOGO SHOT • 4 PT", speed: 2.18, sweet: 0.88, green: 0.020, yellow: 0.044 };
  }

  function spawnParticles(x, y, colors, count = 14, speed = 110) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.4 + Math.random() * 0.8);
      bm.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        color: colors[i % colors.length],
        size: 2 + Math.floor(Math.random() * 3),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function addFloatingText(x, y, text, color = "#ffd166") {
    bm.floatingTexts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  function triggerCrowd(scored, kind) {
    const cheers = kind === "swish"
      ? ["SOLO RETE!", "CHEF!", "MANO CALDA!", "DA CASA!"]
      : kind === "bank"
      ? ["TABELLONE!", "CALCOLATA!", "CHE CULO!"]
      : ["DENTRO!", "BUONA!", "VAI NICK!"];
    const heckles = kind === "airball"
      ? ["AIRBALL!!", "DOVE TIRI?!", "CHIAMATE IL 118!"]
      : ["MATTONE!", "FERRO!", "PIÙ MORBIDO!", "SFIORATA!"];

    const list = scored ? cheers : heckles;
    bm.crowdBubble = list[Math.floor(Math.random() * list.length)];
    bm.crowdBubbleT = 1.35;
    const crowdCount = Math.max(1, (state.party || []).length);
    bm.crowdBubbleIdx = Math.floor(Math.random() * crowdCount);
    if (scored) bm.crowdJumpT = 0.65;
  }

  function prepareNextShot() {
    if (bm.mode === "rack10") {
      if (bm.shotsTaken >= 10) {
        finishMatch();
        return;
      }
      const spotIdx = Math.floor(bm.shotsTaken / 2);
      bm.targetNickX = RACK_SPOTS[spotIdx].x;
      bm.isMoneyBall = bm.shotsTaken % 2 === 1;
    } else {
      if (bm.timeLeft <= 0) {
        finishMatch();
        return;
      }
      bm.isMoneyBall = (bm.shotsTaken + 1) % 4 === 0;
    }

    bm.phase = "ready";
    bm.meter = 0;
    bm.meterDir = 1;
    bm.jumpH = 0;
    bm.ball.trail = [];
    bm.isBuzzerShot = false;
  }

  function resetMatch(mode) {
    bm.mode = mode;
    bm.phase = "ready";
    bm.timeLeft = 45;
    bm.buzzerFired = false;
    bm.score = 0;
    bm.shotsTaken = 0;
    bm.shotsMade = 0;
    bm.swishes = 0;
    bm.streak = 0;
    bm.bestStreak = 0;
    bm.onFire = false;
    bm.isMoneyBall = false;
    bm.isBuzzerShot = false;

    bm.nickX = mode === "rack10" ? RACK_SPOTS[0].x : 216;
    bm.targetNickX = bm.nickX;
    bm.moveLeft = false;
    bm.moveRight = false;
    bm.dribbleT = 0;
    bm.jumpH = 0;
    bm.followThroughT = 0;

    bm.meter = 0;
    bm.meterDir = 1;
    bm.netSwish = 0;
    bm.shakeT = 0;
    bm.bannerT = 0;
    bm.crowdJumpT = 0;
    bm.crowdBubbleT = 0;
    bm.particles = [];
    bm.floatingTexts = [];
    bm.resultsLockT = 0;

    const flagKey = mode === "timed" ? "basket_best_45" : "basket_best_10";
    bm.prevBest = (typeof g !== "undefined" && g.getFlag(flagKey)) || 0;
    bm.isNewRecord = false;

    if (typeof playBeep === "function") {
      playBeep(523, 0.06);
      setTimeout(() => playBeep(784, 0.1), 70);
    }
  }

  function startCharging() {
    if (!active || bm.phase !== "ready") return;
    if (bm.mode === "timed" && bm.timeLeft <= 0) return;

    // Se Nick sta scivolando verso lo spot successivo nei 10 tiri, allinealo
    if (bm.mode === "rack10") bm.nickX = bm.targetNickX;

    const zone = getZoneInfo(bm.nickX);
    bm.meter = 0.02;
    bm.meterDir = 1;
    bm.meterSpeed = zone.speed;
    bm.sweetCenter = zone.sweet;

    const fireGreen = bm.onFire ? (zone.pts === 4 ? 0.004 : 0.009) : 0;
    const fireYellow = bm.onFire ? (zone.pts === 4 ? 0.006 : 0.012) : 0;
    bm.greenHalf = zone.green + fireGreen;
    bm.yellowHalf = zone.yellow + fireYellow;

    bm.phase = "charging";
    if (typeof playBeep === "function") playBeep(360, 0.04, "triangle", 0.04);
  }

  function releaseShot() {
    if (!active || bm.phase !== "charging") return;

    const zone = getZoneInfo(bm.nickX);
    const err = bm.meter - bm.sweetCenter;
    const absErr = Math.abs(err);

    let outcome = "miss_short";
    if (absErr <= bm.greenHalf) {
      outcome = "swish";
    } else if (absErr <= bm.yellowHalf) {
      outcome = err > 0 ? "bank" : "rim_in";
    } else if (err < -0.25) {
      outcome = "airball";
    } else {
      outcome = err < 0 ? "miss_short" : "miss_long";
    }

    const basePts = bm.mode === "rack10"
      ? RACK_SPOTS[Math.min(4, Math.floor(bm.shotsTaken / 2))].pts
      : zone.pts;

    let pts = basePts * (bm.isMoneyBall ? 2 : 1);
    if (outcome === "swish") pts += 1;
    if (bm.onFire) pts += 1;

    // Calcolo parabola fisica dal punto di rilascio
    const rx = bm.nickX + 8;
    const ry = COURT_Y - 34 - bm.jumpH;
    const dist = Math.max(60, RIM_X - rx);
    const flightT = 0.54 + dist / 520;

    let tx = RIM_X;
    let ty = RIM_Y;
    let useT = flightT;

    if (outcome === "swish") {
      tx = RIM_X;
      ty = RIM_Y - 2;
    } else if (outcome === "bank") {
      tx = BOARD_X - 7;
      ty = RIM_Y - 20;
      useT = flightT * 0.88;
    } else if (outcome === "rim_in") {
      tx = RIM_LEFT + 3;
      ty = RIM_Y - 4;
      useT = flightT * 0.94;
    } else if (outcome === "miss_short") {
      tx = RIM_LEFT - 1;
      ty = RIM_Y - 2;
      useT = flightT * 0.92;
    } else if (outcome === "miss_long") {
      tx = BOARD_X - 6;
      ty = RIM_Y - 12;
      useT = flightT * 0.86;
    } else if (outcome === "airball") {
      tx = RIM_LEFT - 34;
      ty = RIM_Y + 32;
      useT = flightT * 0.85;
    }

    const b = bm.ball;
    b.x = rx;
    b.y = ry;
    b.vx = (tx - rx) / useT;
    b.vy = (ty - ry - 0.5 * GRAVITY * useT * useT) / useT;
    b.rot = 0;
    b.vrot = -9.5;
    b.outcome = outcome;
    b.phase = "flight";
    b.scored = false;
    b.timer = 0;
    b.targetT = useT;
    b.ptsPending = pts;
    b.trail = [];

    bm.shotsTaken++;
    bm.followThroughT = 0.48;
    bm.isBuzzerShot = bm.mode === "timed" && bm.timeLeft <= 0.35;
    bm.phase = "flying";

    if (typeof playBeep === "function") playBeep(480, 0.05, "triangle", 0.045);
  }

  function registerBasketScored() {
    const b = bm.ball;
    if (b.scored) return;
    b.scored = true;
    bm.shotsMade++;
    bm.streak++;
    if (bm.streak > bm.bestStreak) bm.bestStreak = bm.streak;
    if (b.outcome === "swish") bm.swishes++;

    const wasOnFire = bm.onFire;
    if (bm.streak >= 3) bm.onFire = true;

    bm.score += b.ptsPending;
    bm.netSwish = 1.0;
    playSwishSfx();

    const pColors = bm.isMoneyBall
      ? ["#ffd166", "#ffffff", "#ff9f1c"]
      : bm.onFire
      ? ["#ff5400", "#ffbd00", "#ef476f"]
      : ["#06d6a0", "#ffd166", "#ffffff"];
    spawnParticles(RIM_X, RIM_Y + 8, pColors, b.outcome === "swish" ? 18 : 12, 120);

    let msg = `+${b.ptsPending}`;
    let col = "#06d6a0";
    if (bm.isBuzzerShot && bm.timeLeft <= 0) {
      msg = `BUZZER BEATER! +${b.ptsPending}`;
      col = "#ffd166";
      bm.shakeT = 0.28;
    } else if (!wasOnFire && bm.onFire) {
      msg = `🔥 ON FIRE! +${b.ptsPending}`;
      col = "#ff6d00";
      bm.shakeT = 0.22;
    } else if (b.outcome === "swish") {
      msg = `SOLO RETE! +${b.ptsPending}`;
      col = "#ffd166";
    } else if (b.outcome === "bank") {
      msg = `TABELLONE! +${b.ptsPending}`;
      col = "#4cc9f0";
    } else {
      msg = `FERRO-CANESTRO! +${b.ptsPending}`;
      col = "#06d6a0";
    }

    bm.bannerText = msg;
    bm.bannerColor = col;
    bm.bannerT = 1.1;
    addFloatingText(RIM_X, RIM_Y - 14, `+${b.ptsPending}`, col);
    triggerCrowd(true, b.outcome);
  }

  function registerShotMissed() {
    bm.streak = 0;
    bm.onFire = false;
    bm.bannerText = bm.ball.outcome === "airball" ? "AIRBALL!" : "FERRO!";
    bm.bannerColor = "#ef476f";
    bm.bannerT = 0.9;
    triggerCrowd(false, bm.ball.outcome);
  }

  function finishMatch() {
    bm.phase = "results";
    bm.resultsLockT = 0.45;

    const flagKey = bm.mode === "timed" ? "basket_best_45" : "basket_best_10";
    const targetRecord = bm.mode === "timed" ? 20 : 18;

    if (typeof g !== "undefined") {
      const played = (g.getFlag("basket_games_played") || 0) + 1;
      g.setFlag("basket_games_played", played);
      if (bm.score > bm.prevBest) {
        g.setFlag(flagKey, bm.score);
        bm.isNewRecord = true;
      }
      if (bm.score >= targetRecord && !g.getFlag("basket_reward_claimed")) {
        g.setFlag("basket_reward_claimed", true);
        bm.wonPrizeNow = true;
        bm.wonPrizeScore = bm.score;
      }
    }

    if (window.LEADERBOARD) {
      LEADERBOARD.submit(bm.mode === "timed" ? "basket_45" : "basket_10", bm.score);
    }

    if (typeof playBeep === "function") {
      if (bm.isNewRecord || bm.wonPrizeNow) {
        playBeep(523, 0.08);
        setTimeout(() => playBeep(659, 0.08), 85);
        setTimeout(() => playBeep(784, 0.1), 170);
        setTimeout(() => playBeep(1046, 0.2), 265);
      } else {
        playBeep(440, 0.1, "triangle");
        setTimeout(() => playBeep(330, 0.16, "triangle"), 110);
      }
    }
  }

  // 6. Apertura / Chiusura sicura (mette in pausa game.js senza toccarlo)
  function clearRpgInputs() {
    document.querySelectorAll("[data-action].active").forEach((el) => el.classList.remove("active"));
    if (typeof inputDown !== "undefined") {
      for (const k in inputDown) inputDown[k] = false;
    }
    if (typeof clearJustPressed === "function") clearJustPressed();
  }

  function openBasket(mode = "timed") {
    if (active) return;
    if (typeof initAudio === "function") initAudio();
    if (typeof dialogue !== "undefined") dialogue.active = false;
    if (typeof gameStarted !== "undefined") gameStarted = false;
    clearRpgInputs();

    active = true;
    bm.wonPrizeNow = false;
    bm.wonPrizeScore = 0;
    resetMatch(mode);
    bCanvas.style.display = "block";
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function closeBasket() {
    if (!active) return;
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    bCanvas.style.display = "none";
    clearRpgInputs();
    if (typeof gameStarted !== "undefined") gameStarted = true;

    if (typeof g !== "undefined" && (bm.shotsTaken > 0 || bm.wonPrizeNow)) {
      if (bm.wonPrizeNow) {
        g.say("MATTIA DEL NOI", [
          `ASSURDO! Hai fatto ${bm.wonPrizeScore} punti e hai spaccato il mio record del campetto!`,
          "Tieni la FASCIA DEL NOI, te la sei meritata tutta! (Trofeo aggiunto nei Progressi!)"
        ]);
      } else if (bm.isNewRecord) {
        g.say("MATTIA DEL NOI", [
          `Gran mano Nick! Nuovo record personale: ${bm.score} punti! Torna quando vuoi alzare ancora l'asticella.`
        ]);
      }
    }
  }

  // 7. Controlli Tastiera + Touch Canvas + Bottoni GameBoy
  window.addEventListener("keydown", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    const code = e.code;

    if ([
      "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
      "KeyA", "KeyD", "KeyW", "KeyS", "KeyN",
      "Space", "KeyZ", "Enter",
      "KeyB", "KeyX", "Escape", "Backspace", "ShiftLeft", "ShiftRight"
    ].includes(code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }

    if (bm.phase === "results") {
      if (bm.resultsLockT > 0 || e.repeat) return;
      if (["Space", "KeyZ", "Enter", "KeyA"].includes(code)) {
        resetMatch(bm.mode);
      } else if (code === "KeyN") {
        openRenameFromResults();
      } else if (["Escape", "KeyX", "KeyB", "Backspace", "ShiftLeft", "ShiftRight"].includes(code)) {
        closeBasket();
      }
      return;
    }

    if (code === "ArrowLeft" || code === "KeyA") bm.moveLeft = true;
    else if (code === "ArrowRight" || code === "KeyD") bm.moveRight = true;
    else if (["Space", "KeyZ", "Enter"].includes(code) && !e.repeat) {
      startCharging();
    } else if (code === "Escape") {
      closeBasket();
    }
  }, true);

  window.addEventListener("keyup", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") bm.moveLeft = false;
    else if (code === "ArrowRight" || code === "KeyD") bm.moveRight = false;
    else if (["Space", "KeyZ", "Enter"].includes(code)) {
      releaseShot();
    }
  }, true);

  window.addEventListener("blur", () => {
    document.querySelectorAll("[data-action].active").forEach((el) => el.classList.remove("active"));
    bm.moveLeft = false;
    bm.moveRight = false;
    shotPointerId = null;
  });

  // Touch / Mouse diretto sul canvas
  let shotPointerId = null;

  bCanvas.addEventListener("pointerdown", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    e.preventDefault();
    if (typeof initAudio === "function") initAudio();

    const rect = bCanvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * W;
    const cy = ((e.clientY - rect.top) / rect.height) * H;

    // Bottone ESCI in alto a destra (solo in partita)
    if (bm.phase !== "results" && cx >= W - 62 && cy <= 28) {
      shotPointerId = null;
      closeBasket();
      return;
    }

    if (bm.phase === "results") {
      if (bm.resultsLockT > 0) return;
      // Tocca il pannello classifica a destra per cambiare nickname
      if (cx >= 248 && cy >= 56 && cy <= 232 && window.LEADERBOARD) {
        openRenameFromResults();
        return;
      }
      if (cx > W / 2) closeBasket();
      else resetMatch(bm.mode);
      return;
    }

    if (bm.phase === "ready") {
      startCharging();
      if (bm.phase === "charging") {
        shotPointerId = e.pointerId;
      }
    }
  });

  const endPointerShot = (e) => {
    if (shotPointerId === null || e.pointerId !== shotPointerId) return;
    shotPointerId = null;
    if (!active) return;
    if (bm.phase === "charging") {
      if (e.cancelable) e.preventDefault();
      releaseShot();
    }
  };
  window.addEventListener("pointerup", endPointerShot);
  window.addEventListener("pointercancel", endPointerShot);

  // Collegamento ai bottoni touch GameBoy (iPhone / mobile)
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
    if (bm.phase === "results") {
      if (bm.resultsLockT <= 0) resetMatch(bm.mode);
    } else {
      startCharging();
    }
  }, () => releaseShot());

  bindTouchBtn('[data-action="b"]', () => {
    if (bm.phase === "results" && bm.resultsLockT <= 0) {
      closeBasket();
    }
  });

  bindTouchBtn('[data-action="left"]', () => { bm.moveLeft = true; }, () => { bm.moveLeft = false; });
  bindTouchBtn('[data-action="right"]', () => { bm.moveRight = true; }, () => { bm.moveRight = false; });

  // 8. Update Fisica & Animazioni
  function updateBasket(dt) {
    if (window.LEADERBOARD_TYPING) return;
    bm.dribbleT += dt;
    if (bm.netSwish > 0) bm.netSwish = Math.max(0, bm.netSwish - dt * 2.2);
    if (bm.shakeT > 0) bm.shakeT = Math.max(0, bm.shakeT - dt);
    if (bm.bannerT > 0) bm.bannerT = Math.max(0, bm.bannerT - dt);
    if (bm.crowdJumpT > 0) bm.crowdJumpT = Math.max(0, bm.crowdJumpT - dt);
    if (bm.crowdBubbleT > 0) bm.crowdBubbleT = Math.max(0, bm.crowdBubbleT - dt);
    if (bm.followThroughT > 0) bm.followThroughT = Math.max(0, bm.followThroughT - dt);
    if (bm.resultsLockT > 0) bm.resultsLockT = Math.max(0, bm.resultsLockT - dt);

    // Aggiorna particelle e numeri volanti
    for (let i = bm.particles.length - 1; i >= 0; i--) {
      const p = bm.particles[i];
      p.life -= dt;
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) bm.particles.splice(i, 1);
    }
    for (let i = bm.floatingTexts.length - 1; i >= 0; i--) {
      const ft = bm.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) bm.floatingTexts.splice(i, 1);
    }

    if (bm.phase === "results") return;

    // Timer nella modalità 45 secondi
    if (bm.mode === "timed" && bm.timeLeft > 0) {
      bm.timeLeft = Math.max(0, bm.timeLeft - dt);
      if (bm.timeLeft === 0 && !bm.buzzerFired) {
        bm.buzzerFired = true;
        playBuzzerSfx();
        if (bm.phase === "ready") {
          finishMatch();
          return;
        } else if (bm.phase === "charging") {
          releaseShot();
        }
      }
    }

    // Movimento di Nick
    if (bm.phase === "ready") {
      if (bm.mode === "timed") {
        const moveSpd = 128;
        if (bm.moveLeft) bm.nickX = Math.max(76, bm.nickX - moveSpd * dt);
        if (bm.moveRight) bm.nickX = Math.min(324, bm.nickX + moveSpd * dt);
      } else {
        const dx = bm.targetNickX - bm.nickX;
        if (Math.abs(dx) > 1.5) {
          bm.nickX += Math.sign(dx) * Math.min(Math.abs(dx), 210 * dt);
        } else {
          bm.nickX = bm.targetNickX;
        }
      }
      bm.jumpH = 0;
    } else if (bm.phase === "charging") {
      bm.meter += bm.meterDir * bm.meterSpeed * dt;
      if (bm.meter >= 1.12) {
        bm.meter = 1.12;
        releaseShot();
        return;
      }
      bm.jumpH = Math.min(18, bm.meter * 20);
    } else if (bm.phase === "flying") {
      bm.jumpH = Math.max(0, bm.jumpH - 72 * dt);
      updateBallPhysics(dt);
    }
  }

  function updateBallPhysics(dt) {
    const b = bm.ball;
    b.timer += dt;

    // Scia (fiamme se ON FIRE, oro se Money Ball)
    if (bm.onFire || bm.isMoneyBall) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 9) b.trail.shift();
    }

    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += b.vrot * dt;

    if (b.phase === "flight") {
      // Controllo arrivo al bersaglio
      if (b.outcome === "swish" && b.timer >= b.targetT - 0.02) {
        b.phase = "through_net";
        b.vx *= 0.25;
        b.vy = Math.max(130, b.vy * 0.65);
        registerBasketScored();
      } else if (b.outcome === "bank" && (b.x >= BOARD_X - 8 || b.timer >= b.targetT)) {
        b.x = BOARD_X - 8;
        b.vx = (RIM_X - b.x) / 0.22;
        b.vy = -55;
        b.vrot = 6;
        b.phase = "rim_bounce";
        playBounceSfx();
      } else if (b.outcome === "rim_in" && b.timer >= b.targetT) {
        b.vx = (RIM_X - b.x) / 0.36;
        b.vy = -145;
        b.vrot = -4;
        b.phase = "rim_bounce";
        playRimClankSfx();
      } else if ((b.outcome === "miss_short" || b.outcome === "miss_long") && b.timer >= b.targetT) {
        b.phase = "rebound";
        b.vx = b.outcome === "miss_short" ? -115 - Math.random() * 45 : -155 - Math.random() * 50;
        b.vy = -155 - Math.random() * 55;
        b.vrot = 10;
        bm.shakeT = 0.14;
        playRimClankSfx();
        registerShotMissed();
      } else if (b.outcome === "airball" && b.timer >= b.targetT) {
        b.phase = "rebound";
        registerShotMissed();
      }
    } else if (b.phase === "rim_bounce") {
      if (b.vy > 0 && b.y >= RIM_Y - 2 && Math.abs(b.x - RIM_X) < 16) {
        b.phase = "through_net";
        b.x = RIM_X + (b.x - RIM_X) * 0.35;
        b.vx *= 0.2;
        b.vy = Math.max(125, b.vy);
        registerBasketScored();
      }
    } else if (b.phase === "through_net" || b.phase === "rebound") {
      // Rimbalzo sul cemento del campo
      if (b.y >= COURT_Y - 7) {
        b.y = COURT_Y - 7;
        if (Math.abs(b.vy) > 65) {
          b.vy = -b.vy * 0.56;
          b.vx *= 0.78;
          playBounceSfx();
        } else {
          b.vy = 0;
        }
      }
    }

    // Fine azione del tiro
    const settled =
      (b.phase === "through_net" && b.y >= COURT_Y - 12 && b.timer > b.targetT + 0.52) ||
      (b.phase === "rebound" && b.timer > b.targetT + 0.78) ||
      b.x < -20 || b.x > W + 20 || b.timer > 2.4;

    if (settled) {
      prepareNextShot();
    }
  }

  // 9. Rendering 16-bit del Campetto "Noi"
  function drawBackground() {
    // Cielo tardo pomeriggio a Vallà
    const sky = bctx.createLinearGradient(0, 0, 0, 185);
    sky.addColorStop(0, "#1d3557");
    sky.addColorStop(0.55, "#457b9d");
    sky.addColorStop(1, "#f4a261");
    bctx.fillStyle = sky;
    bctx.fillRect(0, 0, W, 185);

    // Sole basso + nuvolette pixel
    bctx.fillStyle = "rgba(255, 224, 130, 0.35)";
    bctx.beginPath();
    bctx.arc(74, 96, 26, 0, Math.PI * 2);
    bctx.fill();
    bctx.fillStyle = "#ffe082";
    bctx.beginPath();
    bctx.arc(74, 96, 16, 0, Math.PI * 2);
    bctx.fill();

    bctx.fillStyle = "rgba(255,255,255,0.22)";
    bctx.fillRect(140, 52, 48, 8);
    bctx.fillRect(150, 46, 26, 6);
    bctx.fillRect(290, 64, 56, 8);
    bctx.fillRect(304, 58, 30, 6);

    // Sagoma paese di Vallà (alberi e campanile della chiesa in lontananza)
    bctx.fillStyle = "#264653";
    bctx.fillRect(0, 148, W, 38);

    // Campanile di Vallà sullo sfondo
    bctx.fillStyle = "#1d3557";
    bctx.fillRect(128, 102, 18, 50);
    bctx.beginPath();
    bctx.moveTo(124, 102);
    bctx.lineTo(137, 82);
    bctx.lineTo(150, 102);
    bctx.fill();
    bctx.fillStyle = "#ffd166";
    bctx.fillRect(136, 74, 2, 8);
    bctx.fillRect(133, 77, 8, 2);

    // Chiome alberi del parchetto
    bctx.fillStyle = "#2b583f";
    for (let tx = 14; tx < W; tx += 34) {
      bctx.beginPath();
      bctx.arc(tx, 152 + ((tx * 7) % 9), 18, 0, Math.PI * 2);
      bctx.fill();
    }

    // Recinzione metallica dietro il campetto
    bctx.fillStyle = "rgba(220, 230, 240, 0.25)";
    for (let fx = 0; fx < W; fx += 12) {
      bctx.fillRect(fx, 156, 1, 32);
    }
    bctx.fillStyle = "#6c757d";
    bctx.fillRect(0, 155, W, 3);
    for (let px = 20; px < W; px += 90) {
      bctx.fillRect(px, 154, 4, 34);
    }

    // Asfalto esterno e superficie campetto "Noi" (terracotta + area blu)
    bctx.fillStyle = "#264653";
    bctx.fillRect(0, 186, W, H - 186);

    bctx.fillStyle = "#c85a32";
    bctx.fillRect(0, 198, W, H - 198);

    // Area dei 3 secondi blu sotto canestro
    bctx.fillStyle = "#2a527a";
    bctx.fillRect(274, 206, 168, 52);

    // Linee bianche del campo
    bctx.fillStyle = "#f8f9fa";
    bctx.fillRect(0, 198, W, 3);
    bctx.fillRect(0, 266, W, 3);
    bctx.fillRect(274, 206, 3, 52);
    bctx.fillRect(274, 206, 168, 2);
    bctx.fillRect(274, 256, 168, 2);

    // Linea da 3 punti e linea Logo Shot (metà campo)
    bctx.fillStyle = "#ffd166";
    bctx.fillRect(156, 201, 2, 65);
    bctx.fillStyle = "rgba(255,255,255,0.75)";
    bctx.fillRect(274, 201, 2, 65);

    // Marcatori delle 5 postazioni in modalità 10 tiri
    if (bm.mode === "rack10") {
      const curSpot = Math.min(4, Math.floor(bm.shotsTaken / 2));
      RACK_SPOTS.forEach((sp, i) => {
        bctx.fillStyle = i === curSpot ? "#ffd166" : i < curSpot ? "#06d6a0" : "rgba(255,255,255,0.45)";
        bctx.beginPath();
        bctx.ellipse(sp.x, COURT_Y + 2, 9, 3, 0, 0, Math.PI * 2);
        bctx.fill();
      });
    }

    // Etichette discrete delle zone sull'asfalto
    bctx.font = "bold 9px monospace";
    bctx.textAlign = "center";
    bctx.fillStyle = "rgba(255,255,255,0.72)";
    bctx.fillText("4 PT", 112, 281);
    bctx.fillText("3 PT", 214, 281);
    bctx.fillText("2 PT", 322, 281);
  }

  function drawSidelineCrowd() {
    const friends = Array.isArray(state.party) && state.party.length > 0
      ? state.party
      : ["hooper"];

    friends.forEach((fid, idx) => {
      const fx = 52 + idx * 44;
      const hop = bm.crowdJumpT > 0 ? Math.abs(Math.sin(bm.dribbleT * 18 + idx)) * 7 : Math.sin(bm.dribbleT * 3 + idx) * 1;
      const fy = 172 - hop;

      bctx.save();
      bctx.translate(Math.round(fx), Math.round(fy));
      bctx.scale(0.88, 0.88);
      if (fid === "hooper") {
        if (typeof drawCharacter === "function") {
          drawCharacter(0, 0, "down", "#ff6b00", "#2b211b", false, 0, "spiky", null, 0, bctx);
        }
      } else if (typeof FRIENDS_DB !== "undefined" && FRIENDS_DB[fid] && typeof drawCharacter === "function") {
        const fr = FRIENDS_DB[fid];
        drawCharacter(0, 0, "down", fr.shirtColor, fr.hairColor, false, 0, fr.hairStyle, fid, 0, bctx);
      }
      bctx.restore();

      // Fumetto commento di uno degli amici!
      if (bm.crowdBubbleT > 0 && idx === bm.crowdBubbleIdx % friends.length) {
        bctx.font = "bold 9px monospace";
        const tw = Math.ceil(bctx.measureText(bm.crowdBubble).width) + 10;
        const bx = Math.max(8, Math.min(W - tw - 8, Math.round(fx + 14 - tw / 2)));
        const by = Math.round(fy - 16);
        bctx.fillStyle = "#fdfcf8";
        bctx.fillRect(bx, by, tw, 14);
        bctx.strokeStyle = "#1d1e2c";
        bctx.lineWidth = 1.5;
        bctx.strokeRect(bx, by, tw, 14);
        bctx.fillStyle = "#1d1e2c";
        bctx.textAlign = "center";
        bctx.fillText(bm.crowdBubble, bx + tw / 2, by + 10);
      }
    });
  }

  function drawHoopBack() {
    // Palo di sostegno e braccio
    bctx.fillStyle = "#2b2d42";
    bctx.fillRect(436, 98, 8, 134);
    bctx.fillStyle = "#495057";
    bctx.fillRect(438, 98, 3, 134);
    bctx.fillStyle = "#1d1e2c";
    bctx.fillRect(422, 102, 16, 6);

    // Tabellone (vista di profilo/3/4)
    bctx.fillStyle = "#1d1e2c";
    bctx.fillRect(BOARD_X - 2, 74, 8, 58);
    bctx.fillStyle = bm.onFire ? "#fff3cd" : "#f8f9fa";
    bctx.fillRect(BOARD_X - 1, 76, 5, 54);
    // Quadrato rosso del tabellone
    bctx.fillStyle = "#e63946";
    bctx.fillRect(BOARD_X - 2, 92, 3, 18);

    // Metà posteriore del ferro
    bctx.fillStyle = "#c94a00";
    bctx.fillRect(RIM_LEFT, RIM_Y - 2, RIM_RIGHT - RIM_LEFT + 3, 3);
  }

  function drawHoopFrontAndNet() {
    // Retina bianca animata quando entra la palla
    const swish = Math.sin(bm.netSwish * Math.PI * 3) * bm.netSwish * 6;
    const widen = bm.netSwish * 3;

    bctx.strokeStyle = "#f8f9fa";
    bctx.lineWidth = 1.4;
    bctx.beginPath();
    // Fili verticali/diagonali della retina
    for (let i = 0; i <= 4; i++) {
      const topX = RIM_LEFT + 2 + i * 5.5;
      const botX = RIM_LEFT + 5 + i * 3.8 + swish + (i < 2 ? -widen : widen);
      bctx.moveTo(topX, RIM_Y + 2);
      bctx.lineTo(botX, RIM_Y + 24);
    }
    // Incroci orizzontali
    bctx.moveTo(RIM_LEFT + 3, RIM_Y + 9);
    bctx.lineTo(RIM_RIGHT - 3 + swish * 0.4, RIM_Y + 9);
    bctx.moveTo(RIM_LEFT + 5, RIM_Y + 16);
    bctx.lineTo(RIM_RIGHT - 5 + swish * 0.8, RIM_Y + 16);
    bctx.stroke();

    // Parte anteriore del ferro (sopra la palla quando passa dentro!)
    bctx.fillStyle = "#ff6b00";
    bctx.fillRect(RIM_LEFT - 1, RIM_Y, RIM_RIGHT - RIM_LEFT + 3, 4);
    bctx.fillStyle = "#ffd166";
    bctx.fillRect(RIM_LEFT, RIM_Y, RIM_RIGHT - RIM_LEFT, 1);
  }

  function drawBasketball(bx, by, rot, isMoney, isFire) {
    // Scia
    if (bm.phase === "flying" && bm.ball.trail.length > 0) {
      bm.ball.trail.forEach((pt, idx) => {
        const a = ((idx + 1) / bm.ball.trail.length) * 0.48;
        bctx.fillStyle = isFire
          ? `rgba(255, ${100 + idx * 14}, 0, ${a})`
          : `rgba(255, 209, 102, ${a})`;
        bctx.beginPath();
        bctx.arc(pt.x, pt.y, 4 + idx * 0.45, 0, Math.PI * 2);
        bctx.fill();
      });
    }

    // Ombra a terra
    const shadowScale = Math.max(0.28, 1 - (COURT_Y - by) / 230);
    bctx.fillStyle = "rgba(0,0,0,0.28)";
    bctx.beginPath();
    bctx.ellipse(bx, COURT_Y + 1, 9 * shadowScale, 3 * shadowScale, 0, 0, Math.PI * 2);
    bctx.fill();

    // Palla vera e propria
    bctx.save();
    bctx.translate(Math.round(bx), Math.round(by));
    bctx.rotate(rot);

    bctx.fillStyle = "#1d1e2c";
    bctx.beginPath();
    bctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    bctx.fill();

    if (isMoney) {
      // Money Ball dorata/bianca!
      bctx.fillStyle = "#ffd166";
      bctx.beginPath();
      bctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = "#ffffff";
      bctx.fillRect(-7, -2, 14, 4);
      bctx.fillStyle = "#e63946";
      bctx.fillRect(-2, -7, 4, 14);
    } else {
      bctx.fillStyle = isFire ? "#ff5400" : "#e76f21";
      bctx.beginPath();
      bctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = isFire ? "#ffbe0b" : "#f4a261";
      bctx.beginPath();
      bctx.arc(-2, -2, 3, 0, Math.PI * 2);
      bctx.fill();
    }

    // Righe nere della palla da basket
    bctx.strokeStyle = "#1d1e2c";
    bctx.lineWidth = 1.2;
    bctx.beginPath();
    bctx.moveTo(-7, 0);
    bctx.lineTo(7, 0);
    bctx.moveTo(0, -7);
    bctx.lineTo(0, 7);
    bctx.stroke();

    bctx.restore();
  }

  function drawNickAndMeter() {
    const moving = bm.phase === "ready" && (bm.moveLeft || bm.moveRight || Math.abs(bm.targetNickX - bm.nickX) > 2);
    const step = Math.floor(bm.dribbleT * 8) % 2;

    // Ombra fissa sotto i piedi di Nick
    bctx.fillStyle = "rgba(0,0,0,0.3)";
    bctx.beginPath();
    bctx.ellipse(bm.nickX, COURT_Y + 2, 10, 4, 0, 0, Math.PI * 2);
    bctx.fill();

    // Disegna Nick col suo profilo personalizzato!
    const nx = Math.round(bm.nickX - 16);
    const ny = Math.round(COURT_Y - 28 - bm.jumpH);
    if (typeof drawCharacter === "function") {
      drawCharacter(nx, ny, "right", "#262b36", "#261f1b", moving, step, "messy_fringe", "nick", 0, bctx);
    }

    // Palla in mano o in palleggio quando non sta volando
    if (bm.phase === "ready") {
      const dribbleBounce = Math.abs(Math.sin(bm.dribbleT * 7.5));
      const bx = bm.nickX + 13;
      const by = COURT_Y - 7 - dribbleBounce * 15;
      drawBasketball(bx, by, bm.dribbleT * 4, bm.isMoneyBall, bm.onFire);
    } else if (bm.phase === "charging") {
      const lift = Math.min(1, bm.meter / 0.8);
      const bx = bm.nickX + 8;
      const by = ny + 14 - lift * 20;
      drawBasketball(bx, by, -lift * 2, bm.isMoneyBall, bm.onFire);
    }

    // Indicatore barra di tiro vicino a Nick
    if (bm.phase === "charging" || bm.phase === "ready") {
      const zone = getZoneInfo(bm.nickX);
      const mx = Math.max(12, Math.round(bm.nickX - 28));
      const my = Math.round(COURT_Y - 78);
      const mw = 10;
      const mh = 62;

      if (bm.phase === "charging") {
        bctx.fillStyle = "rgba(15, 16, 30, 0.88)";
        bctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
        bctx.strokeStyle = "#ffffff";
        bctx.lineWidth = 1;
        bctx.strokeRect(mx - 2, my - 2, mw + 4, mh + 4);

        const toY = (val) => my + mh - Math.max(0, Math.min(1.12, val)) / 1.12 * mh;

        // Sfondo rosso (fuori tempo)
        bctx.fillStyle = "#780000";
        bctx.fillRect(mx, my, mw, mh);

        // Fascia gialla (tabellone / ferro-canestro)
        const yTop = toY(bm.sweetCenter + bm.yellowHalf);
        const yBot = toY(bm.sweetCenter - bm.yellowHalf);
        bctx.fillStyle = "#f4a261";
        bctx.fillRect(mx, yTop, mw, yBot - yTop);

        // Fascia verde (SOLO RETE!)
        const gTop = toY(bm.sweetCenter + bm.greenHalf);
        const gBot = toY(bm.sweetCenter - bm.greenHalf);
        bctx.fillStyle = "#06d6a0";
        bctx.fillRect(mx, gTop, mw, gBot - gTop);

        // Linea bianca del cursore
        const curY = toY(bm.meter);
        bctx.fillStyle = "#ffffff";
        bctx.fillRect(mx - 3, Math.round(curY) - 2, mw + 6, 4);
        bctx.fillStyle = "#1d1e2c";
        bctx.fillRect(mx - 2, Math.round(curY) - 1, mw + 4, 2);
      } else {
        // Mini-badge discreto sopra Nick con il valore del tiro attuale
        bctx.font = "bold 9px monospace";
        bctx.textAlign = "center";
        const tag = bm.isMoneyBall ? `★ ${zone.pts * 2} PT` : `${zone.pts} PT`;
        const tw = Math.ceil(bctx.measureText(tag).width) + 8;
        bctx.fillStyle = bm.isMoneyBall ? "#ffd166" : "rgba(15,16,30,0.78)";
        bctx.fillRect(Math.round(bm.nickX - tw / 2), ny - 14, tw, 12);
        bctx.fillStyle = bm.isMoneyBall ? "#1d1e2c" : "#ffffff";
        bctx.fillText(tag, bm.nickX, ny - 5);
      }
    }
  }

  function drawHud() {
    // Barra superiore arcade
    bctx.fillStyle = "rgba(14, 15, 28, 0.88)";
    bctx.fillRect(0, 0, W, 30);
    bctx.fillStyle = bm.onFire ? "#ff6d00" : "#ffd166";
    bctx.fillRect(0, 29, W, 2);

    bctx.font = "bold 12px monospace";
    bctx.textAlign = "left";
    bctx.fillStyle = "#ffd166";
    bctx.fillText(`PUNTI: ${bm.score}`, 10, 19);

    bctx.textAlign = "center";
    if (bm.mode === "timed") {
      const secs = bm.timeLeft.toFixed(1);
      bctx.fillStyle = bm.timeLeft <= 8 ? "#ef476f" : "#ffffff";
      bctx.fillText(`⏱ ${secs}s`, W / 2 - 22, 19);
    } else {
      const rem = Math.max(0, 10 - bm.shotsTaken);
      bctx.fillStyle = "#4cc9f0";
      bctx.fillText(`TIRI: ${bm.shotsTaken}/10 (Rim: ${rem})`, W / 2 - 20, 19);
    }

    // Streak / On Fire
    bctx.font = "bold 11px monospace";
    bctx.fillStyle = bm.onFire ? "#ff6d00" : "#06d6a0";
    bctx.fillText(bm.onFire ? `🔥 ON FIRE (${bm.streak})` : `SERIE: ${bm.streak}`, W - 122, 19);

    // Bottone ESCI cliccabile
    bctx.fillStyle = "#ef476f";
    bctx.fillRect(W - 58, 5, 50, 20);
    bctx.strokeStyle = "#ffffff";
    bctx.lineWidth = 1;
    bctx.strokeRect(W - 58, 5, 50, 20);
    bctx.fillStyle = "#ffffff";
    bctx.font = "bold 10px monospace";
    bctx.textAlign = "center";
    bctx.fillText("ESCI", W - 33, 18);

    // Suggerimento comandi in basso
    if (bm.phase === "ready" || bm.phase === "charging") {
      bctx.fillStyle = "rgba(14, 15, 28, 0.72)";
      bctx.fillRect(8, H - 19, W - 16, 15);
      bctx.font = "bold 9px monospace";
      bctx.fillStyle = "#e2e8f0";
      bctx.textAlign = "center";
      const hint = bm.mode === "timed"
        ? "←/→ DISTANZA • TIENI PREMUTO [A / SPAZIO / TOCCA] E RILASCIA NEL VERDE"
        : "TIENI PREMUTO [A / SPAZIO / TOCCA] E RILASCIA NEL VERDE • PALLA D'ORO = x2";
      bctx.fillText(hint, W / 2, H - 9);
    }

    // Banner centrale (SOLO RETE!, ON FIRE!, BUZZER BEATER!)
    if (bm.bannerT > 0) {
      bctx.save();
      const alpha = Math.min(1, bm.bannerT * 2.2);
      bctx.globalAlpha = alpha;
      bctx.font = "bold 18px monospace";
      bctx.textAlign = "center";
      bctx.fillStyle = "#11111e";
      bctx.fillText(bm.bannerText, W / 2 + 2, 64);
      bctx.fillStyle = bm.bannerColor;
      bctx.fillText(bm.bannerText, W / 2, 62);
      bctx.restore();
    }
  }

  function drawResultsOverlay() {
    bctx.fillStyle = "rgba(10, 12, 24, 0.86)";
    bctx.fillRect(0, 0, W, H);

    const bx = 14, by = 22, bw = W - 28, bh = H - 44;
    bctx.fillStyle = "#1a1d30";
    bctx.fillRect(bx, by, bw, bh);
    bctx.strokeStyle = "#ffd166";
    bctx.lineWidth = 3;
    bctx.strokeRect(bx, by, bw, bh);

    bctx.textAlign = "center";
    bctx.font = "bold 16px monospace";
    bctx.fillStyle = "#ffd166";
    bctx.fillText(bm.mode === "timed" ? "FINE PARTITA • 45s" : "FINE SFIDA • 10 TIRI", W / 2, by + 24);

    // Colonna sinistra: statistiche partita
    const leftW = 212;
    if (bm.isNewRecord) {
      bctx.font = "bold 10.5px monospace";
      bctx.fillStyle = "#06d6a0";
      bctx.fillText("★ NUOVO RECORD PERSONALE! ★", bx + 12 + leftW / 2, by + 42);
    }

    const acc = bm.shotsTaken > 0 ? Math.round((bm.shotsMade / bm.shotsTaken) * 100) : 0;
    const rows = [
      ["PUNTEGGIO", `${bm.score} PT`],
      ["PRECISIONE", `${bm.shotsMade}/${bm.shotsTaken} (${acc}%)`],
      ["SOLO RETE", `${bm.swishes}`],
      ["SERIE MAX", `${bm.bestStreak}`],
      ["TUO RECORD", `${Math.max(bm.prevBest, bm.score)} PT`]
    ];

    bctx.font = "bold 11px monospace";
    rows.forEach(([k, v], idx) => {
      const ry = by + 64 + idx * 21;
      bctx.textAlign = "left";
      bctx.fillStyle = "#cbd5e1";
      bctx.fillText(k, bx + 14, ry);
      bctx.textAlign = "right";
      bctx.fillStyle = idx === 0 ? "#ffd166" : "#ffffff";
      bctx.fillText(v, bx + 14 + leftW, ry);
    });

    if (bm.wonPrizeNow) {
      bctx.textAlign = "center";
      bctx.font = "bold 10px monospace";
      bctx.fillStyle = "#ff9f1c";
      bctx.fillText("🏆 SBLOCCATA: FASCIA DEL NOI!", bx + 12 + leftW / 2, by + bh - 38);
    }

    // Colonna destra: Classifica Amici live
    if (window.LEADERBOARD) {
      const lbId = bm.mode === "timed" ? "basket_45" : "basket_10";
      LEADERBOARD.drawSideBoard(bctx, lbId, bx + 236, by + 36, 204, bh - 72);
    }

    // Pulsanti in fondo
    bctx.fillStyle = "#06d6a0";
    bctx.fillRect(bx + 16, by + bh - 28, 196, 20);
    bctx.fillStyle = "#ef476f";
    bctx.fillRect(bx + bw - 212, by + bh - 28, 196, 20);

    bctx.textAlign = "center";
    bctx.font = "bold 10px monospace";
    bctx.fillStyle = "#11111e";
    bctx.fillText("A / SPAZIO: RIGIOCA", bx + 114, by + bh - 15);
    bctx.fillStyle = "#ffffff";
    bctx.fillText("B / ESC: ESCI", bx + bw - 114, by + bh - 15);
  }

  function renderBasket() {
    bctx.save();
    if (bm.shakeT > 0) {
      bctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5);
    }

    drawBackground();
    drawSidelineCrowd();
    drawHoopBack();
    drawNickAndMeter();

    if (bm.phase === "flying") {
      drawBasketball(bm.ball.x, bm.ball.y, bm.ball.rot, bm.isMoneyBall, bm.onFire);
    }

    drawHoopFrontAndNet();

    // Particelle e punteggi volanti
    bm.particles.forEach((p) => {
      bctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      bctx.fillStyle = p.color;
      bctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    bctx.globalAlpha = 1;

    bm.floatingTexts.forEach((ft) => {
      bctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      bctx.font = "bold 13px monospace";
      bctx.textAlign = "center";
      bctx.fillStyle = "#11111e";
      bctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      bctx.fillStyle = ft.color;
      bctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    });
    bctx.globalAlpha = 1;

    drawHud();
    if (bCanvas.dataset.phase !== bm.phase) bCanvas.dataset.phase = bm.phase;
    if (bm.phase === "results") drawResultsOverlay();

    bctx.restore();
  }

  function loop(ts) {
    if (!active) return;
    const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
    lastTs = ts;
    updateBasket(dt);
    renderBasket();
    rafId = requestAnimationFrame(loop);
  }

  // API globale comoda per test rapidi da Console
  window.BASKET_MINIGAME = {
    open: openBasket,
    close: closeBasket,
    isActive: () => active
  };
})();
