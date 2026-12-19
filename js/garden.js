/* ==========================================================================
MÓDULO JARDÍN ETERNO — JARDÍN DE LOS SENTIMIENTOS (ETERNIA)
Experiencia interactiva y dinámica:
- 4 Momentos del día (Amanecer, Día, Atardecer, Noche) automáticos o manuales
- 6 Flores principales con personalidades, historias y aperturas únicas
- Lago de los Deseos con ondas interactivas y flores flotantes guardadas
- Mariposas interactivas que reaccionan al cursor y revelan secretos
- Libro Botánico con registro de descubrimientos y fecha
- Jardín Secreto desbloqueable + Rosa de los Deseos 2.0 en 5 etapas
- Persistencia integrada con EterniaStorage y ETERNIA_CONFIG
========================================================================== */
const EterniaGarden = (() => {
let animId = null;
let dayCycleTimer = null;

const GARDEN_STORAGE_KEY = "eternia_eternal_garden_v2";
const DAY_MODES = ["amanecer", "dia", "atardecer", "noche"];

// Estado persistente del jardín
let stateData = {
 discoveredFlowers: {}, // { flowerId: { date: "DD/MM/YYYY" } }
 foundButterflies: [],
 lakeWishes: [], // [{ id, text, date, xPct, yPct, color }]
 secretGardenUnlocked: false,
 wishRose: null, // { colorName, colorHex, glowHex, wishText, plantedDate }
 dayMode: "atardecer",
 autoDayCycle: false
};

// Estado visual efímero
let inSecretGarden = false;
let pointerX = 0.5;
let pointerY = 0.5;
let lakeRipples = [];
let ambientParticles = [];
let butterflies = [];
let rosePlantStep = 1; // 1: Color, 2: Mensaje, 3: Plantar, 4: Creciendo, 5: Florecida
let draftRoseColor = null;
let draftRoseText = "";

// Definición de las 6 Flores Principales + 2 Flores del Jardín Secreto
function getFlowersCatalog() {
 const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.garden) || {};
 const customFlowers = Array.isArray(cfg.flowers) ? cfg.flowers : [];
 const recipient = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.recipientName) || "ti";

 return [
   {
     id: "fl-rosa-rosada",
     name: customFlowers[0]?.name || "Rosa de Aurora",
     species: "Rosa Rosada",
     feeling: "Admiración",
     color: "#F3A5D5",
     coreColor: "#ffe3f4",
     glow: "rgba(243, 165, 213, 0.85)",
     animType: "bloom-swirl",
     xPct: 16,
     yPct: 58,
     secretOnly: false,
     story: "Nació con el primer rayo de luz al ver la nobleza con la que miras el mundo.",
     message:
       customFlowers[0]?.message ||
       `Admiro profundamente tu autenticidad, ${recipient}, y esa forma tan bonita en la que iluminas cada lugar al que llegas sin siquiera intentarlo.`
   },
   {
     id: "fl-azul",
     name: customFlowers[1]?.name || "Campanilla Celeste",
     species: "Flor Azul",
     feeling: "Tranquilidad",
     color: "#8DDCFF",
     coreColor: "#e6f8ff",
     glow: "rgba(141, 220, 255, 0.85)",
     animType: "bloom-wave",
     xPct: 31,
     yPct: 48,
     secretOnly: false,
     story: "Crece junto a la brisa serena del lago, guardando la calma de las conversaciones sinceras.",
     message:
       customFlowers[1]?.message ||
       "Contigo hasta el silencio se siente ligero y seguro; eres como un refugio de paz en medio del ruido."
   },
   {
     id: "fl-dorada",
     name: customFlowers[2]?.name || "Girasol de Luz",
     species: "Flor Dorada",
     feeling: "Alegría",
     color: "#E8D19B",
     coreColor: "#fff9e6",
     glow: "rgba(232, 209, 155, 0.9)",
     animType: "bloom-radiance",
     xPct: 49,
     yPct: 44,
     secretOnly: false,
     story: "Florece cada vez que una sonrisa tuya transforma un día común en un recuerdo inolvidable.",
     message:
       customFlowers[2]?.message ||
       "Tu alegría tiene el poder de contagiar entusiasmo y devolverle el color a cualquier instante."
   },
   {
     id: "fl-violeta",
     name: customFlowers[3]?.name || "Orquídea Nocturna",
     species: "Flor Violeta",
     feeling: "Sueños",
     color: "#A88BFF",
     coreColor: "#f0eaff",
     glow: "rgba(168, 139, 255, 0.85)",
     animType: "bloom-float",
     xPct: 68,
     yPct: 50,
     secretOnly: false,
     story: "Sus pétalos guardan todos los anhelos que aún están por cumplirse en tu camino.",
     message:
       customFlowers[3]?.message ||
       `Que nunca dejes de soñar en grande, ${recipient}; tienes toda la fuerza y la magia para alcanzar cada meta que te propongas.`
   },
   {
     id: "fl-rosa-blanca",
     name: customFlowers[4]?.name || "Rosa de Cristal",
     species: "Rosa Blanca",
     feeling: "Sinceridad",
     color: "#FFF5FF",
     coreColor: "#E8D19B",
     glow: "rgba(255, 245, 255, 0.9)",
     animType: "bloom-purity",
     xPct: 83,
     yPct: 59,
     secretOnly: false,
     story: "Representa la transparencia de los sentimientos que no necesitan adornos para ser verdaderos.",
     message:
       customFlowers[4]?.message ||
       "Lo más valioso que existe es poder ser uno mismo sin miedo, y contigo todo fluye de la manera más genuina."
   },
   {
     id: "fl-roja",
     name: customFlowers[5]?.name || "Camelias del Corazón",
     species: "Flor Roja",
     feeling: "Cariño",
     color: "#ff6b8b",
     coreColor: "#ffd6df",
     glow: "rgba(255, 107, 139, 0.85)",
     animType: "bloom-pulse",
     xPct: 24,
     yPct: 77,
     secretOnly: false,
     story: "Latido vivo del jardín que recuerda cuánto se valora tu presencia.",
     message:
       customFlowers[5]?.message ||
       `Este jardín entero existe para recordarte lo mucho que te aprecio y lo especial que eres en mi vida, ${recipient}.`
   },
   // Flores exclusivas del Jardín Secreto
   {
     id: "fl-secret-lotus",
     name: "Loto de Eternia",
     species: "Flor Celestial",
     feeling: "Plenitud",
     color: "#F3A5D5",
     coreColor: "#E8D19B",
     glow: "rgba(232, 209, 155, 0.95)",
     animType: "bloom-radiance",
     xPct: 34,
     yPct: 58,
     secretOnly: true,
     story: "Solo abre sus pétalos a quienes exploran con el corazón abierto.",
     message:
       "Has llegado al rincón más íntimo del jardín. Gracias por dedicar tu tiempo a descubrir cada detalle creado para ti."
   },
   {
     id: "fl-secret-starflower",
     name: "Estrella de Luna",
     species: "Flor Astral",
     feeling: "Eternidad",
     color: "#8DDCFF",
     coreColor: "#FFF5FF",
     glow: "rgba(141, 220, 255, 0.95)",
     animType: "bloom-swirl",
     xPct: 66,
     yPct: 56,
     secretOnly: true,
     story: "Une la tierra del jardín con el brillo de las estrellas de ETERNIA.",
     message:
       `Dondequiera que vayas, ${recipient}, lleva siempre contigo la certeza de que eres alguien verdaderamente extraordinaria.`
   }
 ];
}

