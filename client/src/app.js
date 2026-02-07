// Tax Document Manager - Frontend
const API = '';

// State
let currentView = 'dashboard';
let previousView = 'dashboard';
let categories = [];
let categoriesGrouped = {};
let currentPage = 1;
let currentCategory = null;

// --- Utilities ---
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatSize(bytes) {
  if (!bytes) return '-';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

function getCategoryClass(parent) {
  if (!parent) return 'cat-uncategorised';
  return 'cat-' + parent;
}

function getConfidenceClass(conf) {
  if (conf >= 0.6) return 'confidence-high';
  if (conf >= 0.3) return 'confidence-medium';
  return 'confidence-low';
}

// --- Navigation ---
function showView(view, data = null) {
  previousView = currentView;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  document.querySelectorAll('.sidebar-footer a').forEach(a => a.classList.remove('active'));

  const viewEl = document.getElementById('view-' + view);
  if (viewEl) viewEl.classList.add('active');

  // Highlight nav
  const navLink = document.querySelector(`.nav-links [data-view="${view}"]`);
  if (navLink) navLink.classList.add('active');
  const footerLink = document.querySelector(`.sidebar-footer [data-view="${view}"]`);
  if (footerLink) footerLink.classList.add('active');

  currentView = view;
  switch (view) {
    case 'dashboard': loadDashboard(); break;
    case 'all-docs': loadDocuments(); break;
    case 'category': if (data) loadCategory(data); break;
    case 'doc-detail': if (data) loadDocDetail(data); break;
    case 'upload': populateUploadCategory(); break;
    case 'email-status': loadEmailStatus(); break;
    case 'ingestion-log': loadIngestionLog(); break;
  }
}

function goBack() {
  if (currentCategory) {
    showView('category', currentCategory);
  } else {
    showView(previousView || 'dashboard');
  }
}

// --- Load categories for sidebar ---
async function loadCategories() {
  try {
    const data = await api('/api/categories');
    categories = data.categories;
    categoriesGrouped = data.grouped;
    renderCategorySidebar();
  } catch (err) {
    console.error('Failed to load categories:', err);
  }
}

function renderCategorySidebar() {
  const container = document.getElementById('category-nav-list');
  let html = '';

  // Group parents
  const parentOrder = ['income', 'deductions', 'capital_gains', 'health', 'superannuation', 'medicare', 'offsets'];

  for (const parentSlug of parentOrder) {
    const children = (categoriesGrouped[parentSlug] || []).filter(c => c.slug !== parentSlug);
    const parent = categories.find(c => c.slug === parentSlug);
    if (!parent || children.length === 0) continue;

    const totalDocs = children.reduce((sum, c) => sum + (c.document_count || 0), 0);

    html += `<li class="nav-group-label">${escapeHtml(parent.name)} ${totalDocs > 0 ? `<span class="nav-count">${totalDocs}</span>` : ''}</li>`;
    for (const cat of children) {
      html += `
        <li><a href="#" data-view="category" data-category="${cat.slug}" onclick="showView('category','${cat.slug}'); return false;">
          <span>${escapeHtml(cat.name)}</span>
          ${cat.document_count > 0 ? `<span class="nav-count">${cat.document_count}</span>` : ''}
        </a></li>`;
    }
  }

  // Uncategorised
  const uncat = categories.find(c => c.slug === 'uncategorised');
  if (uncat) {
    html += `<li class="nav-divider"></li>`;
    html += `<li><a href="#" data-view="category" data-category="uncategorised" onclick="showView('category','uncategorised'); return false;">
      <span>Uncategorised</span>
      ${uncat.document_count > 0 ? `<span class="nav-count">${uncat.document_count}</span>` : ''}
    </a></li>`;
  }

  container.innerHTML = html;
}

// --- Dashboard ---
async function loadDashboard() {
  try {
    const stats = await api('/api/documents/stats');
    renderDashboard(stats);
  } catch (err) {
    console.error('Failed to load dashboard:', err);
  }
}

function renderDashboard(stats) {
  // Stats row
  const statsRow = document.getElementById('stats-row');
  const emailCount = (stats.by_source || []).find(s => s.source === 'email');
  const uploadCount = (stats.by_source || []).find(s => s.source === 'upload');
  statsRow.innerHTML = `
    <div class="stat-card">
      <div class="stat-number">${stats.total}</div>
      <div class="stat-label">Total Documents</div>
    </div>
    <div class="stat-card">
      <div class="stat-number">${emailCount ? emailCount.count : 0}</div>
      <div class="stat-label">From Email</div>
    </div>
    <div class="stat-card">
      <div class="stat-number">${uploadCount ? uploadCount.count : 0}</div>
      <div class="stat-label">Uploaded</div>
    </div>
    <div class="stat-card">
      <div class="stat-number">${(stats.by_category || []).filter(c => c.count > 0).length}</div>
      <div class="stat-label">Active Categories</div>
    </div>
  `;

  // Recent docs
  const recentContainer = document.getElementById('recent-docs');
  if (!stats.recent || stats.recent.length === 0) {
    recentContainer.innerHTML = '<div class="empty-state">No documents yet. Upload a document or configure email ingestion to get started.</div>';
    return;
  }

  recentContainer.innerHTML = `
    <table class="docs-table">
      <thead><tr><th>Document</th><th>Category</th><th>Source</th><th>Date</th></tr></thead>
      <tbody>
        ${stats.recent.map(d => `
          <tr onclick="showView('doc-detail','${d.id}')">
            <td><strong>${escapeHtml(d.original_name)}</strong></td>
            <td><span class="category-badge ${getCategoryClass(d.parent_category || findParent(d.category_slug))}">${escapeHtml(d.category_name || d.category_slug || 'Uncategorised')}</span></td>
            <td><span class="source-badge source-${d.source}">${d.source}</span></td>
            <td class="text-muted text-sm">${formatDate(d.created_at)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function findParent(slug) {
  const cat = categories.find(c => c.slug === slug);
  return cat ? cat.parent_category : null;
}

// --- Documents List ---
async function loadDocuments(page = 1) {
  currentPage = page;
  const search = document.getElementById('search-input')?.value || '';
  const category = document.getElementById('filter-category')?.value || '';
  const source = document.getElementById('filter-source')?.value || '';

  const params = new URLSearchParams({ page, per_page: 30 });
  if (search) params.set('search', search);
  if (category) params.set('category', category);
  if (source) params.set('source', source);

  try {
    const data = await api(`/api/documents?${params}`);
    renderDocsTable(data, 'docs-table-container', 'docs-pagination');
    populateFilterCategory();
  } catch (err) {
    console.error('Failed to load documents:', err);
  }
}

function renderDocsTable(data, containerId, paginationId) {
  const container = document.getElementById(containerId);
  if (!data.documents || data.documents.length === 0) {
    container.innerHTML = '<div class="empty-state">No documents found.</div>';
    if (paginationId) document.getElementById(paginationId).innerHTML = '';
    return;
  }

  container.innerHTML = `
    <table class="docs-table">
      <thead><tr>
        <th>Document</th><th>Category</th><th>Confidence</th><th>Source</th><th>Date</th>
      </tr></thead>
      <tbody>
        ${data.documents.map(d => `
          <tr onclick="showView('doc-detail','${d.id}')">
            <td>
              <strong>${escapeHtml(d.original_name)}</strong>
              ${d.email_subject ? `<br><span class="text-muted text-sm">${escapeHtml(d.email_subject)}</span>` : ''}
            </td>
            <td><span class="category-badge ${getCategoryClass(d.parent_category)}">${escapeHtml(d.category_name || d.category_slug || 'Uncategorised')}</span></td>
            <td>
              <div class="confidence-bar ${getConfidenceClass(d.confidence)}">
                <div class="bar"><div class="bar-fill" style="width:${Math.round((d.confidence || 0) * 100)}%"></div></div>
                <span>${Math.round((d.confidence || 0) * 100)}%</span>
              </div>
            </td>
            <td><span class="source-badge source-${d.source}">${d.source}</span></td>
            <td class="text-muted text-sm">${formatDate(d.created_at)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  if (paginationId && data.total_pages > 1) {
    document.getElementById(paginationId).innerHTML = `
      <button ${data.page <= 1 ? 'disabled' : ''} onclick="loadDocuments(${data.page - 1})">Prev</button>
      <span class="page-info">Page ${data.page} of ${data.total_pages} (${data.total} docs)</span>
      <button ${data.page >= data.total_pages ? 'disabled' : ''} onclick="loadDocuments(${data.page + 1})">Next</button>
    `;
  } else if (paginationId) {
    document.getElementById(paginationId).innerHTML = '';
  }
}

function populateFilterCategory() {
  const select = document.getElementById('filter-category');
  if (!select || select.options.length > 1) return;
  for (const cat of categories.filter(c => c.parent_category)) {
    const opt = document.createElement('option');
    opt.value = cat.slug;
    opt.textContent = cat.name;
    select.appendChild(opt);
  }
}

// --- Category View ---
async function loadCategory(slug) {
  currentCategory = slug;
  const cat = categories.find(c => c.slug === slug);
  document.getElementById('category-title').textContent = cat ? cat.name : slug;
  document.getElementById('category-description').textContent = cat ? cat.description : '';

  // Highlight in sidebar
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  const navLink = document.querySelector(`[data-category="${slug}"]`);
  if (navLink) navLink.classList.add('active');

  try {
    const data = await api(`/api/documents?category=${slug}&per_page=100`);
    const container = document.getElementById('category-docs-container');
    if (!data.documents || data.documents.length === 0) {
      container.innerHTML = '<div class="empty-state">No documents in this category.</div>';
      return;
    }
    container.innerHTML = `
      <table class="docs-table">
        <thead><tr><th>Document</th><th>Confidence</th><th>Source</th><th>Date</th><th></th></tr></thead>
        <tbody>
          ${data.documents.map(d => `
            <tr onclick="showView('doc-detail','${d.id}')">
              <td>
                <strong>${escapeHtml(d.original_name)}</strong>
                ${d.email_subject ? `<br><span class="text-muted text-sm">${escapeHtml(d.email_subject)}</span>` : ''}
              </td>
              <td>
                <div class="confidence-bar ${getConfidenceClass(d.confidence)}">
                  <div class="bar"><div class="bar-fill" style="width:${Math.round((d.confidence || 0) * 100)}%"></div></div>
                  <span>${Math.round((d.confidence || 0) * 100)}%</span>
                </div>
              </td>
              <td><span class="source-badge source-${d.source}">${d.source}</span></td>
              <td class="text-muted text-sm">${formatDate(d.created_at)}</td>
              <td><button class="btn btn-sm" onclick="event.stopPropagation(); showReclassifyModal('${d.id}','${d.original_name}')">Reclassify</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    console.error('Failed to load category:', err);
  }
}

// --- Document Detail ---
async function loadDocDetail(id) {
  try {
    const doc = await api(`/api/documents/${id}`);
    renderDocDetail(doc);
  } catch (err) {
    alert('Failed to load document: ' + err.message);
  }
}

function renderDocDetail(doc) {
  document.getElementById('doc-detail-title').textContent = doc.original_name;
  document.getElementById('doc-download-btn').href = `/api/documents/${doc.id}/download`;
  document.getElementById('doc-delete-btn').onclick = () => deleteDocument(doc.id);

  const isImage = doc.mime_type && doc.mime_type.startsWith('image/');
  const isPdf = doc.mime_type === 'application/pdf';
  const parentCat = doc.parent_category || findParent(doc.category_slug);

  const content = document.getElementById('doc-detail-content');
  content.innerHTML = `
    <div class="detail-main">
      <!-- File Preview -->
      <div class="detail-section">
        <h3>File Preview</h3>
        <div class="file-preview">
          ${isPdf ? `<iframe src="/api/documents/${doc.id}/download"></iframe>` :
            isImage ? `<img src="/api/documents/${doc.id}/download" alt="${escapeHtml(doc.original_name)}">` :
            '<div class="empty-state">Preview not available for this file type. Use the download button.</div>'}
        </div>
      </div>

      <!-- Extracted Text -->
      <div class="detail-section">
        <h3>Extracted Text</h3>
        ${doc.extracted_text ? `<div class="extracted-text-box">${escapeHtml(doc.extracted_text)}</div>` :
          '<div class="text-muted text-sm">No text could be extracted from this document.</div>'}
      </div>
    </div>

    <div class="detail-sidebar">
      <!-- Classification -->
      <div class="detail-section">
        <h3>Classification</h3>
        <div class="detail-field">
          <span class="label">Category</span>
          <span class="value"><span class="category-badge ${getCategoryClass(parentCat)}">${escapeHtml(doc.category_name || doc.category_slug)}</span></span>
        </div>
        <div class="detail-field">
          <span class="label">Confidence</span>
          <span class="value">
            <div class="confidence-bar ${getConfidenceClass(doc.confidence)}">
              <div class="bar"><div class="bar-fill" style="width:${Math.round((doc.confidence || 0) * 100)}%"></div></div>
              <span>${Math.round((doc.confidence || 0) * 100)}%</span>
            </div>
          </span>
        </div>
        <button class="btn btn-sm mt-4" onclick="showReclassifyModal('${doc.id}','${escapeHtml(doc.original_name).replace(/'/g, "\\'")}')">Reclassify</button>
      </div>

      <!-- Metadata -->
      <div class="detail-section">
        <h3>File Details</h3>
        <div class="detail-field"><span class="label">Type</span><span class="value">${escapeHtml(doc.mime_type)}</span></div>
        <div class="detail-field"><span class="label">Size</span><span class="value">${formatSize(doc.size)}</span></div>
        <div class="detail-field"><span class="label">Source</span><span class="value"><span class="source-badge source-${doc.source}">${doc.source}</span></span></div>
        <div class="detail-field"><span class="label">Created</span><span class="value">${formatDate(doc.created_at)}</span></div>
      </div>

      ${doc.source === 'email' ? `
        <div class="detail-section">
          <h3>Email Info</h3>
          <div class="detail-field"><span class="label">From</span><span class="value">${escapeHtml(doc.email_sender)}</span></div>
          <div class="detail-field"><span class="label">Subject</span><span class="value">${escapeHtml(doc.email_subject)}</span></div>
          <div class="detail-field"><span class="label">Date</span><span class="value">${formatDate(doc.email_date)}</span></div>
        </div>
      ` : ''}

      ${doc.notes ? `
        <div class="detail-section">
          <h3>Notes</h3>
          <p class="text-sm">${escapeHtml(doc.notes)}</p>
        </div>
      ` : ''}
    </div>
  `;
}

async function deleteDocument(id) {
  if (!confirm('Delete this document permanently?')) return;
  try {
    await api(`/api/documents/${id}`, { method: 'DELETE' });
    loadCategories();
    goBack();
  } catch (err) { alert('Error: ' + err.message); }
}

// --- Reclassify Modal ---
function showReclassifyModal(docId, docName) {
  document.getElementById('modal-title').textContent = 'Reclassify Document';
  const childCats = categories.filter(c => c.parent_category);
  document.getElementById('modal-body').innerHTML = `
    <p class="text-sm mb-2">Reclassify: <strong>${docName}</strong></p>
    <div class="form-group">
      <label>New Category</label>
      <select id="reclassify-category" class="input">
        ${childCats.map(c => `<option value="${c.slug}">${escapeHtml(c.name)}</option>`).join('')}
      </select>
    </div>
    <button class="btn btn-primary mt-2" onclick="doReclassify('${docId}')">Save</button>
  `;
  openModal();
}

async function doReclassify(docId) {
  const category_slug = document.getElementById('reclassify-category').value;
  try {
    await api(`/api/documents/${docId}/reclassify`, {
      method: 'PUT',
      body: JSON.stringify({ category_slug })
    });
    closeModal();
    loadCategories();
    loadDocDetail(docId);
  } catch (err) { alert('Error: ' + err.message); }
}

// --- Upload ---
function populateUploadCategory() {
  const select = document.getElementById('upload-category');
  if (select.options.length > 1) return;
  for (const cat of categories.filter(c => c.parent_category)) {
    const opt = document.createElement('option');
    opt.value = cat.slug;
    opt.textContent = cat.name;
    select.appendChild(opt);
  }
}

document.getElementById('upload-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById('upload-file');
  if (!fileInput.files.length) return;

  const formData = new FormData();
  formData.append('file', fileInput.files[0]);
  const category = document.getElementById('upload-category').value;
  if (category) formData.append('category', category);
  const notes = document.getElementById('upload-notes').value;
  if (notes) formData.append('notes', notes);

  const statusEl = document.getElementById('upload-status');
  statusEl.className = 'upload-status';
  statusEl.textContent = 'Uploading and classifying...';
  statusEl.classList.remove('hidden');

  try {
    const res = await fetch('/api/documents', { method: 'POST', body: formData });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error);
    }
    const doc = await res.json();
    statusEl.className = 'upload-status success';
    statusEl.innerHTML = `Document uploaded and classified as <strong>${escapeHtml(doc.category_name || doc.category_slug)}</strong> (${Math.round((doc.confidence || 0) * 100)}% confidence). <a href="#" onclick="showView('doc-detail','${doc.id}'); return false;">View document</a>`;
    document.getElementById('upload-form').reset();
    loadCategories();
  } catch (err) {
    statusEl.className = 'upload-status error';
    statusEl.textContent = 'Upload failed: ' + err.message;
  }
});

// --- Email Status ---
async function loadEmailStatus() {
  const container = document.getElementById('email-status-content');
  try {
    const status = await api('/api/ingestion/status');
    container.innerHTML = `
      <div class="email-status-card">
        <h3 class="mb-2">Email Polling Service</h3>
        <div class="detail-field">
          <span class="label">Status</span>
          <span class="value">
            <span class="status-indicator">
              <span class="status-dot ${status.enabled ? 'active' : 'inactive'}"></span>
              ${status.enabled ? 'Active' : 'Not configured'}
            </span>
          </span>
        </div>
        <div class="detail-field">
          <span class="label">IMAP Configured</span>
          <span class="value">${status.configured ? 'Yes' : 'No'}</span>
        </div>
        <div class="detail-field">
          <span class="label">Poll Interval</span>
          <span class="value">Every ${status.poll_interval} minutes</span>
        </div>
        <div class="detail-field">
          <span class="label">Last Check</span>
          <span class="value">${status.last_check ? formatDate(status.last_check) : 'Never'}</span>
        </div>
        ${!status.enabled ? `
          <div class="mt-4" style="background:#fef3c7;padding:12px;border-radius:var(--radius);font-size:13px;color:#92400e;">
            <strong>Setup required:</strong> Add IMAP credentials to your .env file:<br>
            <code style="font-size:12px;">IMAP_HOST, IMAP_USER, IMAP_PASSWORD</code>
          </div>
        ` : `
          <button class="btn btn-primary mt-4" onclick="triggerEmailCheck()">Check Now</button>
        `}
      </div>
    `;
  } catch (err) {
    container.innerHTML = '<div class="empty-state">Failed to load email status.</div>';
  }
}

async function triggerEmailCheck() {
  try {
    const result = await api('/api/ingestion/check', { method: 'POST' });
    alert(`Email check complete: ${result.messages_found} messages found, ${result.documents_created} documents created.`);
    loadCategories();
    if (currentView === 'dashboard') loadDashboard();
  } catch (err) {
    alert('Email check failed: ' + err.message);
  }
}

// --- Ingestion Log ---
async function loadIngestionLog() {
  const container = document.getElementById('ingestion-log-content');
  try {
    const data = await api('/api/ingestion/logs');
    if (!data.logs || data.logs.length === 0) {
      container.innerHTML = '<div class="empty-state">No ingestion events yet.</div>';
      return;
    }
    container.innerHTML = data.logs.map(log => `
      <div class="log-entry">
        <div class="log-header">
          <strong>${escapeHtml(log.email_subject || 'Manual check')}</strong>
          <span class="log-status ${log.status}">${log.status}</span>
        </div>
        <div class="text-muted text-sm">
          ${log.email_sender ? `From: ${escapeHtml(log.email_sender)} &middot; ` : ''}
          ${log.attachments_count || 0} attachments &middot;
          ${formatDate(log.created_at)}
        </div>
        ${log.message ? `<div class="text-sm mt-2">${escapeHtml(log.message)}</div>` : ''}
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = '<div class="empty-state">Failed to load ingestion log.</div>';
  }
}

// --- Modal ---
function openModal() { document.getElementById('modal-overlay').classList.remove('hidden'); }
function closeModal() { document.getElementById('modal-overlay').classList.add('hidden'); }
document.getElementById('modal-overlay').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeModal(); });

// --- Search & Filters ---
let searchTimeout;
document.getElementById('search-input')?.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => loadDocuments(1), 300);
});
document.getElementById('filter-category')?.addEventListener('change', () => loadDocuments(1));
document.getElementById('filter-source')?.addEventListener('change', () => loadDocuments(1));

// --- Nav ---
document.querySelectorAll('.nav-links > li > a[data-view]').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const view = link.dataset.view;
    if (view === 'category') return; // handled by onclick
    currentCategory = null;
    showView(view);
  });
});

document.querySelectorAll('.sidebar-footer a').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    currentCategory = null;
    showView(link.dataset.view);
  });
});

// --- Init ---
async function init() {
  await loadCategories();
  showView('dashboard');
}
init();
