const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');

async function start() {
  // Initialize sql.js database (async WASM load)
  await db.init();

  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(cors());
  app.use(express.json());

  // Serve static frontend
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Serve uploaded files
  app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

  // API routes
  app.use('/api/deals', require('./routes/deals'));
  app.use('/api/founders', require('./routes/founders'));
  app.use('/api/notes', require('./routes/notes'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/pitch-decks', require('./routes/pitchdecks'));
  app.use('/api/export', require('./routes/export'));
  app.use('/api/settings', require('./routes/settings'));
  app.use('/api/email', require('./routes/email'));

  // Tags endpoint
  app.get('/api/tags', (req, res) => {
    const tags = db.prepare('SELECT t.*, COUNT(dt.deal_id) as deal_count FROM tags t LEFT JOIN deal_tags dt ON t.id = dt.tag_id GROUP BY t.id ORDER BY t.name').all();
    res.json(tags);
  });

  // SPA fallback
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
  });

  // Error handler
  app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  app.listen(PORT, () => {
    console.log(`VC Deal Flow server running on http://localhost:${PORT}`);
  });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
