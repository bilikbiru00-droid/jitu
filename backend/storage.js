/* =====================================================================
   JITU! ADMIN — SUPABASE STORAGE MANAGER
   Upload, List, Salin URL, dan Hapus file di bucket publik jitu-storage
   ===================================================================== */

window.JituStorage = (() => {
  const BUCKET = window.JituConfig?.STORAGE_BUCKET || 'jitu-storage';

  /**
   * Ambil daftar seluruh file dari tabel metadata storage_files
   */
  async function getAll() {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('storage_files')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Bersihkan nama file agar aman disimpan di bucket
   */
  function sanitizeFileName(name) {
    const parts = String(name || 'file').split('.');
    const ext = parts.length > 1 ? `.${parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '')}` : '';
    const base = parts
      .join('.')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 60) || 'file';
    return `${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${base}${ext}`;
  }

  /**
   * Upload file ke Supabase Storage bucket jitu-storage & catat ke storage_files
   * @param {File} file
   * @param {string} folder - opsional subfolder (default: 'uploads')
   * @returns {Promise<Object>} metadata file yang tersimpan
   */
  async function uploadFile(file, folder = 'uploads') {
    if (!file) throw new Error('Pilih file terlebih dahulu.');

    const sb = window.getSB();
    const safeName = sanitizeFileName(file.name);
    const filePath = `${folder}/${safeName}`;

    // 1. Upload fisik ke Supabase Storage
    const { error: uploadErr } = await sb.storage
      .from(BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || 'application/octet-stream'
      });

    if (uploadErr) throw uploadErr;

    // 2. Ambil Public URL
    const { data: urlData } = sb.storage.from(BUCKET).getPublicUrl(filePath);
    const publicUrl = urlData?.publicUrl || '';

    // 3. Simpan metadata ke tabel storage_files
    const { data: meta, error: metaErr } = await sb
      .from('storage_files')
      .insert({
        nama_file: file.name,
        bucket: BUCKET,
        file_path: filePath,
        public_url: publicUrl,
        mime_type: file.type || null,
        ukuran: file.size || 0
      })
      .select()
      .single();

    if (metaErr) {
      // Rollback file fisik jika pencatatan metadata gagal
      await sb.storage.from(BUCKET).remove([filePath]).catch(() => {});
      throw metaErr;
    }

    return meta;
  }

  /**
   * Hapus file dari bucket jitu-storage dan tabel storage_files
   * @param {string} id - UUID di tabel storage_files
   * @param {string} filePath - path file di bucket
   */
  async function removeFile(id, filePath) {
    const sb = window.getSB();

    if (filePath) {
      const { error: storageErr } = await sb.storage.from(BUCKET).remove([filePath]);
      if (storageErr) {
        console.warn('Gagal menghapus file fisik dari bucket:', storageErr.message);
      }
    }

    const { error: dbErr } = await sb
      .from('storage_files')
      .delete()
      .eq('id', id);

    if (dbErr) throw dbErr;
  }

  /**
   * Cek apakah mime_type termasuk gambar
   */
  function isImage(mimeType = '', fileName = '') {
    if (String(mimeType).startsWith('image/')) return true;
    return /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(fileName);
  }

  return {
    BUCKET,
    getAll,
    uploadFile,
    removeFile,
    isImage
  };
})();
