/* ==========================================================================
   MÓDULO: CIELO DE CONSTELACIONES — ETERNIA (EDICIÓN ASTRONÓMICA INTERACTIVA)
   - Conserva 100% las 10 estrellas principales, mensajes, progreso, Luna y Audio
   - 8 Constelaciones interactivas en el firmamento con descubrimiento, trazos
     luminosos, etiquetas flotantes, ondas de energía y susurros secretos
   - TELESCOPIO DE LOS SECRETOS RENOVADO:
     * Lente ocular real con retícula astronómica, anillos de medición y zoom
     * Navegación interactiva (arrastre libre por el cielo o salto por objetivos)
     * Escáner de espectros ocultos y revelación de mensajes secretos
   ========================================================================== */
   const EterniaConstellations = (() => {
    let animId = null;
    let shootingTimer = null;
    let surpriseEventTimer = null;
    let telescopeAnimId = null;
  
    const EXTRA_STORAGE_KEY = "eternia_constellations_extras_v2";
  
    // Estado persistente auxiliar (deseos de la luna, fragmentos fugaces y constelaciones extra)
    let extraState = {
      moonWishes: [],
      caughtFragments: 0,
      revelationSeen: false,
      discoveredExtraConstellations: []
    };
  
    // Estado interactivo en tiempo real
    let pointerX = 0.5;
    let pointerY = 0.5;
    let targetPointerX = 0.5;
    let targetPointerY = 0.5;
    let skyDimFactor = 0;
    let revelationActive = false;
    let highlightedExtraId = null;
    let highlightDecay = 0;
  
    // Entidades del Canvas
    let deepStars = [];
    let nebulae = [];
    let ambientMotes = [];
    let shootingStars = [];
    let energyWaves = [];
    let skySparkles = [];
  
    // 8 Constelaciones adicionales hermosas e interactivas (coordenadas 0-100)
    const EXTRA_CONSTELLATIONS = [
      {
        id: "extra-corona",
        name: "Corona de Eternia",
        latinName: "Corona Aeterna",
        magnitude: "Mag. +1.4",
        whisper: "✦ Corona de Eternia: Donde brilla la luz que inspira todo este universo.",
        telescopeLore: "Sus cinco gemas estelares forman una diadema celeste que solo responde a una mirada sincera.",
        color: "232, 209, 155",
        stars: [
          { x: 9, y: 15 }, { x: 12, y: 10 }, { x: 15.5, y: 14 }, { x: 19, y: 9.5 }, { x: 22, y: 15 }
        ],
        links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]
      },
      {
        id: "extra-lira",
        name: "Lira del Alba",
        latinName: "Lyra Aurorae",
        magnitude: "Mag. +1.8",
        whisper: "✦ Lira del Alba: Cada nota suave que calma el alma en silencio.",
        telescopeLore: "Sus cuerdas invisibles vibran con el viento solar y armonizan el pulso de todo el firmamento.",
        color: "243, 165, 213",
        stars: [
          { x: 67, y: 10 }, { x: 71.5, y: 7.5 }, { x: 73.5, y: 13 }, { x: 68.5, y: 15.5 }
        ],
        links: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]]
      },
      {
        id: "extra-cisne",
        name: "Cisne Astral",
        latinName: "Cygnus Sidereus",
        magnitude: "Mag. +1.2",
        whisper: "✦ Cisne Astral: Alas abiertas cruzando la inmensidad de la noche.",
        telescopeLore: "Surca el río de estrellas llevando deseos silenciosos de un extremo a otro del cosmos.",
        color: "141, 220, 255",
        stars: [
          { x: 84, y: 41 }, { x: 88, y: 47 }, { x: 92, y: 54 }, { x: 83.5, y: 51.5 }, { x: 93, y: 43.5 }
        ],
        links: [[0, 1], [1, 2], [3, 1], [1, 4]]
      },
      {
        id: "extra-fenix",
        name: "Fénix de Luz",
        latinName: "Phoenix Lucis",
        magnitude: "Mag. +1.5",
        whisper: "✦ Fénix de Luz: La fuerza eterna que siempre vuelve a encenderse.",
        telescopeLore: "Renace en cada amanecer cósmico dejando chispas doradas en el horizonte sur-oeste.",
        color: "232, 209, 155",
        stars: [
          { x: 7.5, y: 76 }, { x: 12.5, y: 82 }, { x: 17.5, y: 77 }, { x: 12.5, y: 88 }, { x: 9.5, y: 92 }, { x: 15.5, y: 92 }
        ],
        links: [[0, 1], [1, 2], [1, 3], [3, 4], [3, 5]]
      },
      {
        id: "extra-estela-sur",
        name: "Estela del Sur",
        latinName: "Vela Australis",
        magnitude: "Mag. +2.0",
        whisper: "✦ Estela del Sur: Un rastro de calma que acompaña cada paso nocturno.",
        telescopeLore: "Guía a los viajeros nocturnos con un resplandor violeta sereno e inmutable.",
        color: "168, 139, 255",
        stars: [
          { x: 65, y: 86 }, { x: 71, y: 83.5 }, { x: 77, y: 87 }, { x: 74, y: 92 }, { x: 68, y: 91 }
        ],
        links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]
      },
      {
        id: "extra-corazon-celeste",
        name: "Corazón Celeste",
        latinName: "Cor Caelestis",
        magnitude: "Mag. +1.1",
        whisper: "✦ Corazón Celeste: Dos mitades de luz latiendo al mismo compás.",
        telescopeLore: "Sus seis estrellas trazan un latido luminoso en lo alto del cenit estelar.",
        color: "243, 165, 213",
        stars: [
          { x: 48, y: 12 }, { x: 45, y: 8.5 }, { x: 42.5, y: 11.5 }, { x: 48, y: 16.5 }, { x: 53.5, y: 11.5 }, { x: 51, y: 8.5 }
        ],
        links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]
      },
      {
        id: "extra-arcos-alba",
        name: "Rosa de los Vientos",
        latinName: "Rosa Ventorum",
        magnitude: "Mag. +1.7",
        whisper: "✦ Rosa de los Vientos: Todos los caminos del cielo conducen hacia ti.",
        telescopeLore: "Cuatro puntas cardinales custodian el equilibrio entre el oeste y el corazón del mapa.",
        color: "141, 220, 255",
        stars: [
          { x: 8.5, y: 42 }, { x: 11.5, y: 47 }, { x: 8.5, y: 52 }, { x: 5.5, y: 47 }
        ],
        links: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]
      },
      {
        id: "extra-infinito",
        name: "Lazo del Infinito",
        latinName: "Infinitas",
        magnitude: "Mag. +1.3",
        whisper: "✦ Lazo del Infinito: Una promesa sin principio ni final entre las estrellas.",
        telescopeLore: "Sus dos bucles entrelazados simbolizan los recuerdos que perduran más allá del tiempo.",
        color: "232, 209, 155",
        stars: [
          { x: 41, y: 86 }, { x: 44.5, y: 83 }, { x: 48, y: 86.5 }, { x: 51.5, y: 83 }, { x: 55, y: 86.5 }, { x: 51.5, y: 90 }, { x: 44.5, y: 90 }
        ],
        links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2], [2, 6], [6, 0]]
      }
    ];
  
    // Sistema de Audio Espacial Opcional (Web Audio API)
    let audioCtx = null;
    let ambientNodes = null;
    let soundEnabled = false;
  
    /* ========================================================================
       DATOS DE CONFIGURACIÓN Y PERSISTENCIA
       ======================================================================== */
    function getConstellationsConfig() {
      const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.constellations) || {};
      const recipient = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.recipientName) || "ti";
  
      const fallbackStars = [
        { id: "star-1", title: "Chispa Inicial", x: 15, y: 30, message: `El instante en que nuestros caminos se cruzaron cambió el brillo de todo mi cielo, ${recipient}.` },
        { id: "star-2", title: "Luz Serena", x: 29, y: 18, message: "Tu calma tiene el poder de convertir cualquier tormenta en una noche despejada." },
        { id: "star-3", title: "Eco de Risa", x: 46, y: 24, message: "Cada sonrisa tuya deja una estela luminosa que permanece mucho después de terminar el día." },
        { id: "star-4", title: "Brújula del Alma", x: 63, y: 18, message: "Incluso en la distancia, pensar en ti siempre señala hacia lo verdaderamente importante." },
        { id: "star-5", title: "Destello Sincero", x: 78, y: 31, message: "Admiro la transparencia y nobleza con la que iluminas a quienes te rodean." },
        { id: "star-6", title: "Refugio Nocturno", x: 74, y: 62, message: "Contigo las palabras fluyen sin esfuerzo y el silencio se vuelve compañía." },
        { id: "star-7", title: "Sueño Compartido", x: 56, y: 74, message: "Que cada anhelo que guardas en silencio encuentre su camino hasta cumplirse." },
        { id: "star-8", title: "Promesa Dorada", x: 36, y: 72, message: "Hay personas que pasan y personas que se vuelven parte esencial del firmamento." },
        { id: "star-9", title: "Latido Estelar", x: 19, y: 60, message: "Gracias por ser inspiración, alegría y magia cotidiana." },
        { id: "star-10", title: "Corazón de Eternia", x: 48, y: 46, message: `Eres la estrella central que da sentido y armonía a toda esta constelación, ${recipient}.` }
      ];
  
      const rawStars = Array.isArray(cfg.stars) && cfg.stars.length > 0 ? cfg.stars : fallbackStars;
  
      const stars = rawStars.slice(0, 10).map((s, idx) => ({
        id: s.id || `star-${idx + 1}`,
        title: s.title || s.name || `Estrella ${idx + 1}`,
        x: typeof s.x === "number" ? s.x : fallbackStars[idx % fallbackStars.length].x,
        y: typeof s.y === "number" ? s.y : fallbackStars[idx % fallbackStars.length].y,
        message: s.message || fallbackStars[idx % fallbackStars.length].message
      }));
  
      return {
        title: cfg.title || "CIELO DE CONSTELACIONES",
        subtitle:
          cfg.subtitle ||
          "Explora el firmamento vivo, descubre las diez estrellas y revela la constelación oculta.",
        constellationName: cfg.constellationName || "Constelación de Eternia",
        revealedPhrase:
          cfg.revealedPhrase ||
          `Todas las estrellas del cielo se han unido para formar tu nombre y celebrar tu luz única, ${recipient}.`,
        stars
      };
    }
  
    function getDiscoveredStarIds() {
      if (typeof EterniaStorage !== "undefined" && typeof EterniaStorage.getState === "function") {
        const st = EterniaStorage.getState();
        if (st && Array.isArray(st.discoveredStars)) {
          return st.discoveredStars;
        }
      }
      try {
        const raw = localStorage.getItem("eternia_discovered_stars_fallback");
        return raw ? JSON.parse(raw) : [];
      } catch (_) {
        return [];
      }
    }
  
    function markStarAsDiscovered(starId) {
      if (typeof EterniaStorage !== "undefined" && typeof EterniaStorage.markStarDiscovered === "function") {
        EterniaStorage.markStarDiscovered(starId);
      } else {
        const current = getDiscoveredStarIds();
        if (!current.includes(starId)) {
          current.push(starId);
          try {
            localStorage.setItem("eternia_discovered_stars_fallback", JSON.stringify(current));
          } catch (_) {}
        }
      }
  
      if (typeof EterniaApp !== "undefined" && typeof EterniaApp.updateProgressUI === "function") {
        EterniaApp.updateProgressUI();
      }
    }
  
    function loadExtraState() {
      try {
        const raw = localStorage.getItem(EXTRA_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          extraState = {
            moonWishes: Array.isArray(parsed.moonWishes) ? parsed.moonWishes : [],
            caughtFragments: Number(parsed.caughtFragments) || 0,
            revelationSeen: Boolean(parsed.revelationSeen),
            discoveredExtraConstellations: Array.isArray(parsed.discoveredExtraConstellations)
              ? parsed.discoveredExtraConstellations
              : []
          };
        }
      } catch (_) {}
    }
  
    function saveExtraState() {
      try {
        localStorage.setItem(EXTRA_STORAGE_KEY, JSON.stringify(extraState));
      } catch (_) {}
    }
  
    /* ========================================================================
       SISTEMA DE SONIDO AMBIENTAL OPCIONAL (WEB AUDIO API)
       ======================================================================== */
    function ensureAudioContext() {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      return audioCtx;
    }
  
    function toggleAmbientSound(forceState) {
      soundEnabled = typeof forceState === "boolean" ? forceState : !soundEnabled;
  
      if (!soundEnabled) {
        if (ambientNodes) {
          try {
            ambientNodes.osc1.stop();
            ambientNodes.osc2.stop();
          } catch (_) {}
          ambientNodes = null;
        }
        return false;
      }
  
      const ctx = ensureAudioContext();
      if (!ctx) return false;
  
      if (!ambientNodes) {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = "sine";
        osc1.frequency.value = 146.83;
        osc2.type = "sine";
        osc2.frequency.value = 220.0;
        gain.gain.value = 0.03;
  
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        osc1.start();
        osc2.start();
        ambientNodes = { osc1, osc2, gain };
      }
      return true;
    }
  
    function playStarChime(pitchIndex = 0, isGrandFinale = false) {
      if (!soundEnabled) return;
      const ctx = ensureAudioContext();
      if (!ctx) return;
  
      const now = ctx.currentTime;
      const notes = isGrandFinale
        ? [293.66, 369.99, 440.0, 587.33, 739.99]
        : [440 + pitchIndex * 38, 660 + pitchIndex * 45];
  
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
  
        gain.gain.setValueAtTime(0.001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(isGrandFinale ? 0.07 : 0.045, now + idx * 0.11 + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + (isGrandFinale ? 1.6 : 0.85));
  
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + (isGrandFinale ? 1.7 : 0.9));
      });
    }
  
    /* ========================================================================
       ESTILOS DINÁMICOS PARA EL TELESCOPIO ASTRONÓMICO REAL Y CONSTELACIONES EXTRA
       ======================================================================== */
    function injectTelescopeAndConstellationStyles() {
      if (document.getElementById("eternia-telescope-real-styles")) return;
      const style = document.createElement("style");
      style.id = "eternia-telescope-real-styles";
      style.textContent = `
        .extra-constellation-tag {
          position: absolute;
          transform: translate(-50%, -140%);
          padding: 3px 9px;
          border-radius: 999px;
          font-size: 0.68rem;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: rgba(255, 245, 255, 0.72);
          background: rgba(13, 11, 34, 0.62);
          border: 1px solid rgba(232, 209, 155, 0.24);
          pointer-events: auto;
          cursor: pointer;
          transition: all 0.3s ease;
          white-space: nowrap;
          z-index: 4;
        }
        .extra-constellation-tag:hover,
        .extra-constellation-tag.discovered {
          color: #E8D19B;
          background: rgba(25, 18, 51, 0.88);
          border-color: rgba(232, 209, 155, 0.68);
          box-shadow: 0 0 14px rgba(232, 209, 155, 0.25);
          transform: translate(-50%, -145%) scale(1.06);
        }
  
        /* MODAL DEL TELESCOPIO ASTRONÓMICO REAL */
        .telescope-observatory-shell {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.85rem;
          width: 100%;
        }
        .telescope-eyepiece-frame {
          position: relative;
          width: min(330px, 78vw);
          height: min(330px, 78vw);
          border-radius: 50%;
          background: radial-gradient(circle, #0b0a1d 55%, #030309 100%);
          border: 6px solid #2b2349;
          box-shadow:
            0 0 0 3px rgba(232, 209, 155, 0.55),
            0 0 38px rgba(141, 220, 255, 0.22),
            inset 0 0 42px rgba(0, 0, 0, 0.95);
          overflow: hidden;
          cursor: grab;
          touch-action: none;
          user-select: none;
        }
        .telescope-eyepiece-frame:active {
          cursor: grabbing;
        }
        #telescope-lens-canvas {
          width: 100%;
          height: 100%;
          display: block;
        }
        .telescope-reticle-overlay {
          position: absolute;
          inset: 0;
          pointer-events: none;
          border-radius: 50%;
          box-shadow: inset 0 0 32px 12px rgba(2, 2, 10, 0.92);
        }
        .telescope-reticle-overlay::before,
        .telescope-reticle-overlay::after {
          content: "";
          position: absolute;
          background: rgba(141, 220, 255, 0.28);
        }
        .telescope-reticle-overlay::before {
          left: 50%;
          top: 8%;
          bottom: 8%;
          width: 1px;
          transform: translateX(-50%);
        }
        .telescope-reticle-overlay::after {
          top: 50%;
          left: 8%;
          right: 8%;
          height: 1px;
          transform: translateY(-50%);
        }
        .telescope-reticle-ring {
          position: absolute;
          inset: 22%;
          border-radius: 50%;
          border: 1px dashed rgba(232, 209, 155, 0.35);
        }
        .telescope-reticle-center {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 18px;
          height: 18px;
          transform: translate(-50%, -50%);
          border-radius: 50%;
          border: 1.5px solid #8DDCFF;
          box-shadow: 0 0 10px rgba(141, 220, 255, 0.65);
        }
        .telescope-hud-telemetry {
          position: absolute;
          bottom: 14px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(6, 7, 18, 0.78);
          border: 1px solid rgba(141, 220, 255, 0.35);
          padding: 3px 10px;
          border-radius: 999px;
          font-family: monospace;
          font-size: 0.68rem;
          color: #8DDCFF;
          white-space: nowrap;
        }
        .telescope-controls-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          width: 100%;
        }
        .telescope-zoom-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: rgba(255, 245, 255, 0.06);
          border: 1px solid rgba(232, 209, 155, 0.32);
          border-radius: 999px;
          padding: 0.3rem 0.75rem;
          font-size: 0.78rem;
          color: #E8D19B;
        }
        .telescope-zoom-pill input[type="range"] {
          width: 90px;
          accent-color: #E8D19B;
          cursor: pointer;
        }
        .telescope-target-chips {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 0.35rem;
          max-height: 74px;
          overflow-y: auto;
          padding: 2px;
        }
        .t-chip-btn {
          font-size: 0.7rem;
          padding: 3px 9px;
          border-radius: 999px;
          background: rgba(168, 139, 255, 0.14);
          border: 1px solid rgba(168, 139, 255, 0.35);
          color: #FFF5FF;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .t-chip-btn:hover,
        .t-chip-btn.active {
          background: rgba(232, 209, 155, 0.24);
          border-color: #E8D19B;
          color: #E8D19B;
        }
        .telescope-reading-box {
          width: 100%;
          background: rgba(13, 11, 34, 0.85);
          border: 1px solid rgba(141, 220, 255, 0.35);
          border-radius: 14px;
          padding: 0.75rem 0.95rem;
          text-align: left;
        }
        .telescope-reading-box h4 {
          margin: 0 0 0.25rem;
          font-size: 0.88rem;
          color: #E8D19B;
        }
        .telescope-reading-box p {
          margin: 0;
          font-size: 0.82rem;
          line-height: 1.45;
          color: rgba(255, 245, 255, 0.9);
        }
      `;
      document.head.appendChild(style);
    }
  
    /* ========================================================================
       LIMPIEZA DE CICLO DE VIDA AL ABANDONAR EL MÓDULO
       ======================================================================== */
    function cleanup() {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
      if (telescopeAnimId) {
        cancelAnimationFrame(telescopeAnimId);
        telescopeAnimId = null;
      }
      if (shootingTimer) {
        clearInterval(shootingTimer);
        shootingTimer = null;
      }
      if (surpriseEventTimer) {
        clearInterval(surpriseEventTimer);
        surpriseEventTimer = null;
      }
      if (ambientNodes) {
        toggleAmbientSound(false);
      }
      revelationActive = false;
      skyDimFactor = 0;
    }
  
    /* ========================================================================
       RENDER PRINCIPAL DE CIELO DE CONSTELACIONES
       ======================================================================== */
    function render(container) {
      cleanup();
      loadExtraState();
      injectTelescopeAndConstellationStyles();
  
      const cfg = getConstellationsConfig();
      const discoveredIds = getDiscoveredStarIds();
      const discoveredCount = cfg.stars.filter((s) => discoveredIds.includes(s.id)).length;
      const totalStars = cfg.stars.length;
      const pct = Math.round((discoveredCount / totalStars) * 100);
      const isCompleted = discoveredCount >= totalStars;
  
      container.innerHTML = `
        <div class="constellations-world-shell">
          <header class="world-header constellations-header">
            <span class="world-tag">Mundo 01 · Observatorio Celestial</span>
            <h2 class="section-title">${cfg.title}</h2>
            <p class="section-subtitle">${cfg.subtitle}</p>
          </header>
  
          <!-- PANEL DE INFORMACIÓN CELESTIAL EQUILIBRADO -->
          <section class="constellations-hud-panel" aria-label="Estado del firmamento">
            <div class="const-hud-grid">
              <div class="const-hud-metrics">
                <div class="c-metric-item">
                  <span class="c-metric-label">Estrellas descubiertas</span>
                  <strong class="c-metric-value" id="const-discovered-count">${discoveredCount} / ${totalStars}</strong>
                </div>
                <span class="c-metric-divider" aria-hidden="true"></span>
                <div class="c-metric-item">
                  <span class="c-metric-label">Constelaciones halladas</span>
                  <strong class="c-metric-value" id="const-extra-count">${extraState.discoveredExtraConstellations.length} / ${EXTRA_CONSTELLATIONS.length}</strong>
                </div>
                <span class="c-metric-divider" aria-hidden="true"></span>
                <div class="c-metric-item">
                  <span class="c-metric-label">Fragmentos fugaces</span>
                  <strong class="c-metric-value" id="const-fragments-count">${extraState.caughtFragments}</strong>
                </div>
                <span class="c-metric-divider" aria-hidden="true"></span>
                <div class="c-metric-item">
                  <span class="c-metric-label">Constelación</span>
                  <strong class="c-metric-value gold" id="const-status-label">${isCompleted ? cfg.constellationName : "En formación..."}</strong>
                </div>
              </div>
  
              <div class="const-hud-actions">
                <button type="button" class="c-tool-btn" id="btn-open-telescope" title="Mirar a través del ocular astronómico">
                  🔭 Telescopio de los Secretos
                </button>
                <button type="button" class="c-tool-btn ${soundEnabled ? "active-sound" : ""}" id="btn-toggle-sky-sound" title="Activar o desactivar sonido espacial">
                  ${soundEnabled ? "🔊 Sonido Activo" : "🔇 Sonido"}
                </button>
              </div>
            </div>
  
            <div class="const-progress-wrapper">
              <div class="score-progress-track">
                <div class="score-progress-fill" id="const-progress-fill" style="width: ${pct}%;"></div>
              </div>
            </div>
          </section>
  
          <!-- ESCENARIO CELESTIAL AMPLIO Y DESPEJADO (PROTAGONISTA) -->
          <div class="constellations-sky-viewport ${isCompleted ? "constellation-complete" : ""}" id="constellations-sky-viewport">
            <!-- Lienzo de Nebulosas, Estrellas de Profundidad y Constelaciones -->
            <canvas id="constellations-universe-canvas"></canvas>
  
            <!-- Capa SVG de Trazos Celestiales y Figura Secreta Final -->
            <svg class="constellations-energy-svg" id="constellations-energy-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
  
            <!-- Capa Interactiva de las 10 Estrellas + Constelaciones Extra + La Luna de los Deseos -->
            <div class="constellations-celestial-stage" id="constellations-celestial-stage">
              <!-- LA LUNA DE LOS DESEOS -->
              <button
                type="button"
                class="moon-of-wishes-btn"
                id="btn-moon-of-wishes"
                style="left: 90%; top: 15%;"
                aria-label="Abrir La Luna de los Deseos"
              >
                <span class="moon-orbital-ring" aria-hidden="true"></span>
                <span class="moon-orbital-dot" aria-hidden="true"></span>
                <span class="moon-crescent-sphere" aria-hidden="true"></span>
                <span class="moon-label-pill">🌙 Luna de los Deseos</span>
              </button>
  
              <!-- ETIQUETAS INTERACTIVAS DE LAS 8 CONSTELACIONES DEL FIRMAMENTO -->
              ${EXTRA_CONSTELLATIONS.map((c) => {
                const cx = c.stars.reduce((acc, s) => acc + s.x, 0) / c.stars.length;
                const minY = Math.min(...c.stars.map((s) => s.y));
                const isDisc = extraState.discoveredExtraConstellations.includes(c.id);
                return `
                  <button
                    type="button"
                    class="extra-constellation-tag ${isDisc ? "discovered" : ""}"
                    data-extra-const-id="${c.id}"
                    style="left: ${cx}%; top: ${Math.max(4, minY)}%;"
                    title="Explorar ${c.name}"
                  >
                    ${isDisc ? "✦ " : "✧ "}${c.name}
                  </button>
                `;
              }).join("")}
  
              <!-- LAS 10 ESTRELLAS CON VIDA PROPIA -->
              ${cfg.stars
                .map((star, idx) => {
                  const isDiscovered = discoveredIds.includes(star.id);
                  return `
                    <button
                      type="button"
                      class="living-star-node ${isDiscovered ? "discovered" : ""}"
                      data-star-id="${star.id}"
                      data-star-index="${idx}"
                      style="left: ${star.x}%; top: ${star.y}%; --breath-delay: ${idx * -0.45}s;"
                      aria-label="Estrella ${star.title}"
                    >
                      <span class="star-energy-halo" aria-hidden="true"></span>
                      <span class="star-magnetic-aura" aria-hidden="true"></span>
                      <span class="star-core-diamond" aria-hidden="true"></span>
                      <span class="star-name-caption">${isDiscovered ? "✦ " : ""}${star.title}</span>
                    </button>
                  `;
                })
                .join("")}
            </div>
  
            <!-- Notificación flotante sutil en la parte superior sin tapar estrellas -->
            <div class="sky-whisper-toast" id="sky-whisper-toast" aria-live="polite"></div>
  
            <!-- Ventana Modal Elegante (Mensaje de Estrella, Luna de los Deseos o Telescopio) -->
            <div class="sky-modal-backdrop hidden" id="sky-modal-backdrop">
              <div class="sky-modal-card" id="sky-modal-card"></div>
            </div>
          </div>
  
          <!-- TARJETA INDEPENDIENTE DE LA GRAN REVELACIÓN (DEBAJO DEL ESCENARIO) -->
          <section
            class="grand-revelation-section ${isCompleted ? "visible" : "hidden"}"
            id="grand-revelation-banner"
            aria-live="polite"
          >
            <div class="rev-card-ornament" aria-hidden="true">✦ ✧ ✦</div>
            <span class="rev-tag">Constelación Revelada</span>
            <h3 class="rev-constellation-name">${cfg.constellationName}</h3>
            <p class="rev-phrase">«${cfg.revealedPhrase}»</p>
            <button type="button" class="c-tool-btn gold-btn" id="btn-replay-revelation">
              🌟 Revivir Revelación
            </button>
          </section>
  
          <!-- NAVEGACIÓN DE REGRESO AL MAPA -->
          <div class="constellations-footer-nav">
            <button type="button" class="btn-celestial" id="btn-constellations-back-map">
              ✦ Volver al Mapa del Universo
            </button>
          </div>
        </div>
      `;
  
      initUniverseCanvasEngine(container);
      renderConstellationLinesSVG(container, cfg, discoveredIds, false);
      bindConstellationsInteractions(container, cfg);
    }
  
    /* ========================================================================
       MOTOR DE CANVAS: NEBULOSAS, CONSTELACIONES EXTRA Y PARTÍCULAS
       ======================================================================== */
    function initUniverseCanvasEngine(container) {
      const viewport = container.querySelector("#constellations-sky-viewport");
      const canvas = container.querySelector("#constellations-universe-canvas");
      if (!viewport || !canvas) return;
      const ctx = canvas.getContext("2d");
  
      const prefersReducedMotion =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  
      function resize() {
        const rect = viewport.getBoundingClientRect();
        canvas.width = Math.max(320, Math.floor(rect.width));
        canvas.height = Math.max(460, Math.floor(rect.height));
      }
      resize();
      window.addEventListener("resize", resize);
  
      const starCount = prefersReducedMotion ? 55 : 145;
      deepStars = Array.from({ length: starCount }, (_, i) => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: (i % 4) * 0.45 + 0.5,
        depth: (i % 3) + 1,
        phase: Math.random() * Math.PI * 2,
        speed: 0.012 + Math.random() * 0.02,
        color: ["#FFF5FF", "#A88BFF", "#F3A5D5", "#8DDCFF", "#E8D19B"][i % 5]
      }));
  
      nebulae = [
        { xPct: 0.22, yPct: 0.32, rPct: 0.44, baseAlpha: 0.22, boost: 0, color: [108, 66, 194] },
        { xPct: 0.76, yPct: 0.34, rPct: 0.4, baseAlpha: 0.18, boost: 0, color: [243, 165, 213] },
        { xPct: 0.5, yPct: 0.72, rPct: 0.46, baseAlpha: 0.16, boost: 0, color: [64, 128, 212] },
        { xPct: 0.48, yPct: 0.44, rPct: 0.32, baseAlpha: 0.11, boost: 0, color: [232, 209, 155] }
      ];
  
      ambientMotes = Array.from({ length: prefersReducedMotion ? 12 : 36 }, (_, i) => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.08 - Math.random() * 0.18,
        radius: 1.4 + (i % 4) * 0.85,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? "232, 209, 155" : i % 3 === 1 ? "255, 245, 255" : "243, 165, 213"
      }));
  
      shootingStars = [];
      energyWaves = [];
      skySparkles = [];
  
      setTimeout(() => {
        if (document.body.contains(canvas) && !prefersReducedMotion) {
          spawnShootingStar(canvas.width, canvas.height);
        }
      }, 1800);
  
      shootingTimer = setInterval(() => {
        if (document.body.contains(canvas) && !prefersReducedMotion && shootingStars.length < 2) {
          spawnShootingStar(canvas.width, canvas.height);
        }
      }, 7500);
  
      surpriseEventTimer = setInterval(() => {
        if (!document.body.contains(canvas) || prefersReducedMotion) return;
        triggerNaturalSparkleEvent(canvas.width, canvas.height);
      }, 9500);
  
      let time = 0;
  
      function drawExtraConstellations(w, h, t) {
        if (highlightDecay > 0) {
          highlightDecay = Math.max(0, highlightDecay - 0.012);
        }
  
        EXTRA_CONSTELLATIONS.forEach((c, cIdx) => {
          const isDiscovered = extraState.discoveredExtraConstellations.includes(c.id);
          const isHighlighted = highlightedExtraId === c.id && highlightDecay > 0;
          const baseAlpha = isDiscovered ? 0.52 : 0.3;
          const boost = isHighlighted ? highlightDecay * 0.45 : 0;
          const pulse = baseAlpha + boost + Math.sin(t * 1.4 + cIdx) * 0.09;
  
          // Líneas de unión luminosas
          ctx.save();
          ctx.strokeStyle = `rgba(${c.color}, ${Math.min(0.95, pulse)})`;
          ctx.lineWidth = isHighlighted ? 2.1 : isDiscovered ? 1.45 : 1.05;
          if (isDiscovered || isHighlighted) {
            ctx.shadowColor = `rgba(${c.color}, 0.85)`;
            ctx.shadowBlur = isHighlighted ? 14 : 7;
          }
          ctx.beginPath();
          c.links.forEach(([a, b]) => {
            const sA = c.stars[a];
            const sB = c.stars[b];
            ctx.moveTo((w * sA.x) / 100, (h * sA.y) / 100);
            ctx.lineTo((w * sB.x) / 100, (h * sB.y) / 100);
          });
          ctx.stroke();
          ctx.restore();
  
          // Estrellas de cada constelación con núcleo brillante
          c.stars.forEach((st, sIdx) => {
            const sx = (w * st.x) / 100;
            const sy = (h * st.y) / 100;
            const glow = (isHighlighted ? 7.5 : isDiscovered ? 5.6 : 4.4) + Math.sin(t * 2.2 + sIdx) * 1.1;
  
            const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, glow);
            grad.addColorStop(0, `rgba(255, 245, 255, ${Math.min(1, pulse + 0.48)})`);
            grad.addColorStop(0.45, `rgba(${c.color}, ${Math.min(0.9, pulse + 0.2)})`);
            grad.addColorStop(1, "transparent");
  
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(sx, sy, glow, 0, Math.PI * 2);
            ctx.fill();
          });
        });
      }
  
      function renderLoop() {
        if (!document.body.contains(canvas)) {
          window.removeEventListener("resize", resize);
          cleanup();
          return;
        }
  
        time += 0.008;
        pointerX += (targetPointerX - pointerX) * 0.06;
        pointerY += (targetPointerY - pointerY) * 0.06;
  
        const w = canvas.width;
        const h = canvas.height;
        const parallaxX = prefersReducedMotion ? 0 : (pointerX - 0.5) * 24;
        const parallaxY = prefersReducedMotion ? 0 : (pointerY - 0.5) * 18;
  
        // 1. Fondo espacial profundo
        const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.44, 30, w * 0.5, h * 0.5, w * 0.88);
        bgGrad.addColorStop(0, "#191233");
        bgGrad.addColorStop(0.55, "#0d0b22");
        bgGrad.addColorStop(1, "#060612");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
  
        // 2. Nebulosas luminosas
        nebulae.forEach((neb, idx) => {
          if (neb.boost > 0) neb.boost = Math.max(0, neb.boost - 0.003);
          const nx = w * neb.xPct + Math.cos(time * 0.45 + idx) * 26 - parallaxX * 0.3;
          const ny = h * neb.yPct + Math.sin(time * 0.38 + idx) * 18 - parallaxY * 0.3;
          const radius = Math.max(w, h) * neb.rPct;
          const alpha = neb.baseAlpha + neb.boost + Math.sin(time + idx) * 0.02;
  
          const g = ctx.createRadialGradient(nx, ny, 8, nx, ny, radius);
          g.addColorStop(0, `rgba(${neb.color[0]}, ${neb.color[1]}, ${neb.color[2]}, ${Math.max(0.05, alpha)})`);
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        });
  
        // 3. Estrellas de fondo multicapa con Parallax
        for (const st of deepStars) {
          st.phase += st.speed;
          const sx = ((st.x - parallaxX * (st.depth * 0.24)) % w + w) % w;
          const sy = ((st.y - parallaxY * (st.depth * 0.24)) % h + h) % h;
          ctx.fillStyle = st.color;
          ctx.globalAlpha = 0.24 + ((Math.sin(st.phase) + 1) * 0.36);
          ctx.beginPath();
          ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
  
        // 3B. Las 8 Constelaciones interactivas del firmamento
        drawExtraConstellations(w, h, time);
  
        // 4. Partículas luminosas naturales con halo radial
        for (const m of ambientMotes) {
          m.phase += 0.025;
          if (revelationActive) {
            m.x += (w * 0.48 - m.x) * 0.032;
            m.y += (h * 0.46 - m.y) * 0.032;
          } else {
            m.x += m.vx + Math.sin(m.phase * 0.5) * 0.08;
            m.y += m.vy;
            if (m.y < -10) m.y = h + 10;
            if (m.x < -10) m.x = w + 10;
            if (m.x > w + 10) m.x = -10;
          }
  
          const glowR = m.radius * 3.4;
          const alpha = 0.35 + ((Math.sin(m.phase) + 1) * 0.3);
          const halo = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, glowR);
          halo.addColorStop(0, `rgba(${m.color}, ${alpha})`);
          halo.addColorStop(0.45, `rgba(${m.color}, ${alpha * 0.35})`);
          halo.addColorStop(1, "transparent");
  
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(m.x, m.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
  
        // 5. Destellos estelares ocasionales
        for (let i = skySparkles.length - 1; i >= 0; i--) {
          const sp = skySparkles[i];
          sp.life--;
          const t = 1 - sp.life / sp.maxLife;
          const pulse = Math.sin(t * Math.PI);
          const r = sp.maxR * pulse;
  
          const sg = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, Math.max(1, r));
          sg.addColorStop(0, `rgba(255, 245, 255, ${0.9 * pulse})`);
          sg.addColorStop(0.35, `rgba(232, 209, 155, ${0.45 * pulse})`);
          sg.addColorStop(1, "transparent");
  
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, Math.max(1, r), 0, Math.PI * 2);
          ctx.fill();
  
          if (sp.life <= 0) skySparkles.splice(i, 1);
        }
  
        // 6. Estrellas fugaces delicadas
        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const ss = shootingStars[i];
          ss.x += ss.vx;
          ss.y += ss.vy;
          ss.life--;
  
          const tailLen = 9;
          const tail = ctx.createLinearGradient(ss.x, ss.y, ss.x - ss.vx * tailLen, ss.y - ss.vy * tailLen);
          tail.addColorStop(0, "rgba(255, 245, 255, 0.92)");
          tail.addColorStop(0.4, "rgba(141, 220, 255, 0.45)");
          tail.addColorStop(1, "transparent");
  
          ctx.strokeStyle = tail;
          ctx.lineCap = "round";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(ss.x, ss.y);
          ctx.lineTo(ss.x - ss.vx * tailLen, ss.y - ss.vy * tailLen);
          ctx.stroke();
  
          const headGlow = ctx.createRadialGradient(ss.x, ss.y, 0, ss.x, ss.y, 11);
          headGlow.addColorStop(0, "#FFF5FF");
          headGlow.addColorStop(0.45, "rgba(232, 209, 155, 0.75)");
          headGlow.addColorStop(1, "transparent");
          ctx.fillStyle = headGlow;
          ctx.beginPath();
          ctx.arc(ss.x, ss.y, 11, 0, Math.PI * 2);
          ctx.fill();
  
          if (ss.life <= 0 || ss.x < -80 || ss.x > w + 80 || ss.y > h + 80) {
            skySparkles.push({ x: ss.x, y: ss.y, maxR: 22, life: 45, maxLife: 45 });
            shootingStars.splice(i, 1);
          }
        }
  
        // 7. Ondas de energía expansivas
        for (let i = energyWaves.length - 1; i >= 0; i--) {
          const ew = energyWaves[i];
          ew.r += ew.speed;
          ew.alpha -= 0.016;
          if (ew.alpha <= 0) {
            energyWaves.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = ew.color;
          ctx.globalAlpha = ew.alpha;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(ew.x, ew.y, ew.r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
  
        // 8. Oscurecimiento dramático breve durante La Gran Revelación
        if (skyDimFactor > 0) {
          ctx.fillStyle = `rgba(4, 4, 14, ${skyDimFactor})`;
          ctx.fillRect(0, 0, w, h);
        }
  
        animId = requestAnimationFrame(renderLoop);
      }
  
      animId = requestAnimationFrame(renderLoop);
    }
  
    function spawnShootingStar(w, h) {
      const fromLeft = Math.random() > 0.45;
      const startX = fromLeft ? Math.random() * (w * 0.38) : w * (0.62 + Math.random() * 0.32);
      const startY = Math.random() * (h * 0.25);
      const speedX = (fromLeft ? 1 : -1) * (2.4 + Math.random() * 1.1);
      const speedY = 1.45 + Math.random() * 0.8;
  
      shootingStars.push({
        x: startX,
        y: startY,
        vx: speedX,
        vy: speedY,
        life: 230
      });
    }
  
    function triggerNaturalSparkleEvent(w, h) {
      if (Math.random() > 0.45) {
        skySparkles.push({
          x: w * (0.15 + Math.random() * 0.7),
          y: h * (0.15 + Math.random() * 0.65),
          maxR: 26 + Math.random() * 14,
          life: 95,
          maxLife: 95
        });
      } else {
        const targetNeb = nebulae[Math.floor(Math.random() * nebulae.length)];
        if (targetNeb) targetNeb.boost = 0.18;
      }
    }
  
    function emitEnergyWaveAtPct(container, xPct, yPct, color = "#8DDCFF", speed = 5.0) {
      const canvas = container.querySelector("#constellations-universe-canvas");
      if (!canvas) return;
      energyWaves.push({
        x: (canvas.width * xPct) / 100,
        y: (canvas.height * yPct) / 100,
        r: 8,
        speed,
        alpha: 0.9,
        color
      });
    }
  
    /* ========================================================================
       TRAZOS DE CONSTELACIONES QUE SE DIBUJAN SOLOS + DESTELLOS VIAJEROS
       ======================================================================== */
    function renderConstellationLinesSVG(container, cfg, discoveredIds, animateLatest) {
      const svg = container.querySelector("#constellations-energy-svg");
      if (!svg) return;
  
      const discoveredStars = cfg.stars.filter((s) => discoveredIds.includes(s.id));
      const isComplete = discoveredStars.length >= cfg.stars.length;
      const strokeColor = isComplete ? "#E8D19B" : "#8DDCFF";
  
      let pathsMarkup = `
        <defs>
          <filter id="celestial-line-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="0.45" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      `;
  
      for (let i = 0; i < discoveredStars.length - 1; i++) {
        const s1 = discoveredStars[i];
        const s2 = discoveredStars[i + 1];
        const isNewestSegment = animateLatest && i === discoveredStars.length - 2;
  
        pathsMarkup += `
          <line
            x1="${s1.x}"
            y1="${s1.y}"
            x2="${s2.x}"
            y2="${s2.y}"
            stroke="${strokeColor}"
            stroke-width="${isComplete ? "0.42" : "0.3"}"
            stroke-linecap="round"
            filter="url(#celestial-line-glow)"
            class="celestial-traced-line ${isNewestSegment ? "newly-drawn" : ""}"
          />
          <circle r="0.45" fill="#FFF5FF" class="line-traveler-spark">
            <animateMotion
              dur="${2.8 + (i % 3) * 0.7}s"
              repeatCount="indefinite"
              path="M ${s1.x} ${s1.y} L ${s2.x} ${s2.y}"
            />
          </circle>
        `;
      }
  
      if (isComplete && discoveredStars.length >= 3) {
        const first = discoveredStars[0];
        const last = discoveredStars[discoveredStars.length - 1];
        pathsMarkup += `
          <line
            x1="${last.x}"
            y1="${last.y}"
            x2="${first.x}"
            y2="${first.y}"
            stroke="#F3A5D5"
            stroke-width="0.42"
            stroke-linecap="round"
            filter="url(#celestial-line-glow)"
            class="celestial-traced-line secret-closure-line"
          />
        `;
      }
  
      svg.innerHTML = pathsMarkup;
    }
  
    /* ========================================================================
       LA GRAN REVELACIÓN: SECUENCIA CINEMATOGRÁFICA + TARJETA DEBAJO DEL CIELO
       ======================================================================== */
    function runGrandRevelationSequence(container, cfg) {
      const viewport = container.querySelector("#constellations-sky-viewport");
      const revelationSection = container.querySelector("#grand-revelation-banner");
      const statusLabel = container.querySelector("#const-status-label");
  
      revelationActive = true;
      playStarChime(0, true);
  
      skyDimFactor = 0.55;
      if (viewport) viewport.classList.add("revelation-awakening");
  
      container.querySelectorAll(".living-star-node").forEach((node, idx) => {
        setTimeout(() => {
          node.classList.add("supernova-glow");
        }, idx * 100);
      });
  
      setTimeout(() => {
        skyDimFactor = 0.12;
        emitEnergyWaveAtPct(container, 48, 46, "#E8D19B", 7.2);
        emitEnergyWaveAtPct(container, 48, 46, "#F3A5D5", 5.0);
        renderConstellationLinesSVG(container, cfg, getDiscoveredStarIds(), true);
      }, 1200);
  
      setTimeout(() => {
        skyDimFactor = 0;
        revelationActive = false;
        if (viewport) {
          viewport.classList.remove("revelation-awakening");
          viewport.classList.add("constellation-complete");
        }
        if (statusLabel) statusLabel.textContent = cfg.constellationName;
        if (revelationSection) {
          revelationSection.classList.remove("hidden");
          revelationSection.classList.add("visible");
          revelationSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 2300);
    }
  
    /* ========================================================================
       ACTIVAR CONSTELACIÓN ADICIONAL (AL TOCAR SUS ESTRELLAS O SU ETIQUETA)
       ======================================================================== */
    function activateExtraConstellation(container, constObj) {
      const cx = constObj.stars.reduce((acc, s) => acc + s.x, 0) / constObj.stars.length;
      const cy = constObj.stars.reduce((acc, s) => acc + s.y, 0) / constObj.stars.length;
  
      highlightedExtraId = constObj.id;
      highlightDecay = 1.0;
  
      const isNew = !extraState.discoveredExtraConstellations.includes(constObj.id);
      if (isNew) {
        extraState.discoveredExtraConstellations.push(constObj.id);
        saveExtraState();
  
        const extraCountEl = container.querySelector("#const-extra-count");
        if (extraCountEl) {
          extraCountEl.textContent = `${extraState.discoveredExtraConstellations.length} / ${EXTRA_CONSTELLATIONS.length}`;
        }
  
        const tagBtn = container.querySelector(`[data-extra-const-id="${constObj.id}"]`);
        if (tagBtn) {
          tagBtn.classList.add("discovered");
          tagBtn.textContent = `✦ ${constObj.name}`;
        }
      }
  
      emitEnergyWaveAtPct(container, cx, cy, isNew ? "#E8D19B" : "#F3A5D5", 4.6);
      playStarChime((EXTRA_CONSTELLATIONS.indexOf(constObj) + 2) % 6, false);
      showSkyToast(container, `${constObj.whisper} (${constObj.latinName})`);
    }
  
    /* ========================================================================
       INTERACCIONES: ESTRELLAS, CONSTELACIONES, LUNA DE LOS DESEOS Y TELESCOPIO
       ======================================================================== */
    function bindConstellationsInteractions(container, cfg) {
      const viewport = container.querySelector("#constellations-sky-viewport");
      const stage = container.querySelector("#constellations-celestial-stage");
      const canvas = container.querySelector("#constellations-universe-canvas");
  
      const updatePointer = (clientX, clientY) => {
        if (!viewport) return;
        const rect = viewport.getBoundingClientRect();
        targetPointerX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        targetPointerY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
  
        if (stage) {
          const sx = (0.5 - targetPointerX) * 12;
          const sy = (0.5 - targetPointerY) * 9;
          stage.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
        }
  
        const cursorPctX = targetPointerX * 100;
        const cursorPctY = targetPointerY * 100;
        container.querySelectorAll(".living-star-node").forEach((starEl) => {
          const sx = parseFloat(starEl.style.left);
          const sy = parseFloat(starEl.style.top);
          const dist = Math.hypot(cursorPctX - sx, cursorPctY - sy);
          if (dist < 12) {
            const pullX = (cursorPctX - sx) * 0.2;
            const pullY = (cursorPctY - sy) * 0.2;
            starEl.style.setProperty("--mag-x", `${pullX}px`);
            starEl.style.setProperty("--mag-y", `${pullY}px`);
            starEl.classList.add("magnetic-near");
          } else {
            starEl.style.setProperty("--mag-x", "0px");
            starEl.style.setProperty("--mag-y", "0px");
            starEl.classList.remove("magnetic-near");
          }
        });
      };
  
      if (viewport) {
        viewport.addEventListener("mousemove", (e) => updatePointer(e.clientX, e.clientY));
        viewport.addEventListener(
          "touchmove",
          (e) => {
            if (e.touches && e.touches[0]) {
              updatePointer(e.touches[0].clientX, e.touches[0].clientY);
            }
          },
          { passive: true }
        );
  
        const handleSkyTap = (clientX, clientY, targetEl) => {
          if (!canvas) return;
          const rect = canvas.getBoundingClientRect();
          const cx = ((clientX - rect.left) / rect.width) * canvas.width;
          const cy = ((clientY - rect.top) / rect.height) * canvas.height;
  
          // 1. Intentar atrapar estrella fugaz primero
          for (let i = shootingStars.length - 1; i >= 0; i--) {
            const ss = shootingStars[i];
            if (Math.hypot(cx - ss.x, cy - ss.y) < 48) {
              const xPct = (ss.x / canvas.width) * 100;
              const yPct = (ss.y / canvas.height) * 100;
              shootingStars.splice(i, 1);
  
              extraState.caughtFragments += 1;
              saveExtraState();
              playStarChime(extraState.caughtFragments % 5, false);
              emitEnergyWaveAtPct(container, xPct, yPct, "#E8D19B", 5.2);
  
              const fragEl = container.querySelector("#const-fragments-count");
              if (fragEl) fragEl.textContent = extraState.caughtFragments;
  
              showSkyToast(
                container,
                "💫 ¡Fragmento de luz fugaz atrapado! («Cada destello guarda un deseo bonito para ti»)"
              );
              return;
            }
          }
  
          // 2. Si tocó cerca de alguna estrella de las 8 constelaciones extra
          if (targetEl && targetEl.closest("button")) return;
          const clickXPct = ((clientX - rect.left) / rect.width) * 100;
          const clickYPct = ((clientY - rect.top) / rect.height) * 100;
  
          for (const c of EXTRA_CONSTELLATIONS) {
            const hit = c.stars.some(
              (st) => Math.hypot(st.x - clickXPct, st.y - clickYPct) < 4.5
            );
            if (hit) {
              activateExtraConstellation(container, c);
              return;
            }
          }
        };
  
        viewport.addEventListener("click", (e) => handleSkyTap(e.clientX, e.clientY, e.target));
        viewport.addEventListener(
          "touchstart",
          (e) => {
            if (e.touches && e.touches[0]) {
              updatePointer(e.touches[0].clientX, e.touches[0].clientY);
              handleSkyTap(e.touches[0].clientX, e.touches[0].clientY, e.target);
            }
          },
          { passive: true }
        );
      }
  
      // Etiquetas clicables de las 8 constelaciones extra
      container.querySelectorAll(".extra-constellation-tag").forEach((tagBtn) => {
        tagBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const id = tagBtn.getAttribute("data-extra-const-id");
          const found = EXTRA_CONSTELLATIONS.find((c) => c.id === id);
          if (found) activateExtraConstellation(container, found);
        });
      });
  
      // Selección de cualquiera de las 10 Estrellas Principales
      container.querySelectorAll(".living-star-node").forEach((starBtn) => {
        starBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const starId = starBtn.getAttribute("data-star-id");
          const starIdx = Number(starBtn.getAttribute("data-star-index")) || 0;
          const starObj = cfg.stars.find((s) => s.id === starId);
          if (!starObj) return;
  
          const prevDiscovered = getDiscoveredStarIds();
          const wasNew = !prevDiscovered.includes(starObj.id);
  
          if (wasNew) {
            markStarAsDiscovered(starObj.id);
          }
  
          const currentDiscovered = getDiscoveredStarIds();
          const discoveredCount = cfg.stars.filter((s) => currentDiscovered.includes(s.id)).length;
          const pct = Math.round((discoveredCount / cfg.stars.length) * 100);
  
          starBtn.classList.add("discovered", "star-selected-burst");
          setTimeout(() => starBtn.classList.remove("star-selected-burst"), 700);
  
          const caption = starBtn.querySelector(".star-name-caption");
          if (caption) caption.textContent = `✦ ${starObj.title}`;
  
          emitEnergyWaveAtPct(container, starObj.x, starObj.y, wasNew ? "#E8D19B" : "#8DDCFF", 4.8);
          playStarChime(starIdx, false);
          renderConstellationLinesSVG(container, cfg, currentDiscovered, wasNew);
  
          const countEl = container.querySelector("#const-discovered-count");
          const fillEl = container.querySelector("#const-progress-fill");
          if (countEl) countEl.textContent = `${discoveredCount} / ${cfg.stars.length}`;
          if (fillEl) fillEl.style.width = `${pct}%`;
  
          openStarMessageModal(container, starObj, wasNew, () => {
            if (wasNew && discoveredCount >= cfg.stars.length && !extraState.revelationSeen) {
              extraState.revelationSeen = true;
              saveExtraState();
              runGrandRevelationSequence(container, cfg);
            }
          });
        });
      });
  
      // La Luna de los Deseos
      container.querySelector("#btn-moon-of-wishes")?.addEventListener("click", (e) => {
        e.stopPropagation();
        openMoonOfWishesModal(container);
      });
  
      // El Telescopio de los Secretos (Versión Astronómica Interactiva Real)
      container.querySelector("#btn-open-telescope")?.addEventListener("click", () => {
        openSecretTelescopeModal(container, cfg);
      });
  
      // Botón de Sonido Ambiental
      container.querySelector("#btn-toggle-sky-sound")?.addEventListener("click", (e) => {
        const active = toggleAmbientSound();
        e.currentTarget.textContent = active ? "🔊 Sonido Activo" : "🔇 Sonido";
        e.currentTarget.classList.toggle("active-sound", active);
      });
  
      // Repetir animación de La Gran Revelación
      container.querySelector("#btn-replay-revelation")?.addEventListener("click", () => {
        runGrandRevelationSequence(container, cfg);
      });
  
      // Volver al Mapa del Universo
      container.querySelector("#btn-constellations-back-map")?.addEventListener("click", () => {
        cleanup();
        if (typeof EterniaNavigation !== "undefined") {
          EterniaNavigation.switchView("map");
        }
      });
    }
  
    /* ========================================================================
       MODALES: MENSAJE DE ESTRELLA, LUNA DE LOS DESEOS Y TELESCOPIO ASTRONÓMICO
       ======================================================================== */
    function showSkyModal(container, htmlContent, onCloseCallback = null) {
      const backdrop = container.querySelector("#sky-modal-backdrop");
      const card = container.querySelector("#sky-modal-card");
      if (!backdrop || !card) return;
  
      if (telescopeAnimId) {
        cancelAnimationFrame(telescopeAnimId);
        telescopeAnimId = null;
      }
  
      card.innerHTML = htmlContent;
      backdrop.classList.remove("hidden");
  
      const close = () => {
        if (telescopeAnimId) {
          cancelAnimationFrame(telescopeAnimId);
          telescopeAnimId = null;
        }
        backdrop.classList.add("hidden");
        if (typeof onCloseCallback === "function") onCloseCallback();
      };
  
      card.querySelectorAll("[data-close-skymodal]").forEach((btn) => btn.addEventListener("click", close));
      backdrop.onclick = (e) => {
        if (e.target === backdrop) close();
      };
    }
  
    function openStarMessageModal(container, starObj, wasNew, onCloseCallback) {
      showSkyModal(
        container,
        `
          <div class="star-modal-spark">✦</div>
          <span class="world-tag">${wasNew ? "Nueva Estrella Descubierta" : "Estrella Iluminada"}</span>
          <h3 class="sky-modal-title">${starObj.title}</h3>
          <div class="sky-modal-quote">
            <p>«${starObj.message}»</p>
          </div>
          <button type="button" class="btn-save-universe" data-close-skymodal>
            Continuar Contemplando ✨
          </button>
        `,
        onCloseCallback
      );
    }
  
    function openMoonOfWishesModal(container) {
      const wishesListHTML =
        extraState.moonWishes.length === 0
          ? `<p style="font-size: 0.84rem; opacity: 0.72;">La luna aguarda silenciosa tu primer deseo...</p>`
          : `<div class="moon-wishes-list">
              ${extraState.moonWishes
                .map(
                  (w) => `
                <div class="moon-wish-pill">
                  <span>🌙</span>
                  <div>
                    <p>«${w.text}»</p>
                    <small>${w.date}</small>
                  </div>
                </div>
              `
                )
                .join("")}
            </div>`;
  
      showSkyModal(
        container,
        `
          <div style="font-size: 2.5rem; margin-bottom: 0.35rem; filter: drop-shadow(0 0 16px #E8D19B);">🌙</div>
          <span class="world-tag" style="color: var(--color-gold);">Santuario Lunar</span>
          <h3 class="sky-modal-title">La Luna de los Deseos</h3>
          <p style="font-size: 0.88rem; color: rgba(255,245,255,0.82); margin-bottom: 0.85rem;">
            «Quien confía un deseo a la luz de la luna siembra una estrella que algún día iluminará su camino.»
          </p>
  
          <textarea
            id="input-moon-wish"
            class="wish-rose-input"
            rows="2"
            maxlength="180"
            placeholder="Escribe un deseo o pensamiento para confiarlo a la luna..."
          ></textarea>
  
          <button type="button" class="btn-save-universe" id="btn-save-moon-wish" style="margin-top: 0.75rem;">
            ✨ Enviar Deseo a la Luna
          </button>
  
          <div style="margin-top: 1.1rem; text-align: left;">
            <strong style="font-size: 0.76rem; color: var(--color-gold); letter-spacing: 0.1em; text-transform: uppercase;">
              Deseos Custodiados (${extraState.moonWishes.length})
            </strong>
            ${wishesListHTML}
          </div>
  
          <button type="button" class="btn-celestial" style="margin-top: 1rem;" data-close-skymodal>
            Volver al Cielo
          </button>
        `
      );
  
      const card = container.querySelector("#sky-modal-card");
      card?.querySelector("#btn-save-moon-wish")?.addEventListener("click", () => {
        const val = card.querySelector("#input-moon-wish")?.value.trim() || "";
        if (!val) return;
  
        const today = new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
        extraState.moonWishes.unshift({ text: val, date: today });
        saveExtraState();
  
        emitEnergyWaveAtPct(container, 90, 15, "#E8D19B", 5.2);
        playStarChime(3, false);
        openMoonOfWishesModal(container);
      });
    }
  
    /* ========================================================================
       TELESCOPIO DE LOS SECRETOS RENOVADO: OCULAR REAL INTERACTIVO CON ZOOM Y ARRASTRE
       ======================================================================== */
    function openSecretTelescopeModal(container, cfg) {
      const discoveredIds = getDiscoveredStarIds();
  
      // Reunir todos los cuerpos celestes observables a través del ocular
      const celestialTargets = [
        ...EXTRA_CONSTELLATIONS.map((c) => {
          const cx = c.stars.reduce((acc, s) => acc + s.x, 0) / c.stars.length;
          const cy = c.stars.reduce((acc, s) => acc + s.y, 0) / c.stars.length;
          return {
            id: c.id,
            type: "constellation",
            title: `${c.name} (${c.latinName})`,
            x: cx,
            y: cy,
            color: c.color,
            detail: `${c.telescopeLore} — ${c.whisper}`,
            rawConstellation: c
          };
        }),
        ...cfg.stars.map((s) => {
          const unlocked = discoveredIds.includes(s.id);
          return {
            id: s.id,
            type: "star",
            title: `Estrella Principal: ${s.title}`,
            x: s.x,
            y: s.y,
            color: unlocked ? "232, 209, 155" : "141, 220, 255",
            detail: unlocked
              ? `«${s.message}»`
              : "Señal luminosa aún por despertar en el mapa principal. Haz clic sobre ella en el cielo para revelar su mensaje completo."
          };
        }),
        {
          id: "target-moon",
          type: "moon",
          title: "Luna de los Deseos (Santuario Orbital)",
          x: 90,
          y: 15,
          color: "232, 209, 155",
          detail: `Custodia actualmente ${extraState.moonWishes.length} deseo(s) enviado(s) al firmamento.`
        }
      ];
  
      showSkyModal(
        container,
        `
          <div class="telescope-observatory-shell">
            <div>
              <span class="world-tag" style="color: var(--color-blue);">Ocular Astronómico · Lente de Alta Precisión</span>
              <h3 class="sky-modal-title" style="margin: 0.2rem 0;">Telescopio de los Secretos</h3>
              <p style="font-size: 0.8rem; color: rgba(255,245,255,0.76); margin: 0;">
                Arrastra dentro del lente para explorar el cielo o elige una constelación para enfocarla.
              </p>
            </div>
  
            <!-- OCULAR CIRCULAR REAL CON RETÍCULA Y CANVAS EN VIVO -->
            <div class="telescope-eyepiece-frame" id="telescope-eyepiece">
              <canvas id="telescope-lens-canvas" width="340" height="340"></canvas>
              <div class="telescope-reticle-overlay">
                <div class="telescope-reticle-ring"></div>
                <div class="telescope-reticle-center"></div>
              </div>
              <div class="telescope-hud-telemetry" id="telescope-telemetry">
                AR 48.0° · DEC +46.0° · 2.4x
              </div>
            </div>
  
            <!-- CONTROLES DE AUMENTO Y ENFOQUE RÁPIDO -->
            <div class="telescope-controls-bar">
              <label class="telescope-zoom-pill">
                🔍 Zoom
                <input type="range" id="telescope-zoom-slider" min="1.6" max="4.2" step="0.1" value="2.4" />
                <span id="telescope-zoom-label">2.4x</span>
              </label>
              <button type="button" class="c-tool-btn" id="btn-telescope-scan" style="padding: 0.38rem 0.8rem; font-size: 0.76rem;">
                ✨ Enfoque Automático
              </button>
            </div>
  
            <!-- SELECTOR DE OBJETIVOS CELESTES -->
            <div class="telescope-target-chips" id="telescope-target-chips">
              ${EXTRA_CONSTELLATIONS.map(
                (c) => `<button type="button" class="t-chip-btn" data-focus-id="${c.id}">✦ ${c.name}</button>`
              ).join("")}
            </div>
  
            <!-- LECTURA DEL OBJETIVO ENFOCADO EN LA RETÍCULA -->
            <div class="telescope-reading-box" id="telescope-reading-box">
              <h4>🔭 Exploración Libre del Firmamento</h4>
              <p>Mueve el lente con el ratón o el dedo hacia cualquier constelación brillante para analizar su espectro y descubrir su secreto.</p>
            </div>
  
            <button type="button" class="btn-celestial" data-close-skymodal>
              Cerrar Ocular
            </button>
          </div>
        `
      );
  
      const card = container.querySelector("#sky-modal-card");
      const lensCanvas = card?.querySelector("#telescope-lens-canvas");
      const eyepiece = card?.querySelector("#telescope-eyepiece");
      const telemetryEl = card?.querySelector("#telescope-telemetry");
      const zoomSlider = card?.querySelector("#telescope-zoom-slider");
      const zoomLabel = card?.querySelector("#telescope-zoom-label");
      const readingBox = card?.querySelector("#telescope-reading-box");
  
      if (!lensCanvas || !eyepiece) return;
      const lCtx = lensCanvas.getContext("2d");
  
      // Estado interno de la cámara del telescopio (en coordenadas porcentaje 0-100)
      let camX = 48;
      let camY = 46;
      let targetCamX = 48;
      let targetCamY = 46;
      let zoom = 2.4;
      let isDragging = false;
      let lastClientX = 0;
      let lastClientY = 0;
      let lastFocusedId = null;
      let scanIndex = 0;
  
      // Estrellas de campo profundo exclusivas para el lente del telescopio
      const lensFieldStars = Array.from({ length: 180 }, (_, i) => ({
        x: (i * 37.3) % 100,
        y: (i * 61.7) % 100,
        size: (i % 3) * 0.55 + 0.6,
        phase: i * 0.7,
        color: i % 4 === 0 ? "#E8D19B" : i % 3 === 0 ? "#8DDCFF" : "#FFF5FF"
      }));
  
      // Arrastre con ratón o táctil para mover el telescopio por el cielo
      eyepiece.addEventListener("pointerdown", (e) => {
        isDragging = true;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        eyepiece.setPointerCapture(e.pointerId);
      });
  
      eyepiece.addEventListener("pointermove", (e) => {
        if (!isDragging) return;
        const dx = e.clientX - lastClientX;
        const dy = e.clientY - lastClientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
  
        const sensitivity = 0.24 / (zoom * 0.65);
        targetCamX = Math.max(4, Math.min(96, targetCamX - dx * sensitivity));
        targetCamY = Math.max(4, Math.min(96, targetCamY - dy * sensitivity));
      });
  
      const endDrag = () => {
        isDragging = false;
      };
      eyepiece.addEventListener("pointerup", endDrag);
      eyepiece.addEventListener("pointercancel", endDrag);
  
      // Control de Zoom
      zoomSlider?.addEventListener("input", (e) => {
        zoom = parseFloat(e.target.value) || 2.4;
        if (zoomLabel) zoomLabel.textContent = `${zoom.toFixed(1)}x`;
      });
  
      // Botones de enfoque rápido hacia cada constelación
      card.querySelectorAll("[data-focus-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const fId = btn.getAttribute("data-focus-id");
          const target = celestialTargets.find((t) => t.id === fId);
          if (!target) return;
          targetCamX = target.x;
          targetCamY = target.y;
          card.querySelectorAll(".t-chip-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          playStarChime(1, false);
        });
      });
  
      // Botón de Enfoque Automático secuencial
      card.querySelector("#btn-telescope-scan")?.addEventListener("click", () => {
        const target = EXTRA_CONSTELLATIONS[scanIndex % EXTRA_CONSTELLATIONS.length];
        scanIndex++;
        targetCamX = target.stars.reduce((a, s) => a + s.x, 0) / target.stars.length;
        targetCamY = target.stars.reduce((a, s) => a + s.y, 0) / target.stars.length;
        card.querySelectorAll(".t-chip-btn").forEach((b) => {
          b.classList.toggle("active", b.getAttribute("data-focus-id") === target.id);
        });
        playStarChime(scanIndex % 5, false);
      });
  
      let tTime = 0;
      function renderTelescopeLens() {
        if (!document.body.contains(lensCanvas)) return;
  
        tTime += 0.03;
        camX += (targetCamX - camX) * 0.12;
        camY += (targetCamY - camY) * 0.12;
  
        const cw = lensCanvas.width;
        const ch = lensCanvas.height;
        const cx = cw / 2;
        const cy = ch / 2;
        const scale = (cw / 100) * zoom;
  
        // Fondo profundo dentro del lente
        const grad = lCtx.createRadialGradient(cx, cy, 10, cx, cy, cw * 0.52);
        grad.addColorStop(0, "#181338");
        grad.addColorStop(0.7, "#09081b");
        grad.addColorStop(1, "#03030a");
        lCtx.fillStyle = grad;
        lCtx.fillRect(0, 0, cw, ch);
  
        // Cuadrícula astronómica de coordenadas sutil
        lCtx.strokeStyle = "rgba(141, 220, 255, 0.08)";
        lCtx.lineWidth = 1;
        for (let g = 10; g <= 90; g += 10) {
          const gx = cx + (g - camX) * scale;
          const gy = cy + (g - camY) * scale;
          lCtx.beginPath();
          lCtx.moveTo(gx, 0);
          lCtx.lineTo(gx, ch);
          lCtx.stroke();
  
          lCtx.beginPath();
          lCtx.moveTo(0, gy);
          lCtx.lineTo(cw, gy);
          lCtx.stroke();
        }
  
        // Estrellas de campo profundo aumentadas por el lente
        for (const st of lensFieldStars) {
          const sx = cx + (st.x - camX) * scale;
          const sy = cy + (st.y - camY) * scale;
          if (sx < -10 || sx > cw + 10 || sy < -10 || sy > ch + 10) continue;
          lCtx.fillStyle = st.color;
          lCtx.globalAlpha = 0.35 + ((Math.sin(tTime + st.phase) + 1) * 0.3);
          lCtx.beginPath();
          lCtx.arc(sx, sy, st.size * (zoom * 0.45), 0, Math.PI * 2);
          lCtx.fill();
        }
        lCtx.globalAlpha = 1;
  
        // Dibujar las 8 Constelaciones en alta nitidez dentro del ocular
        EXTRA_CONSTELLATIONS.forEach((c) => {
          lCtx.save();
          lCtx.strokeStyle = `rgba(${c.color}, 0.78)`;
          lCtx.lineWidth = 1.8;
          lCtx.shadowColor = `rgba(${c.color}, 0.9)`;
          lCtx.shadowBlur = 10;
          lCtx.beginPath();
          c.links.forEach(([a, b]) => {
            const sA = c.stars[a];
            const sB = c.stars[b];
            lCtx.moveTo(cx + (sA.x - camX) * scale, cy + (sA.y - camY) * scale);
            lCtx.lineTo(cx + (sB.x - camX) * scale, cy + (sB.y - camY) * scale);
          });
          lCtx.stroke();
          lCtx.restore();
  
          c.stars.forEach((st) => {
            const sx = cx + (st.x - camX) * scale;
            const sy = cy + (st.y - camY) * scale;
            const r = 5.5 + Math.sin(tTime * 2) * 1.1;
            const sg = lCtx.createRadialGradient(sx, sy, 0, sx, sy, r);
            sg.addColorStop(0, "#FFF5FF");
            sg.addColorStop(0.5, `rgba(${c.color}, 0.85)`);
            sg.addColorStop(1, "transparent");
            lCtx.fillStyle = sg;
            lCtx.beginPath();
            lCtx.arc(sx, sy, r, 0, Math.PI * 2);
            lCtx.fill();
          });
        });
  
        // Dibujar las 10 Estrellas Principales dentro del ocular
        cfg.stars.forEach((st) => {
          const sx = cx + (st.x - camX) * scale;
          const sy = cy + (st.y - camY) * scale;
          if (sx < -25 || sx > cw + 25 || sy < -25 || sy > ch + 25) return;
  
          const unlocked = discoveredIds.includes(st.id);
          const col = unlocked ? "232, 209, 155" : "141, 220, 255";
          const sg = lCtx.createRadialGradient(sx, sy, 0, sx, sy, 11);
          sg.addColorStop(0, "#FFF5FF");
          sg.addColorStop(0.45, `rgba(${col}, 0.9)`);
          sg.addColorStop(1, "transparent");
          lCtx.fillStyle = sg;
          lCtx.beginPath();
          lCtx.arc(sx, sy, 11, 0, Math.PI * 2);
          lCtx.fill();
        });
  
        // Dibujar La Luna de los Deseos dentro del ocular
        const moonX = cx + (90 - camX) * scale;
        const moonY = cy + (15 - camY) * scale;
        if (moonX > -40 && moonX < cw + 40 && moonY > -40 && moonY < ch + 40) {
          const mg = lCtx.createRadialGradient(moonX, moonY, 3, moonX, moonY, 20);
          mg.addColorStop(0, "#FFF8DF");
          mg.addColorStop(0.55, "rgba(232, 209, 155, 0.85)");
          mg.addColorStop(1, "transparent");
          lCtx.fillStyle = mg;
          lCtx.beginPath();
          lCtx.arc(moonX, moonY, 20, 0, Math.PI * 2);
          lCtx.fill();
        }
  
        // Detectar qué objeto está centrado en la retícula del telescopio
        let closestTarget = null;
        let minDist = 7.5;
        for (const t of celestialTargets) {
          const d = Math.hypot(t.x - camX, t.y - camY);
          if (d < minDist) {
            minDist = d;
            closestTarget = t;
          }
        }
  
        if (telemetryEl) {
          const statusTag = closestTarget ? ` · OBJETIVO FIJADO` : "";
          telemetryEl.textContent = `AR ${camX.toFixed(1)}° · DEC +${(90 - camY).toFixed(1)}° · ${zoom.toFixed(1)}x${statusTag}`;
        }
  
        if (closestTarget && closestTarget.id !== lastFocusedId) {
          lastFocusedId = closestTarget.id;
          if (closestTarget.rawConstellation) {
            activateExtraConstellation(container, closestTarget.rawConstellation);
          }
          if (readingBox) {
            readingBox.innerHTML = `
              <h4>🎯 ${closestTarget.title}</h4>
              <p>${closestTarget.detail}</p>
            `;
          }
        } else if (!closestTarget && lastFocusedId !== null) {
          lastFocusedId = null;
          if (readingBox) {
            readingBox.innerHTML = `
              <h4>🔭 Exploración Libre del Firmamento</h4>
              <p>Desliza el ocular hacia una constelación o estrella brillante para fijar la retícula y leer su secreto.</p>
            `;
          }
        }
  
        telescopeAnimId = requestAnimationFrame(renderTelescopeLens);
      }
  
      telescopeAnimId = requestAnimationFrame(renderTelescopeLens);
    }
  
    function showSkyToast(container, text) {
      const toast = container.querySelector("#sky-whisper-toast");
      if (!toast) return;
      toast.textContent = text;
      toast.classList.add("visible");
      clearTimeout(toast._t);
      toast._t = setTimeout(() => toast.classList.remove("visible"), 4600);
    }
  
    return {
      render
    };
  })();