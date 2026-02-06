const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

// GET /api/founders?deal_id=...
router.get('/', (req, res) => {
  const { deal_id } = req.query;
  if (deal_id) {
    const founders = db.prepare('SELECT * FROM founders WHERE deal_id = ? ORDER BY created_at').all(deal_id);
    return res.json(founders);
  }
  const founders = db.prepare('SELECT f.*, d.company_name FROM founders f JOIN deals d ON f.deal_id = d.id ORDER BY f.created_at DESC').all();
  res.json(founders);
});

// GET /api/founders/:id
router.get('/:id', (req, res) => {
  const founder = db.prepare('SELECT f.*, d.company_name FROM founders f JOIN deals d ON f.deal_id = d.id WHERE f.id = ?').get(req.params.id);
  if (!founder) return res.status(404).json({ error: 'Founder not found' });
  res.json(founder);
});

// POST /api/founders
router.post('/', (req, res) => {
  const { deal_id, name, email, phone, linkedin, title, bio } = req.body;
  if (!deal_id || !name) return res.status(400).json({ error: 'deal_id and name are required' });

  const deal = db.prepare('SELECT id FROM deals WHERE id = ?').get(deal_id);
  if (!deal) return res.status(404).json({ error: 'Deal not found' });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO founders (id, deal_id, name, email, phone, linkedin, title, bio)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, deal_id, name, email || null, phone || null, linkedin || null, title || null, bio || null);

  const founder = db.prepare('SELECT * FROM founders WHERE id = ?').get(id);
  res.status(201).json(founder);
});

// PUT /api/founders/:id
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM founders WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Founder not found' });

  const { name, email, phone, linkedin, title, bio } = req.body;

  db.prepare(`
    UPDATE founders SET name = ?, email = ?, phone = ?, linkedin = ?, title = ?, bio = ?
    WHERE id = ?
  `).run(
    name ?? existing.name, email ?? existing.email, phone ?? existing.phone,
    linkedin ?? existing.linkedin, title ?? existing.title, bio ?? existing.bio,
    req.params.id
  );

  const founder = db.prepare('SELECT * FROM founders WHERE id = ?').get(req.params.id);
  res.json(founder);
});

// DELETE /api/founders/:id
router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM founders WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Founder not found' });
  res.json({ success: true });
});

module.exports = router;
