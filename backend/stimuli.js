/* =====================================================================
   JITU! ADMIN — DATA STIMULUS
   CRUD Stimulus (Quill HTML, KaTeX, Tabel, URL Gambar) + Auto kode_stimulus
   ===================================================================== */

window.JituStimuli = (() => {
  /**
   * Ambil semua stimulus dari database
   */
  async function getAll() {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('stimuli')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Ambil 1 stimulus berdasarkan ID
   */
  async function getById(id) {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('stimuli')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Buat kode_stimulus otomatis & unik (contoh: STIM001, STIM002, ...)
   */
  async function generateNextCode() {
    const sb = window.getSB();
    const { data } = await sb.from('stimuli').select('kode_stimulus');
    let maxNum = 0;
    (data || []).forEach((row) => {
      const m = String(row.kode_stimulus || '').match(/^STIM(\d+)$/i);
      if (m) {
        const n = Number(m[1]);
        if (n > maxNum) maxNum = n;
      }
    });
    return `STIM${String(maxNum + 1).padStart(3, '0')}`;
  }

  /**
   * Tambah stimulus baru
   */
  async function create({ nama_stimulus, content, kode_stimulus }) {
    const nama = String(nama_stimulus || '').trim();
    if (!nama) throw new Error('Nama Stimulus wajib diisi.');

    const kode = kode_stimulus && String(kode_stimulus).trim()
      ? String(kode_stimulus).trim().toUpperCase()
      : await generateNextCode();

    const sb = window.getSB();
    const { data, error } = await sb
      .from('stimuli')
      .insert({
        kode_stimulus: kode,
        nama_stimulus: nama,
        content: content || ''
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Perbarui stimulus yang ada
   */
  async function update(id, { nama_stimulus, content, kode_stimulus }) {
    const payload = {};
    if (nama_stimulus !== undefined) {
      const nama = String(nama_stimulus).trim();
      if (!nama) throw new Error('Nama Stimulus wajib diisi.');
      payload.nama_stimulus = nama;
    }
    if (content !== undefined) payload.content = content;
    if (kode_stimulus !== undefined && String(kode_stimulus).trim()) {
      payload.kode_stimulus = String(kode_stimulus).trim().toUpperCase();
    }

    const sb = window.getSB();
    const { data, error } = await sb
      .from('stimuli')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Hapus stimulus
   */
  async function remove(id) {
    const sb = window.getSB();
    const { error } = await sb.from('stimuli').delete().eq('id', id);
    if (error) throw error;
  }

  return {
    getAll,
    getById,
    generateNextCode,
    create,
    update,
    remove
  };
})();
