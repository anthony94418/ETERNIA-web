/**
 * ETERNIA — "Nuestro próximo capítulo" (Recuerdos futuros) — Parte 5
 * Tablas: future_memories, future_memory_comments
 * Integración directa con Álbum de capítulos (chapter_entries)
 * Incluye eliminación con doble autorización y sincronización en tiempo real
 */
(() => {
    const CATEGORIES = {
      lugares:      { label: 'Lugares por conocer', icon: '🗺️' },
      experiencias: { label: 'Experiencias pendientes', icon: '🌟' },
      suenos:       { label: 'Sueños por cumplir', icon: '💫' },
      fotos:        { label: 'Fotografías futuras', icon: '📸' }
    };
  
    const STATUS_LABELS = {
      pendiente:  'Pendiente',
      en_proceso: 'En proceso',
      realizada:  'Realizada'
    };
  
    let items = [];
    let currentCategory = 'all';
    let currentUserId = null;
    let loaded = false;
  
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
        setTimeout(() => el.classList.remove('is-show'), 2600);
      }
    }
  
    function notifyPartner() {
      window.MemoriesWorld?.broadcast?.('memories_changed', {});
    }

    async function uploadPhotoFromDevice(file, folder = 'general') {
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
          console.error('Error subiendo imagen:', error);
          toast('No se pudo subir la imagen');
          return null;
        }
    
        const { data } = sb.storage.from('eternia-media').getPublicUrl(path);
        return data?.publicUrl || null;
      }
  
    async function fetchItems() {
      const sb = getClient();
      if (!sb) return;
      const { data: auth } = await sb.auth.getUser();
      currentUserId = auth?.user?.id || getAuth().user?.id || null;
  
      const { data, error } = await sb
        .from('future_memories')
        .select('*')
        .order('created_at', { ascending: false });
  
      if (error) {
        console.error('Error cargando experiencias futuras:', error);
        toast('No se pudieron cargar los planes futuros');
        return;
      }
  
      items = data || [];
      loaded = true;
      render();
    }
  
    function ensureModal() {
      let modal = document.getElementById('em-future-modal');
      if (modal) return modal;
      modal = document.createElement('div');
      modal.id = 'em-future-modal';
      modal.className = 'ms-modal';
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('is-open');
      });
      document.body.appendChild(modal);
      return modal;
    }
  
    function openFormModal(item = null) {
        const modal = ensureModal();
        const isEdit = Boolean(item);
    
        modal.innerHTML = `
          <div class="ms-modal-card">
            <h3 style="margin:0 0 14px; color:#f6e7be;">${isEdit ? 'Editar experiencia' : 'Nuevo recuerdo por vivir'}</h3>
            <form id="em-future-form">
              <div class="ms-form-group">
                <label>Categoría</label>
                <select class="ms-select" name="category" required>
                  ${Object.entries(CATEGORIES)
                    .map(([k, v]) => `<option value="${k}" ${item?.category === k ? 'selected' : ''}>${v.icon} ${v.label}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="ms-form-group">
                <label>Título</label>
                <input class="ms-input" name="title" placeholder="Ej: Ver las estrellas en el valle" value="${esc(item?.title ?? '')}" required>
              </div>
              <div class="ms-form-group">
                <label>Descripción</label>
                <textarea class="ms-textarea" name="description" rows="4" placeholder="¿Cómo se imaginan este momento?">${esc(item?.description ?? '')}</textarea>
              </div>
              <div class="ms-form-group">
                <label>Imagen de referencia (desde PC / celular o URL)</label>
                <input class="ms-input" type="file" name="image_file" id="em-ft-file" accept="image/*">
                <img id="em-ft-preview" src="${esc(item?.image_url ?? '')}" alt="" style="display:${item?.image_url ? 'block' : 'none'}; width:100%; max-height:170px; object-fit:cover; border-radius:10px; margin-top:8px;">
                <input class="ms-input" name="image_url" type="url" placeholder="O pega una URL https://..." value="${esc(item?.image_url ?? '')}" style="margin-top:8px;">
              </div>
              <div class="ms-form-group">
                <label>Fecha deseada (opcional)</label>
                <input class="ms-input" name="target_date" type="date" value="${esc(item?.target_date ?? '')}">
              </div>
              <div class="ms-form-group">
                <label>Estado</label>
                <select class="ms-select" name="status">
                  <option value="pendiente" ${item?.status === 'pendiente' ? 'selected' : ''}>Pendiente</option>
                  <option value="en_proceso" ${item?.status === 'en_proceso' ? 'selected' : ''}>En proceso</option>
                  <option value="realizada" ${item?.status === 'realizada' ? 'selected' : ''}>Realizada</option>
                </select>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:16px;">
                <button type="button" class="ms-btn ms-btn-ghost" id="em-ft-cancel">Cancelar</button>
                <button type="submit" class="em-btn-primary">${isEdit ? 'Guardar cambios' : 'Crear propuesta'}</button>
              </div>
            </form>
          </div>
        `;
        modal.classList.add('is-open');
    
        modal.querySelector('#em-ft-cancel').onclick = () => modal.classList.remove('is-open');
    
        const fileInput = modal.querySelector('#em-ft-file');
        const previewImg = modal.querySelector('#em-ft-preview');
        fileInput?.addEventListener('change', () => {
          const f = fileInput.files?.[0];
          if (!f) return;
          previewImg.src = URL.createObjectURL(f);
          previewImg.style.display = 'block';
        });
    
        modal.querySelector('#em-future-form').onsubmit = async (e) => {
          e.preventDefault();
          const sb = getClient();
          if (!sb) return;
          const fd = new FormData(e.target);
          const { data: auth } = await sb.auth.getUser();
    
          let finalImageUrl = String(fd.get('image_url')).trim() || null;
          const chosenFile = fileInput?.files?.[0];
          if (chosenFile) {
            toast('Subiendo imagen…');
            const uploadedUrl = await uploadPhotoFromDevice(chosenFile, 'future');
            if (!uploadedUrl) return;
            finalImageUrl = uploadedUrl;
          }
    
          const payload = {
            category: String(fd.get('category')),
            title: String(fd.get('title')).trim(),
            description: String(fd.get('description')).trim() || null,
            image_url: finalImageUrl,
            target_date: fd.get('target_date') || null,
            status: String(fd.get('status') || 'pendiente')
          };
    
          let error;
          if (isEdit) {
            ({ error } = await sb.from('future_memories').update(payload).eq('id', item.id));
          } else {
            payload.author_name = getAuthorName(auth?.user);
            ({ error } = await sb.from('future_memories').insert(payload));
          }
    
          if (error) {
            console.error(error);
            toast('Error al guardar la experiencia');
            return;
          }
    
          modal.classList.remove('is-open');
          toast(isEdit ? 'Experiencia actualizada' : 'Añadida a nuestro próximo capítulo');
          notifyPartner();
          await fetchItems();
        };
      }
  
      async function openConvertToAlbumModal(item) {
        const sb = getClient();
        if (!sb) return;
    
        const { data: chapters } = await sb
          .from('memory_chapters')
          .select('id, chapter_number, title')
          .order('chapter_number', { ascending: true });
    
        if (!chapters || !chapters.length) {
          toast('Primero crea un capítulo en Nuestra historia');
          return;
        }
    
        const modal = ensureModal();
        modal.innerHTML = `
          <div class="ms-modal-card">
            <h3 style="margin:0 0 8px; color:#f6e7be;">✨ Convertir en recuerdo real</h3>
            <p style="margin:0 0 14px; font-size:0.86rem; color:rgba(244,239,230,0.74);">
              Lleva <strong>${esc(item.title)}</strong> a uno de vuestros capítulos en <em>Nuestra historia</em>.
            </p>
            <form id="em-convert-form">
              <div class="ms-form-group">
                <label>Capítulo de destino</label>
                <select class="ms-select" name="chapter_id" required>
                  ${chapters
                    .map((c) => `<option value="${c.id}">Cap. ${String(c.chapter_number).padStart(2, '0')} — ${esc(c.title)}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="ms-form-group">
                <label>Foto real del momento (desde PC / celular o URL)</label>
                <input class="ms-input" type="file" name="media_file" id="em-conv-file" accept="image/*">
                <img id="em-conv-preview" src="${esc(item.image_url ?? '')}" alt="" style="display:${item.image_url ? 'block' : 'none'}; width:100%; max-height:170px; object-fit:cover; border-radius:10px; margin-top:8px;">
                <input class="ms-input" name="media_url" type="url" placeholder="O pega una URL https://..." value="${esc(item.image_url ?? '')}" style="margin-top:8px;">
              </div>
              <div class="ms-form-group">
                <label>Historia de cómo lo vivieron</label>
                <textarea class="ms-textarea" name="story" rows="4" placeholder="Cuenta cómo se cumplió este sueño...">${esc(item.description ?? '')}</textarea>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:16px;">
                <button type="button" class="ms-btn ms-btn-ghost" id="em-conv-cancel">Cancelar</button>
                <button type="submit" class="em-btn-primary">Guardar en el álbum</button>
              </div>
            </form>
          </div>
        `;
        modal.classList.add('is-open');
    
        modal.querySelector('#em-conv-cancel').onclick = () => modal.classList.remove('is-open');
    
        const convFileInput = modal.querySelector('#em-conv-file');
        const convPreview = modal.querySelector('#em-conv-preview');
        convFileInput?.addEventListener('change', () => {
          const f = convFileInput.files?.[0];
          if (!f) return;
          convPreview.src = URL.createObjectURL(f);
          convPreview.style.display = 'block';
        });
    
        modal.querySelector('#em-convert-form').onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const chapterId = String(fd.get('chapter_id'));
          const { data: auth } = await sb.auth.getUser();
    
          let finalMediaUrl = String(fd.get('media_url')).trim() || null;
          const chosenFile = convFileInput?.files?.[0];
          if (chosenFile) {
            toast('Subiendo foto…');
            const uploadedUrl = await uploadPhotoFromDevice(chosenFile, 'chapters');
            if (!uploadedUrl) return;
            finalMediaUrl = uploadedUrl;
          }
    
          const { error: entryErr } = await sb.from('chapter_entries').insert({
            chapter_id: chapterId,
            title: item.title,
            story: String(fd.get('story')).trim() || null,
            media_type: 'image',
            media_url: finalMediaUrl,
            entry_date: new Date().toISOString().slice(0, 10),
            author_name: getAuthorName(auth?.user)
          });
    
          if (entryErr) {
            console.error(entryErr);
            toast('No se pudo agregar al álbum');
            return;
          }
    
          await sb.from('future_memories').update({
            status: 'realizada',
            converted_chapter_id: chapterId
          }).eq('id', item.id);
    
          modal.classList.remove('is-open');
          toast('¡Sueño convertido en recuerdo del álbum!');
          notifyPartner();
          await fetchItems();
          await window.EterniaAlbums?.refresh?.();
    
          window.EterniaMemoriesHub?.switchTab?.('albums');
          window.EterniaAlbums?.openChapter?.(chapterId);
        };
      }
  
    async function openDetailModal(item) {
      const sb = getClient();
      if (!sb) return;
      const cat = CATEGORIES[item.category] || { label: 'Plan', icon: '✨' };
  
      const [{ data: authData }, { data: comments }] = await Promise.all([
        sb.auth.getUser(),
        sb
          .from('future_memory_comments')
          .select('*')
          .eq('future_memory_id', item.id)
          .order('created_at', { ascending: true })
      ]);
  
      const myUid = authData?.user?.id || currentUserId || getAuth().user?.id;
      const fHasReq = Boolean(item.delete_requested_by);
      const fIRequested = fHasReq && item.delete_requested_by === myUid;
  
      const fDeleteControls = !fHasReq
        ? `<button type="button" class="ms-btn ms-btn-danger" id="em-ft-del">Eliminar</button>`
        : fIRequested
          ? `<span style="font-size:0.78rem;color:#ffd089;align-self:center;">Eliminación pendiente…</span>
             <button type="button" class="ms-btn ms-btn-ghost" id="em-ft-del-cancel">Cancelar</button>`
          : `<button type="button" class="ms-btn ms-btn-danger" id="em-ft-del">Aprobar eliminación</button>
             <button type="button" class="ms-btn ms-btn-ghost" id="em-ft-del-cancel">Conservar</button>`;
  
      const modal = ensureModal();
      modal.innerHTML = `
        <div class="ms-modal-card">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
            <div>
              <span style="font-size:0.74rem; color:#f2cc66; letter-spacing:0.08em; text-transform:uppercase;">
                ${cat.icon} ${esc(cat.label)} · ${esc(STATUS_LABELS[item.status] || item.status)}
              </span>
              <h3 style="margin:4px 0 0; color:#fff6df; font-size:1.3rem;">${esc(item.title)}</h3>
            </div>
            <button type="button" class="ms-btn ms-btn-ghost" id="em-ft-close">Cerrar</button>
          </div>
  
          ${item.image_url ? `<img src="${esc(item.image_url)}" alt="" style="width:100%; max-height:240px; object-fit:cover; border-radius:12px; margin-bottom:12px;">` : ''}
  
          ${item.description ? `<p style="margin:0 0 12px; line-height:1.55; color:rgba(244,239,230,0.84); white-space:pre-wrap;">${esc(item.description)}</p>` : ''}
  
          <div style="display:flex; flex-wrap:wrap; gap:12px; font-size:0.78rem; color:rgba(244,239,230,0.62); margin-bottom:14px;">
            <span>Propuesto por: ${esc(item.author_name || 'ETERNIA')}</span>
            ${item.target_date ? `<span>Fecha ideal: ${esc(item.target_date)}</span>` : ''}
          </div>
  
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:16px; align-items:center;">
            <button type="button" class="ms-btn ms-btn-ghost" id="em-ft-edit">Editar</button>
            ${
              item.status === 'realizada' && !item.converted_chapter_id
                ? `<button type="button" class="em-btn-primary" id="em-ft-convert">✨ Llevar al álbum</button>`
                : item.converted_chapter_id
                ? `<button type="button" class="ms-btn" id="em-ft-open-album">📖 Ver en el álbum</button>`
                : `<button type="button" class="ms-btn" id="em-ft-done">✓ Marcar realizada</button>`
            }
            ${fDeleteControls}
          </div>
  
          <div style="padding-top:14px; border-top:1px solid rgba(255,255,255,0.1);">
            <h4 style="margin:0 0 8px; font-size:0.92rem; color:#f6e7be;">Comentarios</h4>
            <div class="ms-comments-list">
              ${
                !comments || comments.length === 0
                  ? `<p style="margin:0; font-size:0.82rem; color:rgba(244,239,230,0.58);">Aún no hay comentarios.</p>`
                  : comments
                      .map(
                        (c) => `
                      <div class="ms-comment">
                        <div class="ms-comment-head">
                          <strong>${esc(c.author_name || 'Anónimo')}</strong>
                          <span>${new Date(c.created_at).toLocaleDateString('es-PE')}</span>
                        </div>
                        <div>${esc(c.content)}</div>
                      </div>`
                      )
                      .join('')
              }
            </div>
            <form id="em-ft-comment-form" style="display:flex; gap:8px; margin-top:10px;">
              <input class="ms-input" name="content" placeholder="Añade una idea o comentario..." style="flex:1;" required>
              <button type="submit" class="ms-btn">Enviar</button>
            </form>
          </div>
        </div>
      `;
      modal.classList.add('is-open');
  
      modal.querySelector('#em-ft-close').onclick = () => modal.classList.remove('is-open');
      modal.querySelector('#em-ft-edit').onclick = () => openFormModal(item);
      modal.querySelector('#em-ft-convert')?.addEventListener('click', () => openConvertToAlbumModal(item));
      modal.querySelector('#em-ft-open-album')?.addEventListener('click', () => {
        modal.classList.remove('is-open');
        window.EterniaMemoriesHub?.switchTab?.('albums');
        window.EterniaAlbums?.openChapter?.(item.converted_chapter_id);
      });
      modal.querySelector('#em-ft-done')?.addEventListener('click', async () => {
        await sb.from('future_memories').update({ status: 'realizada' }).eq('id', item.id);
        item.status = 'realizada';
        toast('¡Marcada como realizada!');
        notifyPartner();
        await fetchItems();
        openDetailModal(item);
      });
  
      modal.querySelector('#em-ft-del')?.addEventListener('click', async () => {
        if (fIRequested) {
          toast('Ya solicitaste eliminar esta propuesta. Falta la aprobación de tu pareja.');
          return;
        }
        const msg = !fHasReq
          ? `¿Solicitar eliminar "${item.title}"? Se borrará cuando tu pareja también lo autorice.`
          : `¿Autorizar la eliminación definitiva de "${item.title}"?`;
        if (!confirm(msg)) return;
  
        const { data, error } = await sb.rpc('request_or_confirm_future_delete', {
          p_future_id: item.id
        });
        if (error) {
          console.error('Error en doble autorización de plan futuro:', error);
          toast(error.message || 'No se pudo procesar la solicitud');
          return;
        }
  
        if (data?.status === 'requested') {
          toast('Solicitud enviada. Falta que tu pareja apruebe.');
        } else if (data?.status === 'waiting') {
          toast('Esperando la aprobación de tu pareja.');
        } else if (data?.status === 'deleted') {
          toast('Ambos aprobaron. Propuesta eliminada.');
        }
        notifyPartner();
        modal.classList.remove('is-open');
        await fetchItems();
      });
  
      modal.querySelector('#em-ft-del-cancel')?.addEventListener('click', async () => {
        const { error } = await sb.rpc('cancel_future_delete', {
          p_future_id: item.id
        });
        if (error) {
          toast(error.message || 'No se pudo cancelar la solicitud');
          return;
        }
        toast('Solicitud cancelada. La propuesta se conserva.');
        notifyPartner();
        modal.classList.remove('is-open');
        await fetchItems();
      });
  
      modal.querySelector('#em-ft-comment-form').onsubmit = async (e) => {
        e.preventDefault();
        const input = e.target.content;
        const content = input.value.trim();
        if (!content) return;
        const { data: auth } = await sb.auth.getUser();
        await sb.from('future_memory_comments').insert({
          future_memory_id: item.id,
          content,
          author_name: getAuthorName(auth?.user)
        });
        input.value = '';
        notifyPartner();
        openDetailModal(item);
      };
    }
  
    function render() {
      const panel = document.getElementById('em-panel-future');
      if (!panel) return;
  
      const list = currentCategory === 'all' ? items : items.filter((i) => i.category === currentCategory);
  
      panel.innerHTML = `
        <div class="em-future-hero">
          <div class="em-future-portal-icon">✨</div>
          <h2 class="em-section-title" style="margin-bottom:6px;">Nuestro próximo capítulo</h2>
          <p class="em-section-sub" style="max-width:580px; margin:0 auto 16px;">
            Lugares por descubrir, sueños por cumplir y recuerdos que todavía nos esperan. Cuando se cumplan, llévenlos al álbum.
          </p>
          <button type="button" class="em-btn-primary" id="em-new-future-btn">+ Nueva experiencia futura</button>
        </div>
  
        <div class="em-future-filters">
          <button type="button" class="em-ft-pill ${currentCategory === 'all' ? 'is-active' : ''}" data-cat="all">Todos (${items.length})</button>
          ${Object.entries(CATEGORIES)
            .map(
              ([k, v]) => `
              <button type="button" class="em-ft-pill ${currentCategory === k ? 'is-active' : ''}" data-cat="${k}">
                ${v.icon} ${v.label}
              </button>`
            )
            .join('')}
        </div>
  
        ${
          list.length === 0
            ? `<div class="em-empty-box"><p style="margin:0;">Aún no hay experiencias en esta categoría. ¡Empiecen a soñar juntos!</p></div>`
            : `<div class="em-future-grid">
                ${list
                  .map((it) => {
                    const cat = CATEGORIES[it.category] || { label: 'Plan', icon: '✨' };
                    return `
                    <article class="em-dream-card" data-open-future="${it.id}">
                      <div class="em-dream-media">
                        ${it.image_url ? `<img src="${esc(it.image_url)}" alt="${esc(it.title)}" loading="lazy">` : `<span style="font-size:2.4rem;">${cat.icon}</span>`}
                        <span class="em-dream-cat">${cat.icon} ${esc(cat.label)}</span>
                        <span class="em-dream-status st-${esc(it.status)}">${esc(STATUS_LABELS[it.status] || it.status)}</span>
                      </div>
                      <div class="em-dream-body">
                        <h3 class="em-dream-title">${esc(it.title)}</h3>
                        ${it.delete_requested_by ? `<div style="margin:0 0 6px; font-size:0.72rem; color:#ffd089;">⚠ Eliminación pendiente de aprobación</div>` : ''}
                        <p class="em-dream-desc">${esc(it.description || 'Toca para ver detalles, comentar o actualizar el estado.')}</p>
                        ${it.converted_chapter_id ? `<span class="em-linked-pill">📖 Ya vive en el álbum</span>` : ''}
                        <div class="em-dream-foot">
                          <span>${esc(it.target_date || 'Sin fecha fija')}</span>
                          <span>${esc(it.author_name || 'ETERNIA')}</span>
                        </div>
                      </div>
                    </article>`;
                  })
                  .join('')}
              </div>`
        }
      `;
  
      panel.querySelector('#em-new-future-btn')?.addEventListener('click', () => openFormModal());
      panel.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentCategory = btn.dataset.cat;
          render();
        });
      });
      panel.querySelectorAll('[data-open-future]').forEach((card) => {
        card.addEventListener('click', () => {
          const item = items.find((i) => i.id === card.dataset.openFuture);
          if (item) openDetailModal(item);
        });
      });
    }
  
    window.addEventListener('eternia:memories-tab', (e) => {
      if (e.detail?.tab === 'future') {
        if (!loaded) fetchItems();
        else render();
      }
    });
  
    window.addEventListener('eternia:hub-ready', () => {
      if (window.EterniaMemoriesHub?.getActiveTab?.() === 'future') fetchItems();
    });
  
    window.EterniaFuture = { refresh: fetchItems };
  })();