const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

// Valid field names that support configurable dropdowns
const CONFIGURABLE_FIELDS = ['stage', 'deal_stage', 'sector', 'source', 'status'];

// GET /api/settings/dropdowns - get all dropdown options grouped by field
router.get('/dropdowns', (req, res) => {
  const options = db.prepare('SELECT * FROM dropdown_options ORDER BY field, sort_order, label').all();
  const grouped = {};
  for (const field of CONFIGURABLE_FIELDS) {
    grouped[field] = [];
  }
  for (const opt of options) {
    if (!grouped[opt.field]) grouped[opt.field] = [];
    grouped[opt.field].push(opt);
  }
  res.json(grouped);
});

// GET /api/settings/dropdowns/:field - get options for a specific field
router.get('/dropdowns/:field', (req, res) => {
  const { field } = req.params;
  if (!CONFIGURABLE_FIELDS.includes(field)) {
    return res.status(400).json({ error: `Invalid field. Must be one of: ${CONFIGURABLE_FIELDS.join(', ')}` });
  }
  const options = db.prepare('SELECT * FROM dropdown_options WHERE field = ? ORDER BY sort_order, label').all(field);
  res.json(options);
});

// POST /api/settings/dropdowns - add a new dropdown option
router.post('/dropdowns', (req, res) => {
  const { field, value, label } = req.body;
  if (!field || !value || !label) {
    return res.status(400).json({ error: 'field, value, and label are required' });
  }
  if (!CONFIGURABLE_FIELDS.includes(field)) {
    return res.status(400).json({ error: `Invalid field. Must be one of: ${CONFIGURABLE_FIELDS.join(', ')}` });
  }

  const maxOrder = db.prepare('SELECT MAX(sort_order) as max_order FROM dropdown_options WHERE field = ?').get(field);
  const sort_order = (maxOrder?.max_order || 0) + 1;
  const id = uuidv4();

  try {
    db.prepare('INSERT INTO dropdown_options (id, field, value, label, sort_order) VALUES (?, ?, ?, ?, ?)')
      .run(id, field, value.toLowerCase().replace(/\s+/g, '_'), label, sort_order);
  } catch (err) {
    if (String(err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'An option with that value already exists for this field' });
    }
    throw err;
  }

  const option = db.prepare('SELECT * FROM dropdown_options WHERE id = ?').get(id);
  res.status(201).json(option);
});

// PUT /api/settings/dropdowns/:id - update a dropdown option
router.put('/dropdowns/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM dropdown_options WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Option not found' });

  const { label, sort_order } = req.body;
  db.prepare('UPDATE dropdown_options SET label = ?, sort_order = ? WHERE id = ?')
    .run(label ?? existing.label, sort_order ?? existing.sort_order, req.params.id);

  const option = db.prepare('SELECT * FROM dropdown_options WHERE id = ?').get(req.params.id);
  res.json(option);
});

// DELETE /api/settings/dropdowns/:id - delete a dropdown option
router.delete('/dropdowns/:id', (req, res) => {
  const result = db.prepare('DELETE FROM dropdown_options WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Option not found' });
  res.json({ success: true });
});

// PUT /api/settings/dropdowns/:field/reorder - reorder options for a field
router.put('/dropdowns/:field/reorder', (req, res) => {
  const { field } = req.params;
  const { order } = req.body; // array of option IDs in desired order
  if (!Array.isArray(order)) return res.status(400).json({ error: 'order must be an array of IDs' });

  for (let i = 0; i < order.length; i++) {
    db.prepare('UPDATE dropdown_options SET sort_order = ? WHERE id = ? AND field = ?')
      .run(i + 1, order[i], field);
  }
  const options = db.prepare('SELECT * FROM dropdown_options WHERE field = ? ORDER BY sort_order, label').all(field);
  res.json(options);
});

module.exports = router;
