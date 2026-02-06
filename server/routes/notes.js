const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

// GET /api/notes?deal_id=...
router.get('/', (req, res) => {
  const { deal_id } = req.query;
  if (!deal_id) return res.status(400).json({ error: 'deal_id query parameter is required' });

  const notes = db.prepare(`
    SELECT n.*, u.name as author_name
    FROM notes n
    LEFT JOIN users u ON n.author_id = u.id
    WHERE n.deal_id = ?
    ORDER BY n.created_at DESC
  `).all(deal_id);

  res.json(notes);
});

// POST /api/notes
router.post('/', (req, res) => {
  const { deal_id, author_id, content } = req.body;
  if (!deal_id || !content) return res.status(400).json({ error: 'deal_id and content are required' });

  const deal = db.prepare('SELECT id FROM deals WHERE id = ?').get(deal_id);
  if (!deal) return res.status(404).json({ error: 'Deal not found' });

  const id = uuidv4();
  db.prepare('INSERT INTO notes (id, deal_id, author_id, content) VALUES (?, ?, ?, ?)')
    .run(id, deal_id, author_id || null, content);

  const note = db.prepare(`
    SELECT n.*, u.name as author_name
    FROM notes n LEFT JOIN users u ON n.author_id = u.id
    WHERE n.id = ?
  `).get(id);

  res.status(201).json(note);
});

// PUT /api/notes/:id
router.put('/:id', (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'content is required' });

  const result = db.prepare('UPDATE notes SET content = ? WHERE id = ?').run(content, req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Note not found' });

  const note = db.prepare(`
    SELECT n.*, u.name as author_name
    FROM notes n LEFT JOIN users u ON n.author_id = u.id
    WHERE n.id = ?
  `).get(req.params.id);

  res.json(note);
});

// DELETE /api/notes/:id
router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM notes WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Note not found' });
  res.json({ success: true });
});

module.exports = router;