const ROSE_COLOR_OPTIONS = [
 { name: "Rosa Pastel", hex: "#F3A5D5", glow: "rgba(243, 165, 213, 0.85)" },
 { name: "Lavanda Mágica", hex: "#A88BFF", glow: "rgba(168, 139, 255, 0.85)" },
 { name: "Celeste Cristal", hex: "#8DDCFF", glow: "rgba(141, 220, 255, 0.85)" },
 { name: "Dorada Eterna", hex: "#E8D19B", glow: "rgba(232, 209, 155, 0.9)" },
 { name: "Carmesí Vivo", hex: "#ff6b8b", glow: "rgba(255, 107, 139, 0.85)" }
];

const BUTTERFLY_SPECS = [
 {
   id: "bf-1",
   name: "Mariposa Aurora",
   color: "#F3A5D5",
   role: "whisper",
   secretText: "🦋 Susurro de Aurora: «Cada paso tuyo deja una estela de luz donde antes solo había calma.»"
 },
 {
   id: "bf-2",
   name: "Mariposa Zafiro",
   color: "#8DDCFF",
   role: "guide",
   targetFlowerId: "fl-azul",
   secretText: "🦋 Mariposa Zafiro te guía hacia la Campanilla Celeste junto al lago..."
 },
 {
   id: "bf-3",
   name: "Mariposa Ámbar",
   color: "#E8D19B",
   role: "whisper",
   secretText: "🦋 Susurro Ámbar: «El Lago de los Deseos escucha cada sueño que escribes con sinceridad.»"
 },
 {
   id: "bf-4",
   name: "Mariposa Amatista",
   color: "#A88BFF",
   role: "guide",
   targetFlowerId: "fl-violeta",
   secretText: "🦋 Mariposa Amatista revolotea sobre la Orquídea Nocturna de los Sueños..."
 }
];

/* ========================================================================
  PERSISTENCIA EN LOCALSTORAGE + SINCRONIZACIÓN CON ETERNIASTORAGE
  ======================================================================== */
function loadGardenState() {
 try {
   const raw = localStorage.getItem(GARDEN_STORAGE_KEY);
   if (raw) {
     const parsed = JSON.parse(raw);
     stateData = {
       discoveredFlowers: parsed.discoveredFlowers || {},
       foundButterflies: Array.isArray(parsed.foundButterflies) ? parsed.foundButterflies : [],
       lakeWishes: Array.isArray(parsed.lakeWishes) ? parsed.lakeWishes : [],
       secretGardenUnlocked: Boolean(parsed.secretGardenUnlocked),
       wishRose: parsed.wishRose || null,
       dayMode: DAY_MODES.includes(parsed.dayMode) ? parsed.dayMode : "atardecer",
       autoDayCycle: Boolean(parsed.autoDayCycle)
     };
   }
 } catch (_) {
   // Mantener estado inicial
 }
}

function saveGardenState() {
 try {
   localStorage.setItem(GARDEN_STORAGE_KEY, JSON.stringify(stateData));
 } catch (_) {
   // Ignorar si almacenamiento está restringido
 }
}

function syncWithEterniaStorage(flowerId, isWishRoseCompleted = false) {
 if (typeof EterniaStorage === "undefined") return;
 if (flowerId && typeof EterniaStorage.markFlowerBloomed === "function") {
   EterniaStorage.markFlowerBloomed(flowerId);
 }
 if (isWishRoseCompleted && typeof EterniaStorage.completeWishRose === "function") {
   EterniaStorage.completeWishRose(stateData.wishRose?.wishText || "Deseo Eterno");
 }
 if (typeof EterniaApp !== "undefined" && typeof EterniaApp.updateProgressUI === "function") {
   EterniaApp.updateProgressUI();
 }
}

function formatTodayDate() {
 const d = new Date();
 return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
}

/* ========================================================================
  LIMPIEZA DE RECURSOS
  ======================================================================== */
function cleanup() {
 if (animId) {
   cancelAnimationFrame(animId);
   animId = null;
 }
 if (dayCycleTimer) {
   clearInterval(dayCycleTimer);
   dayCycleTimer = null;
 }
}

/* ========================================================================
  RENDER PRINCIPAL DE JARDÍN ETERNO
  ======================================================================== */
function render(container) {
 cleanup();
 loadGardenState();
 inSecretGarden = false;
 rosePlantStep = stateData.wishRose ? 5 : 1;

 renderGardenWorld(container);
}

