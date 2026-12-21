/* =====================================================================
   JITU! ADMIN — AUTHENTICATION
   Validasi Token Masuk Admin (RPC verify_admin_token) & Manajemen Sesi
   ===================================================================== */

window.JituAuth = (() => {
  const SESSION_KEY = window.JituConfig?.SESSION_KEY || 'jitu_admin_session';
  const DURATION_MS = (window.JituConfig?.SESSION_DURATION_HOURS || 24) * 60 * 60 * 1000;

  /**
   * Hash sederhana SHA-256 untuk pencatatan admin_sessions
   */
  async function sha256(text) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Verifikasi token admin ke database Supabase via RPC
   * @param {string} rawToken
   * @returns {Promise<{ok: boolean, message: string}>}
   */
  async function loginWithToken(rawToken) {
    const token = String(rawToken || '').trim().toUpperCase();
    if (!token) {
      return { ok: false, message: 'Token Masuk wajib diisi.' };
    }

    const sb = window.getSB();
    const { data: isValid, error } = await sb.rpc('verify_admin_token', {
      p_token: token
    });

    if (error) {
      return { ok: false, message: `Gagal memverifikasi token: ${error.message}` };
    }

    if (!isValid) {
      return { ok: false, message: 'Token Masuk Admin tidak valid. Silakan periksa kembali.' };
    }

    // Buat sesi lokal + catat ke tabel admin_sessions
    const now = Date.now();
    const expiresAt = new Date(now + DURATION_MS).toISOString();
    const rawSessionId = `${now}-${Math.random().toString(36).slice(2)}-${token}`;
    let tokenHash = rawSessionId;

    try {
      tokenHash = await sha256(rawSessionId);
      await sb.from('admin_sessions').insert({
        session_token_hash: tokenHash,
        expires_at: expiresAt
      });
    } catch {
      // Tetap lanjut jika pencatatan log sesi gagal
    }

    const session = {
      role: 'admin',
      hash: tokenHash,
      loggedInAt: new Date(now).toISOString(),
      expiresAt
    };

    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, message: 'Login berhasil! Mengalihkan ke Dashboard...' };
  }

  /**
   * Ambil sesi admin aktif (null jika belum login atau expired)
   */
  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw);
      if (!session || session.role !== 'admin' || !session.expiresAt) return null;
      if (Date.now() > new Date(session.expiresAt).getTime()) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return session;
    } catch {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  }

  function isAuthenticated() {
    return Boolean(getSession());
  }

  /**
   * Proteksi halaman admin (arahkan ke index.html jika belum login)
   */
  function requireAdmin() {
    if (!isAuthenticated()) {
      const isInSubdir = window.location.pathname.includes('/appearance/');
      window.location.href = isInSubdir ? '../index.html' : 'index.html';
      return false;
    }
    return true;
  }

  /**
   * Redirect otomatis ke dashboard jika sudah login saat membuka index.html
   */
  function redirectIfAuthenticated() {
    if (isAuthenticated()) {
      window.location.href = 'appearance/dashboard.html';
      return true;
    }
    return false;
  }

  /**
   * Hapus sesi lokal & kembali ke halaman login
   */
  function logout() {
    localStorage.removeItem(SESSION_KEY);
    const isInSubdir = window.location.pathname.includes('/appearance/');
    window.location.href = isInSubdir ? '../index.html' : 'index.html';
  }

  return {
    loginWithToken,
    getSession,
    isAuthenticated,
    requireAdmin,
    redirectIfAuthenticated,
    logout
  };
})();
