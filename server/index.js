const express = require('express');
const cors = require('cors');
const path = require('path');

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

// Tags endpoint
const db = require('./db');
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
