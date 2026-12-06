// ==========================================
// EXTRA/SECONDARIE.JS - Easter Egg & Contatore Segreti (X/5)
// 1) Finto Incontro Pokémon nell'erba alta di Vallà (15 passi consecutivi)
// 2) Blue Screen of Death sul PC di Pippo (solo dopo averlo reclutato)
// 3) Il Don in Chiesa di Vallà (dialogo trappola: premi NO 7 volte di fila)
// 4) Il Rave a Villa di Cenere (Riese: bussa 3 volte alla porta)
// 5) La Mappa del Tesoro di Face (Casa di Face -> X vicino all'Oasi di Vedelago)
// ==========================================
(function () {
  if (!window.EXTRA || typeof MAPS === "undefined") return;

  // ----------------------------------------
  // 0. CONTATORE SEGRETI (X/5) & TOAST VIOLA
  //    (Completamente indipendente dal 100% di ui_plus.js)
  // ----------------------------------------
  const TOTAL_SECRETS = 5;

  (function injectSecretToastStyle() {
    if (document.getElementById("secondarie-toast-style")) return;
    const style = document.createElement("style");
    style.id = "secondarie-toast-style";
    style.textContent =
      "#game-toast.toast-purple {" +
        "border-color: #c77dff;" +
        "color: #f3e8ff;" +
        "background: rgba(24, 12, 42, 0.96);" +
        "box-shadow: 0 4px 16px rgba(157, 78, 221, 0.45);" +
      "}";
    document.head.appendChild(style);
  })();

  function getFoundSecretsCount() {
    if (typeof state === "undefined" || !state.flags) return 0;
    return Object.keys(state.flags).filter(
      (k) => k.startsWith("ee_secret_") && Boolean(state.flags[k])
    ).length;
  }

  function unlockSecret(secretId) {
    const flagKey = `ee_secret_${secretId}`;
    if (g.getFlag(flagKey)) return false;

    g.setFlag(flagKey, true);
    const count = getFoundSecretsCount();
    const isAll = count >= TOTAL_SECRETS;
    const msg = isAll
      ? `Tutti i segreti (${count}/${TOTAL_SECRETS})! Trofeo a Casa di Nick!`
      : `Segreto scoperto (${count}/${TOTAL_SECRETS})!`;

    if (window.UI_PLUS && typeof UI_PLUS.toast === "function") {
      UI_PLUS.toast(msg, { icon: isAll ? "👑" : "🕵️", tone: "purple", duration: isAll ? 3800 : 3100 });
    } else if (window.EXTRA && typeof EXTRA.toast === "function") {
      EXTRA.toast(msg, { icon: isAll ? "👑" : "🕵️", tone: "purple", duration: isAll ? 3800 : 3100 });
    }
    return true;
  }

  // ----------------------------------------
  // HELPER AUDIO SICURO (rispetta sempre il tasto Muto)
  // ----------------------------------------
  function playToneSafe(freq, duration = 0.06, type = "square", volume = 0.045) {
    if (window.AUDIO_MUTED) return;
    if (typeof playBeep === "function") {
      playBeep(freq, duration, type, volume);
    }
  }

  function scheduleJingle(notes, stepMs, type = "square", volume = 0.045, timerBag = []) {
    notes.forEach((freq, i) => {
      if (!freq) return;
      const id = setTimeout(() => {
        playToneSafe(freq, (stepMs / 1000) * 0.92, type, volume);
      }, i * stepMs);
      timerBag.push(id);
    });
  }

  function clearTimerBag(bag) {
    while (bag.length > 0) clearTimeout(bag.pop());
  }

  function playTechnoKick(accent = 1.0) {
    if (window.AUDIO_MUTED || typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);

      gain.gain.setValueAtTime(0.18 * accent, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch (e) {}
  }

  function playTechnoHat(vol = 0.04) {
    if (window.AUDIO_MUTED || typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") return;
    try {
      const dur = 0.045;
      const len = Math.floor(audioCtx.sampleRate * dur);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;

      const hp = audioCtx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(6500, audioCtx.currentTime);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
    } catch (e) {}
  }

  // ==========================================
  // EASTER EGG 1: FINTO INCONTRO POKÉMON NELL'ERBA ALTA
  // ==========================================
  function startFakePokemonEncounter() {
    const overlay = EXTRA.createOverlay("pokemonEasterEgg", 28);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
    let phase = "flash";
    let phaseT = 0;
    let charIdx = 0;
    let charTimer = 0;
    let canClose = false;
    const timers = [];

    const TENSE_TEXT = "Un Pokémon selvatico appare!!";
    const REVEAL_TEXT = "I Pokémon non esistono, mi dispiace Nick.";

    const extraKeys = { close: false };

    function onKeyDown(e) {
      if (closed) return;
      if (["Space", "Enter", "KeyZ", "KeyX", "KeyB", "Escape"].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && canClose) extraKeys.close = true;
      }
    }
    window.addEventListener("keydown", onKeyDown, true);

    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed) return;
      e.preventDefault();
      if (canClose) extraKeys.close = true;
    });

    function closeEncounter() {
      if (closed) return;
      closed = true;
      clearTimerBag(timers);
      window.removeEventListener("keydown", onKeyDown, true);
      g.setFlag("ee_pokemon_seen", true);
      playToneSafe(440, 0.05, "triangle", 0.04);
      overlay.close();
      unlockSecret("pokemon");
    }

    scheduleJingle(
      [
        587, 622, 587, 622, 698, 740, 784, 880,
        988, 880, 988, 1046, 1175, 1046, 988, 880,
        784, 880, 988, 1046, 1175, 1318, 1175, 1046
      ],
      82,
      "square",
      0.04,
      timers
    );

    const poofPuffs = Array.from({ length: 12 }, (_, i) => ({
      ang: (Math.PI * 2 * i) / 12,
      spd: 28 + (i % 3) * 14,
      r: 5 + (i % 2) * 3
    }));

    function drawBattleBox(text, showArrow) {
      const bx = 8;
      const by = H - 72;
      const bw = W - 16;
      const bh = 64;

      oc.fillStyle = "#1d2633";
      oc.fillRect(bx, by, bw, bh);
      oc.strokeStyle = "#f4a261";
      oc.lineWidth = 3;
      oc.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);

      oc.fillStyle = "#2b3a4a";
      oc.fillRect(bx + 5, by + 5, bw - 10, bh - 10);
      oc.strokeStyle = "#e9ecef";
      oc.lineWidth = 1.5;
      oc.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);

      oc.font = "bold 13px monospace";
      oc.textAlign = "left";
      const words = text.split(" ");
      const lines = [];
      let cur = "";
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (oc.measureText(test).width > bw - 42 && cur) {
          lines.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);

      lines.slice(0, 2).forEach((ln, idx) => {
        const ly = by + 29 + idx * 20;
        oc.fillStyle = "#101620";
        oc.fillText(ln, bx + 19, ly + 1);
        oc.fillStyle = "#ffffff";
        oc.fillText(ln, bx + 18, ly);
      });

      if (showArrow && Math.floor(Date.now() / 320) % 2 === 0) {
        oc.fillStyle = "#ef476f";
        oc.font = "bold 12px monospace";
        oc.textAlign = "right";
        oc.fillText("▼", bx + bw - 16, by + bh - 14);
      }
    }

    function drawEnemyHud(x, y, alpha = 1) {
      oc.save();
      oc.globalAlpha = alpha;
      oc.fillStyle = "#1d2633";
      oc.fillRect(x, y, 168, 42);
      oc.fillStyle = "#f8f5e6";
      oc.fillRect(x + 2, y + 2, 164, 38);
      oc.strokeStyle = "#344e41";
      oc.lineWidth = 2;
      oc.strokeRect(x + 2, y + 2, 164, 38);

      oc.fillStyle = "#1d1e2c";
      oc.font = "bold 11px monospace";
      oc.textAlign = "left";
      oc.fillText("???", x + 10, y + 16);
      oc.textAlign = "right";
      oc.fillText("Lv??", x + 158, y + 16);

      oc.fillStyle = "#2b2d42";
      oc.fillRect(x + 36, y + 24, 120, 8);
      oc.fillStyle = "#ffd166";
      oc.font = "bold 8px monospace";
      oc.textAlign = "left";
      oc.fillText("HP", x + 18, y + 31);
      oc.fillStyle = "#06d6a0";
      oc.fillRect(x + 38, y + 26, 116, 4);
      oc.restore();
    }

    function drawPlayerHud(x, y) {
      oc.fillStyle = "#1d2633";
      oc.fillRect(x, y, 174, 48);
      oc.fillStyle = "#f8f5e6";
      oc.fillRect(x + 2, y + 2, 170, 44);
      oc.strokeStyle = "#344e41";
      oc.lineWidth = 2;
      oc.strokeRect(x + 2, y + 2, 170, 44);

      oc.fillStyle = "#1d1e2c";
      oc.font = "bold 11px monospace";
      oc.textAlign = "left";
      oc.fillText("NICK", x + 10, y + 16);
      oc.textAlign = "right";
      oc.fillText("Lv20", x + 164, y + 16);

      oc.fillStyle = "#2b2d42";
      oc.fillRect(x + 36, y + 23, 126, 8);
      oc.fillStyle = "#ffd166";
      oc.font = "bold 8px monospace";
      oc.textAlign = "left";
      oc.fillText("HP", x + 18, y + 30);
      oc.fillStyle = "#06d6a0";
      oc.fillRect(x + 38, y + 25, 122, 4);

      oc.fillStyle = "#1d1e2c";
      oc.font = "bold 9px monospace";
      oc.textAlign = "right";
      oc.fillText("100/100", x + 162, y + 41);
    }

    function drawMysterySilhouette(cx, cy, now) {
      const bob = Math.sin(now / 150) * 2.5;
      const y = cy + bob;

      oc.fillStyle = "rgba(0, 0, 0, 0.25)";
      oc.beginPath();
      oc.ellipse(cx, cy + 28, 28, 7, 0, 0, Math.PI * 2);
      oc.fill();

      oc.fillStyle = "#121622";
      oc.beginPath();
      oc.ellipse(cx, y + 6, 20, 22, 0, 0, Math.PI * 2);
      oc.fill();
      oc.beginPath();
      oc.arc(cx - 2, y - 16, 15, 0, Math.PI * 2);
      oc.fill();
      oc.beginPath();
      oc.moveTo(cx - 12, y - 24);
      oc.lineTo(cx - 26, y - 48);
      oc.lineTo(cx - 4, y - 28);
      oc.closePath();
      oc.fill();
      oc.beginPath();
      oc.moveTo(cx + 4, y - 26);
      oc.lineTo(cx + 22, y - 46);
      oc.lineTo(cx + 12, y - 20);
      oc.closePath();
      oc.fill();
      oc.beginPath();
      oc.moveTo(cx + 16, y + 12);
      oc.lineTo(cx + 34, y - 2);
      oc.lineTo(cx + 26, y - 4);
      oc.lineTo(cx + 42, y - 22);
      oc.lineTo(cx + 31, y - 18);
      oc.lineTo(cx + 20, y + 4);
      oc.closePath();
      oc.fill();

      oc.fillStyle = "#ffd166";
      oc.fillRect(cx - 9, y - 19, 4, 3);
      oc.fillRect(cx + 2, y - 19, 4, 3);
    }

    function drawBattleArena(slideP, now) {
      const bg = oc.createLinearGradient(0, 0, 0, H - 70);
      bg.addColorStop(0, "#d8f3dc");
      bg.addColorStop(0.55, "#f1faee");
      bg.addColorStop(1, "#b7e4c7");
      oc.fillStyle = bg;
      oc.fillRect(0, 0, W, H);

      oc.fillStyle = "rgba(82, 183, 136, 0.14)";
      for (let ry = 8; ry < H - 72; ry += 12) {
        oc.fillRect(0, ry, W, 3);
      }

      const enemyPlatX = Math.round(-120 + slideP * (352 + 120));
      const enemyPlatY = 104;
      oc.fillStyle = "#52b788";
      oc.beginPath();
      oc.ellipse(enemyPlatX, enemyPlatY, 74, 20, 0, 0, Math.PI * 2);
      oc.fill();
      oc.fillStyle = "#95d5b2";
      oc.beginPath();
      oc.ellipse(enemyPlatX, enemyPlatY - 2, 62, 14, 0, 0, Math.PI * 2);
      oc.fill();

      const playerPlatX = Math.round(W + 120 - slideP * (W + 120 - 122));
      const playerPlatY = 206;
      oc.fillStyle = "#40916c";
      oc.beginPath();
      oc.ellipse(playerPlatX, playerPlatY, 86, 22, 0, 0, Math.PI * 2);
      oc.fill();
      oc.fillStyle = "#74c69d";
      oc.beginPath();
      oc.ellipse(playerPlatX, playerPlatY - 2, 74, 15, 0, 0, Math.PI * 2);
      oc.fill();

      if (phase === "slide" || phase === "tense") {
        drawMysterySilhouette(enemyPlatX, enemyPlatY - 24, now);
      } else if (phase === "poof") {
        const p = Math.min(1, phaseT / 0.5);
        poofPuffs.forEach((pf) => {
          const px = enemyPlatX + Math.cos(pf.ang) * pf.spd * p;
          const py = enemyPlatY - 20 + Math.sin(pf.ang) * pf.spd * p;
          oc.fillStyle = `rgba(255, 255, 255, ${1 - p})`;
          oc.beginPath();
          oc.arc(px, py, pf.r * (1 - p * 0.4), 0, Math.PI * 2);
          oc.fill();
        });
      }

      if (typeof drawCharacter === "function") {
        oc.save();
        oc.imageSmoothingEnabled = false;
        oc.translate(Math.round(playerPlatX - 36), Math.round(playerPlatY - 64));
        oc.scale(2.25, 2.25);
        drawCharacter(0, 0, "up", "#262b36", "#261f1b", false, 0, "messy_fringe", "nick", 0, oc);
        oc.restore();
      }

      if (phase === "reveal") {
        const bx = playerPlatX + 26;
        const by = playerPlatY - 66;
        oc.fillStyle = "#ffffff";
        oc.fillRect(bx, by, 30, 16);
        oc.strokeStyle = "#1d1e2c";
        oc.lineWidth = 1.5;
        oc.strokeRect(bx, by, 30, 16);
        oc.fillStyle = "#1d1e2c";
        oc.font = "bold 11px monospace";
        oc.textAlign = "center";
        oc.fillText("...", bx + 15, by + 11);
      }

      if (phase === "slide" || phase === "tense") {
        drawEnemyHud(Math.round(-180 + slideP * 198), 16, 1);
      } else if (phase === "poof") {
        const drop = phaseT * 90;
        drawEnemyHud(18, Math.round(16 + drop), Math.max(0, 1 - phaseT * 2.4));
      }

      drawPlayerHud(Math.round(W + 10 - slideP * 196), 156);
    }

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      phaseT += dt;

      const justA = overlay.justPressed("a");
      const justB = overlay.justPressed("b");

      if (phase === "flash" && phaseT >= 0.55) {
        phase = "wipe";
        phaseT = 0;
      } else if (phase === "wipe" && phaseT >= 0.8) {
        phase = "slide";
        phaseT = 0;
      } else if (phase === "slide" && phaseT >= 1.0) {
        phase = "tense";
        phaseT = 0;
        charIdx = 0;
        charTimer = 0;
      } else if (phase === "tense") {
        charTimer += dt;
        while (charTimer >= 0.025 && charIdx < TENSE_TEXT.length) {
          charTimer -= 0.025;
          charIdx++;
        }
        if (phaseT >= 1.55) {
          phase = "poof";
          phaseT = 0;
          clearTimerBag(timers);
          scheduleJingle([392, 370, 349, 277], 165, "triangle", 0.055, timers);
        }
      } else if (phase === "poof" && phaseT >= 0.55) {
        phase = "reveal";
        phaseT = 0;
        charIdx = 0;
        charTimer = 0;
      } else if (phase === "reveal") {
        charTimer += dt;
        while (charTimer >= 0.03 && charIdx < REVEAL_TEXT.length) {
          charTimer -= 0.03;
          charIdx++;
        }
        if (charIdx >= REVEAL_TEXT.length && phaseT > 0.35) {
          canClose = true;
        }
        if (canClose && (justA || justB || extraKeys.close)) {
          closeEncounter();
          return;
        }
      }

      overlay.endFrame();
      extraKeys.close = false;

      oc.clearRect(0, 0, W, H);

      if (phase === "flash") {
        const step = Math.floor(phaseT / 0.09);
        oc.fillStyle = step % 2 === 0 ? "rgba(255, 255, 255, 0.9)" : "rgba(10, 10, 18, 0.65)";
        oc.fillRect(0, 0, W, H);
      } else if (phase === "wipe") {
        const p = Math.min(1, phaseT / 0.72);
        const stripes = 12;
        const sh = Math.ceil(H / stripes);
        oc.fillStyle = "#080810";
        for (let i = 0; i < stripes; i++) {
          const w = Math.ceil(W * p);
          if (i % 2 === 0) oc.fillRect(0, i * sh, w, sh);
          else oc.fillRect(W - w, i * sh, w, sh);
        }
      } else {
        const slideP = phase === "slide" ? Math.min(1, phaseT / 0.85) : 1;
        const ease = 1 - Math.pow(1 - slideP, 3);
        drawBattleArena(ease, ts);

        if (phase === "slide") drawBattleBox("", false);
        else if (phase === "tense") drawBattleBox(TENSE_TEXT.slice(0, charIdx), false);
        else if (phase === "poof") drawBattleBox("...", false);
        else if (phase === "reveal") drawBattleBox(REVEAL_TEXT.slice(0, charIdx), canClose);
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  // 15 passi consecutivi nell'erba alta 'E' su Vallà
  (function installTallGrassWatcher() {
    if (!window.VISUALS || typeof VISUALS.update !== "function") return;

    let lastMapId = null;
    let lastX = null;
    let lastY = null;
    let grassSteps = 0;

    const origUpdate = VISUALS.update;
    VISUALS.update = function (dt, map) {
      origUpdate.call(this, dt, map);

      if (!map || !gameStarted || dialogue.active || menuOpen || transition.active || player.isMoving) {
        return;
      }

      if (lastMapId !== map.id) {
        lastMapId = map.id;
        lastX = state.x;
        lastY = state.y;
        grassSteps = 0;
        return;
      }

      if (state.x !== lastX || state.y !== lastY) {
        lastX = state.x;
        lastY = state.y;

        if (
          map.id === "valla" &&
          !g.getFlag("ee_pokemon_seen") &&
          typeof tileAt === "function" &&
          tileAt(map, state.x, state.y) === "E"
        ) {
          grassSteps++;
          if (grassSteps >= 15) {
            grassSteps = 0;
            startFakePokemonEncounter();
          }
        } else {
          grassSteps = 0;
        }
      }
    };
  })();

  // ==========================================
  // EASTER EGG 2: BLUE SCREEN SUL PC DI PIPPO (SOLO DOPO AVERLO RECLUTATO)
  // ==========================================
  function startPippoBsod(game) {
    const overlay = EXTRA.createOverlay("pippoBsodOverlay", 30);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
    let t = 0;
    let rebootChimePlayed = false;
    const timers = [];

    const extraKeys = { skip: false };

    function onKeyDown(e) {
      if (closed) return;
      if (["Space", "Enter", "KeyZ", "KeyX", "KeyB", "Escape"].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && t >= 4.2) extraKeys.skip = true;
      }
    }
    window.addEventListener("keydown", onKeyDown, true);

    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed) return;
      e.preventDefault();
      if (t >= 4.2) extraKeys.skip = true;
    });

    function finishBsod() {
      if (closed) return;
      closed = true;
      clearTimerBag(timers);
      window.removeEventListener("keydown", onKeyDown, true);
      const firstTime = !game.getFlag("ee_pippo_pc_crashed");
      game.setFlag("ee_pippo_pc_crashed", true);
      overlay.close();
      unlockSecret("pippo_bsod");

      game.say("PIPPO", firstTime
        ? [
            "NICK MA CHE COMBINI?! Hai appena fatto crashare tutta Vallà!!",
            "Meno male che avevo fatto `git commit` cinque minuti fa... giù le mani dalla mia tastiera!!"
          ]
        : [
            "Ancora?! Se mi cancelli di nuovo `data.js` ti tolgo la casa dalla mappa, giuro!"
          ]
      );
    }

    scheduleJingle([140, 95, 210, 82, 110], 75, "sawtooth", 0.05, timers);

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      t += dt;

      const justA = overlay.justPressed("a");
      const justB = overlay.justPressed("b");
      overlay.endFrame();

      if (t >= 4.35 && !rebootChimePlayed) {
        rebootChimePlayed = true;
        scheduleJingle([523, 659, 784], 90, "triangle", 0.045, timers);
      }

      if (t >= 5.15 || (t >= 4.2 && (justA || justB || extraKeys.skip))) {
        finishBsod();
        return;
      }
      extraKeys.skip = false;

      if (t < 0.55) {
        oc.fillStyle = "#0b0e18";
        oc.fillRect(0, 0, W, H);
        const colors = ["#00f5d4", "#ff006e", "#ffd166", "#3a86ff", "#ffffff"];
        for (let i = 0; i < 18; i++) {
          oc.fillStyle = colors[(i + Math.floor(t * 40)) % colors.length];
          oc.fillRect(
            Math.random() * W * 0.4,
            (i * 17 + Math.floor(t * 160)) % H,
            80 + Math.random() * 260,
            4 + (i % 4) * 3
          );
        }
      } else if (t < 4.3) {
        oc.fillStyle = "#0058cc";
        oc.fillRect(0, 0, W, H);

        oc.fillStyle = "rgba(0, 0, 0, 0.08)";
        for (let y = 0; y < H; y += 4) oc.fillRect(0, y, W, 1);

        oc.fillStyle = "#ffffff";
        oc.font = "bold 46px monospace";
        oc.textAlign = "left";
        oc.fillText(":(", 24, 62);

        oc.font = "bold 13px monospace";
        oc.fillText("ERRORE CRITICO — VALLÀ_OS HA SMESSO DI FUNZIONARE", 24, 92);

        oc.font = "bold 10.5px monospace";
        oc.fillStyle = "#dbeafe";
        oc.fillText("Qualcuno ha toccato il codice sorgente su Visual Studio Code.", 24, 114);
        oc.fillText("Raccolta dati dell'errore e ripristino backup di Pippo...", 24, 130);

        const pct = Math.min(100, Math.floor(((t - 0.55) / 3.4) * 100));
        oc.fillStyle = "#ffd166";
        oc.font = "bold 12px monospace";
        oc.fillText(`${pct}% completato`, 24, 156);

        oc.fillStyle = "rgba(0, 0, 0, 0.35)";
        oc.fillRect(24, 165, 220, 10);
        oc.fillStyle = "#ffffff";
        oc.fillRect(24, 165, Math.round(220 * (pct / 100)), 10);

        const qx = 24;
        const qy = 194;
        oc.fillStyle = "#ffffff";
        oc.fillRect(qx, qy, 58, 58);
        oc.fillStyle = "#0058cc";
        for (let r = 0; r < 9; r++) {
          for (let c = 0; c < 9; c++) {
            const isCorner = (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
            if (isCorner || ((r * 7 + c * 13) % 3 === 0)) {
              oc.fillRect(qx + 4 + c * 5.5, qy + 4 + r * 5.5, 4.5, 4.5);
            }
          }
        }

        oc.fillStyle = "#e0f2fe";
        oc.font = "bold 9.5px monospace";
        oc.fillText("STOP CODE: NICK_HA_ROTTO_IL_GIOCO", 96, 208);
        oc.fillText("FILE: extra/valla_universe.js (riga 404)", 96, 224);
        oc.fillText("CAUSA: SyntaxError - parentesi '}' eliminata", 96, 240);
        oc.fillStyle = "#93c5fd";
        oc.fillText("Ripristino automatico tramite git checkout...", 96, 256);
      } else {
        oc.fillStyle = "#0b0e18";
        oc.fillRect(0, 0, W, H);
        oc.strokeStyle = "#06d6a0";
        oc.lineWidth = 2;
        oc.strokeRect(74, 104, W - 148, 76);

        oc.textAlign = "center";
        oc.fillStyle = "#06d6a0";
        oc.font = "bold 14px monospace";
        oc.fillText("✓ RIPRISTINO COMPLETATO", W / 2, 134);
        oc.fillStyle = "#f4f4f8";
        oc.font = "bold 10.5px monospace";
        oc.fillText("Mappa di Vallà salvata in extremis!", W / 2, 158);
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  [6, 7].forEach((cx) => {
    const ent = EXTRA.getEntity("casa_pippo", `pc_pippo_${cx}`);
    if (!ent) return;
    const origInteract = ent.interact;

    ent.interact = (game) => {
      if (!game.hasFriend("pippo")) {
        if (typeof origInteract === "function") origInteract(game);
        return;
      }

      if (!game.getFlag("ee_pippo_pc_crashed")) {
        game.say("PC DI PIPPO", [
          "Sullo schermo è aperto Visual Studio Code con tutto il codice di THE GAME...",
          "Nick: «Mmmh, e questa parentesi graffa qui a cosa serve?» *CLIC*"
        ], () => startPippoBsod(game));
        return;
      }

      game.ask("PC DI PIPPO", "Visual Studio Code è di nuovo aperto. Pippo ti guarda malissimo... vuoi premere un altro tasto a caso?", [
        {
          text: "Sì, tocco il codice! (Crash)",
          action: () => startPippoBsod(game)
        },
        {
          text: "Meglio di no...",
          action: () => game.say("PIPPO", ["Bravo Nick, mani in tasca che stavolta non ho fatto il backup!"])
        }
      ]);
    };
  });

  // ==========================================
  // EASTER EGG 3: IL DON IN CHIESA DI VALLÀ (7 "NO" DI FILA)
  // ==========================================
  function startDonTrapOverlay(game) {
    const overlay = EXTRA.createOverlay("donTrapOverlay", 29);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
    let openTime = 0;
    let noCount = 0;
    let selected = 0;
    let shakeT = 0;
    let flashT = 0;
    let flashCol = "#ffffff";
    let noBroken = false;
    let breakTimer = 0;

    const STAGES = [
      {
        donMsg: "Rispondi pure con sincerità davanti all'altare...",
        yes: { x: 66,  y: 168, w: 164, h: 42, label: "SÌ, LO GIURO!" },
        no:  { x: 250, y: 168, w: 164, h: 42, label: "NO" }
      },
      {
        donMsg: "Eh?! Hai premuto male figliolo, riprova!",
        yes: { x: 66,  y: 170, w: 168, h: 44, label: "SÌ, LO GIURO!" },
        no:  { x: 300, y: 138, w: 130, h: 34, label: "NO" }
      },
      {
        donMsg: "Guarda che l'Altare ti sente... sei proprio sicuro?",
        yes: { x: 230, y: 158, w: 196, h: 48, label: "SÌ, PROMETTO!" },
        no:  { x: 48,  y: 202, w: 116, h: 32, label: "NO" }
      },
      {
        donMsg: "Occhio a dove metti il dito, Nick!",
        yes: { x: 46,  y: 152, w: 204, h: 52, label: "SÌ, DA BRAVO!" },
        no:  { x: 332, y: 198, w: 104, h: 30, label: "NO!" }
      },
      {
        donMsg: "Ma sei testardo forte eh! Guarda quanto è bello il SÌ!",
        yes: { x: 120, y: 174, w: 250, h: 56, label: "★ SÌ, LO GIURO! ★" },
        no:  { x: 44,  y: 136, w: 94,  h: 28, label: "NO!!" }
      },
      {
        donMsg: "Un altro NO e chiamo tutta Vallà a farti la predica!",
        yes: { x: 70,  y: 172, w: 270, h: 58, label: "★ SÌ ASSOLUTO! ★" },
        no:  { x: 318, y: 136, w: 116, h: 28, label: "NO (forse sì?)" }
      },
      {
        donMsg: "Basta, hai vinto per sfinimento... se premi ancora mollo!",
        yes: { x: 46,  y: 150, w: 268, h: 66, label: "★ SÌ, ULTIMA CHANCE! ★" },
        no:  { x: 342, y: 206, w: 94,  h: 28, label: "NO..." }
      }
    ];

    const extraKeys = { back: false };

    function onKeyDown(e) {
      if (closed) return;
      if (["Escape", "KeyB", "KeyX", "Backspace"].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && openTime > 0.22 && !noBroken) extraKeys.back = true;
      }
    }
    window.addEventListener("keydown", onKeyDown, true);

    function closeDon(result) {
      if (closed) return;
      closed = true;
      window.removeEventListener("keydown", onKeyDown, true);
      overlay.close();

      if (result === "no_secret") {
        unlockSecret("don");
        game.say("IL DON", [
          "SETTE VOLTE DI FILA?! Ma neanche un mulo ha questa testardaggine, figliolo!!",
          "Sai cosa ti dico? Almeno sei stato spudoratamente sincero davanti all'altare... va' pure, peccatore incallito!"
        ]);
      } else if (result === "yes") {
        EXTRA.playSuccess();
        game.say("IL DON", [
          "Bravo figliolo! Lo sapevo che in fondo sei un bravissimo ragazzo.",
          "Va' in pace, Nick... e fai un tiro da tre anche per me al campetto!"
        ]);
      } else {
        game.say("IL DON", [
          "Ehi, dove scappi?! Torna qui davanti all'altare quando avrai il coraggio di rispondere!"
        ]);
      }
    }

    function triggerYes() {
      if (noBroken) return;
      playToneSafe(660, 0.08, "triangle", 0.05);
      closeDon("yes");
    }

    function triggerNo() {
      if (noBroken) return;

      if (noCount < 6) {
        noCount++;
        selected = 0;
        shakeT = 0.2;
        flashT = 0.14;
        flashCol = noCount >= 5 ? "#ffd166" : "#ff4d6d";
        playToneSafe(220 + noCount * 55, 0.055, "square", 0.045);
        setTimeout(() => playToneSafe(540 + noCount * 40, 0.05, "triangle", 0.04), 45);
      } else {
        noBroken = true;
        breakTimer = 0.55;
        shakeT = 0.35;
        flashT = 0.28;
        flashCol = "#c77dff";
        playToneSafe(185, 0.12, "sawtooth", 0.05);
        setTimeout(() => playToneSafe(523, 0.08, "square", 0.045), 110);
        setTimeout(() => playToneSafe(659, 0.08, "square", 0.045), 190);
        setTimeout(() => playToneSafe(784, 0.14, "triangle", 0.05), 270);
      }
    }

    function hitRect(px, py, rect, pad = 6) {
      return (
        px >= rect.x - pad &&
        px <= rect.x + rect.w + pad &&
        py >= rect.y - pad &&
        py <= rect.y + rect.h + pad
      );
    }

    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed || openTime < 0.22 || noBroken) return;
      e.preventDefault();
      if (typeof initAudio === "function") initAudio();

      const r = overlay.canvas.getBoundingClientRect();
      const cx = ((e.clientX - r.left) / r.width) * W;
      const cy = ((e.clientY - r.top) / r.height) * H;
      const st = STAGES[noCount];

      if (hitRect(cx, cy, st.no, 10)) {
        selected = 1;
        triggerNo();
      } else if (hitRect(cx, cy, st.yes, 4)) {
        selected = 0;
        triggerYes();
      }
    });

    function drawButton(rect, isSel, isYes, now) {
      let bx = rect.x;
      let by = rect.y;
      if (!isYes && noCount === 6 && !noBroken) {
        bx += Math.sin(now / 35) * 1.6;
        by += Math.cos(now / 45) * 1.2;
      }

      oc.fillStyle = "rgba(0, 0, 0, 0.35)";
      oc.fillRect(bx + 3, by + 3, rect.w, rect.h);

      if (isYes) {
        oc.fillStyle = isSel ? "#06d6a0" : "#1b4332";
        oc.fillRect(bx, by, rect.w, rect.h);
        oc.strokeStyle = isSel ? "#ffffff" : "#52b788";
      } else {
        oc.fillStyle = noBroken ? "#9d4edd" : isSel ? "#ef476f" : "#4a1525";
        oc.fillRect(bx, by, rect.w, rect.h);
        oc.strokeStyle = noBroken ? "#ffd166" : isSel ? "#ffd166" : "#a4133c";
      }
      oc.lineWidth = isSel ? 3 : 2;
      oc.strokeRect(bx, by, rect.w, rect.h);

      const fontSize = rect.h >= 50 ? 13 : rect.h >= 36 ? 11.5 : 10;
      oc.font = `bold ${fontSize}px monospace`;
      oc.textAlign = "center";
      oc.fillStyle = (isYes && isSel) ? "#111827" : "#ffffff";
      const prefix = isSel && !noBroken ? "▶ " : "";
      const txt = !isYes && noBroken ? "✓ NO!" : `${prefix}${rect.label}`;
      oc.fillText(txt, bx + rect.w / 2, by + rect.h / 2 + Math.round(fontSize * 0.35));
    }

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      openTime += dt;

      if (shakeT > 0) shakeT = Math.max(0, shakeT - dt);
      if (flashT > 0) flashT = Math.max(0, flashT - dt);

      if (noBroken) {
        breakTimer -= dt;
        if (breakTimer <= 0) {
          closeDon("no_secret");
          return;
        }
      } else if (openTime > 0.22) {
        const justL = overlay.justPressed("left");
        const justR = overlay.justPressed("right");
        const justU = overlay.justPressed("up");
        const justD = overlay.justPressed("down");
        const justA = overlay.justPressed("a");
        const justB = (overlay.justPressed("b")) || extraKeys.back;

        if (justL || justR || justU || justD) {
          selected = 1 - selected;
          playToneSafe(selected === 0 ? 520 : 440, 0.03, "square", 0.03);
        } else if (justA) {
          if (selected === 0) triggerYes();
          else triggerNo();
        } else if (justB) {
          closeDon("escape");
          return;
        }
      }

      overlay.endFrame();
      extraKeys.back = false;

      oc.save();
      if (shakeT > 0) {
        oc.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5);
      }

      oc.fillStyle = "rgba(10, 8, 18, 0.88)";
      oc.fillRect(0, 0, W, H);

      const bx = 24;
      const by = 18;
      const bw = W - 48;
      const bh = H - 36;
      oc.fillStyle = "#1c192b";
      oc.fillRect(bx, by, bw, bh);
      oc.strokeStyle = "#ffd166";
      oc.lineWidth = 3;
      oc.strokeRect(bx, by, bw, bh);
      oc.strokeStyle = "#6c584c";
      oc.lineWidth = 1;
      oc.strokeRect(bx + 5, by + 5, bw - 10, bh - 10);

      oc.textAlign = "center";
      oc.fillStyle = "#ffd166";
      oc.font = "bold 12px monospace";
      oc.fillText("✝ PROMESSA DAVANTI ALL'ALTARE ✝", W / 2, 42);

      oc.fillStyle = "#fdfcf8";
      oc.font = "bold 11px monospace";
      oc.fillText("Prometti di non bestemmiare più al campetto", W / 2, 66);
      oc.fillText("e di non tirare MAI pacco alla compagnia?", W / 2, 83);

      const st = STAGES[noCount];
      oc.fillStyle = "#12101e";
      oc.fillRect(36, 98, W - 72, 24);
      oc.strokeStyle = noCount === 0 ? "#4cc9f0" : "#ff9f1c";
      oc.lineWidth = 1.5;
      oc.strokeRect(36, 98, W - 72, 24);
      oc.fillStyle = noCount === 0 ? "#90e0ef" : "#ffd166";
      oc.font = "bold 9.5px monospace";
      oc.fillText(`DON: «${st.donMsg}»`, W / 2, 113);

      drawButton(st.yes, selected === 0, true, ts);
      drawButton(st.no, selected === 1, false, ts);

      oc.fillStyle = "#94a3b8";
      oc.font = "bold 9px monospace";
      oc.textAlign = "center";
      oc.fillText("◀▶ / TOCCA SCEGLI   •   [A] CONFERMA   •   [B] SCAPPA", W / 2, H - 26);

      if (flashT > 0) {
        oc.fillStyle = flashCol;
        oc.globalAlpha = Math.min(0.45, flashT * 2.2);
        oc.fillRect(0, 0, W, H);
        oc.globalAlpha = 1;
      }

      oc.restore();
      requestAnimationFrame(loop);
    }

    playToneSafe(440, 0.06, "triangle", 0.04);
    requestAnimationFrame(loop);
  }

  EXTRA.addNpc("chiesa_valla", {
    id: "don_chiesa_npc",
    speaker: "IL DON",
    x: 7,
    y: 2,
    dir: "down",
    shirtColor: "#1b1d26",
    hairColor: "#ced4da",
    hairStyle: "bald",
    interact: (game) => {
      if (game.getFlag("ee_secret_don")) {
        game.ask("IL DON", "Ah, riecco il testardo dei sette NO di fila! Vuoi rifare l'esame di coscienza?", [
          {
            text: "Riprova la promessa",
            action: () => startDonTrapOverlay(game)
          },
          {
            text: "No grazie Don, passo dopo",
            action: () => game.say("IL DON", ["Sempre di corsa voi giovani... saluta la compagnia!"])
          }
        ]);
        return;
      }

      game.say("IL DON", [
        "Sia lodato il Signore, figliolo! Era da un po' che non ti vedevo tra queste panche, Nick.",
        "Visto che sei passato davanti all'altare, rispondimi con la mano sul cuore..."
      ], () => startDonTrapOverlay(game));
    }
  });

  // ==========================================
  // EASTER EGG 4: IL RAVE A VILLA DI CENERE (RIESE — 150 BPM)
  // ==========================================
  function startVillaRaveOverlay(game) {
    if (typeof initAudio === "function") initAudio();
    const overlay = EXTRA.createOverlay("villaRaveOverlay", 29);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
    let t = 0;
    let phase = "rave"; // "rave" (0..3.6s) -> "bouncer"
    let phaseT = 0;
    let stepIndex = -1;
    let beatPulse = 0;
    let canClose = false;
    let bouncerSlamPlayed = false;

    const BPM = 150;
    const STEP_SEC = 60 / BPM / 2; // croma a 150 BPM = 0.20s
    const ACID_NOTES = [110, 110, 146.8, 110, 130.8, 110, 164.8, 146.8];
    const eqBars = Array.from({ length: 18 }, () => 8);

    const extraKeys = { close: false };

    function onKeyDown(e) {
      if (closed) return;
      if (["Space", "Enter", "KeyZ", "KeyX", "KeyB", "Escape"].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && canClose) extraKeys.close = true;
      }
    }
    window.addEventListener("keydown", onKeyDown, true);

    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed) return;
      e.preventDefault();
      if (canClose) extraKeys.close = true;
    });

    function closeRave() {
      if (closed) return;
      closed = true;
      window.removeEventListener("keydown", onKeyDown, true);
      // Suono secco dello spioncino che sbatte
      playToneSafe(115, 0.11, "sawtooth", 0.055);
      overlay.close();
      unlockSecret("rave");
    }

    function drawRaveScene(now) {
      // Sfondo club scurissimo con flash morbido sul battito
      oc.fillStyle = "#080612";
      oc.fillRect(0, 0, W, H);

      const neonColors = ["#ff006e", "#00f5d4", "#ffbe0b", "#8338ec", "#ff5400"];
      const mainCol = neonColors[Math.max(0, Math.floor(stepIndex / 2)) % neonColors.length];

      // Bagliore pulsante a ritmo di cassa
      if (beatPulse > 0.05) {
        oc.fillStyle = mainCol;
        oc.globalAlpha = beatPulse * 0.22;
        oc.fillRect(0, 0, W, H);
        oc.globalAlpha = 1;
      }

      // Fasci laser incrociati dal soffitto
      for (let i = 0; i < 6; i++) {
        const originX = (i % 2 === 0) ? 24 : W - 24;
        const sway = Math.sin(t * 4.6 + i * 1.3) * 140;
        const targetX = (W / 6) * i + 40 + sway;
        oc.strokeStyle = neonColors[(i + Math.max(0, stepIndex)) % neonColors.length];
        oc.globalAlpha = 0.55;
        oc.lineWidth = 3;
        oc.beginPath();
        oc.moveTo(originX, 0);
        oc.lineTo(targetX, H);
        oc.stroke();
      }
      oc.globalAlpha = 1;

      // Porta blindata della Villa di Cenere al centro
      const dx = 152;
      const dy = 24;
      const dw = 176;
      const dh = 200;
      oc.fillStyle = "#1c1520";
      oc.fillRect(dx, dy, dw, dh);
      oc.strokeStyle = mainCol;
      oc.lineWidth = 3;
      oc.strokeRect(dx, dy, dw, dh);

      // Borchie metalliche sulla porta
      oc.fillStyle = "#5c4d57";
      for (let rx = dx + 12; rx < dx + dw - 6; rx += 38) {
        oc.fillRect(rx, dy + 10, 4, 4);
        oc.fillRect(rx, dy + dh - 14, 4, 4);
      }

      // Spioncino chiuso (si illumina di rosso dalle fessure)
      oc.fillStyle = "#0e0a12";
      oc.fillRect(dx + 40, dy + 54, 96, 30);
      oc.strokeStyle = "#ffd166";
      oc.lineWidth = 2;
      oc.strokeRect(dx + 40, dy + 54, 96, 30);
      oc.fillStyle = mainCol;
      oc.fillRect(dx + 44, dy + 67, 88, 3);

      // Targa club
      oc.fillStyle = "#0b0914";
      oc.fillRect(108, 122, 264, 42);
      oc.strokeStyle = mainCol;
      oc.lineWidth = 2;
      oc.strokeRect(108, 122, 264, 42);
      oc.textAlign = "center";
      oc.fillStyle = "#ffffff";
      oc.font = "bold 14px monospace";
      oc.fillText("VILLA DI CENERE // RAVE", W / 2, 141);
      oc.fillStyle = mainCol;
      oc.font = "bold 11px monospace";
      oc.fillText(`HARD TECHNO • ${BPM} BPM • BASS BOOST`, W / 2, 157);

      // Equalizzatore in basso che salta sulla cassa
      const barW = Math.floor((W - 40) / eqBars.length) - 4;
      eqBars.forEach((h, i) => {
        const bx = 22 + i * (barW + 4);
        const bh = Math.round(h);
        oc.fillStyle = neonColors[i % neonColors.length];
        oc.fillRect(bx, H - 14 - bh, barW, bh);
        oc.fillStyle = "#ffffff";
        oc.fillRect(bx, H - 16 - bh, barW, 2);
      });
    }

    function drawBouncerScene(now) {
      // Porta scura in primo piano
      oc.fillStyle = "#16111a";
      oc.fillRect(0, 0, W, H);

      // Cornice porta metallica
      oc.fillStyle = "#261e2b";
      oc.fillRect(68, 16, W - 136, 174);
      oc.strokeStyle = "#5c4d57";
      oc.lineWidth = 3;
      oc.strokeRect(68, 16, W - 136, 174);

      // Spioncino rettangolare aperto con gli occhi del buttafuori + occhiali scuri!
      const sx = 128;
      const sy = 56;
      const sw = 224;
      const sh = 66;
      oc.fillStyle = "#09070d";
      oc.fillRect(sx, sy, sw, sh);

      // Bagliore rosso/viola soffuso dal rave dietro al buttafuori
      oc.fillStyle = `rgba(255, 0, 110, ${0.18 + Math.sin(now / 140) * 0.08})`;
      oc.fillRect(sx + 2, sy + 2, sw - 4, sh - 4);

      // Fronte & faccia del buttafuori nello spioncino
      oc.fillStyle = "#dfa07c";
      oc.fillRect(sx + 48, sy + 8, 128, 56);
      // Occhiali da sole neri da club (anche al buio!)
      oc.fillStyle = "#0b0b12";
      oc.fillRect(sx + 58, sy + 22, 46, 20);
      oc.fillRect(sx + 120, sy + 22, 46, 20);
      oc.fillRect(sx + 104, sy + 27, 16, 5);
      // Riflesso neon sulle lenti
      oc.fillStyle = "#00f5d4";
      oc.fillRect(sx + 64, sy + 26, 12, 4);
      oc.fillStyle = "#ff006e";
      oc.fillRect(sx + 126, sy + 26, 12, 4);
      // Sopracciglia aggrottate
      oc.fillStyle = "#1d1512";
      oc.fillRect(sx + 56, sy + 15, 48, 4);
      oc.fillRect(sx + 120, sy + 15, 48, 4);

      // Grata / sportello spioncino aperto di lato
      oc.strokeStyle = "#adb5bd";
      oc.lineWidth = 3;
      oc.strokeRect(sx, sy, sw, sh);

      // Box dialogo buttafuori in basso
      const bx = 14;
      const by = H - 86;
      const bw = W - 28;
      const bh = 74;
      oc.fillStyle = "#fdfcf8";
      oc.fillRect(bx, by, bw, bh);
      oc.strokeStyle = "#1d1e2c";
      oc.lineWidth = 3;
      oc.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);

      oc.fillStyle = "#ff006e";
      oc.fillRect(bx + 12, by - 13, 146, 18);
      oc.strokeStyle = "#1d1e2c";
      oc.lineWidth = 2;
      oc.strokeRect(bx + 12, by - 13, 146, 18);
      oc.fillStyle = "#ffffff";
      oc.font = "bold 10.5px monospace";
      oc.textAlign = "left";
      oc.fillText("BUTTAFUORI", bx + 22, by - 1);

      oc.fillStyle = "#11111e";
      oc.font = "bold 11.5px monospace";
      oc.fillText("«Senza lista non si entra, bello!»", bx + 16, by + 25);
      oc.fillText("«E poi con quelle scarpe da passeggio qui dentro", bx + 16, by + 44);
      oc.fillText("non ti faccio passare neanche morto. Pussa via!»", bx + 16, by + 61);

      if (canClose && Math.floor(now / 320) % 2 === 0) {
        oc.fillStyle = "#ef476f";
        oc.textAlign = "right";
        oc.fillText("▼", bx + bw - 14, by + bh - 10);
      }
    }

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      t += dt;
      phaseT += dt;

      const justA = overlay.justPressed("a");
      const justB = overlay.justPressed("b");

      if (phase === "rave") {
        beatPulse = Math.max(0, beatPulse - dt * 4.5);

        const curStep = Math.floor(phaseT / STEP_SEC);
        if (curStep !== stepIndex) {
          stepIndex = curStep;
          if (curStep % 2 === 0) {
            // Cassa dritta sul battere (150 BPM!)
            beatPulse = 1.0;
            playTechnoKick(1.0);
            for (let i = 0; i < eqBars.length; i++) {
              eqBars[i] = 24 + Math.random() * 58;
            }
          } else {
            // Hi-hat + basso acid in levare
            playTechnoHat(0.035);
            const note = ACID_NOTES[Math.floor(curStep / 2) % ACID_NOTES.length];
            playToneSafe(note, 0.11, "sawtooth", 0.042);
            for (let i = 0; i < eqBars.length; i++) {
              eqBars[i] = Math.max(eqBars[i], 14 + Math.random() * 34);
            }
          }
        }

        for (let i = 0; i < eqBars.length; i++) {
          eqBars[i] = Math.max(6, eqBars[i] - dt * 110);
        }

        if (phaseT >= 3.6) {
          phase = "bouncer";
          phaseT = 0;
          beatPulse = 0;
          if (!bouncerSlamPlayed) {
            bouncerSlamPlayed = true;
            // Rumore metallico dello spioncino che scorre aperto
            playToneSafe(280, 0.05, "square", 0.045);
            setTimeout(() => playToneSafe(190, 0.08, "sawtooth", 0.045), 55);
          }
        }
      } else {
        if (phaseT >= 0.55) canClose = true;
        if (canClose && (justA || justB || extraKeys.close)) {
          closeRave();
          return;
        }
      }

      overlay.endFrame();
      extraKeys.close = false;

      oc.save();
      if (phase === "rave" && beatPulse > 0.2) {
        const amt = beatPulse * 5.5;
        oc.translate((Math.random() - 0.5) * amt, (Math.random() - 0.5) * amt);
      }

      if (phase === "rave") drawRaveScene(ts);
      else drawBouncerScene(ts);

      oc.restore();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  // Aggancia la porta di Villa di Cenere a Riese (x: 22, y: 15): bussa 3 volte!
  (function hookVillaDiCenere() {
    const porta = EXTRA.getEntity("riese", "porta_palazzo_riese");
    if (!porta) return;
    let knocks = 0;

    porta.interact = (game) => {
      if (game.getFlag("ee_secret_rave")) {
        game.ask("VILLA DI CENERE", "I muri tremano ancora a 150 BPM. Vuoi riprovare a bussare al buttafuori?", [
          {
            text: "Bussa di nuovo!",
            action: () => startVillaRaveOverlay(game)
          },
          {
            text: "Meglio di no, mi rimbalza",
            action: () => {}
          }
        ]);
        return;
      }

      knocks++;
      if (knocks === 1) {
        playToneSafe(130, 0.07, "triangle", 0.05);
        game.say("VILLA DI CENERE", [
          "*TOC TOC!* Dalle finestre rosse esce musica techno altissima, ma nessuno apre!"
        ]);
      } else if (knocks === 2) {
        playToneSafe(120, 0.07, "triangle", 0.055);
        setTimeout(() => playToneSafe(120, 0.07, "triangle", 0.055), 110);
        game.say("VILLA DI CENERE", [
          "*BAM BAM!!* I bassi ti fanno vibrare le scarpe... sembra che dietro la porta blindata qualcuno stia arrivando!"
        ]);
      } else {
        knocks = 0;
        startVillaRaveOverlay(game);
      }
    };
  })();

  // ==========================================
  // EASTER EGG 5: LA MAPPA DEL TESORO DI FACE (CASA DI FACE -> OASI VEDELAGO)
  // ==========================================
  function startTreasureChestOverlay(game) {
    if (typeof initAudio === "function") initAudio();
    const overlay = EXTRA.createOverlay("treasureChestOverlay", 29);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
    let phase = "dig"; // "dig" (0..1.05s) -> "open" (1.05..2.85s) -> "reveal"
    let phaseT = 0;
    let canClose = false;
    const timers = [];

    const extraKeys = { close: false };

    function onKeyDown(e) {
      if (closed) return;
      if (["Space", "Enter", "KeyZ", "KeyX", "KeyB", "Escape"].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && canClose) extraKeys.close = true;
      }
    }
    window.addEventListener("keydown", onKeyDown, true);

    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed) return;
      e.preventDefault();
      if (canClose) extraKeys.close = true;
    });

    function closeTreasure() {
      if (closed) return;
      closed = true;
      clearTimerBag(timers);
      window.removeEventListener("keydown", onKeyDown, true);
      const firstTime = !game.getFlag("ee_secret_tesoro");
      overlay.close();
      unlockSecret("tesoro");

      if (firstTime) {
        game.say("NICK", [
          "Ho scavato mezz'ora sotto il sole del Far West per un buono sconto scaduto da 17 anni...",
          "Face, la prossima volta questa mappa usala per accendere il camino!"
        ]);
      }
    }

    // Suono scavo iniziale
    scheduleJingle([170, 210, 165, 230], 170, "triangle", 0.045, timers);

    const sandPuffs = Array.from({ length: 14 }, (_, i) => ({
      vx: (Math.random() - 0.5) * 120,
      vy: -(45 + Math.random() * 85),
      size: 3 + (i % 3)
    }));

    function drawDesertBg() {
      const grad = oc.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#1d1424");
      grad.addColorStop(0.55, "#4a2518");
      grad.addColorStop(1, "#bc6c25");
      oc.fillStyle = grad;
      oc.fillRect(0, 0, W, H);

      // Terreno sabbioso in basso
      oc.fillStyle = "#d4a373";
      oc.fillRect(0, 184, W, H - 184);
      oc.fillStyle = "#bc804d";
      oc.fillRect(0, 184, W, 5);
    }

    function drawChest(cx, cy, lidOpenPct, glowPct) {
      if (glowPct > 0) {
        // Raggi dorati stile Zelda dietro allo scrigno
        oc.save();
        oc.translate(cx, cy - 8);
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10 + performance.now() / 1400;
          oc.fillStyle = `rgba(255, 209, 102, ${glowPct * 0.25})`;
          oc.beginPath();
          oc.moveTo(0, 0);
          oc.lineTo(Math.cos(ang - 0.12) * 210, Math.sin(ang - 0.12) * 210);
          oc.lineTo(Math.cos(ang + 0.12) * 210, Math.sin(ang + 0.12) * 210);
          oc.closePath();
          oc.fill();
        }
        oc.restore();
      }

      // Ombra scrigno
      oc.fillStyle = "rgba(0,0,0,0.32)";
      oc.beginPath();
      oc.ellipse(cx, cy + 32, 48, 10, 0, 0, Math.PI * 2);
      oc.fill();

      // Base scrigno in legno e oro
      oc.fillStyle = "#1d120a";
      oc.fillRect(cx - 42, cy - 6, 84, 40);
      oc.fillStyle = "#7f4f24";
      oc.fillRect(cx - 39, cy - 3, 78, 34);
      // Fasce d'oro
      oc.fillStyle = "#ffd166";
      oc.fillRect(cx - 39, cy - 3, 78, 5);
      oc.fillRect(cx - 39, cy + 26, 78, 5);
      oc.fillRect(cx - 26, cy - 3, 6, 34);
      oc.fillRect(cx + 20, cy - 3, 6, 34);
      // Serratura centrale
      oc.fillStyle = "#1d120a";
      oc.fillRect(cx - 7, cy - 1, 14, 14);
      oc.fillStyle = "#ffd166";
      oc.fillRect(cx - 5, cy + 1, 10, 10);

      // Coperchio (si alza in base a lidOpenPct)
      const lift = Math.round(lidOpenPct * 24);
      if (lidOpenPct > 0.1) {
        oc.fillStyle = "#ffea00";
        oc.globalAlpha = Math.min(0.85, lidOpenPct);
        oc.fillRect(cx - 36, cy - 5 - lift * 0.5, 72, Math.max(4, lift * 0.6));
        oc.globalAlpha = 1;
      }
      oc.fillStyle = "#1d120a";
      oc.fillRect(cx - 44, cy - 28 - lift, 88, 24);
      oc.fillStyle = "#9c6644";
      oc.fillRect(cx - 41, cy - 25 - lift, 82, 18);
      oc.fillStyle = "#ffd166";
      oc.fillRect(cx - 41, cy - 25 - lift, 82, 4);
      oc.fillRect(cx - 26, cy - 25 - lift, 6, 18);
      oc.fillRect(cx + 20, cy - 25 - lift, 6, 18);
    }

    function drawCoupon(cx, cy, now) {
      const bob = Math.sin(now / 260) * 3;
      const y = cy + bob;

      // Alone dorato ironico
      oc.fillStyle = "rgba(255, 243, 176, 0.25)";
      oc.beginPath();
      oc.arc(cx, y, 42, 0, Math.PI * 2);
      oc.fill();

      // Coupon stropicciato stile buono sconto
      const cw = 128;
      const ch = 64;
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(cx - cw / 2 - 2, y - ch / 2 - 2, cw + 4, ch + 4);
      oc.fillStyle = "#fff3b0";
      oc.fillRect(cx - cw / 2, y - ch / 2, cw, ch);
      oc.strokeStyle = "#d90429";
      oc.lineWidth = 2;
      oc.setLineDash([4, 3]);
      oc.strokeRect(cx - cw / 2 + 4, y - ch / 2 + 4, cw - 8, ch - 8);
      oc.setLineDash([]);

      oc.textAlign = "center";
      oc.fillStyle = "#d90429";
      oc.font = "bold 10px monospace";
      oc.fillText("BUONO SCONTO", cx, y - 12);
      oc.fillStyle = "#1d1e2c";
      oc.font = "bold 18px monospace";
      oc.fillText("-10%", cx, y + 8);
      oc.fillStyle = "#6c757d";
      oc.font = "bold 8.5px monospace";
      oc.fillText("SCAD. 31/12/2009", cx, y + 22);
    }

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      phaseT += dt;

      const justA = overlay.justPressed("a");
      const justB = overlay.justPressed("b");

      if (phase === "dig" && phaseT >= 1.05) {
        phase = "open";
        phaseT = 0;
        clearTimerBag(timers);
        // Fanfara ascendente epica stile apertura scrigno!
        scheduleJingle(
          [330, 349, 370, 392, 415, 440, 466, 494, 523, 554, 587, 659],
          115,
          "triangle",
          0.05,
          timers
        );
      } else if (phase === "open" && phaseT >= 1.75) {
        phase = "reveal";
        phaseT = 0;
        clearTimerBag(timers);
        // Trombone triste anticlimatico!
        scheduleJingle([392, 370, 349, 311], 185, "sawtooth", 0.045, timers);
      } else if (phase === "reveal") {
        if (phaseT >= 0.55) canClose = true;
        if (canClose && (justA || justB || extraKeys.close)) {
          closeTreasure();
          return;
        }
      }

      overlay.endFrame();
      extraKeys.close = false;

      drawDesertBg();

      if (phase === "dig") {
        const p = Math.min(1, phaseT / 1.0);
        const riseY = 205 - p * 45;
        drawChest(W / 2, riseY, 0, 0);

        // Sabbia che vola mentre scavi
        oc.fillStyle = "#e9c46a";
        sandPuffs.forEach((sp) => {
          const px = W / 2 + sp.vx * p;
          const py = 186 + sp.vy * p + 120 * p * p;
          oc.fillRect(Math.round(px), Math.round(py), sp.size, sp.size);
        });

        oc.fillStyle = "rgba(12, 10, 20, 0.86)";
        oc.fillRect(92, 224, W - 184, 34);
        oc.strokeStyle = "#ffd166";
        oc.lineWidth = 2;
        oc.strokeRect(92, 224, W - 184, 34);
        oc.textAlign = "center";
        oc.fillStyle = "#ffd166";
        oc.font = "bold 12px monospace";
        oc.fillText("*SCRATCH!* STAI SCAVANDO...", W / 2, 245);
      } else if (phase === "open") {
        const p = Math.min(1, phaseT / 1.5);
        drawChest(W / 2, 160, p, p);

        oc.fillStyle = "rgba(12, 10, 20, 0.86)";
        oc.fillRect(68, 224, W - 136, 34);
        oc.strokeStyle = "#ffd166";
        oc.lineWidth = 2;
        oc.strokeRect(68, 224, W - 136, 34);
        oc.textAlign = "center";
        oc.fillStyle = "#fff3b0";
        oc.font = "bold 12px monospace";
        oc.fillText("★ LO SCRIGNO LEGGENDARIO SI APRE... ★", W / 2, 245);
      } else {
        drawChest(W / 2, 176, 1, 0.25);
        drawCoupon(W / 2, 82, ts);

        // Box delusione in basso
        oc.fillStyle = "rgba(14, 12, 24, 0.94)";
        oc.fillRect(28, 206, W - 56, 68);
        oc.strokeStyle = "#ffd166";
        oc.lineWidth = 2;
        oc.strokeRect(28, 206, W - 56, 68);

        oc.textAlign = "center";
        oc.fillStyle = "#ffd166";
        oc.font = "bold 12px monospace";
        oc.fillText("HAI TROVATO: BUONO SCONTO SCADUTO (2009)!", W / 2, 228);
        oc.fillStyle = "#e2e8f0";
        oc.font = "bold 10px monospace";
        oc.fillText("«Valido su tutta la collezione autunno/inverno 2009.»", W / 2, 246);

        if (canClose) {
          oc.fillStyle = "#06d6a0";
          oc.font = "bold 10px monospace";
          oc.fillText("PREMI [A] O TOCCA PER CHIUDERE", W / 2, 264);
        }
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  // 1) Aggancia la scrivania in Casa di Face per leggere la Mappa del Tesoro
  (function hookFaceDeskTreasureMap() {
    const desk = EXTRA.getEntity("casa_face", "tavolo_face_pc");
    if (!desk) return;

    desk.interact = (game) => {
      if (game.getFlag("ee_secret_tesoro")) {
        game.say("SCRIVANIA DI FACE", [
          "La famosa mappa del tesoro del 2009 è ancora appoggiata sul legno.",
          "Nick: «Almeno il cappello da cowboy qui accanto è figo.»"
        ]);
        return;
      }

      if (!game.getFlag("ee_treasure_map_read")) {
        game.setFlag("ee_treasure_map_read", true);
        EXTRA.playItem();
        game.say("SCRIVANIA DI FACE", [
          "Un cappello da cowboy e una mappa del tesoro polverosa appoggiati sul legno rustico.",
          "Aspetta... guardandola da vicino c'è una grossa X ROSSA disegnata sulla sabbia proprio attorno all'Oasi di Vedelago!!",
          "Nick: «Vuoi vedere che lì c'è davvero sepolto qualcosa?! Andiamo subito a controllare!»"
        ]);
        return;
      }

      game.say("MAPPA DEL TESORO", [
        "La mappa di Face indica una X ROSSA sulla sabbia proprio attorno all'Oasi di Vedelago!"
      ]);
    };
  })();

  // 2) Piazza la X del tesoro vicino all'Oasi di Vedelago su una casella sicuramente libera
  (function installOasisTreasureSpot() {
    const ved = MAPS.vedelago;
    if (!ved || !ved.layout) return;

    const candidates = [
      { x: 20, y: 14 }, { x: 21, y: 14 }, { x: 20, y: 13 }, { x: 21, y: 13 },
      { x: 20, y: 15 }, { x: 18, y: 15 }, { x: 19, y: 15 }, { x: 17, y: 14 },
      { x: 17, y: 13 }, { x: 21, y: 15 }, { x: 18, y: 12 }, { x: 19, y: 12 }
    ];

    const isFree = (tx, ty) => {
      if (ty < 1 || ty >= ved.layout.length - 1 || tx < 1 || tx >= ved.layout[0].length - 1) return false;
      const ch = ved.layout[ty][tx];
      if (typeof SOLID_CHARS !== "undefined" && SOLID_CHARS.has(ch)) return false;
      if ((ved.portals || []).some((p) => p.x === tx && p.y === ty)) return false;
      if ((ved.entities || []).some((e) => e.x === tx && e.y === ty)) return false;
      return true;
    };

    const spot = candidates.find((c) => isFree(c.x, c.y)) || { x: 21, y: 15 };

    EXTRA.upsertEntity("vedelago", {
      id: "ee_tesoro_oasi",
      type: "prop",
      x: spot.x,
      y: spot.y,
      hidden: (s) => !s.flags.ee_treasure_map_read || Boolean(s.flags.ee_secret_tesoro),
      draw(c, sx, sy, now) {
        // Leggero alone dorato + grossa X rossa tracciata sulla sabbia
        const pulse = 0.5 + 0.5 * Math.sin(now / 200);
        c.fillStyle = `rgba(255, 209, 102, ${0.18 + pulse * 0.2})`;
        c.beginPath();
        c.arc(sx + 16, sy + 16, 12, 0, Math.PI * 2);
        c.fill();

        c.strokeStyle = "#4a1515";
        c.lineWidth = 5;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(sx + 8, sy + 8);
        c.lineTo(sx + 24, sy + 24);
        c.moveTo(sx + 24, sy + 8);
        c.lineTo(sx + 8, sy + 24);
        c.stroke();

        c.strokeStyle = "#e63946";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(sx + 8, sy + 8);
        c.lineTo(sx + 24, sy + 24);
        c.moveTo(sx + 24, sy + 8);
        c.lineTo(sx + 8, sy + 24);
        c.stroke();

        // Scintillio periodico sulla X
        if (Math.floor(now / 260) % 3 === 0) {
          c.fillStyle = "#ffffff";
          c.fillRect(sx + 23, sy + 5, 2, 6);
          c.fillRect(sx + 21, sy + 7, 6, 2);
        }
      },
      interact: (game) => {
        startTreasureChestOverlay(game);
      }
    });
  })();

  // ==========================================
  // TROFEO SEGRETO IN CASA DI NICK (x: 9, y: 1 — Sbloccato a 5/5)
  // ==========================================
  EXTRA.upsertEntity("casa_nick", {
    id: "trofeo_segreti_nick",
    type: "prop",
    x: 6,
    y: 1,
    hidden: () => getFoundSecretsCount() < TOTAL_SECRETS,
    draw(c, sx, sy, now) {
      const bob = Math.sin(now / 280) * 1.2;

      // Ombra e piedistallo viola/oro (coerente con la bacheca di casa_nick.js)
      c.fillStyle = "rgba(0, 0, 0, 0.25)";
      c.fillRect(sx + 5, sy + 26, 22, 4);
      c.fillStyle = "#1d1e2c";
      c.fillRect(sx + 6, sy + 16, 20, 12);
      c.fillStyle = "#3c096c";
      c.fillRect(sx + 7, sy + 17, 18, 10);
      c.fillStyle = "#c77dff";
      c.fillRect(sx + 6, sy + 15, 20, 3);
      c.fillStyle = "#ffd166";
      c.fillRect(sx + 11, sy + 21, 10, 3);

      // Alone viola morbido dietro al trofeo
      c.fillStyle = "rgba(199, 125, 255, 0.28)";
      c.beginPath();
      c.arc(sx + 16, sy + 8 + bob, 9.5, 0, Math.PI * 2);
      c.fill();

      // Lente d'ingrandimento d'oro (Trofeo Detective)
      // Manico diagonale
      c.strokeStyle = "#1d1e2c";
      c.lineWidth = 4;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(sx + 17, sy + 10 + bob);
      c.lineTo(sx + 21, sy + 14 + bob);
      c.stroke();
      c.strokeStyle = "#ffd166";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(sx + 17, sy + 10 + bob);
      c.lineTo(sx + 21, sy + 14 + bob);
      c.stroke();

      // Cerchio lente + vetro azzurro
      c.fillStyle = "#1d1e2c";
      c.beginPath();
      c.arc(sx + 14, sy + 7 + bob, 5.8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffd166";
      c.beginPath();
      c.arc(sx + 14, sy + 7 + bob, 4.6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#90e0ef";
      c.beginPath();
      c.arc(sx + 14, sy + 7 + bob, 3.0, 0, Math.PI * 2);
      c.fill();
      // Riflesso bianco sul vetro
      c.fillStyle = "#ffffff";
      c.fillRect(sx + 12, sy + 5 + bob, 2, 2);

      // Scintillio periodico
      if (Math.floor(now / 260) % 3 === 0) {
        c.fillStyle = "#ffffff";
        c.fillRect(sx + 23, sy + 3, 2, 6);
        c.fillRect(sx + 21, sy + 5, 6, 2);
      }
    },
    interact(game) {
      EXTRA.playSuccess();
      game.say("TROFEO SEGRETO: DETECTIVE DI VALLÀ (5/5)", [
        "La Lente d'Oro riservata solo a chi ha scovato TUTTI e 5 i segreti nascosti in THE GAME!",
        "1) Incontro Pokémon fantasma • 2) Blue Screen di Pippo • 3) I 7 NO al Don • 4) Rave a Villa di Cenere • 5) Tesoro scaduto del 2009.",
        "Non ti è sfuggito davvero nulla, Nick: maestro assoluto degli easter egg!"
      ]);
    }
  });

  // ==========================================
  // NPC AMBIENTALI CON DIALOGHI DINAMICI (Vallà, Vedelago, Riese)
  // ==========================================
  function pickFreeNpcSpot(mapId, candidates) {
    const map = MAPS[mapId];
    if (!map || !map.layout) return candidates[0];
    const rows = map.layout.length;
    const cols = map.layout[0].length;

    const isFree = (tx, ty) => {
      if (ty < 1 || ty >= rows - 1 || tx < 1 || tx >= cols - 1) return false;
      const ch = map.layout[ty][tx];
      if (typeof SOLID_CHARS !== "undefined" && SOLID_CHARS.has(ch)) return false;
      if ((map.portals || []).some((p) => p.x === tx && p.y === ty)) return false;
      if ((map.entities || []).some((e) => e.x === tx && e.y === ty)) return false;
      return true;
    };

    return candidates.find((c) => isFree(c.x, c.y)) || candidates[0];
  }

  // 1) SIGNOR GIANNI — Piazza di Vallà
  (function installVallaNpc() {
    const pos = pickFreeNpcSpot("valla", [
      { x: 15, y: 18 },
      { x: 15, y: 20 },
      { x: 16, y: 18 },
      { x: 16, y: 20 }
    ]);

    EXTRA.addNpc("valla", {
      id: "gianni_piazza_npc",
      speaker: "SIGNOR GIANNI",
      x: pos.x,
      y: pos.y,
      dir: "right",
      shirtColor: "#6c757d",
      hairColor: "#dee2e6",
      hairStyle: "bald",
      interact: (game) => {
        const count = 1 + (state.party ? state.party.length : 0);
        const vision = (state.flags && state.flags.vision_mode) || "sober";

        if (game.getFlag("boss_defeated")) {
          if (vision !== "sober") {
            game.say("SIGNOR GIANNI", [
              "Ohi Nick! Avete salvato Vallà e adesso vi vedo pure un filino barcollanti qui in piazza...",
              "Bravi tosi, stasera ve lo siete meritato! Però occhio a non cadere dentro la fontana come il vostro amico!"
            ]);
          } else {
            game.say("SIGNOR GIANNI", [
              "Finalmente un po' di sole e di pace sulla nostra piazza! Siete l'orgoglio di Vallà, ragazzi.",
              "A settant'anni ne ho viste tante, ma sette amici così uniti non li batte nessuno!"
            ]);
          }
          return;
        }

        if (count >= 7) {
          game.say("SIGNOR GIANNI", [
            "Madonna che cielo viola sopra il Campo Sportivo! Con questi fulmini non metto fuori neanche il naso...",
            "Meno male che vi siete finalmente ritrovati tutti e 7: andate a sistemare quel matto laggiù a Sud!"
          ]);
          return;
        }

        if (count === 1) {
          game.say("SIGNOR GIANNI", [
            "Buongiorno Nick! Ma stamattina a Vallà c'è un silenzio irreale... ho visto un lampo strano e poi non si è visto più nessuno dei tuoi amici.",
            "Se fossi in te farei un salto al Bar Diego o darei un'occhiata a casa di Pippo!"
          ]);
          return;
        }

        game.say("SIGNOR GIANNI", [
          `Oh bene, vedo che siete già in ${count} su 7! Qui in piazza si vede passare mezzo paese...`,
          "Continuate così ragazzi, appena siete al completo il cielo sopra Vallà tornerà sereno!"
        ]);
      }
    });
  })();

  // 2) SCERIFFO TEX — Davanti all'Ufficio dello Sceriffo a Vedelago
  (function installVedelagoNpc() {
    const pos = pickFreeNpcSpot("vedelago", [
      { x: 20, y: 19 },
      { x: 21, y: 19 },
      { x: 15, y: 19 },
      { x: 20, y: 18 }
    ]);

    EXTRA.addNpc("vedelago", {
      id: "tex_vedelago_npc",
      speaker: "SCERIFFO TEX",
      x: pos.x,
      y: pos.y,
      dir: "down",
      shirtColor: "#bc6c25",
      hairColor: "#582f0e",
      hairStyle: "cowboy",
      interact: (game) => {
        if (game.getFlag("boss_defeated")) {
          const extra = game.getFlag("ee_secret_tesoro")
            ? "Ah, e ho saputo del «tesoro» del 2009 vicino all'Oasi... meno male che non l'ho sequestrato io!"
            : "Quando volete fare due tiri alle lattine da Billy, il poligono del Saloon è sempre aperto.";
          game.say("SCERIFFO TEX", [
            "Le voci corrono veloci fin nel Far West, Nick! Avete asfaltato quel coso laggiù a Vallà: tanto di cappello!",
            extra
          ]);
          return;
        }

        if (!game.hasFriend("albi")) {
          game.say("SCERIFFO TEX", [
            "Altolà forestiero! Benvenuto nella polverosa Vedelago.",
            "Qui nel deserto per ora è tutto tranquillo: se vuoi scaldare la mira passa da Billy davanti al Saloon!"
          ]);
          return;
        }

        if (!game.hasFriend("face")) {
          game.say("SCERIFFO TEX", [
            "Altolà forestiero! Oggi a Vedelago tira un vento assurdo: mi sono volate due felpe davanti all'ufficio.",
            "Se cerchi il proprietario, ho visto un ragazzo in mezzo ai vestiti proprio fuori da casa sua a Nord-Est!"
          ]);
          return;
        }

        if (game.getFlag("ee_secret_tesoro")) {
          game.say("SCERIFFO TEX", [
            "Quindi la famosa mappa del tesoro di Face portava davvero a un buono sconto scaduto nel 2009?!",
            "Ahahah! Questa me la devo segnare nel registro dell'ufficio!"
          ]);
          return;
        }

        game.say("SCERIFFO TEX", [
          "Bel lavoro con la collezione di Face, ragazzi! Qui a Vedelago non si vedeva una sfilata così dai tempi della corsa all'oro.",
          "Se vi avanza un minuto passate da Billy davanti al Saloon a provare la mira!"
        ]);
      }
    });
  })();

  // 3) GINO DELL'INFERNO — Accanto al lago di lava e alle fiamme a Riese
  (function installRieseChillNpc() {
    const pos = pickFreeNpcSpot("riese", [
      { x: 16, y: 11 },
      { x: 15, y: 11 },
      { x: 11, y: 11 },
      { x: 17, y: 11 }
    ]);

    EXTRA.addNpc("riese", {
      id: "gino_riese_npc",
      speaker: "GINO DI RIESE",
      x: pos.x,
      y: pos.y,
      dir: "down",
      shirtColor: "#9d0208",
      hairColor: "#1d1e2c",
      hairStyle: "horns",
      interact: (game) => {
        if (game.getFlag("boss_defeated")) {
          game.say("GINO DI RIESE", [
            "Ho sentito che avete salvato Vallà! Bravi ragazzi, ottima festa anche se qui il clima resta identico.",
            "48 gradi all'ombra, due fiamme a destra e lago di lava dietro le spalle... si sta da dio!"
          ]);
          return;
        }

        if (!game.hasFriend("cri")) {
          const criHint = game.hasFriend("ema")
            ? "Se cercate quel ragazzo fissato con la palestra, l'ho visto chiudersi in casa sua qui a Nord-Est!"
            : "Se vi serve una pausa dal viaggio, dentro Casetta Riese a Nord-Ovest c'è Steff con la musica reggae.";
          game.say("GINO DI RIESE", [
            "Ah, che arietta fresca oggi qui a Riese! Voi di Vallà esagerate sempre, due lapilli fanno solo bene alla circolazione.",
            criHint
          ]);
          return;
        }

        game.say("GINO DI RIESE", [
          "Tutta la compagnia al completo fin quassù all'Inferno! Siete belli carichi, eh?",
          "Fate un salto da Steff dentro Casetta Riese prima dello scontro finale, vi mette subito nel mood giusto."
        ]);
      }
    });
  })();

  // 4) MAURI IL RAVER — Fuori da Villa di Cenere a Riese
  (function installRieseRaverNpc() {
    const pos = pickFreeNpcSpot("riese", [
      { x: 24, y: 16 },
      { x: 23, y: 16 },
      { x: 24, y: 17 },
      { x: 23, y: 17 }
    ]);

    EXTRA.addNpc("riese", {
      id: "mauri_raver_npc",
      speaker: "MAURI IL RAVER",
      x: pos.x,
      y: pos.y,
      dir: "left",
      shirtColor: "#7209b7",
      hairColor: "#141418",
      hairStyle: "spiky",
      interact: (game) => {
        if (game.getFlag("ee_secret_rave")) {
          game.say("MAURI IL RAVER", [
            "Hanno rimbalzato pure te per le scarpe, eh?! Quel buttafuori è peggio dei club di Berlino!",
            "A sto punto mollo Villa di Cenere e vado a sentirmi il DJ set reggae da Steff a Casetta Riese..."
          ]);
          return;
        }

        game.say("MAURI IL RAVER", [
          "Senti che cassa dritta esce da Villa di Cenere!! Saranno almeno 150 BPM fissi...",
          "È mezz'ora che sto qua fuori: ho bussato due volte alla porta ma con questo casino non mi sentono, secondo me tocca insistere di più!"
        ]);
      }
    });
  })();

  // Helper rapidi per test da Console (F12)
  window.EASTER_EGGS = {
    pokemon: startFakePokemonEncounter,
    pippoBsod: () => startPippoBsod(g),
    don: () => startDonTrapOverlay(g),
    rave: () => startVillaRaveOverlay(g),
    tesoro: () => startTreasureChestOverlay(g),
    unlockSecret,
    count: getFoundSecretsCount
  };
})();