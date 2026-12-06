// ==========================================
// EXTRA/PIPPO.JS - Quest di Pippo (Indizio doppio, 5€, Sigarette e Parchetto)
// ==========================================
(function () {
  if (!window.EXTRA) return;

  // ----------------------------------------
  // 1. LE 5 MONETINE DA 1€
  // ----------------------------------------
  const COINS = [
    {
      id: "moneta_dehor",
      flag: "coin_pippo_dehor",
      mapId: "valla",
      x: 7,
      y: 23,
      msg: "Hai trovato 1€ nel dehor del Bar Diego! Sarà caduto a qualcuno durante l'aperitivo."
    },
    {
      id: "moneta_basket",
      flag: "coin_pippo_basket",
      mapId: "valla",
      x: 24,
      y: 24,
      msg: "Hai trovato 1€ a metà del campetto da basket «Noi»!"
    },
    {
      id: "moneta_fontana",
      flag: "coin_pippo_fontana",
      mapId: "valla",
      x: 26,
      y: 17,
      msg: "Hai trovato 1€ vicino alla Fontana! Qualcuno ha espresso un desiderio ma ha mancato la vasca."
    },
    {
      id: "moneta_erba",
      flag: "coin_pippo_erba",
      mapId: "valla",
      x: 40,
      y: 2,
      msg: "Hai trovato 1€ nascosto nell'erba alta a Nord-Est! Chissà da quanto tempo era lì."
    },
    {
      id: "moneta_pale",
      flag: "coin_pippo_pale",
      mapId: "pale_pippo",
      x: 3,
      y: 7,
      msg: "Hai trovato 1€ sul pavimento della Pale! Sarà scivolato dalla tasca di Pippo mentre faceva panca."
    }
  ];

  function countCoins() {
    return COINS.reduce((acc, c) => acc + (g.getFlag(c.flag) ? 1 : 0), 0);
  }

  function hasClue() {
    return Boolean(g.getFlag("pippo_clue_found"));
  }

  function syncSpiccioliItem() {
    const n = countCoins();
    if (!hasClue()) {
      EXTRA.addItem(
        "spiccioli",
        n === 1 ? "1 Euro" : `${n} Euro (${n} monete)`,
        "Qualche moneta da 1€ trovata in giro per Vallà. Prima o poi tornerà utile!"
      );
      return;
    }

    EXTRA.addItem(
      "spiccioli",
      n >= 5 ? "5 Euro (5 monete)" : `Spiccioli (${n}€ / 5€)`,
      n >= 5
        ? "Cinque monete da 1€ pronte per il distributore H24!"
        : `Hai raccolto ${n} monete da 1€ in giro per Vallà. Te ne servono 5 in totale.`
    );
  }

  function discoverClue(game) {
    if (game.getFlag("pippo_clue_found")) return;
    game.setFlag("pippo_clue_found", true);
    syncSpiccioliItem();
    EXTRA.patchEntity("bar_valla", "barista", { questMarker: null });
    EXTRA.playJingle([440, 554, 659], 0.07, "triangle", 0.045);
  }

  function getCoinsReactionLine() {
    const n = countCoins();
    if (n >= 5) {
      return "Perfetto, ho già 5€ in tasca! Corro subito al Distributore H24 fuori dal Tabacchino!";
    }
    if (n > 0) {
      return `Al distributore del Tabacchino costano 5€... in tasca ho già ${n}€, devo trovare gli ultimi ${5 - n}€ in giro per Vallà!`;
    }
    return "Al distributore del Tabacchino costano 5€, ma ho le tasche vuote! Vediamo se trovo qualche moneta da 1€ in giro per Vallà.";
  }

  // Oggetti della quest nello zaino
  syncSpiccioliItem();
  EXTRA.addItem(
    "sigarette",
    "Pacchetto di sigarette",
    "Comprate al distributore H24. Se le porti al tavolone del Parchetto succederà sicuramente qualcosa..."
  );

  // ----------------------------------------
  // 2. REGISTRAZIONE QUEST NEL RIQUADRO HUD & MENU
  // ----------------------------------------
  EXTRA.registerQuest("pippo", (game) => {
    if (game.hasFriend("pippo")) {
      return {
        title: "Evoca Pippo",
        short: "Pippo è nella compagnia!",
        details: "Pippo si è unito al gruppo.",
        done: true,
        priority: 100
      };
    }

    if (!game.getFlag("pippo_clue_found")) {
      return {
        title: "Dove sono finiti tutti?",
        short: "Esplora Vallà e cerca indizi",
        details: "La compagnia è sparita nel nulla! Fai un giro per Vallà: controlla dentro le case degli amici o passa al Bar Diego per scoprire qualcosa.",
        done: false,
        priority: 100
      };
    }

    if (game.getFlag("pippo_spawned")) {
      return {
        title: "Evoca Pippo",
        short: "Parla con Pippo al Parchetto",
        details: "Pippo è spuntato al tavolone del Parchetto! Parlagli e offrigli le sigarette.",
        done: false,
        priority: 100
      };
    }

    if (game.hasItem("sigarette")) {
      return {
        title: "Evoca Pippo",
        short: "Porta le sigarette al Parchetto",
        details: "Hai le sigarette nello zaino! Appoggiale sul tavolone centrale del Parchetto di Vallà.",
        done: false,
        priority: 100
      };
    }

    const n = countCoins();
    if (n >= 5) {
      return {
        title: "Evoca Pippo",
        short: "Compra le sigarette (5€)",
        details: "Hai trovato tutti i 5€! Vai al Distributore H24 fuori dal Tabacchino per comprare le sigarette.",
        done: false,
        priority: 100
      };
    }

    return {
      title: "Evoca Pippo",
      short: `Trova 5€ per le sigarette (${n}/5)`,
      details: "Per far comparire Pippo devi comprargli le sigarette (5€ al Distributore H24 del Tabacchino) e portarle al Parchetto. Cerca 5 monete da 1€ in giro per Vallà!",
      done: false,
      priority: 100
    };
  });

  // ----------------------------------------
  // 3. SCOPERTA INDIZIO — PISTA A: CASA DI PIPPO (PC + TAVOLO)
  // ----------------------------------------
  [6, 7].forEach((cx) => {
    EXTRA.setInteract("casa_pippo", `pc_pippo_${cx}`, (game) => {
      if (!game.hasFriend("pippo") && !hasClue()) {
        discoverClue(game);
        game.say("PC DI PIPPO", [
          "Sullo schermo è aperto Visual Studio Code con la mappa di Vallà... ma Pippo non c'è!",
          "Attaccato al monitor però c'è un post-it giallo: «PIANO B DI EMERGENZA: se sparisco nel nulla, lasciate un pacchetto di sigarette sul tavolone del Parchetto. Funziona sempre. -P»."
        ], () => {
          game.say("NICK", [getCoinsReactionLine()]);
        });
        return;
      }

      if (!game.hasFriend("pippo")) {
        game.say("PC DI PIPPO", [
          "Sul monitor c'è ancora il post-it di Pippo: «Sigarette sul tavolone del Parchetto — funziona sempre!»."
        ]);
        return;
      }

      game.say("PC DI PIPPO", [
        "Sullo schermo c'è aperto Visual Studio Code con la mappa di Vallà...",
        "Sembra che qualcuno stia programmando questo gioco!"
      ]);
    });
  });

  [8, 9].forEach((tx) => {
    [4, 5].forEach((ty) => {
      EXTRA.upsertEntity("casa_pippo", {
        id: `tavolo_pippo_${tx}_${ty}`,
        type: "invisible",
        x: tx,
        y: ty,
        interact: (game) => {
          if (!game.hasFriend("pippo") && !hasClue()) {
            discoverClue(game);
            game.say("TAVOLO DI PIPPO", [
              "Tra fogli sparsi e un accendino scarico trovi un biglietto scritto a pennarello:",
              "«Se sparisco nel nulla, non cercarmi: lascia un pacchetto di sigarette sul tavolone del Parchetto e arrivo al volo. -Pippo»."
            ], () => {
              game.say("NICK", [getCoinsReactionLine()]);
            });
            return;
          }

          game.say("TAVOLO DI PIPPO", [
            "Un tavolino pieno di appunti di ingegneria e un accendino scarico."
          ]);
        }
      });
    });
  });

  // ----------------------------------------
  // 4. SCOPERTA INDIZIO — PISTA B: BAR DIEGO
  // ----------------------------------------
  EXTRA.patchEntity("bar_valla", "barista", {
    questMarker: (!g.hasFriend("pippo") && !hasClue()) ? "!" : null,
    interact: (game) => {
      if (game.hasFriend("pippo")) {
        game.say("DIEGO", [
          "Grande Nick, hai già ritrovato Pippo! Te l'avevo detto che il trucco del parchetto non fallisce mai!",
          "In bocca al lupo per recuperare anche gli altri!"
        ]);
        return;
      }

      if (!hasClue()) {
        discoverClue(game);
        game.say("DIEGO", [
          "Ehi Nick! Meno male che almeno tu sei ancora in giro, stamattina la vostra compagnia è sparita nel nulla!",
          "Però conosco Pippo da una vita: basta appoggiare un pacchetto di sigarette nuove sul tavolone del Parchetto e si materializza in tre secondi.",
          "Al distributore H24 fuori dal Tabacchino costano 5€!"
        ], () => {
          game.say("NICK", [getCoinsReactionLine()]);
        });
        return;
      }

      if (game.getFlag("pippo_spawned")) {
        game.say("DIEGO", [
          "Pippo è già al Parchetto? Vai a dargli quelle sigarette prima che si innervosisca!"
        ]);
      } else if (game.hasItem("sigarette")) {
        game.say("DIEGO", [
          "Ottimo, hai preso le sigarette! Ora portale sul tavolone del Parchetto e preparati."
        ]);
      } else if (countCoins() >= 5) {
        game.say("DIEGO", [
          "Hai già messo insieme 5€? Passa subito al distributore H24 fuori dal Tabacchino!"
        ]);
      } else {
        game.say("DIEGO", [
          `Ti mancano ancora ${5 - countCoins()}€ per le sigarette al distributore del Tabacchino.`,
          "Fruga bene per Vallà: tra dehor, campetto «Noi», fontana, erba alta e la Pale di Pippo qualcuno perde sempre qualche moneta!"
        ]);
      }
    }
  });

  // ----------------------------------------
  // 5. PIAZZAMENTO DELLE 5 MONETE
  // ----------------------------------------
  COINS.forEach((coin) => {
    EXTRA.upsertEntity(coin.mapId, {
      id: coin.id,
      type: "coin",
      x: coin.x,
      y: coin.y,
      hidden: (s) => Boolean(s.flags[coin.flag]) || Boolean(s.flags.pippo_bought_cigs) || s.party.includes("pippo"),
      interact: (game) => {
        game.setFlag(coin.flag, true);
        syncSpiccioliItem();
        if (!game.hasItem("spiccioli")) {
          game.giveItem("spiccioli");
        } else {
          EXTRA.playItem();
        }

        const total = countCoins();
        const lines = [coin.msg];

        if (!hasClue()) {
          lines.push(
            total === 1
              ? "Me lo metto in tasca, un euro fa sempre comodo!"
              : `Me lo metto in tasca! Ora ho ${total}€ in spiccioli.`
          );
        } else if (total >= 5) {
          EXTRA.playSuccess();
          lines.push("Perfetto, sei arrivato a 5€! Ora puoi andare al Distributore H24 fuori dal Tabacchino a prendere le sigarette.");
        } else {
          lines.push(`Ora hai ${total}€ su 5€. Ne mancano ancora ${5 - total}!`);
        }

        game.say("MONETA DA 1€", lines);
      }
    });
  });

  // ----------------------------------------
  // 6. DISTRIBUTORE H24 E TABACCAIO
  // ----------------------------------------
  EXTRA.setInteract("valla", "distributore_tabacchino", (game) => {
    if (game.hasFriend("pippo") || game.getFlag("pippo_bought_cigs")) {
      game.say("DISTRIBUTORE H24", [
        "Il distributore automatico fuori dal Tabacchino! Sigarette sopra e Kinder Bueno White in prima fila.",
        "Peccato che hai speso gli ultimi spiccioli..."
      ]);
      return;
    }

    if (!hasClue()) {
      game.say("DISTRIBUTORE H24", [
        "Il distributore automatico fuori dal Tabacchino! Sigarette a 5€ e Kinder Bueno White a 2€.",
        "Al momento non mi serve comprare nulla... prima devo scoprire dove sono finiti i miei amici."
      ]);
      return;
    }

    const total = countCoins();
    if (total < 5) {
      game.say("DISTRIBUTORE H24", [
        "Sigarette: 5€ • Kinder Bueno White: 2€.",
        total === 0
          ? "Non hai neanche un euro in tasca! Cerca 5 monetine da 1€ in giro per Vallà."
          : `Al momento hai solo ${total}€... ti mancano ancora ${5 - total}€ per le sigarette!`
      ]);
      return;
    }

    game.ask("DISTRIBUTORE H24", "Hai 5€ pronti. Cosa vuoi comprare?", [
      {
        text: "Sigarette (5€)",
        action: () => {
          game.removeItem("spiccioli");
          game.setFlag("pippo_bought_cigs", true);
          game.giveItem("sigarette");
          EXTRA.playSuccess();
          game.say("DISTRIBUTORE H24", [
            "*CLUNK!* Hai preso un pacchetto di sigarette!",
            "Ora portale al tavolone del Parchetto e vediamo se funziona..."
          ]);
        }
      },
      {
        text: "Kinder Bueno White (2€)",
        action: () => {
          EXTRA.playError();
          game.say("NICK", [
            "Tentazione fortissima... ma se prendo il Kinder Bueno resto con 3€ e Pippo non si farà mai vivo!",
            "Prima la compagnia, gli snack dopo!"
          ]);
        }
      },
      {
        text: "Lascia stare",
        action: () => {}
      }
    ]);
  });

  EXTRA.setInteract("tabacchino_valla", "tabaccaio", (game) => {
    if (!game.hasFriend("pippo") && !hasClue()) {
      game.say("TABACCAIO", [
        "Buongiorno Nick! Hai una faccia strana... stai cercando il resto della compagnia?",
        "Fai un salto al Bar Diego qui vicino o controlla a casa di Pippo, magari scopri qualcosa!"
      ]);
      return;
    }

    if (!game.hasFriend("pippo") && !game.getFlag("pippo_bought_cigs")) {
      const n = countCoins();
      if (n < 5) {
        game.say("TABACCAIO", [
          "Cerchi le sigarette per far spuntare Pippo? Il distributore H24 qui fuori le vende a 5€!",
          "Se ti mancano spiccioli, prova a guardare nel dehor del Bar Diego, al campetto «Noi», dietro la fontana, nell'erba alta a nord-est... o giù nella Pale di Pippo!"
        ]);
        return;
      }
      game.say("TABACCAIO", [
        "Hai già i 5€? Usa pure il distributore automatico proprio qui fuori a destra!"
      ]);
      return;
    }

    game.say("TABACCAIO", [
      "Buongiorno Nick! Cerchi gratta e vinci, ricariche o hai già svaligiato il distributore di Kinder Bueno White fuori?"
    ]);
  });

  // ----------------------------------------
  // 7. PIPPO AL PARCHETTO (RIMOSSO DA CASA SUA)
  // ----------------------------------------
  EXTRA.removeEntity("casa_pippo", "pippo_npc");

  function askGiveCigarettes(game) {
    game.ask("PIPPO", "Dimmi la verità Nick... quelle sigarette sono per me?", [
      {
        text: "Tieni, sono tutte tue!",
        action: () => {
          game.removeItem("sigarette");
          game.recruitFriend("pippo");
          game.setFlag("quest_pippo", "done");
          EXTRA.playSuccess();
          game.say("PIPPO", [
            "SEI UN GRANDE NICK!! Ti giuro che ero bloccato nel nulla finché non ho sentito l'odore del pacchetto!",
            "Aspetta, ho già un'idea su da chi partire: Crose lascia sempre la sua posizione GPS in tempo reale aperta sul PC in Taverna!",
            "Andiamo a casa sua a controllare dove si è cacciato!"
          ], () => {
            game.say("SISTEMA", [
              "Pippo si è unito alla compagnia! (2/7)",
              "Le strade per Vedelago e Riese ora sono aperte!"
            ]);
          });
        }
      },
      {
        text: "Col cavolo, me le tengo io",
        action: () => {
          EXTRA.playError();
          game.say("PIPPO", [
            "Dai Nick, non fare il tirchio! Mi hai evocato apposta fino al parchetto...",
            "Io non mi schiodo da questo tavolino finché non me le dai!"
          ]);
        }
      }
    ]);
  }

  const savedSpawn = state.flags && state.flags.pippo_spawn_pos;

  EXTRA.upsertEntity("valla", {
    id: "pippo_npc",
    type: "npc",
    x: savedSpawn ? savedSpawn.x : 23,
    y: savedSpawn ? savedSpawn.y : 9,
    dir: savedSpawn ? savedSpawn.dir : "down",
    shirtColor: FRIENDS_DB.pippo.shirtColor,
    hairColor: FRIENDS_DB.pippo.hairColor,
    hairStyle: FRIENDS_DB.pippo.hairStyle,
    questMarker: "!",
    hidden: (s) => !s.flags.unlock_pippo || s.party.includes("pippo"),
    interact: (game) => {
      game.say("PIPPO", [
        "Allora Nick, le tiri fuori quelle sigarette o devo restare qui a fissarti?"
      ], () => askGiveCigarettes(game));
    }
  });

  function spawnPippoAtParchetto(game) {
    const pos = (state.x === 23 && state.y === 9)
      ? { x: 23, y: 12, dir: "up" }
      : { x: 23, y: 9, dir: "down" };

    EXTRA.patchEntity("valla", "pippo_npc", pos);
    game.setFlag("pippo_spawn_pos", pos);
    game.setFlag("pippo_spawned", true);
    EXTRA.unlockFriend("pippo");
    EXTRA.playJingle([440, 554, 659], 0.08, "triangle", 0.05);

    game.say("NICK", [
      "Appoggio le sigarette qui sul tavolone del parchetto... vediamo se succede qualcosa."
    ], () => {
      game.say("PIPPO", [
        "*Passi rapidissimi in avvicinamento...*",
        "OH NICK!! Non ci credo, ho sentito l'odore di un pacchetto nuovo da tre isolati di distanza!"
      ], () => askGiveCigarettes(game));
    });
  }

  // Interazione su tutti i 6 tile del tavolone 3x2 del Parchetto
  [22, 23, 24].forEach((tx) => {
    [10, 11].forEach((ty) => {
      EXTRA.setInteract("valla", `tavolino_parchetto_${tx}_${ty}`, (game) => {
        if (!game.hasFriend("pippo") && game.getFlag("pippo_spawned")) {
          game.say("TAVOLINO DEL PARCHETTO", [
            "Pippo è lì accanto al tavolo che ti fissa. Parlagli!"
          ]);
          return;
        }

        if (!game.hasFriend("pippo") && game.hasItem("sigarette")) {
          spawnPippoAtParchetto(game);
          return;
        }

        game.say("TAVOLINO DEL PARCHETTO", [
          "Il grande tavolino di legno al centro del parchetto!",
          "Ci sono ancora i segni di mille pomeriggi passati a cazzeggiare qui."
        ]);
      });
    });
  });
})();