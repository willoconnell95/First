const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/categoryController');

// GET /api/categories - list all categories with counts
router.get('/', ctrl.listCategories);

// GET /api/categories/:slug - single category
router.get('/:slug', ctrl.getCategory);

module.exports = router;
