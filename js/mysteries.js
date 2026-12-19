/* ==========================================================================
   MÓDULO 06: MISTERIOS — EXPERIENCIA DE MEMORIA MUSICAL Y SECUENCIAS ESTELARES
   Inspirado en «Ecos del Corazón», conservando el título e identidad MISTERIOS.
   Integrado con ETERNIA_CONFIG, EterniaStorage, EterniaNavigation y EterniaApp.
   ========================================================================== */
   const EterniaMysteries = (() => {
    // Referencias de ciclo de vida para evitar fugas de memoria o timers huérfanos
    let bgAnimId = null;
    let sequenceTimeouts = [];
    let keyListenerInstalled = false;
  
    // Motor Web Audio API
    let audioCtx = null;
    let masterGain = null;
    let ambientNodes = null;
    let soundEnabled = true;
    let ambientEnabled = false;
    let volumeLevel = 0.75;
  
    // Persistencia local complementaria (sin alterar EterniaStorage)
    const ECHOES_STATE_KEY = "eternia_misterios_echoes_v1";
  
    // Estado de juego
    let screenMode = "intro"; // "intro" | "playing" | "paused"
    let currentLevel = 1;
    let maxUnlockedLevel = 1;
    let completedLevels = [];
    let score = 0;
    let highScore = 0;
    let attempts = 0;
  
    let sequence = [];
    let playerStep = 0;
    let isPlayingSequence = false;
    let isPlayerTurn = false;
  
    // Partículas del fondo galáctico
    let bgStars = [];
    let burstParticles = [];
    let constellationNodes = [];
  
    // Definición de las 4 Estrellas Musicales (Acorde celestial Cmaj7)
    const STAR_NODES = [
      {
        id: 0,
        key: "violet",
        name: "Estrella Violeta",
        noteLabel: "Do · Intuición",
        freq: 523.25, // C5
        color: "#A88BFF",
        glow: "rgba(168, 139, 255, 0.85)",
        posClass: "star-pos-top",
        nx: 0.5,
        ny: 0.25
      },
      {
        id: 1,
        key: "pink",
        name: "Estrella Rosa",
        noteLabel: "Mi · Ternura",
        freq: 659.25, // E5
        color: "#F3A5D5",
        glow: "rgba(243, 165, 213, 0.85)",
        posClass: "star-pos-right",
        nx: 0.74,
        ny: 0.5
      },
      {
        id: 2,
        key: "blue",
        name: "Estrella Azul",
        noteLabel: "Sol · Calma",
        freq: 783.99, // G5
        color: "#8DDCFF",
        glow: "rgba(141, 220, 255, 0.85)",
        posClass: "star-pos-bottom",
        nx: 0.5,
        ny: 0.75
      },
      {
        id: 3,
        key: "gold",
        name: "Estrella Dorada",
        noteLabel: "Si · Eternidad",
        freq: 987.77, // B5
        color: "#E8D19B",
        glow: "rgba(232, 209, 155, 0.9)",
        posClass: "star-pos-left",
        nx: 0.26,
        ny: 0.5
      }
    ];
  
    // Configuración de los 10 Niveles Progresivos
    const TOTAL_LEVELS = 10;
    const LEVEL_CONFIGS = Array.from({ length: TOTAL_LEVELS }, (_, idx) => {
      const lvl = idx + 1;
      return {
        level: lvl,
        seqLength: lvl + 2, // Nivel 1 = 3 notas ... Nivel 10 = 12 notas
        stepDelayMs: Math.max(380, 760 - idx * 38),
        litDurationMs: Math.max(240, 480 - idx * 24),
        pointsReward: lvl * 120,
        hasMilestone: [3, 5, 8, 10].includes(lvl)
      };
    });
  
    // Recompensas emocionales configurables (leen desde ETERNIA_CONFIG.mysteries si existen)
    function getMilestoneRewards() {
      const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.mysteries) || {};
      const custom = cfg.echoRewards || {};
      const recipient = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.recipientName) || "ti";
  
      return {
        3: {
          level: 3,
          icon: "💌",
          badge: "Nivel 3 · Mensaje Secreto",
          title: custom.level3Title || "El Primer Eco del Corazón",
          type: "message",
          text:
            custom.level3Message ||
            `Hay personas que no necesitan hacer ruido para cambiarlo todo. Desde que coincidimos, cada conversación contigo se siente como encontrar una estrella nueva en medio de la noche, ${recipient}.`
        },
        5: {
          level: 5,
          icon: "🖼️",
          badge: "Nivel 5 · Recuerdo Estelar",
          title: custom.level5Title || "Un Instante Guardado en Luz",
          type: "photo",
          imageUrl: custom.level5ImageUrl || "",
          caption: custom.level5Caption || "Un fragmento de cielo dedicado a tu sonrisa",
          text:
            custom.level5Message ||
            "Si pudiera detener el tiempo en una fotografía, elegiría esos momentos sencillos donde tu alegría ilumina todo a tu alrededor."
        },
        8: {
          level: 8,
          icon: "📜",
          badge: "Nivel 8 · Carta Personalizada",
          title: custom.level8Title || `Para ${recipient}, entre Constelaciones`,
          type: "letter",
          text:
            custom.level8Letter ||
            `Querida ${recipient}: gracias por ser exactamente como eres. Admiro tu sensibilidad, tu forma tan genuina de mirar el mundo y esa calidez tuya que convierte cualquier día ordinario en algo inolvidable.`
        },
        10: {
          level: 10,
          icon: "👑",
          badge: "Nivel 10 · Sorpresa Final",
          title: custom.level10Title || "La Melodía Completa de MISTERIOS",
          type: "final",
          text:
            custom.level10Message ||
            cfg.completionMessage ||
            `Has descifrado los 10 ecos celestiales. Cada nota que hiciste sonar hoy representa cuánto valoro tu presencia en este universo llamado ETERNIA, ${recipient}.`
        }
      };
    }
  
    /* ========================================================================
       PERSISTENCIA Y SINCRONIZACIÓN CON ETERNIASTORAGE
       ======================================================================== */
    function loadLocalEchoState() {
      try {
        const raw = localStorage.getItem(ECHOES_STATE_KEY);
        if (raw) {
          const data = JSON.parse(raw);
          maxUnlockedLevel = Math.min(TOTAL_LEVELS, Math.max(1, Number(data.maxUnlockedLevel) || 1));
          completedLevels = Array.isArray(data.completedLevels) ? data.completedLevels : [];
          highScore = Number(data.highScore) || 0;
          soundEnabled = data.soundEnabled !== false;
          volumeLevel = typeof data.volumeLevel === "number" ? data.volumeLevel : 0.75;
        }
      } catch (_) {
        // Mantener valores por defecto
      }
    }
  
    function saveLocalEchoState() {
      try {
        localStorage.setItem(
          ECHOES_STATE_KEY,
          JSON.stringify({
            maxUnlockedLevel,
            completedLevels,
            highScore,
            soundEnabled,
            volumeLevel
          })
        );
      } catch (_) {
        // Ignorar si localStorage está restringido
      }
    }
  
    function syncMilestoneWithEterniaStorage(levelNum) {
      // Mapea hitos 3, 5, 8, 10 a los IDs de ETERNIA_CONFIG.mysteries.challenges para progreso global
      const milestoneMap = { 3: "mys-1", 5: "mys-2", 8: "mys-3", 10: "mys-4" };
      const challengeId = milestoneMap[levelNum];
      if (challengeId && typeof EterniaStorage !== "undefined") {
        EterniaStorage.markMysterySolved(challengeId);
        if (typeof EterniaApp !== "undefined" && EterniaApp.updateProgressUI) {
          EterniaApp.updateProgressUI();
        }
      }
    }
  
    /* ========================================================================
       MOTOR DE AUDIO MUSICAL (WEB AUDIO API)
       ======================================================================== */
    function ensureAudioContext() {
      if (!audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          audioCtx = new AudioCtx();
          masterGain = audioCtx.createGain();
          masterGain.gain.value = soundEnabled ? volumeLevel : 0;
          masterGain.connect(audioCtx.destination);
        }
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      if (masterGain) {
        masterGain.gain.setTargetAtTime(soundEnabled ? volumeLevel : 0, audioCtx.currentTime, 0.02);
      }
    }
  
    function playStarNote(freq, duration = 0.55) {
      if (!soundEnabled) return;
      ensureAudioContext();
      if (!audioCtx || !masterGain) return;
  
      const now = audioCtx.currentTime;
  
      // Tono principal cristalino + armónico octava superior suave
      const oscMain = audioCtx.createOscillator();
      const oscHarm = audioCtx.createOscillator();
      const noteGain = audioCtx.createGain();
  
      oscMain.type = "sine";
      oscMain.frequency.setValueAtTime(freq, now);
  
      oscHarm.type = "triangle";
      oscHarm.frequency.setValueAtTime(freq * 2, now);
  
      const harmGain = audioCtx.createGain();
      harmGain.gain.setValueAtTime(0.14, now);
  
      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.linearRampToValueAtTime(0.32, now + 0.03);
      noteGain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
  
      oscMain.connect(noteGain);
      oscHarm.connect(harmGain);
      harmGain.connect(noteGain);
      noteGain.connect(masterGain);
  
      oscMain.start(now);
      oscHarm.start(now);
      oscMain.stop(now + duration + 0.02);
      oscHarm.stop(now + duration + 0.02);
    }
  
    function playFeedbackSound(type) {
      if (!soundEnabled) return;
      ensureAudioContext();
      if (!audioCtx || !masterGain) return;
  
      const now = audioCtx.currentTime;
  
      if (type === "success") {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(f, now + idx * 0.07);
          g.gain.setValueAtTime(0.16, now + idx * 0.07);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.35);
          osc.connect(g);
          g.connect(masterGain);
          osc.start(now + idx * 0.07);
          osc.stop(now + idx * 0.07 + 0.36);
        });
      } else if (type === "error") {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(146.83, now + 0.35);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === "victory") {
        [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, idx) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(f, now + idx * 0.09);
          g.gain.setValueAtTime(0.2, now + idx * 0.09);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.55);
          osc.connect(g);
          g.connect(masterGain);
          osc.start(now + idx * 0.09);
          osc.stop(now + idx * 0.09 + 0.58);
        });
      }
    }
  
    function toggleAmbientMusic(forceState) {
      ambientEnabled = typeof forceState === "boolean" ? forceState : !ambientEnabled;
  
      if (!ambientEnabled) {
        if (ambientNodes) {
          try {
            ambientNodes.osc1.stop();
            ambientNodes.osc2.stop();
          } catch (_) {}
          ambientNodes = null;
        }
        return ambientEnabled;
      }
  
      ensureAudioContext();
      if (!audioCtx || !masterGain || ambientNodes) return ambientEnabled;
  
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const ambGain = audioCtx.createGain();
  
      osc1.type = "sine";
      osc1.frequency.value = 130.81; // C3 suave
      osc2.type = "sine";
      osc2.frequency.value = 196.0; // G3 quinta justa
  
      ambGain.gain.value = 0.045;
      osc1.connect(ambGain);
      osc2.connect(ambGain);
      ambGain.connect(masterGain);
  
      osc1.start();
      osc2.start();
      ambientNodes = { osc1, osc2, ambGain };
      return ambientEnabled;
    }
  
    /* ========================================================================
       LIMPIEZA DE TIMERS Y ANIMACIONES
       ======================================================================== */
    function clearSequenceTimers() {
      sequenceTimeouts.forEach((id) => clearTimeout(id));
      sequenceTimeouts = [];
    }
  
    function cleanupAll() {
      clearSequenceTimers();
      if (bgAnimId) {
        cancelAnimationFrame(bgAnimId);
        bgAnimId = null;
      }
      if (ambientNodes) {
        toggleAmbientMusic(false);
      }
    }
  
    function installKeyboardShortcutsOnce() {
      if (keyListenerInstalled) return;
      keyListenerInstalled = true;
  
      window.addEventListener("keydown", (e) => {
        const container = document.getElementById("world-stage");
        if (!container || !container.querySelector("#misterios-sanctuary-stage")) return;
  
        // Teclas 1, 2, 3, 4 para tocar las estrellas en PC
        if (screenMode === "playing" && isPlayerTurn && !isPlayingSequence) {
          const keyToStar = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
          if (e.code in keyToStar) {
            handleStarPress(container, keyToStar[e.code]);
          }
        }
  
        if (e.code === "Escape" && (screenMode === "playing" || screenMode === "paused")) {
          togglePause(container);
        }
      });
    }
  
    /* ========================================================================
       RENDER PRINCIPAL DEL MÓDULO 06: MISTERIOS
       ======================================================================== */
    function render(container) {
      cleanupAll();
      loadLocalEchoState();
      installKeyboardShortcutsOnce();
  
      currentLevel = Math.min(TOTAL_LEVELS, maxUnlockedLevel);
      screenMode = "intro";
  
      renderSanctuaryView(container);
    }
  
    function renderSanctuaryView(container) {
      clearSequenceTimers();
      if (bgAnimId) {
        cancelAnimationFrame(bgAnimId);
        bgAnimId = null;
      }
  
      const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.mysteries) || {};
      const recipient = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.recipientName) || "ti";
      const moduleTitle = cfg.title || "MISTERIOS";
      const rewards = getMilestoneRewards();
      const progressPct = Math.round((completedLevels.length / TOTAL_LEVELS) * 100);
  
      container.innerHTML = `
        <div class="world-header">
          <span class="world-tag">Mundo 04 · Santuario de ${recipient}</span>
          <h2 class="section-title">${moduleTitle}</h2>
          <p class="section-subtitle">«Hay secretos que solo las estrellas pueden revelar...»</p>
        </div>
  
        <!-- BARRA SUPERIOR DE PROGRESO, RÉCORD Y CONTROLES DE AUDIO -->
        <div class="misterios-control-bar">
          <div class="misterios-stats-cluster">
            <div class="misterios-pill">
              ✨ Nivel: <strong id="mist-hud-level">${currentLevel} / ${TOTAL_LEVELS}</strong>
            </div>
            <div class="misterios-pill">
              ⭐ Puntos: <strong id="mist-hud-score">${score}</strong>
            </div>
            <div class="misterios-pill gold-pill">
              🏆 Récord: <strong id="mist-hud-highscore">${highScore}</strong>
            </div>
            <div class="misterios-pill">
              🕯️ Intentos: <strong id="mist-hud-attempts">${attempts}</strong>
            </div>
          </div>
  
          <div class="misterios-audio-cluster">
            <button
              type="button"
              class="hud-icon-btn ${ambientEnabled ? "active-glow" : ""}"
              id="btn-mist-ambient"
              title="Música ambiental cósmica"
              aria-label="Alternar música ambiental"
            >
              🎵
            </button>
            <button
              type="button"
              class="hud-icon-btn"
              id="btn-mist-sound"
              title="Activar o silenciar sonidos"
              aria-label="Activar o silenciar sonidos"
            >
              ${soundEnabled ? "🔊" : "🔇"}
            </button>
            <input
              type="range"
              id="mist-volume-slider"
              class="mist-volume-range"
              min="0"
              max="1"
              step="0.05"
              value="${volumeLevel}"
              aria-label="Volumen de sonido"
            />
            <button
              type="button"
              class="hud-icon-btn"
              id="btn-mist-pause"
              title="Pausar"
              aria-label="Pausar juego"
              ${screenMode === "intro" ? "disabled" : ""}
            >
              ${screenMode === "paused" ? "▶️" : "⏸️"}
            </button>
          </div>
        </div>
  
        <!-- SELECTOR DE 10 NIVELES Y VITRINA DE RECOMPENSAS -->
        <div class="misterios-progression-strip">
          <div class="misterios-levels-row" role="tablist" aria-label="Selector de niveles de MISTERIOS">
            ${LEVEL_CONFIGS.map((lc) => {
              const isUnlocked = lc.level <= maxUnlockedLevel;
              const isCompleted = completedLevels.includes(lc.level);
              const isCurrent = lc.level === currentLevel;
              const milestoneIcon = rewards[lc.level] ? rewards[lc.level].icon : "";
              return `
                <button
                  type="button"
                  class="mist-lvl-btn ${isCurrent ? "current" : ""} ${isCompleted ? "done" : ""} ${!isUnlocked ? "locked" : ""}"
                  data-mist-level="${lc.level}"
                  ${!isUnlocked ? "disabled" : ""}
                  title="${isUnlocked ? `Nivel ${lc.level}` : "Nivel bloqueado"}"
                >
                  <span>${isCompleted ? "✦" : isUnlocked ? lc.level : "🔒"}</span>
                  ${milestoneIcon ? `<small class="lvl-reward-dot">${milestoneIcon}</small>` : ""}
                </button>
              `;
            }).join("")}
          </div>
  
          <!-- Botones para volver a abrir recompensas ya desbloqueadas -->
          <div class="misterios-rewards-dock">
            ${[3, 5, 8, 10].map((mLvl) => {
              const unlocked = completedLevels.includes(mLvl);
              const rInfo = rewards[mLvl];
              return `
                <button
                  type="button"
                  class="mist-reward-chip ${unlocked ? "unlocked" : "locked"}"
                  data-open-milestone="${mLvl}"
                  ${!unlocked ? "disabled" : ""}
                  title="${unlocked ? `Abrir: ${rInfo.title}` : `Se desbloquea al superar el Nivel ${mLvl}`}"
                >
                  ${unlocked ? rInfo.icon : "🔒"} Nv.${mLvl}
                </button>
              `;
            }).join("")}
          </div>
        </div>
  
        <!-- BARRA DE PROGRESO GENERAL -->
        <div class="mist-global-progress-wrap">
          <div class="mist-progress-labels">
            <span>Armonía de Constelaciones</span>
            <span id="mist-progress-text">${progressPct}% (${completedLevels.length}/${TOTAL_LEVELS} niveles)</span>
          </div>
          <div class="score-progress-track">
            <div class="score-progress-fill" id="mist-progress-fill" style="width: ${progressPct}%;"></div>
          </div>
        </div>
  
        <!-- ESCENARIO PRINCIPAL DEL UNIVERSO SECRETO -->
        <div class="misterios-sanctuary-stage" id="misterios-sanctuary-stage">
          <!-- Lienzo de Galaxia Animada, Nebulosas y Partículas -->
          <canvas id="misterios-galaxy-canvas"></canvas>
  
          <!-- Mensaje guía dinámico del eco -->
          <div class="echo-status-banner" id="echo-status-banner">
            ${screenMode === "intro"
              ? "Toca cada estrella para escuchar su melodía o pulsa COMENZAR"
              : "Observa y escucha con atención el eco de las estrellas..."}
          </div>
  
          <!-- LAS 4 ESTRELLAS INTERACTIVAS PRINCIPALES -->
          <div class="stars-mandala-arena" id="stars-mandala-arena">
            <svg class="mandala-constellation-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polygon points="50,25 74,50 50,75 26,50" class="mandala-poly" />
              <line x1="50" y1="25" x2="50" y2="75" class="mandala-cross" />
              <line x1="26" y1="50" x2="74" y2="50" class="mandala-cross" />
            </svg>
  
            ${STAR_NODES.map((star) => `
              <button
                type="button"
                class="musical-star-btn ${star.posClass}"
                data-star-index="${star.id}"
                style="--star-color: ${star.color}; --star-glow: ${star.glow};"
                aria-label="${star.name} (${star.noteLabel})"
              >
                <span class="m-star-ripple" aria-hidden="true"></span>
                <span class="m-star-orbit" aria-hidden="true"></span>
                <span class="m-star-core" aria-hidden="true">✦</span>
                <span class="m-star-label">${star.name.replace("Estrella ", "")}</span>
              </button>
            `).join("")}
  
            <!-- Núcleo Central con Indicador de Secuencia o Botón Repetir -->
            <div class="mandala-center-core">
              <span class="center-step-counter" id="center-step-counter">
                ${screenMode === "intro" ? "✦" : `0/${LEVEL_CONFIGS[currentLevel - 1].seqLength}`}
              </span>
              <button
                type="button"
                class="btn-replay-echo ${screenMode === "playing" ? "" : "hidden"}"
                id="btn-replay-echo"
                title="Escuchar de nuevo la secuencia"
              >
                ↻ Eco
              </button>
            </div>
          </div>
  
<!-- PANTALLA SUPERPUESTA DE BIENVENIDA / PAUSA -->
          <div class="misterios-overlay ${screenMode === "playing" ? "hidden" : ""}" id="misterios-overlay">
            ${screenMode === "paused" ? buildPauseHTML() : buildIntroHTML(moduleTitle)}
          </div>
        </div>
  
        <div style="text-align: center; margin-top: 2rem;">
          <button type="button" class="btn-celestial" id="btn-misterios-exit">
            ✦ Volver al Mapa del Universo
          </button>
        </div>
      `;
  
      initGalaxyCanvas(container);
      bindSanctuaryEvents(container);
    }
  
    function buildIntroHTML(moduleTitle) {
      const hasFinishedAll = completedLevels.includes(TOTAL_LEVELS);
      return `
        <div class="mist-overlay-card cinematic-entry">
          <span class="world-tag">Ecos del Corazón · 10 Niveles</span>
          <h3 class="mist-overlay-title">${moduleTitle}</h3>
          <p class="mist-overlay-quote">«Hay secretos que solo las estrellas pueden revelar...»</p>
          <p class="mist-overlay-desc">
            Observa el orden en que despiertan las cuatro estrellas luminosas, escucha su melodía y repite cada secuencia para liberar los recuerdos ocultos.
          </p>
          <div class="mist-intro-actions">
            <button type="button" class="btn-save-universe" id="btn-mist-start">
              ✦ COMENZAR
            </button>
            <button type="button" class="btn-celestial" id="btn-mist-howto">
              📖 CÓMO JUGAR
            </button>
            ${
              hasFinishedAll
                ? `<button type="button" class="btn-save-universe" id="btn-mist-super-reward">
                     👑 SUPER RECOMPENSA
                   </button>`
                : ""
            }
          </div>
        </div>
      `;
    }
  
    function buildPauseHTML() {
      return `
        <div class="mist-overlay-card cinematic-entry">
          <span class="world-tag">Santuario en Calma</span>
          <h3 class="mist-overlay-title">Pausa Estelar</h3>
          <p class="mist-overlay-desc">
            Nivel ${currentLevel} de ${TOTAL_LEVELS} · Puntuación actual: <strong>${score}</strong>
          </p>
          <div class="mist-intro-actions">
            <button type="button" class="btn-save-universe" id="btn-mist-resume">
              ▶️ Continuar
            </button>
            <button type="button" class="btn-celestial" id="btn-mist-restart-lvl">
              ↻ Reiniciar Nivel
            </button>
          </div>
        </div>
      `;
    }
  
    /* ========================================================================
       LIENZO DE GALAXIA ANIMADA, NEBULOSAS Y PARTÍCULAS (CANVAS 60 FPS)
       ======================================================================== */
    function initGalaxyCanvas(container) {
      const canvas = container.querySelector("#misterios-galaxy-canvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
  
      function resizeCanvas() {
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = Math.max(320, Math.floor(rect.width));
        canvas.height = Math.max(420, Math.floor(rect.height));
      }
      resizeCanvas();
  
      bgStars = Array.from({ length: 85 }, (_, i) => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: (i % 3) * 0.65 + 0.7,
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.025,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -0.08 - Math.random() * 0.18,
        color: ["#FFF5FF", "#A88BFF", "#F3A5D5", "#8DDCFF", "#E8D19B"][i % 5]
      }));
  
      constellationNodes = Array.from({ length: 14 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22
      }));
  
      burstParticles = [];
      let tick = 0;
  
      function renderGalaxyFrame() {
        if (!document.body.contains(canvas)) {
          if (bgAnimId) cancelAnimationFrame(bgAnimId);
          return;
        }
  
        tick += 0.012;
        const w = canvas.width;
        const h = canvas.height;
  
        // Fondo profundo ETERNIA
        ctx.fillStyle = "#080817";
        ctx.fillRect(0, 0, w, h);
  
        // Nebulosas moradas y rosadas en movimiento orbital suave
        const neb1X = w * 0.32 + Math.cos(tick * 0.7) * 35;
        const neb1Y = h * 0.35 + Math.sin(tick * 0.6) * 25;
        const g1 = ctx.createRadialGradient(neb1X, neb1Y, 15, neb1X, neb1Y, w * 0.42);
        g1.addColorStop(0, "rgba(168, 139, 255, 0.22)");
        g1.addColorStop(0.55, "rgba(21, 16, 39, 0.18)");
        g1.addColorStop(1, "transparent");
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h);
  
        const neb2X = w * 0.68 + Math.sin(tick * 0.55) * 35;
        const neb2Y = h * 0.65 + Math.cos(tick * 0.65) * 25;
        const g2 = ctx.createRadialGradient(neb2X, neb2Y, 15, neb2X, neb2Y, w * 0.4);
        g2.addColorStop(0, "rgba(243, 165, 213, 0.18)");
        g2.addColorStop(0.6, "rgba(141, 220, 255, 0.07)");
        g2.addColorStop(1, "transparent");
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, w, h);
  
        // Galaxia espiral sutil en el centro
        ctx.save();
        ctx.translate(w * 0.5, h * 0.5);
        ctx.rotate(tick * 0.18);
        for (let arm = 0; arm < 3; arm++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.strokeStyle = "rgba(168, 139, 255, 0.09)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (let t = 0; t < 38; t++) {
            const ang = t * 0.14;
            const rad = t * 4.5;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (t === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
  
        // Constelaciones de fondo
        for (let i = 0; i < constellationNodes.length; i++) {
          const a = constellationNodes[i];
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 0 || a.x > w) a.vx *= -1;
          if (a.y < 0 || a.y > h) a.vy *= -1;
  
          for (let j = i + 1; j < constellationNodes.length; j++) {
            const b = constellationNodes[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < 130) {
              ctx.strokeStyle = `rgba(141, 220, 255, ${(1 - dist / 130) * 0.16})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
  
        // Estrellas flotantes con parpadeo
        for (const s of bgStars) {
          s.phase += s.speed;
          s.x += s.vx;
          s.y += s.vy;
          if (s.y < 0) s.y = h;
          if (s.x < 0) s.x = w;
          if (s.x > w) s.x = 0;
  
          const alpha = 0.3 + (Math.sin(s.phase) + 1) * 0.35;
          ctx.fillStyle = s.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
  
        // Partículas luminosas emitidas al tocar estrellas
        for (let i = burstParticles.length - 1; i >= 0; i--) {
          const p = burstParticles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 1;
          if (p.life <= 0) {
            burstParticles.splice(i, 1);
            continue;
          }
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
  
        bgAnimId = requestAnimationFrame(renderGalaxyFrame);
      }
  
      bgAnimId = requestAnimationFrame(renderGalaxyFrame);
    }
  
    function spawnStarBurstOnCanvas(container, starNode, count = 22) {
      const canvas = container.querySelector("#misterios-galaxy-canvas");
      if (!canvas) return;
      const cx = canvas.width * starNode.nx;
      const cy = canvas.height * starNode.ny;
  
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const spd = 1.2 + Math.random() * 3.2;
        burstParticles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color: i % 3 === 0 ? "#FFF5FF" : starNode.color,
          size: 1.8 + Math.random() * 2.2,
          life: 36,
          maxLife: 36
        });
      }
    }
  
    /* ========================================================================
       EVENTOS Y MECÁNICA DEL JUEGO DE MEMORIA MUSICAL
       ======================================================================== */
    function bindSanctuaryEvents(container) {
      // Botón COMENZAR
      container.querySelector("#btn-mist-start")?.addEventListener("click", () => {
        ensureAudioContext();
        startLevel(container, currentLevel);
      });
  
        // Botón CÓMO JUGAR
        container.querySelector("#btn-mist-howto")?.addEventListener("click", () => {
            openHowToPlayModal();
        });

        // Botón SUPER RECOMPENSA
        container.querySelector("#btn-mist-super-reward")?.addEventListener("click", () => {
            launchSuperFinalReward(container);
        });
  
      // Selector de niveles
      container.querySelectorAll("[data-mist-level]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const lvl = Number(btn.getAttribute("data-mist-level"));
          if (lvl <= maxUnlockedLevel) {
            ensureAudioContext();
            startLevel(container, lvl);
          }
        });
      });
  
      // Recompensas ya desbloqueadas (dock superior)
      container.querySelectorAll("[data-open-milestone]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const lvl = Number(btn.getAttribute("data-open-milestone"));
          if (completedLevels.includes(lvl)) {
            openMilestoneRewardModal(lvl, false, container);
          }
        });
      });
  
      // Control de sonido ON/OFF
      container.querySelector("#btn-mist-sound")?.addEventListener("click", (e) => {
        soundEnabled = !soundEnabled;
        e.currentTarget.textContent = soundEnabled ? "🔊" : "🔇";
        ensureAudioContext();
        saveLocalEchoState();
      });
  
      // Música ambiental
      container.querySelector("#btn-mist-ambient")?.addEventListener("click", (e) => {
        const active = toggleAmbientMusic();
        e.currentTarget.classList.toggle("active-glow", active);
      });
  
      // Control de volumen
      container.querySelector("#mist-volume-slider")?.addEventListener("input", (e) => {
        volumeLevel = Number(e.target.value);
        if (volumeLevel > 0 && !soundEnabled) {
          soundEnabled = true;
          const sBtn = container.querySelector("#btn-mist-sound");
          if (sBtn) sBtn.textContent = "🔊";
        }
        ensureAudioContext();
        saveLocalEchoState();
      });
  
      // Botón de Pausa
      container.querySelector("#btn-mist-pause")?.addEventListener("click", () => {
        togglePause(container);
      });
  
      // Botón Repetir Eco (vuelve a tocar la secuencia actual)
      container.querySelector("#btn-replay-echo")?.addEventListener("click", () => {
        if (screenMode === "playing" && !isPlayingSequence) {
          playSequenceToPlayer(container);
        }
      });
  
      // Clic / Toque en las 4 Estrellas Musicales
      container.querySelectorAll(".musical-star-btn").forEach((starBtn) => {
        starBtn.addEventListener("click", () => {
          const idx = Number(starBtn.getAttribute("data-star-index"));
          handleStarPress(container, idx);
        });
      });
  
      // Salir al Mapa del Universo
      container.querySelector("#btn-misterios-exit")?.addEventListener("click", () => {
        cleanupAll();
        EterniaNavigation.switchView("map");
      });
    }
  
    function startLevel(container, levelNumber) {
      clearSequenceTimers();
      currentLevel = levelNumber;
      screenMode = "playing";
      playerStep = 0;
      isPlayerTurn = false;
  
      const cfg = LEVEL_CONFIGS[currentLevel - 1];
      // Generar secuencia aleatoria de estrellas para este nivel
      sequence = Array.from({ length: cfg.seqLength }, () => Math.floor(Math.random() * STAR_NODES.length));
  
      const overlay = container.querySelector("#misterios-overlay");
      if (overlay) overlay.classList.add("hidden");
  
      const pauseBtn = container.querySelector("#btn-mist-pause");
      if (pauseBtn) {
        pauseBtn.disabled = false;
        pauseBtn.textContent = "⏸️";
      }
  
      const replayBtn = container.querySelector("#btn-replay-echo");
      if (replayBtn) replayBtn.classList.remove("hidden");
  
      updateSanctuaryHUD(container);
  
      const tId = setTimeout(() => {
        playSequenceToPlayer(container);
      }, 600);
      sequenceTimeouts.push(tId);
    }
  
    function playSequenceToPlayer(container) {
      clearSequenceTimers();
      isPlayingSequence = true;
      isPlayerTurn = false;
      playerStep = 0;
  
      const cfg = LEVEL_CONFIGS[currentLevel - 1];
      setBannerText(container, `✨ Escucha el eco del Nivel ${currentLevel} (${sequence.length} destellos)...`);
      updateCenterCounter(container, `0/${sequence.length}`);
  
      sequence.forEach((starIdx, stepIdx) => {
        const triggerTime = stepIdx * cfg.stepDelayMs;
        const t1 = setTimeout(() => {
          if (screenMode !== "playing") return;
          illuminateStar(container, starIdx, cfg.litDurationMs);
        }, triggerTime);
        sequenceTimeouts.push(t1);
      });
  
      const endTime = sequence.length * cfg.stepDelayMs + 180;
      const tEnd = setTimeout(() => {
        if (screenMode !== "playing") return;
        isPlayingSequence = false;
        isPlayerTurn = true;
        setBannerText(container, "🌟 Tu turno: repite la melodía tocando las estrellas en orden");
      }, endTime);
      sequenceTimeouts.push(tEnd);
    }
  
    function illuminateStar(container, starIdx, durationMs = 420) {
      const starNode = STAR_NODES[starIdx];
      const btn = container.querySelector(`.musical-star-btn[data-star-index="${starIdx}"]`);
      if (!starNode || !btn) return;
  
      playStarNote(starNode.freq, durationMs / 1000 + 0.25);
      spawnStarBurstOnCanvas(container, starNode, 18);
  
      btn.classList.remove("lit");
      void btn.offsetWidth;
      btn.classList.add("lit");
  
      const tOff = setTimeout(() => {
        btn.classList.remove("lit");
      }, durationMs);
      sequenceTimeouts.push(tOff);
    }
  
    function handleStarPress(container, starIdx) {
      const starNode = STAR_NODES[starIdx];
      if (!starNode) return;
  
      // En pantalla inicial permite probar los sonidos libremente
      if (screenMode === "intro") {
        illuminateStar(container, starIdx, 420);
        setBannerText(container, `♪ ${starNode.name} · ${starNode.noteLabel}`);
        return;
      }
  
      if (screenMode !== "playing" || isPlayingSequence || !isPlayerTurn) return;
  
      illuminateStar(container, starIdx, 340);
  
      const expectedIdx = sequence[playerStep];
      if (starIdx === expectedIdx) {
        playerStep += 1;
        updateCenterCounter(container, `${playerStep}/${sequence.length}`);
  
        // ¿Completó toda la secuencia del nivel?
        if (playerStep >= sequence.length) {
          isPlayerTurn = false;
          handleLevelCompleted(container);
        }
      } else {
        // Falló la secuencia: permite reintentar inmediatamente
        isPlayerTurn = false;
        attempts += 1;
        updateSanctuaryHUD(container);
        playFeedbackSound("error");
  
        const stage = container.querySelector("#misterios-sanctuary-stage");
        if (stage) {
          stage.classList.remove("echo-error-shake");
          void stage.offsetWidth;
          stage.classList.add("echo-error-shake");
        }
  
        setBannerText(container, "💫 El eco se desvaneció... Observa de nuevo e inténtalo otra vez");
  
        const retryTimer = setTimeout(() => {
          if (screenMode === "playing") {
            playSequenceToPlayer(container);
          }
        }, 1250);
        sequenceTimeouts.push(retryTimer);
      }
    }
  
    function handleLevelCompleted(container) {
        const cfg = LEVEL_CONFIGS[currentLevel - 1];
        const firstTime = !completedLevels.includes(currentLevel);
    
        if (firstTime) {
          completedLevels.push(currentLevel);
        }
        if (currentLevel < TOTAL_LEVELS && currentLevel + 1 > maxUnlockedLevel) {
          maxUnlockedLevel = currentLevel + 1;
        }
    
        score += cfg.pointsReward;
        if (score > highScore) highScore = score;
    
        saveLocalEchoState();
        syncMilestoneWithEterniaStorage(currentLevel);
        playFeedbackSound("victory");
    
        // Celebración de partículas en las 4 estrellas
        STAR_NODES.forEach((s) => spawnStarBurstOnCanvas(container, s, 26));
        setBannerText(container, `✨ ¡Nivel ${currentLevel} armonizado! (+${cfg.pointsReward} pts)`);
        updateSanctuaryHUD(container);
    
        // Si es el Nivel 10, abrir directamente la Super Recompensa Final
        if (currentLevel === TOTAL_LEVELS) {
          const tFinal = setTimeout(() => {
            launchSuperFinalReward(container);
          }, 750);
          sequenceTimeouts.push(tFinal);
          return;
        }
  
        // Si es un nivel con recompensa intermedia (3, 5 u 8), abrir ventana emergente emocional
        if (cfg.hasMilestone) {
          const tModal = setTimeout(() => {
            openMilestoneRewardModal(currentLevel, true, container);
          }, 750);
          sequenceTimeouts.push(tModal);
          return;
        }
  
        // Avanzar al siguiente nivel automáticamente
        const nextLvl = Math.min(TOTAL_LEVELS, currentLevel + 1);
        const tNext = setTimeout(() => {
          renderSanctuaryView(container);
          startLevel(container, nextLvl);
        }, 1350);
        sequenceTimeouts.push(tNext);
      }
  
    function togglePause(container) {
      const overlay = container.querySelector("#misterios-overlay");
      const pauseBtn = container.querySelector("#btn-mist-pause");
  
      if (screenMode === "playing") {
        screenMode = "paused";
        clearSequenceTimers();
        isPlayingSequence = false;
        isPlayerTurn = false;
        if (pauseBtn) pauseBtn.textContent = "▶️";
        if (overlay) {
          overlay.innerHTML = buildPauseHTML();
          overlay.classList.remove("hidden");
          overlay.querySelector("#btn-mist-resume")?.addEventListener("click", () => {
            overlay.classList.add("hidden");
            if (pauseBtn) pauseBtn.textContent = "⏸️";
            screenMode = "playing";
            playSequenceToPlayer(container);
          });
          overlay.querySelector("#btn-mist-restart-lvl")?.addEventListener("click", () => {
            startLevel(container, currentLevel);
          });
        }
      } else if (screenMode === "paused") {
        if (overlay) overlay.classList.add("hidden");
        if (pauseBtn) pauseBtn.textContent = "⏸️";
        screenMode = "playing";
        playSequenceToPlayer(container);
      }
    }
  
    /* ========================================================================
       VENTANAS EMERGENTES (CÓMO JUGAR Y RECOMPENSAS NIVELES 3, 5, 8, 10)
       ======================================================================== */
    function openHowToPlayModal() {
      if (typeof EterniaApp === "undefined" || !EterniaApp.showModal) return;
  
      EterniaApp.showModal({
        title: "📖 Cómo Jugar · MISTERIOS",
        htmlBody: `
          <div style="text-align: left; display: flex; flex-direction: column; gap: 0.75rem; font-size: 0.94rem;">
            <p><strong>1. Observa y escucha:</strong> Las cuatro estrellas (Violeta, Rosa, Azul y Dorada) emitirán una secuencia de luces y notas musicales.</p>
            <p><strong>2. Repite el eco:</strong> Cuando sea tu turno, toca las estrellas en el <strong>mismo orden exacto</strong> (también puedes usar las teclas 1, 2, 3 y 4).</p>
            <p><strong>3. Avanza por los 10 niveles:</strong> Cada nivel añade un nuevo destello. Si te equivocas, puedes volver a intentarlo sin perder tu progreso.</p>
            <p style="color: var(--color-gold);"><strong>✦ Recompensas Secretas:</strong> Al superar los niveles <strong>3, 5, 8 y 10</strong> desbloquearás mensajes, recuerdos y una sorpresa final.</p>
          </div>
        `,
        actions: [
          {
            label: "Entendido, comenzar ✨"
          }
        ]
      });
    }
  
    function openMilestoneRewardModal(levelNum, advanceAfter, container) {
        // Si es el Nivel 10, lanzar directamente la Super Recompensa Final con lluvia de estrellas
        if (levelNum === TOTAL_LEVELS) {
          launchSuperFinalReward(container);
          return;
        }
  
        const rewards = getMilestoneRewards();
        const item = rewards[levelNum];
        if (!item || typeof EterniaApp === "undefined" || !EterniaApp.showModal) return;
  
        let bodyHTML = `
          <p style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.15em; color: var(--color-gold); margin-bottom: 0.8rem;">
            ${item.badge}
          </p>
        `;
  
        if (item.type === "photo") {
          const visualContent = item.imageUrl
            ? `<img src="${item.imageUrl}" alt="${item.title}" style="width: 100%; max-height: 230px; object-fit: cover; border-radius: 14px; border: 1px solid rgba(232,209,155,0.4);" />`
            : `<div class="polaroid-art art-rose-nebula" style="height: 170px; border-radius: 14px; margin-bottom: 0.6rem;">
                 <span class="art-symbol" style="font-size: 2.6rem;">🌌</span>
                 <span class="art-hint">${item.caption}</span>
               </div>`;
          bodyHTML += `
            <div style="margin-bottom: 1rem;">${visualContent}</div>
            <p style="font-family: var(--font-display); font-size: 1.3rem; font-style: italic; line-height: 1.55; color: var(--color-white);">
              "${item.text}"
            </p>
          `;
        } else if (item.type === "letter") {
          bodyHTML += `
            <div class="handwritten-letter-box">
              <p>${item.text}</p>
            </div>
          `;
        } else {
          bodyHTML += `
            <div style="font-size: 2rem; margin-bottom: 0.6rem;">${item.icon}</div>
            <p style="font-family: var(--font-display); font-size: 1.38rem; font-style: italic; line-height: 1.6; color: var(--color-white);">
              "${item.text}"
            </p>
          `;
        }
  
        const hasNext = advanceAfter && levelNum < TOTAL_LEVELS;
  
        EterniaApp.showModal({
          title: `${item.icon} ${item.title}`,
          htmlBody: bodyHTML,
          actions: [
            {
              label: hasNext ? `Continuar al Nivel ${levelNum + 1} ✦` : "Volver al Santuario ✨",
              onClick: () => {
                if (!container) return;
                if (hasNext) {
                  renderSanctuaryView(container);
                  startLevel(container, levelNum + 1);
                } else {
                  screenMode = "intro";
                  renderSanctuaryView(container);
                }
              }
            }
          ]
        });
      }
  
      /* ========================================================================
         ACTUALIZACIÓN DE HUD
         ======================================================================== */
      function updateSanctuaryHUD(container) {
        const lvlEl = container.querySelector("#mist-hud-level");
        const scoreEl = container.querySelector("#mist-hud-score");
        const hsEl = container.querySelector("#mist-hud-highscore");
        const attEl = container.querySelector("#mist-hud-attempts");
        const progText = container.querySelector("#mist-progress-text");
        const progFill = container.querySelector("#mist-progress-fill");
  
        if (lvlEl) lvlEl.textContent = `${currentLevel} / ${TOTAL_LEVELS}`;
        if (scoreEl) scoreEl.textContent = score;
        if (hsEl) hsEl.textContent = highScore;
        if (attEl) attEl.textContent = attempts;
  
        const pct = Math.round((completedLevels.length / TOTAL_LEVELS) * 100);
        if (progText) progText.textContent = `${pct}% (${completedLevels.length}/${TOTAL_LEVELS} niveles)`;
        if (progFill) progFill.style.width = `${pct}%`;
      }
  
      function setBannerText(container, text) {
        const banner = container.querySelector("#echo-status-banner");
        if (banner) banner.textContent = text;
      }
  
      function updateCenterCounter(container, text) {
        const counter = container.querySelector("#center-step-counter");
        if (counter) counter.textContent = text;
      }
  
      /* ========================================================================
         SUPER RECOMPENSA FINAL AL COMPLETAR EL ÚLTIMO NIVEL (NIVEL 10)
         ======================================================================== */
      function launchSuperFinalReward(container) {
        const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.mysteries) || {};
        const surprise = cfg.grandSurprise || {};
        const recipient = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.recipientName) || "ti";
        const finalPoints = typeof score !== "undefined" ? score : 0;
  
        document.querySelector("#mystery-grand-surprise-backdrop")?.remove();
  
        const overlay = document.createElement("div");
        overlay.id = "mystery-grand-surprise-backdrop";
        overlay.className = "mystery-grand-backdrop";
        overlay.innerHTML = `
          <div class="mystery-confetti-layer" aria-hidden="true">
            ${Array.from({ length: 30 }, (_, i) => {
              const icons = ["✨", "🌟", "💫", "👑", "💎", "🎵"];
              const left = (i * 3.4) % 100;
              const delay = (i % 7) * 0.22;
              const dur = 2.5 + (i % 4) * 0.45;
              return `<span class="m-spark-fall" style="left:${left}%; animation-delay:${delay}s; animation-duration:${dur}s;">${icons[i % icons.length]}</span>`;
            }).join("")}
          </div>
  
          <div class="mystery-grand-card">
            <span class="world-tag">${surprise.badge || "🏆 SANTUARIO COMPLETADO · SUPER RECOMPENSA"}</span>
            <div class="grand-relics-orbit">
              <span>💌</span><span>🖼️</span><span>📜</span><span>👑</span>
            </div>
            <h2 class="grand-surprise-title">${surprise.title || "El Corazón Secreto de Eternia"}</h2>
            <p class="grand-recipient-line">Melodía completada por <strong>${recipient}</strong> · ${finalPoints} pts</p>
  
            <div class="grand-secret-scroll">
              <p>«${surprise.dedication || "Has superado cada prueba musical de este universo. Tu sensibilidad, atención y luz hacen que cada rincón de ETERNIA cobre vida."}»</p>
            </div>
  
            <div class="grand-gift-voucher">
              <span>${surprise.giftNote || "🎁 Vale especial: Canjeable en la vida real por tu salida, postre o deseo favorito cuando tú quieras."}</span>
              <small>${surprise.secretCode || "CONSTELACIÓN · ETERNA · 10/10"}</small>
            </div>
  
            <div style="margin-top: 1.4rem; display: flex; justify-content: center; gap: 0.75rem; flex-wrap: wrap;">
              <button type="button" class="btn-save-universe" id="btn-claim-grand-surprise">
                ✨ Guardar mi Recompensa
              </button>
            </div>
          </div>
        `;
  
        document.body.appendChild(overlay);
  
        const closeOverlay = () => {
          overlay.remove();
          if (container) {
            screenMode = "intro";
            renderSanctuaryView(container);
          }
        };
        overlay.querySelector("#btn-claim-grand-surprise")?.addEventListener("click", closeOverlay);
        overlay.addEventListener("click", (e) => {
          if (e.target === overlay) closeOverlay();
        });
      }
  
      return {
        render
      };
    })();