// ==========================================
// EXTRA/BOSS.JS - Preparazione (5 Oggetti Obbligatori) + Boss Finale Bilanciato (4 Fasi)
// Fase 1: Il Pacco all'Ultimo Minuto
// Fase 2: Il Visualizzato Senza Risposta
// Fase 3: La Ragazza che ti Porta Via dagli Amici
// Fase 4: IL DISTRUTTORE DI COMPAGNIE (+ Attacco Compagnia 7/7 & Titoli di Coda)
// ==========================================
(function () {
  if (!window.EXTRA) return;

  // ----------------------------------------
  // 0. PARAMETRI DI BILANCIAMENTO UNICI (Usati sia in partita sia da BOSS_TEST.simulate)
  // ----------------------------------------
  const BOSS_BALANCE = {
    phaseHp: [360, 440, 520, 720],
    hitDmg: [17, 19, 22, 23],
    annihilationDmg: 43,
    phaseHealHp: 30,
    phaseHealSp: 15,
    p2SpDrain: 18,
    p3ShieldHeal: 30,
    campariSp: 45,
    basicDmg: 70,
    basicSp: 10,
    nickDmg: 86,
    nickHeal: 35,
    pippoDmg: 58,
    croseDmg: 52,
    croseMult: 1.40,
    albiDmg: 128,
    faceHeal: 15,
    faceDr: 0.50,
    emaDmg: 100,
    bleedDmg: 30,
    criDmg: 160,
    cassaDmg: 55,
    cassaMult: 1.30,
    cassaCd: 4,
    defendDr: 0.65,
    defendSp: 32,
    defendHp: 25
  };

  // ----------------------------------------
  // 1. HELPER MAPPA & RILEVAMENTO AUTOMATICO
  // ----------------------------------------
  function tileBlocked(map, x, y) {
    if (!map || !map.layout) return true;
    if (y < 0 || y >= map.layout.length) return true;
    if (x < 0 || x >= map.layout[0].length) return true;
    if (typeof isBlocked === "function") return isBlocked(map, x, y);
    return false;
  }

  function getOpenSpots(mapId, minNeighbors = 2) {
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

  function pickClosestSpot(spots, tx, ty) {
    let best = null;
    let bestD = Infinity;
    for (const s of spots) {
      const d = Math.hypot(s.x - tx, s.y - ty);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  const emaMapId =
    MAPS.cucina_ema ? "cucina_ema" :
    MAPS.casa_ema ? "casa_ema" :
    Object.keys(MAPS).find((k) => /ema/i.test(k)) || "valla";

  const casettaRieseMapId =
    MAPS.casetta_riese ? "casetta_riese" :
    Object.keys(MAPS).find((k) => /casetta/i.test(k)) ||
    (MAPS.riese && MAPS.riese.portals
      ? (MAPS.riese.portals.find((p) => p.toMap && p.toMap !== "valla" && p.toMap !== "casa_cri" && MAPS[p.toMap]) || {}).toMap
      : null) ||
    "riese";

  const paleMapId = MAPS.pale_pippo ? "pale_pippo" : "casa_pippo";

  // ----------------------------------------
  // 2. I 5 OGGETTI INDISPENSABILI PER IL BOSS
  // ----------------------------------------
  const PREP_ITEMS = [
    {
      flag: "boss_item_kinder",
      itemId: "boss_kinder_bueno",
      name: "Scorta Kinder Bueno White (x3)",
      short: "Kinder Bueno White",
      where: "Distributore H24 (Vallà)",
      desc: "Cura +135 HP (~60%) a tutta la compagnia in battaglia."
    },
    {
      flag: "boss_item_campari",
      itemId: "boss_campari",
      name: "Campari di Diego (x3)",
      short: "Campari di Diego",
      where: "Bar Diego (Vallà)",
      desc: "Recupera +45 SP di Intesa e +25 HP alla compagnia."
    },
    {
      flag: "boss_item_canna",
      itemId: "boss_canna",
      name: "La Canna della Pale (x2)",
      short: "La Canna",
      where: "Divano della Pale",
      desc: "Libera tutti gli amici rapiti/silenziati, toglie i glitch e ricarica morale."
    },
    {
      flag: "boss_item_the",
      itemId: "boss_the_caldo",
      name: "Thè Caldo di Ema (x2)",
      short: "Thè Caldo di Ema",
      where: "Casa di Ema",
      desc: "Scudo Termico Totale per 1 turno (salva dall'Annientamento!) + cura +50 HP."
    },
    {
      flag: "boss_item_cassa",
      itemId: "boss_cassa_infernale",
      name: "Cassa «Bros Before All»",
      short: "Cassa Infernale",
      where: "Casetta Riese",
      desc: "Riutilizzabile ogni 4 turni: pulisce glitch/evasione e dà +30% danni per 2 turni."
    }
  ];

  PREP_ITEMS.forEach((it) => EXTRA.addItem(it.itemId, it.name, it.desc));

  function hasAllSevenFriends(game) {
    return game.hasFriend("cri") || state.party.length >= 6;
  }

  function countPrepItems() {
    return PREP_ITEMS.reduce((acc, it) => acc + (g.getFlag(it.flag) ? 1 : 0), 0);
  }

  function missingPrepText() {
    return PREP_ITEMS.filter((it) => !g.getFlag(it.flag))
      .map((it) => `${it.short}`)
      .join(" • ");
  }

  // ----------------------------------------
  // 3. REGISTRAZIONE QUEST FINALE NEL RIQUADRO HUD & MENU
  // ----------------------------------------
  EXTRA.registerQuest("boss_finale", (game) => {
    if (!hasAllSevenFriends(game)) return null;

    if (game.getFlag("boss_defeated")) {
      return {
        title: "Vallà è Salva!",
        short: "Distruttore sconfitto! (Fine)",
        details: "Hai battuto il Distruttore di Compagnie e salvato l'amicizia! Puoi continuare a esplorare liberamente o risfidarlo al cancello del Campo Sportivo.",
        done: true,
        priority: 40
      };
    }

    if (!game.getFlag("boss_prep_started")) {
      return {
        title: "Lo Scontro Finale",
        short: "Vai al Cancello del Campo Sportivo",
        details: "La compagnia è al completo (7/7)! Andate al cancello del Campo Sportivo a Sud di Vallà per affrontare chi ha causato il lampo.",
        done: false,
        priority: 40
      };
    }

    const got = countPrepItems();
    if (got < PREP_ITEMS.length) {
      return {
        title: "Preparati per il Boss Finale",
        short: `Raccogli le scorte (${got}/${PREP_ITEMS.length})`,
        details: `Non siete ancora pronti! Recupera tutti i rifornimenti obbligatori: ${missingPrepText()}.`,
        done: false,
        priority: 40
      };
    }

    return {
      title: "Scontro Finale al Campo Sportivo",
      short: "Affronta il Boss al Campo Sportivo!",
      details: "Avete tutti e 5 i rifornimenti! Tornate al cancello del Campo Sportivo a Sud di Vallà per la battaglia finale!",
      done: false,
      priority: 40
    };
  });

  // ----------------------------------------
  // 4. RACCOLTA DEI 5 OGGETTI OBBLIGATORI
  // ----------------------------------------
  function notifyPrepProgress(game, itemTitle, customLines) {
    const tot = countPrepItems();
    const lines = [...customLines];
    if (tot >= PREP_ITEMS.length) {
      EXTRA.playSuccess();
      lines.push("SCORTE AL COMPLETO (5/5)!! Adesso siamo davvero pronti: torniamo al cancello del Campo Sportivo a Sud di Vallà!");
    } else {
      EXTRA.playItem();
      lines.push(`Scorte raccolte: ${tot}/${PREP_ITEMS.length}. Mancano: ${missingPrepText()}.`);
    }
    game.say(itemTitle, lines);
  }

  // --- 4A. KINDER BUENO WHITE (Distributore H24 a Vallà) ---
  (function hookKinderBueno() {
    const dist = EXTRA.getEntity("valla", "distributore_tabacchino");
    if (!dist) return;
    const origInteract = dist.interact;

    dist.interact = (game) => {
      if (hasAllSevenFriends(game) && game.getFlag("boss_prep_started") && !game.getFlag("boss_item_kinder")) {
        game.say("DISTRIBUTORE H24", [
          "Lo schermo del distributore lampeggia «ERRORE SPIRALE B2» proprio davanti alla fila di Kinder Bueno White!",
          "Pippo: «Fermi tutti, ci penso io col menu di servizio...» *BEEP BEEP!* Cri: «...e adesso una pacca chirurgica da 100 kg!» *BAM!!*"
        ], () => {
          game.setFlag("boss_item_kinder", true);
          game.giveItem("boss_kinder_bueno");
          notifyPrepProgress(game, "SCORTA KINDER BUENO WHITE", [
            "*CLUNK! CLUNK! CLUNK!* Cadono 3 pacchi interi di Kinder Bueno White!!",
            "In battaglia cureranno quasi tutta la vita della squadra. (Tranquilli, lasciamo il conto a Diego!)"
          ]);
        });
        return;
      }
      if (typeof origInteract === "function") origInteract(game);
    };
  })();

  // --- 4B. CAMPARI DI DIEGO (Bar Diego a Vallà) ---
  (function hookCampariDiego() {
    const barista = EXTRA.getEntity("bar_valla", "barista");
    if (!barista) return;
    const origInteract = barista.interact;

    if (hasAllSevenFriends(g) && g.getFlag("boss_prep_started") && !g.getFlag("boss_item_campari") && !g.getFlag("boss_defeated")) {
      barista.questMarker = "!";
    }

    barista.interact = (game) => {
      if (hasAllSevenFriends(game) && game.getFlag("boss_prep_started") && !game.getFlag("boss_item_campari")) {
        game.say("DIEGO", [
          "OH RAGAZZI!! Tutti e 7 insieme davanti al bancone, finalmente!!",
          "Ho visto quel cielo viola sopra il Campo Sportivo... se dovete entrare lì dentro vi preparo subito la mia riserva speciale di CAMPARI!"
        ], () => {
          game.ask("DIEGO", "Come ve li preparo i 3 Campari della Finalissima?", [
            {
              text: "Belli carichi, zero ghiaccio!",
              action: () => {
                game.setFlag("boss_item_campari", true);
                game.giveItem("boss_campari");
                EXTRA.patchEntity("bar_valla", "barista", { questMarker: null });
                notifyPrepProgress(game, "CAMPARI DI DIEGO (x3)", [
                  "Diego vi allunga 3 Campari rosso fuoco sigillati da asporto!",
                  "«Un sorso di questi vi ricarica +45 SP di Intesa e +25 HP al volo! In bocca al lupo ragazzi!»"
                ]);
              }
            },
            {
              text: "Con una fettina d'arancia da intenditori",
              action: () => {
                game.setFlag("boss_item_campari", true);
                game.giveItem("boss_campari");
                EXTRA.patchEntity("bar_valla", "barista", { questMarker: null });
                notifyPrepProgress(game, "CAMPARI DI DIEGO (x3)", [
                  "Diego sfodera il coltello da barman e prepara 3 Campari perfetti con fetta d'arancia!",
                  "«Questi vi ridanno +45 SP di Intesa e +25 HP quando lo scontro si fa duro. Spaccatelo!»"
                ]);
              }
            }
          ]);
        });
        return;
      }
      if (typeof origInteract === "function") origInteract(game);
    };
  })();

  // --- 4C. LA CANNA (Cercando nel divano della Pale) ---
  (function setupCannaInPale() {
    const pale = MAPS[paleMapId];
    if (!pale || !pale.layout) return;

const existingCouches = (pale.entities || []).filter((e) => /divan|sofa|chill/i.test(e.id));
    function interactCanna(game) {
      game.say("DIVANO DELLA PALE", [
        "Infili la mano tra i cuscini sfondati del divano della zona chill della Pale...",
        "Pippo: «ASPETTA! Sotto il cuscino a sinistra c'è la riserva d'emergenza che avevo nascosto due mesi fa!!»"
      ], () => {
        game.setFlag("boss_item_canna", true);
        game.giveItem("boss_canna");
        notifyPrepProgress(game, "LA CANNA DELLA PALE (x2)", [
          "Hai recuperato 2 Canne d'emergenza dal divano della Pale!",
          "Perfette in battaglia per sciogliere la tensione, liberare subito gli amici bloccati/silenziati e spazzare via i glitch!"
        ]);
      });
    }

    function drawSparkleCouch(c, sx, sy, now) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 190);
      c.fillStyle = `rgba(6, 214, 160, ${0.22 + pulse * 0.25})`;
      c.beginPath();
      c.arc(sx + 16, sy + 16, 11, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1d1e2c";
      c.fillRect(sx + 8, sy + 11, 16, 10);
      c.fillStyle = "#f4f4f8";
      c.fillRect(sx + 9, sy + 12, 11, 8);
      c.fillStyle = "#06d6a0";
      c.fillRect(sx + 20, sy + 12, 3, 8);
      if (Math.floor(now / 220) % 2 === 0) {
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 22, sy + 5, 2, 6);
        c.fillRect(sx + 20, sy + 7, 6, 2);
      }
    }

    if (existingCouches.length > 0) {
      existingCouches.forEach((couch, idx) => {
        const origInteract = couch.interact;
        const origDraw = couch.draw;
        if (idx === 0) {
          couch.draw = (c, sx, sy, now) => {
            if (typeof origDraw === "function") origDraw(c, sx, sy, now);
            if (state.flags && state.flags.boss_prep_started && !state.flags.boss_item_canna) {
              drawSparkleCouch(c, sx, sy, now);
            }
          };
        }
        couch.interact = (game) => {
          if (hasAllSevenFriends(game) && game.getFlag("boss_prep_started") && !game.getFlag("boss_item_canna")) {
            interactCanna(game);
            return;
          }
          if (typeof origInteract === "function") origInteract(game);
        };
      });
    }else {
      const spots = getOpenSpots(paleMapId, 2);
      const pos = pickClosestSpot(spots, 8, 7) || { x: 7, y: 6 };
      EXTRA.upsertEntity(paleMapId, {
        id: "boss_prop_canna_divano",
        type: "prop",
        x: pos.x,
        y: pos.y,
        hidden: (s) => !s.flags.boss_prep_started || Boolean(s.flags.boss_item_canna) || Boolean(s.flags.boss_defeated),
        draw: drawSparkleCouch,
        interact: interactCanna
      });
    }
  })();

  // --- 4D. THÈ CALDO DI EMA (A Casa di Ema) ---
  (function setupTheCaldoEma() {
    const map = MAPS[emaMapId];
    if (!map || !map.layout) return;

    const spots = getOpenSpots(emaMapId, 2);
    const pos = pickClosestSpot(spots, Math.floor(map.layout[0].length * 0.65), Math.floor(map.layout.length * 0.5))
      || spots[0]
      || { x: 6, y: 4 };

    EXTRA.upsertEntity(emaMapId, {
      id: "boss_prop_the_caldo",
      type: "prop",
      x: pos.x,
      y: pos.y,
      hidden: (s) => !s.flags.boss_prep_started || Boolean(s.flags.boss_item_the) || Boolean(s.flags.boss_defeated),
      draw(c, sx, sy, now) {
        const bob = Math.sin(now / 260) * 1.5;
        c.fillStyle = "rgba(255, 160, 60, 0.28)";
        c.beginPath();
        c.arc(sx + 16, sy + 17 + bob, 11, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 9, sy + 10 + bob, 14, 15);
        c.fillStyle = "#e76f51";
        c.fillRect(sx + 10, sy + 11 + bob, 12, 13);
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 10, sy + 15 + bob, 12, 3);
        c.fillStyle = "#ced4da";
        c.fillRect(sx + 11, sy + 8 + bob, 10, 3);
        const st = (now / 45) % 8;
        c.fillStyle = "rgba(255, 255, 255, 0.8)";
        c.fillRect(sx + 13, sy + 6 - st, 2, 3);
        c.fillRect(sx + 18, sy + 8 - ((st + 4) % 8), 2, 3);
      },
      interact: (game) => {
        game.say("CASA DI EMA", [
          "Ema accende il bollitore al volo: «Dopo essere stato a mollo nella fontana gelida, so bene cosa salva la vita!»",
          "Versa il suo leggendario Thè Caldo bollente in due thermos ermetici mentre Bofur e Neve controllano la scena."
        ], () => {
          game.setFlag("boss_item_the", true);
          game.giveItem("boss_the_caldo");
          notifyPrepProgress(game, "THÈ CALDO DI EMA (x2)", [
            "Hai ottenuto 2 Thermos di Thè Caldo di Ema!",
            "Berlo in battaglia crea uno SCUDO TERMICO TOTALE per un intero turno (ti salva dai colpi mortali del Boss!) e cura +50 HP!"
          ]);
        });
      }
    });
  })();

  // --- 4E. CASSA INFERNALE "BROS BEFORE ALL" (Dentro Casetta Riese) ---
  (function setupCassaRiese() {
    const map = MAPS[casettaRieseMapId];
    if (!map || !map.layout) return;

    const spots = getOpenSpots(casettaRieseMapId, 2).filter(
      (s) => !(casettaRieseMapId === "casetta_riese" && s.x === 6 && s.y === 2)
    );
    const pos = casettaRieseMapId === "casetta_riese"
      ? (pickClosestSpot(spots, 10, 2) || { x: 10, y: 2 })
      : (pickClosestSpot(spots, Math.floor(map.layout[0].length / 2), Math.floor(map.layout.length / 2)) || spots[0] || { x: 5, y: 4 });

    EXTRA.upsertEntity(casettaRieseMapId, {
      id: "boss_prop_cassa_riese",
      type: "prop",
      x: pos.x,
      y: pos.y,
      hidden: (s) => !s.flags.boss_prep_started || Boolean(s.flags.boss_item_cassa) || Boolean(s.flags.boss_defeated),
      draw(c, sx, sy, now) {
        const beat = Math.sin(now / 110) * 1.8;
        c.strokeStyle = "rgba(255, 0, 110, 0.55)";
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(sx + 16, sy + 16, 11 + beat, 0, Math.PI * 2);
        c.stroke();

        c.fillStyle = "#111118";
        c.fillRect(sx + 6, sy + 6, 20, 20);
        c.strokeStyle = "#ffd166";
        c.lineWidth = 1.5;
        c.strokeRect(sx + 6, sy + 6, 20, 20);
        c.fillStyle = "#d90429";
        c.beginPath();
        c.arc(sx + 16, sy + 18, 5 + beat * 0.35, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 12, sy + 9, 8, 3);
      },
      interact: (game) => {
        game.say("CASSA INFERNALE", [
          "Una cassa bluetooth mastodontica posata dentro Casetta Riese! Vibra talmente forte che fa tremare i bicchieri.",
          "Sotto il tasto BASS BOOST c'è inciso «BROS BEFORE ALL — VOLUME 11/10». Per scollegarla senza farla saltare bisogna impostare la frequenza giusta!"
        ], () => {
          game.ask("CASSA INFERNALE", "Quale preset carichi per la colonna sonora dello scontro finale?", [
            {
              text: "Bassi a palla (Hard Techno / Rave)",
              action: () => {
                game.setFlag("boss_item_cassa", true);
                game.giveItem("boss_cassa_infernale");
                notifyPrepProgress(game, "CASSA «BROS BEFORE ALL»", [
                  "*BUM-TZZ-BUM-TZZ!!* La cassa si stacca dalla presa emettendo un'onda d'urto di bassi puri!",
                  "In battaglia potrai usarla ogni 4 turni: spazza via glitch ed evasione e gasa tutta la compagnia (+30% danno per 2 turni)!"
                ]);
              }
            },
            {
              text: "Sigle epiche e inni da stadio a volume massimo",
              action: () => {
                game.setFlag("boss_item_cassa", true);
                game.giveItem("boss_cassa_infernale");
                notifyPrepProgress(game, "CASSA «BROS BEFORE ALL»", [
                  "*BOOOM!!* La cassa si aggancia al Bluetooth e vibra come un subwoofer da festival!",
                  "In battaglia potrai usarla ogni 4 turni: spazza via glitch ed evasione e gasa tutta la compagnia (+30% danno per 2 turni)!"
                ]);
              }
            }
          ]);
        });
      }
    });
  })();

  // ----------------------------------------
  // 5. CANCELLO DEL CAMPO SPORTIVO ("NON SIAMO ANCORA PRONTI" -> BOSS FIGHT)
  // ----------------------------------------
  function handleBossGateInteract(game) {
    if (!hasAllSevenFriends(game)) {
      game.say("CANCELLO DEL CAMPO SPORTIVO", [
        "Il cancello del Campo Sportivo di Vallà è sigillato da scariche elettriche viola!",
        `Siete ancora in ${1 + state.party.length}/7... serve TUTTA la compagnia al completo prima di poterci avvicinare!`
      ]);
      return;
    }

    if (game.getFlag("boss_defeated")) {
      game.ask("CAMPO SPORTIVO DI VALLÀ", "Il cielo è finalmente tornato sereno! Vuoi rigiocare lo Scontro Finale da 4 fasi per la gloria?", [
        {
          text: "Sì, rivoglio la rivincita col Boss!",
          action: () => startBossBattle(game, true)
        },
        {
          text: "No, godiamoci la pace",
          action: () => {}
        },
        {
  text: "🏆 Classifica Boss Run",
  action: () => window.LEADERBOARD && LEADERBOARD.openOverlay("boss_speedrun")
}

        
      ]);
      return;
    }

    const got = countPrepItems();
    if (!game.getFlag("boss_prep_started") || got < PREP_ITEMS.length) {
      if (!game.getFlag("boss_prep_started")) {
        game.setFlag("boss_prep_started", true);
        EXTRA.patchEntity("bar_valla", "barista", { questMarker: "!" });
        EXTRA.playError();
        game.say("CANCELLO DEL CAMPO SPORTIVO", [
          "*CRACK!! BZZZT!!* Dietro il cancello il campo da calcio è squarciato da fulmini viola e da un'aura gigantesca...",
          "Nick: «Fermi tutti... NON SIAMO ANCORA PRONTI! Se entriamo a mani vuote lì dentro ci asfalta in due turni!»"
        ], () => {
          game.say("LA COMPAGNIA", [
            "Pippo: «Ci servono scorte serie prima di aprire il cancello! Servono 5 cose fondamentali:»",
            "1) KINDER BUENO WHITE dal Distributore • 2) CAMPARI da Diego • 3) LA CANNA smarrita in Pale • 4) Il THÈ CALDO di Ema a casa sua • 5) La CASSA INFERNALE a Casetta Riese!",
            "«Appena abbiamo tutti e 5 gli oggetti torniamo qui e sfondiamo quel cancello!»"
          ]);
        });
        return;
      }

      EXTRA.playError();
      game.say("NON SIAMO ANCORA PRONTI!", [
        `Avete recuperato solo ${got} rifornimenti su ${PREP_ITEMS.length}! Senza tutto il kit completo lì dentro non si sopravvive.`,
        `Mancano ancora: ${missingPrepText()}.`
      ]);
      return;
    }

    game.say("CANCELLO DEL CAMPO SPORTIVO", [
      "Tutti e 7 gli amici sono schierati, lo zaino è pieno di Kinder Bueno White, Campari, Canne, Thè Caldo e la Cassa Infernale già ronza!",
      "Dietro le sbarre tre figure oscure si voltano verso di voi mentre il cielo sopra Vallà diventa nero..."
    ], () => {
      game.ask("SCONTRO FINALE", "Siete pronti a entrare nel Campo Sportivo? Sarà una battaglia lunga e durissima!", [
        {
          text: "APRI IL CANCELLO! (BOSS FINALE)",
          action: () => startBossBattle(game, false)
        },
        {
          text: "Aspetta un secondo",
          action: () => game.say("CRI", ["Quando vuoi Nick, siamo carichi a pallettoni!"])
        }
      ]);
    });
  }

  (function hookBossGate() {
    const valla = MAPS.valla;
    if (!valla) return;

    const gateEntities = (valla.entities || []).filter((e) =>
      /cancello|boss|campo_sportivo_gate/i.test(e.id)
    );

    function drawBossGateAura(c, sx, sy, now) {
      if (!state.party || state.party.length < 6 || (state.flags && state.flags.boss_defeated)) return;
      const pulse = 0.5 + 0.5 * Math.sin(now / 150);
      c.fillStyle = `rgba(157, 78, 221, ${0.24 + pulse * 0.24})`;
      c.beginPath();
      c.arc(sx + 16, sy + 16, 18 + pulse * 6, 0, Math.PI * 2);
      c.fill();

      if (Math.floor(now / 180) % 3 === 0) {
        c.strokeStyle = "#ffd166";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(sx + 10, sy - 6);
        c.lineTo(sx + 18, sy + 8);
        c.lineTo(sx + 12, sy + 16);
        c.lineTo(sx + 22, sy + 28);
        c.stroke();
      }

      if (!dialogue.active && !transition.active) {
        const ready = countPrepItems() >= PREP_ITEMS.length;
        const bx = sx + 6;
        const by = sy - 16 + Math.round(Math.sin(now / 220) * 2);
        c.fillStyle = ready ? "#d90429" : "#ffd166";
        c.fillRect(bx, by, 20, 13);
        c.strokeStyle = "#1d1e2c";
        c.lineWidth = 1.5;
        c.strokeRect(bx, by, 20, 13);
        c.fillStyle = ready ? "#ffffff" : "#1d1e2c";
        c.font = "bold 10px monospace";
        c.textAlign = "center";
        c.fillText("!", bx + 10, by + 10);
      }
    }

    if (gateEntities.length > 0) {
      gateEntities.forEach((ge, idx) => {
        const origDraw = ge.draw;
        ge.interact = handleBossGateInteract;
        if (idx === 0) {
          ge.draw = (c, sx, sy, now) => {
            if (typeof origDraw === "function") origDraw(c, sx, sy, now);
            drawBossGateAura(c, sx, sy, now);
          };
        }
      });
    } else {
      const rows = valla.layout.length;
      EXTRA.upsertEntity("valla", {
        id: "cancello_finale",
        type: "prop",
        x: 16,
        y: Math.min(rows - 2, 31),
        draw: drawBossGateAura,
        interact: handleBossGateInteract
      });
    }
  })();

  // ----------------------------------------
  // 6. MOTORE BATTAGLIA FINALE (4 FASI — TURNI TATTICI + BULLET-HELL UNDERTALE)
  // ----------------------------------------
  function startBossBattle(game, isRematch = false, debugOpts = null) {
    if (typeof initAudio === "function") initAudio();
    if (typeof dialogue !== "undefined") dialogue.active = false;

    const overlay = EXTRA.createOverlay("bossFinalBattle", 30);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    let closed = false;
    let lastTs = performance.now();
let battleStartMs = performance.now();
let finalElapsedSec = null;
let totalTurns = 0
    let totalDodgedWaves = 0;

    // Input standard (via latch overlay) + tasti extra PC (Esc, Backspace)
    const extraKeys = { back: false, confirm: false };

    let lastInputWasTouch = false;

    function onAnyPointerDown(e) {
      if (closed) return;
      lastInputWasTouch = e.pointerType === "touch";
    }
    window.addEventListener("pointerdown", onAnyPointerDown, true);

  function onBattleKeyDown(e) {
  if (closed || window.LEADERBOARD_TYPING) return;
      lastInputWasTouch = false;
      if (e.code === "Escape" || e.code === "Backspace") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) extraKeys.back = true;
      }
    }
    window.addEventListener("keydown", onBattleKeyDown, true);

    function cleanupListeners() {
      window.removeEventListener("keydown", onBattleKeyDown, true);
      window.removeEventListener("pointerdown", onAnyPointerDown, true);
    }

    function justPressed(k) {
      return overlay.justPressed(k);
    }

    function pressedConfirm() {
      return justPressed("a") || extraKeys.confirm;
    }

    function pressedBack() {
      return justPressed("b") || extraKeys.back;
    }

    // --- DEFINIZIONE DELLE 4 FASI ---
    const PHASES = [
      {
        num: 1,
        name: "IL PACCO ALL'ULTIMO MINUTO",
        shortName: "IL PACCO",
        maxHp: BOSS_BALANCE.phaseHp[0],
        accent: "#ff9f1c",
        bgTop: "#1c1329",
        bgBot: "#3c1f3a",
        introLines: [
          "FASE 1/4 — IL PACCO ALL'ULTIMO MINUTO appare in mezzo al campo!",
          "«Raga stasera pacco, ho mal di testa... passo dopo giuro!»",
          "ATTENZIONE: è evasivo! Usa CROSE (GPS) o PIPPO (Fumo) per fargli abbassare la guardia!"
        ],
        taunts: [
          "«Raga scusate, mi sono addormentato sul divano...»",
          "«Arrivo tra 5 minuti!» (è ancora in pigiama)",
          "«Stasera proprio non riesco, facciamo la prossima!»",
          "«Ho la batteria al 2%, ciao!»"
        ],
        defeatLines: [
          "IL PACCO ALL'ULTIMO MINUTO barcolla: «Ok ok, stavolta esco davvero...»",
          "Ma dalle macerie del suo telefono si alza un silenzio gelido... due SPUNTE BLU giganti squarciano il cielo!"
        ]
      },
      {
        num: 2,
        name: "IL VISUALIZZATO SENZA RISPOSTA",
        shortName: "VISUALIZZATO",
        maxHp: BOSS_BALANCE.phaseHp[1],
        accent: "#3a86ff",
        bgTop: "#0a1128",
        bgBot: "#12264f",
        introLines: [
          "FASE 2/4 — IL VISUALIZZATO SENZA RISPOSTA scende sul centrocampo!",
          "«✓✓ Visualizzato alle 18:42... ... ...»",
          "ATTENZIONE: prosciuga l'Intesa (SP) e SILENZIA gli amici! Sfrutta DIFESA & CARICA, CAMPARI e LA CANNA!"
        ],
        taunts: [
          "«✓✓ Visualizzato 3 ore fa...»",
          "«Sta scrivendo...» ...e poi sparisce per sempre!",
          "«Online fino a 1 minuto fa... silenzio tombale!»",
          "«Ultimo accesso: nascosto.»"
        ],
        defeatLines: [
          "Le due spunte blu esplodono in mille pixel!!",
          "Ma un profumo sospetto e una notifica di 14 messaggi di fila invadono lo stadio... arriva il terzo incubo!"
        ]
      },
      {
        num: 3,
        name: "LA RAGAZZA CHE TI PORTA VIA DAGLI AMICI",
        shortName: "LA RAGAZZA",
        maxHp: BOSS_BALANCE.phaseHp[2],
        accent: "#ff006e",
        bgTop: "#240a1d",
        bgBot: "#4d1038",
        introLines: [
          "FASE 3/4 — LA RAGAZZA CHE TI PORTA VIA DAGLI AMICI blocca la compagnia!",
          "«Amore sabato sera c'è cena dai miei, disdici pure coi tuoi soliti amici!»",
          "ATTENZIONE: alza lo SCUDO GELOSIA e RAPISCE gli amici! Solo EMA spacca lo scudo (oppure ALBI lo ignora)!"
        ],
        taunts: [
          "«Ma con me non ci stai mai! Restiamo sul divano!»",
          "«Ti ho mandato un vocale da 8 minuti, ascoltalo TUTTO!»",
          "«Dobbiamo parlare... proprio adesso che dovevate uscire!»",
          "«Scegli: o il calcetto coi ragazzi o l'IKEA con me!»"
        ],
        defeatLines: [
          "LA RAGAZZA arretra stordita: «E va bene, uscite pure coi vostri amici...!»",
          "Il cielo si spacca in due: i tre incubi si FONDONO nei fulmini viola dell'intro!!"
        ]
      },
      {
        num: 4,
        name: "IL DISTRUTTORE DI COMPAGNIE",
        shortName: "IL DISTRUTTORE",
        maxHp: BOSS_BALANCE.phaseHp[3],
        accent: "#9d4edd",
        bgTop: "#090412",
        bgBot: "#240046",
        introLines: [
          "FASE FINALE 4/4 — IL DISTRUTTORE DI COMPAGNIE emerge dall'abisso viola!!",
          "«IO SONO LA FINE DI OGNI GRUPPO! VI SEPARERÒ PER SEMPRE!!»",
          "USA TUTTI E 7: CRI rompe il Ferro • ALBI lo ignora • PIPPO/CASSA puliscono Glitch • THÈ/FACE/DIFESA parano la Carica!"
        ],
        taunts: [
          "«Il parchetto resterà vuoto per sempre!!»",
          "«Nessuna compagnia sopravvive al tempo che passa!!»",
          "«SISTEMA CORROTTO! I VOSTRI RICORDI VERRANNO ARCHIVIATI!»",
          "«SENTITE IL PESO DELL'OBLIO!!»"
        ],
        defeatLines: [
          "IL DISTRUTTORE DI COMPAGNIE si sgretola sotto l'ATTACCO COMPAGNIA 7/7!!",
          "I fulmini viola si dissolvono all'istante e il cielo sopra Vallà torna azzurro!"
        ]
      }
    ];

    // --- 7 ABILITÀ UNICHE (1 PER CIASCUN AMICO) ---
    const SKILLS = [
      {
        id: "nick",
        friend: "NICK",
        name: "Carica del Capitano",
        cost: 18,
        desc: "Colpo sicuro (86 danni, mai schivato) + cura +35 HP alla compagnia!",
        color: "#3a86ff"
      },
      {
        id: "pippo",
        friend: "PIPPO",
        name: "Cortina & Debug",
        cost: 18,
        desc: "58 danni, toglie Glitch/Evasione, libera 1 amico e rallenta i colpi (2T)!",
        color: "#06d6a0"
      },
      {
        id: "crose",
        friend: "CROSE",
        name: "Scansione GPS",
        cost: 16,
        desc: "52 danni, toglie Evasione e applica Punto Debole (+40% danni per 3T)!",
        color: "#ffd166"
      },
      {
        id: "albi",
        friend: "ALBI",
        name: "Taglio Anime",
        cost: 26,
        desc: "128 danni (barra critico) che IGNORANO del tutto Scudo Gelosia e Ferro!",
        color: "#e63946"
      },
      {
        id: "face",
        friend: "FACE",
        name: "Drop Corazzato",
        cost: 22,
        desc: "-50% danni subiti e +10% velocità in arena per 2 turni + cura +15 HP!",
        color: "#f4a261"
      },
      {
        id: "ema",
        friend: "EMA",
        name: "Assalto Bofur & Neve",
        cost: 22,
        desc: "100 danni sicuri, SPACCA Scudo Gelosia + 30 danni/turno dai cani (2T)!",
        color: "#90e0ef"
      },
      {
        id: "cri",
        friend: "CRI",
        name: "100 KG + Boxe",
        cost: 32,
        desc: "160 danni (barra critico) + SFONDA Ferro! (Richiede 1 turno di recupero)",
        color: "#d90429"
      }
    ];

    // --- STATO DELLA BATTAGLIA ---
    const party = {
      hp: 250,
      maxHp: 250,
      sp: 100,
      maxSp: 100,
      defending: false,
      markTurns: 0,      // Crose GPS (+40% dmg, no evade)
      armorTurns: 0,     // Face (-50% dmg, +10% speed)
      smokeTurns: 0,     // Pippo (-35% bullet speed)
      teaShield: false,
      bassBuffTurns: 0,  // Cassa (+30% dmg)
      cassaCd: 0,
      criCd: 0,          // Recupero 1 turno dopo Cri
      silenced: [],
      glitchTurns: 0,
      glitchInvert: false,
      glitchHideHp: false
    };

    const bag = {
      kinder: 3,
      campari: 3,
      canna: 2,
      the: 2
    };

    let phaseCheckpoint = {
      hp: party.hp,
      sp: party.sp,
      cassaCd: party.cassaCd,
      bag: { ...bag }
    };

    const boss = {
      phaseIdx: 0,
      hp: PHASES[0].maxHp,
      maxHp: PHASES[0].maxHp,
      turnInPhase: 0,
      evasive: false,
      jealousShield: false,
      ironBarrier: false,
      chargeState: 0,    // 0 = fermo, 1 = carica (turno per prepararsi!), 2 = spara ORA!
      bleedTurns: 0,     // Bofur & Neve DoT
      hurtTimer: 0
    };

    let bState = "intro";
    let bTime = 0;
    let menuIdx = 0;
    let subIdx = 0;
    let skillScroll = 0;
    let lastDodgeAttr = false;
    let gameoverIdx = 0;

    function ensureSkillVisible() {
      const maxScroll = Math.max(0, SKILLS.length + 1 - 4);
      if (subIdx < skillScroll) skillScroll = subIdx;
      else if (subIdx >= skillScroll + 4) skillScroll = subIdx - 3;
      skillScroll = Math.max(0, Math.min(maxScroll, skillScroll));
    }
    let msgQueue = [];
    let msgAfter = null;
    let shakeTimer = 0;
    let flashTimer = 0;
    let flashColor = "#ffffff";
    let floatingNums = [];

    const timing = {
      cursor: 0,
      dir: 1,
      speed: 1.5,
      zoneCenter: 0.5,
      zoneHalf: 0.11,
      label: "COLPO DI SQUADRA",
      history: [],
      onResolve: null
    };

    const ult = {
      step: 0,
      timer: 0,
      played: false,
      members: [
        { name: "PIPPO", move: "Debug Finale & Cortina!", col: "#06d6a0" },
        { name: "CROSE", move: "Aggancio GPS 100% Critico!", col: "#ffd166" },
        { name: "ALBI", move: "Taglio Anime Assoluto!", col: "#e63946" },
        { name: "FACE", move: "Drop Definitivo di Vedelago!", col: "#f4a261" },
        { name: "EMA", move: "Carica Bofur & Neve!", col: "#90e0ef" },
        { name: "CRI", move: "Diretto da 100 KG!!", col: "#d90429" },
        { name: "NICK & TUTTI (7/7)", move: "AMICIZIA INDISTRUTTIBILE!!", col: "#ffffff" }
      ]
    };

    const ARENA = { x: 162, y: 122, w: 156, h: 112 };
    const dodge = {
      px: ARENA.x + ARENA.w / 2,
      py: ARENA.y + ARENA.h / 2,
      timeLeft: 10.0,
      maxTime: 10.0,
      invuln: 0,
      hitsTaken: 0,
      pattern: "pacco_rain",
      spawnT: 0,
      laserT: 0,
      waveStep: 0,
      subT: 0,
      bullets: [],
      lasers: [],
      banner: ""
    };

    let creditsY = H + 20;

    // --- HELPER BADGE "★ CONTRASTA!" ---
    function getSkillCounterTag(skId) {
      if (skId === "pippo") {
        if (party.glitchInvert || party.glitchHideHp) return "★ GLITCH!";
        if (party.silenced.length > 0) return "★ LIBERA!";
        if (boss.evasive) return "★ ANTI-EVAS.";
      } else if (skId === "crose") {
        if (boss.evasive) return "★ ANTI-EVAS.";
      } else if (skId === "albi") {
        if (boss.ironBarrier || boss.jealousShield) return "★ BUCASCUDO!";
      } else if (skId === "face") {
        if (boss.chargeState === 1) return "★ PARA CARICA!";
      } else if (skId === "ema") {
        if (boss.jealousShield) return "★ ROMPE SCUDO!";
      } else if (skId === "cri") {
        if (boss.ironBarrier) return "★ SFONDA FERRO!";
      }
      return null;
    }

    function getBagCounterTag(idx) {
      if (idx === 2 && bag.canna > 0 && (party.silenced.length > 0 || party.glitchInvert || party.glitchHideHp)) {
        return "★ CONTRASTA!";
      }
      if (idx === 3 && bag.the > 0 && boss.chargeState === 1) {
        return "★ SALVA-VITA!";
      }
      if (idx === 4 && party.cassaCd === 0 && (party.glitchInvert || party.glitchHideHp)) {
        return "★ GLITCH!";
      }
      return null;
    }

    function hasAnySkillCounter() {
      return SKILLS.some((sk) => {
        if (party.silenced.includes(sk.id)) return false;
        if (sk.id === "cri" && party.criCd > 0) return false;
        if (party.sp < sk.cost) return false;
        return Boolean(getSkillCounterTag(sk.id));
      });
    }

    function hasAnyBagCounter() {
      for (let i = 0; i < 5; i++) {
        if (getBagCounterTag(i)) return true;
      }
      return false;
    }

    function spawnFloat(text, color = "#ffd166", x = W / 2, y = 78) {
      floatingNums.push({ x, y, text, color, life: 1.15 });
    }

    function queueMsgs(lines, afterFn = null) {
      msgQueue = [...lines];
      msgAfter = afterFn;
      bState = "msg";
      bTime = 0;
    }

    function savePhaseCheckpoint() {
      phaseCheckpoint = {
        hp: party.hp,
        sp: party.sp,
        cassaCd: party.cassaCd,
        bag: { ...bag }
      };
    }

    function restorePhaseCheckpoint() {
      party.hp = phaseCheckpoint.hp;
      party.sp = phaseCheckpoint.sp;
      party.cassaCd = phaseCheckpoint.cassaCd;
      bag.kinder = phaseCheckpoint.bag.kinder;
      bag.campari = phaseCheckpoint.bag.campari;
      bag.canna = phaseCheckpoint.bag.canna;
      bag.the = phaseCheckpoint.bag.the;
    }

    // mode: "fresh" | "next" | "retry" | "debug"
    function initPhase(idx, mode = "next") {
      boss.phaseIdx = idx;
      const p = PHASES[idx];
      boss.hp = p.maxHp;
      boss.maxHp = p.maxHp;
      boss.turnInPhase = 0;
      boss.evasive = idx === 0;
      boss.jealousShield = idx === 2;
      boss.ironBarrier = false;
      boss.chargeState = 0;
      boss.bleedTurns = 0;
      boss.hurtTimer = 0;
      ult.played = false;

      party.silenced = [];
      party.glitchTurns = 0;
      party.glitchInvert = false;
      party.glitchHideHp = false;
      party.defending = false;
      party.teaShield = false;
      party.smokeTurns = 0;
      party.markTurns = 0;
      party.armorTurns = 0;
      party.bassBuffTurns = 0;
      party.criCd = 0;

      if (mode === "fresh") {
        battleStartMs = performance.now();
finalElapsedSec = null;

        bag.kinder = 3;
        bag.campari = 3;
        bag.canna = 2;
        bag.the = 2;
        party.hp = party.maxHp;
        party.sp = party.maxSp;
        party.cassaCd = 0;
        savePhaseCheckpoint();
      } else if (mode === "retry") {
        restorePhaseCheckpoint();
      } else if (mode === "debug") {
        savePhaseCheckpoint();
      } else {
        if (idx > 0) {
          party.hp = Math.min(party.maxHp, party.hp + BOSS_BALANCE.phaseHealHp);
          party.sp = Math.min(party.maxSp, party.sp + BOSS_BALANCE.phaseHealSp);
        }
        savePhaseCheckpoint();
      }

      bState = "intro";
      bTime = 0;
      EXTRA.playJingle([220, 262, 330, 440], 0.08, "sawtooth", 0.045);
    }

    function canUseUltimate() {
      return boss.phaseIdx === 3 && boss.hp <= Math.ceil(boss.maxHp * 0.14);
    }

    function startTimingBar(label, speed, zoneHalf, onResolve) {
      timing.label = label;
      timing.cursor = 0.05;
      timing.dir = 1;
      timing.speed = speed;
      timing.zoneCenter = 0.35 + Math.random() * 0.3;
      timing.zoneHalf = zoneHalf;
      timing.history = [];
      timing.onResolve = onResolve;
      bState = "timing";
      bTime = 0;
    }

    function dealDamageToBoss(rawDmg, opts = {}) {
      let dmg = rawDmg;
      const notes = [];

      if (boss.evasive && !opts.ignoreEvade && party.markTurns === 0) {
        if (Math.random() < 0.65) {
          EXTRA.playError();
          spawnFloat("SCHIVATO!", "#ff9f1c");
          return {
            dmg: 0,
            missed: true,
            notes: ["Il Pacco ha schivato all'ultimo secondo! Usa CROSE (GPS) o PIPPO (Fumo) per bloccarlo!"]
          };
        }
      }

      if (party.markTurns > 0) {
        dmg = Math.round(dmg * BOSS_BALANCE.croseMult);
      }

      if (party.bassBuffTurns > 0) {
        dmg = Math.round(dmg * BOSS_BALANCE.cassaMult);
      }

      if (boss.jealousShield) {
        if (opts.breaksJealous) {
          boss.jealousShield = false;
          notes.push("SCUDO GELOSIA FRANTUMATO DA EMA!!");
        } else if (opts.ignoreShields) {
          notes.push("Taglio Anime trapassa lo Scudo Gelosia!");
        } else {
          dmg = Math.round(dmg * 0.35);
          notes.push("Lo Scudo Gelosia assorbe quasi tutto! Usa EMA per romperlo o ALBI per bucarlo!");
        }
      }

      if (boss.ironBarrier) {
        if (opts.breaksIron) {
          boss.ironBarrier = false;
          notes.push("BARRIERA DI FERRO SFONDATA DA CRI!!");
        } else if (opts.ignoreShields) {
          notes.push("Taglio Anime trapassa la Barriera di Ferro!");
        } else {
          dmg = Math.round(dmg * 0.25);
          notes.push("La Barriera di Ferro respinge il colpo! Usa CRI (100 KG) o ALBI!");
        }
      }

      dmg = Math.max(8, dmg);
      boss.hp = Math.max(0, boss.hp - dmg);
      boss.hurtTimer = 0.45;
      shakeTimer = 0.25;
      flashColor = opts.crit ? "#ffd166" : "#ffffff";
      flashTimer = 0.14;
      spawnFloat(opts.crit ? `CRIT -${dmg}!` : `-${dmg}`, opts.crit ? "#ffd166" : "#ff4d6d");
      EXTRA.playJingle(opts.crit ? [587, 880, 1175] : [440, 330], 0.045, "square", 0.048);

      return { dmg, missed: false, notes };
    }

    function endPlayerTurn() {
      if (boss.hp <= 0) {
        handlePhaseDefeated();
        return;
      }

      // Tick cooldowns e buff offensivi
      if (party.cassaCd > 0) party.cassaCd--;
      if (party.criCd > 0) party.criCd--;
      if (party.bassBuffTurns > 0) party.bassBuffTurns--;
      if (party.markTurns > 0) party.markTurns--;

      boss.turnInPhase++;
      const pIdx = boss.phaseIdx;
      const preLines = [];
      const pMeta = PHASES[pIdx];

      if (Math.random() < 0.5) {
        preLines.push(pMeta.taunts[Math.floor(Math.random() * pMeta.taunts.length)]);
      }

      if (pIdx === 0) {
        if (!boss.evasive && boss.turnInPhase % 2 === 0 && party.markTurns === 0) {
          boss.evasive = true;
          preLines.push("Il Pacco inventa una nuova scusa e torna EVASIVO!");
        }
      } else if (pIdx === 1) {
        const spDrain = BOSS_BALANCE.p2SpDrain;
        party.sp = Math.max(0, party.sp - spDrain);
        preLines.push(`IL VISUALIZZATO ti lascia in silenzio: -${spDrain} SP di Intesa!`);
        if (boss.turnInPhase % 2 === 1 && party.silenced.length < 2) {
          const pool = ["pippo", "crose", "albi", "face", "ema", "cri"].filter((id) => !party.silenced.includes(id));
          if (pool.length > 0) {
            const pick = pool[Math.floor(Math.random() * pool.length)];
            party.silenced.push(pick);
            const sk = SKILLS.find((s) => s.id === pick);
            preLines.push(`${sk.friend} è stato SILENZIATO dal Visualizzato! (Usa LA CANNA o PIPPO!)`);
          }
        }
      } else if (pIdx === 2) {
        if (boss.turnInPhase % 2 === 1 && party.silenced.length < 2) {
          const pool = ["cri", "albi", "face", "crose", "ema", "pippo"].filter((id) => !party.silenced.includes(id));
          if (pool.length > 0) {
            const pick = pool[Math.floor(Math.random() * pool.length)];
            party.silenced.push(pick);
            const sk = SKILLS.find((s) => s.id === pick);
            preLines.push(`LA RAGAZZA trascina via ${sk.friend} a una «Cena dai Suoceri»! (Libera con LA CANNA!)`);
          }
        }
        if (!boss.jealousShield && boss.turnInPhase % 3 === 0) {
          boss.jealousShield = true;
          boss.hp = Math.min(boss.maxHp, boss.hp + BOSS_BALANCE.p3ShieldHeal);
          preLines.push(`La Ragazza alza lo SCUDO GELOSIA e recupera +${BOSS_BALANCE.p3ShieldHeal} HP!`);
        }
      } else if (pIdx === 3) {
        // Annientamento corretto in 2 tempi: se chargeState era 1 (avviso già dato il turno scorso), spara ORA!
        if (boss.chargeState === 1) {
          boss.chargeState = 2;
          preLines.push("⚠ IL DISTRUTTORE SCATENA L'ANNIENTAMENTO TOTALE!! REGGETE L'URTO!!");
        } else if (boss.turnInPhase % 3 === 0) {
          boss.chargeState = 1;
          preLines.push("⚠ PERICOLO ESTREMO: IL DISTRUTTORE STA CARICANDO L'ANNIENTAMENTO PER IL PROSSIMO TURNO! (Nel tuo turno prepara THÈ CALDO, FACE o DIFESA!)");
        } else if (boss.turnInPhase % 3 === 1 && !boss.ironBarrier) {
          boss.ironBarrier = true;
          preLines.push("Il Distruttore erige una BARRIERA DI FERRO! (Serve CRI 100 KG o ALBI!)");
        } else if (boss.turnInPhase % 3 === 2) {
          party.glitchTurns = 2;
          party.glitchInvert = true;
          party.glitchHideHp = true;
          preLines.push("GLITCH DI SISTEMA!! Comandi invertiti nella schivata! (Ripulisci con PIPPO, LA CANNA o CASSA!)");
        }
      }

      if (preLines.length > 0) {
        queueMsgs(preLines, () => startBossDodgeTurn());
      } else {
        startBossDodgeTurn();
      }
    }

    function handlePhaseDefeated() {
      const pMeta = PHASES[boss.phaseIdx];
      if (boss.phaseIdx < PHASES.length - 1) {
        EXTRA.playSuccess();
        queueMsgs(pMeta.defeatLines, () => {
          initPhase(boss.phaseIdx + 1, "next");
        });
      } else if (!ult.played) {
        // Anche se un colpo critico (es. Cri) azzera il Boss, parte sempre il colpo finale 7/7!
        boss.hp = 1;
        ult.played = true;
        EXTRA.playJingle([392, 494, 587, 784], 0.07, "triangle", 0.05);
        queueMsgs([
          "IL DISTRUTTORE barcolla allo stremo!! Tutti e 7 scattano all'unisono per il colpo di grazia: ★ ATTACCO COMPAGNIA 7/7!!"
        ], () => {
          ult.step = 0;
          ult.timer = 0.72;
          bState = "ultimate";
          bTime = 0;
          EXTRA.playJingle([440, 554, 659, 880], 0.07, "square", 0.05);
        });
         } else {
      EXTRA.playSuccess();
      finalElapsedSec = Math.max(1, Math.round((performance.now() - battleStartMs) / 1000));
      if (!debugOpts) {
        const prevBest = Number(game.getFlag("boss_best_time_sec") || 0);
        if (prevBest <= 0 || finalElapsedSec < prevBest) {
          game.setFlag("boss_best_time_sec", finalElapsedSec);
        }
      }
      queueMsgs(pMeta.defeatLines, () => {
        creditsY = H + 24;
        bState = "credits";
        bTime = 0;
        EXTRA.playJingle([523, 659, 784, 1046, 784, 1046], 0.11, "triangle", 0.055);
        if (!debugOpts && window.LEADERBOARD) {
          LEADERBOARD.submit("boss_speedrun", finalElapsedSec);
        }
      });
    }


    }

    // --- AVVIO TURNO BULLET-HELL DEL BOSS (Durate originali mantenute!) ---
    function startBossDodgeTurn() {
      dodge.px = ARENA.x + ARENA.w / 2;
      dodge.py = ARENA.y + ARENA.h / 2;
      dodge.invuln = 0;
      dodge.hitsTaken = 0;
      dodge.bullets = [];
      dodge.lasers = [];
      dodge.spawnT = 0.22;
      dodge.laserT = 0.50;
      dodge.waveStep = 0;
      dodge.subT = 0;

      const pIdx = boss.phaseIdx;
      const t = boss.turnInPhase;

      if (pIdx === 0) {
        const pats = ["pacco_rain", "pacco_lightning", "pacco_aimed"];
        dodge.pattern = pats[t % pats.length];
        dodge.maxTime = 9.5;
        dodge.banner = "SCHIVA LE SCUSE DEL PACCO!";
      } else if (pIdx === 1) {
        const pats = ["vis_bounce", "vis_walls", "vis_spiral"];
        dodge.pattern = pats[t % pats.length];
        dodge.maxTime = 10.8;
        dodge.banner = "SCHIVA LE SPUNTE BLU!";
      } else if (pIdx === 2) {
        const pats = ["gf_audio", "gf_bags", "gf_talk"];
        dodge.pattern = pats[t % pats.length];
        dodge.maxTime = 11.5;
        dodge.banner = "SCHIVA VOCALI E BORSE SHOPPING!";
      } else {
        if (boss.chargeState === 2) {
          dodge.pattern = "final_annihilation";
          dodge.maxTime = 12.5;
          dodge.banner = "⚠ ANNIENTAMENTO TOTALE!!";
        } else if (party.glitchInvert) {
          dodge.pattern = "final_glitch_storm";
          dodge.maxTime = 11.5;
          dodge.banner = "⚠ COMANDI INVERTITI! SCHIVA I FULMINI!";
        } else {
          const pats = ["final_biomes", "final_cross", "final_chaos"];
          dodge.pattern = pats[t % pats.length];
          dodge.maxTime = 12.2;
          dodge.banner = "SOPRAVVIVI ALLA FURIA DEL DISTRUTTORE!";
        }
      }

      dodge.timeLeft = dodge.maxTime;
      bState = "dodge";
      bTime = 0;
    }

    function hitPlayerInArena(baseDmg) {
      if (dodge.invuln > 0) return;

      if (party.teaShield) {
        dodge.invuln = 0.55;
        playBeep(780, 0.06, "triangle", 0.04);
        spawnFloat("SCUDO THÈ!", "#06d6a0", dodge.px, dodge.py - 12);
        return;
      }

      let dmg = baseDmg;
      if (party.defending) dmg = Math.round(dmg * (1 - BOSS_BALANCE.defendDr));
      if (party.armorTurns > 0) dmg = Math.round(dmg * (1 - BOSS_BALANCE.faceDr));
      dmg = Math.max(5, dmg);

      party.hp = Math.max(0, party.hp - dmg);
      dodge.invuln = 0.68;
      dodge.hitsTaken++;
      shakeTimer = 0.25;
      flashColor = "#ef476f";
      flashTimer = 0.16;
      EXTRA.playError();
      spawnFloat(`-${dmg}`, "#ef476f", dodge.px, dodge.py - 12);

      if (party.hp <= 0) {
        gameoverIdx = 0;
        bState = "gameover";
        bTime = 0;
      }
    }

    function endBossDodgeTurn() {
      totalTurns++;
      totalDodgedWaves++;
      const endNotes = [];

      // Bofur & Neve (Ema) continuano a mordere il Boss!
      if (boss.bleedTurns > 0 && boss.hp > 0) {
        const bDmg = BOSS_BALANCE.bleedDmg;
        boss.hp = Math.max(0, boss.hp - bDmg);
        boss.bleedTurns--;
        boss.hurtTimer = 0.3;
        spawnFloat(`BAU -${bDmg}!`, "#90e0ef");
        endNotes.push(`Bofur & Neve continuano a disturbare il Boss: -${bDmg} HP!`);
      }

      if (dodge.hitsTaken === 0) {
        party.sp = Math.min(party.maxSp, party.sp + 12);
        endNotes.push("SCHIVATA PERFETTA (0 danni)!! +12 SP di Intesa!");
      } else {
        party.sp = Math.min(party.maxSp, party.sp + 6);
      }

      if (boss.chargeState === 2) {
        boss.chargeState = 0;
      }
      party.defending = false;
      party.teaShield = false;
if (party.glitchTurns > 0) {
        party.glitchTurns--;
        if (party.glitchTurns === 0) {
          party.glitchInvert = false;
          party.glitchHideHp = false;
        }
      } else {
        party.glitchInvert = false;
        party.glitchHideHp = false;
      }
      if (party.armorTurns > 0) party.armorTurns--;
      if (party.smokeTurns > 0) party.smokeTurns--;

      if (boss.hp <= 0) {
        handlePhaseDefeated();
        return;
      }

      if (endNotes.length > 0) {
        queueMsgs(endNotes, () => {
          bState = "menu";
          bTime = 0;
        });
      } else {
        bState = "menu";
        bTime = 0;
      }
    }

    function spawnLightning(vertical, pos, warn = 0.68, active = 0.22, w = 13, dmg = 26) {
      const clamped = vertical
        ? Math.max(ARENA.x + 12, Math.min(ARENA.x + ARENA.w - 12, pos))
        : Math.max(ARENA.y + 12, Math.min(ARENA.y + ARENA.h - 12, pos));
      dodge.lasers.push({ vertical, pos: clamped, warn, maxWarn: warn, active, w, dmg });
      playBeep(520, 0.04, "triangle", 0.03);
    }

    // --- SPAWN PATTERN BULLET-HELL (Danni calibrati da BOSS_BALANCE) ---
    function updateDodgePattern(dt) {
      const spdMul = party.smokeTurns > 0 ? 0.65 : 1.0;
      const d1 = BOSS_BALANCE.hitDmg[0];
      const d2 = BOSS_BALANCE.hitDmg[1];
      const d3 = BOSS_BALANCE.hitDmg[2];
      const d4 = BOSS_BALANCE.hitDmg[3];
      const dAnn = BOSS_BALANCE.annihilationDmg;

      dodge.spawnT -= dt;
      dodge.subT += dt;

      const pat = dodge.pattern;
      if (dodge.spawnT <= 0) {
        if (pat === "pacco_rain") {
          dodge.spawnT = 0.42;
          const bx = ARENA.x + 12 + Math.random() * (ARENA.w - 24);
          dodge.bullets.push({
            x: bx, y: ARENA.y - 6,
            vx: (Math.random() - 0.5) * 48 * spdMul,
            vy: (92 + Math.random() * 35) * spdMul,
            r: 5, kind: "msg", color: "#ff9f1c", dmg: d1 - 1, age: 0
          });
        } else if (pat === "pacco_lightning") {
          dodge.spawnT = 0.85;
          const vert = Math.random() < 0.6;
          const pos = vert ? dodge.px : dodge.py;
          spawnLightning(vert, pos, 0.65, 0.22, 12, d1 + 1);
        } else if (pat === "pacco_aimed") {
          dodge.spawnT = 0.55;
          const side = Math.floor(Math.random() * 4);
          const sx = side === 0 ? ARENA.x - 4 : side === 1 ? ARENA.x + ARENA.w + 4 : ARENA.x + Math.random() * ARENA.w;
          const sy = side === 2 ? ARENA.y - 4 : side === 3 ? ARENA.y + ARENA.h + 4 : ARENA.y + Math.random() * ARENA.h;
          const ang = Math.atan2(dodge.py - sy, dodge.px - sx);
          const sp = 112 * spdMul;
          dodge.bullets.push({ x: sx, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 5, kind: "orb", color: "#ffd166", dmg: d1, age: 0 });
        } else if (pat === "vis_bounce") {
          dodge.spawnT = 0.72;
          if (dodge.bullets.length < 9) {
            const sx = Math.random() < 0.5 ? ARENA.x + 12 : ARENA.x + ARENA.w - 12;
            const sy = ARENA.y + 12;
            const ang = Math.atan2(dodge.py - sy, dodge.px - sx) + (Math.random() - 0.5) * 0.5;
            const sp = 95 * spdMul;
            dodge.bullets.push({
              x: sx, y: sy,
              vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
              r: 6, kind: "check", color: "#4cc9f0", bounces: 3, dmg: d2, age: 0
            });
          }
        } else if (pat === "vis_walls") {
          dodge.spawnT = 1.05;
          const gapY = ARENA.y + 22 + Math.random() * (ARENA.h - 44);
          const fromLeft = Math.random() < 0.5;
          const vx = (fromLeft ? 88 : -88) * spdMul;
          for (let y = ARENA.y + 8; y <= ARENA.y + ARENA.h - 8; y += 16) {
            if (Math.abs(y - gapY) < 17) continue;
            dodge.bullets.push({
              x: fromLeft ? ARENA.x - 4 : ARENA.x + ARENA.w + 4,
              y, vx, vy: 0, r: 5, kind: "check", color: "#3a86ff", dmg: d2, age: 0
            });
          }
        } else if (pat === "vis_spiral") {
          dodge.spawnT = 0.34;
          const cx = ARENA.x + ARENA.w / 2;
          const cy = ARENA.y + 10;
          const baseAng = dodge.subT * 2.2;
          for (let k = 0; k < 2; k++) {
            const a = baseAng + k * Math.PI;
            const sp = 84 * spdMul;
            dodge.bullets.push({
              x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp + 32 * spdMul,
              r: 4.5, kind: "check", color: "#4cc9f0", dmg: d2 - 1, age: 0
            });
          }
        } else if (pat === "gf_audio") {
          dodge.spawnT = 0.95;
          const bx = ARENA.x + 20 + Math.random() * (ARENA.w - 40);
          dodge.bullets.push({
            x: bx, y: ARENA.y - 4,
            vx: 0, vy: 70 * spdMul,
            r: 7, kind: "heart", color: "#ff006e",
            splitAt: 0.7 + Math.random() * 0.45, dmg: d3, age: 0
          });
        } else if (pat === "gf_bags") {
          dodge.spawnT = 0.46;
          const bx = ARENA.x + 12 + Math.random() * (ARENA.w - 24);
          dodge.bullets.push({
            x: bx, y: ARENA.y - 6,
            vx: (Math.random() - 0.5) * 28 * spdMul,
            vy: (106 + Math.random() * 35) * spdMul,
            r: 7, kind: "bag", color: "#ff4d6d", dmg: d3 + 1, age: 0
          });
        } else if (pat === "gf_talk") {
          dodge.spawnT = 0.85;
          spawnLightning(false, dodge.py, 0.68, 0.22, 12, d3 + 1);
          const ang = Math.atan2(dodge.py - ARENA.y, dodge.px - (ARENA.x + ARENA.w / 2));
          dodge.bullets.push({
            x: ARENA.x + ARENA.w / 2, y: ARENA.y,
            vx: Math.cos(ang) * 102 * spdMul, vy: Math.sin(ang) * 102 * spdMul,
            r: 5, kind: "heart", color: "#ff85a1", dmg: d3 - 1, age: 0
          });
        } else if (pat === "final_glitch_storm") {
          dodge.spawnT = 0.48;
          const fromTop = Math.random() < 0.65;
          const sx = fromTop
            ? ARENA.x + 14 + Math.random() * (ARENA.w - 28)
            : (Math.random() < 0.5 ? ARENA.x - 4 : ARENA.x + ARENA.w + 4);
          const sy = fromTop
            ? ARENA.y - 4
            : ARENA.y + 14 + Math.random() * (ARENA.h - 28);
          const ang = Math.atan2(dodge.py - sy, dodge.px - sx);
          const sp = 96 * spdMul;
          dodge.bullets.push({
            x: sx, y: sy,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp,
            r: 5.5, kind: "orb", color: "#e0aaff", dmg: d4 - 1, age: 0
          });
        } else if (pat === "final_biomes") {
          dodge.spawnT = 0.42;
          if (Math.random() < 0.5) {
            const sx = ARENA.x + 14 + Math.random() * (ARENA.w - 28);
            const ang = Math.random() < 0.45
              ? Math.atan2(dodge.py - (ARENA.y - 6), dodge.px - sx)
              : Math.PI / 2 + 0.22;
            const sp = 116 * spdMul;
            dodge.bullets.push({
              x: sx, y: ARENA.y - 6,
              vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
              r: 6, kind: "orb", color: "#ff6b35", dmg: d4, age: 0
            });
          } else {
            const fromL = Math.random() < 0.5;
            const ty = Math.random() < 0.45 ? dodge.py : ARENA.y + 12 + Math.random() * (ARENA.h - 24);
            dodge.bullets.push({
              x: fromL ? ARENA.x - 5 : ARENA.x + ARENA.w + 5,
              y: ty,
              vx: (fromL ? 124 : -124) * spdMul, vy: 0,
              r: 5, kind: "orb", color: "#ffd166", dmg: d4 - 1, age: 0
            });
          }
        } else if (pat === "final_cross") {
          dodge.spawnT = 1.08;
          if (dodge.waveStep % 2 === 0) {
            spawnLightning(true, dodge.px, 0.72, 0.22, 14, d4 + 2);
            spawnLightning(false, dodge.py, 0.72, 0.22, 14, d4 + 2);
          } else {
            spawnLightning(true, ARENA.x + ARENA.w / 2, 0.72, 0.22, 15, d4 + 2);
            spawnLightning(false, dodge.py, 0.72, 0.22, 14, d4 + 2);
            [ARENA.x + 8, ARENA.x + ARENA.w - 8].forEach((cx) => {
              const ang = Math.atan2(dodge.py - (ARENA.y + 6), dodge.px - cx);
              dodge.bullets.push({
                x: cx, y: ARENA.y + 6,
                vx: Math.cos(ang) * 92 * spdMul, vy: Math.sin(ang) * 92 * spdMul,
                r: 5, kind: "orb", color: "#ffd166", dmg: d4 - 2, age: 0
              });
            });
          }
          dodge.waveStep++;
        } else if (pat === "final_chaos") {
          dodge.spawnT = 0.46;
          const m = 10;
          const side = Math.floor(Math.random() * 4);
          const sx = side === 0 ? ARENA.x + m : side === 1 ? ARENA.x + ARENA.w - m : ARENA.x + m + Math.random() * (ARENA.w - m * 2);
          const sy = side === 2 ? ARENA.y + m : side === 3 ? ARENA.y + ARENA.h - m : ARENA.y + m + Math.random() * (ARENA.h - m * 2);
          const ang = Math.atan2(dodge.py - sy, dodge.px - sx);
          dodge.bullets.push({
            x: sx, y: sy,
            vx: Math.cos(ang) * 112 * spdMul, vy: Math.sin(ang) * 112 * spdMul,
            r: 5.5, kind: "orb", color: "#c77dff", bounces: 1, dmg: d4, age: 0
          });
        } else if (pat === "final_annihilation") {
          dodge.spawnT = 0.40;
          const aimed = Math.random() < 0.5;
          const bx = ARENA.x + 12 + Math.random() * (ARENA.w - 24);
          if (aimed) {
            const ang = Math.atan2(dodge.py - (ARENA.y - 6), dodge.px - bx);
            const sp = 118 * spdMul;
            dodge.bullets.push({
              x: bx, y: ARENA.y - 6,
              vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
              r: 5.5, kind: "orb", color: "#ffd166", dmg: dAnn - 2, age: 0
            });
          } else {
            dodge.bullets.push({
              x: bx, y: ARENA.y - 6,
              vx: (Math.random() - 0.5) * 45 * spdMul,
              vy: 118 * spdMul, r: 5.5, kind: "orb", color: "#ff4d6d", dmg: dAnn - 2, age: 0
            });
          }
        }
      }

      if (pat === "final_biomes" || pat === "final_annihilation" || pat === "final_glitch_storm") {
        dodge.laserT -= dt;
        if (dodge.laserT <= 0) {
          const vert = dodge.waveStep % 2 === 0;
          dodge.waveStep++;
          const targetPos = vert ? dodge.px : dodge.py;

          if (pat === "final_glitch_storm") {
            dodge.laserT = 1.25;
            spawnLightning(vert, targetPos, 0.78, 0.22, 13, d4);
          } else if (pat === "final_biomes") {
            dodge.laserT = 1.18;
            spawnLightning(vert, targetPos, 0.70, 0.22, 13, d4 + 1);
          } else {
            dodge.laserT = 1.02;
            spawnLightning(vert, targetPos, 0.68, 0.22, 14, dAnn + 2);
            const center = vert ? ARENA.x + ARENA.w / 2 : ARENA.y + ARENA.h / 2;
            const offset = targetPos < center ? 46 : -46;
            spawnLightning(vert, targetPos + offset, 0.68, 0.22, 13, dAnn);
          }
        }
      }

      for (let i = dodge.bullets.length - 1; i >= 0; i--) {
        const b = dodge.bullets[i];
        b.age = (b.age || 0) + dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.splitAt !== undefined) {
          b.splitAt -= dt;
          if (b.splitAt <= 0) {
            dodge.bullets.splice(i, 1);
            playBeep(520, 0.04, "square", 0.03);
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI * 2) / 6 + 0.25;
              const sp = 86 * spdMul;
              dodge.bullets.push({
                x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                r: 4, kind: "orb", color: "#ffd166", dmg: d3 - 2, age: 0
              });
            }
            continue;
          }
        }

        if (b.bounces > 0 && b.age > 0.18) {
          if (b.x - b.r < ARENA.x || b.x + b.r > ARENA.x + ARENA.w) {
            b.vx = -b.vx;
            b.bounces--;
            b.x = Math.max(ARENA.x + b.r, Math.min(ARENA.x + ARENA.w - b.r, b.x));
          }
          if (b.y - b.r < ARENA.y || b.y + b.r > ARENA.y + ARENA.h) {
            b.vy = -b.vy;
            b.bounces--;
            b.y = Math.max(ARENA.y + b.r, Math.min(ARENA.y + ARENA.h - b.r, b.y));
          }
        }

        if (Math.hypot(b.x - dodge.px, b.y - dodge.py) < b.r + 4.5) {
          hitPlayerInArena(b.dmg || d2);
          dodge.bullets.splice(i, 1);
          continue;
        }

        if (
          b.x < ARENA.x - 24 || b.x > ARENA.x + ARENA.w + 24 ||
          b.y < ARENA.y - 24 || b.y > ARENA.y + ARENA.h + 24
        ) {
          dodge.bullets.splice(i, 1);
        }
      }

      for (let i = dodge.lasers.length - 1; i >= 0; i--) {
        const l = dodge.lasers[i];
        if (l.warn > 0) {
          l.warn -= dt;
          if (l.warn <= 0) {
            playBeep(170, 0.09, "sawtooth", 0.04);
          }
        } else {
          l.active -= dt;
          const dist = l.vertical ? Math.abs(dodge.px - l.pos) : Math.abs(dodge.py - l.pos);
          if (dist < l.w / 2 + 3) {
            hitPlayerInArena(l.dmg || d3);
          }
          if (l.active <= 0) {
            dodge.lasers.splice(i, 1);
          }
        }
      }
    }

    // --- AZIONI MENU DEL GIOCATORE ---
    function returnToMainMenu() {
      playBeep(390, 0.035, "triangle", 0.035);
      bState = "menu";
      bTime = 0;
    }

    function executeSkill(sk) {
      if (party.silenced.includes(sk.id)) {
        EXTRA.playError();
        queueMsgs([`${sk.friend} è bloccato/silenziato! Usa LA CANNA o PIPPO per liberarlo!`], () => {
          bState = "submenu_skill";
          bTime = 0;
        });
        return;
      }
      if (sk.id === "cri" && party.criCd > 0) {
        EXTRA.playError();
        queueMsgs(["Cri sta riprendendo fiato dopo la serie da 100 KG! Sarà pronto già al prossimo turno."], () => {
          bState = "submenu_skill";
          bTime = 0;
        });
        return;
      }
      if (party.sp < sk.cost) {
        EXTRA.playError();
        queueMsgs(["Intesa (SP) insufficiente! Usa DIFESA & CARICA (+32 SP) oppure un CAMPARI dallo Zaino!"], () => {
          bState = "submenu_skill";
          bTime = 0;
        });
        return;
      }

      party.sp -= sk.cost;

      if (sk.id === "nick") {
        party.hp = Math.min(party.maxHp, party.hp + BOSS_BALANCE.nickHeal);
        spawnFloat(`+${BOSS_BALANCE.nickHeal} HP`, "#3a86ff", 110, 210);
        const res = dealDamageToBoss(BOSS_BALANCE.nickDmg, { ignoreEvade: true });
        queueMsgs([
          `NICK guida la CARICA DEL CAPITANO! (+${BOSS_BALANCE.nickHeal} HP alla compagnia!)`,
          `Colpo sicuro a segno: -${res.dmg} HP!`,
          ...res.notes
        ], endPlayerTurn);
      } else if (sk.id === "pippo") {
        boss.evasive = false;
        party.glitchTurns = 0;
        party.glitchInvert = false;
        party.glitchHideHp = false;
        party.smokeTurns = 2;
        let freedTxt = "";
        if (party.silenced.length > 0) {
          const freedId = party.silenced.shift();
          const freedSk = SKILLS.find((s) => s.id === freedId);
          if (freedSk) freedTxt = ` ${freedSk.friend} è di nuovo libero!`;
        }
        const res = dealDamageToBoss(BOSS_BALANCE.pippoDmg, { ignoreEvade: true });
        queueMsgs([
          `PIPPO lancia CORTINA & DEBUG (-${res.dmg} HP)!${freedTxt}`,
          "Glitch ed evasione rimossi, proiettili rallentati del 35% per 2 turni!",
          ...res.notes
        ], endPlayerTurn);
      } else if (sk.id === "crose") {
        boss.evasive = false;
        const res = dealDamageToBoss(BOSS_BALANCE.croseDmg, { ignoreEvade: true });
        party.markTurns = 4; // -1 a fine turno -> 3 turni pieni di attacchi potenziati!
        queueMsgs([
          `CROSE aggancia il nemico col CROSE-TRACKER GPS (-${res.dmg} HP)!`,
          "PUNTO DEBOLE attivo per 3 turni: +40% danni da tutti e niente schivate!",
          ...res.notes
        ], endPlayerTurn);
      } else if (sk.id === "albi") {
        startTimingBar("ALBI — TAGLIO ANIME", 1.62, 0.12, (mult, isCrit) => {
          const res = dealDamageToBoss(Math.round(BOSS_BALANCE.albiDmg * mult), {
            crit: isCrit,
            ignoreEvade: isCrit,
            ignoreShields: true
          });
          queueMsgs([
            isCrit ? "ALBI sfodera un TAGLIO ANIME CRITICO!!" : "ALBI colpisce col Taglio Anime!",
            res.missed ? "Colpo mancato!" : `Danno puro (ignora scudi): -${res.dmg} HP!`,
            ...res.notes
          ], endPlayerTurn);
        });
      } else if (sk.id === "face") {
        party.armorTurns = 2;
        party.hp = Math.min(party.maxHp, party.hp + BOSS_BALANCE.faceHeal);
        EXTRA.playJingle([494, 659, 784], 0.05, "triangle", 0.045);
        spawnFloat(`+${BOSS_BALANCE.faceHeal} HP / ARMOR`, "#f4a261", 110, 210);
        queueMsgs([
          "FACE distribuisce il DROP STREETWEAR CORAZZATO a tutti e 7!",
          `-50% danni subiti e +10% velocità di schivata per 2 turni (+${BOSS_BALANCE.faceHeal} HP)!`
        ], endPlayerTurn);
      } else if (sk.id === "ema") {
        startTimingBar("EMA — ASSALTO BOFUR & NEVE", 1.5, 0.13, (mult, isCrit) => {
          const res = dealDamageToBoss(Math.round(BOSS_BALANCE.emaDmg * mult), {
            crit: isCrit,
            breaksJealous: true,
            ignoreEvade: true
          });
          boss.bleedTurns = 2;
          queueMsgs([
            "EMA lancia all'attacco BOFUR & NEVE!! *BAU BAU BAU!!*",
            `Triplo morso: -${res.dmg} HP! I cani restano addosso al Boss (+${BOSS_BALANCE.bleedDmg} HP/turno per 2T)!`,
            ...res.notes
          ], endPlayerTurn);
        });
      } else if (sk.id === "cri") {
        party.criCd = 2; // -1 a fine turno -> 1 turno pieno di recupero
        startTimingBar("CRI — 100 KG + COMBO BOXE", 1.75, 0.105, (mult, isCrit) => {
          const res = dealDamageToBoss(Math.round(BOSS_BALANCE.criDmg * mult), {
            crit: isCrit,
            breaksIron: true
          });
          queueMsgs([
            isCrit ? "CRI scatena una COMBO BOXE DEVASTANTE DA 100 KG!!" : "CRI carica un diretto pesantissimo!",
            res.missed ? "Colpo mancato! (Cri riprende fiato 1 turno)" : `Danno inflitto: -${res.dmg} HP! (Cri riprende fiato 1 turno)`,
            ...res.notes
          ], endPlayerTurn);
        });
      }
    }

    function executeBagItem(idx) {
      if (idx === 0) {
        if (bag.kinder <= 0) { EXTRA.playError(); return; }
        bag.kinder--;
        party.hp = Math.min(party.maxHp, party.hp + 135);
        EXTRA.playSuccess();
        spawnFloat("+135 HP!", "#06d6a0", 110, 210);
        queueMsgs([
          "La compagnia divora la SCORTA DI KINDER BUENO WHITE!",
          `Recuperati +135 HP! (Rimasti: ${bag.kinder})`
        ], endPlayerTurn);
      } else if (idx === 1) {
        if (bag.campari <= 0) { EXTRA.playError(); return; }
        bag.campari--;
        const spGain = BOSS_BALANCE.campariSp;
        party.sp = Math.min(party.maxSp, party.sp + spGain);
        party.hp = Math.min(party.maxHp, party.hp + 25);
        EXTRA.playSuccess();
        spawnFloat(`+25 HP / +${spGain} SP`, "#ff4d6d", 110, 210);
        queueMsgs([
          "Cin cin di squadra col CAMPARI DI DIEGO!!",
          `Recuperati +${spGain} SP di Intesa e +25 HP! (Rimasti: ${bag.campari})`
        ], endPlayerTurn);
      } else if (idx === 2) {
        if (bag.canna <= 0) { EXTRA.playError(); return; }
        bag.canna--;
        party.silenced = [];
        party.glitchTurns = 0;
        party.glitchInvert = false;
        party.glitchHideHp = false;
        party.hp = Math.min(party.maxHp, party.hp + 35);
        party.sp = Math.min(party.maxSp, party.sp + 25);
        EXTRA.playJingle([392, 494, 587, 784], 0.06, "triangle", 0.045);
        spawnFloat("LIBERI!", "#06d6a0", 110, 210);
        queueMsgs([
          "Giro rapido di LA CANNA DELLA PALE... tutti si rilassano all'istante!",
          `Amici rapiti/silenziati LIBERATI, glitch svaniti, +35 HP e +25 SP! (Rimaste: ${bag.canna})`
        ], endPlayerTurn);
      } else if (idx === 3) {
        if (bag.the <= 0) { EXTRA.playError(); return; }
        bag.the--;
        party.teaShield = true;
        party.hp = Math.min(party.maxHp, party.hp + 50);
        EXTRA.playJingle([523, 659, 784], 0.06, "triangle", 0.045);
        spawnFloat("SCUDO TOTALE!", "#ffd166", 110, 210);
        queueMsgs([
          "Un sorso del THÈ CALDO DI EMA scalda subito la compagnia!",
          `+50 HP e SCUDO TERMICO TOTALE (0 danni in questo turno)! (Rimasti: ${bag.the})`
        ], endPlayerTurn);
      } else if (idx === 4) {
        if (party.cassaCd > 0) {
          EXTRA.playError();
          queueMsgs([`La Cassa Infernale si sta ricaricando (pronta tra ${party.cassaCd} turni)!`], () => {
            bState = "submenu_bag";
            bTime = 0;
          });
          return;
        }
        party.cassaCd = BOSS_BALANCE.cassaCd;
        party.glitchTurns = 0;
        party.glitchInvert = false;
        party.glitchHideHp = false;
        boss.evasive = false;
        const res = dealDamageToBoss(BOSS_BALANCE.cassaDmg, { ignoreEvade: true, crit: true });
        party.bassBuffTurns = 3; // -1 a fine turno -> 2 turni pieni di +30% danni
        queueMsgs([
          "ACCENDI LA CASSA «BROS BEFORE ALL» A VOLUME 11/10!! *BOOOM!!*",
          `Onda di bassi (-${res.dmg} HP), glitch/evasione spazzati via e +30% DANNO per 2 turni!`,
          ...res.notes
        ], endPlayerTurn);
      }
    }

    // ----------------------------------------
    // RENDER BOSS SPRITES (4 BOSS UNICI PIXEL-ART)
    // ----------------------------------------
    function drawBossArt(now) {
      const pIdx = boss.phaseIdx;
      const cx = W / 2 + (boss.hurtTimer > 0 ? Math.sin(now / 18) * 7 : 0);
      const cy = 64 + Math.sin(now / 300) * 4;

      const auraR = 46 + Math.sin(now / 190) * 5;
      oc.fillStyle = `${PHASES[pIdx].accent}33`;
      oc.beginPath();
      oc.arc(cx, cy + 8, auraR, 0, Math.PI * 2);
      oc.fill();

      if (pIdx === 0) {
        oc.fillStyle = "#1d1e2c";
        oc.fillRect(cx - 26, cy - 28, 52, 66);
        oc.fillStyle = boss.hurtTimer > 0 ? "#ffffff" : "#2b2d42";
        oc.fillRect(cx - 23, cy - 25, 46, 60);
        oc.fillStyle = "#ff9f1c";
        oc.fillRect(cx - 19, cy - 19, 38, 42);
        oc.fillStyle = "#111";
        oc.font = "bold 9px monospace";
        oc.textAlign = "center";
        oc.fillText("PACCO!", cx, cy - 3);
        oc.fillText("23:59", cx, cy + 12);
        oc.fillStyle = "#ef476f";
        oc.fillRect(cx - 12, cy - 15, 6, 4);
        oc.fillRect(cx + 6, cy - 15, 6, 4);
        if (boss.evasive) {
          oc.strokeStyle = "#ffd166";
          oc.lineWidth = 2;
          oc.strokeRect(cx - 32, cy - 32, 64, 74);
        }
      } else if (pIdx === 1) {
        oc.save();
        oc.strokeStyle = boss.hurtTimer > 0 ? "#ffffff" : "#4cc9f0";
        oc.lineWidth = 8;
        oc.lineCap = "round";
        oc.lineJoin = "round";
        oc.beginPath();
        oc.moveTo(cx - 42, cy + 4);
        oc.lineTo(cx - 24, cy + 22);
        oc.lineTo(cx + 8, cy - 20);
        oc.stroke();
        oc.beginPath();
        oc.moveTo(cx - 14, cy + 4);
        oc.lineTo(cx + 4, cy + 22);
        oc.lineTo(cx + 38, cy - 20);
        oc.stroke();
        oc.restore();
        oc.fillStyle = "#0a1128";
        oc.beginPath();
        oc.arc(cx - 4, cy + 4, 11, 0, Math.PI * 2);
        oc.fill();
        oc.fillStyle = "#ffffff";
        oc.fillRect(cx - 8, cy + 1, 8, 6);
        oc.fillStyle = "#3a86ff";
        oc.fillRect(cx - 5, cy + 2, 3, 4);
      } else if (pIdx === 2) {
        oc.fillStyle = "#1d1e2c";
        oc.fillRect(cx - 26, cy - 26, 52, 54);
        oc.fillStyle = "#ffcdb2";
        oc.fillRect(cx - 16, cy - 18, 32, 26);
        oc.fillStyle = "#ff006e";
        oc.fillRect(cx - 11, cy - 9, 6, 4);
        oc.fillRect(cx + 5, cy - 9, 6, 4);
        oc.fillStyle = boss.hurtTimer > 0 ? "#ffffff" : "#ff006e";
        oc.fillRect(cx - 20, cy + 8, 40, 28);
        oc.fillStyle = "#ffd166";
        oc.fillRect(cx + 22, cy + 12, 16, 18);
        for (let i = 0; i < 4; i++) {
          const a = now / 350 + (i * Math.PI) / 2;
          oc.fillStyle = "#ff85a1";
          oc.fillText("♥", cx + Math.cos(a) * 44, cy + Math.sin(a) * 26);
        }
        if (boss.jealousShield) {
          oc.strokeStyle = "#ff85a1";
          oc.lineWidth = 3;
          oc.beginPath();
          oc.arc(cx, cy + 6, 38, 0, Math.PI * 2);
          oc.stroke();
        }
      } else {
        const isCharging = boss.chargeState > 0;
        const jitter = Math.sin(now / 45) * 2;
        oc.fillStyle = "#3c096c";
        oc.beginPath();
        oc.moveTo(cx, cy - 34);
        oc.lineTo(cx + 68, cy - 10 + jitter);
        oc.lineTo(cx + 44, cy + 36);
        oc.lineTo(cx - 44, cy + 36);
        oc.lineTo(cx - 68, cy - 10 - jitter);
        oc.closePath();
        oc.fill();
        oc.strokeStyle = isCharging ? "#ffd166" : "#c77dff";
        oc.lineWidth = 2.5;
        oc.stroke();

        oc.fillStyle = boss.hurtTimer > 0 ? "#ffffff" : "#10002b";
        oc.fillRect(cx - 24, cy - 26, 48, 52);
        oc.fillStyle = isCharging ? "#ff006e" : "#ffd166";
        oc.fillRect(cx - 15, cy - 12, 10, 6);
        oc.fillRect(cx + 5, cy - 12, 10, 6);
        oc.fillStyle = "#e0aaff";
        oc.fillRect(cx - 14, cy + 4, 28, 6);

        if (boss.ironBarrier) {
          oc.strokeStyle = "#adb5bd";
          oc.lineWidth = 4;
          oc.strokeRect(cx - 34, cy - 32, 68, 66);
        }
        if (isCharging) {
          const cr = 18 + Math.sin(now / 60) * 8;
          oc.strokeStyle = "#ff006e";
          oc.lineWidth = 3;
          oc.beginPath();
          oc.arc(cx, cy, cr + 24, 0, Math.PI * 2);
          oc.stroke();
        }
      }
    }

    // ----------------------------------------
    // RENDER HUD BATTAGLIA, MENU E ARENA
    // ----------------------------------------
    function drawBattleBase(now) {
      const pMeta = PHASES[boss.phaseIdx];
      const bg = oc.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, pMeta.bgTop);
      bg.addColorStop(1, pMeta.bgBot);
      oc.fillStyle = bg;
      oc.fillRect(0, 0, W, H);

      oc.strokeStyle = "rgba(255, 255, 255, 0.08)";
      oc.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        oc.beginPath();
        oc.moveTo(W / 2, 108);
        oc.lineTo(i * 75 - 30, H);
        oc.stroke();
      }

      oc.fillStyle = "rgba(10, 10, 20, 0.88)";
      oc.fillRect(10, 6, W - 20, 28);
      oc.strokeStyle = pMeta.accent;
      oc.lineWidth = 1.5;
      oc.strokeRect(10, 6, W - 20, 28);

      oc.textAlign = "left";
      oc.fillStyle = pMeta.accent;
      oc.font = "bold 10px monospace";
      oc.fillText(`FASE ${pMeta.num}/4 • ${pMeta.name}`, 18, 18);

      const hpPct = boss.hp / boss.maxHp;
      oc.fillStyle = "#2b2d42";
      oc.fillRect(18, 22, W - 126, 8);
      oc.fillStyle = party.glitchHideHp ? "#9d4edd" : pMeta.accent;
      oc.fillRect(18, 22, Math.round((W - 126) * (party.glitchHideHp ? 0.5 + Math.sin(now / 90) * 0.4 : hpPct)), 8);

      oc.textAlign = "right";
      oc.fillStyle = "#ffffff";
      oc.font = "bold 10px monospace";
      oc.fillText(party.glitchHideHp ? "HP: ???" : `${boss.hp}/${boss.maxHp}`, W - 16, 29);

      const tags = [];
      if (boss.chargeState > 0) tags.push({ t: "⚠ CARICA!", c: "#ef476f" });
      if (boss.evasive) tags.push({ t: "EVASIVO", c: "#ff9f1c" });
      if (boss.jealousShield) tags.push({ t: "SCUDO GELOSIA", c: "#ff006e" });
      if (boss.ironBarrier) tags.push({ t: "FERRO", c: "#adb5bd" });
      if (party.glitchInvert || party.glitchHideHp) tags.push({ t: "GLITCH", c: "#c77dff" });
      if (party.silenced.length > 0) tags.push({ t: `BLOC:${party.silenced.length}`, c: "#ef476f" });
      if (party.markTurns > 0) tags.push({ t: `GPS ${party.markTurns}T`, c: "#ffd166" });
      if (party.armorTurns > 0) tags.push({ t: `ARMOR ${party.armorTurns}T`, c: "#f4a261" });
      if (party.smokeTurns > 0) tags.push({ t: `FUMO ${party.smokeTurns}T`, c: "#06d6a0" });
      if (party.bassBuffTurns > 0) tags.push({ t: `BASSI ${party.bassBuffTurns}T`, c: "#06d6a0" });
      if (boss.bleedTurns > 0) tags.push({ t: `CANI ${boss.bleedTurns}T`, c: "#90e0ef" });

      let tx = 14;
      tags.slice(0, 5).forEach((tg) => {
        oc.font = "bold 8px monospace";
        const tw = Math.ceil(oc.measureText(tg.t).width) + 8;
        if (tx + tw > W - 12) return;
        oc.fillStyle = "rgba(10, 10, 20, 0.85)";
        oc.fillRect(tx, 38, tw, 13);
        oc.strokeStyle = tg.c;
        oc.lineWidth = 1;
        oc.strokeRect(tx, 38, tw, 13);
        oc.fillStyle = tg.c;
        oc.textAlign = "left";
        oc.fillText(tg.t, tx + 4, 48);
        tx += tw + 4;
      });

      drawBossArt(now);

      oc.fillStyle = "rgba(10, 12, 22, 0.92)";
      oc.fillRect(10, 240, W - 20, 42);
      oc.strokeStyle = "#ffd166";
      oc.lineWidth = 1.5;
      oc.strokeRect(10, 240, W - 20, 42);

      oc.textAlign = "left";
      oc.fillStyle = "#ffffff";
      oc.font = "bold 10px monospace";
      oc.fillText("COMPAGNIA 7/7", 18, 254);

      oc.fillStyle = "#2b2d42";
      oc.fillRect(116, 245, 130, 11);
      oc.fillStyle = party.hp > 90 ? "#06d6a0" : party.hp > 45 ? "#ffd166" : "#ef476f";
      oc.fillRect(116, 245, Math.round(130 * (party.hp / party.maxHp)), 11);
      oc.fillStyle = "#ffffff";
      oc.font = "bold 9px monospace";
      oc.fillText(`HP ${party.hp}/${party.maxHp}`, 252, 254);

      oc.fillStyle = "#2b2d42";
      oc.fillRect(116, 263, 130, 11);
      oc.fillStyle = "#4cc9f0";
      oc.fillRect(116, 263, Math.round(130 * (party.sp / party.maxSp)), 11);
      oc.fillStyle = "#90e0ef";
      oc.fillText(`INTESA ${party.sp}/${party.maxSp}`, 252, 272);

      oc.textAlign = "right";
      oc.fillStyle = "#ffd166";
      oc.font = "bold 8px monospace";
      oc.fillText(`KB:${bag.kinder}  CMP:${bag.campari}  CN:${bag.canna}  THÈ:${bag.the}`, W - 16, 255);
      oc.fillStyle = party.cassaCd === 0 ? "#06d6a0" : "#8d99ae";
      oc.fillText(party.cassaCd === 0 ? "CASSA: PRONTA!" : `CASSA: ${party.cassaCd}T`, W - 16, 272);
    }

    function drawBox(x, y, w, h, border = "#ffffff") {
      oc.fillStyle = "rgba(10, 12, 22, 0.94)";
      oc.fillRect(x, y, w, h);
      oc.strokeStyle = border;
      oc.lineWidth = 2;
      oc.strokeRect(x, y, w, h);
    }

    function drawMainMenu(now) {
      drawBox(16, 122, W - 32, 112, "#ffd166");

      const ultReady = canUseUltimate();
      const skillCounter = hasAnySkillCounter();
      const bagCounter = hasAnyBagCounter();
      const defendCounter = boss.chargeState === 1;
      const blink = Math.floor(now / 260) % 2 === 0;

      const opts = [
        {
          title: ultReady ? "★ ATTACCO COMPAGNIA 7/7!" : "ATTACCA (Squadra)",
          sub: ultReady ? "COLPO DI GRAZIA FINALE! (0 SP)" : `Colpo base (70 dmg) con barra critico (+${BOSS_BALANCE.basicSp} SP)`,
          accent: ultReady ? "#06d6a0" : "#ffd166",
          badge: null
        },
        {
          title: "ABILITÀ AMICI (7)",
          sub: skillCounter ? "★ Dentro c'è una mossa che CONTRASTA il Boss!" : "Nick, Pippo, Crose, Albi, Face, Ema, Cri",
          accent: "#4cc9f0",
          badge: skillCounter ? "★ CONTRASTA" : null
        },
        {
          title: "ZAINO & SCORTE",
          sub: bagCounter ? "★ Dentro c'è un oggetto che CONTRASTA il Boss!" : "Kinder Bueno, Campari, Canna, Thè, Cassa",
          accent: "#f4a261",
          badge: bagCounter ? "★ CONTRASTA" : null
        },
        {
          title: "DIFESA & CARICA",
          sub: `-${Math.round(BOSS_BALANCE.defendDr * 100)}% danni questo turno • +${BOSS_BALANCE.defendSp} SP • +${BOSS_BALANCE.defendHp} HP`,
          accent: defendCounter ? "#06d6a0" : "#90e0ef",
          badge: defendCounter ? "★ PARA!" : null
        }
      ];

      opts.forEach((op, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = 26 + col * 218;
        const by = 132 + row * 40;
        const sel = menuIdx === idx;

        oc.fillStyle = sel ? "#1f3a5f" : "#131729";
        oc.fillRect(bx, by, 210, 34);
        oc.strokeStyle = sel ? op.accent : (op.badge && blink ? "#ffd166" : "#33415c");
        oc.lineWidth = sel ? 2.5 : (op.badge ? 1.5 : 1);
        oc.strokeRect(bx, by, 210, 34);

        oc.textAlign = "left";
        oc.fillStyle = sel ? op.accent : "#e0e1dd";
        oc.font = "bold 10.5px monospace";
        oc.fillText((sel ? "▶ " : "  ") + op.title, bx + 6, by + 21);

        if (op.badge) {
          oc.font = "bold 8px monospace";
          const bw = Math.ceil(oc.measureText(op.badge).width) + 6;
          oc.fillStyle = blink ? "#ffd166" : "#06d6a0";
          oc.fillRect(bx + 210 - bw - 3, by - 6, bw, 11);
          oc.fillStyle = "#11111e";
          oc.textAlign = "center";
          oc.fillText(op.badge, bx + 210 - bw / 2 - 3, by + 2);
        }
      });

      oc.textAlign = "center";
      oc.fillStyle = "#e0fbfc";
      oc.font = "bold 9.5px monospace";
      oc.fillText(opts[menuIdx].sub, W / 2, 224);
    }

    function drawSubmenuSkill(now) {
      drawBox(16, 110, W - 32, 126, "#4cc9f0");

      oc.textAlign = "left";
      oc.fillStyle = "#4cc9f0";
      oc.font = "bold 9px monospace";
      oc.fillText("ABILITÀ AMICI", 24, 122);

      // Pulsantini scroll cliccabili ▲ / ▼
      oc.fillStyle = "#1b3352";
      oc.fillRect(188, 112, 34, 13);
      oc.fillRect(228, 112, 34, 13);
      oc.strokeStyle = "#4cc9f0";
      oc.lineWidth = 1;
      oc.strokeRect(188, 112, 34, 13);
      oc.strokeRect(228, 112, 34, 13);
      oc.textAlign = "center";
      oc.fillStyle = "#ffd166";
      oc.fillText("▲", 205, 121);
      oc.fillText("▼", 245, 121);

      oc.textAlign = "right";
      oc.fillStyle = "#ffd166";
      oc.fillText("[B / ESC] INDIETRO", W - 24, 122);

      const totalRows = SKILLS.length + 1;
      const backIdx = SKILLS.length;
      const start = Math.max(0, Math.min(totalRows - 4, skillScroll));
      const blink = Math.floor(now / 260) % 2 === 0;

      for (let i = 0; i < 4; i++) {
        const idx = start + i;
        if (idx >= totalRows) break;
        const y = 130 + i * 19;
        const sel = idx === subIdx;

        if (sel) {
          oc.fillStyle = "#1b3352";
          oc.fillRect(22, y - 2, W - 44, 17);
        }

        oc.textAlign = "left";
        oc.font = "bold 9.5px monospace";

        if (idx === backIdx) {
          oc.fillStyle = sel ? "#ffd166" : "#90e0ef";
          oc.fillText(`${sel ? "▶" : " "} ◀ TORNA INDIETRO`, 28, y + 10);
        } else {
          const sk = SKILLS[idx];
          const isSil = party.silenced.includes(sk.id);
          const onCd = sk.id === "cri" && party.criCd > 0;
          const noSp = party.sp < sk.cost;
          const cTag = (!isSil && !onCd) ? getSkillCounterTag(sk.id) : null;

          const statusTxt = isSil ? " [BLOCCATO]" : onCd ? " [RECUPERO]" : "";
          oc.fillStyle = isSil ? "#ef476f" : (onCd || noSp) ? "#6c757d" : sel ? "#ffd166" : sk.color;
          const baseTxt = `${sel ? "▶" : " "} ${sk.friend}: ${sk.name}${statusTxt}`;
          oc.fillText(baseTxt, 28, y + 10);

          if (cTag) {
            const bx = 28 + Math.ceil(oc.measureText(baseTxt).width) + 6;
            oc.font = "bold 8px monospace";
            const bw = Math.ceil(oc.measureText(cTag).width) + 6;
            oc.fillStyle = blink ? "#ffd166" : "#06d6a0";
            oc.fillRect(bx, y, bw, 12);
            oc.fillStyle = "#11111e";
            oc.textAlign = "center";
            oc.fillText(cTag, bx + bw / 2, y + 9);
          }

          oc.textAlign = "right";
          oc.font = "bold 9.5px monospace";
          oc.fillStyle = noSp ? "#ef476f" : "#90e0ef";
          oc.fillText(`${sk.cost} SP`, W - 28, y + 10);
        }
      }

      const footerDesc = subIdx === backIdx
        ? "Torna al menu principale senza usare abilità"
        : SKILLS[subIdx].desc;

      oc.fillStyle = "#0b1320";
      oc.fillRect(22, 210, W - 44, 21);
      oc.textAlign = "center";
      oc.fillStyle = "#e8fff8";
      oc.font = "bold 9px monospace";
      oc.fillText(footerDesc, W / 2, 224);
    }

    function drawSubmenuBag(now) {
      drawBox(16, 108, W - 32, 128, "#f4a261");

      oc.textAlign = "left";
      oc.fillStyle = "#f4a261";
      oc.font = "bold 9px monospace";
      oc.fillText("ZAINO & SCORTE", 24, 119);
      oc.textAlign = "right";
      oc.fillStyle = "#ffd166";
      oc.fillText("[B / ESC] INDIETRO", W - 24, 119);

      const items = [
        { name: `Kinder Bueno White (x${bag.kinder})`, ok: bag.kinder > 0, desc: "Cura +135 HP a tutta la compagnia!" },
        { name: `Campari di Diego (x${bag.campari})`, ok: bag.campari > 0, desc: `Recupera +${BOSS_BALANCE.campariSp} SP di Intesa e +25 HP!` },
        { name: `La Canna della Pale (x${bag.canna})`, ok: bag.canna > 0, desc: "Libera amici bloccati/rapiti, toglie glitch, +35 HP & +25 SP!" },
        { name: `Thè Caldo di Ema (x${bag.the})`, ok: bag.the > 0, desc: "Scudo Termico TOTALE per 1 turno (0 danni!) +50 HP!" },
        { name: `Cassa «Bros Before All» (${party.cassaCd === 0 ? "PRONTA" : `Tra ${party.cassaCd}T`})`, ok: party.cassaCd === 0, desc: "55 danni, pulisce glitch/evasione, +30% danni per 2 turni!" },
        { name: "◀ TORNA INDIETRO", ok: true, isBack: true, desc: "Torna al menu principale senza usare oggetti" }
      ];

      const blink = Math.floor(now / 260) % 2 === 0;

      items.forEach((it, idx) => {
        const y = 124 + idx * 14;
        const sel = idx === subIdx;
        if (sel) {
          oc.fillStyle = "#2b253a";
          oc.fillRect(22, y - 1, W - 44, 13);
        }
        oc.textAlign = "left";
        oc.font = "bold 9.5px monospace";
        oc.fillStyle = it.isBack
          ? (sel ? "#ffd166" : "#90e0ef")
          : !it.ok ? "#6c757d" : sel ? "#ffd166" : "#f4f4f8";
        oc.fillText(`${sel ? "▶" : " "} ${it.name}`, 28, y + 9);

        const cTag = !it.isBack ? getBagCounterTag(idx) : null;
        if (cTag) {
          oc.font = "bold 8px monospace";
          const bw = Math.ceil(oc.measureText(cTag).width) + 6;
          oc.fillStyle = blink ? "#ffd166" : "#06d6a0";
          oc.fillRect(W - 28 - bw, y, bw, 11);
          oc.fillStyle = "#11111e";
          oc.textAlign = "center";
          oc.fillText(cTag, W - 28 - bw / 2, y + 8);
        }
      });

      oc.fillStyle = "#0b1320";
      oc.fillRect(22, 211, W - 44, 20);
      oc.textAlign = "center";
      oc.fillStyle = "#e8fff8";
      oc.font = "bold 9px monospace";
      oc.fillText(items[subIdx].desc, W / 2, 224);
    }

    function drawTimingBox() {
      drawBox(56, 134, W - 112, 92, "#ffd166");
      oc.textAlign = "center";
      oc.fillStyle = "#ffd166";
      oc.font = "bold 12px monospace";
      oc.fillText(timing.label, W / 2, 156);

      const bW = 310;
      const bH = 24;
      const bX = (W - bW) / 2;
      const bY = 172;
      oc.fillStyle = "#2b2d42";
      oc.fillRect(bX, bY, bW, bH);
      oc.fillStyle = "#06d6a0";
      oc.fillRect(bX + (timing.zoneCenter - timing.zoneHalf) * bW, bY, timing.zoneHalf * 2 * bW, bH);
      oc.fillStyle = "#ffd166";
      oc.fillRect(bX + timing.zoneCenter * bW - 4, bY, 8, bH);

      const curX = bX + timing.cursor * bW;
      oc.fillStyle = "#ffffff";
      oc.fillRect(curX - 3, bY - 4, 6, bH + 8);
      oc.strokeStyle = "#111";
      oc.lineWidth = 1.5;
      oc.strokeRect(curX - 3, bY - 4, 6, bH + 8);

      oc.fillStyle = "#90e0ef";
      oc.font = "bold 10px monospace";
      oc.fillText("PREMI [A] NELLA ZONA VERDE/ORO PER CRITICO!", W / 2, 216);
    }

    function drawDodgeArena(now) {
      oc.fillStyle = "rgba(10, 12, 22, 0.92)";
      oc.fillRect(88, 101, W - 176, 18);
      oc.textAlign = "center";
      oc.fillStyle = party.glitchInvert ? "#e0aaff" : "#ffd166";
      oc.font = "bold 9px monospace";
      oc.fillText(`${dodge.banner}  (${dodge.timeLeft.toFixed(1)}s)`, W / 2, 113);

      dodge.lasers.forEach((l) => {
        if (!l.vertical && l.warn > 0) {
          const blink = Math.floor(now / 70) % 2 === 0;
          oc.fillStyle = blink ? "#ffd166" : "#ff4d6d";
          oc.font = "bold 12px monospace";
          oc.textAlign = "center";
          oc.fillText("⚡", ARENA.x - 10, l.pos + 4);
          oc.fillText("⚡", ARENA.x + ARENA.w + 10, l.pos + 4);
        }
      });

      oc.fillStyle = "#06060f";
      oc.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      oc.strokeStyle = party.teaShield ? "#06d6a0" : party.glitchInvert ? "#c77dff" : "#ffffff";
      oc.lineWidth = 3;
      oc.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

      oc.save();
      oc.beginPath();
      oc.rect(ARENA.x + 2, ARENA.y + 2, ARENA.w - 4, ARENA.h - 4);
      oc.clip();

      dodge.lasers.forEach((l) => {
        if (l.warn > 0) {
          const ratio = Math.max(0, Math.min(1, l.warn / (l.maxWarn || 0.68)));
          const half = (l.w / 2) * (0.45 + ratio * 0.85);
          const railCol = ratio < 0.35 ? "#ff4d6d" : "#ffd166";

          oc.fillStyle = `rgba(255, 77, 109, ${0.14 + (1 - ratio) * 0.22})`;
          if (l.vertical) oc.fillRect(l.pos - l.w / 2, ARENA.y, l.w, ARENA.h);
          else oc.fillRect(ARENA.x, l.pos - l.w / 2, ARENA.w, l.w);

          oc.strokeStyle = railCol;
          oc.lineWidth = 1.5;
          oc.beginPath();
          if (l.vertical) {
            oc.moveTo(l.pos - half, ARENA.y);
            oc.lineTo(l.pos - half, ARENA.y + ARENA.h);
            oc.moveTo(l.pos + half, ARENA.y);
            oc.lineTo(l.pos + half, ARENA.y + ARENA.h);
          } else {
            oc.moveTo(ARENA.x, l.pos - half);
            oc.lineTo(ARENA.x + ARENA.w, l.pos - half);
            oc.moveTo(ARENA.x, l.pos + half);
            oc.lineTo(ARENA.x + ARENA.w, l.pos + half);
          }
          oc.stroke();

          oc.strokeStyle = "#ffffff";
          oc.lineWidth = 1.5;
          oc.setLineDash([5, 5]);
          oc.beginPath();
          if (l.vertical) {
            oc.moveTo(l.pos, ARENA.y);
            oc.lineTo(l.pos, ARENA.y + ARENA.h);
          } else {
            oc.moveTo(ARENA.x, l.pos);
            oc.lineTo(ARENA.x + ARENA.w, l.pos);
          }
          oc.stroke();
          oc.setLineDash([]);

          if (l.vertical) {
            oc.fillStyle = railCol;
            oc.font = "bold 10px monospace";
            oc.textAlign = "center";
            oc.fillText("▼", l.pos, ARENA.y + 11);
          }
        } else {
          oc.fillStyle = "rgba(0, 245, 212, 0.35)";
          if (l.vertical) oc.fillRect(l.pos - l.w / 2 - 2, ARENA.y, l.w + 4, ARENA.h);
          else oc.fillRect(ARENA.x, l.pos - l.w / 2 - 2, ARENA.w, l.w + 4);

          oc.fillStyle = "rgba(255, 209, 102, 0.8)";
          if (l.vertical) oc.fillRect(l.pos - l.w * 0.3, ARENA.y, l.w * 0.6, ARENA.h);
          else oc.fillRect(ARENA.x, l.pos - l.w * 0.3, ARENA.w, l.w * 0.6);

          oc.strokeStyle = "#ffffff";
          oc.lineWidth = 2.5;
          oc.beginPath();
          const steps = 10;
          for (let s = 0; s <= steps; s++) {
            const jitter = (s === 0 || s === steps) ? 0 : Math.sin(now * 0.07 + s * 2.3) * (l.w * 0.38);
            if (l.vertical) {
              const py = ARENA.y + (ARENA.h / steps) * s;
              if (s === 0) oc.moveTo(l.pos + jitter, py);
              else oc.lineTo(l.pos + jitter, py);
            } else {
              const px = ARENA.x + (ARENA.w / steps) * s;
              if (s === 0) oc.moveTo(px, l.pos + jitter);
              else oc.lineTo(px, l.pos + jitter);
            }
          }
          oc.stroke();
        }
      });

      dodge.bullets.forEach((b) => {
        oc.fillStyle = b.color;
        if (b.kind === "check") {
          oc.font = "bold 11px monospace";
          oc.textAlign = "center";
          oc.fillText("✓✓", b.x, b.y + 4);
        } else if (b.kind === "heart") {
          oc.font = "bold 13px monospace";
          oc.textAlign = "center";
          oc.fillText("♥", b.x, b.y + 5);
        } else if (b.kind === "bag") {
          oc.fillRect(b.x - 6, b.y - 5, 12, 10);
          oc.strokeStyle = "#ffd166";
          oc.lineWidth = 1.5;
          oc.strokeRect(b.x - 6, b.y - 5, 12, 10);
        } else if (b.kind === "msg") {
          oc.fillRect(b.x - 6, b.y - 4, 12, 8);
          oc.fillStyle = "#111";
          oc.fillRect(b.x - 4, b.y - 1, 8, 2);
        } else {
          oc.beginPath();
          oc.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          oc.fill();
          oc.strokeStyle = "#ffffff";
          oc.lineWidth = 1.2;
          oc.stroke();
        }
      });

      const blink = dodge.invuln > 0 && Math.floor(now / 60) % 2 === 0;
      if (!blink) {
        if (party.teaShield) {
          oc.strokeStyle = "#06d6a0";
          oc.lineWidth = 2;
          oc.beginPath();
          oc.arc(dodge.px, dodge.py, 10, 0, Math.PI * 2);
          oc.stroke();
        }
        oc.fillStyle = party.glitchInvert ? "#e0aaff" : "#06d6a0";
        oc.beginPath();
        oc.arc(dodge.px, dodge.py, 5.5, 0, Math.PI * 2);
        oc.fill();
        oc.strokeStyle = "#ffffff";
        oc.lineWidth = 1.8;
        oc.stroke();

        if (party.glitchInvert) {
          oc.fillStyle = "#ffd166";
          oc.font = "bold 8px monospace";
          oc.textAlign = "center";
          oc.fillText("INV!", dodge.px, dodge.py - 9);
        }
      }

      oc.restore();
    }

    function drawGameOverMenu() {
      drawBox(28, 110, W - 56, 126, "#ef476f");
      oc.textAlign = "center";
      oc.fillStyle = "#ef476f";
      oc.font = "bold 14px monospace";
      oc.fillText("COMPAGNIA MESSA KO!", W / 2, 130);

      oc.fillStyle = "#f4f4f8";
      oc.font = "bold 9.5px monospace";
      oc.fillText(
        `Sconfitti alla Fase ${boss.phaseIdx + 1}/4 (${PHASES[boss.phaseIdx].shortName}) — Scegli con ▲▼ e [A]`,
        W / 2,
        146
      );

      const opts = [
        {
          label: `RIPROVA FASE ${boss.phaseIdx + 1}/4 (${phaseCheckpoint.hp} HP • ${phaseCheckpoint.sp} SP)`,
          col: "#06d6a0"
        },
        {
          label: "RIPARTI DA FASE 1/4 (100% HP, SP e scorte)",
          col: "#ffd166"
        },
        {
          label: isRematch
            ? "SCAPPA A VALLÀ (torna sulla mappa)"
            : "SCAPPA A VALLÀ (torni in mappa, perdi le 5 scorte!)",
          col: "#ff9f1c"
        }
      ];

      opts.forEach((op, idx) => {
        const y = 156 + idx * 24;
        const sel = gameoverIdx === idx;
        oc.fillStyle = sel ? "#251c33" : "#131729";
        oc.fillRect(40, y, W - 80, 20);
        oc.strokeStyle = sel ? op.col : "#33415c";
        oc.lineWidth = sel ? 2 : 1;
        oc.strokeRect(40, y, W - 80, 20);

        oc.textAlign = "left";
        oc.font = "bold 9.5px monospace";
        oc.fillStyle = sel ? op.col : "#cbd5e1";
        oc.fillText(`${sel ? "▶ " : "  "}${op.label}`, 48, y + 13);
      });
    }

    function drawMsgBox(lines, footer = "PREMI [A]") {
      drawBox(16, 136, W - 32, 96, "#ffffff");
      oc.textAlign = "left";
      oc.fillStyle = "#f4f4f8";
      oc.font = "bold 11px monospace";
      const text = lines[0] || "";
      const words = text.split(" ");
      let line = "";
      let y = 160;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (oc.measureText(test).width > W - 64) {
          oc.fillText(line, 30, y);
          line = w;
          y += 18;
        } else {
          line = test;
        }
      }
      if (line) oc.fillText(line, 30, y);

      oc.textAlign = "right";
      oc.fillStyle = "#ffd166";
      oc.font = "bold 10px monospace";
      oc.fillText(footer, W - 28, 222);
    }

    function drawCredits(now) {
      oc.fillStyle = "#080814";
      oc.fillRect(0, 0, W, H);

      for (let i = 0; i < 45; i++) {
        const sx = (i * 97) % W;
        const sy = (i * 53) % H;
        oc.fillStyle = (Math.floor(now / 300 + i) % 3 === 0) ? "#ffd166" : "#ffffff";
        oc.fillRect(sx, sy, 2, 2);
      }

const elapsedSec = finalElapsedSec !== null
  ? finalElapsedSec
  : Math.round((performance.now() - battleStartMs) / 1000);
      const mins = Math.floor(elapsedSec / 60);
      const secs = String(elapsedSec % 60).padStart(2, "0");

      const lines = [
        { t: "★ VITTORIA LEGGENDARIA! ★", c: "#ffd166", s: 16 },
        { t: "IL DISTRUTTORE DI COMPAGNIE È STATO SCONFITTO!", c: "#06d6a0", s: 11 },
        { t: "", c: "#fff", s: 10 },
        { t: "— LA COMPAGNIA AL COMPLETO (7/7) —", c: "#4cc9f0", s: 12 },
        { t: "NICK — Leader & Eroe di Vallà", c: "#fff", s: 11 },
        { t: "PIPPO — Evocato al Parchetto & Debugger", c: "#06d6a0", s: 11 },
        { t: "CROSE — Disceso dal Tetto & Analista GPS", c: "#ffd166", s: 11 },
        { t: "ALBI — Campione degli Anime in TV", c: "#e63946", s: 11 },
        { t: "FACE — Stilista Supremo di Vedelago", c: "#f4a261", s: 11 },
        { t: "EMA — Sopravvissuto alla Fontana (+ Bofur & Neve)", c: "#90e0ef", s: 11 },
        { t: "CRI — 100 KG di Panca & Boxe da Riese", c: "#ff4d6d", s: 11 },
        { t: "", c: "#fff", s: 10 },
        { t: "— STATISTICHE BATTAGLIA FINALE —", c: "#ffd166", s: 11 },
        { t: `Tempo scontro: ${mins}m ${secs}s`, c: "#e0fbfc", s: 10 },
        { t: `Turni superati: ${totalTurns} • Ondate schivate: ${totalDodgedWaves}`, c: "#e0fbfc", s: 10 },
        { t: "", c: "#fff", s: 10 },
        { t: "Grazie per aver giocato!", c: "#ffd166", s: 13 },
        { t: "L'amicizia vince sempre sul Pacco, sul Visualizzato", c: "#ffffff", s: 10 },
        { t: "e persino sulle cene dai suoceri di sabato sera.", c: "#ffffff", s: 10 }
      ];

      oc.textAlign = "center";
      lines.forEach((ln, idx) => {
        const y = creditsY + idx * 22;
        if (y > -20 && y < H + 20) {
          oc.fillStyle = ln.c;
          oc.font = `bold ${ln.s}px monospace`;
          oc.fillText(ln.t, W / 2, y);
        }
      });

      oc.fillStyle = "rgba(8, 8, 20, 0.88)";
      oc.fillRect(0, H - 24, W, 24);
      oc.fillStyle = "#06d6a0";
      oc.font = "bold 10px monospace";
      oc.fillText("PREMI [A] PER TORNARE A VALLÀ", W / 2, H - 8);
    }

    function escapeToMap() {
      if (closed) return;
      cleanupListeners();
      closed = true;
      overlay.close();

      if (!isRematch && !debugOpts) {
        PREP_ITEMS.forEach((it) => {
          game.removeItem(it.itemId);
          game.setFlag(it.flag, false);
        });
        game.setFlag("boss_prep_started", true);
        EXTRA.patchEntity("bar_valla", "barista", { questMarker: "!" });
      }

      EXTRA.playJingle([330, 262, 196], 0.08, "triangle", 0.045);

      game.say("RITIRATA AL CAMPO SPORTIVO", [
        "La compagnia scappa fuori dal Campo Sportivo per riorganizzarsi!",
        (isRematch || debugOpts)
          ? "Niente paura: il Boss resta lì pronto quando vuoi riprovare la rivincita."
          : "Nella fuga avete perso tutte e 5 le scorte di preparazione: dovrete recuperarle di nuovo in giro prima di rientrare!"
      ]);
    }

    function finishVictory() {
      if (closed) return;
      cleanupListeners();
      closed = true;
      overlay.close();

      if (!isRematch && !debugOpts) {
        game.setFlag("boss_defeated", true);
        PREP_ITEMS.forEach((it) => game.removeItem(it.itemId));
        EXTRA.playSuccess();
        game.say("LA COMPAGNIA (7/7)", [
          "CE L'ABBIAMO FATTA RAGA!! Il Distruttore di Compagnie è sparito per sempre e il cielo su Vallà è tornato limpido!",
          "Adesso che l'emergenza è finita... si va tutti dritti al Bar Diego e poi al Parchetto a festeggiare!!",
"(Storia principale completata! Ora potete festeggiare da Diego, puntare al 100% nei minigiochi o risfidare il Boss al Campo Sportivo!)"        ]);
      }
    }

    // --- TAP / CLICK DIRETTO & HOVER SUI MENU DEL BOSS ---
    function toBossCoords(e) {
      const rect = overlay.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H
      };
    }

    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed || bState === "dodge" || bState === "ultimate") return;
      e.preventDefault();
      if (typeof initAudio === "function") initAudio();

      const pt = toBossCoords(e);

      if (bState === "intro" || bState === "msg" || bState === "timing" || bState === "credits") {
        extraKeys.confirm = true;
        return;
      }

      if (bState === "menu") {
        for (let idx = 0; idx < 4; idx++) {
          const bx = 26 + (idx % 2) * 218;
          const by = 132 + Math.floor(idx / 2) * 40;
          if (pt.x >= bx && pt.x <= bx + 210 && pt.y >= by && pt.y <= by + 34) {
            menuIdx = idx;
            extraKeys.confirm = true;
            return;
          }
        }
        return;
      }

      if (bState === "submenu_skill") {
        const totalRows = SKILLS.length + 1;
        const maxScroll = Math.max(0, totalRows - 4);
        if (pt.x >= 340 && pt.x <= W - 16 && pt.y >= 108 && pt.y <= 127) {
          extraKeys.back = true;
          return;
        }
        if (pt.x >= 184 && pt.x <= 225 && pt.y >= 108 && pt.y <= 127) {
          if (skillScroll > 0) {
            skillScroll--;
            if (subIdx >= skillScroll + 4) subIdx = skillScroll + 3;
          } else {
            subIdx = Math.max(0, subIdx - 1);
          }
          playBeep(540, 0.025, "square", 0.03);
          return;
        }
        if (pt.x >= 225 && pt.x <= 266 && pt.y >= 108 && pt.y <= 127) {
          if (skillScroll < maxScroll) {
            skillScroll++;
            if (subIdx < skillScroll) subIdx = skillScroll;
          } else {
            subIdx = Math.min(totalRows - 1, subIdx + 1);
          }
          playBeep(460, 0.025, "square", 0.03);
          return;
        }
        const start = Math.max(0, Math.min(maxScroll, skillScroll));
        for (let i = 0; i < 4; i++) {
          const idx = start + i;
          if (idx >= totalRows) break;
          const y = 130 + i * 19;
          if (pt.x >= 20 && pt.x <= W - 20 && pt.y >= y - 2 && pt.y <= y + 15) {
            // Su touch: 1° tap seleziona e mostra la descrizione, 2° tap conferma (tranne "Torna indietro")
            if (e.pointerType === "touch" && subIdx !== idx && idx !== SKILLS.length) {
              subIdx = idx;
              playBeep(520, 0.025, "square", 0.03);
            } else {
              subIdx = idx;
              extraKeys.confirm = true;
            }
            return;
          }
        }
        return;
      }

      if (bState === "submenu_bag") {
        if (pt.x >= 340 && pt.x <= W - 16 && pt.y >= 106 && pt.y <= 122) {
          extraKeys.back = true;
          return;
        }
        for (let idx = 0; idx < 6; idx++) {
          const y = 124 + idx * 14;
          if (pt.x >= 20 && pt.x <= W - 20 && pt.y >= y - 1 && pt.y <= y + 12) {
            if (e.pointerType === "touch" && subIdx !== idx && idx !== 5) {
              subIdx = idx;
              playBeep(520, 0.025, "square", 0.03);
            } else {
              subIdx = idx;
              extraKeys.confirm = true;
            }
            return;
          }
        }
        return;
      }

      if (bState === "gameover" && bTime > 0.35) {
        for (let idx = 0; idx < 3; idx++) {
          const y = 156 + idx * 24;
          if (pt.x >= 40 && pt.x <= W - 40 && pt.y >= y && pt.y <= y + 20) {
            gameoverIdx = idx;
            extraKeys.confirm = true;
            return;
          }
        }
      }
    });

    // Hover col mouse su PC
    overlay.canvas.addEventListener("pointermove", (e) => {
      if (closed || e.pointerType !== "mouse") return;
      const pt = toBossCoords(e);
      let hover = false;

      if (bState === "menu") {
        for (let idx = 0; idx < 4; idx++) {
          const bx = 26 + (idx % 2) * 218;
          const by = 132 + Math.floor(idx / 2) * 40;
          if (pt.x >= bx && pt.x <= bx + 210 && pt.y >= by && pt.y <= by + 34) {
            if (menuIdx !== idx) { menuIdx = idx; playBeep(520, 0.02, "square", 0.02); }
            hover = true;
            break;
          }
        }
      } else if (bState === "submenu_bag") {
        if (pt.x >= 340 && pt.x <= W - 16 && pt.y >= 106 && pt.y <= 122) hover = true;
        for (let idx = 0; idx < 6; idx++) {
          const y = 124 + idx * 14;
          if (pt.x >= 20 && pt.x <= W - 20 && pt.y >= y - 1 && pt.y <= y + 12) {
            if (subIdx !== idx) { subIdx = idx; playBeep(500, 0.02, "square", 0.02); }
            hover = true;
            break;
          }
        }
      } else if (bState === "submenu_skill") {
        if (pt.y >= 108 && pt.y <= 127 && ((pt.x >= 184 && pt.x <= 266) || (pt.x >= 340 && pt.x <= W - 16))) {
          hover = true;
        }
        const totalRows = SKILLS.length + 1;
        const start = Math.max(0, Math.min(totalRows - 4, skillScroll));
        for (let i = 0; i < 4; i++) {
          const idx = start + i;
          if (idx >= totalRows) break;
          const y = 130 + i * 19;
          if (pt.x >= 20 && pt.x <= W - 20 && pt.y >= y - 2 && pt.y <= y + 15) {
            if (subIdx !== idx) { subIdx = idx; playBeep(500, 0.02, "square", 0.02); }
            hover = true;
            break;
          }
        }
      } else if (bState === "gameover") {
        for (let idx = 0; idx < 3; idx++) {
          const y = 156 + idx * 24;
          if (pt.x >= 40 && pt.x <= W - 40 && pt.y >= y && pt.y <= y + 20) {
            if (gameoverIdx !== idx) { gameoverIdx = idx; playBeep(500, 0.02, "square", 0.02); }
            hover = true;
            break;
          }
        }
      } else if (bState === "intro" || bState === "msg" || bState === "timing" || bState === "credits") {
        hover = true;
      }

      overlay.canvas.style.cursor = hover ? "pointer" : "default";
    });

    // Rotellina mouse per scorrere la lista Abilità su PC
    overlay.canvas.addEventListener("wheel", (e) => {
      if (closed || bState !== "submenu_skill") return;
      e.preventDefault();
      const totalRows = SKILLS.length + 1;
      const maxScroll = Math.max(0, totalRows - 4);
      const nextScroll = Math.max(0, Math.min(maxScroll, skillScroll + (e.deltaY > 0 ? 1 : -1)));
      if (nextScroll !== skillScroll) {
        skillScroll = nextScroll;
        subIdx = Math.max(skillScroll, Math.min(skillScroll + 3, subIdx));
        playBeep(e.deltaY > 0 ? 460 : 540, 0.02, "square", 0.025);
      }
    }, { passive: false });

    // Avvio normale o debug diretto su una fase specifica
    if (debugOpts && typeof debugOpts.startPhase === "number") {
      const idx = Math.max(0, Math.min(3, debugOpts.startPhase - 1));
      party.hp = debugOpts.hp ?? (idx === 0 ? 250 : 210);
      party.sp = debugOpts.sp ?? (idx === 0 ? 100 : 75);
      party.cassaCd = 0;
      if (debugOpts.bag) Object.assign(bag, debugOpts.bag);
      else if (idx === 3) Object.assign(bag, { kinder: 2, campari: 2, canna: 1, the: 2 });
      initPhase(idx, "debug");
    } else {
      initPhase(0, "fresh");
    }

    // ----------------------------------------
    // LOOP PRINCIPALE BATTAGLIA FINALE
    // ----------------------------------------
    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      bTime += dt;

      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);
      if (boss.hurtTimer > 0) boss.hurtTimer = Math.max(0, boss.hurtTimer - dt);

      for (let i = floatingNums.length - 1; i >= 0; i--) {
        floatingNums[i].y -= 22 * dt;
        floatingNums[i].life -= dt;
        if (floatingNums[i].life <= 0) floatingNums.splice(i, 1);
      }

      if (bState === "intro") {
        if (bTime > 0.35 && pressedConfirm()) {
          queueMsgs(PHASES[boss.phaseIdx].introLines, () => {
            bState = "menu";
            bTime = 0;
          });
        }
      } else if (bState === "msg") {
        if (bTime > 0.18 && (pressedConfirm() || pressedBack())) {
          playBeep(560, 0.03, "square", 0.03);
          msgQueue.shift();
          bTime = 0;
          if (msgQueue.length === 0) {
            const cb = msgAfter;
            msgAfter = null;
            if (typeof cb === "function") cb();
            else bState = "menu";
          }
        }
      } else if (bState === "menu") {
        if (justPressed("left") || justPressed("right")) {
          menuIdx = menuIdx ^ 1;
          playBeep(520, 0.03, "square", 0.03);
        } else if (justPressed("up") || justPressed("down")) {
          menuIdx = (menuIdx + 2) % 4;
          playBeep(460, 0.03, "square", 0.03);
        } else if (pressedConfirm()) {
          playBeep(660, 0.04, "square", 0.035);
          if (menuIdx === 0) {
            if (canUseUltimate()) {
              ult.played = true;
              ult.step = 0;
              ult.timer = 0.72;
              bState = "ultimate";
              bTime = 0;
              EXTRA.playJingle([440, 554, 659, 880], 0.07, "square", 0.05);
            } else {
              startTimingBar("ATTACCO DI SQUADRA", 1.45, 0.125, (mult, isCrit) => {
                party.sp = Math.min(party.maxSp, party.sp + BOSS_BALANCE.basicSp);
                const res = dealDamageToBoss(Math.round(BOSS_BALANCE.basicDmg * mult), { crit: isCrit });
                queueMsgs([
                  res.missed
                    ? `Attacco mancato! (+${BOSS_BALANCE.basicSp} SP)`
                    : `Attacco di squadra a segno (-${res.dmg} HP, +${BOSS_BALANCE.basicSp} SP)!`,
                  ...res.notes
                ], endPlayerTurn);
              });
            }
          } else if (menuIdx === 1) {
            subIdx = 0;
            skillScroll = 0;
            bState = "submenu_skill";
            bTime = 0;
          } else if (menuIdx === 2) {
            subIdx = 0;
            bState = "submenu_bag";
            bTime = 0;
          } else if (menuIdx === 3) {
            party.defending = true;
            party.sp = Math.min(party.maxSp, party.sp + BOSS_BALANCE.defendSp);
            party.hp = Math.min(party.maxHp, party.hp + BOSS_BALANCE.defendHp);
            EXTRA.playJingle([392, 523], 0.05, "triangle", 0.04);
            spawnFloat(`+${BOSS_BALANCE.defendHp} HP / +${BOSS_BALANCE.defendSp} SP`, "#90e0ef", 110, 210);
            queueMsgs([
              `La compagnia serra i ranghi in DIFESA (-${Math.round(BOSS_BALANCE.defendDr * 100)}% danni), recupera +${BOSS_BALANCE.defendSp} SP e +${BOSS_BALANCE.defendHp} HP!`
            ], endPlayerTurn);
          }
        }
      } else if (bState === "submenu_skill") {
        const totalRows = SKILLS.length + 1;
        const backIdx = SKILLS.length;
        if (justPressed("up")) {
          subIdx = (subIdx + totalRows - 1) % totalRows;
          ensureSkillVisible();
          playBeep(540, 0.025, "square", 0.03);
        } else if (justPressed("down")) {
          subIdx = (subIdx + 1) % totalRows;
          ensureSkillVisible();
          playBeep(460, 0.025, "square", 0.03);
        } else if (pressedBack()) {
          returnToMainMenu();
        } else if (pressedConfirm()) {
          if (subIdx === backIdx) returnToMainMenu();
          else executeSkill(SKILLS[subIdx]);
        }
      } else if (bState === "submenu_bag") {
        const totalBagRows = 6;
        const backIdx = 5;
        if (justPressed("up")) {
          subIdx = (subIdx + totalBagRows - 1) % totalBagRows;
          playBeep(540, 0.025, "square", 0.03);
        } else if (justPressed("down")) {
          subIdx = (subIdx + 1) % totalBagRows;
          playBeep(460, 0.025, "square", 0.03);
        } else if (pressedBack()) {
          returnToMainMenu();
        } else if (pressedConfirm()) {
          if (subIdx === backIdx) returnToMainMenu();
          else executeBagItem(subIdx);
        }
     } else if (bState === "timing") {
        if (pressedConfirm()) {
          let dist = Math.abs(timing.cursor - timing.zoneCenter);

          // Compensa il ritardo fisico del touchscreen (~55 ms) senza penalizzare schermi già reattivi
          if (lastInputWasTouch && timing.history.length > 0) {
            const targetTs = ts - 55;
            let closest = timing.history[0];
            for (let i = 0; i < timing.history.length; i++) {
              if (Math.abs(timing.history[i].ts - targetTs) < Math.abs(closest.ts - targetTs)) {
                closest = timing.history[i];
              }
            }
            dist = Math.min(dist, Math.abs(closest.cursor - timing.zoneCenter));
          }

          let mult = 0.72;
          let isCrit = false;
          if (dist <= timing.zoneHalf * 0.45) { mult = 1.48; isCrit = true; }
          else if (dist <= timing.zoneHalf) { mult = 1.22; isCrit = true; }
          else if (dist <= timing.zoneHalf * 2.1) { mult = 0.98; }
          if (typeof timing.onResolve === "function") timing.onResolve(mult, isCrit);
        } else {
          timing.history.push({ ts, cursor: timing.cursor });
          while (timing.history.length > 10) timing.history.shift();

          timing.cursor += timing.dir * timing.speed * dt;
          if (timing.cursor >= 1) { timing.cursor = 1; timing.dir = -1; }
          if (timing.cursor <= 0) { timing.cursor = 0; timing.dir = 1; }
        }
      } else if (bState === "dodge") {
        if (dodge.invuln > 0) dodge.invuln = Math.max(0, dodge.invuln - dt);

        const inv = party.glitchInvert ? -1 : 1;
        let dx = 0, dy = 0;
        if (inputDown.left) dx -= inv;
        if (inputDown.right) dx += inv;
        if (inputDown.up) dy -= inv;
        if (inputDown.down) dy += inv;
        if (dx !== 0 && dy !== 0) { dx *= 0.707; dy *= 0.707; }

        const faceSpeedBoost = party.armorTurns > 0 ? 1.1 : 1.0;
        const spd = (inputDown.b ? 82 : 138) * faceSpeedBoost;
        dodge.px = Math.max(ARENA.x + 8, Math.min(ARENA.x + ARENA.w - 8, dodge.px + dx * spd * dt));
        dodge.py = Math.max(ARENA.y + 8, Math.min(ARENA.y + ARENA.h - 8, dodge.py + dy * spd * dt));

        updateDodgePattern(dt);

        if (bState === "dodge") {
          dodge.timeLeft -= dt;
          if (dodge.timeLeft <= 0) {
            endBossDodgeTurn();
          }
        }
      } else if (bState === "ultimate") {
        ult.timer -= dt;
        if (ult.timer <= 0) {
          ult.step++;
          shakeTimer = 0.25;
          flashColor = "#ffffff";
          flashTimer = 0.15;
          boss.hurtTimer = 0.35;
          EXTRA.playJingle([523 + ult.step * 70, 784 + ult.step * 60], 0.045, "square", 0.05);

          if (ult.step >= ult.members.length) {
            boss.hp = 0;
            handlePhaseDefeated();
          } else {
            ult.timer = 0.72;
          }
        }
      } else if (bState === "gameover") {
        if (bTime > 0.35) {
          if (justPressed("up")) {
            gameoverIdx = (gameoverIdx + 2) % 3;
            playBeep(540, 0.025, "square", 0.03);
          } else if (justPressed("down")) {
            gameoverIdx = (gameoverIdx + 1) % 3;
            playBeep(460, 0.025, "square", 0.03);
          } else if (pressedConfirm()) {
            if (gameoverIdx === 0) {
              initPhase(boss.phaseIdx, "retry");
            } else if (gameoverIdx === 1) {
              initPhase(0, "fresh");
            } else {
              escapeToMap();
              return;
            }
          }
        }
       } else if (bState === "credits") {
   if (!window.LEADERBOARD_TYPING) {
     creditsY -= 26 * dt;
     if (creditsY < -440) creditsY = -440;
     if (bTime > 1.2 && pressedConfirm()) {
       finishVictory();
       return;
     }
   }
 }


      overlay.endFrame();
      extraKeys.back = false;
      extraKeys.confirm = false;
