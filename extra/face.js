// ==========================================
// EXTRA/FACE.JS - Quest di Face a Vedelago
// Vestiti sparsi nel deserto -> 3 Materiali -> Atelier 3 Capi (3 minigiochi diversi)
// ==========================================
(function () {
  if (!window.EXTRA) return;

  // ----------------------------------------
  // 1. RILEVAMENTO AUTOMATICO MAPPA DI FACE, SCERIFFO, OASI E SALOON
  // ----------------------------------------
  function tileBlocked(map, x, y) {
    if (!map || !map.layout) return true;
    if (y < 0 || y >= map.layout.length) return true;
    if (x < 0 || x >= map.layout[0].length) return true;
    if (typeof isBlocked === "function") return isBlocked(map, x, y);
    return false;
  }

  function findEntityAcrossMaps(regexOrId, mapFilter = null) {
    for (const mapId of Object.keys(MAPS)) {
      if (mapFilter && !mapFilter(mapId)) continue;
      const m = MAPS[mapId];
      if (!m || !m.entities) continue;
      const found = m.entities.find((e) =>
        typeof regexOrId === "string" ? e.id === regexOrId : regexOrId.test(e.id)
      );
      if (found) return { mapId, entity: found };
    }
    return null;
  }

  const faceFound = findEntityAcrossMaps("face_npc");
  const faceMapId = faceFound
    ? faceFound.mapId
    : (MAPS.casa_face ? "casa_face" : "vedelago");

  const sheriffFound = findEntityAcrossMaps(
    /sceriff|sheriff/i,
    (id) => /vedelago|sceriff|sheriff|saloon|face/i.test(id)
  );

  // Trova punti sicuri (calpestabili, non sui portali e con spazio attorno) in una mappa
  function getOpenSpots(mapId, minNeighbors = 6) {
    const map = MAPS[mapId];
    if (!map || !map.layout) return [];
    const rows = map.layout.length;
    const cols = map.layout[0].length;
    const portals = map.portals || [];
    const entities = map.entities || [];
    const spots = [];

    for (let y = 2; y < rows - 2; y++) {
      for (let x = 2; x < cols - 2; x++) {
        if (tileBlocked(map, x, y)) continue;
        if (portals.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) <= 2)) continue;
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

  function pickClosestSpot(spots, targetX, targetY, used, minDist = 3) {
    let best = null;
    let bestScore = Infinity;
    for (const s of spots) {
      if (used.some((u) => Math.hypot(u.x - s.x, u.y - s.y) < minDist)) continue;
      const d = Math.hypot(s.x - targetX, s.y - targetY);
      if (d < bestScore) {
        bestScore = d;
        best = s;
      }
    }
    if (best) used.push(best);
    return best;
  }

  // ----------------------------------------
  // 2. MATERIALI DELLA QUEST & INVENTARIO
  // ----------------------------------------
  const MATERIALS = [
    {
      flag: "face_mat_stoffa",
      itemId: "stoffa_pregiata",
      name: "Rotolo di Cotone Pregiato",
      shortName: "Cotone pregiato",
      desc: "Stoffa di ottima qualità recuperata vicino all'Oasi di Vedelago."
    },
    {
      flag: "face_mat_filo",
      itemId: "filo_oro_zip",
      name: "Filo d'Oro e Zip",
      shortName: "Filo d'oro e zip",
      desc: "Bobina di filo resistente e cerniere di scorta per i capi di Face."
    },
    {
      flag: "face_mat_etichette",
      itemId: "etichette_brand",
      name: "Cartamodello ed Etichette",
      shortName: "Cartamodello ed etichette",
      desc: "Gli schemi originali e le etichette cucite a mano della collezione."
    }
  ];

  MATERIALS.forEach((m) => EXTRA.addItem(m.itemId, m.name, m.desc));

  function countMaterials() {
    return MATERIALS.reduce((acc, m) => acc + (g.getFlag(m.flag) ? 1 : 0), 0);
  }

  function missingMaterialsText() {
    return MATERIALS.filter((m) => !g.getFlag(m.flag))
      .map((m) => m.shortName)
      .join(", ");
  }

  // ----------------------------------------
  // 3. REGISTRAZIONE QUEST (ZERO SPOILER PRIMA DI VEDELAGO)
  // ----------------------------------------
  EXTRA.registerQuest("face", (game) => {
    if (!game.hasFriend("albi")) return null;

    if (game.hasFriend("face")) {
      return {
        title: "Atelier nel Deserto",
        short: "Face è nella compagnia!",
        details: "Hai aiutato Face a completare la collezione a Vedelago e si è unito al gruppo.",
        done: true,
        priority: 70
      };
    }

    // Finché non sei entrato a Vedelago (e hai già fatto gli amici di Vallà), obiettivo neutro senza spoiler
    if (!game.getFlag("face_entered_vedelago") && !game.getFlag("face_quest_started")) {
      return {
        title: "Oltre i confini di Vallà",
        short: "Esplora le zone fuori paese",
        details: "Mancano ancora degli amici all'appello! Prova a uscire da Vallà e dare un'occhiata alle zone vicine.",
        done: false,
        priority: 70
      };
    }

    if (!game.getFlag("face_quest_started")) {
      return {
        title: "Vestiti nel Deserto",
        short: "Segui i vestiti sparsi a Vedelago",
        details: "Vedelago è piena di felpe, magliette e manichini sparsi ovunque sulla sabbia! Segui la scia di vestiti per trovare Face.",
        done: false,
        priority: 75
      };
    }

    const got = countMaterials();
    if (got < 3) {
      return {
        title: "Aiuta Face a Vedelago",
        short: `Recupera i materiali (${got}/3)`,
        details: `Il vento del deserto ha sparso i materiali di Face a Vedelago! Mancano: ${missingMaterialsText()}.`,
        done: false,
        priority: 75
      };
    }

    const doneCapi = Number(game.getFlag("face_garments_done") || 0);
    return {
      title: "Finiamo la Collezione!",
      short: `Completa i vestiti con Face (${doneCapi}/3)`,
      details: "Hai tutti i materiali! Parla con Face per finire gli ultimi 3 capi della collezione e liberarlo dal lavoro.",
      done: false,
      priority: 75
    };
  });

  // ----------------------------------------
  // 4. DISEGNO PIXEL-ART DI VESTITI SPARSI E MATERIALI
  // ----------------------------------------
  function drawGarment(kind, colorA, colorB) {
    return function (c, sx, sy, now) {
      // Appena il giocatore vede Vedelago, aggiorna il flag (una volta sola)
      if (state.mapId === "vedelago" && !state.flags.face_entered_vedelago) {
        g.setFlag("face_entered_vedelago", true);
      }

      // Ombra sulla sabbia
      c.fillStyle = "rgba(0, 0, 0, 0.22)";
      c.beginPath();
      c.ellipse(sx + 16, sy + 26, 10, 4, 0, 0, Math.PI * 2);
      c.fill();

      if (kind === "hoodie") {
        // Felpa oversize
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 5, sy + 9, 22, 16);
        c.fillRect(sx + 10, sy + 4, 12, 6);
        c.fillStyle = colorA;
        c.fillRect(sx + 6, sy + 10, 20, 14);
        c.fillRect(sx + 11, sy + 5, 10, 5);
        // Cappuccio interno + tasca marsupio + lacci
        c.fillStyle = colorB;
        c.fillRect(sx + 13, sy + 6, 6, 4);
        c.fillRect(sx + 10, sy + 18, 12, 4);
        c.fillStyle = "#fdfcf8";
        c.fillRect(sx + 14, sy + 11, 1, 5);
        c.fillRect(sx + 17, sy + 11, 1, 5);
      } else if (kind === "tshirt") {
        // T-shirt grafica
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 4, sy + 9, 24, 7);
        c.fillRect(sx + 8, sy + 9, 16, 16);
        c.fillStyle = colorA;
        c.fillRect(sx + 5, sy + 10, 22, 5);
        c.fillRect(sx + 9, sy + 10, 14, 14);
        // Stampa centrale
        c.fillStyle = colorB;
        c.fillRect(sx + 12, sy + 14, 8, 5);
      } else if (kind === "pants") {
        // Cargo / Jeans stesi
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 8, sy + 7, 16, 7);
        c.fillRect(sx + 8, sy + 14, 7, 12);
        c.fillRect(sx + 17, sy + 14, 7, 12);
        c.fillStyle = colorA;
        c.fillRect(sx + 9, sy + 8, 14, 6);
        c.fillRect(sx + 9, sy + 14, 5, 11);
        c.fillRect(sx + 18, sy + 14, 5, 11);
        // Tasconi cargo
        c.fillStyle = colorB;
        c.fillRect(sx + 9, sy + 16, 4, 4);
        c.fillRect(sx + 19, sy + 16, 4, 4);
      } else if (kind === "mannequin") {
        // Manichino da sarto
        c.fillStyle = "#582f0e";
        c.fillRect(sx + 15, sy + 17, 2, 9);
        c.fillRect(sx + 11, sy + 24, 10, 2);
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 10, sy + 6, 12, 12);
        c.fillStyle = colorA;
        c.fillRect(sx + 11, sy + 7, 10, 10);
        c.fillStyle = colorB;
        c.fillRect(sx + 13, sy + 3, 6, 4);
      } else {
        // Pila di stoffe e ritagli
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 6, sy + 12, 20, 13);
        c.fillStyle = colorA;
        c.fillRect(sx + 7, sy + 18, 18, 6);
        c.fillStyle = colorB;
        c.fillRect(sx + 9, sy + 13, 14, 5);
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 11, sy + 10, 10, 3);
      }

      // Leggero svolazzamento al vento del deserto
      if (Math.floor(now / 420 + sx) % 3 === 0) {
        c.fillStyle = "rgba(255, 255, 255, 0.35)";
        c.fillRect(sx + 23, sy + 12, 3, 1);
      }
    };
  }

  function drawMaterialProp(kind) {
    return function (c, sx, sy, now) {
      const bob = Math.sin(now / 280 + sx) * 1.8;
      // Alone dorato per farlo risaltare sulla sabbia
      c.fillStyle = "rgba(255, 209, 102, 0.30)";
      c.beginPath();
      c.arc(sx + 16, sy + 16 + bob, 12, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "rgba(0,0,0,0.25)";
      c.beginPath();
      c.ellipse(sx + 16, sy + 25, 8, 3, 0, 0, Math.PI * 2);
      c.fill();

      if (kind === "stoffa") {
        // Rotolo di cotone pregiato
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 5, sy + 10 + bob, 22, 12);
        c.fillStyle = "#e9c46a";
        c.fillRect(sx + 6, sy + 11 + bob, 18, 10);
        c.fillStyle = "#f4a261";
        c.fillRect(sx + 6, sy + 15 + bob, 18, 3);
        c.fillStyle = "#fdfcf8";
        c.fillRect(sx + 22, sy + 11 + bob, 4, 10);
      } else if (kind === "filo") {
        // Bobina filo d'oro + zip
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 9, sy + 6 + bob, 14, 18);
        c.fillStyle = "#bc6c25";
        c.fillRect(sx + 10, sy + 7 + bob, 12, 3);
        c.fillRect(sx + 10, sy + 20 + bob, 12, 3);
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 11, sy + 10 + bob, 10, 10);
        c.fillStyle = "#fff3b0";
        c.fillRect(sx + 13, sy + 10 + bob, 3, 10);
      } else {
        // Cartamodello + etichette
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 7, sy + 6 + bob, 18, 20);
        c.fillStyle = "#90e0ef";
        c.fillRect(sx + 8, sy + 7 + bob, 16, 18);
        c.fillStyle = "#ffffff";
        c.fillRect(sx + 10, sy + 10 + bob, 12, 2);
        c.fillRect(sx + 10, sy + 14 + bob, 10, 2);
        c.fillRect(sx + 10, sy + 18 + bob, 8, 2);
        // Tag rosso etichetta
        c.fillStyle = "#e63946";
        c.fillRect(sx + 17, sy + 16 + bob, 6, 7);
      }

      if (Math.floor(now / 230 + sx) % 2 === 0) {
        c.fillStyle = "#ffffff";
        c.fillRect(sx + 23, sy + 5 + bob, 2, 6);
        c.fillRect(sx + 21, sy + 7 + bob, 6, 2);
      }
    };
  }

  // ----------------------------------------
  // 5. PIAZZAMENTO SCIA DI VESTITI + 3 MATERIALI A VEDELAGO
  // ----------------------------------------
  (function populateVedelagoClothesAndMaterials() {
    const ved = MAPS.vedelago;
    if (!ved || !ved.layout) return;

    const rows = ved.layout.length;
    const cols = ved.layout[0].length;
    const portals = ved.portals || [];

    const entryPortal = portals.find((p) => p.toMap === "valla") || { x: 2, y: Math.floor(rows / 2) };
    const faceDoor = portals.find((p) => p.toMap === faceMapId)
      || (faceFound && faceFound.mapId === "vedelago" ? faceFound.entity : null)
      || { x: Math.floor(cols * 0.72), y: Math.floor(rows * 0.45) };

    // Trova centro Oasi (tile 'W' o 'F') e Saloon se presenti
    let oasisX = 0, oasisY = 0, oasisN = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const ch = ved.layout[y][x];
        if (ch === "W" || ch === "F") {
          oasisX += x;
          oasisY += y;
          oasisN++;
        }
      }
    }
    const oasisPos = oasisN > 0
      ? { x: Math.round(oasisX / oasisN), y: Math.round(oasisY / oasisN) }
      : { x: Math.floor(cols * 0.78), y: Math.floor(rows * 0.78) };

    const saloonRef = portals.find((p) => /saloon/i.test(p.toMap || ""))
      || (ved.entities || []).find((e) => /saloon/i.test(e.id || ""))
      || { x: Math.floor(cols * 0.35), y: Math.floor(rows * 0.25) };

    let spots = getOpenSpots("vedelago", 6);
    if (spots.length < 15) spots = getOpenSpots("vedelago", 4);
    const used = [];

    // --- 5A. SCIA DI 8 VESTITI SPARSI OVUNQUE A VEDELAGO ---
    const CLOTHES_SPEC = [
      {
        t: 0.12, ox: 1, oy: -1, kind: "hoodie", c1: "#e63946", c2: "#9d0208",
        lines: [
          "Una felpa oversize rossa abbandonata proprio all'ingresso di Vedelago!",
          "Pippo: «Questa è roba di Face al 100%... ma che ci fa un atelier in mezzo al Far West?!»"
        ]
      },
      {
        t: 0.26, ox: -1, oy: 2, kind: "tshirt", c1: "#fdfcf8", c2: "#3a86ff",
        lines: [
          "Una maglietta bianca piena di sabbia con un disegno cucito a mano sul petto.",
          "Sembra quasi una scia... continuiamo a seguire i vestiti!"
        ]
      },
      {
        t: 0.42, ox: 2, oy: -2, kind: "pants", c1: "#457b9d", c2: "#1d3557",
        lines: [
          "Un paio di cargo pieni di spilli e gessetti da sarto nelle tasche!",
          "Face deve aver aperto baracca qui vicino."
        ]
      },
      {
        t: 0.58, ox: -2, oy: 1, kind: "mannequin", c1: "#f4a261", c2: "#e76f51",
        lines: [
          "Un manichino di legno piantato in mezzo al deserto come uno spaventapasseri!",
          "Sul colletto c'è scritto «PROTOTIPO #4 — NON TOCCARE»."
        ]
      },
      {
        t: 0.74, ox: 1, oy: 2, kind: "pile", c1: "#8338ec", c2: "#ff006e",
        lines: [
          "Una montagna di ritagli di stoffa colorata volati via col vento caldo.",
          "Ci stiamo chiaramente avvicinando al covo di Face!"
        ]
      },
      {
        t: 0.88, ox: -1, oy: -1, kind: "hoodie", c1: "#2a9d8f", c2: "#264653",
        lines: [
          "Un'altra felpa quasi finita, manca solo la cucitura della manica destra!",
          "Face deve essere letteralmente a due passi da qui!"
        ]
      },
      {
        t: 0.48, ox: 5, oy: 5, kind: "tshirt", c1: "#ffd166", c2: "#1d1e2c",
        lines: [
          "Una t-shirt giallo senape finita in mezzo alla sabbia. Ha ancora l'etichetta fatta a mano di Face!"
        ]
      },
      {
        t: 0.65, ox: -6, oy: -4, kind: "mannequin", c1: "#e9c46a", c2: "#2a9d8f",
        lines: [
          "Un altro manichino vestito streetwear in pieno stile Far West. I cowboy qui intorno sono confusissimi."
        ]
      }
    ];

    CLOTHES_SPEC.forEach((cl, idx) => {
      const tx = Math.round(entryPortal.x + (faceDoor.x - entryPortal.x) * cl.t) + cl.ox;
      const ty = Math.round(entryPortal.y + (faceDoor.y - entryPortal.y) * cl.t) + cl.oy;
      const pos = pickClosestSpot(spots, tx, ty, used, 3);
      if (!pos) return;

      EXTRA.upsertEntity("vedelago", {
        id: `vestito_sparso_face_${idx}`,
        type: "prop",
        x: pos.x,
        y: pos.y,
        // Dopo il reclutamento resta solo il manichino "iconico" come ricordo del drop!
        hidden: (s) => !s.party.includes("albi") || (s.party.includes("face") && idx !== 3),
        draw: drawGarment(cl.kind, cl.c1, cl.c2),
        interact: (game) => {
          game.setFlag("face_entered_vedelago", true);
          if (game.hasFriend("face")) {
            game.say("MANICHINO DI FACE", [
              "Il manichino rimasto nel deserto con la collezione firmata da Face. Ormai è l'attrazione turistica numero uno di Vedelago!"
            ]);
            return;
          }
          game.say("VESTITO SPARSO", cl.lines);
        }
      });
    });

    // --- 5B. MATERIALE 1: ROTOLO DI COTONE PREGIATO (VICINO ALL'OASI) ---
    const stoffaPos = pickClosestSpot(spots, oasisPos.x, oasisPos.y, used, 3);
    if (stoffaPos) {
      EXTRA.upsertEntity("vedelago", {
        id: "face_prop_stoffa",
        type: "prop",
        x: stoffaPos.x,
        y: stoffaPos.y,
        hidden: (s) => !s.flags.face_quest_started || Boolean(s.flags.face_mat_stoffa) || s.party.includes("face"),
        draw: drawMaterialProp("stoffa"),
        interact: (game) => {
          game.setFlag("face_mat_stoffa", true);
          game.giveItem("stoffa_pregiata");
          const tot = countMaterials();
          if (tot >= 3) EXTRA.playSuccess();
          else EXTRA.playItem();
          game.say("COTONE PREGIATO", [
            "Hai recuperato il Rotolo di Cotone Pregiato vicino all'Oasi! Per fortuna non si è nemmeno bagnato.",
            tot >= 3
              ? "Hai tutti e 3 i materiali! Torna subito da Face per completare la collezione!"
              : `Materiali raccolti: ${tot}/3. Restano: ${missingMaterialsText()}.`
          ]);
        }
      });
    }

    // --- 5C. MATERIALE 2: FILO D'ORO & ZIP (DALLO SCERIFFO SE ESISTE, ALTRIMENTI NEL DESERTO) ---
    if (sheriffFound) {
      const sMap = sheriffFound.mapId;
      const sEnt = sheriffFound.entity;
      const origSheriffInteract = sEnt.interact;

      if (state.flags && state.flags.face_quest_started && !state.flags.face_mat_filo && !state.party.includes("face")) {
        sEnt.questMarker = "!";
      }

      EXTRA.setInteract(sMap, sEnt.id, (game) => {
        if (game.getFlag("face_quest_started") && !game.getFlag("face_mat_filo") && !game.hasFriend("face")) {
          game.say("SCERIFFO", [
            "Altolà forestieri! Cercate per caso una bobina di filo d'oro e una scatola di zip che svolazzavano in paese?",
            "Le ho sequestrate stamattina pensando fossero oro di contrabbando... ma se servono a quel matto che cuce felpe nel deserto ve le ridò subito!"
          ], () => {
            game.ask("SCERIFFO", "Però promettetemi che non trasforma la mia stella da sceriffo in un logo streetwear!", [
              {
                text: "Promesso Sceriffo, solo vestiti normali!",
                action: () => {
                  game.setFlag("face_mat_filo", true);
                  game.giveItem("filo_oro_zip");
                  EXTRA.patchEntity(sMap, sEnt.id, { questMarker: null });
                  const tot = countMaterials();
                  if (tot >= 3) EXTRA.playSuccess();
                  else EXTRA.playItem();
                  game.say("SCERIFFO", [
                    "Affare fatto! Ecco a voi il Filo d'Oro e le Zip.",
                    tot >= 3
                      ? "Avete già tutti e 3 i materiali: correte da Face a finire il lavoro!"
                      : `Materiali raccolti: ${tot}/3. Restano: ${missingMaterialsText()}.`
                  ]);
                }
              },
              {
                text: "In effetti una felpa da Sceriffo spaccherebbe...",
                action: () => {
                  game.setFlag("face_mat_filo", true);
                  game.giveItem("filo_oro_zip");
                  EXTRA.patchEntity(sMap, sEnt.id, { questMarker: null });
                  const tot = countMaterials();
                  if (tot >= 3) EXTRA.playSuccess();
                  else EXTRA.playItem();
                  game.say("SCERIFFO", [
                    "Mmmh... quasi quasi una taglia L tienimela da parte! Tieni il Filo d'Oro e le Zip, ragazzo!",
                    tot >= 3
                      ? "Avete già tutti e 3 i materiali: correte da Face!"
                      : `Materiali raccolti: ${tot}/3. Restano: ${missingMaterialsText()}.`
                  ]);
                }
              }
            ]);
          });
          return;
        }

        if (typeof origSheriffInteract === "function") {
          origSheriffInteract(game);
        } else {
          game.say("SCERIFFO", ["Qui a Vedelago la legge sono io, forestiero!"]);
        }
      });
    } else {
      const filoPos = pickClosestSpot(spots, Math.floor(cols * 0.22), Math.floor(rows * 0.78), used, 4);
      if (filoPos) {
        EXTRA.upsertEntity("vedelago", {
          id: "face_prop_filo",
          type: "prop",
          x: filoPos.x,
          y: filoPos.y,
          hidden: (s) => !s.flags.face_quest_started || Boolean(s.flags.face_mat_filo) || s.party.includes("face"),
          draw: drawMaterialProp("filo"),
          interact: (game) => {
            game.setFlag("face_mat_filo", true);
            game.giveItem("filo_oro_zip");
            const tot = countMaterials();
            if (tot >= 3) EXTRA.playSuccess();
            else EXTRA.playItem();
            game.say("FILO D'ORO E ZIP", [
              "Hai trovato la bobina di Filo d'Oro e le Zip incastrate tra la polvere del Far West!",
              tot >= 3
                ? "Hai tutti e 3 i materiali! Torna subito da Face per completare la collezione!"
                : `Materiali raccolti: ${tot}/3. Restano: ${missingMaterialsText()}.`
            ]);
          }
        });
      }
    }

    // --- 5D. MATERIALE 3: CARTAMODELLO & ETICHETTE (VICINO AL SALOON) ---
    const etichettePos = pickClosestSpot(spots, saloonRef.x, saloonRef.y, used, 3);
    if (etichettePos) {
      EXTRA.upsertEntity("vedelago", {
        id: "face_prop_etichette",
        type: "prop",
        x: etichettePos.x,
        y: etichettePos.y,
        hidden: (s) => !s.flags.face_quest_started || Boolean(s.flags.face_mat_etichette) || s.party.includes("face"),
        draw: drawMaterialProp("etichette"),
        interact: (game) => {
          game.setFlag("face_mat_etichette", true);
          game.giveItem("etichette_brand");
          const tot = countMaterials();
          if (tot >= 3) EXTRA.playSuccess();
          else EXTRA.playItem();
          game.say("CARTAMODELLO ED ETICHETTE", [
            "Hai recuperato il Cartamodello e il pacchetto di Etichette davanti al Saloon!",
            tot >= 3
              ? "Hai tutti e 3 i materiali! Torna subito da Face per completare la collezione!"
              : `Materiali raccolti: ${tot}/3. Restano: ${missingMaterialsText()}.`
          ]);
        }
      });
    }
  })();

  // Decorazioni extra dentro Casa di Face (se è un interno separato)
  if (faceMapId !== "vedelago" && MAPS[faceMapId]) {
    const indoorSpots = getOpenSpots(faceMapId, 4);
    const usedIn = [];
    const decos = [
      { kind: "mannequin", c1: "#f4a261", c2: "#264653", msg: "Il manichino principale dell'atelier di Face, pieno di spilli." },
      { kind: "pile", c1: "#e63946", c2: "#ffd166", msg: "Una pila gigantesca di tessuti pronti da tagliare e cucire!" }
    ];
    decos.forEach((d, i) => {
      const p = pickClosestSpot(indoorSpots, i === 0 ? 2 : 9, 4, usedIn, 2);
      if (!p) return;
      EXTRA.upsertEntity(faceMapId, {
        id: `face_atelier_deco_${i}`,
        type: "prop",
        x: p.x,
        y: p.y,
        draw: drawGarment(d.kind, d.c1, d.c2),
        interact: (game) => game.say("ATELIER DI FACE", [d.msg])
      });
    });
  }

  // ----------------------------------------
  // 6. INTERAZIONE CON FACE (INIZIO QUEST -> MATERIALI -> ATELIER 3 CAPI)
  // ----------------------------------------
  function promptAtelierMinigame(game) {
    const done = Number(game.getFlag("face_garments_done") || 0);
    const label = done === 0
      ? "Mettiamoci al tavolo da lavoro! (Capo 1/3)"
      : `Continuiamo i vestiti! (Capo ${done + 1}/3)`;

    game.ask("FACE", "Sei pronto a darmi una mano a finire questi ultimi capi?", [
      {
        text: label,
        action: () => startAtelierMinigame(game, done)
      },
      {
        text: "Un attimo, mi scaldo le mani",
        action: () => game.say("FACE", ["Ok ma fai in fretta, i clienti del deserto hanno il grilletto facile!"])
      }
    ]);
  }

  function interactFace(game) {
    game.setFlag("face_entered_vedelago", true);

    if (game.hasFriend("face")) {
      game.say("FACE", ["Collezione chiusa, ora si va a riprendere il resto della banda!"]);
      return;
    }

    if (!game.getFlag("face_quest_started")) {
      game.setFlag("face_quest_started", true);
      if (sheriffFound) {
        EXTRA.patchEntity(sheriffFound.mapId, sheriffFound.entity.id, { questMarker: "!" });
      }
      EXTRA.playJingle([440, 554, 659], 0.07, "triangle", 0.045);

      game.say("FACE", [
        "NICK!! Meno male che sei arrivato, sto impazzendo!!",
        "Quel lampo assurdo ha scatenato un vento pazzesco qui a Vedelago: mi ha sparso mezzo armadio per tutto il deserto e devo chiudere assolutamente gli ultimi 3 capi della collezione!",
        "Non posso muovermi da qui finché non li finisco! Mi aiuti a recuperare i 3 materiali volati via? Sono in giro per Vedelago, li dovresti riconoscere"
      ]);
      return;
    }

    const got = countMaterials();
    if (got < 3) {
      const filoHint = sheriffFound ? "dallo Sceriffo" : "a Sud-Ovest del deserto";
      game.say("FACE", [
        `Ti mancano ancora ${3 - got} materiali: ${missingMaterialsText()}.`,
        `Controlla bene vicino all'Oasi, davanti al Saloon e ${filoHint}!`
      ]);
      return;
    }

    const done = Number(game.getFlag("face_garments_done") || 0);
    if (done >= 3) {
      MATERIALS.forEach((m) => game.removeItem(m.itemId));
      game.recruitFriend("face");
      game.setFlag("quest_face", "done");
      EXTRA.playSuccess();
      game.say("FACE", [
        "Collezione già chiusa al 100%! Scusa il ritardo, mi unisco subito alla compagnia!"
      ], () => {
        game.say("SISTEMA", ["Face si è unito alla compagnia! (5/7)"]);
      });
      return;
    }
    if (done === 0) {
      game.say("FACE", [
        "MITICO!! Hai recuperato tutto: cotone, filo d'oro ed etichette!",
        "Adesso però mi serve una mano sul serio per chiudere i 3 capi finali, c'è molto lavoro da fare forza!"
      ], () => promptAtelierMinigame(game));
    } else {
      game.say("FACE", [
        `Siamo già a ${done} capi su 3 completati! Finiamo gli ultimi così posso finalmente chiudere baracca e venire con voi!`
      ], () => promptAtelierMinigame(game));
    }
  }

  // Aggancia (o crea se assente) face_npc rendendolo subito visibile a Vedelago
  if (faceFound) {
    EXTRA.patchEntity(faceFound.mapId, "face_npc", {
      questMarker: "!",
      hidden: (s) => !s.party.includes("albi") || s.party.includes("face"),
      interact: interactFace
    });
  } else {
    const fallbackSpots = getOpenSpots(faceMapId, 4);
    const fPos = fallbackSpots[0] || { x: 5, y: 4 };
    const fData = FRIENDS_DB.face || { shirtColor: "#f77f00", hairColor: "#2b2d42", hairStyle: "parted" };
    EXTRA.upsertEntity(faceMapId, {
      id: "face_npc",
      type: "npc",
      x: fPos.x,
      y: fPos.y,
      dir: "down",
      shirtColor: fData.shirtColor,
      hairColor: fData.hairColor,
      hairStyle: fData.hairStyle,
      questMarker: "!",
      hidden: (s) => !s.party.includes("albi") || s.party.includes("face"),
      interact: interactFace
    });
  }

  // ----------------------------------------
  // 7. MINIGIOCO ATELIER 3 CAPI (TUTTE E 3 LE OPZIONI!)
  // CAPO 1: Sartoria su Misura (Puzzle Abbinamento + Cucitura Lampo)
  // CAPO 2: Macchina da Cucire (Segui la Linea Sinuosa)
  // CAPO 3: Atelier Frenetico (Sequenza Taglio -> Martella Cuci -> Pressa Etichette)
  // ----------------------------------------
  function startAtelierMinigame(game, startDone = 0) {
    const overlay = EXTRA.createOverlay("faceAtelierMinigame", 25);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
    let shakeTimer = 0;
    let flashTimer = 0;
    let flashColor = "#ffffff";

    const justPressed = (k) => overlay.justPressed(k);

    let currentGarment = Math.min(3, Math.max(1, startDone + 1)); // 1, 2 o 3
    let mode = `g${currentGarment}_ready`;
    let modeTime = 0;

    function closeAtelier(completed) {
      if (closed) return;
      closed = true;
      overlay.close();

      if (completed) {
        game.setFlag("face_garments_done", 3);
        MATERIALS.forEach((m) => game.removeItem(m.itemId));
        game.recruitFriend("face");
        game.setFlag("quest_face", "done");
        EXTRA.playSuccess();
        game.say("FACE", [
          "SPETTACOLO PURO!! Tutti e 3 i capi sono venuti una bomba — collezione ufficialmente SOLD OUT!",
          "Grazie mille raga, da solo ci avrei messo tre giorni! Adesso mollo ago e filo e vengo con voi a recuperare chi manca!"
        ], () => {
          game.say("SISTEMA", [
            "Face si è unito alla compagnia! (5/7)"
          ]);
        });
      }
    }

    // ========================================
    // STATO CAPO 1: SARTORIA SU MISURA (OPZIONE 3)
    // ========================================
    const G1_ROWS = [
      {
        label: "TESSUTO",
        options: ["Lana pesante", "Cotone traspirante", "Pelliccia"],
        correct: 1,
        wrongHint: "Con 45°C nel deserto serve un tessuto leggero e traspirante!"
      },
      {
        label: "COLORE",
        options: ["Nero catrame", "Verde fluo", "Sabbia ocra"],
        correct: 2,
        wrongHint: "Il cliente vuole un colore che si mimetizzi con la sabbia!"
      },
      {
        label: "GRAFICA",
        options: ["Cactus & Sole", "Pinguini artici", "Fiocchi di neve"],
        correct: 0,
        wrongHint: "Ha chiesto una stampa grafica a tema Far West!"
      }
    ];

    const g1 = {
      row: 0, // 0..2 = scelte, 3 = bottone CREA CAPO
      sel: [0, 0, 1],
      feedback: "Usa ▲▼ per cambiare riga e ◀▶ per scegliere!",
      feedbackColor: "#90e0ef",
      stitchPhase: false,
      stitchProg: 0,
      stitchTick: 0
    };

    function initG1() {
      g1.row = 0;
      g1.sel = [0, 0, 1];
      g1.feedback = "Scegli i 3 dettagli giusti dall'ordine a sinistra!";
      g1.feedbackColor = "#90e0ef";
      g1.stitchPhase = false;
      g1.stitchProg = 0;
      g1.stitchTick = 0;
    }

    // ========================================
    // STATO CAPO 2: MACCHINA DA CUCIRE (OPZIONE 1)
    // ========================================
    const NEEDLE_X = 136;
    const SEW_TOTAL_DIST = 1620;
    const SEW_TOLERANCE = 22;

    const g2 = {
      scrollX: 0,
      needleY: 152,
      integrity: 100,
      onTrack: true,
      stitches: [], // { wx, y, ok }
      lastStitchWx: 0,
      soundTick: 0,
      warnTick: 0
    };

    function getSewTargetY(wx) {
      if (wx < 120) return 152;
      const t = wx - 120;
      const ramp = Math.min(1, t / 180);
      const wave =
        Math.sin(t * 0.0115) * 38 +
        Math.sin(t * 0.0255) * 18 +
        Math.cos(t * 0.0065) * 10;
      return 152 + wave * ramp;
    }

    function initG2() {
      g2.scrollX = 0;
      g2.needleY = 152;
      g2.integrity = 100;
      g2.onTrack = true;
      g2.stitches = [];
      g2.lastStitchWx = 0;
      g2.soundTick = 0;
      g2.warnTick = 0;
    }

    // ========================================
    // STATO CAPO 3: ATELIER FRENETICO (OPZIONE 2)
    // ========================================
    const ARROW_KEYS = ["up", "down", "left", "right"];
    const ARROW_SYM = { up: "▲", down: "▼", left: "◀", right: "▶" };

    function makeArrowSeq(len) {
      const seq = [];
      for (let i = 0; i < len; i++) {
        seq.push(ARROW_KEYS[Math.floor(Math.random() * 4)]);
      }
      return seq;
    }

    const g3 = {
      pressLock: 0,
      timeLeft: 35.0,
      step: 1, // 1 = Taglia (2 sequenze), 2 = Cuci (martella A), 3 = Pressa etichette (2 colpi)
      seqRound: 0,
      seq: [],
      seqIdx: 0,
      mashCount: 0,
      mashTarget: 18,
      pressHits: 0,
      pressTarget: 2,
      pressCursor: 0.1,
      pressDir: 1,
      pressSpeed: 1.35,
      pressZoneCenter: 0.5,
      pressZoneHalf: 0.13,
      msg: "FASE 1/3: TAGLIA LA STOFFA SEGUENDO LE FRECCE!",
      msgColor: "#ffd166"
    };

    function initG3() {
      g3.pressLock = 0;
      g3.timeLeft = 35.0;
      g3.step = 1;
      g3.seqRound = 0;
      g3.seq = makeArrowSeq(5);
      g3.seqIdx = 0;
      g3.mashCount = 0;
      g3.pressHits = 0;
      g3.pressCursor = 0.12;
      g3.pressDir = 1;
      g3.pressSpeed = 1.35;
      g3.pressZoneCenter = 0.5;
      g3.pressZoneHalf = 0.13;
      g3.msg = "FASE 1/3: TAGLIA LA STOFFA CON LE FRECCE!";
      g3.msgColor = "#ffd166";
    }

    // ========================================
    // HELPER GRAFICI COMUNI
    // ========================================
    function drawWorkshopBg(title, badge, accent) {
      // Tavolo da sarto in legno caldo + tappetino da taglio verde scuro
      oc.fillStyle = "#2b1d14";
      oc.fillRect(0, 0, W, H);
      oc.fillStyle = "#16262e";
      oc.fillRect(10, 34, W - 20, H - 44);
      oc.strokeStyle = accent;
      oc.lineWidth = 2;
      oc.strokeRect(10, 34, W - 20, H - 44);

      // Griglia da tappetino da taglio
      oc.strokeStyle = "rgba(144, 224, 239, 0.08)";
      oc.lineWidth = 1;
      for (let gx = 26; gx < W - 12; gx += 24) {
        oc.beginPath();
        oc.moveTo(gx, 36);
        oc.lineTo(gx, H - 12);
        oc.stroke();
      }
      for (let gy = 50; gy < H - 12; gy += 24) {
        oc.beginPath();
        oc.moveTo(12, gy);
        oc.lineTo(W - 12, gy);
        oc.stroke();
      }

      // Barra superiore
      oc.fillStyle = "#141422";
      oc.fillRect(0, 0, W, 30);
      oc.fillStyle = accent;
      oc.fillRect(0, 29, W, 2);
      oc.font = "bold 11px monospace";
      oc.textAlign = "left";
      oc.fillStyle = accent;
      oc.fillText(title, 12, 19);
      oc.textAlign = "right";
      oc.fillStyle = "#ffd166";
      oc.fillText(badge, W - 12, 19);
    }

    function drawModal(title, lines, footer, accent = "#ffd166") {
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

    // ========================================
    // RENDER CAPO 1: SARTORIA SU MISURA
    // ========================================
    function drawG1(now) {
      drawWorkshopBg("ATELIER DI FACE // T-SHIRT DESERT DROP", "CAPO 1/3", "#f4a261");

      // Scheda ordine a sinistra
      oc.fillStyle = "#fdf6e3";
      oc.fillRect(20, 44, 178, 178);
      oc.strokeStyle = "#bc6c25";
      oc.lineWidth = 2;
      oc.strokeRect(20, 44, 178, 178);

      // Puntina rossa in cima al foglio
      oc.fillStyle = "#e63946";
      oc.beginPath();
      oc.arc(109, 51, 4, 0, Math.PI * 2);
      oc.fill();

      oc.textAlign = "left";
      oc.fillStyle = "#7f4f24";
      oc.font = "bold 10px monospace";
      oc.fillText("ORDINE #01 - FAR WEST", 28, 68);
      oc.fillStyle = "#2b2d42";
      oc.font = "bold 9px monospace";
      const orderLines = [
        "Cliente: Cowboy locale",
        "",
        "REQUISITI DEL CAPO:",
        "• Leggera per 45°C",
        "  nel deserto",
        "• Tinta mimetica con",
        "  la sabbia",
        "• Stampa grafica a",
        "  tema Far West!"
      ];
      orderLines.forEach((ln, i) => {
        oc.fillText(ln, 28, 86 + i * 14);
      });

      // Pannello destro: selezione o cucitura lampo
      if (!g1.stitchPhase) {
        G1_ROWS.forEach((r, idx) => {
          const ry = 46 + idx * 44;
          const active = g1.row === idx;
          oc.fillStyle = active ? "#1f3a52" : "#121f2b";
          oc.fillRect(210, ry, 250, 38);
          oc.strokeStyle = active ? "#ffd166" : "#3d5a80";
          oc.lineWidth = active ? 2.5 : 1.5;
          oc.strokeRect(210, ry, 250, 38);

          oc.textAlign = "left";
          oc.fillStyle = "#ffd166";
          oc.font = "bold 9px monospace";
          oc.fillText(r.label, 218, ry + 13);

          oc.textAlign = "center";
          oc.fillStyle = active ? "#ffffff" : "#ced4da";
          oc.font = "bold 11px monospace";
          oc.fillText(`◀  ${r.options[g1.sel[idx]]}  ▶`, 335, ry + 29);
        });

        // Bottone CONFERMA
        const btnSel = g1.row === 3;
        oc.fillStyle = btnSel ? "#06d6a0" : "#1d3557";
        oc.fillRect(210, 182, 250, 36);
        oc.strokeStyle = btnSel ? "#ffffff" : "#4cc9f0";
        oc.lineWidth = btnSel ? 3 : 2;
        oc.strokeRect(210, 182, 250, 36);
        oc.fillStyle = btnSel ? "#111827" : "#e0fbfc";
        oc.font = "bold 12px monospace";
        oc.textAlign = "center";
        oc.fillText("CONFERMA E CUCI [A]", 335, 204);
      } else {
        // Mini-fase finale di cucitura della T-Shirt!
        oc.fillStyle = "#101c26";
        oc.fillRect(210, 44, 250, 178);
        oc.strokeStyle = "#06d6a0";
        oc.lineWidth = 2;
        oc.strokeRect(210, 44, 250, 178);

        // Anteprima T-Shirt sabbia ocra con cactus
        const tx = 290;
        const ty = 62;
        oc.fillStyle = "#e9c46a";
        oc.fillRect(tx - 16, ty + 6, 122, 28);
        oc.fillRect(tx + 8, ty + 6, 74, 82);
        oc.strokeStyle = "#1d1e2c";
        oc.lineWidth = 2;
        oc.strokeRect(tx + 8, ty + 6, 74, 82);

        // Disegno cactus verde sul petto
        oc.fillStyle = "#2a9d8f";
        oc.fillRect(tx + 41, ty + 28, 8, 28);
        oc.fillRect(tx + 33, ty + 36, 8, 5);
        oc.fillRect(tx + 33, ty + 30, 5, 10);
        oc.fillRect(tx + 49, ty + 40, 8, 5);
        oc.fillRect(tx + 52, ty + 32, 5, 12);

        // Linea di punti di cucitura che avanza in basso
        const stitchW = Math.round(70 * g1.stitchProg);
        oc.fillStyle = "#ffd166";
        for (let sx = 0; sx < stitchW; sx += 6) {
          oc.fillRect(tx + 10 + sx, ty + 82, 4, 2);
        }

        // Barra progresso
        oc.fillStyle = "#2b2d42";
        oc.fillRect(230, 170, 210, 16);
        oc.fillStyle = "#06d6a0";
        oc.fillRect(230, 170, Math.round(210 * g1.stitchProg), 16);
        oc.strokeStyle = "#ffffff";
        oc.lineWidth = 1.5;
        oc.strokeRect(230, 170, 210, 16);

        oc.fillStyle = "#ffffff";
        oc.font = "bold 10px monospace";
        oc.textAlign = "center";
        oc.fillText(
          `TIENI PREMUTO [A] PER CUCIRE: ${Math.round(g1.stitchProg * 100)}%`,
          335,
          206
        );
      }

      // Barra feedback in basso
      oc.fillStyle = "rgba(10, 12, 20, 0.88)";
      oc.fillRect(18, 232, W - 36, 36);
      oc.strokeStyle = g1.feedbackColor;
      oc.lineWidth = 1.5;
      oc.strokeRect(18, 232, W - 36, 36);
      oc.fillStyle = g1.feedbackColor;
      oc.font = "bold 10px monospace";
      oc.textAlign = "center";
      oc.fillText(g1.feedback, W / 2, 248);
      oc.fillStyle = "#8d99ae";
      oc.font = "bold 9px monospace";
      oc.fillText(
        g1.stitchPhase ? "TIENI [A] PER FINIRE LA CUCITURA  •  [B] ESCI" : "▲▼ RIGA  •  ◀▶ OPZIONE  •  [A] CONFERMA  •  [B] ESCI",
        W / 2,
        262
      );
    }

    // ========================================
    // RENDER CAPO 2: MACCHINA DA CUCIRE (SEGUI LA LINEA)
    // ========================================
    function drawG2(now) {
      drawWorkshopBg("MACCHINA DA CUCIRE // FELPA OVERSIZE", "CAPO 2/3", "#06d6a0");

      // Striscia di tessuto della felpa che scorre (da y=68 a y=236)
      oc.fillStyle = "#264653";
      oc.fillRect(14, 66, W - 28, 170);
      oc.strokeStyle = "#2a9d8f";
      oc.lineWidth = 2;
      oc.strokeRect(14, 66, W - 28, 170);

      // Texture trama tessuto scorrevole
      const weaveOff = g2.scrollX % 24;
      oc.fillStyle = "rgba(255, 255, 255, 0.04)";
      for (let gx = 14 - weaveOff; gx < W - 14; gx += 24) {
        oc.fillRect(gx, 68, 2, 166);
      }

      // Fascia di tolleranza + linea tratteggiata guida
      oc.save();
      oc.beginPath();
      oc.rect(16, 68, W - 32, 166);
      oc.clip();

      // Corridoio verde semitrasparente
      oc.strokeStyle = "rgba(6, 214, 160, 0.22)";
      oc.lineWidth = SEW_TOLERANCE * 2;
      oc.lineCap = "round";
      oc.beginPath();
      for (let sx = 16; sx <= W - 16; sx += 8) {
        const wx = g2.scrollX + (sx - NEEDLE_X);
        const ty = getSewTargetY(Math.max(0, wx));
        if (sx === 16) oc.moveTo(sx, ty);
        else oc.lineTo(sx, ty);
      }
      oc.stroke();

      // Linea tratteggiata bianca centrale
      oc.strokeStyle = "#fdfcf8";
      oc.lineWidth = 2.5;
      oc.setLineDash([8, 6]);
      oc.beginPath();
      for (let sx = 16; sx <= W - 16; sx += 8) {
        const wx = g2.scrollX + (sx - NEEDLE_X);
        const ty = getSewTargetY(Math.max(0, wx));
        if (sx === 16) oc.moveTo(sx, ty);
        else oc.lineTo(sx, ty);
      }
      oc.stroke();
      oc.setLineDash([]);

      // Linea traguardo fine cucitura
      const finishSx = NEEDLE_X + (SEW_TOTAL_DIST - g2.scrollX);
      if (finishSx < W - 12 && finishSx > 12) {
        oc.fillStyle = "#ffd166";
        oc.fillRect(finishSx - 2, 68, 4, 166);
      }

      // Punti di cucitura già tracciati dietro l'ago!
      for (let i = 1; i < g2.stitches.length; i++) {
        const p0 = g2.stitches[i - 1];
        const p1 = g2.stitches[i];
        const x0 = NEEDLE_X - (g2.scrollX - p0.wx);
        const x1 = NEEDLE_X - (g2.scrollX - p1.wx);
        if (x1 < 14) continue;
        oc.strokeStyle = p1.ok ? "#ffd166" : "#ef476f";
        oc.lineWidth = 3;
        oc.beginPath();
        oc.moveTo(x0, p0.y);
        oc.lineTo(x1, p1.y);
        oc.stroke();
      }

      // Piedino e ago della macchina da cucire
      const stitchBob = mode === "g2_play" ? Math.sin(now / 28) * 3 : 0;
      oc.fillStyle = "#adb5bd";
      oc.fillRect(NEEDLE_X - 5, 66, 10, g2.needleY - 66);
      oc.fillStyle = "#495057";
      oc.fillRect(NEEDLE_X - 11, g2.needleY - 12, 22, 12);
      // Punta ago brillante
      oc.fillStyle = g2.onTrack ? "#06d6a0" : "#ef476f";
      oc.beginPath();
      oc.arc(NEEDLE_X, g2.needleY + stitchBob, 6, 0, Math.PI * 2);
      oc.fill();
      oc.strokeStyle = "#ffffff";
      oc.lineWidth = 2;
      oc.stroke();

      oc.restore();

      // HUD in alto dentro l'area
      const prog = Math.min(1, g2.scrollX / SEW_TOTAL_DIST);
      // Barra Filo/Qualità a sinistra
      oc.fillStyle = "rgba(10, 12, 20, 0.86)";
      oc.fillRect(18, 38, 185, 22);
      oc.fillStyle = "#2b2d42";
      oc.fillRect(82, 43, 114, 12);
      oc.fillStyle = g2.integrity > 45 ? "#06d6a0" : g2.integrity > 22 ? "#ffd166" : "#ef476f";
      oc.fillRect(82, 43, Math.round(114 * (g2.integrity / 100)), 12);
      oc.fillStyle = "#ffffff";
      oc.font = "bold 9px monospace";
      oc.textAlign = "left";
      oc.fillText("FILO:", 26, 52);
      oc.textAlign = "right";
      oc.fillText(`${Math.round(g2.integrity)}%`, 76, 52);

      // Barra Progresso Cucitura a destra
      oc.fillStyle = "rgba(10, 12, 20, 0.86)";
      oc.fillRect(222, 38, 240, 22);
      oc.fillStyle = "#2b2d42";
      oc.fillRect(302, 43, 152, 12);
      oc.fillStyle = "#ffd166";
      oc.fillRect(302, 43, Math.round(152 * prog), 12);
      oc.fillStyle = "#ffffff";
      oc.textAlign = "left";
      oc.fillText(`FELPA: ${Math.round(prog * 100)}%`, 230, 52);

      // Stato in basso
      oc.fillStyle = "rgba(10, 12, 20, 0.85)";
      oc.fillRect(18, 244, W - 36, 26);
      oc.textAlign = "center";
      oc.font = "bold 10px monospace";
      oc.fillStyle = g2.onTrack ? "#06d6a0" : "#ef476f";
      oc.fillText(
        g2.onTrack
          ? "OTTIMO! SEGUE LA LINEA — USA ▲ / ▼ PER RESTARE SUL TRATTEGGIO"
          : "FUORI LINEA!! TORNA SUBITO SUL TRATTEGGIO CON ▲ / ▼!",
        W / 2,
        261
      );
    }

    // ========================================
    // RENDER CAPO 3: ATELIER FRENETICO (3 STEP A TEMPO)
    // ========================================
    function drawG3(now) {
      drawWorkshopBg("ATELIER FRENETICO // GIACCA LIMITED EDITION", "CAPO 3/3", "#ff006e");

      // Timer + indicatore 3 fasi in alto
      oc.fillStyle = "rgba(12, 14, 24, 0.9)";
      oc.fillRect(18, 40, 126, 28);
      oc.strokeStyle = g3.timeLeft < 9 ? "#ef476f" : "#ffd166";
      oc.lineWidth = 2;
      oc.strokeRect(18, 40, 126, 28);
      oc.textAlign = "center";
      oc.fillStyle = g3.timeLeft < 9 ? "#ef476f" : "#ffffff";
      oc.font = "bold 14px monospace";
      oc.fillText(`⏱ ${g3.timeLeft.toFixed(1)}s`, 81, 59);

      const stepNames = ["1. TAGLIA", "2. CUCI", "3. STIRA"];
      stepNames.forEach((lbl, idx) => {
        const sNum = idx + 1;
        const bx = 158 + idx * 102;
        const done = g3.step > sNum;
        const curr = g3.step === sNum;
        oc.fillStyle = done ? "#06d6a0" : curr ? "#ff006e" : "#1b263b";
        oc.fillRect(bx, 42, 94, 24);
        oc.strokeStyle = curr ? "#ffffff" : "#415a77";
        oc.lineWidth = curr ? 2 : 1;
        oc.strokeRect(bx, 42, 94, 24);
        oc.fillStyle = done ? "#111827" : "#ffffff";
        oc.font = "bold 10px monospace";
        oc.textAlign = "center";
        oc.fillText(done ? `✓ ${lbl}` : lbl, bx + 47, 58);
      });

      // Area centrale specifica per fase
      oc.fillStyle = "rgba(10, 14, 24, 0.85)";
      oc.fillRect(22, 80, W - 44, 152);
      oc.strokeStyle = "#415a77";
      oc.lineWidth = 2;
      oc.strokeRect(22, 80, W - 44, 152);

      if (g3.step === 1) {
        // STEP 1: TAGLIA LA STOFFA (SEQUENZE FRECCE)
        oc.textAlign = "center";
        oc.fillStyle = "#ffd166";
        oc.font = "bold 13px monospace";
        oc.fillText(`TAGLIO STOFFA — SEQUENZA ${g3.seqRound + 1}/2`, W / 2, 106);

        // Disegna le 5 caselle freccia
        const startX = W / 2 - (g3.seq.length * 56 - 10) / 2;
        g3.seq.forEach((dir, idx) => {
          const ax = startX + idx * 56;
          const ay = 128;
          const passed = idx < g3.seqIdx;
          const curr = idx === g3.seqIdx;

          oc.fillStyle = passed ? "#06d6a0" : curr ? "#ffd166" : "#1b263b";
          oc.fillRect(ax, ay, 46, 46);
          oc.strokeStyle = curr ? "#ffffff" : "#415a77";
          oc.lineWidth = curr ? 3 : 2;
          oc.strokeRect(ax, ay, 46, 46);

          oc.fillStyle = passed || curr ? "#111827" : "#e0e1dd";
          oc.font = "bold 24px monospace";
          oc.fillText(ARROW_SYM[dir], ax + 23, ay + 32);
        });

        oc.fillStyle = "#90e0ef";
        oc.font = "bold 10px monospace";
        oc.fillText("PREMI LE FRECCE NELL'ORDINE ESATTO CON IL D-PAD / TASTIERA!", W / 2, 206);
      } else if (g3.step === 2) {
        // STEP 2: CUCI LE MANICHE (MARTELLA A)
        const pct = Math.min(1, g3.mashCount / g3.mashTarget);
        oc.textAlign = "center";
        oc.fillStyle = "#ffd166";
        oc.font = "bold 13px monospace";
        oc.fillText("CUCI LE MANICHE DELLA GIACCA!", W / 2, 106);

        // Sagoma giacca che si illumina di cuciture dorate
        const jx = W / 2 - 42;
        const jy = 116;
        oc.fillStyle = "#3a0ca3";
        oc.fillRect(jx - 18, jy + 8, 120, 26);
        oc.fillRect(jx + 8, jy + 6, 68, 56);
        oc.strokeStyle = "#f72585";
        oc.lineWidth = 2;
        oc.strokeRect(jx + 8, jy + 6, 68, 56);

        // Zip centrale che sale con la pressione
        const zipH = Math.round(52 * pct);
        oc.fillStyle = "#ffd166";
        oc.fillRect(W / 2 - 2, jy + 60 - zipH, 4, zipH);

        // Barra progresso
        oc.fillStyle = "#2b2d42";
        oc.fillRect(70, 188, 340, 18);
        oc.fillStyle = "#06d6a0";
        oc.fillRect(70, 188, Math.round(340 * pct), 18);
        oc.strokeStyle = "#ffffff";
        oc.lineWidth = 1.5;
        oc.strokeRect(70, 188, 340, 18);

        const blink = Math.floor(now / 140) % 2 === 0;
        oc.fillStyle = blink ? "#ffd166" : "#ffffff";
        oc.font = "bold 11px monospace";
        oc.fillText(`MARTELLA [A] VELOCISSIMO!! (${g3.mashCount}/${g3.mashTarget})`, W / 2, 224);
      } else {
        // STEP 3: STIRA & STAMPA ETICHETTA (2 COLPI DI PRECISIONE)
        oc.textAlign = "center";
        oc.fillStyle = "#ffd166";
        oc.font = "bold 13px monospace";
        oc.fillText(
          g3.pressHits === 0 ? "PRESSA TERMICA — 1/2 ETICHETTA COLLO" : "PRESSA TERMICA — 2/2 STAMPA SCHIENA",
          W / 2,
          110
        );

        const bW = 340;
        const bH = 30;
        const bX = (W - bW) / 2;
        const bY = 142;

        oc.fillStyle = "#2b2d42";
        oc.fillRect(bX, bY, bW, bH);
        const zX = bX + (g3.pressZoneCenter - g3.pressZoneHalf) * bW;
        const zW = g3.pressZoneHalf * 2 * bW;
        oc.fillStyle = "#06d6a0";
        oc.fillRect(zX, bY, zW, bH);
        oc.fillStyle = "#ffd166";
        oc.fillRect(bX + g3.pressZoneCenter * bW - 3, bY, 6, bH);

        oc.strokeStyle = "#ffffff";
        oc.lineWidth = 2;
        oc.strokeRect(bX, bY, bW, bH);

        // Cursore pressa
        const curX = bX + g3.pressCursor * bW;
        oc.fillStyle = "#ffffff";
        oc.fillRect(curX - 4, bY - 6, 8, bH + 12);
        oc.strokeStyle = "#1d1e2c";
        oc.lineWidth = 2;
        oc.strokeRect(curX - 4, bY - 6, 8, bH + 12);

        oc.fillStyle = "#90e0ef";
        oc.font = "bold 11px monospace";
        oc.fillText("PREMI [A] NELLA ZONA VERDE PER STAMPARE!", W / 2, 206);
      }

      // Messaggio in basso
      oc.fillStyle = "rgba(10, 12, 20, 0.88)";
      oc.fillRect(22, 242, W - 44, 28);
      oc.fillStyle = g3.msgColor;
      oc.font = "bold 10px monospace";
      oc.textAlign = "center";
      oc.fillText(g3.msg, W / 2, 260);
    }

    // ========================================
    // LOOP PRINCIPALE DEL MINIGIOCO ATELIER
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

      // ========== CAPO 1 ==========
      if (mode === "g1_ready") {
        if (justPressed("a")) {
          initG1();
          mode = "g1_play";
          modeTime = 0;
          EXTRA.playJingle([440, 554], 0.06, "triangle", 0.045);
        } else if (justPressed("b")) {
          closeAtelier(false);
          return;
        }
      } else if (mode === "g1_play") {
        if (justPressed("b") && overlay.tryExit()) {
          closeAtelier(false);
          return;
        }

        if (!g1.stitchPhase) {
          if (justPressed("up")) {
            g1.row = (g1.row + 3) % 4;
            playBeep(520, 0.03, "square", 0.035);
          } else if (justPressed("down")) {
            g1.row = (g1.row + 1) % 4;
            playBeep(440, 0.03, "square", 0.035);
          } else if (g1.row < 3 && justPressed("left")) {
            const len = G1_ROWS[g1.row].options.length;
            g1.sel[g1.row] = (g1.sel[g1.row] + len - 1) % len;
            playBeep(600, 0.03, "triangle", 0.035);
          } else if (g1.row < 3 && justPressed("right")) {
            const len = G1_ROWS[g1.row].options.length;
            g1.sel[g1.row] = (g1.sel[g1.row] + 1) % len;
            playBeep(660, 0.03, "triangle", 0.035);
          } else if (justPressed("a")) {
            if (g1.row < 3) {
              g1.row = (g1.row + 1) % 4;
              playBeep(540, 0.03, "square", 0.035);
            } else {
              // Verifica abbinamento
              const wrongRow = G1_ROWS.findIndex((r, i) => g1.sel[i] !== r.correct);
              if (wrongRow >= 0) {
                shakeTimer = 0.25;
                EXTRA.playError();
                g1.feedback = `FACE: «${G1_ROWS[wrongRow].wrongHint}»`;
                g1.feedbackColor = "#ef476f";
              } else {
                g1.stitchPhase = true;
                g1.stitchProg = 0;
                EXTRA.playJingle([523, 659, 784], 0.06, "triangle", 0.045);
                g1.feedback = "ABBINAMENTO PERFETTO! ORA TIENI PREMUTO [A] PER CUCIRE L'ORLO!";
                g1.feedbackColor = "#06d6a0";
              }
            }
          }
        } else {
          if (inputDown.a) {
            g1.stitchProg = Math.min(1, g1.stitchProg + dt * 0.42);
            g1.stitchTick += dt;
            if (g1.stitchTick >= 0.11) {
              g1.stitchTick = 0;
              playBeep(380 + Math.round(g1.stitchProg * 280), 0.025, "square", 0.025);
            }
            if (g1.stitchProg >= 1) {
              game.setFlag("face_garments_done", Math.max(1, Number(game.getFlag("face_garments_done") || 0)));
              mode = "g1_win";
              modeTime = 0;
              EXTRA.playSuccess();
            }
          }
        }
      } else if (mode === "g1_win") {
        if (modeTime > 0.4 && justPressed("a")) {
          currentGarment = 2;
          mode = "g2_ready";
          modeTime = 0;
        }
      }
      // ========== CAPO 2 ==========
      else if (mode === "g2_ready") {
        if (justPressed("a")) {
          initG2();
          mode = "g2_play";
          modeTime = 0;
          EXTRA.playJingle([440, 587], 0.06, "triangle", 0.045);
        } else if (justPressed("b")) {
          closeAtelier(false);
          return;
        }
      } else if (mode === "g2_play") {
        if (justPressed("b") && overlay.tryExit()) {
          closeAtelier(false);
          return;
        }

        // Controllo verticale dell'ago
        const moveSpd = 152;
        if (inputDown.up) g2.needleY -= moveSpd * dt;
        if (inputDown.down) g2.needleY += moveSpd * dt;
        g2.needleY = Math.max(76, Math.min(226, g2.needleY));

        // Avanzamento tessuto (accelera leggermente nella seconda metà)
        const prog = g2.scrollX / SEW_TOTAL_DIST;
        const scrollSpd = 104 + prog * 34;
        g2.scrollX += scrollSpd * dt;

        const targetY = getSewTargetY(g2.scrollX);
        const err = Math.abs(g2.needleY - targetY);
        g2.onTrack = err <= SEW_TOLERANCE;

        if (g2.onTrack) {
          if (err < SEW_TOLERANCE * 0.5) {
            g2.integrity = Math.min(100, g2.integrity + dt * 3.5);
          }
          g2.soundTick += dt;
          if (g2.soundTick >= 0.11) {
            g2.soundTick = 0;
            playBeep(520, 0.02, "square", 0.022);
          }
        } else {
          g2.integrity = Math.max(0, g2.integrity - dt * 28);
          g2.warnTick += dt;
          if (g2.warnTick >= 0.2) {
            g2.warnTick = 0;
            playBeep(175, 0.045, "sawtooth", 0.035);
          }
        }

        // Registra il punto cucito sulla stoffa
        if (g2.scrollX - g2.lastStitchWx >= 6) {
          g2.lastStitchWx = g2.scrollX;
          g2.stitches.push({ wx: g2.scrollX, y: g2.needleY, ok: g2.onTrack });
          if (g2.stitches.length > 90) g2.stitches.shift();
        }

        if (g2.integrity <= 0) {
          shakeTimer = 0.3;
          mode = "g2_fail";
          modeTime = 0;
          EXTRA.playError();
        } else if (g2.scrollX >= SEW_TOTAL_DIST) {
          game.setFlag("face_garments_done", Math.max(2, Number(game.getFlag("face_garments_done") || 0)));
          mode = "g2_win";
          modeTime = 0;
          EXTRA.playSuccess();
        }
      } else if (mode === "g2_fail") {
        if (modeTime > 0.35 && justPressed("a")) {
          initG2();
          mode = "g2_play";
          modeTime = 0;
        } else if (modeTime > 0.35 && justPressed("b")) {
          closeAtelier(false);
          return;
        }
      } else if (mode === "g2_win") {
        if (modeTime > 0.4 && justPressed("a")) {
          currentGarment = 3;
          mode = "g3_ready";
          modeTime = 0;
        }
      }
      // ========== CAPO 3 ==========
      else if (mode === "g3_ready") {
        if (justPressed("a")) {
          initG3();
          mode = "g3_play";
          modeTime = 0;
          EXTRA.playJingle([440, 587, 740], 0.06, "triangle", 0.045);
        } else if (justPressed("b")) {
          closeAtelier(false);
          return;
        }
      } else if (mode === "g3_play") {
        if (justPressed("b") && overlay.tryExit()) {
          closeAtelier(false);
          return;
        }

        if (g3.step !== 3 || g3.pressLock <= 0) {
          g3.timeLeft = Math.max(0, g3.timeLeft - dt);
        }

        if (g3.step === 1) {
          // Controlla pressione di una delle 4 frecce
          const pressedDir = ARROW_KEYS.find((k) => justPressed(k));
          if (pressedDir) {
            if (pressedDir === g3.seq[g3.seqIdx]) {
              g3.seqIdx++;
              playBeep(520 + g3.seqIdx * 75, 0.04, "square", 0.04);
              if (g3.seqIdx >= g3.seq.length) {
                g3.seqRound++;
                if (g3.seqRound >= 2) {
                  g3.step = 2;
                  g3.msg = "TAGLIO PERFETTO! FASE 2/3: MARTELLA [A] PER CUCIRE!";
                  g3.msgColor = "#06d6a0";
                  EXTRA.playJingle([523, 659, 784], 0.05, "square", 0.045);
                } else {
                  g3.seq = makeArrowSeq(5);
                  g3.seqIdx = 0;
                  g3.msg = "OTTIMO! SECONDA SEQUENZA DI TAGLIO!";
                  g3.msgColor = "#06d6a0";
                }
              }
            } else {
              // Errore nella sequenza -> ripeti sequenza attuale
              g3.seqIdx = 0;
              shakeTimer = 0.22;
              EXTRA.playError();
              g3.msg = "TAGLIO STORTO! RIPETI LA SEQUENZA DA CAPO!";
              g3.msgColor = "#ef476f";
            }
          }
        } else if (g3.step === 2) {
          if (justPressed("a")) {
            g3.mashCount++;
            playBeep(360 + g3.mashCount * 22, 0.03, "square", 0.035);
            if (g3.mashCount >= g3.mashTarget) {
              g3.step = 3;
              g3.pressLock = 0.45;
              g3.pressHits = 0;
              g3.pressCursor = 0.1;
              g3.pressDir = 1;
              g3.pressSpeed = 1.32;
              g3.pressZoneCenter = 0.5;
              g3.pressZoneHalf = 0.13;
              g3.msg = "CUCITA! FASE 3/3: STAMPA 2 ETICHETTE CON [A] SUL VERDE!";
              g3.msgColor = "#06d6a0";
              EXTRA.playJingle([523, 659, 784], 0.05, "square", 0.045);
            }
          }
        } else if (g3.step === 3) {
          if (g3.pressLock > 0) {
            g3.pressLock = Math.max(0, g3.pressLock - dt);
          } else {
            g3.pressCursor += g3.pressDir * g3.pressSpeed * dt;
            if (g3.pressCursor >= 1) { g3.pressCursor = 1; g3.pressDir = -1; }
            if (g3.pressCursor <= 0) { g3.pressCursor = 0; g3.pressDir = 1; }

            if (justPressed("a")) {
              const dist = Math.abs(g3.pressCursor - g3.pressZoneCenter);
              if (dist <= g3.pressZoneHalf) {
                g3.pressHits++;
                flashColor = "#06d6a0";
                flashTimer = 0.15;
                EXTRA.playJingle([660, 880], 0.045, "square", 0.045);

                if (g3.pressHits >= g3.pressTarget) {
                  mode = "g3_win";
                  modeTime = 0;
                  EXTRA.playSuccess();
                } else {
                  g3.pressSpeed = 1.62;
                  g3.pressZoneHalf = 0.105;
                  g3.pressZoneCenter = 0.35 + Math.random() * 0.3;
                  g3.msg = "ETICHETTA COLLO OK! ORA STAMPA SULLA SCHIENA!";
                  g3.msgColor = "#06d6a0";
                }
              } else {
                g3.timeLeft = Math.max(0, g3.timeLeft - 2.5);
                shakeTimer = 0.25;
                flashColor = "#ef476f";
                flashTimer = 0.16;
                EXTRA.playError();
                g3.msg = "STAMPA STORTA! (-2.5s) RIPROVA SULLA ZONA VERDE!";
                g3.msgColor = "#ef476f";
              }
            }
          }
        }

        if (g3.timeLeft <= 0 && mode === "g3_play") {
          mode = "g3_fail";
          modeTime = 0;
          EXTRA.playError();
        }
      } else if (mode === "g3_fail") {
        if (modeTime > 0.35 && justPressed("a")) {
          initG3();
          mode = "g3_play";
          modeTime = 0;
        } else if (modeTime > 0.35 && justPressed("b")) {
          closeAtelier(false);
          return;
        }
      } else if (mode === "g3_win") {
        if (modeTime > 0.45 && justPressed("a")) {
          closeAtelier(true);
          return;
        }
      }

      overlay.endFrame();

      // --- RENDER ---
      oc.save();
      if (shakeTimer > 0) {
        oc.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4);
      }

      if (mode.startsWith("g1_")) drawG1(ts);
      else if (mode.startsWith("g2_")) drawG2(ts);
      else if (mode.startsWith("g3_")) drawG3(ts);

      if (flashTimer > 0) {
        oc.fillStyle = flashColor;
        oc.globalAlpha = Math.min(0.55, flashTimer * 3);
        oc.fillRect(0, 0, W, H);
        oc.globalAlpha = 1;
      }

      // Modali di istruzioni / risultato
      if (mode === "g1_ready") {
        drawModal(
          "CAPO 1/3 — SARTORIA SU MISURA",
          [
            "Prima di cucire la T-Shirt «Desert Drop»",
            "leggi l'ordine del cliente a sinistra e",
            "scegli tessuto, colore e grafica giusti!"
          ],
          "[A] INIZIA   •   [B] ESCI",
          "#f4a261"
        );
      } else if (mode === "g1_win") {
        drawModal(
          "CAPO 1/3 COMPLETATO!",
          [
            "T-Shirt «Desert Drop» cucita alla perfezione!",
            "Ora passiamo alla macchina da cucire per",
            "la Felpa Oversize! (Checkpoint salvato)"
          ],
          "PREMI [A] PER IL CAPO 2/3",
          "#06d6a0"
        );
      } else if (mode === "g2_ready") {
        drawModal(
          "CAPO 2/3 — MACCHINA DA CUCIRE",
          [
            "Il tessuto della Felpa scorre sotto l'ago!",
            "Usa ▲ e ▼ per seguire la linea tratteggiata",
            "bianca senza far spezzare il filo!"
          ],
          "[A] INIZIA   •   [B] ESCI",
          "#06d6a0"
        );
      } else if (mode === "g2_fail") {
        drawModal(
          "FILO SPEZZATO!",
          [
            "Sei uscito troppo spesso dalla cucitura",
            "e la felpa si è tutta arricciata!",
            "Riprova seguendo con calma il tratteggio."
          ],
          "[A] RIPROVA CAPO 2/3   •   [B] ESCI",
          "#ef476f"
        );
      } else if (mode === "g2_win") {
        drawModal(
          "CAPO 2/3 COMPLETATO!",
          [
            "Cucitura da alta sartoria sulla Felpa!",
            "Manca solo l'ultimo pezzo: la Giacca",
            "Limited Edition! (Checkpoint salvato)"
          ],
          "PREMI [A] PER IL CAPO 3/3",
          "#06d6a0"
        );
      } else if (mode === "g3_ready") {
        drawModal(
          "CAPO 3/3 — ATELIER FRENETICO",
          [
            "Hai 35 secondi per finire la Giacca!",
            "1) Taglia (frecce)  2) Cuci (martella [A])",
            "3) Stampa 2 etichette nella zona verde!"
          ],
          "[A] INIZIA   •   [B] ESCI",
          "#ff006e"
        );
      } else if (mode === "g3_fail") {
        drawModal(
          "TEMPO SCADUTO!",
          [
            "Non sei riuscito a chiudere la Giacca",
            "prima della scadenza della consegna!",
            "Riprova: ormai hai già capito tutti e 3 i passi."
          ],
          "[A] RIPROVA CAPO 3/3   •   [B] ESCI",
          "#ef476f"
        );
      } else if (mode === "g3_win") {
        drawModal(
          "COLLEZIONE COMPLETA! (3/3)",
          [
            "T-Shirt, Felpa e Giacca Limited Edition",
            "tutte pronte per il drop di Vedelago!",
            "Face è finalmente libero di unirsi a voi!"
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