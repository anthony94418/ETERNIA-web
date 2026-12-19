/**
 * ETERNIA 2.0 — Notificaciones del navegador + sonido suave + título con contador
 */
(() => {
    const DEFAULT_TITLE = document.title || 'ETERNIA';
    let unread = 0;
    let audioCtx = null;
  
    function playChime() {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
  
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      } catch {
        // El navegador bloquea audio si aún no hubo interacción
      }
    }
  
    function updateTitle() {
      document.title = unread > 0 ? `(${unread}) ${DEFAULT_TITLE}` : DEFAULT_TITLE;
    }
  
    function notify(title, body, options = {}) {
      const isHidden = document.hidden || !document.hasFocus();
      const force = Boolean(options.force);
  
      if (isHidden) {
        unread += 1;
        updateTitle();
      }
  
      // Toast dentro de la app si está visible
      if (!isHidden && window.MemoriesWorld?.showToast) {
        window.MemoriesWorld.showToast(`${title}: ${body}`, 3800);
      }
  
      playChime();
  
      if (!('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;
      if (!isHidden && !force) return;
  
      const n = new Notification(title, {
        body,
        tag: options.tag || 'eternia-alert',
        renotify: true
      });
  
      n.onclick = () => {
        window.focus();
        if (typeof options.onClick === 'function') options.onClick();
        n.close();
      };
    }
  
    function updateButton(btn) {
      if (!btn) return;
      if (!('Notification' in window)) {
        btn.textContent = '🔕';
        btn.title = 'Tu navegador no soporta notificaciones';
        btn.disabled = true;
        return;
      }
      const p = Notification.permission;
      if (p === 'granted') {
        btn.textContent = '🔔';
        btn.title = 'Notificaciones activadas';
      } else if (p === 'denied') {
        btn.textContent = '🔕';
        btn.title = 'Notificaciones bloqueadas en el navegador';
      } else {
        btn.textContent = '🔔 Activar';
        btn.title = 'Activar notificaciones de mensajes y recuerdos';
      }
    }
  
    function mountButton() {
      const actions = document.querySelector('.ms-header-actions');
      if (!actions || document.getElementById('en-notify-btn')) return;
  
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'en-notify-btn';
      btn.className = 'ms-btn ms-btn-ghost';
      btn.style.padding = '6px 10px';
      updateButton(btn);
  
      btn.addEventListener('click', async () => {
        if (!('Notification' in window)) return;
        if (Notification.permission === 'default') {
          await Notification.requestPermission();
        }
        updateButton(btn);
        if (Notification.permission === 'granted') {
          notify('ETERNIA', '¡Listo! Ya recibirás avisos de mensajes y recuerdos.', { force: true });
        }
      });
  
      actions.prepend(btn);
    }
  
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        unread = 0;
        updateTitle();
      }
    });
    window.addEventListener('focus', () => {
      unread = 0;
      updateTitle();
    });
  
    const observer = new MutationObserver(() => mountButton());
    if (document.body) {
      mountButton();
      observer.observe(document.body, { childList: true, subtree: true });
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        mountButton();
        observer.observe(document.body, { childList: true, subtree: true });
      });
    }
  
    window.EterniaNotify = { notify, playChime };
  })();