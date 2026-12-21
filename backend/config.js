/* =====================================================================
   JITU! ADMIN — SUPABASE CONFIGURATION
   Koneksi terpusat ke Database PostgreSQL, RPC, Realtime, & Storage
   ===================================================================== */

window.JituConfig = {
  SUPABASE_URL: 'https://uzfgftfucpeusrhmamic.supabase.co',
  SUPABASE_KEY: 'sb_publishable_8fe_7URds54PSikyEu1Slg_lWx62aHu',
  STORAGE_BUCKET: 'jitu-storage',
  APP_NAME: 'JITU! Admin',
  SESSION_KEY: 'jitu_admin_session',
  SESSION_DURATION_HOURS: 24
};

// Inisialisasi Supabase Client global
window.supabaseClient = null;

(function initSupabase() {
  if (typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function') {
    window.supabaseClient = window.supabase.createClient(
      window.JituConfig.SUPABASE_URL,
      window.JituConfig.SUPABASE_KEY
    );
  } else {
    console.error('Library @supabase/supabase-js belum dimuat.');
  }
})();

/**
 * Helper untuk memastikan client Supabase tersedia
 */
window.getSB = function getSB() {
  if (!window.supabaseClient) {
    if (typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function') {
      window.supabaseClient = window.supabase.createClient(
        window.JituConfig.SUPABASE_URL,
        window.JituConfig.SUPABASE_KEY
      );
    } else {
      throw new Error('Koneksi Supabase belum siap. Periksa koneksi internet atau CDN.');
    }
  }
  return window.supabaseClient;
};
