// VC Deal Flow - Frontend Application
const API = '';

// --- State ---
let currentView = 'pipeline';
let currentDealId = null;
let users = [];
let currentPage = 1;

const STAGE_LABELS = {
  sourced: 'Sourced',
  screening: 'Screening',
  partner_meeting: 'Partner Meeting',
  due_diligence: 'Due Diligence',
  ic_vote: 'IC Vote',
  term_sheet: 'Term Sheet',
  closed: 'Closed',
  passed: 'Passed'
};

// --- Utilities ---
function formatMoney(val) {
  if (!val) return '-';
  return '$' + Number(val).toLocaleString('en-US');
}

function formatDate(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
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

// --- Navigation ---
function showView(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));

  const viewEl = document.getElementById('view-' + view);
  if (viewEl) viewEl.classList.add('active');

  const navLink = document.querySelector(`[data-view="${view}"]`);
  if (navLink) navLink.classList.add('active');

  currentView = view;

  // Load data for views
  switch (view) {
    case 'pipeline': loadPipeline(); break;
    case 'deals': loadDeals(); break;
    case 'reports': loadReports(); break;
    case 'team': loadTeam(); break;
    case 'add-deal': loadOwnerDropdowns(); break;
  }
}

// --- Pipeline Board ---
async function loadPipeline() {
  try {
    const data = await api('/api/deals/pipeline');
    renderPipeline(data);
  } catch (err) {
    console.error('Failed to load pipeline:', err);
  }
}

