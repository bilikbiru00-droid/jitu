/* =====================================================================
   JITU! ADMIN — UTILITIES
   Format tanggal/jam WIB, clipboard, escape HTML, KaTeX renderer, dll.
   ===================================================================== */

window.JituUtils = (() => {
  /**
   * Escape karakter HTML untuk mencegah XSS saat render data dinamis
   */
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Ambil string jam WIB realtime (HH:MM:SS WIB)
   */
  function getWIBTimeString(date = new Date()) {
    try {
      const formatted = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(date);
      return `${formatted.replace(/\./g, ':')} WIB`;
    } catch {
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} WIB`;
    }
  }

  /**
   * Format timestamp ISO menjadi tanggal + jam WIB yang rapi
   */
  function formatDateTimeWIB(isoString) {
    if (!isoString) return '-';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '-';
    try {
      const datePart = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(date);
      const timePart = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(date).replace(/\./g, ':');
      return `${datePart}, ${timePart} WIB`;
    } catch {
      return date.toLocaleString('id-ID');
    }
  }

  /**
   * Format ISO string ke nilai input datetime-local (zona Asia/Jakarta)
   */
  function toDatetimeLocalWIB(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    const wib = new Date(date.getTime() + (7 * 60 + date.getTimezoneOffset()) * 60000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${wib.getFullYear()}-${pad(wib.getMonth() + 1)}-${pad(wib.getDate())}T${pad(wib.getHours())}:${pad(wib.getMinutes())}`;
  }

  /**
   * Konversi nilai input datetime-local (dianggap WIB +07:00) ke ISO UTC
   */
  function fromDatetimeLocalWIB(localVal) {
    if (!localVal) return null;
    // Pastikan format YYYY-MM-DDTHH:mm:00+07:00
    const normalized = localVal.length === 16 ? `${localVal}:00+07:00` : `${localVal}+07:00`;
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  /**
   * Format detik menjadi MM:SS
   */
  function formatCountdown(totalSeconds) {
    const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /**
   * Format ukuran byte menjadi KB / MB
   */
  function formatBytes(bytes) {
    const num = Number(bytes) || 0;
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
  }

  /**
   * Salin teks ke clipboard + tampilkan toast
   */
  async function copyToClipboard(text, successMsg = 'Berhasil disalin!') {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      if (window.JituAlerts) {
        window.JituAlerts.toast(successMsg, 'success');
      }
      return true;
    } catch (err) {
      if (window.JituAlerts) {
        window.JituAlerts.toast('Gagal menyalin teks.', 'error');
      }
      return false;
    }
  }

  /**
   * Render rumus KaTeX di dalam elemen tertentu bila library tersedia
   */
  function renderMath(el) {
    if (!el || typeof window.renderMathInElement !== 'function') return;
    try {
      window.renderMathInElement(el, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true }
        ],
        throwOnError: false
      });
    } catch {
      // Abaikan error rumus agar UI tetap berjalan
    }
  }

  /**
   * Debounce helper untuk input pencarian
   */
  function debounce(fn, delay = 250) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  /**
   * Buka / tutup modal custom berdasarkan ID
   */
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('open');
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.style.overflow = '';
    }
  }

  /**
   * Ambil query parameter dari URL
   */
  function getQueryParam(key) {
    return new URLSearchParams(window.location.search).get(key);
  }

  /**
   * Bersihkan tag HTML menjadi teks biasa untuk preview tabel
   */
  function stripHtml(html) {
    if (!html) return '';
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return (tmp.textContent || tmp.innerText || '').trim();
  }

  /**
   * Tentukan status paket CBT berdasarkan waktu mulai & selesai
   */
  function getPackageStatus(pkg) {
    const now = Date.now();
    const start = pkg.waktu_mulai ? new Date(pkg.waktu_mulai).getTime() : null;
    const end = pkg.waktu_selesai ? new Date(pkg.waktu_selesai).getTime() : null;

    if (!start && !end) {
      return { key: 'draft', label: 'Draft', badge: 'badge-neutral' };
    }
    if (start && now < start) {
      return { key: 'scheduled', label: 'Terjadwal', badge: 'badge-warning' };
    }
    if (end && now > end) {
      return { key: 'closed', label: 'Ditutup', badge: 'badge-danger' };
    }
    return { key: 'open', label: 'Sedang Dibuka', badge: 'badge-success' };
  }

  return {
    escapeHtml,
    getWIBTimeString,
    formatDateTimeWIB,
    toDatetimeLocalWIB,
    fromDatetimeLocalWIB,
    formatCountdown,
    formatBytes,
    copyToClipboard,
    renderMath,
    debounce,
    openModal,
    closeModal,
    getQueryParam,
    stripHtml,
    getPackageStatus
  };
})();
