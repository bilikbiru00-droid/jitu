/* =====================================================================
   JITU! ADMIN — BANK SOAL DINAMIS
   CRUD Soal Paket (PG, PGK, KATEGORI) dengan opsi/pernyataan tanpa batas
   ===================================================================== */

window.JituQuestions = (() => {
  /**
   * Ambil seluruh soal dalam 1 paket, urut sesuai urutan database
   */
  async function getByPackage(packageId) {
    const sb = window.getSB();
    const { data: pqRows, error: pqErr } = await sb
      .from('package_questions')
      .select(`
        id,
        package_id,
        question_id,
        urutan,
        poin,
        is_visible,
        questions (
          id,
          kode_soal,
          stimulus_id,
          tipe,
          pertanyaan,
          pembahasan,
          created_at,
          updated_at,
          stimuli (
            id,
            kode_stimulus,
            nama_stimulus,
            content
          )
        )
      `)
      .eq('package_id', packageId)
      .order('urutan', { ascending: true });

    if (pqErr) throw pqErr;
    const rows = pqRows || [];
    const qIds = rows.map((r) => r.question_id).filter(Boolean);

    let optRows = [];
    let catRows = [];
    let stmtRows = [];

    if (qIds.length > 0) {
      const [oRes, cRes, sRes] = await Promise.all([
        sb.from('question_options').select('*').in('question_id', qIds).order('urutan', { ascending: true }),
        sb.from('question_categories').select('*').in('question_id', qIds).order('urutan', { ascending: true }),
        sb.from('question_statements').select('*').in('question_id', qIds).order('urutan', { ascending: true })
      ]);
      if (oRes.error) throw oRes.error;
      if (cRes.error) throw cRes.error;
      if (sRes.error) throw sRes.error;
      optRows = oRes.data || [];
      catRows = cRes.data || [];
      stmtRows = sRes.data || [];
    }

    return rows.map((pq) => {
      const q = pq.questions || {};
      const qid = pq.question_id;
      return {
        link_id: pq.id,
        package_id: pq.package_id,
        question_id: qid,
        urutan: pq.urutan,
        poin: Number(pq.poin) || 1,
        is_visible: pq.is_visible !== false,
        kode_soal: q.kode_soal || '-',
        stimulus_id: q.stimulus_id || null,
        stimulus: q.stimuli || null,
        tipe: q.tipe || 'PG',
        pertanyaan: q.pertanyaan || '',
        pembahasan: q.pembahasan || '',
        options: optRows.filter((o) => o.question_id === qid),
        categories: catRows.filter((c) => c.question_id === qid),
        statements: stmtRows.filter((s) => s.question_id === qid)
      };
    });
  }

  /**
   * Perbarui soal lengkap beserta opsi / kategori / pernyataan dinamis
   */
  async function updateFull(questionId, linkId, payload) {
    const sb = window.getSB();

    // 1. Update data utama questions
    const { error: qErr } = await sb
      .from('questions')
      .update({
        kode_soal: payload.kode_soal ? String(payload.kode_soal).trim() : null,
        stimulus_id: payload.stimulus_id || null,
        tipe: payload.tipe,
        pertanyaan: payload.pertanyaan || '',
        pembahasan: payload.pembahasan || ''
      })
      .eq('id', questionId);

    if (qErr) throw qErr;

    // 2. Update relasi package_questions (poin, urutan, is_visible)
    if (linkId) {
      const linkUpdate = {};
      if (payload.poin !== undefined) linkUpdate.poin = Math.max(0, Number(payload.poin) || 1);
      if (payload.urutan !== undefined) linkUpdate.urutan = Math.max(1, Number(payload.urutan) || 1);
      if (payload.is_visible !== undefined) linkUpdate.is_visible = Boolean(payload.is_visible);

      if (Object.keys(linkUpdate).length > 0) {
        const { error: lErr } = await sb
          .from('package_questions')
          .update(linkUpdate)
          .eq('id', linkId);
        if (lErr) throw lErr;
      }
    }

    // 3. Bersihkan anak lama lalu simpan ulang secara dinamis
    await Promise.all([
      sb.from('question_options').delete().eq('question_id', questionId),
      sb.from('question_statements').delete().eq('question_id', questionId),
      sb.from('question_categories').delete().eq('question_id', questionId)
    ]);

    if ((payload.tipe === 'PG' || payload.tipe === 'PGK') && Array.isArray(payload.options)) {
      const cleanOpts = payload.options
        .filter((o) => String(o.content || '').trim() !== '')
        .map((o, idx) => ({
          question_id: questionId,
          label: String(o.label || String.fromCharCode(65 + idx)).trim().toUpperCase(),
          content: o.content,
          is_correct: Boolean(o.is_correct),
          urutan: idx + 1
        }));

      if (cleanOpts.length > 0) {
        const { error: oErr } = await sb.from('question_options').insert(cleanOpts);
        if (oErr) throw oErr;
      }
    }

    if (payload.tipe === 'KATEGORI' && Array.isArray(payload.categories)) {
      const cleanCats = payload.categories
        .map((c, idx) => ({
          question_id: questionId,
          nama_kategori: String(c.nama_kategori || '').trim(),
          urutan: idx + 1
        }))
        .filter((c) => c.nama_kategori !== '');

      if (cleanCats.length > 0) {
        const { data: insertedCats, error: cErr } = await sb
          .from('question_categories')
          .insert(cleanCats)
          .select('id, nama_kategori');
        if (cErr) throw cErr;

        const catMap = new Map();
        (insertedCats || []).forEach((c) => {
          catMap.set(c.nama_kategori.toLowerCase(), c.id);
        });

        const cleanStmts = (payload.statements || [])
          .filter((s) => String(s.content || '').trim() !== '')
          .map((s, idx) => ({
            question_id: questionId,
            content: s.content,
            correct_category_id: catMap.get(String(s.correct_category_name || '').trim().toLowerCase()) || null,
            urutan: idx + 1
          }));

        if (cleanStmts.length > 0) {
          const { error: sErr } = await sb.from('question_statements').insert(cleanStmts);
          if (sErr) throw sErr;
        }
      }
    }
  }

  /**
   * Toggle tampil / sembunyikan soal di paket
   */
  async function toggleVisible(linkId, currentVisible) {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('package_questions')
      .update({ is_visible: !currentVisible })
      .eq('id', linkId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Hapus soal dari paket (dan hapus master soal jika tidak dipakai paket lain)
   */
  async function removeFromPackage(linkId, questionId) {
    const sb = window.getSB();
    const { error: delLinkErr } = await sb
      .from('package_questions')
      .delete()
      .eq('id', linkId);
    if (delLinkErr) throw delLinkErr;

    // Cek apakah masih terhubung di paket lain
    const { count } = await sb
      .from('package_questions')
      .select('id', { count: 'exact', head: true })
      .eq('question_id', questionId);

    if (!count || count === 0) {
      await sb.from('questions').delete().eq('id', questionId);
    }
  }

  return {
    getByPackage,
    updateFull,
    toggleVisible,
    removeFromPackage
  };
})();