function renderGardenWorld(container) {
 cleanup();

 const cfg = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.garden) || {};
 const recipient = (typeof ETERNIA_CONFIG !== "undefined" && ETERNIA_CONFIG.recipientName) || "ti";
 const worldTitle = cfg.title || "JARDÍN ETERNO";
 const allFlowers = getFlowersCatalog();
 const visibleFlowers = allFlowers.filter((f) => (inSecretGarden ? f.secretOnly : !f.secretOnly));

 const activeDayTheme = inSecretGarden ? "noche" : stateData.dayMode;

 container.innerHTML = `
   <div class="world-header">
     <span class="world-tag">${inSecretGarden ? "Rincón Oculto · Santuario Interior" : `Mundo 02 · Jardín de los Sentimientos de ${recipient}`}</span>
     <h2 class="section-title">${worldTitle}</h2>
     <p class="section-subtitle">
       ${inSecretGarden
         ? "Has cruzado el umbral oculto. Aquí florecen los sentimientos más profundos de ETERNIA."
         : "Explora cada flor con personalidad propia, pide deseos en el lago, sigue a las mariposas y cultiva tu Rosa de los Deseos."}
     </p>
   </div>

   <!-- BARRA DISCRETA DE AMBIENTES, LIBRO BOTÁNICO Y PROGRESO -->
   <div class="garden-top-toolbar">
     <div class="day-cycle-selector" role="group" aria-label="Momentos del día">
       ${[
         { id: "amanecer", icon: "🌅", label: "Amanecer" },
         { id: "dia", icon: "☀️", label: "Día" },
         { id: "atardecer", icon: "🌇", label: "Atardecer" },
         { id: "noche", icon: "🌙", label: "Noche" }
       ]
         .map(
           (m) => `
           <button
             type="button"
             class="day-mode-btn ${activeDayTheme === m.id ? "active" : ""}"
             data-set-day="${m.id}"
             ${inSecretGarden ? "disabled" : ""}
           >
             ${m.icon} <span>${m.label}</span>
           </button>
         `
         )
         .join("")}
       <button
         type="button"
         class="day-mode-btn auto-btn ${stateData.autoDayCycle ? "active" : ""}"
         id="btn-toggle-auto-day"
         title="Cambio automático de ambiente"
         ${inSecretGarden ? "disabled" : ""}
       >
         🔄 Auto
       </button>
     </div>

     <div class="garden-tools-cluster">
       <button type="button" class="garden-tool-btn" id="btn-open-botanical-book">
         📖 Libro Botánico (<span id="book-count-badge">${Object.keys(stateData.discoveredFlowers).length}/${allFlowers.length}</span>)
       </button>
       <button type="button" class="garden-tool-btn" id="btn-open-wishes-log">
         💧 Deseos del Lago (<span id="wishes-count-badge">${stateData.lakeWishes.length}</span>)
       </button>
       <button type="button" class="garden-tool-btn gold-tool" id="btn-open-wish-rose">
         🌹 ${stateData.wishRose ? "Tu Rosa de los Deseos" : "Plantar Rosa de los Deseos"}
       </button>
     </div>
   </div>

   <!-- INDICADOR DE EXPLORACIÓN DEL JARDÍN -->
   <div class="garden-progress-panel">
     <div class="garden-metrics-row">
       <span class="g-metric">🌿 Explorado: <strong id="g-pct">0%</strong></span>
       <span class="g-metric">🌸 Flores: <strong id="g-flowers">0/${allFlowers.length}</strong></span>
       <span class="g-metric">🦋 Mariposas: <strong id="g-butterflies">0/${BUTTERFLY_SPECS.length}</strong></span>
       <span class="g-metric">💧 Deseos: <strong id="g-wishes">${stateData.lakeWishes.length}</strong></span>
       <span class="g-metric">🔐 Jardín Secreto: <strong id="g-secret-status">${stateData.secretGardenUnlocked ? "Desbloqueado" : "Oculto"}</strong></span>
       <span class="g-metric">🌹 Rosa Deseos: <strong id="g-rose-status">${stateData.wishRose ? "Florecida" : "Pendiente"}</strong></span>
     </div>
     <div class="score-progress-track">
       <div class="score-progress-fill" id="g-progress-bar" style="width: 0%;"></div>
     </div>
   </div>

   <!-- ESCENARIO VIVO DEL JARDÍN -->
   <div class="eternal-garden-stage theme-${activeDayTheme} ${inSecretGarden ? "secret-realm" : ""}" id="eternal-garden-stage">
     <!-- Canvas de Cielo, Sol/Luna, Luciérnagas, Pétalos y Ondas -->
     <canvas id="garden-atmosphere-canvas"></canvas>

     <!-- Siluetas Parallax de Colinas, Árboles y Vegetación -->
     <div class="garden-scenery-layer" id="garden-scenery-layer" aria-hidden="true">
       <div class="garden-hill hill-back"></div>
       <div class="garden-hill hill-mid"></div>
       <div class="garden-meadow-base"></div>
       <div class="garden-tree tree-left">🌳</div>
       <div class="garden-tree tree-right">🌿</div>
     </div>

     <!-- LAGO DE LOS DESEOS INTERACTIVO (en el jardín principal) -->
     ${
       !inSecretGarden
         ? `
       <div class="lake-of-wishes-zone" id="lake-of-wishes-zone" role="button" tabindex="0" aria-label="Lago de los Deseos: toca para crear ondas o depositar un deseo">
         <div class="lake-shimmer-surface"></div>
         <div class="lake-floating-lotuses" id="lake-floating-lotuses">
           ${stateData.lakeWishes
             .map(
               (w) => `
             <span
               class="floating-wish-lotus"
               style="left: ${w.xPct}%; top: ${w.yPct}%; --lotus-color: ${w.color || "#F3A5D5"};"
               title="Deseo: ${w.text}"
             >🪷</span>
           `
             )
             .join("")}
         </div>
         <span class="lake-badge-label">💧 Lago de los Deseos · Toca para pedir un deseo</span>
       </div>
     `
         : ""
     }

     <!-- PARCELA DE LA ROSA DE LOS DESEOS PERSONALIZADA -->
     ${
       !inSecretGarden
         ? `
       <button
         type="button"
         class="wish-rose-spot ${stateData.wishRose ? "bloomed" : "seed-bed"}"
         id="garden-wish-rose-spot"
         style="left: 50%; top: 76%; --rose-c: ${stateData.wishRose?.colorHex || "#F3A5D5"}; --rose-g: ${stateData.wishRose?.glowHex || "rgba(243,165,213,0.7)"};"
         aria-label="Rosa de los Deseos"
       >
         <span class="rose-spot-aura"></span>
         <span class="rose-spot-icon">${stateData.wishRose ? "🌹" : "🌱"}</span>
         <span class="rose-spot-tag">${stateData.wishRose ? "Tu Rosa Eterna" : "Plantar Deseo"}</span>
       </button>
     `
         : ""
     }

     <!-- PORTAL / SENDERO AL JARDÍN SECRETO -->
     ${
       !inSecretGarden
         ? `
       <button
         type="button"
         class="secret-garden-gate ${stateData.secretGardenUnlocked ? "unlocked" : "locked"}"
         id="btn-secret-garden-gate"
         style="left: 88%; top: 36%;"
         aria-label="${stateData.secretGardenUnlocked ? "Entrar al Jardín Secreto" : "Jardín Secreto Bloqueado"}"
       >
         <span class="gate-petal-trail" aria-hidden="true"></span>
         <span class="gate-arch-icon">${stateData.secretGardenUnlocked ? "🌸✨" : "🔒"}</span>
         <span class="gate-label">${stateData.secretGardenUnlocked ? "Jardín Secreto" : "Sendero Oculto"}</span>
       </button>
     `
         : `
       <button
         type="button"
         class="secret-garden-gate unlocked return-gate"
         id="btn-return-main-garden"
         style="left: 50%; top: 82%;"
       >
         <span class="gate-arch-icon">🌿</span>
         <span class="gate-label">Regresar al Jardín Principal</span>
       </button>
     `
     }

     <!-- FLORES CON PERSONALIDAD PROPIA -->
     <div class="garden-flowers-layer">
       ${visibleFlowers
         .map((fl) => {
           const isDiscovered = Boolean(stateData.discoveredFlowers[fl.id]);
           return `
             <button
               type="button"
               class="sentient-flower-node ${fl.animType} ${isDiscovered ? "discovered" : ""}"
               data-flower-id="${fl.id}"
               style="
                 left: ${fl.xPct}%;
                 top: ${fl.yPct}%;
                 --fl-color: ${fl.color};
                 --fl-core: ${fl.coreColor};
                 --fl-glow: ${fl.glow};
               "
               aria-label="${fl.name} (${fl.feeling})"
             >
               <span class="flower-aura" aria-hidden="true"></span>
               <span class="flower-corolla" aria-hidden="true">
                 <span class="petal p1"></span>
                 <span class="petal p2"></span>
                 <span class="petal p3"></span>
                 <span class="petal p4"></span>
                 <span class="petal p5"></span>
                 <span class="flower-pistil"></span>
               </span>
               <span class="flower-stem" aria-hidden="true"></span>
               <span class="flower-name-tag">
                 ${isDiscovered ? "✦ " : ""}${fl.name}
               </span>
             </button>
           `;
         })
         .join("")}
     </div>

     <!-- MARIPOSAS INTERACTIVAS VIVAS -->
     <div class="garden-butterflies-layer" id="garden-butterflies-layer">
       ${BUTTERFLY_SPECS.map(
         (bf) => `
         <button
           type="button"
           class="living-butterfly-btn ${stateData.foundButterflies.includes(bf.id) ? "befriended" : ""}"
           data-butterfly-id="${bf.id}"
           style="--bf-color: ${bf.color};"
           aria-label="${bf.name}"
         >
           <span class="bf-wing left"></span>
           <span class="bf-body"></span>
           <span class="bf-wing right"></span>
         </button>
       `
       ).join("")}
     </div>

     <!-- Notificación flotante del jardín -->
     <div class="garden-whisper-toast" id="garden-whisper-toast" aria-live="polite"></div>

     <!-- Ventana Modal Interna del Jardín (Flores, Lago, Libro Botánico, Rosa 2.0) -->
     <div class="garden-modal-backdrop hidden" id="garden-modal-backdrop">
       <div class="garden-modal-card" id="garden-modal-card"></div>
     </div>
   </div>

   <div style="text-align: center; margin-top: 2rem;">
     <button type="button" class="btn-celestial" id="btn-garden-exit-map">
       ✦ Volver al Mapa del Universo
     </button>
   </div>
 `;

 initGardenAtmosphereEngine(container);
 initLivingButterflies(container, visibleFlowers);
 updateGardenProgressUI(container);
 bindGardenInteractions(container, allFlowers);
 setupAutoDayCycleIfNeeded(container);
}

