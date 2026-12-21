/* =====================================================================
   JITU! ADMIN — DATA USER (SISWA)
   Auto Kapital Nama, Username Otomatis (nama tengah), Password (3 huruf + 3 angka)
   ===================================================================== */

window.JituUsers = (() => {
  /**
   * Ambil semua akun siswa dari tabel profiles
   */
  async function getAll() {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('profiles')
      .select('id, username, password, nama, role, status, created_at, updated_at')
      .eq('role', 'siswa')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Buat password acak: 3 huruf kecil + 3 angka (contoh: fps558)
   */
  function generatePassword() {
    const letters = 'abcdefghjkmnpqrstuvwxyz';
    const digits = '0123456789';
    let pass = '';
    for (let i = 0; i < 3; i++) {
      pass += letters.charAt(Math.floor(Math.random() * letters.length));
    }
    for (let i = 0; i < 3; i++) {
      pass += digits.charAt(Math.floor(Math.random() * digits.length));
    }
    return pass;
  }

  /**
   * Bentuk base username dari nama tengah siswa (huruf kecil, hanya a-z0-9)
   * - >= 3 kata : ambil kata tengah (Math.floor(len / 2))
   * - 2 kata    : ambil kata ke-2 (index 1)
   * - 1 kata    : ambil kata ke-1 (index 0)
   */
  function extractBaseUsername(fullName) {
    const clean = String(fullName || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(Boolean);

    if (clean.length === 0) return 'siswa';
    if (clean.length === 1) return clean[0];
    if (clean.length === 2) return clean[1];
    return clean[Math.floor(clean.length / 2)];
  }

  /**
   * Pastikan username unik terhadap data di database
   */
  async function generateUniqueUsername(fullName, existingSet = null) {
    const base = extractBaseUsername(fullName);
    let used = existingSet;

    if (!used) {
      const sb = window.getSB();
      const { data } = await sb.from('profiles').select('username');
      used = new Set((data || []).map((u) => String(u.username || '').toLowerCase()));
    }

    if (!used.has(base)) return base;

    let counter = 2;
    while (used.has(`${base}${counter}`)) {
      counter++;
    }
    return `${base}${counter}`;
  }

  /**
   * Tambah 1 user siswa baru cukup dari Nama Lengkap
   */
  async function create(namaLengkap) {
    const namaUpper = String(namaLengkap || '').trim().replace(/\s+/g, ' ').toUpperCase();
    if (!namaUpper) {
      throw new Error('Nama Lengkap wajib diisi.');
    }

    const username = await generateUniqueUsername(namaUpper);
    const password = generatePassword();
    const sb = window.getSB();

    const { data, error } = await sb
      .from('profiles')
      .insert({
        nama: namaUpper,
        username,
        password,
        role: 'siswa',
        status: 'aktif'
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Edit data siswa (Nama otomatis huruf kapital)
   */
  async function update(id, { nama, username, password, status }) {
    const payload = {};
    if (nama !== undefined) payload.nama = String(nama).trim().replace(/\s+/g, ' ').toUpperCase();
    if (username !== undefined) payload.username = String(username).trim().toLowerCase().replace(/\s+/g, '');
    if (password !== undefined) payload.password = String(password).trim();
    if (status !== undefined) payload.status = status;

    const sb = window.getSB();
    const { data, error } = await sb
      .from('profiles')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Blokir atau buka blokir satu akun
   */
  async function toggleStatus(id, currentStatus) {
    const nextStatus = currentStatus === 'diblokir' ? 'aktif' : 'diblokir';
    return update(id, { status: nextStatus });
  }

  /**
   * Blokir / aktifkan massal
   */
  async function bulkSetStatus(ids, status) {
    if (!Array.isArray(ids) || ids.length === 0) return;
    const sb = window.getSB();
    const { error } = await sb
      .from('profiles')
      .update({ status })
      .in('id', ids);
    if (error) throw error;
  }

  /**
   * Hapus satu akun siswa
   */
  async function remove(id) {
    const sb = window.getSB();
    const { error } = await sb.from('profiles').delete().eq('id', id);
    if (error) throw error;
  }

  /**
   * Hapus massal akun siswa
   */
  async function bulkRemove(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return;
    const sb = window.getSB();
    const { error } = await sb.from('profiles').delete().in('id', ids);
    if (error) throw error;
  }

  return {
    getAll,
    generatePassword,
    extractBaseUsername,
    generateUniqueUsername,
    create,
    update,
    toggleStatus,
    bulkSetStatus,
    remove,
    bulkRemove
  };
})();
