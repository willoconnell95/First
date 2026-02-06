const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.pptx', '.ppt', '.key', '.png', '.jpg', '.jpeg'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${ext} not allowed. Allowed: ${allowed.join(', ')}`));
    }
  }
});

// GET /api/pitch-decks?deal_id=...
router.get('/', (req, res) => {
  const { deal_id } = req.query;
  if (!deal_id) return res.status(400).json({ error: 'deal_id is required' });
  const decks = db.prepare('SELECT * FROM pitch_decks WHERE deal_id = ? ORDER BY uploaded_at DESC').all(deal_id);
  res.json(decks);
});

// POST /api/pitch-decks
router.post('/', upload.single('file'), (req, res) => {
  const { deal_id } = req.body;
  if (!deal_id) return res.status(400).json({ error: 'deal_id is required' });
  if (!req.file) return res.status(400).json({ error: 'file is required' });

  const deal = db.prepare('SELECT id FROM deals WHERE id = ?').get(deal_id);
  if (!deal) return res.status(404).json({ error: 'Deal not found' });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO pitch_decks (id, deal_id, filename, original_name, mime_type, size)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, deal_id, req.file.filename, req.file.originalname, req.file.mimetype, req.file.size);

  const deck = db.prepare('SELECT * FROM pitch_decks WHERE id = ?').get(id);
  res.status(201).json(deck);
});

// GET /api/pitch-decks/:id/download
router.get('/:id/download', (req, res) => {
  const deck = db.prepare('SELECT * FROM pitch_decks WHERE id = ?').get(req.params.id);
  if (!deck) return res.status(404).json({ error: 'Pitch deck not found' });

  const filePath = path.join(UPLOAD_DIR, deck.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found on disk' });

  res.download(filePath, deck.original_name);
});

// DELETE /api/pitch-decks/:id
router.delete('/:id', (req, res) => {
  const deck = db.prepare('SELECT * FROM pitch_decks WHERE id = ?').get(req.params.id);
  if (!deck) return res.status(404).json({ error: 'Pitch deck not found' });

  // Remove file from disk
  const filePath = path.join(UPLOAD_DIR, deck.filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  db.prepare('DELETE FROM pitch_decks WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
