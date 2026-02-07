const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { saveFile, getFilePath, deleteFile, getMimeType } = require('../services/storageService');
const { extractText } = require('../services/extractionService');
const { classifyDocument } = require('../classification/classifier');

/**
 * List documents with optional filters.
 */
function listDocuments(req, res) {
  const { category, status, source, search, page = 1, per_page = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(per_page);
  const limit = parseInt(per_page);

  let where = [];
  let params = [];

  if (category) {
    where.push('d.category_slug = ?');
    params.push(category);
  }
  if (status) {
    where.push('d.status = ?');
    params.push(status);
  }
  if (source) {
    where.push('d.source = ?');
    params.push(source);
  }
  if (search) {
    where.push('(d.original_name LIKE ? OR d.extracted_text LIKE ? OR d.email_subject LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const countRow = db.prepare(`SELECT COUNT(*) as total FROM documents d ${whereClause}`).get(...params);
  const total = countRow ? countRow.total : 0;

  const documents = db.prepare(`
    SELECT d.*, c.name as category_name, c.parent_category
    FROM documents d
    LEFT JOIN categories c ON d.category_slug = c.slug
    ${whereClause}
    ORDER BY d.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  res.json({
    documents,
    total,
    page: parseInt(page),
    per_page: limit,
    total_pages: Math.ceil(total / limit)
  });
}

/**
 * Get a single document by ID.
 */
function getDocument(req, res) {
  const doc = db.prepare(`
    SELECT d.*, c.name as category_name, c.parent_category
    FROM documents d
    LEFT JOIN categories c ON d.category_slug = c.slug
    WHERE d.id = ?
  `).get(req.params.id);

  if (!doc) return res.status(404).json({ error: 'Document not found' });
  res.json(doc);
}

/**
 * Upload a document manually.
 */
async function uploadDocument(req, res) {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  try {
    const id = uuidv4();
    const now = new Date().toISOString();
    const mimeType = req.file.mimetype || getMimeType(req.file.originalname);

    // Save the file
    const { filename, filePath, size } = saveFile(req.file.buffer, req.file.originalname);

    // Extract text
    let extractedText = '';
    try {
      extractedText = await extractText(filePath, mimeType);
    } catch (err) {
      console.error('Text extraction error:', err.message);
    }

    // Classify
    const classification = classifyDocument(extractedText, req.file.originalname);

    // Allow manual category override
    const categorySlug = req.body.category || classification.category_slug;
    const confidence = req.body.category ? 1.0 : classification.confidence;

    db.prepare(`
      INSERT INTO documents (id, filename, original_name, mime_type, size, file_path, extracted_text, category_slug, confidence, source, status, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'upload', 'classified', ?, ?, ?)
    `).run(id, filename, req.file.originalname, mimeType, size, filePath, extractedText,
      categorySlug, confidence, req.body.notes || null, now, now);

    const doc = db.prepare(`
      SELECT d.*, c.name as category_name FROM documents d
      LEFT JOIN categories c ON d.category_slug = c.slug
      WHERE d.id = ?
    `).get(id);

    res.status(201).json(doc);
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Upload failed: ' + err.message });
  }
}

/**
 * Reclassify a document to a different category.
 */
function reclassifyDocument(req, res) {
  const { category_slug } = req.body;
  if (!category_slug) return res.status(400).json({ error: 'category_slug is required' });

  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  // Verify category exists
  const cat = db.prepare('SELECT * FROM categories WHERE slug = ?').get(category_slug);
  if (!cat) return res.status(400).json({ error: 'Invalid category slug' });

  const now = new Date().toISOString();
  db.prepare('UPDATE documents SET category_slug = ?, confidence = 1.0, updated_at = ? WHERE id = ?')
    .run(category_slug, now, req.params.id);

  const updated = db.prepare(`
    SELECT d.*, c.name as category_name FROM documents d
    LEFT JOIN categories c ON d.category_slug = c.slug
    WHERE d.id = ?
  `).get(req.params.id);

  res.json(updated);
}

/**
 * Delete a document.
 */
function deleteDocument(req, res) {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  deleteFile(doc.filename);
  db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);

  res.json({ success: true });
}

/**
 * Download a document file.
 */
function downloadDocument(req, res) {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  const filePath = getFilePath(doc.filename);
  res.download(filePath, doc.original_name);
}

/**
 * Get extracted text for a document.
 */
function getExtractedText(req, res) {
  const doc = db.prepare('SELECT id, original_name, extracted_text, category_slug FROM documents WHERE id = ?')
    .get(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  res.json({ id: doc.id, original_name: doc.original_name, extracted_text: doc.extracted_text, category_slug: doc.category_slug });
}

/**
 * Get document statistics / summary.
 */
function getStats(req, res) {
  const total = db.prepare('SELECT COUNT(*) as count FROM documents').get();
  const byCategory = db.prepare(`
    SELECT c.name, c.slug, c.parent_category, COUNT(d.id) as count
    FROM categories c
    LEFT JOIN documents d ON c.slug = d.category_slug
    GROUP BY c.slug
    ORDER BY c.sort_order
  `).all();
  const bySource = db.prepare(`
    SELECT source, COUNT(*) as count FROM documents GROUP BY source
  `).all();
  const recent = db.prepare(`
    SELECT d.id, d.original_name, d.category_slug, c.name as category_name, d.created_at, d.source
    FROM documents d
    LEFT JOIN categories c ON d.category_slug = c.slug
    ORDER BY d.created_at DESC LIMIT 10
  `).all();

  res.json({
    total: total ? total.count : 0,
    by_category: byCategory,
    by_source: bySource,
    recent
  });
}

module.exports = {
  listDocuments,
  getDocument,
  uploadDocument,
  reclassifyDocument,
  deleteDocument,
  downloadDocument,
  getExtractedText,
  getStats
};