/* ========================================================================
  MOTOR VISUAL ATMOSFÉRICO EN CANVAS (LUCIÉRNAGAS, PÉTALOS, ONDAS DE LAGO)
  ======================================================================== */
function initGardenAtmosphereEngine(container) {
 const stage = container.querySelector("#eternal-garden-stage");
 const canvas = container.querySelector("#garden-atmosphere-canvas");
 if (!stage || !canvas) return;
 const ctx = canvas.getContext("2d");

 const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

 function resize() {
   const rect = stage.getBoundingClientRect();
   canvas.width = Math.max(320, Math.floor(rect.width));
   canvas.height = Math.max(480, Math.floor(rect.height));
 }
 resize();

 const particleCount = prefersReducedMotion ? 16 : 48;
 ambientParticles = Array.from({ length: particleCount }, (_, i) => ({
   x: Math.random() * canvas.width,
   y: Math.random() * canvas.height,
   r: 1.5 + Math.random() * 2.5,
   vx: (Math.random() - 0.5) * 0.65,
   vy: 0.25 + Math.random() * 0.55,
   phase: Math.random() * Math.PI * 2,
   isFirefly: i % 2 === 0
 }));

 lakeRipples = [];
 let tick = 0;

 function frame() {
   if (!document.body.contains(canvas)) {
     cleanup();
     return;
   }

   tick += 0.018;
   const w = canvas.width;
   const h = canvas.height;
   const mode = inSecretGarden ? "noche" : stateData.dayMode;

   ctx.clearRect(0, 0, w, h);

   // Cuerpo celeste (Sol suave o Luna luminosa)
   if (mode === "noche") {
     // Estrellas nocturnas
     for (let i = 0; i < 45; i++) {
       const sx = (i * 173) % w;
       const sy = (i * 79) % (h * 0.45);
       ctx.fillStyle = "#FFF5FF";
       ctx.globalAlpha = 0.25 + ((Math.sin(tick * 2 + i) + 1) * 0.35);
       ctx.beginPath();
       ctx.arc(sx, sy, (i % 2) + 0.8, 0, Math.PI * 2);
       ctx.fill();
     }
     ctx.globalAlpha = 1;

     // Luna luminosa
     const moonGrad = ctx.createRadialGradient(w * 0.82, h * 0.18, 6, w * 0.82, h * 0.18, 65);
     moonGrad.addColorStop(0, "#FFF5FF");
     moonGrad.addColorStop(0.35, "rgba(232, 209, 155, 0.55)");
     moonGrad.addColorStop(1, "transparent");
     ctx.fillStyle = moonGrad;
     ctx.beginPath();
     ctx.arc(w * 0.82, h * 0.18, 65, 0, Math.PI * 2);
     ctx.fill();
   } else if (mode === "amanecer" || mode === "atardecer") {
     const sunY = mode === "amanecer" ? h * 0.26 : h * 0.32;
     const sunGrad = ctx.createRadialGradient(w * 0.5, sunY, 10, w * 0.5, sunY, 130);
     sunGrad.addColorStop(0, "rgba(255, 245, 255, 0.7)");
     sunGrad.addColorStop(0.4, "rgba(243, 165, 213, 0.32)");
     sunGrad.addColorStop(1, "transparent");
     ctx.fillStyle = sunGrad;
     ctx.beginPath();
     ctx.arc(w * 0.5, sunY, 130, 0, Math.PI * 2);
     ctx.fill();
   }

   // Partículas: Luciérnagas en noche/atardecer, pétalos flotantes de día/amanecer
   for (const p of ambientParticles) {
     if (!prefersReducedMotion) {
       p.x += p.vx + Math.sin(tick + p.phase) * 0.35;
       p.y += mode === "noche" ? Math.cos(tick + p.phase) * 0.35 : p.vy;
       if (p.y > h) p.y = -10;
       if (p.y < -10) p.y = h;
       if (p.x > w) p.x = 0;
       if (p.x < 0) p.x = w;
     }

     if (mode === "noche" || inSecretGarden) {
       // Luciérnagas doradas y celestes
       const alpha = 0.35 + ((Math.sin(tick * 3 + p.phase) + 1) * 0.32);
       ctx.fillStyle = p.isFirefly ? "#E8D19B" : "#8DDCFF";
       ctx.shadowColor = p.isFirefly ? "#E8D19B" : "#8DDCFF";
       ctx.shadowBlur = 10;
       ctx.globalAlpha = alpha;
       ctx.beginPath();
       ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
       ctx.fill();
       ctx.shadowBlur = 0;
     } else {
       // Pétalos flotantes rosados y lavanda
       ctx.save();
       ctx.translate(p.x, p.y);
       ctx.rotate(tick + p.phase);
       ctx.fillStyle = p.isFirefly ? "rgba(243, 165, 213, 0.65)" : "rgba(255, 245, 255, 0.55)";
       ctx.beginPath();
       ctx.ellipse(0, 0, p.r * 1.8, p.r * 0.9, 0, 0, Math.PI * 2);
       ctx.fill();
       ctx.restore();
     }
   }
   ctx.globalAlpha = 1;

   // Ondas luminosas sobre el Lago de los Deseos
   for (let i = lakeRipples.length - 1; i >= 0; i--) {
     const rp = lakeRipples[i];
     rp.rx += 1.4;
     rp.ry += 0.55;
     rp.alpha -= 0.018;
     if (rp.alpha <= 0) {
       lakeRipples.splice(i, 1);
       continue;
     }
     ctx.strokeStyle = rp.color;
     ctx.globalAlpha = rp.alpha;
     ctx.lineWidth = 1.8;
     ctx.beginPath();
     ctx.ellipse(rp.x, rp.y, rp.rx, rp.ry, 0, 0, Math.PI * 2);
     ctx.stroke();
   }
   ctx.globalAlpha = 1;

   animId = requestAnimationFrame(frame);
 }

 animId = requestAnimationFrame(frame);
}

