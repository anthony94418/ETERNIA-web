/**
 * ETERNIA — Álbum de capítulos ("Nuestra historia")
 * Muestra todos los recuerdos de public.memories agrupados por chapter_id
 * (más las notas/entradas previas de chapter_entries si existen).
 * Incluye doble autorización para eliminar capítulos y sincronización en tiempo real.
 */
(() => {
    let chapters = [];
    let chapterMemories = [];
    let entries = [];
    let comments = [];
    let activeChapterId = null;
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
  
    async function fetchChapters() {
      const sb = getClient();
      if (!sb) return;
      const { data, error } = await sb
        .from('memory_chapters')
        .select('*')
        .order('chapter_number', { ascending: true })
        .order('created_at', { ascending: true });
  
      if (error) {
        console.error('Error cargando capítulos:', error);
        toast('No se pudieron cargar los capítulos');
        return;
      }
      chapters = data || [];
      loaded = true;
  
      if (activeChapterId && !chapters.some((c) => c.id === activeChapterId)) {
        activeChapterId = null;
        toast('El capítulo fue eliminado');
        render();
        return;
      }
  
      if (activeChapterId) {
        await openChapter(activeChapterId);
      } else {
        render();
      }
    }
  
    async function openChapter(id) {
      activeChapterId = id;
      const sb = getClient();
      if (!sb) return;
      const auth = getAuth();
  
      const memQuery = auth.spaceId
        ? sb
            .from('memories')
            .select('*')
            .eq('space_id', auth.spaceId)
            .eq('is_deleted', false)
            .eq('chapter_id', id)
            .order('memory_date', { ascending: true })
            .order('created_at', { ascending: true })
        : sb
            .from('memories')
            .select('*')
            .eq('is_deleted', false)
            .eq('chapter_id', id)
            .order('memory_date', { ascending: true })
            .order('created_at', { ascending: true });
  
      const [{ data: mData }, { data: eData }, { data: cData }] = await Promise.all([
        memQuery,
        sb
          .from('chapter_entries')
          .select('*')
          .eq('chapter_id', id)
          .order('position', { ascending: true })
          .order('created_at', { ascending: true }),
        sb
          .from('chapter_comments')
          .select('*')
          .eq('chapter_id', id)
          .order('created_at', { ascending: true })
      ]);
  
      chapterMemories = mData || [];
      entries = eData || [];
      comments = cData || [];
      render();
      document.getElementById('em-panel-albums')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  
    async function toggleFavorite(id, current) {
      const sb = getClient();
      if (!sb) return;
      const { error } = await sb.from('memory_chapters').update({ is_favorite: !current }).eq('id', id);
      if (!error) {
        chapters = chapters.map((ch) => (ch.id === id ? { ...ch, is_favorite: !current } : ch));
        notifyPartner();
        render();
      }
    }
  
    async function deleteChapter(chapter) {
      const sb = getClient();
      if (!sb || !chapter?.id) return;
      const { data: authData } = await sb.auth.getUser();
      const myId = authData?.user?.id || getAuth().user?.id;
      const hasReq = Boolean(chapter.delete_requested_by);
      const iAmRequester = hasReq && chapter.delete_requested_by === myId;
  
      if (iAmRequester) {
        toast('Ya solicitaste eliminar este capítulo. Falta la aprobación de tu pareja.');
        return;
      }
  
      const msg = !hasReq
        ? `¿Solicitar eliminar el capítulo "${chapter.title}"?\n\nSe borrará cuando tu pareja también lo autorice. Las fotos no se perderán.`
        : `¿Autorizar la eliminación definitiva del capítulo "${chapter.title}"?\n\nLas fotos no se perderán; quedarán sin capítulo asignado.`;
  
      if (!confirm(msg)) return;
  
      const { data, error } = await sb.rpc('request_or_confirm_chapter_delete', {
        p_chapter_id: chapter.id
      });
  
      if (error) {
        console.error('Error en doble autorización de capítulo:', error);
        toast(error.message || 'No se pudo procesar la solicitud');
        return;
      }
  
      notifyPartner();
  
      if (data?.status === 'requested') {
        toast('Solicitud enviada. Falta que tu pareja apruebe.');
        await fetchChapters();
      } else if (data?.status === 'waiting') {
        toast('Esperando la aprobación de tu pareja.');
      } else if (data?.status === 'deleted') {
        toast('Ambos aprobaron. Capítulo eliminado.');
        activeChapterId = null;
        document.getElementById('em-albums-modal')?.classList.remove('is-open');
        await fetchChapters();
        await window.MemoriesWorld?.reload?.();
      }
    }
  
    async function cancelDeleteChapter(chapter) {
      const sb = getClient();
      if (!sb || !chapter?.id) return;
      const { error } = await sb.rpc('cancel_chapter_delete', {
        p_chapter_id: chapter.id
      });
      if (error) {
        toast(error.message || 'No se pudo cancelar la solicitud');
        return;
      }
      notifyPartner();
      toast('Solicitud cancelada. El capítulo se conserva.');
      await fetchChapters();
    }
  
    function ensureModal() {
      let modal = document.getElementById('em-albums-modal');
      if (modal) return modal;
      modal = document.createElement('div');
      modal.id = 'em-albums-modal';
      modal.className = 'ms-modal';
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('is-open');
      });
      document.body.appendChild(modal);
      return modal;
    }
  
    function openChapterModal(chapter = null) {
        const modal = ensureModal();
        const isEdit = Boolean(chapter);
        const nextNum = chapters.length ? Math.max(...chapters.map((c) => Number(c.chapter_number) || 0)) + 1 : 1;
    
        modal.innerHTML = `
          <div class="ms-modal-card">
            <h3 style="margin:0 0 14px; color:#f6e7be;">${isEdit ? 'Editar capítulo' : 'Nuevo capítulo'}</h3>
            <form id="em-chapter-form">
              <div class="ms-form-group">
                <label>Número de capítulo</label>
                <input class="ms-input" name="chapter_number" type="number" min="1" value="${esc(chapter?.chapter_number ?? nextNum)}" required>
              </div>
              <div class="ms-form-group">
                <label>Título</label>
                <input class="ms-input" name="title" placeholder="Ej: Nuestros días inolvidables" value="${esc(chapter?.title ?? '')}" required>
              </div>
              <div class="ms-form-group">
                <label>Descripción</label>
                <textarea class="ms-textarea" name="description" rows="3" placeholder="¿Qué hace especial este capítulo?">${esc(chapter?.description ?? '')}</textarea>
              </div>
              <div class="ms-form-group">
                <label>Fecha (opcional)</label>
                <input class="ms-input" name="chapter_date" type="date" value="${esc(chapter?.chapter_date ?? '')}">
              </div>
              <div class="ms-form-group">
                <label>Portada del capítulo (desde PC / celular o URL)</label>
                <input class="ms-input" type="file" name="cover_file" id="em-ch-cover-file" accept="image/*">
                <img id="em-ch-cover-preview" src="${esc(chapter?.cover_url ?? '')}" alt="" style="display:${chapter?.cover_url ? 'block' : 'none'}; width:100%; max-height:170px; object-fit:cover; border-radius:10px; margin-top:8px;">
                <input class="ms-input" name="cover_url" type="url" placeholder="O pega una URL https://..." value="${esc(chapter?.cover_url ?? '')}" style="margin-top:8px;">
              </div>
              <div class="ms-form-group">
                <label>Enlace musical (Spotify/YouTube, opcional)</label>
                <input class="ms-input" name="music_url" type="url" placeholder="https://..." value="${esc(chapter?.music_url ?? '')}">
              </div>
              <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:16px;">
                <button type="button" class="ms-btn ms-btn-ghost" id="em-modal-cancel">Cancelar</button>
                <button type="submit" class="em-btn-primary">${isEdit ? 'Guardar cambios' : 'Crear capítulo'}</button>
              </div>
            </form>
          </div>
        `;
        modal.classList.add('is-open');
    
        modal.querySelector('#em-modal-cancel').onclick = () => modal.classList.remove('is-open');
    
        const coverFileInput = modal.querySelector('#em-ch-cover-file');
        const coverPreview = modal.querySelector('#em-ch-cover-preview');
        coverFileInput?.addEventListener('change', () => {
          const f = coverFileInput.files?.[0];
          if (!f) return;
          coverPreview.src = URL.createObjectURL(f);
          coverPreview.style.display = 'block';
        });
    
        modal.querySelector('#em-chapter-form').onsubmit = async (e) => {
          e.preventDefault();
          const sb = getClient();
          if (!sb) return;
          const fd = new FormData(e.target);
          const { data: auth } = await sb.auth.getUser();
    
          let finalCoverUrl = String(fd.get('cover_url')).trim() || null;
          const chosenFile = coverFileInput?.files?.[0];
          if (chosenFile) {
            toast('Subiendo portada…');
            const uploadedUrl = await uploadPhotoFromDevice(chosenFile, 'covers');
            if (!uploadedUrl) return;
            finalCoverUrl = uploadedUrl;
          }
    
          const payload = {
            chapter_number: Number(fd.get('chapter_number')) || 1,
            title: String(fd.get('title')).trim(),
            description: String(fd.get('description')).trim() || null,
            chapter_date: fd.get('chapter_date') || null,
            cover_url: finalCoverUrl,
            music_url: String(fd.get('music_url')).trim() || null
          };
    
          let error;
          if (isEdit) {
            ({ error } = await sb.from('memory_chapters').update(payload).eq('id', chapter.id));
          } else {
            payload.author_name = getAuthorName(auth?.user);
            ({ error } = await sb.from('memory_chapters').insert(payload));
          }
    
          if (error) {
            console.error(error);
            toast('Error al guardar el capítulo');
            return;
          }
    
          modal.classList.remove('is-open');
          toast(isEdit ? 'Capítulo actualizado' : 'Capítulo creado');
          notifyPartner();
          await fetchChapters();
          await window.MemoriesWorld?.reload?.();
        };
      }
  
    function openEntryModal(chapterId) {
      if (window.MemoriesWorld?.openForm) {
        window.MemoriesWorld.openForm(null, chapterId);
        return;
      }
      toast('No se encontró el formulario de recuerdos');
    }
  
    function openEntryLightbox(en) {
      const modal = ensureModal();
      const mediaHtml = en.media_url
        ? en.media_type === 'video'
          ? `<video src="${esc(en.media_url)}" controls autoplay playsinline style="width:100%; max-height:62vh; border-radius:12px; background:#04060d;"></video>`
          : `<img src="${esc(en.media_url)}" alt="${esc(en.title)}" style="width:100%; max-height:62vh; object-fit:contain; border-radius:12px; background:#04060d;">`
        : '';
  
      modal.innerHTML = `
        <div class="ms-modal-card" style="width:min(760px, 100%);">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; color:#f6e7be;">${esc(en.title)}</h3>
              <p style="margin:4px 0 0; font-size:0.78rem; color:rgba(244,239,230,0.62);">
                ${esc(en.entry_date || 'Sin fecha')} · ${esc(en.author_name || 'ETERNIA')}
              </p>
            </div>
            <button type="button" class="ms-btn ms-btn-ghost" id="em-entry-close" style="padding:4px 10px;">✕</button>
          </div>
          ${mediaHtml}
          ${en.story ? `<p style="margin:12px 0 0; font-size:0.9rem; line-height:1.55; color:rgba(244,239,230,0.88); white-space:pre-wrap;">${esc(en.story)}</p>` : ''}
        </div>
      `;
      modal.classList.add('is-open');
      modal.querySelector('#em-entry-close').onclick = () => modal.classList.remove('is-open');
    }
  
    async function hydrateChapterMemories() {
      if (!window.MemoriesWorld?.resolveMediaUrl) return;
      for (const m of chapterMemories) {
        const slot = document.getElementById(`em-ch-mem-${m.id}`);
        if (!slot) continue;
        if (m.media_type === 'external_link') {
          slot.innerHTML = `<div style="padding:20px;text-align:center;color:#e4c15a;">🔗 Enlace</div>`;
          continue;
        }
        const url = await window.MemoriesWorld.resolveMediaUrl(m);
        if (!url) continue;
        if (m.media_type === 'image' || m.media_type === 'external_image') {
          slot.innerHTML = `<img class="em-polaroid-media" src="${esc(url)}" alt="${esc(m.title)}" loading="lazy">`;
        } else {
          slot.innerHTML = `<video class="em-polaroid-media" src="${esc(url)}" muted playsinline preload="metadata"></video>`;
        }
      }
    }
  
    function renderShelf(panel) {
      panel.innerHTML = `
        <div class="em-section-head">
          <div>
            <h2 class="em-section-title">Nuestra historia</h2>
            <p class="em-section-sub">Todos vuestros recuerdos ordenados capítulo por capítulo.</p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="ms-btn ms-btn-ghost" id="em-open-full-carousel">▶ Ver carrusel completo</button>
            <button type="button" class="em-btn-primary" id="em-new-chapter-btn">+ Nuevo capítulo</button>
          </div>
        </div>
  
        <div class="em-shelf-wrap">
          ${
            chapters.length === 0
              ? `<div class="em-empty-box"><p>Aún no hay capítulos. Crea el primero para comenzar vuestra biblioteca.</p></div>`
              : `<div class="em-shelf-grid">
                  ${chapters
                    .map((ch) => {
                      const num = String(ch.chapter_number).padStart(2, '0');
                      const coverStyle = ch.cover_url ? `background-image:url('${esc(ch.cover_url)}')` : '';
                      return `
                      <article class="em-book-card" data-open-chapter="${ch.id}">
                        <div class="em-book-cover" style="${coverStyle}">
                          <span class="em-book-num">Cap. ${num}</span>
                          <button type="button" class="em-book-fav ${ch.is_favorite ? 'is-fav' : ''}" data-fav-chapter="${ch.id}" title="Favorito">
                            ${ch.is_favorite ? '★' : '☆'}
                          </button>
                          <h3 class="em-book-title">${esc(ch.title)}</h3>
                          ${ch.delete_requested_by ? `<div style="margin:4px 0 6px;font-size:0.72rem;color:#ffd089;">⚠ Eliminación pendiente</div>` : ''}
                          <p class="em-book-desc">${esc(ch.description || 'Abre este capítulo para recorrer sus recuerdos.')}</p>
                        </div>
                        <div class="em-book-foot">
                          <span>${esc(ch.chapter_date || 'Sin fecha')}</span>
                          <span>${esc(ch.author_name || 'ETERNIA')}</span>
                        </div>
                      </article>`;
                    })
                    .join('')}
                </div>`
          }
        </div>
      `;
  
      panel.querySelector('#em-new-chapter-btn')?.addEventListener('click', () => openChapterModal());
      panel.querySelector('#em-open-full-carousel')?.addEventListener('click', () => window.MemoriesWorld?.openSlideshow?.());
      panel.querySelectorAll('[data-open-chapter]').forEach((card) => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('[data-fav-chapter]')) return;
          openChapter(card.dataset.openChapter);
        });
      });
      panel.querySelectorAll('[data-fav-chapter]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const ch = chapters.find((c) => c.id === btn.dataset.favChapter);
          if (ch) toggleFavorite(ch.id, ch.is_favorite);
        });
      });
    }
  
    function renderReader(panel) {
      const idx = chapters.findIndex((c) => c.id === activeChapterId);
      const ch = chapters[idx];
      if (!ch) {
        activeChapterId = null;
        return renderShelf(panel);
      }
      const prev = idx > 0 ? chapters[idx - 1] : null;
      const next = idx < chapters.length - 1 ? chapters[idx + 1] : null;
      const num = String(ch.chapter_number).padStart(2, '0');
      const heroStyle = ch.cover_url ? `background-image:url('${esc(ch.cover_url)}')` : '';
  
      const hasContent = chapterMemories.length > 0 || entries.length > 0;
  
      const myUid = getAuth().user?.id;
      const chHasReq = Boolean(ch.delete_requested_by);
      const chIRequested = chHasReq && ch.delete_requested_by === myUid;
      const chDeleteControls = !chHasReq
        ? `<button type="button" class="ms-btn ms-btn-danger" id="em-delete-chapter">Eliminar capítulo</button>`
        : chIRequested
          ? `<span style="font-size:0.78rem;color:#ffd089;align-self:center;">Eliminación pendiente…</span>
             <button type="button" class="ms-btn ms-btn-ghost" id="em-cancel-delete-chapter">Cancelar</button>`
          : `<button type="button" class="ms-btn ms-btn-danger" id="em-delete-chapter">Aprobar eliminación</button>
             <button type="button" class="ms-btn ms-btn-ghost" id="em-cancel-delete-chapter">Conservar</button>`;
  
      panel.innerHTML = `
        <div class="em-reader">
          <div class="em-reader-bar">
            <button type="button" class="ms-btn ms-btn-ghost" id="em-back-shelf">← Volver a la biblioteca</button>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <button type="button" class="ms-btn ms-btn-ghost" id="em-ch-carousel">▶ Carrusel completo</button>
              <button type="button" class="ms-btn ms-btn-ghost" id="em-edit-chapter">Editar capítulo</button>
              ${chDeleteControls}
              <button type="button" class="em-btn-primary" id="em-add-entry">+ Añadir recuerdo aquí</button>
            </div>
          </div>
  
          <header class="em-reader-hero" style="${heroStyle}">
            <span class="em-reader-kicker">Capítulo ${num}${ch.chapter_date ? ` · ${esc(ch.chapter_date)}` : ''}</span>
            <h2 class="em-reader-title">${esc(ch.title)}</h2>
            <p class="em-reader-desc">${esc(ch.description || '')}</p>
            <div class="em-reader-actions">
              ${
                ch.music_url
                  ? `<a class="ms-btn" href="${esc(ch.music_url)}" target="_blank" rel="noopener noreferrer">🎵 Escuchar canción</a>`
                  : ''
              }
              <span style="font-size:0.78rem; color:rgba(244,239,230,0.68);">${chapterMemories.length} recuerdo${chapterMemories.length === 1 ? '' : 's'} · Creado por ${esc(ch.author_name || 'ETERNIA')}</span>
            </div>
          </header>
  
          ${
            !hasContent
              ? `<div class="em-empty-box" style="margin-bottom:20px;"><p>Este capítulo aún está en blanco. Pulsa <strong>+ Añadir recuerdo aquí</strong> para guardar la primera foto o video.</p></div>`
              : `<div class="em-scrapbook-grid">
                  ${chapterMemories
                    .map((m, i) => {
                      const isFav = window.MemoriesWorld?.isFavorite?.(m.id);
                      return `
                      <article class="em-polaroid" data-open-mem-idx="${i}" style="cursor:pointer;">
                        <div id="em-ch-mem-${esc(m.id)}">
                          <div class="em-polaroid-media" style="display:grid;place-items:center;color:rgba(244,239,230,0.5);font-size:0.8rem;">Cargando…</div>
                        </div>
                        <h4 class="em-polaroid-title">${isFav ? '★ ' : ''}${esc(m.title)}</h4>
                        ${m.delete_requested_by ? `<div style="margin:4px 0 6px;font-size:0.72rem;color:#ffd089;">⚠ Eliminación pendiente de aprobación</div>` : ''}
                        ${m.description ? `<p class="em-polaroid-story">${esc(m.description)}</p>` : ''}
                        <div class="em-polaroid-meta">
                          <span>${esc(m.memory_date || '')}</span>
                          <span>${esc(m.author_name || '')}</span>
                        </div>
                      </article>`;
                    })
                    .join('')}
  
                  ${entries
                    .map((en, eIdx) => {
                      const media = en.media_url
                        ? en.media_type === 'video'
                          ? `<video class="em-polaroid-media" src="${esc(en.media_url)}" controls playsinline></video>`
                          : `<img class="em-polaroid-media" src="${esc(en.media_url)}" alt="${esc(en.title)}" loading="lazy">`
                        : '';
                      return `
                      <article class="em-polaroid" data-open-entry-idx="${eIdx}" style="cursor:pointer;">
                        ${media}
                        <h4 class="em-polaroid-title">${esc(en.title)}</h4>
                        ${en.story ? `<p class="em-polaroid-story">${esc(en.story)}</p>` : ''}
                        <div class="em-polaroid-meta">
                          <span>${esc(en.entry_date || '')}</span>
                          <span>${esc(en.author_name || '')}</span>
                        </div>
                      </article>`;
                    })
                    .join('')}
                </div>`
          }
  
          <section class="em-chapter-comments">
            <h3 style="margin:0 0 10px; font-size:1rem; color:#f6e7be;">Comentarios del capítulo</h3>
            <div class="ms-comments-list">
              ${
                comments.length === 0
                  ? `<p style="margin:0; font-size:0.84rem; color:rgba(244,239,230,0.58);">Sé el primero en dejar una nota en este capítulo.</p>`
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
            <form class="em-comment-form" id="em-chapter-comment-form">
              <input class="ms-input" name="content" placeholder="Escribe un comentario o recuerdo sobre este capítulo..." required>
              <button type="submit" class="ms-btn">Enviar</button>
            </form>
          </section>
  
          <div class="em-reader-footer-nav">
            ${prev ? `<button type="button" class="ms-btn ms-btn-ghost" data-go-chapter="${prev.id}">← Cap. ${String(prev.chapter_number).padStart(2, '0')}: ${esc(prev.title)}</button>` : '<span></span>'}
            ${next ? `<button type="button" class="ms-btn ms-btn-ghost" data-go-chapter="${next.id}">Cap. ${String(next.chapter_number).padStart(2, '0')}: ${esc(next.title)} →</button>` : '<span></span>'}
          </div>
        </div>
      `;
  
      panel.querySelector('#em-back-shelf')?.addEventListener('click', () => {
        activeChapterId = null;
        render();
      });
      panel.querySelector('#em-ch-carousel')?.addEventListener('click', () => window.MemoriesWorld?.openSlideshow?.());
      panel.querySelector('#em-edit-chapter')?.addEventListener('click', () => openChapterModal(ch));
      panel.querySelector('#em-delete-chapter')?.addEventListener('click', () => deleteChapter(ch));
      panel.querySelector('#em-cancel-delete-chapter')?.addEventListener('click', () => cancelDeleteChapter(ch));
      panel.querySelector('#em-add-entry')?.addEventListener('click', () => openEntryModal(ch.id));
  
      panel.querySelectorAll('[data-open-mem-idx]').forEach((card) => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('button, a, video')) return;
          const idxMem = Number(card.dataset.openMemIdx);
          if (typeof window.MemoriesWorld?.openViewer !== 'function') {
            toast('Recarga la página con Ctrl + Shift + R (memories.js desactualizado)');
            return;
          }
          window.MemoriesWorld.openViewer(idxMem, chapterMemories);
        });
      });
  
      panel.querySelectorAll('[data-open-entry-idx]').forEach((card) => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('video, button, a')) return;
          const entry = entries[Number(card.dataset.openEntryIdx)];
          if (entry) openEntryLightbox(entry);
        });
      });
  
      panel.querySelectorAll('[data-go-chapter]').forEach((btn) => {
        btn.addEventListener('click', () => openChapter(btn.dataset.goChapter));
      });
  
      panel.querySelector('#em-chapter-comment-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const sb = getClient();
        if (!sb) return;
        const input = e.target.content;
        const content = input.value.trim();
        if (!content) return;
        const { data: auth } = await sb.auth.getUser();
        const { error } = await sb.from('chapter_comments').insert({
          chapter_id: ch.id,
          content,
          author_name: getAuthorName(auth?.user)
        });
        if (!error) {
          input.value = '';
          notifyPartner();
          await openChapter(ch.id);
        }
      });
  
      hydrateChapterMemories();
    }
  
    function render() {
      const panel = document.getElementById('em-panel-albums');
      if (!panel) return;
      if (activeChapterId) renderReader(panel);
      else renderShelf(panel);
    }
  
    window.addEventListener('eternia:memories-tab', (e) => {
      if (e.detail?.tab === 'albums') {
        if (!loaded) fetchChapters();
        else render();
      }
    });
  
    window.addEventListener('eternia:hub-ready', () => {
      if (window.EterniaMemoriesHub?.getActiveTab?.() === 'albums') fetchChapters();
    });
  
    window.EterniaAlbums = {
      refresh: fetchChapters,
      openChapter,
      getChapters: () => chapters
    };
  })();