/* ==========================================================================
   SISTEMA DE NAVEGACIÓN ENTRE VISTAS Y TRANSICIONES CINEMATOGRÁFICAS
   ========================================================================== */
   const EterniaNavigation = (() => {
    const views = {
      welcome: document.getElementById("view-welcome"),
      map: document.getElementById("view-map"),
      stage: document.getElementById("view-world-stage")
    };
  
    const hud = document.getElementById("universe-hud");
    const btnBackMap = document.getElementById("btn-back-map");
    const stageContent = document.getElementById("world-stage-content");
  
    function switchView(targetName) {
      Object.values(views).forEach((el) => {
        if (!el) return;
        el.classList.remove("active-view");
        el.classList.add("hidden-view");
      });
  
      const target = views[targetName];
      if (!target) return;
  
      target.classList.remove("hidden-view");
      void target.offsetWidth;
      target.classList.add("active-view");
  
      if (targetName === "welcome") {
        hud.classList.add("hidden");
      } else {
        hud.classList.remove("hidden");
      }
  
      if (targetName === "stage") {
        btnBackMap.classList.remove("hidden");
      } else {
        btnBackMap.classList.add("hidden");
      }
  
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  
    function enterFromPortal(onComplete) {
      const welcomeView = views.welcome;
      welcomeView.classList.add("portal-expanding");
  
      setTimeout(() => {
        switchView("map");
        welcomeView.classList.remove("portal-expanding");
        if (typeof onComplete === "function") onComplete();
      }, 1150);
    }
  
    function openWorld(worldId) {
      try {
        EterniaStorage.markWorldVisited(worldId);
        EterniaApp.updateProgressUI();
  
        if (worldId === "galaxy" && typeof EterniaGalaxy !== "undefined") {
          EterniaGalaxy.render(stageContent);
          switchView("stage");
          return;
        }
  
        if (worldId === "garden" && typeof EterniaGarden !== "undefined") {
          EterniaGarden.render(stageContent);
          switchView("stage");
          return;
        }
  
        if (worldId === "memories" && typeof EterniaMemories !== "undefined") {
          EterniaMemories.render(stageContent);
          switchView("stage");
          return;
        }
  
        if (worldId === "mysteries" && typeof EterniaMysteries !== "undefined") {
          EterniaMysteries.render(stageContent);
          switchView("stage");
          return;
        }
  
        if (worldId === "constellations" && typeof EterniaConstellations !== "undefined") {
          EterniaConstellations.render(stageContent);
          switchView("stage");
          return;
        }
  
        switchView("stage");
      } catch (err) {
        console.error("Error al abrir el mundo:", err);
        stageContent.innerHTML = `
          <div class="modal-glass" style="margin: 2rem auto; max-width: 560px; border-color: #ff6b8b;">
            <h3 class="modal-title">Aviso de Diagnóstico</h3>
            <p style="margin-bottom: 1.5rem;">${err.message}</p>
            <button class="btn-celestial" onclick="EterniaNavigation.switchView('map')">
              Volver al Mapa
            </button>
          </div>
        `;
        switchView("stage");
      }
    }
  
    function openFinalStagePreview() {
      if (typeof EterniaFinalLetter !== "undefined") {
        EterniaFinalLetter.render(stageContent);
        switchView("stage");
      }
    }
  
    return {
      switchView,
      enterFromPortal,
      openWorld,
      openFinalStagePreview
    };
  })();
  