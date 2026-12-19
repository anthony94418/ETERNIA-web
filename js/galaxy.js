/* ==========================================================================
   MÓDULO GALAXIA — GALAXIA DE LOS SUSURROS (ETERNIA)
   Exploración galáctica interactiva con:
   - Fondo espacial profundo con nebulosas animadas, Parallax y partículas reactivas
   - 7 Planetas interactivos con órbitas luminosas, zoom cinematográfico e historias únicas
   - Sistema de 3 Constelaciones desbloqueables con conexiones luminosas animadas
   - Portal de Secretos bloqueado hasta cumplir objetivos de exploración
   - Estrellas fugaces interactivas y Fragmentos de Luz coleccionables
   - Persistencia integrada con EterniaStorage y ETERNIA_CONFIG
   ========================================================================== */
   const EterniaGalaxy = (() => {
    let animId = null;
    let shootingSpawnTimer = null;
  
    // Almacenamiento seguro del estado de exploración de GALAXIA
    const GALAXY_STORAGE_KEY = "eternia_galaxy_whispers_v1";
  
    // Estado persistente
    let discoveredPlanets = [];
    let unlockedConstellations = [];
    let collectedFragments = [];
    let portalUnlocked = false;
  
    // Estado visual e interactivo en tiempo real
    let pointerX = 0.5;
    let pointerY = 0.5;
    let targetPointerX = 0.5;
    let targetPointerY = 0.5;
    let zoomedPlanetId = null;
  
    // Entidades del Canvas
    let bgStars = [];
    let nebulae = [];
    let cursorTrail = [];
    let shootingStars = [];
    let burstEffects = [];
  
    // Definición de los 7 Planetas de la Galaxia de los Susurros
    function getPlanetsData() {
      const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.galaxy) || {};
      const customStars = Array.isArray(cfg.stars) ? cfg.stars : [];
      const recipient = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.recipientName) || "ti";
  
      const basePlanets = [
        {
          id: "pl-aurora",
          name: customStars[0]?.title || "Aurelia",
          subtitle: "Planeta del Primer Destello",
          xPct: 22,
          yPct: 28,
          size: 54,
          colorPrimary: "#8DDCFF",
          colorSecondary: "#3b6ea5",
          glow: "rgba(141, 220, 255, 0.75)",
          hasRing: true,
          orbitCount: 2,
          presentationStyle: "crystal-card",
          whisper:
            customStars[0]?.message ||
            `En este rincón celeste habita el recuerdo de cómo una sola conversación contigo bastó para cambiar la gravedad de todo mi universo, ${recipient}.`
        },
        {
          id: "pl-lirio",
          name: customStars[1]?.title || "Rosalía",
          subtitle: "Mundo de la Ternura Serena",
          xPct: 74,
          yPct: 24,
          size: 62,
          colorPrimary: "#F3A5D5",
          colorSecondary: "#8a3b72",
          glow: "rgba(243, 165, 213, 0.78)",
          hasRing: false,
          orbitCount: 1,
          presentationStyle: "parchment-whisper",
          whisper:
            customStars[1]?.message ||
            "Hay una calma muy especial en tu forma de ser; incluso en los días más nublados, pensar en tu sonrisa devuelve la claridad al cielo."
        },
        {
          id: "pl-noctis",
          name: customStars[2]?.title || "Vespera",
          subtitle: "Esfera de los Sueños Compartidos",
          xPct: 18,
          yPct: 68,
          size: 58,
          colorPrimary: "#A88BFF",
          colorSecondary: "#452c85",
          glow: "rgba(168, 139, 255, 0.8)",
          hasRing: true,
          orbitCount: 2,
          presentationStyle: "constellation-scroll",
          whisper:
            customStars[2]?.message ||
            "Si cada estrella guardara un deseo cumplido, esta constelación entera llevaría tu nombre por todo lo bonito que mereces vivir."
        },
        {
          id: "pl-solaris",
          name: customStars[3]?.title || "Orbe Dorado",
          subtitle: "Santuario de la Luz Genuina",
          xPct: 80,
          yPct: 66,
          size: 56,
          colorPrimary: "#E8D19B",
          colorSecondary: "#8c6d2e",
          glow: "rgba(232, 209, 155, 0.82)",
          hasRing: false,
          orbitCount: 3,
          presentationStyle: "golden-seal",
          whisper:
            customStars[3]?.message ||
            "Admiro esa autenticidad tuya que no necesita fingir nada para brillar con fuerza propia en cualquier lugar."
        },
        {
          id: "pl-celestia",
          name: customStars[4]?.title || "Nébula Azul",
          subtitle: "Horizonte de los Susurros",
          xPct: 48,
          yPct: 18,
          size: 46,
          colorPrimary: "#8DDCFF",
          colorSecondary: "#5c4d9e",
          glow: "rgba(141, 220, 255, 0.72)",
          hasRing: false,
          orbitCount: 1,
          presentationStyle: "crystal-card",
          whisper:
            customStars[4]?.message ||
            "A veces las palabras más sinceras viajan en silencio, esperando el instante exacto en que alguien mire hacia arriba y las descubra."
        },
        {
          id: "pl-eternia",
          name: customStars[5]?.title || "Lyra",
          subtitle: "Eco de las Melodías Ocultas",
          xPct: 35,
          yPct: 79,
          size: 48,
          colorPrimary: "#F3A5D5",
          colorSecondary: "#5e3582",
          glow: "rgba(243, 165, 213, 0.75)",
          hasRing: true,
          orbitCount: 1,
          presentationStyle: "parchment-whisper",
          whisper:
            customStars[5]?.message ||
            "Coincidir contigo es de esas casualidades que se sienten escritas con tinta estelar desde hace mucho tiempo."
        },
        {
          id: "pl-umbra",
          name: customStars[6]?.title || "Aethel",
          subtitle: "Guardiana del Horizonte Infinito",
          xPct: 65,
          yPct: 80,
          size: 50,
          colorPrimary: "#A88BFF",
          colorSecondary: "#2c4c7a",
          glow: "rgba(168, 139, 255, 0.78)",
          hasRing: false,
          orbitCount: 2,
          presentationStyle: "golden-seal",
          whisper:
            customStars[6]?.message ||
            `Que nunca te falte un motivo para sonreír ni un cielo despejado donde seguir cumpliendo cada uno de tus sueños, ${recipient}.`
        }
      ];
  
      return basePlanets;
    }
  
    // Definición de las 3 Constelaciones desbloqueables al conectar planetas
    const CONSTELLATIONS = [
      {
        id: "const-alba",
        name: "Constelación del Alba",
        description: "Une los mundos de luz celeste y promesa inicial.",
        planetIds: ["pl-aurora", "pl-celestia", "pl-lirio"],
        color: "#8DDCFF"
      },
      {
        id: "const-armonia",
        name: "Constelación de la Armonía",
        description: "Conecta los susurros nocturnos con la melodía interior.",
        planetIds: ["pl-noctis", "pl-eternia", "pl-umbra"],
        color: "#F3A5D5"
      },
      {
        id: "const-esplendor",
        name: "Constelación del Esplendor",
        description: "El triángulo dorado que custodia el corazón de la galaxia.",
        planetIds: ["pl-lirio", "pl-solaris", "pl-umbra"],
        color: "#E8D19B"
      }
    ];
  
    // Susurros de los Fragmentos de Luz recogidos de Estrellas Fugaces
    const FRAGMENT_WHISPERS = [
      "✨ Fragmento I: «Tu esencia deja huella incluso en los instantes más breves.»",
      "💫 Fragmento II: «Eres la prueba de que la magia existe en los pequeños detalles.»",
      "🌟 Fragmento III: «Cada sonrisa tuya vale más que mil constelaciones.»",
      "🔮 Fragmento IV: «Gracias por hacer de este universo un lugar más cálido.»",
      "🌙 Fragmento V: «Donde estés, siempre habrá una luz que te acompañe.»"
    ];
  
    /* ========================================================================
       PERSISTENCIA EN LOCALSTORAGE + SINCRONIZACIÓN CON ETERNIASTORAGE
       ======================================================================== */
    function loadGalaxyState() {
      try {
        const raw = localStorage.getItem(GALAXY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          discoveredPlanets = Array.isArray(parsed.discoveredPlanets) ? parsed.discoveredPlanets : [];
          unlockedConstellations = Array.isArray(parsed.unlockedConstellations) ? parsed.unlockedConstellations : [];
          collectedFragments = Array.isArray(parsed.collectedFragments) ? parsed.collectedFragments : [];
          portalUnlocked = Boolean(parsed.portalUnlocked);
        }
      } catch (_) {
        discoveredPlanets = [];
        unlockedConstellations = [];
        collectedFragments = [];
        portalUnlocked = false;
      }
    }
  
    function saveGalaxyState() {
      try {
        localStorage.setItem(
          GALAXY_STORAGE_KEY,
          JSON.stringify({
            discoveredPlanets,
            unlockedConstellations,
            collectedFragments,
            portalUnlocked
          })
        );
      } catch (_) {
        // Ignorar si el navegador restringe almacenamiento
      }
    }
  
    function syncWithEterniaStorage(planetId) {
      if (typeof EterniaStorage !== "undefined") {
        // Registrar estrella descubierta si el método existe en EterniaStorage
        if (typeof EterniaStorage.markStarDiscovered === "function") {
          EterniaStorage.markStarDiscovered(planetId);
        } else if (typeof EterniaStorage.getState === "function") {
          const st = EterniaStorage.getState();
          if (Array.isArray(st.discoveredStars) && !st.discoveredStars.includes(planetId)) {
            st.discoveredStars.push(planetId);
          }
        }
        if (typeof EterniaApp !== "undefined" && typeof EterniaApp.updateProgressUI === "function") {
          EterniaApp.updateProgressUI();
        }
      }
    }
  
    /* ========================================================================
       LIMPIEZA DE CICLO DE VIDA
       ======================================================================== */
    function cleanup() {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
      if (shootingSpawnTimer) {
        clearInterval(shootingSpawnTimer);
        shootingSpawnTimer = null;
      }
      zoomedPlanetId = null;
    }
  
    /* ========================================================================
       RENDER PRINCIPAL DE GALAXIA
       ======================================================================== */
    function render(container) {
      cleanup();
      loadGalaxyState();
  
      const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.galaxy) || {};
      const title = cfg.title || "GALAXIA";
      const subtitle =
        cfg.subtitle || "Explora libremente la Galaxia de los Susurros; cada planeta y estrella fugaz guarda un secreto.";
      const planets = getPlanetsData();
  
      container.innerHTML = `
        <div class="world-header">
          <span class="world-tag">Mundo 01 · Galaxia de los Susurros</span>
          <h2 class="section-title">${title}</h2>
          <p class="section-subtitle">${subtitle}</p>
        </div>
  
        <!-- INDICADOR COMPACTO Y ELEGANTE DE EXPLORACIÓN -->
        <div class="galaxy-hud-strip" aria-label="Progreso de exploración galáctica">
          <div class="gal-hud-metrics">
            <div class="gal-metric-pill">
              🌌 Explorado: <strong id="gal-pct-val">0%</strong>
            </div>
            <div class="gal-metric-pill">
              🪐 Planetas: <strong id="gal-planets-val">0/${planets.length}</strong>
            </div>
            <div class="gal-metric-pill">
              ✨ Constelaciones: <strong id="gal-const-val">0/${CONSTELLATIONS.length}</strong>
            </div>
            <div class="gal-metric-pill">
              💫 Fragmentos: <strong id="gal-frag-val">0/${FRAGMENT_WHISPERS.length}</strong>
            </div>
            <div class="gal-metric-pill secret-pill">
              🔮 Secretos pendientes: <strong id="gal-secrets-val">0</strong>
            </div>
          </div>
  
          <div class="gal-progress-bar-track">
            <div class="gal-progress-bar-fill" id="gal-progress-fill" style="width: 0%;"></div>
          </div>
        </div>
  
        <!-- ESCENARIO INTERACTIVO DE LA GALAXIA -->
        <div class="galaxy-whispers-viewport" id="galaxy-whispers-viewport">
          <!-- Lienzo de Nebulosas, Parallax, Estrellas Fugaces y Partículas -->
          <canvas id="galaxy-whispers-canvas"></canvas>
  
          <!-- Capa SVG para Constelaciones Desbloqueadas -->
          <svg class="galaxy-constellations-svg" id="galaxy-constellations-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
  
          <!-- Capa Interactiva de Planetas y Portal de Secretos -->
          <div class="galaxy-celestial-layer" id="galaxy-celestial-layer">
            ${planets
              .map((pl) => {
                const isDiscovered = discoveredPlanets.includes(pl.id);
                return `
                  <button
                    type="button"
                    class="whisper-planet-node ${isDiscovered ? "discovered" : ""}"
                    data-planet-id="${pl.id}"
                    style="
                      left: ${pl.xPct}%;
                      top: ${pl.yPct}%;
                      --pl-size: ${pl.size}px;
                      --pl-primary: ${pl.colorPrimary};
                      --pl-secondary: ${pl.colorSecondary};
                      --pl-glow: ${pl.glow};
                    "
                    aria-label="Explorar planeta ${pl.name}"
                  >
                    ${pl.orbitCount >= 1 ? `<span class="planet-orbit orbit-1" aria-hidden="true"></span>` : ""}
                    ${pl.orbitCount >= 2 ? `<span class="planet-orbit orbit-2" aria-hidden="true"></span>` : ""}
                    <span class="planet-sphere" aria-hidden="true">
                      ${pl.hasRing ? `<span class="planet-saturn-ring"></span>` : ""}
                    </span>
                    <span class="planet-tag-label">
                      ${isDiscovered ? "✦ " : ""}${pl.name}
                    </span>
                  </button>
                `;
              })
              .join("")}
  
            <!-- PORTAL DE SECRETOS CENTRAL -->
            <button
              type="button"
              class="secret-portal-node ${portalUnlocked ? "unlocked" : "locked"}"
              id="btn-secret-portal"
              style="left: 50%; top: 48%;"
              aria-label="${portalUnlocked ? "Abrir Portal de Secretos" : "Portal de Secretos Bloqueado"}"
            >
              <span class="portal-vortex-ring ring-outer" aria-hidden="true"></span>
              <span class="portal-vortex-ring ring-inner" aria-hidden="true"></span>
              <span class="portal-core-icon" aria-hidden="true">${portalUnlocked ? "🌀" : "🔒"}</span>
              <span class="portal-tag-label">
                ${portalUnlocked ? "Portal de Secretos" : "Portal Sellado"}
              </span>
            </button>
          </div>
  
          <!-- Notificación flotante sutil para constelaciones o fragmentos -->
          <div class="galaxy-toast-banner" id="galaxy-toast-banner" aria-live="polite"></div>
  
          <!-- Panel de Historia del Planeta / Portal (con animación de acercamiento) -->
          <div class="galaxy-detail-backdrop hidden" id="galaxy-detail-backdrop">
            <div class="galaxy-detail-modal" id="galaxy-detail-modal"></div>
          </div>
        </div>
  
        <!-- LEYENDA DE CONSTELACIONES DESCUBIERTAS -->
        <div class="constellations-legend-row" id="constellations-legend-row"></div>
  
        <div style="text-align: center; margin-top: 2rem;">
          <button type="button" class="btn-celestial" id="btn-galaxy-back-map">
            ✦ Volver al Mapa del Universo
          </button>
        </div>
      `;
  
      initGalaxyCanvasEngine(container);
      renderConstellationsOverlay(container, planets, false);
      updateExplorationHUD(container, planets);
      bindGalaxyInteractions(container, planets);
    }
  
    /* ========================================================================
       MOTOR DE CANVAS: NEBULOSAS, PARALLAX, PARTÍCULAS Y ESTRELLAS FUGACES
       ======================================================================== */
    function initGalaxyCanvasEngine(container) {
      const viewport = container.querySelector("#galaxy-whispers-viewport");
      const canvas = container.querySelector("#galaxy-whispers-canvas");
      if (!viewport || !canvas) return;
      const ctx = canvas.getContext("2d");
  
      function resize() {
        const rect = viewport.getBoundingClientRect();
        canvas.width = Math.max(320, Math.floor(rect.width));
        canvas.height = Math.max(460, Math.floor(rect.height));
      }
      resize();
  
      // Estrellas de fondo con 3 niveles de profundidad Parallax
      bgStars = Array.from({ length: 120 }, (_, i) => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: (i % 3) * 0.65 + 0.65,
        depth: (i % 3) + 1,
        twinkle: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.025,
        color: ["#FFF5FF", "#A88BFF", "#F3A5D5", "#8DDCFF"][i % 4]
      }));
  
      nebulae = [
        { xPct: 0.25, yPct: 0.32, rPct: 0.42, color: "rgba(168, 139, 255, 0.2)" },
        { xPct: 0.76, yPct: 0.35, rPct: 0.38, color: "rgba(243, 165, 213, 0.17)" },
        { xPct: 0.52, yPct: 0.72, rPct: 0.45, color: "rgba(141, 220, 255, 0.14)" }
      ];
  
      cursorTrail = [];
      shootingStars = [];
      burstEffects = [];
  
      // Lanzar estrella fugaz interactiva cada cierto tiempo
      spawnShootingStar(canvas.width, canvas.height);
      shootingSpawnTimer = setInterval(() => {
        if (document.body.contains(canvas) && shootingStars.length < 2) {
          spawnShootingStar(canvas.width, canvas.height);
        }
      }, 5200);
  
      let time = 0;
  
      function renderFrame() {
        if (!document.body.contains(canvas)) {
          cleanup();
          return;
        }
  
        time += 0.01;
        pointerX += (targetPointerX - pointerX) * 0.08;
        pointerY += (targetPointerY - pointerY) * 0.08;
  
        const w = canvas.width;
        const h = canvas.height;
        const offsetX = (pointerX - 0.5) * 28;
        const offsetY = (pointerY - 0.5) * 22;
  
        // 1. Fondo Espacial Profundo
        const skyGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.5, w * 0.8);
        skyGrad.addColorStop(0, "#151027");
        skyGrad.addColorStop(1, "#080817");
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h);
  
        // 2. Nebulosas en movimiento lento
        nebulae.forEach((neb, idx) => {
          const nx = w * neb.xPct + Math.cos(time * 0.6 + idx) * 26 - offsetX * 0.35;
          const ny = h * neb.yPct + Math.sin(time * 0.5 + idx) * 20 - offsetY * 0.35;
          const rad = Math.max(w, h) * neb.rPct;
          const nGrad = ctx.createRadialGradient(nx, ny, 10, nx, ny, rad);
          nGrad.addColorStop(0, neb.color);
          nGrad.addColorStop(1, "transparent");
          ctx.fillStyle = nGrad;
          ctx.fillRect(0, 0, w, h);
        });
  
        // 3. Estrellas con Parallax y Parpadeo
        for (const s of bgStars) {
          s.twinkle += s.speed;
          const px = ((s.x - offsetX * (s.depth * 0.28)) % w + w) % w;
          const py = ((s.y - offsetY * (s.depth * 0.28)) % h + h) % h;
          ctx.fillStyle = s.color;
          ctx.globalAlpha = 0.32 + (Math.sin(s.twinkle) + 1) * 0.34;
          ctx.beginPath();
          ctx.arc(px, py, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
  
        // 4. Estrellas Fugaces Interactivas
        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const ss = shootingStars[i];
          ss.x += ss.vx;
          ss.y += ss.vy;
          ss.life--;
  
          // Estela luminosa
          const tailGrad = ctx.createLinearGradient(ss.x, ss.y, ss.x - ss.vx * 14, ss.y - ss.vy * 14);
          tailGrad.addColorStop(0, "#FFF5FF");
          tailGrad.addColorStop(0.4, "#8DDCFF");
          tailGrad.addColorStop(1, "transparent");
  
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(ss.x, ss.y);
          ctx.lineTo(ss.x - ss.vx * 14, ss.y - ss.vy * 14);
          ctx.stroke();
  
          // Núcleo brillante interactivo
          ctx.fillStyle = "#E8D19B";
          ctx.shadowColor = "#8DDCFF";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(ss.x, ss.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
  
          if (ss.life <= 0 || ss.x < -80 || ss.x > w + 80 || ss.y > h + 80) {
            shootingStars.splice(i, 1);
          }
        }
  
        // 5. Partículas reactivas al cursor / toque
        for (let i = cursorTrail.length - 1; i >= 0; i--) {
          const pt = cursorTrail[i];
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.life--;
          if (pt.life <= 0) {
            cursorTrail.splice(i, 1);
            continue;
          }
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = pt.life / pt.maxLife;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
  
        // 6. Ondas expansivas (al desbloquear constelación, fragmento o portal)
        for (let i = burstEffects.length - 1; i >= 0; i--) {
          const b = burstEffects[i];
          b.radius += b.speed;
          b.alpha -= 0.022;
          if (b.alpha <= 0) {
            burstEffects.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = b.alpha;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
  
        animId = requestAnimationFrame(renderFrame);
      }
  
      animId = requestAnimationFrame(renderFrame);
    }
  
    function spawnShootingStar(w, h) {
      const fromLeft = Math.random() > 0.5;
      const startX = fromLeft ? Math.random() * (w * 0.35) : w * (0.65 + Math.random() * 0.35);
      const startY = Math.random() * (h * 0.32);
      const speedX = (fromLeft ? 1 : -1) * (2.6 + Math.random() * 1.4);
      const speedY = 1.6 + Math.random() * 1.1;
  
      shootingStars.push({
        x: startX,
        y: startY,
        vx: speedX,
        vy: speedY,
        life: 240
      });
    }
  
    function triggerExpandingWave(container, xPct, yPct, color = "#E8D19B", maxSpeed = 6) {
      const canvas = container.querySelector("#galaxy-whispers-canvas");
      if (!canvas) return;
      burstEffects.push({
        x: (canvas.width * xPct) / 100,
        y: (canvas.height * yPct) / 100,
        radius: 12,
        speed: maxSpeed,
        alpha: 0.95,
        color
      });
    }
  
    /* ========================================================================
       INTERACCIONES: CURSOR, TOQUES, PLANETAS, ESTRELLAS FUGACES Y PORTAL
       ======================================================================== */
    function bindGalaxyInteractions(container, planets) {
      const viewport = container.querySelector("#galaxy-whispers-viewport");
      const canvas = container.querySelector("#galaxy-whispers-canvas");
      const celestialLayer = container.querySelector("#galaxy-celestial-layer");
  
      // Movimiento Parallax + Partículas reactivas al cursor o toque
      const emitTrailAt = (clientX, clientY) => {
        if (!viewport || !canvas) return;
        const rect = viewport.getBoundingClientRect();
        const relX = (clientX - rect.left) / rect.width;
        const relY = (clientY - rect.top) / rect.height;
  
        targetPointerX = Math.max(0, Math.min(1, relX));
        targetPointerY = Math.max(0, Math.min(1, relY));
  
        // Parallax suave en la capa de planetas
        if (celestialLayer && !zoomedPlanetId) {
          const shiftX = (0.5 - targetPointerX) * 14;
          const shiftY = (0.5 - targetPointerY) * 10;
          celestialLayer.style.transform = `translate3d(${shiftX}px, ${shiftY}px, 0)`;
        }
  
        // Emitir partícula luminosa
        const cx = relX * canvas.width;
        const cy = relY * canvas.height;
        cursorTrail.push({
          x: cx,
          y: cy,
          vx: (Math.random() - 0.5) * 0.9,
          vy: (Math.random() - 0.5) * 0.9 - 0.3,
          size: 1.5 + Math.random() * 2,
          color: ["#FFF5FF", "#8DDCFF", "#F3A5D5", "#A88BFF"][Math.floor(Math.random() * 4)],
          life: 28,
          maxLife: 28
        });
      };
  
      if (viewport) {
        viewport.addEventListener("mousemove", (e) => emitTrailAt(e.clientX, e.clientY));
        viewport.addEventListener(
          "touchmove",
          (e) => {
            if (e.touches && e.touches[0]) {
              emitTrailAt(e.touches[0].clientX, e.touches[0].clientY);
            }
          },
          { passive: true }
        );
  
        // Capturar estrella fugaz al hacer clic o tocar cerca de su trayectoria
        const checkShootingStarHit = (clientX, clientY) => {
          if (!canvas || shootingStars.length === 0) return;
          const rect = canvas.getBoundingClientRect();
          const clickX = ((clientX - rect.left) / rect.width) * canvas.width;
          const clickY = ((clientY - rect.top) / rect.height) * canvas.height;
  
          for (let i = shootingStars.length - 1; i >= 0; i--) {
            const ss = shootingStars[i];
            if (Math.hypot(clickX - ss.x, clickY - ss.y) < 48) {
              const xPct = (ss.x / canvas.width) * 100;
              const yPct = (ss.y / canvas.height) * 100;
              shootingStars.splice(i, 1);
              collectLightFragment(container, planets, xPct, yPct);
              break;
            }
          }
        };
  
        viewport.addEventListener("click", (e) => checkShootingStarHit(e.clientX, e.clientY));
        viewport.addEventListener(
          "touchstart",
          (e) => {
            if (e.touches && e.touches[0]) {
              emitTrailAt(e.touches[0].clientX, e.touches[0].clientY);
              checkShootingStarHit(e.touches[0].clientX, e.touches[0].clientY);
            }
          },
          { passive: true }
        );
      }
  
      // Selección de Planetas
      container.querySelectorAll(".whisper-planet-node").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const planetId = btn.getAttribute("data-planet-id");
          const planet = planets.find((p) => p.id === planetId);
          if (planet) {
            openPlanetExperience(container, planets, planet);
          }
        });
      });
  
      // Selección del Portal de Secretos
      const portalBtn = container.querySelector("#btn-secret-portal");
      if (portalBtn) {
        portalBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleSecretPortalClick(container, planets);
        });
      }
  
      // Volver al Mapa del Universo
      const exitBtn = container.querySelector("#btn-galaxy-back-map");
      if (exitBtn) {
        exitBtn.addEventListener("click", () => {
          cleanup();
          if (typeof EterniaNavigation !== "undefined") {
            EterniaNavigation.switchView("map");
          }
        });
      }
    }
  
    /* ========================================================================
       EXPERIENCIA DE ACERCAMIENTO A UN PLANETA + CONSTELACIONES + PORTAL
       ======================================================================== */
    function openPlanetExperience(container, planets, planet) {
      zoomedPlanetId = planet.id;
      const celestialLayer = container.querySelector("#galaxy-celestial-layer");
      const backdrop = container.querySelector("#galaxy-detail-backdrop");
      const modal = container.querySelector("#galaxy-detail-modal");
  
      // Animación de acercamiento hacia el planeta seleccionado
      if (celestialLayer) {
        const zoomOffsetX = (50 - planet.xPct) * 0.45;
        const zoomOffsetY = (50 - planet.yPct) * 0.45;
        celestialLayer.style.transform = `translate3d(${zoomOffsetX}%, ${zoomOffsetY}%, 0) scale(1.22)`;
      }
  
      // Registrar descubrimiento si es nuevo
      const wasNew = !discoveredPlanets.includes(planet.id);
      if (wasNew) {
        discoveredPlanets.push(planet.id);
        saveGalaxyState();
        syncWithEterniaStorage(planet.id);
  
        const nodeBtn = container.querySelector(`.whisper-planet-node[data-planet-id="${planet.id}"]`);
        if (nodeBtn) {
          nodeBtn.classList.add("discovered");
          const tag = nodeBtn.querySelector(".planet-tag-label");
          if (tag) tag.textContent = `✦ ${planet.name}`;
        }
  
        triggerExpandingWave(container, planet.xPct, planet.yPct, planet.colorPrimary, 5);
        checkConstellationsAndPortal(container, planets);
        updateExplorationHUD(container, planets);
      }
  
      if (!backdrop || !modal) return;
  
      // Renderizar presentación diferenciada según el estilo del planeta
      modal.className = `galaxy-detail-modal style-${planet.presentationStyle}`;
      modal.style.setProperty("--modal-accent", planet.colorPrimary);
      modal.style.setProperty("--modal-glow", planet.glow);
  
      modal.innerHTML = `
        <div class="planet-modal-orb" style="background: radial-gradient(circle at 30% 30%, #FFF5FF 8%, ${planet.colorPrimary} 48%, ${planet.colorSecondary} 100%); box-shadow: 0 0 35px ${planet.glow};"></div>
        <span class="world-tag" style="color: ${planet.colorPrimary};">${planet.subtitle}</span>
        <h3 class="planet-modal-title">${planet.name}</h3>
        <div class="planet-modal-body">
          <p class="planet-whisper-text">«${planet.whisper}»</p>
        </div>
        <p class="planet-discovery-note">
          ${wasNew ? "✦ Nuevo mundo cartografiado en tu bitácora estelar" : "✦ Mundo ya registrado en tu constelación"}
        </p>
        <button type="button" class="btn-celestial" id="btn-close-planet-modal">
          Regresar a la Galaxia
        </button>
      `;
  
      backdrop.classList.remove("hidden");
  
      const closeModal = () => {
        zoomedPlanetId = null;
        backdrop.classList.add("hidden");
        if (celestialLayer) {
          celestialLayer.style.transform = "translate3d(0, 0, 0) scale(1)";
        }
      };
  
      modal.querySelector("#btn-close-planet-modal")?.addEventListener("click", closeModal);
      backdrop.onclick = (e) => {
        if (e.target === backdrop) closeModal();
      };
    }
  
    function checkConstellationsAndPortal(container, planets) {
      let newlyCompletedConstellation = null;
  
      CONSTELLATIONS.forEach((cObj) => {
        if (!unlockedConstellations.includes(cObj.id)) {
          const allFound = cObj.planetIds.every((pid) => discoveredPlanets.includes(pid));
          if (allFound) {
            unlockedConstellations.push(cObj.id);
            newlyCompletedConstellation = cObj;
          }
        }
      });
  
      if (newlyCompletedConstellation) {
        saveGalaxyState();
        renderConstellationsOverlay(container, planets, true);
        showGalaxyToast(
          container,
          `✨ ¡${newlyCompletedConstellation.name} revelada! ${newlyCompletedConstellation.description}`
        );
      }
  
      // Verificar desbloqueo del Portal de Secretos (5 planetas + 2 fragmentos de luz)
      if (!portalUnlocked && discoveredPlanets.length >= 5 && collectedFragments.length >= 2) {
        portalUnlocked = true;
        saveGalaxyState();
        triggerExpandingWave(container, 50, 48, "#F3A5D5", 8);
        triggerExpandingWave(container, 50, 48, "#E8D19B", 5.5);
  
        const portalBtn = container.querySelector("#btn-secret-portal");
        if (portalBtn) {
          portalBtn.classList.remove("locked");
          portalBtn.classList.add("unlocked", "portal-awakening");
          const iconEl = portalBtn.querySelector(".portal-core-icon");
          const labelEl = portalBtn.querySelector(".portal-tag-label");
          if (iconEl) iconEl.textContent = "🌀";
          if (labelEl) labelEl.textContent = "Portal de Secretos";
        }
  
        showGalaxyToast(container, "🌀 ¡El Portal de Secretos en el centro de la galaxia ha despertado!");
      }
    }
  
    function renderConstellationsOverlay(container, planets, animateNewest) {
      const svg = container.querySelector("#galaxy-constellations-svg");
      const legendRow = container.querySelector("#constellations-legend-row");
      if (!svg) return;
  
      const linesHTML = [];
  
      CONSTELLATIONS.forEach((cObj, cIdx) => {
        const isUnlocked = unlockedConstellations.includes(cObj.id);
        if (!isUnlocked) return;
  
        const isLatest = animateNewest && cIdx === unlockedConstellations.length - 1;
        for (let i = 0; i < cObj.planetIds.length - 1; i++) {
          const p1 = planets.find((p) => p.id === cObj.planetIds[i]);
          const p2 = planets.find((p) => p.id === cObj.planetIds[i + 1]);
          if (p1 && p2) {
            linesHTML.push(`
              <line
                x1="${p1.xPct}"
                y1="${p1.yPct}"
                x2="${p2.xPct}"
                y2="${p2.yPct}"
                stroke="${cObj.color}"
                stroke-width="0.45"
                stroke-linecap="round"
                class="constellation-glow-line ${isLatest ? "animate-draw" : ""}"
              />
            `);
          }
        }
      });
  
      svg.innerHTML = linesHTML.join("");
  
      if (legendRow) {
        legendRow.innerHTML = CONSTELLATIONS.map((cObj) => {
          const active = unlockedConstellations.includes(cObj.id);
          return `
            <div class="const-badge ${active ? "active" : ""}" style="--c-color: ${cObj.color};">
              <span>${active ? "✦" : "○"}</span>
              <div>
                <strong>${active ? cObj.name : "Constelación Oculta"}</strong>
                <small>${active ? cObj.description : "Descubre los planetas enlazados para revelarla"}</small>
              </div>
            </div>
          `;
        }).join("");
      }
    }
  
    /* ========================================================================
       RECOLECCIÓN DE FRAGMENTOS DE LUZ (ESTRELLAS FUGACES)
       ======================================================================== */
    function collectLightFragment(container, planets, xPct, yPct) {
      triggerExpandingWave(container, xPct, yPct, "#8DDCFF", 5.5);
  
      const nextIdx = collectedFragments.length;
      if (nextIdx < FRAGMENT_WHISPERS.length) {
        const whisper = FRAGMENT_WHISPERS[nextIdx];
        collectedFragments.push(whisper);
        saveGalaxyState();
        showGalaxyToast(container, whisper);
        checkConstellationsAndPortal(container, planets);
        updateExplorationHUD(container, planets);
      } else {
        showGalaxyToast(container, "💫 Has atrapado un destello fugaz de buena fortuna.");
      }
    }
  
    /* ========================================================================
       PORTAL DE SECRETOS (BLOQUEADO -> DESBLOQUEADO)
       ======================================================================== */
    function handleSecretPortalClick(container, planets) {
      const backdrop = container.querySelector("#galaxy-detail-backdrop");
      const modal = container.querySelector("#galaxy-detail-modal");
      if (!backdrop || !modal) return;
  
      const recipient = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.recipientName) || "ti";
      const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.galaxy) || {};
  
      if (!portalUnlocked) {
        const missingPlanets = Math.max(0, 5 - discoveredPlanets.length);
        const missingFragments = Math.max(0, 2 - collectedFragments.length);
  
        modal.className = "galaxy-detail-modal style-crystal-card";
        modal.style.setProperty("--modal-accent", "#A88BFF");
        modal.style.setProperty("--modal-glow", "rgba(168, 139, 255, 0.6)");
  
        modal.innerHTML = `
          <div style="font-size: 2.5rem; margin-bottom: 0.6rem;">🔒</div>
          <span class="world-tag">Vórtice Sellado</span>
          <h3 class="planet-modal-title">Portal de Secretos</h3>
          <div class="planet-modal-body">
            <p class="planet-whisper-text">
              Este portal custodia el secreto más profundo de la Galaxia de los Susurros. Para despertar su luz necesitas:
            </p>
            <ul style="list-style: none; padding: 0; margin: 0.8rem 0 0; font-size: 0.88rem; color: var(--color-blue); display: flex; flex-direction: column; gap: 0.35rem;">
              <li>${missingPlanets === 0 ? "✦" : "○"} Explorar 5 planetas (faltan ${missingPlanets})</li>
              <li>${missingFragments === 0 ? "✦" : "○"} Atrapar 2 estrellas fugaces (faltan ${missingFragments})</li>
            </ul>
          </div>
          <button type="button" class="btn-celestial" id="btn-close-planet-modal">
            Seguir Explorando
          </button>
        `;
      } else {
        triggerExpandingWave(container, 50, 48, "#E8D19B", 7);
  
        const secretMessage =
          cfg.secretPortalMessage ||
          `Has cruzado el Portal de Secretos de ETERNIA, ${recipient}. Más allá de las estrellas y las constelaciones, el verdadero secreto de este universo eres tú: tu luz, tu calidez y la magia única que dejas en quienes tenemos la suerte de conocerte.`;
  
        modal.className = "galaxy-detail-modal style-golden-seal";
        modal.style.setProperty("--modal-accent", "#E8D19B");
        modal.style.setProperty("--modal-glow", "rgba(232, 209, 155, 0.85)");
  
        modal.innerHTML = `
          <div style="font-size: 2.6rem; margin-bottom: 0.5rem;">🌀✨</div>
          <span class="world-tag" style="color: var(--color-gold);">Corazón de la Galaxia Desbloqueado</span>
          <h3 class="planet-modal-title">El Secreto de ETERNIA</h3>
          <div class="planet-modal-body">
            <p class="planet-whisper-text">«${secretMessage}»</p>
          </div>
          <p class="planet-discovery-note">✦ Este portal permanecerá abierto siempre que desees volver a visitarlo</p>
          <button type="button" class="btn-save-universe" id="btn-close-planet-modal">
            Guardar en el Corazón ✨
          </button>
        `;
      }
  
      backdrop.classList.remove("hidden");
      const closeModal = () => backdrop.classList.add("hidden");
      modal.querySelector("#btn-close-planet-modal")?.addEventListener("click", closeModal);
      backdrop.onclick = (e) => {
        if (e.target === backdrop) closeModal();
      };
    }
  
    /* ========================================================================
       INDICADOR VISUAL DE PROGRESO Y NOTIFICACIONES SUAVES
       ======================================================================== */
    function updateExplorationHUD(container, planets) {
      const totalMilestones = planets.length + CONSTELLATIONS.length + FRAGMENT_WHISPERS.length + 1; // +1 portal
      const doneMilestones =
        discoveredPlanets.length +
        unlockedConstellations.length +
        collectedFragments.length +
        (portalUnlocked ? 1 : 0);
  
      const pct = Math.min(100, Math.round((doneMilestones / totalMilestones) * 100));
      const secretsRemaining = Math.max(0, totalMilestones - doneMilestones);
  
      const pctEl = container.querySelector("#gal-pct-val");
      const plEl = container.querySelector("#gal-planets-val");
      const constEl = container.querySelector("#gal-const-val");
      const fragEl = container.querySelector("#gal-frag-val");
      const secEl = container.querySelector("#gal-secrets-val");
      const fillEl = container.querySelector("#gal-progress-fill");
  
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (plEl) plEl.textContent = `${discoveredPlanets.length}/${planets.length}`;
      if (constEl) constEl.textContent = `${unlockedConstellations.length}/${CONSTELLATIONS.length}`;
      if (fragEl) fragEl.textContent = `${collectedFragments.length}/${FRAGMENT_WHISPERS.length}`;
      if (secEl) secEl.textContent = secretsRemaining;
      if (fillEl) fillEl.style.width = `${pct}%`;
    }
  
    function showGalaxyToast(container, text) {
      const toast = container.querySelector("#galaxy-toast-banner");
      if (!toast) return;
      toast.textContent = text;
      toast.classList.add("visible");
      clearTimeout(toast._hideTimer);
      toast._hideTimer = setTimeout(() => {
        toast.classList.remove("visible");
      }, 4800);
    }
  
    return {
      render
    };
  })();
  