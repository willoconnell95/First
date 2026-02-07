const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../../data/taxdocs.db');

let database = null;
let inTransaction = false;

function normalizeParams(args) {
  if (args.length === 0) return [];
  if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null && !Array.isArray(args[0])) {
    const obj = args[0];
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      const k = key.startsWith('@') ? key : '@' + key;
      result[k] = value === undefined ? null : value;
    }
    return [result];
  }
  return args.map(a => (a === undefined ? null : a));
}

function save() {
  if (inTransaction || !database) return;
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const data = database.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

const db = {
  async init() {
    const SQL = await initSqlJs();
    if (fs.existsSync(DB_PATH)) {
      const buf = fs.readFileSync(DB_PATH);
      database = new SQL.Database(buf);
    } else {
      database = new SQL.Database();
    }
    database.run('PRAGMA journal_mode = WAL');
    database.run('PRAGMA foreign_keys = ON');
    return db;
  },

  prepare(sql) {
    return {
      run(...args) {
        const params = normalizeParams(args);
        if (params.length === 1 && typeof params[0] === 'object' && !Array.isArray(params[0])) {
          database.run(sql, params[0]);
        } else if (params.length > 0) {
          database.run(sql, params);
        } else {
          database.run(sql);
        }
        save();
        return { changes: database.getRowsModified() };
      },
      get(...args) {
        const params = normalizeParams(args);
        const stmt = database.prepare(sql);
        if (params.length === 1 && typeof params[0] === 'object' && !Array.isArray(params[0])) {
          stmt.bind(params[0]);
        } else if (params.length > 0) {
          stmt.bind(params);
        }
        const result = stmt.step() ? stmt.getAsObject() : undefined;
        stmt.free();
        return result;
      },
      all(...args) {
        const params = normalizeParams(args);
        const results = [];
        const stmt = database.prepare(sql);
        if (params.length === 1 && typeof params[0] === 'object' && !Array.isArray(params[0])) {
          stmt.bind(params[0]);
        } else if (params.length > 0) {
          stmt.bind(params);
        }
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
      }
    };
  },

  exec(sql) {
    database.run(sql);
    save();
  },

  transaction(fn) {
    return (...args) => {
      database.run('BEGIN');
      inTransaction = true;
      try {
        const result = fn(...args);
        database.run('COMMIT');
        inTransaction = false;
        save();
        return result;
      } catch (e) {
        database.run('ROLLBACK');
        inTransaction = false;
        throw e;
      }
    };
  }
};

module.exports = db;
