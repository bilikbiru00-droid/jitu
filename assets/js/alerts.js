/* =====================================================================
   JITU! ADMIN — SWEETALERT2 WRAPPER
   Loading verifikasi, konfirmasi aksi, toast, sukses & error
   ===================================================================== */

window.JituAlerts = (() => {
  const COLOR_PRIMARY = '#252A8A';
  const COLOR_DANGER = '#F43F5E';

  function hasSwal() {
    return typeof window.Swal !== 'undefined';
  }

  function loading(title = 'Memproses...', text = 'Mohon tunggu sebentar.') {
    if (!hasSwal()) return;
    Swal.fire({
      title,
      text,
      allowOutsideClick: false,
      allowEscapeKey: false,
      showConfirmButton: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });
  }

  function close() {
    if (hasSwal()) Swal.close();
  }

  function success(title = 'Berhasil!', text = '') {
    if (!hasSwal()) {
      alert(`${title}\n${text}`);
      return Promise.resolve({ isConfirmed: true });
    }
    return Swal.fire({
      icon: 'success',
      title,
      text,
      confirmButtonColor: COLOR_PRIMARY,
      confirmButtonText: 'OK'
    });
  }

  function error(title = 'Terjadi Kesalahan', text = 'Silakan coba lagi.') {
    if (!hasSwal()) {
      alert(`${title}\n${text}`);
      return Promise.resolve({ isConfirmed: true });
    }
    return Swal.fire({
      icon: 'error',
      title,
      text,
      confirmButtonColor: COLOR_PRIMARY,
      confirmButtonText: 'Tutup'
    });
  }

  function warning(title = 'Perhatian', text = '') {
    if (!hasSwal()) {
      alert(`${title}\n${text}`);
      return Promise.resolve({ isConfirmed: true });
    }
    return Swal.fire({
      icon: 'warning',
      title,
      text,
      confirmButtonColor: COLOR_PRIMARY,
      confirmButtonText: 'Mengerti'
    });
  }

  async function confirm({
    title = 'Apakah Anda yakin?',
    text = '',
    html = '',
    confirmText = 'Ya, Lanjutkan',
    cancelText = 'Batal',
    isDanger = false,
    icon = 'question'
  } = {}) {
    if (!hasSwal()) {
      return window.confirm(`${title}\n${text}`);
    }
    const result = await Swal.fire({
      icon: isDanger ? 'warning' : icon,
      title,
      text: html ? undefined : text,
      html: html || undefined,
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: cancelText,
      confirmButtonColor: isDanger ? COLOR_DANGER : COLOR_PRIMARY,
      cancelButtonColor: '#64748B',
      reverseButtons: true
    });
    return Boolean(result.isConfirmed);
  }

  function toast(title, icon = 'success', timer = 2200) {
    if (!hasSwal()) return;
    const Toast = Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer,
      timerProgressBar: true
    });
    Toast.fire({ icon, title });
  }

  return {
    loading,
    close,
    success,
    error,
    warning,
    confirm,
    toast
  };
})();
