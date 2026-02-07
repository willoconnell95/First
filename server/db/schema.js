const db = require('./database');

async function initializeSchema() {
  await db.init();

  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      parent_category TEXT,
      description TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT,
      size INTEGER,
      file_path TEXT NOT NULL,
      extracted_text TEXT,
      category_slug TEXT,
      confidence REAL DEFAULT 0,
      email_sender TEXT,
      email_subject TEXT,
      email_date TEXT,
      email_uid TEXT,
      source TEXT NOT NULL DEFAULT 'upload',
      status TEXT NOT NULL DEFAULT 'processing',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_slug) REFERENCES categories(slug)
    );

    CREATE TABLE IF NOT EXISTS ingestion_log (
      id TEXT PRIMARY KEY,
      email_uid TEXT,
      email_subject TEXT,
      email_sender TEXT,
      email_date TEXT,
      status TEXT NOT NULL DEFAULT 'processing',
      message TEXT,
      attachments_count INTEGER DEFAULT 0,
      processed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category_slug);
    CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status);
    CREATE INDEX IF NOT EXISTS idx_documents_source ON documents(source);
    CREATE INDEX IF NOT EXISTS idx_documents_email_uid ON documents(email_uid);
    CREATE INDEX IF NOT EXISTS idx_ingestion_email_uid ON ingestion_log(email_uid);
    CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_category);
    CREATE INDEX IF NOT EXISTS idx_categories_sort ON categories(sort_order);
  `);

  return db;
}

module.exports = { initializeSchema };
