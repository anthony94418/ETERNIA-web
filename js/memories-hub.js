/**
 * ETERNIA — Hub de Navegación del Módulo Recuerdos (Parte 2)
 * Se integra dentro de .ms-world sin ocultar .ms-header ni modales
 */
(() => {
    const TABS = [
      { id: 'gallery', label: 'Galería', icon: '✦' },
      { id: 'albums',  label: 'Nuestra historia', icon: '📖' },
      { id: 'mailbox', label: 'Buzón', icon: '💌', badge: true },
      { id: 'future',  label: 'Próximo capítulo', icon: '✨' }
    ];
  
    let activeTab = 'gallery';
  
    function getGallerySections(world) {
      return Array.from(world.children).filter((el) => {
        if (el.id === 'em-hub-nav') return false;
        if (el.classList.contains('em-hub-panel')) return false;
        if (el.matches('.ms-header, .ms-modal, .ms-toast, script, style')) return false;
        return true;
      });
    }
  
    function switchTab(tabId) {
      activeTab = tabId;
      const world = document.querySelector('.ms-world');
      if (!world) return;
  
      const nav = document.getElementById('em-hub-nav');
      if (nav) {
        nav.querySelectorAll('.em-hub-tab').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.tab === tabId);
        });
      }
  
      const showGallery = tabId === 'gallery';
      getGallerySections(world).forEach((el) => {
        el.classList.toggle('em-gallery-hidden', !showGallery);
      });
  
      ['albums', 'mailbox', 'future'].forEach((id) => {
        const panel = document.getElementById(`em-panel-${id}`);
        if (panel) panel.classList.toggle('is-active', tabId === id);
      });
  
      window.dispatchEvent(new CustomEvent('eternia:memories-tab', { detail: { tab: tabId } }));
    }
  
    function updateMailboxBadge(count) {
      const badge = document.getElementById('em-mailbox-badge');
      if (!badge) return;
      badge.textContent = count;
      badge.style.display = count > 0 ? 'inline-flex' : 'none';
    }
  
    function mountHub() {
      if (document.getElementById('em-hub-nav')) return;
      const world = document.querySelector('.ms-world');
      if (!world) return;
  
      const header = world.querySelector('.ms-header');
      const insertBeforeEl = header ? header.nextSibling : world.firstChild;
  
      const nav = document.createElement('nav');
      nav.id = 'em-hub-nav';
      nav.className = 'em-hub-nav';
      nav.setAttribute('aria-label', 'Secciones de Recuerdos');
      nav.innerHTML = TABS.map(
        (t) => `
        <button type="button" class="em-hub-tab ${t.id === activeTab ? 'is-active' : ''}" data-tab="${t.id}">
          <span>${t.icon}</span>
          <span>${t.label}</span>
          ${t.badge ? '<span class="em-hub-badge" id="em-mailbox-badge" style="display:none;">0</span>' : ''}
        </button>`
      ).join('');
  
      nav.addEventListener('click', (e) => {
        const btn = e.target.closest('.em-hub-tab');
        if (btn) switchTab(btn.dataset.tab);
      });
  
      world.insertBefore(nav, insertBeforeEl);
  
      const afterNav = nav.nextSibling;
      [
        { id: 'albums', title: 'Nuestra historia', sub: 'Cargando la biblioteca de capítulos...' },
        { id: 'mailbox', title: 'Buzón de recuerdos', sub: 'Cargando las cartas que esperan ser descubiertas...' },
        { id: 'future', title: 'Nuestro próximo capítulo', sub: 'Cargando los sueños y lugares por vivir...' }
      ].forEach((p) => {
        const section = document.createElement('section');
        section.id = `em-panel-${p.id}`;
        section.className = 'em-hub-panel';
        section.innerHTML = `
          <div class="em-empty-box">
            <h3 style="margin:0 0 6px; color:#f6e7be;">${p.title}</h3>
            <p style="margin:0;">${p.sub}</p>
          </div>
        `;
        world.insertBefore(section, afterNav);
      });
  
      window.dispatchEvent(new CustomEvent('eternia:hub-ready'));
    }
  
    window.EterniaMemoriesHub = {
      switchTab,
      updateMailboxBadge,
      getActiveTab: () => activeTab,
      getClient: () => window.supabaseClient || window.sb || window._supabase || window.supabase || null
    };
  
    const observer = new MutationObserver(() => {
      if (!document.getElementById('em-hub-nav')) mountHub();
    });
  
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        mountHub();
        observer.observe(document.body, { childList: true, subtree: true });
      });
    } else {
      mountHub();
      observer.observe(document.body, { childList: true, subtree: true });
    }
  })();
  