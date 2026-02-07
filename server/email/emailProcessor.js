const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { saveFile, getMimeType } = require('../services/storageService');
const { extractText } = require('../services/extractionService');
const { classifyDocument } = require('../classification/classifier');

const SUPPORTED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/tiff',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/plain',
  'text/csv',
];

const SUPPORTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.tiff', '.docx', '.doc', '.txt', '.csv'];

/**
 * Process a fetched email message: save attachments, extract text, classify.
 */
async function processEmail(message) {
  const logId = uuidv4();
  const now = new Date().toISOString();

  // Create ingestion log entry
  db.prepare(`
    INSERT INTO ingestion_log (id, email_uid, email_subject, email_sender, email_date, status, attachments_count, created_at)
    VALUES (?, ?, ?, ?, ?, 'processing', ?, ?)
  `).run(logId, message.uid, message.subject, message.from, message.date, message.attachments.length, now);

  const results = [];

  // Filter to supported attachments
  const validAttachments = message.attachments.filter(att => {
    const ext = getExtension(att.filename);
    return SUPPORTED_TYPES.includes(att.contentType) || SUPPORTED_EXTENSIONS.includes(ext);
  });

  if (validAttachments.length === 0) {
    // No valid attachments - check if email body has tax-relevant content
    if (message.text && message.text.length > 50) {
      // Save email body as a text document
      const docId = uuidv4();
      const textBuffer = Buffer.from(message.text, 'utf8');
      const { filename, filePath, size } = saveFile(textBuffer, `email-body-${docId}.txt`);

      const classification = classifyDocument(message.text, message.subject);

      db.prepare(`
        INSERT INTO documents (id, filename, original_name, mime_type, size, file_path, extracted_text, category_slug, confidence, email_sender, email_subject, email_date, email_uid, source, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'email', 'classified', ?, ?)
      `).run(docId, filename, `Email: ${message.subject}`, 'text/plain', size, filePath, message.text,
        classification.category_slug, classification.confidence,
        message.from, message.subject, message.date, message.uid, now, now);

      results.push({ id: docId, category: classification.category_slug });
    }

    db.prepare(`UPDATE ingestion_log SET status = 'success', message = ?, processed_at = ? WHERE id = ?`)
      .run(`Processed ${results.length} items (no file attachments)`, now, logId);

    return results;
  }

  for (const att of validAttachments) {
    try {
      const docId = uuidv4();
      const mimeType = att.contentType || getMimeType(att.filename);

      // Save file
      const { filename, filePath, size } = saveFile(att.content, att.filename);

      // Extract text
      let extractedText = '';
      try {
        extractedText = await extractText(filePath, mimeType);
      } catch (err) {
        console.error(`Text extraction failed for ${att.filename}:`, err.message);
      }

      // Also include email subject and body in classification context
      const classificationText = [extractedText, message.subject, message.text].join('\n');

      // Classify
      const classification = classifyDocument(classificationText, att.filename);

      // Store document
      db.prepare(`
        INSERT INTO documents (id, filename, original_name, mime_type, size, file_path, extracted_text, category_slug, confidence, email_sender, email_subject, email_date, email_uid, source, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'email', 'classified', ?, ?)
      `).run(docId, filename, att.filename, mimeType, size, filePath, extractedText,
        classification.category_slug, classification.confidence,
        message.from, message.subject, message.date, message.uid, now, now);

      results.push({ id: docId, filename: att.filename, category: classification.category_slug, confidence: classification.confidence });
    } catch (err) {
      console.error(`Failed to process attachment ${att.filename}:`, err.message);
    }
  }

  // Update ingestion log
  db.prepare(`UPDATE ingestion_log SET status = 'success', message = ?, attachments_count = ?, processed_at = ? WHERE id = ?`)
    .run(`Processed ${results.length} of ${validAttachments.length} attachments`, validAttachments.length, now, logId);

  return results;
}

function getExtension(filename) {
  if (!filename) return '';
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

module.exports = { processEmail };