function renderPipeline(data) {
  const board = document.getElementById('pipeline-board');
  board.innerHTML = '';

  for (const stage of data.stages) {
    const deals = data.pipeline[stage] || [];
    const col = document.createElement('div');
    col.className = 'pipeline-column';
    col.innerHTML = `
      <div class="pipeline-column-header" style="border-bottom-color: var(--stage-${stage})">
        <span>${STAGE_LABELS[stage]}</span>
        <span class="count">${deals.length}</span>
      </div>
      <div class="pipeline-column-body" data-stage="${stage}">
        ${deals.length === 0 ? '<div class="empty-state text-sm">No deals</div>' : ''}
        ${deals.map(d => `
          <div class="pipeline-card" style="border-left-color: var(--stage-${stage})" onclick="openDeal('${d.id}')">
            <div class="card-company">${escapeHtml(d.company_name)}</div>
            ${d.one_liner ? `<div class="card-oneliner">${escapeHtml(d.one_liner)}</div>` : ''}
            <div class="card-meta">
              ${d.sector ? `<span class="sector-badge">${escapeHtml(d.sector)}</span>` : ''}
              ${d.raise_amount ? `<span class="money">${formatMoney(d.raise_amount)}</span>` : ''}
              ${d.owner_name ? `<span>${escapeHtml(d.owner_name)}</span>` : ''}
            </div>
            ${d.tags && d.tags.length ? `<div class="card-meta mt-2">${d.tags.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
          </div>
        `).join('')}
      </div>
    `;
    board.appendChild(col);
  }
}

// --- Deals List ---
async function loadDeals(page = 1) {
  currentPage = page;
  const search = document.getElementById('search-input')?.value || '';
  const stage = document.getElementById('filter-stage')?.value || '';
  const sector = document.getElementById('filter-sector')?.value || '';
  const owner_id = document.getElementById('filter-owner')?.value || '';

  const params = new URLSearchParams({ page, per_page: 25 });
  if (search) params.set('search', search);
  if (stage) params.set('stage', stage);
  if (sector) params.set('sector', sector);
  if (owner_id) params.set('owner_id', owner_id);

  try {
    const data = await api(`/api/deals?${params}`);
    renderDealsTable(data);
    await loadFilterOptions();
  } catch (err) {
    console.error('Failed to load deals:', err);
  }
}

function renderDealsTable(data) {
  const container = document.getElementById('deals-table-container');

  if (data.deals.length === 0) {
    container.innerHTML = '<div class="empty-state">No deals found. Create your first deal to get started.</div>';
    document.getElementById('deals-pagination').innerHTML = '';
    return;
  }

  container.innerHTML = `
    <table class="deals-table">
      <thead>
        <tr>
          <th>Company</th>
          <th>Sector</th>
          <th>Stage</th>
          <th>Raise</th>
          <th>Owner</th>
          <th>Tags</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        ${data.deals.map(d => `
          <tr onclick="openDeal('${d.id}')">
            <td>
              <strong>${escapeHtml(d.company_name)}</strong>
              ${d.one_liner ? `<br><span class="text-muted text-sm">${escapeHtml(d.one_liner)}</span>` : ''}
            </td>
            <td>${d.sector ? `<span class="sector-badge">${escapeHtml(d.sector)}</span>` : '-'}</td>
            <td><span class="stage-badge stage-${d.stage}">${STAGE_LABELS[d.stage]}</span></td>
            <td class="money">${formatMoney(d.raise_amount)}</td>
            <td>${escapeHtml(d.owner_name) || '-'}</td>
            <td>${(d.tags || []).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join(' ')}</td>
            <td class="text-muted text-sm">${formatDate(d.updated_at)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  const totalPages = Math.ceil(data.total / data.per_page);
  const pag = document.getElementById('deals-pagination');
  if (totalPages <= 1) {
    pag.innerHTML = '';
    return;
  }
  pag.innerHTML = `
    <button ${data.page <= 1 ? 'disabled' : ''} onclick="loadDeals(${data.page - 1})">Prev</button>
    <span class="page-info">Page ${data.page} of ${totalPages} (${data.total} deals)</span>
    <button ${data.page >= totalPages ? 'disabled' : ''} onclick="loadDeals(${data.page + 1})">Next</button>
  `;
}

async function loadFilterOptions() {
  // Populate stage dropdown
  const stageSelect = document.getElementById('filter-stage');
  if (stageSelect && stageSelect.options.length <= 1) {
    for (const [key, label] of Object.entries(STAGE_LABELS)) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = label;
      stageSelect.appendChild(opt);
    }
  }

  // Populate owner dropdown
  if (users.length === 0) {
    try { users = await api('/api/users'); } catch(e) {}
  }
  const ownerSelect = document.getElementById('filter-owner');
  if (ownerSelect && ownerSelect.options.length <= 1) {
    for (const u of users) {
      const opt = document.createElement('option');
      opt.value = u.id;
      opt.textContent = u.name;
      ownerSelect.appendChild(opt);
    }
  }
}

// --- Deal Detail ---
async function openDeal(id) {
  currentDealId = id;
  try {
    const deal = await api(`/api/deals/${id}`);
    renderDealDetail(deal);
    showView('deal-detail');
  } catch (err) {
    alert('Failed to load deal: ' + err.message);
  }
}

function renderDealDetail(deal) {
  document.getElementById('detail-company-name').textContent = deal.company_name;

  document.getElementById('edit-deal-btn').onclick = () => editDeal(deal);
  document.getElementById('delete-deal-btn').onclick = () => deleteDeal(deal.id);

  const content = document.getElementById('deal-detail-content');
  content.innerHTML = `
    <div class="detail-main">
      <!-- Deal Info -->
      <div class="detail-section">
        <h3>Deal Information</h3>
        ${deal.one_liner ? `<p class="mb-2">${escapeHtml(deal.one_liner)}</p>` : ''}
        <div class="detail-field"><span class="label">Stage</span><span class="value"><span class="stage-badge stage-${deal.stage}">${STAGE_LABELS[deal.stage]}</span></span></div>
        <div class="detail-field"><span class="label">Sector</span><span class="value">${escapeHtml(deal.sector) || '-'}</span></div>
        <div class="detail-field"><span class="label">Source</span><span class="value">${escapeHtml(deal.source) || '-'}</span></div>
        <div class="detail-field"><span class="label">Website</span><span class="value">${deal.website ? `<a href="${escapeHtml(deal.website)}" target="_blank">${escapeHtml(deal.website)}</a>` : '-'}</span></div>
        <div class="detail-field"><span class="label">Raise Amount</span><span class="value money">${formatMoney(deal.raise_amount)}</span></div>
        <div class="detail-field"><span class="label">Valuation</span><span class="value money">${formatMoney(deal.valuation)}</span></div>
        <div class="detail-field"><span class="label">Owner</span><span class="value">${escapeHtml(deal.owner_name) || 'Unassigned'}</span></div>
        <div class="detail-field"><span class="label">Tags</span><span class="value">${(deal.tags || []).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join(' ') || '-'}</span></div>
        <div class="detail-field"><span class="label">Created</span><span class="value">${formatDate(deal.created_at)}</span></div>
        <div class="detail-field"><span class="label">Updated</span><span class="value">${formatDate(deal.updated_at)}</span></div>
        <div class="mt-4">
          <label class="text-sm text-muted">Move Stage:</label>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
            ${Object.entries(STAGE_LABELS).map(([key, label]) =>
              `<button class="btn btn-sm ${deal.stage === key ? 'btn-primary' : ''}" onclick="changeStage('${deal.id}','${key}')">${label}</button>`
            ).join('')}
          </div>
        </div>
      </div>

      <!-- Notes -->
      <div class="detail-section">
        <h3>Notes (${deal.notes.length})</h3>
        <form onsubmit="addNote(event, '${deal.id}')" style="margin-bottom:12px;">
          <textarea class="input" id="new-note-content" placeholder="Add a note..." rows="3"></textarea>
          <div style="margin-top:6px;display:flex;gap:8px;align-items:center;">
            <select class="input" id="note-author" style="width:auto;max-width:200px;">
              <option value="">Anonymous</option>
              ${users.map(u => `<option value="${u.id}">${escapeHtml(u.name)}</option>`).join('')}
            </select>
            <button type="submit" class="btn btn-primary btn-sm">Add Note</button>
          </div>
        </form>
        ${deal.notes.length === 0 ? '<div class="text-muted text-sm">No notes yet</div>' : ''}
        ${deal.notes.map(n => `
          <div class="note-card">
            <div class="note-meta">${escapeHtml(n.author_name) || 'Anonymous'} &middot; ${formatDate(n.created_at)}</div>
            <div class="note-content">${escapeHtml(n.content)}</div>
            <div class="note-actions">
              <button class="btn btn-sm btn-danger" onclick="deleteNote('${n.id}', '${deal.id}')">Delete</button>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Founders -->
      <div class="detail-section">
        <h3>Founders (${deal.founders.length})</h3>
        <button class="btn btn-sm btn-primary mb-2" onclick="showAddFounderModal('${deal.id}')">+ Add Founder</button>
        ${deal.founders.length === 0 ? '<div class="text-muted text-sm">No founders added</div>' : ''}
        ${deal.founders.map(f => `
          <div class="founder-card">
            <div class="name">${escapeHtml(f.name)} ${f.title ? `<span class="title">&middot; ${escapeHtml(f.title)}</span>` : ''}</div>
            ${f.email ? `<div><a href="mailto:${escapeHtml(f.email)}">${escapeHtml(f.email)}</a></div>` : ''}
            ${f.phone ? `<div class="text-sm text-muted">${escapeHtml(f.phone)}</div>` : ''}
            ${f.linkedin ? `<div><a href="${escapeHtml(f.linkedin)}" target="_blank">LinkedIn</a></div>` : ''}
            ${f.bio ? `<div class="text-sm mt-2">${escapeHtml(f.bio)}</div>` : ''}
            <button class="btn btn-sm btn-danger mt-2" onclick="deleteFounder('${f.id}', '${deal.id}')">Remove</button>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="detail-sidebar">
      <!-- Pitch Decks -->
      <div class="detail-section">
        <h3>Pitch Decks (${deal.pitch_decks.length})</h3>
        <form id="deck-upload-form" enctype="multipart/form-data" style="margin-bottom:12px;">
          <input type="file" id="deck-file" accept=".pdf,.pptx,.ppt,.key,.png,.jpg,.jpeg" class="input" style="font-size:12px;">
          <button type="button" class="btn btn-sm btn-primary mt-2" onclick="uploadDeck('${deal.id}')">Upload</button>
        </form>
        ${deal.pitch_decks.length === 0 ? '<div class="text-muted text-sm">No decks uploaded</div>' : ''}
        ${deal.pitch_decks.map(d => `
          <div class="deck-item">
            <div>
              <div class="deck-name">${escapeHtml(d.original_name)}</div>
              <div class="deck-size">${formatFileSize(d.size)} &middot; ${formatDate(d.uploaded_at)}</div>
            </div>
            <div style="display:flex;gap:4px;">
              <a href="/api/pitch-decks/${d.id}/download" class="btn btn-sm">Download</a>
              <button class="btn btn-sm btn-danger" onclick="deleteDeck('${d.id}', '${deal.id}')">Delete</button>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Quick Stage Change -->
      <div class="detail-section">
        <h3>Quick Actions</h3>
        <button class="btn btn-sm" style="width:100%;margin-bottom:6px;" onclick="changeStage('${deal.id}','passed')">Pass on Deal</button>
        <button class="btn btn-sm btn-primary" style="width:100%;" onclick="changeStage('${deal.id}','closed')">Mark as Closed</button>
      </div>
    </div>
  `;
}

// --- Deal CRUD ---
document.getElementById('deal-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('deal-id').value;
  const payload = {
    company_name: document.getElementById('deal-company').value,
    one_liner: document.getElementById('deal-oneliner').value || null,
    sector: document.getElementById('deal-sector').value || null,
    stage: document.getElementById('deal-stage').value,
    source: document.getElementById('deal-source').value || null,
    website: document.getElementById('deal-website').value || null,
    raise_amount: parseFloat(document.getElementById('deal-raise').value) || null,
    valuation: parseFloat(document.getElementById('deal-valuation').value) || null,
    owner_id: document.getElementById('deal-owner').value || null,
    tags: document.getElementById('deal-tags').value.split(',').map(t => t.trim()).filter(Boolean)
  };

  try {
    if (id) {
      await api(`/api/deals/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await api('/api/deals', { method: 'POST', body: JSON.stringify(payload) });
    }
    resetDealForm();
    showView('pipeline');
  } catch (err) {
    alert('Error: ' + err.message);
  }
});

function editDeal(deal) {
  document.getElementById('deal-form-title').textContent = 'Edit Deal';
  document.getElementById('deal-id').value = deal.id;
  document.getElementById('deal-company').value = deal.company_name;
  document.getElementById('deal-oneliner').value = deal.one_liner || '';
  document.getElementById('deal-sector').value = deal.sector || '';
  document.getElementById('deal-stage').value = deal.stage;
  document.getElementById('deal-source').value = deal.source || '';
  document.getElementById('deal-website').value = deal.website || '';
  document.getElementById('deal-raise').value = deal.raise_amount || '';
  document.getElementById('deal-valuation').value = deal.valuation || '';
  document.getElementById('deal-owner').value = deal.owner_id || '';
  document.getElementById('deal-tags').value = (deal.tags || []).join(', ');
  loadOwnerDropdowns();
  showView('add-deal');
}

function resetDealForm() {
  document.getElementById('deal-form').reset();
  document.getElementById('deal-id').value = '';
  document.getElementById('deal-form-title').textContent = 'New Deal';
}

async function deleteDeal(id) {
  if (!confirm('Are you sure you want to delete this deal?')) return;
  try {
    await api(`/api/deals/${id}`, { method: 'DELETE' });
    showView('pipeline');
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

async function changeStage(dealId, stage) {
  try {
    await api(`/api/deals/${dealId}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ stage })
    });
    openDeal(dealId);
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

// --- Notes ---
async function addNote(e, dealId) {
  e.preventDefault();
  const content = document.getElementById('new-note-content').value.trim();
  if (!content) return;
  const author_id = document.getElementById('note-author').value || null;

  try {
    await api('/api/notes', { method: 'POST', body: JSON.stringify({ deal_id: dealId, author_id, content }) });
    openDeal(dealId);
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

async function deleteNote(noteId, dealId) {
  try {
    await api(`/api/notes/${noteId}`, { method: 'DELETE' });
    openDeal(dealId);
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

// --- Founders ---
function showAddFounderModal(dealId) {
  document.getElementById('modal-title').textContent = 'Add Founder';
  document.getElementById('modal-body').innerHTML = `
    <form id="founder-form">
      <div class="form-group">
        <label>Name *</label>
        <input type="text" id="founder-name" class="input" required>
      </div>
      <div class="form-group">
        <label>Title</label>
        <input type="text" id="founder-title" class="input" placeholder="CEO, CTO, etc.">
      </div>
      <div class="form-group">
        <label>Email</label>
        <input type="email" id="founder-email" class="input">
      </div>
      <div class="form-group">
        <label>Phone</label>
        <input type="text" id="founder-phone" class="input">
      </div>
      <div class="form-group">
        <label>LinkedIn URL</label>
        <input type="url" id="founder-linkedin" class="input" placeholder="https://linkedin.com/in/...">
      </div>
      <div class="form-group">
        <label>Bio</label>
        <textarea id="founder-bio" class="input" rows="3"></textarea>
      </div>
      <button type="submit" class="btn btn-primary mt-2">Save Founder</button>
    </form>
  `;

  document.getElementById('founder-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/founders', {
        method: 'POST',
        body: JSON.stringify({
          deal_id: dealId,
          name: document.getElementById('founder-name').value,
          title: document.getElementById('founder-title').value || null,
          email: document.getElementById('founder-email').value || null,
          phone: document.getElementById('founder-phone').value || null,
          linkedin: document.getElementById('founder-linkedin').value || null,
          bio: document.getElementById('founder-bio').value || null
        })
      });
      closeModal();
      openDeal(dealId);
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  openModal();
}

async function deleteFounder(founderId, dealId) {
  if (!confirm('Remove this founder?')) return;
  try {
    await api(`/api/founders/${founderId}`, { method: 'DELETE' });
    openDeal(dealId);
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

// --- Pitch Decks ---
async function uploadDeck(dealId) {
  const fileInput = document.getElementById('deck-file');
  if (!fileInput.files.length) return alert('Please select a file');

  const formData = new FormData();
  formData.append('deal_id', dealId);
  formData.append('file', fileInput.files[0]);

  try {
    const res = await fetch('/api/pitch-decks', { method: 'POST', body: formData });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error);
    }
    openDeal(dealId);
  } catch (err) {
    alert('Upload error: ' + err.message);
  }
}

async function deleteDeck(deckId, dealId) {
  if (!confirm('Delete this pitch deck?')) return;
  try {
    await api(`/api/pitch-decks/${deckId}`, { method: 'DELETE' });
    openDeal(dealId);
  } catch (err) {
    alert('Error: ' + err.message);
  }
}

// --- Reports ---
async function loadReports() {
  try {
    const [stats, report] = await Promise.all([
      api('/api/deals/stats'),
      api('/api/export/report')
    ]);
    renderReports(stats, report);
  } catch (err) {
    console.error('Failed to load reports:', err);
  }
}

function renderReports(stats, report) {
  const container = document.getElementById('reports-content');

  const maxStageCount = Math.max(...(stats.by_stage || []).map(s => s.count), 1);
  const maxSectorCount = Math.max(...(stats.by_sector || []).map(s => s.count), 1);

  container.innerHTML = `
    <div class="report-card">
      <h3>Overview</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
        <div><div class="stat-number">${stats.totals.total_deals}</div><div class="stat-label">Total Deals</div></div>
        <div><div class="stat-number">${stats.totals.active_deals}</div><div class="stat-label">Active</div></div>
        <div><div class="stat-number">${stats.totals.closed_deals}</div><div class="stat-label">Closed</div></div>
        <div><div class="stat-number">${stats.totals.passed_deals}</div><div class="stat-label">Passed</div></div>
      </div>
      ${stats.totals.avg_raise ? `<div class="mt-4"><div class="stat-label">Avg Raise</div><div class="stat-number" style="font-size:20px;">${formatMoney(stats.totals.avg_raise)}</div></div>` : ''}
    </div>

    <div class="report-card">
      <h3>Deals by Stage</h3>
      ${(stats.by_stage || []).map(s => `
        <div class="bar-chart-item">
          <span class="bar-label">${STAGE_LABELS[s.stage] || s.stage}</span>
          <div class="bar"><div class="bar-fill" style="width:${(s.count / maxStageCount * 100)}%;background:var(--stage-${s.stage})">${s.count}</div></div>
        </div>
      `).join('') || '<div class="text-muted text-sm">No data</div>'}
    </div>

    <div class="report-card">
      <h3>Deals by Sector</h3>
      ${(stats.by_sector || []).map(s => `
        <div class="bar-chart-item">
          <span class="bar-label">${escapeHtml(s.sector)}</span>
          <div class="bar"><div class="bar-fill" style="width:${(s.count / maxSectorCount * 100)}%">${s.count}</div></div>
        </div>
      `).join('') || '<div class="text-muted text-sm">No data</div>'}
    </div>

    <div class="report-card">
      <h3>Deals by Owner</h3>
      ${(report.by_owner || []).map(o => `
        <div class="bar-chart-item">
          <span class="bar-label">${escapeHtml(o.name)}</span>
          <div class="bar"><div class="bar-fill" style="width:${(o.count / Math.max(...report.by_owner.map(x => x.count), 1) * 100)}%">${o.count}</div></div>
        </div>
      `).join('') || '<div class="text-muted text-sm">No data</div>'}
    </div>

    <div class="report-card" style="grid-column: 1 / -1;">
      <h3>Recent Deals</h3>
      ${(report.recent_deals || []).length === 0 ? '<div class="text-muted text-sm">No deals yet</div>' : `
        <table class="deals-table">
          <thead><tr><th>Company</th><th>Stage</th><th>Sector</th><th>Added</th></tr></thead>
          <tbody>
            ${report.recent_deals.map(d => `
              <tr>
                <td><strong>${escapeHtml(d.company_name)}</strong></td>
                <td><span class="stage-badge stage-${d.stage}">${STAGE_LABELS[d.stage]}</span></td>
                <td>${escapeHtml(d.sector) || '-'}</td>
                <td class="text-muted text-sm">${formatDate(d.created_at)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `}
    </div>
  `;
}

// --- Team ---
async function loadTeam() {
  try {
    users = await api('/api/users');
    renderTeam();
  } catch (err) {
    console.error('Failed to load team:', err);
  }
}

function renderTeam() {
  const container = document.getElementById('team-list');
  if (users.length === 0) {
    container.innerHTML = '<div class="empty-state">No team members yet. Add your first team member above.</div>';
    return;
  }
  container.innerHTML = `<div class="team-grid">${users.map(u => `
    <div class="team-card">
      <div class="team-name">${escapeHtml(u.name)}</div>
      <div class="team-email">${escapeHtml(u.email)}</div>
      <span class="team-role">${escapeHtml(u.role)}</span>
    </div>
  `).join('')}</div>`;
}

document.getElementById('user-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/users', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('user-name').value,
        email: document.getElementById('user-email').value,
        role: document.getElementById('user-role').value
      })
    });
    document.getElementById('user-form').reset();
    loadTeam();
  } catch (err) {
    alert('Error: ' + err.message);
  }
});

// --- Owner Dropdowns ---
async function loadOwnerDropdowns() {
  if (users.length === 0) {
    try { users = await api('/api/users'); } catch(e) {}
  }
  const select = document.getElementById('deal-owner');
  // Keep the first "Unassigned" option
  while (select.options.length > 1) select.remove(1);
  for (const u of users) {
    const opt = document.createElement('option');
    opt.value = u.id;
    opt.textContent = u.name;
    select.appendChild(opt);
  }
}

// --- Export ---
document.getElementById('export-csv-btn').addEventListener('click', () => {
  window.location.href = '/api/export/csv';
});

document.getElementById('export-json-btn').addEventListener('click', () => {
  window.location.href = '/api/export/json';
});

// --- Modal ---
function openModal() {
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});

// --- Search debounce ---
let searchTimeout;
document.getElementById('search-input')?.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => loadDeals(1), 300);
});

document.getElementById('filter-stage')?.addEventListener('change', () => loadDeals(1));
document.getElementById('filter-sector')?.addEventListener('change', () => loadDeals(1));
document.getElementById('filter-owner')?.addEventListener('change', () => loadDeals(1));

// --- Nav click handlers ---
document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    showView(link.dataset.view);
  });
});

// --- Init ---
async function init() {
  try { users = await api('/api/users'); } catch(e) {}
  showView('pipeline');
}

init();
