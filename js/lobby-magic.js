/* ==========================================================================
   ETERNIA · LOBBY MAGIC (SOLO DENTRO DEL MAPA DE MUNDOS, NUNCA EN PORTADA)
   ========================================================================== */
   const EterniaLobbyMagic = (() => {
    let timerInterval = null;
    let noteIndex = 0;

    function enhanceEnterButton() {
        const buttons = document.querySelectorAll("button, a");
        for (const btn of buttons) {
          if (btn.id === "btn-lobby-daily-note") continue;
          const text = (btn.textContent || "").trim().toLowerCase();
          if (
            btn.id === "enter-btn" ||
            btn.classList.contains("enter-btn") ||
            text.includes("entrar") ||
            text.includes("explorar universo") ||
            text.includes("comenzar")
          ) {
            if (btn.dataset.eterniaEnhanced === "1") return true;
            btn.dataset.eterniaEnhanced = "1";
    
            const originalLabel = btn.textContent.trim();
            btn.classList.add("eternia-portal-btn");
            btn.innerHTML = `
              <span class="portal-btn-glow" aria-hidden="true"></span>
              <span class="portal-btn-content">
                <span class="portal-star-left">✦</span>
                <span class="portal-btn-text">${originalLabel}</span>
                <span class="portal-star-right">✦</span>
              </span>
            `;
            return true;
          }
        }
        return false;
      }

      function init() {
        mountPanel();
        enhanceEnterButton();
    
        const observer = new MutationObserver(() => {
          const panelReady = mountPanel();
          const btnReady = enhanceEnterButton();
          if (panelReady && btnReady) observer.disconnect();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
  
    function getTimeGreeting(name) {
      const hour = new Date().getHours();
      if (hour >= 5 && hour < 12) return `☀️ Buenos días, ${name} · Que hoy brilles más que nunca`;
      if (hour >= 12 && hour < 19) return `✨ Qué alegría verte esta tarde, ${name}`;
      return `🌙 Bajo las estrellas contigo esta noche, ${name}`;
    }
  
    function calculateElapsed(startDateStr) {
      const start = new Date(startDateStr).getTime();
      const diff = Math.max(0, Date.now() - start);
      return {
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60)
      };
    }
  
    function mountPanel() {
        if (document.querySelector("#eternia-lobby-soul-panel")) return true;
        
    
        // Buscar el contenedor exacto de la portada inicial ("Donde cada estrella guarda una historia" / título ETERNIA)
        let targetAnchor = null;
        const candidates = document.querySelectorAll("h1, p, span, button, a");
        for (const el of candidates) {
          const txt = (el.textContent || "").trim();
          if (
            txt.includes("Donde cada estrella guarda una historia") ||
            
            txt.includes("TU UNIVERSO TE ESTABA ESPERANDO")
          ) {
            // Subir al contenedor directo del contenido central de la portada
            targetAnchor = el.closest("div, section, header") || el.parentElement;
            break;
          }
        }
    
        if (!targetAnchor) return false;
    
        const cfg = typeof ETERNIA_CONFIG !== "undefined" ? ETERNIA_CONFIG : {};
        const recipient = cfg.recipientName || "ti";
        const loveCfg = cfg.loveStats || {};
        const startDate = loveCfg.startDate || "2024-01-01T00:00:00";
        const label = loveCfg.label || "Iluminando mi universo desde hace";
        const notes =
          Array.isArray(loveCfg.dailyNotes) && loveCfg.dailyNotes.length > 0
            ? loveCfg.dailyNotes
            : ["Cada estrella de este universo fue creada pensando en ti."];
    
        noteIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) % notes.length;
    
        const panel = document.createElement("section");
        panel.id = "eternia-lobby-soul-panel";
        panel.className = "lobby-soul-panel lobby-hero-compact is-revealed";
        panel.innerHTML = `
          <div class="lobby-greeting-pill">${getTimeGreeting(recipient)}</div>
          <div class="lobby-love-counter-box">
            <span class="lobby-counter-label">💫 ${label}</span>
            <div class="lobby-counter-grid">
              <div class="l-time-unit"><strong id="lt-days">0</strong><span>Días</span></div>
              <div class="l-time-sep">:</div>
              <div class="l-time-unit"><strong id="lt-hours">00</strong><span>Horas</span></div>
              <div class="l-time-sep">:</div>
              <div class="l-time-unit"><strong id="lt-mins">00</strong><span>Min</span></div>
              <div class="l-time-sep">:</div>
              <div class="l-time-unit"><strong id="lt-secs">00</strong><span>Seg</span></div>
            </div>
          </div>
          <button type="button" class="lobby-daily-scroll" id="btn-lobby-daily-note">
            <p id="lobby-daily-note-text">💌 «${notes[noteIndex]}»</p>
            <small>Toca para leer otro susurro estelar ↻</small>
          </button>
        `;
    
        // Insertarlo justo dentro o debajo del bloque central de la portada inicial
        targetAnchor.appendChild(panel);
    
        const updateClock = () => {
          if (!document.body.contains(panel)) return clearInterval(timerInterval);
          const t = calculateElapsed(startDate);
          panel.querySelector("#lt-days").textContent = String(t.days);
          panel.querySelector("#lt-hours").textContent = String(t.hours).padStart(2, "0");
          panel.querySelector("#lt-mins").textContent = String(t.minutes).padStart(2, "0");
          panel.querySelector("#lt-secs").textContent = String(t.seconds).padStart(2, "0");
        };
    
        updateClock();
        if (timerInterval) clearInterval(timerInterval);
        timerInterval = setInterval(updateClock, 1000);
    
        panel.querySelector("#btn-lobby-daily-note")?.addEventListener("click", () => {
          noteIndex = (noteIndex + 1) % notes.length;
          const textEl = panel.querySelector("#lobby-daily-note-text");
          if (textEl) textEl.textContent = `💌 «${notes[noteIndex]}»`;
        });
    
        return true;
      }
  
    function init() {
      if (!mountPanel()) {
        const observer = new MutationObserver(() => {
          if (mountPanel()) observer.disconnect();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    }
  
    return { init };
  })();
  
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => EterniaLobbyMagic.init());
  } else {
    EterniaLobbyMagic.init();
  }