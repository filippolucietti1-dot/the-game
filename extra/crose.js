// ==========================================
// EXTRA/CROSE.JS - Quest di Crose (4 Indizi PIN, Terminale PC, Tetto, Scala & Minigioco)
// ==========================================
(function () {
  if (!window.EXTRA) return;

  // ----------------------------------------
  // 1. CONFIGURAZIONE PIN LOGICO A 4 CIFRE (SOLUZIONE UNICA: 6-8-4-3)
  // ----------------------------------------
  const SECRET_PIN = [6, 8, 4, 3];

  const CLUES = [
    {
      id: "foglietto_crose_1",
      flag: "crose_clue_1",
      mapId: "casa_crose",
      x: 3,
      y: 3,
      place: "Taverna di Crose",
      short: "1) 4 cifre TUTTE DIVERSE. La 1ª è il doppio della 4ª.",
      dialog: [
        "Hai trovato il FOGLIETTO #1 di Crose vicino al tavolone della Taverna!",
        "«INDIZIO 1/4: Il PIN ha 4 cifre TUTTE DIVERSE tra loro. La 1ª cifra è esattamente il doppio della 4ª.»"
      ]
    },
    {
      id: "foglietto_crose_2",
      flag: "crose_clue_2",
      mapId: "bar_valla",
      x: 10,
      y: 5,
      place: "Bar Diego",
      short: "2) La somma tra la 1ª e la 4ª cifra fa 9.",
      dialog: [
        "Hai trovato il FOGLIETTO #2 di Crose incastrato vicino a un tavolino del Bar Diego!",
        "«INDIZIO 2/4: Se sommi la 1ª cifra e la 4ª cifra del PIN ottieni esattamente 9.»"
      ]
    },
    {
      id: "foglietto_crose_3",
      flag: "crose_clue_3",
      mapId: "valla",
      x: 26,
      y: 26,
      place: "Campetto «Noi»",
      short: "3) Somma totale = 21. Tra 2ª e 3ª una è il doppio dell'altra.",
      dialog: [
        "Hai trovato il FOGLIETTO #3 di Crose a bordo del campetto da basket «Noi»!",
        "«INDIZIO 3/4: La somma di TUTTE e 4 le cifre del PIN è 21. Inoltre, tra la 2ª e la 3ª cifra, una è il doppio dell'altra.»"
      ]
    },
    {
      id: "foglietto_crose_4",
      flag: "crose_clue_4",
      mapId: "chiesa_valla",
      x: 3,
      y: 5,
      place: "Chiesa di Vallà",
      short: "4) La 2ª cifra è più grande della 3ª.",
      dialog: [
        "Hai trovato il FOGLIETTO #4 di Crose infilato tra le panche della Chiesa!",
        "«INDIZIO 4/4: Le due cifre centrali scendono: la 2ª cifra è più grande della 3ª.»"
      ]
    }
  ];

  function countClues() {
    return CLUES.reduce((acc, c) => acc + (g.getFlag(c.flag) ? 1 : 0), 0);
  }

  function missingPlacesText() {
    return CLUES.filter((c) => !g.getFlag(c.flag))
      .map((c) => c.place)
      .join(", ");
  }

  function syncCluesItem() {
    const n = countClues();
    EXTRA.addItem(
      "appunti_pin_crose",
      `Indizi PIN Crose (${n}/4)`,
      n >= 4
        ? "Hai tutti e 4 gli indizi! Torna al PC in Taverna per ricavare il PIN a 4 cifre."
        : `Trovati ${n}/4 foglietti. Mancano ancora: ${missingPlacesText()}.`
    );
  }

  syncCluesItem();

  EXTRA.addItem(
    "scala_lunga",
    "Scala a pioli",
    "Una scala di legno bella lunga trovata allo spiazzo del Campo Sportivo. Perfetta per far scendere qualcuno da un tetto!"
  );

  // ----------------------------------------
  // 2. REGISTRAZIONE QUEST NEL RIQUADRO HUD & MENU
  // ----------------------------------------
  EXTRA.registerQuest("crose", (game) => {
    if (!game.hasFriend("pippo")) return null;

    if (game.hasFriend("crose")) {
      return {
        title: "Ritrova Crose",
        short: "Crose è nella compagnia!",
        details: "Crose è sceso sano e salvo dal tetto e si è unito al gruppo.",
        done: true,
        priority: 90
      };
    }

    if (!game.getFlag("crose_pc_seen")) {
      return {
        title: "Ritrova Crose",
        short: "Controlla il PC in Taverna di Crose",
        details: "Pippo ricorda che Crose tiene la sua posizione GPS sul PC. Vai nella Taverna di Crose (a Nord-Est, lungo la stradina sterrata) e controlla il computer.",
        done: false,
        priority: 90
      };
    }

    if (!game.getFlag("crose_pc_unlocked")) {
      const n = countClues();
      if (n < 4) {
        return {
          title: "Sblocca il PC di Crose",
          short: `Trova gli indizi del PIN (${n}/4)`,
          details: `Il PC chiede un PIN a 4 cifre! Cerca i foglietti mancanti in: ${missingPlacesText()}.`,
          done: false,
          priority: 90
        };
      }
      return {
        title: "Sblocca il PC di Crose",
        short: "Inserisci il PIN sul PC in Taverna",
        details: "Hai tutti e 4 gli indizi logici! Torna al PC nella Taverna di Crose, ricava il PIN a 4 cifre e sblocca il GPS.",
        done: false,
        priority: 90
      };
    }

    if (!game.getFlag("crose_spotted_roof")) {
      return {
        title: "Ritrova Crose",
        short: "Cerca Crose fuori da casa sua!",
        details: "Il GPS segna Crose proprio a casa sua... ma a 5 metri di altezza! Esci dalla Taverna e guarda verso il tetto.",
        done: false,
        priority: 90
      };
    }

    if (!game.hasItem("scala_lunga")) {
      return {
        title: "Ritrova Crose",
        short: "Trova una scala a Vallà",
        details: "Crose è bloccato sul tetto di casa sua! Cerca una scala lunga allo spiazzo di cemento del Campo Sportivo (a Sud di Vallà).",
        done: false,
        priority: 90
      };
    }

    return {
      title: "Ritrova Crose",
      short: "Porta la scala sotto casa di Crose",
      details: "Hai la scala a pioli! Torna davanti al muro di Casa di Crose e tienila in equilibrio mentre scende dal tetto.",
      done: false,
      priority: 90
    };
  });

  // ----------------------------------------
  // 3. PIAZZAMENTO DEI 4 FOGLIETTI INDIZIO
  // ----------------------------------------
  function drawPaperNote(c, sx, sy, now) {
    const bob = Math.sin(now / 320 + sx) * 1.4;
    // Ombra
    c.fillStyle = "rgba(0,0,0,0.25)";
    c.beginPath();
    c.ellipse(sx + 16, sy + 24, 7, 3, 0, 0, Math.PI * 2);
    c.fill();
    // Alone leggero per renderlo ben visibile
    c.fillStyle = "rgba(255, 243, 176, 0.25)";
    c.beginPath();
    c.arc(sx + 16, sy + 16 + bob, 11, 0, Math.PI * 2);
    c.fill();
    // Foglietto piegato
    c.fillStyle = "#1d1e2c";
    c.fillRect(sx + 8, sy + 7 + bob, 16, 18);
    c.fillStyle = "#fefae0";
    c.fillRect(sx + 9, sy + 8 + bob, 14, 16);
    // Righe di testo scritte a penna
    c.fillStyle = "#3a86ff";
    c.fillRect(sx + 11, sy + 11 + bob, 10, 2);
    c.fillRect(sx + 11, sy + 15 + bob, 8, 2);
    c.fillRect(sx + 11, sy + 19 + bob, 10, 2);
    // Scintillio periodico
    if (Math.floor(now / 280 + sx) % 4 === 0) {
      c.fillStyle = "#ffd166";
      c.fillRect(sx + 22, sy + 6 + bob, 2, 6);
      c.fillRect(sx + 20, sy + 8 + bob, 6, 2);
    }
  }

  CLUES.forEach((clue) => {
    EXTRA.upsertEntity(clue.mapId, {
      id: clue.id,
      type: "prop",
      x: clue.x,
      y: clue.y,
      hidden: (s) =>
        !s.flags.crose_pc_seen ||
        Boolean(s.flags[clue.flag]) ||
        Boolean(s.flags.crose_pc_unlocked) ||
        s.party.includes("crose"),
      draw: drawPaperNote,
      interact: (game) => {
        game.setFlag(clue.flag, true);
        syncCluesItem();
        if (!game.hasItem("appunti_pin_crose")) {
          game.giveItem("appunti_pin_crose");
        } else {
          EXTRA.playItem();
        }

        const total = countClues();
        const lines = [...clue.dialog];
        if (total >= 4) {
          EXTRA.playSuccess();
          lines.push("Tutti e 4 gli indizi trovati! Torna al PC in Taverna: rileggendoli insieme puoi ricavare il PIN esatto!");
        } else {
          lines.push(`Indizi raccolti: ${total}/4. Restano da cercare: ${missingPlacesText()}.`);
        }
        game.say("FOGLIETTO DI CROSE", lines);
      }
    });
  });

  // ----------------------------------------
  // 4. PC DI CROSE IN TAVERNA + TERMINALE PIN INTERATTIVO
  // ----------------------------------------
  EXTRA.setInteract("casa_crose", "pc_taverna", (game) => {
    if (!game.hasFriend("pippo")) {
      game.say("COMPUTER DI CROSE", [
        "Il PC nell'angolo a destra della Taverna. Lo schermo è bloccato da un PIN a 4 cifre.",
        "Senza sapere cosa cercare è inutile tirare a indovinare adesso."
      ]);
      return;
    }

    if (game.hasFriend("crose")) {
      game.say("COMPUTER DI CROSE", [
        "Sul monitor è rimasta aperta la mappa GPS: ora il puntino di Crose si muove proprio insieme a te!"
      ]);
      return;
    }

    if (game.getFlag("crose_pc_unlocked")) {
      game.say("COMPUTER DI CROSE", [
        "«CROSE-TRACKER GPS»: Posizione attuale -> Casa di Crose (Vallà).",
        "Altitudine rilevata: +5,2 metri dal suolo... ma è finito sul tetto?!"
      ]);
      return;
    }

    if (!game.getFlag("crose_pc_seen")) {
      game.setFlag("crose_pc_seen", true);
      EXTRA.playJingle([440, 523, 659], 0.07, "triangle", 0.045);
      game.say("COMPUTER DI CROSE", [
        "Lo schermo del PC mostra «CROSE-OS — INSERIRE PIN A 4 CIFRE» per aprire il tracker GPS.",
        "In basso lampeggia un promemoria: «Per sicurezza ho diviso i 4 foglietti con gli indizi nei miei 4 posti sacri: qui in Taverna, al Bar Diego, al Campetto «Noi» e in Chiesa»."
      ], () => {
        game.say("PIPPO", [
          "Tipico di Crose! Paranoico sulla sicurezza e poi sparge indizi matematici per tutta Vallà!",
          "Guarda, lì vicino al tavolo ce n'è già uno! Troviamoli tutti e 4 e poi torniamo a inserire il PIN sul terminale."
        ]);
      });
      return;
    }

    startPcTerminal(game);
  });

  function startPcTerminal(game) {
    const overlay = EXTRA.createOverlay("croseTerminal", 25);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    const digits = [0, 0, 0, 0];
    let cursor = 0; // 0..3 = cifre, 4 = bottone SBLOCCA
    let statusMsg = "Inserisci il PIN ricavato dagli indizi qui sotto.";
    let statusColor = "#90e0ef";
    let shakeTimer = 0;
    let unlocked = false;
    let unlockTimer = 0;
    let closed = false;
    let lastTs = performance.now();

    const justPressed = (k) => overlay.justPressed(k);

    function closeTerminal(success) {
      if (closed) return;
      closed = true;
      overlay.close();

      if (success) {
        game.removeItem("appunti_pin_crose");
        game.setFlag("crose_pc_unlocked", true);
        EXTRA.unlockFriend("crose");
        EXTRA.playSuccess();
        game.say("PC DI CROSE", [
          "ACCESSO CONSENTITO! Caricamento posizione in tempo reale di Crose...",
          "Rilevato a: CASA DI CROSE — distanza 4 metri... ALTITUDINE +5,2 METRI?!"
        ], () => {
          game.say("PIPPO", [
            "Aspetta... dentro casa non c'è e il GPS dice +5 metri di altezza?!",
            "Come può essere dentro casa sua e così in alto allo stesso tempo?"
          ]);
        });
      }
    }

    function tryUnlock() {
      const ok = SECRET_PIN.every((v, idx) => digits[idx] === v);
      if (ok) {
        unlocked = true;
        unlockTimer = 0;
        statusMsg = "PIN CORRETTO! SBLOCCO CROSE-TRACKER GPS...";
        statusColor = "#06d6a0";
        EXTRA.playSuccess();
      } else {
        shakeTimer = 0.32;
        EXTRA.playError();
        if (countClues() < 4) {
          statusMsg = `PIN ERRATO! Ti mancano ancora ${4 - countClues()} indizi in giro per Vallà.`;
        } else {
          statusMsg = "PIN ERRATO! Controlla che soddisfi TUTTI e 4 gli indizi.";
        }
        statusColor = "#ef476f";
      }
    }

    // Controlli diretti touch / mouse / rotellina sugli slot del PIN e su SBLOCCA
    function toTermCoords(e) {
      const rect = overlay.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H
      };
    }

    function getDigitSlotAt(px, py) {
      if (py < 30 || py > 110) return null;
      for (let i = 0; i < 4; i++) {
        const bx = 38 + i * 58;
        if (px >= bx - 4 && px <= bx + 50) {
          return { index: i, delta: py < 70 ? 1 : -1 };
        }
      }
      return null;
    }

    function isOverUnlockBtn(px, py) {
      return px >= 282 && px <= 442 && py >= 48 && py <= 92;
    }

    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed) return;
      e.preventDefault();
      if (typeof initAudio === "function") initAudio();

      if (unlocked) {
        if (unlockTimer > 0.3) closeTerminal(true);
        return;
      }

      const pt = toTermCoords(e);
      const slot = getDigitSlotAt(pt.x, pt.y);
      if (slot) {
        cursor = slot.index;
        digits[slot.index] = (digits[slot.index] + 10 + slot.delta) % 10;
        playBeep(slot.delta > 0 ? 660 : 440, 0.03, "square", 0.035);
        return;
      }

      if (isOverUnlockBtn(pt.x, pt.y)) {
        cursor = 4;
        tryUnlock();
      }
    });

    overlay.canvas.addEventListener("pointermove", (e) => {
      if (closed || e.pointerType !== "mouse") return;
      if (unlocked) {
        overlay.canvas.style.cursor = "pointer";
        return;
      }
      const pt = toTermCoords(e);
      const hit = Boolean(getDigitSlotAt(pt.x, pt.y) || isOverUnlockBtn(pt.x, pt.y));
      overlay.canvas.style.cursor = hit ? "pointer" : "default";
    });

    overlay.canvas.addEventListener("wheel", (e) => {
      if (closed || unlocked) return;
      const pt = toTermCoords(e);
      const slot = getDigitSlotAt(pt.x, pt.y);
      if (!slot) return;
      e.preventDefault();
      cursor = slot.index;
      const delta = e.deltaY < 0 ? 1 : -1;
      digits[slot.index] = (digits[slot.index] + 10 + delta) % 10;
      playBeep(delta > 0 ? 660 : 440, 0.03, "square", 0.035);
    }, { passive: false });

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;

      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

      if (unlocked) {
        unlockTimer += dt;
        if (unlockTimer > 0.75 || (unlockTimer > 0.3 && justPressed("a"))) {
          closeTerminal(true);
          return;
        }
      } else {
        if (justPressed("b")) {
          playBeep(360, 0.05, "triangle", 0.04);
          closeTerminal(false);
          return;
        }

        if (justPressed("left")) {
          cursor = (cursor + 4) % 5;
          playBeep(520, 0.03, "square", 0.035);
        } else if (justPressed("right")) {
          cursor = (cursor + 1) % 5;
          playBeep(520, 0.03, "square", 0.035);
        } else if (justPressed("up") && cursor < 4) {
          digits[cursor] = (digits[cursor] + 1) % 10;
          playBeep(660, 0.03, "square", 0.035);
        } else if (justPressed("down") && cursor < 4) {
          digits[cursor] = (digits[cursor] + 9) % 10;
          playBeep(440, 0.03, "square", 0.035);
        } else if (justPressed("a")) {
          if (cursor < 4) {
            cursor++;
            playBeep(600, 0.04, "square", 0.035);
          } else {
            tryUnlock();
          }
        }
      }

      overlay.endFrame();

      // --- RENDER TERMINALE CRT ---
      oc.save();
      if (shakeTimer > 0) {
        oc.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3);
      }

      // Sfondo terminale scuro
      oc.fillStyle = "#0b1320";
      oc.fillRect(0, 0, W, H);

      // Scanline CRT leggere
      oc.fillStyle = "rgba(6, 214, 160, 0.04)";
      for (let y = 0; y < H; y += 4) {
        oc.fillRect(0, y, W, 1);
      }

      // Cornice esterna
      oc.strokeStyle = unlocked ? "#06d6a0" : "#3a86ff";
      oc.lineWidth = 3;
      oc.strokeRect(4, 4, W - 8, H - 8);

      // Intestazione
      oc.fillStyle = "#162236";
      oc.fillRect(8, 8, W - 16, 22);
      oc.font = "bold 11px monospace";
      oc.textAlign = "left";
      oc.fillStyle = "#06d6a0";
      oc.fillText("CROSE-OS v2.4 // SBLOCCO TRACKER GPS", 16, 23);
      oc.textAlign = "right";
      oc.fillStyle = "#ffd166";
      oc.fillText(`INDIZI: ${countClues()}/4`, W - 16, 23);

      // 4 slot PIN
      const boxY = 46;
      const boxW = 46;
      const boxH = 48;
      for (let i = 0; i < 4; i++) {
        const bx = 38 + i * 58;
        const selected = !unlocked && cursor === i;

        oc.fillStyle = selected ? "#1b3352" : "#121d2e";
        oc.fillRect(bx, boxY, boxW, boxH);
        oc.strokeStyle = unlocked ? "#06d6a0" : selected ? "#ffd166" : "#3d5a80";
        oc.lineWidth = selected ? 3 : 2;
        oc.strokeRect(bx, boxY, boxW, boxH);

        // Frecce ▲ ▼ cliccabili su tutti gli slot (evidenziate su quello attivo)
        if (!unlocked) {
          oc.fillStyle = selected ? "#ffd166" : "#5c728a";
          oc.font = "bold 10px monospace";
          oc.textAlign = "center";
          oc.fillText("▲", bx + boxW / 2, boxY - 4);
          oc.fillText("▼", bx + boxW / 2, boxY + boxH + 11);
        }

        // Numero grande
        oc.fillStyle = unlocked ? "#06d6a0" : "#ffffff";
        oc.font = "bold 26px monospace";
        oc.textAlign = "center";
        oc.fillText(String(digits[i]), bx + boxW / 2, boxY + 33);
      }

      // Bottone SBLOCCA
      const btnX = 282;
      const btnY = 48;
      const btnW = 160;
      const btnH = 44;
      const btnSel = !unlocked && cursor === 4;
      oc.fillStyle = unlocked ? "#06d6a0" : btnSel ? "#ffd166" : "#1f3a5f";
      oc.fillRect(btnX, btnY, btnW, btnH);
      oc.strokeStyle = btnSel || unlocked ? "#ffffff" : "#4cc9f0";
      oc.lineWidth = btnSel ? 3 : 2;
      oc.strokeRect(btnX, btnY, btnW, btnH);

      oc.fillStyle = btnSel || unlocked ? "#111827" : "#e0fbfc";
      oc.font = "bold 13px monospace";
      oc.textAlign = "center";
      oc.fillText(unlocked ? "✓ SBLOCCATO" : "SBLOCCA [A]", btnX + btnW / 2, btnY + 26);

      // Riga di stato / errore
      oc.font = "bold 10px monospace";
      oc.textAlign = "center";
      oc.fillStyle = statusColor;
      oc.fillText(statusMsg, W / 2, 120);

      // Riquadro Indizi Raccolti
      const noteX = 14;
      const noteY = 132;
      const noteW = W - 28;
      const noteH = 124;
      oc.fillStyle = "#101a2b";
      oc.fillRect(noteX, noteY, noteW, noteH);
      oc.strokeStyle = "#334e68";
      oc.lineWidth = 2;
      oc.strokeRect(noteX, noteY, noteW, noteH);

      oc.textAlign = "left";
      oc.font = "bold 10px monospace";
      oc.fillStyle = "#ffd166";
      oc.fillText("APPUNTI INDIZI TROVATI:", noteX + 10, noteY + 17);

      CLUES.forEach((cl, idx) => {
        const ly = noteY + 40 + idx * 23;
        const found = Boolean(game.getFlag(cl.flag));
        oc.fillStyle = found ? "#e8fff8" : "#6b7c93";
        const txt = found
          ? cl.short
          : `${idx + 1}) [???] Cerca un foglietto in: ${cl.place}`;
        oc.fillText(txt, noteX + 10, ly);
      });

      // Comandi in fondo
      oc.textAlign = "center";
      oc.fillStyle = "#8d99ae";
      oc.font = "bold 10px monospace";
      oc.fillText("◀▶ SPOSTA   •   ▲▼ CIFRA   •   A CONFERMA   •   B ESCI", W / 2, H - 12);

      oc.restore();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  // ----------------------------------------
  // 5. CROSE SUL TETTO DI CASA SUA (valla: x=36, y=5)
  // ----------------------------------------
  EXTRA.upsertEntity("valla", {
    id: "crose_npc",
    type: "npc",
    x: 36,
    y: 5,
    dir: "down",
    shirtColor: FRIENDS_DB.crose.shirtColor,
    hairColor: FRIENDS_DB.crose.hairColor,
    hairStyle: FRIENDS_DB.crose.hairStyle,
    questMarker: "!",
    hidden: (s) => !s.flags.unlock_crose || s.party.includes("crose"),
    interact: (game) => {
      game.say("CROSE", ["Ehi, sono quassù sul tetto!"]);
    }
  });

  function interactUnderCroseRoof(game) {
    if (game.hasFriend("crose") || !game.getFlag("crose_pc_unlocked")) {
      return;
    }

    if (!game.getFlag("crose_spotted_roof")) {
      game.setFlag("crose_spotted_roof", true);
      EXTRA.playJingle([392, 494, 587], 0.08, "triangle", 0.045);

      if (game.hasItem("scala_lunga")) {
        game.say("CROSE", [
          "OH RAGAZZI!! Finalmente mi avete visto! Quel lampo mi ha catapultato direttamente sulle tegole e non riesco più a scendere!",
          "Aspetta... avete già una scala lunga con voi?! Geniali!"
        ], () => promptLadderMinigame(game));
        return;
      }

      game.say("CROSE", [
        "OH RAGAZZI!! Finalmente mi avete sentito! Quel lampo assurdo mi ha sbalzato dritto sulle tegole!",
        "Non ci penso proprio a buttarmi di sotto... mi serve una scala bella lunga per scendere!",
        "Mi pare di averne vista una appoggiata giù allo spiazzo di cemento del Campo Sportivo, a Sud!"
      ]);
      return;
    }

    if (!game.hasItem("scala_lunga")) {
      game.say("CROSE", [
        "Qui sopra si cuoce al sole! Avete guardato se c'è una scala lunga giù allo spiazzo del Campo Sportivo (a Sud)?"
      ]);
      return;
    }

    promptLadderMinigame(game);
  }

  function promptLadderMinigame(game) {
    game.ask("NICK", "Appoggiamo la scala al muro per far scendere Crose?", [
      {
        text: "Sì, reggiamo la scala!",
        action: () => startLadderMinigame(game)
      },
      {
        text: "Un attimo, mi preparo",
        action: () => game.say("CROSE", ["Fate presto che qua le tegole scricchiolano!"])
      }
    ]);
  }

  [34, 36, 37].forEach((wx) => {
    EXTRA.upsertEntity("valla", {
      id: `muro_sotto_crose_${wx}`,
      type: "invisible",
      x: wx,
      y: 7,
      hidden: (s) => !s.flags.crose_pc_unlocked || s.party.includes("crose"),
      interact: interactUnderCroseRoof
    });
  });

  // ----------------------------------------
  // 6. LA SCALA A PIOLI ALLO SPIAZZO DEL CAMPO SPORTIVO (valla: x=12, y=30)
  // ----------------------------------------
  EXTRA.upsertEntity("valla", {
    id: "scala_campo_sportivo",
    type: "prop",
    x: 12,
    y: 30,
    hidden: (s) => Boolean(s.flags.crose_took_ladder) || s.party.includes("crose"),
    draw(c, sx, sy, now) {
      c.fillStyle = "rgba(0, 0, 0, 0.24)";
      c.fillRect(sx + 6, sy + 24, 20, 5);

      c.fillStyle = "#4a2c16";
      c.fillRect(sx + 8, sy + 2, 4, 26);
      c.fillRect(sx + 20, sy + 2, 4, 26);
      c.fillStyle = "#bc804d";
      c.fillRect(sx + 9, sy + 3, 2, 24);
      c.fillRect(sx + 21, sy + 3, 2, 24);

      for (let py = 6; py <= 23; py += 5) {
        c.fillStyle = "#4a2c16";
        c.fillRect(sx + 10, sy + py, 12, 3);
        c.fillStyle = "#ddb892";
        c.fillRect(sx + 11, sy + py, 10, 1);
      }

      if (state.flags && state.flags.crose_spotted_roof && Math.floor(now / 320) % 2 === 0) {
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 24, sy + 3, 2, 6);
        c.fillRect(sx + 22, sy + 5, 6, 2);
      }
    },
    interact: (game) => {
      if (!game.getFlag("crose_spotted_roof")) {
        game.say("SCALA A PIOLI", [
          "Una scala di legno bella lunga lasciata allo spiazzo del Campo Sportivo.",
          "Al momento non mi serve portarmela in spalla... ma è bene ricordarsi che è qui!"
        ]);
        return;
      }

      game.setFlag("crose_took_ladder", true);
      game.giveItem("scala_lunga");
      EXTRA.playSuccess();
      game.say("SCALA A PIOLI", [
        "Hai preso la Scala a pioli! È pesantuccia, ma con Pippo ce la facciamo.",
        "Torniamo subito davanti a Casa di Crose per farlo scendere dal tetto!"
      ]);
    }
  });

  // ----------------------------------------
  // 7. MINIGIOCO: TIENI IN EQUILIBRIO LA SCALA!
  // ----------------------------------------
  function startLadderMinigame(game) {
    const overlay = EXTRA.createOverlay("croseMinigame", 25);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W;
    const H = VIEW_H;

    const MAX_ANGLE = 32;
    const DURATION = 13.5;
    const BASE_X = W / 2;
    const BASE_Y = 236;
    const LADDER_LEN = 166;

    let phase = "ready"; // "ready" | "playing" | "failed" | "won"
    let angle = 0;
    let angVel = 0;
    let progress = 0;
    let wobbleTimer = 0.7;
    let warnTimer = 0;
    let stepTick = 0;
    let phaseTime = 0;
    let croseShout = "Reggetela bene raga!";
    let shoutTimer = 2.0;

    let closed = false;
    let lastTs = performance.now();

    const SHOUTS_OK = [
      "Piano piano...",
      "Fermo Pippo!",
      "Un altro piolo...",
      "Ci sono quasi!",
      "Bravi, tenete duro!"
    ];
    const SHOUTS_DANGER = [
      "WHOAAA! PENDE!!",
      "OCCHIO CHE CADO!!",
      "DRITTA! DRITTAAA!!"
    ];

    function resetRun() {
      phase = "playing";
      angle = (Math.random() < 0.5 ? -1 : 1) * 4;
      angVel = (Math.random() < 0.5 ? -1 : 1) * 10;
      progress = 0;
      wobbleTimer = 0.75;
      warnTimer = 0;
      stepTick = 0;
      phaseTime = 0;
      croseShout = "Scendo! Tenetela dritta!";
      shoutTimer = 1.8;
      overlay.resetExit();
      EXTRA.playJingle([440, 587], 0.06, "triangle", 0.045);
    }

    function finishMinigame(won) {
      if (closed) return;
      closed = true;
      overlay.close();

      if (won) {
        game.removeItem("scala_lunga");
        game.recruitFriend("crose");
        game.setFlag("quest_crose", "done");
        EXTRA.playSuccess();
        game.say("CROSE", [
          "UFF... terra ferma finalmente! Pensavo davvero di rimanere qui per sempre!",
          "Aspetta raga! Da lassù si vedeva tutta Vallà: dalle finestre di Casa di Albi a Ovest uscivano lampi colorati assurdi e si sentiva una sigla giapponese!",
          "Secondo me si è cacciato in un casino dei suoi... andiamo subito a controllare a casa sua!"
        ], () => {
          game.say("SISTEMA", [
            "Crose si è unito alla compagnia! (3/7)"
          ]);
        });
      }
    }

    function drawMiniHuman(x, y, shirt, hair, style, armRaise = 0) {
      const rx = Math.round(x);
      const ry = Math.round(y);
      oc.fillStyle = "rgba(0,0,0,0.28)";
      oc.beginPath();
      oc.ellipse(rx + 12, ry + 26, 8, 3, 0, 0, Math.PI * 2);
      oc.fill();
      oc.fillStyle = "#2b2d42";
      oc.fillRect(rx + 6, ry + 19, 4, 6);
      oc.fillRect(rx + 14, ry + 19, 4, 6);
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(rx + 4, ry + 10, 16, 10);
      oc.fillStyle = shirt;
      oc.fillRect(rx + 5, ry + 11, 14, 8);
      oc.fillStyle = "#ffcdb2";
      oc.fillRect(rx + 2, ry + 11 - armRaise, 3, 6);
      oc.fillRect(rx + 19, ry + 11 - armRaise, 3, 6);
      oc.fillStyle = "#1d1e2c";
      oc.fillRect(rx + 5, ry + 1, 14, 10);
      oc.fillStyle = "#ffcdb2";
      oc.fillRect(rx + 6, ry + 2, 12, 8);
      oc.fillStyle = hair;
      if (style === "cap") {
        oc.fillStyle = "#1d3557";
        oc.fillRect(rx + 5, ry, 14, 4);
        oc.fillStyle = "#457b9d";
        oc.fillRect(rx + 6, ry + 3, 12, 2);
      } else if (style === "spiky") {
        oc.fillRect(rx + 5, ry, 14, 3);
        oc.fillRect(rx + 7, ry - 2, 3, 3);
        oc.fillRect(rx + 13, ry - 2, 3, 3);
      } else {
        oc.fillRect(rx + 5, ry, 14, 4);
      }
      oc.fillStyle = "#111";
      oc.fillRect(rx + 8, ry + 6, 2, 2);
      oc.fillRect(rx + 14, ry + 6, 2, 2);
    }

    function drawBackground() {
      const sky = oc.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#4ea8de");
      sky.addColorStop(0.75, "#ade8f4");
      sky.addColorStop(1, "#62b24c");
      oc.fillStyle = sky;
      oc.fillRect(0, 0, W, H);

      oc.fillStyle = "rgba(255,255,255,0.85)";
      oc.fillRect(42, 46, 54, 12);
      oc.fillRect(54, 38, 30, 10);
      oc.fillRect(365, 58, 62, 12);
      oc.fillRect(378, 50, 34, 10);

      oc.fillStyle = "#582f0e";
      oc.fillRect(104, 62, 272, 26);
      oc.fillStyle = "#7f4f24";
      oc.fillRect(108, 66, 264, 18);
      oc.fillStyle = "#a47148";
      oc.fillRect(108, 66, 264, 4);

      oc.fillStyle = "#1d1e2c";
      oc.fillRect(118, 88, 244, 148);
      oc.fillStyle = "#e8dfd1";
      oc.fillRect(120, 88, 240, 146);

      [148, 302].forEach((fx) => {
        oc.fillStyle = "#9e2a2b";
        oc.fillRect(fx - 6, 126, 6, 28);
        oc.fillRect(fx + 28, 126, 6, 28);
        oc.fillStyle = "#2b2d42";
        oc.fillRect(fx, 126, 28, 28);
        oc.fillStyle = "#8ecae6";
        oc.fillRect(fx + 2, 128, 24, 24);
      });

      oc.fillStyle = "#62b24c";
      oc.fillRect(0, 232, W, 56);
      oc.fillStyle = "#b5835a";
      oc.fillRect(0, 244, W, 32);
      oc.fillStyle = "#986b43";
      oc.fillRect(0, 244, W, 3);
    }

    function drawLadderAndCharacters() {
      const rad = (angle * Math.PI) / 180;

      oc.save();
      oc.translate(BASE_X, BASE_Y);
      oc.rotate(rad);

      oc.fillStyle = "#3f2411";
      oc.fillRect(-15, -LADDER_LEN, 6, LADDER_LEN);
      oc.fillRect(9, -LADDER_LEN, 6, LADDER_LEN);
      oc.fillStyle = "#bc804d";
      oc.fillRect(-14, -LADDER_LEN + 1, 4, LADDER_LEN - 2);
      oc.fillRect(10, -LADDER_LEN + 1, 4, LADDER_LEN - 2);

      for (let y = -12; y > -LADDER_LEN + 6; y -= 14) {
        oc.fillStyle = "#3f2411";
        oc.fillRect(-12, y, 24, 4);
        oc.fillStyle = "#e6ccb2";
        oc.fillRect(-11, y, 22, 2);
      }

      if (phase !== "failed") {
        const croseY = -LADDER_LEN + 8 + progress * (LADDER_LEN - 34);
        const climbWiggle = phase === "playing" ? Math.sin(progress * 42) * 1.6 : 0;
        drawMiniHuman(-12 + climbWiggle, croseY, FRIENDS_DB.crose.shirtColor, FRIENDS_DB.crose.hairColor, FRIENDS_DB.crose.hairStyle, 4);
      }

      oc.restore();

      if (phase === "failed") {
        drawMiniHuman(BASE_X - 12, 42, FRIENDS_DB.crose.shirtColor, FRIENDS_DB.crose.hairColor, FRIENDS_DB.crose.hairStyle, 2);
      }

      const pushL = inputDown.right ? 3 : 0;
      const pushR = inputDown.left ? 3 : 0;
      drawMiniHuman(BASE_X - 38 + pushL, BASE_Y - 22, "#262b36", "#261f1b", "messy_fringe", 3);
      drawMiniHuman(BASE_X + 14 - pushR, BASE_Y - 22, FRIENDS_DB.pippo.shirtColor, FRIENDS_DB.pippo.hairColor, FRIENDS_DB.pippo.hairStyle, 3);

      if (phase === "playing" && shoutTimer > 0) {
        const bx = Math.max(85, Math.min(W - 85, BASE_X + Math.sin(rad) * 120));
        const by = 44;
        oc.font = "bold 10px monospace";
        const tw = Math.ceil(oc.measureText(croseShout).width) + 14;
        oc.fillStyle = Math.abs(angle) > 20 ? "#ffd166" : "#fdfcf8";
        oc.fillRect(bx - tw / 2, by - 14, tw, 18);
        oc.strokeStyle = "#1d1e2c";
        oc.lineWidth = 2;
        oc.strokeRect(bx - tw / 2, by - 14, tw, 18);
        oc.fillStyle = Math.abs(angle) > 20 ? "#d90429" : "#1d1e2c";
        oc.textAlign = "center";
        oc.fillText(croseShout, bx, by - 2);
      }
    }

    function drawHUD() {
      const barW = 210;
      const barX = (W - barW) / 2;
      const barY = 10;

      oc.fillStyle = "rgba(18, 18, 30, 0.85)";
      oc.fillRect(barX - 8, barY - 4, barW + 16, 26);
      oc.strokeStyle = "#ffd166";
      oc.lineWidth = 1.5;
      oc.strokeRect(barX - 8, barY - 4, barW + 16, 26);

      oc.fillStyle = "#d90429";
      oc.fillRect(barX, barY + 5, barW, 10);
      oc.fillStyle = "#ffd166";
      oc.fillRect(barX + barW * 0.18, barY + 5, barW * 0.64, 10);
      oc.fillStyle = "#06d6a0";
      oc.fillRect(barX + barW * 0.34, barY + 5, barW * 0.32, 10);

      oc.fillStyle = "#1d1e2c";
      oc.fillRect(W / 2 - 1, barY + 3, 2, 14);

      const norm = Math.max(-1, Math.min(1, angle / MAX_ANGLE));
      const curX = W / 2 + norm * (barW / 2 - 4);
      oc.fillStyle = "#ffffff";
      oc.fillRect(curX - 3, barY + 2, 6, 16);
      oc.strokeStyle = "#1d1e2c";
      oc.lineWidth = 1.5;
      oc.strokeRect(curX - 3, barY + 2, 6, 16);

      const pW = 240;
      const pX = (W - pW) / 2;
      const pY = H - 24;
      oc.fillStyle = "rgba(18, 18, 30, 0.85)";
      oc.fillRect(pX - 6, pY - 4, pW + 12, 18);
      oc.fillStyle = "#2b2d42";
      oc.fillRect(pX, pY, pW, 10);
      oc.fillStyle = "#06d6a0";
      oc.fillRect(pX, pY, Math.round(pW * progress), 10);
      oc.strokeStyle = "#ffffff";
      oc.lineWidth = 1;
      oc.strokeRect(pX, pY, pW, 10);

      oc.font = "bold 10px monospace";
      oc.textAlign = "center";
      oc.fillStyle = "#ffffff";
      oc.fillText(`DISCESA CROSE: ${Math.round(progress * 100)}%`, W / 2, pY + 9);

      if (phase === "playing") {
        oc.font = "bold 12px monospace";
        if (angle > 13) {
          oc.fillStyle = "#ffd166";
          oc.fillText("◀ PREMI SINISTRA!", 82, H / 2);
        } else if (angle < -13) {
          oc.fillStyle = "#ffd166";
          oc.fillText("PREMI DESTRA! ▶", W - 82, H / 2);
        }
      }
    }

    function drawCenterModal(title, lines, footer, accent = "#ffd166") {
      const mW = 356;
      const mH = 128;
      const mX = (W - mW) / 2;
      const mY = (H - mH) / 2;

      oc.fillStyle = "rgba(12, 12, 22, 0.92)";
      oc.fillRect(mX, mY, mW, mH);
      oc.strokeStyle = accent;
      oc.lineWidth = 3;
      oc.strokeRect(mX, mY, mW, mH);

      oc.textAlign = "center";
      oc.fillStyle = accent;
      oc.font = "bold 15px monospace";
      oc.fillText(title, W / 2, mY + 28);

      oc.fillStyle = "#f4f4f8";
      oc.font = "bold 11px monospace";
      lines.forEach((ln, idx) => {
        oc.fillText(ln, W / 2, mY + 54 + idx * 18);
      });

      oc.fillStyle = "#06d6a0";
      oc.font = "bold 11px monospace";
      oc.fillText(footer, W / 2, mY + mH - 16);
    }

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      phaseTime += dt;

      overlay.tickExit(dt);
      if (phase !== "playing") overlay.resetExit();

      const justA = overlay.justPressed("a");
      const justB = overlay.justPressed("b");

      if (phase === "ready") {
        if (justA) resetRun();
        else if (justB) {
          finishMinigame(false);
          return;
        }
      } else if (phase === "playing") {
        if (justB && overlay.tryExit()) {
          finishMinigame(false);
          return;
        }

        let push = 0;
        if (inputDown.left) push -= 145;
        if (inputDown.right) push += 145;

        const gravityPull = angle * 1.55;
        angVel += (gravityPull + push) * dt;
        angVel *= Math.pow(0.22, dt);

        wobbleTimer -= dt;
        if (wobbleTimer <= 0) {
          wobbleTimer = 0.85 + Math.random() * 0.65;
          const dir = Math.random() < 0.5 ? -1 : 1;
          const strength = 26 + progress * 16 + Math.random() * 14;
          angVel += dir * strength;
          playBeep(260 + Math.round(progress * 160), 0.04, "triangle", 0.03);
        }

        angle += angVel * dt;

        const speedFactor = Math.abs(angle) > 22 ? 0.45 : 1.0;
        progress = Math.min(1, progress + (dt / DURATION) * speedFactor);

        stepTick += dt * speedFactor;
        if (stepTick >= 1.7) {
          stepTick = 0;
          if (Math.abs(angle) <= 20) {
            croseShout = SHOUTS_OK[Math.floor(Math.random() * SHOUTS_OK.length)];
            shoutTimer = 1.4;
          }
        }

        if (shoutTimer > 0) shoutTimer -= dt;

        if (Math.abs(angle) > 22) {
          warnTimer -= dt;
          if (warnTimer <= 0) {
            warnTimer = 0.24;
            playBeep(190, 0.05, "sawtooth", 0.04);
            croseShout = SHOUTS_DANGER[Math.floor(Math.random() * SHOUTS_DANGER.length)];
            shoutTimer = 0.9;
          }
        } else {
          warnTimer = 0;
        }

        if (Math.abs(angle) >= MAX_ANGLE) {
          phase = "failed";
          phaseTime = 0;
          EXTRA.playError();
        } else if (progress >= 1) {
          phase = "won";
          phaseTime = 0;
          EXTRA.playSuccess();
        }
      } else if (phase === "failed") {
        if (phaseTime > 0.35 && justA) resetRun();
        else if (phaseTime > 0.35 && justB) {
          finishMinigame(false);
          return;
        }
      } else if (phase === "won") {
        // Resta fermo sullo schermo finché il giocatore non preme A
        if (phaseTime > 0.45 && justA) {
          finishMinigame(true);
          return;
        }
      }

      overlay.endFrame();

      drawBackground();
      drawLadderAndCharacters();
      drawHUD();

      if (phase === "ready") {
        drawCenterModal(
          "EQUILIBRIO SULLA SCALA!",
          [
            "Crose sta scendendo dal tetto della Taverna!",
            "Usa ◀ e ▶ per tenere il cursore al centro",
            "e non far inclinare troppo la scala!"
          ],
          "[A] INIZIA   •   [B] ESCI",
          "#ffd166"
        );
      } else if (phase === "failed") {
        drawCenterModal(
          "TROPPO STORTA!",
          [
            "La scala ha sbandato e Crose è risalito",
            "al volo sul tetto imprecando!",
            "Riprova tenendola dritta con ◀ e ▶."
          ],
          "[A] RIPROVA   •   [B] TORNA INDIETRO",
          "#ef476f"
        );
      } else if (phase === "won") {
        drawCenterModal(
          "SALVATAGGIO RIUSCITO!",
          [
            "Crose è atterrato sano e salvo!",
            "Gran lavoro di squadra con Pippo."
          ],
          "PREMI [A] PER CONTINUARE",
          "#06d6a0"
        );
      }

      overlay.drawExitPrompt();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }
})();