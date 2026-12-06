// ==========================================
// EXTRA/EMA.JS - Quest di Ema
// Bofur & Neve all'ingresso Est -> Ema nella Fontana (solo occhi!) ->
// Radar Caldo/Freddo ad abbai -> 4 vestiti sotterrati invisibili -> Ema si unisce!
// ==========================================
(function () {
  if (!window.EXTRA) return;

  // ----------------------------------------
  // 1. HELPER MAPPA E RILEVAMENTO AUTOMATICO
  // ----------------------------------------
  function tileBlocked(map, x, y) {
    if (!map || !map.layout) return true;
    if (y < 0 || y >= map.layout.length) return true;
    if (x < 0 || x >= map.layout[0].length) return true;
    const ch = map.layout[y][x];
    if (ch === "F" || ch === "W") return true;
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

  function getOpenSpots(mapId, minNeighbors = 5) {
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

  function pickClosestSpot(spots, targetX, targetY, used, minDist = 3, excludeFn = null) {
    let best = null;
    let bestDist = Infinity;
    for (const s of spots) {
      if (used.some((u) => Math.hypot(u.x - s.x, u.y - s.y) < minDist)) continue;
      if (excludeFn && excludeFn(s)) continue;
      const d = Math.hypot(s.x - targetX, s.y - targetY);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (best) used.push(best);
    return best;
  }

  // Rimuove eventuale Ema preesistente dentro casa sua finché non è stato salvato
  const oldEma = findEntityAcrossMaps("ema_npc");
  if (oldEma) {
    EXTRA.removeEntity(oldEma.mapId, "ema_npc");
  }

  // Trova Bofur e Neve originali (in casa di Ema) per clonarne l'aspetto e nasconderli durante la quest
  const origBofur = findEntityAcrossMaps(/bofur/i);
  const origNeve = findEntityAcrossMaps(/neve/i);

  [origBofur, origNeve].forEach((found) => {
    if (!found) return;
    const prevHidden = found.entity.hidden;
    found.entity.hidden = (s) => {
      const questActive = s.party.includes("face") && !s.party.includes("ema");
      if (questActive) return true;
      return typeof prevHidden === "function" ? prevHidden(s) : Boolean(prevHidden);
    };
  });

  // ----------------------------------------
  // 2. I 4 VESTITI SOTTERRATI DI EMA
  // ----------------------------------------
  const CLOTHES = [
    {
      id: "ema_buried_mutande",
      flag: "ema_found_mutande",
      itemId: "ema_mutande",
      name: "Mutande di Ema",
      shortName: "Mutande",
      desc: "Boxer a fantasia recuperati sottoterra a Vallà. Un po' impolverati ma essenziali!",
      zoneFrac: { x: 0.25, y: 0.72 },
      digLines: [
        "*SCRATCH! SCRATCH!* Scavi nel punto indicato dal fiuto di Bofur e Neve...",
        "Hai dissotterrato le MUTANDE di Ema!! Almeno la decenza base è salva!"
      ]
    },
    {
      id: "ema_buried_pantaloni",
      flag: "ema_found_pantaloni",
      itemId: "ema_pantaloni",
      name: "Pantaloni di Ema",
      shortName: "Pantaloni",
      desc: "I pantaloni di Ema, sotterrati con cura chirurgica da Bofur.",
      zoneFrac: { x: 0.16, y: 0.34 },
      digLines: [
        "*SCRATCH! SCRATCH!* Sotto due dita di terra spunta del tessuto!",
        "Hai dissotterrato i PANTALONI di Ema! Nelle tasche c'è pure un biscotto per cani mezzo mangiato..."
      ]
    },
    {
      id: "ema_buried_maglietta",
      flag: "ema_found_maglietta",
      itemId: "ema_maglietta",
      name: "Maglietta di Ema",
      shortName: "Maglietta",
      desc: "La maglietta di Ema, nascosta vicino al Parchetto.",
      zoneFrac: { x: 0.54, y: 0.22 },
      digLines: [
        "*SCRATCH! SCRATCH!* Bofur e Neve avevano fatto un buco perfetto qui!",
        "Hai dissotterrato la MAGLIETTA di Ema! Qualche filo d'erba sopra, ma si mette ancora."
      ]
    },
    {
      id: "ema_buried_scarpe",
      flag: "ema_found_scarpe",
      itemId: "ema_scarpe",
      name: "Scarpe di Ema",
      shortName: "Scarpe",
      desc: "Le scarpe da ginnastica di Ema, sepolte ben lontane dalla Fontana.",
      zoneFrac: { x: 0.78, y: 0.68 },
      digLines: [
        "*SCRATCH! SCRATCH!* Tiri fuori i lacci dalla terra uno alla volta...",
        "Hai dissotterrato le SCARPE di Ema! Chissà come hanno fatto due cani a trascinarle fin qui!"
      ]
    }
  ];

  CLOTHES.forEach((c) => EXTRA.addItem(c.itemId, c.name, c.desc));

  function countFoundClothes() {
    return CLOTHES.reduce((acc, c) => acc + (g.getFlag(c.flag) ? 1 : 0), 0);
  }

  function missingClothesText() {
    return CLOTHES.filter((c) => !g.getFlag(c.flag))
      .map((c) => c.shortName)
      .join(", ");
  }

  // Posizioni effettive calcolate dinamicamente su Vallà
  const buriedSpots = [];

  // ----------------------------------------
  // 3. REGISTRAZIONE QUEST NEL RIQUADRO HUD & MENU
  // ----------------------------------------
  EXTRA.registerQuest("ema", (game) => {
    if (!game.hasFriend("face")) return null;

    if (game.hasFriend("ema")) {
      return {
        title: "Salva Ema dalla Fontana",
        short: "Ema è nella compagnia!",
        details: "Hai ritrovato tutti i vestiti di Ema col fiuto di Bofur e Neve e si è unito al gruppo.",
        done: true,
        priority: 60
      };
    }

    if (!game.getFlag("ema_met_dogs") && !game.getFlag("ema_quest_started")) {
      return {
        title: "Abbai all'ingresso di Vallà",
        short: "Torna a Vallà da Vedelago",
        details: "Ora che Face è nella compagnia, torna a Vallà dalla strada di Vedelago: sembra che due conoscenze a quattro zampe ti stiano aspettando all'ingresso!",
        done: false,
        priority: 60
      };
    }

    if (!game.getFlag("ema_quest_started")) {
      return {
        title: "Segui Bofur e Neve",
        short: "Vai alla Fontana di Vallà",
        details: "Bofur e Neve sono corsi agitati verso la Fontana in centro a Vallà! Raggiungili e controlla cosa c'è nell'acqua.",
        done: false,
        priority: 60
      };
    }

    const found = countFoundClothes();
    if (found < CLOTHES.length) {
      return {
        title: "I vestiti sotterrati di Ema",
        short: `Trova i vestiti di Ema (${found}/${CLOTHES.length})`,
        details: `Ema è bloccato nudo nella Fontana! Segui gli abbai (radar caldo/freddo) di Bofur e Neve per scovare i vestiti sotterrati a Vallà. Mancano: ${missingClothesText()}.`,
        done: false,
        priority: 60
      };
    }

    return {
      title: "Riporta i vestiti a Ema",
      short: "Torna alla Fontana di Vallà",
      details: "Hai dissotterrato tutti e 4 i vestiti di Ema! Corri alla Fontana di Vallà per farlo finalmente uscire dall'acqua.",
      done: false,
      priority: 60
    };
  });

  // ----------------------------------------
  // 4. SUONI ABBAIO REALISTICI (BOFUR & NEVE)
  //    Supporta anche file reali: metti bark_bofur.mp3 e bark_neve.mp3
  //    in assets/sfx/ e imposta useRealSamples: true
  // ----------------------------------------
  const BARK_AUDIO_CONFIG = {
    useRealSamples: false,
    files: {
      bofur: "assets_light/sfx/bark_bofur.mp3",
      neve: "assets_light/sfx/bark_neve.mp3"
    }
  };

  const barkSamples = { bofur: null, neve: null };
  const barkRawBuffers = { bofur: null, neve: null };
  let barkNoiseBuffer = null;

  if (BARK_AUDIO_CONFIG.useRealSamples) {
    ["bofur", "neve"].forEach((dog) => {
      fetch(BARK_AUDIO_CONFIG.files[dog])
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((ab) => { if (ab) barkRawBuffers[dog] = ab; })
        .catch(() => {});
    });
  }

  function ensureBarkNoiseBuffer() {
    if (barkNoiseBuffer || !audioCtx) return barkNoiseBuffer;
    const len = Math.floor(audioCtx.sampleRate * 0.12);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    barkNoiseBuffer = buf;
    return buf;
  }

  function playRealBarkSample(dog, intensity) {
    if (!BARK_AUDIO_CONFIG.useRealSamples || !audioCtx) return false;

    if (!barkSamples[dog] && barkRawBuffers[dog]) {
      const raw = barkRawBuffers[dog].slice(0);
      barkRawBuffers[dog] = null;
      audioCtx.decodeAudioData(raw)
        .then((decoded) => { barkSamples[dog] = decoded; })
        .catch(() => {});
      return false;
    }

    const buf = barkSamples[dog];
    if (!buf) return false;

    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 0.94 + Math.random() * 0.12;

    const gain = audioCtx.createGain();
    gain.gain.value = Math.max(0.12, Math.min(0.85, intensity * 0.72));

    src.connect(gain);
    gain.connect(audioCtx.destination);
    src.start();
    return true;
  }

  function playDogBark(dog = "bofur", volume = 0.032) {
    if (window.AUDIO_MUTED || typeof audioCtx === "undefined" || !audioCtx || audioCtx.state !== "running") {
      return;
    }

    // Normalizza i volumi esistenti (0.012 .. 0.048) in intensità 0.2 .. 1.0
    const intensity = Math.max(0.2, Math.min(1.0, volume / 0.048));

    try {
      if (playRealBarkSample(dog, intensity)) return;

      const now = audioCtx.currentTime;
      const isBofur = dog === "bofur";
      const jitter = 0.93 + Math.random() * 0.14;

      // Profilo acustico: Bofur più caldo/grave ("WOF!"), Neve più acuto/vivace ("ARF!")
      const pStart = (isBofur ? 185 : 330) * jitter;
      const pPeak  = (isBofur ? 295 : 510) * jitter;
      const pEnd   = (isBofur ? 105 : 225) * jitter;
      const dur    = isBofur ? 0.155 : 0.125;

      const master = audioCtx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.014);
      master.gain.exponentialRampToValueAtTime(0.16 * intensity, now + dur * 0.45);
      master.gain.exponentialRampToValueAtTime(0.001, now + dur);
      master.connect(audioCtx.destination);

      // 1. Corde vocali (sawtooth ricco di armoniche) attraverso 2 formanti (gola + bocca)
      const voice = audioCtx.createOscillator();
      voice.type = "sawtooth";
      voice.frequency.setValueAtTime(pStart, now);
      voice.frequency.exponentialRampToValueAtTime(pPeak, now + 0.024);
      voice.frequency.exponentialRampToValueAtTime(pEnd, now + dur);

      const f1 = audioCtx.createBiquadFilter();
      f1.type = "bandpass";
      f1.frequency.setValueAtTime((isBofur ? 540 : 820) * jitter, now);
      f1.frequency.exponentialRampToValueAtTime((isBofur ? 380 : 620) * jitter, now + dur);
      f1.Q.value = 2.4;

      const f2 = audioCtx.createBiquadFilter();
      f2.type = "bandpass";
      f2.frequency.setValueAtTime((isBofur ? 1220 : 1720) * jitter, now);
      f2.Q.value = 3.0;

      const f1Gain = audioCtx.createGain();
      f1Gain.gain.value = 1.25;
      const f2Gain = audioCtx.createGain();
      f2Gain.gain.value = 0.7;

      voice.connect(f1);
      f1.connect(f1Gain);
      f1Gain.connect(master);

      voice.connect(f2);
      f2.connect(f2Gain);
      f2Gain.connect(master);

      // 2. Corpo basso per renderlo pieno anche sugli speaker del telefono
      const body = audioCtx.createOscillator();
      body.type = "triangle";
      body.frequency.setValueAtTime(pStart * 0.98, now);
      body.frequency.exponentialRampToValueAtTime(pPeak * 0.98, now + 0.024);
      body.frequency.exponentialRampToValueAtTime(pEnd * 0.95, now + dur);

      const bodyGain = audioCtx.createGain();
      bodyGain.gain.value = 0.42;
      body.connect(bodyGain);
      bodyGain.connect(master);

      // 3. Soffio/ringhio iniziale d'attacco (rumore filtrato)
      const noiseBuf = ensureBarkNoiseBuffer();
      if (noiseBuf) {
        const noise = audioCtx.createBufferSource();
        noise.buffer = noiseBuf;

        const nFilter = audioCtx.createBiquadFilter();
        nFilter.type = "bandpass";
        nFilter.frequency.setValueAtTime(isBofur ? 1150 : 1850, now);
        nFilter.Q.value = 1.4;

        const nGain = audioCtx.createGain();
        nGain.gain.setValueAtTime(0.45 * intensity, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);

        noise.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(audioCtx.destination);
        noise.start(now);
        noise.stop(now + 0.072);
      }

      voice.start(now);
      voice.stop(now + dur + 0.01);
      body.start(now);
      body.stop(now + dur + 0.01);
    } catch (e) {}
  }

  function playDigSound() {
    EXTRA.playJingle([180, 240, 210, 340, 523], 0.055, "triangle", 0.045);
  }
  // ----------------------------------------
  // 5. CALCOLO COORDINATE SU VALLÀ (INGRESSO EST, FONTANA, 4 BUCHE)
  // ----------------------------------------
  const valla = MAPS.valla;
  if (!valla || !valla.layout) return;

  const vRows = valla.layout.length;
  const vCols = valla.layout[0].length;
  const openSpots = getOpenSpots("valla", 5);
  const usedSpots = [];

  // 5A. Trova i tile della Fontana ('F')
  const fountainTiles = [];
  for (let y = 0; y < vRows; y++) {
    for (let x = 0; x < vCols; x++) {
      if (valla.layout[y][x] === "F") {
        fountainTiles.push({ x, y });
      }
    }
  }
  if (fountainTiles.length === 0) {
    fountainTiles.push({ x: 25, y: 16 });
  }

  const fAvgX = fountainTiles.reduce((s, t) => s + t.x, 0) / fountainTiles.length;
  const fAvgY = fountainTiles.reduce((s, t) => s + t.y, 0) / fountainTiles.length;
  const fMaxY = Math.max(...fountainTiles.map((t) => t.y));

  // Tile centrale della fontana dove spuntano gli occhi di Ema
  const eyesTile = fountainTiles.reduce((best, t) => {
    const db = Math.hypot(best.x - fAvgX, best.y - fAvgY);
    const dt = Math.hypot(t.x - fAvgX, t.y - fAvgY);
    return dt < db ? t : best;
  }, fountainTiles[0]);

  // 5B. Trova l'ingresso Est di Vallà (portali verso Vedelago)
  const vedPortals = (valla.portals || []).filter((p) => p.toMap === "vedelago");
  let eastX = vCols - 4;
  let eastY = Math.floor(vRows / 2);
  if (vedPortals.length > 0) {
    eastX = Math.min(...vedPortals.map((p) => p.x)) - 2;
    eastY = Math.round(vedPortals.reduce((s, p) => s + p.y, 0) / vedPortals.length);
  }

  const bofurEntryPos = pickClosestSpot(openSpots, eastX - 1, eastY - 1, usedSpots, 2) || { x: eastX - 1, y: eastY - 1 };
  const neveEntryPos = pickClosestSpot(openSpots, eastX - 1, eastY + 1, usedSpots, 2) || { x: eastX - 1, y: eastY + 1 };

  const bofurFountainPos = pickClosestSpot(openSpots, Math.round(fAvgX) - 2, fMaxY + 1, usedSpots, 2) || { x: Math.round(fAvgX) - 2, y: fMaxY + 1 };
  const neveFountainPos = pickClosestSpot(openSpots, Math.round(fAvgX) + 2, fMaxY + 1, usedSpots, 2) || { x: Math.round(fAvgX) + 2, y: fMaxY + 1 };

  // 5C. Posizioni delle 4 buche invisibili dei vestiti di Ema (solo su erba/sterrato, mai sull'asfalto)
  CLOTHES.forEach((item) => {
    const tx = Math.round(vCols * item.zoneFrac.x);
    const ty = Math.round(vRows * item.zoneFrac.y);
    const pos = pickClosestSpot(
      openSpots,
      tx,
      ty,
      usedSpots,
      6,
      (s) => {
        const ch = valla.layout[s.y][s.x];
        const isDiggable = ch === "." || ch === "E" || ch === "d";
        return !isDiggable || Math.hypot(s.x - fAvgX, s.y - fAvgY) < 6;
      }
    );
    if (pos) {
      buriedSpots.push({ item, x: pos.x, y: pos.y });
    }
  });

  // ----------------------------------------
  // 6. BOFUR & NEVE (ALL'INGRESSO EST -> POI ALLA FONTANA)
  // ----------------------------------------
  function makeDogVisualProps(orig, fallbackColor) {
    if (orig && orig.entity) {
      const clone = { ...orig.entity };
      delete clone.id;
      delete clone.x;
      delete clone.y;
      delete clone.hidden;
      delete clone.interact;
      delete clone.questMarker;
      clone.type = "dog";
      return clone;
    }
    return {
      type: "dog",
      color: fallbackColor,
      furColor: fallbackColor,
      coatColor: fallbackColor
    };
  }

  const bofurStyle = makeDogVisualProps(origBofur, "#8d5b4c");
  const neveStyle = makeDogVisualProps(origNeve, "#f1f3f5");

  function getNearestUnfoundSpot(fromX, fromY) {
    let best = null;
    let bestD = Infinity;
    for (const bs of buriedSpots) {
      if (g.getFlag(bs.item.flag)) continue;
      const d = Math.abs(fromX - bs.x) + Math.abs(fromY - bs.y);
      if (d < bestD) {
        bestD = d;
        best = { ...bs, dist: d };
      }
    }
    return best;
  }

  function directionText(dx, dy) {
    const ns = dy < -2 ? "Nord" : dy > 2 ? "Sud" : "";
    const ew = dx < -2 ? "Ovest" : dx > 2 ? "Est" : "";
    if (ns && ew) return `${ns}-${ew}`;
    return ns || ew || "qui vicinissimo";
  }

  function interactDogsAtEntry(game, speaker) {
    playDogBark("bofur", 0.045);
    setTimeout(() => playDogBark("neve", 0.045), 180);

    game.setFlag("ema_met_dogs", true);
    game.say(speaker, [
      "BAU! BAU BAU!! *Bofur e Neve ti saltano incontro agitatissimi appena rientri a Vallà!*",
      "Ti tirano per i pantaloni e scodinzolano indicando il centro del paese... sembra che vogliano portarti di corsa alla FONTANA DI VALLÀ!"
    ], () => {
      playDogBark("neve", 0.04);
      game.say("NICK", [
        "Ehi calma ragazzi! Qualcosa non va con Ema?!",
        "Guardate, sono partiti a razzo verso la Fontana... seguiamoli subito!"
      ]);
    });
  }

  function interactDogsAtFountain(game, speaker) {
    playDogBark(speaker === "BOFUR" ? "bofur" : "neve", 0.04);

    if (!game.getFlag("ema_quest_started")) {
      game.say(speaker, [
        "BAU! BAU!! *Abbaia fissando intensamente l'acqua della Fontana!*",
        "Sembra proprio che ci sia qualcuno lì dentro... prova a guardare da vicino la Fontana!"
      ]);
      return;
    }

    const found = countFoundClothes();
    if (found >= CLOTHES.length) {
      game.say(speaker, [
        "BAU!! *Scodinzola fierissimo!*",
        "Avete trovato tutti i vestiti di Ema! Portaglieli subito alla Fontana prima che prenda una polmonite!"
      ]);
      return;
    }

    const nearest = getNearestUnfoundSpot(Math.round(fAvgX), Math.round(fAvgY));
    const dirHint = nearest ? directionText(nearest.x - fAvgX, nearest.y - fAvgY) : "in giro per Vallà";
    game.say(speaker, [
      `BAU! *${speaker === "BOFUR" ? "Bofur" : "Neve"} fiuta l'aria con il muso puntato verso ${dirHint}!*`,
      "Segui i nostri abbai in giro per Vallà: più abbaiamo forte e veloce, più sei vicino a uno dei vestiti sotterrati!"
    ]);
  }

  // Bofur & Neve — Fase 1: Ingresso Est di Vallà (tornando da Vedelago)
  EXTRA.upsertEntity("valla", {
    ...bofurStyle,
    id: "bofur_valla_entry",
    x: bofurEntryPos.x,
    y: bofurEntryPos.y,
    dir: "right",
    questMarker: "!",
    hidden: (s) => !s.party.includes("face") || Boolean(s.flags.ema_met_dogs) || Boolean(s.flags.ema_quest_started) || s.party.includes("ema"),
    interact: (game) => interactDogsAtEntry(game, "BOFUR")
  });

  EXTRA.upsertEntity("valla", {
    ...neveStyle,
    id: "neve_valla_entry",
    x: neveEntryPos.x,
    y: neveEntryPos.y,
    dir: "right",
    questMarker: "!",
    hidden: (s) => !s.party.includes("face") || Boolean(s.flags.ema_met_dogs) || Boolean(s.flags.ema_quest_started) || s.party.includes("ema"),
    interact: (game) => interactDogsAtEntry(game, "NEVE")
  });

  // Bofur & Neve — Fase 2: Accanto alla Fontana di Vallà
  EXTRA.upsertEntity("valla", {
    ...bofurStyle,
    id: "bofur_valla_fountain",
    x: bofurFountainPos.x,
    y: bofurFountainPos.y,
    dir: "up",
questMarker: (state.flags && state.flags.ema_quest_started) ? null : "!",    hidden: (s) => !s.party.includes("face") || (!s.flags.ema_met_dogs && !s.flags.ema_quest_started) || s.party.includes("ema"),
    interact: (game) => interactDogsAtFountain(game, "BOFUR")
  });

  EXTRA.upsertEntity("valla", {
    ...neveStyle,
    id: "neve_valla_fountain",
    x: neveFountainPos.x,
    y: neveFountainPos.y,
    dir: "up",
questMarker: (state.flags && state.flags.ema_quest_started) ? null : "!",    hidden: (s) => !s.party.includes("face") || (!s.flags.ema_met_dogs && !s.flags.ema_quest_started) || s.party.includes("ema"),
    interact: (game) => interactDogsAtFountain(game, "NEVE")
  });

  // ----------------------------------------
  // 7. EMA NELLA FONTANA (SOLO OCCHI FUORI DALL'ACQUA!)
  // ----------------------------------------
  function drawEmaEyesInFountain(c, sx, sy, now) {
    if (!state.party.includes("face") || state.party.includes("ema")) return;

    const bob = Math.sin(now / 380) * 1.3;
    const blink = (Math.floor(now / 190) % 19) === 0;

    // Cerchi d'acqua / onde intorno alla testa sommersa
    const ripple = (now / 35) % 14;
    c.strokeStyle = `rgba(255, 255, 255, ${Math.max(0.15, 0.7 - ripple / 20)})`;
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(sx + 16, sy + 18 + bob, 9 + ripple * 0.45, 4 + ripple * 0.2, 0, 0, Math.PI * 2);
    c.stroke();

    // Leggero pelo d'acqua scuro + ciuffetto che affiora appena
    c.fillStyle = "rgba(18, 42, 68, 0.45)";
    c.beginPath();
    c.ellipse(sx + 16, sy + 18 + bob, 10, 4.5, 0, 0, Math.PI * 2);
    c.fill();

    // Ciuffo dei capelli di Ema appena a filo d'acqua
    const hairCol = (FRIENDS_DB.ema && FRIENDS_DB.ema.hairColor) || "#3d2b1f";
    c.fillStyle = hairCol;
    c.fillRect(sx + 9, sy + 9 + bob, 14, 3);

    // Due occhi sgranati che spuntano dall'acqua (con battito di palpebre!)
    if (!blink) {
      // Contorno scuro
      c.fillStyle = "#1d1e2c";
      c.fillRect(sx + 8, sy + 12 + bob, 7, 6);
      c.fillRect(sx + 17, sy + 12 + bob, 7, 6);
      // Bianco dell'occhio
      c.fillStyle = "#ffffff";
      c.fillRect(sx + 9, sy + 13 + bob, 5, 4);
      c.fillRect(sx + 18, sy + 13 + bob, 5, 4);
      // Pupille che guardano a destra/sinistra nervosamente
      const look = Math.sin(now / 900) > 0.35 ? 1 : Math.sin(now / 900) < -0.35 ? -1 : 0;
      c.fillStyle = "#111111";
      c.fillRect(sx + 11 + look, sy + 14 + bob, 2, 3);
      c.fillRect(sx + 20 + look, sy + 14 + bob, 2, 3);
    } else {
      c.fillStyle = "#1d1e2c";
      c.fillRect(sx + 9, sy + 15 + bob, 5, 2);
      c.fillRect(sx + 18, sy + 15 + bob, 5, 2);
    }

    // Bollicine d'aria che salgono dalla bocca sott'acqua
    const b1 = (now / 28) % 12;
    c.fillStyle = "rgba(224, 251, 252, 0.85)";
    c.fillRect(sx + 25, sy + 16 - b1, 2, 2);
    c.fillRect(sx + 22, sy + 19 - ((b1 + 6) % 12), 2, 2);

    // Fumetto "!" o "Psst" sopra la fontana quando serve parlargli
    if (!dialogue.active && !transition.active) {
      const readyToReturn = countFoundClothes() >= CLOTHES.length;
      const showMarker = !state.flags.ema_quest_started || readyToReturn;
      if (showMarker) {
        const mbob = Math.round(Math.sin(now / 260) * 2);
        const bx = sx + 6;
        const by = sy - 14 + mbob;
        c.fillStyle = "#ffd166";
        c.fillRect(bx, by, 20, 13);
        c.strokeStyle = "#1d1e2c";
        c.lineWidth = 1.5;
        c.strokeRect(bx, by, 20, 13);
        c.fillStyle = "#1d1e2c";
        c.fillRect(bx + 8, by + 13, 4, 2);
        c.fillStyle = "#d90429";
        c.font = "bold 10px monospace";
        c.textAlign = "center";
        c.fillText("!", bx + 10, by + 10);
      }
    }
  }

  function interactEmaInFountain(game) {
    // Se il giocatore arriva direttamente alla fontana senza parlare prima ai cani all'ingresso
    if (!game.getFlag("ema_met_dogs")) {
      game.setFlag("ema_met_dogs", true);
    }

    if (!game.getFlag("ema_quest_started")) {
      game.setFlag("ema_quest_started", true);
      EXTRA.patchEntity("valla", "bofur_valla_fountain", { questMarker: null });
      EXTRA.patchEntity("valla", "neve_valla_fountain", { questMarker: null });
      EXTRA.playJingle([330, 392, 494], 0.08, "triangle", 0.045);

      game.say("VOCE DALLA FONTANA", [
        "*BLUB BLUB...* PSSSST!! NICK!! NON AVVICINARTI TROPPO!!",
        "Sono io, EMA! Si vedono solo gli occhi perché sono immerso fino al naso in quest'acqua gelida e pure un po' puzzolente!"
      ], () => {
        game.say("EMA", [
          "Quel lampo assurdo mi ha mollato dritto dentro la fontana... SENZA VESTITI!!",
          "E questi due geni di Bofur e Neve, invece di portarmeli, li hanno presi tutti e 4 e li hanno SOTTERRATI in giro per Vallà pensando fosse un gioco!!",
          "Finché non mi riportate Mutande, Pantaloni, Maglietta e Scarpe io da questa vasca non esco neanche morto!"
        ], () => {
          playDogBark("bofur", 0.045);
          setTimeout(() => playDogBark("neve", 0.045), 160);
          game.say("BOFUR & NEVE", [
            "BAU!! BAU BAU!! (Traduzione: tranquillo Nick, abbiamo un fiuto infallibile!)",
            "Gira per Vallà e ascolta il nostro RADAR AD ABBAI: più abbaiamo forte e veloce, più sei vicino a un vestito sotterrato! Quando diventiamo BOLLENTI, apparirà la terra smossa e potrai scavare con [A]!"
          ]);
        });
      });
      return;
    }

    const found = countFoundClothes();
    if (found < CLOTHES.length) {
      game.say("EMA", [
        `*Brrr... blub!* Qui dentro sto diventando un merluzzo! Avete trovato ${found} vestiti su ${CLOTHES.length}.`,
        `Mancano ancora: ${missingClothesText()}. Ascoltate gli abbai di Bofur e Neve in giro per Vallà — quando il radar diventa BOLLENTE scavate con [A]!`
      ]);
      return;
    }

    // Ha tutti e 4 i vestiti -> Ema si veste e si unisce!
    game.ask("EMA", "OH GRAZIE AL CIELO!! Avete tutti e 4 i miei vestiti?! Lanciatemeli qui!", [
      {
        text: "Tieni Ema, noi ci giriamo!",
        action: () => {
          CLOTHES.forEach((c) => game.removeItem(c.itemId));
          game.recruitFriend("ema");
          game.setFlag("quest_ema", "done");
          EXTRA.playSuccess();
          game.say("EMA", [
            "*SPLASH! FRUSCIO! FRUSCIO!* ...Ok, potete girarvi!!",
            "Finalmente vestito e fuori da quella pozza! Bofur, Neve, a casa subito — poi facciamo i conti coi biscotti!",
            "Aspetta un attimo: ora siamo in 6... manca solo Cri! Avete già provato a guardare a Riese?"
          ], () => {
            game.say("SISTEMA", [
              "Ema si è unito alla compagnia! (6/7)"
            ]);
          });
        }
      },
      {
        text: "Prima facciamo una foto ricordo...",
        action: () => {
          EXTRA.playError();
          game.say("EMA", [
            "NICK TI GIURO CHE TI SCHIZZO CON L'ACQUA PUZZOLENTE DELLA FONTANA!! Ridammi quei vestiti!!"
          ]);
        }
      }
    ]);
  }

  // Aggancia tutti i tile 'F' della fontana mantenendo il comportamento originale prima e dopo la quest
  fountainTiles.forEach((ft, idx) => {
    const existing = (valla.entities || []).find((e) => e.x === ft.x && e.y === ft.y);
    const origInteract = existing && typeof existing.interact === "function" ? existing.interact : null;
    const isEyes = ft.x === eyesTile.x && ft.y === eyesTile.y;

    const wrappedInteract = (game) => {
      if (game.hasFriend("face") && !game.hasFriend("ema")) {
        interactEmaInFountain(game);
        return;
      }
      if (origInteract) {
        origInteract(game);
      } else {
        game.say("FONTANA DI VALLÀ", [
          "La storica fontana di Vallà. L'acqua ha un odore... leggermente sospetto."
        ]);
      }
    };

    if (existing) {
      existing.interact = wrappedInteract;
      if (isEyes) {
        const origDraw = existing.draw;
        existing.draw = (c, sx, sy, now) => {
          if (typeof origDraw === "function") origDraw(c, sx, sy, now);
          drawEmaEyesInFountain(c, sx, sy, now);
        };
      }
    } else {
      EXTRA.upsertEntity("valla", {
        id: `fontana_ema_tile_${idx}`,
        type: isEyes ? "prop" : "invisible",
        x: ft.x,
        y: ft.y,
        draw: isEyes ? drawEmaEyesInFountain : undefined,
        interact: wrappedInteract
      });
    }
  });

  // ----------------------------------------
  // 8. I 4 VESTITI SOTTERRATI INVISIBILI (APPAIONO SOLO A DIST <= 2!)
  // ----------------------------------------
  function drawBuriedMound(c, sx, sy, now) {
    // Mucchietto di terra smossa + impronte di zampa (appare solo quando sei a 1-2 caselle di distanza!)
    const pulse = 0.5 + 0.5 * Math.sin(now / 150);

    // Alone caldo che segnala il punto di scavo
    c.fillStyle = `rgba(255, 209, 102, ${0.22 + pulse * 0.22})`;
    c.beginPath();
    c.arc(sx + 16, sy + 18, 12, 0, Math.PI * 2);
    c.fill();

    // Mucchietto di terra smossa
    c.fillStyle = "#4a2c16";
    c.beginPath();
    c.ellipse(sx + 16, sy + 20, 11, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#7f4f24";
    c.beginPath();
    c.ellipse(sx + 16, sy + 19, 9, 4.5, 0, 0, Math.PI * 2);
    c.fill();

    // Granelli di terra e impronta zampa
    c.fillStyle = "#3d2210";
    c.fillRect(sx + 13, sy + 17, 2, 2);
    c.fillRect(sx + 17, sy + 16, 2, 2);
    c.fillRect(sx + 15, sy + 20, 3, 2);

    // Piccola etichetta "?" lampeggiante sopra la buca
    const bob = Math.sin(now / 180) * 2;
    c.fillStyle = "#ffd166";
    c.font = "bold 12px monospace";
    c.textAlign = "center";
    c.fillText("?", sx + 16, sy + 9 + bob);
  }

  buriedSpots.forEach(({ item, x, y }) => {
    EXTRA.upsertEntity("valla", {
      id: item.id,
      type: "prop",
      x,
      y,
      // Completamente INVISIBILE finché non sei a 1-2 caselle (BOLLENTE)!
      hidden: (s) => {
        if (!s.flags.ema_quest_started || Boolean(s.flags[item.flag]) || s.party.includes("ema")) {
          return true;
        }
        const d = Math.abs(s.x - x) + Math.abs(s.y - y);
        return d > 2 || d === 0;
      },
      draw: drawBuriedMound,
      interact: (game) => {
        game.setFlag(item.flag, true);
        game.giveItem(item.itemId);
        playDigSound();

        const tot = countFoundClothes();
        const lines = [...item.digLines];
        if (tot >= CLOTHES.length) {
          setTimeout(() => EXTRA.playSuccess(), 260);
          lines.push("EVVAI!! Hai trovato tutti e 4 i vestiti di Ema! Corri alla Fontana prima che congeli!");
        } else {
          lines.push(`Vestiti ritrovati: ${tot}/${CLOTHES.length}. Restano: ${missingClothesText()}. Continua a seguire gli abbai!`);
        }
        game.say("VESTITO DISSOTTERRATO!", lines);
      }
    });
  });

  // ----------------------------------------
  // 9. RADAR CALDO/FREDDO AD ABBAI (AUDIO + HUD SCALABILE SU CANVAS)
  // ----------------------------------------
  (function initBarkRadar() {
    const oldDom = document.getElementById("ema-bark-radar");
    if (oldDom) oldDom.remove();

    let nextBarkAt = 0;
    let barkFlashUntil = 0;
    let toggleDog = false;

    function getHeatInfo(dist) {
      if (dist === 0) {
        return { label: "SEI SOPRA! 1 PASSO E [A]", color: "#06d6a0", bars: 5, interval: 420, vol: 0.048, barkText: "BAU BAU!!" };
      }
      if (dist <= 2) {
        return { label: "BOLLENTE! SCAVA [A]!", color: "#06d6a0", bars: 5, interval: 450, vol: 0.048, barkText: "BAU BAU!!" };
      }
      if (dist <= 5) {
        return { label: "CALDISSIMO!!", color: "#ff4d6d", bars: 4, interval: 720, vol: 0.038, barkText: "BAU BAU!" };
      }
      if (dist <= 10) {
        return { label: "CALDO!", color: "#ff9f1c", bars: 3, interval: 1150, vol: 0.028, barkText: "BAU!" };
      }
      if (dist <= 17) {
        return { label: "TIEPIDO...", color: "#ffd166", bars: 2, interval: 1850, vol: 0.019, barkText: "bau..." };
      }
      return { label: "GELIDO...", color: "#90e0ef", bars: 1, interval: 2900, vol: 0.012, barkText: "bau?" };
    }

    function isRadarActive() {
      return (
        typeof gameStarted !== "undefined" &&
        gameStarted &&
        !dialogue.active &&
        !menuOpen &&
        !transition.active &&
        state.mapId === "valla" &&
        Boolean(state.flags && state.flags.ema_quest_started) &&
        !state.party.includes("ema") &&
        countFoundClothes() < CLOTHES.length
      );
    }

    // Timer audio degli abbai
    setInterval(() => {
      if (!isRadarActive()) return;
      const nearest = getNearestUnfoundSpot(state.x, state.y);
      if (!nearest) return;

      const now = Date.now();
      const heat = getHeatInfo(nearest.dist);

      if (now >= nextBarkAt) {
        toggleDog = !toggleDog;
        playDogBark(toggleDog ? "bofur" : "neve", heat.vol);
        if (nearest.dist <= 2) {
          setTimeout(() => playDogBark(toggleDog ? "neve" : "bofur", heat.vol * 0.9), 155);
        }
        barkFlashUntil = now + 300;
        nextBarkAt = now + heat.interval;
      }
    }, 100);

    // Render HUD radar sul canvas (scala automaticamente su iPhone, PC e Schermo Grande)
    if (window.VISUALS && typeof VISUALS.renderWorldEffects === "function") {
      const origRenderWorldEffects = VISUALS.renderWorldEffects;
      VISUALS.renderWorldEffects = function (c, map, camX, camY, entities) {
        origRenderWorldEffects.call(this, c, map, camX, camY, entities);

        if (!isRadarActive()) return;
        const nearest = getNearestUnfoundSpot(state.x, state.y);
        if (!nearest) return;

        const now = Date.now();
        const heat = getHeatInfo(nearest.dist);
        const isBarking = now < barkFlashUntil;

        const boxW = 204;
        const boxH = 48;
        const bx = 8;
        const by = VIEW_H - boxH - 8;

        c.save();

        // Ombra + pannello scuro
        c.fillStyle = "rgba(0, 0, 0, 0.42)";
        c.fillRect(bx + 2, by + 2, boxW, boxH);
        c.fillStyle = "rgba(14, 16, 28, 0.90)";
        c.fillRect(bx, by, boxW, boxH);

        // Bordo colorato (pulsa quando abbaiano)
        c.strokeStyle = isBarking ? "#ffd166" : heat.color;
        c.lineWidth = isBarking ? 2.5 : 2;
        c.strokeRect(bx, by, boxW, boxH);

        // Riga 1: titolo + badge BAU! o conteggio X/4
        c.font = "bold 10px monospace";
        c.textAlign = "left";
        c.fillStyle = "#e0fbfc";
        c.fillText("🐾 FIUTO CANI", bx + 8, by + 13);

        if (isBarking) {
          c.font = "bold 9.5px monospace";
          const bw = Math.ceil(c.measureText(heat.barkText).width) + 8;
          c.fillStyle = "#ffd166";
          c.fillRect(bx + boxW - bw - 7, by + 4, bw, 12);
          c.fillStyle = "#11111e";
          c.textAlign = "center";
          c.fillText(heat.barkText, bx + boxW - bw / 2 - 7, by + 13);
        } else {
          c.textAlign = "right";
          c.fillStyle = "#cbd5e1";
          c.fillText(`${countFoundClothes()}/${CLOTHES.length}`, bx + boxW - 8, by + 13);
        }

        // Riga 2: 5 tacche di calore belle larghe e leggibili
        const barW = 34;
        const barH = 8;
        const barGap = 4;
        const barStartX = bx + 9;
        const barY = by + 19;
        for (let i = 0; i < 5; i++) {
          const lit = i < heat.bars;
          const x = barStartX + i * (barW + barGap);
          c.fillStyle = lit ? heat.color : "#2b2d42";
          c.fillRect(x, barY, barW, barH);
          if (lit) {
            c.fillStyle = "rgba(255, 255, 255, 0.32)";
            c.fillRect(x, barY, barW, 2);
          }
        }

        // Riga 3: etichetta stato (GELIDO -> BOLLENTE)
        c.font = "bold 10px monospace";
        c.textAlign = "left";
        c.fillStyle = heat.color;
        c.fillText(heat.label, bx + 8, by + 41);

        c.restore();
      };
    }

    // Helper veloce per provare i due abbai da Console (F12)
    window.TEST_BARK = {
      bofur: () => playDogBark("bofur", 0.048),
      neve: () => playDogBark("neve", 0.048)
    };
  })();
  })();