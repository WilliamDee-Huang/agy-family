// Read-only scanner for Antigravity Desktop IDE and CLI conversation SQLite databases.
// Supports both Node.js built-in `node:sqlite` and a pluggable WASM reader (e.g. `sql.js`)
// so the VS Code / Antigravity Desktop Extension runs identically across macOS, Windows, and Linux.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseStepUsageMetadata } from './protobuf.mjs';

export function defaultConversationRoots(home = homedir()) {
  return [
    { source: 'desktop', dir: join(home, '.gemini', 'antigravity', 'conversations') },
    { source: 'cli', dir: join(home, '.gemini', 'antigravity-cli', 'conversations') },
  ];
}

export async function createNodeSqliteReader() {
  try {
    const { DatabaseSync } = await import('node:sqlite');
    return {
      name: 'node:sqlite',
      readStepMetadata(filePath) {
        let db;
        try {
          db = new DatabaseSync(filePath, { readOnly: true });
          const rows = db.prepare('SELECT metadata FROM steps WHERE step_type = 15 AND status = 3').all();
          return rows.map((r) => r.metadata).filter(Boolean);
        } finally {
          try {
            db?.close();
          } catch {
            // Ignore close errors.
          }
        }
      },
    };
  } catch {
    return null;
  }
}

export function createSqlJsReader(SQL) {
  if (!SQL || typeof SQL.Database !== 'function') {
    throw new Error('Expected an initialized sql.js module with a Database constructor.');
  }
  return {
    name: 'sql.js',
    readStepMetadata(filePath) {
      let db;
      try {
        const bytes = readFileSync(filePath);
        db = new SQL.Database(bytes);
        const res = db.exec('SELECT metadata FROM steps WHERE step_type = 15 AND status = 3');
        if (!Array.isArray(res) || res.length === 0) return [];
        const rows = [];
        for (const row of res[0].values || []) {
          if (row && row[0] instanceof Uint8Array) rows.push(row[0]);
        }
        return rows;
      } finally {
        try {
          db?.close();
        } catch {
          // Ignore close errors.
        }
      }
    },
  };
}

export async function scanLocalUsage({
  home = homedir(),
  roots = null,
  sourceFilter = 'all',
  reader = null,
  fileCache = null,
} = {}) {
  const activeReader = reader || (await createNodeSqliteReader());
  if (!activeReader) {
    return {
      supported: false,
      reader: null,
      entries: [],
      scannedDbs: 0,
      cachedDbs: 0,
      nextCache: fileCache || {},
    };
  }

  const targetRoots = (roots || defaultConversationRoots(home)).filter(
    (r) => (sourceFilter === 'all' || r.source === sourceFilter) && existsSync(r.dir),
  );

  const prevCache = fileCache && typeof fileCache === 'object' ? fileCache : {};
  const nextCache = {};
  const entries = [];
  let scannedDbs = 0;
  let cachedDbs = 0;

  for (const { source, dir } of targetRoots) {
    let filenames = [];
    try {
      filenames = readdirSync(dir).filter((f) => f.endsWith('.db'));
    } catch {
      continue;
    }

    for (const file of filenames) {
      const fullPath = join(dir, file);
      let stat;
      try {
        stat = statSync(fullPath);
      } catch {
        continue;
      }

      const cached = prevCache[fullPath];
      if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size && Array.isArray(cached.entries)) {
        nextCache[fullPath] = cached;
        cachedDbs += 1;
        for (const item of cached.entries) entries.push(item);
        continue;
      }

      const dbEntries = [];
      try {
        const blobs = activeReader.readStepMetadata(fullPath);
        scannedDbs += 1;
        for (const blob of blobs) {
          const parsed = parseStepUsageMetadata(blob, { source });
          if (parsed) dbEntries.push(parsed);
        }
      } catch {
        // Skip locked, partial, or non-conversation DB files safely.
      }

      nextCache[fullPath] = { mtimeMs: stat.mtimeMs, size: stat.size, entries: dbEntries };
      for (const item of dbEntries) entries.push(item);
    }
  }

  return {
    supported: true,
    reader: activeReader.name,
    entries,
    scannedDbs,
    cachedDbs,
    nextCache,
  };
}
