/* ==========================================================================
   CONTROLADOR PRINCIPAL, PORTAL DE ENTRADA Y OBSERVATORIO CELESTIAL — ETERNIA
   Conectado exactamente con:
   - #view-welcome (Portal de entrada cinematográfico - sin alterar)
   - #view-map (Observatorio Celestial de Eternia)
   - EterniaNavigation.enterFromPortal / switchView / openWorld / openFinalStagePreview
   - #worlds-grid (.world-card[data-world])
   - #universe-hud (#progress-text, #progress-bar-fill, #btn-back-map, #btn-reset)
   - #universal-modal (EterniaApp.showModal)
   ========================================================================== */
   const EterniaApp = (() => {
    let portalAnimId = null;
    let portalShootingTimer = null;
    let pointerX = 0.5;
    let pointerY = 0.5;
    let targetPointerX = 0.5;
    let targetPointerY = 0.5;
    let portalSurge = 0;
    let observatoryInitialized = false;
  
    const ETERNIA_WORLDS_PREVIEW = [
      { id: "galaxy", icon: "🌌", name: "Galaxia", tag: "Órbitas & Luz" },
      { id: "garden", icon: "🌸", name: "Jardín Eterno", tag: "Flores & Deseos" },
      { id: "memories", icon: "🏛️", name: "Recuerdos", tag: "Historias Vivas" },
      { id: "mysteries", icon: "🔮", name: "Misterios", tag: "Secretos Ocultos" },
      { id: "constellations", icon: "✦", name: "Constelaciones", tag: "Estrellas & Destino" }
    ];
  
    /* ========================================================================
       DETECCIÓN DE CONTINUIDAD DEL USUARIO (SIN MODIFICAR STORAGE)
       ======================================================================== */
    function hasPreviousProgress() {
      try {
        if (typeof EterniaStorage !== "undefined" && typeof EterniaStorage.getState === "function") {
          const st = EterniaStorage.getState();
          if (st) {
            const visited = Array.isArray(st.visitedWorlds) ? st.visitedWorlds.length : 0;
            const stars = Array.isArray(st.discoveredStars) ? st.discoveredStars.length : 0;
            const memories = Array.isArray(st.viewedMemories) ? st.viewedMemories.length : 0;
            const planets = Array.isArray(st.exploredPlanets) ? st.exploredPlanets.length : 0;
            const flowers = Array.isArray(st.discoveredFlowers) ? st.discoveredFlowers.length : 0;
            const mysteries = Array.isArray(st.solvedMysteries) ? st.solvedMysteries.length : 0;
            if (visited + stars + memories + planets + flowers + mysteries > 0) {
              return true;
            }
          }
        }
      } catch (_) {}
      return false;
    }
  
    function cleanupEntryPortal() {
      if (portalAnimId) {
        cancelAnimationFrame(portalAnimId);
        portalAnimId = null;
      }
      if (portalShootingTimer) {
        clearInterval(portalShootingTimer);
        portalShootingTimer = null;
      }
      portalSurge = 0;
    }
  
    /* ========================================================================
       RENDER DEL PORTAL DE BIENVENIDA EN #view-welcome (ORIGINAL CONSERVADO)
       ======================================================================== */
    function renderEntryPortal() {
      cleanupEntryPortal();
  
      const welcomeSection = document.getElementById("view-welcome");
      if (!welcomeSection) return;
  
      const returningUser = hasPreviousProgress();
      const continuityMessage = returningUser
        ? "Tu universo te estaba esperando"
        : "Un universo entero está esperando ser descubierto";
  
      welcomeSection.innerHTML = `
        <div class="eternia-portal-gateway" id="eternia-portal-gateway">
          <canvas id="eternia-entry-canvas" aria-hidden="true"></canvas>
          <div class="portal-ambient-vignette" aria-hidden="true"></div>
  
          <div class="portal-main-stage">
            <div class="celestial-portal-core" id="celestial-portal-core" aria-hidden="true">
              <div class="portal-ring ring-outer"></div>
              <div class="portal-ring ring-middle"></div>
              <div class="portal-ring ring-inner"></div>
              <div class="portal-gateway-arch">
                <div class="portal-inner-nebula"></div>
              </div>
            </div>
  
            <div class="portal-hero-copy">
              <span class="portal-continuity-pill ${returningUser ? "returning" : "first-time"}">
                ${returningUser ? "✧" : "✦"} ${continuityMessage}
              </span>
  
              <h1 id="welcome-title" class="eternia-hero-title" aria-label="ETERNIA">
                <span>E</span><span>T</span><span>E</span><span>R</span><span>N</span><span>I</span><span>A</span>
              </h1>
  
              <p class="eternia-hero-tagline">«Donde cada estrella guarda una historia»</p>
  
              <div class="portal-cta-wrapper">
                <button type="button" class="btn-enter-eternia" id="btn-enter-eternia">
                  <span class="btn-energy-sheen" aria-hidden="true"></span>
                  <span class="btn-enter-label">✦ ENTRAR A ETERNIA ✦</span>
                </button>
              </div>
            </div>
  
            <aside class="portal-worlds-preview" aria-label="Los cinco mundos de Eternia">
              <span class="worlds-preview-caption">Cinco mundos aguardando más allá del portal</span>
              <div class="worlds-preview-orbit">
                ${ETERNIA_WORLDS_PREVIEW.map(
                  (w, idx) => `
                  <div class="world-preview-chip" style="--chip-delay: ${idx * 0.14}s;">
                    <span class="w-chip-icon" aria-hidden="true">${w.icon}</span>
                    <div class="w-chip-info">
                      <strong>${w.name}</strong>
                      <small>${w.tag}</small>
                    </div>
                  </div>
                `
                ).join("")}
              </div>
            </aside>
          </div>
  
          <div class="portal-warp-flash" id="portal-warp-flash" aria-hidden="true"></div>
        </div>
      `;
  
      initEntryCanvasEngine(welcomeSection);
      bindEntryInteractions(welcomeSection);
    }
  
    /* ========================================================================
       MOTOR DE CANVAS DEL PORTAL
       ======================================================================== */
    function initEntryCanvasEngine(container) {
      const gateway = container.querySelector("#eternia-portal-gateway");
      const canvas = container.querySelector("#eternia-entry-canvas");
      if (!gateway || !canvas) return;
      const ctx = canvas.getContext("2d");
  
      const prefersReducedMotion =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  
      function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
      resize();
      window.addEventListener("resize", resize);
  
      const starCount = prefersReducedMotion ? 55 : 145;
      const stars = Array.from({ length: starCount }, (_, i) => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: (i % 4) * 0.45 + 0.5,
        depth: (i % 3) + 1,
        phase: Math.random() * Math.PI * 2,
        speed: 0.012 + Math.random() * 0.022,
        color: ["#FFF5FF", "#A88BFF", "#8DDCFF", "#E8D19B", "#F3A5D5"][i % 5]
      }));
  
      const nebulae = [
        { xPct: 0.25, yPct: 0.32, rPct: 0.48, alpha: 0.24, color: [104, 58, 196] },
        { xPct: 0.76, yPct: 0.36, rPct: 0.44, alpha: 0.2, color: [56, 122, 214] },
        { xPct: 0.5, yPct: 0.52, rPct: 0.38, alpha: 0.16, color: [232, 209, 155] },
        { xPct: 0.5, yPct: 0.78, rPct: 0.46, alpha: 0.17, color: [152, 86, 212] }
      ];
  
      const motes = Array.from({ length: prefersReducedMotion ? 10 : 38 }, (_, i) => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -0.14 - Math.random() * 0.24,
        r: 1.3 + (i % 3) * 0.85,
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? "232, 209, 155" : "168, 139, 255"
      }));
  
      const shootingStars = [];
  
      function spawnShootingStar() {
        if (prefersReducedMotion || shootingStars.length >= 2) return;
        const fromLeft = Math.random() > 0.45;
        shootingStars.push({
          x: fromLeft ? Math.random() * canvas.width * 0.35 : canvas.width * (0.65 + Math.random() * 0.3),
          y: Math.random() * canvas.height * 0.28,
          vx: (fromLeft ? 1 : -1) * (3.2 + Math.random() * 1.4),
          vy: 1.8 + Math.random() * 0.9,
          life: 160
        });
      }
  
      setTimeout(spawnShootingStar, 1400);
      portalShootingTimer = setInterval(() => {
        if (document.body.contains(canvas)) spawnShootingStar();
      }, 6800);
  
      let t = 0;
  
      function loop() {
        if (!document.body.contains(canvas)) {
          window.removeEventListener("resize", resize);
          return;
        }
  
        t += 0.008;
        pointerX += (targetPointerX - pointerX) * 0.06;
        pointerY += (targetPointerY - pointerY) * 0.06;
  
        const w = canvas.width;
        const h = canvas.height;
        const px = prefersReducedMotion ? 0 : (pointerX - 0.5) * 26;
        const py = prefersReducedMotion ? 0 : (pointerY - 0.5) * 20;
  
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.46, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
        bg.addColorStop(0, "#171033");
        bg.addColorStop(0.55, "#0b091e");
        bg.addColorStop(1, "#050510");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
  
        nebulae.forEach((neb, idx) => {
          const nx = w * neb.xPct + Math.cos(t * 0.45 + idx) * 28 - px * 0.3;
          const ny = h * neb.yPct + Math.sin(t * 0.38 + idx) * 20 - py * 0.3;
          const radius = Math.max(w, h) * neb.rPct;
          const alpha = neb.alpha + portalSurge * 0.15 + Math.sin(t + idx) * 0.02;
  
          const g = ctx.createRadialGradient(nx, ny, 10, nx, ny, radius);
          g.addColorStop(0, `rgba(${neb.color[0]}, ${neb.color[1]}, ${neb.color[2]}, ${alpha})`);
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        });
  
        for (const st of stars) {
          st.phase += st.speed;
          const sx = ((st.x - px * (st.depth * 0.25)) % w + w) % w;
          const sy = ((st.y - py * (st.depth * 0.25)) % h + h) % h;
          ctx.fillStyle = st.color;
          ctx.globalAlpha = 0.24 + ((Math.sin(st.phase) + 1) * 0.36);
          ctx.beginPath();
          ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
  
        for (const m of motes) {
          m.phase += 0.025;
          if (portalSurge > 0) {
            m.x += (w * 0.5 - m.x) * (0.04 + portalSurge * 0.06);
            m.y += (h * 0.46 - m.y) * (0.04 + portalSurge * 0.06);
          } else {
            m.x += m.vx + Math.sin(m.phase * 0.5) * 0.1;
            m.y += m.vy;
            if (m.y < -10) m.y = h + 10;
            if (m.x < -10) m.x = w + 10;
            if (m.x > w + 10) m.x = -10;
          }
  
          const glowR = m.r * 3.2;
          const alpha = 0.35 + ((Math.sin(m.phase) + 1) * 0.28);
          const halo = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, glowR);
          halo.addColorStop(0, `rgba(${m.color}, ${alpha})`);
          halo.addColorStop(1, "transparent");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(m.x, m.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
  
        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const ss = shootingStars[i];
          ss.x += ss.vx;
          ss.y += ss.vy;
          ss.life--;
  
          const tail = ctx.createLinearGradient(ss.x, ss.y, ss.x - ss.vx * 11, ss.y - ss.vy * 11);
          tail.addColorStop(0, "rgba(255, 245, 255, 0.92)");
          tail.addColorStop(0.45, "rgba(141, 220, 255, 0.45)");
          tail.addColorStop(1, "transparent");
  
          ctx.strokeStyle = tail;
          ctx.lineCap = "round";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(ss.x, ss.y);
          ctx.lineTo(ss.x - ss.vx * 11, ss.y - ss.vy * 11);
          ctx.stroke();
  
          if (ss.life <= 0 || ss.x < -80 || ss.x > w + 80 || ss.y > h + 80) {
            shootingStars.splice(i, 1);
          }
        }
  
        portalAnimId = requestAnimationFrame(loop);
      }
  
      portalAnimId = requestAnimationFrame(loop);
    }
  
    /* ========================================================================
       INTERACCIONES DEL PORTAL Y TRANSICIÓN HACIA #view-map
       ======================================================================== */
    function bindEntryInteractions(container) {
      const gateway = container.querySelector("#eternia-portal-gateway");
      const portalCore = container.querySelector("#celestial-portal-core");
      const enterBtn = container.querySelector("#btn-enter-eternia");
      const warpFlash = container.querySelector("#portal-warp-flash");
  
      if (gateway) {
        gateway.addEventListener("mousemove", (e) => {
          targetPointerX = e.clientX / Math.max(1, window.innerWidth);
          targetPointerY = e.clientY / Math.max(1, window.innerHeight);
  
          if (portalCore) {
            const rx = (0.5 - targetPointerY) * 10;
            const ry = (targetPointerX - 0.5) * 10;
            portalCore.style.transform = `translate(-50%, -50%) perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
          }
        });
  
        gateway.addEventListener(
          "touchmove",
          (e) => {
            if (e.touches && e.touches[0]) {
              targetPointerX = e.touches[0].clientX / Math.max(1, window.innerWidth);
              targetPointerY = e.touches[0].clientY / Math.max(1, window.innerHeight);
            }
          },
          { passive: true }
        );
      }
  
      if (enterBtn) {
        let entering = false;
        enterBtn.addEventListener("click", (e) => {
          e.preventDefault();
          if (entering) return;
          entering = true;
          portalSurge = 1;
  
          if (gateway) gateway.classList.add("portal-activating");
          if (warpFlash) warpFlash.classList.add("active");
  
          setTimeout(() => {
            cleanupEntryPortal();
            if (typeof EterniaNavigation !== "undefined" && typeof EterniaNavigation.switchView === "function") {
              EterniaNavigation.switchView("map");
            }
            initObservatoryAtmosphere();
            updateProgressUI();
          }, 760);
        });
      }
    }
  
    /* ========================================================================
       ATMÓSFERA INTERACTIVA DEL OBSERVATORIO CELESTIAL (#view-map)
       ======================================================================== */
    function initObservatoryAtmosphere() {
      if (observatoryInitialized) return;
      const starsContainer = document.getElementById("observatory-stars");
      const dustContainer = document.getElementById("observatory-dust");
      if (!starsContainer || !dustContainer) return;
  
      observatoryInitialized = true;
  
      // Estrellas parpadeantes de fondo
      const starFrag = document.createDocumentFragment();
      for (let i = 0; i < 42; i++) {
        const star = document.createElement("span");
        star.className = "obs-twinkle-star";
        const size = (i % 3) + 1.5;
        star.style.width = `${size}px`;
        star.style.height = `${size}px`;
        star.style.left = `${(Math.random() * 98).toFixed(2)}%`;
        star.style.top = `${(Math.random() * 96).toFixed(2)}%`;
        star.style.setProperty("--twinkle-dur", `${(3 + Math.random() * 4).toFixed(2)}s`);
        star.style.setProperty("--twinkle-delay", `${(Math.random() * 4).toFixed(2)}s`);
        starFrag.appendChild(star);
      }
      starsContainer.appendChild(starFrag);
  
      // Partículas doradas ascendentes suaves
      const dustFrag = document.createDocumentFragment();
      for (let i = 0; i < 18; i++) {
        const dust = document.createElement("span");
        dust.className = "obs-dust-particle";
        const size = (i % 3) * 1.5 + 3;
        dust.style.width = `${size}px`;
        dust.style.height = `${size}px`;
        dust.style.left = `${(5 + Math.random() * 90).toFixed(2)}%`;
        dust.style.top = `${(25 + Math.random() * 70).toFixed(2)}%`;
        dust.style.setProperty("--dust-dur", `${(11 + Math.random() * 9).toFixed(2)}s`);
        dust.style.setProperty("--dust-delay", `${(Math.random() * 8).toFixed(2)}s`);
        dustFrag.appendChild(dust);
      }
      dustContainer.appendChild(dustFrag);
  
      // Iluminación reactiva de rutas orbitales al pasar el cursor sobre un mundo
      const worldNodes = document.querySelectorAll(".world-card[data-world]");
      const links = document.querySelectorAll(".star-link-path[data-link]");
  
      worldNodes.forEach((node) => {
        const wId = node.getAttribute("data-world");
        node.addEventListener("mouseenter", () => {
          links.forEach((p) => {
            const linkName = p.getAttribute("data-link") || "";
            p.classList.toggle("active-route", linkName.includes(wId));
          });
        });
        node.addEventListener("mouseleave", () => {
          links.forEach((p) => p.classList.remove("active-route"));
        });
      });
    }
  
    /* ========================================================================
       ACTUALIZACIÓN DE PROGRESO Y ESTADOS DEL OBSERVATORIO
       ======================================================================== */
    function updateProgressUI() {
      if (typeof EterniaStorage === "undefined" || typeof EterniaStorage.getState !== "function") return;
      const state = EterniaStorage.getState() || {};
      const visitedWorlds = Array.isArray(state.visitedWorlds) ? state.visitedWorlds : [];
      const totalWorlds = 5;
      const count = Math.min(totalWorlds, visitedWorlds.length);
      const pending = Math.max(0, totalWorlds - count);
      const pct = Math.round((count / totalWorlds) * 100);
  
      // HUD Superior
      const progressText = document.getElementById("progress-text");
      const progressFill = document.getElementById("progress-bar-fill");
      if (progressText) progressText.textContent = `Has descubierto ${count} de ${totalWorlds} mundos`;
      if (progressFill) progressFill.style.width = `${pct}%`;
  
      // Telemetría del Observatorio Celestial
      const obsDiscovered = document.getElementById("obs-discovered-count");
      const obsPending = document.getElementById("obs-pending-count");
      const obsPercent = document.getElementById("obs-progress-percent");
      const obsFill = document.getElementById("obs-progress-fill");
      const obsProgressbar = document.getElementById("obs-progressbar");
      const obsHint = document.getElementById("obs-telemetry-hint");
  
      if (obsDiscovered) obsDiscovered.textContent = String(count);
      if (obsPending) obsPending.textContent = String(pending);
      if (obsPercent) obsPercent.textContent = `${pct}%`;
      if (obsFill) obsFill.style.width = `${pct}%`;
      if (obsProgressbar) obsProgressbar.setAttribute("aria-valuenow", String(pct));
  
      if (obsHint) {
        if (count === 0) {
          obsHint.textContent = "Selecciona un astro para iniciar tu travesía estelar";
        } else if (count < totalWorlds) {
          obsHint.textContent = `Has iluminado ${count} de ${totalWorlds} constelaciones · Faltan ${pending} por explorar`;
        } else {
          obsHint.textContent = "✦ Constelación completa · La reliquia de la Carta Final ha despertado";
        }
      }
  
      // Estados de los 5 mundos
      ["galaxy", "garden", "memories", "mysteries", "constellations"].forEach((wId) => {
        const badge = document.getElementById(`status-${wId}`);
        const card = document.querySelector(`.world-card[data-world="${wId}"]`);
        const isVisited = visitedWorlds.includes(wId);
        if (badge) badge.textContent = isVisited ? "Descubierto ✦" : "Por descubrir";
        if (card) card.classList.toggle("discovered", isVisited);
      });
  
      // Reliquia Celestial / Carta Final
      const finalSanctuary = document.getElementById("final-relic-sanctuary");
      const relicEyebrow = document.getElementById("relic-status-eyebrow");
      const relicDesc = document.getElementById("relic-description");
      const finalBtn = document.getElementById("btn-open-final-stage");
      const finalBtnLabel = document.getElementById("final-btn-label");
      const allUnlocked = count >= totalWorlds;
  
      if (finalSanctuary) finalSanctuary.classList.toggle("is-unlocked", allUnlocked);
      if (finalBtn) finalBtn.classList.toggle("unlocked", allUnlocked);
  
      if (relicEyebrow) {
        relicEyebrow.textContent = allUnlocked
          ? "✦ Santuario Central · Reliquia Desbloqueada ✦"
          : `Santuario Central · Resonancia ${count}/${totalWorlds}`;
      }
  
      if (relicDesc) {
        relicDesc.textContent = allUnlocked
          ? "Los cinco astros brillan al unísono. El portal hacia tu Carta Final está completamente abierto."
          : "Recorre los cinco mundos para despertar la resonancia completa de esta reliquia celestial.";
      }
  
      if (finalBtnLabel) {
        finalBtnLabel.textContent = allUnlocked
          ? "Abrir Carta Final (Revelada ✨)"
          : `Carta Final (${count}/${totalWorlds} mundos explorados)`;
      }
    }
  
    /* ========================================================================
       MODAL UNIVERSAL (#universal-modal DE INDEX.HTML)
       ======================================================================== */
    function showModal({ title = "", htmlBody = "", actions = [] } = {}) {
      const modal = document.getElementById("universal-modal");
      const titleEl = document.getElementById("modal-title");
      const bodyEl = document.getElementById("modal-body");
      const actionsEl = document.getElementById("modal-actions");
  
      if (!modal || !titleEl || !bodyEl || !actionsEl) return;
  
      titleEl.textContent = title;
      bodyEl.innerHTML = htmlBody;
      actionsEl.innerHTML = "";
  
      const finalActions = actions.length > 0 ? actions : [{ label: "Continuar ✨" }];
      finalActions.forEach((act) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-celestial";
        btn.textContent = act.label || "Continuar";
        btn.addEventListener("click", () => {
          modal.classList.add("hidden");
          if (typeof act.onClick === "function") act.onClick();
        });
        actionsEl.appendChild(btn);
      });
  
      modal.classList.remove("hidden");
    }
  
    /* ========================================================================
       ENLACE DE EVENTOS DEL MAPA, LOS 5 MUNDOS, CARTA FINAL Y HUD
       ======================================================================== */
    function bindUniverseNavigation() {
      // 1. Nodos de los 5 Mundos en #worlds-grid
      document.querySelectorAll(".world-card[data-world]").forEach((card) => {
        const openSelectedWorld = () => {
          const worldId = card.getAttribute("data-world");
          if (worldId && typeof EterniaNavigation !== "undefined" && typeof EterniaNavigation.openWorld === "function") {
            EterniaNavigation.openWorld(worldId);
          }
        };
  
        card.addEventListener("click", openSelectedWorld);
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openSelectedWorld();
          }
        });
      });
  
      // 2. Botón Volver al Observatorio en el HUD (#btn-back-map)
      document.getElementById("btn-back-map")?.addEventListener("click", () => {
        if (typeof EterniaNavigation !== "undefined") {
          EterniaNavigation.switchView("map");
        }
        initObservatoryAtmosphere();
        updateProgressUI();
      });
  
      // 3. Botón Carta Final (#btn-open-final-stage)
      document.getElementById("btn-open-final-stage")?.addEventListener("click", () => {
        if (typeof EterniaNavigation !== "undefined" && typeof EterniaNavigation.openFinalStagePreview === "function") {
          EterniaNavigation.openFinalStagePreview();
        }
      });
  
      // 4. Botón Reiniciar Progreso (#btn-reset)
      document.getElementById("btn-reset")?.addEventListener("click", () => {
        showModal({
          title: "Reiniciar Viaje",
          htmlBody: "<p>¿Deseas reiniciar todo el progreso descubierto en ETERNIA?</p>",
          actions: [
            {
              label: "Sí, reiniciar ↺",
              onClick: () => {
                if (typeof EterniaStorage !== "undefined" && typeof EterniaStorage.resetAll === "function") {
                  EterniaStorage.resetAll();
                } else if (typeof EterniaStorage !== "undefined" && typeof EterniaStorage.reset === "function") {
                  EterniaStorage.reset();
                } else {
                  Object.keys(localStorage)
                    .filter((k) => k.startsWith("eternia_"))
                    .forEach((k) => localStorage.removeItem(k));
                }
                updateProgressUI();
                if (typeof EterniaNavigation !== "undefined") {
                  EterniaNavigation.switchView("welcome");
                }
                renderEntryPortal();
              }
            },
            { label: "Cancelar" }
          ]
        });
      });
  
      // 5. Cerrar Modal Universal (#modal-close)
      const modal = document.getElementById("universal-modal");
      document.getElementById("modal-close")?.addEventListener("click", () => {
        modal?.classList.add("hidden");
      });
      modal?.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.add("hidden");
      });
    }
  
    /* ========================================================================
       INICIALIZACIÓN PRINCIPAL
       ======================================================================== */
    function init() {
      if (typeof EterniaStorage !== "undefined" && typeof EterniaStorage.init === "function") {
        EterniaStorage.init();
      }
  
      renderEntryPortal();
      initObservatoryAtmosphere();
      bindUniverseNavigation();
      updateProgressUI();
    }
  
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  
    return {
      init,
      renderEntryPortal,
      initObservatoryAtmosphere,
      updateProgressUI,
      showModal
    };
  })();