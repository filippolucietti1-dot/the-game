// ==========================================
// EXTRA/ATMOSPHERE_PARTY.JS - Step 3
// Tempesta Pre-Boss su Vallà + Festa Post-Game (Bar Diego -> Effetto Ubriaco -> Parchetto & Canna -> Nanna & Risveglio Sobrio)
// ==========================================
(function () {
  if (!window.EXTRA || typeof MAPS === "undefined") return;

  // ----------------------------------------
  // 1. HELPER STATO MONDO
  // ----------------------------------------
  function isStormActive() {
    return (
      typeof state !== "undefined" &&
      state.mapId === "valla" &&
      Array.isArray(state.party) &&
      state.party.length >= 6 &&
      !(state.flags && state.flags.boss_defeated)
    );
  }

  function isPostGame() {
    return Boolean(typeof state !== "undefined" && state.flags && state.flags.boss_defeated);
  }

  function getVisionMode() {
    if (typeof state === "undefined" || !state.flags) return "sober";
    return state.flags.vision_mode || "sober"; // "sober" | "drunk" | "chill"
  }

  function setVisionMode(mode) {
    g.setFlag("vision_mode", mode);
    syncCanvasVisionClass();
  }

  // Applica l'oscillazione morbida (GPU-accelerated) solo su #gameCanvas
  function syncCanvasVisionClass() {
    const gc = document.getElementById("gameCanvas");
    if (!gc) return;
    const mode = getVisionMode();
    const paused =
      document.hidden ||
      (typeof menuOpen !== "undefined" && menuOpen) ||
      (typeof gameStarted !== "undefined" && !gameStarted);

    gc.classList.toggle("vision-drunk", mode === "drunk" && !paused);
    gc.classList.toggle("vision-chill", mode === "chill" && !paused);
  }

  // Suono tuono morbido per la tempesta (rispetta il tasto Muto)
  function playThunderRumble() {
    if (window.AUDIO_MUTED || typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") return;
    try {
      const dur = 0.75;
      const len = Math.floor(audioCtx.sampleRate * dur);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 1.8);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(240, audioCtx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(65, audioCtx.currentTime + dur);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.11, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
    } catch (e) {}
  }

  // ----------------------------------------
  // 2. QUEST POST-GAME: LA FESTA DELLA VITTORIA
  // ----------------------------------------
  EXTRA.registerQuest("festa_finale", (game) => {
    if (!game.getFlag("boss_defeated")) return null;

    if (game.getFlag("party_night_done")) {
      return {
        title: "Festa della Vittoria",
        short: "Serata leggendaria completata!",
        details: "Avete brindato da Diego, chiuso in bellezza al Parchetto e dormito fino al mattino. Vallà è tutta vostra!",
        done: true,
        priority: 35
      };
    }

    if (!game.getFlag("party_diego_done")) {
      return {
        title: "Festa della Vittoria!",
        short: "Vai al Bar Diego a festeggiare!",
        details: "Il Distruttore è sconfitto! Corri al Bar Diego con tutta la compagnia per la festa, la musica e il brindisi offerto dalla casa.",
        done: false,
        priority: 35
      };
    }

    if (!game.getFlag("party_parchetto_done")) {
      return {
        title: "After al Parchetto",
        short: "Raggiungi il tavolone del Parchetto",
        details: "Dopo i giri al Bar Diego gira leggermente la testa... raggiungete il tavolone del Parchetto per chiudere la serata in bellezza!",
        done: false,
        priority: 35
      };
    }

    return {
      title: "Buonanotte Vallà",
      short: "Vai a dormire a Casa di Nick (Est)",
details: "Si è fatto tardissimo! Entra in Casa di Nick (a Est) per andare nel tuo letto, oppure torna al tavolone del Parchetto, e svegliati sobrio domani.",      done: false,
      priority: 35
    };
  });

  // ----------------------------------------
  // 3. CUTSCENE NANNA & RISVEGLIO SOBRIO
  // ----------------------------------------
  function triggerSleepAndWakeUp(game) {
    const overlay = EXTRA.createOverlay("partySleepCutscene", 35);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W;
    const H = VIEW_H;
    let closed = false;
    let t = 0;
    let lastTs = performance.now();
    let teleported = false;
    let morningChimePlayed = false;

    EXTRA.playJingle([392, 330, 294, 262], 0.14, "triangle", 0.045);

    const stars = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 71 + 17) % W,
      y: (i * 39 + 13) % 165,
      s: i % 4 === 0 ? 2 : 1
    }));

    function finishSleep() {
      if (closed) return;
      closed = true;
      overlay.close();
      syncCanvasVisionClass();

      if (window.UI_PLUS && typeof UI_PLUS.toast === "function") {
        UI_PLUS.toast("Buongiorno! Visione sobria ripristinata", {
          icon: "☀️",
          tone: "green",
          duration: 2800
        });
      }

      game.say("NICK", [
        "*Yaaawn...* Mamma mia che serata ieri sera... all'inizio tra Diego e il Parchetto sembrava di camminare su una barca!",
        "Però finalmente ci vedo dritto e c'è un sole stupendo su Vallà!"
      ], () => {
        game.say("LA COMPAGNIA", [
          "Pippo: «Buongiorno capo! Vallà è salva, la festa è stata leggendaria... e se vuoi puoi sempre tornare da Diego per un altro giro o puntare al 100% nei minigiochi!»"
        ]);
      });
    }

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      t += dt;

      // A metà cutscene (al buio) porta Nick a casa e riporta la visione sobria
      if (t >= 2.6 && !teleported) {
        teleported = true;
        state.mapId = "valla";
        state.x = 37;
        state.y = 14;
        state.dir = "down";
        player.px = state.x * TILE_SIZE;
        player.py = state.y * TILE_SIZE;
        player.isMoving = false;
        if (typeof resetTrail === "function") resetTrail();
        state.flags.vision_mode = "sober";
        if (state.flags.party_parchetto_done) {
          state.flags.party_night_done = true;
        }
        if (typeof saveGame === "function") saveGame();
        syncCanvasVisionClass();
      }

      if (t >= 3.2 && !morningChimePlayed) {
        morningChimePlayed = true;
        EXTRA.playJingle([523, 659, 784, 1046], 0.1, "triangle", 0.045);
      }

      if (t >= 4.9) {
        finishSleep();
        return;
      }

      // Render cielo: notte (0..2.8s) -> alba serena (2.8..4.9s)
      oc.fillStyle = "#090b18";
      oc.fillRect(0, 0, W, H);

      if (t < 2.8) {
        const alphaIn = Math.min(1, t / 0.6);
        const alphaOut = t > 2.2 ? Math.max(0, 1 - (t - 2.2) / 0.6) : 1;
        oc.save();
        oc.globalAlpha = alphaIn * alphaOut;

        // Stelle & luna
        stars.forEach((st, idx) => {
          const tw = 0.45 + 0.55 * Math.sin(t * 3 + idx);
          oc.fillStyle = `rgba(255, 250, 224, ${tw})`;
          oc.fillRect(st.x, st.y, st.s, st.s);
        });

        oc.fillStyle = "#fefae0";
        oc.beginPath();
        oc.arc(390, 62, 16, 0, Math.PI * 2);
        oc.fill();
        oc.fillStyle = "#090b18";
        oc.beginPath();
        oc.arc(397, 58, 14, 0, Math.PI * 2);
        oc.fill();

        // Zzz che salgono
        oc.fillStyle = "#90e0ef";
        oc.font = "bold 16px monospace";
        oc.textAlign = "center";
        for (let i = 0; i < 3; i++) {
          const p = ((t * 0.7 + i * 0.33) % 1);
          oc.globalAlpha = alphaIn * alphaOut * (1 - p);
          oc.fillText("Z", W / 2 - 20 + i * 22 + Math.sin(t * 3 + i) * 5, 130 - p * 48);
        }

        oc.globalAlpha = alphaIn * alphaOut;
        oc.fillStyle = "#ffd166";
        oc.font = "bold 13px monospace";
        oc.fillText("Tutti a letto dopo una serata epica...", W / 2, 178);
        oc.fillStyle = "#cbd5e1";
        oc.font = "bold 10px monospace";
        oc.fillText("Vallà dorme finalmente tranquilla.", W / 2, 200);
        oc.restore();
      } else {
        const p = Math.min(1, (t - 2.8) / 1.4);
        const fadeEnd = t > 4.2 ? Math.max(0, 1 - (t - 4.2) / 0.7) : 1;

        const grad = oc.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, "#1d3557");
        grad.addColorStop(0.55, "#4ea8de");
        grad.addColorStop(1, "#ffd166");
        oc.save();
        oc.globalAlpha = p * fadeEnd;
        oc.fillStyle = grad;
        oc.fillRect(0, 0, W, H);

        // Sole che sorge
        const sunY = 175 - p * 65;
        oc.fillStyle = "rgba(255, 243, 176, 0.35)";
        oc.beginPath();
        oc.arc(W / 2, sunY, 34, 0, Math.PI * 2);
        oc.fill();
        oc.fillStyle = "#fff3b0";
        oc.beginPath();
        oc.arc(W / 2, sunY, 20, 0, Math.PI * 2);
        oc.fill();

        oc.fillStyle = "#141626";
        oc.fillRect(W / 2 - 135, 194, 270, 44);
        oc.strokeStyle = "#ffd166";
        oc.lineWidth = 2;
        oc.strokeRect(W / 2 - 135, 194, 270, 44);

        oc.textAlign = "center";
        oc.fillStyle = "#ffd166";
        oc.font = "bold 14px monospace";
        oc.fillText("☀️ LA MATTINA DOPO...", W / 2, 214);
        oc.fillStyle = "#e8fff8";
        oc.font = "bold 10px monospace";
        oc.fillText("Mente lucida, visione sobria!", W / 2, 230);
        oc.restore();
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  // ----------------------------------------
  // 4. BAR DIEGO: DECORAZIONI, CASSA DELLA FESTA & BRINDISI
  // ----------------------------------------
  let partyConfettiBurst = 0;

  // Cassa / Jukebox da festa dentro il Bar Diego (visibile dopo il Boss)
  EXTRA.upsertEntity("bar_valla", {
    id: "cassa_festa_diego",
    type: "prop",
    x: 11,
    y: 4,
    hidden: (s) => !(s.flags && s.flags.boss_defeated),
    draw(c, sx, sy, now) {
      const beat = Math.sin(now / 120) * 1.5;
      c.strokeStyle = "rgba(255, 209, 102, 0.5)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(sx + 16, sy + 16, 12 + beat, 0, Math.PI * 2);
      c.stroke();

      c.fillStyle = "#141626";
      c.fillRect(sx + 6, sy + 5, 20, 22);
      c.strokeStyle = "#06d6a0";
      c.lineWidth = 1.5;
      c.strokeRect(sx + 6, sy + 5, 20, 22);

      c.fillStyle = "#ef476f";
      c.beginPath();
      c.arc(sx + 16, sy + 19, 5 + beat * 0.35, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffd166";
      c.fillRect(sx + 10, sy + 8, 12, 4);

      // Nota musicale che galleggia
      const nbob = Math.sin(now / 190) * 3;
      c.fillStyle = "#ffd166";
      c.font = "bold 10px monospace";
      c.textAlign = "center";
      c.fillText("♪", sx + 16, sy + 2 + nbob);
    },
    interact: (game) => {
      partyConfettiBurst = 2.5;
      EXTRA.playJingle([523, 659, 784, 659, 1046], 0.07, "triangle", 0.05);
      game.say("CASSA DELLA FESTA", [
        "*BUM-TZZ-BUM-TZZ!* La cassa «Bros Before All» pompa musica a tutto volume nel Bar Diego!",
        "Tutto il locale vibra a tempo e piovono coriandoli sopra il bancone!"
      ]);
    }
  });

  // Hook su Diego nel Bar (dopo il Boss gestisce la festa & i drink)
  (function hookBaristaParty() {
    const barista = EXTRA.getEntity("bar_valla", "barista");
    if (!barista) return;
    const origInteract = barista.interact;

    barista.interact = (game) => {
      if (!game.getFlag("boss_defeated")) {
        if (typeof origInteract === "function") origInteract(game);
        return;
      }

      // Prima festa ufficiale al Bar Diego!
      if (!game.getFlag("party_diego_done")) {
        partyConfettiBurst = 3.5;
        EXTRA.playSuccess();
        game.say("DIEGO", [
          "ECCOLI I 7 EROI DI VALLÀ!! Ragazzi avete spaccato quel coso al Campo Sportivo e riportato il sole!",
          "Ho tirato fuori i palloncini, messo la musica a palla e preparato il bancone: STASERA OFFRE LA CASA!!"
        ], () => {
          game.say("LA COMPAGNIA", [
            "Cri: «Finalmente una festa vera!» • Face: «Domani stampo le felpe commemorative per tutti e 7!»",
            "Albi: «Stasera niente anime, si brinda dal vivo!» • Ema: «E niente fontane, grazie!» • Crose: «GPS spento, stasera non ci trova nessuno!»"
          ], () => {
            game.ask("DIEGO", "Allora Nick, con cosa apriamo ufficialmente il brindisi della vittoria?", [
              {
                text: "Giro di Spritz e Campari per tutti!",
                action: () => startDiegoDrinkScene(game, "Spritz e Campari a fiumi")
              },
              {
                text: "Giro pesante: birre + amari della casa!",
                action: () => startDiegoDrinkScene(game, "birre ghiacciate e amari della casa")
              }
            ]);
          });
        });
        return;
      }

      // Interazioni successive al Bar Diego (sempre rigiocabile + caffè per tornare sobri)
      const curVision = getVisionMode();
      const opts = [
        {
          text: "Un altro giro al bancone! (Brillo)",
          action: () => {
            partyConfettiBurst = 2.0;
            setVisionMode("drunk");
            EXTRA.playJingle([440, 523, 659], 0.08, "triangle", 0.045);
            game.say("DIEGO", [
              "*CIN CIN!!* Un altro giro offerto ai campioni di Vallà!",
              "Nick: «Uuuuh... ok, adesso il bancone sta decisamente ballando!»"
            ]);
          }
        }
      ];

      if (curVision !== "sober") {
        opts.push({
          text: "Un caffè doppio per tornare sobrio",
          action: () => {
            setVisionMode("sober");
            EXTRA.playJingle([587, 784], 0.07, "triangle", 0.045);
            game.say("DIEGO", [
              "Ecco un espresso ristretto dei miei: ti rimette al mondo in tre secondi!",
              "Nick: «Ahhh... perfetto, adesso ci vedo di nuovo nitido!»"
            ]);
          }
        });
      }

      opts.push({
        text: "Solo un saluto Diego!",
        action: () => {
          game.say("DIEGO", [
            game.getFlag("party_parchetto_done")
              ? "Grandi ragazzi! Quando volete un giro o un caffè sapete dove trovarmi!"
              : "Godetevi la festa ragazzi! E se vi spostate al Parchetto portatevi la cassa!"
          ]);
        }
      });

      game.ask("DIEGO", "Ehi campioni! La festa continua, cosa vi verso?", opts);
    };
  })();

  function startDiegoDrinkScene(game, drinkLabel) {
    partyConfettiBurst = 4.0;
    EXTRA.playJingle([523, 587, 659, 784, 880, 1046], 0.075, "triangle", 0.05);
    game.setFlag("party_diego_done", true);
    setVisionMode("drunk");

    if (window.UI_PLUS && typeof UI_PLUS.toast === "function") {
      UI_PLUS.toast("Festa al Bar Diego! (Effetto: Brillo)", {
        icon: "🍻",
        tone: "pink",
        duration: 2800
      });
    }

    game.say("FESTA AL BAR DIEGO", [
      `*CIN CIN!!* Un giro dietro l'altro di ${drinkLabel}, risate fino alle lacrime e musica a tutto volume nel Bar Diego!`,
      "Passano due ore in un attimo tra brindisi, cori da stadio e divertimento!"
    ], () => {
      game.say("NICK", [
        "Whoa... ma... perché i tavolini del Bar Diego sembrano doppi?! Mi gira leggermente la testa ahahah!",
        "Pippo: «Raga siamo belli carichi! Prendiamo la cassa e spostiamoci al nostro TAVOLONE DEL PARCHETTO per il gran finale della serata!»"
      ]);
    });
  }

  // ----------------------------------------
  // 5. PARCHETTO: AFTER, MUSICA & CANNA FINALE + CASA DI NICK (NANNA)
  // ----------------------------------------
  function startParchettoSmokeScene(game) {
    setVisionMode("chill");
    game.setFlag("party_parchetto_done", true);
    EXTRA.playJingle([330, 392, 494, 587], 0.12, "triangle", 0.045);

    if (window.UI_PLUS && typeof UI_PLUS.toast === "function") {
      UI_PLUS.toast("Chill totale al Parchetto...", {
        icon: "🌿",
        tone: "green",
        duration: 2800
      });
    }

    game.say("TAVOLONE DEL PARCHETTO", [
      "*Puff...* Una nuvoletta profumata sale lentamente verso le stelle sopra il Parchetto mentre dalla cassa parte un groove super rilassato...",
      "Albi: «Raga... se guardate bene le stelle sembrano pixel giganteschi...» • Crose: «Ho calcolato che siamo esattamente al centro dell'universo.»",
      "Face: «Ho una fame chimica che mi mangerei il distributore di Kinder Bueno intero...» • Ema: «Pure Bofur e Neve ci invidiano stasera.» • Cri: «Compagnia 7 su 7, fratelli per sempre.»"
    ], () => {
      game.say("NICK", [
        "Hahaha vi voglio bene raga... però si sono fatte le 4 del mattino e qui sto quasi per addormentarmi sul tavolone!",
        "Direi che è ora di andare tutti a letto."
      ], () => {
        game.ask("FINE SERATA", "Vuoi andare a dormire adesso e risvegliarti sobrio domani mattina?", [
          {
            text: "Tutti a letto! (Vai a domani mattina)",
            action: () => triggerSleepAndWakeUp(game)
          },
          {
            text: "Faccio ancora due passi così prima",
            action: () => {
              game.say("PIPPO", [
"Ci sta! Quando vuoi andare a dormire torna qui al tavolone oppure nel letto dentro Casa di Nick!"              ]);
            }
          }
        ]);
      });
    });
  }

  // Hook su tutti i 6 tile del tavolone 3x2 del Parchetto
  [22, 23, 24].forEach((tx) => {
    [10, 11].forEach((ty) => {
      const ent = EXTRA.getEntity("valla", `tavolino_parchetto_${tx}_${ty}`);
      if (!ent) return;
      const origInteract = ent.interact;

      ent.interact = (game) => {
        if (!game.getFlag("boss_defeated")) {
          if (typeof origInteract === "function") origInteract(game);
          return;
        }

        // Prima di andare da Diego ricorda di fare il brindisi lì
        if (!game.getFlag("party_diego_done")) {
          game.say("TAVOLONE DEL PARCHETTO", [
            "Il Parchetto è già pronto con le lucine per l'after di stasera!",
            "Pippo: «Prima però passiamo al BAR DIEGO che ha promesso di offrire il giro della vittoria!»"
          ]);
          return;
        }

        // After ufficiale al Parchetto!
        if (!game.getFlag("party_parchetto_done")) {
          partyConfettiBurst = 2.5;
          game.say("AFTER AL PARCHETTO", [
            "Tutta la compagnia si siede intorno al grande tavolone di legno del Parchetto con la musica in sottofondo e le lucine sopra gli alberi!",
            "Pippo tira fuori una canna rolled-to-perfection: «Raga, dopo aver salvato Vallà e svuotato il Bar Diego, chiudiamo la serata come tradizione comanda?»"
          ], () => {
            game.ask("PIPPO", "Ci sta una canna tutti insieme al tavolone per chiudere la festa?", [
              {
                text: "Accendi e fai girare!",
                action: () => startParchettoSmokeScene(game)
              },
              {
                text: "Aspetta un attimo",
                action: () => game.say("PIPPO", ["Tranquillo, siamo qui seduti che ti aspettiamo!"])
              }
            ]);
          });
          return;
        }

        // Dopo aver fumato ma prima di aver dormito
        if (!game.getFlag("party_night_done")) {
          game.ask("TAVOLONE DEL PARCHETTO", "Si è fatto tardissimo e le palpebre pesano... andiamo a dormire?", [
            {
              text: "Sì, tutti a letto! (Mattina dopo)",
              action: () => triggerSleepAndWakeUp(game)
            },
            {
              text: "Resto ancora un attimo fuori",
              action: () => {}
            }
          ]);
          return;
        }

        // Post-risveglio: si può comunque rivivere la vibe chill quando si vuole!
        const opts = [
          {
            text: "Accendi una canna chill al tavolone",
            action: () => {
              setVisionMode("chill");
              EXTRA.playJingle([330, 392, 494], 0.1, "triangle", 0.04);
              game.say("TAVOLONE DEL PARCHETTO", [
                "Un'altra sessione super rilassata al Parchetto con la banda! Buone vibrazioni ovunque."
              ]);
            }
          }
        ];
        if (getVisionMode() !== "sober") {
          opts.push({
            text: "Fai un riposino e torna sobrio",
            action: () => triggerSleepAndWakeUp(game)
          });
        }
        opts.push({
          text: "Solo un attimo di relax",
          action: () => {
            game.say("TAVOLONE DEL PARCHETTO", [
              "Il grande tavolino del Parchetto, ancora pieno dei ricordi della festa della vittoria!"
            ]);
          }
        });
        game.ask("TAVOLONE DEL PARCHETTO", "Il posto sacro della compagnia. Che si fa?", opts);
      };
    });
  });

  // ----------------------------------------
  // 6. EFFETTI VISIVI IN VISUALS.renderWorldEffects
  //    (Tempesta + Festoni/Luci + Doppia Visione Ubriaco + Fumo Chill)
  // ----------------------------------------
  const rainDrops = Array.from({ length: 48 }, () => ({
    x: Math.random() * VIEW_W,
    y: Math.random() * VIEW_H,
    len: 9 + Math.random() * 8,
    spd: 230 + Math.random() * 90
  }));

  const smokePuffs = Array.from({ length: 14 }, (_, i) => ({
    x: (i * 41) % VIEW_W,
    y: Math.random() * VIEW_H,
    r: 14 + (i % 4) * 7,
    vy: 12 + (i % 3) * 6,
    phase: i * 1.1
  }));

  const drunkBubbles = Array.from({ length: 10 }, (_, i) => ({
    x: (i * 53 + 20) % VIEW_W,
    y: Math.random() * VIEW_H,
    r: 3 + (i % 3) * 2,
    vy: 14 + (i % 3) * 6,
    phase: i * 0.9
  }));

  const confetti = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 37) % VIEW_W,
    y: Math.random() * VIEW_H,
    vy: 22 + (i % 4) * 9,
    col: ["#ffd166", "#ef476f", "#06d6a0", "#4cc9f0", "#ffffff"][i % 5],
    phase: i * 0.8
  }));

  // Buffer offscreen per la doppia visione pixel-art (sicuro su Safari iOS)
  const ghostBuf = document.createElement("canvas");
  ghostBuf.width = VIEW_W;
  ghostBuf.height = VIEW_H;
  const ghostCtx = ghostBuf.getContext("2d");

  let nextLightningAt = Date.now() + 3800;
  let lightningFlash = 0;
  let lightningBoltX = 240;
  let lastFxTs = performance.now();

  function drawBunting(c, x1, y1, x2, y2, now) {
    const colors = ["#ef476f", "#ffd166", "#06d6a0", "#4cc9f0", "#ff9f1c"];
    c.strokeStyle = "#f8f9fa";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x1, y1);
    c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 8, x2, y2);
    c.stroke();

    const flags = 8;
    for (let i = 1; i < flags; i++) {
      const f = i / flags;
      const fx = x1 + (x2 - x1) * f;
      const sag = Math.sin(f * Math.PI) * 5;
      const fy = y1 + (y2 - y1) * f + sag;
      const sway = Math.sin(now / 260 + i) * 1.2;

      c.fillStyle = colors[i % colors.length];
      c.beginPath();
      c.moveTo(fx - 4, fy);
      c.lineTo(fx + 4, fy);
      c.lineTo(fx + sway, fy + 8);
      c.closePath();
      c.fill();
    }
  }

  function drawBalloon(c, x, y, col, now, phase = 0) {
    const bob = Math.sin(now / 320 + phase) * 2.5;
    c.strokeStyle = "rgba(255,255,255,0.65)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y + 6 + bob);
    c.lineTo(x + Math.sin(now / 400 + phase) * 2, y + 20);
    c.stroke();

    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y + bob, 6, 7.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.45)";
    c.fillRect(x - 3, y - 3 + bob, 2, 3);
  }

  function renderStormOverlay(c, dt, now) {
    // Cielo incupito viola/temporalesco
    const pulse = 0.5 + 0.5 * Math.sin(now / 520);
    c.fillStyle = `rgba(28, 10, 52, ${0.30 + pulse * 0.06})`;
    c.fillRect(0, 0, VIEW_W, VIEW_H);

    // Pioggia diagonale
    c.strokeStyle = "rgba(185, 198, 255, 0.36)";
    c.lineWidth = 1;
    c.beginPath();
    rainDrops.forEach((r) => {
      r.x -= r.spd * 0.28 * dt;
      r.y += r.spd * dt;
      if (r.y > VIEW_H + 10) {
        r.y = -12;
        r.x = Math.random() * (VIEW_W + 80);
      }
      if (r.x < -10) r.x = VIEW_W + 10;
      c.moveTo(r.x, r.y);
      c.lineTo(r.x - r.len * 0.28, r.y + r.len);
    });
    c.stroke();

    // Fulmini periodici
    if (now >= nextLightningAt && !dialogue.active && !menuOpen && !transition.active) {
      lightningFlash = 0.85;
      lightningBoltX = 70 + Math.random() * (VIEW_W - 140);
      nextLightningAt = now + 4500 + Math.random() * 4800;
      playThunderRumble();
    }

    if (lightningFlash > 0) {
      lightningFlash = Math.max(0, lightningFlash - dt * 2.9);
      c.fillStyle = `rgba(225, 205, 255, ${lightningFlash * 0.42})`;
      c.fillRect(0, 0, VIEW_W, VIEW_H);

      if (lightningFlash > 0.35) {
        c.strokeStyle = `rgba(255, 255, 255, ${lightningFlash})`;
        c.lineWidth = 2.5;
        c.beginPath();
        let bx = lightningBoltX;
        let by = 0;
        c.moveTo(bx, by);
        for (let s = 0; s < 5; s++) {
          bx += (s % 2 === 0 ? 12 : -14);
          by += 26;
          c.lineTo(bx, by);
        }
        c.stroke();
      }
    }
  }

  function renderPostGamePartyDecor(c, map, camX, camY, dt, now) {
    if (partyConfettiBurst > 0) {
      partyConfettiBurst = Math.max(0, partyConfettiBurst - dt);
    }

    if (map.id === "bar_valla") {
      // Festoni colorati appesi nel Bar Diego
      drawBunting(c, 1 * TILE_SIZE - camX, 1 * TILE_SIZE - camY + 6, 6.5 * TILE_SIZE - camX, 1 * TILE_SIZE - camY + 12, now);
      drawBunting(c, 6.5 * TILE_SIZE - camX, 1 * TILE_SIZE - camY + 12, 12 * TILE_SIZE - camX, 1 * TILE_SIZE - camY + 6, now);

      // Palloncini ai lati del bancone
      drawBalloon(c, 1.5 * TILE_SIZE - camX, 2.3 * TILE_SIZE - camY, "#ef476f", now, 0);
      drawBalloon(c, 11.4 * TILE_SIZE - camX, 2.3 * TILE_SIZE - camY, "#ffd166", now, 1.8);
      drawBalloon(c, 1.5 * TILE_SIZE - camX, 6.2 * TILE_SIZE - camY, "#06d6a0", now, 3.1);
      drawBalloon(c, 11.4 * TILE_SIZE - camX, 6.2 * TILE_SIZE - camY, "#4cc9f0", now, 4.4);

      // Luci da festa morbide che ruotano sul pavimento del bar
      const spots = [
        { cx: 4.5 * TILE_SIZE + Math.sin(now / 650) * 40, cy: 4.8 * TILE_SIZE + Math.cos(now / 520) * 18, col: "rgba(255, 0, 110, 0.14)" },
        { cx: 8.5 * TILE_SIZE + Math.cos(now / 580) * 38, cy: 4.8 * TILE_SIZE + Math.sin(now / 610) * 18, col: "rgba(6, 214, 160, 0.14)" },
        { cx: 6.5 * TILE_SIZE + Math.sin(now / 490) * 32, cy: 5.8 * TILE_SIZE, col: "rgba(255, 209, 102, 0.15)" }
      ];
      spots.forEach((sp) => {
        c.fillStyle = sp.col;
        c.beginPath();
        c.arc(sp.cx - camX, sp.cy - camY, 34, 0, Math.PI * 2);
        c.fill();
      });

      // Coriandoli leggeri durante la festa nel bar
      if (partyConfettiBurst > 0 || !state.flags.party_night_done) {
        confetti.forEach((cf) => {
          cf.y += cf.vy * dt;
          if (cf.y > VIEW_H) cf.y = -6;
          const sx = cf.x + Math.sin(now / 260 + cf.phase) * 8;
          c.fillStyle = cf.col;
          c.fillRect(Math.round(sx), Math.round(cf.y), 3, 3);
        });
      }
    } else if (map.id === "valla") {
      // Festoni & palloncini al Parchetto (intorno al tavolone 22..24, 10..11)
      drawBunting(c, 20 * TILE_SIZE - camX, 9.4 * TILE_SIZE - camY, 26.5 * TILE_SIZE - camX, 9.4 * TILE_SIZE - camY, now);
      drawBalloon(c, 21.4 * TILE_SIZE - camX, 9.8 * TILE_SIZE - camY, "#ffd166", now, 0.5);
      drawBalloon(c, 25.5 * TILE_SIZE - camX, 9.8 * TILE_SIZE - camY, "#06d6a0", now, 2.2);

      // Palloncini di festa anche al dehor del Bar Diego
      drawBalloon(c, 6.3 * TILE_SIZE - camX, 23.2 * TILE_SIZE - camY, "#ef476f", now, 1.1);
      drawBalloon(c, 8.6 * TILE_SIZE - camX, 23.2 * TILE_SIZE - camY, "#4cc9f0", now, 2.9);

      // Coriandoli se hai appena acceso la festa al Parchetto
      if (partyConfettiBurst > 0) {
        confetti.forEach((cf) => {
          cf.y += cf.vy * dt;
          if (cf.y > VIEW_H) cf.y = -6;
          c.fillStyle = cf.col;
          c.fillRect(Math.round(cf.x), Math.round(cf.y), 3, 3);
        });
      }
    }
  }

  function renderVisionEffects(c, dt, now) {
    const mode = getVisionMode();
    if (mode === "sober") return;

    // Copia il mondo attuale nel buffer per creare una leggera doppia visione senza sporcare i dialoghi
    ghostCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    ghostCtx.drawImage(canvas, 0, 0);

    if (mode === "drunk") {
      const ox = Math.sin(now / 360) * 5.2;
      const oy = Math.cos(now / 470) * 2.6;

      c.save();
      c.globalAlpha = 0.24;
      c.drawImage(ghostBuf, ox, oy);
      c.globalAlpha = 0.14;
      c.drawImage(ghostBuf, -ox * 0.7, -oy * 0.7);
      c.restore();

      // Alone caldo rosato/ambrato + leggera vignetta da sbornia
      const vig = c.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 70, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.65);
      vig.addColorStop(0, "rgba(255, 190, 90, 0.05)");
      vig.addColorStop(1, "rgba(180, 35, 95, 0.26)");
      c.fillStyle = vig;
      c.fillRect(0, 0, VIEW_W, VIEW_H);

      // Bollicine allegre che salgono
      drunkBubbles.forEach((b) => {
        b.y -= b.vy * dt;
        if (b.y < -10) {
          b.y = VIEW_H + 10;
          b.x = Math.random() * VIEW_W;
        }
        const bx = b.x + Math.sin(now / 340 + b.phase) * 8;
        c.strokeStyle = "rgba(255, 230, 170, 0.35)";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(bx, b.y, b.r, 0, Math.PI * 2);
        c.stroke();
      });
    } else if (mode === "chill") {
      // Effetto sognante + fumo leggero post-canna al Parchetto
      const ox = Math.sin(now / 720) * 3.2;
      const oy = Math.cos(now / 880) * 2.0;

      c.save();
      c.globalAlpha = 0.20;
      c.drawImage(ghostBuf, ox, oy);
      c.restore();

      const tint = c.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 60, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.68);
      tint.addColorStop(0, "rgba(180, 255, 210, 0.07)");
      tint.addColorStop(1, "rgba(24, 110, 82, 0.28)");
      c.fillStyle = tint;
      c.fillRect(0, 0, VIEW_W, VIEW_H);

      // Nuvolette di fumo morbide che salgono piano
      smokePuffs.forEach((p) => {
        p.y -= p.vy * dt;
        if (p.y < -p.r * 2) {
          p.y = VIEW_H + p.r;
          p.x = Math.random() * VIEW_W;
        }
        const px = p.x + Math.sin(now / 700 + p.phase) * 14;
        c.fillStyle = "rgba(235, 245, 240, 0.11)";
        c.beginPath();
        c.arc(px, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      });
    }
  }

  // Aggancio pulito a VISUALS.renderWorldEffects senza toccare game.js o visuals.js
  if (window.VISUALS && typeof VISUALS.renderWorldEffects === "function") {
    const origRenderWorldEffects = VISUALS.renderWorldEffects;
    VISUALS.renderWorldEffects = function (c, map, camX, camY, entities) {
      origRenderWorldEffects.call(this, c, map, camX, camY, entities);

      const now = Date.now();
      const ts = performance.now();
      const dt = Math.min((ts - lastFxTs) / 1000 || 0.016, 0.05);
      lastFxTs = ts;

      syncCanvasVisionClass();

      c.save();
      if (isStormActive()) {
        renderStormOverlay(c, dt, now);
      } else if (isPostGame()) {
        renderPostGamePartyDecor(c, map, camX, camY, dt, now);
      }
      renderVisionEffects(c, dt, now);
      c.restore();
    };
  }

  setInterval(syncCanvasVisionClass, 250);
  document.addEventListener("visibilitychange", syncCanvasVisionClass);

  window.PARTY_SYSTEM = {
    getVisionMode,
    setVisionMode,
    sleepAndWakeUp: () => triggerSleepAndWakeUp(g)
  };
})();