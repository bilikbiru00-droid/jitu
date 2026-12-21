/* =====================================================================
   JITU! ADMIN — DATA PAKET CBT & LIVE CODES
   CRUD Paket CBT + RPC get_live_codes (Kode Akses 10 mnt & Pengawas 15 mnt)
   ===================================================================== */

window.JituPackages = (() => {
  /**
   * Ambil seluruh paket CBT beserta jumlah soal di dalamnya
   */
  async function getAll() {
    const sb = window.getSB();
    const [{ data: pkgs, error: pkgErr }, { data: pqRows, error: pqErr }] = await Promise.all([
      sb.from('packages').select('*').order('created_at', { ascending: false }),
      sb.from('package_questions').select('package_id, is_visible')
    ]);

    if (pkgErr) throw pkgErr;
    if (pqErr) throw pqErr;

    const countMap = new Map();
    (pqRows || []).forEach((r) => {
      if (r.is_visible !== false) {
        countMap.set(r.package_id, (countMap.get(r.package_id) || 0) + 1);
      }
    });

    return (pkgs || []).map((p) => {
      const st = window.JituUtils.getPackageStatus(p);
      return {
        ...p,
        jumlah_soal: countMap.get(p.id) || 0,
        status_key: st.key,
        status_label: st.label,
        status_badge: st.badge
      };
    });
  }

  /**
   * Ambil detail 1 paket CBT
   */
  async function getById(id) {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('packages')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Ambil Kode Akses (10 menit) & Kode Pengawas (15 menit) via RPC get_live_codes
   */
  async function getLiveCodes() {
    const sb = window.getSB();
    const { data, error } = await sb.rpc('get_live_codes');
    if (error) throw error;
    return data;
  }

  /**
   * Tambah paket CBT baru
   */
  async function create(payload) {
    const judul = String(payload.judul || '').trim();
    if (!judul) throw new Error('Nama Paket wajib diisi.');

    const insertData = {
      judul,
      deskripsi: String(payload.deskripsi || '').trim(),
      waktu_mulai: payload.waktu_mulai || null,
      waktu_selesai: payload.waktu_selesai || null,
      durasi_menit: Math.max(1, Number(payload.durasi_menit) || 75),
      jumlah_upaya: Math.max(0, Number(payload.jumlah_upaya) || 0),
      kumpulkan_sisa_menit: Math.max(0, Number(payload.kumpulkan_sisa_menit) ?? 15),
      acak_soal: payload.acak_soal !== undefined ? Boolean(payload.acak_soal) : true,
      acak_opsi: payload.acak_opsi !== undefined ? Boolean(payload.acak_opsi) : true,
      tampilkan_nilai: payload.tampilkan_nilai !== undefined ? Boolean(payload.tampilkan_nilai) : true,
      tampilkan_review: payload.tampilkan_review !== undefined ? Boolean(payload.tampilkan_review) : true
    };

    const sb = window.getSB();
    const { data, error } = await sb
      .from('packages')
      .insert(insertData)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Edit paket CBT
   */
  async function update(id, payload) {
    const updateData = {};
    if (payload.judul !== undefined) {
      const judul = String(payload.judul).trim();
      if (!judul) throw new Error('Nama Paket wajib diisi.');
      updateData.judul = judul;
    }
    if (payload.deskripsi !== undefined) updateData.deskripsi = String(payload.deskripsi).trim();
    if (payload.waktu_mulai !== undefined) updateData.waktu_mulai = payload.waktu_mulai || null;
    if (payload.waktu_selesai !== undefined) updateData.waktu_selesai = payload.waktu_selesai || null;
    if (payload.durasi_menit !== undefined) updateData.durasi_menit = Math.max(1, Number(payload.durasi_menit) || 75);
    if (payload.jumlah_upaya !== undefined) updateData.jumlah_upaya = Math.max(0, Number(payload.jumlah_upaya) || 0);
    if (payload.kumpulkan_sisa_menit !== undefined) {
      updateData.kumpulkan_sisa_menit = Math.max(0, Number(payload.kumpulkan_sisa_menit) || 0);
    }
    if (payload.acak_soal !== undefined) updateData.acak_soal = Boolean(payload.acak_soal);
    if (payload.acak_opsi !== undefined) updateData.acak_opsi = Boolean(payload.acak_opsi);
    if (payload.tampilkan_nilai !== undefined) updateData.tampilkan_nilai = Boolean(payload.tampilkan_nilai);
    if (payload.tampilkan_review !== undefined) updateData.tampilkan_review = Boolean(payload.tampilkan_review);

    const sb = window.getSB();
    const { data, error } = await sb
      .from('packages')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Hapus paket CBT
   */
  async function remove(id) {
    const sb = window.getSB();
    const { error } = await sb.from('packages').delete().eq('id', id);
    if (error) throw error;
  }

  return {
    getAll,
    getById,
    getLiveCodes,
    create,
    update,
    remove
  };
})();
