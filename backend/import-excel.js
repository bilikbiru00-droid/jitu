/* =====================================================================
   JITU! ADMIN — IMPORT SOAL EXCEL (SHEETJS)
   Parser 3 Sheet: PG, PGK, KATEGORI (opsi & pernyataan dinamis)
   + Generator Download Template Excel
   ===================================================================== */

window.JituImportExcel = (() => {
  function ensureXLSX() {
    if (typeof window.XLSX === 'undefined') {
      throw new Error('Library SheetJS (XLSX) belum dimuat.');
    }
    return window.XLSX;
  }

  /**
   * Ambil daftar kolom opsi dinamis (opsi_A, opsi_B, ..., opsi_F, ...)
   */
  function extractDynamicOptions(row) {
    const entries = [];
    Object.keys(row).forEach((key) => {
      const m = key.trim().match(/^opsi_([A-Za-z]+)$/i);
      if (m) {
        const val = row[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          entries.push({
            label: m[1].toUpperCase(),
            content: String(val).trim()
          });
        }
      }
    });
    entries.sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }));
    return entries;
  }

  /**
   * Ambil daftar kategori dinamis (kategori_1, kategori_2, ...)
   */
  function extractDynamicCategories(row) {
    const entries = [];
    Object.keys(row).forEach((key) => {
      const m = key.trim().match(/^kategori_(\d+)$/i);
      if (m) {
        const val = row[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          entries.push({
            urutan: Number(m[1]),
            nama_kategori: String(val).trim()
          });
        }
      }
    });
    entries.sort((a, b) => a.urutan - b.urutan);
    return entries;
  }

  /**
   * Ambil daftar pasangan pernyataan_N & jawaban_N dinamis
   */
  function extractDynamicStatements(row) {
    const entries = [];
    Object.keys(row).forEach((key) => {
      const m = key.trim().match(/^pernyataan_(\d+)$/i);
      if (m) {
        const idx = Number(m[1]);
        const val = row[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          // Cari pasangan jawaban_N tanpa sensitif huruf besar/kecil
          const jKey = Object.keys(row).find(
            (k) => k.trim().toLowerCase() === `jawaban_${idx}`
          );
          entries.push({
            urutan: idx,
            content: String(val).trim(),
            jawaban: jKey && row[jKey] !== undefined && row[jKey] !== null
              ? String(row[jKey]).trim()
              : ''
          });
        }
      }
    });
    entries.sort((a, b) => a.urutan - b.urutan);
    return entries;
  }

  /**
   * Konversi nilai field string secara aman
   */
  function valStr(row, key) {
    const found = Object.keys(row).find(
      (k) => k.trim().toLowerCase() === key.toLowerCase()
    );
    if (!found || row[found] === undefined || row[found] === null) return '';
    return String(row[found]).trim();
  }

  /**
   * Normalisasi teks HTML sederhana (ubah URL gambar langsung menjadi tag <img> bila perlu)
   */
  function formatContent(text) {
    if (!text) return '';
    return String(text).trim();
  }

  /**
   * Download template Excel 3 sheet langsung dari client
   */
  function downloadTemplate() {
    const XLSX = ensureXLSX();
    const wb = XLSX.utils.book_new();

    // Sheet PG
    const pgRows = [
      {
        kode_soal: 'MTK-001',
        kode_stimulus: 'STIM001',
        pertanyaan: 'Hasil dari 2 + 3 × 4 adalah ...',
        opsi_A: '10',
        opsi_B: '14',
        opsi_C: '20',
        opsi_D: '24',
        opsi_E: '18',
        kunci: 'B',
        poin: 10,
        pembahasan: 'Kerjakan perkalian terlebih dahulu: 3 × 4 = 12, lalu 2 + 12 = 14.'
      }
    ];
    const wsPG = XLSX.utils.json_to_sheet(pgRows);
    XLSX.utils.book_append_sheet(wb, wsPG, 'PG');

    // Sheet PGK
    const pgkRows = [
      {
        kode_soal: 'IPA-001',
        kode_stimulus: '',
        pertanyaan: 'Manakah yang termasuk bilangan prima? (Pilih semua yang benar)',
        opsi_A: '2',
        opsi_B: '4',
        opsi_C: '5',
        opsi_D: '9',
        opsi_E: '7',
        kunci: 'A,C,E',
        poin: 15,
        pembahasan: 'Bilangan prima adalah bilangan > 1 yang hanya habis dibagi 1 dan dirinya sendiri: 2, 5, dan 7.'
      }
    ];
    const wsPGK = XLSX.utils.json_to_sheet(pgkRows);
    XLSX.utils.book_append_sheet(wb, wsPGK, 'PGK');

    // Sheet KATEGORI
    const katRows = [
      {
        kode_soal: 'BIND-001',
        kode_stimulus: '',
        pertanyaan: 'Tentukan apakah setiap pernyataan berikut Benar atau Salah!',
        kategori_1: 'Benar',
        kategori_2: 'Salah',
        kategori_3: '',
        pernyataan_1: 'Ibu kota Indonesia adalah Jakarta.',
        jawaban_1: 'Benar',
        pernyataan_2: 'Matahari terbit dari sebelah barat.',
        jawaban_2: 'Salah',
        poin: 20,
        pembahasan: 'Pernyataan 1 benar, pernyataan 2 salah karena matahari terbit dari timur.'
      }
    ];
    const wsKAT = XLSX.utils.json_to_sheet(katRows);
    XLSX.utils.book_append_sheet(wb, wsKAT, 'KATEGORI');

    XLSX.writeFile(wb, 'Template_Import_Soal_Jitu.xlsx');
  }

  /**
   * Parse file Excel (.xlsx) menjadi objek terstruktur untuk preview / import
   * @param {File} file
   * @returns {Promise<{items: Array, summary: Object}>}
   */
  async function parseFile(file) {
    const XLSX = ensureXLSX();
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });

    const items = [];
    const summary = { PG: 0, PGK: 0, KATEGORI: 0, total: 0 };

    // 1. Parse Sheet PG
    const pgSheetName = wb.SheetNames.find((n) => n.trim().toUpperCase() === 'PG');
    if (pgSheetName) {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[pgSheetName], { defval: '' });
      rows.forEach((row) => {
        const pertanyaan = valStr(row, 'pertanyaan');
        if (!pertanyaan) return;
        const options = extractDynamicOptions(row);
        const kunci = valStr(row, 'kunci').toUpperCase();
        const poinRaw = Number(valStr(row, 'poin'));

        items.push({
          tipe: 'PG',
          kode_soal: valStr(row, 'kode_soal') || null,
          kode_stimulus: valStr(row, 'kode_stimulus') || null,
          pertanyaan: formatContent(pertanyaan),
          pembahasan: formatContent(valStr(row, 'pembahasan')),
          poin: Number.isFinite(poinRaw) && poinRaw > 0 ? poinRaw : 1,
          options: options.map((opt, idx) => ({
            label: opt.label,
            content: formatContent(opt.content),
            is_correct: opt.label === kunci,
            urutan: idx + 1
          })),
          categories: [],
          statements: []
        });
        summary.PG++;
      });
    }

    // 2. Parse Sheet PGK
    const pgkSheetName = wb.SheetNames.find((n) => n.trim().toUpperCase() === 'PGK');
    if (pgkSheetName) {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[pgkSheetName], { defval: '' });
      rows.forEach((row) => {
        const pertanyaan = valStr(row, 'pertanyaan');
        if (!pertanyaan) return;
        const options = extractDynamicOptions(row);
        const kunciSet = new Set(
          valStr(row, 'kunci')
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
        );
        const poinRaw = Number(valStr(row, 'poin'));

        items.push({
          tipe: 'PGK',
          kode_soal: valStr(row, 'kode_soal') || null,
          kode_stimulus: valStr(row, 'kode_stimulus') || null,
          pertanyaan: formatContent(pertanyaan),
          pembahasan: formatContent(valStr(row, 'pembahasan')),
          poin: Number.isFinite(poinRaw) && poinRaw > 0 ? poinRaw : 1,
          options: options.map((opt, idx) => ({
            label: opt.label,
            content: formatContent(opt.content),
            is_correct: kunciSet.has(opt.label),
            urutan: idx + 1
          })),
          categories: [],
          statements: []
        });
        summary.PGK++;
      });
    }

    // 3. Parse Sheet KATEGORI
    const katSheetName = wb.SheetNames.find((n) => n.trim().toUpperCase() === 'KATEGORI');
    if (katSheetName) {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[katSheetName], { defval: '' });
      rows.forEach((row) => {
        const pertanyaan = valStr(row, 'pertanyaan');
        if (!pertanyaan) return;
        const categories = extractDynamicCategories(row);
        const statements = extractDynamicStatements(row);
        const poinRaw = Number(valStr(row, 'poin'));

        items.push({
          tipe: 'KATEGORI',
          kode_soal: valStr(row, 'kode_soal') || null,
          kode_stimulus: valStr(row, 'kode_stimulus') || null,
          pertanyaan: formatContent(pertanyaan),
          pembahasan: formatContent(valStr(row, 'pembahasan')),
          poin: Number.isFinite(poinRaw) && poinRaw > 0 ? poinRaw : 1,
          options: [],
          categories,
          statements
        });
        summary.KATEGORI++;
      });
    }

    summary.total = items.length;
    return { items, summary };
  }

  /**
   * Import hasil parse Excel ke database Supabase & tautkan ke paket tertentu
   * @param {string} packageId
   * @param {File} file
   * @param {Function} onProgress - opsional callback(current, total)
   */
  async function importToPackage(packageId, file, onProgress = null) {
    if (!packageId) throw new Error('ID Paket CBT tidak ditemukan.');
    const { items, summary } = await parseFile(file);
    if (items.length === 0) {
      throw new Error('Tidak ada soal valid yang ditemukan pada sheet PG, PGK, atau KATEGORI.');
    }

    const sb = window.getSB();

    // Cache stimulus kode_stimulus -> id
    const { data: stimRows } = await sb.from('stimuli').select('id, kode_stimulus');
    const stimMap = new Map();
    (stimRows || []).forEach((s) => {
      if (s.kode_stimulus) {
        stimMap.set(String(s.kode_stimulus).trim().toUpperCase(), s.id);
      }
    });

    // Cari urutan terakhir pada package_questions
    const { data: lastPq } = await sb
      .from('package_questions')
      .select('urutan')
      .eq('package_id', packageId)
      .order('urutan', { ascending: false })
      .limit(1);
    let nextUrutan = lastPq && lastPq.length > 0 ? (Number(lastPq[0].urutan) || 0) + 1 : 1;

    const results = { inserted: 0, updated: 0, errors: [] };

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      try {
        const stimulusId = item.kode_stimulus
          ? stimMap.get(item.kode_stimulus.toUpperCase()) || null
          : null;

        // Cek apakah kode_soal sudah ada (hindari duplicate error)
        let questionId = null;
        if (item.kode_soal) {
          const { data: existing } = await sb
            .from('questions')
            .select('id')
            .eq('kode_soal', item.kode_soal)
            .maybeSingle();

          if (existing) {
            questionId = existing.id;
            const { error: updErr } = await sb
              .from('questions')
              .update({
                stimulus_id: stimulusId,
                tipe: item.tipe,
                pertanyaan: item.pertanyaan,
                pembahasan: item.pembahasan
              })
              .eq('id', questionId);
            if (updErr) throw updErr;

            // Bersihkan opsi/kategori/pernyataan lama sebelum isi ulang
            await Promise.all([
              sb.from('question_options').delete().eq('question_id', questionId),
              sb.from('question_statements').delete().eq('question_id', questionId),
              sb.from('question_categories').delete().eq('question_id', questionId)
            ]);
            results.updated++;
          }
        }

        if (!questionId) {
          const { data: insertedQ, error: insErr } = await sb
            .from('questions')
            .insert({
              kode_soal: item.kode_soal,
              stimulus_id: stimulusId,
              tipe: item.tipe,
              pertanyaan: item.pertanyaan,
              pembahasan: item.pembahasan
            })
            .select('id')
            .single();
          if (insErr) throw insErr;
          questionId = insertedQ.id;
          results.inserted++;
        }

        // Insert opsi untuk PG / PGK
        if ((item.tipe === 'PG' || item.tipe === 'PGK') && item.options.length > 0) {
          const optPayload = item.options.map((o) => ({
            question_id: questionId,
            label: o.label,
            content: o.content,
            is_correct: o.is_correct,
            urutan: o.urutan
          }));
          const { error: optErr } = await sb.from('question_options').insert(optPayload);
          if (optErr) throw optErr;
        }

        // Insert kategori & pernyataan untuk KATEGORI
        if (item.tipe === 'KATEGORI' && item.categories.length > 0) {
          const catPayload = item.categories.map((c, idx) => ({
            question_id: questionId,
            nama_kategori: c.nama_kategori,
            urutan: idx + 1
          }));
          const { data: insertedCats, error: catErr } = await sb
            .from('question_categories')
            .insert(catPayload)
            .select('id, nama_kategori');
          if (catErr) throw catErr;

          const catMap = new Map();
          (insertedCats || []).forEach((c) => {
            catMap.set(String(c.nama_kategori).trim().toLowerCase(), c.id);
          });

          if (item.statements.length > 0) {
            const stmtPayload = item.statements.map((st, idx) => ({
              question_id: questionId,
              content: st.content,
              correct_category_id: catMap.get(st.jawaban.toLowerCase()) || null,
              urutan: idx + 1
            }));
            const { error: stmtErr } = await sb.from('question_statements').insert(stmtPayload);
            if (stmtErr) throw stmtErr;
          }
        }

        // Hubungkan ke paket di package_questions
        const { data: existingLink } = await sb
          .from('package_questions')
          .select('id')
          .eq('package_id', packageId)
          .eq('question_id', questionId)
          .maybeSingle();

        if (existingLink) {
          await sb
            .from('package_questions')
            .update({ poin: item.poin, is_visible: true })
            .eq('id', existingLink.id);
        } else {
          await sb.from('package_questions').insert({
            package_id: packageId,
            question_id: questionId,
            urutan: nextUrutan++,
            poin: item.poin,
            is_visible: true
          });
        }
      } catch (err) {
        results.errors.push({
          row: i + 1,
          tipe: item.tipe,
          kode_soal: item.kode_soal || '-',
          message: err.message || 'Gagal menyimpan soal.'
        });
      }

      if (typeof onProgress === 'function') {
        onProgress(i + 1, items.length);
      }
    }

    return { summary, ...results };
  }

  return {
    downloadTemplate,
    parseFile,
    importToPackage
  };
})();
