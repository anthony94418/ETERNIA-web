/* ==========================================================================
   ETERNIA - Autenticación simple (Código secreto + Nombre, sin correo)
   Requiere tener activado "Anonymous sign-ins" en Supabase Auth.
   ========================================================================== */

   (function () {
    const cfg = window.ETERNIA_PUBLIC_CONFIG || {};
    const SUPABASE_URL = cfg.SUPABASE_URL || '';
    const SUPABASE_ANON_KEY = cfg.SUPABASE_ANON_KEY || '';
  
    if (!window.supabase || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
      console.error('[ETERNIA Auth] Falta el SDK de Supabase o config-public.js');
      return;
    }
  
    // Reutiliza EterniaSupabase si existe para evitar múltiples clientes
    const supabaseClient =
      (window.EterniaSupabase && typeof window.EterniaSupabase.getClient === 'function'
        ? window.EterniaSupabase.getClient()
        : null) ||
      window.supabaseClient ||
      window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
  
    window.supabaseClient = supabaseClient;
  
    // Estado compartido para el resto de módulos (recuerdos, chat, etc.)
    window.ETERNIA_AUTH = {
      client: supabaseClient,
      user: null,
      spaceId: null,
      displayName: null
    };
  
    let validatedCode = null;
    let validatedSpaceId = null;
    let presenceChannel = null;
  
    /* ---------------- UI del portal (se inyecta sola) ---------------- */
    function ensureAuthOverlay() {
      let overlay = document.getElementById('eternia-auth-gate');
      if (overlay) return overlay;
  
      overlay = document.createElement('div');
      overlay.id = 'eternia-auth-gate';
      overlay.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(10, 10, 18, 0.92);
        backdrop-filter: blur(8px);
        font-family: system-ui, -apple-system, sans-serif;
        color: #fff;
        padding: 20px;
      `;
  
      overlay.innerHTML = `
        <div style="
          width: 100%;
          max-width: 380px;
          background: #171726;
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 18px;
          padding: 28px 24px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.5);
          text-align: center;
        ">
          <h2 style="margin: 0 0 6px; font-size: 24px; letter-spacing: 2px;">ETERNIA</h2>
          <p id="eternia-auth-subtitle" style="margin: 0 0 22px; font-size: 14px; color: #b7b7d0;">
            Ingresa el código secreto para entrar
          </p>
  
          <!-- PASO 1: Código secreto -->
          <form id="eternia-step-code">
            <input
              id="eternia-code-input"
              type="password"
              placeholder="Código secreto"
              autocomplete="off"
              required
              style="
                width: 100%;
                box-sizing: border-box;
                padding: 12px 14px;
                border-radius: 10px;
                border: 1px solid rgba(255,255,255,0.18);
                background: #0f0f1a;
                color: #fff;
                font-size: 15px;
                margin-bottom: 12px;
                outline: none;
              "
            />
            <button
              id="eternia-code-btn"
              type="submit"
              style="
                width: 100%;
                padding: 12px;
                border: none;
                border-radius: 10px;
                background: #ff5e95;
                color: #fff;
                font-size: 15px;
                font-weight: 600;
                cursor: pointer;
              "
            >
              Verificar código
            </button>
          </form>
  
          <!-- PASO 2: Solo nombre o apodo -->
          <form id="eternia-step-name" style="display: none;">
            <input
              id="eternia-name-input"
              type="text"
              placeholder="Tu nombre o apodo"
              maxlength="40"
              autocomplete="off"
              required
              style="
                width: 100%;
                box-sizing: border-box;
                padding: 12px 14px;
                border-radius: 10px;
                border: 1px solid rgba(255,255,255,0.18);
                background: #0f0f1a;
                color: #fff;
                font-size: 15px;
                margin-bottom: 12px;
                outline: none;
              "
            />
            <button
              id="eternia-name-btn"
              type="submit"
              style="
                width: 100%;
                padding: 12px;
                border: none;
                border-radius: 10px;
                background: #ff5e95;
                color: #fff;
                font-size: 15px;
                font-weight: 600;
                cursor: pointer;
              "
            >
              Entrar a ETERNIA
            </button>
            <button
              id="eternia-back-btn"
              type="button"
              style="
                margin-top: 10px;
                width: 100%;
                padding: 8px;
                border: none;
                background: transparent;
                color: #b7b7d0;
                font-size: 13px;
                cursor: pointer;
              "
            >
              ← Cambiar código
            </button>
          </form>
  
          <p
            id="eternia-auth-error"
            style="
              margin: 14px 0 0;
              min-height: 18px;
              font-size: 13px;
              color: #ff6b6b;
            "
          ></p>
        </div>
      `;
  
      document.body.appendChild(overlay);
      return overlay;
    }
  
    function showLogoutBar(displayName, spaceId, userId) {
      let bar = document.getElementById('eternia-session-bar');
      if (bar) bar.remove();
  
      bar = document.createElement('div');
      bar.id = 'eternia-session-bar';
      bar.style.cssText = `
        position: fixed;
        top: 14px;
        right: 14px;
        z-index: 9999;
        display: flex;
        align-items: center;
        gap: 10px;
        background: rgba(23, 23, 38, 0.85);
        border: 1px solid rgba(255,255,255,0.14);
        padding: 6px 12px;
        border-radius: 999px;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 13px;
        color: #fff;
        backdrop-filter: blur(6px);
      `;
  
      bar.innerHTML = `
        <span id="eternia-presence-text">${displayName || 'Miembro'}</span>
        <button id="eternia-logout-btn" type="button" style="
          border: none;
          background: rgba(255, 94, 149, 0.22);
          color: #ff9dc0;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 12px;
          cursor: pointer;
        ">Cerrar sesión</button>
      `;
  
      document.body.appendChild(bar);
  
      document.getElementById('eternia-logout-btn').addEventListener('click', async () => {
        if (presenceChannel) {
          await supabaseClient.removeChannel(presenceChannel);
        }
        await supabaseClient.auth.signOut();
        location.reload();
      });
  
      // Presencia en tiempo real para ver si ambos están conectados
      if (spaceId && userId) {
        presenceChannel = supabaseClient.channel(`eternia-space-${spaceId}`, {
          config: { presence: { key: userId } }
        });
  
        const updatePresenceUI = () => {
          const state = presenceChannel.presenceState();
          const names = [];
          Object.values(state).forEach((entries) => {
            entries.forEach((entry) => {
              if (entry.name && !names.includes(entry.name)) {
                names.push(entry.name);
              }
            });
          });
  
          const textEl = document.getElementById('eternia-presence-text');
          if (!textEl) return;
  
          if (names.length > 1) {
            textEl.textContent = `● ${names.join(' · ')}`;
            textEl.style.color = '#7ef7b0';
          } else {
            textEl.textContent = `● ${names[0] || displayName}`;
            textEl.style.color = '#fff';
          }
        };
  
        presenceChannel
          .on('presence', { event: 'sync' }, updatePresenceUI)
          .on('presence', { event: 'join' }, updatePresenceUI)
          .on('presence', { event: 'leave' }, updatePresenceUI)
          .subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
              await presenceChannel.track({
                name: displayName || 'Miembro',
                online_at: new Date().toISOString()
              });
            }
          });
      }
    }
  
    function hideAuthOverlay() {
      const overlay = document.getElementById('eternia-auth-gate');
      if (overlay) overlay.remove();
    }
  
    /* ---------------- Lógica de autenticación ---------------- */
    async function getCurrentMembership(userId) {
      const { data, error } = await supabaseClient
        .from('space_members')
        .select('space_id, member_role')
        .eq('user_id', userId)
        .maybeSingle();
  
      if (error) {
        console.error('[ETERNIA Auth] Error leyendo space_members:', error);
        return null;
      }
      return data;
    }
  
    function finishAuth(user, spaceId, displayName) {
      window.ETERNIA_AUTH.user = user;
      window.ETERNIA_AUTH.spaceId = spaceId;
      window.ETERNIA_AUTH.displayName = displayName;
  
      hideAuthOverlay();
      showLogoutBar(displayName, spaceId, user.id);
      window.dispatchEvent(new CustomEvent('eternia:ready', { detail: window.ETERNIA_AUTH }));
    }
  
    async function initAuth() {
      // 1. Revisar si ya tiene sesión activa
      const { data: sessionData } = await supabaseClient.auth.getSession();
      const session = sessionData && sessionData.session;
  
      if (session && session.user) {
        const membership = await getCurrentMembership(session.user.id);
        if (membership && membership.space_id) {
          const displayName =
            (session.user.user_metadata && session.user.user_metadata.display_name) ||
            'Miembro';
          finishAuth(session.user, membership.space_id, displayName);
          return;
        }
      }
  
      // 2. Si no tiene sesión (o no pertenece al espacio), mostrar portal
      const overlay = ensureAuthOverlay();
      const stepCodeForm = overlay.querySelector('#eternia-step-code');
      const stepNameForm = overlay.querySelector('#eternia-step-name');
      const codeInput = overlay.querySelector('#eternia-code-input');
      const codeBtn = overlay.querySelector('#eternia-code-btn');
      const nameInput = overlay.querySelector('#eternia-name-input');
      const nameBtn = overlay.querySelector('#eternia-name-btn');
      const backBtn = overlay.querySelector('#eternia-back-btn');
      const subtitle = overlay.querySelector('#eternia-auth-subtitle');
      const errorEl = overlay.querySelector('#eternia-auth-error');
  
      // Paso 1: Validar el código secreto
      stepCodeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorEl.textContent = '';
  
        const code = codeInput.value.trim();
        if (!code) {
          errorEl.textContent = 'Escribe el código secreto.';
          return;
        }
  
        codeBtn.disabled = true;
        codeBtn.textContent = 'Verificando...';
  
        const { data, error } = await supabaseClient.rpc('verify_eternia_secret', {
          p_secret_code: code
        });
  
        codeBtn.disabled = false;
        codeBtn.textContent = 'Verificar código';
  
        if (error) {
          console.error('[ETERNIA Auth] Error verify_eternia_secret:', error);
          errorEl.textContent = 'Error al verificar: ' + error.message;
          return;
        }
  
        if (!data || data.valid !== true) {
          errorEl.textContent = 'Código incorrecto. Verifica e intenta de nuevo.';
          return;
        }
  
        validatedCode = code;
        validatedSpaceId = data.space_id || null;
  
        stepCodeForm.style.display = 'none';
        stepNameForm.style.display = 'block';
        subtitle.textContent = 'Código correcto. ¿Cómo quieres aparecer?';
        nameInput.focus();
      });
  
      // Botón volver al paso 1
      backBtn.addEventListener('click', () => {
        errorEl.textContent = '';
        stepNameForm.style.display = 'none';
        stepCodeForm.style.display = 'block';
        subtitle.textContent = 'Ingresa el código secreto para entrar';
        validatedCode = null;
        validatedSpaceId = null;
      });
  
      // Paso 2: Entrar solo con nombre (sesión anónima en Supabase)
      stepNameForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorEl.textContent = '';
  
        const displayName = nameInput.value.trim();
        if (!displayName) {
          errorEl.textContent = 'Escribe tu nombre o apodo para continuar.';
          return;
        }
  
        nameBtn.disabled = true;
        nameBtn.textContent = 'Entrando...';
  
        let user = null;
        const { data: currentSession } = await supabaseClient.auth.getSession();
  
        if (currentSession && currentSession.session && currentSession.session.user) {
          user = currentSession.session.user;
          await supabaseClient.auth.updateUser({ data: { display_name: displayName } });
        } else {
          const { data: authData, error: authError } =
            await supabaseClient.auth.signInAnonymously({
              options: {
                data: { display_name: displayName }
              }
            });
  
          if (authError || !authData || !authData.user) {
            console.error('[ETERNIA Auth] Error signInAnonymously:', authError);
            errorEl.textContent =
              'No se pudo iniciar sesión: ' +
              (authError ? authError.message : 'Verifica Anonymous sign-ins en Supabase.');
            nameBtn.disabled = false;
            nameBtn.textContent = 'Entrar a ETERNIA';
            return;
          }
          user = authData.user;
        }
  
        // Vincular el usuario al espacio en space_members
        const { data: claimData, error: claimError } = await supabaseClient.rpc('claim_space_access', {
          p_secret_code: validatedCode,
          p_invite_token: null
        });
  
        if (claimError) {
          console.error('[ETERNIA Auth] Error claim_space_access:', claimError);
          errorEl.textContent = 'No se pudo entrar al espacio: ' + claimError.message;
          nameBtn.disabled = false;
          nameBtn.textContent = 'Entrar a ETERNIA';
          return;
        }
  
        const finalSpaceId = (claimData && claimData.space_id) || validatedSpaceId;
        finishAuth(user, finalSpaceId, displayName);
      });
    }
  
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initAuth);
    } else {
      initAuth();
    }
  })();