function addLakeRippleAt(container, clientX, clientY, color = "#8DDCFF") {
 const canvas = container.querySelector("#garden-atmosphere-canvas");
 if (!canvas) return;
 const rect = canvas.getBoundingClientRect();
 const x = ((clientX - rect.left) / rect.width) * canvas.width;
 const y = ((clientY - rect.top) / rect.height) * canvas.height;
 lakeRipples.push({ x, y, rx: 8, ry: 3, alpha: 0.9, color });
}

/* ========================================================================
  MARIPOSAS INTERACTIVAS CON MOVIMIENTO ORGÁNICO Y REACCIÓN AL CURSOR
  ======================================================================== */
function initLivingButterflies(container, visibleFlowers) {
 const layer = container.querySelector("#garden-butterflies-layer");
 if (!layer) return;

 const nodes = Array.from(layer.querySelectorAll(".living-butterfly-btn"));
 butterflies = nodes.map((el, idx) => ({
   el,
   spec: BUTTERFLY_SPECS[idx],
   x: 20 + idx * 18,
   y: 25 + (idx % 2) * 20,
   vx: (Math.random() - 0.5) * 0.25,
   vy: (Math.random() - 0.5) * 0.2,
   phase: idx * 1.6
 }));

 function updateButterflies() {
   if (!document.body.contains(layer)) return;

   butterflies.forEach((b) => {
     b.phase += 0.03;
     b.vx += (Math.random() - 0.5) * 0.035;
     b.vy += (Math.random() - 0.5) * 0.035;

     // Reacción suave al acercar el cursor (evasión elegante)
     const pxPct = pointerX * 100;
     const pyPct = pointerY * 100;
     const dx = b.x - pxPct;
     const dy = b.y - pyPct;
     const dist = Math.hypot(dx, dy);
     if (dist < 14 && dist > 0.1) {
       b.vx += (dx / dist) * 0.08;
       b.vy += (dy / dist) * 0.08;
     }

     // Limitar velocidad y mantener dentro del cielo/jardín
     b.vx = Math.max(-0.45, Math.min(0.45, b.vx));
     b.vy = Math.max(-0.35, Math.min(0.35, b.vy));
     b.x += b.vx;
     b.y += b.vy + Math.sin(b.phase) * 0.08;

     if (b.x < 8) b.vx = Math.abs(b.vx);
     if (b.x > 92) b.vx = -Math.abs(b.vx);
     if (b.y < 14) b.vy = Math.abs(b.vy);
     if (b.y > 75) b.vy = -Math.abs(b.vy);

     b.el.style.left = `${b.x}%`;
     b.el.style.top = `${b.y}%`;
     b.el.style.transform = `translate(-50%, -50%) scaleX(${b.vx >= 0 ? 1 : -1})`;
   });

   requestAnimationFrame(updateButterflies);
 }

 requestAnimationFrame(updateButterflies);
}

/* ========================================================================
  INTERACCIONES DEL JARDÍN (FLORES, LAGO, MARIPOSAS, LIBRO, ROSA 2.0)
  ======================================================================== */
function bindGardenInteractions(container, allFlowers) {
 const stage = container.querySelector("#eternal-garden-stage");
 const scenery = container.querySelector("#garden-scenery-layer");

 // Parallax ambiental suave
 if (stage) {
   stage.addEventListener("mousemove", (e) => {
     const rect = stage.getBoundingClientRect();
     pointerX = (e.clientX - rect.left) / rect.width;
     pointerY = (e.clientY - rect.top) / rect.height;
     if (scenery) {
       const sx = (0.5 - pointerX) * 14;
       scenery.style.transform = `translate3d(${sx}px, 0, 0)`;
     }
   });
 }

 // Selector de Momentos del Día
 container.querySelectorAll("[data-set-day]").forEach((btn) => {
   btn.addEventListener("click", () => {
     const mode = btn.getAttribute("data-set-day");
     stateData.dayMode = mode;
     stateData.autoDayCycle = false;
     saveGardenState();
     applyDayThemeSmoothly(container, mode);
   });
 });

 // Botón ciclo automático
 container.querySelector("#btn-toggle-auto-day")?.addEventListener("click", (e) => {
   stateData.autoDayCycle = !stateData.autoDayCycle;
   e.currentTarget.classList.toggle("active", stateData.autoDayCycle);
   saveGardenState();
   setupAutoDayCycleIfNeeded(container);
   showGardenToast(
     container,
     stateData.autoDayCycle
       ? "🔄 Ciclo automático activado: el jardín fluirá entre los 4 momentos del día."
       : "⏸️ Ambiente fijado manualmente."
   );
 });

 // Interacción con cada Flor
 container.querySelectorAll(".sentient-flower-node").forEach((flBtn) => {
   flBtn.addEventListener("click", () => {
     const fId = flBtn.getAttribute("data-flower-id");
     const flower = allFlowers.find((f) => f.id === fId);
     if (!flower) return;

     // Animación de apertura de pétalos
     flBtn.classList.remove("petals-open");
     void flBtn.offsetWidth;
     flBtn.classList.add("petals-open", "discovered");

     const isNew = !stateData.discoveredFlowers[flower.id];
     if (isNew) {
       stateData.discoveredFlowers[flower.id] = { date: formatTodayDate() };
       saveGardenState();
       syncWithEterniaStorage(flower.id, false);
       checkSecretGardenUnlock(container);
       updateGardenProgressUI(container);
     }

     openFlowerStoryModal(container, flower, isNew);
   });
 });

 // Interacción con Mariposas
 container.querySelectorAll(".living-butterfly-btn").forEach((bfBtn) => {
   bfBtn.addEventListener("click", (e) => {
     e.stopPropagation();
     const bfId = bfBtn.getAttribute("data-butterfly-id");
     const spec = BUTTERFLY_SPECS.find((b) => b.id === bfId);
     if (!spec) return;

     bfBtn.classList.add("befriended");
     if (!stateData.foundButterflies.includes(bfId)) {
       stateData.foundButterflies.push(bfId);
       saveGardenState();
       checkSecretGardenUnlock(container);
       updateGardenProgressUI(container);
     }

     showGardenToast(container, spec.secretText);

     // Si la mariposa guía hacia una flor, iluminarla
     if (spec.role === "guide" && spec.targetFlowerId) {
       const targetEl = container.querySelector(`.sentient-flower-node[data-flower-id="${spec.targetFlowerId}"]`);
       if (targetEl) {
         targetEl.classList.add("guided-highlight");
         setTimeout(() => targetEl.classList.remove("guided-highlight"), 3200);
       }
     }
   });
 });

 // Lago de los Deseos (Ondas + Modal para depositar deseo)
 const lakeZone = container.querySelector("#lake-of-wishes-zone");
 if (lakeZone) {
   lakeZone.addEventListener("mousemove", (e) => {
     if (Math.random() < 0.16) addLakeRippleAt(container, e.clientX, e.clientY, "#8DDCFF");
   });

   lakeZone.addEventListener("click", (e) => {
     addLakeRippleAt(container, e.clientX, e.clientY, "#E8D19B");
     openDepositLakeWishModal(container);
   });
 }

 // Herramientas Superiores: Libro Botánico, Deseos del Lago, Rosa de los Deseos 2.0
 container.querySelector("#btn-open-botanical-book")?.addEventListener("click", () => {
   openBotanicalBookModal(container, allFlowers);
 });

 container.querySelector("#btn-open-wishes-log")?.addEventListener("click", () => {
   openSavedWishesModal(container);
 });

 const openRoseFlow = () => openWishRose2Modal(container);
 container.querySelector("#btn-open-wish-rose")?.addEventListener("click", openRoseFlow);
 container.querySelector("#garden-wish-rose-spot")?.addEventListener("click", openRoseFlow);

 // Entrada y salida del Jardín Secreto
 container.querySelector("#btn-secret-garden-gate")?.addEventListener("click", () => {
   if (!stateData.secretGardenUnlocked) {
     openSecretGardenLockedModal(container);
   } else {
     inSecretGarden = true;
     renderGardenWorld(container);
   }
 });

 container.querySelector("#btn-return-main-garden")?.addEventListener("click", () => {
   inSecretGarden = false;
   renderGardenWorld(container);
 });

 // Salir al Mapa del Universo
 container.querySelector("#btn-garden-exit-map")?.addEventListener("click", () => {
   cleanup();
   if (typeof EterniaNavigation !== "undefined") {
     EterniaNavigation.switchView("map");
   }
 });
}

