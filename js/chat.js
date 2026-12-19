/**
 * ETERNIA 2.0 — Etapa 5: Chat privado en tiempo real (estilo WhatsApp)
 * Incluye: Citas de recuerdos · Escribiendo… · Mensaje eliminado · Editar mensaje
 *          Check de enviado (✓) y visto en tiempo real (✓✓)
 */
(() => {
    const BUCKET = 'eternia-memories';
  
    const state = {
      root: null,
      messages: [],
      memoriesCache: [],
      signedUrlCache: new Map(),
      selectedMemoryId: null,
      editingMessageId: null,
      channel: null,
      channelSpaceId: null,
      typingTimeout: null,
      typingSentAt: 0,
      unreadCount: 0,
      stylesMounted: false,
      observer: null
    };
  
    function esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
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
  
    function formatTime(iso) {
      if (!iso) return '';
      try {
        return new Date(iso).toLocaleTimeString('es-PE', {
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch {
        return '';
      }
    }
  
    function isMine(msg) {
      const auth = getAuth();
      if (auth.user?.id && msg.user_id === auth.user.id) return true;
      const myName = (auth.displayName || '').trim().toLowerCase();
      return Boolean(myName && (msg.author_name || '').trim().toLowerCase() === myName);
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
  
    function injectStyles() {
      const existing = document.getElementById('eternia-chat-styles');
      if (existing) existing.remove();
      state.stylesMounted = true;
  
      const style = document.createElement('style');
      style.id = 'eternia-chat-styles';
      style.textContent = `
        .ec-chat-wrap {
          display: flex;
          flex-direction: column;
          height: min(68vh, 620px);
          min-height: 400px;
          background: rgba(14, 13, 22, 0.88);
          border: 1px solid rgba(228, 193, 90, 0.22);
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 18px 40px rgba(0,0,0,0.42);
          text-align: left;
        }
        .ec-chat-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 18px;
          background: rgba(22, 20, 34, 0.9);
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        .ec-chat-title {
          font-size: 0.92rem;
          color: #f6e7be;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .ec-typing {
          font-size: 0.78rem;
          color: #ff9dc0;
          min-height: 16px;
          font-style: italic;
        }
        .ec-messages {
          flex: 1;
          overflow-y: auto;
          padding: 16px 18px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          scroll-behavior: smooth;
        }
        .ec-empty-msg {
          margin: auto;
          text-align: center;
          color: rgba(244,239,230,0.52);
          font-size: 0.88rem;
          max-width: 300px;
          line-height: 1.5;
        }
        .ec-bubble-row {
          display: flex;
          align-items: center;
          gap: 6px;
          max-width: 78%;
          align-self: flex-start;
        }
        .ec-bubble-row.is-mine {
          align-self: flex-end;
          flex-direction: row-reverse;
        }
        .ec-bubble {
          position: relative;
          padding: 7px 10px 6px 12px;
          border-radius: 12px 12px 12px 2px;
          background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.08);
          color: #f7f2e9;
          font-size: 0.9rem;
          line-height: 1.38;
          word-break: break-word;
          min-width: 78px;
          box-shadow: 0 2px 6px rgba(0,0,0,0.25);
        }
        .ec-bubble-row.is-mine .ec-bubble {
          border-radius: 12px 12px 2px 12px;
          background: linear-gradient(135deg, rgba(255,94,149,0.34), rgba(168,52,96,0.36));
          border-color: rgba(255,94,149,0.35);
        }
        .ec-bubble.is-deleted {
          background: rgba(255,255,255,0.05) !important;
          border-color: rgba(255,255,255,0.09) !important;
          color: rgba(244,239,230,0.52);
          font-style: italic;
        }
        .ec-sender {
          font-size: 0.72rem;
          font-weight: 600;
          color: #e4c15a;
          margin-bottom: 2px;
        }
        .ec-text-line {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          gap: 8px;
        }
        .ec-msg-text {
          white-space: pre-wrap;
        }
        .ec-meta {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 0.65rem;
          color: rgba(255,255,255,0.58);
          margin-left: auto;
          line-height: 1;
          padding-bottom: 1px;
          white-space: nowrap;
        }
        .ec-edited {
          font-style: italic;
          opacity: 0.85;
        }
        .ec-check {
          color: rgba(255,255,255,0.5);
          font-size: 0.72rem;
          letter-spacing: -2px;
          margin-left: 1px;
          transition: color 0.2s ease;
        }
        .ec-check.is-read {
          color: #7ee0ff;
        }
        .ec-actions {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          opacity: 0;
          transition: opacity 0.18s ease;
          flex-shrink: 0;
        }
        .ec-bubble-row:hover .ec-actions {
          opacity: 1;
        }
        .ec-act-btn {
          border: none;
          background: rgba(255,255,255,0.07);
          color: rgba(244,239,230,0.82);
          cursor: pointer;
          font-size: 0.7rem;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: background 0.18s ease, color 0.18s ease;
        }
        .ec-act-btn.is-edit:hover {
          background: rgba(228,193,90,0.22);
          color: #f6e7be;
        }
        .ec-act-btn.is-del {
          color: rgba(255,140,140,0.85);
        }
        .ec-act-btn.is-del:hover {
          background: rgba(255,90,90,0.22);
          color: #ff6b6b;
        }
        .ec-cite-card {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 6px;
          padding: 6px 10px 6px 6px;
          border-radius: 10px;
          background: rgba(10, 9, 16, 0.52);
          border: 1px solid rgba(228,193,90,0.28);
          cursor: pointer;
          transition: border-color 0.2s ease, transform 0.2s ease;
          text-align: left;
        }
        .ec-cite-card:hover {
          border-color: #ff5e95;
          transform: translateY(-1px);
        }
        .ec-cite-thumb {
          width: 42px;
          height: 42px;
          border-radius: 8px;
          overflow: hidden;
          background: #171521;
          flex: 0 0 42px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.95rem;
        }
        .ec-cite-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .ec-cite-info { min-width: 0; }
        .ec-cite-label {
          font-size: 0.62rem;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: #e4c15a;
        }
        .ec-cite-title {
          font-size: 0.78rem;
          color: #fff6de;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 210px;
        }
        .ec-context-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 6px 14px;
          background: rgba(228,193,90,0.12);
          border-top: 1px solid rgba(228,193,90,0.25);
          font-size: 0.8rem;
          color: #f6e7be;
        }
        .ec-context-bar.is-edit {
          background: rgba(126,224,255,0.1);
          border-top-color: rgba(126,224,255,0.3);
          color: #c8f3ff;
        }
        .ec-picker {
          display: none;
          padding: 10px 14px;
          background: rgba(18, 16, 28, 0.96);
          border-top: 1px solid rgba(255,255,255,0.1);
          gap: 8px;
          overflow-x: auto;
          scrollbar-width: thin;
        }
        .ec-picker.is-open { display: flex; }
        .ec-picker-item {
          flex: 0 0 116px;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 10px;
          padding: 6px;
          cursor: pointer;
          color: #f6e7be;
          font-size: 0.72rem;
          text-align: center;
          transition: border-color 0.2s ease;
        }
        .ec-picker-item:hover { border-color: #ff5e95; }
        .ec-picker-thumb {
          width: 100%;
          height: 54px;
          border-radius: 6px;
          overflow: hidden;
          background: #0d0c14;
          margin-bottom: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .ec-picker-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .ec-composer {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 14px;
          background: rgba(22, 20, 34, 0.94);
          border-top: 1px solid rgba(255,255,255,0.08);
        }
        .ec-unread-dot {
          display: inline-block;
          margin-left: 6px;
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: 999px;
          background: #ff5e95;
          color: #fff;
          font-size: 0.7rem;
          line-height: 18px;
          font-weight: 700;
          text-align: center;
        }
      `;
      document.head.appendChild(style);
    }
  
    function updateUnreadBadge() {
      const tabBtn = document.querySelector('.ms-tab[data-ms-tab="chat"]');
      if (!tabBtn) return;
      let badge = tabBtn.querySelector('.ec-unread-dot');
      const chatActive = document.querySelector('.ms-view[data-ms-view="chat"]')?.classList.contains('is-active');
      if (chatActive) state.unreadCount = 0;
  
      if (state.unreadCount > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'ec-unread-dot';
          tabBtn.appendChild(badge);
        }
        badge.textContent = String(state.unreadCount);
      } else if (badge) {
        badge.remove();
      }
    }
  
    async function loadMemoriesForCite() {
      const auth = getAuth();
      if (!auth.spaceId) return [];
      const { data } = await getSb()
        .from('memories')
        .select('id, title, memory_date, media_type, storage_path, external_url')
        .eq('space_id', auth.spaceId)
        .eq('is_deleted', false)
        .order('memory_date', { ascending: false });
      state.memoriesCache = data || [];
      return state.memoriesCache;
    }
  
    function findMemory(id) {
      return state.memoriesCache.find((m) => m.id === id) || null;
    }
  
    async function resolveThumb(memory) {
      if (!memory) return '';
      if (memory.media_type === 'image' && memory.storage_path) return await getSignedUrl(memory.storage_path);
      if (memory.media_type === 'external_image') return memory.external_url || '';
      return '';
    }
  
    function jumpToMemory(memoryId) {
      if (!window.MemoriesWorld?.switchTab) return;
      window.MemoriesWorld.switchTab('gallery');
      setTimeout(() => {
        const card = document.querySelector(`.ms-card[data-id="${CSS.escape(memoryId)}"]`);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.click();
        }
      }, 120);
    }
  
    function scrollToBottom() {
      const box = document.getElementById('ec-messages');
      if (box) box.scrollTop = box.scrollHeight;
    }
  
    function updateContextBar() {
      const bar = document.getElementById('ec-context-bar');
      const submitBtn = document.getElementById('ec-submit-btn');
      if (!bar) return;
  
      if (state.editingMessageId) {
        const target = state.messages.find((m) => m.id === state.editingMessageId);
        bar.hidden = false;
        bar.className = 'ec-context-bar is-edit';
        bar.innerHTML = `
          <span>✎ Editando: <strong>${esc((target?.content || '').slice(0, 48))}${(target?.content || '').length > 48 ? '…' : ''}</strong></span>
          <button type="button" class="ms-btn ms-btn-ghost" id="ec-cancel-context" style="padding:2px 8px;font-size:0.75rem;">Cancelar</button>
        `;
        if (submitBtn) submitBtn.textContent = 'Guardar';
        bar.querySelector('#ec-cancel-context')?.addEventListener('click', cancelEdit);
        return;
      }
  
      if (state.selectedMemoryId) {
        const mem = findMemory(state.selectedMemoryId);
        bar.hidden = false;
        bar.className = 'ec-context-bar';
        bar.innerHTML = `
          <span>📎 Citando: <strong>${esc(mem?.title || 'Recuerdo')}</strong></span>
          <button type="button" class="ms-btn ms-btn-ghost" id="ec-cancel-context" style="padding:2px 8px;font-size:0.75rem;">Quitar</button>
        `;
        if (submitBtn) submitBtn.textContent = 'Enviar';
        bar.querySelector('#ec-cancel-context')?.addEventListener('click', () => {
          state.selectedMemoryId = null;
          updateContextBar();
        });
        return;
      }
  
      bar.hidden = true;
      bar.innerHTML = '';
      if (submitBtn) submitBtn.textContent = 'Enviar';
    }
  
    function startEdit(msgId) {
      const msg = state.messages.find((m) => m.id === msgId);
      if (!msg || msg.is_deleted || !isMine(msg)) return;
      state.editingMessageId = msg.id;
      state.selectedMemoryId = null;
      document.getElementById('ec-picker')?.classList.remove('is-open');
      const input = document.getElementById('ec-input');
      if (input) {
        input.value = msg.content || '';
        input.focus();
      }
      updateContextBar();
    }
  
    function cancelEdit() {
      state.editingMessageId = null;
      const input = document.getElementById('ec-input');
      if (input) input.value = '';
      updateContextBar();
    }
  
    async function renderMessages() {
      const box = document.getElementById('ec-messages');
      if (!box) return;
  
      if (!state.messages.length) {
        box.innerHTML = `<div class="ec-empty-msg">Aún no hay mensajes aquí.<br/>Escribe algo bonito o cita un recuerdo con 📎 para empezar la conversación.</div>`;
        return;
      }
  
      box.innerHTML = state.messages.map((msg) => {
        const mine = isMine(msg);
        const deleted = Boolean(msg.is_deleted);
        const edited = Boolean(msg.edited_at) && !deleted;
        const shortName = String(msg.author_name || 'Miembro').trim().split(/\s+/)[0];
        const mem = !deleted && msg.cited_memory_id ? findMemory(msg.cited_memory_id) : null;
  
        const citeHtml = mem
          ? `
            <button type="button" class="ec-cite-card" data-jump-mem="${esc(mem.id)}">
              <div class="ec-cite-thumb" data-cite-thumb="${esc(mem.id)}">✦</div>
              <div class="ec-cite-info">
                <div class="ec-cite-label">Recuerdo citado</div>
                <div class="ec-cite-title">${esc(mem.title)}</div>
              </div>
            </button>
          `
          : '';
  
        const actionsHtml = mine && !deleted
          ? `
            <span class="ec-actions">
              <button type="button" class="ec-act-btn is-edit" data-edit-msg="${esc(msg.id)}" title="Editar mensaje">✎</button>
              <button type="button" class="ec-act-btn is-del" data-del-msg="${esc(msg.id)}" title="Eliminar mensaje">✕</button>
            </span>
          `
          : '';
  
        return `
          <div class="ec-bubble-row ${mine ? 'is-mine' : ''}" data-msg-id="${esc(msg.id)}">
            <div class="ec-bubble ${deleted ? 'is-deleted' : ''}">
              ${citeHtml}
              ${!mine && !deleted ? `<div class="ec-sender">${esc(shortName)}</div>` : ''}
              <div class="ec-text-line">
                <span class="ec-msg-text">${deleted ? '🚫 Mensaje eliminado' : esc(msg.content)}</span>
                <span class="ec-meta">
                  ${edited ? '<span class="ec-edited">editado</span>' : ''}
                  ${esc(formatTime(msg.created_at))}
                  ${mine && !deleted ? `<span class="ec-check ${msg.read_at ? 'is-read' : ''}">${msg.read_at ? '✓✓' : '✓'}</span>` : ''}
                </span>
              </div>
            </div>
            ${actionsHtml}
          </div>
        `;
      }).join('');
  
      box.querySelectorAll('[data-jump-mem]').forEach((btn) => {
        btn.addEventListener('click', () => jumpToMemory(btn.dataset.jumpMem));
      });
      box.querySelectorAll('[data-edit-msg]').forEach((btn) => {
        btn.addEventListener('click', () => startEdit(btn.dataset.editMsg));
      });
      box.querySelectorAll('[data-del-msg]').forEach((btn) => {
        btn.addEventListener('click', () => deleteMessage(btn.dataset.delMsg));
      });
  
      scrollToBottom();
  
      const uniqueIds = [...new Set(state.messages.filter((m) => !m.is_deleted).map((m) => m.cited_memory_id).filter(Boolean))];
      for (const id of uniqueIds) {
        const mem = findMemory(id);
        if (!mem) continue;
        const url = await resolveThumb(mem);
        if (!url) continue;
        box.querySelectorAll(`[data-cite-thumb="${CSS.escape(id)}"]`).forEach((el) => {
          el.innerHTML = `<img src="${esc(url)}" alt="${esc(mem.title)}" loading="lazy" />`;
        });
      }
    }
  
    async function togglePicker() {
      const picker = document.getElementById('ec-picker');
      if (!picker) return;
      if (state.editingMessageId) return;
  
      const willOpen = !picker.classList.contains('is-open');
      picker.classList.toggle('is-open', willOpen);
      if (!willOpen) return;
  
      await loadMemoriesForCite();
      if (!state.memoriesCache.length) {
        picker.innerHTML = `<div style="font-size:0.8rem;color:rgba(244,239,230,0.6);padding:8px;">Aún no hay recuerdos para citar.</div>`;
        return;
      }
  
      picker.innerHTML = state.memoriesCache.map((m) => `
        <button type="button" class="ec-picker-item" data-pick-mem="${esc(m.id)}">
          <div class="ec-picker-thumb" data-pick-thumb="${esc(m.id)}">✦</div>
          <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.title)}</div>
        </button>
      `).join('');
  
      picker.querySelectorAll('[data-pick-mem]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedMemoryId = btn.dataset.pickMem;
          picker.classList.remove('is-open');
          updateContextBar();
          document.getElementById('ec-input')?.focus();
        });
      });
  
      for (const m of state.memoriesCache) {
        const url = await resolveThumb(m);
        if (!url) continue;
        const thumb = picker.querySelector(`[data-pick-thumb="${CSS.escape(m.id)}"]`);
        if (thumb) thumb.innerHTML = `<img src="${esc(url)}" alt="${esc(m.title)}" loading="lazy" />`;
      }
    }
  
    async function markIncomingAsRead() {
      const chatActive = document.querySelector('.ms-view[data-ms-view="chat"]')?.classList.contains('is-active');
      if (!chatActive) return;
  
      const unreadIds = state.messages
        .filter((m) => !isMine(m) && !m.read_at && !m.is_deleted)
        .map((m) => m.id);
  
      if (!unreadIds.length) return;
  
      const now = new Date().toISOString();
      const { error } = await getSb()
        .from('space_messages')
        .update({ read_at: now })
        .in('id', unreadIds);
  
      if (error) return;
  
      state.messages.forEach((m) => {
        if (unreadIds.includes(m.id)) m.read_at = now;
      });
  
      if (state.channel) {
        state.channel.send({
          type: 'broadcast',
          event: 'chat_read',
          payload: { ids: unreadIds, read_at: now }
        }).catch(() => {});
      }
    }
  
    async function loadMessages() {
      const auth = getAuth();
      if (!auth.spaceId) return;
      await loadMemoriesForCite();
      const { data, error } = await getSb()
        .from('space_messages')
        .select('*')
        .eq('space_id', auth.spaceId)
        .order('created_at', { ascending: true });
      if (error) {
        console.error('[ETERNIA Chat] Error cargando mensajes:', error);
        return;
      }
      state.messages = data || [];
      renderMessages();
      markIncomingAsRead();
    }
  
    async function handleSubmit(e) {
      e.preventDefault();
      const input = document.getElementById('ec-input');
      const content = (input?.value || '').trim();
      if (!content) return;
  
      const auth = getAuth();
      if (!auth.spaceId || !auth.user?.id) return;
  
      // Modo EDITAR mensaje existente
      if (state.editingMessageId) {
        const msgId = state.editingMessageId;
        const editedAt = new Date().toISOString();
        input.value = '';
        state.editingMessageId = null;
        updateContextBar();
  
        const { data, error } = await getSb()
          .from('space_messages')
          .update({ content, edited_at: editedAt })
          .eq('id', msgId)
          .select('*')
          .single();
  
        if (error) {
          console.error('[ETERNIA Chat] Error editando:', error);
          window.MemoriesWorld?.showToast?.('No se pudo editar el mensaje');
          return;
        }
  
        const idx = state.messages.findIndex((m) => m.id === msgId);
        if (idx >= 0) state.messages[idx] = data;
        renderMessages();
        if (state.channel) {
          state.channel.send({ type: 'broadcast', event: 'chat_update', payload: { message: data } }).catch(() => {});
        }
        return;
      }
  
      // Modo ENVIAR mensaje nuevo
      const payload = {
        space_id: auth.spaceId,
        user_id: auth.user.id,
        author_name: (auth.displayName || 'Miembro').trim(),
        content,
        cited_memory_id: state.selectedMemoryId || null
      };
  
      input.value = '';
      const prevCite = state.selectedMemoryId;
      state.selectedMemoryId = null;
      updateContextBar();
  
      const { data, error } = await getSb()
        .from('space_messages')
        .insert(payload)
        .select('*')
        .single();
  
      if (error) {
        console.error('[ETERNIA Chat] Error enviando:', error);
        input.value = content;
        state.selectedMemoryId = prevCite;
        updateContextBar();
        window.MemoriesWorld?.showToast?.('No se pudo enviar el mensaje');
        return;
      }
  
      if (data && !state.messages.some((m) => m.id === data.id)) {
        state.messages.push(data);
        renderMessages();
      }
      if (state.channel) {
        state.channel.send({ type: 'broadcast', event: 'chat_new', payload: { message: data } }).catch(() => {});
      }
    }
  
    async function deleteMessage(id) {
      if (!confirm('¿Eliminar este mensaje? Se mostrará como "Mensaje eliminado".')) return;
  
      const { data, error } = await getSb()
        .from('space_messages')
        .update({
          content: 'Mensaje eliminado',
          is_deleted: true,
          cited_memory_id: null
        })
        .eq('id', id)
        .select('*')
        .single();
  
      if (error) {
        console.error('[ETERNIA Chat] Error eliminando:', error);
        window.MemoriesWorld?.showToast?.('No se pudo eliminar el mensaje');
        return;
      }
  
      if (state.editingMessageId === id) cancelEdit();
      const idx = state.messages.findIndex((m) => m.id === id);
      if (idx >= 0) state.messages[idx] = data;
      renderMessages();
  
      if (state.channel) {
        state.channel.send({ type: 'broadcast', event: 'chat_update', payload: { message: data } }).catch(() => {});
      }
    }
  
    function showTyping(name) {
      const el = document.getElementById('ec-typing');
      if (!el) return;
      el.textContent = `${name} está escribiendo…`;
      clearTimeout(state.typingTimeout);
      state.typingTimeout = setTimeout(() => {
        if (el) el.textContent = '';
      }, 2200);
    }
  
    function setupRealtime() {
      const auth = getAuth();
      const sb = getSb();
      if (!sb || !auth.spaceId) return;
      if (state.channel && state.channelSpaceId === auth.spaceId) return;
  
      if (state.channel) {
        sb.removeChannel(state.channel);
        state.channel = null;
      }
  
      state.channelSpaceId = auth.spaceId;
    const ch = sb.channel(`eternia-chat-${auth.spaceId}`, {
      config: { broadcast: { self: false } }
    });

    ch.on('broadcast', { event: 'chat_new' }, ({ payload }) => {
      const msg = payload?.message;
      if (!msg || state.messages.some((m) => m.id === msg.id)) return;
      state.messages.push(msg);

      const chatActive = document.querySelector('.ms-view[data-ms-view="chat"]')?.classList.contains('is-active');
      if (!chatActive) {
        state.unreadCount += 1;
        updateUnreadBadge();
      }

      window.EterniaNotify?.notify(
        `💬 ${msg.author_name || 'Nuevo mensaje'}`,
        msg.content.slice(0, 80),
        {
          tag: 'eternia-chat',
          onClick: () => window.MemoriesWorld?.switchTab?.('chat')
        }
      );

      renderMessages();
      if (chatActive) markIncomingAsRead();
    })
    .on('broadcast', { event: 'chat_update' }, ({ payload }) => {
      const msg = payload?.message;
      if (!msg?.id) return;
      const idx = state.messages.findIndex((m) => m.id === msg.id);
      if (idx >= 0) {
        state.messages[idx] = msg;
        renderMessages();
      }
    })
    .on('broadcast', { event: 'chat_read' }, ({ payload }) => {
      const ids = payload?.ids || [];
      if (!ids.length) return;
      state.messages.forEach((m) => {
        if (ids.includes(m.id)) m.read_at = payload.read_at || new Date().toISOString();
      });
      renderMessages();
    })
    .on('broadcast', { event: 'chat_typing' }, ({ payload }) => {
      showTyping(payload?.name || 'Tu pareja');
    })
    .subscribe();

    state.channel = ch;
  }
    function mountChat() {
      const root = document.getElementById('ms-chat-root');
      if (!root || root.dataset.ecMounted === '1') return;
      injectStyles();
      state.root = root;
      root.dataset.ecMounted = '1';
      root.className = '';
      root.innerHTML = `
        <div class="ec-chat-wrap">
          <div class="ec-chat-head">
            <div class="ec-chat-title">💬 Conversaciones · Anthony & Camila</div>
            <div class="ec-typing" id="ec-typing"></div>
          </div>
          <div class="ec-messages" id="ec-messages"></div>
          <div class="ec-context-bar" id="ec-context-bar" hidden></div>
          <div class="ec-picker" id="ec-picker"></div>
          <form class="ec-composer" id="ec-form">
            <button type="button" class="ms-btn ms-btn-ghost" id="ec-cite-btn" title="Citar un recuerdo" style="padding:8px 11px;">📎</button>
            <input type="text" id="ec-input" class="ms-input" style="flex:1;" placeholder="Escribe un mensaje…" maxlength="1500" autocomplete="off" />
            <button type="submit" class="ms-btn ms-btn-pink" id="ec-submit-btn" style="padding:8px 16px;">Enviar</button>
          </form>
        </div>
      `;
  
      root.querySelector('#ec-cite-btn')?.addEventListener('click', togglePicker);
      root.querySelector('#ec-form')?.addEventListener('submit', handleSubmit);
      root.querySelector('#ec-input')?.addEventListener('input', () => {
        if (state.editingMessageId) return;
        const now = Date.now();
        if (state.channel && now - state.typingSentAt > 1200) {
          state.typingSentAt = now;
          state.channel.send({
            type: 'broadcast',
            event: 'chat_typing',
            payload: { name: getAuth().displayName || 'Tu pareja' }
          }).catch(() => {});
        }
      });
  
      document.querySelector('.ms-tab[data-ms-tab="chat"]')?.addEventListener('click', () => {
        state.unreadCount = 0;
        updateUnreadBadge();
        markIncomingAsRead();
        setTimeout(scrollToBottom, 60);
      });
  
      setupRealtime();
      loadMessages();
    }
  
    function watchForContainer() {
      mountChat();
      if (state.observer) return;
      state.observer = new MutationObserver(() => mountChat());
      state.observer.observe(document.body, { childList: true, subtree: true });
    }
  
    window.addEventListener('eternia:ready', () => {
      setupRealtime();
      if (document.getElementById('ms-chat-root')) loadMessages();
    });
  
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', watchForContainer);
    } else {
      watchForContainer();
    }
  
    window.EterniaChat = { mount: mountChat, reload: loadMessages };
  })();