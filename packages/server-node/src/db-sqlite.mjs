// Built-in Node.js SQLite (`node:sqlite`) adapter matching Cloudflare D1 contract identically.

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function createSqliteAdapter(dbPath = ':memory:') {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');
  }

  return {
    raw: db,
    async all(sql, params = []) {
      const stmt = db.prepare(sql);
      return params.length > 0 ? stmt.all(...params) : stmt.all();
    },
    async get(sql, params = []) {
      const stmt = db.prepare(sql);
      const row = params.length > 0 ? stmt.get(...params) : stmt.get();
      return row ?? null;
    },
    async run(sql, params = []) {
      const stmt = db.prepare(sql);
      return params.length > 0 ? stmt.run(...params) : stmt.run();
    },
    close() {
      db.close();
    },
  };
}
