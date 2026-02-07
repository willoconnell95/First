const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

// Load valid options dynamically from settings
function getValidOptions(field) {
  return db.prepare('SELECT value FROM dropdown_options WHERE field = ? ORDER BY sort_order').all(field).map(r => r.value);
}

function validateField(field, value) {
  if (!value) return true;
  const options = getValidOptions(field);
  if (options.length === 0) return true; // no options configured = allow anything
  return options.includes(value);
}

// GET /api/deals - list deals with filtering, search, pagination
router.get('/', (req, res) => {
  const { stage, deal_stage, sector, owner_id, status, search, tag, sort_by, sort_dir, page, per_page } = req.query;

  let where = ['1=1'];
  let params = {};

  if (stage) {
    where.push('d.stage = @stage');
    params.stage = stage;
  }
  if (deal_stage) {
    where.push('d.deal_stage = @deal_stage');
    params.deal_stage = deal_stage;
  }
  if (sector) {
    where.push('d.sector = @sector');
    params.sector = sector;
  }
  if (owner_id) {
    where.push('d.owner_id = @owner_id');
    params.owner_id = owner_id;
  }
  if (status) {
    where.push('d.status = @status');
    params.status = status;
  } else {
    where.push("d.status = 'active'");
  }
  if (search) {
    where.push("(d.company_name LIKE @search OR d.one_liner LIKE @search OR d.sector LIKE @search)");
    params.search = `%${search}%`;
  }
  if (tag) {
    where.push("d.id IN (SELECT dt.deal_id FROM deal_tags dt JOIN tags t ON dt.tag_id = t.id WHERE t.name = @tag)");
    params.tag = tag;
  }

  const allowedSorts = ['company_name', 'created_at', 'updated_at', 'raise_amount', 'valuation', 'stage', 'deal_stage'];
  const orderCol = allowedSorts.includes(sort_by) ? sort_by : 'updated_at';
  const orderDir = sort_dir === 'asc' ? 'ASC' : 'DESC';

  const limit = Math.min(parseInt(per_page) || 50, 200);
  const offset = ((parseInt(page) || 1) - 1) * limit;

  const countStmt = db.prepare(`SELECT COUNT(*) as total FROM deals d WHERE ${where.join(' AND ')}`);
  const total = countStmt.get(params).total;

  const stmt = db.prepare(`
    SELECT d.*, u.name as owner_name
    FROM deals d
    LEFT JOIN users u ON d.owner_id = u.id
    WHERE ${where.join(' AND ')}
    ORDER BY d.${orderCol} ${orderDir}
    LIMIT @limit OFFSET @offset
  `);

  const deals = stmt.all({ ...params, limit, offset });

  // Attach tags to each deal
  const tagStmt = db.prepare(`
    SELECT t.name FROM deal_tags dt JOIN tags t ON dt.tag_id = t.id WHERE dt.deal_id = ?
  `);
  for (const deal of deals) {
    deal.tags = tagStmt.all(deal.id).map(r => r.name);
  }

  res.json({ deals, total, page: parseInt(page) || 1, per_page: limit });
});

// GET /api/deals/pipeline - deals grouped by stage
router.get('/pipeline', (req, res) => {
  const stages = getValidOptions('stage');
  const pipeline = {};
  for (const stage of stages) {
    pipeline[stage] = [];
  }

  const deals = db.prepare(`
    SELECT d.*, u.name as owner_name
    FROM deals d
    LEFT JOIN users u ON d.owner_id = u.id
    WHERE d.status = 'active'
    ORDER BY d.updated_at DESC
  `).all();

  const tagStmt = db.prepare(`
    SELECT t.name FROM deal_tags dt JOIN tags t ON dt.tag_id = t.id WHERE dt.deal_id = ?
  `);

  for (const deal of deals) {
    deal.tags = tagStmt.all(deal.id).map(r => r.name);
    if (pipeline[deal.stage]) {
      pipeline[deal.stage].push(deal);
    }
  }

  res.json({ pipeline, stages });
});

// GET /api/deals/stats - summary statistics
router.get('/stats', (req, res) => {
  const byStage = db.prepare(`
    SELECT stage, COUNT(*) as count FROM deals WHERE status = 'active' GROUP BY stage
  `).all();

  const bySector = db.prepare(`
    SELECT sector, COUNT(*) as count FROM deals WHERE status = 'active' AND sector IS NOT NULL GROUP BY sector ORDER BY count DESC
  `).all();

  const byDealStage = db.prepare(`
    SELECT deal_stage, COUNT(*) as count FROM deals WHERE status = 'active' AND deal_stage IS NOT NULL GROUP BY deal_stage ORDER BY count DESC
  `).all();

  const totals = db.prepare(`
    SELECT
      COUNT(*) as total_deals,
      SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_deals,
      SUM(CASE WHEN stage = 'closed' THEN 1 ELSE 0 END) as closed_deals,
      SUM(CASE WHEN stage = 'passed' THEN 1 ELSE 0 END) as passed_deals,
      AVG(raise_amount) as avg_raise,
      SUM(raise_amount) as total_raise
    FROM deals
  `).get();

  res.json({ by_stage: byStage, by_deal_stage: byDealStage, by_sector: bySector, totals });
});

