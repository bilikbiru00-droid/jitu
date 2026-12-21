/* =====================================================================
   JITU! ADMIN — TOKEN MASUK ADMIN
   Lihat & Ubah / Reset Token Masuk Admin di tabel app_settings
   Token awal dari blueprint: 5X6QFA
   ===================================================================== */

window.JituTokenAdmin = (() => {
  const SETTING_KEY = 'admin_token';

  /**
   * Ambil Token Admin yang sedang aktif dari app_settings
   */
  async function getCurrentToken() {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('app_settings')
      .select('setting_value, updated_at')
      .eq('setting_key', SETTING_KEY)
      .maybeSingle();

    if (error) throw error;
    return {
      token: data?.setting_value?.token || '',
      updated_at: data?.updated_at || null
    };
  }

  /**
   * Buat token acak 6 karakter (tanpa O/0/I/1 agar mudah dibaca)
   */
  function generateRandomToken(length = 6) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Simpan / ubah Token Masuk Admin baru (token lama otomatis tidak berlaku)
   */
  async function updateToken(newToken) {
    const clean = String(newToken || '').trim().toUpperCase();
    if (clean.length < 4 || clean.length > 20) {
      throw new Error('Token Admin harus terdiri dari 4 hingga 20 karakter.');
    }
    if (!/^[A-Z0-9]+$/.test(clean)) {
      throw new Error('Token Admin hanya boleh berisi huruf kapital dan angka (tanpa spasi).');
    }

    const sb = window.getSB();
    const { data, error } = await sb
      .from('app_settings')
      .upsert(
        {
          setting_key: SETTING_KEY,
          setting_value: { token: clean }
        },
        { onConflict: 'setting_key' }
      )
      .select('setting_value, updated_at')
      .single();

    if (error) throw error;
    return {
      token: data?.setting_value?.token || clean,
      updated_at: data?.updated_at || new Date().toISOString()
    };
  }

  /**
   * Reset ke token acak baru 6 karakter
   */
  async function resetRandom() {
    const newToken = generateRandomToken(6);
    return updateToken(newToken);
  }

  return {
    getCurrentToken,
    generateRandomToken,
    updateToken,
    resetRandom
  };
})();