if (overlay.canvas.dataset.state !== bState) overlay.canvas.dataset.state = bState;
      const isDodgeNow = bState === "dodge";
      if (isDodgeNow !== lastDodgeAttr) {
        lastDodgeAttr = isDodgeNow;
        overlay.canvas.dataset.dodge = isDodgeNow ? "1" : "0";
      }
      // --- RENDER ---
      oc.save();
      if (shakeTimer > 0) {
        oc.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5);
      }

      if (bState === "credits") {
        drawCredits(ts);
      } else {
        drawBattleBase(ts);

        if (bState === "intro") {
          const pm = PHASES[boss.phaseIdx];
          drawBox(46, 128, W - 92, 102, pm.accent);
          oc.textAlign = "center";
          oc.fillStyle = pm.accent;
          oc.font = "bold 14px monospace";
          oc.fillText(`FASE ${pm.num}/4`, W / 2, 154);
          oc.fillStyle = "#ffffff";
          oc.font = "bold 13px monospace";
          oc.fillText(pm.name, W / 2, 178);
          oc.fillStyle = "#06d6a0";
          oc.font = "bold 11px monospace";
          oc.fillText("PREMI [A] PER COMBATTERE!", W / 2, 212);
        } else if (bState === "menu") {
          drawMainMenu(ts);
        } else if (bState === "submenu_skill") {
          drawSubmenuSkill(ts);
        } else if (bState === "submenu_bag") {
          drawSubmenuBag(ts);
        } else if (bState === "timing") {
          drawTimingBox();
        } else if (bState === "dodge") {
          drawDodgeArena(ts);
        } else if (bState === "msg") {
          drawMsgBox(msgQueue);
        } else if (bState === "ultimate") {
          const cur = ult.members[Math.min(ult.members.length - 1, ult.step)];
          drawBox(38, 134, W - 76, 92, cur.col);
          oc.textAlign = "center";
          oc.fillStyle = cur.col;
          oc.font = "bold 15px monospace";
          oc.fillText(`★ ${cur.name} ★`, W / 2, 166);
          oc.fillStyle = "#ffffff";
          oc.font = "bold 12px monospace";
          oc.fillText(cur.move, W / 2, 196);
        } else if (bState === "gameover") {
          drawGameOverMenu();
        }

        floatingNums.forEach((f) => {
          oc.fillStyle = f.color;
          oc.font = "bold 13px monospace";
          oc.textAlign = "center";
          oc.fillText(f.text, f.x, f.y);
        });

        if (flashTimer > 0) {
          oc.fillStyle = flashColor;
          oc.globalAlpha = Math.min(0.6, flashTimer * 3);
          oc.fillRect(0, 0, W, H);
          oc.globalAlpha = 1;
        }
      }

      oc.restore();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  // ----------------------------------------
  // 7. SIMULATORE & TEST RAPIDO DA CONSOLE (window.BOSS_TEST)
  // ----------------------------------------
  function runBossSimulation(nRuns = 600) {
    const cfg = BOSS_BALANCE;
    const profiles = [
      { name: "1° Tent. (Spam cieco)",    strategy: "spam",     crit: 0.25, hits: [1.8, 2.0, 2.2, 2.5] },
      { name: "1° Tent. (Impara)",        strategy: "learning", crit: 0.30, hits: [1.55, 1.75, 1.95, 2.2] },
      { name: "2° Tent. (Strategia)",     strategy: "smart",    crit: 0.45, hits: [1.1, 1.2, 1.35, 1.6] },
      { name: "2° Tent. (Riflessi bassi)",strategy: "smart",    crit: 0.35, hits: [1.35, 1.5, 1.65, 1.85] },
      { name: "Esperto",                  strategy: "expert",   crit: 0.70, hits: [0.5, 0.6, 0.75, 0.95] }
    ];

    const table = [];
    let t2Usage = null;

    profiles.forEach((prof) => {
      let wins = 0;
      const ko = [0, 0, 0, 0];
      let sumTurns = 0, sumHp = 0, sumItems = 0;
      const usage = {};
      const rec = (k) => { usage[k] = (usage[k] || 0) + 1; };

      for (let r = 0; r < nRuns; r++) {
        let hp = 250, sp = 100, cassaCd = 0, alive = true, totalTurns = 0;
        const bag = { kinder: 3, campari: 3, canna: 2, the: 2 };

        for (let p = 0; p < 4 && alive; p++) {
          const maxB = cfg.phaseHp[p];
          let bHp = maxB, turn = 0;
          let evasive = (p === 0), jealous = (p === 2), iron = false, charge = 0;
          let silenced = [], glitch = false;
          let criCd = 0, markT = 0, armorT = 0, smokeT = 0, bassT = 0, bleedT = 0;

          if (p > 0) {
            hp = Math.min(250, hp + cfg.phaseHealHp);
            sp = Math.min(100, sp + cfg.phaseHealSp);
          }

          while (bHp > 0 && alive) {
            totalTurns++;
            if (totalTurns > 65) { alive = false; break; }
            if (p === 3 && bHp <= Math.ceil(maxB * 0.14)) { bHp = 0; break; }

            let defending = false, tea = false, acted = false;
            const smart = prof.strategy === "smart" || prof.strategy === "expert" || (prof.strategy === "learning" && Math.random() < 0.5);
            const tMult = () => {
              const x = Math.random();
              return x < prof.crit ? 1.32 : x < prof.crit + 0.45 ? 1.0 : 0.78;
            };
            const hitBoss = (raw, o = {}) => {
              let d = raw;
              if (evasive && !o.ignEv && markT === 0 && Math.random() < 0.65) return 0;
              if (markT > 0) d *= cfg.croseMult;
              if (bassT > 0) d *= cfg.cassaMult;
              if (jealous) {
                if (o.brkJ) jealous = false;
                else if (!o.ignS) d *= 0.35;
              }
              if (iron) {
                if (o.brkI) iron = false;
                else if (!o.ignS) d *= 0.25;
              }
              bHp = Math.max(0, bHp - Math.max(8, Math.round(d)));
              return d;
            };

            if (charge === 1 && (prof.strategy === "smart" || prof.strategy === "expert" || (prof.strategy === "learning" && Math.random() < 0.45))) {
              if (bag.the > 0) { bag.the--; tea = true; hp = Math.min(250, hp + 50); rec("the"); acted = true; }
              else if (armorT === 0 && !silenced.includes("face") && sp >= 22 && hp > 120) {
                sp -= 22; armorT = 2; hp = Math.min(250, hp + cfg.faceHeal); rec("face"); acted = true;
              } else {
                defending = true; sp = Math.min(100, sp + cfg.defendSp); hp = Math.min(250, hp + cfg.defendHp); rec("defend"); acted = true;
              }
            }

            if (!acted) {
              const kTh = (prof.strategy === "smart" || prof.strategy === "expert") ? 85 : 115;
              if (hp <= kTh && bag.kinder > 0) { bag.kinder--; hp = Math.min(250, hp + 135); rec("kinder"); acted = true; }
              else if ((prof.strategy === "spam" || prof.strategy === "learning") && p < 3 && hp <= 110 && bag.the > 0 && Math.random() < 0.4) {
                bag.the--; tea = true; hp = Math.min(250, hp + 50); rec("the"); acted = true;
              }
            }

            if (!acted && smart) {
              if ((silenced.length >= 2 || (glitch && silenced.length >= 1)) && bag.canna > 0) {
                bag.canna--; silenced = []; glitch = false; hp = Math.min(250, hp + 35); sp = Math.min(100, sp + 25); rec("canna"); acted = true;
              } else if ((glitch || (evasive && p === 0)) && !silenced.includes("pippo") && sp >= 18 && smokeT === 0) {
                sp -= 18; glitch = false; evasive = false; if (silenced.length) silenced.shift(); smokeT = 2; hitBoss(cfg.pippoDmg, { ignEv: true }); rec("pippo"); acted = true;
              } else if (jealous && !silenced.includes("ema") && sp >= 22) {
                sp -= 22; hitBoss(cfg.emaDmg * tMult(), { ignEv: true, brkJ: true }); bleedT = 2; rec("ema"); acted = true;
              } else if (iron && criCd === 0 && !silenced.includes("cri") && sp >= 32) {
                sp -= 32; criCd = 2; hitBoss(cfg.criDmg * tMult(), { brkI: true }); rec("cri"); acted = true;
              } else if ((iron || jealous) && !silenced.includes("albi") && sp >= 26) {
                sp -= 26; hitBoss(cfg.albiDmg * tMult(), { ignS: true }); rec("albi"); acted = true;
              } else if (cassaCd === 0 && (glitch || (p >= 1 && bHp > 220))) {
                cassaCd = cfg.cassaCd; glitch = false; evasive = false; hitBoss(cfg.cassaDmg, { ignEv: true }); bassT = 3; rec("cassa"); acted = true;
              } else if (markT === 0 && !silenced.includes("crose") && sp >= 16 && (evasive || bHp > 260)) {
                sp -= 16; evasive = false; hitBoss(cfg.croseDmg, { ignEv: true }); markT = 4; rec("crose"); acted = true;
              } else if (armorT === 0 && !silenced.includes("face") && sp >= 22 && p >= 1 && hp < 175 && bHp > 180) {
                sp -= 22; armorT = 2; hp = Math.min(250, hp + cfg.faceHeal); rec("face"); acted = true;
              }
            }

            if (!acted && sp < 20) {
              if ((prof.strategy === "smart" || prof.strategy === "expert") && hp < 160 && !(p === 3 && bag.campari > 0)) {
                defending = true; sp = Math.min(100, sp + cfg.defendSp); hp = Math.min(250, hp + cfg.defendHp); rec("defend"); acted = true;
              } else if (bag.campari > 0) {
                bag.campari--; sp = Math.min(100, sp + cfg.campariSp); hp = Math.min(250, hp + 25); rec("campari"); acted = true;
              } else {
                defending = true; sp = Math.min(100, sp + cfg.defendSp); hp = Math.min(250, hp + cfg.defendHp); rec("defend"); acted = true;
              }
            }

            if (!acted) {
              if (prof.strategy === "spam") {
                if (criCd === 0 && !silenced.includes("cri") && sp >= 32) {
                  sp -= 32; criCd = 2; hitBoss(cfg.criDmg * tMult(), { brkI: true }); rec("cri");
                } else if (!silenced.includes("albi") && sp >= 26) {
                  sp -= 26; hitBoss(cfg.albiDmg * tMult(), { ignS: true }); rec("albi");
                } else {
                  sp = Math.min(100, sp + cfg.basicSp); hitBoss(cfg.basicDmg * tMult()); rec("basic");
                }
              } else {
                if (hp <= 145 && !silenced.includes("nick") && sp >= 18) {
                  sp -= 18; hp = Math.min(250, hp + cfg.nickHeal); hitBoss(cfg.nickDmg, { ignEv: true }); rec("nick");
                } else if (criCd === 0 && !silenced.includes("cri") && sp >= 32 && !evasive) {
                  sp -= 32; criCd = 2; hitBoss(cfg.criDmg * tMult(), { brkI: true }); rec("cri");
                } else if (!silenced.includes("ema") && sp >= 22 && bleedT === 0 && bHp > 180) {
                  sp -= 22; hitBoss(cfg.emaDmg * tMult(), { ignEv: true, brkJ: true }); bleedT = 2; rec("ema");
                } else if (!silenced.includes("albi") && sp >= 26) {
                  sp -= 26; hitBoss(cfg.albiDmg * tMult(), { ignS: true }); rec("albi");
                } else if (!silenced.includes("nick") && sp >= 18) {
                  sp -= 18; hp = Math.min(250, hp + cfg.nickHeal); hitBoss(cfg.nickDmg, { ignEv: true }); rec("nick");
                } else {
                  sp = Math.min(100, sp + cfg.basicSp); hitBoss(cfg.basicDmg * tMult()); rec("basic");
                }
              }
            }

            if (bHp <= 0) break;
            if (cassaCd > 0) cassaCd--;
            if (criCd > 0) criCd--;
            if (bassT > 0) bassT--;
            if (markT > 0) markT--;

            turn++;
            let firing = false;
            if (p === 0 && !evasive && turn % 2 === 0 && markT === 0) evasive = true;
            else if (p === 1) {
              sp = Math.max(0, sp - cfg.p2SpDrain);
              if (turn % 2 === 1 && silenced.length < 2) {
                const pool = ["pippo", "crose", "albi", "face", "ema", "cri"].filter((id) => !silenced.includes(id));
                if (pool.length) silenced.push(pool[Math.floor(Math.random() * pool.length)]);
              }
            } else if (p === 2) {
              if (turn % 2 === 1 && silenced.length < 2) {
                const pool = ["cri", "albi", "face", "crose", "ema", "pippo"].filter((id) => !silenced.includes(id));
                if (pool.length) silenced.push(pool[Math.floor(Math.random() * pool.length)]);
              }
              if (!jealous && turn % 3 === 0) { jealous = true; bHp = Math.min(maxB, bHp + cfg.p3ShieldHeal); }
            } else if (p === 3) {
              if (charge === 1) { firing = true; charge = 0; }
              else if (turn % 3 === 0) charge = 1;
              else if (turn % 3 === 1 && !iron) iron = true;
              else if (turn % 3 === 2) glitch = true;
            }

            let expHits = prof.hits[p];
            if (smokeT > 0) expHits *= 0.65;
            if (armorT > 0) expHits *= 0.90;
            if (glitch) expHits *= 1.35;
            if (firing) expHits *= 1.25;

            let hits = 0;
            for (let k = 0; k < 5; k++) if (Math.random() < Math.min(0.95, expHits / 5)) hits++;
            if (expHits >= 1.5 && Math.random() < 0.30) hits++;

            const perHit = firing ? cfg.annihilationDmg : cfg.hitDmg[p];
            for (let h = 0; h < hits; h++) {
              if (tea) continue;
              let d = perHit;
              if (defending) d *= (1 - cfg.defendDr);
              if (armorT > 0) d *= (1 - cfg.faceDr);
              hp = Math.max(0, hp - Math.max(5, Math.round(d)));
              if (hp <= 0) { alive = false; break; }
            }

            if (!alive) { ko[p]++; break; }

            if (bleedT > 0 && bHp > 0) {
              bHp = Math.max(0, bHp - cfg.bleedDmg);
              bleedT--;
            }
            sp = Math.min(100, sp + (hits === 0 ? 12 : 6));
            glitch = false;
            if (armorT > 0) armorT--;
            if (smokeT > 0) smokeT--;
          }
        }

        if (alive) {
          wins++;
          sumTurns += totalTurns;
          sumHp += hp;
          sumItems += bag.kinder + bag.campari + bag.canna + bag.the;
        }
      }

      table.push({
        Profilo: prof.name,
        "Vittoria %": `${(100 * wins / nRuns).toFixed(1)}%`,
        "KO P1/P2/P3/P4": ko.map((x) => `${Math.round(100 * x / nRuns)}%`).join(" / "),
        "Turni (win)": wins ? (sumTurns / wins).toFixed(1) : "-",
        "HP fin": wins ? Math.round(sumHp / wins) : "-",
        "Scorte fin": wins ? (sumItems / wins).toFixed(1) : "-"
      });

      if (prof.name === "2° Tent. (Strategia)") {
        const tot = Object.values(usage).reduce((a, b) => a + b, 0) || 1;
        t2Usage = Object.entries(usage)
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => `${k}: ${(100 * v / tot).toFixed(1)}%`)
          .join(" | ");
      }
    });

    console.table(table);
    if (t2Usage) console.log("Distribuzione mosse (2° Tentativo):", t2Usage);
    return table;
  }

  window.BOSS_TEST = {
    config: BOSS_BALANCE,
    simulate: runBossSimulation,
    startPhase(phaseNum = 1, opts = {}) {
      startBossBattle(g, true, { startPhase: phaseNum, ...opts });
    }
  };
})();