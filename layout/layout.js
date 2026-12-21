/* =====================================================================
   JITU! ADMIN — LAYOUT LOADER
   Proteksi sesi admin, muat Header & Sidebar, jam WIB realtime, logout
   ===================================================================== */

window.JituLayout = (() => {
  let clockTimer = null;

  async function init() {
    // 1. Proteksi sesi admin sebelum merender halaman
    if (window.JituAuth && typeof window.JituAuth.requireAdmin === 'function') {
      const ok = window.JituAuth.requireAdmin();
      if (!ok) return;
    }

    // 2. Muat header & sidebar ke placeholder
    const headerHost = document.getElementById('header-placeholder');
    const sidebarHost = document.getElementById('sidebar-placeholder');

    const tasks = [];
    if (headerHost) {
      tasks.push(
        fetch('../layout/header.html')
          .then((r) => r.text())
          .then((html) => { headerHost.innerHTML = html; })
          .catch(() => {})
      );
    }
    if (sidebarHost) {
      tasks.push(
        fetch('../layout/sidebar.html')
          .then((r) => r.text())
          .then((html) => { sidebarHost.innerHTML = html; })
          .catch(() => {})
      );
    }
    await Promise.all(tasks);

    // 3. Jalankan jam WIB realtime
    startClock();

    // 4. Aktifkan toggle sidebar
    setupSidebar();

    // 5. Tandai menu aktif sesuai nama file saat ini
    highlightActiveMenu();

    // 6. Handler Logout
    const logoutBtn = document.getElementById('btnSidebarLogout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        const confirmed = await window.JituAlerts.confirm({
          title: 'Logout Admin?',
          text: 'Sesi admin saat ini akan dihapus dan Anda akan kembali ke halaman login.',
          confirmText: 'Ya, Logout',
          cancelText: 'Batal',
          isDanger: true
        });
        if (confirmed) {
          if (window.JituAuth && typeof window.JituAuth.logout === 'function') {
            window.JituAuth.logout();
          } else {
            localStorage.removeItem('jitu_admin_session');
            window.location.href = '../index.html';
          }
        }
      });
    }
  }

  function startClock() {
    const el = document.getElementById('wibClock');
    if (!el) return;
    const tick = () => {
      el.textContent = window.JituUtils.getWIBTimeString();
    };
    tick();
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = setInterval(tick, 1000);
  }

  function setupSidebar() {
    const toggleBtn = document.getElementById('btnToggleSidebar');
    const closeBtn = document.getElementById('btnCloseSidebar');
    const sidebar = document.getElementById('appSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (!sidebar || !overlay) return;

    const open = () => {
      sidebar.classList.add('open');
      overlay.classList.add('active');
    };
    const close = () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    };

    if (toggleBtn) toggleBtn.addEventListener('click', () => {
      sidebar.classList.contains('open') ? close() : open();
    });
    if (closeBtn) closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sidebar.classList.contains('open')) close();
    });
  }

  function highlightActiveMenu() {
    const path = window.location.pathname;
    const file = path.substring(path.lastIndexOf('/') + 1) || 'dashboard.html';
    document.querySelectorAll('.sidebar-link[data-page]').forEach((link) => {
      const pages = (link.dataset.page || '').split(/\s+/);
      link.classList.toggle('active', pages.includes(file));
    });
  }

  document.addEventListener('DOMContentLoaded', init);

  return { init, startClock, highlightActiveMenu };
})();
