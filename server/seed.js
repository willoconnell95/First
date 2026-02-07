const { v4: uuidv4 } = require('uuid');
const { initializeSchema } = require('./db/schema');
const db = require('./db/database');
const { TAX_CATEGORIES, PARENT_CATEGORIES } = require('./classification/categories');

async function seed() {
  await initializeSchema();
  console.log('Seeding categories...');

  // Insert parent categories first
  const insertParent = db.prepare(
    'INSERT OR IGNORE INTO categories (id, name, slug, parent_category, description, sort_order) VALUES (?, ?, ?, NULL, ?, ?)'
  );
  for (const p of PARENT_CATEGORIES) {
    insertParent.run(uuidv4(), p.name, p.slug, `${p.name} category group`, p.sort_order * 100);
  }

  // Insert child categories
  const insertCat = db.prepare(
    'INSERT OR IGNORE INTO categories (id, name, slug, parent_category, description, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
  );

  let order = 0;
  for (const cat of TAX_CATEGORIES) {
    const parentIdx = PARENT_CATEGORIES.findIndex(p => p.slug === cat.parent);
    const sortOrder = parentIdx >= 0 ? parentIdx * 100 + order : 9900 + order;
    insertCat.run(uuidv4(), cat.name, cat.slug, cat.parent, cat.description, sortOrder);
    order++;
  }

  const count = db.prepare('SELECT COUNT(*) as count FROM categories').get();
  console.log(`Seeded ${count.count} categories.`);
  console.log('Done!');
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