// GET /api/deals/:id - single deal with all related data
router.get('/:id', (req, res) => {
  const deal = db.prepare(`
    SELECT d.*, u.name as owner_name, u.email as owner_email
    FROM deals d
    LEFT JOIN users u ON d.owner_id = u.id
    WHERE d.id = ?
  `).get(req.params.id);

  if (!deal) return res.status(404).json({ error: 'Deal not found' });

  deal.founders = db.prepare('SELECT * FROM founders WHERE deal_id = ? ORDER BY created_at').all(deal.id);
  deal.notes = db.prepare(`
    SELECT n.*, u.name as author_name
    FROM notes n
    LEFT JOIN users u ON n.author_id = u.id
    WHERE n.deal_id = ?
    ORDER BY n.created_at DESC
  `).all(deal.id);
  deal.pitch_decks = db.prepare('SELECT * FROM pitch_decks WHERE deal_id = ? ORDER BY uploaded_at DESC').all(deal.id);
  deal.tags = db.prepare('SELECT t.* FROM deal_tags dt JOIN tags t ON dt.tag_id = t.id WHERE dt.deal_id = ?').all(deal.id).map(r => r.name);

  res.json(deal);
});

// POST /api/deals - create a deal
router.post('/', (req, res) => {
  const { company_name, one_liner, sector, stage, deal_stage, source, website, raise_amount, valuation, owner_id, tags } = req.body;

  if (!company_name) return res.status(400).json({ error: 'company_name is required' });
  if (!validateField('stage', stage)) {
    return res.status(400).json({ error: `Invalid stage. Check Settings for valid options.` });
  }
  if (!validateField('deal_stage', deal_stage)) {
    return res.status(400).json({ error: `Invalid deal_stage. Check Settings for valid options.` });
  }

  const id = uuidv4();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO deals (id, company_name, one_liner, sector, stage, deal_stage, source, website, raise_amount, valuation, owner_id, created_at, updated_at)
    VALUES (@id, @company_name, @one_liner, @sector, @stage, @deal_stage, @source, @website, @raise_amount, @valuation, @owner_id, @now, @now)
  `).run({
    id, company_name, one_liner: one_liner || null, sector: sector || null,
    stage: stage || 'sourced', deal_stage: deal_stage || null,
    source: source || null, website: website || null,
    raise_amount: raise_amount || null, valuation: valuation || null,
    owner_id: owner_id || null, now
  });

  // Handle tags
  if (tags && Array.isArray(tags)) {
    for (const tagName of tags) {
      const trimmed = tagName.trim().toLowerCase();
      if (!trimmed) continue;
      db.prepare('INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)').run(uuidv4(), trimmed);
      const tag = db.prepare('SELECT id FROM tags WHERE name = ?').get(trimmed);
      db.prepare('INSERT OR IGNORE INTO deal_tags (deal_id, tag_id) VALUES (?, ?)').run(id, tag.id);
    }
  }

  const deal = db.prepare('SELECT * FROM deals WHERE id = ?').get(id);
  res.status(201).json(deal);
});

// PUT /api/deals/:id - update a deal
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM deals WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Deal not found' });

  const { company_name, one_liner, sector, stage, deal_stage, source, website, raise_amount, valuation, owner_id, status, tags } = req.body;

  if (!validateField('stage', stage)) {
    return res.status(400).json({ error: `Invalid stage. Check Settings for valid options.` });
  }
  if (!validateField('deal_stage', deal_stage)) {
    return res.status(400).json({ error: `Invalid deal_stage. Check Settings for valid options.` });
  }

  db.prepare(`
    UPDATE deals SET
      company_name = @company_name, one_liner = @one_liner, sector = @sector,
      stage = @stage, deal_stage = @deal_stage, source = @source, website = @website,
      raise_amount = @raise_amount, valuation = @valuation,
      owner_id = @owner_id, status = @status, updated_at = @now
    WHERE id = @id
  `).run({
    id: req.params.id,
    company_name: company_name ?? existing.company_name,
    one_liner: one_liner ?? existing.one_liner,
    sector: sector ?? existing.sector,
    stage: stage ?? existing.stage,
    deal_stage: deal_stage ?? existing.deal_stage,
    source: source ?? existing.source,
    website: website ?? existing.website,
    raise_amount: raise_amount ?? existing.raise_amount,
    valuation: valuation ?? existing.valuation,
    owner_id: owner_id ?? existing.owner_id,
    status: status ?? existing.status,
    now: new Date().toISOString()
  });

  // Handle tags if provided
  if (tags && Array.isArray(tags)) {
    db.prepare('DELETE FROM deal_tags WHERE deal_id = ?').run(req.params.id);
    for (const tagName of tags) {
      const trimmed = tagName.trim().toLowerCase();
      if (!trimmed) continue;
      db.prepare('INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)').run(uuidv4(), trimmed);
      const tag = db.prepare('SELECT id FROM tags WHERE name = ?').get(trimmed);
      db.prepare('INSERT OR IGNORE INTO deal_tags (deal_id, tag_id) VALUES (?, ?)').run(req.params.id, tag.id);
    }
  }

  const deal = db.prepare('SELECT * FROM deals WHERE id = ?').get(req.params.id);
  res.json(deal);
});

// PATCH /api/deals/:id/stage - move deal to a new stage
router.patch('/:id/stage', (req, res) => {
  const { stage } = req.body;
  if (!stage || !validateField('stage', stage)) {
    return res.status(400).json({ error: `Invalid stage. Check Settings for valid options.` });
  }

  const result = db.prepare('UPDATE deals SET stage = ?, updated_at = ? WHERE id = ?')
    .run(stage, new Date().toISOString(), req.params.id);

  if (result.changes === 0) return res.status(404).json({ error: 'Deal not found' });

  const deal = db.prepare('SELECT * FROM deals WHERE id = ?').get(req.params.id);
  res.json(deal);
});

// DELETE /api/deals/:id
router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM deals WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Deal not found' });
  res.json({ success: true });
});

module.exports = router;
