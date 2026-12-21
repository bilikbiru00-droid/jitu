/* =====================================================================
   JITU! ADMIN — DASHBOARD DATA
   Statistik real-time dari database & aktivitas terbaru
   ===================================================================== */

window.JituDashboard = (() => {
  /**
   * Ambil seluruh statistik utama untuk kartu Dashboard
   */
  async function fetchStats() {
    const sb = window.getSB();

    const [
      usersAll,
      usersActive,
      usersBlocked,
      stimuliRes,
      storageRes,
      packagesRes,
      questionsRes,
      attemptsOngoing,
      attemptsFinished,
      violationsRes
    ] = await Promise.all([
      sb.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'siswa'),
      sb.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'siswa').eq('status', 'aktif'),
      sb.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'siswa').eq('status', 'diblokir'),
      sb.from('stimuli').select('id', { count: 'exact', head: true }),
      sb.from('storage_files').select('id', { count: 'exact', head: true }),
      sb.from('packages').select('id', { count: 'exact', head: true }),
      sb.from('questions').select('id', { count: 'exact', head: true }),
      sb.from('attempts').select('id', { count: 'exact', head: true }).eq('status', 'ongoing'),
      sb.from('attempts').select('skor').in('status', ['submitted', 'expired']),
      sb.from('violation_logs').select('id', { count: 'exact', head: true })
    ]);

    const finishedRows = attemptsFinished.data || [];
    const totalFinished = finishedRows.length;
    const avgScore = totalFinished > 0
      ? (finishedRows.reduce((acc, row) => acc + (Number(row.skor) || 0), 0) / totalFinished)
      : 0;

    return {
      totalUser: usersAll.count || 0,
      userAktif: usersActive.count || 0,
      userDiblokir: usersBlocked.count || 0,
      totalStimulus: stimuliRes.count || 0,
      totalStorage: storageRes.count || 0,
      totalPaket: packagesRes.count || 0,
      totalSoal: questionsRes.count || 0,
      siswaMengerjakan: attemptsOngoing.count || 0,
      sesiSelesai: totalFinished,
      rataNilai: Number(avgScore.toFixed(2)),
      totalPelanggaran: violationsRes.count || 0
    };
  }

  /**
   * Ambil aktivitas terbaru (ujian & pelanggaran terakhir)
   */
  async function fetchRecentActivities(limit = 8) {
    const sb = window.getSB();

    const [recentAttempts, recentViolations] = await Promise.all([
      sb
        .from('attempts')
        .select('id, status, skor, waktu_mulai, waktu_selesai, total_pelanggaran, profiles(nama, username), packages(judul)')
        .order('created_at', { ascending: false })
        .limit(limit),
      sb
        .from('violation_logs')
        .select('id, jenis, waktu_kejadian, attempts(profiles(nama, username), packages(judul))')
        .order('waktu_kejadian', { ascending: false })
        .limit(limit)
    ]);

    const items = [];

    (recentAttempts.data || []).forEach((a) => {
      const nama = a.profiles?.nama || a.profiles?.username || 'Siswa';
      const paket = a.packages?.judul || 'Paket CBT';
      const isDone = a.status === 'submitted' || a.status === 'expired';
      items.push({
        type: isDone ? 'submitted' : 'ongoing',
        timestamp: a.waktu_selesai || a.waktu_mulai,
        title: isDone ? `${nama} menyelesaikan ${paket}` : `${nama} mulai mengerjakan ${paket}`,
        meta: isDone ? `Nilai: ${Number(a.skor || 0)} • Pelanggaran: ${a.total_pelanggaran || 0}` : `Sedang berlangsung`,
        badge: isDone ? 'Selesai' : 'Berlangsung',
        badgeClass: isDone ? 'badge-success' : 'badge-secondary'
      });
    });

    (recentViolations.data || []).forEach((v) => {
      const nama = v.attempts?.profiles?.nama || v.attempts?.profiles?.username || 'Siswa';
      const paket = v.attempts?.packages?.judul || 'Paket CBT';
      items.push({
        type: 'violation',
        timestamp: v.waktu_kejadian,
        title: `Pelanggaran: ${nama} (${v.jenis})`,
        meta: `Paket: ${paket}`,
        badge: 'Pelanggaran',
        badgeClass: 'badge-danger'
      });
    });

    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  }

  return {
    fetchStats,
    fetchRecentActivities
  };
})();
