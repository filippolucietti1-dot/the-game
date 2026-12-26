// ==========================================
// THE GAME - Minigioco DJ Set Reggae (Casetta Riese)
// ==========================================
(function () {
  if (typeof MAPS === "undefined" || !MAPS.casetta_riese) return;

  // 2. Piazza Steff dietro al tavolone di Casetta Riese (x: 6, y: 2)
  function installReggaeNpc() {
    const map = MAPS.casetta_riese;
    if (!map || !map.layout) return;
    if (!Array.isArray(map.entities)) map.entities = [];
    if (map.entities.some((e) => e.id === "steff_npc")) return;

    if (typeof PORTRAITS_DB !== "undefined") {
      PORTRAITS_DB["steff"] = {
        kind: "human",
        shirtColor: "#06d6a0",
        hairColor: "#1b1412",
        hairStyle: "curly"
      };
    }

    map.entities.push({
      id: "steff_npc",
      type: "npc",
      x: 6,
      y: 2,
      dir: "down",
      shirtColor: "#06d6a0",
      hairColor: "#1b1412",
      hairStyle: "afro_curls",
      interact(gameApi) {
        const best = gameApi.getFlag("reggae_best_score") || 0;
        const hasPrize = Boolean(gameApi.getFlag("reggae_reward_claimed"));
        const intro = hasPrize
          ? `La festa reggae a Casetta Riese è già leggenda! Record in consolle: ${best} PT. Vuoi rimettere su un altro vinile?`
          : `Sto organizzando una festa REGGAE qui a Casetta Riese, ma il mio DJ è rimasto bloccato! Sali in consolle: supera 20.000 PT e ti regalo il mio Vinile Dub! (Record: ${best} PT)`;

        gameApi.ask("STEFF", intro, [
          {
            text: `Sali in consolle! (Rec: ${best})`,
            action: () => openReggae()
          },
          {
            text: "🏆 Classifica Amici",
            action: () => window.LEADERBOARD && LEADERBOARD.openOverlay("reggae")
          },
          {
            text: "Come si suona?",
            action: () => {
              gameApi.say("STEFF", [
                "Premi le 4 frecce (← ↓ ↑ → oppure A S W D) quando le note arrivano sulla barra luminosa in basso!",
                "Su telefono o col mouse puoi anche TOCCARE direttamente i 4 pad colorati sullo schermo.",
                "Tieni il ritmo per far salire il moltiplicatore fino a x4 (IRIE VIBES) e accendere la pista di Casetta Riese!"
              ]);
            }
          },
          {
            text: "Magari dopo",
            action: () => gameApi.say("STEFF", ["One love fratello, le casse restano calde per quando torni!"])
          }
        ]);
      }
    });
  }

  installReggaeNpc();

  // 3. Canvas dedicato sopra #gameCanvas
  const bezel = document.querySelector(".screen-bezel");
  if (!bezel) return;

  const rCanvas = document.createElement("canvas");
  rCanvas.id = "reggaeCanvas";
  rCanvas.width = 480;
  rCanvas.height = 288;
  Object.assign(rCanvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    display: "none",
    zIndex: "18",
    imageRendering: "pixelated",
    touchAction: "none"
  });
  bezel.appendChild(rCanvas);

  const rctx = rCanvas.getContext("2d");
  const W = 480;
  const H = 288;

  // Configurazione 4 corsie Rasta
  const LANES = [
    { idx: 0, label: "←", keyText: "←", color: "#06d6a0", dark: "#046c4e", freq: 110.0 },  // Verde (Basso)
    { idx: 1, label: "↓", keyText: "↓", color: "#ffd166", dark: "#99741f", freq: 293.66 }, // Giallo (Skank)
    { idx: 2, label: "↑", keyText: "↑", color: "#ef476f", dark: "#8c1d38", freq: 392.0 },  // Rosso (Rimshot)
    { idx: 3, label: "→", keyText: "→", color: "#ff9f1c", dark: "#995800", freq: 523.25 }  // Arancio (Dub Horn)
  ];

  const TRACK_X = 112;
  const TRACK_W = 256;
  const LANE_W = TRACK_W / 4; // 64px a corsia
  const HIT_Y = 236;
  const SPAWN_Y = 34;
  const SONG_DURATION = 42.0; // secondi di DJ set
  const BPM = 104;
  const BEAT_SEC = 60 / BPM;  // ~0.577s a battito

  let active = false;
  let rafId = null;
  let lastTs = 0;

  const rm = {
    phase: "playing", // "playing" | "results"
    songTime: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    perfects: 0,
    goods: 0,
    misses: 0,
    vibes: 75,        // 0..100 barra hype della festa
    notes: [],        // { lane, hitTime, hit, missed }
    laneFlash: [0, 0, 0, 0],
    laneHitGlow: [0, 0, 0, 0],
    beatPulse: 0,
    lastBeatIdx: -1,
    judgeText: "",
    judgeColor: "#ffd166",
    judgeT: 0,
    particles: [],
    floatingTexts: [],
    prevBest: 0,
    isNewRecord: false,
    wonPrizeNow: false,
    resultsLockT: 0
  };

  function openRenameFromResults() {
    if (!window.LEADERBOARD) return;
    LEADERBOARD.askNickname((saved) => {
      if (saved && rm.score > 0) {
        LEADERBOARD.submit("reggae", rm.score);
      }
    });
  }

  // 4. Audio Reggae Web Audio (groove di fondo + suoni corsie)
  const BASS_LINE = [98.0, 98.0, 130.81, 110.0, 98.0, 98.0, 146.83, 130.81]; // G2, C3, A2, D3

  function playGrooveBeat(beatIdx) {
    if (window.AUDIO_MUTED || typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") return;
      try {
      const now = audioCtx.currentTime;
      const step = beatIdx % 8;
      const isOffbeat = beatIdx % 2 === 1;

      if (!isOffbeat) {
        // Basso caldo sul battere
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(BASS_LINE[step], now);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      } else {
        // Chitarra Reggae "skank" in levare!
        [392.0, 493.88, 587.33].forEach((f) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "square";
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.034, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now);
          osc.stop(now + 0.085);
        });
      }
    } catch (e) {}
  }

  function playNoteHitSfx(laneIdx, isPerfect) {
    if (typeof playBeep !== "function") return;
    const base = LANES[laneIdx].freq;
    if (laneIdx === 0) {
      playBeep(base, 0.11, "triangle", 0.07);
    } else if (laneIdx === 3) {
      // Mini dub horn!
      playBeep(base, 0.07, "sawtooth", 0.045);
      if (isPerfect) setTimeout(() => playBeep(base * 1.12, 0.08, "triangle", 0.04), 55);
    } else {
      playBeep(base, 0.07, isPerfect ? "triangle" : "square", 0.05);
    }
  }

  function playMissSfx() {
    if (typeof playBeep !== "function") return;
    playBeep(135, 0.09, "sawtooth", 0.045);
  }

  // 5. Generatore di chart reggae ritmica e divertente
  function buildReggaeChart() {
    const notes = [];
    // Pattern ritmici reggae su 8 battiti (con fasi crescenti + Dub Drop finale)
    const patterns = [
      // Intro groovy
      [0, -1, 1, -1, 2, -1, 1, -1],
      [0, -1, 1, 2, 0, -1, 3, -1],
      // Strofa in levare
      [0, 1, 2, 1, 0, 3, 2, 1],
      [1, 2, 3, 2, 1, 0, 1, 3],
      // Dub Drop finale (più fitto ma sempre leggibile)
      [0, 1, 2, 3, 2, 1, 0, 2],
      [0, 2, 1, 3, 0, 3, 1, 2]
    ];

    let beat = 3; // 1.7s di preparazione prima della prima nota
    let patIdx = 0;
    while (beat * BEAT_SEC < SONG_DURATION - 1.4) {
      const t = beat * BEAT_SEC;
      const isDrop = t > 27.0;
      const pat = patterns[isDrop ? 4 + (patIdx % 2) : Math.min(3, Math.floor(t / 7))];
      const lane = pat[beat % 8];

      if (lane !== -1) {
        notes.push({
          lane,
          hitTime: t,
          hit: false,
          missed: false
        });
      }

      // Qualche nota in controtempo nella seconda metà
      if (t > 16.0 && beat % 4 === 2) {
        const offLane = (lane + 2) % 4;
        notes.push({
          lane: offLane,
          hitTime: t + BEAT_SEC * 0.5,
          hit: false,
          missed: false
        });
      }

      beat++;
      if (beat % 8 === 0) patIdx++;
    }

    notes.sort((a, b) => a.hitTime - b.hitTime);
    return notes;
  }

  function getMultiplier() {
    if (rm.combo >= 20) return 4;
    if (rm.combo >= 10) return 3;
    if (rm.combo >= 5) return 2;
    return 1;
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 45 + Math.random() * 95;
      rm.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        color,
        size: 2 + Math.floor(Math.random() * 2.5),
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    rm.floatingTexts.push({ x, y, text, color, life: 0.75, maxLife: 0.75 });
  }

  function resetMatch() {
    rm.phase = "playing";
    rm.songTime = 0;
    rm.score = 0;
    rm.combo = 0;
    rm.bestCombo = 0;
    rm.perfects = 0;
    rm.goods = 0;
    rm.misses = 0;
    rm.vibes = 70;
    rm.notes = buildReggaeChart();
    rm.laneFlash = [0, 0, 0, 0];
    rm.laneHitGlow = [0, 0, 0, 0];
    rm.beatPulse = 0;
    rm.lastBeatIdx = -1;
    rm.judgeText = "ONE LOVE! TIENI IL RITMO!";
    rm.judgeColor = "#06d6a0";
    rm.judgeT = 1.6;
    rm.particles = [];
    rm.floatingTexts = [];
    rm.resultsLockT = 0;

    rm.prevBest = (typeof g !== "undefined" && g.getFlag("reggae_best_score")) || 0;
    rm.isNewRecord = false;

    if (typeof playBeep === "function") {
      playBeep(392, 0.06, "triangle", 0.05);
      setTimeout(() => playBeep(523, 0.09, "triangle", 0.05), 70);
    }
  }

  function hitLane(laneIdx) {
    if (!active || rm.phase !== "playing") return;
    rm.laneFlash[laneIdx] = 1.0;

    // Cerca la nota più vicina in questa corsia
    let bestNote = null;
    let bestDiff = Infinity;
    for (const n of rm.notes) {
      if (n.hit || n.missed || n.lane !== laneIdx) continue;
      const diff = Math.abs(n.hitTime - rm.songTime);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestNote = n;
      }
    }

    const cx = TRACK_X + laneIdx * LANE_W + LANE_W / 2;
    const laneCol = LANES[laneIdx].color;

    if (bestNote && bestDiff <= 0.16) {
      bestNote.hit = true;
      const isPerfect = bestDiff <= 0.075;
      rm.combo++;
      if (rm.combo > rm.bestCombo) rm.bestCombo = rm.combo;
      const mult = getMultiplier();
      const pts = (isPerfect ? 150 : 90) * mult;
      rm.score += pts;

      if (isPerfect) {
        rm.perfects++;
        rm.vibes = Math.min(100, rm.vibes + 3.5);
        rm.judgeText = mult >= 4 ? `IRIE PERFETTO! x${mult}` : "PERFETTO!";
        rm.judgeColor = "#06d6a0";
      } else {
        rm.goods++;
        rm.vibes = Math.min(100, rm.vibes + 1.5);
        rm.judgeText = "BUONO!";
        rm.judgeColor = "#ffd166";
      }

      rm.judgeT = 0.7;
      rm.laneHitGlow[laneIdx] = 1.0;
      playNoteHitSfx(laneIdx, isPerfect);
      spawnParticles(cx, HIT_Y, laneCol, isPerfect ? 12 : 7);
      addFloatingText(cx, HIT_Y - 16, `+${pts}`, laneCol);
    } else if (bestNote && bestDiff <= 0.25) {
      // Premuto troppo presto
      bestNote.missed = true;
      rm.misses++;
      rm.combo = 0;
      rm.vibes = Math.max(0, rm.vibes - 5);
      rm.judgeText = "FUORI TEMPO!";
      rm.judgeColor = "#ef476f";
      rm.judgeT = 0.65;
      playMissSfx();
    }
  }

  function finishMatch() {
    rm.phase = "results";
    rm.resultsLockT = 0.45;

    if (typeof g !== "undefined") {
      const played = (g.getFlag("reggae_games_played") || 0) + 1;
      g.setFlag("reggae_games_played", played);
      if (rm.score > rm.prevBest) {
        g.setFlag("reggae_best_score", rm.score);
        rm.isNewRecord = true;
      }
      if (rm.score >= 20000 && !g.getFlag("reggae_reward_claimed")) {
        g.setFlag("reggae_reward_claimed", true);
        rm.wonPrizeNow = true;
        rm.wonPrizeScore = rm.score;
      }
    }

    if (window.LEADERBOARD) {
      LEADERBOARD.submit("reggae", rm.score);
    }

    if (typeof playBeep === "function") {
      if (rm.isNewRecord || rm.wonPrizeNow) {
        playBeep(392, 0.08, "triangle");
        setTimeout(() => playBeep(494, 0.08, "triangle"), 85);
        setTimeout(() => playBeep(587, 0.1, "triangle"), 170);
        setTimeout(() => playBeep(784, 0.2, "triangle"), 265);
      } else {
        playBeep(392, 0.1, "triangle");
        setTimeout(() => playBeep(330, 0.16, "triangle"), 110);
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

  function openReggae() {
    if (active) return;
    if (typeof initAudio === "function") initAudio();
    if (typeof dialogue !== "undefined") dialogue.active = false;
    if (typeof gameStarted !== "undefined") gameStarted = false;
    clearRpgInputs();

    active = true;
    rm.wonPrizeNow = false;
    rm.wonPrizeScore = 0;
    resetMatch();
    rCanvas.style.display = "block";
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function closeReggae() {
    if (!active) return;
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    rCanvas.style.display = "none";
    clearRpgInputs();
    if (typeof gameStarted !== "undefined") gameStarted = true;

    if (typeof g !== "undefined" && ((rm.perfects + rm.goods + rm.misses) > 0 || rm.wonPrizeNow)) {
      if (rm.wonPrizeNow) {
        g.say("STEFF", [
          `YAH MAN!! ${rm.wonPrizeScore} punti in consolle! Hai fatto ballare pure la lava fuori da Casetta Riese!`,
          "Tieni il mio VINILE DUB INFERNALE, ormai questa festa è ufficialmente tua! (Trofeo aggiunto nei Progressi!)"
        ]);
      } else if (rm.isNewRecord) {
        g.say("STEFF", [
          `Gran groove Nick! Nuovo record in consolle: ${rm.score} PT! Peace & love!`
        ]);
      }
    }
  }

  // 7. Controlli Tastiera + Touch diretto sui 4 pad + D-Pad GameBoy
  window.addEventListener("keydown", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    const code = e.code;

    if ([
      "ArrowLeft", "ArrowDown", "ArrowUp", "ArrowRight",
      "KeyA", "KeyS", "KeyW", "KeyD", "KeyN",
      "Space", "KeyZ", "Enter",
      "KeyB", "KeyX", "Escape", "Backspace", "ShiftLeft", "ShiftRight"
    ].includes(code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }

    if (rm.phase === "results") {
      if (rm.resultsLockT > 0 || e.repeat) return;
      if (["Space", "KeyZ", "Enter", "KeyA"].includes(code)) {
        resetMatch();
      } else if (code === "KeyN") {
        openRenameFromResults();
      } else if (["Escape", "KeyX", "KeyB", "Backspace", "ShiftLeft", "ShiftRight"].includes(code)) {
        closeReggae();
      }
      return;
    }

    if (e.repeat) return;

    if (code === "ArrowLeft" || code === "KeyA") hitLane(0);
    else if (code === "ArrowDown" || code === "KeyS") hitLane(1);
    else if (code === "ArrowUp" || code === "KeyW") hitLane(2);
    else if (code === "ArrowRight" || code === "KeyD") hitLane(3);
    else if (code === "Escape") closeReggae();
  }, true);

  // Touch / Mouse diretto sui 4 pad colorati
  rCanvas.addEventListener("pointerdown", (e) => {
    if (!active || window.LEADERBOARD_TYPING) return;
    e.preventDefault();
    if (typeof initAudio === "function") initAudio();

    const rect = rCanvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * W;
    const cy = ((e.clientY - rect.top) / rect.height) * H;

    if (rm.phase !== "results" && cx >= W - 62 && cy <= 28) {
      closeReggae();
      return;
    }

    if (rm.phase === "results") {
      if (rm.resultsLockT > 0) return;
      // Tocca il pannello classifica a destra per cambiare nickname
      if (cx >= 248 && cy >= 56 && cy <= 232 && window.LEADERBOARD) {
        openRenameFromResults();
        return;
      }
      if (cx > W / 2) closeReggae();
      else resetMatch();
      return;
    }

    // Divide lo schermo in 4 zone verticali allineate alle corsie
    // Tutta l'area sotto la barra HUD è giocabile (senza zone morte laterali)
    if (cy > 30) {
      const idx = Math.max(0, Math.min(3, Math.floor((cx - TRACK_X) / LANE_W)));
      hitLane(idx);
    }
  });

  // Bottoni touch GameBoy (mobile)
  const bindTouchBtn = (selector, onDown) => {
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
    };
    el.addEventListener("pointerup", release, true);
    el.addEventListener("pointercancel", release, true);
    el.addEventListener("lostpointercapture", release, true);
    el.addEventListener("pointerleave", release, true);
  };

  bindTouchBtn('[data-action="left"]',  () => hitLane(0));
  bindTouchBtn('[data-action="down"]',  () => hitLane(1));
  bindTouchBtn('[data-action="up"]',    () => hitLane(2));
  bindTouchBtn('[data-action="right"]', () => hitLane(3));
  bindTouchBtn('[data-action="a"]', () => {
    if (rm.phase === "results" && rm.resultsLockT <= 0) resetMatch();
  });
  bindTouchBtn('[data-action="b"]', () => {
    if (rm.phase === "results" && rm.resultsLockT <= 0) closeReggae();
  });

  // 8. Update Logica
  function updateReggae(dt) {
    if (window.LEADERBOARD_TYPING) return;
    if (rm.beatPulse > 0) rm.beatPulse = Math.max(0, rm.beatPulse - dt * 3.2);
    if (rm.judgeT > 0) rm.judgeT = Math.max(0, rm.judgeT - dt);
    if (rm.resultsLockT > 0) rm.resultsLockT = Math.max(0, rm.resultsLockT - dt);

    for (let i = 0; i < 4; i++) {
      if (rm.laneFlash[i] > 0) rm.laneFlash[i] = Math.max(0, rm.laneFlash[i] - dt * 5.5);
      if (rm.laneHitGlow[i] > 0) rm.laneHitGlow[i] = Math.max(0, rm.laneHitGlow[i] - dt * 4.0);
    }

    for (let i = rm.particles.length - 1; i >= 0; i--) {
      const p = rm.particles[i];
      p.life -= dt;
      p.vy += 220 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) rm.particles.splice(i, 1);
    }
    for (let i = rm.floatingTexts.length - 1; i >= 0; i--) {
      const ft = rm.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 26 * dt;
      if (ft.life <= 0) rm.floatingTexts.splice(i, 1);
    }

    if (rm.phase === "results") return;

    rm.songTime += dt;

    // Battito reggae sincronizzato
    const beatIdx = Math.floor(rm.songTime / BEAT_SEC);
    if (beatIdx !== rm.lastBeatIdx) {
      rm.lastBeatIdx = beatIdx;
      rm.beatPulse = 1.0;
      playGrooveBeat(beatIdx);
    }

    // Controlla note mancate (passate oltre la finestra)
    for (const n of rm.notes) {
      if (!n.hit && !n.missed && rm.songTime - n.hitTime > 0.16) {
        n.missed = true;
        rm.misses++;
        rm.combo = 0;
        rm.vibes = Math.max(0, rm.vibes - 5);
        rm.judgeText = "MANCATO";
        rm.judgeColor = "#ef476f";
        rm.judgeT = 0.55;
      }
    }

    if (rm.songTime >= SONG_DURATION) {
      finishMatch();
    }
  }

  // 9. Rendering 16-bit della Festa Reggae a Casetta Riese
  function drawPartyBackground() {
    const vibeRatio = Math.max(0, Math.min(1, rm.vibes / 100));

    // Sfondo caldo Casetta Riese notturna
    rctx.fillStyle = "#140e18";
    rctx.fillRect(0, 0, W, H);

    // Riflettori Rasta (Verde, Giallo, Rosso) la cui intensità sale con le Vibes!
    const sway = Math.sin(rm.songTime * 1.9) * 35;
    const beamAlpha = 0.06 + vibeRatio * 0.13;
    const beams = [
      { x: 64, col: `rgba(6, 214, 160, ${beamAlpha.toFixed(3)})` },
      { x: 240, col: `rgba(255, 209, 102, ${(beamAlpha * 0.9).toFixed(3)})` },
      { x: 416, col: `rgba(239, 71, 111, ${beamAlpha.toFixed(3)})` }
    ];
    beams.forEach((b, i) => {
      const dir = i % 2 === 0 ? sway : -sway;
      rctx.fillStyle = b.col;
      rctx.beginPath();
      rctx.moveTo(b.x, 30);
      rctx.lineTo(b.x - 58 + dir, H);
      rctx.lineTo(b.x + 58 + dir, H);
      rctx.closePath();
      rctx.fill();
    });

    // Etichette stato festa sopra le due casse
    rctx.font = "bold 9px monospace";
    rctx.textAlign = "center";
    rctx.fillStyle = vibeRatio >= 0.8 ? "#06d6a0" : vibeRatio >= 0.45 ? "#ffd166" : "#ef476f";
    rctx.fillText(`VIBES ${Math.round(rm.vibes)}%`, 56, 43);
    const moodTxt = vibeRatio >= 0.85 ? "🔥 IRIE!!" : vibeRatio >= 0.55 ? "GOOD VIBES" : "SCALDA!";
    rctx.fillText(moodTxt, W - 56, 43);

    // Due torri Sound System (casse giganti) ai lati che pulsano!
    const pulse = rm.beatPulse * (2.5 + vibeRatio * 2.5);
    [14, W - 98].forEach((sx) => {
      rctx.fillStyle = "#2b1d14";
      rctx.fillRect(sx, 48, 84, 164);
      rctx.strokeStyle = "#ffd166";
      rctx.lineWidth = 2;
      rctx.strokeRect(sx, 48, 84, 164);

      [92, 164].forEach((wy) => {
        rctx.fillStyle = "#11111a";
        rctx.beginPath();
        rctx.arc(sx + 42, wy, 26 + pulse * 0.4, 0, Math.PI * 2);
        rctx.fill();
        rctx.strokeStyle = "#495057";
        rctx.lineWidth = 2;
        rctx.stroke();
        rctx.fillStyle = "#ffd166";
        rctx.beginPath();
        rctx.arc(sx + 42, wy, 9 + pulse * 0.6, 0, Math.PI * 2);
        rctx.fill();
      });

      // Bandierina Rasta in cima alla cassa
      rctx.fillStyle = "#06d6a0";
      rctx.fillRect(sx + 6, 54, 72, 4);
      rctx.fillStyle = "#ffd166";
      rctx.fillRect(sx + 6, 58, 72, 4);
      rctx.fillStyle = "#ef476f";
      rctx.fillRect(sx + 6, 62, 72, 4);
    });

    // Barre LED verticali IRIE VIBES (stile VU-meter da mixer, ai due lati della pista)
    const totalSegs = 16;
    const litSegs = Math.round((rm.vibes / 100) * totalSegs);
    const segH = 8;
    const segGap = 2;
    [101, 371].forEach((mx) => {
      rctx.fillStyle = "#0e0c16";
      rctx.fillRect(mx - 1, 48, 10, 164);
      rctx.strokeStyle = "#3a3248";
      rctx.lineWidth = 1;
      rctx.strokeRect(mx - 1, 48, 10, 164);

      for (let i = 0; i < totalSegs; i++) {
        const sy = 210 - (i + 1) * (segH + segGap);
        const isLit = i < litSegs;
        const col = i < 6 ? "#06d6a0" : i < 12 ? "#ffd166" : "#ef476f";
        rctx.fillStyle = isLit ? col : "#241f30";
        rctx.fillRect(mx, sy, 8, segH);
      }
    });

    // Amici della compagnia che ballano a tempo (più scatenati se le Vibes sono alte!)
    const dancers = Array.isArray(state.party) && state.party.length > 0
      ? state.party.slice(0, 4)
      : ["nick"];

    dancers.forEach((fid, idx) => {
      const sideX = idx % 2 === 0 ? 18 + Math.floor(idx / 2) * 44 : W - 92 + Math.floor(idx / 2) * 44;
      const bounce = (rm.beatPulse * 6 + Math.abs(Math.sin(rm.songTime * 5 + idx)) * 2) * (0.45 + vibeRatio * 0.75);
      const fy = 226 - bounce;

      rctx.save();
      rctx.translate(Math.round(sideX), Math.round(fy));
      rctx.scale(0.95, 0.95);
      if (typeof drawCharacter === "function") {
        if (fid === "nick") {
          drawCharacter(0, 0, "down", "#262b36", "#261f1b", false, 0, "messy_fringe", "nick", 0, rctx);
        } else if (typeof FRIENDS_DB !== "undefined" && FRIENDS_DB[fid]) {
          const fr = FRIENDS_DB[fid];
          drawCharacter(0, 0, "down", fr.shirtColor, fr.hairColor, false, 0, fr.hairStyle, fid, 0, rctx);
        }
      }
      rctx.restore();
    });
  }

  function drawHighwayAndNotes() {
    // Corsia centrale scura semitrasparente
    rctx.fillStyle = "rgba(12, 14, 24, 0.9)";
    rctx.fillRect(TRACK_X, 30, TRACK_W, H - 30);

    // Separatori corsie e flash pressione
    for (let i = 0; i < 4; i++) {
      const lx = TRACK_X + i * LANE_W;
      if (rm.laneFlash[i] > 0) {
        rctx.fillStyle = LANES[i].color;
        rctx.globalAlpha = rm.laneFlash[i] * 0.22;
        rctx.fillRect(lx, 30, LANE_W, H - 30);
        rctx.globalAlpha = 1;
      }
      rctx.fillStyle = "rgba(255,255,255,0.12)";
      rctx.fillRect(lx, 30, 1, H - 30);
    }
    rctx.strokeStyle = "#ffd166";
    rctx.lineWidth = 2;
    rctx.strokeRect(TRACK_X, 30, TRACK_W, H - 30);

    // Zona target in basso (i 4 pad cliccabili)
    rctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    rctx.fillRect(TRACK_X, HIT_Y - 14, TRACK_W, 28);

    for (let i = 0; i < 4; i++) {
      const cx = TRACK_X + i * LANE_W + LANE_W / 2;
      const lane = LANES[i];
      const glow = Math.max(rm.laneFlash[i], rm.laneHitGlow[i]);

      rctx.fillStyle = glow > 0.1 ? lane.color : lane.dark;
      rctx.fillRect(cx - 24, HIT_Y - 13, 48, 26);
      rctx.strokeStyle = glow > 0.1 ? "#ffffff" : lane.color;
      rctx.lineWidth = glow > 0.1 ? 2.5 : 1.5;
      rctx.strokeRect(cx - 24, HIT_Y - 13, 48, 26);

      rctx.fillStyle = glow > 0.1 ? "#11111e" : "#ffffff";
      rctx.font = "bold 15px monospace";
      rctx.textAlign = "center";
      rctx.fillText(lane.label, cx, HIT_Y + 5);
    }

    // Disegna le note in caduta (tempo di volo = 1.45s da SPAWN_Y a HIT_Y)
    const TRAVEL_TIME = 1.45;
    for (const n of rm.notes) {
      if (n.hit || n.missed) continue;
      const timeToHit = n.hitTime - rm.songTime;
      if (timeToHit > TRAVEL_TIME || timeToHit < -0.2) continue;

      const prog = 1 - timeToHit / TRAVEL_TIME;
      const ny = SPAWN_Y + prog * (HIT_Y - SPAWN_Y);
      const cx = TRACK_X + n.lane * LANE_W + LANE_W / 2;
      const lane = LANES[n.lane];

      // Nota stile vinile/tasto luminoso
      rctx.fillStyle = "#11111e";
      rctx.fillRect(cx - 23, Math.round(ny) - 10, 46, 20);
      rctx.fillStyle = lane.color;
      rctx.fillRect(cx - 21, Math.round(ny) - 8, 42, 16);
      rctx.fillStyle = "rgba(255,255,255,0.45)";
      rctx.fillRect(cx - 19, Math.round(ny) - 7, 38, 4);

      rctx.fillStyle = "#11111e";
      rctx.font = "bold 12px monospace";
      rctx.textAlign = "center";
      rctx.fillText(lane.label, cx, Math.round(ny) + 4);
    }

    // Giudizio centrale (PERFETTO! / BUONO! / MANCATO)
    if (rm.judgeT > 0) {
      rctx.save();
      rctx.globalAlpha = Math.min(1, rm.judgeT * 2.2);
      rctx.font = "bold 16px monospace";
      rctx.textAlign = "center";
      rctx.fillStyle = "#11111e";
      rctx.fillText(rm.judgeText, W / 2 + 2, 134);
      rctx.fillStyle = rm.judgeColor;
      rctx.fillText(rm.judgeText, W / 2, 132);
      rctx.restore();
    }
  }

  function drawHud() {
    rctx.fillStyle = "rgba(12, 10, 18, 0.92)";
    rctx.fillRect(0, 0, W, 30);
    // Striscia Rasta sotto la barra HUD
    rctx.fillStyle = "#06d6a0";
    rctx.fillRect(0, 29, W / 3, 2);
    rctx.fillStyle = "#ffd166";
    rctx.fillRect(W / 3, 29, W / 3, 2);
    rctx.fillStyle = "#ef476f";
    rctx.fillRect((W / 3) * 2, 29, W / 3, 2);

    rctx.font = "bold 12px monospace";
    rctx.textAlign = "left";
    rctx.fillStyle = "#ffd166";
    rctx.fillText(`PUNTI: ${rm.score}`, 10, 19);

    const rem = Math.max(0, SONG_DURATION - rm.songTime);
    rctx.textAlign = "center";
    rctx.fillStyle = "#ffffff";
    rctx.fillText(`🎵 ${rem.toFixed(1)}s`, W / 2 - 18, 19);

    const mult = getMultiplier();
    rctx.font = "bold 11px monospace";
    rctx.fillStyle = mult >= 4 ? "#06d6a0" : mult >= 2 ? "#ffd166" : "#cbd5e1";
    rctx.fillText(mult > 1 ? `COMBO ${rm.combo} (x${mult})` : `COMBO: ${rm.combo}`, W - 122, 19);

    // Bottone ESCI
    rctx.fillStyle = "#ef476f";
    rctx.fillRect(W - 58, 5, 50, 20);
    rctx.strokeStyle = "#ffffff";
    rctx.lineWidth = 1;
    rctx.strokeRect(W - 58, 5, 50, 20);
    rctx.fillStyle = "#ffffff";
    rctx.font = "bold 10px monospace";
    rctx.textAlign = "center";
    rctx.fillText("ESCI", W - 33, 18);

    // Suggerimento comandi in fondo
    rctx.fillStyle = "rgba(12, 10, 18, 0.85)";
    rctx.fillRect(TRACK_X, H - 20, TRACK_W, 18);
    rctx.font = "bold 9px monospace";
    rctx.fillStyle = "#e2e8f0";
    rctx.textAlign = "center";
    rctx.fillText("PREMI ← ↓ ↑ → (O TOCCA I PAD) A TEMPO!", W / 2, H - 8);
  }

  function drawResultsOverlay() {
    rctx.fillStyle = "rgba(10, 8, 16, 0.88)";
    rctx.fillRect(0, 0, W, H);

    const bx = 14, by = 22, bw = W - 28, bh = H - 44;
    rctx.fillStyle = "#181424";
    rctx.fillRect(bx, by, bw, bh);
    rctx.strokeStyle = "#06d6a0";
    rctx.lineWidth = 3;
    rctx.strokeRect(bx, by, bw, bh);

    rctx.textAlign = "center";
    rctx.font = "bold 16px monospace";
    rctx.fillStyle = "#ffd166";
    rctx.fillText("FINE DJ SET • CASETTA RIESE", W / 2, by + 24);

    // Colonna sinistra: statistiche partita
    const leftW = 212;
    if (rm.isNewRecord) {
      rctx.font = "bold 10.5px monospace";
      rctx.fillStyle = "#06d6a0";
      rctx.fillText("★ NUOVO RECORD IN CONSOLLE! ★", bx + 12 + leftW / 2, by + 42);
    }

    const tot = rm.perfects + rm.goods + rm.misses;
    const acc = tot > 0 ? Math.round(((rm.perfects + rm.goods) / tot) * 100) : 0;
    const rows = [
      ["PUNTEGGIO", `${rm.score} PT`],
      ["PERF / BUONI", `${rm.perfects}/${rm.goods} (${acc}%)`],
      ["MANCATE", `${rm.misses}`],
      ["COMBO MAX", `${rm.bestCombo}`],
      ["TUO RECORD", `${Math.max(rm.prevBest, rm.score)} PT`]
    ];

    rctx.font = "bold 11px monospace";
    rows.forEach(([k, v], idx) => {
      const ry = by + 64 + idx * 21;
      rctx.textAlign = "left";
      rctx.fillStyle = "#cbd5e1";
      rctx.fillText(k, bx + 14, ry);
      rctx.textAlign = "right";
      rctx.fillStyle = idx === 0 ? "#ffd166" : "#ffffff";
      rctx.fillText(v, bx + 14 + leftW, ry);
    });

    if (rm.wonPrizeNow) {
      rctx.textAlign = "center";
      rctx.font = "bold 10px monospace";
      rctx.fillStyle = "#06d6a0";
      rctx.fillText("💿 SBLOCCATO: VINILE DUB!", bx + 12 + leftW / 2, by + bh - 38);
    }

    // Colonna destra: Classifica Amici live
    if (window.LEADERBOARD) {
      LEADERBOARD.drawSideBoard(rctx, "reggae", bx + 236, by + 36, 204, bh - 72);
    }

    // Pulsanti in fondo
    rctx.fillStyle = "#06d6a0";
    rctx.fillRect(bx + 16, by + bh - 28, 196, 20);
    rctx.fillStyle = "#ef476f";
    rctx.fillRect(bx + bw - 212, by + bh - 28, 196, 20);

    rctx.textAlign = "center";
    rctx.font = "bold 10px monospace";
    rctx.fillStyle = "#11111e";
    rctx.fillText("A / SPAZIO: RIGIOCA", bx + 114, by + bh - 15);
    rctx.fillStyle = "#ffffff";
    rctx.fillText("B / ESC: ESCI", bx + bw - 114, by + bh - 15);
  }

  function renderReggae() {
    drawPartyBackground();
    drawHighwayAndNotes();

    rm.particles.forEach((p) => {
      rctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      rctx.fillStyle = p.color;
      rctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    rctx.globalAlpha = 1;

    rm.floatingTexts.forEach((ft) => {
      rctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      rctx.font = "bold 12px monospace";
      rctx.textAlign = "center";
      rctx.fillStyle = "#11111e";
      rctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      rctx.fillStyle = ft.color;
      rctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    });
    rctx.globalAlpha = 1;

    drawHud();
    if (rCanvas.dataset.phase !== rm.phase) rCanvas.dataset.phase = rm.phase;
    if (rm.phase === "results") drawResultsOverlay();
  }

  function loop(ts) {
    if (!active) return;
    const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
    lastTs = ts;
    updateReggae(dt);
    renderReggae();
    rafId = requestAnimationFrame(loop);
  }

  window.REGGAE_MINIGAME = {
    open: openReggae,
    close: closeReggae,
    isActive: () => active
  };
})();
