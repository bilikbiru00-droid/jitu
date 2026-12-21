/* =====================================================================
   JITU! ADMIN — BUKU NILAI & REVIEW JAWABAN
   Query v_buku_nilai, riwayat upaya, log pelanggaran, & detail review
   ===================================================================== */

window.JituGrades = (() => {
  /**
   * Ambil daftar paket CBT beserta ringkasan jumlah peserta & rata-rata nilai
   */
  async function getPackagesSummary() {
    const sb = window.getSB();
    const [{ data: pkgs, error: pkgErr }, { data: nilaiRows, error: nErr }] = await Promise.all([
      sb.from('packages').select('id, judul, waktu_mulai, waktu_selesai, durasi_menit').order('created_at', { ascending: false }),
      sb.from('v_buku_nilai').select('package_id, nilai_tertinggi')
    ]);

    if (pkgErr) throw pkgErr;
    if (nErr) throw nErr;

    const statsMap = new Map();
    (nilaiRows || []).forEach((r) => {
      if (!statsMap.has(r.package_id)) {
        statsMap.set(r.package_id, { count: 0, total: 0 });
      }
      const s = statsMap.get(r.package_id);
      s.count += 1;
      s.total += Number(r.nilai_tertinggi) || 0;
    });

    return (pkgs || []).map((p) => {
      const s = statsMap.get(p.id) || { count: 0, total: 0 };
      return {
        ...p,
        jumlah_peserta: s.count,
        rata_rata: s.count > 0 ? Number((s.total / s.count).toFixed(2)) : 0
      };
    });
  }

  /**
   * Ambil daftar nilai per paket dari view v_buku_nilai (otomatis nilai tertinggi)
   */
  async function getPackageGrades(packageId) {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('v_buku_nilai')
      .select('*')
      .eq('package_id', packageId)
      .order('nilai_tertinggi', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Ambil seluruh riwayat upaya + log pelanggaran seorang siswa pada 1 paket
   */
  async function getStudentAttemptHistory(packageId, userId) {
    const sb = window.getSB();
    const { data: attempts, error } = await sb
      .from('attempts')
      .select('*, violation_logs(id, jenis, waktu_kejadian, detail)')
      .eq('package_id', packageId)
      .eq('user_id', userId)
      .order('nomor_upaya', { ascending: true });

    if (error) throw error;
    return attempts || [];
  }

  /**
   * Ambil review lengkap jawaban peserta untuk 1 attempt tertentu
   */
  async function getAttemptReview(attemptId) {
    const sb = window.getSB();

    // 1. Info attempt + user + paket
    const { data: attempt, error: attErr } = await sb
      .from('attempts')
      .select('*, profiles(nama, username), packages(id, judul)')
      .eq('id', attemptId)
      .single();
    if (attErr) throw attErr;

    // 2. Ambil soal paket, jawaban siswa, & opsi/kategori/pernyataan
    const [{ data: pkgQuestions, error: pqErr }, { data: answers, error: ansErr }] = await Promise.all([
      sb
        .from('package_questions')
        .select('urutan, poin, question_id, questions(id, kode_soal, tipe, pertanyaan, pembahasan, stimulus_id, stimuli(kode_stimulus, nama_stimulus, content))')
        .eq('package_id', attempt.package_id)
        .order('urutan', { ascending: true }),
      sb
        .from('attempt_answers')
        .select('*')
        .eq('attempt_id', attemptId)
    ]);

    if (pqErr) throw pqErr;
    if (ansErr) throw ansErr;

    const qIds = (pkgQuestions || []).map((pq) => pq.question_id);
    const ansMap = new Map();
    (answers || []).forEach((a) => ansMap.set(a.question_id, a));

    let optRows = [];
    let catRows = [];
    let stmtRows = [];

    if (qIds.length > 0) {
      const [oRes, cRes, sRes] = await Promise.all([
        sb.from('question_options').select('*').in('question_id', qIds).order('urutan', { ascending: true }),
        sb.from('question_categories').select('*').in('question_id', qIds).order('urutan', { ascending: true }),
        sb.from('question_statements').select('*').in('question_id', qIds).order('urutan', { ascending: true })
      ]);
      optRows = oRes.data || [];
      catRows = cRes.data || [];
      stmtRows = sRes.data || [];
    }

    const items = (pkgQuestions || []).map((pq) => {
      const q = pq.questions || {};
      const qid = pq.question_id;
      const ans = ansMap.get(qid) || null;
      return {
        urutan: pq.urutan,
        poin_maksimal: Number(pq.poin) || 0,
        question_id: qid,
        kode_soal: q.kode_soal || '-',
        tipe: q.tipe || 'PG',
        pertanyaan: q.pertanyaan || '',
        pembahasan: q.pembahasan || '',
        stimulus: q.stimuli || null,
        options: optRows.filter((o) => o.question_id === qid),
        categories: catRows.filter((c) => c.question_id === qid),
        statements: stmtRows.filter((s) => s.question_id === qid),
        answer: ans
      };
    });

    return { attempt, items };
  }

  /**
   * Export rekap nilai 1 paket ke Excel menggunakan SheetJS (opsional)
   */
  function exportGradesToExcel(namaPaket, rows) {
    if (typeof window.XLSX === 'undefined') {
      throw new Error('Library SheetJS (XLSX) belum dimuat.');
    }
    const exportRows = (rows || []).map((r, i) => ({
      No: i + 1,
      'Nama Lengkap': r.nama_lengkap,
      Username: r.username,
      'Nilai Tertinggi': Number(r.nilai_tertinggi || 0),
      'Jumlah Upaya': r.jumlah_upaya,
      'Total Pelanggaran': r.total_pelanggaran,
      'Terakhir Selesai': r.terakhir_selesai ? window.JituUtils.formatDateTimeWIB(r.terakhir_selesai) : '-'
    }));

    const ws = window.XLSX.utils.json_to_sheet(exportRows);
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, 'Buku Nilai');
    const safeName = String(namaPaket || 'Paket').replace(/[^a-zA-Z0-9_-]/g, '_');
    window.XLSX.writeFile(wb, `Nilai_${safeName}.xlsx`);
  }

  return {
    getPackagesSummary,
    getPackageGrades,
    getStudentAttemptHistory,
    getAttemptReview,
    exportGradesToExcel
  };
})();