function applyDayThemeSmoothly(container, mode) {
 const stage = container.querySelector("#eternal-garden-stage");
 if (stage) {
   DAY_MODES.forEach((m) => stage.classList.remove(`theme-${m}`));
   stage.classList.add(`theme-${mode}`);
 }
 container.querySelectorAll("[data-set-day]").forEach((btn) => {
   btn.classList.toggle("active", btn.getAttribute("data-set-day") === mode);
 });
}

function setupAutoDayCycleIfNeeded(container) {
 if (dayCycleTimer) {
   clearInterval(dayCycleTimer);
   dayCycleTimer = null;
 }
 if (!stateData.autoDayCycle || inSecretGarden) return;

 dayCycleTimer = setInterval(() => {
   if (inSecretGarden || !stateData.autoDayCycle) return;
   const nextIdx = (DAY_MODES.indexOf(stateData.dayMode) + 1) % DAY_MODES.length;
   stateData.dayMode = DAY_MODES[nextIdx];
   saveGardenState();
   applyDayThemeSmoothly(container, stateData.dayMode);
 }, 18000);
}

/* ========================================================================
  MODALES DEL JARDÍN (FLOR, LAGO, LIBRO BOTÁNICO, ROSA 2.0, JARDÍN SECRETO)
  ======================================================================== */
function showGardenInternalModal(container, htmlContent) {
 const backdrop = container.querySelector("#garden-modal-backdrop");
 const card = container.querySelector("#garden-modal-card");
 if (!backdrop || !card) return;

 card.innerHTML = htmlContent;
 backdrop.classList.remove("hidden");

 const close = () => backdrop.classList.add("hidden");
 card.querySelectorAll("[data-close-gmodal]").forEach((b) => b.addEventListener("click", close));
 backdrop.onclick = (e) => {
   if (e.target === backdrop) close();
 };
}

function openFlowerStoryModal(container, flower, isNew) {
 showGardenInternalModal(
   container,
   `
     <div class="flower-modal-emblem" style="--emblem-c: ${flower.color}; --emblem-g: ${flower.glow};">🌸</div>
     <span class="world-tag" style="color: ${flower.color};">${flower.species} · Sentimiento: ${flower.feeling}</span>
     <h3 class="g-modal-title">${flower.name}</h3>
     <p class="g-modal-story">${flower.story}</p>
     <div class="g-modal-quote-box" style="border-color: ${flower.color};">
       <p>«${flower.message}»</p>
     </div>
     <p class="g-modal-meta">
       ${isNew ? "📖 ¡Añadida a tu Libro Botánico!" : `📖 Registrada en tu Libro Botánico (${stateData.discoveredFlowers[flower.id]?.date || "Hoy"})`}
     </p>
     <button type="button" class="btn-celestial" data-close-gmodal>Seguir Explorando</button>
   `
 );
}

function openDepositLakeWishModal(container) {
 showGardenInternalModal(
   container,
   `
     <div style="font-size: 2.3rem; margin-bottom: 0.4rem;">🪷</div>
     <span class="world-tag" style="color: var(--color-blue);">Lago de los Deseos</span>
     <h3 class="g-modal-title">Deposita un Deseo en el Agua</h3>
     <p class="g-modal-story">
       Escribe un deseo personal. Al lanzarlo al lago, brotará una flor luminosa sobre el agua y quedará guardado para siempre.
     </p>
     <textarea
       id="input-lake-wish"
       class="wish-rose-input"
       rows="3"
       maxlength="180"
       placeholder="Escribe aquí tu deseo más sincero..."
     ></textarea>
     <div style="display: flex; gap: 0.7rem; justify-content: center; flex-wrap: wrap; margin-top: 1rem;">
       <button type="button" class="btn-save-universe" id="btn-submit-lake-wish">
         ✨ Depositar en el Lago
       </button>
       <button type="button" class="btn-celestial" data-close-gmodal>Cancelar</button>
     </div>
   `
 );

 const card = container.querySelector("#garden-modal-card");
 card?.querySelector("#btn-submit-lake-wish")?.addEventListener("click", () => {
   const input = card.querySelector("#input-lake-wish");
   const text = input ? input.value.trim() : "";
   if (!text) return;

   const lotusColors = ["#F3A5D5", "#8DDCFF", "#E8D19B", "#A88BFF"];
   const newWish = {
     id: `wish-${Date.now()}`,
     text,
     date: formatTodayDate(),
     xPct: 22 + Math.random() * 56,
     yPct: 28 + Math.random() * 44,
     color: lotusColors[stateData.lakeWishes.length % lotusColors.length]
   };

   stateData.lakeWishes.push(newWish);
   saveGardenState();
   checkSecretGardenUnlock(container);
   updateGardenProgressUI(container);

   // Añadir loto flotante al lago visualmente
   const lotusContainer = container.querySelector("#lake-floating-lotuses");
   if (lotusContainer) {
     const span = document.createElement("span");
     span.className = "floating-wish-lotus newly-bloomed";
     span.style.left = `${newWish.xPct}%`;
     span.style.top = `${newWish.yPct}%`;
     span.style.setProperty("--lotus-color", newWish.color);
     span.title = `Deseo: ${newWish.text}`;
     span.textContent = "🪷";
     lotusContainer.appendChild(span);
   }

   container.querySelector("#garden-modal-backdrop")?.classList.add("hidden");
   showGardenToast(container, "🪷 Tu deseo ahora flota como una flor luminosa sobre el lago.");
 });
}

