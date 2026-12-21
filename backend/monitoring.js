/* =====================================================================
   JITU! ADMIN — MONITORING REALTIME
   Listener Realtime Supabase untuk tabel attempts & violation_logs
   ===================================================================== */

window.JituMonitoring = (() => {
  let activeChannel = null;

  /**
   * Ambil daftar siswa yang sedang mengerjakan dari view v_monitoring_aktif
   */
  async function getActiveAttempts(packageId = '') {
    const sb = window.getSB();
    let query = sb
      .from('v_monitoring_aktif')
      .select('*')
      .order('is_locked', { ascending: false })
      .order('waktu_mulai', { ascending: false });

    if (packageId) {
      query = query.eq('package_id', packageId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  /**
   * Ambil log pelanggaran terbaru
   */
  async function getRecentViolations(limit = 50, packageId = '') {
    const sb = window.getSB();
    const { data, error } = await sb
      .from('violation_logs')
      .select('id, attempt_id, jenis, waktu_kejadian, detail, attempts(id, package_id, profiles(nama, username), packages(judul))')
      .order('waktu_kejadian', { ascending: false })
      .limit(limit);

    if (error) throw error;
    let rows = data || [];
    if (packageId) {
      rows = rows.filter((r) => r.attempts?.package_id === packageId);
    }
    return rows;
  }

  /**
   * Buka kunci attempt siswa secara langsung oleh admin (opsional jika darurat)
   */
  async function forceUnlock(attemptId) {
    const sb = window.getSB();
    const { error } = await sb
      .from('attempts')
      .update({ is_locked: false })
      .eq('id', attemptId);
    if (error) throw error;
  }

  /**
   * Berlangganan perubahan realtime attempts & violation_logs
   * @param {Function} onChange - callback({ table, eventType, payload })
   */
  function subscribeRealtime(onChange) {
    const sb = window.getSB();
    unsubscribeRealtime();

    activeChannel = sb
      .channel('jitu-admin-monitoring')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'attempts' },
        (payload) => {
          if (typeof onChange === 'function') {
            onChange({ table: 'attempts', eventType: payload.eventType, payload });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'violation_logs' },
        (payload) => {
          if (typeof onChange === 'function') {
            onChange({ table: 'violation_logs', eventType: payload.eventType, payload });
          }
        }
      )
      .subscribe();

    return activeChannel;
  }

  /**
   * Hentikan langganan realtime
   */
  function unsubscribeRealtime() {
    if (activeChannel) {
      try {
        const sb = window.getSB();
        sb.removeChannel(activeChannel);
      } catch {
        // Abaikan
      }
      activeChannel = null;
    }
  }

  return {
    getActiveAttempts,
    getRecentViolations,
    forceUnlock,
    subscribeRealtime,
    unsubscribeRealtime
  };
})();
