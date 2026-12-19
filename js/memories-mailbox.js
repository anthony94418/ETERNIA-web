/**
 * ETERNIA — Buzón de recuerdos ("Cartas que esperan ser descubiertas")
 * Usa la vista segura public.memory_letters_mailbox y la tabla public.memory_letters
 * Incluye:
 *  - Sincronización en tiempo real (notifyPartner)
 *  - Subida de fotos desde PC / galería del celular (bucket eternia-media)
 *  - Desbloqueo automático al instante cuando llega la hora programada (sin recargar)
 *  - Edición completa de cartas programadas solo para quien las envió
 *  - Apertura cinematográfica con animaciones fluidas
 */
(() => {
  let letters = [];
  let currentUserId = null;
  let currentFilter = 'received'; // received | pending | sent | drafts | favorites
  let loaded = false;
  let unlockTimer = null;
  let countdownTimer = null;

  const esc = (s = '') =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const getClient = () => window.EterniaMemoriesHub?.getClient?.() || window.EterniaSupabase?.getClient?.() || null;

  function getAuth() {
    return window.ETERNIA_AUTH || window.EterniaAuth?.getState?.() || {};
  }

  function getAuthorName(user) {
    const auth = getAuth();
    const profiles = window.MemoriesWorld?.getProfilesMap?.();
    const uid = user?.id || auth.user?.id;
    const raw =
      (uid && profiles?.get?.(uid)?.display_name) ||
      auth.displayName ||
      localStorage.getItem('eternia_user_name') ||
      user?.user_metadata?.display_name ||
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      user?.email?.split('@')[0] ||
      'Anónimo';
    return String(raw).trim();
  }

  function toast(msg) {
    if (window.MemoriesWorld?.showToast) {
      window.MemoriesWorld.showToast(msg);
      return;
    }
    const el = document.querySelector('.ms-toast');
    if (el) {
      el.textContent = msg;
      el.classList.add('is-show');
      setTimeout(() => el.classList.remove('is-show'), 2800);
    }
  }

  function notifyPartner() {
    window.MemoriesWorld?.broadcast?.('memories_changed', {});
  }

  async function uploadPhotoFromDevice(file, folder = 'mailbox') {
    const sb = getClient();
    if (!sb || !file) return null;
    if (!file.type.startsWith('image/')) {
      toast('Solo se permiten imágenes');
      return null;
    }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const path = `${folder}/${safeName}`;

    const { error } = await sb.storage
      .from('eternia-media')
      .upload(path, file, { cacheControl: '3600', upsert: false });

    if (error) {
      console.error('Error subiendo imagen del buzón:', error);
      toast('No se pudo subir la imagen');
      return null;
    }

    const { data } = sb.storage.from('eternia-media').getPublicUrl(path);
    return data?.publicUrl || null;
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('es-PE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  }

  function formatCountdown(iso) {
    if (!iso) return '';
    const diff = new Date(iso).getTime() - Date.now();
    if (diff <= 0) return '¡Desbloqueando ahora…!';
    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (days > 0) return `${days}d ${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    return `${mins}m ${secs}s`;
  }

  function toLocalInputValue(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // Programa un refresco exacto cuando venza la próxima carta sellada
  function scheduleUnlockCheck() {
    if (unlockTimer) {
      clearTimeout(unlockTimer);
      unlockTimer = null;
    }
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }

    const lockedLetters = letters.filter((l) => !l.is_draft && l.is_locked && l.open_at);
    if (!lockedLetters.length) return;

    const now = Date.now();
    let soonestMs = Infinity;
    for (const l of lockedLetters) {
      const target = new Date(l.open_at).getTime();
      if (target < soonestMs) soonestMs = target;
    }

    const delay = soonestMs - now;
    // Si ya pasó o está por pasar en < 24h, programamos el timeout exacto (con +1.2s de margen para el servidor)
    if (delay <= 86400000) {
      unlockTimer = setTimeout(async () => {
        const prevLockedIds = new Set(lockedLetters.map((x) => x.id));
        await fetchLetters();
        const newlyUnlocked = letters.some((l) => prevLockedIds.has(l.id) && !l.is_locked);
        if (newlyUnlocked) {
          toast('✨ ¡Se acaba de abrir una carta programada!');
          notifyPartner();
        }
      }, Math.max(1200, delay + 1200));
    }

    // Actualiza la cuenta regresiva en pantalla cada segundo sin re-renderizar todo
    countdownTimer = setInterval(() => {
      const nodes = document.querySelectorAll('[data-countdown]');
      if (!nodes.length) return;
      let shouldRefresh = false;
      nodes.forEach((node) => {
        const iso = node.dataset.countdown;
        const diff = new Date(iso).getTime() - Date.now();
        if (diff <= 0) {
          node.textContent = '¡Desbloqueando ahora…!';
          shouldRefresh = true;
        } else {
          node.textContent = `Se abre en ${formatCountdown(iso)}`;
        }
      });
      if (shouldRefresh) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        setTimeout(() => fetchLetters(), 1200);
      }
    }, 1000);
  }

  async function fetchLetters() {
    const sb = getClient();
    if (!sb) return;

    const { data: auth } = await sb.auth.getUser();
    currentUserId = auth?.user?.id || getAuth().user?.id || null;

    const { data, error } = await sb
      .from('memory_letters_mailbox')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error cargando cartas:', error);
      toast('No se pudieron cargar las cartas');
      return;
    }

    letters = data || [];
    loaded = true;

    const unreadReady = letters.filter(
      (l) => !l.is_draft && l.sender_id !== currentUserId && !l.is_locked && !l.is_read
    ).length;
    window.EterniaMemoriesHub?.updateMailboxBadge?.(unreadReady);

    render();
    scheduleUnlockCheck();
  }

  function filteredLetters() {
    return letters.filter((l) => {
      const isMine = l.sender_id === currentUserId;
      switch (currentFilter) {
        case 'received':
          return !l.is_draft && !isMine && !l.is_locked;
        case 'pending':
          return !l.is_draft && l.is_locked;
        case 'sent':
          return !l.is_draft && isMine;
        case 'drafts':
          return l.is_draft && isMine;
        case 'favorites':
          return l.is_favorite && !l.is_locked;
        default:
          return true;
      }
    });
  }

  function ensureModal() {
    let modal = document.getElementById('em-mailbox-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'em-mailbox-modal';
    modal.className = 'ms-modal';
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('is-open');
    });
    document.body.appendChild(modal);
    return modal;
  }

  function openComposeModal(draft = null) {
    const modal = ensureModal();
    const isEdit = Boolean(draft);

    // Seguridad en cliente: solo el remitente puede editar
    if (isEdit && draft.sender_id && currentUserId && draft.sender_id !== currentUserId) {
      toast('Solo quien envió esta carta puede editarla');
      return;
    }

    const isScheduledEdit = isEdit && !draft.is_draft;

    modal.innerHTML = `
      <div class="ms-modal-card em-compose-card">
        <h3 class="em-modal-heading">
          ${isScheduledEdit ? '✏️ Editar carta programada' : isEdit ? 'Editar borrador' : '✍️ Escribir una carta'}
        </h3>
        <form id="em-letter-form">
          <div class="ms-form-group">
            <label>Título del sobre</label>
            <input class="ms-input" name="title" placeholder="Ej: Ábrela cuando me extrañes" value="${esc(draft?.title ?? '')}" required>
          </div>
          <div class="ms-form-group">
            <label>Mensaje</label>
            <textarea class="ms-textarea" name="content" rows="6" placeholder="Escribe con el corazón..." required>${esc(draft?.content ?? '')}</textarea>
          </div>
          <div class="ms-form-group">
            <label>Diseño del sobre</label>
            <select class="ms-select" name="envelope_theme">
              <option value="gold" ${draft?.envelope_theme === 'gold' ? 'selected' : ''}>✨ Dorado eterno</option>
              <option value="rose" ${draft?.envelope_theme === 'rose' ? 'selected' : ''}>🌹 Rosa encantada</option>
              <option value="night" ${draft?.envelope_theme === 'night' ? 'selected' : ''}>🌌 Noche estrellada</option>
              <option value="parchment" ${draft?.envelope_theme === 'parchment' ? 'selected' : ''}>📜 Pergamino cálido</option>
            </select>
          </div>
          <div class="ms-form-group">
            <label>Fotografía adjunta (desde PC / celular o URL)</label>
            <input class="ms-input" type="file" name="attachment_file" id="em-mb-file" accept="image/*">
            <img id="em-mb-preview" src="${esc(draft?.attachment_url ?? '')}" alt="" style="display:${draft?.attachment_url ? 'block' : 'none'}; width:100%; max-height:180px; object-fit:cover; border-radius:10px; margin-top:8px;">
            <input class="ms-input" name="attachment_url" type="url" placeholder="O pega una URL https://..." value="${esc(draft?.attachment_url ?? '')}" style="margin-top:8px;">
          </div>
          <div class="ms-form-group">
            <label>Programar fecha y hora de apertura (opcional)</label>
            <input class="ms-input" name="open_at" type="datetime-local" value="${esc(toLocalInputValue(draft?.open_at))}">
            <small style="color:rgba(244,239,230,0.58);">Si lo dejas vacío, se podrá abrir apenas guardes.</small>
          </div>
          <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:16px;">
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="ms-btn ms-btn-ghost" id="em-mb-cancel">Cancelar</button>
              ${isEdit ? `<button type="button" class="ms-btn ms-btn-danger" id="em-mb-delete">Eliminar</button>` : ''}
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="submit" class="ms-btn ms-btn-ghost" data-mode="draft">
                ${isScheduledEdit ? 'Pasar a borrador' : 'Guardar borrador'}
              </button>
              <button type="submit" class="em-btn-primary" data-mode="send">
                ${isScheduledEdit ? '💾 Guardar cambios' : '💌 Enviar carta'}
              </button>
            </div>
          </div>
        </form>
      </div>
    `;
    modal.classList.add('is-open');

    let submitMode = 'send';
    modal.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => { submitMode = btn.dataset.mode; });
    });

    modal.querySelector('#em-mb-cancel').onclick = () => modal.classList.remove('is-open');

    modal.querySelector('#em-mb-delete')?.addEventListener('click', async () => {
      const sb = getClient();
      if (!sb || !confirm('¿Seguro que deseas eliminar esta carta?')) return;
      const { error } = await sb
        .from('memory_letters')
        .delete()
        .eq('id', draft.id)
        .eq('sender_id', currentUserId);
      if (error) {
        console.error(error);
        toast('No se pudo eliminar la carta');
        return;
      }
      modal.classList.remove('is-open');
      toast('Carta eliminada');
      notifyPartner();
      await fetchLetters();
    });

    const fileInput = modal.querySelector('#em-mb-file');
    const previewImg = modal.querySelector('#em-mb-preview');
    fileInput?.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      previewImg.src = URL.createObjectURL(f);
      previewImg.style.display = 'block';
    });

    modal.querySelector('#em-letter-form').onsubmit = async (e) => {
      e.preventDefault();
      const sb = getClient();
      if (!sb) return;
      const fd = new FormData(e.target);
      const { data: auth } = await sb.auth.getUser();
      const openAtRaw = String(fd.get('open_at') || '').trim();

      let finalAttachmentUrl = String(fd.get('attachment_url')).trim() || null;
      const chosenFile = fileInput?.files?.[0];
      if (chosenFile) {
        toast('Subiendo fotografía…');
        const uploadedUrl = await uploadPhotoFromDevice(chosenFile, 'mailbox');
        if (!uploadedUrl) return;
        finalAttachmentUrl = uploadedUrl;
      }

      const payload = {
        title: String(fd.get('title')).trim(),
        content: String(fd.get('content')).trim(),
        envelope_theme: String(fd.get('envelope_theme') || 'gold'),
        attachment_url: finalAttachmentUrl,
        open_at: openAtRaw ? new Date(openAtRaw).toISOString() : null,
        is_draft: submitMode === 'draft'
      };

      let error;
      if (isEdit) {
        ({ error } = await sb
          .from('memory_letters')
          .update(payload)
          .eq('id', draft.id)
          .eq('sender_id', currentUserId));
      } else {
        payload.sender_name = getAuthorName(auth?.user);
        ({ error } = await sb.from('memory_letters').insert(payload));
      }

      if (error) {
        console.error(error);
        toast('Error al guardar la carta');
        return;
      }

      modal.classList.remove('is-open');
      toast(
        submitMode === 'draft'
          ? 'Guardada en borradores'
          : isScheduledEdit
          ? 'Carta programada actualizada'
          : payload.open_at
          ? 'Carta programada y sellada'
          : 'Carta enviada al buzón'
      );
      notifyPartner();
      await fetchLetters();
    };
  }

  async function openLetterModal(letter) {
    const isMine = letter.sender_id === currentUserId;

    if (letter.is_locked) {
      if (isMine) {
        openComposeModal(letter);
        return;
      }
      toast(`🔒 Esta carta se abrirá el ${formatDateTime(letter.open_at)}`);
      return;
    }

    if (isMine && letter.is_draft) {
      openComposeModal(letter);
      return;
    }

    const sb = getClient();
    if (sb && !isMine && !letter.is_read) {
      await sb.from('memory_letters').update({ is_read: true }).eq('id', letter.id);
      letter.is_read = true;
      notifyPartner();
      fetchLetters();
    }

    const theme = letter.envelope_theme || 'gold';
    const modal = ensureModal();
    modal.innerHTML = `
      <div class="ms-modal-card em-letter-paper theme-${esc(theme)}">
        <div class="em-letter-sparkles" aria-hidden="true">
          <span>✦</span><span>✧</span><span>✦</span><span>♥</span><span>✧</span><span>✦</span>
        </div>

        <div class="em-letter-header">
          <div class="em-wax-seal" aria-hidden="true">💌</div>
          <div style="flex:1; min-width:0;">
            <span class="em-letter-meta">
              De ${esc(letter.sender_name || 'Alguien especial')} · ${esc(formatDateTime(letter.created_at))}
            </span>
            <h3 class="em-letter-title">${esc(letter.title)}</h3>
          </div>
          <button type="button" class="ms-btn ms-btn-ghost em-letter-close-btn" id="em-letter-close">Cerrar</button>
        </div>

        <div class="em-letter-divider" aria-hidden="true"><span>✦</span></div>

        <div class="em-letter-body">${esc(letter.content || '')}</div>

        ${letter.attachment_url ? `
          <div class="em-letter-photo-frame">
            <img class="em-letter-attachment" src="${esc(letter.attachment_url)}" alt="Adjunto">
          </div>
        ` : ''}

        <div class="em-letter-footer">
          <button type="button" class="ms-btn ms-btn-ghost em-letter-action" id="em-letter-fav">
            ${letter.is_favorite ? '★ Quitar de favoritas' : '☆ Marcar favorita'}
          </button>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${isMine ? `<button type="button" class="ms-btn ms-btn-ghost em-letter-action" id="em-letter-edit">✏️ Editar</button>` : ''}
            ${isMine ? `<button type="button" class="ms-btn ms-btn-danger em-letter-action" id="em-letter-del">Eliminar</button>` : ''}
          </div>
        </div>
      </div>
    `;
    modal.classList.add('is-open');

    modal.querySelector('#em-letter-close').onclick = () => modal.classList.remove('is-open');
    modal.querySelector('#em-letter-edit')?.addEventListener('click', () => openComposeModal(letter));
    modal.querySelector('#em-letter-fav').onclick = async () => {
      if (!sb) return;
      await sb.from('memory_letters').update({ is_favorite: !letter.is_favorite }).eq('id', letter.id);
      letter.is_favorite = !letter.is_favorite;
      toast(letter.is_favorite ? 'Guardada en favoritas' : 'Quitada de favoritas');
      notifyPartner();
      modal.classList.remove('is-open');
      await fetchLetters();
    };
    modal.querySelector('#em-letter-del')?.addEventListener('click', async () => {
      if (!sb || !confirm('¿Seguro que deseas eliminar esta carta?')) return;
      await sb
        .from('memory_letters')
        .delete()
        .eq('id', letter.id)
        .eq('sender_id', currentUserId);
      modal.classList.remove('is-open');
      toast('Carta eliminada');
      notifyPartner();
      await fetchLetters();
    });
  }

  function render() {
    const panel = document.getElementById('em-panel-mailbox');
    if (!panel) return;

    const list = filteredLetters();
    const pendingCount = letters.filter((l) => !l.is_draft && l.is_locked).length;

    panel.innerHTML = `
      <div class="em-mailbox-hero">
        <div class="em-mailbox-icon">💌</div>
        <h2 class="em-section-title" style="margin-bottom:6px;">Cartas que esperan ser descubiertas</h2>
        <p class="em-section-sub" style="max-width:560px; margin-bottom:16px;">
          Envíense palabras, fotografías o cartas selladas en el tiempo que solo se abrirán en la fecha elegida.
        </p>
        <button type="button" class="em-btn-primary" id="em-compose-btn">✍️ Escribir nueva carta</button>
      </div>

      <div class="em-mailbox-tabs">
        <button type="button" class="em-mb-filter ${currentFilter === 'received' ? 'is-active' : ''}" data-filter="received">Recibidas</button>
        <button type="button" class="em-mb-filter ${currentFilter === 'pending' ? 'is-active' : ''}" data-filter="pending">
          ⏳ Programadas ${pendingCount ? `(${pendingCount})` : ''}
        </button>
        <button type="button" class="em-mb-filter ${currentFilter === 'sent' ? 'is-active' : ''}" data-filter="sent">Enviadas</button>
        <button type="button" class="em-mb-filter ${currentFilter === 'drafts' ? 'is-active' : ''}" data-filter="drafts">Borradores</button>
        <button type="button" class="em-mb-filter ${currentFilter === 'favorites' ? 'is-active' : ''}" data-filter="favorites">★ Favoritas</button>
      </div>

      ${
        list.length === 0
          ? `<div class="em-empty-box"><p style="margin:0;">No hay cartas en esta sección todavía.</p></div>`
          : `<div class="em-letters-grid">
              ${list
                .map((l, idx) => {
                  const isMine = l.sender_id === currentUserId;
                  const isUnread = !l.is_draft && !l.is_locked && !l.is_read && !isMine;
                  const sealText = l.is_draft
                    ? 'Borrador'
                    : l.is_locked
                    ? '🔒 Sellada'
                    : isUnread
                    ? '✨ Nueva'
                    : 'Abierta';
                  return `
                  <article class="em-envelope theme-${esc(l.envelope_theme || 'gold')} ${l.is_locked ? 'is-locked' : ''} ${isUnread ? 'is-unread' : ''}" style="--env-delay:${Math.min(idx * 65, 390)}ms;" data-open-letter="${l.id}">
                    <div>
                      <div class="em-env-top">
                        <span class="em-env-seal">${sealText}</span>
                        ${
                          !l.is_locked
                            ? `<button type="button" class="em-env-fav ${l.is_favorite ? 'is-fav' : ''}" data-fav-letter="${l.id}" title="Favorita">${l.is_favorite ? '★' : '☆'}</button>`
                            : isMine
                            ? `<span class="em-env-edit-pill">Editar</span>`
                            : ''
                        }
                      </div>
                      <h3 class="em-env-title">${esc(l.title)}</h3>
                      <p class="em-env-sub">
                        ${
                          l.is_locked
                            ? `<span class="em-env-countdown" data-countdown="${esc(l.open_at || '')}">Se abre en ${esc(formatCountdown(l.open_at))}</span><br>
                               <small style="opacity:0.78;">${esc(formatDateTime(l.open_at))}${isMine ? ' · Toca para editar' : ''}</small>`
                            : l.is_draft
                            ? 'Toca para seguir escribiendo o enviarla.'
                            : 'Toca para abrir este sobre.'
                        }
                      </p>
                    </div>
                    <div class="em-env-foot">
                      <span>De: ${esc(l.sender_name || 'ETERNIA')}</span>
                      <span>${esc(new Date(l.created_at).toLocaleDateString('es-PE'))}</span>
                    </div>
                  </article>`;
                })
                .join('')}
            </div>`
      }
    `;

    panel.querySelector('#em-compose-btn')?.addEventListener('click', () => openComposeModal());
    panel.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentFilter = btn.dataset.filter;
        render();
        scheduleUnlockCheck();
      });
    });
    panel.querySelectorAll('[data-open-letter]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-fav-letter]')) return;
        const letter = letters.find((x) => x.id === el.dataset.openLetter);
        if (letter) openLetterModal(letter);
      });
    });
    panel.querySelectorAll('[data-fav-letter]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const sb = getClient();
        const letter = letters.find((x) => x.id === btn.dataset.favLetter);
        if (!sb || !letter) return;
        await sb.from('memory_letters').update({ is_favorite: !letter.is_favorite }).eq('id', letter.id);
        notifyPartner();
        await fetchLetters();
      });
    });
  }

  window.addEventListener('eternia:memories-tab', (e) => {
    if (e.detail?.tab === 'mailbox') {
      if (!loaded) fetchLetters();
      else {
        render();
        scheduleUnlockCheck();
      }
    }
  });

  window.addEventListener('eternia:hub-ready', () => {
    fetchLetters();
  });

  // Respaldo: si el usuario vuelve a la pestaña del navegador/celular, refresca por si ya venció alguna carta
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && loaded) {
      fetchLetters();
    }
  });

  window.EterniaMailbox = { refresh: fetchLetters };
})();