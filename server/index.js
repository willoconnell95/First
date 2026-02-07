require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');
const { initializeSchema } = require('./db/schema');
const EmailService = require('./email/emailService');
const { processEmail } = require('./email/emailProcessor');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve frontend
app.use(express.static(path.join(__dirname, '../client/public')));
app.use('/src', express.static(path.join(__dirname, '../client/src')));

// API routes
app.use('/api/documents', require('./routes/documents'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/ingestion', require('./routes/ingestion'));

// Catch-all for SPA
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../client/public/index.html'));
  }
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  // Initialize database
  await initializeSchema();
  console.log('Database initialized.');

  // Start email polling if configured
  const emailService = new EmailService(process.env);
  if (emailService.isEnabled()) {
    const interval = process.env.EMAIL_POLL_MINUTES || '5';
    console.log(`Email polling enabled. Checking every ${interval} minutes.`);
    console.log(`Connected to: ${process.env.IMAP_USER}@${process.env.IMAP_HOST}`);

    cron.schedule(`*/${interval} * * * *`, async () => {
      console.log(`[${new Date().toISOString()}] Checking email...`);
      try {
        const messages = await emailService.fetchNewMessages();
        if (messages.length > 0) {
          console.log(`Found ${messages.length} new messages.`);
          for (const msg of messages) {
            console.log(`  Processing: "${msg.subject}" from ${msg.from} (${msg.attachments.length} attachments)`);
            const results = await processEmail(msg);
            console.log(`  -> Created ${results.length} documents.`);
          }
        }
      } catch (err) {
        console.error('Email poll error:', err.message);
      }
    });

    // Initial check on startup
    setTimeout(async () => {
      try {
        console.log('Running initial email check...');
        const messages = await emailService.fetchNewMessages();
        if (messages.length > 0) {
          console.log(`Initial check found ${messages.length} new messages.`);
          for (const msg of messages) {
            await processEmail(msg);
          }
        } else {
          console.log('No new messages.');
        }
      } catch (err) {
        console.error('Initial email check failed:', err.message);
      }
    }, 2000);
  } else {
    console.log('Email polling disabled. Configure IMAP settings in .env to enable.');
  }

  app.listen(PORT, () => {
    console.log(`Tax Document Manager running at http://localhost:${PORT}`);
  });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
