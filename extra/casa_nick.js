// ==========================================
// EXTRA/CASA_NICK.JS - Step 4
// Apertura Casa di Nick + Bacheca Trofei + Lettera con Dedica + Segreto 100% (Corona d'Oro)
// ==========================================
(function () {
  if (!window.EXTRA || typeof MAPS === "undefined" || !MAPS.casa_nick) return;

  // ----------------------------------------
  // 0. PERSONALIZZA QUI LA TUA DEDICA PER NICK!
  //    (Puoi scrivere quante pagine vuoi; il testo va a capo da solo)
  // ----------------------------------------
  const DEDICATION_CONFIG = {
    title: "PER NICK — DA TUTTA LA COMPAGNIA",
    pages: [
      "Ehi Nick! Se stai leggendo questa lettera significa che hai finalmente aperto la porta di casa tua qui su Vallà.",
      "Questo giochino l'ho programmato apposta per te, mettendo dentro i nostri posti, le nostre serate tra Bar Diego e Parchetto, e tutte le cavolate della compagnia.",
      "Anche quando la vita ci porta in giro o qualcuno tira pacco all'ultimo minuto, una compagnia così resta per sempre. Buon divertimento e... forza 7 su 7!"
    ],
    signature: "— Il tuo regalo 16-bit ★",

    // Messaggio segreto sbloccato SOLO raggiungendo il 100% di completamento!
    secret100Title: "★ SEGRETO 100% — LEGGENDA DI VALLÀ ★",
    secret100Pages: [
      "ASSURDO!! Hai finito davvero TUTTO al 100%: tutti e 7 gli amici riuniti, il Distruttore di Compagnie asfaltato e tutti e 3 i trofei arcade portati a casa!",
      "Grazie per aver giocato ogni singolo angolo di questo regalo fino in fondo. Da oggi sei ufficialmente il Re di Vallà: indossa pure la Corona d'Oro!"
    ],
    secret100Signature: "— 100% COMPLETATO 👑"
  };

  // ----------------------------------------
  // 1. APERTURA PORTA DI CASA DI NICK SU VALLÀ (x=37, y=13)
  // ----------------------------------------
  EXTRA.setTile("valla", 37, 13, "P");
  EXTRA.removeEntity("valla", "porta_nick");
  EXTRA.upsertPortal("valla", {
    x: 37,
    y: 13,
    toMap: "casa_nick",
    toX: 6,
    toY: 6,
    toDir: "up"
  });

  // ----------------------------------------
  // 2. HELPER COMPLETAMENTO & STATO TROFEI
  // ----------------------------------------
  function getStats() {
    if (window.UI_PLUS && typeof UI_PLUS.getCompletion === "function") {
      return UI_PLUS.getCompletion();
    }
    const friendsRecruited = Math.min(6, (state.party || []).length);
    const bossDone = Boolean(state.flags && state.flags.boss_defeated);
    const hasBasket = Boolean(state.flags && state.flags.basket_reward_claimed);
    const hasSaloon = Boolean(state.flags && state.flags.saloon_reward_claimed);
    const hasReggae = Boolean(state.flags && state.flags.reggae_reward_claimed);
    const trophies = (hasBasket ? 1 : 0) + (hasSaloon ? 1 : 0) + (hasReggae ? 1 : 0);
    const percent = Math.min(100, friendsRecruited * 10 + (bossDone ? 16 : 0) + trophies * 8);
    return {
      percent,
      isComplete: percent >= 100,
      friendsRecruited,
      totalFriends: 6,
      bossDone,
      trophies,
      totalTrophies: 3,
      arcade: {
        basket: { trophy: hasBasket, best45: Number(g.getFlag("basket_best_45") || 0), best10: Number(g.getFlag("basket_best_10") || 0) },
        saloon: { trophy: hasSaloon, best: Number(g.getFlag("saloon_best_score") || 0) },
        reggae: { trophy: hasReggae, best: Number(g.getFlag("reggae_best_score") || 0) }
      }
    };
  }

  // ----------------------------------------
  // 3. BACHECA TROFEI FISICA (4 PIEDISTALLI: x=5,6,7,8 y=1)
  // ----------------------------------------
  function drawPedestalBase(c, sx, sy, unlocked, accent) {
    // Ombra a terra
    c.fillStyle = "rgba(0, 0, 0, 0.25)";
    c.fillRect(sx + 5, sy + 26, 22, 4);
    // Colonnina piedistallo
    c.fillStyle = "#1d1e2c";
    c.fillRect(sx + 6, sy + 16, 20, 12);
    c.fillStyle = unlocked ? "#5c3a21" : "#3a3d52";
    c.fillRect(sx + 7, sy + 17, 18, 10);
    c.fillStyle = unlocked ? accent : "#6c757d";
    c.fillRect(sx + 6, sy + 15, 20, 3);
    // Targhetta frontale
    c.fillStyle = unlocked ? "#ffd166" : "#495057";
    c.fillRect(sx + 11, sy + 21, 10, 3);
  }

  function drawSparkle(c, sx, sy, now, seed) {
    if (Math.floor(now / 260 + seed) % 3 !== 0) return;
    c.fillStyle = "#ffffff";
    c.fillRect(sx + 23, sy + 4, 2, 6);
    c.fillRect(sx + 21, sy + 6, 6, 2);
  }

  const TROPHY_SLOTS = [
    {
      id: "trofeo_basket_nick",
      x: 4,
      y: 1,
      accent: "#ff6b00",
      isUnlocked: (s) => Boolean(s.flags && s.flags.basket_reward_claimed),
      drawItem(c, sx, sy, now) {
        // Fascia del Noi (arancio/bianca con stemma)
        const bob = Math.sin(now / 320) * 1;
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 7, sy + 6 + bob, 18, 9);
        c.fillStyle = "#ff6b00";
        c.fillRect(sx + 8, sy + 7 + bob, 16, 7);
        c.fillStyle = "#ffffff";
        c.fillRect(sx + 8, sy + 9 + bob, 16, 3);
        c.fillStyle = "#e63946";
        c.fillRect(sx + 14, sy + 8 + bob, 4, 5);
        drawSparkle(c, sx, sy, now, 1);
      },
      interact(game) {
        const st = getStats();
        if (st.arcade.basket.trophy) {
          EXTRA.playItem();
          game.say("TROFEO: FASCIA DEL NOI", [
            "La mitica Fascia del Noi conquistata al campetto da basket di Vallà!",
            `I tuoi record: ${st.arcade.basket.best45} PT (Gara 45s) • ${st.arcade.basket.best10} PT (Sfida 10 Tiri).`
          ]);
        } else {
          game.say("PIEDISTALLO VUOTO (1/4)", [
            "Targhetta incisa: «Re del Campetto Noi».",
            "Sfida Mattia al campetto da basket di Vallà (20 PT in 45s oppure 18 PT in 10 tiri) per esporre qui il trofeo!"
          ]);
        }
      }
    },
    {
      id: "trofeo_saloon_nick",
      x: 5,
      y: 1,
      accent: "#ffd166",
      isUnlocked: (s) => Boolean(s.flags && s.flags.saloon_reward_claimed),
      drawItem(c, sx, sy, now) {
        // Stella di Latta dello Sceriffo
        const bob = Math.sin(now / 300 + 1) * 1;
        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 13, sy + 3 + bob, 6, 12);
        c.fillRect(sx + 9, sy + 6 + bob, 14, 6);
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 14, sy + 4 + bob, 4, 10);
        c.fillRect(sx + 10, sy + 7 + bob, 12, 4);
        c.fillStyle = "#ffffff";
        c.fillRect(sx + 15, sy + 7 + bob, 2, 2);
        drawSparkle(c, sx, sy, now, 2);
      },
      interact(game) {
        const st = getStats();
        if (st.arcade.saloon.trophy) {
          EXTRA.playItem();
          game.say("TROFEO: STELLA DI LATTA", [
            "La Stella di Latta vinta al poligono del Saloon di Vedelago!",
            `Record al poligono: ${st.arcade.saloon.best} PT. Pistolero ufficiale del Far West!`
          ]);
        } else {
          game.say("PIEDISTALLO VUOTO (2/4)", [
            "Targhetta incisa: «Pistolero del Saloon».",
            "Sfida Billy davanti al Saloon di Vedelago al tiro alle lattine per sbloccare la Stella di Latta!"
          ]);
        }
      }
    },
    {
      id: "trofeo_reggae_nick",
      x: 7,
      y: 1,
      accent: "#06d6a0",
      isUnlocked: (s) => Boolean(s.flags && s.flags.reggae_reward_claimed),
      drawItem(c, sx, sy, now) {
        // Vinile Dub Infernale con etichetta Rasta
        const bob = Math.sin(now / 340 + 2) * 1;
        c.fillStyle = "#11111a";
        c.beginPath();
        c.arc(sx + 16, sy + 9 + bob, 7.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#495057";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(sx + 16, sy + 9 + bob, 5, 0, Math.PI * 2);
        c.stroke();
        // Etichetta verde/giallo/rosso
        c.fillStyle = "#06d6a0";
        c.fillRect(sx + 14, sy + 7 + bob, 4, 2);
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 14, sy + 9 + bob, 4, 1);
        c.fillStyle = "#ef476f";
        c.fillRect(sx + 14, sy + 10 + bob, 4, 2);
        drawSparkle(c, sx, sy, now, 3);
      },
      interact(game) {
        const st = getStats();
        if (st.arcade.reggae.trophy) {
          EXTRA.playItem();
          game.say("TROFEO: VINILE DUB INFERNALE", [
            "Il leggendario Vinile Dub vinto in consolle da Steff a Casetta Riese!",
            `Record DJ Set: ${st.arcade.reggae.best} PT. Good vibes anche all'Inferno!`
          ]);
        } else {
          game.say("PIEDISTALLO VUOTO (3/4)", [
            "Targhetta incisa: «Maestro della Consolle».",
            "Passa da Steff a Casetta Riese e supera 20.000 PT nel DJ Set Reggae per conquistare il Vinile Dub!"
          ]);
        }
      }
    },
    {
      id: "trofeo_boss_nick",
      x: 8,
      y: 1,
      accent: "#9d4edd",
      isUnlocked: (s) => Boolean(s.flags && s.flags.boss_defeated),
      drawItem(c, sx, sy, now) {
        // Coppa d'Oro della Compagnia 7/7
        const bob = Math.sin(now / 280 + 3) * 1.2;
        c.fillStyle = "rgba(255, 209, 102, 0.25)";
        c.beginPath();
        c.arc(sx + 16, sy + 9 + bob, 10, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = "#1d1e2c";
        c.fillRect(sx + 10, sy + 3 + bob, 12, 8);
        c.fillRect(sx + 14, sy + 11 + bob, 4, 4);
        c.fillStyle = "#ffd166";
        c.fillRect(sx + 11, sy + 4 + bob, 10, 6);
        c.fillRect(sx + 15, sy + 10 + bob, 2, 4);
        // Manici coppa
        c.fillRect(sx + 8, sy + 5 + bob, 2, 4);
        c.fillRect(sx + 22, sy + 5 + bob, 2, 4);
        // Riflesso bianco
        c.fillStyle = "#ffffff";
        c.fillRect(sx + 12, sy + 5 + bob, 2, 4);
        drawSparkle(c, sx, sy, now, 4);
      },
      interact(game) {
        if (game.getFlag("boss_defeated")) {
          EXTRA.playSuccess();
          game.say("COPPA DELLA COMPAGNIA (7/7)", [
            "La Coppa d'Oro per aver sconfitto il Distruttore di Compagnie al Campo Sportivo!",
            "Incisione sulla base: «Nick • Pippo • Crose • Albi • Face • Ema • Cri — Indistruttibili»."
          ]);
        } else {
          game.say("PIEDISTALLO VUOTO (4/4)", [
            "Targhetta incisa: «Eroi di Vallà — 7/7».",
            "Riunisci tutta la compagnia e sconfiggi il Boss Finale al Campo Sportivo per riempire questo posto d'onore!"
          ]);
        }
      }
    }
  ];

  TROPHY_SLOTS.forEach((slot) => {
    EXTRA.upsertEntity("casa_nick", {
      id: slot.id,
      type: "prop",
      x: slot.x,
      y: slot.y,
      draw(c, sx, sy, now) {
        const unlocked = slot.isUnlocked(state);
        drawPedestalBase(c, sx, sy, unlocked, slot.accent);
        if (unlocked) {
          slot.drawItem(c, sx, sy, now);
        } else {
          // Sagoma vuota / lucchetto discreto
          c.fillStyle = "rgba(180, 185, 210, 0.35)";
          c.font = "bold 11px monospace";
          c.textAlign = "center";
          c.fillText("?", sx + 16, sy + 12);
        }
      },
      interact: slot.interact
    });
  });

  // ----------------------------------------
  // 4. OVERLAY PERGAMENA / LETTERA DI DEDICA (PC + IPHONE)
  // ----------------------------------------
  function openDedicationOverlay(isSecret100 = false) {
    const overlay = EXTRA.createOverlay("nickDedicationOverlay", 32);
    if (!overlay) return;

    const oc = overlay.ctx;
    const W = VIEW_W; // 480
    const H = VIEW_H; // 288

    const title = isSecret100 ? DEDICATION_CONFIG.secret100Title : DEDICATION_CONFIG.title;
    const pages = isSecret100 ? DEDICATION_CONFIG.secret100Pages : DEDICATION_CONFIG.pages;
    const signature = isSecret100 ? DEDICATION_CONFIG.secret100Signature : DEDICATION_CONFIG.signature;

    let pageIdx = 0;
    let closed = false;
    let openTime = 0;
    let lastTs = performance.now();

    const extraKeys = { back: false };

    function onKeyDown(e) {
      if (closed) return;
      if (["Escape", "KeyB", "KeyX", "Backspace"].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) extraKeys.back = true;
      }
    }
    window.addEventListener("keydown", onKeyDown, true);

    function closeLetter() {
      if (closed) return;
      closed = true;
      window.removeEventListener("keydown", onKeyDown, true);
      overlay.close();
      playBeep(440, 0.05, "triangle", 0.04);
    }

    function nextPageOrClose() {
      if (pageIdx < pages.length - 1) {
        pageIdx++;
        playBeep(620, 0.04, "triangle", 0.04);
      } else {
        closeLetter();
      }
    }

    function prevPage() {
      if (pageIdx > 0) {
        pageIdx--;
        playBeep(500, 0.04, "triangle", 0.04);
      }
    }

    // Su iPhone puoi anche toccare direttamente la lettera per voltare pagina
    overlay.canvas.addEventListener("pointerdown", (e) => {
      if (closed || openTime < 0.2) return;
      e.preventDefault();
      const rect = overlay.canvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * W;
      if (cx < W * 0.25 && pageIdx > 0) prevPage();
      else nextPageOrClose();
    });

    function wrapLines(text, maxW) {
      const words = text.split(" ");
      const out = [];
      let line = "";
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (oc.measureText(test).width > maxW && line) {
          out.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      if (line) out.push(line);
      return out;
    }

    function loop(ts) {
      if (closed) return;
      const dt = Math.min((ts - lastTs) / 1000 || 0.016, 0.05);
      lastTs = ts;
      openTime += dt;

      const justA = overlay.justPressed("a");
      const justB = (overlay.justPressed("b")) || extraKeys.back;
      const justL = overlay.justPressed("left");
      const justR = overlay.justPressed("right");

      if (openTime > 0.2) {
        if (justB) {
          closeLetter();
          return;
        }
        if (justA || justR) nextPageOrClose();
        else if (justL) prevPage();
      }

      overlay.endFrame();
      extraKeys.back = false;

      // Render sfondo scuro + carta elegante
      oc.fillStyle = "rgba(10, 10, 20, 0.88)";
      oc.fillRect(0, 0, W, H);

      const px = 28;
      const py = 20;
      const pw = W - 56;
      const ph = H - 40;

      // Carta crema (o blu-oro per il segreto 100%)
      oc.fillStyle = isSecret100 ? "#18142c" : "#fdf6e3";
      oc.fillRect(px, py, pw, ph);
      oc.strokeStyle = isSecret100 ? "#ffd166" : "#bc6c25";
      oc.lineWidth = 3;
      oc.strokeRect(px, py, pw, ph);
      oc.strokeStyle = isSecret100 ? "#06d6a0" : "#dda15e";
      oc.lineWidth = 1;
      oc.strokeRect(px + 5, py + 5, pw - 10, ph - 10);

      // Titolo
      oc.textAlign = "center";
      oc.font = "bold 12px monospace";
      oc.fillStyle = isSecret100 ? "#ffd166" : "#9d0208";
      oc.fillText(title, W / 2, py + 26);

      // Linea divisoria
      oc.fillStyle = isSecret100 ? "rgba(255, 209, 102, 0.4)" : "#dda15e";
      oc.fillRect(px + 20, py + 34, pw - 40, 2);

      // Corpo pagina corrente
      oc.textAlign = "left";
      oc.font = "bold 11.5px monospace";
      oc.fillStyle = isSecret100 ? "#f4f4f8" : "#2b2d42";
      const lines = wrapLines(pages[pageIdx] || "", pw - 44);
      lines.slice(0, 8).forEach((ln, idx) => {
        oc.fillText(ln, px + 22, py + 58 + idx * 19);
      });

      // Firma sull'ultima pagina
      if (pageIdx === pages.length - 1) {
        oc.textAlign = "right";
        oc.font = "bold 11px monospace";
        oc.fillStyle = isSecret100 ? "#06d6a0" : "#7f4f24";
        oc.fillText(signature, px + pw - 22, py + ph - 34);
      }

      // Footer paginazione & comandi
      oc.fillStyle = isSecret100 ? "#ffd166" : "#6c584c";
      oc.font = "bold 9.5px monospace";
      oc.textAlign = "left";
      oc.fillText(`PAGINA ${pageIdx + 1}/${pages.length}`, px + 18, py + ph - 12);

      oc.textAlign = "right";
      const cmd = pageIdx < pages.length - 1
        ? "[A / ▶] AVANTI  •  [B] CHIUDI"
        : "[A / B] CHIUDI";
      oc.fillText(cmd, px + pw - 18, py + ph - 12);

      requestAnimationFrame(loop);
    }

    EXTRA.playJingle(isSecret100 ? [523, 659, 784, 1046] : [440, 554, 659], 0.06, "triangle", 0.045);
    requestAnimationFrame(loop);
  }

  // ----------------------------------------
  // 5. LETTERA SUL TAVOLINO (x=9..10, y=4)
  // ----------------------------------------
  function interactDedicationLetter(game) {
    if (!game.getFlag("nick_read_dedication")) {
      game.setFlag("nick_read_dedication", true);
    }
    openDedicationOverlay(false);
  }

  EXTRA.upsertEntity("casa_nick", {
    id: "lettera_dedica_nick",
    type: "prop",
    x: 9,
    y: 4,
    draw(c, sx, sy, now) {
      // Busta dorata sul tavolino che attira lo sguardo
      const bob = Math.sin(now / 300) * 1.2;
      c.fillStyle = "rgba(255, 209, 102, 0.28)";
      c.beginPath();
      c.arc(sx + 16, sy + 14 + bob, 10, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#1d1e2c";
      c.fillRect(sx + 7, sy + 8 + bob, 18, 12);
      c.fillStyle = "#fefae0";
      c.fillRect(sx + 8, sy + 9 + bob, 16, 10);
      // Lembo busta + sigillo rosso
      c.strokeStyle = "#bc6c25";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(sx + 8, sy + 9 + bob);
      c.lineTo(sx + 16, sy + 15 + bob);
      c.lineTo(sx + 24, sy + 9 + bob);
      c.stroke();
      c.fillStyle = "#e63946";
      c.fillRect(sx + 15, sy + 13 + bob, 3, 3);
    },
    interact: interactDedicationLetter
  });

  EXTRA.upsertEntity("casa_nick", {
    id: "tavolino_nick_dx",
    type: "invisible",
    x: 10,
    y: 4,
    interact: interactDedicationLetter
  });

  // ----------------------------------------
  // 6. TECA SEGRETA 100% + CORONA D'ORO INDOSSABILE (x=10, y=6)
  // ----------------------------------------
  EXTRA.upsertEntity("casa_nick", {
    id: "teca_segreta_100",
    type: "prop",
    x: 10,
    y: 6,
    draw(c, sx, sy, now) {
      const comp = getStats();
      const unlocked = comp.isComplete;
      const wearing = Boolean(state.flags && state.flags.nick_crown_equipped);

      // Piedistallo speciale blu/oro
      c.fillStyle = "rgba(0,0,0,0.28)";
      c.fillRect(sx + 4, sy + 26, 24, 4);
      c.fillStyle = "#1d1e2c";
      c.fillRect(sx + 5, sy + 15, 22, 13);
      c.fillStyle = unlocked ? "#1d3557" : "#2b2d42";
      c.fillRect(sx + 6, sy + 16, 20, 11);
      c.fillStyle = unlocked ? "#ffd166" : "#6c757d";
      c.fillRect(sx + 5, sy + 14, 22, 3);

      // Scritta "100" sulla base
      c.fillStyle = unlocked ? "#ffd166" : "#8d99ae";
      c.font = "bold 7px monospace";
      c.textAlign = "center";
      c.fillText("100%", sx + 16, sy + 24);

      if (unlocked) {
        const bob = Math.sin(now / 260) * 1.8;
        c.fillStyle = "rgba(255, 209, 102, 0.28)";
        c.beginPath();
        c.arc(sx + 16, sy + 8 + bob, 11, 0, Math.PI * 2);
        c.fill();

        if (!wearing) {
          // Corona d'oro appoggiata sulla teca
          c.fillStyle = "#1d1e2c";
          c.fillRect(sx + 9, sy + 5 + bob, 14, 7);
          c.fillStyle = "#ffd166";
          c.fillRect(sx + 10, sy + 6 + bob, 12, 5);
          c.fillRect(sx + 10, sy + 3 + bob, 3, 4);
          c.fillRect(sx + 15, sy + 2 + bob, 2, 5);
          c.fillRect(sx + 19, sy + 3 + bob, 3, 4);
          c.fillStyle = "#ef476f";
          c.fillRect(sx + 15, sy + 8 + bob, 2, 2);
        } else {
          c.fillStyle = "#06d6a0";
          c.font = "bold 9px monospace";
          c.fillText("★", sx + 16, sy + 11 + bob);
        }
        drawSparkle(c, sx, sy, now, 7);
      } else {
        // Lucchetto chiuso finché non arrivi al 100%
        c.fillStyle = "#8d99ae";
        c.fillRect(sx + 12, sy + 7, 8, 6);
        c.strokeStyle = "#ced4da";
        c.lineWidth = 1.5;
        c.strokeRect(sx + 13.5, sy + 3.5, 5, 4);
      }
    },
    interact(game) {
      const comp = getStats();
      if (!comp.isComplete) {
        const missing = [];
        if (comp.friendsRecruited < 6) missing.push(`amici (${1 + comp.friendsRecruited}/7)`);
        if (!comp.bossDone) missing.push("Boss Finale");
        if (comp.trophies < 3) missing.push(`trofei arcade (${comp.trophies}/3)`);

        game.say("TECA SEGRETA 100%", [
          `Questa teca speciale si aprirà solo raggiungendo il 100% di completamento! (Ora sei al ${comp.percent}%).`,
          `Ti mancano ancora: ${missing.join(", ")}.`
        ]);
        return;
      }

      const wearing = Boolean(game.getFlag("nick_crown_equipped"));
      game.ask("TECA SEGRETA 100% 👑", "Hai completato THE GAME al 100%! Cosa vuoi fare?", [
        {
          text: "Leggi il Messaggio Segreto 100%",
          action: () => openDedicationOverlay(true)
        },
        {
          text: wearing ? "Riponi la Corona d'Oro" : "Indossa la Corona d'Oro!",
          action: () => {
            const next = !wearing;
            game.setFlag("nick_crown_equipped", next);
            EXTRA.playSuccess();
            if (window.UI_PLUS && typeof UI_PLUS.toast === "function") {
              UI_PLUS.toast(next ? "Corona d'Oro indossata!" : "Corona d'Oro riposta nella teca", {
                icon: "👑",
                tone: "gold",
                duration: 2400
              });
            }
            game.say("CORONA D'ORO", [
              next
                ? "Hai messo in testa la Corona d'Oro del Re di Vallà! Adesso brillerai ovunque tu vada!"
                : "Hai rimesso al sicuro la Corona d'Oro nella teca."
            ]);
          }
        },
        {
          text: "Chiudi",
          action: () => {}
        }
      ]);
    }
  });

  // ----------------------------------------
  // 7. LETTO DI NICK, PC, DIVANO E TV
  // ----------------------------------------
  function interactNickBed(game) {
    const vision = (state.flags && state.flags.vision_mode) || "sober";
    const needPartySleep = Boolean(
      game.getFlag("boss_defeated") &&
      game.getFlag("party_parchetto_done") &&
      (!game.getFlag("party_night_done") || vision !== "sober")
    );

    if (needPartySleep && window.PARTY_SYSTEM && typeof PARTY_SYSTEM.sleepAndWakeUp === "function") {
      game.ask("LETTO DI NICK", "Dopo la festa da Diego e il Parchetto il letto sembra il paradiso... vai a dormire fino a domani mattina?", [
        {
          text: "Sì, buonanotte! 💤 (Torna sobrio)",
          action: () => PARTY_SYSTEM.sleepAndWakeUp()
        },
        {
          text: "No, resto ancora un po' sveglio",
          action: () => {}
        }
      ]);
      return;
    }

    game.ask("LETTO DI NICK", "Il tuo letto caldissimo. Vuoi schiacciare un pisolino veloce?", [
      {
        text: "Riposino veloce (Zzz...)",
        action: () => {
          EXTRA.playJingle([392, 330, 523], 0.1, "triangle", 0.045);
          if (window.PARTY_SYSTEM && typeof PARTY_SYSTEM.setVisionMode === "function" && vision !== "sober") {
            PARTY_SYSTEM.setVisionMode("sober");
          }
          game.say("LETTO DI NICK", [
            "*Zzz...* Cinque minuti di power-nap e sei di nuovo carico a mille!",
            "La compagnia ti aspetta fuori per continuare l'avventura."
          ]);
        }
      },
      {
        text: "No, c'è ancora tanto da fare!",
        action: () => {}
      }
    ]);
  }

  [1, 2].forEach((bx) => {
  EXTRA.upsertEntity("casa_nick", {
    id: `letto_nick_${bx}`,
    type: "invisible",
    x: bx,
    y: 1,
    draw: bx === 1 ? function (c, sx, sy, now) {
        const vision = (state.flags && state.flags.vision_mode) || "sober";
        const sleepy = vision !== "sober" || (state.flags && state.flags.party_parchetto_done && !state.flags.party_night_done);
        if (!sleepy) return;
        const bob = Math.sin(now / 280) * 2;
        c.fillStyle = "#90e0ef";
        c.font = "bold 10px monospace";
        c.textAlign = "center";
        c.fillText("Zzz", sx + 28, sy + 6 + bob);
      } : undefined,
      interact: interactNickBed
    });
  });

  // PC sulla scrivania di Nick (x=10..11, y=1)
  [10, 11].forEach((cx) => {
    EXTRA.upsertEntity("casa_nick", {
      id: `pc_nick_${cx}`,
      type: "invisible",
      x: cx,
      y: 1,
      interact(game) {
        const st = getStats();
        game.say("PC DI NICK", [
          `Stato avventura: ${st.percent}% completato • Compagnia: ${1 + st.friendsRecruited}/7 • Trofei Arcade: ${st.trophies}/3.`,
          st.isComplete
            ? "Sullo schermo lampeggia in verde: «TUTTE LE SFIDE COMPLETATE — LEGGENDA CERTIFICATA!»"
            : "Sul desktop c'è un file di salvataggio automatico sempre aggiornato e la playlist della serata."
        ]);
      }
    });
  });

  // Divano (x=2..3, y=4) e TV (x=2..3, y=6)
  [2, 3].forEach((ax) => {
    EXTRA.upsertEntity("casa_nick", {
      id: `divano_nick_${ax}`,
      type: "invisible",
      x: ax,
      y: 4,
      interact(game) {
        game.say("DIVANO DI NICK", [
          "Il divano ufficiale per recuperare energie dopo le spedizioni tra Vallà, Vedelago e Riese."
        ]);
      }
    });
    EXTRA.upsertEntity("casa_nick", {
      id: `tv_nick_${ax}`,
      type: "invisible",
      x: ax,
      y: 6,
      interact(game) {
        game.say("TV DI NICK", [
          "Una TV tranquillissima e senza portali anime risucchia-amici... per fortuna!"
        ]);
      }
    });
  });
})();