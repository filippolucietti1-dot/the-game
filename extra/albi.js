// ==========================================
// EXTRA/ALBI.JS - Quest di Albi (TV Portale + Zapping 3 Canali Anime)
// CH 01: Attack on Titan (Taglio alla Collottola)
// CH 02: One Piece (Gom Gom Rimbalzo)
// CH 03: Death Note (40 Secondi + La Patatina)
// ==========================================
(function () {
  if (!window.EXTRA) return;

  // ----------------------------------------
  // 1. REGISTRAZIONE QUEST NEL RIQUADRO HUD & MENU
  // ----------------------------------------
  EXTRA.registerQuest("albi", (game) => {
    if (!game.hasFriend("crose")) return null;

    if (game.hasFriend("albi")) {
      return {
        title: "Salva Albi dalla TV",
        short: "Albi è nella compagnia!",
        details: "Hai salvato Albi dal mondo degli anime e si è unito al gruppo.",
        done: true,
        priority: 80
      };
    }

    if (!game.getFlag("albi_tv_seen")) {
      return {
        title: "Segnale anomalo a Ovest",
        short: "Controlla Casa di Albi (Nord-Ovest)",
        details: "Dal tetto Crose ha visto lampi colorati e sentito sigle anime uscire da Casa di Albi (a Nord-Ovest di Vallà). Entra e controlla cosa succede!",
        done: false,
        priority: 80
      };
    }

    const cleared = Number(game.getFlag("albi_ch_cleared") || 0);
    const chLabel = cleared === 0
      ? "Canale 1/3: Attack on Titan"
      : cleared === 1
        ? "Canale 2/3: One Piece"
        : "Canale 3/3: Death Note";

    return {
      title: "Salva Albi dalla TV",
      short: `Entra nella TV (${cleared}/3 canali)`,
      details: `Albi è intrappolato dentro la TV di casa sua! Usa il telecomando davanti allo schermo per riprendere da: ${chLabel}.`,
      done: false,
      priority: 80
    };
  });

  // ----------------------------------------
  // 2. PULIZIA NPC PREESISTENTE + LAMPI ESTERNI SU CASA DI ALBI
  // ----------------------------------------
  EXTRA.removeEntity("valla", "albi_npc");

  // Effetto visivo di lampi colorati sulla facciata di Casa di Albi su Vallà
  const albiDoorPortal = MAPS.valla && MAPS.valla.portals
    ? MAPS.valla.portals.find((p) => p.toMap === "casa_albi")
    : null;

  if (albiDoorPortal) {
    EXTRA.upsertEntity("valla", {
      id: "albi_house_anime_glow",
      type: "fx",
      x: albiDoorPortal.x,
      y: Math.max(0, albiDoorPortal.y - 1),
      hidden: (s) => !s.party.includes("crose") || s.party.includes("albi"),
      draw(c, sx, sy, now) {
        const colors = [
          "rgba(0, 245, 212, 0.35)",
          "rgba(255, 0, 110, 0.35)",
          "rgba(255, 209, 102, 0.35)",
          "rgba(58, 134, 255, 0.35)"
        ];
        const col = colors[Math.floor(now / 170) % colors.length];
        const r = 20 + Math.sin(now / 130) * 6;
        c.fillStyle = col;
        c.beginPath();
        c.arc(sx + 16, sy + 18, r, 0, Math.PI * 2);
        c.fill();

        // Fumetto musicale animato
        const bob = Math.sin(now / 200) * 3;
        c.fillStyle = "#ffd166";
        c.font = "bold 11px monospace";
        c.textAlign = "center";
        c.fillText("♪!", sx + 16, sy + 4 + bob);
      }
    });
  }

  // ----------------------------------------
  // 3. INTERAZIONE CON LA TV GIGANTE IN CASA DI ALBI
  // ----------------------------------------
  function promptEnterTv(game) {
    const cleared = Number(game.getFlag("albi_ch_cleared") || 0);
    const startLabel = cleared === 0
      ? "Premi il tasto rosso e tuffati nella TV!"
      : `Riprendi dallo zapping (Canale ${cleared + 1}/3)`;

    game.ask("TELECOMANDO DI ALBI", "La TV ronza e sprigiona scintille colorate. Entriamo nello schermo?", [
      {
        text: startLabel,
        action: () => startAnimeTvMinigame(game, cleared)
      },
      {
        text: "Aspetta un attimo",
        action: () => game.say("ALBI (DALLA TV)", ["Sbrigatevi raga!! Qui la sigla non finisce mai!!"])
      }
    ]);
  }

  function interactAlbiTv(game) {
    if (!game.hasFriend("crose")) {
      game.say("TV GIGANTE DI ALBI", [
        "Una TV enorme davanti al divano. È accesa su una schermata azzurra vuota.",
        "Di Albi però non c'è traccia... forse conviene ritrovare prima gli altri."
      ]);
      return;
    }

    if (game.hasFriend("albi")) {
      game.say("TV GIGANTE DI ALBI", [
        "La TV finalmente è tornata normale e trasmette un documentario tranquillissimo.",
        "Albi ha giurato che per almeno una settimana guarda solo il soffitto."
      ]);
      return;
    }

    if (!game.getFlag("albi_tv_seen")) {
      game.setFlag("albi_tv_seen", true);
      EXTRA.playJingle([330, 440, 587, 784], 0.06, "sawtooth", 0.04);
      game.say("TV GIGANTE DI ALBI", [
        "*BZZZT! KRRSHHH!* Lo schermo impazzisce tra lampi colorati e una sigla giapponese a palla!",
        "Dagli altoparlanti esce una voce distorta: «RAGA?! NICK?! AIUTO!! SONO RIMASTO RISUCCHIATO DENTRO LA TV MENTRE FACEVO MARATONA ANIME!!»"
      ], () => {
        game.say("CROSE", [
          "Non ci posso credere... il telecomando sul divano sta brillando di rosso!",
          "Se premiamo il tasto di sintonizzazione possiamo tuffarci dentro i canali e tirarlo fuori!"
        ], () => promptEnterTv(game));
      });
      return;
    }

    promptEnterTv(game);
  }

  function drawGlitchTvTile(c, sx, sy, now) {
    if (!state.party.includes("crose") || state.party.includes("albi")) return;

    // Interferenze RGB sullo schermo della TV
    const palette = ["#00f5d4", "#ff006e", "#ffd166", "#3a86ff", "#ffffff"];
    for (let i = 0; i < 4; i++) {
      const bandY = sy + 6 + ((Math.floor(now / 65) * 7 + i * 6) % 18);
      c.fillStyle = palette[(Math.floor(now / 90) + i) % palette.length];
      c.fillRect(sx + 2, bandY, TILE_SIZE - 4, 3);
    }

    // Scintille attorno allo schermo
    if (Math.floor(now / 180 + sx) % 2 === 0) {
      c.fillStyle = "#ffffff";
      c.fillRect(sx + 6 + ((now / 40) % 18), sy + 4, 2, 6);
      c.fillRect(sx + 4 + ((now / 40) % 18), sy + 6, 6, 2);
    }
  }

  // Aggancia automaticamente tutti i tile TV ('i') presenti dentro casa_albi
  (function bindAlbiTvTiles() {
    const map = MAPS.casa_albi;
    if (!map || !map.layout) return;

    const tvCoords = [];
    for (let y = 0; y < map.layout.length; y++) {
      for (let x = 0; x < map.layout[y].length; x++) {
        if (map.layout[y][x] === "i") {
          tvCoords.push({ x, y });
        }
      }
    }

    // Fallback se il tile fosse stato marcato solo come entità con "tv" nell'id
    if (tvCoords.length === 0 && map.entities) {
      map.entities.forEach((e) => {
        if (/tv|schermo/i.test(e.id)) {
          tvCoords.push({ x: e.x, y: e.y });
        }
      });
    }

    if (tvCoords.length === 0) {
      tvCoords.push({ x: 5, y: 2 });
    }

    // Rimuove eventuali vecchie entità sovrapposte sugli stessi tile TV per evitare conflitti
    if (map.entities) {
      map.entities = map.entities.filter(
        (e) => !tvCoords.some((t) => t.x === e.x && t.y === e.y)
      );
    }

    tvCoords.forEach((t, idx) => {
      EXTRA.upsertEntity("casa_albi", {
        id: `albi_tv_portal_${idx}`,
        type: "prop",
        x: t.x,
        y: t.y,
        draw: drawGlitchTvTile,
        interact: interactAlbiTv
      });
    });
  })();

  // ----------------------------------------
  // 4. OVERLAY MULTI-CANALE ANIME (3 MINIGIOCHI + ZAPPING + CRT OFF)
  // ----------------------------------------
  function startAnimeTvMinigame(game, startCleared = 0) {
    const overlay = EXTRA.createOverlay("albiTvMinigame", 25);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
    let shakeTimer = 0;
    let flashTimer = 0;
    let flashColor = "#ffffff";

    // Input con latch (non perde i tap rapidi touch/tastiera/gamepad)
    const justPressed = (k) => overlay.justPressed(k);

    // Stato globale della sequenza canali
    let mode = "static";
    let modeTime = 0;
    let currentChannel = Math.min(3, Math.max(1, startCleared + 1)); // 1, 2 o 3
    let nextModeAfterStatic = `ch${currentChannel}_ready`;

    const CHANNEL_META = {
      1: { code: "CH 01", title: "ATTACK ON TITAN", sub: "TAGLIO ALLA COLLOTTOLA", color: "#e63946" },
      2: { code: "CH 02", title: "ONE PIECE", sub: "GOM GOM RIMBALZO", color: "#00b4d8" },
      3: { code: "CH 03", title: "DEATH NOTE", sub: "40 SECONDI + LA PATATINA", color: "#9d4edd" }
    };

    function triggerZapping(chNum, targetMode) {
      currentChannel = chNum;
      nextModeAfterStatic = targetMode;
      mode = "static";
      modeTime = 0;
      EXTRA.playJingle([180, 260, 420], 0.05, "sawtooth", 0.035);
    }

    function closeTv(completed) {
      if (closed) return;
      closed = true;
      overlay.close();

      if (completed) {
        game.recruitFriend("albi");
        game.setFlag("quest_albi", "done");
        EXTRA.playSuccess();
        game.say("ALBI", [
          "*BUM!* ...AHI! Ma che razza di atterraggio!!",
          "Raga mi avete salvato la vita! Prima un Gigante, poi le cannonate della Marina e pure L che mi fissava mentre mangiavo patatine...",
          "Basta anime fino a domani: sono dei vostri! Andiamo a riprenderci anche gli altri!"
        ], () => {
          game.say("SISTEMA", [
            "Albi si è unito alla compagnia! (4/7)"
          ]);
        });
      }
    }

    // ----------------------------------------
    // VARIABILI CH 01: ATTACK ON TITAN
    // ----------------------------------------
    const aot = {
      hits: 0,
      targetHits: 3,
      hp: 3,
      cursor: 0.15,
      dir: 1,
      zoneCenter: 0.5,
      zoneHalf: 0.125,
      speed: 1.05,
      slashAnim: 0,
      titanHurt: 0,
      feedback: "",
      feedbackColor: "#ffffff",
      feedbackTimer: 0
    };

    function initCh1() {
      aot.hits = 0;
      aot.hp = 3;
      aot.cursor = 0.12;
      aot.dir = 1;
      aot.slashAnim = 0;
      aot.titanHurt = 0;
      aot.feedback = "Colpisci la zona verde con [A]!";
      aot.feedbackColor = "#ffd166";
      aot.feedbackTimer = 2.0;
      setupAotRound();
    }

    function setupAotRound() {
      const cfg = [
        { half: 0.125, speed: 1.05, center: 0.50 },
        { half: 0.095, speed: 1.42, center: 0.36 + Math.random() * 0.28 },
        { half: 0.075, speed: 1.78, center: 0.32 + Math.random() * 0.36 }
      ][Math.min(2, aot.hits)];
      aot.zoneHalf = cfg.half;
      aot.speed = cfg.speed;
      aot.zoneCenter = cfg.center;
    }

    // ----------------------------------------
    // VARIABILI CH 02: ONE PIECE (GOM GOM RIMBALZO)
    // ----------------------------------------
    const LANE_Y = [98, 152, 206];
    const op = {
      hits: 0,
      targetHits: 6,
      hp: 3,
      lane: 1,
      inflateTimer: 0,
      swingCooldown: 0,
      spawnTimer: 0.9,
      balls: [],       // { lane, x, vx, reflected }
      telegraphs: [],  // { lane, timer }
      explosions: [],  // { x, y, life, maxLife }
      shipShake: 0,
      feedback: "▲▼ SPOSTA  •  [A] RESPINGI NELLA ZONA!",
      feedbackColor: "#ffd166",
      feedbackTimer: 2.2
    };

    function initCh2() {
      op.hits = 0;
      op.hp = 3;
      op.lane = 1;
      op.inflateTimer = 0;
      op.swingCooldown = 0;
      op.spawnTimer = 0.75;
      op.balls = [];
      op.telegraphs = [];
      op.explosions = [];
      op.shipShake = 0;
      op.feedback = "Spostati con ▲▼ e premi [A] al momento giusto!";
      op.feedbackColor = "#ffd166";
      op.feedbackTimer = 2.2;
    }

    // ----------------------------------------
    // VARIABILI CH 03: DEATH NOTE (40s + PATATINA)
    // ----------------------------------------
    const dn = {
      timeLeft: 40.0,
      erase: 0,        // 0..1
      strikes: 0,
      maxStrikes: 3,
      lState: "safe",  // "safe" | "warn" | "watch"
      lTimer: 2.4,
      watchElapsed: 0,
      caughtFlash: 0,
      chipAnim: 0,
      scrubTick: 0,
      aWaitRelease: true,
      statusMsg: "Tieni premuto [A] per cancellare ALBI dal quaderno!",
      statusColor: "#06d6a0"
    };

    function initCh3() {
      dn.timeLeft = 40.0;
      dn.erase = 0;
      dn.strikes = 0;
      dn.lState = "safe";
      dn.lTimer = 2.4;
      dn.watchElapsed = 0;
      dn.caughtFlash = 0;
      dn.chipAnim = 0;
      dn.scrubTick = 0;
      dn.aWaitRelease = true;
      dn.statusMsg = "Tieni premuto [A] per cancellare ALBI!";
      dn.statusColor = "#06d6a0";
    }

    // ----------------------------------------
    // HELPER GRAFICI COMUNI
    // ----------------------------------------
    function drawHearts(x, y, hp, maxHp = 3) {
      for (let i = 0; i < maxHp; i++) {
        const hx = x + i * 18;
        oc.fillStyle = i < hp ? "#ef476f" : "#3a3a4d";
        oc.fillRect(hx + 2, y, 4, 4);
        oc.fillRect(hx + 8, y, 4, 4);
        oc.fillRect(hx, y + 2, 14, 5);
        oc.fillRect(hx + 2, y + 7, 10, 3);
        oc.fillRect(hx + 4, y + 10, 6, 2);
        oc.fillRect(hx + 6, y + 12, 2, 2);
      }
    }

    function drawMiniFace(x, y, shirt, hair, style = "parted", strawHat = false) {
      const rx = Math.round(x);
      const ry = Math.round(y);
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(rx + 3, ry + 11, 16, 10);
      oc.fillStyle = shirt;
      oc.fillRect(rx + 4, ry + 12, 14, 8);
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(rx + 4, ry + 1, 14, 11);
      oc.fillStyle = "#ffcdb2";
      oc.fillRect(rx + 5, ry + 2, 12, 9);

      if (strawHat) {
        oc.fillStyle = "#e9c46a";
        oc.fillRect(rx, ry + 2, 22, 3);
        oc.fillRect(rx + 4, ry - 3, 14, 5);
        oc.fillStyle = "#e63946";
        oc.fillRect(rx + 4, ry + 1, 14, 2);
      } else {
        oc.fillStyle = hair;
        if (style === "cap") {
          oc.fillStyle = "#1d3557";
          oc.fillRect(rx + 4, ry, 14, 4);
          oc.fillStyle = "#457b9d";
          oc.fillRect(rx + 5, ry + 3, 12, 2);
        } else {
          oc.fillRect(rx + 4, ry, 14, 4);
        }
      }

      oc.fillStyle = "#111";
      oc.fillRect(rx + 7, ry + 6, 2, 2);
      oc.fillRect(rx + 13, ry + 6, 2, 2);
    }

    function drawTvFrameOverlay() {
      // Bordo leggero da schermo TV + etichetta canale in alto a destra
      oc.strokeStyle = "#222436";
      oc.lineWidth = 4;
      oc.strokeRect(2, 2, W - 4, H - 4);

      // Scanline CRT discretissime
      oc.fillStyle = "rgba(0, 0, 0, 0.07)";
      for (let y = 0; y < H; y += 4) {
        oc.fillRect(0, y, W, 1);
      }

      if (mode !== "crt_off") {
        const meta = CHANNEL_META[currentChannel];
        oc.fillStyle = "rgba(10, 10, 18, 0.78)";
        oc.fillRect(W - 86, 8, 76, 18);
        oc.strokeStyle = meta.color;
        oc.lineWidth = 1.5;
        oc.strokeRect(W - 86, 8, 76, 18);
        oc.fillStyle = "#06d6a0";
        oc.font = "bold 10px monospace";
        oc.textAlign = "center";
        oc.fillText(`${meta.code} • TV`, W - 48, 20);
      }
    }

    function drawModal(title, lines, footer, accent = "#ffd166") {
      const mW = 384;
      const mH = 144;
      const mX = (W - mW) / 2;
      const mY = (H - mH) / 2;

      oc.fillStyle = "rgba(10, 12, 22, 0.93)";
      oc.fillRect(mX, mY, mW, mH);
      oc.strokeStyle = accent;
      oc.lineWidth = 3;
      oc.strokeRect(mX, mY, mW, mH);

      oc.textAlign = "center";
      oc.fillStyle = accent;
      oc.font = "bold 14px monospace";
      oc.fillText(title, W / 2, mY + 26);

      oc.fillStyle = "#f4f4f8";
      oc.font = "bold 11px monospace";
      lines.forEach((ln, idx) => {
        oc.fillText(ln, W / 2, mY + 52 + idx * 17);
      });

      oc.fillStyle = "#06d6a0";
      oc.font = "bold 11px monospace";
      oc.fillText(footer, W / 2, mY + mH - 16);
    }

    // ----------------------------------------
    // RENDER CH 01: ATTACK ON TITAN
    // ----------------------------------------
    function drawCh1(now) {
      // Cielo tramonto drammatico
      const sky = oc.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#370617");
      sky.addColorStop(0.5, "#9d0208");
      sky.addColorStop(1, "#f48c06");
      oc.fillStyle = sky;
      oc.fillRect(0, 0, W, H);

      // Vapore del Gigante
      oc.fillStyle = "rgba(255, 240, 230, 0.16)";
      for (let i = 0; i < 6; i++) {
        const sx = 150 + i * 36 + Math.sin(now / 400 + i) * 10;
        const sy = 155 - ((now / 18 + i * 28) % 130);
        oc.beginPath();
        oc.arc(sx, sy, 18 + (i % 3) * 6, 0, Math.PI * 2);
        oc.fill();
      }

      // Gigante pixel-art dietro le mura
      const titanDrop = mode === "ch1_win" ? Math.min(130, modeTime * 150) : 0;
      const titanShake = aot.titanHurt > 0 ? Math.sin(now / 25) * 6 : 0;
      const tx = W / 2 + titanShake;
      const ty = 22 + titanDrop;

      // Spalle e collo
      oc.fillStyle = "#8d2b24";
      oc.fillRect(tx - 84, ty + 112, 168, 86);
      oc.fillStyle = "#e09f7d";
      oc.fillRect(tx - 78, ty + 116, 156, 80);
      // Fasce muscolari
      oc.fillStyle = "#c45d4b";
      oc.fillRect(tx - 54, ty + 124, 34, 40);
      oc.fillRect(tx + 20, ty + 124, 34, 40);
      oc.fillRect(tx - 24, ty + 104, 48, 30);

      // Testa gigante
      oc.fillStyle = "#5c1a16";
      oc.fillRect(tx - 46, ty + 18, 92, 92);
      oc.fillStyle = aot.titanHurt > 0 ? "#ffb4a2" : "#e5a988";
      oc.fillRect(tx - 42, ty + 22, 84, 84);
      // Capelli arruffati
      oc.fillStyle = "#2b1d19";
      oc.fillRect(tx - 44, ty + 14, 88, 22);
      oc.fillRect(tx - 48, ty + 26, 10, 32);
      oc.fillRect(tx + 38, ty + 26, 10, 32);
      // Occhi inquietanti
      oc.fillStyle = "#ffffff";
      oc.fillRect(tx - 28, ty + 48, 18, 12);
      oc.fillRect(tx + 10, ty + 48, 18, 12);
      oc.fillStyle = "#111111";
      oc.fillRect(tx - 21, ty + 52, 6, 6);
      oc.fillRect(tx + 15, ty + 52, 6, 6);
      // Ghigno gigante
      oc.fillStyle = "#4a0e0e";
      oc.fillRect(tx - 28, ty + 76, 56, 18);
      oc.fillStyle = "#fdfcf8";
      for (let i = 0; i < 6; i++) {
        oc.fillRect(tx - 25 + i * 9, ty + 77, 7, 7);
        oc.fillRect(tx - 25 + i * 9, ty + 87, 7, 6);
      }

      // Bersaglio lampeggiante sulla collottola/collo
      if (mode === "ch1_play") {
        const pulse = 1 + Math.sin(now / 120) * 0.15;
        oc.strokeStyle = "#ffd166";
        oc.lineWidth = 2;
        oc.beginPath();
        oc.arc(tx, ty + 118, 15 * pulse, 0, Math.PI * 2);
        oc.stroke();
        oc.beginPath();
        oc.moveTo(tx - 22, ty + 118);
        oc.lineTo(tx + 22, ty + 118);
        oc.moveTo(tx, ty + 96);
        oc.lineTo(tx, ty + 140);
        oc.stroke();
      }

      // Mura di Shiganshina in basso
      oc.fillStyle = "#4a4e69";
      oc.fillRect(0, 174, W, 114);
      oc.fillStyle = "#6c757d";
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 13; c++) {
          oc.fillRect(c * 40 + (r % 2) * 18, 178 + r * 26, 36, 22);
        }
      }
      // Tetti laterali
      oc.fillStyle = "#7f4f24";
      oc.fillRect(0, 156, 108, 24);
      oc.fillRect(W - 108, 156, 108, 24);

      // Albi sul tetto a destra che chiede aiuto
      drawMiniFace(W - 70, 134 + Math.sin(now / 150) * 2, FRIENDS_DB.albi.shirtColor, FRIENDS_DB.albi.hairColor, FRIENDS_DB.albi.hairStyle);
      // Nick sul tetto a sinistra con cavi Movimento Tridimensionale
      const nickX = aot.slashAnim > 0 ? 90 + (1 - aot.slashAnim) * 240 : 42;
      const nickY = aot.slashAnim > 0 ? 134 - Math.sin(aot.slashAnim * Math.PI) * 55 : 134;
      if (aot.slashAnim > 0) {
        oc.strokeStyle = "#e0e1dd";
        oc.lineWidth = 1.5;
        oc.beginPath();
        oc.moveTo(nickX + 10, nickY + 12);
        oc.lineTo(tx - 40, ty + 100);
        oc.moveTo(nickX + 10, nickY + 12);
        oc.lineTo(tx + 40, ty + 100);
        oc.stroke();
      }
      drawMiniFace(nickX, nickY, "#262b36", "#261f1b", "messy_fringe");

      // Effetto taglio diagonale luminoso
      if (aot.slashAnim > 0) {
        oc.save();
        oc.strokeStyle = `rgba(255, 255, 255, ${aot.slashAnim})`;
        oc.lineWidth = 6 * aot.slashAnim;
        oc.beginPath();
        oc.moveTo(tx - 88, ty + 150);
        oc.lineTo(tx + 88, ty + 78);
        oc.stroke();
        oc.restore();
      }

      // HUD AoT in alto a sinistra
      oc.fillStyle = "rgba(12, 12, 22, 0.8)";
      oc.fillRect(10, 8, 195, 38);
      oc.strokeStyle = "#e63946";
      oc.lineWidth = 1.5;
      oc.strokeRect(10, 8, 195, 38);
      drawHearts(18, 14, aot.hp, 3);
      oc.fillStyle = "#ffd166";
      oc.font = "bold 11px monospace";
      oc.textAlign = "left";
      oc.fillText(`TAGLI: ${aot.hits}/${aot.targetHits}`, 92, 26);
      oc.fillStyle = "#e0fbfc";
      oc.font = "bold 9px monospace";
      oc.fillText("COLLOTTOLA GIGANTE", 18, 41);

      // Barra tempismo doppio taglio in basso
      const bW = 340;
      const bH = 24;
      const bX = (W - bW) / 2;
      const bY = 236;

      oc.fillStyle = "rgba(12, 12, 22, 0.9)";
      oc.fillRect(bX - 8, bY - 6, bW + 16, bH + 12);
      oc.strokeStyle = "#ffd166";
      oc.lineWidth = 2;
      oc.strokeRect(bX - 8, bY - 6, bW + 16, bH + 12);

      // Sfondo barra
      oc.fillStyle = "#2b2d42";
      oc.fillRect(bX, bY, bW, bH);

      // Zona critica verde + centro oro
      const zX = bX + (aot.zoneCenter - aot.zoneHalf) * bW;
      const zW = aot.zoneHalf * 2 * bW;
      oc.fillStyle = "#06d6a0";
      oc.fillRect(zX, bY, zW, bH);
      oc.fillStyle = "#ffd166";
      oc.fillRect(bX + aot.zoneCenter * bW - 3, bY, 6, bH);

      // Cursore lama mobile
      const curX = bX + aot.cursor * bW;
      oc.fillStyle = "#ffffff";
      oc.fillRect(curX - 3, bY - 4, 6, bH + 8);
      oc.strokeStyle = "#1d1e2c";
      oc.lineWidth = 1.5;
      oc.strokeRect(curX - 3, bY - 4, 6, bH + 8);

      // Feedback testuale
      if (aot.feedbackTimer > 0) {
        oc.fillStyle = "rgba(10, 10, 18, 0.8)";
        oc.fillRect(88, 206, 304, 18);
        oc.fillStyle = aot.feedbackColor;
        oc.font = "bold 11px monospace";
        oc.textAlign = "center";
        oc.fillText(aot.feedback, W / 2, 219);
      }
    }

    // ----------------------------------------
    // RENDER CH 02: ONE PIECE (GOM GOM RIMBALZO)
    // ----------------------------------------
    function drawCh2(now) {
      // Cielo Grand Line
      const sky = oc.createLinearGradient(0, 0, 0, 105);
      sky.addColorStop(0, "#0077b6");
      sky.addColorStop(1, "#90e0ef");
      oc.fillStyle = sky;
      oc.fillRect(0, 0, W, 105);

      // Nuvole
      oc.fillStyle = "rgba(255,255,255,0.85)";
      oc.fillRect(60 + ((now / 45) % 420) - 60, 26, 52, 10);
      oc.fillRect(240 + ((now / 60) % 340) - 80, 44, 66, 12);

      // Mare animato a 3 fasce/corsie
      oc.fillStyle = "#023e8a";
      oc.fillRect(0, 74, W, H - 74);

      LANE_Y.forEach((ly, idx) => {
        oc.fillStyle = idx % 2 === 0 ? "#0077b6" : "#005f99";
        oc.fillRect(0, ly - 26, W, 52);

        // Onde animate
        oc.fillStyle = "rgba(144, 224, 239, 0.25)";
        const waveOff = (now / 12 + idx * 35) % 48;
        for (let wx = -48; wx < W + 48; wx += 48) {
          oc.fillRect(wx - waveOff, ly + 14, 22, 3);
        }
      });

      // Zona di parata evidenziata davanti a Nick (x: 96..154)
      LANE_Y.forEach((ly, idx) => {
        const activeLane = idx === op.lane;
        oc.fillStyle = activeLane ? "rgba(6, 214, 160, 0.22)" : "rgba(255, 255, 255, 0.06)";
        oc.fillRect(96, ly - 20, 58, 40);
        oc.strokeStyle = activeLane ? "#06d6a0" : "rgba(255,255,255,0.22)";
        oc.lineWidth = activeLane ? 2 : 1;
        oc.strokeRect(96, ly - 20, 58, 40);
      });

      // Barca Pirata dei nostri a sinistra (ponte multipiano)
      oc.fillStyle = "#582f0e";
      oc.fillRect(14, 70, 76, 166);
      oc.fillStyle = "#9c6644";
      oc.fillRect(18, 74, 68, 158);
      // Albero e vela bianca con teschio pixel
      oc.fillStyle = "#3f2411";
      oc.fillRect(36, 48, 6, 190);
      oc.fillStyle = "#f8f9fa";
      oc.fillRect(16, 52, 46, 22);
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(34, 58, 10, 8);
      // Albi sul ponte in alto a fare il tifo
      drawMiniFace(24, 80, FRIENDS_DB.albi.shirtColor, FRIENDS_DB.albi.hairColor, FRIENDS_DB.albi.hairStyle);

      // Nick sulla corsia selezionata (con effetto Gom Gom gonfiato quando premi A!)
      const ny = LANE_Y[op.lane] - 12;
      if (op.inflateTimer > 0) {
        oc.fillStyle = "rgba(255, 209, 102, 0.45)";
        oc.beginPath();
        oc.arc(82, ny + 12, 22, 0, Math.PI * 2);
        oc.fill();
        oc.strokeStyle = "#ffd166";
        oc.lineWidth = 2;
        oc.stroke();
      }
      drawMiniFace(68, ny, "#e63946", "#3d2b1f", "cap", true);

      // Nave della Marina a destra
      const mShake = op.shipShake > 0 ? Math.sin(now / 20) * 5 : 0;
      const mDrop = mode === "ch2_win" ? Math.min(140, modeTime * 120) : 0;
      const mx = 392 + mShake;
      const my = 66 + mDrop;

      oc.fillStyle = "#2b2d42";
      oc.fillRect(mx, my, 78, 174);
      oc.fillStyle = "#ced4da";
      oc.fillRect(mx + 4, my + 4, 70, 166);
      // Bandiera Marina blu
      oc.fillStyle = "#0077b6";
      oc.fillRect(mx + 22, my - 22, 40, 22);
      oc.fillStyle = "#ffffff";
      oc.font = "bold 9px monospace";
      oc.textAlign = "center";
      oc.fillText("MARINE", mx + 42, my - 8);

      // 3 cannoni della Marina allineati alle 3 corsie
      LANE_Y.forEach((ly, idx) => {
        const cy = ly + mDrop;
        oc.fillStyle = "#1d1e2c";
        oc.fillRect(mx - 12, cy - 8, 22, 16);
        oc.fillStyle = "#495057";
        oc.fillRect(mx - 10, cy - 6, 18, 12);

        // Telegraph lampo giallo prima dello sparo
        const tel = op.telegraphs.find((t) => t.lane === idx);
        if (tel) {
          oc.fillStyle = Math.floor(now / 70) % 2 === 0 ? "#ffd166" : "#ff006e";
          oc.beginPath();
          oc.arc(mx - 14, cy, 9, 0, Math.PI * 2);
          oc.fill();
        }
      });

      // Palle di cannone
      op.balls.forEach((b) => {
        const by = LANE_Y[b.lane];
        // Scia
        oc.fillStyle = b.reflected ? "rgba(6, 214, 160, 0.5)" : "rgba(255, 120, 40, 0.45)";
        oc.beginPath();
        oc.arc(b.x + (b.reflected ? -12 : 12), by, 7, 0, Math.PI * 2);
        oc.fill();

        // Palla
        oc.fillStyle = b.reflected ? "#06d6a0" : "#1d1e2c";
        oc.beginPath();
        oc.arc(b.x, by, 10, 0, Math.PI * 2);
        oc.fill();
        oc.strokeStyle = b.reflected ? "#ffffff" : "#ffd166";
        oc.lineWidth = 2;
        oc.stroke();
        // Riflesso
        oc.fillStyle = "#ffffff";
        oc.fillRect(b.x - 4, by - 4, 3, 3);
      });

      // Esplosioni
      op.explosions.forEach((ex) => {
        const r = (1 - ex.life / ex.maxLife) * 26 + 6;
        oc.fillStyle = `rgba(255, 180, 50, ${ex.life / ex.maxLife})`;
        oc.beginPath();
        oc.arc(ex.x, ex.y, r, 0, Math.PI * 2);
        oc.fill();
      });

      // HUD One Piece
      oc.fillStyle = "rgba(10, 15, 28, 0.84)";
      oc.fillRect(10, 8, 224, 36);
      oc.strokeStyle = "#00b4d8";
      oc.lineWidth = 1.5;
      oc.strokeRect(10, 8, 224, 36);
      drawHearts(18, 14, op.hp, 3);
      oc.fillStyle = "#ffd166";
      oc.font = "bold 11px monospace";
      oc.textAlign = "left";
      oc.fillText(`RESPINTI: ${op.hits}/${op.targetHits}`, 90, 26);
      oc.fillStyle = "#90e0ef";
      oc.font = "bold 9px monospace";
      oc.fillText("▲▼ CORSIA • [A] PARATA GOM GOM", 18, 39);

      if (op.feedbackTimer > 0) {
        oc.fillStyle = "rgba(10, 10, 20, 0.82)";
        oc.fillRect(80, H - 28, 320, 18);
        oc.fillStyle = op.feedbackColor;
        oc.font = "bold 11px monospace";
        oc.textAlign = "center";
        oc.fillText(op.feedback, W / 2, H - 15);
      }
    }

    // ----------------------------------------
    // RENDER CH 03: DEATH NOTE (40s + LA PATATINA)
    // ----------------------------------------
    function drawCh3(now) {
      // Stanza buia stile Light
      oc.fillStyle = "#0d0c18";
      oc.fillRect(0, 0, W, H);

      // Chiarore bluastro da finestra laterale
      oc.fillStyle = "rgba(58, 134, 255, 0.08)";
      oc.fillRect(18, 20, 90, 120);

      // Silhouette di Ryuk nell'angolo destro con occhi gialli
      oc.fillStyle = "#161524";
      oc.beginPath();
      oc.arc(418, 92, 34, 0, Math.PI * 2);
      oc.fill();
      oc.fillRect(386, 118, 64, 70);
      // Capelli a punta di Ryuk
      for (let i = 0; i < 5; i++) {
        oc.fillRect(390 + i * 12, 46 + (i % 2) * 8, 8, 20);
      }
      // Occhi gialli brillanti + sorriso
      oc.fillStyle = "#ffd166";
      oc.fillRect(403, 86, 9, 6);
      oc.fillRect(424, 86, 9, 6);
      oc.fillStyle = "#111";
      oc.fillRect(407, 88, 3, 3);
      oc.fillRect(427, 88, 3, 3);
      oc.fillStyle = "#e0e1dd";
      oc.fillRect(404, 102, 28, 4);

      // Telecamera di L al centro in alto
      const ledCol = dn.lState === "safe" ? "#06d6a0"
        : dn.lState === "warn" ? (Math.floor(now / 90) % 2 === 0 ? "#ffd166" : "#ff9f1c")
          : "#ef476f";

      oc.fillStyle = "#2b2d42";
      oc.fillRect(W / 2 - 42, 10, 84, 26);
      oc.strokeStyle = ledCol;
      oc.lineWidth = 2;
      oc.strokeRect(W / 2 - 42, 10, 84, 26);
      oc.fillStyle = ledCol;
      oc.beginPath();
      oc.arc(W / 2 - 26, 23, 6, 0, Math.PI * 2);
      oc.fill();
      oc.fillStyle = "#ffffff";
      oc.font = "bold 10px monospace";
      oc.textAlign = "left";
      oc.fillText(
        dn.lState === "safe" ? "L: VIA LIBERA" : dn.lState === "warn" ? "ATTENZIONE!" : "L OSSERVA!",
        W / 2 - 14,
        27
      );

      // Quando L osserva (RED): occhi giganti di L + scansione rossa
      if (dn.lState === "watch") {
        oc.fillStyle = "rgba(239, 71, 111, 0.14)";
        oc.fillRect(0, 0, W, H);
        // Linea laser di scansione
        const scanY = 44 + ((now / 4) % 220);
        oc.fillStyle = "rgba(239, 71, 111, 0.5)";
        oc.fillRect(0, scanY, W, 3);

        // Occhi stilizzati di L
        const ex = W / 2;
        const ey = 66;
        oc.fillStyle = "rgba(255, 255, 255, 0.92)";
        oc.fillRect(ex - 54, ey - 10, 38, 18);
        oc.fillRect(ex + 16, ey - 10, 38, 18);
        oc.strokeStyle = "#111";
        oc.lineWidth = 3;
        oc.strokeRect(ex - 54, ey - 10, 38, 18);
        oc.strokeRect(ex + 16, ey - 10, 38, 18);
        oc.fillStyle = "#111";
        oc.fillRect(ex - 38, ey - 5, 9, 9);
        oc.fillRect(ex + 29, ey - 5, 9, 9);
      }

      // Scrivania in basso
      oc.fillStyle = "#3d2616";
      oc.fillRect(0, 152, W, 136);
      oc.fillStyle = "#58371f";
      oc.fillRect(0, 152, W, 8);

      // Quaderno DEATH NOTE aperto al centro
      const nbX = 114;
      const nbY = 112;
      const nbW = 252;
      const nbH = 112;
      oc.fillStyle = "#111118";
      oc.fillRect(nbX - 6, nbY - 4, nbW + 12, nbH + 8);
      oc.fillStyle = "#f1efe7";
      oc.fillRect(nbX, nbY, nbW, nbH);
      // Linea centrale del quaderno
      oc.fillStyle = "#adb5bd";
      oc.fillRect(W / 2 - 1, nbY, 2, nbH);
      // Righe della pagina
      oc.fillStyle = "#d8d4c8";
      for (let ry = nbY + 22; ry < nbY + nbH - 8; ry += 16) {
        oc.fillRect(nbX + 10, ry, nbW - 20, 1);
      }

      // Titolo sulla pagina sinistra
      oc.fillStyle = "#2b2d42";
      oc.font = "bold 11px monospace";
      oc.textAlign = "center";
      oc.fillText("DEATH NOTE", nbX + 62, nbY + 20);
      oc.font = "bold 9px monospace";
      oc.fillStyle = "#6c757d";
      oc.fillText("40 sec rule", nbX + 62, nbY + 38);

      // Nome "A L B I" sulla pagina destra che scompare man mano che cancelli!
      const letters = ["A", "L", "B", "I"];
      letters.forEach((ch, idx) => {
        const threshold = (idx + 1) / letters.length;
        const alpha = Math.max(0, Math.min(1, (threshold - dn.erase) * letters.length));
        if (alpha > 0.02) {
          oc.fillStyle = `rgba(20, 16, 28, ${alpha})`;
          oc.font = "bold 24px monospace";
          oc.textAlign = "center";
          oc.fillText(ch, W / 2 + 24 + idx * 25, nbY + 62);
        }
      });

      // Gomma da cancellare animata quando tieni premuto A
      const erasingNow = mode === "ch3_play" && inputDown.a && !dn.aWaitRelease;
      if (erasingNow) {
        const gx = W / 2 + 16 + dn.erase * 82 + Math.sin(now / 35) * 6;
        const gy = nbY + 52 + Math.cos(now / 45) * 4;
        oc.fillStyle = "#ff4d6d";
        oc.fillRect(gx - 10, gy - 6, 20, 12);
        oc.fillStyle = "#90e0ef";
        oc.fillRect(gx - 10, gy - 6, 8, 12);
        oc.strokeStyle = "#1d1e2c";
        oc.lineWidth = 1.5;
        oc.strokeRect(gx - 10, gy - 6, 20, 12);
      }

      // Gag della patatina quando L guarda e Nick sta fermo!
      if (dn.lState === "watch" && !erasingNow && dn.caughtFlash <= 0) {
        // Sacchetto di patatine a sinistra
        oc.fillStyle = "#e63946";
        oc.fillRect(26, 152, 54, 68);
        oc.strokeStyle = "#ffd166";
        oc.lineWidth = 2;
        oc.strokeRect(26, 152, 54, 68);
        oc.fillStyle = "#ffd166";
        oc.font = "bold 10px monospace";
        oc.textAlign = "center";
        oc.fillText("CHIPS", 53, 188);

        // Fumetto iconico
        oc.fillStyle = "#fdfcf8";
        oc.fillRect(14, 96, 186, 34);
        oc.strokeStyle = "#1d1e2c";
        oc.lineWidth = 2;
        oc.strokeRect(14, 96, 186, 34);
        oc.fillStyle = "#1d1e2c";
        oc.font = "bold 9px monospace";
        oc.fillText("Prendo una patatina...", 107, 110);
        oc.fillText("E LA MANGIO! *CRUNCH*", 107, 123);
      }

      // Timer 40s + Sospetti in alto a sinistra
      oc.fillStyle = "rgba(12, 12, 24, 0.88)";
      oc.fillRect(10, 8, 154, 42);
      oc.strokeStyle = dn.timeLeft < 10 ? "#ef476f" : "#9d4edd";
      oc.lineWidth = 1.5;
      oc.strokeRect(10, 8, 154, 42);
      oc.textAlign = "left";
      oc.fillStyle = dn.timeLeft < 10 ? "#ef476f" : "#ffffff";
      oc.font = "bold 14px monospace";
      oc.fillText(`⏱ ${dn.timeLeft.toFixed(1)}s`, 18, 27);
      oc.fillStyle = "#ffd166";
      oc.font = "bold 10px monospace";
      oc.fillText(`SOSPETTI L: ${dn.strikes}/${dn.maxStrikes}`, 18, 43);

      // Barra progresso cancellatura in basso
      const pW = 300;
      const pX = (W - pW) / 2;
      const pY = 238;
      oc.fillStyle = "rgba(12, 12, 24, 0.9)";
      oc.fillRect(pX - 8, pY - 6, pW + 16, 26);
      oc.fillStyle = "#2b2d42";
      oc.fillRect(pX, pY, pW, 14);
      oc.fillStyle = "#06d6a0";
      oc.fillRect(pX, pY, Math.round(pW * dn.erase), 14);
      oc.strokeStyle = "#ffffff";
      oc.lineWidth = 1.5;
      oc.strokeRect(pX, pY, pW, 14);

      oc.fillStyle = "#ffffff";
      oc.font = "bold 10px monospace";
      oc.textAlign = "center";
      oc.fillText(`NOME CANCELLATO: ${Math.round(dn.erase * 100)}%`, W / 2, pY + 11);

      // Riga istruzioni / stato
      oc.fillStyle = dn.statusColor;
      oc.font = "bold 10px monospace";
      oc.fillText(dn.statusMsg, W / 2, H - 10);

      if (dn.caughtFlash > 0) {
        oc.fillStyle = `rgba(239, 71, 111, ${dn.caughtFlash * 0.45})`;
        oc.fillRect(0, 0, W, H);
      }
    }

    // ----------------------------------------
    // RENDER EFFETTO ZAPPING (STATIC) & SPEGNIMENTO CRT
    // ----------------------------------------
    function drawStaticScreen() {
      oc.fillStyle = "#11121a";
      oc.fillRect(0, 0, W, H);

      // Neve pixelata da vecchia TV
      for (let i = 0; i < 420; i++) {
        const nx = Math.random() * W;
        const ny = Math.random() * H;
        const gCol = Math.floor(80 + Math.random() * 175);
        oc.fillStyle = `rgb(${gCol},${gCol},${gCol})`;
        oc.fillRect(nx, ny, 6 + Math.random() * 12, 3);
      }

      const meta = CHANNEL_META[currentChannel];
      oc.fillStyle = "rgba(10, 12, 22, 0.88)";
      oc.fillRect(76, 98, 328, 92);
      oc.strokeStyle = meta.color;
      oc.lineWidth = 3;
      oc.strokeRect(76, 98, 328, 92);

      oc.textAlign = "center";
      oc.fillStyle = "#06d6a0";
      oc.font = "bold 16px monospace";
      oc.fillText(`SINTONIZZAZIONE ${meta.code}...`, W / 2, 126);
      oc.fillStyle = "#ffffff";
      oc.font = "bold 18px monospace";
      oc.fillText(meta.title, W / 2, 154);
      oc.fillStyle = "#ffd166";
      oc.font = "bold 11px monospace";
      oc.fillText(meta.sub, W / 2, 176);
    }

    function drawCrtOff() {
      oc.fillStyle = "#05050a";
      oc.fillRect(0, 0, W, H);

      const t = Math.min(1, modeTime / 0.95);
      if (t < 0.18) {
        oc.fillStyle = "#ffffff";
        oc.fillRect(0, 0, W, H);
      } else if (t < 0.58) {
        const p = (t - 0.18) / 0.40;
        const h = Math.max(3, H * (1 - p));
        oc.fillStyle = "#e0fbfc";
        oc.fillRect(0, (H - h) / 2, W, h);
      } else if (t < 0.88) {
        const p = (t - 0.58) / 0.30;
        const w = Math.max(6, W * (1 - p));
        oc.fillStyle = "#ffffff";
        oc.fillRect((W - w) / 2, H / 2 - 2, w, 4);
      } else {
        const p = (t - 0.88) / 0.12;
        oc.fillStyle = `rgba(255, 255, 255, ${1 - p})`;
        oc.beginPath();
        oc.arc(W / 2, H / 2, 4 * (1 - p) + 1, 0, Math.PI * 2);
        oc.fill();
      }
    }

    // ----------------------------------------
    // LOOP PRINCIPALE DEL MINIGIOCO TV
    // ----------------------------------------
    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      modeTime += dt;

      overlay.tickExit(dt);
      if (!mode.endsWith("_play")) overlay.resetExit();

      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);

      // --- LOGICA PER FASE ---
      if (mode === "static") {
        if (modeTime >= 1.15 || (modeTime > 0.35 && justPressed("a"))) {
          mode = nextModeAfterStatic;
          modeTime = 0;
          if (mode === "ch1_ready") initCh1();
          if (mode === "ch2_ready") initCh2();
          if (mode === "ch3_ready") initCh3();
        }
      }
      // ========== CH 01: ATTACK ON TITAN ==========
      else if (mode === "ch1_ready") {
        if (justPressed("a")) {
          initCh1();
          mode = "ch1_play";
          modeTime = 0;
          EXTRA.playJingle([440, 587], 0.06, "triangle", 0.045);
        } else if (justPressed("b")) {
          closeTv(false);
          return;
        }
      } else if (mode === "ch1_play") {
        aot.cursor += aot.dir * aot.speed * dt;
        if (aot.cursor >= 1) { aot.cursor = 1; aot.dir = -1; }
        if (aot.cursor <= 0) { aot.cursor = 0; aot.dir = 1; }

        if (aot.slashAnim > 0) aot.slashAnim = Math.max(0, aot.slashAnim - dt * 2.4);
        if (aot.titanHurt > 0) aot.titanHurt = Math.max(0, aot.titanHurt - dt);
        if (aot.feedbackTimer > 0) aot.feedbackTimer = Math.max(0, aot.feedbackTimer - dt);

        if (justPressed("a")) {
          const dist = Math.abs(aot.cursor - aot.zoneCenter);
          if (dist <= aot.zoneHalf) {
            aot.hits++;
            aot.slashAnim = 1.0;
            aot.titanHurt = 0.45;
            shakeTimer = 0.25;
            flashColor = "#ffffff";
            flashTimer = 0.16;
            EXTRA.playJingle([660, 880, 1175], 0.045, "square", 0.05);

            if (aot.hits >= aot.targetHits) {
              game.setFlag("albi_ch_cleared", Math.max(1, Number(game.getFlag("albi_ch_cleared") || 0)));
              mode = "ch1_win";
              modeTime = 0;
              EXTRA.playSuccess();
            } else {
              aot.feedback = `TAGLIO PERFETTO! (${aot.hits}/${aot.targetHits}) PIÙ VELOCE!`;
              aot.feedbackColor = "#06d6a0";
              aot.feedbackTimer = 1.4;
              setupAotRound();
            }
          } else {
            aot.hp--;
            shakeTimer = 0.28;
            flashColor = "#ef476f";
            flashTimer = 0.2;
            EXTRA.playError();
            aot.feedback = "MANCATO! IL GIGANTE TI HA SCACCIATO!";
            aot.feedbackColor = "#ef476f";
            aot.feedbackTimer = 1.3;
            if (aot.hp <= 0) {
              mode = "ch1_fail";
              modeTime = 0;
            }
          }
        } else if (justPressed("b") && overlay.tryExit()) {
          closeTv(false);
          return;
        }
      } else if (mode === "ch1_fail") {
        if (modeTime > 0.35 && justPressed("a")) {
          initCh1();
          mode = "ch1_play";
          modeTime = 0;
        } else if (modeTime > 0.35 && justPressed("b")) {
          closeTv(false);
          return;
        }
      } else if (mode === "ch1_win") {
        if (modeTime > 0.45 && justPressed("a")) {
          triggerZapping(2, "ch2_ready");
        }
      }
      // ========== CH 02: ONE PIECE ==========
      else if (mode === "ch2_ready") {
        if (justPressed("a")) {
          initCh2();
          mode = "ch2_play";
          modeTime = 0;
          EXTRA.playJingle([440, 587], 0.06, "triangle", 0.045);
        } else if (justPressed("b")) {
          closeTv(false);
          return;
        }
      } else if (mode === "ch2_play") {
        if (justPressed("up")) {
          op.lane = Math.max(0, op.lane - 1);
          playBeep(560, 0.03, "triangle", 0.035);
        } else if (justPressed("down")) {
          op.lane = Math.min(2, op.lane + 1);
          playBeep(440, 0.03, "triangle", 0.035);
        } else if (justPressed("b") && overlay.tryExit()) {
          closeTv(false);
          return;
        }

        if (op.inflateTimer > 0) op.inflateTimer = Math.max(0, op.inflateTimer - dt);
        if (op.swingCooldown > 0) op.swingCooldown = Math.max(0, op.swingCooldown - dt);
        if (op.shipShake > 0) op.shipShake = Math.max(0, op.shipShake - dt);
        if (op.feedbackTimer > 0) op.feedbackTimer = Math.max(0, op.feedbackTimer - dt);

        // Parata Gom Gom con [A]
        if (justPressed("a") && op.swingCooldown <= 0) {
          op.inflateTimer = 0.22;
          op.swingCooldown = 0.20;
          const targetBall = op.balls.find(
            (b) => !b.reflected && b.lane === op.lane && b.x >= 88 && b.x <= 160
          );
          if (targetBall) {
            targetBall.reflected = true;
            targetBall.vx = 430;
            op.feedback = "GOM GOM RIMBALZO!!";
            op.feedbackColor = "#06d6a0";
            op.feedbackTimer = 0.9;
            EXTRA.playJingle([520, 780], 0.04, "square", 0.045);
          } else {
            playBeep(240, 0.05, "triangle", 0.03);
          }
        }

        // Spawn telegraph cannoni (smette se stanno già arrivando i colpi vincenti)
        const reflectedInFlight = op.balls.filter((b) => b.reflected).length;
        if (op.hits + reflectedInFlight < op.targetHits) {
          op.spawnTimer -= dt;
          if (op.spawnTimer <= 0) {
            op.spawnTimer = Math.max(0.95, 1.55 - op.hits * 0.09);
            const lane = Math.floor(Math.random() * 3);
            op.telegraphs.push({ lane, timer: 0.42 });
            playBeep(310 + lane * 45, 0.05, "sawtooth", 0.03);
          }
        }

        // Aggiorna telegraphs -> sparo palla di cannone
        for (let i = op.telegraphs.length - 1; i >= 0; i--) {
          op.telegraphs[i].timer -= dt;
          if (op.telegraphs[i].timer <= 0) {
            const lane = op.telegraphs[i].lane;
            op.telegraphs.splice(i, 1);
            const speed = 158 + op.hits * 17;
            op.balls.push({ lane, x: 382, vx: -speed, reflected: false });
            playBeep(150, 0.08, "sawtooth", 0.045);
          }
        }

        // Aggiorna palle di cannone
        for (let i = op.balls.length - 1; i >= 0; i--) {
          const b = op.balls[i];
          b.x += b.vx * dt;

          if (b.reflected && b.x >= 386) {
            op.balls.splice(i, 1);
            op.hits++;
            op.shipShake = 0.35;
            shakeTimer = 0.2;
            op.explosions.push({ x: 392, y: LANE_Y[b.lane], life: 0.42, maxLife: 0.42 });
            EXTRA.playJingle([320, 220], 0.05, "sawtooth", 0.05);

            if (op.hits >= op.targetHits) {
              game.setFlag("albi_ch_cleared", Math.max(2, Number(game.getFlag("albi_ch_cleared") || 0)));
              mode = "ch2_win";
              modeTime = 0;
              EXTRA.playSuccess();
            }
          } else if (!b.reflected && b.x <= 78) {
            op.balls.splice(i, 1);
            op.hp--;
            shakeTimer = 0.28;
            flashColor = "#ef476f";
            flashTimer = 0.18;
            op.explosions.push({ x: 82, y: LANE_Y[b.lane], life: 0.38, maxLife: 0.38 });
            EXTRA.playError();
            op.feedback = "COLPITI!! OCCHIO ALLA CORSIA!";
            op.feedbackColor = "#ef476f";
            op.feedbackTimer = 1.1;

            if (op.hp <= 0) {
              mode = "ch2_fail";
              modeTime = 0;
            }
          }
        }

        // Aggiorna esplosioni
        for (let i = op.explosions.length - 1; i >= 0; i--) {
          op.explosions[i].life -= dt;
          if (op.explosions[i].life <= 0) op.explosions.splice(i, 1);
        }
      } else if (mode === "ch2_fail") {
        if (modeTime > 0.35 && justPressed("a")) {
          initCh2();
          mode = "ch2_play";
          modeTime = 0;
        } else if (modeTime > 0.35 && justPressed("b")) {
          closeTv(false);
          return;
        }
      } else if (mode === "ch2_win") {
        if (modeTime > 0.45 && justPressed("a")) {
          triggerZapping(3, "ch3_ready");
        }
      }
      // ========== CH 03: DEATH NOTE ==========
      else if (mode === "ch3_ready") {
        if (justPressed("a")) {
          initCh3();
          mode = "ch3_play";
          modeTime = 0;
          EXTRA.playJingle([440, 523], 0.07, "triangle", 0.045);
        } else if (justPressed("b")) {
          closeTv(false);
          return;
        }
      } else if (mode === "ch3_play") {
        if (justPressed("b") && overlay.tryExit()) {
          closeTv(false);
          return;
        }

        if (!inputDown.a) dn.aWaitRelease = false;
        if (dn.caughtFlash > 0) dn.caughtFlash = Math.max(0, dn.caughtFlash - dt);

        // Conto alla rovescia di 40 secondi
        dn.timeLeft = Math.max(0, dn.timeLeft - dt);

        // Ciclo sorveglianza telecamera di L
        dn.lTimer -= dt;
        if (dn.lState === "safe") {
          if (dn.lTimer <= 0) {
            dn.lState = "warn";
            dn.lTimer = 0.85;
            dn.statusMsg = "ATTENZIONE! L STA PER GUARDARE — LASCIA [A]!";
            dn.statusColor = "#ffd166";
            EXTRA.playJingle([587, 784], 0.07, "square", 0.04);
          }
        } else if (dn.lState === "warn") {
          if (dn.lTimer <= 0) {
            dn.lState = "watch";
            dn.lTimer = 1.45 + Math.random() * 0.65;
            dn.watchElapsed = 0;
            dn.statusMsg = "L TI OSSERVA! STAI FERMO E MANGIA LE PATATINE!";
            dn.statusColor = "#ef476f";
            playBeep(220, 0.12, "sawtooth", 0.045);
          }
        } else if (dn.lState === "watch") {
          dn.watchElapsed += dt;
          if (dn.lTimer <= 0) {
            dn.lState = "safe";
            dn.lTimer = 1.9 + Math.random() * 1.4;
            dn.statusMsg = "VIA LIBERA! TIENI PREMUTO [A] PER CANCELLARE!";
            dn.statusColor = "#06d6a0";
            playBeep(620, 0.05, "triangle", 0.035);
          }
        }

        const isErasing = inputDown.a && !dn.aWaitRelease;
        if (isErasing) {
          if (dn.lState === "watch" && dn.watchElapsed > 0.14) {
            // SGAMATO DA L!
            dn.strikes++;
            dn.timeLeft = Math.max(0, dn.timeLeft - 4.0);
            dn.erase = Math.max(0, dn.erase - 0.08);
            dn.caughtFlash = 0.65;
            shakeTimer = 0.35;
            dn.lState = "safe";
            dn.lTimer = 1.7;
            dn.aWaitRelease = true;
            dn.statusMsg = `SGAMATO DA L! (-4s) SOSPETTI: ${dn.strikes}/${dn.maxStrikes}`;
            dn.statusColor = "#ef476f";
            EXTRA.playError();
          } else if (dn.lState !== "watch") {
            // Cancella il nome (~11.5s totali di pressione)
            dn.erase = Math.min(1, dn.erase + dt * 0.088);
            dn.scrubTick += dt;
            if (dn.scrubTick >= 0.14) {
              dn.scrubTick = 0;
              playBeep(360 + Math.round(dn.erase * 260), 0.025, "triangle", 0.028);
            }
          }
        }

        if (dn.erase >= 1) {
          mode = "ch3_win";
          modeTime = 0;
          EXTRA.playSuccess();
        } else if (dn.timeLeft <= 0 || dn.strikes >= dn.maxStrikes) {
          mode = "ch3_fail";
          modeTime = 0;
          EXTRA.playError();
        }
      } else if (mode === "ch3_fail") {
        if (modeTime > 0.35 && justPressed("a")) {
          initCh3();
          mode = "ch3_play";
          modeTime = 0;
        } else if (modeTime > 0.35 && justPressed("b")) {
          closeTv(false);
          return;
        }
      } else if (mode === "ch3_win") {
        if (modeTime > 0.45 && justPressed("a")) {
          mode = "crt_off";
          modeTime = 0;
          EXTRA.playJingle([880, 440, 180], 0.09, "triangle", 0.05);
        }
      } else if (mode === "crt_off") {
        if (modeTime >= 1.0) {
          closeTv(true);
          return;
        }
      }

      overlay.endFrame();

      // --- RENDER ---
      oc.save();
      if (shakeTimer > 0) {
        oc.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5);
      }

      if (mode === "static") {
        drawStaticScreen();
      } else if (mode.startsWith("ch1_")) {
        drawCh1(ts);
      } else if (mode.startsWith("ch2_")) {
        drawCh2(ts);
      } else if (mode.startsWith("ch3_")) {
        drawCh3(ts);
      } else if (mode === "crt_off") {
        drawCrtOff();
      }

      if (flashTimer > 0) {
        oc.fillStyle = flashColor;
        oc.globalAlpha = Math.min(0.65, flashTimer * 3);
        oc.fillRect(0, 0, W, H);
        oc.globalAlpha = 1;
      }

      // Finestre modali per ogni fase
      if (mode === "ch1_ready") {
        drawModal(
          "CH 01 — ATTACK ON TITAN",
          [
            "Un Gigante sta fissando Albi sul tetto!",
            "Premi [A] quando la lama passa sulla",
            "ZONA VERDE per colpire la collottola 3 volte!"
          ],
          "[A] INIZIA   •   [B] ESCI DALLA TV",
          "#e63946"
        );
      } else if (mode === "ch1_fail") {
        drawModal(
          "MANATA DEL GIGANTE!",
          [
            "Hai mancato troppi tagli e il Gigante",
            "ti ha rispedito contro le mura!",
            "Riprova mirando bene alla zona verde."
          ],
          "[A] RIPROVA CH 01   •   [B] ESCI",
          "#ef476f"
        );
      } else if (mode === "ch1_win") {
        drawModal(
          "GIGANTE ABBATTUTO!",
          [
            "Il boato della caduta fa saltare il segnale!",
            "Albi viene risucchiato verso il CANALE 02...",
            "(Checkpoint salvato!)"
          ],
          "PREMI [A] PER CAMBIARE CANALE",
          "#06d6a0"
        );
      } else if (mode === "ch2_ready") {
        drawModal(
          "CH 02 — ONE PIECE",
          [
            "Una nave della Marina bombarda la barca!",
            "Spostati sulle 3 corsie con ▲ / ▼ e premi [A]",
            "nella zona verde per respingere 6 cannonate!"
          ],
          "[A] INIZIA   •   [B] ESCI DALLA TV",
          "#00b4d8"
        );
      } else if (mode === "ch2_fail") {
        drawModal(
          "NAVE AFFONDATA!",
          [
            "La Marina ha fatto troppi buchi nello scafo!",
            "Guarda il lampo giallo sul cannone per",
            "capire in anticipo su quale corsia arriva."
          ],
          "[A] RIPROVA CH 02   •   [B] ESCI",
          "#ef476f"
        );
      } else if (mode === "ch2_win") {
        drawModal(
          "MARINA SCONFITTA!",
          [
            "Un'onda anomala sbatte Albi dentro l'ultimo",
            "canale della TV! Ci siamo quasi...",
            "(Checkpoint salvato!)"
          ],
          "PREMI [A] PER CAMBIARE CANALE",
          "#06d6a0"
        );
      } else if (mode === "ch3_ready") {
        drawModal(
          "CH 03 — DEATH NOTE",
          [
            "Il nome di Albi è scritto sul quaderno!",
            "Tieni premuto [A] per cancellarlo in 40s,",
            "ma FERMATI quando la camera di L diventa ROSSA!"
          ],
          "[A] INIZIA   •   [B] ESCI DALLA TV",
          "#9d4edd"
        );
      } else if (mode === "ch3_fail") {
        drawModal(
          dn.timeLeft <= 0 ? "TEMPO SCADUTO!" : "L TI HA SGAMATO!",
          [
            dn.timeLeft <= 0
              ? "I 40 secondi sono finiti prima di cancellare tutto!"
              : "L ti ha visto muoverti troppe volte in telecamera!",
            "Quando la spia è GIALLA lascia subito [A]",
            "per fare finta di mangiare patatine!"
          ],
          "[A] RIPROVA CH 03   •   [B] ESCI",
          "#ef476f"
        );
      } else if (mode === "ch3_win") {
        drawModal(
          "NOME CANCELLATO!",
          [
            "L non sospetta nulla e Albi è salvo!",
            "Il segnale della TV sta per spegnersi:",
            "tutti fuori sul tappeto di casa!"
          ],
          "PREMI [A] PER USCIRE DALLA TV",
          "#06d6a0"
        );
      }

      oc.restore();
      drawTvFrameOverlay();
      overlay.drawExitPrompt();

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }
})();