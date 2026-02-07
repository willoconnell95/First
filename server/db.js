const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data', 'dealflow.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

let sqlDb = null;
let inTransaction = false;

// Persist database to disk
function save() {
  if (inTransaction) return;
  const data = sqlDb.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// Convert better-sqlite3 style params to sql.js format
// better-sqlite3: stmt.get(val) or stmt.get({key: val}) with @key in SQL
// sql.js: stmt.bind([val]) or stmt.bind({"@key": val})
function normalizeParams(args) {
  if (args.length === 0) return null;
  if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null && !Array.isArray(args[0])) {
    // Named params - prefix keys with @ for sql.js
    const obj = {};
    for (const [key, value] of Object.entries(args[0])) {
      const prefixed = (key.startsWith('@') || key.startsWith('$') || key.startsWith(':')) ? key : '@' + key;
      obj[prefixed] = value === undefined ? null : value;
    }
    return obj;
  }
  // Positional params
  return args.map(v => (v === undefined ? null : v));
}

// Compatibility wrapper: exposes the same API as better-sqlite3
// so that all route files work without changes
const db = {
  exec(sql) {
    sqlDb.exec(sql);
    save();
  },

  pragma() {
    // sql.js runs in-memory with manual persistence; pragma calls are
    // handled during init. This is a no-op for API compatibility.
  },

  prepare(sql) {
    return {
      run(...args) {
        const params = normalizeParams(args);
        if (params) {
          sqlDb.run(sql, params);
        } else {
          sqlDb.run(sql);
        }
        const changes = sqlDb.getRowsModified();
        save();
        return { changes };
      },

      get(...args) {
        const params = normalizeParams(args);
        const stmt = sqlDb.prepare(sql);
        try {
          if (params) stmt.bind(params);
          if (stmt.step()) {
            return stmt.getAsObject();
          }
          return undefined;
        } finally {
          stmt.free();
        }
      },

      all(...args) {
        const params = normalizeParams(args);
        const stmt = sqlDb.prepare(sql);
        const results = [];
        try {
          if (params) stmt.bind(params);
          while (stmt.step()) {
            results.push(stmt.getAsObject());
          }
        } finally {
          stmt.free();
        }
        return results;
      }
    };
  },

  transaction(fn) {
    return (...args) => {
      inTransaction = true;
      sqlDb.run('BEGIN TRANSACTION');
      try {
        const result = fn(...args);
        sqlDb.run('COMMIT');
        inTransaction = false;
        save();
        return result;
      } catch (e) {
        sqlDb.run('ROLLBACK');
        inTransaction = false;
        throw e;
      }
    };
  }
};

// Async initialization - must be called before using the db
async function init() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    sqlDb = new SQL.Database(buffer);
  } else {
    sqlDb = new SQL.Database();
  }

  sqlDb.run('PRAGMA foreign_keys = ON');

  // --- Schema ---
  sqlDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL DEFAULT 'partner',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      one_liner TEXT,
      sector TEXT,
      stage TEXT NOT NULL DEFAULT 'sourced',
      deal_stage TEXT,
      source TEXT,
      website TEXT,
      raise_amount REAL,
      valuation REAL,
      owner_id TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );

    CREATE INDEX IF NOT EXISTS idx_deals_deal_stage ON deals(deal_stage);

    CREATE TABLE IF NOT EXISTS founders (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      linkedin TEXT,
      title TEXT,
      bio TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL,
      author_id TEXT,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE,
      FOREIGN KEY (author_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS pitch_decks (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT,
      size INTEGER,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deal_tags (
      deal_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      PRIMARY KEY (deal_id, tag_id),
      FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS dropdown_options (
      id TEXT PRIMARY KEY,
      field TEXT NOT NULL,
      value TEXT NOT NULL,
      label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(field, value)
    );

    CREATE TABLE IF NOT EXISTS email_connections (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      email_address TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_approval',
      approved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_imports (
      id TEXT PRIMARY KEY,
      connection_id TEXT NOT NULL,
      deal_id TEXT,
      subject TEXT,
      sender TEXT,
      received_at TEXT,
      summary TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (connection_id) REFERENCES email_connections(id),
      FOREIGN KEY (deal_id) REFERENCES deals(id)
    );

    CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);
    CREATE INDEX IF NOT EXISTS idx_deals_sector ON deals(sector);
    CREATE INDEX IF NOT EXISTS idx_deals_owner ON deals(owner_id);
    CREATE INDEX IF NOT EXISTS idx_deals_status ON deals(status);
    CREATE INDEX IF NOT EXISTS idx_founders_deal ON founders(deal_id);
    CREATE INDEX IF NOT EXISTS idx_notes_deal ON notes(deal_id);
    CREATE INDEX IF NOT EXISTS idx_pitch_decks_deal ON pitch_decks(deal_id);
    CREATE INDEX IF NOT EXISTS idx_dropdown_field ON dropdown_options(field);
    CREATE INDEX IF NOT EXISTS idx_email_imports_status ON email_imports(status);
  `);

  save();
}

db.init = init;
module.exports = db;