function openSavedWishesModal(container) {
 const listHTML =
   stateData.lakeWishes.length === 0
     ? `<p class="g-modal-story">Aún no has depositado deseos en el lago. Toca el agua cristalina para lanzar el primero.</p>`
     : `<div class="saved-wishes-scroll">
         ${stateData.lakeWishes
           .map(
             (w) => `
           <div class="saved-wish-item">
             <span>🪷</span>
             <div>
               <p>«${w.text}»</p>
               <small>${w.date}</small>
             </div>
           </div>
         `
           )
           .join("")}
       </div>`;

 showGardenInternalModal(
   container,
   `
     <span class="world-tag" style="color: var(--color-blue);">Bitácora del Agua</span>
     <h3 class="g-modal-title">Deseos Guardados en el Lago</h3>
     ${listHTML}
     <div style="display: flex; gap: 0.7rem; justify-content: center; margin-top: 1.1rem;">
       <button type="button" class="btn-save-universe" id="btn-new-wish-from-log">+ Nuevo Deseo</button>
       <button type="button" class="btn-celestial" data-close-gmodal>Cerrar</button>
     </div>
   `
 );

 container.querySelector("#btn-new-wish-from-log")?.addEventListener("click", () => {
   openDepositLakeWishModal(container);
 });
}

function openBotanicalBookModal(container, allFlowers) {
 const entriesHTML = allFlowers
   .map((fl) => {
     const record = stateData.discoveredFlowers[fl.id];
     if (!record) {
       return `
         <div class="botanical-entry locked">
           <div class="botanical-icon silhouette">🌑</div>
           <div class="botanical-info">
             <strong>Flor Misteriosa</strong>
             <small>${fl.secretOnly ? "Habita en el Jardín Secreto" : "Explora el jardín para descubrirla"}</small>
           </div>
         </div>
       `;
     }
     return `
       <div class="botanical-entry unlocked" style="--entry-c: ${fl.color};">
         <div class="botanical-icon">🌸</div>
         <div class="botanical-info">
           <strong>${fl.name} <em>(${fl.feeling})</em></strong>
           <p>«${fl.message}»</p>
           <small>Descubierta: ${record.date}</small>
         </div>
       </div>
     `;
   })
   .join("");

 showGardenInternalModal(
   container,
   `
     <span class="world-tag" style="color: var(--color-gold);">Diario de Exploración</span>
     <h3 class="g-modal-title">📖 Libro Botánico</h3>
     <div class="botanical-book-grid">
       ${entriesHTML}
     </div>
     <button type="button" class="btn-celestial" style="margin-top: 1rem;" data-close-gmodal>
       Cerrar Libro
     </button>
   `
 );
}

/* ========================================================================
  ROSA DE LOS DESEOS 2.0 (PROCESO INTERACTIVO EN 5 PASOS)
  ======================================================================== */
function openWishRose2Modal(container) {
 if (stateData.wishRose) {
   showGardenInternalModal(
     container,
     `
       <div style="font-size: 3rem; margin-bottom: 0.4rem; filter: drop-shadow(0 0 18px ${stateData.wishRose.glowHex});">🌹</div>
       <span class="world-tag" style="color: ${stateData.wishRose.colorHex};">Rosa ${stateData.wishRose.colorName}</span>
       <h3 class="g-modal-title">Tu Rosa de los Deseos</h3>
       <div class="g-modal-quote-box" style="border-color: ${stateData.wishRose.colorHex};">
         <p>«${stateData.wishRose.wishText}»</p>
       </div>
       <p class="g-modal-meta">✦ Cultivada el ${stateData.wishRose.plantedDate} · Florece eternamente en tu jardín</p>
       <button type="button" class="btn-celestial" data-close-gmodal>Contemplar en el Jardín</button>
     `
   );
   return;
 }

 if (!draftRoseColor) draftRoseColor = ROSE_COLOR_OPTIONS[0];

 const renderWizardStep = () => {
   if (rosePlantStep === 1) {
     showGardenInternalModal(
       container,
       `
         <span class="world-tag">Rosa de los Deseos 2.0 · Paso 1 de 4</span>
         <h3 class="g-modal-title">Elige el Color de tu Rosa</h3>
         <div class="rose-colors-picker">
           ${ROSE_COLOR_OPTIONS.map(
             (opt, idx) => `
             <button
               type="button"
               class="rose-color-choice ${draftRoseColor.name === opt.name ? "selected" : ""}"
               data-pick-rcolor="${idx}"
               style="--opt-c: ${opt.hex};"
             >
               <span class="color-dot"></span>
               <span>${opt.name}</span>
             </button>
           `
           ).join("")}
         </div>
         <button type="button" class="btn-save-universe" id="btn-rose-step-1-next">
           Continuar al Mensaje ✨
         </button>
       `
     );

     const card = container.querySelector("#garden-modal-card");
     card?.querySelectorAll("[data-pick-rcolor]").forEach((b) => {
       b.addEventListener("click", () => {
         draftRoseColor = ROSE_COLOR_OPTIONS[Number(b.getAttribute("data-pick-rcolor"))];
         renderWizardStep();
       });
     });
     card?.querySelector("#btn-rose-step-1-next")?.addEventListener("click", () => {
       rosePlantStep = 2;
       renderWizardStep();
     });
   } else if (rosePlantStep === 2) {
     showGardenInternalModal(
       container,
       `
         <span class="world-tag">Rosa de los Deseos 2.0 · Paso 2 de 4</span>
         <h3 class="g-modal-title">Escribe tu Deseo Personal</h3>
         <textarea
           id="input-wish-rose-text"
           class="wish-rose-input"
           rows="3"
           maxlength="200"
           placeholder="Este deseo dará vida a tu rosa eterna..."
         >${draftRoseText}</textarea>
         <div style="display: flex; gap: 0.7rem; justify-content: center; margin-top: 1rem;">
           <button type="button" class="btn-celestial" id="btn-rose-back-1">← Atrás</button>
           <button type="button" class="btn-save-universe" id="btn-rose-step-2-next">Ir a Plantar 🌱</button>
         </div>
       `
     );

     const card = container.querySelector("#garden-modal-card");
     card?.querySelector("#btn-rose-back-1")?.addEventListener("click", () => {
       rosePlantStep = 1;
       renderWizardStep();
     });
     card?.querySelector("#btn-rose-step-2-next")?.addEventListener("click", () => {
       const val = card.querySelector("#input-wish-rose-text")?.value.trim() || "";
       if (!val) return;
       draftRoseText = val;
       rosePlantStep = 3;
       renderWizardStep();
     });
   } else if (rosePlantStep === 3) {
     showGardenInternalModal(
       container,
       `
         <span class="world-tag">Rosa de los Deseos 2.0 · Paso 3 de 4</span>
         <h3 class="g-modal-title">Planta la Semilla Estelar</h3>
         <p class="g-modal-story">Toca la tierra iluminada para sembrar tu deseo y comenzar la floración.</p>
         <button type="button" class="soil-planting-pad" id="btn-plant-seed-action">
           <span class="soil-seed">🌰</span>
           <span>Tocar para Sembrar</span>
         </button>
       `
     );

     container.querySelector("#btn-plant-seed-action")?.addEventListener("click", () => {
       rosePlantStep = 4;
       renderWizardStep();
     });
   } else if (rosePlantStep === 4) {
     showGardenInternalModal(
       container,
       `
         <span class="world-tag">Rosa de los Deseos 2.0 · Creciendo...</span>
         <h3 class="g-modal-title">Tu Rosa Está Despertando</h3>
         <div class="rose-growth-stage" id="rose-growth-stage">
           <span class="growth-emoji" id="growth-emoji">🌱</span>
           <p id="growth-caption">La tierra se ilumina con tu deseo...</p>
         </div>
       `
     );

     const stages = [
       { emoji: "🌱", text: "Aparece un pequeño brote luminoso..." },
       { emoji: "🌿", text: "El tallo crece y despliega sus hojas..." },
       { emoji: "🌷", text: "Los pétalos comienzan a abrirse..." },
       { emoji: "🌹", text: "¡Floración completa!" }
     ];

     stages.forEach((st, idx) => {
       setTimeout(() => {
         const em = container.querySelector("#growth-emoji");
         const cap = container.querySelector("#growth-caption");
         if (em) em.textContent = st.emoji;
         if (cap) cap.textContent = st.text;

         if (idx === stages.length - 1) {
           stateData.wishRose = {
             colorName: draftRoseColor.name,
             colorHex: draftRoseColor.hex,
             glowHex: draftRoseColor.glow,
             wishText: draftRoseText,
             plantedDate: formatTodayDate()
           };
           saveGardenState();
           syncWithEterniaStorage(null, true);

           setTimeout(() => {
             container.querySelector("#garden-modal-backdrop")?.classList.add("hidden");
             renderGardenWorld(container);
             showGardenToast(container, "🌹 ¡Tu Rosa de los Deseos ha florecido eternamente en el jardín!");
           }, 900);
         }
       }, (idx + 1) * 750);
     });
   }
 };

 renderWizardStep();
}

