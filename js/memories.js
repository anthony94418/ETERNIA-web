/**
 * ETERNIA 2.0 — Módulo de Recuerdos Interactivo ("Revivir Momentos")
 * Integrado con capítulos (memory_chapters):
 *  - Al subir/editar se asigna a un capítulo (chapter_id)
 *  - La Galería (grilla) muestra SOLO favoritos
 *  - El carrusel cinta y la cinta a pantalla completa recorren TODOS los recuerdos por capítulo
 */
(() => {
  const BUCKET = 'eternia-memories';
  const MAX_BYTES = 50 * 1024 * 1024;
  const ALLOWED_IMAGES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
  const ALLOWED_VIDEOS = ['video/mp4', 'video/webm', 'video/quicktime'];
  const REACTIONS = [
    { key: 'heart', icon: '❤️' },
    { key: 'star', icon: '⭐' },
    { key: 'sparkle', icon: '✨' },
    { key: 'tear', icon: '🥹' },
    { key: 'fire', icon: '🔥' },
    { key: 'hug', icon: '🤍' }
  ];
  const CATEGORIES = {
    momentos: 'Momentos',
    viajes: 'Viajes',
    fechas: 'Fechas especiales',
    cartas: 'Cartas',
    musica: 'Música',
    lugares: 'Lugares',
    otros: 'Otros'
  };

  const HERO_DURATION_MS = 5500;

  const state = {
    container: null,
    memories: [],
    letters: [],
    futureItems: [],
    chapterEntries: [],
    chapters: [],
    chaptersById: new Map(),
    commentsByMemory: new Map(),
    reactionsByMemory: new Map(),
    favoritesSet: new Set(),
    profilesById: new Map(),
    signedUrlCache: new Map(),
    activeTab: 'gallery',
    search: '',
    filterCategory: 'all',
    filterType: 'all',
    viewerIndex: -1,
    viewerList: [],
    editingId: null,
    modalsMounted: false,
    stylesMounted: false,
    liveChannel: null,
    liveSpaceId: null,
    keyboardBound: false,
    // Carrusel cinta en "Un día como hoy"
    heroIndex: 0,
    heroPaused: false,
    heroElapsed: 0,
    heroRafId: null,
    heroLastTs: 0,
    heroList: [],
    // Cinta a pantalla completa (filmstrip)
    tapeOpen: false,
    tapePaused: false,
    tapeRafId: null,
    tapeLastTs: 0,
    tapeSpeed: 72,
    tapeOffset: 0,
    tapeCycleWidth: 0,
    tapeList: []
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(msg, ms = 2800) {
    const el = document.getElementById('ms-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('is-show'), ms);
  }

  function getAuth() {
    return window.ETERNIA_AUTH || window.EterniaAuth?.getState?.() || {};
  }

  function getSb() {
    return (
      window.EterniaSupabase?.getClient?.() ||
      window.ETERNIA_AUTH?.client ||
      window.supabaseClient
    );
  }

  function isValidHttpsUrl(raw) {
    try {
      return new URL(raw).protocol === 'https:';
    } catch {
      return false;
    }
  }

  function authorName(userId, fallbackName) {
    const auth = getAuth();
    const raw =
      state.profilesById.get(userId)?.display_name ||
      (userId && auth.user?.id === userId ? auth.displayName : '') ||
      fallbackName ||
      '';
    const first = String(raw).trim().split(/\s+/)[0];
    return first || 'Anónimo';
  }

  function formatChapterDate(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = String(dateStr).split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return `${d} ${months[m - 1] || ''} · ${y}`;
  }

  function chapterLabel(chapterId) {
    if (!chapterId) return 'Sin capítulo';
    const ch = state.chaptersById.get(chapterId);
    if (!ch) return 'Capítulo';
    return `Cap. ${String(ch.chapter_number).padStart(2, '0')} · ${ch.title}`;
  }

  function getAllOrderedByChapter() {
    return state.memories
      .filter((m) => !m.is_deleted)
      .slice()
      .sort((a, b) => {
        const chA = state.chaptersById.get(a.chapter_id);
        const chB = state.chaptersById.get(b.chapter_id);
        const numA = chA ? Number(chA.chapter_number) : 9999;
        const numB = chB ? Number(chB.chapter_number) : 9999;
        if (numA !== numB) return numA - numB;
        const dA = a.memory_date || a.created_at || '';
        const dB = b.memory_date || b.created_at || '';
        return String(dA).localeCompare(String(dB));
      });
  }

  function injectStyles() {
    const existing = document.getElementById('eternia-memories-v2-styles');
    if (existing) existing.remove();
    state.stylesMounted = true;

    const style = document.createElement('style');
    style.id = 'eternia-memories-v2-styles';
    style.textContent = `
      .ms-hero-carousel {
        position: relative;
        border-radius: 22px;
        overflow: hidden;
        margin-bottom: 22px;
        border: 1px solid rgba(228, 193, 90, 0.28);
        background: #0d0c16;
        box-shadow: 0 20px 46px rgba(0, 0, 0, 0.45);
      }
      .ms-hero-stage {
        position: relative;
        min-height: 270px;
        display: flex;
        align-items: flex-end;
        overflow: hidden;
        cursor: pointer;
      }
      .ms-hero-bg {
        position: absolute;
        inset: 0;
        background-size: cover;
        background-position: center;
        filter: blur(22px) brightness(0.42) saturate(1.25);
        transform: scale(1.18);
        transition: opacity 0.6s ease;
      }
      .ms-hero-media-wrap {
        position: absolute;
        right: 26px;
        top: 22px;
        bottom: 22px;
        width: min(44%, 380px);
        border-radius: 16px;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.2);
        box-shadow: 0 16px 38px rgba(0, 0, 0, 0.55);
        background: rgba(10, 9, 15, 0.7);
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ms-hero-media-wrap img,
      .ms-hero-media-wrap video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        animation: msHeroZoom 6s ease-out forwards;
      }
      .ms-hero-carousel.is-paused .ms-hero-media-wrap img {
        animation-play-state: paused;
      }
      @keyframes msHeroZoom {
        0% { transform: scale(1.0); }
        100% { transform: scale(1.08); }
      }
      .ms-hero-overlay {
        position: absolute;
        inset: 0;
        z-index: 1;
        background: linear-gradient(90deg, rgba(10,10,18,0.92) 0%, rgba(10,10,18,0.68) 54%, rgba(10,10,18,0.28) 100%);
      }
      .ms-hero-content {
        position: relative;
        z-index: 3;
        width: 56%;
        padding: 26px 28px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .ms-hero-eyebrow {
        font-size: 0.72rem;
        letter-spacing: 2.2px;
        text-transform: uppercase;
        color: #e4c15a;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .ms-hero-title {
        margin: 0;
        font-size: clamp(1.35rem, 2.5vw, 2rem);
        color: #fff6de;
        line-height: 1.15;
      }
      .ms-hero-desc {
        margin: 0;
        max-width: 480px;
        font-size: 0.9rem;
        color: rgba(255, 255, 255, 0.82);
        line-height: 1.45;
      }
      .ms-hero-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 6px;
      }
      .ms-hero-progress {
        position: relative;
        height: 3px;
        background: rgba(255, 255, 255, 0.12);
        width: 100%;
        z-index: 4;
      }
      .ms-hero-progress-bar {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #ff5e95, #e4c15a);
      }
      .ms-hero-strip {
        position: relative;
        z-index: 3;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 18px 14px;
        background: rgba(8, 7, 13, 0.92);
        border-top: 1px dashed rgba(228, 193, 90, 0.2);
        overflow-x: auto;
        scrollbar-width: none;
      }
      .ms-hero-strip::-webkit-scrollbar { display: none; }
      .ms-hero-thumb {
        position: relative;
        flex: 0 0 84px;
        height: 54px;
        border-radius: 10px;
        overflow: hidden;
        border: 2px solid rgba(255, 255, 255, 0.14);
        background: #171522;
        cursor: pointer;
        opacity: 0.6;
        transform: scale(0.96);
        transition: all 0.25s ease;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.72rem;
        color: rgba(255,255,255,0.65);
        padding: 0;
      }
      .ms-hero-thumb:hover { opacity: 0.9; transform: scale(1); }
      .ms-hero-thumb.is-active {
        opacity: 1;
        transform: scale(1.04);
        border-color: #ff5e95;
        box-shadow: 0 0 0 2px rgba(255, 94, 149, 0.28);
      }
      .ms-hero-thumb img,
      .ms-hero-thumb video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        pointer-events: none;
      }
      .ms-hero-counter {
        margin-left: auto;
        flex: 0 0 auto;
        font-size: 0.74rem;
        color: rgba(255,255,255,0.6);
        letter-spacing: 1px;
        padding-left: 8px;
      }
      .ms-fav-gallery-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin: 0 0 14px;
      }
      .ms-fav-gallery-title {
        margin: 0;
        font-size: 1rem;
        color: #f6e7be;
        letter-spacing: 0.04em;
      }
      .ms-fav-gallery-sub {
        font-size: 0.78rem;
        color: rgba(244,239,230,0.62);
      }
      @media (max-width: 780px) {
        .ms-hero-stage { flex-direction: column; align-items: stretch; min-height: auto; }
        .ms-hero-media-wrap {
          position: relative;
          right: auto; top: auto; bottom: auto;
          width: calc(100% - 28px);
          height: 180px;
          margin: 14px auto 0;
        }
        .ms-hero-content { width: 100%; padding: 16px 18px 18px; }
        .ms-hero-overlay {
          background: linear-gradient(180deg, rgba(10,10,18,0.45) 0%, rgba(10,10,18,0.92) 100%);
        }
      }
      .ms-header-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .ms-card {
        transition: transform 0.25s ease, box-shadow 0.25s ease;
      }
      .ms-card:hover {
        transform: translateY(-4px) rotate(-0.4deg);
        box-shadow: 0 14px 30px rgba(0,0,0,0.4);
      }
      .ms-card:nth-child(even):hover {
        transform: translateY(-4px) rotate(0.4deg);
      }
      .ms-perspectives {
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 12px;
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ms-perspective-item {
        font-size: 0.82rem;
        line-height: 1.4;
        color: rgba(244,239,230,0.88);
        padding-left: 8px;
        border-left: 2px solid #e4c15a;
      }
      .ms-perspective-author {
        font-size: 0.72rem;
        color: #e4c15a;
        margin-bottom: 2px;
        font-weight: 600;
      }
      .ms-perspective-form {
        display: flex;
        gap: 6px;
        margin-top: 2px;
      }
      .ms-live-banner {
        position: fixed;
        bottom: 22px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10002;
        background: rgba(22, 22, 38, 0.96);
        border: 1px solid rgba(255, 94, 149, 0.55);
        color: #fff;
        padding: 12px 16px;
        border-radius: 14px;
        display: flex;
        align-items: center;
        gap: 12px;
        box-shadow: 0 18px 40px rgba(0,0,0,0.55);
        backdrop-filter: blur(10px);
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 0.88rem;
      }
      .ms-float-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 10005;
        overflow: hidden;
      }
      .ms-float-emoji {
        position: absolute;
        bottom: 12%;
        font-size: 2rem;
        animation: msFloatUp 2.2s ease-out forwards;
        filter: drop-shadow(0 6px 12px rgba(0,0,0,0.45));
      }
      @keyframes msFloatUp {
        0% { opacity: 0; transform: translateY(0) scale(0.7); }
        15% { opacity: 1; transform: translateY(-30px) scale(1.15); }
        100% { opacity: 0; transform: translateY(-280px) scale(0.95); }
      }
      .ms-btn-pink {
        background: linear-gradient(135deg, #ff5e95, #d9487d);
        color: #fff;
        border: none;
      }
      .ms-slideshow {
        position: fixed;
        inset: 0;
        z-index: 10003;
        background: radial-gradient(circle at center, #14121d 0%, #07060b 100%);
        display: none;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .ms-slideshow.is-open { display: flex; }
      .ms-tape-header {
        position: fixed;
        top: 22px;
        left: 0;
        right: 0;
        text-align: center;
        z-index: 4;
        pointer-events: none;
        padding: 0 20px;
      }
      .ms-tape-eyebrow {
        font-size: 0.72rem;
        letter-spacing: 3px;
        text-transform: uppercase;
        color: #e4c15a;
        margin-bottom: 4px;
      }
      .ms-tape-status { font-size: 0.85rem; color: rgba(255,255,255,0.72); }
      .ms-tape-viewport {
        position: relative;
        width: 100%;
        padding: 28px 0;
        overflow: hidden;
        background: #0d0c12;
        border-top: 2px solid rgba(228,193,90,0.22);
        border-bottom: 2px solid rgba(228,193,90,0.22);
        box-shadow: inset 0 0 60px rgba(0,0,0,0.85), 0 20px 60px rgba(0,0,0,0.7);
      }
      .ms-tape-viewport::before,
      .ms-tape-viewport::after {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        height: 14px;
        z-index: 3;
        pointer-events: none;
        background-image: repeating-linear-gradient(
          90deg,
          transparent 0 18px,
          rgba(255,255,255,0.16) 18px 34px,
          transparent 34px 52px
        );
      }
      .ms-tape-viewport::before { top: 7px; }
      .ms-tape-viewport::after { bottom: 7px; }
      .ms-tape-track {
        display: flex;
        align-items: stretch;
        gap: 24px;
        padding: 0 24px;
        width: max-content;
        will-change: transform;
      }
      .ms-tape-frame {
        flex: 0 0 360px;
        background: #171521;
        border: 1px solid rgba(255,255,255,0.14);
        border-radius: 14px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        cursor: pointer;
        box-shadow: 0 12px 32px rgba(0,0,0,0.55);
        transition: transform 0.25s ease, border-color 0.25s ease;
      }
      .ms-tape-frame:hover {
        transform: scale(1.03);
        border-color: rgba(255, 94, 149, 0.7);
      }
      .ms-tape-frame-media {
        width: 100%;
        height: 290px;
        background: #0a090f;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        color: rgba(255,255,255,0.5);
        font-size: 0.85rem;
      }
      .ms-tape-frame-media img,
      .ms-tape-frame-media video {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .ms-tape-frame-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
      .ms-tape-frame-date {
        font-size: 0.72rem;
        letter-spacing: 1.5px;
        text-transform: uppercase;
        color: #e4c15a;
      }
      .ms-tape-frame-title {
        margin: 0;
        font-size: 1.05rem;
        color: #fff6de;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ms-tape-frame-desc {
        margin: 0;
        font-size: 0.82rem;
        color: rgba(255,255,255,0.72);
        line-height: 1.35;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .ms-tape-controls {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 4;
        display: flex;
        align-items: center;
        gap: 10px;
        background: rgba(16,14,24,0.85);
        border: 1px solid rgba(255,255,255,0.18);
        padding: 8px 14px;
        border-radius: 999px;
        backdrop-filter: blur(10px);
        box-shadow: 0 12px 30px rgba(0,0,0,0.6);
      }
      @media (max-width: 600px) {
        .ms-tape-frame { flex: 0 0 280px; }
        .ms-tape-frame-media { height: 220px; }
      }
    `;
    document.head.appendChild(style);
  }

  function spawnFloatingEmoji(icon) {
    let layer = document.getElementById('ms-float-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'ms-float-layer';
      layer.className = 'ms-float-layer';
      document.body.appendChild(layer);
    }
    for (let i = 0; i < 3; i++) {
      const span = document.createElement('span');
      span.className = 'ms-float-emoji';
      span.textContent = icon;
      span.style.left = `${28 + Math.random() * 44}%`;
      span.style.animationDelay = `${i * 0.14}s`;
      layer.appendChild(span);
      span.addEventListener('animationend', () => span.remove());
    }
  }

  function showLiveInvite(senderName, memoryId, memoryTitle) {
    const existing = document.getElementById('ms-live-banner');
    if (existing) existing.remove();

    const banner = document.createElement('div');
    banner.id = 'ms-live-banner';
    banner.className = 'ms-live-banner';
    banner.innerHTML = `
      <span>✨ <strong>${esc(senderName)}</strong> quiere revivir <em>"${esc(memoryTitle)}"</em> contigo</span>
      <button type="button" class="ms-btn ms-btn-pink" id="ms-live-accept" style="padding:6px 12px;">Ver juntos</button>
      <button type="button" class="ms-btn ms-btn-ghost" id="ms-live-dismiss" style="padding:6px 10px;">✕</button>
    `;
    document.body.appendChild(banner);

    const timer = setTimeout(() => banner.remove(), 14000);
    banner.querySelector('#ms-live-dismiss')?.addEventListener('click', () => {
      clearTimeout(timer);
      banner.remove();
    });
    banner.querySelector('#ms-live-accept')?.addEventListener('click', () => {
      clearTimeout(timer);
      banner.remove();
      const all = getAllOrderedByChapter();
      const idx = all.findIndex((m) => m.id === memoryId);
      if (idx >= 0) openViewer(idx, all);
    });
  }

  function setupRealtime() {
    const auth = getAuth();
    const sb = getSb();
    if (!sb || !auth.spaceId || !auth.user?.id) return;
    if (state.liveChannel && state.liveSpaceId === auth.spaceId) return;

    if (state.liveChannel) {
      sb.removeChannel(state.liveChannel);
      state.liveChannel = null;
    }

    state.liveSpaceId = auth.spaceId;
    const channel = sb.channel(`eternia-live-${auth.spaceId}`, {
      config: { broadcast: { self: false } }
    });

    channel
      .on('broadcast', { event: 'watch_invite' }, ({ payload }) => {
        if (!payload?.memoryId) return;
        showLiveInvite(payload.fromName || 'Tu pareja', payload.memoryId, payload.title || 'un recuerdo');
      })
      .on('broadcast', { event: 'floating_reaction' }, ({ payload }) => {
        if (!payload?.icon) return;
        spawnFloatingEmoji(payload.icon);
      })
      .on('broadcast', { event: 'memories_changed' }, () => {
        if (state.container) {
          loadAll().then(() => {
            if (state.viewerIndex >= 0) renderViewer();
          });
        }
        window.EterniaAlbums?.refresh?.();
        window.EterniaFuture?.refresh?.();
        window.EterniaMailbox?.refresh?.();
      })
      .subscribe();

    state.liveChannel = channel;
  }

  function broadcastEvent(event, payload) {
    if (!state.liveChannel) return;
    state.liveChannel.send({ type: 'broadcast', event, payload }).catch(() => {});
  }

  async function getSignedUrl(storagePath) {
    if (!storagePath) return '';
    const cached = state.signedUrlCache.get(storagePath);
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.url;
    const { data, error } = await getSb().storage.from(BUCKET).createSignedUrl(storagePath, 3600);
    if (error || !data?.signedUrl) return '';
    state.signedUrlCache.set(storagePath, { url: data.signedUrl, expiresAt: Date.now() + 3600 * 1000 });
    return data.signedUrl;
  }

  async function resolveMediaUrl(memory) {
    if (!memory) return '';
    if (memory.storage_path) return await getSignedUrl(memory.storage_path);
    return memory.external_url || '';
  }

  function populateChapterSelect(selectedId = '') {
    const sel = document.getElementById('ms-chapter-input');
    if (!sel) return;
    sel.innerHTML =
      `<option value="">— Sin capítulo asignado —</option>` +
      state.chapters
        .map((c) => {
          const num = String(c.chapter_number).padStart(2, '0');
          return `<option value="${esc(c.id)}" ${c.id === selectedId ? 'selected' : ''}>Cap. ${num} — ${esc(c.title)}</option>`;
        })
        .join('');
  }

  function ensureModals() {
    injectStyles();
    if (state.modalsMounted) return;
    state.modalsMounted = true;

    const formModal = document.createElement('div');
    formModal.id = 'ms-form-modal';
    formModal.className = 'ms-modal';
    formModal.innerHTML = `
      <div class="ms-modal-card">
        <h3 id="ms-form-title" style="margin:0 0 14px;color:#f6e7be;">Agregar recuerdo</h3>
        <form id="ms-form">
          <div class="ms-form-group" id="ms-source-type-wrap">
            <label for="ms-source-type">Tipo de contenido</label>
            <select id="ms-source-type" class="ms-select">
              <option value="file">Subir foto o video desde mi dispositivo</option>
              <option value="external_image">Imagen desde enlace externo (https://)</option>
              <option value="external_video">Video desde enlace externo (https://)</option>
              <option value="external_link">Enlace general (https://)</option>
            </select>
          </div>
          <div class="ms-form-group" id="ms-file-wrap">
            <label for="ms-file-input">Archivo (máx. 50 MB)</label>
            <input type="file" id="ms-file-input" class="ms-input" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime" />
          </div>
          <div class="ms-form-group" id="ms-url-wrap" hidden>
            <label for="ms-url-input">Enlace externo (solo https://)</label>
            <input type="url" id="ms-url-input" class="ms-input" placeholder="https://..." />
          </div>
          <div class="ms-form-group">
            <label for="ms-chapter-input">Capítulo (Nuestra historia)</label>
            <select id="ms-chapter-input" class="ms-select">
              <option value="">— Sin capítulo asignado —</option>
            </select>
          </div>
          <div class="ms-form-group">
            <label for="ms-title-input">Título</label>
            <input type="text" id="ms-title-input" class="ms-input" required maxlength="140" placeholder="Un nombre para este recuerdo" />
          </div>
          <div class="ms-form-group">
            <label for="ms-desc-input">Descripción</label>
            <textarea id="ms-desc-input" class="ms-textarea" rows="3" placeholder="Cuenta la historia detrás de este momento…"></textarea>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="ms-form-group">
              <label for="ms-date-input">Fecha del recuerdo</label>
              <input type="date" id="ms-date-input" class="ms-input" required />
            </div>
            <div class="ms-form-group">
              <label for="ms-cat-input">Categoría</label>
              <select id="ms-cat-input" class="ms-select">
                ${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
              </select>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
            <button type="button" class="ms-btn ms-btn-ghost" id="ms-form-cancel">Cancelar</button>
            <button type="submit" class="ms-btn" id="ms-form-submit">Guardar recuerdo</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(formModal);

    const viewer = document.createElement('div');
    viewer.id = 'ms-viewer-modal';
    viewer.className = 'ms-modal';
    viewer.innerHTML = `
      <div class="ms-viewer-card">
        <div class="ms-viewer-media">
          <button type="button" class="ms-viewer-nav prev" id="ms-viewer-prev" aria-label="Anterior">‹</button>
          <div id="ms-viewer-stage" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;"></div>
          <button type="button" class="ms-viewer-nav next" id="ms-viewer-next" aria-label="Siguiente">›</button>
        </div>
        <aside class="ms-viewer-side">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <h3 id="ms-viewer-title" style="margin:0;color:#f6e7be;"></h3>
              <p id="ms-viewer-meta" style="margin:4px 0 0;font-size:0.78rem;color:rgba(244,239,230,0.62);"></p>
            </div>
            <button type="button" class="ms-btn ms-btn-ghost" id="ms-viewer-close" style="padding:4px 10px;">✕</button>
          </div>
          <p id="ms-viewer-desc" style="margin:0;font-size:0.9rem;line-height:1.45;white-space:pre-wrap;"></p>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button type="button" class="ms-btn ms-btn-pink" id="ms-watch-together-btn" style="font-size:0.78rem;padding:6px 12px;">✨ Revivir juntos</button>
            <button type="button" class="ms-btn ms-btn-ghost" id="ms-viewer-fav-btn" style="font-size:0.78rem;padding:6px 12px;">☆ Favorito</button>
          </div>
          <div id="ms-viewer-reactions" class="ms-reactions"></div>
          <div class="ms-perspectives" id="ms-perspectives-box">
            <div style="font-size:0.76rem;color:#e4c15a;letter-spacing:0.6px;text-transform:uppercase;">Lo que recuerda cada uno</div>
            <div id="ms-perspectives-list" style="display:flex;flex-direction:column;gap:6px;"></div>
            <form id="ms-perspective-form" class="ms-perspective-form">
              <input type="text" id="ms-perspective-input" class="ms-input" style="flex:1;font-size:0.8rem;" placeholder="Escribe tu versión de este día…" maxlength="400" />
              <button type="submit" class="ms-btn ms-btn-ghost" style="padding:4px 10px;font-size:0.78rem;">Guardar</button>
            </form>
          </div>
          <div id="ms-viewer-owner-actions" style="display:flex;gap:8px;"></div>
          <hr style="border:0;border-top:1px solid rgba(255,255,255,0.1);width:100%;" />
          <div style="font-size:0.82rem;color:#e4c15a;">Comentarios</div>
          <div id="ms-comments-list" class="ms-comments-list"></div>
          <form id="ms-comment-form" style="display:flex;gap:6px;margin-top:auto;">
            <input type="text" id="ms-comment-input" class="ms-input" style="flex:1;" placeholder="Escribe un comentario…" maxlength="1000" required />
            <button type="submit" class="ms-btn">Enviar</button>
          </form>
        </aside>
      </div>
    `;
    document.body.appendChild(viewer);

    const slideshow = document.createElement('div');
    slideshow.id = 'ms-slideshow';
    slideshow.className = 'ms-slideshow';
    slideshow.innerHTML = `
      <div class="ms-tape-header">
        <div class="ms-tape-eyebrow">✦ Cinta de todos los capítulos</div>
        <div class="ms-tape-status" id="ms-tape-status">Reproduciendo · Haz clic en un recuerdo para abrirlo</div>
      </div>
      <div class="ms-tape-viewport" id="ms-tape-viewport">
        <div class="ms-tape-track" id="ms-tape-track"></div>
      </div>
      <div class="ms-tape-controls">
        <button type="button" class="ms-btn ms-btn-ghost" id="ms-slide-prev" title="Anterior">‹</button>
        <button type="button" class="ms-btn ms-btn-pink" id="ms-slide-toggle">Pausar</button>
        <button type="button" class="ms-btn ms-btn-ghost" id="ms-slide-next" title="Siguiente">›</button>
        <button type="button" class="ms-btn ms-btn-ghost" id="ms-slide-close">Salir</button>
      </div>
    `;
    document.body.appendChild(slideshow);

    const toastEl = document.createElement('div');
    toastEl.id = 'ms-toast';
    toastEl.className = 'ms-toast';
    document.body.appendChild(toastEl);

    document.getElementById('ms-source-type')?.addEventListener('change', (e) => {
      const isFile = e.target.value === 'file';
      document.getElementById('ms-file-wrap').hidden = !isFile;
      document.getElementById('ms-url-wrap').hidden = isFile;
    });
    document.getElementById('ms-form-cancel')?.addEventListener('click', closeForm);
    document.getElementById('ms-form')?.addEventListener('submit', handleFormSubmit);
    document.getElementById('ms-viewer-close')?.addEventListener('click', closeViewer);
    document.getElementById('ms-viewer-prev')?.addEventListener('click', () => stepViewer(-1));
    document.getElementById('ms-viewer-next')?.addEventListener('click', () => stepViewer(1));
    document.getElementById('ms-comment-form')?.addEventListener('submit', handleCommentSubmit);
    document.getElementById('ms-perspective-form')?.addEventListener('submit', handlePerspectiveSubmit);
    document.getElementById('ms-viewer-fav-btn')?.addEventListener('click', async () => {
      const m = getCurrentViewerMemory();
      if (!m) return;
      await toggleFavorite(m.id);
      renderViewer();
    });
    document.getElementById('ms-watch-together-btn')?.addEventListener('click', () => {
      const m = getCurrentViewerMemory();
      if (!m) return;
      const auth = getAuth();
      broadcastEvent('watch_invite', {
        fromName: auth.displayName || 'Tu pareja',
        memoryId: m.id,
        title: m.title
      });
      toast('Invitación enviada para revivir este recuerdo juntos ✨', 3500);
    });

    document.getElementById('ms-slide-close')?.addEventListener('click', closeSlideshow);
    document.getElementById('ms-slide-prev')?.addEventListener('click', () => nudgeTape(-1));
    document.getElementById('ms-slide-next')?.addEventListener('click', () => nudgeTape(1));
    document.getElementById('ms-slide-toggle')?.addEventListener('click', toggleSlideshowPause);

    if (!state.keyboardBound) {
      state.keyboardBound = true;
      document.addEventListener('keydown', (e) => {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

        if (state.tapeOpen) {
          if (e.key === 'Escape') closeSlideshow();
          if (e.key === 'ArrowRight') nudgeTape(1);
          if (e.key === 'ArrowLeft') nudgeTape(-1);
          if (e.key === ' ') {
            e.preventDefault();
            toggleSlideshowPause();
          }
          return;
        }
        if (state.viewerIndex >= 0) {
          if (e.key === 'Escape') closeViewer();
          if (e.key === 'ArrowRight') stepViewer(1);
          if (e.key === 'ArrowLeft') stepViewer(-1);
        }
      });
    }
  }

  function renderShell(target) {
    ensureModals();
    state.container = target || document.getElementById('world-stage-content') || document.getElementById('view-world-stage');
    if (!state.container) return;

    state.container.innerHTML = `
      <section class="ms-world" aria-label="Recuerdos compartidos">
        <header class="ms-header">
          <div class="ms-brand">
            <h2 class="ms-brand-title">✦ RECUERDOS</h2>
            <span class="ms-presence">
              <span class="ms-presence-dot"></span>
              <span id="ms-presence-text">Universo privado</span>
            </span>
          </div>

          <nav class="ms-nav-tabs" aria-label="Áreas de Recuerdos">
            <button type="button" class="ms-tab is-active" data-ms-tab="gallery">Favoritos</button>
            <button type="button" class="ms-tab" data-ms-tab="chat">Conversaciones</button>
            <button type="button" class="ms-tab" data-ms-tab="timeline">Historia</button>
          </nav>

          <div class="ms-header-actions">
            <button type="button" class="ms-btn ms-btn-ghost" id="ms-btn-slideshow">▶ Revivir cinta</button>
            <button type="button" class="ms-btn" id="ms-btn-new">+ Agregar recuerdo</button>
          </div>
        </header>

        <div class="ms-toolbar" id="ms-toolbar">
          <input type="search" id="ms-search" class="ms-input ms-search" placeholder="Buscar en favoritos…" />
          <select id="ms-filter-category" class="ms-select">
            <option value="all">Todas las categorías</option>
            ${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
          </select>
          <select id="ms-filter-type" class="ms-select">
            <option value="all">Todo tipo</option>
            <option value="image">Fotos</option>
            <option value="video">Videos</option>
            <option value="link">Enlaces</option>
          </select>
        </div>

        <main class="ms-body">
          <section class="ms-view is-active" data-ms-view="gallery">
            <div id="ms-hero-root"></div>
            <div class="ms-fav-gallery-head">
              <h3 class="ms-fav-gallery-title">★ Recuerdos favoritos</h3>
              <span class="ms-fav-gallery-sub">Todos tus recuerdos organizados por capítulo viven en <strong>Nuestra historia</strong>.</span>
            </div>
            <div id="ms-grid" class="ms-grid"></div>
          </section>

          <section class="ms-view" data-ms-view="chat">
            <div id="ms-chat-root" class="ms-empty">
              El chat privado en tiempo real se integra aquí en la <strong>Etapa 5</strong>.
            </div>
          </section>

          <section class="ms-view" data-ms-view="timeline">
            <div id="ms-timeline" class="ms-timeline"></div>
          </section>
        </main>
      </section>
    `;

    state.container.querySelector('#ms-btn-new')?.addEventListener('click', () => openForm());
    state.container.querySelector('#ms-btn-slideshow')?.addEventListener('click', openSlideshow);
    state.container.querySelectorAll('.ms-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.msTab));
    });
    state.container.querySelector('#ms-search')?.addEventListener('input', (e) => {
      state.search = e.target.value.trim().toLowerCase();
      renderList();
    });
    state.container.querySelector('#ms-filter-category')?.addEventListener('change', (e) => {
      state.filterCategory = e.target.value;
      renderList();
    });
    state.container.querySelector('#ms-filter-type')?.addEventListener('change', (e) => {
      state.filterType = e.target.value;
      renderList();
    });

    setupRealtime();
    loadAll();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    if (window.EterniaMemoriesHub?.getActiveTab?.() !== 'gallery') {
      window.EterniaMemoriesHub?.switchTab?.('gallery');
    }
    if (!state.container) return;
    state.container.querySelectorAll('.ms-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.msTab === tab));
    state.container.querySelectorAll('.ms-view').forEach((v) => v.classList.toggle('is-active', v.dataset.msView === tab));
    const toolbar = state.container.querySelector('#ms-toolbar');
    if (toolbar) toolbar.style.display = tab === 'chat' ? 'none' : 'flex';
    if (tab === 'timeline') loadAll();
  }

  function getFilteredFavorites() {
    return state.memories.filter((m) => {
      if (m.is_deleted) return false;
      if (!state.favoritesSet.has(m.id)) return false; // Solo favoritos en Galería
      if (state.filterCategory !== 'all' && m.category !== state.filterCategory) return false;
      if (state.filterType === 'image' && !['image', 'external_image'].includes(m.media_type)) return false;
      if (state.filterType === 'video' && !['video', 'external_video'].includes(m.media_type)) return false;
      if (state.filterType === 'link' && m.media_type !== 'external_link') return false;
      if (state.search) {
        const hay = `${m.title} ${m.description || ''} ${chapterLabel(m.chapter_id)}`.toLowerCase();
        if (!hay.includes(state.search)) return false;
      }
      return true;
    });
  }

  /* ===== CARRUSEL CINTA ("UN DÍA COMO HOY") — TODOS LOS CAPÍTULOS ===== */
  function stopHeroLoop() {
    if (state.heroRafId !== null) {
      cancelAnimationFrame(state.heroRafId);
      state.heroRafId = null;
    }
    state.heroLastTs = 0;
  }

  function updateHeroProgressBar() {
    const bar = document.getElementById('ms-hero-progress-bar');
    if (!bar) return;
    const pct = Math.min(100, Math.max(0, (state.heroElapsed / HERO_DURATION_MS) * 100));
    bar.style.width = `${pct}%`;
  }

  function startHeroLoop() {
    stopHeroLoop();
    if (state.heroPaused || state.heroList.length < 2) return;

    const tick = (ts) => {
      if (state.heroPaused || state.heroList.length < 2 || !document.getElementById('ms-hero-carousel')) {
        stopHeroLoop();
        return;
      }
      if (!state.heroLastTs) state.heroLastTs = ts;
      const dt = Math.min(100, ts - state.heroLastTs);
      state.heroLastTs = ts;

      state.heroElapsed += dt;
      if (state.heroElapsed >= HERO_DURATION_MS) {
        state.heroElapsed = 0;
        state.heroIndex = (state.heroIndex + 1) % state.heroList.length;
        updateHeroSlide(true);
      }
      updateHeroProgressBar();
      state.heroRafId = requestAnimationFrame(tick);
    };

    state.heroRafId = requestAnimationFrame(tick);
  }

  async function updateHeroSlide(resetProgress = true) {
    const list = state.heroList;
    if (!list.length) return;
    state.heroIndex = (state.heroIndex + list.length) % list.length;
    const m = list[state.heroIndex];

    if (resetProgress) {
      state.heroElapsed = 0;
      updateHeroProgressBar();
    }

    const chText = chapterLabel(m.chapter_id);
    const eyebrowText = `✦ ${chText} · ${formatChapterDate(m.memory_date)}`;

    const eyebrowEl = document.getElementById('ms-hero-eyebrow');
    const titleEl = document.getElementById('ms-hero-title');
    const descEl = document.getElementById('ms-hero-desc');
    const counterEl = document.getElementById('ms-hero-counter');
    const bgEl = document.getElementById('ms-hero-bg');
    const mediaEl = document.getElementById('ms-hero-media-wrap');

    if (eyebrowEl) eyebrowEl.textContent = eyebrowText;
    if (titleEl) titleEl.textContent = m.title;
    if (descEl) {
      descEl.textContent = m.description
        ? `${m.description.slice(0, 150)}${m.description.length > 150 ? '…' : ''}`
        : '';
    }
    if (counterEl) counterEl.textContent = `${state.heroIndex + 1} / ${list.length}`;

    document.querySelectorAll('.ms-hero-thumb').forEach((btn, idx) => {
      const active = idx === state.heroIndex;
      btn.classList.toggle('is-active', active);
      if (active) {
        btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    });

    if (!mediaEl) return;
    if (m.media_type === 'external_link') {
      mediaEl.innerHTML = `<span style="color:rgba(255,255,255,0.7);font-size:0.9rem;">🔗 ${esc(new URL(m.external_url).hostname)}</span>`;
      if (bgEl) bgEl.style.backgroundImage = '';
      return;
    }

    const url = await resolveMediaUrl(m);
    if (state.heroList[state.heroIndex]?.id !== m.id) return;

    if (!url) {
      mediaEl.innerHTML = `<span style="color:rgba(255,255,255,0.5);">Sin vista previa</span>`;
      if (bgEl) bgEl.style.backgroundImage = '';
      return;
    }

    if (m.media_type === 'image' || m.media_type === 'external_image') {
      if (bgEl) bgEl.style.backgroundImage = `url("${url.replace(/"/g, '\\"')}")`;
      mediaEl.innerHTML = `<img src="${esc(url)}" alt="${esc(m.title)}" />`;
    } else {
      if (bgEl) bgEl.style.backgroundImage = '';
      mediaEl.innerHTML = `<video src="${esc(url)}" muted loop playsInline ${state.heroPaused ? '' : 'autoplay'}></video>`;
    }
  }

  function toggleHeroPause() {
    state.heroPaused = !state.heroPaused;
    const card = document.getElementById('ms-hero-carousel');
    const btn = document.getElementById('ms-hero-pause');
    if (card) card.classList.toggle('is-paused', state.heroPaused);
    if (btn) btn.textContent = state.heroPaused ? '▶ Reanudar' : '⏸ Pausar';

    const mediaEl = document.getElementById('ms-hero-media-wrap');
    mediaEl?.querySelectorAll('video').forEach((v) => {
      if (state.heroPaused) v.pause();
      else v.play().catch(() => {});
    });

    if (state.heroPaused) stopHeroLoop();
    else startHeroLoop();
  }

  async function renderHero(list) {
    const heroRoot = document.getElementById('ms-hero-root');
    if (!heroRoot) return;
    stopHeroLoop();

    state.heroList = list;
    if (!list.length) {
      heroRoot.innerHTML = '';
      return;
    }
    if (state.heroIndex >= list.length) state.heroIndex = 0;

    heroRoot.innerHTML = `
      <section class="ms-hero-carousel ${state.heroPaused ? 'is-paused' : ''}" id="ms-hero-carousel" aria-label="Cinta de todos los capítulos">
        <div class="ms-hero-stage" id="ms-hero-stage">
          <div class="ms-hero-bg" id="ms-hero-bg"></div>
          <div class="ms-hero-overlay"></div>
          <div class="ms-hero-content">
            <div class="ms-hero-eyebrow" id="ms-hero-eyebrow"></div>
            <h3 class="ms-hero-title" id="ms-hero-title"></h3>
            <p class="ms-hero-desc" id="ms-hero-desc"></p>
            <div class="ms-hero-actions">
              <button type="button" class="ms-btn ms-btn-pink" id="ms-hero-open">Revivir momento</button>
              <button type="button" class="ms-btn ms-btn-ghost" id="ms-hero-prev" title="Anterior">‹</button>
              <button type="button" class="ms-btn ms-btn-ghost" id="ms-hero-pause">${state.heroPaused ? '▶ Reanudar' : '⏸ Pausar'}</button>
              <button type="button" class="ms-btn ms-btn-ghost" id="ms-hero-next" title="Siguiente">›</button>
            </div>
          </div>
          <div class="ms-hero-media-wrap" id="ms-hero-media-wrap"></div>
        </div>
        <div class="ms-hero-progress">
          <div class="ms-hero-progress-bar" id="ms-hero-progress-bar"></div>
        </div>
        <div class="ms-hero-strip" id="ms-hero-strip">
          ${list.map((m, i) => `
            <button type="button" class="ms-hero-thumb ${i === state.heroIndex ? 'is-active' : ''}" data-hero-idx="${i}" title="${esc(m.title)}">
              <span>${m.media_type === 'external_link' ? '🔗' : '✦'}</span>
            </button>
          `).join('')}
          <span class="ms-hero-counter" id="ms-hero-counter">${state.heroIndex + 1} / ${list.length}</span>
        </div>
      </section>
    `;

    const openCurrent = () => openViewer(state.heroIndex, state.heroList);

    heroRoot.querySelector('#ms-hero-open')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openCurrent();
    });
    heroRoot.querySelector('#ms-hero-prev')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.heroIndex = (state.heroIndex - 1 + list.length) % list.length;
      updateHeroSlide(true);
      if (!state.heroPaused) startHeroLoop();
    });
    heroRoot.querySelector('#ms-hero-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.heroIndex = (state.heroIndex + 1) % list.length;
      updateHeroSlide(true);
      if (!state.heroPaused) startHeroLoop();
    });
    heroRoot.querySelector('#ms-hero-pause')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleHeroPause();
    });
    heroRoot.querySelector('#ms-hero-stage')?.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openCurrent();
    });
    heroRoot.querySelectorAll('.ms-hero-thumb').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.heroIndex = Number(btn.dataset.heroIdx);
        updateHeroSlide(true);
        if (!state.heroPaused) startHeroLoop();
      });
    });

    await updateHeroSlide(false);
    updateHeroProgressBar();
    startHeroLoop();

    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m.media_type === 'external_link') continue;
      const thumb = heroRoot.querySelector(`.ms-hero-thumb[data-hero-idx="${i}"]`);
      if (!thumb) continue;
      const url = await resolveMediaUrl(m);
      if (!url) continue;
      if (m.media_type === 'image' || m.media_type === 'external_image') {
        thumb.innerHTML = `<img src="${esc(url)}" alt="${esc(m.title)}" loading="lazy" />`;
      } else {
        thumb.innerHTML = `<video src="${esc(url)}" muted preload="metadata"></video>`;
      }
    }
  }

  async function loadAll() {
    const auth = getAuth();
    if (!auth.spaceId || !auth.user?.id) {
      const grid = document.getElementById('ms-grid');
      if (grid) grid.innerHTML = '<div class="ms-empty" style="grid-column:1/-1;">Inicia sesión para cargar los recuerdos compartidos.</div>';
      return;
    }
    const sb = getSb();

    const [profRes, chRes, memRes, comRes, reactRes, favRes, letRes, futRes, entRes] = await Promise.all([
      sb.from('profiles').select('id, display_name, avatar_url'),
      sb.from('memory_chapters').select('*').order('chapter_number', { ascending: true }).order('created_at', { ascending: true }),
      sb.from('memories').select('*').eq('space_id', auth.spaceId).eq('is_deleted', false)
        .order('memory_date', { ascending: false }).order('created_at', { ascending: false }),
      sb.from('memory_comments').select('*').eq('space_id', auth.spaceId).order('created_at', { ascending: true }),
      sb.from('memory_reactions').select('*').eq('space_id', auth.spaceId),
      sb.from('user_favorites').select('memory_id').eq('space_id', auth.spaceId).eq('user_id', auth.user.id),
      sb.from('memory_letters_mailbox').select('*').eq('is_draft', false).order('created_at', { ascending: false }),
      sb.from('future_memories').select('*').order('created_at', { ascending: false }),
      sb.from('chapter_entries').select('*').order('entry_date', { ascending: false })
    ]);

    state.profilesById.clear();
    (profRes.data || []).forEach((p) => state.profilesById.set(p.id, p));

    state.chapters = chRes.data || [];
    state.chaptersById.clear();
    state.chapters.forEach((c) => state.chaptersById.set(c.id, c));

    state.memories = memRes.data || [];
    state.letters = letRes?.error ? [] : (letRes?.data || []);
    state.futureItems = futRes?.error ? [] : (futRes?.data || []);
    state.chapterEntries = entRes?.error ? [] : (entRes?.data || []);

    state.commentsByMemory.clear();
    (comRes.data || []).forEach((c) => {
      if (!state.commentsByMemory.has(c.memory_id)) state.commentsByMemory.set(c.memory_id, []);
      state.commentsByMemory.get(c.memory_id).push(c);
    });

    state.reactionsByMemory.clear();
    (reactRes.data || []).forEach((r) => {
      if (!state.reactionsByMemory.has(r.memory_id)) state.reactionsByMemory.set(r.memory_id, []);
      state.reactionsByMemory.get(r.memory_id).push(r);
    });

    state.favoritesSet = new Set((favRes.data || []).map((f) => f.memory_id));

    const pText = document.getElementById('ms-presence-text');
    if (pText) pText.textContent = 'Anthony & Camila';

    renderList();
  }

  async function renderList() {
    const grid = document.getElementById('ms-grid');
    const timeline = document.getElementById('ms-timeline');
    if (!grid || !timeline) return;

    const allOrdered = getAllOrderedByChapter();
    const favList = getFilteredFavorites();

    // El carrusel cinta SIEMPRE muestra todos los recuerdos de todos los capítulos
    renderHero(allOrdered);

    // La línea de tiempo (Historia) reúne recuerdos, entradas de álbum, cartas y planes futuros
    const timelineEvents = [
      ...allOrdered.map((m, idx) => ({
        kind: 'memory',
        idx,
        date: m.memory_date || m.created_at || '',
        eyebrow: `${chapterLabel(m.chapter_id)} · ${formatChapterDate(m.memory_date)} · ${authorName(m.created_by, m.author_name)}`,
        title: m.title,
        desc: m.description || ''
      })),
      ...(state.chapterEntries || []).map((en) => ({
        kind: 'album_entry',
        chapterId: en.chapter_id,
        date: en.entry_date || en.created_at || '',
        eyebrow: `📖 ${chapterLabel(en.chapter_id)} · ${formatChapterDate(en.entry_date || String(en.created_at || '').slice(0, 10))} · ${en.author_name || 'ETERNIA'}`,
        title: en.title,
        desc: en.story || ''
      })),
      ...(state.letters || []).map((l) => ({
        kind: 'letter',
        date: (l.open_at || l.created_at || '').slice(0, 10),
        eyebrow: `${l.is_locked ? '🔒 Carta programada' : '💌 Carta del buzón'} · ${formatChapterDate((l.open_at || l.created_at || '').slice(0, 10))} · ${l.sender_name || 'ETERNIA'}`,
        title: l.is_locked ? 'Una carta espera ser descubierta…' : l.title,
        desc: l.is_locked ? `Se abrirá el ${new Date(l.open_at).toLocaleString('es-PE')}.` : 'Toca para abrirla en el Buzón.'
      })),
      ...(state.futureItems || []).map((f) => ({
        kind: 'future',
        date: (f.target_date || f.created_at || '').slice(0, 10),
        eyebrow: `✨ Próximo capítulo (${f.status === 'realizada' ? 'Realizada' : 'Planeada'}) · ${formatChapterDate((f.target_date || f.created_at || '').slice(0, 10))}`,
        title: f.title,
        desc: f.description || ''
      }))
    ].sort((a, b) => String(b.date).localeCompare(String(a.date)));

    if (timelineEvents.length === 0) {
      timeline.innerHTML = `<div class="ms-empty">La línea temporal se llenará a medida que guarden momentos juntos.</div>`;
    } else {
      timeline.innerHTML = timelineEvents.map((ev, i) => `
        <article class="ms-timeline-item" data-tl-idx="${i}">
          <div style="font-size:0.78rem;color:#e4c15a;margin-bottom:4px;">${esc(ev.eyebrow)}</div>
          <h3 style="margin:0 0 6px;color:#f6e7be;font-size:1rem;">${esc(ev.title)}</h3>
          ${ev.desc ? `<p style="margin:0;font-size:0.86rem;color:rgba(244,239,230,0.78);">${esc(ev.desc)}</p>` : ''}
        </article>
      `).join('');

      timeline.querySelectorAll('.ms-timeline-item').forEach((item) => {
        item.addEventListener('click', () => {
          const ev = timelineEvents[Number(item.dataset.tlIdx)];
          if (!ev) return;
          if (ev.kind === 'memory') {
            openViewer(ev.idx, allOrdered);
          } else if (ev.kind === 'letter') {
            window.EterniaMemoriesHub?.switchTab?.('mailbox');
          } else if (ev.kind === 'future') {
            window.EterniaMemoriesHub?.switchTab?.('future');
          } else if (ev.kind === 'album_entry') {
            window.EterniaMemoriesHub?.switchTab?.('albums');
            if (ev.chapterId) window.EterniaAlbums?.openChapter?.(ev.chapterId);
          }
        });
      });
    }

    // La Galería muestra SOLO favoritos
    if (favList.length === 0) {
      grid.innerHTML = `
        <div class="ms-empty" style="grid-column:1/-1;">
          Aún no tienes recuerdos marcados como favoritos (★).<br>
          Abre cualquiera desde el carrusel o desde <strong>Nuestra historia</strong> y pulsa <strong>☆ Favorito</strong>.
        </div>`;
      return;
    }

    grid.innerHTML = favList.map((m, idx) => {
      const badge = m.delete_requested_by ? 'Eliminación pendiente' : chapterLabel(m.chapter_id);
      const rCount = (state.reactionsByMemory.get(m.id) || []).length;
      const cCount = (state.commentsByMemory.get(m.id) || []).length;
      return `
        <article class="ms-card" data-idx="${idx}" data-id="${esc(m.id)}">
          <div class="ms-card-media" id="ms-media-${esc(m.id)}">
            <span class="ms-card-badge">${esc(badge)}</span>
            <button type="button" class="ms-fav-btn is-fav" data-fav-id="${esc(m.id)}" title="Quitar de favoritos">★</button>
            <div class="ms-card-link-tile">Cargando…</div>
          </div>
          <div class="ms-card-info">
            <h3 class="ms-card-title">${esc(m.title)}</h3>
            <div class="ms-card-meta">
              <span>${esc(formatChapterDate(m.memory_date))}</span>
              <span>${rCount ? `❤️ ${rCount} ` : ''}${cCount ? `💬 ${cCount}` : esc(authorName(m.created_by, m.author_name))}</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('.ms-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.ms-fav-btn')) return;
        openViewer(Number(card.dataset.idx), favList);
      });
    });

    grid.querySelectorAll('.ms-fav-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(btn.dataset.favId);
      });
    });

    for (const m of favList) {
      const box = document.getElementById(`ms-media-${m.id}`);
      if (!box) continue;
      const oldTile = box.querySelector('.ms-card-link-tile');
      if (m.media_type === 'external_link') {
        if (oldTile) oldTile.innerHTML = `🔗<br><span style="font-size:0.78rem;">${esc(new URL(m.external_url).hostname)}</span>`;
        continue;
      }
      const url = await resolveMediaUrl(m);
      if (!oldTile) continue;
      if (!url) {
        oldTile.textContent = 'No se pudo cargar';
        continue;
      }
      if (m.media_type === 'image' || m.media_type === 'external_image') {
        const img = document.createElement('img');
        img.src = url;
        img.alt = m.title;
        img.loading = 'lazy';
        img.onerror = () => {
          img.replaceWith(Object.assign(document.createElement('div'), {
            className: 'ms-card-link-tile',
            textContent: 'Vista previa bloqueada por el sitio externo'
          }));
        };
        oldTile.replaceWith(img);
      } else {
        const vid = document.createElement('video');
        vid.src = url;
        vid.muted = true;
        vid.preload = 'metadata';
        oldTile.replaceWith(vid);
      }
    }
  }

  function openForm(memory = null, preselectedChapterId = '') {
    ensureModals();
    populateChapterSelect(memory?.chapter_id || preselectedChapterId || '');
    state.editingId = memory ? memory.id : null;
    document.getElementById('ms-form-title').textContent = memory ? 'Editar recuerdo' : 'Agregar recuerdo';
    document.getElementById('ms-source-type-wrap').hidden = Boolean(memory);
    document.getElementById('ms-file-wrap').hidden = Boolean(memory);
    document.getElementById('ms-url-wrap').hidden = true;
    document.getElementById('ms-source-type').value = 'file';
    document.getElementById('ms-file-input').value = '';
    document.getElementById('ms-url-input').value = memory?.external_url || '';
    document.getElementById('ms-title-input').value = memory?.title || '';
    document.getElementById('ms-desc-input').value = memory?.description || '';
    document.getElementById('ms-date-input').value = memory?.memory_date || new Date().toISOString().slice(0, 10);
    document.getElementById('ms-cat-input').value = memory?.category || 'momentos';
    document.getElementById('ms-form-modal').classList.add('is-open');
  }

  function closeForm() {
    state.editingId = null;
    document.getElementById('ms-form-modal').classList.remove('is-open');
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    const auth = getAuth();
    if (!auth.spaceId || !auth.user?.id) {
      toast('Tu sesión aún no está lista. Recarga la página e intenta de nuevo.', 4000);
      return;
    }
    const sb = getSb();
    const submitBtn = document.getElementById('ms-form-submit');
    submitBtn.disabled = true;

    try {
      const title = document.getElementById('ms-title-input').value.trim();
      const description = document.getElementById('ms-desc-input').value.trim();
      const memory_date = document.getElementById('ms-date-input').value;
      const category = document.getElementById('ms-cat-input').value;
      const chapter_id = document.getElementById('ms-chapter-input').value || null;

      if (state.editingId) {
        const { error } = await sb.from('memories')
          .update({ title, description, memory_date, category, chapter_id })
          .eq('id', state.editingId);
        if (error) throw error;
        toast('Recuerdo actualizado');
      } else {
        const sourceType = document.getElementById('ms-source-type').value;
        const creatorName = (
          auth.displayName ||
          auth.user?.user_metadata?.display_name ||
          auth.user?.user_metadata?.name ||
          auth.user?.email?.split('@')[0] ||
          'Miembro'
        ).trim();

        const payload = {
          space_id: auth.spaceId,
          created_by: auth.user.id,
          author_name: creatorName,
          title,
          description,
          memory_date,
          category,
          chapter_id
        };

        if (sourceType === 'file') {
          const file = document.getElementById('ms-file-input').files[0];
          if (!file) throw new Error('Selecciona una fotografía o video.');
          if (file.size > MAX_BYTES) throw new Error('El archivo supera el límite de 50 MB.');
          const isImg = ALLOWED_IMAGES.includes(file.type);
          const isVid = ALLOWED_VIDEOS.includes(file.type);
          if (!isImg && !isVid) throw new Error('Formato no permitido. Usa JPG, PNG, WebP, GIF, AVIF, MP4, WebM o MOV.');

          const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
          const path = `${auth.spaceId}/${auth.user.id}/${crypto.randomUUID()}.${ext}`;
          toast('Subiendo archivo privado…', 6000);

          const { error: upErr } = await sb.storage.from(BUCKET).upload(path, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type
          });
          if (upErr) throw upErr;

          payload.media_type = isImg ? 'image' : 'video';
          payload.storage_path = path;
          payload.mime_type = file.type;
          payload.file_size_bytes = file.size;
        } else {
          const url = document.getElementById('ms-url-input').value.trim();
          if (!isValidHttpsUrl(url)) throw new Error('Ingresa un enlace válido que empiece con https://');
          payload.media_type = sourceType;
          payload.external_url = url;
        }

        const { error: insErr } = await sb.from('memories').insert(payload);
        if (insErr) throw insErr;
        toast('Recuerdo guardado en su capítulo ✨');
      }

      closeForm();
      broadcastEvent('memories_changed', {});
      await loadAll();
      await window.EterniaAlbums?.refresh?.();
    } catch (err) {
      console.error('[ETERNIA Memories] Error guardando recuerdo:', err);
      toast(err.message || 'No se pudo guardar el recuerdo', 4000);
    } finally {
      submitBtn.disabled = false;
    }
  }

  function getCurrentViewerMemory() {
    if (state.viewerIndex < 0) return null;
    const item = state.viewerList[state.viewerIndex];
    if (!item) return null;
    return state.memories.find((x) => x.id === item.id) || item;
  }

  async function handlePerspectiveSubmit(e) {
    e.preventDefault();
    const m = getCurrentViewerMemory();
    if (!m) return;
    const auth = getAuth();
    const input = document.getElementById('ms-perspective-input');
    const text = input.value.trim();
    if (!text) return;

    const myName = (auth.displayName || 'Miembro').trim();
    const current = (m.perspectives && typeof m.perspectives === 'object') ? { ...m.perspectives } : {};
    current[myName] = text;

    const { error } = await getSb().from('memories')
      .update({ perspectives: current })
      .eq('id', m.id);

    if (error) return toast('Ejecuta primero el SQL para habilitar "perspectives".', 4500);

    input.value = '';
    toast('Tu perspectiva quedó guardada ✨');
    broadcastEvent('memories_changed', {});
    await loadAll();
    if (state.viewerIndex >= 0) renderViewer();
  }

  async function toggleFavorite(memoryId) {
    const auth = getAuth();
    if (!auth.spaceId || !auth.user?.id) return;
    const sb = getSb();
    if (state.favoritesSet.has(memoryId)) {
      await sb.from('user_favorites').delete().eq('memory_id', memoryId).eq('user_id', auth.user.id);
      state.favoritesSet.delete(memoryId);
      toast('Quitado de favoritos');
    } else {
      await sb.from('user_favorites').insert({ space_id: auth.spaceId, memory_id: memoryId, user_id: auth.user.id });
      state.favoritesSet.add(memoryId);
      toast('Añadido a favoritos ★');
    }
    renderList();
  }

  async function toggleReaction(memoryId, key) {
    const auth = getAuth();
    if (!auth.spaceId || !auth.user?.id) return;
    const sb = getSb();
    const rMeta = REACTIONS.find((x) => x.key === key);
    const current = (state.reactionsByMemory.get(memoryId) || []).find(
      (r) => r.user_id === auth.user.id && r.reaction === key
    );
    if (current) {
      await sb.from('memory_reactions').delete().eq('id', current.id);
    } else {
      await sb.from('memory_reactions').insert({
        space_id: auth.spaceId,
        memory_id: memoryId,
        user_id: auth.user.id,
        reaction: key
      });
      if (rMeta?.icon) {
        spawnFloatingEmoji(rMeta.icon);
        broadcastEvent('floating_reaction', { icon: rMeta.icon, memoryId });
      }
    }
    broadcastEvent('memories_changed', {});
    await loadAll();
    if (state.viewerIndex >= 0) renderViewer();
  }

  async function handleCommentSubmit(e) {
    e.preventDefault();
    const m = getCurrentViewerMemory();
    if (!m) return;
    const input = document.getElementById('ms-comment-input');
    const content = input.value.trim();
    if (!content) return;

    const auth = getAuth();
    if (!auth.spaceId || !auth.user?.id) return toast('Tu sesión aún no está lista.');
    const { error } = await getSb().from('memory_comments').insert({
      space_id: auth.spaceId,
      memory_id: m.id,
      user_id: auth.user.id,
      content
    });
    if (error) return toast('No se pudo enviar el comentario');
    input.value = '';
    broadcastEvent('memories_changed', {});
    await loadAll();
    renderViewer();
  }

  async function requestOrConfirmDelete(memory) {
    const auth = getAuth();
    const myName = (auth.displayName || '').trim().toLowerCase();
    const reqName = (memory.delete_requested_name || '').trim().toLowerCase();
    const iAmRequester =
      memory.delete_requested_by &&
      (memory.delete_requested_by === auth.user?.id || (myName && reqName === myName));

    const promptMsg = !memory.delete_requested_by
      ? `¿Solicitar eliminar "${memory.title}"? Se borrará cuando tu pareja también lo autorice.`
      : iAmRequester
        ? `Ya solicitaste eliminar "${memory.title}". Falta la aprobación de tu pareja.`
        : `¿Autorizar la eliminación permanente de "${memory.title}"?`;

    if (iAmRequester) {
      toast(promptMsg, 3500);
      return;
    }
    if (!confirm(promptMsg)) return;

    const sb = getSb();
    const { data, error } = await sb.rpc('request_or_confirm_memory_delete', {
      p_memory_id: memory.id
    });

    if (error) return toast(error.message || 'No se pudo procesar la eliminación', 4000);

    broadcastEvent('memories_changed', {});

    if (data?.status === 'requested') {
      toast('Solicitud enviada. Falta que la otra persona apruebe.', 4000);
      await loadAll();
      if (state.viewerIndex >= 0) renderViewer();
    } else if (data?.status === 'waiting') {
      toast('Esperando la aprobación de la otra persona.', 3500);
    } else if (data?.status === 'deleted') {
      if (data.storage_path || memory.storage_path) {
        await sb.storage.from(BUCKET).remove([data.storage_path || memory.storage_path]);
      }
      closeViewer();
      toast('Ambos aprobaron. Recuerdo eliminado.');
      await loadAll();
      await window.EterniaAlbums?.refresh?.();
    }
  }

  async function cancelDelete(memory) {
    const sb = getSb();
    const { error } = await sb.rpc('cancel_memory_delete', { p_memory_id: memory.id });
    if (error) return toast(error.message || 'No se pudo cancelar la solicitud', 4000);
    toast('Solicitud de eliminación cancelada. El recuerdo se conserva.');
    broadcastEvent('memories_changed', {});
    await loadAll();
    if (state.viewerIndex >= 0) renderViewer();
  }

  async function openViewer(idx, listOverride = null) {
    ensureModals();
    state.viewerList = Array.isArray(listOverride) ? listOverride : getAllOrderedByChapter();
    state.viewerIndex = idx;
    document.getElementById('ms-viewer-modal').classList.add('is-open');
    await renderViewer();
  }

  function closeViewer() {
    state.viewerIndex = -1;
    document.getElementById('ms-viewer-modal').classList.remove('is-open');
  }

  function stepViewer(delta) {
    if (!state.viewerList.length) return;
    state.viewerIndex = (state.viewerIndex + delta + state.viewerList.length) % state.viewerList.length;
    renderViewer();
  }

  async function renderViewer() {
    const m = getCurrentViewerMemory();
    if (!m) return closeViewer();

    const auth = getAuth();
    const isFav = state.favoritesSet.has(m.id);
    const favBtn = document.getElementById('ms-viewer-fav-btn');
    if (favBtn) favBtn.textContent = isFav ? '★ Favorito' : '☆ Favorito';

    document.getElementById('ms-viewer-title').textContent = m.title;
    document.getElementById('ms-viewer-meta').textContent = `${chapterLabel(m.chapter_id)} · ${formatChapterDate(m.memory_date)} · ${authorName(m.created_by)}`;
    document.getElementById('ms-viewer-desc').textContent = m.description || '';

    const stage = document.getElementById('ms-viewer-stage');
    stage.innerHTML = 'Cargando…';
    if (m.media_type === 'external_link') {
      stage.innerHTML = `<a href="${esc(m.external_url)}" target="_blank" rel="noopener noreferrer" class="ms-btn">Abrir enlace externo ↗</a>`;
    } else {
      const url = await resolveMediaUrl(m);
      if (m.media_type === 'image' || m.media_type === 'external_image') {
        stage.innerHTML = `<img src="${esc(url)}" alt="${esc(m.title)}" />`;
      } else {
        stage.innerHTML = `<video src="${esc(url)}" controls autoplay playsinline></video>`;
      }
    }

    const reacts = state.reactionsByMemory.get(m.id) || [];
    const rBox = document.getElementById('ms-viewer-reactions');
    rBox.innerHTML = REACTIONS.map((r) => {
      const count = reacts.filter((x) => x.reaction === r.key).length;
      const mine = reacts.some((x) => x.reaction === r.key && x.user_id === auth.user?.id);
      return `<button type="button" class="ms-react-btn ${mine ? 'is-active' : ''}" data-r="${r.key}">${r.icon}${count ? ` ${count}` : ''}</button>`;
    }).join('');
    rBox.querySelectorAll('.ms-react-btn').forEach((b) => {
      b.addEventListener('click', () => toggleReaction(m.id, b.dataset.r));
    });

    const pList = document.getElementById('ms-perspectives-list');
    const pObj = (m.perspectives && typeof m.perspectives === 'object') ? m.perspectives : {};
    const pEntries = Object.entries(pObj).filter(([, v]) => String(v || '').trim());
    pList.innerHTML = pEntries.length
      ? pEntries.map(([name, text]) => `
        <div class="ms-perspective-item">
          <div class="ms-perspective-author">${esc(name)}</div>
          <div>${esc(text)}</div>
        </div>
      `).join('')
      : '<div style="font-size:0.78rem;color:rgba(244,239,230,0.48);">Aún nadie ha escrito su versión de este día.</div>';

    const pInput = document.getElementById('ms-perspective-input');
    const myName = (auth.displayName || '').trim();
    if (pInput) pInput.value = pObj[myName] || '';

    const ownerBox = document.getElementById('ms-viewer-owner-actions');
    const myLower = myName.toLowerCase();
    const reqName = (m.delete_requested_name || '').trim().toLowerCase();
    const hasDeleteReq = Boolean(m.delete_requested_by);
    const iRequested =
      hasDeleteReq &&
      (m.delete_requested_by === auth.user?.id || (myLower && reqName === myLower));

    let deleteControls = '';
    if (!hasDeleteReq) {
      deleteControls = `<button type="button" class="ms-btn ms-btn-danger" id="ms-del-current">Eliminar</button>`;
    } else if (iRequested) {
      deleteControls = `
        <span style="font-size:0.78rem;color:#ffd089;align-self:center;">Esperando aprobación…</span>
        <button type="button" class="ms-btn ms-btn-ghost" id="ms-del-cancel">Cancelar</button>
      `;
    } else {
      deleteControls = `
        <button type="button" class="ms-btn ms-btn-danger" id="ms-del-current">Aprobar eliminación</button>
        <button type="button" class="ms-btn ms-btn-ghost" id="ms-del-cancel">Conservar</button>
      `;
    }

    ownerBox.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <button type="button" class="ms-btn ms-btn-ghost" id="ms-edit-current">Editar</button>
        ${deleteControls}
      </div>
    `;

    document.getElementById('ms-edit-current')?.addEventListener('click', () => {
      closeViewer();
      openForm(m);
    });
    document.getElementById('ms-del-current')?.addEventListener('click', () => requestOrConfirmDelete(m));
    document.getElementById('ms-del-cancel')?.addEventListener('click', () => cancelDelete(m));

    const comments = state.commentsByMemory.get(m.id) || [];
    const cBox = document.getElementById('ms-comments-list');
    cBox.innerHTML = comments.length
      ? comments.map((c) => `
        <div class="ms-comment">
          <div class="ms-comment-head">
            <span>${esc(authorName(c.user_id))}</span>
            <span>${esc(new Date(c.created_at).toLocaleString())}</span>
          </div>
          <div>${esc(c.content)}</div>
        </div>
      `).join('')
      : '<div style="font-size:0.8rem;color:rgba(244,239,230,0.5);">Sé el primero en comentar este recuerdo.</div>';
  }

  /* ---------------- Cinta continua a pantalla completa (todos los capítulos) ---------------- */
  function createTapeFrame(m, idx) {
    const frame = document.createElement('article');
    frame.className = 'ms-tape-frame';
    frame.dataset.idx = String(idx);
    frame.innerHTML = `
      <div class="ms-tape-frame-media" data-tape-media="${esc(m.id)}">
        <span>${m.media_type === 'external_link' ? '🔗 Enlace' : 'Cargando…'}</span>
      </div>
      <div class="ms-tape-frame-body">
        <div class="ms-tape-frame-date">${esc(chapterLabel(m.chapter_id))} · ${esc(formatChapterDate(m.memory_date))}</div>
        <h3 class="ms-tape-frame-title">${esc(m.title)}</h3>
        ${m.description ? `<p class="ms-tape-frame-desc">${esc(m.description)}</p>` : ''}
      </div>
    `;
    frame.addEventListener('click', () => {
      if (!state.tapePaused) toggleSlideshowPause();
      closeSlideshow();
      openViewer(idx, state.tapeList);
    });
    return frame;
  }

  async function hydrateTapeMedia(list) {
    const track = document.getElementById('ms-tape-track');
    if (!track) return;

    for (const m of list) {
      const boxes = track.querySelectorAll(`[data-tape-media="${CSS.escape(m.id)}"]`);
      if (!boxes.length) continue;

      if (m.media_type === 'external_link') {
        boxes.forEach((b) => { b.innerHTML = `<span>🔗 ${esc(new URL(m.external_url).hostname)}</span>`; });
        continue;
      }

      const url = await resolveMediaUrl(m);
      boxes.forEach((box) => {
        box.innerHTML = '';
        if (!url) {
          box.textContent = 'Sin vista previa';
          return;
        }
        if (m.media_type === 'image' || m.media_type === 'external_image') {
          const img = document.createElement('img');
          img.src = url;
          img.alt = m.title;
          box.appendChild(img);
        } else {
          const vid = document.createElement('video');
          vid.src = url;
          vid.muted = true;
          vid.loop = true;
          vid.playsInline = true;
          vid.autoplay = !state.tapePaused;
          box.appendChild(vid);
        }
      });
    }
  }

  function applyTapeTransform() {
    const track = document.getElementById('ms-tape-track');
    if (track) track.style.transform = `translate3d(${-state.tapeOffset}px, 0, 0)`;
  }

  function stopTapeLoop() {
    if (state.tapeRafId !== null) {
      cancelAnimationFrame(state.tapeRafId);
      state.tapeRafId = null;
    }
    state.tapeLastTs = 0;
  }

  function startTapeLoop() {
    stopTapeLoop();
    if (!state.tapeOpen || state.tapePaused) return;

    const tick = (ts) => {
      if (!state.tapeOpen || state.tapePaused) {
        stopTapeLoop();
        return;
      }
      if (!state.tapeLastTs) state.tapeLastTs = ts;
      const dt = Math.min(0.05, (ts - state.tapeLastTs) / 1000);
      state.tapeLastTs = ts;

      if (state.tapeCycleWidth > 0) {
        state.tapeOffset += state.tapeSpeed * dt;
        if (state.tapeOffset >= state.tapeCycleWidth) state.tapeOffset -= state.tapeCycleWidth;
        applyTapeTransform();
      }
      state.tapeRafId = requestAnimationFrame(tick);
    };

    state.tapeRafId = requestAnimationFrame(tick);
  }

  function updateTapeUI() {
    const btn = document.getElementById('ms-slide-toggle');
    const status = document.getElementById('ms-tape-status');
    if (btn) btn.textContent = state.tapePaused ? 'Reanudar' : 'Pausar';
    if (status) {
      status.textContent = state.tapePaused
        ? 'En pausa · Pulsa Reanudar o haz clic en un recuerdo'
        : 'Reproduciendo todos los capítulos · Haz clic en un recuerdo para abrirlo';
    }
    const track = document.getElementById('ms-tape-track');
    if (track) {
      track.querySelectorAll('video').forEach((v) => {
        if (state.tapePaused) v.pause();
        else v.play().catch(() => {});
      });
    }
  }

  function nudgeTape(direction) {
    if (!state.tapeOpen || !state.tapeCycleWidth) return;
    const step = 384;
    state.tapeOffset += direction * step;
    while (state.tapeOffset < 0) state.tapeOffset += state.tapeCycleWidth;
    while (state.tapeOffset >= state.tapeCycleWidth) state.tapeOffset -= state.tapeCycleWidth;
    applyTapeTransform();
  }

  function openSlideshow() {
    const list = getAllOrderedByChapter();
    if (!list.length) return toast('Primero agrega algún recuerdo para revivir la cinta.');

    const track = document.getElementById('ms-tape-track');
    const overlay = document.getElementById('ms-slideshow');
    if (!track || !overlay) return;

    state.tapeList = list;
    state.tapeOpen = true;
    state.tapePaused = false;
    state.tapeOffset = 0;

    track.innerHTML = '';
    const sets = list.length < 4 ? 4 : 2;
    for (let s = 0; s < sets; s++) {
      list.forEach((m, idx) => track.appendChild(createTapeFrame(m, idx)));
    }

    overlay.classList.add('is-open');
    applyTapeTransform();
    updateTapeUI();

    requestAnimationFrame(() => {
      state.tapeCycleWidth = track.scrollWidth / sets;
      startTapeLoop();
    });

    hydrateTapeMedia(list);
  }

  function closeSlideshow() {
    state.tapeOpen = false;
    state.tapePaused = false;
    stopTapeLoop();
    const track = document.getElementById('ms-tape-track');
    if (track) track.querySelectorAll('video').forEach((v) => v.pause());
    document.getElementById('ms-slideshow')?.classList.remove('is-open');
  }

  function toggleSlideshowPause() {
    if (!state.tapeOpen) return;
    state.tapePaused = !state.tapePaused;
    if (state.tapePaused) stopTapeLoop();
    else startTapeLoop();
    updateTapeUI();
  }

  window.addEventListener('eternia:ready', () => {
    setupRealtime();
    if (state.container) loadAll();
  });

  const api = {
    render: renderShell,
    mount: renderShell,
    init: renderShell,
    reload: loadAll,
    broadcast: (event, payload = {}) => broadcastEvent(event, payload),
    switchTab,
    openForm,
    openViewer,
    openSlideshow,
    resolveMediaUrl,
    isFavorite: (id) => state.favoritesSet.has(id),
    toggleFavorite,
    getProfilesMap: () => state.profilesById,
    getAllOrderedByChapter,
    showToast: toast,
    destroy: () => {
      stopHeroLoop();
      closeSlideshow();
      state.container = null;
    }
  };

  window.MemoriesWorld = api;
  window.EterniaMemories = api;
})();