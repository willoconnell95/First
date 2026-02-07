const db = require('../db/database');

/**
 * List all categories grouped by parent.
 */
function listCategories(req, res) {
  const categories = db.prepare(`
    SELECT c.*, COUNT(d.id) as document_count
    FROM categories c
    LEFT JOIN documents d ON c.slug = d.category_slug
    GROUP BY c.slug
    ORDER BY c.sort_order
  `).all();

  // Group by parent_category
  const grouped = {};
  for (const cat of categories) {
    const parent = cat.parent_category || 'other';
    if (!grouped[parent]) grouped[parent] = [];
    grouped[parent].push(cat);
  }

  res.json({ categories, grouped });
}

/**
 * Get a single category with its documents count.
 */
function getCategory(req, res) {
  const cat = db.prepare(`
    SELECT c.*, COUNT(d.id) as document_count
    FROM categories c
    LEFT JOIN documents d ON c.slug = d.category_slug
    WHERE c.slug = ?
    GROUP BY c.slug
  `).get(req.params.slug);

  if (!cat) return res.status(404).json({ error: 'Category not found' });
  res.json(cat);
}

module.exports = { listCategories, getCategory };
