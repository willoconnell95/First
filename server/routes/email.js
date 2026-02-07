const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

const router = express.Router();

// --- Email Connections ---

// GET /api/email/connections - list all email connections
router.get('/connections', (req, res) => {
  const connections = db.prepare('SELECT * FROM email_connections ORDER BY created_at DESC').all();
  res.json(connections);
});

// POST /api/email/connections - request a new email connection (pending approval)
router.post('/connections', (req, res) => {
  const { provider, email_address } = req.body;
  if (!provider || !email_address) {
    return res.status(400).json({ error: 'provider and email_address are required' });
  }

  const validProviders = ['gmail', 'outlook', 'imap'];
  if (!validProviders.includes(provider)) {
    return res.status(400).json({ error: `Invalid provider. Must be one of: ${validProviders.join(', ')}` });
  }

  // Check if connection already exists
  const existing = db.prepare('SELECT * FROM email_connections WHERE email_address = ?').get(email_address);
  if (existing) {
    return res.status(409).json({ error: 'A connection for this email already exists', connection: existing });
  }

  const id = uuidv4();
  db.prepare('INSERT INTO email_connections (id, provider, email_address, status) VALUES (?, ?, ?, ?)')
    .run(id, provider, email_address, 'pending_approval');

  const connection = db.prepare('SELECT * FROM email_connections WHERE id = ?').get(id);
  res.status(201).json(connection);
});

