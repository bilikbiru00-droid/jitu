/* =====================================================================
   JITU! ADMIN — QUILL JS EDITOR SETUP
   Mendukung Pemformatan Teks, Tabel Interaktif (Quill 2.x),
   Rumus KaTeX, & Upload Gambar langsung ke Supabase Storage
   ===================================================================== */

window.JituEditor = (() => {
  /**
   * Buat instance Quill editor pada elemen containerSelector
   * @param {string|HTMLElement} target - selector atau element
   * @param {Object} options
   * @returns {Quill}
   */
  function create(target, options = {}) {
    if (typeof window.Quill === 'undefined') {
      throw new Error('Library Quill JS belum dimuat.');
    }

    const placeholder = options.placeholder || 'Tulis isi konten di sini...';
    const compact = Boolean(options.compact);

    const toolbarOptions = compact
      ? [
          ['bold', 'italic', 'underline'],
          [{ script: 'sub' }, { script: 'super' }],
          ['formula', 'image', 'link'],
          ['clean']
        ]
      : [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ color: [] }, { background: [] }],
          [{ script: 'sub' }, { script: 'super' }],
          [{ list: 'ordered' }, { list: 'bullet' }],
          [{ align: [] }],
          ['blockquote', 'table', 'formula', 'image', 'link'],
          ['clean']
        ];

    const quill = new window.Quill(target, {
      theme: 'snow',
      placeholder,
      modules: {
        table: !compact,
        toolbar: {
          container: toolbarOptions,
          handlers: {
            image: function () {
              handleImageInsert(this.quill);
            },
            table: function () {
              handleTableAction(this.quill);
            }
          }
        }
      }
    });

    return quill;
  }

  /**
   * Handler tombol tabel di toolbar Quill:
   * - Jika kursor di luar tabel -> Popup input Baris & Kolom
   * - Jika kursor di dalam tabel -> Menu kelola Baris/Kolom/Hapus Tabel
   */
  async function handleTableAction(quill) {
    const tableModule = quill.getModule('table');
    if (!tableModule) return;

    // Simpan posisi kursor sebelum focus pindah ke popup SweetAlert2
    const savedRange = quill.getSelection(true) || { index: quill.getLength(), length: 0 };
    const tableInfo = tableModule.getTable(savedRange);
    const isInsideTable = Boolean(tableInfo && tableInfo[0]);

    if (typeof window.Swal === 'undefined') {
      tableModule.insertTable(3, 3);
      return;
    }

    if (!isInsideTable) {
      await openInsertTableDialog(quill, tableModule, savedRange);
      return;
    }

    // Jika sedang di dalam sel tabel, tampilkan menu aksi cepat
    const result = await Swal.fire({
      title: 'Kelola Tabel',
      html: `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
          <button type="button" class="swal2-styled" data-tbl-act="row-above" style="background:#252A8A; margin:0; font-size:0.82rem; padding:10px 8px;">+ Baris Atas</button>
          <button type="button" class="swal2-styled" data-tbl-act="row-below" style="background:#252A8A; margin:0; font-size:0.82rem; padding:10px 8px;">+ Baris Bawah</button>
          <button type="button" class="swal2-styled" data-tbl-act="col-left" style="background:#0E7490; margin:0; font-size:0.82rem; padding:10px 8px;">+ Kolom Kiri</button>
          <button type="button" class="swal2-styled" data-tbl-act="col-right" style="background:#0E7490; margin:0; font-size:0.82rem; padding:10px 8px;">+ Kolom Kanan</button>
          <button type="button" class="swal2-styled" data-tbl-act="del-row" style="background:#E11D48; margin:0; font-size:0.82rem; padding:10px 8px;">− Hapus Baris</button>
          <button type="button" class="swal2-styled" data-tbl-act="del-col" style="background:#E11D48; margin:0; font-size:0.82rem; padding:10px 8px;">− Hapus Kolom</button>
          <button type="button" class="swal2-styled" data-tbl-act="del-table" style="background:#9F1239; margin:0; font-size:0.82rem; padding:10px 8px; grid-column:1 / -1;">Hapus Seluruh Tabel</button>
          <button type="button" class="swal2-styled" data-tbl-act="new-table" style="background:#475569; margin:0; font-size:0.82rem; padding:10px 8px; grid-column:1 / -1;">Sisipkan Tabel Baru</button>
        </div>
      `,
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonText: 'Tutup',
      didOpen: (popup) => {
        popup.querySelectorAll('[data-tbl-act]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const action = btn.dataset.tblAct;
            Swal.close({ isConfirmed: true, value: action });
          });
        });
      }
    });

    const action = result && result.value;
    if (!action) return;

    // Kembalikan fokus ke sel tabel sebelum menjalankan aksi Quill
    quill.focus();
    quill.setSelection(savedRange.index, savedRange.length || 0, 'silent');

    switch (action) {
      case 'row-above':
        tableModule.insertRowAbove();
        break;
      case 'row-below':
        tableModule.insertRowBelow();
        break;
      case 'col-left':
        tableModule.insertColumnLeft();
        break;
      case 'col-right':
        tableModule.insertColumnRight();
        break;
      case 'del-row':
        tableModule.deleteRow();
        break;
      case 'del-col':
        tableModule.deleteColumn();
        break;
      case 'del-table':
        tableModule.deleteTable();
        break;
      case 'new-table':
        await openInsertTableDialog(quill, tableModule, savedRange);
        break;
    }
  }

  /**
   * Dialog input jumlah Baris & Kolom untuk membuat tabel baru
   */
  async function openInsertTableDialog(quill, tableModule, savedRange) {
    const res = await Swal.fire({
      title: 'Sisipkan Tabel',
      html: `
        <div style="display:flex; gap:14px; justify-content:center; margin-top:8px;">
          <div style="text-align:center;">
            <label for="jituTblRows" style="display:block; font-size:0.84rem; font-weight:600; color:#1E293B; margin-bottom:6px;">Baris</label>
            <input id="jituTblRows" type="number" min="1" max="20" value="3" class="swal2-input" style="width:92px; margin:0; text-align:center;">
          </div>
          <div style="text-align:center;">
            <label for="jituTblCols" style="display:block; font-size:0.84rem; font-weight:600; color:#1E293B; margin-bottom:6px;">Kolom</label>
            <input id="jituTblCols" type="number" min="1" max="10" value="3" class="swal2-input" style="width:92px; margin:0; text-align:center;">
          </div>
        </div>
        <p style="font-size:0.75rem; color:#64748B; margin-top:12px;">
          Tip: Ketuk di dalam sel tabel lalu tekan ikon Tabel lagi untuk menambah/menghapus baris atau kolom.
        </p>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Buat Tabel',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#252A8A',
      preConfirm: () => {
        const rowsRaw = parseInt(document.getElementById('jituTblRows').value, 10);
        const colsRaw = parseInt(document.getElementById('jituTblCols').value, 10);
        const rows = Math.min(20, Math.max(1, Number.isNaN(rowsRaw) ? 3 : rowsRaw));
        const cols = Math.min(10, Math.max(1, Number.isNaN(colsRaw) ? 3 : colsRaw));
        return { rows, cols };
      }
    });

    if (res.isConfirmed && res.value) {
      quill.focus();
      quill.setSelection(savedRange.index, savedRange.length || 0, 'silent');
      tableModule.insertTable(res.value.rows, res.value.cols);
    }
  }

  /**
   * Handler tombol gambar di toolbar Quill:
   * Bisa upload langsung ke Supabase Storage (jitu-storage) atau tempel URL
   */
  async function handleImageInsert(quill) {
    const savedRange = quill.getSelection(true) || { index: quill.getLength(), length: 0 };

    if (typeof window.Swal === 'undefined') {
      const url = prompt('Masukkan URL gambar:');
      if (url) insertImageUrl(quill, url, savedRange);
      return;
    }

    const choice = await Swal.fire({
      title: 'Sisipkan Gambar',
      text: 'Pilih sumber gambar untuk dimasukkan ke editor:',
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: 'Upload ke Storage',
      denyButtonText: 'Tempel URL Gambar',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#252A8A',
      denyButtonColor: '#0E7490'
    });

    if (choice.isConfirmed) {
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.click();

      fileInput.onchange = async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;

        if (!window.JituStorage || typeof window.JituStorage.uploadFile !== 'function') {
          window.JituAlerts.error('Storage Belum Siap', 'Modul upload storage tidak ditemukan.');
          return;
        }

        window.JituAlerts.loading('Mengunggah Gambar...', 'Menyimpan ke Supabase Storage...');
        try {
          const uploaded = await window.JituStorage.uploadFile(file);
          window.JituAlerts.close();
          if (uploaded && uploaded.public_url) {
            insertImageUrl(quill, uploaded.public_url, savedRange);
            window.JituAlerts.toast('Gambar berhasil diunggah!', 'success');
          }
        } catch (err) {
          window.JituAlerts.close();
          window.JituAlerts.error('Gagal Upload Gambar', err.message || 'Terjadi kesalahan saat upload.');
        }
      };
    } else if (choice.isDenied) {
      const urlRes = await Swal.fire({
        title: 'Tempel URL Gambar',
        input: 'url',
        inputPlaceholder: 'https://.../gambar.png',
        showCancelButton: true,
        confirmButtonText: 'Sisipkan',
        cancelButtonText: 'Batal',
        confirmButtonColor: '#252A8A',
        inputValidator: (val) => {
          if (!val || !val.trim()) return 'URL gambar tidak boleh kosong.';
          return null;
        }
      });

      if (urlRes.isConfirmed && urlRes.value) {
        insertImageUrl(quill, urlRes.value.trim(), savedRange);
      }
    }
  }

  function insertImageUrl(quill, url, savedRange = null) {
    quill.focus();
    const range = savedRange || quill.getSelection(true) || { index: quill.getLength() };
    quill.insertEmbed(range.index, 'image', url, 'user');
    quill.setSelection(range.index + 1, 0, 'silent');
  }

  /**
   * Ambil HTML bersih dari editor (kosong jika hanya <p><br></p>)
   */
  function getHtml(quill) {
    if (!quill) return '';
    const html = quill.root.innerHTML.trim();
    if (html === '<p><br></p>' || html === '<p></p>') return '';
    return html;
  }

  /**
   * Set konten HTML ke editor
   */
  function setHtml(quill, html = '') {
    if (!quill) return;
    quill.root.innerHTML = html || '';
  }

  return {
    create,
    getHtml,
    setHtml,
    insertImageUrl
  };
})();
