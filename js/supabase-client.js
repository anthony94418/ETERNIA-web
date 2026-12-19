/**
 * ETERNIA 2.0 — Cliente centralizado de Supabase
 */
window.EterniaSupabase = (() => {
    let client = null;
  
    function isConfigured() {
      const cfg = window.ETERNIA_PUBLIC_CONFIG || {};
      return (
        Boolean(cfg.SUPABASE_URL) &&
        Boolean(cfg.SUPABASE_ANON_KEY) &&
        !cfg.SUPABASE_URL.includes('TU-PROYECTO') &&
        !cfg.SUPABASE_ANON_KEY.includes('TU_ANON_KEY')
      );
    }
  
    function getClient() {
      // Reutilizar el cliente si auth.js ya lo creó
      if (window.supabaseClient) {
        client = window.supabaseClient;
        return client;
      }
      if (client) return client;
  
      if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        throw new Error('El SDK de Supabase no se ha cargado.');
      }
      if (!isConfigured()) {
        throw new Error('Configura SUPABASE_URL y SUPABASE_ANON_KEY en js/config-public.js.');
      }
  
      const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.ETERNIA_PUBLIC_CONFIG;
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
  
      // Compartirlo globalmente con auth.js y el resto de módulos
      window.supabaseClient = client;
      return client;
    }
  
    return { isConfigured, getClient };
  })();