/* ==========================================================================
   SISTEMA DE PERSISTENCIA CON LOCALSTORAGE
   Guarda automáticamente todo el progreso de exploración en el navegador.
   ========================================================================== */
   const EterniaStorage = (() => {
    const STORAGE_KEY = "eternia_universe_progress_v1";
  
    const defaultState = {
      visitedWorlds: [],       // ['galaxy', 'garden', ...]
      exploredPlanets: [],     // IDs de planetas/objetos descubiertos en Galaxia
      discoveredFlowers: [],   // IDs de flores abiertas en Jardín Eterno
      viewedMemories: [],      // IDs de recuerdos vistos en Recuerdos
      solvedMysteries: [],     // IDs de acertijos resueltos en Misterios
      discoveredStars: [],     // IDs de estrellas descubiertas en Constelaciones
      finalLetterUnlocked: false,
      universeSaved: false,
      soundEnabled: false
    };
  
    let state = load();
  
    function load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { ...defaultState };
        return { ...defaultState, ...JSON.parse(raw) };
      } catch (e) {
        console.warn("No se pudo leer LocalStorage, usando estado inicial:", e);
        return { ...defaultState };
      }
    }
  
    function save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        console.warn("No se pudo guardar en LocalStorage:", e);
      }
    }
  
    function getState() {
      return state;
    }
  
    function markWorldVisited(worldId) {
      if (!state.visitedWorlds.includes(worldId)) {
        state.visitedWorlds.push(worldId);
        save();
      }
    }
  
    function markPlanetExplored(planetId) {
      if (!state.exploredPlanets.includes(planetId)) {
        state.exploredPlanets.push(planetId);
        save();
        return true;
      }
      return false;
    }
  
    function markFlowerDiscovered(flowerId) {
      if (!state.discoveredFlowers.includes(flowerId)) {
        state.discoveredFlowers.push(flowerId);
        save();
        return true;
      }
      return false;
    }
  
    function markMemoryViewed(memoryId) {
      if (!state.viewedMemories.includes(memoryId)) {
        state.viewedMemories.push(memoryId);
        save();
        return true;
      }
      return false;
    }
  
    function markMysterySolved(mysteryId) {
      if (!state.solvedMysteries.includes(mysteryId)) {
        state.solvedMysteries.push(mysteryId);
        save();
        return true;
      }
      return false;
    }
  
    function markStarDiscovered(starId) {
      if (!state.discoveredStars.includes(starId)) {
        state.discoveredStars.push(starId);
        save();
        return true;
      }
      return false;
    }
  
    function unlockFinalLetter() {
      state.finalLetterUnlocked = true;
      save();
    }
  
    function markUniverseSaved() {
      state.universeSaved = true;
      save();
    }
  
    function setSoundPreference(enabled) {
      state.soundEnabled = Boolean(enabled);
      save();
    }
  
    function resetAll() {
      state = {
        visitedWorlds: [],
        exploredPlanets: [],
        discoveredFlowers: [],
        viewedMemories: [],
        solvedMysteries: [],
        discoveredStars: [],
        finalLetterUnlocked: false,
        universeSaved: false,
        soundEnabled: state.soundEnabled
      };
      save();
    }
  
    return {
      getState,
      save,
      markWorldVisited,
      markPlanetExplored,
      markFlowerDiscovered,
      markMemoryViewed,
      markMysterySolved,
      markStarDiscovered,
      unlockFinalLetter,
      markUniverseSaved,
      setSoundPreference,
      resetAll
    };
  })();
  