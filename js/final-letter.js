/* ==========================================================================
   MÓDULO 08: LA CARTA FINAL — ESCENA EMOCIONAL Y SORPRESA DESBLOQUEABLE
   ========================================================================== */
   const EterniaFinalLetter = (() => {
    function render(container) {
      const config = ETERNIA_CONFIG.finalLetter;
      const state = EterniaStorage.getState();
      const visitedCount = (state.visitedWorlds || []).length;
      const allWorldsVisited = visitedCount >= 5;
      const alreadyOpened = Boolean(state.finalLetterUnlocked);
      const recipient = ETERNIA_CONFIG.recipientName || "ti";
  
      container.innerHTML = `
        <div class="world-header">
          <span class="world-tag">Módulo 08 · Corazón de ETERNIA</span>
          <h2 class="section-title">${config.title}</h2>
          <p class="section-subtitle">
            ${allWorldsVisited
              ? config.unlockedSubtitle
              : `Has explorado ${visitedCount} de 5 mundos. Puedes abrir esta carta ahora o terminar de recorrer el universo primero.`}
          </p>
        </div>
  
        <div class="final-stage-wrapper">
          <!-- Escena del Sobre Cerrado -->
          <div class="envelope-scene ${alreadyOpened ? "hidden" : ""}" id="envelope-scene">
            <div class="envelope-aura" aria-hidden="true"></div>
  
            <button
              type="button"
              class="celestial-envelope"
              id="btn-open-envelope"
              aria-label="Abrir el sobre de la carta final"
            >
              <div class="envelope-flap" aria-hidden="true"></div>
              <div class="envelope-pocket" aria-hidden="true"></div>
              <div class="wax-seal" aria-hidden="true">
                <span>✦</span>
              </div>
              <span class="envelope-label">Para ${recipient} · Toca el sello para abrir</span>
            </button>
          </div>
  
          <!-- Carta Desplegada -->
          <article
            class="final-parchment ${alreadyOpened ? "revealed" : "hidden"}"
            id="final-parchment"
            aria-live="polite"
          >
            <div class="parchment-ornament" aria-hidden="true">✦ ✧ ✦</div>
            <p class="letter-salutation">${config.salutation.replace("{name}", recipient)}</p>
  
            <div class="letter-paragraphs" id="letter-paragraphs">
              ${config.paragraphs.map((text, index) => `
                <p class="letter-line" style="--line-delay: ${(index * 0.65 + 0.3).toFixed(2)}s;">
                  ${text}
                </p>
              `).join("")}
            </div>
  
            <div class="letter-signature" style="--line-delay: ${(config.paragraphs.length * 0.65 + 0.5).toFixed(2)}s;">
              <p class="closing-phrase">${config.closing}</p>
              <p class="sender-name">${config.senderName}</p>
            </div>
  
            <div class="final-save-area" style="--line-delay: ${(config.paragraphs.length * 0.65 + 0.9).toFixed(2)}s;">
              <button type="button" class="btn-save-universe" id="btn-save-universe">
                <span>✨ ${config.saveButtonText}</span>
              </button>
              <p class="saved-confirmation ${state.universeSaved ? "" : "hidden"}" id="saved-confirmation">
                ✦ Guardado en tu constelación personal · Este universo siempre estará aquí para ti.
              </p>
            </div>
          </article>
        </div>
  
        <div style="text-align: center; margin-top: 2.5rem;">
          <button type="button" class="btn-celestial" onclick="EterniaNavigation.switchView('map')">
            ✦ Volver al Mapa del Universo
          </button>
        </div>
      `;
  
      bindFinalEvents(container);
    }
  
    function bindFinalEvents(container) {
      const openBtn = container.querySelector("#btn-open-envelope");
      const envelopeScene = container.querySelector("#envelope-scene");
      const parchment = container.querySelector("#final-parchment");
      const saveBtn = container.querySelector("#btn-save-universe");
  
      if (openBtn && envelopeScene && parchment) {
        openBtn.addEventListener("click", () => {
          openBtn.classList.add("opening");
          EterniaStorage.unlockFinalLetter();
          EterniaApp.updateProgressUI();
  
          setTimeout(() => {
            envelopeScene.classList.add("hidden");
            parchment.classList.remove("hidden");
            void parchment.offsetWidth;
            parchment.classList.add("revealed", "animate-lines");
          }, 900);
        });
      }
  
      if (saveBtn) {
        saveBtn.addEventListener("click", () => {
          EterniaStorage.markUniverseSaved();
          const confirmMsg = container.querySelector("#saved-confirmation");
          if (confirmMsg) confirmMsg.classList.remove("hidden");
  
          triggerStarlightCelebration();
  
          EterniaApp.showModal({
            title: "✨ Universo Guardado",
            htmlBody: `
              <p style="font-family: var(--font-display); font-size: 1.38rem; font-style: italic; line-height: 1.55; color: var(--color-white); margin-bottom: 1rem;">
                "${ETERNIA_CONFIG.finalLetter.savedModalMessage}"
              </p>
              <p style="font-size: 0.85rem; color: var(--color-gold);">
                ✦ Puedes volver a recorrer ETERNIA cada vez que quieras recordar lo especial que eres.
              </p>
            `,
            actions: [
              {
                label: "Contemplar las estrellas"
              }
            ]
          });
        });
      }
    }
  
    /* Lluvia sutil de destellos luminosos al guardar el universo */
    function triggerStarlightCelebration() {
      const burstContainer = document.createElement("div");
      burstContainer.className = "starlight-burst-layer";
      burstContainer.setAttribute("aria-hidden", "true");
  
      for (let i = 0; i < 28; i++) {
        const spark = document.createElement("span");
        spark.className = "celebration-spark";
        spark.textContent = i % 2 === 0 ? "✦" : "✧";
        spark.style.left = `${Math.random() * 100}%`;
        spark.style.animationDelay = `${(Math.random() * 1.2).toFixed(2)}s`;
        spark.style.fontSize = `${(0.8 + Math.random() * 1.1).toFixed(2)}rem`;
        burstContainer.appendChild(spark);
      }
  
      document.body.appendChild(burstContainer);
      setTimeout(() => {
        burstContainer.remove();
      }, 4200);
    }
  
    return {
      render
    };
  })();
  