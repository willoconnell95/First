const db = require('../db/database');
const EmailService = require('../email/emailService');
const { processEmail } = require('../email/emailProcessor');

/**
 * List ingestion log entries.
 */
function listIngestionLogs(req, res) {
  const { status, page = 1, per_page = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(per_page);
  const limit = parseInt(per_page);

  let whereClause = '';
  let params = [];

  if (status) {
    whereClause = 'WHERE status = ?';
    params.push(status);
  }

  const total = db.prepare(`SELECT COUNT(*) as count FROM ingestion_log ${whereClause}`).get(...params);
  const logs = db.prepare(`
    SELECT * FROM ingestion_log ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  res.json({
    logs,
    total: total ? total.count : 0,
    page: parseInt(page),
    per_page: limit
  });
}

/**
 * Get email service status.
 */
function getEmailStatus(req, res) {
  const emailService = new EmailService(process.env);
  const lastLog = db.prepare('SELECT * FROM ingestion_log ORDER BY created_at DESC LIMIT 1').get();

  res.json({
    enabled: emailService.isEnabled(),
    configured: !!(process.env.IMAP_HOST && process.env.IMAP_USER),
    last_check: lastLog ? lastLog.created_at : null,
    last_status: lastLog ? lastLog.status : null,
    poll_interval: process.env.EMAIL_POLL_MINUTES || '5'
  });
}

/**
 * Trigger a manual email check.
 */
async function triggerEmailCheck(req, res) {
  const emailService = new EmailService(process.env);

  if (!emailService.isEnabled()) {
    return res.status(400).json({
      error: 'Email service not configured. Set IMAP_HOST, IMAP_USER, and IMAP_PASSWORD in .env'
    });
  }

  try {
    const messages = await emailService.fetchNewMessages();
    const results = [];

    for (const msg of messages) {
      const processed = await processEmail(msg);
      results.push({
        uid: msg.uid,
        subject: msg.subject,
        from: msg.from,
        documents: processed
      });
    }

    res.json({
      messages_found: messages.length,
      documents_created: results.reduce((sum, r) => sum + r.documents.length, 0),
      results
    });
  } catch (err) {
    console.error('Manual email check failed:', err);
    res.status(500).json({ error: 'Email check failed: ' + err.message });
  }
}

module.exports = { listIngestionLogs, getEmailStatus, triggerEmailCheck };
