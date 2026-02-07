const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ingestionController');

// GET /api/ingestion/logs - list ingestion logs
router.get('/logs', ctrl.listIngestionLogs);

// GET /api/ingestion/status - email service status
router.get('/status', ctrl.getEmailStatus);

// POST /api/ingestion/check - trigger manual email check
router.post('/check', ctrl.triggerEmailCheck);

module.exports = router;
