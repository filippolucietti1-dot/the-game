// ==========================================
// EXTRA/CRI.JS - Quest di Cri (7/7)
// Casa di Cri (Riese) -> Minigioco 1: Corsa verso la Pale ->
// Pale di Pippo -> Minigioco 2: Palestra (Panca Piana) -> Minigioco 3: Boxe
// ==========================================
(function () {
  if (!window.EXTRA) return;

  // ----------------------------------------
  // 1. HELPER MAPPA & RILEVAMENTO CASA DI CRI / PALE
  // ----------------------------------------
  function tileBlocked(map, x, y) {
    if (!map || !map.layout) return true;
    if (y < 0 || y >= map.layout.length) return true;
    if (x < 0 || x >= map.layout[0].length) return true;
    if (typeof isBlocked === "function") return isBlocked(map, x, y);
    return false;
  }

  function findEntityAcrossMaps(regexOrId) {
    for (const mapId of Object.keys(MAPS)) {
      const m = MAPS[mapId];
      if (!m || !m.entities) continue;
      const found = m.entities.find((e) =>
        typeof regexOrId === "string" ? e.id === regexOrId : regexOrId.test(e.id)
      );
      if (found) return { mapId, entity: found };
    }
    return null;
  }

  function getOpenSpots(mapId, minNeighbors = 3) {
    const map = MAPS[mapId];
    if (!map || !map.layout) return [];
    const rows = map.layout.length;
    const cols = map.layout[0].length;
    const portals = map.portals || [];
    const entities = map.entities || [];
    const spots = [];

    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (tileBlocked(map, x, y)) continue;
        if (portals.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) <= 1)) continue;
        if (entities.some((e) => e.x === x && e.y === y)) continue;

        let freeN = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (!tileBlocked(map, x + dx, y + dy)) freeN++;
          }
        }
        if (freeN >= minNeighbors) spots.push({ x, y });
      }
    }
    return spots;
  }

  function findAdjacentSpot(mapId, x, y) {
    const map = MAPS[mapId];
    if (!map) return { x, y, dir: "up" };
    const candidates = [
      { x, y: y + 1, dir: "up" },
      { x: x - 1, y, dir: "right" },
      { x: x + 1, y, dir: "left" },
      { x, y: y - 1, dir: "down" }
    ];
    for (const c of candidates) {
      if (!tileBlocked(map, c.x, c.y)) return c;
    }
    return { x, y, dir: "up" };
  }

  // Rimuove il vecchio Cri all'esterno di Riese e lo sposta dentro Casa di Cri
  EXTRA.removeEntity("riese", "cri_npc");
  const criFound = findEntityAcrossMaps("cri_npc");
  let criHomeMap = criFound ? criFound.mapId : (MAPS.casa_cri ? "casa_cri" : "riese");

  const paleMapId = MAPS.pale_pippo ? "pale_pippo" : "casa_pippo";

  // ----------------------------------------
  // 2. REGISTRAZIONE QUEST NEL RIQUADRO HUD & MENU
  // ----------------------------------------
  EXTRA.registerQuest("cri", (game) => {
    if (!game.hasFriend("ema")) return null;

    if (game.hasFriend("cri")) {
      return {
        title: "Allena e recluta Cri",
        short: "Compagnia al completo! (7/7)",
        details: "Cri si è unito al gruppo dopo l'allenamento completo! Ora siete 7/7: potete finalmente andare al cancello del Campo Sportivo a Sud di Vallà!",
        done: true,
        priority: 50
      };
    }

    if (!game.getFlag("cri_met_home") && !game.getFlag("cri_run_done")) {
      return {
        title: "Manca solo Cri!",
        short: "Controlla a casa di Cri (Riese)",
        details: "Ormai manca solo Cri! Avete provato a guardare semplicemente a casa sua su a Riese (a Nord di Vallà)?",
        done: false,
        priority: 50
      };
    }

    if (!game.getFlag("cri_run_done")) {
      return {
        title: "Riscaldamento con Cri",
        short: "Fai la corsa con Cri (casa sua)",
        details: "Cri non salta l'allenamento neanche per salvare il mondo! Parla con lui a casa sua a Riese per fare la corsa di riscaldamento fino alla Pale.",
        done: false,
        priority: 50
      };
    }

    if (!game.getFlag("cri_gym_done")) {
      return {
        title: "Allenamento in Pale (2/3)",
        short: "Fai Palestra con Cri nella Pale",
        details: "Riscaldamento fatto! Raggiungi Cri giù nella Pale (seminterrato di Casa di Pippo) per la sessione di panca piana e poi boxe.",
        done: false,
        priority: 50
      };
    }

    return {
      title: "Allenamento in Pale (3/3)",
      short: "Sfida Cri a Boxe nella Pale",
      details: "Corsa e panca completate! Manca solo l'ultimo round: parla con Cri nella Pale di Pippo per fare sparring di boxe!",
      done: false,
      priority: 50
    };
  });

  // ----------------------------------------
  // 3. POSIZIONAMENTO CRI IN CASA SUA E NELLA PALE
  // ----------------------------------------
  const criData = FRIENDS_DB.cri || {
    shirtColor: "#d90429",
    hairColor: "#2b2d42",
    hairStyle: "spiky"
  };

  // Posizione sicura per Cri nella Pale di Pippo (lontano dalle scale e dalla moneta 3,7)
  const paleSpots = getOpenSpots(paleMapId, 3);
  const criPalePos = paleSpots.find((s) => !(s.x === 3 && s.y === 7) && s.x >= 4 && s.y >= 3)
    || paleSpots[0]
    || { x: 6, y: 5 };

  function promptRun(game) {
    game.ask("CRI", "Pronto a fare una bella corsa di riscaldamento fino alla Pale di Pippo?", [
      {
        text: "Andiamo! Si corre!",
        action: () => startRunMinigame(game)
      },
      {
        text: "Un secondo che mi allaccio le scarpe",
        action: () => game.say("CRI", ["Dai veloce che si raffreddano i muscoli!"])
      }
    ]);
  }

  function promptPaleWorkout(game) {
    const startStage = game.getFlag("cri_gym_done") ? "boxe" : "gym";
    const label = startStage === "gym"
      ? "Sì! Panca piana e poi Boxe!"
      : "Sì! Guantoni su, round di Boxe!";

    game.ask("CRI", startStage === "gym" ? "Carico il bilanciere! Iniziamo la palestra?" : "Ultimo step: pronto per lo sparring di boxe?", [
      {
        text: label,
        action: () => startPaleMinigame(game, startStage)
      },
      {
        text: "Un attimo, prendo fiato",
        action: () => game.say("CRI", ["Recupero massimo 60 secondi eh, non barare!"])
      }
    ]);
  }

  function interactCriAtHome(game) {
    if (!game.hasFriend("ema")) {
      game.say("CRI", [
        "Ehi Nick! Io sono qui a casa che mi preparo per la scheda di allenamento di oggi.",
        "Recupera prima gli altri dispersi e poi ripassa da me: mi trovi qui!"
      ]);
      return;
    }

    if (!game.getFlag("cri_met_home")) {
      game.setFlag("cri_met_home", true);
      EXTRA.playJingle([440, 523, 659], 0.07, "triangle", 0.045);
      game.say("CRI", [
        "OH RAGA!! Finalmente siete passati!",
        "Vengo volentieri con voi... MA oggi è giorno di scheda e non salto l'allenamento neanche se crolla il mondo!",
        "Facciamo così: prima una bella CORSA di riscaldamento fino alla Pale di Pippo, poi ci spariamo PANCA PIANA e un round di BOXE. Finito quello sono tutto vostro!"
      ], () => promptRun(game));
      return;
    }

    promptRun(game);
  }

  function interactCriInPale(game) {
    if (!game.getFlag("cri_gym_done")) {
      game.say("CRI", [
        "Bello carico dopo la corsa!! Qui nella Pale di Pippo abbiamo tutto quello che ci serve.",
        "Prima facciamo 3 serie di PANCA PIANA (60, 80 e 100 kg!) e subito dopo mettiamo i guantoni per un round di BOXE!"
      ], () => promptPaleWorkout(game));
      return;
    }

    game.say("CRI", [
      "Braccia belle pompe dopo la panca! Manca solo il gran finale: un round di BOXE in Pale e poi si va al Campo Sportivo!"
    ], () => promptPaleWorkout(game));
  }

  // Aggancia o crea Cri a casa sua (sparisce da casa appena completata la corsa verso la Pale)
  if (criFound) {
    EXTRA.patchEntity(criFound.mapId, "cri_npc", {
      questMarker: "!",
      hidden: (s) => !s.party.includes("ema") || Boolean(s.flags.cri_run_done) || s.party.includes("cri"),
      interact: interactCriAtHome
    });
  } else {
    const hPos = criHomeMap === "casa_cri" ? { x: 6, y: 2 } : (getOpenSpots(criHomeMap, 3)[0] || { x: 5, y: 4 });
    EXTRA.upsertEntity(criHomeMap, {
      id: "cri_npc",
      type: "npc",
      x: hPos.x,
      y: hPos.y,
      dir: "down",
      shirtColor: criData.shirtColor,
      hairColor: criData.hairColor,
      hairStyle: criData.hairStyle,
      questMarker: "!",
      hidden: (s) => !s.party.includes("ema") || Boolean(s.flags.cri_run_done) || s.party.includes("cri"),
      interact: interactCriAtHome
    });
  }

  // Cri nella Pale di Pippo (compare dopo la corsa di riscaldamento, finché non si unisce)
  EXTRA.upsertEntity(paleMapId, {
    id: "cri_pale_npc",
    type: "npc",
    x: criPalePos.x,
    y: criPalePos.y,
    dir: "down",
    shirtColor: criData.shirtColor,
    hairColor: criData.hairColor,
    hairStyle: criData.hairStyle,
    questMarker: "!",
    hidden: (s) => !s.flags.cri_run_done || s.party.includes("cri"),
    interact: interactCriInPale
  });

  // ----------------------------------------
  // HELPER GRAFICI COMUNI PER I MINIGIOCHI DI CRI
  // ----------------------------------------
  function drawHearts(oc, x, y, hp, maxHp) {
    for (let i = 0; i < maxHp; i++) {
      const hx = x + i * 17;
      oc.fillStyle = i < hp ? "#ef476f" : "#3a3a4d";
      oc.fillRect(hx + 2, y, 4, 4);
      oc.fillRect(hx + 8, y, 4, 4);
      oc.fillRect(hx, y + 2, 14, 5);
      oc.fillRect(hx + 2, y + 7, 10, 3);
      oc.fillRect(hx + 4, y + 10, 6, 2);
      oc.fillRect(hx + 6, y + 12, 2, 2);
    }
  }

  function drawModal(oc, title, lines, footer, accent = "#ffd166") {
    const W = VIEW_W;
    const H = VIEW_H;
    const mW = 392;
    const mH = 148;
    const mX = (W - mW) / 2;
    const mY = (H - mH) / 2;

    oc.fillStyle = "rgba(12, 14, 24, 0.94)";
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
  // 4. MINIGIOCO 1/3: CORSA DI RISCALDAMENTO (RIESE -> PALE DI PIPPO)
  // ----------------------------------------
  function startRunMinigame(game) {
    const overlay = EXTRA.createOverlay("criRunMinigame", 25);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288
    const GROUND_Y = 224;
    const NICK_X = 94;
    const CRI_X = 176;
    const TARGET_DIST = 1000;

    let closed = false;
    let lastTs = performance.now();
    let mode = "ready"; // "ready" | "play" | "fail" | "win"
    let modeTime = 0;
    let shakeTimer = 0;
    let flashTimer = 0;
    let flashColor = "#ffffff";

    const justPressed = (k) => overlay.justPressed(k);

    const run = {
      dist: 0,
      hp: 3,
      nickY: GROUND_Y,
      nickVy: 0,
      jumpBuf: 0,
      invuln: 0,
      criY: GROUND_Y,
      criVy: 0,
      scroll: 0,
      spawnTimer: 1.0,
      bottleTimer: 2.3,
      obstacles: [], // { x, w, h, kind, hit }
      bottles: [],   // { x, y, taken }
      feedback: "Premi [A] o ▲ per saltare gli ostacoli!",
      feedbackColor: "#ffd166",
      feedbackTimer: 2.2
    };

    function initRun() {
      run.dist = 0;
      run.hp = 3;
      run.nickY = GROUND_Y;
      run.nickVy = 0;
      run.jumpBuf = 0;
      run.invuln = 0;
      run.criY = GROUND_Y;
      run.criVy = 0;
      run.scroll = 0;
      run.spawnTimer = 0.95;
      run.bottleTimer = 2.1;
      run.obstacles = [];
      run.bottles = [];
      run.feedback = "Segui il ritmo di Cri fino alla Pale!";
      run.feedbackColor = "#ffd166";
      run.feedbackTimer = 2.0;
      overlay.resetExit();
    }

    function finishRun(won) {
      if (closed) return;
      closed = true;
      overlay.close();

      if (won) {
        game.setFlag("cri_run_done", true);
        const spawn = findAdjacentSpot(paleMapId, criPalePos.x, criPalePos.y);
        EXTRA.teleport(paleMapId, spawn.x, spawn.y, spawn.dir);
        setTimeout(() => {
          EXTRA.playSuccess();
          game.say("CRI", [
            "UFF... bel passo Nick! Riscaldamento perfetto, siamo arrivati dritti giù nella Pale di Pippo!",
            "Adesso inizia il bello: parliamo qui davanti ai pesi per spararci PANCA PIANA e poi BOXE!"
          ]);
        }, 420);
      }
    }

    function drawRunner(x, footY, shirt, hair, style, phase, isHurt = false) {
      if (isHurt && Math.floor(performance.now() / 70) % 2 === 0) return;
      const rx = Math.round(x);
      const ry = Math.round(footY - 30);

      // Ombra a terra
      const airScale = Math.max(0.45, 1 - (GROUND_Y - footY) / 110);
      oc.fillStyle = "rgba(0,0,0,0.28)";
      oc.beginPath();
      oc.ellipse(rx + 12, GROUND_Y + 2, 10 * airScale, 3.5 * airScale, 0, 0, Math.PI * 2);
      oc.fill();

      // Gambe animate
      const stride = footY < GROUND_Y - 2 ? 4 : Math.sin(phase) * 5;
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(rx + 7 + stride, ry + 20, 5, 9);
      oc.fillRect(rx + 13 - stride, ry + 20, 5, 9);
      oc.fillStyle = "#f8f9fa";
      oc.fillRect(rx + 7 + stride, ry + 27, 6, 3);
      oc.fillRect(rx + 13 - stride, ry + 27, 6, 3);

      // Maglia
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(rx + 5, ry + 10, 15, 11);
      oc.fillStyle = shirt;
      oc.fillRect(rx + 6, ry + 11, 13, 9);

      // Braccio che pompa
      oc.fillStyle = "#ffcdb2";
      oc.fillRect(rx + 11 - stride * 0.6, ry + 13, 6, 4);

      // Testa
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(rx + 6, ry, 14, 11);
      oc.fillStyle = "#ffcdb2";
      oc.fillRect(rx + 7, ry + 1, 12, 9);

      // Capelli / Cappellino
      oc.fillStyle = hair;
      if (style === "cap") {
        oc.fillStyle = "#1d3557";
        oc.fillRect(rx + 6, ry - 1, 14, 4);
        oc.fillStyle = "#457b9d";
        oc.fillRect(rx + 14, ry + 2, 8, 2);
      } else if (style === "spiky") {
        oc.fillRect(rx + 6, ry - 1, 14, 4);
        oc.fillRect(rx + 8, ry - 3, 3, 3);
        oc.fillRect(rx + 14, ry - 3, 3, 3);
      } else {
        oc.fillRect(rx + 6, ry - 1, 14, 4);
      }

      // Occhio laterale
      oc.fillStyle = "#111";
      oc.fillRect(rx + 15, ry + 5, 2, 2);
    }

    function drawRunScene(now) {
      const pct = Math.min(1, run.dist / TARGET_DIST);

      // Cielo che passa gradualmente dall'Inferno di Riese al cielo azzurro di Vallà!
      const rTop = Math.round(55 + (78 - 55) * pct);
      const gTop = Math.round(6 + (168 - 6) * pct);
      const bTop = Math.round(23 + (222 - 23) * pct);
      const rBot = Math.round(180 + (173 - 180) * pct);
      const gBot = Math.round(45 + (232 - 45) * pct);
      const bBot = Math.round(30 + (244 - 30) * pct);

      const sky = oc.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, `rgb(${rTop},${gTop},${bTop})`);
      sky.addColorStop(1, `rgb(${rBot},${gBot},${bBot})`);
      oc.fillStyle = sky;
      oc.fillRect(0, 0, W, GROUND_Y);

      // Profilo lontano (montagne/colline + alberi o rocce in parallasse)
      oc.fillStyle = pct < 0.5 ? "rgba(45, 16, 22, 0.55)" : "rgba(42, 120, 72, 0.45)";
      const hillOff = (run.scroll * 0.25) % 120;
      for (let hx = -120; hx < W + 120; hx += 120) {
        oc.beginPath();
        oc.moveTo(hx - hillOff, GROUND_Y);
        oc.lineTo(hx + 60 - hillOff, GROUND_Y - 54);
        oc.lineTo(hx + 120 - hillOff, GROUND_Y);
        oc.closePath();
        oc.fill();
      }

      // Cartelli chilometrici sullo sfondo
      const signOff = (run.scroll * 0.65) % 240;
      for (let sx = -240; sx < W + 240; sx += 240) {
        const px = sx - signOff;
        oc.fillStyle = "#4a2c16";
        oc.fillRect(px, GROUND_Y - 30, 4, 30);
        oc.fillStyle = pct < 0.5 ? "#590d22" : "#2d6a4f";
        oc.fillRect(px - 12, GROUND_Y - 46, 28, 18);
      }

      // Strada e terreno
      oc.fillStyle = pct < 0.5 ? "#2b2126" : "#52b788";
      oc.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      oc.fillStyle = pct < 0.5 ? "#4a3f46" : "#8d99ae";
      oc.fillRect(0, GROUND_Y + 4, W, 38);
      oc.fillStyle = "#ffd166";
      const dashOff = run.scroll % 44;
      for (let dx = -44; dx < W + 44; dx += 44) {
        oc.fillRect(dx - dashOff, GROUND_Y + 21, 22, 3);
      }

      // Striscione traguardo "PALE DI PIPPO" negli ultimi metri
      if (run.dist > TARGET_DIST - 120) {
        const fx = NICK_X + (TARGET_DIST - run.dist) * 4.5;
        oc.fillStyle = "#1d1e2c";
        oc.fillRect(fx, GROUND_Y - 82, 6, 82);
        oc.fillStyle = "#ffd166";
        oc.fillRect(fx - 38, GROUND_Y - 96, 84, 22);
        oc.strokeStyle = "#1d1e2c";
        oc.lineWidth = 2;
        oc.strokeRect(fx - 38, GROUND_Y - 96, 84, 22);
        oc.fillStyle = "#1d1e2c";
        oc.font = "bold 9px monospace";
        oc.textAlign = "center";
        oc.fillText("PALE DI PIPPO", fx + 4, GROUND_Y - 82);
      }

      // Ostacoli
      run.obstacles.forEach((ob) => {
        if (ob.kind === "rock") {
          oc.fillStyle = "#1d1e2c";
          oc.fillRect(ob.x - 1, GROUND_Y - ob.h - 1, ob.w + 2, ob.h + 2);
          oc.fillStyle = "#5c5766";
          oc.fillRect(ob.x, GROUND_Y - ob.h, ob.w, ob.h);
          oc.fillStyle = "#8d8699";
          oc.fillRect(ob.x + 3, GROUND_Y - ob.h + 3, ob.w - 8, 6);
        } else if (ob.kind === "lava") {
          oc.fillStyle = "#ff4d00";
          oc.fillRect(ob.x, GROUND_Y - ob.h, ob.w, ob.h + 4);
          oc.fillStyle = "#ffd166";
          const bub = Math.sin(now / 120 + ob.x) * 2;
          oc.fillRect(ob.x + 5, GROUND_Y - ob.h + 2 + bub, ob.w - 10, 4);
        } else {
          // Cono stradale arancione
          oc.fillStyle = "#f77f00";
          oc.beginPath();
          oc.moveTo(ob.x + ob.w / 2, GROUND_Y - ob.h);
          oc.lineTo(ob.x + ob.w, GROUND_Y);
          oc.lineTo(ob.x, GROUND_Y);
          oc.closePath();
          oc.fill();
          oc.fillStyle = "#ffffff";
          oc.fillRect(ob.x + 4, GROUND_Y - ob.h * 0.55, ob.w - 8, 4);
        }
      });

      // Borracce energetiche bonus
      run.bottles.forEach((bt) => {
        if (bt.taken) return;
        const bob = Math.sin(now / 160 + bt.x) * 3;
        oc.fillStyle = "rgba(0, 245, 212, 0.28)";
        oc.beginPath();
        oc.arc(bt.x + 7, bt.y + 9 + bob, 12, 0, Math.PI * 2);
        oc.fill();
        oc.fillStyle = "#00b4d8";
        oc.fillRect(bt.x + 2, bt.y + 4 + bob, 10, 14);
        oc.fillStyle = "#ffffff";
        oc.fillRect(bt.x + 4, bt.y + bob, 6, 4);
        oc.fillStyle = "#ffd166";
        oc.fillRect(bt.x + 2, bt.y + 9 + bob, 10, 4);
      });

      // Personaggi: Cri davanti (lepre) + Nick dietro (giocatore)
      const stepPhase = now / 75;
      drawRunner(CRI_X, run.criY, criData.shirtColor, criData.hairColor, criData.hairStyle, stepPhase + 1.2, false);
      drawRunner(NICK_X, run.nickY, "#262b36", "#261f1b", "messy_fringe", stepPhase, run.invuln > 0);

      // Etichette mini sopra le teste
      oc.font = "bold 9px monospace";
      oc.textAlign = "center";
      oc.fillStyle = "#ffd166";
      oc.fillText("CRI", CRI_X + 12, run.criY - 36);
      oc.fillStyle = "#90e0ef";
      oc.fillText("NICK", NICK_X + 12, run.nickY - 36);

      // HUD Corsa
      oc.fillStyle = "rgba(12, 14, 24, 0.86)";
      oc.fillRect(10, 8, W - 20, 34);
      oc.strokeStyle = "#ffd166";
      oc.lineWidth = 1.5;
      oc.strokeRect(10, 8, W - 20, 34);

      drawHearts(oc, 18, 17, run.hp, 3);

      // Barra distanza 0 -> 1000m
      const barX = 112;
      const barW = 240;
      oc.fillStyle = "#2b2d42";
      oc.fillRect(barX, 18, barW, 12);
      oc.fillStyle = "#06d6a0";
      oc.fillRect(barX, 18, Math.round(barW * pct), 12);
      oc.strokeStyle = "#ffffff";
      oc.lineWidth = 1;
      oc.strokeRect(barX, 18, barW, 12);

      oc.fillStyle = "#ffffff";
      oc.font = "bold 10px monospace";
      oc.textAlign = "right";
      oc.fillText(`${Math.min(TARGET_DIST, Math.round(run.dist))}m / ${TARGET_DIST}m`, W - 18, 28);

      if (run.feedbackTimer > 0) {
        oc.fillStyle = "rgba(10, 12, 22, 0.82)";
        oc.fillRect(88, H - 28, 304, 18);
        oc.fillStyle = run.feedbackColor;
        oc.font = "bold 10px monospace";
        oc.textAlign = "center";
        oc.fillText(run.feedback, W / 2, H - 15);
      }
    }

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      modeTime += dt;

      overlay.tickExit(dt);
      if (mode !== "play") overlay.resetExit();

      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);

      if (mode === "ready") {
        if (justPressed("a")) {
          initRun();
          mode = "play";
          modeTime = 0;
          EXTRA.playJingle([440, 587], 0.06, "triangle", 0.045);
        } else if (justPressed("b")) {
          finishRun(false);
          return;
        }
      } else if (mode === "play") {
        if (justPressed("b") && overlay.tryExit()) {
          finishRun(false);
          return;
        }

        const pct = Math.min(1, run.dist / TARGET_DIST);
        const speed = 220 + pct * 78;

        run.scroll += speed * dt;
        run.dist += (speed / 4.2) * dt;
        if (run.invuln > 0) run.invuln = Math.max(0, run.invuln - dt);
        if (run.feedbackTimer > 0) run.feedbackTimer = Math.max(0, run.feedbackTimer - dt);

        // Input salto con buffer (comodo su tastiera e mobile)
        if (justPressed("a") || justPressed("up")) {
          run.jumpBuf = 0.13;
        } else if (run.jumpBuf > 0) {
          run.jumpBuf = Math.max(0, run.jumpBuf - dt);
        }

        if (run.jumpBuf > 0 && run.nickY >= GROUND_Y - 1) {
          run.nickVy = -435;
          run.jumpBuf = 0;
          playBeep(520, 0.06, "triangle", 0.04);
        }

        // Fisica Nick
        run.nickVy += 1160 * dt;
        run.nickY += run.nickVy * dt;
        if (run.nickY >= GROUND_Y) {
          run.nickY = GROUND_Y;
          run.nickVy = 0;
        }

        // Fisica Cri (salta da solo gli ostacoli facendo da guida visiva!)
        const nearObs = run.obstacles.find((o) => o.x > CRI_X + 6 && o.x < CRI_X + 64);
        if (nearObs && run.criY >= GROUND_Y - 1) {
          run.criVy = -430;
        }
        run.criVy += 1160 * dt;
        run.criY += run.criVy * dt;
        if (run.criY >= GROUND_Y) {
          run.criY = GROUND_Y;
          run.criVy = 0;
        }

        // Spawn ostacoli (si ferma negli ultimi 85m per l'arrivo pulito)
        if (run.dist < TARGET_DIST - 85) {
          run.spawnTimer -= dt;
          if (run.spawnTimer <= 0) {
            run.spawnTimer = Math.max(0.95, 1.48 - pct * 0.36) + Math.random() * 0.35;
            const kind = pct < 0.45
              ? (Math.random() < 0.55 ? "rock" : "lava")
              : (Math.random() < 0.55 ? "cone" : "rock");
            const spec = kind === "lava"
              ? { w: 32, h: 12 }
              : kind === "cone"
                ? { w: 20, h: 25 }
                : { w: 24, h: 23 };
            run.obstacles.push({ x: W + 24, w: spec.w, h: spec.h, kind, hit: false });
          }

          run.bottleTimer -= dt;
          if (run.bottleTimer <= 0) {
            run.bottleTimer = 2.6 + Math.random() * 1.4;
            run.bottles.push({ x: W + 24, y: GROUND_Y - 62 - Math.random() * 18, taken: false });
          }
        }

        // Aggiorna ostacoli e collisioni (hitbox generosa per il giocatore)
        for (let i = run.obstacles.length - 1; i >= 0; i--) {
          const ob = run.obstacles[i];
          ob.x -= speed * dt;
          if (ob.x + ob.w < -20) {
            run.obstacles.splice(i, 1);
            continue;
          }

          if (!ob.hit && run.invuln <= 0) {
            const hitX = NICK_X + 18 > ob.x + 3 && NICK_X + 6 < ob.x + ob.w - 3;
            const hitY = run.nickY > GROUND_Y - ob.h + 4;
            if (hitX && hitY) {
              ob.hit = true;
              run.hp--;
              run.invuln = 1.1;
              shakeTimer = 0.28;
              flashColor = "#ef476f";
              flashTimer = 0.18;
              EXTRA.playError();
              run.feedback = "AHI!! GUARDA QUANDO SALTA CRI!";
              run.feedbackColor = "#ef476f";
              run.feedbackTimer = 1.3;
              if (run.hp <= 0) {
                mode = "fail";
                modeTime = 0;
              }
            }
          }
        }

        // Aggiorna borracce bonus (+40m scatto)
        for (let i = run.bottles.length - 1; i >= 0; i--) {
          const bt = run.bottles[i];
          bt.x -= speed * dt;
          if (bt.x < -24) {
            run.bottles.splice(i, 1);
            continue;
          }
          if (!bt.taken) {
            const dx = Math.abs((NICK_X + 12) - (bt.x + 7));
            const dy = Math.abs((run.nickY - 15) - (bt.y + 9));
            if (dx < 18 && dy < 20) {
              bt.taken = true;
              run.dist = Math.min(TARGET_DIST, run.dist + 40);
              run.feedback = "BORRACCIA PRESA! +40m DI SCATTO!";
              run.feedbackColor = "#06d6a0";
              run.feedbackTimer = 1.1;
              EXTRA.playJingle([659, 880], 0.04, "triangle", 0.045);
            }
          }
        }

        if (run.dist >= TARGET_DIST && mode === "play") {
          mode = "win";
          modeTime = 0;
          EXTRA.playSuccess();
        }
      } else if (mode === "fail") {
        if (modeTime > 0.35 && justPressed("a")) {
          initRun();
          mode = "play";
          modeTime = 0;
        } else if (modeTime > 0.35 && justPressed("b")) {
          finishRun(false);
          return;
        }
      } else if (mode === "win") {
        if (modeTime > 0.45 && justPressed("a")) {
          finishRun(true);
          return;
        }
      }

      overlay.endFrame();

      // Render
      oc.save();
      if (shakeTimer > 0) {
        oc.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4);
      }

      drawRunScene(ts);

      if (flashTimer > 0) {
        oc.fillStyle = flashColor;
        oc.globalAlpha = Math.min(0.55, flashTimer * 3);
        oc.fillRect(0, 0, W, H);
        oc.globalAlpha = 1;
      }

      if (mode === "ready") {
        drawModal(
          oc,
          "ALLENAMENTO 1/3 — CORSA",
          [
            "Riscaldamento da Riese fino alla Pale di Pippo!",
            "Premi [A] oppure ▲ per saltare gli ostacoli",
            "e prendi le borracce per accelerare!"
          ],
          "[A] INIZIA CORSA   •   [B] ESCI",
          "#ffd166"
        );
      } else if (mode === "fail") {
        drawModal(
          oc,
          "SENZA FIATO!",
          [
            "Hai inciampato troppe volte lungo la strada!",
            "Osserva Cri davanti a te per anticipare",
            "il momento esatto del salto."
          ],
          "[A] RIPROVA CORSA   •   [B] ESCI",
          "#ef476f"
        );
      } else if (mode === "win") {
        drawModal(
          oc,
          "ARRIVO ALLA PALE! (1000m)",
          [
            "Riscaldamento completato alla grande!",
            "Ora scendiamo nella Pale di Pippo per",
            "Palestra e Boxe! (Checkpoint salvato)"
          ],
          "PREMI [A] PER ENTRARE IN PALE",
          "#06d6a0"
        );
      }

      oc.restore();
      overlay.drawExitPrompt();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  // ----------------------------------------
  // 5. MINIGIOCHI 2/3 E 3/3 IN PALE: PALESTRA (PANCA) + BOXE
  // ----------------------------------------
  function startPaleMinigame(game, startStage = "gym") {
    const overlay = EXTRA.createOverlay("criPaleMinigame", 25);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
    let mode = startStage === "boxe" ? "boxe_ready" : "gym_ready";
    let modeTime = 0;
    let shakeTimer = 0;
    let flashTimer = 0;
    let flashColor = "#ffffff";

    const justPressed = (k) => overlay.justPressed(k);

    function closePale(completed) {
      if (closed) return;
      closed = true;
      overlay.close();

      if (completed) {
        game.recruitFriend("cri");
        game.setFlag("quest_cri", "done");
        EXTRA.playSuccess();
        game.say("CRI", [
          "WOOO!! Allenamento della madonna Nick! Corsa, 100 kg di panca e pure sparring di boxe — scheda ufficialmente chiusa!",
          "Adesso sono carico a mille e siamo finalmente al completo: 7 su 7!!",
          "Torniamo subito al cancello del Campo Sportivo a Sud di Vallà e scopriamo chi c'è dietro tutto questo casino!"
        ], () => {
          game.say("SISTEMA", [
            "Cri si è unito alla compagnia! (7/7)",
            "LA COMPAGNIA È AL COMPLETO! Il cancello del Campo Sportivo ora può essere aperto!"
          ]);
        });
      }
    }

    // ========================================
    // STATO MINIGIOCO 2/3: PALESTRA (PANCA PIANA)
    // ========================================
    const GYM_SETS = [
      { kg: 60,  reps: 2, lift: 0.155, grav: 0.16, tiltStep: 8.5,  drift: 0 },
      { kg: 80,  reps: 2, lift: 0.145, grav: 0.23, tiltStep: 9.5,  drift: 4 },
      { kg: 100, reps: 2, lift: 0.140, grav: 0.29, tiltStep: 10.0, drift: 7 }
    ];

    const gym = {
      setIdx: 0,
      repInSet: 0,
      hp: 3,
      barY: 0,       // 0 = petto, 1 = estensione completa
      tilt: 0,       // gradi (-28..+28)
      nextSide: "left",
      cooldown: 0,   // pausa animazione discesa tra una rep e l'altra
      feedback: "Alterna ◀ e ▶ per spingere il bilanciere dritto!",
      feedbackColor: "#ffd166"
    };

    function initGym() {
      gym.setIdx = 0;
      gym.repInSet = 0;
      gym.hp = 3;
      gym.barY = 0;
      gym.tilt = 0;
      gym.nextSide = "left";
      gym.cooldown = 0;
      gym.feedback = "Alterna ◀ e ▶ per spingere dritto fino in cima!";
      gym.feedbackColor = "#ffd166";
      overlay.resetExit();
    }

    // ========================================
    // STATO MINIGIOCO 3/3: BOXE (SPARRING STILE PUNCH-OUT)
    // ========================================
    const boxe = {
      criHp: 12,
      criMaxHp: 12,
      nickHp: 4,
      nickMaxHp: 4,
      state: "idle", // "idle" | "windup" | "strike" | "stunned" | "tired"
      timer: 1.0,
      attackType: "left", // "left" (-> dodge right), "right" (-> dodge left), "center" (-> block down)
      hitsInOpening: 0,
      criHurt: 0,
      // Stato difensivo/offensivo Nick
      dodgeDir: null,  // "left" | "right" | "down" | null
      dodgeTimer: 0,
      punchAnim: 0,
      punchHand: 0,    // 0 = sx, 1 = dx
      promptText: "Aspetta il colpo di Cri, schiva e contrattacca!",
      promptColor: "#90e0ef"
    };

    function initBoxe() {
      boxe.criHp = boxe.criMaxHp;
      boxe.nickHp = boxe.nickMaxHp;
      boxe.state = "idle";
      boxe.timer = 1.05;
      boxe.attackType = "left";
      boxe.hitsInOpening = 0;
      boxe.criHurt = 0;
      boxe.dodgeDir = null;
      boxe.dodgeTimer = 0;
      boxe.punchAnim = 0;
      boxe.punchHand = 0;
      boxe.promptText = "Osserva i guantoni di Cri: schiva e colpisci con [A]!";
      boxe.promptColor = "#90e0ef";
      overlay.resetExit();
    }

    function pickNextCriMove() {
      // Ogni tanto Cri abbassa la guardia per riprendere fiato
      if (Math.random() < 0.16) {
        boxe.state = "tired";
        boxe.timer = 1.15;
        boxe.hitsInOpening = 0;
        boxe.promptText = "GUARDIA APERTA!! COLPISCI CON [A]!";
        boxe.promptColor = "#06d6a0";
        return;
      }

      const types = ["left", "right", "center"];
      boxe.attackType = types[Math.floor(Math.random() * types.length)];
      boxe.state = "windup";
      const speedUp = (1 - boxe.criHp / boxe.criMaxHp) * 0.16;
      boxe.timer = 0.78 - speedUp;

      if (boxe.attackType === "left") {
        boxe.promptText = "GANCIO DA SINISTRA! SCHIVA A DESTRA ▶!";
      } else if (boxe.attackType === "right") {
        boxe.promptText = "GANCIO DA DESTRA! SCHIVA A SINISTRA ◀!";
      } else {
        boxe.promptText = "MONTANTE CENTRALE! PARATA GIÙ ▼!";
      }
      boxe.promptColor = "#ffd166";
      playBeep(310, 0.06, "sawtooth", 0.04);
    }

    // ========================================
    // RENDER MINIGIOCO 2/3: PALESTRA (PANCA PIANA)
    // ========================================
    function drawGym(now) {
      const cfg = GYM_SETS[Math.min(GYM_SETS.length - 1, gym.setIdx)];

      // Parete della Pale (mattoni scuri + tappetino gomma)
      oc.fillStyle = "#1b1d2b";
      oc.fillRect(0, 0, W, H);
      oc.fillStyle = "#25283d";
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 13; c++) {
          oc.fillRect(c * 40 + (r % 2) * 20, 36 + r * 28, 36, 22);
        }
      }
      // Poster motivazionale in Pale
      oc.fillStyle = "#141422";
      oc.fillRect(36, 56, 78, 52);
      oc.strokeStyle = "#ffd166";
      oc.lineWidth = 2;
      oc.strokeRect(36, 56, 78, 52);
      oc.fillStyle = "#ffd166";
      oc.font = "bold 9px monospace";
      oc.textAlign = "center";
      oc.fillText("NO PAIN", 75, 78);
      oc.fillText("NO GAIN", 75, 94);

      // Pavimento gommato
      oc.fillStyle = "#12131c";
      oc.fillRect(0, 212, W, H - 212);

      // Rack della panca
      oc.fillStyle = "#495057";
      oc.fillRect(148, 72, 10, 146);
      oc.fillRect(322, 72, 10, 146);
      oc.fillStyle = "#2b2d42";
      oc.fillRect(184, 178, 112, 22);
      oc.fillStyle = "#d90429";
      oc.fillRect(190, 180, 100, 14);

      // Nick dietro la panca che fa da spotter!
      oc.fillStyle = "#262b36";
      oc.fillRect(222, 128, 36, 30);
      oc.fillStyle = "#ffcdb2";
      oc.fillRect(228, 106, 24, 22);
      oc.fillStyle = "#261f1b";
      oc.fillRect(226, 102, 28, 8);
      oc.fillStyle = "#111";
      oc.fillRect(234, 115, 3, 3);
      oc.fillRect(243, 115, 3, 3);

      // Cri disteso sulla panca (vista frontale: testa + spalle)
      oc.fillStyle = criData.shirtColor;
      oc.fillRect(204, 166, 72, 24);
      oc.fillStyle = "#ffcdb2";
      oc.fillRect(224, 152, 32, 24);
      oc.fillStyle = criData.hairColor;
      oc.fillRect(224, 148, 32, 7);
      // Occhi concentrati / sforzo
      oc.fillStyle = "#111";
      oc.fillRect(232, 161, 4, 3);
      oc.fillRect(244, 161, 4, 3);
      oc.fillStyle = "#9d0208";
      oc.fillRect(236, 169, 8, 3);

      // Linea verde traguardo LOCKOUT in alto
      const LOCKOUT_Y = 92;
      const CHEST_Y = 166;
      oc.strokeStyle = "#06d6a0";
      oc.lineWidth = 2;
      oc.setLineDash([7, 5]);
      oc.beginPath();
      oc.moveTo(110, LOCKOUT_Y);
      oc.lineTo(370, LOCKOUT_Y);
      oc.stroke();
      oc.setLineDash([]);
      oc.fillStyle = "#06d6a0";
      oc.font = "bold 9px monospace";
      oc.textAlign = "right";
      oc.fillText("LOCKOUT ▲", 442, LOCKOUT_Y + 3);

      // Bilanciere con dischi di ghisa che sale e ruota in base a barY e tilt!
      const barCenterY = CHEST_Y - gym.barY * (CHEST_Y - LOCKOUT_Y);
      const rad = (gym.tilt * Math.PI) / 180;

      // Braccia di Cri collegate al bilanciere
      const lx = W / 2 - Math.cos(rad) * 44;
      const ly = barCenterY - Math.sin(rad) * 44;
      const rx = W / 2 + Math.cos(rad) * 44;
      const ry = barCenterY + Math.sin(rad) * 44;
      oc.strokeStyle = "#ffcdb2";
      oc.lineWidth = 8;
      oc.lineCap = "round";
      oc.beginPath();
      oc.moveTo(212, 178);
      oc.lineTo(lx, ly);
      oc.moveTo(268, 178);
      oc.lineTo(rx, ry);
      oc.stroke();

      // Asta e dischi ruotati
      oc.save();
      oc.translate(W / 2, barCenterY);
      oc.rotate(rad);

      // Asta cromata
      oc.fillStyle = "#ced4da";
      oc.fillRect(-132, -3, 264, 6);
      oc.fillStyle = "#ffffff";
      oc.fillRect(-132, -2, 264, 2);

      // Numero di dischi in base ai KG (1, 2 o 3 coppie!)
      const plates = gym.setIdx + 1;
      for (let p = 0; p < plates; p++) {
        const ph = 42 - p * 4;
        const pxL = -94 - p * 11;
        const pxR = 85 + p * 11;
        oc.fillStyle = p === 0 ? "#111827" : p === 1 ? "#d90429" : "#ffd166";
        oc.fillRect(pxL, -ph / 2, 9, ph);
        oc.fillRect(pxR, -ph / 2, 9, ph);
        oc.strokeStyle = "#adb5bd";
        oc.lineWidth = 1;
        oc.strokeRect(pxL, -ph / 2, 9, ph);
        oc.strokeRect(pxR, -ph / 2, 9, ph);
      }

      // Mani sulla barra
      oc.fillStyle = "#ffcdb2";
      oc.fillRect(-49, -5, 10, 10);
      oc.fillRect(39, -5, 10, 10);
      oc.restore();

      // Frecce guida ◀ e ▶ che indicano quale lato spingere per tenere dritto!
      if (mode === "gym_play" && gym.cooldown <= 0) {
        const wantLeft = gym.tilt < -3 || (Math.abs(gym.tilt) <= 3 && gym.nextSide === "left");
        const pulse = Math.floor(now / 150) % 2 === 0;

        // Pulsante guida Sinistra
        oc.fillStyle = wantLeft ? (pulse ? "#ffd166" : "#06d6a0") : "#2b2d42";
        oc.fillRect(34, 146, 56, 44);
        oc.strokeStyle = wantLeft ? "#ffffff" : "#495057";
        oc.lineWidth = wantLeft ? 3 : 1.5;
        oc.strokeRect(34, 146, 56, 44);
        oc.fillStyle = wantLeft ? "#111827" : "#8d99ae";
        oc.font = "bold 22px monospace";
        oc.textAlign = "center";
        oc.fillText("◀", 62, 176);

        // Pulsante guida Destra
        oc.fillStyle = !wantLeft ? (pulse ? "#ffd166" : "#06d6a0") : "#2b2d42";
        oc.fillRect(W - 90, 146, 56, 44);
        oc.strokeStyle = !wantLeft ? "#ffffff" : "#495057";
        oc.lineWidth = !wantLeft ? 3 : 1.5;
        oc.strokeRect(W - 90, 146, 56, 44);
        oc.fillStyle = !wantLeft ? "#111827" : "#8d99ae";
        oc.fillText("▶", W - 62, 176);
      }

      // Barra superiore HUD Palestra
      oc.fillStyle = "rgba(12, 14, 24, 0.9)";
      oc.fillRect(0, 0, W, 38);
      oc.fillStyle = "#ffd166";
      oc.fillRect(0, 37, W, 2);

      drawHearts(oc, 12, 12, gym.hp, 3);

      // Indicatore inclinazione al centro
      const bW = 140;
      const bX = (W - bW) / 2;
      oc.fillStyle = "#d90429";
      oc.fillRect(bX, 13, bW, 10);
      oc.fillStyle = "#06d6a0";
      oc.fillRect(bX + bW * 0.22, 13, bW * 0.56, 10);
      const curX = W / 2 + Math.max(-1, Math.min(1, gym.tilt / 28)) * (bW / 2 - 4);
      oc.fillStyle = "#ffffff";
      oc.fillRect(curX - 3, 10, 6, 16);

      oc.textAlign = "right";
      oc.fillStyle = "#ffd166";
      oc.font = "bold 11px monospace";
      oc.fillText(`SERIE ${gym.setIdx + 1}/3: ${cfg.kg} KG (${gym.repInSet}/${cfg.reps})`, W - 12, 23);

      // Barra feedback in basso
      oc.fillStyle = "rgba(10, 12, 22, 0.9)";
      oc.fillRect(16, H - 36, W - 32, 26);
      oc.strokeStyle = gym.feedbackColor;
      oc.lineWidth = 1.5;
      oc.strokeRect(16, H - 36, W - 32, 26);
      oc.fillStyle = gym.feedbackColor;
      oc.font = "bold 10px monospace";
      oc.textAlign = "center";
      oc.fillText(gym.feedback, W / 2, H - 19);
    }

    // ========================================
    // RENDER MINIGIOCO 3/3: BOXE (PUNCH-OUT IN PALE)
    // ========================================
    function drawBoxe(now) {
      // Sfondo palestra / ring improvvisato in Pale
      oc.fillStyle = "#161826";
      oc.fillRect(0, 0, W, H);

      // Corde del ring sullo sfondo
      oc.fillStyle = "#2b2d42";
      oc.fillRect(0, 152, W, H - 152);
      oc.fillStyle = "#343a40";
      oc.fillRect(0, 178, W, H - 178);
      [96, 126, 156].forEach((ry, idx) => {
        oc.fillStyle = idx === 1 ? "#e63946" : "#ced4da";
        oc.fillRect(0, ry, W, 4);
      });
      // Pali d'angolo
      oc.fillStyle = "#495057";
      oc.fillRect(28, 72, 14, 114);
      oc.fillRect(W - 42, 72, 14, 114);

      // --- CRI DI FRONTE A NOI (STILE PUNCH-OUT) ---
      let cx = W / 2;
      let cy = 114;
      const bob = Math.sin(now / 150) * 4;

      if (boxe.state === "idle") {
        cx += Math.sin(now / 280) * 12;
        cy += bob;
      } else if (boxe.state === "windup") {
        if (boxe.attackType === "left") cx -= 18;
        else if (boxe.attackType === "right") cx += 18;
        else cy += 14;
      } else if (boxe.state === "strike") {
        cy += 16;
      } else if (boxe.state === "stunned") {
        cx += Math.sin(now / 40) * 5;
        cy += 8;
      } else if (boxe.state === "tired") {
        cy += 10 + Math.sin(now / 110) * 3;
      }
      if (boxe.criHurt > 0) {
        cx += Math.sin(now / 20) * 8;
      }

      // Corpo e busto di Cri
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(cx - 38, cy + 16, 76, 74);
      oc.fillStyle = boxe.criHurt > 0 ? "#ffb4a2" : criData.shirtColor;
      oc.fillRect(cx - 34, cy + 20, 68, 66);

      // Testa di Cri
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(cx - 24, cy - 30, 48, 48);
      oc.fillStyle = boxe.criHurt > 0 ? "#ffc2b4" : "#ffcdb2";
      oc.fillRect(cx - 20, cy - 26, 40, 40);

      // Capelli spiky di Cri
      oc.fillStyle = criData.hairColor;
      oc.fillRect(cx - 22, cy - 34, 44, 12);
      oc.fillRect(cx - 16, cy - 42, 8, 10);
      oc.fillRect(cx - 2, cy - 44, 9, 12);
      oc.fillRect(cx + 12, cy - 40, 8, 10);

      // Espressione viso (concentrato vs stordito)
      oc.fillStyle = "#111";
      if (boxe.state === "stunned") {
        // Occhi a X + stelline che girano
        oc.font = "bold 12px monospace";
        oc.textAlign = "center";
        oc.fillText("X", cx - 9, cy - 4);
        oc.fillText("X", cx + 9, cy - 4);
        for (let s = 0; s < 3; s++) {
          const ang = now / 180 + (s * Math.PI * 2) / 3;
          oc.fillStyle = "#ffd166";
          oc.fillText("★", cx + Math.cos(ang) * 26, cy - 44 + Math.sin(ang) * 7);
        }
      } else {
        oc.fillRect(cx - 13, cy - 10, 6, 5);
        oc.fillRect(cx + 7, cy - 10, 6, 5);
        // Sopracciglia grintose
        oc.fillRect(cx - 15, cy - 14, 9, 2);
        oc.fillRect(cx + 6, cy - 14, 9, 2);
      }

      // Guantoni rossi di Cri (telegraph super leggibile!)
      let glX = cx - 48, glY = cy + 28, glR = 16;
      let grX = cx + 48, grY = cy + 28, grR = 16;
      let glCol = "#d90429", grCol = "#d90429";

      const blinkWarn = Math.floor(now / 70) % 2 === 0;
      if (boxe.state === "windup") {
        if (boxe.attackType === "left") {
          glX = cx - 76; glY = cy + 16; glR = 20;
          glCol = blinkWarn ? "#ffd166" : "#ff006e";
        } else if (boxe.attackType === "right") {
          grX = cx + 76; grY = cy + 16; grR = 20;
          grCol = blinkWarn ? "#ffd166" : "#ff006e";
        } else {
          glX = cx - 26; glY = cy + 62; glR = 19;
          grX = cx + 26; grY = cy + 62; grR = 19;
          glCol = grCol = blinkWarn ? "#ffd166" : "#ff9f1c";
        }
      } else if (boxe.state === "strike") {
        if (boxe.attackType === "left") {
          glX = W / 2 - 26; glY = cy + 56; glR = 30;
        } else if (boxe.attackType === "right") {
          grX = W / 2 + 26; grY = cy + 56; grR = 30;
        } else {
          glX = W / 2 - 18; glY = cy + 44; glR = 28;
          grX = W / 2 + 18; grY = cy + 44; grR = 28;
        }
      } else if (boxe.state === "stunned" || boxe.state === "tired") {
        glX = cx - 54; glY = cy + 62;
        grX = cx + 54; grY = cy + 62;
      }

      [
        { x: glX, y: glY, r: glR, col: glCol },
        { x: grX, y: grY, r: grR, col: grCol }
      ].forEach((g) => {
        oc.fillStyle = "#1d1e2c";
        oc.beginPath();
        oc.arc(g.x, g.y, g.r + 2, 0, Math.PI * 2);
        oc.fill();
        oc.fillStyle = g.col;
        oc.beginPath();
        oc.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        oc.fill();
        oc.fillStyle = "rgba(255,255,255,0.35)";
        oc.beginPath();
        oc.arc(g.x - g.r * 0.25, g.y - g.r * 0.25, g.r * 0.3, 0, Math.PI * 2);
        oc.fill();
      });

      // Freccione gigante di avviso durante windup
      if (boxe.state === "windup") {
        oc.fillStyle = blinkWarn ? "#ffd166" : "#ffffff";
        oc.font = "bold 20px monospace";
        oc.textAlign = "center";
        if (boxe.attackType === "left") {
          oc.fillText("SCHIVA ▶▶", W - 82, 134);
        } else if (boxe.attackType === "right") {
          oc.fillText("◀◀ SCHIVA", 82, 134);
        } else {
          oc.fillText("▼▼ PARA ▼▼", W / 2, 74);
        }
      }

      // --- GUANTONI BLU DI NICK IN PRIMO PIANO (IN BASSO) ---
      let nx = W / 2;
      let ny = 228;
      if (boxe.dodgeDir === "left") nx -= 74;
      else if (boxe.dodgeDir === "right") nx += 74;
      else if (boxe.dodgeDir === "down") ny -= 26; // Alza i guantoni in guardia stretta!

      const punchLift = boxe.punchAnim > 0 ? Math.sin(boxe.punchAnim * Math.PI) * 76 : 0;
      const nLeftY = ny - (boxe.punchHand === 0 ? punchLift : 0);
      const nRightY = ny - (boxe.punchHand === 1 ? punchLift : 0);
      const nSpread = boxe.dodgeDir === "down" ? 22 : 52;

      [
        { x: nx - nSpread, y: nLeftY },
        { x: nx + nSpread, y: nRightY }
      ].forEach((ng) => {
        oc.fillStyle = "#1d1e2c";
        oc.beginPath();
        oc.arc(ng.x, ng.y, 24, 0, Math.PI * 2);
        oc.fill();
        oc.fillStyle = boxe.dodgeDir === "down" ? "#06d6a0" : "#3a86ff";
        oc.beginPath();
        oc.arc(ng.x, ng.y, 21, 0, Math.PI * 2);
        oc.fill();
        oc.fillStyle = "rgba(255,255,255,0.3)";
        oc.beginPath();
        oc.arc(ng.x - 6, ng.y - 6, 6, 0, Math.PI * 2);
        oc.fill();
      });

      // HUD Boxe in alto
      oc.fillStyle = "rgba(12, 14, 24, 0.9)";
      oc.fillRect(0, 0, W, 38);
      oc.fillStyle = "#d90429";
      oc.fillRect(0, 37, W, 2);

      // Cuori Nick a sinistra
      drawHearts(oc, 12, 12, boxe.nickHp, boxe.nickMaxHp);

      // Barra resistenza Cri a destra
      const cW = 190;
      const cX = W - cW - 14;
      oc.fillStyle = "#ffd166";
      oc.font = "bold 10px monospace";
      oc.textAlign = "right";
      oc.fillText("CRI STAMINA", cX - 8, 22);
      oc.fillStyle = "#2b2d42";
      oc.fillRect(cX, 12, cW, 14);
      oc.fillStyle = "#d90429";
      oc.fillRect(cX, 12, Math.round(cW * (boxe.criHp / boxe.criMaxHp)), 14);
      oc.strokeStyle = "#ffffff";
      oc.lineWidth = 1.5;
      oc.strokeRect(cX, 12, cW, 14);

      // Prompt in basso
      oc.fillStyle = "rgba(10, 12, 22, 0.92)";
      oc.fillRect(16, H - 32, W - 32, 24);
      oc.strokeStyle = boxe.promptColor;
      oc.lineWidth = 1.5;
      oc.strokeRect(16, H - 32, W - 32, 24);
      oc.fillStyle = boxe.promptColor;
      oc.font = "bold 10px monospace";
      oc.textAlign = "center";
      oc.fillText(boxe.promptText, W / 2, H - 16);
    }

    // ========================================
    // LOOP PRINCIPALE PALE (PALESTRA -> BOXE)
    // ========================================
    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      modeTime += dt;

      overlay.tickExit(dt);
      if (!mode.endsWith("_play")) overlay.resetExit();

      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);

      // ========== PALESTRA (PANCA PIANA) ==========
      if (mode === "gym_ready") {
        if (justPressed("a")) {
          initGym();
          mode = "gym_play";
          modeTime = 0;
          EXTRA.playJingle([440, 554], 0.06, "triangle", 0.045);
        } else if (justPressed("b")) {
          closePale(false);
          return;
        }
      } else if (mode === "gym_play") {
        if (justPressed("b") && overlay.tryExit()) {
          closePale(false);
          return;
        }

        const cfg = GYM_SETS[gym.setIdx];

        if (gym.cooldown > 0) {
          gym.cooldown = Math.max(0, gym.cooldown - dt);
          gym.barY = Math.max(0, gym.barY - dt * 2.4);
          gym.tilt *= Math.pow(0.05, dt);
        } else {
          // Spinta alternata ◀ (lato sinistro su) e ▶ (lato destro su)
          if (justPressed("left")) {
            gym.barY = Math.min(1.05, gym.barY + cfg.lift);
            gym.tilt += cfg.tiltStep;
            gym.nextSide = "right";
            playBeep(420 + Math.round(gym.barY * 220), 0.035, "square", 0.035);
          }
          if (justPressed("right")) {
            gym.barY = Math.min(1.05, gym.barY + cfg.lift);
            gym.tilt -= cfg.tiltStep;
            gym.nextSide = "left";
            playBeep(480 + Math.round(gym.barY * 220), 0.035, "square", 0.035);
          }

          // Gravità del peso + sbilanciamento naturale sui carichi pesanti
          if (gym.barY > 0) {
            gym.barY = Math.max(0, gym.barY - cfg.grav * dt);
            const sway = Math.sin(modeTime * 2.0 + gym.setIdx * 1.7) * (cfg.drift || 0);
            gym.tilt += (gym.tilt * 0.75 + sway) * dt;
          } else {
            gym.tilt *= Math.pow(0.15, dt);
          }

          // Controllo perdita equilibrio
          if (Math.abs(gym.tilt) >= 28) {
            gym.hp--;
            gym.barY = 0;
            gym.tilt = 0;
            gym.cooldown = 0.55;
            shakeTimer = 0.3;
            flashColor = "#ef476f";
            flashTimer = 0.18;
            EXTRA.playError();
            gym.feedback = "BILANCIERE STORTO!! ALTERNA ◀ E ▶ CON RITMO!";
            gym.feedbackColor = "#ef476f";
            if (gym.hp <= 0) {
              mode = "gym_fail";
              modeTime = 0;
            }
          } else if (gym.barY >= 1.0) {
            // Ripetizione completata!
            gym.repInSet++;
            gym.cooldown = 0.5;
            flashColor = "#06d6a0";
            flashTimer = 0.14;
            EXTRA.playJingle([587, 784], 0.05, "square", 0.045);

            if (gym.repInSet >= cfg.reps) {
              gym.setIdx++;
              gym.repInSet = 0;
              if (gym.setIdx >= GYM_SETS.length) {
                game.setFlag("cri_gym_done", true);
                mode = "gym_win";
                modeTime = 0;
                EXTRA.playSuccess();
              } else {
                gym.feedback = `OTTIMO!! ORA CARICHIAMO ${GYM_SETS[gym.setIdx].kg} KG!!`;
                gym.feedbackColor = "#06d6a0";
              }
            } else {
              gym.feedback = `REP CHIUSA!! ANCORA ${cfg.reps - gym.repInSet} CON ${cfg.kg} KG!`;
              gym.feedbackColor = "#06d6a0";
            }
          }
        }
      } else if (mode === "gym_fail") {
        if (modeTime > 0.35 && justPressed("a")) {
          initGym();
          mode = "gym_play";
          modeTime = 0;
        } else if (modeTime > 0.35 && justPressed("b")) {
          closePale(false);
          return;
        }
      } else if (mode === "gym_win") {
        if (modeTime > 0.45 && justPressed("a")) {
          mode = "boxe_ready";
          modeTime = 0;
        }
      }
      // ========== BOXE (SPARRING STILE PUNCH-OUT) ==========
      else if (mode === "boxe_ready") {
        if (justPressed("a")) {
          initBoxe();
          mode = "boxe_play";
          modeTime = 0;
          EXTRA.playJingle([440, 587, 880], 0.06, "square", 0.045);
        } else if (justPressed("b")) {
          closePale(false);
          return;
        }
      } else if (mode === "boxe_play") {
        if (justPressed("b") && overlay.tryExit()) {
          closePale(false);
          return;
        }

        if (boxe.criHurt > 0) boxe.criHurt = Math.max(0, boxe.criHurt - dt);
        if (boxe.punchAnim > 0) boxe.punchAnim = Math.max(0, boxe.punchAnim - dt * 5.2);
        if (boxe.dodgeTimer > 0) {
          boxe.dodgeTimer = Math.max(0, boxe.dodgeTimer - dt);
          if (boxe.dodgeTimer === 0) boxe.dodgeDir = null;
        }

        // Schivate e parata di Nick
        if (justPressed("left")) {
          boxe.dodgeDir = "left";
          boxe.dodgeTimer = 0.62;
          playBeep(460, 0.035, "triangle", 0.035);
        } else if (justPressed("right")) {
          boxe.dodgeDir = "right";
          boxe.dodgeTimer = 0.62;
          playBeep(520, 0.035, "triangle", 0.035);
        } else if (justPressed("down")) {
          boxe.dodgeDir = "down";
          boxe.dodgeTimer = 0.52;
          playBeep(320, 0.04, "square", 0.035);
        }

        // Pugno di Nick con [A]
        if (justPressed("a") && boxe.punchAnim <= 0.15) {
          boxe.punchAnim = 1.0;
          boxe.punchHand = 1 - boxe.punchHand;
          boxe.dodgeDir = null;
          boxe.dodgeTimer = 0;

          if (boxe.state === "stunned" || boxe.state === "tired") {
            boxe.criHp = Math.max(0, boxe.criHp - 1);
            boxe.criHurt = 0.22;
            boxe.hitsInOpening++;
            shakeTimer = 0.16;
            flashColor = "#ffffff";
            flashTimer = 0.1;
            EXTRA.playJingle([580, 780], 0.035, "square", 0.045);

            if (boxe.criHp <= 0) {
              mode = "boxe_win";
              modeTime = 0;
              EXTRA.playSuccess();
            } else if (boxe.hitsInOpening >= 3) {
              // Dopo una combo da 3 colpi Cri rialza la guardia
              boxe.state = "idle";
              boxe.timer = 0.72;
              boxe.promptText = "GRAN COMBO! CRI RIALZA LA GUARDIA!";
              boxe.promptColor = "#90e0ef";
            }
          } else {
            // Cri ha la guardia alta
            playBeep(190, 0.05, "square", 0.035);
            boxe.promptText = "PARATO! SCHIVA PRIMA IL SUO COLPO E POI COLPISCI!";
            boxe.promptColor = "#ffd166";
          }
        }

        // Macchina a stati di Cri
        if (mode === "boxe_play") {
          boxe.timer -= dt;
          if (boxe.timer <= 0) {
            if (boxe.state === "idle") {
              pickNextCriMove();
            } else if (boxe.state === "windup") {
              // Parte il colpo! Controlla se Nick ha schivato/parato nella direzione giusta
              const needed = boxe.attackType === "left" ? "right"
                : boxe.attackType === "right" ? "left"
                  : "down";
              const dodged = boxe.dodgeDir === needed || Boolean(inputDown[needed]);
              if (dodged) {
                boxe.state = "stunned";
                boxe.timer = 1.3;
                boxe.hitsInOpening = 0;
                flashColor = "#06d6a0";
                flashTimer = 0.12;
                EXTRA.playJingle([523, 784], 0.045, "triangle", 0.045);
                boxe.promptText = needed === "down"
                  ? "PARATA PERFETTA!! CONTRATTACCA CON [A]!"
                  : "SCHIVATA PERFETTA!! MARTELLA [A]!";
                boxe.promptColor = "#06d6a0";
              } else {
                boxe.state = "strike";
                boxe.timer = 0.28;
                boxe.nickHp--;
                shakeTimer = 0.32;
                flashColor = "#ef476f";
                flashTimer = 0.2;
                EXTRA.playError();
                boxe.promptText = "COLPITO!! GUARDA LA FRECCIA PRIMA DEL PUGNO!";
                boxe.promptColor = "#ef476f";
                if (boxe.nickHp <= 0) {
                  mode = "boxe_fail";
                  modeTime = 0;
                }
              }
            } else if (boxe.state === "strike" || boxe.state === "stunned" || boxe.state === "tired") {
              boxe.state = "idle";
              boxe.timer = 0.65 + Math.random() * 0.4;
              boxe.promptText = "Attento alla prossima mossa di Cri...";
              boxe.promptColor = "#90e0ef";
            }
          }
        }
      } else if (mode === "boxe_fail") {
        if (modeTime > 0.35 && justPressed("a")) {
          initBoxe();
          mode = "boxe_play";
          modeTime = 0;
        } else if (modeTime > 0.35 && justPressed("b")) {
          closePale(false);
          return;
        }
      } else if (mode === "boxe_win") {
        if (modeTime > 0.45 && justPressed("a")) {
          closePale(true);
          return;
        }
      }

      overlay.endFrame();

      // --- RENDER ---
      oc.save();
      if (shakeTimer > 0) {
        oc.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5);
      }

      if (mode.startsWith("gym_")) drawGym(ts);
      else drawBoxe(ts);

      if (flashTimer > 0) {
        oc.fillStyle = flashColor;
        oc.globalAlpha = Math.min(0.55, flashTimer * 3);
        oc.fillRect(0, 0, W, H);
        oc.globalAlpha = 1;
      }

      if (mode === "gym_ready") {
        drawModal(
          oc,
          "ALLENAMENTO 2/3 — PANCA PIANA",
          [
            "3 serie in Pale: 60 KG, 80 KG e 100 KG!",
            "Alterna ◀ e ▶ per spingere il bilanciere",
            "dritto fino alla linea verde senza sbilanciarlo!"
          ],
          "[A] INIZIA PANCA   •   [B] ESCI",
          "#ffd166"
        );
      } else if (mode === "gym_fail") {
        drawModal(
          oc,
          "BILANCIERE CADUTO!",
          [
            "I dischi sono scivolati di lato!",
            "Segui i pulsanti illuminati ◀ e ▶",
            "alternando il ritmo senza forzare un lato solo."
          ],
          "[A] RIPROVA PANCA   •   [B] ESCI",
          "#ef476f"
        );
      } else if (mode === "gym_win") {
        drawModal(
          oc,
          "100 KG CHIUSI! (2/3)",
          [
            "Panca piana dominata alla grande!",
            "Manca solo l'ultimo round: guantoni su",
            "per lo sparring di BOXE! (Checkpoint salvato)"
          ],
          "PREMI [A] PER LA BOXE",
          "#06d6a0"
        );
      } else if (mode === "boxe_ready") {
        drawModal(
          oc,
          "ALLENAMENTO 3/3 — BOXE IN PALE",
          [
            "Sparring finale con Cri!",
            "Schiva i ganci con ◀ / ▶ e para il montante",
            "con ▼, poi contrattacca martellando [A]!"
          ],
          "[A] SUONA IL GONG   •   [B] ESCI",
          "#d90429"
        );
      } else if (mode === "boxe_fail") {
        drawModal(
          oc,
          "FINITO AL TAPPETO!",
          [
            "Cri picchia duro in allenamento!",
            "Aspetta il lampo sul guantone, schiva nella",
            "direzione indicata e colpisci solo a guardia aperta."
          ],
          "[A] RIPROVA BOXE   •   [B] ESCI",
          "#ef476f"
        );
      } else if (mode === "boxe_win") {
        drawModal(
          oc,
          "ALLENAMENTO COMPLETATO! (3/3)",
          [
            "Corsa, 100 kg di panca e sparring chiusi!",
            "Cri è pronto a unirsi alla compagnia:",
            "siete finalmente 7 SU 7!!"
          ],
          "PREMI [A] PER CONTINUARE",
          "#06d6a0"
        );
      }

      oc.restore();
      overlay.drawExitPrompt();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }
})();