// POST /api/email/connections/:id/approve - approve email access
router.post('/connections/:id/approve', (req, res) => {
  const conn = db.prepare('SELECT * FROM email_connections WHERE id = ?').get(req.params.id);
  if (!conn) return res.status(404).json({ error: 'Connection not found' });

  if (conn.status === 'approved') {
    return res.json({ message: 'Already approved', connection: conn });
  }

  db.prepare('UPDATE email_connections SET status = ?, approved_at = ? WHERE id = ?')
    .run('approved', new Date().toISOString(), req.params.id);

  const updated = db.prepare('SELECT * FROM email_connections WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// POST /api/email/connections/:id/revoke - revoke email access
router.post('/connections/:id/revoke', (req, res) => {
  const conn = db.prepare('SELECT * FROM email_connections WHERE id = ?').get(req.params.id);
  if (!conn) return res.status(404).json({ error: 'Connection not found' });

  db.prepare('UPDATE email_connections SET status = ?, approved_at = NULL WHERE id = ?')
    .run('revoked', req.params.id);

  const updated = db.prepare('SELECT * FROM email_connections WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// DELETE /api/email/connections/:id - remove email connection entirely
router.delete('/connections/:id', (req, res) => {
  // Delete all imports from this connection first
  db.prepare('DELETE FROM email_imports WHERE connection_id = ?').run(req.params.id);
  const result = db.prepare('DELETE FROM email_connections WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Connection not found' });
  res.json({ success: true });
});

// --- Email Imports ---

// POST /api/email/scan - simulate scanning approved email for deal-related content
// In production, this would connect to the actual email provider via OAuth/IMAP.
// Here it creates import records that require user review before being applied.
router.post('/scan', (req, res) => {
  const { connection_id } = req.body;
  if (!connection_id) return res.status(400).json({ error: 'connection_id is required' });

  const conn = db.prepare('SELECT * FROM email_connections WHERE id = ?').get(connection_id);
  if (!conn) return res.status(404).json({ error: 'Connection not found' });

  if (conn.status !== 'approved') {
    return res.status(403).json({
      error: 'Email access has not been approved. You must approve access before scanning.',
      status: conn.status
    });
  }

  // Simulate discovering deal-related emails
  // In production: connect via OAuth/IMAP, scan for pitch decks, deal memos, intros
  const simulatedEmails = [
    {
      subject: 'Intro: Exciting AI Startup - NovaMind',
      sender: 'partner@vcnetwork.com',
      received_at: new Date(Date.now() - 86400000).toISOString(),
      summary: 'Introduction to NovaMind, an AI-powered customer analytics platform. Raising $5M Seed round at $20M pre. Founded by ex-Google ML engineers. Deck attached.',
    },
    {
      subject: 'Re: Follow-up on GreenGrid pitch',
      sender: 'founder@greengrid.io',
      received_at: new Date(Date.now() - 172800000).toISOString(),
      summary: 'Updated pitch deck for GreenGrid (climate-tech, Series A). Revenue run-rate $2M ARR, 3x YoY growth. Seeking $10M at $40M pre-money.',
    },
    {
      subject: 'Deal Memo: HealthBridge Platform',
      sender: 'analyst@vcfund.com',
      received_at: new Date(Date.now() - 259200000).toISOString(),
      summary: 'Internal deal memo for HealthBridge - telehealth infrastructure for rural hospitals. Pre-seed, raising $2M. Strong founding team from Epic Systems.',
    }
  ];

  const imports = [];
  for (const email of simulatedEmails) {
    // Check if this email was already imported (by subject + sender combo)
    const exists = db.prepare('SELECT id FROM email_imports WHERE connection_id = ? AND subject = ? AND sender = ?')
      .get(connection_id, email.subject, email.sender);
    if (exists) continue;

    const id = uuidv4();
    db.prepare(`
      INSERT INTO email_imports (id, connection_id, subject, sender, received_at, summary, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `).run(id, connection_id, email.subject, email.sender, email.received_at, email.summary);

    imports.push(db.prepare('SELECT * FROM email_imports WHERE id = ?').get(id));
  }

  res.json({ scanned: simulatedEmails.length, new_imports: imports.length, imports });
});

// GET /api/email/imports - list email imports with optional status filter
router.get('/imports', (req, res) => {
  const { status, connection_id } = req.query;
  let where = ['1=1'];
  let params = {};

  if (status) { where.push('ei.status = @status'); params.status = status; }
  if (connection_id) { where.push('ei.connection_id = @connection_id'); params.connection_id = connection_id; }

  const imports = db.prepare(`
    SELECT ei.*, ec.email_address, ec.provider
    FROM email_imports ei
    JOIN email_connections ec ON ei.connection_id = ec.id
    WHERE ${where.join(' AND ')}
    ORDER BY ei.received_at DESC
  `).all(params);

  res.json(imports);
});

// POST /api/email/imports/:id/approve - approve an import and create/update a deal
router.post('/imports/:id/approve', (req, res) => {
  const imp = db.prepare('SELECT * FROM email_imports WHERE id = ?').get(req.params.id);
  if (!imp) return res.status(404).json({ error: 'Import not found' });

  if (imp.status === 'approved') {
    return res.json({ message: 'Already approved', import: imp });
  }

  const { deal_id, company_name, sector, deal_stage, raise_amount, valuation } = req.body;
  const now = new Date().toISOString();

  let targetDealId = deal_id;

  if (deal_id) {
    // Add as note to existing deal
    const noteId = uuidv4();
    db.prepare('INSERT INTO notes (id, deal_id, content) VALUES (?, ?, ?)')
      .run(noteId, deal_id, `[Email Import] ${imp.subject}\nFrom: ${imp.sender}\n\n${imp.summary}`);
    db.prepare('UPDATE deals SET updated_at = ? WHERE id = ?').run(now, deal_id);
  } else if (company_name) {
    // Create new deal from email
    targetDealId = uuidv4();
    db.prepare(`
      INSERT INTO deals (id, company_name, one_liner, sector, deal_stage, source, stage, created_at, updated_at, raise_amount, valuation)
      VALUES (?, ?, ?, ?, ?, ?, 'sourced', ?, ?, ?, ?)
    `).run(
      targetDealId, company_name, imp.summary,
      sector || null, deal_stage || null,
      `Email from ${imp.sender}`, now, now,
      raise_amount || null, valuation || null
    );

    // Add the email as first note
    const noteId = uuidv4();
    db.prepare('INSERT INTO notes (id, deal_id, content) VALUES (?, ?, ?)')
      .run(noteId, targetDealId, `[Email Import] ${imp.subject}\nFrom: ${imp.sender}\n\n${imp.summary}`);
  }

  db.prepare('UPDATE email_imports SET status = ?, deal_id = ?, reviewed_at = ? WHERE id = ?')
    .run('approved', targetDealId || null, now, req.params.id);

  const updated = db.prepare('SELECT * FROM email_imports WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// POST /api/email/imports/:id/reject - reject an import
router.post('/imports/:id/reject', (req, res) => {
  const imp = db.prepare('SELECT * FROM email_imports WHERE id = ?').get(req.params.id);
  if (!imp) return res.status(404).json({ error: 'Import not found' });

  db.prepare('UPDATE email_imports SET status = ?, reviewed_at = ? WHERE id = ?')
    .run('rejected', new Date().toISOString(), req.params.id);

  const updated = db.prepare('SELECT * FROM email_imports WHERE id = ?').get(req.params.id);
  res.json(updated);
});

module.exports = router;
