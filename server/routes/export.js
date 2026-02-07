const express = require('express');
const db = require('../db');

const router = express.Router();

// GET /api/export/csv - export deals as CSV
router.get('/csv', (req, res) => {
  const { stage, sector, owner_id, status } = req.query;

  let where = ['1=1'];
  let params = {};

  if (stage) { where.push('d.stage = @stage'); params.stage = stage; }
  if (sector) { where.push('d.sector = @sector'); params.sector = sector; }
  if (owner_id) { where.push('d.owner_id = @owner_id'); params.owner_id = owner_id; }
  if (status) { where.push('d.status = @status'); params.status = status; }

  const deals = db.prepare(`
    SELECT d.*, u.name as owner_name
    FROM deals d
    LEFT JOIN users u ON d.owner_id = u.id
    WHERE ${where.join(' AND ')}
    ORDER BY d.updated_at DESC
  `).all(params);

  const founderStmt = db.prepare("SELECT GROUP_CONCAT(name, '; ') as names FROM founders WHERE deal_id = ?");
  const tagStmt = db.prepare("SELECT GROUP_CONCAT(t.name, '; ') as names FROM deal_tags dt JOIN tags t ON dt.tag_id = t.id WHERE dt.deal_id = ?");
  const noteCountStmt = db.prepare('SELECT COUNT(*) as count FROM notes WHERE deal_id = ?');

  const headers = ['Company', 'One-Liner', 'Sector', 'Pipeline Stage', 'Deal Stage', 'Source', 'Website', 'Raise Amount', 'Valuation', 'Owner', 'Founders', 'Tags', 'Notes Count', 'Status', 'Created', 'Updated'];

  const escapeCSV = (val) => {
    if (val == null) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = deals.map(d => {
    const founders = founderStmt.get(d.id);
    const tags = tagStmt.get(d.id);
    const noteCount = noteCountStmt.get(d.id);

    return [
      d.company_name, d.one_liner, d.sector, d.stage, d.deal_stage, d.source, d.website,
      d.raise_amount, d.valuation, d.owner_name,
      founders?.names, tags?.names, noteCount.count,
      d.status, d.created_at, d.updated_at
    ].map(escapeCSV).join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="deal-flow-export.csv"');
  res.send(csv);
});

// GET /api/export/json - export deals as JSON
router.get('/json', (req, res) => {
  const deals = db.prepare(`
    SELECT d.*, u.name as owner_name
    FROM deals d
    LEFT JOIN users u ON d.owner_id = u.id
    ORDER BY d.updated_at DESC
  `).all();

  const founderStmt = db.prepare('SELECT * FROM founders WHERE deal_id = ?');
  const noteStmt = db.prepare('SELECT * FROM notes WHERE deal_id = ? ORDER BY created_at DESC');
  const tagStmt = db.prepare('SELECT t.name FROM deal_tags dt JOIN tags t ON dt.tag_id = t.id WHERE dt.deal_id = ?');

  for (const deal of deals) {
    deal.founders = founderStmt.all(deal.id);
    deal.notes = noteStmt.all(deal.id);
    deal.tags = tagStmt.all(deal.id).map(r => r.name);
  }

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="deal-flow-export.json"');
  res.json({ exported_at: new Date().toISOString(), total: deals.length, deals });
});

// GET /api/export/report - summary report
router.get('/report', (req, res) => {
  const byStage = db.prepare(`
    SELECT stage, COUNT(*) as count, AVG(raise_amount) as avg_raise, SUM(raise_amount) as total_raise
    FROM deals WHERE status = 'active' GROUP BY stage
  `).all();

  const bySector = db.prepare(`
    SELECT sector, COUNT(*) as count
    FROM deals WHERE status = 'active' AND sector IS NOT NULL GROUP BY sector ORDER BY count DESC
  `).all();

  const byDealStage = db.prepare(`
    SELECT deal_stage, COUNT(*) as count, AVG(raise_amount) as avg_raise
    FROM deals WHERE status = 'active' AND deal_stage IS NOT NULL GROUP BY deal_stage ORDER BY count DESC
  `).all();

  const byOwner = db.prepare(`
    SELECT u.name, COUNT(*) as count
    FROM deals d JOIN users u ON d.owner_id = u.id
    WHERE d.status = 'active' GROUP BY d.owner_id ORDER BY count DESC
  `).all();

  const recentDeals = db.prepare(`
    SELECT company_name, stage, deal_stage, sector, created_at
    FROM deals WHERE status = 'active' ORDER BY created_at DESC LIMIT 10
  `).all();

  const totals = db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
      SUM(CASE WHEN stage = 'closed' THEN 1 ELSE 0 END) as closed,
      SUM(CASE WHEN stage = 'passed' THEN 1 ELSE 0 END) as passed
    FROM deals
  `).get();

  res.json({
    generated_at: new Date().toISOString(),
    totals,
    by_stage: byStage,
    by_deal_stage: byDealStage,
    by_sector: bySector,
    by_owner: byOwner,
    recent_deals: recentDeals
  });
});

module.exports = router;
