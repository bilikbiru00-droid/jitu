/* =====================================================================
   JITU! ADMIN — TABEL AJAIB ENGINE
   Search, Filter, Sort, Pagination, dan Checkbox Aksi Massal (Vanilla JS)
   ===================================================================== */

window.MagicTable = class MagicTable {
  /**
   * @param {Object} config
   * @param {string} config.containerId - ID elemen pembungkus tabel
   * @param {Array} config.columns - [{ key, label, sortable, className, render(row, index) }]
   * @param {Array} config.data - Data awal
   * @param {string} config.rowIdKey - Nama field ID unik (default: 'id')
   * @param {boolean} config.selectable - Aktifkan checkbox massal
   * @param {number} config.pageSize - Jumlah baris per halaman
   * @param {string} config.searchPlaceholder - Placeholder kotak pencarian
   * @param {Array} config.filters - [{ key, label, options: [{ value, label }] }]
   * @param {Function} config.onSelectionChange - Callback saat checkbox berubah
   * @param {string} config.bulkActionsHtml - HTML tombol aksi massal di bulk bar
   * @param {Function} config.onBulkBarMount - Callback setelah bulk bar dirender
   * @param {string} config.emptyText - Pesan jika data kosong
   */
  constructor(config) {
    this.container = document.getElementById(config.containerId);
    if (!this.container) {
      throw new Error(`Container #${config.containerId} tidak ditemukan.`);
    }

    this.columns = config.columns || [];
    this.rawData = Array.isArray(config.data) ? [...config.data] : [];
    this.rowIdKey = config.rowIdKey || 'id';
    this.selectable = Boolean(config.selectable);
    this.pageSize = config.pageSize || 10;
    this.searchPlaceholder = config.searchPlaceholder || 'Cari data...';
    this.filters = config.filters || [];
    this.onSelectionChange = config.onSelectionChange || null;
    this.bulkActionsHtml = config.bulkActionsHtml || '';
    this.onBulkBarMount = config.onBulkBarMount || null;
    this.emptyText = config.emptyText || 'Belum ada data untuk ditampilkan.';
    this.searchableKeys = config.searchableKeys || null;

    this.state = {
      search: '',
      sortKey: null,
      sortDir: 'asc',
      page: 1,
      filterValues: {},
      selectedIds: new Set()
    };

    this.filters.forEach((f) => {
      this.state.filterValues[f.key] = '';
    });

    this.initShell();
    this.render();
  }

  initShell() {
    const filterHtml = this.filters.map((f) => `
      <select class="form-control mt-filter" data-filter-key="${f.key}" style="width:auto; min-width:140px; padding-top:0.46rem; padding-bottom:0.46rem; font-size:0.85rem;">
        <option value="">${f.label}: Semua</option>
        ${(f.options || []).map((o) => `<option value="${window.JituUtils.escapeHtml(o.value)}">${window.JituUtils.escapeHtml(o.label)}</option>`).join('')}
      </select>
    `).join('');

    this.container.innerHTML = `
      <div class="magic-table-toolbar">
        <div class="toolbar-left">
          <div class="search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="text" class="form-control mt-search" placeholder="${window.JituUtils.escapeHtml(this.searchPlaceholder)}" />
          </div>
          ${filterHtml}
        </div>
        <div class="toolbar-right">
          <label class="text-secondary" style="font-size:0.8rem; display:flex; align-items:center; gap:0.4rem;">
            Tampil
            <select class="form-control mt-pagesize" style="width:auto; padding:0.35rem 0.55rem; font-size:0.82rem;">
              <option value="10" ${this.pageSize === 10 ? 'selected' : ''}>10</option>
              <option value="25" ${this.pageSize === 25 ? 'selected' : ''}>25</option>
              <option value="50" ${this.pageSize === 50 ? 'selected' : ''}>50</option>
              <option value="100" ${this.pageSize === 100 ? 'selected' : ''}>100</option>
            </select>
          </label>
        </div>
      </div>
      <div class="bulk-bar hidden mt-bulk-bar">
        <span><strong class="mt-selected-count">0</strong> data dipilih</span>
        <div class="d-flex align-center gap-1 flex-wrap mt-bulk-actions">${this.bulkActionsHtml}</div>
      </div>
      <div class="table-responsive">
        <table class="data-table">
          <thead><tr></tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="magic-table-footer">
        <div class="mt-info"></div>
        <div class="pagination mt-pagination"></div>
      </div>
    `;

    // Bind events
    const searchInput = this.container.querySelector('.mt-search');
    searchInput.addEventListener('input', window.JituUtils.debounce((e) => {
      this.state.search = e.target.value.trim().toLowerCase();
      this.state.page = 1;
      this.render();
    }, 180));

    this.container.querySelectorAll('.mt-filter').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        this.state.filterValues[sel.dataset.filterKey] = e.target.value;
        this.state.page = 1;
        this.render();
      });
    });

    this.container.querySelector('.mt-pagesize').addEventListener('change', (e) => {
      this.pageSize = Number(e.target.value) || 10;
      this.state.page = 1;
      this.render();
    });

    if (typeof this.onBulkBarMount === 'function') {
      this.onBulkBarMount(this.container.querySelector('.mt-bulk-bar'), this);
    }
  }

  setData(newData) {
    this.rawData = Array.isArray(newData) ? [...newData] : [];
    const validIds = new Set(this.rawData.map((r) => String(r[this.rowIdKey])));
    this.state.selectedIds.forEach((id) => {
      if (!validIds.has(id)) this.state.selectedIds.delete(id);
    });
    const maxPage = Math.max(1, Math.ceil(this.getFilteredData().length / this.pageSize));
    if (this.state.page > maxPage) this.state.page = maxPage;
    this.render();
  }

  clearSelection() {
    this.state.selectedIds.clear();
    this.updateBulkBar();
    this.render();
  }

  getSelectedIds() {
    return Array.from(this.state.selectedIds);
  }

  getFilteredData() {
    let rows = [...this.rawData];

    // Filter dropdown
    Object.entries(this.state.filterValues).forEach(([key, val]) => {
      if (val !== '' && val !== null && val !== undefined) {
        rows = rows.filter((r) => String(r[key] ?? '') === String(val));
      }
    });

    // Pencarian global
    if (this.state.search) {
      const q = this.state.search;
      rows = rows.filter((row) => {
        const keys = this.searchableKeys || Object.keys(row);
        return keys.some((k) => String(row[k] ?? '').toLowerCase().includes(q));
      });
    }

    // Sort
    if (this.state.sortKey) {
      const key = this.state.sortKey;
      const dir = this.state.sortDir === 'asc' ? 1 : -1;
      rows.sort((a, b) => {
        const va = a[key] ?? '';
        const vb = b[key] ?? '';
        if (typeof va === 'number' && typeof vb === 'number') {
          return (va - vb) * dir;
        }
        return String(va).localeCompare(String(vb), 'id', { numeric: true, sensitivity: 'base' }) * dir;
      });
    }

    return rows;
  }

  updateBulkBar() {
    const bar = this.container.querySelector('.mt-bulk-bar');
    const countEl = this.container.querySelector('.mt-selected-count');
    if (!bar || !countEl) return;
    const count = this.state.selectedIds.size;
    countEl.textContent = String(count);
    bar.classList.toggle('hidden', !(this.selectable && count > 0));
    if (typeof this.onSelectionChange === 'function') {
      this.onSelectionChange(this.getSelectedIds());
    }
  }

  render() {
    const filtered = this.getFilteredData();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / this.pageSize));
    if (this.state.page > totalPages) this.state.page = totalPages;

    const startIdx = (this.state.page - 1) * this.pageSize;
    const pageRows = filtered.slice(startIdx, startIdx + this.pageSize);

    // Header
    const theadRow = this.container.querySelector('thead tr');
    const checkAllChecked = pageRows.length > 0 && pageRows.every((r) => this.state.selectedIds.has(String(r[this.rowIdKey])));
    let thHtml = '';
    if (this.selectable) {
      thHtml += `<th style="width:42px; text-align:center;"><input type="checkbox" class="table-checkbox mt-check-all" ${checkAllChecked ? 'checked' : ''} /></th>`;
    }
    this.columns.forEach((col) => {
      let sortCls = '';
      if (col.sortable) {
        sortCls = 'sortable';
        if (this.state.sortKey === col.key) {
          sortCls += this.state.sortDir === 'asc' ? ' sort-asc' : ' sort-desc';
        }
      }
      thHtml += `<th class="${sortCls} ${col.className || ''}" data-sort-key="${col.sortable ? col.key : ''}">${col.label}</th>`;
    });
    theadRow.innerHTML = thHtml;

    // Event sort header
    theadRow.querySelectorAll('th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sortKey;
        if (this.state.sortKey === key) {
          this.state.sortDir = this.state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          this.state.sortKey = key;
          this.state.sortDir = 'asc';
        }
        this.render();
      });
    });

    // Event select all pada halaman saat ini
    const checkAll = theadRow.querySelector('.mt-check-all');
    if (checkAll) {
      checkAll.addEventListener('change', (e) => {
        pageRows.forEach((r) => {
          const id = String(r[this.rowIdKey]);
          if (e.target.checked) this.state.selectedIds.add(id);
          else this.state.selectedIds.delete(id);
        });
        this.updateBulkBar();
        this.render();
      });
    }

    // Body
    const tbody = this.container.querySelector('tbody');
    const colSpan = this.columns.length + (this.selectable ? 1 : 0);

    if (pageRows.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="${colSpan}" style="text-align:center; padding:2.2rem 1rem; color:var(--text-muted);">
            ${window.JituUtils.escapeHtml(this.emptyText)}
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = pageRows.map((row, i) => {
        const absIndex = startIdx + i;
        const id = String(row[this.rowIdKey]);
        const checked = this.state.selectedIds.has(id);
        let rowHtml = '<tr>';
        if (this.selectable) {
          rowHtml += `<td style="text-align:center;"><input type="checkbox" class="table-checkbox mt-row-check" data-id="${window.JituUtils.escapeHtml(id)}" ${checked ? 'checked' : ''} /></td>`;
        }
        this.columns.forEach((col) => {
          const content = typeof col.render === 'function'
            ? col.render(row, absIndex)
            : window.JituUtils.escapeHtml(row[col.key] ?? '-');
          rowHtml += `<td class="${col.className || ''}">${content}</td>`;
        });
        rowHtml += '</tr>';
        return rowHtml;
      }).join('');

      // Event checkbox per baris
      tbody.querySelectorAll('.mt-row-check').forEach((chk) => {
        chk.addEventListener('change', (e) => {
          const id = chk.dataset.id;
          if (e.target.checked) this.state.selectedIds.add(id);
          else this.state.selectedIds.delete(id);
          this.updateBulkBar();
          const allPageSelected = pageRows.length > 0 && pageRows.every((r) => this.state.selectedIds.has(String(r[this.rowIdKey])));
          const headerChk = theadRow.querySelector('.mt-check-all');
          if (headerChk) headerChk.checked = allPageSelected;
        });
      });
    }

    // Info jumlah data
    const infoEl = this.container.querySelector('.mt-info');
    if (total === 0) {
      infoEl.textContent = 'Menampilkan 0 data';
    } else {
      const from = startIdx + 1;
      const to = Math.min(startIdx + this.pageSize, total);
      infoEl.textContent = `Menampilkan ${from}–${to} dari ${total} data`;
    }

    // Pagination buttons
    const pagEl = this.container.querySelector('.mt-pagination');
    let pagHtml = `<button class="page-btn" data-page="${this.state.page - 1}" ${this.state.page <= 1 ? 'disabled' : ''}>‹</button>`;

    const maxButtons = 5;
    let startPage = Math.max(1, this.state.page - 2);
    let endPage = Math.min(totalPages, startPage + maxButtons - 1);
    if (endPage - startPage + 1 < maxButtons) {
      startPage = Math.max(1, endPage - maxButtons + 1);
    }

    for (let p = startPage; p <= endPage; p++) {
      pagHtml += `<button class="page-btn ${p === this.state.page ? 'active' : ''}" data-page="${p}">${p}</button>`;
    }
    pagHtml += `<button class="page-btn" data-page="${this.state.page + 1}" ${this.state.page >= totalPages ? 'disabled' : ''}>›</button>`;
    pagEl.innerHTML = pagHtml;

    pagEl.querySelectorAll('.page-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.page);
        if (target >= 1 && target <= totalPages && target !== this.state.page) {
          this.state.page = target;
          this.render();
        }
      });
    });

    this.updateBulkBar();
    window.JituUtils.renderMath(tbody);
  }
};
