const express = require('express');
const multer = require('multer');
const router = express.Router();
const ctrl = require('../controllers/documentController');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    const allowed = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/tiff',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      'text/csv'
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} not supported. Allowed: PDF, JPG, PNG, DOCX, TXT, CSV`), false);
    }
  }
});

// GET /api/documents - list with filters
router.get('/', ctrl.listDocuments);

// GET /api/documents/stats - summary statistics
router.get('/stats', ctrl.getStats);

// GET /api/documents/:id - single document
router.get('/:id', ctrl.getDocument);

// GET /api/documents/:id/text - extracted text only
router.get('/:id/text', ctrl.getExtractedText);

// GET /api/documents/:id/download - download file
router.get('/:id/download', ctrl.downloadDocument);

// POST /api/documents - upload new document
router.post('/', upload.single('file'), ctrl.uploadDocument);

// PUT /api/documents/:id/reclassify - change category
router.put('/:id/reclassify', ctrl.reclassifyDocument);

// DELETE /api/documents/:id
router.delete('/:id', ctrl.deleteDocument);

module.exports = router;