/* ========================================================================
  DESBLOQUEO DEL JARDÍN SECRETO Y PROGRESO GENERAL
  ======================================================================== */
function checkSecretGardenUnlock(container) {
 if (stateData.secretGardenUnlocked) return;

 const mainFlowersFound = Object.keys(stateData.discoveredFlowers).filter((id) => !id.startsWith("fl-secret")).length;
 const butterfliesFound = stateData.foundButterflies.length;
 const wishesMade = stateData.lakeWishes.length;

 if (mainFlowersFound >= 4 && butterfliesFound >= 2 && wishesMade >= 1) {
   stateData.secretGardenUnlocked = true;
   saveGardenState();

   const gate = container.querySelector("#btn-secret-garden-gate");
   if (gate) {
     gate.classList.remove("locked");
     gate.classList.add("unlocked");
     const icon = gate.querySelector(".gate-arch-icon");
     const lbl = gate.querySelector(".gate-label");
     if (icon) icon.textContent = "🌸✨";
     if (lbl) lbl.textContent = "Jardín Secreto";
   }

   showGardenToast(container, "✨ ¡Un sendero de pétalos luminosos ha revelado el Jardín Secreto!");
 }
}

function openSecretGardenLockedModal(container) {
 const mainFlowersFound = Object.keys(stateData.discoveredFlowers).filter((id) => !id.startsWith("fl-secret")).length;
 const butterfliesFound = stateData.foundButterflies.length;
 const wishesMade = stateData.lakeWishes.length;

 showGardenInternalModal(
   container,
   `
     <div style="font-size: 2.4rem; margin-bottom: 0.4rem;">🌿🔒</div>
     <span class="world-tag">Sendero Oculto</span>
     <h3 class="g-modal-title">El Jardín Secreto</h3>
     <p class="g-modal-story">
       Más allá de la arboleda existe un santuario oculto. Para que el sendero de flores se ilumine necesitas:
     </p>
     <ul style="list-style: none; padding: 0; margin: 0.8rem 0 1.2rem; display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.88rem; color: var(--color-blue);">
       <li>${mainFlowersFound >= 4 ? "✦" : "○"} Descubrir 4 flores principales (${mainFlowersFound}/4)</li>
       <li>${butterfliesFound >= 2 ? "✦" : "○"} Interactuar con 2 mariposas (${butterfliesFound}/2)</li>
       <li>${wishesMade >= 1 ? "✦" : "○"} Depositar 1 deseo en el lago (${wishesMade}/1)</li>
     </ul>
     <button type="button" class="btn-celestial" data-close-gmodal>Seguir Explorando</button>
   `
 );
}

function updateGardenProgressUI(container) {
 const allFlowers = getFlowersCatalog();
 const discoveredCount = Object.keys(stateData.discoveredFlowers).length;
 const bfCount = stateData.foundButterflies.length;
 const wishCount = stateData.lakeWishes.length;

 // Cálculo determinista del porcentaje real de exploración
 const totalPoints = allFlowers.length + BUTTERFLY_SPECS.length + 3; // +1 deseo, +1 jardín secreto, +1 rosa deseos
 const currentPoints =
   discoveredCount +
   bfCount +
   (wishCount >= 1 ? 1 : 0) +
   (stateData.secretGardenUnlocked ? 1 : 0) +
   (stateData.wishRose ? 1 : 0);

 const pct = Math.min(100, Math.round((currentPoints / totalPoints) * 100));

 const pctEl = container.querySelector("#g-pct");
 const flEl = container.querySelector("#g-flowers");
 const bfEl = container.querySelector("#g-butterflies");
 const wEl = container.querySelector("#g-wishes");
 const secEl = container.querySelector("#g-secret-status");
 const roseEl = container.querySelector("#g-rose-status");
 const barEl = container.querySelector("#g-progress-bar");
 const bookBadge = container.querySelector("#book-count-badge");
 const wishesBadge = container.querySelector("#wishes-count-badge");

 if (pctEl) pctEl.textContent = `${pct}%`;
 if (flEl) flEl.textContent = `${discoveredCount}/${allFlowers.length}`;
 if (bfEl) bfEl.textContent = `${bfCount}/${BUTTERFLY_SPECS.length}`;
 if (wEl) wEl.textContent = wishCount;
 if (secEl) secEl.textContent = stateData.secretGardenUnlocked ? "Desbloqueado" : "Oculto";
 if (roseEl) roseEl.textContent = stateData.wishRose ? "Florecida" : "Pendiente";
 if (barEl) barEl.style.width = `${pct}%`;
 if (bookBadge) bookBadge.textContent = `${discoveredCount}/${allFlowers.length}`;
 if (wishesBadge) wishesBadge.textContent = wishCount;
}

function showGardenToast(container, text) {
 const toast = container.querySelector("#garden-whisper-toast");
 if (!toast) return;
 toast.textContent = text;
 toast.classList.add("visible");
 clearTimeout(toast._t);
 toast._t = setTimeout(() => toast.classList.remove("visible"), 4800);
}

return {
 render
};
})();
